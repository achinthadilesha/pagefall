import { lazy, Suspense, useEffect, useState } from 'react';
import { Logo } from '@/ui';

// The component playground ships only in dev and e2e builds, never in the store zip.
const SHOW_PLAYGROUND = import.meta.env.DEV || import.meta.env.MODE === 'e2e';
const UiPlayground = SHOW_PLAYGROUND ? lazy(() => import('./UiPlayground')) : null;

function useHash() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash;
}

/** Placeholder until M7 builds the real options page (Design Spec §5). */
export function App() {
  const hash = useHash();
  if (UiPlayground && hash === '#/ui') {
    return (
      <Suspense fallback={null}>
        <UiPlayground />
      </Suspense>
    );
  }
  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: 24 }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Logo />
        <h1 style={{ margin: 0, fontSize: 16 }}>Pagefall settings</h1>
      </header>
      {UiPlayground ? (
        <p>
          <a href="#/ui">Open the UI playground</a>
        </p>
      ) : null}
    </main>
  );
}
