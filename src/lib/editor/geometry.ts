import type { Annotation, Rect } from './types';
import { LABEL_PAD_X, LABEL_PAD_Y, measureText } from './text';

/** Radius of a step marker in CSS px (26 px circle, Spec §3). */
export const STEP_RADIUS = 13;
/** Smallest size, in CSS px, an annotation can be dragged or resized to. */
export const MIN_SIZE = 4;

export interface Point {
  x: number;
  y: number;
}

export function normalizeRect(x1: number, y1: number, x2: number, y2: number): Rect {
  return { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
}

/** Bounding box of an annotation in image px. `scale` converts CSS-px sizes (text, steps) to image px. */
export function bounds(a: Annotation, scale: number): Rect {
  switch (a.kind) {
    case 'arrow':
      return normalizeRect(a.x1, a.y1, a.x2, a.y2);
    case 'rect':
    case 'ellipse':
    case 'blur':
      return { x: a.x, y: a.y, w: a.w, h: a.h };
    case 'pen':
    case 'highlighter': {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (let i = 0; i + 1 < a.points.length; i += 2) {
        minX = Math.min(minX, a.points[i]!);
        maxX = Math.max(maxX, a.points[i]!);
        minY = Math.min(minY, a.points[i + 1]!);
        maxY = Math.max(maxY, a.points[i + 1]!);
      }
      return Number.isFinite(minX)
        ? { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
        : { x: 0, y: 0, w: 0, h: 0 };
    }
    case 'text': {
      const m = measureText(a.text, a.size * scale);
      const px = a.labelBg ? LABEL_PAD_X * scale : 0;
      const py = a.labelBg ? LABEL_PAD_Y * scale : 0;
      return { x: a.x, y: a.y, w: m.w + px * 2, h: m.h + py * 2 };
    }
    case 'step': {
      const r = STEP_RADIUS * scale;
      return { x: a.x - r, y: a.y - r, w: r * 2, h: r * 2 };
    }
  }
}

export function moveBy(a: Annotation, dx: number, dy: number): Annotation {
  switch (a.kind) {
    case 'arrow':
      return { ...a, x1: a.x1 + dx, y1: a.y1 + dy, x2: a.x2 + dx, y2: a.y2 + dy };
    case 'pen':
    case 'highlighter':
      return { ...a, points: a.points.map((v, i) => v + (i % 2 === 0 ? dx : dy)) };
    default:
      return { ...a, x: a.x + dx, y: a.y + dy };
  }
}

function distToSegment(p: Point, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - x1) * dx + (p.y - y1) * dy) / len2));
  return Math.hypot(p.x - (x1 + t * dx), p.y - (y1 + t * dy));
}

/** Is `p` (image px) on the annotation? `tolCss` widens thin shapes so they're easy to click. */
export function hitTest(a: Annotation, p: Point, scale: number, tolCss = 6): boolean {
  if (a.hidden) return false;
  const tol = tolCss * scale;
  switch (a.kind) {
    case 'arrow':
      return distToSegment(p, a.x1, a.y1, a.x2, a.y2) <= tol + (a.stroke * scale) / 2;
    case 'pen':
    case 'highlighter': {
      const reach = tol + (a.stroke * scale) / 2;
      if (a.points.length === 2) return Math.hypot(p.x - a.points[0]!, p.y - a.points[1]!) <= reach;
      for (let i = 0; i + 3 < a.points.length; i += 2) {
        if (
          distToSegment(p, a.points[i]!, a.points[i + 1]!, a.points[i + 2]!, a.points[i + 3]!) <=
          reach
        )
          return true;
      }
      return false;
    }
    case 'ellipse': {
      const b = bounds(a, scale);
      const rx = b.w / 2 + tol;
      const ry = b.h / 2 + tol;
      const nx = (p.x - (b.x + b.w / 2)) / rx;
      const ny = (p.y - (b.y + b.h / 2)) / ry;
      return nx * nx + ny * ny <= 1;
    }
    default: {
      const b = bounds(a, scale);
      return (
        p.x >= b.x - tol && p.x <= b.x + b.w + tol && p.y >= b.y - tol && p.y <= b.y + b.h + tol
      );
    }
  }
}

