import { browser } from 'wxt/browser';
import type { CaptureMode } from './storage/settings';

/** Typed messages between extension contexts. Grows with each milestone. */
export type Message = {
  type: 'CAPTURE_START';
  mode: CaptureMode;
  tabId: number;
  windowId: number;
};

export function sendMessage(message: Message): Promise<unknown> {
  return browser.runtime.sendMessage(message);
}

export function isMessage(value: unknown): value is Message {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { type?: unknown }).type === 'CAPTURE_START'
  );
}
