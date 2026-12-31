import { FLOATING_EDGE, type FloatingMove } from "./floating-move";
import { make } from "./states";

export interface FloatingSize {
  width: number;
  height: number;
}

/** The panel's size when the caller kept none, and the smallest it is dragged to. */
export const FLOATING_PANEL_SIZE: FloatingSize = { width: 372, height: 440 };
const LEAST: FloatingSize = { width: 280, height: 240 };
/** The room CSS keeps beside a panel as wide as it gets (`--hel-floating-inset`). */
const INSET = 16;
/** How far one arrow key press moves the corner. */
const STEP = 16;

/** The sides and corners a panel is pulled by, as on a map: `n` is its top, `w` its left. */
export const FLOATING_SIDES = ["n", "s", "e", "w", "ne", "nw", "se", "sw"] as const;
export type FloatingSide = (typeof FLOATING_SIDES)[number];

export interface FloatingResizeOptions {
  panel: HTMLElement;
  /** The element the panel floats in: it caps the size. */
  within: HTMLElement;
  /** `null`, for one that hangs from its top: CSS sizes it, by what is in it. */
  size: FloatingSize | null;
  /** The panel hangs from its top: its default is no size of its own. */
  hangs?: boolean;
  /** Where the panel stands: it is put so that the sides not pulled stay. */
  move: FloatingMove;
  /** `null`: its default again, when that is no size of its own. */
  onResize: ((size: FloatingSize | null) => void) | undefined;
}

/** Where the panel stands in its area, px. */
interface Box extends FloatingSize {
  left: number;
  top: number;
}

/**
 * Lets every side and corner of the panel be pulled, moving only what is pulled; a double click gives the default size
 * in the default place. The zones are in a frame beside the panel, which clips what is outside it; CSS anchors the frame
 * to the panel and hides it where the panel fills the width. The top start corner is also a button for the arrow keys.
 */
export function floatingResize(o: FloatingResizeOptions): void {
  const { panel, within, move } = o;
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
  /** As drawn now, which a change starts from: the area may have squeezed the size asked for. */
  const drawn = (): Box => ({
    left: panel.offsetLeft,
    top: panel.offsetTop,
    width: panel.offsetWidth || (wanted ?? FLOATING_PANEL_SIZE).width,
    height: panel.offsetHeight || (wanted ?? FLOATING_PANEL_SIZE).height,
  });
  const between = (least: number, v: number, most: number): number => Math.round(Math.max(least, Math.min(v, most)));
  let changed = false;
  /** Pulls `side` of the panel, which stood at `from`, by `dx`, `dy`. `floor`: the lowest its bottom goes. */
  const resize = (from: Box, side: FloatingSide, dx: number, dy: number, floor: number): void => {
    // An area with no size yet (hidden) sets no upper limit.
    const laid = within.clientWidth > 0;
    const wide = laid ? within.clientWidth - 2 * INSET : Infinity;
    let { left, top, width, height } = from;
    const right = left + width, bottom = top + height;
    // A panel already smaller than the smallest (a box as tall as its content) is not made bigger by a pull inwards.
    const least = { width: Math.min(LEAST.width, from.width), height: Math.min(LEAST.height, from.height) };
    if (side.includes("e")) width = between(least.width, width + dx, Math.min(wide, laid ? within.clientWidth - FLOATING_EDGE - left : Infinity));
    if (side.includes("w")) {
      width = between(least.width, width - dx, Math.min(wide, laid ? right - FLOATING_EDGE : Infinity));
      left = right - width;
    }
    if (side.includes("s")) height = between(least.height, height + dy, floor - top);
    if (side.includes("n")) {
      height = between(least.height, height - dy, laid ? bottom - FLOATING_EDGE : Infinity);
      top = bottom - height;
    }
    const now = drawn();
    if (width === now.width && height === now.height && left === now.left && top === now.top) return;
    wanted = { width, height };
    changed = true;
    draw();
    if (laid) move.place(left, top);
  };
  const end = (): void => {
    if (!changed) return;
    changed = false;
    o.onResize?.(wanted && { ...wanted });
  };
  const reset = (): void => {
    move.reset();
    wanted = o.hangs ? null : { ...FLOATING_PANEL_SIZE };
    draw();
    move.fit();
    changed = true;
    end();
  };
  const floorNow = (): number => (within.clientHeight ? move.floor() : Infinity);

  const frame = make(within, "div", ["hel-floating-grips"]);
  frame.setAttribute("aria-hidden", "true");
  panel.after(frame);
  const body = panel.ownerDocument.body;
  for (const side of FLOATING_SIDES) {
    const zone = make(frame, "div", ["hel-floating-grip", `is-${side}`]);
    let drag: { id: number; x: number; y: number; from: Box; floor: number } | null = null;
    zone.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault(); // no text selection in the page while dragging
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: drawn(), floor: floorNow() };
      zone.setPointerCapture?.(e.pointerId);
      zone.classList.add("is-pulling");
      // Frames in the page take no pointer events while the body has it.
      body.classList.add("is-grabbing");
    });
    // What has the focus, such as the text being written, keeps it.
    zone.addEventListener("mousedown", (e) => e.preventDefault());
    zone.addEventListener("pointermove", (e) => {
      if (e.pointerId === drag?.id) resize(drag.from, side, e.clientX - drag.x, e.clientY - drag.y, drag.floor);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const)
      zone.addEventListener(type, (e) => {
        if (e.pointerId !== drag?.id) return;
        drag = null;
        zone.classList.remove("is-pulling");
        body.classList.remove("is-grabbing");
        end();
      });
    zone.addEventListener("dblclick", reset);
  }

  const arrows: Record<string, [number, number]> = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] };
  handle.addEventListener("keydown", (e) => {
    const way = arrows[e.key];
    if (!way) return;
    e.preventDefault();
    e.stopPropagation();
    const rtl = panel.ownerDocument.defaultView?.getComputedStyle(panel).direction === "rtl";
    resize(drawn(), rtl ? "ne" : "nw", ...way, floorNow());
  });
  // Once per press, however long the key was held.
  handle.addEventListener("keyup", (e) => {
    if (arrows[e.key]) end();
  });

  draw();
}
