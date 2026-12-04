# Kickoff prompt — paste into Claude Code

```
You're the lead engineer on Pagefall, a Chrome MV3 extension: full-page, visible-area and region screenshots → an editor to annotate, draw and blur/pixelate/redact → export PNG, JPEG or PDF. It is completely free: no payments, plans, licenses, accounts or locked features, and it makes no network requests. There's also a static product page + privacy policy for GitHub Pages in /site.

The UI/UX lead's handoff is in this repo:
- CLAUDE.md — standing rules (follow them every session)
- docs/01-PRD.md — scope, acceptance criteria
- docs/02-DESIGN-SPEC.md — screen-by-screen UI spec, shortcuts, a11y
- docs/03-ARCHITECTURE.md — stack, MV3 surfaces, capture/stitch algorithm, limits, export
- docs/04-BUILD-PLAN.md — milestones M0–M8 with done-checks
- docs/05-WEBSITE.md and docs/06-PRIVACY-POLICY.md — site spec and final policy text
- design/tokens.css + tokens.json — design tokens
- Visual reference (Claude Design canvas): https://claude.ai/artifact/7qjmY1ohBYiUJTBBk7KQoQ

Step 1 — orient (no code yet):
1. Read every file above.
2. This is a brand-new project: the repo holds only CLAUDE.md, docs/ and design/. Build everything from scratch.
3. List anything in the docs that is ambiguous, contradictory, or risky (Chrome API limits, canvas size limits, Web Store review), with your recommended decision for each.
4. Propose the M0 file tree and the exact dependencies with versions.
Then stop and wait for my go-ahead.

Step 2 — after I approve, build milestone by milestone following docs/04-BUILD-PLAN.md. For each milestone: implement, add/adjust tests, run pnpm typecheck && pnpm test && pnpm build, update docs/PROGRESS.md, make a local commit, and stop with a short summary: what's done, how to try it (exact steps in chrome://extensions → Load unpacked), screenshots/notes on anything that deviates from the design, and open questions. Don't push; I push.

Non-negotiables: design tokens only; no <all_urls>; no remote code, fonts or analytics in the extension; overlays never appear in captures; page state always restored; blur/redact flattened into exported pixels in every format; no payments, licenses, gating, upsells or network calls; leave the [YOUR LEGAL NAME] placeholder visible.
```
