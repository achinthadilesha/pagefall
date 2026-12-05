import { sendMessage } from '../../messaging';
import type { DonePayload, FrameInfo } from '../../messaging';
import { base64ToBytes } from '../png';
import { createOverlay, showToast } from './overlay';
import type { Overlay } from './overlay';
import { selectRegion } from './region';
import { runFullPage } from './fullpage';
import { afterPaint } from './wait';

/** Stops the running full-page capture, when the progress window asks for it. */
let cancelRunning: ((sessionId: string) => void) | null = null;
export const requestCancel = (sessionId: string) => cancelRunning?.(sessionId);

export async function handlePageStart(
  mode: 'full' | 'region',
  sessionId: string,
  progressWindow = false,
): Promise<void> {
  const overlay = createOverlay();
  try {
    if (mode === 'region') await runRegion(sessionId, overlay);
    else {
      await runFullPage(
        sessionId,
        overlay,
        (i) => grabFrame(sessionId, i),
        progressWindow,
        (register) => {
          cancelRunning = register;
        },
      );
    }
  } catch (e) {
    await sendMessage({
      type: 'CAPTURE_CANCEL',
      sessionId,
      error: e instanceof Error ? e.message : "Pagefall couldn't capture this page.",
    });
  } finally {
    cancelRunning = null;
    overlay.destroy();
  }
}

/** Ask the service worker for one frame. The overlay must already be hidden. */
export async function grabFrame(sessionId: string, index: number): Promise<FrameInfo> {
  const res = await sendMessage({ type: 'CAPTURE_FRAME', sessionId, index });
  if (!res.ok) throw new Error(res.error);
  return res.frame;
}

async function runRegion(sessionId: string, overlay: Overlay): Promise<void> {
  const choice = await selectRegion(overlay);
  if (!choice) {
    await sendMessage({ type: 'CAPTURE_CANCEL', sessionId });
    return;
  }

  // The overlay must not be in the picture: hide it, let the page repaint, then grab.
  overlay.hide();
  await afterPaint(60);
  const frame = await grabFrame(sessionId, 0);
  const viewportWidth = window.innerWidth;

  if (choice.action === 'copy') {
    const copied = await copyRegion(sessionId, frame, viewportWidth, choice.rect);
    if (copied) {
      await showToast(overlay, 'Copied to clipboard');
      // Done with the frame: this also frees the tab for the next capture.
      await sendMessage({ type: 'CAPTURE_CANCEL', sessionId }).catch(() => undefined);
      return;
    }
  }
  await sendMessage({
    type: 'CAPTURE_DONE',
    sessionId,
    payload: {
      mode: 'region',
      viewportWidth,
      crop: choice.rect,
      frames: [frame],
      truncated: false,
    } satisfies DonePayload,
  });
}

/** Copy the cropped frame to the clipboard. Returns false when the page doesn't allow it. */
async function copyRegion(
  sessionId: string,
  frame: FrameInfo,
  viewportWidth: number,
  crop: DonePayload['crop'] & object,
): Promise<boolean> {
  try {
    const res = await sendMessage({ type: 'REGION_COPY', sessionId, frame, viewportWidth, crop });
    if (!res.ok) return false;
    const blob = new Blob([base64ToBytes(res.base64) as BlobPart], { type: 'image/png' });
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}
