# Pagefall — Claude Code handoff

Pagefall is a Chrome (Manifest V3) extension that captures **full web pages** (plus visible area and region), opens the capture in an editor to **annotate, draw and blur/redact**, and exports to **PNG, JPEG or PDF**. **Completely free** — no payments, plans, licenses or locked features, and no network requests. Marketing + privacy site on GitHub Pages.

## Design source of truth

Design canvas (Claude Design): https://claude.ai/artifact/7qjmY1ohBYiUJTBBk7KQoQ

| Artboard                      | What it specifies                                                                            |
| ----------------------------- | -------------------------------------------------------------------------------------------- |
| Popup (Extension UI page)     | 400×600 action popup: mode tiles, format picker, editor toggle, CTA, recent captures, footer |
| Capture overlay               | In-page progress pill + progress rail (full page) and region-select overlay                  |
| Editor                        | 1440×900 dark editor: tool rail, canvas with minimap, context panel, layers                  |
| Export dialog                 | Format cards, JPEG quality, PDF page layout, resolution, filename, size estimate             |
| Product page (Website page)   | Landing page for GitHub Pages                                                                |
| Privacy policy (Website page) | Full policy text — copy also lives in `docs/06-PRIVACY-POLICY.md`                            |

The written spec in `docs/02-DESIGN-SPEC.md` + `design/tokens.css` is what Claude Code builds from; the canvas is the visual reference.

## Files

```
README.md                  ← you are here
CLAUDE.md                  ← drop into the repo root; standing rules for Claude Code
KICKOFF_PROMPT.md          ← paste into Claude Code to start
docs/01-PRD.md             ← scope, user stories, acceptance criteria
docs/02-DESIGN-SPEC.md     ← screen-by-screen UI spec, states, shortcuts, a11y
docs/03-ARCHITECTURE.md    ← MV3 architecture, capture algorithm, limits, export
docs/04-BUILD-PLAN.md      ← milestones M0–M8 with done-checks
docs/05-WEBSITE.md         ← GitHub Pages site spec + deploy
docs/06-PRIVACY-POLICY.md  ← final privacy policy text (legal name filled in)
design/tokens.css          ← CSS variables (light + editor dark)
design/tokens.json         ← same tokens as JSON
```

## Before you start — fill these in

- ~~`[YOUR LEGAL NAME]`~~ done: Achintha Dilesha
- Chrome Web Store listing URL (after first upload)
- GitHub Pages URL (for privacy policy link in the Web Store listing)

## How to use

1. Create (or open) the repo, copy this folder's contents into it (keep `docs/` and `design/`; put `CLAUDE.md` at the root).
2. Open Claude Code in the repo and paste `KICKOFF_PROMPT.md`.
3. Claude Code works milestone by milestone (`docs/04-BUILD-PLAN.md`) and stops for your review after each.
