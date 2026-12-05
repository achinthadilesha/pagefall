export interface Candidate {
  /** Visible size of the scrollable box, CSS px. */
  width: number;
  height: number;
  /** scrollHeight − clientHeight */
  scrollRange: number;
}

const MIN_RANGE = 50;
const MIN_VIEWPORT_SHARE = 0.3;

/**
 * Pick the scrollable box worth capturing when the document itself doesn't scroll (app shells with an
 * inner scrolling <main>). The largest visible box wins; tiny scrollers (code blocks, dropdowns) are ignored.
 * Returns the index into `candidates`, or -1 to fall back to the document.
 */
export function pickScrollCandidate(
  candidates: readonly Candidate[],
  viewport: { width: number; height: number },
): number {
  let best = -1;
  let bestArea = viewport.width * viewport.height * MIN_VIEWPORT_SHARE;
  candidates.forEach((c, i) => {
    const area = c.width * c.height;
    if (c.scrollRange >= MIN_RANGE && area >= bestArea) {
      best = i;
      bestArea = area;
    }
  });
  return best;
}

/** What the capture loop scrolls. Hides the difference between the document and an inner element. */
export interface Scroller {
  readonly kind: 'document' | 'element';
  scrollTop: number;
  readonly clientHeight: number;
  readonly scrollHeight: number;
  /** Width of the page content in CSS px. */
  readonly clientWidth: number;
  /** Area of the viewport that belongs to the capture (CSS px), or null for the whole viewport. */
  crop(): { left: number; top: number; width: number; height: number } | null;
  /** The element that scrolls (for style changes). */
  readonly element: HTMLElement;
}

function documentScroller(): Scroller {
  const el = (document.scrollingElement ?? document.documentElement) as HTMLElement;
  return {
    kind: 'document',
    get scrollTop() {
      return el.scrollTop;
    },
    set scrollTop(v: number) {
      el.scrollTop = v;
    },
    get clientHeight() {
      return window.innerHeight;
    },
    get scrollHeight() {
      return el.scrollHeight;
    },
    get clientWidth() {
      return window.innerWidth;
    },
    crop: () => null,
    element: el,
  };
}

function elementScroller(el: HTMLElement): Scroller {
  return {
    kind: 'element',
    get scrollTop() {
      return el.scrollTop;
    },
    set scrollTop(v: number) {
      el.scrollTop = v;
    },
    get clientHeight() {
      return el.clientHeight;
    },
    get scrollHeight() {
      return el.scrollHeight;
    },
    get clientWidth() {
      return el.clientWidth;
    },
    crop() {
      const r = el.getBoundingClientRect();
      const left = Math.max(0, r.left + el.clientLeft);
      const top = Math.max(0, r.top + el.clientTop);
      return {
        left,
        top,
        width: Math.min(el.clientWidth, window.innerWidth - left),
        height: Math.min(el.clientHeight, window.innerHeight - top),
      };
    },
    element: el,
  };
}

const MAX_SCANNED = 20_000;

export function findScroller(): Scroller {
  const docEl = document.scrollingElement ?? document.documentElement;
  // The page scrolls normally: capture the document.
  if (docEl.scrollHeight > window.innerHeight + 1) return documentScroller();

  const els: HTMLElement[] = [];
  const candidates: Candidate[] = [];
  const all = document.body ? document.body.querySelectorAll<HTMLElement>('*') : [];
  const limit = Math.min(all.length, MAX_SCANNED);
  for (let i = 0; i < limit; i++) {
    const el = all[i]!;
    if (el.scrollHeight <= el.clientHeight + 1) continue;
    const overflowY = getComputedStyle(el).overflowY;
    if (overflowY !== 'auto' && overflowY !== 'scroll' && overflowY !== 'overlay') continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    els.push(el);
    candidates.push({
      width: Math.max(0, Math.min(r.right, window.innerWidth) - Math.max(r.left, 0)),
      height: Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0)),
      scrollRange: el.scrollHeight - el.clientHeight,
    });
  }
  const pick = pickScrollCandidate(candidates, {
    width: window.innerWidth,
    height: window.innerHeight,
  });
  return pick < 0 ? documentScroller() : elementScroller(els[pick]!);
}
