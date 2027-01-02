import { button } from "./button";

export interface ClipOptions {
  /** How many lines show before the rest is cut. Default 12. */
  lines?: number;
  open?: boolean;
  onToggle?: (open: boolean) => void;
  /** Leave the first measure to `clipNow()`, for many drawn at once. It runs by the next frame if nobody calls it. */
  later?: boolean;
}

/** Reads what it measures and returns what writes it. */
type Measure = () => () => void;
const waiting = new Set<Measure>();

/** Measures every `later` clip that waits: all reads, then all writes, so the page is laid out once for all of them. */
export function clipNow(): void {
  const all = [...waiting];
  waiting.clear();
  for (const write of all.map((read) => read())) write();
}

/**
 * Cuts `el` to its first lines, with "Show all" right after it. Measured as it is drawn and as it grows, so what fits
 * has no button. It keeps to attributes, so the caller may set `el`'s classes and children anew.
 */
export function clip(el: HTMLElement, o: ClipOptions = {}): { setOpen(open: boolean): void } {
  const lines = o.lines ?? 12;
  let open = o.open ?? false;
  el.style.setProperty("--hel-clip-lines", String(lines));
  const at = el.ownerDocument.createElement("div");
  at.classList.add("hel-clip-more");
  el.after(at);
  const more = button(at, { text: "Show all", variant: "link", onClick: () => { set(!open); o.onToggle?.(open); } });
  const read: Measure = () => {
    const style = getComputedStyle(el);
    const line = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5 || 0;
    // A line or two more is shown: a button would take as much room.
    const long = line > 0 && el.scrollHeight > line * (lines + 2);
    return () => write(long);
  };
  // Only what differs is written: a write that changes nothing would still have the page laid out again for the next one.
  const write = (long: boolean): void => {
    const as = open ? "open" : long ? "cut" : "fits";
    if (el.dataset.clip !== as) el.dataset.clip = as;
    if (at.hidden === long) at.hidden = !long;
    const text = open ? "Show less" : "Show all";
    if (more.el.textContent !== text) more.setText(text);
    if (more.el.getAttribute("aria-expanded") !== String(open)) more.el.setAttribute("aria-expanded", String(open));
  };
  const measure = (): void => read()();
  // One that waits is measured with the rest.
  const grew = (): void => {
    if (!waiting.has(read)) measure();
  };
  const set = (to: boolean): void => {
    open = to;
    waiting.delete(read);
    measure();
  };
  // A link in the part that is cut, reached with Tab, is not left out of sight.
  el.addEventListener("focusin", (e) => {
    if (!open && el.dataset.clip === "cut" && (e.target as HTMLElement).getBoundingClientRect().bottom > el.getBoundingClientRect().bottom) set(true);
  });
  if (o.later) {
    waiting.add(read);
    el.ownerDocument.defaultView?.requestAnimationFrame(clipNow);
  } else measure();
  // The observers live as long as `el` does.
  new MutationObserver(grew).observe(el, { childList: true, subtree: true, characterData: true });
  if (typeof ResizeObserver !== "undefined") {
    const resized = new ResizeObserver(grew);
    resized.observe(el);
  }
  return { setOpen: set };
}
