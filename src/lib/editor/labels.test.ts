import { describe, expect, it } from 'vitest';
import { captureSummary, formatClock } from './labels';

describe('captureSummary', () => {
  it('formats the header meta line', () => {
    const createdAt = new Date(2026, 11, 5, 9, 7).getTime();
    expect(formatClock(createdAt)).toBe('09:07');
    expect(captureSummary({ width: 1440, height: 6820, mode: 'full', createdAt })).toBe(
      '1440 × 6,820 px · full page · captured 09:07',
    );
  });
});
