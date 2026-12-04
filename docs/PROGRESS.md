# Pagefall — Progress

## Status

| Milestone | State |
|---|---|
| M0 Scaffold | Done |
| M1 Popup | **Done** — awaiting review |
| M2 Visible + region capture | Next |
| M3 Full-page capture | — |
| M4 Editor shell | — |
| M5 Annotation tools + blur | — |
| M6 Export | — |
| M7 Options, polish, release prep | — |
| M8 Website | — |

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
- **Region Copy:** written from the content script on the button click; verify in M2, fallback is opening the editor. (M2)
- **Restricted pages from a shortcut:** badge + tooltip, no `notifications` permission. (M2)

## Open items / to verify

- **M1, manual:** with the real toolbar popup, confirm `tabs.query` returns the page URL (activeTab grants it on click). Headless tests can't click the toolbar, so the URL is injected in e2e. If a normal page ever shows the restricted notice, that assumption is wrong.
- Popup copy uses straight apostrophes exactly as written in the spec.

- WXT: runtime-registered content scripts and a closed-mode Shadow DOM UI (M2).
- Whether a specific host pattern satisfies `captureVisibleTab` for the e2e build (M2/M3 spike). If not, e2e covers the pure-logic paths and capture is covered by manual QA.
- Offscreen document lifetime for reason `BLOBS` (M2).
- `site/privacy.html` (M8) must carry the same history sentence now in `docs/06-PRIVACY-POLICY.md` (added in M1: local history keeps the original capture so it can be re-edited; thumbnails show blur applied; clearing history deletes it). Owner: please read the wording.
- Site: self-host Geist instead of the Google Fonts `@import` in `docs/05-WEBSITE.md` (visitor IPs would reach Google, contradicting the privacy policy). (M8)

## Placeholders still visible

`[YOUR LEGAL NAME]` (privacy policy) · Web Store URL · GitHub Pages URL. None are in code yet.

## Environment notes

- Node 26.13.1 locally; `.nvmrc` pins 22 for CI. pnpm 12.26.0 (`packageManager` pinned).
- Playwright's cached Chromium on this machine was missing `chrome.dll`; fixed with `pnpm exec playwright install --force chromium`.
- Nested `pnpm run` calls fail with the npm-installed pnpm shim on this Windows setup, so `package.json` scripts call tools directly instead of chaining `pnpm …`.
