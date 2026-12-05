/**
 * Collects "undo" steps for every change made to the page and runs them all, newest first, in `restore()`.
 * A failing step never stops the others: the page must end up exactly as it was (CLAUDE.md).
 */
export class PageGuard {
  private undo: Array<() => void> = [];

  add(step: () => void): void {
    this.undo.push(step);
  }

  /** Set an inline style property and remember how to put the old value (and priority) back. */
  setStyle(el: HTMLElement, prop: string, value: string): void {
    const prevValue = el.style.getPropertyValue(prop);
    const prevPriority = el.style.getPropertyPriority(prop);
    el.style.setProperty(prop, value, 'important');
    this.add(() => {
      if (prevValue) el.style.setProperty(prop, prevValue, prevPriority);
      else el.style.removeProperty(prop);
    });
  }

  /** Insert a <style> element for the duration of the capture. */
  addStyleSheet(css: string): void {
    const style = document.createElement('style');
    style.textContent = css;
    (document.head ?? document.documentElement).appendChild(style);
    this.add(() => style.remove());
  }

  /** Returns the errors thrown by undo steps, for logging. */
  restore(): unknown[] {
    const errors: unknown[] = [];
    for (const step of this.undo.reverse()) {
      try {
        step();
      } catch (e) {
        errors.push(e);
      }
    }
    this.undo = [];
    return errors;
  }
}
