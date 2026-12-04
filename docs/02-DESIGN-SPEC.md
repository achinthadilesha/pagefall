# Pagefall — Design Spec (from the UI/UX lead)

Visual reference: https://claude.ai/artifact/7qjmY1ohBYiUJTBBk7KQoQ (Extension UI page + Website page).
Tokens: `design/tokens.css`. Use tokens, never raw hex in components.

**Look — "Ink & Cobalt":** precise tool chrome. Light popup & overlays, always-dark editor so screenshots pop. One action colour (cobalt). No plan badges or upsells anywhere — the product is free. No gradients, no emoji, inline stroke icons (1.75–2px, round caps) — use `lucide-react` icons where they match; the logo mark is custom (see §Logo).

---

## 1. Popup — 400 × 600 (max Chrome popup height)

Structure top→bottom:

1. **Header (56px, bottom border `--pf-line-soft`)**: logo mark 28px (cobalt rounded-8 square, white glyph) · "Pagefall" 16/650 · spacer · History icon button · Settings icon button (36px, `aria-label`s).
2. **Main (padding 14px 16px, gap 14px)**
   - Section label "CAPTURE" (11px, 600, uppercase, +0.06em, `--pf-muted`).
   - **Mode tiles**: 3-column grid, gap 8, tile 96px tall, radius 12, padding 10. Content: icon (22px) top-left, name 13/600, shortcut `kbd` chip bottom.
     - Unselected: 1px `--pf-line`, white. Selected: 1.5px cobalt, `--pf-cobalt-tint` bg, cobalt-hover text/icon. `aria-pressed`.
   - "SAVE AS" label + right-aligned "Quality 90%" only when JPEG.
   - **Format segmented control**: track `--pf-fill` radius 10 padding 4, three 32px items radius 7; selected = white + `--pf-shadow-seg`; `role=radiogroup`.
   - **Toggle row (40px)**: "Open editor after capture" + 40×24 switch (`role=switch`).
   - **Primary CTA 48px** cobalt, radius 10, camera icon + label that follows mode: "Capture full page" / "Capture visible area" / "Select a region".
   - "RECENT" label + "See all" link; 2 rows (44px): 32×40 thumbnail, name (ellipsis), meta `W × H · time`, format chip (mono 10.5).
3. **Footer (44px, top border)**: "Processed on your device" (muted) · "Keyboard shortcuts" link (opens `chrome://extensions/shortcuts`).

