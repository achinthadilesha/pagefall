import { browser } from 'wxt/browser';
import type { Browser } from 'wxt/browser';
import { HISTORY_MAX_BYTES, HISTORY_MAX_ITEMS, MIN_CAPTURE_INTERVAL_MS } from '../constants';
import { isMessage, sendMessage, sendToTab } from '../messaging';
import type { DonePayload, FrameInfo, Message, ProgressPayload, ProgressPhase } from '../messaging';
import {
  deleteFrames,
  enforceLimits,
  getFrame,
  putFrame,
  updateCapture,
} from '../storage/captures';
import type { CaptureMeta } from '../storage/captures';
import { loadSettings } from '../storage/settings';
import type { CaptureMode } from '../storage/settings';
import { bytesToBase64, decodeDataUrl, readPngSize } from './png';
import { layoutFrames, maxCaptureHeight } from './plan';
import type { FrameGeometry } from './plan';
import { classifyUrl } from './restricted';

type Tab = Browser.tabs.Tab;

export interface StartRequest {
  mode: CaptureMode;
  tabId: number;
  windowId?: number;
}

export const MESSAGES = {
  restricted: "Chrome doesn't allow capturing this page.",
  fileAccess: "Allow access to file URLs in Pagefall's extension settings to capture this page.",
  notActive: 'Switch back to the tab you were capturing and try again.',
  failed: "Pagefall couldn't capture this page.",
} as const;

/** Show a short message on the toolbar icon (no popup is open when a shortcut is used). */
export async function flag(tabId: number | undefined, title: string): Promise<void> {
  const target = tabId === undefined ? {} : { tabId };
  await browser.action.setBadgeText({ text: '!', ...target });
  // The badge API takes a colour value, not a CSS variable: this is --pf-cobalt in tokens.css.
  await browser.action.setBadgeBackgroundColor({ color: '#2B4EFF', ...target });
  await browser.action.setTitle({ title, ...target });
  setTimeout(() => {
    void browser.action.setBadgeText({ text: '', ...target });
    void browser.action.setTitle({ title: 'Pagefall', ...target });
  }, 6000);
}

// ---- Offscreen document ----

let offscreenCreating: Promise<void> | undefined;

/** A check mark and a tooltip on the toolbar icon, for a few seconds. */
async function confirmSaved(tabId: number | undefined, title: string): Promise<void> {
  const target = tabId === undefined ? {} : { tabId };
  await browser.action.setBadgeText({ text: '✓', ...target });
  // --pf-ann-green in tokens.css (see the note on the badge above).
  await browser.action.setBadgeBackgroundColor({ color: '#12B76A', ...target });
  await browser.action.setTitle({ title, ...target });
  setTimeout(() => {
    void browser.action.setBadgeText({ text: '', ...target });
    void browser.action.setTitle({ title: 'Pagefall', ...target });
  }, 6000);
}

// ---- The progress window (full-page capture) ----

const PROGRESS_WIDTH = 420;
const PROGRESS_HEIGHT = 680;

/** Tell the progress window what is happening. Nothing is listening for other capture modes, which is fine. */
export function report(
  sessionId: string,
  phase: ProgressPhase,
  extra: Partial<ProgressPayload> = {},
): Promise<void> {
  return sendMessage({ type: 'CAPTURE_PROGRESS', sessionId, phase, ...extra }).then(
    () => undefined,
    () => undefined,
  );
}

/**
 * Open a small window beside the page that shows the capture's progress, and wait until it is ready to
 * listen. Returns false when it couldn't open, and the page then shows its own small pill instead.
 */
