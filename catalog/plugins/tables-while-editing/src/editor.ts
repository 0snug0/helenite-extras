// The editor's side: every table the selection does not touch is drawn, in Live Preview of a note.
import * as language from '@codemirror/language';
import { EditorState, Prec, StateField, type Extension, type TransactionSpec } from '@codemirror/state';
import { Decoration, EditorView, keymap, type Command, type DecorationSet } from '@codemirror/view';
import type { NodeProp, Tree } from '@lezer/common';
import { editorInfoField, editorLivePreviewField, type App } from 'obsidian';
import { findTables, type Table } from './table';
import { TableWidget } from './widget';

/** The classes the editor gives a line. In the host's copy of the package only, so the types do not have it. */
const { lineClassNodeProp } = language as unknown as { lineClassNodeProp: NodeProp<string> };

const found = new WeakMap<Tree, Table[]>();

export function tablesOf(state: EditorState): Table[] {
  const tree = language.syntaxTree(state);
  let tables = found.get(tree);
  if (!tables) {
    const rows = new Map<number, number>();
    tree.iterate({
      enter: (node) => {
        const row = / ?HyperMD-table-row-(\d+)/.exec(node.type.prop(lineClassNodeProp) ?? '');
        if (row) rows.set(state.doc.lineAt(node.from).number, Number(row[1]));
      },
    });
    tables = rows.size ? findTables(state.doc, (n) => rows.get(n) ?? -1) : [];
    found.set(tree, tables);
  }
  return tables;
}

const touched = (state: EditorState, t: Table): boolean => state.selection.ranges.some((r) => r.from <= t.to && r.to >= t.from);

/** The note an editor shows, or nothing where tables stay as they are: Source mode, and boxes that hold no note. */
function noteOf(state: EditorState): string | undefined {
  if (!state.field(editorLivePreviewField, false)) return undefined;
  return state.field(editorInfoField, false)?.file?.path;
}

const drawnIn = (state: EditorState): Table[] => (noteOf(state) === undefined ? [] : tablesOf(state).filter((t) => !touched(state, t)));

interface Drawn {
  path: string | undefined;
  tree: Tree;
  tables: DecorationSet;
}

function draw(app: App, state: EditorState): Drawn {
  const path = noteOf(state);
  const marks = drawnIn(state).map((t) => Decoration.replace({ widget: new TableWidget(app, t.text, path!), block: true }).range(t.from, t.to));
  return { path, tree: language.syntaxTree(state), tables: Decoration.set(marks) };
}

/** Up and Down go into a drawn table, as they go into its rows without this plugin. The editor alone jumps over it. */
const enter = (down: boolean): Command => (cm) => {
  const { main } = cm.state.selection;
  const tables = main.empty ? drawnIn(cm.state) : [];
  if (!tables.length) return false;
  const next = cm.moveVertically(main, down).head;
  const table = down ? tables.find((t) => t.from > main.head && t.from <= next) : tables.findLast((t) => t.to < main.head && t.to >= next);
  if (!table) return false;
  const { doc } = cm.state;
  const row = doc.lineAt(down ? table.from : table.to);
  const head = Math.min(row.to, row.from + main.head - doc.lineAt(main.head).from);
  cm.dispatch({ selection: { anchor: head }, scrollIntoView: true, userEvent: 'select' });
  return true;
};

/** A search that goes to a match in a drawn table opens it, and its rows then sit elsewhere: show the match. */
const showMatch = EditorState.transactionExtender.of((tr): Pick<TransactionSpec, 'effects'> | null => {
  if (!tr.selection || !tr.isUserEvent('select.search')) return null;
  const { main } = tr.selection;
  if (!drawnIn(tr.startState).some((t) => main.from <= t.to && main.to >= t.from)) return null;
  return { effects: EditorView.scrollIntoView(main, { y: 'center' }) };
});

export function drawTables(app: App): Extension {
  const field = StateField.define<Drawn>({
    create: (state) => draw(app, state),
    update: (was, tr) =>
      tr.docChanged || tr.selection || was.path !== noteOf(tr.state) || was.tree !== language.syntaxTree(tr.state) ? draw(app, tr.state) : was,
    provide: (f) => EditorView.decorations.from(f, (drawn) => drawn.tables),
  });
  return [field, showMatch, Prec.high(keymap.of([{ key: 'ArrowDown', run: enter(true) }, { key: 'ArrowUp', run: enter(false) }]))];
}
