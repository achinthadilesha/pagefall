import type { Page } from '@playwright/test';
import { expect, test, watch } from './fixtures';

const OK_TAB = 'tabUrl=https%3A%2F%2Fexample.com%2F';

async function openPopup(page: Page, extensionId: string, query = `${OK_TAB}&mock=recents`) {
  await page.setViewportSize({ width: 400, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html?${query}`);
  await expect(page.getByRole('heading', { name: 'Capture' })).toBeVisible();
}

test.describe('popup', () => {
  test('defaults, mode/format switching, quality label and persistence', async ({
    context,
    extensionId,
  }) => {
    const page = await context.newPage();
    const problems = watch(page);
    await openPopup(page, extensionId);

    const full = page.getByRole('button', { name: /^Full page/ });
    await expect(full).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Capture full page' })).toBeVisible();
    await expect(page.getByText(/^Quality/)).toHaveCount(0);
    await page.screenshot({ path: 'test-results/screens/popup-default.png' });

    await page.getByRole('button', { name: /^Region/ }).click();
    await expect(page.getByRole('button', { name: 'Select a region' })).toBeVisible();
    await page.getByRole('radio', { name: 'JPEG' }).click();
    await expect(page.getByText('Quality 90%')).toBeVisible();
    const toggle = page.getByRole('switch', { name: 'Open editor after capture' });
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await toggle.click();
    await page.screenshot({ path: 'test-results/screens/popup-jpeg.png' });

    // Settings survive a reload (chrome.storage.local).
    await page.reload();
    await expect(page.getByRole('button', { name: /^Region/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('radio', { name: 'JPEG' })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('switch', { name: 'Open editor after capture' })).toHaveAttribute(
      'aria-checked',
      'false',
    );

    expect(problems).toEqual([]);
  });

  test('shows recent captures with meta and format chip', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPopup(page, extensionId);
    const first = page.getByRole('link', { name: /northwind\.dev — Pricing/ });
    await expect(first).toContainText('1440 × 6,820 · 2 min ago');
    await expect(first).toContainText('PNG');
    await expect(page.getByRole('link', { name: /Q3 metrics dashboard/ })).toContainText(
      'Yesterday',
    );
    await expect(page.getByRole('link', { name: 'See all' })).toBeVisible();
  });

  test('shows an empty state when there are no recent captures', async ({
    context,
    extensionId,
  }) => {
    const page = await context.newPage();
    await openPopup(page, extensionId, OK_TAB);
    await expect(page.getByText('No recent captures.')).toBeVisible();
  });

  test('restricted page: notice replaces the tiles and the button is disabled', async ({
    context,
    extensionId,
  }) => {
    const page = await context.newPage();
    for (const url of [
      'chrome://extensions',
      'https://chromewebstore.google.com/detail/x/abc',
      'https://example.com/a.pdf',
    ]) {
      await openPopup(page, extensionId, `tabUrl=${encodeURIComponent(url)}`);
      await expect(page.getByText("Chrome doesn't allow capturing this page.")).toBeVisible();
      await expect(page.getByRole('button', { name: /^Full page/ })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Capture full page' })).toBeDisabled();
    }
    await page.screenshot({ path: 'test-results/screens/popup-restricted.png' });
  });

  test('is fully keyboard operable in a logical order', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPopup(page, extensionId);

    const name = () =>
      page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        return el?.getAttribute('aria-label') ?? el?.textContent?.trim().replace(/\s+/g, ' ') ?? '';
      });
    const order: string[] = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      order.push(await name());
    }
    expect(order).toEqual([
      'History',
      'Settings',
      expect.stringMatching(/^Full page/),
      expect.stringMatching(/^Visible area/),
      expect.stringMatching(/^Region/),
      'PNG',
      'Open editor after capture',
      'Capture full page',
      'See all',
      expect.stringContaining('northwind.dev'),
      expect.stringContaining('Q3 metrics'),
      'Keyboard shortcuts',
    ]);

    // Arrow keys move through the format radios; focus ring is visible on focused controls.
    await page.getByRole('radio', { name: 'PNG' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('radio', { name: 'JPEG' })).toBeFocused();
    await expect(page.getByRole('radio', { name: 'JPEG' })).toHaveAttribute('aria-checked', 'true');
    const outline = await page
      .getByRole('radio', { name: 'JPEG' })
      .evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).toBe('solid');

    // Space toggles the switch.
    await page.getByRole('switch').focus();
    await page.keyboard.press('Space');
    await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
  });
});
