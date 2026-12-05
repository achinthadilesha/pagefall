import type { PageGuard } from './guard';

/** Elements pinned to the viewport or their scroll container. They'd repeat in every frame. */
export function findPinned(root: ParentNode = document): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (const el of root.querySelectorAll<HTMLElement>('*')) {
    if (el.localName === 'pagefall-overlay') continue;
    const position = getComputedStyle(el).position;
    if (position === 'fixed' || position === 'sticky') out.push(el);
  }
  return out;
}

/** Hide pinned elements for the later frames, so a header appears once (in the first frame). */
export function hidePinned(guard: PageGuard, pinned: readonly HTMLElement[]): void {
  for (const el of pinned) guard.setStyle(el, 'visibility', 'hidden');
}
