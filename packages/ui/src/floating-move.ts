/** Moving less than this is a press. */
const DRAG_PX = 6;
/** How near the parent's edges the panel is dragged (`--size-4-2`, which CSS holds it to as well). */
export const FLOATING_EDGE = 8;
/** A parent this wide or less has its width filled by the panel, which then stays put (`@container hel-floating`). */
const NARROW = 480;
/** A press on the head's buttons is theirs. */
const BUTTONS = ".hel-floating-actions, .hel-floating-title-actions";

export interface FloatingMoveOptions {
  panel: HTMLElement;
  head: HTMLElement;
  /** The element the panel floats in. */
  within: HTMLElement;
  /** For a panel that hangs from its top and is dragged anywhere: the room kept under it, in px. Without it the panel stands above the tab, and that is its lowest place. */
  below?: number;
}

export interface FloatingMove {
  /** The panel is away from its place above the tab. */
  moved(): boolean;
  /** Puts the panel's left side at `left` px in its area, at the height it has. */
  left(left: number): void;
  /** Puts the panel's top left corner there in its area. */
  place(left: number, top: number): void;
  /** Lifts a panel that hangs from its top as far as it needs to end inside its area; it comes down again once it can. */
  fit(): void;
  /** Gives up a drag under way. */
  stop(): void;
  /** Back above the tab, giving up a drag under way. */
  reset(): void;
}

/**
 * Lets the panel be dragged by its head, but not by the buttons in `.hel-floating-actions` or
 * `.hel-floating-title-actions`. The offset from its place
 * above the tab (or from the middle, for one that hangs from its top) is two CSS variables, which CSS holds inside the
 * area; nothing keeps it. Escape during a drag puts the panel back where the drag started, a double click on the head puts
 * it where it started out.
 */
export function floatingMove({ panel, head, within, below }: FloatingMoveOptions): FloatingMove {
  const doc = panel.ownerDocument;
  let offset = { x: 0, y: 0 };
  /** How far `fit` holds the panel up, px. */
  let lift = 0;
  let drag: { id: number; x: number; y: number; from: typeof offset; box: { left: number; top: number }; moving: boolean } | null = null;
  /** The click that ends a drag is no click on the title. */
  let swallow = false;

  const draw = (x: number, y: number): void => {
    offset = { x, y };
    panel.style.setProperty("--hel-floating-dx", `${x}px`);
    panel.style.setProperty("--hel-floating-dy", `${y}px`);
  };
  const raise = (px: number): void => {
    if (px === lift) return;
    lift = px;
    panel.style.setProperty("--hel-floating-lift", `${px}px`);
  };
  /** Where the panel stands with no offset: the area and the tab's place decide, so it is measured. */
  const home = (): { left: number; top: number } => {
    const { x, y } = offset, up = lift;
    raise(0);
    draw(0, 0);
    const at = { left: panel.offsetLeft, top: panel.offsetTop };
    draw(x, y);
    raise(up);
    return at;
  };
  /** The lowest the panel's top goes; `top` is its place with no offset. */
  const lowest = (top: number): number => (below === undefined ? top : within.clientHeight - below - panel.offsetHeight);
  const place = (left: number, top: number): void => {
    const base = home();
    raise(0);
    draw(left - base.left, base.top - top);
  };
  const fit = (): void => {
    // Hidden, it has no size.
    if (below === undefined || drag?.moving || !within.clientHeight || !panel.offsetHeight) return;
    raise(0);
    raise(Math.max(0, panel.offsetTop - Math.max(FLOATING_EDGE, lowest(0))));
  };
  const between = (least: number, v: number, most: number): number => Math.max(least, Math.min(v, Math.max(least, most)));

  const key = (e: KeyboardEvent): void => {
    if (e.key !== "Escape" || !drag) return;
    // The drag is given up, not the panel.
    e.preventDefault();
    e.stopImmediatePropagation();
    draw(drag.from.x, drag.from.y);
    end();
    fit();
  };
  function end(): void {
    if (!drag) return;
    const { id, moving } = drag;
    drag = null;
    if (!moving) return;
    head.classList.remove("is-dragging");
    doc.body.classList.remove("is-grabbing");
    doc.defaultView?.removeEventListener("keydown", key, true);
    if (head.hasPointerCapture?.(id)) head.releasePointerCapture(id);
  }

  head.addEventListener("pointerdown", (e) => {
    end();
    swallow = false;
    const on = e.target as Element;
    if (e.button !== 0 || on.closest(BUTTONS) || (within.clientWidth > 0 && within.clientWidth <= NARROW)) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: { ...offset }, box: { left: panel.offsetLeft, top: panel.offsetTop }, moving: false };
    // At once, as a quick pull is off the head by its first move; on the button itself, so that a press stays its click.
    (on.closest("button") ?? head).setPointerCapture?.(e.pointerId);
  });
  // A press on the head takes the focus from nothing: the message box keeps it.
  head.addEventListener("mousedown", (e) => {
    if (!(e.target as Element).closest("button")) e.preventDefault();
  });
  head.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    // Let go somewhere this never heard of.
    if (!(e.buttons & 1)) return end();
    const x = e.clientX - drag.x, y = e.clientY - drag.y;
    if (!drag.moving) {
      if (Math.hypot(x, y) < DRAG_PX) return;
      drag.moving = swallow = true;
      // The title can be drawn again meanwhile, so the head holds the pointer from here.
      head.setPointerCapture?.(e.pointerId);
      head.classList.add("is-dragging");
      // Frames in the page take no pointer events while the body has it.
      doc.body.classList.add("is-grabbing");
      doc.defaultView?.addEventListener("keydown", key, true);
    }
    const base = home();
    const left = between(FLOATING_EDGE, drag.box.left + x, within.clientWidth - FLOATING_EDGE - panel.offsetWidth);
    raise(0);
    draw(left - base.left, base.top - between(FLOATING_EDGE, drag.box.top + y, lowest(base.top)));
  });
  const release = (e: PointerEvent): void => {
    if (drag?.id !== e.pointerId) return;
    end();
    // Its click comes right after; when none does, the next one is a real one.
    setTimeout(() => (swallow = false), 0);
  };
  head.addEventListener("pointerup", release);
  head.addEventListener("pointercancel", release);
  // The head taking the pointer over from a button says so as well, and is no end.
  head.addEventListener("lostpointercapture", (e) => {
    if (!head.hasPointerCapture?.(e.pointerId)) release(e);
  });
  panel.addEventListener("click", (e) => {
    if (!swallow) return;
    swallow = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  head.addEventListener("dblclick", (e) => {
    if ((e.target as Element).closest(BUTTONS)) return;
    draw(0, 0);
    fit();
  });

  return {
    moved: () => offset.x !== 0 || offset.y !== 0,
    left: (left) => draw(left - home().left, offset.y),
    place,
    fit,
    stop: end,
    reset() {
      end();
      draw(0, 0);
    },
  };
}
