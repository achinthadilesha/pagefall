import { openDB } from 'idb';
import type { DBSchema, IDBPDatabase } from 'idb';
import type { Annotation, Rect } from '../editor/types';
import type { ExportFormat } from './settings';

export interface TileInfo {
  y: number;
  h: number;
}

export interface CaptureMeta {
  id: string;
  createdAt: number;
  url: string;
  host: string;
  title: string;
  mode: 'full' | 'visible' | 'region';
  /** Device pixels. */
  width: number;
  height: number;
  /** Device px per CSS px when captured. Annotation sizes are multiplied by this. */
  scale: number;
  /** The page was taller than the capture limit. */
  truncated: boolean;
  tiles: TileInfo[];
  annotations: Annotation[];
  crop: Rect | null;
  /** Small preview with blur applied. */
  thumb: Blob | null;
  /** Total stored size of tiles + thumbnail. */
  bytes: number;
  lastFormat: ExportFormat;
}

interface TileRecord {
  captureId: string;
  index: number;
  blob: Blob;
}

interface FrameRecord {
  key: string;
  createdAt: number;
  blob: Blob;
}

interface PagefallDB extends DBSchema {
  captures: { key: string; value: CaptureMeta; indexes: { byCreated: number } };
  tiles: { key: [string, number]; value: TileRecord };
  frames: { key: string; value: FrameRecord };
}

let dbPromise: Promise<IDBPDatabase<PagefallDB>> | undefined;

export function db(): Promise<IDBPDatabase<PagefallDB>> {
  dbPromise ??= openDB<PagefallDB>('pagefall', 1, {
    upgrade(d) {
      d.createObjectStore('captures', { keyPath: 'id' }).createIndex('byCreated', 'createdAt');
      d.createObjectStore('tiles', { keyPath: ['captureId', 'index'] });
      d.createObjectStore('frames', { keyPath: 'key' });
    },
  });
  return dbPromise;
}

/** Test helper: forget the cached connection. */
export async function closeDb(): Promise<void> {
  if (!dbPromise) return;
  (await dbPromise).close();
  dbPromise = undefined;
}

// ---- Frames: raw captureVisibleTab results waiting to be stitched ----

export async function putFrame(key: string, blob: Blob): Promise<void> {
  await (await db()).put('frames', { key, createdAt: Date.now(), blob });
}

export async function getFrame(key: string): Promise<Blob | undefined> {
  return (await (await db()).get('frames', key))?.blob;
}

export async function deleteFrames(sessionId: string): Promise<void> {
  const d = await db();
  const tx = d.transaction('frames', 'readwrite');
  const range = IDBKeyRange.bound(`${sessionId}:`, `${sessionId}:\uffff`);
  for (let c = await tx.store.openCursor(range); c; c = await c.continue()) await c.delete();
  await tx.done;
}

/** Remove frames left behind by a capture that never finished (service worker killed, tab closed). */
export async function purgeStaleFrames(maxAgeMs: number, now: number = Date.now()): Promise<void> {
  const d = await db();
  const tx = d.transaction('frames', 'readwrite');
  for (let c = await tx.store.openCursor(); c; c = await c.continue()) {
    if (now - c.value.createdAt > maxAgeMs) await c.delete();
  }
  await tx.done;
}

// ---- Captures ----

export async function putTile(captureId: string, index: number, blob: Blob): Promise<void> {
  await (await db()).put('tiles', { captureId, index, blob });
}

export async function getTileBlob(captureId: string, index: number): Promise<Blob | undefined> {
  return (await (await db()).get('tiles', [captureId, index]))?.blob;
}

export async function putCapture(meta: CaptureMeta): Promise<void> {
  await (await db()).put('captures', meta);
}

export async function getCapture(id: string): Promise<CaptureMeta | undefined> {
  return (await db()).get('captures', id);
}

/** Newest first. */
export async function listCaptures(limit = Infinity): Promise<CaptureMeta[]> {
  const out: CaptureMeta[] = [];
  const tx = (await db()).transaction('captures');
  for (
    let c = await tx.store.index('byCreated').openCursor(null, 'prev');
    c && out.length < limit;
    c = await c.continue()
  ) {
    out.push(c.value);
  }
  return out;
}

export async function updateCapture(
  id: string,
  patch: Partial<Omit<CaptureMeta, 'id'>>,
): Promise<CaptureMeta | undefined> {
  const d = await db();
  const tx = d.transaction('captures', 'readwrite');
  const current = await tx.store.get(id);
  if (!current) {
    await tx.done;
    return undefined;
  }
  const next = { ...current, ...patch };
  await tx.store.put(next);
  await tx.done;
  return next;
}

async function deleteTiles(d: IDBPDatabase<PagefallDB>, id: string): Promise<void> {
  const tx = d.transaction('tiles', 'readwrite');
  const range = IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]);
  for (let c = await tx.store.openCursor(range); c; c = await c.continue()) await c.delete();
  await tx.done;
}

export async function deleteCapture(id: string): Promise<void> {
  const d = await db();
  await d.delete('captures', id);
  await deleteTiles(d, id);
}

export async function clearCaptures(): Promise<void> {
  const d = await db();
  await d.clear('captures');
  await d.clear('tiles');
}

/** Keep at most `maxItems` captures and `maxBytes` of storage, evicting the oldest first. Returns evicted ids. */
export async function enforceLimits(
  maxItems: number,
  maxBytes: number,
  keepId?: string,
): Promise<string[]> {
  const all = await listCaptures();
  let total = all.reduce((n, c) => n + c.bytes, 0);
  const evicted: string[] = [];
  for (
    let i = all.length - 1;
    i >= 0 && (all.length - evicted.length > maxItems || total > maxBytes);
    i--
  ) {
    const c = all[i]!;
    if (c.id === keepId) continue;
    await deleteCapture(c.id);
    total -= c.bytes;
    evicted.push(c.id);
  }
  return evicted;
}

/** Tiles whose capture record is missing (a build was interrupted). */
export async function purgeOrphanTiles(): Promise<void> {
  const d = await db();
  const ids = new Set((await d.getAllKeys('captures')) as string[]);
  const tx = d.transaction('tiles', 'readwrite');
  for (let c = await tx.store.openCursor(); c; c = await c.continue()) {
    if (!ids.has(c.value.captureId)) await c.delete();
  }
  await tx.done;
}
