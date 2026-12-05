import { splitTiles } from './plan';
import type { Placement } from './plan';
import { getFrame, putTile } from '../storage/captures';
import type { TileInfo } from '../storage/captures';
import { TILE_HEIGHT_PX } from '../constants';

export const THUMB_WIDTH = 240;
export const THUMB_MAX_HEIGHT = 300;

export interface BuildInput {
  captureId: string;
  width: number;
  height: number;
  placements: Placement[];
  frameKeys: string[];
}

export interface BuildResult {
  tiles: TileInfo[];
  thumb: Blob | null;
  bytes: number;
}

/**
 * Stitch stored frames into PNG tiles and save them. Runs in the offscreen document.
 * Tiles are built one at a time so memory stays near one tile plus a few frames, even for a 32,000 px page.
 */
export async function buildCaptureTiles(input: BuildInput): Promise<BuildResult> {
  const spans = splitTiles(input.height, TILE_HEIGHT_PX);
  const bitmaps = new Map<number, ImageBitmap>();

  async function bitmapFor(frame: number): Promise<ImageBitmap> {
    const cached = bitmaps.get(frame);
    if (cached) return cached;
    const blob = await getFrame(input.frameKeys[frame]!);
    if (!blob) throw new Error('A captured frame is missing');
    const bmp = await createImageBitmap(blob);
    bitmaps.set(frame, bmp);
    return bmp;
  }

  let bytes = 0;
  let firstTile: OffscreenCanvas | null = null;
  for (const [index, span] of spans.entries()) {
    const canvas = new OffscreenCanvas(input.width, span.h);
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    for (const p of input.placements) {
      const from = Math.max(p.dstY, span.y);
      const to = Math.min(p.dstY + p.srcH, span.y + span.h);
      if (to <= from) continue;
      const bmp = await bitmapFor(p.frame);
      ctx.drawImage(
        bmp,
        p.srcX,
        p.srcY + (from - p.dstY),
        p.srcW,
        to - from,
        0,
        from - span.y,
        p.srcW,
        to - from,
      );
    }
    // Frames needed by later tiles stay cached; drop the ones this tile was the last to use.
    for (const [frame, bmp] of bitmaps) {
      const p = input.placements.find((q) => q.frame === frame);
      if (!p || p.dstY + p.srcH <= span.y + span.h) {
        bmp.close();
        bitmaps.delete(frame);
      }
    }
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    bytes += blob.size;
    await putTile(input.captureId, index, blob);
    if (index === 0) firstTile = canvas;
  }
  for (const bmp of bitmaps.values()) bmp.close();

  let thumb: Blob | null = null;
  if (firstTile) {
    thumb = await makeThumbnail(firstTile, input.width);
    bytes += thumb.size;
  }
  return { tiles: spans, thumb, bytes };
}

/** Top of the page, scaled down. The editor replaces it with a blur-applied version as soon as you edit. */
async function makeThumbnail(top: OffscreenCanvas, fullWidth: number): Promise<Blob> {
  const scale = THUMB_WIDTH / fullWidth;
  const srcH = Math.min(top.height, Math.round(THUMB_MAX_HEIGHT / scale));
  const out = new OffscreenCanvas(THUMB_WIDTH, Math.max(1, Math.round(srcH * scale)));
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(top, 0, 0, fullWidth, srcH, 0, 0, out.width, out.height);
  return out.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
}
