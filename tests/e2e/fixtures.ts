import { chromium, test as base } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const EXTENSION_PATH = fileURLToPath(new URL('../../.output/chrome-mv3-e2e', import.meta.url));

/** Launches Chromium with the e2e build of the extension loaded. */
export const test = base.extend<{ context: BrowserContext; extensionId: string; dpr: number }>({
  dpr: [1, { option: true }],
  context: async ({ dpr }, use) => {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      // No emulated viewport: it would override the real scale factor below.
      viewport: null,
      args: [
        `--force-device-scale-factor=${dpr}`,
        '--window-size=1280,800',
        `--disable-extensions-except=${EXTENSION_PATH}`,
        `--load-extension=${EXTENSION_PATH}`,
      ],
    });
    await use(context);
    await context.close();
  },
  extensionId: async ({ context }, use) => {
    let [worker] = context.serviceWorkers();
    worker ??= await context.waitForEvent('serviceworker');
    await use(new URL(worker.url()).host);
  },
});

export const expect = test.expect;

/** Collects console errors, page errors and any request that leaves the extension (there must be none). */
export function watch(page: Page) {
  const problems: string[] = [];
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('request', (r) => {
    if (!/^(chrome-extension|data|blob):/.test(r.url())) problems.push(`network: ${r.url()}`);
  });
  return problems;
}
