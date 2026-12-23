import { make } from "./states";
import { hideTooltip, showTooltip, TOOLTIP_DELAY } from "./tooltip";

/** The default width of a drawer, and the narrowest a resizable one is dragged to. */
export const DRAWER_WIDTH = 400;
/** What a resizable drawer leaves of the pane for the page. */
const PAGE_LEAST = 360;
/** How far one arrow key press moves the edge. */
const STEP = 16;
const LABEL = "Drag to resize";
/** Numbers the hidden labels, so each handle names its own. */
let labels = 0;

export interface ResizeOptions {
  /** The width asked for at the start, px: the one the caller kept. */
  width: number;
  /** The element whose width is the pane's. */
  pane: HTMLElement;
  /** Draws the drawer at `width`. */
  draw: (width: number) => void;
  onResize: ((width: number) => void) | undefined;
}

export interface ResizeHandle {
  /** The width to draw, within the limits of the pane as it is now. */
  readonly width: number;
  /** The pane or the layout changed: applies the limits again. The width asked for is kept for a wider pane. */
  fit(covering: boolean): void;
  /** Reports a change that has not ended yet. */
  end(): void;
}

/** The handle on a drawer's left edge: drag it, use the Left and Right arrows, or double-click for the default width. */
export function resizeHandle(drawer: HTMLElement, o: ResizeOptions): ResizeHandle {
  const doc = drawer.ownerDocument;
  const el = make(drawer, "div", ["hel-drawer-resize"]);
  el.setAttribute("role", "separator");
  el.setAttribute("aria-orientation", "vertical");
  // Named by a hidden child: `aria-label` or `title` would get a tooltip at the foot of an edge as tall as the pane.
  const name = make(el, "span", ["hel-drawer-resize-name"], LABEL);
  name.id = `hel-drawer-resize-${++labels}`;
  name.hidden = true;
  el.setAttribute("aria-labelledby", name.id);
  el.setAttribute("aria-valuemin", String(DRAWER_WIDTH));
  el.tabIndex = 0;

  /** A pane with no width yet (a hidden view) sets no upper limit. */
  const most = (): number => (o.pane.clientWidth ? Math.max(DRAWER_WIDTH, o.pane.clientWidth - PAGE_LEAST) : Infinity);
  const limit = (w: number): number => Math.round(Math.min(most(), Math.max(DRAWER_WIDTH, w)));

  let wanted = Math.max(DRAWER_WIDTH, o.width);
  let width = limit(wanted);
  /** The width before the change under way, or `null` with none under way. */
  let before: number | null = null;

  const show = (): void => {
    el.setAttribute("aria-valuenow", String(width));
    const max = most();
    if (Number.isFinite(max)) el.setAttribute("aria-valuemax", String(max));
    o.draw(width);
  };
  /** The user moved the edge: the width is now the one asked for. */
  const move = (to: number): void => {
    const next = limit(to);
    if (next === width) return;
    before ??= width;
    width = wanted = next;
    show();
  };
  const end = (): void => {
    const was = before;
    before = null;
    if (was !== null && was !== width) o.onResize?.(width);
  };

  // The tooltip shows where the pointer rests on the edge.
  const win = doc.defaultView;
  let timer = 0;
  let y = 0;
  const quiet = (): void => {
    win?.clearTimeout(timer);
    timer = 0;
    hideTooltip(doc, el);
  };
  el.addEventListener("pointerenter", (e) => {
    quiet();
    y = e.clientY;
    timer = win?.setTimeout(() => {
      const { left, width } = el.getBoundingClientRect();
      if (el.isConnected) showTooltip({ left, width, top: y - STEP, bottom: y + STEP }, LABEL, { document: doc, owner: el });
    }, TOOLTIP_DELAY) ?? 0;
  });
  el.addEventListener("pointermove", (e) => (y = e.clientY));
  el.addEventListener("pointerleave", quiet);

  let drag: { id: number; x: number; width: number } | null = null;
  const drop = (e: PointerEvent): void => {
    if (e.pointerId !== drag?.id) return;
    drag = null;
    el.classList.remove("is-dragging");
    end();
  };
  el.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); // no text selection in the page while dragging
    quiet();
    el.focus({ preventScroll: true });
    drag = { id: e.pointerId, x: e.clientX, width };
    el.setPointerCapture?.(e.pointerId);
    el.classList.add("is-dragging");
  });
  el.addEventListener("pointermove", (e) => {
    if (e.pointerId === drag?.id) move(drag.width + drag.x - e.clientX);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) el.addEventListener(type, drop);
  el.addEventListener("dblclick", () => {
    move(DRAWER_WIDTH);
    wanted = DRAWER_WIDTH;
    end();
  });
  el.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    e.stopPropagation();
    move(width + (e.key === "ArrowLeft" ? STEP : -STEP));
  });
  // Once per press, however long the key was held.
  el.addEventListener("keyup", (e) => {
    if (!drag && (e.key === "ArrowLeft" || e.key === "ArrowRight")) end();
  });
  el.addEventListener("blur", () => {
    if (!drag) end();
  });

  show();
  return {
    get width() {
      return width;
    },
    fit(covering) {
      el.hidden = covering;
      if (covering) return;
      width = limit(wanted);
      show();
    },
    end() {
      quiet();
      end();
    },
  };
}
