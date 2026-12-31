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
var BoxList = class {
  /** `input` keeps the focus: it says for a screen reader which row is marked. */
  constructor(composer, input, o) {
    this.input = input;
    this.o = o;
    this.el = composer.ownerDocument.createElement("div");
    this.el.className = `hel-composer-menu ${o.cls}`;
    this.el.id = `${o.cls}-${++count}`;
    this.el.setAttribute("role", "listbox");
    this.el.setAttribute("aria-label", o.label);
    this.el.hidden = true;
    composer.append(this.el);
  }
  input;
  o;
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
    this.mark(this.o.fromEnd ? rows.length - 1 : 0);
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
    const last = this.shown.length - 1;
    const to = this.active + by;
    this.mark(this.o.fromEnd ? Math.min(last, Math.max(0, to)) : (to + last + 1) % (last + 1));
  }
  /** Over the box when there is more room there (or enough, with `fromEnd`), else under it. Fixed to the window, so a short pane does not cut it. */
  place() {
    if (!this.open) return;
    const card = this.o.fromEnd ? this.el.closest(".hel-composer.is-card") : null;
    const text = (card ?? this.input).getBoundingClientRect();
    const box = (card ?? this.input.closest(".hel-composer-host"))?.getBoundingClientRect() ?? text;
    const top = Math.max(text.top, box.top);
    const bottom = Math.min(text.bottom, box.bottom);
    const height = this.input.ownerDocument.defaultView?.innerHeight ?? 0;
    const over = top >= height - bottom || !!this.o.fromEnd && top - EDGE >= Math.min(HEIGHT, this.el.scrollHeight);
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
    const { name: text, desc, title } = this.o.row(e);
    const row = doc.createElement("div");
    row.className = "hel-composer-menu-item";
    row.id = `${this.el.id}-${i}`;
    row.setAttribute("role", "option");
    if (this.o.tooltip) this.o.tooltip(row, title);
    else row.title = title;
    const name = doc.createElement("span");
    name.className = "hel-composer-menu-name";
    name.textContent = text;
    row.append(name);
    if (desc) {
      const more = doc.createElement("span");
      more.className = "hel-composer-menu-desc";
      more.textContent = desc;
      row.append(more);
    }
    row.addEventListener("mousedown", (ev) => {
      ev.preventDefault();
      this.o.pick(e);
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
      if (!k) this.el.scrollTop = 0;
      else if (k === this.shown.length - 1) this.el.scrollTop = this.el.scrollHeight;
      else if (row.offsetTop < this.el.scrollTop) this.el.scrollTop = row.offsetTop;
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
    this.list ??= new BoxList(composer, this.cm.contentDOM, {
      cls: "file-mentions-list",
      label: "Files",
      pick: (e) => this.pick(e),
      row: (e) => ({ name: e.name, desc: e.folder, title: e.path })
    });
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
function viewOf(app, box) {
  let view;
  app.workspace.iterateAllLeaves((leaf) => {
    if (leaf.view?.containerEl.contains(box)) view = leaf.view;
  });
  return view;
}
var sessionFolder = (app, box) => folderOf(viewOf(app, box));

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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL21lbnRpb25zLnRzIiwgIi4uL3NyYy9saXN0LnRzIiwgIi4uL3NyYy9wYXRoLnRzIiwgIi4uL3NyYy9yYW5rLnRzIiwgIi4uL3NyYy93b3JkLnRzIiwgIi4uL3NyYy9zZXNzaW9uLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBQb2ludCBhdCBhIGZpbGU6IGBAYCBpbiBhIHNlc3Npb24ncyBtZXNzYWdlIGJveCBsaXN0cyBmaWxlcyBhbmQgZm9sZGVycywgYW5kIGEgcGljayB3cml0ZXMgdGhlIHBhdGguXG5pbXBvcnQgeyBGaWxlU3lzdGVtQWRhcHRlciwgUGx1Z2luIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgZmlsZU1lbnRpb25zIH0gZnJvbSAnLi9tZW50aW9ucyc7XG5pbXBvcnQgeyBmcm9tRm9sZGVyIH0gZnJvbSAnLi9wYXRoJztcbmltcG9ydCB7IGVudHJpZXMgfSBmcm9tICcuL3JhbmsnO1xuaW1wb3J0IHsgc2Vzc2lvbkZvbGRlciB9IGZyb20gJy4vc2Vzc2lvbic7XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIEZpbGVNZW50aW9uc1BsdWdpbiBleHRlbmRzIFBsdWdpbiB7XG4gIG9ubG9hZCgpOiB2b2lkIHtcbiAgICBjb25zdCB7IHZhdWx0LCB3b3Jrc3BhY2UgfSA9IHRoaXMuYXBwO1xuICAgIGxldCBvbiA9IHRydWU7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiAob24gPSBmYWxzZSkpO1xuICAgIC8vIEV2ZXJ5IGVkaXRvciBsb2FkcyB0aGlzLCBub3RlcyB0b286IGl0IGFjdHMgb25seSBpbnNpZGUgYSBtZXNzYWdlIGJveCAoYC5oZWwtY29tcG9zZXJgKS5cbiAgICB0aGlzLnJlZ2lzdGVyRWRpdG9yRXh0ZW5zaW9uKFxuICAgICAgZmlsZU1lbnRpb25zKHtcbiAgICAgICAgb246ICgpID0+IG9uLFxuICAgICAgICBlbnRyaWVzOiAoKSA9PiBlbnRyaWVzKHZhdWx0LmdldEZpbGVzKCkubWFwKChmKSA9PiBmLnBhdGgpLCB2YXVsdC5nZXRBbGxGb2xkZXJzKCkubWFwKChmKSA9PiBmLnBhdGgpLCB3b3Jrc3BhY2UuZ2V0TGFzdE9wZW5GaWxlcygpKSxcbiAgICAgICAgcGF0aDogKGUsIGJveCkgPT4gZnJvbUZvbGRlcihlLnBhdGgsIHNlc3Npb25Gb2xkZXIodGhpcy5hcHAsIGJveCksIHZhdWx0LmFkYXB0ZXIgaW5zdGFuY2VvZiBGaWxlU3lzdGVtQWRhcHRlciA/IHZhdWx0LmFkYXB0ZXIuZ2V0QmFzZVBhdGgoKSA6ICcnKSxcbiAgICAgIH0pLFxuICAgICk7XG4gIH1cbn1cbiIsICIvLyBUaWVzIHRoZSBsaXN0IHRvIGEgbWVzc2FnZSBib3g6IHdoZW4gaXQgb3BlbnMsIHdoYXQgdGhlIGtleXMgZG8gd2hpbGUgaXQgaXMgb3BlbiwgYW5kIHdoYXQgYSBwaWNrIHdyaXRlcy5cbmltcG9ydCB0eXBlIHsgRXh0ZW5zaW9uIH0gZnJvbSAnQGNvZGVtaXJyb3Ivc3RhdGUnO1xuaW1wb3J0IHsgRWRpdG9yVmlldywgVmlld1BsdWdpbiwgdHlwZSBWaWV3VXBkYXRlIH0gZnJvbSAnQGNvZGVtaXJyb3Ivdmlldyc7XG5pbXBvcnQgeyBCb3hMaXN0IH0gZnJvbSAnLi9saXN0JztcbmltcG9ydCB7IHdyaXR0ZW4gfSBmcm9tICcuL3BhdGgnO1xuaW1wb3J0IHsgcmFuaywgdHlwZSBFbnRyeSB9IGZyb20gJy4vcmFuayc7XG5pbXBvcnQgeyBtZW50aW9uQXQsIHR5cGUgTWVudGlvbiB9IGZyb20gJy4vd29yZCc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgU291cmNlIHtcbiAgLyoqIEZhbHNlIG9uY2UgdGhlIHBsdWdpbiBpcyBvZmY6IGEgYm94IGRyYXduIGJlZm9yZSBrZWVwcyB0aGUgZXh0ZW5zaW9uLiAqL1xuICBvbigpOiBib29sZWFuO1xuICAvKiogVGhlIGZpbGVzIGFuZCBmb2xkZXJzIHRvIHBpY2sgZnJvbSwgcmVhZCBhcyB0aGUgbGlzdCBvcGVucy4gKi9cbiAgZW50cmllcygpOiBFbnRyeVtdO1xuICAvKiogVGhlIHBhdGggYXMgdGhlIHNlc3Npb24gYmVoaW5kIHRoaXMgYm94IGZpbmRzIGl0LiAqL1xuICBwYXRoKGVudHJ5OiBFbnRyeSwgYm94OiBIVE1MRWxlbWVudCk6IHN0cmluZztcbn1cblxuY2xhc3MgTWVudGlvbnMge1xuICBwcml2YXRlIGxpc3Q6IEJveExpc3Q8RW50cnk+IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYWxsOiBFbnRyeVtdIHwgbnVsbCA9IG51bGw7XG4gIC8qKiBXaGVyZSB0aGUgYEBgIGlzIHdob3NlIGxpc3Qgd2FzIGNsb3NlZCB3aXRoIEVzYzogaXQgc3RheXMgY2xvc2VkIGZvciB0aGF0IHdvcmQuICovXG4gIHByaXZhdGUgbGVmdDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcXVldWVkID0gZmFsc2U7XG4gIHByaXZhdGUgdHlwZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBnb25lID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IocHJpdmF0ZSByZWFkb25seSBjbTogRWRpdG9yVmlldywgcHJpdmF0ZSByZWFkb25seSBzb3VyY2U6IFNvdXJjZSkge1xuICAgIC8vIE9uIHRoZSB3YXkgZG93biB0byB0aGUgdGV4dDogdGhlIGJveCBzZW5kcyBvbiBFbnRlciwgYW5kIEVzYyBzdG9wcyB0aGUgdHVybiwgZnJvbSBsaXN0ZW5lcnMgb24gdGhlIHRleHQgYW5kIGFib3ZlLlxuICAgIGNtLmRvbS5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5rZXksIHRydWUpO1xuICAgIGNtLmNvbnRlbnRET00uYWRkRXZlbnRMaXN0ZW5lcignYmx1cicsIHRoaXMuY2xvc2UpO1xuICB9XG5cbiAgdXBkYXRlKHU6IFZpZXdVcGRhdGUpOiB2b2lkIHtcbiAgICBpZiAodS5kb2NDaGFuZ2VkICYmIHRoaXMubGVmdCAhPT0gbnVsbCkgdGhpcy5sZWZ0ID0gdS5jaGFuZ2VzLm1hcFBvcyh0aGlzLmxlZnQsIDEpO1xuICAgIC8vIE9ubHkgdHlwaW5nIG9wZW5zIGl0LCBuZXZlciBhIHBhc3RlLCBhIHJlc3RvcmVkIGRyYWZ0IG9yIGEgY2xpY2s6IEVudGVyIG9uIGEgZmluaXNoZWQgcGF0aCBzZW5kcy5cbiAgICBpZiAodS5kb2NDaGFuZ2VkICYmIHUudHJhbnNhY3Rpb25zLnNvbWUoKHQpID0+IHQuaXNVc2VyRXZlbnQoJ2lucHV0LnR5cGUnKSB8fCB0LmlzVXNlckV2ZW50KCdkZWxldGUnKSkpIHRoaXMudHlwZWQgPSB0cnVlO1xuICAgIGlmICghKHRoaXMudHlwZWQgfHwgKHRoaXMubGlzdD8ub3BlbiAmJiAodS5kb2NDaGFuZ2VkIHx8IHUuc2VsZWN0aW9uU2V0IHx8IHUuZ2VvbWV0cnlDaGFuZ2VkKSkpIHx8IHRoaXMucXVldWVkKSByZXR1cm47XG4gICAgdGhpcy5xdWV1ZWQgPSB0cnVlO1xuICAgIC8vIE9uY2UgdGhlIGJveCBoYXMgc2VlbiB0aGUgY2hhbmdlIHRvbzogaXRzIFwiL1wiIGxpc3QgcmVzZXRzIHdoYXQgdGhlIHRleHQgc2F5cyBhYm91dCBhbiBvcGVuIGxpc3QuXG4gICAgcXVldWVNaWNyb3Rhc2soKCkgPT4ge1xuICAgICAgdGhpcy5xdWV1ZWQgPSBmYWxzZTtcbiAgICAgIGNvbnN0IHR5cGVkID0gdGhpcy50eXBlZDtcbiAgICAgIHRoaXMudHlwZWQgPSBmYWxzZTtcbiAgICAgIGlmICghdGhpcy5nb25lICYmICh0eXBlZCB8fCB0aGlzLmxpc3Q/Lm9wZW4pKSB0aGlzLnJlZnJlc2goKTtcbiAgICB9KTtcbiAgfVxuXG4gIGRlc3Ryb3koKTogdm9pZCB7XG4gICAgdGhpcy5nb25lID0gdHJ1ZTtcbiAgICB0aGlzLmNtLmRvbS5yZW1vdmVFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5rZXksIHRydWUpO1xuICAgIHRoaXMuY20uY29udGVudERPTS5yZW1vdmVFdmVudExpc3RlbmVyKCdibHVyJywgdGhpcy5jbG9zZSk7XG4gICAgdGhpcy5saXN0Py5kZXN0cm95KCk7XG4gIH1cblxuICBwcml2YXRlIG1lbnRpb24oKTogTWVudGlvbiB8IG51bGwge1xuICAgIGNvbnN0IHsgc3RhdGUgfSA9IHRoaXMuY207XG4gICAgY29uc3QgeyBlbXB0eSwgaGVhZCB9ID0gc3RhdGUuc2VsZWN0aW9uLm1haW47XG4gICAgaWYgKCFlbXB0eSB8fCBzdGF0ZS5zZWxlY3Rpb24ucmFuZ2VzLmxlbmd0aCA+IDEgfHwgIXN0YXRlLmZhY2V0KEVkaXRvclZpZXcuZWRpdGFibGUpKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBsaW5lID0gc3RhdGUuZG9jLmxpbmVBdChoZWFkKTtcbiAgICBjb25zdCBtID0gbWVudGlvbkF0KGxpbmUudGV4dCwgaGVhZCAtIGxpbmUuZnJvbSk7XG4gICAgcmV0dXJuIG0gJiYgeyAuLi5tLCBmcm9tOiBtLmZyb20gKyBsaW5lLmZyb20sIHRvOiBtLnRvICsgbGluZS5mcm9tIH07XG4gIH1cblxuICBwcml2YXRlIHJlZnJlc2goKTogdm9pZCB7XG4gICAgY29uc3QgY29tcG9zZXIgPSB0aGlzLnNvdXJjZS5vbigpID8gdGhpcy5jbS5kb20uY2xvc2VzdDxIVE1MRWxlbWVudD4oJy5oZWwtY29tcG9zZXInKSA6IG51bGw7XG4gICAgY29uc3QgbSA9IGNvbXBvc2VyICYmIHRoaXMubWVudGlvbigpO1xuICAgIGlmICghbSB8fCBtLmZyb20gIT09IHRoaXMubGVmdCkgdGhpcy5sZWZ0ID0gbnVsbDtcbiAgICBpZiAoIW0gfHwgdGhpcy5sZWZ0ICE9PSBudWxsKSByZXR1cm4gdGhpcy5jbG9zZSgpO1xuICAgIHRoaXMuYWxsID8/PSB0aGlzLnNvdXJjZS5lbnRyaWVzKCk7XG4gICAgY29uc3Qgcm93cyA9IHJhbmsodGhpcy5hbGwsIG0ucXVlcnkpO1xuICAgIGlmICghcm93cy5sZW5ndGgpIHJldHVybiB0aGlzLmxpc3Q/LmNsb3NlKCk7XG4gICAgdGhpcy5saXN0ID8/PSBuZXcgQm94TGlzdDxFbnRyeT4oY29tcG9zZXIsIHRoaXMuY20uY29udGVudERPTSwge1xuICAgICAgY2xzOiAnZmlsZS1tZW50aW9ucy1saXN0JywgbGFiZWw6ICdGaWxlcycsIHBpY2s6IChlKSA9PiB0aGlzLnBpY2soZSksXG4gICAgICByb3c6IChlKSA9PiAoeyBuYW1lOiBlLm5hbWUsIGRlc2M6IGUuZm9sZGVyLCB0aXRsZTogZS5wYXRoIH0pLFxuICAgIH0pO1xuICAgIHRoaXMubGlzdC5zaG93KHJvd3MpO1xuICB9XG5cbiAgcHJpdmF0ZSByZWFkb25seSBjbG9zZSA9ICgpOiB2b2lkID0+IHtcbiAgICB0aGlzLmxpc3Q/LmNsb3NlKCk7XG4gICAgdGhpcy5hbGwgPSBudWxsO1xuICB9O1xuXG4gIHByaXZhdGUgcGljayhlOiBFbnRyeSk6IHZvaWQge1xuICAgIGNvbnN0IG0gPSB0aGlzLm1lbnRpb24oKTtcbiAgICB0aGlzLmNsb3NlKCk7XG4gICAgaWYgKCFtKSByZXR1cm47XG4gICAgY29uc3QgeyBzdGF0ZSB9ID0gdGhpcy5jbTtcbiAgICBjb25zdCB0ZXh0ID0gd3JpdHRlbih0aGlzLnNvdXJjZS5wYXRoKGUsIHRoaXMuY20uZG9tKSk7XG4gICAgLy8gT25lIHNwYWNlIGFmdGVyIGl0LCB0byBnbyBvbiB0eXBpbmc6IHRoZSBvbmUgdGhhdCBpcyB0aGVyZSBhbHJlYWR5LCBpZiBhbnkuXG4gICAgY29uc3QgbmV4dCA9IHN0YXRlLnNsaWNlRG9jKG0udG8sIG0udG8gKyAxKTtcbiAgICBjb25zdCBpbnNlcnQgPSBuZXh0ICYmIG5leHQgIT09ICdcXG4nICYmIC9bXFxzXFxwe1B9XS91LnRlc3QobmV4dCkgPyB0ZXh0IDogYCR7dGV4dH0gYDtcbiAgICBjb25zdCBjYXJldCA9IG0uZnJvbSArIGluc2VydC5sZW5ndGggKyAobmV4dCA9PT0gJyAnID8gMSA6IDApO1xuICAgIHRoaXMuY20uZGlzcGF0Y2goeyBjaGFuZ2VzOiB7IGZyb206IG0uZnJvbSwgdG86IG0udG8sIGluc2VydCB9LCBzZWxlY3Rpb246IHsgYW5jaG9yOiBjYXJldCB9LCBzY3JvbGxJbnRvVmlldzogdHJ1ZSwgdXNlckV2ZW50OiAnaW5wdXQuY29tcGxldGUnIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZWFkb25seSBrZXkgPSAoZTogS2V5Ym9hcmRFdmVudCk6IHZvaWQgPT4ge1xuICAgIC8vIEFuIGlucHV0IG1ldGhvZCdzIG93biBrZXlzOiBpdHMgRW50ZXIgdGFrZXMgdGhlIHdvcmQgYmVpbmcgdHlwZWQuIDIyOSBpcyB3aGF0IGl0IHJlcG9ydHMgd2hlcmUgaXNDb21wb3NpbmcgaXMgbGF0ZS5cbiAgICBpZiAoIXRoaXMubGlzdD8ub3BlbiB8fCBlLmlzQ29tcG9zaW5nIHx8IHRoaXMuY20uY29tcG9zaW5nIHx8IGUua2V5Q29kZSA9PT0gMjI5KSByZXR1cm47XG4gICAgY29uc3QgY3VycmVudCA9IHRoaXMubGlzdC5jdXJyZW50O1xuICAgIGlmIChlLmtleSA9PT0gJ0Fycm93RG93bicpIHRoaXMubGlzdC5tb3ZlKDEpO1xuICAgIGVsc2UgaWYgKGUua2V5ID09PSAnQXJyb3dVcCcpIHRoaXMubGlzdC5tb3ZlKC0xKTtcbiAgICBlbHNlIGlmIChjdXJyZW50ICYmIChlLmtleSA9PT0gJ1RhYicgfHwgKGUua2V5ID09PSAnRW50ZXInICYmICFlLnNoaWZ0S2V5ICYmICFlLm1ldGFLZXkgJiYgIWUuY3RybEtleSkpKSB0aGlzLnBpY2soY3VycmVudCk7XG4gICAgZWxzZSBpZiAoZS5rZXkgPT09ICdFc2NhcGUnKSB7XG4gICAgICB0aGlzLmxlZnQgPSB0aGlzLm1lbnRpb24oKT8uZnJvbSA/PyBudWxsO1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgIH0gZWxzZSByZXR1cm47XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGUuc3RvcEltbWVkaWF0ZVByb3BhZ2F0aW9uKCk7XG4gIH07XG59XG5cbmV4cG9ydCBjb25zdCBmaWxlTWVudGlvbnMgPSAoc291cmNlOiBTb3VyY2UpOiBFeHRlbnNpb24gPT4gVmlld1BsdWdpbi5kZWZpbmUoKGNtKSA9PiBuZXcgTWVudGlvbnMoY20sIHNvdXJjZSkpO1xuIiwgIi8vIEEgbGlzdCBhdCBhIG1lc3NhZ2UgYm94OiB0aGUgYm94J3Mgb3duIFwiL1wiIGxpc3QgKGBzbGFzaE1lbnVgIGluIHBhY2thZ2VzL3VpL3NyYy9jb21wb3Nlci50cyksIHdpdGggb3RoZXIgdGhpbmdzIGluIGl0LlxuLy8gVGhlIEVhcmxpZXIgbWVzc2FnZXMgcGx1Z2luIGRyYXdzIGl0cyBsaXN0IHdpdGggaXQgdG9vLlxuXG4vKiogQXMgdGhlIFwiL1wiIGxpc3Q6IGl0cyBncmVhdGVzdCBoZWlnaHQsIHRoZSBsZWFzdCBpdCB0YWtlcywgYW5kIHRoZSBnYXAgdG8gdGhlIGJveCBhbmQgdG8gdGhlIHdpbmRvdydzIGVkZ2UuICovXG5jb25zdCBIRUlHSFQgPSAyNDA7XG5jb25zdCBMRUFTVCA9IDgwO1xuY29uc3QgR0FQID0gNDtcbmNvbnN0IEVER0UgPSAxMjtcblxubGV0IGNvdW50ID0gMDtcblxuZXhwb3J0IGludGVyZmFjZSBMaXN0T3B0aW9uczxUPiB7XG4gIC8qKiBUaGUgY2xhc3Mgb2YgdGhlIGxpc3QsIGFuZCB0aGUgc3RhcnQgb2YgaXRzIGlkcy4gKi9cbiAgY2xzOiBzdHJpbmc7XG4gIC8qKiBXaGF0IGl0IGlzIGEgbGlzdCBvZiwgZm9yIGEgc2NyZWVuIHJlYWRlci4gKi9cbiAgbGFiZWw6IHN0cmluZztcbiAgcm93KGVudHJ5OiBUKTogeyBuYW1lOiBzdHJpbmc7IGRlc2M6IHN0cmluZzsgdGl0bGU6IHN0cmluZyB9O1xuICBwaWNrKGVudHJ5OiBUKTogdm9pZDtcbiAgLyoqIFNob3dzIGEgcm93J3MgYHRpdGxlYCBvbiBob3ZlciwgaW4gcGxhY2Ugb2YgdGhlIHN5c3RlbSdzIG93biB0b29sdGlwLiAqL1xuICB0b29sdGlwPyhlbDogSFRNTEVsZW1lbnQsIHRleHQ6IHN0cmluZyk6IHZvaWQ7XG4gIC8qKiBUaGUgbGFzdCByb3cgaXMgdGhlIGZpcnN0IG9uZSB0byBwaWNrOiBpdCBpcyBtYXJrZWQsIHRoZSBhcnJvd3Mgc3RvcCBhdCBib3RoIGVuZHMsIGFuZCB0aGUgbGlzdCBnb2VzIG92ZXIgdGhlIHdob2xlIGJveCwgYnV0dG9ucyBpbmNsdWRlZCwgd2hlcmUgaXQgZml0cy4gKi9cbiAgZnJvbUVuZD86IGJvb2xlYW47XG59XG5cbmV4cG9ydCBjbGFzcyBCb3hMaXN0PFQ+IHtcbiAgcHJpdmF0ZSByZWFkb25seSBlbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc2hvd246IFRbXSA9IFtdO1xuICBwcml2YXRlIGFjdGl2ZSA9IDA7XG4gIC8qKiBXaGF0IHRoZSBcIi9cIiBsaXN0IGhhZCBwdXQgb24gdGhlIGlucHV0LiAqL1xuICBwcml2YXRlIGNvbnRyb2xzOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblxuICAvKiogYGlucHV0YCBrZWVwcyB0aGUgZm9jdXM6IGl0IHNheXMgZm9yIGEgc2NyZWVuIHJlYWRlciB3aGljaCByb3cgaXMgbWFya2VkLiAqL1xuICBjb25zdHJ1Y3Rvcihjb21wb3NlcjogSFRNTEVsZW1lbnQsIHByaXZhdGUgcmVhZG9ubHkgaW5wdXQ6IEhUTUxFbGVtZW50LCBwcml2YXRlIHJlYWRvbmx5IG86IExpc3RPcHRpb25zPFQ+KSB7XG4gICAgdGhpcy5lbCA9IGNvbXBvc2VyLm93bmVyRG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgdGhpcy5lbC5jbGFzc05hbWUgPSBgaGVsLWNvbXBvc2VyLW1lbnUgJHtvLmNsc31gO1xuICAgIHRoaXMuZWwuaWQgPSBgJHtvLmNsc30tJHsrK2NvdW50fWA7XG4gICAgdGhpcy5lbC5zZXRBdHRyaWJ1dGUoJ3JvbGUnLCAnbGlzdGJveCcpO1xuICAgIHRoaXMuZWwuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgby5sYWJlbCk7XG4gICAgdGhpcy5lbC5oaWRkZW4gPSB0cnVlO1xuICAgIGNvbXBvc2VyLmFwcGVuZCh0aGlzLmVsKTtcbiAgfVxuXG4gIGdldCBvcGVuKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiAhdGhpcy5lbC5oaWRkZW47XG4gIH1cblxuICBnZXQgY3VycmVudCgpOiBUIHwgdW5kZWZpbmVkIHtcbiAgICByZXR1cm4gdGhpcy5zaG93blt0aGlzLmFjdGl2ZV07XG4gIH1cblxuICBzaG93KHJvd3M6IFRbXSk6IHZvaWQge1xuICAgIGlmICghcm93cy5sZW5ndGgpIHJldHVybiB0aGlzLmNsb3NlKCk7XG4gICAgaWYgKCF0aGlzLm9wZW4pIHtcbiAgICAgIHRoaXMuY29udHJvbHMgPSB0aGlzLmlucHV0LmdldEF0dHJpYnV0ZSgnYXJpYS1jb250cm9scycpO1xuICAgICAgdGhpcy5pbnB1dC5zZXRBdHRyaWJ1dGUoJ2FyaWEtY29udHJvbHMnLCB0aGlzLmVsLmlkKTtcbiAgICB9XG4gICAgdGhpcy5zaG93biA9IHJvd3M7XG4gICAgdGhpcy5lbC5yZXBsYWNlQ2hpbGRyZW4oLi4ucm93cy5tYXAoKGUsIGkpID0+IHRoaXMucm93KGUsIGkpKSk7XG4gICAgdGhpcy5lbC5oaWRkZW4gPSBmYWxzZTtcbiAgICB0aGlzLmVsLnNjcm9sbFRvcCA9IDA7XG4gICAgdGhpcy5pbnB1dC5zZXRBdHRyaWJ1dGUoJ2FyaWEtZXhwYW5kZWQnLCAndHJ1ZScpO1xuICAgIHRoaXMucGxhY2UoKTtcbiAgICB0aGlzLm1hcmsodGhpcy5vLmZyb21FbmQgPyByb3dzLmxlbmd0aCAtIDEgOiAwKTtcbiAgfVxuXG4gIGNsb3NlKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5vcGVuKSByZXR1cm47XG4gICAgdGhpcy5lbC5oaWRkZW4gPSB0cnVlO1xuICAgIHRoaXMuZWwucmVwbGFjZUNoaWxkcmVuKCk7XG4gICAgdGhpcy5zaG93biA9IFtdO1xuICAgIGlmICh0aGlzLmNvbnRyb2xzKSB0aGlzLmlucHV0LnNldEF0dHJpYnV0ZSgnYXJpYS1jb250cm9scycsIHRoaXMuY29udHJvbHMpO1xuICAgIGVsc2UgdGhpcy5pbnB1dC5yZW1vdmVBdHRyaWJ1dGUoJ2FyaWEtY29udHJvbHMnKTtcbiAgICB0aGlzLmlucHV0LnNldEF0dHJpYnV0ZSgnYXJpYS1leHBhbmRlZCcsICdmYWxzZScpO1xuICAgIHRoaXMuaW5wdXQucmVtb3ZlQXR0cmlidXRlKCdhcmlhLWFjdGl2ZWRlc2NlbmRhbnQnKTtcbiAgfVxuXG4gIG1vdmUoYnk6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGxhc3QgPSB0aGlzLnNob3duLmxlbmd0aCAtIDE7XG4gICAgY29uc3QgdG8gPSB0aGlzLmFjdGl2ZSArIGJ5O1xuICAgIHRoaXMubWFyayh0aGlzLm8uZnJvbUVuZCA/IE1hdGgubWluKGxhc3QsIE1hdGgubWF4KDAsIHRvKSkgOiAodG8gKyBsYXN0ICsgMSkgJSAobGFzdCArIDEpKTtcbiAgfVxuXG4gIC8qKiBPdmVyIHRoZSBib3ggd2hlbiB0aGVyZSBpcyBtb3JlIHJvb20gdGhlcmUgKG9yIGVub3VnaCwgd2l0aCBgZnJvbUVuZGApLCBlbHNlIHVuZGVyIGl0LiBGaXhlZCB0byB0aGUgd2luZG93LCBzbyBhIHNob3J0IHBhbmUgZG9lcyBub3QgY3V0IGl0LiAqL1xuICBwbGFjZSgpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMub3BlbikgcmV0dXJuO1xuICAgIGNvbnN0IGNhcmQgPSB0aGlzLm8uZnJvbUVuZCA/IHRoaXMuZWwuY2xvc2VzdCgnLmhlbC1jb21wb3Nlci5pcy1jYXJkJykgOiBudWxsO1xuICAgIGNvbnN0IHRleHQgPSAoY2FyZCA/PyB0aGlzLmlucHV0KS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAvLyBBIGxvbmcgbWVzc2FnZSBpcyB0YWxsZXIgdGhhbiB0aGUgYm94IGl0IHNjcm9sbHMgaW4uXG4gICAgY29uc3QgYm94ID0gKGNhcmQgPz8gdGhpcy5pbnB1dC5jbG9zZXN0KCcuaGVsLWNvbXBvc2VyLWhvc3QnKSk/LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpID8/IHRleHQ7XG4gICAgY29uc3QgdG9wID0gTWF0aC5tYXgodGV4dC50b3AsIGJveC50b3ApO1xuICAgIGNvbnN0IGJvdHRvbSA9IE1hdGgubWluKHRleHQuYm90dG9tLCBib3guYm90dG9tKTtcbiAgICBjb25zdCBoZWlnaHQgPSB0aGlzLmlucHV0Lm93bmVyRG9jdW1lbnQuZGVmYXVsdFZpZXc/LmlubmVySGVpZ2h0ID8/IDA7XG4gICAgY29uc3Qgb3ZlciA9IHRvcCA+PSBoZWlnaHQgLSBib3R0b20gfHwgKCEhdGhpcy5vLmZyb21FbmQgJiYgdG9wIC0gRURHRSA+PSBNYXRoLm1pbihIRUlHSFQsIHRoaXMuZWwuc2Nyb2xsSGVpZ2h0KSk7XG4gICAgY29uc3Qgcm9vbSA9IE1hdGgubWF4KExFQVNULCAob3ZlciA/IHRvcCA6IGhlaWdodCAtIGJvdHRvbSkgLSBFREdFKTtcbiAgICBPYmplY3QuYXNzaWduKHRoaXMuZWwuc3R5bGUsIHtcbiAgICAgIGxlZnQ6IGAke3RleHQubGVmdH1weGAsXG4gICAgICB3aWR0aDogYCR7dGV4dC53aWR0aH1weGAsXG4gICAgICBtYXhIZWlnaHQ6IGAke01hdGgubWluKEhFSUdIVCwgcm9vbSl9cHhgLFxuICAgICAgdG9wOiBvdmVyID8gJycgOiBgJHtib3R0b20gKyBHQVB9cHhgLFxuICAgICAgYm90dG9tOiBvdmVyID8gYCR7aGVpZ2h0IC0gdG9wICsgR0FQfXB4YCA6ICcnLFxuICAgIH0pO1xuICB9XG5cbiAgZGVzdHJveSgpOiB2b2lkIHtcbiAgICB0aGlzLmNsb3NlKCk7XG4gICAgdGhpcy5lbC5yZW1vdmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgcm93KGU6IFQsIGk6IG51bWJlcik6IEhUTUxFbGVtZW50IHtcbiAgICBjb25zdCBkb2MgPSB0aGlzLmVsLm93bmVyRG9jdW1lbnQ7XG4gICAgY29uc3QgeyBuYW1lOiB0ZXh0LCBkZXNjLCB0aXRsZSB9ID0gdGhpcy5vLnJvdyhlKTtcbiAgICBjb25zdCByb3cgPSBkb2MuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgcm93LmNsYXNzTmFtZSA9ICdoZWwtY29tcG9zZXItbWVudS1pdGVtJztcbiAgICByb3cuaWQgPSBgJHt0aGlzLmVsLmlkfS0ke2l9YDtcbiAgICByb3cuc2V0QXR0cmlidXRlKCdyb2xlJywgJ29wdGlvbicpO1xuICAgIGlmICh0aGlzLm8udG9vbHRpcCkgdGhpcy5vLnRvb2x0aXAocm93LCB0aXRsZSk7XG4gICAgZWxzZSByb3cudGl0bGUgPSB0aXRsZTtcbiAgICBjb25zdCBuYW1lID0gZG9jLmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICBuYW1lLmNsYXNzTmFtZSA9ICdoZWwtY29tcG9zZXItbWVudS1uYW1lJztcbiAgICBuYW1lLnRleHRDb250ZW50ID0gdGV4dDtcbiAgICByb3cuYXBwZW5kKG5hbWUpO1xuICAgIGlmIChkZXNjKSB7XG4gICAgICBjb25zdCBtb3JlID0gZG9jLmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICAgIG1vcmUuY2xhc3NOYW1lID0gJ2hlbC1jb21wb3Nlci1tZW51LWRlc2MnO1xuICAgICAgbW9yZS50ZXh0Q29udGVudCA9IGRlc2M7XG4gICAgICByb3cuYXBwZW5kKG1vcmUpO1xuICAgIH1cbiAgICAvLyBtb3VzZWRvd24sIG5vdCBjbGljazogdGhlIGZvY3VzLCBhbmQgdGhlIGN1cnNvciwgc3RheSBpbiB0aGUgYm94LlxuICAgIHJvdy5hZGRFdmVudExpc3RlbmVyKCdtb3VzZWRvd24nLCAoZXYpID0+IHtcbiAgICAgIGV2LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB0aGlzLm8ucGljayhlKTtcbiAgICB9KTtcbiAgICByZXR1cm4gcm93O1xuICB9XG5cbiAgcHJpdmF0ZSBtYXJrKGk6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuYWN0aXZlID0gaTtcbiAgICAoWy4uLnRoaXMuZWwuY2hpbGRyZW5dIGFzIEhUTUxFbGVtZW50W10pLmZvckVhY2goKHJvdywgaykgPT4ge1xuICAgICAgcm93LmNsYXNzTGlzdC50b2dnbGUoJ2lzLXNlbGVjdGVkJywgayA9PT0gaSk7XG4gICAgICByb3cuc2V0QXR0cmlidXRlKCdhcmlhLXNlbGVjdGVkJywgU3RyaW5nKGsgPT09IGkpKTtcbiAgICAgIGlmIChrICE9PSBpKSByZXR1cm47XG4gICAgICB0aGlzLmlucHV0LnNldEF0dHJpYnV0ZSgnYXJpYS1hY3RpdmVkZXNjZW5kYW50Jywgcm93LmlkKTtcbiAgICAgIC8vIEJ5IGhhbmQ6IHNjcm9sbEludG9WaWV3IGNvdWxkIGFsc28gc2Nyb2xsIHRoZSBwYW5lIHRoZSBib3ggaXMgaW4uXG4gICAgICAvLyBUaGUgZmlyc3QgYW5kIHRoZSBsYXN0IGdvIGFsbCB0aGUgd2F5LCBmb3IgdGhlIHNwYWNlIGFyb3VuZCB0aGUgcm93cy5cbiAgICAgIGlmICghaykgdGhpcy5lbC5zY3JvbGxUb3AgPSAwO1xuICAgICAgZWxzZSBpZiAoayA9PT0gdGhpcy5zaG93bi5sZW5ndGggLSAxKSB0aGlzLmVsLnNjcm9sbFRvcCA9IHRoaXMuZWwuc2Nyb2xsSGVpZ2h0O1xuICAgICAgZWxzZSBpZiAocm93Lm9mZnNldFRvcCA8IHRoaXMuZWwuc2Nyb2xsVG9wKSB0aGlzLmVsLnNjcm9sbFRvcCA9IHJvdy5vZmZzZXRUb3A7XG4gICAgICBlbHNlIGlmIChyb3cub2Zmc2V0VG9wICsgcm93Lm9mZnNldEhlaWdodCA+IHRoaXMuZWwuc2Nyb2xsVG9wICsgdGhpcy5lbC5jbGllbnRIZWlnaHQpIHRoaXMuZWwuc2Nyb2xsVG9wID0gcm93Lm9mZnNldFRvcCArIHJvdy5vZmZzZXRIZWlnaHQgLSB0aGlzLmVsLmNsaWVudEhlaWdodDtcbiAgICB9KTtcbiAgfVxufVxuIiwgIi8vIFdoYXQgYSBwaWNrZWQgZmlsZSBpcyB3cml0dGVuIGFzLlxuXG4vKiogTGV0dGVycywgbnVtYmVycyBhbmQgdGhlIG1hcmtzIGFuIGFnZW50IHJlYWRzIGFzIHBhcnQgb2YgYSBwYXRoLiBBbnl0aGluZyBlbHNlLCBzdWNoIGFzIGEgc3BhY2UsIG5lZWRzIHF1b3Rlcy4gKi9cbmNvbnN0IFBMQUlOID0gL15bXFxwe0x9XFxwe019XFxwe059Xy4vQCt+LV0rJC91O1xuXG4vKipcbiAqIFRoZSBwYXRoIGZyb20gdGhlIGZvbGRlciBhIHNlc3Npb24gd29ya3MgaW4uIGBmb2xkZXJgIGlzIHRoYXQgZm9sZGVyIGZyb20gdGhlIHZhdWx0J3MsIGVtcHR5IGZvciB0aGUgdmF1bHQncyBvd24uIEFcbiAqIGZpbGUgb3V0c2lkZSBpdCBnZXRzIGl0cyBmdWxsIHBhdGgsIGZyb20gYHJvb3RgLCB0aGUgdmF1bHQncyBmb2xkZXIgb24gZGlzay5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGZyb21Gb2xkZXIocGF0aDogc3RyaW5nLCBmb2xkZXI6IHN0cmluZywgcm9vdDogc3RyaW5nKTogc3RyaW5nIHtcbiAgaWYgKCFmb2xkZXIpIHJldHVybiBwYXRoO1xuICBjb25zdCBpbnNpZGUgPSBwYXRoLnN0YXJ0c1dpdGgoYCR7Zm9sZGVyfS9gKSA/IHBhdGguc2xpY2UoZm9sZGVyLmxlbmd0aCArIDEpIDogJyc7XG4gIHJldHVybiBpbnNpZGUgfHwgYCR7cm9vdC5yZXBsYWNlKC9cXC8kLywgJycpfS8ke3BhdGh9YDtcbn1cblxuLyoqIGBAcGF0aGAsIGluIHF1b3RlcyB3aGVuIHRoZSBhZ2VudCBjb3VsZCBub3QgdGVsbCB3aGVyZSBpdCBlbmRzLiAqL1xuZXhwb3J0IGNvbnN0IHdyaXR0ZW4gPSAocGF0aDogc3RyaW5nKTogc3RyaW5nID0+IChQTEFJTi50ZXN0KHBhdGgpIHx8IHBhdGguaW5jbHVkZXMoJ1wiJykgPyBgQCR7cGF0aH1gIDogYEBcIiR7cGF0aH1cImApO1xuIiwgIi8vIFdoaWNoIGZpbGVzIGFuZCBmb2xkZXJzIHRoZSBsaXN0IHNob3dzIGZvciB3aGF0IGlzIHR5cGVkLCBhbmQgaW4gd2hpY2ggb3JkZXIuXG5cbmV4cG9ydCBpbnRlcmZhY2UgRW50cnkge1xuICAvKiogRnJvbSB0aGUgdmF1bHQncyBmb2xkZXI7IGEgZm9sZGVyJ3MgZW5kcyBpbiBcIi9cIi4gKi9cbiAgcGF0aDogc3RyaW5nO1xuICAvKiogSXRzIGxhc3QgcGFydDsgYSBmb2xkZXIncyBlbmRzIGluIFwiL1wiLiAqL1xuICBuYW1lOiBzdHJpbmc7XG4gIC8qKiBUaGUgZm9sZGVyIGl0IGlzIGluOiBlbXB0eSBhdCB0aGUgdG9wLiAqL1xuICBmb2xkZXI6IHN0cmluZztcbiAgLyoqIFdoYXQgaXMgbWF0Y2hlZDogc21hbGwgbGV0dGVycywgaW4gb25lIFVuaWNvZGUgZm9ybSAobWFjT1MgY2FuIGhhbmQgb3V0IG5hbWVzIGluIHRoZSBvdGhlcikuICovXG4gIG5hbWVLZXk6IHN0cmluZztcbiAgcGF0aEtleTogc3RyaW5nO1xuICAvKiogSXRzIHBsYWNlIGFtb25nIHRoZSBmaWxlcyBvcGVuZWQgbGFzdDsgSW5maW5pdHkgd2hlbiBpdCBpcyBub3Qgb25lIG9mIHRoZW0uICovXG4gIHJlY2VudDogbnVtYmVyO1xufVxuXG5leHBvcnQgY29uc3QgTU9TVCA9IDIwO1xuXG5jb25zdCBrZXkgPSAoczogc3RyaW5nKTogc3RyaW5nID0+IHMubm9ybWFsaXplKCdORkMnKS50b0xvd2VyQ2FzZSgpO1xuXG5leHBvcnQgZnVuY3Rpb24gZW50cmllcyhmaWxlczogcmVhZG9ubHkgc3RyaW5nW10sIGZvbGRlcnM6IHJlYWRvbmx5IHN0cmluZ1tdLCByZWNlbnQ6IHJlYWRvbmx5IHN0cmluZ1tdKTogRW50cnlbXSB7XG4gIGNvbnN0IG9wZW5lZCA9IG5ldyBNYXAocmVjZW50Lm1hcCgocGF0aCwgaSkgPT4gW3BhdGgsIGldKSk7XG4gIGNvbnN0IGVudHJ5ID0gKHBhdGg6IHN0cmluZywgZW5kOiBzdHJpbmcpOiBFbnRyeSA9PiB7XG4gICAgY29uc3QgY3V0ID0gcGF0aC5sYXN0SW5kZXhPZignLycpO1xuICAgIGNvbnN0IG5hbWUgPSBwYXRoLnNsaWNlKGN1dCArIDEpICsgZW5kO1xuICAgIHJldHVybiB7IHBhdGg6IHBhdGggKyBlbmQsIG5hbWUsIGZvbGRlcjogY3V0IDwgMCA/ICcnIDogcGF0aC5zbGljZSgwLCBjdXQpLCBuYW1lS2V5OiBrZXkobmFtZSksIHBhdGhLZXk6IGtleShwYXRoICsgZW5kKSwgcmVjZW50OiBvcGVuZWQuZ2V0KHBhdGgpID8/IEluZmluaXR5IH07XG4gIH07XG4gIHJldHVybiBbLi4uZmlsZXMubWFwKChmKSA9PiBlbnRyeShmLCAnJykpLCAuLi5mb2xkZXJzLm1hcCgoZikgPT4gZW50cnkoZiwgJy8nKSldO1xufVxuXG4vKiogMDogdGhlIG5hbWUgc3RhcnRzIHdpdGggaXQuIDE6IHRoZSBuYW1lIGNvbnRhaW5zIGl0LiAyOiBvbmx5IHRoZSBwYXRoIGRvZXMuIC0xOiBubyBtYXRjaC4gKi9cbmZ1bmN0aW9uIHRpZXIoZTogRW50cnksIHE6IHN0cmluZyk6IG51bWJlciB7XG4gIGNvbnN0IGF0ID0gZS5uYW1lS2V5LmluZGV4T2YocSk7XG4gIGlmIChhdCA+PSAwKSByZXR1cm4gYXQgPyAxIDogMDtcbiAgcmV0dXJuIGUucGF0aEtleS5pbmNsdWRlcyhxKSA/IDIgOiAtMTtcbn1cblxuY29uc3Qgb3JkZXIgPSAoYTogRW50cnksIGI6IEVudHJ5KTogbnVtYmVyID0+XG4gIC8vIEluZmluaXR5IC0gSW5maW5pdHkgaXMgTmFOLCBzbyB0aGUgdHdvIGFyZSBjb21wYXJlZCBmaXJzdC5cbiAgKGEucmVjZW50ID09PSBiLnJlY2VudCA/IDAgOiBhLnJlY2VudCAtIGIucmVjZW50KSB8fCBhLnBhdGgubGVuZ3RoIC0gYi5wYXRoLmxlbmd0aCB8fCAoYS5wYXRoIDwgYi5wYXRoID8gLTEgOiAxKTtcblxuLyoqIFdpdGggbm90aGluZyB0eXBlZCwgdGhlIGZpbGVzIG9wZW5lZCBsYXN0OyBlbHNlIHRoZSBtYXRjaGVzOiBieSBuYW1lIGZpcnN0LCByZWNlbnQgZmlsZXMgZmlyc3Qgd2l0aGluIGVhY2gga2luZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiByYW5rKGFsbDogcmVhZG9ubHkgRW50cnlbXSwgcXVlcnk6IHN0cmluZyk6IEVudHJ5W10ge1xuICBjb25zdCBxID0ga2V5KHF1ZXJ5KTtcbiAgY29uc3QgdGllcnM6IEVudHJ5W11bXSA9IFtbXSwgW10sIFtdXTtcbiAgZm9yIChjb25zdCBlIG9mIGFsbCkge1xuICAgIGNvbnN0IHQgPSBxID8gdGllcihlLCBxKSA6IGUucmVjZW50IDwgSW5maW5pdHkgPyAwIDogLTE7XG4gICAgaWYgKHQgPj0gMCkgdGllcnNbdF0hLnB1c2goZSk7XG4gIH1cbiAgY29uc3Qgb3V0OiBFbnRyeVtdID0gW107XG4gIGZvciAoY29uc3QgdCBvZiB0aWVycykge1xuICAgIGlmIChvdXQubGVuZ3RoID49IE1PU1QpIGJyZWFrO1xuICAgIG91dC5wdXNoKC4uLnQuc29ydChvcmRlcikpO1xuICB9XG4gIHJldHVybiBvdXQuc2xpY2UoMCwgTU9TVCk7XG59XG4iLCAiLy8gVGhlIGBAYCB3b3JkIHRoZSBjdXJzb3IgaXMgaW4uXG5cbmV4cG9ydCBpbnRlcmZhY2UgTWVudGlvbiB7XG4gIC8qKiBXaGVyZSB0aGUgYEBgIGlzLCBhbmQgd2hlcmUgdGhlIHdvcmQgZW5kcywgaW4gdGhlIHRleHQgZ2l2ZW4uICovXG4gIGZyb206IG51bWJlcjtcbiAgdG86IG51bWJlcjtcbiAgLyoqIFdoYXQgZm9sbG93cyB0aGUgYEBgLiAqL1xuICBxdWVyeTogc3RyaW5nO1xufVxuXG4vKiogVGhlIHJlc3Qgb2YgYSB3b3JkIHRoZSBjdXJzb3IgaXMgaW5zaWRlIG9mLCB3aXRob3V0IHRoZSBwdW5jdHVhdGlvbiB0aGF0IGVuZHMgaXQuICovXG5jb25zdCBSRVNUID0gL15bXFxwe0x9XFxwe059Xy8tXSooPzpcXC5bXFxwe0x9XFxwe059Xy8tXSspKi91O1xuXG4vKiogVGhlIGBAYCB3b3JkIGF0IGBjYXJldGAgaW4gYSBsaW5lOiBhdCBpdHMgc3RhcnQgb3IgYWZ0ZXIgYSBzcGFjZSwgc28gYW4gZW1haWwgYWRkcmVzcyBoYXMgbm9uZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBtZW50aW9uQXQobGluZTogc3RyaW5nLCBjYXJldDogbnVtYmVyKTogTWVudGlvbiB8IG51bGwge1xuICBjb25zdCBiZWZvcmUgPSAvKD86XnxcXHMpQChcXFMqKSQvLmV4ZWMobGluZS5zbGljZSgwLCBjYXJldCkpO1xuICBpZiAoIWJlZm9yZSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IHR5cGVkID0gYmVmb3JlWzFdITtcbiAgY29uc3QgcmVzdCA9IFJFU1QuZXhlYyhsaW5lLnNsaWNlKGNhcmV0KSkhWzBdO1xuICByZXR1cm4geyBmcm9tOiBjYXJldCAtIHR5cGVkLmxlbmd0aCAtIDEsIHRvOiBjYXJldCArIHJlc3QubGVuZ3RoLCBxdWVyeTogdHlwZWQgKyByZXN0IH07XG59XG4iLCAiLy8gVGhlIGZvbGRlciBvZiB0aGUgdmF1bHQgdGhhdCB0aGUgc2Vzc2lvbiBiZWhpbmQgYSBtZXNzYWdlIGJveCB3b3JrcyBpbi5cbmltcG9ydCB0eXBlIHsgQXBwLCBWaWV3IH0gZnJvbSAnb2JzaWRpYW4nO1xuXG4vKiogV2hhdCB0aGUgYXBwJ3Mgb3duIHZpZXdzIGhvbGQ6IGEgY2hhdCdzIHN0YXRlIG5hbWVzIGl0cyBmb2xkZXIsIGFuZCB0aGUgTmV3IHNlc3Npb24gYm94IHRoZSBvbmUgY2hvc2VuIG9yIHVzZWQgbGFzdC4gKi9cbmludGVyZmFjZSBTZXNzaW9uVmlldyB7XG4gIGZvbGRlcj86IHVua25vd247XG4gIHBsdWdpbj86IHsgZm9sZGVycz86IHsgbGFzdD8oKTogdW5rbm93biB9IH07XG59XG5cbmNvbnN0IFZBVUxUX0ZPTERFUiA9ICcuJztcblxuZXhwb3J0IGZ1bmN0aW9uIGZvbGRlck9mKHZpZXc6IFZpZXcgfCB1bmRlZmluZWQpOiBzdHJpbmcge1xuICBpZiAoIXZpZXcpIHJldHVybiAnJztcbiAgY29uc3QgYm94ID0gdmlldyBhcyB1bmtub3duIGFzIFNlc3Npb25WaWV3O1xuICBjb25zdCBmb2xkZXIgPSB2aWV3LmdldFN0YXRlKCkuZm9sZGVyID8/ICh2aWV3LmdldFZpZXdUeXBlKCkgPT09ICdoZWxlbml0ZS1uZXctc2Vzc2lvbicgPyAoYm94LmZvbGRlciA/PyBib3gucGx1Z2luPy5mb2xkZXJzPy5sYXN0Py4oKSkgOiB1bmRlZmluZWQpO1xuICByZXR1cm4gdHlwZW9mIGZvbGRlciA9PT0gJ3N0cmluZycgJiYgZm9sZGVyICE9PSBWQVVMVF9GT0xERVIgPyBmb2xkZXIgOiAnJztcbn1cblxuLyoqIFRoZSB2aWV3IGEgbWVzc2FnZSBib3ggaXMgaW4sIHVuZGVmaW5lZCBmb3Igb25lIGluIGEgZGlhbG9nLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHZpZXdPZihhcHA6IEFwcCwgYm94OiBIVE1MRWxlbWVudCk6IFZpZXcgfCB1bmRlZmluZWQge1xuICBsZXQgdmlldzogVmlldyB8IHVuZGVmaW5lZDtcbiAgYXBwLndvcmtzcGFjZS5pdGVyYXRlQWxsTGVhdmVzKChsZWFmKSA9PiB7XG4gICAgaWYgKGxlYWYudmlldz8uY29udGFpbmVyRWwuY29udGFpbnMoYm94KSkgdmlldyA9IGxlYWYudmlldztcbiAgfSk7XG4gIHJldHVybiB2aWV3O1xufVxuXG4vKiogVGhlIGZvbGRlciwgZnJvbSB0aGUgdmF1bHQnczsgZW1wdHkgZm9yIHRoZSB2YXVsdCdzIG93biwgYW5kIGZvciBhIGJveCB0aGF0IGlzIG5vIHNlc3Npb24ncy4gKi9cbmV4cG9ydCBjb25zdCBzZXNzaW9uRm9sZGVyID0gKGFwcDogQXBwLCBib3g6IEhUTUxFbGVtZW50KTogc3RyaW5nID0+IGZvbGRlck9mKHZpZXdPZihhcHAsIGJveCkpO1xuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQ0Esc0JBQTBDOzs7QUNDMUMsa0JBQXdEOzs7QUNFeEQsSUFBTSxTQUFTO0FBQ2YsSUFBTSxRQUFRO0FBQ2QsSUFBTSxNQUFNO0FBQ1osSUFBTSxPQUFPO0FBRWIsSUFBSSxRQUFRO0FBZUwsSUFBTSxVQUFOLE1BQWlCO0FBQUE7QUFBQSxFQVF0QixZQUFZLFVBQXdDLE9BQXFDLEdBQW1CO0FBQXhEO0FBQXFDO0FBQ3ZGLFNBQUssS0FBSyxTQUFTLGNBQWMsY0FBYyxLQUFLO0FBQ3BELFNBQUssR0FBRyxZQUFZLHFCQUFxQixFQUFFLEdBQUc7QUFDOUMsU0FBSyxHQUFHLEtBQUssR0FBRyxFQUFFLEdBQUcsSUFBSSxFQUFFLEtBQUs7QUFDaEMsU0FBSyxHQUFHLGFBQWEsUUFBUSxTQUFTO0FBQ3RDLFNBQUssR0FBRyxhQUFhLGNBQWMsRUFBRSxLQUFLO0FBQzFDLFNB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
