import { browser } from 'wxt/browser';
import {
  handleCancel,
  handleDone,
  handleFrame,
  handleRegionCopy,
  startCapture,
} from '@/lib/capture/service';
import { onMessage } from '@/lib/messaging';
import { purgeOrphanTiles, purgeStaleFrames } from '@/lib/storage/captures';
import type { CaptureMode } from '@/lib/storage/settings';

const COMMAND_MODES: Record<string, CaptureMode> = {
  'capture-full': 'full',
  'capture-visible': 'visible',
  'capture-region': 'region',
};

export default defineBackground(() => {
  // Anything a crashed capture left behind.
  void purgeStaleFrames(60 * 60 * 1000).then(purgeOrphanTiles);

  onMessage(['CAPTURE_START'], (m) => startCapture(m));
  onMessage(['CAPTURE_FRAME'], handleFrame);
  onMessage(['CAPTURE_DONE'], handleDone);
  onMessage(['CAPTURE_CANCEL'], handleCancel);
  onMessage(['REGION_COPY'], (m) => handleRegionCopy(m));

  // Keyboard shortcuts: capture the active tab with the saved settings (the toolbar popup isn't open).
  browser.commands.onCommand.addListener(async (command) => {
    const mode = COMMAND_MODES[command];
    if (!mode) return;
    const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
    if (tab?.id === undefined) return;
    await startCapture({ mode, tabId: tab.id, windowId: tab.windowId });
  });

  // e2e builds can start a capture without a toolbar click (Playwright cannot press the extension button).
  if (import.meta.env.MODE === 'e2e') {
    (globalThis as Record<string, unknown>).__pfE2E = { startCapture };
  }
});
