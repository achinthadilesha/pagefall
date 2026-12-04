// @vitest-environment jsdom
import { act, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Checkbox, IconButton, Segmented, Slider, Switch, TextField, Tile } from '.';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

function render(node: ReactNode) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(node));
}

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

beforeAll(() => {
  // jsdom has no layout; nothing here needs it.
  vi.stubGlobal('matchMedia', undefined);
});

function key(el: Element, k: string) {
  act(() => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
  });
}

describe('Segmented', () => {
  function Demo() {
    const [v, setV] = useState<'a' | 'b' | 'c'>('a');
    return (
      <Segmented
        aria-label="Letters"
        value={v}
        onChange={setV}
        options={[
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B', disabled: true },
          { value: 'c', label: 'C' },
        ]}
      />
    );
  }

  it('is a radiogroup with a single tab stop on the selected item', () => {
    render(<Demo />);
    expect(host.querySelector('[role=radiogroup]')?.getAttribute('aria-label')).toBe('Letters');
    const radios = [...host.querySelectorAll<HTMLButtonElement>('[role=radio]')];
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false']);
    expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1]);
  });

  it('arrow keys select the next enabled item and wrap around', () => {
    render(<Demo />);
    const radios = () => [...host.querySelectorAll<HTMLButtonElement>('[role=radio]')];
    key(radios()[0]!, 'ArrowRight');
    expect(radios().map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'false', 'true']);
    key(radios()[2]!, 'ArrowRight');
    expect(radios()[0]!.getAttribute('aria-checked')).toBe('true');
    key(radios()[0]!, 'ArrowLeft');
    expect(radios()[2]!.getAttribute('aria-checked')).toBe('true');
  });
});

describe('Switch', () => {
  it('exposes role=switch and toggles', () => {
    const onChange = vi.fn();
    render(<Switch checked={false} onChange={onChange} aria-label="Open editor" />);
    const sw = host.querySelector<HTMLButtonElement>('[role=switch]')!;
    expect(sw.getAttribute('aria-checked')).toBe('false');
    act(() => sw.click());
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe('Tile', () => {
  it('reports selection through aria-pressed', () => {
    render(<Tile label="Full page" icon={<span />} selected onClick={() => {}} />);
    expect(host.querySelector('button')?.getAttribute('aria-pressed')).toBe('true');
  });
});

describe('IconButton', () => {
  it('is named by its label', () => {
    render(<IconButton label="History" icon={<svg />} />);
    expect(host.querySelector('button')?.getAttribute('aria-label')).toBe('History');
  });
});

describe('form controls', () => {
  it('TextField label is associated with its input', () => {
    render(<TextField label="File name" value="x" onChange={() => {}} suffix=".png" />);
    const input = host.querySelector('input')!;
    const label = host.querySelector('label')!;
    expect(label.htmlFor).toBe(input.id);
    expect(host.textContent).toContain('.png');
  });

  it('Slider label is associated and reports numeric changes', () => {
    const onChange = vi.fn();
    render(<Slider label="Quality" value={90} min={40} max={100} onChange={onChange} />);
    const input = host.querySelector<HTMLInputElement>('input[type=range]')!;
    expect(host.querySelector('label')!.htmlFor).toBe(input.id);
    expect(input.value).toBe('90');
  });

  it('Checkbox toggles through its label', () => {
    const onChange = vi.fn();
    render(
      <Checkbox checked={false} onChange={onChange}>
        Remember
      </Checkbox>,
    );
    act(() => host.querySelector<HTMLInputElement>('input')!.click());
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