async function openProgressWindow(tab: Tab, sessionId: string): Promise<boolean> {
  let onReady: ((m: unknown) => boolean) | undefined;
  try {
    const ready = new Promise<void>((resolve) => {
      onReady = (m) => {
        if (isMessage(m) && m.type === 'PROGRESS_READY' && m.sessionId === sessionId) resolve();
        return false;
      };
      browser.runtime.onMessage.addListener(onReady);
      setTimeout(resolve, 2500);
    });
    // Park it near the top-right of the page's window; it stays out of the way and never touches the capture.
    let left: number | undefined;
    let top: number | undefined;
    try {
      const host = await browser.windows.get(tab.windowId);
      if (host.left !== undefined && host.width !== undefined)
        left = Math.max(0, host.left + host.width - PROGRESS_WIDTH - 24);
      if (host.top !== undefined) top = Math.max(0, host.top + 48);
    } catch {
      /* let Chrome pick */
    }
    const url = browser.runtime.getURL(`/progress.html?s=${sessionId}&tab=${tab.id}` as never);
    const size = { url, type: 'popup' as const, width: PROGRESS_WIDTH, height: PROGRESS_HEIGHT };
    try {
      await browser.windows.create({ ...size, left, top, focused: true });
    } catch {
      // The spot we picked can be off the visible screen (multi-monitor, odd scaling): let Chrome choose.
      await browser.windows.create({ ...size, focused: true });
    }
    await ready;
    return true;
  } catch (e) {
    console.warn('Pagefall: could not open the progress window', e);
    return false;
  } finally {
    if (onReady) browser.runtime.onMessage.removeListener(onReady);
  }
}

/** Make sure the offscreen document exists. Checked on every call: Chrome can close it while we stay alive. */
export async function ensureOffscreen(): Promise<void> {
  const existing = await browser.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
  if (existing.length > 0) return;
  offscreenCreating ??= browser.offscreen
    .createDocument({
      url: '/offscreen.html',
      reasons: ['BLOBS'],
      justification:
        'Stitch captured frames into tiles, encode exports and create blob URLs for downloads.',
    })
    .finally(() => {
      offscreenCreating = undefined;
    });
  await offscreenCreating;
}

// ---- Starting a capture ----

/** One capture at a time per tab. A lock older than this is treated as left over from a crash. */
const LOCK_MAX_MS = 10 * 60_000;
const running = new Map<number, { sessionId: string; at: number }>();

function release(tabId: number | undefined, sessionId: string) {
  if (tabId !== undefined && running.get(tabId)?.sessionId === sessionId) running.delete(tabId);
}

export async function startCapture(req: StartRequest): Promise<{ ok: boolean; reason?: string }> {
  let tab: Tab;
  try {
    tab = await browser.tabs.get(req.tabId);
  } catch {
    return { ok: false, reason: 'no-tab' };
  }
  const verdict = classifyUrl(tab.url);
  if (verdict.kind === 'restricted') {
    await flag(tab.id, MESSAGES.restricted);
    return { ok: false, reason: 'restricted' };
  }
  if (verdict.kind === 'file' && !(await browser.extension.isAllowedFileSchemeAccess())) {
    await flag(tab.id, MESSAGES.fileAccess);
    return { ok: false, reason: 'file-access' };
  }

  const busy = running.get(req.tabId);
  if (busy && Date.now() - busy.at < LOCK_MAX_MS) return { ok: false, reason: 'busy' };
  const sessionId = crypto.randomUUID();
  running.set(req.tabId, { sessionId, at: Date.now() });
  let progressWindow = false;
  try {
    if (req.mode === 'full') progressWindow = await openProgressWindow(tab, sessionId);
    if (req.mode === 'visible') {
      await captureVisible(tab, sessionId);
    } else {
      await browser.scripting.executeScript({
        target: { tabId: req.tabId },
        files: ['/content-scripts/capture.js'],
      });
      await sendToTab(req.tabId, {
        type: 'PAGE_START',
        mode: req.mode,
        sessionId,
        progressWindow,
      });
    }
    return { ok: true };
  } catch (e) {
    release(req.tabId, sessionId);
    await deleteFrames(sessionId);
    if (progressWindow) await report(sessionId, 'error', { error: MESSAGES.failed });
    await flag(tab.id, MESSAGES.failed);
    return { ok: false, reason: e instanceof Error ? e.message : 'failed' };
  } finally {
    // The page-driven modes carry on after this returns; they release in handleDone / handleCancel.
    if (req.mode === 'visible') release(req.tabId, sessionId);
  }
}

