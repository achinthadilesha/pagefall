// Screenshots of extension pages in light and dark. Needs the e2e build.
//   node scripts/theme-shots.mjs <outDir>
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
const EXT = fileURLToPath(new URL('../.output/chrome-mv3-e2e', import.meta.url));
const out = process.argv[2];
const ctx = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
});
let [w] = ctx.serviceWorkers();
w ??= await ctx.waitForEvent('serviceworker');
const id = new URL(w.url()).host;
const p = await ctx.newPage();
await p.setViewportSize({ width: 1280, height: 800 });
await p.goto(`chrome-extension://${id}/editor.html`);
await p.waitForFunction(() => 'pfSeedCapture' in globalThis);
const cap = await p.evaluate(() => globalThis.pfSeedCapture({ width: 1200, height: 2400, pattern: 'bands' }));
for (const scheme of ['light', 'dark']) {
  await p.emulateMedia({ colorScheme: scheme });
  await p.goto(`chrome-extension://${id}/editor.html#/capture/${cap}`);
  await p.reload();
  await p.getByTestId('canvas').waitFor();
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}/editor-${scheme}.png` });
  await p.keyboard.press('Control+s');
  await p.waitForTimeout(700);
  await p.screenshot({ path: `${out}/export-${scheme}.png` });
  await p.goto(`chrome-extension://${id}/options.html`);
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}/options-${scheme}.png` });
  await p.setViewportSize({ width: 400, height: 640 });
  await p.goto(`chrome-extension://${id}/popup.html?mock=recents`);
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}/popup-${scheme}.png` });
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.goto(`chrome-extension://${id}/editor.html#/history`);
  await p.reload();
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}/history-${scheme}.png` });
}
await ctx.close();
