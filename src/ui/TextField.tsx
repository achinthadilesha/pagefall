import { useId } from 'react';
import type { InputHTMLAttributes } from 'react';
import { cx } from './cx';
import styles from './TextField.module.css';

export interface TextFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'onChange' | 'id'
> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Fixed trailing cell, e.g. the file extension ".png". */
  suffix?: string;
  mono?: boolean;
}

export function TextField({
  label,
  value,
  onChange,
  suffix,
  mono,
  className,
  ...rest
}: TextFieldProps) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id} className="pf-label">
        {label}
      </label>
      <div className={styles.box}>
        <input
          id={id}
          className={cx(styles.input, mono && 'pf-mono', className)}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          {...rest}
        />
        {suffix ? <span className={cx(styles.suffix, 'pf-mono')}>{suffix}</span> : null}
      </div>
    </div>
  );
}
