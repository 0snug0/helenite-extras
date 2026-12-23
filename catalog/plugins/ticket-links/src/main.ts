// Ticket links: a work queue ticket's id in a note is a link with its status beside it.
import { Plugin, setTooltip } from 'obsidian';
import { ui } from 'helenite';
import { LINK, markLinks, removeLinks, updateLinks, type Draw } from './mark';
import { openTicket, ticketReader, type Lookup } from './queue';

const draw: Draw = {
  dot(parent, { tone, label, pulse }) {
    const dot = ui.statusDot(parent, tone, label, { pulse });
    // The link's own tooltip says the status; a second one on the dot would cover it.
    dot.removeAttribute('aria-label');
    dot.removeAttribute('title');
    dot.setAttribute('aria-hidden', 'true');
  },
  tooltip: (el, text) => setTooltip(el, text),
};

export default class TicketLinksPlugin extends Plugin {
  private readonly getPlugin = (id: string): unknown => (this.app as any).plugins?.getPlugin?.(id);
  private readonly tickets = ticketReader(this.getPlugin);
  /** Whether there were tickets at the last look: notes drawn before the queue had read them are linked then. */
  private had = false;

  onload(): void {
    this.registerMarkdownPostProcessor((el) => markLinks(el, this.tickets(), draw));
    const { workspace } = this.app;
    this.registerEvent((workspace as any).on('work-queue:changed', () => this.update()));
    // A plugin turned on or off says nothing; a layout change is when the queue is looked for again.
    this.registerEvent(workspace.on('layout-change', () => this.update()));
    this.registerEvent(workspace.on('window-open', (_, win) => this.listen(win.document)));
    for (const doc of this.documents()) this.listen(doc);
    workspace.onLayoutReady(() => this.update());
  }

  onunload(): void {
    for (const doc of this.documents()) removeLinks(doc);
  }

  private documents(): Set<Document> {
    const docs = new Set([document]);
    this.app.workspace.iterateAllLeaves((leaf) => {
      const doc = (leaf.view as { containerEl?: HTMLElement }).containerEl?.ownerDocument;
      if (doc) docs.add(doc);
    });
    return docs;
  }

  /** One listener for every link, so there is none to remove when a note closes. */
  private listen(doc: Document): void {
    this.registerDomEvent(doc, 'click', (e) => this.follow(e), { capture: true });
    this.registerDomEvent(doc, 'keydown', (e) => e.key === 'Enter' && this.follow(e), { capture: true });
  }

  private follow(e: Event): void {
    const link = (e.target as Element | null)?.closest?.<HTMLElement>(`a.${LINK}`);
    const id = link?.dataset.ticket;
    if (!id) return;
    e.preventDefault();
    e.stopPropagation();
    if (!this.tickets().size) return this.update();
    void openTicket(this.getPlugin, id).then((opened) => {
      if (!opened) ui.notice(`Could not open ${id} in the work queue.`, { kind: 'error' });
    });
  }

  private update(): void {
    const tickets: Lookup = this.tickets();
    for (const doc of this.documents()) updateLinks(doc, tickets, draw);
    if (tickets.size && !this.had) this.markOpenNotes(tickets);
    this.had = tickets.size > 0;
  }

  private markOpenNotes(tickets: Lookup): void {
    for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
      const views = (leaf.view as { containerEl?: HTMLElement }).containerEl?.querySelectorAll<HTMLElement>('.markdown-preview-view');
      views?.forEach((el) => markLinks(el, tickets, draw));
    }
  }
}
