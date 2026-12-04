import styles from './Logo.module.css';

/** The Pagefall mark: a page, two text lines and an arrow leaving the bottom. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className={styles.logo} style={{ width: size, height: size }} aria-hidden="true">
      <svg
        width={Math.round(size * 0.64)}
        height={Math.round(size * 0.64)}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 3h9l3 3v6" />
        <path d="M6 3v12" />
        <path d="M9 8h6M9 11h4" />
        <path d="M12 15v6M9 18l3 3 3-3" />
      </svg>
    </span>
  );
}
