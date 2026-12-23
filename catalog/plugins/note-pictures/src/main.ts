// Pictures in notes: paste or drop a picture into a note and it is saved in the vault and shown, in Reading view too.
import { Plugin, type Editor, type MarkdownFileInfo } from 'obsidian';
import { picturesOf } from './pick';
import { fillPictures } from './reading';
import { savePictures } from './save';
import { PicturesSettingTab } from './settings';

export default class NotePicturesPlugin extends Plugin {
  /** One save at a time, so two quick pastes do not pick the same name. */
  private queue: Promise<void> = Promise.resolve();

  onload(): void {
    this.registerEvent(this.app.workspace.on('editor-paste', (evt, editor, info) => this.take(evt, evt.clipboardData, 'paste', editor, info)));
    this.registerEvent(this.app.workspace.on('editor-drop', (evt, editor, info) => this.take(evt, evt.dataTransfer, 'drop', editor, info)));
    this.registerMarkdownPostProcessor((el, ctx) => fillPictures(this.app, el, ctx));
    this.addSettingTab(new PicturesSettingTab(this.app, this));
    // The editor measures a picture's line before the picture has loaded, and draws the cursor over it until told.
    this.registerDomEvent(document, 'load' as keyof DocumentEventMap, (evt) => this.remeasure(evt.target), { capture: true });
  }

  private remeasure(target: EventTarget | null): void {
    if (!(target instanceof HTMLImageElement) || !target.closest('.cm-content')) return;
    for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
      const { editor } = leaf.view as { editor?: { cm?: { dom: HTMLElement; requestMeasure(): void } } };
      if (editor?.cm?.dom.contains(target)) editor.cm.requestMeasure();
    }
  }

  private take(evt: ClipboardEvent | DragEvent, data: DataTransfer | null, how: 'paste' | 'drop', editor: Editor, info: MarkdownFileInfo): void {
    if (evt.defaultPrevented) return;
    const note = info.file;
    const files = picturesOf<File>(data);
    if (!note || !files.length) return;
    evt.preventDefault();
    let from = editor.posToOffset(editor.getCursor('from'));
    let to = editor.posToOffset(editor.getCursor('to'));
    if (how === 'drop') {
      // Under the pointer, not at the cursor. CodeMirror's view is the only way to ask.
      const { clientX: x, clientY: y } = evt as DragEvent;
      const cm = (editor as unknown as { cm?: { posAtCoords(at: { x: number; y: number }, precise: false): number } }).cm;
      if (cm) from = to = cm.posAtCoords({ x, y }, false);
    }
    const before = editor.getValue();
    this.queue = this.queue.then(() => savePictures(this.app, { files, how, editor, info, note, from, to, before }));
  }
}
