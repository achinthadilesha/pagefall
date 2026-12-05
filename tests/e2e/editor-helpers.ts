import { expect } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

export interface SeedOptions {
  width: number;
  height: number;
  scale?: number;
  truncated?: boolean;
  pattern?: 'bands' | 'stripes';
}

/** Create a synthetic capture and open it in the editor. Returns the editor page and the capture id. */
export async function openSeeded(
  context: BrowserContext,
  extensionId: string,
  opts: SeedOptions,
): Promise<Page & { captureId: string }> {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/editor.html`);
  await page.waitForFunction(() => 'pfSeedCapture' in globalThis);
  const id = await page.evaluate(
    (o) =>
      (globalThis as unknown as { pfSeedCapture(o: object): Promise<string> }).pfSeedCapture(o),
    opts,
  );
  await page.goto(`chrome-extension://${extensionId}/editor.html#/capture/${id}`);
  await page.reload();
  await expect(page.getByTestId('canvas')).toBeVisible();
  await expect(page.getByTestId('canvas')).toHaveAttribute('data-zoom', /.+/);
  return Object.assign(page, { captureId: id });
}

export const zoomOf = async (p: Page) =>
  Number(await p.getByTestId('canvas').getAttribute('data-zoom'));

/** Screen position of an image point (CSS px at capture scale 1) on the canvas. */
export async function at(
  p: Page,
  x: number,
  y: number,
  scale = 1,
): Promise<{ x: number; y: number }> {
  const canvas = p.getByTestId('canvas');
  const box = (await canvas.boundingBox())!;
  const zoom = Number(await canvas.getAttribute('data-zoom'));
  const vx = Number(await canvas.getAttribute('data-view-x'));
  const vy = Number(await canvas.getAttribute('data-view-y'));
  return { x: box.x + vx + (x / scale) * zoom, y: box.y + vy + (y / scale) * zoom };
}

/** Drag on the image between two image points. */
export async function dragImage(p: Page, from: [number, number], to: [number, number], scale = 1) {
  const a = await at(p, from[0], from[1], scale);
  const b = await at(p, to[0], to[1], scale);
  await p.mouse.move(a.x, a.y);
  await p.mouse.down();
  await p.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 3 });
  await p.mouse.move(b.x, b.y, { steps: 3 });
  await p.mouse.up();
}

export async function clickImage(p: Page, x: number, y: number, scale = 1) {
  const a = await at(p, x, y, scale);
  await p.mouse.click(a.x, a.y);
}

/** The annotations and crop as stored in IndexedDB (waits for the debounced save). */
export async function stored(p: Page & { captureId: string }) {
  await p.waitForTimeout(700);
  return p.evaluate(async (id) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('pagefall');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const rec = await new Promise<{
      annotations: Array<Record<string, unknown>>;
      crop: { x: number; y: number; w: number; h: number } | null;
    }>((res, rej) => {
      const r = db.transaction('captures').objectStore('captures').get(id);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    db.close();
    return { annotations: rec.annotations, crop: rec.crop };
  }, p.captureId);
}

export const layers = (p: Page) => p.getByTestId('layer');
