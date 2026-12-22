// Link suggestions: `[[` offers your notes, and `#` after a name its headings.
import { Plugin } from 'obsidian';
import { LinkSuggest } from './suggest';

export default class LinkSuggestionsPlugin extends Plugin {
  onload(): void {
    this.registerEditorSuggest(new LinkSuggest(this.app));
  }
}
