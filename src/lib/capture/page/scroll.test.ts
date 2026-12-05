import { describe, expect, it } from 'vitest';
import { pickScrollCandidate } from './scroll';

const vp = { width: 1280, height: 720 };

describe('pickScrollCandidate', () => {
  it('falls back to the document when nothing qualifies', () => {
    expect(pickScrollCandidate([], vp)).toBe(-1);
  });

  it('picks the largest visible scroller', () => {
    const small = { width: 300, height: 300, scrollRange: 2000 };
    const main = { width: 1000, height: 660, scrollRange: 5000 };
    expect(pickScrollCandidate([small, main], vp)).toBe(1);
    expect(pickScrollCandidate([main, small], vp)).toBe(0);
  });

  it('ignores scrollers that are tiny or barely scroll', () => {
    expect(pickScrollCandidate([{ width: 200, height: 150, scrollRange: 900 }], vp)).toBe(-1);
    expect(pickScrollCandidate([{ width: 1200, height: 700, scrollRange: 10 }], vp)).toBe(-1);
  });
});
