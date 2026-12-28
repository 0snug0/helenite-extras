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
  default: () => LinkSuggestionsPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian4 = require("obsidian");

// src/open-links.ts
var import_view = require("@codemirror/view");
var import_obsidian = require("obsidian");

// src/note-link.ts
var WIKI = /\[\[([^[\]]+)\]\]/g;
var MARKDOWN = /\[(?:[^[\]]|\[[^\]]*\])*\]\(\s*(<[^<>]*>|(?:[^()\s]|\([^()\s]*\))*)(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g;
var SCHEME = /^([a-z][a-z0-9+.-]*:|\/\/)/i;
function withoutCode(line) {
  return line.replace(/(?<!`)(`+)(?!`)([\s\S]*?[^`])\1(?!`)/g, (span) => "".repeat(span.length));
}
function isLink(text, at) {
  return text[at - 1] !== "!" && text[at - 1] !== "\\";
}
function decoded(address) {
  try {
    return decodeURIComponent(address);
  } catch {
    return address;
  }
}
function noteLinkAt(line, ch) {
  const text = withoutCode(line);
  for (const pattern of [WIKI, MARKDOWN]) {
    for (const match of text.matchAll(pattern)) {
      const from = match.index;
      const to = from + match[0].length;
      if (ch < from || ch >= to || !isLink(text, from)) continue;
      const written = line.slice(from, to);
      let link;
      if (pattern === WIKI) {
        link = written.slice(2, -2).split("|")[0].replace(/\\$/, "").trim();
      } else {
        const address = written.match(new RegExp(`^${MARKDOWN.source}$`))?.[1]?.replace(/^<|>$/g, "") ?? "";
        if (SCHEME.test(address)) continue;
        link = decoded(address).trim();
      }
      if (link) return { link, from, to };
    }
  }
  return null;
}

// src/open-links.ts
var DRAG = 4;
function linkUnder(view, target) {
  const source = view.state.field(import_obsidian.editorInfoField, false)?.file?.path;
  const el = target?.closest?.(".cm-hmd-internal-link, .cm-link, .cm-url");
  if (source === void 0 || !el || el.classList.contains("cm-hmd-embed") || !view.contentDOM.contains(el)) return null;
  const pos = view.posAtDOM(el);
  const line = view.state.doc.lineAt(pos);
  const found = noteLinkAt(line.text, pos - line.from);
  return found && { link: found.link, source, from: line.from + found.from, to: line.from + found.to };
}
function destination(app, view, e, hit) {
  if (e.button !== 0 && e.button !== 1) return null;
  const pane = import_obsidian.Keymap.isModEvent(e);
  if (pane) return pane;
  if (e.shiftKey || e.altKey || e.metaKey || import_obsidian.Platform.isMacOS && e.ctrlKey) return null;
  if (!view.state.field(import_obsidian.editorLivePreviewField, false)) return null;
  if (view.state.selection.ranges.some((r) => r.from <= hit.to && r.to >= hit.from)) return null;
  const { path } = (0, import_obsidian.parseLinktext)(hit.link);
  return !path || app.metadataCache.getFirstLinkpathDest(path, hit.source) ? false : null;
}
var keyOf = (hit) => `${hit.from} ${hit.link}`;
function openNoteLinks(app) {
  const presses = /* @__PURE__ */ new WeakMap();
  function follow(view, press) {
    const doc = view.dom.ownerDocument;
    const move = (e) => {
      if (!(e.buttons & 1)) return stop();
      if (!press.dragged && Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG) return;
      press.dragged = true;
      if (press.anchor === null) return;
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
  function down(e, view) {
    presses.delete(view);
    const hit = linkUnder(view, e.target);
    if (!hit || destination(app, view, e, hit) === null) return false;
    const press = { key: keyOf(hit), x: e.clientX, y: e.clientY, anchor: view.posAtCoords({ x: e.clientX, y: e.clientY }), dragged: false };
    presses.set(view, press);
    if (e.button === 0) follow(view, press);
    return true;
  }
  function up(e, view) {
    const press = presses.get(view);
    presses.delete(view);
    if (!press) return false;
    if (press.dragged) return true;
    const hit = linkUnder(view, e.target);
    if (!hit || keyOf(hit) !== press.key) return false;
    const pane = destination(app, view, e, hit);
    if (pane === null) return false;
    const behind = pane === "tab" && !e.shiftKey;
    void app.workspace.openLinkText(hit.link, hit.source, pane, behind ? { active: false } : void 0);
    return true;
  }
  return [import_view.EditorView.domEventHandlers({ mousedown: down, click: up, auxclick: up }), cursor(app)];
}
function cursor(app) {
  return import_view.ViewPlugin.define(
    (view) => {
      let over = null;
      const mark = (e) => {
        const hit = linkUnder(view, over);
        const data = view.scrollDOM.dataset;
        if (!hit) return void delete data.noteLink;
        const keys = { target: over, type: "mousemove", button: 0, metaKey: e.metaKey, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey };
        data.noteLink = destination(app, view, keys, hit) === null ? "text" : "open";
      };
      const move = (e) => {
        over = e.target;
        mark(e);
      };
      const key = (e) => {
        if (over) mark(e);
      };
      const leave = () => {
        over = null;
        delete view.scrollDOM.dataset.noteLink;
      };
      const win = view.dom.ownerDocument.defaultView;
      view.scrollDOM.addEventListener("mousemove", move);
      view.scrollDOM.addEventListener("mouseleave", leave);
      win.addEventListener("keydown", key, true);
      win.addEventListener("keyup", key, true);
      return {
        destroy() {
          leave();
          view.scrollDOM.removeEventListener("mousemove", move);
          view.scrollDOM.removeEventListener("mouseleave", leave);
          win.removeEventListener("keydown", key, true);
          win.removeEventListener("keyup", key, true);
        }
      };
    }
  );
}

// src/suggest.ts
var import_obsidian3 = require("obsidian");

// src/candidates.ts
function aliasList(value) {
  const list = typeof value === "string" ? value.split(",") : Array.isArray(value) ? value : [];
  return list.map((a) => String(a ?? "").trim()).filter(Boolean);
}
function candidate(app, file) {
  const fm = app.metadataCache.getFileCache(file)?.frontmatter;
  const folder = file.path.slice(0, Math.max(0, file.path.length - file.name.length - 1));
  const base = { path: file.path, folder, mtime: file.stat.mtime, aliases: aliasList(fm?.aliases ?? fm?.alias) };
  if (fm?.helenite !== "session") return { ...base, name: file.basename };
  const created = Date.parse(String(fm.created ?? "")) || file.stat.ctime;
  return { ...base, name: String(fm.title ?? "").trim() || file.basename, aliases: [], session: { created } };
}
var candidates = (app) => app.vault.getMarkdownFiles().map((f) => candidate(app, f));

// src/insert.ts
function insertion(link, after) {
  const tail = /^([^[\]|#]*)([|#][^[\]]*)\]\]/.exec(after);
  if (tail) {
    const name = link.split("|")[0];
    return { text: name, eat: tail[1].length, cursor: name.length + tail[2].length + 2 };
  }
  const closed = /^[^[\]|#]*\]\]/.exec(after) ?? /^\]/.exec(after);
  return { text: `${link}]]`, eat: closed ? closed[0].length : 0, cursor: link.length + 2 };
}
var headingTarget = (heading) => heading.replace(/%%|\[\[|\]\]|[#|^:\\]/g, " ").replace(/\s+/g, " ").trim();
var shownText = (text) => text.replace(/\[\[|\]\]|[[\]|]/g, " ").replace(/\s+/g, " ").trim();

// src/match.ts
var MAX_SESSIONS = 3;
var lower = (s) => s.toLocaleLowerCase();
var byRecent = (a, b) => b.candidate.mtime - a.candidate.mtime || a.title.localeCompare(b.title);
function matchNotes(candidates2, query, limit = 30) {
  const q = lower(query.trim());
  const starts = [];
  const aliases = [];
  const others = [];
  const sessions = [];
  for (const candidate2 of candidates2) {
    const name = lower(candidate2.name);
    if (candidate2.session) {
      if (name.includes(q)) sessions.push({ kind: "session", candidate: candidate2, title: candidate2.name });
      continue;
    }
    if (name.startsWith(q)) {
      starts.push({ kind: "note", candidate: candidate2, title: candidate2.name });
      continue;
    }
    const alias = q ? candidate2.aliases.find((a) => lower(a).startsWith(q)) : void 0;
    if (alias !== void 0) {
      aliases.push({ kind: "alias", candidate: candidate2, title: alias });
      continue;
    }
    if (name.includes(q)) {
      others.push({ kind: "note", candidate: candidate2, title: candidate2.name });
      continue;
    }
    const inside = candidate2.aliases.find((a) => lower(a).includes(q));
    if (inside !== void 0) others.push({ kind: "alias", candidate: candidate2, title: inside });
    else if (lower(`${candidate2.folder}/${candidate2.name}`).includes(q)) others.push({ kind: "note", candidate: candidate2, title: candidate2.name });
  }
  const last = sessions.sort(byRecent).slice(0, MAX_SESSIONS);
  const notes = [...starts.sort(byRecent), ...aliases.sort(byRecent), ...others.sort(byRecent)];
  return [...notes.slice(0, Math.max(0, limit - last.length)), ...last];
}
function matchHeadings(headings, query, limit = 30) {
  const q = lower(query.trim());
  const open = [];
  const rows = headings.map((h) => {
    while (open.length && open[open.length - 1].level >= h.level) open.pop();
    const row = { heading: h.heading, level: h.level, parents: open.map((p) => p.heading) };
    open.push(h);
    return row;
  });
  const starts = rows.filter((r) => lower(r.heading).startsWith(q));
  const others = rows.filter((r) => !lower(r.heading).startsWith(q) && lower(r.heading).includes(q));
  return [...starts, ...others].slice(0, limit);
}

// src/rows.ts
var import_obsidian2 = require("obsidian");
function draw(el, title, note, icon, label) {
  el.classList.add("mod-complex");
  const content = el.createDiv({ cls: "suggestion-content" });
  content.createDiv({ cls: "suggestion-title", text: title }).setAttribute("title", title);
  if (note) content.createDiv({ cls: "suggestion-note", text: note }).setAttribute("title", note);
  const flair = el.createDiv({ cls: "suggestion-aux" }).createSpan({ cls: "suggestion-flair" });
  (0, import_obsidian2.setIcon)(flair, icon);
  (0, import_obsidian2.setTooltip)(flair, label);
}
var day = (time) => new Date(time).toLocaleDateString(void 0, { day: "numeric", month: "short" });
function drawNote(el, { kind, candidate: candidate2, title }) {
  if (kind === "session") return draw(el, title, `Agent session \xB7 ${day(candidate2.session.created)}`, "messages-square", "Agent session");
  if (kind === "note") return draw(el, title, candidate2.folder, "file-text", "Note");
  draw(el, title, [`Alias of ${candidate2.name}`, candidate2.folder].filter(Boolean).join(" \xB7 "), "forward", "Alias");
}
function drawHeading(el, row, note) {
  draw(el, row.heading, [note, ...row.parents.filter((p) => p !== note)].join(" \u203A "), `heading-${row.level}`, `Heading ${row.level}`);
}

// src/trigger.ts
function linkQuery(getLine, line, ch) {
  const before = getLine(line).slice(0, ch);
  const open = before.lastIndexOf("[[");
  if (open < 0 || before[open - 1] === "!" || before[open - 1] === "\\") return null;
  const text = before.slice(open + 2);
  if (/[[\]|^]/.test(text)) return null;
  if (inInlineCode(before.slice(0, open)) || inCodeBlock(getLine, line)) return null;
  const hash = text.indexOf("#");
  if (hash < 0) return { start: open + 2, text, mode: "note", note: "", word: text };
  return { start: open + 2, text, mode: "heading", note: text.slice(0, hash).trim(), word: text.slice(hash + 1) };
}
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

// src/suggest.ts
var WIDTH = 420;
var GAP = 4;
var LinkSuggest = class extends import_obsidian3.EditorSuggest {
  query = null;
  constructor(app) {
    super(app);
    this.limit = 30;
    this.box?.classList.add("link-suggest");
    for (const key of ["#", "|"]) {
      for (const modifiers of [[], ["Shift"]]) {
        this.scope.register([...modifiers], key, () => this.extend(key) ? false : void 0);
      }
    }
  }
  /** The floating box: on every suggest, but not in Obsidian's types. */
  get box() {
    return this.suggestEl;
  }
  onTrigger(cursor2, editor, _file) {
    const query = linkQuery((n) => editor.getLine(n), cursor2.line, cursor2.ch);
    this.query = query;
    return query && { start: { line: cursor2.line, ch: query.start }, end: cursor2, query: query.text };
  }
  getSuggestions(context) {
    const query = this.query;
    if (!query) return [];
    const heading = query.mode === "heading";
    this.setInstructions(
      heading ? [{ command: "\u21B5", purpose: "link to heading" }, { command: "esc", purpose: "close" }] : [{ command: "\u21B5", purpose: "link" }, { command: "#", purpose: "heading" }, { command: "|", purpose: "shown text" }]
    );
    if (!heading) return matchNotes(candidates(this.app), query.word, this.limit);
    const file = this.target(query.note, context.file);
    if (!file) return [];
    const headings = this.app.metadataCache.getFileCache(file)?.headings ?? [];
    const note = candidate(this.app, file).name;
    return matchHeadings(headings, query.word, this.limit).map((row) => ({ ...row, kind: "heading", note }));
  }
  renderSuggestion(item, el) {
    if (item.kind === "heading") drawHeading(el, item, item.note);
    else drawNote(el, item);
  }
  selectSuggestion(item, _evt) {
    const context = this.context;
    const query = this.query;
    if (!context || !query) return;
    const link = item.kind === "heading" ? `${query.note}#${headingTarget(item.heading)}` : this.linkTo(item, context.file);
    this.write(context, link);
    this.close();
  }
  /** Puts the list inside the editor's pane: narrowed to it, and moved back in from its right edge. */
  showSuggestions(items) {
    const pane = this.context?.editor?.cm?.dom.getBoundingClientRect();
    const el = this.box;
    if (el && pane?.width) el.style.width = `${Math.min(WIDTH, pane.width - GAP * 2)}px`;
    import_obsidian3.EditorSuggest.prototype.showSuggestions.call(this, items);
    if (!el || !pane?.width || !el.style.left) return;
    const max = pane.right - GAP - el.getBoundingClientRect().width;
    el.style.left = `${Math.max(pane.left + GAP, Math.min(parseFloat(el.style.left), max))}px`;
  }
  target(name, source) {
    return name ? this.app.metadataCache.getFirstLinkpathDest(name, source?.path ?? "") : source;
  }
  /** The shortest unique name, then `|` and the alias or a session's title. */
  linkTo(row, source) {
    const file = this.app.vault.getAbstractFileByPath(row.candidate.path);
    const name = this.app.metadataCache.fileToLinktext(file, source?.path ?? "");
    const shown = row.kind === "note" ? "" : shownText(row.title);
    return shown && shown !== name ? `${name}|${shown}` : name;
  }
  write(context, link) {
    const { editor, start, end } = context;
    const done = insertion(link, editor.getLine(end.line).slice(end.ch));
    const cursor2 = { line: start.line, ch: start.ch + done.cursor };
    editor.transaction({ changes: [{ from: start, to: { line: end.line, ch: end.ch + done.eat }, text: done.text }], selection: { from: cursor2 } });
  }
  /** `#` or `|` with a note chosen. False lets the key type as usual. */
  extend(key) {
    const context = this.context;
    const query = this.query;
    const item = this.suggestions;
    const row = item.values[item.selectedItem];
    if (!context || !query || query.mode !== "note" || !row || row.kind === "heading") return false;
    if (!query.word || this.target(query.word.trim(), context.file)) return false;
    const name = this.linkTo(row, context.file).split("|")[0];
    const { editor, start, end } = context;
    const after = editor.getLine(end.line).slice(end.ch);
    const done = insertion(name, after);
    if (done.text !== `${name}]]`) return false;
    const cursor2 = { line: start.line, ch: start.ch + name.length + 1 };
    const change = { from: start, to: { line: end.line, ch: end.ch + done.eat }, text: `${name}${key}]]` };
    editor.transaction({ changes: [change], selection: { from: cursor2 } }, "input");
    return true;
  }
};

