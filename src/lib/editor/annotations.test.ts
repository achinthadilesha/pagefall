import { describe, expect, it } from 'vitest';
import {
  annotationFromDrag,
  clampTextSize,
  extendStroke,
  isLightColor,
  layerName,
  renumberSteps,
  stepAt,
  stepCount,
  textAt,
} from './annotations';
import type { Styles } from './annotations';
import type { Annotation } from './types';

const styles: Styles = {
  arrow: { color: '#f00', stroke: 4 },
  rect: { color: '#f00', stroke: 4 },
  ellipse: { color: '#f00', stroke: 4 },
  pen: { color: '#f00', stroke: 4 },
  highlighter: { color: '#ff0', stroke: 20 },
  text: { color: '#f00', size: 16, labelBg: false },
  step: { color: '#f00' },
  blur: { style: 'pixelate', strength: 70 },
};

const step = (id: string, n: number): Annotation => ({
  id,
  kind: 'step',
  x: 0,
  y: 0,
  n,
  color: 'c',
});
const rect: Annotation = { id: 'r', kind: 'rect', x: 0, y: 0, w: 1, h: 1, color: 'c', stroke: 2 };

describe('step numbering', () => {
  it('numbers steps in order and renumbers after a delete', () => {
    let list: Annotation[] = [];
    for (let i = 0; i < 3; i++) list = [...list, stepAt({ x: i, y: 0 }, styles, list)];
    expect(list.map((a) => (a.kind === 'step' ? a.n : 0))).toEqual([1, 2, 3]);
    const after = renumberSteps(list.filter((a) => a.id !== list[1]!.id));
    expect(after.map((a) => (a.kind === 'step' ? a.n : 0))).toEqual([1, 2]);
  });
  it('ignores other annotations and keeps the same array when nothing changed', () => {
    const list = [step('a', 1), rect, step('b', 2)];
    expect(renumberSteps(list)).toBe(list);
    expect(stepCount(list)).toBe(2);
    expect(renumberSteps([rect, step('a', 7)])[1]).toMatchObject({ n: 1 });
  });
});

describe('annotationFromDrag', () => {
  it('builds shapes with the remembered style', () => {
    const r = annotationFromDrag('rect', { x: 50, y: 60 }, { x: 10, y: 20 }, styles, 1);
    expect(r).toMatchObject({ kind: 'rect', x: 10, y: 20, w: 40, h: 40, color: '#f00', stroke: 4 });
    const b = annotationFromDrag('blur', { x: 0, y: 0 }, { x: 100, y: 50 }, styles, 1);
    expect(b).toMatchObject({ kind: 'blur', style: 'pixelate', strength: 70, w: 100, h: 50 });
    const h = annotationFromDrag('highlighter', { x: 0, y: 0 }, { x: 80, y: 0 }, styles, 1);
    expect(h).toMatchObject({ kind: 'highlighter', opacity: 0.4, stroke: 20 });
  });
  it('keeps arrow direction', () => {
    expect(
      annotationFromDrag('arrow', { x: 100, y: 100 }, { x: 20, y: 30 }, styles, 1),
    ).toMatchObject({ x1: 100, y1: 100, x2: 20, y2: 30 });
  });
  it('ignores accidental clicks', () => {
    expect(annotationFromDrag('rect', { x: 10, y: 10 }, { x: 12, y: 12 }, styles, 1)).toBeNull();
    expect(annotationFromDrag('arrow', { x: 10, y: 10 }, { x: 13, y: 10 }, styles, 1)).toBeNull();
    expect(annotationFromDrag('blur', { x: 10, y: 10 }, { x: 12, y: 200 }, styles, 1)).toBeNull();
  });
  it('the minimum size grows with the scale', () => {
    expect(annotationFromDrag('rect', { x: 0, y: 0 }, { x: 6, y: 6 }, styles, 1)).not.toBeNull();
    expect(annotationFromDrag('rect', { x: 0, y: 0 }, { x: 6, y: 6 }, styles, 2)).toBeNull();
  });
  it('uses the freehand points when given', () => {
    const p = annotationFromDrag(
      'pen',
      { x: 0, y: 0 },
      { x: 5, y: 5 },
      styles,
      1,
      [0, 0, 3, 9, 5, 5],
    );
    expect(p).toMatchObject({ kind: 'pen', points: [0, 0, 3, 9, 5, 5], opacity: 1 });
  });
});

describe('textAt', () => {
  it('starts empty with the text style', () => {
    expect(textAt({ x: 5, y: 6 }, styles)).toMatchObject({
      kind: 'text',
      text: '',
      x: 5,
      y: 6,
      size: 16,
      labelBg: false,
    });
  });
  it('clamps font size to 12–72', () => {
    expect(clampTextSize(4)).toBe(12);
    expect(clampTextSize(500)).toBe(72);
    expect(clampTextSize(20.4)).toBe(20);
    expect(clampTextSize(NaN)).toBe(16);
  });
});

describe('extendStroke', () => {
  it('skips points that are too close', () => {
    expect(extendStroke([0, 0], { x: 1, y: 0 }, 3)).toEqual([0, 0]);
    expect(extendStroke([0, 0], { x: 5, y: 0 }, 3)).toEqual([0, 0, 5, 0]);
  });
});

describe('isLightColor', () => {
  it('tells light fills from dark ones', () => {
    expect(isLightColor('#ffffff')).toBe(true);
    expect(isLightColor('#ffb020')).toBe(true);
    expect(isLightColor('#15171c')).toBe(false);
    expect(isLightColor('#2b4eff')).toBe(false);
    expect(isLightColor('not a colour')).toBe(false);
  });
});

describe('layerName', () => {
  it('names layers', () => {
    expect(layerName(step('a', 3))).toBe('Step 3');
    expect(
      layerName({
        id: 't',
        kind: 'text',
        x: 0,
        y: 0,
        text: 'A very long headline that keeps going',
        color: 'c',
        size: 16,
        labelBg: false,
      }),
    ).toBe('Text · A very long headli…');
    expect(
      layerName({ id: 'b', kind: 'blur', x: 0, y: 0, w: 1, h: 1, style: 'redact', strength: 60 }),
    ).toBe('Redact · 60');
    expect(layerName(rect)).toBe('Rectangle');
  });
});
