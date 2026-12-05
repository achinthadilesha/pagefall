# Chrome Web Store listing

Everything to paste into the developer dashboard. Placeholders in `[BRACKETS]` are for the owner to fill in.

## Name
Pagefall — Full Page Screenshot & Annotate

## Short description (≤ 132 characters)
Capture the whole page, annotate it, blur what is sensitive, save as PNG, JPEG or PDF. Free and on-device.

(104 characters.)

## Detailed description
Pagefall captures a whole web page, not just the part you can see, and opens it in an editor where you can mark it up before you save it.

- Capture the full page, the visible area or a region you select.
- Annotate with arrows, rectangles, ellipses, pen, highlighter, text and numbered steps.
- Blur, pixelate or redact anything sensitive. The effect is baked into the pixels of every file you export, so it can't be undone.
- Crop, zoom and undo as much as you need.
- Save as PNG, JPEG or PDF (one tall page, A4 or Letter), or copy the image to your clipboard.
- Reopen recent captures and keep editing them.

Pagefall is completely free. No accounts, no payments, no watermarks, no limits. It works on your device and never sends your screenshots anywhere. The extension makes no network requests.

## Single purpose
Capture screenshots of web pages, let the user annotate and blur them, and save them as image or PDF files.

## Category
Productivity

## Permission justifications
Copy these into the "Privacy practices" tab.

| Permission | Why it is needed |
|---|---|
| `activeTab` | Capture the tab the user clicked Pagefall on, only after they start a capture. |
| `scripting` | Scroll the page for a full-page capture and show the region-selection overlay. Injected only after the user starts a capture. |
| `downloads` | Save exported PNG, JPEG and PDF files to the user's computer. |
| `clipboardWrite` | Copy a capture to the clipboard when the user clicks Copy. |
| `storage` | Keep the user's settings. |
| `unlimitedStorage` | Keep recent captures on the device so they can be reopened and edited. |
| `offscreen` | Stitch large captures and encode exports in the background without a visible page. |

No host permissions. Pagefall does not request `<all_urls>`.

## Privacy practices tab
- Data collected: **none**. Leave every "data type" box unticked.
- Certify: not sold to third parties; not used for unrelated purposes; not used for creditworthiness or lending.
- Remote code: **No**.
- Privacy policy URL: `https://achinthadilesha.github.io/pagefall/privacy.html`
- Homepage URL: `https://achinthadilesha.github.io/pagefall/`
- Support email: apps@dilesha.com

## Images (in `store/`)
Regenerate with `pnpm build:e2e`, then `STORE_ASSETS=1 pnpm exec playwright test store-assets.spec.ts` (delete the old files first so renamed ones don't linger).

| File | Size | Shows |
|---|---|---|
| `screenshots/1-popup.png` | 1280×800 | Popup |
| `screenshots/2-select-region.png` | 1280×800 | Region selection overlay |
| `screenshots/3-progress.png` | 1280×800 | Full-page capture progress window |
| `screenshots/4-editor-blur.png` | 1280×800 | Editor with blur and annotations |
| `screenshots/5-export.png` | 1280×800 | Export dialog |
| `screenshots/6-editor-dark.png` | 1280×800 | Editor in dark mode (spare; the store takes five) |
| `screenshots/7-settings.png` | 1280×800 | Settings (spare) |
| `screenshots/8-website.png` | 1280×800 | Website hero (spare) |
| `promo-440x280.png` | 440×280 | Small promo tile |
| `marquee-1400x560.png` | 1400×560 | Marquee promo tile (optional) |

Upload 1–5 as the screenshots.

The extension icon is `public/icon/128.png`.

## Manual QA checklist
Run on the production build (`pnpm build`, load `.output/chrome-mv3` unpacked) before each submission.

- [ ] Long news article: full-page capture is complete, sticky header appears once, no overlay in the image.
- [ ] Infinite-scroll feed: capture stops at the cap with a notice in the editor.
- [ ] App with an inner scroll area: the scroll area is captured, not just the outer page.
- [ ] Page with a sticky header and a cookie banner: each appears once, at the top or bottom where it belongs.
- [ ] Dark-mode site: colours match the page.
- [ ] 4K display at 150% scaling: output is sharp; 1× and 2× sizes are right.
- [ ] Slow network with lazy images: images below the fold are loaded in the capture.
- [ ] Press Esc mid-capture: page scroll position and styles are exactly as before.
- [ ] Start a capture while another tab is active: fails with a clear message, nothing is left behind.
- [ ] Restricted pages (`chrome://`, Web Store): popup explains why capture is unavailable.
- [ ] Blur, pixelate and redact on text: open the exported PNG, JPEG and PDF and confirm the text can't be read or selected.
- [ ] Region → Copy: paste into a chat or document.
- [ ] Turn "Open editor after capture" off: capture saves to Downloads and the toolbar icon shows a check mark.
- [ ] Clear all captures in Settings: History and Recent are empty.
- [ ] Full-page capture: the progress window opens beside the page, shows the page filling in, and closes by itself when the editor opens. Try it on a second monitor and with the browser maximised.
- [ ] Click Cancel, press Esc in the progress window, and close the window mid-capture: the page scroll position and styles are restored each time.
- [ ] Switch the OS between light and dark: popup, settings, history, editor and progress window all follow.
- [ ] Keyboard only: every control reachable, focus ring visible, Esc closes dialogs.
- [ ] DevTools console is empty on popup, editor, settings and history.
- [ ] No network requests from any extension page (DevTools → Network).