async function captureVisible(tab: Tab, sessionId: string): Promise<void> {
  const [injected] = await browser.scripting.executeScript({
    target: { tabId: tab.id! },
    func: () => ({ w: window.innerWidth }),
  });
  const result = injected?.result;
  const frame = await captureFrame(tab, sessionId, 0);
  await finishCapture(tab, sessionId, {
    mode: 'visible',
    viewportWidth: result?.w ?? frame.width,
    crop: null,
    frames: [{ ...frame, scrollTop: 0 }],
    truncated: false,
  });
}

// ---- Frames ----

let lastCaptureAt = 0;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Grab the visible area of `tab` and keep it in IndexedDB. Chrome allows two captures per second. */
export async function captureFrame(tab: Tab, sessionId: string, index: number): Promise<FrameInfo> {
  const fresh = await browser.tabs.get(tab.id!);
  if (!fresh.active) throw new Error(MESSAGES.notActive);

  const since = Date.now() - lastCaptureAt;
  if (since < MIN_CAPTURE_INTERVAL_MS) await wait(MIN_CAPTURE_INTERVAL_MS - since);

  // Chrome occasionally fails a capture right after a tab is shown ("image readback failed"), and rejects
  // calls over its rate limit. Both clear up by themselves, so try once more after a pause.
  const grab = async () => {
    lastCaptureAt = Date.now();
    return browser.tabs.captureVisibleTab(fresh.windowId, { format: 'png' });
  };
  let dataUrl: string;
  try {
    dataUrl = await grab();
  } catch (e) {
    if (String(e).includes('permission')) throw e;
    await wait(String(e).includes('MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND') ? 1000 : 400);
    dataUrl = await grab();
  }
  const bytes = decodeDataUrl(dataUrl);
  const { width, height } = readPngSize(bytes);
  const key = `${sessionId}:${index}`;
  await putFrame(key, new Blob([bytes as BlobPart], { type: 'image/png' }));
  return { key, width, height, scrollTop: 0 };
}

export async function handleFrame(
  m: Extract<Message, { type: 'CAPTURE_FRAME' }>,
  sender: Browser.runtime.MessageSender,
) {
  const tabId = sender.tab?.id;
  if (tabId === undefined) throw new Error('No tab');
  return {
    ok: true as const,
    frame: await captureFrame(await browser.tabs.get(tabId), m.sessionId, m.index),
  };
}

/** Crop a stored frame to a PNG, for the region overlay's Copy button. */
export async function handleRegionCopy(m: Extract<Message, { type: 'REGION_COPY' }>) {
  const blob = await getFrame(m.frame.key);
  if (!blob) throw new Error('Frame missing');
  const scale = m.frame.width / m.viewportWidth;
  const g = cropGeometry(m.frame, scale, m.crop);
  const bmp = await createImageBitmap(blob, g.srcX, g.srcY, g.srcW, g.srcH);
  const canvas = new OffscreenCanvas(g.srcW, g.srcH);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0);
  bmp.close();
  const png = await canvas.convertToBlob({ type: 'image/png' });
  // The frame stays until the page confirms the copy: if clipboard access fails it is used for the editor instead.
  return { ok: true as const, base64: bytesToBase64(new Uint8Array(await png.arrayBuffer())) };
}

// ---- Finishing ----

function cropGeometry(frame: FrameInfo, scale: number, crop: DonePayload['crop']) {
  if (!crop) return { srcX: 0, srcY: 0, srcW: frame.width, srcH: frame.height };
  const srcX = Math.max(0, Math.min(frame.width - 1, Math.round(crop.left * scale)));
  const srcY = Math.max(0, Math.min(frame.height - 1, Math.round(crop.top * scale)));
  return {
    srcX,
    srcY,
    srcW: Math.max(1, Math.min(frame.width - srcX, Math.round(crop.width * scale))),
    srcH: Math.max(1, Math.min(frame.height - srcY, Math.round(crop.height * scale))),
  };
}

