import type { Crop } from '../../messaging';
import { el } from './overlay';
import type { Overlay } from './overlay';

export interface RegionResult {
  action: 'capture' | 'copy';
  rect: Crop;
}

type Handle = 'nw' | 'ne' | 'sw' | 'se';
const MIN_SIZE = 8;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function normalize(ax: number, ay: number, bx: number, by: number): Crop {
  const left = Math.min(ax, bx);
  const top = Math.min(ay, by);
  return { left, top, width: Math.abs(bx - ax), height: Math.abs(by - ay) };
}

/**
 * Let the user drag out (and adjust) a rectangle over the page. Resolves with the chosen action,
 * or null when cancelled. The rectangle is in CSS px relative to the viewport.
 */
export function selectRegion(overlay: Overlay): Promise<RegionResult | null> {
  return new Promise((resolve) => {
    let rect: Crop | null = null;
    let drag: {
      mode: 'new' | 'move' | 'resize';
      x: number;
      y: number;
      orig: Crop | null;
      handle?: Handle;
    } | null = null;

    const rs = el('div', 'rs');
    const dim = el('div', 'dim');
    const hint = el('div', 'hint');
    hint.setAttribute('role', 'status');
    hint.append('Drag to select · ');
    for (const [key, label] of [
      ['Enter', ' capture · '],
      ['Esc', ' cancel'],
    ] as const) {
      hint.append(el('b', undefined, key), label);
    }
    const sel = el('div', 'sel');
    sel.hidden = true;
    const badge = el('div', 'badge');
    const toolbar = el('div', 'toolbar');
    toolbar.setAttribute('role', 'toolbar');
    toolbar.setAttribute('aria-label', 'Region capture');
    const cancelBtn = button('Cancel', 'tb');
    const copyBtn = button('Copy', 'tb copy');
    const goBtn = button('Capture', 'tb go');
    toolbar.append(cancelBtn, copyBtn, goBtn);
    sel.append(badge, toolbar);
    for (const h of ['nw', 'ne', 'sw', 'se'] as const) {
      const handle = el('div', 'handle');
      handle.dataset.h = h;
      sel.append(handle);
    }
    rs.append(dim, hint, sel);
    overlay.layer.append(rs);

    function render() {
      sel.hidden = !rect;
      dim.hidden = !!rect;
      if (!rect) return;
      sel.style.left = `${rect.left}px`;
      sel.style.top = `${rect.top}px`;
      sel.style.width = `${rect.width}px`;
      sel.style.height = `${rect.height}px`;
      const dpr = window.devicePixelRatio || 1;
      badge.textContent = `${Math.round(rect.width * dpr)} × ${Math.round(rect.height * dpr)}`;
      // Keep the badge and toolbar on screen.
      badge.classList.toggle('inside', rect.top < 34);
      const roomBelow = window.innerHeight - (rect.top + rect.height) >= 56;
      const roomAbove = rect.top >= 56;
      toolbar.classList.toggle('above', !roomBelow && roomAbove);
      toolbar.classList.toggle('inside', !roomBelow && !roomAbove);
    }

    function finish(result: RegionResult | null) {
      window.removeEventListener('keydown', onKey, true);
      rs.remove();
      resolve(result);
    }

    function confirm(action: 'capture' | 'copy') {
      if (rect && rect.width >= MIN_SIZE && rect.height >= MIN_SIZE) finish({ action, rect });
    }

    cancelBtn.addEventListener('click', () => finish(null));
    copyBtn.addEventListener('click', () => confirm('copy'));
    goBtn.addEventListener('click', () => confirm('capture'));

    const point = (e: PointerEvent) => ({
      x: clamp(e.clientX, 0, window.innerWidth),
      y: clamp(e.clientY, 0, window.innerHeight),
    });

    rs.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || (e.target as Element).closest('.toolbar')) return;
      const p = point(e);
      const handle = (e.target as HTMLElement).dataset.h as Handle | undefined;
      if (handle && rect) drag = { mode: 'resize', x: p.x, y: p.y, orig: rect, handle };
      else if ((e.target as Element).closest('.sel') && rect)
        drag = { mode: 'move', x: p.x, y: p.y, orig: rect };
      else drag = { mode: 'new', x: p.x, y: p.y, orig: null };
      rs.setPointerCapture(e.pointerId);
      e.preventDefault();
    });

    rs.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const p = point(e);
      if (drag.mode === 'new') {
        rect = normalize(drag.x, drag.y, p.x, p.y);
      } else if (drag.mode === 'move' && drag.orig) {
        rect = {
          ...drag.orig,
          left: clamp(drag.orig.left + p.x - drag.x, 0, window.innerWidth - drag.orig.width),
          top: clamp(drag.orig.top + p.y - drag.y, 0, window.innerHeight - drag.orig.height),
        };
      } else if (drag.mode === 'resize' && drag.orig && drag.handle) {
        const o = drag.orig;
        const fixedX = drag.handle.includes('w') ? o.left + o.width : o.left;
        const fixedY = drag.handle.includes('n') ? o.top + o.height : o.top;
        rect = normalize(fixedX, fixedY, p.x, p.y);
      }
      render();
    });

    const end = (e: PointerEvent) => {
      if (!drag) return;
      if (rs.hasPointerCapture(e.pointerId)) rs.releasePointerCapture(e.pointerId);
      if (drag.mode === 'new' && rect && (rect.width < MIN_SIZE || rect.height < MIN_SIZE))
        rect = null;
      drag = null;
      render();
    };
    rs.addEventListener('pointerup', end);
    rs.addEventListener('pointercancel', end);

    function onKey(e: KeyboardEvent) {
      const inUi = overlay.root.activeElement instanceof HTMLButtonElement;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        finish(null);
      } else if (e.key === 'Enter' && !inUi) {
        e.preventDefault();
        e.stopImmediatePropagation();
        confirm('capture');
      } else if (rect && e.key.startsWith('Arrow') && !inUi) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        rect = {
          ...rect,
          left: clamp(rect.left + dx, 0, window.innerWidth - rect.width),
          top: clamp(rect.top + dy, 0, window.innerHeight - rect.height),
        };
        render();
      }
    }
    window.addEventListener('keydown', onKey, true);
    render();
  });
}

function button(label: string, className: string): HTMLButtonElement {
  const b = el('button', className, label);
  b.type = 'button';
  return b;
}
