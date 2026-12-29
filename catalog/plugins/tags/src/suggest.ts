// The list after `#`: the tags already in use.
import { EditorSuggest, type App, type Editor, type EditorPosition, type EditorSuggestContext, type EditorSuggestTriggerInfo } from 'obsidian';
import type { Tag, TagIndex } from './index';
import { matchTags, TAG_CHAR, tagQuery } from './query';

export class TagSuggest extends EditorSuggest<Tag> {
  constructor(app: App, private index: () => TagIndex) {
    super(app);
    this.limit = 30;
    (this as unknown as { suggestEl?: HTMLElement }).suggestEl?.classList.add('tag-suggest');
  }

  onTrigger(cursor: EditorPosition, editor: Editor): EditorSuggestTriggerInfo | null {
    const query = tagQuery((n) => editor.getLine(n), cursor.line, cursor.ch);
    return query && { start: { line: cursor.line, ch: query.start }, end: cursor, query: query.text };
  }

  getSuggestions(context: EditorSuggestContext): Tag[] {
    return matchTags(this.index(), context.query, { path: context.file?.path ?? '', line: context.start.line });
  }

  renderSuggestion(tag: Tag, el: HTMLElement): void {
    el.classList.add('mod-complex');
    const title = el.createDiv({ cls: 'suggestion-content' }).createDiv({ cls: 'suggestion-title', text: `#${tag.name}` });
    title.title = `#${tag.name}`;
    el.createDiv({ cls: 'suggestion-aux' }).createSpan({ cls: 'suggestion-flair', text: String(tag.notes.length) });
  }

  selectSuggestion(tag: Tag): void {
    const context = this.context;
    if (!context) return;
    const { editor, start, end } = context;
    // The rest of a tag being edited goes with it.
    let eat = end.ch;
    const line = editor.getLine(end.line);
    while (eat < line.length && TAG_CHAR.test(line[eat]!)) eat++;
    const text = `#${tag.name}`;
    editor.transaction({ changes: [{ from: start, to: { line: end.line, ch: eat }, text }], selection: { from: { line: start.line, ch: start.ch + text.length } } });
    this.close();
  }
}
