import { browser } from 'wxt/browser';
import { isMessage } from '@/lib/messaging';

// Service worker. M1: receives CAPTURE_START from the popup but capture is not implemented yet.
// Capture orchestration, commands and downloads arrive in M2/M3.
export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message: unknown) => {
    if (!isMessage(message)) return;
    // TODO(M2): start capture for message.mode on message.tabId.
    return Promise.resolve({ ok: false, reason: 'not-implemented' });
  });
});
