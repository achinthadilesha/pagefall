import { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { formatBytes, formatDimensions, formatRelativeTime } from '@/lib/format';
import { deleteCapture, listCaptures } from '@/lib/storage/captures';
import type { CaptureMeta } from '@/lib/storage/captures';
import { Button, IconButton, Logo } from '@/ui';
import styles from './History.module.css';

function Thumb({ blob }: { blob: Blob | null | undefined }) {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : undefined), [blob]);
  useEffect(() => () => (url ? URL.revokeObjectURL(url) : undefined), [url]);
  return url ? (
    <img src={url} alt="" className={styles.thumbImg} />
  ) : (
    <span className={styles.noThumb} />
  );
}

/** Everything still stored on this device, newest first. */
export function History() {
  const [items, setItems] = useState<CaptureMeta[] | null>(null);
  // Fixed when the page opens, so the "2 min ago" labels don't shift while you look at them.
  const [now] = useState(() => Date.now());
  useEffect(() => {
    void listCaptures().then(setItems);
  }, []);

  async function remove(id: string) {
    await deleteCapture(id);
    setItems((prev) => prev?.filter((c) => c.id !== id) ?? null);
  }

  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <Logo />
        <h1>History</h1>
        {items && items.length > 0 && (
          <span className={styles.count}>
            {items.length} {items.length === 1 ? 'capture' : 'captures'} ·{' '}
            {formatBytes(items.reduce((sum, c) => sum + c.bytes, 0))}
          </span>
        )}
      </header>
      {items === null ? null : items.length === 0 ? (
        <p className={styles.empty}>
          No saved captures. Take a screenshot and it will show up here.
        </p>
      ) : (
        <ul className={styles.grid}>
          {items.map((c) => (
            <li key={c.id} className={styles.card}>
              <a
                href={`#/capture/${c.id}`}
                className={styles.open}
                onClick={(e) => {
                  e.preventDefault();
                  window.location.hash = `#/capture/${c.id}`;
                  window.location.reload();
                }}
              >
                <span className={styles.thumb}>
                  <Thumb blob={c.thumb} />
                </span>
                <span className={styles.name}>{c.title}</span>
                <span className={styles.meta}>
                  {formatDimensions(c.width, c.height)} · {formatRelativeTime(c.createdAt, now)}
                </span>
              </a>
              <IconButton
                label={`Delete ${c.title}`}
                icon={<Trash2 size={16} strokeWidth={1.75} />}
                className={styles.del}
                onClick={() => void remove(c.id)}
              />
            </li>
          ))}
        </ul>
      )}
      {items && items.length > 0 && (
        <p className={styles.foot}>
          <Button variant="ghost" size="sm" onClick={() => window.close()}>
            Close
          </Button>
        </p>
      )}
    </main>
  );
}
