// Project map: a project's tickets, agent sessions and notes as dots, joined by what made what.
import { Plugin, TFile, debounce, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { buildGraph, type Dot, type Graph } from './graph';
import type { Places, Point } from './layout';
import { readNotes } from './notes';
import { openTicket, readQueue } from './queue';
import { Running, type AgentSource, type AgentStatus } from './running';
import { ProjectMapView, VIEW_TYPE, type MapHost } from './view';

/** Where the places are kept on this computer, so the map looks the same tomorrow. */
const STORE = 'project-map-places';
type Stored = Partial<Record<'this' | 'all', Record<string, Point>>>;

export default class ProjectMapPlugin extends Plugin implements MapHost {
  private stored = new Map<boolean, Places>();
  private running!: Running;
  private drawn = '';

  async onload(): Promise<void> {
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new ProjectMapView(leaf, this));
    this.addCommand({ id: 'open', name: 'Show', icon: 'waypoints', callback: () => void this.openView() });
    this.addCommand({ id: 'open-right', name: 'Show in right sidebar', icon: 'waypoints', callback: () => void this.openView(true) });
    this.running = new Running((window as unknown as { helenite?: { agent?: AgentSource } }).helenite?.agent, () => this.views().forEach((v) => v.draw()));
    this.register(this.running.follow());

    const { workspace, metadataCache, vault } = this.app;
    const later = debounce(() => this.refresh(), 500, false);
    this.register(() => later.cancel());
    this.registerEvent((workspace as any).on('work-queue:changed', later));
    this.registerEvent(metadataCache.on('changed', later));
    this.registerEvent(metadataCache.on('resolved', later));
    this.registerEvent(vault.on('rename', later));
    this.registerEvent(vault.on('delete', later));
    // The queue turned on or off says nothing, and midnight moves today.
    this.registerInterval(window.setInterval(() => this.refresh(), 10_000));
    workspace.onLayoutReady(() => this.refresh());
  }

  private views(): ProjectMapView[] {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE).flatMap((l) => (l.view instanceof ProjectMapView ? [l.view] : []));
  }

  private getPlugin = (id: string): unknown => (this.app as any).plugins?.getPlugin?.(id);

  /** Draws the open maps again when what they show has changed. */
  private refresh(): void {
    const views = this.views();
    if (!views.length) return;
    const all = views.some((v) => v.getState().scope === 'all');
    const { dots, links } = this.graph(all);
    const now = JSON.stringify([all, this.hasOthers(), new Date().toDateString(), dots.map((d) => [d.key, d.title, d.at, d.big, d.ticket?.status]), links]);
    if (now === this.drawn) return;
    this.drawn = now;
    for (const v of views) void v.refresh();
  }

  graph(all: boolean): Graph {
    return buildGraph({ ...readQueue(this.getPlugin), all, notes: readNotes(this.app), resolved: this.app.metadataCache.resolvedLinks });
  }

  hasOthers(): boolean {
    const { tickets, here } = readQueue(this.getPlugin);
    return here !== null && tickets.some((t) => t.vault !== here);
  }

  projectName(): string {
    return this.app.vault.getName();
  }

  live(d: Dot): AgentStatus | undefined {
    return this.running.status(d.ids);
  }

  places(all: boolean): Places {
    let places = this.stored.get(all);
    if (!places) {
      const kept = (this.app.loadLocalStorage(STORE) as Stored | null)?.[all ? 'all' : 'this'];
      places = new Map(Object.entries(kept ?? {}).filter(([, p]) => Array.isArray(p) && p.every(Number.isFinite)));
      this.stored.set(all, places);
    }
    return places;
  }

  keep(all: boolean, places: Places): void {
    const before = this.places(all);
    // A dot that is gone may be back: the queue turned off, or notes not read yet. Its place is kept, up to a point.
    const merged: Places = before.size > 2 * places.size + 500 ? places : new Map([...before, ...places]);
    this.stored.set(all, merged);
    const out: Stored = { this: Object.fromEntries(this.places(false)), all: Object.fromEntries(this.places(true)) };
    try {
      this.app.saveLocalStorage(STORE, out);
    } catch {
      /* full: the map is laid out again next time */
    }
  }

  async open(d: Dot): Promise<void> {
    if (d.ticket) {
      if (!(await openTicket(this.getPlugin, d.ticket.id))) ui.notice(`Could not open ${d.ticket.id} in the work queue.`, { kind: 'error' });
      return;
    }
    const file = this.app.vault.getAbstractFileByPath(d.path ?? '');
    if (file instanceof TFile) await this.app.workspace.getLeaf('tab').openFile(file);
    else ui.notice(`${d.title} is gone.`, { kind: 'error' });
  }

  async openView(right = false): Promise<void> {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(VIEW_TYPE).find((l) => !right || l.getRoot() === workspace.rightSplit);
    const leaf = existing ?? (right ? workspace.getRightLeaf(false) : workspace.getLeaf('tab'));
    if (!leaf) return;
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await workspace.revealLeaf(leaf);
  }
}
