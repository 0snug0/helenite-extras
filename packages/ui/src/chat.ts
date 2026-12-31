import { avatar, type AvatarColor } from "./avatar";
import { renderIcon } from "./icons";
import { make } from "./states";

export interface ChatOptions {
  /**
   * `bubbles` (default): the reader's messages on the right, everyone else's on the left. `flat`: every message on the
   * left across the whole width, each with its face, name and time, for a talk of more than two.
   */
  look?: "bubbles" | "flat";
}

export interface ChatMessageOptions {
  /** `end` is the reader's own message (right, accent bubble, no name; drawn like the others in the `flat` look); `start` (default) is anyone else's. */
  side?: "start" | "end";
  /** Who said it, above the bubble on the `start` side. */
  author?: string;
  /** What the author does, small beside the name, such as "Engineer". */
  role?: string;
  /** The author's initials as the avatar, instead of `icon`: a name, cut to its initials, and a colour of their own. */
  face?: { text: string; color?: AvatarColor };
  /** A Lucide icon for the avatar beside a `start` message, such as `bot` or `cog`. */
  icon?: string;
  /** When, beside the author (or under the bubble on the `end` side). */
  meta?: string;
  /** `warning` tints the bubble, for a message that needs the reader. */
  tone?: "default" | "warning";
  /** Carries on from the message just above by the same author: no avatar or name, a smaller gap. */
  grouped?: boolean;
}

export interface ChatMessage {
  el: HTMLElement;
  /** The line above the bubble (author, time and any chips); empty on the `end` side and on a grouped message. */
  head: HTMLElement;
  /** The bubble: draw the message's text into it. */
  body: HTMLElement;
  /** The muted line under the bubble, for a status such as "Sent". */
  foot: HTMLElement;
  /** Icon buttons shown beside the bubble on hover or focus, such as Reply. */
  actions: HTMLElement;
  /** A one-line quote of what this message answers, above the bubble; `onClick` goes to it. */
  quote(text: string, onClick?: () => void): HTMLElement;
  /** One small line under the message that opens to show the work behind it, such as "Edited 3 files, ran 2 commands". */
  fold(o: ChatFoldOptions): ChatFold;
  /** The row of reactions under the message. Each call replaces it; an empty list takes it away. */
  reactions(list: readonly ChatReaction[]): void;
  /** The line under the message that opens its thread, such as "2 replies". Each call replaces it; `null` takes it away. */
  replies(o: ChatRepliesOptions | null): void;
}

export interface ChatReaction {
  emoji: string;
  /** How many gave it, beside the emoji. */
  count?: number;
  /** The reader gave it: outlined in the accent, and `aria-pressed`. */
  mine?: boolean;
  /** Who gave it or what a press does: its tooltip and accessible name, such as "The engineer has read it". */
  label: string;
  /** Gives it or takes it back. Without it the reaction is only shown. */
  onClick?(): void;
}

export interface ChatRepliesOptions {
  count: number;
  /** Who replied last, as a small face before the count. */
  face?: { text: string; color?: AvatarColor };
  onClick(): void;
}

export interface ChatFold {
  el: HTMLElement;
  /** The button that opens and closes it. */
  toggle: HTMLButtonElement;
  /** What it hides: a chat of its own, drawn into like the outer one. */
  body: Chat;
  setOpen(open: boolean): void;
  isOpen(): boolean;
}

export interface ChatFoldOptions {
  /** The row's text when closed, such as "Started session 32dda9af · Moved to Doing". */
  summary: string;
  /** The button's text, such as "3 more" or "5 progress notes"; the summary alone opens it when omitted. */
  more?: string;
  open?: boolean;
  onToggle?(open: boolean): void;
}

export interface Chat {
  el: HTMLElement;
  /** Adds a message bubble. */
  message(o?: ChatMessageOptions): ChatMessage;
  /** A centred muted line for something that happened; `warning` marks one the reader should see. */
  system(text: string, o?: { tone?: "default" | "warning"; icon?: string }): HTMLElement;
  /** A line across the chat with text in the middle, such as "Session 7cd13873 took over". */
  divider(text: string): HTMLElement;
  /** A centred row that opens to show what it folds away. */
  fold(o: ChatFoldOptions): ChatFold;
}

let folds = 0;

/** A conversation drawn as chat: bubbles on two sides or flat messages, system lines, dividers and folds. */
export function chat(parent: HTMLElement, o: ChatOptions = {}): Chat {
  const flat = o.look === "flat";
  return list(make(parent, "div", flat ? ["hel-chat", "is-flat"] : ["hel-chat"]), flat);
}

