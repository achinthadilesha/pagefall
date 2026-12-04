import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

// Only exists inside the extension page (evaluated in the browser), not in the Node test process.
declare const chrome: { commands: { getAll(): Promise<Array<{ name?: string }>> } };

/** Collects console errors, page errors and any request that leaves the extension (there must be none). */
function watch(page: Page) {
  const problems: string[] = [];
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('request', (r) => {
    if (!/^(chrome-extension|data|blob):/.test(r.url())) problems.push(`network: ${r.url()}`);
  });
  return problems;
}

test('manifest registers the service worker and the three commands', async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  const commands = await page.evaluate(() => chrome.commands.getAll());
  expect(
    commands
      .map((c) => c.name)
      .filter((n) => n?.startsWith('capture-'))
      .sort(),
  ).toEqual(['capture-full', 'capture-region', 'capture-visible']);
});

test('UI playground renders every component in light and dark with no errors or network', async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  const problems = watch(page);
  await page.setViewportSize({ width: 1440, height: 1500 });
  await page.goto(`chrome-extension://${extensionId}/options.html#/ui`);

  await expect(page.getByRole('heading', { name: 'Pagefall UI playground' })).toBeVisible();
  for (const theme of ['light', 'dark']) {
    const panel = page.locator(`[data-theme=${theme}]`);
    await expect(panel.getByRole('radiogroup')).toHaveCount(2);
    await expect(panel.getByRole('switch')).toHaveCount(1);
    await expect(panel.getByRole('button', { name: /^Full page/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  }

  // Bundled font is actually in use (not a fallback).
  const family = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family);
  });
  expect(family.join()).toContain('Geist Variable');

  await page.screenshot({ path: 'test-results/screens/playground.png', fullPage: true });

  // Dialog opens as a modal and closes with Escape.
  await page.locator('[data-theme=dark]').getByRole('button', { name: 'Open dialog' }).click();
  await expect(page.getByRole('dialog', { name: 'Download capture' })).toBeVisible();
  await page.screenshot({ path: 'test-results/screens/dialog-dark.png' });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  expect(problems).toEqual([]);
});

test('popup, options and editor placeholders load without errors', async ({
  context,
  extensionId,
}) => {
  for (const [path, size] of [
    ['popup.html', { width: 400, height: 600 }],
    ['options.html', { width: 900, height: 400 }],
    ['editor.html', { width: 1440, height: 900 }],
  ] as const) {
    const page = await context.newPage();
    const problems = watch(page);
    await page.setViewportSize(size);
    await page.goto(`chrome-extension://${extensionId}/${path}`);
    await expect(page.locator('#root')).not.toBeEmpty();
    expect(problems, path).toEqual([]);
    await page.close();
  }
});
