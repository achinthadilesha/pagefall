/**
 * Short display form of a Chrome shortcut string, e.g. "Alt+Shift+F" → "Alt⇧F".
 * Chrome returns symbols already on macOS ("⌥⇧F"), which pass through unchanged.
 * Returns '' when the command has no shortcut assigned.
 */
export function formatShortcut(shortcut: string | undefined): string {
  if (!shortcut) return '';
  if (!shortcut.includes('+')) return shortcut;
  return shortcut
    .split('+')
    .map((part) => {
      switch (part) {
        case 'Shift':
          return '⇧';
        case 'Command':
          return '⌘';
        case 'MacCtrl':
          return '⌃';
        default:
          return part;
      }
    })
    .join('');
}
