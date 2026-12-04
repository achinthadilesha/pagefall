# Pagefall — Website (GitHub Pages)

Static site, no framework, no JS needed except `<details>` (native). Lives in `/site` in the same repo, deployed with a GitHub Actions Pages workflow (`actions/upload-pages-artifact` + `actions/deploy-pages`) on pushes to `main` that touch `site/**`.

```
site/
  index.html        product page (canvas: Website › Product page)
  privacy.html      privacy policy (canvas: Website › Privacy policy; text: docs/06-PRIVACY-POLICY.md)
  terms.html        terms of service — placeholder page with heading + "Coming soon" until written
  assets/
    styles.css      imports ../../design tokens (copy tokens.css in, the site may use the Google Fonts @import)
    logo.svg, og-image.png (1200×630), favicon.svg, apple-touch-icon.png
```

## Requirements
- Exact layout, copy and order from the canvas. Max content width 1200px; fluid; stacks cleanly at 375px.
- Sections (index): nav (Features, FAQ, Privacy, **Add to Chrome**) · hero (H1 "The whole page. / Not just the screen.", visual) · 3-step strip · 6-feature grid · dark blur/redact spotlight (before/after) · "Free. Every feature." band ($0 / 0 accounts / 0 watermarks / 0 bytes sent to a server) · FAQ (4 `<details>`) · final CTA · footer (Privacy, Terms, support email).
- The hero visual and blur demo are pure HTML/CSS (as on the canvas) — no screenshots needed for v1; swap in real screenshots later.
- All "Add to Chrome" links point to one constant: the Web Store listing URL (use `#` until published).
- SEO: `<title>Pagefall — Full-page screenshots, annotate & blur for Chrome</title>`, meta description, Open Graph + Twitter card, canonical URL, `lang="en"`.
- No analytics, no cookies (matches the privacy policy).
- Accessibility: semantic landmarks, skip link, focus styles, contrast as tokens.

## Web Store listing needs
- Privacy policy URL → `https://<user>.github.io/<repo>/privacy.html`
- Homepage URL → `https://<user>.github.io/<repo>/`
- Support email → achintha.dilesha@gmail.com
