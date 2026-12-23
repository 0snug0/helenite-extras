// Next steps: what finished work queue tickets left for you to do, ticked off as you go.
import { Plugin, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { readData, setTick, type Data } from './data';
import { openTicket, readTickets } from './queue';
import { split, stepsOf, type Step } from './steps';
import { NextStepsView, VIEW_TYPE, type Lists, type StepsHost } from './view';

export default class NextStepsPlugin extends Plugin implements StepsHost {
  private data: Data = readData(null, Date.now());
  private badge: { set(n: number): void } | null = null;
  private drawn = '';

  async onload(): Promise<void> {
    await this.load_();
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new NextStepsView(leaf, this));
    const ribbon = this.addRibbonIcon('list-checks', 'Next steps', () => void this.openView());
    this.badge = ui.countBadge(ribbon, 0, { overlay: true, max: 99, label: 'steps to do' });
    this.addCommand({ id: 'open', name: 'Show', icon: 'list-checks', callback: () => void this.openView() });
    this.addCommand({ id: 'open-right', name: 'Show in right sidebar', icon: 'list-checks', callback: () => void this.openView(true) });
    this.registerEvent((this.app.workspace as any).on('work-queue:changed', () => this.refresh()));
    // The queue turned on or off says nothing, and midnight renames the days.
    this.registerInterval(window.setInterval(() => this.refresh(), 5000));
    this.app.workspace.onLayoutReady(() => this.refresh());
  }

  private async load_(): Promise<void> {
    const saved = (await this.loadData()) as { since?: unknown } | null;
    this.data = readData(saved, Date.now());
    if (typeof saved?.since !== 'number') await this.saveData(this.data);
  }

  async onExternalSettingsChange(): Promise<void> {
    await this.load_();
    this.refresh();
  }

  lists(): Lists | null {
    const tickets = readTickets((id) => this.plugin(id));
    return tickets && split(stepsOf(tickets, this.data.since), new Set(this.data.ticked));
  }

  private plugin(id: string): unknown {
    return (this.app as any).plugins?.getPlugin?.(id);
  }

  /** Redraws when what shows has changed. */
  refresh(): void {
    const lists = this.lists();
    const now = JSON.stringify([lists, new Date().toDateString()]);
    if (now === this.drawn) return;
    this.drawn = now;
    this.badge?.set(lists?.todo.length ?? 0);
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof NextStepsView) leaf.view.draw();
  }

  async tick(step: Step, on: boolean): Promise<void> {
    this.data = setTick(this.data, step.key, on);
    this.refresh();
    try {
      await this.saveData(this.data);
    } catch (e) {
      ui.notice(`Could not save the tick: ${e instanceof Error ? e.message : String(e)}`, { kind: 'error' });
    }
  }

  async openTicket(id: string): Promise<void> {
    if (!(await openTicket((p) => this.plugin(p), id))) ui.notice(`Could not open ${id} in the work queue.`, { kind: 'error' });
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
