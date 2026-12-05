// Fails when a component hard-codes a colour. CLAUDE.md: "Use design tokens only (var(--pf-…)); no raw hex in components."
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ROOT = new URL('../src/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
// Token definitions are the one place raw values belong.
const ALLOWED = new Set(['styles/tokens.css']);
const EXT = /\.(tsx|css)$/;
const HEX = /(?<![&\w])#[0-9a-fA-F]{3,8}\b/;
const FUNC = /\b(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch)\(/;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (EXT.test(name)) yield p;
  }
}

const stripComments = (s) =>
  s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/.*$/gm, '$1');

const problems = [];
for (const file of walk(ROOT)) {
  const rel = relative(ROOT, file).split(sep).join('/');
  if (ALLOWED.has(rel)) continue;
  stripComments(readFileSync(file, 'utf8'))
    .split('\n')
    .forEach((line, i) => {
      if (HEX.test(line) || FUNC.test(line)) problems.push(`src/${rel}:${i + 1}  ${line.trim()}`);
    });
}

if (problems.length) {
  console.error(
    'Raw colour values found outside src/styles/tokens.css — use var(--pf-…):\n' +
      problems.join('\n'),
  );
  process.exit(1);
}
console.log('check-tokens: ok');
