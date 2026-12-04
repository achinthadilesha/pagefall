import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

/** Collect `--name: #rrggbb` declarations inside every block whose selector is exactly `selector`. */
function declarations(selector: string): Record<string, string> {
  const out: Record<string, string> = {};
  const blocks = css.matchAll(/(^|\n)([^{}\n]+)\{([^}]*)\}/g);
  for (const [, , sel, body] of blocks) {
    if (sel!.trim() !== selector) continue;
    for (const m of body!.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)) out[m[1]!] = m[2]!;
  }
  return out;
}

const light = declarations(':root');
const dark = { ...light, ...declarations('.pf-dark') };

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(theme: Record<string, string>, fg: string, bg: string): number {
  const f = theme[fg];
  const b = theme[bg];
  if (!f || !b) throw new Error(`unknown token: ${fg} or ${bg}`);
  const [hi, lo] = [luminance(f), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

// Text pairs the design spec uses. WCAG AA body text needs 4.5:1.
const LIGHT_PAIRS: Array<[string, string]> = [
  ['pf-ink', 'pf-surface'],
  ['pf-ink-2', 'pf-surface'],
  ['pf-muted', 'pf-surface'],
  ['pf-muted', 'pf-fill'],
  ['pf-muted', 'pf-ground'],
  ['pf-surface', 'pf-cobalt'],
  ['pf-surface', 'pf-cobalt-hover'],
  ['pf-cobalt', 'pf-surface'],
  ['pf-cobalt-hover', 'pf-cobalt-tint'],
  ['pf-overlay-text', 'pf-ink'],
  ['pf-overlay-muted', 'pf-ink'],
];
const DARK_PAIRS: Array<[string, string]> = [
  ['pf-text', 'pf-bg'],
  ['pf-text', 'pf-chrome'],
  ['pf-text-2', 'pf-chrome'],
  ['pf-muted', 'pf-bg'],
  ['pf-muted', 'pf-chrome'],
  ['pf-muted', 'pf-panel'],
  ['pf-cobalt-soft', 'pf-bg'],
  ['pf-cobalt-soft', 'pf-chrome'],
  ['pf-text', 'pf-selected-cobalt'],
  ['pf-surface', 'pf-cobalt'],
];

describe('design tokens meet WCAG AA (4.5:1) for text', () => {
  it.each(LIGHT_PAIRS)('light: %s on %s', (fg, bg) => {
    expect(contrast(light, fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it.each(DARK_PAIRS)('dark: %s on %s', (fg, bg) => {
    expect(contrast(dark, fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
});
