import { describe, expect, it } from 'vitest';
import { formatDimensions, formatRelativeTime } from './format';

describe('formatDimensions', () => {
  it('matches the design', () => {
    expect(formatDimensions(1440, 6820)).toBe('1440 × 6,820');
    expect(formatDimensions(960, 464)).toBe('960 × 464');
    expect(formatDimensions(1440.4, 31999.6)).toBe('1440 × 32,000');
  });
});

describe('formatRelativeTime', () => {
  const now = new Date(2026, 11, 4, 14, 30).getTime(); // 4 Dec 2026, 14:30 local
  const at = (y: number, m: number, d: number, h = 12, min = 0) =>
    new Date(y, m, d, h, min).getTime();

  it('handles recent captures', () => {
    expect(formatRelativeTime(now - 20_000, now)).toBe('Just now');
    expect(formatRelativeTime(now - 2 * 60_000, now)).toBe('2 min ago');
    expect(formatRelativeTime(at(2026, 11, 4, 11, 45), now)).toBe('2 h ago');
  });
  it('says Yesterday for the previous calendar day, even a few hours ago', () => {
    expect(formatRelativeTime(at(2026, 11, 3, 23, 50), now)).toBe('Yesterday');
    expect(formatRelativeTime(at(2026, 11, 3, 9, 0), now)).toBe('Yesterday');
  });
  it('uses a date for older captures', () => {
    expect(formatRelativeTime(at(2026, 10, 28), now)).toBe('Nov 28');
    expect(formatRelativeTime(at(2025, 11, 30), now)).toBe('Dec 30, 2025');
  });
});
