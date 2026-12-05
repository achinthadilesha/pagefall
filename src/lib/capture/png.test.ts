import { describe, expect, it } from 'vitest';
import { bytesToBase64, decodeDataUrl, readPngSize } from './png';

// 1×1 transparent PNG
const PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

describe('png helpers', () => {
  it('decodes a data URL and reads the PNG size', () => {
    const bytes = decodeDataUrl(`data:image/png;base64,${PNG_B64}`);
    expect(readPngSize(bytes)).toEqual({ width: 1, height: 1 });
  });

  it('round-trips base64 for every remainder length', () => {
    for (const len of [0, 1, 2, 3, 4, 5, 100]) {
      const bytes = Uint8Array.from({ length: len }, (_, i) => (i * 37 + 11) & 255);
      expect(decodeDataUrl(`data:;base64,${bytesToBase64(bytes)}`)).toEqual(bytes);
    }
  });

  it('reads a large IHDR', () => {
    const bytes = new Uint8Array(24);
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    new DataView(bytes.buffer).setUint32(16, 2880);
    new DataView(bytes.buffer).setUint32(20, 31_999);
    expect(readPngSize(bytes)).toEqual({ width: 2880, height: 31_999 });
  });

  it('rejects things that are not PNGs or data URLs', () => {
    expect(() => readPngSize(new Uint8Array(30))).toThrow();
    expect(() => decodeDataUrl('https://example.com/a.png')).toThrow();
  });
});
