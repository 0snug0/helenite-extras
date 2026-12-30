import { FLOATING_EDGE, type FloatingMove } from "./floating-move";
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
  /** `null`, for one that hangs from its top: CSS sizes it, by what is in it. */
  size: FloatingSize | null;
  /** The panel hangs from its top: its far bottom corner always stays, and its default is no size of its own. */
  hangs?: boolean;
  /** Where the panel stands: away from the middle, its far bottom corner stays while the near one is dragged. */
  move: FloatingMove;
  /** The middle of the tab, px from the area's left side. */
  middle?: () => number;
  /** `null`: its default again, when that is no size of its own. */
  onResize: ((size: FloatingSize | null) => void) | undefined;
}

/**
 * The handle at the panel's top start corner: drag it, use the arrow keys, or double-click for the default size. CSS
 * keeps the panel inside its area whatever size is asked for, and hides the handle where the panel fills the width.
 */
export function floatingResize(o: FloatingResizeOptions): void {
  const { panel, within } = o;
  const handle = make(panel, "button", ["hel-floating-resize"]) as HTMLButtonElement;
  handle.type = "button";
  handle.setAttribute("aria-label", "Drag to resize");

  let wanted: FloatingSize | null = o.size && { ...o.size };
  const draw = (): void => {
    panel.classList.toggle("is-sized", !!wanted);
    for (const side of ["width", "height"] as const) {
      if (wanted) panel.style.setProperty(`--hel-floating-${side}`, `${wanted[side]}px`);
      else panel.style.removeProperty(`--hel-floating-${side}`);
    }
  };
  /** A size within the area: an area with no size yet (hidden) sets no upper limit. */
  const limit = (s: FloatingSize): FloatingSize => ({
    width: Math.round(Math.max(LEAST.width, Math.min(s.width, within.clientWidth || Infinity))),
    height: Math.round(Math.max(LEAST.height, Math.min(s.height, within.clientHeight || Infinity))),
  });
  /** The size drawn now, which a change starts from: the area may have squeezed the one asked for. */
  const drawn = (): FloatingSize => ({ width: panel.offsetWidth || (wanted ?? FLOATING_PANEL_SIZE).width, height: panel.offsetHeight || (wanted ?? FLOATING_PANEL_SIZE).height });
  const rtl = (): boolean => panel.ownerDocument.defaultView?.getComputedStyle(panel).direction === "rtl";
  /** Where the panel stands as a change starts. `centred`: right above the tab, so it grows to both sides. */
  interface From extends FloatingSize { left: number; top: number; centred: boolean }
  const start = (): From => {
    const { width, height } = drawn();
    const left = panel.offsetLeft;
    return { width, height, left, top: panel.offsetTop, centred: !!o.middle && !o.move.moved() && (!within.clientWidth || Math.abs(left + width / 2 - o.middle!()) <= 1) };
  };
  let changed = false;
  const resize = (from: From, dx: number, dy: number): void => {
    // How far the corner is pulled out, sideways: it is at the panel's start.
    const out = rtl() ? dx : -dx;
    const right = from.left + from.width;
    const laid = within.clientWidth > 0;
    // The corner stops at the area's edge, where the far one cannot make room for it.
    const room = !laid || from.centred ? Infinity : (rtl() ? within.clientWidth - from.left : right) - FLOATING_EDGE;
    const tall = laid ? from.top + from.height - FLOATING_EDGE : Infinity;
    const next = limit({ width: Math.min(from.width + out * (from.centred ? 2 : 1), room), height: Math.min(from.height - dy, tall) });
    const now = drawn();
    if (next.width === now.width && next.height === now.height) return;
    wanted = next;
    changed = true;
    draw();
    if (!laid) return;
    if (o.hangs) return o.move.place(rtl() ? from.left : right - next.width, from.top + from.height - next.height);
    if (!from.centred) return o.move.left(rtl() ? from.left : right - next.width);
    // The far side came to the area's edge, so the near one takes the whole change and is ahead of the pointer.
    const ahead = rtl() ? panel.offsetLeft + panel.offsetWidth - (right + dx) : from.left + dx - panel.offsetLeft;
    if (ahead <= 1 || next.width <= LEAST.width) return;
    wanted = limit({ ...next, width: next.width - ahead });
    draw();
  };
  const end = (): void => {
    if (!changed) return;
    changed = false;
    o.onResize?.(wanted && { ...wanted });
  };

  let drag: { id: number; x: number; y: number; from: From } | null = null;
  handle.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); // no text selection in the page while dragging
    // What has the focus in the panel, such as the text being written, keeps it.
    if (!panel.contains(panel.ownerDocument.activeElement)) handle.focus({ preventScroll: true });
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: start() };
    handle.setPointerCapture?.(e.pointerId);
  });
  handle.addEventListener("mousedown", (e) => e.preventDefault());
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
    wanted = o.hangs ? null : { ...FLOATING_PANEL_SIZE };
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
    resize(start(), ...move);
  });
  // Once per press, however long the key was held.
  handle.addEventListener("keyup", (e) => {
    if (!drag && arrows[e.key]) end();
  });

  draw();
}
