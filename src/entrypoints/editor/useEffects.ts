import { useEffect, useMemo, useRef, useState } from 'react';
import { effectKey, renderEffect } from '@/lib/editor/regions';
import type { EffectImage } from '@/lib/editor/render';
import { createTileSource } from '@/lib/editor/tileSource';
import type { Annotation } from '@/lib/editor/types';
import type { CaptureMeta } from '@/lib/storage/captures';

type BlurAnn = Extract<Annotation, { kind: 'blur' }>;
interface Entry {
  key: string;
  img: EffectImage;
}

/**
 * Live preview of blur/pixelate/redact. Each region is computed from the stored image pixels (not from
 * what's on screen) shortly after it changes, so what you see is what export produces.
 */
export function useEffects(meta: CaptureMeta, annotations: readonly Annotation[]) {
  const source = useMemo(() => createTileSource(meta.id), [meta.id]);
  useEffect(() => () => source.close(), [source]);
  const [ready, setReady] = useState<ReadonlyMap<string, Entry>>(() => new Map());
  const current = useRef<ReadonlyMap<string, Entry>>(ready);

  const blurs = useMemo(
    () => annotations.filter((a): a is BlurAnn => a.kind === 'blur' && !a.hidden),
    [annotations],
  );

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      const next = new Map(current.current);
      let changed = false;
      const ids = new Set(blurs.map((b) => b.id));
      for (const id of next.keys()) {
        if (!ids.has(id)) {
          next.delete(id);
          changed = true;
        }
      }
      for (const a of blurs) {
        const key = effectKey(a);
        if (next.get(a.id)?.key === key) continue;
        const img = await renderEffect(meta, a, source);
        if (cancelled) return;
        if (img) next.set(a.id, { key, img });
        else next.delete(a.id);
        changed = true;
      }
      if (cancelled || !changed) return;
      current.current = next;
      setReady(next);
    }, 40);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [blurs, meta, source]);

  return ready;
}
