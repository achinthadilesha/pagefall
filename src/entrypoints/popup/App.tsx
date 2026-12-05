import { Camera, History, Info, Settings as SettingsIcon } from 'lucide-react';
import { browser } from 'wxt/browser';
import { Button, IconButton, Kbd, Logo, Segmented, Switch, Tile } from '@/ui';
import { sendMessage } from '@/lib/messaging';
import { openTab, SHORTCUTS_URL } from '@/lib/nav';
import type { CaptureMode, ExportFormat } from '@/lib/storage/settings';
import { useActiveTab, useRecents, useSettings, useShortcuts } from './hooks';
import { FullPageIcon, RegionIcon, VisibleAreaIcon } from './icons';
import { RecentList } from './RecentList';
import styles from './Popup.module.css';

const MODES: ReadonlyArray<{
  mode: CaptureMode;
  name: string;
  icon: () => React.JSX.Element;
  cta: string;
}> = [
  { mode: 'full', name: 'Full page', icon: FullPageIcon, cta: 'Capture full page' },
  { mode: 'visible', name: 'Visible area', icon: VisibleAreaIcon, cta: 'Capture visible area' },
  { mode: 'region', name: 'Region', icon: RegionIcon, cta: 'Select a region' },
];

const FORMATS = [
  { value: 'png', label: 'PNG' },
  { value: 'jpeg', label: 'JPEG' },
  { value: 'pdf', label: 'PDF' },
] as const;

const editorUrl = (hash = '') => browser.runtime.getURL(`/editor.html${hash}`);

export function App() {
  const [settings, update] = useSettings();
  const tab = useActiveTab();
  const shortcuts = useShortcuts();
  const recents = useRecents();

  if (!settings || !tab) return <div className={styles.popup} />;

  const blocked = tab.verdict.kind === 'restricted' || tab.needsFileAccess;
  const current = MODES.find((m) => m.mode === settings.mode) ?? MODES[0]!;

  async function capture() {
    if (blocked || tab?.id === undefined || tab.windowId === undefined || !settings) return;
    await sendMessage({
      type: 'CAPTURE_START',
      mode: settings.mode,
      tabId: tab.id,
      windowId: tab.windowId,
    });
    window.close();
  }

  return (
    <div className={styles.popup}>
      <header className={styles.header}>
        <Logo />
        <span className={styles.name}>Pagefall</span>
        <span className={styles.spacer} />
        <IconButton
          label="History"
          icon={<History size={18} strokeWidth={1.75} />}
          onClick={() => void openTab(editorUrl('#/history'))}
        />
        <IconButton
          label="Settings"
          icon={<SettingsIcon size={18} strokeWidth={1.75} />}
          onClick={() => void browser.runtime.openOptionsPage()}
        />
      </header>

      <main className={styles.main}>
        <section className={styles.section}>
          <h2 className="pf-label">Capture</h2>
          {blocked ? (
            <div className={styles.notice} role="status">
              <Info size={18} strokeWidth={1.75} aria-hidden="true" />
              <p>
                {tab.needsFileAccess
                  ? "Allow access to file URLs in Pagefall's extension settings to capture this page."
                  : "Chrome doesn't allow capturing this page."}
              </p>
            </div>
          ) : (
            <div className={styles.tiles}>
              {MODES.map(({ mode, name, icon: Icon }) => (
                <Tile
                  key={mode}
                  label={name}
                  icon={<Icon />}
                  shortcut={shortcuts[mode] ? <Kbd>{shortcuts[mode]}</Kbd> : undefined}
                  selected={settings.mode === mode}
                  onClick={() => update({ mode })}
                />
              ))}
            </div>
          )}
        </section>

        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h2 className="pf-label">Save as</h2>
            {settings.format === 'jpeg' ? (
              <span className={styles.quality}>
                Quality <span className="pf-mono">{settings.jpegQuality}%</span>
              </span>
            ) : null}
          </div>
          <Segmented
            aria-label="File format"
            value={settings.format}
            options={FORMATS}
            onChange={(format: ExportFormat) => update({ format })}
          />
        </section>

        <label className={styles.toggle}>
          <span>Open editor after capture</span>
          <Switch
            aria-label="Open editor after capture"
            checked={settings.openEditor}
            onChange={(openEditor) => update({ openEditor })}
          />
        </label>

        <Button
          variant="primary"
          size="lg"
          fullWidth
          disabled={blocked}
          icon={<Camera size={18} strokeWidth={2} />}
          onClick={() => void capture()}
        >
          {current.cta}
        </Button>

        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h2 className="pf-label">Recent</h2>
            <a
              href="editor.html#/history"
              className={styles.link}
              onClick={(e) => {
                e.preventDefault();
                void openTab(editorUrl('#/history'));
              }}
            >
              See all
            </a>
          </div>
          <RecentList
            items={recents}
            onOpen={(item) => void openTab(editorUrl(`#/capture/${item.id}`))}
          />
        </section>
      </main>

      <footer className={styles.footer}>
        <span>Processed on your device</span>
        <a
          href={SHORTCUTS_URL}
          className={styles.link}
          onClick={(e) => {
            e.preventDefault();
            void openTab(SHORTCUTS_URL);
          }}
        >
          Keyboard shortcuts
        </a>
      </footer>
    </div>
  );
}
