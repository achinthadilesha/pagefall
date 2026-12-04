import { Logo } from '@/ui';

/** Placeholder until M1 builds the real popup (Design Spec §1). */
export function App() {
  return (
    <div
      style={{
        width: 400,
        height: 600,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
      }}
    >
      <Logo />
      <strong>Pagefall</strong>
    </div>
  );
}
