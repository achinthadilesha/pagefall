# Pagefall — Progress

## Status

| Milestone | State |
|---|---|
| M0 Scaffold | Done |
| M1 Popup | Done |
| M2 Visible + region capture | **Done** |
| M3 Full-page capture | **Done** |
| M4 Editor shell | Next |
| M5 Annotation tools + blur | **Done** |
| M6 Export | **Done** |
| M7 Options, polish, release prep | **Done** (manual QA pending) |
| M8 Website | **Done** |

## PR review fixes

From the review of PR #1:

- **Thumbnails could show redacted content.** The stored thumbnail was only ever drawn at capture time. It is now dropped as soon as a blur is saved and redrawn with the effects applied (`src/lib/export/thumbnail.ts`); the minimap follows. e2e checks the stored thumbnail shows the redaction.
- **Region Copy lost its frame** when the clipboard write failed, breaking the editor fallback. The frame is now kept until the page confirms the copy.
- **Keys in the export dialog reached the editor** (Delete, arrows, undo). The editor ignores keys while the dialog is open.
- **Two captures at once on one tab** (double shortcut press) interleaved. One capture per tab now; a second start is refused (`busy`).
- Smaller: a failed export compose is retried instead of cached; settings saves run in order; a hidden tab no longer freezes the scroll loop or Cancel; the offscreen document is re-checked on every use; badge colours are noted as the one place tokens can't be used.
- **Known limitation, not changed:** overlapping blur regions. The export applies them one after another on already-processed pixels, while the editor preview applies each to the original. Single regions match exactly; an overlap of two different effects can differ slightly.

## Theme and capture progress window

- **System theme:** every extension page (popup, settings, history, editor, progress window) follows the system's light or dark setting. `src/styles/tokens.css` swaps the "light" tokens for their dark values under `prefers-color-scheme: dark`, and gives the editor a light set of surfaces. The editor was dark-only in the spec; it now has a light look too (`.pf-editor`, with `.pf-dark` still available to force dark). Annotation colours are the same in both. The editor canvas re-reads its colours when the system scheme changes (`useColorScheme`). The in-page capture overlay (region selection, toasts) keeps its own dark ink style so it reads on any website.
- **Progress window for full-page capture:** the toolbar popup can't stay open while you use the page, so a full-page capture now opens a small separate window (`progress.html`, no new permission). It shows the page filling in with the real frames as they are captured, placeholder lines for what is still to come, a scan band and sweep, "Frame n of N", a percentage bar, then "Stitching the page" and a check mark before it closes itself. Cancel, Esc, or closing the window stops the capture; the page is restored as before. Keeps working for pages of any length (a scrolling strip, capped in memory), honours reduced motion, and shows an error with a Close button if something fails.
- If the window can't open, the in-page pill is used as before.
- Fixed on the way: the editor tab was opened in whichever window had focus, which broke once a second window existed; it now opens in the captured page's window and brings that window forward.
- Visible and region captures are instant and don't open the window.
- e2e: window opens with live progress and closes itself; Cancel and closing the window both restore the page and open no editor; no progress window for visible capture; popup, settings, history and editor follow light/dark.

## Final review and fixes

Reviewed export, direct download, settings, history and site against CLAUDE.md and the privacy policy.

- **Fixed:** turning history off in Settings deleted every capture, including the newest, although the page said the latest is kept and the capture service already behaves that way. It now keeps the latest (so an open editor tab keeps working), and the policy sentence (`docs/06-PRIVACY-POLICY.md`, `site/privacy.html`) says so. e2e added.
- **Fixed:** the side panel showed the selected annotation's controls whichever tool was active; it now follows the active tool.
- **Fixed:** an e2e race around the editor tab opening, and a first-key-press race in one shortcut test.
- **Fixed:** PDFs were saved with compressed object streams, so their structure could not be checked; they are now saved without, and tests assert no fonts, annotations, layers, attachments or scripts.
- **Docs:** `docs/03-ARCHITECTURE.md` records where the build differs from the plan (export in the editor page, content-script scroll loop, blur on output pixels).
- **Checks at the end:** typecheck, lint (+ token check), 212 unit tests, production build with manifest check, 68 e2e tests passing (1 skipped: store-asset generator, which runs only with `STORE_ASSETS=1`).

### Still open