/** Topmost annotation under `p`. Blur sits beneath everything else when drawn, so it's tested last. */
export function pickAt(
  list: readonly Annotation[],
  p: Point,
  scale: number,
): Annotation | undefined {
  for (let i = list.length - 1; i >= 0; i--) {
    const a = list[i]!;
    if (a.kind !== 'blur' && hitTest(a, p, scale)) return a;
  }
  for (let i = list.length - 1; i >= 0; i--) {
    const a = list[i]!;
    if (a.kind === 'blur' && hitTest(a, p, 0)) return a;
  }
  return undefined;
}

export type HandleId = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'p1' | 'p2';

export function handleIds(a: Annotation): HandleId[] {
  switch (a.kind) {
    case 'arrow':
      return ['p1', 'p2'];
    case 'step':
      return [];
    case 'text':
      return ['nw', 'ne', 'se', 'sw'];
    default:
      return ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  }
}

export function handlePosition(a: Annotation, id: HandleId, scale: number): Point {
  if (id === 'p1' && a.kind === 'arrow') return { x: a.x1, y: a.y1 };
  if (id === 'p2' && a.kind === 'arrow') return { x: a.x2, y: a.y2 };
  const b = bounds(a, scale);
  const x = id.includes('w') ? b.x : id.includes('e') ? b.x + b.w : b.x + b.w / 2;
  const y = id.includes('n') ? b.y : id.includes('s') ? b.y + b.h : b.y + b.h / 2;
  return { x, y };
}

/** New rectangle when dragging `handle` of `r` to `p`. Opposite edges stay put; never smaller than `min`. */
export function resizeRect(r: Rect, handle: HandleId, p: Point, min: number): Rect {
  let left = r.x;
  let right = r.x + r.w;
  let top = r.y;
  let bottom = r.y + r.h;
  if (handle.includes('w')) left = Math.min(p.x, right - min);
  if (handle.includes('e')) right = Math.max(p.x, left + min);
  if (handle.includes('n')) top = Math.min(p.y, bottom - min);
  if (handle.includes('s')) bottom = Math.max(p.y, top + min);
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** Map an annotation from the box `from` to the box `to` (used when resizing). */
export function fitToBounds(a: Annotation, from: Rect, to: Rect): Annotation {
  const sx = from.w === 0 ? 1 : to.w / from.w;
  const sy = from.h === 0 ? 1 : to.h / from.h;
  const mx = (x: number) => to.x + (x - from.x) * sx;
  const my = (y: number) => to.y + (y - from.y) * sy;
  switch (a.kind) {
    case 'rect':
    case 'ellipse':
    case 'blur':
      return { ...a, x: to.x, y: to.y, w: to.w, h: to.h };
    case 'arrow':
      return { ...a, x1: mx(a.x1), y1: my(a.y1), x2: mx(a.x2), y2: my(a.y2) };
    case 'pen':
    case 'highlighter':
      return { ...a, points: a.points.map((v, i) => (i % 2 === 0 ? mx(v) : my(v))) };
    case 'text':
      return { ...a, x: to.x, y: to.y, size: Math.min(72, Math.max(12, Math.round(a.size * sy))) };
    case 'step':
      return a;
  }
}

/** Apply a handle drag to an annotation. `orig` is the annotation as it was when the drag began. */
export function resizeAnnotation(
  orig: Annotation,
  handle: HandleId,
  p: Point,
  scale: number,
): Annotation {
  if (orig.kind === 'arrow') {
    return handle === 'p1' ? { ...orig, x1: p.x, y1: p.y } : { ...orig, x2: p.x, y2: p.y };
  }
  const from = bounds(orig, scale);
  const to = resizeRect(from, handle, p, MIN_SIZE * scale);
  return fitToBounds(orig, from, to);
}
