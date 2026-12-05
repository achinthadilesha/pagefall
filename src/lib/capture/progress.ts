/** Pure maths for the capture-progress preview: how big the page strip is and where the view sits on it. */

export const PREVIEW_WIDTH = 248;
export const PREVIEW_HEIGHT = 300;
/** Longest strip we keep in memory, in device px. */
export const MAX_STRIP_PX = 12_000;

/** Preview pixels per CSS pixel of the page: fit the page width, shrinking further for very tall pages. */
export function stripScale(pageWidth: number, pageHeight: number, dpr: number): number {
  if (pageWidth <= 0 || pageHeight <= 0) return 1;
  const fit = PREVIEW_WIDTH / pageWidth;
  const memory = MAX_STRIP_PX / (pageHeight * dpr);
  return Math.min(fit, memory);
}

/** Where the preview window is on the strip: keeps the band being scanned a quarter of the way down. */
export function viewOffset(
  scanTop: number,
  stripHeight: number,
  viewHeight = PREVIEW_HEIGHT,
): number {
  const max = Math.max(0, stripHeight - viewHeight);
  return Math.min(max, Math.max(0, scanTop - viewHeight * 0.25));
}

/** 0–100. Scanning counts frames; stitching is the last stretch; done is 100. */
export function progressPercent(phase: string, done: number, total: number): number {
  if (phase === 'done') return 100;
  if (phase === 'building') return 97;
  if (total <= 0) return 0;
  return Math.min(95, Math.round((done / total) * 95));
}

export function phaseTitle(phase: string): string {
  switch (phase) {
    case 'building':
      return 'Stitching the page';
    case 'done':
      return 'Opening the editor';
    case 'cancelled':
      return 'Capture cancelled';
    case 'error':
      return "Couldn't capture this page";
    default:
      return 'Capturing full page';
  }
}

/** Widths (0.35–0.95) of the placeholder text lines drawn over the part of the page not captured yet. */
export function skeletonWidth(row: number): number {
  let x = (row * 2654435761) >>> 0;
  x = (x ^ (x >>> 15)) >>> 0;
  x = Math.imul(x, 2246822519) >>> 0;
  x = (x ^ (x >>> 13)) >>> 0;
  return 0.35 + ((x % 1000) / 1000) * 0.6;
}
