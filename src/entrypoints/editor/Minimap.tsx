import { useRef } from 'react';
import { minimapBox, minimapToViewY } from '@/lib/editor/viewport';
import type { Size, View } from '@/lib/editor/viewport';
import styles from './Editor.module.css';

interface Props {
  thumbUrl: string | undefined;
  view: View;
  size: Size;
  content: Size;
  onJump: (y: number) => void;
}

/** Page overview for tall captures. Click or drag to move the viewport. */
export function Minimap({ thumbUrl, view, size, content, onJump }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const box = minimapBox(view, size.h, content.h);

  function jump(e: React.PointerEvent) {
    const r = ref.current?.getBoundingClientRect();
    if (!r || r.height === 0) return;
    onJump(minimapToViewY((e.clientY - r.top) / r.height, view, size.h, content.h));
  }

  return (
    <div
      ref={ref}
      className={styles.minimap}
      role="slider"
      tabIndex={0}
      aria-label="Page position"
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round((box.top / Math.max(1e-6, 1 - box.height)) * 100) || 0}
      data-testid="minimap"
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        jump(e);
      }}
      onPointerMove={(e) => dragging.current && jump(e)}
      onPointerUp={(e) => {
        dragging.current = false;
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onKeyDown={(e) => {
        const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        onJump(view.y - step * size.h * 0.5);
      }}
    >
      {thumbUrl && <img src={thumbUrl} alt="" className={styles.minimapImg} draggable={false} />}
      <div
        className={styles.minimapBox}
        style={{ top: `${box.top * 100}%`, height: `${box.height * 100}%` }}
      />
    </div>
  );
}
