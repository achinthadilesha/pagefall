# Pagefall — Architecture

## Stack (decided — don't relitigate)
- **WXT** (Vite-based MV3 framework) + **TypeScript (strict)** + **React 19** for popup, editor, options.
- **Konva** (+ `react-konva`) for the editor canvas: transformers/handles, hit-testing, layers, export.
- **pdf-lib** for PDF output. **idb** (tiny IndexedDB wrapper) for capture storage.
- **lucide-react** icons. Plain CSS (CSS modules) on top of `design/tokens.css` — no Tailwind.
- **Vitest** for unit tests (stitch math, filename templates, PDF pagination). **Playwright** (Chromium, `--load-extension`) for an E2E smoke test against local fixture pages.
- pnpm. Node 20+.

## Extension surfaces

```
entrypoints/
  background.ts          service worker: commands, capture orchestration, downloads
  popup/                 400×600 React popup
  editor/                editor.html (extension page, opened in a new tab) — React + Konva
  options/               options page
  offscreen/             offscreen document: stitching large canvases, encoding PNG/JPEG, building PDFs
  capture.content.ts     injected on demand (NOT declared for all URLs): scroll control, sticky handling, overlays
src/
  lib/capture/           planFrames(), stitch(), sticky.ts, scrollTarget.ts
  lib/export/            png.ts, jpeg.ts, pdf.ts, filename.ts, estimate.ts
  lib/editor/            annotation model, history (undo/redo), blur/pixelate renderers
  lib/storage/           captures (IndexedDB), settings (chrome.storage.local)
  lib/messaging.ts       typed message bus between SW ↔ content ↔ offscreen ↔ pages
  ui/                    shared React components built on tokens (Button, Segmented, Switch, Kbd, Tile, Dialog)
public/fonts/            Geist, Geist Mono woff2 (bundled; no remote fonts in extension pages)
```

## Manifest (MV3)
```jsonc
{
  "name": "Pagefall — Full Page Screenshot & Annotate",
  "permissions": ["activeTab", "scripting", "downloads", "storage", "unlimitedStorage", "offscreen", "clipboardWrite"],
  "commands": {
    "capture-full":    { "suggested_key": { "default": "Alt+Shift+F" }, "description": "Capture full page" },
    "capture-visible": { "suggested_key": { "default": "Alt+Shift+V" }, "description": "Capture visible area" },
    "capture-region":  { "suggested_key": { "default": "Alt+Shift+S" }, "description": "Select a region" }
  },
  "action": { "default_popup": "popup.html" }
}
```
- **No `<all_urls>` host permission.** `activeTab` (granted by toolbar click or command) + `chrome.scripting.executeScript` is enough for capture. This keeps the Web Store review simple and matches the privacy policy.
- **No `host_permissions` at all** — Pagefall makes no network requests.

## Capture pipeline

### Visible
SW: `chrome.tabs.captureVisibleTab(windowId, { format: 'png' })` → dataURL → blob → save capture record → open editor (or export directly).

### Region
1. SW injects `capture.content.ts` → shows region overlay (Shadow DOM).
2. On confirm: content script sends rect (CSS px) + `devicePixelRatio`; hides overlay; waits 2 animation frames.
3. SW captures visible tab, offscreen doc crops `rect × dpr`.
   Region is always Free and, in v1, clamped to the viewport (no scrolling selection).

### Full page — scroll & stitch
1. Inject content script → `prepare()`:
   - Find scroll target: `document.scrollingElement` unless the page scroll height ≈ viewport and a descendant has a larger `scrollHeight` with `overflow-y: auto|scroll` → choose the largest visible one.
   - Record original scroll position, `scroll-behavior`, and styles we touch.
   - Set `scroll-behavior: auto` on html/body/target. Hide scrollbars (`scrollbar-width: none` + `::-webkit-scrollbar{display:none}` via an injected style tag).
   - Measure `totalHeight` (target scrollHeight), `viewportHeight` (target clientHeight), width.
2. `planFrames(totalHeight, viewportHeight, maxHeight)` → list of scrollTops; last frame aligned to bottom (overlap computed and cropped during stitch). Pure function — unit-test it.
3. Loop frames:
   - scroll to `y`; wait for 2 rAFs + 150 ms (lazy images: optionally trigger `loading=lazy` images by setting `loading="eager"` during prepare).
   - **Sticky/fixed handling**: on frames after the first, set `visibility:hidden` on elements whose computed `position` is `fixed` or `sticky` and that are within the viewport (cache the list in frame 1, restore after). Frame 1 keeps them so the header appears once.
   - Hide Pagefall overlays → `captureVisibleTab` (via SW message) → show overlays, update progress.
   - Respect Chrome's rate limit (`MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND` = 2): throttle to ≥ 550 ms between calls; retry once on quota error after 1 s.
