import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';

async function openSeeded(
  context: import('@playwright/test').BrowserContext,
  extensionId: string,
  opts: { width: number; height: number; scale?: number; truncated?: boolean },
): Promise<Page> {
  const seeder = await context.newPage();
  await seeder.goto(`chrome-extension://${extensionId}/editor.html`);
  await seeder.waitForFunction(() => 'pfSeedCapture' in globalThis);
  const id = await seeder.evaluate(
    (o) =>
      (globalThis as unknown as { pfSeedCapture(o: object): Promise<string> }).pfSeedCapture(o),
    opts,
  );
  await seeder.goto(`chrome-extension://${extensionId}/editor.html#/capture/${id}`);
  await seeder.reload();
  await expect(seeder.getByTestId('canvas')).toBeVisible();
  return seeder;
}

const zoomOf = async (p: Page) => Number(await p.getByTestId('canvas').getAttribute('data-zoom'));

test('lays out header, tool rail, canvas, side panel and status bar', async ({
  context,
  extensionId,
}) => {
  const page = await openSeeded(context, extensionId, { width: 1440, height: 3000 });
  await expect(page.getByRole('banner')).toContainText('Seeded capture');
  await expect(page.getByRole('banner')).toContainText('1440 × 3,000 px · full page');
  await expect(page.getByRole('navigation', { name: 'Tools' }).getByRole('button')).toHaveCount(10);
  await expect(page.getByRole('complementary', { name: 'Tool options' })).toContainText('Select');
  await expect(page.getByRole('contentinfo')).toContainText('1440 × 3,000');
  // Fit width is capped at 100%: a 1440 px page in a ~1000 px canvas shrinks.
  expect(await zoomOf(page)).toBeLessThan(1);
});

test('tool shortcuts and rail switch the active tool', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, { width: 800, height: 1200 });
  const side = page.getByRole('complementary', { name: 'Tool options' });
  // The editor is still settling right after load, so a first key press can be missed; retry it.
  await expect(async () => {
    await page.keyboard.press('b');
    await expect(side).toContainText('Blur', { timeout: 500 });
  }).toPass({ timeout: 10_000 });
  await expect(page.getByRole('button', { name: 'Blur (B)' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Arrow (A)' }).click();
  await expect(side).toContainText('Arrow');
  await page.keyboard.press('Control+Digit1');
});

test('zoom buttons, shortcuts and wheel stay within 10–400%', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, { width: 800, height: 1200 });
  const canvas = page.getByTestId('canvas');
  await page.getByRole('button', { name: 'Zoom in' }).click();
  expect(await zoomOf(page)).toBeGreaterThan(1);
  await page.keyboard.press('Control+Digit1');
  await expect(page.getByTestId('zoom-value')).toHaveText('100%');
  await page.keyboard.press('Control+Digit0');
  await expect(page.getByTestId('zoom-value')).toHaveText('100%'); // fit width caps at 100% for a narrow page

  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 200, box.y + 200);
  for (let i = 0; i < 40; i++) await page.mouse.wheel(0, -400); // plain wheel scrolls, never zooms
  expect(await zoomOf(page)).toBe(1);
  await page.keyboard.down('Control');
  for (let i = 0; i < 40; i++) await page.mouse.wheel(0, -300);
  await page.keyboard.up('Control');
  expect(await zoomOf(page)).toBeCloseTo(4, 3);
  await page.keyboard.down('Control');
  for (let i = 0; i < 80; i++) await page.mouse.wheel(0, 300);
  await page.keyboard.up('Control');
  expect(await zoomOf(page)).toBeCloseTo(0.1, 3);
});

test('a 30,000 px capture only decodes the tiles on screen and scrolls to the end', async ({
  context,
  extensionId,
}) => {
  const page = await openSeeded(context, extensionId, { width: 1440, height: 30_000 });
  const canvas = page.getByTestId('canvas');
  await page.getByRole('button', { name: 'Zoom in' }).click(); // 150%… then back to 100% for a clear reading
  await page.keyboard.press('Control+Digit1');
  await expect(canvas).toHaveAttribute('data-tiles-total', '4');
  await expect
    .poll(async () => Number(await canvas.getAttribute('data-tiles-decoded')))
    .toBeGreaterThan(0);
  expect(Number(await canvas.getAttribute('data-tiles-decoded'))).toBeLessThanOrEqual(2);

  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 300, box.y + 300);
  for (let i = 0; i < 80; i++) await page.mouse.wheel(0, 600);
  await expect(page.getByRole('contentinfo')).toContainText('30,000 px');
  await expect
    .poll(async () => Number(await canvas.getAttribute('data-tiles-decoded')))
    .toBeGreaterThan(0);
  expect(Number(await canvas.getAttribute('data-tiles-decoded'))).toBeLessThanOrEqual(5);
});

test('minimap appears for tall pages and jumps the viewport', async ({ context, extensionId }) => {
  const short = await openSeeded(context, extensionId, { width: 800, height: 600 });
  await expect(short.getByTestId('minimap')).toHaveCount(0);

  const tall = await openSeeded(context, extensionId, { width: 800, height: 20_000 });
  const map = tall.getByTestId('minimap');
  await expect(map).toBeVisible();
  const before = await tall.getByTestId('canvas').getAttribute('data-view-y');
  const b = (await map.boundingBox())!;
  await tall.mouse.click(b.x + b.width / 2, b.y + b.height * 0.8);
  await expect.poll(() => tall.getByTestId('canvas').getAttribute('data-view-y')).not.toBe(before);
  expect(Number(await tall.getByTestId('canvas').getAttribute('data-view-y'))).toBeLessThan(
    -10_000,
  );
});

test('Space+drag pans the page', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, { width: 800, height: 5000 });
  const canvas = page.getByTestId('canvas');
  const box = (await canvas.boundingBox())!;
  const start = Number(await canvas.getAttribute('data-view-y'));
  await page.mouse.move(box.x + 300, box.y + 400);
  await page.keyboard.down('Space');
  await page.mouse.down();
  await page.mouse.move(box.x + 300, box.y + 200, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.up('Space');
  expect(Number(await canvas.getAttribute('data-view-y'))).toBeCloseTo(start - 200, -1);
});

test('renames the capture from the title', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, { width: 800, height: 900 });
  await page.getByRole('button', { name: 'Seeded capture' }).click();
  const input = page.getByRole('textbox', { name: 'Capture title' });
  await input.fill('Pricing page');
  await input.press('Enter');
  await expect(page.getByRole('banner')).toContainText('Pricing page');
  await page.reload();
  await expect(page.getByRole('banner')).toContainText('Pricing page');
});

test('shows a notice when the capture was cut at the height cap', async ({
  context,
  extensionId,
}) => {
  const page = await openSeeded(context, extensionId, {
    width: 800,
    height: 3000,
    truncated: true,
  });
  await expect(
    page.getByRole('status').filter({ hasText: 'Capture stopped at 3,000 px' }),
  ).toBeVisible();
});

test('no console errors while editing', async ({ context, extensionId }) => {
  const errors: string[] = [];
  const page = await openSeeded(context, extensionId, { width: 1000, height: 4000 });
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.getByRole('button', { name: 'Zoom out' }).click();
  await page.keyboard.press('Control+Digit0');
  await page.reload();
  await expect(page.getByTestId('canvas')).toBeVisible();
  expect(errors).toEqual([]);
});
