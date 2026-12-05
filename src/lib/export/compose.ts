import { effectiveCrop } from '../editor/crop';
import { applyEffectBanded } from '../editor/effects';
import { drawAnnotations } from '../editor/render';
import type { Theme } from '../editor/render';
import { createTileSource } from '../editor/tileSource';
import type { Annotation } from '../editor/types';
import type { CaptureMeta } from '../storage/captures';

/** Chrome's canvas limits, with a little headroom. */
export const MAX_CANVAS_DIM = 32_700;
export const MAX_CANVAS_AREA = 250_000_000;

/** Used when no theme is supplied (the offscreen document has no design tokens). */
export const DEFAULT_THEME: Theme = { light: 'rgb(255, 255, 255)', ink: 'rgb(21, 23, 28)' };

export interface ComposeOptions {
  /** Output pixels per CSS pixel of the page: 1 or 2 for files, the capture's own scale for the clipboard. */
  pxPerCss: number;
  /** Draw arrows, shapes, text and steps. Blur/pixelate/redact are always applied. */
  includeAnnotations: boolean;
  theme?: Theme;
}

export interface Composed {
  canvas: OffscreenCanvas;
  width: number;
  height: number;
  /** Output pixels per CSS pixel actually used (smaller than requested if the canvas limit was hit). */
  pxPerCss: number;
}

/** 2× only exists when the capture itself has at least 2 device pixels per CSS pixel. */
export const maxResolution = (scale: number): 1 | 2 => (scale >= 2 ? 2 : 1);
export const outputPxPerCss = (scale: number, resolution: 1 | 2): number =>
  resolution === 2 && scale >= 2 ? 2 : 1;

/** Size of the exported image for a crop at `k` output pixels per captured pixel, shrunk to fit a canvas. */
export function outputSize(
  cropW: number,
  cropH: number,
  k: number,
): { w: number; h: number; k: number } {
  let f = k;
  let w = Math.max(1, Math.round(cropW * f));
  let h = Math.max(1, Math.round(cropH * f));
  while ((w > MAX_CANVAS_DIM || h > MAX_CANVAS_DIM || w * h > MAX_CANVAS_AREA) && f > 0.01) {
    f *= 0.95;
    w = Math.max(1, Math.round(cropW * f));
    h = Math.max(1, Math.round(cropH * f));
  }
  return { w, h, k: f };
}

/**
 * Build the final image: stored pixels (cropped, scaled), then blur/pixelate/redact applied to those pixels,
 * then — if wanted — the other annotations on top. Nothing is left behind a blur: the effect replaces the pixels.
 */
export async function composeCapture(
  meta: Pick<CaptureMeta, 'id' | 'width' | 'height' | 'scale' | 'tiles'>,
  doc: {
    annotations: readonly Annotation[];
    crop: { x: number; y: number; w: number; h: number } | null;
  },
  options: ComposeOptions,
): Promise<Composed> {
  const crop = effectiveCrop(doc.crop, meta.width, meta.height);
  const size = outputSize(crop.w, crop.h, options.pxPerCss / meta.scale);
  const { w, h, k } = size;
  const pxPerCss = k * meta.scale;
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error("Pagefall couldn't create an image to export.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const source = createTileSource(meta.id);
  try {
    for (const [i, t] of meta.tiles.entries()) {
      const y0 = Math.max(t.y, crop.y);
      const y1 = Math.min(t.y + t.h, crop.y + crop.h);
      if (y1 <= y0) continue;
      const bmp = await source.get(i);
      if (!bmp) throw new Error('A part of this capture is missing.');
      // Round the edges the same way for neighbouring tiles so no seam or gap appears.
      const d0 = Math.round((y0 - crop.y) * k);
      const d1 = y1 >= crop.y + crop.h ? h : Math.round((y1 - crop.y) * k);
      ctx.drawImage(bmp, crop.x, y0 - t.y, crop.w, y1 - y0, 0, d0, w, d1 - d0);
    }
  } finally {
    source.close();
  }

  // Blur, pixelate, redact: replace the pixels, strip by strip.
  for (const a of doc.annotations) {
    if (a.kind !== 'blur' || a.hidden) continue;
    const x0 = Math.max(0, Math.floor((a.x - crop.x) * k));
    const y0 = Math.max(0, Math.floor((a.y - crop.y) * k));
    const x1 = Math.min(w, Math.ceil((a.x + a.w - crop.x) * k));
    const y1 = Math.min(h, Math.ceil((a.y + a.h - crop.y) * k));
    if (x1 <= x0 || y1 <= y0) continue;
    const rw = x1 - x0;
    applyEffectBanded(
      {
        width: rw,
        height: y1 - y0,
        read: (y, rows) => ctx.getImageData(x0, y0 + y, rw, rows),
        write: (y, p) =>
          ctx.putImageData(
            new ImageData(
              new Uint8ClampedArray(p.data) as Uint8ClampedArray<ArrayBuffer>,
              rw,
              p.height,
            ),
            x0,
            y0 + y,
          ),
      },
      a.style,
      a.strength,
      pxPerCss,
    );
  }

  if (options.includeAnnotations) {
    ctx.save();
    ctx.setTransform(k, 0, 0, k, -crop.x * k, -crop.y * k);
    drawAnnotations(ctx, doc.annotations, {
      scale: meta.scale,
      theme: options.theme ?? DEFAULT_THEME,
      skipEffects: true,
    });
    ctx.restore();
  }
  return { canvas, width: w, height: h, pxPerCss };
}
