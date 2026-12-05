import { listCaptures } from './captures';
import type { CaptureMeta } from './captures';
import { loadSettings } from './settings';
import type { ExportFormat } from './settings';

export interface RecentItem {
  id: string;
  name: string;
  width: number;
  height: number;
  capturedAt: number;
  format: ExportFormat;
  /** Blob URL of the thumbnail, when one exists. */
  thumbUrl?: string;
}

/** e2e builds can show sample captures with ?mock=recents. Production builds drop this branch. */
function mockRecents(): RecentItem[] {
  if (import.meta.env.MODE !== 'e2e') return [];
  if (new URLSearchParams(window.location.search).get('mock') !== 'recents') return [];
  const now = Date.now();
  return [
    {
      id: 'a',
      name: 'northwind.dev — Pricing',
      width: 1440,
      height: 6820,
      capturedAt: now - 2 * 60_000,
      format: 'png',
    },
    {
      id: 'b',
      name: 'Q3 metrics dashboard',
      width: 1440,
      height: 900,
      capturedAt: now - 26 * 3_600_000,
      format: 'pdf',
    },
  ];
}

export function toRecent(c: CaptureMeta): RecentItem {
  return {
    id: c.id,
    name: c.title,
    width: c.width,
    height: c.height,
    capturedAt: c.createdAt,
    format: c.lastFormat,
    thumbUrl: c.thumb ? URL.createObjectURL(c.thumb) : undefined,
  };
}

/** Latest captures, newest first. Empty when the user turned history off. */
export async function listRecents(limit: number): Promise<RecentItem[]> {
  const mock = mockRecents();
  if (mock.length) return mock.slice(0, limit);
  if (!(await loadSettings()).keepHistory) return [];
  return (await listCaptures(limit)).map(toRecent);
}
