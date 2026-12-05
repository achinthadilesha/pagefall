import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/index.css';
import { getCapture, getTileBlob } from '@/lib/storage/captures';
import type { CaptureMeta } from '@/lib/storage/captures';
import { Logo } from '@/ui';

/** Temporary image viewer (M2). M4 replaces this with the real editor. */
function Viewer({ id }: { id: string }) {
  const [meta, setMeta] = useState<CaptureMeta | null | undefined>(undefined);
  const [urls, setUrls] = useState<string[]>([]);

  useEffect(() => {
    let revoked: string[] = [];
    void (async () => {
      const m = await getCapture(id);
      setMeta(m ?? null);
      if (!m) return;
      const list: string[] = [];
      for (let i = 0; i < m.tiles.length; i++) {
        const blob = await getTileBlob(id, i);
        if (blob) list.push(URL.createObjectURL(blob));
      }
      revoked = list;
      setUrls(list);
    })();
    return () => revoked.forEach((u) => URL.revokeObjectURL(u));
  }, [id]);

  if (meta === undefined) return null;
  if (meta === null) return <p style={{ padding: 24 }}>This capture is no longer available.</p>;
  return (
    <main style={{ padding: 24 }}>
      <h1 style={{ fontSize: 14, margin: '0 0 12px' }}>
        {meta.title}{' '}
        <span className="pf-mono">
          {meta.width} × {meta.height}
        </span>
      </h1>
      <div data-testid="tiles" style={{ width: meta.width / meta.scale, lineHeight: 0 }}>
        {urls.map((u, i) => (
          <img
            key={u}
            src={u}
            alt={i === 0 ? meta.title : ''}
            style={{ display: 'block', width: '100%' }}
          />
        ))}
      </div>
    </main>
  );
}

function App() {
  const id = /^#\/capture\/(.+)$/.exec(window.location.hash)?.[1];
  return (
    <div className="pf-dark" style={{ minHeight: '100vh' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 24px' }}>
        <Logo />
        <strong>Pagefall editor</strong>
      </header>
      {id ? <Viewer id={id} /> : <p style={{ padding: 24 }}>Nothing to show yet.</p>}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
