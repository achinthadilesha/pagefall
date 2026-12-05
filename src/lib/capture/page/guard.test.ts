// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { PageGuard } from './guard';

describe('PageGuard', () => {
  it('undoes steps newest first', () => {
    const order: number[] = [];
    const g = new PageGuard();
    g.add(() => order.push(1));
    g.add(() => order.push(2));
    g.add(() => order.push(3));
    g.restore();
    expect(order).toEqual([3, 2, 1]);
  });

  it('keeps going when a step throws, and reports the error', () => {
    const done: string[] = [];
    const g = new PageGuard();
    g.add(() => done.push('a'));
    g.add(() => {
      throw new Error('boom');
    });
    g.add(() => done.push('c'));
    const errors = g.restore();
    expect(done).toEqual(['c', 'a']);
    expect(errors).toHaveLength(1);
  });

  it('restores inline styles exactly, including priority and absence', () => {
    const a = document.createElement('div');
    const b = document.createElement('div');
    a.style.setProperty('visibility', 'visible', 'important');
    const g = new PageGuard();
    g.setStyle(a, 'visibility', 'hidden');
    g.setStyle(b, 'visibility', 'hidden');
    expect(a.style.visibility).toBe('hidden');
    g.restore();
    expect(a.style.getPropertyValue('visibility')).toBe('visible');
    expect(a.style.getPropertyPriority('visibility')).toBe('important');
    expect(b.getAttribute('style') ?? '').toBe('');
  });

  it('removes injected style sheets and is safe to call twice', () => {
    const g = new PageGuard();
    g.addStyleSheet('html{color:red}');
    expect(document.querySelectorAll('style')).toHaveLength(1);
    g.restore();
    g.restore();
    expect(document.querySelectorAll('style')).toHaveLength(0);
  });
});
