import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';
import styles from './Tile.module.css';

export interface TileProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'children' | 'aria-pressed'
> {
  icon: ReactNode;
  label: string;
  /** Shortcut chip, e.g. a <Kbd>. */
  shortcut?: ReactNode;
  selected: boolean;
}

/** Capture-mode tile (popup): 96px tall, toggles via aria-pressed. */
export function Tile({
  icon,
  label,
  shortcut,
  selected,
  className,
  type = 'button',
  ...rest
}: TileProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cx(styles.tile, selected && styles.selected, className)}
      {...rest}
    >
      <span className={styles.icon} aria-hidden="true">
        {icon}
      </span>
      <span className={styles.label}>{label}</span>
      <span className={styles.shortcut}>{shortcut}</span>
    </button>
  );
}
