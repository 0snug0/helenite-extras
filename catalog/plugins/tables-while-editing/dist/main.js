"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => TablesPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian3 = require("obsidian");

// src/editor.ts
var language = __toESM(require("@codemirror/language"), 1);
var import_state = require("@codemirror/state");
var import_view2 = require("@codemirror/view");
var import_obsidian2 = require("obsidian");

// src/table.ts
var SPACE = /[ \t]/;
var OTHER = /^\s*(?:[-*+]\s|\d+[.)]\s|>|#{1,6}\s|```|~~~)/;
var LIST = /^\s*(?:[-*+]|\d+[.)])\s/;
var INDENTED = /^(?: {4}| {0,3}\t)/;
function cellsOf(row) {
  const pipes = [];
  for (let i = 0; i < row.length; i++) {
    if (row[i] === "\\") i++;
    else if (row[i] === "|") pipes.push(i);
  }
  const cells = [];
  const edges = [-1, ...pipes, row.length];
  for (let i = 0; i + 1 < edges.length; i++) {
    const start = edges[i] + 1;
    const end = edges[i + 1];
    let from = start;
    let to = end;
    while (from < to && SPACE.test(row[from])) from++;
    while (to > from && SPACE.test(row[to - 1])) to--;
    if (from < to) cells.push({ from, to });
    else if (i > 0 && i + 2 < edges.length) cells.push({ from: Math.min(start + 1, end), to: Math.min(start + 1, end) });
  }
  return cells;
}
function isCode(doc, n) {
  if (!INDENTED.test(doc.line(n).text)) return false;
  for (let above = n - 1; above > 0; above--) {
    const { text } = doc.line(above);
    if (LIST.test(text)) return false;
    if (text.trim() && !/^\s/.test(text)) return true;
  }
  return true;
}
function findTables(doc, rowAt) {
  const tables = [];
  for (let n = 1; n < doc.lines; n++) {
    if (rowAt(n) !== 0 || rowAt(n + 1) !== 1) continue;
    let end = n + 1;
    while (end < doc.lines && rowAt(end + 1) > 1 && !OTHER.test(doc.line(end + 1).text)) end++;
    const head = doc.line(n);
    const heads = cellsOf(head.text).length;
    if (heads && heads === cellsOf(doc.line(n + 1).text).length && !OTHER.test(head.text) && !isCode(doc, n)) {
      const text = Array.from({ length: end - n + 1 }, (_, i) => doc.line(n + i).text).join("\n");
      tables.push({ from: head.from, to: doc.line(end).to, text });
    }
    n = end;
  }
  return tables;
}
var EMPTY = "\u200B";
function drawable(text) {
  const rows = text.split("\n").map((row) => cellsOf(row).map((c) => row.slice(c.from, c.to) || EMPTY));
  const width = rows[0].length;
  return rows.map((row) => `| ${[...row, ...Array(Math.max(0, width - row.length)).fill(EMPTY)].join(" | ")} |`).join("\n");
}
function placeOf(text, row, col) {
  const rows = text.split("\n");
  const n = Math.min(row === 0 ? 0 : row + 1, rows.length - 1);
  const line = rows[n];
  const start = rows.slice(0, n).reduce((sum, r) => sum + r.length + 1, 0);
  return start + (cellsOf(line)[col]?.to ?? line.length);
}

// src/widget.ts
var import_view = require("@codemirror/view");
var import_obsidian = require("obsidian");
var ACTS = "a, button, input, select, textarea, summary, label, audio, video, iframe";
var drawn = /* @__PURE__ */ new WeakMap();
var TableWidget = class extends import_view.WidgetType {
  constructor(app, text, path) {
    super();
    this.app = app;
    this.text = text;
    this.path = path;
  }
  app;
  text;
  path;
  eq(other) {
    return other.text === this.text && other.path === this.path;
  }
  toDOM(cm) {
    const doc = cm.dom.ownerDocument;
    const el = doc.createElement("div");
    el.className = "cm-embed-block cm-table-widget markdown-rendered";
    el.contentEditable = "false";
    el.addEventListener("mousedown", (e) => this.press(cm, el, e));
    const component = new import_obsidian.Component();
    component.load();
    const sizes = new doc.defaultView.ResizeObserver(() => cm.requestMeasure());
    sizes.observe(el);
    drawn.set(el, () => {
      sizes.disconnect();
      component.unload();
    });
    import_obsidian.MarkdownRenderer.render(this.app, drawable(this.text), el, this.path, component).then(
      () => cm.requestMeasure(),
      (e) => console.error("tables-while-editing: could not draw a table", e)
    );
    for (const cell of Array.from(el.querySelectorAll("th, td"))) if (cell.textContent === EMPTY) cell.textContent = "";
    return el;
  }
  destroy(el) {
    drawn.get(el)?.();
    drawn.delete(el);
  }
  /** The editor leaves everything in the table alone. */
  ignoreEvent() {
    return true;
  }
  press(cm, el, e) {
    if (e.button !== 0) return;
    const target = e.target;
    const acts = target.closest(ACTS);
    if (acts && el.contains(acts)) {
      if (acts.tagName === "A") e.preventDefault();
      return;
    }
    const cell = cellAt(el, target, e.clientY);
    if (!cell) return;
    e.preventDefault();
    const head = cm.posAtDOM(el) + placeOf(this.text, cell.row, cell.col);
    const { anchor } = cm.state.selection.main;
    cm.dispatch({ selection: { anchor: e.shiftKey ? anchor : head, head }, scrollIntoView: true, userEvent: "select.pointer" });
    cm.focus();
  }
};
function cellAt(el, target, y) {
  const rows = Array.from(el.querySelector("table")?.rows ?? []);
  for (const [row2, { cells }] of rows.entries()) {
    const col = Array.from(cells).findIndex((cell) => cell.contains(target));
    if (col >= 0) return { row: row2, col };
  }
  if (el.scrollWidth > el.clientWidth) return null;
  const row = rows.findIndex((r) => y < r.getBoundingClientRect().bottom);
  return row < 0 ? null : { row, col: rows[row].cells.length - 1 };
}

