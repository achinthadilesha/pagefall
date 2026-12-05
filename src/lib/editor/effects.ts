import type { BlurStyle } from './types';

/** Raw RGBA pixels (same shape as ImageData, so it works in tests without a canvas). */
export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Fill for Redact: the ink colour, opaque. */
export const REDACT_RGB = [21, 23, 28] as const;

/** Blur radius in device px: strength/100 × 24 CSS px (Spec §3), never zero so a blur always changes pixels. */
export const blurRadiusPx = (strength: number, scale: number) =>
  Math.max(1, Math.round(clamp01(strength / 100) * 24 * scale));

/** Pixelate block in device px: 4 + strength/100 × 28 CSS px (Spec §3). */
export const pixelBlockPx = (strength: number, scale: number) =>
  Math.max(2, Math.round((4 + clamp01(strength / 100) * 28) * scale));

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** One box-blur pass along one axis with clamped edges. `stride` steps along the axis, `lineStride` between lines. */
function boxPass(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  length: number,
  lines: number,
  stride: number,
  lineStride: number,
  radius: number,
) {
  const win = radius * 2 + 1;
  for (let line = 0; line < lines; line++) {
    const base = line * lineStride;
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (let i = -radius; i <= radius; i++) {
        const idx = Math.min(length - 1, Math.max(0, i));
        sum += src[base + idx * stride + c]!;
      }
      for (let i = 0; i < length; i++) {
        dst[base + i * stride + c] = Math.round(sum / win);
        const out = Math.max(0, i - radius);
        const inn = Math.min(length - 1, i + radius + 1);
        sum += src[base + inn * stride + c]! - src[base + out * stride + c]!;
      }
    }
  }
}

/** Gaussian-like blur: three box passes per axis. */
export function blurPixels(p: Pixels, radius: number): Pixels {
  const { width, height } = p;
  const r = Math.max(1, Math.round(radius / 1.7));
  let a: Uint8ClampedArray = new Uint8ClampedArray(p.data);
  let b: Uint8ClampedArray = new Uint8ClampedArray(p.data.length);
  for (let pass = 0; pass < 3; pass++) {
    boxPass(a, b, width, height, 4, width * 4, r);
    [a, b] = [b, a];
    boxPass(a, b, height, width, width * 4, 4, r);
    [a, b] = [b, a];
  }
  return { data: a, width, height };
}

/** Mosaic: every `block`×`block` square becomes its average colour. */
export function pixelatePixels(p: Pixels, block: number): Pixels {
  const { width, height } = p;
  const out = new Uint8ClampedArray(p.data.length);
  for (let by = 0; by < height; by += block) {
    for (let bx = 0; bx < width; bx += block) {
      const x1 = Math.min(width, bx + block);
      const y1 = Math.min(height, by + block);
      const sums = [0, 0, 0, 0];
      for (let y = by; y < y1; y++)
        for (let x = bx; x < x1; x++)
          for (let c = 0; c < 4; c++) sums[c]! += p.data[(y * width + x) * 4 + c]!;
      const n = (x1 - bx) * (y1 - by);
      for (let y = by; y < y1; y++)
        for (let x = bx; x < x1; x++)
          for (let c = 0; c < 4; c++) out[(y * width + x) * 4 + c] = Math.round(sums[c]! / n);
    }
  }
  return { data: out, width, height };
}

/** Solid fill. Nothing of the source survives. */
export function redactPixels(p: Pixels): Pixels {
  const out = new Uint8ClampedArray(p.data.length);
  for (let i = 0; i < out.length; i += 4) {
    out[i] = REDACT_RGB[0];
    out[i + 1] = REDACT_RGB[1];
    out[i + 2] = REDACT_RGB[2];
    out[i + 3] = 255;
  }
  return { data: out, width: p.width, height: p.height };
}

export function applyEffect(p: Pixels, style: BlurStyle, strength: number, scale: number): Pixels {
  switch (style) {
    case 'blur':
      return blurPixels(p, blurRadiusPx(strength, scale));
    case 'pixelate':
      return pixelatePixels(p, pixelBlockPx(strength, scale));
    case 'redact':
      return redactPixels(p);
  }
}
