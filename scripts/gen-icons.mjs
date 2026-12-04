// Renders the logo into public/icon/{16,32,48,128}.png using Playwright's Chromium.
//   node scripts/gen-icons.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const COBALT = '#2B4EFF';
const GLYPH =
  '<path d="M6 3h9l3 3v6"/><path d="M6 3v12"/><path d="M9 8h6M9 11h4"/><path d="M12 15v6M9 18l3 3 3-3"/>';
const out = new URL('../public/icon/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
mkdirSync(out, { recursive: true });

// Web Store 128px icon: 96px artwork inside 16px transparent padding. Small sizes are full-bleed.
function html(size) {
  const pad = size === 128 ? 16 : 0;
  const box = size - pad * 2;
  const glyph = Math.round(box * 0.64);
  const stroke = size <= 32 ? 2.6 : size <= 48 ? 2.2 : 2;
  const radius = Math.round(box * (8 / 28));
  return `<!doctype html><body style="margin:0;background:transparent">
    <div style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center">
      <div style="width:${box}px;height:${box}px;border-radius:${radius}px;background:${COBALT};display:flex;align-items:center;justify-content:center">
        <svg width="${glyph}" height="${glyph}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${GLYPH}</svg>
      </div></div></body>`;
}

const browser = await chromium.launch();
for (const size of [16, 32, 48, 128]) {
  const page = await browser.newPage({
    viewport: { width: size, height: size },
    deviceScaleFactor: 1,
  });
  await page.setContent(html(size));
  await page.screenshot({ path: `${out}${size}.png`, omitBackground: true });
  await page.close();
}
await browser.close();
console.log('icons written to', out);
