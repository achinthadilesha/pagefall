import { expect, test } from './fixtures';
import {
  analyzeCapture,
  bandColor,
  FIXTURES,
  nextEditor,
  OVERLAY_COLORS,
  startCapture,
} from './capture-helpers';

for (const dpr of [1, 2]) {
  test.describe(`full page, DPR ${dpr}`, () => {
    test.use({ dpr });

    test('stitches a tall page with no seams, gaps or overlay', async ({ context }) => {
      const page = await context.newPage();
      await page.goto(`${FIXTURES}/tall.html`);
      await page.bringToFront();
      await page.evaluate(() => window.scrollTo(0, 1234));
      const styleTags = await page.evaluate(() => document.querySelectorAll('style').length);

      expect(await startCapture(context, 'full')).toMatchObject({ ok: true });
      const editor = await nextEditor(context, 120_000);
      const a = await analyzeCapture(editor.page, editor.id, {
        bandHeight: 100,
        bandCount: 100,
        forbidden: OVERLAY_COLORS,
      });
      expect(a.meta).toMatchObject({
        width: (await page.evaluate(() => window.innerWidth)) * dpr,
        height: 10000 * dpr,
        mode: 'full',
        truncated: false,
      });
      a.bands.forEach((rgb, i) => expect(rgb, `band ${i}`).toEqual(bandColor(i)));
      expect(a.forbiddenHits).toBe(0);

      // The page is left exactly as it was found.
      expect(await page.evaluate(() => window.scrollY)).toBe(1234);
      expect(await page.evaluate(() => document.querySelectorAll('pagefall-overlay').length)).toBe(
        0,
      );
      expect(await page.evaluate(() => document.querySelectorAll('style').length)).toBe(styleTags);
      expect(await page.evaluate(() => document.documentElement.style.cssText)).toBe('');
    });

    test('a fixed header appears once, at the top', async ({ context }) => {
      const page = await context.newPage();
      await page.goto(`${FIXTURES}/sticky.html`);
      await page.bringToFront();
      expect(await startCapture(context, 'full')).toMatchObject({ ok: true });
      const editor = await nextEditor(context, 120_000);
      const a = await analyzeCapture(editor.page, editor.id, {
        bandHeight: 100,
        bandCount: 30,
        yOffset: 60,
        rowColor: [250, 0, 250],
      });
      expect(a.meta.height).toBe(3060 * dpr);
      expect(a.rowColorCount).toBe(60 * dpr);
      expect(a.firstRow).toEqual([250, 0, 250]);
      a.bands.forEach((rgb, i) => expect(rgb, `band ${i}`).toEqual(bandColor(i)));
      // Fixed header style is restored.
      expect(await page.evaluate(() => document.getElementById('hdr')!.style.cssText)).toBe('');
    });
  });
}

test('captures the inner scrolling area of an app shell', async ({ context }) => {
  const page = await context.newPage();
  await page.goto(`${FIXTURES}/inner.html`);
  await page.bringToFront();
  const vw = await page.evaluate(() => window.innerWidth);
  expect(await startCapture(context, 'full')).toMatchObject({ ok: true });
  const editor = await nextEditor(context, 120_000);
  const a = await analyzeCapture(editor.page, editor.id, {
    bandHeight: 100,
    bandCount: 30,
    sampleX: 5,
  });
  expect(a.meta).toMatchObject({ width: vw - 200, height: 3000 });
  a.bands.forEach((rgb, i) => expect(rgb, `band ${i}`).toEqual(bandColor(i)));
  expect(await page.evaluate(() => document.getElementById('main')!.scrollTop)).toBe(0);
});

test('stops at the height cap and flags the capture as truncated', async ({ context }) => {
  const page = await context.newPage();
  await page.goto(`${FIXTURES}/huge.html`);
  await page.bringToFront();
  expect(await startCapture(context, 'full')).toMatchObject({ ok: true });
  const editor = await nextEditor(context, 240_000);
  const a = await analyzeCapture(editor.page, editor.id, { bandHeight: 100, bandCount: 10 });
  expect(a.meta.truncated).toBe(true);
  expect(a.meta.height).toBeLessThanOrEqual(32_000);
  expect(a.meta.height).toBeGreaterThan(20_000);
  a.bands.forEach((rgb, i) => expect(rgb, `band ${i}`).toEqual(bandColor(i)));
});

test('Esc cancels, restores the page and opens no editor', async ({ context }) => {
  const page = await context.newPage();
  await page.goto(`${FIXTURES}/tall.html`);
  await page.bringToFront();
  await page.evaluate(() => window.scrollTo(0, 500));
  void startCapture(context, 'full');
  await expect
    .poll(() => page.evaluate(() => document.querySelectorAll('pagefall-overlay').length))
    .toBe(1);
  await page.keyboard.press('Escape');
  await expect
    .poll(() => page.evaluate(() => document.querySelectorAll('pagefall-overlay').length), {
      timeout: 15_000,
    })
    .toBe(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(500);
  await page.waitForTimeout(1000);
  expect(context.pages().filter((p) => p.url().includes('editor.html'))).toHaveLength(0);
});
