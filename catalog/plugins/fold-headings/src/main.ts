// Fold headings: hides a section of a note under its heading, while reading and while editing. The file is never written.
import { MarkdownView, Plugin } from 'obsidian';
import { foldHeadings, foldsOf } from './editor';

const ALL = [
  { id: 'fold-all', name: 'Fold all headings', icon: 'list-chevrons-down-up', fold: true },
  { id: 'unfold-all', name: 'Unfold all headings', icon: 'list-chevrons-up-down', fold: false },
];

export default class FoldHeadingsPlugin extends Plugin {
  onload(): void {
    this.registerEditorExtension(foldHeadings());
    for (const { id, name, icon, fold } of ALL) {
      this.addCommand({
        id,
        name,
        icon,
        checkCallback: (checking) => {
          // With a side pane such as Outline in use, the note in front.
          const view = this.app.workspace.getActiveViewOfType(MarkdownView) ?? this.app.workspace.getMostRecentLeaf()?.view;
          const note = view instanceof MarkdownView ? foldsOf(view) : undefined;
          if (!note?.any()) return false;
          if (!checking) note.all(fold);
          return true;
        },
      });
    }
    this.registerEvent(
      this.app.workspace.on('file-menu', (menu, _file, source, leaf) => {
        const view = leaf?.view;
        const note = source === 'more-options' && view instanceof MarkdownView ? foldsOf(view) : undefined;
        if (!note?.any()) return;
        for (const { name, icon, fold } of ALL) menu.addItem((item) => item.setTitle(name).setIcon(icon).setSection('pane').onClick(() => note.all(fold)));
      }),
    );
  }
}
