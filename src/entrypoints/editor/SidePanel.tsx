import { Eye, EyeOff } from 'lucide-react';
import { useMemo } from 'react';
import { clampTextSize, HIGHLIGHTER_STROKES, layerName, STROKES } from '@/lib/editor/annotations';
import { CROP_ASPECTS } from '@/lib/editor/crop';
import type { CropAspect } from '@/lib/editor/crop';
import { readSwatches } from '@/lib/editor/palette';
import { toolById } from '@/lib/editor/tools';
import type { Annotation, BlurStyle, ToolId } from '@/lib/editor/types';
import { Button, cx, Kbd, Segmented, Slider, Switch, TextField } from '@/ui';
import type { Editor } from './useEditor';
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

type StyledKind = 'arrow' | 'rect' | 'ellipse' | 'pen' | 'highlighter' | 'text' | 'step' | 'blur';
const STYLED = new Set<string>([
  'arrow',
  'rect',
  'ellipse',
  'pen',
  'highlighter',
  'text',
  'step',
  'blur',
]);

const STROKE_OPTIONS = [
  { value: 'thin', label: 'Thin' },
  { value: 'medium', label: 'Medium' },
  { value: 'bold', label: 'Bold' },
] as const;
const BLUR_OPTIONS = [
  { value: 'blur', label: 'Blur' },
  { value: 'pixelate', label: 'Pixelate' },
  { value: 'redact', label: 'Redact' },
] as const;

