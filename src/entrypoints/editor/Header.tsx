import { ChevronDown, Copy, Download, Redo2, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { captureSummary } from '@/lib/editor/labels';
import type { CaptureMeta } from '@/lib/storage/captures';
import { Button, IconButton, Logo } from '@/ui';
import styles from './Editor.module.css';

interface Props {
  meta: CaptureMeta;
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onRename: (title: string) => void;
  onCopy?: () => void;
  onDownload?: () => void;
  format: string;
}

function Title({ title, onRename }: { title: string; onRename: (t: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);

  function commit() {
    setEditing(false);
    const next = draft.trim();
    if (next && next !== title) onRename(next);
  }
  if (editing) {
    return (
      <input
        ref={input}
        className={styles.titleInput}
        aria-label="Capture title"
        value={draft}
        maxLength={200}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') {
            setDraft(title);
            setEditing(false);
          }
        }}
      />
    );
  }
  return (
    <button
      type="button"
      className={styles.title}
      title="Rename"
      onClick={() => {
        setDraft(title);
        setEditing(true);
      }}
    >
      {title}
    </button>
  );
}

export function Header(p: Props) {
  return (
    <header className={styles.header}>
      <div className={styles.headLeft}>
        <Logo />
        <div className={styles.titleBlock}>
          <Title title={p.meta.title} onRename={p.onRename} />
          <span className={styles.meta}>{captureSummary(p.meta)}</span>
        </div>
      </div>
      <div className={styles.headCenter} role="toolbar" aria-label="History and zoom">
        <IconButton
          label="Undo"
          icon={<Undo2 size={18} />}
          disabled={!p.canUndo}
          onClick={p.onUndo}
        />
        <IconButton
          label="Redo"
          icon={<Redo2 size={18} />}
          disabled={!p.canRedo}
          onClick={p.onRedo}
        />
        <span className={styles.divider} aria-hidden="true" />
        <IconButton label="Zoom out" icon={<ZoomOut size={18} />} onClick={p.onZoomOut} />
        <span className={styles.zoomValue} data-testid="zoom-value" aria-live="polite">
          {Math.round(p.zoom * 100)}%
        </span>
        <IconButton label="Zoom in" icon={<ZoomIn size={18} />} onClick={p.onZoomIn} />
        <Button variant="ghost" size="sm" onClick={p.onFit}>
          Fit width
        </Button>
      </div>
      <div className={styles.headRight}>
        <Button
          variant="secondary"
          size="sm"
          icon={<Copy size={16} />}
          onClick={p.onCopy}
          disabled={!p.onCopy}
        >
          Copy
        </Button>
        <Button
          variant="primary"
          size="sm"
          icon={<Download size={16} />}
          onClick={p.onDownload}
          disabled={!p.onDownload}
        >
          Download
          <span className={styles.chip}>{p.format}</span>
          <ChevronDown size={14} aria-hidden="true" />
        </Button>
      </div>
    </header>
  );
}
