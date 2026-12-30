import { FOCUSABLE } from "./focusable";
import { MARGIN, panel, popoverIn, type Box, type PanelHandle, type PanelOptions, type PopoverCloseReason } from "./popover";

/** How long the pointer rests on the anchor before the peek opens, and how long it may be away before it closes, in ms. */
export const PEEK_WAIT = 1000;
export const PEEK_LEAVE = 250;

export interface PeekOptions {
  /** Draws the content: for `grow`, the anchor again with more in it. Called each time it opens, and by `update()`. */
  draw: (body: HTMLElement) => void;
  /** `grow` (default) lies over the anchor, at the same place and width; `beside` opens under it, or above it. */
  mode?: "grow" | "beside";
  /** How long the pointer rests before it opens, in ms. Default 1000. */
  wait?: number;
  /** The accessible name. A `beside` peek shows it as its title. */
  label: string;
  /** The width in px of a `beside` peek. Default `--hel-popover-width` (320px). */
  width?: number;
  /**
   * Names what the anchor shows, in a view that draws itself again: a peek of the same `id` stays open on the new
   * anchor with its content drawn again. Without it a redraw closes the peek.
   */
  id?: string;
  /** A selector for things in the anchor with a hover of their own, which wins. Buttons, links and form controls always do. */
  except?: string;
  /** Elements in the anchor that open it at once on a click or Enter: how the keyboard reaches it. */
  triggers?: HTMLElement[];
  /** A selector for what takes the focus when Enter opened it. Default: the first control. */
  focus?: string;
  onOpen?: (el: HTMLElement) => void;
  onClose?: (reason: PopoverCloseReason) => void;
}

export interface PeekHandle {
  isOpen(): boolean;
  /** Opens it now. `focus` moves the focus into it. */
  open(o?: { focus?: boolean }): void;
  /** Closes it; it does not open again until the pointer has left the anchor. */
  close(): void;
  /** Draws the content again, keeping the scroll position and the focus. */
  update(): void;
  /** Closes it and takes the listeners off the anchor. */
  destroy(): void;
}

/** What wins over the peek wherever it is. */
const CONTROLS = "button, a, input, select, textarea, label";
/** Opened from the peek, these lie outside it: it stays while one is open. */
const MENUS = ".menu, .suggestion-container";

/** An open peek. A redraw hands it from the old anchor to the new one. */
interface Live {
  id: string | undefined;
  anchor: HTMLElement;
  p: PanelHandle;
  /** What the panel was opened with: its `returnFocus` follows the anchor. */
  panel: PanelOptions;
  /** The trigger that opened it with the keyboard, by its place in `triggers`; -1 for none. */
  by: number;
  options: PeekOptions;
  timer: number | undefined;
}
/** The pointer's rest on an anchor. */
interface Rest { id: string | undefined; anchor: HTMLElement; since: number; top: number; timer: number }
interface State {
  live: Live | null;
  rest: Rest | null;
  /** The anchor that was pressed, or whose peek was closed by hand: it does not open again before the pointer has left it. */
  quiet: { id: string | undefined; anchor: HTMLElement } | null;
}

const states = new WeakMap<Document, State>();
const stateOf = (doc: Document): State => {
  const s = states.get(doc);
  if (s) return s;
  const made: State = { live: null, rest: null, quiet: null };
  states.set(doc, made);
  doc.addEventListener("mouseover", (e) => {
    if (made.quiet && !made.quiet.anchor.contains(e.target as Node)) made.quiet = null;
  }, true);
  return made;
};

/**
 * More of the same thing: rest on `anchor` and it grows in place (or opens beside it), over its neighbours, which never
 * move. It closes when the pointer has left, on Escape, when the anchor is scrolled and when a drag starts. A
 * `ui.popover` with a rest before it: one of the two is open at a time.
 */
