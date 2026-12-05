// Renders site/assets/og-image.png (1200×630) and apple-touch-icon.png (180×180).
//   node scripts/gen-site-images.mjs
import { chromium } from '@playwright/test';

const out = new URL('../site/assets/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const GLYPH =
  '<path d="M6 3h9l3 3v6"/><path d="M6 3v12"/><path d="M9 8h6M9 11h4"/><path d="M12 15v6M9 18l3 3 3-3"/>';
const mark = (
  size,
  radius,
) => `<div style="width:${size}px;height:${size}px;border-radius:${radius}px;background:#2B4EFF;display:flex;align-items:center;justify-content:center">
  <svg width="${size * 0.64}" height="${size * 0.64}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${GLYPH}</svg></div>`;

const browser = await chromium.launch();
const shoot = async (w, h, html, file) => {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(
    `<body style="margin:0;width:${w}px;height:${h}px;font-family:system-ui,sans-serif">${html}</body>`,
  );
  await page.screenshot({ path: out + file });
  await page.close();
};
await shoot(
  180,
  180,
  `<div style="width:180px;height:180px;background:#2B4EFF;display:flex;align-items:center;justify-content:center"><svg width="115" height="115" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${GLYPH}</svg></div>`,
  'apple-touch-icon.png',
);
await shoot(
  1200,
  630,
  `<div style="width:1200px;height:630px;background:#F6F7F9;display:flex;flex-direction:column;justify-content:center;padding:0 90px;gap:28px;box-sizing:border-box">
  <div style="display:flex;align-items:center;gap:18px">${mark(64, 18)}<span style="font:700 36px system-ui;color:#15171C">Pagefall</span></div>
  <div style="font:700 88px/1.05 system-ui;letter-spacing:-2px;color:#15171C">The whole page.<br><span style="color:#2B4EFF">Not just the screen.</span></div>
  <div style="font:500 30px system-ui;color:#3A3F4B">Capture, annotate, blur. Free and on-device.</div></div>`,
  'og-image.png',
);
await browser.close();