// src/editor.ts
var { lineClassNodeProp } = language;
var found = /* @__PURE__ */ new WeakMap();
function tablesOf(state) {
  const tree = language.syntaxTree(state);
  let tables = found.get(tree);
  if (!tables) {
    const rows = /* @__PURE__ */ new Map();
    tree.iterate({
      enter: (node) => {
        const row = / ?HyperMD-table-row-(\d+)/.exec(node.type.prop(lineClassNodeProp) ?? "");
        if (row) rows.set(state.doc.lineAt(node.from).number, Number(row[1]));
      }
    });
    tables = rows.size ? findTables(state.doc, (n) => rows.get(n) ?? -1) : [];
    found.set(tree, tables);
  }
  return tables;
}
var touched = (state, t) => state.selection.ranges.some((r) => r.from <= t.to && r.to >= t.from);
function noteOf(state) {
  if (!state.field(import_obsidian2.editorLivePreviewField, false)) return void 0;
  return state.field(import_obsidian2.editorInfoField, false)?.file?.path;
}
var drawnIn = (state) => noteOf(state) === void 0 ? [] : tablesOf(state).filter((t) => !touched(state, t));
function draw(app, state) {
  const path = noteOf(state);
  const marks = drawnIn(state).map((t) => import_view2.Decoration.replace({ widget: new TableWidget(app, t.text, path), block: true }).range(t.from, t.to));
  return { path, tree: language.syntaxTree(state), tables: import_view2.Decoration.set(marks) };
}
var enter = (down) => (cm) => {
  const { main } = cm.state.selection;
  const tables = main.empty ? drawnIn(cm.state) : [];
  if (!tables.length) return false;
  const next = cm.moveVertically(main, down).head;
  const table = down ? tables.find((t) => t.from > main.head && t.from <= next) : tables.findLast((t) => t.to < main.head && t.to >= next);
  if (!table) return false;
  const { doc } = cm.state;
  const row = doc.lineAt(down ? table.from : table.to);
  const head = Math.min(row.to, row.from + main.head - doc.lineAt(main.head).from);
  cm.dispatch({ selection: { anchor: head }, scrollIntoView: true, userEvent: "select" });
  return true;
};
var showMatch = import_state.EditorState.transactionExtender.of((tr) => {
  if (!tr.selection || !tr.isUserEvent("select.search")) return null;
  const { main } = tr.selection;
  if (!drawnIn(tr.startState).some((t) => main.from <= t.to && main.to >= t.from)) return null;
  return { effects: import_view2.EditorView.scrollIntoView(main, { y: "center" }) };
});
function drawTables(app) {
  const field = import_state.StateField.define({
    create: (state) => draw(app, state),
    update: (was, tr) => tr.docChanged || tr.selection || was.path !== noteOf(tr.state) || was.tree !== language.syntaxTree(tr.state) ? draw(app, tr.state) : was,
    provide: (f) => import_view2.EditorView.decorations.from(f, (drawn2) => drawn2.tables)
  });
  return [field, showMatch, import_state.Prec.high(import_view2.keymap.of([{ key: "ArrowDown", run: enter(true) }, { key: "ArrowUp", run: enter(false) }]))];
}

