// A base in a tab: its header, the table or board, and the line under it. The rows are in session.ts, what a file means
// in model.ts; this draws them and carries out what is asked.
import { TextFileView, type TFile, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui, type MenuItemSpec } from 'helenite';
import { BaseFile } from '../file/base-file';
import { narrow, notesModel, onlineModel, type Model } from '../model';
import type { NoToken, Online } from '../online';
import type { Cloud } from '../store/cloudflare';
import { D1Store } from '../store/d1';
import type { Row, Sort } from '../store/rows';
import { drawBoard } from './board';
import { nameOf } from './cell';
import { bringIn, saveCsv } from './csv-dialog';
import { conflict, editRow } from './dialogs';
import { drawFoot, drawHead } from './chrome';
import { chooseColumns, columnMenu, groupMenu, type ColumnHost } from './columns';
import type { Host } from './host';
import { keepPlace } from './keep';
import { filterLine, line, noTokenLine, notDrawnLine, sizeLine, troubleLine, type Acts } from './messages';
import { deleteWithRows, rowMenu } from './row-menu';
import { Session, type Asked } from './session';
import { drawTable } from './table';

export const VIEW_TYPE = 'helenite-bases';
/** Coming back to an online base after this long reads its rows again. */
const OLD = 60_000;

export interface Plugin {
  online: Online;
  /** Opens the token form. True once one is saved. */
  connect(cloudflareAccount?: string): Promise<boolean>;
  openPluginSettings(): void;
  newBase(): void;
}

export class BaseViewPane extends TextFileView {
  private base: BaseFile | null = null;
  private wrong = '';
  private model: Model | null = null;
  private session: Session | null = null;
  private cloud: Cloud | NoToken | null = null;
  private picked: string | undefined;
  private sort: Sort | undefined;
  private search = '';
  private filterOpen = false;
  private dirty = false;
  private held = 0;
  private waiting = false;
  private pane!: ReturnType<typeof ui.watchPane>;
  private parts!: { head: HTMLElement; filter: HTMLElement; notes: HTMLElement; body: HTMLElement; foot: HTMLElement };
  private refreshSoon = 0;

