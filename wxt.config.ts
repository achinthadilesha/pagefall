import { defineConfig } from 'wxt';

// Every permission here is justified in docs/PROGRESS.md and docs/06-PRIVACY-POLICY.md.
const PERMISSIONS = [
  'activeTab',
  'scripting',
  'downloads',
  'storage',
  'unlimitedStorage',
  'offscreen',
  'clipboardWrite',
];

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: ({ mode }) => ({
    name: 'Pagefall — Full Page Screenshot & Annotate',
    short_name: 'Pagefall',
    description:
      'Capture the whole page, annotate it, blur what is sensitive, save as PNG, JPEG or PDF. Free and on-device.',
    minimum_chrome_version: '116',
    permissions: PERMISSIONS,
    commands: {
      'capture-full': {
        suggested_key: { default: 'Alt+Shift+F' },
        description: 'Capture full page',
      },
      'capture-visible': {
        suggested_key: { default: 'Alt+Shift+V' },
        description: 'Capture visible area',
      },
      'capture-region': {
        suggested_key: { default: 'Alt+Shift+S' },
        description: 'Select a region',
      },
    },
    // E2E-only. Playwright cannot click the toolbar button, so it cannot grant activeTab, and
    // captureVisibleTab accepts only activeTab or <all_urls> (a localhost pattern is not enough).
    // scripts/check-manifest.mjs rejects this in a production build.
    ...(mode === 'e2e' ? { host_permissions: ['<all_urls>'] } : {}),
  }),
});
