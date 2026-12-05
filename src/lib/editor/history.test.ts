import { describe, expect, it } from 'vitest';
import {
  beginGesture,
  canRedo,
  canUndo,
  commit,
  createHistory,
  endGesture,
  HISTORY_LIMIT,
  redo,
  undo,
  update,
} from './history';

describe('history', () => {
  it('records steps and walks back and forward', () => {
    let h = createHistory('a');
    h = commit(h, 'b');
    h = commit(h, 'c');
    expect(h.present).toBe('c');
    h = undo(h);
    expect(h.present).toBe('b');
    h = undo(h);
    expect(h.present).toBe('a');
    expect(canUndo(h)).toBe(false);
    h = redo(h);
    h = redo(h);
    expect(h.present).toBe('c');
    expect(canRedo(h)).toBe(false);
  });

  it('a new change clears redo', () => {
    let h = commit(commit(createHistory('a'), 'b'), 'c');
    h = undo(h);
    h = commit(h, 'x');
    expect(canRedo(h)).toBe(false);
    expect(undo(h).present).toBe('b');
  });

  it('ignores a commit that changes nothing', () => {
    const h = createHistory({ n: 1 });
    expect(commit(h, h.present)).toBe(h);
  });

  it('records a whole drag as one step', () => {
    let h = createHistory(0);
    h = beginGesture(h);
    for (const v of [1, 2, 3, 4, 5]) h = update(h, v);
    h = endGesture(h);
    expect(h.present).toBe(5);
    expect(h.past).toEqual([0]);
    expect(undo(h).present).toBe(0);
  });

  it('a step made during an open gesture does not swallow it', () => {
    let h = beginGesture(createHistory('a'));
    h = update(h, 'b'); // e.g. a slider moved
    h = commit(h, 'c'); // then something else changed before the gesture was closed
    expect(h.past).toEqual(['a', 'b']);
    expect(undo(h).present).toBe('b');
    expect(undo(undo(h)).present).toBe('a');
  });

  it('records nothing for a drag that ended where it began', () => {
    let h = createHistory(7);
    h = endGesture(update(beginGesture(h), 7));
    expect(h.past).toEqual([]);
  });

  it('undo during a gesture returns to where it started', () => {
    let h = beginGesture(createHistory(1));
    h = update(h, 9);
    expect(canUndo(h)).toBe(true);
    h = undo(h);
    expect(h.present).toBe(1);
    expect(h.gesture).toBeNull();
  });

  it('keeps at least 100 steps and caps memory', () => {
    let h = createHistory(0);
    for (let i = 1; i <= HISTORY_LIMIT + 50; i++) h = commit(h, i);
    expect(h.past).toHaveLength(HISTORY_LIMIT);
    expect(HISTORY_LIMIT).toBeGreaterThanOrEqual(100);
    for (let i = 0; i < 100; i++) h = undo(h);
    expect(h.present).toBe(HISTORY_LIMIT + 50 - 100);
  });
});
