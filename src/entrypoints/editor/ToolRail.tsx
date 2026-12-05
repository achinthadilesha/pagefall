import {
  Circle,
  Crop,
  Droplet,
  Highlighter,
  ListOrdered,
  MousePointer2,
  MoveUpRight,
  Pencil,
  Square,
  Type,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { TOOLS } from '@/lib/editor/tools';
import type { ToolId } from '@/lib/editor/types';
import { IconButton } from '@/ui';
import styles from './Editor.module.css';

const ICONS: Record<ToolId, ReactNode> = {
  select: <MousePointer2 size={20} />,
  crop: <Crop size={20} />,
  arrow: <MoveUpRight size={20} />,
  rect: <Square size={20} />,
  ellipse: <Circle size={20} />,
  pen: <Pencil size={20} />,
  highlighter: <Highlighter size={20} />,
  text: <Type size={20} />,
  step: <ListOrdered size={20} />,
  blur: <Droplet size={20} />,
};

export function ToolRail({ tool, onTool }: { tool: ToolId; onTool: (t: ToolId) => void }) {
  return (
    <nav className={styles.rail} aria-label="Tools">
      {TOOLS.map((t, i) => (
        <div key={t.id} className={styles.railItem}>
          {i > 0 && TOOLS[i - 1]!.group !== t.group && (
            <span className={styles.railDivider} aria-hidden="true" />
          )}
          <IconButton
            size="tool"
            label={`${t.name} (${t.key})`}
            title={`${t.name} · ${t.key}`}
            icon={ICONS[t.id]}
            active={tool === t.id}
            onClick={() => onTool(t.id)}
          />
        </div>
      ))}
    </nav>
  );
}
