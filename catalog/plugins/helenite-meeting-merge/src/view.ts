// The review view: candidate pairs of duplicate meeting notes, each with Merge and Keep separate. Two screens, the list
// and one pair, kept in the view state so the tab's Back and Forward buttons move between them.
import { ItemView, Keymap, Setting, TFile, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import type { LoadingLine, PaneWatch } from 'helenite';
import type { DuplicatePair, MergeResult } from './main';
import { confirm, hel, notify } from './ui';

export const VIEW_TYPE = 'meeting-merge-review';

export interface ReviewHost {
  findDuplicates(): Promise<DuplicatePair[]>;
  merge(a: string, b: string): Promise<MergeResult>;
  keepSeparate(a: string, b: string): Promise<void>;
  isMeetingFile(file: TFile): boolean;
}

interface State {
  a?: string;
  b?: string;
}

const REFRESH_DELAY_MS = 1000;
const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));
const pretty = (name: string): string => name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

export function reasonText(p: DuplicatePair): string {
  if (p.reason === 'event-id') return 'Same calendar event';
  if (p.reason === 'time') return p.minutes ? `Start ${p.minutes} min apart` : 'Same start time';
  return `Titles ${Math.round(p.score * 100)}% alike`;
}

export class ReviewView extends ItemView {
  private a: string | null = null;
  private b: string | null = null;
  private pairs: DuplicatePair[] | null = null;
  private error: string | null = null;
  /** Paths of pairs being merged or kept separate, so their buttons show busy. */
  private busy = new Set<string>();
  private watch: PaneWatch | null = null;
  private loading: LoadingLine | null = null;
  private scan = 0;
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(leaf: WorkspaceLeaf, private host: ReviewHost) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE;
  }

  getDisplayText(): string {
    return 'Duplicate meetings';
  }

  getIcon(): string {
    return 'copy';
  }

  getState(): Record<string, unknown> {
    return this.a && this.b ? { a: this.a, b: this.b } : {};
  }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    const s = (state ?? {}) as State;
    this.a = typeof s.a === 'string' ? s.a : null;
    this.b = typeof s.b === 'string' ? s.b : null;
    this.draw();
    result.history = true;
    await super.setState(state, result);
  }

  async onOpen(): Promise<void> {
    if (hel) this.watch = hel.ui.watchPane(this.contentEl, () => this.draw());
    const later = (file: unknown) => {
      if (file instanceof TFile && file.extension === 'md') this.refreshSoon();
    };
    this.registerEvent(this.app.metadataCache.on('changed', (file) => this.host.isMeetingFile(file) && this.refreshSoon()));
    this.registerEvent(this.app.vault.on('delete', later));
    this.registerEvent(this.app.vault.on('rename', later));
    this.draw();
    void this.refresh();
  }

  async onClose(): Promise<void> {
    this.watch?.stop();
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
  }

  onResize(): void {
    this.watch?.refresh();
  }

  private refreshSoon(): void {
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => {
      this.refreshTimer = null;
      void this.refresh();
    }, REFRESH_DELAY_MS);
  }

  async refresh(): Promise<void> {
    const scan = ++this.scan;
    try {
      const pairs = await this.host.findDuplicates();
      if (scan !== this.scan) return;
      this.pairs = pairs;
      this.error = null;
    } catch (e) {
      if (scan !== this.scan) return;
      this.error = errorText(e);
    }
    this.draw();
  }

  private go(state: State): void {
    void this.leaf.setViewState({ type: VIEW_TYPE, state: state as Record<string, unknown> });
  }

  /** Opens the note here (Back returns to this list), or in a new tab with Ctrl or Cmd held. */
  private open(path: string, e?: MouseEvent | boolean): void {
    void this.app.workspace.openLinkText(path, '', typeof e === 'boolean' ? e : e ? Keymap.isModEvent(e) : false);
  }

  private async doMerge(p: DuplicatePair): Promise<void> {
    const keep = p.survivor === p.a ? 0 : 1;
    const ok = await confirm(this.app, {
      title: 'Merge meeting notes',
      message: `Merge "${p.titles[1 - keep]}" into "${p.titles[keep]}"? Its properties, sections and links move to "${p.titles[keep]}", and "${p.titles[1 - keep]}" goes to the trash.`,
      action: 'Merge',
    });
    if (!ok) return;
    await this.act(p, async () => {
      const r = await this.host.merge(p.a, p.b);
      const n = r.linksUpdated.length;
      notify(`Merged into ${p.titles[keep]}${n ? `; links updated in ${n} note${n === 1 ? '' : 's'}` : ''}.`, 'success');
    });
  }

  private async doKeep(p: DuplicatePair): Promise<void> {
    await this.act(p, async () => {
      await this.host.keepSeparate(p.a, p.b);
      notify('Kept separate. They will not be offered again.', 'success');
    });
  }

  /** Runs a pair's action with its buttons busy; afterwards the pair is gone, so the list is shown and scanned again. */
  private async act(p: DuplicatePair, run: () => Promise<void>): Promise<void> {
    const key = `${p.a}\n${p.b}`;
    this.busy.add(key);
    this.draw();
    try {
      await run();
      if (this.pairs) this.pairs = this.pairs.filter((x) => x !== p);
      if (this.a === p.a && this.b === p.b) this.go({});
    } catch (e) {
      if (!(e as { notified?: boolean }).notified) notify(`Could not finish: ${errorText(e)}`, 'error');
    } finally {
      this.busy.delete(key);
      this.draw();
      void this.refresh();
    }
  }

  private draw(): void {
    const root = this.contentEl;
    root.empty();
    root.addClass('meeting-merge-review');
    if (!hel) return this.drawPlain(root);
    const ui = hel.ui;
    ui.paneHeader(root, [{ icon: 'refresh-cw', label: 'Scan again', id: 'rescan', onClick: () => void this.refresh() }]);
    if (this.error) {
      ui.errorState(root, `Could not look for duplicates: ${this.error}`, () => void this.refresh());
      return;
    }
    if (!this.pairs) {
      (this.loading ??= ui.loadingLine()).draw(root, 'Looking for duplicate meetings…');
      return;
    }
    this.loading?.clear();
    if (this.a && this.b) this.drawPair(root);
    else if (this.watch?.pane.compact) this.drawCompact(root, this.pairs);
    else this.drawList(root, this.pairs);
  }

  private drawList(root: HTMLElement, pairs: DuplicatePair[]): void {
    const ui = hel!.ui;
    ui.sectionHeading(root, { title: 'Duplicate meetings', level: 1, extra: pairs.length ? `${pairs.length} pair${pairs.length === 1 ? '' : 's'}` : undefined });
    if (!pairs.length) {
      ui.emptyState(root, 'No duplicate meeting notes found.');
      return;
    }
    ui.table(root, {
      rows: pairs,
      rowData: (p) => ({ a: p.a, b: p.b }),
      onRowClick: (p) => this.go({ a: p.a, b: p.b }),
      columns: [
        { key: 'date', title: 'Date', fit: true, cell: (p) => p.date },
        {
          key: 'notes',
          title: 'Notes',
          cell: (p, td) => {
            [p.a, p.b].forEach((path, i) => {
              const line = td.createDiv({ cls: 'meeting-merge-note' });
              ui.button(line, {
                text: p.titles[i],
                variant: 'link',
                onClick: (e) => {
                  e.stopPropagation();
                  this.open(path, e);
                },
              });
              if (path === p.survivor) ui.badge(line, 'Stays', 'success');
            });
          },
        },
        { key: 'reason', title: 'Why', fit: true, cell: (p) => reasonText(p) },
        {
          key: 'blocks',
          title: 'Sections',
          cell: (p, td) => {
            p.blocks.forEach((names) => td.createDiv({ text: names.length ? names.map(pretty).join(', ') : 'None' }));
          },
        },
      ],
      actions: (p, cell) => {
        const busy = this.busy.has(`${p.a}\n${p.b}`);
        const merge = ui.button(cell, { text: 'Merge', variant: 'primary', disabled: busy, onClick: (e) => (e.stopPropagation(), void this.doMerge(p)) });
        if (busy) merge.setBusy(true);
        ui.button(cell, { text: 'Keep separate', disabled: busy, onClick: (e) => (e.stopPropagation(), void this.doKeep(p)) });
      },
    });
  }

  private drawCompact(root: HTMLElement, pairs: DuplicatePair[]): void {
    const ui = hel!.ui;
    if (!pairs.length) {
      ui.emptyState(root, 'No duplicate meeting notes found.', { variant: 'pane' });
      return;
    }
    const { body } = ui.listGroup(root, { title: 'Duplicate meetings', count: pairs.length });
    for (const p of pairs) {
      ui.listRow(body, {
        title: p.titles[0],
        sub: `${p.titles[1]} · ${reasonText(p)}`,
        meta: p.date,
        chevron: true,
        onClick: () => this.go({ a: p.a, b: p.b }),
        actions: [{ icon: 'git-merge', label: 'Merge', id: 'merge', onClick: () => void this.doMerge(p) }],
        menu: () => [
          { title: 'Merge', icon: 'git-merge', onClick: () => void this.doMerge(p) },
          { title: 'Keep separate', icon: 'split', onClick: () => void this.doKeep(p) },
          'separator',
          { title: `Open ${p.titles[0]}`, icon: 'file-text', onClick: () => this.open(p.a) },
          { title: `Open ${p.titles[1]}`, icon: 'file-text', onClick: () => this.open(p.b) },
        ],
      });
    }
  }

  private drawPair(root: HTMLElement): void {
    const ui = hel!.ui;
    const p = this.pairs!.find((x) => x.a === this.a && x.b === this.b);
    if (!p) {
      ui.emptyState(root, 'These notes are no longer a candidate pair: they were merged, kept separate, or changed.');
      ui.action(root, 'back', { label: 'All duplicate meetings', onClick: () => this.go({}) });
      return;
    }
    const head = ui.sectionHeading(root, { title: `${p.date || 'No date'}: ${reasonText(p)}`, level: 1 });
    const busy = this.busy.has(`${p.a}\n${p.b}`);
    const merge = ui.button(head.actions, { text: 'Merge', variant: 'primary', disabled: busy, onClick: () => void this.doMerge(p) });
    if (busy) merge.setBusy(true);
    ui.button(head.actions, { text: 'Keep separate', disabled: busy, onClick: () => void this.doKeep(p) });
    const compact = !!this.watch?.pane.compact;
    const grid = root.createDiv({ cls: compact ? 'meeting-merge-pair is-compact' : 'meeting-merge-pair' });
    [p.a, p.b].forEach((path, i) => {
      const card = ui.card(grid, { title: p.titles[i], icon: 'file-text' });
      if (path === p.survivor) ui.badge(card.head, 'Stays', 'success');
      ui.keyValue(card.body, [
        { key: 'Path', value: path },
        { key: 'Sections', value: p.blocks[i].map(pretty), empty: 'None' },
      ]);
      ui.action(card.footer, 'open', { onClick: () => this.open(path) });
    });
  }

  /** In Obsidian, without the helenite module: one settings-style row per pair. */
  private drawPlain(root: HTMLElement): void {
    new Setting(root).setName('Duplicate meetings').setHeading().addExtraButton((b) => b.setIcon('refresh-cw').setTooltip('Scan again').onClick(() => void this.refresh()));
    if (this.error) {
      root.createDiv({ cls: 'setting-item-description', text: `Could not look for duplicates: ${this.error}` });
      return;
    }
    if (!this.pairs) {
      root.createDiv({ cls: 'setting-item-description', text: 'Looking for duplicate meetings…' });
      return;
    }
    if (!this.pairs.length) root.createDiv({ cls: 'setting-item-description', text: 'No duplicate meeting notes found.' });
    for (const p of this.pairs) {
      new Setting(root)
        .setName(`${p.titles[0]}  ·  ${p.titles[1]}`)
        .setDesc(`${p.date}: ${reasonText(p)}`)
        .addButton((b) => b.setButtonText('Open both').onClick(() => (this.open(p.a, true), this.open(p.b, true))))
        .addButton((b) => b.setButtonText('Keep separate').onClick(() => void this.doKeep(p)))
        .addButton((b) => b.setButtonText('Merge').setCta().onClick(() => void this.doMerge(p)));
    }
  }
}
