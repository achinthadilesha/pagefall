import { clampTextSize, HIGHLIGHTER_STROKES, STROKES } from './annotations';
import type { Styles } from './annotations';
import type { Theme } from './render';
import type { BlurStyle } from './types';

/** Annotation colours, in the order the side panel shows them. Values come from tokens.css. */
export const SWATCHES = [
  { name: 'Red', token: '--pf-ann-red' },
  { name: 'Amber', token: '--pf-ann-amber' },
  { name: 'Cobalt', token: '--pf-ann-cobalt' },
  { name: 'Green', token: '--pf-ann-green' },
  { name: 'Ink', token: '--pf-ann-ink' },
  { name: 'White', token: '--pf-ann-white' },
] as const;

/** A design token's current value (tokens are defined on :root; the colour scheme picks the values). */
export function readToken(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export const readSwatches = () =>
  SWATCHES.map((s) => ({ name: s.name, value: readToken(s.token) }));

export const readTheme = (): Theme => ({
  light: readToken('--pf-ann-white'),
  ink: readToken('--pf-ann-ink'),
});

export function defaultStyles(): Styles {
  const red = readToken('--pf-ann-red');
  return {
    arrow: { color: red, stroke: STROKES.medium },
    rect: { color: red, stroke: STROKES.medium },
    ellipse: { color: red, stroke: STROKES.medium },
    pen: { color: red, stroke: STROKES.medium },
    highlighter: { color: readToken('--pf-ann-amber'), stroke: HIGHLIGHTER_STROKES.medium },
    text: { color: red, size: 16, labelBg: false },
    step: { color: red },
    blur: { style: 'blur', strength: 60 },
  };
}

const KEY = 'pagefall.toolStyles';
const BLUR_STYLES: readonly BlurStyle[] = ['blur', 'pixelate', 'redact'];
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Merge saved styles over the defaults, ignoring anything that isn't valid. */
export function normalizeStyles(raw: unknown, base: Styles): Styles {
  if (!isObj(raw)) return base;
  const out: Styles = structuredClone(base);
  const color = (v: unknown, fb: string) =>
    typeof v === 'string' && v.length > 0 && v.length < 40 ? v : fb;
  for (const k of ['arrow', 'rect', 'ellipse', 'pen'] as const) {
    const r = raw[k];
    if (!isObj(r)) continue;
    out[k].color = color(r.color, base[k].color);
    if (Object.values(STROKES).includes(r.stroke as 2)) out[k].stroke = r.stroke as number;
  }
  const h = raw.highlighter;
  if (isObj(h)) {
    out.highlighter.color = color(h.color, base.highlighter.color);
    if (Object.values(HIGHLIGHTER_STROKES).includes(h.stroke as 12))
      out.highlighter.stroke = h.stroke as number;
  }
  const t = raw.text;
  if (isObj(t)) {
    out.text.color = color(t.color, base.text.color);
    if (typeof t.size === 'number') out.text.size = clampTextSize(t.size);
    if (typeof t.labelBg === 'boolean') out.text.labelBg = t.labelBg;
  }
  if (isObj(raw.step)) out.step.color = color(raw.step.color, base.step.color);
  const b = raw.blur;
  if (isObj(b)) {
    if (BLUR_STYLES.includes(b.style as BlurStyle)) out.blur.style = b.style as BlurStyle;
    if (typeof b.strength === 'number' && b.strength >= 0 && b.strength <= 100)
      out.blur.strength = Math.round(b.strength);
  }
  return out;
}

export function loadStyles(): Styles {
  const base = defaultStyles();
  try {
    const text = localStorage.getItem(KEY);
    return text ? normalizeStyles(JSON.parse(text), base) : base;
  } catch {
    return base;
  }
}

export function saveStyles(styles: Styles): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(styles));
  } catch {
    /* storage full or blocked: styles just won't be remembered */
  }
}
