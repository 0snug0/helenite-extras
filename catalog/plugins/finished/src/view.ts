// The "Finished" view. The month, the picked day and the project filter are view state, so Back and Forward walk them.
import { ItemView, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { countOf, dayKey, finishedByDay, type ProjectGroup, type QueueTicket } from './days';

export const VIEW_TYPE = 'finished';

export interface State {
  /** "YYYY-MM". Default: this month. */
  month?: string;
  /** "YYYY-MM-DD". Default: today, or the month's last day with something finished. */
  day?: string;
  /** Default: all projects. */
  scope?: 'this';
}

export interface FinishedHost {
  /** Null when the work queue is off. */
  queue(): { tickets: readonly QueueTicket[]; here: string | null } | null;
  projectName(id: string): string;
  hereName(): string;
  canAddToDaily(): boolean;
  addToDaily(day: string, groups: ProjectGroup[]): Promise<void>;
  openTicket(id: string): Promise<void>;
}

const readState = (s: any): State => ({
  ...(typeof s?.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s.month) ? { month: s.month } : {}),
  ...(typeof s?.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(s.day) ? { day: s.day } : {}),
  ...(s?.scope === 'this' ? { scope: 'this' as const } : {}),
});

const dateOf = (key: string): Date => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y!, m! - 1, d ?? 1);
};

export class FinishedView extends ItemView {
  private state: State = {};
  private parts: { top: HTMLElement; cols: HTMLElement; month: HTMLElement; list: HTMLElement } | null = null;
  private listed = '';

  constructor(leaf: WorkspaceLeaf, private host: FinishedHost) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE;
  }
  getDisplayText(): string {
    return 'Finished';
  }
  getIcon(): string {
    return 'calendar-check';
  }

  getState(): Record<string, unknown> {
    return { ...this.state };
  }

  async setState(state: any, result: ViewStateResult): Promise<void> {
    this.state = readState(state);
    this.draw();
    result.history = true;
    await super.setState(state, result);
  }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.addClass('finished-view');
    const top = this.contentEl.createDiv({ cls: 'finished-top' });
    const cols = this.contentEl.createDiv({ cls: 'finished-cols' });
    this.parts = { top, cols, month: cols.createDiv({ cls: 'finished-month' }), list: cols.createDiv({ cls: 'finished-list' }) };
    this.listed = '';
    this.draw();
  }

  async onClose(): Promise<void> {
    this.parts = null;
  }

  private go(state: State): void {
    void this.leaf.setViewState({ type: VIEW_TYPE, state: { ...state } });
  }

  draw(): void {
    const parts = this.parts;
    if (!parts) return;
    const { top, cols, month: grid, list } = parts;
    const queue = this.host.queue();
    const today = dayKey(new Date());
    const month = this.state.month ?? today.slice(0, 7);
    const here = queue?.here ?? null;
    const only = this.state.scope === 'this' && here ? here : undefined;
    const days = finishedByDay(queue?.tickets ?? [], only);
    const inMonth = [...days.keys()].filter((d) => d.startsWith(month)).sort();
    const day = this.state.day?.startsWith(month) ? this.state.day : today.startsWith(month) ? today : inMonth[inMonth.length - 1];

    // What the keyboard was on, to put it back on the same control.
    const active = this.contentEl.ownerDocument.activeElement as HTMLElement | null;
    const focus = active && this.contentEl.contains(active) ? focusKey(active) : null;
    const scroll = { cols: cols.scrollTop, list: list.scrollTop };
    top.empty();
    grid.empty();
    list.empty();
    cols.toggleClass('is-off', !queue);
    if (!queue) {
      ui.emptyState(list, 'Finished needs the Work queue plugin. Turn it on in Settings.');
      return;
    }

    this.drawTop(top, month, here);
    ui.monthGrid(grid, {
      month: dateOf(month),
      picked: day,
      oneLine: true,
      max: 1,
      events: (d) => {
        const n = countOf(days.get(d));
        if (!n) return [];
        return [{ title: String(n), tooltip: `${n} finished`, onClick: () => this.go({ ...this.state, month, day: d }) }];
      },
    });
    markPicked(grid, day);
    if (day) this.drawDay(list, day, days.get(day) ?? []);

    // Another day's list starts at its top; a redraw of the same one stays where it was.
    const listed = `${day} ${only ?? ''}`;
    list.scrollTop = listed === this.listed ? scroll.list : 0;
    cols.scrollTop = scroll.cols;
    this.listed = listed;
    if (focus) Array.from(this.contentEl.querySelectorAll<HTMLElement>(FOCUSABLE)).find((el) => focusKey(el) === focus)?.focus({ preventScroll: true });
  }

  private drawTop(top: HTMLElement, month: string, here: string | null): void {
    // No control while every finished ticket is this project's.
    const others = here && this.host.queue()!.tickets.some((t) => t.status === 'done' && t.vault !== here);
    if (here && (others || this.state.scope === 'this')) {
      ui.projectFilter(top, {
        project: this.host.hereName(),
        value: this.state.scope ?? 'all',
        onChange: (v) => this.go({ ...this.state, scope: v === 'this' ? 'this' : undefined }),
      });
    }
    const nav = top.createDiv({ cls: 'finished-nav' });
    const first = dateOf(month);
    const step = (n: number): void => {
      const to = dayKey(new Date(first.getFullYear(), first.getMonth() + n, 1)).slice(0, 7);
      this.go({ month: to, scope: this.state.scope });
    };
    ui.button(nav, { variant: 'icon', icon: 'chevron-left', label: 'Previous month', onClick: () => step(-1) });
    nav.createEl('b', { cls: 'finished-month-name', text: first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) });
    ui.button(nav, { variant: 'icon', icon: 'chevron-right', label: 'Next month', onClick: () => step(1) });
  }

  private drawDay(list: HTMLElement, day: string, groups: ProjectGroup[]): void {
    const count = countOf(groups);
    const title = dateOf(day).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long' });
    const head = ui.sectionHeading(list, { title, extra: count ? `${count} finished` : undefined });
    if (count && this.host.canAddToDaily()) {
      ui.button(head.actions, { variant: 'icon', icon: 'calendar-plus', label: 'Add to the daily note', onClick: () => void this.host.addToDaily(day, groups) });
    }
    if (!count) return void ui.emptyState(list, 'Nothing was finished on this day.');
    for (const group of groups) {
      ui.sectionHeading(list, { title: this.host.projectName(group.vault), extra: String(group.tickets.length), level: 3 });
      for (const t of group.tickets) {
        const time = new Date(t.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
        ui.listRow(list, { title: t.title, meta: time, sub: t.id, tooltip: t.title, onClick: () => void this.host.openTicket(t.id) });
      }
    }
  }
}

const FOCUSABLE = 'button, a[href], [tabindex]';

function focusKey(el: HTMLElement): string {
  const day = el.closest<HTMLElement>('[data-day]')?.dataset.day;
  return day ?? `${el.getAttribute('aria-label') ?? ''}|${el.textContent ?? ''}`;
}

/** A Helenite from before the grid had `picked` and `oneLine` ignores both; styles.css draws these classes there. */
function markPicked(parent: HTMLElement, day: string | undefined): void {
  const grid = parent.querySelector('.hel-month');
  grid?.classList.add('is-one-line');
  const cell = day ? grid?.querySelector(`[data-day="${day}"]`) : null;
  cell?.classList.add('is-picked');
  cell?.querySelector('a')?.setAttribute('aria-current', 'true');
}
