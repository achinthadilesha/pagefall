import { describe, expect, it } from 'vitest';
import { MARGIN_PT, MAX_PAGE_PT, PAGE_SIZES, pageCount, planPdf } from './pdfLayout';

describe('tall', () => {
  it('is one page the size of the image in points', () => {
    const p = planPdf(1440, 6820, 'tall', 1);
    expect(p.pages).toHaveLength(1);
    expect(p.pageW).toBe(1440);
    expect(p.pageH).toBe(6820);
    expect(p.pages[0]).toMatchObject({ srcY: 0, srcH: 6820, x: 0, y: 0, w: 1440, h: 6820 });
  });
  it('uses CSS px, not device px', () => {
    const p = planPdf(2880, 13640, 'tall', 2);
    expect(p.pageW).toBe(1440);
    expect(p.pageH).toBe(6820);
  });
  it('shrinks a page that would pass the PDF page limit, keeping the aspect ratio', () => {
    const p = planPdf(1440, 32_000, 'tall', 1);
    expect(p.pageH).toBeCloseTo(MAX_PAGE_PT, 6);
    expect(p.pageW / p.pageH).toBeCloseTo(1440 / 32_000, 6);
    expect(p.pages[0]!.srcH).toBe(32_000);
  });
});

describe.each(['a4', 'letter'] as const)('%s', (layout) => {
  const size = PAGE_SIZES[layout];
  it('slices without gaps or overlap and covers every row', () => {
    const plan = planPdf(1440, 9000, layout, 1);
    expect(plan.pages.length).toBeGreaterThan(1);
    let next = 0;
    for (const page of plan.pages) {
      expect(page.srcY).toBe(next);
      next += page.srcH;
    }
    expect(next).toBe(9000);
  });
  it('fits every slice on its page inside the margins', () => {
    const plan = planPdf(1440, 9000, layout, 1);
    expect(plan.pageW).toBe(size.w);
    expect(plan.pageH).toBe(size.h);
    for (const p of plan.pages) {
      expect(p.x).toBe(MARGIN_PT);
      expect(p.y).toBe(MARGIN_PT);
      expect(p.w).toBeCloseTo(size.w - MARGIN_PT * 2, 6);
      expect(p.y + p.h).toBeLessThanOrEqual(size.h - MARGIN_PT + 1e-6);
    }
  });
  it('keeps the aspect ratio of each slice', () => {
    for (const p of planPdf(1440, 9000, layout, 1).pages)
      expect(p.w / p.h).toBeCloseTo(1440 / p.srcH, 6);
  });
  it('is one page for a short image', () => {
    expect(planPdf(1440, 400, layout, 1).pages).toHaveLength(1);
  });
});

describe('pageCount', () => {
  it('counts pages for the layout hint', () => {
    expect(pageCount(1440, 6820, 'tall')).toBe(1);
    expect(pageCount(1440, 6820, 'a4')).toBe(4);
    expect(pageCount(1440, 6820, 'letter')).toBe(4);
  });
});