// src/main.ts
var LinkSuggestionsPlugin = class extends import_obsidian4.Plugin {
  onload() {
    this.registerEditorSuggest(new LinkSuggest(this.app));
    this.registerEditorExtension(openNoteLinks(this.app));
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL29wZW4tbGlua3MudHMiLCAiLi4vc3JjL25vdGUtbGluay50cyIsICIuLi9zcmMvc3VnZ2VzdC50cyIsICIuLi9zcmMvY2FuZGlkYXRlcy50cyIsICIuLi9zcmMvaW5zZXJ0LnRzIiwgIi4uL3NyYy9tYXRjaC50cyIsICIuLi9zcmMvcm93cy50cyIsICIuLi9zcmMvdHJpZ2dlci50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gTGluayBzdWdnZXN0aW9uczogYFtbYCBvZmZlcnMgeW91ciBub3RlcywgYW5kIGAjYCBhZnRlciBhIG5hbWUgaXRzIGhlYWRpbmdzLiBBIGxpbmsgdG8gYSBub3RlIG9wZW5zIHdoaWxlIHlvdSBlZGl0LlxuaW1wb3J0IHsgUGx1Z2luIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgb3Blbk5vdGVMaW5rcyB9IGZyb20gJy4vb3Blbi1saW5rcyc7XG5pbXBvcnQgeyBMaW5rU3VnZ2VzdCB9IGZyb20gJy4vc3VnZ2VzdCc7XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIExpbmtTdWdnZXN0aW9uc1BsdWdpbiBleHRlbmRzIFBsdWdpbiB7XG4gIG9ubG9hZCgpOiB2b2lkIHtcbiAgICB0aGlzLnJlZ2lzdGVyRWRpdG9yU3VnZ2VzdChuZXcgTGlua1N1Z2dlc3QodGhpcy5hcHApKTtcbiAgICB0aGlzLnJlZ2lzdGVyRWRpdG9yRXh0ZW5zaW9uKG9wZW5Ob3RlTGlua3ModGhpcy5hcHApKTtcbiAgfVxufVxuIiwgIi8vIE9wZW5pbmcgYSBsaW5rIHRvIGEgbm90ZSBmcm9tIHRoZSBlZGl0b3I6IGEgY2xpY2sgaW4gTGl2ZSBQcmV2aWV3LCBhbmQgYSBDbWQrY2xpY2sgKEN0cmwgZWxzZXdoZXJlKSBvciB0aGUgbWlkZGxlXG4vLyBidXR0b24gaW4gZWl0aGVyIGVkaXRpbmcgbW9kZS4gV2ViIGxpbmtzIGFyZSB0aGUgZWRpdG9yJ3Mgb3duLCBhbmQgYXJlIGxlZnQgdG8gaXQuXG5pbXBvcnQgdHlwZSB7IEV4dGVuc2lvbiB9IGZyb20gJ0Bjb2RlbWlycm9yL3N0YXRlJztcbmltcG9ydCB7IEVkaXRvclZpZXcsIFZpZXdQbHVnaW4gfSBmcm9tICdAY29kZW1pcnJvci92aWV3JztcbmltcG9ydCB7IGVkaXRvckluZm9GaWVsZCwgZWRpdG9yTGl2ZVByZXZpZXdGaWVsZCwgS2V5bWFwLCBwYXJzZUxpbmt0ZXh0LCBQbGF0Zm9ybSwgdHlwZSBBcHAsIHR5cGUgUGFuZVR5cGUgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBub3RlTGlua0F0IH0gZnJvbSAnLi9ub3RlLWxpbmsnO1xuXG4vKiogSG93IGZhciB0aGUgcG9pbnRlciBtb3ZlcyB3aXRoIHRoZSBidXR0b24gZG93biBiZWZvcmUgdGhlIHByZXNzIGlzIGEgZHJhZy4gKi9cbmNvbnN0IERSQUcgPSA0O1xuXG5pbnRlcmZhY2UgSGl0IHsgbGluazogc3RyaW5nOyBzb3VyY2U6IHN0cmluZzsgZnJvbTogbnVtYmVyOyB0bzogbnVtYmVyIH1cbnR5cGUgS2V5cyA9IFBpY2s8TW91c2VFdmVudCwgJ3RhcmdldCcgfCAndHlwZScgfCAnYnV0dG9uJyB8ICdtZXRhS2V5JyB8ICdjdHJsS2V5JyB8ICdzaGlmdEtleScgfCAnYWx0S2V5Jz47XG5cbi8qKiBUaGUgbm90ZSBsaW5rIGRyYXduIHVuZGVyIGFuIGV2ZW50LCBpbiBhbiBlZGl0b3IgdGhhdCBzaG93cyBhIGZpbGUuICovXG5mdW5jdGlvbiBsaW5rVW5kZXIodmlldzogRWRpdG9yVmlldywgdGFyZ2V0OiBFdmVudFRhcmdldCB8IG51bGwpOiBIaXQgfCBudWxsIHtcbiAgY29uc3Qgc291cmNlID0gdmlldy5zdGF0ZS5maWVsZChlZGl0b3JJbmZvRmllbGQsIGZhbHNlKT8uZmlsZT8ucGF0aDtcbiAgY29uc3QgZWwgPSAodGFyZ2V0IGFzIEVsZW1lbnQgfCBudWxsKT8uY2xvc2VzdD8uKCcuY20taG1kLWludGVybmFsLWxpbmssIC5jbS1saW5rLCAuY20tdXJsJyk7XG4gIGlmIChzb3VyY2UgPT09IHVuZGVmaW5lZCB8fCAhZWwgfHwgZWwuY2xhc3NMaXN0LmNvbnRhaW5zKCdjbS1obWQtZW1iZWQnKSB8fCAhdmlldy5jb250ZW50RE9NLmNvbnRhaW5zKGVsKSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IHBvcyA9IHZpZXcucG9zQXRET00oZWwpO1xuICBjb25zdCBsaW5lID0gdmlldy5zdGF0ZS5kb2MubGluZUF0KHBvcyk7XG4gIGNvbnN0IGZvdW5kID0gbm90ZUxpbmtBdChsaW5lLnRleHQsIHBvcyAtIGxpbmUuZnJvbSk7XG4gIHJldHVybiBmb3VuZCAmJiB7IGxpbms6IGZvdW5kLmxpbmssIHNvdXJjZSwgZnJvbTogbGluZS5mcm9tICsgZm91bmQuZnJvbSwgdG86IGxpbmUuZnJvbSArIGZvdW5kLnRvIH07XG59XG5cbi8qKiBXaGVyZSBhIGNsaWNrIHRoZXJlIHdvdWxkIG9wZW4gdGhlIGxpbms6IGBmYWxzZWAgaXMgdGhpcyB0YWIsIGBudWxsYCBsZWF2ZXMgdGhlIGNsaWNrIHRvIHRoZSBlZGl0b3IuICovXG5mdW5jdGlvbiBkZXN0aW5hdGlvbihhcHA6IEFwcCwgdmlldzogRWRpdG9yVmlldywgZTogS2V5cywgaGl0OiBIaXQpOiBQYW5lVHlwZSB8IGZhbHNlIHwgbnVsbCB7XG4gIGlmIChlLmJ1dHRvbiAhPT0gMCAmJiBlLmJ1dHRvbiAhPT0gMSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IHBhbmUgPSBLZXltYXAuaXNNb2RFdmVudChlIGFzIE1vdXNlRXZlbnQpIGFzIFBhbmVUeXBlIHwgZmFsc2U7XG4gIGlmIChwYW5lKSByZXR1cm4gcGFuZTtcbiAgLy8gU2hpZnQgYWxvbmUgZXh0ZW5kcyB0aGUgc2VsZWN0aW9uLCBhbmQgQ3RybCtjbGljayBvbiBhIE1hYyBhc2tzIGZvciB0aGUgbWVudS5cbiAgaWYgKGUuc2hpZnRLZXkgfHwgZS5hbHRLZXkgfHwgZS5tZXRhS2V5IHx8IChQbGF0Zm9ybS5pc01hY09TICYmIGUuY3RybEtleSkpIHJldHVybiBudWxsO1xuICBpZiAoIXZpZXcuc3RhdGUuZmllbGQoZWRpdG9yTGl2ZVByZXZpZXdGaWVsZCwgZmFsc2UpKSByZXR1cm4gbnVsbDtcbiAgLy8gV2l0aCB0aGUgY3Vyc29yIG9yIHRoZSBzZWxlY3Rpb24gaW4gaXQsIHRoZSBsaW5rIHNob3dzIGl0cyBzb3VyY2UgYW5kIGlzIGJlaW5nIGVkaXRlZC5cbiAgaWYgKHZpZXcuc3RhdGUuc2VsZWN0aW9uLnJhbmdlcy5zb21lKChyKSA9PiByLmZyb20gPD0gaGl0LnRvICYmIHIudG8gPj0gaGl0LmZyb20pKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgeyBwYXRoIH0gPSBwYXJzZUxpbmt0ZXh0KGhpdC5saW5rKTtcbiAgcmV0dXJuICFwYXRoIHx8IGFwcC5tZXRhZGF0YUNhY2hlLmdldEZpcnN0TGlua3BhdGhEZXN0KHBhdGgsIGhpdC5zb3VyY2UpID8gZmFsc2UgOiBudWxsO1xufVxuXG4vKiogVGhlIHByZXNzIHRoYXQgbWF5IGJlY29tZSBhIGNsaWNrIG9uIGEgbGluay4gKi9cbmludGVyZmFjZSBQcmVzcyB7IGtleTogc3RyaW5nOyB4OiBudW1iZXI7IHk6IG51bWJlcjsgYW5jaG9yOiBudW1iZXIgfCBudWxsOyBkcmFnZ2VkOiBib29sZWFuIH1cblxuY29uc3Qga2V5T2YgPSAoaGl0OiBIaXQpID0+IGAke2hpdC5mcm9tfSAke2hpdC5saW5rfWA7XG5cbmV4cG9ydCBmdW5jdGlvbiBvcGVuTm90ZUxpbmtzKGFwcDogQXBwKTogRXh0ZW5zaW9uIHtcbiAgY29uc3QgcHJlc3NlcyA9IG5ldyBXZWFrTWFwPEVkaXRvclZpZXcsIFByZXNzPigpO1xuXG4gIC8qKiBTZWxlY3RzIGZyb20gd2hlcmUgdGhlIHByZXNzIHdhcywgd2hpY2ggdGhlIGVkaXRvciBjYW5ub3QgZG8gZm9yIGEgcHJlc3MgaXQgbmV2ZXIgc2F3LiAqL1xuICBmdW5jdGlvbiBmb2xsb3codmlldzogRWRpdG9yVmlldywgcHJlc3M6IFByZXNzKTogdm9pZCB7XG4gICAgY29uc3QgZG9jID0gdmlldy5kb20ub3duZXJEb2N1bWVudDtcbiAgICBjb25zdCBtb3ZlID0gKGU6IE1vdXNlRXZlbnQpID0+IHtcbiAgICAgIGlmICghKGUuYnV0dG9ucyAmIDEpKSByZXR1cm4gc3RvcCgpO1xuICAgICAgaWYgKCFwcmVzcy5kcmFnZ2VkICYmIE1hdGguaHlwb3QoZS5jbGllbnRYIC0gcHJlc3MueCwgZS5jbGllbnRZIC0gcHJlc3MueSkgPCBEUkFHKSByZXR1cm47XG4gICAgICBwcmVzcy5kcmFnZ2VkID0gdHJ1ZTtcbiAgICAgIGlmIChwcmVzcy5hbmNob3IgPT09IG51bGwpIHJldHVybjtcbiAgICAgIHZpZXcuZGlzcGF0Y2goeyBzZWxlY3Rpb246IHsgYW5jaG9yOiBwcmVzcy5hbmNob3IsIGhlYWQ6IHZpZXcucG9zQXRDb29yZHMoeyB4OiBlLmNsaWVudFgsIHk6IGUuY2xpZW50WSB9LCBmYWxzZSkgfSwgc2Nyb2xsSW50b1ZpZXc6IHRydWUsIHVzZXJFdmVudDogJ3NlbGVjdC5wb2ludGVyJyB9KTtcbiAgICAgIHZpZXcuZm9jdXMoKTtcbiAgICB9O1xuICAgIGNvbnN0IHN0b3AgPSAoKSA9PiB7XG4gICAgICBkb2MucmVtb3ZlRXZlbnRMaXN0ZW5lcignbW91c2Vtb3ZlJywgbW92ZSk7XG4gICAgICBkb2MucmVtb3ZlRXZlbnRMaXN0ZW5lcignbW91c2V1cCcsIHN0b3ApO1xuICAgIH07XG4gICAgZG9jLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlbW92ZScsIG1vdmUpO1xuICAgIGRvYy5hZGRFdmVudExpc3RlbmVyKCdtb3VzZXVwJywgc3RvcCk7XG4gIH1cblxuICAvKiogVGFrZXMgdGhlIHByZXNzLCBzbyB0aGUgY3Vyc29yIGRvZXMgbm90IG1vdmUgaW50byB0aGUgbGluayBhbmQgc2hvdyBpdHMgc291cmNlLiAqL1xuICBmdW5jdGlvbiBkb3duKGU6IE1vdXNlRXZlbnQsIHZpZXc6IEVkaXRvclZpZXcpOiBib29sZWFuIHtcbiAgICBwcmVzc2VzLmRlbGV0ZSh2aWV3KTtcbiAgICBjb25zdCBoaXQgPSBsaW5rVW5kZXIodmlldywgZS50YXJnZXQpO1xuICAgIGlmICghaGl0IHx8IGRlc3RpbmF0aW9uKGFwcCwgdmlldywgZSwgaGl0KSA9PT0gbnVsbCkgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IHByZXNzID0geyBrZXk6IGtleU9mKGhpdCksIHg6IGUuY2xpZW50WCwgeTogZS5jbGllbnRZLCBhbmNob3I6IHZpZXcucG9zQXRDb29yZHMoeyB4OiBlLmNsaWVudFgsIHk6IGUuY2xpZW50WSB9KSwgZHJhZ2dlZDogZmFsc2UgfTtcbiAgICBwcmVzc2VzLnNldCh2aWV3LCBwcmVzcyk7XG4gICAgaWYgKGUuYnV0dG9uID09PSAwKSBmb2xsb3codmlldywgcHJlc3MpO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgLyoqIGBjbGlja2AgZm9yIHRoZSBtYWluIGJ1dHRvbiwgYGF1eGNsaWNrYCBmb3IgdGhlIG1pZGRsZSBvbmUuICovXG4gIGZ1bmN0aW9uIHVwKGU6IE1vdXNlRXZlbnQsIHZpZXc6IEVkaXRvclZpZXcpOiBib29sZWFuIHtcbiAgICBjb25zdCBwcmVzcyA9IHByZXNzZXMuZ2V0KHZpZXcpO1xuICAgIHByZXNzZXMuZGVsZXRlKHZpZXcpO1xuICAgIGlmICghcHJlc3MpIHJldHVybiBmYWxzZTtcbiAgICBpZiAocHJlc3MuZHJhZ2dlZCkgcmV0dXJuIHRydWU7XG4gICAgY29uc3QgaGl0ID0gbGlua1VuZGVyKHZpZXcsIGUudGFyZ2V0KTtcbiAgICBpZiAoIWhpdCB8fCBrZXlPZihoaXQpICE9PSBwcmVzcy5rZXkpIHJldHVybiBmYWxzZTtcbiAgICBjb25zdCBwYW5lID0gZGVzdGluYXRpb24oYXBwLCB2aWV3LCBlLCBoaXQpO1xuICAgIGlmIChwYW5lID09PSBudWxsKSByZXR1cm4gZmFsc2U7XG4gICAgY29uc3QgYmVoaW5kID0gcGFuZSA9PT0gJ3RhYicgJiYgIWUuc2hpZnRLZXk7XG4gICAgdm9pZCBhcHAud29ya3NwYWNlLm9wZW5MaW5rVGV4dChoaXQubGluaywgaGl0LnNvdXJjZSwgcGFuZSwgYmVoaW5kID8geyBhY3RpdmU6IGZhbHNlIH0gOiB1bmRlZmluZWQpO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgcmV0dXJuIFtFZGl0b3JWaWV3LmRvbUV2ZW50SGFuZGxlcnMoeyBtb3VzZWRvd246IGRvd24sIGNsaWNrOiB1cCwgYXV4Y2xpY2s6IHVwIH0pLCBjdXJzb3IoYXBwKV07XG59XG5cbi8qKlxuICogVGhlIHRoZW1lIGdpdmVzIGV2ZXJ5IGxpbmsgdGhlIGhhbmQgcG9pbnRlci4gT3ZlciBhIG5vdGUgbGluayB0aGlzIHNheXMgd2hldGhlciBhIGNsaWNrIHdvdWxkIG9wZW4gaXQsIHdoaWNoXG4gKiBzdHlsZXMuY3NzIHJlYWRzLCBhbmQgZm9sbG93cyB0aGUga2V5cyBoZWxkIHdoaWxlIHRoZSBwb2ludGVyIHJlc3RzIHRoZXJlLlxuICovXG5mdW5jdGlvbiBjdXJzb3IoYXBwOiBBcHApOiBFeHRlbnNpb24ge1xuICByZXR1cm4gVmlld1BsdWdpbi5kZWZpbmUoXG4gICAgKHZpZXcpID0+IHtcbiAgICAgIGxldCBvdmVyOiBFdmVudFRhcmdldCB8IG51bGwgPSBudWxsO1xuICAgICAgY29uc3QgbWFyayA9IChlOiBPbWl0PEtleXMsICd0YXJnZXQnIHwgJ3R5cGUnIHwgJ2J1dHRvbic+KSA9PiB7XG4gICAgICAgIGNvbnN0IGhpdCA9IGxpbmtVbmRlcih2aWV3LCBvdmVyKTtcbiAgICAgICAgY29uc3QgZGF0YSA9IHZpZXcuc2Nyb2xsRE9NLmRhdGFzZXQ7XG4gICAgICAgIGlmICghaGl0KSByZXR1cm4gdm9pZCBkZWxldGUgZGF0YS5ub3RlTGluaztcbiAgICAgICAgY29uc3Qga2V5czogS2V5cyA9IHsgdGFyZ2V0OiBvdmVyLCB0eXBlOiAnbW91c2Vtb3ZlJywgYnV0dG9uOiAwLCBtZXRhS2V5OiBlLm1ldGFLZXksIGN0cmxLZXk6IGUuY3RybEtleSwgc2hpZnRLZXk6IGUuc2hpZnRLZXksIGFsdEtleTogZS5hbHRLZXkgfTtcbiAgICAgICAgZGF0YS5ub3RlTGluayA9IGRlc3RpbmF0aW9uKGFwcCwgdmlldywga2V5cywgaGl0KSA9PT0gbnVsbCA/ICd0ZXh0JyA6ICdvcGVuJztcbiAgICAgIH07XG4gICAgICBjb25zdCBtb3ZlID0gKGU6IE1vdXNlRXZlbnQpID0+IHtcbiAgICAgICAgb3ZlciA9IGUudGFyZ2V0O1xuICAgICAgICBtYXJrKGUpO1xuICAgICAgfTtcbiAgICAgIGNvbnN0IGtleSA9IChlOiBLZXlib2FyZEV2ZW50KSA9PiB7XG4gICAgICAgIGlmIChvdmVyKSBtYXJrKGUpO1xuICAgICAgfTtcbiAgICAgIGNvbnN0IGxlYXZlID0gKCkgPT4ge1xuICAgICAgICBvdmVyID0gbnVsbDtcbiAgICAgICAgZGVsZXRlIHZpZXcuc2Nyb2xsRE9NLmRhdGFzZXQubm90ZUxpbms7XG4gICAgICB9O1xuICAgICAgY29uc3Qgd2luID0gdmlldy5kb20ub3duZXJEb2N1bWVudC5kZWZhdWx0VmlldyE7XG4gICAgICB2aWV3LnNjcm9sbERPTS5hZGRFdmVudExpc3RlbmVyKCdtb3VzZW1vdmUnLCBtb3ZlKTtcbiAgICAgIHZpZXcuc2Nyb2xsRE9NLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlbGVhdmUnLCBsZWF2ZSk7XG4gICAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIGtleSwgdHJ1ZSk7XG4gICAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5dXAnLCBrZXksIHRydWUpO1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgZGVzdHJveSgpIHtcbiAgICAgICAgICBsZWF2ZSgpO1xuICAgICAgICAgIHZpZXcuc2Nyb2xsRE9NLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ21vdXNlbW92ZScsIG1vdmUpO1xuICAgICAgICAgIHZpZXcuc2Nyb2xsRE9NLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ21vdXNlbGVhdmUnLCBsZWF2ZSk7XG4gICAgICAgICAgd2luLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBrZXksIHRydWUpO1xuICAgICAgICAgIHdpbi5yZW1vdmVFdmVudExpc3RlbmVyKCdrZXl1cCcsIGtleSwgdHJ1ZSk7XG4gICAgICAgIH0sXG4gICAgICB9O1xuICAgIH0sXG4gICk7XG59XG4iLCAiLy8gVGhlIGxpbmsgdG8gYSBub3RlIHdyaXR0ZW4gYXQgYSBwbGFjZSBpbiBhIGxpbmUuIFB1cmU6IGl0IHJlYWRzIHRleHQsIG5vdCB0aGUgZWRpdG9yLCB3aGljaCBrZWVwcyBmZW5jZWQgY29kZSBvdXRcbi8vIGl0c2VsZiAobm90aGluZyBpbiBhIGNvZGUgYmxvY2sgaXMgZHJhd24gYXMgYSBsaW5rKS5cblxuZXhwb3J0IGludGVyZmFjZSBOb3RlTGluayB7XG4gIC8qKiBXaGF0IGBvcGVuTGlua1RleHRgIHRha2VzOiBgTm90ZWAsIGBOb3RlI0hlYWRpbmdgIG9yIGAjSGVhZGluZ2AuICovXG4gIGxpbms6IHN0cmluZztcbiAgLyoqIENvbHVtbnMgb2YgdGhlIHdob2xlIGxpbms6IGBmcm9tYCBpcyBpdHMgZmlyc3QgY2hhcmFjdGVyLCBgdG9gIGlzIGp1c3QgcGFzdCBpdHMgbGFzdC4gKi9cbiAgZnJvbTogbnVtYmVyO1xuICB0bzogbnVtYmVyO1xufVxuXG5jb25zdCBXSUtJID0gL1xcW1xcWyhbXltcXF1dKylcXF1cXF0vZztcbi8vIGBbdGV4dF0oYWRkcmVzcyBcInRpdGxlXCIpYDogdGhlIGFkZHJlc3MgbWF5IGJlIGluIGFuZ2xlIGJyYWNrZXRzLCBvciBob2xkIG9uZSBsZXZlbCBvZiBwYXJlbnRoZXNlcy5cbmNvbnN0IE1BUktET1dOID0gL1xcWyg/OlteW1xcXV18XFxbW15cXF1dKlxcXSkqXFxdXFwoXFxzKig8W148Pl0qPnwoPzpbXigpXFxzXXxcXChbXigpXFxzXSpcXCkpKikoPzpcXHMrKD86XCJbXlwiXSpcInwnW14nXSonKSk/XFxzKlxcKS9nO1xuY29uc3QgU0NIRU1FID0gL14oW2Etel1bYS16MC05Ky4tXSo6fFxcL1xcLykvaTtcblxuLyoqIFRoZSBsaW5lIHdpdGggdGhlIGluc2lkZSBvZiBpdHMgY29kZSBzcGFucyBibGFua2VkLCBzbyBicmFja2V0cyBpbiBjb2RlIGFyZSBub3QgcmVhZCBhcyBsaW5rcy4gKi9cbmZ1bmN0aW9uIHdpdGhvdXRDb2RlKGxpbmU6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiBsaW5lLnJlcGxhY2UoLyg/PCFgKShgKykoPyFgKShbXFxzXFxTXSo/W15gXSlcXDEoPyFgKS9nLCAoc3BhbikgPT4gJ1xcdTAwMDEnLnJlcGVhdChzcGFuLmxlbmd0aCkpO1xufVxuXG4vKiogTm90IGFuIGVtYmVkLCBhbmQgbm90IGVzY2FwZWQuICovXG5mdW5jdGlvbiBpc0xpbmsodGV4dDogc3RyaW5nLCBhdDogbnVtYmVyKTogYm9vbGVhbiB7XG4gIHJldHVybiB0ZXh0W2F0IC0gMV0gIT09ICchJyAmJiB0ZXh0W2F0IC0gMV0gIT09ICdcXFxcJztcbn1cblxuZnVuY3Rpb24gZGVjb2RlZChhZGRyZXNzOiBzdHJpbmcpOiBzdHJpbmcge1xuICB0cnkge1xuICAgIHJldHVybiBkZWNvZGVVUklDb21wb25lbnQoYWRkcmVzcyk7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBhZGRyZXNzO1xuICB9XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBub3RlTGlua0F0KGxpbmU6IHN0cmluZywgY2g6IG51bWJlcik6IE5vdGVMaW5rIHwgbnVsbCB7XG4gIGNvbnN0IHRleHQgPSB3aXRob3V0Q29kZShsaW5lKTtcbiAgZm9yIChjb25zdCBwYXR0ZXJuIG9mIFtXSUtJLCBNQVJLRE9XTl0pIHtcbiAgICBmb3IgKGNvbnN0IG1hdGNoIG9mIHRleHQubWF0Y2hBbGwocGF0dGVybikpIHtcbiAgICAgIGNvbnN0IGZyb20gPSBtYXRjaC5pbmRleDtcbiAgICAgIGNvbnN0IHRvID0gZnJvbSArIG1hdGNoWzBdLmxlbmd0aDtcbiAgICAgIGlmIChjaCA8IGZyb20gfHwgY2ggPj0gdG8gfHwgIWlzTGluayh0ZXh0LCBmcm9tKSkgY29udGludWU7XG4gICAgICAvLyBSZWFkIGZyb20gdGhlIGxpbmUgaXRzZWxmOiBhIGhlYWRpbmcncyBuYW1lIG1heSBob2xkIGNvZGUuXG4gICAgICBjb25zdCB3cml0dGVuID0gbGluZS5zbGljZShmcm9tLCB0byk7XG4gICAgICBsZXQgbGluazogc3RyaW5nO1xuICAgICAgaWYgKHBhdHRlcm4gPT09IFdJS0kpIHtcbiAgICAgICAgLy8gSW4gYSB0YWJsZSB0aGUgcGlwZSBpcyB3cml0dGVuIGBcXHxgLlxuICAgICAgICBsaW5rID0gd3JpdHRlbi5zbGljZSgyLCAtMikuc3BsaXQoJ3wnKVswXSEucmVwbGFjZSgvXFxcXCQvLCAnJykudHJpbSgpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY29uc3QgYWRkcmVzcyA9IHdyaXR0ZW4ubWF0Y2gobmV3IFJlZ0V4cChgXiR7TUFSS0RPV04uc291cmNlfSRgKSk/LlsxXT8ucmVwbGFjZSgvXjx8PiQvZywgJycpID8/ICcnO1xuICAgICAgICBpZiAoU0NIRU1FLnRlc3QoYWRkcmVzcykpIGNvbnRpbnVlO1xuICAgICAgICBsaW5rID0gZGVjb2RlZChhZGRyZXNzKS50cmltKCk7XG4gICAgICB9XG4gICAgICBpZiAobGluaykgcmV0dXJuIHsgbGluaywgZnJvbSwgdG8gfTtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIG51bGw7XG59XG4iLCAiLy8gVGhlIGxpc3QgaXRzZWxmOiBvcGVucyBhZnRlciBgW1tgLCBvZmZlcnMgbm90ZXMsIHRoZW4gYSBub3RlJ3MgaGVhZGluZ3MgYWZ0ZXIgYCNgLCBhbmQgd3JpdGVzIHRoZSBsaW5rLlxuaW1wb3J0IHsgRWRpdG9yU3VnZ2VzdCwgdHlwZSBBcHAsIHR5cGUgRWRpdG9yLCB0eXBlIEVkaXRvclBvc2l0aW9uLCB0eXBlIEVkaXRvclN1Z2dlc3RDb250ZXh0LCB0eXBlIEVkaXRvclN1Z2dlc3RUcmlnZ2VySW5mbywgdHlwZSBURmlsZSB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IGNhbmRpZGF0ZSwgY2FuZGlkYXRlcyB9IGZyb20gJy4vY2FuZGlkYXRlcyc7XG5pbXBvcnQgeyBoZWFkaW5nVGFyZ2V0LCBpbnNlcnRpb24sIHNob3duVGV4dCB9IGZyb20gJy4vaW5zZXJ0JztcbmltcG9ydCB7IG1hdGNoSGVhZGluZ3MsIG1hdGNoTm90ZXMsIHR5cGUgSGVhZGluZ1JvdywgdHlwZSBSb3cgfSBmcm9tICcuL21hdGNoJztcbmltcG9ydCB7IGRyYXdIZWFkaW5nLCBkcmF3Tm90ZSB9IGZyb20gJy4vcm93cyc7XG5pbXBvcnQgeyBsaW5rUXVlcnksIHR5cGUgTGlua1F1ZXJ5IH0gZnJvbSAnLi90cmlnZ2VyJztcblxuZXhwb3J0IHR5cGUgSXRlbSA9IFJvdyB8IChIZWFkaW5nUm93ICYgeyBraW5kOiAnaGVhZGluZyc7IG5vdGU6IHN0cmluZyB9KTtcblxuY29uc3QgV0lEVEggPSA0MjA7XG5jb25zdCBHQVAgPSA0O1xuXG5leHBvcnQgY2xhc3MgTGlua1N1Z2dlc3QgZXh0ZW5kcyBFZGl0b3JTdWdnZXN0PEl0ZW0+IHtcbiAgcHJpdmF0ZSBxdWVyeTogTGlua1F1ZXJ5IHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IoYXBwOiBBcHApIHtcbiAgICBzdXBlcihhcHApO1xuICAgIHRoaXMubGltaXQgPSAzMDtcbiAgICB0aGlzLmJveD8uY2xhc3NMaXN0LmFkZCgnbGluay1zdWdnZXN0Jyk7XG4gICAgLy8gYCNgIGFuZCBgfGAgdGFrZSB0aGUgY2hvc2VuIG5vdGUgYW5kIGNhcnJ5IG9uOiBpdHMgaGVhZGluZ3MsIG9yIHRoZSB0ZXh0IHRvIHNob3cuXG4gICAgZm9yIChjb25zdCBrZXkgb2YgWycjJywgJ3wnXSkge1xuICAgICAgZm9yIChjb25zdCBtb2RpZmllcnMgb2YgW1tdLCBbJ1NoaWZ0J11dIGFzIGNvbnN0KSB7XG4gICAgICAgIHRoaXMuc2NvcGUucmVnaXN0ZXIoWy4uLm1vZGlmaWVyc10sIGtleSwgKCkgPT4gKHRoaXMuZXh0ZW5kKGtleSkgPyBmYWxzZSA6IHVuZGVmaW5lZCkpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIC8qKiBUaGUgZmxvYXRpbmcgYm94OiBvbiBldmVyeSBzdWdnZXN0LCBidXQgbm90IGluIE9ic2lkaWFuJ3MgdHlwZXMuICovXG4gIHByaXZhdGUgZ2V0IGJveCgpOiBIVE1MRWxlbWVudCB8IHVuZGVmaW5lZCB7XG4gICAgcmV0dXJuICh0aGlzIGFzIHVua25vd24gYXMgeyBzdWdnZXN0RWw/OiBIVE1MRWxlbWVudCB9KS5zdWdnZXN0RWw7XG4gIH1cblxuICBvblRyaWdnZXIoY3Vyc29yOiBFZGl0b3JQb3NpdGlvbiwgZWRpdG9yOiBFZGl0b3IsIF9maWxlOiBURmlsZSB8IG51bGwpOiBFZGl0b3JTdWdnZXN0VHJpZ2dlckluZm8gfCBudWxsIHtcbiAgICBjb25zdCBxdWVyeSA9IGxpbmtRdWVyeSgobikgPT4gZWRpdG9yLmdldExpbmUobiksIGN1cnNvci5saW5lLCBjdXJzb3IuY2gpO1xuICAgIHRoaXMucXVlcnkgPSBxdWVyeTtcbiAgICByZXR1cm4gcXVlcnkgJiYgeyBzdGFydDogeyBsaW5lOiBjdXJzb3IubGluZSwgY2g6IHF1ZXJ5LnN0YXJ0IH0sIGVuZDogY3Vyc29yLCBxdWVyeTogcXVlcnkudGV4dCB9O1xuICB9XG5cbiAgZ2V0U3VnZ2VzdGlvbnMoY29udGV4dDogRWRpdG9yU3VnZ2VzdENvbnRleHQpOiBJdGVtW10ge1xuICAgIGNvbnN0IHF1ZXJ5ID0gdGhpcy5xdWVyeTtcbiAgICBpZiAoIXF1ZXJ5KSByZXR1cm4gW107XG4gICAgY29uc3QgaGVhZGluZyA9IHF1ZXJ5Lm1vZGUgPT09ICdoZWFkaW5nJztcbiAgICB0aGlzLnNldEluc3RydWN0aW9ucyhcbiAgICAgIGhlYWRpbmdcbiAgICAgICAgPyBbeyBjb21tYW5kOiAnXHUyMUI1JywgcHVycG9zZTogJ2xpbmsgdG8gaGVhZGluZycgfSwgeyBjb21tYW5kOiAnZXNjJywgcHVycG9zZTogJ2Nsb3NlJyB9XVxuICAgICAgICA6IFt7IGNvbW1hbmQ6ICdcdTIxQjUnLCBwdXJwb3NlOiAnbGluaycgfSwgeyBjb21tYW5kOiAnIycsIHB1cnBvc2U6ICdoZWFkaW5nJyB9LCB7IGNvbW1hbmQ6ICd8JywgcHVycG9zZTogJ3Nob3duIHRleHQnIH1dLFxuICAgICk7XG4gICAgaWYgKCFoZWFkaW5nKSByZXR1cm4gbWF0Y2hOb3RlcyhjYW5kaWRhdGVzKHRoaXMuYXBwKSwgcXVlcnkud29yZCwgdGhpcy5saW1pdCk7XG4gICAgY29uc3QgZmlsZSA9IHRoaXMudGFyZ2V0KHF1ZXJ5Lm5vdGUsIGNvbnRleHQuZmlsZSk7XG4gICAgaWYgKCFmaWxlKSByZXR1cm4gW107XG4gICAgY29uc3QgaGVhZGluZ3MgPSB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlKT8uaGVhZGluZ3MgPz8gW107XG4gICAgY29uc3Qgbm90ZSA9IGNhbmRpZGF0ZSh0aGlzLmFwcCwgZmlsZSkubmFtZTtcbiAgICByZXR1cm4gbWF0Y2hIZWFkaW5ncyhoZWFkaW5ncywgcXVlcnkud29yZCwgdGhpcy5saW1pdCkubWFwKChyb3cpID0+ICh7IC4uLnJvdywga2luZDogJ2hlYWRpbmcnIGFzIGNvbnN0LCBub3RlIH0pKTtcbiAgfVxuXG4gIHJlbmRlclN1Z2dlc3Rpb24oaXRlbTogSXRlbSwgZWw6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgaWYgKGl0ZW0ua2luZCA9PT0gJ2hlYWRpbmcnKSBkcmF3SGVhZGluZyhlbCwgaXRlbSwgaXRlbS5ub3RlKTtcbiAgICBlbHNlIGRyYXdOb3RlKGVsLCBpdGVtKTtcbiAgfVxuXG4gIHNlbGVjdFN1Z2dlc3Rpb24oaXRlbTogSXRlbSwgX2V2dDogTW91c2VFdmVudCB8IEtleWJvYXJkRXZlbnQpOiB2b2lkIHtcbiAgICBjb25zdCBjb250ZXh0ID0gdGhpcy5jb250ZXh0O1xuICAgIGNvbnN0IHF1ZXJ5ID0gdGhpcy5xdWVyeTtcbiAgICBpZiAoIWNvbnRleHQgfHwgIXF1ZXJ5KSByZXR1cm47XG4gICAgY29uc3QgbGluayA9IGl0ZW0ua2luZCA9PT0gJ2hlYWRpbmcnID8gYCR7cXVlcnkubm90ZX0jJHtoZWFkaW5nVGFyZ2V0KGl0ZW0uaGVhZGluZyl9YCA6IHRoaXMubGlua1RvKGl0ZW0sIGNvbnRleHQuZmlsZSk7XG4gICAgdGhpcy53cml0ZShjb250ZXh0LCBsaW5rKTtcbiAgICB0aGlzLmNsb3NlKCk7XG4gIH1cblxuICAvKiogUHV0cyB0aGUgbGlzdCBpbnNpZGUgdGhlIGVkaXRvcidzIHBhbmU6IG5hcnJvd2VkIHRvIGl0LCBhbmQgbW92ZWQgYmFjayBpbiBmcm9tIGl0cyByaWdodCBlZGdlLiAqL1xuICBzaG93U3VnZ2VzdGlvbnMoaXRlbXM6IEl0ZW1bXSk6IHZvaWQge1xuICAgIGNvbnN0IHBhbmUgPSAodGhpcy5jb250ZXh0Py5lZGl0b3IgYXMgdW5rbm93biBhcyB7IGNtPzogeyBkb206IEhUTUxFbGVtZW50IH0gfSB8IHVuZGVmaW5lZCk/LmNtPy5kb20uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgZWwgPSB0aGlzLmJveDtcbiAgICBpZiAoZWwgJiYgcGFuZT8ud2lkdGgpIGVsLnN0eWxlLndpZHRoID0gYCR7TWF0aC5taW4oV0lEVEgsIHBhbmUud2lkdGggLSBHQVAgKiAyKX1weGA7XG4gICAgKEVkaXRvclN1Z2dlc3QucHJvdG90eXBlIGFzIHVua25vd24gYXMgeyBzaG93U3VnZ2VzdGlvbnModjogSXRlbVtdKTogdm9pZCB9KS5zaG93U3VnZ2VzdGlvbnMuY2FsbCh0aGlzLCBpdGVtcyk7XG4gICAgaWYgKCFlbCB8fCAhcGFuZT8ud2lkdGggfHwgIWVsLnN0eWxlLmxlZnQpIHJldHVybjtcbiAgICBjb25zdCBtYXggPSBwYW5lLnJpZ2h0IC0gR0FQIC0gZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkud2lkdGg7XG4gICAgZWwuc3R5bGUubGVmdCA9IGAke01hdGgubWF4KHBhbmUubGVmdCArIEdBUCwgTWF0aC5taW4ocGFyc2VGbG9hdChlbC5zdHlsZS5sZWZ0KSwgbWF4KSl9cHhgO1xuICB9XG5cbiAgcHJpdmF0ZSB0YXJnZXQobmFtZTogc3RyaW5nLCBzb3VyY2U6IFRGaWxlIHwgbnVsbCk6IFRGaWxlIHwgbnVsbCB7XG4gICAgcmV0dXJuIG5hbWUgPyB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpcnN0TGlua3BhdGhEZXN0KG5hbWUsIHNvdXJjZT8ucGF0aCA/PyAnJykgOiBzb3VyY2U7XG4gIH1cblxuICAvKiogVGhlIHNob3J0ZXN0IHVuaXF1ZSBuYW1lLCB0aGVuIGB8YCBhbmQgdGhlIGFsaWFzIG9yIGEgc2Vzc2lvbidzIHRpdGxlLiAqL1xuICBwcml2YXRlIGxpbmtUbyhyb3c6IFJvdywgc291cmNlOiBURmlsZSB8IG51bGwpOiBzdHJpbmcge1xuICAgIGNvbnN0IGZpbGUgPSB0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocm93LmNhbmRpZGF0ZS5wYXRoKSBhcyBURmlsZTtcbiAgICBjb25zdCBuYW1lID0gdGhpcy5hcHAubWV0YWRhdGFDYWNoZS5maWxlVG9MaW5rdGV4dChmaWxlLCBzb3VyY2U/LnBhdGggPz8gJycpO1xuICAgIGNvbnN0IHNob3duID0gcm93LmtpbmQgPT09ICdub3RlJyA/ICcnIDogc2hvd25UZXh0KHJvdy50aXRsZSk7XG4gICAgcmV0dXJuIHNob3duICYmIHNob3duICE9PSBuYW1lID8gYCR7bmFtZX18JHtzaG93bn1gIDogbmFtZTtcbiAgfVxuXG4gIHByaXZhdGUgd3JpdGUoY29udGV4dDogRWRpdG9yU3VnZ2VzdENvbnRleHQsIGxpbms6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IHsgZWRpdG9yLCBzdGFydCwgZW5kIH0gPSBjb250ZXh0O1xuICAgIGNvbnN0IGRvbmUgPSBpbnNlcnRpb24obGluaywgZWRpdG9yLmdldExpbmUoZW5kLmxpbmUpLnNsaWNlKGVuZC5jaCkpO1xuICAgIGNvbnN0IGN1cnNvciA9IHsgbGluZTogc3RhcnQubGluZSwgY2g6IHN0YXJ0LmNoICsgZG9uZS5jdXJzb3IgfTtcbiAgICBlZGl0b3IudHJhbnNhY3Rpb24oeyBjaGFuZ2VzOiBbeyBmcm9tOiBzdGFydCwgdG86IHsgbGluZTogZW5kLmxpbmUsIGNoOiBlbmQuY2ggKyBkb25lLmVhdCB9LCB0ZXh0OiBkb25lLnRleHQgfV0sIHNlbGVjdGlvbjogeyBmcm9tOiBjdXJzb3IgfSB9KTtcbiAgfVxuXG4gIC8qKiBgI2Agb3IgYHxgIHdpdGggYSBub3RlIGNob3Nlbi4gRmFsc2UgbGV0cyB0aGUga2V5IHR5cGUgYXMgdXN1YWwuICovXG4gIHByaXZhdGUgZXh0ZW5kKGtleTogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgY29uc3QgY29udGV4dCA9IHRoaXMuY29udGV4dDtcbiAgICBjb25zdCBxdWVyeSA9IHRoaXMucXVlcnk7XG4gICAgY29uc3QgaXRlbSA9ICh0aGlzIGFzIHVua25vd24gYXMgeyBzdWdnZXN0aW9uczogeyB2YWx1ZXM6IEl0ZW1bXTsgc2VsZWN0ZWRJdGVtOiBudW1iZXIgfSB9KS5zdWdnZXN0aW9ucztcbiAgICBjb25zdCByb3cgPSBpdGVtLnZhbHVlc1tpdGVtLnNlbGVjdGVkSXRlbV07XG4gICAgaWYgKCFjb250ZXh0IHx8ICFxdWVyeSB8fCBxdWVyeS5tb2RlICE9PSAnbm90ZScgfHwgIXJvdyB8fCByb3cua2luZCA9PT0gJ2hlYWRpbmcnKSByZXR1cm4gZmFsc2U7XG4gICAgLy8gQSBuYW1lIHR5cGVkIGluIGZ1bGwgaXMgdGhlIHVzZXIncyBvd246IHRoZSBrZXkganVzdCB0eXBlcy5cbiAgICBpZiAoIXF1ZXJ5LndvcmQgfHwgdGhpcy50YXJnZXQocXVlcnkud29yZC50cmltKCksIGNvbnRleHQuZmlsZSkpIHJldHVybiBmYWxzZTtcbiAgICAvLyBBIHNlc3Npb24gb3IgYWxpYXMgYWxyZWFkeSBzaG93cyBpdHMgb3duIHRleHQ7IGEgaGVhZGluZyBnb2VzIGJlZm9yZSBpdC5cbiAgICBjb25zdCBuYW1lID0gdGhpcy5saW5rVG8ocm93LCBjb250ZXh0LmZpbGUpLnNwbGl0KCd8JylbMF0hO1xuICAgIGNvbnN0IHsgZWRpdG9yLCBzdGFydCwgZW5kIH0gPSBjb250ZXh0O1xuICAgIGNvbnN0IGFmdGVyID0gZWRpdG9yLmdldExpbmUoZW5kLmxpbmUpLnNsaWNlKGVuZC5jaCk7XG4gICAgY29uc3QgZG9uZSA9IGluc2VydGlvbihuYW1lLCBhZnRlcik7XG4gICAgLy8gRWRpdGluZyBhIGxpbmsgdGhhdCBhbHJlYWR5IGhhcyBhIGhlYWRpbmcgb3Igc2hvd24gdGV4dDogdGhlIGtleSBqdXN0IHR5cGVzLlxuICAgIGlmIChkb25lLnRleHQgIT09IGAke25hbWV9XV1gKSByZXR1cm4gZmFsc2U7XG4gICAgY29uc3QgY3Vyc29yID0geyBsaW5lOiBzdGFydC5saW5lLCBjaDogc3RhcnQuY2ggKyBuYW1lLmxlbmd0aCArIDEgfTtcbiAgICBjb25zdCBjaGFuZ2UgPSB7IGZyb206IHN0YXJ0LCB0bzogeyBsaW5lOiBlbmQubGluZSwgY2g6IGVuZC5jaCArIGRvbmUuZWF0IH0sIHRleHQ6IGAke25hbWV9JHtrZXl9XV1gIH07XG4gICAgZWRpdG9yLnRyYW5zYWN0aW9uKHsgY2hhbmdlczogW2NoYW5nZV0sIHNlbGVjdGlvbjogeyBmcm9tOiBjdXJzb3IgfSB9LCAnaW5wdXQnKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxufVxuIiwgIi8vIFRoZSB2YXVsdCdzIG5vdGVzIGFzIGNhbmRpZGF0ZXMgZm9yIHRoZSBsaXN0LCB3aXRoIGFsaWFzZXMgYW5kIGFnZW50IHNlc3Npb25zIHJlYWQgZnJvbSBmcm9udG1hdHRlci5cbmltcG9ydCB0eXBlIHsgQXBwLCBURmlsZSB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgQ2FuZGlkYXRlIH0gZnJvbSAnLi9tYXRjaCc7XG5cbmZ1bmN0aW9uIGFsaWFzTGlzdCh2YWx1ZTogdW5rbm93bik6IHN0cmluZ1tdIHtcbiAgY29uc3QgbGlzdCA9IHR5cGVvZiB2YWx1ZSA9PT0gJ3N0cmluZycgPyB2YWx1ZS5zcGxpdCgnLCcpIDogQXJyYXkuaXNBcnJheSh2YWx1ZSkgPyB2YWx1ZSA6IFtdO1xuICByZXR1cm4gbGlzdC5tYXAoKGEpID0+IFN0cmluZyhhID8/ICcnKS50cmltKCkpLmZpbHRlcihCb29sZWFuKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNhbmRpZGF0ZShhcHA6IEFwcCwgZmlsZTogVEZpbGUpOiBDYW5kaWRhdGUge1xuICBjb25zdCBmbSA9IGFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlKT8uZnJvbnRtYXR0ZXIgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmRlZmluZWQ7XG4gIGNvbnN0IGZvbGRlciA9IGZpbGUucGF0aC5zbGljZSgwLCBNYXRoLm1heCgwLCBmaWxlLnBhdGgubGVuZ3RoIC0gZmlsZS5uYW1lLmxlbmd0aCAtIDEpKTtcbiAgY29uc3QgYmFzZSA9IHsgcGF0aDogZmlsZS5wYXRoLCBmb2xkZXIsIG10aW1lOiBmaWxlLnN0YXQubXRpbWUsIGFsaWFzZXM6IGFsaWFzTGlzdChmbT8uYWxpYXNlcyA/PyBmbT8uYWxpYXMpIH07XG4gIGlmIChmbT8uaGVsZW5pdGUgIT09ICdzZXNzaW9uJykgcmV0dXJuIHsgLi4uYmFzZSwgbmFtZTogZmlsZS5iYXNlbmFtZSB9O1xuICBjb25zdCBjcmVhdGVkID0gRGF0ZS5wYXJzZShTdHJpbmcoZm0uY3JlYXRlZCA/PyAnJykpIHx8IGZpbGUuc3RhdC5jdGltZTtcbiAgcmV0dXJuIHsgLi4uYmFzZSwgbmFtZTogU3RyaW5nKGZtLnRpdGxlID8/ICcnKS50cmltKCkgfHwgZmlsZS5iYXNlbmFtZSwgYWxpYXNlczogW10sIHNlc3Npb246IHsgY3JlYXRlZCB9IH07XG59XG5cbmV4cG9ydCBjb25zdCBjYW5kaWRhdGVzID0gKGFwcDogQXBwKTogQ2FuZGlkYXRlW10gPT4gYXBwLnZhdWx0LmdldE1hcmtkb3duRmlsZXMoKS5tYXAoKGYpID0+IGNhbmRpZGF0ZShhcHAsIGYpKTtcbiIsICIvLyBXaGF0IEVudGVyIHdyaXRlczogdGhlIGxpbmssIGFuZCBleGFjdGx5IG9uZSBjbG9zaW5nIGBdXWAgd2hhdGV2ZXIgd2FzIGFscmVhZHkgYWZ0ZXIgdGhlIGN1cnNvci5cblxuZXhwb3J0IGludGVyZmFjZSBJbnNlcnRpb24ge1xuICAvKiogR29lcyBhZnRlciB0aGUgYFtbYCwgcmVwbGFjaW5nIHRoZSB0eXBlZCB0ZXh0IGFuZCBgZWF0YCBjaGFyYWN0ZXJzIGFmdGVyIGl0LiAqL1xuICB0ZXh0OiBzdHJpbmc7XG4gIGVhdDogbnVtYmVyO1xuICAvKiogV2hlcmUgdGhlIGN1cnNvciBsYW5kcywgY291bnRlZCBmcm9tIHRoZSBgW1tgJ3MgZW5kLiAqL1xuICBjdXJzb3I6IG51bWJlcjtcbn1cblxuLyoqXG4gKiBAcGFyYW0gbGluayB0aGUgdGFyZ2V0LCBzdWNoIGFzIGBOb3RlYCwgYE5vdGUjSGVhZGluZ2Agb3IgYE5vdGV8YWxpYXNgXG4gKiBAcGFyYW0gYWZ0ZXIgdGhlIHJlc3Qgb2YgdGhlIGxpbmUsIGZyb20gdGhlIGN1cnNvclxuICovXG5leHBvcnQgZnVuY3Rpb24gaW5zZXJ0aW9uKGxpbms6IHN0cmluZywgYWZ0ZXI6IHN0cmluZyk6IEluc2VydGlvbiB7XG4gIC8vIEluc2lkZSBhIGxpbmsgdGhhdCBhbHJlYWR5IGhhcyBpdHMgb3duIGhlYWRpbmcgb3Igc2hvd24gdGV4dDogc3dhcCB0aGUgbmFtZSBhbmQga2VlcCB0aGF0IHRhaWwuXG4gIGNvbnN0IHRhaWwgPSAvXihbXltcXF18I10qKShbfCNdW15bXFxdXSopXFxdXFxdLy5leGVjKGFmdGVyKTtcbiAgaWYgKHRhaWwpIHtcbiAgICBjb25zdCBuYW1lID0gbGluay5zcGxpdCgnfCcpWzBdITtcbiAgICByZXR1cm4geyB0ZXh0OiBuYW1lLCBlYXQ6IHRhaWxbMV0hLmxlbmd0aCwgY3Vyc29yOiBuYW1lLmxlbmd0aCArIHRhaWxbMl0hLmxlbmd0aCArIDIgfTtcbiAgfVxuICAvLyBCcmFja2V0cyBhbHJlYWR5IHRoZXJlIChvciB0aGUgcmVzdCBvZiBhIGxpbmsgYmVpbmcgZWRpdGVkKSBhcmUgcmVwbGFjZWQsIG5ldmVyIGRvdWJsZWQuXG4gIGNvbnN0IGNsb3NlZCA9IC9eW15bXFxdfCNdKlxcXVxcXS8uZXhlYyhhZnRlcikgPz8gL15cXF0vLmV4ZWMoYWZ0ZXIpO1xuICByZXR1cm4geyB0ZXh0OiBgJHtsaW5rfV1dYCwgZWF0OiBjbG9zZWQgPyBjbG9zZWRbMF0ubGVuZ3RoIDogMCwgY3Vyc29yOiBsaW5rLmxlbmd0aCArIDIgfTtcbn1cblxuLyoqIEEgaGVhZGluZyBhcyBhIGxpbmsgY2FuIG5hbWUgaXQ6IHRoZSBjaGFyYWN0ZXJzIHRoYXQgZW5kIG9yIHNwbGl0IGEgbGluayBhcmUgZHJvcHBlZC4gKi9cbmV4cG9ydCBjb25zdCBoZWFkaW5nVGFyZ2V0ID0gKGhlYWRpbmc6IHN0cmluZykgPT4gaGVhZGluZy5yZXBsYWNlKC8lJXxcXFtcXFt8XFxdXFxdfFsjfF46XFxcXF0vZywgJyAnKS5yZXBsYWNlKC9cXHMrL2csICcgJykudHJpbSgpO1xuXG4vKiogVGV4dCBzaG93biBhZnRlciBgfGA6IGl0IGNhbm5vdCBjbG9zZSB0aGUgbGluayBvciBzcGxpdCBpdC4gKi9cbmV4cG9ydCBjb25zdCBzaG93blRleHQgPSAodGV4dDogc3RyaW5nKSA9PiB0ZXh0LnJlcGxhY2UoL1xcW1xcW3xcXF1cXF18W1tcXF18XS9nLCAnICcpLnJlcGxhY2UoL1xccysvZywgJyAnKS50cmltKCk7XG4iLCAiLy8gV2hhdCB0aGUgbGlzdCBzaG93cyBhbmQgaW4gd2hhdCBvcmRlcjogbmFtZXMgdGhhdCBzdGFydCB3aXRoIHRoZSB3b3JkLCB0aGVuIGFsaWFzZXMsIHRoZW4gb3RoZXIgbWF0Y2hlcywgdGhlbiBzZXNzaW9ucy5cblxuZXhwb3J0IGludGVyZmFjZSBDYW5kaWRhdGUge1xuICBwYXRoOiBzdHJpbmc7XG4gIC8qKiBUaGUgZmlsZSBuYW1lIHdpdGhvdXQgYC5tZGAsIG9yIGFuIGFnZW50IHNlc3Npb24ncyB0aXRsZS4gKi9cbiAgbmFtZTogc3RyaW5nO1xuICAvKiogU2hvd24gdW5kZXIgdGhlIG5hbWU7ICcnIGF0IHRoZSB2YXVsdCdzIHJvb3QuICovXG4gIGZvbGRlcjogc3RyaW5nO1xuICBhbGlhc2VzOiBzdHJpbmdbXTtcbiAgbXRpbWU6IG51bWJlcjtcbiAgLyoqIFNldCBmb3IgYW4gYWdlbnQgc2Vzc2lvbiBub3RlOiB3aGVuIGl0IHN0YXJ0ZWQsIGZvciB0aGUgcm93LiAqL1xuICBzZXNzaW9uPzogeyBjcmVhdGVkOiBudW1iZXIgfTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBSb3cge1xuICBraW5kOiAnbm90ZScgfCAnYWxpYXMnIHwgJ3Nlc3Npb24nO1xuICBjYW5kaWRhdGU6IENhbmRpZGF0ZTtcbiAgLyoqIFdoYXQgdGhlIHJvdyBpcyB0aXRsZWQ6IHRoZSBuYW1lLCBvciB0aGUgYWxpYXMgdGhhdCBtYXRjaGVkLiAqL1xuICB0aXRsZTogc3RyaW5nO1xufVxuXG5leHBvcnQgY29uc3QgTUFYX1NFU1NJT05TID0gMztcblxuY29uc3QgbG93ZXIgPSAoczogc3RyaW5nKSA9PiBzLnRvTG9jYWxlTG93ZXJDYXNlKCk7XG5cbi8qKiBOZXdlc3QgZmlyc3QsIHRoZW4gYnkgbmFtZS4gKi9cbmNvbnN0IGJ5UmVjZW50ID0gKGE6IFJvdywgYjogUm93KSA9PiBiLmNhbmRpZGF0ZS5tdGltZSAtIGEuY2FuZGlkYXRlLm10aW1lIHx8IGEudGl0bGUubG9jYWxlQ29tcGFyZShiLnRpdGxlKTtcblxuZXhwb3J0IGZ1bmN0aW9uIG1hdGNoTm90ZXMoY2FuZGlkYXRlczogQ2FuZGlkYXRlW10sIHF1ZXJ5OiBzdHJpbmcsIGxpbWl0ID0gMzApOiBSb3dbXSB7XG4gIGNvbnN0IHEgPSBsb3dlcihxdWVyeS50cmltKCkpO1xuICBjb25zdCBzdGFydHM6IFJvd1tdID0gW107XG4gIGNvbnN0IGFsaWFzZXM6IFJvd1tdID0gW107XG4gIGNvbnN0IG90aGVyczogUm93W10gPSBbXTtcbiAgY29uc3Qgc2Vzc2lvbnM6IFJvd1tdID0gW107XG4gIGZvciAoY29uc3QgY2FuZGlkYXRlIG9mIGNhbmRpZGF0ZXMpIHtcbiAgICBjb25zdCBuYW1lID0gbG93ZXIoY2FuZGlkYXRlLm5hbWUpO1xuICAgIGlmIChjYW5kaWRhdGUuc2Vzc2lvbikge1xuICAgICAgaWYgKG5hbWUuaW5jbHVkZXMocSkpIHNlc3Npb25zLnB1c2goeyBraW5kOiAnc2Vzc2lvbicsIGNhbmRpZGF0ZSwgdGl0bGU6IGNhbmRpZGF0ZS5uYW1lIH0pO1xuICAgICAgY29udGludWU7XG4gICAgfVxuICAgIGlmIChuYW1lLnN0YXJ0c1dpdGgocSkpIHtcbiAgICAgIHN0YXJ0cy5wdXNoKHsga2luZDogJ25vdGUnLCBjYW5kaWRhdGUsIHRpdGxlOiBjYW5kaWRhdGUubmFtZSB9KTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBjb25zdCBhbGlhcyA9IHEgPyBjYW5kaWRhdGUuYWxpYXNlcy5maW5kKChhKSA9PiBsb3dlcihhKS5zdGFydHNXaXRoKHEpKSA6IHVuZGVmaW5lZDtcbiAgICBpZiAoYWxpYXMgIT09IHVuZGVmaW5lZCkge1xuICAgICAgYWxpYXNlcy5wdXNoKHsga2luZDogJ2FsaWFzJywgY2FuZGlkYXRlLCB0aXRsZTogYWxpYXMgfSk7XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgaWYgKG5hbWUuaW5jbHVkZXMocSkpIHtcbiAgICAgIG90aGVycy5wdXNoKHsga2luZDogJ25vdGUnLCBjYW5kaWRhdGUsIHRpdGxlOiBjYW5kaWRhdGUubmFtZSB9KTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBjb25zdCBpbnNpZGUgPSBjYW5kaWRhdGUuYWxpYXNlcy5maW5kKChhKSA9PiBsb3dlcihhKS5pbmNsdWRlcyhxKSk7XG4gICAgaWYgKGluc2lkZSAhPT0gdW5kZWZpbmVkKSBvdGhlcnMucHVzaCh7IGtpbmQ6ICdhbGlhcycsIGNhbmRpZGF0ZSwgdGl0bGU6IGluc2lkZSB9KTtcbiAgICBlbHNlIGlmIChsb3dlcihgJHtjYW5kaWRhdGUuZm9sZGVyfS8ke2NhbmRpZGF0ZS5uYW1lfWApLmluY2x1ZGVzKHEpKSBvdGhlcnMucHVzaCh7IGtpbmQ6ICdub3RlJywgY2FuZGlkYXRlLCB0aXRsZTogY2FuZGlkYXRlLm5hbWUgfSk7XG4gIH1cbiAgY29uc3QgbGFzdCA9IHNlc3Npb25zLnNvcnQoYnlSZWNlbnQpLnNsaWNlKDAsIE1BWF9TRVNTSU9OUyk7XG4gIGNvbnN0IG5vdGVzID0gWy4uLnN0YXJ0cy5zb3J0KGJ5UmVjZW50KSwgLi4uYWxpYXNlcy5zb3J0KGJ5UmVjZW50KSwgLi4ub3RoZXJzLnNvcnQoYnlSZWNlbnQpXTtcbiAgcmV0dXJuIFsuLi5ub3Rlcy5zbGljZSgwLCBNYXRoLm1heCgwLCBsaW1pdCAtIGxhc3QubGVuZ3RoKSksIC4uLmxhc3RdO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEhlYWRpbmcge1xuICBoZWFkaW5nOiBzdHJpbmc7XG4gIGxldmVsOiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgSGVhZGluZ1JvdyB7XG4gIGhlYWRpbmc6IHN0cmluZztcbiAgbGV2ZWw6IG51bWJlcjtcbiAgLyoqIFRoZSBoZWFkaW5ncyBpdCBzaXRzIHVuZGVyLCBvdXRlcm1vc3QgZmlyc3QuICovXG4gIHBhcmVudHM6IHN0cmluZ1tdO1xufVxuXG4vKiogQSBub3RlJ3MgaGVhZGluZ3MgdGhhdCBtYXRjaDogdGhvc2Ugc3RhcnRpbmcgd2l0aCB0aGUgd29yZCBmaXJzdCwgZWFjaCBncm91cCBpbiB0aGUgbm90ZSdzIG9yZGVyLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1hdGNoSGVhZGluZ3MoaGVhZGluZ3M6IEhlYWRpbmdbXSwgcXVlcnk6IHN0cmluZywgbGltaXQgPSAzMCk6IEhlYWRpbmdSb3dbXSB7XG4gIGNvbnN0IHEgPSBsb3dlcihxdWVyeS50cmltKCkpO1xuICBjb25zdCBvcGVuOiBIZWFkaW5nW10gPSBbXTtcbiAgY29uc3Qgcm93cyA9IGhlYWRpbmdzLm1hcCgoaCkgPT4ge1xuICAgIHdoaWxlIChvcGVuLmxlbmd0aCAmJiBvcGVuW29wZW4ubGVuZ3RoIC0gMV0hLmxldmVsID49IGgubGV2ZWwpIG9wZW4ucG9wKCk7XG4gICAgY29uc3Qgcm93ID0geyBoZWFkaW5nOiBoLmhlYWRpbmcsIGxldmVsOiBoLmxldmVsLCBwYXJlbnRzOiBvcGVuLm1hcCgocCkgPT4gcC5oZWFkaW5nKSB9O1xuICAgIG9wZW4ucHVzaChoKTtcbiAgICByZXR1cm4gcm93O1xuICB9KTtcbiAgY29uc3Qgc3RhcnRzID0gcm93cy5maWx0ZXIoKHIpID0+IGxvd2VyKHIuaGVhZGluZykuc3RhcnRzV2l0aChxKSk7XG4gIGNvbnN0IG90aGVycyA9IHJvd3MuZmlsdGVyKChyKSA9PiAhbG93ZXIoci5oZWFkaW5nKS5zdGFydHNXaXRoKHEpICYmIGxvd2VyKHIuaGVhZGluZykuaW5jbHVkZXMocSkpO1xuICByZXR1cm4gWy4uLnN0YXJ0cywgLi4ub3RoZXJzXS5zbGljZSgwLCBsaW1pdCk7XG59XG4iLCAiLy8gT25lIHJvdyBvZiB0aGUgbGlzdDogdGhlIG5hbWUgb3ZlciB3aGVyZSBpdCBpcywgd2l0aCBhbiBpY29uIHNheWluZyB3aGljaCBraW5kIG9mIG1hdGNoIGl0IGlzLlxuaW1wb3J0IHsgc2V0SWNvbiwgc2V0VG9vbHRpcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgSGVhZGluZ1JvdywgUm93IH0gZnJvbSAnLi9tYXRjaCc7XG5cbmZ1bmN0aW9uIGRyYXcoZWw6IEhUTUxFbGVtZW50LCB0aXRsZTogc3RyaW5nLCBub3RlOiBzdHJpbmcsIGljb246IHN0cmluZywgbGFiZWw6IHN0cmluZyk6IHZvaWQge1xuICBlbC5jbGFzc0xpc3QuYWRkKCdtb2QtY29tcGxleCcpO1xuICBjb25zdCBjb250ZW50ID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAnc3VnZ2VzdGlvbi1jb250ZW50JyB9KTtcbiAgY29udGVudC5jcmVhdGVEaXYoeyBjbHM6ICdzdWdnZXN0aW9uLXRpdGxlJywgdGV4dDogdGl0bGUgfSkuc2V0QXR0cmlidXRlKCd0aXRsZScsIHRpdGxlKTtcbiAgaWYgKG5vdGUpIGNvbnRlbnQuY3JlYXRlRGl2KHsgY2xzOiAnc3VnZ2VzdGlvbi1ub3RlJywgdGV4dDogbm90ZSB9KS5zZXRBdHRyaWJ1dGUoJ3RpdGxlJywgbm90ZSk7XG4gIGNvbnN0IGZsYWlyID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAnc3VnZ2VzdGlvbi1hdXgnIH0pLmNyZWF0ZVNwYW4oeyBjbHM6ICdzdWdnZXN0aW9uLWZsYWlyJyB9KTtcbiAgc2V0SWNvbihmbGFpciwgaWNvbik7XG4gIHNldFRvb2x0aXAoZmxhaXIsIGxhYmVsKTtcbn1cblxuY29uc3QgZGF5ID0gKHRpbWU6IG51bWJlcikgPT4gbmV3IERhdGUodGltZSkudG9Mb2NhbGVEYXRlU3RyaW5nKHVuZGVmaW5lZCwgeyBkYXk6ICdudW1lcmljJywgbW9udGg6ICdzaG9ydCcgfSk7XG5cbmV4cG9ydCBmdW5jdGlvbiBkcmF3Tm90ZShlbDogSFRNTEVsZW1lbnQsIHsga2luZCwgY2FuZGlkYXRlLCB0aXRsZSB9OiBSb3cpOiB2b2lkIHtcbiAgaWYgKGtpbmQgPT09ICdzZXNzaW9uJykgcmV0dXJuIGRyYXcoZWwsIHRpdGxlLCBgQWdlbnQgc2Vzc2lvbiBcdTAwQjcgJHtkYXkoY2FuZGlkYXRlLnNlc3Npb24hLmNyZWF0ZWQpfWAsICdtZXNzYWdlcy1zcXVhcmUnLCAnQWdlbnQgc2Vzc2lvbicpO1xuICBpZiAoa2luZCA9PT0gJ25vdGUnKSByZXR1cm4gZHJhdyhlbCwgdGl0bGUsIGNhbmRpZGF0ZS5mb2xkZXIsICdmaWxlLXRleHQnLCAnTm90ZScpO1xuICBkcmF3KGVsLCB0aXRsZSwgW2BBbGlhcyBvZiAke2NhbmRpZGF0ZS5uYW1lfWAsIGNhbmRpZGF0ZS5mb2xkZXJdLmZpbHRlcihCb29sZWFuKS5qb2luKCcgXHUwMEI3ICcpLCAnZm9yd2FyZCcsICdBbGlhcycpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZHJhd0hlYWRpbmcoZWw6IEhUTUxFbGVtZW50LCByb3c6IEhlYWRpbmdSb3csIG5vdGU6IHN0cmluZyk6IHZvaWQge1xuICBkcmF3KGVsLCByb3cuaGVhZGluZywgW25vdGUsIC4uLnJvdy5wYXJlbnRzLmZpbHRlcigocCkgPT4gcCAhPT0gbm90ZSldLmpvaW4oJyBcdTIwM0EgJyksIGBoZWFkaW5nLSR7cm93LmxldmVsfWAsIGBIZWFkaW5nICR7cm93LmxldmVsfWApO1xufVxuIiwgIi8vIFdoZXRoZXIgdGhlIGN1cnNvciBzaXRzIGluIGEgYFtbYCB0aGUgbGlzdCBzaG91bGQgb3BlbiBmb3IuIFB1cmU6IGl0IHJlYWRzIGxpbmVzLCBub3QgdGhlIGVkaXRvci5cblxuZXhwb3J0IGludGVyZmFjZSBMaW5rUXVlcnkge1xuICAvKiogQ29sdW1uIGp1c3QgYWZ0ZXIgYFtbYC4gKi9cbiAgc3RhcnQ6IG51bWJlcjtcbiAgLyoqIEV2ZXJ5dGhpbmcgdHlwZWQgYmV0d2VlbiBgW1tgIGFuZCB0aGUgY3Vyc29yLiAqL1xuICB0ZXh0OiBzdHJpbmc7XG4gIG1vZGU6ICdub3RlJyB8ICdoZWFkaW5nJztcbiAgLyoqIFRoZSBub3RlIG5hbWVkIGJlZm9yZSBgI2A7ICcnIG1lYW5zIHRoZSBub3RlIGJlaW5nIGVkaXRlZC4gKi9cbiAgbm90ZTogc3RyaW5nO1xuICAvKiogV2hhdCB0aGUgbGlzdCBpcyBmaWx0ZXJlZCBieS4gKi9cbiAgd29yZDogc3RyaW5nO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbGlua1F1ZXJ5KGdldExpbmU6IChuOiBudW1iZXIpID0+IHN0cmluZywgbGluZTogbnVtYmVyLCBjaDogbnVtYmVyKTogTGlua1F1ZXJ5IHwgbnVsbCB7XG4gIGNvbnN0IGJlZm9yZSA9IGdldExpbmUobGluZSkuc2xpY2UoMCwgY2gpO1xuICBjb25zdCBvcGVuID0gYmVmb3JlLmxhc3RJbmRleE9mKCdbWycpO1xuICBpZiAob3BlbiA8IDAgfHwgYmVmb3JlW29wZW4gLSAxXSA9PT0gJyEnIHx8IGJlZm9yZVtvcGVuIC0gMV0gPT09ICdcXFxcJykgcmV0dXJuIG51bGw7XG4gIGNvbnN0IHRleHQgPSBiZWZvcmUuc2xpY2Uob3BlbiArIDIpO1xuICBpZiAoL1tbXFxdfF5dLy50ZXN0KHRleHQpKSByZXR1cm4gbnVsbDtcbiAgaWYgKGluSW5saW5lQ29kZShiZWZvcmUuc2xpY2UoMCwgb3BlbikpIHx8IGluQ29kZUJsb2NrKGdldExpbmUsIGxpbmUpKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgaGFzaCA9IHRleHQuaW5kZXhPZignIycpO1xuICBpZiAoaGFzaCA8IDApIHJldHVybiB7IHN0YXJ0OiBvcGVuICsgMiwgdGV4dCwgbW9kZTogJ25vdGUnLCBub3RlOiAnJywgd29yZDogdGV4dCB9O1xuICByZXR1cm4geyBzdGFydDogb3BlbiArIDIsIHRleHQsIG1vZGU6ICdoZWFkaW5nJywgbm90ZTogdGV4dC5zbGljZSgwLCBoYXNoKS50cmltKCksIHdvcmQ6IHRleHQuc2xpY2UoaGFzaCArIDEpIH07XG59XG5cbi8qKiBXaGV0aGVyIGEgY29kZSBzcGFuIG9wZW5lZCBvbiB0aGlzIGxpbmUgaXMgc3RpbGwgb3BlbiBhdCB0aGUgZW5kIG9mIGBiZWZvcmVgLiAqL1xuZnVuY3Rpb24gaW5JbmxpbmVDb2RlKGJlZm9yZTogc3RyaW5nKTogYm9vbGVhbiB7XG4gIGxldCBmZW5jZSA9IDA7XG4gIGZvciAoY29uc3QgcnVuIG9mIGJlZm9yZS5tYXRjaCgvYCsvZykgPz8gW10pIHtcbiAgICBpZiAoIWZlbmNlKSBmZW5jZSA9IHJ1bi5sZW5ndGg7XG4gICAgZWxzZSBpZiAocnVuLmxlbmd0aCA9PT0gZmVuY2UpIGZlbmNlID0gMDtcbiAgfVxuICByZXR1cm4gZmVuY2UgPiAwO1xufVxuXG5jb25zdCBGRU5DRSA9IC9eXFxzKig/Oj5cXHMqKSooYHszLH18fnszLH0pKC4qKSQvO1xuY29uc3QgTElTVCA9IC9eXFxzKig/OlstKitdfFxcZCtbLildKVxccy87XG5cbi8qKiBXaGV0aGVyIGBsaW5lYCBpcyBpbnNpZGUgYSBmZW5jZWQgYmxvY2sgKG9yIGlzIGl0cyBvcGVuaW5nIGxpbmUpIG9yIGFuIGluZGVudGVkIGNvZGUgYmxvY2suICovXG5mdW5jdGlvbiBpbkNvZGVCbG9jayhnZXRMaW5lOiAobjogbnVtYmVyKSA9PiBzdHJpbmcsIGxpbmU6IG51bWJlcik6IGJvb2xlYW4ge1xuICBsZXQgZmVuY2UgPSAnJztcbiAgbGV0IGxpc3QgPSBmYWxzZTtcbiAgbGV0IGluZGVudGVkID0gZmFsc2U7XG4gIGxldCBibGFuayA9IHRydWU7XG4gIGZvciAobGV0IG4gPSAwOyBuIDw9IGxpbmU7IG4rKykge1xuICAgIGNvbnN0IHRleHQgPSBnZXRMaW5lKG4pO1xuICAgIGNvbnN0IG1hcmsgPSBGRU5DRS5leGVjKHRleHQpO1xuICAgIGlmIChmZW5jZSkge1xuICAgICAgaWYgKG1hcmsgJiYgbWFya1sxXSFbMF0gPT09IGZlbmNlWzBdICYmIG1hcmtbMV0hLmxlbmd0aCA+PSBmZW5jZS5sZW5ndGggJiYgIW1hcmtbMl0hLnRyaW0oKSkge1xuICAgICAgICBpZiAobiA9PT0gbGluZSkgcmV0dXJuIHRydWU7XG4gICAgICAgIGZlbmNlID0gJyc7XG4gICAgICAgIGJsYW5rID0gZmFsc2U7XG4gICAgICB9XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgaWYgKG1hcmsgJiYgIShtYXJrWzFdIVswXSA9PT0gJ2AnICYmIG1hcmtbMl0hLmluY2x1ZGVzKCdgJykpKSB7XG4gICAgICBmZW5jZSA9IG1hcmtbMV0hO1xuICAgICAgaW5kZW50ZWQgPSBmYWxzZTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBjb25zdCBkZWVwID0gL14oPzogezR9fFxcdCkvLnRlc3QodGV4dCk7XG4gICAgLy8gRm91ciBzcGFjZXMgbWFrZSBjb2RlIG9ubHkgYWZ0ZXIgYSBibGFuayBsaW5lIG9yIG1vcmUgY29kZSwgYW5kIG5ldmVyIGluc2lkZSBhIGxpc3QuXG4gICAgaW5kZW50ZWQgPSBkZWVwICYmICFsaXN0ICYmIChibGFuayB8fCBpbmRlbnRlZCk7XG4gICAgaWYgKExJU1QudGVzdCh0ZXh0KSkgbGlzdCA9IHRydWU7XG4gICAgZWxzZSBpZiAodGV4dC50cmltKCkgJiYgIS9eXFxzLy50ZXN0KHRleHQpKSBsaXN0ID0gZmFsc2U7XG4gICAgYmxhbmsgPSAhdGV4dC50cmltKCk7XG4gIH1cbiAgcmV0dXJuICEhZmVuY2UgfHwgaW5kZW50ZWQ7XG59XG4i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SSxJQUFJO0FBQy9CLFVBQU0sUUFBUSxPQUFPLFFBQVEsSUFBSSxJQUFJLEVBQUUsTUFBTSxJQUFJLEVBQUU7QUFDbkQsVUFBTSxPQUFPLFVBQVUsTUFBTSxLQUFLO0FBRWxDLFFBQUksS0FBSyxTQUFTLEdBQUcsSUFBSSxLQUFNLFFBQU87QUFDdEMsVUFBTUEsVUFBUyxFQUFFLE1BQU0sTUFBTSxNQUFNLElBQUksTUFBTSxLQUFLLEtBQUssU0FBUyxFQUFFO0FBQ2xFLFVBQU0sU0FBUyxFQUFFLE1BQU0sT0FBTyxJQUFJLEVBQUUsTUFBTSxJQUFJLE1BQU0sSUFBSSxJQUFJLEtBQUssS0FBSyxJQUFJLEdBQUcsTUFBTSxHQUFHLElBQUksR0FBRyxHQUFHLEtBQUs7QUFDckcsV0FBTyxZQUFZLEVBQUUsU0FBUyxDQUFDLE1BQU0sR0FBRyxXQUFXLEVBQUUsTUFBTUEsUUFBTyxFQUFFLEdBQUcsT0FBTztBQUM5RSxXQUFPO0FBQUEsRUFDVDtBQUNGOzs7QUhwSEEsSUFBcUIsd0JBQXJCLGNBQW1ELHdCQUFPO0FBQUEsRUFDeEQsU0FBZTtBQUNiLFNBQUssc0JBQXNCLElBQUksWUFBWSxLQUFLLEdBQUcsQ0FBQztBQUNwRCxTQUFLLHdCQUF3QixjQUFjLEtBQUssR0FBRyxDQUFDO0FBQUEsRUFDdEQ7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9vYnNpZGlhbiIsICJjYW5kaWRhdGVzIiwgImNhbmRpZGF0ZSIsICJpbXBvcnRfb2JzaWRpYW4iLCAiY2FuZGlkYXRlIiwgImN1cnNvciJdCn0K
