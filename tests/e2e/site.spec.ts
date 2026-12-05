import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';

const SITE = fileURLToPath(new URL('../../site/', import.meta.url));
const url = (page: string) => pathToFileURL(SITE + page).href;
const PAGES = ['index.html', 'privacy.html', 'terms.html'];

for (const name of PAGES) {
  test(`${name}: loads cleanly, offline, with no scripts`, async ({ page }) => {
    const problems: string[] = [];
    page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('request', (r) => {
      if (!r.url().startsWith('file:')) problems.push(`network: ${r.url()}`);
    });
    await page.goto(url(name));
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    expect(await page.locator('script').count()).toBe(0);
    expect(problems).toEqual([]);

    // Local links and assets exist.
    const refs = await page.evaluate(() =>
      [...document.querySelectorAll('[href],[src]')].map(
        (e) => e.getAttribute('href') ?? e.getAttribute('src') ?? '',
      ),
    );
    for (const ref of refs) {
      if (/^(https?:|mailto:|#)/.test(ref) || ref === '') continue;
      expect(existsSync(SITE + ref.split('#')[0]), ref).toBe(true);
    }
  });

  test(`${name}: fits a 375 px phone without sideways scrolling`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(url(name));
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test('landing page has the sections in order, with real buttons and links', async ({ page }) => {
  await page.goto(url('index.html'));
  await expect(page.getByRole('heading', { level: 1 })).toContainText('The whole page.');
  const headings = await page.getByRole('heading', { level: 2 }).allTextContents();
  expect(headings).toEqual([
    'Three steps to a file',
    "Everything you need, nothing you don't",
    'Hidden means hidden',
    'Free. Every feature.',
    'Questions',
    'Capture the whole page.',
  ]);
  await expect(page.locator('details')).toHaveCount(4);
  await expect(page.getByRole('link', { name: 'Add to Chrome' })).toHaveCount(3);
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeAttached();
  await expect(page.getByRole('link', { name: /@/ })).toHaveAttribute('href', /^mailto:/);
  await expect(page.getByText('© Achintha Dilesha')).toBeVisible();
});

test('privacy page carries the policy, including the history sentence', async ({ page }) => {
  await page.goto(url('privacy.html'));
  const text = (await page.locator('article').innerText()).replace(/\s+/g, ' ');
  const doc = readFileSync(
    fileURLToPath(new URL('../../docs/06-PRIVACY-POLICY.md', import.meta.url)),
    'utf-8',
  );
  expect(text).toContain(
    'a recent capture is stored as it was taken, before any blur or redaction you added',
  );
  expect(text).toContain('The extension makes no network requests');
  for (const h of doc.match(/^## .+$/gm) ?? []) {
    await expect(page.getByRole('heading', { level: 2, name: h.slice(3) })).toBeVisible();
  }
  await expect(page.getByText('© Achintha Dilesha').first()).toBeVisible();
});

test('no tracking: no cookies, no analytics words', async ({ page, context }) => {
  for (const name of PAGES) {
    await page.goto(url(name));
    expect(await page.evaluate(() => document.cookie)).toBe('');
    const html = readFileSync(SITE + name, 'utf-8');
    expect(html).not.toMatch(/google-analytics|gtag|googletagmanager|plausible|fonts\.googleapis/i);
  }
  expect(await context.cookies()).toEqual([]);
});
