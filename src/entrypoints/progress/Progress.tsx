import { useEffect, useRef, useState } from 'react';
import { browser } from 'wxt/browser';
import { phaseTitle, progressPercent } from '@/lib/capture/progress';
import { readToken } from '@/lib/editor/palette';
import { formatDimensions } from '@/lib/format';
import { isMessage, sendMessage } from '@/lib/messaging';
import type { ProgressPayload } from '@/lib/messaging';
import { getFrame } from '@/lib/storage/captures';
import { Button, Kbd, Logo } from '@/ui';
import styles from './Progress.module.css';
import { Stage } from './stage';

interface View {
  phase: ProgressPayload['phase'] | 'cancelling';
  done: number;
  total: number;
  width: number;
  height: number;
  error: string;
}

const START: View = { phase: 'scanning', done: 0, total: 0, width: 0, height: 0, error: '' };
const CLOSE_AFTER: Record<string, number> = { done: 900, cancelled: 300, error: 8000 };

/**
 * The window that stays open while a full page is captured: a live preview of the page filling in,
 * the frame count and a Cancel button. It opens before the scroll starts and closes itself afterwards.
 */
export function Progress() {
  const params = new URLSearchParams(window.location.search);
  const sessionId = params.get('s') ?? '';
  const tabId = Number(params.get('tab'));
  const canvas = useRef<HTMLCanvasElement>(null);
  const finished = useRef(false);
  const cancelNow = useRef<() => void>(() => undefined);
  const [view, setView] = useState<View>(START);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stage = new Stage(
      el,
      {
        fill: readToken('--pf-fill'),
        line: readToken('--pf-line'),
        surface: readToken('--pf-surface'),
        cobalt: readToken('--pf-cobalt'),
        soft: readToken('--pf-cobalt-soft'),
        onCobalt: readToken('--pf-ann-white'),
      },
      reduce,
    );
    stage.start();

    // Frames arrive in order; draw them in order, one at a time.
    let queue: Promise<void> = Promise.resolve();
    let closeTimer: ReturnType<typeof setTimeout> | undefined;

    const apply = async (m: ProgressPayload) => {
      if (m.pageWidth && m.pageHeight)
        stage.setPage(m.pageWidth, m.pageHeight, m.viewportHeight ?? 0);
      if (m.frame) {
        const blob = await getFrame(m.frame.key);
        if (blob) {
          const bmp = await createImageBitmap(blob);
          stage.addFrame(bmp, m.frame.scrollTop, m.viewportWidth ?? bmp.width, m.crop);
          bmp.close();
        }
        stage.setScan(m.frame.scrollTop + (m.viewportHeight ?? 0));
      }
      stage.setPhase(
        m.phase === 'scanning' || m.phase === 'building' || m.phase === 'done' ? m.phase : 'other',
      );
    };

    const onMessage = (raw: unknown) => {
      if (!isMessage(raw) || raw.type !== 'CAPTURE_PROGRESS' || raw.sessionId !== sessionId)
        return false;
      const m: ProgressPayload = raw;
      setView((v) => ({
        phase: m.phase,
        done: m.done ?? v.done,
        total: m.total ?? v.total,
        width: m.pageWidth ?? v.width,
        height: m.pageHeight ?? v.height,
        error: m.error ?? '',
      }));
      queue = queue.then(() => apply(m)).catch(() => undefined);
      const delay = CLOSE_AFTER[m.phase];
      if (delay !== undefined) {
        finished.current = true;
        clearTimeout(closeTimer);
        // Let the last frames draw, then close.
        closeTimer = setTimeout(() => window.close(), delay);
      }
      return false;
    };
    browser.runtime.onMessage.addListener(onMessage);

    // Ask the page to stop. The page answers by cancelling, which closes this window.
    const cancel = () => {
      if (finished.current) return;
      setView((v) => ({ ...v, phase: 'cancelling' }));
      void browser.tabs
        .sendMessage(tabId, { type: 'PAGE_CANCEL', sessionId })
        .catch(() => undefined);
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => window.close(), 4000);
    };
    cancelNow.current = cancel;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel();
    };
    // Closing the window by hand stops the capture too.
    const onHide = () => {
      if (!finished.current) {
        void browser.tabs
          .sendMessage(tabId, { type: 'PAGE_CANCEL', sessionId })
          .catch(() => undefined);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pagehide', onHide);

    // The service worker waits for this before it starts scrolling, so no early frame is missed.
    void sendMessage({ type: 'PROGRESS_READY', sessionId }).catch(() => undefined);

    return () => {
      browser.runtime.onMessage.removeListener(onMessage);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pagehide', onHide);
      clearTimeout(closeTimer);
      stage.stop();
    };
  }, [sessionId, tabId]);

  const terminal = view.phase === 'done' || view.phase === 'cancelled' || view.phase === 'error';
  const percent = progressPercent(view.phase, view.done, view.total);
  const title = view.phase === 'cancelling' ? 'Cancelling' : phaseTitle(view.phase);
  const detail =
    view.phase === 'error'
      ? view.error || 'Something went wrong.'
      : view.phase === 'building'
        ? 'Joining the frames into one image'
        : view.total > 0
          ? `Frame ${Math.min(view.done + (view.phase === 'scanning' ? 1 : 0), view.total)} of ${view.total}`
          : 'Getting ready';

  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <Logo />
        <span className={styles.name}>Pagefall</span>
      </header>

      <h1 className={styles.title} aria-live="polite">
        {title}
      </h1>
      <p className={styles.meta}>
        {view.width > 0 ? formatDimensions(Math.round(view.width), Math.round(view.height)) : ' '}
      </p>

      <div className={styles.stage} aria-hidden="true">
        <canvas ref={canvas} className={styles.canvas} />
      </div>

      <div
        className={styles.bar}
        role="progressbar"
        aria-label="Capture progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className={styles.fill} style={{ width: `${percent}%` }} />
      </div>
      <div className={styles.stats}>
        <span role="status">{detail}</span>
        <span className="pf-mono">{percent}%</span>
      </div>

      <p className={styles.hint}>{terminal ? ' ' : 'Keep this window open until it finishes.'}</p>
      <div className={styles.actions}>
        {view.phase === 'error' ? (
          <Button variant="secondary" onClick={() => window.close()}>
            Close
          </Button>
        ) : (
          <Button
            variant="secondary"
            disabled={terminal || view.phase === 'cancelling'}
            onClick={() => cancelNow.current()}
          >
            Cancel <Kbd>Esc</Kbd>
          </Button>
        )}
      </div>
    </main>
  );
}
