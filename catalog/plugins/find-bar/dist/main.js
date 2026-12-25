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
  default: () => FindInNotePlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");

// src/command.ts
function takeCommand(commands, command) {
  const previous = commands.findCommand(command.id);
  commands.addCommand(command);
  return () => {
    if (previous) commands.addCommand(previous);
    else commands.removeCommand(command.id);
  };
}

// src/editing.ts
var import_search = require("@codemirror/search");
var import_state = require("@codemirror/state");
var import_view = require("@codemirror/view");

// src/match.ts
var patternOf = (query) => query.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
function findAll(text, query) {
  if (!query) return [];
  const out = [];
  for (const m of text.matchAll(new RegExp(patternOf(query), "giu"))) out.push({ from: m.index, to: m.index + m[0].length });
  return out;
}
function matchFrom(matches, place) {
  let lo = 0;
  let hi = matches.length;
  while (lo < hi) {
    const mid = lo + hi >> 1;
    if (matches[mid].from < place) lo = mid + 1;
    else hi = mid;
  }
  return matches.length ? lo % matches.length : -1;
}
function matchAt(matches, from, to) {
  const i = matchFrom(matches, from);
  return i >= 0 && matches[i].from === from && matches[i].to === to ? i : -1;
}
function step(matches, at, dir) {
  if (!matches.length) return -1;
  if (dir === 1) return matchFrom(matches, at.to);
  const i = matchFrom(matches, at.from);
  const before = matches[i].from < at.from ? matches.length - 1 : i - 1;
  return (before + matches.length) % matches.length;
}
function countText(query, total, at) {
  if (!query) return "";
  if (!total) return "No matches";
  if (at < 0) return total === 1 ? "1 match" : `${total} matches`;
  return `${at + 1} of ${total}`;
}
var wordsOf = (selected) => /[\r\n]/.test(selected) || !selected.trim() ? "" : selected;

// src/place.ts
var EDGE = 56;

// src/editing.ts
var panelsIn = new import_state.Compartment();
function editorSearch(panelFor) {
  const none = (cm) => ({ dom: cm.dom.ownerDocument.createElement("div"), top: true });
  return [(0, import_search.search)({ top: true, createPanel: (cm) => panelFor(cm) ?? none(cm) }), panelsIn.of([])];
}
var EditingPlace = class {
  constructor(cm, report) {
    this.cm = cm;
    this.report = report;
  }
  cm;
  report;
  bar = null;
  words = "";
  from = 0;
  matches = [];
  /** The bar as CodeMirror's panel, or null while it is not shown here. */
  panel() {
    return this.bar && { dom: this.bar, top: true, update: (u) => this.updated(u) };
  }
  mount(frame, bar) {
    this.bar = bar;
    this.cm.dom.parentElement.prepend(frame);
    this.cm.dispatch({ effects: panelsIn.reconfigure((0, import_view.panels)({ topContainer: frame })) });
    (0, import_search.openSearchPanel)(this.cm);
  }
  unmount() {
    this.bar = null;
    this.matches = [];
    this.words = "";
    if ((0, import_search.searchPanelOpen)(this.cm.state)) (0, import_search.closeSearchPanel)(this.cm);
    this.cm.dispatch({ effects: [import_search.setSearchQuery.of(new import_search.SearchQuery({ search: "" })), panelsIn.reconfigure([])] });
  }
  selected() {
    const { from, to } = this.cm.state.selection.main;
    return this.cm.state.sliceDoc(from, to);
  }
  start() {
    const { from } = this.cm.state.selection.main;
    this.from = this.onScreen(from, 0) ? from : this.topOfScreen();
  }
  find(words, still = false) {
    this.words = words;
    this.cm.dispatch({ effects: import_search.setSearchQuery.of(new import_search.SearchQuery({ search: patternOf(words), regexp: true })) });
    this.refresh();
    const i = matchFrom(this.matches, this.from);
    if (i >= 0) this.go(i, still);
    else this.tell();
  }
  step(dir) {
    const { from, to } = this.cm.state.selection.main;
    const i = step(this.matches, { from, to }, dir);
    if (i < 0) return;
    this.go(i);
    this.from = this.matches[i].from;
  }
  focus() {
    this.cm.focus();
  }
  go(i, still = false) {
    const { from, to } = this.matches[i];
    const see = still || this.onScreen(from, EDGE) ? [] : [import_view.EditorView.scrollIntoView(import_state.EditorSelection.range(from, to), { y: "center" })];
    this.cm.dispatch({ selection: { anchor: from, head: to }, effects: see, userEvent: "select.search" });
    this.tell();
  }
  /** The note was written in, or the cursor moved. */
  updated(u) {
    if (u.docChanged) {
      this.from = Math.min(u.changes.mapPos(this.from), u.state.doc.length);
      this.refresh();
    }
    if (u.docChanged || u.selectionSet) this.tell();
  }
  refresh() {
    this.matches = findAll(this.cm.state.doc.toString(), this.words);
  }
  tell() {
    const { from, to } = this.cm.state.selection.main;
    this.report(this.matches.length, matchAt(this.matches, from, to));
  }
  topOfScreen() {
    const box = this.cm.scrollDOM.getBoundingClientRect();
    return this.cm.lineBlockAtHeight(box.top - this.cm.documentTop).from;
  }
  onScreen(pos, edge) {
    const at = this.cm.coordsAtPos(pos);
    const box = this.cm.scrollDOM.getBoundingClientRect();
    return !!at && at.top >= box.top + edge && at.bottom <= box.bottom - edge;
  }
};

// src/bar.ts
var import_helenite = require("helenite");
var FindBar = class {
  constructor(doc, on) {
    this.on = on;
    this.frame = doc.createElement("div");
    this.frame.className = "find-bar-frame";
    this.el = doc.createElement("div");
    this.el.className = "find-bar";
    this.el.setAttribute("role", "search");
    this.input = import_helenite.ui.textInput(this.el, { label: "Find in note", placeholder: "Find in note", onInput: (words) => on.query(words) });
    this.input.spellcheck = false;
    this.count = import_helenite.ui.statusText(this.el, "");
    this.count.classList.add("find-bar-count");
    this.count.setAttribute("aria-live", "polite");
    import_helenite.ui.button(this.el, { variant: "icon", icon: "chevron-up", label: "Previous match", onClick: () => on.step(-1) });
    import_helenite.ui.button(this.el, { variant: "icon", icon: "chevron-down", label: "Next match", onClick: () => on.step(1) });
    import_helenite.ui.button(this.el, { variant: "icon", icon: "x", label: "Close", onClick: () => on.close() });
    this.el.addEventListener("keydown", (e) => this.key(e));
  }
  on;
  /** Lies across the top of the note and holds the bar. */
  frame;
  el;
  input;
  count;
  key(e) {
    if (e.isComposing) return;
    if (e.key === "Escape") this.on.close();
    else if (e.key === "Enter" && e.target === this.input) {
      this.on.step(e.shiftKey ? -1 : 1);
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }
  setWords(words) {
    this.input.value = words;
  }
  setCount(text) {
    if (this.count.textContent !== text) this.count.textContent = text;
  }
  focus() {
    this.input.focus();
    this.input.select();
  }
  get focused() {
    return this.el.contains(this.el.ownerDocument.activeElement);
  }
};

// src/marks.ts
var NAME = "find-bar";
var PageMarks = class {
  constructor(root) {
    this.root = root;
    this.ring = root.ownerDocument.createElement("div");
    this.ring.className = "find-bar-ring";
    this.ring.setAttribute("aria-hidden", "true");
  }
  root;
  ring;
  mine = [];
  win = null;
  /** One highlight per window, shared by every note that is searched in it. */
  show(ranges) {
    this.clearRanges();
    if (!ranges.length) return;
    this.win = this.root.ownerDocument.defaultView;
    const { highlights } = this.win.CSS;
    const highlight = highlights.get(NAME) ?? new this.win.Highlight();
    highlights.delete(NAME);
    for (const range of ranges) highlight.add(range);
    highlights.set(NAME, highlight);
    this.mine = ranges;
  }
  clearRanges() {
    const highlights = this.win?.CSS.highlights;
    const highlight = highlights?.get(NAME);
    if (!highlight || !this.mine.length) return;
    highlights.delete(NAME);
    for (const range of this.mine) highlight.delete(range);
    if (highlight.size) highlights.set(NAME, highlight);
    this.mine = [];
  }
  /** One box per line the match is on. */
  circle(range) {
    const { left, top } = this.root.getBoundingClientRect();
    const [x, y] = [left - this.root.scrollLeft, top - this.root.scrollTop];
    const lines = range ? linesOf(range) : [];
    this.ring.replaceChildren();
    if (!range) return void this.ring.remove();
    if (this.ring.parentElement !== this.root) this.root.appendChild(this.ring);
    for (const line of lines) {
      const box = this.ring.ownerDocument.createElement("div");
      box.style.left = `${line.left - x}px`;
      box.style.top = `${line.top - y}px`;
      box.style.width = `${line.right - line.left}px`;
      box.style.height = `${line.bottom - line.top}px`;
      this.ring.appendChild(box);
    }
  }
  clear() {
    this.clearRanges();
    this.circle(null);
  }
};
function linesOf(range) {
  const lines = [];
  for (const { left, right, top, bottom, width } of Array.from(range.getClientRects())) {
    if (!width) continue;
    const last = lines.at(-1);
    if (last && top < last.bottom && bottom > last.top && left >= last.left) {
      last.right = Math.max(last.right, right);
      last.top = Math.min(last.top, top);
      last.bottom = Math.max(last.bottom, bottom);
    } else lines.push({ left, right, top, bottom });
  }
  return lines;
}

// src/page-text.ts
var INLINE = /* @__PURE__ */ new Set(["A", "ABBR", "B", "BDI", "BDO", "CITE", "CODE", "DEL", "DFN", "EM", "FONT", "I", "INS", "KBD", "MARK", "Q", "S", "SAMP", "SMALL", "SPAN", "STRONG", "SUB", "SUP", "U", "VAR"]);
var SKIP = "script, style, button, textarea, select, .find-bar-ring";
var PageText = class {
  constructor(root) {
    this.root = root;
    const seen = /* @__PURE__ */ new Map();
    const about = (el) => {
      let known = seen.get(el);
      if (!known) {
        let block2 = el;
        while (block2 !== root && INLINE.has(block2.tagName) && block2.parentElement) block2 = block2.parentElement;
        known = { block: block2, shown: !el.closest(SKIP) && el.checkVisibility({ visibilityProperty: true }) };
        seen.set(el, known);
      }
      return known;
    };
    const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    const parts = [];
    let length = 0;
    let block = null;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.nodeType !== Node.TEXT_NODE) {
        if (!INLINE.has(node.tagName)) block = null;
        continue;
      }
      const { block: its, shown } = about(node.parentElement);
      if (!shown || !node.data) continue;
      if (its !== block && length) {
        parts.push("\n");
        length++;
      }
      block = its;
      this.pieces.push({ node, from: length });
      const pre = its.closest("pre");
      const data = node.data;
      parts.push(pre ? data : data.replace(/\s/g, " "));
      length += data.length;
    }
    this.text = parts.join("");
  }
  root;
  text;
  pieces = [];
  pieceAt(place) {
    let lo = 0;
    let hi = this.pieces.length - 1;
    while (lo < hi) {
      const mid = lo + hi + 1 >> 1;
      if (this.pieces[mid].from <= place) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }
  ends(m) {
    const a = this.pieces[this.pieceAt(m.from)];
    const b = this.pieces[this.pieceAt(m.to - 1)];
    return { startContainer: a.node, startOffset: m.from - a.from, endContainer: b.node, endOffset: m.to - b.from };
  }
  /** A range that costs little: a common letter has thousands of matches. */
  mark(m) {
    return new StaticRange(this.ends(m));
  }
  range(m) {
    const at = this.ends(m);
    const range = this.root.ownerDocument.createRange();
    range.setStart(at.startContainer, at.startOffset);
    range.setEnd(at.endContainer, at.endOffset);
    return range;
  }
  /** The place in the text of a point of the page, such as the start of the selection. */
  placeOf(node, offset) {
    const piece = this.pieces.find((p) => p.node === node);
    if (piece) return piece.from + offset;
    const next = this.pieces.find((p) => node.compareDocumentPosition(p.node) & Node.DOCUMENT_POSITION_FOLLOWING);
    return next ? next.from : 0;
  }
  /** The place of the first text at or below a height on the screen. */
  placeBelow(top) {
    const range = this.root.ownerDocument.createRange();
    const above = (i) => {
      for (; i < this.pieces.length; i++) {
        range.selectNodeContents(this.pieces[i].node);
        const box = range.getBoundingClientRect();
        if (box.height) return box.bottom <= top;
      }
      return false;
    };
    let lo = 0;
    let hi = this.pieces.length;
    while (lo < hi) {
      const mid = lo + hi >> 1;
      if (above(mid)) lo = mid + 1;
      else hi = mid;
    }
    return this.pieces[lo]?.from ?? 0;
  }
};

