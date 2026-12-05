import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import { SITE_URL, SUPPORT_EMAIL } from '@/lib/constants';
import { defaultBaseName } from '@/lib/export/export';
import { EXTENSIONS } from '@/lib/export/filename';
import { formatBytes } from '@/lib/format';
import { openTab, SHORTCUTS_URL } from '@/lib/nav';
import {
  clearCaptures,
  resetToolStyles,
  storageUsage,
  trimToLatest,
} from '@/lib/storage/housekeeping';
import { RESOLUTIONS } from '@/lib/storage/settings';
import type {
  CaptureMode,
  ExportFormat,
  PdfLayout,
  ResolutionPercent,
} from '@/lib/storage/settings';
import { useSettings } from '@/lib/storage/useSettings';
import { Button, Checkbox, Dialog, Logo, Segmented, Slider, Switch, TextField } from '@/ui';
import styles from './Options.module.css';

const MODES = [
  { value: 'full', label: 'Full page' },
  { value: 'visible', label: 'Visible area' },
  { value: 'region', label: 'Region' },
] as const;
const FORMATS = [
  { value: 'png', label: 'PNG' },
  { value: 'jpeg', label: 'JPEG' },
  { value: 'pdf', label: 'PDF' },
] as const;
const LAYOUTS = [
  { value: 'tall', label: 'One tall page' },
  { value: 'a4', label: 'A4 pages' },
  { value: 'letter', label: 'Letter pages' },
] as const;

/** A fixed moment for the file-name example, so the preview doesn't change between renders. */
const EXAMPLE_TIME = Date.UTC(2026, 0, 15, 12);

type Confirm = null | 'clear' | 'off';