function list(el: HTMLElement, flat = false): Chat {
  return {
    el,
    message(o = {}) {
      const side = o.side ?? "start";
      const row = make(el, "div", ["hel-chat-message", `is-${side}`]);
      if (o.grouped) row.classList.add("is-grouped");
      if (o.tone === "warning") row.classList.add("is-warning");
      const named = flat || side === "start";
      if (named) picture(row, o, flat);
      const col = make(row, "div", ["hel-chat-column"]);
      const head = make(col, "div", ["hel-chat-head"]);
      if (named && !o.grouped) {
        if (o.author) make(head, "span", ["hel-chat-author"], o.author);
        if (o.role) make(head, "span", ["hel-chat-role"], o.role);
        if (o.meta) make(head, "span", ["hel-chat-meta"], o.meta);
      }
      const body = make(col, "div", ["hel-chat-bubble"]);
      const foot = make(col, "div", ["hel-chat-foot"]);
      if (!named && o.meta) make(foot, "span", ["hel-chat-meta"], o.meta);
      const actions = make(row, "div", ["hel-chat-actions"]);
      const under = lines(col);
      return {
        el: row, head, body, foot, actions,
        quote(text, onClick) {
          const q = make(col, onClick ? "button" : "div", ["hel-chat-quote"], text);
          if (onClick) {
            (q as HTMLButtonElement).type = "button";
            q.addEventListener("click", onClick);
          }
          col.insertBefore(q, body);
          return q;
        },
        fold(f) {
          const made = fold(col, f);
          under.last(made.el);
          return made;
        },
        reactions: under.reactions,
        replies: under.replies,
      };
    },
    system(text, o = {}) {
      const line = make(el, "div", ["hel-chat-system"]);
      if (o.tone === "warning") line.classList.add("is-warning");
      const icon = o.icon ?? (o.tone === "warning" ? "triangle-alert" : undefined);
      if (icon) {
        const i = make(line, "span", ["hel-chat-system-icon"]);
        i.setAttribute("aria-hidden", "true");
        renderIcon(i, icon);
      }
      make(line, "span", ["hel-chat-system-text"], text);
      return line;
    },
    divider(text) {
      const line = make(el, "div", ["hel-chat-divider"], text);
      line.setAttribute("role", "separator");
      return line;
    },
    fold: (o) => fold(el, o),
  };
}

/** What stands last under a message: its reactions, then the way into its thread. A fold goes above both. */
function lines(col: HTMLElement) {
  let row: HTMLElement | null = null;
  let thread: HTMLElement | null = null;
  return {
    last(el: HTMLElement): void {
      const at = row ?? thread;
      if (at) col.insertBefore(el, at);
    },
    reactions(list: readonly ChatReaction[]): void {
      const active = col.ownerDocument.activeElement as HTMLElement | null;
      const had = row?.contains(active) ? active!.dataset.emoji : undefined;
      row?.remove();
      row = null;
      if (!list.length) return;
      row = make(col, "div", ["hel-chat-reactions"]);
      if (thread) col.insertBefore(row, thread);
      for (const r of list) {
        const el = reaction(row, r);
        if (had === r.emoji) el.focus({ preventScroll: true });
      }
    },
    replies(o: ChatRepliesOptions | null): void {
      const had = !!thread && thread === col.ownerDocument.activeElement;
      thread?.remove();
      thread = null;
      if (!o) return;
      const el = make(col, "button", ["hel-chat-replies"]) as HTMLButtonElement;
      thread = el;
      el.type = "button";
      if (o.face) {
        const face = avatar(el, { ...o.face, size: "small" });
        for (const a of ["role", "aria-label", "title"]) face.removeAttribute(a);
        face.setAttribute("aria-hidden", "true");
      }
      make(el, "span", [], `${o.count} ${o.count === 1 ? "reply" : "replies"}`);
      el.addEventListener("click", () => o.onClick());
      if (had) el.focus({ preventScroll: true });
    },
  };
}

function reaction(row: HTMLElement, r: ChatReaction): HTMLElement {
  const el = make(row, r.onClick ? "button" : "span", ["hel-chat-reaction"]);
  if (r.mine) el.classList.add("is-mine");
  el.dataset.emoji = r.emoji;
  el.setAttribute("aria-label", r.label);
  el.title = r.label;
  make(el, "span", ["hel-chat-reaction-emoji"], r.emoji);
  if (r.count !== undefined) make(el, "span", ["hel-chat-reaction-count"], String(r.count));
  if (!r.onClick) {
    el.setAttribute("role", "img");
    return el;
  }
  (el as HTMLButtonElement).type = "button";
  el.setAttribute("aria-pressed", String(!!r.mine));
  el.addEventListener("click", () => r.onClick!());
  return el;
}

/** The avatar beside a message: the name is written next to it, so a screen reader passes over it. */
function picture(row: HTMLElement, o: ChatMessageOptions, flat: boolean): void {
  const shown = o.grouped ? undefined : o.face;
  const el = shown
    ? avatar(row, { ...shown, size: flat ? "medium" : "small" })
    : make(row, "span", ["hel-avatar", flat ? "is-medium" : "is-small"]);
  el.classList.add("hel-chat-avatar");
  el.removeAttribute("role");
  el.removeAttribute("aria-label");
  el.removeAttribute("title");
  el.setAttribute("aria-hidden", "true");
  if (!shown && o.icon && !o.grouped) renderIcon(el, o.icon);
}

function fold(parent: HTMLElement, o: ChatFoldOptions): ChatFold {
  const wrap = make(parent, "div", ["hel-chat-fold"]);
  const row = make(wrap, "div", ["hel-chat-system", "hel-chat-fold-row"]);
  if (o.more) make(row, "span", ["hel-chat-system-text"], o.summary);
  const toggle = make(row, "button", ["hel-chat-fold-toggle"], o.more ?? o.summary) as HTMLButtonElement;
  toggle.type = "button";
  const chevron = make(toggle, "span", ["hel-chat-fold-chevron"]);
  chevron.setAttribute("aria-hidden", "true");
  renderIcon(chevron, "chevron-right");
  const inner = list(make(wrap, "div", ["hel-chat", "hel-chat-fold-body"]));
  inner.el.id = `hel-chat-fold-${++folds}`;
  toggle.setAttribute("aria-controls", inner.el.id);
  const setOpen = (open: boolean) => {
    wrap.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    inner.el.hidden = !open;
  };
  setOpen(o.open ?? false);
  toggle.addEventListener("click", () => {
    const next = !wrap.classList.contains("is-open");
    setOpen(next);
    o.onToggle?.(next);
  });
  return { el: wrap, toggle, body: inner, setOpen, isOpen: () => wrap.classList.contains("is-open") };
}
