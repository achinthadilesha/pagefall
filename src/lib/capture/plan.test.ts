import { describe, expect, it } from 'vitest';
import { layoutFrames, maxCaptureHeight, nextScrollTop, planFrames, splitTiles } from './plan';
import type { FrameGeometry } from './plan';

const opts = { scale: 1, maxHeightPx: 32_000 };

describe('planFrames', () => {
  it('uses a single frame when the page fits the viewport', () => {
    expect(planFrames(800, 900, opts)).toEqual({ tops: [0], truncated: false });
    expect(planFrames(900, 900, opts)).toEqual({ tops: [0], truncated: false });
  });

  it('steps a viewport at a time and aligns the last frame to the bottom', () => {
    const { tops, truncated } = planFrames(10_000, 900, opts);
    expect(truncated).toBe(false);
    expect(tops.slice(0, 4)).toEqual([0, 900, 1800, 2700]);
    expect(tops[tops.length - 1]).toBe(9100); // scrollHeight - clientHeight
    expect(tops).toHaveLength(12); // 0, 900 … 9000, then 9100 aligned to the bottom
  });

  it('has no overlap when the page is an exact multiple of the viewport', () => {
    expect(planFrames(2700, 900, opts).tops).toEqual([0, 900, 1800]);
  });

  it('stops at the height cap and reports truncation (device px, so DPR 2 halves the CSS reach)', () => {
    const { tops, truncated } = planFrames(100_000, 900, { scale: 2, maxHeightPx: 32_000 });
    expect(truncated).toBe(true);
    expect((tops[tops.length - 1]! + 900) * 2).toBeLessThanOrEqual(32_000);
    expect((tops[tops.length - 1]! + 900) * 2).toBeGreaterThan(32_000 - 2 * 900);
  });

  it('is not truncated when the page is exactly at the cap', () => {
    expect(planFrames(32_000, 1000, opts).truncated).toBe(false);
  });
});

describe('nextScrollTop', () => {
  it('follows a page that grows while capturing (infinite scroll)', () => {
    expect(nextScrollTop(0, 900, 1800, opts).top).toBe(900);
    expect(nextScrollTop(900, 900, 1800, opts).top).toBeNull();
    expect(nextScrollTop(900, 900, 2700, opts).top).toBe(1800);
  });
});

describe('maxCaptureHeight', () => {
  it('is 32,000 for normal widths and shrinks for very wide captures', () => {
    expect(maxCaptureHeight(2880)).toBe(32_000);
    expect(maxCaptureHeight(15_360)).toBe(13_020); // 200M px area cap
  });
});

function frame(scrollTop: number, scale = 1, srcH = 900, srcW = 1440): FrameGeometry {
  return { scrollTop, scale, srcX: 0, srcY: 0, srcW, srcH };
}

describe('layoutFrames', () => {
  it('stitches without seams or duplicated rows', () => {
    const l = layoutFrames([frame(0), frame(900), frame(1800), frame(2100)], 32_000);
    expect(l.height).toBe(3000);
    expect(l.truncated).toBe(false);
    // Every output row is covered exactly once.
    const covered = new Array<number>(l.height).fill(0);
    for (const p of l.placements) for (let r = p.dstY; r < p.dstY + p.srcH; r++) covered[r]!++;
    expect(covered.every((c) => c === 1)).toBe(true);
    // The overlapping last frame only supplies rows below the previous frame.
    expect(l.placements[2]).toMatchObject({ dstY: 1800, srcH: 300 });
    expect(l.placements[3]).toMatchObject({ dstY: 2100, srcH: 900 });
  });

  it('handles fractional DPR by rounding frame tops to device pixels', () => {
    const scale = 1.25;
    const h = 1125; // 900 css px
    const l = layoutFrames(
      [frame(0, scale, h), frame(900, scale, h), frame(1700.4, scale, h)],
      32_000,
    );
    const tops = l.placements.map((p) => p.dstY);
    expect(tops).toEqual([0, 1125, Math.round(1700.4 * scale)]);
    const covered = new Array<number>(l.height).fill(0);
    for (const p of l.placements) for (let r = p.dstY; r < p.dstY + p.srcH; r++) covered[r]!++;
    expect(covered.every((c) => c === 1)).toBe(true);
  });

  it('drops a final frame that did not move', () => {
    const l = layoutFrames([frame(0), frame(900), frame(900)], 32_000);
    expect(l.placements.map((p) => p.frame)).toEqual([0, 2]);
    expect(l.height).toBe(1800);
  });

  it('keeps the crop offset for inner scrollers', () => {
    const f: FrameGeometry = {
      scrollTop: 0,
      scale: 2,
      srcX: 400,
      srcY: 120,
      srcW: 1600,
      srcH: 1500,
    };
    expect(layoutFrames([f], 32_000).placements[0]).toMatchObject({
      srcX: 400,
      srcY: 120,
      srcW: 1600,
      srcH: 1500,
      dstY: 0,
    });
  });

  it('truncates at the cap', () => {
    const frames = [0, 900, 1800].map((t) => frame(t));
    const l = layoutFrames(frames, 2000);
    expect(l.height).toBe(2000);
    expect(l.truncated).toBe(true);
    expect(l.placements[2]).toMatchObject({ dstY: 1800, srcH: 200 });
  });
});

describe('splitTiles', () => {
  it('splits into tiles of at most 8,192 rows', () => {
    expect(splitTiles(20_000)).toEqual([
      { y: 0, h: 8192 },
      { y: 8192, h: 8192 },
      { y: 16_384, h: 3616 },
    ]);
    expect(splitTiles(500)).toEqual([{ y: 0, h: 500 }]);
    expect(splitTiles(8192)).toEqual([{ y: 0, h: 8192 }]);
  });
});
