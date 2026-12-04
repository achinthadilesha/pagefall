# Pagefall — Product Requirements (v1.0)

## One-liner
Capture the whole page, mark it up, hide what's sensitive, save as PNG/JPEG/PDF — in two clicks, all on-device.

## Target users
- Developers & QA filing bug reports (need annotations + redaction of emails/tokens)
- Designers & PMs sharing long pages for feedback
- Support / ops teams documenting flows with numbered steps
- Anyone saving a long article, receipt or dashboard as a PDF

## Principles
1. **Two clicks to a file.** Popup → Capture → (editor) → Download. Defaults are remembered.
2. **On-device.** No uploads, no analytics, no account, no network requests at all.
3. **Redaction you can trust.** Blur/pixelate/redact are flattened into exported pixels.
4. **Never capture our own UI.** Overlays are hidden during every frame grab.

## Pricing
**Completely free.** Every feature below is available to everyone, with no plans, payments, licenses, trials, usage limits, upsells or watermarks. Don't build any gating or payment code.

Feature set: visible-area, region and full-page capture · annotate (arrow, rectangle, ellipse, pen, highlighter, text, step numbers) · blur / pixelate / redact · crop · export PNG / JPEG / PDF at 1× / 2×, PDF as one tall page or split into A4 / Letter · copy to clipboard · recent captures (local).

## User stories & acceptance criteria

### US-1 Visible capture
As a user I click the toolbar icon, choose **Visible area**, click Capture.
- AC: The editor opens in a new tab within 1 s with a pixel-exact image at device pixel ratio.
- AC: If "Open editor after capture" is off, the file downloads immediately in the selected format.

### US-2 Region capture
- AC: An overlay dims the page; drag creates a selection with 4 corner handles and a live **device-pixel** size badge (e.g. `960 × 464`).
- AC: Enter = capture, Esc = cancel, arrow keys nudge 1 px (Shift = 10 px). Mini toolbar below selection: Cancel · Copy · Capture.
- AC: The overlay itself never appears in the output.

### US-3 Full-page capture
- AC: Page scrolls top→bottom, frames are stitched with no seams/duplicated rows; sticky/fixed headers appear **once** (top), not repeated per frame.
- AC: Progress pill shows `n / total` frames, page px size, and "Esc cancel". Esc restores the original scroll position and styles.
- AC: Original scroll position and all modified styles are restored after capture (success, error or cancel).
- AC: Pages taller than the max (see Architecture §Limits) are captured up to the limit and the user is told in the editor ("Captured the first 32,000 px").
- AC: Works on pages whose scroll container is not `document.scrollingElement` (e.g. app shells with an inner scrolling `<main>`): detect the largest scrollable element.
- AC: Restricted pages (`chrome://`, Chrome Web Store, built-in PDF viewer, `view-source:`) show an inline message in the popup instead of failing silently.

### US-4 Annotate & draw
- AC: Tools: Select (V), Crop (C), Arrow (A), Rectangle (R), Ellipse (O), Draw/pen (P), Highlighter (H), Text (T), Step number (N), Blur (B).
- AC: Every annotation is selectable, movable, resizable, deletable; colour/stroke editable after creation.
- AC: Step numbers auto-increment (1, 2, 3…) and renumber when one is deleted.
- AC: Undo/redo (Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z) for every action, ≥100 steps.
- AC: Layers list mirrors annotations top→bottom, with hide toggle and selection sync.

### US-5 Blur / redact
- AC: Blur tool drags a rectangle; style = Blur | Pixelate | Redact (solid fill); strength 0–100.
- AC: Effect is computed from the underlying image pixels and is visible live.
- AC: In every export format the original pixels under a blur/redact are **unrecoverable** (no hidden layers, no PDF annotations — flattened raster).

### US-6 Export
- AC: Export dialog: format cards (PNG / JPEG / PDF), JPEG quality (40–100, default 90), resolution 1×/2× (raster), PDF layout (One tall page / Split A4 / Split Letter), filename (default `{host}-{page-title-slug}-{YYYY-MM-DD}`), "Include annotations (blur always applied)", "Remember these settings", estimated size.
- AC: Download uses `chrome.downloads`; Copy puts a PNG on the clipboard.
- AC: Split PDFs never cut through a line of text if avoidable: break at the nearest low-detail row within ±60 px of the page boundary (nice-to-have; plain cuts acceptable in v1.0).

### US-7 Recent captures
- AC: Last 20 captures kept locally (IndexedDB) with thumbnails; popup shows the latest 2; "See all" opens a history view in the editor tab. Setting to disable/clear.

### US-8 Settings (options page)
Default format, JPEG quality, resolution, open-editor toggle, filename template, shortcuts link (`chrome://extensions/shortcuts`), keep history toggle + clear, links to privacy policy / support.

## Non-goals for v1.0
Payments or paid tiers, cloud upload/share links, video recording, OCR, auto-detect sensitive text, Firefox/Safari, team plans.

## Success metrics (manual, no telemetry)
Web Store rating ≥ 4.5, weekly users (Web Store dashboard), support email volume.
