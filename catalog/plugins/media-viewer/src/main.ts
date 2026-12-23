// Picture and video viewer: pictures, video and sound files open in a tab.
import { Plugin } from 'obsidian';
import { ALL_EXTENSIONS } from './kinds';
import { MediaView, VIEW_TYPE_MEDIA } from './view';

export default class MediaViewerPlugin extends Plugin {
  onload(): void {
    this.registerView(VIEW_TYPE_MEDIA, (leaf) => new MediaView(leaf));
    this.registerExtensions(ALL_EXTENSIONS, VIEW_TYPE_MEDIA);
  }
}
