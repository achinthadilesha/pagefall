import { useEffect, useMemo, useRef, useState } from 'react';
import { getCapture, getTileBlob, updateCapture } from '@/lib/storage/captures';
import type { CaptureMeta } from '@/lib/storage/captures';

export type CaptureState =
  { status: 'loading' } | { status: 'missing' } | { status: 'ready'; meta: CaptureMeta };

/** Load a capture's metadata and expose a way to rename it. */
export function useCapture(id: string | undefined) {
  const [loaded, setLoaded] = useState<{ id: string; meta: CaptureMeta | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    void getCapture(id).then((meta) => {
      if (alive) setLoaded({ id, meta: meta ?? null });
    });
    return () => {
      alive = false;
    };
  }, [id]);

  const state: CaptureState = !id
    ? { status: 'missing' }
    : loaded?.id !== id
      ? { status: 'loading' }
      : loaded.meta
        ? { status: 'ready', meta: loaded.meta }
        : { status: 'missing' };

  async function rename(title: string) {
    if (!id || state.status !== 'ready') return;
    const next = await updateCapture(id, { title });
    if (next) setLoaded({ id, meta: next });
  }
  return { state, rename };
}

/** Blob URL for the stored thumbnail (used by the minimap). Revoked when it changes or on unmount. */
export function useThumbUrl(blob: Blob | null | undefined): string | undefined {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : undefined), [blob]);
  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);
  return url;
}

const MAX_DECODED = 5;

/**
 * Decoded tile bitmaps for the tiles that are on (or near) the screen. Decoding every tile of a
 * 30,000 px capture would need hundreds of MB, so only `wanted` tiles are kept, plus a few recent ones.
 */
export function useTileBitmaps(
  captureId: string,
  wanted: readonly number[],
): ReadonlyMap<number, ImageBitmap> {
  const cache = useRef(new Map<number, ImageBitmap>());
  const loading = useRef(new Set<number>());
  const mounted = useRef(true);
  const [bitmaps, setBitmaps] = useState<ReadonlyMap<number, ImageBitmap>>(() => new Map());
  const key = wanted.join(',');

  useEffect(() => {
    const keep = new Set(key ? key.split(',').map(Number) : []);
    for (const index of keep) {
      if (cache.current.has(index) || loading.current.has(index)) continue;
      loading.current.add(index);
      void getTileBlob(captureId, index)
        .then((blob) => (blob ? createImageBitmap(blob) : undefined))
        .then((bmp) => {
          loading.current.delete(index);
          if (!bmp) return;
          if (!mounted.current) return bmp.close();
          cache.current.set(index, bmp);
          setBitmaps(new Map(cache.current));
        })
        .catch(() => loading.current.delete(index));
    }
    // Release tiles that are no longer wanted, oldest first, once over the budget.
    let evicted = false;
    for (const [index, bmp] of cache.current) {
      if (cache.current.size <= MAX_DECODED) break;
      if (!keep.has(index)) {
        bmp.close();
        cache.current.delete(index);
        evicted = true;
      }
    }
    if (evicted) setBitmaps(new Map(cache.current));
  }, [captureId, key]);

  useEffect(() => {
    const map = cache.current;
    const pending = loading.current;
    mounted.current = true;
    return () => {
      mounted.current = false;
      for (const bmp of map.values()) bmp.close();
      map.clear();
      pending.clear();
    };
  }, [captureId]);

  return bitmaps;
}
