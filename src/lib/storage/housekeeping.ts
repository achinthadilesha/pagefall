import { clearCaptures, enforceLimits, listCaptures } from './captures';

/** How much room saved captures take, for the settings page and history view. */
export async function storageUsage(): Promise<{ count: number; bytes: number }> {
  const all = await listCaptures();
  return { count: all.length, bytes: all.reduce((sum, c) => sum + c.bytes, 0) };
}

export { clearCaptures };

/** Turning history off keeps only the newest capture, so the editor tab that is open can still reload it. */
export async function trimToLatest(): Promise<void> {
  await enforceLimits(1, Infinity);
}

const STYLES_KEY = 'pagefall.toolStyles';

/** Forget the colours and sizes remembered for each tool. */
export function resetToolStyles(): void {
  try {
    localStorage.removeItem(STYLES_KEY);
  } catch {
    /* nothing stored */
  }
}
