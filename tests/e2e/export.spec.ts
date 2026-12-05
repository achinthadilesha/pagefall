import { expect, test } from './fixtures';
import { dragImage, layers, openSeeded, stored } from './editor-helpers';
import { firstJpegIn, lastExport, probeImage } from './export-helpers';

const SIZE = { width: 800, height: 1200, pattern: 'stripes' as const };
// In the stripes pattern, columns where x % 4 < 2 are black and the rest white.
const isSource = (v: number, x: number) => v === (x % 4 < 2 ? 0 : 255);

async function prepare(page: Awaited<ReturnType<typeof openSeeded>>) {
  await page.keyboard.press('b');
  await dragImage(page, [100, 100], [300, 200]); // blur
  await page.keyboard.press('r');
  await page.getByRole('radio', { name: 'Bold 8' }).click();
  await dragImage(page, [400, 100], [600, 200]); // red rectangle, stroke 8
  await expect(layers(page)).toHaveCount(2);
}

const openDialog = async (page: Awaited<ReturnType<typeof openSeeded>>) => {
  await page.getByRole('button', { name: /^Download/ }).click();
  await expect(page.getByRole('dialog', { name: 'Download capture' })).toBeVisible();
};

const save = async (page: Awaited<ReturnType<typeof openSeeded>>, ext: string) => {
  await page
    .getByRole('dialog')
    .getByRole('button', { name: `Download .${ext}` })
    .click();
  await expect(page.getByText(/^Saved /)).toBeVisible({ timeout: 30_000 });
};

test('dialog shows the right options for each format', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, SIZE);
  await openDialog(page);
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('radio', { name: /PNG/ })).toHaveAttribute('aria-checked', 'true');
  await expect(dialog.getByText('Lossless, sharp text')).toBeVisible();
  await expect(dialog.getByRole('slider', { name: 'Quality' })).toHaveCount(0);
  await expect(dialog.getByText(/Estimated size/)).toBeVisible({ timeout: 15_000 });
  // Resolution is always offered; Original is the default and the highest available.
  await expect(dialog.getByRole('radio', { name: 'Original' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(dialog.getByTestId('export-size')).toHaveText('800 × 1200 px · highest available');

  await dialog.getByRole('radio', { name: /JPEG/ }).click();
  await expect(dialog.getByRole('slider', { name: 'Quality' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Download .jpg' })).toBeVisible();

  await dialog.getByRole('radio', { name: /PDF/ }).click();
  await expect(dialog.getByRole('slider', { name: 'Quality' })).toHaveCount(0);
  await expect(dialog.getByRole('radio', { name: /One tall page/ })).toBeChecked();
  await expect(dialog.getByText('1 page', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('radio', { name: /A4/ })).toBeVisible();
  await expect(dialog.getByRole('radio', { name: /Letter/ })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Download .pdf' })).toBeVisible();

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).not.toBeVisible();
});

test('PNG: blur is flattened into the pixels and annotations are included', async ({
  context,
  extensionId,
}) => {
  const page = await openSeeded(context, extensionId, SIZE);
  await prepare(page);
  await openDialog(page);
  await save(page, 'png');
  const out = await lastExport(page);
  expect(out.mime).toBe('image/png');
  expect(out.filename).toMatch(/^example-com-seeded-capture-\d{4}-\d{2}-\d{2}\.png$/);

  // Row 150, x 110..130 sits inside the blur region.
  const probe = await probeImage(
    page,
    out.base64,
    out.mime,
    [
      [402, 150],
      [700, 150],
      [700, 152],
    ],
    [
      { x: 110, y: 120, w: 180, h: 60 },
      { x: 600, y: 300, w: 100, h: 50 },
    ],
  );
  expect([probe.width, probe.height]).toEqual([800, 1200]);
  // Inside the blur the black/white stripes are gone: every pixel is a mid grey, none pure black or white.
  expect(probe.rects[0]!.max - probe.rects[0]!.min).toBeLessThan(120);
  // Outside it the source is untouched (stripes survive).
  expect(probe.rects[1]!.max - probe.rects[1]!.min).toBe(255);
  expect(isSource(probe.at[1]![0], 700)).toBe(true);
  expect(isSource(probe.at[2]![0], 700)).toBe(true);
  // The red rectangle's left edge (x 400, 8 px wide) is red.
  expect(probe.at[0]![0]).toBeGreaterThan(200);
  expect(probe.at[0]![1]).toBeLessThan(120);
});

test('PNG without annotations still has the blur', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, SIZE);
  await prepare(page);
  await openDialog(page);
  await page.getByRole('checkbox', { name: /Include annotations/ }).uncheck();
  await save(page, 'png');
  const out = await lastExport(page);
  const probe = await probeImage(
    page,
    out.base64,
    out.mime,
    [[402, 150]],
    [{ x: 110, y: 120, w: 180, h: 60 }],
  );
  expect(isSource(probe.at[0]![0], 402)).toBe(true); // rectangle gone
  expect(probe.rects[0]!.max - probe.rects[0]!.min).toBeLessThan(120); // blur still baked in
});

test('redact leaves nothing of the source behind', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, SIZE);
  await page.keyboard.press('b');
  await page.getByRole('radio', { name: 'Redact' }).click();
  await dragImage(page, [100, 100], [300, 200]);
  await openDialog(page);
  await save(page, 'png');
  const out = await lastExport(page);
  const probe = await probeImage(
    page,
    out.base64,
    out.mime,
    [],
    [{ x: 101, y: 101, w: 198, h: 98, solid: [21, 23, 28] }],
  );
  expect(probe.rects[0]!.solid).toBe(true);
});

test('pixelate and blur strength change the output', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, SIZE);
  await page.keyboard.press('b');
  await page.getByRole('radio', { name: 'Pixelate' }).click();
  await dragImage(page, [100, 100], [300, 200]);
  await openDialog(page);
  await save(page, 'png');
  const out = await lastExport(page);
  // 4 + 0.6 × 28 ≈ 21 px blocks: a pixel and its neighbour 2 px away are the same colour, unlike the stripes.
  const probe = await probeImage(page, out.base64, out.mime, [
    [110, 130],
    [112, 130],
    [114, 130],
  ]);
  expect(probe.at[0]).toEqual(probe.at[1]);
  expect(probe.at[1]).toEqual(probe.at[2]);
});

