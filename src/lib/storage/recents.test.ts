import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { closeDb, putCapture } from './captures';
import type { CaptureMeta } from './captures';
import { toRecent } from './recents';

vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:thumb' }));

const meta = (id: string, over: Partial<CaptureMeta> = {}): CaptureMeta => ({
  id,
  createdAt: 5,
  url: 'https://example.com/',
  host: 'example.com',
  title: 'Example',
  mode: 'full',
  width: 1440,
  height: 6820,
  scale: 1,
  truncated: false,
  tiles: [],
  annotations: [],
  crop: null,
  thumb: null,
  bytes: 1,
  lastFormat: 'pdf',
  ...over,
});

beforeEach(async () => {
  await closeDb();
  indexedDB.deleteDatabase('pagefall');
});

describe('toRecent', () => {
  it('maps a capture to a popup row', async () => {
    await putCapture(meta('a'));
    expect(toRecent(meta('a'))).toEqual({
      id: 'a',
      name: 'Example',
      width: 1440,
      height: 6820,
      capturedAt: 5,
      format: 'pdf',
      thumbUrl: undefined,
    });
  });
  it('creates a blob URL when a thumbnail exists', () => {
    expect(toRecent(meta('a', { thumb: new Blob(['x']) })).thumbUrl).toBe('blob:thumb');
  });
});
