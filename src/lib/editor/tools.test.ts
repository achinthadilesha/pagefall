import { describe, expect, it } from 'vitest';
import { TOOLS, toolByKey, toolById } from './tools';

describe('tools', () => {
  it('has unique ids and shortcut keys', () => {
    expect(new Set(TOOLS.map((t) => t.id)).size).toBe(TOOLS.length);
    expect(new Set(TOOLS.map((t) => t.key)).size).toBe(TOOLS.length);
  });
  it('matches the shortcuts in the spec', () => {
    expect(TOOLS.map((t) => t.key).join('')).toBe('VCAROPHTNB');
  });
  it('looks tools up by key regardless of case', () => {
    expect(toolByKey('b')?.id).toBe('blur');
    expect(toolByKey('x')).toBeUndefined();
    expect(toolById('pen').name).toBe('Draw');
  });
});
