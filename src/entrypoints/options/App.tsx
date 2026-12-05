import { lazy, Suspense, useEffect, useState } from 'react';
import { Options } from './Options';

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

export function App() {
  const hash = useHash();
  if (UiPlayground && hash === '#/ui') {
    return (
      <Suspense fallback={null}>
        <UiPlayground />
      </Suspense>
    );
  }
  return <Options />;
}
