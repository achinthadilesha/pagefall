import type { Theme } from '../editor/render';
import type { Annotation } from '../editor/types';
import type { CaptureMeta } from '../storage/captures';
import type { ExportFormat, PdfLayout, ResolutionPercent } from '../storage/settings';
import { composeCapture, exportPxPerCss } from './compose';
import { encodeComposed } from './encode';
import { buildBaseName, EXTENSIONS } from './filename';

export interface ExportSettings {
  format: ExportFormat;
  jpegQuality: number;
  resolution: ResolutionPercent;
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
  // Native resolution unless the user chose a smaller size; PDFs follow the same rule.
  const pxPerCss = exportPxPerCss(meta.scale, settings.resolution);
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
