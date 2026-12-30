import { button } from "./button";
import { drawTitle, frontWhenUsed, tellTab } from "./floating-layer";
import { floatingMove } from "./floating-move";
import { floatingResize, FLOATING_PANEL_SIZE, type FloatingSize } from "./floating-resize";
import { renderIcon } from "./icons";
import { make, statusDot, type Tone } from "./states";

/** @deprecated The tab stands where `at` says. */
export type FloatingCorner = "start" | "end";

/** What the tab tells you. Any of them combine; the first of `questions`, `error`, `reply`, `working` is what it shows. */
export interface FloatingState {
  /** The chevron rises through the tab, again and again. */
  working?: boolean;
  /** A green double chevron, hopping once: something new to read. */
  reply?: boolean;
  /** A red chevron, shaking once: a turn ended in an error that was not read. */
  error?: boolean;
  /** How many wait for an answer: the tab turns red and the chevron hops. */
  questions?: number;
  /** Something typed and not sent. Only the tooltip says it. */
  unsent?: boolean;
}

export interface FloatingOptions {
  /** @deprecated Ignored: see `at`. */
  corner?: FloatingCorner;
  /** The tab's tooltip and name while closed with nothing to tell. Default "Messages". */
  label?: string;
  /** While the panel is open. Default "Close messages". */
  openLabel?: string;
  /** @deprecated Ignored: the tab shows only a chevron. */
  icon?: string;
  state?: FloatingState;
  open?: boolean;
  /** Where the tab stands along the bottom edge, 0 (left) to 100 (right). Default 50, the middle. */
  at?: number;
  /** The user moved the tab with the Left or Right key: keep it and pass it back as `at`. */
  onMove?: (at: number) => void;
  /** The panel was opened or closed, by the tab, Escape or `setOpen`. */
  onToggle?: (open: boolean) => void;
  /** The panel's size the caller kept. */
  size?: FloatingSize;
  /** The user changed the panel's size: keep it and pass it back as `size`. */
  onResize?: (size: FloatingSize) => void;
}

export interface FloatingTitle {
  text: string;
  /** A status dot before the text; `statusLabel` is what it means. */
  tone?: Tone;
  pulse?: boolean;
  statusLabel?: string;
  /** Makes the title a button with a chevron, to switch what the panel shows; `label` is its tooltip. */
  onClick?: (e: MouseEvent) => void;
  label?: string;
}

export interface FloatingPanel {
  el: HTMLElement;
  /** The line across the top: the title, `titleActions`, then `actions`. */
  head: HTMLElement;
  /** Icon buttons right after the title, for what belongs to what it names. Not shown while empty. */
  titleActions: HTMLElement;
  /** Icon buttons at the end of the head, each with a label. */
  actions: HTMLElement;
  /** Scrolls. Draw the conversation into it. */
  body: HTMLElement;
  /** Stays at the foot, for the message box. Not shown while empty. */
  foot: HTMLElement;
  /** Draws the title again. */
  title(o: FloatingTitle): void;
}

export interface FloatingPeekOptions {
  title: string;
  tone?: Tone;
  statusLabel?: string;
  /** Three lines at most, the rest cut with an ellipsis. */
  text: string;
  /** A click on it, outside its buttons. It also opens nothing by itself: call `setOpen(true)` to open the panel. */
  onClick?: () => void;
}

export interface FloatingPeek {
  el: HTMLElement;
  /** The line with the status and title; a button of the caller's, such as Dismiss, goes after them. */
  head: HTMLElement;
  /** Buttons that answer it. Not shown while empty. */
  picks: HTMLElement;
  close(): void;
}

export interface FloatingHandle {
  /** The layer over the parent: it takes no clicks of its own. */
  el: HTMLElement;
  button: HTMLButtonElement;
  panel: FloatingPanel;
  setState(state: FloatingState): void;
  isOpen(): boolean;
  setOpen(open: boolean): void;
  /** Where the tab stands along the bottom edge, 0 to 100. */
  at(): number;
  /** Moves the tab along the edge, with the panel and the peek above it. Near the middle it snaps to it. */
  setAt(at: number): void;
  /** Shows or hides the tab, on a page that has no use for it. A `floatingBox` on the same parent has its own tab beside it. */
  setShown(shown: boolean): void;
  /** @deprecated Does nothing: see `setAt`. */
  setCorner(corner: FloatingCorner): void;
  /** A short message above the tab, hidden while the panel is open. It replaces the one before. */
  peek(o: FloatingPeekOptions): FloatingPeek;
  destroy(): void;
}

