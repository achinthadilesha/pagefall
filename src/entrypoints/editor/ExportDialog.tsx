import { useEffect, useMemo, useRef, useState } from 'react';
import type { Theme } from '@/lib/editor/render';
import { effectiveCrop } from '@/lib/editor/crop';
import { formatBytes } from '@/lib/format';
import { composeCapture, exportPxPerCss, outputSize } from '@/lib/export/compose';
import type { Composed } from '@/lib/export/compose';
import { saveBlob } from '@/lib/export/download';
import { encodeComposed, estimateBytes } from '@/lib/export/encode';
import { defaultBaseName } from '@/lib/export/export';
import { EXTENSIONS, sanitizeBaseName } from '@/lib/export/filename';
import { pageCount } from '@/lib/export/pdfLayout';
import type { Doc } from '@/lib/editor/annotations';
import type { CaptureMeta } from '@/lib/storage/captures';
import { RESOLUTIONS, saveSettings } from '@/lib/storage/settings';
import type { ExportFormat, PdfLayout, ResolutionPercent, Settings } from '@/lib/storage/settings';
import { Button, Checkbox, Dialog, Segmented, Slider, TextField, cx } from '@/ui';
import styles from './Editor.module.css';

interface Props {
  open: boolean;
  onClose: () => void;
  meta: CaptureMeta;
  doc: Doc;
  settings: Settings;
  theme: Theme;
  /** Called after a successful download with the file name and format. */
  onSaved: (filename: string, format: ExportFormat) => void;
  onError: (message: string) => void;
}

const FORMATS: ReadonlyArray<{ value: ExportFormat; label: string; hint: string }> = [
  { value: 'png', label: 'PNG', hint: 'Lossless, sharp text' },
  { value: 'jpeg', label: 'JPEG', hint: 'Smaller, for sharing' },
  { value: 'pdf', label: 'PDF', hint: 'Print & documents' },
];

const LAYOUTS: ReadonlyArray<{ value: PdfLayout; label: string }> = [
  { value: 'tall', label: 'One tall page' },
  { value: 'a4', label: 'Split into A4 pages' },
  { value: 'letter', label: 'Split into Letter pages' },
];

export function ExportDialog(p: Props) {
  // The form is rebuilt each time the dialog opens, so it always starts from the saved settings.
  return (
    <Dialog open={p.open} onClose={p.onClose} title="Download capture">
      {p.open ? <Form {...p} /> : null}
    </Dialog>
  );
}

