// The search pane: the box and its icons stay at the top, the results scroll under them.
import { ItemView, Keymap, setTooltip, type PaneType, type TFile, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { compile, parseQuery, type Matcher } from './query';
import { drawParts, drawSaid, onPress } from './said';
import { isSession, matches, MAX_CONVERSATIONS, nothingFound, pickNotes, runSearch, summary, type NoteHit } from './search';
import type { Message } from './transcript';

export const VIEW_TYPE = 'search';
/** Lines drawn for one note before "Show more", so a common word in long notes stays quick to draw. */
const LINES = 20;
/** The last results stay up this long while the next search runs, so typing does not flicker. */
const HOLD = 200;

export interface SearchHost {
  sessions: boolean;
  setSessions(on: boolean): Promise<void>;
  /** What was said in the session a note is about. Empty when it has no conversation that can be read. */
  conversation(note: TFile, signal: AbortSignal): Promise<Message[]>;
  hasConversation(note: TFile): boolean;
  /** Resumes a session note's session; null when it cannot be resumed. */
  resumer(note: TFile): (() => void) | null;
}

export class SearchView extends ItemView {
  private query = '';
  private matchCase = false;
  private hits: NoteHit<TFile>[] = [];
  private collapsed = new Set<string>();
  private limited = false;
  /** There are more sessions than have their conversation read. */
  private older = false;
  private match: Matcher = compile(parseQuery(''));
  /** The messages shown whole. */
  private opened = new Set<Message>();
  private run: AbortController | null = null;
  private scroll = 0;
  private topEl!: HTMLElement;
  private bodyEl!: HTMLElement;
  private groupsEl: HTMLElement | null = null;
  private box: HTMLInputElement | null = null;
  private iconsEl!: HTMLElement;

  constructor(leaf: WorkspaceLeaf, private host: SearchHost) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE;
  }
  getDisplayText(): string {
    return 'Search';
  }
  getIcon(): string {
    return 'search';
  }

  getState(): Record<string, unknown> {
    return { query: this.query, matchCase: this.matchCase };
  }

  async setState(state: any, result: ViewStateResult): Promise<void> {
    if (typeof state?.matchCase === 'boolean') this.matchCase = state.matchCase;
    if (typeof state?.query === 'string') this.query = state.query;
    if (this.box) this.showQuery();
    await super.setState(state, result);
  }

  getEphemeralState(): Record<string, unknown> {
    return { ...(super.getEphemeralState() as object), scroll: this.bodyEl?.scrollTop ?? 0 };
  }

  setEphemeralState(state: any): void {
    super.setEphemeralState(state);
    if (typeof state?.scroll !== 'number') return;
    this.scroll = state.scroll;
    if (!this.run) this.restoreScroll();
  }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.addClass('search-view');
    this.topEl = this.contentEl.createDiv({ cls: 'search-view-top' });
    this.bodyEl = this.contentEl.createDiv({ cls: 'search-view-body' });
    this.drawTop();
    // Opened by its tab with nothing typed yet: the cursor goes in the box.
    this.registerEvent(this.app.workspace.on('active-leaf-change', (leaf) => {
      if (leaf === this.leaf && !this.query && this.app.workspace.layoutReady) this.focusBox();
    }));
    if (this.query) this.search();
  }

  async onClose(): Promise<void> {
    this.run?.abort();
  }

  /** Fills the box and searches. Helenite's address bar calls this for "Search notes for …". */
  setQuery(query: string): void {
    this.query = query;
    this.showQuery();
    this.focusBox();
  }

  focusBox(): void {
    this.box?.focus();
    this.box?.select();
  }

  /** Searches again with the same words. */
  refresh(): void {
    this.drawIcons();
    this.search();
  }

  /** Draws the box again rather than setting its value, so its clear button matches. */
  private showQuery(): void {
    this.drawTop();
    this.search();
  }

  private drawTop(): void {
    this.topEl.empty();
    this.box = ui.searchInput(this.topEl, {
      placeholder: 'Search notes',
      value: this.query,
      onSearch: (q) => {
        this.query = q;
        this.app.workspace.requestSaveLayout();
        this.search();
      },
    });
    // The box waits a moment before it searches; the search in progress stops at the first key.
    this.box.addEventListener('input', () => this.run?.abort());
    this.iconsEl = this.topEl.createDiv({ cls: 'search-view-icons' });
    this.drawIcons();
  }

  private drawIcons(): void {
    this.iconsEl.empty();
    ui.button(this.iconsEl, {
      variant: 'icon', icon: 'case-sensitive', label: 'Match case', pressed: this.matchCase,
      onClick: () => {
        this.matchCase = !this.matchCase;
        this.app.workspace.requestSaveLayout();
        this.refresh();
      },
    });
    ui.button(this.iconsEl, {
      variant: 'icon', icon: 'messages-square', label: 'Include agent sessions', pressed: this.host.sessions,
      onClick: () => void this.host.setSessions(!this.host.sessions),
    });
    const folded = this.allCollapsed();
    ui.button(this.iconsEl, {
      variant: 'icon', icon: folded ? 'chevrons-up-down' : 'chevrons-down-up', label: folded ? 'Expand all' : 'Collapse all', disabled: !this.hits.length,
      onClick: () => {
        this.collapsed = new Set(folded ? [] : this.hits.map((h) => h.note.path));
        this.drawIcons();
        this.drawResults();
      },
    });
  }

  private allCollapsed(): boolean {
    return this.hits.length > 0 && this.hits.every((h) => this.collapsed.has(h.note.path));
  }

  private search(): void {
    this.run?.abort();
    const query = parseQuery(this.query, this.matchCase);
    if (!query.terms.length) {
      this.run = null;
      this.reset();
      this.drawIcons();
      return;
    }
    const run = (this.run = new AbortController());
    const all = this.app.vault.getMarkdownFiles();
    const notes = pickNotes(all, this.host.sessions);
    const talks = notes.filter((n) => isSession(n) && this.host.hasConversation(n));
    const read = new Set(talks.slice(0, MAX_CONVERSATIONS));
    let fresh = false;
    /** Takes the last search's results away, once. */
    const start = () => {
      if (fresh) return;
      fresh = true;
      this.reset();
      this.match = compile(query);
      this.older = talks.length > read.size;
    };
    const wait = window.setTimeout(() => {
      if (run.signal.aborted || fresh) return;
      start();
      ui.loadingState(this.bodyEl, 'Searching…', { delayMs: 0 });
    }, HOLD);
    void runSearch({
      notes,
      query,
      read: (file) => this.app.vault.cachedRead(file),
      conversation: async (file) => (read.has(file) ? this.host.conversation(file, run.signal) : []),
      signal: run.signal,
      onHits: (hits) => {
        start();
        this.hits.push(...hits);
        this.addGroups(hits);
      },
    }).then((outcome) => {
      if (!outcome) return;
      start();
      this.run = null;
      this.limited = outcome.limited;
      if (this.hits.length) this.drawSummary();
      else {
        this.bodyEl.empty();
        ui.emptyState(this.bodyEl, nothingFound(query, !this.host.sessions && all.some(isSession), this.older));
      }
      this.drawIcons();
      this.restoreScroll();
    }).finally(() => window.clearTimeout(wait));
  }

  private restoreScroll(): void {
    if (this.scroll) this.bodyEl.scrollTop = this.scroll;
    this.scroll = 0;
  }

  private reset(): void {
    this.hits = [];
    this.limited = false;
    this.older = false;
    this.opened.clear();
    this.groupsEl = null;
    this.bodyEl.empty();
    this.bodyEl.scrollTop = 0;
  }

  private drawResults(): void {
    const top = this.bodyEl.scrollTop;
    this.groupsEl = null;
    this.bodyEl.empty();
    this.addGroups(this.hits);
    this.bodyEl.scrollTop = top;
  }

  private drawSummary(): void {
    this.bodyEl.querySelector('.search-view-summary')?.setText(summary(this.hits, this.limited, this.older));
  }

  private addGroups(hits: NoteHit<TFile>[]): void {
    if (!this.groupsEl) {
      this.bodyEl.empty();
      this.bodyEl.createDiv({ cls: 'search-view-summary', attr: { role: 'status' } });
      this.groupsEl = this.bodyEl.createDiv();
    }
    for (const hit of hits) this.drawGroup(this.groupsEl, hit);
    this.drawSummary();
  }

  private drawGroup(parent: HTMLElement, hit: NoteHit<TFile>): void {
    const { path, basename } = hit.note;
    const drawLines = (body: HTMLElement) => {
      if (!body.childElementCount) this.drawLines(body, hit, LINES);
    };
    const { el, body } = ui.listGroup(parent, {
      title: basename,
      count: matches(hit),
      collapsed: this.collapsed.has(path),
      onToggle: (collapsed) => {
        if (collapsed) this.collapsed.add(path);
        else this.collapsed.delete(path);
        drawLines(body);
        this.drawIcons();
      },
    });
    setTooltip(el.querySelector<HTMLElement>('.hel-list-group-header')!, path);
    if (!this.collapsed.has(path)) drawLines(body);
  }

  private drawLines(body: HTMLElement, hit: NoteHit<TFile>, max: number): void {
    const { note, lines, said } = hit;
    body.empty();
    for (const line of lines.slice(0, max)) {
      const row = body.createDiv({ cls: 'search-view-hit', attr: { role: 'button', tabindex: '0' } });
      drawParts(row, line.parts);
      const open = (evt: MouseEvent | KeyboardEvent) => void this.openNote(note, Keymap.isModEvent(evt), line.line);
      onPress(row, open);
      row.addEventListener('auxclick', (evt) => void (evt.button === 1 && open(evt)));
    }
    let left = max - lines.length;
    for (const one of said) {
      if (left <= 0) break;
      drawSaid(body, one, {
        max: left,
        open: this.opened.has(one.message),
        onToggle: (open) => void (open ? this.opened.add(one.message) : this.opened.delete(one.message)),
        mark: this.match.mark,
        openNote: (pane) => void this.openNote(note, pane),
        resume: this.host.resumer(note) ?? undefined,
      });
      left -= one.lines.length;
    }
    const total = matches(hit);
    if (total <= max) return;
    const more = body.createDiv({ cls: 'search-view-more' });
    ui.button(more, { variant: 'link', text: `Show ${total - max} more`, onClick: () => this.drawLines(body, hit, Infinity) });
  }

  private async openNote(note: TFile, pane: PaneType | boolean, line?: number): Promise<void> {
    if (!this.app.vault.getAbstractFileByPath(note.path)) {
      ui.notice(`${note.path} is no longer in the project.`, { kind: 'error' });
      return;
    }
    await this.app.workspace.getLeaf(pane).openFile(note, { active: true, ...(line === undefined ? {} : { eState: { line } }) });
  }
}
