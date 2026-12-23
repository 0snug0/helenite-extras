// Turns the ticket ids of a rendered note into links, and keeps them up to date. Only the drawing changes, never the note.
import { findIds } from './find';
import type { Lookup, Ticket } from './queue';
import { dotFor, type Dot } from './status';

export const LINK = 'ticket-link';

/** Text that is left alone: code, links (ours included), controls, drawings, the editor and the note's own header. */
const SKIP = 'a, code, pre, script, style, textarea, button, select, input, svg, mjx-container, .math, .frontmatter, .metadata-container, .inline-title, .cm-content, [contenteditable="true"]';

export interface Draw {
  dot(parent: HTMLElement, dot: Dot): void;
  tooltip(el: HTMLElement, text: string): void;
}

function dress(link: HTMLElement, ticket: Ticket, draw: Draw): void {
  const dot = dotFor(ticket.status);
  const tip = `${ticket.title} · ${dot.label}`;
  const state = `${ticket.status}\n${tip}`;
  if (link.dataset.state === state) return;
  link.dataset.state = state;
  link.querySelector('.hel-status-dot')?.remove();
  draw.dot(link, dot);
  link.prepend(link.lastElementChild!);
  draw.tooltip(link, tip);
}

/** Links every id under `root` that names a ticket. Running it again changes nothing. */
export function markLinks(root: HTMLElement, tickets: Lookup, draw: Draw): void {
  if (!tickets.size) return;
  const doc = root.ownerDocument;
  const walker = doc.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */);
  const texts: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node as Text;
    if (text.data.includes('-') && !text.parentElement?.closest(SKIP)) texts.push(text);
  }
  for (const text of texts) {
    const found = findIds(text.data, (id) => tickets.has(id));
    // From the end, so that the earlier positions still hold.
    for (const { start, end, id } of found.reverse()) {
      const id_ = text.splitText(start);
      id_.splitText(end - start);
      const link = doc.createElement('a');
      link.className = LINK;
      link.dataset.ticket = id;
      link.tabIndex = 0;
      link.setAttribute('role', 'link');
      id_.replaceWith(link);
      link.append(id_);
      dress(link, tickets.get(id)!, draw);
    }
  }
}

/** Plain text again. */
function unlink(link: Element): void {
  const parent = link.parentNode!;
  link.replaceWith(link.ownerDocument.createTextNode(link.textContent ?? ''));
  parent.normalize();
}

/** Brings the links under `root` up to date in place; one whose ticket is gone goes back to text. */
export function updateLinks(root: ParentNode, tickets: Lookup, draw: Draw): void {
  for (const link of Array.from(root.querySelectorAll<HTMLElement>(`a.${LINK}`))) {
    const ticket = tickets.get(link.dataset.ticket ?? '');
    if (ticket) dress(link, ticket, draw);
    else unlink(link);
  }
}

export function removeLinks(root: ParentNode): void {
  for (const link of Array.from(root.querySelectorAll(`a.${LINK}`))) unlink(link);
}
