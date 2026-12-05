import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearCaptures,
  closeDb,
  deleteCapture,
  deleteFrames,
  enforceLimits,
  getCapture,
  getFrame,
  getTileBlob,
  listCaptures,
  purgeOrphanTiles,
  purgeStaleFrames,
  putCapture,
  putFrame,
  putTile,
  updateCapture,
} from './captures';
import type { CaptureMeta } from './captures';

function meta(id: string, createdAt: number, bytes = 100): CaptureMeta {
  return {
    id,
    createdAt,
    url: 'https://example.com/',
    host: 'example.com',
    title: id,
    mode: 'full',
    width: 100,
    height: 200,
    scale: 1,
    truncated: false,
    tiles: [{ y: 0, h: 200 }],
    annotations: [],
    crop: null,
    thumb: null,
    bytes,
    lastFormat: 'png',
  };
}

beforeEach(async () => {
  await closeDb();
  indexedDB.deleteDatabase('pagefall');
});

describe('capture store', () => {
  it('stores captures with tiles and lists newest first', async () => {
    await putTile('a', 0, new Blob(['tile-a0']));
    await putCapture(meta('a', 1));
    await putCapture(meta('b', 3));
    await putCapture(meta('c', 2));
    expect((await listCaptures()).map((c) => c.id)).toEqual(['b', 'c', 'a']);
    expect((await listCaptures(2)).map((c) => c.id)).toEqual(['b', 'c']);
    expect(await (await getTileBlob('a', 0))!.text()).toBe('tile-a0');
    expect((await getCapture('b'))?.createdAt).toBe(3);
  });

  it('updates annotations in place and ignores unknown ids', async () => {
    await putCapture(meta('a', 1));
    const next = await updateCapture('a', { crop: { x: 1, y: 2, w: 3, h: 4 } });
    expect(next?.crop).toEqual({ x: 1, y: 2, w: 3, h: 4 });
    expect(await updateCapture('zzz', { title: 'x' })).toBeUndefined();
  });

  it('deletes a capture together with its tiles', async () => {
    await putTile('a', 0, new Blob(['x']));
    await putTile('a', 1, new Blob(['y']));
    await putTile('b', 0, new Blob(['z']));
    await putCapture(meta('a', 1));
    await deleteCapture('a');
    expect(await getCapture('a')).toBeUndefined();
    expect(await getTileBlob('a', 1)).toBeUndefined();
    expect(await getTileBlob('b', 0)).toBeDefined();
  });

  it('evicts the oldest captures beyond the item limit', async () => {
    for (let i = 1; i <= 5; i++) await putCapture(meta(`c${i}`, i));
    const evicted = await enforceLimits(3, Infinity);
    expect(evicted).toEqual(['c1', 'c2']);
    expect((await listCaptures()).map((c) => c.id)).toEqual(['c5', 'c4', 'c3']);
  });

  it('evicts by total bytes but never the capture being kept', async () => {
    await putCapture(meta('old', 1, 400));
    await putCapture(meta('new', 2, 400));
    const evicted = await enforceLimits(20, 500, 'old');
    expect(evicted).toEqual(['new']);
    expect((await listCaptures()).map((c) => c.id)).toEqual(['old']);
  });

  it('clears everything', async () => {
    await putTile('a', 0, new Blob(['x']));
    await putCapture(meta('a', 1));
    await clearCaptures();
    expect(await listCaptures()).toEqual([]);
    expect(await getTileBlob('a', 0)).toBeUndefined();
  });

  it('removes tiles whose capture never finished', async () => {
    await putTile('ghost', 0, new Blob(['x']));
    await putTile('a', 0, new Blob(['y']));
    await putCapture(meta('a', 1));
    await purgeOrphanTiles();
    expect(await getTileBlob('ghost', 0)).toBeUndefined();
    expect(await getTileBlob('a', 0)).toBeDefined();
  });
});

describe('frames', () => {
  it('stores frames per session and deletes a session without touching others', async () => {
    await putFrame('s1:0', new Blob(['a']));
    await putFrame('s1:1', new Blob(['b']));
    await putFrame('s10:0', new Blob(['c']));
    await deleteFrames('s1');
    expect(await getFrame('s1:0')).toBeUndefined();
    expect(await getFrame('s1:1')).toBeUndefined();
    expect(await getFrame('s10:0')).toBeDefined();
  });

  it('purges only stale frames', async () => {
    await putFrame('old:0', new Blob(['a']));
    await purgeStaleFrames(60_000, Date.now() + 120_000);
    expect(await getFrame('old:0')).toBeUndefined();
    await putFrame('new:0', new Blob(['a']));
    await purgeStaleFrames(60_000);
    expect(await getFrame('new:0')).toBeDefined();
  });
});
