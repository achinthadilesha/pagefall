import { describe, expect, it } from 'vitest';
import {
  bounds,
  fitToBounds,
  handleIds,
  handlePosition,
  hitTest,
  moveBy,
  normalizeRect,
  pickAt,
  resizeAnnotation,
  resizeRect,
  STEP_RADIUS,
} from './geometry';
import type { Annotation } from './types';

const rect: Annotation = {
  id: 'r',
  kind: 'rect',
  x: 100,
  y: 100,
  w: 200,
  h: 100,
  color: 'c',
  stroke: 4,
};
const arrow: Annotation = {
  id: 'a',
  kind: 'arrow',
  x1: 0,
  y1: 0,
  x2: 100,
  y2: 0,
  color: 'c',
  stroke: 4,
};
const pen: Annotation = {
  id: 'p',
  kind: 'pen',
  points: [10, 10, 60, 40, 110, 10],
  color: 'c',
  stroke: 4,
  opacity: 1,
};
const blur: Annotation = {
  id: 'b',
  kind: 'blur',
  x: 0,
  y: 0,
  w: 500,
  h: 500,
  style: 'blur',
  strength: 60,
};
const step: Annotation = { id: 's', kind: 'step', x: 50, y: 50, n: 1, color: 'c' };
const text: Annotation = {
  id: 't',
  kind: 'text',
  x: 20,
  y: 30,
  text: 'Hello',
  color: 'c',
  size: 16,
  labelBg: false,
};

describe('bounds', () => {
  it('covers every kind', () => {
    expect(bounds(rect, 1)).toEqual({ x: 100, y: 100, w: 200, h: 100 });
    expect(bounds({ ...arrow, x1: 100, y1: 50, x2: 20, y2: 10 }, 1)).toEqual({
      x: 20,
      y: 10,
      w: 80,
      h: 40,
    });
    expect(bounds(pen, 1)).toEqual({ x: 10, y: 10, w: 100, h: 30 });
    expect(bounds(step, 2)).toEqual({
      x: 50 - STEP_RADIUS * 2,
      y: 50 - STEP_RADIUS * 2,
      w: STEP_RADIUS * 4,
      h: STEP_RADIUS * 4,
    });
  });
  it('text grows with scale and label padding', () => {
    const one = bounds(text, 1);
    const two = bounds(text, 2);
    expect(two.h).toBeCloseTo(one.h * 2, 5);
    expect(bounds({ ...text, labelBg: true }, 1).w).toBeGreaterThan(one.w);
  });
  it('multi-line text is taller', () => {
    expect(bounds({ ...text, text: 'a\nb' }, 1).h).toBeCloseTo(bounds(text, 1).h * 2, 5);
  });
});

describe('moveBy', () => {
  it('moves every kind', () => {
    expect(moveBy(rect, 5, -5)).toMatchObject({ x: 105, y: 95 });
    expect(moveBy(arrow, 5, 5)).toMatchObject({ x1: 5, y1: 5, x2: 105, y2: 5 });
    expect(moveBy(pen, 1, 2).kind === 'pen' && (moveBy(pen, 1, 2) as typeof pen).points).toEqual([
      11, 12, 61, 42, 111, 12,
    ]);
    expect(moveBy(step, 10, 10)).toMatchObject({ x: 60, y: 60 });
  });
});

describe('hitTest', () => {
  it('selects arrows near the line, not far from it', () => {
    expect(hitTest(arrow, { x: 50, y: 4 }, 1)).toBe(true);
    expect(hitTest(arrow, { x: 50, y: 30 }, 1)).toBe(false);
    expect(hitTest(arrow, { x: 130, y: 0 }, 1)).toBe(false);
  });
  it('ellipses are hit inside the curve, not in the corners', () => {
    const e: Annotation = { ...rect, kind: 'ellipse' };
    expect(hitTest(e, { x: 200, y: 150 }, 1)).toBe(true);
    expect(hitTest(e, { x: 102, y: 102 }, 1)).toBe(false);
  });
  it('follows a pen stroke', () => {
    expect(hitTest(pen, { x: 35, y: 25 }, 1)).toBe(true);
    expect(hitTest(pen, { x: 35, y: 90 }, 1)).toBe(false);
  });
  it('never hits a hidden annotation', () => {
    expect(hitTest({ ...rect, hidden: true }, { x: 150, y: 150 }, 1)).toBe(false);
  });
  it('tolerance scales with the image scale', () => {
    expect(hitTest(arrow, { x: 50, y: 12 }, 1)).toBe(false);
    expect(hitTest(arrow, { x: 50, y: 12 }, 2)).toBe(true);
  });
});

