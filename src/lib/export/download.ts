import { browser } from 'wxt/browser';

/** Revoke the blob URL a little after the download has had time to start. */
const REVOKE_AFTER_MS = 60_000;

/** Save a blob to the user's downloads folder. */
export async function saveBlob(blob: Blob, filename: string): Promise<void> {
  // Test builds keep the last export so Playwright can inspect its bytes.
  if (import.meta.env.MODE === 'e2e') {
    (globalThis as Record<string, unknown>).__pfLastExport = { blob, filename };
  }
  const url = URL.createObjectURL(blob);
  try {
    await browser.downloads.download({ url, filename, saveAs: false, conflictAction: 'uniquify' });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
  }
}

/** Put a PNG on the clipboard. Pass a promise so the browser still counts it as part of the click. */
export async function copyPng(blob: Promise<Blob>): Promise<void> {
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}
