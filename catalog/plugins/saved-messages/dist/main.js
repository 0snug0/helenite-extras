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
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => SavedMessagesPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian2 = require("obsidian");
var import_helenite3 = require("helenite");

// src/box.ts
var import_view = require("@codemirror/view");

// ../earlier-messages/src/messages.ts
var oneLine = (text) => text.replace(/\s+/g, " ").trim();
function hoverText(text) {
  const lines = text.split("\n").filter((line) => line.trim());
  const short = lines.slice(0, 10).join("\n").slice(0, 500).trimEnd();
  return short.length < lines.join("\n").trimEnd().length ? `${short}\u2026` : short;
}

// ../file-mentions/src/list.ts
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

// src/match.ts
var KEY = ";";
function queryOf(box) {
  return box.startsWith(KEY) && !box.includes("\n") ? box.slice(KEY.length) : null;
}
function match(all, query) {
  const q = query.toLowerCase();
  const names = all.map((m) => m.name.toLowerCase());
  return [...all.filter((_, i) => names[i].startsWith(q)), ...all.filter((_, i) => !names[i].startsWith(q) && names[i].includes(q))];
}

// src/box.ts
var NEW_ROW = "New saved message\u2026";
var DRAWN = 300;
var Saved = class {
  constructor(cm, source) {
    this.cm = cm;
    this.source = source;
    cm.dom.addEventListener("keydown", this.key, true);
    cm.contentDOM.addEventListener("blur", this.close);
    cm.contentDOM.addEventListener("focus", this.focus);
    if (cm.contentDOM.ownerDocument.activeElement === cm.contentDOM) this.focus();
  }
  cm;
  source;
  list = null;
  /** `;` was typed into the empty box, and the text is still one typed line that starts with it. */
  asked = false;
  /** The list was closed with Esc: it stays closed until the `;` is gone. */
  left = false;
  queued = false;
  /** Enter picked a row and is still held down. */
  held = false;
  gone = false;
  text() {
    return this.cm.state.doc.toString();
  }
  shown() {
    return !this.gone && this.cm.dom.isConnected && this.cm.dom.getClientRects().length > 0;
  }
  update(u) {
    if (u.docChanged) this.changed(u);
    if (!(u.docChanged ? this.asked || this.list?.open : this.list?.open && u.geometryChanged)) return;
    this.later();
  }
  destroy() {
    this.gone = true;
    this.cm.dom.removeEventListener("keydown", this.key, true);
    this.cm.contentDOM.removeEventListener("blur", this.close);
    this.cm.contentDOM.removeEventListener("focus", this.focus);
    this.list?.destroy();
  }
  composer() {
    return this.source.on() ? this.cm.dom.closest(".hel-composer") : null;
  }
  changed(u) {
    const typed = u.transactions.some((t) => t.isUserEvent("input.type"));
    const deleted = u.transactions.some((t) => t.isUserEvent("delete"));
    if (queryOf(u.state.doc.toString()) === null || !(typed || deleted)) this.asked = this.left = false;
    else if (!this.asked && typed && !u.startState.doc.length && this.composer()) {
      this.asked = true;
      void this.source.reload().then(() => this.asked && !this.gone && this.refresh(), () => {
      });
    }
  }
  later() {
    if (this.queued) return;
    this.queued = true;
    queueMicrotask(() => {
      this.queued = false;
      if (!this.gone) this.refresh();
    });
  }
  refresh() {
    const composer = this.composer();
    const query = this.asked && !this.left && this.cm.state.facet(import_view.EditorView.editable) ? queryOf(this.text()) : null;
    if (!composer || query === null) return this.close();
    const found = match(this.source.messages(), query);
    const rows = query ? found : [...found, null];
    if (!rows.length) return this.close();
    this.list ??= new BoxList(composer, this.cm.contentDOM, {
      cls: "saved-messages-list",
      label: "Saved messages",
      pick: (m) => this.pick(m),
      tooltip: this.source.tooltip,
      row: (m) => m ? { name: m.name, desc: oneLine(m.text.slice(0, DRAWN)), title: hoverText(m.text) } : { name: NEW_ROW, desc: "", title: "Save a new message" }
    });
    const marked = this.list.open ? this.list.current : void 0;
    this.list.show(rows);
    const at = marked === void 0 ? 0 : rows.findIndex((r) => r?.id === marked?.id);
    if (at > 0) this.list.move(at);
  }
  focus = () => this.source.focused(this);
  close = () => this.list?.close();
  /** Puts the message in place of the whole box. It is never sent from here. */
  pick(m) {
    this.close();
    if (!m) return void this.create();
    const insert = this.cm.state.toText(m.text);
    this.cm.dispatch({ changes: { from: 0, to: this.cm.state.doc.length, insert }, selection: { anchor: insert.length }, scrollIntoView: true, userEvent: "input.complete" });
  }
  /** Once it is saved, the `;` that only opened the list is taken back. Cancel leaves the box as it was. */
  async create() {
    const was = this.text();
    if (!await this.source.create() || this.gone || this.text() !== was) return;
    this.cm.dispatch({ changes: { from: 0, to: was.length }, userEvent: "delete.selection" });
  }
  key = (e) => {
    if (e.isComposing || this.cm.composing || e.keyCode === 229) return;
    if (!e.repeat) this.held = false;
    const enter = e.key === "Enter" && !(e.shiftKey && !e.metaKey && !e.ctrlKey);
    if (this.list?.open) {
      const current = this.list.current;
      if (e.key === "ArrowDown") this.list.move(1);
      else if (e.key === "ArrowUp") this.list.move(-1);
      else if (current !== void 0 && (enter || e.key === "Tab" && !e.shiftKey)) {
        this.held = enter;
        this.pick(current);
      } else if (e.key === "Escape") {
        this.left = true;
        this.close();
      } else return;
    } else if (!(e.key === "Enter" && this.held)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
};
var savedBox = (source) => import_view.ViewPlugin.define((cm) => new Saved(cm, source));

// src/dialog.ts
var import_helenite = require("helenite");
function askMessage(app, o) {
  let name = o.name ?? "";
  let text = o.text ?? "";
  return import_helenite.ui.dialog(app, {
    title: o.title,
    render: (body, ctx) => {
      const whole = () => !!name.trim() && !!text.trim();
      const check = () => void ctx.button("save")?.setDisabled(!whole());
      const form = body.createDiv({ cls: "saved-messages-dialog" });
      const named = import_helenite.ui.field(form, { label: "Name", fill: true });
      import_helenite.ui.textInput(named.control, {
        value: name,
        label: "Name",
        placeholder: "Merge",
        onInput: (v) => {
          name = v;
          check();
        },
        onEnter: () => ctx.button("save")?.el.click()
      });
      const message = import_helenite.ui.field(form, { label: "Message", fill: true });
      import_helenite.ui.textInput(message.control, { multiline: true, rows: 6, value: text, label: "Message", onInput: (v) => {
        text = v;
        check();
      } });
      queueMicrotask(check);
    },
    actions: [{ id: "save", text: "Save", variant: "primary", onClick: (ctx) => {
      if (name.trim() && text.trim()) ctx.close({ name, text });
    } }]
  });
}

// src/messages.ts
var isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
var firstLine = (text) => text.trim().split("\n")[0].slice(0, 40);
var newId = () => Math.random().toString(36).slice(2, 10);
function readMessages(data) {
  const list = Array.isArray(data) ? data : isObject(data) && Array.isArray(data.messages) ? data.messages : [];
  const ids = /* @__PURE__ */ new Set();
  const out = [];
  for (const m of list) {
    if (!isObject(m)) continue;
    const text = typeof m.text === "string" ? m.text : "";
    const name = typeof m.name === "string" && m.name.trim() ? m.name.trim() : firstLine(text);
    if (!name) continue;
    let id = typeof m.id === "string" && m.id && !ids.has(m.id) ? m.id : newId();
    while (ids.has(id)) id = newId();
    ids.add(id);
    out.push({ ...m, id, name, text });
  }
  return out;
}
function closing(s, from) {
  let depth = 0;
  let quoted = false;
  for (let i = from; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === "\\") i++;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === "{") depth++;
    else if (c === "}" && !--depth) return i;
  }
  return -1;
}
function salvage(raw) {
  const found = [];
  for (let at = raw.indexOf("{"); at >= 0; at = raw.indexOf("{", at + 1)) {
    const end = closing(raw, at);
    if (end < 0) continue;
    try {
      const o = JSON.parse(raw.slice(at, end + 1));
      if (!isObject(o) || typeof o.text !== "string") continue;
      found.push(o);
      at = end;
    } catch {
    }
  }
  return readMessages(found);
}
var add = (all, d, id = newId()) => [...all, { id, name: d.name.trim(), text: d.text }];
var edit = (all, id, d) => all.map((m) => m.id === id ? { ...m, name: d.name.trim(), text: d.text } : m);
var remove = (all, id) => all.filter((m) => m.id !== id);
function move(all, id, by) {
  const from = all.findIndex((m) => m.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= all.length) return all;
  const out = [...all];
  out.splice(to, 0, ...out.splice(from, 1));
  return out;
}

// src/settings.ts
var import_obsidian = require("obsidian");
var import_helenite2 = require("helenite");
var SavedMessagesSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin, host) {
    super(app, plugin);
    this.host = host;
  }
  host;
  display() {
    const { containerEl } = this;
    containerEl.empty();
    const head = import_helenite2.ui.sectionHeading(containerEl, { title: "Saved messages" });
    const list = containerEl.createDiv({ cls: "saved-messages-settings" });
    const redraw = async (job) => {
      await job;
      this.rows(list, redraw);
    };
    import_helenite2.ui.button(head.actions, { variant: "icon", icon: "plus", label: "New saved message", onClick: () => redraw(this.host.create()) });
    this.rows(list, redraw);
    void redraw(this.host.reload());
  }
  rows(list, redraw) {
    list.empty();
    const all = this.host.messages();
    if (!all.length) import_helenite2.ui.emptyState(list, "No saved messages yet.", { variant: "inline" });
    all.forEach((m, i) => {
      const row = import_helenite2.ui.settings.summaryRow(list, { name: m.name, desc: oneLine(m.text) });
      (0, import_obsidian.setTooltip)(row.descEl, hoverText(m.text), { placement: "top" });
      const act = (icon, label, job, disabled = false) => import_helenite2.ui.button(row.controlEl, { variant: "icon", icon, label, disabled, onClick: () => redraw(job()) });
      act("arrow-up", "Move up", () => this.host.move(m, -1), !i);
      act("arrow-down", "Move down", () => this.host.move(m, 1), i === all.length - 1);
      act("pencil", "Edit", () => this.host.edit(m));
      act("trash-2", "Delete", () => this.host.remove(m));
    });
  }
};

// src/store.ts
var Store = class {
  constructor(files) {
    this.files = files;
  }
  files;
  all = [];
  /** The text of a damaged file not yet copied aside. */
  damaged = null;
  queue = Promise.resolve();
  get messages() {
    return this.all;
  }
  /** Reads the file again: another project's window may have changed it. */
  load() {
    return this.next(() => this.read());
  }
  change(to) {
    return this.next(async () => {
      await this.read();
      this.all = to(this.all);
      if (this.damaged !== null) await this.files.keep(this.damaged);
      this.damaged = null;
      await this.files.save({ messages: this.all });
    });
  }
  async read() {
    const data = await this.files.load();
    const raw = data == null ? await this.files.raw() : null;
    this.damaged = raw?.trim() ? raw : null;
    this.all = this.damaged === null ? readMessages(data) : salvage(this.damaged);
  }
  next(job) {
    const done = this.queue.then(job);
    this.queue = done.catch(() => {
    });
    return done;
  }
};

