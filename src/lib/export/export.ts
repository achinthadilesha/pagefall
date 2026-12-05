import type { Theme } from '../editor/render';
import type { Annotation } from '../editor/types';
import type { CaptureMeta } from '../storage/captures';
import type { ExportFormat, PdfLayout } from '../storage/settings';
import { composeCapture, outputPxPerCss } from './compose';
import { encodeComposed } from './encode';
import { buildBaseName, EXTENSIONS } from './filename';

export interface ExportSettings {
  format: ExportFormat;
  jpegQuality: number;
  resolution: 1 | 2;
  pdfLayout: PdfLayout;
  includeAnnotations: boolean;
}

export interface ExportResult {
  blob: Blob;
  ext: (typeof EXTENSIONS)[ExportFormat];
}

/** Compose and encode in one go (used by the direct-download path, where there's no dialog). */
export async function exportCapture(
  meta: CaptureMeta,
  doc: { annotations: readonly Annotation[]; crop: CaptureMeta['crop'] },
  settings: ExportSettings,
  theme?: Theme,
): Promise<ExportResult> {
  // PDFs use the same resolution rule as images, capped at 2× the page's CSS size.
  const pxPerCss = outputPxPerCss(meta.scale, settings.resolution);
  const composed = await composeCapture(meta, doc, {
    pxPerCss,
    includeAnnotations: settings.includeAnnotations,
    theme,
  });
  return { blob: await encodeComposed(composed, settings), ext: EXTENSIONS[settings.format] };
}

export const defaultBaseName = (
  template: string,
  meta: Pick<CaptureMeta, 'host' | 'title' | 'createdAt'>,
) =>
  buildBaseName(template, { host: meta.host, title: meta.title, date: new Date(meta.createdAt) });
