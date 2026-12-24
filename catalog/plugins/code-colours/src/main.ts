// Code colours: code in a note gets the theme's colours in Reading view.
import { Plugin } from 'obsidian';
import { colour, uncolour } from './colour';

export default class CodeColoursPlugin extends Plugin {
  onload(): void {
    this.registerMarkdownPostProcessor((el) => colour(el));
    // Notes already drawn when the plugin is turned on.
    this.app.workspace.onLayoutReady(() => this.roots().forEach(colour));
  }

  onunload(): void {
    this.roots().forEach(uncolour);
  }

  private roots(): HTMLElement[] {
    return this.app.workspace.getLeavesOfType('markdown').flatMap((leaf) => {
      const el = (leaf.view as { containerEl?: HTMLElement }).containerEl;
      return el ? Array.from(el.querySelectorAll<HTMLElement>('.markdown-preview-view')) : [];
    });
  }
}
