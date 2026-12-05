/** "1440 × 6,820" — width plain, height grouped, as drawn in the design. */
export function formatDimensions(width: number, height: number): string {
  return `${Math.round(width)} × ${Math.round(height).toLocaleString('en-US')}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "Just now" · "2 min ago" · "3 h ago" · "Yesterday" · "Nov 28" (local time). */
export function formatRelativeTime(timestamp: number, now: number = Date.now()): string {
  const diff = now - timestamp;
  if (diff < 60_000) return 'Just now';
  const dayGap = Math.round(
    (startOfDay(new Date(now)) - startOfDay(new Date(timestamp))) / 86_400_000,
  );
  if (dayGap === 0) {
    const minutes = Math.floor(diff / 60_000);
    return minutes < 60 ? `${minutes} min ago` : `${Math.floor(minutes / 60)} h ago`;
  }
  if (dayGap === 1) return 'Yesterday';
  const d = new Date(timestamp);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return `${MONTHS[d.getMonth()]} ${d.getDate()}${sameYear ? '' : `, ${d.getFullYear()}`}`;
}

/** "6.8 MB" · "412 KB" · "93 B" */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${Math.max(0, Math.round(bytes))} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}
