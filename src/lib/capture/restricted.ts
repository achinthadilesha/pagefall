export type UrlClass =
  | { kind: 'ok' }
  /** file:// pages work only if the user enabled "Allow access to file URLs". */
  | { kind: 'file' }
  | { kind: 'restricted'; reason: 'browser' | 'store' | 'pdf' | 'unknown' };

const BROWSER_PROTOCOLS = new Set([
  'chrome:',
  'chrome-untrusted:',
  'chrome-search:',
  'chrome-error:',
  'chrome-extension:',
  'devtools:',
  'view-source:',
  'edge:',
  'about:',
  'data:',
]);

/**
 * Decide whether Pagefall can capture a tab, from its URL alone.
 * `undefined` means Chrome hid the URL — treat it as not capturable.
 */
export function classifyUrl(url: string | undefined): UrlClass {
  if (!url) return { kind: 'restricted', reason: 'unknown' };
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return { kind: 'restricted', reason: 'unknown' };
  }
  if (BROWSER_PROTOCOLS.has(u.protocol)) return { kind: 'restricted', reason: 'browser' };
  if (u.protocol !== 'http:' && u.protocol !== 'https:' && u.protocol !== 'file:') {
    return { kind: 'restricted', reason: 'unknown' };
  }
  if (u.protocol === 'https:') {
    if (u.hostname === 'chromewebstore.google.com') return { kind: 'restricted', reason: 'store' };
    if (u.hostname === 'chrome.google.com' && u.pathname.startsWith('/webstore')) {
      return { kind: 'restricted', reason: 'store' };
    }
  }
  // Chrome's built-in PDF viewer is an extension page; scripts can't run in it.
  if (u.pathname.toLowerCase().endsWith('.pdf')) return { kind: 'restricted', reason: 'pdf' };
  return u.protocol === 'file:' ? { kind: 'file' } : { kind: 'ok' };
}