/** Stitch the frames into a stored capture and show it. Returns the new capture's id. */
export async function finishCapture(
  tab: Tab,
  sessionId: string,
  payload: DonePayload,
): Promise<string> {
  try {
    const geoms: FrameGeometry[] = payload.frames.map((f) => {
      const scale = f.width / payload.viewportWidth;
      return { scrollTop: f.scrollTop, scale, ...cropGeometry(f, scale, payload.crop) };
    });
    const first = geoms[0];
    if (!first) throw new Error('No frames captured');
    const layout = layoutFrames(geoms, maxCaptureHeight(Math.max(...geoms.map((g) => g.srcW))));

    const url = tab.url ?? '';
    const meta: Omit<CaptureMeta, 'tiles' | 'thumb' | 'bytes'> = {
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      url,
      host: hostOf(url),
      title: tab.title?.trim() || hostOf(url) || 'Untitled',
      mode: payload.mode,
      width: layout.width,
      height: layout.height,
      scale: Math.round(first.scale * 100) / 100,
      truncated: payload.truncated || layout.truncated,
      annotations: [],
      crop: null,
      lastFormat: 'png',
    };

    await report(sessionId, 'building');
    await ensureOffscreen();
    const built = await sendMessage({
      type: 'BUILD_CAPTURE',
      target: 'offscreen',
      captureId: meta.id,
      width: layout.width,
      height: layout.height,
      placements: layout.placements,
      frameKeys: payload.frames.map((f) => f.key),
      meta,
    });
    if (!built.ok) throw new Error('Could not build the capture');

    const settings = await loadSettings();
    await enforceLimits(settings.keepHistory ? HISTORY_MAX_ITEMS : 1, HISTORY_MAX_BYTES, meta.id);
    await deliver(tab, meta.id);
    await report(sessionId, 'done');
    return meta.id;
  } finally {
    await deleteFrames(sessionId);
  }
}

/**
 * Hand the capture to the user: open the editor next to the tab, or — when "Open editor after capture"
 * is off — save it straight to the downloads folder using the remembered export settings.
 */
async function deliver(tab: Tab, captureId: string): Promise<void> {
  const settings = await loadSettings();
  if (settings.openEditor) {
    // Name the window: the progress window may have focus, and "current window" would then be that one.
    await browser.tabs.create({
      url: browser.runtime.getURL(`/editor.html#/capture/${captureId}`),
      windowId: tab.windowId,
      index: tab.index + 1,
      openerTabId: tab.id,
    });
    await browser.windows.update(tab.windowId, { focused: true }).catch(() => undefined);
    return;
  }
  const res = await sendMessage({
    type: 'EXPORT_DIRECT',
    target: 'offscreen',
    captureId,
    settings: {
      format: settings.format,
      jpegQuality: settings.jpegQuality,
      resolution: settings.resolution,
      pdfLayout: settings.pdfLayout,
      includeAnnotations: settings.includeAnnotations,
    },
    filenameTemplate: settings.filenameTemplate,
  });
  if (!res.ok) {
    await flag(tab.id, res.error);
    return;
  }
  try {
    await browser.downloads.download({
      url: res.url,
      filename: res.filename,
      saveAs: false,
      conflictAction: 'uniquify',
    });
    await updateCapture(captureId, { lastFormat: settings.format });
    await confirmSaved(tab.id, `Saved ${res.filename}`);
  } catch {
    await flag(tab.id, "Pagefall couldn't save the file.");
  } finally {
    setTimeout(
      () =>
        void sendMessage({ type: 'REVOKE_URL', target: 'offscreen', url: res.url }).catch(
          () => undefined,
        ),
      120_000,
    );
  }
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export async function handleDone(
  m: Extract<Message, { type: 'CAPTURE_DONE' }>,
  sender: Browser.runtime.MessageSender,
) {
  const tabId = sender.tab?.id;
  if (tabId === undefined) throw new Error('No tab');
  try {
    const captureId = await finishCapture(await browser.tabs.get(tabId), m.sessionId, m.payload);
    return { ok: true, captureId };
  } catch (e) {
    await report(m.sessionId, 'error', { error: e instanceof Error ? e.message : MESSAGES.failed });
    throw e;
  } finally {
    release(tabId, m.sessionId);
  }
}

export async function handleCancel(
  m: Extract<Message, { type: 'CAPTURE_CANCEL' }>,
  sender: Browser.runtime.MessageSender,
) {
  release(sender.tab?.id, m.sessionId);
  await deleteFrames(m.sessionId);
  await report(m.sessionId, m.error ? 'error' : 'cancelled', { error: m.error });
  if (m.error) await flag(sender.tab?.id, m.error);
  return { ok: true };
}
