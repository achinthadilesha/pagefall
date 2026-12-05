import { createRoot } from 'react-dom/client';
import '@/styles/index.css';
import { App } from './App';

// Test builds only: lets Playwright create a capture of any size without a real page.
if (import.meta.env.MODE === 'e2e') {
  void import('@/lib/e2e/seed').then(({ seedCapture }) => {
    (globalThis as Record<string, unknown>).pfSeedCapture = seedCapture;
  });
}

createRoot(document.getElementById('root')!).render(<App />);
