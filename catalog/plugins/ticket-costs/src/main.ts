// Ticket costs: what each work queue ticket cost, and what a typical one costs on each model.
import { Plugin, type WorkspaceLeaf } from 'obsidian';
import { CostSource } from './source';
import { isPeriod, type Period } from './summary';
import { TicketCostsView, VIEW_TYPE, type CostsHost } from './view';

export default class TicketCostsPlugin extends Plugin implements CostsHost {
  /** Remembered. */
  period: Period = '7';
  source!: CostSource;

  async onload(): Promise<void> {
    const data = (await this.loadData()) as { period?: unknown } | null;
    if (isPeriod(data?.period)) this.period = data.period;
    this.source = new CostSource(
      (id) => (this.app as any).plugins?.getPlugin?.(id),
      () => this.redraw(),
      () => this.views().length > 0,
    );
    this.register(() => this.source.stop());
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new TicketCostsView(leaf, this));
    this.addCommand({ id: 'open', name: 'Show', icon: 'circle-dollar-sign', callback: () => void this.openView() });
    this.registerEvent((this.app.workspace as any).on('work-queue:changed', () => this.source.schedule()));
    this.registerInterval(window.setInterval(() => this.views().length && this.source.check(), 5000));
  }

  private views(): TicketCostsView[] {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE).flatMap((l) => (l.view instanceof TicketCostsView ? [l.view] : []));
  }

  /** A view opened: the first one starts the reading, once every plugin has had its turn to load. */
  opened(): void {
    this.app.workspace.onLayoutReady(() => {
      this.source.check();
      this.source.schedule();
    });
  }

  private redraw(): void {
    for (const view of this.views()) view.draw();
  }

  async setPeriod(period: Period): Promise<void> {
    this.period = period;
    this.redraw();
    await this.saveData({ period });
  }

  async openView(): Promise<void> {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(VIEW_TYPE)[0];
    const leaf = existing ?? workspace.getLeaf('tab');
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await workspace.revealLeaf(leaf);
  }
}
