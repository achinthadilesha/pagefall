import { browser } from 'wxt/browser';

/** Open a URL in a new tab. Needed for chrome:// links, which an <a href> in an extension page can't follow. */
export async function openTab(url: string): Promise<void> {
  await browser.tabs.create({ url });
}

export const SHORTCUTS_URL = 'chrome://extensions/shortcuts';
