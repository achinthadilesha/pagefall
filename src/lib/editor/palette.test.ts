import { describe, expect, it } from 'vitest';
import { normalizeStyles } from './palette';
import type { Styles } from './annotations';

const base: Styles = {
  arrow: { color: 'red', stroke: 4 },
  rect: { color: 'red', stroke: 4 },
  ellipse: { color: 'red', stroke: 4 },
  pen: { color: 'red', stroke: 4 },
  highlighter: { color: 'amber', stroke: 20 },
  text: { color: 'red', size: 16, labelBg: false },
  step: { color: 'red' },
  blur: { style: 'blur', strength: 60 },
};

describe('normalizeStyles', () => {
  it('falls back to the defaults for junk', () => {
    expect(normalizeStyles(null, base)).toBe(base);
    expect(normalizeStyles('x', base)).toBe(base);
    expect(normalizeStyles({ arrow: 5, blur: { style: 'melt', strength: 900 } }, base)).toEqual(
      base,
    );
  });
  it('keeps valid remembered choices', () => {
    const out = normalizeStyles(
      {
        arrow: { color: 'blue', stroke: 8 },
        highlighter: { stroke: 32 },
        text: { color: 'green', size: 40, labelBg: true },
        step: { color: 'ink' },
        blur: { style: 'redact', strength: 30 },
      },
      base,
    );
    expect(out.arrow).toEqual({ color: 'blue', stroke: 8 });
    expect(out.highlighter).toEqual({ color: 'amber', stroke: 32 });
    expect(out.text).toEqual({ color: 'green', size: 40, labelBg: true });
    expect(out.step.color).toBe('ink');
    expect(out.blur).toEqual({ style: 'redact', strength: 30 });
  });
  it('rejects strokes that are not one of the presets, and clamps font size', () => {
    const out = normalizeStyles({ rect: { stroke: 13 }, text: { size: 500 } }, base);
    expect(out.rect.stroke).toBe(4);
    expect(out.text.size).toBe(72);
  });
  it('does not mutate the defaults', () => {
    normalizeStyles({ arrow: { color: 'blue', stroke: 8 } }, base);
    expect(base.arrow).toEqual({ color: 'red', stroke: 4 });
  });
});
