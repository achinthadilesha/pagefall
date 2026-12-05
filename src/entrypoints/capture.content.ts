import { browser } from 'wxt/browser';
import { handlePageStart, requestCancel } from '@/lib/capture/page/controller';
import { isMessage } from '@/lib/messaging';

// Injected on demand with chrome.scripting.executeScript after the user starts a capture
// (activeTab). It is never declared in the manifest, so it never runs on pages by itself.
export default defineContentScript({
  registration: 'runtime',
  matches: [],
  main() {
    // The service worker injects this file on every capture; only listen once per page.
    const flag = '__pagefallCaptureReady';
    const g = globalThis as Record<string, unknown>;
    if (g[flag]) return;
    g[flag] = true;

    browser.runtime.onMessage.addListener((raw: unknown, _sender, sendResponse) => {
      if (!isMessage(raw)) return false;
      if (raw.type === 'PAGE_CANCEL') {
        requestCancel(raw.sessionId);
        sendResponse({ ok: true });
        return false;
      }
      if (raw.type !== 'PAGE_START') return false;
      sendResponse({ ok: true });
      void handlePageStart(raw.mode, raw.sessionId, raw.progressWindow === true);
      return false;
    });
  },
});
