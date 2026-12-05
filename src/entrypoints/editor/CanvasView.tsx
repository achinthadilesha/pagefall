import { useEffect, useMemo, useRef, useState } from 'react';
import { Group, Image as KImage, Layer, Rect as KRect, Shape, Stage } from 'react-konva';
import { annotationFromDrag, extendStroke, stepAt, textAt } from '@/lib/editor/annotations';
import type { DrawKind } from '@/lib/editor/annotations';
import { aspectRatio, dragCropHandle } from '@/lib/editor/crop';
import {
  bounds,
  handleIds,
  handlePosition,
  moveBy,
  pickAt,
  resizeAnnotation,
} from '@/lib/editor/geometry';
import type { HandleId, Point } from '@/lib/editor/geometry';
import { layerName } from '@/lib/editor/annotations';
import { readTheme, readToken } from '@/lib/editor/palette';
import { useColorScheme } from '@/lib/useColorScheme';
import { effectKey } from '@/lib/editor/regions';
import { drawAnnotations } from '@/lib/editor/render';
import { fontFor } from '@/lib/editor/text';
import type { Annotation, Rect } from '@/lib/editor/types';
import { clampView, tilesInRange, visibleRange, zoomAt } from '@/lib/editor/viewport';
import type { Size, View } from '@/lib/editor/viewport';
import type { CaptureMeta } from '@/lib/storage/captures';
import type { Editor } from './useEditor';
import { useEffects } from './useEffects';
import { useTileBitmaps } from './useCapture';
import styles from './Editor.module.css';

interface Props {
  meta: CaptureMeta;
  view: View;
  size: Size;
  /** Page size in CSS px. */
  content: Size;
  editor: Editor;
  onView: (update: (v: View) => View) => void;
  onSize: (size: Size) => void;
}

/** Tiles to keep decoded beyond the screen edge, in image px. */
const PRELOAD_PX = 2000;
const HANDLE_HIT = 8;
const DRAW_TOOLS = new Set(['arrow', 'rect', 'ellipse', 'pen', 'highlighter', 'blur']);
const PEN_MIN_DIST = 2;

type Gesture =
  | { type: 'draw'; tool: DrawKind; start: Point; points: number[] }
  | { type: 'move'; orig: Annotation; start: Point }
  | { type: 'resize'; orig: Annotation; handle: HandleId }
  | { type: 'crop'; mode: 'new' | 'move' | 'resize'; start: Point; orig: Rect; handle?: HandleId };