States: restricted page (chrome://, Web Store, PDF viewer) → replace tiles' area with an inline notice card: "Chrome doesn't allow capturing this page." + disabled CTA. Capturing in progress → close popup immediately (overlay takes over).

Keyboard: tiles and segments are focusable; Enter on CTA captures. Commands (manifest `commands`): `Alt+Shift+F` full page, `Alt+Shift+V` visible, `Alt+Shift+S` region (user-rebindable).

## 2. Capture overlays (content script, Shadow DOM, `all: initial`)

### 2a. Full-page progress pill
- Fixed, top 16px, centered, 340px wide, ink `#15171C` bg, radius 14, padding 12/14, `--pf-shadow-pop`, z-index max.
- Row 1: spinner (cobalt-soft) · "Capturing full page" 13.5/600 · `6 / 14` mono muted-light.
- Row 2: 4px progress bar (track `#2E333D`, fill `#5B78FF`).
- Row 3: "Hiding sticky headers · 1440 × 9,240 px" · `Esc` kbd "cancel".
- Right edge progress rail: 6px wide, full height minus 32, ink 10% track, cobalt fill.
- **Both elements are hidden (`visibility:hidden`) before each `captureVisibleTab` and shown after.**
- `role=status`, `aria-live=polite` text updates.

### 2b. Region select
- Full-viewport dim `rgba(15,17,21,.55)` with the selection cut out (box-shadow spread technique or 4 rects).
- Hint pill top-center: "Drag to select · **Enter** capture · **Esc** cancel".
- Selection: 1.5px white border + 1px dashed cobalt outline, 4 square handles (9px, white, cobalt border).
- Size badge above top-left: cobalt bg, mono 11.5, device px (`css × devicePixelRatio`).
- Mini toolbar under bottom-right (flips above if no room): ink bg radius 10 padding 5; buttons 32px: Cancel (ghost), Copy (`#2E333D`), Capture (cobalt).
- Crosshair cursor before drag; selection is movable by dragging inside.

## 3. Editor — full tab, 1440 × 900 reference (responsive ≥ 1024 wide)

Grid: header 56 / body (tool rail 64 | canvas flex | side panel 280) / status bar 32. Dark tokens (`.pf-dark`).

- **Header**: logo · title (page title, editable on click) + mono meta `W × H px · full page · captured HH:MM` · centered group: Undo, Redo (disabled = `--pf-disabled`), divider, Zoom − / `50%` / +, "Fit width" · right: **Copy** (secondary raised) · **Download** split button (cobalt) with format chip `PNG ▾` → opens Export dialog.
- **Tool rail**: 44px buttons radius 10, gap 4; groups separated by 28px divider: [Select, Crop] · [Arrow, Rectangle, Ellipse, Draw, Highlighter, Text, Step] · [Blur]. Active = cobalt bg white icon. Tooltips: name + shortcut.
- **Canvas**: backdrop `--pf-bg`; image centered with 28px top margin and subtle shadow; pans with Space+drag or scroll; Ctrl/Cmd+scroll zooms around cursor; zoom steps 10–400%, default "fit width" capped at 100%.
- **Minimap** (top-right of canvas, 56×300, only when image height > 2× viewport): page thumbnail + cobalt viewport box; click/drag to jump.
- **Selection chrome**: 1.5px dashed cobalt bounding box + 8px white square handles; for blur objects a mono label `Blur · 60` above the right edge.
- **Side panel** (padding 16, gap 18): title = current tool name + shortcut chip; contextual controls:
  - Arrow/Rect/Ellipse/Pen/Highlighter: Color swatches (6, 28px circles; selected = 2px white ring + cobalt outer ring), Stroke segmented Thin 2 / Medium 4 / Bold 8 px (highlighter: 12/20/32 at 40% opacity).
  - Text: colour, size field (12–72, default 16), "Label bg" toggle (filled pill behind text).
  - Step: colour; numbers render as 26px circles with 2px white ring.
  - Blur: Style segmented Blur | Pixelate | Redact; Strength slider 0–100 (blur radius = strength/100 × 24 px @1×; pixelate block = 4 + strength/100 × 28 px); helper copy "Blur is baked into exported pixels…".
  - Crop: aspect Free / 16:9 / 4:3 / 1:1, Enter applies, Esc resets.
  - Select: hint copy.
  - Divider, then **Layers** list (34px rows: colour dot, name, eye button). Selected row = `--pf-selected-cobalt`.
- **Status bar**: mono `W × H` · "Viewing a – b px" · right: "Hold Space to pan · Ctrl + scroll to zoom".
- Default annotation colour: `--pf-ann-red`; remember last colour/stroke per tool.

Editor shortcuts: V C A R O P H T N B (tools), Ctrl/Cmd+Z / Shift+Z, Delete/Backspace remove, arrows nudge (Shift ×10), Ctrl/Cmd+C copies image (when nothing selected), Ctrl/Cmd+S opens Export, Ctrl/Cmd+0 fit, Ctrl/Cmd+1 100%, Esc deselect / cancel tool.

## 4. Export dialog — 560 × 720 modal on dark
Title "Download capture" + close · **Format cards** 3-up, 72px, mono label + hint ("Lossless, sharp text" / "Smaller, for sharing" / "Print & documents"); selected = 1.5px cobalt + `--pf-selected-cobalt` · JPEG → Quality slider (40–100) · PDF → Page layout radio list (One tall page / Split into A4 pages / Split into Letter pages, with page count hint) · PNG/JPEG → Resolution segmented `1× · 1440 px wide` / `2× · 2880 px wide` (2× only when the capture DPR allows; otherwise hidden) · File name input (mono) with extension suffix cell · Checkboxes: "Include annotations (blur always applied)" — unchecking drops arrows/shapes/text/steps but **blur/redact are always flattened in**; "Remember these settings" · Footer: "Estimated size **6.8 MB**" · Cancel · Download `.ext`.

## 5. Options page (not drawn — follow popup styling, light, max-width 720)
Sections: Capture defaults · Export defaults · Editor · History & storage · About (version, privacy policy, support email). Same controls/tokens as popup.

## 6. Website (GitHub Pages) — see `docs/05-WEBSITE.md`
Product page and privacy policy as drawn on the Website page of the canvas.

## Logo
28px cobalt rounded-8 square with a white stroke glyph: a page outline (top-right folded corner), two text lines, and a downward arrow leaving the bottom of the page — "the page falls". Export icon sizes 16/32/48/128 px (Web Store needs 128 with 16px transparent padding → 96px glyph). SVG path used in the designs:

```svg
<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M6 3h9l3 3v6"/><path d="M6 3v12"/><path d="M9 8h6M9 11h4"/><path d="M12 15v6M9 18l3 3 3-3"/>
</svg>
```

## Accessibility (non-negotiable)
- Real `<button>`, `<a>`, `<input>`, `<label>`; no clickable divs. Icon-only buttons have `aria-label`.
- Visible focus ring: 2px cobalt, 2px offset (on dark: cobalt-soft).
- Contrast ≥ 4.5:1 for text (tokens chosen to pass; don't lighten muted greys).
- Respect `prefers-reduced-motion`.
- Editor canvas: layers list is the accessible representation of annotations (keyboard select + delete).

## Copy tone
Short, plain, verb-first. "Capture full page", "Download PNG", "Chrome doesn't allow capturing this page." No exclamation marks.