function Form({ onClose, meta, doc, settings, theme, onSaved, onError }: Props) {
  const [format, setFormat] = useState<ExportFormat>(settings.format);
  const [quality, setQuality] = useState(settings.jpegQuality);
  const [resolution, setResolution] = useState<ResolutionPercent>(settings.resolution);
  const [layout, setLayout] = useState<PdfLayout>(settings.pdfLayout);
  const [include, setInclude] = useState(settings.includeAnnotations);
  const [remember, setRemember] = useState(settings.rememberExportSettings);
  const [base, setBase] = useState(() => defaultBaseName(settings.filenameTemplate, meta));
  const [busy, setBusy] = useState(false);

  const pxPerCss = exportPxPerCss(meta.scale, resolution);
  const crop = useMemo(
    () => effectiveCrop(doc.crop, meta.width, meta.height),
    [doc.crop, meta.width, meta.height],
  );
  const out = outputSize(crop.w, crop.h, pxPerCss / meta.scale);

  // The composed image is shared by the estimate and the download, and rebuilt only when it would change.
  const composedKey = `${pxPerCss}|${include}`;
  const composed = useRef<{ key: string; promise: Promise<Composed> }>(undefined);
  const getComposed = () => {
    if (composed.current?.key !== composedKey) {
      const promise = composeCapture(meta, doc, { pxPerCss, includeAnnotations: include, theme });
      composed.current = { key: composedKey, promise };
      // A failed attempt must not stick: the next try composes again.
      promise.catch(() => {
        if (composed.current?.promise === promise) composed.current = undefined;
      });
    }
    return composed.current.promise;
  };

  const sizeKey = `${composedKey}|${format}|${format === 'jpeg' ? quality : ''}|${format === 'pdf' ? layout : ''}`;
  const [estimate, setEstimate] = useState<{ key: string; bytes: number | null }>();
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      getComposed()
        .then((c) => estimateBytes(c, { format, jpegQuality: quality, pdfLayout: layout }))
        .then((bytes) => !cancelled && setEstimate({ key: sizeKey, bytes }))
        .catch(() => !cancelled && setEstimate({ key: sizeKey, bytes: null }));
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // getComposed depends on the same values as sizeKey.
  }, [sizeKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () => () => {
      composed.current = undefined; // let the big canvas go when the dialog closes
    },
    [],
  );

  const ext = EXTENSIONS[format];
  const note =
    estimate?.key === sizeKey
      ? estimate.bytes === null
        ? 'Size unavailable'
        : `Estimated size ${formatBytes(estimate.bytes)}`
      : 'Estimating size…';

  async function download() {
    setBusy(true);
    try {
      const filename = `${sanitizeBaseName(base)}.${ext}`;
      const blob = await encodeComposed(await getComposed(), {
        format,
        jpegQuality: quality,
        pdfLayout: layout,
      });
      await saveBlob(blob, filename);
      await saveSettings(
        remember
          ? {
              format,
              jpegQuality: quality,
              resolution,
              pdfLayout: layout,
              includeAnnotations: include,
              rememberExportSettings: true,
            }
          : { rememberExportSettings: false },
      );
      onSaved(filename, format);
    } catch (e) {
      onError(e instanceof Error && e.message ? e.message : "Couldn't save the file. Try again.");
      setBusy(false);
    }
  }

  return (
    <form
      className={styles.exportForm}
      onSubmit={(e) => {
        e.preventDefault();
        void download();
      }}
    >
      <div role="radiogroup" aria-label="Format" className={styles.formats}>
        {FORMATS.map((f) => (
          <button
            key={f.value}
            type="button"
            role="radio"
            aria-checked={format === f.value}
            className={cx(styles.formatCard, format === f.value && styles.formatOn)}
            onClick={() => setFormat(f.value)}
          >
            <span className="pf-mono">{f.label}</span>
            <span className={styles.formatHint}>{f.hint}</span>
          </button>
        ))}
      </div>

      {format === 'jpeg' && (
        <Slider
          label="Quality"
          min={40}
          max={100}
          value={quality}
          onChange={setQuality}
          format={(v) => `${v}%`}
        />
      )}

      {format === 'pdf' && (
        <fieldset className={styles.layoutList}>
          <legend className="pf-label">Page layout</legend>
          {LAYOUTS.map((l) => {
            const pages = pageCount(out.w, out.h, l.value, pxPerCss);
            return (
              <label key={l.value} className={styles.layoutRow}>
                <input
                  type="radio"
                  name="layout"
                  checked={layout === l.value}
                  onChange={() => setLayout(l.value)}
                />
                <span>{l.label}</span>
                <span className={styles.layoutHint}>
                  {l.value === 'tall' ? '1 page' : `${pages} ${pages === 1 ? 'page' : 'pages'}`}
                </span>
              </label>
            );
          })}
        </fieldset>
      )}

      <div className={styles.field}>
        <span className="pf-label" id="resolution-label">
          Resolution
        </span>
        <Segmented
          aria-label="Resolution"
          value={String(resolution) as `${ResolutionPercent}`}
          options={RESOLUTIONS.map((r) => ({
            value: String(r) as `${ResolutionPercent}`,
            label: r === 100 ? 'Original' : `${r}%`,
          }))}
          onChange={(v) => setResolution(Number(v) as ResolutionPercent)}
        />
        <p className={styles.layoutHint} data-testid="export-size">
          {out.w} × {out.h} px{resolution === 100 ? ' · highest available' : ''}
        </p>
      </div>

      <TextField
        label="File name"
        mono
        value={base}
        suffix={`.${ext}`}
        maxLength={120}
        onChange={setBase}
        onBlur={() => setBase((b) => sanitizeBaseName(b))}
      />

      <div className={styles.checks}>
        <Checkbox checked={include} onChange={setInclude}>
          Include annotations (blur always applied)
        </Checkbox>
        <Checkbox checked={remember} onChange={setRemember}>
          Remember these settings
        </Checkbox>
      </div>

      <div className={styles.exportFoot}>
        <span className={styles.note} role="status">
          {note}
        </span>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" type="submit" disabled={busy}>
          {busy ? 'Saving…' : `Download .${ext}`}
        </Button>
      </div>
    </form>
  );
}
