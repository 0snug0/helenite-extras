// The "Next steps" view. To do and Ticked off are view state, so the tab's Back and Forward walk them.
import { ItemView, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import type { Offer } from './offers';
import { byDay, type Step } from './steps';

export const VIEW_TYPE = 'next-steps';
type Page = 'todo' | 'done';

export interface Lists {
  todo: Step[];
  done: Step[];
  /** By step key; only steps still to do that ask for a plugin. */
  offers: Record<string, Offer>;
  /** Steps that ticked themselves and are not saved yet. */
  finished: string[];
}

export interface StepsHost {
  /** Null when the work queue is off. */
  lists(): Lists | null;
  tick(step: Step, on: boolean): Promise<void>;
  openTicket(id: string): Promise<void>;
  openListing(id: string, doc: Document): void;
}

export class NextStepsView extends ItemView {
  private page: Page = 'todo';
  private topEl: HTMLElement | null = null;
  private bodyEl: HTMLElement | null = null;
  private shown: Page | null = null;
  private scrolls: Record<Page, number> = { todo: 0, done: 0 };

  constructor(leaf: WorkspaceLeaf, private host: StepsHost) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE;
  }
  getDisplayText(): string {
    return 'Next steps';
  }
  getIcon(): string {
    return 'list-checks';
  }

  getState(): Record<string, unknown> {
    return { page: this.page };
  }

  async setState(state: any, result: ViewStateResult): Promise<void> {
    this.page = state?.page === 'done' ? 'done' : 'todo';
    this.draw();
    result.history = true;
    await super.setState(state, result);
  }

  async onOpen(): Promise<void> {
    this.shown = null;
    this.contentEl.empty();
    this.contentEl.addClass('next-steps-view');
    this.topEl = this.contentEl.createDiv({ cls: 'next-steps-top' });
    this.bodyEl = this.contentEl.createDiv({ cls: 'next-steps-body' });
    this.draw();
  }

  async onClose(): Promise<void> {
    this.topEl = this.bodyEl = null;
  }

  draw(): void {
    const { topEl: top, bodyEl: body } = this;
    if (!top || !body) return;
    const lists = this.host.lists();
    if (this.shown) this.scrolls[this.shown] = body.scrollTop;
    this.shown = this.page;
    // Where the keyboard was, so ticking with it or a button appearing does not lose its place.
    const focused = this.focusMark(top.ownerDocument.activeElement);
    this.drawTop(top, lists);
    body.empty();
    this.drawBody(body, lists);
    body.scrollTop = this.scrolls[this.page];
    if (focused) this.refocus(focused);
  }

  private focusables(): HTMLElement[] {
    return Array.from(this.contentEl.querySelectorAll<HTMLElement>('button, input'));
  }

  private focusMark(el: Element | null): { at: number; key?: string; what?: string } | null {
    const at = this.focusables().indexOf(el as HTMLElement);
    if (at < 0) return null;
    const key = el!.closest<HTMLElement>('.next-steps-step')?.dataset.key;
    return { at, key, what: (el as HTMLElement).dataset.what };
  }

  /** The same control of the same step; failing that, whatever is now in its place. */
  private refocus({ at, key, what }: { at: number; key?: string; what?: string }): void {
    const now = this.focusables();
    const row = key ? now.filter((el) => el.closest<HTMLElement>('.next-steps-step')?.dataset.key === key) : [];
    const same = row.find((el) => el.dataset.what === what) ?? row[0];
    (same ?? now[Math.min(at, now.length - 1)])?.focus({ preventScroll: true });
  }

  private drawTop(top: HTMLElement, lists: Lists | null): void {
    top.empty();
    if (!lists) return;
    ui.segmented<Page>(top, {
      ariaLabel: 'Show',
      value: this.page,
      options: [{ value: 'todo', text: lists.todo.length ? `To do ${lists.todo.length}` : 'To do' }, { value: 'done', text: 'Ticked off' }],
      onChange: (page) => {
        if (page !== this.page) void this.leaf.setViewState({ type: VIEW_TYPE, state: { page } });
      },
    });
  }

  private drawBody(body: HTMLElement, lists: Lists | null): void {
    if (!lists) return void ui.emptyState(body, 'Next steps needs the Work queue plugin. Turn it on in Settings.');
    const steps = lists[this.page];
    if (!steps.length) return void ui.emptyState(body, this.page === 'todo' ? 'Nothing left to do from finished tickets.' : 'Nothing ticked off yet.');
    for (const day of byDay(steps, Date.now())) {
      ui.sectionHeading(body, { title: day.label, extra: String(day.steps.length), level: 3 });
      for (const step of day.steps) this.drawStep(body, step, this.page === 'todo' ? lists.offers[step.key] : undefined);
    }
  }

  private drawStep(body: HTMLElement, step: Step, offer?: Offer): void {
    const row = body.createDiv({ cls: 'next-steps-step' });
    row.dataset.key = step.key;
    const ticket = `${step.id} ${step.title}`;
    const list = ui.checkList<string>(row, {
      label: ticket,
      // The part has one detail line, so a second one goes in it (styles.css keeps the break).
      options: [{ value: step.key, text: step.text, detail: offer?.line ? `${ticket}\n${offer.line}` : ticket }],
      value: this.page === 'done' ? [step.key] : [],
      onChange: (v) => void this.host.tick(step, v.includes(step.key)),
    });
    list.el.querySelector('input')!.dataset.what = 'tick';
    const install = offer?.install;
    if (install) {
      const button = ui.button(row, { text: 'Install', onClick: () => this.host.openListing(install.id, row.ownerDocument) }).el;
      button.title = `Opens Community plugins on ${install.name}`;
      button.dataset.what = 'install';
    }
    ui.button(row, { variant: 'icon', icon: 'arrow-up-right', label: `Open ${step.id}`, onClick: () => void this.host.openTicket(step.id) }).el.dataset.what = 'open';
  }
}
