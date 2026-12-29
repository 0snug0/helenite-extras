import { describe, expect, it } from 'vitest';
import { readQueue } from '../src/queue';
import { openTickets, ticketsPage, type QueueTicket } from '../src/tickets';
import { treePage, type Node, type TreeHost } from '../src/tree';

const file = (path: string): Node => {
  const name = path.split('/').pop()!;
  const at = name.lastIndexOf('.');
  return { path, name, basename: name.slice(0, at), extension: name.slice(at + 1) };
};
const folder = (path: string, ...children: Node[]): Node => ({ path, name: path.split('/').pop()!, children });
const host = (over: Partial<TreeHost> = {}): TreeHost => ({ exists: () => false, frontmatter: () => undefined, showQuestions: false, ...over });

describe('a folder space', () => {
  const trip = folder('Trip', file('Trip/Plan 10.md'), file('Trip/Plan 2.md'), file('Trip/map.pdf'), folder('Trip/Days', file('Trip/Days/One.md')), folder('Trip/.git', file('Trip/.git/x.md')), file('Trip/.hidden.md'));

  it('lists folders first, then files by name, and nothing hidden', () => {
    const page = treePage(trip, new Set(), host());
    expect(page.items.map((i) => i.title)).toEqual(['Days', 'map.pdf', 'Plan 2', 'Plan 10']);
    expect(page.items[1]!.tag).toBe('pdf');
  });

  it('shows what is in an open folder, one step in', () => {
    const items = treePage(trip, new Set(['Trip/Days']), host()).items;
    expect(items[0]).toMatchObject({ icon: 'folder-open', open: true, depth: 0 });
    expect(items[1]).toMatchObject({ key: 'Trip/Days/One.md', depth: 1 });
  });

  it('hides question files as the Files pane does, and calls a chat by its title', () => {
    const chats = folder('Chats', file('Chats/a.md'), folder('Chats/a', file('Chats/a/a-1.md')), file('Chats/ask.md'));
    const h = host({ exists: (p) => p === 'Chats/a.md', frontmatter: (p) => (p === 'Chats/a.md' ? { title: 'My chat' } : p === 'Chats/ask.md' ? { helenite: 'ask' } : undefined) });
    expect(treePage(chats, new Set(), h).items.map((i) => i.title)).toEqual(['My chat']);
    expect(treePage(chats, new Set(), { ...h, showQuestions: true }).items).toHaveLength(3);
  });
});

describe('a tickets space', () => {
  const t = (id: string, status: string, over: Partial<QueueTicket> = {}): QueueTicket => ({ id, title: id, status, vault: 'here', priority: 3, order: 0, ...over });

  it('lists this project’s open tickets, those that need the user first', () => {
    const all = [t('N-1', 'backlog'), t('N-2', 'ready', { priority: 1 }), t('N-10', 'eng-ready'), t('N-3', 'doing'), t('N-4', 'review'), t('N-5', 'done'), t('N-6', 'dropped'), t('N-7', 'review', { archived: true }), t('O-1', 'review', { vault: 'other' })];
    expect(openTickets(all, 'here').map((x) => x.id)).toEqual(['N-4', 'N-3', 'N-2', 'N-10', 'N-1']);
    expect(ticketsPage({ tickets: all, here: 'here' }).items[0]).toMatchObject({ sub: 'N-4 · Needs you', iconTone: 'warning' });
  });

  it('says so when the queue is off or not as expected', () => {
    for (const plugin of [undefined, null, {}, { snapshot: {} }]) expect(readQueue(() => plugin)).toBeNull();
    expect(ticketsPage(null)).toMatchObject({ items: [], empty: expect.stringContaining('Work queue') });
    expect(readQueue(() => ({ snapshot: { tickets: [] }, vaultId: () => { throw new Error('x'); } }))).toEqual({ tickets: [], here: null });
  });
});
