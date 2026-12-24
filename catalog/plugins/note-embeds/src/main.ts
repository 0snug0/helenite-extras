// Notes in notes: a note embedded with ![[…]] is drawn in Reading view, whole or one heading or block of it.
import { Plugin } from 'obsidian';
import { fillEmbeds } from './reading';

export default class NoteEmbedsPlugin extends Plugin {
  onload(): void {
    this.registerMarkdownPostProcessor((el, ctx) => fillEmbeds(this.app, el, ctx));
  }
}