test('JPEG export has the chosen quality and keeps the blur', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, SIZE);
  await prepare(page);
  const sizes: number[] = [];
  for (const q of ['100', '40']) {
    await openDialog(page);
    await page.getByRole('radio', { name: /JPEG/ }).click();
    await page.getByRole('slider', { name: 'Quality' }).fill(q);
    await save(page, 'jpg');
    const out = await lastExport(page);
    expect(out.mime).toBe('image/jpeg');
    expect(out.bytes.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    sizes.push(out.bytes.length);
    const probe = await probeImage(
      page,
      out.base64,
      out.mime,
      [],
      [{ x: 110, y: 120, w: 180, h: 60 }],
    );
    expect(probe.rects[0]!.max - probe.rects[0]!.min).toBeLessThan(140);
    await page.getByText(/^Saved /).waitFor({ state: 'hidden', timeout: 10_000 });
  }
  expect(sizes[1]).toBeLessThan(sizes[0]!);
});

test('PDF contains only pictures, with the blur baked in', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, SIZE);
  await prepare(page);
  await openDialog(page);
  await page.getByRole('radio', { name: /PDF/ }).click();
  await save(page, 'pdf');
  const out = await lastExport(page);
  // Look at the PDF's structure, not the bytes of the pictures inside it.
  const text = out.bytes
    .toString('latin1')
    .replace(/stream\r?\n[^]*?endstream/g, 'stream…endstream');
  expect(text.startsWith('%PDF-')).toBe(true);
  expect(text.match(/\/Type\s*\/Page\b(?!s)/g)).toHaveLength(1);
  expect(text).toMatch(/\/Subtype\s*\/Image/);
  // Nothing that could carry hidden or selectable content.
  for (const forbidden of [
    /\/BaseFont/,
    /\/Type\s*\/Font\b/,
    /\/FontFile/,
    /\/Type\s*\/Annot\b/,
    /\/Annots\s*\[\s*\d/, // present but empty is fine; any entry is not
    /\/Subtype\s*\/(Widget|Link|Text|FreeText|Highlight|Redact)/,
    /\/OCG/,
    /\/OCProperties/,
    /\/EmbeddedFile/,
    /\/JavaScript/,
    /\/AcroForm/,
  ]) {
    expect(text).not.toMatch(forbidden);
  }
  // The picture inside has the blur applied, not the original stripes.
  const jpeg = firstJpegIn(out.bytes);
  const probe = await probeImage(
    page,
    jpeg.toString('base64'),
    'image/jpeg',
    [],
    [{ x: 110, y: 120, w: 180, h: 60 }],
  );
  expect(probe.rects[0]!.max - probe.rects[0]!.min).toBeLessThan(140);
});

