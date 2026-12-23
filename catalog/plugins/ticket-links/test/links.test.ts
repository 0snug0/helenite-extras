import { describe, expect, it, vi } from 'vitest';
import { findIds } from '../src/find';
import { markLinks, removeLinks, updateLinks, type Draw } from '../src/mark';
import { ticketReader, type Ticket } from '../src/queue';

const ticket = (id: string, status = 'done', title = `About ${id}`): Ticket => ({ id, status, title });
const known = new Set(['GARDEN-1', 'GARDEN-2', 'MY-SITE-3']);
const ids = (text: string) => findIds(text, (id) => known.has(id)).map((f) => f.id);

describe('findIds', () => {
  it('finds several in a line, next to punctuation', () => {
    expect(ids('(GARDEN-1), GARDEN-2: MY-SITE-3. "GARDEN-1"! GARDEN-2\'s')).toEqual(['GARDEN-1', 'GARDEN-2', 'MY-SITE-3', 'GARDEN-1', 'GARDEN-2']);
    expect(ids('GARDEN-1')).toEqual(['GARDEN-1']);
  });

  it('leaves longer words, paths and addresses alone', () => {
    for (const text of ['xGARDEN-1', 'GARDEN-12', 'GARDEN-1x', 'GARDEN-1-b', 'A-GARDEN-1', 'éGARDEN-1', 'GARDEN-1_', 'docs/GARDEN-1', 'GARDEN-1/a', 'GARDEN-1.md', 'file.GARDEN-1', 'a@GARDEN-1', '#GARDEN-1', 'https://x.io/?t:GARDEN-1', 'www.x.io,GARDEN-1'])
      expect(ids(text), text).toEqual([]);
  });

  it('counts only tickets that exist', () => {
    expect(ids('UTF-8 GARDEN-9 GARDEN-1')).toEqual(['GARDEN-1']);
  });
});

const draw: Draw = {
  dot: (parent, dot) => {
    const el = parent.ownerDocument.createElement('span');
    el.className = `hel-status-dot is-${dot.tone}`;
    parent.append(el);
  },
  tooltip: (el, text) => el.setAttribute('aria-label', text),
};
const lookup = (...list: Ticket[]) => new Map(list.map((t) => [t.id, t]));
const note = (html: string) => {
  const el = document.createElement('div');
  el.innerHTML = html;
  return el;
};

describe('markLinks', () => {
  const html = '<p>GARDEN-1 and GARDEN-2, <code>GARDEN-1</code> <a href="#">GARDEN-1</a> <em>GARDEN-9</em></p><pre>GARDEN-2</pre>';
  const tickets = lookup(ticket('GARDEN-1'), ticket('GARDEN-2', 'doing'));

  it('links ids outside code and links, with the dot first and the text unchanged', () => {
    const el = note(html);
    const before = el.textContent;
    markLinks(el, tickets, draw);
    const links = Array.from(el.querySelectorAll<HTMLElement>('a.ticket-link'));
    expect(links.map((a) => a.dataset.ticket)).toEqual(['GARDEN-1', 'GARDEN-2']);
    expect(links[1].firstElementChild?.className).toBe('hel-status-dot is-accent');
    expect(links[1].getAttribute('aria-label')).toBe('About GARDEN-2 · Running');
    expect(el.textContent).toBe(before);
  });

  it('changes nothing the second time', () => {
    const el = note(html);
    markLinks(el, tickets, draw);
    const once = el.innerHTML;
    markLinks(el, tickets, draw);
    updateLinks(el, tickets, draw);
    expect(el.innerHTML).toBe(once);
  });

  it('updates in place, and goes back to text', () => {
    const el = note(html);
    markLinks(el, tickets, draw);
    const link = el.querySelector('a.ticket-link')!;
    updateLinks(el, lookup(ticket('GARDEN-1', 'review', 'New title')), draw);
    expect(el.querySelector('a.ticket-link')).toBe(link);
    expect(link.getAttribute('aria-label')).toBe('New title · Needs you');
    expect(link.querySelectorAll('.hel-status-dot.is-warning')).toHaveLength(1);
    expect(el.querySelectorAll('a.ticket-link')).toHaveLength(1);
    removeLinks(el);
    expect(el.innerHTML).toBe(note(html).innerHTML);
  });
});

describe('ticketReader', () => {
  it('is empty without the queue, and indexes each list once', () => {
    let queue: unknown = null;
    const read = ticketReader(() => queue);
    expect(read().size).toBe(0);
    const all = [ticket('GARDEN-1')];
    queue = { snapshot: { all }, openTicket: vi.fn() };
    const first = read();
    expect(first.has('GARDEN-1')).toBe(true);
    expect(read()).toBe(first);
    queue = null;
    expect(read().size).toBe(0);
  });
});
