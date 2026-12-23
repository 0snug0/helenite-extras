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
  default: () => SearchPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian2 = require("obsidian");

// src/view.ts
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");

// src/query.ts
var MAX_SHOWN = 240;
var LEAD = 60;
function parseQuery(text, matchCase = false) {
  const terms = /* @__PURE__ */ new Map();
  for (const m of text.matchAll(/"([^"]*)(?:"|$)|([^\s"]+)/g)) {
    const term = (m[1] ?? m[2]).trim().replace(/\s+/g, " ");
    if (term) terms.set(matchCase ? term : term.toLowerCase(), term);
  }
  return { terms: [...terms.values()], matchCase };
}
var source = (term) => term.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&").replace(/ /g, "[^\\S\\r\\n]+");
function matcher(query) {
  if (!query.terms.length) return () => [];
  const flags = query.matchCase ? "u" : "iu";
  const each = query.terms.map((t) => new RegExp(source(t), flags));
  const any = new RegExp([...query.terms].sort((a, b) => b.length - a.length).map(source).join("|"), `g${flags}`);
  return (text) => {
    if (!each.every((re) => re.test(text))) return [];
    const hits = [];
    text.split(/\r?\n/).forEach((line, i) => {
      const ranges = [...line.matchAll(any)].map((m) => [m.index, m.index + m[0].length]);
      if (ranges.length) hits.push({ line: i, parts: shorten(line, ranges) });
    });
    return hits;
  };
}
function shorten(line, ranges) {
  let from = line.length - line.trimStart().length;
  let to = line.trimEnd().length;
  if (to - from > MAX_SHOWN) {
    from = wordStart(line, Math.max(from, ranges[0][0] - LEAD), ranges[0][0]);
    to = Math.min(to, Math.max(from + MAX_SHOWN, ranges[0][1]));
  }
  const parts = [];
  const add = (text, hit) => void (text && parts.push({ text, hit }));
  let at = from;
  if (line.slice(0, from).trim()) add("\u2026", false);
  for (const [a, b] of ranges) {
    if (a >= to) break;
    add(line.slice(at, a), false);
    add(line.slice(a, Math.min(b, to)), true);
    at = Math.min(b, to);
  }
  add(line.slice(at, to), false);
  if (line.slice(to).trim()) add("\u2026", false);
  return parts;
}
function wordStart(line, from, match) {
  if (from === 0 || /\s/.test(line[from - 1])) return from;
  const space = line.slice(from, match).search(/\s/);
  return space < 0 ? from : from + space + 1;
}

// src/search.ts
var SESSIONS = "Chats/";
var MAX_NOTES = 200;
var BATCH = 16;
var SLICE = 12;
var isSession = (note) => note.path.startsWith(SESSIONS);
function pickNotes(notes, sessions) {
  return notes.filter((n) => sessions || !isSession(n)).sort((a, b) => b.stat.mtime - a.stat.mtime);
}
var breathe = () => new Promise((done) => setTimeout(done, 0));
async function runSearch(o) {
  const limit = o.limit ?? MAX_NOTES;
  const match = matcher(o.query);
  let found = 0;
  let since = performance.now();
  for (let i = 0; i < o.notes.length; i += BATCH) {
    const batch = o.notes.slice(i, i + BATCH);
    const texts = await Promise.all(batch.map((n) => o.read(n).catch(() => "")));
    if (o.signal.aborted) return null;
    const hits = [];
    let limited = false;
    for (let k = 0; k < batch.length; k++) {
      if (performance.now() - since > SLICE) {
        await breathe();
        if (o.signal.aborted) return null;
        since = performance.now();
      }
      const lines = match(texts[k]);
      if (!lines.length) continue;
      if (found === limit) {
        limited = true;
        break;
      }
      found++;
      hits.push({ note: batch[k], lines });
    }
    if (hits.length) o.onHits(hits);
    if (limited) return { limited };
  }
  return { limited: false };
}
var count = (n, one, many) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
function summary(hits, limited) {
  const matches = count(hits.reduce((n, h) => n + h.lines.length, 0), "match", "matches");
  if (limited) return `${matches}. Stopped at ${count(hits.length, "note", "notes")}: add a word to narrow it.`;
  return `${matches} in ${count(hits.length, "note", "notes")}`;
}
function nothingFound(query, skipped) {
  const words = query.terms.map((t) => `\u201C${t}\u201D`).join(" and ");
  return `No note contains ${words}.${skipped ? " Agent sessions were not searched." : ""}`;
}

// src/view.ts
var VIEW_TYPE = "search";
var LINES = 20;
var HOLD = 200;
var SearchView = class extends import_obsidian.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
  }
  host;
  query = "";
  matchCase = false;
  hits = [];
  collapsed = /* @__PURE__ */ new Set();
  limited = false;
  run = null;
  scroll = 0;
  topEl;
  bodyEl;
  groupsEl = null;
  box = null;
  iconsEl;
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "Search";
  }
  getIcon() {
    return "search";
  }
  getState() {
    return { query: this.query, matchCase: this.matchCase };
  }
  async setState(state, result) {
    if (typeof state?.matchCase === "boolean") this.matchCase = state.matchCase;
    if (typeof state?.query === "string") this.query = state.query;
    if (this.box) this.showQuery();
    await super.setState(state, result);
  }
  getEphemeralState() {
    return { ...super.getEphemeralState(), scroll: this.bodyEl?.scrollTop ?? 0 };
  }
  setEphemeralState(state) {
    super.setEphemeralState(state);
    if (typeof state?.scroll !== "number") return;
    this.scroll = state.scroll;
    if (!this.run) this.restoreScroll();
  }
  async onOpen() {
    this.contentEl.empty();
    this.contentEl.addClass("search-view");
    this.topEl = this.contentEl.createDiv({ cls: "search-view-top" });
    this.bodyEl = this.contentEl.createDiv({ cls: "search-view-body" });
    this.drawTop();
    this.registerEvent(this.app.workspace.on("active-leaf-change", (leaf) => {
      if (leaf === this.leaf && !this.query && this.app.workspace.layoutReady) this.focusBox();
    }));
    if (this.query) this.search();
  }
  async onClose() {
    this.run?.abort();
  }
  /** Fills the box and searches. Helenite's address bar calls this for "Search notes for …". */
  setQuery(query) {
    this.query = query;
    this.showQuery();
    this.focusBox();
  }
  focusBox() {
    this.box?.focus();
    this.box?.select();
  }
  /** Searches again with the same words. */
  refresh() {
    this.drawIcons();
    this.search();
  }
  /** Draws the box again rather than setting its value, so its clear button matches. */
  showQuery() {
    this.drawTop();
    this.search();
  }
  drawTop() {
    this.topEl.empty();
    this.box = import_helenite.ui.searchInput(this.topEl, {
      placeholder: "Search notes",
      value: this.query,
      onSearch: (q) => {
        this.query = q;
        this.app.workspace.requestSaveLayout();
        this.search();
      }
    });
    this.box.addEventListener("input", () => this.run?.abort());
    this.iconsEl = this.topEl.createDiv({ cls: "search-view-icons" });
    this.drawIcons();
  }
  drawIcons() {
    this.iconsEl.empty();
    import_helenite.ui.button(this.iconsEl, {
      variant: "icon",
      icon: "case-sensitive",
      label: "Match case",
      pressed: this.matchCase,
      onClick: () => {
        this.matchCase = !this.matchCase;
        this.app.workspace.requestSaveLayout();
        this.refresh();
      }
    });
    import_helenite.ui.button(this.iconsEl, {
      variant: "icon",
      icon: "messages-square",
      label: "Include agent sessions",
      pressed: this.host.sessions,
      onClick: () => void this.host.setSessions(!this.host.sessions)
    });
    const folded = this.allCollapsed();
    import_helenite.ui.button(this.iconsEl, {
      variant: "icon",
      icon: folded ? "chevrons-up-down" : "chevrons-down-up",
      label: folded ? "Expand all" : "Collapse all",
      disabled: !this.hits.length,
      onClick: () => {
        this.collapsed = new Set(folded ? [] : this.hits.map((h) => h.note.path));
        this.drawIcons();
        this.drawResults();
      }
    });
  }
  allCollapsed() {
    return this.hits.length > 0 && this.hits.every((h) => this.collapsed.has(h.note.path));
  }
  search() {
    this.run?.abort();
    const query = parseQuery(this.query, this.matchCase);
    if (!query.terms.length) {
      this.run = null;
      this.reset();
      this.drawIcons();
      return;
    }
    const run = this.run = new AbortController();
    const all = this.app.vault.getMarkdownFiles();
    let fresh = false;
    const start = () => {
      if (fresh) return;
      fresh = true;
      this.reset();
    };
    const wait = window.setTimeout(() => {
      if (run.signal.aborted || fresh) return;
      start();
      import_helenite.ui.loadingState(this.bodyEl, "Searching\u2026", { delayMs: 0 });
    }, HOLD);
    void runSearch({
      notes: pickNotes(all, this.host.sessions),
      query,
      read: (file) => this.app.vault.cachedRead(file),
      signal: run.signal,
      onHits: (hits) => {
        start();
        this.hits.push(...hits);
        this.addGroups(hits);
      }
    }).then((outcome) => {
      if (!outcome) return;
      start();
      this.run = null;
      this.limited = outcome.limited;
      if (this.hits.length) this.drawSummary();
      else {
        this.bodyEl.empty();
        import_helenite.ui.emptyState(this.bodyEl, nothingFound(query, !this.host.sessions && all.some(isSession)));
      }
      this.drawIcons();
      this.restoreScroll();
    }).finally(() => window.clearTimeout(wait));
  }
  restoreScroll() {
    if (this.scroll) this.bodyEl.scrollTop = this.scroll;
    this.scroll = 0;
  }
  reset() {
    this.hits = [];
    this.limited = false;
    this.groupsEl = null;
    this.bodyEl.empty();
    this.bodyEl.scrollTop = 0;
  }
  drawResults() {
    const top = this.bodyEl.scrollTop;
    this.groupsEl = null;
    this.bodyEl.empty();
    this.addGroups(this.hits);
    this.bodyEl.scrollTop = top;
  }
  drawSummary() {
    this.bodyEl.querySelector(".search-view-summary")?.setText(summary(this.hits, this.limited));
  }
  addGroups(hits) {
    if (!this.groupsEl) {
      this.bodyEl.empty();
      this.bodyEl.createDiv({ cls: "search-view-summary", attr: { role: "status" } });
      this.groupsEl = this.bodyEl.createDiv();
    }
    for (const hit of hits) this.drawGroup(this.groupsEl, hit);
    this.drawSummary();
  }
  drawGroup(parent, { note, lines }) {
    const { path } = note;
    const drawLines = (body2) => {
      if (!body2.childElementCount) this.drawLines(body2, note, lines, LINES);
    };
    const { el, body } = import_helenite.ui.listGroup(parent, {
      title: note.basename,
      count: lines.length,
      collapsed: this.collapsed.has(path),
      onToggle: (collapsed) => {
        if (collapsed) this.collapsed.add(path);
        else this.collapsed.delete(path);
        drawLines(body);
        this.drawIcons();
      }
    });
    (0, import_obsidian.setTooltip)(el.querySelector(".hel-list-group-header"), path);
    if (!this.collapsed.has(path)) drawLines(body);
  }
  drawLines(body, note, lines, max) {
    body.empty();
    for (const hit of lines.slice(0, max)) {
      const row = body.createDiv({ cls: "search-view-hit", attr: { role: "button", tabindex: "0" } });
      for (const part of hit.parts) {
        if (part.hit) row.createEl("mark", { text: part.text });
        else row.appendText(part.text);
      }
      const open = (evt) => void this.openNote(note, hit.line, evt);
      row.addEventListener("click", open);
      row.addEventListener("auxclick", (evt) => void (evt.button === 1 && open(evt)));
      row.addEventListener("keydown", (evt) => {
        if (evt.key !== "Enter" && evt.key !== " ") return;
        evt.preventDefault();
        open(evt);
      });
    }
    if (lines.length <= max) return;
    const more = body.createDiv({ cls: "search-view-more" });
    import_helenite.ui.button(more, { variant: "link", text: `Show ${lines.length - max} more`, onClick: () => this.drawLines(body, note, lines, Infinity) });
  }
  async openNote(note, line, evt) {
    if (!this.app.vault.getAbstractFileByPath(note.path)) {
      import_helenite.ui.notice(`${note.path} is no longer in the vault.`, { kind: "error" });
      return;
    }
    await this.app.workspace.getLeaf(import_obsidian.Keymap.isModEvent(evt)).openFile(note, { active: true, eState: { line } });
  }
};

