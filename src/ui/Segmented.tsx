import { useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { cx } from './cx';
import styles from './Segmented.module.css';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface SegmentedProps<T extends string> {
  value: T;
  options: ReadonlyArray<SegmentedOption<T>>;
  onChange: (value: T) => void;
  'aria-label': string;
  /** md 32px items (popup) · sm 30px items (editor side panel) */
  size?: 'md' | 'sm';
}

/** Radio group styled as a segmented control. Arrow keys move and select (roving tabindex). */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  size = 'md',
  'aria-label': ariaLabel,
}: SegmentedProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function onKeyDown(e: KeyboardEvent, index: number) {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (step === 0) return;
    e.preventDefault();
    const n = options.length;
    for (let i = 1; i <= n; i++) {
      const next = (index + step * i + n * i) % n;
      const opt = options[next];
      if (opt && !opt.disabled) {
        onChange(opt.value);
        refs.current[next]?.focus();
        return;
      }
    }
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cx(styles.track, styles[size])}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((opt, i) => {
        const on = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            disabled={opt.disabled}
            className={cx(styles.item, on && styles.on)}
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
