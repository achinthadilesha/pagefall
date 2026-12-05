import { useEffect, useMemo, useRef, useState } from 'react';
import { Group, Image as KImage, Layer, Rect, Stage } from 'react-konva';
import { clampView, tilesInRange, visibleRange, zoomAt } from '@/lib/editor/viewport';
import type { Size, View } from '@/lib/editor/viewport';
import type { CaptureMeta } from '@/lib/storage/captures';
import { useTileBitmaps } from './useCapture';
import styles from './Editor.module.css';

interface Props {
  meta: CaptureMeta;
  view: View;
  size: Size;
  /** Page size in CSS px. */
  content: Size;
  onView: (update: (v: View) => View) => void;
  onSize: (size: Size) => void;
}

/** Tiles to keep decoded beyond the screen edge, in image px. */
const PRELOAD_PX = 2000;

/** Konva draws on a canvas, which can't use var(); read the token's value instead. */
function cssVar(name: string): string {
  // Dark tokens live on .pf-dark, not :root.
  const scope = document.querySelector('.pf-dark') ?? document.documentElement;
  return getComputedStyle(scope).getPropertyValue(name).trim();
}

/**
 * The editing surface: a Konva stage whose single group is scaled and moved to zoom/pan. Only the tiles
 * on screen are decoded, so a very tall capture costs the same as a short one.
 */
export function CanvasView({ meta, view, size, content, onView, onSize }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [panning, setPanning] = useState(false);
  const [spaceDown, setSpaceDown] = useState(false);
  const drag = useRef<{ x: number; y: number; view: View } | null>(null);
  const live = useRef({ size, content });
  useEffect(() => {
    live.current = { size, content };
  });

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
      if (e.code !== 'Space' || editable(e.target)) return;
      if (e.target instanceof HTMLButtonElement) return;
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

  function onPointerDown(e: React.PointerEvent) {
    if (!(spaceDown && e.button === 0) && e.button !== 1) return;
    e.preventDefault();
    host.current?.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, view };
    setPanning(true);
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    onView(() =>
      clampView(
        { ...d.view, x: d.view.x + e.clientX - d.x, y: d.view.y + e.clientY - d.y },
        size,
        content,
      ),
    );
  }
  function onPointerUp(e: React.PointerEvent) {
    if (!drag.current) return;
    drag.current = null;
    setPanning(false);
    if (host.current?.hasPointerCapture(e.pointerId))
      host.current.releasePointerCapture(e.pointerId);
  }

  const imageScale = view.zoom / meta.scale;
  const [top, bottom] = visibleRange(view, size.h, content.h);
  // Recompute only when the visible rows cross a 512 px boundary, not on every pixel of scrolling.
  const topBucket = Math.floor((top * meta.scale) / 512);
  const bottomBucket = Math.floor((bottom * meta.scale) / 512);
  const wanted = useMemo(
    () => tilesInRange(meta.tiles, topBucket * 512, (bottomBucket + 1) * 512, PRELOAD_PX),
    [meta.tiles, topBucket, bottomBucket],
  );
  const bitmaps = useTileBitmaps(meta.id, wanted);
  const colors = useMemo(() => ({ page: cssVar('--pf-raised') }), []);
  const onScreen = wanted.filter((i) => {
    const t = meta.tiles[i]!;
    return t.y + t.h > top * meta.scale && t.y < bottom * meta.scale;
  });

  return (
    <div
      ref={host}
      className={styles.canvas}
      data-testid="canvas"
      data-zoom={view.zoom.toFixed(4)}
      data-view-y={Math.round(view.y)}
      data-tiles-decoded={bitmaps.size}
      data-tiles-total={meta.tiles.length}
      data-panning={panning || undefined}
      style={{ cursor: panning ? 'grabbing' : spaceDown ? 'grab' : undefined }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {size.w > 0 && size.h > 0 && (
        <Stage width={size.w} height={size.h}>
          <Layer listening={false}>
            <Group x={view.x} y={view.y} scaleX={imageScale} scaleY={imageScale}>
              <Rect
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
            </Group>
          </Layer>
        </Stage>
      )}
    </div>
  );
}
