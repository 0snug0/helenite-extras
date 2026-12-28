// The Changes view. The picked copy is its state, so Back and Forward walk from one copy to the next.
import { ItemView, setIcon, setTooltip, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { existsSync } from 'fs';
import { basename } from 'path';
import { runCommand, type Run } from '../../worktrees/src/run';
import { isClosed, ticketsOf, type Ticket, type Tickets } from '../../worktrees/src/sort';
import { readChanges, readLines, type Changes, type FileChange, type Kind } from './changes';
import { Check, runUntil } from './check';
import { message, type CommentStore, type Draft } from './comments';
import { labels, listCopies, pool, type Copy } from './copies';
import { drawPlaces, drawSummary } from './elsewhere';
import type { Line } from './lines';
import { FileNotes, keepFocus, type NotesHost } from './notes';
import { inOrder, NOTHING, summary, type Shared } from './shared';

export const VIEW_TYPE = 'changes';
/** How many files are drawn at first; a button under them draws as many again. */
const FILES = 200;
/** How long the files wait for the check for others who change them, in ms, so the marks seldom come in after them. */
const WAIT = 300;

export interface ViewHost {
  root(): string;
  tickets(): Tickets | null;
  comments: CommentStore;
  /** The worktrees whose comments are on their way to a ticket. */
  sending: Set<string>;
  /** Whether the work queue can take a comment. */
  canReply(): boolean;
  /** Puts a comment on a ticket. Gives a note when it is saved but its session was not reached; rejects when it is not saved. */
  reply(id: string, text: string): Promise<string | null>;
  /** Draws the comments of a worktree again, in every view. */
  commentsChanged(path: string): void;
}

/** An open file's lines, null when it is not text after all, or why they could not be read. */
type Lines = Line[] | null | string;
/** What is kept of a copy while another one is shown. */
interface Kept {
  open: Set<string>;
  scroll: number;
  limit: number;
}
/** What is on show. */
type Files = { is: 'files'; copy: Copy; changes: Changes; lines: Map<string, Lines>; shared: Shared };
type Shown = { is: 'loading' | 'gone' | 'no-git' | 'none' } | { is: 'error'; error: string } | Files;

/** Whether two readings found the same, by the lines of the files open in either. */
function same(a: Files, b: Files): boolean {
  const lines = (f: Files) => JSON.stringify([...f.lines].sort(([x], [y]) => (x < y ? -1 : 1)));
  return a.copy.path === b.copy.path && JSON.stringify([a.changes, a.shared]) === JSON.stringify([b.changes, b.shared]) && lines(a) === lines(b);
}

const ICON: Record<Kind, { icon: string; label: string }> = {
  new: { icon: 'file-plus', label: 'New' },
  changed: { icon: 'file-pen', label: 'Changed' },
  deleted: { icon: 'file-minus', label: 'Deleted' },
  renamed: { icon: 'file-symlink', label: 'Renamed' },
};
const many = (n: number, one: string) => `${n.toLocaleString('en')} ${one}${n === 1 ? '' : 's'}`;
export const counts = (added: number, removed: number) => [added && `+${added.toLocaleString('en')}`, removed && `−${removed.toLocaleString('en')}`].filter(Boolean).join(' ');
const words = (e: unknown) => (e instanceof Error ? e.message : String(e));

export class ChangesView extends ItemView {
  /** The folder of the picked copy; until one is picked, the first of the list once that is read. */
  private copy = '';
  /** The key of a file to open and scroll to once the files are drawn. */
  private goal = '';
  private copies: Copy[] = [];
  private shown: Shown = { is: 'loading' };
  private kept = new Map<string, Kept>();
  private topEl: HTMLElement | null = null;
  private bodyEl: HTMLElement | null = null;
  private topDrawn = '';
  /** The boxes that were opened, by worktree. */
  private drafts = new Map<string, Draft[]>();
  /** The comments of each file that is drawn open, by its key. */
  private notes = new Map<string, FileNotes>();
  /** The ticket the files are drawn for, so their comment buttons come and go with it. */
  private drawnFor = '';
  /** Ends the reading under way. */
  private reading: AbortController | null = null;
  /** Looks for who else changes the files. It can go on after the reading. */
  private check = new Check(() => this.host.tickets());
  /** The check of the last reading, when the files did not wait for it. */
  private late: Promise<Shared | null> | null = null;

  constructor(leaf: WorkspaceLeaf, private host: ViewHost) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE;
  }
  getDisplayText(): string {
    return 'Changes';
  }
  getIcon(): string {
    return 'file-diff';
  }

  getState(): Record<string, unknown> {
    return { ...(this.copy ? { copy: this.copy } : {}), ...(this.goal ? { file: this.goal } : {}) };
  }

  async setState(state: any, result: ViewStateResult): Promise<void> {
    const copy = typeof state?.copy === 'string' ? state.copy : '';
    const goal = typeof state?.file === 'string' ? state.file : '';
    if (copy && (copy !== this.copy || goal)) {
      this.goal = goal;
      if (copy !== this.copy) {
        this.keepScroll();
        this.copy = copy;
        this.shown = { is: 'loading' };
        this.draw();
      }
      this.readAgain();
    }
    result.history = true;
    await super.setState(state, result);
  }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.addClass('changes-view');
    this.topEl = this.contentEl.createDiv({ cls: 'changes-top' });
    this.bodyEl = this.contentEl.createDiv({ cls: 'changes-body' });
    this.topDrawn = '';
    this.draw();
    this.readAgain();
  }

  async onClose(): Promise<void> {
    this.reading?.abort();
    this.check.stop();
    this.reading = null;
    this.topEl = this.bodyEl = null;
  }

  ticketsChanged(): void {
    this.checkAgain();
    if (this.shown.is !== 'files' || (this.ticket()?.id ?? '') === this.drawnFor) return this.drawTop();
    this.keepScroll();
    this.draw();
  }

  commentsChanged(path: string): void {
    if (this.shown.is !== 'files' || this.shown.copy.path !== path || !this.bodyEl) return;
    keepFocus(this.bodyEl, () => this.drawNotes());
    this.drawTop();
  }

  private drawNotes(): void {
    for (const notes of [...this.notes.values()]) notes.draw();
  }

  /** The ticket comments on the copy on show go to, or null: the project itself, no open ticket, or no work queue. */
  private ticket(): Ticket | null {
    if (this.shown.is !== 'files' || this.shown.copy.project || !this.host.canReply()) return null;
    const ticket = ticketsOf(this.shown.copy.name, this.host.tickets())[0];
    return ticket && !isClosed(ticket) ? ticket : null;
  }

  private async send(path: string, ticket: string): Promise<void> {
    const { host } = this;
    const sent = host.comments.of(path);
    if (!sent.length || host.sending.has(path)) return;
    host.sending.add(path);
    host.commentsChanged(path);
    try {
      const note = await host.reply(ticket, message(sent));
      host.comments.remove(path, sent);
      if (note) ui.notice(note, { timeoutMs: 15_000 });
      else ui.notice(`${many(sent.length, 'comment')} sent to ${ticket}.`, { kind: 'success' });
    } catch (e) {
      ui.notice(`Could not send the comments, so they are still here. ${words(e)}`, { kind: 'error', timeoutMs: 15_000 });
    } finally {
      host.sending.delete(path);
      host.commentsChanged(path);
    }
  }

  private keptOf(path: string): Kept | undefined {
    return this.kept.get(path);
  }

  private keepScroll(): void {
    const kept = this.shown.is === 'files' && this.keptOf(this.shown.copy.path);
    if (kept && this.bodyEl) kept.scroll = this.bodyEl.scrollTop;
  }

  /** Reads everything again. What is on show stays until the new reading is complete. */
  private readAgain(): void {
    this.reading?.abort();
    this.check.stop();
    const mine = (this.reading = new AbortController());
    const run = runUntil(mine.signal);
    this.drawTop();
    // Restored with the window: the tickets are known once the layout is back.
    this.app.workspace.onLayoutReady(async () => {
      if (mine.signal.aborted) return;
      const next = await this.read(run).catch((e: unknown): Shown => (this.copy && !existsSync(this.copy) ? { is: 'gone' } : { is: 'error', error: words(e) }));
      if (mine.signal.aborted) return;
      this.reading = null;
      this.keepScroll();
      // Nothing to draw again: what is open, selected and scrolled to stays as it is, also a file that is being opened.
      if (!this.goal && next.is === 'files' && this.shown.is === 'files' && same(this.shown, next)) this.drawTop();
      else {
        this.hold(() => {
          this.shown = next;
          this.draw();
        });
      }
      void this.late?.then((shared) => this.mark(shared));
      this.checkAgain();
    });
  }

  /** Checks again when tickets were finished, started or read since the last check. */
  private checkAgain(): void {
    const { shown } = this;
    if (this.reading || shown.is !== 'files' || !this.check.stale(shown.copy, this.copies)) return;
    void this.check.start(shown.copy, shown.changes, this.copies).then((shared) => this.mark(shared));
  }

  /** Marks the files that are on show already. */
  private mark(shared: Shared | null): void {
    const { shown } = this;
    if (!shared || shown.is !== 'files' || JSON.stringify(shown.shared) === JSON.stringify(shared)) return;
    this.keepScroll();
    this.hold(() => {
      shown.shared = shared;
      this.draw();
    });
  }

  /** Runs `draw`, and keeps the files in sight where they are when others come before them. Not when nothing was scrolled, or a file was asked for. */
  private hold(draw: () => void): void {
    const body = this.bodyEl;
    const top = () => body!.getBoundingClientRect().top;
    const marked = (key: string) => this.shown.is === 'files' && !!this.shown.shared.files[key];
    const rows = body && body.scrollTop > 0 && !this.goal ? Array.from(body.querySelectorAll<HTMLElement>('[data-file]')).filter((el) => el.getBoundingClientRect().bottom > top()) : [];
    const was = rows.map((el) => ({ key: el.dataset.file!, at: el.getBoundingClientRect().top - top(), marked: marked(el.dataset.file!) }));
    draw();
    // One that got or lost its mark went to another place itself.
    const still = was.find((r) => r.marked === marked(r.key) && this.fileEl(r.key));
    if (still) body!.scrollTop += this.fileEl(still.key)!.getBoundingClientRect().top - top() - still.at;
  }

  private fileEl = (key: string) => this.bodyEl?.querySelector<HTMLElement>(`[data-file="${CSS.escape(key)}"]`) ?? null;

  private async read(run: Run): Promise<Shown> {
    const listed = await listCopies(run, this.host.root());
    if ('noGit' in listed) return { is: 'no-git' };
    if ('error' in listed) return { is: 'error', error: listed.error };
    this.copies = listed.list;
    if (!this.copy) this.copy = listed.list[0]?.path ?? '';
    if (!this.copy) return { is: 'none' };
    const copy = listed.list.find((c) => c.path === this.copy);
    if (!copy) return { is: 'gone' };
    const changes = await readChanges(run, copy, listed.list);
    const check = this.check.start(copy, changes, this.copies);
    const before = this.shown.is === 'files' && this.shown.copy.path === copy.path ? this.shown.shared : NOTHING;
    const found = await Promise.race([check, new Promise<null>((done) => setTimeout(done, WAIT, null))]);
    // It takes longer: the files are shown meanwhile, and marked when it is done.
    this.late = found ? null : check;
    const shared = found ?? before;
    const first = inOrder(changes.files, shared).find((f) => !f.closed);
    const goal = changes.files.find((f) => f.key === this.goal);
    // The first file starts open, or the one that was asked for, and so does each with a comment that is not sent yet.
    if (!this.kept.has(copy.path) && (goal ?? first)) {
      const noted = this.host.comments.of(copy.path).map((c) => c.key);
      this.kept.set(copy.path, { open: new Set([(goal ?? first)!.key, ...noted]), scroll: 0, limit: FILES });
    } else if (goal) this.keptOf(copy.path)?.open.add(goal.key);
    const lines = new Map<string, Lines>();
    // Files can be opened and closed while this reads, so it looks again until it has every open one.
    const isOpen = (key: string) => !!this.keptOf(copy.path)?.open.has(key);
    for (;;) {
      const missing = changes.files.filter((f) => !f.closed && isOpen(f.key) && !lines.has(f.key));
      if (!missing.length) break;
      await pool(missing, 8, async (f) => {
        lines.set(f.key, await readLines(run, copy, changes.base, f).catch(words));
      });
    }
    for (const key of lines.keys()) if (!isOpen(key)) lines.delete(key);
    return { is: 'files', copy, changes, lines, shared };
  }

  private draw(): void {
    const body = this.bodyEl;
    if (!body) return;
    this.drawTop();
    const { shown } = this;
    const focused = (body.ownerDocument.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-file]')?.dataset.file;
    // How far "Show more lines" was followed in each open file.
    const drawn = new Map(Array.from(body.querySelectorAll<HTMLElement>('[data-file]')).map((el) => [el.dataset.file!, el.querySelectorAll('.hel-diff-line, .hel-diff-gap').length]));
    this.drawnFor = this.ticket()?.id ?? '';
    const back = keepFocus(body, () => this.drawBody(body, drawn));
    if (focused && !back) body.querySelector<HTMLElement>(`[data-file="${CSS.escape(focused)}"] .hel-card-head`)?.focus({ preventScroll: true });
    if (shown.is === 'loading' || !this.goal) return;
    const goal = this.fileEl(this.goal);
    this.goal = '';
    if (!goal) return;
    body.scrollTop += goal.getBoundingClientRect().top - body.getBoundingClientRect().top;
    goal.querySelector<HTMLElement>('.hel-card-head')?.focus({ preventScroll: true });
  }

  private drawBody(body: HTMLElement, drawn: ReadonlyMap<string, number>): void {
    const { shown } = this;
    body.empty();
    this.notes.clear();
    if (shown.is === 'files') this.drawLost(body, shown);
    if (shown.is === 'loading') ui.loadingState(body, 'Reading the changes…');
    else if (shown.is === 'no-git') ui.emptyState(body, 'This project is not in a git repository.');
    else if (shown.is === 'none') ui.emptyState(body, 'This repository has no files checked out.');
    else if (shown.is === 'gone') ui.emptyState(body, this.copies.length ? 'This worktree is no longer there. Pick another one above.' : 'This worktree is no longer there.');
    else if (shown.is === 'error') ui.errorState(body, `Could not read the changes. ${shown.error}`, () => this.readAgain());
    else if (shown.is === 'files' && !shown.changes.files.length) ui.emptyState(body, 'No changes yet.');
    else if (shown.is === 'files') {
      this.drawFiles(body, 0, drawn);
      body.scrollTop = this.keptOf(shown.copy.path)?.scroll ?? 0;
    }
  }

  private notesHost(path: string): NotesHost {
    const { host } = this;
    if (!this.drafts.has(path)) this.drafts.set(path, []);
    return {
      comments: () => host.comments.of(path),
      drafts: this.drafts.get(path)!,
      can: !!this.drawnFor,
      put: (c) => host.comments.put(path, c),
      remove: (c) => host.comments.remove(path, [c]),
      redraw: () => this.drawNotes(),
    };
  }

  /** The comments on files that are not among the changes any more, or have no lines now: each under its file's path. */
  private drawLost(body: HTMLElement, { copy, changes }: Files): void {
    const there = new Set(changes.files.filter((f) => !f.closed).map((f) => f.key));
    const host = this.notesHost(copy.path);
    const lost = new Map([...host.comments(), ...host.drafts.filter((d) => d.open)].filter((a) => !there.has(a.key)).map((a) => [a.key, a.path]));
    for (const [key, path] of lost) {
      const card = ui.card(body, { compact: true, title: path });
      card.el.addClass('changes-gone');
      const notes = new FileNotes(host, { key, path }, [], card.body.createDiv({ cls: 'changes-top-notes' }), () => {
        card.el.remove();
        this.notes.delete(key);
      });
      this.notes.set(key, notes);
      notes.draw();
    }
  }

  private drawTop(): void {
    const top = this.topEl;
    if (!top) return;
    const { shown, copies, copy } = this;
    const git = shown.is !== 'no-git';
    const names = labels(git ? copies : [], this.host.tickets());
    // The one on show may have gone since it was picked.
    if (git && copy && !names.has(copy)) names.set(copy, basename(copy));
    const busy = !!this.reading;
    const ticket = this.ticket();
    const unsent = ticket ? this.host.comments.of(copy).length : 0;
    const sending = this.host.sending.has(copy);
    const also = shown.is === 'files' ? summary(shown.shared, copies, this.host.tickets()) : '';
    const drawn = JSON.stringify([shown.is, also, [...names], copy, busy, unsent, sending, ticket?.id, shown.is === 'files' && [shown.changes.files.length, shown.changes.added, shown.changes.removed, shown.changes.commits]]);
    if (drawn === this.topDrawn) return;
    this.topDrawn = drawn;
    const focused = (top.ownerDocument.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-changes-focus]')?.dataset.changesFocus;
    top.empty();
    const bar = top.createDiv({ cls: 'changes-bar' });
    if (names.size) {
      const pick = ui.dropdown(bar, {
        options: [...names].map(([value, text]) => ({ value, text })),
        value: copy,
        label: 'Copy of the project',
        compact: true,
        onChange: (path) => void this.leaf.setViewState({ type: VIEW_TYPE, active: true, state: { copy: path } }),
      });
      pick.el.dataset.changesFocus = 'copy';
      setTooltip(pick.el, names.get(copy) ?? '');
    }
    const again = ui.button(bar, { variant: 'icon', icon: 'refresh-cw', label: 'Read again', disabled: busy, onClick: () => this.readAgain() });
    again.el.addClass('changes-again');
    again.el.dataset.changesFocus = 'again';
    if (ticket && unsent) {
      const label = `Send ${many(unsent, 'comment')} to ${ticket.id}`;
      const send = ui.button(bar, { variant: 'primary', icon: 'send', text: unsent.toLocaleString('en'), label, onClick: () => void this.send(copy, ticket.id) });
      send.el.addClass('changes-send');
      send.el.dataset.changesFocus = 'send';
      setTooltip(send.el, label);
      send.setBusy(sending);
    }
    if (shown.is === 'files' && shown.changes.files.length) {
      const { files, added, removed, commits } = shown.changes;
      const sum = top.createDiv({ cls: 'changes-sum' });
      const own = !shown.copy.project && commits === null ? 'not committed' : commits ? many(commits, 'commit') : '';
      for (const text of [many(files.length, 'file'), counts(added, removed), own]) if (text) sum.createSpan({ text });
    }
    if (also && shown.is === 'files') drawSummary(top, also, shown.shared.unread.map((p) => names.get(p) ?? basename(p)));
    if (focused) (top.querySelector<HTMLElement>(`[data-changes-focus="${focused}"]`) ?? again.el).focus({ preventScroll: true });
  }

  private drawFiles(body: HTMLElement, from: number, drawn: ReadonlyMap<string, number>): void {
    if (this.shown.is !== 'files') return;
    const { copy, changes, shared } = this.shown;
    const kept = this.keptOf(copy.path);
    const files = inOrder(changes.files, shared);
    const to = Math.max(kept?.limit ?? FILES, files.findLastIndex((f) => f.key === this.goal || kept?.open.has(f.key)) + 1);
    for (const file of files.slice(from, to)) this.drawFile(body, file, drawn.get(file.key) ?? 0);
    const left = files.length - to;
    if (left <= 0) return;
    const more = ui.button(body, {
      text: `Show ${many(Math.min(FILES, left), 'more file')}`,
      icon: 'chevron-down',
      onClick: () => {
        more.el.remove();
        if (kept) kept.limit = to + FILES;
        this.drawFiles(body, to, new Map());
        // The button that had the focus is gone: the first file it brought takes it.
        body.querySelectorAll<HTMLElement>('[data-file] > .hel-card-head')[to]?.focus({ preventScroll: true });
      },
    });
    more.el.addClass('changes-more');
  }

  private drawFile(body: HTMLElement, file: FileChange, drawn: number): void {
    if (this.shown.is !== 'files') return;
    const { shown } = this;
    const lines = shown.lines.get(file.key);
    const card = ui.disclosure(body, {
      title: file.path,
      compact: true,
      summary: file.closed ?? counts(file.added, file.removed),
      open: lines !== undefined,
      onToggle: (open) => void (file.closed || toggle(open)),
    });
    card.el.dataset.file = file.key;
    const { icon, label } = ICON[file.kind];
    const says = file.from ? `Renamed from ${file.from}` : label;
    const sign = card.lead.createSpan({ attr: { role: 'img', 'aria-label': says } });
    setIcon(sign, icon);
    setTooltip(sign, says);
    const places = shown.shared.files[file.key];
    if (places) drawPlaces(card.head, file.key, places, this.copies, this.host.tickets(), ({ copy, key }) => void this.leaf.setViewState({ type: VIEW_TYPE, active: true, state: { copy, file: key } }));
    if (file.closed) {
      // Nothing to open, so its head is not a button.
      card.el.addClass('changes-closed');
      for (const a of ['role', 'tabindex', 'aria-expanded', 'aria-controls']) card.head.removeAttribute(a);
      return;
    }
    const fill = (got: Lines) => {
      card.body.empty();
      const top = card.body.createDiv({ cls: 'changes-top-notes' });
      const notes = new FileNotes(this.notesHost(shown.copy.path), file, Array.isArray(got) ? got : [], top);
      this.notes.set(file.key, notes);
      notes.draw();
      if (typeof got === 'string') return void ui.errorState(card.body, got, undefined, { variant: 'inline' });
      if (file.from) card.body.createDiv({ cls: 'changes-note', text: `Renamed from ${file.from}` });
      if (got?.some((l) => l.kind !== 'gap')) ui.diff(card.body.createDiv({ cls: 'changes-code' }), got, { label: `Changed lines, ${file.path}`, limit: Math.max(200, drawn, notes.reach()), ...notes.options() });
      else if (!file.from) card.body.createDiv({ cls: 'changes-note', text: got === null ? 'Not text' : file.kind === 'changed' ? 'No lines changed.' : 'This file is empty.' });
    };
    if (lines !== undefined) fill(lines);
    const toggle = async (open: boolean): Promise<void> => {
      const keep = this.keptOf(shown.copy.path);
      card.setOpen(open);
      if (!open) {
        keep?.open.delete(file.key);
        shown.lines.delete(file.key);
        return;
      }
      keep?.open.add(file.key);
      card.body.empty();
      ui.loadingState(card.body, 'Reading the lines…');
      const got = await readLines(runCommand, shown.copy, shown.changes.base, file).catch(words);
      // Closed, or read again, meanwhile.
      if (this.shown !== shown || !keep?.open.has(file.key)) return;
      // The whole worktree went away while it was on show.
      if (typeof got === 'string' && !existsSync(shown.copy.path)) return this.readAgain();
      shown.lines.set(file.key, got);
      // The files were drawn again meanwhile, without this one's lines.
      if (!card.el.isConnected) return this.draw();
      fill(got);
    };
  }
}
