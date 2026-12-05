import { describe, expect, it } from 'vitest';
import { formatShortcut } from './shortcuts';

describe('formatShortcut', () => {
  it('abbreviates Shift and joins keys', () => {
    expect(formatShortcut('Alt+Shift+F')).toBe('Alt⇧F');
    expect(formatShortcut('Ctrl+Shift+Y')).toBe('Ctrl⇧Y');
    expect(formatShortcut('Ctrl+Shift+Comma')).toBe('Ctrl⇧Comma');
  });
  it('keeps mac symbols as given', () => {
    expect(formatShortcut('⌥⇧F')).toBe('⌥⇧F');
  });
  it('maps Command and MacCtrl', () => {
    expect(formatShortcut('Command+Shift+S')).toBe('⌘⇧S');
    expect(formatShortcut('MacCtrl+F')).toBe('⌃F');
  });
  it('returns an empty string when unassigned', () => {
    expect(formatShortcut(undefined)).toBe('');
    expect(formatShortcut('')).toBe('');
  });
});
