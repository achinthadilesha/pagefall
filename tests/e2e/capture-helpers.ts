import { expect } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

// Only exists inside the extension's service worker, where this function is evaluated.
declare const chrome: {
  tabs: { query(q: object): Promise<Array<{ id?: number; windowId: number }>> };
};

export const FIXTURES = 'http://127.0.0.1:4173';

/** Start a capture of the active fixture tab through the service worker's e2e hook. */
export async function startCapture(context: BrowserContext, mode: 'full' | 'visible' | 'region') {
  let [worker] = context.serviceWorkers();
  worker ??= await context.waitForEvent('serviceworker');
  return worker.evaluate(async (m) => {
    const [tab] = await chrome.tabs.query({ url: 'http://127.0.0.1:4173/*', active: true });
    if (!tab?.id) throw new Error('no fixture tab');
    const hook = (
      globalThis as unknown as { __pfE2E: { startCapture(r: object): Promise<unknown> } }
    ).__pfE2E;
    return hook.startCapture({ mode: m, tabId: tab.id, windowId: tab.windowId });
  }, mode);
}

/**
 * Wait for the editor tab that a finished capture opens and return it with the capture id.
 * The tab may already exist by the time this is called (visible capture finishes inside `startCapture`),
 * so poll the open pages instead of waiting for a "new page" event that may already have fired.
 */
export async function nextEditor(
  context: BrowserContext,
  timeout = 60_000,
): Promise<{ page: Page; id: string }> {
  const find = () => context.pages().find((p) => p.url().includes('editor.html#/capture/'));
  await expect.poll(find, { timeout }).toBeTruthy();
  const page = find()!;
  await page.waitForLoadState('domcontentloaded');
  return { page, id: page.url().split('#/capture/')[1]! };
}

export interface Analysis {
  meta: {
    width: number;
    height: number;
    scale: number;
    truncated: boolean;
    mode: string;
    tiles: number;
    title: string;
  };
  /** rgb at the vertical middle of each band, sampled at x = `sampleX` device px. */
  bands: Array<[number, number, number]>;
  /** pixels (sampled on every row) equal to any forbidden colour */
  forbiddenHits: number;
  /** rows whose pixel at x = sampleX equals `rowColor` */
  rowColorCount: number;
  /** first row's rgb */
  firstRow: [number, number, number];
}

/** Rebuild the stored image in the page and measure it. Runs in an extension page (same IndexedDB). */
export function analyzeCapture(
  page: Page,
  id: string,
  opts: {
    bandHeight: number;
    bandCount: number;
    sampleX?: number;
    forbidden?: Array<[number, number, number]>;
    rowColor?: [number, number, number];
    yOffset?: number;
  },
): Promise<Analysis> {
  return page.evaluate(
    async ({ id, opts }) => {
      const open = () =>
        new Promise<IDBDatabase>((res, rej) => {
          const r = indexedDB.open('pagefall');
          r.onsuccess = () => res(r.result);
          r.onerror = () => rej(r.error);
        });
      const db = await open();
      const get = <T>(store: string, key: IDBValidKey) =>
        new Promise<T>((res, rej) => {
          const r = db.transaction(store).objectStore(store).get(key);
          r.onsuccess = () => res(r.result as T);
          r.onerror = () => rej(r.error);
        });
      const meta = await get<{
        width: number;
        height: number;
        scale: number;
        truncated: boolean;
        mode: string;
        title: string;
        tiles: Array<{ y: number; h: number }>;
      }>('captures', id);
      const canvas = new OffscreenCanvas(meta.width, meta.height);
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      for (let i = 0; i < meta.tiles.length; i++) {
        const rec = await get<{ blob: Blob }>('tiles', [id, i]);
        const bmp = await createImageBitmap(rec.blob);
        ctx.drawImage(bmp, 0, meta.tiles[i]!.y);
        bmp.close();
      }
      const x = opts.sampleX ?? Math.min(10, meta.width - 1);
      const px = (y: number) => {
        const d = ctx.getImageData(x, Math.max(0, Math.min(meta.height - 1, y)), 1, 1).data;
        return [d[0]!, d[1]!, d[2]!] as [number, number, number];
      };
      const bands: Array<[number, number, number]> = [];
      for (let i = 0; i < opts.bandCount; i++) {
        bands.push(
          px(
            Math.round(
              ((opts.yOffset ?? 0) + i * opts.bandHeight + opts.bandHeight / 2) * meta.scale,
            ),
          ),
        );
      }
      let forbiddenHits = 0;
      let rowColorCount = 0;
      const forbidden = opts.forbidden ?? [];
      for (let y = 0; y < meta.height; y += 1) {
        const row = ctx.getImageData(0, y, meta.width, 1).data;
        if (
          opts.rowColor &&
          row[x * 4] === opts.rowColor[0] &&
          row[x * 4 + 1] === opts.rowColor[1] &&
          row[x * 4 + 2] === opts.rowColor[2]
        )
          rowColorCount++;
        if (forbidden.length) {
          for (let i = 0; i < row.length; i += 4) {
            for (const f of forbidden)
              if (row[i] === f[0] && row[i + 1] === f[1] && row[i + 2] === f[2]) forbiddenHits++;
          }
        }
      }
      db.close();
      return {
        meta: {
          width: meta.width,
          height: meta.height,
          scale: meta.scale,
          truncated: meta.truncated,
          mode: meta.mode,
          tiles: meta.tiles.length,
          title: meta.title,
        },
        bands,
        forbiddenHits,
        rowColorCount,
        firstRow: px(0),
      };
    },
    { id, opts },
  );
}

/** Same formula as tests/fixtures/bands.js */
export const bandColor = (i: number): [number, number, number] => [
  ((i * 37 + 40) % 200) + 20,
  ((i * 91 + 10) % 200) + 20,
  ((i * 53 + 70) % 200) + 20,
];

/** Colours the overlay uses; none may appear in a capture. Hex → rgb. */
export const OVERLAY_COLORS: Array<[number, number, number]> = [
  [0x15, 0x17, 0x1c], // ink: pill and hint background
  [0x5b, 0x78, 0xff], // pill progress fill
  [0x2b, 0x4e, 0xff], // cobalt: rail fill, badge, selection outline
  [0x2e, 0x33, 0x3d], // pill track
];

/** The capture-progress window that a full-page capture opens. */
export async function progressWindow(context: BrowserContext, timeout = 15_000): Promise<Page> {
  const find = () => context.pages().find((p) => p.url().includes('progress.html'));
  await expect.poll(find, { timeout }).toBeTruthy();
  const page = find()!;
  await page.waitForLoadState('domcontentloaded');
  return page;
}
