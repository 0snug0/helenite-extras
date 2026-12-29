// The status bar lies over the bottom right of the window. The replay row ends before it, so it never covers the day.

/** Keeps the end of `row` off the status bar, whenever either changes size. Returns how to stop. */
export function clearStatusBar(row: HTMLElement): { measure(): void; stop(): void } {
  let watched: Element | null = null;
  const measure = (): void => {
    const bar = row.ownerDocument.querySelector<HTMLElement>('.status-bar');
    if (bar !== watched) {
      if (bar) seen.observe(bar);
      watched = bar;
    }
    const at = bar?.getBoundingClientRect();
    const box = row.getBoundingClientRect();
    const over = !!at && at.width > 0 && at.height > 0 && at.top < box.bottom && at.left < box.right && at.right > box.left;
    const end = over ? `calc(var(--size-4-3) + ${Math.ceil(box.right - at.left)}px)` : '';
    if (row.style.paddingInlineEnd !== end) row.style.paddingInlineEnd = end;
  };
  const seen = new ResizeObserver(measure);
  seen.observe(row);
  return { measure, stop: () => seen.disconnect() };
}
