import { toolById } from '@/lib/editor/tools';
import type { ToolId } from '@/lib/editor/types';
import { Kbd } from '@/ui';
import styles from './Editor.module.css';

const HINTS: Record<ToolId, string> = {
  select: 'Click an annotation to select it. Drag to move it, or press Delete to remove it.',
  crop: 'Drag the handles to choose the area to keep.',
  arrow: 'Drag on the image to draw an arrow.',
  rect: 'Drag on the image to draw a rectangle.',
  ellipse: 'Drag on the image to draw an ellipse.',
  pen: 'Draw freehand on the image.',
  highlighter: 'Drag over text to highlight it.',
  text: 'Click the image, then type.',
  step: 'Click the image to place a numbered step.',
  blur: 'Drag over what you want to hide.',
};

export function SidePanel({ tool }: { tool: ToolId }) {
  const def = toolById(tool);
  return (
    <aside className={styles.side} aria-label="Tool options">
      <div className={styles.sideTitle}>
        <h2>{def.name}</h2>
        <Kbd>{def.key}</Kbd>
      </div>
      <p className={styles.hint}>{HINTS[tool]}</p>
      <hr className={styles.sideRule} />
      <h3 className={styles.sideLabel}>Layers</h3>
      <p className={styles.hint}>Nothing added yet.</p>
    </aside>
  );
}
