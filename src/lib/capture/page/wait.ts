/** Next animation frame, or after 100 ms if the page is hidden and frames have stopped (so Cancel still works). */
const raf = () =>
  new Promise<void>((r) => {
    const timer = setTimeout(r, 100);
    requestAnimationFrame(() => {
      clearTimeout(timer);
      r();
    });
  });
export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Let the browser paint after a change: two animation frames, then a short settle. */
export async function afterPaint(settleMs = 0): Promise<void> {
  await raf();
  await raf();
  if (settleMs > 0) await sleep(settleMs);
}
