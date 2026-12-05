import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './settings';
import type { Settings } from './settings';

/** Settings from chrome.storage.local, saved as soon as they change. Null until loaded. */
export function useSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  useEffect(() => {
    void loadSettings().then(setSettings);
  }, []);
  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => ({ ...(prev ?? DEFAULT_SETTINGS), ...patch }));
    void saveSettings(patch);
  }, []);
  return [settings, update] as const;
}
