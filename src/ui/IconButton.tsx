import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';
import styles from './IconButton.module.css';

export interface IconButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'aria-label' | 'children'
> {
  /** Required: icon-only buttons need an accessible name. */
  label: string;
  icon: ReactNode;
  /** md 36px (header buttons) · tool 44px (editor tool rail) */
  size?: 'md' | 'tool';
  /** Active tool in the rail: cobalt background, white icon. */
  active?: boolean;
}

export function IconButton({
  label,
  icon,
  size = 'md',
  active,
  className,
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      aria-pressed={active}
      className={cx(styles.btn, styles[size], active && styles.active, className)}
      {...rest}
    >
      {icon}
    </button>
  );
}
