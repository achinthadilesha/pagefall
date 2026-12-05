import { PDFDocument } from 'pdf-lib';
import type { ExportFormat, PdfLayout } from '../storage/settings';
import type { Composed } from './compose';
import { planPdf } from './pdfLayout';

export interface EncodeOptions {
  format: ExportFormat;
  /** 40–100 */
  jpegQuality: number;
  pdfLayout: PdfLayout;
}

/** JPEG quality for pages inside a PDF: small files, still sharp text. */
const PDF_JPEG_QUALITY = 0.92;

export const MIME: Record<ExportFormat, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  pdf: 'application/pdf',
};

async function slice(src: OffscreenCanvas, y: number, h: number, quality: number): Promise<Blob> {
  const c = new OffscreenCanvas(src.width, h);
  c.getContext('2d')!.drawImage(src, 0, y, src.width, h, 0, 0, src.width, h);
  return c.convertToBlob({ type: 'image/jpeg', quality });
}

/**
 * A PDF made only of page-sized pictures (saved without compressed object streams, so its structure can be read and checked): no text, no annotations, no form fields. Whatever was blurred
 * or redacted exists only as the blurred/redacted pixels inside those pictures.
 */
export async function buildPdf(composed: Composed, layout: PdfLayout): Promise<Blob> {
  const plan = planPdf(composed.width, composed.height, layout, composed.pxPerCss);
  const pdf = await PDFDocument.create();
  pdf.setProducer('Pagefall');
  pdf.setCreator('Pagefall');
  for (const p of plan.pages) {
    const blob = await slice(composed.canvas, p.srcY, p.srcH, PDF_JPEG_QUALITY);
    const image = await pdf.embedJpg(new Uint8Array(await blob.arrayBuffer()));
    const page = pdf.addPage([plan.pageW, plan.pageH]);
    page.drawImage(image, { x: p.x, y: plan.pageH - p.y - p.h, width: p.w, height: p.h });
  }
  return new Blob([new Uint8Array(await pdf.save({ useObjectStreams: false }))], {
    type: MIME.pdf,
  });
}

export async function encodeComposed(composed: Composed, o: EncodeOptions): Promise<Blob> {
  switch (o.format) {
    case 'png':
      return composed.canvas.convertToBlob({ type: MIME.png });
    case 'jpeg':
      return composed.canvas.convertToBlob({
        type: MIME.jpeg,
        quality: Math.min(100, Math.max(40, o.jpegQuality)) / 100,
      });
    case 'pdf':
      return buildPdf(composed, o.pdfLayout);
  }
}

/**
 * Estimate the file size by encoding a strip from the middle of the image and scaling up.
 * Fast, and close enough to label "Estimated".
 */
export async function estimateBytes(composed: Composed, o: EncodeOptions): Promise<number> {
  const { canvas, width, height } = composed;
  const sampleH = Math.min(height, Math.max(64, Math.floor(height / 8)));
  const y = Math.floor((height - sampleH) / 2);
  const c = new OffscreenCanvas(width, sampleH);
  c.getContext('2d')!.drawImage(canvas, 0, y, width, sampleH, 0, 0, width, sampleH);
  const blob =
    o.format === 'png'
      ? await c.convertToBlob({ type: MIME.png })
      : await c.convertToBlob({
          type: MIME.jpeg,
          quality:
            o.format === 'pdf'
              ? PDF_JPEG_QUALITY
              : Math.min(100, Math.max(40, o.jpegQuality)) / 100,
        });
  const pages =
    o.format === 'pdf' ? planPdf(width, height, o.pdfLayout, composed.pxPerCss).pages.length : 0;
  return Math.round(blob.size * (height / sampleH)) + pages * 1500;
}
