import { describe, expect, it } from 'vitest';
import { aspectRatio, clampRect, dragCropHandle, effectiveCrop, fitAspect } from './crop';

const image = { w: 1000, h: 800 };

describe('crop helpers', () => {
  it('maps aspect names to ratios', () => {
    expect(aspectRatio('free')).toBeNull();
    expect(aspectRatio('16:9')).toBeCloseTo(1.7778, 3);
    expect(aspectRatio('1:1')).toBe(1);
  });
  it('uses the whole image when there is no crop, and clamps a stale one', () => {
    expect(effectiveCrop(null, 1000, 800)).toEqual({ x: 0, y: 0, w: 1000, h: 800 });
    expect(effectiveCrop({ x: 900, y: 700, w: 500, h: 500 }, 1000, 800)).toEqual({
      x: 900,
      y: 700,
      w: 100,
      h: 100,
    });
  });
  it('clampRect keeps at least one pixel', () => {
    expect(clampRect({ x: 5000, y: 5000, w: 10, h: 10 }, 1000, 800)).toEqual({
      x: 999,
      y: 799,
      w: 1,
      h: 1,
    });
  });
  it('fitAspect centres the largest matching rectangle', () => {
    const r = fitAspect({ x: 0, y: 0, w: 400, h: 400 }, 2);
    expect(r).toEqual({ x: 0, y: 100, w: 400, h: 200 });
  });
});

describe('dragCropHandle', () => {
  const start = { x: 100, y: 100, w: 400, h: 300 };
  it('free: moves the dragged corner only', () => {
    expect(dragCropHandle(start, 'se', { x: 600, y: 500 }, null, image)).toEqual({
      x: 100,
      y: 100,
      w: 500,
      h: 400,
    });
  });
  it('stays inside the image', () => {
    const r = dragCropHandle(start, 'se', { x: 5000, y: 5000 }, null, image);
    expect(r.x + r.w).toBe(1000);
    expect(r.y + r.h).toBe(800);
  });
  it('fixed ratio: keeps the ratio and the opposite corner', () => {
    const r = dragCropHandle(start, 'se', { x: 700, y: 250 }, 1, image);
    expect(r.w / r.h).toBeCloseTo(1, 6);
    expect(r.x).toBe(100);
    expect(r.y).toBe(100);
    const r2 = dragCropHandle(start, 'nw', { x: 20, y: 40 }, 16 / 9, image);
    expect(r2.w / r2.h).toBeCloseTo(16 / 9, 6);
    expect(r2.x + r2.w).toBeCloseTo(500, 6);
    expect(r2.y + r2.h).toBeCloseTo(400, 6);
  });
  it('fixed ratio never leaves the image', () => {
    const r = dragCropHandle(start, 'se', { x: 5000, y: 5000 }, 4 / 3, image);
    expect(r.x + r.w).toBeLessThanOrEqual(1000);
    expect(r.y + r.h).toBeLessThanOrEqual(800 + 1e-6);
    expect(r.w / r.h).toBeCloseTo(4 / 3, 5);
  });
  it('an edge handle with a ratio re-fits the box', () => {
    const r = dragCropHandle(start, 'e', { x: 700, y: 0 }, 1, image);
    expect(r.w / r.h).toBeCloseTo(1, 6);
  });
});
