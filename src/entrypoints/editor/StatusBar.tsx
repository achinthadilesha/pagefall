import type { CaptureMeta } from '@/lib/storage/captures';
import { visibleRange } from '@/lib/editor/viewport';
import type { Size, View } from '@/lib/editor/viewport';
import styles from './Editor.module.css';

export function StatusBar({
  meta,
  view,
  size,
  content,
}: {
  meta: CaptureMeta;
  view: View;
  size: Size;
  content: Size;
}) {
  const [a, b] = visibleRange(view, size.h, content.h);
  const fmt = (n: number) => Math.round(n * meta.scale).toLocaleString('en-US');
  return (
    <footer className={styles.status}>
      <span className="pf-mono">
        {meta.width} × {meta.height.toLocaleString('en-US')}
      </span>
      <span>
        Viewing {fmt(a)} – {fmt(b)} px
      </span>
      <span className={styles.statusRight}>Hold Space to pan · Ctrl + scroll to zoom</span>
    </footer>
  );
}
