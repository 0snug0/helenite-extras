// Diagrams: draws `mermaid` code blocks in Reading view, Live Preview and a ticket's design doc.
import { Plugin } from 'obsidian';
import { Blocks } from './blocks';

export default class DiagramsPlugin extends Plugin {
  onload(): void {
    const blocks = new Blocks();
    this.registerMarkdownCodeBlockProcessor('mermaid', (source, el) => blocks.draw(source, el));
    this.registerEvent(this.app.workspace.on('css-change', () => blocks.redraw()));
  }
}
