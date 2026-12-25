// Tables while editing: a table in a note is drawn as a table in Live Preview, and shows its markdown while the cursor is in it.
import { Plugin } from 'obsidian';
import { drawTables } from './editor';

export default class TablesPlugin extends Plugin {
  onload(): void {
    this.registerEditorExtension(drawTables(this.app));
  }
}
