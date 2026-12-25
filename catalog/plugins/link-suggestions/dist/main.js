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
var import_obsidian3 = require("obsidian");

// src/suggest.ts
var import_obsidian2 = require("obsidian");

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
var import_obsidian = require("obsidian");
function draw(el, title, note, icon, label) {
  el.classList.add("mod-complex");
  const content = el.createDiv({ cls: "suggestion-content" });
  content.createDiv({ cls: "suggestion-title", text: title }).setAttribute("title", title);
  if (note) content.createDiv({ cls: "suggestion-note", text: note }).setAttribute("title", note);
  const flair = el.createDiv({ cls: "suggestion-aux" }).createSpan({ cls: "suggestion-flair" });
  (0, import_obsidian.setIcon)(flair, icon);
  (0, import_obsidian.setTooltip)(flair, label);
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
var LinkSuggest = class extends import_obsidian2.EditorSuggest {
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
  onTrigger(cursor, editor, _file) {
    const query = linkQuery((n) => editor.getLine(n), cursor.line, cursor.ch);
    this.query = query;
    return query && { start: { line: cursor.line, ch: query.start }, end: cursor, query: query.text };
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
    import_obsidian2.EditorSuggest.prototype.showSuggestions.call(this, items);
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
    const cursor = { line: start.line, ch: start.ch + done.cursor };
    editor.transaction({ changes: [{ from: start, to: { line: end.line, ch: end.ch + done.eat }, text: done.text }], selection: { from: cursor } });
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
    const cursor = { line: start.line, ch: start.ch + name.length + 1 };
    const change = { from: start, to: { line: end.line, ch: end.ch + done.eat }, text: `${name}${key}]]` };
    editor.transaction({ changes: [change], selection: { from: cursor } }, "input");
    return true;
  }
};

// src/main.ts
var LinkSuggestionsPlugin = class extends import_obsidian3.Plugin {
  onload() {
    this.registerEditorSuggest(new LinkSuggest(this.app));
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL3N1Z2dlc3QudHMiLCAiLi4vc3JjL2NhbmRpZGF0ZXMudHMiLCAiLi4vc3JjL2luc2VydC50cyIsICIuLi9zcmMvbWF0Y2gudHMiLCAiLi4vc3JjL3Jvd3MudHMiLCAiLi4vc3JjL3RyaWdnZXIudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIExpbmsgc3VnZ2VzdGlvbnM6IGBbW2Agb2ZmZXJzIHlvdXIgbm90ZXMsIGFuZCBgI2AgYWZ0ZXIgYSBuYW1lIGl0cyBoZWFkaW5ncy5cbmltcG9ydCB7IFBsdWdpbiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IExpbmtTdWdnZXN0IH0gZnJvbSAnLi9zdWdnZXN0JztcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgTGlua1N1Z2dlc3Rpb25zUGx1Z2luIGV4dGVuZHMgUGx1Z2luIHtcbiAgb25sb2FkKCk6IHZvaWQge1xuICAgIHRoaXMucmVnaXN0ZXJFZGl0b3JTdWdnZXN0KG5ldyBMaW5rU3VnZ2VzdCh0aGlzLmFwcCkpO1xuICB9XG59XG4iLCAiLy8gVGhlIGxpc3QgaXRzZWxmOiBvcGVucyBhZnRlciBgW1tgLCBvZmZlcnMgbm90ZXMsIHRoZW4gYSBub3RlJ3MgaGVhZGluZ3MgYWZ0ZXIgYCNgLCBhbmQgd3JpdGVzIHRoZSBsaW5rLlxuaW1wb3J0IHsgRWRpdG9yU3VnZ2VzdCwgdHlwZSBBcHAsIHR5cGUgRWRpdG9yLCB0eXBlIEVkaXRvclBvc2l0aW9uLCB0eXBlIEVkaXRvclN1Z2dlc3RDb250ZXh0LCB0eXBlIEVkaXRvclN1Z2dlc3RUcmlnZ2VySW5mbywgdHlwZSBURmlsZSB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IGNhbmRpZGF0ZSwgY2FuZGlkYXRlcyB9IGZyb20gJy4vY2FuZGlkYXRlcyc7XG5pbXBvcnQgeyBoZWFkaW5nVGFyZ2V0LCBpbnNlcnRpb24sIHNob3duVGV4dCB9IGZyb20gJy4vaW5zZXJ0JztcbmltcG9ydCB7IG1hdGNoSGVhZGluZ3MsIG1hdGNoTm90ZXMsIHR5cGUgSGVhZGluZ1JvdywgdHlwZSBSb3cgfSBmcm9tICcuL21hdGNoJztcbmltcG9ydCB7IGRyYXdIZWFkaW5nLCBkcmF3Tm90ZSB9IGZyb20gJy4vcm93cyc7XG5pbXBvcnQgeyBsaW5rUXVlcnksIHR5cGUgTGlua1F1ZXJ5IH0gZnJvbSAnLi90cmlnZ2VyJztcblxuZXhwb3J0IHR5cGUgSXRlbSA9IFJvdyB8IChIZWFkaW5nUm93ICYgeyBraW5kOiAnaGVhZGluZyc7IG5vdGU6IHN0cmluZyB9KTtcblxuY29uc3QgV0lEVEggPSA0MjA7XG5jb25zdCBHQVAgPSA0O1xuXG5leHBvcnQgY2xhc3MgTGlua1N1Z2dlc3QgZXh0ZW5kcyBFZGl0b3JTdWdnZXN0PEl0ZW0+IHtcbiAgcHJpdmF0ZSBxdWVyeTogTGlua1F1ZXJ5IHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IoYXBwOiBBcHApIHtcbiAgICBzdXBlcihhcHApO1xuICAgIHRoaXMubGltaXQgPSAzMDtcbiAgICB0aGlzLmJveD8uY2xhc3NMaXN0LmFkZCgnbGluay1zdWdnZXN0Jyk7XG4gICAgLy8gYCNgIGFuZCBgfGAgdGFrZSB0aGUgY2hvc2VuIG5vdGUgYW5kIGNhcnJ5IG9uOiBpdHMgaGVhZGluZ3MsIG9yIHRoZSB0ZXh0IHRvIHNob3cuXG4gICAgZm9yIChjb25zdCBrZXkgb2YgWycjJywgJ3wnXSkge1xuICAgICAgZm9yIChjb25zdCBtb2RpZmllcnMgb2YgW1tdLCBbJ1NoaWZ0J11dIGFzIGNvbnN0KSB7XG4gICAgICAgIHRoaXMuc2NvcGUucmVnaXN0ZXIoWy4uLm1vZGlmaWVyc10sIGtleSwgKCkgPT4gKHRoaXMuZXh0ZW5kKGtleSkgPyBmYWxzZSA6IHVuZGVmaW5lZCkpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIC8qKiBUaGUgZmxvYXRpbmcgYm94OiBvbiBldmVyeSBzdWdnZXN0LCBidXQgbm90IGluIE9ic2lkaWFuJ3MgdHlwZXMuICovXG4gIHByaXZhdGUgZ2V0IGJveCgpOiBIVE1MRWxlbWVudCB8IHVuZGVmaW5lZCB7XG4gICAgcmV0dXJuICh0aGlzIGFzIHVua25vd24gYXMgeyBzdWdnZXN0RWw/OiBIVE1MRWxlbWVudCB9KS5zdWdnZXN0RWw7XG4gIH1cblxuICBvblRyaWdnZXIoY3Vyc29yOiBFZGl0b3JQb3NpdGlvbiwgZWRpdG9yOiBFZGl0b3IsIF9maWxlOiBURmlsZSB8IG51bGwpOiBFZGl0b3JTdWdnZXN0VHJpZ2dlckluZm8gfCBudWxsIHtcbiAgICBjb25zdCBxdWVyeSA9IGxpbmtRdWVyeSgobikgPT4gZWRpdG9yLmdldExpbmUobiksIGN1cnNvci5saW5lLCBjdXJzb3IuY2gpO1xuICAgIHRoaXMucXVlcnkgPSBxdWVyeTtcbiAgICByZXR1cm4gcXVlcnkgJiYgeyBzdGFydDogeyBsaW5lOiBjdXJzb3IubGluZSwgY2g6IHF1ZXJ5LnN0YXJ0IH0sIGVuZDogY3Vyc29yLCBxdWVyeTogcXVlcnkudGV4dCB9O1xuICB9XG5cbiAgZ2V0U3VnZ2VzdGlvbnMoY29udGV4dDogRWRpdG9yU3VnZ2VzdENvbnRleHQpOiBJdGVtW10ge1xuICAgIGNvbnN0IHF1ZXJ5ID0gdGhpcy5xdWVyeTtcbiAgICBpZiAoIXF1ZXJ5KSByZXR1cm4gW107XG4gICAgY29uc3QgaGVhZGluZyA9IHF1ZXJ5Lm1vZGUgPT09ICdoZWFkaW5nJztcbiAgICB0aGlzLnNldEluc3RydWN0aW9ucyhcbiAgICAgIGhlYWRpbmdcbiAgICAgICAgPyBbeyBjb21tYW5kOiAnXHUyMUI1JywgcHVycG9zZTogJ2xpbmsgdG8gaGVhZGluZycgfSwgeyBjb21tYW5kOiAnZXNjJywgcHVycG9zZTogJ2Nsb3NlJyB9XVxuICAgICAgICA6IFt7IGNvbW1hbmQ6ICdcdTIxQjUnLCBwdXJwb3NlOiAnbGluaycgfSwgeyBjb21tYW5kOiAnIycsIHB1cnBvc2U6ICdoZWFkaW5nJyB9LCB7IGNvbW1hbmQ6ICd8JywgcHVycG9zZTogJ3Nob3duIHRleHQnIH1dLFxuICAgICk7XG4gICAgaWYgKCFoZWFkaW5nKSByZXR1cm4gbWF0Y2hOb3RlcyhjYW5kaWRhdGVzKHRoaXMuYXBwKSwgcXVlcnkud29yZCwgdGhpcy5saW1pdCk7XG4gICAgY29uc3QgZmlsZSA9IHRoaXMudGFyZ2V0KHF1ZXJ5Lm5vdGUsIGNvbnRleHQuZmlsZSk7XG4gICAgaWYgKCFmaWxlKSByZXR1cm4gW107XG4gICAgY29uc3QgaGVhZGluZ3MgPSB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlKT8uaGVhZGluZ3MgPz8gW107XG4gICAgY29uc3Qgbm90ZSA9IGNhbmRpZGF0ZSh0aGlzLmFwcCwgZmlsZSkubmFtZTtcbiAgICByZXR1cm4gbWF0Y2hIZWFkaW5ncyhoZWFkaW5ncywgcXVlcnkud29yZCwgdGhpcy5saW1pdCkubWFwKChyb3cpID0+ICh7IC4uLnJvdywga2luZDogJ2hlYWRpbmcnIGFzIGNvbnN0LCBub3RlIH0pKTtcbiAgfVxuXG4gIHJlbmRlclN1Z2dlc3Rpb24oaXRlbTogSXRlbSwgZWw6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgaWYgKGl0ZW0ua2luZCA9PT0gJ2hlYWRpbmcnKSBkcmF3SGVhZGluZyhlbCwgaXRlbSwgaXRlbS5ub3RlKTtcbiAgICBlbHNlIGRyYXdOb3RlKGVsLCBpdGVtKTtcbiAgfVxuXG4gIHNlbGVjdFN1Z2dlc3Rpb24oaXRlbTogSXRlbSwgX2V2dDogTW91c2VFdmVudCB8IEtleWJvYXJkRXZlbnQpOiB2b2lkIHtcbiAgICBjb25zdCBjb250ZXh0ID0gdGhpcy5jb250ZXh0O1xuICAgIGNvbnN0IHF1ZXJ5ID0gdGhpcy5xdWVyeTtcbiAgICBpZiAoIWNvbnRleHQgfHwgIXF1ZXJ5KSByZXR1cm47XG4gICAgY29uc3QgbGluayA9IGl0ZW0ua2luZCA9PT0gJ2hlYWRpbmcnID8gYCR7cXVlcnkubm90ZX0jJHtoZWFkaW5nVGFyZ2V0KGl0ZW0uaGVhZGluZyl9YCA6IHRoaXMubGlua1RvKGl0ZW0sIGNvbnRleHQuZmlsZSk7XG4gICAgdGhpcy53cml0ZShjb250ZXh0LCBsaW5rKTtcbiAgICB0aGlzLmNsb3NlKCk7XG4gIH1cblxuICAvKiogUHV0cyB0aGUgbGlzdCBpbnNpZGUgdGhlIGVkaXRvcidzIHBhbmU6IG5hcnJvd2VkIHRvIGl0LCBhbmQgbW92ZWQgYmFjayBpbiBmcm9tIGl0cyByaWdodCBlZGdlLiAqL1xuICBzaG93U3VnZ2VzdGlvbnMoaXRlbXM6IEl0ZW1bXSk6IHZvaWQge1xuICAgIGNvbnN0IHBhbmUgPSAodGhpcy5jb250ZXh0Py5lZGl0b3IgYXMgdW5rbm93biBhcyB7IGNtPzogeyBkb206IEhUTUxFbGVtZW50IH0gfSB8IHVuZGVmaW5lZCk/LmNtPy5kb20uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgZWwgPSB0aGlzLmJveDtcbiAgICBpZiAoZWwgJiYgcGFuZT8ud2lkdGgpIGVsLnN0eWxlLndpZHRoID0gYCR7TWF0aC5taW4oV0lEVEgsIHBhbmUud2lkdGggLSBHQVAgKiAyKX1weGA7XG4gICAgKEVkaXRvclN1Z2dlc3QucHJvdG90eXBlIGFzIHVua25vd24gYXMgeyBzaG93U3VnZ2VzdGlvbnModjogSXRlbVtdKTogdm9pZCB9KS5zaG93U3VnZ2VzdGlvbnMuY2FsbCh0aGlzLCBpdGVtcyk7XG4gICAgaWYgKCFlbCB8fCAhcGFuZT8ud2lkdGggfHwgIWVsLnN0eWxlLmxlZnQpIHJldHVybjtcbiAgICBjb25zdCBtYXggPSBwYW5lLnJpZ2h0IC0gR0FQIC0gZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkud2lkdGg7XG4gICAgZWwuc3R5bGUubGVmdCA9IGAke01hdGgubWF4KHBhbmUubGVmdCArIEdBUCwgTWF0aC5taW4ocGFyc2VGbG9hdChlbC5zdHlsZS5sZWZ0KSwgbWF4KSl9cHhgO1xuICB9XG5cbiAgcHJpdmF0ZSB0YXJnZXQobmFtZTogc3RyaW5nLCBzb3VyY2U6IFRGaWxlIHwgbnVsbCk6IFRGaWxlIHwgbnVsbCB7XG4gICAgcmV0dXJuIG5hbWUgPyB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpcnN0TGlua3BhdGhEZXN0KG5hbWUsIHNvdXJjZT8ucGF0aCA/PyAnJykgOiBzb3VyY2U7XG4gIH1cblxuICAvKiogVGhlIHNob3J0ZXN0IHVuaXF1ZSBuYW1lLCB0aGVuIGB8YCBhbmQgdGhlIGFsaWFzIG9yIGEgc2Vzc2lvbidzIHRpdGxlLiAqL1xuICBwcml2YXRlIGxpbmtUbyhyb3c6IFJvdywgc291cmNlOiBURmlsZSB8IG51bGwpOiBzdHJpbmcge1xuICAgIGNvbnN0IGZpbGUgPSB0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocm93LmNhbmRpZGF0ZS5wYXRoKSBhcyBURmlsZTtcbiAgICBjb25zdCBuYW1lID0gdGhpcy5hcHAubWV0YWRhdGFDYWNoZS5maWxlVG9MaW5rdGV4dChmaWxlLCBzb3VyY2U/LnBhdGggPz8gJycpO1xuICAgIGNvbnN0IHNob3duID0gcm93LmtpbmQgPT09ICdub3RlJyA/ICcnIDogc2hvd25UZXh0KHJvdy50aXRsZSk7XG4gICAgcmV0dXJuIHNob3duICYmIHNob3duICE9PSBuYW1lID8gYCR7bmFtZX18JHtzaG93bn1gIDogbmFtZTtcbiAgfVxuXG4gIHByaXZhdGUgd3JpdGUoY29udGV4dDogRWRpdG9yU3VnZ2VzdENvbnRleHQsIGxpbms6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IHsgZWRpdG9yLCBzdGFydCwgZW5kIH0gPSBjb250ZXh0O1xuICAgIGNvbnN0IGRvbmUgPSBpbnNlcnRpb24obGluaywgZWRpdG9yLmdldExpbmUoZW5kLmxpbmUpLnNsaWNlKGVuZC5jaCkpO1xuICAgIGNvbnN0IGN1cnNvciA9IHsgbGluZTogc3RhcnQubGluZSwgY2g6IHN0YXJ0LmNoICsgZG9uZS5jdXJzb3IgfTtcbiAgICBlZGl0b3IudHJhbnNhY3Rpb24oeyBjaGFuZ2VzOiBbeyBmcm9tOiBzdGFydCwgdG86IHsgbGluZTogZW5kLmxpbmUsIGNoOiBlbmQuY2ggKyBkb25lLmVhdCB9LCB0ZXh0OiBkb25lLnRleHQgfV0sIHNlbGVjdGlvbjogeyBmcm9tOiBjdXJzb3IgfSB9KTtcbiAgfVxuXG4gIC8qKiBgI2Agb3IgYHxgIHdpdGggYSBub3RlIGNob3Nlbi4gRmFsc2UgbGV0cyB0aGUga2V5IHR5cGUgYXMgdXN1YWwuICovXG4gIHByaXZhdGUgZXh0ZW5kKGtleTogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgY29uc3QgY29udGV4dCA9IHRoaXMuY29udGV4dDtcbiAgICBjb25zdCBxdWVyeSA9IHRoaXMucXVlcnk7XG4gICAgY29uc3QgaXRlbSA9ICh0aGlzIGFzIHVua25vd24gYXMgeyBzdWdnZXN0aW9uczogeyB2YWx1ZXM6IEl0ZW1bXTsgc2VsZWN0ZWRJdGVtOiBudW1iZXIgfSB9KS5zdWdnZXN0aW9ucztcbiAgICBjb25zdCByb3cgPSBpdGVtLnZhbHVlc1tpdGVtLnNlbGVjdGVkSXRlbV07XG4gICAgaWYgKCFjb250ZXh0IHx8ICFxdWVyeSB8fCBxdWVyeS5tb2RlICE9PSAnbm90ZScgfHwgIXJvdyB8fCByb3cua2luZCA9PT0gJ2hlYWRpbmcnKSByZXR1cm4gZmFsc2U7XG4gICAgLy8gQSBuYW1lIHR5cGVkIGluIGZ1bGwgaXMgdGhlIHVzZXIncyBvd246IHRoZSBrZXkganVzdCB0eXBlcy5cbiAgICBpZiAoIXF1ZXJ5LndvcmQgfHwgdGhpcy50YXJnZXQocXVlcnkud29yZC50cmltKCksIGNvbnRleHQuZmlsZSkpIHJldHVybiBmYWxzZTtcbiAgICAvLyBBIHNlc3Npb24gb3IgYWxpYXMgYWxyZWFkeSBzaG93cyBpdHMgb3duIHRleHQ7IGEgaGVhZGluZyBnb2VzIGJlZm9yZSBpdC5cbiAgICBjb25zdCBuYW1lID0gdGhpcy5saW5rVG8ocm93LCBjb250ZXh0LmZpbGUpLnNwbGl0KCd8JylbMF0hO1xuICAgIGNvbnN0IHsgZWRpdG9yLCBzdGFydCwgZW5kIH0gPSBjb250ZXh0O1xuICAgIGNvbnN0IGFmdGVyID0gZWRpdG9yLmdldExpbmUoZW5kLmxpbmUpLnNsaWNlKGVuZC5jaCk7XG4gICAgY29uc3QgZG9uZSA9IGluc2VydGlvbihuYW1lLCBhZnRlcik7XG4gICAgLy8gRWRpdGluZyBhIGxpbmsgdGhhdCBhbHJlYWR5IGhhcyBhIGhlYWRpbmcgb3Igc2hvd24gdGV4dDogdGhlIGtleSBqdXN0IHR5cGVzLlxuICAgIGlmIChkb25lLnRleHQgIT09IGAke25hbWV9XV1gKSByZXR1cm4gZmFsc2U7XG4gICAgY29uc3QgY3Vyc29yID0geyBsaW5lOiBzdGFydC5saW5lLCBjaDogc3RhcnQuY2ggKyBuYW1lLmxlbmd0aCArIDEgfTtcbiAgICBjb25zdCBjaGFuZ2UgPSB7IGZyb206IHN0YXJ0LCB0bzogeyBsaW5lOiBlbmQubGluZSwgY2g6IGVuZC5jaCArIGRvbmUuZWF0IH0sIHRleHQ6IGAke25hbWV9JHtrZXl9XV1gIH07XG4gICAgZWRpdG9yLnRyYW5zYWN0aW9uKHsgY2hhbmdlczogW2NoYW5nZV0sIHNlbGVjdGlvbjogeyBmcm9tOiBjdXJzb3IgfSB9LCAnaW5wdXQnKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxufVxuIiwgIi8vIFRoZSB2YXVsdCdzIG5vdGVzIGFzIGNhbmRpZGF0ZXMgZm9yIHRoZSBsaXN0LCB3aXRoIGFsaWFzZXMgYW5kIGFnZW50IHNlc3Npb25zIHJlYWQgZnJvbSBmcm9udG1hdHRlci5cbmltcG9ydCB0eXBlIHsgQXBwLCBURmlsZSB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgQ2FuZGlkYXRlIH0gZnJvbSAnLi9tYXRjaCc7XG5cbmZ1bmN0aW9uIGFsaWFzTGlzdCh2YWx1ZTogdW5rbm93bik6IHN0cmluZ1tdIHtcbiAgY29uc3QgbGlzdCA9IHR5cGVvZiB2YWx1ZSA9PT0gJ3N0cmluZycgPyB2YWx1ZS5zcGxpdCgnLCcpIDogQXJyYXkuaXNBcnJheSh2YWx1ZSkgPyB2YWx1ZSA6IFtdO1xuICByZXR1cm4gbGlzdC5tYXAoKGEpID0+IFN0cmluZyhhID8/ICcnKS50cmltKCkpLmZpbHRlcihCb29sZWFuKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNhbmRpZGF0ZShhcHA6IEFwcCwgZmlsZTogVEZpbGUpOiBDYW5kaWRhdGUge1xuICBjb25zdCBmbSA9IGFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlKT8uZnJvbnRtYXR0ZXIgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmRlZmluZWQ7XG4gIGNvbnN0IGZvbGRlciA9IGZpbGUucGF0aC5zbGljZSgwLCBNYXRoLm1heCgwLCBmaWxlLnBhdGgubGVuZ3RoIC0gZmlsZS5uYW1lLmxlbmd0aCAtIDEpKTtcbiAgY29uc3QgYmFzZSA9IHsgcGF0aDogZmlsZS5wYXRoLCBmb2xkZXIsIG10aW1lOiBmaWxlLnN0YXQubXRpbWUsIGFsaWFzZXM6IGFsaWFzTGlzdChmbT8uYWxpYXNlcyA/PyBmbT8uYWxpYXMpIH07XG4gIGlmIChmbT8uaGVsZW5pdGUgIT09ICdzZXNzaW9uJykgcmV0dXJuIHsgLi4uYmFzZSwgbmFtZTogZmlsZS5iYXNlbmFtZSB9O1xuICBjb25zdCBjcmVhdGVkID0gRGF0ZS5wYXJzZShTdHJpbmcoZm0uY3JlYXRlZCA/PyAnJykpIHx8IGZpbGUuc3RhdC5jdGltZTtcbiAgcmV0dXJuIHsgLi4uYmFzZSwgbmFtZTogU3RyaW5nKGZtLnRpdGxlID8/ICcnKS50cmltKCkgfHwgZmlsZS5iYXNlbmFtZSwgYWxpYXNlczogW10sIHNlc3Npb246IHsgY3JlYXRlZCB9IH07XG59XG5cbmV4cG9ydCBjb25zdCBjYW5kaWRhdGVzID0gKGFwcDogQXBwKTogQ2FuZGlkYXRlW10gPT4gYXBwLnZhdWx0LmdldE1hcmtkb3duRmlsZXMoKS5tYXAoKGYpID0+IGNhbmRpZGF0ZShhcHAsIGYpKTtcbiIsICIvLyBXaGF0IEVudGVyIHdyaXRlczogdGhlIGxpbmssIGFuZCBleGFjdGx5IG9uZSBjbG9zaW5nIGBdXWAgd2hhdGV2ZXIgd2FzIGFscmVhZHkgYWZ0ZXIgdGhlIGN1cnNvci5cblxuZXhwb3J0IGludGVyZmFjZSBJbnNlcnRpb24ge1xuICAvKiogR29lcyBhZnRlciB0aGUgYFtbYCwgcmVwbGFjaW5nIHRoZSB0eXBlZCB0ZXh0IGFuZCBgZWF0YCBjaGFyYWN0ZXJzIGFmdGVyIGl0LiAqL1xuICB0ZXh0OiBzdHJpbmc7XG4gIGVhdDogbnVtYmVyO1xuICAvKiogV2hlcmUgdGhlIGN1cnNvciBsYW5kcywgY291bnRlZCBmcm9tIHRoZSBgW1tgJ3MgZW5kLiAqL1xuICBjdXJzb3I6IG51bWJlcjtcbn1cblxuLyoqXG4gKiBAcGFyYW0gbGluayB0aGUgdGFyZ2V0LCBzdWNoIGFzIGBOb3RlYCwgYE5vdGUjSGVhZGluZ2Agb3IgYE5vdGV8YWxpYXNgXG4gKiBAcGFyYW0gYWZ0ZXIgdGhlIHJlc3Qgb2YgdGhlIGxpbmUsIGZyb20gdGhlIGN1cnNvclxuICovXG5leHBvcnQgZnVuY3Rpb24gaW5zZXJ0aW9uKGxpbms6IHN0cmluZywgYWZ0ZXI6IHN0cmluZyk6IEluc2VydGlvbiB7XG4gIC8vIEluc2lkZSBhIGxpbmsgdGhhdCBhbHJlYWR5IGhhcyBpdHMgb3duIGhlYWRpbmcgb3Igc2hvd24gdGV4dDogc3dhcCB0aGUgbmFtZSBhbmQga2VlcCB0aGF0IHRhaWwuXG4gIGNvbnN0IHRhaWwgPSAvXihbXltcXF18I10qKShbfCNdW15bXFxdXSopXFxdXFxdLy5leGVjKGFmdGVyKTtcbiAgaWYgKHRhaWwpIHtcbiAgICBjb25zdCBuYW1lID0gbGluay5zcGxpdCgnfCcpWzBdITtcbiAgICByZXR1cm4geyB0ZXh0OiBuYW1lLCBlYXQ6IHRhaWxbMV0hLmxlbmd0aCwgY3Vyc29yOiBuYW1lLmxlbmd0aCArIHRhaWxbMl0hLmxlbmd0aCArIDIgfTtcbiAgfVxuICAvLyBCcmFja2V0cyBhbHJlYWR5IHRoZXJlIChvciB0aGUgcmVzdCBvZiBhIGxpbmsgYmVpbmcgZWRpdGVkKSBhcmUgcmVwbGFjZWQsIG5ldmVyIGRvdWJsZWQuXG4gIGNvbnN0IGNsb3NlZCA9IC9eW15bXFxdfCNdKlxcXVxcXS8uZXhlYyhhZnRlcikgPz8gL15cXF0vLmV4ZWMoYWZ0ZXIpO1xuICByZXR1cm4geyB0ZXh0OiBgJHtsaW5rfV1dYCwgZWF0OiBjbG9zZWQgPyBjbG9zZWRbMF0ubGVuZ3RoIDogMCwgY3Vyc29yOiBsaW5rLmxlbmd0aCArIDIgfTtcbn1cblxuLyoqIEEgaGVhZGluZyBhcyBhIGxpbmsgY2FuIG5hbWUgaXQ6IHRoZSBjaGFyYWN0ZXJzIHRoYXQgZW5kIG9yIHNwbGl0IGEgbGluayBhcmUgZHJvcHBlZC4gKi9cbmV4cG9ydCBjb25zdCBoZWFkaW5nVGFyZ2V0ID0gKGhlYWRpbmc6IHN0cmluZykgPT4gaGVhZGluZy5yZXBsYWNlKC8lJXxcXFtcXFt8XFxdXFxdfFsjfF46XFxcXF0vZywgJyAnKS5yZXBsYWNlKC9cXHMrL2csICcgJykudHJpbSgpO1xuXG4vKiogVGV4dCBzaG93biBhZnRlciBgfGA6IGl0IGNhbm5vdCBjbG9zZSB0aGUgbGluayBvciBzcGxpdCBpdC4gKi9cbmV4cG9ydCBjb25zdCBzaG93blRleHQgPSAodGV4dDogc3RyaW5nKSA9PiB0ZXh0LnJlcGxhY2UoL1xcW1xcW3xcXF1cXF18W1tcXF18XS9nLCAnICcpLnJlcGxhY2UoL1xccysvZywgJyAnKS50cmltKCk7XG4iLCAiLy8gV2hhdCB0aGUgbGlzdCBzaG93cyBhbmQgaW4gd2hhdCBvcmRlcjogbmFtZXMgdGhhdCBzdGFydCB3aXRoIHRoZSB3b3JkLCB0aGVuIGFsaWFzZXMsIHRoZW4gb3RoZXIgbWF0Y2hlcywgdGhlbiBzZXNzaW9ucy5cblxuZXhwb3J0IGludGVyZmFjZSBDYW5kaWRhdGUge1xuICBwYXRoOiBzdHJpbmc7XG4gIC8qKiBUaGUgZmlsZSBuYW1lIHdpdGhvdXQgYC5tZGAsIG9yIGFuIGFnZW50IHNlc3Npb24ncyB0aXRsZS4gKi9cbiAgbmFtZTogc3RyaW5nO1xuICAvKiogU2hvd24gdW5kZXIgdGhlIG5hbWU7ICcnIGF0IHRoZSB2YXVsdCdzIHJvb3QuICovXG4gIGZvbGRlcjogc3RyaW5nO1xuICBhbGlhc2VzOiBzdHJpbmdbXTtcbiAgbXRpbWU6IG51bWJlcjtcbiAgLyoqIFNldCBmb3IgYW4gYWdlbnQgc2Vzc2lvbiBub3RlOiB3aGVuIGl0IHN0YXJ0ZWQsIGZvciB0aGUgcm93LiAqL1xuICBzZXNzaW9uPzogeyBjcmVhdGVkOiBudW1iZXIgfTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBSb3cge1xuICBraW5kOiAnbm90ZScgfCAnYWxpYXMnIHwgJ3Nlc3Npb24nO1xuICBjYW5kaWRhdGU6IENhbmRpZGF0ZTtcbiAgLyoqIFdoYXQgdGhlIHJvdyBpcyB0aXRsZWQ6IHRoZSBuYW1lLCBvciB0aGUgYWxpYXMgdGhhdCBtYXRjaGVkLiAqL1xuICB0aXRsZTogc3RyaW5nO1xufVxuXG5leHBvcnQgY29uc3QgTUFYX1NFU1NJT05TID0gMztcblxuY29uc3QgbG93ZXIgPSAoczogc3RyaW5nKSA9PiBzLnRvTG9jYWxlTG93ZXJDYXNlKCk7XG5cbi8qKiBOZXdlc3QgZmlyc3QsIHRoZW4gYnkgbmFtZS4gKi9cbmNvbnN0IGJ5UmVjZW50ID0gKGE6IFJvdywgYjogUm93KSA9PiBiLmNhbmRpZGF0ZS5tdGltZSAtIGEuY2FuZGlkYXRlLm10aW1lIHx8IGEudGl0bGUubG9jYWxlQ29tcGFyZShiLnRpdGxlKTtcblxuZXhwb3J0IGZ1bmN0aW9uIG1hdGNoTm90ZXMoY2FuZGlkYXRlczogQ2FuZGlkYXRlW10sIHF1ZXJ5OiBzdHJpbmcsIGxpbWl0ID0gMzApOiBSb3dbXSB7XG4gIGNvbnN0IHEgPSBsb3dlcihxdWVyeS50cmltKCkpO1xuICBjb25zdCBzdGFydHM6IFJvd1tdID0gW107XG4gIGNvbnN0IGFsaWFzZXM6IFJvd1tdID0gW107XG4gIGNvbnN0IG90aGVyczogUm93W10gPSBbXTtcbiAgY29uc3Qgc2Vzc2lvbnM6IFJvd1tdID0gW107XG4gIGZvciAoY29uc3QgY2FuZGlkYXRlIG9mIGNhbmRpZGF0ZXMpIHtcbiAgICBjb25zdCBuYW1lID0gbG93ZXIoY2FuZGlkYXRlLm5hbWUpO1xuICAgIGlmIChjYW5kaWRhdGUuc2Vzc2lvbikge1xuICAgICAgaWYgKG5hbWUuaW5jbHVkZXMocSkpIHNlc3Npb25zLnB1c2goeyBraW5kOiAnc2Vzc2lvbicsIGNhbmRpZGF0ZSwgdGl0bGU6IGNhbmRpZGF0ZS5uYW1lIH0pO1xuICAgICAgY29udGludWU7XG4gICAgfVxuICAgIGlmIChuYW1lLnN0YXJ0c1dpdGgocSkpIHtcbiAgICAgIHN0YXJ0cy5wdXNoKHsga2luZDogJ25vdGUnLCBjYW5kaWRhdGUsIHRpdGxlOiBjYW5kaWRhdGUubmFtZSB9KTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBjb25zdCBhbGlhcyA9IHEgPyBjYW5kaWRhdGUuYWxpYXNlcy5maW5kKChhKSA9PiBsb3dlcihhKS5zdGFydHNXaXRoKHEpKSA6IHVuZGVmaW5lZDtcbiAgICBpZiAoYWxpYXMgIT09IHVuZGVmaW5lZCkge1xuICAgICAgYWxpYXNlcy5wdXNoKHsga2luZDogJ2FsaWFzJywgY2FuZGlkYXRlLCB0aXRsZTogYWxpYXMgfSk7XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgaWYgKG5hbWUuaW5jbHVkZXMocSkpIHtcbiAgICAgIG90aGVycy5wdXNoKHsga2luZDogJ25vdGUnLCBjYW5kaWRhdGUsIHRpdGxlOiBjYW5kaWRhdGUubmFtZSB9KTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBjb25zdCBpbnNpZGUgPSBjYW5kaWRhdGUuYWxpYXNlcy5maW5kKChhKSA9PiBsb3dlcihhKS5pbmNsdWRlcyhxKSk7XG4gICAgaWYgKGluc2lkZSAhPT0gdW5kZWZpbmVkKSBvdGhlcnMucHVzaCh7IGtpbmQ6ICdhbGlhcycsIGNhbmRpZGF0ZSwgdGl0bGU6IGluc2lkZSB9KTtcbiAgICBlbHNlIGlmIChsb3dlcihgJHtjYW5kaWRhdGUuZm9sZGVyfS8ke2NhbmRpZGF0ZS5uYW1lfWApLmluY2x1ZGVzKHEpKSBvdGhlcnMucHVzaCh7IGtpbmQ6ICdub3RlJywgY2FuZGlkYXRlLCB0aXRsZTogY2FuZGlkYXRlLm5hbWUgfSk7XG4gIH1cbiAgY29uc3QgbGFzdCA9IHNlc3Npb25zLnNvcnQoYnlSZWNlbnQpLnNsaWNlKDAsIE1BWF9TRVNTSU9OUyk7XG4gIGNvbnN0IG5vdGVzID0gWy4uLnN0YXJ0cy5zb3J0KGJ5UmVjZW50KSwgLi4uYWxpYXNlcy5zb3J0KGJ5UmVjZW50KSwgLi4ub3RoZXJzLnNvcnQoYnlSZWNlbnQpXTtcbiAgcmV0dXJuIFsuLi5ub3Rlcy5zbGljZSgwLCBNYXRoLm1heCgwLCBsaW1pdCAtIGxhc3QubGVuZ3RoKSksIC4uLmxhc3RdO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEhlYWRpbmcge1xuICBoZWFkaW5nOiBzdHJpbmc7XG4gIGxldmVsOiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgSGVhZGluZ1JvdyB7XG4gIGhlYWRpbmc6IHN0cmluZztcbiAgbGV2ZWw6IG51bWJlcjtcbiAgLyoqIFRoZSBoZWFkaW5ncyBpdCBzaXRzIHVuZGVyLCBvdXRlcm1vc3QgZmlyc3QuICovXG4gIHBhcmVudHM6IHN0cmluZ1tdO1xufVxuXG4vKiogQSBub3RlJ3MgaGVhZGluZ3MgdGhhdCBtYXRjaDogdGhvc2Ugc3RhcnRpbmcgd2l0aCB0aGUgd29yZCBmaXJzdCwgZWFjaCBncm91cCBpbiB0aGUgbm90ZSdzIG9yZGVyLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1hdGNoSGVhZGluZ3MoaGVhZGluZ3M6IEhlYWRpbmdbXSwgcXVlcnk6IHN0cmluZywgbGltaXQgPSAzMCk6IEhlYWRpbmdSb3dbXSB7XG4gIGNvbnN0IHEgPSBsb3dlcihxdWVyeS50cmltKCkpO1xuICBjb25zdCBvcGVuOiBIZWFkaW5nW10gPSBbXTtcbiAgY29uc3Qgcm93cyA9IGhlYWRpbmdzLm1hcCgoaCkgPT4ge1xuICAgIHdoaWxlIChvcGVuLmxlbmd0aCAmJiBvcGVuW29wZW4ubGVuZ3RoIC0gMV0hLmxldmVsID49IGgubGV2ZWwpIG9wZW4ucG9wKCk7XG4gICAgY29uc3Qgcm93ID0geyBoZWFkaW5nOiBoLmhlYWRpbmcsIGxldmVsOiBoLmxldmVsLCBwYXJlbnRzOiBvcGVuLm1hcCgocCkgPT4gcC5oZWFkaW5nKSB9O1xuICAgIG9wZW4ucHVzaChoKTtcbiAgICByZXR1cm4gcm93O1xuICB9KTtcbiAgY29uc3Qgc3RhcnRzID0gcm93cy5maWx0ZXIoKHIpID0+IGxvd2VyKHIuaGVhZGluZykuc3RhcnRzV2l0aChxKSk7XG4gIGNvbnN0IG90aGVycyA9IHJvd3MuZmlsdGVyKChyKSA9PiAhbG93ZXIoci5oZWFkaW5nKS5zdGFydHNXaXRoKHEpICYmIGxvd2VyKHIuaGVhZGluZykuaW5jbHVkZXMocSkpO1xuICByZXR1cm4gWy4uLnN0YXJ0cywgLi4ub3RoZXJzXS5zbGljZSgwLCBsaW1pdCk7XG59XG4iLCAiLy8gT25lIHJvdyBvZiB0aGUgbGlzdDogdGhlIG5hbWUgb3ZlciB3aGVyZSBpdCBpcywgd2l0aCBhbiBpY29uIHNheWluZyB3aGljaCBraW5kIG9mIG1hdGNoIGl0IGlzLlxuaW1wb3J0IHsgc2V0SWNvbiwgc2V0VG9vbHRpcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgSGVhZGluZ1JvdywgUm93IH0gZnJvbSAnLi9tYXRjaCc7XG5cbmZ1bmN0aW9uIGRyYXcoZWw6IEhUTUxFbGVtZW50LCB0aXRsZTogc3RyaW5nLCBub3RlOiBzdHJpbmcsIGljb246IHN0cmluZywgbGFiZWw6IHN0cmluZyk6IHZvaWQge1xuICBlbC5jbGFzc0xpc3QuYWRkKCdtb2QtY29tcGxleCcpO1xuICBjb25zdCBjb250ZW50ID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAnc3VnZ2VzdGlvbi1jb250ZW50JyB9KTtcbiAgY29udGVudC5jcmVhdGVEaXYoeyBjbHM6ICdzdWdnZXN0aW9uLXRpdGxlJywgdGV4dDogdGl0bGUgfSkuc2V0QXR0cmlidXRlKCd0aXRsZScsIHRpdGxlKTtcbiAgaWYgKG5vdGUpIGNvbnRlbnQuY3JlYXRlRGl2KHsgY2xzOiAnc3VnZ2VzdGlvbi1ub3RlJywgdGV4dDogbm90ZSB9KS5zZXRBdHRyaWJ1dGUoJ3RpdGxlJywgbm90ZSk7XG4gIGNvbnN0IGZsYWlyID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAnc3VnZ2VzdGlvbi1hdXgnIH0pLmNyZWF0ZVNwYW4oeyBjbHM6ICdzdWdnZXN0aW9uLWZsYWlyJyB9KTtcbiAgc2V0SWNvbihmbGFpciwgaWNvbik7XG4gIHNldFRvb2x0aXAoZmxhaXIsIGxhYmVsKTtcbn1cblxuY29uc3QgZGF5ID0gKHRpbWU6IG51bWJlcikgPT4gbmV3IERhdGUodGltZSkudG9Mb2NhbGVEYXRlU3RyaW5nKHVuZGVmaW5lZCwgeyBkYXk6ICdudW1lcmljJywgbW9udGg6ICdzaG9ydCcgfSk7XG5cbmV4cG9ydCBmdW5jdGlvbiBkcmF3Tm90ZShlbDogSFRNTEVsZW1lbnQsIHsga2luZCwgY2FuZGlkYXRlLCB0aXRsZSB9OiBSb3cpOiB2b2lkIHtcbiAgaWYgKGtpbmQgPT09ICdzZXNzaW9uJykgcmV0dXJuIGRyYXcoZWwsIHRpdGxlLCBgQWdlbnQgc2Vzc2lvbiBcdTAwQjcgJHtkYXkoY2FuZGlkYXRlLnNlc3Npb24hLmNyZWF0ZWQpfWAsICdtZXNzYWdlcy1zcXVhcmUnLCAnQWdlbnQgc2Vzc2lvbicpO1xuICBpZiAoa2luZCA9PT0gJ25vdGUnKSByZXR1cm4gZHJhdyhlbCwgdGl0bGUsIGNhbmRpZGF0ZS5mb2xkZXIsICdmaWxlLXRleHQnLCAnTm90ZScpO1xuICBkcmF3KGVsLCB0aXRsZSwgW2BBbGlhcyBvZiAke2NhbmRpZGF0ZS5uYW1lfWAsIGNhbmRpZGF0ZS5mb2xkZXJdLmZpbHRlcihCb29sZWFuKS5qb2luKCcgXHUwMEI3ICcpLCAnZm9yd2FyZCcsICdBbGlhcycpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZHJhd0hlYWRpbmcoZWw6IEhUTUxFbGVtZW50LCByb3c6IEhlYWRpbmdSb3csIG5vdGU6IHN0cmluZyk6IHZvaWQge1xuICBkcmF3KGVsLCByb3cuaGVhZGluZywgW25vdGUsIC4uLnJvdy5wYXJlbnRzLmZpbHRlcigocCkgPT4gcCAhPT0gbm90ZSldLmpvaW4oJyBcdTIwM0EgJyksIGBoZWFkaW5nLSR7cm93LmxldmVsfWAsIGBIZWFkaW5nICR7cm93LmxldmVsfWApO1xufVxuIiwgIi8vIFdoZXRoZXIgdGhlIGN1cnNvciBzaXRzIGluIGEgYFtbYCB0aGUgbGlzdCBzaG91bGQgb3BlbiBmb3IuIFB1cmU6IGl0IHJlYWRzIGxpbmVzLCBub3QgdGhlIGVkaXRvci5cblxuZXhwb3J0IGludGVyZmFjZSBMaW5rUXVlcnkge1xuICAvKiogQ29sdW1uIGp1c3QgYWZ0ZXIgYFtbYC4gKi9cbiAgc3RhcnQ6IG51bWJlcjtcbiAgLyoqIEV2ZXJ5dGhpbmcgdHlwZWQgYmV0d2VlbiBgW1tgIGFuZCB0aGUgY3Vyc29yLiAqL1xuICB0ZXh0OiBzdHJpbmc7XG4gIG1vZGU6ICdub3RlJyB8ICdoZWFkaW5nJztcbiAgLyoqIFRoZSBub3RlIG5hbWVkIGJlZm9yZSBgI2A7ICcnIG1lYW5zIHRoZSBub3RlIGJlaW5nIGVkaXRlZC4gKi9cbiAgbm90ZTogc3RyaW5nO1xuICAvKiogV2hhdCB0aGUgbGlzdCBpcyBmaWx0ZXJlZCBieS4gKi9cbiAgd29yZDogc3RyaW5nO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbGlua1F1ZXJ5KGdldExpbmU6IChuOiBudW1iZXIpID0+IHN0cmluZywgbGluZTogbnVtYmVyLCBjaDogbnVtYmVyKTogTGlua1F1ZXJ5IHwgbnVsbCB7XG4gIGNvbnN0IGJlZm9yZSA9IGdldExpbmUobGluZSkuc2xpY2UoMCwgY2gpO1xuICBjb25zdCBvcGVuID0gYmVmb3JlLmxhc3RJbmRleE9mKCdbWycpO1xuICBpZiAob3BlbiA8IDAgfHwgYmVmb3JlW29wZW4gLSAxXSA9PT0gJyEnIHx8IGJlZm9yZVtvcGVuIC0gMV0gPT09ICdcXFxcJykgcmV0dXJuIG51bGw7XG4gIGNvbnN0IHRleHQgPSBiZWZvcmUuc2xpY2Uob3BlbiArIDIpO1xuICBpZiAoL1tbXFxdfF5dLy50ZXN0KHRleHQpKSByZXR1cm4gbnVsbDtcbiAgaWYgKGluSW5saW5lQ29kZShiZWZvcmUuc2xpY2UoMCwgb3BlbikpIHx8IGluQ29kZUJsb2NrKGdldExpbmUsIGxpbmUpKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgaGFzaCA9IHRleHQuaW5kZXhPZignIycpO1xuICBpZiAoaGFzaCA8IDApIHJldHVybiB7IHN0YXJ0OiBvcGVuICsgMiwgdGV4dCwgbW9kZTogJ25vdGUnLCBub3RlOiAnJywgd29yZDogdGV4dCB9O1xuICByZXR1cm4geyBzdGFydDogb3BlbiArIDIsIHRleHQsIG1vZGU6ICdoZWFkaW5nJywgbm90ZTogdGV4dC5zbGljZSgwLCBoYXNoKS50cmltKCksIHdvcmQ6IHRleHQuc2xpY2UoaGFzaCArIDEpIH07XG59XG5cbi8qKiBXaGV0aGVyIGEgY29kZSBzcGFuIG9wZW5lZCBvbiB0aGlzIGxpbmUgaXMgc3RpbGwgb3BlbiBhdCB0aGUgZW5kIG9mIGBiZWZvcmVgLiAqL1xuZnVuY3Rpb24gaW5JbmxpbmVDb2RlKGJlZm9yZTogc3RyaW5nKTogYm9vbGVhbiB7XG4gIGxldCBmZW5jZSA9IDA7XG4gIGZvciAoY29uc3QgcnVuIG9mIGJlZm9yZS5tYXRjaCgvYCsvZykgPz8gW10pIHtcbiAgICBpZiAoIWZlbmNlKSBmZW5jZSA9IHJ1bi5sZW5ndGg7XG4gICAgZWxzZSBpZiAocnVuLmxlbmd0aCA9PT0gZmVuY2UpIGZlbmNlID0gMDtcbiAgfVxuICByZXR1cm4gZmVuY2UgPiAwO1xufVxuXG5jb25zdCBGRU5DRSA9IC9eXFxzKig/Oj5cXHMqKSooYHszLH18fnszLH0pKC4qKSQvO1xuY29uc3QgTElTVCA9IC9eXFxzKig/OlstKitdfFxcZCtbLildKVxccy87XG5cbi8qKiBXaGV0aGVyIGBsaW5lYCBpcyBpbnNpZGUgYSBmZW5jZWQgYmxvY2sgKG9yIGlzIGl0cyBvcGVuaW5nIGxpbmUpIG9yIGFuIGluZGVudGVkIGNvZGUgYmxvY2suICovXG5mdW5jdGlvbiBpbkNvZGVCbG9jayhnZXRMaW5lOiAobjogbnVtYmVyKSA9PiBzdHJpbmcsIGxpbmU6IG51bWJlcik6IGJvb2xlYW4ge1xuICBsZXQgZmVuY2UgPSAnJztcbiAgbGV0IGxpc3QgPSBmYWxzZTtcbiAgbGV0IGluZGVudGVkID0gZmFsc2U7XG4gIGxldCBibGFuayA9IHRydWU7XG4gIGZvciAobGV0IG4gPSAwOyBuIDw9IGxpbmU7IG4rKykge1xuICAgIGNvbnN0IHRleHQgPSBnZXRMaW5lKG4pO1xuICAgIGNvbnN0IG1hcmsgPSBGRU5DRS5leGVjKHRleHQpO1xuICAgIGlmIChmZW5jZSkge1xuICAgICAgaWYgKG1hcmsgJiYgbWFya1sxXSFbMF0gPT09IGZlbmNlWzBdICYmIG1hcmtbMV0hLmxlbmd0aCA+PSBmZW5jZS5sZW5ndGggJiYgIW1hcmtbMl0hLnRyaW0oKSkge1xuICAgICAgICBpZiAobiA9PT0gbGluZSkgcmV0dXJuIHRydWU7XG4gICAgICAgIGZlbmNlID0gJyc7XG4gICAgICAgIGJsYW5rID0gZmFsc2U7XG4gICAgICB9XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgaWYgKG1hcmsgJiYgIShtYXJrWzFdIVswXSA9PT0gJ2AnICYmIG1hcmtbMl0hLmluY2x1ZGVzKCdgJykpKSB7XG4gICAgICBmZW5jZSA9IG1hcmtbMV0hO1xuICAgICAgaW5kZW50ZWQgPSBmYWxzZTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBjb25zdCBkZWVwID0gL14oPzogezR9fFxcdCkvLnRlc3QodGV4dCk7XG4gICAgLy8gRm91ciBzcGFjZXMgbWFrZSBjb2RlIG9ubHkgYWZ0ZXIgYSBibGFuayBsaW5lIG9yIG1vcmUgY29kZSwgYW5kIG5ldmVyIGluc2lkZSBhIGxpc3QuXG4gICAgaW5kZW50ZWQgPSBkZWVwICYmICFsaXN0ICYmIChibGFuayB8fCBpbmRlbnRlZCk7XG4gICAgaWYgKExJU1QudGVzdCh0ZXh0KSkgbGlzdCA9IHRydWU7XG4gICAgZWxzZSBpZiAodGV4dC50cmltKCkgJiYgIS9eXFxzLy50ZXN0KHRleHQpKSBsaXN0ID0gZmFsc2U7XG4gICAgYmxhbmsgPSAhdGV4dC50cmltKCk7XG4gIH1cbiAgcmV0dXJuICEhZmVuY2UgfHwgaW5kZW50ZWQ7XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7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LElBQUksSUFBSTtBQUMvQixVQUFNLFFBQVEsT0FBTyxRQUFRLElBQUksSUFBSSxFQUFFLE1BQU0sSUFBSSxFQUFFO0FBQ25ELFVBQU0sT0FBTyxVQUFVLE1BQU0sS0FBSztBQUVsQyxRQUFJLEtBQUssU0FBUyxHQUFHLElBQUksS0FBTSxRQUFPO0FBQ3RDLFVBQU0sU0FBUyxFQUFFLE1BQU0sTUFBTSxNQUFNLElBQUksTUFBTSxLQUFLLEtBQUssU0FBUyxFQUFFO0FBQ2xFLFVBQU0sU0FBUyxFQUFFLE1BQU0sT0FBTyxJQUFJLEVBQUUsTUFBTSxJQUFJLE1BQU0sSUFBSSxJQUFJLEtBQUssS0FBSyxJQUFJLEdBQUcsTUFBTSxHQUFHLElBQUksR0FBRyxHQUFHLEtBQUs7QUFDckcsV0FBTyxZQUFZLEVBQUUsU0FBUyxDQUFDLE1BQU0sR0FBRyxXQUFXLEVBQUUsTUFBTSxPQUFPLEVBQUUsR0FBRyxPQUFPO0FBQzlFLFdBQU87QUFBQSxFQUNUO0FBQ0Y7OztBRHJIQSxJQUFxQix3QkFBckIsY0FBbUQsd0JBQU87QUFBQSxFQUN4RCxTQUFlO0FBQ2IsU0FBSyxzQkFBc0IsSUFBSSxZQUFZLEtBQUssR0FBRyxDQUFDO0FBQUEsRUFDdEQ7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9vYnNpZGlhbiIsICJjYW5kaWRhdGVzIiwgImNhbmRpZGF0ZSIsICJjYW5kaWRhdGUiXQp9Cg==
