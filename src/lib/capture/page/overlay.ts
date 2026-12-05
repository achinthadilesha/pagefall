import tokensCss from '@/styles/tokens.css?inline';
import overlayCss from './overlay.css?inline';

export interface Overlay {
  /** Closed shadow root: only this module (and the code that created it) can see inside. */
  root: ShadowRoot;
  /** Layer all of the UI lives in. */
  layer: HTMLElement;
  /** Must be called before every captureVisibleTab so the UI never appears in a screenshot. */
  hide(): void;
  show(): void;
  destroy(): void;
}

const HOST_STYLE = [
  'all: initial',
  'position: fixed',
  'inset: 0',
  'z-index: 2147483647',
  'pointer-events: none',
  'contain: layout style',
]
  .map((d) => `${d} !important`)
  .join('; ');

export function createOverlay(): Overlay {
  const host = document.createElement('pagefall-overlay');
  host.setAttribute('style', HOST_STYLE);
  const root = host.attachShadow({ mode: 'closed' });

  const style = document.createElement('style');
  style.textContent = `${tokensCss.replace(/:root/g, ':host')}\n${overlayCss}`;
  const layer = document.createElement('div');
  layer.className = 'layer';
  root.append(style, layer);
  document.documentElement.appendChild(host);

  return {
    root,
    layer,
    hide: () => host.style.setProperty('visibility', 'hidden', 'important'),
    show: () => host.style.removeProperty('visibility'),
    destroy: () => host.remove(),
  };
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Short-lived message at the bottom of the page. Resolves when it has gone. */
export async function showToast(overlay: Overlay, text: string, ms = 1800): Promise<void> {
  const toast = el('div', 'toast', text);
  toast.setAttribute('role', 'status');
  overlay.layer.appendChild(toast);
  overlay.show();
  await new Promise<void>((r) => setTimeout(r, ms));
  toast.remove();
}
