import { isLightColor } from './annotations';
import { STEP_RADIUS } from './geometry';
import { fontFor, LABEL_PAD_X, LABEL_PAD_Y, LINE_HEIGHT, textLines } from './text';
import type { Annotation } from './types';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface Theme {
  /** Ring around step markers, and light text on dark fills. */
  light: string;
  /** Dark text on light fills. */
  ink: string;
}

/** Pixels that stand in for a blur/redact region: already effect-processed, positioned in image px. */
export interface EffectImage {
  image: CanvasImageSource;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RenderOptions {
  /** Image px per CSS px (the capture's device pixel ratio). */
  scale: number;
  theme: Theme;
  /** Source for blur/pixelate/redact regions. Without it blur annotations are skipped. */
  effect?: (a: Extract<Annotation, { kind: 'blur' }>) => EffectImage | undefined;
  /** Leave out blur/redact (export applies them to the pixels itself). */
  skipEffects?: boolean;
  /** Leave out everything except blur/redact. */
  onlyEffects?: boolean;
  /** Annotation being edited elsewhere (e.g. text in an input). */
  skipId?: string;
}

/**
 * Draw annotations onto `ctx` (image px). Blur/redact always go first, so they sit beneath every other
 * annotation. The preview and every export use this one function, so they can't disagree.
 */
export function drawAnnotations(ctx: Ctx, list: readonly Annotation[], o: RenderOptions): void {
  const visible = list.filter((a) => !a.hidden && a.id !== o.skipId);
  if (!o.skipEffects) {
    for (const a of visible) {
      if (a.kind !== 'blur') continue;
      const img = o.effect?.(a);
      if (img) ctx.drawImage(img.image, img.x, img.y, img.w, img.h);
    }
  }
  if (o.onlyEffects) return;
  for (const a of visible) if (a.kind !== 'blur') drawOne(ctx, a, o);
}

function drawOne(ctx: Ctx, a: Annotation, o: RenderOptions): void {
  const s = o.scale;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (a.kind) {
    case 'arrow':
      return (arrow(ctx, a, s), ctx.restore());
    case 'rect':
      ctx.strokeStyle = a.color;
      ctx.lineWidth = a.stroke * s;
      ctx.strokeRect(a.x, a.y, a.w, a.h);
      return ctx.restore();
    case 'ellipse':
      ctx.strokeStyle = a.color;
      ctx.lineWidth = a.stroke * s;
      ctx.beginPath();
      ctx.ellipse(
        a.x + a.w / 2,
        a.y + a.h / 2,
        Math.max(0.5, a.w / 2),
        Math.max(0.5, a.h / 2),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      return ctx.restore();
    case 'pen':
    case 'highlighter':
      ctx.strokeStyle = a.color;
      ctx.lineWidth = a.stroke * s;
      ctx.globalAlpha = a.opacity;
      freehand(ctx, a.points);
      return ctx.restore();
    case 'text':
      return (text(ctx, a, o), ctx.restore());
    case 'step':
      return (step(ctx, a, o), ctx.restore());
    case 'blur':
      return ctx.restore();
  }
}

function arrow(ctx: Ctx, a: Extract<Annotation, { kind: 'arrow' }>, s: number) {
  const w = a.stroke * s;
  const angle = Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
  const len = Math.hypot(a.x2 - a.x1, a.y2 - a.y1);
  const head = Math.min(len * 0.6, Math.max(12 * s, w * 3.4));
  const bx = a.x2 - Math.cos(angle) * head * 0.85;
  const by = a.y2 - Math.sin(angle) * head * 0.85;
  ctx.strokeStyle = a.color;
  ctx.fillStyle = a.color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(a.x1, a.y1);
  ctx.lineTo(bx, by);
  ctx.stroke();
  const half = head * 0.5;
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  ctx.beginPath();
  ctx.moveTo(a.x2, a.y2);
  ctx.lineTo(a.x2 - Math.cos(angle) * head + nx * half, a.y2 - Math.sin(angle) * head + ny * half);
  ctx.lineTo(a.x2 - Math.cos(angle) * head - nx * half, a.y2 - Math.sin(angle) * head - ny * half);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** Smooth stroke through the points (quadratic curves between midpoints). */
function freehand(ctx: Ctx, pts: readonly number[]) {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0]!, pts[1]!);
  if (pts.length === 2) ctx.lineTo(pts[0]!, pts[1]!);
  else if (pts.length === 4) ctx.lineTo(pts[2]!, pts[3]!);
  else {
    for (let i = 2; i + 3 < pts.length; i += 2) {
      const mx = (pts[i]! + pts[i + 2]!) / 2;
      const my = (pts[i + 1]! + pts[i + 3]!) / 2;
      ctx.quadraticCurveTo(pts[i]!, pts[i + 1]!, mx, my);
    }
    ctx.lineTo(pts[pts.length - 2]!, pts[pts.length - 1]!);
  }
  ctx.stroke();
}

function text(ctx: Ctx, a: Extract<Annotation, { kind: 'text' }>, o: RenderOptions) {
  const px = a.size * o.scale;
  const lines = textLines(a.text);
  ctx.font = fontFor(px);
  ctx.textBaseline = 'top';
  const padX = a.labelBg ? LABEL_PAD_X * o.scale : 0;
  const padY = a.labelBg ? LABEL_PAD_Y * o.scale : 0;
  if (a.labelBg && a.text) {
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2;
    const h = lines.length * px * LINE_HEIGHT + padY * 2;
    ctx.fillStyle = a.color;
    ctx.beginPath();
    ctx.roundRect(a.x, a.y, w, h, Math.min(h / 2, 12 * o.scale));
    ctx.fill();
    ctx.fillStyle = isLightColor(a.color) ? o.theme.ink : o.theme.light;
  } else {
    ctx.fillStyle = a.color;
  }
  lines.forEach((line, i) => ctx.fillText(line, a.x + padX, a.y + padY + i * px * LINE_HEIGHT));
}

function step(ctx: Ctx, a: Extract<Annotation, { kind: 'step' }>, o: RenderOptions) {
  const r = STEP_RADIUS * o.scale;
  const ring = 2 * o.scale;
  ctx.fillStyle = o.theme.light;
  ctx.beginPath();
  ctx.arc(a.x, a.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = a.color;
  ctx.beginPath();
  ctx.arc(a.x, a.y, r - ring, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isLightColor(a.color) ? o.theme.ink : o.theme.light;
  ctx.font = `700 ${13 * o.scale}px 'Geist', system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(a.n), a.x, a.y + o.scale * 0.5);
}