export function peek(anchor: HTMLElement, o: PeekOptions): PeekHandle {
  const doc = anchor.ownerDocument;
  const win = doc.defaultView ?? window;
  const state = stateOf(doc);
  const wins = o.except ? `${CONTROLS}, ${o.except}` : CONTROLS;
  const mine = (): Live | null => (state.live?.anchor === anchor ? state.live : null);

  const stopRest = (): void => {
    if (state.rest?.anchor !== anchor) return;
    win.clearTimeout(state.rest.timer);
    state.rest = null;
  };
  const rest = (): void => {
    const wait = o.wait ?? PEEK_WAIT;
    const before = state.rest;
    if (before?.anchor === anchor) return;
    // The anchor was drawn again under a pointer that rests: the wait goes on.
    const goesOn = !!before && o.id !== undefined && before.id === o.id && !before.anchor.isConnected;
    if (before) win.clearTimeout(before.timer);
    const since = goesOn ? before.since : Date.now();
    const top = anchor.getBoundingClientRect().top;
    const timer = win.setTimeout(() => {
      state.rest = null;
      if (!anchor.isConnected) return;
      // It moved under the pointer, so its list is being scrolled: that is not a rest.
      if (Math.abs(anchor.getBoundingClientRect().top - top) > 1) rest();
      // Never in place of a popover the user has open.
      else if (!popoverIn(doc)) show(false);
    }, Math.max(0, since + wait - Date.now()));
    state.rest = { id: o.id, anchor, since, top, timer };
  };

  const show = (focus: boolean, by = -1): void => {
    stopRest();
    if (mine() || !anchor.isConnected) return;
    state.quiet = null;
    const grow = o.mode !== "beside";
    const options: PanelOptions = {
      ...(grow ? { label: o.label, place: growOver } : { title: o.label }),
      ...(!grow && o.width !== undefined ? { width: o.width } : {}),
      bound: true, focus, document: doc,
      ...(by >= 0 ? { returnFocus: o.triggers![by] } : {}),
      onClose: (reason) => ended(live, reason),
    };
    const p = panel(anchor, options);
    const live: Live = { id: o.id, anchor, p, panel: options, by, options: o, timer: undefined };
    state.live = live;
    p.el.classList.add("hel-peek", grow ? "is-grow" : "is-beside");
    o.draw(p.body);
    if (focus && o.focus) p.body.querySelector<HTMLElement>(o.focus)?.focus({ preventScroll: true });
    wirePanel(live, win);
    expanded(o, true);
    o.onOpen?.(p.el);
  };

  const ended = (live: Live, reason: PopoverCloseReason): void => {
    win.clearTimeout(live.timer);
    if (state.live === live) state.live = null;
    // The pointer is still over the anchor: it must not open again under it.
    if (reason === "escape") state.quiet = { id: live.id, anchor: live.anchor };
    expanded(live.options, false);
    live.options.onClose?.(reason);
  };

  const close = (): void => {
    stopRest();
    const live = mine();
    if (!live) return;
    state.quiet = { id: o.id, anchor };
    live.p.close();
  };
  const onOver = (e: MouseEvent): void => {
    const live = mine();
    if (live) return win.clearTimeout(live.timer);
    const control = (e.target as Element).closest(wins);
    if (control && control !== anchor && anchor.contains(control)) stopRest();
    else if (!state.quiet && !e.buttons) rest();
  };
  const onLeave = (): void => {
    stopRest();
    const live = mine();
    if (live) leave(live, win);
    else if (state.quiet?.anchor === anchor) state.quiet = null;
  };
  // A press is a click or the start of a drag: the pointer no longer rests.
  const onDown = (): void => {
    stopRest();
    if (!mine()) state.quiet = { id: o.id, anchor };
  };
  anchor.addEventListener("mouseover", onOver);
  anchor.addEventListener("mouseleave", onLeave);
  anchor.addEventListener("mousedown", onDown);

  const offs = (o.triggers ?? []).map((t, i) => {
    t.tabIndex = 0;
    if (t.tagName !== "BUTTON") t.setAttribute("role", "button");
    t.setAttribute("aria-haspopup", "dialog");
    t.setAttribute("aria-expanded", "false");
    // The anchor may open something on a click: this one is the trigger's own.
    const onClick = (e: MouseEvent): void => {
      e.preventDefault();
      e.stopPropagation();
      show(false);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      e.stopPropagation();
      if (mine()) close();
      else show(true, i);
    };
    t.addEventListener("click", onClick);
    t.addEventListener("keydown", onKey);
    return () => {
      t.removeEventListener("click", onClick);
      t.removeEventListener("keydown", onKey);
    };
  });

  const { quiet } = state;
  if (quiet && o.id !== undefined && quiet.id === o.id && !quiet.anchor.isConnected) quiet.anchor = anchor;
  // The same thing drawn again while its peek is open.
  const was = state.live;
  if (was && o.id !== undefined && was.id === o.id && !was.anchor.isConnected) {
    was.anchor = anchor;
    was.options = o;
    const back = was.by >= 0 ? o.triggers?.[was.by] ?? o.triggers?.[0] : undefined;
    if (back) was.panel.returnFocus = back;
    was.p.setAnchor(anchor);
    redraw(was);
    expanded(o, true);
    // Placed once the caller has drawn the rest, and put its scroll positions back.
    queueMicrotask(() => was.p.update());
    // A pointer on the old anchor (not on the peek) has to be seen on the new one.
    if (o.mode === "beside" && was.by < 0 && !was.p.el.matches(":hover")) leave(was, win);
  }

  return {
    isOpen: () => !!mine(),
    open: (how = {}) => show(!!how.focus),
    close,
    update: () => {
      const live = mine();
      if (!live) return;
      redraw(live);
      live.p.update();
    },
    destroy: () => {
      stopRest();
      mine()?.p.close();
      anchor.removeEventListener("mouseover", onOver);
      anchor.removeEventListener("mouseleave", onLeave);
      anchor.removeEventListener("mousedown", onDown);
      offs.forEach((off) => off());
    },
  };
}

const expanded = (o: PeekOptions, on: boolean): void => o.triggers?.forEach((t) => t.setAttribute("aria-expanded", String(on)));

