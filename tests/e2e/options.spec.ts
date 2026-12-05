import { expect, test } from './fixtures';
import { openSeeded } from './editor-helpers';

declare const chrome: { storage: { local: { get(k: string): Promise<Record<string, unknown>> } } };

const settingsOf = (page: import('@playwright/test').Page) =>
  page.evaluate(
    async () => (await chrome.storage.local.get('settings')).settings as Record<string, unknown>,
  );

test('settings save as they change and survive a reload', async ({ context, extensionId }) => {
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(page.getByRole('heading', { name: 'Pagefall settings' })).toBeVisible();

  await page.getByRole('radio', { name: 'Visible area' }).click();
  await page.getByRole('radio', { name: 'JPEG' }).click();
  await page.getByRole('slider', { name: 'JPEG quality' }).fill('70');
  await expect(page.getByRole('radio', { name: 'Original' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await page.getByRole('radio', { name: '75%' }).click();
  await page.getByRole('switch', { name: /Open editor after capture/ }).click();
  await page.getByRole('textbox', { name: 'File name' }).fill('shot-{host}');
  await expect(page.getByText('shot-northwind-dev.jpg')).toBeVisible();

  await expect
    .poll(() => settingsOf(page))
    .toMatchObject({
      mode: 'visible',
      format: 'jpeg',
      jpegQuality: 70,
      openEditor: false,
      filenameTemplate: 'shot-{host}',
    });

  await page.reload();
  await expect(page.getByRole('radio', { name: 'Visible area' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(page.getByRole('radio', { name: 'JPEG' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('textbox', { name: 'File name' })).toHaveValue('shot-{host}');
  await expect(page.getByText('Version')).toBeVisible();
  await expect(
    page.getByText('https://achinthadilesha.github.io/pagefall/privacy.html'),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: /@/ })).toHaveAttribute('href', /^mailto:/);
  expect(errors).toEqual([]);
});

test('clear all captures asks first, then deletes them', async ({ context, extensionId }) => {
  const editor = await openSeeded(context, extensionId, { width: 800, height: 900 });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(page.getByTestId('usage')).toContainText('1 capture');

  await page.getByRole('button', { name: 'Clear all captures' }).click();
  await expect(page.getByRole('dialog', { name: 'Delete all saved captures?' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByTestId('usage')).toContainText('1 capture');

  await page.getByRole('button', { name: 'Clear all captures' }).click();
  await page.getByRole('button', { name: 'Delete all' }).click();
  await expect(page.getByTestId('usage')).toHaveText('None');
  await expect(page.getByRole('button', { name: 'Clear all captures' })).toBeDisabled();

  await editor.reload();
  await expect(editor.getByText('This capture is no longer available.')).toBeVisible();
});

test('history lists captures, opens one and deletes one', async ({ context, extensionId }) => {
  const a = await openSeeded(context, extensionId, { width: 800, height: 900 });
  const b = await openSeeded(context, extensionId, { width: 600, height: 500 });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/editor.html#/history`);
  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(2);

  await page
    .getByRole('button', { name: /^Delete/ })
    .first()
    .click();
  await expect(page.getByRole('listitem')).toHaveCount(1);

  await page.getByRole('link', { name: /Seeded capture/ }).click();
  await expect(page.getByTestId('canvas')).toBeVisible();
  expect([a.captureId, b.captureId].some((id) => page.url().endsWith(id))).toBe(true);

  await page.goto(`chrome-extension://${extensionId}/editor.html#/history`);
  await page.reload();
  await page.getByRole('button', { name: /^Delete/ }).click();
  await expect(page.getByText('No saved captures.')).toBeVisible();
});

test('turning history off keeps only the latest capture', async ({ context, extensionId }) => {
  await openSeeded(context, extensionId, { width: 800, height: 900 });
  const latest = await openSeeded(context, extensionId, { width: 600, height: 500 });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(page.getByTestId('usage')).toContainText('2 captures');

  await page.getByRole('switch', { name: /Keep recent captures/ }).click();
  await expect(page.getByRole('dialog', { name: 'Turn off history?' })).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText('Your latest capture stays');
  await page.getByRole('button', { name: 'Turn off' }).click();

  await expect(page.getByTestId('usage')).toContainText('1 capture');
  await expect.poll(() => settingsOf(page)).toMatchObject({ keepHistory: false });
  await latest.reload();
  await expect(latest.getByTestId('canvas')).toBeVisible();
});
