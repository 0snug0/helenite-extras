"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key2 of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key2) && key2 !== except)
        __defProp(to, key2, { get: () => from[key2], enumerable: !(desc = __getOwnPropDesc(from, key2)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => FileMentionsPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");

// src/mentions.ts
var import_view = require("@codemirror/view");

// src/list.ts
var HEIGHT = 240;
var LEAST = 80;
var GAP = 4;
var EDGE = 12;
var count = 0;
var FileList = class {
  /** `input` keeps the focus: it says for a screen reader which row is marked. */
  constructor(composer, input, pick) {
    this.input = input;
    this.pick = pick;
    this.el = composer.ownerDocument.createElement("div");
    this.el.className = "hel-composer-menu file-mentions-list";
    this.el.id = `file-mentions-${++count}`;
    this.el.setAttribute("role", "listbox");
    this.el.setAttribute("aria-label", "Files");
    this.el.hidden = true;
    composer.append(this.el);
  }
  input;
  pick;
  el;
  shown = [];
  active = 0;
  /** What the "/" list had put on the input. */
  controls = null;
  get open() {
    return !this.el.hidden;
  }
  get current() {
    return this.shown[this.active];
  }
  show(rows) {
    if (!rows.length) return this.close();
    if (!this.open) {
      this.controls = this.input.getAttribute("aria-controls");
      this.input.setAttribute("aria-controls", this.el.id);
    }
    this.shown = rows;
    this.el.replaceChildren(...rows.map((e, i) => this.row(e, i)));
    this.el.hidden = false;
    this.el.scrollTop = 0;
    this.input.setAttribute("aria-expanded", "true");
    this.place();
    this.mark(0);
  }
  close() {
    if (!this.open) return;
    this.el.hidden = true;
    this.el.replaceChildren();
    this.shown = [];
    if (this.controls) this.input.setAttribute("aria-controls", this.controls);
    else this.input.removeAttribute("aria-controls");
    this.input.setAttribute("aria-expanded", "false");
    this.input.removeAttribute("aria-activedescendant");
  }
  move(by) {
    this.mark((this.active + by + this.shown.length) % this.shown.length);
  }
  /** Over the box when there is more room there, else under it. Fixed to the window, so a short pane does not cut it. */
  place() {
    if (!this.open) return;
    const text = this.input.getBoundingClientRect();
    const box = this.input.closest(".hel-composer-host")?.getBoundingClientRect() ?? text;
    const top = Math.max(text.top, box.top);
    const bottom = Math.min(text.bottom, box.bottom);
    const height = this.input.ownerDocument.defaultView?.innerHeight ?? 0;
    const over = top >= height - bottom;
    const room = Math.max(LEAST, (over ? top : height - bottom) - EDGE);
    Object.assign(this.el.style, {
      left: `${text.left}px`,
      width: `${text.width}px`,
      maxHeight: `${Math.min(HEIGHT, room)}px`,
      top: over ? "" : `${bottom + GAP}px`,
      bottom: over ? `${height - top + GAP}px` : ""
    });
  }
  destroy() {
    this.close();
    this.el.remove();
  }
  row(e, i) {
    const doc = this.el.ownerDocument;
    const row = doc.createElement("div");
    row.className = "hel-composer-menu-item";
    row.id = `${this.el.id}-${i}`;
    row.setAttribute("role", "option");
    row.title = e.path;
    const name = doc.createElement("span");
    name.className = "hel-composer-menu-name";
    name.textContent = e.name;
    row.append(name);
    if (e.folder) {
      const folder = doc.createElement("span");
      folder.className = "hel-composer-menu-desc";
      folder.textContent = e.folder;
      row.append(folder);
    }
    row.addEventListener("mousedown", (ev) => {
      ev.preventDefault();
      this.pick(e);
    });
    return row;
  }
  mark(i) {
    this.active = i;
    [...this.el.children].forEach((row, k) => {
      row.classList.toggle("is-selected", k === i);
      row.setAttribute("aria-selected", String(k === i));
      if (k !== i) return;
      this.input.setAttribute("aria-activedescendant", row.id);
      if (row.offsetTop < this.el.scrollTop) this.el.scrollTop = row.offsetTop;
      else if (row.offsetTop + row.offsetHeight > this.el.scrollTop + this.el.clientHeight) this.el.scrollTop = row.offsetTop + row.offsetHeight - this.el.clientHeight;
    });
  }
};

// src/path.ts
var PLAIN = /^[\p{L}\p{M}\p{N}_./@+~-]+$/u;
function fromFolder(path, folder, root) {
  if (!folder) return path;
  const inside = path.startsWith(`${folder}/`) ? path.slice(folder.length + 1) : "";
  return inside || `${root.replace(/\/$/, "")}/${path}`;
}
var written = (path) => PLAIN.test(path) || path.includes('"') ? `@${path}` : `@"${path}"`;

// src/rank.ts
var MOST = 20;
var key = (s) => s.normalize("NFC").toLowerCase();
function entries(files, folders, recent) {
  const opened = new Map(recent.map((path, i) => [path, i]));
  const entry = (path, end) => {
    const cut = path.lastIndexOf("/");
    const name = path.slice(cut + 1) + end;
    return { path: path + end, name, folder: cut < 0 ? "" : path.slice(0, cut), nameKey: key(name), pathKey: key(path + end), recent: opened.get(path) ?? Infinity };
  };
  return [...files.map((f) => entry(f, "")), ...folders.map((f) => entry(f, "/"))];
}
function tier(e, q) {
  const at = e.nameKey.indexOf(q);
  if (at >= 0) return at ? 1 : 0;
  return e.pathKey.includes(q) ? 2 : -1;
}
var order = (a, b) => (
  // Infinity - Infinity is NaN, so the two are compared first.
  (a.recent === b.recent ? 0 : a.recent - b.recent) || a.path.length - b.path.length || (a.path < b.path ? -1 : 1)
);
function rank(all, query) {
  const q = key(query);
  const tiers = [[], [], []];
  for (const e of all) {
    const t = q ? tier(e, q) : e.recent < Infinity ? 0 : -1;
    if (t >= 0) tiers[t].push(e);
  }
  const out = [];
  for (const t of tiers) {
    if (out.length >= MOST) break;
    out.push(...t.sort(order));
  }
  return out.slice(0, MOST);
}

// src/word.ts
var REST = /^[\p{L}\p{N}_/-]*(?:\.[\p{L}\p{N}_/-]+)*/u;
function mentionAt(line, caret) {
  const before = /(?:^|\s)@(\S*)$/.exec(line.slice(0, caret));
  if (!before) return null;
  const typed = before[1];
  const rest = REST.exec(line.slice(caret))[0];
  return { from: caret - typed.length - 1, to: caret + rest.length, query: typed + rest };
}

// src/mentions.ts
var Mentions = class {
  constructor(cm, source) {
    this.cm = cm;
    this.source = source;
    cm.dom.addEventListener("keydown", this.key, true);
    cm.contentDOM.addEventListener("blur", this.close);
  }
  cm;
  source;
  list = null;
  all = null;
  /** Where the `@` is whose list was closed with Esc: it stays closed for that word. */
  left = null;
  queued = false;
  typed = false;
  gone = false;
  update(u) {
    if (u.docChanged && this.left !== null) this.left = u.changes.mapPos(this.left, 1);
    if (u.docChanged && u.transactions.some((t) => t.isUserEvent("input.type") || t.isUserEvent("delete"))) this.typed = true;
    if (!(this.typed || this.list?.open && (u.docChanged || u.selectionSet || u.geometryChanged)) || this.queued) return;
    this.queued = true;
    queueMicrotask(() => {
      this.queued = false;
      const typed = this.typed;
      this.typed = false;
      if (!this.gone && (typed || this.list?.open)) this.refresh();
    });
  }
  destroy() {
    this.gone = true;
    this.cm.dom.removeEventListener("keydown", this.key, true);
    this.cm.contentDOM.removeEventListener("blur", this.close);
    this.list?.destroy();
  }
  mention() {
    const { state } = this.cm;
    const { empty, head } = state.selection.main;
    if (!empty || state.selection.ranges.length > 1 || !state.facet(import_view.EditorView.editable)) return null;
    const line = state.doc.lineAt(head);
    const m = mentionAt(line.text, head - line.from);
    return m && { ...m, from: m.from + line.from, to: m.to + line.from };
  }
  refresh() {
    const composer = this.source.on() ? this.cm.dom.closest(".hel-composer") : null;
    const m = composer && this.mention();
    if (!m || m.from !== this.left) this.left = null;
    if (!m || this.left !== null) return this.close();
    this.all ??= this.source.entries();
    const rows = rank(this.all, m.query);
    if (!rows.length) return this.list?.close();
    this.list ??= new FileList(composer, this.cm.contentDOM, (e) => this.pick(e));
    this.list.show(rows);
  }
  close = () => {
    this.list?.close();
    this.all = null;
  };
  pick(e) {
    const m = this.mention();
    this.close();
    if (!m) return;
    const { state } = this.cm;
    const text = written(this.source.path(e, this.cm.dom));
    const next = state.sliceDoc(m.to, m.to + 1);
    const insert = next && next !== "\n" && /[\s\p{P}]/u.test(next) ? text : `${text} `;
    const caret = m.from + insert.length + (next === " " ? 1 : 0);
    this.cm.dispatch({ changes: { from: m.from, to: m.to, insert }, selection: { anchor: caret }, scrollIntoView: true, userEvent: "input.complete" });
  }
  key = (e) => {
    if (!this.list?.open || e.isComposing || this.cm.composing || e.keyCode === 229) return;
    const current = this.list.current;
    if (e.key === "ArrowDown") this.list.move(1);
    else if (e.key === "ArrowUp") this.list.move(-1);
    else if (current && (e.key === "Tab" || e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey)) this.pick(current);
    else if (e.key === "Escape") {
      this.left = this.mention()?.from ?? null;
      this.close();
    } else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
};
var fileMentions = (source) => import_view.ViewPlugin.define((cm) => new Mentions(cm, source));

// src/session.ts
var VAULT_FOLDER = ".";
function folderOf(view) {
  if (!view) return "";
  const box = view;
  const folder = view.getState().folder ?? (view.getViewType() === "helenite-new-session" ? box.folder ?? box.plugin?.folders?.last?.() : void 0);
  return typeof folder === "string" && folder !== VAULT_FOLDER ? folder : "";
}
function sessionFolder(app, box) {
  let view;
  app.workspace.iterateAllLeaves((leaf) => {
    if (leaf.view?.containerEl.contains(box)) view = leaf.view;
  });
  return folderOf(view);
}

// src/main.ts
var FileMentionsPlugin = class extends import_obsidian.Plugin {
  onload() {
    const { vault, workspace } = this.app;
    let on = true;
    this.register(() => on = false);
    this.registerEditorExtension(
      fileMentions({
        on: () => on,
        entries: () => entries(vault.getFiles().map((f) => f.path), vault.getAllFolders().map((f) => f.path), workspace.getLastOpenFiles()),
        path: (e, box) => fromFolder(e.path, sessionFolder(this.app, box), vault.adapter instanceof import_obsidian.FileSystemAdapter ? vault.adapter.getBasePath() : "")
      })
    );
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL21lbnRpb25zLnRzIiwgIi4uL3NyYy9saXN0LnRzIiwgIi4uL3NyYy9wYXRoLnRzIiwgIi4uL3NyYy9yYW5rLnRzIiwgIi4uL3NyYy93b3JkLnRzIiwgIi4uL3NyYy9zZXNzaW9uLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBQb2ludCBhdCBhIGZpbGU6IGBAYCBpbiBhIHNlc3Npb24ncyBtZXNzYWdlIGJveCBsaXN0cyBmaWxlcyBhbmQgZm9sZGVycywgYW5kIGEgcGljayB3cml0ZXMgdGhlIHBhdGguXG5pbXBvcnQgeyBGaWxlU3lzdGVtQWRhcHRlciwgUGx1Z2luIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgZmlsZU1lbnRpb25zIH0gZnJvbSAnLi9tZW50aW9ucyc7XG5pbXBvcnQgeyBmcm9tRm9sZGVyIH0gZnJvbSAnLi9wYXRoJztcbmltcG9ydCB7IGVudHJpZXMgfSBmcm9tICcuL3JhbmsnO1xuaW1wb3J0IHsgc2Vzc2lvbkZvbGRlciB9IGZyb20gJy4vc2Vzc2lvbic7XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIEZpbGVNZW50aW9uc1BsdWdpbiBleHRlbmRzIFBsdWdpbiB7XG4gIG9ubG9hZCgpOiB2b2lkIHtcbiAgICBjb25zdCB7IHZhdWx0LCB3b3Jrc3BhY2UgfSA9IHRoaXMuYXBwO1xuICAgIGxldCBvbiA9IHRydWU7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiAob24gPSBmYWxzZSkpO1xuICAgIC8vIEV2ZXJ5IGVkaXRvciBsb2FkcyB0aGlzLCBub3RlcyB0b286IGl0IGFjdHMgb25seSBpbnNpZGUgYSBtZXNzYWdlIGJveCAoYC5oZWwtY29tcG9zZXJgKS5cbiAgICB0aGlzLnJlZ2lzdGVyRWRpdG9yRXh0ZW5zaW9uKFxuICAgICAgZmlsZU1lbnRpb25zKHtcbiAgICAgICAgb246ICgpID0+IG9uLFxuICAgICAgICBlbnRyaWVzOiAoKSA9PiBlbnRyaWVzKHZhdWx0LmdldEZpbGVzKCkubWFwKChmKSA9PiBmLnBhdGgpLCB2YXVsdC5nZXRBbGxGb2xkZXJzKCkubWFwKChmKSA9PiBmLnBhdGgpLCB3b3Jrc3BhY2UuZ2V0TGFzdE9wZW5GaWxlcygpKSxcbiAgICAgICAgcGF0aDogKGUsIGJveCkgPT4gZnJvbUZvbGRlcihlLnBhdGgsIHNlc3Npb25Gb2xkZXIodGhpcy5hcHAsIGJveCksIHZhdWx0LmFkYXB0ZXIgaW5zdGFuY2VvZiBGaWxlU3lzdGVtQWRhcHRlciA/IHZhdWx0LmFkYXB0ZXIuZ2V0QmFzZVBhdGgoKSA6ICcnKSxcbiAgICAgIH0pLFxuICAgICk7XG4gIH1cbn1cbiIsICIvLyBUaWVzIHRoZSBsaXN0IHRvIGEgbWVzc2FnZSBib3g6IHdoZW4gaXQgb3BlbnMsIHdoYXQgdGhlIGtleXMgZG8gd2hpbGUgaXQgaXMgb3BlbiwgYW5kIHdoYXQgYSBwaWNrIHdyaXRlcy5cbmltcG9ydCB0eXBlIHsgRXh0ZW5zaW9uIH0gZnJvbSAnQGNvZGVtaXJyb3Ivc3RhdGUnO1xuaW1wb3J0IHsgRWRpdG9yVmlldywgVmlld1BsdWdpbiwgdHlwZSBWaWV3VXBkYXRlIH0gZnJvbSAnQGNvZGVtaXJyb3Ivdmlldyc7XG5pbXBvcnQgeyBGaWxlTGlzdCB9IGZyb20gJy4vbGlzdCc7XG5pbXBvcnQgeyB3cml0dGVuIH0gZnJvbSAnLi9wYXRoJztcbmltcG9ydCB7IHJhbmssIHR5cGUgRW50cnkgfSBmcm9tICcuL3JhbmsnO1xuaW1wb3J0IHsgbWVudGlvbkF0LCB0eXBlIE1lbnRpb24gfSBmcm9tICcuL3dvcmQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFNvdXJjZSB7XG4gIC8qKiBGYWxzZSBvbmNlIHRoZSBwbHVnaW4gaXMgb2ZmOiBhIGJveCBkcmF3biBiZWZvcmUga2VlcHMgdGhlIGV4dGVuc2lvbi4gKi9cbiAgb24oKTogYm9vbGVhbjtcbiAgLyoqIFRoZSBmaWxlcyBhbmQgZm9sZGVycyB0byBwaWNrIGZyb20sIHJlYWQgYXMgdGhlIGxpc3Qgb3BlbnMuICovXG4gIGVudHJpZXMoKTogRW50cnlbXTtcbiAgLyoqIFRoZSBwYXRoIGFzIHRoZSBzZXNzaW9uIGJlaGluZCB0aGlzIGJveCBmaW5kcyBpdC4gKi9cbiAgcGF0aChlbnRyeTogRW50cnksIGJveDogSFRNTEVsZW1lbnQpOiBzdHJpbmc7XG59XG5cbmNsYXNzIE1lbnRpb25zIHtcbiAgcHJpdmF0ZSBsaXN0OiBGaWxlTGlzdCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGFsbDogRW50cnlbXSB8IG51bGwgPSBudWxsO1xuICAvKiogV2hlcmUgdGhlIGBAYCBpcyB3aG9zZSBsaXN0IHdhcyBjbG9zZWQgd2l0aCBFc2M6IGl0IHN0YXlzIGNsb3NlZCBmb3IgdGhhdCB3b3JkLiAqL1xuICBwcml2YXRlIGxlZnQ6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHF1ZXVlZCA9IGZhbHNlO1xuICBwcml2YXRlIHR5cGVkID0gZmFsc2U7XG4gIHByaXZhdGUgZ29uZSA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgcmVhZG9ubHkgY206IEVkaXRvclZpZXcsIHByaXZhdGUgcmVhZG9ubHkgc291cmNlOiBTb3VyY2UpIHtcbiAgICAvLyBPbiB0aGUgd2F5IGRvd24gdG8gdGhlIHRleHQ6IHRoZSBib3ggc2VuZHMgb24gRW50ZXIsIGFuZCBFc2Mgc3RvcHMgdGhlIHR1cm4sIGZyb20gbGlzdGVuZXJzIG9uIHRoZSB0ZXh0IGFuZCBhYm92ZS5cbiAgICBjbS5kb20uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIHRoaXMua2V5LCB0cnVlKTtcbiAgICBjbS5jb250ZW50RE9NLmFkZEV2ZW50TGlzdGVuZXIoJ2JsdXInLCB0aGlzLmNsb3NlKTtcbiAgfVxuXG4gIHVwZGF0ZSh1OiBWaWV3VXBkYXRlKTogdm9pZCB7XG4gICAgaWYgKHUuZG9jQ2hhbmdlZCAmJiB0aGlzLmxlZnQgIT09IG51bGwpIHRoaXMubGVmdCA9IHUuY2hhbmdlcy5tYXBQb3ModGhpcy5sZWZ0LCAxKTtcbiAgICAvLyBPbmx5IHR5cGluZyBvcGVucyBpdCwgbmV2ZXIgYSBwYXN0ZSwgYSByZXN0b3JlZCBkcmFmdCBvciBhIGNsaWNrOiBFbnRlciBvbiBhIGZpbmlzaGVkIHBhdGggc2VuZHMuXG4gICAgaWYgKHUuZG9jQ2hhbmdlZCAmJiB1LnRyYW5zYWN0aW9ucy5zb21lKCh0KSA9PiB0LmlzVXNlckV2ZW50KCdpbnB1dC50eXBlJykgfHwgdC5pc1VzZXJFdmVudCgnZGVsZXRlJykpKSB0aGlzLnR5cGVkID0gdHJ1ZTtcbiAgICBpZiAoISh0aGlzLnR5cGVkIHx8ICh0aGlzLmxpc3Q/Lm9wZW4gJiYgKHUuZG9jQ2hhbmdlZCB8fCB1LnNlbGVjdGlvblNldCB8fCB1Lmdlb21ldHJ5Q2hhbmdlZCkpKSB8fCB0aGlzLnF1ZXVlZCkgcmV0dXJuO1xuICAgIHRoaXMucXVldWVkID0gdHJ1ZTtcbiAgICAvLyBPbmNlIHRoZSBib3ggaGFzIHNlZW4gdGhlIGNoYW5nZSB0b286IGl0cyBcIi9cIiBsaXN0IHJlc2V0cyB3aGF0IHRoZSB0ZXh0IHNheXMgYWJvdXQgYW4gb3BlbiBsaXN0LlxuICAgIHF1ZXVlTWljcm90YXNrKCgpID0+IHtcbiAgICAgIHRoaXMucXVldWVkID0gZmFsc2U7XG4gICAgICBjb25zdCB0eXBlZCA9IHRoaXMudHlwZWQ7XG4gICAgICB0aGlzLnR5cGVkID0gZmFsc2U7XG4gICAgICBpZiAoIXRoaXMuZ29uZSAmJiAodHlwZWQgfHwgdGhpcy5saXN0Py5vcGVuKSkgdGhpcy5yZWZyZXNoKCk7XG4gICAgfSk7XG4gIH1cblxuICBkZXN0cm95KCk6IHZvaWQge1xuICAgIHRoaXMuZ29uZSA9IHRydWU7XG4gICAgdGhpcy5jbS5kb20ucmVtb3ZlRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIHRoaXMua2V5LCB0cnVlKTtcbiAgICB0aGlzLmNtLmNvbnRlbnRET00ucmVtb3ZlRXZlbnRMaXN0ZW5lcignYmx1cicsIHRoaXMuY2xvc2UpO1xuICAgIHRoaXMubGlzdD8uZGVzdHJveSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBtZW50aW9uKCk6IE1lbnRpb24gfCBudWxsIHtcbiAgICBjb25zdCB7IHN0YXRlIH0gPSB0aGlzLmNtO1xuICAgIGNvbnN0IHsgZW1wdHksIGhlYWQgfSA9IHN0YXRlLnNlbGVjdGlvbi5tYWluO1xuICAgIGlmICghZW1wdHkgfHwgc3RhdGUuc2VsZWN0aW9uLnJhbmdlcy5sZW5ndGggPiAxIHx8ICFzdGF0ZS5mYWNldChFZGl0b3JWaWV3LmVkaXRhYmxlKSkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgbGluZSA9IHN0YXRlLmRvYy5saW5lQXQoaGVhZCk7XG4gICAgY29uc3QgbSA9IG1lbnRpb25BdChsaW5lLnRleHQsIGhlYWQgLSBsaW5lLmZyb20pO1xuICAgIHJldHVybiBtICYmIHsgLi4ubSwgZnJvbTogbS5mcm9tICsgbGluZS5mcm9tLCB0bzogbS50byArIGxpbmUuZnJvbSB9O1xuICB9XG5cbiAgcHJpdmF0ZSByZWZyZXNoKCk6IHZvaWQge1xuICAgIGNvbnN0IGNvbXBvc2VyID0gdGhpcy5zb3VyY2Uub24oKSA/IHRoaXMuY20uZG9tLmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCcuaGVsLWNvbXBvc2VyJykgOiBudWxsO1xuICAgIGNvbnN0IG0gPSBjb21wb3NlciAmJiB0aGlzLm1lbnRpb24oKTtcbiAgICBpZiAoIW0gfHwgbS5mcm9tICE9PSB0aGlzLmxlZnQpIHRoaXMubGVmdCA9IG51bGw7XG4gICAgaWYgKCFtIHx8IHRoaXMubGVmdCAhPT0gbnVsbCkgcmV0dXJuIHRoaXMuY2xvc2UoKTtcbiAgICB0aGlzLmFsbCA/Pz0gdGhpcy5zb3VyY2UuZW50cmllcygpO1xuICAgIGNvbnN0IHJvd3MgPSByYW5rKHRoaXMuYWxsLCBtLnF1ZXJ5KTtcbiAgICBpZiAoIXJvd3MubGVuZ3RoKSByZXR1cm4gdGhpcy5saXN0Py5jbG9zZSgpO1xuICAgIHRoaXMubGlzdCA/Pz0gbmV3IEZpbGVMaXN0KGNvbXBvc2VyLCB0aGlzLmNtLmNvbnRlbnRET00sIChlKSA9PiB0aGlzLnBpY2soZSkpO1xuICAgIHRoaXMubGlzdC5zaG93KHJvd3MpO1xuICB9XG5cbiAgcHJpdmF0ZSByZWFkb25seSBjbG9zZSA9ICgpOiB2b2lkID0+IHtcbiAgICB0aGlzLmxpc3Q/LmNsb3NlKCk7XG4gICAgdGhpcy5hbGwgPSBudWxsO1xuICB9O1xuXG4gIHByaXZhdGUgcGljayhlOiBFbnRyeSk6IHZvaWQge1xuICAgIGNvbnN0IG0gPSB0aGlzLm1lbnRpb24oKTtcbiAgICB0aGlzLmNsb3NlKCk7XG4gICAgaWYgKCFtKSByZXR1cm47XG4gICAgY29uc3QgeyBzdGF0ZSB9ID0gdGhpcy5jbTtcbiAgICBjb25zdCB0ZXh0ID0gd3JpdHRlbih0aGlzLnNvdXJjZS5wYXRoKGUsIHRoaXMuY20uZG9tKSk7XG4gICAgLy8gT25lIHNwYWNlIGFmdGVyIGl0LCB0byBnbyBvbiB0eXBpbmc6IHRoZSBvbmUgdGhhdCBpcyB0aGVyZSBhbHJlYWR5LCBpZiBhbnkuXG4gICAgY29uc3QgbmV4dCA9IHN0YXRlLnNsaWNlRG9jKG0udG8sIG0udG8gKyAxKTtcbiAgICBjb25zdCBpbnNlcnQgPSBuZXh0ICYmIG5leHQgIT09ICdcXG4nICYmIC9bXFxzXFxwe1B9XS91LnRlc3QobmV4dCkgPyB0ZXh0IDogYCR7dGV4dH0gYDtcbiAgICBjb25zdCBjYXJldCA9IG0uZnJvbSArIGluc2VydC5sZW5ndGggKyAobmV4dCA9PT0gJyAnID8gMSA6IDApO1xuICAgIHRoaXMuY20uZGlzcGF0Y2goeyBjaGFuZ2VzOiB7IGZyb206IG0uZnJvbSwgdG86IG0udG8sIGluc2VydCB9LCBzZWxlY3Rpb246IHsgYW5jaG9yOiBjYXJldCB9LCBzY3JvbGxJbnRvVmlldzogdHJ1ZSwgdXNlckV2ZW50OiAnaW5wdXQuY29tcGxldGUnIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZWFkb25seSBrZXkgPSAoZTogS2V5Ym9hcmRFdmVudCk6IHZvaWQgPT4ge1xuICAgIC8vIEFuIGlucHV0IG1ldGhvZCdzIG93biBrZXlzOiBpdHMgRW50ZXIgdGFrZXMgdGhlIHdvcmQgYmVpbmcgdHlwZWQuIDIyOSBpcyB3aGF0IGl0IHJlcG9ydHMgd2hlcmUgaXNDb21wb3NpbmcgaXMgbGF0ZS5cbiAgICBpZiAoIXRoaXMubGlzdD8ub3BlbiB8fCBlLmlzQ29tcG9zaW5nIHx8IHRoaXMuY20uY29tcG9zaW5nIHx8IGUua2V5Q29kZSA9PT0gMjI5KSByZXR1cm47XG4gICAgY29uc3QgY3VycmVudCA9IHRoaXMubGlzdC5jdXJyZW50O1xuICAgIGlmIChlLmtleSA9PT0gJ0Fycm93RG93bicpIHRoaXMubGlzdC5tb3ZlKDEpO1xuICAgIGVsc2UgaWYgKGUua2V5ID09PSAnQXJyb3dVcCcpIHRoaXMubGlzdC5tb3ZlKC0xKTtcbiAgICBlbHNlIGlmIChjdXJyZW50ICYmIChlLmtleSA9PT0gJ1RhYicgfHwgKGUua2V5ID09PSAnRW50ZXInICYmICFlLnNoaWZ0S2V5ICYmICFlLm1ldGFLZXkgJiYgIWUuY3RybEtleSkpKSB0aGlzLnBpY2soY3VycmVudCk7XG4gICAgZWxzZSBpZiAoZS5rZXkgPT09ICdFc2NhcGUnKSB7XG4gICAgICB0aGlzLmxlZnQgPSB0aGlzLm1lbnRpb24oKT8uZnJvbSA/PyBudWxsO1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgIH0gZWxzZSByZXR1cm47XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGUuc3RvcEltbWVkaWF0ZVByb3BhZ2F0aW9uKCk7XG4gIH07XG59XG5cbmV4cG9ydCBjb25zdCBmaWxlTWVudGlvbnMgPSAoc291cmNlOiBTb3VyY2UpOiBFeHRlbnNpb24gPT4gVmlld1BsdWdpbi5kZWZpbmUoKGNtKSA9PiBuZXcgTWVudGlvbnMoY20sIHNvdXJjZSkpO1xuIiwgIi8vIFRoZSBsaXN0IG9mIGZpbGVzOiB0aGUgbWVzc2FnZSBib3gncyBvd24gXCIvXCIgbGlzdCAoYHNsYXNoTWVudWAgaW4gcGFja2FnZXMvdWkvc3JjL2NvbXBvc2VyLnRzKSwgd2l0aCBmaWxlcyBpbiBpdC5cbmltcG9ydCB0eXBlIHsgRW50cnkgfSBmcm9tICcuL3JhbmsnO1xuXG4vKiogQXMgdGhlIFwiL1wiIGxpc3Q6IGl0cyBncmVhdGVzdCBoZWlnaHQsIHRoZSBsZWFzdCBpdCB0YWtlcywgYW5kIHRoZSBnYXAgdG8gdGhlIGJveCBhbmQgdG8gdGhlIHdpbmRvdydzIGVkZ2UuICovXG5jb25zdCBIRUlHSFQgPSAyNDA7XG5jb25zdCBMRUFTVCA9IDgwO1xuY29uc3QgR0FQID0gNDtcbmNvbnN0IEVER0UgPSAxMjtcblxubGV0IGNvdW50ID0gMDtcblxuZXhwb3J0IGNsYXNzIEZpbGVMaXN0IHtcbiAgcHJpdmF0ZSByZWFkb25seSBlbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc2hvd246IEVudHJ5W10gPSBbXTtcbiAgcHJpdmF0ZSBhY3RpdmUgPSAwO1xuICAvKiogV2hhdCB0aGUgXCIvXCIgbGlzdCBoYWQgcHV0IG9uIHRoZSBpbnB1dC4gKi9cbiAgcHJpdmF0ZSBjb250cm9sczogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG5cbiAgLyoqIGBpbnB1dGAga2VlcHMgdGhlIGZvY3VzOiBpdCBzYXlzIGZvciBhIHNjcmVlbiByZWFkZXIgd2hpY2ggcm93IGlzIG1hcmtlZC4gKi9cbiAgY29uc3RydWN0b3IoY29tcG9zZXI6IEhUTUxFbGVtZW50LCBwcml2YXRlIHJlYWRvbmx5IGlucHV0OiBIVE1MRWxlbWVudCwgcHJpdmF0ZSByZWFkb25seSBwaWNrOiAoZTogRW50cnkpID0+IHZvaWQpIHtcbiAgICB0aGlzLmVsID0gY29tcG9zZXIub3duZXJEb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICB0aGlzLmVsLmNsYXNzTmFtZSA9ICdoZWwtY29tcG9zZXItbWVudSBmaWxlLW1lbnRpb25zLWxpc3QnO1xuICAgIHRoaXMuZWwuaWQgPSBgZmlsZS1tZW50aW9ucy0keysrY291bnR9YDtcbiAgICB0aGlzLmVsLnNldEF0dHJpYnV0ZSgncm9sZScsICdsaXN0Ym94Jyk7XG4gICAgdGhpcy5lbC5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAnRmlsZXMnKTtcbiAgICB0aGlzLmVsLmhpZGRlbiA9IHRydWU7XG4gICAgY29tcG9zZXIuYXBwZW5kKHRoaXMuZWwpO1xuICB9XG5cbiAgZ2V0IG9wZW4oKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuICF0aGlzLmVsLmhpZGRlbjtcbiAgfVxuXG4gIGdldCBjdXJyZW50KCk6IEVudHJ5IHwgdW5kZWZpbmVkIHtcbiAgICByZXR1cm4gdGhpcy5zaG93blt0aGlzLmFjdGl2ZV07XG4gIH1cblxuICBzaG93KHJvd3M6IEVudHJ5W10pOiB2b2lkIHtcbiAgICBpZiAoIXJvd3MubGVuZ3RoKSByZXR1cm4gdGhpcy5jbG9zZSgpO1xuICAgIGlmICghdGhpcy5vcGVuKSB7XG4gICAgICB0aGlzLmNvbnRyb2xzID0gdGhpcy5pbnB1dC5nZXRBdHRyaWJ1dGUoJ2FyaWEtY29udHJvbHMnKTtcbiAgICAgIHRoaXMuaW5wdXQuc2V0QXR0cmlidXRlKCdhcmlhLWNvbnRyb2xzJywgdGhpcy5lbC5pZCk7XG4gICAgfVxuICAgIHRoaXMuc2hvd24gPSByb3dzO1xuICAgIHRoaXMuZWwucmVwbGFjZUNoaWxkcmVuKC4uLnJvd3MubWFwKChlLCBpKSA9PiB0aGlzLnJvdyhlLCBpKSkpO1xuICAgIHRoaXMuZWwuaGlkZGVuID0gZmFsc2U7XG4gICAgdGhpcy5lbC5zY3JvbGxUb3AgPSAwO1xuICAgIHRoaXMuaW5wdXQuc2V0QXR0cmlidXRlKCdhcmlhLWV4cGFuZGVkJywgJ3RydWUnKTtcbiAgICB0aGlzLnBsYWNlKCk7XG4gICAgdGhpcy5tYXJrKDApO1xuICB9XG5cbiAgY2xvc2UoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLm9wZW4pIHJldHVybjtcbiAgICB0aGlzLmVsLmhpZGRlbiA9IHRydWU7XG4gICAgdGhpcy5lbC5yZXBsYWNlQ2hpbGRyZW4oKTtcbiAgICB0aGlzLnNob3duID0gW107XG4gICAgaWYgKHRoaXMuY29udHJvbHMpIHRoaXMuaW5wdXQuc2V0QXR0cmlidXRlKCdhcmlhLWNvbnRyb2xzJywgdGhpcy5jb250cm9scyk7XG4gICAgZWxzZSB0aGlzLmlucHV0LnJlbW92ZUF0dHJpYnV0ZSgnYXJpYS1jb250cm9scycpO1xuICAgIHRoaXMuaW5wdXQuc2V0QXR0cmlidXRlKCdhcmlhLWV4cGFuZGVkJywgJ2ZhbHNlJyk7XG4gICAgdGhpcy5pbnB1dC5yZW1vdmVBdHRyaWJ1dGUoJ2FyaWEtYWN0aXZlZGVzY2VuZGFudCcpO1xuICB9XG5cbiAgbW92ZShieTogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5tYXJrKCh0aGlzLmFjdGl2ZSArIGJ5ICsgdGhpcy5zaG93bi5sZW5ndGgpICUgdGhpcy5zaG93bi5sZW5ndGgpO1xuICB9XG5cbiAgLyoqIE92ZXIgdGhlIGJveCB3aGVuIHRoZXJlIGlzIG1vcmUgcm9vbSB0aGVyZSwgZWxzZSB1bmRlciBpdC4gRml4ZWQgdG8gdGhlIHdpbmRvdywgc28gYSBzaG9ydCBwYW5lIGRvZXMgbm90IGN1dCBpdC4gKi9cbiAgcGxhY2UoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLm9wZW4pIHJldHVybjtcbiAgICBjb25zdCB0ZXh0ID0gdGhpcy5pbnB1dC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAvLyBBIGxvbmcgbWVzc2FnZSBpcyB0YWxsZXIgdGhhbiB0aGUgYm94IGl0IHNjcm9sbHMgaW4uXG4gICAgY29uc3QgYm94ID0gdGhpcy5pbnB1dC5jbG9zZXN0KCcuaGVsLWNvbXBvc2VyLWhvc3QnKT8uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkgPz8gdGV4dDtcbiAgICBjb25zdCB0b3AgPSBNYXRoLm1heCh0ZXh0LnRvcCwgYm94LnRvcCk7XG4gICAgY29uc3QgYm90dG9tID0gTWF0aC5taW4odGV4dC5ib3R0b20sIGJveC5ib3R0b20pO1xuICAgIGNvbnN0IGhlaWdodCA9IHRoaXMuaW5wdXQub3duZXJEb2N1bWVudC5kZWZhdWx0Vmlldz8uaW5uZXJIZWlnaHQgPz8gMDtcbiAgICBjb25zdCBvdmVyID0gdG9wID49IGhlaWdodCAtIGJvdHRvbTtcbiAgICBjb25zdCByb29tID0gTWF0aC5tYXgoTEVBU1QsIChvdmVyID8gdG9wIDogaGVpZ2h0IC0gYm90dG9tKSAtIEVER0UpO1xuICAgIE9iamVjdC5hc3NpZ24odGhpcy5lbC5zdHlsZSwge1xuICAgICAgbGVmdDogYCR7dGV4dC5sZWZ0fXB4YCxcbiAgICAgIHdpZHRoOiBgJHt0ZXh0LndpZHRofXB4YCxcbiAgICAgIG1heEhlaWdodDogYCR7TWF0aC5taW4oSEVJR0hULCByb29tKX1weGAsXG4gICAgICB0b3A6IG92ZXIgPyAnJyA6IGAke2JvdHRvbSArIEdBUH1weGAsXG4gICAgICBib3R0b206IG92ZXIgPyBgJHtoZWlnaHQgLSB0b3AgKyBHQVB9cHhgIDogJycsXG4gICAgfSk7XG4gIH1cblxuICBkZXN0cm95KCk6IHZvaWQge1xuICAgIHRoaXMuY2xvc2UoKTtcbiAgICB0aGlzLmVsLnJlbW92ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSByb3coZTogRW50cnksIGk6IG51bWJlcik6IEhUTUxFbGVtZW50IHtcbiAgICBjb25zdCBkb2MgPSB0aGlzLmVsLm93bmVyRG9jdW1lbnQ7XG4gICAgY29uc3Qgcm93ID0gZG9jLmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHJvdy5jbGFzc05hbWUgPSAnaGVsLWNvbXBvc2VyLW1lbnUtaXRlbSc7XG4gICAgcm93LmlkID0gYCR7dGhpcy5lbC5pZH0tJHtpfWA7XG4gICAgcm93LnNldEF0dHJpYnV0ZSgncm9sZScsICdvcHRpb24nKTtcbiAgICByb3cudGl0bGUgPSBlLnBhdGg7XG4gICAgY29uc3QgbmFtZSA9IGRvYy5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgbmFtZS5jbGFzc05hbWUgPSAnaGVsLWNvbXBvc2VyLW1lbnUtbmFtZSc7XG4gICAgbmFtZS50ZXh0Q29udGVudCA9IGUubmFtZTtcbiAgICByb3cuYXBwZW5kKG5hbWUpO1xuICAgIGlmIChlLmZvbGRlcikge1xuICAgICAgY29uc3QgZm9sZGVyID0gZG9jLmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICAgIGZvbGRlci5jbGFzc05hbWUgPSAnaGVsLWNvbXBvc2VyLW1lbnUtZGVzYyc7XG4gICAgICBmb2xkZXIudGV4dENvbnRlbnQgPSBlLmZvbGRlcjtcbiAgICAgIHJvdy5hcHBlbmQoZm9sZGVyKTtcbiAgICB9XG4gICAgLy8gbW91c2Vkb3duLCBub3QgY2xpY2s6IHRoZSBmb2N1cywgYW5kIHRoZSBjdXJzb3IsIHN0YXkgaW4gdGhlIGJveC5cbiAgICByb3cuYWRkRXZlbnRMaXN0ZW5lcignbW91c2Vkb3duJywgKGV2KSA9PiB7XG4gICAgICBldi5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgdGhpcy5waWNrKGUpO1xuICAgIH0pO1xuICAgIHJldHVybiByb3c7XG4gIH1cblxuICBwcml2YXRlIG1hcmsoaTogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5hY3RpdmUgPSBpO1xuICAgIChbLi4udGhpcy5lbC5jaGlsZHJlbl0gYXMgSFRNTEVsZW1lbnRbXSkuZm9yRWFjaCgocm93LCBrKSA9PiB7XG4gICAgICByb3cuY2xhc3NMaXN0LnRvZ2dsZSgnaXMtc2VsZWN0ZWQnLCBrID09PSBpKTtcbiAgICAgIHJvdy5zZXRBdHRyaWJ1dGUoJ2FyaWEtc2VsZWN0ZWQnLCBTdHJpbmcoayA9PT0gaSkpO1xuICAgICAgaWYgKGsgIT09IGkpIHJldHVybjtcbiAgICAgIHRoaXMuaW5wdXQuc2V0QXR0cmlidXRlKCdhcmlhLWFjdGl2ZWRlc2NlbmRhbnQnLCByb3cuaWQpO1xuICAgICAgLy8gQnkgaGFuZDogc2Nyb2xsSW50b1ZpZXcgY291bGQgYWxzbyBzY3JvbGwgdGhlIHBhbmUgdGhlIGJveCBpcyBpbi5cbiAgICAgIGlmIChyb3cub2Zmc2V0VG9wIDwgdGhpcy5lbC5zY3JvbGxUb3ApIHRoaXMuZWwuc2Nyb2xsVG9wID0gcm93Lm9mZnNldFRvcDtcbiAgICAgIGVsc2UgaWYgKHJvdy5vZmZzZXRUb3AgKyByb3cub2Zmc2V0SGVpZ2h0ID4gdGhpcy5lbC5zY3JvbGxUb3AgKyB0aGlzLmVsLmNsaWVudEhlaWdodCkgdGhpcy5lbC5zY3JvbGxUb3AgPSByb3cub2Zmc2V0VG9wICsgcm93Lm9mZnNldEhlaWdodCAtIHRoaXMuZWwuY2xpZW50SGVpZ2h0O1xuICAgIH0pO1xuICB9XG59XG4iLCAiLy8gV2hhdCBhIHBpY2tlZCBmaWxlIGlzIHdyaXR0ZW4gYXMuXG5cbi8qKiBMZXR0ZXJzLCBudW1iZXJzIGFuZCB0aGUgbWFya3MgYW4gYWdlbnQgcmVhZHMgYXMgcGFydCBvZiBhIHBhdGguIEFueXRoaW5nIGVsc2UsIHN1Y2ggYXMgYSBzcGFjZSwgbmVlZHMgcXVvdGVzLiAqL1xuY29uc3QgUExBSU4gPSAvXltcXHB7TH1cXHB7TX1cXHB7Tn1fLi9AK34tXSskL3U7XG5cbi8qKlxuICogVGhlIHBhdGggZnJvbSB0aGUgZm9sZGVyIGEgc2Vzc2lvbiB3b3JrcyBpbi4gYGZvbGRlcmAgaXMgdGhhdCBmb2xkZXIgZnJvbSB0aGUgdmF1bHQncywgZW1wdHkgZm9yIHRoZSB2YXVsdCdzIG93bi4gQVxuICogZmlsZSBvdXRzaWRlIGl0IGdldHMgaXRzIGZ1bGwgcGF0aCwgZnJvbSBgcm9vdGAsIHRoZSB2YXVsdCdzIGZvbGRlciBvbiBkaXNrLlxuICovXG5leHBvcnQgZnVuY3Rpb24gZnJvbUZvbGRlcihwYXRoOiBzdHJpbmcsIGZvbGRlcjogc3RyaW5nLCByb290OiBzdHJpbmcpOiBzdHJpbmcge1xuICBpZiAoIWZvbGRlcikgcmV0dXJuIHBhdGg7XG4gIGNvbnN0IGluc2lkZSA9IHBhdGguc3RhcnRzV2l0aChgJHtmb2xkZXJ9L2ApID8gcGF0aC5zbGljZShmb2xkZXIubGVuZ3RoICsgMSkgOiAnJztcbiAgcmV0dXJuIGluc2lkZSB8fCBgJHtyb290LnJlcGxhY2UoL1xcLyQvLCAnJyl9LyR7cGF0aH1gO1xufVxuXG4vKiogYEBwYXRoYCwgaW4gcXVvdGVzIHdoZW4gdGhlIGFnZW50IGNvdWxkIG5vdCB0ZWxsIHdoZXJlIGl0IGVuZHMuICovXG5leHBvcnQgY29uc3Qgd3JpdHRlbiA9IChwYXRoOiBzdHJpbmcpOiBzdHJpbmcgPT4gKFBMQUlOLnRlc3QocGF0aCkgfHwgcGF0aC5pbmNsdWRlcygnXCInKSA/IGBAJHtwYXRofWAgOiBgQFwiJHtwYXRofVwiYCk7XG4iLCAiLy8gV2hpY2ggZmlsZXMgYW5kIGZvbGRlcnMgdGhlIGxpc3Qgc2hvd3MgZm9yIHdoYXQgaXMgdHlwZWQsIGFuZCBpbiB3aGljaCBvcmRlci5cblxuZXhwb3J0IGludGVyZmFjZSBFbnRyeSB7XG4gIC8qKiBGcm9tIHRoZSB2YXVsdCdzIGZvbGRlcjsgYSBmb2xkZXIncyBlbmRzIGluIFwiL1wiLiAqL1xuICBwYXRoOiBzdHJpbmc7XG4gIC8qKiBJdHMgbGFzdCBwYXJ0OyBhIGZvbGRlcidzIGVuZHMgaW4gXCIvXCIuICovXG4gIG5hbWU6IHN0cmluZztcbiAgLyoqIFRoZSBmb2xkZXIgaXQgaXMgaW46IGVtcHR5IGF0IHRoZSB0b3AuICovXG4gIGZvbGRlcjogc3RyaW5nO1xuICAvKiogV2hhdCBpcyBtYXRjaGVkOiBzbWFsbCBsZXR0ZXJzLCBpbiBvbmUgVW5pY29kZSBmb3JtIChtYWNPUyBjYW4gaGFuZCBvdXQgbmFtZXMgaW4gdGhlIG90aGVyKS4gKi9cbiAgbmFtZUtleTogc3RyaW5nO1xuICBwYXRoS2V5OiBzdHJpbmc7XG4gIC8qKiBJdHMgcGxhY2UgYW1vbmcgdGhlIGZpbGVzIG9wZW5lZCBsYXN0OyBJbmZpbml0eSB3aGVuIGl0IGlzIG5vdCBvbmUgb2YgdGhlbS4gKi9cbiAgcmVjZW50OiBudW1iZXI7XG59XG5cbmV4cG9ydCBjb25zdCBNT1NUID0gMjA7XG5cbmNvbnN0IGtleSA9IChzOiBzdHJpbmcpOiBzdHJpbmcgPT4gcy5ub3JtYWxpemUoJ05GQycpLnRvTG93ZXJDYXNlKCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBlbnRyaWVzKGZpbGVzOiByZWFkb25seSBzdHJpbmdbXSwgZm9sZGVyczogcmVhZG9ubHkgc3RyaW5nW10sIHJlY2VudDogcmVhZG9ubHkgc3RyaW5nW10pOiBFbnRyeVtdIHtcbiAgY29uc3Qgb3BlbmVkID0gbmV3IE1hcChyZWNlbnQubWFwKChwYXRoLCBpKSA9PiBbcGF0aCwgaV0pKTtcbiAgY29uc3QgZW50cnkgPSAocGF0aDogc3RyaW5nLCBlbmQ6IHN0cmluZyk6IEVudHJ5ID0+IHtcbiAgICBjb25zdCBjdXQgPSBwYXRoLmxhc3RJbmRleE9mKCcvJyk7XG4gICAgY29uc3QgbmFtZSA9IHBhdGguc2xpY2UoY3V0ICsgMSkgKyBlbmQ7XG4gICAgcmV0dXJuIHsgcGF0aDogcGF0aCArIGVuZCwgbmFtZSwgZm9sZGVyOiBjdXQgPCAwID8gJycgOiBwYXRoLnNsaWNlKDAsIGN1dCksIG5hbWVLZXk6IGtleShuYW1lKSwgcGF0aEtleToga2V5KHBhdGggKyBlbmQpLCByZWNlbnQ6IG9wZW5lZC5nZXQocGF0aCkgPz8gSW5maW5pdHkgfTtcbiAgfTtcbiAgcmV0dXJuIFsuLi5maWxlcy5tYXAoKGYpID0+IGVudHJ5KGYsICcnKSksIC4uLmZvbGRlcnMubWFwKChmKSA9PiBlbnRyeShmLCAnLycpKV07XG59XG5cbi8qKiAwOiB0aGUgbmFtZSBzdGFydHMgd2l0aCBpdC4gMTogdGhlIG5hbWUgY29udGFpbnMgaXQuIDI6IG9ubHkgdGhlIHBhdGggZG9lcy4gLTE6IG5vIG1hdGNoLiAqL1xuZnVuY3Rpb24gdGllcihlOiBFbnRyeSwgcTogc3RyaW5nKTogbnVtYmVyIHtcbiAgY29uc3QgYXQgPSBlLm5hbWVLZXkuaW5kZXhPZihxKTtcbiAgaWYgKGF0ID49IDApIHJldHVybiBhdCA/IDEgOiAwO1xuICByZXR1cm4gZS5wYXRoS2V5LmluY2x1ZGVzKHEpID8gMiA6IC0xO1xufVxuXG5jb25zdCBvcmRlciA9IChhOiBFbnRyeSwgYjogRW50cnkpOiBudW1iZXIgPT5cbiAgLy8gSW5maW5pdHkgLSBJbmZpbml0eSBpcyBOYU4sIHNvIHRoZSB0d28gYXJlIGNvbXBhcmVkIGZpcnN0LlxuICAoYS5yZWNlbnQgPT09IGIucmVjZW50ID8gMCA6IGEucmVjZW50IC0gYi5yZWNlbnQpIHx8IGEucGF0aC5sZW5ndGggLSBiLnBhdGgubGVuZ3RoIHx8IChhLnBhdGggPCBiLnBhdGggPyAtMSA6IDEpO1xuXG4vKiogV2l0aCBub3RoaW5nIHR5cGVkLCB0aGUgZmlsZXMgb3BlbmVkIGxhc3Q7IGVsc2UgdGhlIG1hdGNoZXM6IGJ5IG5hbWUgZmlyc3QsIHJlY2VudCBmaWxlcyBmaXJzdCB3aXRoaW4gZWFjaCBraW5kLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJhbmsoYWxsOiByZWFkb25seSBFbnRyeVtdLCBxdWVyeTogc3RyaW5nKTogRW50cnlbXSB7XG4gIGNvbnN0IHEgPSBrZXkocXVlcnkpO1xuICBjb25zdCB0aWVyczogRW50cnlbXVtdID0gW1tdLCBbXSwgW11dO1xuICBmb3IgKGNvbnN0IGUgb2YgYWxsKSB7XG4gICAgY29uc3QgdCA9IHEgPyB0aWVyKGUsIHEpIDogZS5yZWNlbnQgPCBJbmZpbml0eSA/IDAgOiAtMTtcbiAgICBpZiAodCA+PSAwKSB0aWVyc1t0XSEucHVzaChlKTtcbiAgfVxuICBjb25zdCBvdXQ6IEVudHJ5W10gPSBbXTtcbiAgZm9yIChjb25zdCB0IG9mIHRpZXJzKSB7XG4gICAgaWYgKG91dC5sZW5ndGggPj0gTU9TVCkgYnJlYWs7XG4gICAgb3V0LnB1c2goLi4udC5zb3J0KG9yZGVyKSk7XG4gIH1cbiAgcmV0dXJuIG91dC5zbGljZSgwLCBNT1NUKTtcbn1cbiIsICIvLyBUaGUgYEBgIHdvcmQgdGhlIGN1cnNvciBpcyBpbi5cblxuZXhwb3J0IGludGVyZmFjZSBNZW50aW9uIHtcbiAgLyoqIFdoZXJlIHRoZSBgQGAgaXMsIGFuZCB3aGVyZSB0aGUgd29yZCBlbmRzLCBpbiB0aGUgdGV4dCBnaXZlbi4gKi9cbiAgZnJvbTogbnVtYmVyO1xuICB0bzogbnVtYmVyO1xuICAvKiogV2hhdCBmb2xsb3dzIHRoZSBgQGAuICovXG4gIHF1ZXJ5OiBzdHJpbmc7XG59XG5cbi8qKiBUaGUgcmVzdCBvZiBhIHdvcmQgdGhlIGN1cnNvciBpcyBpbnNpZGUgb2YsIHdpdGhvdXQgdGhlIHB1bmN0dWF0aW9uIHRoYXQgZW5kcyBpdC4gKi9cbmNvbnN0IFJFU1QgPSAvXltcXHB7TH1cXHB7Tn1fLy1dKig/OlxcLltcXHB7TH1cXHB7Tn1fLy1dKykqL3U7XG5cbi8qKiBUaGUgYEBgIHdvcmQgYXQgYGNhcmV0YCBpbiBhIGxpbmU6IGF0IGl0cyBzdGFydCBvciBhZnRlciBhIHNwYWNlLCBzbyBhbiBlbWFpbCBhZGRyZXNzIGhhcyBub25lLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1lbnRpb25BdChsaW5lOiBzdHJpbmcsIGNhcmV0OiBudW1iZXIpOiBNZW50aW9uIHwgbnVsbCB7XG4gIGNvbnN0IGJlZm9yZSA9IC8oPzpefFxccylAKFxcUyopJC8uZXhlYyhsaW5lLnNsaWNlKDAsIGNhcmV0KSk7XG4gIGlmICghYmVmb3JlKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgdHlwZWQgPSBiZWZvcmVbMV0hO1xuICBjb25zdCByZXN0ID0gUkVTVC5leGVjKGxpbmUuc2xpY2UoY2FyZXQpKSFbMF07XG4gIHJldHVybiB7IGZyb206IGNhcmV0IC0gdHlwZWQubGVuZ3RoIC0gMSwgdG86IGNhcmV0ICsgcmVzdC5sZW5ndGgsIHF1ZXJ5OiB0eXBlZCArIHJlc3QgfTtcbn1cbiIsICIvLyBUaGUgZm9sZGVyIG9mIHRoZSB2YXVsdCB0aGF0IHRoZSBzZXNzaW9uIGJlaGluZCBhIG1lc3NhZ2UgYm94IHdvcmtzIGluLlxuaW1wb3J0IHR5cGUgeyBBcHAsIFZpZXcgfSBmcm9tICdvYnNpZGlhbic7XG5cbi8qKiBXaGF0IHRoZSBhcHAncyBvd24gdmlld3MgaG9sZDogYSBjaGF0J3Mgc3RhdGUgbmFtZXMgaXRzIGZvbGRlciwgYW5kIHRoZSBOZXcgc2Vzc2lvbiBib3ggdGhlIG9uZSBjaG9zZW4gb3IgdXNlZCBsYXN0LiAqL1xuaW50ZXJmYWNlIFNlc3Npb25WaWV3IHtcbiAgZm9sZGVyPzogdW5rbm93bjtcbiAgcGx1Z2luPzogeyBmb2xkZXJzPzogeyBsYXN0PygpOiB1bmtub3duIH0gfTtcbn1cblxuY29uc3QgVkFVTFRfRk9MREVSID0gJy4nO1xuXG5leHBvcnQgZnVuY3Rpb24gZm9sZGVyT2YodmlldzogVmlldyB8IHVuZGVmaW5lZCk6IHN0cmluZyB7XG4gIGlmICghdmlldykgcmV0dXJuICcnO1xuICBjb25zdCBib3ggPSB2aWV3IGFzIHVua25vd24gYXMgU2Vzc2lvblZpZXc7XG4gIGNvbnN0IGZvbGRlciA9IHZpZXcuZ2V0U3RhdGUoKS5mb2xkZXIgPz8gKHZpZXcuZ2V0Vmlld1R5cGUoKSA9PT0gJ2hlbGVuaXRlLW5ldy1zZXNzaW9uJyA/IChib3guZm9sZGVyID8/IGJveC5wbHVnaW4/LmZvbGRlcnM/Lmxhc3Q/LigpKSA6IHVuZGVmaW5lZCk7XG4gIHJldHVybiB0eXBlb2YgZm9sZGVyID09PSAnc3RyaW5nJyAmJiBmb2xkZXIgIT09IFZBVUxUX0ZPTERFUiA/IGZvbGRlciA6ICcnO1xufVxuXG4vKiogVGhlIGZvbGRlciwgZnJvbSB0aGUgdmF1bHQnczsgZW1wdHkgZm9yIHRoZSB2YXVsdCdzIG93biwgYW5kIGZvciBhIGJveCB0aGF0IGlzIG5vIHNlc3Npb24ncy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXNzaW9uRm9sZGVyKGFwcDogQXBwLCBib3g6IEhUTUxFbGVtZW50KTogc3RyaW5nIHtcbiAgbGV0IHZpZXc6IFZpZXcgfCB1bmRlZmluZWQ7XG4gIGFwcC53b3Jrc3BhY2UuaXRlcmF0ZUFsbExlYXZlcygobGVhZikgPT4ge1xuICAgIGlmIChsZWFmLnZpZXc/LmNvbnRhaW5lckVsLmNvbnRhaW5zKGJveCkpIHZpZXcgPSBsZWFmLnZpZXc7XG4gIH0pO1xuICByZXR1cm4gZm9sZGVyT2Yodmlldyk7XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFDQSxzQkFBMEM7OztBQ0MxQyxrQkFBd0Q7OztBQ0V4RCxJQUFNLFNBQVM7QUFDZixJQUFNLFFBQVE7QUFDZCxJQUFNLE1BQU07QUFDWixJQUFNLE9BQU87QUFFYixJQUFJLFFBQVE7QUFFTCxJQUFNLFdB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Q0FBQyxFQUFFLFNBQVcsTUFBSyxLQUFLLE9BQU87QUFBQSxhQUNqSCxFQUFFLFFBQVEsVUFBVTtBQUMzQixXQUFLLE9BQU8sS0FBSyxRQUFRLEdBQUcsUUFBUTtBQUNwQyxXQUFLLE1BQU07QUFBQSxJQUNiLE1BQU87QUFDUCxNQUFFLGVBQWU7QUFDakIsTUFBRSx5QkFBeUI7QUFBQSxFQUM3QjtBQUNGO0FBRU8sSUFBTSxlQUFlLENBQUMsV0FBOEIsdUJBQVcsT0FBTyxDQUFDLE9BQU8sSUFBSSxTQUFTLElBQUksTUFBTSxDQUFDOzs7QUtwRzdHLElBQU0sZUFBZTtBQUVkLFNBQVMsU0FBUyxNQUFnQztBQUN2RCxNQUFJLENBQUMsS0FBTSxRQUFPO0FBQ2xCLFFBQU0sTUFBTTtBQUNaLFFBQU0sU0FBUyxLQUFLLFNBQVMsRUFBRSxXQUFXLEtBQUssWUFBWSxNQUFNLHlCQUEwQixJQUFJLFVBQVUsSUFBSSxRQUFRLFNBQVMsT0FBTyxJQUFLO0FBQzFJLFNBQU8sT0FBTyxXQUFXLFlBQVksV0FBVyxlQUFlLFNBQVM7QUFDMUU7QUFHTyxTQUFTLGNBQWMsS0FBVSxLQUEwQjtBQUNoRSxNQUFJO0FBQ0osTUFBSSxVQUFVLGlCQUFpQixDQUFDLFNBQVM7QUFDdkMsUUFBSSxLQUFLLE1BQU0sWUFBWSxTQUFTLEdBQUcsRUFBRyxRQUFPLEtBQUs7QUFBQSxFQUN4RCxDQUFDO0FBQ0QsU0FBTyxTQUFTLElBQUk7QUFDdEI7OztBTmxCQSxJQUFxQixxQkFBckIsY0FBZ0QsdUJBQU87QUFBQSxFQUNyRCxTQUFlO0FBQ2IsVUFBTSxFQUFFLE9BQU8sVUFBVSxJQUFJLEtBQUs7QUFDbEMsUUFBSSxLQUFLO0FBQ1QsU0FBSyxTQUFTLE1BQU8sS0FBSyxLQUFNO0FBRWhDLFNBQUs7QUFBQSxNQUNILGFBQWE7QUFBQSxRQUNYLElBQUksTUFBTTtBQUFBLFFBQ1YsU0FBUyxNQUFNLFFBQVEsTUFBTSxTQUFTLEVBQUUsSUFBSSxDQUFDLE1BQU0sRUFBRSxJQUFJLEdBQUcsTUFBTSxjQUFjLEVBQUUsSUFBSSxDQUFDLE1BQU0sRUFBRSxJQUFJLEdBQUcsVUFBVSxpQkFBaUIsQ0FBQztBQUFBLFFBQ2xJLE1BQU0sQ0FBQyxHQUFHLFFBQVEsV0FBVyxFQUFFLE1BQU0sY0FBYyxLQUFLLEtBQUssR0FBRyxHQUFHLE1BQU0sbUJBQW1CLG9DQUFvQixNQUFNLFFBQVEsWUFBWSxJQUFJLEVBQUU7QUFBQSxNQUNsSixDQUFDO0FBQUEsSUFDSDtBQUFBLEVBQ0Y7QUFDRjsiLAogICJuYW1lcyI6IFtdCn0K
