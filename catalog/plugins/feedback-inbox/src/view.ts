// The "Feedback" view. Which list shows and which report is open are view state, so the tab's Back and Forward walk them.
import { Component, ItemView, MarkdownRenderer, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { age, details, type Report, type State } from './report';

export const VIEW_TYPE = 'feedback-inbox';
const STATES: State[] = ['new', 'ticketed', 'dismissed'];
const EMPTY: Record<State, string> = {
  new: 'No new reports. Agents file them here when a Helenite tool fails.',
  ticketed: 'No ticketed reports.',
  dismissed: 'No dismissed reports.',
};

export interface FeedbackHost {
  reports: Report[];
  names: Map<string, string>;
  loaded: boolean;
  error: string;
  readonly filing: ReadonlySet<string>;
  reload(): Promise<void>;
  makeTicket(r: Report): Promise<void>;
  dismiss(r: Report): Promise<void>;
  openTicket(id: string): Promise<boolean>;
  openSession(id: string): Promise<void>;
}

export class FeedbackView extends ItemView {
  private tab: State = 'new';
  private report = '';
  private md: ReturnType<typeof ui.masterDetail> | null = null;
  private rendered: Component | null = null;
  private drawn = '';

  constructor(leaf: WorkspaceLeaf, private host: FeedbackHost) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE;
  }
  getDisplayText(): string {
    return 'Feedback';
  }
  getIcon(): string {
    return 'message-square-warning';
  }

  getState(): Record<string, unknown> {
    return { tab: this.tab, report: this.report };
  }

  async setState(state: any, result: ViewStateResult): Promise<void> {
    this.tab = STATES.includes(state?.tab) ? state.tab : 'new';
    this.report = typeof state?.report === 'string' ? state.report : '';
    this.draw();
    result.history = true;
    await super.setState(state, result);
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('feedback-inbox-view');
    this.md = ui.masterDetail(this.contentEl, { masterWidth: 340, onBack: () => {} });
    // The tab's own Back returns to the list.
    this.md.back.el.remove();
    this.draw();
    await this.host.reload();
  }

  async onClose(): Promise<void> {
    this.md?.stop();
    this.md = null;
    this.drawn = '';
    if (this.rendered) this.removeChild(this.rendered);
    this.rendered = null;
  }

  private go(tab: State, report = ''): void {
    if (tab === this.tab && report === this.report) return;
    void this.leaf.setViewState({ type: VIEW_TYPE, state: { tab, report } });
  }

  /** Redraws the list and the open report, keeping each pane's scroll. */
  draw(): void {
    const md = this.md;
    if (!md) return;
    const open = this.host.reports.find((r) => r.id === this.report);
    const same = this.drawn === `${this.tab}/${this.report}`;
    const tops = [md.master.scrollTop, md.detail.scrollTop];
    const listTab = this.drawn.split('/')[0];
    this.drawn = `${this.tab}/${this.report}`;
    this.drawList(md.masterHeader, md.master);
    this.drawReport(md.detailHeader, md.detail, open);
    md.setOpen(!!this.report);
    if (listTab === this.tab) md.master.scrollTop = tops[0]!;
    md.detail.scrollTop = same ? tops[1]! : 0;
  }

  private drawList(header: HTMLElement, list: HTMLElement): void {
    header.empty();
    list.empty();
    const fresh = this.host.reports.filter((r) => r.state === 'new').length;
    ui.segmented<State>(header, {
      ariaLabel: 'Show',
      value: this.tab,
      options: [{ value: 'new', text: fresh ? `New ${fresh}` : 'New' }, { value: 'ticketed', text: 'Ticketed' }, { value: 'dismissed', text: 'Dismissed' }],
      onChange: (tab) => this.go(tab),
    });
    if (!this.host.loaded) return void ui.loadingState(list);
    if (this.host.error) return void ui.errorState(list, this.host.error, () => void this.host.reload());
    const reports = this.host.reports.filter((r) => r.state === this.tab);
    if (!reports.length) return void ui.emptyState(list, EMPTY[this.tab]);
    const rows = list.createDiv({ cls: 'feedback-inbox-rows' });
    for (const r of reports) this.drawRow(rows, r);
  }

  private drawRow(parent: HTMLElement, r: Report): void {
    const filing = this.host.filing.has(r.id);
    const row = ui.listRow(parent, {
      title: r.title,
      ...icon(r, filing),
      meta: age(r.created, Date.now()),
      sub: filing ? 'Filing a ticket…' : r.problem ? 'Unreadable report' : details(r, this.host.names),
      active: r.id === this.report,
      actions: r.state === 'new' && !filing && !r.problem
        ? [
            { icon: 'ticket-plus', label: 'Make a ticket', onClick: () => void this.host.makeTicket(r) },
            { icon: 'x', label: 'Dismiss', onClick: () => void this.host.dismiss(r) },
          ]
        : [],
      onClick: () => void this.openRow(r),
    });
    row.title = r.title;
  }

  /** A ticketed row opens its ticket; the report itself when the ticket cannot be shown. */
  private async openRow(r: Report): Promise<void> {
    if (r.state === 'ticketed' && r.ticket && (await this.host.openTicket(r.ticket))) return;
    this.go(this.tab, r.id);
  }

  private drawReport(header: HTMLElement, body: HTMLElement, r: Report | undefined): void {
    header.empty();
    body.empty();
    if (this.rendered) this.removeChild(this.rendered);
    this.rendered = null;
    if (!r) {
      if (this.host.loaded) ui.emptyState(body, this.report ? 'This report is no longer there.' : 'Choose a report to read it.');
      return;
    }
    const filing = this.host.filing.has(r.id);
    const text = filing ? 'Filing a ticket…' : details(r, this.host.names);
    header.createSpan({ cls: 'feedback-inbox-meta', text, attr: { title: text } });
    const action = (glyph: string, label: string, onClick: () => void) => ui.button(header, { variant: 'icon', icon: glyph, label, onClick });
    if (r.session) action('message-square', 'Open the session that reported it', () => void this.host.openSession(r.session));
    if (r.state === 'ticketed' && r.ticket) action('arrow-up-right', `Open ${r.ticket}`, () => void this.openTicket(r.ticket));
    if (r.state === 'new' && !filing && !r.problem) {
      action('x', 'Dismiss', () => void this.host.dismiss(r));
      action('ticket-plus', 'Make a ticket', () => void this.host.makeTicket(r));
    }
    const content = body.createDiv({ cls: 'feedback-inbox-report markdown-rendered' });
    if (r.problem) ui.callout(content, { tone: 'warning', text: r.problem });
    this.rendered = this.addChild(new Component());
    void MarkdownRenderer.render(this.app, r.body, content.createDiv(), r.path, this.rendered);
  }

  private async openTicket(id: string): Promise<void> {
    if (!(await this.host.openTicket(id))) ui.notice(`Could not find ${id} in the work queue.`, { kind: 'error' });
  }
}

/** Severity is the bug's colour; a request is a bulb. */
function icon(r: Report, filing: boolean): { icon: string; iconTone?: 'accent' | 'danger' | 'warning'; spin?: boolean } {
  if (filing) return { icon: 'loader-circle', spin: true };
  if (r.problem) return { icon: 'file-warning', iconTone: 'warning' };
  if (r.kind === 'feature') return { icon: 'lightbulb', iconTone: 'accent' };
  if (r.kind !== 'bug') return { icon: 'file-text' };
  return { icon: 'bug', iconTone: r.severity === 'high' ? 'danger' : r.severity === 'medium' ? 'warning' : undefined };
}
