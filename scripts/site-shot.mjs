// node scripts/site-shot.mjs <page> <width> <out.png> [fullPage]
import { chromium } from '@playwright/test';
import { pathToFileURL, fileURLToPath } from 'node:url';
const [, , name, w, out, full] = process.argv;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: Number(w), height: 800 } });
await p.goto(pathToFileURL(fileURLToPath(new URL(`../site/${name}`, import.meta.url))).href);
await p.screenshot({ path: out, fullPage: full === 'full' });
await b.close();
