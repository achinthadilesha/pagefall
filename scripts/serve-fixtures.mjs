// Serves tests/fixtures on http://127.0.0.1:4173 for the e2e tests.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const ROOT = new URL('../tests/fixtures/', import.meta.url).pathname.replace(
  /^\/([A-Za-z]:)/,
  '$1',
);
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  const rel = normalize(decodeURIComponent(url.pathname)).replace(/^[/\\]+/, '') || 'index.html';
  if (rel.includes('..')) return res.writeHead(400).end();
  try {
    const body = await readFile(join(ROOT, rel));
    // Slow-image endpoint: /slow.png?ms=800 replies late, to exercise lazy loading.
    if (rel === 'slow.png')
      await new Promise((r) => setTimeout(r, Number(url.searchParams.get('ms') ?? 0)));
    res
      .writeHead(200, {
        'content-type': TYPES[extname(rel)] ?? 'application/octet-stream',
        'cache-control': 'no-store',
      })
      .end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
}).listen(4173, '127.0.0.1', () => console.log('fixtures on http://127.0.0.1:4173'));
