import { button } from "./button";
import type { FloatingTitle } from "./floating";
import { drawTitle, frontWhenUsed, watchTab } from "./floating-layer";
import { floatingMove } from "./floating-move";
import { floatingResize, type FloatingSize } from "./floating-resize";
import { renderIcon } from "./icons";
import { make } from "./states";

export interface FloatingBoxOptions {
  title: string;
  /** The tab's Lucide icon, which stands for the box while it is minimized. */
  icon: string;
  /** The tab's tooltip and name. The title by default. */
  tabLabel?: string;
  /** The size the caller kept. Without one the box is as tall as what is in it. */
  size?: FloatingSize | null;
  /** The user changed the size: keep it and pass it back as `size`. `null` is the default size again. */
  onResize?: (size: FloatingSize | null) => void;
  /** What Escape does while the focus is in the box. Default `minimize`. */
  onEscape?: () => "minimize" | "close";
  /** The tab moved along the edge, with the floating button's. */
  onTabMove?: () => void;
  onMinimize?: () => void;
  onRestore?: () => void;
  /** The box is gone: by its X, Escape or `close()`. */
  onClose?: () => void;
}

export interface FloatingBoxHandle {
  /** The layer over the parent: it takes no clicks of its own. */
  el: HTMLElement;
  /** The box itself. */
  box: HTMLElement;
  /** Scrolls. Draw the content into it. */
  body: HTMLElement;
  /** Shows only while the box is minimized. */
  tab: HTMLButtonElement;
  /** Draws the title again. */
  title(o: FloatingTitle): void;
  /** The tab's tooltip and name. */
  tabLabel(text: string): void;
  /** Puts the box and its tab over another parent, for one whose own was built anew. */
  moveTo(parent: HTMLElement): void;
  isMinimized(): boolean;
  minimize(): void;
  /** Brings the box back where it was, over anything else that floats, with the focus where it was in it. */
  restore(): void;
  /** Removes the box and its tab. */
  close(): void;
}

/** The room kept under the box for the tabs (`--hel-floating-above`). */
const BELOW = 24;

let ids = 0;

/**
 * A box that floats over `parent` without blocking it, for something the user writes while looking at the page. It opens
 * in the middle, is dragged by its top line and resized by any side or corner, and its minus puts it away as a small tab on
 * the bottom edge, beside the one of a `floatingButton` on the same parent. In a narrow parent it fills it.
 */
export function floatingBox(parent: HTMLElement, o: FloatingBoxOptions): FloatingBoxHandle {
  parent.classList.add("hel-floating-host");
  const el = make(parent, "div", ["hel-floating", "is-box", "is-open"]);
  const doc = el.ownerDocument;

  const box = make(el, "section", ["hel-floating-panel", "hel-floating-box"]);
  box.id = `hel-floating-box-${++ids}`;
  // A press on its empty parts keeps the focus, and so its keys, in the box.
  box.tabIndex = -1;
  box.setAttribute("aria-label", o.title);
  const head = make(box, "div", ["hel-floating-head"]);
  const titleEl = make(head, "div", ["hel-floating-title"]);
  const actions = make(head, "div", ["hel-floating-actions"]);
  const body = make(box, "div", ["hel-floating-body"]);
  button(actions, { variant: "icon", icon: "minus", label: "Minimize", onClick: () => minimize() }).el.dataset.action = "minimize";
  button(actions, { variant: "icon", icon: "x", label: "Close", onClick: () => close() }).el.dataset.action = "close";

  const tab = button(el, { variant: "icon", label: o.tabLabel ?? o.title, onClick: () => restore() }).el;
  tab.classList.add("hel-floating-button", "hel-floating-tab");
  tab.setAttribute("aria-controls", box.id);
  tab.setAttribute("aria-expanded", "false");
  const icon = make(tab, "span", ["hel-floating-icon"]);
  icon.setAttribute("aria-hidden", "true");
  renderIcon(icon, o.icon);
  tab.hidden = true;
  // A press leaves the cursor where it is until the box takes it.
  tab.addEventListener("mousedown", (e) => e.preventDefault());

  drawTitle(titleEl, { text: o.title });
  const move = floatingMove({ panel: box, head, within: el, below: BELOW });
  floatingResize({ panel: box, within: el, size: o.size ?? null, move, hangs: true, onResize: o.onResize });
  const front = frontWhenUsed(el);
  const beside = watchTab(el, (at) => {
    tab.classList.toggle("is-alone", at === null);
    if (at !== null) el.style.setProperty("--hel-floating-at", String(at));
    o.onTabMove?.();
  });
  // What is in it grew, or the area shrank: it stays inside. In the next frame, since moving it can size it again.
  const View = doc.defaultView;
  const sizes = typeof View?.ResizeObserver === "function" ? new View.ResizeObserver(() => View.requestAnimationFrame(() => move.fit())) : null;
  sizes?.observe(box);
  sizes?.observe(el);

  let minimized = false;
  let closed = false;
  const focused = (): HTMLElement | null => {
    const at = doc.activeElement as HTMLElement | null;
    return at && at !== doc.body ? at : null;
  };
  /** Where the user was before the box took the focus, and where in it they were when it went. */
  let from = focused();
  let inside: HTMLElement | null = null;
  /** The focus in a box that goes would be lost: back to where the user was, else to `or`. */
  const leave = (hide: () => void, or: HTMLElement | null): void => {
    const at = focused();
    const had = !!at && box.contains(at);
    inside = had ? at : null;
    hide();
    if (!had) return;
    if (from?.isConnected && !el.contains(from)) from.focus({ preventScroll: true });
    if (box.contains(doc.activeElement) || doc.activeElement === doc.body) or?.focus({ preventScroll: true });
  };

  function minimize(): void {
    if (minimized || closed) return;
    minimized = true;
    leave(() => {
      move.stop();
      box.hidden = true;
      tab.hidden = false;
      el.classList.remove("is-open");
    }, tab);
    o.onMinimize?.();
  }
  function restore(): void {
    if (closed) return;
    front();
    if (minimized) {
      minimized = false;
      from = focused();
      box.hidden = false;
      tab.hidden = true;
      el.classList.add("is-open");
      move.fit();
      o.onRestore?.();
    }
    if (!box.contains(doc.activeElement)) (inside?.isConnected ? inside : box).focus({ preventScroll: true });
  }
  function close(): void {
    if (closed) return;
    closed = true;
    leave(() => {
      move.stop();
      sizes?.disconnect();
      beside.stop();
      const host = el.parentElement;
      el.remove();
      if (host && !host.querySelector(":scope > .hel-floating")) host.classList.remove("hel-floating-host");
    }, null);
    o.onClose?.();
  }

  box.addEventListener("keydown", (e) => {
    // Something inside that used the Escape (a list, a "/" menu) has prevented it.
    if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
    e.preventDefault();
    e.stopPropagation();
    if (o.onEscape?.() === "close") close();
    else minimize();
  });
  front();

  return {
    el,
    box,
    body,
    tab,
    title(t) {
      drawTitle(titleEl, t);
      box.setAttribute("aria-label", t.text);
    },
    tabLabel: (text) => tab.setAttribute("aria-label", text),
    moveTo(next) {
      if (closed || el.parentElement === next) return;
      next.classList.add("hel-floating-host");
      next.append(el);
      front();
      beside.look();
      move.fit();
    },
    isMinimized: () => minimized,
    minimize,
    restore,
    close,
  };
}