// src/main.ts
var TablesPlugin = class extends import_obsidian3.Plugin {
  onload() {
    this.registerEditorExtension(drawTables(this.app));
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2VkaXRvci50cyIsICIuLi9zcmMvdGFibGUudHMiLCAiLi4vc3JjL3dpZGdldC50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gVGFibGVzIHdoaWxlIGVkaXRpbmc6IGEgdGFibGUgaW4gYSBub3RlIGlzIGRyYXduIGFzIGEgdGFibGUgaW4gTGl2ZSBQcmV2aWV3LCBhbmQgc2hvd3MgaXRzIG1hcmtkb3duIHdoaWxlIHRoZSBjdXJzb3IgaXMgaW4gaXQuXG5pbXBvcnQgeyBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBkcmF3VGFibGVzIH0gZnJvbSAnLi9lZGl0b3InO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBUYWJsZXNQbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuICBvbmxvYWQoKTogdm9pZCB7XG4gICAgdGhpcy5yZWdpc3RlckVkaXRvckV4dGVuc2lvbihkcmF3VGFibGVzKHRoaXMuYXBwKSk7XG4gIH1cbn1cbiIsICIvLyBUaGUgZWRpdG9yJ3Mgc2lkZTogZXZlcnkgdGFibGUgdGhlIHNlbGVjdGlvbiBkb2VzIG5vdCB0b3VjaCBpcyBkcmF3biwgaW4gTGl2ZSBQcmV2aWV3IG9mIGEgbm90ZS5cbmltcG9ydCAqIGFzIGxhbmd1YWdlIGZyb20gJ0Bjb2RlbWlycm9yL2xhbmd1YWdlJztcbmltcG9ydCB7IEVkaXRvclN0YXRlLCBQcmVjLCBTdGF0ZUZpZWxkLCB0eXBlIEV4dGVuc2lvbiwgdHlwZSBUcmFuc2FjdGlvblNwZWMgfSBmcm9tICdAY29kZW1pcnJvci9zdGF0ZSc7XG5pbXBvcnQgeyBEZWNvcmF0aW9uLCBFZGl0b3JWaWV3LCBrZXltYXAsIHR5cGUgQ29tbWFuZCwgdHlwZSBEZWNvcmF0aW9uU2V0IH0gZnJvbSAnQGNvZGVtaXJyb3Ivdmlldyc7XG5pbXBvcnQgdHlwZSB7IE5vZGVQcm9wLCBUcmVlIH0gZnJvbSAnQGxlemVyL2NvbW1vbic7XG5pbXBvcnQgeyBlZGl0b3JJbmZvRmllbGQsIGVkaXRvckxpdmVQcmV2aWV3RmllbGQsIHR5cGUgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgZmluZFRhYmxlcywgdHlwZSBUYWJsZSB9IGZyb20gJy4vdGFibGUnO1xuaW1wb3J0IHsgVGFibGVXaWRnZXQgfSBmcm9tICcuL3dpZGdldCc7XG5cbi8qKiBUaGUgY2xhc3NlcyB0aGUgZWRpdG9yIGdpdmVzIGEgbGluZS4gSW4gdGhlIGhvc3QncyBjb3B5IG9mIHRoZSBwYWNrYWdlIG9ubHksIHNvIHRoZSB0eXBlcyBkbyBub3QgaGF2ZSBpdC4gKi9cbmNvbnN0IHsgbGluZUNsYXNzTm9kZVByb3AgfSA9IGxhbmd1YWdlIGFzIHVua25vd24gYXMgeyBsaW5lQ2xhc3NOb2RlUHJvcDogTm9kZVByb3A8c3RyaW5nPiB9O1xuXG5jb25zdCBmb3VuZCA9IG5ldyBXZWFrTWFwPFRyZWUsIFRhYmxlW10+KCk7XG5cbmV4cG9ydCBmdW5jdGlvbiB0YWJsZXNPZihzdGF0ZTogRWRpdG9yU3RhdGUpOiBUYWJsZVtdIHtcbiAgY29uc3QgdHJlZSA9IGxhbmd1YWdlLnN5bnRheFRyZWUoc3RhdGUpO1xuICBsZXQgdGFibGVzID0gZm91bmQuZ2V0KHRyZWUpO1xuICBpZiAoIXRhYmxlcykge1xuICAgIGNvbnN0IHJvd3MgPSBuZXcgTWFwPG51bWJlciwgbnVtYmVyPigpO1xuICAgIHRyZWUuaXRlcmF0ZSh7XG4gICAgICBlbnRlcjogKG5vZGUpID0+IHtcbiAgICAgICAgY29uc3Qgcm93ID0gLyA/SHlwZXJNRC10YWJsZS1yb3ctKFxcZCspLy5leGVjKG5vZGUudHlwZS5wcm9wKGxpbmVDbGFzc05vZGVQcm9wKSA/PyAnJyk7XG4gICAgICAgIGlmIChyb3cpIHJvd3Muc2V0KHN0YXRlLmRvYy5saW5lQXQobm9kZS5mcm9tKS5udW1iZXIsIE51bWJlcihyb3dbMV0pKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgdGFibGVzID0gcm93cy5zaXplID8gZmluZFRhYmxlcyhzdGF0ZS5kb2MsIChuKSA9PiByb3dzLmdldChuKSA/PyAtMSkgOiBbXTtcbiAgICBmb3VuZC5zZXQodHJlZSwgdGFibGVzKTtcbiAgfVxuICByZXR1cm4gdGFibGVzO1xufVxuXG5jb25zdCB0b3VjaGVkID0gKHN0YXRlOiBFZGl0b3JTdGF0ZSwgdDogVGFibGUpOiBib29sZWFuID0+IHN0YXRlLnNlbGVjdGlvbi5yYW5nZXMuc29tZSgocikgPT4gci5mcm9tIDw9IHQudG8gJiYgci50byA+PSB0LmZyb20pO1xuXG4vKiogVGhlIG5vdGUgYW4gZWRpdG9yIHNob3dzLCBvciBub3RoaW5nIHdoZXJlIHRhYmxlcyBzdGF5IGFzIHRoZXkgYXJlOiBTb3VyY2UgbW9kZSwgYW5kIGJveGVzIHRoYXQgaG9sZCBubyBub3RlLiAqL1xuZnVuY3Rpb24gbm90ZU9mKHN0YXRlOiBFZGl0b3JTdGF0ZSk6IHN0cmluZyB8IHVuZGVmaW5lZCB7XG4gIGlmICghc3RhdGUuZmllbGQoZWRpdG9yTGl2ZVByZXZpZXdGaWVsZCwgZmFsc2UpKSByZXR1cm4gdW5kZWZpbmVkO1xuICByZXR1cm4gc3RhdGUuZmllbGQoZWRpdG9ySW5mb0ZpZWxkLCBmYWxzZSk/LmZpbGU/LnBhdGg7XG59XG5cbmNvbnN0IGRyYXduSW4gPSAoc3RhdGU6IEVkaXRvclN0YXRlKTogVGFibGVbXSA9PiAobm90ZU9mKHN0YXRlKSA9PT0gdW5kZWZpbmVkID8gW10gOiB0YWJsZXNPZihzdGF0ZSkuZmlsdGVyKCh0KSA9PiAhdG91Y2hlZChzdGF0ZSwgdCkpKTtcblxuaW50ZXJmYWNlIERyYXduIHtcbiAgcGF0aDogc3RyaW5nIHwgdW5kZWZpbmVkO1xuICB0cmVlOiBUcmVlO1xuICB0YWJsZXM6IERlY29yYXRpb25TZXQ7XG59XG5cbmZ1bmN0aW9uIGRyYXcoYXBwOiBBcHAsIHN0YXRlOiBFZGl0b3JTdGF0ZSk6IERyYXduIHtcbiAgY29uc3QgcGF0aCA9IG5vdGVPZihzdGF0ZSk7XG4gIGNvbnN0IG1hcmtzID0gZHJhd25JbihzdGF0ZSkubWFwKCh0KSA9PiBEZWNvcmF0aW9uLnJlcGxhY2UoeyB3aWRnZXQ6IG5ldyBUYWJsZVdpZGdldChhcHAsIHQudGV4dCwgcGF0aCEpLCBibG9jazogdHJ1ZSB9KS5yYW5nZSh0LmZyb20sIHQudG8pKTtcbiAgcmV0dXJuIHsgcGF0aCwgdHJlZTogbGFuZ3VhZ2Uuc3ludGF4VHJlZShzdGF0ZSksIHRhYmxlczogRGVjb3JhdGlvbi5zZXQobWFya3MpIH07XG59XG5cbi8qKiBVcCBhbmQgRG93biBnbyBpbnRvIGEgZHJhd24gdGFibGUsIGFzIHRoZXkgZ28gaW50byBpdHMgcm93cyB3aXRob3V0IHRoaXMgcGx1Z2luLiBUaGUgZWRpdG9yIGFsb25lIGp1bXBzIG92ZXIgaXQuICovXG5jb25zdCBlbnRlciA9IChkb3duOiBib29sZWFuKTogQ29tbWFuZCA9PiAoY20pID0+IHtcbiAgY29uc3QgeyBtYWluIH0gPSBjbS5zdGF0ZS5zZWxlY3Rpb247XG4gIGNvbnN0IHRhYmxlcyA9IG1haW4uZW1wdHkgPyBkcmF3bkluKGNtLnN0YXRlKSA6IFtdO1xuICBpZiAoIXRhYmxlcy5sZW5ndGgpIHJldHVybiBmYWxzZTtcbiAgY29uc3QgbmV4dCA9IGNtLm1vdmVWZXJ0aWNhbGx5KG1haW4sIGRvd24pLmhlYWQ7XG4gIGNvbnN0IHRhYmxlID0gZG93biA/IHRhYmxlcy5maW5kKCh0KSA9PiB0LmZyb20gPiBtYWluLmhlYWQgJiYgdC5mcm9tIDw9IG5leHQpIDogdGFibGVzLmZpbmRMYXN0KCh0KSA9PiB0LnRvIDwgbWFpbi5oZWFkICYmIHQudG8gPj0gbmV4dCk7XG4gIGlmICghdGFibGUpIHJldHVybiBmYWxzZTtcbiAgY29uc3QgeyBkb2MgfSA9IGNtLnN0YXRlO1xuICBjb25zdCByb3cgPSBkb2MubGluZUF0KGRvd24gPyB0YWJsZS5mcm9tIDogdGFibGUudG8pO1xuICBjb25zdCBoZWFkID0gTWF0aC5taW4ocm93LnRvLCByb3cuZnJvbSArIG1haW4uaGVhZCAtIGRvYy5saW5lQXQobWFpbi5oZWFkKS5mcm9tKTtcbiAgY20uZGlzcGF0Y2goeyBzZWxlY3Rpb246IHsgYW5jaG9yOiBoZWFkIH0sIHNjcm9sbEludG9WaWV3OiB0cnVlLCB1c2VyRXZlbnQ6ICdzZWxlY3QnIH0pO1xuICByZXR1cm4gdHJ1ZTtcbn07XG5cbi8qKiBBIHNlYXJjaCB0aGF0IGdvZXMgdG8gYSBtYXRjaCBpbiBhIGRyYXduIHRhYmxlIG9wZW5zIGl0LCBhbmQgaXRzIHJvd3MgdGhlbiBzaXQgZWxzZXdoZXJlOiBzaG93IHRoZSBtYXRjaC4gKi9cbmNvbnN0IHNob3dNYXRjaCA9IEVkaXRvclN0YXRlLnRyYW5zYWN0aW9uRXh0ZW5kZXIub2YoKHRyKTogUGljazxUcmFuc2FjdGlvblNwZWMsICdlZmZlY3RzJz4gfCBudWxsID0+IHtcbiAgaWYgKCF0ci5zZWxlY3Rpb24gfHwgIXRyLmlzVXNlckV2ZW50KCdzZWxlY3Quc2VhcmNoJykpIHJldHVybiBudWxsO1xuICBjb25zdCB7IG1haW4gfSA9IHRyLnNlbGVjdGlvbjtcbiAgaWYgKCFkcmF3bkluKHRyLnN0YXJ0U3RhdGUpLnNvbWUoKHQpID0+IG1haW4uZnJvbSA8PSB0LnRvICYmIG1haW4udG8gPj0gdC5mcm9tKSkgcmV0dXJuIG51bGw7XG4gIHJldHVybiB7IGVmZmVjdHM6IEVkaXRvclZpZXcuc2Nyb2xsSW50b1ZpZXcobWFpbiwgeyB5OiAnY2VudGVyJyB9KSB9O1xufSk7XG5cbmV4cG9ydCBmdW5jdGlvbiBkcmF3VGFibGVzKGFwcDogQXBwKTogRXh0ZW5zaW9uIHtcbiAgY29uc3QgZmllbGQgPSBTdGF0ZUZpZWxkLmRlZmluZTxEcmF3bj4oe1xuICAgIGNyZWF0ZTogKHN0YXRlKSA9PiBkcmF3KGFwcCwgc3RhdGUpLFxuICAgIHVwZGF0ZTogKHdhcywgdHIpID0+XG4gICAgICB0ci5kb2NDaGFuZ2VkIHx8IHRyLnNlbGVjdGlvbiB8fCB3YXMucGF0aCAhPT0gbm90ZU9mKHRyLnN0YXRlKSB8fCB3YXMudHJlZSAhPT0gbGFuZ3VhZ2Uuc3ludGF4VHJlZSh0ci5zdGF0ZSkgPyBkcmF3KGFwcCwgdHIuc3RhdGUpIDogd2FzLFxuICAgIHByb3ZpZGU6IChmKSA9PiBFZGl0b3JWaWV3LmRlY29yYXRpb25zLmZyb20oZiwgKGRyYXduKSA9PiBkcmF3bi50YWJsZXMpLFxuICB9KTtcbiAgcmV0dXJuIFtmaWVsZCwgc2hvd01hdGNoLCBQcmVjLmhpZ2goa2V5bWFwLm9mKFt7IGtleTogJ0Fycm93RG93bicsIHJ1bjogZW50ZXIodHJ1ZSkgfSwgeyBrZXk6ICdBcnJvd1VwJywgcnVuOiBlbnRlcihmYWxzZSkgfV0pKV07XG59XG4iLCAiLy8gVGhlIHRleHQgb2YgYSB0YWJsZTogd2hpY2ggbGluZXMgYXJlIG9uZSwgd2hlcmUgZWFjaCBjZWxsIGlzLCBhbmQgd2hhdCBpcyBnaXZlbiB0byB0aGUgcmVuZGVyZXIuIFBsYWluIGZ1bmN0aW9ucy5cblxuZXhwb3J0IGludGVyZmFjZSBDZWxsIHtcbiAgLyoqIFdoZXJlIGl0cyB0ZXh0IHN0YXJ0cyBhbmQgZW5kcyBpbiB0aGUgcm93LiBBbiBlbXB0eSBjZWxsIGhhcyBib3RoIGF0IHRoZSBwbGFjZSB0byB0eXBlLiAqL1xuICBmcm9tOiBudW1iZXI7XG4gIHRvOiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgVGFibGUge1xuICBmcm9tOiBudW1iZXI7XG4gIHRvOiBudW1iZXI7XG4gIHRleHQ6IHN0cmluZztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBMaW5lcyB7XG4gIHJlYWRvbmx5IGxpbmVzOiBudW1iZXI7XG4gIGxpbmUobjogbnVtYmVyKTogeyBmcm9tOiBudW1iZXI7IHRvOiBudW1iZXI7IHRleHQ6IHN0cmluZyB9O1xufVxuXG5jb25zdCBTUEFDRSA9IC9bIFxcdF0vO1xuLyoqIFN0YXJ0cyBhIGJsb2NrIG9mIGl0cyBvd24sIHdoaWNoIGVuZHMgYSB0YWJsZSBhYm92ZSBpdC4gKi9cbmNvbnN0IE9USEVSID0gL15cXHMqKD86Wy0qK11cXHN8XFxkK1suKV1cXHN8PnwjezEsNn1cXHN8YGBgfH5+fikvO1xuY29uc3QgTElTVCA9IC9eXFxzKig/OlstKitdfFxcZCtbLildKVxccy87XG5jb25zdCBJTkRFTlRFRCA9IC9eKD86IHs0fXwgezAsM31cXHQpLztcblxuLyoqIFNwbGl0cyBhIHJvdyBhdCBpdHMgcGlwZXMsIGFzIHRoZSByZW5kZXJlciBkb2VzOiBgXFx8YCBpcyB0ZXh0LCBhbHNvIGluIGNvZGUsIGFuZCBhIHBpcGUgaW4gY29kZSB3aXRob3V0IGl0IHNwbGl0cy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjZWxsc09mKHJvdzogc3RyaW5nKTogQ2VsbFtdIHtcbiAgY29uc3QgcGlwZXM6IG51bWJlcltdID0gW107XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgcm93Lmxlbmd0aDsgaSsrKSB7XG4gICAgaWYgKHJvd1tpXSA9PT0gJ1xcXFwnKSBpKys7XG4gICAgZWxzZSBpZiAocm93W2ldID09PSAnfCcpIHBpcGVzLnB1c2goaSk7XG4gIH1cbiAgY29uc3QgY2VsbHM6IENlbGxbXSA9IFtdO1xuICBjb25zdCBlZGdlcyA9IFstMSwgLi4ucGlwZXMsIHJvdy5sZW5ndGhdO1xuICBmb3IgKGxldCBpID0gMDsgaSArIDEgPCBlZGdlcy5sZW5ndGg7IGkrKykge1xuICAgIGNvbnN0IHN0YXJ0ID0gZWRnZXNbaV0hICsgMTtcbiAgICBjb25zdCBlbmQgPSBlZGdlc1tpICsgMV0hO1xuICAgIGxldCBmcm9tID0gc3RhcnQ7XG4gICAgbGV0IHRvID0gZW5kO1xuICAgIHdoaWxlIChmcm9tIDwgdG8gJiYgU1BBQ0UudGVzdChyb3dbZnJvbV0hKSkgZnJvbSsrO1xuICAgIHdoaWxlICh0byA+IGZyb20gJiYgU1BBQ0UudGVzdChyb3dbdG8gLSAxXSEpKSB0by0tO1xuICAgIGlmIChmcm9tIDwgdG8pIGNlbGxzLnB1c2goeyBmcm9tLCB0byB9KTtcbiAgICAvLyBOb3RoaW5nIGJlZm9yZSB0aGUgZmlyc3QgcGlwZSBvciBhZnRlciB0aGUgbGFzdCBvbmUgaXMgdGhlIHJvdydzIGVkZ2UsIG5vdCBhIGNlbGwuXG4gICAgZWxzZSBpZiAoaSA+IDAgJiYgaSArIDIgPCBlZGdlcy5sZW5ndGgpIGNlbGxzLnB1c2goeyBmcm9tOiBNYXRoLm1pbihzdGFydCArIDEsIGVuZCksIHRvOiBNYXRoLm1pbihzdGFydCArIDEsIGVuZCkgfSk7XG4gIH1cbiAgcmV0dXJuIGNlbGxzO1xufVxuXG4vKiogQW4gaW5kZW50ZWQgbGluZSBpcyBjb2RlLCB1bmxlc3MgaXQgYmVsb25ncyB0byBhIGxpc3QgaXRlbSBhYm92ZSBpdC4gKi9cbmZ1bmN0aW9uIGlzQ29kZShkb2M6IExpbmVzLCBuOiBudW1iZXIpOiBib29sZWFuIHtcbiAgaWYgKCFJTkRFTlRFRC50ZXN0KGRvYy5saW5lKG4pLnRleHQpKSByZXR1cm4gZmFsc2U7XG4gIGZvciAobGV0IGFib3ZlID0gbiAtIDE7IGFib3ZlID4gMDsgYWJvdmUtLSkge1xuICAgIGNvbnN0IHsgdGV4dCB9ID0gZG9jLmxpbmUoYWJvdmUpO1xuICAgIGlmIChMSVNULnRlc3QodGV4dCkpIHJldHVybiBmYWxzZTtcbiAgICBpZiAodGV4dC50cmltKCkgJiYgIS9eXFxzLy50ZXN0KHRleHQpKSByZXR1cm4gdHJ1ZTtcbiAgfVxuICByZXR1cm4gdHJ1ZTtcbn1cblxuLyoqIGByb3dBdGAgZ2l2ZXMgYSBsaW5lJ3MgcGxhY2UgaW4gaXRzIHRhYmxlICgwIGlzIHRoZSBoZWFkKSwgb3IgLTEgd2hlbiB0aGUgZWRpdG9yIGRvZXMgbm90IG1hcmsgaXQgYXMgYSB0YWJsZSdzIHJvdy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBmaW5kVGFibGVzKGRvYzogTGluZXMsIHJvd0F0OiAobjogbnVtYmVyKSA9PiBudW1iZXIpOiBUYWJsZVtdIHtcbiAgY29uc3QgdGFibGVzOiBUYWJsZVtdID0gW107XG4gIGZvciAobGV0IG4gPSAxOyBuIDwgZG9jLmxpbmVzOyBuKyspIHtcbiAgICBpZiAocm93QXQobikgIT09IDAgfHwgcm93QXQobiArIDEpICE9PSAxKSBjb250aW51ZTtcbiAgICBsZXQgZW5kID0gbiArIDE7XG4gICAgd2hpbGUgKGVuZCA8IGRvYy5saW5lcyAmJiByb3dBdChlbmQgKyAxKSA+IDEgJiYgIU9USEVSLnRlc3QoZG9jLmxpbmUoZW5kICsgMSkudGV4dCkpIGVuZCsrO1xuICAgIGNvbnN0IGhlYWQgPSBkb2MubGluZShuKTtcbiAgICBjb25zdCBoZWFkcyA9IGNlbGxzT2YoaGVhZC50ZXh0KS5sZW5ndGg7XG4gICAgaWYgKGhlYWRzICYmIGhlYWRzID09PSBjZWxsc09mKGRvYy5saW5lKG4gKyAxKS50ZXh0KS5sZW5ndGggJiYgIU9USEVSLnRlc3QoaGVhZC50ZXh0KSAmJiAhaXNDb2RlKGRvYywgbikpIHtcbiAgICAgIGNvbnN0IHRleHQgPSBBcnJheS5mcm9tKHsgbGVuZ3RoOiBlbmQgLSBuICsgMSB9LCAoXywgaSkgPT4gZG9jLmxpbmUobiArIGkpLnRleHQpLmpvaW4oJ1xcbicpO1xuICAgICAgdGFibGVzLnB1c2goeyBmcm9tOiBoZWFkLmZyb20sIHRvOiBkb2MubGluZShlbmQpLnRvLCB0ZXh0IH0pO1xuICAgIH1cbiAgICBuID0gZW5kO1xuICB9XG4gIHJldHVybiB0YWJsZXM7XG59XG5cbi8qKiBTdGFuZHMgaW4gYW4gZW1wdHkgY2VsbDogdGhlIHJlbmRlcmVyIGxlYXZlcyBvdXQgYSBjZWxsIHdpdGggbm90aGluZyBpbiBpdCwgYW5kIHRoZSBuZXh0IG9uZXMgbW92ZSB0byB0aGUgbGVmdC4gKi9cbmV4cG9ydCBjb25zdCBFTVBUWSA9ICdcXHUyMDBiJztcblxuLyoqIFRoZSB0YWJsZSBhcyBnaXZlbiB0byB0aGUgcmVuZGVyZXI6IGV2ZXJ5IHJvdyBmcm9tIHRoZSBlZGdlLCB3aXRoIGFsbCBpdHMgY2VsbHMuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd2FibGUodGV4dDogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3Qgcm93cyA9IHRleHQuc3BsaXQoJ1xcbicpLm1hcCgocm93KSA9PiBjZWxsc09mKHJvdykubWFwKChjKSA9PiByb3cuc2xpY2UoYy5mcm9tLCBjLnRvKSB8fCBFTVBUWSkpO1xuICBjb25zdCB3aWR0aCA9IHJvd3NbMF0hLmxlbmd0aDtcbiAgcmV0dXJuIHJvd3MubWFwKChyb3cpID0+IGB8ICR7Wy4uLnJvdywgLi4uQXJyYXk8c3RyaW5nPihNYXRoLm1heCgwLCB3aWR0aCAtIHJvdy5sZW5ndGgpKS5maWxsKEVNUFRZKV0uam9pbignIHwgJyl9IHxgKS5qb2luKCdcXG4nKTtcbn1cblxuLyoqIFdoZXJlIGluIHRoZSB0YWJsZSdzIHRleHQgdGhlIGN1cnNvciBnb2VzIGZvciBhIGRyYXduIGNlbGw6IHRoZSBlbmQgb2YgaXRzIHRleHQuIGByb3dgIDAgaXMgdGhlIGhlYWQuICovXG5leHBvcnQgZnVuY3Rpb24gcGxhY2VPZih0ZXh0OiBzdHJpbmcsIHJvdzogbnVtYmVyLCBjb2w6IG51bWJlcik6IG51bWJlciB7XG4gIGNvbnN0IHJvd3MgPSB0ZXh0LnNwbGl0KCdcXG4nKTtcbiAgY29uc3QgbiA9IE1hdGgubWluKHJvdyA9PT0gMCA/IDAgOiByb3cgKyAxLCByb3dzLmxlbmd0aCAtIDEpO1xuICBjb25zdCBsaW5lID0gcm93c1tuXSE7XG4gIGNvbnN0IHN0YXJ0ID0gcm93cy5zbGljZSgwLCBuKS5yZWR1Y2UoKHN1bSwgcikgPT4gc3VtICsgci5sZW5ndGggKyAxLCAwKTtcbiAgLy8gQSBjZWxsIHRoZSByb3cgZG9lcyBub3QgaGF2ZSBpcyBkcmF3biBlbXB0eTogdGhlIGVuZCBvZiB0aGUgcm93IGlzIHdoZXJlIGl0IHdvdWxkIGJlIHdyaXR0ZW4uXG4gIHJldHVybiBzdGFydCArIChjZWxsc09mKGxpbmUpW2NvbF0/LnRvID8/IGxpbmUubGVuZ3RoKTtcbn1cbiIsICIvLyBBIGRyYXduIHRhYmxlIGluIHRoZSBlZGl0b3IsIGFuZCB3aGF0IGEgY2xpY2sgb24gaXQgZG9lcy5cbmltcG9ydCB7IEVkaXRvclZpZXcsIFdpZGdldFR5cGUgfSBmcm9tICdAY29kZW1pcnJvci92aWV3JztcbmltcG9ydCB7IENvbXBvbmVudCwgTWFya2Rvd25SZW5kZXJlciwgdHlwZSBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBkcmF3YWJsZSwgRU1QVFksIHBsYWNlT2YgfSBmcm9tICcuL3RhYmxlJztcblxuLyoqIFRoZXNlIGRvIHNvbWV0aGluZyBvZiB0aGVpciBvd24gd2hlbiBjbGlja2VkLiAqL1xuY29uc3QgQUNUUyA9ICdhLCBidXR0b24sIGlucHV0LCBzZWxlY3QsIHRleHRhcmVhLCBzdW1tYXJ5LCBsYWJlbCwgYXVkaW8sIHZpZGVvLCBpZnJhbWUnO1xuXG5jb25zdCBkcmF3biA9IG5ldyBXZWFrTWFwPEhUTUxFbGVtZW50LCAoKSA9PiB2b2lkPigpO1xuXG5leHBvcnQgY2xhc3MgVGFibGVXaWRnZXQgZXh0ZW5kcyBXaWRnZXRUeXBlIHtcbiAgY29uc3RydWN0b3IocHJpdmF0ZSBhcHA6IEFwcCwgcHJpdmF0ZSB0ZXh0OiBzdHJpbmcsIHByaXZhdGUgcGF0aDogc3RyaW5nKSB7XG4gICAgc3VwZXIoKTtcbiAgfVxuXG4gIGVxKG90aGVyOiBUYWJsZVdpZGdldCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiBvdGhlci50ZXh0ID09PSB0aGlzLnRleHQgJiYgb3RoZXIucGF0aCA9PT0gdGhpcy5wYXRoO1xuICB9XG5cbiAgdG9ET00oY206IEVkaXRvclZpZXcpOiBIVE1MRWxlbWVudCB7XG4gICAgY29uc3QgZG9jID0gY20uZG9tLm93bmVyRG9jdW1lbnQ7XG4gICAgY29uc3QgZWwgPSBkb2MuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgZWwuY2xhc3NOYW1lID0gJ2NtLWVtYmVkLWJsb2NrIGNtLXRhYmxlLXdpZGdldCBtYXJrZG93bi1yZW5kZXJlZCc7XG4gICAgZWwuY29udGVudEVkaXRhYmxlID0gJ2ZhbHNlJztcbiAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdtb3VzZWRvd24nLCAoZSkgPT4gdGhpcy5wcmVzcyhjbSwgZWwsIGUpKTtcbiAgICBjb25zdCBjb21wb25lbnQgPSBuZXcgQ29tcG9uZW50KCk7XG4gICAgY29tcG9uZW50LmxvYWQoKTtcbiAgICAvLyBQaWN0dXJlcyBhbmQgb3RoZXIgcGx1Z2lucyBjYW4gY2hhbmdlIGl0cyBoZWlnaHQgYXQgYW55IHRpbWUgYWZ0ZXIgaXQgaXMgZHJhd246IHRoZSBsaW5lcyBiZWxvdyBtb3ZlIHdpdGggaXQuXG4gICAgY29uc3Qgc2l6ZXMgPSBuZXcgZG9jLmRlZmF1bHRWaWV3IS5SZXNpemVPYnNlcnZlcigoKSA9PiBjbS5yZXF1ZXN0TWVhc3VyZSgpKTtcbiAgICBzaXplcy5vYnNlcnZlKGVsKTtcbiAgICBkcmF3bi5zZXQoZWwsICgpID0+IHtcbiAgICAgIHNpemVzLmRpc2Nvbm5lY3QoKTtcbiAgICAgIGNvbXBvbmVudC51bmxvYWQoKTtcbiAgICB9KTtcbiAgICBNYXJrZG93blJlbmRlcmVyLnJlbmRlcih0aGlzLmFwcCwgZHJhd2FibGUodGhpcy50ZXh0KSwgZWwsIHRoaXMucGF0aCwgY29tcG9uZW50KS50aGVuKFxuICAgICAgKCkgPT4gY20ucmVxdWVzdE1lYXN1cmUoKSxcbiAgICAgIChlOiB1bmtub3duKSA9PiBjb25zb2xlLmVycm9yKCd0YWJsZXMtd2hpbGUtZWRpdGluZzogY291bGQgbm90IGRyYXcgYSB0YWJsZScsIGUpLFxuICAgICk7XG4gICAgZm9yIChjb25zdCBjZWxsIG9mIEFycmF5LmZyb20oZWwucXVlcnlTZWxlY3RvckFsbCgndGgsIHRkJykpKSBpZiAoY2VsbC50ZXh0Q29udGVudCA9PT0gRU1QVFkpIGNlbGwudGV4dENvbnRlbnQgPSAnJztcbiAgICByZXR1cm4gZWw7XG4gIH1cblxuICBkZXN0cm95KGVsOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGRyYXduLmdldChlbCk/LigpO1xuICAgIGRyYXduLmRlbGV0ZShlbCk7XG4gIH1cblxuICAvKiogVGhlIGVkaXRvciBsZWF2ZXMgZXZlcnl0aGluZyBpbiB0aGUgdGFibGUgYWxvbmUuICovXG4gIGlnbm9yZUV2ZW50KCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgcHJpdmF0ZSBwcmVzcyhjbTogRWRpdG9yVmlldywgZWw6IEhUTUxFbGVtZW50LCBlOiBNb3VzZUV2ZW50KTogdm9pZCB7XG4gICAgaWYgKGUuYnV0dG9uICE9PSAwKSByZXR1cm47XG4gICAgY29uc3QgdGFyZ2V0ID0gZS50YXJnZXQgYXMgSFRNTEVsZW1lbnQ7XG4gICAgY29uc3QgYWN0cyA9IHRhcmdldC5jbG9zZXN0KEFDVFMpO1xuICAgIGlmIChhY3RzICYmIGVsLmNvbnRhaW5zKGFjdHMpKSB7XG4gICAgICAvLyBUaGUgY2xpY2sgc3RpbGwgb3BlbnMgdGhlIGxpbmssIGFuZCB0aGUgY3Vyc29yIHN0YXlzIHdoZXJlIGl0IGlzLlxuICAgICAgaWYgKGFjdHMudGFnTmFtZSA9PT0gJ0EnKSBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IGNlbGwgPSBjZWxsQXQoZWwsIHRhcmdldCwgZS5jbGllbnRZKTtcbiAgICBpZiAoIWNlbGwpIHJldHVybjtcbiAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgY29uc3QgaGVhZCA9IGNtLnBvc0F0RE9NKGVsKSArIHBsYWNlT2YodGhpcy50ZXh0LCBjZWxsLnJvdywgY2VsbC5jb2wpO1xuICAgIGNvbnN0IHsgYW5jaG9yIH0gPSBjbS5zdGF0ZS5zZWxlY3Rpb24ubWFpbjtcbiAgICBjbS5kaXNwYXRjaCh7IHNlbGVjdGlvbjogeyBhbmNob3I6IGUuc2hpZnRLZXkgPyBhbmNob3IgOiBoZWFkLCBoZWFkIH0sIHNjcm9sbEludG9WaWV3OiB0cnVlLCB1c2VyRXZlbnQ6ICdzZWxlY3QucG9pbnRlcicgfSk7XG4gICAgY20uZm9jdXMoKTtcbiAgfVxufVxuXG4vKiogVGhlIGNlbGwgdGhhdCB3YXMgY2xpY2tlZC4gQmVzaWRlIGEgbmFycm93IHRhYmxlLCB0aGUgbGFzdCBjZWxsIG9mIHRoZSByb3cgYXQgdGhhdCBoZWlnaHQuICovXG5mdW5jdGlvbiBjZWxsQXQoZWw6IEhUTUxFbGVtZW50LCB0YXJnZXQ6IEhUTUxFbGVtZW50LCB5OiBudW1iZXIpOiB7IHJvdzogbnVtYmVyOyBjb2w6IG51bWJlciB9IHwgbnVsbCB7XG4gIGNvbnN0IHJvd3MgPSBBcnJheS5mcm9tKGVsLnF1ZXJ5U2VsZWN0b3IoJ3RhYmxlJyk/LnJvd3MgPz8gW10pO1xuICBmb3IgKGNvbnN0IFtyb3csIHsgY2VsbHMgfV0gb2Ygcm93cy5lbnRyaWVzKCkpIHtcbiAgICBjb25zdCBjb2wgPSBBcnJheS5mcm9tKGNlbGxzKS5maW5kSW5kZXgoKGNlbGwpID0+IGNlbGwuY29udGFpbnModGFyZ2V0KSk7XG4gICAgaWYgKGNvbCA+PSAwKSByZXR1cm4geyByb3csIGNvbCB9O1xuICB9XG4gIC8vIFdpdGggbW9yZSB0byB0aGUgc2lkZSwgaXQgaXMgdGhlIHNjcm9sbCBiYXIgdGhhdCB3YXMgcHJlc3NlZC5cbiAgaWYgKGVsLnNjcm9sbFdpZHRoID4gZWwuY2xpZW50V2lkdGgpIHJldHVybiBudWxsO1xuICBjb25zdCByb3cgPSByb3dzLmZpbmRJbmRleCgocikgPT4geSA8IHIuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkuYm90dG9tKTtcbiAgcmV0dXJuIHJvdyA8IDAgPyBudWxsIDogeyByb3csIGNvbDogcm93c1tyb3ddIS5jZWxscy5sZW5ndGggLSAxIH07XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQ0EsSUFBQUEsbUJBQXVCOzs7QUNBdkIsZUFBMEI7QUFDMUIsbUJBQW9GO0FBQ3BGLElBQUFDLGVBQWlGO0FBRWpGLElBQUFDLG1CQUFrRTs7O0FDY2xFLElBQU0sUUFBUTtBQUVkLElBQU0sUUFBUTtBQUNkLElBQU0sT0FBTztBQUNiLElBQU0sV0FBVztBQUdWLFNBQVMsUUFBUSxLQUFxQjtBQUMzQyxRQUFNLFFBQWtCLENBQUM7QUFDekIsV0FBUyxJQUFJLEdBQUcsSUFBSSxJQUFJLFFBQVEsS0FBSztBQUNuQyxRQUFJLElBQUksQ0FBQyxNQUFNLEtBQU07QUFBQSxhQUNaLElBQUksQ0FBQyxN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Q3JDLFFBQVEsQ0FBQyxVQUFVLEtBQUssS0FBSyxLQUFLO0FBQUEsSUFDbEMsUUFBUSxDQUFDLEtBQUssT0FDWixHQUFHLGNBQWMsR0FBRyxhQUFhLElBQUksU0FBUyxPQUFPLEdBQUcsS0FBSyxLQUFLLElBQUksU0FBa0Isb0JBQVcsR0FBRyxLQUFLLElBQUksS0FBSyxLQUFLLEdBQUcsS0FBSyxJQUFJO0FBQUEsSUFDdkksU0FBUyxDQUFDLE1BQU0sd0JBQVcsWUFBWSxLQUFLLEdBQUcsQ0FBQ0MsV0FBVUEsT0FBTSxNQUFNO0FBQUEsRUFDeEUsQ0FBQztBQUNELFNBQU8sQ0FBQyxPQUFPLFdBQVcsa0JBQUssS0FBSyxvQkFBTyxHQUFHLENBQUMsRUFBRSxLQUFLLGFBQWEsS0FBSyxNQUFNLElBQUksRUFBRSxHQUFHLEVBQUUsS0FBSyxXQUFXLEtBQUssTUFBTSxLQUFLLEVBQUUsQ0FBQyxDQUFDLENBQUMsQ0FBQztBQUNqSTs7O0FEaEZBLElBQXFCLGVBQXJCLGNBQTBDLHdCQUFPO0FBQUEsRUFDL0MsU0FBZTtBQUNiLFNBQUssd0JBQXdCLFdBQVcsS0FBSyxHQUFHLENBQUM7QUFBQSxFQUNuRDtBQUNGOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X3ZpZXciLCAiaW1wb3J0X29ic2lkaWFuIiwgInJvdyIsICJkcmF3biJdCn0K
