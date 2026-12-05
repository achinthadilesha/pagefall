/** Hard limits from docs/03-ARCHITECTURE.md §Limits. All values are device pixels. */
export const MAX_CAPTURE_HEIGHT_PX = 32_000;
/** Chrome canvas ceiling is ~268M px; stay clear of it for wide captures. */
export const MAX_CAPTURE_AREA_PX = 200_000_000;
export const TILE_HEIGHT_PX = 8_192;
/** chrome.tabs.captureVisibleTab allows 2 calls/second. */
export const MIN_CAPTURE_INTERVAL_MS = 550;
export const HISTORY_MAX_ITEMS = 20;
export const HISTORY_MAX_BYTES = 500 * 1024 * 1024;

export const SUPPORT_EMAIL = 'achintha.dilesha@gmail.com';

/** Placeholders the owner fills in before publishing (CLAUDE.md). Kept visible until then. */
export const SITE_URL = 'https://[YOUR-GITHUB-PAGES-URL]';
export const STORE_URL = '[YOUR WEB STORE URL]';
