// The "Ticket costs" view. Tickets and Models are view state, so the tab's Back and Forward walk them.
import { ItemView, setTooltip, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import type { TicketCost } from './costs';
import type { CostSource } from './source';
import { byModel, costDetail, inPeriod, money, PERIODS, ranOn, totals, unknownNote, type ModelRow, type Period } from './summary';

export const VIEW_TYPE = 'ticket-costs';
type Page = 'tickets' | 'models';

export interface CostsHost {
  readonly period: Period;
  readonly source: CostSource;
  opened(): void;
  setPeriod(period: Period): Promise<void>;
}

export class TicketCostsView extends ItemView {
  private page: Page = 'tickets';
  private topEl: HTMLElement | null = null;
  private bodyEl: HTMLElement | null = null;
  /** What the body shows now, and how far each of the two pages was scrolled. */
  private drawn: { page: Page; period: Period } | null = null;
  private scrolls: Record<Page, number> = { tickets: 0, models: 0 };

  constructor(leaf: WorkspaceLeaf, private host: CostsHost) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE;
  }
  getDisplayText(): string {
    return 'Ticket costs';
  }
  getIcon(): string {
    return 'circle-dollar-sign';
  }

  getState(): Record<string, unknown> {
    return { page: this.page };
  }

  async setState(state: any, result: ViewStateResult): Promise<void> {
    this.page = state?.page === 'models' ? 'models' : 'tickets';
    this.draw();
    result.history = true;
    await super.setState(state, result);
  }

  async onOpen(): Promise<void> {
    this.drawn = null;
    this.contentEl.empty();
    this.contentEl.addClass('ticket-costs-view');
    this.topEl = this.contentEl.createDiv({ cls: 'ticket-costs-top' });
    this.bodyEl = this.contentEl.createDiv({ cls: 'ticket-costs-body' });
    this.draw();
    this.host.opened();
  }

  async onClose(): Promise<void> {
    this.topEl = this.bodyEl = null;
  }

  draw(): void {
    const { topEl: top, bodyEl: body } = this;
    if (!top || !body) return;
    const { period } = this.host;
    if (this.drawn) this.scrolls[this.drawn.page] = body.scrollTop;
    if (this.drawn && this.drawn.period !== period) this.scrolls = { tickets: 0, models: 0 };
    if (this.drawn?.page !== this.page || this.drawn.period !== period) this.drawTop(top);
    this.drawn = { page: this.page, period };
    body.empty();
    this.drawBody(body);
    body.scrollTop = this.scrolls[this.page];
  }

  private drawTop(top: HTMLElement): void {
    top.empty();
    const bar = ui.toolbar(top, { label: 'Ticket costs' });
    ui.segmented<Page>(bar, {
      ariaLabel: 'Group by',
      value: this.page,
      options: [{ value: 'tickets', text: 'Tickets' }, { value: 'models', text: 'Models' }],
      onChange: (page) => {
        if (page !== this.page) void this.leaf.setViewState({ type: VIEW_TYPE, state: { page } });
      },
    });
    ui.dropdown<Period>(bar, {
      label: 'Period',
      compact: true,
      value: this.host.period,
      options: PERIODS.map((p) => ({ ...p })),
      onChange: (period) => void this.host.setPeriod(period),
    });
  }

  private drawBody(body: HTMLElement): void {
    const { status } = this.host.source;
    if (status.kind === 'loading') return void ui.loadingState(body);
    if (status.kind === 'error') return void ui.errorState(body, status.text, () => this.host.source.retry());
    if (status.kind === 'missing') {
      const names = status.plugins.join(' and ');
      return void ui.emptyState(body, `Ticket costs needs the ${names} plugin${status.plugins.length > 1 ? 's' : ''}. Turn ${status.plugins.length > 1 ? 'them' : 'it'} on in Settings.`);
    }
    const costs = inPeriod(this.host.source.costs, this.host.period, Date.now());
    const sum = totals(costs);
    if (sum.total === null) return void ui.emptyState(body, 'No ticket has a cost in this period.');
    const left = unknownNote(sum);
    ui.statTiles(body, [
      { value: money(sum.total, true), label: 'Total', title: [money(sum.total), left].filter(Boolean).join('\n') },
      { value: sum.tickets.toLocaleString('en-US'), label: 'Tickets', title: left || undefined },
      { value: money(sum.typical, true), label: 'Typical ticket', title: 'The middle ticket: half cost more, half cost less.' },
    ]);
    if (this.page === 'models') this.drawModels(body, byModel(costs));
    else this.drawTickets(body, costs);
    body.createDiv({ cls: 'ticket-costs-foot' }, (el) => void ui.statusText(el, 'At API list prices, not what your plan charges.'));
  }

  private drawTickets(body: HTMLElement, costs: TicketCost[]): void {
    const most = costs[0]?.costUsd || 1;
    ui.table<TicketCost>(body, {
      rows: costs,
      columns: [
        {
          key: 'ticket',
          title: 'Ticket',
          truncate: true,
          cell: (c, td) => {
            td.createDiv({ cls: 'ticket-costs-title', text: c.title });
            if (c.costUsd !== null) ui.meter(td, { layout: 'bar', tone: 'accent', label: c.title, value: (c.costUsd / most) * 100, text: money(c.costUsd) });
            ui.statusText(td, [c.id, ranOn(c)].filter(Boolean).join(' · '));
            setTooltip(td, c.title);
            this.keyboard(td.parentElement!, c);
          },
        },
        {
          key: 'cost',
          title: 'Cost',
          fit: true,
          align: 'end',
          cell: (c, td) => {
            setTooltip(td, costDetail(c));
            return money(c.costUsd);
          },
        },
      ],
      onRowClick: (c) => void this.openTicket(c.id),
    });
  }

  private keyboard(row: HTMLElement, c: TicketCost): void {
    row.addClass('ticket-costs-row');
    row.tabIndex = 0;
    row.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.target !== row) return;
      e.preventDefault();
      void this.openTicket(c.id);
    });
  }

  private drawModels(body: HTMLElement, rows: ModelRow[]): void {
    const figure = (key: 'typical' | 'total', title: string) => ({ key, title, fit: true, align: 'end' as const, cell: (r: ModelRow) => money(r[key]) });
    ui.table<ModelRow>(body, {
      rows,
      columns: [
        {
          key: 'model',
          title: 'Model',
          truncate: true,
          cell: (r, td) => {
            setTooltip(td, r.models.join('\n'));
            return r.name;
          },
        },
        { key: 'tickets', title: 'Tickets', fit: true, align: 'end', cell: (r) => r.tickets.toLocaleString('en-US') },
        figure('typical', 'Typical'),
        figure('total', 'Total'),
      ],
    });
  }

  private async openTicket(id: string): Promise<void> {
    if (!(await this.host.source.openTicket(id))) ui.notice(`Could not open ${id} in the work queue.`, { kind: 'error' });
  }
}
