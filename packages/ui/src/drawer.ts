import { FOCUSABLE } from "./focusable";
import { DRAWER_WIDTH, resizeHandle, type ResizeHandle } from "./drawer-resize";
import { watchFormat } from "./format";
import { make } from "./states";

export interface DrawerOptions {
  /** The accessible name: what the drawer shows ("Mara Voss"). */
  label: string;
  /** Escape was pressed in the drawer and nothing in it used the key. The part does not close itself: call `destroy()`. */
  onClose: () => void;
  /** The width beside the page, px. Default 400. With `resizable`, the width it opens at: pass the one you kept. */
  width?: number;
  /**
   * A handle on the left edge resizes it: drag, the Left and Right arrows, or a double-click for the default 400. The
   * width runs from 400 to the pane's width less 360. No handle while the drawer covers the page.
   */
  resizable?: boolean;
  /** A resize by the user ended at this width, px: keep it and pass it back as `width`. */
  onResize?: (width: number) => void;
  /** From this width of the pane (px) the drawer sits beside the page; below it the drawer covers the page. Default 760. */
  besideFrom?: number;
  /**
   * A plugin's own view (`this.contentEl`): the drawer stays within that view's area. Needed in a plugin, whose document
   * is all of Helenite. A vault app leaves it out: its page is its whole frame.
   */
  page?: HTMLElement;
}

export interface DrawerHandle {
  /** `hel-drawer`, with `data-layout` `beside` or `cover`. */
  el: HTMLElement;
  /** Stays in place: the title first (it wraps), then icon buttons. Not drawn while empty. */
  head: HTMLElement;
  /** The content. Scrolls on its own. */
  body: HTMLElement;
  /** Beside the page (`true`) or covering it. */
  readonly beside: boolean;
  /** Removes the drawer and all it changed on the page. Give the focus back afterwards. */
  destroy(): void;
}

/** What floats above the page on the body, maybe opened from the drawer: never made inert with the page. */
const LAYERS = ".hel-popover, .hel-composer-menu, .menu, .suggestion-container, .notice-container, .modal-container, .tooltip";

/** The drawer open on each page (its `page`, or the body): opening another replaces it. */
const openOn = new WeakMap<HTMLElement, () => void>();

/** Sets an inline style; `restore` puts back the value that was there before the first `set`. */
function inlineStyle(el: HTMLElement, name: string): { set(value: string): void; restore(): void } {
  let was: [string, string] | null = null;
  return {
    set(value) {
      was ??= [el.style.getPropertyValue(name), el.style.getPropertyPriority(name)];
      el.style.setProperty(name, value);
    },
    restore() {
      if (!was) return;
      if (was[0]) el.style.setProperty(name, ...was);
      else el.style.removeProperty(name);
      was = null;
    },
  };
}

/**
 * A panel at the right edge that shows one thing from the page it was opened from. In a wide pane the page makes room and
 * stays usable; in a narrow one the drawer covers it. It follows the pane's width live, keeping its content, scroll and
 * focus. One is open at a time on a page: a second replaces the first.
 */
