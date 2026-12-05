// Guards the privacy promises in CLAUDE.md against the BUILT extension.
//   node scripts/check-manifest.mjs [outDir] [--e2e]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const e2e = args.includes('--e2e');
const dir = args.find((a) => !a.startsWith('--')) ?? '.output/chrome-mv3';

// Adding a permission means editing this list AND docs/PROGRESS.md + docs/06-PRIVACY-POLICY.md + site/privacy.html.
const PERMISSIONS = [
  'activeTab',
  'clipboardWrite',
  'downloads',
  'offscreen',
  'scripting',
  'storage',
  'unlimitedStorage',
];
const E2E_ONLY_MARKERS = [
  'Pagefall UI playground',
  'tabUrl',
  '__pfE2E',
  'pfSeedCapture',
  '__pfLastExport',
];
const E2E_HOSTS = ['<all_urls>'];

if (!existsSync(join(dir, 'manifest.json'))) {
  console.error(`check-manifest: ${dir}/manifest.json not found`);
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
const errors = [];
const fail = (m) => errors.push(m);

if (manifest.manifest_version !== 3) fail('manifest_version must be 3');
if (JSON.stringify([...(manifest.permissions ?? [])].sort()) !== JSON.stringify(PERMISSIONS)) {
  fail(
    `permissions must be exactly: ${PERMISSIONS.join(', ')} (got: ${(manifest.permissions ?? []).join(', ')})`,
  );
}
if (!e2e && JSON.stringify(manifest).includes('<all_urls>')) fail('<all_urls> is forbidden');
const hosts = [...(manifest.host_permissions ?? [])].sort();
if (e2e ? JSON.stringify(hosts) !== JSON.stringify(E2E_HOSTS) : hosts.length) {
  fail(
    `host_permissions must be ${e2e ? '<all_urls> only (test build)' : 'absent'} (got: ${hosts.join(', ') || 'none'})`,
  );
}
for (const key of [
  'optional_host_permissions',
  'optional_permissions',
  'content_scripts',
  'web_accessible_resources',
  'content_security_policy',
  'externally_connectable',
  'update_url',
]) {
  if (manifest[key] !== undefined) fail(`manifest must not declare "${key}"`);
}
for (const cmd of ['capture-full', 'capture-visible', 'capture-region']) {
  if (!manifest.commands?.[cmd]) fail(`missing command ${cmd}`);
}
if (!manifest.action?.default_popup) fail('missing action.default_popup');
for (const size of ['16', '32', '48', '128']) {
  if (!manifest.icons?.[size]) fail(`missing icon ${size}`);
}

// No remote code, fonts or CDNs in extension pages.
const REMOTE =
  /<(?:script|link)\b[^>]*(?:src|href)=["']https?:\/\/|fonts\.googleapis|fonts\.gstatic|cdn\./i;
const CSS_REMOTE = /@import\s+url\(["']?https?:|url\(["']?https?:\/\//i;
function* walk(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}
for (const f of walk(dir)) {
  if (/\.(html)$/.test(f) && REMOTE.test(readFileSync(f, 'utf8'))) fail(`remote resource in ${f}`);
  if (/\.(css)$/.test(f) && CSS_REMOTE.test(readFileSync(f, 'utf8')))
    fail(`remote CSS import in ${f}`);
  if (/\.(js|css)$/.test(f) && /fonts\.googleapis|fonts\.gstatic/.test(readFileSync(f, 'utf8')))
    fail(`Google Fonts reference in ${f}`);
  // Dev/e2e-only code (component playground, popup test hooks) must never ship in the store bundle.
  if (!e2e && /\.js$/.test(f)) {
    const text = readFileSync(f, 'utf8');
    for (const marker of E2E_ONLY_MARKERS)
      if (text.includes(marker))
        fail(`e2e-only code ("${marker}") leaked into production bundle: ${f}`);
  }
}

if (errors.length) {
  console.error(`check-manifest (${dir}) failed:\n - ` + errors.join('\n - '));
  process.exit(1);
}
console.log(`check-manifest: ok (${dir}${e2e ? ', e2e' : ''})`);
