// Ticket links: a work queue ticket's id in a note is a link with its status beside it, and an open checklist line has a
// button that makes it a ticket.
import { MarkdownView, Plugin, setTooltip, type TFile } from 'obsidian';
import { ui } from 'helenite';
import { Checklist, type Host } from './checklist';
import { LINK, markLinks, removeLinks, updateLinks, type Draw } from './mark';
import { openTicket, ticketReader, type Lookup } from './queue';
import { askTicket, canAsk } from './ticket';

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
  /** The tickets at the last look: a note drawn before the queue had read one is linked once it is there. */
  private last: Lookup = new Map();
  private readonly checklist = new Checklist(this.host());

  onload(): void {
    this.registerMarkdownPostProcessor((el, ctx) => {
      markLinks(el, this.tickets(), draw);
      const source = ctx.getSectionInfo(el);
      const note = source && this.app.vault.getFileByPath(ctx.sourcePath);
      if (note) this.checklist.drawn(el, note, source);
    });
    const { workspace } = this.app;
    this.registerEvent((workspace as any).on('work-queue:changed', () => this.update()));
    // A plugin turned on or off says nothing; a layout change is when the queue is looked for again.
    this.registerEvent(workspace.on('layout-change', () => this.update()));
    this.registerEvent(workspace.on('window-open', (_, win) => this.listen(win.document)));
    for (const doc of this.documents()) this.listen(doc);
    if (workspace.layoutReady) this.redrawOpenNotes();
    workspace.onLayoutReady(() => this.update());
  }

  onunload(): void {
    this.checklist.stop(this.documents());
    for (const doc of this.documents()) removeLinks(doc);
  }

  private host(): Host {
    const queue = () => this.getPlugin('core-work-queue');
    return {
      ready: () => canAsk(queue()),
      exists: (id) => this.tickets().has(id),
      ask: (prompt) => askTicket(queue(), prompt),
      heading: (note, line) => this.app.metadataCache.getFileCache(note as TFile)?.headings?.filter((h) => h.position.start.line < line).at(-1)?.heading,
      process: async (note, change) => {
        const file = this.app.vault.getFileByPath(note.path);
        if (file) await this.app.vault.process(file, change);
        return !!file;
      },
      button: (parent, busy, onClick) => {
        const label = busy ? 'Making a ticket' : 'Make a ticket';
        const margin = parent.createSpan();
        const button = ui.button(margin, { variant: 'icon', icon: busy ? 'loader-circle' : 'ticket-plus', label, onClick });
        button.setBusy(busy);
        setTooltip(button.el, label);
        return margin;
      },
      say: (message) => void ui.notice(message, { kind: 'error', timeoutMs: 0 }),
    };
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
    const documents = this.documents();
    for (const doc of documents) updateLinks(doc, tickets, draw);
    if (tickets !== this.last && Array.from(tickets.keys()).some((id) => !this.last.has(id))) this.markOpenNotes(tickets);
    this.last = tickets;
    for (const doc of documents) this.checklist.update(doc);
  }

  /** Turned on with notes open: drawn again, so that their checklist lines are known. Each keeps its place. */
  private redrawOpenNotes(): void {
    for (const { view } of this.app.workspace.getLeavesOfType('markdown')) {
      if (!(view instanceof MarkdownView) || view.getMode() !== 'preview') continue;
      const top = view.previewMode.getScroll();
      view.previewMode.rerender(true);
      view.previewMode.applyScroll(top);
    }
  }

  private markOpenNotes(tickets: Lookup): void {
    for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
      const views = (leaf.view as { containerEl?: HTMLElement }).containerEl?.querySelectorAll<HTMLElement>('.markdown-preview-view');
      views?.forEach((el) => markLinks(el, tickets, draw));
    }
  }
}