- Run the manual QA checklist in `docs/07-STORE-LISTING.md` on a real browser (infinite scroll, 4K at 150%, slow lazy images, real sticky/cookie-banner sites).
- Fill in the Pages URL and the Web Store URL; read `site/terms.html` (drafted, not lawyer-reviewed); enable GitHub Pages ("GitHub Actions" source). The legal name is now set to Achintha Dilesha.
- Pen strokes are not simplified (long freehand strokes make larger saved annotation data).
- The blob URL for a direct download is revoked by a timer in the service worker; if the worker is stopped first, it is released when the offscreen document closes.

## M8 — what's done

- `site/` (static, no JavaScript, no cookies, no analytics): `index.html` (nav, hero with HTML/CSS visual, three steps, six features, dark blur/redact before-after, "Free. Every feature." band, four-question FAQ in `<details>`, final CTA, footer), `privacy.html` (generated from `docs/06-PRIVACY-POLICY.md`, including the local-history sentence), `terms.html` ("Coming soon" placeholder).
- Geist is **self-hosted** in `site/assets/fonts` (no Google Fonts), so a visit sends nothing to a third party, in line with the privacy policy. `assets/tokens.css` is a copy of the extension tokens without the extension-only block.
- SEO and sharing: title, description, canonical, Open Graph, Twitter card; `og-image.png` and `apple-touch-icon.png` made by `scripts/gen-site-images.mjs`.
- Accessibility: landmarks, skip link, visible focus ring, one `<h1>` per page, real links and buttons, token colours.
- `.github/workflows/pages.yml` deploys `site/` on pushes to `main` that touch it (needs Pages set to "GitHub Actions" in repo settings).
- e2e (`tests/e2e/site.spec.ts`, opens the files directly): every page loads with no console errors, no non-file requests and no scripts; local links/assets exist; no sideways scroll at 375 px; section order; privacy page matches the policy headings; no cookies or analytics strings.

### Owner to-do for the site

- Replace `[YOUR-GITHUB-PAGES-URL]` (canonical/OG URLs in all three pages and `SITE_URL` in `src/lib/constants.ts`) and the `href="#"` on the "Add to Chrome" links (marked `data-store`) once the Web Store URL exists.
- Read the privacy wording about local history (carried over from the policy draft).
- Read `terms.html` (drafted, not lawyer-reviewed).

## M7 — what's done