export function Options() {
  const [settings, update] = useSettings();
  const [usage, setUsage] = useState<{ count: number; bytes: number } | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [status, setStatus] = useState('');

  useEffect(() => {
    void storageUsage().then(setUsage);
  }, []);
  const refresh = () => void storageUsage().then(setUsage);

  if (!settings) return <main className={styles.page} />;

  const example = `${defaultBaseName(settings.filenameTemplate, {
    host: 'northwind.dev',
    title: 'Pricing',
    createdAt: EXAMPLE_TIME,
  })}.${EXTENSIONS[settings.format]}`;

  async function deleteAll() {
    await clearCaptures();
    setConfirm(null);
    setStatus('Saved captures deleted.');
    refresh();
  }

  async function turnHistoryOff() {
    await trimToLatest();
    update({ keepHistory: false });
    setConfirm(null);
    setStatus('History is off. Only your latest capture is kept.');
    refresh();
  }

  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <Logo />
        <h1>Pagefall settings</h1>
      </header>

      <section className={styles.section} aria-labelledby="h-capture">
        <h2 id="h-capture">Capture defaults</h2>
        <div className={styles.card}>
          <div className={styles.field}>
            <span className="pf-label">Default capture</span>
            <Segmented
              aria-label="Default capture"
              value={settings.mode}
              options={MODES}
              onChange={(mode: CaptureMode) => update({ mode })}
            />
          </div>
          <label className={styles.row}>
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>Open editor after capture</span>
              <span className={styles.help}>
                When off, Pagefall saves the capture straight to your downloads folder.
              </span>
            </span>
            <Switch
              checked={settings.openEditor}
              onChange={(openEditor) => update({ openEditor })}
            />
          </label>
          <div className={styles.actions}>
            <Button variant="secondary" size="sm" onClick={() => void openTab(SHORTCUTS_URL)}>
              Change keyboard shortcuts
            </Button>
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="h-export">
        <h2 id="h-export">Export defaults</h2>
        <div className={styles.card}>
          <div className={styles.field}>
            <span className="pf-label">Format</span>
            <Segmented
              aria-label="Format"
              value={settings.format}
              options={FORMATS}
              onChange={(format: ExportFormat) => update({ format })}
            />
          </div>
          {settings.format === 'jpeg' && (
            <Slider
              label="JPEG quality"
              min={40}
              max={100}
              value={settings.jpegQuality}
              onChange={(jpegQuality) => update({ jpegQuality })}
              format={(v) => `${v}%`}
            />
          )}
          {settings.format === 'pdf' && (
            <div className={styles.field}>
              <span className="pf-label">PDF layout</span>
              <Segmented
                aria-label="PDF layout"
                value={settings.pdfLayout}
                options={LAYOUTS}
                onChange={(pdfLayout: PdfLayout) => update({ pdfLayout })}
              />
            </div>
          )}
          <div className={styles.field}>
            <span className="pf-label">Resolution</span>
            <Segmented
              aria-label="Resolution"
              value={String(settings.resolution) as `${ResolutionPercent}`}
              options={RESOLUTIONS.map((r) => ({
                value: String(r) as `${ResolutionPercent}`,
                label: r === 100 ? 'Original' : `${r}%`,
              }))}
              onChange={(v) => update({ resolution: Number(v) as ResolutionPercent })}
            />
            <p className={styles.help}>
              Original keeps every pixel Pagefall captured, which is the highest available. Smaller
              sizes make smaller files. You can change this for each download.
            </p>
          </div>
          <div className={styles.field}>
            <TextField
              label="File name"
              mono
              value={settings.filenameTemplate}
              maxLength={120}
              onChange={(filenameTemplate) => update({ filenameTemplate })}
            />
            <p className={styles.help}>
              Use <span className="pf-mono">{'{host}'}</span>,{' '}
              <span className="pf-mono">{'{title}'}</span> and{' '}
              <span className="pf-mono">{'{date}'}</span>. Example:{' '}
              <span className="pf-mono">{example}</span>
            </p>
          </div>
          <Checkbox
            checked={settings.includeAnnotations}
            onChange={(includeAnnotations) => update({ includeAnnotations })}
          >
            Include annotations (blur always applied)
          </Checkbox>
          <Checkbox
            checked={settings.rememberExportSettings}
            onChange={(rememberExportSettings) => update({ rememberExportSettings })}
          >
            Remember export settings
          </Checkbox>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="h-editor">
        <h2 id="h-editor">Editor</h2>
        <div className={styles.card}>
          <div className={styles.row}>
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>Tool styles</span>
              <span className={styles.help}>
                Each tool remembers the colour and size you used last.
              </span>
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                resetToolStyles();
                setStatus('Tool styles reset.');
              }}
            >
              Reset tool styles
            </Button>
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="h-history">
        <h2 id="h-history">History &amp; storage</h2>
        <div className={styles.card}>
          <label className={styles.row}>
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>Keep recent captures</span>
              <span className={styles.help}>
                Lets you reopen and keep editing your last 20 captures. Stored on this device only.
                Turning it off keeps just your latest capture.
              </span>
            </span>
            <Switch
              checked={settings.keepHistory}
              onChange={(keep) => {
                if (keep) update({ keepHistory: true });
                else if ((usage?.count ?? 0) > 1) setConfirm('off');
                else update({ keepHistory: false });
              }}
            />
          </label>
          <div className={styles.row}>
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>Saved captures</span>
              <span className={styles.help} data-testid="usage">
                {usage === null
                  ? ' '
                  : usage.count === 0
                    ? 'None'
                    : `${usage.count} ${usage.count === 1 ? 'capture' : 'captures'} · ${formatBytes(usage.bytes)}`}
              </span>
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={!usage || usage.count === 0}
              onClick={() => setConfirm('clear')}
            >
              Clear all captures
            </Button>
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="h-about">
        <h2 id="h-about">About</h2>
        <div className={styles.card}>
          <dl className={styles.about}>
            <dt>Version</dt>
            <dd className="pf-mono">{browser.runtime.getManifest().version}</dd>
            <dt>Privacy policy</dt>
            <dd>
              <a href={`${SITE_URL}/privacy.html`} target="_blank" rel="noreferrer">
                Read the policy
              </a>
              <div className={`${styles.help} pf-mono`}>{SITE_URL}/privacy.html</div>
            </dd>
            <dt>Support</dt>
            <dd>
              <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
            </dd>
          </dl>
          <p className={styles.help}>
            Pagefall is free. It has no accounts, payments or tracking, and it never sends your
            screenshots anywhere.
          </p>
        </div>
      </section>

      <p className={styles.status} role="status">
        {status}
      </p>

      <Dialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === 'off' ? 'Turn off history?' : 'Delete all saved captures?'}
        width={440}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => void (confirm === 'off' ? turnHistoryOff() : deleteAll())}
            >
              {confirm === 'off' ? 'Turn off' : 'Delete all'}
            </Button>
          </>
        }
      >
        <p className={styles.help}>
          {confirm === 'off'
            ? `This deletes ${(usage?.count ?? 1) - 1} older ${(usage?.count ?? 0) === 2 ? 'capture' : 'captures'} and their edits from this browser. Your latest capture stays. It can't be undone.`
            : "This removes every saved capture and its edits from this browser. It can't be undone."}
        </p>
      </Dialog>
    </main>
  );
}
