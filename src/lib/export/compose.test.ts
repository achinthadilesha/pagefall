import { describe, expect, it } from 'vitest';
import { formatBytes } from '../format';
import { MAX_CANVAS_AREA, MAX_CANVAS_DIM, exportPxPerCss, outputSize } from './compose';

describe('resolution', () => {
  it('native (100%) is the capture scale, the highest available', () => {
    expect(exportPxPerCss(1, 100)).toBe(1);
    expect(exportPxPerCss(2, 100)).toBe(2);
    expect(exportPxPerCss(3, 100)).toBe(3);
  });
  it('smaller sizes are a percentage of native', () => {
    expect(exportPxPerCss(2, 50)).toBe(1);
    expect(exportPxPerCss(2, 75)).toBe(1.5);
    expect(exportPxPerCss(1, 25)).toBe(0.25);
  });
});

describe('outputSize', () => {
  it('keeps the requested size when it fits', () => {
    expect(outputSize(1440, 6820, 1)).toEqual({ w: 1440, h: 6820, k: 1 });
    expect(outputSize(2880, 13640, 0.5)).toEqual({ w: 1440, h: 6820, k: 0.5 });
  });
  it('shrinks to stay inside the canvas limits, keeping the aspect ratio', () => {
    const a = outputSize(2000, 40_000, 1);
    expect(a.h).toBeLessThanOrEqual(MAX_CANVAS_DIM);
    expect(a.w / a.h).toBeCloseTo(2000 / 40_000, 2);
    const b = outputSize(10_000, 30_000, 1);
    expect(b.w * b.h).toBeLessThanOrEqual(MAX_CANVAS_AREA);
  });
  it('never returns an empty image', () => {
    expect(outputSize(1, 1, 0.1)).toMatchObject({ w: 1, h: 1 });
  });
});

describe('formatBytes', () => {
  it('formats sizes for the estimate', () => {
    expect(formatBytes(93)).toBe('93 B');
    expect(formatBytes(412 * 1024)).toBe('412 KB');
    expect(formatBytes(6.8 * 1024 * 1024)).toBe('6.8 MB');
    expect(formatBytes(48 * 1024 * 1024)).toBe('48 MB');
  });
});
