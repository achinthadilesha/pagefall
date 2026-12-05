import { describe, expect, it } from 'vitest';
import {
  MAX_STRIP_PX,
  PREVIEW_HEIGHT,
  PREVIEW_WIDTH,
  phaseTitle,
  progressPercent,
  skeletonWidth,
  stripScale,
  viewOffset,
} from './progress';

describe('stripScale', () => {
  it('fits the page width to the preview', () => {
    expect(stripScale(1240, 4000, 1)).toBeCloseTo(PREVIEW_WIDTH / 1240, 6);
  });
  it('shrinks very tall pages so the strip stays in memory', () => {
    const s = stripScale(1240, 60_000, 2);
    expect(60_000 * 2 * s).toBeLessThanOrEqual(MAX_STRIP_PX + 1e-6);
    expect(s).toBeLessThan(PREVIEW_WIDTH / 1240);
  });
  it('copes with a page that has no size yet', () => {
    expect(stripScale(0, 0, 1)).toBe(1);
  });
});

describe('viewOffset', () => {
  it('stays at the top at the start', () => {
    expect(viewOffset(0, 2000)).toBe(0);
  });
  it('follows the scan a quarter of the way down the view', () => {
    expect(viewOffset(1000, 3000)).toBe(1000 - PREVIEW_HEIGHT * 0.25);
  });
  it('never scrolls past the end, and handles a short strip', () => {
    expect(viewOffset(5000, 3000)).toBe(3000 - PREVIEW_HEIGHT);
    expect(viewOffset(100, 120)).toBe(0);
  });
});

describe('progressPercent', () => {
  it('counts frames while scanning, never reaching 100 until done', () => {
    expect(progressPercent('scanning', 0, 10)).toBe(0);
    expect(progressPercent('scanning', 5, 10)).toBe(48);
    expect(progressPercent('scanning', 10, 10)).toBe(95);
    expect(progressPercent('scanning', 12, 10)).toBe(95);
    expect(progressPercent('scanning', 3, 0)).toBe(0);
  });
  it('has a stitching stretch and a done state', () => {
    expect(progressPercent('building', 10, 10)).toBe(97);
    expect(progressPercent('done', 10, 10)).toBe(100);
  });
});

describe('copy and skeleton', () => {
  it('titles each phase', () => {
    expect(phaseTitle('scanning')).toBe('Capturing full page');
    expect(phaseTitle('building')).toBe('Stitching the page');
    expect(phaseTitle('cancelled')).toBe('Capture cancelled');
  });
  it('gives stable line widths in range', () => {
    for (let r = 0; r < 200; r++) {
      const w = skeletonWidth(r);
      expect(w).toBeGreaterThanOrEqual(0.35);
      expect(w).toBeLessThanOrEqual(0.95);
      expect(skeletonWidth(r)).toBe(w);
    }
  });
});
