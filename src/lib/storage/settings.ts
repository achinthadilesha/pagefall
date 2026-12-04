import { browser } from 'wxt/browser';

export type CaptureMode = 'full' | 'visible' | 'region';
export type ExportFormat = 'png' | 'jpeg' | 'pdf';
export type PdfLayout = 'tall' | 'a4' | 'letter';

export interface Settings {
  mode: CaptureMode;
  format: ExportFormat;
  jpegQuality: number;
  resolution: 1 | 2;
  pdfLayout: PdfLayout;
  openEditor: boolean;
  includeAnnotations: boolean;
  rememberExportSettings: boolean;
  filenameTemplate: string;
  keepHistory: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  mode: 'full',
  format: 'png',
  jpegQuality: 90,
  resolution: 2,
  pdfLayout: 'tall',
  openEditor: true,
  includeAnnotations: true,
  rememberExportSettings: true,
  filenameTemplate: '{host}-{title}-{date}',
  keepHistory: true,
};

const MODES: readonly CaptureMode[] = ['full', 'visible', 'region'];
const FORMATS: readonly ExportFormat[] = ['png', 'jpeg', 'pdf'];
const LAYOUTS: readonly PdfLayout[] = ['tall', 'a4', 'letter'];

function oneOf<T>(list: readonly T[], v: unknown, fallback: T): T {
  return list.includes(v as T) ? (v as T) : fallback;
}
function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

/** Turn whatever is in storage into a valid Settings object. Unknown keys are dropped. */
export function normalizeSettings(raw: unknown): Settings {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  const q =
    typeof r.jpegQuality === 'number' && Number.isFinite(r.jpegQuality)
      ? r.jpegQuality
      : d.jpegQuality;
  const template =
    typeof r.filenameTemplate === 'string' && r.filenameTemplate.trim()
      ? r.filenameTemplate
      : d.filenameTemplate;
  return {
    mode: oneOf(MODES, r.mode, d.mode),
    format: oneOf(FORMATS, r.format, d.format),
    jpegQuality: Math.min(100, Math.max(40, Math.round(q))),
    resolution: r.resolution === 1 ? 1 : 2,
    pdfLayout: oneOf(LAYOUTS, r.pdfLayout, d.pdfLayout),
    openEditor: bool(r.openEditor, d.openEditor),
    includeAnnotations: bool(r.includeAnnotations, d.includeAnnotations),
    rememberExportSettings: bool(r.rememberExportSettings, d.rememberExportSettings),
    filenameTemplate: template,
    keepHistory: bool(r.keepHistory, d.keepHistory),
  };
}

const KEY = 'settings';

export async function loadSettings(): Promise<Settings> {
  const got = await browser.storage.local.get(KEY);
  return normalizeSettings(got[KEY]);
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = normalizeSettings({ ...(await loadSettings()), ...patch });
  await browser.storage.local.set({ [KEY]: next });
  return next;
}