describe('pickAt', () => {
  it('prefers the topmost, and anything over a blur beneath it', () => {
    expect(pickAt([rect, { ...rect, id: 'r2' }], { x: 150, y: 150 }, 1)?.id).toBe('r2');
    expect(pickAt([blur, rect], { x: 150, y: 150 }, 1)?.id).toBe('r');
    expect(pickAt([rect, blur], { x: 150, y: 150 }, 1)?.id).toBe('r');
    expect(pickAt([blur], { x: 150, y: 150 }, 1)?.id).toBe('b');
    expect(pickAt([blur], { x: 900, y: 900 }, 1)).toBeUndefined();
  });
});

describe('resizing', () => {
  it('keeps the opposite corner fixed', () => {
    const r = resizeRect({ x: 100, y: 100, w: 200, h: 100 }, 'se', { x: 400, y: 300 }, 4);
    expect(r).toEqual({ x: 100, y: 100, w: 300, h: 200 });
    const r2 = resizeRect({ x: 100, y: 100, w: 200, h: 100 }, 'nw', { x: 50, y: 40 }, 4);
    expect(r2).toEqual({ x: 50, y: 40, w: 250, h: 160 });
  });
  it('edges move one axis only', () => {
    expect(resizeRect({ x: 0, y: 0, w: 100, h: 100 }, 'e', { x: 150, y: 999 }, 4)).toEqual({
      x: 0,
      y: 0,
      w: 150,
      h: 100,
    });
    expect(resizeRect({ x: 0, y: 0, w: 100, h: 100 }, 's', { x: 999, y: 30 }, 4)).toEqual({
      x: 0,
      y: 0,
      w: 100,
      h: 30,
    });
  });
  it('never collapses past the minimum size', () => {
    const r = resizeRect({ x: 0, y: 0, w: 100, h: 100 }, 'se', { x: -50, y: -50 }, 4);
    expect(r.w).toBe(4);
    expect(r.h).toBe(4);
  });
  it('resizes rectangles through a handle', () => {
    expect(resizeAnnotation(rect, 'e', { x: 500, y: 0 }, 1)).toMatchObject({
      x: 100,
      w: 400,
      h: 100,
    });
  });
  it('moves one end of an arrow', () => {
    expect(resizeAnnotation(arrow, 'p2', { x: 70, y: 40 }, 1)).toMatchObject({
      x1: 0,
      y1: 0,
      x2: 70,
      y2: 40,
    });
    expect(resizeAnnotation(arrow, 'p1', { x: 10, y: 10 }, 1)).toMatchObject({
      x1: 10,
      y1: 10,
      x2: 100,
      y2: 0,
    });
  });
  it('scales pen points with the box', () => {
    const from = bounds(pen, 1);
    const out = fitToBounds(pen, from, { x: 0, y: 0, w: 200, h: 60 }) as typeof pen;
    expect(out.points).toEqual([0, 0, 100, 60, 200, 0]);
  });
  it('scales text size, within 12–72', () => {
    const from = bounds(text, 1);
    const big = fitToBounds(text, from, { ...from, h: from.h * 2 }) as typeof text;
    expect(big.size).toBe(32);
    expect((fitToBounds(text, from, { ...from, h: from.h * 100 }) as typeof text).size).toBe(72);
    expect((fitToBounds(text, from, { ...from, h: from.h / 100 }) as typeof text).size).toBe(12);
  });
});

describe('handles', () => {
  it('offers the right handles per kind', () => {
    expect(handleIds(rect)).toHaveLength(8);
    expect(handleIds(arrow)).toEqual(['p1', 'p2']);
    expect(handleIds(step)).toEqual([]);
    expect(handleIds(text)).toHaveLength(4);
  });
  it('positions handles on the box', () => {
    expect(handlePosition(rect, 'nw', 1)).toEqual({ x: 100, y: 100 });
    expect(handlePosition(rect, 'e', 1)).toEqual({ x: 300, y: 150 });
    expect(handlePosition(arrow, 'p2', 1)).toEqual({ x: 100, y: 0 });
  });
});

describe('normalizeRect', () => {
  it('orders corners', () => {
    expect(normalizeRect(50, 80, 10, 20)).toEqual({ x: 10, y: 20, w: 40, h: 60 });
  });
});