export function drawer(o: DrawerOptions): DrawerHandle {
  const { page } = o;
  const doc = page?.ownerDocument ?? document;
  const win = doc.defaultView ?? window;
  const root = doc.documentElement;
  if (!page && doc.querySelector(".workspace")) throw new Error("drawer: a plugin passes its view as `page` (this.contentEl), or the drawer would cover all of Helenite");
  const host = page ? page.parentElement : doc.body;
  if (!host) throw new Error("drawer: `page` is not in the document yet");
  const key = page ?? doc.body;
  const replace = openOn.get(key);
  replace?.();

  const el = make(host, "aside", ["hel-drawer"]);
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", o.label);
  el.tabIndex = -1;
  // On <html>, so the body's own padding stays and a `height: 100%` chain keeps its height.
  const room = inlineStyle(page ?? root, page ? "margin-right" : "padding-right");
  let beside = true;
  const draw = (width: number): void => {
    el.style.setProperty("--hel-drawer-width", `${width}px`);
    if (beside) room.set(`${width}px`);
  };
  const resize: ResizeHandle | null = o.resizable
    ? resizeHandle(el, { width: o.width ?? DRAWER_WIDTH, pane: page ? host : root, draw: (w) => draw(w), onResize: o.onResize })
    : null;
  const head = make(el, "div", ["hel-drawer-head"]);
  const body = make(el, "div", ["hel-drawer-body"]);
  // The slide runs once, on opening: not in place of another drawer, nor when a hidden view shows again.
  if (!replace) {
    el.classList.add("is-opening");
    el.addEventListener("animationend", (e) => {
      if (e.target === el) el.classList.remove("is-opening");
    });
  }

  const hostPosition = inlineStyle(host, "position");
  const rootHeight = inlineStyle(root, "min-height");
  let blocked: Element[] = [];

  const release = (): void => {
    for (const b of blocked) b.removeAttribute("inert");
    blocked = [];
  };
  const block = (): void => {
    const behind = page ? [page] : [...host.children].filter((c) => c !== el && !c.matches(LAYERS));
    const active = doc.activeElement;
    // Focus in the page would be lost with it. In an app, focus nowhere counts too: the drawer is all there is.
    const take = behind.some((b) => b.contains(active)) || (!page && (!active || active === doc.body));
    blocked = behind.filter((b) => !b.hasAttribute("inert"));
    for (const b of blocked) b.setAttribute("inert", "");
    if (take) el.focus({ preventScroll: true });
  };

  const apply = (next: boolean): void => {
    beside = next;
    el.dataset.layout = beside ? "beside" : "cover";
    release();
    resize?.fit(!beside);
    draw(resize?.width ?? o.width ?? DRAWER_WIDTH);
    if (beside) {
      el.removeAttribute("aria-modal");
    } else {
      el.setAttribute("aria-modal", "true");
      room.restore();
      block();
    }
  };

  if (page) {
    el.classList.add("is-in-view");
    if (win.getComputedStyle(host).position === "static") hostPosition.set("relative");
  }
  /** In a view: over the page's area, below the view's header. In a note: the frame is as tall as <html>, so make that tall enough. */
  const fit = (): void => {
    if (page) {
      el.style.top = `${page.offsetTop}px`;
      el.style.height = `${page.offsetHeight}px`;
    } else if (root.dataset.placement === "embed") rootHeight.set(`${Math.ceil(head.offsetHeight + body.offsetHeight)}px`);
    else rootHeight.restore();
  };
  const sizes = win.ResizeObserver ? new win.ResizeObserver(fit) : null;
  for (const watched of page ? [page, host] : [head, body]) sizes?.observe(watched);
  fit();

  // Neither element's width changes with the room at the right, so this cannot chase itself.
  const watch = watchFormat<"cover" | "beside">(page ? host : root, (format) => apply(format === "beside"), {
    formats: { cover: 0, beside: o.besideFrom ?? 760 },
  });

  let open = true;
  // The pane's width also moves a resizable drawer's upper limit. On the next frame, as in watchFormat.
  let queued = 0;
  const limits = resize && win.ResizeObserver
    ? new win.ResizeObserver(() => {
        queued ||= win.requestAnimationFrame(() => {
          queued = 0;
          if (open) resize.fit(!beside);
        });
      })
    : null;
  limits?.observe(page ? host : root);

  const onKey = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || e.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      o.onClose();
    } else if (e.key === "Tab" && !beside) wrapTab(e, el, body);
  };
  el.addEventListener("keydown", onKey);

  const destroy = (): void => {
    if (!open) return;
    open = false;
    resize?.end();
    limits?.disconnect();
    openOn.delete(key);
    watch.stop();
    sizes?.disconnect();
    el.removeEventListener("keydown", onKey);
    release();
    el.remove();
    for (const style of [room, hostPosition, rootHeight]) style.restore();
  };
  openOn.set(key, destroy);

  apply(watch.format === "beside");
  el.focus({ preventScroll: true });

  return { el, head, body, get beside() { return beside; }, destroy };
}

/** Tab past the last stop goes to the first, and Shift+Tab before the first to the last. In between the browser moves it. */
function wrapTab(e: KeyboardEvent, el: HTMLElement, body: HTMLElement): void {
  const stops = [...el.querySelectorAll<HTMLElement>(`${FOCUSABLE}, summary`)].filter((s) => s.tabIndex >= 0 && !s.closest("[hidden], [inert]") && (s.checkVisibility?.() ?? true));
  // The browser makes a scrolling box with no controls in it a stop of its own, so the arrow keys can scroll it.
  if (body.scrollHeight > body.clientHeight && !stops.some((s) => body.contains(s))) stops.push(body);
  const at = el.ownerDocument.activeElement ?? el;
  const side = e.shiftKey ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
  if (stops.some((s) => s !== at && at.compareDocumentPosition(s) & side)) return;
  e.preventDefault();
  (e.shiftKey ? stops[stops.length - 1] : stops[0])?.focus();
}
