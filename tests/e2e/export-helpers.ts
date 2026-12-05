import type { Page } from '@playwright/test';

export interface Exported {
  filename: string;
  mime: string;
  base64: string;
  bytes: Buffer;
}

/** The file the editor last saved (test builds keep it on `__pfLastExport`). */
export async function lastExport(page: Page): Promise<Exported> {
  const r = await page.evaluate(async () => {
    const x = (globalThis as unknown as { __pfLastExport?: { blob: Blob; filename: string } })
      .__pfLastExport;
    if (!x) return null;
    const buf = new Uint8Array(await x.blob.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000)
      bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { filename: x.filename, mime: x.blob.type, base64: btoa(bin) };
  });
  if (!r) throw new Error('nothing was exported');
  return { ...r, bytes: Buffer.from(r.base64, 'base64') };
}

export interface ImageProbe {
  width: number;
  height: number;
  /** rgb at each probe point */
  at: Array<[number, number, number]>;
  /** For each rect: [min, max, distinct] of the red channel on row `rect.y + rect.h/2`, and whether every pixel equals `solid`. */
  rects: Array<{ min: number; max: number; solid: boolean }>;
}

/** Decode image bytes in the page and read some pixels. */
export function probeImage(
  page: Page,
  base64: string,
  mime: string,
  points: Array<[number, number]>,
  rects: Array<{
    x: number;
    y: number;
    w: number;
    h: number;
    solid?: [number, number, number];
  }> = [],
): Promise<ImageProbe> {
  return page.evaluate(
    async ({ base64, mime, points, rects }) => {
      const bin = atob(base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const bmp = await createImageBitmap(new Blob([bytes], { type: mime }));
      const c = new OffscreenCanvas(bmp.width, bmp.height);
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(bmp, 0, 0);
      const px = (x: number, y: number) => {
        const d = ctx.getImageData(x, y, 1, 1).data;
        return [d[0]!, d[1]!, d[2]!] as [number, number, number];
      };
      return {
        width: bmp.width,
        height: bmp.height,
        at: points.map(([x, y]) => px(x, y)),
        rects: rects.map((r) => {
          const d = ctx.getImageData(r.x, r.y, r.w, r.h).data;
          let min = 255;
          let max = 0;
          let solid = !!r.solid;
          for (let i = 0; i < d.length; i += 4) {
            min = Math.min(min, d[i]!);
            max = Math.max(max, d[i]!);
            if (
              r.solid &&
              (d[i] !== r.solid[0] || d[i + 1] !== r.solid[1] || d[i + 2] !== r.solid[2])
            )
              solid = false;
          }
          return { min, max, solid };
        }),
      };
    },
    { base64, mime, points, rects },
  );
}

/** Pull the first embedded JPEG out of a PDF made by Pagefall (pdf-lib stores JPEGs as-is). */
export function firstJpegIn(pdf: Buffer): Buffer {
  const start = pdf.indexOf(Buffer.from([0xff, 0xd8, 0xff]));
  const end = pdf.indexOf(Buffer.from([0xff, 0xd9]), start);
  if (start < 0 || end < 0) throw new Error('no JPEG in the PDF');
  return pdf.subarray(start, end + 2);
}
