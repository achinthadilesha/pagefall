import { useState } from 'react';
import {
  Camera,
  Crop,
  History,
  Monitor,
  MousePointer2,
  Redo2,
  Scan,
  Settings,
  Undo2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  IconButton,
  Kbd,
  Logo,
  Segmented,
  Slider,
  Switch,
  TextField,
  Tile,
  cx,
} from '@/ui';
import styles from './UiPlayground.module.css';

type Format = 'png' | 'jpeg' | 'pdf';
type Mode = 'full' | 'visible' | 'region';

function Gallery({ dark }: { dark: boolean }) {
  const [format, setFormat] = useState<Format>('png');
  const [mode, setMode] = useState<Mode>('full');
  const [on, setOn] = useState(true);
  const [quality, setQuality] = useState(90);
  const [name, setName] = useState('northwind-dev-pricing-2026-12-04');
  const [checked, setChecked] = useState(true);
  const [tool, setTool] = useState('select');
  const [open, setOpen] = useState(false);
  const theme = dark ? 'dark' : 'light';

  return (
    <section
      className={cx(styles.panel, dark && 'pf-dark')}
      aria-label={`${theme} theme`}
      data-theme={theme}
    >
      <h2 className={styles.h2}>{dark ? 'Dark (editor)' : 'Light (popup, options)'}</h2>

      <div className={styles.row}>
        <Logo />
        <Button variant="primary" size="lg" icon={<Camera size={18} strokeWidth={2} />}>
          Capture full page
        </Button>
        <Button variant="primary">Primary</Button>
        <Button>Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="primary" disabled>
          Disabled
        </Button>
      </div>

      <div className={styles.row}>
        <IconButton label="History" icon={<History size={18} strokeWidth={1.75} />} />
        <IconButton label="Settings" icon={<Settings size={18} strokeWidth={1.75} />} />
        <IconButton label="Undo" icon={<Undo2 size={18} strokeWidth={1.8} />} />
        <IconButton label="Redo" icon={<Redo2 size={18} strokeWidth={1.8} />} disabled />
        <IconButton
          label="Select"
          size="tool"
          active={tool === 'select'}
          onClick={() => setTool('select')}
          icon={<MousePointer2 size={20} strokeWidth={1.8} />}
        />
        <IconButton
          label="Crop"
          size="tool"
          active={tool === 'crop'}
          onClick={() => setTool('crop')}
          icon={<Crop size={20} strokeWidth={1.8} />}
        />
        <Badge>PNG</Badge>
        <Badge tone="cobalt">Selected</Badge>
        <Kbd>Alt⇧F</Kbd>
      </div>

      <div className={styles.tiles}>
        <Tile
          label="Full page"
          icon={<Scan size={22} strokeWidth={1.75} />}
          shortcut={<Kbd>Alt⇧F</Kbd>}
          selected={mode === 'full'}
          onClick={() => setMode('full')}
        />
        <Tile
          label="Visible area"
          icon={<Monitor size={22} strokeWidth={1.75} />}
          shortcut={<Kbd>Alt⇧V</Kbd>}
          selected={mode === 'visible'}
          onClick={() => setMode('visible')}
        />
        <Tile
          label="Region"
          icon={<Crop size={22} strokeWidth={1.75} />}
          shortcut={<Kbd>Alt⇧S</Kbd>}
          selected={mode === 'region'}
          onClick={() => setMode('region')}
        />
      </div>

      <Segmented
        aria-label={`File format (${theme})`}
        value={format}
        onChange={setFormat}
        options={[
          { value: 'png', label: 'PNG' },
          { value: 'jpeg', label: 'JPEG' },
          { value: 'pdf', label: 'PDF' },
        ]}
      />
      <Segmented
        size="sm"
        aria-label={`Stroke (${theme})`}
        value="medium"
        onChange={() => {}}
        options={[
          { value: 'thin', label: 'Thin' },
          { value: 'medium', label: 'Medium' },
          { value: 'bold', label: 'Bold' },
        ]}
      />

      <label className={styles.switchRow}>
        <span>Open editor after capture</span>
        <Switch checked={on} onChange={setOn} aria-label={`Open editor after capture (${theme})`} />
      </label>

      <Slider label="Quality" value={quality} min={40} max={100} onChange={setQuality} />
      <TextField label="File name" mono value={name} onChange={setName} suffix=".png" />
      <Checkbox checked={checked} onChange={setChecked}>
        Include annotations (blur always applied)
      </Checkbox>

      <div className={styles.row}>
        <Button variant="primary" onClick={() => setOpen(true)}>
          Open dialog
        </Button>
      </div>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Download capture"
        width={420}
        footerNote={
          <>
            Estimated size <span className="pf-mono">6.8 MB</span>
          </>
        }
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => setOpen(false)}>
              Download .png
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>Dialog body.</p>
      </Dialog>
    </section>
  );
}

/** Dev/e2e only: every shared component, light and dark. */
export default function UiPlayground() {
  return (
    <main className={styles.page}>
      <h1 className={styles.h1}>Pagefall UI playground</h1>
      <div className={styles.grid}>
        <Gallery dark={false} />
        <Gallery dark />
      </div>
    </main>
  );
}
