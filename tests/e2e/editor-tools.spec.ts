import { expect, test } from './fixtures';
import { at, clickImage, dragImage, layers, openSeeded, stored } from './editor-helpers';

const SIZE = { width: 800, height: 1200 };

test('draws each shape tool and lists it as a layer', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, SIZE);
  const cases: Array<[string, string]> = [
    ['a', 'Arrow'],
    ['r', 'Rectangle'],
    ['o', 'Ellipse'],
    ['p', 'Drawing'],
    ['h', 'Highlight'],
  ];
  for (const [i, [key]] of cases.entries()) {
    await page.keyboard.press(key);
    await dragImage(page, [100, 100 + i * 120], [400, 180 + i * 120]);
  }
  await expect(layers(page)).toHaveCount(5);
  const names = await layers(page).allInnerTexts();
  expect(names.map((n) => n.trim())).toEqual([
    'Highlight',
    'Drawing',
    'Ellipse',
    'Rectangle',
    'Arrow',
  ]);
  const { annotations } = await stored(page);
  expect(annotations.map((a) => a.kind)).toEqual([
    'arrow',
    'rect',
    'ellipse',
    'pen',
    'highlighter',
  ]);
  expect(annotations.find((a) => a.kind === 'highlighter')).toMatchObject({
    opacity: 0.4,
    stroke: 20,
  });
});

test('ignores an accidental click with a drawing tool', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, SIZE);
  await page.keyboard.press('r');
  await clickImage(page, 200, 200);
  await expect(layers(page)).toHaveCount(0);
});

test('undo and redo cover add, move, delete and style changes', async ({
  context,
  extensionId,
}) => {
  const page = await openSeeded(context, extensionId, SIZE);
  const undo = page.getByRole('button', { name: 'Undo' });
  const redo = page.getByRole('button', { name: 'Redo' });
  await expect(undo).toBeDisabled();

  await page.keyboard.press('r');
  await dragImage(page, [100, 100], [300, 200]);
  await page.keyboard.press('v');
  await dragImage(page, [150, 150], [250, 250]); // move
  await page.getByRole('radio', { name: 'Bold 8' }).click();
  await page.keyboard.press('Delete');
  await expect(layers(page)).toHaveCount(0);

  await page.keyboard.press('Control+z'); // un-delete
  await expect(layers(page)).toHaveCount(1);
  await page.keyboard.press('Control+z'); // stroke back to medium
  await page.keyboard.press('Control+z'); // move undone as ONE step
  let s = await stored(page);
  expect(s.annotations[0]).toMatchObject({ x: 100, y: 100, w: 200, h: 100, stroke: 4 });
  await page.keyboard.press('Control+z'); // add undone
  await expect(layers(page)).toHaveCount(0);
  await expect(undo).toBeDisabled();
  await expect(redo).toBeEnabled();

  await page.keyboard.press('Control+Shift+z');
  await expect(layers(page)).toHaveCount(1);
  await redo.click();
  await redo.click();
  await redo.click();
  await expect(layers(page)).toHaveCount(0);
  s = await stored(page);
  expect(s.annotations).toHaveLength(0);
});

test('moves, resizes and nudges the selected annotation', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, SIZE);
  await page.keyboard.press('r');
  await dragImage(page, [100, 100], [300, 200]);
  await page.keyboard.press('v');

  await dragImage(page, [200, 150], [260, 190]); // move by (60, 40)
  let s = await stored(page);
  expect(s.annotations[0]).toMatchObject({ x: 160, y: 140, w: 200, h: 100 });

  // east handle at the right edge, middle height → widen by ~100
  const east = await at(page, 360, 190);
  await page.mouse.move(east.x, east.y);
  await page.mouse.down();
  await page.mouse.move(
    east.x + 100 * (await page.getByTestId('canvas').getAttribute('data-zoom').then(Number)),
    east.y,
    { steps: 4 },
  );
  await page.mouse.up();
  s = await stored(page);
  expect((s.annotations[0] as { w: number }).w).toBeGreaterThan(280);
  expect(s.annotations[0]).toMatchObject({ x: 160, y: 140, h: 100 });

  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowDown');
  s = await stored(page);
  expect(s.annotations[0]).toMatchObject({ x: 161, y: 150 });
});

