// Code files: code and plain text files open in a tab, read only, at the line a link names.
import { Plugin } from 'obsidian';
import { EXTENSIONS } from './files';
import { CodeView, VIEW_TYPE_CODE } from './view';

export default class CodeFilesPlugin extends Plugin {
  onload(): void {
    this.registerView(VIEW_TYPE_CODE, (leaf) => new CodeView(leaf));
    this.registerExtensions(EXTENSIONS, VIEW_TYPE_CODE);
  }
}
