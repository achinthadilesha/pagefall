import { describe, expect, it } from 'vitest';
import { formatBytes } from '../format';
import {
  MAX_CANVAS_AREA,
  MAX_CANVAS_DIM,
  maxResolution,
  outputPxPerCss,
  outputSize,
} from './compose';

describe('resolution', () => {
  it('offers 2× only for captures with at least 2 device px per CSS px', () => {
    expect(maxResolution(1)).toBe(1);
    expect(maxResolution(1.5)).toBe(1);
    expect(maxResolution(2)).toBe(2);
    expect(maxResolution(3)).toBe(2);
  });
  it('maps the choice to output pixels per CSS pixel', () => {
    expect(outputPxPerCss(1, 2)).toBe(1); // 2× not available → 1×
    expect(outputPxPerCss(2, 1)).toBe(1);
    expect(outputPxPerCss(2, 2)).toBe(2);
    expect(outputPxPerCss(3, 2)).toBe(2);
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