test('numbers steps automatically and renumbers when one is deleted', async ({
  context,
  extensionId,
}) => {
  const page = await openSeeded(context, extensionId, SIZE);
  await page.keyboard.press('n');
  for (const y of [100, 200, 300]) await clickImage(page, 200, y);
  await expect(layers(page)).toHaveText([/Step 3/, /Step 2/, /Step 1/]);
  await layers(page).filter({ hasText: 'Step 2' }).getByRole('button').first().click();
  await page.keyboard.press('Delete');
  await expect(layers(page)).toHaveText([/Step 2/, /Step 1/]);
  const s = await stored(page);
  expect(s.annotations.map((a) => (a as { n: number }).n)).toEqual([1, 2]);
});

test('adds and edits text', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, SIZE);
  await page.keyboard.press('t');
  await clickImage(page, 120, 150);
  const box = page.getByRole('textbox', { name: 'Text annotation' });
  await expect(box).toBeFocused();
  await box.fill('Check this');
  await box.press('Control+Enter');
  await expect(layers(page)).toHaveText([/Text · Check this/]);

  await page.keyboard.press('v');
  const p = await at(page, 125, 155);
  await page.mouse.dblclick(p.x, p.y);
  const again = page.getByRole('textbox', { name: 'Text annotation' });
  await again.fill('Check that');
  await again.press('Control+Enter');
  await expect(layers(page)).toHaveText([/Text · Check that/]);

  // Emptying a text removes it; Esc cancels an edit.
  await page.mouse.dblclick(p.x, p.y);
  await page.getByRole('textbox', { name: 'Text annotation' }).fill('');
  await page.getByRole('textbox', { name: 'Text annotation' }).press('Control+Enter');
  await expect(layers(page)).toHaveCount(0);

  await page.keyboard.press('t');
  await clickImage(page, 120, 150);
  await page.getByRole('textbox', { name: 'Text annotation' }).fill('never saved');
  await page.getByRole('textbox', { name: 'Text annotation' }).press('Escape');
  await expect(layers(page)).toHaveCount(0);
});

