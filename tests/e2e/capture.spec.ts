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
  test.describe(`DPR ${dpr}`, () => {
    test.use({ dpr });

    test('visible capture is pixel-exact and opens in the editor', async ({ context }) => {
      const page = await context.newPage();
      await page.goto(`${FIXTURES}/tall.html`);
      await page.bringToFront();
      const vw = await page.evaluate(() => window.innerWidth);
      const vh = await page.evaluate(() => window.innerHeight);
      expect(await page.evaluate(() => window.devicePixelRatio)).toBe(dpr);

      const res = await startCapture(context, 'visible');
      expect(res, JSON.stringify(res)).toMatchObject({ ok: true });
      const editor = await nextEditor(context);
      const a = await analyzeCapture(editor.page, editor.id, {
        bandHeight: 100,
        bandCount: 7,
        forbidden: OVERLAY_COLORS,
      });
      expect(a.meta).toMatchObject({
        width: vw * dpr,
        height: vh * dpr,
        scale: dpr,
        mode: 'visible',
        truncated: false,
      });
      a.bands.forEach((rgb, i) => expect(rgb, `band ${i}`).toEqual(bandColor(i)));
      expect(a.forbiddenHits).toBe(0);
    });

    test('region capture crops to the selection and never includes the overlay', async ({
      context,
    }) => {
      const page = await context.newPage();
      await page.goto(`${FIXTURES}/tall.html`);
      await page.bringToFront();

      await startCapture(context, 'region');
      await expect(page.getByRole('status')).toHaveCount(0); // closed shadow DOM: nothing leaks to the page tree
      await page.mouse.move(100, 97);
      await page.mouse.down();
      await page.mouse.move(500, 397, { steps: 5 });
      await page.mouse.up();
      for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown'); // nudge to y = 102
      await page.keyboard.press('Enter');

      const editor = await nextEditor(context);
      const a = await analyzeCapture(editor.page, editor.id, {
        bandHeight: 100,
        bandCount: 3,
        yOffset: -2, // output row 0 is page y 102 → band 1 starts 2px above the output's top... see below
        forbidden: OVERLAY_COLORS,
      });
      expect(a.meta).toMatchObject({
        width: 400 * dpr,
        height: 300 * dpr,
        mode: 'region',
        scale: dpr,
      });
      // Output rows map to page y 102..402. The first band boundary (y = 200) is at output y 98.
      expect(a.firstRow).toEqual(bandColor(1));
      expect(a.forbiddenHits).toBe(0);
    });

    test('Esc cancels the region selection and removes the overlay', async ({ context }) => {
      const page = await context.newPage();
      await page.goto(`${FIXTURES}/tall.html`);
      await page.bringToFront();
      await startCapture(context, 'region');
      await page.mouse.move(50, 50);
      await page.mouse.down();
      await page.mouse.move(300, 300, { steps: 3 });
      await page.mouse.up();
      await page.keyboard.press('Escape');
      await expect
        .poll(() => page.evaluate(() => document.querySelectorAll('pagefall-overlay').length))
        .toBe(0);
      await page.waitForTimeout(800);
      expect(context.pages().filter((p) => p.url().includes('editor.html'))).toHaveLength(0);
    });
  });
}
