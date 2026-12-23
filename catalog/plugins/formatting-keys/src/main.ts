// Formatting keys: bold, italic, links and the rest while you write. It registers commands with the ids Helenite has
// already given Cmd+B, Cmd+I and Cmd+K.
import { Plugin, type Editor } from 'obsidian';
import { toggleChecklist } from './checklist';
import type { Edit, Selection } from './edit';
import { toggleMark, type Mark } from './inline';
import { insertLink } from './link';

export default class FormattingKeysPlugin extends Plugin {
  onload(): void {
    const mark = (kind: Mark) => (editor: Editor) => apply(editor, (doc, sels) => toggleMark(doc, sels, kind));
    this.command('editor:toggle-bold', 'Toggle bold', 'bold', mark('bold'));
    this.command('editor:toggle-italics', 'Toggle italics', 'italic', mark('italic'));
    this.command('editor:insert-link', 'Insert link', 'link', async (editor) => {
      // Read only now, and do without it if it cannot be read.
      const copied = await navigator.clipboard.readText().catch(() => '');
      apply(editor, (doc, sels) => insertLink(doc, sels, copied));
    });
    this.command('editor:toggle-strikethrough', 'Toggle strikethrough', 'strikethrough', mark('strike'));
    this.command('editor:toggle-highlight', 'Toggle highlight', 'highlighter', mark('highlight'));
    this.command('editor:toggle-code', 'Toggle code', 'code', mark('code'));
    this.command('editor:toggle-checklist-status', 'Toggle checkbox status', 'list-checks', (editor) => apply(editor, toggleChecklist));
  }

  /** Plugin.addCommand would put this plugin's id in front, and the hotkeys look for these exact ids. */
  private command(id: string, name: string, icon: string, run: (editor: Editor) => unknown): void {
    const { commands } = this.app as any;
    if (commands.findCommand(id)) return;
    commands.addCommand({
      id,
      name,
      icon,
      editorCheckCallback: (checking: boolean, editor: Editor, view: any) => {
        if (view?.getMode?.() === 'preview' || this.keyIsForAnotherBox(editor)) return false;
        if (!checking) void run(editor);
        return true;
      },
    });
    this.register(() => commands.removeCommand(id));
  }

  /** The key was pressed in some other text box (the chat, a property), so the note is not what it is about. */
  private keyIsForAnotherBox(editor: Editor): boolean {
    const key = (this.app as any).lastEvent;
    if (key?.type !== 'keydown' || !(key.metaKey || key.ctrlKey)) return false;
    const target = key.target as HTMLElement | null;
    if (!target || target === (editor as any).cm?.contentDOM) return false;
    return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
  }
}

/** One press, one transaction, one undo. */
function apply(editor: Editor, make: (doc: string, selections: Selection[]) => Edit): void {
  const at = (p: number) => editor.offsetToPos(p);
  const selections = editor.listSelections().map((s) => ({ anchor: editor.posToOffset(s.anchor), head: editor.posToOffset(s.head ?? s.anchor) }));
  const edit = make(editor.getValue(), selections);
  if (!edit.changes.length) return;
  const changes = edit.changes.map((c) => ({ from: at(c.from), to: at(c.to), text: c.insert }));
  // The new places are in the new text, which the editor does not hold yet: set them after.
  editor.transaction({ changes }, 'input.format');
  if (edit.selections.length) editor.setSelections(edit.selections.map((s) => ({ anchor: at(s.anchor), head: at(s.head) })));
  editor.focus();
}
