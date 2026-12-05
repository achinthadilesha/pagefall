import { el } from './overlay';
import type { Overlay } from './overlay';

export interface PillState {
  done: number;
  total: number;
  /** Page size in CSS px */
  width: number;
  height: number;
  note: string;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function spinner(): SVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'spinner');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', 'M21 12a9 9 0 1 1-6.2-8.6');
  svg.append(path);
  return svg;
}

/** Full-page progress: the pill at the top and the rail on the right edge (Design Spec §2a). */
export function createPill(overlay: Overlay) {
  const pill = el('div', 'pill');
  pill.setAttribute('role', 'status');
  pill.setAttribute('aria-live', 'polite');
  const title = el('span', 'pill-title', 'Capturing full page');
  const count = el('span', 'pill-count');
  const row1 = el('div', 'pill-row');
  row1.append(spinner(), title, count);
  const track = el('div', 'pill-track');
  const fill = el('div', 'pill-fill');
  track.append(fill);
  const foot = el('div', 'pill-foot');
  const note = el('span');
  const cancel = el('span');
  const kbd = el('kbd', undefined, 'Esc');
  cancel.append(kbd, ' cancel');
  foot.append(note, cancel);
  pill.append(row1, track, foot);

  const rail = el('div', 'rail');
  rail.setAttribute('aria-hidden', 'true');
  const railFill = el('div', 'rail-fill');
  rail.append(railFill);
  overlay.layer.append(pill, rail);

  return {
    update(s: PillState) {
      const pct = s.total > 0 ? Math.min(100, Math.round((s.done / s.total) * 100)) : 0;
      count.textContent = `${s.done} / ${s.total}`;
      fill.style.width = `${pct}%`;
      railFill.style.height = `${pct}%`;
      note.textContent = `${s.note} · ${Math.round(s.width)} × ${Math.round(s.height).toLocaleString('en-US')} px`;
    },
    setTitle(text: string) {
      title.textContent = text;
    },
  };
}
