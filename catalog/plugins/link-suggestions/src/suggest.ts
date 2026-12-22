// The list itself: opens after `[[`, offers notes, then a note's headings after `#`, and writes the link.
import { EditorSuggest, type App, type Editor, type EditorPosition, type EditorSuggestContext, type EditorSuggestTriggerInfo, type TFile } from 'obsidian';
import { candidate, candidates } from './candidates';
import { headingTarget, insertion, shownText } from './insert';
import { matchHeadings, matchNotes, type HeadingRow, type Row } from './match';
import { drawHeading, drawNote } from './rows';
import { linkQuery, type LinkQuery } from './trigger';

export type Item = Row | (HeadingRow & { kind: 'heading'; note: string });

const WIDTH = 420;
const GAP = 4;

export class LinkSuggest extends EditorSuggest<Item> {
  private query: LinkQuery | null = null;

  constructor(app: App) {
    super(app);
    this.limit = 30;
    this.box?.classList.add('link-suggest');
    // `#` and `|` take the chosen note and carry on: its headings, or the text to show.
    for (const key of ['#', '|']) {
      for (const modifiers of [[], ['Shift']] as const) {
        this.scope.register([...modifiers], key, () => (this.extend(key) ? false : undefined));
      }
    }
  }

  /** The floating box: on every suggest, but not in Obsidian's types. */
  private get box(): HTMLElement | undefined {
    return (this as unknown as { suggestEl?: HTMLElement }).suggestEl;
  }

  onTrigger(cursor: EditorPosition, editor: Editor, _file: TFile | null): EditorSuggestTriggerInfo | null {
    const query = linkQuery((n) => editor.getLine(n), cursor.line, cursor.ch);
    this.query = query;
    return query && { start: { line: cursor.line, ch: query.start }, end: cursor, query: query.text };
  }

  getSuggestions(context: EditorSuggestContext): Item[] {
    const query = this.query;
    if (!query) return [];
    const heading = query.mode === 'heading';
    this.setInstructions(
      heading
        ? [{ command: '↵', purpose: 'link to heading' }, { command: 'esc', purpose: 'close' }]
        : [{ command: '↵', purpose: 'link' }, { command: '#', purpose: 'heading' }, { command: '|', purpose: 'shown text' }],
    );
    if (!heading) return matchNotes(candidates(this.app), query.word, this.limit);
    const file = this.target(query.note, context.file);
    if (!file) return [];
    const headings = this.app.metadataCache.getFileCache(file)?.headings ?? [];
    const note = candidate(this.app, file).name;
    return matchHeadings(headings, query.word, this.limit).map((row) => ({ ...row, kind: 'heading' as const, note }));
  }

  renderSuggestion(item: Item, el: HTMLElement): void {
    if (item.kind === 'heading') drawHeading(el, item, item.note);
    else drawNote(el, item);
  }

  selectSuggestion(item: Item, _evt: MouseEvent | KeyboardEvent): void {
    const context = this.context;
    const query = this.query;
    if (!context || !query) return;
    const link = item.kind === 'heading' ? `${query.note}#${headingTarget(item.heading)}` : this.linkTo(item, context.file);
    this.write(context, link);
    this.close();
  }

  /** Puts the list inside the editor's pane: narrowed to it, and moved back in from its right edge. */
  showSuggestions(items: Item[]): void {
    const pane = (this.context?.editor as unknown as { cm?: { dom: HTMLElement } } | undefined)?.cm?.dom.getBoundingClientRect();
    const el = this.box;
    if (el && pane?.width) el.style.width = `${Math.min(WIDTH, pane.width - GAP * 2)}px`;
    (EditorSuggest.prototype as unknown as { showSuggestions(v: Item[]): void }).showSuggestions.call(this, items);
    if (!el || !pane?.width || !el.style.left) return;
    const max = pane.right - GAP - el.getBoundingClientRect().width;
    el.style.left = `${Math.max(pane.left + GAP, Math.min(parseFloat(el.style.left), max))}px`;
  }

  private target(name: string, source: TFile | null): TFile | null {
    return name ? this.app.metadataCache.getFirstLinkpathDest(name, source?.path ?? '') : source;
  }

  /** The shortest unique name, then `|` and the alias or a session's title. */
  private linkTo(row: Row, source: TFile | null): string {
    const file = this.app.vault.getAbstractFileByPath(row.candidate.path) as TFile;
    const name = this.app.metadataCache.fileToLinktext(file, source?.path ?? '');
    const shown = row.kind === 'note' ? '' : shownText(row.title);
    return shown && shown !== name ? `${name}|${shown}` : name;
  }

  private write(context: EditorSuggestContext, link: string): void {
    const { editor, start, end } = context;
    const done = insertion(link, editor.getLine(end.line).slice(end.ch));
    const cursor = { line: start.line, ch: start.ch + done.cursor };
    editor.transaction({ changes: [{ from: start, to: { line: end.line, ch: end.ch + done.eat }, text: done.text }], selection: { from: cursor } });
  }

  /** `#` or `|` with a note chosen. False lets the key type as usual. */
  private extend(key: string): boolean {
    const context = this.context;
    const query = this.query;
    const item = (this as unknown as { suggestions: { values: Item[]; selectedItem: number } }).suggestions;
    const row = item.values[item.selectedItem];
    if (!context || !query || query.mode !== 'note' || !row || row.kind === 'heading') return false;
    // A name typed in full is the user's own: the key just types.
    if (!query.word || this.target(query.word.trim(), context.file)) return false;
    // A session or alias already shows its own text; a heading goes before it.
    const name = this.linkTo(row, context.file).split('|')[0]!;
    const { editor, start, end } = context;
    const after = editor.getLine(end.line).slice(end.ch);
    const done = insertion(name, after);
    // Editing a link that already has a heading or shown text: the key just types.
    if (done.text !== `${name}]]`) return false;
    const cursor = { line: start.line, ch: start.ch + name.length + 1 };
    const change = { from: start, to: { line: end.line, ch: end.ch + done.eat }, text: `${name}${key}]]` };
    editor.transaction({ changes: [change], selection: { from: cursor } }, 'input');
    return true;
  }
}
