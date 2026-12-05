import { describe, expect, it } from 'vitest';
import {
  clampView,
  clampZoom,
  fitWidthZoom,
  initialView,
  minimapBox,
  minimapToViewY,
  showMinimap,
  stepZoom,
  tilesInRange,
  visibleRange,
  zoomAt,
  ZOOM_MAX,
  ZOOM_MIN,
  TOP_MARGIN,
} from './viewport';

const container = { w: 1000, h: 700 };

describe('zoom limits and steps', () => {
  it('clamps to 10%–400%', () => {
    expect(clampZoom(0.01)).toBe(ZOOM_MIN);
    expect(clampZoom(40)).toBe(ZOOM_MAX);
    expect(clampZoom(1.3)).toBe(1.3);
  });
  it('steps through the preset zooms from any starting point', () => {
    expect(stepZoom(1, 1)).toBe(1.5);
    expect(stepZoom(1, -1)).toBe(0.75);
    expect(stepZoom(0.9, 1)).toBe(1);
    expect(stepZoom(0.9, -1)).toBe(0.75);
    expect(stepZoom(ZOOM_MAX, 1)).toBe(ZOOM_MAX);
    expect(stepZoom(ZOOM_MIN, -1)).toBe(ZOOM_MIN);
  });
});

describe('fitWidthZoom', () => {
  it('shrinks wide pages to fit and never enlarges small ones', () => {
    expect(fitWidthZoom(container, { w: 1888, h: 5000 })).toBeCloseTo(0.5, 5);
    expect(fitWidthZoom(container, { w: 400, h: 5000 })).toBe(1);
  });
  it('never goes below the minimum', () => {
    expect(fitWidthZoom(container, { w: 100_000, h: 10 })).toBe(ZOOM_MIN);
  });
});

describe('zoomAt', () => {
  it('keeps the page point under the cursor fixed', () => {
    const view = { zoom: 0.5, x: 120, y: 40 };
    const anchor = { x: 430, y: 310 };
    const before = { x: (anchor.x - view.x) / view.zoom, y: (anchor.y - view.y) / view.zoom };
    for (const z of [0.1, 0.75, 1, 2.5, 4]) {
      const next = zoomAt(view, z, anchor);
      expect((anchor.x - next.x) / next.zoom).toBeCloseTo(before.x, 6);
      expect((anchor.y - next.y) / next.zoom).toBeCloseTo(before.y, 6);
    }
  });
  it('clamps the zoom', () => {
    expect(zoomAt({ zoom: 1, x: 0, y: 0 }, 99, { x: 0, y: 0 }).zoom).toBe(ZOOM_MAX);
  });
});

describe('clampView', () => {
  const content = { w: 800, h: 10_000 };
  it('centres a page narrower than the canvas', () => {
    expect(clampView({ zoom: 1, x: 5, y: 28 }, container, content).x).toBe(100);
  });
  it('keeps a wide page reachable on both sides', () => {
    const wide = { w: 3000, h: 4000 };
    expect(clampView({ zoom: 1, x: 500, y: 28 }, container, wide).x).toBe(28);
    expect(clampView({ zoom: 1, x: -9000, y: 28 }, container, wide).x).toBe(1000 - 3000 - 28);
  });
  it('does not scroll above the top margin', () => {
    // Scrolling "above" the page: the image may slide down until only its top 80px-from-the-bottom edge remains.
    expect(clampView({ zoom: 1, x: 100, y: 900 }, container, content).y).toBe(620);
    expect(clampView({ zoom: 1, x: 100, y: 400 }, container, content).y).toBe(400);
    expect(clampView({ zoom: 1, x: 100, y: 28 }, container, content).y).toBe(28);
  });
  it('keeps the bottom of a tall page reachable but not further', () => {
    const y = clampView({ zoom: 1, x: 100, y: -1e9 }, container, content).y;
    expect(y).toBe(80 - 10_000);
  });
  it('pins a short page to the top', () => {
    expect(clampView({ zoom: 1, x: 100, y: 300 }, container, { w: 800, h: 200 }).y).toBe(300);
    expect(clampView({ zoom: 1, x: 100, y: -300 }, container, { w: 800, h: 200 }).y).toBe(-120);
  });
});

describe('initialView', () => {
  it('fits width, capped at 100%, with the top margin', () => {
    const v = initialView(container, { w: 400, h: 3000 });
    expect(v.zoom).toBe(1);
    expect(v.y).toBe(TOP_MARGIN);
    expect(v.x).toBe(300);
  });
});

describe('visibleRange', () => {
  it('maps the screen back to page rows and clips to the page', () => {
    expect(visibleRange({ zoom: 0.5, x: 0, y: -1000 }, 700, 10_000)).toEqual([2000, 3400]);
    expect(visibleRange({ zoom: 1, x: 0, y: 28 }, 700, 300)).toEqual([0, 300]);
  });
});

describe('tilesInRange', () => {
  const tiles = [
    { y: 0, h: 8192 },
    { y: 8192, h: 8192 },
    { y: 16384, h: 4000 },
  ];
  it('returns only the tiles on screen', () => {
    expect(tilesInRange(tiles, 0, 700)).toEqual([0]);
    expect(tilesInRange(tiles, 8000, 8300)).toEqual([0, 1]);
    expect(tilesInRange(tiles, 17000, 18000)).toEqual([2]);
  });
  it('widens by a margin so neighbours are ready before they scroll in', () => {
    expect(tilesInRange(tiles, 5000, 5700, 4000)).toEqual([0, 1]);
  });
});

describe('minimap', () => {
  it('only shows for pages taller than two viewports', () => {
    expect(showMinimap({ w: 1000, h: 1300 }, 700, 1)).toBe(false);
    expect(showMinimap({ w: 1000, h: 1300 }, 700, 2)).toBe(true);
    expect(showMinimap({ w: 1000, h: 30_000 }, 700, 0.5)).toBe(true);
  });
  it('places the viewport box proportionally', () => {
    const box = minimapBox({ zoom: 1, x: 0, y: -1000 }, 500, 5000);
    expect(box.top).toBeCloseTo(0.2, 6);
    expect(box.height).toBeCloseTo(0.1, 6);
  });
  it('clicking centres the viewport on that spot', () => {
    const view = { zoom: 0.5, x: 0, y: 0 };
    const y = minimapToViewY(0.5, view, 700, 10_000);
    const [a, b] = visibleRange({ ...view, y }, 700, 10_000);
    expect((a + b) / 2).toBeCloseTo(5000, 4);
  });
});
