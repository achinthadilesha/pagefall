// All the words on the page. Privacy and terms wording is in src/legal/.
const store =
  'https://chromewebstore.google.com/detail/hafcbmccfjoocigbmihffdoiadfadhol?utm_source=item-share-cb';

export const site = {
  name: 'Pagefall',
  title: 'Pagefall — Full-page screenshots, annotate & blur for Chrome',
  description:
    'Capture the whole page, annotate it, blur what is sensitive, save as PNG, JPEG or PDF. Free and on-device.',
  storeUrl: store,
  themeColor: '#2b4eff',
  icon: 'assets/favicon.svg',
  logo: 'assets/logo.svg',
  ogImage: 'assets/og-image.png',
  email: 'apps@dilesha.com',
  copyright: '© 2026 Achintha Dilesha',
  nav: [
    { label: 'Features', href: '#features' },
    { label: 'How it works', href: '#how' },
    { label: 'FAQ', href: '#faq' },
  ],
  legal: [
    { label: 'Privacy', href: 'privacy.html' },
    { label: 'Terms', href: 'terms.html' },
  ],
  hero: {
    badge: 'Chrome extension · Free',
    lines: [
      { text: 'The whole page.', accent: false },
      { text: 'Not just the screen.', accent: true },
    ],
    lead: 'Capture a full page in one click, mark it up, blur what’s sensitive, and save it as PNG, JPEG or PDF. Everything happens on your device.',
    note: 'Free. No account. No tracking.',
    shot: 'editor-blur',
    alt: 'The Pagefall editor showing a full-page capture with a rectangle and arrow drawn on it and an email and card number blurred',
    chips: ['1280 × 2,427 px', 'Blur applied', 'PNG · JPEG · PDF'],
  },
  stats: [
    ['$0', 'to use'],
    ['0', 'accounts'],
    ['0', 'watermarks'],
    ['0 bytes', 'sent to a server'],
  ],
  story: {
    title: 'Three steps to a file',
    steps: [
      {
        title: 'Capture',
        text: 'Click the Pagefall icon, pick full page, visible area or region, and press Capture.',
        shot: 'popup',
        alt: 'The Pagefall popup with full page, visible area and region capture modes',
      },
      {
        title: 'Mark up',
        text: 'Add arrows, text and numbered steps. Blur or redact anything private.',
        shot: 'editor-blur',
        alt: 'The editor with a rectangle, an arrow and two blurred areas',
      },
      {
        title: 'Save',
        text: 'Download a PNG, JPEG or PDF, or copy the image to your clipboard.',
        shot: 'export',
        alt: 'The download window with PNG, JPEG and PDF choices and page layouts',
      },
    ],
  },
  features: {
    title: 'Everything you need, nothing you don’t',
    items: [
      {
        title: 'Full page, top to bottom',
        text: 'Scrolls and stitches the whole page, handles sticky headers so they appear once, and finds inner scroll areas in app-style sites.',
        icon: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
      },
      {
        title: 'Visible area or any region',
        text: 'Grab just what is on screen, or drag a box and press Enter. Copy a region straight to your clipboard.',
        icon: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3',
      },
      {
        title: 'Annotate',
        text: 'Arrows, rectangles, ellipses, pen, highlighter, text and numbered steps, with colours and sizes that stay as you left them.',
        icon: 'M5 19 19 5M19 5h-8M19 5v8',
      },
      {
        title: 'Blur, pixelate, redact',
        text: 'Hide emails, tokens and faces. The effect is applied to the pixels in every file you save, so it can’t be undone.',
        icon: 'M12 3s6 6.2 6 10.5a6 6 0 0 1-12 0C6 9.2 12 3 12 3Z',
      },
      {
        title: 'PNG, JPEG or PDF',
        text: 'Export at 1× or 2×. PDFs are one tall page, or split into A4 or Letter, and contain only pictures.',
        icon: 'M7 3h7l5 5v13H7zM14 3v5h5',
      },
      {
        title: 'Private by design',
        text: 'No account, no analytics, no network requests. Your screenshots never leave your computer.',
        icon: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
      },
    ],
  },
  gallery: {
    title: 'See it at work',
    items: [
      {
        shot: 'select-region',
        alt: 'Dragging a box over part of a pricing page, with Cancel, Copy and Capture buttons',
        caption: 'Select any region',
      },
      {
        shot: 'progress',
        alt: 'The capture progress window showing the page being stitched, frame 3 of 4',
        caption: 'Watch the page come together',
      },
      {
        shot: 'editor-dark',
        alt: 'The Pagefall editor in its dark theme',
        caption: 'A dark editor, if you like it that way',
      },
      {
        shot: 'settings',
        alt: 'Pagefall settings for default capture mode, format, resolution and file name',
        caption: 'Set it up once',
      },
    ],
  },
  faq: [
    [
      'Is Pagefall really free?',
      'Yes. Every feature is available to everyone. There are no accounts, payments or limits.',
    ],
    [
      'Does it upload my screenshots?',
      'No. Capturing, editing and exporting all happen in your browser. The extension makes no network requests.',
    ],
    [
      'Can someone recover what I blurred?',
      'No. Blur, pixelate and redact are applied to the pixels of the file you export, in PNG, JPEG and PDF alike.',
    ],
    [
      'How long a page can it capture?',
      'Up to 32,000 px tall. If a page is longer, Pagefall captures the first part and tells you in the editor.',
    ],
  ],
  finale: {
    title: 'Capture the whole page.',
    text: 'Free, every feature. No plans, trials, limits or watermarks, and it will stay that way.',
  },
};

/** An address inside this site, including the /pagefall base path. */
export function url(path = ''): string {
  return `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path}`;
}