function Swatches({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  const swatches = useMemo(() => readSwatches(), []);
  return (
    <div className={styles.field}>
      <span className={styles.sideLabel} id="swatch-label">
        Color
      </span>
      <div role="radiogroup" aria-labelledby="swatch-label" className={styles.swatches}>
        {swatches.map((s) => (
          <button
            key={s.name}
            type="button"
            role="radio"
            aria-checked={s.value.toLowerCase() === value.toLowerCase()}
            aria-label={s.name}
            title={s.name}
            className={styles.swatch}
            style={{ background: s.value }}
            onClick={() => onChange(s.value)}
          />
        ))}
      </div>
    </div>
  );
}

function strokeName(stroke: number, table: Record<string, number>): 'thin' | 'medium' | 'bold' {
  return (Object.entries(table).find(([, v]) => v === stroke)?.[0] ?? 'medium') as
    'thin' | 'medium' | 'bold';
}

function Controls({ editor, kind }: { editor: Editor; kind: StyledKind }) {
  const sel = editor.selected?.kind === kind ? editor.selected : undefined;
  const st = editor.styles;
  switch (kind) {
    case 'arrow':
    case 'rect':
    case 'ellipse':
    case 'pen':
    case 'highlighter': {
      const cur = sel && 'stroke' in sel ? { color: sel.color, stroke: sel.stroke } : st[kind];
      const table = kind === 'highlighter' ? HIGHLIGHTER_STROKES : STROKES;
      return (
        <>
          <Swatches value={cur.color} onChange={(color) => editor.setStyle(kind, { color })} />
          <div className={styles.field}>
            <span className={styles.sideLabel} id="stroke-label">
              Stroke
            </span>
            <Segmented
              size="sm"
              aria-label="Stroke"
              value={strokeName(cur.stroke, table)}
              options={STROKE_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} ${table[o.value]}`,
              }))}
              onChange={(v) => editor.setStyle(kind, { stroke: table[v] })}
            />
          </div>
        </>
      );
    }
    case 'text': {
      const cur = sel?.kind === 'text' ? sel : st.text;
      return (
        <>
          <Swatches value={cur.color} onChange={(color) => editor.setStyle('text', { color })} />
          <TextField
            label="Size"
            type="number"
            inputMode="numeric"
            min={12}
            max={72}
            mono
            value={String(cur.size)}
            onChange={(v) =>
              v !== '' && editor.setStyle('text', { size: clampTextSize(Number(v)) }, true)
            }
          />
          <label className={styles.switchRow}>
            Label background
            <Switch
              checked={cur.labelBg}
              onChange={(labelBg) => editor.setStyle('text', { labelBg })}
            />
          </label>
        </>
      );
    }
    case 'step': {
      const cur = sel?.kind === 'step' ? sel : st.step;
      return (
        <Swatches value={cur.color} onChange={(color) => editor.setStyle('step', { color })} />
      );
    }
    case 'blur': {
      const cur = sel?.kind === 'blur' ? sel : st.blur;
      return (
        <>
          <div className={styles.field}>
            <span className={styles.sideLabel}>Style</span>
            <Segmented
              size="sm"
              aria-label="Blur style"
              value={cur.style}
              options={BLUR_OPTIONS}
              onChange={(style: BlurStyle) => editor.setStyle('blur', { style })}
            />
          </div>
          {cur.style !== 'redact' && (
            <Slider
              label="Strength"
              min={0}
              max={100}
              value={cur.strength}
              onChange={(strength) => editor.setStyle('blur', { strength }, true)}
            />
          )}
          <p className={styles.hint}>
            Blur is baked into exported pixels. The original can&apos;t be recovered from the saved
            file.
          </p>
        </>
      );
    }
  }
}

function CropControls({ editor }: { editor: Editor }) {
  return (
    <>
      <div className={styles.field}>
        <span className={styles.sideLabel}>Aspect</span>
        <Segmented
          size="sm"
          aria-label="Crop aspect"
          value={editor.cropAspect}
          options={CROP_ASPECTS}
          onChange={(a: CropAspect) => editor.setCropAspect(a)}
        />
      </div>
      <div className={styles.row}>
        <Button variant="primary" size="sm" onClick={editor.applyCrop}>
          Apply crop
        </Button>
        <Button variant="ghost" size="sm" onClick={editor.cancelCrop}>
          Cancel
        </Button>
      </div>
      {editor.doc.crop && (
        <Button variant="secondary" size="sm" onClick={editor.resetCrop}>
          Remove crop
        </Button>
      )}
      <p className={styles.hint}>
        <Kbd>Enter</Kbd> applies the crop. <Kbd>Esc</Kbd> cancels it. The full image is kept, so you
        can change the crop later.
      </p>
    </>
  );
}

function LayerSwatch({ a }: { a: Annotation }) {
  const color = a.kind === 'blur' ? undefined : a.color;
  return (
    <span
      className={cx(styles.dot, a.kind === 'blur' && styles.dotBlur)}
      style={color ? { background: color } : undefined}
    />
  );
}

function Layers({ editor }: { editor: Editor }) {
  // Newest on top, like a layers panel.
  const rows = [...editor.doc.annotations].reverse();
  return (
    <section aria-labelledby="layers-label" className={styles.layers}>
      <h3 className={styles.sideLabel} id="layers-label">
        Layers
      </h3>
      {rows.length === 0 ? (
        <p className={styles.hint}>Nothing added yet.</p>
      ) : (
        <ul className={styles.layerList}>
          {rows.map((a) => (
            <li
              key={a.id}
              className={cx(
                styles.layer,
                a.id === editor.selectedId && styles.layerOn,
                a.hidden && styles.layerHidden,
              )}
              data-testid="layer"
            >
              <button
                type="button"
                className={styles.layerMain}
                aria-pressed={a.id === editor.selectedId}
                onClick={() => editor.select(a.id)}
              >
                <LayerSwatch a={a} />
                <span className={styles.layerName}>{layerName(a)}</span>
              </button>
              <button
                type="button"
                className={styles.eye}
                aria-label={`${a.hidden ? 'Show' : 'Hide'} ${layerName(a)}`}
                onClick={() => editor.update(a.id, { hidden: !a.hidden })}
              >
                {a.hidden ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function SidePanel({ editor }: { editor: Editor }) {
  const { tool, selected } = editor;
  // With the Select tool the panel edits what is selected; with a drawing tool it edits that tool's style.
  const kind: StyledKind | undefined =
    tool === 'select'
      ? selected && STYLED.has(selected.kind)
        ? (selected.kind as StyledKind)
        : undefined
      : STYLED.has(tool)
        ? (tool as StyledKind)
        : undefined;
  const def = toolById(tool);
  const title = tool === 'select' && selected ? layerName(selected) : def.name;
  return (
    <aside className={styles.side} aria-label="Tool options">
      <div className={styles.sideTitle}>
        <h2>{title}</h2>
        <Kbd>{def.key}</Kbd>
      </div>
      {tool === 'crop' ? (
        <CropControls editor={editor} />
      ) : kind ? (
        <Controls editor={editor} kind={kind} />
      ) : null}
      {!kind && tool !== 'crop' && <p className={styles.hint}>{HINTS[tool]}</p>}
      {kind && !selected && tool !== 'blur' && <p className={styles.hint}>{HINTS[tool]}</p>}
      <hr className={styles.sideRule} />
      <Layers editor={editor} />
    </aside>
  );
}
