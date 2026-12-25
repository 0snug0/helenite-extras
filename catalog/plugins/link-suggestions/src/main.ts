// Link suggestions: `[[` offers your notes, and `#` after a name its headings. A link to a note opens while you edit.
import { Plugin } from 'obsidian';
import { openNoteLinks } from './open-links';
import { LinkSuggest } from './suggest';

export default class LinkSuggestionsPlugin extends Plugin {
  onload(): void {
    this.registerEditorSuggest(new LinkSuggest(this.app));
    this.registerEditorExtension(openNoteLinks(this.app));
  }
}
