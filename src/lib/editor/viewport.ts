/**
 * Viewport maths for the editor canvas. The page is `content` CSS px; the view maps it to the screen:
 *   screen = page × zoom + (x, y)
 * Everything here is pure so it can be unit tested.
 */
export interface View {
  zoom: number;
  x: number;
  y: number;
}
export interface Size {
  w: number;
  h: number;
}
export interface Point {
  x: number;
  y: number;
}

export const ZOOM_MIN = 0.1;
export const ZOOM_MAX = 4;
export const ZOOM_STEPS = [0.1, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.5, 2, 3, 4] as const;
/** Space above the image (Spec §3: 28 px top margin). */
export const TOP_MARGIN = 28;
const SIDE_MARGIN = 28;
const BOTTOM_MARGIN = 28;
/** Part of the image that must stay on screen when panning. */
const KEEP_VISIBLE = 80;

export const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));

/** Next zoom step above (dir = 1) or below (dir = -1) the current zoom. */
export function stepZoom(zoom: number, dir: 1 | -1): number {
  const eps = 1e-6;
  if (dir > 0) return ZOOM_STEPS.find((s) => s > zoom + eps) ?? ZOOM_MAX;
  return [...ZOOM_STEPS].reverse().find((s) => s < zoom - eps) ?? ZOOM_MIN;
}

/** "Fit width": the page fills the canvas width but is never enlarged past 100%. */
export function fitWidthZoom(container: Size, content: Size): number {
  if (content.w <= 0) return 1;
  return clampZoom(Math.min(1, (container.w - SIDE_MARGIN * 2) / content.w));
}

/** Keep the page point under `anchor` (a screen point) fixed while the zoom changes. */
export function zoomAt(view: View, zoom: number, anchor: Point): View {
  const z = clampZoom(zoom);
  const px = (anchor.x - view.x) / view.zoom;
  const py = (anchor.y - view.y) / view.zoom;
  return { zoom: z, x: anchor.x - px * z, y: anchor.y - py * z };
}

/** Keep the image reachable: centred when it is narrower than the canvas, never lost off-screen. */
export function clampView(view: View, container: Size, content: Size): View {
  const w = content.w * view.zoom;
  const h = content.h * view.zoom;
  const x =
    w + SIDE_MARGIN * 2 <= container.w
      ? (container.w - w) / 2
      : Math.min(SIDE_MARGIN, Math.max(container.w - w - SIDE_MARGIN, view.x));
  const minY = Math.min(TOP_MARGIN, KEEP_VISIBLE - h);
  const maxY = Math.max(TOP_MARGIN, container.h - KEEP_VISIBLE);
  const lowest =
    h + TOP_MARGIN + BOTTOM_MARGIN <= container.h ? TOP_MARGIN : container.h - h - BOTTOM_MARGIN;
  const y = Math.min(maxY, Math.max(Math.min(minY, lowest), view.y));
  return { zoom: view.zoom, x, y };
}

export function initialView(container: Size, content: Size): View {
  const zoom = fitWidthZoom(container, content);
  return clampView({ zoom, x: 0, y: TOP_MARGIN }, container, content);
}

/** Page rows (CSS px) currently on screen, clipped to the page. */
export function visibleRange(view: View, containerH: number, contentH: number): [number, number] {
  const top = Math.max(0, -view.y / view.zoom);
  const bottom = Math.min(contentH, (containerH - view.y) / view.zoom);
  return [top, Math.max(top, bottom)];
}

export interface TileSpan {
  y: number;
  h: number;
}

/** Indices of the tiles that overlap [y0, y1] (image px), widened by `margin` on both sides. */
export function tilesInRange(
  tiles: readonly TileSpan[],
  y0: number,
  y1: number,
  margin = 0,
): number[] {
  const out: number[] = [];
  tiles.forEach((t, i) => {
    if (t.y + t.h > y0 - margin && t.y < y1 + margin) out.push(i);
  });
  return out;
}

/** Viewport box inside the minimap, as fractions (0–1) of its height. */
export function minimapBox(
  view: View,
  containerH: number,
  contentH: number,
): { top: number; height: number } {
  if (contentH <= 0) return { top: 0, height: 1 };
  const [a, b] = visibleRange(view, containerH, contentH);
  return { top: a / contentH, height: Math.max((b - a) / contentH, 0.01) };
}

/** Where a click at `fraction` (0–1) down the minimap should put the middle of the viewport. */
export function minimapToViewY(
  fraction: number,
  view: View,
  containerH: number,
  contentH: number,
): number {
  const centre = Math.min(1, Math.max(0, fraction)) * contentH;
  return containerH / 2 - centre * view.zoom;
}

export const showMinimap = (content: Size, containerH: number, zoom: number) =>
  content.h * zoom > containerH * 2;
