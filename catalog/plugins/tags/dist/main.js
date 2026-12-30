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
  default: () => TagsPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian4 = require("obsidian");

// src/clicks.ts
var import_view = require("@codemirror/view");
var import_obsidian = require("obsidian");

// src/line.ts
function lineText(line) {
  return line.replace(/^\s*(?:>\s*)*(?:#{1,6}\s+|(?:[-*+]|\d+[.)])\s+(?:\[.\]\s+)?)?/, "").trim();
}
function tagAt(line, ch) {
  for (const m of line.matchAll(/#[\p{L}\p{M}\p{N}_\-/]+/gu)) {
    const from = m.index;
    const to = from + m[0].length;
    if (ch >= from && ch < to) return { tag: m[0], from, to };
  }
  return null;
}

// src/clicks.ts
var DRAG = 4;
function renderedClick(show) {
  return (e) => {
    const link = e.target?.closest?.("a.tag");
    if (!link || e.button !== 0 || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const selection = link.ownerDocument.getSelection();
    if (selection && !selection.isCollapsed && selection.containsNode(link, true)) return;
    const tag = link.textContent?.trim();
    if (tag) show(tag);
  };
}
function editorClicks(show) {
  const presses = /* @__PURE__ */ new WeakMap();
  function tagUnder(view, e) {
    const el = e.target?.closest?.(".cm-hashtag");
    if (!el || !view.contentDOM.contains(el)) return null;
    const pos = view.posAtDOM(el);
    const line = view.state.doc.lineAt(pos);
    const found = tagAt(line.text, pos - line.from);
    return found && { tag: found.tag, from: line.from + found.from, to: line.from + found.to };
  }
  function opens(view, e, hit) {
    if (e.button !== 0) return false;
    if (import_obsidian.Keymap.isModEvent(e)) return true;
    if (e.shiftKey || e.altKey || e.metaKey || import_obsidian.Platform.isMacOS && e.ctrlKey) return false;
    if (!view.state.field(import_obsidian.editorLivePreviewField, false)) return false;
    return !view.state.selection.ranges.some((r) => r.from <= hit.to && r.to >= hit.from);
  }
  function follow(view, press) {
    const doc = view.dom.ownerDocument;
    const move = (e) => {
      if (!(e.buttons & 1)) return stop();
      if (!press.dragged && Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG) return;
      press.dragged = true;
      view.dispatch({ selection: { anchor: press.anchor, head: view.posAtCoords({ x: e.clientX, y: e.clientY }, false) }, scrollIntoView: true, userEvent: "select.pointer" });
      view.focus();
    };
    const stop = () => {
      doc.removeEventListener("mousemove", move);
      doc.removeEventListener("mouseup", stop);
    };
    doc.addEventListener("mousemove", move);
    doc.addEventListener("mouseup", stop);
  }
  return import_view.EditorView.domEventHandlers({
    mousedown(e, view) {
      presses.delete(view);
      const hit = tagUnder(view, e);
      if (!hit || !opens(view, e, hit)) return false;
      const press = { tag: hit.tag, x: e.clientX, y: e.clientY, anchor: view.posAtCoords({ x: e.clientX, y: e.clientY }, false), dragged: false };
      presses.set(view, press);
      follow(view, press);
      return true;
    },
    click(e, view) {
      const press = presses.get(view);
      presses.delete(view);
      if (!press) return false;
      if (!press.dragged && tagUnder(view, e)?.tag === press.tag) show(press.tag);
      return true;
    }
  });
}

// src/index.ts
var skipped = (path) => path.startsWith("Chats/");
function clean(raw) {
  const name = raw.trim().replace(/^#/, "").split("/").filter(Boolean).join("/");
  return !name || /\s/.test(name) || /^[\d/]+$/.test(name) ? "" : name;
}
function propertyTags(frontmatter) {
  return Object.entries(frontmatter ?? {}).filter(([key]) => /^tags?$/i.test(key)).flatMap(([, v]) => Array.isArray(v) ? v : typeof v === "string" ? v.split(/[,\s]+/) : []).filter((t) => typeof t === "string");
}
function buildIndex(notes) {
  const found = /* @__PURE__ */ new Map();
  const add = (raw, note, line) => {
    const name = clean(raw);
    if (!name) return;
    const parts = name.split("/");
    for (let n = 1; n <= parts.length; n++) {
      const part = parts.slice(0, n).join("/");
      const key = part.toLowerCase();
      let tag = found.get(key);
      if (!tag) found.set(key, tag = { name: part, notes: /* @__PURE__ */ new Map() });
      let entry = tag.notes.get(note.path);
      if (!entry) tag.notes.set(note.path, entry = { path: note.path, name: note.name, mtime: note.mtime, lines: [] });
      if (line !== null && !entry.lines.includes(line)) entry.lines.push(line);
    }
  };
  for (const note of [...notes].sort((a, b) => a.path.localeCompare(b.path))) {
    if (skipped(note.path) || !note.cache) continue;
    for (const t of note.cache.tags ?? []) add(t.tag, note, t.position.start.line);
    for (const t of propertyTags(note.cache.frontmatter)) add(t, note, null);
  }
  const index = /* @__PURE__ */ new Map();
  for (const [key, { name, notes: byPath }] of found) {
    const list = [...byPath.values()].sort((a, b) => b.mtime - a.mtime || a.name.localeCompare(b.name));
    for (const note of list) note.lines.sort((a, b) => a - b);
    index.set(key, { key, name, notes: list });
  }
  return index;
}

// src/suggest.ts
var import_obsidian2 = require("obsidian");

// ../link-suggestions/src/trigger.ts
function inInlineCode(before) {
  let fence = 0;
  for (const run of before.match(/`+/g) ?? []) {
    if (!fence) fence = run.length;
    else if (run.length === fence) fence = 0;
  }
  return fence > 0;
}
var FENCE = /^\s*(?:>\s*)*(`{3,}|~{3,})(.*)$/;
var LIST = /^\s*(?:[-*+]|\d+[.)])\s/;
function inCodeBlock(getLine, line) {
  let fence = "";
  let list = false;
  let indented = false;
  let blank = true;
  for (let n = 0; n <= line; n++) {
    const text = getLine(n);
    const mark = FENCE.exec(text);
    if (fence) {
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && !mark[2].trim()) {
        if (n === line) return true;
        fence = "";
        blank = false;
      }
      continue;
    }
    if (mark && !(mark[1][0] === "`" && mark[2].includes("`"))) {
      fence = mark[1];
      indented = false;
      continue;
    }
    const deep = /^(?: {4}|\t)/.test(text);
    indented = deep && !list && (blank || indented);
    if (LIST.test(text)) list = true;
    else if (text.trim() && !/^\s/.test(text)) list = false;
    blank = !text.trim();
  }
  return !!fence || indented;
}

// src/query.ts
var TAG_CHAR = /[\p{L}\p{M}\p{N}_\-/]/u;
function tagQuery(getLine, line, ch) {
  const before = getLine(line).slice(0, ch);
  const m = /(?:^|\s)#([\p{L}\p{M}\p{N}_\-/]+)$/u.exec(before);
  if (!m || !new RegExp("\\p{L}", "u").test(m[1])) return null;
  const start = before.length - m[1].length - 1;
  const head = before.slice(0, start);
  if (head.lastIndexOf("[[") > head.lastIndexOf("]]") || /\]\([^)]*$/.test(head)) return null;
  if (inInlineCode(head) || inCodeBlock(getLine, line) || inProperties(getLine, line)) return null;
  return { start, text: m[1] };
}
function inProperties(getLine, line) {
  if (getLine(0).trimEnd() !== "---") return false;
  for (let n = 1; n <= line; n++) if (getLine(n).trimEnd() === "---") return false;
  return true;
}
function matchTags(index, text, at) {
  const want = text.toLowerCase();
  const rank = (key) => key === want ? 0 : key.startsWith(want) ? 1 : key.includes(`/${want}`) ? 2 : key.includes(want) ? 3 : -1;
  const typing = (tag) => tag.notes.every((n) => n.path === at.path && n.lines.length === 1 && n.lines[0] === at.line);
  const found = [...index.values()].filter((tag) => rank(tag.key) >= 0 && !typing(tag)).sort((a, b) => rank(a.key) - rank(b.key) || b.notes.length - a.notes.length || a.key.localeCompare(b.key));
  return found.length === 1 && found[0].key === want ? [] : found;
}

// src/suggest.ts
var TagSuggest = class extends import_obsidian2.EditorSuggest {
  constructor(app, index) {
    super(app);
    this.index = index;
    this.limit = 30;
    this.suggestEl?.classList.add("tag-suggest");
  }
  index;
  onTrigger(cursor, editor) {
    const query = tagQuery((n) => editor.getLine(n), cursor.line, cursor.ch);
    return query && { start: { line: cursor.line, ch: query.start }, end: cursor, query: query.text };
  }
  getSuggestions(context) {
    return matchTags(this.index(), context.query, { path: context.file?.path ?? "", line: context.start.line });
  }
  renderSuggestion(tag, el) {
    el.classList.add("mod-complex");
    const title = el.createDiv({ cls: "suggestion-content" }).createDiv({ cls: "suggestion-title", text: `#${tag.name}` });
    title.title = `#${tag.name}`;
    el.createDiv({ cls: "suggestion-aux" }).createSpan({ cls: "suggestion-flair", text: String(tag.notes.length) });
  }
  selectSuggestion(tag) {
    const context = this.context;
    if (!context) return;
    const { editor, start, end } = context;
    let eat = end.ch;
    const line = editor.getLine(end.line);
    while (eat < line.length && TAG_CHAR.test(line[eat])) eat++;
    const text = `#${tag.name}`;
    editor.transaction({ changes: [{ from: start, to: { line: end.line, ch: eat }, text }], selection: { from: { line: start.line, ch: start.ch + text.length } } });
    this.close();
  }
};

// src/view.ts
var import_obsidian3 = require("obsidian");
var import_helenite = require("helenite");

// src/tree.ts
var parentOf = (key) => key.slice(0, Math.max(0, key.lastIndexOf("/")));
function rows(index, sort, filter) {
  const want = filter.trim().replace(/^#/, "").toLowerCase();
  const shown = /* @__PURE__ */ new Set();
  for (const key of index.keys()) {
    if (!key.includes(want)) continue;
    for (let k = key; k && !shown.has(k); k = parentOf(k)) shown.add(k);
  }
  const children = /* @__PURE__ */ new Map();
  for (const key of shown) {
    const list = children.get(parentOf(key));
    if (list) list.push(index.get(key));
    else children.set(parentOf(key), [index.get(key)]);
  }
  const byName = (a, b) => a.key.localeCompare(b.key);
  const order = sort === "name" ? byName : (a, b) => b.notes.length - a.notes.length || byName(a, b);
  const out = [];
  const walk = (parent, depth) => {
    for (const tag of (children.get(parent) ?? []).sort(order)) {
      out.push({ tag, depth });
      walk(tag.key, depth + 1);
    }
  };
  walk("", 0);
  return out;
}

// src/view.ts
var VIEW_TYPE = "tag";
var PAGE = 100;
var TagsView = class extends import_obsidian3.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
    this.navigation = false;
  }
  host;
  tag = "";
  filter = "";
  limit = PAGE;
  drawn = "";
  reading = 0;
  list = null;
  search = null;
  sortButton = null;
  /** The open row is scrolled into view at the next draw. */
  reveal = false;
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "Tags";
  }
  getIcon() {
    return "tags";
  }
  getState() {
    return { tag: this.tag };
  }
  async setState(state, result) {
    const tag = state?.tag;
    if (typeof tag === "string" && tag.toLowerCase() !== this.tag) {
      this.tag = tag.toLowerCase();
      this.limit = PAGE;
      result.history = true;
      await this.draw();
    }
  }
  async onOpen() {
    const el = this.contentEl;
    el.empty();
    el.addClass("tags-view");
    const head = el.createDiv({ cls: "tags-head" });
    this.search = import_helenite.ui.searchInput(head, {
      placeholder: "Filter tags",
      onSearch: (q) => {
        this.filter = q;
        void this.draw();
      }
    });
    this.search.setAttribute("aria-label", "Filter tags");
    this.sortButton = import_helenite.ui.button(head, { variant: "icon", icon: "arrow-down-wide-narrow", label: "Sort", onClick: () => this.host.toggleSort() });
    this.list = el.createDiv({ cls: "tags-list" });
    await this.draw();
  }
  /** Brings the open tag into view, with no filter hiding it. */
  async showOpen() {
    if (this.filter && this.search) this.search.value = this.filter = "";
    this.reveal = true;
    this.drawn = "";
    await this.draw();
  }
  /** Redraws the rows when what they show has changed, keeping the scroll and the keyboard's place. */
  async draw() {
    const list = this.list;
    if (!list) return;
    const reading = ++this.reading;
    const index = this.host.index();
    const sort = this.host.sort();
    const shown = rows(index, sort, this.filter);
    const open = shown.some((r) => r.tag.key === this.tag) ? index.get(this.tag) : null;
    const notes = open?.notes.slice(0, this.limit) ?? [];
    const texts = await this.host.lines(notes);
    if (reading !== this.reading) return;
    const now = JSON.stringify([sort, this.filter, this.tag, this.limit, shown.map((r) => [r.tag.name, r.tag.notes.length]), notes, texts]);
    if (now === this.drawn) return;
    this.drawn = now;
    const label = sort === "count" ? "Sort: most used first" : "Sort: A to Z";
    this.sortButton.el.setAttribute("aria-label", label);
    (0, import_obsidian3.setIcon)(this.sortButton.el, sort === "count" ? "arrow-down-wide-narrow" : "arrow-down-a-z");
    const scroll = list.scrollTop;
    const focusables = () => Array.from(list.querySelectorAll(".hel-list-row, button"));
    const focused = focusables().indexOf(list.ownerDocument.activeElement);
    list.empty();
    let openRow = null;
    if (!shown.length) import_helenite.ui.emptyState(list, index.size ? "No tags match." : "No tags yet. Type # and a word in a note.");
    for (const { tag, depth } of shown) {
      const isOpen = tag === open;
      const row = import_helenite.ui.listRow(list, {
        title: `#${tag.name}`,
        icon: isOpen ? "chevron-down" : "chevron-right",
        meta: String(tag.notes.length),
        active: isOpen,
        onClick: () => void this.go(isOpen ? "" : tag.key)
      });
      row.setAttribute("aria-expanded", String(isOpen));
      row.style.setProperty("--tags-depth", String(depth));
      if (!isOpen) continue;
      openRow = row;
      notes.forEach((note, i) => {
        const sub = note.lines.length ? texts[i] || void 0 : "In properties";
        const item = import_helenite.ui.listRow(list, { title: note.name, sub, tooltip: sub ? `${note.name}
${sub}` : note.name, onClick: (e) => void this.host.openNote(note, e) });
        item.style.setProperty("--tags-depth", String(depth + 1));
        item.addClass("tags-note");
      });
      const left = tag.notes.length - notes.length;
      if (left > 0) {
        import_helenite.ui.button(list, {
          text: `${left} more`,
          icon: "chevron-down",
          onClick: () => {
            this.limit += PAGE;
            void this.draw();
          }
        });
      }
    }
    list.scrollTop = scroll;
    if (focused >= 0) {
      const next = focusables();
      next[Math.min(focused, next.length - 1)]?.focus({ preventScroll: true });
    }
    if (this.reveal && openRow) {
      this.reveal = false;
      openRow.scrollIntoView({ block: "nearest" });
    }
  }
  async go(tag) {
    await this.leaf.setViewState({ type: VIEW_TYPE, state: { tag }, active: true });
  }
};

// src/main.ts
var TagsPlugin = class extends import_obsidian4.Plugin {
  cached = null;
  order = "count";
  async onload() {
    this.order = (await this.loadData())?.sort === "name" ? "name" : "count";
    this.registerView(VIEW_TYPE, (leaf) => new TagsView(leaf, this));
    this.addCommand({ id: "show", name: "Show", icon: "tags", callback: () => void this.openPane() });
    this.registerEditorSuggest(new TagSuggest(this.app, () => this.index()));
    const show = (tag) => void this.showTag(tag);
    this.registerEditorExtension(editorClicks(show));
    const click = renderedClick(show);
    this.registerDomEvent(document, "click", click);
    this.registerEvent(this.app.workspace.on("window-open", (_w, win) => this.registerDomEvent(win.document, "click", click)));
    const redraw = (0, import_obsidian4.debounce)(() => this.redraw(), 400, false);
    this.register(() => redraw.cancel());
    const stale = () => {
      this.cached = null;
      redraw();
    };
    const { metadataCache, vault, workspace } = this.app;
    this.registerEvent(metadataCache.on("changed", stale));
    this.registerEvent(metadataCache.on("deleted", stale));
    this.registerEvent(metadataCache.on("resolved", stale));
    this.registerEvent(vault.on("rename", stale));
    this.registerEvent(vault.on("delete", stale));
    workspace.onLayoutReady(stale);
  }
  index() {
    return this.cached ??= buildIndex(
      this.app.vault.getMarkdownFiles().map((f) => ({ path: f.path, name: f.basename, mtime: f.stat.mtime, cache: this.app.metadataCache.getFileCache(f) }))
    );
  }
  sort() {
    return this.order;
  }
  toggleSort() {
    this.order = this.order === "count" ? "name" : "count";
    void this.saveData({ sort: this.order });
    this.redraw();
  }
  redraw() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof TagsView) void leaf.view.draw();
  }
  async lines(notes) {
    return Promise.all(
      notes.map(async (note) => {
        const file = this.app.vault.getAbstractFileByPath(note.path);
        if (!(file instanceof import_obsidian4.TFile) || !note.lines.length) return "";
        const text = await this.app.vault.cachedRead(file).catch(() => "");
        return lineText(text.split("\n")[note.lines[0]] ?? "");
      })
    );
  }
  async openNote(note, e) {
    const file = this.app.vault.getAbstractFileByPath(note.path);
    if (!(file instanceof import_obsidian4.TFile)) return;
    const leaf = this.app.workspace.getLeaf(import_obsidian4.Keymap.isModEvent(e));
    const line = note.lines[0];
    await leaf.openFile(file, { eState: line === void 0 ? { scroll: 0 } : { line } });
  }
  async openPane() {
    return this.app.workspace.ensureSideLeaf(VIEW_TYPE, "right", { active: true, reveal: true });
  }
  /** Opens the pane at a tag. */
  async showTag(tag) {
    const leaf = await this.openPane();
    if (!(leaf?.view instanceof TagsView)) return;
    await leaf.setViewState({ type: VIEW_TYPE, state: { tag: tag.replace(/^#/, "").toLowerCase() }, active: true });
    if (leaf.view instanceof TagsView) await leaf.view.showOpen();
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2NsaWNrcy50cyIsICIuLi9zcmMvbGluZS50cyIsICIuLi9zcmMvaW5kZXgudHMiLCAiLi4vc3JjL3N1Z2dlc3QudHMiLCAiLi4vLi4vbGluay1zdWdnZXN0aW9ucy9zcmMvdHJpZ2dlci50cyIsICIuLi9zcmMvcXVlcnkudHMiLCAiLi4vc3JjL3ZpZXcudHMiLCAiLi4vc3JjL3RyZWUudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFRhZ3M6IGEgcGFuZSB3aXRoIHlvdXIgdGFncyBhbmQgdGhlaXIgbm90ZXMsIHRhZ3MgeW91IGNhbiBjbGljaywgYW5kIHN1Z2dlc3Rpb25zIGFzIHlvdSB0eXBlIGAjYC5cbmltcG9ydCB7IEtleW1hcCwgUGx1Z2luLCBURmlsZSwgZGVib3VuY2UsIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IGVkaXRvckNsaWNrcywgcmVuZGVyZWRDbGljayB9IGZyb20gJy4vY2xpY2tzJztcbmltcG9ydCB7IGJ1aWxkSW5kZXgsIHR5cGUgVGFnSW5kZXgsIHR5cGUgVGFnZ2VkTm90ZSB9IGZyb20gJy4vaW5kZXgnO1xuaW1wb3J0IHsgbGluZVRleHQgfSBmcm9tICcuL2xpbmUnO1xuaW1wb3J0IHsgVGFnU3VnZ2VzdCB9IGZyb20gJy4vc3VnZ2VzdCc7XG5pbXBvcnQgdHlwZSB7IFNvcnQgfSBmcm9tICcuL3RyZWUnO1xuaW1wb3J0IHsgVGFnc1ZpZXcsIFZJRVdfVFlQRSwgdHlwZSBUYWdzSG9zdCB9IGZyb20gJy4vdmlldyc7XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIFRhZ3NQbHVnaW4gZXh0ZW5kcyBQbHVnaW4gaW1wbGVtZW50cyBUYWdzSG9zdCB7XG4gIHByaXZhdGUgY2FjaGVkOiBUYWdJbmRleCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIG9yZGVyOiBTb3J0ID0gJ2NvdW50JztcblxuICBhc3luYyBvbmxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5vcmRlciA9ICgoYXdhaXQgdGhpcy5sb2FkRGF0YSgpKSBhcyB7IHNvcnQ/OiBTb3J0IH0gfCBudWxsKT8uc29ydCA9PT0gJ25hbWUnID8gJ25hbWUnIDogJ2NvdW50JztcbiAgICB0aGlzLnJlZ2lzdGVyVmlldyhWSUVXX1RZUEUsIChsZWFmOiBXb3Jrc3BhY2VMZWFmKSA9PiBuZXcgVGFnc1ZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnc2hvdycsIG5hbWU6ICdTaG93JywgaWNvbjogJ3RhZ3MnLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLm9wZW5QYW5lKCkgfSk7XG4gICAgdGhpcy5yZWdpc3RlckVkaXRvclN1Z2dlc3QobmV3IFRhZ1N1Z2dlc3QodGhpcy5hcHAsICgpID0+IHRoaXMuaW5kZXgoKSkpO1xuXG4gICAgY29uc3Qgc2hvdyA9ICh0YWc6IHN0cmluZykgPT4gdm9pZCB0aGlzLnNob3dUYWcodGFnKTtcbiAgICB0aGlzLnJlZ2lzdGVyRWRpdG9yRXh0ZW5zaW9uKGVkaXRvckNsaWNrcyhzaG93KSk7XG4gICAgY29uc3QgY2xpY2sgPSByZW5kZXJlZENsaWNrKHNob3cpO1xuICAgIHRoaXMucmVnaXN0ZXJEb21FdmVudChkb2N1bWVudCwgJ2NsaWNrJywgY2xpY2spO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh0aGlzLmFwcC53b3Jrc3BhY2Uub24oJ3dpbmRvdy1vcGVuJywgKF93LCB3aW4pID0+IHRoaXMucmVnaXN0ZXJEb21FdmVudCh3aW4uZG9jdW1lbnQsICdjbGljaycsIGNsaWNrKSkpO1xuXG4gICAgY29uc3QgcmVkcmF3ID0gZGVib3VuY2UoKCkgPT4gdGhpcy5yZWRyYXcoKSwgNDAwLCBmYWxzZSk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiByZWRyYXcuY2FuY2VsKCkpO1xuICAgIGNvbnN0IHN0YWxlID0gKCkgPT4ge1xuICAgICAgdGhpcy5jYWNoZWQgPSBudWxsO1xuICAgICAgcmVkcmF3KCk7XG4gICAgfTtcbiAgICBjb25zdCB7IG1ldGFkYXRhQ2FjaGUsIHZhdWx0LCB3b3Jrc3BhY2UgfSA9IHRoaXMuYXBwO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudChtZXRhZGF0YUNhY2hlLm9uKCdjaGFuZ2VkJywgc3RhbGUpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQobWV0YWRhdGFDYWNoZS5vbignZGVsZXRlZCcsIHN0YWxlKSk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KG1ldGFkYXRhQ2FjaGUub24oJ3Jlc29sdmVkJywgc3RhbGUpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodmF1bHQub24oJ3JlbmFtZScsIHN0YWxlKSk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHZhdWx0Lm9uKCdkZWxldGUnLCBzdGFsZSkpO1xuICAgIHdvcmtzcGFjZS5vbkxheW91dFJlYWR5KHN0YWxlKTtcbiAgfVxuXG4gIGluZGV4KCk6IFRhZ0luZGV4IHtcbiAgICByZXR1cm4gKHRoaXMuY2FjaGVkID8/PSBidWlsZEluZGV4KFxuICAgICAgdGhpcy5hcHAudmF1bHQuZ2V0TWFya2Rvd25GaWxlcygpLm1hcCgoZikgPT4gKHsgcGF0aDogZi5wYXRoLCBuYW1lOiBmLmJhc2VuYW1lLCBtdGltZTogZi5zdGF0Lm10aW1lLCBjYWNoZTogdGhpcy5hcHAubWV0YWRhdGFDYWNoZS5nZXRGaWxlQ2FjaGUoZikgfSkpLFxuICAgICkpO1xuICB9XG5cbiAgc29ydCgpOiBTb3J0IHtcbiAgICByZXR1cm4gdGhpcy5vcmRlcjtcbiAgfVxuXG4gIHRvZ2dsZVNvcnQoKTogdm9pZCB7XG4gICAgdGhpcy5vcmRlciA9IHRoaXMub3JkZXIgPT09ICdjb3VudCcgPyAnbmFtZScgOiAnY291bnQnO1xuICAgIHZvaWQgdGhpcy5zYXZlRGF0YSh7IHNvcnQ6IHRoaXMub3JkZXIgfSk7XG4gICAgdGhpcy5yZWRyYXcoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVkcmF3KCk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfVFlQRSkpIGlmIChsZWFmLnZpZXcgaW5zdGFuY2VvZiBUYWdzVmlldykgdm9pZCBsZWFmLnZpZXcuZHJhdygpO1xuICB9XG5cbiAgYXN5bmMgbGluZXMobm90ZXM6IHJlYWRvbmx5IFRhZ2dlZE5vdGVbXSk6IFByb21pc2U8c3RyaW5nW10+IHtcbiAgICByZXR1cm4gUHJvbWlzZS5hbGwoXG4gICAgICBub3Rlcy5tYXAoYXN5bmMgKG5vdGUpID0+IHtcbiAgICAgICAgY29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChub3RlLnBhdGgpO1xuICAgICAgICBpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpIHx8ICFub3RlLmxpbmVzLmxlbmd0aCkgcmV0dXJuICcnO1xuICAgICAgICBjb25zdCB0ZXh0ID0gYXdhaXQgdGhpcy5hcHAudmF1bHQuY2FjaGVkUmVhZChmaWxlKS5jYXRjaCgoKSA9PiAnJyk7XG4gICAgICAgIHJldHVybiBsaW5lVGV4dCh0ZXh0LnNwbGl0KCdcXG4nKVtub3RlLmxpbmVzWzBdIV0gPz8gJycpO1xuICAgICAgfSksXG4gICAgKTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5Ob3RlKG5vdGU6IFRhZ2dlZE5vdGUsIGU6IE1vdXNlRXZlbnQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKG5vdGUucGF0aCk7XG4gICAgaWYgKCEoZmlsZSBpbnN0YW5jZW9mIFRGaWxlKSkgcmV0dXJuO1xuICAgIGNvbnN0IGxlYWYgPSB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhZihLZXltYXAuaXNNb2RFdmVudChlKSk7XG4gICAgLy8gQSB0YWcgaW4gdGhlIHByb3BlcnRpZXMgb3BlbnMgdGhlIG5vdGUgYXQgaXRzIHRvcC5cbiAgICAvLyBgbGluZWAgd291bGQgc2Nyb2xsIHBhc3QgdGhlIHRpdGxlIGFuZCB0aGUgcHJvcGVydGllcywgc28gYSBub3RlIHdpdGhvdXQgb25lIGlzIHNjcm9sbGVkIHRvIGl0cyB0b3AuXG4gICAgY29uc3QgbGluZSA9IG5vdGUubGluZXNbMF07XG4gICAgYXdhaXQgbGVhZi5vcGVuRmlsZShmaWxlLCB7IGVTdGF0ZTogbGluZSA9PT0gdW5kZWZpbmVkID8geyBzY3JvbGw6IDAgfSA6IHsgbGluZSB9IH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBvcGVuUGFuZSgpOiBQcm9taXNlPFdvcmtzcGFjZUxlYWYgfCBudWxsPiB7XG4gICAgcmV0dXJuIHRoaXMuYXBwLndvcmtzcGFjZS5lbnN1cmVTaWRlTGVhZihWSUVXX1RZUEUsICdyaWdodCcsIHsgYWN0aXZlOiB0cnVlLCByZXZlYWw6IHRydWUgfSk7XG4gIH1cblxuICAvKiogT3BlbnMgdGhlIHBhbmUgYXQgYSB0YWcuICovXG4gIGFzeW5jIHNob3dUYWcodGFnOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBsZWFmID0gYXdhaXQgdGhpcy5vcGVuUGFuZSgpO1xuICAgIGlmICghKGxlYWY/LnZpZXcgaW5zdGFuY2VvZiBUYWdzVmlldykpIHJldHVybjtcbiAgICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfVFlQRSwgc3RhdGU6IHsgdGFnOiB0YWcucmVwbGFjZSgvXiMvLCAnJykudG9Mb3dlckNhc2UoKSB9LCBhY3RpdmU6IHRydWUgfSk7XG4gICAgaWYgKGxlYWYudmlldyBpbnN0YW5jZW9mIFRhZ3NWaWV3KSBhd2FpdCBsZWFmLnZpZXcuc2hvd09wZW4oKTtcbiAgfVxufVxuIiwgIi8vIEEgY2xpY2sgb24gYSB0YWc6IGluIFJlYWRpbmcgdmlldywgaW4gTGl2ZSBQcmV2aWV3LCBhbmQgd2l0aCBDbWQgKEN0cmwgZWxzZXdoZXJlKSBpbiBTb3VyY2UgbW9kZS5cbmltcG9ydCB0eXBlIHsgRXh0ZW5zaW9uIH0gZnJvbSAnQGNvZGVtaXJyb3Ivc3RhdGUnO1xuaW1wb3J0IHsgRWRpdG9yVmlldyB9IGZyb20gJ0Bjb2RlbWlycm9yL3ZpZXcnO1xuaW1wb3J0IHsgZWRpdG9yTGl2ZVByZXZpZXdGaWVsZCwgS2V5bWFwLCBQbGF0Zm9ybSB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHRhZ0F0IH0gZnJvbSAnLi9saW5lJztcblxuLyoqIEhvdyBmYXIgdGhlIHBvaW50ZXIgbW92ZXMgd2l0aCB0aGUgYnV0dG9uIGRvd24gYmVmb3JlIHRoZSBwcmVzcyBpcyBhIGRyYWcuICovXG5jb25zdCBEUkFHID0gNDtcblxudHlwZSBTaG93ID0gKHRhZzogc3RyaW5nKSA9PiB2b2lkO1xuXG4vKiogRm9yIGEgZG9jdW1lbnQgd2l0aCByZW5kZXJlZCBub3Rlcy4gQSBkcmFnIG9yIFNoaWZ0K2NsaWNrIHNlbGVjdHMgdGV4dCBhbmQgaXMgbGVmdCBhbG9uZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZW5kZXJlZENsaWNrKHNob3c6IFNob3cpOiAoZTogTW91c2VFdmVudCkgPT4gdm9pZCB7XG4gIHJldHVybiAoZSkgPT4ge1xuICAgIGNvbnN0IGxpbmsgPSAoZS50YXJnZXQgYXMgRWxlbWVudCB8IG51bGwpPy5jbG9zZXN0Py4oJ2EudGFnJyk7XG4gICAgaWYgKCFsaW5rIHx8IGUuYnV0dG9uICE9PSAwIHx8IGUuc2hpZnRLZXkgfHwgZS5hbHRLZXkpIHJldHVybjtcbiAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgY29uc3Qgc2VsZWN0aW9uID0gbGluay5vd25lckRvY3VtZW50LmdldFNlbGVjdGlvbigpO1xuICAgIGlmIChzZWxlY3Rpb24gJiYgIXNlbGVjdGlvbi5pc0NvbGxhcHNlZCAmJiBzZWxlY3Rpb24uY29udGFpbnNOb2RlKGxpbmssIHRydWUpKSByZXR1cm47XG4gICAgY29uc3QgdGFnID0gbGluay50ZXh0Q29udGVudD8udHJpbSgpO1xuICAgIGlmICh0YWcpIHNob3codGFnKTtcbiAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGVkaXRvckNsaWNrcyhzaG93OiBTaG93KTogRXh0ZW5zaW9uIHtcbiAgaW50ZXJmYWNlIFByZXNzIHsgdGFnOiBzdHJpbmc7IHg6IG51bWJlcjsgeTogbnVtYmVyOyBhbmNob3I6IG51bWJlcjsgZHJhZ2dlZDogYm9vbGVhbiB9XG4gIGNvbnN0IHByZXNzZXMgPSBuZXcgV2Vha01hcDxFZGl0b3JWaWV3LCBQcmVzcz4oKTtcblxuICBmdW5jdGlvbiB0YWdVbmRlcih2aWV3OiBFZGl0b3JWaWV3LCBlOiBNb3VzZUV2ZW50KTogeyB0YWc6IHN0cmluZzsgZnJvbTogbnVtYmVyOyB0bzogbnVtYmVyIH0gfCBudWxsIHtcbiAgICBjb25zdCBlbCA9IChlLnRhcmdldCBhcyBFbGVtZW50IHwgbnVsbCk/LmNsb3Nlc3Q/LignLmNtLWhhc2h0YWcnKTtcbiAgICBpZiAoIWVsIHx8ICF2aWV3LmNvbnRlbnRET00uY29udGFpbnMoZWwpKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBwb3MgPSB2aWV3LnBvc0F0RE9NKGVsKTtcbiAgICBjb25zdCBsaW5lID0gdmlldy5zdGF0ZS5kb2MubGluZUF0KHBvcyk7XG4gICAgY29uc3QgZm91bmQgPSB0YWdBdChsaW5lLnRleHQsIHBvcyAtIGxpbmUuZnJvbSk7XG4gICAgcmV0dXJuIGZvdW5kICYmIHsgdGFnOiBmb3VuZC50YWcsIGZyb206IGxpbmUuZnJvbSArIGZvdW5kLmZyb20sIHRvOiBsaW5lLmZyb20gKyBmb3VuZC50byB9O1xuICB9XG5cbiAgLyoqIFdoZXRoZXIgYSBjbGljayB0aGVyZSBvcGVucyB0aGUgcGFuZSwgcmF0aGVyIHRoYW4gbW92aW5nIHRoZSBjdXJzb3IuICovXG4gIGZ1bmN0aW9uIG9wZW5zKHZpZXc6IEVkaXRvclZpZXcsIGU6IE1vdXNlRXZlbnQsIGhpdDogeyBmcm9tOiBudW1iZXI7IHRvOiBudW1iZXIgfSk6IGJvb2xlYW4ge1xuICAgIGlmIChlLmJ1dHRvbiAhPT0gMCkgcmV0dXJuIGZhbHNlO1xuICAgIGlmIChLZXltYXAuaXNNb2RFdmVudChlKSkgcmV0dXJuIHRydWU7XG4gICAgLy8gU2hpZnQgYWxvbmUgZXh0ZW5kcyB0aGUgc2VsZWN0aW9uLCBhbmQgQ3RybCtjbGljayBvbiBhIE1hYyBhc2tzIGZvciB0aGUgbWVudS5cbiAgICBpZiAoZS5zaGlmdEtleSB8fCBlLmFsdEtleSB8fCBlLm1ldGFLZXkgfHwgKFBsYXRmb3JtLmlzTWFjT1MgJiYgZS5jdHJsS2V5KSkgcmV0dXJuIGZhbHNlO1xuICAgIGlmICghdmlldy5zdGF0ZS5maWVsZChlZGl0b3JMaXZlUHJldmlld0ZpZWxkLCBmYWxzZSkpIHJldHVybiBmYWxzZTtcbiAgICAvLyBXaXRoIHRoZSBjdXJzb3IgaW4gaXQsIHRoZSB0YWcgaXMgYmVpbmcgZWRpdGVkLlxuICAgIHJldHVybiAhdmlldy5zdGF0ZS5zZWxlY3Rpb24ucmFuZ2VzLnNvbWUoKHIpID0+IHIuZnJvbSA8PSBoaXQudG8gJiYgci50byA+PSBoaXQuZnJvbSk7XG4gIH1cblxuICAvKiogU2VsZWN0cyBmcm9tIHdoZXJlIHRoZSBwcmVzcyB3YXMsIHdoaWNoIHRoZSBlZGl0b3IgY2Fubm90IGRvIGZvciBhIHByZXNzIGl0IG5ldmVyIHNhdy4gKi9cbiAgZnVuY3Rpb24gZm9sbG93KHZpZXc6IEVkaXRvclZpZXcsIHByZXNzOiBQcmVzcyk6IHZvaWQge1xuICAgIGNvbnN0IGRvYyA9IHZpZXcuZG9tLm93bmVyRG9jdW1lbnQ7XG4gICAgY29uc3QgbW92ZSA9IChlOiBNb3VzZUV2ZW50KSA9PiB7XG4gICAgICBpZiAoIShlLmJ1dHRvbnMgJiAxKSkgcmV0dXJuIHN0b3AoKTtcbiAgICAgIGlmICghcHJlc3MuZHJhZ2dlZCAmJiBNYXRoLmh5cG90KGUuY2xpZW50WCAtIHByZXNzLngsIGUuY2xpZW50WSAtIHByZXNzLnkpIDwgRFJBRykgcmV0dXJuO1xuICAgICAgcHJlc3MuZHJhZ2dlZCA9IHRydWU7XG4gICAgICB2aWV3LmRpc3BhdGNoKHsgc2VsZWN0aW9uOiB7IGFuY2hvcjogcHJlc3MuYW5jaG9yLCBoZWFkOiB2aWV3LnBvc0F0Q29vcmRzKHsgeDogZS5jbGllbnRYLCB5OiBlLmNsaWVudFkgfSwgZmFsc2UpIH0sIHNjcm9sbEludG9WaWV3OiB0cnVlLCB1c2VyRXZlbnQ6ICdzZWxlY3QucG9pbnRlcicgfSk7XG4gICAgICB2aWV3LmZvY3VzKCk7XG4gICAgfTtcbiAgICBjb25zdCBzdG9wID0gKCkgPT4ge1xuICAgICAgZG9jLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ21vdXNlbW92ZScsIG1vdmUpO1xuICAgICAgZG9jLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ21vdXNldXAnLCBzdG9wKTtcbiAgICB9O1xuICAgIGRvYy5hZGRFdmVudExpc3RlbmVyKCdtb3VzZW1vdmUnLCBtb3ZlKTtcbiAgICBkb2MuYWRkRXZlbnRMaXN0ZW5lcignbW91c2V1cCcsIHN0b3ApO1xuICB9XG5cbiAgcmV0dXJuIEVkaXRvclZpZXcuZG9tRXZlbnRIYW5kbGVycyh7XG4gICAgbW91c2Vkb3duKGUsIHZpZXcpIHtcbiAgICAgIHByZXNzZXMuZGVsZXRlKHZpZXcpO1xuICAgICAgY29uc3QgaGl0ID0gdGFnVW5kZXIodmlldywgZSk7XG4gICAgICBpZiAoIWhpdCB8fCAhb3BlbnModmlldywgZSwgaGl0KSkgcmV0dXJuIGZhbHNlO1xuICAgICAgY29uc3QgcHJlc3MgPSB7IHRhZzogaGl0LnRhZywgeDogZS5jbGllbnRYLCB5OiBlLmNsaWVudFksIGFuY2hvcjogdmlldy5wb3NBdENvb3Jkcyh7IHg6IGUuY2xpZW50WCwgeTogZS5jbGllbnRZIH0sIGZhbHNlKSwgZHJhZ2dlZDogZmFsc2UgfTtcbiAgICAgIHByZXNzZXMuc2V0KHZpZXcsIHByZXNzKTtcbiAgICAgIGZvbGxvdyh2aWV3LCBwcmVzcyk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9LFxuICAgIGNsaWNrKGUsIHZpZXcpIHtcbiAgICAgIGNvbnN0IHByZXNzID0gcHJlc3Nlcy5nZXQodmlldyk7XG4gICAgICBwcmVzc2VzLmRlbGV0ZSh2aWV3KTtcbiAgICAgIGlmICghcHJlc3MpIHJldHVybiBmYWxzZTtcbiAgICAgIGlmICghcHJlc3MuZHJhZ2dlZCAmJiB0YWdVbmRlcih2aWV3LCBlKT8udGFnID09PSBwcmVzcy50YWcpIHNob3cocHJlc3MudGFnKTtcbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH0sXG4gIH0pO1xufVxuIiwgIi8vIFRleHQgb2YgYSBsaW5lLCBhcyBhIG5vdGUncyByb3cgYW5kIGEgY2xpY2sgaW4gdGhlIGVkaXRvciByZWFkIGl0LiBQdXJlLlxuXG4vKiogQSBsaW5lIHdpdGhvdXQgdGhlIG1hcmtzIHRoYXQgb25seSBzaGFwZSBpdCwgc28gYSByb3cgcmVhZHMgYXMgd29yZHMuICovXG5leHBvcnQgZnVuY3Rpb24gbGluZVRleHQobGluZTogc3RyaW5nKTogc3RyaW5nIHtcbiAgcmV0dXJuIGxpbmUucmVwbGFjZSgvXlxccyooPzo+XFxzKikqKD86I3sxLDZ9XFxzK3woPzpbLSorXXxcXGQrWy4pXSlcXHMrKD86XFxbLlxcXVxccyspPyk/LywgJycpLnRyaW0oKTtcbn1cblxuLyoqIFRoZSB0YWcgdGhhdCBjb3ZlcnMgY29sdW1uIGBjaGAsIHdpdGggaXRzIGAjYCwgYW5kIHdoZXJlIGl0IGlzIG9uIHRoZSBsaW5lLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHRhZ0F0KGxpbmU6IHN0cmluZywgY2g6IG51bWJlcik6IHsgdGFnOiBzdHJpbmc7IGZyb206IG51bWJlcjsgdG86IG51bWJlciB9IHwgbnVsbCB7XG4gIGZvciAoY29uc3QgbSBvZiBsaW5lLm1hdGNoQWxsKC8jW1xccHtMfVxccHtNfVxccHtOfV9cXC0vXSsvZ3UpKSB7XG4gICAgY29uc3QgZnJvbSA9IG0uaW5kZXg7XG4gICAgY29uc3QgdG8gPSBmcm9tICsgbVswXS5sZW5ndGg7XG4gICAgaWYgKGNoID49IGZyb20gJiYgY2ggPCB0bykgcmV0dXJuIHsgdGFnOiBtWzBdLCBmcm9tLCB0byB9O1xuICB9XG4gIHJldHVybiBudWxsO1xufVxuIiwgIi8vIFdoaWNoIG5vdGVzIGNhcnJ5IHdoaWNoIHRhZy4gUHVyZTogaXQgcmVhZHMgcGxhaW4gZGF0YSBzaGFwZWQgYXMgYG1ldGFkYXRhQ2FjaGVgIGdpdmVzIGl0LlxuXG5leHBvcnQgaW50ZXJmYWNlIE5vdGVJbnB1dCB7XG4gIHBhdGg6IHN0cmluZztcbiAgbmFtZTogc3RyaW5nO1xuICBtdGltZTogbnVtYmVyO1xuICBjYWNoZToge1xuICAgIHRhZ3M/OiB7IHRhZzogc3RyaW5nOyBwb3NpdGlvbjogeyBzdGFydDogeyBsaW5lOiBudW1iZXIgfSB9IH1bXTtcbiAgICBmcm9udG1hdHRlcj86IFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICB9IHwgbnVsbDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBUYWdnZWROb3RlIHtcbiAgcGF0aDogc3RyaW5nO1xuICBuYW1lOiBzdHJpbmc7XG4gIG10aW1lOiBudW1iZXI7XG4gIC8qKiBUaGUgbGluZXMgb2YgdGhlIHRleHQgd2l0aCB0aGUgdGFnLCBmaXJzdCBmaXJzdC4gRW1wdHkgd2hlbiBvbmx5IHRoZSBwcm9wZXJ0aWVzIG5hbWUgaXQuICovXG4gIGxpbmVzOiBudW1iZXJbXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBUYWcge1xuICAvKiogTG93ZXIgY2FzZSwgd2l0aG91dCBgI2A6IGAjVHJpcGAgYW5kIGAjdHJpcGAgYXJlIG9uZSB0YWcuICovXG4gIGtleTogc3RyaW5nO1xuICAvKiogQXMgZmlyc3Qgd3JpdHRlbi4gKi9cbiAgbmFtZTogc3RyaW5nO1xuICAvKiogVGhlIG5vdGVzIHdpdGggdGhpcyB0YWcgb3Igb25lIHVuZGVyIGl0LCBlYWNoIG9uY2UsIG5ld2VzdCBmaXJzdC4gKi9cbiAgbm90ZXM6IFRhZ2dlZE5vdGVbXTtcbn1cblxuZXhwb3J0IHR5cGUgVGFnSW5kZXggPSBNYXA8c3RyaW5nLCBUYWc+O1xuXG4vKiogQWdlbnRzJyBzZXNzaW9uIG5vdGVzIGFyZSBub3QgdGhlIHVzZXIncyBvd24uICovXG5jb25zdCBza2lwcGVkID0gKHBhdGg6IHN0cmluZykgPT4gcGF0aC5zdGFydHNXaXRoKCdDaGF0cy8nKTtcblxuLyoqIEEgdGFnIGFzIHdyaXR0ZW4gaW4gdGV4dCBvciBpbiBhIHByb3BlcnR5LCB3aXRob3V0IGAjYCBhbmQgc3RyYXkgc2xhc2hlczsgJycgd2hlbiBpdCBpcyBubyB0YWcuICovXG5mdW5jdGlvbiBjbGVhbihyYXc6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IG5hbWUgPSByYXcudHJpbSgpLnJlcGxhY2UoL14jLywgJycpLnNwbGl0KCcvJykuZmlsdGVyKEJvb2xlYW4pLmpvaW4oJy8nKTtcbiAgcmV0dXJuICFuYW1lIHx8IC9cXHMvLnRlc3QobmFtZSkgfHwgL15bXFxkL10rJC8udGVzdChuYW1lKSA/ICcnIDogbmFtZTtcbn1cblxuLyoqIGB0YWdzYCBhbmQgYHRhZ2AsIGFzIGEgbGlzdCBvciBvbiBvbmUgbGluZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwcm9wZXJ0eVRhZ3MoZnJvbnRtYXR0ZXI6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5kZWZpbmVkKTogc3RyaW5nW10ge1xuICByZXR1cm4gT2JqZWN0LmVudHJpZXMoZnJvbnRtYXR0ZXIgPz8ge30pXG4gICAgLmZpbHRlcigoW2tleV0pID0+IC9edGFncz8kL2kudGVzdChrZXkpKVxuICAgIC5mbGF0TWFwKChbLCB2XSkgPT4gKEFycmF5LmlzQXJyYXkodikgPyB2IDogdHlwZW9mIHYgPT09ICdzdHJpbmcnID8gdi5zcGxpdCgvWyxcXHNdKy8pIDogW10pKVxuICAgIC5maWx0ZXIoKHQpOiB0IGlzIHN0cmluZyA9PiB0eXBlb2YgdCA9PT0gJ3N0cmluZycpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gYnVpbGRJbmRleChub3RlczogcmVhZG9ubHkgTm90ZUlucHV0W10pOiBUYWdJbmRleCB7XG4gIGNvbnN0IGZvdW5kID0gbmV3IE1hcDxzdHJpbmcsIHsgbmFtZTogc3RyaW5nOyBub3RlczogTWFwPHN0cmluZywgVGFnZ2VkTm90ZT4gfT4oKTtcbiAgY29uc3QgYWRkID0gKHJhdzogc3RyaW5nLCBub3RlOiBOb3RlSW5wdXQsIGxpbmU6IG51bWJlciB8IG51bGwpID0+IHtcbiAgICBjb25zdCBuYW1lID0gY2xlYW4ocmF3KTtcbiAgICBpZiAoIW5hbWUpIHJldHVybjtcbiAgICBjb25zdCBwYXJ0cyA9IG5hbWUuc3BsaXQoJy8nKTtcbiAgICAvLyBUaGUgdGFnIGl0c2VsZiBhbmQgZWFjaCBwYXJlbnQgb2YgaXQuXG4gICAgZm9yIChsZXQgbiA9IDE7IG4gPD0gcGFydHMubGVuZ3RoOyBuKyspIHtcbiAgICAgIGNvbnN0IHBhcnQgPSBwYXJ0cy5zbGljZSgwLCBuKS5qb2luKCcvJyk7XG4gICAgICBjb25zdCBrZXkgPSBwYXJ0LnRvTG93ZXJDYXNlKCk7XG4gICAgICBsZXQgdGFnID0gZm91bmQuZ2V0KGtleSk7XG4gICAgICBpZiAoIXRhZykgZm91bmQuc2V0KGtleSwgKHRhZyA9IHsgbmFtZTogcGFydCwgbm90ZXM6IG5ldyBNYXAoKSB9KSk7XG4gICAgICBsZXQgZW50cnkgPSB0YWcubm90ZXMuZ2V0KG5vdGUucGF0aCk7XG4gICAgICBpZiAoIWVudHJ5KSB0YWcubm90ZXMuc2V0KG5vdGUucGF0aCwgKGVudHJ5ID0geyBwYXRoOiBub3RlLnBhdGgsIG5hbWU6IG5vdGUubmFtZSwgbXRpbWU6IG5vdGUubXRpbWUsIGxpbmVzOiBbXSB9KSk7XG4gICAgICBpZiAobGluZSAhPT0gbnVsbCAmJiAhZW50cnkubGluZXMuaW5jbHVkZXMobGluZSkpIGVudHJ5LmxpbmVzLnB1c2gobGluZSk7XG4gICAgfVxuICB9O1xuICBmb3IgKGNvbnN0IG5vdGUgb2YgWy4uLm5vdGVzXS5zb3J0KChhLCBiKSA9PiBhLnBhdGgubG9jYWxlQ29tcGFyZShiLnBhdGgpKSkge1xuICAgIGlmIChza2lwcGVkKG5vdGUucGF0aCkgfHwgIW5vdGUuY2FjaGUpIGNvbnRpbnVlO1xuICAgIGZvciAoY29uc3QgdCBvZiBub3RlLmNhY2hlLnRhZ3MgPz8gW10pIGFkZCh0LnRhZywgbm90ZSwgdC5wb3NpdGlvbi5zdGFydC5saW5lKTtcbiAgICBmb3IgKGNvbnN0IHQgb2YgcHJvcGVydHlUYWdzKG5vdGUuY2FjaGUuZnJvbnRtYXR0ZXIpKSBhZGQodCwgbm90ZSwgbnVsbCk7XG4gIH1cbiAgY29uc3QgaW5kZXg6IFRhZ0luZGV4ID0gbmV3IE1hcCgpO1xuICBmb3IgKGNvbnN0IFtrZXksIHsgbmFtZSwgbm90ZXM6IGJ5UGF0aCB9XSBvZiBmb3VuZCkge1xuICAgIGNvbnN0IGxpc3QgPSBbLi4uYnlQYXRoLnZhbHVlcygpXS5zb3J0KChhLCBiKSA9PiBiLm10aW1lIC0gYS5tdGltZSB8fCBhLm5hbWUubG9jYWxlQ29tcGFyZShiLm5hbWUpKTtcbiAgICBmb3IgKGNvbnN0IG5vdGUgb2YgbGlzdCkgbm90ZS5saW5lcy5zb3J0KChhLCBiKSA9PiBhIC0gYik7XG4gICAgaW5kZXguc2V0KGtleSwgeyBrZXksIG5hbWUsIG5vdGVzOiBsaXN0IH0pO1xuICB9XG4gIHJldHVybiBpbmRleDtcbn1cbiIsICIvLyBUaGUgbGlzdCBhZnRlciBgI2A6IHRoZSB0YWdzIGFscmVhZHkgaW4gdXNlLlxuaW1wb3J0IHsgRWRpdG9yU3VnZ2VzdCwgdHlwZSBBcHAsIHR5cGUgRWRpdG9yLCB0eXBlIEVkaXRvclBvc2l0aW9uLCB0eXBlIEVkaXRvclN1Z2dlc3RDb250ZXh0LCB0eXBlIEVkaXRvclN1Z2dlc3RUcmlnZ2VySW5mbyB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgVGFnLCBUYWdJbmRleCB9IGZyb20gJy4vaW5kZXgnO1xuaW1wb3J0IHsgbWF0Y2hUYWdzLCBUQUdfQ0hBUiwgdGFnUXVlcnkgfSBmcm9tICcuL3F1ZXJ5JztcblxuZXhwb3J0IGNsYXNzIFRhZ1N1Z2dlc3QgZXh0ZW5kcyBFZGl0b3JTdWdnZXN0PFRhZz4ge1xuICBjb25zdHJ1Y3RvcihhcHA6IEFwcCwgcHJpdmF0ZSBpbmRleDogKCkgPT4gVGFnSW5kZXgpIHtcbiAgICBzdXBlcihhcHApO1xuICAgIHRoaXMubGltaXQgPSAzMDtcbiAgICAodGhpcyBhcyB1bmtub3duIGFzIHsgc3VnZ2VzdEVsPzogSFRNTEVsZW1lbnQgfSkuc3VnZ2VzdEVsPy5jbGFzc0xpc3QuYWRkKCd0YWctc3VnZ2VzdCcpO1xuICB9XG5cbiAgb25UcmlnZ2VyKGN1cnNvcjogRWRpdG9yUG9zaXRpb24sIGVkaXRvcjogRWRpdG9yKTogRWRpdG9yU3VnZ2VzdFRyaWdnZXJJbmZvIHwgbnVsbCB7XG4gICAgY29uc3QgcXVlcnkgPSB0YWdRdWVyeSgobikgPT4gZWRpdG9yLmdldExpbmUobiksIGN1cnNvci5saW5lLCBjdXJzb3IuY2gpO1xuICAgIHJldHVybiBxdWVyeSAmJiB7IHN0YXJ0OiB7IGxpbmU6IGN1cnNvci5saW5lLCBjaDogcXVlcnkuc3RhcnQgfSwgZW5kOiBjdXJzb3IsIHF1ZXJ5OiBxdWVyeS50ZXh0IH07XG4gIH1cblxuICBnZXRTdWdnZXN0aW9ucyhjb250ZXh0OiBFZGl0b3JTdWdnZXN0Q29udGV4dCk6IFRhZ1tdIHtcbiAgICByZXR1cm4gbWF0Y2hUYWdzKHRoaXMuaW5kZXgoKSwgY29udGV4dC5xdWVyeSwgeyBwYXRoOiBjb250ZXh0LmZpbGU/LnBhdGggPz8gJycsIGxpbmU6IGNvbnRleHQuc3RhcnQubGluZSB9KTtcbiAgfVxuXG4gIHJlbmRlclN1Z2dlc3Rpb24odGFnOiBUYWcsIGVsOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGVsLmNsYXNzTGlzdC5hZGQoJ21vZC1jb21wbGV4Jyk7XG4gICAgY29uc3QgdGl0bGUgPSBlbC5jcmVhdGVEaXYoeyBjbHM6ICdzdWdnZXN0aW9uLWNvbnRlbnQnIH0pLmNyZWF0ZURpdih7IGNsczogJ3N1Z2dlc3Rpb24tdGl0bGUnLCB0ZXh0OiBgIyR7dGFnLm5hbWV9YCB9KTtcbiAgICB0aXRsZS50aXRsZSA9IGAjJHt0YWcubmFtZX1gO1xuICAgIGVsLmNyZWF0ZURpdih7IGNsczogJ3N1Z2dlc3Rpb24tYXV4JyB9KS5jcmVhdGVTcGFuKHsgY2xzOiAnc3VnZ2VzdGlvbi1mbGFpcicsIHRleHQ6IFN0cmluZyh0YWcubm90ZXMubGVuZ3RoKSB9KTtcbiAgfVxuXG4gIHNlbGVjdFN1Z2dlc3Rpb24odGFnOiBUYWcpOiB2b2lkIHtcbiAgICBjb25zdCBjb250ZXh0ID0gdGhpcy5jb250ZXh0O1xuICAgIGlmICghY29udGV4dCkgcmV0dXJuO1xuICAgIGNvbnN0IHsgZWRpdG9yLCBzdGFydCwgZW5kIH0gPSBjb250ZXh0O1xuICAgIC8vIFRoZSByZXN0IG9mIGEgdGFnIGJlaW5nIGVkaXRlZCBnb2VzIHdpdGggaXQuXG4gICAgbGV0IGVhdCA9IGVuZC5jaDtcbiAgICBjb25zdCBsaW5lID0gZWRpdG9yLmdldExpbmUoZW5kLmxpbmUpO1xuICAgIHdoaWxlIChlYXQgPCBsaW5lLmxlbmd0aCAmJiBUQUdfQ0hBUi50ZXN0KGxpbmVbZWF0XSEpKSBlYXQrKztcbiAgICBjb25zdCB0ZXh0ID0gYCMke3RhZy5uYW1lfWA7XG4gICAgZWRpdG9yLnRyYW5zYWN0aW9uKHsgY2hhbmdlczogW3sgZnJvbTogc3RhcnQsIHRvOiB7IGxpbmU6IGVuZC5saW5lLCBjaDogZWF0IH0sIHRleHQgfV0sIHNlbGVjdGlvbjogeyBmcm9tOiB7IGxpbmU6IHN0YXJ0LmxpbmUsIGNoOiBzdGFydC5jaCArIHRleHQubGVuZ3RoIH0gfSB9KTtcbiAgICB0aGlzLmNsb3NlKCk7XG4gIH1cbn1cbiIsICIvLyBXaGV0aGVyIHRoZSBjdXJzb3Igc2l0cyBpbiBhIGBbW2AgdGhlIGxpc3Qgc2hvdWxkIG9wZW4gZm9yLiBQdXJlOiBpdCByZWFkcyBsaW5lcywgbm90IHRoZSBlZGl0b3IuXG5cbmV4cG9ydCBpbnRlcmZhY2UgTGlua1F1ZXJ5IHtcbiAgLyoqIENvbHVtbiBqdXN0IGFmdGVyIGBbW2AuICovXG4gIHN0YXJ0OiBudW1iZXI7XG4gIC8qKiBFdmVyeXRoaW5nIHR5cGVkIGJldHdlZW4gYFtbYCBhbmQgdGhlIGN1cnNvci4gKi9cbiAgdGV4dDogc3RyaW5nO1xuICBtb2RlOiAnbm90ZScgfCAnaGVhZGluZyc7XG4gIC8qKiBUaGUgbm90ZSBuYW1lZCBiZWZvcmUgYCNgOyAnJyBtZWFucyB0aGUgbm90ZSBiZWluZyBlZGl0ZWQuICovXG4gIG5vdGU6IHN0cmluZztcbiAgLyoqIFdoYXQgdGhlIGxpc3QgaXMgZmlsdGVyZWQgYnkuICovXG4gIHdvcmQ6IHN0cmluZztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGxpbmtRdWVyeShnZXRMaW5lOiAobjogbnVtYmVyKSA9PiBzdHJpbmcsIGxpbmU6IG51bWJlciwgY2g6IG51bWJlcik6IExpbmtRdWVyeSB8IG51bGwge1xuICBjb25zdCBiZWZvcmUgPSBnZXRMaW5lKGxpbmUpLnNsaWNlKDAsIGNoKTtcbiAgY29uc3Qgb3BlbiA9IGJlZm9yZS5sYXN0SW5kZXhPZignW1snKTtcbiAgaWYgKG9wZW4gPCAwIHx8IGJlZm9yZVtvcGVuIC0gMV0gPT09ICchJyB8fCBiZWZvcmVbb3BlbiAtIDFdID09PSAnXFxcXCcpIHJldHVybiBudWxsO1xuICBjb25zdCB0ZXh0ID0gYmVmb3JlLnNsaWNlKG9wZW4gKyAyKTtcbiAgaWYgKC9bW1xcXXxeXS8udGVzdCh0ZXh0KSkgcmV0dXJuIG51bGw7XG4gIGlmIChpbklubGluZUNvZGUoYmVmb3JlLnNsaWNlKDAsIG9wZW4pKSB8fCBpbkNvZGVCbG9jayhnZXRMaW5lLCBsaW5lKSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IGhhc2ggPSB0ZXh0LmluZGV4T2YoJyMnKTtcbiAgaWYgKGhhc2ggPCAwKSByZXR1cm4geyBzdGFydDogb3BlbiArIDIsIHRleHQsIG1vZGU6ICdub3RlJywgbm90ZTogJycsIHdvcmQ6IHRleHQgfTtcbiAgcmV0dXJuIHsgc3RhcnQ6IG9wZW4gKyAyLCB0ZXh0LCBtb2RlOiAnaGVhZGluZycsIG5vdGU6IHRleHQuc2xpY2UoMCwgaGFzaCkudHJpbSgpLCB3b3JkOiB0ZXh0LnNsaWNlKGhhc2ggKyAxKSB9O1xufVxuXG4vKiogV2hldGhlciBhIGNvZGUgc3BhbiBvcGVuZWQgb24gdGhpcyBsaW5lIGlzIHN0aWxsIG9wZW4gYXQgdGhlIGVuZCBvZiBgYmVmb3JlYC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpbklubGluZUNvZGUoYmVmb3JlOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgbGV0IGZlbmNlID0gMDtcbiAgZm9yIChjb25zdCBydW4gb2YgYmVmb3JlLm1hdGNoKC9gKy9nKSA/PyBbXSkge1xuICAgIGlmICghZmVuY2UpIGZlbmNlID0gcnVuLmxlbmd0aDtcbiAgICBlbHNlIGlmIChydW4ubGVuZ3RoID09PSBmZW5jZSkgZmVuY2UgPSAwO1xuICB9XG4gIHJldHVybiBmZW5jZSA+IDA7XG59XG5cbmNvbnN0IEZFTkNFID0gL15cXHMqKD86PlxccyopKihgezMsfXx+ezMsfSkoLiopJC87XG5jb25zdCBMSVNUID0gL15cXHMqKD86Wy0qK118XFxkK1suKV0pXFxzLztcblxuLyoqIFdoZXRoZXIgYGxpbmVgIGlzIGluc2lkZSBhIGZlbmNlZCBibG9jayAob3IgaXMgaXRzIG9wZW5pbmcgbGluZSkgb3IgYW4gaW5kZW50ZWQgY29kZSBibG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpbkNvZGVCbG9jayhnZXRMaW5lOiAobjogbnVtYmVyKSA9PiBzdHJpbmcsIGxpbmU6IG51bWJlcik6IGJvb2xlYW4ge1xuICBsZXQgZmVuY2UgPSAnJztcbiAgbGV0IGxpc3QgPSBmYWxzZTtcbiAgbGV0IGluZGVudGVkID0gZmFsc2U7XG4gIGxldCBibGFuayA9IHRydWU7XG4gIGZvciAobGV0IG4gPSAwOyBuIDw9IGxpbmU7IG4rKykge1xuICAgIGNvbnN0IHRleHQgPSBnZXRMaW5lKG4pO1xuICAgIGNvbnN0IG1hcmsgPSBGRU5DRS5leGVjKHRleHQpO1xuICAgIGlmIChmZW5jZSkge1xuICAgICAgaWYgKG1hcmsgJiYgbWFya1sxXSFbMF0gPT09IGZlbmNlWzBdICYmIG1hcmtbMV0hLmxlbmd0aCA+PSBmZW5jZS5sZW5ndGggJiYgIW1hcmtbMl0hLnRyaW0oKSkge1xuICAgICAgICBpZiAobiA9PT0gbGluZSkgcmV0dXJuIHRydWU7XG4gICAgICAgIGZlbmNlID0gJyc7XG4gICAgICAgIGJsYW5rID0gZmFsc2U7XG4gICAgICB9XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgaWYgKG1hcmsgJiYgIShtYXJrWzFdIVswXSA9PT0gJ2AnICYmIG1hcmtbMl0hLmluY2x1ZGVzKCdgJykpKSB7XG4gICAgICBmZW5jZSA9IG1hcmtbMV0hO1xuICAgICAgaW5kZW50ZWQgPSBmYWxzZTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBjb25zdCBkZWVwID0gL14oPzogezR9fFxcdCkvLnRlc3QodGV4dCk7XG4gICAgLy8gRm91ciBzcGFjZXMgbWFrZSBjb2RlIG9ubHkgYWZ0ZXIgYSBibGFuayBsaW5lIG9yIG1vcmUgY29kZSwgYW5kIG5ldmVyIGluc2lkZSBhIGxpc3QuXG4gICAgaW5kZW50ZWQgPSBkZWVwICYmICFsaXN0ICYmIChibGFuayB8fCBpbmRlbnRlZCk7XG4gICAgaWYgKExJU1QudGVzdCh0ZXh0KSkgbGlzdCA9IHRydWU7XG4gICAgZWxzZSBpZiAodGV4dC50cmltKCkgJiYgIS9eXFxzLy50ZXN0KHRleHQpKSBsaXN0ID0gZmFsc2U7XG4gICAgYmxhbmsgPSAhdGV4dC50cmltKCk7XG4gIH1cbiAgcmV0dXJuICEhZmVuY2UgfHwgaW5kZW50ZWQ7XG59XG4iLCAiLy8gV2hldGhlciB0aGUgY3Vyc29yIHNpdHMgaW4gYSBgI3RhZ2AgdGhlIGxpc3Qgc2hvdWxkIG9wZW4gZm9yLCBhbmQgd2hpY2ggdGFncyBpdCBvZmZlcnMuIFB1cmUuXG5pbXBvcnQgeyBpbkNvZGVCbG9jaywgaW5JbmxpbmVDb2RlIH0gZnJvbSAnLi4vLi4vbGluay1zdWdnZXN0aW9ucy9zcmMvdHJpZ2dlcic7XG5pbXBvcnQgdHlwZSB7IFRhZywgVGFnSW5kZXggfSBmcm9tICcuL2luZGV4JztcblxuZXhwb3J0IGludGVyZmFjZSBUYWdRdWVyeSB7XG4gIC8qKiBDb2x1bW4gb2YgdGhlIGAjYC4gKi9cbiAgc3RhcnQ6IG51bWJlcjtcbiAgLyoqIFdoYXQgaXMgdHlwZWQgYWZ0ZXIgaXQsIHVwIHRvIHRoZSBjdXJzb3IuICovXG4gIHRleHQ6IHN0cmluZztcbn1cblxuZXhwb3J0IGNvbnN0IFRBR19DSEFSID0gL1tcXHB7TH1cXHB7TX1cXHB7Tn1fXFwtL10vdTtcblxuZXhwb3J0IGZ1bmN0aW9uIHRhZ1F1ZXJ5KGdldExpbmU6IChuOiBudW1iZXIpID0+IHN0cmluZywgbGluZTogbnVtYmVyLCBjaDogbnVtYmVyKTogVGFnUXVlcnkgfCBudWxsIHtcbiAgY29uc3QgYmVmb3JlID0gZ2V0TGluZShsaW5lKS5zbGljZSgwLCBjaCk7XG4gIC8vIEF0IHRoZSBzdGFydCBvZiBhIGxpbmUgb3IgYWZ0ZXIgYSBzcGFjZTogbm90IGEgaGVhZGluZyAoYCMgYCksIG5vdCBgW1tOb3RlI2AsIG5vdCB0aGUgZW5kIG9mIGEgd2ViIGFkZHJlc3MuXG4gIGNvbnN0IG0gPSAvKD86XnxcXHMpIyhbXFxwe0x9XFxwe019XFxwe059X1xcLS9dKykkL3UuZXhlYyhiZWZvcmUpO1xuICBpZiAoIW0gfHwgIS9cXHB7TH0vdS50ZXN0KG1bMV0hKSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IHN0YXJ0ID0gYmVmb3JlLmxlbmd0aCAtIG1bMV0hLmxlbmd0aCAtIDE7XG4gIGNvbnN0IGhlYWQgPSBiZWZvcmUuc2xpY2UoMCwgc3RhcnQpO1xuICAvLyBBIGxpbmsgc3RpbGwgb3BlbjogYSBuYW1lIHdpdGggYSBzcGFjZSBiZWZvcmUgYCNgLlxuICBpZiAoaGVhZC5sYXN0SW5kZXhPZignW1snKSA+IGhlYWQubGFzdEluZGV4T2YoJ11dJykgfHwgL1xcXVxcKFteKV0qJC8udGVzdChoZWFkKSkgcmV0dXJuIG51bGw7XG4gIGlmIChpbklubGluZUNvZGUoaGVhZCkgfHwgaW5Db2RlQmxvY2soZ2V0TGluZSwgbGluZSkgfHwgaW5Qcm9wZXJ0aWVzKGdldExpbmUsIGxpbmUpKSByZXR1cm4gbnVsbDtcbiAgcmV0dXJuIHsgc3RhcnQsIHRleHQ6IG1bMV0hIH07XG59XG5cbmZ1bmN0aW9uIGluUHJvcGVydGllcyhnZXRMaW5lOiAobjogbnVtYmVyKSA9PiBzdHJpbmcsIGxpbmU6IG51bWJlcik6IGJvb2xlYW4ge1xuICBpZiAoZ2V0TGluZSgwKS50cmltRW5kKCkgIT09ICctLS0nKSByZXR1cm4gZmFsc2U7XG4gIGZvciAobGV0IG4gPSAxOyBuIDw9IGxpbmU7IG4rKykgaWYgKGdldExpbmUobikudHJpbUVuZCgpID09PSAnLS0tJykgcmV0dXJuIGZhbHNlO1xuICByZXR1cm4gdHJ1ZTtcbn1cblxuLyoqXG4gKiBUaGUgdGFncyBpbiB1c2UgdGhhdCBtYXRjaCwgdGhlIG9uZSB0eXBlZCBpbiBmdWxsIGZpcnN0LCB0aGVuIGJ5IGhvdyB0aGV5IGJlZ2luIGFuZCBob3cgb2Z0ZW4gdGhleSBhcmUgdXNlZC4gQSB0YWdcbiAqIGZvdW5kIG9ubHkgd2hlcmUgdGhlIGN1cnNvciBpcywgaXMgdGhlIG9uZSBiZWluZyB0eXBlZC4gTm90aGluZyB3aGVuIGFsbCB0aGVyZSBpcyB0byBvZmZlciBpcyB3aGF0IGlzIHR5cGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gbWF0Y2hUYWdzKGluZGV4OiBUYWdJbmRleCwgdGV4dDogc3RyaW5nLCBhdDogeyBwYXRoOiBzdHJpbmc7IGxpbmU6IG51bWJlciB9KTogVGFnW10ge1xuICBjb25zdCB3YW50ID0gdGV4dC50b0xvd2VyQ2FzZSgpO1xuICBjb25zdCByYW5rID0gKGtleTogc3RyaW5nKSA9PiAoa2V5ID09PSB3YW50ID8gMCA6IGtleS5zdGFydHNXaXRoKHdhbnQpID8gMSA6IGtleS5pbmNsdWRlcyhgLyR7d2FudH1gKSA/IDIgOiBrZXkuaW5jbHVkZXMod2FudCkgPyAzIDogLTEpO1xuICBjb25zdCB0eXBpbmcgPSAodGFnOiBUYWcpID0+IHRhZy5ub3Rlcy5ldmVyeSgobikgPT4gbi5wYXRoID09PSBhdC5wYXRoICYmIG4ubGluZXMubGVuZ3RoID09PSAxICYmIG4ubGluZXNbMF0gPT09IGF0LmxpbmUpO1xuICBjb25zdCBmb3VuZCA9IFsuLi5pbmRleC52YWx1ZXMoKV1cbiAgICAuZmlsdGVyKCh0YWcpID0+IHJhbmsodGFnLmtleSkgPj0gMCAmJiAhdHlwaW5nKHRhZykpXG4gICAgLnNvcnQoKGEsIGIpID0+IHJhbmsoYS5rZXkpIC0gcmFuayhiLmtleSkgfHwgYi5ub3Rlcy5sZW5ndGggLSBhLm5vdGVzLmxlbmd0aCB8fCBhLmtleS5sb2NhbGVDb21wYXJlKGIua2V5KSk7XG4gIHJldHVybiBmb3VuZC5sZW5ndGggPT09IDEgJiYgZm91bmRbMF0hLmtleSA9PT0gd2FudCA/IFtdIDogZm91bmQ7XG59XG4iLCAiLy8gVGhlIFRhZ3MgcGFuZS4gVGhlIG9wZW4gdGFnIGlzIHRoZSB2aWV3J3Mgc3RhdGUsIHNvIHRoZSB0YWIncyBCYWNrIGFuZCBGb3J3YXJkIHdhbGsgaXQuXG5pbXBvcnQgeyBJdGVtVmlldywgc2V0SWNvbiwgdHlwZSBWaWV3U3RhdGVSZXN1bHQsIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgeyBUYWdJbmRleCwgVGFnZ2VkTm90ZSB9IGZyb20gJy4vaW5kZXgnO1xuaW1wb3J0IHsgcm93cywgdHlwZSBTb3J0IH0gZnJvbSAnLi90cmVlJztcblxuLyoqIEhlbGVuaXRlJ3Mgb3duIGBvcGVuVGFnUGFuZWAgb3BlbnMgdGhlIHZpZXcgb2YgdGhpcyB0eXBlLiAqL1xuZXhwb3J0IGNvbnN0IFZJRVdfVFlQRSA9ICd0YWcnO1xuXG4vKiogSG93IG1hbnkgb2YgYSB0YWcncyBub3RlcyBhcmUgbGlzdGVkIGJlZm9yZSBcIm1vcmVcIi4gKi9cbmNvbnN0IFBBR0UgPSAxMDA7XG5cbmV4cG9ydCBpbnRlcmZhY2UgVGFnc0hvc3Qge1xuICBpbmRleCgpOiBUYWdJbmRleDtcbiAgc29ydCgpOiBTb3J0O1xuICB0b2dnbGVTb3J0KCk6IHZvaWQ7XG4gIC8qKiBUaGUgdGV4dCBvZiBlYWNoIG9mIHRoZXNlIGxpbmVzLCBvciAnJyB3aGVyZSBpdCBjYW5ub3QgYmUgcmVhZC4gKi9cbiAgbGluZXMobm90ZXM6IHJlYWRvbmx5IFRhZ2dlZE5vdGVbXSk6IFByb21pc2U8c3RyaW5nW10+O1xuICBvcGVuTm90ZShub3RlOiBUYWdnZWROb3RlLCBlOiBNb3VzZUV2ZW50KTogUHJvbWlzZTx2b2lkPjtcbn1cblxuZXhwb3J0IGNsYXNzIFRhZ3NWaWV3IGV4dGVuZHMgSXRlbVZpZXcge1xuICBwcml2YXRlIHRhZyA9ICcnO1xuICBwcml2YXRlIGZpbHRlciA9ICcnO1xuICBwcml2YXRlIGxpbWl0ID0gUEFHRTtcbiAgcHJpdmF0ZSBkcmF3biA9ICcnO1xuICBwcml2YXRlIHJlYWRpbmcgPSAwO1xuICBwcml2YXRlIGxpc3Q6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc2VhcmNoOiBIVE1MSW5wdXRFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc29ydEJ1dHRvbjogUmV0dXJuVHlwZTx0eXBlb2YgdWkuYnV0dG9uPiB8IG51bGwgPSBudWxsO1xuICAvKiogVGhlIG9wZW4gcm93IGlzIHNjcm9sbGVkIGludG8gdmlldyBhdCB0aGUgbmV4dCBkcmF3LiAqL1xuICBwcml2YXRlIHJldmVhbCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKGxlYWY6IFdvcmtzcGFjZUxlYWYsIHByaXZhdGUgaG9zdDogVGFnc0hvc3QpIHtcbiAgICBzdXBlcihsZWFmKTtcbiAgICB0aGlzLm5hdmlnYXRpb24gPSBmYWxzZTtcbiAgfVxuXG4gIGdldFZpZXdUeXBlKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIFZJRVdfVFlQRTtcbiAgfVxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiAnVGFncyc7XG4gIH1cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAndGFncyc7XG4gIH1cblxuICBnZXRTdGF0ZSgpOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB7XG4gICAgcmV0dXJuIHsgdGFnOiB0aGlzLnRhZyB9O1xuICB9XG5cbiAgYXN5bmMgc2V0U3RhdGUoc3RhdGU6IHVua25vd24sIHJlc3VsdDogVmlld1N0YXRlUmVzdWx0KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgdGFnID0gKHN0YXRlIGFzIHsgdGFnPzogdW5rbm93biB9IHwgbnVsbCk/LnRhZztcbiAgICBpZiAodHlwZW9mIHRhZyA9PT0gJ3N0cmluZycgJiYgdGFnLnRvTG93ZXJDYXNlKCkgIT09IHRoaXMudGFnKSB7XG4gICAgICB0aGlzLnRhZyA9IHRhZy50b0xvd2VyQ2FzZSgpO1xuICAgICAgdGhpcy5saW1pdCA9IFBBR0U7XG4gICAgICByZXN1bHQuaGlzdG9yeSA9IHRydWU7XG4gICAgICBhd2FpdCB0aGlzLmRyYXcoKTtcbiAgICB9XG4gIH1cblxuICBhc3luYyBvbk9wZW4oKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZWwgPSB0aGlzLmNvbnRlbnRFbDtcbiAgICBlbC5lbXB0eSgpO1xuICAgIGVsLmFkZENsYXNzKCd0YWdzLXZpZXcnKTtcbiAgICBjb25zdCBoZWFkID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAndGFncy1oZWFkJyB9KTtcbiAgICB0aGlzLnNlYXJjaCA9IHVpLnNlYXJjaElucHV0KGhlYWQsIHtcbiAgICAgIHBsYWNlaG9sZGVyOiAnRmlsdGVyIHRhZ3MnLFxuICAgICAgb25TZWFyY2g6IChxKSA9PiB7XG4gICAgICAgIHRoaXMuZmlsdGVyID0gcTtcbiAgICAgICAgdm9pZCB0aGlzLmRyYXcoKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgdGhpcy5zZWFyY2guc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ0ZpbHRlciB0YWdzJyk7XG4gICAgdGhpcy5zb3J0QnV0dG9uID0gdWkuYnV0dG9uKGhlYWQsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiAnYXJyb3ctZG93bi13aWRlLW5hcnJvdycsIGxhYmVsOiAnU29ydCcsIG9uQ2xpY2s6ICgpID0+IHRoaXMuaG9zdC50b2dnbGVTb3J0KCkgfSk7XG4gICAgdGhpcy5saXN0ID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAndGFncy1saXN0JyB9KTtcbiAgICBhd2FpdCB0aGlzLmRyYXcoKTtcbiAgfVxuXG4gIC8qKiBCcmluZ3MgdGhlIG9wZW4gdGFnIGludG8gdmlldywgd2l0aCBubyBmaWx0ZXIgaGlkaW5nIGl0LiAqL1xuICBhc3luYyBzaG93T3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5maWx0ZXIgJiYgdGhpcy5zZWFyY2gpIHRoaXMuc2VhcmNoLnZhbHVlID0gdGhpcy5maWx0ZXIgPSAnJztcbiAgICB0aGlzLnJldmVhbCA9IHRydWU7XG4gICAgdGhpcy5kcmF3biA9ICcnO1xuICAgIGF3YWl0IHRoaXMuZHJhdygpO1xuICB9XG5cbiAgLyoqIFJlZHJhd3MgdGhlIHJvd3Mgd2hlbiB3aGF0IHRoZXkgc2hvdyBoYXMgY2hhbmdlZCwga2VlcGluZyB0aGUgc2Nyb2xsIGFuZCB0aGUga2V5Ym9hcmQncyBwbGFjZS4gKi9cbiAgYXN5bmMgZHJhdygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBsaXN0ID0gdGhpcy5saXN0O1xuICAgIGlmICghbGlzdCkgcmV0dXJuO1xuICAgIGNvbnN0IHJlYWRpbmcgPSArK3RoaXMucmVhZGluZztcbiAgICBjb25zdCBpbmRleCA9IHRoaXMuaG9zdC5pbmRleCgpO1xuICAgIGNvbnN0IHNvcnQgPSB0aGlzLmhvc3Quc29ydCgpO1xuICAgIGNvbnN0IHNob3duID0gcm93cyhpbmRleCwgc29ydCwgdGhpcy5maWx0ZXIpO1xuICAgIGNvbnN0IG9wZW4gPSBzaG93bi5zb21lKChyKSA9PiByLnRhZy5rZXkgPT09IHRoaXMudGFnKSA/IGluZGV4LmdldCh0aGlzLnRhZykhIDogbnVsbDtcbiAgICBjb25zdCBub3RlcyA9IG9wZW4/Lm5vdGVzLnNsaWNlKDAsIHRoaXMubGltaXQpID8/IFtdO1xuICAgIGNvbnN0IHRleHRzID0gYXdhaXQgdGhpcy5ob3N0LmxpbmVzKG5vdGVzKTtcbiAgICAvLyBBIG5ld2VyIGRyYXcgaGFzIHN0YXJ0ZWQ6IHRoaXMgb25lIGlzIG91dCBvZiBkYXRlLlxuICAgIGlmIChyZWFkaW5nICE9PSB0aGlzLnJlYWRpbmcpIHJldHVybjtcbiAgICBjb25zdCBub3cgPSBKU09OLnN0cmluZ2lmeShbc29ydCwgdGhpcy5maWx0ZXIsIHRoaXMudGFnLCB0aGlzLmxpbWl0LCBzaG93bi5tYXAoKHIpID0+IFtyLnRhZy5uYW1lLCByLnRhZy5ub3Rlcy5sZW5ndGhdKSwgbm90ZXMsIHRleHRzXSk7XG4gICAgaWYgKG5vdyA9PT0gdGhpcy5kcmF3bikgcmV0dXJuO1xuICAgIHRoaXMuZHJhd24gPSBub3c7XG5cbiAgICBjb25zdCBsYWJlbCA9IHNvcnQgPT09ICdjb3VudCcgPyAnU29ydDogbW9zdCB1c2VkIGZpcnN0JyA6ICdTb3J0OiBBIHRvIFonO1xuICAgIHRoaXMuc29ydEJ1dHRvbiEuZWwuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgbGFiZWwpO1xuICAgIHNldEljb24odGhpcy5zb3J0QnV0dG9uIS5lbCwgc29ydCA9PT0gJ2NvdW50JyA/ICdhcnJvdy1kb3duLXdpZGUtbmFycm93JyA6ICdhcnJvdy1kb3duLWEteicpO1xuXG4gICAgY29uc3Qgc2Nyb2xsID0gbGlzdC5zY3JvbGxUb3A7XG4gICAgY29uc3QgZm9jdXNhYmxlcyA9ICgpID0+IEFycmF5LmZyb20obGlzdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignLmhlbC1saXN0LXJvdywgYnV0dG9uJykpO1xuICAgIGNvbnN0IGZvY3VzZWQgPSBmb2N1c2FibGVzKCkuaW5kZXhPZihsaXN0Lm93bmVyRG9jdW1lbnQuYWN0aXZlRWxlbWVudCBhcyBIVE1MRWxlbWVudCk7XG4gICAgbGlzdC5lbXB0eSgpO1xuICAgIGxldCBvcGVuUm93OiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICAgIGlmICghc2hvd24ubGVuZ3RoKSB1aS5lbXB0eVN0YXRlKGxpc3QsIGluZGV4LnNpemUgPyAnTm8gdGFncyBtYXRjaC4nIDogJ05vIHRhZ3MgeWV0LiBUeXBlICMgYW5kIGEgd29yZCBpbiBhIG5vdGUuJyk7XG4gICAgZm9yIChjb25zdCB7IHRhZywgZGVwdGggfSBvZiBzaG93bikge1xuICAgICAgY29uc3QgaXNPcGVuID0gdGFnID09PSBvcGVuO1xuICAgICAgY29uc3Qgcm93ID0gdWkubGlzdFJvdyhsaXN0LCB7XG4gICAgICAgIHRpdGxlOiBgIyR7dGFnLm5hbWV9YCxcbiAgICAgICAgaWNvbjogaXNPcGVuID8gJ2NoZXZyb24tZG93bicgOiAnY2hldnJvbi1yaWdodCcsXG4gICAgICAgIG1ldGE6IFN0cmluZyh0YWcubm90ZXMubGVuZ3RoKSxcbiAgICAgICAgYWN0aXZlOiBpc09wZW4sXG4gICAgICAgIG9uQ2xpY2s6ICgpID0+IHZvaWQgdGhpcy5nbyhpc09wZW4gPyAnJyA6IHRhZy5rZXkpLFxuICAgICAgfSk7XG4gICAgICByb3cuc2V0QXR0cmlidXRlKCdhcmlhLWV4cGFuZGVkJywgU3RyaW5nKGlzT3BlbikpO1xuICAgICAgcm93LnN0eWxlLnNldFByb3BlcnR5KCctLXRhZ3MtZGVwdGgnLCBTdHJpbmcoZGVwdGgpKTtcbiAgICAgIGlmICghaXNPcGVuKSBjb250aW51ZTtcbiAgICAgIG9wZW5Sb3cgPSByb3c7XG4gICAgICBub3Rlcy5mb3JFYWNoKChub3RlLCBpKSA9PiB7XG4gICAgICAgIGNvbnN0IHN1YiA9IG5vdGUubGluZXMubGVuZ3RoID8gdGV4dHNbaV0gfHwgdW5kZWZpbmVkIDogJ0luIHByb3BlcnRpZXMnO1xuICAgICAgICBjb25zdCBpdGVtID0gdWkubGlzdFJvdyhsaXN0LCB7IHRpdGxlOiBub3RlLm5hbWUsIHN1YiwgdG9vbHRpcDogc3ViID8gYCR7bm90ZS5uYW1lfVxcbiR7c3VifWAgOiBub3RlLm5hbWUsIG9uQ2xpY2s6IChlKSA9PiB2b2lkIHRoaXMuaG9zdC5vcGVuTm90ZShub3RlLCBlKSB9KTtcbiAgICAgICAgaXRlbS5zdHlsZS5zZXRQcm9wZXJ0eSgnLS10YWdzLWRlcHRoJywgU3RyaW5nKGRlcHRoICsgMSkpO1xuICAgICAgICBpdGVtLmFkZENsYXNzKCd0YWdzLW5vdGUnKTtcbiAgICAgIH0pO1xuICAgICAgY29uc3QgbGVmdCA9IHRhZy5ub3Rlcy5sZW5ndGggLSBub3Rlcy5sZW5ndGg7XG4gICAgICBpZiAobGVmdCA+IDApIHtcbiAgICAgICAgdWkuYnV0dG9uKGxpc3QsIHtcbiAgICAgICAgICB0ZXh0OiBgJHtsZWZ0fSBtb3JlYCxcbiAgICAgICAgICBpY29uOiAnY2hldnJvbi1kb3duJyxcbiAgICAgICAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICAgICAgICB0aGlzLmxpbWl0ICs9IFBBR0U7XG4gICAgICAgICAgICB2b2lkIHRoaXMuZHJhdygpO1xuICAgICAgICAgIH0sXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH1cbiAgICBsaXN0LnNjcm9sbFRvcCA9IHNjcm9sbDtcbiAgICBpZiAoZm9jdXNlZCA+PSAwKSB7XG4gICAgICBjb25zdCBuZXh0ID0gZm9jdXNhYmxlcygpO1xuICAgICAgbmV4dFtNYXRoLm1pbihmb2N1c2VkLCBuZXh0Lmxlbmd0aCAtIDEpXT8uZm9jdXMoeyBwcmV2ZW50U2Nyb2xsOiB0cnVlIH0pO1xuICAgIH1cbiAgICBpZiAodGhpcy5yZXZlYWwgJiYgb3BlblJvdykge1xuICAgICAgdGhpcy5yZXZlYWwgPSBmYWxzZTtcbiAgICAgIG9wZW5Sb3cuc2Nyb2xsSW50b1ZpZXcoeyBibG9jazogJ25lYXJlc3QnIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgZ28odGFnOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCB0aGlzLmxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogVklFV19UWVBFLCBzdGF0ZTogeyB0YWcgfSwgYWN0aXZlOiB0cnVlIH0pO1xuICB9XG59XG4iLCAiLy8gVGhlIG9yZGVyIHRoZSBwYW5lIGxpc3RzIHRhZ3MgaW46IGVhY2ggdW5kZXIgaXRzIHBhcmVudC4gUHVyZS5cbmltcG9ydCB0eXBlIHsgVGFnLCBUYWdJbmRleCB9IGZyb20gJy4vaW5kZXgnO1xuXG5leHBvcnQgdHlwZSBTb3J0ID0gJ2NvdW50JyB8ICduYW1lJztcblxuZXhwb3J0IGludGVyZmFjZSBSb3cge1xuICB0YWc6IFRhZztcbiAgZGVwdGg6IG51bWJlcjtcbn1cblxuY29uc3QgcGFyZW50T2YgPSAoa2V5OiBzdHJpbmcpID0+IGtleS5zbGljZSgwLCBNYXRoLm1heCgwLCBrZXkubGFzdEluZGV4T2YoJy8nKSkpO1xuXG4vKiogV2l0aCBhIGZpbHRlciwgdGhlIHRhZ3MgdGhhdCBtYXRjaCBpdCBhbmQgdGhlIHBhcmVudHMgdGhleSBzaXQgdW5kZXIuICovXG5leHBvcnQgZnVuY3Rpb24gcm93cyhpbmRleDogVGFnSW5kZXgsIHNvcnQ6IFNvcnQsIGZpbHRlcjogc3RyaW5nKTogUm93W10ge1xuICBjb25zdCB3YW50ID0gZmlsdGVyLnRyaW0oKS5yZXBsYWNlKC9eIy8sICcnKS50b0xvd2VyQ2FzZSgpO1xuICBjb25zdCBzaG93biA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBmb3IgKGNvbnN0IGtleSBvZiBpbmRleC5rZXlzKCkpIHtcbiAgICBpZiAoIWtleS5pbmNsdWRlcyh3YW50KSkgY29udGludWU7XG4gICAgZm9yIChsZXQgayA9IGtleTsgayAmJiAhc2hvd24uaGFzKGspOyBrID0gcGFyZW50T2YoaykpIHNob3duLmFkZChrKTtcbiAgfVxuICBjb25zdCBjaGlsZHJlbiA9IG5ldyBNYXA8c3RyaW5nLCBUYWdbXT4oKTtcbiAgZm9yIChjb25zdCBrZXkgb2Ygc2hvd24pIHtcbiAgICBjb25zdCBsaXN0ID0gY2hpbGRyZW4uZ2V0KHBhcmVudE9mKGtleSkpO1xuICAgIGlmIChsaXN0KSBsaXN0LnB1c2goaW5kZXguZ2V0KGtleSkhKTtcbiAgICBlbHNlIGNoaWxkcmVuLnNldChwYXJlbnRPZihrZXkpLCBbaW5kZXguZ2V0KGtleSkhXSk7XG4gIH1cbiAgY29uc3QgYnlOYW1lID0gKGE6IFRhZywgYjogVGFnKSA9PiBhLmtleS5sb2NhbGVDb21wYXJlKGIua2V5KTtcbiAgY29uc3Qgb3JkZXIgPSBzb3J0ID09PSAnbmFtZScgPyBieU5hbWUgOiAoYTogVGFnLCBiOiBUYWcpID0+IGIubm90ZXMubGVuZ3RoIC0gYS5ub3Rlcy5sZW5ndGggfHwgYnlOYW1lKGEsIGIpO1xuICBjb25zdCBvdXQ6IFJvd1tdID0gW107XG4gIGNvbnN0IHdhbGsgPSAocGFyZW50OiBzdHJpbmcsIGRlcHRoOiBudW1iZXIpID0+IHtcbiAgICBmb3IgKGNvbnN0IHRhZyBvZiAoY2hpbGRyZW4uZ2V0KHBhcmVudCkgPz8gW10pLnNvcnQob3JkZXIpKSB7XG4gICAgICBvdXQucHVzaCh7IHRhZywgZGVwdGggfSk7XG4gICAgICB3YWxrKHRhZy5rZXksIGRlcHRoICsgMSk7XG4gICAgfVxuICB9O1xuICB3YWxrKCcnLCAwKTtcbiAgcmV0dXJuIG91dDtcbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUNBLElBQUFBLG1CQUFvRTs7O0FDQ3BFLGtCQUEyQjtBQUMzQixzQkFBeUQ7OztBQ0FsRCxTQUFTLFNBQVMsTUFBc0I7QUFDN0MsU0FBTyxLQUFLLFFBQVEsaUVBQWlFLEVBQUUsRUFBRSxLQUFLO0FBQ2hHO0FBR08sU0FBUyxNQUFNLE1BQWMsSUFBOEQ7QUFDaEcsYUFBVyxLQUFLLEtBQUssU0FBUywyQkFBMkIsR0FBRztBQUMxRCxVQUFNLE9BQU8sRUFBRTtBQUNmLFVBQU0sS0FBSyxPQUFPLEVBQUUsQ0FBQyxFQUFFO0FBQ3ZCLFFBQUksTUFBTSxRQUFRLEtBQUssR0FBSSxRQUFPLEVBQUUsS0FBSyxFQUFFLENBQUMsR0FBRyxNQUFNLEdBQUc7QUFBQSxFQUMxRDtBQUNBLFNBQU87QUFDVDs7O0FEUkEsSUFBTSxPQUFPO0FBS04sU0FBUyxjQUFjLE1BQXFDO0FBQ2pFLFNBQU8sQ0FBQyxNQUFNO0FBQ1osVUFBTSxPQUFRLEVBQUUsUUFBMkIsVUFBVSxPQUFPO0FBQzVELFFBQUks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RUFBRSxNQUFNLE1BQU0sRUFBRTtBQUNqRSxlQUFPLFNBQVMsS0FBSyxNQUFNLElBQUksRUFBRSxLQUFLLE1BQU0sQ0FBQyxDQUFFLEtBQUssRUFBRTtBQUFBLE1BQ3hELENBQUM7QUFBQSxJQUNIO0FBQUEsRUFDRjtBQUFBLEVBRUEsTUFBTSxTQUFTLE1BQWtCLEdBQThCO0FBQzdELFVBQU0sT0FBTyxLQUFLLElBQUksTUFBTSxzQkFBc0IsS0FBSyxJQUFJO0FBQzNELFFBQUksRUFBRSxnQkFBZ0Isd0JBQVE7QUFDOUIsVUFBTSxPQUFPLEtBQUssSUFBSSxVQUFVLFFBQVEsd0JBQU8sV0FBVyxDQUFDLENBQUM7QUFHNUQsVUFBTSxPQUFPLEtBQUssTUFBTSxDQUFDO0FBQ3pCLFVBQU0sS0FBSyxTQUFTLE1BQU0sRUFBRSxRQUFRLFNBQVMsU0FBWSxFQUFFLFFBQVEsRUFBRSxJQUFJLEVBQUUsS0FBSyxFQUFFLENBQUM7QUFBQSxFQUNyRjtBQUFBLEVBRUEsTUFBYyxXQUEwQztBQUN0RCxXQUFPLEtBQUssSUFBSSxVQUFVLGVBQWUsV0FBVyxTQUFTLEVBQUUsUUFBUSxNQUFNLFFBQVEsS0FBSyxDQUFDO0FBQUEsRUFDN0Y7QUFBQTtBQUFBLEVBR0EsTUFBTSxRQUFRLEtBQTRCO0FBQ3hDLFVBQU0sT0FBTyxNQUFNLEtBQUssU0FBUztBQUNqQyxRQUFJLEVBQUUsTUFBTSxnQkFBZ0IsVUFBVztBQUN2QyxVQUFNLEtBQUssYUFBYSxFQUFFLE1BQU0sV0FBVyxPQUFPLEVBQUUsS0FBSyxJQUFJLFFBQVEsTUFBTSxFQUFFLEVBQUUsWUFBWSxFQUFFLEdBQUcsUUFBUSxLQUFLLENBQUM7QUFDOUcsUUFBSSxLQUFLLGdCQUFnQixTQUFVLE9BQU0sS0FBSyxLQUFLLFNBQVM7QUFBQSxFQUM5RDtBQUNGOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9vYnNpZGlhbiJdCn0K
