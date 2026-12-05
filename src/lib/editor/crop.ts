import { MIN_SIZE, resizeRect } from './geometry';
import type { HandleId, Point } from './geometry';
import type { Rect } from './types';

export type CropAspect = 'free' | '16:9' | '4:3' | '1:1';
export const CROP_ASPECTS: ReadonlyArray<{ value: CropAspect; label: string }> = [
  { value: 'free', label: 'Free' },
  { value: '16:9', label: '16:9' },
  { value: '4:3', label: '4:3' },
  { value: '1:1', label: '1:1' },
];

export const aspectRatio = (a: CropAspect): number | null =>
  a === 'free' ? null : a === '16:9' ? 16 / 9 : a === '4:3' ? 4 / 3 : 1;

export function clampRect(r: Rect, w: number, h: number): Rect {
  const x = Math.max(0, Math.min(w - 1, r.x));
  const y = Math.max(0, Math.min(h - 1, r.y));
  return { x, y, w: Math.max(1, Math.min(w - x, r.w)), h: Math.max(1, Math.min(h - y, r.h)) };
}

/** The region to export: the crop, or the whole image. */
export const effectiveCrop = (crop: Rect | null, w: number, h: number): Rect =>
  crop ? clampRect(crop, w, h) : { x: 0, y: 0, w, h };

/** Largest rectangle with ratio `ratio`, centred on `r`, that fits inside `r`. */
export function fitAspect(r: Rect, ratio: number): Rect {
  const w = Math.min(r.w, r.h * ratio);
  const h = w / ratio;
  return { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h };
}

/**
 * Drag a crop handle. With a fixed ratio the rectangle keeps it: the dragged corner follows the pointer
 * on the longer axis, and the opposite corner stays put. Always stays inside the image.
 */
export function dragCropHandle(
  r: Rect,
  handle: HandleId,
  p: Point,
  ratio: number | null,
  image: { w: number; h: number },
  min = MIN_SIZE,
): Rect {
  const point = { x: Math.max(0, Math.min(image.w, p.x)), y: Math.max(0, Math.min(image.h, p.y)) };
  let next = resizeRect(r, handle, point, min);
  if (ratio !== null) {
    const corner = handle.length === 2;
    if (corner) {
      const ax = handle.includes('w') ? r.x + r.w : r.x;
      const ay = handle.includes('n') ? r.y + r.h : r.y;
      const dx = Math.abs(point.x - ax);
      const dy = Math.abs(point.y - ay);
      const sx = handle.includes('w') ? -1 : 1;
      const sy = handle.includes('n') ? -1 : 1;
      // Room left before the image edge in the dragged direction.
      const roomX = sx > 0 ? image.w - ax : ax;
      const roomY = sy > 0 ? image.h - ay : ay;
      let w = Math.max(min, Math.max(dx, dy * ratio));
      w = Math.min(w, roomX, roomY * ratio);
      const h = w / ratio;
      next = { x: sx > 0 ? ax : ax - w, y: sy > 0 ? ay : ay - h, w, h };
    } else {
      next = fitAspect(next, ratio);
    }
  }
  return clampRect(next, image.w, image.h);
}
