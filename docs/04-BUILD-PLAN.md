# Pagefall — Build Plan

Work one milestone at a time. At the end of each: run `pnpm typecheck && pnpm test && pnpm build`, update `docs/PROGRESS.md` (what's done, what's next, open questions), commit with a conventional message, and **stop for review**.

## M0 — Scaffold (½ day)
- WXT + React + TS strict, pnpm, ESLint + Prettier, Vitest, Playwright config.
- Copy `design/tokens.css` into `src/styles/`, bundle Geist fonts locally, base reset.
- Manifest per Architecture (permissions, commands, icons placeholder from logo SVG at 16/32/48/128).
- Shared UI kit in `src/ui/`: Button (primary/secondary/ghost), IconButton, Segmented, Switch, Kbd, Tile, Badge, Dialog, Slider, Checkbox, TextField.
- ✅ Done when: `pnpm dev` loads the extension; a `/ui` playground route in the options page renders every component in light and dark.

## M1 — Popup (½ day)
- Build popup exactly per Design Spec §1 with mocked capture actions. Settings persisted in `chrome.storage.local`.
- Restricted-page detection (`chrome://`, `chrome-extension://`, `https://chromewebstore.google.com`, `https://chrome.google.com/webstore`, `view-source:`, PDF viewer).
- ✅ Popup matches the canvas pixel-for-pixel at 400×600; keyboard-only operable.

## M2 — Visible + region capture (1 day)
- Service worker orchestration, offscreen document, content-script region overlay (Shadow DOM) per Spec §2b.
- Capture store in IndexedDB; opens editor tab with a plain image viewer (temporary).
- ✅ Visible and region captures are pixel-exact at DPR 1 and 2; overlay never appears in output.

## M3 — Full-page capture (2 days)
- `planFrames`, scroll target detection, sticky/fixed handling, lazy images, throttling, cancel/restore, tiles, truncation flag.
- Progress pill + rail per Spec §2a.
- ✅ All E2E fixtures pass (see Architecture §Testing). Restore always runs.

## M4 — Editor shell (1½ days)
- Layout per Spec §3: header, tool rail, Konva canvas with tiles, zoom/pan, fit width, minimap, status bar, side panel scaffold, layers list.
- ✅ A 30,000 px capture scrolls smoothly (no full-image canvas), zoom 10–400% around cursor.

## M5 — Annotation tools + blur (2 days)
- Arrow, rect, ellipse, pen, highlighter, text, step (auto-number), crop, select/transform, delete, nudge, undo/redo, per-tool remembered style.
- Blur / pixelate / redact with live strength; layers sync.
- ✅ Every AC in PRD US-4 and US-5 passes. Annotations persist with the capture and reload on reopen.

## M6 — Export (1½ days)
- Export dialog per Spec §4; PNG/JPEG/PDF (tall, A4, Letter), 1×/2×, filename template, remember settings, size estimate, Copy to clipboard.
- ✅ Blur regions are unrecoverable in all three formats (unit test: exported pixels in blur rect ≠ source pixels; PDF contains only images). Direct export path when "Open editor after capture" is off.

## M7 — Options page, polish, release prep (1 day)
- Options page per Spec §5, history view ("See all"), empty states, error toasts, reduced motion, focus rings.
- Web Store assets: 128 icon, 5 screenshots at 1280×800 (popup, overlay, editor with blur, export, website hero), 440×280 promo tile, short description (≤132 chars), single-purpose statement, permission justifications (copy from privacy policy §Browser permissions). Declare "no data collected" in the Web Store privacy practices tab.
- Manual QA: long news article, infinite-scroll feed (stops at cap), SPA with inner scroll, page with sticky header + cookie banner, dark-mode site, 4K display at 150% scaling, slow network lazy images, cancel mid-capture, capture while another tab is active (should fail gracefully).
- `pnpm zip` produces the store upload.
- ✅ Zero console errors; Lighthouse-style a11y pass on popup/options; `docs/PROGRESS.md` lists anything deferred.

## M8 — Website (½ day, can run in parallel after M1)
See `docs/05-WEBSITE.md`.
