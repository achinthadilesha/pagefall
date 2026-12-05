import { describe, expect, it } from 'vitest';
import { buildBaseName, formatDate, sanitizeBaseName, slugify } from './filename';

const date = new Date(2026, 11, 5, 10, 0);

describe('slugify', () => {
  it('makes readable lowercase slugs', () => {
    expect(slugify('Northwind — Pricing & Plans')).toBe('northwind-pricing-plans');
    expect(slugify('Café crème')).toBe('cafe-creme');
    expect(slugify('  --Hello--  ')).toBe('hello');
    expect(slugify('日本語')).toBe('');
  });
  it('caps the length without leaving a trailing dash', () => {
    const s = slugify('word '.repeat(40), 30);
    expect(s.length).toBeLessThanOrEqual(30);
    expect(s.endsWith('-')).toBe(false);
  });
});

describe('buildBaseName', () => {
  it('expands the default template', () => {
    expect(
      buildBaseName('{host}-{title}-{date}', { host: 'northwind.dev', title: 'Pricing', date }),
    ).toBe('northwind-dev-pricing-2026-12-05');
  });
  it('closes up when a part is missing', () => {
    expect(buildBaseName('{host}-{title}-{date}', { host: '', title: '', date })).toBe(
      '2026-12-05',
    );
    expect(buildBaseName('{host}-{title}-{date}', { host: 'a.com', title: '日本', date })).toBe(
      'a-com-2026-12-05',
    );
  });
  it('removes characters filesystems reject', () => {
    expect(buildBaseName('a<b>c:d"e/f\\g|h?i*j', { host: '', title: '', date })).toBe('abcdefghij');
  });
  it('limits to 120 characters and never ends in a dot or dash', () => {
    const out = buildBaseName('x'.repeat(200) + '.', { host: '', title: '', date });
    expect(out.length).toBeLessThanOrEqual(120);
    expect(/[-.\s]$/.test(out)).toBe(false);
  });
  it('falls back to a default name', () => {
    expect(buildBaseName('...', { host: '', title: '', date })).toBe('pagefall-capture');
    expect(buildBaseName('', { host: '', title: '', date })).toBe('pagefall-capture');
  });
  it('keeps literal text from the template', () => {
    expect(buildBaseName('shot_{date}', { host: '', title: '', date })).toBe('shot_2026-12-05');
  });
});

describe('sanitizeBaseName', () => {
  it('drops a typed extension and unsafe characters', () => {
    expect(sanitizeBaseName('my shot.png')).toBe('my-shot');
    expect(sanitizeBaseName('a/b\\c.PDF')).toBe('abc');
    expect(sanitizeBaseName('   ')).toBe('pagefall-capture');
  });
});

describe('formatDate', () => {
  it('uses local YYYY-MM-DD', () => {
    expect(formatDate(new Date(2026, 0, 3))).toBe('2026-01-03');
  });
});