- **Settings page** (Spec §5): capture defaults (default mode, open editor after capture, link to keyboard shortcuts), export defaults (format, JPEG quality, PDF layout, resolution, file-name template with live example, include annotations, remember settings), editor (reset tool styles), history & storage (keep recent captures, count and size, clear all with confirmation), about (version, privacy policy link, support email). Changes save as you make them. Turning history off with several captures stored asks first.
- **History view** at `editor.html#/history` (the popup's "See all"): grid of every stored capture with thumbnail, size and age; open, delete, empty state.
- `useSettings` moved to `src/lib/storage/useSettings.ts` and shared by popup and settings.
- Reduced motion is honoured on every extension page (`base.css`, plus the existing token override).
- **Store assets** in `store/`: five 1280×800 screenshots (popup, region overlay, editor with blur, export, settings) and the 440×280 promo tile, generated from a demo page by `tests/e2e/store-assets.spec.ts` (runs only with `STORE_ASSETS=1`). `docs/07-STORE-LISTING.md` has the short and long description, single purpose, permission justifications, privacy-tab answers and the manual QA checklist.
- `pnpm zip` produces `.output/pagefall-0.1.0-chrome.zip` (about 557 kB); `check-manifest` passes on it.
- e2e: settings persistence, clear-all confirmation, history list/open/delete; one editor shortcut test now retries its first key press (the editor was still settling after load).

### Deferred / needs the owner

- The fifth store screenshot (website hero) waits for M8.
- The manual QA checklist in `docs/07-STORE-LISTING.md` has not been run by a person; infinite-scroll, 4K at 150%, and slow-network lazy images in particular need a real browser session.
- The privacy-policy link in Settings shows the placeholder `[YOUR-GITHUB-PAGES-URL]` until the owner fills in `SITE_URL` in `src/lib/constants.ts`.
- No automated Lighthouse run; accessibility is covered by lint rules (`jsx-a11y`), roles/labels asserted in e2e, and the token contrast values.

## M6 — what's done

- **Export dialog** per Spec §4: PNG / JPEG / PDF cards, JPEG quality 40–100, PDF layout (one tall page / A4 / Letter, with page counts), resolution (Original = every captured pixel, the default and highest available; or 75% / 50% / 25%; shown for every format), file name with extension cell, "Include annotations (blur always applied)", "Remember these settings", estimated size, Cancel / Download `.ext`. Opens from Download, Ctrl/Cmd+S; Esc closes. Settings load from and save to `chrome.storage.local`.
- **One compose path** (`src/lib/export/compose.ts`): stored tiles → cropped, scaled canvas → blur/pixelate/redact replace the pixels (strip by strip, same maths as the preview) → other annotations drawn on top only if included. Blur is applied *after* scaling, to whole output pixels covering the region, so no original pixel survives at the edge.
- **PDF** (`pdf-lib`): only page-sized JPEG pictures. Saved without compressed object streams so the structure is checkable; tests assert no fonts, annotations, form fields, layers, attachments or JavaScript, and that the picture inside has the blur baked in. A single tall page is 1 CSS px = 1 pt, shrunk to Acrobat's 14,400 pt page limit when needed; A4/Letter scale to the page width with 12 pt margins and slice without gaps or overlap.
- **File names:** `{host}-{title}-{date}` slugified, filesystem-unsafe characters removed, ≤ 120 characters, never empty.
- **Copy** (button and Ctrl/Cmd+C when nothing is selected) writes a PNG at the capture's native resolution with annotations; the promise is handed to the clipboard so it counts as part of the click.
- **Direct path** ("Open editor after capture" off): the service worker asks the offscreen document to export with the saved settings, then downloads the blob URL it gets back (the downloads API isn't available in offscreen documents). The toolbar icon shows ✓ and the file name for a few seconds.
- **Limits:** output is shrunk to stay under Chrome's canvas limits (32,700 px a side, 250 M px).
- **Unit tests:** file names, PDF pagination, output sizing, size formatting, banded effects equal whole-image effects. **e2e:** every format's real bytes are decoded: blur/pixelate/redact are baked into PNG, JPEG and the PDF's picture; annotations are dropped when unchecked but blur is not; crop and 2×; quality changes size; remembered vs one-off settings; Ctrl+S; Copy (clipboard read back); direct download without opening the editor.

### Notes and deviations

- Export runs in the editor page (it has the DOM and fonts), and in the offscreen document for the direct path, rather than only in the offscreen document as the architecture doc said.
- Resolution is a percentage of the captured pixels (Original 100%, 75%, 50%, 25%) for PNG, JPEG and PDF. Original is the default, so exports are always at the highest resolution unless the user lowers it. It replaces the earlier 1×/2× choice, which capped at 2× and offered nothing on 1× displays.
- In the e2e build, `__pfLastExport` keeps the last blob for inspection (guarded by `check-manifest`). Playwright redirects `chrome.downloads` files to its own folder with generated names, so file-name checks for the direct path read the toolbar confirmation instead.
- Fixed an e2e race (`nextEditor` waited for a "new page" event that could already have fired for visible captures).
- The side panel now edits the active *tool's* style when a drawing tool is active, and the selected annotation's only with the Select tool (it previously showed the selected annotation's controls whichever tool was active).

## M5 — what's done

- **Tools:** Arrow, Rectangle, Ellipse, Draw, Highlighter (40% opacity), Text (click, type, Ctrl+Enter / blur to finish, Esc cancels, double-click to edit, emptying a text removes it), Step (auto-numbered), Blur/Pixelate/Redact, Crop, Select.
- **Select/transform:** click to select, drag to move, handles to resize (8 on boxes, 2 end points on arrows, 4 corners on text which scale its size), Delete, arrow-key nudge (Shift ×10). Hidden annotations can't be picked.
- **Undo/redo** (Ctrl/Cmd+Z, Ctrl+Shift+Z, Ctrl+Y, header buttons): snapshot history of annotations *and* crop, 200 steps; a drag or a slider sweep is one step. Found and fixed while testing: a change made while a slider gesture was still open swallowed that gesture's step.
- **Styles:** colour swatches (from tokens), stroke Thin/Medium/Bold (highlighter 12/20/32), text size 12–72 and label background; remembered per tool (localStorage) and editable after creation. Changing a control while an annotation is selected changes it.
- **Blur/pixelate/redact:** computed from the *stored image pixels* (not from the screen), shared effect code for preview and export (`src/lib/editor/effects.ts`). Radius = strength/100 × 24 CSS px, pixelate block = 4 + strength/100 × 28 CSS px, both × capture scale, minimum 1 / 2 px so strength 0 still changes pixels; redact is a solid fill. Blur always draws beneath other annotations. A region whose effect isn't ready shows a dim placeholder, never the original pixels.
- **Layers list** (newest on top), selection sync, hide/show; side-panel controls for the selected annotation.
- **Crop** is non-destructive (stored as `crop`), aspect Free / 16:9 / 4:3 / 1:1, Enter applies, Esc cancels, "Remove crop"; the area outside is dimmed.
- **Persistence:** annotations and crop are saved ~0.4 s after each change and on page hide, and restored when the capture is reopened.
- **Unit tests** (new): history, geometry (bounds, hit test, handles, resize), annotation helpers (step numbering, drag → annotation), effects (blur/pixelate/redact never leave source pixels), crop maths, style normalisation. **e2e:** every tool, undo/redo, move/resize/nudge, step renumbering, text edit, remembered styles + reload, layers, blur styles + one-step slider undo, crop.

### Known limits / follow-ups

- Blur preview for a region over ~36 M px shows the placeholder; export (M6) computes it regardless.
- The pen tool is not simplified, so a very long scribble stores many points.
- `Ctrl/Cmd+C` (copy image) and `Ctrl/Cmd+S` (export) are wired in M6.

## M4 — what's done

- **Editor layout** per Spec §3 (header 56 / tool rail 64 / canvas / side panel 280 / status 32, always-dark): editable title, meta line, undo/redo (disabled until M5), zoom −/value/+, Fit width, Copy and Download (disabled until M6).
- **Konva canvas** (`CanvasView.tsx`): one group scaled and moved for zoom/pan; only the tiles on screen (plus 2,000 px either side) are decoded, at most 5 kept, evicted ones are `close()`d. A 30,000 px capture decodes ≤ 5 tiles whatever the zoom.
- **Zoom 10–400%** around the cursor (Ctrl/Cmd + wheel, buttons, Ctrl +/−), Ctrl+0 fit width (capped at 100%), Ctrl+1 for 100%. Wheel scrolls; Space+drag or middle-drag pans. The page can't be lost off-screen.
- **Minimap** (only when the page is taller than 2× the canvas): thumbnail, viewport box, click/drag to jump, keyboard operable.
- **Tool rail + shortcuts** V C A R O P H T N B, side panel title with shortcut chip and a hint (controls arrive in M5), layers section scaffold, truncation notice, status bar with the visible range.
- **Pure logic with tests** (`src/lib/editor/viewport.ts`): zoom steps/limits, zoom-at-cursor invariant, clamping, visible range, tile selection, minimap maths.
- **e2e:** layout, tool switching, zoom limits, 30,000 px tile budget and scroll-to-end, minimap, Space-pan, rename (persists), truncation notice, no console errors. A test-only `pfSeedCapture` (e2e build, guarded by `check-manifest` markers `__pfE2E` and `pfSeedCapture`) creates banded captures of any size.

### Notes

- Zoom 100% means one CSS pixel of the page per CSS pixel on screen, so a DPR 2 capture is shown 1:1 on a DPR 2 display.
- `react-hooks` lint (React Compiler rules) is strict: refs aren't read in render and effects don't set state synchronously. The editor derives its view from `null` (= fitted) instead of an "initialised" effect.

## M3 — what's done

- **Full-page capture** (`src/lib/capture/page/fullpage.ts`): scrolls from the top, waits for paint and visible images, grabs a frame per stop, stops at the height cap and flags `truncated`.
- **Scroll target detection** (`scroll.ts`): the document if it scrolls, otherwise the largest inner scroller (app shells); captures are cropped to that scroller's rectangle.
- **Fixed/sticky elements** (`sticky.ts`): left in the first frame, hidden for later ones, so a header shows once.
- **Lazy images:** `loading="lazy"` switched to eager for the capture; images in view are awaited (1.5 s cap).
- **Restore always runs** (`guard.ts`): every change (scroll position, inline styles, injected CSS, lazy attributes) registers an undo step run newest-first in `finally`; one failing step doesn't block the rest. Unit-tested, and e2e checks scroll position, `<style>` count and inline styles after success and after Esc.
- **Progress pill and rail** per Spec §2a, hidden before every grab and shown after; Esc cancels and restores.
- **e2e** (real extension, banded fixtures): 10,000 px page stitched with every band correct at DPR 1 and 2, no overlay colours; fixed header appears exactly once; inner-scroller app shell; 50,000 px page stops under the 32,000 px cap with `truncated`; Esc cancel leaves the page as found and opens no editor.

### Not covered by an automated test

- Lazy-image waiting (no slow-image fixture yet; `/slow.png` is served by the fixture server for it). Check by hand on an image-heavy page.
- Pages where the progress rail overlaps a custom scrollbar, and infinite-scroll feeds that grow while scrolling (handled by the cap; verify in M7 manual QA).

## M2 — what's done

- **Visible capture:** service worker grabs the tab with `captureVisibleTab` (PNG, device pixels), stores it, opens the editor next to the tab.
- **Region capture:** content script injected on demand (`executeScript`, never in the manifest) shows the selection overlay in a closed Shadow DOM, per Spec §2b: drag, move, four corner handles, live device-pixel badge, Enter / Esc, arrow-key nudge (Shift = 10), mini toolbar (Cancel · Copy · Capture, flips above or inside when there's no room). The overlay is hidden and the page repainted before every grab.
- **Region Copy:** the service worker crops and the content script writes the PNG to the clipboard on the button click; if the page refuses, it falls back to opening the editor. *Not covered by an automated test (headless Chrome has no clipboard permission) — check by hand.*
- **Capture store** (`src/lib/storage/captures.ts`, IndexedDB via `idb`): captures, PNG tiles of ≤ 8,192 rows, temporary frames; item and byte limits with oldest-first eviction; orphan and stale-frame cleanup on service-worker start.
- **Offscreen document** (reason `BLOBS`) stitches frames into tiles tile-by-tile and writes the capture record and thumbnail. Frames travel through IndexedDB; messages carry only ids and numbers.
- **Pure logic with tests:** `planFrames`/`nextScrollTop`/`layoutFrames`/`splitTiles` (no seams, no duplicated rows, fractional DPR, truncation), PNG header/base64 helpers.
- **Typed messaging** (`src/lib/messaging.ts`) with an `onMessage` wrapper that keeps Chrome's reply channel open. This also fixes an M1 bug: the service-worker stub returned a Promise from `onMessage`, which Chrome does not honour, so the popup's `sendMessage` would not have received its reply.
- Shortcuts (`Alt+Shift+F/V/S`) start a capture of the active tab; a restricted page or failure shows `!` and a message on the toolbar icon (no `notifications` permission).
- Popup Recent now reads real captures (thumbnails included) and is empty when history is off.
- Temporary viewer in the editor tab (stacked tiles) until M4.
- **e2e** (Playwright, real extension, fixture pages with solid colour bands): visible and region captures are pixel-exact at DPR 1 and 2, no overlay colours in the output, Esc removes the overlay.

### Findings from the M2 spikes

- **`captureVisibleTab` needs `activeTab` or `<all_urls>`; a localhost host pattern does not satisfy it.** Playwright cannot click the toolbar, so the e2e build (only) declares `<all_urls>`. `check-manifest` rejects `<all_urls>` and any host permission in the production build and accepts exactly `<all_urls>` in the e2e build.
- **WXT adds `host_permissions: ["*://*/*"]` for a runtime content script that declares `matches`.** Declaring `matches: []` avoids it. `check-manifest` would have caught a regression.
- DPR tests use Chrome's real `--force-device-scale-factor` with no emulated viewport; Playwright's emulated scale factor doesn't change what `captureVisibleTab` returns.
- `captureVisibleTab` sometimes fails with "image readback failed" on a freshly shown tab; `captureFrame` retries once.

### Architecture change

The full-page loop runs in the **content script**, which asks the service worker for each frame (`CAPTURE_FRAME`). The architecture doc had the service worker drive it. Reason: if the service worker is recycled mid-capture the loop (and its `finally` restore) is unaffected, and cancelling or navigating away only affects the page it lives in. The service worker keeps the throttle (≥ 550 ms between grabs), tab-active check and storage.

## M1 — what's done

- Popup built to Design Spec §1 at 400 × 600: header (logo, History, Settings), three mode tiles, format segmented control with "Quality 90%" for JPEG, "Open editor after capture" switch, primary CTA whose label follows the mode, Recent list ("See all", empty state), footer.
- Mode, format and the editor toggle persist in `chrome.storage.local` and survive reopening.
- Restricted-page detection (`src/lib/capture/restricted.ts`, unit-tested): `chrome://`, other extensions, `view-source:`, `devtools:`, `about:`, `data:`, the Chrome Web Store (both hosts), and PDFs in the built-in viewer. A restricted tab replaces the tiles with the notice card and disables the CTA. A `file://` tab shows a distinct notice unless "Allow access to file URLs" is on.
- Shortcut chips show the real bindings from `commands.getAll()`, so rebinding is reflected; an unassigned command shows no chip.
- Fully keyboard-operable: logical tab order, roving arrow keys in the format radios, Space on the switch, visible focus ring (e2e-tested).
- **Capture is mocked:** the CTA sends a typed `CAPTURE_START` message and closes the popup. The service worker acknowledges it and does nothing. M2 implements it. History and "See all" open `editor.html#/history` (still the M0 placeholder). Recent is empty until M2 adds the capture store.
- New pure logic with tests: `format.ts` (dimensions, relative time), `shortcuts.ts`, `restricted.ts`.

Screenshots: `docs/screenshots/m1-popup.png`, `m1-popup-jpeg.png`, `m1-popup-restricted.png`.

**How to try it:** `pnpm build`, then Load unpacked → `.output/chrome-mv3`. Open any normal website, click the toolbar icon. On `chrome://extensions` the popup shows the restricted notice. (`pnpm e2e` builds `.output/chrome-mv3-e2e`, whose popup also accepts `?tabUrl=` and `?mock=recents` for tests; the store build ignores them and `check-manifest` verifies that.)

## M0 — what's done

- WXT 0.21 + React 19 + TypeScript 6 (strict, `noUncheckedIndexedAccess`), pnpm, `srcDir: src`.
- ESLint 9 (typescript-eslint, react-hooks, jsx-a11y) + Prettier. Network primitives (`fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`) are lint errors in `src/`.
- Vitest (33 tests: UI kit behaviour, settings normalisation, WCAG contrast of the token pairs). Playwright e2e smoke test against an e2e build.
- Manifest per Architecture; icons 16/32/48/128 generated from the logo (`pnpm icons`).
- `src/styles/`: tokens (copy of `design/tokens.css` + extension tokens), bundled Geist/Geist Mono (Fontsource, OFL-1.1), base reset, focus ring.
- `src/ui/`: Button, IconButton, Segmented, Switch, Kbd, Tile, Badge, Dialog, Slider, Checkbox, TextField, Logo.
- UI playground at `options.html#/ui` — every component, light and dark (dev and e2e builds only).
- Guards that fail the build: `scripts/check-manifest.mjs` (exact permission list, no host permissions / `<all_urls>` / content scripts / CSP override / WAR, no remote resources, no playground in the store bundle) and `scripts/check-tokens.mjs` (no raw colours outside `tokens.css`).
- CI workflow (`.github/workflows/ci.yml`): typecheck, lint, test, build.

Screenshot: `docs/screenshots/m0-ui-playground.png`.

## Commands

`pnpm dev` · `pnpm build` · `pnpm zip` · `pnpm typecheck` · `pnpm lint` · `pnpm test` · `pnpm e2e` (builds the e2e variant, then runs Playwright) · `pnpm icons`

## Permissions (each must also appear in `docs/06-PRIVACY-POLICY.md` and `site/privacy.html`)

| Permission | Why |
|---|---|
| `activeTab` | Capture the tab the user invoked Pagefall on (toolbar click or shortcut). No host permissions. |
| `scripting` | Inject the capture script on demand (scroll control, region overlay). Never declared as a static content script. |
| `downloads` | Save exported files. |
| `clipboardWrite` | Copy a capture to the clipboard. |
| `storage`, `unlimitedStorage` | Settings; recent captures in IndexedDB (can exceed the default quota). |
| `offscreen` | Stitch large images and create blob URLs for downloads (reason `BLOBS`, wired in M2). |

No `host_permissions`. The e2e build adds `http://localhost/*` and `http://127.0.0.1/*` only; `check-manifest` rejects that in a production build.

## Decisions and deviations from the docs

Where the written spec and the canvas disagree, the written spec wins (CLAUDE.md).

| # | Topic | Decision |
|---|---|---|
| 1 | Download button | Spec: split button, chip opens Export dialog. Canvas: whole button links to the dialog. **Spec wins:** main button downloads immediately with the remembered settings; chip and Ctrl/Cmd+S open the dialog. (M6) |
| 2 | Blur vs annotations | Blur is computed from image pixels only and always renders **below** annotations. Annotations drawn under a blur stay visible. Helper copy will say so. (M5) |
| 3 | Fonts in extension pages | Geist bundled via Fontsource (no `public/fonts`). The `@import` of Google Fonts in `design/tokens.css` is dropped in `src/styles/tokens.css`. |
| 4 | Fonts in content-script overlays | System font stack. A page-level `@font-face` would need `web_accessible_resources` with broad matches. (M2) |
| 5 | Tokens | `src/styles/tokens.css` adds an "Extension tokens" block (scrim, overlay pill colours, switch-off grey) and semantic `--pf-c-*` aliases so components theme in light and dark. `design/` is untouched. **For the UX lead:** consider adding these to `design/tokens.css`. |
| 6 | Source layout | `srcDir: src` (so `src/entrypoints`, `src/lib`, `src/ui`, `src/styles`); `public/` stays at the repo root (WXT default). |
| 7 | ESLint 9, TypeScript 6.0 | `eslint-plugin-jsx-a11y` supports ESLint ≤ 9; `typescript-eslint` supports TS < 6.1. ESLint 9.39.5 is flagged *deprecated* by pnpm; revisit when jsx-a11y supports ESLint 10. |
| 8 | Offscreen document | Not created in M0 (no code needs it yet). Added in M2. |
| 9 | UI playground | Gated on `import.meta.env.DEV` or `MODE === 'e2e'`; excluded from the store build and checked by `check-manifest`. |

### Decisions for later milestones (agreed in the M0 review)

- **Fractional DPR:** read the real `scrollTop` after each scroll; derive scale from `bitmap.width / innerWidth`, not `devicePixelRatio`. (M3)
- **Tab switching mid-capture:** check `tab.active` and `windowId` before every frame; abort and restore. (M3)
- **Service worker death:** content script restores page state on port disconnect and `pagehide`. (M3)
- **Inner-scroll pages:** crop each frame to the scroller's client rect; output is the scroller's content. (M3)
- **Frames between contexts:** written to IndexedDB, messages carry IDs only; data URLs decoded manually (no `fetch`). (M2)
- **Export:** runs in the editor page with Konva per-slice `toCanvas`; the offscreen document handles the direct path (no annotations). (M6)
- **Effects:** blur/pixelate/redact as pure RGBA-buffer functions in `src/lib/editor/effects.ts`, shared by preview and export, with a floor on strength. (M5)
- **History:** 20 items and a ~500 MB cap (LRU); thumbnails rendered with blur applied. (M2/M7)
- **PDF:** "one tall page" is scaled so height ≤ 14,400 pt; A4/Letter use 24 pt margins on each side. (M6)
- **Capture cap:** 32,000 *device* px and ~200M px area; the editor notice states both device and CSS px. (M3)
- **Restricted pages from a shortcut:** badge + tooltip, no `notifications` permission. (M2)

## Open items / to verify

- **M1, manual:** with the real toolbar popup, confirm `tabs.query` returns the page URL (activeTab grants it on click). Headless tests can't click the toolbar, so the URL is injected in e2e. If a normal page ever shows the restricted notice, that assumption is wrong.
- Popup copy uses straight apostrophes exactly as written in the spec.

- Offscreen document lifetime for reason `BLOBS`: not hit in tests (documents lived for the whole test); watch it in manual QA of a very long capture.
- `site/privacy.html` (M8) must carry the same history sentence now in `docs/06-PRIVACY-POLICY.md` (added in M1: local history keeps the original capture so it can be re-edited; thumbnails show blur applied; clearing history deletes it). Owner: please read the wording.
- Site: self-host Geist instead of the Google Fonts `@import` in `docs/05-WEBSITE.md` (visitor IPs would reach Google, contradicting the privacy policy). (M8)

## Placeholders still visible

Web Store URL · GitHub Pages URL. None are in code yet.

## Environment notes

- Node 26.13.1 locally; `.nvmrc` pins 22 for CI. pnpm 12.26.0 (`packageManager` pinned).
- Playwright's cached Chromium on this machine was missing `chrome.dll`; fixed with `pnpm exec playwright install --force chromium`.
- Nested `pnpm run` calls fail with the npm-installed pnpm shim on this Windows setup, so `package.json` scripts call tools directly instead of chaining `pnpm …`.
