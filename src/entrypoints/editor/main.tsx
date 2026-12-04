import { createRoot } from 'react-dom/client';
import '@/styles/index.css';
import { Logo } from '@/ui';

// Placeholder until M2 (image viewer) and M4 (editor shell).
createRoot(document.getElementById('root')!).render(
  <div
    className="pf-dark"
    style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
    }}
  >
    <Logo />
    <strong>Pagefall editor</strong>
  </div>,
);
