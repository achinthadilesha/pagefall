import { MIN_SIZE, normalizeRect } from './geometry';
import type { Point } from './geometry';
import type { Annotation, AnnotationKind, BlurStyle, Rect, ToolId } from './types';

/** What a document is: the annotations plus the (non-destructive) crop. Immutable. */
export interface Doc {
  annotations: Annotation[];
  /** In image px, or null for the whole image. */
  crop: Rect | null;
}

export const newId = () => crypto.randomUUID().slice(0, 8);

/** Step markers count 1, 2, 3 … in the order they were added, and close ranks when one is removed. */
export function renumberSteps(list: Annotation[]): Annotation[] {
  let n = 0;
  let changed = false;
  const out = list.map((a) => {
    if (a.kind !== 'step') return a;
    n += 1;
    if (a.n === n) return a;
    changed = true;
    return { ...a, n };
  });
  return changed ? out : list;
}

export const stepCount = (list: readonly Annotation[]) =>
  list.filter((a) => a.kind === 'step').length;

/** Style the user last picked for each kind of annotation. Sizes are CSS px. */
export interface Styles {
  arrow: { color: string; stroke: number };
  rect: { color: string; stroke: number };
  ellipse: { color: string; stroke: number };
  pen: { color: string; stroke: number };
  highlighter: { color: string; stroke: number };
  text: { color: string; size: number; labelBg: boolean };
  step: { color: string };
  blur: { style: BlurStyle; strength: number };
}

export const STROKES = { thin: 2, medium: 4, bold: 8 } as const;
export const HIGHLIGHTER_STROKES = { thin: 12, medium: 20, bold: 32 } as const;
export const HIGHLIGHTER_OPACITY = 0.4;
export const TEXT_SIZE_MIN = 12;
export const TEXT_SIZE_MAX = 72;

export type DrawKind = 'arrow' | 'rect' | 'ellipse' | 'pen' | 'highlighter' | 'blur';
export const DRAW_TOOLS: readonly ToolId[] = [
  'arrow',
  'rect',
  'ellipse',
  'pen',
  'highlighter',
  'blur',
];

/** The annotation a drag from `start` to `end` makes, or null when it's too small to mean anything. */
export function annotationFromDrag(
  tool: DrawKind,
  start: Point,
  end: Point,
  styles: Styles,
  scale: number,
  points?: number[],
): Annotation | null {
  const id = newId();
  const min = MIN_SIZE * scale;
  const dist = Math.hypot(end.x - start.x, end.y - start.y);
  switch (tool) {
    case 'arrow': {
      if (dist < min * 2) return null;
      const s = styles.arrow;
      return {
        id,
        kind: 'arrow',
        x1: start.x,
        y1: start.y,
        x2: end.x,
        y2: end.y,
        color: s.color,
        stroke: s.stroke,
      };
    }
    case 'rect':
    case 'ellipse': {
      const r = normalizeRect(start.x, start.y, end.x, end.y);
      if (r.w < min || r.h < min) return null;
      const s = styles[tool];
      return { id, kind: tool, ...r, color: s.color, stroke: s.stroke };
    }
    case 'blur': {
      const r = normalizeRect(start.x, start.y, end.x, end.y);
      if (r.w < min || r.h < min) return null;
      return { id, kind: 'blur', ...r, style: styles.blur.style, strength: styles.blur.strength };
    }
    case 'pen':
    case 'highlighter': {
      const pts = points && points.length >= 2 ? points : [start.x, start.y, end.x, end.y];
      if (dist < min && pts.length <= 4) return null;
      const s = styles[tool];
      return {
        id,
        kind: tool,
        points: pts,
        color: s.color,
        stroke: s.stroke,
        opacity: tool === 'highlighter' ? HIGHLIGHTER_OPACITY : 1,
      };
    }
  }
}

export function stepAt(p: Point, styles: Styles, list: readonly Annotation[]): Annotation {
  return {
    id: newId(),
    kind: 'step',
    x: p.x,
    y: p.y,
    n: stepCount(list) + 1,
    color: styles.step.color,
  };
}

export function textAt(p: Point, styles: Styles): Annotation {
  const s = styles.text;
  return {
    id: newId(),
    kind: 'text',
    x: p.x,
    y: p.y,
    text: '',
    color: s.color,
    size: s.size,
    labelBg: s.labelBg,
  };
}

/** Which style group an annotation's editable properties belong to. */
export const styleKey = (kind: AnnotationKind): keyof Styles => kind;

export function clampTextSize(v: number): number {
  if (!Number.isFinite(v)) return 16;
  return Math.min(TEXT_SIZE_MAX, Math.max(TEXT_SIZE_MIN, Math.round(v)));
}

/** Append points to a freehand stroke, skipping ones closer than `minDist` to the last point. */
export function extendStroke(points: number[], p: Point, minDist: number): number[] {
  const n = points.length;
  if (n >= 2 && Math.hypot(p.x - points[n - 2]!, p.y - points[n - 1]!) < minDist) return points;
  return [...points, p.x, p.y];
}

/** "#rrggbb" → is it light enough that dark text is more readable on it? */
export function isLightColor(color: string): boolean {
  const m = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (!m) return false;
  const n = parseInt(m[1]!, 16);
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const lum = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return lum > 0.4;
}

/** Display name for the layers list. */
export function layerName(a: Annotation): string {
  switch (a.kind) {
    case 'arrow':
      return 'Arrow';
    case 'rect':
      return 'Rectangle';
    case 'ellipse':
      return 'Ellipse';
    case 'pen':
      return 'Drawing';
    case 'highlighter':
      return 'Highlight';
    case 'text': {
      const t = a.text.replace(/\s+/g, ' ').trim();
      return t ? `Text · ${t.length > 18 ? `${t.slice(0, 18)}…` : t}` : 'Text';
    }
    case 'step':
      return `Step ${a.n}`;
    case 'blur':
      return `${{ blur: 'Blur', pixelate: 'Pixelate', redact: 'Redact' }[a.style]} · ${a.strength}`;
  }
}
