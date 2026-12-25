// The Worktrees view: one screen with a group for what can go, what needs a look and what is in use.
import { ItemView, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import type { Kept, Worktrees } from './model';
import { GROUPS, sizeText, type Group, type Row } from './sort';

export const VIEW_TYPE = 'worktrees';
/** While folders are checked, rows arrive one after another: the list is drawn at most this often. */
const DRAW_EVERY = 500;

export interface ViewHost {
  model: Worktrees;
  openTicket(id: string): Promise<void>;
  showFolder(path: string): void;
  /** Opens the Changes view on a worktree; null when that plugin is off. */
  showChanges(): ((path: string) => void) | null;
  confirmRemove(rows: Row[]): Promise<void>;
  opened(): void;
  closed(): void;
}

export class WorktreesView extends ItemView {
  private topEl: HTMLElement | null = null;
  private bodyEl: HTMLElement | null = null;
  private folded = new Set<Group>();
  /** Where each row shows its size. */
  private metas = new Map<string, HTMLElement>();
  private summaryEl: HTMLElement | null = null;
  private timer: number | null = null;
  private drawnAt = 0;
  /** The mouse button is down: a redraw now would take away what is being clicked. */
  private held = false;

  constructor(leaf: WorkspaceLeaf, private host: ViewHost) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE;
  }
  getDisplayText(): string {
    return 'Worktrees';
  }
  getIcon(): string {
    return 'folder-git-2';
  }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.addClass('worktrees-view');
    this.topEl = this.contentEl.createDiv({ cls: 'worktrees-top' });
    this.bodyEl = this.contentEl.createDiv({ cls: 'worktrees-body' });
    this.registerDomEvent(this.contentEl, 'pointerdown', () => (this.held = true));
    const release = () => {
      if (!this.held) return;
      this.held = false;
      if (this.timer === null) this.later(0);
    };
    this.registerDomEvent(this.contentEl.ownerDocument, 'pointerup', release);
    this.registerDomEvent(this.contentEl.ownerDocument, 'pointercancel', release);
    this.draw();
    this.host.opened();
  }

  async onClose(): Promise<void> {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    this.topEl = this.bodyEl = this.summaryEl = null;
    this.host.closed();
  }

  /** With `path`, only that row's size changed. */
  changed(path?: string): void {
    if (path === undefined) return this.later(Math.max(0, this.drawnAt + DRAW_EVERY - Date.now()));
    const size = this.host.model.sizes.get(path);
    const meta = this.metas.get(path);
    if (meta && size !== undefined) meta.setText(sizeText(size));
    this.summaryEl?.setText(this.summary(this.host.model.rows()));
  }

  private later(ms: number): void {
    if (this.timer !== null || !this.bodyEl) return;
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (!this.held) this.draw();
    }, ms);
  }

  private draw(): void {
    const { topEl: top, bodyEl: body } = this;
    if (!top || !body) return;
    this.drawnAt = Date.now();
    const { model } = this.host;
    const rows = model.state === 'ready' ? model.rows() : [];
    const scroll = body.scrollTop;
    const focused = (top.ownerDocument.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-worktree-focus]')?.dataset.worktreeFocus;
    top.empty();
    body.empty();
    this.metas.clear();
    this.summaryEl = null;
    if (model.state === 'loading') ui.loadingState(body, 'Looking for worktrees…');
    else if (model.state === 'no-git') ui.emptyState(body, 'This project is not in a git repository.');
    else if (model.state === 'error') ui.errorState(body, `Could not list the worktrees. ${model.error}`, () => void model.check());
    else if (!rows.length && !model.checking && !model.kept.length) ui.emptyState(body, 'No worktrees. Sessions that work on their own branch show up here.');
    else {
      this.drawTop(top, rows);
      if (model.kept.length) this.drawKept(body, model.kept);
      if (!rows.length && model.checking) ui.loadingState(body, 'Checking worktrees…');
      for (const g of GROUPS) this.drawGroup(body, g, rows.filter((r) => r.group === g.id));
    }
    body.scrollTop = scroll;
    if (focused) this.contentEl.querySelector<HTMLElement>(`[data-worktree-focus="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  }

  private summary(rows: Row[]): string {
    const { model } = this.host;
    if (model.removing) return `Removing ${Math.min(model.removing.done + 1, model.removing.total)} of ${model.removing.total}…`;
    if (model.checking) return model.checking.total ? `Checking ${model.checking.done} of ${model.checking.total}…` : 'Checking…';
    const count = `${rows.length} ${rows.length === 1 ? 'worktree' : 'worktrees'}`;
    const { bytes, all } = total(model, rows);
    return bytes ? `${count}, ${sizeText(bytes)}${all ? '' : ' so far'}` : count;
  }

  private drawTop(top: HTMLElement, rows: Row[]): void {
    const { model } = this.host;
    this.summaryEl = top.createSpan({ cls: 'worktrees-summary', text: this.summary(rows) });
    const busy = !!model.checking || !!model.removing;
    const go = rows.filter((r) => r.group === 'go');
    if (go.length) {
      const b = ui.button(top, { text: `Remove ${go.length}…`, disabled: busy, onClick: () => void this.host.confirmRemove(go) });
      b.el.dataset.worktreeFocus = 'remove';
    }
    const again = ui.button(top, { variant: 'icon', icon: 'refresh-cw', label: 'Check again', disabled: busy, onClick: () => void model.check() });
    again.el.dataset.worktreeFocus = 'again';
  }

  /** What was to be removed and stayed. */
  private drawKept(body: HTMLElement, kept: Kept[]): void {
    const text = body.ownerDocument.createDocumentFragment();
    const line = (t: string) => text.append(Object.assign(body.ownerDocument.createElement('div'), { textContent: t }));
    if (kept.length > 1) line(`${kept.length} worktrees stayed.`);
    for (const k of kept.slice(0, 3)) line(`${k.title} stayed. ${k.why}.`);
    if (kept.length > 3) line('The others say why on their rows.');
    ui.callout(body, {
      tone: 'warning',
      text,
      action: { variant: 'icon', icon: 'x', label: 'Dismiss', onClick: () => ((this.host.model.kept = []), this.draw()) },
    });
  }

  private drawGroup(body: HTMLElement, group: { id: Group; title: string }, rows: Row[]): void {
    if (!rows.length) return;
    const el = ui.listGroup(body, {
      title: group.title,
      count: rows.length,
      collapsed: this.folded.has(group.id),
      onToggle: (c) => (c ? this.folded.add(group.id) : this.folded.delete(group.id)),
    });
    for (const row of rows) this.drawRow(el.body, row);
  }

  private drawRow(parent: HTMLElement, row: Row): void {
    const { model } = this.host;
    const { ticket, reason, group } = row;
    const { path } = row.facts.w;
    const size = model.sizes.get(path);
    const changes = this.host.showChanges();
    const open = ticket && (() => void this.host.openTicket(ticket.id));
    const actions = [
      ...(open ? [{ id: 'ticket', icon: 'arrow-up-right', label: 'Open ticket', onClick: open }] : []),
      ...(changes ? [{ id: 'changes', icon: 'file-diff', label: 'Show changes', onClick: () => changes(path) }] : []),
      { id: 'folder', icon: 'folder-open', label: 'Show in Finder', onClick: () => this.host.showFolder(path) },
      ...(group === 'go' ? [{ id: 'remove', icon: 'trash-2', label: 'Remove worktree', onClick: () => void this.host.confirmRemove([row]) }] : []),
    ];
    const el = ui.listRow(parent, {
      title: row.title,
      sub: row.sub,
      meta: size === undefined ? '' : sizeText(size),
      ...(reason ? { status: { text: reason.text, tone: reason.tone, title: reason.detail } } : {}),
      actions,
      ...(open ? { onClick: open } : {}),
      menu: () => actions.map((a) => ({ title: a.label, icon: a.icon, onClick: a.onClick, danger: a.id === 'remove' })),
    });
    el.dataset.worktreeFocus = path;
    for (const b of Array.from(el.querySelectorAll<HTMLElement>('[data-action]'))) b.dataset.worktreeFocus = `${b.dataset.action}:${path}`;
    const meta = el.querySelector<HTMLElement>('.hel-list-row-meta');
    if (meta) this.metas.set(path, meta);
  }
}

/** The size of `rows` together, and whether every one is in it. */
export function total(model: Worktrees, rows: Row[]): { bytes: number; all: boolean } {
  return { bytes: rows.reduce((n, r) => n + (model.sizes.get(r.facts.w.path) ?? 0), 0), all: model.allMeasured(rows) };
}