4. `restore()` in a `finally` — always, including Esc cancel and errors.
5. Offscreen doc stitches frames into **tiles** (see Limits) using `createImageBitmap` + `OffscreenCanvas`; crop overlap on last frame; device-pixel accurate (`frameHeightPx = viewportHeight × dpr`).
6. Store capture as tiles (PNG blobs) + metadata in IndexedDB; open `editor.html?id=<captureId>`.

### Limits
- Chrome canvas max dimension ≈ 32,767 px and max area ≈ 268M px. Store and render the image as vertical **tiles of ≤ 8,192 device px** height.
- Max captured height: **32,000 device px** in v1 (configurable constant). Beyond that, stop and flag `truncated: true` → editor shows a notice.
- Raster export of an image taller than 32,767 px is impossible in one canvas → v1 caps at 32,000 so a single PNG/JPEG always fits. PDF has no such limit (pages per tile).

## Editor
- Konva `Stage` sized to the viewport; a `Group` holds image tiles (`Konva.Image` per tile) + annotation layer; zoom/pan = group scale/position.
- Annotation model (serializable, stored with capture for re-editing):
  ```ts
  type Annotation =
    | { id; kind:'arrow'|'rect'|'ellipse'; x;y;w;h; points?; color; stroke }
    | { id; kind:'pen'|'highlighter'; points:number[]; color; stroke; opacity }
    | { id; kind:'text'; x;y; text; color; size; labelBg:boolean }
    | { id; kind:'step'; x;y; n; color }
    | { id; kind:'blur'; x;y;w;h; style:'blur'|'pixelate'|'redact'; strength:number }
  ```
- **Blur rendering**: a custom Konva shape that draws the source pixels under its rect from the tile bitmaps into a small offscreen canvas, applies the effect (canvas `filter: blur(r)` with edge-clamp padding, or pixelate via downscale→upscale with `imageSmoothingEnabled=false`, or solid fill), and draws the result. Cache per (rect, style, strength, zoom-bucket).
- History: command pattern, ≥100 steps; coalesce drag moves.
- Crop: non-destructive (stored as `crop` rect), applied at export.

## Export
> **As built (differs from the plan below):** export is composed in the **editor page** (`src/lib/export/compose.ts`), which has the DOM, fonts and the live annotations; only the direct-download path (editor switched off) runs the same code in the offscreen document via `EXPORT_DIRECT`, because the downloads API isn't available there and the service worker hands the offscreen blob URL to `chrome.downloads.download`. Full-page capture is driven by the content script (scroll loop) with frames stored in IndexedDB, rather than frame-by-frame messages. Blur is applied to the *output* pixels (outward-rounded rectangles, strip by strip) after scaling; a tall PDF page is capped at 14,400 pt; PDFs are saved without object streams so their structure can be audited. See `docs/PROGRESS.md` (M3, M6).

- Compose per output tile: draw image tiles → **apply blur/redact into pixels** → draw other annotations (if included) → encode.
- PNG/JPEG: single canvas ≤ 32,000 px tall (guaranteed by capture cap). 2× only if capture DPR ≥ 2; 1× downsamples with high-quality smoothing.
- PDF (pdf-lib): "One tall page" = one page sized to the image in points (72 dpi mapping from CSS px); "A4/Letter" = scale width to page width minus 24 pt margins, slice height into pages; embed JPEG at q 0.92 per page (keeps files small); text stays raster (redaction safety).
- Filename template `{host}-{title}-{date}` slugified, max 120 chars; `chrome.downloads.download({ url: blobURL, filename, saveAs: false })` then revoke URL.
- Size estimate: encode a 1/8-height sample and extrapolate; label "Estimated".

## Storage
- `chrome.storage.local`: settings.
- IndexedDB `pagefall` db: `captures` (meta + annotation JSON + thumbnail), `tiles` (blobs). Keep last 20; LRU-evict.

## Messaging
Typed discriminated-union messages in `lib/messaging.ts` (`CAPTURE_START`, `CAPTURE_FRAME`, `CAPTURE_PROGRESS`, `CAPTURE_DONE`, `CAPTURE_CANCEL`, `BUILD_CAPTURE`, `EXPORT_DIRECT`…). SW keeps no long-lived state — anything needed across SW restarts goes to `chrome.storage.session`.

## Security & privacy rules
- No remote code, no CDN scripts, no analytics. CSP default.
- Content script UI in closed Shadow DOM; never read page text/DOM beyond layout measurement and style toggling.
- No network calls at all (no `fetch` to external hosts, no host permissions). Add a unit/lint check that fails the build if `fetch(`/`XMLHttpRequest` to an http(s) URL appears in extension code.

## Testing
- Unit: `planFrames`, overlap crop math, tile splitting, PDF pagination, filename slug.
- E2E (Playwright, local fixtures in `tests/fixtures/`): tall static page (10k px), page with sticky header + fixed chat bubble, inner-scroll app shell, lazy-loaded images, page shorter than viewport. Assert output height, header appears once, no overlay pixels (check a magenta sentinel colour isn't present).
- Manual QA checklist in `docs/04-BUILD-PLAN.md` §M7.
