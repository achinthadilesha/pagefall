import { getTileBlob } from '../storage/captures';
import type { TileInfo } from '../storage/captures';

const KEEP = 3;

/** Decodes tiles on demand and keeps the last few. Used for blur previews and export. */
export function createTileSource(captureId: string) {
  const cache = new Map<number, Promise<ImageBitmap | undefined>>();
  return {
    get(index: number): Promise<ImageBitmap | undefined> {
      let p = cache.get(index);
      if (!p) {
        p = getTileBlob(captureId, index).then((b) => (b ? createImageBitmap(b) : undefined));
        cache.set(index, p);
        // Drop the oldest beyond the budget.
        if (cache.size > KEEP) {
          const oldest = cache.keys().next().value;
          if (oldest !== undefined) {
            void cache.get(oldest)?.then((b) => b?.close());
            cache.delete(oldest);
          }
        }
      } else {
        // Refresh recency.
        cache.delete(index);
        cache.set(index, p);
      }
      return p;
    },
    close() {
      for (const p of cache.values()) void p.then((b) => b?.close());
      cache.clear();
    },
  };
}

export type TileSource = ReturnType<typeof createTileSource>;

/** Draw the part of the stored image inside `rect` (image px) onto `ctx`, with its top-left at (0, 0). */
export async function drawRegion(
  ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
  tiles: readonly TileInfo[],
  source: TileSource,
  rect: { x: number; y: number; w: number; h: number },
): Promise<void> {
  for (const [i, t] of tiles.entries()) {
    if (t.y + t.h <= rect.y || t.y >= rect.y + rect.h) continue;
    const bmp = await source.get(i);
    if (bmp) ctx.drawImage(bmp, -rect.x, t.y - rect.y);
  }
}
