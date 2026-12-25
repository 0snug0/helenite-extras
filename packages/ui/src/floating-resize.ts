import { make } from "./states";

export interface FloatingSize {
  width: number;
  height: number;
}

/** The panel's size when the caller kept none, and the smallest it is dragged to. */
export const FLOATING_PANEL_SIZE: FloatingSize = { width: 372, height: 440 };
const LEAST: FloatingSize = { width: 280, height: 240 };
/** How far one arrow key press moves the corner. */
const STEP = 16;

export interface FloatingResizeOptions {
  panel: HTMLElement;
  /** The element the panel floats in: it caps the size. */
  within: HTMLElement;
  /** Which side of `within` the panel is anchored to: it grows away from it. */
  corner: () => "start" | "end";
  size: FloatingSize;
  onResize: ((size: FloatingSize) => void) | undefined;
}

/**
 * The handle at the panel's free top corner: drag it, use the arrow keys, or double-click for the default size. CSS
 * keeps the panel inside its area whatever size is asked for, and hides the handle where the panel fills the width.
 */
export function floatingResize(o: FloatingResizeOptions): void {
  const { panel, within } = o;
  const handle = make(panel, "button", ["hel-floating-resize"]) as HTMLButtonElement;
  handle.type = "button";
  handle.setAttribute("aria-label", "Drag to resize");

  let wanted: FloatingSize = { ...o.size };
  const draw = (): void => {
    panel.style.setProperty("--hel-floating-width", `${wanted.width}px`);
    panel.style.setProperty("--hel-floating-height", `${wanted.height}px`);
  };
  /** A size within the area: an area with no size yet (hidden) sets no upper limit. */
  const limit = (s: FloatingSize): FloatingSize => ({
    width: Math.round(Math.max(LEAST.width, Math.min(s.width, within.clientWidth || Infinity))),
    height: Math.round(Math.max(LEAST.height, Math.min(s.height, within.clientHeight || Infinity))),
  });
  /** The size drawn now, which a change starts from: the area may have squeezed the one asked for. */
  const drawn = (): FloatingSize => ({ width: panel.offsetWidth || wanted.width, height: panel.offsetHeight || wanted.height });
  /** +1 where moving the pointer right widens the panel. */
  const sign = (): number => {
    const rtl = panel.ownerDocument.defaultView?.getComputedStyle(panel).direction === "rtl";
    return (o.corner() === "start") !== rtl ? 1 : -1;
  };
  let changed = false;
  const resize = (from: FloatingSize, dx: number, dy: number): void => {
    const next = limit({ width: from.width + dx * sign(), height: from.height - dy });
    const now = drawn();
    if (next.width === now.width && next.height === now.height) return;
    wanted = next;
    changed = true;
    draw();
  };
  const end = (): void => {
    if (!changed) return;
    changed = false;
    o.onResize?.({ ...wanted });
  };

  let drag: { id: number; x: number; y: number; from: FloatingSize } | null = null;
  handle.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); // no text selection in the page while dragging
    handle.focus({ preventScroll: true });
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: drawn() };
    handle.setPointerCapture?.(e.pointerId);
  });
  handle.addEventListener("pointermove", (e) => {
    if (e.pointerId === drag?.id) resize(drag.from, e.clientX - drag.x, e.clientY - drag.y);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const)
    handle.addEventListener(type, (e) => {
      if (e.pointerId !== drag?.id) return;
      drag = null;
      end();
    });
  handle.addEventListener("dblclick", () => {
    wanted = { ...FLOATING_PANEL_SIZE };
    changed = true;
    draw();
    end();
  });
  const arrows: Record<string, [number, number]> = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] };
  handle.addEventListener("keydown", (e) => {
    const move = arrows[e.key];
    if (!move) return;
    e.preventDefault();
    e.stopPropagation();
    resize(drawn(), ...move);
  });
  // Once per press, however long the key was held.
  handle.addEventListener("keyup", (e) => {
    if (!drag && arrows[e.key]) end();
  });

  draw();
}
