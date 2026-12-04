import { Badge } from '@/ui';
import { formatDimensions, formatRelativeTime } from '@/lib/format';
import type { RecentItem } from '@/lib/storage/recents';
import styles from './Popup.module.css';

export function RecentList({
  items,
  onOpen,
}: {
  items: RecentItem[];
  onOpen: (item: RecentItem) => void;
}) {
  if (items.length === 0) return <p className={styles.empty}>No recent captures.</p>;
  return (
    <ul className={styles.recents}>
      {items.map((item) => (
        <li key={item.id}>
          <a
            href={`editor.html#/capture/${item.id}`}
            className={styles.recent}
            onClick={(e) => {
              e.preventDefault();
              onOpen(item);
            }}
          >
            <span className={styles.thumb} aria-hidden="true">
              {item.thumbUrl ? (
                <img src={item.thumbUrl} alt="" className={styles.thumbImg} />
              ) : (
                <>
                  <span className={styles.bar} />
                  <span className={styles.bar} data-short />
                  <span className={styles.block} />
                  <span className={styles.bar} data-faint />
                </>
              )}
            </span>
            <span className={styles.recentText}>
              <span className={styles.recentName}>{item.name}</span>
              <span className={styles.recentMeta}>
                {formatDimensions(item.width, item.height)} · {formatRelativeTime(item.capturedAt)}
              </span>
            </span>
            <Badge>{item.format.toUpperCase()}</Badge>
          </a>
        </li>
      ))}
    </ul>
  );
}
