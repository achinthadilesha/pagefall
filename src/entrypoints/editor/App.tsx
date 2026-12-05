import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { clampView, initialView, showMinimap, stepZoom, zoomAt } from '@/lib/editor/viewport';
import type { Size, View } from '@/lib/editor/viewport';
import { toolByKey } from '@/lib/editor/tools';
import type { CaptureMeta } from '@/lib/storage/captures';
import { CanvasView } from './CanvasView';
import { Header } from './Header';
import { Minimap } from './Minimap';
import { SidePanel } from './SidePanel';
import { StatusBar } from './StatusBar';
import { ToolRail } from './ToolRail';
import { useCapture, useThumbUrl } from './useCapture';
import { useEditor } from './useEditor';
import styles from './Editor.module.css';

export function App() {
  const id = /^#\/capture\/(.+)$/.exec(window.location.hash)?.[1];
  const { state, rename } = useCapture(id);

  return (
    <div className={`pf-dark ${styles.root}`}>
      {state.status === 'ready' ? (
        <Editor key={state.meta.id} meta={state.meta} onRename={rename} />
      ) : (
        <p className={styles.message} role="status">
          {state.status === 'loading'
            ? ''
            : id
              ? 'This capture is no longer available.'
              : 'Nothing to edit yet. Capture a page first.'}
        </p>
      )}
    </div>
  );
}

function Editor({ meta, onRename }: { meta: CaptureMeta; onRename: (title: string) => void }) {
  const editor = useEditor(meta);
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });
  // null until the user zooms or pans: the page then simply stays fitted to the canvas.
  const [userView, setUserView] = useState<View | null>(null);
  const thumbUrl = useThumbUrl(meta.thumb);
  const content = useMemo<Size>(
    () => ({ w: meta.width / meta.scale, h: meta.height / meta.scale }),
    [meta.width, meta.height, meta.scale],
  );
  const view = useMemo(
    () => clampView(userView ?? initialView(size, content), size, content),
    [userView, size, content],
  );
  const live = useRef({ size, content, view });
  useEffect(() => {
    live.current = { size, content, view };
  });

  const update = useCallback((fn: (v: View) => View) => {
    const { size, content } = live.current;
    setUserView((prev) => fn(prev ?? initialView(size, content)));
  }, []);
  const zoomTo = useCallback(
    (zoom: number) => {
      const { size, content } = live.current;
      update((v) => clampView(zoomAt(v, zoom, { x: size.w / 2, y: size.h / 2 }), size, content));
    },
    [update],
  );
  const fit = useCallback(() => setUserView(null), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (
        t instanceof HTMLElement &&
        (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
      )
        return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === '0') {
        e.preventDefault();
        fit();
      } else if (mod && key === '1') {
        e.preventDefault();
        zoomTo(1);
      } else if (mod && (key === '=' || key === '+')) {
        e.preventDefault();
        zoomTo(stepZoom(live.current.view.zoom, 1));
      } else if (mod && key === '-') {
        e.preventDefault();
        zoomTo(stepZoom(live.current.view.zoom, -1));
      } else if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) editor.redo();
        else editor.undo();
      } else if (mod && key === 'y') {
        e.preventDefault();
        editor.redo();
      } else if (!mod && (e.key === 'Delete' || e.key === 'Backspace') && editor.selectedId) {
        e.preventDefault();
        editor.remove(editor.selectedId);
      } else if (!mod && e.key.startsWith('Arrow') && editor.selectedId && editor.tool !== 'crop') {
        e.preventDefault();
        const step = (e.shiftKey ? 10 : 1) * meta.scale;
        editor.nudge(
          e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0,
          e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0,
        );
      } else if (e.key === 'Escape') {
        if (editor.tool === 'crop') editor.cancelCrop();
        else if (editor.selectedId) editor.select(null);
        else if (editor.tool !== 'select') editor.setTool('select');
      } else if (e.key === 'Enter' && editor.tool === 'crop') {
        e.preventDefault();
        editor.applyCrop();
      } else if (!mod && !e.altKey && e.key.length === 1) {
        const def = toolByKey(e.key);
        if (def) editor.setTool(def.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fit, zoomTo, editor, meta.scale]);

  return (
    <div className={styles.app}>
      <Header
        meta={meta}
        zoom={view.zoom}
        canUndo={editor.canUndo}
        canRedo={editor.canRedo}
        onUndo={editor.undo}
        onRedo={editor.redo}
        onZoomIn={() => zoomTo(stepZoom(view.zoom, 1))}
        onZoomOut={() => zoomTo(stepZoom(view.zoom, -1))}
        onFit={fit}
        onRename={onRename}
        format={meta.lastFormat.toUpperCase()}
      />
      <ToolRail tool={editor.tool} onTool={editor.setTool} />
      <main className={styles.main}>
        {meta.truncated && (
          <p className={styles.notice} role="status">
            Capture stopped at {meta.height.toLocaleString('en-US')} px. The rest of the page
            isn&apos;t included.
          </p>
        )}
        <CanvasView
          meta={meta}
          view={view}
          size={size}
          content={content}
          editor={editor}
          onView={update}
          onSize={setSize}
        />
        {size.h > 0 && showMinimap(content, size.h, view.zoom) && (
          <Minimap
            thumbUrl={thumbUrl}
            view={view}
            size={size}
            content={content}
            onJump={(y) => update((v) => clampView({ ...v, y }, size, content))}
          />
        )}
      </main>
      <SidePanel editor={editor} />
      <StatusBar meta={meta} view={view} size={size} content={content} />
    </div>
  );
}
