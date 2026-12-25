// Find in note: Cmd+F finds words in the note you are reading or writing. It registers the command `editor:open-search`,
// which already has that key,
// in place of Helenite's built-in bar, and gives it back when turned off.
import type { EditorView } from '@codemirror/view';
import { MarkdownView, Plugin } from 'obsidian';
import { takeCommand } from './command';
import { editorSearch } from './editing';
import { Finder } from './finder';

const COMMAND = 'editor:open-search';

export default class FindInNotePlugin extends Plugin {
  private finders = new Map<MarkdownView, Finder>();

  onload(): void {
    this.registerEditorExtension(editorSearch((cm) => this.finderOf(cm)?.panel() ?? null));
    this.registerEvent(this.app.workspace.on('layout-change', () => this.finders.forEach((finder) => finder.follow())));
    // Plugin.addCommand would put this plugin's id in front, and the hotkey looks for this exact id.
    const { commands } = this.app as any;
    this.register(takeCommand(commands, {
      id: COMMAND,
      name: 'Find in note',
      icon: 'text-search',
      checkCallback: (checking: boolean) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view) return false;
        if (!checking) this.finderFor(view).open();
        return true;
      },
    }));
    this.register(() => {
      this.finders.forEach((finder) => finder.drop());
      this.finders.clear();
    });
  }

  private finderOf(cm: EditorView): Finder | undefined {
    return Array.from(this.finders.values()).find((finder) => finder.has(cm));
  }

  private finderFor(view: MarkdownView): Finder {
    let finder = this.finders.get(view);
    if (!finder) {
      finder = new Finder(view, (view.editor as unknown as { cm: EditorView }).cm);
      this.finders.set(view, finder);
      view.register(() => {
        this.finders.get(view)?.drop();
        this.finders.delete(view);
      });
    }
    return finder;
  }
}
