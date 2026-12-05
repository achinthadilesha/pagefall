import { describe, expect, it } from 'vitest';
import {
  applyEffect,
  applyEffectBanded,
  blurPixels,
  blurRadiusPx,
  pixelatePixels,
  pixelBlockPx,
  redactPixels,
  REDACT_RGB,
} from './effects';
import type { Pixels } from './effects';

/** Black/white checkerboard, 1 px squares: the hardest case for "is it still readable". */
function checker(w: number, h: number): Pixels {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = (x + y) % 2 === 0 ? 255 : 0;
      data.set([v, v, v, 255], (y * w + x) * 4);
    }
  return { data, width: w, height: h };
}

const variance = (p: Pixels) => {
  const vals: number[] = [];
  for (let i = 0; i < p.data.length; i += 4) vals.push(p.data[i]!);
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  return vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length;
};

const identical = (a: Pixels, b: Pixels) => a.data.every((v, i) => v === b.data[i]);

/** Deterministic pseudo-random noise: detail at every scale, no parity tricks. */
function noise(w: number, h: number): Pixels {
  const data = new Uint8ClampedArray(w * h * 4);
  let seed = 12345;
  for (let i = 0; i < w * h; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = seed >>> 24;
    data.set([v, v, v, 255], i * 4);
  }
  return { data, width: w, height: h };
}

describe('strength → size mapping', () => {
  it('follows the spec at 1×', () => {
    expect(blurRadiusPx(100, 1)).toBe(24);
    expect(blurRadiusPx(50, 1)).toBe(12);
    expect(pixelBlockPx(0, 1)).toBe(4);
    expect(pixelBlockPx(100, 1)).toBe(32);
  });
  it('scales with the capture scale', () => {
    expect(blurRadiusPx(50, 2)).toBe(24);
    expect(pixelBlockPx(100, 2)).toBe(64);
  });
  it('never does nothing, even at strength 0', () => {
    expect(blurRadiusPx(0, 1)).toBeGreaterThanOrEqual(1);
    expect(pixelBlockPx(0, 1)).toBeGreaterThanOrEqual(2);
  });
  it('clamps out-of-range strength', () => {
    expect(blurRadiusPx(500, 1)).toBe(24);
    expect(blurRadiusPx(-5, 1)).toBe(1);
  });
});

describe('blur', () => {
  it('changes every pixel of detailed content and keeps the size', () => {
    const src = checker(40, 40);
    const out = blurPixels(src, 6);
    expect(out.width).toBe(40);
    expect(out.data.length).toBe(src.data.length);
    expect(identical(src, out)).toBe(false);
    expect(variance(out)).toBeLessThan(variance(src) / 10);
  });
  it('blurs more at higher strength', () => {
    const src = noise(80, 80);
    const low = variance(applyEffect(src, 'blur', 10, 1));
    const high = variance(applyEffect(src, 'blur', 90, 1));
    expect(high).toBeLessThanOrEqual(low);
  });
  it('leaves a flat colour as it was', () => {
    const flat: Pixels = {
      data: new Uint8ClampedArray(16 * 16 * 4).fill(120),
      width: 16,
      height: 16,
    };
    expect(identical(flat, blurPixels(flat, 5))).toBe(true);
  });
  it('does not modify its input', () => {
    const src = checker(20, 20);
    const copy = new Uint8ClampedArray(src.data);
    blurPixels(src, 4);
    expect(Array.from(src.data)).toEqual(Array.from(copy));
  });
});

describe('pixelate', () => {
  it('makes each block one colour', () => {
    const out = pixelatePixels(checker(16, 16), 4);
    for (let by = 0; by < 16; by += 4)
      for (let bx = 0; bx < 16; bx += 4) {
        const first = out.data[(by * 16 + bx) * 4];
        for (let y = by; y < by + 4; y++)
          for (let x = bx; x < bx + 4; x++) expect(out.data[(y * 16 + x) * 4]).toBe(first);
      }
    expect(identical(checker(16, 16), out)).toBe(false);
  });
  it('handles edge blocks that are smaller than the block size', () => {
    const out = pixelatePixels(checker(10, 7), 4);
    expect(out.data.length).toBe(10 * 7 * 4);
  });
});

describe('redact', () => {
  it('replaces every pixel with the solid fill', () => {
    const out = redactPixels(checker(8, 8));
    for (let i = 0; i < out.data.length; i += 4) {
      expect([out.data[i], out.data[i + 1], out.data[i + 2], out.data[i + 3]]).toEqual([
        ...REDACT_RGB,
        255,
      ]);
    }
  });
  it('keeps nothing of the source, whatever the strength', () => {
    const src = checker(8, 8);
    expect(applyEffect(src, 'redact', 0, 1).data).toEqual(applyEffect(src, 'redact', 100, 1).data);
  });
});

describe('applyEffectBanded', () => {
  function run(style: 'blur' | 'pixelate' | 'redact', strength: number, rows: number) {
    const src = noise(37, 301);
    const whole = applyEffect(src, style, strength, 1);
    const work = { data: new Uint8ClampedArray(src.data), width: src.width, height: src.height };
    applyEffectBanded(
      {
        width: work.width,
        height: work.height,
        read: (y, h) => ({
          data: work.data.slice(y * work.width * 4, (y + h) * work.width * 4),
          width: work.width,
          height: h,
        }),
        write: (y, p) => work.data.set(p.data, y * work.width * 4),
      },
      style,
      strength,
      1,
      rows,
    );
    return { whole, work };
  }
  it.each([
    ['blur', 30, 40],
    ['blur', 100, 64],
    ['pixelate', 50, 50],
    ['pixelate', 100, 33],
    ['redact', 0, 70],
  ] as const)(
    '%s %i with %i-row strips matches the whole-image result',
    (style, strength, rows) => {
      const { whole, work } = run(style, strength, rows);
      expect(Array.from(work.data)).toEqual(Array.from(whole.data));
    },
  );
});
