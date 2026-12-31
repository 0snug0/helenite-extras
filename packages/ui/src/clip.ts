import { button } from "./button";

export interface ClipOptions {
  /** How many lines show before the rest is cut. Default 12. */
  lines?: number;
  open?: boolean;
  onToggle?: (open: boolean) => void;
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
  const measure = (): void => {
    const style = getComputedStyle(el);
    const line = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5 || 0;
    // A line or two more is shown: a button would take as much room.
    const long = line > 0 && el.scrollHeight > line * (lines + 2);
    const as = open ? "open" : long ? "cut" : "fits";
    if (el.dataset.clip !== as) el.dataset.clip = as;
    at.hidden = !long;
    more.setText(open ? "Show less" : "Show all");
    more.el.setAttribute("aria-expanded", String(open));
  };
  const set = (to: boolean): void => {
    open = to;
    measure();
  };
  // A link in the part that is cut, reached with Tab, is not left out of sight.
  el.addEventListener("focusin", (e) => {
    if (!open && el.dataset.clip === "cut" && (e.target as HTMLElement).getBoundingClientRect().bottom > el.getBoundingClientRect().bottom) set(true);
  });
  measure();
  // The observers live as long as `el` does.
  new MutationObserver(measure).observe(el, { childList: true, subtree: true, characterData: true });
  if (typeof ResizeObserver !== "undefined") {
    const resized = new ResizeObserver(measure);
    resized.observe(el);
  }
  return { setOpen: set };
}