  constructor(leaf: WorkspaceLeaf, private plugin: Plugin) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE;
  }
  getIcon(): string {
    return 'table-2';
  }

  async onOpen(): Promise<void> {
    const root = this.contentEl;
    root.addClass('bases-view');
    this.parts = { head: ui.toolbar(root, { label: 'Base' }), filter: root.createDiv({ cls: 'bases-filter' }), notes: root.createDiv({ cls: 'bases-notes' }), body: root.createDiv({ cls: 'bases-body' }), foot: root.createDiv({ cls: 'bases-foot' }) };
    this.parts.head.addClass('bases-head');
    this.pane = ui.watchPane(root, () => this.draw());
    this.register(() => this.pane.stop());
    this.register(() => window.clearTimeout(this.refreshSoon));
    this.registerDomEvent(this.parts.body, 'scroll', () => {
      const b = this.parts.body;
      if (b.scrollTop + b.clientHeight > b.scrollHeight - 600) void this.session?.readMore();
    });
    const notesChanged = () => {
      if (this.session?.store.kind === 'notes') this.reloadSoon();
    };
    this.registerEvent(this.app.metadataCache.on('changed', notesChanged));
    this.registerEvent(this.app.vault.on('delete', notesChanged));
    this.registerEvent(this.app.vault.on('rename', notesChanged));
    this.registerEvent(this.app.workspace.on('active-leaf-change', (leaf) => {
      const s = this.session;
      if (leaf === this.leaf && s?.store.kind === 'online' && s.state === 'ready' && Date.now() - s.readAt > OLD && !this.held) void this.read(true);
    }));
  }

  onResize(): void {
    this.pane?.refresh();
  }

  getViewData(): string {
    return this.dirty && this.base ? this.base.toString() : this.data;
  }

  setViewData(data: string, clear: boolean): void {
    if (clear) {
      this.held = 0;
      this.session = null;
      this.cloud = null;
      this.filterOpen = !!this.search;
    }
    this.data = data;
    this.dirty = false;
    try {
      this.base = new BaseFile(data);
      this.wrong = this.isOnline && !this.base.online ? 'This file does not say where its rows are. It may have been changed by hand.' : '';
    } catch (e) {
      this.base = null;
      this.wrong = (e as Error).message;
    }
    void this.start();
  }

  clear(): void {
    this.base = null;
    this.model = null;
    this.session = null;
  }

  /** Only a change made here writes the file; looking at one leaves it as it is. */
  async save(clear?: boolean): Promise<void> {
    if (this.dirty) await super.save(clear);
  }

  private get isOnline(): boolean {
    return this.file?.extension === 'table';
  }

  getState(): Record<string, unknown> {
    return { ...super.getState(), view: this.picked, sort: this.sort, filter: this.search || undefined };
  }

  async setState(state: any, result: ViewStateResult): Promise<void> {
    const before = JSON.stringify([this.picked, this.sort, this.search]);
    const file = this.file;
    this.picked = typeof state?.view === 'string' ? state.view : undefined;
    this.sort = typeof state?.sort?.column === 'string' ? { column: state.sort.column, dir: state.sort.dir === 'desc' ? 'desc' : 'asc' } : undefined;
    this.search = typeof state?.filter === 'string' ? state.filter : '';
    if (this.search) this.filterOpen = true;
    await super.setState(state, result);
    result.history = true;
    if (file && this.file === file && JSON.stringify([this.picked, this.sort, this.search]) !== before) await this.start();
  }

  /** Another view or sort: a step for Back and Forward. */
  private go(change: { view?: string; sort?: Sort; filter?: string }): void {
    const state = { ...this.getState(), ...change };
    void this.leaf.setViewState({ type: VIEW_TYPE, state, active: true });
  }

  private filterTo(word: string): void {
    if (word === this.search) return;
    // The first letter is a step; the ones after it change that step.
    if (!this.search || !word) return this.go({ filter: word || undefined });
    this.search = word;
    (this.leaf as any).history?.replaceState?.();
    void this.read();
  }

  /** Works out what the file asks for, and reads the rows. */
  private async start(): Promise<void> {
    if (!this.base || this.wrong) return this.draw();
    const base = this.base;
    if (this.isOnline) {
      const where = base.online!;
      if (!this.cloud || typeof this.cloud === 'string') {
        const cloud = await this.plugin.online.cloud(where.account);
        if (this.base !== base) return;
        this.cloud = cloud;
      }
      this.model = onlineModel(base, this.picked);
      if (typeof this.cloud === 'string') {
        this.session = null;
        return this.draw();
      }
      if (!this.session) this.session = this.newSession(new D1Store(this.cloud, { table: where.table, columns: () => this.model?.columns ?? [] }), where.table);
    } else {
      const model = notesModel(this.app, base, this.picked);
      this.model = model;
      const old = this.session;
      this.session = this.newSession(model.store);
      if (old) Object.assign(this.session, { rows: old.rows, matching: old.matching, all: old.all, state: old.state, savedAt: old.savedAt });
    }
    await this.read(true);
  }

  private newSession(store: Session['store'], table?: string): Session {
    const s: Session = new Session(store, {
      changed: () => this.session === s && this.draw(),
      stale: (before, e) => void this.refused(before, e),
      failed: (message, again) => void ui.notice(`Not saved. ${message}`, { kind: 'error', timeoutMs: 10_000, action: { text: 'Try again', onClick: again } }),
    }, { columns: () => this.model?.columns ?? [], cache: table ? this.plugin.online.cache : undefined, table });
    return s;
  }

  private asked(): Asked {
    const view = this.model!.view;
    const known = (s: Sort | undefined) => s && this.model!.columns.some((c) => c.id === s.column);
    // Only a table reads its groups one after the other: a board's lanes fill side by side.
    return { search: this.search, group: view.kind === 'table' ? view.group : undefined, sort: this.sort && known(this.sort) ? [this.sort] : view.sort };
  }

  private async read(keep = false): Promise<void> {
    if (!this.session || !this.model) return;
    if (this.session.state === 'loading') this.draw();
    await this.session.read(this.asked(), { keep });
  }

  private reloadSoon(): void {
    window.clearTimeout(this.refreshSoon);
    this.refreshSoon = window.setTimeout(() => {
      if (this.held || this.session?.saving) return this.reloadSoon();
      void this.start();
    }, 300);
  }

  /** Changes the file, and draws what it says now. */
  private async change(fn: (base: BaseFile) => void, read = true): Promise<void> {
    if (!this.base) return;
    fn(this.base);
    this.dirty = true;
    await this.save();
    this.dirty = false;
    if (read) await this.start();
    else this.draw();
  }

  private async refused(before: Row, e: Parameters<typeof conflict>[3]): Promise<void> {
    const columns = this.model?.columns ?? [];
    const session = this.session;
    const mine = await conflict(this.app, nameOf(before, columns), before, e, this.isOnline, columns);
    if (mine && e.now) void session?.edit(e.now.id, e.column, e.mine);
  }

  private get readOnly(): boolean {
    return !!this.session?.keptAt;
  }

  private host(): Host {
    const model = this.model!;
    return {
      app: this.app,
      kind: this.isOnline ? 'online' : 'notes',
      readOnly: this.readOnly,
      view: model.view,
      sort: this.sort ?? model.view.sort[0],
      compact: this.pane.pane.compact,
      edit: (row, column, value) => void this.session?.edit(row.id, column, value),
      open: (row, newTab) => this.openRow(row, newTab),
      rowMenu: (row) => this.rowMenu(row),
      headMenu: (c) => [
        { title: 'Sort ascending', icon: 'arrow-up', onClick: () => this.go({ sort: { column: c.id, dir: 'asc' } }) },
        { title: 'Sort descending', icon: 'arrow-down', onClick: () => this.go({ sort: { column: c.id, dir: 'desc' } }) },
        'separator',
        ...columnMenu(this.columnHost(), c),
      ],
      sortBy: (id) => {
        const now = this.sort ?? model.view.sort[0];
        this.go({ sort: now?.column !== id ? { column: id, dir: 'asc' } : now.dir === 'asc' ? { column: id, dir: 'desc' } : undefined });
      },
      resize: (id, width) => {
        model.view.widths[id] = width;
        if (model.view.at !== null) void this.change((b) => b.setWidth(model.view.at!, id, width), false);
        else this.draw();
      },
      hold: () => void this.held++,
      release: () => {
        this.held = Math.max(0, this.held - 1);
        if (!this.held && this.waiting) this.draw();
      },
    };
  }

  private columnHost(): ColumnHost {
    const session = this.session;
    return {
      app: this.app,
      online: this.isOnline ? (session?.store as D1Store | undefined) ?? null : null,
      readOnly: this.readOnly,
      now: () => this.model!,
      change: (fn) => this.change(fn),
    };
  }

  private openRow(row: Row, newTab = false): void {
    if (this.isOnline) void this.editWhole(row);
    else void this.app.workspace.openLinkText(row.id, '', newTab);
  }

  private async editWhole(row: Row): Promise<void> {
    const columns = this.isOnline ? this.model!.columns : this.model!.shown.filter((c) => c.editable);
    const got = await editRow(this.app, nameOf(row, this.model!.columns), row, columns, this.readOnly);
    for (const [c, v] of got ?? []) void this.session?.edit(row.id, c, v);
  }

  private rowMenu(row: Row): MenuItemSpec[] {
    return rowMenu(row, {
      app: this.app,
      online: this.isOnline,
      readOnly: this.readOnly,
      name: nameOf(row, this.model!.columns),
      open: (newTab) => this.openRow(row, newTab),
      edit: () => void this.editWhole(row),
      remove: async () => this.session?.remove(row.id),
    });
  }

  private async addRow(): Promise<void> {
    const session = this.session;
    if (!session) return;
    try {
      if (!this.isOnline) {
        const name = await ui.prompt(this.app, { title: 'New note', label: 'Name', action: 'Create', validate: (v) => (v.trim() ? null : 'Enter a name.') });
        if (name) await session.add({ 'file.name': name });
        return;
      }
      if (this.model!.view.kind === 'board' || this.pane.pane.compact) {
        const got = await editRow(this.app, 'New row', { id: '', version: 0, values: {} }, this.model!.columns, false);
        if (got) await session.add(Object.fromEntries([...got].map(([c, v]) => [c.id, v])));
        return;
      }
      const row = await session.add({});
      this.parts.body.scrollTop = 0;
      this.parts.body.querySelector<HTMLElement>(`tr[data-row="${CSS.escape(row.id)}"] td.bases-cell`)?.click();
    } catch (e) {
      ui.notice(`The row was not added. ${(e as Error).message}`, { kind: 'error' });
    }
  }

  private async bringIn(): Promise<void> {
    const store = this.session?.store;
    if (!(store instanceof D1Store)) return;
    const done = await bringIn(this.app, store, this.model!.columns, (added) => this.change((b) => {
      b.setColumns([...b.online!.columns, ...added]);
      for (const c of added) b.show(c.id);
    }));
    if (done) ui.notice(`${done.toLocaleString()} ${done === 1 ? 'row' : 'rows'} brought in.`, { kind: 'success' });
    await this.read();
  }

  private async saveOut(): Promise<void> {
    try {
      const rows = this.readOnly ? this.session!.rows : await this.session!.everything(this.asked());
      await saveCsv(this.app, this.file as TFile, this.isOnline ? this.model!.columns : this.model!.shown, rows);
    } catch (e) {
      ui.notice(`The CSV was not saved. ${(e as Error).message}`, { kind: 'error' });
    }
  }

  private async deleteAll(): Promise<void> {
    const store = this.session?.store;
    const file = this.file;
    if (!(store instanceof D1Store) || !file) return;
    await deleteWithRows(this.app, file, this.session!.all, async () => {
      await store.drop();
      await this.plugin.online.cache.remove(this.base!.online!.table);
      await this.app.fileManager.trashFile(file);
    });
  }

  private acts(): Acts {
    const connect = async () => {
      if (!(await this.plugin.connect(this.base?.online?.account))) return;
      this.cloud = null;
      this.session = null;
      await this.start();
    };
    return {
      retry: () => void this.read(true),
      connect: () => void connect(),
      pluginSettings: () => this.plugin.openPluginSettings(),
      startAgain: () => void (this.session!.store as D1Store).create().then(() => this.read(), (e) => void ui.notice((e as Error).message, { kind: 'error' })),
    };
  }

  private moreMenu(compact: boolean): MenuItemSpec[] {
    const items: MenuItemSpec[] = [];
    const usable = !!this.session && this.session.state === 'ready';
    if (compact) items.push({ title: 'Columns', icon: 'columns-3', onClick: () => void chooseColumns(this.columnHost()) });
    if (this.model!.view.kind === 'board') items.push({ title: 'Group by…', icon: 'square-kanban', onClick: () => void groupMenu(this.columnHost()) });
    if (this.isOnline) items.push({ title: 'Refresh', icon: 'refresh-cw', disabled: !usable, onClick: () => void this.read(true) });
    if (items.length) items.push('separator');
    if (this.isOnline) items.push({ title: 'Bring in a CSV…', icon: 'file-input', disabled: !usable || this.readOnly, onClick: () => void this.bringIn() });
    items.push({ title: 'Save as CSV', icon: 'file-output', disabled: !usable, onClick: () => void this.saveOut() });
    if (this.isOnline) items.push('separator', { title: 'Delete the rows too…', icon: 'trash-2', danger: true, disabled: !usable || this.readOnly, onClick: () => void this.deleteAll() });
    return items;
  }

  draw(): void {
    if (!this.parts) return;
    if (this.held) {
      this.waiting = true;
      return;
    }
    this.waiting = false;
    const { head, filter, notes, body, foot } = this.parts;
    const putBack = keepPlace(this.contentEl, body);
    for (const el of [head, notes, body, foot]) el.empty();
    this.contentEl.toggleClass('is-compact', this.pane.pane.compact);
    if (!this.model || !this.base || this.wrong) {
      filter.empty();
      if (this.wrong) line(notes, 'error', this.wrong);
      return;
    }
    this.drawHead(head);
    this.drawFilter(filter);
    this.drawNotes(notes);
    this.drawRows(body);
    if (this.session?.state === 'ready') drawFoot(foot, this.session);
    putBack();
  }

  private drawHead(head: HTMLElement): void {
    const s = this.session;
    const { compact } = this.pane.pane;
    const { view, views } = this.model!;
    drawHead(head, {
      name: this.file?.basename ?? '',
      view,
      views,
      compact,
      cloud: !this.isOnline ? null : typeof this.cloud === 'string' || s?.trouble ? 'not reached' : s?.saving ? 'saving' : 'reached',
      filterOpen: this.filterOpen,
      canAdd: !!s && s.state === 'ready' && !this.readOnly && s.trouble?.kind !== 'gone',
      // Another of the file's own views has its own sort; the same rows as a board keep it.
      pick: (v) => this.go(v === 'table' || v === 'board' ? { view: v } : { view: v, sort: undefined }),
      filter: () => this.toggleFilter(),
      columns: () => void chooseColumns(this.columnHost()),
      more: () => this.moreMenu(compact),
      add: () => void this.addRow(),
    });
  }

  private toggleFilter(): void {
    this.filterOpen = !this.filterOpen;
    if (!this.filterOpen && this.search) this.filterTo('');
    this.draw();
    this.parts.filter.querySelector('input')?.focus();
  }

  private drawFilter(el: HTMLElement): void {
    const have = el.querySelector('input');
    if (!this.filterOpen) return el.empty();
    if (have) {
      if (have.value !== this.search && have.ownerDocument.activeElement !== have) have.value = this.search;
      return;
    }
    ui.searchInput(el, { placeholder: 'Filter by any word', value: this.search, delayMs: this.isOnline ? 400 : 120, onSearch: (q) => this.filterTo(q.trim()) });
  }

  private drawNotes(el: HTMLElement): void {
    const base = this.base!;
    const s = this.session;
    if (typeof this.cloud === 'string') {
      const l = noTokenLine(this.cloud, this.acts());
      line(el, 'info', l.text, l.action);
    }
    if (s?.trouble) {
      const l = this.isOnline ? troubleLine(s.trouble.kind, s.trouble.message, s.keptAt, this.acts()) : { text: s.trouble.message };
      line(el, 'warning', l.text, 'action' in l ? l.action : undefined);
    }
    const size = this.cloud && typeof this.cloud !== 'string' ? sizeLine(this.cloud.size) : null;
    if (size && s?.trouble?.kind !== 'full') line(el, 'warning', size);
    const unknown = this.isOnline ? [] : [...base.filter.unknown, ...this.model!.view.filter.unknown];
    if (unknown.length) line(el, 'warning', filterLine(unknown));
    if (base.notDrawn.length) line(el, 'info', notDrawnLine(base.notDrawn));
  }

  private drawRows(el: HTMLElement): void {
    const s = this.session;
    if (!s) return;
    if (s.state === 'loading') return void ui.loadingState(el, 'Reading the rows…');
    const rows = s.shown();
    if (!rows.length) {
      if (s.trouble) return;
      ui.emptyState(el, this.search ? `No rows with “${this.search}”.` : this.isOnline ? 'No rows yet. Add one with +, or bring in a CSV.' : 'No notes here yet. Add one with +.');
      return;
    }
    const model = this.model!;
    const host = this.host();
    if (model.view.kind === 'board') {
      const by = model.columns.find((c) => c.id === model.view.group?.column);
      if (!by) {
        ui.emptyState(el, 'A board has a lane for each value of one column.');
        ui.button(el.createDiv({ cls: 'bases-center' }), { text: 'Pick the column', icon: 'square-kanban', onClick: () => void groupMenu(this.columnHost()) });
        return;
      }
      drawBoard(el, by, model.shown, rows, host, s.more);
      return;
    }
    const group = model.columns.find((c) => c.id === model.view.group?.column);
    drawTable(el, host.compact ? narrow(model.shown, group) : model.shown, rows, host);
  }
}
