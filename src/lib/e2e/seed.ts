import { splitTiles } from '../capture/plan';
import { TILE_HEIGHT_PX } from '../constants';
import { putCapture, putTile } from '../storage/captures';

export interface SeedOptions {
  width: number;
  height: number;
  scale?: number;
  title?: string;
  truncated?: boolean;
  /** 'bands' = solid 100 px bands; 'stripes' = 2 px black/white columns (so blur visibly changes pixels). */
  pattern?: 'bands' | 'stripes';
}

/** Colour of a 100 px band; matches tests/fixtures/bands.js. */
const band = (i: number) =>
  `rgb(${((i * 37 + 40) % 200) + 20},${((i * 91 + 10) % 200) + 20},${((i * 53 + 70) % 200) + 20})`;

/** Store a synthetic banded capture (test builds only) and return its id. */
export async function seedCapture(opts: SeedOptions): Promise<string> {
  const scale = opts.scale ?? 1;
  const id = `seed-${Math.random().toString(36).slice(2, 10)}`;
  const spans = splitTiles(opts.height, TILE_HEIGHT_PX);
  let bytes = 0;
  for (const [index, span] of spans.entries()) {
    const canvas = new OffscreenCanvas(opts.width, span.h);
    const ctx = canvas.getContext('2d')!;
    if (opts.pattern === 'stripes') {
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, opts.width, span.h);
      ctx.fillStyle = 'black';
      for (let x = 0; x < opts.width; x += 4) ctx.fillRect(x, 0, 2, span.h);
    } else {
      const first = Math.floor(span.y / (100 * scale));
      for (let b = first; b * 100 * scale < span.y + span.h; b++) {
        ctx.fillStyle = band(b);
        ctx.fillRect(0, b * 100 * scale - span.y, opts.width, 100 * scale);
      }
    }
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    bytes += blob.size;
    await putTile(id, index, blob);
  }
  const thumbCanvas = new OffscreenCanvas(56, 300);
  const t = thumbCanvas.getContext('2d')!;
  for (let y = 0; y < 300; y++) {
    t.fillStyle = band(Math.floor((y / 300) * (opts.height / scale / 100)));
    t.fillRect(0, y, 56, 1);
  }
  const thumb = await thumbCanvas.convertToBlob({ type: 'image/jpeg', quality: 0.7 });
  await putCapture({
    id,
    createdAt: Date.now(),
    url: 'https://example.com/',
    host: 'example.com',
    title: opts.title ?? 'Seeded capture',
    mode: 'full',
    width: opts.width,
    height: opts.height,
    scale,
    truncated: opts.truncated ?? false,
    tiles: spans,
    annotations: [],
    crop: null,
    thumb,
    bytes: bytes + thumb.size,
    lastFormat: 'png',
  });
  return id;
}