function leave(live: Live, win: Window): void {
  win.clearTimeout(live.timer);
  live.timer = win.setTimeout(() => {
    if (live.anchor.ownerDocument.querySelector(MENUS)) leave(live, win);
    else live.p.close();
  }, PEEK_LEAVE);
}

/** The open peek's own listeners. They read `live`, so they hold after a redraw. */
function wirePanel(live: Live, win: Window): void {
  const { el } = live.p;
  const doc = el.ownerDocument;
  el.addEventListener("mouseenter", () => win.clearTimeout(live.timer));
  el.addEventListener("mouseleave", () => leave(live, win));
  el.addEventListener("focusout", (e) => {
    const to = e.relatedTarget as Node | null;
    if (to && !el.contains(to) && !el.matches(":hover")) leave(live, win);
  });
  // It lies over the list it is in, so a turn of the wheel is for that list, unless the peek itself scrolls.
  el.addEventListener("wheel", (e) => {
    for (let at = e.target as HTMLElement | null; at && at !== el.parentElement; at = at.parentElement) if (at.scrollHeight > at.clientHeight + 1 && /auto|scroll/.test(win.getComputedStyle(at).overflowY)) return;
    live.p.close();
  }, { passive: true });

  if (live.options.mode !== "beside" && live.anchor.getAttribute("draggable") === "true") el.setAttribute("draggable", "true");
  const onDrag = (e: DragEvent): void => {
    if (e.target === el) carry(live, e, win);
    else if (!el.contains(e.target as Node)) live.p.close();
  };
  doc.addEventListener("dragstart", onDrag, true);
  const onEnd = live.panel.onClose!;
  live.panel.onClose = (reason) => {
    doc.removeEventListener("dragstart", onDrag, true);
    onEnd(reason);
  };
}

/** A drag that starts on the grown copy moves the anchor under it, which gets the drag's start and end. */
function carry(live: Live, e: DragEvent, win: Window): void {
  const { anchor, p } = live;
  const { el } = p;
  const at = anchor.getBoundingClientRect();
  const forward = (from: DragEvent): void =>
    void anchor.dispatchEvent(new DragEvent(from.type, { bubbles: true, dataTransfer: from.dataTransfer, clientX: from.clientX, clientY: from.clientY }));
  e.dataTransfer?.setDragImage(anchor, e.clientX - at.left, e.clientY - at.top);
  // Closed, but unseen in the page until the drag is over: a browser reports no end for a source that is gone.
  p.close({ keep: true });
  win.setTimeout(() => el.classList.add("is-carried"), 0);
  el.addEventListener("dragend", (end) => {
    forward(end);
    el.remove();
  }, { once: true });
  forward(e);
}

const scrollers = (body: HTMLElement): HTMLElement[] => [body, ...body.querySelectorAll<HTMLElement>(":scope > .hel-card > .hel-card-body")];

/** Draws the content again in one go, so nothing blinks: the scroll position and the focus stay. */
function redraw(live: Live): void {
  const { body } = live.p;
  const tops = scrollers(body).map((s) => s.scrollTop);
  const active = body.ownerDocument.activeElement as HTMLElement | null;
  const focused = active && body.contains(active) ? { id: active.dataset.id, at: controls(body).indexOf(active) } : null;
  body.replaceChildren();
  live.options.draw(body);
  scrollers(body).forEach((s, i) => { if (tops[i]) s.scrollTop = tops[i]; });
  if (!focused) return;
  const all = controls(body);
  const next = (focused.id !== undefined && all.find((c) => c.dataset.id === focused.id)) || all[Math.min(focused.at, all.length - 1)];
  next?.focus({ preventScroll: true });
}
const controls = (body: HTMLElement): HTMLElement[] => [...body.querySelectorAll<HTMLElement>(FOCUSABLE)];

/** Over the anchor: down from its top, up from its bottom when only that fits, else as far as it needs both ways. */
function growOver(el: HTMLElement, a: Box | null, _side: "bottom" | "top", win: Window): void {
  if (!a) return;
  const body = el.querySelector<HTMLElement>(":scope > .hel-popover-body")!;
  const tops = scrollers(body).map((s) => s.scrollTop);
  el.style.setProperty("--hel-popover-width", `${a.right - a.left}px`);
  el.style.maxHeight = "";
  const vh = win.innerHeight;
  const { height } = el.getBoundingClientRect();
  const h = Math.min(height, vh - 2 * MARGIN);
  if (h < height) el.style.maxHeight = `${h}px`;
  // Its list may cut the anchor short, so its edges can lie outside the window.
  const from = Math.max(a.top, MARGIN);
  const to = Math.min(a.bottom, vh - MARGIN);
  const down = from + h <= vh - MARGIN;
  el.style.left = `${a.left}px`;
  el.style.top = `${down ? from : to - h >= MARGIN ? to - h : vh - MARGIN - h}px`;
  el.dataset.side = down ? "bottom" : "top";
  scrollers(body).forEach((s, i) => { if (tops[i]) s.scrollTop = tops[i]; });
}