// src/reading.ts
var SETTLE_MS = 80;
var ReadingPlace = class {
  /** `root` is the scroller the note is drawn in; the bar goes in the frame around it. */
  constructor(root, report) {
    this.root = root;
    this.report = report;
    this.marks = new PageMarks(root);
    const { ring } = this.marks;
    this.redrawn = new MutationObserver((all) => {
      const own = (nodes) => Array.from(nodes).every((n) => n === ring);
      if (all.every((m) => ring.contains(m.target) || m.type === "childList" && own(m.addedNodes) && own(m.removedNodes))) return;
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.again(), SETTLE_MS);
    });
    this.resized = new ResizeObserver(() => {
      if (this.page) this.circle();
      else this.again();
    });
  }
  root;
  report;
  page = null;
  marks;
  words = "";
  from = 0;
  matches = [];
  at = -1;
  redrawn;
  resized;
  timer;
  onScroll = (e) => {
    if (e.target !== this.root) this.circle();
  };
  mount(frame, bar) {
    frame.replaceChildren(bar);
    this.root.parentElement.prepend(frame);
    this.redrawn.observe(this.root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "style", "open", "hidden"] });
    this.watchSize();
    this.root.addEventListener("scroll", this.onScroll, { capture: true, passive: true });
  }
  unmount() {
    clearTimeout(this.timer);
    this.redrawn.disconnect();
    this.resized.disconnect();
    this.root.removeEventListener("scroll", this.onScroll, { capture: true });
    this.marks.clear();
    this.page = null;
    this.matches = [];
    this.words = "";
  }
  selected() {
    return this.selection()?.toString() ?? "";
  }
  start() {
    const page = this.read();
    if (!page) return;
    const box = this.root.getBoundingClientRect();
    const selected = this.selection();
    const at = selected?.getBoundingClientRect();
    if (selected && at && at.top >= box.top && at.bottom <= box.bottom) this.from = page.placeOf(selected.startContainer, selected.startOffset);
    else this.from = page.placeBelow(box.top);
  }
  find(words, still = false) {
    this.words = words;
    this.look(still);
  }
  step(dir) {
    const now = this.matches[this.at];
    if (!now) return;
    this.at = step(this.matches, now, dir);
    this.from = this.matches[this.at].from;
    this.reveal();
    this.report(this.matches.length, this.at);
  }
  focus() {
    this.root.tabIndex = -1;
    this.root.addEventListener("blur", () => this.root.removeAttribute("tabindex"), { once: true });
    this.root.focus({ preventScroll: true });
  }
  selection() {
    const selection = this.root.ownerDocument.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return null;
    const range = selection.getRangeAt(0);
    return this.root.contains(range.commonAncestorContainer) ? range : null;
  }
  read() {
    if (!this.page && this.root.clientHeight) this.page = new PageText(this.root);
    return this.page;
  }
  /** The note was drawn again: the same words, near the same place, without scrolling. */
  again() {
    this.page = null;
    this.watchSize();
    this.look(true);
  }
  look(still) {
    const page = this.read();
    this.matches = page ? findAll(page.text, this.words) : [];
    this.at = matchFrom(this.matches, this.from);
    this.marks.show(this.matches.map((m) => page.mark(m)));
    if (still) this.circle();
    else this.reveal();
    this.report(this.matches.length, this.at);
  }
  circle() {
    const now = this.matches[this.at];
    this.marks.circle(now && this.page ? this.page.range(now) : null);
  }
  /** Brings the match on screen, in the middle unless it is well in view already. */
  reveal() {
    const now = this.matches[this.at];
    if (!now || !this.page) return this.circle();
    const range = this.page.range(now);
    for (let el = range.startContainer.parentElement; el && this.root.contains(el); el = el.parentElement) {
      if (el.scrollWidth <= el.clientWidth || !/auto|scroll/.test(getComputedStyle(el).overflowX)) continue;
      const box2 = el.getBoundingClientRect();
      const at2 = range.getBoundingClientRect();
      if (at2.left < box2.left || at2.right > box2.right) el.scrollLeft += at2.left - box2.left - (box2.width - at2.width) / 2;
    }
    const box = this.root.getBoundingClientRect();
    const at = range.getBoundingClientRect();
    if (at.top < box.top + EDGE || at.bottom > box.bottom - EDGE) this.root.scrollTop += at.top - box.top - (box.height - at.height) / 2;
    this.circle();
  }
  watchSize() {
    this.resized.disconnect();
    this.resized.observe(this.root);
    for (const child of Array.from(this.root.children)) if (child !== this.marks.ring) this.resized.observe(child);
  }
};

// src/finder.ts
var Finder = class {
  constructor(view, cm) {
    this.view = view;
    this.cm = cm;
    const report = (total, at) => this.bar.setCount(countText(this.words, total, at));
    this.bar = new FindBar(view.containerEl.ownerDocument, {
      query: (words) => {
        this.words = words;
        this.place?.find(words);
      },
      step: (dir) => this.place?.step(dir),
      close: () => this.close()
    });
    this.editing = new EditingPlace(cm, report);
    this.reading = new ReadingPlace(view.previewMode.containerEl, report);
  }
  view;
  cm;
  bar;
  editing;
  reading;
  place = null;
  words = "";
  current() {
    return this.view.getMode() === "preview" ? this.reading : this.editing;
  }
  /** Cmd+F: shows the bar, or goes back to its box. Selected words go in the box. */
  open() {
    const place = this.current();
    const selected = this.bar.focused ? "" : wordsOf(place.selected());
    if (!this.place) this.words = selected;
    else if (selected) this.words = selected;
    if (this.place !== place) this.show(place);
    this.bar.setWords(this.words);
    if (selected || !this.words) place.start();
    if (selected) place.find(this.words);
    this.bar.focus();
  }
  show(place) {
    this.place?.unmount();
    this.place = place;
    place.mount(this.bar.frame, this.bar.el);
  }
  /** The tab may have switched between reading and editing: the bar goes along, and the note stays where it is. */
  follow() {
    const place = this.current();
    if (!this.place || this.place === place) return;
    const focused = this.bar.focused;
    this.show(place);
    place.start();
    place.find(this.words, true);
    if (focused) this.bar.input.focus();
  }
  close() {
    const { place } = this;
    if (!place) return;
    this.drop();
    place.focus();
  }
  /** Takes the bar and its marks away and leaves the focus alone. */
  drop() {
    const { place } = this;
    this.place = null;
    this.words = "";
    this.bar.setWords("");
    this.bar.setCount("");
    place?.unmount();
    this.bar.frame.remove();
  }
  panel() {
    return this.editing.panel();
  }
  has(cm) {
    return this.cm === cm;
  }
};