// src/main.ts
var SavedMessagesPlugin = class extends import_obsidian2.Plugin {
  store;
  /** The message box that had the cursor last: the command palette takes the cursor away. */
  box = null;
  async onload() {
    let on = true;
    this.register(() => on = false);
    const { adapter } = this.app.vault;
    const file = (name) => `${this.manifest.dir || `${this.app.vault.configDir}/plugins/${this.manifest.id}`}/${name}`;
    this.store = new Store({
      load: () => this.loadData(),
      save: (data) => this.saveData(data),
      raw: async () => await adapter.exists(file("data.json")) ? adapter.read(file("data.json")) : null,
      keep: (raw) => adapter.write(file("data.damaged.json"), raw)
    });
    this.registerEditorExtension(savedBox({
      on: () => on,
      messages: () => this.store.messages,
      reload: () => this.store.load(),
      create: () => this.create(),
      focused: (box) => this.box = box,
      tooltip: (el, text) => (0, import_obsidian2.setTooltip)(el, text, { placement: "top" })
    }));
    this.addSettingTab(new SavedMessagesSettingTab(this.app, this, this));
    this.addCommand({
      id: "save",
      name: "Save this message",
      icon: "message-square-plus",
      checkCallback: (checking) => {
        const text = this.box?.shown() ? this.box.text() : "";
        if (!text.trim()) return false;
        if (!checking) void this.create(text);
        return true;
      }
    });
    await this.store.load();
  }
  messages() {
    return this.store.messages;
  }
  reload() {
    return this.store.load();
  }
  async create(text = "") {
    const draft = await askMessage(this.app, { title: "New saved message", text });
    if (!draft) return false;
    await this.store.change((all) => add(all, draft));
    return true;
  }
  async edit(message) {
    const draft = await askMessage(this.app, { title: "Edit saved message", ...message });
    if (draft) await this.store.change((all) => edit(all, message.id, draft));
  }
  move(message, by) {
    return this.store.change((all) => move(all, message.id, by));
  }
  async remove(message) {
    const sure = await import_helenite3.ui.confirm(this.app, { title: "Delete saved message", message: `Delete \u201C${message.name}\u201D?`, action: "Delete", danger: true });
    if (sure) await this.store.change((all) => remove(all, message.id));
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2JveC50cyIsICIuLi8uLi9lYXJsaWVyLW1lc3NhZ2VzL3NyYy9tZXNzYWdlcy50cyIsICIuLi8uLi9maWxlLW1lbnRpb25zL3NyYy9saXN0LnRzIiwgIi4uL3NyYy9tYXRjaC50cyIsICIuLi9zcmMvZGlhbG9nLnRzIiwgIi4uL3NyYy9tZXNzYWdlcy50cyIsICIuLi9zcmMvc2V0dGluZ3MudHMiLCAiLi4vc3JjL3N0b3JlLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBTYXZlZCBtZXNzYWdlczogYDtgIGluIGFuIGVtcHR5IG1lc3NhZ2UgYm94IGxpc3RzIG1lc3NhZ2VzIHlvdSBzYXZlZCB1bmRlciBzaG9ydCBuYW1lcywgYW5kIGEgcGljayBmaWxscyB0aGUgYm94LlxuaW1wb3J0IHsgUGx1Z2luLCBzZXRUb29sdGlwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBzYXZlZEJveCwgdHlwZSBNZXNzYWdlQm94IH0gZnJvbSAnLi9ib3gnO1xuaW1wb3J0IHsgYXNrTWVzc2FnZSB9IGZyb20gJy4vZGlhbG9nJztcbmltcG9ydCB7IGFkZCwgZWRpdCwgbW92ZSwgcmVtb3ZlLCB0eXBlIE1lc3NhZ2UgfSBmcm9tICcuL21lc3NhZ2VzJztcbmltcG9ydCB7IFNhdmVkTWVzc2FnZXNTZXR0aW5nVGFiLCB0eXBlIFNldHRpbmdzSG9zdCB9IGZyb20gJy4vc2V0dGluZ3MnO1xuaW1wb3J0IHsgU3RvcmUgfSBmcm9tICcuL3N0b3JlJztcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgU2F2ZWRNZXNzYWdlc1BsdWdpbiBleHRlbmRzIFBsdWdpbiBpbXBsZW1lbnRzIFNldHRpbmdzSG9zdCB7XG4gIHByaXZhdGUgc3RvcmUhOiBTdG9yZTtcbiAgLyoqIFRoZSBtZXNzYWdlIGJveCB0aGF0IGhhZCB0aGUgY3Vyc29yIGxhc3Q6IHRoZSBjb21tYW5kIHBhbGV0dGUgdGFrZXMgdGhlIGN1cnNvciBhd2F5LiAqL1xuICBwcml2YXRlIGJveDogTWVzc2FnZUJveCB8IG51bGwgPSBudWxsO1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBsZXQgb24gPSB0cnVlO1xuICAgIHRoaXMucmVnaXN0ZXIoKCkgPT4gKG9uID0gZmFsc2UpKTtcbiAgICBjb25zdCB7IGFkYXB0ZXIgfSA9IHRoaXMuYXBwLnZhdWx0O1xuICAgIGNvbnN0IGZpbGUgPSAobmFtZTogc3RyaW5nKTogc3RyaW5nID0+IGAke3RoaXMubWFuaWZlc3QuZGlyIHx8IGAke3RoaXMuYXBwLnZhdWx0LmNvbmZpZ0Rpcn0vcGx1Z2lucy8ke3RoaXMubWFuaWZlc3QuaWR9YH0vJHtuYW1lfWA7XG4gICAgdGhpcy5zdG9yZSA9IG5ldyBTdG9yZSh7XG4gICAgICBsb2FkOiAoKSA9PiB0aGlzLmxvYWREYXRhKCksXG4gICAgICBzYXZlOiAoZGF0YSkgPT4gdGhpcy5zYXZlRGF0YShkYXRhKSxcbiAgICAgIHJhdzogYXN5bmMgKCkgPT4gKChhd2FpdCBhZGFwdGVyLmV4aXN0cyhmaWxlKCdkYXRhLmpzb24nKSkpID8gYWRhcHRlci5yZWFkKGZpbGUoJ2RhdGEuanNvbicpKSA6IG51bGwpLFxuICAgICAga2VlcDogKHJhdykgPT4gYWRhcHRlci53cml0ZShmaWxlKCdkYXRhLmRhbWFnZWQuanNvbicpLCByYXcpLFxuICAgIH0pO1xuICAgIC8vIEV2ZXJ5IGVkaXRvciBsb2FkcyB0aGlzLCBub3RlcyB0b286IGl0IGFjdHMgb25seSBpbnNpZGUgYSBtZXNzYWdlIGJveCAoYC5oZWwtY29tcG9zZXJgKS5cbiAgICB0aGlzLnJlZ2lzdGVyRWRpdG9yRXh0ZW5zaW9uKHNhdmVkQm94KHtcbiAgICAgIG9uOiAoKSA9PiBvbixcbiAgICAgIG1lc3NhZ2VzOiAoKSA9PiB0aGlzLnN0b3JlLm1lc3NhZ2VzLFxuICAgICAgcmVsb2FkOiAoKSA9PiB0aGlzLnN0b3JlLmxvYWQoKSxcbiAgICAgIGNyZWF0ZTogKCkgPT4gdGhpcy5jcmVhdGUoKSxcbiAgICAgIGZvY3VzZWQ6IChib3gpID0+ICh0aGlzLmJveCA9IGJveCksXG4gICAgICB0b29sdGlwOiAoZWwsIHRleHQpID0+IHNldFRvb2x0aXAoZWwsIHRleHQsIHsgcGxhY2VtZW50OiAndG9wJyB9KSxcbiAgICB9KSk7XG4gICAgdGhpcy5hZGRTZXR0aW5nVGFiKG5ldyBTYXZlZE1lc3NhZ2VzU2V0dGluZ1RhYih0aGlzLmFwcCwgdGhpcywgdGhpcykpO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7XG4gICAgICBpZDogJ3NhdmUnLFxuICAgICAgbmFtZTogJ1NhdmUgdGhpcyBtZXNzYWdlJyxcbiAgICAgIGljb246ICdtZXNzYWdlLXNxdWFyZS1wbHVzJyxcbiAgICAgIGNoZWNrQ2FsbGJhY2s6IChjaGVja2luZykgPT4ge1xuICAgICAgICBjb25zdCB0ZXh0ID0gdGhpcy5ib3g/LnNob3duKCkgPyB0aGlzLmJveC50ZXh0KCkgOiAnJztcbiAgICAgICAgaWYgKCF0ZXh0LnRyaW0oKSkgcmV0dXJuIGZhbHNlO1xuICAgICAgICBpZiAoIWNoZWNraW5nKSB2b2lkIHRoaXMuY3JlYXRlKHRleHQpO1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgYXdhaXQgdGhpcy5zdG9yZS5sb2FkKCk7XG4gIH1cblxuICBtZXNzYWdlcygpOiByZWFkb25seSBNZXNzYWdlW10ge1xuICAgIHJldHVybiB0aGlzLnN0b3JlLm1lc3NhZ2VzO1xuICB9XG5cbiAgcmVsb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHJldHVybiB0aGlzLnN0b3JlLmxvYWQoKTtcbiAgfVxuXG4gIGFzeW5jIGNyZWF0ZSh0ZXh0ID0gJycpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgICBjb25zdCBkcmFmdCA9IGF3YWl0IGFza01lc3NhZ2UodGhpcy5hcHAsIHsgdGl0bGU6ICdOZXcgc2F2ZWQgbWVzc2FnZScsIHRleHQgfSk7XG4gICAgaWYgKCFkcmFmdCkgcmV0dXJuIGZhbHNlO1xuICAgIGF3YWl0IHRoaXMuc3RvcmUuY2hhbmdlKChhbGwpID0+IGFkZChhbGwsIGRyYWZ0KSk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICBhc3luYyBlZGl0KG1lc3NhZ2U6IE1lc3NhZ2UpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBkcmFmdCA9IGF3YWl0IGFza01lc3NhZ2UodGhpcy5hcHAsIHsgdGl0bGU6ICdFZGl0IHNhdmVkIG1lc3NhZ2UnLCAuLi5tZXNzYWdlIH0pO1xuICAgIGlmIChkcmFmdCkgYXdhaXQgdGhpcy5zdG9yZS5jaGFuZ2UoKGFsbCkgPT4gZWRpdChhbGwsIG1lc3NhZ2UuaWQsIGRyYWZ0KSk7XG4gIH1cblxuICBtb3ZlKG1lc3NhZ2U6IE1lc3NhZ2UsIGJ5OiBudW1iZXIpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICByZXR1cm4gdGhpcy5zdG9yZS5jaGFuZ2UoKGFsbCkgPT4gbW92ZShhbGwsIG1lc3NhZ2UuaWQsIGJ5KSk7XG4gIH1cblxuICBhc3luYyByZW1vdmUobWVzc2FnZTogTWVzc2FnZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHN1cmUgPSBhd2FpdCB1aS5jb25maXJtKHRoaXMuYXBwLCB7IHRpdGxlOiAnRGVsZXRlIHNhdmVkIG1lc3NhZ2UnLCBtZXNzYWdlOiBgRGVsZXRlIFx1MjAxQyR7bWVzc2FnZS5uYW1lfVx1MjAxRD9gLCBhY3Rpb246ICdEZWxldGUnLCBkYW5nZXI6IHRydWUgfSk7XG4gICAgaWYgKHN1cmUpIGF3YWl0IHRoaXMuc3RvcmUuY2hhbmdlKChhbGwpID0+IHJlbW92ZShhbGwsIG1lc3NhZ2UuaWQpKTtcbiAgfVxufVxuIiwgIi8vIFRpZXMgdGhlIGxpc3QgdG8gYSBtZXNzYWdlIGJveDogd2hlbiBpdCBvcGVucywgd2hhdCB0aGUga2V5cyBkbyB3aGlsZSBpdCBpcyBvcGVuLCBhbmQgd2hhdCBhIHBpY2sgcHV0cyBpbiB0aGUgYm94LlxuaW1wb3J0IHR5cGUgeyBFeHRlbnNpb24gfSBmcm9tICdAY29kZW1pcnJvci9zdGF0ZSc7XG5pbXBvcnQgeyBFZGl0b3JWaWV3LCBWaWV3UGx1Z2luLCB0eXBlIFZpZXdVcGRhdGUgfSBmcm9tICdAY29kZW1pcnJvci92aWV3JztcbmltcG9ydCB7IGhvdmVyVGV4dCwgb25lTGluZSB9IGZyb20gJy4uLy4uL2VhcmxpZXItbWVzc2FnZXMvc3JjL21lc3NhZ2VzJztcbmltcG9ydCB7IEJveExpc3QgfSBmcm9tICcuLi8uLi9maWxlLW1lbnRpb25zL3NyYy9saXN0JztcbmltcG9ydCB7IG1hdGNoLCBxdWVyeU9mIH0gZnJvbSAnLi9tYXRjaCc7XG5pbXBvcnQgdHlwZSB7IE1lc3NhZ2UgfSBmcm9tICcuL21lc3NhZ2VzJztcblxuZXhwb3J0IGNvbnN0IE5FV19ST1cgPSAnTmV3IHNhdmVkIG1lc3NhZ2VcdTIwMjYnO1xuLyoqIEEgcm93IGlzIG9uZSBsaW5lOiBubyBuZWVkIHRvIGRyYXcgbW9yZSBvZiBhIGxvbmcgbWVzc2FnZSB0aGFuIGZpdHMuICovXG5jb25zdCBEUkFXTiA9IDMwMDtcblxuLyoqIEEgcm93IG9mIHRoZSBsaXN0OiBhIHNhdmVkIG1lc3NhZ2UsIG9yIG51bGwgZm9yIHRoZSByb3cgdGhhdCBtYWtlcyBvbmUuICovXG50eXBlIFJvdyA9IE1lc3NhZ2UgfCBudWxsO1xuXG4vKiogQSBtZXNzYWdlIGJveCwgYXMgdGhlIGNvbW1hbmQgcmVhY2hlcyBpdC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgTWVzc2FnZUJveCB7XG4gIHRleHQoKTogc3RyaW5nO1xuICAvKiogU3RpbGwgZHJhd24sIGFuZCBvbiBzY3JlZW4uICovXG4gIHNob3duKCk6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU291cmNlIHtcbiAgLyoqIEZhbHNlIG9uY2UgdGhlIHBsdWdpbiBpcyBvZmY6IGEgYm94IGRyYXduIGJlZm9yZSBrZWVwcyB0aGUgZXh0ZW5zaW9uLiAqL1xuICBvbigpOiBib29sZWFuO1xuICBtZXNzYWdlcygpOiByZWFkb25seSBNZXNzYWdlW107XG4gIC8qKiBSZWFkcyB0aGUgbWVzc2FnZXMgYWdhaW4uICovXG4gIHJlbG9hZCgpOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogQXNrcyBmb3IgYSBuZXcgbWVzc2FnZTsgcmVzb2x2ZXMgdHJ1ZSBvbmNlIGl0IGlzIHNhdmVkLiAqL1xuICBjcmVhdGUoKTogUHJvbWlzZTxib29sZWFuPjtcbiAgLyoqIFRoaXMgYm94IGhhcyB0aGUgY3Vyc29yIG5vdy4gKi9cbiAgZm9jdXNlZChib3g6IE1lc3NhZ2VCb3gpOiB2b2lkO1xuICAvKiogU2hvd3MgbW9yZSBvZiBhIG1lc3NhZ2Ugd2hlbiB0aGUgcG9pbnRlciBpcyBvbiBpdHMgcm93LiAqL1xuICB0b29sdGlwPyhlbDogSFRNTEVsZW1lbnQsIHRleHQ6IHN0cmluZyk6IHZvaWQ7XG59XG5cbmNsYXNzIFNhdmVkIGltcGxlbWVudHMgTWVzc2FnZUJveCB7XG4gIHByaXZhdGUgbGlzdDogQm94TGlzdDxSb3c+IHwgbnVsbCA9IG51bGw7XG4gIC8qKiBgO2Agd2FzIHR5cGVkIGludG8gdGhlIGVtcHR5IGJveCwgYW5kIHRoZSB0ZXh0IGlzIHN0aWxsIG9uZSB0eXBlZCBsaW5lIHRoYXQgc3RhcnRzIHdpdGggaXQuICovXG4gIHByaXZhdGUgYXNrZWQgPSBmYWxzZTtcbiAgLyoqIFRoZSBsaXN0IHdhcyBjbG9zZWQgd2l0aCBFc2M6IGl0IHN0YXlzIGNsb3NlZCB1bnRpbCB0aGUgYDtgIGlzIGdvbmUuICovXG4gIHByaXZhdGUgbGVmdCA9IGZhbHNlO1xuICBwcml2YXRlIHF1ZXVlZCA9IGZhbHNlO1xuICAvKiogRW50ZXIgcGlja2VkIGEgcm93IGFuZCBpcyBzdGlsbCBoZWxkIGRvd24uICovXG4gIHByaXZhdGUgaGVsZCA9IGZhbHNlO1xuICBwcml2YXRlIGdvbmUgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3Rvcihwcml2YXRlIHJlYWRvbmx5IGNtOiBFZGl0b3JWaWV3LCBwcml2YXRlIHJlYWRvbmx5IHNvdXJjZTogU291cmNlKSB7XG4gICAgLy8gT24gdGhlIHdheSBkb3duIHRvIHRoZSB0ZXh0OiB0aGUgYm94IHNlbmRzIG9uIEVudGVyLCBhbmQgRXNjIHN0b3BzIHRoZSB0dXJuLCBmcm9tIGxpc3RlbmVycyBvbiB0aGUgdGV4dCBhbmQgYWJvdmUuXG4gICAgY20uZG9tLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLmtleSwgdHJ1ZSk7XG4gICAgY20uY29udGVudERPTS5hZGRFdmVudExpc3RlbmVyKCdibHVyJywgdGhpcy5jbG9zZSk7XG4gICAgY20uY29udGVudERPTS5hZGRFdmVudExpc3RlbmVyKCdmb2N1cycsIHRoaXMuZm9jdXMpO1xuICAgIGlmIChjbS5jb250ZW50RE9NLm93bmVyRG9jdW1lbnQuYWN0aXZlRWxlbWVudCA9PT0gY20uY29udGVudERPTSkgdGhpcy5mb2N1cygpO1xuICB9XG5cbiAgdGV4dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiB0aGlzLmNtLnN0YXRlLmRvYy50b1N0cmluZygpO1xuICB9XG5cbiAgc2hvd24oKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuICF0aGlzLmdvbmUgJiYgdGhpcy5jbS5kb20uaXNDb25uZWN0ZWQgJiYgdGhpcy5jbS5kb20uZ2V0Q2xpZW50UmVjdHMoKS5sZW5ndGggPiAwO1xuICB9XG5cbiAgdXBkYXRlKHU6IFZpZXdVcGRhdGUpOiB2b2lkIHtcbiAgICBpZiAodS5kb2NDaGFuZ2VkKSB0aGlzLmNoYW5nZWQodSk7XG4gICAgaWYgKCEodS5kb2NDaGFuZ2VkID8gdGhpcy5hc2tlZCB8fCB0aGlzLmxpc3Q/Lm9wZW4gOiB0aGlzLmxpc3Q/Lm9wZW4gJiYgdS5nZW9tZXRyeUNoYW5nZWQpKSByZXR1cm47XG4gICAgdGhpcy5sYXRlcigpO1xuICB9XG5cbiAgZGVzdHJveSgpOiB2b2lkIHtcbiAgICB0aGlzLmdvbmUgPSB0cnVlO1xuICAgIHRoaXMuY20uZG9tLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLmtleSwgdHJ1ZSk7XG4gICAgdGhpcy5jbS5jb250ZW50RE9NLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2JsdXInLCB0aGlzLmNsb3NlKTtcbiAgICB0aGlzLmNtLmNvbnRlbnRET00ucmVtb3ZlRXZlbnRMaXN0ZW5lcignZm9jdXMnLCB0aGlzLmZvY3VzKTtcbiAgICB0aGlzLmxpc3Q/LmRlc3Ryb3koKTtcbiAgfVxuXG4gIHByaXZhdGUgY29tcG9zZXIoKTogSFRNTEVsZW1lbnQgfCBudWxsIHtcbiAgICByZXR1cm4gdGhpcy5zb3VyY2Uub24oKSA/IHRoaXMuY20uZG9tLmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCcuaGVsLWNvbXBvc2VyJykgOiBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSBjaGFuZ2VkKHU6IFZpZXdVcGRhdGUpOiB2b2lkIHtcbiAgICBjb25zdCB0eXBlZCA9IHUudHJhbnNhY3Rpb25zLnNvbWUoKHQpID0+IHQuaXNVc2VyRXZlbnQoJ2lucHV0LnR5cGUnKSk7XG4gICAgY29uc3QgZGVsZXRlZCA9IHUudHJhbnNhY3Rpb25zLnNvbWUoKHQpID0+IHQuaXNVc2VyRXZlbnQoJ2RlbGV0ZScpKTtcbiAgICAvLyBPbmx5IHR5cGluZyBhc2tzOiBhIHBhc3RlLCBhIHJlc3RvcmVkIGRyYWZ0IG9yIGEgcGljayBkb2VzIG5vdC5cbiAgICBpZiAocXVlcnlPZih1LnN0YXRlLmRvYy50b1N0cmluZygpKSA9PT0gbnVsbCB8fCAhKHR5cGVkIHx8IGRlbGV0ZWQpKSB0aGlzLmFza2VkID0gdGhpcy5sZWZ0ID0gZmFsc2U7XG4gICAgZWxzZSBpZiAoIXRoaXMuYXNrZWQgJiYgdHlwZWQgJiYgIXUuc3RhcnRTdGF0ZS5kb2MubGVuZ3RoICYmIHRoaXMuY29tcG9zZXIoKSkge1xuICAgICAgdGhpcy5hc2tlZCA9IHRydWU7XG4gICAgICB2b2lkIHRoaXMuc291cmNlLnJlbG9hZCgpLnRoZW4oKCkgPT4gdGhpcy5hc2tlZCAmJiAhdGhpcy5nb25lICYmIHRoaXMucmVmcmVzaCgpLCAoKSA9PiB7fSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBsYXRlcigpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5xdWV1ZWQpIHJldHVybjtcbiAgICB0aGlzLnF1ZXVlZCA9IHRydWU7XG4gICAgLy8gT25jZSB0aGUgYm94IGhhcyBzZWVuIHRoZSBjaGFuZ2UgdG9vOiBpdHMgXCIvXCIgbGlzdCByZXNldHMgd2hhdCB0aGUgdGV4dCBzYXlzIGFib3V0IGFuIG9wZW4gbGlzdC5cbiAgICBxdWV1ZU1pY3JvdGFzaygoKSA9PiB7XG4gICAgICB0aGlzLnF1ZXVlZCA9IGZhbHNlO1xuICAgICAgaWYgKCF0aGlzLmdvbmUpIHRoaXMucmVmcmVzaCgpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZWZyZXNoKCk6IHZvaWQge1xuICAgIGNvbnN0IGNvbXBvc2VyID0gdGhpcy5jb21wb3NlcigpO1xuICAgIGNvbnN0IHF1ZXJ5ID0gdGhpcy5hc2tlZCAmJiAhdGhpcy5sZWZ0ICYmIHRoaXMuY20uc3RhdGUuZmFjZXQoRWRpdG9yVmlldy5lZGl0YWJsZSkgPyBxdWVyeU9mKHRoaXMudGV4dCgpKSA6IG51bGw7XG4gICAgaWYgKCFjb21wb3NlciB8fCBxdWVyeSA9PT0gbnVsbCkgcmV0dXJuIHRoaXMuY2xvc2UoKTtcbiAgICBjb25zdCBmb3VuZCA9IG1hdGNoKHRoaXMuc291cmNlLm1lc3NhZ2VzKCksIHF1ZXJ5KTtcbiAgICBjb25zdCByb3dzOiBSb3dbXSA9IHF1ZXJ5ID8gZm91bmQgOiBbLi4uZm91bmQsIG51bGxdO1xuICAgIGlmICghcm93cy5sZW5ndGgpIHJldHVybiB0aGlzLmNsb3NlKCk7XG4gICAgdGhpcy5saXN0ID8/PSBuZXcgQm94TGlzdDxSb3c+KGNvbXBvc2VyLCB0aGlzLmNtLmNvbnRlbnRET00sIHtcbiAgICAgIGNsczogJ3NhdmVkLW1lc3NhZ2VzLWxpc3QnLCBsYWJlbDogJ1NhdmVkIG1lc3NhZ2VzJywgcGljazogKG0pID0+IHRoaXMucGljayhtKSwgdG9vbHRpcDogdGhpcy5zb3VyY2UudG9vbHRpcCxcbiAgICAgIHJvdzogKG0pID0+IChtID8geyBuYW1lOiBtLm5hbWUsIGRlc2M6IG9uZUxpbmUobS50ZXh0LnNsaWNlKDAsIERSQVdOKSksIHRpdGxlOiBob3ZlclRleHQobS50ZXh0KSB9IDogeyBuYW1lOiBORVdfUk9XLCBkZXNjOiAnJywgdGl0bGU6ICdTYXZlIGEgbmV3IG1lc3NhZ2UnIH0pLFxuICAgIH0pO1xuICAgIC8vIEEgcmVkcmF3IHdpdGggdGhlIHNhbWUgcm93cyBrZWVwcyB0aGUgbWFya2VkIG9uZS5cbiAgICBjb25zdCBtYXJrZWQgPSB0aGlzLmxpc3Qub3BlbiA/IHRoaXMubGlzdC5jdXJyZW50IDogdW5kZWZpbmVkO1xuICAgIHRoaXMubGlzdC5zaG93KHJvd3MpO1xuICAgIGNvbnN0IGF0ID0gbWFya2VkID09PSB1bmRlZmluZWQgPyAwIDogcm93cy5maW5kSW5kZXgoKHIpID0+IHI/LmlkID09PSBtYXJrZWQ/LmlkKTtcbiAgICBpZiAoYXQgPiAwKSB0aGlzLmxpc3QubW92ZShhdCk7XG4gIH1cblxuICBwcml2YXRlIHJlYWRvbmx5IGZvY3VzID0gKCk6IHZvaWQgPT4gdGhpcy5zb3VyY2UuZm9jdXNlZCh0aGlzKTtcblxuICBwcml2YXRlIHJlYWRvbmx5IGNsb3NlID0gKCk6IHZvaWQgPT4gdGhpcy5saXN0Py5jbG9zZSgpO1xuXG4gIC8qKiBQdXRzIHRoZSBtZXNzYWdlIGluIHBsYWNlIG9mIHRoZSB3aG9sZSBib3guIEl0IGlzIG5ldmVyIHNlbnQgZnJvbSBoZXJlLiAqL1xuICBwcml2YXRlIHBpY2sobTogUm93KTogdm9pZCB7XG4gICAgdGhpcy5jbG9zZSgpO1xuICAgIGlmICghbSkgcmV0dXJuIHZvaWQgdGhpcy5jcmVhdGUoKTtcbiAgICBjb25zdCBpbnNlcnQgPSB0aGlzLmNtLnN0YXRlLnRvVGV4dChtLnRleHQpO1xuICAgIHRoaXMuY20uZGlzcGF0Y2goeyBjaGFuZ2VzOiB7IGZyb206IDAsIHRvOiB0aGlzLmNtLnN0YXRlLmRvYy5sZW5ndGgsIGluc2VydCB9LCBzZWxlY3Rpb246IHsgYW5jaG9yOiBpbnNlcnQubGVuZ3RoIH0sIHNjcm9sbEludG9WaWV3OiB0cnVlLCB1c2VyRXZlbnQ6ICdpbnB1dC5jb21wbGV0ZScgfSk7XG4gIH1cblxuICAvKiogT25jZSBpdCBpcyBzYXZlZCwgdGhlIGA7YCB0aGF0IG9ubHkgb3BlbmVkIHRoZSBsaXN0IGlzIHRha2VuIGJhY2suIENhbmNlbCBsZWF2ZXMgdGhlIGJveCBhcyBpdCB3YXMuICovXG4gIHByaXZhdGUgYXN5bmMgY3JlYXRlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHdhcyA9IHRoaXMudGV4dCgpO1xuICAgIGlmICghKGF3YWl0IHRoaXMuc291cmNlLmNyZWF0ZSgpKSB8fCB0aGlzLmdvbmUgfHwgdGhpcy50ZXh0KCkgIT09IHdhcykgcmV0dXJuO1xuICAgIHRoaXMuY20uZGlzcGF0Y2goeyBjaGFuZ2VzOiB7IGZyb206IDAsIHRvOiB3YXMubGVuZ3RoIH0sIHVzZXJFdmVudDogJ2RlbGV0ZS5zZWxlY3Rpb24nIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZWFkb25seSBrZXkgPSAoZTogS2V5Ym9hcmRFdmVudCk6IHZvaWQgPT4ge1xuICAgIC8vIEFuIGlucHV0IG1ldGhvZCdzIG93biBrZXlzLiAyMjkgaXMgd2hhdCBpdCByZXBvcnRzIHdoZXJlIGlzQ29tcG9zaW5nIGlzIGxhdGUuXG4gICAgaWYgKGUuaXNDb21wb3NpbmcgfHwgdGhpcy5jbS5jb21wb3NpbmcgfHwgZS5rZXlDb2RlID09PSAyMjkpIHJldHVybjtcbiAgICBpZiAoIWUucmVwZWF0KSB0aGlzLmhlbGQgPSBmYWxzZTtcbiAgICAvLyBTaGlmdCB3aXRoIEVudGVyIGFsb25lIGlzIGEgbmV3IGxpbmUuIFdpdGggYW5vdGhlciBrZXkgc29tZSBvZiB0aGVzZSBzZW5kLCBzbyB0aGUgbGlzdCB0YWtlcyB0aG9zZS5cbiAgICBjb25zdCBlbnRlciA9IGUua2V5ID09PSAnRW50ZXInICYmICEoZS5zaGlmdEtleSAmJiAhZS5tZXRhS2V5ICYmICFlLmN0cmxLZXkpO1xuICAgIGlmICh0aGlzLmxpc3Q/Lm9wZW4pIHtcbiAgICAgIGNvbnN0IGN1cnJlbnQgPSB0aGlzLmxpc3QuY3VycmVudDtcbiAgICAgIGlmIChlLmtleSA9PT0gJ0Fycm93RG93bicpIHRoaXMubGlzdC5tb3ZlKDEpO1xuICAgICAgZWxzZSBpZiAoZS5rZXkgPT09ICdBcnJvd1VwJykgdGhpcy5saXN0Lm1vdmUoLTEpO1xuICAgICAgZWxzZSBpZiAoY3VycmVudCAhPT0gdW5kZWZpbmVkICYmIChlbnRlciB8fCAoZS5rZXkgPT09ICdUYWInICYmICFlLnNoaWZ0S2V5KSkpIHtcbiAgICAgICAgdGhpcy5oZWxkID0gZW50ZXI7XG4gICAgICAgIHRoaXMucGljayhjdXJyZW50KTtcbiAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdFc2NhcGUnKSB7XG4gICAgICAgIHRoaXMubGVmdCA9IHRydWU7XG4gICAgICAgIHRoaXMuY2xvc2UoKTtcbiAgICAgIH0gZWxzZSByZXR1cm47XG4gICAgfSBlbHNlIGlmICghKGUua2V5ID09PSAnRW50ZXInICYmIHRoaXMuaGVsZCkpIHJldHVybjtcbiAgICAvLyBFbnRlciBoZWxkIGEgbGl0dGxlIGxvbmcgcmVwZWF0cywgYW5kIHdvdWxkIHNlbmQgd2hhdCBpdCBoYXMganVzdCBwaWNrZWQuXG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGUuc3RvcEltbWVkaWF0ZVByb3BhZ2F0aW9uKCk7XG4gIH07XG59XG5cbmV4cG9ydCBjb25zdCBzYXZlZEJveCA9IChzb3VyY2U6IFNvdXJjZSk6IEV4dGVuc2lvbiA9PiBWaWV3UGx1Z2luLmRlZmluZSgoY20pID0+IG5ldyBTYXZlZChjbSwgc291cmNlKSk7XG4iLCAiLy8gV2hpY2ggb2YgdGhlIG1lc3NhZ2VzIHlvdSBzZW50IHRoZSBsaXN0IHNob3dzLCBhbmQgd2hhdCBhIHJvdyBzYXlzLiBQdXJlLlxuXG5leHBvcnQgaW50ZXJmYWNlIFNlbnQge1xuICAvKiogV2hlbiwgYXMgYW4gSVNPIGRhdGUuICovXG4gIGF0OiBzdHJpbmc7XG4gIHRleHQ6IHN0cmluZztcbn1cblxuZXhwb3J0IGNvbnN0IE1PU1QgPSAyMDtcblxuLyoqIGAvcmV2aWV3IHRoZSBicmFuY2hgLCBhbmQgbm90IGEgcGF0aCBzdWNoIGFzIGAvVXNlcnMvbWUvbm90ZXMubWRgLiAqL1xuY29uc3QgQ09NTUFORCA9IC9eXFwvW1xcdzotXSsoPzpcXHN8JCkvO1xuLyoqIEEgcGljdHVyZSdzIHBsYWNlIGluIGEgbWVzc2FnZTogaW4gdGhlIGJveCwgYW5kIGluIHdoYXQgQ2xhdWRlIENvZGUga2VlcHMuIFRoZSBwaWN0dXJlIGl0c2VsZiBkb2VzIG5vdCBjb21lIGJhY2suICovXG5jb25zdCBQSUNUVVJFID0gLyFcXFtbXlxcXV0qXFxdXFwoZmlsZTpcXC9cXC9bXilcXHNdK1xcKXxcXFtJbWFnZSAjXFxkK1xcXS9nO1xuXG4vKiogVGhlIHRleHQgb2YgYSBtZXNzYWdlLCB3aXRob3V0IGl0cyBwaWN0dXJlczsgZW1wdHkgd2hlbiBub3RoaW5nIG9mIGl0IGNhbiBiZSBzZW50IGFnYWluLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHRleHRPZihtZXNzYWdlOiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCB0ZXh0ID0gbWVzc2FnZS5yZXBsYWNlKFBJQ1RVUkUsICcnKS50cmltKCk7XG4gIHJldHVybiBDT01NQU5ELnRlc3QodGV4dCkgPyAnJyA6IHRleHQ7XG59XG5cbi8qKiBPbmUgbGluZSBvZiBpdC4gKi9cbmV4cG9ydCBjb25zdCBvbmVMaW5lID0gKHRleHQ6IHN0cmluZyk6IHN0cmluZyA9PiB0ZXh0LnJlcGxhY2UoL1xccysvZywgJyAnKS50cmltKCk7XG5cbi8qKiBXaGF0IHRoZSBwb2ludGVyIHNob3dzIG9mIGl0OiBhbGwgb2YgaXQsIHVubGVzcyB0aGF0IHdvdWxkIGNvdmVyIHRoZSB3aW5kb3cuICovXG5leHBvcnQgZnVuY3Rpb24gaG92ZXJUZXh0KHRleHQ6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGxpbmVzID0gdGV4dC5zcGxpdCgnXFxuJykuZmlsdGVyKChsaW5lKSA9PiBsaW5lLnRyaW0oKSk7XG4gIGNvbnN0IHNob3J0ID0gbGluZXMuc2xpY2UoMCwgMTApLmpvaW4oJ1xcbicpLnNsaWNlKDAsIDUwMCkudHJpbUVuZCgpO1xuICByZXR1cm4gc2hvcnQubGVuZ3RoIDwgbGluZXMuam9pbignXFxuJykudHJpbUVuZCgpLmxlbmd0aCA/IGAke3Nob3J0fVx1MjAyNmAgOiBzaG9ydDtcbn1cblxuLyoqIFRoZSBsYXN0IG1lc3NhZ2VzLCBvbGRlc3QgZmlyc3QsIGVhY2ggdGV4dCBvbmNlIGF0IHRoZSBsYXN0IHRpbWUgaXQgd2FzIHNlbnQuICovXG5leHBvcnQgZnVuY3Rpb24gZWFybGllcihtZXNzYWdlczogcmVhZG9ubHkgU2VudFtdKTogU2VudFtdIHtcbiAgY29uc3QgbGFzdCA9IG5ldyBNYXA8c3RyaW5nLCBTZW50PigpO1xuICBmb3IgKGNvbnN0IHsgYXQsIHRleHQgfSBvZiBtZXNzYWdlcykge1xuICAgIGNvbnN0IHNlbnQgPSB7IGF0LCB0ZXh0OiB0ZXh0T2YodGV4dCkgfTtcbiAgICAvLyBDbGF1ZGUgQ29kZSBjYW4ga2VlcCBhIG1lc3NhZ2Ugd2l0aCBvdGhlciBzcGFjZXMgdGhhbiB5b3UgdHlwZWQuXG4gICAgY29uc3Qga2V5ID0gb25lTGluZShzZW50LnRleHQpO1xuICAgIGlmIChrZXkgJiYgIShsYXN0LmdldChrZXkpPy5hdCEgPiBhdCkpIGxhc3Quc2V0KGtleSwgc2VudCk7XG4gIH1cbiAgcmV0dXJuIFsuLi5sYXN0LnZhbHVlcygpXS5zb3J0KChhLCBiKSA9PiAoYS5hdCA8IGIuYXQgPyAtMSA6IGEuYXQgPiBiLmF0ID8gMSA6IDApKS5zbGljZSgtTU9TVCk7XG59XG5cbi8qKiBcIjExOjE1XCIgdG9kYXksIFwiWWVzdGVyZGF5XCIsIGVsc2UgXCIxMiBEZWNcIiwgaW4gdGhlIHVzZXIncyBvd24gd2F5IG9mIHdyaXRpbmcgdGhlbTsgdGhlIHllYXIgb25seSB3aGVuIGl0IGlzIGFub3RoZXIgb25lLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHdoZW4oYXQ6IHN0cmluZywgbm93ID0gbmV3IERhdGUoKSwgbG9jYWxlPzogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3QgZGF0ZSA9IG5ldyBEYXRlKGF0KTtcbiAgaWYgKE51bWJlci5pc05hTihkYXRlLmdldFRpbWUoKSkpIHJldHVybiAnJztcbiAgaWYgKGRhdGUudG9EYXRlU3RyaW5nKCkgPT09IG5vdy50b0RhdGVTdHJpbmcoKSkgcmV0dXJuIGRhdGUudG9Mb2NhbGVUaW1lU3RyaW5nKGxvY2FsZSwgeyBob3VyOiAnbnVtZXJpYycsIG1pbnV0ZTogJzItZGlnaXQnIH0pO1xuICBpZiAoZGF0ZS50b0RhdGVTdHJpbmcoKSA9PT0gbmV3IERhdGUobm93LmdldEZ1bGxZZWFyKCksIG5vdy5nZXRNb250aCgpLCBub3cuZ2V0RGF0ZSgpIC0gMSkudG9EYXRlU3RyaW5nKCkpIHJldHVybiAnWWVzdGVyZGF5JztcbiAgY29uc3QgeWVhciA9IGRhdGUuZ2V0RnVsbFllYXIoKSA9PT0gbm93LmdldEZ1bGxZZWFyKCkgPyB1bmRlZmluZWQgOiAnbnVtZXJpYyc7XG4gIHJldHVybiBkYXRlLnRvTG9jYWxlRGF0ZVN0cmluZyhsb2NhbGUsIHsgZGF5OiAnbnVtZXJpYycsIG1vbnRoOiAnc2hvcnQnLCB5ZWFyIH0pO1xufVxuIiwgIi8vIEEgbGlzdCBhdCBhIG1lc3NhZ2UgYm94OiB0aGUgYm94J3Mgb3duIFwiL1wiIGxpc3QgKGBzbGFzaE1lbnVgIGluIHBhY2thZ2VzL3VpL3NyYy9jb21wb3Nlci50cyksIHdpdGggb3RoZXIgdGhpbmdzIGluIGl0LlxuLy8gVGhlIEVhcmxpZXIgbWVzc2FnZXMgcGx1Z2luIGRyYXdzIGl0cyBsaXN0IHdpdGggaXQgdG9vLlxuXG4vKiogQXMgdGhlIFwiL1wiIGxpc3Q6IGl0cyBncmVhdGVzdCBoZWlnaHQsIHRoZSBsZWFzdCBpdCB0YWtlcywgYW5kIHRoZSBnYXAgdG8gdGhlIGJveCBhbmQgdG8gdGhlIHdpbmRvdydzIGVkZ2UuICovXG5jb25zdCBIRUlHSFQgPSAyNDA7XG5jb25zdCBMRUFTVCA9IDgwO1xuY29uc3QgR0FQID0gNDtcbmNvbnN0IEVER0UgPSAxMjtcblxubGV0IGNvdW50ID0gMDtcblxuZXhwb3J0IGludGVyZmFjZSBMaXN0T3B0aW9uczxUPiB7XG4gIC8qKiBUaGUgY2xhc3Mgb2YgdGhlIGxpc3QsIGFuZCB0aGUgc3RhcnQgb2YgaXRzIGlkcy4gKi9cbiAgY2xzOiBzdHJpbmc7XG4gIC8qKiBXaGF0IGl0IGlzIGEgbGlzdCBvZiwgZm9yIGEgc2NyZWVuIHJlYWRlci4gKi9cbiAgbGFiZWw6IHN0cmluZztcbiAgcm93KGVudHJ5OiBUKTogeyBuYW1lOiBzdHJpbmc7IGRlc2M6IHN0cmluZzsgdGl0bGU6IHN0cmluZyB9O1xuICBwaWNrKGVudHJ5OiBUKTogdm9pZDtcbiAgLyoqIFNob3dzIGEgcm93J3MgYHRpdGxlYCBvbiBob3ZlciwgaW4gcGxhY2Ugb2YgdGhlIHN5c3RlbSdzIG93biB0b29sdGlwLiAqL1xuICB0b29sdGlwPyhlbDogSFRNTEVsZW1lbnQsIHRleHQ6IHN0cmluZyk6IHZvaWQ7XG4gIC8qKiBUaGUgbGFzdCByb3cgaXMgdGhlIGZpcnN0IG9uZSB0byBwaWNrOiBpdCBpcyBtYXJrZWQsIHRoZSBhcnJvd3Mgc3RvcCBhdCBib3RoIGVuZHMsIGFuZCB0aGUgbGlzdCBnb2VzIG92ZXIgdGhlIHdob2xlIGJveCwgYnV0dG9ucyBpbmNsdWRlZCwgd2hlcmUgaXQgZml0cy4gKi9cbiAgZnJvbUVuZD86IGJvb2xlYW47XG59XG5cbmV4cG9ydCBjbGFzcyBCb3hMaXN0PFQ+IHtcbiAgcHJpdmF0ZSByZWFkb25seSBlbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc2hvd246IFRbXSA9IFtdO1xuICBwcml2YXRlIGFjdGl2ZSA9IDA7XG4gIC8qKiBXaGF0IHRoZSBcIi9cIiBsaXN0IGhhZCBwdXQgb24gdGhlIGlucHV0LiAqL1xuICBwcml2YXRlIGNvbnRyb2xzOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblxuICAvKiogYGlucHV0YCBrZWVwcyB0aGUgZm9jdXM6IGl0IHNheXMgZm9yIGEgc2NyZWVuIHJlYWRlciB3aGljaCByb3cgaXMgbWFya2VkLiAqL1xuICBjb25zdHJ1Y3Rvcihjb21wb3NlcjogSFRNTEVsZW1lbnQsIHByaXZhdGUgcmVhZG9ubHkgaW5wdXQ6IEhUTUxFbGVtZW50LCBwcml2YXRlIHJlYWRvbmx5IG86IExpc3RPcHRpb25zPFQ+KSB7XG4gICAgdGhpcy5lbCA9IGNvbXBvc2VyLm93bmVyRG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgdGhpcy5lbC5jbGFzc05hbWUgPSBgaGVsLWNvbXBvc2VyLW1lbnUgJHtvLmNsc31gO1xuICAgIHRoaXMuZWwuaWQgPSBgJHtvLmNsc30tJHsrK2NvdW50fWA7XG4gICAgdGhpcy5lbC5zZXRBdHRyaWJ1dGUoJ3JvbGUnLCAnbGlzdGJveCcpO1xuICAgIHRoaXMuZWwuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgby5sYWJlbCk7XG4gICAgdGhpcy5lbC5oaWRkZW4gPSB0cnVlO1xuICAgIGNvbXBvc2VyLmFwcGVuZCh0aGlzLmVsKTtcbiAgfVxuXG4gIGdldCBvcGVuKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiAhdGhpcy5lbC5oaWRkZW47XG4gIH1cblxuICBnZXQgY3VycmVudCgpOiBUIHwgdW5kZWZpbmVkIHtcbiAgICByZXR1cm4gdGhpcy5zaG93blt0aGlzLmFjdGl2ZV07XG4gIH1cblxuICBzaG93KHJvd3M6IFRbXSk6IHZvaWQge1xuICAgIGlmICghcm93cy5sZW5ndGgpIHJldHVybiB0aGlzLmNsb3NlKCk7XG4gICAgaWYgKCF0aGlzLm9wZW4pIHtcbiAgICAgIHRoaXMuY29udHJvbHMgPSB0aGlzLmlucHV0LmdldEF0dHJpYnV0ZSgnYXJpYS1jb250cm9scycpO1xuICAgICAgdGhpcy5pbnB1dC5zZXRBdHRyaWJ1dGUoJ2FyaWEtY29udHJvbHMnLCB0aGlzLmVsLmlkKTtcbiAgICB9XG4gICAgdGhpcy5zaG93biA9IHJvd3M7XG4gICAgdGhpcy5lbC5yZXBsYWNlQ2hpbGRyZW4oLi4ucm93cy5tYXAoKGUsIGkpID0+IHRoaXMucm93KGUsIGkpKSk7XG4gICAgdGhpcy5lbC5oaWRkZW4gPSBmYWxzZTtcbiAgICB0aGlzLmVsLnNjcm9sbFRvcCA9IDA7XG4gICAgdGhpcy5pbnB1dC5zZXRBdHRyaWJ1dGUoJ2FyaWEtZXhwYW5kZWQnLCAndHJ1ZScpO1xuICAgIHRoaXMucGxhY2UoKTtcbiAgICB0aGlzLm1hcmsodGhpcy5vLmZyb21FbmQgPyByb3dzLmxlbmd0aCAtIDEgOiAwKTtcbiAgfVxuXG4gIGNsb3NlKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5vcGVuKSByZXR1cm47XG4gICAgdGhpcy5lbC5oaWRkZW4gPSB0cnVlO1xuICAgIHRoaXMuZWwucmVwbGFjZUNoaWxkcmVuKCk7XG4gICAgdGhpcy5zaG93biA9IFtdO1xuICAgIGlmICh0aGlzLmNvbnRyb2xzKSB0aGlzLmlucHV0LnNldEF0dHJpYnV0ZSgnYXJpYS1jb250cm9scycsIHRoaXMuY29udHJvbHMpO1xuICAgIGVsc2UgdGhpcy5pbnB1dC5yZW1vdmVBdHRyaWJ1dGUoJ2FyaWEtY29udHJvbHMnKTtcbiAgICB0aGlzLmlucHV0LnNldEF0dHJpYnV0ZSgnYXJpYS1leHBhbmRlZCcsICdmYWxzZScpO1xuICAgIHRoaXMuaW5wdXQucmVtb3ZlQXR0cmlidXRlKCdhcmlhLWFjdGl2ZWRlc2NlbmRhbnQnKTtcbiAgfVxuXG4gIG1vdmUoYnk6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGxhc3QgPSB0aGlzLnNob3duLmxlbmd0aCAtIDE7XG4gICAgY29uc3QgdG8gPSB0aGlzLmFjdGl2ZSArIGJ5O1xuICAgIHRoaXMubWFyayh0aGlzLm8uZnJvbUVuZCA/IE1hdGgubWluKGxhc3QsIE1hdGgubWF4KDAsIHRvKSkgOiAodG8gKyBsYXN0ICsgMSkgJSAobGFzdCArIDEpKTtcbiAgfVxuXG4gIC8qKiBPdmVyIHRoZSBib3ggd2hlbiB0aGVyZSBpcyBtb3JlIHJvb20gdGhlcmUgKG9yIGVub3VnaCwgd2l0aCBgZnJvbUVuZGApLCBlbHNlIHVuZGVyIGl0LiBGaXhlZCB0byB0aGUgd2luZG93LCBzbyBhIHNob3J0IHBhbmUgZG9lcyBub3QgY3V0IGl0LiAqL1xuICBwbGFjZSgpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMub3BlbikgcmV0dXJuO1xuICAgIGNvbnN0IGNhcmQgPSB0aGlzLm8uZnJvbUVuZCA/IHRoaXMuZWwuY2xvc2VzdCgnLmhlbC1jb21wb3Nlci5pcy1jYXJkJykgOiBudWxsO1xuICAgIGNvbnN0IHRleHQgPSAoY2FyZCA/PyB0aGlzLmlucHV0KS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAvLyBBIGxvbmcgbWVzc2FnZSBpcyB0YWxsZXIgdGhhbiB0aGUgYm94IGl0IHNjcm9sbHMgaW4uXG4gICAgY29uc3QgYm94ID0gKGNhcmQgPz8gdGhpcy5pbnB1dC5jbG9zZXN0KCcuaGVsLWNvbXBvc2VyLWhvc3QnKSk/LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpID8/IHRleHQ7XG4gICAgY29uc3QgdG9wID0gTWF0aC5tYXgodGV4dC50b3AsIGJveC50b3ApO1xuICAgIGNvbnN0IGJvdHRvbSA9IE1hdGgubWluKHRleHQuYm90dG9tLCBib3guYm90dG9tKTtcbiAgICBjb25zdCBoZWlnaHQgPSB0aGlzLmlucHV0Lm93bmVyRG9jdW1lbnQuZGVmYXVsdFZpZXc/LmlubmVySGVpZ2h0ID8/IDA7XG4gICAgY29uc3Qgb3ZlciA9IHRvcCA+PSBoZWlnaHQgLSBib3R0b20gfHwgKCEhdGhpcy5vLmZyb21FbmQgJiYgdG9wIC0gRURHRSA+PSBNYXRoLm1pbihIRUlHSFQsIHRoaXMuZWwuc2Nyb2xsSGVpZ2h0KSk7XG4gICAgY29uc3Qgcm9vbSA9IE1hdGgubWF4KExFQVNULCAob3ZlciA/IHRvcCA6IGhlaWdodCAtIGJvdHRvbSkgLSBFREdFKTtcbiAgICBPYmplY3QuYXNzaWduKHRoaXMuZWwuc3R5bGUsIHtcbiAgICAgIGxlZnQ6IGAke3RleHQubGVmdH1weGAsXG4gICAgICB3aWR0aDogYCR7dGV4dC53aWR0aH1weGAsXG4gICAgICBtYXhIZWlnaHQ6IGAke01hdGgubWluKEhFSUdIVCwgcm9vbSl9cHhgLFxuICAgICAgdG9wOiBvdmVyID8gJycgOiBgJHtib3R0b20gKyBHQVB9cHhgLFxuICAgICAgYm90dG9tOiBvdmVyID8gYCR7aGVpZ2h0IC0gdG9wICsgR0FQfXB4YCA6ICcnLFxuICAgIH0pO1xuICB9XG5cbiAgZGVzdHJveSgpOiB2b2lkIHtcbiAgICB0aGlzLmNsb3NlKCk7XG4gICAgdGhpcy5lbC5yZW1vdmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgcm93KGU6IFQsIGk6IG51bWJlcik6IEhUTUxFbGVtZW50IHtcbiAgICBjb25zdCBkb2MgPSB0aGlzLmVsLm93bmVyRG9jdW1lbnQ7XG4gICAgY29uc3QgeyBuYW1lOiB0ZXh0LCBkZXNjLCB0aXRsZSB9ID0gdGhpcy5vLnJvdyhlKTtcbiAgICBjb25zdCByb3cgPSBkb2MuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgcm93LmNsYXNzTmFtZSA9ICdoZWwtY29tcG9zZXItbWVudS1pdGVtJztcbiAgICByb3cuaWQgPSBgJHt0aGlzLmVsLmlkfS0ke2l9YDtcbiAgICByb3cuc2V0QXR0cmlidXRlKCdyb2xlJywgJ29wdGlvbicpO1xuICAgIGlmICh0aGlzLm8udG9vbHRpcCkgdGhpcy5vLnRvb2x0aXAocm93LCB0aXRsZSk7XG4gICAgZWxzZSByb3cudGl0bGUgPSB0aXRsZTtcbiAgICBjb25zdCBuYW1lID0gZG9jLmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICBuYW1lLmNsYXNzTmFtZSA9ICdoZWwtY29tcG9zZXItbWVudS1uYW1lJztcbiAgICBuYW1lLnRleHRDb250ZW50ID0gdGV4dDtcbiAgICByb3cuYXBwZW5kKG5hbWUpO1xuICAgIGlmIChkZXNjKSB7XG4gICAgICBjb25zdCBtb3JlID0gZG9jLmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICAgIG1vcmUuY2xhc3NOYW1lID0gJ2hlbC1jb21wb3Nlci1tZW51LWRlc2MnO1xuICAgICAgbW9yZS50ZXh0Q29udGVudCA9IGRlc2M7XG4gICAgICByb3cuYXBwZW5kKG1vcmUpO1xuICAgIH1cbiAgICAvLyBtb3VzZWRvd24sIG5vdCBjbGljazogdGhlIGZvY3VzLCBhbmQgdGhlIGN1cnNvciwgc3RheSBpbiB0aGUgYm94LlxuICAgIHJvdy5hZGRFdmVudExpc3RlbmVyKCdtb3VzZWRvd24nLCAoZXYpID0+IHtcbiAgICAgIGV2LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB0aGlzLm8ucGljayhlKTtcbiAgICB9KTtcbiAgICByZXR1cm4gcm93O1xuICB9XG5cbiAgcHJpdmF0ZSBtYXJrKGk6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuYWN0aXZlID0gaTtcbiAgICAoWy4uLnRoaXMuZWwuY2hpbGRyZW5dIGFzIEhUTUxFbGVtZW50W10pLmZvckVhY2goKHJvdywgaykgPT4ge1xuICAgICAgcm93LmNsYXNzTGlzdC50b2dnbGUoJ2lzLXNlbGVjdGVkJywgayA9PT0gaSk7XG4gICAgICByb3cuc2V0QXR0cmlidXRlKCdhcmlhLXNlbGVjdGVkJywgU3RyaW5nKGsgPT09IGkpKTtcbiAgICAgIGlmIChrICE9PSBpKSByZXR1cm47XG4gICAgICB0aGlzLmlucHV0LnNldEF0dHJpYnV0ZSgnYXJpYS1hY3RpdmVkZXNjZW5kYW50Jywgcm93LmlkKTtcbiAgICAgIC8vIEJ5IGhhbmQ6IHNjcm9sbEludG9WaWV3IGNvdWxkIGFsc28gc2Nyb2xsIHRoZSBwYW5lIHRoZSBib3ggaXMgaW4uXG4gICAgICAvLyBUaGUgZmlyc3QgYW5kIHRoZSBsYXN0IGdvIGFsbCB0aGUgd2F5LCBmb3IgdGhlIHNwYWNlIGFyb3VuZCB0aGUgcm93cy5cbiAgICAgIGlmICghaykgdGhpcy5lbC5zY3JvbGxUb3AgPSAwO1xuICAgICAgZWxzZSBpZiAoayA9PT0gdGhpcy5zaG93bi5sZW5ndGggLSAxKSB0aGlzLmVsLnNjcm9sbFRvcCA9IHRoaXMuZWwuc2Nyb2xsSGVpZ2h0O1xuICAgICAgZWxzZSBpZiAocm93Lm9mZnNldFRvcCA8IHRoaXMuZWwuc2Nyb2xsVG9wKSB0aGlzLmVsLnNjcm9sbFRvcCA9IHJvdy5vZmZzZXRUb3A7XG4gICAgICBlbHNlIGlmIChyb3cub2Zmc2V0VG9wICsgcm93Lm9mZnNldEhlaWdodCA+IHRoaXMuZWwuc2Nyb2xsVG9wICsgdGhpcy5lbC5jbGllbnRIZWlnaHQpIHRoaXMuZWwuc2Nyb2xsVG9wID0gcm93Lm9mZnNldFRvcCArIHJvdy5vZmZzZXRIZWlnaHQgLSB0aGlzLmVsLmNsaWVudEhlaWdodDtcbiAgICB9KTtcbiAgfVxufVxuIiwgIi8vIFdoYXQgYDtgIGluIHRoZSBib3ggYXNrcyBmb3IsIGFuZCB3aGljaCBtZXNzYWdlcyB0aGF0IGlzLlxuaW1wb3J0IHR5cGUgeyBNZXNzYWdlIH0gZnJvbSAnLi9tZXNzYWdlcyc7XG5cbmV4cG9ydCBjb25zdCBLRVkgPSAnOyc7XG5cbi8qKiBXaGF0IGZvbGxvd3MgdGhlIGA7YCB0aGF0IHN0YXJ0cyB0aGUgYm94OyBudWxsIHdoZW4gdGhlIGJveCBkb2VzIG5vdCBhc2suICovXG5leHBvcnQgZnVuY3Rpb24gcXVlcnlPZihib3g6IHN0cmluZyk6IHN0cmluZyB8IG51bGwge1xuICByZXR1cm4gYm94LnN0YXJ0c1dpdGgoS0VZKSAmJiAhYm94LmluY2x1ZGVzKCdcXG4nKSA/IGJveC5zbGljZShLRVkubGVuZ3RoKSA6IG51bGw7XG59XG5cbi8qKiBOYW1lcyB0aGF0IHN0YXJ0IHdpdGggdGhlIHF1ZXJ5IGZpcnN0LCB0aGVuIG5hbWVzIHRoYXQgY29udGFpbiBpdCwgZWFjaCBpbiB5b3VyIG9yZGVyLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1hdGNoKGFsbDogcmVhZG9ubHkgTWVzc2FnZVtdLCBxdWVyeTogc3RyaW5nKTogTWVzc2FnZVtdIHtcbiAgY29uc3QgcSA9IHF1ZXJ5LnRvTG93ZXJDYXNlKCk7XG4gIGNvbnN0IG5hbWVzID0gYWxsLm1hcCgobSkgPT4gbS5uYW1lLnRvTG93ZXJDYXNlKCkpO1xuICByZXR1cm4gWy4uLmFsbC5maWx0ZXIoKF8sIGkpID0+IG5hbWVzW2ldIS5zdGFydHNXaXRoKHEpKSwgLi4uYWxsLmZpbHRlcigoXywgaSkgPT4gIW5hbWVzW2ldIS5zdGFydHNXaXRoKHEpICYmIG5hbWVzW2ldIS5pbmNsdWRlcyhxKSldO1xufVxuIiwgIi8vIE5ldyBzYXZlZCBtZXNzYWdlIGFuZCBFZGl0IHNhdmVkIG1lc3NhZ2U6IGEgbmFtZSBhbmQgYSB0ZXh0LlxuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIHsgRHJhZnQgfSBmcm9tICcuL21lc3NhZ2VzJztcblxuZXhwb3J0IGZ1bmN0aW9uIGFza01lc3NhZ2UoYXBwOiBBcHAsIG86IHsgdGl0bGU6IHN0cmluZzsgbmFtZT86IHN0cmluZzsgdGV4dD86IHN0cmluZyB9KTogUHJvbWlzZTxEcmFmdCB8IG51bGw+IHtcbiAgbGV0IG5hbWUgPSBvLm5hbWUgPz8gJyc7XG4gIGxldCB0ZXh0ID0gby50ZXh0ID8/ICcnO1xuICByZXR1cm4gdWkuZGlhbG9nPERyYWZ0PihhcHAsIHtcbiAgICB0aXRsZTogby50aXRsZSxcbiAgICByZW5kZXI6IChib2R5LCBjdHgpID0+IHtcbiAgICAgIGNvbnN0IHdob2xlID0gKCk6IGJvb2xlYW4gPT4gISFuYW1lLnRyaW0oKSAmJiAhIXRleHQudHJpbSgpO1xuICAgICAgY29uc3QgY2hlY2sgPSAoKTogdm9pZCA9PiB2b2lkIGN0eC5idXR0b24oJ3NhdmUnKT8uc2V0RGlzYWJsZWQoIXdob2xlKCkpO1xuICAgICAgY29uc3QgZm9ybSA9IGJvZHkuY3JlYXRlRGl2KHsgY2xzOiAnc2F2ZWQtbWVzc2FnZXMtZGlhbG9nJyB9KTtcbiAgICAgIGNvbnN0IG5hbWVkID0gdWkuZmllbGQoZm9ybSwgeyBsYWJlbDogJ05hbWUnLCBmaWxsOiB0cnVlIH0pO1xuICAgICAgdWkudGV4dElucHV0KG5hbWVkLmNvbnRyb2wsIHtcbiAgICAgICAgdmFsdWU6IG5hbWUsIGxhYmVsOiAnTmFtZScsIHBsYWNlaG9sZGVyOiAnTWVyZ2UnLFxuICAgICAgICBvbklucHV0OiAodikgPT4geyBuYW1lID0gdjsgY2hlY2soKTsgfSxcbiAgICAgICAgb25FbnRlcjogKCkgPT4gY3R4LmJ1dHRvbignc2F2ZScpPy5lbC5jbGljaygpLFxuICAgICAgfSk7XG4gICAgICBjb25zdCBtZXNzYWdlID0gdWkuZmllbGQoZm9ybSwgeyBsYWJlbDogJ01lc3NhZ2UnLCBmaWxsOiB0cnVlIH0pO1xuICAgICAgdWkudGV4dElucHV0KG1lc3NhZ2UuY29udHJvbCwgeyBtdWx0aWxpbmU6IHRydWUsIHJvd3M6IDYsIHZhbHVlOiB0ZXh0LCBsYWJlbDogJ01lc3NhZ2UnLCBvbklucHV0OiAodikgPT4geyB0ZXh0ID0gdjsgY2hlY2soKTsgfSB9KTtcbiAgICAgIC8vIFRoZSBidXR0b25zIGFyZSBkcmF3biBhZnRlciB0aGUgYm9keS5cbiAgICAgIHF1ZXVlTWljcm90YXNrKGNoZWNrKTtcbiAgICB9LFxuICAgIGFjdGlvbnM6IFt7IGlkOiAnc2F2ZScsIHRleHQ6ICdTYXZlJywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiAoY3R4KSA9PiB7IGlmIChuYW1lLnRyaW0oKSAmJiB0ZXh0LnRyaW0oKSkgY3R4LmNsb3NlKHsgbmFtZSwgdGV4dCB9KTsgfSB9XSxcbiAgfSk7XG59XG4iLCAiLy8gVGhlIHNhdmVkIG1lc3NhZ2VzOiB3aGF0IGRhdGEuanNvbiBob2xkcywgYW5kIHdoYXQgYWRkaW5nLCBlZGl0aW5nLCBtb3ZpbmcgYW5kIGRlbGV0aW5nIGRvIHRvIGl0LlxuXG5leHBvcnQgaW50ZXJmYWNlIE1lc3NhZ2Uge1xuICBpZDogc3RyaW5nO1xuICBuYW1lOiBzdHJpbmc7XG4gIHRleHQ6IHN0cmluZztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBEcmFmdCB7XG4gIG5hbWU6IHN0cmluZztcbiAgdGV4dDogc3RyaW5nO1xufVxuXG5jb25zdCBpc09iamVjdCA9ICh2OiB1bmtub3duKTogdiBpcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiA9PiAhIXYgJiYgdHlwZW9mIHYgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KHYpO1xuXG5jb25zdCBmaXJzdExpbmUgPSAodGV4dDogc3RyaW5nKTogc3RyaW5nID0+IHRleHQudHJpbSgpLnNwbGl0KCdcXG4nKVswXSEuc2xpY2UoMCwgNDApO1xuXG5leHBvcnQgY29uc3QgbmV3SWQgPSAoKTogc3RyaW5nID0+IE1hdGgucmFuZG9tKCkudG9TdHJpbmcoMzYpLnNsaWNlKDIsIDEwKTtcblxuLyoqIFRoZSBtZXNzYWdlcyBpbiB3aGF0IHdhcyByZWFkLCBrZWVwaW5nIGVhY2ggb25lIHRoYXQgY2FuIHN0aWxsIGJlIHJlYWQ6IGEgZGFtYWdlZCBvbmUgZG9lcyBub3QgdGFrZSB0aGUgb3RoZXJzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlYWRNZXNzYWdlcyhkYXRhOiB1bmtub3duKTogTWVzc2FnZVtdIHtcbiAgY29uc3QgbGlzdCA9IEFycmF5LmlzQXJyYXkoZGF0YSkgPyBkYXRhIDogaXNPYmplY3QoZGF0YSkgJiYgQXJyYXkuaXNBcnJheShkYXRhLm1lc3NhZ2VzKSA/IGRhdGEubWVzc2FnZXMgOiBbXTtcbiAgY29uc3QgaWRzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IG91dDogTWVzc2FnZVtdID0gW107XG4gIGZvciAoY29uc3QgbSBvZiBsaXN0KSB7XG4gICAgaWYgKCFpc09iamVjdChtKSkgY29udGludWU7XG4gICAgY29uc3QgdGV4dCA9IHR5cGVvZiBtLnRleHQgPT09ICdzdHJpbmcnID8gbS50ZXh0IDogJyc7XG4gICAgY29uc3QgbmFtZSA9IHR5cGVvZiBtLm5hbWUgPT09ICdzdHJpbmcnICYmIG0ubmFtZS50cmltKCkgPyBtLm5hbWUudHJpbSgpIDogZmlyc3RMaW5lKHRleHQpO1xuICAgIGlmICghbmFtZSkgY29udGludWU7XG4gICAgbGV0IGlkID0gdHlwZW9mIG0uaWQgPT09ICdzdHJpbmcnICYmIG0uaWQgJiYgIWlkcy5oYXMobS5pZCkgPyBtLmlkIDogbmV3SWQoKTtcbiAgICB3aGlsZSAoaWRzLmhhcyhpZCkpIGlkID0gbmV3SWQoKTtcbiAgICBpZHMuYWRkKGlkKTtcbiAgICBvdXQucHVzaCh7IC4uLm0sIGlkLCBuYW1lLCB0ZXh0IH0pO1xuICB9XG4gIHJldHVybiBvdXQ7XG59XG5cbi8qKiBUaGUgZW5kIG9mIHRoZSBvYmplY3QgdGhhdCBvcGVucyBhdCBgZnJvbWAsIG9yIC0xLiBCcmFjZXMgaW5zaWRlIHN0cmluZ3MgZG8gbm90IGNvdW50LiAqL1xuZnVuY3Rpb24gY2xvc2luZyhzOiBzdHJpbmcsIGZyb206IG51bWJlcik6IG51bWJlciB7XG4gIGxldCBkZXB0aCA9IDA7XG4gIGxldCBxdW90ZWQgPSBmYWxzZTtcbiAgZm9yIChsZXQgaSA9IGZyb207IGkgPCBzLmxlbmd0aDsgaSsrKSB7XG4gICAgY29uc3QgYyA9IHNbaV07XG4gICAgaWYgKHF1b3RlZCkge1xuICAgICAgaWYgKGMgPT09ICdcXFxcJykgaSsrO1xuICAgICAgZWxzZSBpZiAoYyA9PT0gJ1wiJykgcXVvdGVkID0gZmFsc2U7XG4gICAgfSBlbHNlIGlmIChjID09PSAnXCInKSBxdW90ZWQgPSB0cnVlO1xuICAgIGVsc2UgaWYgKGMgPT09ICd7JykgZGVwdGgrKztcbiAgICBlbHNlIGlmIChjID09PSAnfScgJiYgIS0tZGVwdGgpIHJldHVybiBpO1xuICB9XG4gIHJldHVybiAtMTtcbn1cblxuLyoqIFdoYXQgYSBmaWxlIHRoYXQgaXMgbm8gSlNPTiBhbnkgbW9yZSBzdGlsbCBob2xkczogZXZlcnkgd2hvbGUgbWVzc2FnZSBpbiBpdC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzYWx2YWdlKHJhdzogc3RyaW5nKTogTWVzc2FnZVtdIHtcbiAgY29uc3QgZm91bmQ6IHVua25vd25bXSA9IFtdO1xuICBmb3IgKGxldCBhdCA9IHJhdy5pbmRleE9mKCd7Jyk7IGF0ID49IDA7IGF0ID0gcmF3LmluZGV4T2YoJ3snLCBhdCArIDEpKSB7XG4gICAgY29uc3QgZW5kID0gY2xvc2luZyhyYXcsIGF0KTtcbiAgICBpZiAoZW5kIDwgMCkgY29udGludWU7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IG86IHVua25vd24gPSBKU09OLnBhcnNlKHJhdy5zbGljZShhdCwgZW5kICsgMSkpO1xuICAgICAgaWYgKCFpc09iamVjdChvKSB8fCB0eXBlb2Ygby50ZXh0ICE9PSAnc3RyaW5nJykgY29udGludWU7XG4gICAgICBmb3VuZC5wdXNoKG8pO1xuICAgICAgYXQgPSBlbmQ7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBOb3QgdGhpcyBvbmU7IGFuIG9iamVjdCBpbnNpZGUgaXQgbWF5IHN0aWxsIGJlIHdob2xlLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZE1lc3NhZ2VzKGZvdW5kKTtcbn1cblxuZXhwb3J0IGNvbnN0IGFkZCA9IChhbGw6IE1lc3NhZ2VbXSwgZDogRHJhZnQsIGlkID0gbmV3SWQoKSk6IE1lc3NhZ2VbXSA9PiBbLi4uYWxsLCB7IGlkLCBuYW1lOiBkLm5hbWUudHJpbSgpLCB0ZXh0OiBkLnRleHQgfV07XG5cbmV4cG9ydCBjb25zdCBlZGl0ID0gKGFsbDogTWVzc2FnZVtdLCBpZDogc3RyaW5nLCBkOiBEcmFmdCk6IE1lc3NhZ2VbXSA9PiBhbGwubWFwKChtKSA9PiAobS5pZCA9PT0gaWQgPyB7IC4uLm0sIG5hbWU6IGQubmFtZS50cmltKCksIHRleHQ6IGQudGV4dCB9IDogbSkpO1xuXG5leHBvcnQgY29uc3QgcmVtb3ZlID0gKGFsbDogTWVzc2FnZVtdLCBpZDogc3RyaW5nKTogTWVzc2FnZVtdID0+IGFsbC5maWx0ZXIoKG0pID0+IG0uaWQgIT09IGlkKTtcblxuZXhwb3J0IGZ1bmN0aW9uIG1vdmUoYWxsOiBNZXNzYWdlW10sIGlkOiBzdHJpbmcsIGJ5OiBudW1iZXIpOiBNZXNzYWdlW10ge1xuICBjb25zdCBmcm9tID0gYWxsLmZpbmRJbmRleCgobSkgPT4gbS5pZCA9PT0gaWQpO1xuICBjb25zdCB0byA9IGZyb20gKyBieTtcbiAgaWYgKGZyb20gPCAwIHx8IHRvIDwgMCB8fCB0byA+PSBhbGwubGVuZ3RoKSByZXR1cm4gYWxsO1xuICBjb25zdCBvdXQgPSBbLi4uYWxsXTtcbiAgb3V0LnNwbGljZSh0bywgMCwgLi4ub3V0LnNwbGljZShmcm9tLCAxKSk7XG4gIHJldHVybiBvdXQ7XG59XG4iLCAiLy8gVGhlIHNldHRpbmdzIHBhZ2U6IHRoZSBzYXZlZCBtZXNzYWdlcyBpbiB5b3VyIG9yZGVyLlxuaW1wb3J0IHsgUGx1Z2luU2V0dGluZ1RhYiwgc2V0VG9vbHRpcCwgdHlwZSBBcHAsIHR5cGUgUGx1Z2luIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBob3ZlclRleHQsIG9uZUxpbmUgfSBmcm9tICcuLi8uLi9lYXJsaWVyLW1lc3NhZ2VzL3NyYy9tZXNzYWdlcyc7XG5pbXBvcnQgdHlwZSB7IE1lc3NhZ2UgfSBmcm9tICcuL21lc3NhZ2VzJztcblxuZXhwb3J0IGludGVyZmFjZSBTZXR0aW5nc0hvc3Qge1xuICBtZXNzYWdlcygpOiByZWFkb25seSBNZXNzYWdlW107XG4gIHJlbG9hZCgpOiBQcm9taXNlPHZvaWQ+O1xuICBjcmVhdGUoKTogUHJvbWlzZTxib29sZWFuPjtcbiAgZWRpdChtZXNzYWdlOiBNZXNzYWdlKTogUHJvbWlzZTx2b2lkPjtcbiAgbW92ZShtZXNzYWdlOiBNZXNzYWdlLCBieTogbnVtYmVyKTogUHJvbWlzZTx2b2lkPjtcbiAgcmVtb3ZlKG1lc3NhZ2U6IE1lc3NhZ2UpOiBQcm9taXNlPHZvaWQ+O1xufVxuXG5leHBvcnQgY2xhc3MgU2F2ZWRNZXNzYWdlc1NldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHBsdWdpbjogUGx1Z2luLCBwcml2YXRlIGhvc3Q6IFNldHRpbmdzSG9zdCkge1xuICAgIHN1cGVyKGFwcCwgcGx1Z2luKTtcbiAgfVxuXG4gIGRpc3BsYXkoKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250YWluZXJFbCB9ID0gdGhpcztcbiAgICBjb250YWluZXJFbC5lbXB0eSgpO1xuICAgIGNvbnN0IGhlYWQgPSB1aS5zZWN0aW9uSGVhZGluZyhjb250YWluZXJFbCwgeyB0aXRsZTogJ1NhdmVkIG1lc3NhZ2VzJyB9KTtcbiAgICBjb25zdCBsaXN0ID0gY29udGFpbmVyRWwuY3JlYXRlRGl2KHsgY2xzOiAnc2F2ZWQtbWVzc2FnZXMtc2V0dGluZ3MnIH0pO1xuICAgIC8vIE9ubHkgdGhlIHJvd3MgYXJlIGRyYXduIGFnYWluLCBzbyB0aGUgcGFnZSBrZWVwcyBpdHMgcGxhY2UuXG4gICAgY29uc3QgcmVkcmF3ID0gYXN5bmMgKGpvYjogUHJvbWlzZTx1bmtub3duPik6IFByb21pc2U8dm9pZD4gPT4ge1xuICAgICAgYXdhaXQgam9iO1xuICAgICAgdGhpcy5yb3dzKGxpc3QsIHJlZHJhdyk7XG4gICAgfTtcbiAgICB1aS5idXR0b24oaGVhZC5hY3Rpb25zLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ3BsdXMnLCBsYWJlbDogJ05ldyBzYXZlZCBtZXNzYWdlJywgb25DbGljazogKCkgPT4gcmVkcmF3KHRoaXMuaG9zdC5jcmVhdGUoKSkgfSk7XG4gICAgdGhpcy5yb3dzKGxpc3QsIHJlZHJhdyk7XG4gICAgdm9pZCByZWRyYXcodGhpcy5ob3N0LnJlbG9hZCgpKTtcbiAgfVxuXG4gIHByaXZhdGUgcm93cyhsaXN0OiBIVE1MRWxlbWVudCwgcmVkcmF3OiAoam9iOiBQcm9taXNlPHVua25vd24+KSA9PiBQcm9taXNlPHZvaWQ+KTogdm9pZCB7XG4gICAgbGlzdC5lbXB0eSgpO1xuICAgIGNvbnN0IGFsbCA9IHRoaXMuaG9zdC5tZXNzYWdlcygpO1xuICAgIGlmICghYWxsLmxlbmd0aCkgdWkuZW1wdHlTdGF0ZShsaXN0LCAnTm8gc2F2ZWQgbWVzc2FnZXMgeWV0LicsIHsgdmFyaWFudDogJ2lubGluZScgfSk7XG4gICAgYWxsLmZvckVhY2goKG0sIGkpID0+IHtcbiAgICAgIGNvbnN0IHJvdyA9IHVpLnNldHRpbmdzLnN1bW1hcnlSb3cobGlzdCwgeyBuYW1lOiBtLm5hbWUsIGRlc2M6IG9uZUxpbmUobS50ZXh0KSB9KTtcbiAgICAgIHNldFRvb2x0aXAocm93LmRlc2NFbCwgaG92ZXJUZXh0KG0udGV4dCksIHsgcGxhY2VtZW50OiAndG9wJyB9KTtcbiAgICAgIGNvbnN0IGFjdCA9IChpY29uOiBzdHJpbmcsIGxhYmVsOiBzdHJpbmcsIGpvYjogKCkgPT4gUHJvbWlzZTx2b2lkPiwgZGlzYWJsZWQgPSBmYWxzZSkgPT5cbiAgICAgICAgdWkuYnV0dG9uKHJvdy5jb250cm9sRWwsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uLCBsYWJlbCwgZGlzYWJsZWQsIG9uQ2xpY2s6ICgpID0+IHJlZHJhdyhqb2IoKSkgfSk7XG4gICAgICBhY3QoJ2Fycm93LXVwJywgJ01vdmUgdXAnLCAoKSA9PiB0aGlzLmhvc3QubW92ZShtLCAtMSksICFpKTtcbiAgICAgIGFjdCgnYXJyb3ctZG93bicsICdNb3ZlIGRvd24nLCAoKSA9PiB0aGlzLmhvc3QubW92ZShtLCAxKSwgaSA9PT0gYWxsLmxlbmd0aCAtIDEpO1xuICAgICAgYWN0KCdwZW5jaWwnLCAnRWRpdCcsICgpID0+IHRoaXMuaG9zdC5lZGl0KG0pKTtcbiAgICAgIGFjdCgndHJhc2gtMicsICdEZWxldGUnLCAoKSA9PiB0aGlzLmhvc3QucmVtb3ZlKG0pKTtcbiAgICB9KTtcbiAgfVxufVxuIiwgIi8vIEtlZXBzIHRoZSBtZXNzYWdlcyBpbiB0aGUgcGx1Z2luJ3MgZGF0YS5qc29uLCB0aGUgc2FtZSBmaWxlIGZvciBhbGwgcHJvamVjdHMuXG5pbXBvcnQgeyByZWFkTWVzc2FnZXMsIHNhbHZhZ2UsIHR5cGUgTWVzc2FnZSB9IGZyb20gJy4vbWVzc2FnZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEZpbGVzIHtcbiAgbG9hZCgpOiBQcm9taXNlPHVua25vd24+O1xuICBzYXZlKGRhdGE6IHVua25vd24pOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogVGhlIGRhdGEgZmlsZSBhcyBpdCBpcyBvbiBkaXNrOyBudWxsIHdoZW4gdGhlcmUgaXMgbm9uZS4gKi9cbiAgcmF3KCk6IFByb21pc2U8c3RyaW5nIHwgbnVsbD47XG4gIC8qKiBLZWVwcyBhIGNvcHkgb2YgYSBkYXRhIGZpbGUgdGhhdCBjYW5ub3QgYmUgcmVhZCwgYmVmb3JlIGl0IGlzIHdyaXR0ZW4gb3Zlci4gKi9cbiAga2VlcChyYXc6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG59XG5cbmV4cG9ydCBjbGFzcyBTdG9yZSB7XG4gIHByaXZhdGUgYWxsOiBNZXNzYWdlW10gPSBbXTtcbiAgLyoqIFRoZSB0ZXh0IG9mIGEgZGFtYWdlZCBmaWxlIG5vdCB5ZXQgY29waWVkIGFzaWRlLiAqL1xuICBwcml2YXRlIGRhbWFnZWQ6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHF1ZXVlOiBQcm9taXNlPHVua25vd24+ID0gUHJvbWlzZS5yZXNvbHZlKCk7XG5cbiAgY29uc3RydWN0b3IocHJpdmF0ZSByZWFkb25seSBmaWxlczogRmlsZXMpIHt9XG5cbiAgZ2V0IG1lc3NhZ2VzKCk6IHJlYWRvbmx5IE1lc3NhZ2VbXSB7XG4gICAgcmV0dXJuIHRoaXMuYWxsO1xuICB9XG5cbiAgLyoqIFJlYWRzIHRoZSBmaWxlIGFnYWluOiBhbm90aGVyIHByb2plY3QncyB3aW5kb3cgbWF5IGhhdmUgY2hhbmdlZCBpdC4gKi9cbiAgbG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICByZXR1cm4gdGhpcy5uZXh0KCgpID0+IHRoaXMucmVhZCgpKTtcbiAgfVxuXG4gIGNoYW5nZSh0bzogKGFsbDogTWVzc2FnZVtdKSA9PiBNZXNzYWdlW10pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICByZXR1cm4gdGhpcy5uZXh0KGFzeW5jICgpID0+IHtcbiAgICAgIGF3YWl0IHRoaXMucmVhZCgpO1xuICAgICAgdGhpcy5hbGwgPSB0byh0aGlzLmFsbCk7XG4gICAgICBpZiAodGhpcy5kYW1hZ2VkICE9PSBudWxsKSBhd2FpdCB0aGlzLmZpbGVzLmtlZXAodGhpcy5kYW1hZ2VkKTtcbiAgICAgIHRoaXMuZGFtYWdlZCA9IG51bGw7XG4gICAgICBhd2FpdCB0aGlzLmZpbGVzLnNhdmUoeyBtZXNzYWdlczogdGhpcy5hbGwgfSk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHJlYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZGF0YSA9IGF3YWl0IHRoaXMuZmlsZXMubG9hZCgpO1xuICAgIC8vIFRoZSBhcHAgYW5zd2VycyBudWxsIGJvdGggZm9yIG5vIGZpbGUgYW5kIGZvciBvbmUgdGhhdCBpcyBubyBKU09OLlxuICAgIGNvbnN0IHJhdyA9IGRhdGEgPT0gbnVsbCA/IGF3YWl0IHRoaXMuZmlsZXMucmF3KCkgOiBudWxsO1xuICAgIHRoaXMuZGFtYWdlZCA9IHJhdz8udHJpbSgpID8gcmF3IDogbnVsbDtcbiAgICB0aGlzLmFsbCA9IHRoaXMuZGFtYWdlZCA9PT0gbnVsbCA/IHJlYWRNZXNzYWdlcyhkYXRhKSA6IHNhbHZhZ2UodGhpcy5kYW1hZ2VkKTtcbiAgfVxuXG4gIHByaXZhdGUgbmV4dChqb2I6ICgpID0+IFByb21pc2U8dm9pZD4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBkb25lID0gdGhpcy5xdWV1ZS50aGVuKGpvYik7XG4gICAgdGhpcy5xdWV1ZSA9IGRvbmUuY2F0Y2goKCkgPT4ge30pO1xuICAgIHJldHVybiBkb25lO1xuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFDQSxJQUFBQSxtQkFBbUM7QUFDbkMsSUFBQUMsbUJBQW1COzs7QUNBbkIsa0JBQXdEOzs7QUNvQmpELElBQU0sVUFBVSxDQUFDLFNBQXlCLEtBQUssUUFBUSxRQUFRLEdBQUcsRUFBRSxLQUFLO0FBR3pFLFNBQVMsVUFBVSxNQUFzQjtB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SSxLQUFLLEtBQUssQ0FBQztBQUNoRCxXQUFPO0FBQUEsRUFDVDtBQUFBLEVBRUEsTUFBTSxLQUFLLFNBQWlDO0FBQzFDLFVBQU0sUUFBUSxNQUFNLFdBQVcsS0FBSyxLQUFLLEVBQUUsT0FBTyxzQkFBc0IsR0FBRyxRQUFRLENBQUM7QUFDcEYsUUFBSSxNQUFPLE9BQU0sS0FBSyxNQUFNLE9BQU8sQ0FBQyxRQUFRLEtBQUssS0FBSyxRQUFRLElBQUksS0FBSyxDQUFDO0FBQUEsRUFDMUU7QUFBQSxFQUVBLEtBQUssU0FBa0IsSUFBMkI7QUFDaEQsV0FBTyxLQUFLLE1BQU0sT0FBTyxDQUFDLFFBQVEsS0FBSyxLQUFLLFFBQVEsSUFBSSxFQUFFLENBQUM7QUFBQSxFQUM3RDtBQUFBLEVBRUEsTUFBTSxPQUFPLFNBQWlDO0FBQzVDLFVBQU0sT0FBTyxNQUFNLG9CQUFHLFFBQVEsS0FBSyxLQUFLLEVBQUUsT0FBTyx3QkFBd0IsU0FBUyxnQkFBVyxRQUFRLElBQUksV0FBTSxRQUFRLFVBQVUsUUFBUSxLQUFLLENBQUM7QUFDL0ksUUFBSSxLQUFNLE9BQU0sS0FBSyxNQUFNLE9BQU8sQ0FBQyxRQUFRLE9BQU8sS0FBSyxRQUFRLEVBQUUsQ0FBQztBQUFBLEVBQ3BFO0FBQ0Y7IiwKICAibmFtZXMiOiBbImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIl0KfQo=
