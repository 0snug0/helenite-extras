import { countBadge } from "./badges";
import { button } from "./button";
import { floatingResize, FLOATING_PANEL_SIZE, type FloatingSize } from "./floating-resize";
import { renderIcon } from "./icons";
import { make, statusDot, type Tone } from "./states";

/** The corner the button sits in; `end` (the default) is the bottom right in a left-to-right page. */
export type FloatingCorner = "start" | "end";

/** What the button tells you. Any of them combine. */
export interface FloatingState {
  /** A ring turns round the button (it stands still when the system asks for reduced motion). */
  working?: boolean;
  /** A dot: something new to read. A count of questions takes its place. */
  reply?: boolean;
  /** How many wait for an answer: a red count. */
  questions?: number;
  /** A pencil: something typed and not sent. */
  unsent?: boolean;
}

export interface FloatingOptions {
  corner?: FloatingCorner;
  /** The button's tooltip and name while closed. Default "Messages". */
  label?: string;
  /** While the panel is open. Default "Close messages". */
  openLabel?: string;
  /** The button's icon while closed. Default "message-circle"; open, it is "chevron-down". */
  icon?: string;
  state?: FloatingState;
  open?: boolean;
  /** The panel was opened or closed, by the button, Escape or `setOpen`. */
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
  /** The line across the top: the title, then `actions`. */
  head: HTMLElement;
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
  setCorner(corner: FloatingCorner): void;
  /** A short message beside the button, hidden while the panel is open. It replaces the one before. */
  peek(o: FloatingPeekOptions): FloatingPeek;
  destroy(): void;
}

let ids = 0;

/**
 * A round button in a bottom corner of `parent`, the panel it opens above it and the peek beside it. They are never
 * wider or taller than `parent`; in a narrow one the panel fills the width, and in a short one it stands beside the
 * button and takes the height.
 */
export function floatingButton(parent: HTMLElement, o: FloatingOptions = {}): FloatingHandle {
  parent.classList.add("hel-floating-host");
  const el = make(parent, "div", ["hel-floating"]);
  let corner: FloatingCorner = o.corner ?? "end";
  el.dataset.corner = corner;

  // The panel before the button in the DOM, so Tab goes from the button's neighbour into it in reading order.
  const panelEl = make(el, "section", ["hel-floating-panel"]);
  panelEl.id = `hel-floating-${++ids}`;
  panelEl.setAttribute("aria-label", o.label ?? "Messages");
  const head = make(panelEl, "div", ["hel-floating-head"]);
  const titleEl = make(head, "div", ["hel-floating-title"]);
  const actions = make(head, "div", ["hel-floating-actions"]);
  const body = make(panelEl, "div", ["hel-floating-body"]);
  const foot = make(panelEl, "div", ["hel-floating-foot"]);
  floatingResize({ panel: panelEl, within: el, corner: () => corner, size: o.size ?? FLOATING_PANEL_SIZE, onResize: o.onResize });

  const orb = button(el, { variant: "icon", label: o.label ?? "Messages" }).el;
  orb.classList.add("hel-floating-button");
  orb.setAttribute("aria-controls", panelEl.id);
  const state = make(orb, "span", ["hel-floating-state-text"]);
  state.id = `${panelEl.id}-state`;
  orb.setAttribute("aria-describedby", state.id);

  let open = false;
  let current: FloatingState = o.state ?? {};
  let peeked: FloatingPeek | null = null;

  const drawButton = (): void => {
    const { working, reply, questions = 0, unsent } = current;
    for (const child of [...orb.children]) if (child !== state) child.remove();
    const icon = make(orb, "span", ["hel-floating-icon"]);
    icon.setAttribute("aria-hidden", "true");
    renderIcon(icon, open ? "chevron-down" : (o.icon ?? "message-circle"));
    if (working) make(orb, "span", ["hel-floating-ring"]).setAttribute("aria-hidden", "true");
    if (questions > 0) countBadge(orb, questions, { tone: "danger", label: questions === 1 ? "needs an answer" : "need an answer" });
    else if (reply) make(orb, "span", ["hel-floating-mark"]).setAttribute("aria-hidden", "true");
    if (unsent) {
      const pen = make(orb, "span", ["hel-floating-pen"]);
      pen.setAttribute("aria-hidden", "true");
      renderIcon(pen, "pencil");
    }
    state.textContent = [working && "Working", questions > 0 && `${questions} waiting for an answer`, reply && "New reply", unsent && "Unsent text"]
      .filter(Boolean)
      .join(", ");
    orb.setAttribute("aria-label", open ? (o.openLabel ?? "Close messages") : (o.label ?? "Messages"));
  };
  const show = (next: boolean): void => {
    el.classList.toggle("is-open", next);
    panelEl.hidden = !next;
    orb.setAttribute("aria-expanded", String(next));
    open = next;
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

  const panel: FloatingPanel = {
    el: panelEl,
    head,
    actions,
    body,
    foot,
    title(t) {
      titleEl.replaceChildren();
      const box = t.onClick ? button(titleEl, { label: t.label, onClick: t.onClick }).el : make(titleEl, "div", []);
      box.classList.add("hel-floating-name");
      if (t.tone) statusDot(box, t.tone, t.statusLabel ?? "", { pulse: t.pulse });
      make(box, "span", ["hel-floating-name-text"], t.text);
      if (!t.onClick) return;
      const chevron = make(box, "span", ["hel-floating-chevron"]);
      chevron.setAttribute("aria-hidden", "true");
      renderIcon(chevron, "chevron-down");
    },
  };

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
    setCorner(c) {
      corner = c;
      el.dataset.corner = c;
    },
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
      el.remove();
      parent.classList.remove("hel-floating-host");
    },
  };
}
