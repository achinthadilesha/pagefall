# CLAUDE.md — Pagefall

Pagefall: Chrome MV3 extension — full-page / visible / region screenshots → editor (annotate, draw, blur/pixelate/redact) → PNG / JPEG / PDF. **Completely free**: no payments, plans, licenses, accounts or locked features. Marketing + privacy site in `/site` on GitHub Pages.

## Read first
`docs/01-PRD.md` (scope, ACs) → `docs/02-DESIGN-SPEC.md` (UI) → `docs/03-ARCHITECTURE.md` (how) → `docs/04-BUILD-PLAN.md` (order). Visual reference: https://claude.ai/artifact/7qjmY1ohBYiUJTBBk7KQoQ. If docs and canvas disagree, the written spec wins; note the conflict in `docs/PROGRESS.md`.

## Stack (fixed)
WXT · TypeScript strict · React 19 · Konva/react-konva · pdf-lib · idb · lucide-react · CSS modules + `src/styles/tokens.css` · Vitest · Playwright · pnpm.

## Commands
- `pnpm dev` — run with hot reload (Chromium)
- `pnpm build` / `pnpm zip` — production build / Web Store zip
- `pnpm typecheck` · `pnpm lint` · `pnpm test` · `pnpm e2e`

## Rules
- Work milestone by milestone; after each: typecheck + test + build green, update `docs/PROGRESS.md`, commit (conventional commits), **stop and summarise for review**. Don't push — the owner pushes.
- Use design tokens only (`var(--pf-…)`); no raw hex in components.
- No `<all_urls>`, no remote code/CDNs/fonts in extension pages, no analytics, **no network calls at all**. Any new permission or host must be justified in `docs/PROGRESS.md` **and** reflected in `docs/06-PRIVACY-POLICY.md` + `site/privacy.html`.
- Content-script UI lives in a closed Shadow DOM and must be hidden during every `captureVisibleTab`.
- Always restore page scroll/styles in `finally`.
- Blur/redact must be flattened into exported pixels in every format. Never export PDFs with vector text or hidden layers.
- No feature gating, trials, upsells, watermarks or usage limits anywhere. Don't add payment or license code.
- Real buttons/inputs/labels, `aria-label` on icon buttons, visible focus ring, contrast ≥ 4.5:1.
- Pure logic (frame planning, stitching math, pagination, filenames) goes in `src/lib/**` with unit tests.
- Keep copy as written in the spec (short, verb-first, no exclamation marks).

## Placeholders to leave visible until the owner fills them
Web Store URL, GitHub Pages URL. (The legal name is set: Achintha Dilesha.)
