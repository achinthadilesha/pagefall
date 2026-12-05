/**
 * Undo/redo over immutable snapshots. A drag is one gesture: `beginGesture` remembers where it started,
 * `update` changes the document without recording anything, `endGesture` records a single step.
 */
export interface History<T> {
  past: T[];
  present: T;
  future: T[];
  /** Snapshot taken when the current gesture began, or null when no gesture is running. */
  gesture: T | null;
}

export const HISTORY_LIMIT = 200;

export const createHistory = <T>(present: T): History<T> => ({
  past: [],
  present,
  future: [],
  gesture: null,
});

const push = <T>(past: T[], item: T): T[] => {
  const next = [...past, item];
  return next.length > HISTORY_LIMIT ? next.slice(next.length - HISTORY_LIMIT) : next;
};

/** One recorded step. No-op when nothing changed. */
export function commit<T>(h: History<T>, next: T): History<T> {
  // A step recorded while a gesture is still open closes that gesture first, so it stays its own step.
  if (h.gesture !== null) return commit(endGesture(h), next);
  if (next === h.present) return h;
  return { past: push(h.past, h.present), present: next, future: [], gesture: null };
}

export function beginGesture<T>(h: History<T>): History<T> {
  return h.gesture === null ? { ...h, gesture: h.present } : h;
}

/** Change the present without recording (during a drag). */
export function update<T>(h: History<T>, next: T): History<T> {
  return next === h.present ? h : { ...h, present: next };
}

export function endGesture<T>(h: History<T>): History<T> {
  if (h.gesture === null) return h;
  if (h.gesture === h.present) return { ...h, gesture: null };
  return { past: push(h.past, h.gesture), present: h.present, future: [], gesture: null };
}

export function undo<T>(h: History<T>): History<T> {
  // An unfinished gesture is abandoned by undoing to its start.
  if (h.gesture !== null) return { ...h, present: h.gesture, gesture: null };
  const prev = h.past[h.past.length - 1];
  if (prev === undefined) return h;
  return {
    past: h.past.slice(0, -1),
    present: prev,
    future: [h.present, ...h.future],
    gesture: null,
  };
}

export function redo<T>(h: History<T>): History<T> {
  const [next, ...rest] = h.future;
  if (next === undefined) return h;
  return { past: push(h.past, h.present), present: next, future: rest, gesture: null };
}

export const canUndo = <T>(h: History<T>) => h.past.length > 0 || h.gesture !== null;
export const canRedo = <T>(h: History<T>) => h.future.length > 0;
