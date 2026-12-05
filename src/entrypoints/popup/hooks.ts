import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import { classifyUrl } from '@/lib/capture/restricted';
import type { UrlClass } from '@/lib/capture/restricted';
import { formatShortcut } from '@/lib/shortcuts';
import type { CaptureMode } from '@/lib/storage/settings';
import { listRecents } from '@/lib/storage/recents';
import type { RecentItem } from '@/lib/storage/recents';

/** The e2e build lets tests steer the popup with query params; production ignores them. */
const E2E = import.meta.env.MODE === 'e2e';
const params = () => new URLSearchParams(window.location.search);

export { useSettings } from '@/lib/storage/useSettings';

export interface ActiveTab {
  id: number | undefined;
  windowId: number | undefined;
  url: string | undefined;
  verdict: UrlClass;
  /** file:// page and the user hasn't allowed file access */
  needsFileAccess: boolean;
}

export function useActiveTab(): ActiveTab | null {
  const [tab, setTab] = useState<ActiveTab | null>(null);
  useEffect(() => {
    void (async () => {
      const [t] = await browser.tabs.query({ active: true, currentWindow: true });
      const url = (E2E ? params().get('tabUrl') : null) ?? t?.url;
      const verdict = classifyUrl(url);
      const needsFileAccess =
        verdict.kind === 'file' && !(await browser.extension.isAllowedFileSchemeAccess());
      setTab({ id: t?.id, windowId: t?.windowId, url, verdict, needsFileAccess });
    })();
  }, []);
  return tab;
}

/** Actual key bindings (they can be rebound at chrome://extensions/shortcuts). */
export function useShortcuts(): Record<CaptureMode, string> {
  const [map, setMap] = useState<Record<CaptureMode, string>>({
    full: 'Alt⇧F',
    visible: 'Alt⇧V',
    region: 'Alt⇧S',
  });
  useEffect(() => {
    void browser.commands.getAll().then((commands) => {
      const by = (name: string) => formatShortcut(commands.find((c) => c.name === name)?.shortcut);
      setMap({
        full: by('capture-full'),
        visible: by('capture-visible'),
        region: by('capture-region'),
      });
    });
  }, []);
  return map;
}

export function useRecents(): RecentItem[] {
  const [items, setItems] = useState<RecentItem[]>([]);
  useEffect(() => {
    void listRecents(2).then(setItems);
  }, []);
  return items;
}
