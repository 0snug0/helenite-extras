import { renderIcon } from "./icons";
import { make } from "./states";

export interface ChatMessageOptions {
  /** `end` is the reader's own message (right, accent bubble, no name); `start` (default) is anyone else's. */
  side?: "start" | "end";
  /** Who said it, above the bubble on the `start` side. */
  author?: string;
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

/** A conversation drawn as chat: bubbles on two sides, centred system lines, dividers and folds. */
export function chat(parent: HTMLElement): Chat {
  return list(make(parent, "div", ["hel-chat"]));
}

function list(el: HTMLElement): Chat {
  return {
    el,
    message(o = {}) {
      const side = o.side ?? "start";
      const row = make(el, "div", ["hel-chat-message", `is-${side}`]);
      if (o.grouped) row.classList.add("is-grouped");
      if (o.tone === "warning") row.classList.add("is-warning");
      if (side === "start") {
        const avatar = make(row, "span", ["hel-avatar", "is-small", "hel-chat-avatar"]);
        avatar.setAttribute("aria-hidden", "true");
        if (o.icon && !o.grouped) renderIcon(avatar, o.icon);
      }
      const col = make(row, "div", ["hel-chat-column"]);
      const head = make(col, "div", ["hel-chat-head"]);
      if (side === "start" && !o.grouped) {
        if (o.author) make(head, "span", ["hel-chat-author"], o.author);
        if (o.meta) make(head, "span", ["hel-chat-meta"], o.meta);
      }
      const body = make(col, "div", ["hel-chat-bubble"]);
      const foot = make(col, "div", ["hel-chat-foot"]);
      if (side === "end" && o.meta) make(foot, "span", ["hel-chat-meta"], o.meta);
      const actions = make(row, "div", ["hel-chat-actions"]);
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
    fold(o) {
      const wrap = make(el, "div", ["hel-chat-fold"]);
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
    },
  };
}
