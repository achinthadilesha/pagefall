import type { PdfLayout } from '../storage/settings';

/** PDF points. A4 and US Letter in portrait. */
export const PAGE_SIZES = { a4: { w: 595.28, h: 841.89 }, letter: { w: 612, h: 792 } } as const;
/** Space left around the image on A4/Letter pages (each side). */
export const MARGIN_PT = 12;
/** Acrobat's page limit; taller single pages are scaled down to fit. */
export const MAX_PAGE_PT = 14_400;

export interface PdfPage {
  /** Rows of the exported image this page shows. */
  srcY: number;
  srcH: number;
  /** Where the image goes on the page, in points from the top-left. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PdfPlan {
  pageW: number;
  pageH: number;
  pages: PdfPage[];
}

/**
 * Lay the exported image out on PDF pages.
 * - tall: one page the size of the image (1 CSS px = 1 pt), shrunk if it would pass Acrobat's limit.
 * - a4 / letter: scaled to the page width and sliced into as many pages as needed.
 * `widthPx`/`heightPx` are the exported image's pixels; `pxPerCss` is how many of them make a CSS px.
 */
export function planPdf(
  widthPx: number,
  heightPx: number,
  layout: PdfLayout,
  pxPerCss: number,
): PdfPlan {
  if (layout === 'tall') {
    const cssW = widthPx / pxPerCss;
    const cssH = heightPx / pxPerCss;
    const s = Math.min(1, MAX_PAGE_PT / cssH);
    const pageW = cssW * s;
    const pageH = cssH * s;
    return { pageW, pageH, pages: [{ srcY: 0, srcH: heightPx, x: 0, y: 0, w: pageW, h: pageH }] };
  }
  const { w: pageW, h: pageH } = PAGE_SIZES[layout];
  const contentW = pageW - MARGIN_PT * 2;
  const ptPerPx = contentW / widthPx;
  const rowsPerPage = Math.max(1, Math.floor((pageH - MARGIN_PT * 2) / ptPerPx));
  const pages: PdfPage[] = [];
  for (let srcY = 0; srcY < heightPx; srcY += rowsPerPage) {
    const srcH = Math.min(rowsPerPage, heightPx - srcY);
    pages.push({ srcY, srcH, x: MARGIN_PT, y: MARGIN_PT, w: contentW, h: srcH * ptPerPx });
  }
  return { pageW, pageH, pages };
}

export const pageCount = (widthPx: number, heightPx: number, layout: PdfLayout, pxPerCss = 1) =>
  planPdf(widthPx, heightPx, layout, pxPerCss).pages.length;
