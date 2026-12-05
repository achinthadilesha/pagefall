import { existsSync, readFileSync, rmSync } from 'node:fs';
import { expect, test } from './fixtures';
import { FIXTURES, startCapture } from './capture-helpers';

interface DownloadItem {
  filename: string;
  state: string;
  mime: string;
  finalUrl: string;
}
declare const chrome: {
  storage: { local: { set(v: object): Promise<void> } };
  tabs: { query(q: object): Promise<Array<{ id?: number }>> };
  action: { getTitle(d: { tabId: number }): Promise<string> };
  downloads: {
    search(q: object): Promise<DownloadItem[]>;
    erase(q: object): Promise<number[]>;
  };
};

test('saves straight to a file when "Open editor after capture" is off', async ({ context }) => {
  let [worker] = context.serviceWorkers();
  worker ??= await context.waitForEvent('serviceworker');
  await worker.evaluate(() =>
    chrome.storage.local.set({
      settings: {
        openEditor: false,
        format: 'png',
        resolution: 100,
        filenameTemplate: 'direct-{host}',
      },
    }),
  );

  const page = await context.newPage();
  await page.goto(`${FIXTURES}/tall.html`);
  await page.bringToFront();
  const vw = await page.evaluate(() => window.innerWidth);
  const vh = await page.evaluate(() => window.innerHeight);
  const before = context.pages().length;

  expect(await startCapture(context, 'visible')).toMatchObject({ ok: true });

  // Playwright redirects downloads into its own folder under a generated name, so the requested file
  // name is checked through the confirmation shown on the toolbar icon instead.
  let file = '';
  await expect
    .poll(
      async () => {
        const items = await worker.evaluate(() =>
          chrome.downloads.search({ orderBy: ['-startTime'], limit: 5 }),
        );
        const item = items.find((i) => i.finalUrl.startsWith('blob:chrome-extension://'));
        if (item?.state === 'complete') file = item.filename;
        return item?.state;
      },
      { timeout: 30_000 },
    )
    .toBe('complete');

  try {
    expect(existsSync(file)).toBe(true);
    const png = readFileSync(file);
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    // IHDR width/height at bytes 16..24; DPR 1 so the file is exactly the viewport.
    expect(png.readUInt32BE(16)).toBe(vw);
    expect(png.readUInt32BE(20)).toBe(vh);
    const [tab] = await worker.evaluate(() =>
      chrome.tabs.query({ url: 'http://127.0.0.1:4173/*' }),
    );
    await expect
      .poll(() => worker.evaluate((id) => chrome.action.getTitle({ tabId: id }), tab!.id!))
      .toBe('Saved direct-127-0-0-1.png');
  } finally {
    if (file && existsSync(file)) rmSync(file);
    await worker.evaluate(() => chrome.downloads.erase({}));
  }
  // No editor tab was opened.
  expect(context.pages().filter((p) => p.url().includes('editor.html'))).toHaveLength(0);
  expect(context.pages().length).toBe(before);
});
