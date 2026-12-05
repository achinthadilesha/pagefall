// Generates the Chrome Web Store screenshots and promo tiles into store/. Run with:
//   STORE_ASSETS=1 pnpm exec playwright test store-assets.spec.ts
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { FIXTURES, nextEditor, progressWindow, startCapture } from './capture-helpers';
import { dragImage } from './editor-helpers';

test.skip(!process.env.STORE_ASSETS, 'only when generating store assets');

const OUT = 'store/screenshots';
mkdirSync(OUT, { recursive: true });
const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png` });

/** Put a small screenshot on a 1280×800 backdrop with a caption. */
async function framed(page: Page, png: Buffer, caption: string, name: string) {
  const b64 = png.toString('base64');
  await page.setContent(`<body style="margin:0;width:1280px;height:800px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:32px;background:linear-gradient(160deg,#eef1ff,#dfe5ff);font:600 36px system-ui;color:#1b1f2a">
    <div>${caption}</div><img src="data:image/png;base64,${b64}" style="box-shadow:0 24px 64px rgba(20,30,80,.28);border-radius:12px;max-height:640px;width:auto" /></body>`);
  await page.screenshot({
    path: `${OUT}/${name}.png`,
    clip: { x: 0, y: 0, width: 1280, height: 800 },
  });
}

test('store screenshots', async ({ context, extensionId }) => {
  test.setTimeout(240_000);
  const site = await context.newPage();
  await site.goto(`${FIXTURES}/demo.html`);
  await site.bringToFront();
  await site.setViewportSize({ width: 1280, height: 800 }).catch(() => undefined);

  // 1 · popup
  const popup = await context.newPage();
  await popup.setViewportSize({ width: 400, height: 600 });
  await popup.goto(
    `chrome-extension://${extensionId}/popup.html?mock=recents&tabUrl=${encodeURIComponent(`${FIXTURES}/demo.html`)}`,
  );
  await popup.waitForTimeout(500);
  const popupPng = await popup.screenshot({ fullPage: true });
  const stage = await context.newPage();
  await stage.setViewportSize({ width: 1280, height: 800 });
  await framed(stage, popupPng, 'Capture the whole page in one click', '1-popup');
  await popup.close();

  // 2 · region overlay on the live page
  await site.bringToFront();
  await startCapture(context, 'region');
  await site.waitForTimeout(800);
  await site.mouse.move(200, 140);
  await site.mouse.down();
  await site.mouse.move(760, 460, { steps: 8 });
  await site.waitForTimeout(300);
  await shot(site, '2-select-region');
  await site.keyboard.press('Escape');
  await site.waitForTimeout(300);

  // 3 · the progress window part-way through a full-page capture
  await site.bringToFront();
  void startCapture(context, 'full');
  const progress = await progressWindow(context);
  await expect(progress.getByText(/^Frame [2-9] of \d+$/)).toBeVisible({ timeout: 20_000 });
  await progress.setViewportSize({ width: 420, height: 680 });
  await progress.waitForTimeout(300);
  const progressPng = await progress.screenshot();
  await framed(stage, progressPng, 'Watch the page come together', '3-progress');

  // 4 · editor with blur and annotations on that capture
  const { page: editor } = await nextEditor(context);
  await editor.setViewportSize({ width: 1280, height: 800 });
  await expect(editor.getByTestId('canvas')).toBeVisible();
  await editor.waitForTimeout(1200);
  const z = Number(await editor.getByTestId('canvas').getAttribute('data-zoom'));
  expect(z).toBeGreaterThan(0);
  await editor.keyboard.press('b');
  await dragImage(editor, [1030, 16], [1240, 48]); // the email in the header
  await editor.keyboard.press('b');
  await dragImage(editor, [326, 670], [632, 698]); // the card number
  await editor.keyboard.press('a');
  await dragImage(editor, [1010, 190], [830, 320]);
  await editor.keyboard.press('r');
  await dragImage(editor, [468, 252], [812, 492]);
  await editor.keyboard.press('Escape');
  await editor.waitForTimeout(500);
  await shot(editor, '4-editor-blur');

  // 6 · the same editor in dark mode (spare)
  await editor.emulateMedia({ colorScheme: 'dark' });
  await editor.waitForTimeout(500);
  await shot(editor, '6-editor-dark');
  await editor.emulateMedia({ colorScheme: 'light' });
  await editor.waitForTimeout(300);

  // 5 · export dialog
  await editor.keyboard.press('Control+s');
  await editor.getByRole('radio', { name: /PDF/ }).click();
  await editor.waitForTimeout(800);
  await shot(editor, '5-export');
  await editor.keyboard.press('Escape');

  // 7 · settings (spare)
  const options = await context.newPage();
  await options.setViewportSize({ width: 1280, height: 800 });
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await options.waitForTimeout(500);
  await shot(options, '7-settings');

  // 8 · website hero (spare)
  const web = await context.newPage();
  await web.setViewportSize({ width: 1280, height: 800 });
  await web.goto(
    pathToFileURL(fileURLToPath(new URL('../../site/index.html', import.meta.url))).href,
  );
  await shot(web, '8-website');

  // Promo tile 440×280
  const tile = await context.newPage();
  await tile.setViewportSize({ width: 440, height: 280 });
  await tile.setContent(`<body style="margin:0;width:440px;height:280px;display:flex;flex-direction:column;justify-content:center;padding:0 36px;background:#2b4eff;color:#fff;font-family:system-ui">
    <div style="font:700 40px/1.1 system-ui">The whole page.<br>Not just the screen.</div>
    <div style="margin-top:16px;font:500 16px system-ui;opacity:.9">Capture, annotate, blur. Free and on-device.</div></body>`);
  writeFileSync('store/promo-440x280.png', await tile.screenshot());

  // Marquee promo tile 1400×560: the headline beside the editor shot from above
  const marquee = await context.newPage();
  await marquee.setViewportSize({ width: 1400, height: 560 });
  const editorShot = readFileSync(`${OUT}/4-editor-blur.png`).toString('base64');
  await marquee.setContent(`<body style="margin:0;width:1400px;height:560px;overflow:hidden;position:relative;background:linear-gradient(135deg,#2b4eff,#1a2fa8);color:#fff;font-family:system-ui">
    <div style="position:absolute;left:72px;top:0;bottom:0;width:640px;display:flex;flex-direction:column;justify-content:center">
      <div style="font:700 56px/1.08 system-ui;letter-spacing:-1px;white-space:nowrap">The whole page.<br>Not just the screen.</div>
      <div style="margin-top:28px;font:500 24px/1.4 system-ui;opacity:.92;max-width:520px">Capture, annotate, blur. Save as PNG, JPEG or PDF. Free and on-device.</div>
    </div>
    <img src="data:image/png;base64,${editorShot}" style="position:absolute;left:760px;top:84px;width:720px;border-radius:14px;box-shadow:0 30px 80px rgba(8,16,70,.55)" /></body>`);
  writeFileSync('store/marquee-1400x560.png', await marquee.screenshot());
});
