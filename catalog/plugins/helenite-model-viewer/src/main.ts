// 3D model viewer: STL and 3MF files open in a tab, and are drawn again when they change.
import { Plugin } from 'obsidian';
import { shutDown } from './gpu';
import { EXTENSIONS } from './model';
import { ModelView, VIEW_TYPE_MODEL } from './view';

export default class ModelViewerPlugin extends Plugin {
  onload(): void {
    this.register(shutDown);
    this.registerView(VIEW_TYPE_MODEL, (leaf) => new ModelView(leaf));
    this.registerExtensions(EXTENSIONS, VIEW_TYPE_MODEL);
  }
}