// src/main.ts
var COMMAND = "editor:open-search";
var FindInNotePlugin = class extends import_obsidian.Plugin {
  finders = /* @__PURE__ */ new Map();
  onload() {
    this.registerEditorExtension(editorSearch((cm) => this.finderOf(cm)?.panel() ?? null));
    this.registerEvent(this.app.workspace.on("layout-change", () => this.finders.forEach((finder) => finder.follow())));
    const { commands } = this.app;
    this.register(takeCommand(commands, {
      id: COMMAND,
      name: "Find in note",
      icon: "text-search",
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(import_obsidian.MarkdownView);
        if (!view) return false;
        if (!checking) this.finderFor(view).open();
        return true;
      }
    }));
    this.register(() => {
      this.finders.forEach((finder) => finder.drop());
      this.finders.clear();
    });
  }
  finderOf(cm) {
    return Array.from(this.finders.values()).find((finder) => finder.has(cm));
  }
  finderFor(view) {
    let finder = this.finders.get(view);
    if (!finder) {
      finder = new Finder(view, view.editor.cm);
      this.finders.set(view, finder);
      view.register(() => {
        this.finders.get(view)?.drop();
        this.finders.delete(view);
      });
    }
    return finder;
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2NvbW1hbmQudHMiLCAiLi4vc3JjL2VkaXRpbmcudHMiLCAiLi4vc3JjL21hdGNoLnRzIiwgIi4uL3NyYy9wbGFjZS50cyIsICIuLi9zcmMvYmFyLnRzIiwgIi4uL3NyYy9tYXJrcy50cyIsICIuLi9zcmMvcGFnZS10ZXh0LnRzIiwgIi4uL3NyYy9yZWFkaW5nLnRzIiwgIi4uL3NyYy9maW5kZXIudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIEZpbmQgaW4gbm90ZTogQ21kK0YgZmluZHMgd29yZHMgaW4gdGhlIG5vdGUgeW91IGFyZSByZWFkaW5nIG9yIHdyaXRpbmcuIEl0IHJlZ2lzdGVycyB0aGUgY29tbWFuZCBgZWRpdG9yOm9wZW4tc2VhcmNoYCxcbi8vIHdoaWNoIGFscmVhZHkgaGFzIHRoYXQga2V5LFxuLy8gaW4gcGxhY2Ugb2YgSGVsZW5pdGUncyBidWlsdC1pbiBiYXIsIGFuZCBnaXZlcyBpdCBiYWNrIHdoZW4gdHVybmVkIG9mZi5cbmltcG9ydCB0eXBlIHsgRWRpdG9yVmlldyB9IGZyb20gJ0Bjb2RlbWlycm9yL3ZpZXcnO1xuaW1wb3J0IHsgTWFya2Rvd25WaWV3LCBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB0YWtlQ29tbWFuZCB9IGZyb20gJy4vY29tbWFuZCc7XG5pbXBvcnQgeyBlZGl0b3JTZWFyY2ggfSBmcm9tICcuL2VkaXRpbmcnO1xuaW1wb3J0IHsgRmluZGVyIH0gZnJvbSAnLi9maW5kZXInO1xuXG5jb25zdCBDT01NQU5EID0gJ2VkaXRvcjpvcGVuLXNlYXJjaCc7XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIEZpbmRJbk5vdGVQbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuICBwcml2YXRlIGZpbmRlcnMgPSBuZXcgTWFwPE1hcmtkb3duVmlldywgRmluZGVyPigpO1xuXG4gIG9ubG9hZCgpOiB2b2lkIHtcbiAgICB0aGlzLnJlZ2lzdGVyRWRpdG9yRXh0ZW5zaW9uKGVkaXRvclNlYXJjaCgoY20pID0+IHRoaXMuZmluZGVyT2YoY20pPy5wYW5lbCgpID8/IG51bGwpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAud29ya3NwYWNlLm9uKCdsYXlvdXQtY2hhbmdlJywgKCkgPT4gdGhpcy5maW5kZXJzLmZvckVhY2goKGZpbmRlcikgPT4gZmluZGVyLmZvbGxvdygpKSkpO1xuICAgIC8vIFBsdWdpbi5hZGRDb21tYW5kIHdvdWxkIHB1dCB0aGlzIHBsdWdpbidzIGlkIGluIGZyb250LCBhbmQgdGhlIGhvdGtleSBsb29rcyBmb3IgdGhpcyBleGFjdCBpZC5cbiAgICBjb25zdCB7IGNvbW1hbmRzIH0gPSB0aGlzLmFwcCBhcyBhbnk7XG4gICAgdGhpcy5yZWdpc3Rlcih0YWtlQ29tbWFuZChjb21tYW5kcywge1xuICAgICAgaWQ6IENPTU1BTkQsXG4gICAgICBuYW1lOiAnRmluZCBpbiBub3RlJyxcbiAgICAgIGljb246ICd0ZXh0LXNlYXJjaCcsXG4gICAgICBjaGVja0NhbGxiYWNrOiAoY2hlY2tpbmc6IGJvb2xlYW4pID0+IHtcbiAgICAgICAgY29uc3QgdmlldyA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRBY3RpdmVWaWV3T2ZUeXBlKE1hcmtkb3duVmlldyk7XG4gICAgICAgIGlmICghdmlldykgcmV0dXJuIGZhbHNlO1xuICAgICAgICBpZiAoIWNoZWNraW5nKSB0aGlzLmZpbmRlckZvcih2aWV3KS5vcGVuKCk7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgfSxcbiAgICB9KSk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiB7XG4gICAgICB0aGlzLmZpbmRlcnMuZm9yRWFjaCgoZmluZGVyKSA9PiBmaW5kZXIuZHJvcCgpKTtcbiAgICAgIHRoaXMuZmluZGVycy5jbGVhcigpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBmaW5kZXJPZihjbTogRWRpdG9yVmlldyk6IEZpbmRlciB8IHVuZGVmaW5lZCB7XG4gICAgcmV0dXJuIEFycmF5LmZyb20odGhpcy5maW5kZXJzLnZhbHVlcygpKS5maW5kKChmaW5kZXIpID0+IGZpbmRlci5oYXMoY20pKTtcbiAgfVxuXG4gIHByaXZhdGUgZmluZGVyRm9yKHZpZXc6IE1hcmtkb3duVmlldyk6IEZpbmRlciB7XG4gICAgbGV0IGZpbmRlciA9IHRoaXMuZmluZGVycy5nZXQodmlldyk7XG4gICAgaWYgKCFmaW5kZXIpIHtcbiAgICAgIGZpbmRlciA9IG5ldyBGaW5kZXIodmlldywgKHZpZXcuZWRpdG9yIGFzIHVua25vd24gYXMgeyBjbTogRWRpdG9yVmlldyB9KS5jbSk7XG4gICAgICB0aGlzLmZpbmRlcnMuc2V0KHZpZXcsIGZpbmRlcik7XG4gICAgICB2aWV3LnJlZ2lzdGVyKCgpID0+IHtcbiAgICAgICAgdGhpcy5maW5kZXJzLmdldCh2aWV3KT8uZHJvcCgpO1xuICAgICAgICB0aGlzLmZpbmRlcnMuZGVsZXRlKHZpZXcpO1xuICAgICAgfSk7XG4gICAgfVxuICAgIHJldHVybiBmaW5kZXI7XG4gIH1cbn1cbiIsICIvLyBUaGUgcGx1Z2luIHRha2VzIG92ZXIgYSBjb21tYW5kIGlkIEhlbGVuaXRlIGFscmVhZHkgaGFzLCBhbmQgaGFuZHMgaXQgYmFjayB3aGVuIGl0IGlzIHR1cm5lZCBvZmYuXG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29tbWFuZFJlZ2lzdHJ5PEMgZXh0ZW5kcyB7IGlkOiBzdHJpbmcgfT4ge1xuICBmaW5kQ29tbWFuZChpZDogc3RyaW5nKTogQyB8IHVuZGVmaW5lZDtcbiAgYWRkQ29tbWFuZChjb21tYW5kOiBDKTogdW5rbm93bjtcbiAgcmVtb3ZlQ29tbWFuZChpZDogc3RyaW5nKTogdm9pZDtcbn1cblxuLyoqIEFkZHMgYGNvbW1hbmRgIGFuZCByZXR1cm5zIHdoYXQgdW5kb2VzIGl0OiB0aGUgY29tbWFuZCB0aGF0IGhhZCB0aGUgaWQgY29tZXMgYmFjaywgb3Igb3VycyBpcyByZW1vdmVkLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHRha2VDb21tYW5kPEMgZXh0ZW5kcyB7IGlkOiBzdHJpbmcgfT4oY29tbWFuZHM6IENvbW1hbmRSZWdpc3RyeTxDPiwgY29tbWFuZDogQyk6ICgpID0+IHZvaWQge1xuICBjb25zdCBwcmV2aW91cyA9IGNvbW1hbmRzLmZpbmRDb21tYW5kKGNvbW1hbmQuaWQpO1xuICBjb21tYW5kcy5hZGRDb21tYW5kKGNvbW1hbmQpO1xuICByZXR1cm4gKCkgPT4ge1xuICAgIGlmIChwcmV2aW91cykgY29tbWFuZHMuYWRkQ29tbWFuZChwcmV2aW91cyk7XG4gICAgZWxzZSBjb21tYW5kcy5yZW1vdmVDb21tYW5kKGNvbW1hbmQuaWQpO1xuICB9O1xufVxuIiwgIi8vIEZpbmRpbmcgd2hpbGUgZWRpdGluZzogQ29kZU1pcnJvcidzIHNlYXJjaCBwYWNrYWdlIG1hcmtzIHRoZSBtYXRjaGVzLCBhbmQgdGhlIG1hdGNoIHlvdSBhcmUgb24gaXMgdGhlIHNlbGVjdGlvbi5cbmltcG9ydCB7IGNsb3NlU2VhcmNoUGFuZWwsIG9wZW5TZWFyY2hQYW5lbCwgc2VhcmNoLCBTZWFyY2hRdWVyeSwgc2VhcmNoUGFuZWxPcGVuLCBzZXRTZWFyY2hRdWVyeSB9IGZyb20gJ0Bjb2RlbWlycm9yL3NlYXJjaCc7XG5pbXBvcnQgeyBDb21wYXJ0bWVudCwgRWRpdG9yU2VsZWN0aW9uLCB0eXBlIEV4dGVuc2lvbiB9IGZyb20gJ0Bjb2RlbWlycm9yL3N0YXRlJztcbmltcG9ydCB7IEVkaXRvclZpZXcsIHBhbmVscywgdHlwZSBQYW5lbCwgdHlwZSBWaWV3VXBkYXRlIH0gZnJvbSAnQGNvZGVtaXJyb3Ivdmlldyc7XG5pbXBvcnQgeyBmaW5kQWxsLCBtYXRjaEF0LCBtYXRjaEZyb20sIHBhdHRlcm5PZiwgc3RlcCwgdHlwZSBNYXRjaCB9IGZyb20gJy4vbWF0Y2gnO1xuaW1wb3J0IHsgRURHRSwgdHlwZSBQbGFjZSwgdHlwZSBSZXBvcnQgfSBmcm9tICcuL3BsYWNlJztcblxuLyoqIEhvbGRzLCBwZXIgZWRpdG9yLCB0aGUgZWxlbWVudCBpdHMgcGFuZWxzIGFyZSBkcmF3biBpbjogb3V0c2lkZSB0aGUgZWRpdG9yLCBzbyB0aGUgYmFyIGlzIGFib3ZlIHRoZSBub3RlJ3MgdGl0bGUgdG9vLiAqL1xuY29uc3QgcGFuZWxzSW4gPSBuZXcgQ29tcGFydG1lbnQoKTtcblxuZXhwb3J0IGZ1bmN0aW9uIGVkaXRvclNlYXJjaChwYW5lbEZvcjogKGNtOiBFZGl0b3JWaWV3KSA9PiBQYW5lbCB8IG51bGwpOiBFeHRlbnNpb24ge1xuICBjb25zdCBub25lID0gKGNtOiBFZGl0b3JWaWV3KTogUGFuZWwgPT4gKHsgZG9tOiBjbS5kb20ub3duZXJEb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKSwgdG9wOiB0cnVlIH0pO1xuICByZXR1cm4gW3NlYXJjaCh7IHRvcDogdHJ1ZSwgY3JlYXRlUGFuZWw6IChjbSkgPT4gcGFuZWxGb3IoY20pID8/IG5vbmUoY20pIH0pLCBwYW5lbHNJbi5vZihbXSldO1xufVxuXG5leHBvcnQgY2xhc3MgRWRpdGluZ1BsYWNlIGltcGxlbWVudHMgUGxhY2Uge1xuICBwcml2YXRlIGJhcjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSB3b3JkcyA9ICcnO1xuICBwcml2YXRlIGZyb20gPSAwO1xuICBwcml2YXRlIG1hdGNoZXM6IE1hdGNoW10gPSBbXTtcblxuICBjb25zdHJ1Y3Rvcihwcml2YXRlIGNtOiBFZGl0b3JWaWV3LCBwcml2YXRlIHJlcG9ydDogUmVwb3J0KSB7fVxuXG4gIC8qKiBUaGUgYmFyIGFzIENvZGVNaXJyb3IncyBwYW5lbCwgb3IgbnVsbCB3aGlsZSBpdCBpcyBub3Qgc2hvd24gaGVyZS4gKi9cbiAgcGFuZWwoKTogUGFuZWwgfCBudWxsIHtcbiAgICByZXR1cm4gdGhpcy5iYXIgJiYgeyBkb206IHRoaXMuYmFyLCB0b3A6IHRydWUsIHVwZGF0ZTogKHUpID0+IHRoaXMudXBkYXRlZCh1KSB9O1xuICB9XG5cbiAgbW91bnQoZnJhbWU6IEhUTUxFbGVtZW50LCBiYXI6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgdGhpcy5iYXIgPSBiYXI7XG4gICAgLy8gQW4gZWxlbWVudCBvZiBvdXIgb3duOiBDb2RlTWlycm9yIHB1dHMgaXRzIHRoZW1lJ3MgY2xhc3NlcyBvbiBpdCwgYW5kIHRob3NlIHdvdWxkIGtlZXAgYSBoaWRkZW4gZWRpdG9yIG9uIHNjcmVlbi5cbiAgICB0aGlzLmNtLmRvbS5wYXJlbnRFbGVtZW50IS5wcmVwZW5kKGZyYW1lKTtcbiAgICB0aGlzLmNtLmRpc3BhdGNoKHsgZWZmZWN0czogcGFuZWxzSW4ucmVjb25maWd1cmUocGFuZWxzKHsgdG9wQ29udGFpbmVyOiBmcmFtZSB9KSkgfSk7XG4gICAgb3BlblNlYXJjaFBhbmVsKHRoaXMuY20pO1xuICB9XG5cbiAgdW5tb3VudCgpOiB2b2lkIHtcbiAgICB0aGlzLmJhciA9IG51bGw7XG4gICAgdGhpcy5tYXRjaGVzID0gW107XG4gICAgdGhpcy53b3JkcyA9ICcnO1xuICAgIGlmIChzZWFyY2hQYW5lbE9wZW4odGhpcy5jbS5zdGF0ZSkpIGNsb3NlU2VhcmNoUGFuZWwodGhpcy5jbSk7XG4gICAgdGhpcy5jbS5kaXNwYXRjaCh7IGVmZmVjdHM6IFtzZXRTZWFyY2hRdWVyeS5vZihuZXcgU2VhcmNoUXVlcnkoeyBzZWFyY2g6ICcnIH0pKSwgcGFuZWxzSW4ucmVjb25maWd1cmUoW10pXSB9KTtcbiAgfVxuXG4gIHNlbGVjdGVkKCk6IHN0cmluZyB7XG4gICAgY29uc3QgeyBmcm9tLCB0byB9ID0gdGhpcy5jbS5zdGF0ZS5zZWxlY3Rpb24ubWFpbjtcbiAgICByZXR1cm4gdGhpcy5jbS5zdGF0ZS5zbGljZURvYyhmcm9tLCB0byk7XG4gIH1cblxuICBzdGFydCgpOiB2b2lkIHtcbiAgICBjb25zdCB7IGZyb20gfSA9IHRoaXMuY20uc3RhdGUuc2VsZWN0aW9uLm1haW47XG4gICAgdGhpcy5mcm9tID0gdGhpcy5vblNjcmVlbihmcm9tLCAwKSA/IGZyb20gOiB0aGlzLnRvcE9mU2NyZWVuKCk7XG4gIH1cblxuICBmaW5kKHdvcmRzOiBzdHJpbmcsIHN0aWxsID0gZmFsc2UpOiB2b2lkIHtcbiAgICB0aGlzLndvcmRzID0gd29yZHM7XG4gICAgdGhpcy5jbS5kaXNwYXRjaCh7IGVmZmVjdHM6IHNldFNlYXJjaFF1ZXJ5Lm9mKG5ldyBTZWFyY2hRdWVyeSh7IHNlYXJjaDogcGF0dGVybk9mKHdvcmRzKSwgcmVnZXhwOiB0cnVlIH0pKSB9KTtcbiAgICB0aGlzLnJlZnJlc2goKTtcbiAgICBjb25zdCBpID0gbWF0Y2hGcm9tKHRoaXMubWF0Y2hlcywgdGhpcy5mcm9tKTtcbiAgICBpZiAoaSA+PSAwKSB0aGlzLmdvKGksIHN0aWxsKTtcbiAgICBlbHNlIHRoaXMudGVsbCgpO1xuICB9XG5cbiAgc3RlcChkaXI6IDEgfCAtMSk6IHZvaWQge1xuICAgIGNvbnN0IHsgZnJvbSwgdG8gfSA9IHRoaXMuY20uc3RhdGUuc2VsZWN0aW9uLm1haW47XG4gICAgY29uc3QgaSA9IHN0ZXAodGhpcy5tYXRjaGVzLCB7IGZyb20sIHRvIH0sIGRpcik7XG4gICAgaWYgKGkgPCAwKSByZXR1cm47XG4gICAgdGhpcy5nbyhpKTtcbiAgICB0aGlzLmZyb20gPSB0aGlzLm1hdGNoZXNbaV0hLmZyb207XG4gIH1cblxuICBmb2N1cygpOiB2b2lkIHtcbiAgICB0aGlzLmNtLmZvY3VzKCk7XG4gIH1cblxuICBwcml2YXRlIGdvKGk6IG51bWJlciwgc3RpbGwgPSBmYWxzZSk6IHZvaWQge1xuICAgIGNvbnN0IHsgZnJvbSwgdG8gfSA9IHRoaXMubWF0Y2hlc1tpXSE7XG4gICAgY29uc3Qgc2VlID0gc3RpbGwgfHwgdGhpcy5vblNjcmVlbihmcm9tLCBFREdFKSA/IFtdIDogW0VkaXRvclZpZXcuc2Nyb2xsSW50b1ZpZXcoRWRpdG9yU2VsZWN0aW9uLnJhbmdlKGZyb20sIHRvKSwgeyB5OiAnY2VudGVyJyB9KV07XG4gICAgdGhpcy5jbS5kaXNwYXRjaCh7IHNlbGVjdGlvbjogeyBhbmNob3I6IGZyb20sIGhlYWQ6IHRvIH0sIGVmZmVjdHM6IHNlZSwgdXNlckV2ZW50OiAnc2VsZWN0LnNlYXJjaCcgfSk7XG4gICAgdGhpcy50ZWxsKCk7XG4gIH1cblxuICAvKiogVGhlIG5vdGUgd2FzIHdyaXR0ZW4gaW4sIG9yIHRoZSBjdXJzb3IgbW92ZWQuICovXG4gIHByaXZhdGUgdXBkYXRlZCh1OiBWaWV3VXBkYXRlKTogdm9pZCB7XG4gICAgaWYgKHUuZG9jQ2hhbmdlZCkge1xuICAgICAgdGhpcy5mcm9tID0gTWF0aC5taW4odS5jaGFuZ2VzLm1hcFBvcyh0aGlzLmZyb20pLCB1LnN0YXRlLmRvYy5sZW5ndGgpO1xuICAgICAgdGhpcy5yZWZyZXNoKCk7XG4gICAgfVxuICAgIGlmICh1LmRvY0NoYW5nZWQgfHwgdS5zZWxlY3Rpb25TZXQpIHRoaXMudGVsbCgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZWZyZXNoKCk6IHZvaWQge1xuICAgIHRoaXMubWF0Y2hlcyA9IGZpbmRBbGwodGhpcy5jbS5zdGF0ZS5kb2MudG9TdHJpbmcoKSwgdGhpcy53b3Jkcyk7XG4gIH1cblxuICBwcml2YXRlIHRlbGwoKTogdm9pZCB7XG4gICAgY29uc3QgeyBmcm9tLCB0byB9ID0gdGhpcy5jbS5zdGF0ZS5zZWxlY3Rpb24ubWFpbjtcbiAgICB0aGlzLnJlcG9ydCh0aGlzLm1hdGNoZXMubGVuZ3RoLCBtYXRjaEF0KHRoaXMubWF0Y2hlcywgZnJvbSwgdG8pKTtcbiAgfVxuXG4gIHByaXZhdGUgdG9wT2ZTY3JlZW4oKTogbnVtYmVyIHtcbiAgICBjb25zdCBib3ggPSB0aGlzLmNtLnNjcm9sbERPTS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICByZXR1cm4gdGhpcy5jbS5saW5lQmxvY2tBdEhlaWdodChib3gudG9wIC0gdGhpcy5jbS5kb2N1bWVudFRvcCkuZnJvbTtcbiAgfVxuXG4gIHByaXZhdGUgb25TY3JlZW4ocG9zOiBudW1iZXIsIGVkZ2U6IG51bWJlcik6IGJvb2xlYW4ge1xuICAgIGNvbnN0IGF0ID0gdGhpcy5jbS5jb29yZHNBdFBvcyhwb3MpO1xuICAgIGNvbnN0IGJveCA9IHRoaXMuY20uc2Nyb2xsRE9NLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIHJldHVybiAhIWF0ICYmIGF0LnRvcCA+PSBib3gudG9wICsgZWRnZSAmJiBhdC5ib3R0b20gPD0gYm94LmJvdHRvbSAtIGVkZ2U7XG4gIH1cbn1cbiIsICIvLyBGaW5kaW5nIHdvcmRzIGluIGEgdGV4dCwgYW5kIG1vdmluZyBiZXR3ZWVuIHRoZSBtYXRjaGVzLiBQbGFpbiBmdW5jdGlvbnMsIHVzZWQgZm9yIGVkaXRpbmcgYW5kIGZvciBSZWFkaW5nIHZpZXcgYWxpa2UuXG5cbmV4cG9ydCBpbnRlcmZhY2UgTWF0Y2gge1xuICBmcm9tOiBudW1iZXI7XG4gIHRvOiBudW1iZXI7XG59XG5cbi8qKiBUaGUgd29yZHMgYXMgYSBwYXR0ZXJuOiBldmVyeSBjaGFyYWN0ZXIgc3RhbmRzIGZvciBpdHNlbGYuICovXG5leHBvcnQgY29uc3QgcGF0dGVybk9mID0gKHF1ZXJ5OiBzdHJpbmcpOiBzdHJpbmcgPT4gcXVlcnkucmVwbGFjZSgvW1xcXFxeJC4qKz8oKVtcXF17fXwvXS9nLCAnXFxcXCQmJyk7XG5cbi8qKiBFdmVyeSBtYXRjaCwgaW4gb3JkZXIsIG5vdCBvdmVybGFwcGluZy4gQ2FwaXRhbCBsZXR0ZXJzIGFyZSBpZ25vcmVkLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGZpbmRBbGwodGV4dDogc3RyaW5nLCBxdWVyeTogc3RyaW5nKTogTWF0Y2hbXSB7XG4gIGlmICghcXVlcnkpIHJldHVybiBbXTtcbiAgY29uc3Qgb3V0OiBNYXRjaFtdID0gW107XG4gIC8vIE5vdCBgdG9Mb3dlckNhc2VgIG9uIGJvdGg6IHRoYXQgY2hhbmdlcyB0aGUgbGVuZ3RoIG9mIHNvbWUgbGV0dGVycywgYW5kIHRoZSBwbGFjZXMgYWZ0ZXIgdGhlbSB3b3VsZCBiZSBvZmYuXG4gIGZvciAoY29uc3QgbSBvZiB0ZXh0Lm1hdGNoQWxsKG5ldyBSZWdFeHAocGF0dGVybk9mKHF1ZXJ5KSwgJ2dpdScpKSkgb3V0LnB1c2goeyBmcm9tOiBtLmluZGV4LCB0bzogbS5pbmRleCArIG1bMF0ubGVuZ3RoIH0pO1xuICByZXR1cm4gb3V0O1xufVxuXG4vKiogVGhlIGZpcnN0IG1hdGNoIGF0IG9yIGFmdGVyIGEgcGxhY2UsIGVsc2UgdGhlIGZpcnN0IG9mIGFsbDogZmluZGluZyB3cmFwcyBhcm91bmQuIC0xIHdoZW4gdGhlcmUgYXJlIG5vbmUuICovXG5leHBvcnQgZnVuY3Rpb24gbWF0Y2hGcm9tKG1hdGNoZXM6IE1hdGNoW10sIHBsYWNlOiBudW1iZXIpOiBudW1iZXIge1xuICBsZXQgbG8gPSAwO1xuICBsZXQgaGkgPSBtYXRjaGVzLmxlbmd0aDtcbiAgd2hpbGUgKGxvIDwgaGkpIHtcbiAgICBjb25zdCBtaWQgPSAobG8gKyBoaSkgPj4gMTtcbiAgICBpZiAobWF0Y2hlc1ttaWRdIS5mcm9tIDwgcGxhY2UpIGxvID0gbWlkICsgMTtcbiAgICBlbHNlIGhpID0gbWlkO1xuICB9XG4gIHJldHVybiBtYXRjaGVzLmxlbmd0aCA/IGxvICUgbWF0Y2hlcy5sZW5ndGggOiAtMTtcbn1cblxuLyoqIFRoZSBtYXRjaCB0aGF0IGlzIGV4YWN0bHkgdGhpcyBzdHJldGNoIG9mIHRleHQsIG9yIC0xLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1hdGNoQXQobWF0Y2hlczogTWF0Y2hbXSwgZnJvbTogbnVtYmVyLCB0bzogbnVtYmVyKTogbnVtYmVyIHtcbiAgY29uc3QgaSA9IG1hdGNoRnJvbShtYXRjaGVzLCBmcm9tKTtcbiAgcmV0dXJuIGkgPj0gMCAmJiBtYXRjaGVzW2ldIS5mcm9tID09PSBmcm9tICYmIG1hdGNoZXNbaV0hLnRvID09PSB0byA/IGkgOiAtMTtcbn1cblxuLyoqIFRoZSBuZXh0IG1hdGNoIGFmdGVyIGEgc3RyZXRjaCBvZiB0ZXh0IChgZGlyYCAxKSwgb3IgdGhlIG9uZSBiZWZvcmUgaXQgKC0xKSwgd3JhcHBpbmcgYXJvdW5kLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHN0ZXAobWF0Y2hlczogTWF0Y2hbXSwgYXQ6IE1hdGNoLCBkaXI6IDEgfCAtMSk6IG51bWJlciB7XG4gIGlmICghbWF0Y2hlcy5sZW5ndGgpIHJldHVybiAtMTtcbiAgaWYgKGRpciA9PT0gMSkgcmV0dXJuIG1hdGNoRnJvbShtYXRjaGVzLCBhdC50byk7XG4gIGNvbnN0IGkgPSBtYXRjaEZyb20obWF0Y2hlcywgYXQuZnJvbSk7XG4gIC8vIGBtYXRjaEZyb21gIHdyYXBzIHRvIDAgd2hlbiBub3RoaW5nIGlzIGF0IG9yIGFmdGVyIHRoZSBwbGFjZTogdGhlbiB0aGUgbGFzdCBtYXRjaCBpcyB0aGUgb25lIGJlZm9yZSBpdC5cbiAgY29uc3QgYmVmb3JlID0gbWF0Y2hlc1tpXSEuZnJvbSA8IGF0LmZyb20gPyBtYXRjaGVzLmxlbmd0aCAtIDEgOiBpIC0gMTtcbiAgcmV0dXJuIChiZWZvcmUgKyBtYXRjaGVzLmxlbmd0aCkgJSBtYXRjaGVzLmxlbmd0aDtcbn1cblxuLyoqIFdoYXQgdGhlIGJhciBzYXlzOiBub3RoaW5nIGZvciBhbiBlbXB0eSBib3gsIGFuZCBcIjIgb2YgNFwiIHdoaWxlIG9uIGEgbWF0Y2guICovXG5leHBvcnQgZnVuY3Rpb24gY291bnRUZXh0KHF1ZXJ5OiBzdHJpbmcsIHRvdGFsOiBudW1iZXIsIGF0OiBudW1iZXIpOiBzdHJpbmcge1xuICBpZiAoIXF1ZXJ5KSByZXR1cm4gJyc7XG4gIGlmICghdG90YWwpIHJldHVybiAnTm8gbWF0Y2hlcyc7XG4gIGlmIChhdCA8IDApIHJldHVybiB0b3RhbCA9PT0gMSA/ICcxIG1hdGNoJyA6IGAke3RvdGFsfSBtYXRjaGVzYDtcbiAgcmV0dXJuIGAke2F0ICsgMX0gb2YgJHt0b3RhbH1gO1xufVxuXG4vKiogU2VsZWN0ZWQgdGV4dCB0aGUgYm94IGNhbiBzdGFydCB3aXRoOiBzb21lIHdvcmRzIG9uIG9uZSBsaW5lLiAqL1xuZXhwb3J0IGNvbnN0IHdvcmRzT2YgPSAoc2VsZWN0ZWQ6IHN0cmluZyk6IHN0cmluZyA9PiAoL1tcXHJcXG5dLy50ZXN0KHNlbGVjdGVkKSB8fCAhc2VsZWN0ZWQudHJpbSgpID8gJycgOiBzZWxlY3RlZCk7XG4iLCAiLyoqIFdoZXJlIHRoZSBiYXIgZmluZHM6IHRoZSBlZGl0b3IsIG9yIFJlYWRpbmcgdmlldy4gQm90aCBhbnN3ZXIgdGhlIHNhbWUgY2FsbHMsIHNvIHRoZSBiYXIgd29ya3MgdGhlIHNhbWUgaW4gZWFjaC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgUGxhY2Uge1xuICAvKiogU2hvd3MgdGhlIGJhciBoZXJlLCBpbiBpdHMgZnJhbWUgYXQgdGhlIHRvcCBvZiB0aGUgbm90ZS4gKi9cbiAgbW91bnQoZnJhbWU6IEhUTUxFbGVtZW50LCBiYXI6IEhUTUxFbGVtZW50KTogdm9pZDtcbiAgLyoqIFRha2VzIHRoZSBiYXIgYW5kIGV2ZXJ5IG1hcmsgYXdheS4gKi9cbiAgdW5tb3VudCgpOiB2b2lkO1xuICAvKiogVGhlIHNlbGVjdGVkIHRleHQsIGlmIGl0IGlzIGluIHRoZSBub3RlLiAqL1xuICBzZWxlY3RlZCgpOiBzdHJpbmc7XG4gIC8qKiBSZW1lbWJlcnMgd2hlcmUgdG8gbG9vayBmcm9tOiB0aGUgc2VsZWN0aW9uIHdoZW4gaXQgaXMgb24gc2NyZWVuLCBlbHNlIHRoZSB0b3Agb2Ygd2hhdCBpcyBvbiBzY3JlZW4uICovXG4gIHN0YXJ0KCk6IHZvaWQ7XG4gIC8qKiBNYXJrcyBldmVyeSBtYXRjaCBhbmQgZ29lcyB0byB0aGUgZmlyc3QgZnJvbSB0aGUgc3RhcnQuIGBzdGlsbGAgbGVhdmVzIHRoZSBub3RlIHdoZXJlIGl0IGlzIHNjcm9sbGVkLiAqL1xuICBmaW5kKHdvcmRzOiBzdHJpbmcsIHN0aWxsPzogYm9vbGVhbik6IHZvaWQ7XG4gIHN0ZXAoZGlyOiAxIHwgLTEpOiB2b2lkO1xuICBmb2N1cygpOiB2b2lkO1xufVxuXG4vKiogVG9sZCBhZnRlciBldmVyeSBjaGFuZ2U6IGhvdyBtYW55IG1hdGNoZXMgdGhlcmUgYXJlIGFuZCB3aGljaCBvbmUgeW91IGFyZSBvbiwgZnJvbSAwICgtMSBmb3Igbm9uZSkuICovXG5leHBvcnQgdHlwZSBSZXBvcnQgPSAodG90YWw6IG51bWJlciwgYXQ6IG51bWJlcikgPT4gdm9pZDtcblxuLyoqIEEgbWF0Y2ggY2xvc2VyIHRoYW4gdGhpcyB0byB0aGUgdG9wIG9yIGJvdHRvbSBlZGdlIGlzIG1vdmVkIHRvIHRoZSBtaWRkbGU6IHRoZSBiYXIgbWF5IGJlIG92ZXIgaXQuICovXG5leHBvcnQgY29uc3QgRURHRSA9IDU2O1xuIiwgIi8vIFRoZSBmaW5kIGJhcjogYSBib3gsIHRoZSBjb3VudCwgcHJldmlvdXMsIG5leHQgYW5kIGNsb3NlLiBUaGUgc2FtZSBlbGVtZW50IGlzIG1vdmVkIGJldHdlZW4gZWRpdGluZyBhbmQgUmVhZGluZyB2aWV3LlxuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgQmFyRXZlbnRzIHtcbiAgcXVlcnkod29yZHM6IHN0cmluZyk6IHZvaWQ7XG4gIHN0ZXAoZGlyOiAxIHwgLTEpOiB2b2lkO1xuICBjbG9zZSgpOiB2b2lkO1xufVxuXG5leHBvcnQgY2xhc3MgRmluZEJhciB7XG4gIC8qKiBMaWVzIGFjcm9zcyB0aGUgdG9wIG9mIHRoZSBub3RlIGFuZCBob2xkcyB0aGUgYmFyLiAqL1xuICByZWFkb25seSBmcmFtZTogSFRNTEVsZW1lbnQ7XG4gIHJlYWRvbmx5IGVsOiBIVE1MRWxlbWVudDtcbiAgcmVhZG9ubHkgaW5wdXQ6IEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHByaXZhdGUgY291bnQ6IFJldHVyblR5cGU8dHlwZW9mIHVpLnN0YXR1c1RleHQ+O1xuXG4gIGNvbnN0cnVjdG9yKGRvYzogRG9jdW1lbnQsIHByaXZhdGUgb246IEJhckV2ZW50cykge1xuICAgIHRoaXMuZnJhbWUgPSBkb2MuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgdGhpcy5mcmFtZS5jbGFzc05hbWUgPSAnZmluZC1iYXItZnJhbWUnO1xuICAgIHRoaXMuZWwgPSBkb2MuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgdGhpcy5lbC5jbGFzc05hbWUgPSAnZmluZC1iYXInO1xuICAgIHRoaXMuZWwuc2V0QXR0cmlidXRlKCdyb2xlJywgJ3NlYXJjaCcpO1xuICAgIHRoaXMuaW5wdXQgPSB1aS50ZXh0SW5wdXQodGhpcy5lbCwgeyBsYWJlbDogJ0ZpbmQgaW4gbm90ZScsIHBsYWNlaG9sZGVyOiAnRmluZCBpbiBub3RlJywgb25JbnB1dDogKHdvcmRzKSA9PiBvbi5xdWVyeSh3b3JkcykgfSk7XG4gICAgdGhpcy5pbnB1dC5zcGVsbGNoZWNrID0gZmFsc2U7XG4gICAgdGhpcy5jb3VudCA9IHVpLnN0YXR1c1RleHQodGhpcy5lbCwgJycpO1xuICAgIHRoaXMuY291bnQuY2xhc3NMaXN0LmFkZCgnZmluZC1iYXItY291bnQnKTtcbiAgICB0aGlzLmNvdW50LnNldEF0dHJpYnV0ZSgnYXJpYS1saXZlJywgJ3BvbGl0ZScpO1xuICAgIHVpLmJ1dHRvbih0aGlzLmVsLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ2NoZXZyb24tdXAnLCBsYWJlbDogJ1ByZXZpb3VzIG1hdGNoJywgb25DbGljazogKCkgPT4gb24uc3RlcCgtMSkgfSk7XG4gICAgdWkuYnV0dG9uKHRoaXMuZWwsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiAnY2hldnJvbi1kb3duJywgbGFiZWw6ICdOZXh0IG1hdGNoJywgb25DbGljazogKCkgPT4gb24uc3RlcCgxKSB9KTtcbiAgICB1aS5idXR0b24odGhpcy5lbCwgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICd4JywgbGFiZWw6ICdDbG9zZScsIG9uQ2xpY2s6ICgpID0+IG9uLmNsb3NlKCkgfSk7XG4gICAgdGhpcy5lbC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHRoaXMua2V5KGUpKTtcbiAgfVxuXG4gIHByaXZhdGUga2V5KGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkIHtcbiAgICBpZiAoZS5pc0NvbXBvc2luZykgcmV0dXJuO1xuICAgIGlmIChlLmtleSA9PT0gJ0VzY2FwZScpIHRoaXMub24uY2xvc2UoKTtcbiAgICBlbHNlIGlmIChlLmtleSA9PT0gJ0VudGVyJyAmJiBlLnRhcmdldCA9PT0gdGhpcy5pbnB1dCkge1xuICAgICAgdGhpcy5vbi5zdGVwKGUuc2hpZnRLZXkgPyAtMSA6IDEpO1xuICAgIH0gZWxzZSByZXR1cm47XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gIH1cblxuICBzZXRXb3Jkcyh3b3Jkczogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5pbnB1dC52YWx1ZSA9IHdvcmRzO1xuICB9XG5cbiAgc2V0Q291bnQodGV4dDogc3RyaW5nKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuY291bnQudGV4dENvbnRlbnQgIT09IHRleHQpIHRoaXMuY291bnQudGV4dENvbnRlbnQgPSB0ZXh0O1xuICB9XG5cbiAgZm9jdXMoKTogdm9pZCB7XG4gICAgdGhpcy5pbnB1dC5mb2N1cygpO1xuICAgIHRoaXMuaW5wdXQuc2VsZWN0KCk7XG4gIH1cblxuICBnZXQgZm9jdXNlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5lbC5jb250YWlucyh0aGlzLmVsLm93bmVyRG9jdW1lbnQuYWN0aXZlRWxlbWVudCk7XG4gIH1cbn1cbiIsICIvLyBNYXJrcyBvbiBhIGRyYXduIG5vdGUuIFRoZSBtYXRjaGVzIHVzZSB0aGUgYnJvd3NlcidzIG93biBoaWdobGlnaHRzLCB3aGljaCBsZWF2ZSB0aGUgcGFnZSdzIGVsZW1lbnRzIGFsb25lLlxuLy8gQSBoaWdobGlnaHQgY2Fubm90IGhhdmUgYW4gb3V0bGluZSwgc28gdGhlIHJpbmcgYXJvdW5kIHRoZSBtYXRjaCB5b3UgYXJlIG9uIGlzIGRyYXduIG92ZXIgdGhlIHBhZ2UuXG5cbmNvbnN0IE5BTUUgPSAnZmluZC1iYXInO1xudHlwZSBXaW4gPSBXaW5kb3cgJiB0eXBlb2YgZ2xvYmFsVGhpcztcblxuZXhwb3J0IGNsYXNzIFBhZ2VNYXJrcyB7XG4gIHJlYWRvbmx5IHJpbmc6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG1pbmU6IFN0YXRpY1JhbmdlW10gPSBbXTtcbiAgcHJpdmF0ZSB3aW46IFdpbiB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgcm9vdDogSFRNTEVsZW1lbnQpIHtcbiAgICB0aGlzLnJpbmcgPSByb290Lm93bmVyRG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgdGhpcy5yaW5nLmNsYXNzTmFtZSA9ICdmaW5kLWJhci1yaW5nJztcbiAgICB0aGlzLnJpbmcuc2V0QXR0cmlidXRlKCdhcmlhLWhpZGRlbicsICd0cnVlJyk7XG4gIH1cblxuICAvKiogT25lIGhpZ2hsaWdodCBwZXIgd2luZG93LCBzaGFyZWQgYnkgZXZlcnkgbm90ZSB0aGF0IGlzIHNlYXJjaGVkIGluIGl0LiAqL1xuICBzaG93KHJhbmdlczogU3RhdGljUmFuZ2VbXSk6IHZvaWQge1xuICAgIHRoaXMuY2xlYXJSYW5nZXMoKTtcbiAgICBpZiAoIXJhbmdlcy5sZW5ndGgpIHJldHVybjtcbiAgICB0aGlzLndpbiA9IHRoaXMucm9vdC5vd25lckRvY3VtZW50LmRlZmF1bHRWaWV3IGFzIFdpbjtcbiAgICBjb25zdCB7IGhpZ2hsaWdodHMgfSA9IHRoaXMud2luLkNTUztcbiAgICBjb25zdCBoaWdobGlnaHQgPSBoaWdobGlnaHRzLmdldChOQU1FKSA/PyBuZXcgdGhpcy53aW4uSGlnaGxpZ2h0KCk7XG4gICAgLy8gT2ZmIHRoZSBwYWdlIHdoaWxlIGl0IGZpbGxzOiBvbiBpdCwgZXZlcnkgcmFuZ2UgYWRkZWQgaXMgd29ya2VkIG91dCBieSBpdHNlbGYuXG4gICAgaGlnaGxpZ2h0cy5kZWxldGUoTkFNRSk7XG4gICAgZm9yIChjb25zdCByYW5nZSBvZiByYW5nZXMpIGhpZ2hsaWdodC5hZGQocmFuZ2UpO1xuICAgIGhpZ2hsaWdodHMuc2V0KE5BTUUsIGhpZ2hsaWdodCk7XG4gICAgdGhpcy5taW5lID0gcmFuZ2VzO1xuICB9XG5cbiAgcHJpdmF0ZSBjbGVhclJhbmdlcygpOiB2b2lkIHtcbiAgICBjb25zdCBoaWdobGlnaHRzID0gdGhpcy53aW4/LkNTUy5oaWdobGlnaHRzO1xuICAgIGNvbnN0IGhpZ2hsaWdodCA9IGhpZ2hsaWdodHM/LmdldChOQU1FKTtcbiAgICBpZiAoIWhpZ2hsaWdodCB8fCAhdGhpcy5taW5lLmxlbmd0aCkgcmV0dXJuO1xuICAgIGhpZ2hsaWdodHMhLmRlbGV0ZShOQU1FKTtcbiAgICBmb3IgKGNvbnN0IHJhbmdlIG9mIHRoaXMubWluZSkgaGlnaGxpZ2h0LmRlbGV0ZShyYW5nZSk7XG4gICAgaWYgKGhpZ2hsaWdodC5zaXplKSBoaWdobGlnaHRzIS5zZXQoTkFNRSwgaGlnaGxpZ2h0KTtcbiAgICB0aGlzLm1pbmUgPSBbXTtcbiAgfVxuXG4gIC8qKiBPbmUgYm94IHBlciBsaW5lIHRoZSBtYXRjaCBpcyBvbi4gKi9cbiAgY2lyY2xlKHJhbmdlOiBSYW5nZSB8IG51bGwpOiB2b2lkIHtcbiAgICAvLyBFdmVyeXRoaW5nIGlzIG1lYXN1cmVkIGJlZm9yZSBhbnl0aGluZyBpcyBjaGFuZ2VkOiBhIGxvbmcgbm90ZSB0YWtlcyBhIHdoaWxlIHRvIGxheSBvdXQuXG4gICAgY29uc3QgeyBsZWZ0LCB0b3AgfSA9IHRoaXMucm9vdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCBbeCwgeV0gPSBbbGVmdCAtIHRoaXMucm9vdC5zY3JvbGxMZWZ0LCB0b3AgLSB0aGlzLnJvb3Quc2Nyb2xsVG9wXTtcbiAgICBjb25zdCBsaW5lcyA9IHJhbmdlID8gbGluZXNPZihyYW5nZSkgOiBbXTtcbiAgICB0aGlzLnJpbmcucmVwbGFjZUNoaWxkcmVuKCk7XG4gICAgaWYgKCFyYW5nZSkgcmV0dXJuIHZvaWQgdGhpcy5yaW5nLnJlbW92ZSgpO1xuICAgIGlmICh0aGlzLnJpbmcucGFyZW50RWxlbWVudCAhPT0gdGhpcy5yb290KSB0aGlzLnJvb3QuYXBwZW5kQ2hpbGQodGhpcy5yaW5nKTtcbiAgICBmb3IgKGNvbnN0IGxpbmUgb2YgbGluZXMpIHtcbiAgICAgIGNvbnN0IGJveCA9IHRoaXMucmluZy5vd25lckRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgYm94LnN0eWxlLmxlZnQgPSBgJHtsaW5lLmxlZnQgLSB4fXB4YDtcbiAgICAgIGJveC5zdHlsZS50b3AgPSBgJHtsaW5lLnRvcCAtIHl9cHhgO1xuICAgICAgYm94LnN0eWxlLndpZHRoID0gYCR7bGluZS5yaWdodCAtIGxpbmUubGVmdH1weGA7XG4gICAgICBib3guc3R5bGUuaGVpZ2h0ID0gYCR7bGluZS5ib3R0b20gLSBsaW5lLnRvcH1weGA7XG4gICAgICB0aGlzLnJpbmcuYXBwZW5kQ2hpbGQoYm94KTtcbiAgICB9XG4gIH1cblxuICBjbGVhcigpOiB2b2lkIHtcbiAgICB0aGlzLmNsZWFyUmFuZ2VzKCk7XG4gICAgdGhpcy5jaXJjbGUobnVsbCk7XG4gIH1cbn1cblxuLyoqIEEgbWF0Y2ggb3ZlciBib2xkIGFuZCBwbGFpbiB0ZXh0IGlzIHNldmVyYWwgYm94ZXMgc2lkZSBieSBzaWRlOiBvbmUgcGVyIGxpbmUuICovXG5mdW5jdGlvbiBsaW5lc09mKHJhbmdlOiBSYW5nZSk6IHsgbGVmdDogbnVtYmVyOyByaWdodDogbnVtYmVyOyB0b3A6IG51bWJlcjsgYm90dG9tOiBudW1iZXIgfVtdIHtcbiAgY29uc3QgbGluZXM6IHsgbGVmdDogbnVtYmVyOyByaWdodDogbnVtYmVyOyB0b3A6IG51bWJlcjsgYm90dG9tOiBudW1iZXIgfVtdID0gW107XG4gIGZvciAoY29uc3QgeyBsZWZ0LCByaWdodCwgdG9wLCBib3R0b20sIHdpZHRoIH0gb2YgQXJyYXkuZnJvbShyYW5nZS5nZXRDbGllbnRSZWN0cygpKSkge1xuICAgIGlmICghd2lkdGgpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGxhc3QgPSBsaW5lcy5hdCgtMSk7XG4gICAgaWYgKGxhc3QgJiYgdG9wIDwgbGFzdC5ib3R0b20gJiYgYm90dG9tID4gbGFzdC50b3AgJiYgbGVmdCA+PSBsYXN0LmxlZnQpIHtcbiAgICAgIGxhc3QucmlnaHQgPSBNYXRoLm1heChsYXN0LnJpZ2h0LCByaWdodCk7XG4gICAgICBsYXN0LnRvcCA9IE1hdGgubWluKGxhc3QudG9wLCB0b3ApO1xuICAgICAgbGFzdC5ib3R0b20gPSBNYXRoLm1heChsYXN0LmJvdHRvbSwgYm90dG9tKTtcbiAgICB9IGVsc2UgbGluZXMucHVzaCh7IGxlZnQsIHJpZ2h0LCB0b3AsIGJvdHRvbSB9KTtcbiAgfVxuICByZXR1cm4gbGluZXM7XG59XG4iLCAiLy8gVGhlIHRleHQgb2YgYSBkcmF3biBub3RlIGFzIG9uZSBzdHJpbmcsIGFuZCB0aGUgd2F5IGJhY2sgZnJvbSBhIHBsYWNlIGluIGl0IHRvIHRoZSBwYWdlLlxuaW1wb3J0IHR5cGUgeyBNYXRjaCB9IGZyb20gJy4vbWF0Y2gnO1xuXG4vKiogVGV4dCBpbiB0aGVzZSBydW5zIG9uIGZyb20gdGhlIHRleHQgYXJvdW5kIGl0LCBzbyBcIioqb2ZmKipsaW5lXCIgaXMgb25lIHdvcmQuIEFueXRoaW5nIGVsc2Ugc3RhcnRzIGEgbmV3IGxpbmUuICovXG5jb25zdCBJTkxJTkUgPSBuZXcgU2V0KFsnQScsICdBQkJSJywgJ0InLCAnQkRJJywgJ0JETycsICdDSVRFJywgJ0NPREUnLCAnREVMJywgJ0RGTicsICdFTScsICdGT05UJywgJ0knLCAnSU5TJywgJ0tCRCcsICdNQVJLJywgJ1EnLCAnUycsICdTQU1QJywgJ1NNQUxMJywgJ1NQQU4nLCAnU1RST05HJywgJ1NVQicsICdTVVAnLCAnVScsICdWQVInXSk7XG5jb25zdCBTS0lQID0gJ3NjcmlwdCwgc3R5bGUsIGJ1dHRvbiwgdGV4dGFyZWEsIHNlbGVjdCwgLmZpbmQtYmFyLXJpbmcnO1xuXG5pbnRlcmZhY2UgUGllY2Uge1xuICBub2RlOiBUZXh0O1xuICBmcm9tOiBudW1iZXI7XG59XG5cbmV4cG9ydCBjbGFzcyBQYWdlVGV4dCB7XG4gIHJlYWRvbmx5IHRleHQ6IHN0cmluZztcbiAgcHJpdmF0ZSBwaWVjZXM6IFBpZWNlW10gPSBbXTtcblxuICBjb25zdHJ1Y3Rvcihwcml2YXRlIHJvb3Q6IEhUTUxFbGVtZW50KSB7XG4gICAgY29uc3Qgc2VlbiA9IG5ldyBNYXA8RWxlbWVudCwgeyBibG9jazogRWxlbWVudDsgc2hvd246IGJvb2xlYW4gfT4oKTtcbiAgICBjb25zdCBhYm91dCA9IChlbDogRWxlbWVudCkgPT4ge1xuICAgICAgbGV0IGtub3duID0gc2Vlbi5nZXQoZWwpO1xuICAgICAgaWYgKCFrbm93bikge1xuICAgICAgICBsZXQgYmxvY2sgPSBlbDtcbiAgICAgICAgd2hpbGUgKGJsb2NrICE9PSByb290ICYmIElOTElORS5oYXMoYmxvY2sudGFnTmFtZSkgJiYgYmxvY2sucGFyZW50RWxlbWVudCkgYmxvY2sgPSBibG9jay5wYXJlbnRFbGVtZW50O1xuICAgICAgICBrbm93biA9IHsgYmxvY2ssIHNob3duOiAhZWwuY2xvc2VzdChTS0lQKSAmJiBlbC5jaGVja1Zpc2liaWxpdHkoeyB2aXNpYmlsaXR5UHJvcGVydHk6IHRydWUgfSkgfTtcbiAgICAgICAgc2Vlbi5zZXQoZWwsIGtub3duKTtcbiAgICAgIH1cbiAgICAgIHJldHVybiBrbm93bjtcbiAgICB9O1xuICAgIGNvbnN0IHdhbGtlciA9IHJvb3Qub3duZXJEb2N1bWVudC5jcmVhdGVUcmVlV2Fsa2VyKHJvb3QsIE5vZGVGaWx0ZXIuU0hPV19URVhUIHwgTm9kZUZpbHRlci5TSE9XX0VMRU1FTlQpO1xuICAgIGNvbnN0IHBhcnRzOiBzdHJpbmdbXSA9IFtdO1xuICAgIGxldCBsZW5ndGggPSAwO1xuICAgIGxldCBibG9jazogRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICAgIGZvciAobGV0IG5vZGUgPSB3YWxrZXIubmV4dE5vZGUoKTsgbm9kZTsgbm9kZSA9IHdhbGtlci5uZXh0Tm9kZSgpKSB7XG4gICAgICBpZiAobm9kZS5ub2RlVHlwZSAhPT0gTm9kZS5URVhUX05PREUpIHtcbiAgICAgICAgLy8gQSBsaW5lIGJyZWFrLCBhIHBpY3R1cmUgb3IgYSBuZXcgYmxvY2sgaW4gYmV0d2VlbiBlbmRzIHRoZSBydW4uXG4gICAgICAgIGlmICghSU5MSU5FLmhhcygobm9kZSBhcyBFbGVtZW50KS50YWdOYW1lKSkgYmxvY2sgPSBudWxsO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHsgYmxvY2s6IGl0cywgc2hvd24gfSA9IGFib3V0KG5vZGUucGFyZW50RWxlbWVudCEpO1xuICAgICAgaWYgKCFzaG93biB8fCAhKG5vZGUgYXMgVGV4dCkuZGF0YSkgY29udGludWU7XG4gICAgICBpZiAoaXRzICE9PSBibG9jayAmJiBsZW5ndGgpIHtcbiAgICAgICAgcGFydHMucHVzaCgnXFxuJyk7XG4gICAgICAgIGxlbmd0aCsrO1xuICAgICAgfVxuICAgICAgYmxvY2sgPSBpdHM7XG4gICAgICB0aGlzLnBpZWNlcy5wdXNoKHsgbm9kZTogbm9kZSBhcyBUZXh0LCBmcm9tOiBsZW5ndGggfSk7XG4gICAgICAvLyBPbmUgZm9yIG9uZSwgc28gcGxhY2VzIHN0YXkgcmlnaHQ6IGEgbGluZSBicmVhayBpbiB0aGUgbWFya2Rvd24gaXMgZHJhd24gYXMgYSBzcGFjZS5cbiAgICAgIGNvbnN0IHByZSA9IGl0cy5jbG9zZXN0KCdwcmUnKTtcbiAgICAgIGNvbnN0IGRhdGEgPSAobm9kZSBhcyBUZXh0KS5kYXRhO1xuICAgICAgcGFydHMucHVzaChwcmUgPyBkYXRhIDogZGF0YS5yZXBsYWNlKC9cXHMvZywgJyAnKSk7XG4gICAgICBsZW5ndGggKz0gZGF0YS5sZW5ndGg7XG4gICAgfVxuICAgIHRoaXMudGV4dCA9IHBhcnRzLmpvaW4oJycpO1xuICB9XG5cbiAgcHJpdmF0ZSBwaWVjZUF0KHBsYWNlOiBudW1iZXIpOiBudW1iZXIge1xuICAgIGxldCBsbyA9IDA7XG4gICAgbGV0IGhpID0gdGhpcy5waWVjZXMubGVuZ3RoIC0gMTtcbiAgICB3aGlsZSAobG8gPCBoaSkge1xuICAgICAgY29uc3QgbWlkID0gKGxvICsgaGkgKyAxKSA+PiAxO1xuICAgICAgaWYgKHRoaXMucGllY2VzW21pZF0hLmZyb20gPD0gcGxhY2UpIGxvID0gbWlkO1xuICAgICAgZWxzZSBoaSA9IG1pZCAtIDE7XG4gICAgfVxuICAgIHJldHVybiBsbztcbiAgfVxuXG4gIHByaXZhdGUgZW5kcyhtOiBNYXRjaCk6IFN0YXRpY1JhbmdlSW5pdCB7XG4gICAgY29uc3QgYSA9IHRoaXMucGllY2VzW3RoaXMucGllY2VBdChtLmZyb20pXSE7XG4gICAgY29uc3QgYiA9IHRoaXMucGllY2VzW3RoaXMucGllY2VBdChtLnRvIC0gMSldITtcbiAgICByZXR1cm4geyBzdGFydENvbnRhaW5lcjogYS5ub2RlLCBzdGFydE9mZnNldDogbS5mcm9tIC0gYS5mcm9tLCBlbmRDb250YWluZXI6IGIubm9kZSwgZW5kT2Zmc2V0OiBtLnRvIC0gYi5mcm9tIH07XG4gIH1cblxuICAvKiogQSByYW5nZSB0aGF0IGNvc3RzIGxpdHRsZTogYSBjb21tb24gbGV0dGVyIGhhcyB0aG91c2FuZHMgb2YgbWF0Y2hlcy4gKi9cbiAgbWFyayhtOiBNYXRjaCk6IFN0YXRpY1JhbmdlIHtcbiAgICByZXR1cm4gbmV3IFN0YXRpY1JhbmdlKHRoaXMuZW5kcyhtKSk7XG4gIH1cblxuICByYW5nZShtOiBNYXRjaCk6IFJhbmdlIHtcbiAgICBjb25zdCBhdCA9IHRoaXMuZW5kcyhtKTtcbiAgICBjb25zdCByYW5nZSA9IHRoaXMucm9vdC5vd25lckRvY3VtZW50LmNyZWF0ZVJhbmdlKCk7XG4gICAgcmFuZ2Uuc2V0U3RhcnQoYXQuc3RhcnRDb250YWluZXIsIGF0LnN0YXJ0T2Zmc2V0KTtcbiAgICByYW5nZS5zZXRFbmQoYXQuZW5kQ29udGFpbmVyLCBhdC5lbmRPZmZzZXQpO1xuICAgIHJldHVybiByYW5nZTtcbiAgfVxuXG4gIC8qKiBUaGUgcGxhY2UgaW4gdGhlIHRleHQgb2YgYSBwb2ludCBvZiB0aGUgcGFnZSwgc3VjaCBhcyB0aGUgc3RhcnQgb2YgdGhlIHNlbGVjdGlvbi4gKi9cbiAgcGxhY2VPZihub2RlOiBOb2RlLCBvZmZzZXQ6IG51bWJlcik6IG51bWJlciB7XG4gICAgY29uc3QgcGllY2UgPSB0aGlzLnBpZWNlcy5maW5kKChwKSA9PiBwLm5vZGUgPT09IG5vZGUpO1xuICAgIGlmIChwaWVjZSkgcmV0dXJuIHBpZWNlLmZyb20gKyBvZmZzZXQ7XG4gICAgY29uc3QgbmV4dCA9IHRoaXMucGllY2VzLmZpbmQoKHApID0+IG5vZGUuY29tcGFyZURvY3VtZW50UG9zaXRpb24ocC5ub2RlKSAmIE5vZGUuRE9DVU1FTlRfUE9TSVRJT05fRk9MTE9XSU5HKTtcbiAgICByZXR1cm4gbmV4dCA/IG5leHQuZnJvbSA6IDA7XG4gIH1cblxuICAvKiogVGhlIHBsYWNlIG9mIHRoZSBmaXJzdCB0ZXh0IGF0IG9yIGJlbG93IGEgaGVpZ2h0IG9uIHRoZSBzY3JlZW4uICovXG4gIHBsYWNlQmVsb3codG9wOiBudW1iZXIpOiBudW1iZXIge1xuICAgIGNvbnN0IHJhbmdlID0gdGhpcy5yb290Lm93bmVyRG9jdW1lbnQuY3JlYXRlUmFuZ2UoKTtcbiAgICBjb25zdCBhYm92ZSA9IChpOiBudW1iZXIpOiBib29sZWFuID0+IHtcbiAgICAgIC8vIFNwYWNlIGJldHdlZW4gYmxvY2tzIHRha2VzIG5vIHJvb20gb24gdGhlIHBhZ2U6IGFzayB0aGUgdGV4dCBhZnRlciBpdC5cbiAgICAgIGZvciAoOyBpIDwgdGhpcy5waWVjZXMubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgcmFuZ2Uuc2VsZWN0Tm9kZUNvbnRlbnRzKHRoaXMucGllY2VzW2ldIS5ub2RlKTtcbiAgICAgICAgY29uc3QgYm94ID0gcmFuZ2UuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICAgIGlmIChib3guaGVpZ2h0KSByZXR1cm4gYm94LmJvdHRvbSA8PSB0b3A7XG4gICAgICB9XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfTtcbiAgICBsZXQgbG8gPSAwO1xuICAgIGxldCBoaSA9IHRoaXMucGllY2VzLmxlbmd0aDtcbiAgICB3aGlsZSAobG8gPCBoaSkge1xuICAgICAgY29uc3QgbWlkID0gKGxvICsgaGkpID4+IDE7XG4gICAgICBpZiAoYWJvdmUobWlkKSkgbG8gPSBtaWQgKyAxO1xuICAgICAgZWxzZSBoaSA9IG1pZDtcbiAgICB9XG4gICAgcmV0dXJuIHRoaXMucGllY2VzW2xvXT8uZnJvbSA/PyAwO1xuICB9XG59XG4iLCAiLy8gRmluZGluZyBpbiBSZWFkaW5nIHZpZXc6IG92ZXIgdGhlIHRleHQgeW91IHNlZSwgZm91bmQgYWdhaW4gd2hlbiB0aGUgbm90ZSBpcyBkcmF3biBhZ2Fpbi5cbmltcG9ydCB7IFBhZ2VNYXJrcyB9IGZyb20gJy4vbWFya3MnO1xuaW1wb3J0IHsgZmluZEFsbCwgbWF0Y2hGcm9tLCBzdGVwLCB0eXBlIE1hdGNoIH0gZnJvbSAnLi9tYXRjaCc7XG5pbXBvcnQgeyBQYWdlVGV4dCB9IGZyb20gJy4vcGFnZS10ZXh0JztcbmltcG9ydCB7IEVER0UsIHR5cGUgUGxhY2UsIHR5cGUgUmVwb3J0IH0gZnJvbSAnLi9wbGFjZSc7XG5cbi8qKiBBIG5vdGUgaXMgZHJhd24gaW4gbWFueSBzbWFsbCBjaGFuZ2VzOiB3YWl0IGZvciBhIHBhdXNlLiAqL1xuY29uc3QgU0VUVExFX01TID0gODA7XG5cbmV4cG9ydCBjbGFzcyBSZWFkaW5nUGxhY2UgaW1wbGVtZW50cyBQbGFjZSB7XG4gIHByaXZhdGUgcGFnZTogUGFnZVRleHQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBtYXJrczogUGFnZU1hcmtzO1xuICBwcml2YXRlIHdvcmRzID0gJyc7XG4gIHByaXZhdGUgZnJvbSA9IDA7XG4gIHByaXZhdGUgbWF0Y2hlczogTWF0Y2hbXSA9IFtdO1xuICBwcml2YXRlIGF0ID0gLTE7XG4gIHByaXZhdGUgcmVkcmF3bjogTXV0YXRpb25PYnNlcnZlcjtcbiAgcHJpdmF0ZSByZXNpemVkOiBSZXNpemVPYnNlcnZlcjtcbiAgcHJpdmF0ZSB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0VGltZW91dD4gfCB1bmRlZmluZWQ7XG4gIHByaXZhdGUgb25TY3JvbGwgPSAoZTogRXZlbnQpOiB2b2lkID0+IHtcbiAgICAvLyBBIHdpZGUgdGFibGUgdGhhdCBzY3JvbGxzIGJ5IGl0c2VsZiBtb3ZlcyB0aGUgbWF0Y2ggdW5kZXIgaXRzIHJpbmcuXG4gICAgaWYgKGUudGFyZ2V0ICE9PSB0aGlzLnJvb3QpIHRoaXMuY2lyY2xlKCk7XG4gIH07XG5cbiAgLyoqIGByb290YCBpcyB0aGUgc2Nyb2xsZXIgdGhlIG5vdGUgaXMgZHJhd24gaW47IHRoZSBiYXIgZ29lcyBpbiB0aGUgZnJhbWUgYXJvdW5kIGl0LiAqL1xuICBjb25zdHJ1Y3Rvcihwcml2YXRlIHJvb3Q6IEhUTUxFbGVtZW50LCBwcml2YXRlIHJlcG9ydDogUmVwb3J0KSB7XG4gICAgdGhpcy5tYXJrcyA9IG5ldyBQYWdlTWFya3Mocm9vdCk7XG4gICAgY29uc3QgeyByaW5nIH0gPSB0aGlzLm1hcmtzO1xuICAgIHRoaXMucmVkcmF3biA9IG5ldyBNdXRhdGlvbk9ic2VydmVyKChhbGwpID0+IHtcbiAgICAgIGNvbnN0IG93biA9IChub2RlczogTm9kZUxpc3QpOiBib29sZWFuID0+IEFycmF5LmZyb20obm9kZXMpLmV2ZXJ5KChuKSA9PiBuID09PSByaW5nKTtcbiAgICAgIGlmIChhbGwuZXZlcnkoKG0pID0+IHJpbmcuY29udGFpbnMobS50YXJnZXQpIHx8IChtLnR5cGUgPT09ICdjaGlsZExpc3QnICYmIG93bihtLmFkZGVkTm9kZXMpICYmIG93bihtLnJlbW92ZWROb2RlcykpKSkgcmV0dXJuO1xuICAgICAgY2xlYXJUaW1lb3V0KHRoaXMudGltZXIpO1xuICAgICAgdGhpcy50aW1lciA9IHNldFRpbWVvdXQoKCkgPT4gdGhpcy5hZ2FpbigpLCBTRVRUTEVfTVMpO1xuICAgIH0pO1xuICAgIHRoaXMucmVzaXplZCA9IG5ldyBSZXNpemVPYnNlcnZlcigoKSA9PiB7XG4gICAgICAvLyBOb3RoaW5nIGlzIHZpc2libGUgaW4gYSB0YWIgYXQgdGhlIGJhY2s6IGxvb2sgd2hlbiBpdCBpcyBzaG93bi5cbiAgICAgIGlmICh0aGlzLnBhZ2UpIHRoaXMuY2lyY2xlKCk7XG4gICAgICBlbHNlIHRoaXMuYWdhaW4oKTtcbiAgICB9KTtcbiAgfVxuXG4gIG1vdW50KGZyYW1lOiBIVE1MRWxlbWVudCwgYmFyOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGZyYW1lLnJlcGxhY2VDaGlsZHJlbihiYXIpO1xuICAgIHRoaXMucm9vdC5wYXJlbnRFbGVtZW50IS5wcmVwZW5kKGZyYW1lKTtcbiAgICB0aGlzLnJlZHJhd24ub2JzZXJ2ZSh0aGlzLnJvb3QsIHsgY2hpbGRMaXN0OiB0cnVlLCBzdWJ0cmVlOiB0cnVlLCBjaGFyYWN0ZXJEYXRhOiB0cnVlLCBhdHRyaWJ1dGVzOiB0cnVlLCBhdHRyaWJ1dGVGaWx0ZXI6IFsnY2xhc3MnLCAnc3R5bGUnLCAnb3BlbicsICdoaWRkZW4nXSB9KTtcbiAgICB0aGlzLndhdGNoU2l6ZSgpO1xuICAgIHRoaXMucm9vdC5hZGRFdmVudExpc3RlbmVyKCdzY3JvbGwnLCB0aGlzLm9uU2Nyb2xsLCB7IGNhcHR1cmU6IHRydWUsIHBhc3NpdmU6IHRydWUgfSk7XG4gIH1cblxuICB1bm1vdW50KCk6IHZvaWQge1xuICAgIGNsZWFyVGltZW91dCh0aGlzLnRpbWVyKTtcbiAgICB0aGlzLnJlZHJhd24uZGlzY29ubmVjdCgpO1xuICAgIHRoaXMucmVzaXplZC5kaXNjb25uZWN0KCk7XG4gICAgdGhpcy5yb290LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsIHRoaXMub25TY3JvbGwsIHsgY2FwdHVyZTogdHJ1ZSB9KTtcbiAgICB0aGlzLm1hcmtzLmNsZWFyKCk7XG4gICAgdGhpcy5wYWdlID0gbnVsbDtcbiAgICB0aGlzLm1hdGNoZXMgPSBbXTtcbiAgICB0aGlzLndvcmRzID0gJyc7XG4gIH1cblxuICBzZWxlY3RlZCgpOiBzdHJpbmcge1xuICAgIHJldHVybiB0aGlzLnNlbGVjdGlvbigpPy50b1N0cmluZygpID8/ICcnO1xuICB9XG5cbiAgc3RhcnQoKTogdm9pZCB7XG4gICAgY29uc3QgcGFnZSA9IHRoaXMucmVhZCgpO1xuICAgIGlmICghcGFnZSkgcmV0dXJuO1xuICAgIGNvbnN0IGJveCA9IHRoaXMucm9vdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCBzZWxlY3RlZCA9IHRoaXMuc2VsZWN0aW9uKCk7XG4gICAgY29uc3QgYXQgPSBzZWxlY3RlZD8uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgaWYgKHNlbGVjdGVkICYmIGF0ICYmIGF0LnRvcCA+PSBib3gudG9wICYmIGF0LmJvdHRvbSA8PSBib3guYm90dG9tKSB0aGlzLmZyb20gPSBwYWdlLnBsYWNlT2Yoc2VsZWN0ZWQuc3RhcnRDb250YWluZXIsIHNlbGVjdGVkLnN0YXJ0T2Zmc2V0KTtcbiAgICBlbHNlIHRoaXMuZnJvbSA9IHBhZ2UucGxhY2VCZWxvdyhib3gudG9wKTtcbiAgfVxuXG4gIGZpbmQod29yZHM6IHN0cmluZywgc3RpbGwgPSBmYWxzZSk6IHZvaWQge1xuICAgIHRoaXMud29yZHMgPSB3b3JkcztcbiAgICB0aGlzLmxvb2soc3RpbGwpO1xuICB9XG5cbiAgc3RlcChkaXI6IDEgfCAtMSk6IHZvaWQge1xuICAgIGNvbnN0IG5vdyA9IHRoaXMubWF0Y2hlc1t0aGlzLmF0XTtcbiAgICBpZiAoIW5vdykgcmV0dXJuO1xuICAgIHRoaXMuYXQgPSBzdGVwKHRoaXMubWF0Y2hlcywgbm93LCBkaXIpO1xuICAgIHRoaXMuZnJvbSA9IHRoaXMubWF0Y2hlc1t0aGlzLmF0XSEuZnJvbTtcbiAgICB0aGlzLnJldmVhbCgpO1xuICAgIHRoaXMucmVwb3J0KHRoaXMubWF0Y2hlcy5sZW5ndGgsIHRoaXMuYXQpO1xuICB9XG5cbiAgZm9jdXMoKTogdm9pZCB7XG4gICAgLy8gT25seSBmb3Igbm93OiBhIG5vdGUgdGhhdCBjb3VsZCBhbHdheXMgdGFrZSB0aGUgZm9jdXMgd291bGQgZ2V0IGl0IG9uIGV2ZXJ5IGNsaWNrLlxuICAgIHRoaXMucm9vdC50YWJJbmRleCA9IC0xO1xuICAgIHRoaXMucm9vdC5hZGRFdmVudExpc3RlbmVyKCdibHVyJywgKCkgPT4gdGhpcy5yb290LnJlbW92ZUF0dHJpYnV0ZSgndGFiaW5kZXgnKSwgeyBvbmNlOiB0cnVlIH0pO1xuICAgIHRoaXMucm9vdC5mb2N1cyh7IHByZXZlbnRTY3JvbGw6IHRydWUgfSk7XG4gIH1cblxuICBwcml2YXRlIHNlbGVjdGlvbigpOiBSYW5nZSB8IG51bGwge1xuICAgIGNvbnN0IHNlbGVjdGlvbiA9IHRoaXMucm9vdC5vd25lckRvY3VtZW50LmdldFNlbGVjdGlvbigpO1xuICAgIGlmICghc2VsZWN0aW9uPy5yYW5nZUNvdW50IHx8IHNlbGVjdGlvbi5pc0NvbGxhcHNlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgcmFuZ2UgPSBzZWxlY3Rpb24uZ2V0UmFuZ2VBdCgwKTtcbiAgICByZXR1cm4gdGhpcy5yb290LmNvbnRhaW5zKHJhbmdlLmNvbW1vbkFuY2VzdG9yQ29udGFpbmVyKSA/IHJhbmdlIDogbnVsbDtcbiAgfVxuXG4gIHByaXZhdGUgcmVhZCgpOiBQYWdlVGV4dCB8IG51bGwge1xuICAgIGlmICghdGhpcy5wYWdlICYmIHRoaXMucm9vdC5jbGllbnRIZWlnaHQpIHRoaXMucGFnZSA9IG5ldyBQYWdlVGV4dCh0aGlzLnJvb3QpO1xuICAgIHJldHVybiB0aGlzLnBhZ2U7XG4gIH1cblxuICAvKiogVGhlIG5vdGUgd2FzIGRyYXduIGFnYWluOiB0aGUgc2FtZSB3b3JkcywgbmVhciB0aGUgc2FtZSBwbGFjZSwgd2l0aG91dCBzY3JvbGxpbmcuICovXG4gIHByaXZhdGUgYWdhaW4oKTogdm9pZCB7XG4gICAgdGhpcy5wYWdlID0gbnVsbDtcbiAgICB0aGlzLndhdGNoU2l6ZSgpO1xuICAgIHRoaXMubG9vayh0cnVlKTtcbiAgfVxuXG4gIHByaXZhdGUgbG9vayhzdGlsbDogYm9vbGVhbik6IHZvaWQge1xuICAgIGNvbnN0IHBhZ2UgPSB0aGlzLnJlYWQoKTtcbiAgICB0aGlzLm1hdGNoZXMgPSBwYWdlID8gZmluZEFsbChwYWdlLnRleHQsIHRoaXMud29yZHMpIDogW107XG4gICAgdGhpcy5hdCA9IG1hdGNoRnJvbSh0aGlzLm1hdGNoZXMsIHRoaXMuZnJvbSk7XG4gICAgdGhpcy5tYXJrcy5zaG93KHRoaXMubWF0Y2hlcy5tYXAoKG0pID0+IHBhZ2UhLm1hcmsobSkpKTtcbiAgICBpZiAoc3RpbGwpIHRoaXMuY2lyY2xlKCk7XG4gICAgZWxzZSB0aGlzLnJldmVhbCgpO1xuICAgIHRoaXMucmVwb3J0KHRoaXMubWF0Y2hlcy5sZW5ndGgsIHRoaXMuYXQpO1xuICB9XG5cbiAgcHJpdmF0ZSBjaXJjbGUoKTogdm9pZCB7XG4gICAgY29uc3Qgbm93ID0gdGhpcy5tYXRjaGVzW3RoaXMuYXRdO1xuICAgIHRoaXMubWFya3MuY2lyY2xlKG5vdyAmJiB0aGlzLnBhZ2UgPyB0aGlzLnBhZ2UucmFuZ2Uobm93KSA6IG51bGwpO1xuICB9XG5cbiAgLyoqIEJyaW5ncyB0aGUgbWF0Y2ggb24gc2NyZWVuLCBpbiB0aGUgbWlkZGxlIHVubGVzcyBpdCBpcyB3ZWxsIGluIHZpZXcgYWxyZWFkeS4gKi9cbiAgcHJpdmF0ZSByZXZlYWwoKTogdm9pZCB7XG4gICAgY29uc3Qgbm93ID0gdGhpcy5tYXRjaGVzW3RoaXMuYXRdO1xuICAgIGlmICghbm93IHx8ICF0aGlzLnBhZ2UpIHJldHVybiB0aGlzLmNpcmNsZSgpO1xuICAgIGNvbnN0IHJhbmdlID0gdGhpcy5wYWdlLnJhbmdlKG5vdyk7XG4gICAgZm9yIChsZXQgZWwgPSByYW5nZS5zdGFydENvbnRhaW5lci5wYXJlbnRFbGVtZW50OyBlbCAmJiB0aGlzLnJvb3QuY29udGFpbnMoZWwpOyBlbCA9IGVsLnBhcmVudEVsZW1lbnQpIHtcbiAgICAgIGlmIChlbC5zY3JvbGxXaWR0aCA8PSBlbC5jbGllbnRXaWR0aCB8fCAhL2F1dG98c2Nyb2xsLy50ZXN0KGdldENvbXB1dGVkU3R5bGUoZWwpLm92ZXJmbG93WCkpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgYm94ID0gZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICBjb25zdCBhdCA9IHJhbmdlLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgaWYgKGF0LmxlZnQgPCBib3gubGVmdCB8fCBhdC5yaWdodCA+IGJveC5yaWdodCkgZWwuc2Nyb2xsTGVmdCArPSBhdC5sZWZ0IC0gYm94LmxlZnQgLSAoYm94LndpZHRoIC0gYXQud2lkdGgpIC8gMjtcbiAgICB9XG4gICAgY29uc3QgYm94ID0gdGhpcy5yb290LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGNvbnN0IGF0ID0gcmFuZ2UuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgaWYgKGF0LnRvcCA8IGJveC50b3AgKyBFREdFIHx8IGF0LmJvdHRvbSA+IGJveC5ib3R0b20gLSBFREdFKSB0aGlzLnJvb3Quc2Nyb2xsVG9wICs9IGF0LnRvcCAtIGJveC50b3AgLSAoYm94LmhlaWdodCAtIGF0LmhlaWdodCkgLyAyO1xuICAgIHRoaXMuY2lyY2xlKCk7XG4gIH1cblxuICBwcml2YXRlIHdhdGNoU2l6ZSgpOiB2b2lkIHtcbiAgICB0aGlzLnJlc2l6ZWQuZGlzY29ubmVjdCgpO1xuICAgIHRoaXMucmVzaXplZC5vYnNlcnZlKHRoaXMucm9vdCk7XG4gICAgZm9yIChjb25zdCBjaGlsZCBvZiBBcnJheS5mcm9tKHRoaXMucm9vdC5jaGlsZHJlbikpIGlmIChjaGlsZCAhPT0gdGhpcy5tYXJrcy5yaW5nKSB0aGlzLnJlc2l6ZWQub2JzZXJ2ZShjaGlsZCk7XG4gIH1cbn1cbiIsICIvLyBGaW5kaW5nIGluIG9uZSBub3RlIHRhYjogaG9sZHMgdGhlIGJhciBhbmQgaXRzIHdvcmRzLCBhbmQgbW92ZXMgdGhlbSB3aGVuIHlvdSBzd2l0Y2ggYmV0d2VlbiByZWFkaW5nIGFuZCBlZGl0aW5nLlxuaW1wb3J0IHR5cGUgeyBFZGl0b3JWaWV3LCBQYW5lbCB9IGZyb20gJ0Bjb2RlbWlycm9yL3ZpZXcnO1xuaW1wb3J0IHR5cGUgeyBNYXJrZG93blZpZXcgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBGaW5kQmFyIH0gZnJvbSAnLi9iYXInO1xuaW1wb3J0IHsgRWRpdGluZ1BsYWNlIH0gZnJvbSAnLi9lZGl0aW5nJztcbmltcG9ydCB7IGNvdW50VGV4dCwgd29yZHNPZiB9IGZyb20gJy4vbWF0Y2gnO1xuaW1wb3J0IHR5cGUgeyBQbGFjZSB9IGZyb20gJy4vcGxhY2UnO1xuaW1wb3J0IHsgUmVhZGluZ1BsYWNlIH0gZnJvbSAnLi9yZWFkaW5nJztcblxuZXhwb3J0IGNsYXNzIEZpbmRlciB7XG4gIHByaXZhdGUgYmFyOiBGaW5kQmFyO1xuICBwcml2YXRlIGVkaXRpbmc6IEVkaXRpbmdQbGFjZTtcbiAgcHJpdmF0ZSByZWFkaW5nOiBSZWFkaW5nUGxhY2U7XG4gIHByaXZhdGUgcGxhY2U6IFBsYWNlIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgd29yZHMgPSAnJztcblxuICBjb25zdHJ1Y3Rvcihwcml2YXRlIHZpZXc6IE1hcmtkb3duVmlldywgcHJpdmF0ZSBjbTogRWRpdG9yVmlldykge1xuICAgIGNvbnN0IHJlcG9ydCA9ICh0b3RhbDogbnVtYmVyLCBhdDogbnVtYmVyKTogdm9pZCA9PiB0aGlzLmJhci5zZXRDb3VudChjb3VudFRleHQodGhpcy53b3JkcywgdG90YWwsIGF0KSk7XG4gICAgdGhpcy5iYXIgPSBuZXcgRmluZEJhcih2aWV3LmNvbnRhaW5lckVsLm93bmVyRG9jdW1lbnQsIHtcbiAgICAgIHF1ZXJ5OiAod29yZHMpID0+IHtcbiAgICAgICAgdGhpcy53b3JkcyA9IHdvcmRzO1xuICAgICAgICB0aGlzLnBsYWNlPy5maW5kKHdvcmRzKTtcbiAgICAgIH0sXG4gICAgICBzdGVwOiAoZGlyKSA9PiB0aGlzLnBsYWNlPy5zdGVwKGRpciksXG4gICAgICBjbG9zZTogKCkgPT4gdGhpcy5jbG9zZSgpLFxuICAgIH0pO1xuICAgIHRoaXMuZWRpdGluZyA9IG5ldyBFZGl0aW5nUGxhY2UoY20sIHJlcG9ydCk7XG4gICAgdGhpcy5yZWFkaW5nID0gbmV3IFJlYWRpbmdQbGFjZSh2aWV3LnByZXZpZXdNb2RlLmNvbnRhaW5lckVsLCByZXBvcnQpO1xuICB9XG5cbiAgcHJpdmF0ZSBjdXJyZW50KCk6IFBsYWNlIHtcbiAgICByZXR1cm4gdGhpcy52aWV3LmdldE1vZGUoKSA9PT0gJ3ByZXZpZXcnID8gdGhpcy5yZWFkaW5nIDogdGhpcy5lZGl0aW5nO1xuICB9XG5cbiAgLyoqIENtZCtGOiBzaG93cyB0aGUgYmFyLCBvciBnb2VzIGJhY2sgdG8gaXRzIGJveC4gU2VsZWN0ZWQgd29yZHMgZ28gaW4gdGhlIGJveC4gKi9cbiAgb3BlbigpOiB2b2lkIHtcbiAgICBjb25zdCBwbGFjZSA9IHRoaXMuY3VycmVudCgpO1xuICAgIGNvbnN0IHNlbGVjdGVkID0gdGhpcy5iYXIuZm9jdXNlZCA/ICcnIDogd29yZHNPZihwbGFjZS5zZWxlY3RlZCgpKTtcbiAgICBpZiAoIXRoaXMucGxhY2UpIHRoaXMud29yZHMgPSBzZWxlY3RlZDtcbiAgICBlbHNlIGlmIChzZWxlY3RlZCkgdGhpcy53b3JkcyA9IHNlbGVjdGVkO1xuICAgIGlmICh0aGlzLnBsYWNlICE9PSBwbGFjZSkgdGhpcy5zaG93KHBsYWNlKTtcbiAgICB0aGlzLmJhci5zZXRXb3Jkcyh0aGlzLndvcmRzKTtcbiAgICBpZiAoc2VsZWN0ZWQgfHwgIXRoaXMud29yZHMpIHBsYWNlLnN0YXJ0KCk7XG4gICAgaWYgKHNlbGVjdGVkKSBwbGFjZS5maW5kKHRoaXMud29yZHMpO1xuICAgIHRoaXMuYmFyLmZvY3VzKCk7XG4gIH1cblxuICBwcml2YXRlIHNob3cocGxhY2U6IFBsYWNlKTogdm9pZCB7XG4gICAgdGhpcy5wbGFjZT8udW5tb3VudCgpO1xuICAgIHRoaXMucGxhY2UgPSBwbGFjZTtcbiAgICBwbGFjZS5tb3VudCh0aGlzLmJhci5mcmFtZSwgdGhpcy5iYXIuZWwpO1xuICB9XG5cbiAgLyoqIFRoZSB0YWIgbWF5IGhhdmUgc3dpdGNoZWQgYmV0d2VlbiByZWFkaW5nIGFuZCBlZGl0aW5nOiB0aGUgYmFyIGdvZXMgYWxvbmcsIGFuZCB0aGUgbm90ZSBzdGF5cyB3aGVyZSBpdCBpcy4gKi9cbiAgZm9sbG93KCk6IHZvaWQge1xuICAgIGNvbnN0IHBsYWNlID0gdGhpcy5jdXJyZW50KCk7XG4gICAgaWYgKCF0aGlzLnBsYWNlIHx8IHRoaXMucGxhY2UgPT09IHBsYWNlKSByZXR1cm47XG4gICAgY29uc3QgZm9jdXNlZCA9IHRoaXMuYmFyLmZvY3VzZWQ7XG4gICAgdGhpcy5zaG93KHBsYWNlKTtcbiAgICBwbGFjZS5zdGFydCgpO1xuICAgIHBsYWNlLmZpbmQodGhpcy53b3JkcywgdHJ1ZSk7XG4gICAgaWYgKGZvY3VzZWQpIHRoaXMuYmFyLmlucHV0LmZvY3VzKCk7XG4gIH1cblxuICBjbG9zZSgpOiB2b2lkIHtcbiAgICBjb25zdCB7IHBsYWNlIH0gPSB0aGlzO1xuICAgIGlmICghcGxhY2UpIHJldHVybjtcbiAgICB0aGlzLmRyb3AoKTtcbiAgICBwbGFjZS5mb2N1cygpO1xuICB9XG5cbiAgLyoqIFRha2VzIHRoZSBiYXIgYW5kIGl0cyBtYXJrcyBhd2F5IGFuZCBsZWF2ZXMgdGhlIGZvY3VzIGFsb25lLiAqL1xuICBkcm9wKCk6IHZvaWQge1xuICAgIGNvbnN0IHsgcGxhY2UgfSA9IHRoaXM7XG4gICAgdGhpcy5wbGFjZSA9IG51bGw7XG4gICAgdGhpcy53b3JkcyA9ICcnO1xuICAgIHRoaXMuYmFyLnNldFdvcmRzKCcnKTtcbiAgICB0aGlzLmJhci5zZXRDb3VudCgnJyk7XG4gICAgcGxhY2U/LnVubW91bnQoKTtcbiAgICB0aGlzLmJhci5mcmFtZS5yZW1vdmUoKTtcbiAgfVxuXG4gIHBhbmVsKCk6IFBhbmVsIHwgbnVsbCB7XG4gICAgcmV0dXJuIHRoaXMuZWRpdGluZy5wYW5lbCgpO1xuICB9XG5cbiAgaGFzKGNtOiBFZGl0b3JWaWV3KTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuY20gPT09IGNtO1xuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FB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