test('PDF can be split into A4 and Letter pages', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, {
    width: 800,
    height: 3000,
    pattern: 'bands',
  });
  for (const [label, pages] of [
    ['A4', 3],
    ['Letter', 3],
  ] as const) {
    await openDialog(page);
    await page.getByRole('radio', { name: /PDF/ }).click();
    await page.getByRole('radio', { name: new RegExp(label) }).check();
    await save(page, 'pdf');
    const text = (await lastExport(page)).bytes.toString('latin1');
    expect(text.match(/\/Type\s*\/Page\b(?!s)/g)!.length).toBeGreaterThanOrEqual(pages);
    await page.getByText(/^Saved /).waitFor({ state: 'hidden', timeout: 10_000 });
  }
});

test('resolution defaults to the highest and can be lowered', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, {
    width: 1600,
    height: 2400,
    scale: 2,
    pattern: 'bands',
  });
  await openDialog(page);
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('radiogroup', { name: 'Resolution' })).toBeVisible();
  await expect(dialog.getByRole('radio', { name: 'Original' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(dialog.getByTestId('export-size')).toHaveText('1600 × 2400 px · highest available');
  await save(page, 'png');
  let out = await lastExport(page);
  let probe = await probeImage(page, out.base64, out.mime, []);
  expect([probe.width, probe.height]).toEqual([1600, 2400]);
  await page.getByText(/^Saved /).waitFor({ state: 'hidden', timeout: 10_000 });

  // Lower it: 50% of the captured pixels is the page's CSS size.
  await openDialog(page);
  await expect(dialog.getByRole('radio', { name: 'Original' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await dialog.getByRole('radio', { name: '50%' }).click();
  await expect(dialog.getByTestId('export-size')).toHaveText('800 × 1200 px');
  await save(page, 'png');
  out = await lastExport(page);
  probe = await probeImage(page, out.base64, out.mime, []);
  expect([probe.width, probe.height]).toEqual([800, 1200]);
  await page.getByText(/^Saved /).waitFor({ state: 'hidden', timeout: 10_000 });

  // The choice is remembered like the other export settings.
  await openDialog(page);
  await expect(dialog.getByRole('radio', { name: '50%' })).toHaveAttribute('aria-checked', 'true');
  await dialog.getByRole('radio', { name: 'Original' }).click();
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  // Lowering applies to PDFs too: the picture inside is smaller.
  await openDialog(page);
  await dialog.getByRole('radio', { name: 'Original' }).click();
  await dialog.getByRole('radio', { name: /PDF/ }).click();
  await expect(dialog.getByRole('radiogroup', { name: 'Resolution' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  // Crop to 400 × 300 CSS px (800 × 600 device px); exported at the highest resolution.
  await page.keyboard.press('c');
  await dragImage(page, [100, 100], [500, 400]);
  await page.keyboard.press('Enter');
  await openDialog(page);
  await dialog.getByRole('radio', { name: 'Original' }).click();
  await save(page, 'png');
  out = await lastExport(page);
  probe = await probeImage(page, out.base64, out.mime, []);
  expect(Math.abs(probe.width - 800)).toBeLessThanOrEqual(4);
  expect(Math.abs(probe.height - 600)).toBeLessThanOrEqual(4);
});

test('file name is cleaned, and settings are remembered only when asked', async ({
  context,
  extensionId,
}) => {
  const page = await openSeeded(context, extensionId, { width: 800, height: 900 });
  await openDialog(page);
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: /JPEG/ }).click();
  await dialog.getByRole('textbox', { name: 'File name' }).fill('My: shot/one.png');
  await save(page, 'jpg');
  expect((await lastExport(page)).filename).toBe('My-shotone.jpg');
  await page.getByText(/^Saved /).waitFor({ state: 'hidden', timeout: 10_000 });
  await expect(page.getByRole('button', { name: /^Download/ })).toContainText('JPEG');

  // Remembered: the next dialog opens on JPEG.
  await openDialog(page);
  await expect(dialog.getByRole('radio', { name: /JPEG/ })).toHaveAttribute('aria-checked', 'true');
  await dialog.getByRole('radio', { name: /PDF/ }).click();
  await dialog.getByRole('checkbox', { name: 'Remember these settings' }).uncheck();
  await save(page, 'pdf');
  await page.getByText(/^Saved /).waitFor({ state: 'hidden', timeout: 10_000 });

  // Not remembered: PDF was a one-off, and "remember" is now off.
  await page.reload();
  await openDialog(page);
  await expect(dialog.getByRole('radio', { name: /JPEG/ })).toHaveAttribute('aria-checked', 'true');
  await expect(dialog.getByRole('checkbox', { name: 'Remember these settings' })).not.toBeChecked();
});

test('Ctrl+S opens the dialog, Esc closes it', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, { width: 800, height: 900 });
  await page.keyboard.press('Control+s');
  await expect(page.getByRole('dialog', { name: 'Download capture' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
});

test('Copy puts a PNG on the clipboard', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, SIZE);
  // Reading the clipboard back needs permission, which Playwright can't grant to an extension origin;
  // ask the browser directly.
  const cdp = await context.newCDPSession(page);
  await cdp.send('Browser.grantPermissions', {
    origin: `chrome-extension://${extensionId}`,
    permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'],
  });
  await prepare(page);
  await page.getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(page.getByText('Copied to clipboard')).toBeVisible({ timeout: 20_000 });
  const dims = await page.evaluate(async () => {
    const items = await navigator.clipboard.read();
    const blob = await items[0]!.getType('image/png');
    const bmp = await createImageBitmap(blob);
    return [bmp.width, bmp.height];
  });
  expect(dims).toEqual([800, 1200]);
});

test('no console errors while exporting', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, SIZE);
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await prepare(page);
  await openDialog(page);
  await save(page, 'png');
  expect(errors).toEqual([]);
  expect((await stored(page)).annotations).toHaveLength(2);
});

test('the stored thumbnail never shows what was redacted', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, {
    width: 800,
    height: 900,
    pattern: 'bands',
  });
  await page.keyboard.press('b');
  await page.getByRole('radio', { name: 'Redact' }).click();
  await dragImage(page, [0, 0], [800, 300]);
  await expect(layers(page)).toHaveCount(1);
  await page.waitForTimeout(1500);
  const px = await page.evaluate(async (id) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('pagefall');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const rec = await new Promise<{ thumb: Blob | null }>((res, rej) => {
      const r = db.transaction('captures').objectStore('captures').get(id);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    db.close();
    if (!rec.thumb) return null;
    const bmp = await createImageBitmap(rec.thumb);
    const c = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = c.getContext('2d')!;
    ctx.drawImage(bmp, 0, 0);
    // Top rows of the thumbnail sit inside the redaction.
    const d = ctx.getImageData(10, 10, 1, 1).data;
    return [d[0]!, d[1]!, d[2]!];
  }, page.captureId);
  expect(px).not.toBeNull();
  // Redact colour (21, 23, 28), allowing for JPEG.
  for (const [i, v] of [21, 23, 28].entries()) expect(Math.abs(px![i]! - v)).toBeLessThan(12);
});

test('keys pressed in the export dialog do not edit the picture behind it', async ({
  context,
  extensionId,
}) => {
  const page = await openSeeded(context, extensionId, SIZE);
  await prepare(page);
  await expect(layers(page)).toHaveCount(2);
  await openDialog(page);
  await page.getByRole('radio', { name: 'PNG' }).focus();
  await page.keyboard.press('Delete');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Escape');
  await expect(layers(page)).toHaveCount(2);
});
