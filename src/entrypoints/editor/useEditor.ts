import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { renumberSteps } from '@/lib/editor/annotations';
import type { Doc, Styles } from '@/lib/editor/annotations';
import { aspectRatio, fitAspect } from '@/lib/editor/crop';
import type { CropAspect } from '@/lib/editor/crop';
import { moveBy } from '@/lib/editor/geometry';
import * as H from '@/lib/editor/history';
import { loadStyles, saveStyles } from '@/lib/editor/palette';
import type { Annotation, AnnotationKind, Rect, ToolId } from '@/lib/editor/types';
import { renderThumbnail } from '@/lib/export/thumbnail';
import { updateCapture } from '@/lib/storage/captures';
import type { CaptureMeta } from '@/lib/storage/captures';

const SAVE_DELAY_MS = 400;

const normalize = (d: Doc): Doc => {
  const annotations = renumberSteps(d.annotations);
  return annotations === d.annotations ? d : { ...d, annotations };
};

type Patch = Partial<Annotation>;
const patchOf = (a: Annotation, patch: Patch): Annotation => ({ ...a, ...patch }) as Annotation;

/** All editor state: the document and its history, selection, tool, remembered styles and crop. */
export function useEditor(meta: CaptureMeta) {
  const [hist, setHist] = useState(() =>
    H.createHistory<Doc>({ annotations: meta.annotations, crop: meta.crop }),
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setToolState] = useState<ToolId>('select');
  const [styles, setStyles] = useState<Styles>(loadStyles);
  const [cropDraft, setCropDraft] = useState<Rect | null>(null);
  const [cropAspectName, setCropAspectName] = useState<CropAspect>('free');
  const [editingId, setEditingId] = useState<string | null>(null);

  const doc = hist.present;
  const selected = useMemo(
    () => doc.annotations.find((a) => a.id === selectedId),
    [doc.annotations, selectedId],
  );
  const full = useMemo<Rect>(
    () => ({ x: 0, y: 0, w: meta.width, h: meta.height }),
    [meta.width, meta.height],
  );

  // ---- persistence: save a moment after the last change, and when the tab closes ----
  const [thumb, setThumb] = useState<Blob | null>(meta.thumb ?? null);
  const latest = useRef(doc);
  const saved = useRef(doc);
  /**
   * Store the edit. While blur is in the document the old thumbnail (which shows the original pixels) is
   * dropped straight away, and a fresh one with the effects applied replaces it as soon as it is drawn.
   */
  const persist = useCallback(
    (d: Doc) => {
      const hasBlur = d.annotations.some((a) => a.kind === 'blur' && !a.hidden);
      void updateCapture(meta.id, {
        annotations: d.annotations,
        crop: d.crop,
        ...(hasBlur ? { thumb: null } : {}),
      })
        .then(() => renderThumbnail(meta, d))
        .then(async (blob) => {
          // Skip it if a newer edit has already been saved.
          if (saved.current !== d) return;
          await updateCapture(meta.id, { thumb: blob });
          setThumb(blob);
        })
        .catch(() => undefined);
    },
    [meta],
  );
  useEffect(() => {
    latest.current = doc;
    if (hist.gesture !== null || doc === saved.current) return;
    const t = setTimeout(() => {
      saved.current = doc;
      persist(doc);
    }, SAVE_DELAY_MS);
    return () => clearTimeout(t);
  }, [doc, hist.gesture, persist]);
  useEffect(() => {
    const flush = () => {
      if (latest.current === saved.current) return;
      saved.current = latest.current;
      persist(latest.current);
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [persist]);

  // ---- remembered styles ----
  useEffect(() => saveStyles(styles), [styles]);

  // ---- document changes ----
  const commitDoc = useCallback(
    (fn: (d: Doc) => Doc) => setHist((h) => H.commit(h, normalize(fn(h.present)))),
    [],
  );
  const gestureBegin = useCallback(() => setHist((h) => H.beginGesture(h)), []);
  const gestureUpdate = useCallback(
    (fn: (d: Doc) => Doc) => setHist((h) => H.update(h, fn(h.present))),
    [],
  );
  const gestureEnd = useCallback(() => setHist((h) => H.endGesture(h)), []);

  const add = useCallback(
    (a: Annotation) => {
      commitDoc((d) => ({ ...d, annotations: [...d.annotations, a] }));
      setSelectedId(a.id);
    },
    [commitDoc],
  );
  const remove = useCallback(
    (id: string) => {
      commitDoc((d) => ({ ...d, annotations: d.annotations.filter((a) => a.id !== id) }));
      setSelectedId((s) => (s === id ? null : s));
    },
    [commitDoc],
  );
  const update = useCallback(
    (id: string, patch: Patch) =>
      commitDoc((d) => ({
        ...d,
        annotations: d.annotations.map((a) => (a.id === id ? patchOf(a, patch) : a)),
      })),
    [commitDoc],
  );
  /**
   * Change an annotation continuously (a slider being dragged). Everything within half a second of the
   * last change is one undo step.
   */
  const liveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const updateLive = useCallback((id: string, patch: Patch) => {
    setHist((h) => {
      const g = H.beginGesture(h);
      const d = g.present;
      return H.update(g, {
        ...d,
        annotations: d.annotations.map((a) => (a.id === id ? patchOf(a, patch) : a)),
      });
    });
    clearTimeout(liveTimer.current);
    liveTimer.current = setTimeout(() => setHist((h) => H.endGesture(h)), 500);
  }, []);
  /** Replace an annotation without recording a step (during a drag). */
  const liveReplace = useCallback(
    (a: Annotation) =>
      gestureUpdate((d) => ({
        ...d,
        annotations: d.annotations.map((x) => (x.id === a.id ? a : x)),
      })),
    [gestureUpdate],
  );
  const nudge = useCallback(
    (dx: number, dy: number) => {
      if (!selectedId) return;
      commitDoc((d) => ({
        ...d,
        annotations: d.annotations.map((a) => (a.id === selectedId ? moveBy(a, dx, dy) : a)),
      }));
    },
    [commitDoc, selectedId],
  );

  const undo = useCallback(() => setHist((h) => H.undo(h)), []);
  const redo = useCallback(() => setHist((h) => H.redo(h)), []);

  // ---- tools and styles ----
  const setTool = useCallback((t: ToolId) => {
    setToolState(t);
    setEditingId(null);
    setCropDraft(null);
    if (t !== 'select') setSelectedId((s) => s); // keep the selection so its handles stay usable
  }, []);

  /** Change a remembered style and, if the selected annotation is of that kind, the annotation too. */
  const setStyle = useCallback(
    <K extends keyof Styles>(kind: K, patch: Partial<Styles[K]>, live = false) => {
      setStyles((s) => ({ ...s, [kind]: { ...s[kind], ...patch } }));
      if (selected && selected.kind === (kind as AnnotationKind)) {
        (live ? updateLive : update)(selected.id, patch as Patch);
      }
    },
    [selected, update, updateLive],
  );

  // ---- crop ----
  const crop = cropDraft ?? doc.crop ?? full;
  const applyCrop = useCallback(() => {
    const r = cropDraft ?? doc.crop ?? full;
    const isFull = r.x <= 0 && r.y <= 0 && r.w >= full.w && r.h >= full.h;
    commitDoc((d) => ({ ...d, crop: isFull ? null : r }));
    setCropDraft(null);
    setToolState('select');
  }, [commitDoc, cropDraft, doc.crop, full]);
  const cancelCrop = useCallback(() => {
    setCropDraft(null);
    setToolState('select');
  }, []);
  const resetCrop = useCallback(() => {
    commitDoc((d) => ({ ...d, crop: null }));
    setCropDraft(null);
  }, [commitDoc]);
  const setCropAspect = useCallback(
    (a: CropAspect) => {
      setCropAspectName(a);
      const ratio = aspectRatio(a);
      if (ratio) setCropDraft(fitAspect(cropDraft ?? doc.crop ?? full, ratio));
    },
    [cropDraft, doc.crop, full],
  );

  return {
    thumb,
    doc,
    selected,
    selectedId,
    select: setSelectedId,
    tool,
    setTool,
    styles,
    setStyle,
    canUndo: H.canUndo(hist),
    canRedo: H.canRedo(hist),
    undo,
    redo,
    add,
    remove,
    update,
    updateLive,
    nudge,
    liveReplace,
    commitDoc,
    gestureBegin,
    gestureUpdate,
    gestureEnd,
    editingId,
    setEditingId,
    crop,
    cropDraft,
    setCropDraft,
    cropAspect: cropAspectName,
    setCropAspect,
    applyCrop,
    cancelCrop,
    resetCrop,
  };
}

export type Editor = ReturnType<typeof useEditor>;
