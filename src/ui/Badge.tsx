import type { ReactNode } from 'react';
import { cx } from './cx';
import styles from './Badge.module.css';

/** Small mono chip, e.g. the PNG / PDF format chip on recent captures. */
export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'cobalt';
}) {
  return <span className={cx(styles.badge, styles[tone])}>{children}</span>;
}
