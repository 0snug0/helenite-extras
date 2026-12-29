// The Note history pane. It has one screen, which follows the note you are in, so there is nothing for Back to walk.
import { ItemView, setIcon, setTooltip, type WorkspaceLeaf } from 'obsidian';
import { ui, type DiffLine } from 'helenite';
import type { Listing } from './history';
import { summary } from './lines';
import { byDay, clock, type By, type Skipped } from './rules';
import type { Change, Session } from './store';

export const VIEW_TYPE = 'note-history';

export interface HistoryHost {
  state(): { note: boolean; listing: Listing | null; error: string; limit: number };
  /** An open row's lines, or why they could not be read; null while they are read; undefined for a closed row. */
  linesOf(id: string): DiffLine[] | string | null | undefined;
  toggle(id: string, open: boolean): Promise<void>;
  showMore(): void;
  /** The ids of the sessions there is something to open of. */
  openable(): Set<string>;
  openSession(session: Session): Promise<void>;
  goBack(change: Change): Promise<void>;
  refresh(): Promise<void>;
}

const SOURCE: Record<By, { icon: string; label: string }> = {
  you: { icon: 'pencil', label: 'You wrote this here' },
  outside: { icon: 'file-input', label: 'Written by an agent, another app or a plugin' },
  back: { icon: 'history', label: 'You went back to an earlier text' },
};

const AGENT = { icon: 'bot', label: 'Written by an agent' };

const NOT_KEPT: Record<Skipped, string> = {
  session: 'Changes to a session’s note are not kept: Helenite writes it all day.',
  large: 'Changes to notes over 1 MB are not kept.',
};

export class HistoryView extends ItemView {
  constructor(leaf: WorkspaceLeaf, private host: HistoryHost) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE;
  }
  getDisplayText(): string {
    return 'Note history';
  }
  getIcon(): string {
    return 'history';
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('note-history-view');
    this.draw();
    await this.host.refresh();
  }

  /** Draws everything again, keeping the scroll and where the keyboard was. */
  draw(): void {
    const el = this.contentEl;
    const scroll = el.scrollTop;
    const active = el.ownerDocument.activeElement as HTMLElement | null;
    const row = active && el.contains(active) ? active.closest<HTMLElement>('[data-change]')?.dataset.change : undefined;
    const button = active?.tagName === 'BUTTON' ? active.getAttribute('aria-label') : null;
    el.empty();
    this.body(el);
    el.scrollTop = scroll;
    if (row) el.querySelector<HTMLElement>(`[data-change="${row}"] ${button ? `.hel-card-head button[aria-label="${button}"]` : '.hel-card-head'}`)?.focus({ preventScroll: true });
  }

  private body(el: HTMLElement): void {
    const { note, listing, error, limit } = this.host.state();
    if (!note) return void ui.emptyState(el, 'Open a note to see its changes.');
    if (error) return void ui.errorState(el, error, () => void this.host.refresh());
    if (!listing) return;
    const { changes, skipped } = listing;
    if (!changes.length) return void ui.emptyState(el, skipped ? NOT_KEPT[skipped] : 'No changes yet. They are kept from now on.');
    if (skipped) ui.callout(el, { tone: 'info', text: NOT_KEPT[skipped] });
    const shown = changes.slice(-limit);
    const openable = shown.some((c) => c.session) ? this.host.openable() : new Set<string>();
    for (const { day, changes: made } of byDay(shown, Date.now())) {
      ui.sectionHeading(el, { title: day, level: 3 });
      for (const change of made) this.row(el, change, openable);
    }
    const older = changes.length - limit;
    if (older > 0) ui.button(el, { text: `${older} older`, icon: 'chevron-down', onClick: () => this.host.showMore() });
  }

  private row(el: HTMLElement, change: Change, openable: Set<string>): void {
    const lines = this.host.linesOf(change.id);
    const card = ui.disclosure(el, {
      title: clock(change.at),
      compact: true,
      summary: summary(change),
      open: lines != null,
      onToggle: (open) => void this.host.toggle(change.id, open),
    });
    card.el.dataset.change = change.id;
    const { icon, label } = change.session ? AGENT : SOURCE[change.by];
    const source = card.lead.createSpan({ attr: { role: 'img', 'aria-label': label } });
    setIcon(source, icon);
    setTooltip(source, label);
    const { session } = change;
    if (session) {
      const name = card.head.querySelector('.hel-disclosure-heading')?.createDiv({ cls: 'note-history-session', text: session.name });
      if (name) setTooltip(name, session.name);
      if (openable.has(session.id)) ui.button(card.head, { variant: 'icon', icon: 'arrow-up-right', label: 'Open the session', onClick: () => void this.host.openSession(session) });
    }
    ui.button(card.head, { variant: 'icon', icon: 'undo-2', label: 'Go back to before this change', onClick: () => void this.host.goBack(change) });
    if (typeof lines === 'string') ui.errorState(card.body, lines);
    else if (lines) ui.diff(card.body, lines, { label: `Changed lines, ${clock(change.at)}` });
  }
}
