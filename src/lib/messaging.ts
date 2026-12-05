import type { ExportSettings } from './export/export';
import { browser } from 'wxt/browser';
import type { Browser } from 'wxt/browser';
import type { CaptureMeta } from './storage/captures';
import type { Placement } from './capture/plan';
import type { CaptureMode } from './storage/settings';

/** CSS-pixel rectangle inside the viewport. */
export interface Crop {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface FrameInfo {
  /** IndexedDB key of the stored PNG. */
  key: string;
  /** Bitmap size in device px. */
  width: number;
  height: number;
  /** scrollTop (CSS px) the frame was captured at. */
  scrollTop: number;
}

export interface DonePayload {
  mode: CaptureMode;
  /** window.innerWidth in CSS px — turns bitmap width into a scale. */
  viewportWidth: number;
  /** The part of the viewport that was captured; null = all of it. */
  crop: Crop | null;
  frames: FrameInfo[];
  truncated: boolean;
}

/** What the capture-progress window shows. */
export type ProgressPhase = 'scanning' | 'building' | 'done' | 'cancelled' | 'error';

export interface ProgressPayload {
  sessionId: string;
  phase: ProgressPhase;
  /** Frames captured so far, and the current estimate of the total. */
  done?: number;
  total?: number;
  /** The scrolling area in CSS px. */
  pageWidth?: number;
  pageHeight?: number;
  viewportHeight?: number;
  /** The newest frame (already stored), so the window can draw it into the preview. */
  frame?: FrameInfo;
  /** window.innerWidth and the captured part of the viewport, to place `frame` correctly. */
  viewportWidth?: number;
  crop?: Crop | null;
  error?: string;
}

/** Typed messages between extension contexts. Every message has a matching entry in `Responses`. */
export type Message =
  | { type: 'CAPTURE_START'; mode: CaptureMode; tabId: number; windowId: number }
  | { type: 'PAGE_START'; mode: 'full' | 'region'; sessionId: string; progressWindow?: boolean }
  | { type: 'PAGE_CANCEL'; sessionId: string }
  | ({ type: 'CAPTURE_PROGRESS' } & ProgressPayload)
  | { type: 'PROGRESS_READY'; sessionId: string }
  | { type: 'CAPTURE_FRAME'; sessionId: string; index: number }
  | { type: 'CAPTURE_DONE'; sessionId: string; payload: DonePayload }
  | { type: 'CAPTURE_CANCEL'; sessionId: string; error?: string }
  | { type: 'REGION_COPY'; sessionId: string; frame: FrameInfo; viewportWidth: number; crop: Crop }
  | {
      type: 'BUILD_CAPTURE';
      target: 'offscreen';
      captureId: string;
      width: number;
      height: number;
      placements: Placement[];
      frameKeys: string[];
      /** Everything about the capture except what the build produces (tiles, thumbnail, size). */
      meta: Omit<CaptureMeta, 'tiles' | 'thumb' | 'bytes'>;
    }
  | {
      /** Export a stored capture without opening the editor (the "Open editor after capture" switch is off). */
      type: 'EXPORT_DIRECT';
      target: 'offscreen';
      captureId: string;
      settings: ExportSettings;
      filenameTemplate: string;
    }
  | { type: 'REVOKE_URL'; target: 'offscreen'; url: string };

export interface Responses {
  CAPTURE_START: { ok: boolean; reason?: string };
  PAGE_START: { ok: boolean };
  CAPTURE_FRAME: { ok: true; frame: FrameInfo } | { ok: false; error: string };
  CAPTURE_DONE: { ok: boolean; captureId?: string; error?: string };
  CAPTURE_CANCEL: { ok: boolean };
  PAGE_CANCEL: { ok: boolean };
  CAPTURE_PROGRESS: { ok: boolean };
  PROGRESS_READY: { ok: boolean };
  REGION_COPY: { ok: true; base64: string } | { ok: false; error: string };
  BUILD_CAPTURE: { ok: true; bytes: number };
  EXPORT_DIRECT: { ok: true; url: string; filename: string } | { ok: false; error: string };
  REVOKE_URL: { ok: true };
}

type Of<T extends Message['type']> = Extract<Message, { type: T }>;

export function sendMessage<T extends Message>(message: T): Promise<Responses[T['type']]> {
  return browser.runtime.sendMessage(message) as Promise<Responses[T['type']]>;
}

export function sendToTab<T extends Of<'PAGE_START'> | Of<'PAGE_CANCEL'>>(
  tabId: number,
  message: T,
): Promise<Responses[T['type']]> {
  return browser.tabs.sendMessage(tabId, message) as Promise<Responses[T['type']]>;
}

export function isMessage(value: unknown): value is Message {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { type?: unknown }).type === 'string'
  );
}

type Handler<T extends Message> = (
  message: T,
  sender: Browser.runtime.MessageSender,
) => Promise<Responses[T['type']]>;

/**
 * Register a listener for the messages this context handles. Chrome only keeps the reply channel open when a
 * listener returns `true`, so this wrapper does that and sends the promise's result back. Errors become
 * `{ ok: false, error }` so the sender never hangs.
 */
export function onMessage<T extends Message['type']>(
  types: readonly T[],
  handler: Handler<Of<T>>,
): void {
  browser.runtime.onMessage.addListener((raw: unknown, sender, sendResponse) => {
    if (!isMessage(raw) || !(types as readonly string[]).includes(raw.type)) return false;
    Promise.resolve()
      .then(() => handler(raw as Of<T>, sender))
      .then(sendResponse, (e: unknown) =>
        sendResponse({ ok: false, error: e instanceof Error ? e.message : String(e) }),
      );
    return true;
  });
}
