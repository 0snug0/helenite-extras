// The "Linked from" pane. It has one screen, which follows the note you are in, so there is nothing for Back to walk.
import { ItemView, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import type { Found } from './collect';
import type { Place } from './links';

/** Helenite's own `openBacklinks` opens the view of this type. */
export const VIEW_TYPE = 'backlink';

export interface LinkedHost {
  /** The note followed, or null when none has been opened. */
  note(): { path: string; name: string } | null;
  found(): Found | null;
  openTicket(id: string): Promise<void>;
  openAt(path: string, at: Place, e: MouseEvent): Promise<void>;
  showMore(): void;
  refresh(): void;
}

const day = (time: number): string => {
  const d = new Date(time);
  const year = d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year });
};

export class LinkedFromView extends ItemView {
  constructor(leaf: WorkspaceLeaf, private host: LinkedHost) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE;
  }
  getDisplayText(): string {
    return 'Linked from';
  }
  getIcon(): string {
    return 'link-2';
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('linked-from-view');
    this.draw();
    this.host.refresh();
  }

  draw(): void {
    const el = this.contentEl;
    const scroll = el.scrollTop;
    // Where the keyboard was, so a redraw does not lose its place.
    const focusables = () => Array.from(el.querySelectorAll<HTMLElement>('.hel-list-row, button'));
    const focused = focusables().indexOf(el.ownerDocument.activeElement as HTMLElement);
    el.empty();
    this.body(el);
    el.scrollTop = scroll;
    if (focused >= 0) {
      const now = focusables();
      now[Math.min(focused, now.length - 1)]?.focus({ preventScroll: true });
    }
  }

  private body(el: HTMLElement): void {
    if (!this.host.note()) return void ui.emptyState(el, 'Open a note to see what links to it.');
    const found = this.host.found();
    if (!found) return;
    const { tickets, notes, sessions, sessionCount } = found;
    if (!tickets?.length && !notes.length && !sessionCount) return void ui.emptyState(el, 'Nothing links to this note yet.');

    if (tickets?.length) {
      this.heading(el, 'Tickets', 'ticket', tickets.length);
      for (const t of tickets) {
        const row = ui.listRow(el, { title: t.title, sub: t.id, status: { text: t.lane, tone: t.tone }, onClick: () => void this.host.openTicket(t.id) });
        row.title = t.title;
      }
    }
    if (notes.length) {
      this.heading(el, 'Notes', 'file-text', notes.length);
      for (const n of notes) {
        const row = ui.listRow(el, { title: n.name, sub: n.text || undefined, onClick: (e) => void this.host.openAt(n.path, n.at, e) });
        row.title = n.text ? `${n.path}\n${n.text}` : n.path;
      }
    }
    if (sessionCount) {
      this.heading(el, 'Sessions', 'messages-square', sessionCount);
      for (const s of sessions) {
        const row = ui.listRow(el, { title: s.name, meta: day(s.time), sub: s.text || undefined, onClick: (e) => void this.host.openAt(s.path, s.at, e) });
        row.title = s.text ? `${s.name}\n${s.text}` : s.name;
      }
      const left = sessionCount - sessions.length;
      if (left > 0) ui.button(el, { text: `${left} older`, icon: 'chevron-down', onClick: () => this.host.showMore() });
    }
  }

  private heading(el: HTMLElement, title: string, icon: string, count: number): void {
    ui.sectionHeading(el, { title, icon, extra: String(count), level: 3 });
  }
}
