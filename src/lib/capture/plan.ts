import { MAX_CAPTURE_AREA_PX, MAX_CAPTURE_HEIGHT_PX, TILE_HEIGHT_PX } from '../constants';

/** Largest capture height in device px for an image of the given device-px width. */
export function maxCaptureHeight(widthPx: number): number {
  if (widthPx <= 0) return MAX_CAPTURE_HEIGHT_PX;
  return Math.max(1, Math.min(MAX_CAPTURE_HEIGHT_PX, Math.floor(MAX_CAPTURE_AREA_PX / widthPx)));
}

export interface PlanOptions {
  /** Device pixels per CSS pixel. */
  scale: number;
  /** Cap on the stitched height, in device px. */
  maxHeightPx: number;
}

/**
 * The scrollTop for the frame after `prevTop`, or null when the page (or the cap) is covered.
 * The final frame is aligned to the bottom, so it overlaps the one before it.
 * All values except `maxHeightPx` are CSS px.
 */
export function nextScrollTop(
  prevTop: number,
  clientHeight: number,
  scrollHeight: number,
  { scale, maxHeightPx }: PlanOptions,
): { top: number | null; truncated: boolean } {
  const maxScroll = Math.max(0, scrollHeight - clientHeight);
  const capScroll = Math.max(0, Math.floor(maxHeightPx / scale - clientHeight));
  const allowed = Math.min(maxScroll, capScroll);
  const truncated = maxScroll > capScroll + 0.5;
  if (prevTop >= allowed - 0.01) return { top: null, truncated };
  return { top: Math.min(prevTop + clientHeight, allowed), truncated };
}

/** Every scrollTop for a page of fixed height. Used for the "n / total" estimate and in tests. */
export function planFrames(
  scrollHeight: number,
  clientHeight: number,
  options: PlanOptions,
): { tops: number[]; truncated: boolean } {
  const tops = [0];
  for (;;) {
    const { top, truncated } = nextScrollTop(
      tops[tops.length - 1]!,
      clientHeight,
      scrollHeight,
      options,
    );
    if (top === null) return { tops, truncated };
    tops.push(top);
  }
}

export interface FrameGeometry {
  /** scrollTop (CSS px) the frame was actually captured at. */
  scrollTop: number;
  /** Device px per CSS px for this frame (bitmap width ÷ viewport CSS width). */
  scale: number;
  /** The part of the frame bitmap that belongs to the capture, in device px. */
  srcX: number;
  srcY: number;
  srcW: number;
  srcH: number;
}

export interface Placement {
  frame: number;
  srcX: number;
  srcY: number;
  srcW: number;
  srcH: number;
  /** Row in the stitched image where srcY lands. */
  dstY: number;
}

export interface Layout {
  width: number;
  height: number;
  truncated: boolean;
  placements: Placement[];
}

/**
 * Work out which rows of each frame go where. Frame i supplies the rows from its own top down to the
 * next frame's top, so overlapping rows are never drawn twice (no seams, no duplicates).
 */
export function layoutFrames(frames: FrameGeometry[], maxHeightPx: number): Layout {
  if (frames.length === 0) return { width: 0, height: 0, truncated: false, placements: [] };
  const width = Math.max(...frames.map((f) => f.srcW));
  const tops = frames.map((f) => Math.round(f.scrollTop * f.scale));
  const last = frames.length - 1;
  const fullHeight = tops[last]! + frames[last]!.srcH;
  const height = Math.min(fullHeight, maxHeightPx);
  const placements: Placement[] = [];
  frames.forEach((f, i) => {
    const start = tops[i]!;
    const end = i === last ? start + f.srcH : Math.min(tops[i + 1]!, start + f.srcH);
    const clippedEnd = Math.min(end, height);
    const rows = clippedEnd - start;
    if (rows <= 0) return;
    placements.push({
      frame: i,
      srcX: f.srcX,
      srcY: f.srcY,
      srcW: f.srcW,
      srcH: rows,
      dstY: start,
    });
  });
  return { width, height, truncated: fullHeight > maxHeightPx, placements };
}

export interface TileSpan {
  y: number;
  h: number;
}

/** Split an image height into vertical tiles of at most `tileHeight` rows. */
export function splitTiles(height: number, tileHeight: number = TILE_HEIGHT_PX): TileSpan[] {
  const tiles: TileSpan[] = [];
  for (let y = 0; y < height; y += tileHeight)
    tiles.push({ y, h: Math.min(tileHeight, height - y) });
  return tiles;
}
