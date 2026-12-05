import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, normalizeSettings } from './settings';

describe('normalizeSettings', () => {
  it('returns defaults for missing or junk input', () => {
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings('nope')).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid values and drops invalid ones', () => {
    const s = normalizeSettings({ format: 'pdf', mode: 'banana', openEditor: false, extra: 1 });
    expect(s.format).toBe('pdf');
    expect(s.mode).toBe(DEFAULT_SETTINGS.mode);
    expect(s.openEditor).toBe(false);
    expect('extra' in s).toBe(false);
  });

  it('clamps JPEG quality to 40–100', () => {
    expect(normalizeSettings({ jpegQuality: 5 }).jpegQuality).toBe(40);
    expect(normalizeSettings({ jpegQuality: 500 }).jpegQuality).toBe(100);
    expect(normalizeSettings({ jpegQuality: 77.4 }).jpegQuality).toBe(77);
    expect(normalizeSettings({ jpegQuality: Number.NaN }).jpegQuality).toBe(90);
  });

  it('falls back to the default filename template when blank', () => {
    expect(normalizeSettings({ filenameTemplate: '  ' }).filenameTemplate).toBe(
      '{host}-{title}-{date}',
    );
  });
  it('defaults to the highest resolution and accepts only the offered sizes', () => {
    expect(normalizeSettings({}).resolution).toBe(100);
    expect(normalizeSettings({ resolution: 50 }).resolution).toBe(50);
    expect(normalizeSettings({ resolution: 2 }).resolution).toBe(100); // old 1×/2× values
    expect(normalizeSettings({ resolution: 1 }).resolution).toBe(100);
    expect(normalizeSettings({ resolution: 33 }).resolution).toBe(100);
  });
});