let ids = 0;

const MIDDLE = 50;
/** How far one arrow key press moves the tab, and how near the middle it snaps to it, in px. */
const STEP = 16;
const SNAP = 12;

/** The state the tab shows: the first that applies. */
function shown({ questions = 0, error, reply, working }: FloatingState): "ask" | "error" | "reply" | "working" | undefined {
  if (questions > 0) return "ask";
  if (error) return "error";
  if (reply) return "reply";
  return working ? "working" : undefined;
}

/** Everything going on, in words. */
function words({ working, questions = 0, error, reply, unsent }: FloatingState): string {
  const said = [working && "working", questions > 0 && `${questions} waiting for an answer`, error && "error", reply && "new reply", unsent && "unsent text"]
    .filter(Boolean)
    .join(", ");
  return said.charAt(0).toUpperCase() + said.slice(1);
}

/**
 * A small tab on the bottom edge of `parent`, showing only a chevron, with the panel it opens and the peek above it. They
 * are never wider or taller than `parent`; in a narrow one the panel fills the width. The panel is dragged by its head and
 * is back above the tab once closed.
 */
export function floatingButton(parent: HTMLElement, o: FloatingOptions = {}): FloatingHandle {
  parent.classList.add("hel-floating-host");
  const el = make(parent, "div", ["hel-floating"]);

  // The panel before the button in the DOM, so Tab goes from the button's neighbour into it in reading order.
  const panelEl = make(el, "section", ["hel-floating-panel"]);
  panelEl.id = `hel-floating-${++ids}`;
  panelEl.setAttribute("aria-label", o.label ?? "Messages");
  const head = make(panelEl, "div", ["hel-floating-head"]);
  const titleEl = make(head, "div", ["hel-floating-title"]);
  const titleActions = make(head, "div", ["hel-floating-title-actions"]);
  const actions = make(head, "div", ["hel-floating-actions"]);
  const body = make(panelEl, "div", ["hel-floating-body"]);
  const foot = make(panelEl, "div", ["hel-floating-foot"]);

  const orb = button(el, { variant: "icon", label: o.label ?? "Messages" }).el;
  orb.classList.add("hel-floating-button");
  orb.setAttribute("aria-controls", panelEl.id);
  const icon = make(orb, "span", ["hel-floating-icon"]);
  icon.setAttribute("aria-hidden", "true");

  let at = MIDDLE;
  const place = (next: number): void => {
    at = Number.isFinite(next) ? Math.max(0, Math.min(100, next)) : MIDDLE;
    el.style.setProperty("--hel-floating-at", String(at));
    tellTab(el);
  };
  const setAt = (next: number): void => {
    const off = (Math.abs(next - MIDDLE) * el.clientWidth) / 100;
    place(el.clientWidth && off < SNAP ? MIDDLE : next);
  };
  /** The middle of the tab as drawn, px from the left: CSS keeps it off the ends. */
  const middle = (): number => orb.offsetLeft + orb.offsetWidth / 2;
  place(o.at ?? MIDDLE);
  orb.addEventListener("keydown", (e) => {
    const way = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!way || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || !el.clientWidth) return;
    e.preventDefault();
    e.stopPropagation();
    setAt(((middle() + way * STEP) / el.clientWidth) * 100);
    o.onMove?.(at);
  });
  const move = floatingMove({ panel: panelEl, head, within: el });
  floatingResize({ panel: panelEl, within: el, size: o.size ?? FLOATING_PANEL_SIZE, move, middle, onResize: (size) => size && o.onResize?.(size) });

  let open = false;
  let current: FloatingState = o.state ?? {};
  let peeked: FloatingPeek | null = null;
  let drawn = "";

  const drawButton = (): void => {
    // Open, the tab only closes: it looks the same whatever is going on.
    const state = open ? undefined : shown(current);
    // Drawn again only on a change, so an animation that runs once does not replay.
    const name = open ? "chevron-down" : state === "reply" ? "chevrons-up" : "chevron-up";
    if (name !== drawn) renderIcon(icon, (drawn = name));
    for (const s of ["ask", "error", "reply", "working"]) orb.classList.toggle(`is-${s}`, s === state);
    orb.setAttribute("aria-label", open ? (o.openLabel ?? "Close messages") : words(current) || (o.label ?? "Messages"));
  };
  const show = (next: boolean): void => {
    el.classList.toggle("is-open", next);
    panelEl.hidden = !next;
    orb.setAttribute("aria-expanded", String(next));
    open = next;
    if (next) front();
    else move.reset();
    drawButton();
  };
  const setOpen = (next: boolean): void => {
    if (next === open) return;
    // Focus inside a panel that closes would be lost: it goes back to the button.
    const had = !next && panelEl.contains(panelEl.ownerDocument.activeElement);
    show(next);
    if (had) orb.focus({ preventScroll: true });
    o.onToggle?.(next);
  };
  orb.addEventListener("click", () => setOpen(!open));
  el.addEventListener("keydown", (e) => {
    // Something inside that used the Escape (a list, a "/" menu) has prevented it.
    if (e.key !== "Escape" || e.defaultPrevented || e.isComposing || !open) return;
    e.preventDefault();
    e.stopPropagation();
    setOpen(false);
    orb.focus({ preventScroll: true });
  });
  // An Escape pressed outside it closes it too, unless something else used it or it belongs to what has the focus.
  const outside = (e: KeyboardEvent): void => {
    if (e.key !== "Escape" || e.defaultPrevented || e.isComposing || !open || !el.isConnected) return;
    if (el.ownerDocument.querySelector(".modal-container, body > .menu")) return;
    // A field takes it to cancel itself. The editor (`.cm-content`) prevents the ones it uses.
    const field = (e.target as Element).closest?.("input, textarea, select, [contenteditable]:not([contenteditable=false])");
    if (field && !field.classList.contains("cm-content")) return;
    e.preventDefault();
    setOpen(false);
  };
  // On the window, so the document's listeners (a popover's) come first.
  const win = el.ownerDocument.defaultView;
  win?.addEventListener("keydown", outside);

  const panel: FloatingPanel = {
    el: panelEl,
    head,
    titleActions,
    actions,
    body,
    foot,
    title(t) {
      drawTitle(titleEl, t);
    },
  };

  const front = frontWhenUsed(el);
  show(o.open ?? false);

  return {
    el,
    button: orb,
    panel,
    setState(s) {
      current = s;
      drawButton();
    },
    isOpen: () => open,
    setOpen,
    at: () => at,
    setAt,
    setShown(shown) {
      if (orb.hidden !== shown) return;
      orb.hidden = !shown;
      tellTab(el);
    },
    setCorner() {},
    peek(p) {
      peeked?.close();
      const card = make(el, "div", ["hel-floating-peek"]);
      card.setAttribute("role", "status");
      const who = make(card, "div", ["hel-floating-peek-head"]);
      if (p.tone) statusDot(who, p.tone, p.statusLabel ?? "");
      // The title is the button that a keyboard reaches; a click anywhere else on the card does the same.
      const name = make(who, p.onClick ? "button" : "span", ["hel-floating-peek-title"], p.title);
      if (p.onClick) (name as HTMLButtonElement).type = "button";
      make(card, "div", ["hel-floating-peek-text"], p.text);
      const picks = make(card, "div", ["hel-floating-picks"]);
      if (p.onClick) {
        card.classList.add("is-clickable");
        card.addEventListener("click", (e) => {
          const hit = (e.target as Element).closest("button, a, input, textarea, select");
          if (!hit || hit === name) p.onClick!();
        });
      }
      const mine: FloatingPeek = { el: card, head: who, picks, close: () => card.remove() };
      peeked = mine;
      return mine;
    },
    destroy() {
      win?.removeEventListener("keydown", outside);
      move.reset();
      el.remove();
      tellTab(el);
      if (!parent.querySelector(":scope > .hel-floating")) parent.classList.remove("hel-floating-host");
    },
  };
}
