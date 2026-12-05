import { MIN_CAPTURE_INTERVAL_MS } from '../../constants';
import { sendMessage } from '../../messaging';
import type { Crop, DonePayload, FrameInfo, ProgressPayload } from '../../messaging';
import { maxCaptureHeight, nextScrollTop, planFrames } from '../plan';
import { PageGuard } from './guard';
import type { Overlay } from './overlay';
import { createPill } from './pill';
import { findScroller } from './scroll';
import { findPinned, hidePinned } from './sticky';
import { afterPaint, sleep } from './wait';

const SETTLE_MS = 150;
const IMAGE_WAIT_MS = 1500;

/** Hide scrollbars and smooth scrolling for the duration of the capture. */
const CAPTURE_CSS = `
  * { scroll-behavior: auto !important; scrollbar-width: none !important; }
  *::-webkit-scrollbar { display: none !important; }
`;

/** Wait for images that are in view to finish loading (lazy images load once scrolled into view). */
async function waitForVisibleImages(): Promise<void> {
  const pending = Array.from(document.images).filter((img) => {
    if (img.complete) return false;
    const r = img.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
  });
  if (pending.length === 0) return;
  const loaded = Promise.all(
    pending.map(
      (img) =>
        new Promise<void>((resolve) => {
          img.addEventListener('load', () => resolve(), { once: true });
          img.addEventListener('error', () => resolve(), { once: true });
        }),
    ),
  );
  await Promise.race([loaded, sleep(IMAGE_WAIT_MS)]);
}

interface ProgressState {
  done: number;
  total: number;
  /** The scrolling area in CSS px. */
  width: number;
  height: number;
  viewportHeight: number;
  note: string;
  frame?: FrameInfo;
  viewportWidth: number;
  crop: Crop | null;
}

/** Where progress goes: the separate progress window, or the pill on the page if that couldn't open. */
interface ProgressUi {
  update(s: ProgressState): void;
  cancelling(): void;
}

function windowUi(sessionId: string): ProgressUi {
  const send = (p: Omit<ProgressPayload, 'sessionId'>) =>
    void sendMessage({ type: 'CAPTURE_PROGRESS', sessionId, ...p }).catch(() => undefined);
  return {
    update: (s) =>
      send({
        phase: 'scanning',
        done: s.done,
        total: s.total,
        pageWidth: s.width,
        pageHeight: s.height,
        viewportHeight: s.viewportHeight,
        frame: s.frame,
        viewportWidth: s.viewportWidth,
        crop: s.crop,
      }),
    cancelling: () => undefined,
  };
}

function pillUi(overlay: Overlay): ProgressUi {
  const pill = createPill(overlay);
  return {
    update: (s) =>
      pill.update({ done: s.done, total: s.total, width: s.width, height: s.height, note: s.note }),
    cancelling: () => pill.setTitle('Cancelling'),
  };
}

/**
 * Scroll the page top to bottom, grabbing a frame at each stop. Every change made to the page is undone
 * in `finally` — on success, on Esc, and on error. `grab` asks the service worker for one frame.
 */
export async function runFullPage(
  sessionId: string,
  overlay: Overlay,
  grab: (index: number) => Promise<FrameInfo>,
  progressWindow = false,
  registerCancel: (cancel: (sessionId: string) => void) => void = () => undefined,
): Promise<void> {
  const guard = new PageGuard();
  let cancelled = false;
  const ui = progressWindow ? windowUi(sessionId) : pillUi(overlay);
  const stop = () => {
    cancelled = true;
    ui.cancelling();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    stop();
  };
  registerCancel((id) => {
    if (id === sessionId) stop();
  });
  window.addEventListener('keydown', onKey, true);

  const frames: FrameInfo[] = [];
  let crop: DonePayload['crop'] = null;
  let truncated = false;
  let viewportWidth = window.innerWidth;
  try {
    // Lazy images should load as we scroll, not be skipped.
    for (const img of document.querySelectorAll<HTMLImageElement>('img[loading="lazy"]')) {
      img.loading = 'eager';
      guard.add(() => {
        img.loading = 'lazy';
      });
    }
    guard.addStyleSheet(CAPTURE_CSS);

    const scroller = findScroller();
    const origin = scroller.scrollTop;
    guard.add(() => {
      scroller.scrollTop = origin;
    });
    scroller.scrollTop = 0;
    await afterPaint(SETTLE_MS);

    const pinned = findPinned();
    const scale = window.devicePixelRatio || 1;
    const maxHeightPx = maxCaptureHeight(Math.round(scroller.clientWidth * scale));
    const opts = { scale, maxHeightPx };
    viewportWidth = window.innerWidth;
    crop = scroller.crop();

    let top = 0;
    let total = planFrames(scroller.scrollHeight, scroller.clientHeight, opts).tops.length;
    const progress = (done: number, note: string, frame?: FrameInfo) =>
      ui.update({
        done,
        total,
        width: scroller.clientWidth,
        height: scroller.scrollHeight,
        viewportHeight: scroller.clientHeight,
        note,
        frame,
        viewportWidth,
        crop,
      });
    progress(0, pinned.length ? 'Hiding sticky headers' : 'Scrolling');

    for (let index = 0; ; index++) {
      scroller.scrollTop = top;
      await afterPaint(SETTLE_MS);
      await waitForVisibleImages();
      if (cancelled) break;
      const actualTop = scroller.scrollTop;

      // Pinned elements stay in the first frame only, so a header shows once, at the top.
      if (index === 1) hidePinned(guard, pinned);

      overlay.hide();
      await afterPaint(MIN_CAPTURE_INTERVAL_MS > 0 ? 30 : 0);
      let frame: FrameInfo;
      try {
        frame = await grab(index);
      } finally {
        overlay.show();
      }
      const kept = { ...frame, scrollTop: actualTop };
      frames.push(kept);

      const next = nextScrollTop(top, scroller.clientHeight, scroller.scrollHeight, opts);
      truncated = next.truncated;
      total = Math.max(
        frames.length + (next.top === null ? 0 : 1),
        frames.length +
          planFrames(scroller.scrollHeight, scroller.clientHeight, opts).tops.filter((t) => t > top)
            .length,
      );
      progress(frames.length, pinned.length ? 'Hiding sticky headers' : 'Scrolling', kept);
      if (cancelled || next.top === null) break;
      top = next.top;
    }
  } finally {
    window.removeEventListener('keydown', onKey, true);
    const errors = guard.restore();
    if (errors.length) console.warn('Pagefall: some page changes could not be undone', errors);
  }

  if (cancelled) {
    await sendMessage({ type: 'CAPTURE_CANCEL', sessionId });
    return;
  }
  await sendMessage({
    type: 'CAPTURE_DONE',
    sessionId,
    payload: { mode: 'full', viewportWidth, crop, frames, truncated },
  });
}
