import type { CaptureMeta } from '../storage/captures';

const MODE_LABEL: Record<CaptureMeta['mode'], string> = {
  full: 'full page',
  visible: 'visible area',
  region: 'region',
};

export const modeLabel = (mode: CaptureMeta['mode']) => MODE_LABEL[mode];

/** Local 24-hour "HH:MM". */
export function formatClock(timestamp: number): string {
  const d = new Date(timestamp);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** "1440 × 6,820 px · full page · captured 14:05" */
export function captureSummary(
  meta: Pick<CaptureMeta, 'width' | 'height' | 'mode' | 'createdAt'>,
): string {
  return `${meta.width} × ${meta.height.toLocaleString('en-US')} px · ${modeLabel(meta.mode)} · captured ${formatClock(meta.createdAt)}`;
}
