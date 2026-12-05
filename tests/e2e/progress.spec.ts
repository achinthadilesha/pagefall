import { expect, test, watch } from './fixtures';
import { FIXTURES, nextEditor, progressWindow, startCapture } from './capture-helpers';

test('a full-page capture opens a progress window, shows live progress and closes itself', async ({
  context,
}) => {
  test.setTimeout(120_000);
  const page = await context.newPage();
  await page.goto(`${FIXTURES}/tall.html`);
  await page.bringToFront();
  void startCapture(context, 'full');

  const win = await progressWindow(context);
  const problems = watch(win);
  await expect(win.getByRole('heading', { name: 'Capturing full page' })).toBeVisible();
  await expect(win.getByRole('progressbar', { name: 'Capture progress' })).toBeVisible();
  await expect(win.getByText(/^Frame \d+ of \d+$/)).toBeVisible({ timeout: 15_000 });
  await expect(win.getByRole('button', { name: /^Cancel/ })).toBeEnabled();

  // The bar moves forward.
  const bar = win.getByRole('progressbar');
  await expect.poll(async () => Number(await bar.getAttribute('aria-valuenow'))).toBeGreaterThan(0);
  const first = Number(await bar.getAttribute('aria-valuenow'));
  await expect
    .poll(async () => Number(await bar.getAttribute('aria-valuenow')), { timeout: 30_000 })
    .toBeGreaterThan(first);
  // The preview canvas has real pixels (the captured frames are drawn into it).
  expect(
    await win.locator('canvas').evaluate((c: HTMLCanvasElement) => {
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let colours = 0;
      const seen = new Set<number>();
      for (let i = 0; i < d.length && colours < 8; i += 4 * 97) {
        const k = (d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!;
        if (!seen.has(k)) {
          seen.add(k);
          colours++;
        }
      }
      return colours;
    }),
  ).toBeGreaterThanOrEqual(4);

  // It finishes: the editor opens and the window closes by itself.
  const { page: editor } = await nextEditor(context, 90_000);
  await expect(editor.getByTestId('canvas')).toBeVisible();
  await expect.poll(() => win.isClosed(), { timeout: 15_000 }).toBe(true);
  expect(problems).toEqual([]);
  // The page itself carries no progress UI any more.
  expect(await page.evaluate(() => document.querySelectorAll('pagefall-overlay').length)).toBe(0);
});

test('Cancel in the progress window stops the capture and restores the page', async ({
  context,
}) => {
  const page = await context.newPage();
  await page.goto(`${FIXTURES}/tall.html`);
  await page.bringToFront();
  await page.evaluate(() => window.scrollTo(0, 500));
  void startCapture(context, 'full');

  const win = await progressWindow(context);
  await expect(win.getByText(/^Frame \d+ of \d+$/)).toBeVisible({ timeout: 15_000 });
  await win.getByRole('button', { name: /^Cancel/ }).click();
  await expect(win.getByRole('heading', { name: /Cancelling|Capture cancelled/ })).toBeVisible();
  await expect.poll(() => win.isClosed(), { timeout: 20_000 }).toBe(true);
  await expect
    .poll(() => page.evaluate(() => document.querySelectorAll('pagefall-overlay').length))
    .toBe(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(500);
  await page.waitForTimeout(1000);
  expect(context.pages().filter((p) => p.url().includes('editor.html'))).toHaveLength(0);
});

test('closing the progress window cancels the capture', async ({ context }) => {
  const page = await context.newPage();
  await page.goto(`${FIXTURES}/tall.html`);
  await page.bringToFront();
  await page.evaluate(() => window.scrollTo(0, 300));
  void startCapture(context, 'full');

  const win = await progressWindow(context);
  await expect(win.getByText(/^Frame \d+ of \d+$/)).toBeVisible({ timeout: 15_000 });
  await win.close({ runBeforeUnload: true });
  await expect
    .poll(() => page.evaluate(() => document.querySelectorAll('pagefall-overlay').length), {
      timeout: 20_000,
    })
    .toBe(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(300);
  await page.waitForTimeout(1000);
  expect(context.pages().filter((p) => p.url().includes('editor.html'))).toHaveLength(0);
});

test('region and visible captures open no progress window', async ({ context }) => {
  const page = await context.newPage();
  await page.goto(`${FIXTURES}/short.html`);
  await page.bringToFront();
  await startCapture(context, 'visible');
  await nextEditor(context);
  expect(context.pages().filter((p) => p.url().includes('progress.html'))).toHaveLength(0);
});

test('a second capture on a busy tab is refused', async ({ context }) => {
  const page = await context.newPage();
  await page.goto(`${FIXTURES}/tall.html`);
  await page.bringToFront();
  void startCapture(context, 'full');
  const win = await progressWindow(context);
  await expect(win.getByText(/^Frame \d+ of \d+$/)).toBeVisible({ timeout: 15_000 });
  expect(await startCapture(context, 'full')).toMatchObject({ ok: false, reason: 'busy' });
  await win.getByRole('button', { name: /^Cancel/ }).click();
  await expect.poll(() => win.isClosed(), { timeout: 20_000 }).toBe(true);
  // Once cancelled the tab is free again.
  await expect
    .poll(async () => ((await startCapture(context, 'visible')) as { ok: boolean }).ok, {
      timeout: 10_000,
    })
    .toBe(true);
});
