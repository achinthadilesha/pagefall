import { applyEffect } from './effects';
import type { EffectImage } from './render';
import { drawRegion } from './tileSource';
import type { TileSource } from './tileSource';
import type { Annotation } from './types';
import type { CaptureMeta } from '../storage/captures';

type BlurAnn = Extract<Annotation, { kind: 'blur' }>;

/** Largest region (in px) previewed live; bigger ones show a solid placeholder until exported. */
export const MAX_PREVIEW_PX = 36_000_000;

/** The blur/pixelate/redact result for an annotation, computed from the stored image pixels. */
export async function renderEffect(
  meta: Pick<CaptureMeta, 'width' | 'height' | 'scale' | 'tiles'>,
  a: BlurAnn,
  source: TileSource,
): Promise<EffectImage | undefined> {
  const x = Math.max(0, Math.floor(a.x));
  const y = Math.max(0, Math.floor(a.y));
  const w = Math.min(meta.width, Math.ceil(a.x + a.w)) - x;
  const h = Math.min(meta.height, Math.ceil(a.y + a.h)) - y;
  if (w <= 0 || h <= 0 || w * h > MAX_PREVIEW_PX) return undefined;
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  await drawRegion(ctx, meta.tiles, source, { x, y, w, h });
  const out = applyEffect(ctx.getImageData(0, 0, w, h), a.style, a.strength, meta.scale);
  ctx.putImageData(new ImageData(out.data as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0);
  return { image: canvas, x, y, w, h };
}

/** Cache key: changes whenever the result would. */
export const effectKey = (a: BlurAnn) => `${a.x}|${a.y}|${a.w}|${a.h}|${a.style}|${a.strength}`;
