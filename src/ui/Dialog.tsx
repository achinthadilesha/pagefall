import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { IconButton } from './IconButton';
import styles from './Dialog.module.css';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Right-aligned action row (Cancel · Download). */
  footer?: ReactNode;
  /** Text on the left of the footer, e.g. "Estimated size 6.8 MB". */
  footerNote?: ReactNode;
  width?: number;
}

/** Modal built on the native <dialog>: focus trap, Esc and inert background come from the browser. */
export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  footerNote,
  width = 560,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  // Clicking the backdrop (the <dialog> itself, outside its content) closes. Keyboard users have Esc and the Close button.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onClick = (e: MouseEvent) => {
      if (e.target === el) onClose();
    };
    el.addEventListener('click', onClick);
    return () => el.removeEventListener('click', onClick);
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      style={{ width }}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className={styles.head}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <IconButton label="Close" icon={<X size={18} strokeWidth={1.9} />} onClick={onClose} />
      </div>
      <div className={styles.body}>{children}</div>
      {footer || footerNote ? (
        <div className={styles.foot}>
          <span className={styles.note}>{footerNote}</span>
          {footer}
        </div>
      ) : null}
    </dialog>
  );
}