test('remembers colour and stroke per tool, and they survive a reload', async ({
  context,
  extensionId,
}) => {
  const page = await openSeeded(context, extensionId, SIZE);
  await page.keyboard.press('a');
  await page.getByRole('radio', { name: 'Cobalt' }).click();
  await page.getByRole('radio', { name: 'Bold 8' }).click();
  await page.keyboard.press('r');
  await expect(page.getByRole('radio', { name: 'Red' })).toBeChecked();
  await page.keyboard.press('a');
  await expect(page.getByRole('radio', { name: 'Cobalt' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Bold 8' })).toBeChecked();

  await dragImage(page, [100, 100], [400, 100]);
  let s = await stored(page);
  expect(s.annotations[0]).toMatchObject({ stroke: 8 });

  await page.reload();
  await expect(layers(page)).toHaveCount(1); // annotations persist with the capture
  await page.keyboard.press('a');
  await expect(page.getByRole('radio', { name: 'Cobalt' })).toBeChecked();

  // Colour and stroke stay editable after creation.
  await layers(page).first().getByRole('button').first().click();
  await page.getByRole('radio', { name: 'White' }).click();
  await page.getByRole('radio', { name: 'Thin 2' }).click();
  s = await stored(page);
  expect(s.annotations[0]).toMatchObject({ stroke: 2 });
  expect(s.annotations[0]!.color).toMatch(/^#(fff|ffffff)$/i);
});

test('layers: selection sync, hide and show', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, SIZE);
  await page.keyboard.press('r');
  await dragImage(page, [100, 100], [300, 200]);
  await page.keyboard.press('o');
  await dragImage(page, [100, 300], [300, 400]);
  const rows = layers(page);
  await expect(rows.first().getByRole('button').first()).toHaveAttribute('aria-pressed', 'true'); // newest selected

  await rows.nth(1).getByRole('button').first().click();
  await expect(rows.nth(1).getByRole('button').first()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('complementary', { name: 'Tool options' })).toContainText(
    'Rectangle',
  );

  await page.getByRole('button', { name: 'Hide Rectangle' }).click();
  await expect(page.getByRole('button', { name: 'Show Rectangle' })).toBeVisible();
  const s = await stored(page);
  expect(s.annotations.find((a) => a.kind === 'rect')).toMatchObject({ hidden: true });
  // A hidden annotation can't be picked on the canvas.
  await page.keyboard.press('Escape');
  await page.keyboard.press('v');
  await clickImage(page, 200, 150);
  await expect(rows.nth(1).getByRole('button').first()).toHaveAttribute('aria-pressed', 'false');
});

test('blur: live preview, styles, strength is one undo step', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, { ...SIZE, pattern: 'stripes' });
  const canvas = page.getByTestId('canvas');
  await page.keyboard.press('b');
  await dragImage(page, [100, 100], [400, 300]);
  await expect(layers(page)).toHaveText([/Blur · 60/]);
  await expect(canvas).toHaveAttribute('data-effects-ready', '1');
  await expect(page.getByText('Blur is baked into exported pixels')).toBeVisible();

  await page.getByRole('radio', { name: 'Pixelate' }).click();
  await expect(layers(page)).toHaveText([/Pixelate · 60/]);
  await page.getByRole('slider', { name: 'Strength' }).fill('90');
  await expect(layers(page)).toHaveText([/Pixelate · 90/]);
  await page.getByRole('radio', { name: 'Redact' }).click();
  await expect(page.getByRole('slider', { name: 'Strength' })).toHaveCount(0);
  await expect(layers(page)).toHaveText([/Redact/]);

  await page.keyboard.press('Control+z'); // redact → pixelate 90
  await expect(layers(page)).toHaveText([/Pixelate · 90/]);
  await page.keyboard.press('Control+z'); // the slider change → pixelate 60
  await expect(layers(page)).toHaveText([/Pixelate · 60/]);
  const s = await stored(page);
  expect(s.annotations[0]).toMatchObject({ kind: 'blur', style: 'pixelate', strength: 60 });
});

test('crop: aspect ratio, apply with Enter, cancel with Esc, remove', async ({
  context,
  extensionId,
}) => {
  const page = await openSeeded(context, extensionId, SIZE);
  await page.keyboard.press('c');
  await page.getByRole('radio', { name: '1:1' }).click();
  await dragImage(page, [100, 100], [500, 300]);
  await page.keyboard.press('Enter');
  let s = await stored(page);
  expect(s.crop).not.toBeNull();
  expect(s.crop!.w / s.crop!.h).toBeCloseTo(1, 1);
  await expect(page.getByRole('complementary', { name: 'Tool options' })).toContainText('Select'); // back to select

  await page.keyboard.press('c');
  await dragImage(page, [0, 0], [200, 100]);
  await page.keyboard.press('Escape'); // cancel: crop unchanged
  s = await stored(page);
  expect(s.crop!.w / s.crop!.h).toBeCloseTo(1, 1);

  await page.keyboard.press('c');
  await page.getByRole('button', { name: 'Remove crop' }).click();
  s = await stored(page);
  expect(s.crop).toBeNull();
  await page.keyboard.press('Control+z');
  s = await stored(page);
  expect(s.crop).not.toBeNull(); // crop changes are undoable
});

test('no console errors while annotating', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, { ...SIZE, pattern: 'stripes' });
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  for (const [k, from, to] of [
    ['a', [50, 50], [300, 50]],
    ['b', [50, 200], [300, 320]],
    ['p', [50, 400], [300, 460]],
  ] as const) {
    await page.keyboard.press(k);
    await dragImage(page, [...from], [...to]);
  }
  await page.keyboard.press('Control+z');
  await page.reload();
  await expect(page.getByTestId('canvas')).toBeVisible();
  expect(errors).toEqual([]);
});
