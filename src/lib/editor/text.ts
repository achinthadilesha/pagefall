/** Text and label sizing shared by the canvas preview, hit testing and export. */
export const TEXT_FONT = "'Geist', system-ui, sans-serif";
export const TEXT_WEIGHT = 600;
export const LINE_HEIGHT = 1.25;
/** Padding around text on a label background, in CSS px. */
export const LABEL_PAD_X = 8;
export const LABEL_PAD_Y = 4;

export const fontFor = (sizePx: number) => `${TEXT_WEIGHT} ${sizePx}px ${TEXT_FONT}`;

let measureCtx: { font: string; measureText(t: string): { width: number } } | null | undefined;

function ctx2d() {
  if (measureCtx !== undefined) return measureCtx;
  try {
    measureCtx =
      typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(1, 1).getContext('2d')
        : typeof document !== 'undefined'
          ? document.createElement('canvas').getContext('2d')
          : null;
  } catch {
    measureCtx = null;
  }
  return measureCtx;
}

export function textLines(text: string): string[] {
  return text.length === 0 ? [''] : text.split('\n');
}

/** Width/height of the text block at `sizePx` device px (not including any label padding). */
export function measureText(text: string, sizePx: number): { w: number; h: number } {
  const lines = textLines(text);
  const c = ctx2d();
  let w: number;
  if (c) {
    c.font = fontFor(sizePx);
    w = Math.max(...lines.map((l) => c.measureText(l).width));
  } else {
    w = Math.max(...lines.map((l) => l.length)) * sizePx * 0.56;
  }
  return { w, h: lines.length * sizePx * LINE_HEIGHT };
}