// src/main.ts
var COMMAND = "global-search:open";
var QUEUE_BOARD = "work-queue";
var SearchPlugin = class extends import_obsidian2.Plugin {
  /** Agent sessions are searched too. Remembered. */
  sessions = false;
  async onload() {
    const data = await this.loadData();
    this.sessions = data?.sessions === true;
    this.registerView(VIEW_TYPE, (leaf) => new SearchView(leaf, this));
    const { commands } = this.app;
    commands.addCommand({
      id: COMMAND,
      name: "Search: Search notes",
      icon: "search",
      checkCallback: (checking) => {
        if (this.keyIsForBoard()) return false;
        if (!checking) void this.openSearch();
        return true;
      }
    });
    this.register(() => commands.removeCommand(COMMAND));
  }
  /** Cmd+Shift+F was pressed on the queue board, where it searches tickets. The command palette still opens this pane there. */
  keyIsForBoard() {
    const key = this.app.lastEvent;
    const pressed = key?.type === "keydown" && key.key?.toLowerCase() === "f" && key.shiftKey && (key.metaKey || key.ctrlKey);
    return !!pressed && this.app.workspace.activeLeaf?.view?.getViewType() === QUEUE_BOARD;
  }
  /** Shows the pane where it already is, or in the left panel, with the cursor in the box. */
  async openSearch() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE)[0] ?? workspace.getLeftLeaf(false);
    if (!leaf) return;
    if (leaf.view?.getViewType() !== VIEW_TYPE) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await workspace.revealLeaf(leaf);
    workspace.setActiveLeaf(leaf, { focus: true });
    if (leaf.view instanceof SearchView) leaf.view.focusBox();
  }
  async setSessions(on) {
    this.sessions = on;
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof SearchView) leaf.view.refresh();
    await this.saveData({ sessions: on });
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL3ZpZXcudHMiLCAiLi4vc3JjL3F1ZXJ5LnRzIiwgIi4uL3NyYy9zZWFyY2gudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFNlYXJjaDogYSBwYW5lIHRoYXQgZmluZHMgd29yZHMgaW5zaWRlIG5vdGVzLiBJdCByZWdpc3RlcnMgdGhlIHZpZXcgdHlwZSBgc2VhcmNoYCwgd2hpY2ggSGVsZW5pdGUncyBhZGRyZXNzIGJhciBvcGVucyBhbmRcbi8vIGhhbmRzIGl0cyB3b3JkcyB0bywgYW5kIHRoZSBjb21tYW5kIGBnbG9iYWwtc2VhcmNoOm9wZW5gLCB3aGljaCBhbHJlYWR5IGhhcyBDbWQrU2hpZnQrRi5cbmltcG9ydCB7IFBsdWdpbiwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgU2VhcmNoVmlldywgVklFV19UWVBFLCB0eXBlIFNlYXJjaEhvc3QgfSBmcm9tICcuL3ZpZXcnO1xuXG5jb25zdCBDT01NQU5EID0gJ2dsb2JhbC1zZWFyY2g6b3Blbic7XG4vKiogVGhlIHdvcmsgcXVldWUgYm9hcmQgaGFzIGl0cyBvd24gY29tbWFuZCBvbiB0aGUgc2FtZSBrZXkuICovXG5jb25zdCBRVUVVRV9CT0FSRCA9ICd3b3JrLXF1ZXVlJztcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgU2VhcmNoUGx1Z2luIGV4dGVuZHMgUGx1Z2luIGltcGxlbWVudHMgU2VhcmNoSG9zdCB7XG4gIC8qKiBBZ2VudCBzZXNzaW9ucyBhcmUgc2VhcmNoZWQgdG9vLiBSZW1lbWJlcmVkLiAqL1xuICBzZXNzaW9ucyA9IGZhbHNlO1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBkYXRhID0gKGF3YWl0IHRoaXMubG9hZERhdGEoKSkgYXMgeyBzZXNzaW9ucz86IHVua25vd24gfSB8IG51bGw7XG4gICAgdGhpcy5zZXNzaW9ucyA9IGRhdGE/LnNlc3Npb25zID09PSB0cnVlO1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfVFlQRSwgKGxlYWY6IFdvcmtzcGFjZUxlYWYpID0+IG5ldyBTZWFyY2hWaWV3KGxlYWYsIHRoaXMpKTtcbiAgICAvLyBQbHVnaW4uYWRkQ29tbWFuZCB3b3VsZCBwdXQgdGhpcyBwbHVnaW4ncyBpZCBpbiBmcm9udCwgYW5kIHRoZSBob3RrZXkgYW5kIHRoZSBhZGRyZXNzIGJhciBsb29rIGZvciB0aGlzIGV4YWN0IGlkLlxuICAgIGNvbnN0IHsgY29tbWFuZHMgfSA9IHRoaXMuYXBwIGFzIGFueTtcbiAgICBjb21tYW5kcy5hZGRDb21tYW5kKHtcbiAgICAgIGlkOiBDT01NQU5ELFxuICAgICAgbmFtZTogJ1NlYXJjaDogU2VhcmNoIG5vdGVzJyxcbiAgICAgIGljb246ICdzZWFyY2gnLFxuICAgICAgY2hlY2tDYWxsYmFjazogKGNoZWNraW5nOiBib29sZWFuKSA9PiB7XG4gICAgICAgIGlmICh0aGlzLmtleUlzRm9yQm9hcmQoKSkgcmV0dXJuIGZhbHNlO1xuICAgICAgICBpZiAoIWNoZWNraW5nKSB2b2lkIHRoaXMub3BlblNlYXJjaCgpO1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiBjb21tYW5kcy5yZW1vdmVDb21tYW5kKENPTU1BTkQpKTtcbiAgfVxuXG4gIC8qKiBDbWQrU2hpZnQrRiB3YXMgcHJlc3NlZCBvbiB0aGUgcXVldWUgYm9hcmQsIHdoZXJlIGl0IHNlYXJjaGVzIHRpY2tldHMuIFRoZSBjb21tYW5kIHBhbGV0dGUgc3RpbGwgb3BlbnMgdGhpcyBwYW5lIHRoZXJlLiAqL1xuICBwcml2YXRlIGtleUlzRm9yQm9hcmQoKTogYm9vbGVhbiB7XG4gICAgY29uc3Qga2V5ID0gKHRoaXMuYXBwIGFzIGFueSkubGFzdEV2ZW50O1xuICAgIGNvbnN0IHByZXNzZWQgPSBrZXk/LnR5cGUgPT09ICdrZXlkb3duJyAmJiBrZXkua2V5Py50b0xvd2VyQ2FzZSgpID09PSAnZicgJiYga2V5LnNoaWZ0S2V5ICYmIChrZXkubWV0YUtleSB8fCBrZXkuY3RybEtleSk7XG4gICAgcmV0dXJuICEhcHJlc3NlZCAmJiAodGhpcy5hcHAud29ya3NwYWNlIGFzIGFueSkuYWN0aXZlTGVhZj8udmlldz8uZ2V0Vmlld1R5cGUoKSA9PT0gUVVFVUVfQk9BUkQ7XG4gIH1cblxuICAvKiogU2hvd3MgdGhlIHBhbmUgd2hlcmUgaXQgYWxyZWFkeSBpcywgb3IgaW4gdGhlIGxlZnQgcGFuZWwsIHdpdGggdGhlIGN1cnNvciBpbiB0aGUgYm94LiAqL1xuICBhc3luYyBvcGVuU2VhcmNoKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHsgd29ya3NwYWNlIH0gPSB0aGlzLmFwcDtcbiAgICBsZXQgbGVhZjogV29ya3NwYWNlTGVhZiB8IG51bGwgPSB3b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfVFlQRSlbMF0gPz8gd29ya3NwYWNlLmdldExlZnRMZWFmKGZhbHNlKTtcbiAgICBpZiAoIWxlYWYpIHJldHVybjtcbiAgICBpZiAobGVhZi52aWV3Py5nZXRWaWV3VHlwZSgpICE9PSBWSUVXX1RZUEUpIGF3YWl0IGxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogVklFV19UWVBFLCBhY3RpdmU6IHRydWUgfSk7XG4gICAgYXdhaXQgd29ya3NwYWNlLnJldmVhbExlYWYobGVhZik7XG4gICAgd29ya3NwYWNlLnNldEFjdGl2ZUxlYWYobGVhZiwgeyBmb2N1czogdHJ1ZSB9KTtcbiAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgU2VhcmNoVmlldykgbGVhZi52aWV3LmZvY3VzQm94KCk7XG4gIH1cblxuICBhc3luYyBzZXRTZXNzaW9ucyhvbjogYm9vbGVhbik6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuc2Vzc2lvbnMgPSBvbjtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpKSBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgU2VhcmNoVmlldykgbGVhZi52aWV3LnJlZnJlc2goKTtcbiAgICBhd2FpdCB0aGlzLnNhdmVEYXRhKHsgc2Vzc2lvbnM6IG9uIH0pO1xuICB9XG59XG4iLCAiLy8gVGhlIHNlYXJjaCBwYW5lOiB0aGUgYm94IGFuZCBpdHMgaWNvbnMgc3RheSBhdCB0aGUgdG9wLCB0aGUgcmVzdWx0cyBzY3JvbGwgdW5kZXIgdGhlbS5cbmltcG9ydCB7IEl0ZW1WaWV3LCBLZXltYXAsIHNldFRvb2x0aXAsIHR5cGUgVEZpbGUsIHR5cGUgVmlld1N0YXRlUmVzdWx0LCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IHBhcnNlUXVlcnksIHR5cGUgTGluZUhpdCB9IGZyb20gJy4vcXVlcnknO1xuaW1wb3J0IHsgaXNTZXNzaW9uLCBub3RoaW5nRm91bmQsIHBpY2tOb3RlcywgcnVuU2VhcmNoLCBzdW1tYXJ5LCB0eXBlIE5vdGVIaXQgfSBmcm9tICcuL3NlYXJjaCc7XG5cbmV4cG9ydCBjb25zdCBWSUVXX1RZUEUgPSAnc2VhcmNoJztcbi8qKiBMaW5lcyBkcmF3biBmb3Igb25lIG5vdGUgYmVmb3JlIFwiU2hvdyBtb3JlXCIsIHNvIGEgY29tbW9uIHdvcmQgaW4gbG9uZyBub3RlcyBzdGF5cyBxdWljayB0byBkcmF3LiAqL1xuY29uc3QgTElORVMgPSAyMDtcbi8qKiBUaGUgbGFzdCByZXN1bHRzIHN0YXkgdXAgdGhpcyBsb25nIHdoaWxlIHRoZSBuZXh0IHNlYXJjaCBydW5zLCBzbyB0eXBpbmcgZG9lcyBub3QgZmxpY2tlci4gKi9cbmNvbnN0IEhPTEQgPSAyMDA7XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2VhcmNoSG9zdCB7XG4gIHNlc3Npb25zOiBib29sZWFuO1xuICBzZXRTZXNzaW9ucyhvbjogYm9vbGVhbik6IFByb21pc2U8dm9pZD47XG59XG5cbmV4cG9ydCBjbGFzcyBTZWFyY2hWaWV3IGV4dGVuZHMgSXRlbVZpZXcge1xuICBwcml2YXRlIHF1ZXJ5ID0gJyc7XG4gIHByaXZhdGUgbWF0Y2hDYXNlID0gZmFsc2U7XG4gIHByaXZhdGUgaGl0czogTm90ZUhpdDxURmlsZT5bXSA9IFtdO1xuICBwcml2YXRlIGNvbGxhcHNlZCA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBwcml2YXRlIGxpbWl0ZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBydW46IEFib3J0Q29udHJvbGxlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHNjcm9sbCA9IDA7XG4gIHByaXZhdGUgdG9wRWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBib2R5RWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBncm91cHNFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBib3g6IEhUTUxJbnB1dEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBpY29uc0VsITogSFRNTEVsZW1lbnQ7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBob3N0OiBTZWFyY2hIb3N0KSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBWSUVXX1RZUEU7XG4gIH1cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ1NlYXJjaCc7XG4gIH1cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAnc2VhcmNoJztcbiAgfVxuXG4gIGdldFN0YXRlKCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgICByZXR1cm4geyBxdWVyeTogdGhpcy5xdWVyeSwgbWF0Y2hDYXNlOiB0aGlzLm1hdGNoQ2FzZSB9O1xuICB9XG5cbiAgYXN5bmMgc2V0U3RhdGUoc3RhdGU6IGFueSwgcmVzdWx0OiBWaWV3U3RhdGVSZXN1bHQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodHlwZW9mIHN0YXRlPy5tYXRjaENhc2UgPT09ICdib29sZWFuJykgdGhpcy5tYXRjaENhc2UgPSBzdGF0ZS5tYXRjaENhc2U7XG4gICAgaWYgKHR5cGVvZiBzdGF0ZT8ucXVlcnkgPT09ICdzdHJpbmcnKSB0aGlzLnF1ZXJ5ID0gc3RhdGUucXVlcnk7XG4gICAgaWYgKHRoaXMuYm94KSB0aGlzLnNob3dRdWVyeSgpO1xuICAgIGF3YWl0IHN1cGVyLnNldFN0YXRlKHN0YXRlLCByZXN1bHQpO1xuICB9XG5cbiAgZ2V0RXBoZW1lcmFsU3RhdGUoKTogUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICAgIHJldHVybiB7IC4uLihzdXBlci5nZXRFcGhlbWVyYWxTdGF0ZSgpIGFzIG9iamVjdCksIHNjcm9sbDogdGhpcy5ib2R5RWw/LnNjcm9sbFRvcCA/PyAwIH07XG4gIH1cblxuICBzZXRFcGhlbWVyYWxTdGF0ZShzdGF0ZTogYW55KTogdm9pZCB7XG4gICAgc3VwZXIuc2V0RXBoZW1lcmFsU3RhdGUoc3RhdGUpO1xuICAgIGlmICh0eXBlb2Ygc3RhdGU/LnNjcm9sbCAhPT0gJ251bWJlcicpIHJldHVybjtcbiAgICB0aGlzLnNjcm9sbCA9IHN0YXRlLnNjcm9sbDtcbiAgICBpZiAoIXRoaXMucnVuKSB0aGlzLnJlc3RvcmVTY3JvbGwoKTtcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIHRoaXMuY29udGVudEVsLmFkZENsYXNzKCdzZWFyY2gtdmlldycpO1xuICAgIHRoaXMudG9wRWwgPSB0aGlzLmNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6ICdzZWFyY2gtdmlldy10b3AnIH0pO1xuICAgIHRoaXMuYm9keUVsID0gdGhpcy5jb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnc2VhcmNoLXZpZXctYm9keScgfSk7XG4gICAgdGhpcy5kcmF3VG9wKCk7XG4gICAgLy8gT3BlbmVkIGJ5IGl0cyB0YWIgd2l0aCBub3RoaW5nIHR5cGVkIHlldDogdGhlIGN1cnNvciBnb2VzIGluIHRoZSBib3guXG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLndvcmtzcGFjZS5vbignYWN0aXZlLWxlYWYtY2hhbmdlJywgKGxlYWYpID0+IHtcbiAgICAgIGlmIChsZWFmID09PSB0aGlzLmxlYWYgJiYgIXRoaXMucXVlcnkgJiYgdGhpcy5hcHAud29ya3NwYWNlLmxheW91dFJlYWR5KSB0aGlzLmZvY3VzQm94KCk7XG4gICAgfSkpO1xuICAgIGlmICh0aGlzLnF1ZXJ5KSB0aGlzLnNlYXJjaCgpO1xuICB9XG5cbiAgYXN5bmMgb25DbG9zZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnJ1bj8uYWJvcnQoKTtcbiAgfVxuXG4gIC8qKiBGaWxscyB0aGUgYm94IGFuZCBzZWFyY2hlcy4gSGVsZW5pdGUncyBhZGRyZXNzIGJhciBjYWxscyB0aGlzIGZvciBcIlNlYXJjaCBub3RlcyBmb3IgXHUyMDI2XCIuICovXG4gIHNldFF1ZXJ5KHF1ZXJ5OiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLnF1ZXJ5ID0gcXVlcnk7XG4gICAgdGhpcy5zaG93UXVlcnkoKTtcbiAgICB0aGlzLmZvY3VzQm94KCk7XG4gIH1cblxuICBmb2N1c0JveCgpOiB2b2lkIHtcbiAgICB0aGlzLmJveD8uZm9jdXMoKTtcbiAgICB0aGlzLmJveD8uc2VsZWN0KCk7XG4gIH1cblxuICAvKiogU2VhcmNoZXMgYWdhaW4gd2l0aCB0aGUgc2FtZSB3b3Jkcy4gKi9cbiAgcmVmcmVzaCgpOiB2b2lkIHtcbiAgICB0aGlzLmRyYXdJY29ucygpO1xuICAgIHRoaXMuc2VhcmNoKCk7XG4gIH1cblxuICAvKiogRHJhd3MgdGhlIGJveCBhZ2FpbiByYXRoZXIgdGhhbiBzZXR0aW5nIGl0cyB2YWx1ZSwgc28gaXRzIGNsZWFyIGJ1dHRvbiBtYXRjaGVzLiAqL1xuICBwcml2YXRlIHNob3dRdWVyeSgpOiB2b2lkIHtcbiAgICB0aGlzLmRyYXdUb3AoKTtcbiAgICB0aGlzLnNlYXJjaCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3VG9wKCk6IHZvaWQge1xuICAgIHRoaXMudG9wRWwuZW1wdHkoKTtcbiAgICB0aGlzLmJveCA9IHVpLnNlYXJjaElucHV0KHRoaXMudG9wRWwsIHtcbiAgICAgIHBsYWNlaG9sZGVyOiAnU2VhcmNoIG5vdGVzJyxcbiAgICAgIHZhbHVlOiB0aGlzLnF1ZXJ5LFxuICAgICAgb25TZWFyY2g6IChxKSA9PiB7XG4gICAgICAgIHRoaXMucXVlcnkgPSBxO1xuICAgICAgICB0aGlzLmFwcC53b3Jrc3BhY2UucmVxdWVzdFNhdmVMYXlvdXQoKTtcbiAgICAgICAgdGhpcy5zZWFyY2goKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgLy8gVGhlIGJveCB3YWl0cyBhIG1vbWVudCBiZWZvcmUgaXQgc2VhcmNoZXM7IHRoZSBzZWFyY2ggaW4gcHJvZ3Jlc3Mgc3RvcHMgYXQgdGhlIGZpcnN0IGtleS5cbiAgICB0aGlzLmJveC5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHRoaXMucnVuPy5hYm9ydCgpKTtcbiAgICB0aGlzLmljb25zRWwgPSB0aGlzLnRvcEVsLmNyZWF0ZURpdih7IGNsczogJ3NlYXJjaC12aWV3LWljb25zJyB9KTtcbiAgICB0aGlzLmRyYXdJY29ucygpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3SWNvbnMoKTogdm9pZCB7XG4gICAgdGhpcy5pY29uc0VsLmVtcHR5KCk7XG4gICAgdWkuYnV0dG9uKHRoaXMuaWNvbnNFbCwge1xuICAgICAgdmFyaWFudDogJ2ljb24nLCBpY29uOiAnY2FzZS1zZW5zaXRpdmUnLCBsYWJlbDogJ01hdGNoIGNhc2UnLCBwcmVzc2VkOiB0aGlzLm1hdGNoQ2FzZSxcbiAgICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgICAgdGhpcy5tYXRjaENhc2UgPSAhdGhpcy5tYXRjaENhc2U7XG4gICAgICAgIHRoaXMuYXBwLndvcmtzcGFjZS5yZXF1ZXN0U2F2ZUxheW91dCgpO1xuICAgICAgICB0aGlzLnJlZnJlc2goKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgdWkuYnV0dG9uKHRoaXMuaWNvbnNFbCwge1xuICAgICAgdmFyaWFudDogJ2ljb24nLCBpY29uOiAnbWVzc2FnZXMtc3F1YXJlJywgbGFiZWw6ICdJbmNsdWRlIGFnZW50IHNlc3Npb25zJywgcHJlc3NlZDogdGhpcy5ob3N0LnNlc3Npb25zLFxuICAgICAgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLmhvc3Quc2V0U2Vzc2lvbnMoIXRoaXMuaG9zdC5zZXNzaW9ucyksXG4gICAgfSk7XG4gICAgY29uc3QgZm9sZGVkID0gdGhpcy5hbGxDb2xsYXBzZWQoKTtcbiAgICB1aS5idXR0b24odGhpcy5pY29uc0VsLCB7XG4gICAgICB2YXJpYW50OiAnaWNvbicsIGljb246IGZvbGRlZCA/ICdjaGV2cm9ucy11cC1kb3duJyA6ICdjaGV2cm9ucy1kb3duLXVwJywgbGFiZWw6IGZvbGRlZCA/ICdFeHBhbmQgYWxsJyA6ICdDb2xsYXBzZSBhbGwnLCBkaXNhYmxlZDogIXRoaXMuaGl0cy5sZW5ndGgsXG4gICAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICAgIHRoaXMuY29sbGFwc2VkID0gbmV3IFNldChmb2xkZWQgPyBbXSA6IHRoaXMuaGl0cy5tYXAoKGgpID0+IGgubm90ZS5wYXRoKSk7XG4gICAgICAgIHRoaXMuZHJhd0ljb25zKCk7XG4gICAgICAgIHRoaXMuZHJhd1Jlc3VsdHMoKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGFsbENvbGxhcHNlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5oaXRzLmxlbmd0aCA+IDAgJiYgdGhpcy5oaXRzLmV2ZXJ5KChoKSA9PiB0aGlzLmNvbGxhcHNlZC5oYXMoaC5ub3RlLnBhdGgpKTtcbiAgfVxuXG4gIHByaXZhdGUgc2VhcmNoKCk6IHZvaWQge1xuICAgIHRoaXMucnVuPy5hYm9ydCgpO1xuICAgIGNvbnN0IHF1ZXJ5ID0gcGFyc2VRdWVyeSh0aGlzLnF1ZXJ5LCB0aGlzLm1hdGNoQ2FzZSk7XG4gICAgaWYgKCFxdWVyeS50ZXJtcy5sZW5ndGgpIHtcbiAgICAgIHRoaXMucnVuID0gbnVsbDtcbiAgICAgIHRoaXMucmVzZXQoKTtcbiAgICAgIHRoaXMuZHJhd0ljb25zKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHJ1biA9ICh0aGlzLnJ1biA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKSk7XG4gICAgY29uc3QgYWxsID0gdGhpcy5hcHAudmF1bHQuZ2V0TWFya2Rvd25GaWxlcygpO1xuICAgIGxldCBmcmVzaCA9IGZhbHNlO1xuICAgIC8qKiBUYWtlcyB0aGUgbGFzdCBzZWFyY2gncyByZXN1bHRzIGF3YXksIG9uY2UuICovXG4gICAgY29uc3Qgc3RhcnQgPSAoKSA9PiB7XG4gICAgICBpZiAoZnJlc2gpIHJldHVybjtcbiAgICAgIGZyZXNoID0gdHJ1ZTtcbiAgICAgIHRoaXMucmVzZXQoKTtcbiAgICB9O1xuICAgIGNvbnN0IHdhaXQgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAocnVuLnNpZ25hbC5hYm9ydGVkIHx8IGZyZXNoKSByZXR1cm47XG4gICAgICBzdGFydCgpO1xuICAgICAgdWkubG9hZGluZ1N0YXRlKHRoaXMuYm9keUVsLCAnU2VhcmNoaW5nXHUyMDI2JywgeyBkZWxheU1zOiAwIH0pO1xuICAgIH0sIEhPTEQpO1xuICAgIHZvaWQgcnVuU2VhcmNoKHtcbiAgICAgIG5vdGVzOiBwaWNrTm90ZXMoYWxsLCB0aGlzLmhvc3Quc2Vzc2lvbnMpLFxuICAgICAgcXVlcnksXG4gICAgICByZWFkOiAoZmlsZSkgPT4gdGhpcy5hcHAudmF1bHQuY2FjaGVkUmVhZChmaWxlKSxcbiAgICAgIHNpZ25hbDogcnVuLnNpZ25hbCxcbiAgICAgIG9uSGl0czogKGhpdHMpID0+IHtcbiAgICAgICAgc3RhcnQoKTtcbiAgICAgICAgdGhpcy5oaXRzLnB1c2goLi4uaGl0cyk7XG4gICAgICAgIHRoaXMuYWRkR3JvdXBzKGhpdHMpO1xuICAgICAgfSxcbiAgICB9KS50aGVuKChvdXRjb21lKSA9PiB7XG4gICAgICBpZiAoIW91dGNvbWUpIHJldHVybjtcbiAgICAgIHN0YXJ0KCk7XG4gICAgICB0aGlzLnJ1biA9IG51bGw7XG4gICAgICB0aGlzLmxpbWl0ZWQgPSBvdXRjb21lLmxpbWl0ZWQ7XG4gICAgICBpZiAodGhpcy5oaXRzLmxlbmd0aCkgdGhpcy5kcmF3U3VtbWFyeSgpO1xuICAgICAgZWxzZSB7XG4gICAgICAgIHRoaXMuYm9keUVsLmVtcHR5KCk7XG4gICAgICAgIHVpLmVtcHR5U3RhdGUodGhpcy5ib2R5RWwsIG5vdGhpbmdGb3VuZChxdWVyeSwgIXRoaXMuaG9zdC5zZXNzaW9ucyAmJiBhbGwuc29tZShpc1Nlc3Npb24pKSk7XG4gICAgICB9XG4gICAgICB0aGlzLmRyYXdJY29ucygpO1xuICAgICAgdGhpcy5yZXN0b3JlU2Nyb2xsKCk7XG4gICAgfSkuZmluYWxseSgoKSA9PiB3aW5kb3cuY2xlYXJUaW1lb3V0KHdhaXQpKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVzdG9yZVNjcm9sbCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JvbGwpIHRoaXMuYm9keUVsLnNjcm9sbFRvcCA9IHRoaXMuc2Nyb2xsO1xuICAgIHRoaXMuc2Nyb2xsID0gMDtcbiAgfVxuXG4gIHByaXZhdGUgcmVzZXQoKTogdm9pZCB7XG4gICAgdGhpcy5oaXRzID0gW107XG4gICAgdGhpcy5saW1pdGVkID0gZmFsc2U7XG4gICAgdGhpcy5ncm91cHNFbCA9IG51bGw7XG4gICAgdGhpcy5ib2R5RWwuZW1wdHkoKTtcbiAgICB0aGlzLmJvZHlFbC5zY3JvbGxUb3AgPSAwO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UmVzdWx0cygpOiB2b2lkIHtcbiAgICBjb25zdCB0b3AgPSB0aGlzLmJvZHlFbC5zY3JvbGxUb3A7XG4gICAgdGhpcy5ncm91cHNFbCA9IG51bGw7XG4gICAgdGhpcy5ib2R5RWwuZW1wdHkoKTtcbiAgICB0aGlzLmFkZEdyb3Vwcyh0aGlzLmhpdHMpO1xuICAgIHRoaXMuYm9keUVsLnNjcm9sbFRvcCA9IHRvcDtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1N1bW1hcnkoKTogdm9pZCB7XG4gICAgdGhpcy5ib2R5RWwucXVlcnlTZWxlY3RvcignLnNlYXJjaC12aWV3LXN1bW1hcnknKT8uc2V0VGV4dChzdW1tYXJ5KHRoaXMuaGl0cywgdGhpcy5saW1pdGVkKSk7XG4gIH1cblxuICBwcml2YXRlIGFkZEdyb3VwcyhoaXRzOiBOb3RlSGl0PFRGaWxlPltdKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmdyb3Vwc0VsKSB7XG4gICAgICB0aGlzLmJvZHlFbC5lbXB0eSgpO1xuICAgICAgdGhpcy5ib2R5RWwuY3JlYXRlRGl2KHsgY2xzOiAnc2VhcmNoLXZpZXctc3VtbWFyeScsIGF0dHI6IHsgcm9sZTogJ3N0YXR1cycgfSB9KTtcbiAgICAgIHRoaXMuZ3JvdXBzRWwgPSB0aGlzLmJvZHlFbC5jcmVhdGVEaXYoKTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBoaXQgb2YgaGl0cykgdGhpcy5kcmF3R3JvdXAodGhpcy5ncm91cHNFbCwgaGl0KTtcbiAgICB0aGlzLmRyYXdTdW1tYXJ5KCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdHcm91cChwYXJlbnQ6IEhUTUxFbGVtZW50LCB7IG5vdGUsIGxpbmVzIH06IE5vdGVIaXQ8VEZpbGU+KTogdm9pZCB7XG4gICAgY29uc3QgeyBwYXRoIH0gPSBub3RlO1xuICAgIGNvbnN0IGRyYXdMaW5lcyA9IChib2R5OiBIVE1MRWxlbWVudCkgPT4ge1xuICAgICAgaWYgKCFib2R5LmNoaWxkRWxlbWVudENvdW50KSB0aGlzLmRyYXdMaW5lcyhib2R5LCBub3RlLCBsaW5lcywgTElORVMpO1xuICAgIH07XG4gICAgY29uc3QgeyBlbCwgYm9keSB9ID0gdWkubGlzdEdyb3VwKHBhcmVudCwge1xuICAgICAgdGl0bGU6IG5vdGUuYmFzZW5hbWUsXG4gICAgICBjb3VudDogbGluZXMubGVuZ3RoLFxuICAgICAgY29sbGFwc2VkOiB0aGlzLmNvbGxhcHNlZC5oYXMocGF0aCksXG4gICAgICBvblRvZ2dsZTogKGNvbGxhcHNlZCkgPT4ge1xuICAgICAgICBpZiAoY29sbGFwc2VkKSB0aGlzLmNvbGxhcHNlZC5hZGQocGF0aCk7XG4gICAgICAgIGVsc2UgdGhpcy5jb2xsYXBzZWQuZGVsZXRlKHBhdGgpO1xuICAgICAgICBkcmF3TGluZXMoYm9keSk7XG4gICAgICAgIHRoaXMuZHJhd0ljb25zKCk7XG4gICAgICB9LFxuICAgIH0pO1xuICAgIHNldFRvb2x0aXAoZWwucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5oZWwtbGlzdC1ncm91cC1oZWFkZXInKSEsIHBhdGgpO1xuICAgIGlmICghdGhpcy5jb2xsYXBzZWQuaGFzKHBhdGgpKSBkcmF3TGluZXMoYm9keSk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdMaW5lcyhib2R5OiBIVE1MRWxlbWVudCwgbm90ZTogVEZpbGUsIGxpbmVzOiBMaW5lSGl0W10sIG1heDogbnVtYmVyKTogdm9pZCB7XG4gICAgYm9keS5lbXB0eSgpO1xuICAgIGZvciAoY29uc3QgaGl0IG9mIGxpbmVzLnNsaWNlKDAsIG1heCkpIHtcbiAgICAgIGNvbnN0IHJvdyA9IGJvZHkuY3JlYXRlRGl2KHsgY2xzOiAnc2VhcmNoLXZpZXctaGl0JywgYXR0cjogeyByb2xlOiAnYnV0dG9uJywgdGFiaW5kZXg6ICcwJyB9IH0pO1xuICAgICAgZm9yIChjb25zdCBwYXJ0IG9mIGhpdC5wYXJ0cykge1xuICAgICAgICBpZiAocGFydC5oaXQpIHJvdy5jcmVhdGVFbCgnbWFyaycsIHsgdGV4dDogcGFydC50ZXh0IH0pO1xuICAgICAgICBlbHNlIHJvdy5hcHBlbmRUZXh0KHBhcnQudGV4dCk7XG4gICAgICB9XG4gICAgICBjb25zdCBvcGVuID0gKGV2dDogTW91c2VFdmVudCB8IEtleWJvYXJkRXZlbnQpID0+IHZvaWQgdGhpcy5vcGVuTm90ZShub3RlLCBoaXQubGluZSwgZXZ0KTtcbiAgICAgIHJvdy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIG9wZW4pO1xuICAgICAgcm93LmFkZEV2ZW50TGlzdGVuZXIoJ2F1eGNsaWNrJywgKGV2dCkgPT4gdm9pZCAoZXZ0LmJ1dHRvbiA9PT0gMSAmJiBvcGVuKGV2dCkpKTtcbiAgICAgIHJvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGV2dCkgPT4ge1xuICAgICAgICBpZiAoZXZ0LmtleSAhPT0gJ0VudGVyJyAmJiBldnQua2V5ICE9PSAnICcpIHJldHVybjtcbiAgICAgICAgZXZ0LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIG9wZW4oZXZ0KTtcbiAgICAgIH0pO1xuICAgIH1cbiAgICBpZiAobGluZXMubGVuZ3RoIDw9IG1heCkgcmV0dXJuO1xuICAgIGNvbnN0IG1vcmUgPSBib2R5LmNyZWF0ZURpdih7IGNsczogJ3NlYXJjaC12aWV3LW1vcmUnIH0pO1xuICAgIHVpLmJ1dHRvbihtb3JlLCB7IHZhcmlhbnQ6ICdsaW5rJywgdGV4dDogYFNob3cgJHtsaW5lcy5sZW5ndGggLSBtYXh9IG1vcmVgLCBvbkNsaWNrOiAoKSA9PiB0aGlzLmRyYXdMaW5lcyhib2R5LCBub3RlLCBsaW5lcywgSW5maW5pdHkpIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBvcGVuTm90ZShub3RlOiBURmlsZSwgbGluZTogbnVtYmVyLCBldnQ6IE1vdXNlRXZlbnQgfCBLZXlib2FyZEV2ZW50KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCF0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgobm90ZS5wYXRoKSkge1xuICAgICAgdWkubm90aWNlKGAke25vdGUucGF0aH0gaXMgbm8gbG9uZ2VyIGluIHRoZSB2YXVsdC5gLCB7IGtpbmQ6ICdlcnJvcicgfSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGF3YWl0IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWFmKEtleW1hcC5pc01vZEV2ZW50KGV2dCkpLm9wZW5GaWxlKG5vdGUsIHsgYWN0aXZlOiB0cnVlLCBlU3RhdGU6IHsgbGluZSB9IH0pO1xuICB9XG59XG4iLCAiLy8gVGhlIG1hdGNoZXI6IHdoYXQgdGhlIHNlYXJjaCBib3ggbWVhbnMsIGFuZCB3aGVyZSBhIG5vdGUgbWF0Y2hlcyBpdC4gUHVyZSwgc28gaXQgaXMgdGVzdGVkIHdpdGhvdXQgdGhlIGFwcC5cblxuZXhwb3J0IGludGVyZmFjZSBRdWVyeSB7XG4gIC8qKiBUaGUgd29yZHMgYW5kIFwicXVvdGVkIHBocmFzZXNcIiwgYXMgdHlwZWQgYW5kIHdpdGhvdXQgcmVwZWF0cy4gKi9cbiAgdGVybXM6IHN0cmluZ1tdO1xuICBtYXRjaENhc2U6IGJvb2xlYW47XG59XG5cbi8qKiBBIHBpZWNlIG9mIGEgc2hvd24gbGluZTsgYGhpdGAgbWFya3MgdGhlIHBhcnQgdGhhdCBtYXRjaGVkLiAqL1xuZXhwb3J0IGludGVyZmFjZSBQYXJ0IHtcbiAgdGV4dDogc3RyaW5nO1xuICBoaXQ6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTGluZUhpdCB7XG4gIC8qKiBUaGUgbGluZSBpbiB0aGUgbm90ZSwgZnJvbSAwLiAqL1xuICBsaW5lOiBudW1iZXI7XG4gIHBhcnRzOiBQYXJ0W107XG59XG5cbi8qKiBMb25nZXN0IHRleHQgc2hvd24gZm9yIG9uZSBsaW5lLiBBIHNlc3Npb24gbm90ZSBjYW4gaG9sZCBhIHdob2xlIHJlcGx5IG9uIG9uZSBsaW5lLiAqL1xuZXhwb3J0IGNvbnN0IE1BWF9TSE9XTiA9IDI0MDtcbi8qKiBIb3cgbXVjaCBvZiBhIGN1dCBsaW5lIGlzIGtlcHQgYmVmb3JlIGl0cyBmaXJzdCBtYXRjaC4gKi9cbmNvbnN0IExFQUQgPSA2MDtcblxuLyoqIFdvcmRzIG1hdGNoIGluIGFueSBvcmRlcjsgXCJxdW90ZXNcIiBrZWVwIGEgcGhyYXNlIHRvZ2V0aGVyLiBBIHF1b3RlIHN0aWxsIGJlaW5nIHR5cGVkIHJ1bnMgdG8gdGhlIGVuZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZVF1ZXJ5KHRleHQ6IHN0cmluZywgbWF0Y2hDYXNlID0gZmFsc2UpOiBRdWVyeSB7XG4gIGNvbnN0IHRlcm1zID0gbmV3IE1hcDxzdHJpbmcsIHN0cmluZz4oKTtcbiAgZm9yIChjb25zdCBtIG9mIHRleHQubWF0Y2hBbGwoL1wiKFteXCJdKikoPzpcInwkKXwoW15cXHNcIl0rKS9nKSkge1xuICAgIGNvbnN0IHRlcm0gPSAobVsxXSA/PyBtWzJdKS50cmltKCkucmVwbGFjZSgvXFxzKy9nLCAnICcpO1xuICAgIGlmICh0ZXJtKSB0ZXJtcy5zZXQobWF0Y2hDYXNlID8gdGVybSA6IHRlcm0udG9Mb3dlckNhc2UoKSwgdGVybSk7XG4gIH1cbiAgcmV0dXJuIHsgdGVybXM6IFsuLi50ZXJtcy52YWx1ZXMoKV0sIG1hdGNoQ2FzZSB9O1xufVxuXG5jb25zdCBzb3VyY2UgPSAodGVybTogc3RyaW5nKSA9PiB0ZXJtLnJlcGxhY2UoL1suKis/XiR7fSgpfFtcXF1cXFxcXFwvXS9nLCAnXFxcXCQmJykucmVwbGFjZSgvIC9nLCAnW15cXFxcU1xcXFxyXFxcXG5dKycpO1xuXG4vKiogQ29tcGlsZXMgYSBxdWVyeSBvbmNlIGZvciBtYW55IG5vdGVzLiBUaGUgcmVzdWx0IGdpdmVzIHRoZSBsaW5lcyB0byBzaG93LCBvciBub25lIHdoZW4gYSB0ZXJtIGlzIG1pc3NpbmcgZnJvbSB0aGUgbm90ZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBtYXRjaGVyKHF1ZXJ5OiBRdWVyeSk6ICh0ZXh0OiBzdHJpbmcpID0+IExpbmVIaXRbXSB7XG4gIGlmICghcXVlcnkudGVybXMubGVuZ3RoKSByZXR1cm4gKCkgPT4gW107XG4gIC8vIEEgcmVndWxhciBleHByZXNzaW9uIGlnbm9yZXMgY2FzZSB3aXRob3V0IGNoYW5naW5nIHRoZSB0ZXh0J3MgbGVuZ3RoLCB3aGljaCBsb3dlci1jYXNpbmcgY2FuIChcIlx1MDEzMFwiKS5cbiAgY29uc3QgZmxhZ3MgPSBxdWVyeS5tYXRjaENhc2UgPyAndScgOiAnaXUnO1xuICBjb25zdCBlYWNoID0gcXVlcnkudGVybXMubWFwKCh0KSA9PiBuZXcgUmVnRXhwKHNvdXJjZSh0KSwgZmxhZ3MpKTtcbiAgLy8gVGhlIGxvbmdlc3QgZmlyc3QsIHNvIFwib2ZmbGluZVwiIGlzIG1hcmtlZCB3aG9sZSB3aGVuIFwib2ZmXCIgaXMgc2VhcmNoZWQgdG9vLlxuICBjb25zdCBhbnkgPSBuZXcgUmVnRXhwKFsuLi5xdWVyeS50ZXJtc10uc29ydCgoYSwgYikgPT4gYi5sZW5ndGggLSBhLmxlbmd0aCkubWFwKHNvdXJjZSkuam9pbignfCcpLCBgZyR7ZmxhZ3N9YCk7XG4gIHJldHVybiAodGV4dCkgPT4ge1xuICAgIGlmICghZWFjaC5ldmVyeSgocmUpID0+IHJlLnRlc3QodGV4dCkpKSByZXR1cm4gW107XG4gICAgY29uc3QgaGl0czogTGluZUhpdFtdID0gW107XG4gICAgdGV4dC5zcGxpdCgvXFxyP1xcbi8pLmZvckVhY2goKGxpbmUsIGkpID0+IHtcbiAgICAgIGNvbnN0IHJhbmdlcyA9IFsuLi5saW5lLm1hdGNoQWxsKGFueSldLm1hcCgobSk6IFtudW1iZXIsIG51bWJlcl0gPT4gW20uaW5kZXgsIG0uaW5kZXggKyBtWzBdLmxlbmd0aF0pO1xuICAgICAgaWYgKHJhbmdlcy5sZW5ndGgpIGhpdHMucHVzaCh7IGxpbmU6IGksIHBhcnRzOiBzaG9ydGVuKGxpbmUsIHJhbmdlcykgfSk7XG4gICAgfSk7XG4gICAgcmV0dXJuIGhpdHM7XG4gIH07XG59XG5cbi8qKiBTcGxpdHMgYSBsaW5lIGF0IGl0cyBtYXRjaGVzLCBjdXQgdG8gYE1BWF9TSE9XTmAgY2hhcmFjdGVycyBhcm91bmQgdGhlIGZpcnN0IG9uZS4gKi9cbmZ1bmN0aW9uIHNob3J0ZW4obGluZTogc3RyaW5nLCByYW5nZXM6IFtudW1iZXIsIG51bWJlcl1bXSk6IFBhcnRbXSB7XG4gIGxldCBmcm9tID0gbGluZS5sZW5ndGggLSBsaW5lLnRyaW1TdGFydCgpLmxlbmd0aDtcbiAgbGV0IHRvID0gbGluZS50cmltRW5kKCkubGVuZ3RoO1xuICBpZiAodG8gLSBmcm9tID4gTUFYX1NIT1dOKSB7XG4gICAgZnJvbSA9IHdvcmRTdGFydChsaW5lLCBNYXRoLm1heChmcm9tLCByYW5nZXNbMF1bMF0gLSBMRUFEKSwgcmFuZ2VzWzBdWzBdKTtcbiAgICB0byA9IE1hdGgubWluKHRvLCBNYXRoLm1heChmcm9tICsgTUFYX1NIT1dOLCByYW5nZXNbMF1bMV0pKTtcbiAgfVxuICBjb25zdCBwYXJ0czogUGFydFtdID0gW107XG4gIGNvbnN0IGFkZCA9ICh0ZXh0OiBzdHJpbmcsIGhpdDogYm9vbGVhbikgPT4gdm9pZCAodGV4dCAmJiBwYXJ0cy5wdXNoKHsgdGV4dCwgaGl0IH0pKTtcbiAgbGV0IGF0ID0gZnJvbTtcbiAgaWYgKGxpbmUuc2xpY2UoMCwgZnJvbSkudHJpbSgpKSBhZGQoJ1x1MjAyNicsIGZhbHNlKTtcbiAgZm9yIChjb25zdCBbYSwgYl0gb2YgcmFuZ2VzKSB7XG4gICAgaWYgKGEgPj0gdG8pIGJyZWFrO1xuICAgIGFkZChsaW5lLnNsaWNlKGF0LCBhKSwgZmFsc2UpO1xuICAgIGFkZChsaW5lLnNsaWNlKGEsIE1hdGgubWluKGIsIHRvKSksIHRydWUpO1xuICAgIGF0ID0gTWF0aC5taW4oYiwgdG8pO1xuICB9XG4gIGFkZChsaW5lLnNsaWNlKGF0LCB0byksIGZhbHNlKTtcbiAgaWYgKGxpbmUuc2xpY2UodG8pLnRyaW0oKSkgYWRkKCdcdTIwMjYnLCBmYWxzZSk7XG4gIHJldHVybiBwYXJ0cztcbn1cblxuLyoqIFRoZSBzdGFydCBvZiB0aGUgZmlyc3Qgd2hvbGUgd29yZCBhdCBvciBhZnRlciBgZnJvbWAsIG9yIGBmcm9tYCB3aGVuIHRoZXJlIGlzIG5vbmUgYmVmb3JlIHRoZSBtYXRjaC4gKi9cbmZ1bmN0aW9uIHdvcmRTdGFydChsaW5lOiBzdHJpbmcsIGZyb206IG51bWJlciwgbWF0Y2g6IG51bWJlcik6IG51bWJlciB7XG4gIGlmIChmcm9tID09PSAwIHx8IC9cXHMvLnRlc3QobGluZVtmcm9tIC0gMV0pKSByZXR1cm4gZnJvbTtcbiAgY29uc3Qgc3BhY2UgPSBsaW5lLnNsaWNlKGZyb20sIG1hdGNoKS5zZWFyY2goL1xccy8pO1xuICByZXR1cm4gc3BhY2UgPCAwID8gZnJvbSA6IGZyb20gKyBzcGFjZSArIDE7XG59XG4iLCAiLy8gT25lIHNlYXJjaCBvdmVyIHRoZSBub3Rlczogd2hpY2ggbm90ZXMsIGluIHdoYXQgb3JkZXIsIGFuZCBhIHJ1biB0aGF0IHN0b3BzIGFzIHNvb24gYXMgaXQgaXMgY2FuY2VsbGVkLiBQdXJlLlxuaW1wb3J0IHsgbWF0Y2hlciwgdHlwZSBMaW5lSGl0LCB0eXBlIFF1ZXJ5IH0gZnJvbSAnLi9xdWVyeSc7XG5cbi8qKiBXaGVyZSBIZWxlbml0ZSBrZWVwcyBhZ2VudCBzZXNzaW9ucy4gKi9cbmV4cG9ydCBjb25zdCBTRVNTSU9OUyA9ICdDaGF0cy8nO1xuLyoqIEEgc2VhcmNoIHN0b3BzIGhlcmU6IHBhc3QgaXQsIGFub3RoZXIgd29yZCBoZWxwcyBtb3JlIHRoYW4gbW9yZSBub3Rlcy4gKi9cbmV4cG9ydCBjb25zdCBNQVhfTk9URVMgPSAyMDA7XG4vKiogTm90ZXMgcmVhZCB0b2dldGhlci4gKi9cbmNvbnN0IEJBVENIID0gMTY7XG4vKiogTG9uZ2VzdCBzdHJldGNoIG9mIHdvcmsgYmVmb3JlIHRoZSB3aW5kb3cgZ2V0cyBhIHR1cm4sIGluIG1zLiAqL1xuY29uc3QgU0xJQ0UgPSAxMjtcblxuZXhwb3J0IGludGVyZmFjZSBOb3RlIHtcbiAgcGF0aDogc3RyaW5nO1xuICBzdGF0OiB7IG10aW1lOiBudW1iZXIgfTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBOb3RlSGl0PE4gZXh0ZW5kcyBOb3RlID0gTm90ZT4ge1xuICBub3RlOiBOO1xuICBsaW5lczogTGluZUhpdFtdO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIE91dGNvbWUge1xuICAvKiogSXQgc3RvcHBlZCBhdCB0aGUgbGltaXQsIHNvIG1vcmUgbm90ZXMgbWF5IG1hdGNoLiAqL1xuICBsaW1pdGVkOiBib29sZWFuO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFJ1bk9wdGlvbnM8TiBleHRlbmRzIE5vdGU+IHtcbiAgbm90ZXM6IE5bXTtcbiAgcXVlcnk6IFF1ZXJ5O1xuICByZWFkOiAobm90ZTogTikgPT4gUHJvbWlzZTxzdHJpbmc+O1xuICAvKiogQ2FsbGVkIHdpdGggZWFjaCBncm91cCBvZiBtYXRjaGluZyBub3RlcywgaW4gb3JkZXIuICovXG4gIG9uSGl0czogKGhpdHM6IE5vdGVIaXQ8Tj5bXSkgPT4gdm9pZDtcbiAgc2lnbmFsOiBBYm9ydFNpZ25hbDtcbiAgbGltaXQ/OiBudW1iZXI7XG59XG5cbmV4cG9ydCBjb25zdCBpc1Nlc3Npb24gPSAobm90ZTogeyBwYXRoOiBzdHJpbmcgfSk6IGJvb2xlYW4gPT4gbm90ZS5wYXRoLnN0YXJ0c1dpdGgoU0VTU0lPTlMpO1xuXG4vKiogVGhlIG5vdGVzIHRvIHNlYXJjaCwgdGhlIGxhc3QgY2hhbmdlZCBmaXJzdC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwaWNrTm90ZXM8TiBleHRlbmRzIE5vdGU+KG5vdGVzOiBOW10sIHNlc3Npb25zOiBib29sZWFuKTogTltdIHtcbiAgcmV0dXJuIG5vdGVzLmZpbHRlcigobikgPT4gc2Vzc2lvbnMgfHwgIWlzU2Vzc2lvbihuKSkuc29ydCgoYSwgYikgPT4gYi5zdGF0Lm10aW1lIC0gYS5zdGF0Lm10aW1lKTtcbn1cblxuY29uc3QgYnJlYXRoZSA9ICgpID0+IG5ldyBQcm9taXNlPHZvaWQ+KChkb25lKSA9PiBzZXRUaW1lb3V0KGRvbmUsIDApKTtcblxuLyoqIFNlYXJjaGVzIHRoZSBub3RlcyBpbiBvcmRlci4gUmVzb2x2ZXMgbnVsbCB3aGVuIGl0IHdhcyBjYW5jZWxsZWQ7IG5vdGhpbmcgaXMgcmVwb3J0ZWQgYWZ0ZXIgdGhhdC4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBydW5TZWFyY2g8TiBleHRlbmRzIE5vdGU+KG86IFJ1bk9wdGlvbnM8Tj4pOiBQcm9taXNlPE91dGNvbWUgfCBudWxsPiB7XG4gIGNvbnN0IGxpbWl0ID0gby5saW1pdCA/PyBNQVhfTk9URVM7XG4gIGNvbnN0IG1hdGNoID0gbWF0Y2hlcihvLnF1ZXJ5KTtcbiAgbGV0IGZvdW5kID0gMDtcbiAgbGV0IHNpbmNlID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgby5ub3Rlcy5sZW5ndGg7IGkgKz0gQkFUQ0gpIHtcbiAgICBjb25zdCBiYXRjaCA9IG8ubm90ZXMuc2xpY2UoaSwgaSArIEJBVENIKTtcbiAgICAvLyBBIG5vdGUgZGVsZXRlZCBvciB1bnJlYWRhYmxlIHNpbmNlIHRoZSBsaXN0IHdhcyBtYWRlIGlzIHNraXBwZWQsIG5vdCBhbiBlcnJvci5cbiAgICBjb25zdCB0ZXh0cyA9IGF3YWl0IFByb21pc2UuYWxsKGJhdGNoLm1hcCgobikgPT4gby5yZWFkKG4pLmNhdGNoKCgpID0+ICcnKSkpO1xuICAgIGlmIChvLnNpZ25hbC5hYm9ydGVkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBoaXRzOiBOb3RlSGl0PE4+W10gPSBbXTtcbiAgICBsZXQgbGltaXRlZCA9IGZhbHNlO1xuICAgIGZvciAobGV0IGsgPSAwOyBrIDwgYmF0Y2gubGVuZ3RoOyBrKyspIHtcbiAgICAgIGlmIChwZXJmb3JtYW5jZS5ub3coKSAtIHNpbmNlID4gU0xJQ0UpIHtcbiAgICAgICAgYXdhaXQgYnJlYXRoZSgpO1xuICAgICAgICBpZiAoby5zaWduYWwuYWJvcnRlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHNpbmNlID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgICB9XG4gICAgICBjb25zdCBsaW5lcyA9IG1hdGNoKHRleHRzW2tdKTtcbiAgICAgIGlmICghbGluZXMubGVuZ3RoKSBjb250aW51ZTtcbiAgICAgIGlmIChmb3VuZCA9PT0gbGltaXQpIHtcbiAgICAgICAgbGltaXRlZCA9IHRydWU7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgICAgZm91bmQrKztcbiAgICAgIGhpdHMucHVzaCh7IG5vdGU6IGJhdGNoW2tdLCBsaW5lcyB9KTtcbiAgICB9XG4gICAgaWYgKGhpdHMubGVuZ3RoKSBvLm9uSGl0cyhoaXRzKTtcbiAgICBpZiAobGltaXRlZCkgcmV0dXJuIHsgbGltaXRlZCB9O1xuICB9XG4gIHJldHVybiB7IGxpbWl0ZWQ6IGZhbHNlIH07XG59XG5cbmNvbnN0IGNvdW50ID0gKG46IG51bWJlciwgb25lOiBzdHJpbmcsIG1hbnk6IHN0cmluZykgPT4gYCR7bi50b0xvY2FsZVN0cmluZygnZW4tVVMnKX0gJHtuID09PSAxID8gb25lIDogbWFueX1gO1xuXG4vKiogVGhlIGxpbmUgb3ZlciB0aGUgcmVzdWx0cy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzdW1tYXJ5KGhpdHM6IE5vdGVIaXRbXSwgbGltaXRlZDogYm9vbGVhbik6IHN0cmluZyB7XG4gIGNvbnN0IG1hdGNoZXMgPSBjb3VudChoaXRzLnJlZHVjZSgobiwgaCkgPT4gbiArIGgubGluZXMubGVuZ3RoLCAwKSwgJ21hdGNoJywgJ21hdGNoZXMnKTtcbiAgaWYgKGxpbWl0ZWQpIHJldHVybiBgJHttYXRjaGVzfS4gU3RvcHBlZCBhdCAke2NvdW50KGhpdHMubGVuZ3RoLCAnbm90ZScsICdub3RlcycpfTogYWRkIGEgd29yZCB0byBuYXJyb3cgaXQuYDtcbiAgcmV0dXJuIGAke21hdGNoZXN9IGluICR7Y291bnQoaGl0cy5sZW5ndGgsICdub3RlJywgJ25vdGVzJyl9YDtcbn1cblxuLyoqIFdoYXQgdG8gc2F5IHdoZW4gbm90aGluZyBtYXRjaGVkLiBgc2tpcHBlZGA6IHRoZXJlIGFyZSBhZ2VudCBzZXNzaW9ucyBhbmQgdGhleSB3ZXJlIGxlZnQgb3V0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG5vdGhpbmdGb3VuZChxdWVyeTogUXVlcnksIHNraXBwZWQ6IGJvb2xlYW4pOiBzdHJpbmcge1xuICBjb25zdCB3b3JkcyA9IHF1ZXJ5LnRlcm1zLm1hcCgodCkgPT4gYFx1MjAxQyR7dH1cdTIwMURgKS5qb2luKCcgYW5kICcpO1xuICByZXR1cm4gYE5vIG5vdGUgY29udGFpbnMgJHt3b3Jkc30uJHtza2lwcGVkID8gJyBBZ2VudCBzZXNzaW9ucyB3ZXJlIG5vdCBzZWFyY2hlZC4nIDogJyd9YDtcbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUVBLElBQUFBLG1CQUEyQzs7O0FDRDNDLHNCQUFtRztBQUNuRyxzQkFBbUI7OztBQ21CWixJQUFNLFlBQVk7QUFFekIsSUFBTSxPQUFPO0FBR04sU0FBUyxXQUFXLE1BQWMsWUFBWSxPQUFjO0FBQ2pFLFFBQU0sUUFBUSxvQkFBSSxJQUFvQjtBQUN0QyxhQUFXLEtBQUssS0FBSyxTQUFTLDRCQUE0QixHQUFHO0FBQzNELFVBQU0sUUFBUSxFQUFFLENBQUMsS0FBSyxFQUFFLENBQUMsR0FBRyxLQUFLLEVBQUUsUUFBUSxRQUFRLEdBQUc7QUFDdEQsUUFBSSxLQUFNLE9BQU0sSUFBSSxZQUFZLE9BQU8sS0FBSyxZQUFZLEdBQUcsSUFBSTtBQUFBLEVBQ2pFO0FBQ0EsU0FBTyxFQUFFLE9BQU8sQ0FBQyxHQUFHLE1BQU0sT0FBTyxDQUFDLEdBQUcsVUFBVTtBQUNqRDtBQUVBLElBQU0sU0FBUyxDQUFDLFNBQWlCLEtBQUssUUFBUSx5QkFBeUIsTUFBTSxFQUFFLFFBQVEsTUFBTSxlQUFlO0FBR3JHLFNBQVMsUUFBUSxPQUEyQztBQUNqRSxNQUFJLENBQUMsTUFBTSxNQUFNLE9BQVEsUUFBTyxNQUFNLENBQUM7QUFFdkMsUUFBTSxRQUFRLE1BQU0sWUFBWSxNQUFNO0FBQ3RDLFFBQU0sT0FBTyxNQUFNLE1BQU0sSUFBSSxDQUFDLE1BQU0sSUFBSSxPQUFPLE9BQU8sQ0FBQyxHQUFHLEtBQUssQ0FBQztBQUVoRSxRQUFNLE1BQU0sSUFBSSxPQUFPLENBQUMsR0FBRyxNQUFNLEtBQUssRUFBRSxLQUFLLENBQUMsR0FBRyxNQUFNLEVBQUUsU0FBUyxFQUFFLE1BQU0sRUFBRSxJQUFJLE1BQU0sRUFBRSxLQUFLLEdBQUcsR0FBRyxJQUFJLEtBQUssRUFBRTtBQUM5RyxTQUFPLENBQUMsU0FBUztBQUNmLFFBQUksQ0FBQyxLQUFLLE1BQU0sQ0FBQyxPQUFPLEdBQUcsS0FBSyxJQUFJLENBQUMsRUFBRyxRQUFPLENBQUM7QUFDaEQsVUFBTSxPQUFrQixDQUFDO0FBQ3pCLFNBQUssTUFBTSxPQUFPLEVBQUUsUUFBUSxDQUFDLE1BQU0sTUFBTTtBQUN2QyxZQUFNLFNBQVMsQ0FBQyxHQUFHLEtBQUssU0FBUyxHQUFHLENBQUMsRUFBRSxJQUFJLENBQUMsTUFBd0IsQ0FBQyxFQUFFLE9BQU8sRUFBRSxRQUFRLEVBQUUsQ0FBQyxFQUFFLE1BQU0sQ0FBQztBQUNwRyxVQUFJLE9BQU8sT0FBUSxNQUFLLEtBQUssRUFBRSxNQUFNLEdBQUcsT0FBTyxRQUFRLE1BQU0sTUFBTSxFQUFFLENBQUM7QUFBQSxJQUN4RSxDQUFDO0FBQ0QsV0FBTztBQUFBLEVBQ1Q7QUFDRjtBQUdBLFNBQVMsUUFBUSxNQUFjLFFBQW9DO0FBQ2pFLE1BQUksT0FBTyxLQUFLLFNBQVMsS0FBSyxVQUFVLEVBQUU7QUFDMUMsTUFBSSxLQUFLLEtBQUssUUFBUSxFQUFFO0FBQ3hCLE1BQUksS0FBSyxPQUFPLFdBQVc7QUFDekIsV0FBTyxVQUFVLE1BQU0sS0FBSyxJQUFJLE1BQU0sT0FBTyxDQUFDLEVBQUUsQ0FBQyxJQUFJLElBQUksR0FBRyxPQUFPLENBQUMsRUFBRSxDQUFDLENBQUM7QUFDeEUsU0FBSyxLQUFLLElBQUksSUFBSSxLQUFLLElBQUksT0FBTyxXQUFXLE9BQU8sQ0FBQyxFQUFFLENBQUMsQ0FBQyxDQUFDO0FBQUEsRUFDNUQ7QUFDQSxRQUFNLFFBQWdCLENBQUM7QUFDdkIsUUFBTSxNQUFNLENBQUMsTUFBYyxRQUFpQixNQUFNLFFBQVEsTUFBTSxLQUFLLEVBQUUsTUFBTSxJQUFJLENBQUM7QUFDbEYsTUFBSSxLQUFLO0FBQ1QsTUFBSSxLQUFLLE1BQU0sR0FBRyxJQUFJLEVBQUUsS0FBSyxFQUFHLEtBQUksVUFBSyxLQUFLO0FBQzlDLGFBQVcsQ0FBQyxHQUFHLENBQUMsS0FBSyxRQUFRO0FBQzNCLFFBQUksS0FBSyxHQUFJO0FBQ2IsUUFBSSxLQUFLLE1BQU0sSUFBSSxDQUFDLEdBQUcsS0FBSztBQUM1QixRQUFJLEtBQUssTUFBTSxHQUFHLEtBQUssSUFBSSxHQUFHLEVBQUUsQ0FBQyxHQUFHLElBQUk7QUFDeEMsU0FBSyxLQUFLLElBQUksR0FBRyxFQUFFO0FBQUEsRUFDckI7QUFDQSxNQUFJLEtBQUssTUFBTSxJQUFJLEVBQUUsR0FBRyxLQUFLO0FBQzdCLE1BQUksS0FBSyxNQUFNLEVBQUUsRUFBRSxLQUFLLEVBQUcsS0FBSSxVQUFLLEtBQUs7QUFDekMsU0FBTztBQUNUO0FBR0EsU0FBUyxVQUFVLE1BQWMsTUFBYyxPQUF1QjtBQUNwRSxNQUFJLFNBQVMsS0FBSyxLQUFLLEtBQUssS0FBSyxPQUFPLENBQUMsQ0FBQyxFQUFHLFFBQU87QUFDcEQsUUFBTSxRQUFRLEtBQUssTUFBTSxNQUFNLEtBQUssRUFBRSxPQUFPLElBQUk7QUFDakQsU0FBTyxRQUFRLElBQUksT0FBTyxPQUFPLFFBQVE7QUFDM0M7OztBQ2hGTyxJQUFNLFdBQVc7QUFFakIsSUFBTSxZQUFZO0FBRXpCLElBQU0sUUFBUTtBQUVkLElBQU0sUUFBUTtBQTJCUCxJQUFNLFlBQVksQ0FBQyxTQUFvQyxLQUFLLEtBQUssV0FBVyxRQUFRO0FBR3BGLFNBQVMsVUFBMEIsT0FBWSxVQUF3QjtBQUM1RSxTQUFPLE1BQU0sT0FBTyxDQUFDLE1BQU0sWUFBWSxDQUFDLFVBQVUsQ0FBQyxDQUFDLEVBQUUsS0FBSyxDQUFDLEdBQUcsTUFBTSxFQUFFLEtBQUssUUFBUSxFQUFFLEtBQUssS0FBSztBQUNsRztBQUVBLElBQU0sVUFBVSxNQUFNLElBQUksUUFBYyxDQUFDLFNBQVMsV0FBVyxNQUFNLENBQUMsQ0FBQztBQUdyRSxlQUFzQixVQUEwQixHQUEyQztBQUN6RixRQUFNLFFBQVEsRUFBRSxTQUFTO0FBQ3pCLFFBQU0sUUFBUSxRQUFRLEVBQUUsS0FBSztBQUM3QixNQUFJLFFBQVE7QUFDWixNQUFJLFFBQVEsWUFBWSxJQUFJO0FBQzVCLFdBQVMsSUFBSSxHQUFHLElBQUksRUFBRSxNQUFNLFFBQVEsS0FBSyxPQUFPO0FBQzlDLFVBQU0sUUFBUSxFQUFFLE1BQU0sTUFBTSxHQUFHLElBQUksS0FBSztBQUV4QyxVQUFNLFFBQVEsTUFBTSxRQUFRLElBQUksTUFBTSxJQUFJLENBQUMsTUFBTSxFQUFFLEtBQUssQ0FBQyxFQUFFLE1BQU0sTUFBTSxFQUFFLENBQUMsQ0FBQztBQUMzRSxRQUFJLEVBQUUsT0FBTyxRQUFTLFFBQU87QUFDN0IsVUFBTSxPQUFxQixDQUFDO0FBQzVCLFFBQUksVUFBVTtBQUNkLGFBQVMsSUFBSSxHQUFHLElBQUksTUFBTSxRQUFRLEtBQUs7QUFDckMsVUFBSSxZQUFZLElBQUksSUFBSSxRQUFRLE9BQU87QUFDckMsY0FBTSxRQUFRO0FBQ2QsWUFBSSxFQUFFLE9BQU8sUUFBUyxRQUFPO0FBQzdCLGdCQUFRLFlBQVksSUFBSTtBQUFBLE1BQzFCO0FBQ0EsWUFBTSxRQUFRLE1BQU0sTUFBTSxDQUFDLENBQUM7QUFDNUIsVUFBSSxDQUFDLE1BQU0sT0FBUTtBQUNuQixVQUFJLFVBQVUsT0FBTztBQUNuQixrQkFBVTtBQUNWO0FBQUEsTUFDRjtBQUNBO0FBQ0EsV0FBSyxLQUFLLEVBQUUsTUFBTSxNQUFNLENBQUMsR0FBRyxNQUFNLENBQUM7QUFBQSxJQUNyQztBQUNBLFFBQUksS0FBSyxPQUFRLEdBQUUsT0FBTyxJQUFJO0FBQzlCLFFBQUksUUFBUyxRQUFPLEVBQUUsUUFBUTtBQUFBLEVBQ2hDO0FBQ0EsU0FBTyxFQUFFLFNBQVMsTUFBTTtBQUMxQjtBQUVBLElBQU0sUUFBUSxDQUFDLEdBQVcsS0FBYSxTQUFpQixHQUFHLEVBQUUsZUFBZSxPQUFPLENBQUMsSUFBSSxNQUFNLElBQUksTUFBTSxJQUFJO0FBR3JHLFNBQVMsUUFBUSxNQUFpQixTQUEwQjtBQUNqRSxRQUFNLFVBQVUsTUFBTSxLQUFLLE9BQU8sQ0FBQyxHQUFHLE1BQU0sSUFBSSxFQUFFLE1BQU0sUUFBUSxDQUFDLEdBQUcsU0FBUyxTQUFTO0FBQ3RGLE1BQUksUUFBUyxRQUFPLEdBQUcsT0FBTyxnQkFBZ0IsTUFBTSxLQUFLLFFBQVEsUUFBUSxPQUFPLENBQUM7QUFDakYsU0FBTyxHQUFHLE9BQU8sT0FBTyxNQUFNLEtBQUssUUFBUSxRQUFRLE9BQU8sQ0FBQztBQUM3RDtBQUdPLFNBQVMsYUFBYSxPQUFjLFNBQTBCO0FBQ25FLFFBQU0sUUFBUSxNQUFNLE1BQU0sSUFBSSxDQUFDLE1BQU0sU0FBSSxDQUFDLFFBQUcsRUFBRSxLQUFLLE9BQU87QUFDM0QsU0FBTyxvQkFBb0IsS0FBSyxJQUFJLFVBQVUsdUNBQXVDLEVBQUU7QUFDekY7OztBRnZGTyxJQUFNLFlBQVk7QUFFekIsSUFBTSxRQUFRO0FBRWQsSUFBTSxPQUFPO0FBT04sSUFBTSxhQUFOLGNBQXlCLHlCQUFTO0FBQUEsRUFjdkMsWUFBWSxNQUE2QixNQUFrQjtBQUN6RCxVQUFNLElBQUk7QUFENkI7QUFBQSxFQUV6QztBQUFBLEVBRnlDO0FBQUEsRUFiakMsUUFBUTtBQUFBLEVBQ1IsWUFBWTtBQUFBLEVBQ1osT0FBeUIsQ0FBQztBQUFBLEVBQzFCLFlBQVksb0JBQUksSUFBWTtBQUFBLEVBQzVCLFVBQVU7QUFBQSxFQUNWLE1BQThCO0FBQUEsRUFDOUIsU0FBUztBQUFBLEVBQ1Q7QUFBQSxFQUNBO0FBQUEsRUFDQSxXQUErQjtBQUFBLEVBQy9CLE1BQStCO0FBQUEsRUFDL0I7QUFBQSxFQU1SLGNBQXNCO0FBQ3BCLFdBQU87QUFBQSxFQUNUO0FBQUEsRUFDQSxpQkFBeUI7QUFDdkIsV0FBTztBQUFBLEVBQ1Q7QUFBQSxFQUNBLFVBQWtCO0FBQ2hCLFdBQU87QUFBQSxFQUNUO0FBQUEsRUFFQSxXQUFvQztBQUNsQyxXQUFPLEVBQUUsT0FBTyxLQUFLLE9BQU8sV0FBVyxLQUFLLFVBQVU7QUFBQSxFQUN4RDtBQUFBLEVBRUEsTUFBTSxTQUFTLE9BQVksUUFBd0M7QUFDakUsUUFBSSxPQUFPLE9BQU8sY0FBYyxVQUFXLE1BQUssWUFBWSxNQUFNO0FBQ2xFLFFBQUksT0FBTyxPQUFPLFVBQVUsU0FBVSxNQUFLLFFBQVEsTUFBTTtBQUN6RCxRQUFJLEtBQUssSUFBSyxNQUFLLFVBQVU7QUFDN0IsVUFBTSxNQUFNLFNBQVMsT0FBTyxNQUFNO0FBQUEsRUFDcEM7QUFBQSxFQUVBLG9CQUE2QztBQUMzQyxXQUFPLEVBQUUsR0FBSSxNQUFNLGtCQUFrQixHQUFjLFFBQVEsS0FBSyxRQUFRLGFBQWEsRUFBRTtBQUFBLEVBQ3pGO0FBQUEsRUFFQSxrQkFBa0IsT0FBa0I7QUFDbEMsVUFBTSxrQkFBa0IsS0FBSztBQUM3QixRQUFJLE9BQU8sT0FBTyxXQUFXLFNBQVU7QUFDdkMsU0FBSyxTQUFTLE1BQU07QUFDcEIsUUFBSSxDQUFDLEtBQUssSUFBSyxNQUFLLGNBQWM7QUFBQSxFQUNwQztBQUFBLEVBRUEsTUFBTSxTQUF3QjtBQUM1QixTQUFLLFVBQVUsTUFBTTtBQUNyQixTQUFLLFVBQVUsU0FBUyxhQUFhO0FBQ3JDLFNBQUssUUFBUSxLQUFLLFVBQVUsVUFBVSxFQUFFLEtBQUssa0JBQWtCLENBQUM7QUFDaEUsU0FBSyxTQUFTLEtBQUssVUFBVSxVQUFVLEVBQUUsS0FBSyxtQkFBbUIsQ0FBQztBQUNsRSxTQUFLLFFBQVE7QUFFYixTQUFLLGNBQWMsS0FBSyxJQUFJLFVBQVUsR0FBRyxzQkFBc0IsQ0FBQyxTQUFTO0FBQ3ZFLFVBQUksU0FBUyxLQUFLLFFBQVEsQ0FBQyxLQUFLLFNBQVMsS0FBSyxJQUFJLFVBQVUsWUFBYSxNQUFLLFNBQVM7QUFBQSxJQUN6RixDQUFDLENBQUM7QUFDRixRQUFJLEtBQUssTUFBTyxNQUFLLE9BQU87QUFBQSxFQUM5QjtBQUFBLEVBRUEsTUFBTSxVQUF5QjtBQUM3QixTQUFLLEtBQUssTUFBTTtBQUFBLEVBQ2xCO0FBQUE7QUFBQSxFQUdBLFNBQVMsT0FBcUI7QUFDNUIsU0FBSyxRQUFRO0FBQ2IsU0FBSyxVQUFVO0FBQ2YsU0FBSyxTQUFTO0FBQUEsRUFDaEI7QUFBQSxFQUVBLFdBQWlCO0FBQ2YsU0FBSyxLQUFLLE1BQU07QUFDaEIsU0FBSyxLQUFLLE9BQU87QUFBQSxFQUNuQjtBQUFBO0FBQUEsRUFHQSxVQUFnQjtBQUNkLFNBQUssVUFBVTtBQUNmLFNBQUssT0FBTztBQUFBLEVBQ2Q7QUFBQTtBQUFBLEVBR1EsWUFBa0I7QUFDeEIsU0FBSyxRQUFRO0FBQ2IsU0FBSyxPQUFPO0FBQUEsRUFDZDtBQUFBLEVBRVEsVUFBZ0I7QUFDdEIsU0FBSyxNQUFNLE1BQU07QUFDakIsU0FBSyxNQUFNLG1CQUFHLFlBQVksS0FBSyxPQUFPO0FBQUEsTUFDcEMsYUFBYTtBQUFBLE1BQ2IsT0FBTyxLQUFLO0FBQUEsTUFDWixVQUFVLENBQUMsTUFBTTtBQUNmLGFBQUssUUFBUTtBQUNiLGFBQUssSUFBSSxVQUFVLGtCQUFrQjtBQUNyQyxhQUFLLE9BQU87QUFBQSxNQUNkO0FBQUEsSUFDRixDQUFDO0FBRUQsU0FBSyxJQUFJLGlCQUFpQixTQUFTLE1BQU0sS0FBSyxLQUFLLE1BQU0sQ0FBQztBQUMxRCxTQUFLLFVBQVUsS0FBSyxNQUFNLFVBQVUsRUFBRSxLQUFLLG9CQUFvQixDQUFDO0FBQ2hFLFNBQUssVUFBVTtBQUFBLEVBQ2pCO0FBQUEsRUFFUSxZQUFrQjtBQUN4QixTQUFLLFFBQVEsTUFBTTtBQUNuQix1QkFBRyxPQUFPLEtBQUssU0FBUztBQUFBLE1BQ3RCLFNBQVM7QUFBQSxNQUFRLE1BQU07QUFBQSxNQUFrQixPQUFPO0FBQUEsTUFBYyxTQUFTLEtBQUs7QUFBQSxNQUM1RSxTQUFTLE1BQU07QUFDYixhQUFLLFlBQVksQ0FBQyxLQUFLO0FBQ3ZCLGFBQUssSUFBSSxVQUFVLGtCQUFrQjtBQUNyQyxhQUFLLFFBQVE7QUFBQSxNQUNmO0FBQUEsSUFDRixDQUFDO0FBQ0QsdUJBQUcsT0FBTyxLQUFLLFNBQVM7QUFBQSxNQUN0QixTQUFTO0FBQUEsTUFBUSxNQUFNO0FBQUEsTUFBbUIsT0FBTztBQUFBLE1BQTBCLFNBQVMsS0FBSyxLQUFLO0FBQUEsTUFDOUYsU0FBUyxNQUFNLEtBQUssS0FBSyxLQUFLLFlBQVksQ0FBQyxLQUFLLEtBQUssUUFBUTtBQUFBLElBQy9ELENBQUM7QUFDRCxVQUFNLFNBQVMsS0FBSyxhQUFhO0FBQ2pDLHVCQUFHLE9BQU8sS0FBSyxTQUFTO0FBQUEsTUFDdEIsU0FBUztBQUFBLE1BQVEsTUFBTSxTQUFTLHFCQUFxQjtBQUFBLE1BQW9CLE9BQU8sU0FBUyxlQUFlO0FBQUEsTUFBZ0IsVUFBVSxDQUFDLEtBQUssS0FBSztBQUFBLE1BQzdJLFNBQVMsTUFBTTtBQUNiLGFBQUssWUFBWSxJQUFJLElBQUksU0FBUyxDQUFDLElBQUksS0FBSyxLQUFLLElBQUksQ0FBQyxNQUFNLEVBQUUsS0FBSyxJQUFJLENBQUM7QUFDeEUsYUFBSyxVQUFVO0FBQ2YsYUFBSyxZQUFZO0FBQUEsTUFDbkI7QUFBQSxJQUNGLENBQUM7QUFBQSxFQUNIO0FBQUEsRUFFUSxlQUF3QjtBQUM5QixXQUFPLEtBQUssS0FBSyxTQUFTLEtBQUssS0FBSyxLQUFLLE1BQU0sQ0FBQyxNQUFNLEtBQUssVUFBVSxJQUFJLEVBQUUsS0FBSyxJQUFJLENBQUM7QUFBQSxFQUN2RjtBQUFBLEVBRVEsU0FBZTtBQUNyQixTQUFLLEtBQUssTUFBTTtBQUNoQixVQUFNLFFBQVEsV0FBVyxLQUFLLE9BQU8sS0FBSyxTQUFTO0FBQ25ELFFBQUksQ0FBQyxNQUFNLE1BQU0sUUFBUTtBQUN2QixXQUFLLE1BQU07QUFDWCxXQUFLLE1BQU07QUFDWCxXQUFLLFVBQVU7QUFDZjtBQUFBLElBQ0Y7QUFDQSxVQUFNLE1BQU8sS0FBSyxNQUFNLElBQUksZ0JBQWdCO0FBQzVDLFVBQU0sTUFBTSxLQUFLLElBQUksTUFBTSxpQkFBaUI7QUFDNUMsUUFBSSxRQUFRO0FBRVosVUFBTSxRQUFRLE1BQU07QUFDbEIsVUFBSSxNQUFPO0FBQ1gsY0FBUTtBQUNSLFdBQUssTUFBTTtBQUFBLElBQ2I7QUFDQSxVQUFNLE9BQU8sT0FBTyxXQUFXLE1BQU07QUFDbkMsVUFBSSxJQUFJLE9BQU8sV0FBVyxNQUFPO0FBQ2pDLFlBQU07QUFDTix5QkFBRyxhQUFhLEtBQUssUUFBUSxtQkFBYyxFQUFFLFNBQVMsRUFBRSxDQUFDO0FBQUEsSUFDM0QsR0FBRyxJQUFJO0FBQ1AsU0FBSyxVQUFVO0FBQUEsTUFDYixPQUFPLFVBQVUsS0FBSyxLQUFLLEtBQUssUUFBUTtBQUFBLE1BQ3hDO0FBQUEsTUFDQSxNQUFNLENBQUMsU0FBUyxLQUFLLElBQUksTUFBTSxXQUFXLElBQUk7QUFBQSxNQUM5QyxRQUFRLElBQUk7QUFBQSxNQUNaLFFBQVEsQ0FBQyxTQUFTO0FBQ2hCLGNBQU07QUFDTixhQUFLLEtBQUssS0FBSyxHQUFHLElBQUk7QUFDdEIsYUFBSyxVQUFVLElBQUk7QUFBQSxNQUNyQjtBQUFBLElBQ0YsQ0FBQyxFQUFFLEtBQUssQ0FBQyxZQUFZO0FBQ25CLFVBQUksQ0FBQyxRQUFTO0FBQ2QsWUFBTTtBQUNOLFdBQUssTUFBTTtBQUNYLFdBQUssVUFBVSxRQUFRO0FBQ3ZCLFVBQUksS0FBSyxLQUFLLE9BQVEsTUFBSyxZQUFZO0FBQUEsV0FDbEM7QUFDSCxhQUFLLE9BQU8sTUFBTTtBQUNsQiwyQkFBRyxXQUFXLEtBQUssUUFBUSxhQUFhLE9BQU8sQ0FBQyxLQUFLLEtBQUssWUFBWSxJQUFJLEtBQUssU0FBUyxDQUFDLENBQUM7QUFBQSxNQUM1RjtBQUNBLFdBQUssVUFBVTtBQUNmLFdBQUssY0FBYztBQUFBLElBQ3JCLENBQUMsRUFBRSxRQUFRLE1BQU0sT0FBTyxhQUFhLElBQUksQ0FBQztBQUFBLEVBQzVDO0FBQUEsRUFFUSxnQkFBc0I7QUFDNUIsUUFBSSxLQUFLLE9BQVEsTUFBSyxPQUFPLFlBQVksS0FBSztBQUM5QyxTQUFLLFNBQVM7QUFBQSxFQUNoQjtBQUFBLEVBRVEsUUFBYztBQUNwQixTQUFLLE9BQU8sQ0FBQztBQUNiLFNBQUssVUFBVTtBQUNmLFNBQUssV0FBVztBQUNoQixTQUFLLE9BQU8sTUFBTTtBQUNsQixTQUFLLE9BQU8sWUFBWTtBQUFBLEVBQzFCO0FBQUEsRUFFUSxjQUFvQjtBQUMxQixVQUFNLE1BQU0sS0FBSyxPQUFPO0FBQ3hCLFNBQUssV0FBVztBQUNoQixTQUFLLE9BQU8sTUFBTTtBQUNsQixTQUFLLFVBQVUsS0FBSyxJQUFJO0FBQ3hCLFNBQUssT0FBTyxZQUFZO0FBQUEsRUFDMUI7QUFBQSxFQUVRLGNBQW9CO0FBQzFCLFNBQUssT0FBTyxjQUFjLHNCQUFzQixHQUFHLFFBQVEsUUFBUSxLQUFLLE1BQU0sS0FBSyxPQUFPLENBQUM7QUFBQSxFQUM3RjtBQUFBLEVBRVEsVUFBVSxNQUE4QjtBQUM5QyxRQUFJLENBQUMsS0FBSyxVQUFVO0FBQ2xCLFdBQUssT0FBTyxNQUFNO0FBQ2xCLFdBQUssT0FBTyxVQUFVLEVBQUUsS0FBSyx1QkFBdUIsTUFBTSxFQUFFLE1BQU0sU0FBUyxFQUFFLENBQUM7QUFDOUUsV0FBSyxXQUFXLEtBQUssT0FBTyxVQUFVO0FBQUEsSUFDeEM7QUFDQSxlQUFXLE9BQU8sS0FBTSxNQUFLLFVBQVUsS0FBSyxVQUFVLEdBQUc7QUFDekQsU0FBSyxZQUFZO0FBQUEsRUFDbkI7QUFBQSxFQUVRLFVBQVUsUUFBcUIsRUFBRSxNQUFNLE1BQU0sR0FBeUI7QUFDNUUsVUFBTSxFQUFFLEtBQUssSUFBSTtBQUNqQixVQUFNLFlBQVksQ0FBQ0MsVUFBc0I7QUFDdkMsVUFBSSxDQUFDQSxNQUFLLGtCQUFtQixNQUFLLFVBQVVBLE9BQU0sTUFBTSxPQUFPLEtBQUs7QUFBQSxJQUN0RTtBQUNBLFVBQU0sRUFBRSxJQUFJLEtBQUssSUFBSSxtQkFBRyxVQUFVLFFBQVE7QUFBQSxNQUN4QyxPQUFPLEtBQUs7QUFBQSxNQUNaLE9BQU8sTUFBTTtBQUFBLE1BQ2IsV0FBVyxLQUFLLFVBQVUsSUFBSSxJQUFJO0FBQUEsTUFDbEMsVUFBVSxDQUFDLGNBQWM7QUFDdkIsWUFBSSxVQUFXLE1BQUssVUFBVSxJQUFJLElBQUk7QUFBQSxZQUNqQyxNQUFLLFVBQVUsT0FBTyxJQUFJO0FBQy9CLGtCQUFVLElBQUk7QUFDZCxhQUFLLFVBQVU7QUFBQSxNQUNqQjtBQUFBLElBQ0YsQ0FBQztBQUNELG9DQUFXLEdBQUcsY0FBMkIsd0JBQXdCLEdBQUksSUFBSTtBQUN6RSxRQUFJLENBQUMsS0FBSyxVQUFVLElBQUksSUFBSSxFQUFHLFdBQVUsSUFBSTtBQUFBLEVBQy9DO0FBQUEsRUFFUSxVQUFVLE1BQW1CLE1BQWEsT0FBa0IsS0FBbUI7QUFDckYsU0FBSyxNQUFNO0FBQ1gsZUFBVyxPQUFPLE1BQU0sTUFBTSxHQUFHLEdBQUcsR0FBRztBQUNyQyxZQUFNLE1BQU0sS0FBSyxVQUFVLEVBQUUsS0FBSyxtQkFBbUIsTUFBTSxFQUFFLE1BQU0sVUFBVSxVQUFVLElBQUksRUFBRSxDQUFDO0FBQzlGLGlCQUFXLFFBQVEsSUFBSSxPQUFPO0FBQzVCLFlBQUksS0FBSyxJQUFLLEtBQUksU0FBUyxRQUFRLEVBQUUsTUFBTSxLQUFLLEtBQUssQ0FBQztBQUFBLFlBQ2pELEtBQUksV0FBVyxLQUFLLElBQUk7QUFBQSxNQUMvQjtBQUNBLFlBQU0sT0FBTyxDQUFDLFFBQW9DLEtBQUssS0FBSyxTQUFTLE1BQU0sSUFBSSxNQUFNLEdBQUc7QUFDeEYsVUFBSSxpQkFBaUIsU0FBUyxJQUFJO0FBQ2xDLFVBQUksaUJBQWlCLFlBQVksQ0FBQyxRQUFRLE1BQU0sSUFBSSxXQUFXLEtBQUssS0FBSyxHQUFHLEVBQUU7QUFDOUUsVUFBSSxpQkFBaUIsV0FBVyxDQUFDLFFBQVE7QUFDdkMsWUFBSSxJQUFJLFFBQVEsV0FBVyxJQUFJLFFBQVEsSUFBSztBQUM1QyxZQUFJLGVBQWU7QUFDbkIsYUFBSyxHQUFHO0FBQUEsTUFDVixDQUFDO0FBQUEsSUFDSDtBQUNBLFFBQUksTUFBTSxVQUFVLElBQUs7QUFDekIsVUFBTSxPQUFPLEtBQUssVUFBVSxFQUFFLEtBQUssbUJBQW1CLENBQUM7QUFDdkQsdUJBQUcsT0FBTyxNQUFNLEVBQUUsU0FBUyxRQUFRLE1BQU0sUUFBUSxNQUFNLFNBQVMsR0FBRyxTQUFTLFNBQVMsTUFBTSxLQUFLLFVBQVUsTUFBTSxNQUFNLE9BQU8sUUFBUSxFQUFFLENBQUM7QUFBQSxFQUMxSTtBQUFBLEVBRUEsTUFBYyxTQUFTLE1BQWEsTUFBYyxLQUFnRDtBQUNoRyxRQUFJLENBQUMsS0FBSyxJQUFJLE1BQU0sc0JBQXNCLEtBQUssSUFBSSxHQUFHO0FBQ3BELHlCQUFHLE9BQU8sR0FBRyxLQUFLLElBQUksK0JBQStCLEVBQUUsTUFBTSxRQUFRLENBQUM7QUFDdEU7QUFBQSxJQUNGO0FBQ0EsVUFBTSxLQUFLLElBQUksVUFBVSxRQUFRLHVCQUFPLFdBQVcsR0FBRyxDQUFDLEVBQUUsU0FBUyxNQUFNLEVBQUUsUUFBUSxNQUFNLFFBQVEsRUFBRSxLQUFLLEVBQUUsQ0FBQztBQUFBLEVBQzVHO0FBQ0Y7OztBRHpSQSxJQUFNLFVBQVU7QUFFaEIsSUFBTSxjQUFjO0FBRXBCLElBQXFCLGVBQXJCLGNBQTBDLHdCQUE2QjtBQUFBO0FBQUEsRUFFckUsV0FBVztBQUFBLEVBRVgsTUFBTSxTQUF3QjtBQUM1QixVQUFNLE9BQVEsTUFBTSxLQUFLLFNBQVM7QUFDbEMsU0FBSyxXQUFXLE1BQU0sYUFBYTtBQUNuQyxTQUFLLGFBQWEsV0FBVyxDQUFDLFNBQXdCLElBQUksV0FBVyxNQUFNLElBQUksQ0FBQztBQUVoRixVQUFNLEVBQUUsU0FBUyxJQUFJLEtBQUs7QUFDMUIsYUFBUyxXQUFXO0FBQUEsTUFDbEIsSUFBSTtBQUFBLE1BQ0osTUFBTTtBQUFBLE1BQ04sTUFBTTtBQUFBLE1BQ04sZUFBZSxDQUFDLGFBQXNCO0FBQ3BDLFlBQUksS0FBSyxjQUFjLEVBQUcsUUFBTztBQUNqQyxZQUFJLENBQUMsU0FBVSxNQUFLLEtBQUssV0FBVztBQUNwQyxlQUFPO0FBQUEsTUFDVDtBQUFBLElBQ0YsQ0FBQztBQUNELFNBQUssU0FBUyxNQUFNLFNBQVMsY0FBYyxPQUFPLENBQUM7QUFBQSxFQUNyRDtBQUFBO0FBQUEsRUFHUSxnQkFBeUI7QUFDL0IsVUFBTSxNQUFPLEtBQUssSUFBWTtBQUM5QixVQUFNLFVBQVUsS0FBSyxTQUFTLGFBQWEsSUFBSSxLQUFLLFlBQVksTUFBTSxPQUFPLElBQUksYUFBYSxJQUFJLFdBQVcsSUFBSTtBQUNqSCxXQUFPLENBQUMsQ0FBQyxXQUFZLEtBQUssSUFBSSxVQUFrQixZQUFZLE1BQU0sWUFBWSxNQUFNO0FBQUEsRUFDdEY7QUFBQTtBQUFBLEVBR0EsTUFBTSxhQUE0QjtBQUNoQyxVQUFNLEVBQUUsVUFBVSxJQUFJLEtBQUs7QUFDM0IsUUFBSSxPQUE2QixVQUFVLGdCQUFnQixTQUFTLEVBQUUsQ0FBQyxLQUFLLFVBQVUsWUFBWSxLQUFLO0FBQ3ZHLFFBQUksQ0FBQyxLQUFNO0FBQ1gsUUFBSSxLQUFLLE1BQU0sWUFBWSxNQUFNLFVBQVcsT0FBTSxLQUFLLGFBQWEsRUFBRSxNQUFNLFdBQVcsUUFBUSxLQUFLLENBQUM7QUFDckcsVUFBTSxVQUFVLFdBQVcsSUFBSTtBQUMvQixjQUFVLGNBQWMsTUFBTSxFQUFFLE9BQU8sS0FBSyxDQUFDO0FBQzdDLFFBQUksS0FBSyxnQkFBZ0IsV0FBWSxNQUFLLEtBQUssU0FBUztBQUFBLEVBQzFEO0FBQUEsRUFFQSxNQUFNLFlBQVksSUFBNEI7QUFDNUMsU0FBSyxXQUFXO0FBQ2hCLGVBQVcsUUFBUSxLQUFLLElBQUksVUFBVSxnQkFBZ0IsU0FBUyxFQUFHLEtBQUksS0FBSyxnQkFBZ0IsV0FBWSxNQUFLLEtBQUssUUFBUTtBQUN6SCxVQUFNLEtBQUssU0FBUyxFQUFFLFVBQVUsR0FBRyxDQUFDO0FBQUEsRUFDdEM7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgImJvZHkiXQp9Cg==
