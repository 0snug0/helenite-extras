// PDF viewer: a PDF opens in a tab, where you read it, find words and copy text.
import { Plugin } from 'obsidian';
import { forgetPacks } from './engine';
import { PdfView, VIEW_TYPE_PDF } from './view';

export default class PdfViewerPlugin extends Plugin {
  onload(): void {
    this.register(forgetPacks);
    this.registerView(VIEW_TYPE_PDF, (leaf) => new PdfView(leaf));
    this.registerExtensions(['pdf'], VIEW_TYPE_PDF);
  }
}
