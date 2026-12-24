// What was said in a session, in the results: its matching lines, and the whole message in their place once one is clicked.
import { Keymap, setIcon, setTooltip, type PaneType } from 'obsidian';
import { ui } from 'helenite';
import { blocks } from './message';
import type { Part } from './query';
import type { SaidHit } from './search';
import type { Message } from './transcript';

export interface SaidOptions {
  /** How many of its lines to draw. */
  max: number;
  open: boolean;
  onToggle: (open: boolean) => void;
  /** Cuts a text at the matches. */
  mark: (text: string) => Part[];
  openNote: (pane: PaneType | boolean) => void;
  /** Left out when the session cannot be resumed. */
  resume?: () => void;
}

export function drawParts(parent: HTMLElement, parts: Part[]): void {
  for (const part of parts) {
    if (part.hit) parent.createEl('mark', { text: part.text });
    else parent.appendText(part.text);
  }
}

/** Calls `run` for a click, Enter or Space on `el` itself. */
export function onPress(el: HTMLElement, run: (evt: MouseEvent | KeyboardEvent) => void): void {
  el.addEventListener('click', run);
  el.addEventListener('keydown', (evt) => {
    if (evt.target !== el || (evt.key !== 'Enter' && evt.key !== ' ')) return;
    evt.preventDefault();
    run(evt);
  });
}

function drawWho(parent: HTMLElement, who: Message['who']): void {
  const label = who === 'you' ? 'You' : 'Agent';
  const el = parent.createSpan({ cls: 'search-view-who', attr: { role: 'img' } });
  setIcon(el, who === 'you' ? 'user' : 'bot');
  setTooltip(el, label);
}

/** "12 December, 16:42", in the user's own way of writing dates; the year only when it is another one. */
export function when(at: string, now = new Date(), locale?: string): string {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear() === now.getFullYear() ? undefined : 'numeric';
  return date.toLocaleString(locale, { day: 'numeric', month: 'long', year, hour: 'numeric', minute: '2-digit' });
}

export function drawSaid(parent: HTMLElement, { message, lines }: SaidHit, o: SaidOptions): void {
  const el = parent.createDiv();
  const draw = (open: boolean, line = 0) => {
    el.empty();
    if (open) return drawMessage(el, message, o, () => toggle(false, line));
    lines.slice(0, o.max).forEach((hit, i) => {
      const row = el.createDiv({ cls: 'search-view-hit is-said', attr: { role: 'button', tabindex: '0', 'aria-expanded': 'false' } });
      drawWho(row, message.who);
      drawParts(row.createSpan(), hit.parts);
      onPress(row, () => toggle(true, i));
    });
    return undefined;
  };
  /** The keyboard stays where it was: on the message, or back on the line it came from. */
  const toggle = (open: boolean, line: number) => {
    o.onToggle(open);
    draw(open, line);
    const shown = el.children[open ? 0 : line] as HTMLElement | undefined;
    shown?.focus({ preventScroll: true });
    // It fits in the pane, so its icons come into view with it.
    shown?.scrollIntoView({ block: 'nearest' });
  };
  draw(o.open);
}

function drawMessage(parent: HTMLElement, message: Message, o: SaidOptions, fold: () => void): void {
  const el = parent.createDiv({ cls: 'search-view-message', attr: { role: 'group', tabindex: '0' } });
  const text = el.createDiv({ cls: 'search-view-message-text' });
  for (const block of blocks(message.text)) {
    const body = text.createEl(block.kind === 'code' ? 'pre' : 'p', { cls: block.kind === 'heading' ? 'is-heading' : undefined });
    for (const span of block.spans) {
      const inner = span.kind === 'text' ? body
        : span.kind === 'link' ? body.createEl('a', { cls: 'external-link', href: span.href, attr: { target: '_blank', rel: 'noopener' } })
          : body.createEl(span.kind);
      drawParts(inner, o.mark(span.text));
    }
  }
  const foot = el.createDiv({ cls: 'search-view-message-foot' });
  drawWho(foot, message.who);
  foot.createSpan({ cls: 'search-view-message-when', text: when(message.at) });
  ui.button(foot, { variant: 'icon', icon: 'file-text', label: 'Open session note', onClick: (evt) => o.openNote(Keymap.isModEvent(evt)) });
  if (o.resume) ui.button(foot, { variant: 'icon', icon: 'play', label: 'Resume session', onClick: o.resume });

  onPress(el, (evt) => {
    // A link, an icon, or the end of selecting some of the text is not a click on the message.
    if ((evt.target as HTMLElement).closest('a, button, .clickable-icon')) return;
    if (evt.type === 'click' && !el.win.getSelection()?.isCollapsed) return;
    fold();
  });
  // A long message scrolls in its own box: start at the first match.
  const first = text.querySelector<HTMLElement>('mark');
  if (first && text.scrollHeight > text.clientHeight) {
    const down = first.getBoundingClientRect().top - text.getBoundingClientRect().top;
    if (down > text.clientHeight / 2) text.scrollTop = down - text.clientHeight / 3;
  }
}
