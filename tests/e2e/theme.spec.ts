import { expect, test } from './fixtures';
import { openSeeded } from './editor-helpers';

const bg = (page: import('@playwright/test').Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const root = (page: import('@playwright/test').Page, token: string) =>
  page.evaluate(
    (t) => getComputedStyle(document.documentElement).getPropertyValue(t).trim(),
    token,
  );

for (const [name, path] of [
  ['popup', 'popup.html'],
  ['settings', 'options.html'],
  ['history', 'editor.html#/history'],
] as const) {
  test(`${name} follows the system colour scheme`, async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(`chrome-extension://${extensionId}/${path}`);
    await page.waitForTimeout(300);
    expect(await bg(page)).toBe('rgb(255, 255, 255)');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => bg(page)).toBe('rgb(20, 23, 28)');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => bg(page)).toBe('rgb(255, 255, 255)');
  });
}

test('the editor has a light and a dark look and the canvas colours follow', async ({
  context,
  extensionId,
}) => {
  const page = await openSeeded(context, extensionId, { width: 800, height: 900 });
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => root(page, '--pf-chrome')).toMatch(/^#(fff|ffffff)$/);
  const light = await page
    .locator('aside[aria-label="Tool options"]')
    .evaluate((e) => getComputedStyle(e).backgroundColor);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => root(page, '--pf-chrome')).toBe('#14171c');
  const dark = await page
    .locator('aside[aria-label="Tool options"]')
    .evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(light).toBe('rgb(255, 255, 255)');
  expect(dark).toBe('rgb(20, 23, 28)');
  await expect(page.getByTestId('canvas')).toBeVisible();
});

test('annotation colours stay the same in both schemes', async ({ context, extensionId }) => {
  const page = await openSeeded(context, extensionId, { width: 800, height: 900 });
  const read = () => root(page, '--pf-ann-red');
  await page.emulateMedia({ colorScheme: 'light' });
  const a = await read();
  await page.emulateMedia({ colorScheme: 'dark' });
  expect(await read()).toBe(a);
});