const CROP_HANDLES: HandleId[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
function rectHandle(r: Rect, id: HandleId): Point {
  return {
    x: id.includes('w') ? r.x : id.includes('e') ? r.x + r.w : r.x + r.w / 2,
    y: id.includes('n') ? r.y : id.includes('s') ? r.y + r.h : r.y + r.h / 2,
  };
}

/**
 * The editing surface: a Konva stage whose single group is scaled and moved to zoom/pan. Only the tiles
 * on screen are decoded, so a very tall capture costs the same as a short one.
 */
export function CanvasView({ meta, view, size, content, editor, onView, onSize }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [panning, setPanning] = useState(false);
  const [spaceDown, setSpaceDown] = useState(false);
  const [draft, setDraft] = useState<Annotation | null>(null);
  const [textEdit, setTextEdit] = useState<{
    ann: Extract<Annotation, { kind: 'text' }>;
    isNew: boolean;
  } | null>(null);
  const pan = useRef<{ x: number; y: number; view: View } | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const live = useRef({ size, content });
  useEffect(() => {
    live.current = { size, content };
  });

  const { doc, tool } = editor;
  const scale = meta.scale;
  const image = useMemo(() => ({ w: meta.width, h: meta.height }), [meta.width, meta.height]);

  // Track the canvas size.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (!entry) return;
      onSize({ w: Math.floor(entry.contentRect.width), h: Math.floor(entry.contentRect.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [onSize]);

  // Wheel: Ctrl/Cmd zooms around the cursor, otherwise it scrolls. Needs a non-passive listener.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const anchor = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? live.current.size.h : 1;
      onView((v) => {
        const { size, content } = live.current;
        if (e.ctrlKey || e.metaKey) {
          return clampView(
            zoomAt(v, v.zoom * Math.exp((-e.deltaY * unit) / 300), anchor),
            size,
            content,
          );
        }
        const dx = e.shiftKey && e.deltaX === 0 ? e.deltaY : e.deltaX;
        const dy = e.shiftKey && e.deltaX === 0 ? 0 : e.deltaY;
        return clampView({ ...v, x: v.x - dx * unit, y: v.y - dy * unit }, size, content);
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [onView]);

  // Hold Space to pan.
  useEffect(() => {
    const editable = (t: EventTarget | null) =>
      t instanceof HTMLElement &&
      (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || editable(e.target) || e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      setSpaceDown(true);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceDown(false);
    };
    const blur = () => setSpaceDown(false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);

  // ---- coordinates ----
  const localPoint = (e: React.PointerEvent | React.MouseEvent) => {
    const r = host.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const toImage = (s: Point): Point => ({
    x: ((s.x - view.x) / view.zoom) * scale,
    y: ((s.y - view.y) / view.zoom) * scale,
  });
  const toScreen = (p: Point): Point => ({
    x: view.x + (p.x / scale) * view.zoom,
    y: view.y + (p.y / scale) * view.zoom,
  });
  const clampToImage = (p: Point): Point => ({
    x: Math.max(0, Math.min(image.w, p.x)),
    y: Math.max(0, Math.min(image.h, p.y)),
  });

  function handleAt(s: Point): HandleId | undefined {
    const sel = editor.selected;
    if (!sel || sel.hidden || tool === 'crop') return undefined;
    return handleIds(sel).find((id) => {
      const h = toScreen(handlePosition(sel, id, scale));
      return Math.abs(h.x - s.x) <= HANDLE_HIT && Math.abs(h.y - s.y) <= HANDLE_HIT;
    });
  }

  // ---- pointer handling ----
  function onPointerDown(e: React.PointerEvent) {
    if (textEdit) return;
    if ((spaceDown && e.button === 0) || e.button === 1) {
      e.preventDefault();
      host.current?.setPointerCapture(e.pointerId);
      pan.current = { x: e.clientX, y: e.clientY, view };
      setPanning(true);
      return;
    }
    if (e.button !== 0) return;
    const s = localPoint(e);
    const p = toImage(s);
    host.current?.setPointerCapture(e.pointerId);

    if (tool === 'crop') {
      const r = editor.crop;
      const hit = CROP_HANDLES.find((id) => {
        const h = toScreen(rectHandle(r, id));
        return Math.abs(h.x - s.x) <= HANDLE_HIT && Math.abs(h.y - s.y) <= HANDLE_HIT;
      });
      const inside = p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
      editor.setCropDraft(r);
      if (hit) gesture.current = { type: 'crop', mode: 'resize', start: p, orig: r, handle: hit };
      else if (inside && (r.w < image.w || r.h < image.h))
        gesture.current = { type: 'crop', mode: 'move', start: p, orig: r };
      else gesture.current = { type: 'crop', mode: 'new', start: clampToImage(p), orig: r };
      return;
    }

    const handle = handleAt(s);
    if (handle && editor.selected) {
      editor.gestureBegin();
      gesture.current = { type: 'resize', orig: editor.selected, handle };
      return;
    }

    if (DRAW_TOOLS.has(tool)) {
      const start = clampToImage(p);
      gesture.current = { type: 'draw', tool: tool as DrawKind, start, points: [start.x, start.y] };
      return;
    }
    if (tool === 'step') {
      editor.add(stepAt(clampToImage(p), editor.styles, doc.annotations));
      return;
    }
    if (tool === 'text') {
      const hit = pickAt(doc.annotations, p, scale);
      if (hit?.kind === 'text') {
        editor.select(hit.id);
        setTextEdit({ ann: hit, isNew: false });
      } else {
        const a = textAt(clampToImage(p), editor.styles);
        editor.select(null);
        setTextEdit({ ann: a as Extract<Annotation, { kind: 'text' }>, isNew: true });
      }
      e.preventDefault(); // keep focus for the text box that is about to appear
      return;
    }
    // Select tool
    const hit = pickAt(doc.annotations, p, scale);
    editor.select(hit?.id ?? null);
    if (hit) {
      editor.gestureBegin();
      gesture.current = { type: 'move', orig: hit, start: p };
    }
  }

  function onPointerMove(e: React.PointerEvent) {
    if (pan.current) {
      const d = pan.current;
      onView(() =>
        clampView(
          { ...d.view, x: d.view.x + e.clientX - d.x, y: d.view.y + e.clientY - d.y },
          size,
          content,
        ),
      );
      return;
    }
    const g = gesture.current;
    if (!g) return;
    const p = toImage(localPoint(e));
    switch (g.type) {
      case 'draw': {
        const end = clampToImage(p);
        const points =
          g.tool === 'pen' || g.tool === 'highlighter'
            ? extendStroke(g.points, end, PEN_MIN_DIST * scale)
            : g.points;
        g.points = points;
        setDraft(annotationFromDrag(g.tool, g.start, end, editor.styles, scale, points));
        break;
      }
      case 'move':
        editor.liveReplace(moveBy(g.orig, p.x - g.start.x, p.y - g.start.y));
        break;
      case 'resize':
        editor.liveReplace(resizeAnnotation(g.orig, g.handle!, clampToImage(p), scale));
        break;
      case 'crop': {
        const ratio = aspectRatio(editor.cropAspect);
        if (g.mode === 'resize') {
          editor.setCropDraft(dragCropHandle(g.orig, g.handle!, p, ratio, image));
        } else if (g.mode === 'move') {
          const x = Math.max(0, Math.min(image.w - g.orig.w, g.orig.x + p.x - g.start.x));
          const y = Math.max(0, Math.min(image.h - g.orig.h, g.orig.y + p.y - g.start.y));
          editor.setCropDraft({ ...g.orig, x, y });
        } else {
          const q = clampToImage(p);
          const east = q.x >= g.start.x;
          const south = q.y >= g.start.y;
          const anchor = {
            x: east ? g.start.x : g.start.x - 1,
            y: south ? g.start.y : g.start.y - 1,
            w: 1,
            h: 1,
          };
          const handle = (south ? 's' : 'n') + (east ? 'e' : 'w');
          editor.setCropDraft(dragCropHandle(anchor, handle as HandleId, q, ratio, image, 1));
        }
        break;
      }
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    if (host.current?.hasPointerCapture(e.pointerId))
      host.current.releasePointerCapture(e.pointerId);
    if (pan.current) {
      pan.current = null;
      setPanning(false);
      return;
    }
    const g = gesture.current;
    gesture.current = null;
    if (!g) return;
    if (g.type === 'draw') {
      const end = clampToImage(toImage(localPoint(e)));
      const a = annotationFromDrag(g.tool, g.start, end, editor.styles, scale, g.points);
      setDraft(null);
      if (a) editor.add(a);
    } else if (g.type === 'move' || g.type === 'resize') {
      editor.gestureEnd();
    }
  }

  function onDoubleClick(e: React.MouseEvent) {
    const hit = pickAt(doc.annotations, toImage(localPoint(e)), scale);
    if (hit?.kind === 'text') {
      editor.select(hit.id);
      setTextEdit({ ann: hit, isNew: false });
    }
  }

  function finishText(value: string, keep: boolean) {
    const t = textEdit;
    setTextEdit(null);
    if (!t || !keep) return;
    const empty = value.trim() === '';
    if (t.isNew) {
      if (!empty) editor.add({ ...t.ann, text: value });
    } else if (empty) editor.remove(t.ann.id);
    else if (value !== t.ann.text) editor.update(t.ann.id, { text: value });
  }

  // ---- rendering ----
  const imageScale = view.zoom / scale;
  const [top, bottom] = visibleRange(view, size.h, content.h);
  // Recompute only when the visible rows cross a 512 px boundary, not on every pixel of scrolling.
  const topBucket = Math.floor((top * scale) / 512);
  const bottomBucket = Math.floor((bottom * scale) / 512);
  const wanted = useMemo(
    () => tilesInRange(meta.tiles, topBucket * 512, (bottomBucket + 1) * 512, PRELOAD_PX),
    [meta.tiles, topBucket, bottomBucket],
  );
  const bitmaps = useTileBitmaps(meta.id, wanted);
  const effects = useEffects(meta, doc.annotations);
  const scheme = useColorScheme();
  const colors = useMemo(
    () => ({
      page: readToken('--pf-raised'),
      scrim: readToken('--pf-scrim'),
      cobalt: readToken('--pf-cobalt'),
      white: readToken('--pf-ann-white'),
      theme: readTheme(),
    }),
    // Re-read the tokens when the system switches between light and dark.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scheme],
  );
  const onScreen = wanted.filter((i) => {
    const t = meta.tiles[i]!;
    return t.y + t.h > top * scale && t.y < bottom * scale;
  });

  const annotations = useMemo(
    () => (draft ? [...doc.annotations, draft] : doc.annotations),
    [doc.annotations, draft],
  );
  const selected = editor.selected;

  function drawArtwork(ctx: CanvasRenderingContext2D) {
    // Regions whose effect isn't ready yet show as a dim placeholder rather than leaking the original pixels.
    for (const a of annotations) {
      if (a.kind !== 'blur' || a.hidden) continue;
      const ready = effects.get(a.id);
      if (ready?.key === effectKey(a)) continue;
      ctx.fillStyle = colors.scrim;
      ctx.fillRect(a.x, a.y, a.w, a.h);
    }
    drawAnnotations(ctx, annotations, {
      scale,
      theme: colors.theme,
      skipId: textEdit?.ann.id,
      effect: (a) => {
        const e = effects.get(a.id);
        return e && e.key === effectKey(a) ? e.img : undefined;
      },
    });
  }

  /** Selection box, handles and crop overlay, drawn in screen pixels so they stay a constant size. */
  function drawChrome(ctx: CanvasRenderingContext2D) {
    const crop = tool === 'crop' ? editor.crop : doc.crop;
    if (crop) {
      const a = toScreen({ x: crop.x, y: crop.y });
      const b = toScreen({ x: crop.x + crop.w, y: crop.y + crop.h });
      ctx.save();
      ctx.fillStyle = colors.scrim;
      ctx.beginPath();
      ctx.rect(0, 0, size.w, size.h);
      ctx.rect(a.x, a.y, b.x - a.x, b.y - a.y);
      ctx.fill('evenodd');
      if (tool === 'crop') {
        ctx.strokeStyle = colors.white;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = colors.cobalt;
        ctx.lineWidth = 1;
        ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
        ctx.setLineDash([]);
        for (const id of CROP_HANDLES) squareHandle(ctx, toScreen(rectHandle(crop, id)));
      }
      ctx.restore();
    }
    if (!selected || selected.hidden || tool === 'crop' || textEdit) return;
    const bb = bounds(selected, scale);
    const a = toScreen({ x: bb.x, y: bb.y });
    const b = toScreen({ x: bb.x + bb.w, y: bb.y + bb.h });
    ctx.save();
    ctx.strokeStyle = colors.cobalt;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    if (selected.kind !== 'arrow') ctx.strokeRect(a.x - 3, a.y - 3, b.x - a.x + 6, b.y - a.y + 6);
    ctx.setLineDash([]);
    for (const id of handleIds(selected))
      squareHandle(ctx, toScreen(handlePosition(selected, id, scale)));
    if (selected.kind === 'blur') {
      const label = layerName(selected);
      ctx.font = fontFor(11.5);
      const w = ctx.measureText(label).width + 12;
      ctx.fillStyle = colors.cobalt;
      ctx.beginPath();
      ctx.roundRect(b.x - w, a.y - 26, w, 20, 5);
      ctx.fill();
      ctx.fillStyle = colors.white;
      ctx.textBaseline = 'middle';
      ctx.fillText(label, b.x - w + 6, a.y - 16);
    }
    ctx.restore();
  }

  function squareHandle(ctx: CanvasRenderingContext2D, p: Point) {
    ctx.fillStyle = colors.white;
    ctx.strokeStyle = colors.cobalt;
    ctx.lineWidth = 1.5;
    ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
    ctx.strokeRect(p.x - 4, p.y - 4, 8, 8);
  }

  const cursor = panning
    ? 'grabbing'
    : spaceDown
      ? 'grab'
      : tool === 'select'
        ? undefined
        : tool === 'text'
          ? 'text'
          : 'crosshair';

  return (
    <div
      ref={host}
      className={styles.canvas}
      data-testid="canvas"
      data-zoom={view.zoom.toFixed(4)}
      data-view-x={Math.round(view.x)}
      data-view-y={Math.round(view.y)}
      data-tiles-decoded={bitmaps.size}
      data-tiles-total={meta.tiles.length}
      data-effects-ready={effects.size}
      data-panning={panning || undefined}
      style={{ cursor }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onDoubleClick}
    >
      {size.w > 0 && size.h > 0 && (
        <Stage width={size.w} height={size.h}>
          <Layer listening={false}>
            <Group x={view.x} y={view.y} scaleX={imageScale} scaleY={imageScale}>
              <KRect
                x={0}
                y={0}
                width={meta.width}
                height={meta.height}
                fill={colors.page}
                shadowColor="black"
                shadowBlur={24 / imageScale}
                shadowOpacity={0.35}
                shadowOffsetY={6 / imageScale}
              />
              {onScreen.map((i) => {
                const bmp = bitmaps.get(i);
                const t = meta.tiles[i]!;
                return bmp ? (
                  <KImage key={i} image={bmp} x={0} y={t.y} width={meta.width} height={t.h} />
                ) : null;
              })}
              <Shape
                listening={false}
                sceneFunc={(ctx) => drawArtwork(ctx._context as CanvasRenderingContext2D)}
              />
            </Group>
          </Layer>
          <Layer listening={false}>
            <Shape
              listening={false}
              sceneFunc={(ctx) => drawChrome(ctx._context as CanvasRenderingContext2D)}
            />
          </Layer>
        </Stage>
      )}
      {textEdit && (
        <TextBox
          key={textEdit.ann.id}
          ann={textEdit.ann}
          at={toScreen({ x: textEdit.ann.x, y: textEdit.ann.y })}
          zoom={view.zoom}
          onDone={finishText}
        />
      )}
    </div>
  );
}

function TextBox({
  ann,
  at,
  zoom,
  onDone,
}: {
  ann: Extract<Annotation, { kind: 'text' }>;
  at: Point;
  zoom: number;
  onDone: (value: string, keep: boolean) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const finished = useRef(false);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  const finish = (keep: boolean) => {
    if (finished.current) return;
    finished.current = true;
    onDone(ref.current?.value ?? '', keep);
  };
  return (
    <textarea
      ref={ref}
      className={styles.textBox}
      aria-label="Text annotation"
      defaultValue={ann.text}
      rows={1}
      spellCheck={false}
      style={{
        left: at.x,
        top: at.y,
        fontSize: ann.size * zoom,
        color: ann.color,
        background: ann.labelBg ? 'var(--pf-raised)' : undefined,
        padding: ann.labelBg ? `${4 * zoom}px ${8 * zoom}px` : 0,
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onBlur={() => finish(true)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') finish(false);
        else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) finish(true);
      }}
    />
  );
}
