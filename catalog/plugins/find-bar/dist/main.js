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
var REVEAL = "helenite-reveal";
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
    const range = now && this.page ? this.page.range(now) : null;
    this.marks.circle(range?.startContainer.parentElement?.closest("[inert]") ? null : range);
  }
  /** Brings the match on screen, in the middle unless it is well in view already. */
  reveal() {
    const now = this.matches[this.at];
    if (!now || !this.page) return this.circle();
    const range = this.page.range(now);
    range.startContainer.parentElement.dispatchEvent(new CustomEvent(REVEAL, { bubbles: true }));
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2NvbW1hbmQudHMiLCAiLi4vc3JjL2VkaXRpbmcudHMiLCAiLi4vc3JjL21hdGNoLnRzIiwgIi4uL3NyYy9wbGFjZS50cyIsICIuLi9zcmMvYmFyLnRzIiwgIi4uL3NyYy9tYXJrcy50cyIsICIuLi9zcmMvcGFnZS10ZXh0LnRzIiwgIi4uL3NyYy9yZWFkaW5nLnRzIiwgIi4uL3NyYy9maW5kZXIudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIEZpbmQgaW4gbm90ZTogQ21kK0YgZmluZHMgd29yZHMgaW4gdGhlIG5vdGUgeW91IGFyZSByZWFkaW5nIG9yIHdyaXRpbmcuIEl0IHJlZ2lzdGVycyB0aGUgY29tbWFuZCBgZWRpdG9yOm9wZW4tc2VhcmNoYCxcbi8vIHdoaWNoIGFscmVhZHkgaGFzIHRoYXQga2V5LFxuLy8gaW4gcGxhY2Ugb2YgSGVsZW5pdGUncyBidWlsdC1pbiBiYXIsIGFuZCBnaXZlcyBpdCBiYWNrIHdoZW4gdHVybmVkIG9mZi5cbmltcG9ydCB0eXBlIHsgRWRpdG9yVmlldyB9IGZyb20gJ0Bjb2RlbWlycm9yL3ZpZXcnO1xuaW1wb3J0IHsgTWFya2Rvd25WaWV3LCBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB0YWtlQ29tbWFuZCB9IGZyb20gJy4vY29tbWFuZCc7XG5pbXBvcnQgeyBlZGl0b3JTZWFyY2ggfSBmcm9tICcuL2VkaXRpbmcnO1xuaW1wb3J0IHsgRmluZGVyIH0gZnJvbSAnLi9maW5kZXInO1xuXG5jb25zdCBDT01NQU5EID0gJ2VkaXRvcjpvcGVuLXNlYXJjaCc7XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIEZpbmRJbk5vdGVQbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuICBwcml2YXRlIGZpbmRlcnMgPSBuZXcgTWFwPE1hcmtkb3duVmlldywgRmluZGVyPigpO1xuXG4gIG9ubG9hZCgpOiB2b2lkIHtcbiAgICB0aGlzLnJlZ2lzdGVyRWRpdG9yRXh0ZW5zaW9uKGVkaXRvclNlYXJjaCgoY20pID0+IHRoaXMuZmluZGVyT2YoY20pPy5wYW5lbCgpID8/IG51bGwpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAud29ya3NwYWNlLm9uKCdsYXlvdXQtY2hhbmdlJywgKCkgPT4gdGhpcy5maW5kZXJzLmZvckVhY2goKGZpbmRlcikgPT4gZmluZGVyLmZvbGxvdygpKSkpO1xuICAgIC8vIFBsdWdpbi5hZGRDb21tYW5kIHdvdWxkIHB1dCB0aGlzIHBsdWdpbidzIGlkIGluIGZyb250LCBhbmQgdGhlIGhvdGtleSBsb29rcyBmb3IgdGhpcyBleGFjdCBpZC5cbiAgICBjb25zdCB7IGNvbW1hbmRzIH0gPSB0aGlzLmFwcCBhcyBhbnk7XG4gICAgdGhpcy5yZWdpc3Rlcih0YWtlQ29tbWFuZChjb21tYW5kcywge1xuICAgICAgaWQ6IENPTU1BTkQsXG4gICAgICBuYW1lOiAnRmluZCBpbiBub3RlJyxcbiAgICAgIGljb246ICd0ZXh0LXNlYXJjaCcsXG4gICAgICBjaGVja0NhbGxiYWNrOiAoY2hlY2tpbmc6IGJvb2xlYW4pID0+IHtcbiAgICAgICAgY29uc3QgdmlldyA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRBY3RpdmVWaWV3T2ZUeXBlKE1hcmtkb3duVmlldyk7XG4gICAgICAgIGlmICghdmlldykgcmV0dXJuIGZhbHNlO1xuICAgICAgICBpZiAoIWNoZWNraW5nKSB0aGlzLmZpbmRlckZvcih2aWV3KS5vcGVuKCk7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgfSxcbiAgICB9KSk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiB7XG4gICAgICB0aGlzLmZpbmRlcnMuZm9yRWFjaCgoZmluZGVyKSA9PiBmaW5kZXIuZHJvcCgpKTtcbiAgICAgIHRoaXMuZmluZGVycy5jbGVhcigpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBmaW5kZXJPZihjbTogRWRpdG9yVmlldyk6IEZpbmRlciB8IHVuZGVmaW5lZCB7XG4gICAgcmV0dXJuIEFycmF5LmZyb20odGhpcy5maW5kZXJzLnZhbHVlcygpKS5maW5kKChmaW5kZXIpID0+IGZpbmRlci5oYXMoY20pKTtcbiAgfVxuXG4gIHByaXZhdGUgZmluZGVyRm9yKHZpZXc6IE1hcmtkb3duVmlldyk6IEZpbmRlciB7XG4gICAgbGV0IGZpbmRlciA9IHRoaXMuZmluZGVycy5nZXQodmlldyk7XG4gICAgaWYgKCFmaW5kZXIpIHtcbiAgICAgIGZpbmRlciA9IG5ldyBGaW5kZXIodmlldywgKHZpZXcuZWRpdG9yIGFzIHVua25vd24gYXMgeyBjbTogRWRpdG9yVmlldyB9KS5jbSk7XG4gICAgICB0aGlzLmZpbmRlcnMuc2V0KHZpZXcsIGZpbmRlcik7XG4gICAgICB2aWV3LnJlZ2lzdGVyKCgpID0+IHtcbiAgICAgICAgdGhpcy5maW5kZXJzLmdldCh2aWV3KT8uZHJvcCgpO1xuICAgICAgICB0aGlzLmZpbmRlcnMuZGVsZXRlKHZpZXcpO1xuICAgICAgfSk7XG4gICAgfVxuICAgIHJldHVybiBmaW5kZXI7XG4gIH1cbn1cbiIsICIvLyBUaGUgcGx1Z2luIHRha2VzIG92ZXIgYSBjb21tYW5kIGlkIEhlbGVuaXRlIGFscmVhZHkgaGFzLCBhbmQgaGFuZHMgaXQgYmFjayB3aGVuIGl0IGlzIHR1cm5lZCBvZmYuXG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29tbWFuZFJlZ2lzdHJ5PEMgZXh0ZW5kcyB7IGlkOiBzdHJpbmcgfT4ge1xuICBmaW5kQ29tbWFuZChpZDogc3RyaW5nKTogQyB8IHVuZGVmaW5lZDtcbiAgYWRkQ29tbWFuZChjb21tYW5kOiBDKTogdW5rbm93bjtcbiAgcmVtb3ZlQ29tbWFuZChpZDogc3RyaW5nKTogdm9pZDtcbn1cblxuLyoqIEFkZHMgYGNvbW1hbmRgIGFuZCByZXR1cm5zIHdoYXQgdW5kb2VzIGl0OiB0aGUgY29tbWFuZCB0aGF0IGhhZCB0aGUgaWQgY29tZXMgYmFjaywgb3Igb3VycyBpcyByZW1vdmVkLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHRha2VDb21tYW5kPEMgZXh0ZW5kcyB7IGlkOiBzdHJpbmcgfT4oY29tbWFuZHM6IENvbW1hbmRSZWdpc3RyeTxDPiwgY29tbWFuZDogQyk6ICgpID0+IHZvaWQge1xuICBjb25zdCBwcmV2aW91cyA9IGNvbW1hbmRzLmZpbmRDb21tYW5kKGNvbW1hbmQuaWQpO1xuICBjb21tYW5kcy5hZGRDb21tYW5kKGNvbW1hbmQpO1xuICByZXR1cm4gKCkgPT4ge1xuICAgIGlmIChwcmV2aW91cykgY29tbWFuZHMuYWRkQ29tbWFuZChwcmV2aW91cyk7XG4gICAgZWxzZSBjb21tYW5kcy5yZW1vdmVDb21tYW5kKGNvbW1hbmQuaWQpO1xuICB9O1xufVxuIiwgIi8vIEZpbmRpbmcgd2hpbGUgZWRpdGluZzogQ29kZU1pcnJvcidzIHNlYXJjaCBwYWNrYWdlIG1hcmtzIHRoZSBtYXRjaGVzLCBhbmQgdGhlIG1hdGNoIHlvdSBhcmUgb24gaXMgdGhlIHNlbGVjdGlvbi5cbmltcG9ydCB7IGNsb3NlU2VhcmNoUGFuZWwsIG9wZW5TZWFyY2hQYW5lbCwgc2VhcmNoLCBTZWFyY2hRdWVyeSwgc2VhcmNoUGFuZWxPcGVuLCBzZXRTZWFyY2hRdWVyeSB9IGZyb20gJ0Bjb2RlbWlycm9yL3NlYXJjaCc7XG5pbXBvcnQgeyBDb21wYXJ0bWVudCwgRWRpdG9yU2VsZWN0aW9uLCB0eXBlIEV4dGVuc2lvbiB9IGZyb20gJ0Bjb2RlbWlycm9yL3N0YXRlJztcbmltcG9ydCB7IEVkaXRvclZpZXcsIHBhbmVscywgdHlwZSBQYW5lbCwgdHlwZSBWaWV3VXBkYXRlIH0gZnJvbSAnQGNvZGVtaXJyb3Ivdmlldyc7XG5pbXBvcnQgeyBmaW5kQWxsLCBtYXRjaEF0LCBtYXRjaEZyb20sIHBhdHRlcm5PZiwgc3RlcCwgdHlwZSBNYXRjaCB9IGZyb20gJy4vbWF0Y2gnO1xuaW1wb3J0IHsgRURHRSwgdHlwZSBQbGFjZSwgdHlwZSBSZXBvcnQgfSBmcm9tICcuL3BsYWNlJztcblxuLyoqIEhvbGRzLCBwZXIgZWRpdG9yLCB0aGUgZWxlbWVudCBpdHMgcGFuZWxzIGFyZSBkcmF3biBpbjogb3V0c2lkZSB0aGUgZWRpdG9yLCBzbyB0aGUgYmFyIGlzIGFib3ZlIHRoZSBub3RlJ3MgdGl0bGUgdG9vLiAqL1xuY29uc3QgcGFuZWxzSW4gPSBuZXcgQ29tcGFydG1lbnQoKTtcblxuZXhwb3J0IGZ1bmN0aW9uIGVkaXRvclNlYXJjaChwYW5lbEZvcjogKGNtOiBFZGl0b3JWaWV3KSA9PiBQYW5lbCB8IG51bGwpOiBFeHRlbnNpb24ge1xuICBjb25zdCBub25lID0gKGNtOiBFZGl0b3JWaWV3KTogUGFuZWwgPT4gKHsgZG9tOiBjbS5kb20ub3duZXJEb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKSwgdG9wOiB0cnVlIH0pO1xuICByZXR1cm4gW3NlYXJjaCh7IHRvcDogdHJ1ZSwgY3JlYXRlUGFuZWw6IChjbSkgPT4gcGFuZWxGb3IoY20pID8/IG5vbmUoY20pIH0pLCBwYW5lbHNJbi5vZihbXSldO1xufVxuXG5leHBvcnQgY2xhc3MgRWRpdGluZ1BsYWNlIGltcGxlbWVudHMgUGxhY2Uge1xuICBwcml2YXRlIGJhcjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSB3b3JkcyA9ICcnO1xuICBwcml2YXRlIGZyb20gPSAwO1xuICBwcml2YXRlIG1hdGNoZXM6IE1hdGNoW10gPSBbXTtcblxuICBjb25zdHJ1Y3Rvcihwcml2YXRlIGNtOiBFZGl0b3JWaWV3LCBwcml2YXRlIHJlcG9ydDogUmVwb3J0KSB7fVxuXG4gIC8qKiBUaGUgYmFyIGFzIENvZGVNaXJyb3IncyBwYW5lbCwgb3IgbnVsbCB3aGlsZSBpdCBpcyBub3Qgc2hvd24gaGVyZS4gKi9cbiAgcGFuZWwoKTogUGFuZWwgfCBudWxsIHtcbiAgICByZXR1cm4gdGhpcy5iYXIgJiYgeyBkb206IHRoaXMuYmFyLCB0b3A6IHRydWUsIHVwZGF0ZTogKHUpID0+IHRoaXMudXBkYXRlZCh1KSB9O1xuICB9XG5cbiAgbW91bnQoZnJhbWU6IEhUTUxFbGVtZW50LCBiYXI6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgdGhpcy5iYXIgPSBiYXI7XG4gICAgLy8gQW4gZWxlbWVudCBvZiBvdXIgb3duOiBDb2RlTWlycm9yIHB1dHMgaXRzIHRoZW1lJ3MgY2xhc3NlcyBvbiBpdCwgYW5kIHRob3NlIHdvdWxkIGtlZXAgYSBoaWRkZW4gZWRpdG9yIG9uIHNjcmVlbi5cbiAgICB0aGlzLmNtLmRvbS5wYXJlbnRFbGVtZW50IS5wcmVwZW5kKGZyYW1lKTtcbiAgICB0aGlzLmNtLmRpc3BhdGNoKHsgZWZmZWN0czogcGFuZWxzSW4ucmVjb25maWd1cmUocGFuZWxzKHsgdG9wQ29udGFpbmVyOiBmcmFtZSB9KSkgfSk7XG4gICAgb3BlblNlYXJjaFBhbmVsKHRoaXMuY20pO1xuICB9XG5cbiAgdW5tb3VudCgpOiB2b2lkIHtcbiAgICB0aGlzLmJhciA9IG51bGw7XG4gICAgdGhpcy5tYXRjaGVzID0gW107XG4gICAgdGhpcy53b3JkcyA9ICcnO1xuICAgIGlmIChzZWFyY2hQYW5lbE9wZW4odGhpcy5jbS5zdGF0ZSkpIGNsb3NlU2VhcmNoUGFuZWwodGhpcy5jbSk7XG4gICAgdGhpcy5jbS5kaXNwYXRjaCh7IGVmZmVjdHM6IFtzZXRTZWFyY2hRdWVyeS5vZihuZXcgU2VhcmNoUXVlcnkoeyBzZWFyY2g6ICcnIH0pKSwgcGFuZWxzSW4ucmVjb25maWd1cmUoW10pXSB9KTtcbiAgfVxuXG4gIHNlbGVjdGVkKCk6IHN0cmluZyB7XG4gICAgY29uc3QgeyBmcm9tLCB0byB9ID0gdGhpcy5jbS5zdGF0ZS5zZWxlY3Rpb24ubWFpbjtcbiAgICByZXR1cm4gdGhpcy5jbS5zdGF0ZS5zbGljZURvYyhmcm9tLCB0byk7XG4gIH1cblxuICBzdGFydCgpOiB2b2lkIHtcbiAgICBjb25zdCB7IGZyb20gfSA9IHRoaXMuY20uc3RhdGUuc2VsZWN0aW9uLm1haW47XG4gICAgdGhpcy5mcm9tID0gdGhpcy5vblNjcmVlbihmcm9tLCAwKSA/IGZyb20gOiB0aGlzLnRvcE9mU2NyZWVuKCk7XG4gIH1cblxuICBmaW5kKHdvcmRzOiBzdHJpbmcsIHN0aWxsID0gZmFsc2UpOiB2b2lkIHtcbiAgICB0aGlzLndvcmRzID0gd29yZHM7XG4gICAgdGhpcy5jbS5kaXNwYXRjaCh7IGVmZmVjdHM6IHNldFNlYXJjaFF1ZXJ5Lm9mKG5ldyBTZWFyY2hRdWVyeSh7IHNlYXJjaDogcGF0dGVybk9mKHdvcmRzKSwgcmVnZXhwOiB0cnVlIH0pKSB9KTtcbiAgICB0aGlzLnJlZnJlc2goKTtcbiAgICBjb25zdCBpID0gbWF0Y2hGcm9tKHRoaXMubWF0Y2hlcywgdGhpcy5mcm9tKTtcbiAgICBpZiAoaSA+PSAwKSB0aGlzLmdvKGksIHN0aWxsKTtcbiAgICBlbHNlIHRoaXMudGVsbCgpO1xuICB9XG5cbiAgc3RlcChkaXI6IDEgfCAtMSk6IHZvaWQge1xuICAgIGNvbnN0IHsgZnJvbSwgdG8gfSA9IHRoaXMuY20uc3RhdGUuc2VsZWN0aW9uLm1haW47XG4gICAgY29uc3QgaSA9IHN0ZXAodGhpcy5tYXRjaGVzLCB7IGZyb20sIHRvIH0sIGRpcik7XG4gICAgaWYgKGkgPCAwKSByZXR1cm47XG4gICAgdGhpcy5nbyhpKTtcbiAgICB0aGlzLmZyb20gPSB0aGlzLm1hdGNoZXNbaV0hLmZyb207XG4gIH1cblxuICBmb2N1cygpOiB2b2lkIHtcbiAgICB0aGlzLmNtLmZvY3VzKCk7XG4gIH1cblxuICBwcml2YXRlIGdvKGk6IG51bWJlciwgc3RpbGwgPSBmYWxzZSk6IHZvaWQge1xuICAgIGNvbnN0IHsgZnJvbSwgdG8gfSA9IHRoaXMubWF0Y2hlc1tpXSE7XG4gICAgY29uc3Qgc2VlID0gc3RpbGwgfHwgdGhpcy5vblNjcmVlbihmcm9tLCBFREdFKSA/IFtdIDogW0VkaXRvclZpZXcuc2Nyb2xsSW50b1ZpZXcoRWRpdG9yU2VsZWN0aW9uLnJhbmdlKGZyb20sIHRvKSwgeyB5OiAnY2VudGVyJyB9KV07XG4gICAgdGhpcy5jbS5kaXNwYXRjaCh7IHNlbGVjdGlvbjogeyBhbmNob3I6IGZyb20sIGhlYWQ6IHRvIH0sIGVmZmVjdHM6IHNlZSwgdXNlckV2ZW50OiAnc2VsZWN0LnNlYXJjaCcgfSk7XG4gICAgdGhpcy50ZWxsKCk7XG4gIH1cblxuICAvKiogVGhlIG5vdGUgd2FzIHdyaXR0ZW4gaW4sIG9yIHRoZSBjdXJzb3IgbW92ZWQuICovXG4gIHByaXZhdGUgdXBkYXRlZCh1OiBWaWV3VXBkYXRlKTogdm9pZCB7XG4gICAgaWYgKHUuZG9jQ2hhbmdlZCkge1xuICAgICAgdGhpcy5mcm9tID0gTWF0aC5taW4odS5jaGFuZ2VzLm1hcFBvcyh0aGlzLmZyb20pLCB1LnN0YXRlLmRvYy5sZW5ndGgpO1xuICAgICAgdGhpcy5yZWZyZXNoKCk7XG4gICAgfVxuICAgIGlmICh1LmRvY0NoYW5nZWQgfHwgdS5zZWxlY3Rpb25TZXQpIHRoaXMudGVsbCgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZWZyZXNoKCk6IHZvaWQge1xuICAgIHRoaXMubWF0Y2hlcyA9IGZpbmRBbGwodGhpcy5jbS5zdGF0ZS5kb2MudG9TdHJpbmcoKSwgdGhpcy53b3Jkcyk7XG4gIH1cblxuICBwcml2YXRlIHRlbGwoKTogdm9pZCB7XG4gICAgY29uc3QgeyBmcm9tLCB0byB9ID0gdGhpcy5jbS5zdGF0ZS5zZWxlY3Rpb24ubWFpbjtcbiAgICB0aGlzLnJlcG9ydCh0aGlzLm1hdGNoZXMubGVuZ3RoLCBtYXRjaEF0KHRoaXMubWF0Y2hlcywgZnJvbSwgdG8pKTtcbiAgfVxuXG4gIHByaXZhdGUgdG9wT2ZTY3JlZW4oKTogbnVtYmVyIHtcbiAgICBjb25zdCBib3ggPSB0aGlzLmNtLnNjcm9sbERPTS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICByZXR1cm4gdGhpcy5jbS5saW5lQmxvY2tBdEhlaWdodChib3gudG9wIC0gdGhpcy5jbS5kb2N1bWVudFRvcCkuZnJvbTtcbiAgfVxuXG4gIHByaXZhdGUgb25TY3JlZW4ocG9zOiBudW1iZXIsIGVkZ2U6IG51bWJlcik6IGJvb2xlYW4ge1xuICAgIGNvbnN0IGF0ID0gdGhpcy5jbS5jb29yZHNBdFBvcyhwb3MpO1xuICAgIGNvbnN0IGJveCA9IHRoaXMuY20uc2Nyb2xsRE9NLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIHJldHVybiAhIWF0ICYmIGF0LnRvcCA+PSBib3gudG9wICsgZWRnZSAmJiBhdC5ib3R0b20gPD0gYm94LmJvdHRvbSAtIGVkZ2U7XG4gIH1cbn1cbiIsICIvLyBGaW5kaW5nIHdvcmRzIGluIGEgdGV4dCwgYW5kIG1vdmluZyBiZXR3ZWVuIHRoZSBtYXRjaGVzLiBQbGFpbiBmdW5jdGlvbnMsIHVzZWQgZm9yIGVkaXRpbmcgYW5kIGZvciBSZWFkaW5nIHZpZXcgYWxpa2UuXG5cbmV4cG9ydCBpbnRlcmZhY2UgTWF0Y2gge1xuICBmcm9tOiBudW1iZXI7XG4gIHRvOiBudW1iZXI7XG59XG5cbi8qKiBUaGUgd29yZHMgYXMgYSBwYXR0ZXJuOiBldmVyeSBjaGFyYWN0ZXIgc3RhbmRzIGZvciBpdHNlbGYuICovXG5leHBvcnQgY29uc3QgcGF0dGVybk9mID0gKHF1ZXJ5OiBzdHJpbmcpOiBzdHJpbmcgPT4gcXVlcnkucmVwbGFjZSgvW1xcXFxeJC4qKz8oKVtcXF17fXwvXS9nLCAnXFxcXCQmJyk7XG5cbi8qKiBFdmVyeSBtYXRjaCwgaW4gb3JkZXIsIG5vdCBvdmVybGFwcGluZy4gQ2FwaXRhbCBsZXR0ZXJzIGFyZSBpZ25vcmVkLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGZpbmRBbGwodGV4dDogc3RyaW5nLCBxdWVyeTogc3RyaW5nKTogTWF0Y2hbXSB7XG4gIGlmICghcXVlcnkpIHJldHVybiBbXTtcbiAgY29uc3Qgb3V0OiBNYXRjaFtdID0gW107XG4gIC8vIE5vdCBgdG9Mb3dlckNhc2VgIG9uIGJvdGg6IHRoYXQgY2hhbmdlcyB0aGUgbGVuZ3RoIG9mIHNvbWUgbGV0dGVycywgYW5kIHRoZSBwbGFjZXMgYWZ0ZXIgdGhlbSB3b3VsZCBiZSBvZmYuXG4gIGZvciAoY29uc3QgbSBvZiB0ZXh0Lm1hdGNoQWxsKG5ldyBSZWdFeHAocGF0dGVybk9mKHF1ZXJ5KSwgJ2dpdScpKSkgb3V0LnB1c2goeyBmcm9tOiBtLmluZGV4LCB0bzogbS5pbmRleCArIG1bMF0ubGVuZ3RoIH0pO1xuICByZXR1cm4gb3V0O1xufVxuXG4vKiogVGhlIGZpcnN0IG1hdGNoIGF0IG9yIGFmdGVyIGEgcGxhY2UsIGVsc2UgdGhlIGZpcnN0IG9mIGFsbDogZmluZGluZyB3cmFwcyBhcm91bmQuIC0xIHdoZW4gdGhlcmUgYXJlIG5vbmUuICovXG5leHBvcnQgZnVuY3Rpb24gbWF0Y2hGcm9tKG1hdGNoZXM6IE1hdGNoW10sIHBsYWNlOiBudW1iZXIpOiBudW1iZXIge1xuICBsZXQgbG8gPSAwO1xuICBsZXQgaGkgPSBtYXRjaGVzLmxlbmd0aDtcbiAgd2hpbGUgKGxvIDwgaGkpIHtcbiAgICBjb25zdCBtaWQgPSAobG8gKyBoaSkgPj4gMTtcbiAgICBpZiAobWF0Y2hlc1ttaWRdIS5mcm9tIDwgcGxhY2UpIGxvID0gbWlkICsgMTtcbiAgICBlbHNlIGhpID0gbWlkO1xuICB9XG4gIHJldHVybiBtYXRjaGVzLmxlbmd0aCA/IGxvICUgbWF0Y2hlcy5sZW5ndGggOiAtMTtcbn1cblxuLyoqIFRoZSBtYXRjaCB0aGF0IGlzIGV4YWN0bHkgdGhpcyBzdHJldGNoIG9mIHRleHQsIG9yIC0xLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1hdGNoQXQobWF0Y2hlczogTWF0Y2hbXSwgZnJvbTogbnVtYmVyLCB0bzogbnVtYmVyKTogbnVtYmVyIHtcbiAgY29uc3QgaSA9IG1hdGNoRnJvbShtYXRjaGVzLCBmcm9tKTtcbiAgcmV0dXJuIGkgPj0gMCAmJiBtYXRjaGVzW2ldIS5mcm9tID09PSBmcm9tICYmIG1hdGNoZXNbaV0hLnRvID09PSB0byA/IGkgOiAtMTtcbn1cblxuLyoqIFRoZSBuZXh0IG1hdGNoIGFmdGVyIGEgc3RyZXRjaCBvZiB0ZXh0IChgZGlyYCAxKSwgb3IgdGhlIG9uZSBiZWZvcmUgaXQgKC0xKSwgd3JhcHBpbmcgYXJvdW5kLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHN0ZXAobWF0Y2hlczogTWF0Y2hbXSwgYXQ6IE1hdGNoLCBkaXI6IDEgfCAtMSk6IG51bWJlciB7XG4gIGlmICghbWF0Y2hlcy5sZW5ndGgpIHJldHVybiAtMTtcbiAgaWYgKGRpciA9PT0gMSkgcmV0dXJuIG1hdGNoRnJvbShtYXRjaGVzLCBhdC50byk7XG4gIGNvbnN0IGkgPSBtYXRjaEZyb20obWF0Y2hlcywgYXQuZnJvbSk7XG4gIC8vIGBtYXRjaEZyb21gIHdyYXBzIHRvIDAgd2hlbiBub3RoaW5nIGlzIGF0IG9yIGFmdGVyIHRoZSBwbGFjZTogdGhlbiB0aGUgbGFzdCBtYXRjaCBpcyB0aGUgb25lIGJlZm9yZSBpdC5cbiAgY29uc3QgYmVmb3JlID0gbWF0Y2hlc1tpXSEuZnJvbSA8IGF0LmZyb20gPyBtYXRjaGVzLmxlbmd0aCAtIDEgOiBpIC0gMTtcbiAgcmV0dXJuIChiZWZvcmUgKyBtYXRjaGVzLmxlbmd0aCkgJSBtYXRjaGVzLmxlbmd0aDtcbn1cblxuLyoqIFdoYXQgdGhlIGJhciBzYXlzOiBub3RoaW5nIGZvciBhbiBlbXB0eSBib3gsIGFuZCBcIjIgb2YgNFwiIHdoaWxlIG9uIGEgbWF0Y2guICovXG5leHBvcnQgZnVuY3Rpb24gY291bnRUZXh0KHF1ZXJ5OiBzdHJpbmcsIHRvdGFsOiBudW1iZXIsIGF0OiBudW1iZXIpOiBzdHJpbmcge1xuICBpZiAoIXF1ZXJ5KSByZXR1cm4gJyc7XG4gIGlmICghdG90YWwpIHJldHVybiAnTm8gbWF0Y2hlcyc7XG4gIGlmIChhdCA8IDApIHJldHVybiB0b3RhbCA9PT0gMSA/ICcxIG1hdGNoJyA6IGAke3RvdGFsfSBtYXRjaGVzYDtcbiAgcmV0dXJuIGAke2F0ICsgMX0gb2YgJHt0b3RhbH1gO1xufVxuXG4vKiogU2VsZWN0ZWQgdGV4dCB0aGUgYm94IGNhbiBzdGFydCB3aXRoOiBzb21lIHdvcmRzIG9uIG9uZSBsaW5lLiAqL1xuZXhwb3J0IGNvbnN0IHdvcmRzT2YgPSAoc2VsZWN0ZWQ6IHN0cmluZyk6IHN0cmluZyA9PiAoL1tcXHJcXG5dLy50ZXN0KHNlbGVjdGVkKSB8fCAhc2VsZWN0ZWQudHJpbSgpID8gJycgOiBzZWxlY3RlZCk7XG4iLCAiLyoqIFdoZXJlIHRoZSBiYXIgZmluZHM6IHRoZSBlZGl0b3IsIG9yIFJlYWRpbmcgdmlldy4gQm90aCBhbnN3ZXIgdGhlIHNhbWUgY2FsbHMsIHNvIHRoZSBiYXIgd29ya3MgdGhlIHNhbWUgaW4gZWFjaC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgUGxhY2Uge1xuICAvKiogU2hvd3MgdGhlIGJhciBoZXJlLCBpbiBpdHMgZnJhbWUgYXQgdGhlIHRvcCBvZiB0aGUgbm90ZS4gKi9cbiAgbW91bnQoZnJhbWU6IEhUTUxFbGVtZW50LCBiYXI6IEhUTUxFbGVtZW50KTogdm9pZDtcbiAgLyoqIFRha2VzIHRoZSBiYXIgYW5kIGV2ZXJ5IG1hcmsgYXdheS4gKi9cbiAgdW5tb3VudCgpOiB2b2lkO1xuICAvKiogVGhlIHNlbGVjdGVkIHRleHQsIGlmIGl0IGlzIGluIHRoZSBub3RlLiAqL1xuICBzZWxlY3RlZCgpOiBzdHJpbmc7XG4gIC8qKiBSZW1lbWJlcnMgd2hlcmUgdG8gbG9vayBmcm9tOiB0aGUgc2VsZWN0aW9uIHdoZW4gaXQgaXMgb24gc2NyZWVuLCBlbHNlIHRoZSB0b3Agb2Ygd2hhdCBpcyBvbiBzY3JlZW4uICovXG4gIHN0YXJ0KCk6IHZvaWQ7XG4gIC8qKiBNYXJrcyBldmVyeSBtYXRjaCBhbmQgZ29lcyB0byB0aGUgZmlyc3QgZnJvbSB0aGUgc3RhcnQuIGBzdGlsbGAgbGVhdmVzIHRoZSBub3RlIHdoZXJlIGl0IGlzIHNjcm9sbGVkLiAqL1xuICBmaW5kKHdvcmRzOiBzdHJpbmcsIHN0aWxsPzogYm9vbGVhbik6IHZvaWQ7XG4gIHN0ZXAoZGlyOiAxIHwgLTEpOiB2b2lkO1xuICBmb2N1cygpOiB2b2lkO1xufVxuXG4vKiogVG9sZCBhZnRlciBldmVyeSBjaGFuZ2U6IGhvdyBtYW55IG1hdGNoZXMgdGhlcmUgYXJlIGFuZCB3aGljaCBvbmUgeW91IGFyZSBvbiwgZnJvbSAwICgtMSBmb3Igbm9uZSkuICovXG5leHBvcnQgdHlwZSBSZXBvcnQgPSAodG90YWw6IG51bWJlciwgYXQ6IG51bWJlcikgPT4gdm9pZDtcblxuLyoqIEEgbWF0Y2ggY2xvc2VyIHRoYW4gdGhpcyB0byB0aGUgdG9wIG9yIGJvdHRvbSBlZGdlIGlzIG1vdmVkIHRvIHRoZSBtaWRkbGU6IHRoZSBiYXIgbWF5IGJlIG92ZXIgaXQuICovXG5leHBvcnQgY29uc3QgRURHRSA9IDU2O1xuIiwgIi8vIFRoZSBmaW5kIGJhcjogYSBib3gsIHRoZSBjb3VudCwgcHJldmlvdXMsIG5leHQgYW5kIGNsb3NlLiBUaGUgc2FtZSBlbGVtZW50IGlzIG1vdmVkIGJldHdlZW4gZWRpdGluZyBhbmQgUmVhZGluZyB2aWV3LlxuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgQmFyRXZlbnRzIHtcbiAgcXVlcnkod29yZHM6IHN0cmluZyk6IHZvaWQ7XG4gIHN0ZXAoZGlyOiAxIHwgLTEpOiB2b2lkO1xuICBjbG9zZSgpOiB2b2lkO1xufVxuXG5leHBvcnQgY2xhc3MgRmluZEJhciB7XG4gIC8qKiBMaWVzIGFjcm9zcyB0aGUgdG9wIG9mIHRoZSBub3RlIGFuZCBob2xkcyB0aGUgYmFyLiAqL1xuICByZWFkb25seSBmcmFtZTogSFRNTEVsZW1lbnQ7XG4gIHJlYWRvbmx5IGVsOiBIVE1MRWxlbWVudDtcbiAgcmVhZG9ubHkgaW5wdXQ6IEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHByaXZhdGUgY291bnQ6IFJldHVyblR5cGU8dHlwZW9mIHVpLnN0YXR1c1RleHQ+O1xuXG4gIGNvbnN0cnVjdG9yKGRvYzogRG9jdW1lbnQsIHByaXZhdGUgb246IEJhckV2ZW50cykge1xuICAgIHRoaXMuZnJhbWUgPSBkb2MuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgdGhpcy5mcmFtZS5jbGFzc05hbWUgPSAnZmluZC1iYXItZnJhbWUnO1xuICAgIHRoaXMuZWwgPSBkb2MuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgdGhpcy5lbC5jbGFzc05hbWUgPSAnZmluZC1iYXInO1xuICAgIHRoaXMuZWwuc2V0QXR0cmlidXRlKCdyb2xlJywgJ3NlYXJjaCcpO1xuICAgIHRoaXMuaW5wdXQgPSB1aS50ZXh0SW5wdXQodGhpcy5lbCwgeyBsYWJlbDogJ0ZpbmQgaW4gbm90ZScsIHBsYWNlaG9sZGVyOiAnRmluZCBpbiBub3RlJywgb25JbnB1dDogKHdvcmRzKSA9PiBvbi5xdWVyeSh3b3JkcykgfSk7XG4gICAgdGhpcy5pbnB1dC5zcGVsbGNoZWNrID0gZmFsc2U7XG4gICAgdGhpcy5jb3VudCA9IHVpLnN0YXR1c1RleHQodGhpcy5lbCwgJycpO1xuICAgIHRoaXMuY291bnQuY2xhc3NMaXN0LmFkZCgnZmluZC1iYXItY291bnQnKTtcbiAgICB0aGlzLmNvdW50LnNldEF0dHJpYnV0ZSgnYXJpYS1saXZlJywgJ3BvbGl0ZScpO1xuICAgIHVpLmJ1dHRvbih0aGlzLmVsLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ2NoZXZyb24tdXAnLCBsYWJlbDogJ1ByZXZpb3VzIG1hdGNoJywgb25DbGljazogKCkgPT4gb24uc3RlcCgtMSkgfSk7XG4gICAgdWkuYnV0dG9uKHRoaXMuZWwsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiAnY2hldnJvbi1kb3duJywgbGFiZWw6ICdOZXh0IG1hdGNoJywgb25DbGljazogKCkgPT4gb24uc3RlcCgxKSB9KTtcbiAgICB1aS5idXR0b24odGhpcy5lbCwgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICd4JywgbGFiZWw6ICdDbG9zZScsIG9uQ2xpY2s6ICgpID0+IG9uLmNsb3NlKCkgfSk7XG4gICAgdGhpcy5lbC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHRoaXMua2V5KGUpKTtcbiAgfVxuXG4gIHByaXZhdGUga2V5KGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkIHtcbiAgICBpZiAoZS5pc0NvbXBvc2luZykgcmV0dXJuO1xuICAgIGlmIChlLmtleSA9PT0gJ0VzY2FwZScpIHRoaXMub24uY2xvc2UoKTtcbiAgICBlbHNlIGlmIChlLmtleSA9PT0gJ0VudGVyJyAmJiBlLnRhcmdldCA9PT0gdGhpcy5pbnB1dCkge1xuICAgICAgdGhpcy5vbi5zdGVwKGUuc2hpZnRLZXkgPyAtMSA6IDEpO1xuICAgIH0gZWxzZSByZXR1cm47XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gIH1cblxuICBzZXRXb3Jkcyh3b3Jkczogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5pbnB1dC52YWx1ZSA9IHdvcmRzO1xuICB9XG5cbiAgc2V0Q291bnQodGV4dDogc3RyaW5nKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuY291bnQudGV4dENvbnRlbnQgIT09IHRleHQpIHRoaXMuY291bnQudGV4dENvbnRlbnQgPSB0ZXh0O1xuICB9XG5cbiAgZm9jdXMoKTogdm9pZCB7XG4gICAgdGhpcy5pbnB1dC5mb2N1cygpO1xuICAgIHRoaXMuaW5wdXQuc2VsZWN0KCk7XG4gIH1cblxuICBnZXQgZm9jdXNlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5lbC5jb250YWlucyh0aGlzLmVsLm93bmVyRG9jdW1lbnQuYWN0aXZlRWxlbWVudCk7XG4gIH1cbn1cbiIsICIvLyBNYXJrcyBvbiBhIGRyYXduIG5vdGUuIFRoZSBtYXRjaGVzIHVzZSB0aGUgYnJvd3NlcidzIG93biBoaWdobGlnaHRzLCB3aGljaCBsZWF2ZSB0aGUgcGFnZSdzIGVsZW1lbnRzIGFsb25lLlxuLy8gQSBoaWdobGlnaHQgY2Fubm90IGhhdmUgYW4gb3V0bGluZSwgc28gdGhlIHJpbmcgYXJvdW5kIHRoZSBtYXRjaCB5b3UgYXJlIG9uIGlzIGRyYXduIG92ZXIgdGhlIHBhZ2UuXG5cbmNvbnN0IE5BTUUgPSAnZmluZC1iYXInO1xudHlwZSBXaW4gPSBXaW5kb3cgJiB0eXBlb2YgZ2xvYmFsVGhpcztcblxuZXhwb3J0IGNsYXNzIFBhZ2VNYXJrcyB7XG4gIHJlYWRvbmx5IHJpbmc6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG1pbmU6IFN0YXRpY1JhbmdlW10gPSBbXTtcbiAgcHJpdmF0ZSB3aW46IFdpbiB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgcm9vdDogSFRNTEVsZW1lbnQpIHtcbiAgICB0aGlzLnJpbmcgPSByb290Lm93bmVyRG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgdGhpcy5yaW5nLmNsYXNzTmFtZSA9ICdmaW5kLWJhci1yaW5nJztcbiAgICB0aGlzLnJpbmcuc2V0QXR0cmlidXRlKCdhcmlhLWhpZGRlbicsICd0cnVlJyk7XG4gIH1cblxuICAvKiogT25lIGhpZ2hsaWdodCBwZXIgd2luZG93LCBzaGFyZWQgYnkgZXZlcnkgbm90ZSB0aGF0IGlzIHNlYXJjaGVkIGluIGl0LiAqL1xuICBzaG93KHJhbmdlczogU3RhdGljUmFuZ2VbXSk6IHZvaWQge1xuICAgIHRoaXMuY2xlYXJSYW5nZXMoKTtcbiAgICBpZiAoIXJhbmdlcy5sZW5ndGgpIHJldHVybjtcbiAgICB0aGlzLndpbiA9IHRoaXMucm9vdC5vd25lckRvY3VtZW50LmRlZmF1bHRWaWV3IGFzIFdpbjtcbiAgICBjb25zdCB7IGhpZ2hsaWdodHMgfSA9IHRoaXMud2luLkNTUztcbiAgICBjb25zdCBoaWdobGlnaHQgPSBoaWdobGlnaHRzLmdldChOQU1FKSA/PyBuZXcgdGhpcy53aW4uSGlnaGxpZ2h0KCk7XG4gICAgLy8gT2ZmIHRoZSBwYWdlIHdoaWxlIGl0IGZpbGxzOiBvbiBpdCwgZXZlcnkgcmFuZ2UgYWRkZWQgaXMgd29ya2VkIG91dCBieSBpdHNlbGYuXG4gICAgaGlnaGxpZ2h0cy5kZWxldGUoTkFNRSk7XG4gICAgZm9yIChjb25zdCByYW5nZSBvZiByYW5nZXMpIGhpZ2hsaWdodC5hZGQocmFuZ2UpO1xuICAgIGhpZ2hsaWdodHMuc2V0KE5BTUUsIGhpZ2hsaWdodCk7XG4gICAgdGhpcy5taW5lID0gcmFuZ2VzO1xuICB9XG5cbiAgcHJpdmF0ZSBjbGVhclJhbmdlcygpOiB2b2lkIHtcbiAgICBjb25zdCBoaWdobGlnaHRzID0gdGhpcy53aW4/LkNTUy5oaWdobGlnaHRzO1xuICAgIGNvbnN0IGhpZ2hsaWdodCA9IGhpZ2hsaWdodHM/LmdldChOQU1FKTtcbiAgICBpZiAoIWhpZ2hsaWdodCB8fCAhdGhpcy5taW5lLmxlbmd0aCkgcmV0dXJuO1xuICAgIGhpZ2hsaWdodHMhLmRlbGV0ZShOQU1FKTtcbiAgICBmb3IgKGNvbnN0IHJhbmdlIG9mIHRoaXMubWluZSkgaGlnaGxpZ2h0LmRlbGV0ZShyYW5nZSk7XG4gICAgaWYgKGhpZ2hsaWdodC5zaXplKSBoaWdobGlnaHRzIS5zZXQoTkFNRSwgaGlnaGxpZ2h0KTtcbiAgICB0aGlzLm1pbmUgPSBbXTtcbiAgfVxuXG4gIC8qKiBPbmUgYm94IHBlciBsaW5lIHRoZSBtYXRjaCBpcyBvbi4gKi9cbiAgY2lyY2xlKHJhbmdlOiBSYW5nZSB8IG51bGwpOiB2b2lkIHtcbiAgICAvLyBFdmVyeXRoaW5nIGlzIG1lYXN1cmVkIGJlZm9yZSBhbnl0aGluZyBpcyBjaGFuZ2VkOiBhIGxvbmcgbm90ZSB0YWtlcyBhIHdoaWxlIHRvIGxheSBvdXQuXG4gICAgY29uc3QgeyBsZWZ0LCB0b3AgfSA9IHRoaXMucm9vdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCBbeCwgeV0gPSBbbGVmdCAtIHRoaXMucm9vdC5zY3JvbGxMZWZ0LCB0b3AgLSB0aGlzLnJvb3Quc2Nyb2xsVG9wXTtcbiAgICBjb25zdCBsaW5lcyA9IHJhbmdlID8gbGluZXNPZihyYW5nZSkgOiBbXTtcbiAgICB0aGlzLnJpbmcucmVwbGFjZUNoaWxkcmVuKCk7XG4gICAgaWYgKCFyYW5nZSkgcmV0dXJuIHZvaWQgdGhpcy5yaW5nLnJlbW92ZSgpO1xuICAgIGlmICh0aGlzLnJpbmcucGFyZW50RWxlbWVudCAhPT0gdGhpcy5yb290KSB0aGlzLnJvb3QuYXBwZW5kQ2hpbGQodGhpcy5yaW5nKTtcbiAgICBmb3IgKGNvbnN0IGxpbmUgb2YgbGluZXMpIHtcbiAgICAgIGNvbnN0IGJveCA9IHRoaXMucmluZy5vd25lckRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgYm94LnN0eWxlLmxlZnQgPSBgJHtsaW5lLmxlZnQgLSB4fXB4YDtcbiAgICAgIGJveC5zdHlsZS50b3AgPSBgJHtsaW5lLnRvcCAtIHl9cHhgO1xuICAgICAgYm94LnN0eWxlLndpZHRoID0gYCR7bGluZS5yaWdodCAtIGxpbmUubGVmdH1weGA7XG4gICAgICBib3guc3R5bGUuaGVpZ2h0ID0gYCR7bGluZS5ib3R0b20gLSBsaW5lLnRvcH1weGA7XG4gICAgICB0aGlzLnJpbmcuYXBwZW5kQ2hpbGQoYm94KTtcbiAgICB9XG4gIH1cblxuICBjbGVhcigpOiB2b2lkIHtcbiAgICB0aGlzLmNsZWFyUmFuZ2VzKCk7XG4gICAgdGhpcy5jaXJjbGUobnVsbCk7XG4gIH1cbn1cblxuLyoqIEEgbWF0Y2ggb3ZlciBib2xkIGFuZCBwbGFpbiB0ZXh0IGlzIHNldmVyYWwgYm94ZXMgc2lkZSBieSBzaWRlOiBvbmUgcGVyIGxpbmUuICovXG5mdW5jdGlvbiBsaW5lc09mKHJhbmdlOiBSYW5nZSk6IHsgbGVmdDogbnVtYmVyOyByaWdodDogbnVtYmVyOyB0b3A6IG51bWJlcjsgYm90dG9tOiBudW1iZXIgfVtdIHtcbiAgY29uc3QgbGluZXM6IHsgbGVmdDogbnVtYmVyOyByaWdodDogbnVtYmVyOyB0b3A6IG51bWJlcjsgYm90dG9tOiBudW1iZXIgfVtdID0gW107XG4gIGZvciAoY29uc3QgeyBsZWZ0LCByaWdodCwgdG9wLCBib3R0b20sIHdpZHRoIH0gb2YgQXJyYXkuZnJvbShyYW5nZS5nZXRDbGllbnRSZWN0cygpKSkge1xuICAgIGlmICghd2lkdGgpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGxhc3QgPSBsaW5lcy5hdCgtMSk7XG4gICAgaWYgKGxhc3QgJiYgdG9wIDwgbGFzdC5ib3R0b20gJiYgYm90dG9tID4gbGFzdC50b3AgJiYgbGVmdCA+PSBsYXN0LmxlZnQpIHtcbiAgICAgIGxhc3QucmlnaHQgPSBNYXRoLm1heChsYXN0LnJpZ2h0LCByaWdodCk7XG4gICAgICBsYXN0LnRvcCA9IE1hdGgubWluKGxhc3QudG9wLCB0b3ApO1xuICAgICAgbGFzdC5ib3R0b20gPSBNYXRoLm1heChsYXN0LmJvdHRvbSwgYm90dG9tKTtcbiAgICB9IGVsc2UgbGluZXMucHVzaCh7IGxlZnQsIHJpZ2h0LCB0b3AsIGJvdHRvbSB9KTtcbiAgfVxuICByZXR1cm4gbGluZXM7XG59XG4iLCAiLy8gVGhlIHRleHQgb2YgYSBkcmF3biBub3RlIGFzIG9uZSBzdHJpbmcsIGFuZCB0aGUgd2F5IGJhY2sgZnJvbSBhIHBsYWNlIGluIGl0IHRvIHRoZSBwYWdlLlxuaW1wb3J0IHR5cGUgeyBNYXRjaCB9IGZyb20gJy4vbWF0Y2gnO1xuXG4vKiogVGV4dCBpbiB0aGVzZSBydW5zIG9uIGZyb20gdGhlIHRleHQgYXJvdW5kIGl0LCBzbyBcIioqb2ZmKipsaW5lXCIgaXMgb25lIHdvcmQuIEFueXRoaW5nIGVsc2Ugc3RhcnRzIGEgbmV3IGxpbmUuICovXG5jb25zdCBJTkxJTkUgPSBuZXcgU2V0KFsnQScsICdBQkJSJywgJ0InLCAnQkRJJywgJ0JETycsICdDSVRFJywgJ0NPREUnLCAnREVMJywgJ0RGTicsICdFTScsICdGT05UJywgJ0knLCAnSU5TJywgJ0tCRCcsICdNQVJLJywgJ1EnLCAnUycsICdTQU1QJywgJ1NNQUxMJywgJ1NQQU4nLCAnU1RST05HJywgJ1NVQicsICdTVVAnLCAnVScsICdWQVInXSk7XG5jb25zdCBTS0lQID0gJ3NjcmlwdCwgc3R5bGUsIGJ1dHRvbiwgdGV4dGFyZWEsIHNlbGVjdCwgLmZpbmQtYmFyLXJpbmcnO1xuXG5pbnRlcmZhY2UgUGllY2Uge1xuICBub2RlOiBUZXh0O1xuICBmcm9tOiBudW1iZXI7XG59XG5cbmV4cG9ydCBjbGFzcyBQYWdlVGV4dCB7XG4gIHJlYWRvbmx5IHRleHQ6IHN0cmluZztcbiAgcHJpdmF0ZSBwaWVjZXM6IFBpZWNlW10gPSBbXTtcblxuICBjb25zdHJ1Y3Rvcihwcml2YXRlIHJvb3Q6IEhUTUxFbGVtZW50KSB7XG4gICAgY29uc3Qgc2VlbiA9IG5ldyBNYXA8RWxlbWVudCwgeyBibG9jazogRWxlbWVudDsgc2hvd246IGJvb2xlYW4gfT4oKTtcbiAgICBjb25zdCBhYm91dCA9IChlbDogRWxlbWVudCkgPT4ge1xuICAgICAgbGV0IGtub3duID0gc2Vlbi5nZXQoZWwpO1xuICAgICAgaWYgKCFrbm93bikge1xuICAgICAgICBsZXQgYmxvY2sgPSBlbDtcbiAgICAgICAgd2hpbGUgKGJsb2NrICE9PSByb290ICYmIElOTElORS5oYXMoYmxvY2sudGFnTmFtZSkgJiYgYmxvY2sucGFyZW50RWxlbWVudCkgYmxvY2sgPSBibG9jay5wYXJlbnRFbGVtZW50O1xuICAgICAgICBrbm93biA9IHsgYmxvY2ssIHNob3duOiAhZWwuY2xvc2VzdChTS0lQKSAmJiBlbC5jaGVja1Zpc2liaWxpdHkoeyB2aXNpYmlsaXR5UHJvcGVydHk6IHRydWUgfSkgfTtcbiAgICAgICAgc2Vlbi5zZXQoZWwsIGtub3duKTtcbiAgICAgIH1cbiAgICAgIHJldHVybiBrbm93bjtcbiAgICB9O1xuICAgIGNvbnN0IHdhbGtlciA9IHJvb3Qub3duZXJEb2N1bWVudC5jcmVhdGVUcmVlV2Fsa2VyKHJvb3QsIE5vZGVGaWx0ZXIuU0hPV19URVhUIHwgTm9kZUZpbHRlci5TSE9XX0VMRU1FTlQpO1xuICAgIGNvbnN0IHBhcnRzOiBzdHJpbmdbXSA9IFtdO1xuICAgIGxldCBsZW5ndGggPSAwO1xuICAgIGxldCBibG9jazogRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICAgIGZvciAobGV0IG5vZGUgPSB3YWxrZXIubmV4dE5vZGUoKTsgbm9kZTsgbm9kZSA9IHdhbGtlci5uZXh0Tm9kZSgpKSB7XG4gICAgICBpZiAobm9kZS5ub2RlVHlwZSAhPT0gTm9kZS5URVhUX05PREUpIHtcbiAgICAgICAgLy8gQSBsaW5lIGJyZWFrLCBhIHBpY3R1cmUgb3IgYSBuZXcgYmxvY2sgaW4gYmV0d2VlbiBlbmRzIHRoZSBydW4uXG4gICAgICAgIGlmICghSU5MSU5FLmhhcygobm9kZSBhcyBFbGVtZW50KS50YWdOYW1lKSkgYmxvY2sgPSBudWxsO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHsgYmxvY2s6IGl0cywgc2hvd24gfSA9IGFib3V0KG5vZGUucGFyZW50RWxlbWVudCEpO1xuICAgICAgaWYgKCFzaG93biB8fCAhKG5vZGUgYXMgVGV4dCkuZGF0YSkgY29udGludWU7XG4gICAgICBpZiAoaXRzICE9PSBibG9jayAmJiBsZW5ndGgpIHtcbiAgICAgICAgcGFydHMucHVzaCgnXFxuJyk7XG4gICAgICAgIGxlbmd0aCsrO1xuICAgICAgfVxuICAgICAgYmxvY2sgPSBpdHM7XG4gICAgICB0aGlzLnBpZWNlcy5wdXNoKHsgbm9kZTogbm9kZSBhcyBUZXh0LCBmcm9tOiBsZW5ndGggfSk7XG4gICAgICAvLyBPbmUgZm9yIG9uZSwgc28gcGxhY2VzIHN0YXkgcmlnaHQ6IGEgbGluZSBicmVhayBpbiB0aGUgbWFya2Rvd24gaXMgZHJhd24gYXMgYSBzcGFjZS5cbiAgICAgIGNvbnN0IHByZSA9IGl0cy5jbG9zZXN0KCdwcmUnKTtcbiAgICAgIGNvbnN0IGRhdGEgPSAobm9kZSBhcyBUZXh0KS5kYXRhO1xuICAgICAgcGFydHMucHVzaChwcmUgPyBkYXRhIDogZGF0YS5yZXBsYWNlKC9cXHMvZywgJyAnKSk7XG4gICAgICBsZW5ndGggKz0gZGF0YS5sZW5ndGg7XG4gICAgfVxuICAgIHRoaXMudGV4dCA9IHBhcnRzLmpvaW4oJycpO1xuICB9XG5cbiAgcHJpdmF0ZSBwaWVjZUF0KHBsYWNlOiBudW1iZXIpOiBudW1iZXIge1xuICAgIGxldCBsbyA9IDA7XG4gICAgbGV0IGhpID0gdGhpcy5waWVjZXMubGVuZ3RoIC0gMTtcbiAgICB3aGlsZSAobG8gPCBoaSkge1xuICAgICAgY29uc3QgbWlkID0gKGxvICsgaGkgKyAxKSA+PiAxO1xuICAgICAgaWYgKHRoaXMucGllY2VzW21pZF0hLmZyb20gPD0gcGxhY2UpIGxvID0gbWlkO1xuICAgICAgZWxzZSBoaSA9IG1pZCAtIDE7XG4gICAgfVxuICAgIHJldHVybiBsbztcbiAgfVxuXG4gIHByaXZhdGUgZW5kcyhtOiBNYXRjaCk6IFN0YXRpY1JhbmdlSW5pdCB7XG4gICAgY29uc3QgYSA9IHRoaXMucGllY2VzW3RoaXMucGllY2VBdChtLmZyb20pXSE7XG4gICAgY29uc3QgYiA9IHRoaXMucGllY2VzW3RoaXMucGllY2VBdChtLnRvIC0gMSldITtcbiAgICByZXR1cm4geyBzdGFydENvbnRhaW5lcjogYS5ub2RlLCBzdGFydE9mZnNldDogbS5mcm9tIC0gYS5mcm9tLCBlbmRDb250YWluZXI6IGIubm9kZSwgZW5kT2Zmc2V0OiBtLnRvIC0gYi5mcm9tIH07XG4gIH1cblxuICAvKiogQSByYW5nZSB0aGF0IGNvc3RzIGxpdHRsZTogYSBjb21tb24gbGV0dGVyIGhhcyB0aG91c2FuZHMgb2YgbWF0Y2hlcy4gKi9cbiAgbWFyayhtOiBNYXRjaCk6IFN0YXRpY1JhbmdlIHtcbiAgICByZXR1cm4gbmV3IFN0YXRpY1JhbmdlKHRoaXMuZW5kcyhtKSk7XG4gIH1cblxuICByYW5nZShtOiBNYXRjaCk6IFJhbmdlIHtcbiAgICBjb25zdCBhdCA9IHRoaXMuZW5kcyhtKTtcbiAgICBjb25zdCByYW5nZSA9IHRoaXMucm9vdC5vd25lckRvY3VtZW50LmNyZWF0ZVJhbmdlKCk7XG4gICAgcmFuZ2Uuc2V0U3RhcnQoYXQuc3RhcnRDb250YWluZXIsIGF0LnN0YXJ0T2Zmc2V0KTtcbiAgICByYW5nZS5zZXRFbmQoYXQuZW5kQ29udGFpbmVyLCBhdC5lbmRPZmZzZXQpO1xuICAgIHJldHVybiByYW5nZTtcbiAgfVxuXG4gIC8qKiBUaGUgcGxhY2UgaW4gdGhlIHRleHQgb2YgYSBwb2ludCBvZiB0aGUgcGFnZSwgc3VjaCBhcyB0aGUgc3RhcnQgb2YgdGhlIHNlbGVjdGlvbi4gKi9cbiAgcGxhY2VPZihub2RlOiBOb2RlLCBvZmZzZXQ6IG51bWJlcik6IG51bWJlciB7XG4gICAgY29uc3QgcGllY2UgPSB0aGlzLnBpZWNlcy5maW5kKChwKSA9PiBwLm5vZGUgPT09IG5vZGUpO1xuICAgIGlmIChwaWVjZSkgcmV0dXJuIHBpZWNlLmZyb20gKyBvZmZzZXQ7XG4gICAgY29uc3QgbmV4dCA9IHRoaXMucGllY2VzLmZpbmQoKHApID0+IG5vZGUuY29tcGFyZURvY3VtZW50UG9zaXRpb24ocC5ub2RlKSAmIE5vZGUuRE9DVU1FTlRfUE9TSVRJT05fRk9MTE9XSU5HKTtcbiAgICByZXR1cm4gbmV4dCA/IG5leHQuZnJvbSA6IDA7XG4gIH1cblxuICAvKiogVGhlIHBsYWNlIG9mIHRoZSBmaXJzdCB0ZXh0IGF0IG9yIGJlbG93IGEgaGVpZ2h0IG9uIHRoZSBzY3JlZW4uICovXG4gIHBsYWNlQmVsb3codG9wOiBudW1iZXIpOiBudW1iZXIge1xuICAgIGNvbnN0IHJhbmdlID0gdGhpcy5yb290Lm93bmVyRG9jdW1lbnQuY3JlYXRlUmFuZ2UoKTtcbiAgICBjb25zdCBhYm92ZSA9IChpOiBudW1iZXIpOiBib29sZWFuID0+IHtcbiAgICAgIC8vIFNwYWNlIGJldHdlZW4gYmxvY2tzIHRha2VzIG5vIHJvb20gb24gdGhlIHBhZ2U6IGFzayB0aGUgdGV4dCBhZnRlciBpdC5cbiAgICAgIGZvciAoOyBpIDwgdGhpcy5waWVjZXMubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgcmFuZ2Uuc2VsZWN0Tm9kZUNvbnRlbnRzKHRoaXMucGllY2VzW2ldIS5ub2RlKTtcbiAgICAgICAgY29uc3QgYm94ID0gcmFuZ2UuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICAgIGlmIChib3guaGVpZ2h0KSByZXR1cm4gYm94LmJvdHRvbSA8PSB0b3A7XG4gICAgICB9XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfTtcbiAgICBsZXQgbG8gPSAwO1xuICAgIGxldCBoaSA9IHRoaXMucGllY2VzLmxlbmd0aDtcbiAgICB3aGlsZSAobG8gPCBoaSkge1xuICAgICAgY29uc3QgbWlkID0gKGxvICsgaGkpID4+IDE7XG4gICAgICBpZiAoYWJvdmUobWlkKSkgbG8gPSBtaWQgKyAxO1xuICAgICAgZWxzZSBoaSA9IG1pZDtcbiAgICB9XG4gICAgcmV0dXJuIHRoaXMucGllY2VzW2xvXT8uZnJvbSA/PyAwO1xuICB9XG59XG4iLCAiLy8gRmluZGluZyBpbiBSZWFkaW5nIHZpZXc6IG92ZXIgdGhlIHRleHQgeW91IHNlZSwgZm91bmQgYWdhaW4gd2hlbiB0aGUgbm90ZSBpcyBkcmF3biBhZ2Fpbi5cbmltcG9ydCB7IFBhZ2VNYXJrcyB9IGZyb20gJy4vbWFya3MnO1xuaW1wb3J0IHsgZmluZEFsbCwgbWF0Y2hGcm9tLCBzdGVwLCB0eXBlIE1hdGNoIH0gZnJvbSAnLi9tYXRjaCc7XG5pbXBvcnQgeyBQYWdlVGV4dCB9IGZyb20gJy4vcGFnZS10ZXh0JztcbmltcG9ydCB7IEVER0UsIHR5cGUgUGxhY2UsIHR5cGUgUmVwb3J0IH0gZnJvbSAnLi9wbGFjZSc7XG5cbi8qKiBBIG5vdGUgaXMgZHJhd24gaW4gbWFueSBzbWFsbCBjaGFuZ2VzOiB3YWl0IGZvciBhIHBhdXNlLiAqL1xuY29uc3QgU0VUVExFX01TID0gODA7XG4vKiogU2VudCBmcm9tIHRoZSB0ZXh0IGEgbWF0Y2ggaXMgaW4gYmVmb3JlIGdvaW5nIHRoZXJlOiB0aGUgRm9sZCBoZWFkaW5ncyBwbHVnaW4gdW5mb2xkcyB0aGUgc2VjdGlvbiBhcm91bmQgaXQuICovXG5jb25zdCBSRVZFQUwgPSAnaGVsZW5pdGUtcmV2ZWFsJztcblxuZXhwb3J0IGNsYXNzIFJlYWRpbmdQbGFjZSBpbXBsZW1lbnRzIFBsYWNlIHtcbiAgcHJpdmF0ZSBwYWdlOiBQYWdlVGV4dCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIG1hcmtzOiBQYWdlTWFya3M7XG4gIHByaXZhdGUgd29yZHMgPSAnJztcbiAgcHJpdmF0ZSBmcm9tID0gMDtcbiAgcHJpdmF0ZSBtYXRjaGVzOiBNYXRjaFtdID0gW107XG4gIHByaXZhdGUgYXQgPSAtMTtcbiAgcHJpdmF0ZSByZWRyYXduOiBNdXRhdGlvbk9ic2VydmVyO1xuICBwcml2YXRlIHJlc2l6ZWQ6IFJlc2l6ZU9ic2VydmVyO1xuICBwcml2YXRlIHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRUaW1lb3V0PiB8IHVuZGVmaW5lZDtcbiAgcHJpdmF0ZSBvblNjcm9sbCA9IChlOiBFdmVudCk6IHZvaWQgPT4ge1xuICAgIC8vIEEgd2lkZSB0YWJsZSB0aGF0IHNjcm9sbHMgYnkgaXRzZWxmIG1vdmVzIHRoZSBtYXRjaCB1bmRlciBpdHMgcmluZy5cbiAgICBpZiAoZS50YXJnZXQgIT09IHRoaXMucm9vdCkgdGhpcy5jaXJjbGUoKTtcbiAgfTtcblxuICAvKiogYHJvb3RgIGlzIHRoZSBzY3JvbGxlciB0aGUgbm90ZSBpcyBkcmF3biBpbjsgdGhlIGJhciBnb2VzIGluIHRoZSBmcmFtZSBhcm91bmQgaXQuICovXG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgcm9vdDogSFRNTEVsZW1lbnQsIHByaXZhdGUgcmVwb3J0OiBSZXBvcnQpIHtcbiAgICB0aGlzLm1hcmtzID0gbmV3IFBhZ2VNYXJrcyhyb290KTtcbiAgICBjb25zdCB7IHJpbmcgfSA9IHRoaXMubWFya3M7XG4gICAgdGhpcy5yZWRyYXduID0gbmV3IE11dGF0aW9uT2JzZXJ2ZXIoKGFsbCkgPT4ge1xuICAgICAgY29uc3Qgb3duID0gKG5vZGVzOiBOb2RlTGlzdCk6IGJvb2xlYW4gPT4gQXJyYXkuZnJvbShub2RlcykuZXZlcnkoKG4pID0+IG4gPT09IHJpbmcpO1xuICAgICAgaWYgKGFsbC5ldmVyeSgobSkgPT4gcmluZy5jb250YWlucyhtLnRhcmdldCkgfHwgKG0udHlwZSA9PT0gJ2NoaWxkTGlzdCcgJiYgb3duKG0uYWRkZWROb2RlcykgJiYgb3duKG0ucmVtb3ZlZE5vZGVzKSkpKSByZXR1cm47XG4gICAgICBjbGVhclRpbWVvdXQodGhpcy50aW1lcik7XG4gICAgICB0aGlzLnRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB0aGlzLmFnYWluKCksIFNFVFRMRV9NUyk7XG4gICAgfSk7XG4gICAgdGhpcy5yZXNpemVkID0gbmV3IFJlc2l6ZU9ic2VydmVyKCgpID0+IHtcbiAgICAgIC8vIE5vdGhpbmcgaXMgdmlzaWJsZSBpbiBhIHRhYiBhdCB0aGUgYmFjazogbG9vayB3aGVuIGl0IGlzIHNob3duLlxuICAgICAgaWYgKHRoaXMucGFnZSkgdGhpcy5jaXJjbGUoKTtcbiAgICAgIGVsc2UgdGhpcy5hZ2FpbigpO1xuICAgIH0pO1xuICB9XG5cbiAgbW91bnQoZnJhbWU6IEhUTUxFbGVtZW50LCBiYXI6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgZnJhbWUucmVwbGFjZUNoaWxkcmVuKGJhcik7XG4gICAgdGhpcy5yb290LnBhcmVudEVsZW1lbnQhLnByZXBlbmQoZnJhbWUpO1xuICAgIHRoaXMucmVkcmF3bi5vYnNlcnZlKHRoaXMucm9vdCwgeyBjaGlsZExpc3Q6IHRydWUsIHN1YnRyZWU6IHRydWUsIGNoYXJhY3RlckRhdGE6IHRydWUsIGF0dHJpYnV0ZXM6IHRydWUsIGF0dHJpYnV0ZUZpbHRlcjogWydjbGFzcycsICdzdHlsZScsICdvcGVuJywgJ2hpZGRlbiddIH0pO1xuICAgIHRoaXMud2F0Y2hTaXplKCk7XG4gICAgdGhpcy5yb290LmFkZEV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsIHRoaXMub25TY3JvbGwsIHsgY2FwdHVyZTogdHJ1ZSwgcGFzc2l2ZTogdHJ1ZSB9KTtcbiAgfVxuXG4gIHVubW91bnQoKTogdm9pZCB7XG4gICAgY2xlYXJUaW1lb3V0KHRoaXMudGltZXIpO1xuICAgIHRoaXMucmVkcmF3bi5kaXNjb25uZWN0KCk7XG4gICAgdGhpcy5yZXNpemVkLmRpc2Nvbm5lY3QoKTtcbiAgICB0aGlzLnJvb3QucmVtb3ZlRXZlbnRMaXN0ZW5lcignc2Nyb2xsJywgdGhpcy5vblNjcm9sbCwgeyBjYXB0dXJlOiB0cnVlIH0pO1xuICAgIHRoaXMubWFya3MuY2xlYXIoKTtcbiAgICB0aGlzLnBhZ2UgPSBudWxsO1xuICAgIHRoaXMubWF0Y2hlcyA9IFtdO1xuICAgIHRoaXMud29yZHMgPSAnJztcbiAgfVxuXG4gIHNlbGVjdGVkKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIHRoaXMuc2VsZWN0aW9uKCk/LnRvU3RyaW5nKCkgPz8gJyc7XG4gIH1cblxuICBzdGFydCgpOiB2b2lkIHtcbiAgICBjb25zdCBwYWdlID0gdGhpcy5yZWFkKCk7XG4gICAgaWYgKCFwYWdlKSByZXR1cm47XG4gICAgY29uc3QgYm94ID0gdGhpcy5yb290LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGNvbnN0IHNlbGVjdGVkID0gdGhpcy5zZWxlY3Rpb24oKTtcbiAgICBjb25zdCBhdCA9IHNlbGVjdGVkPy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBpZiAoc2VsZWN0ZWQgJiYgYXQgJiYgYXQudG9wID49IGJveC50b3AgJiYgYXQuYm90dG9tIDw9IGJveC5ib3R0b20pIHRoaXMuZnJvbSA9IHBhZ2UucGxhY2VPZihzZWxlY3RlZC5zdGFydENvbnRhaW5lciwgc2VsZWN0ZWQuc3RhcnRPZmZzZXQpO1xuICAgIGVsc2UgdGhpcy5mcm9tID0gcGFnZS5wbGFjZUJlbG93KGJveC50b3ApO1xuICB9XG5cbiAgZmluZCh3b3Jkczogc3RyaW5nLCBzdGlsbCA9IGZhbHNlKTogdm9pZCB7XG4gICAgdGhpcy53b3JkcyA9IHdvcmRzO1xuICAgIHRoaXMubG9vayhzdGlsbCk7XG4gIH1cblxuICBzdGVwKGRpcjogMSB8IC0xKTogdm9pZCB7XG4gICAgY29uc3Qgbm93ID0gdGhpcy5tYXRjaGVzW3RoaXMuYXRdO1xuICAgIGlmICghbm93KSByZXR1cm47XG4gICAgdGhpcy5hdCA9IHN0ZXAodGhpcy5tYXRjaGVzLCBub3csIGRpcik7XG4gICAgdGhpcy5mcm9tID0gdGhpcy5tYXRjaGVzW3RoaXMuYXRdIS5mcm9tO1xuICAgIHRoaXMucmV2ZWFsKCk7XG4gICAgdGhpcy5yZXBvcnQodGhpcy5tYXRjaGVzLmxlbmd0aCwgdGhpcy5hdCk7XG4gIH1cblxuICBmb2N1cygpOiB2b2lkIHtcbiAgICAvLyBPbmx5IGZvciBub3c6IGEgbm90ZSB0aGF0IGNvdWxkIGFsd2F5cyB0YWtlIHRoZSBmb2N1cyB3b3VsZCBnZXQgaXQgb24gZXZlcnkgY2xpY2suXG4gICAgdGhpcy5yb290LnRhYkluZGV4ID0gLTE7XG4gICAgdGhpcy5yb290LmFkZEV2ZW50TGlzdGVuZXIoJ2JsdXInLCAoKSA9PiB0aGlzLnJvb3QucmVtb3ZlQXR0cmlidXRlKCd0YWJpbmRleCcpLCB7IG9uY2U6IHRydWUgfSk7XG4gICAgdGhpcy5yb290LmZvY3VzKHsgcHJldmVudFNjcm9sbDogdHJ1ZSB9KTtcbiAgfVxuXG4gIHByaXZhdGUgc2VsZWN0aW9uKCk6IFJhbmdlIHwgbnVsbCB7XG4gICAgY29uc3Qgc2VsZWN0aW9uID0gdGhpcy5yb290Lm93bmVyRG9jdW1lbnQuZ2V0U2VsZWN0aW9uKCk7XG4gICAgaWYgKCFzZWxlY3Rpb24/LnJhbmdlQ291bnQgfHwgc2VsZWN0aW9uLmlzQ29sbGFwc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCByYW5nZSA9IHNlbGVjdGlvbi5nZXRSYW5nZUF0KDApO1xuICAgIHJldHVybiB0aGlzLnJvb3QuY29udGFpbnMocmFuZ2UuY29tbW9uQW5jZXN0b3JDb250YWluZXIpID8gcmFuZ2UgOiBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSByZWFkKCk6IFBhZ2VUZXh0IHwgbnVsbCB7XG4gICAgaWYgKCF0aGlzLnBhZ2UgJiYgdGhpcy5yb290LmNsaWVudEhlaWdodCkgdGhpcy5wYWdlID0gbmV3IFBhZ2VUZXh0KHRoaXMucm9vdCk7XG4gICAgcmV0dXJuIHRoaXMucGFnZTtcbiAgfVxuXG4gIC8qKiBUaGUgbm90ZSB3YXMgZHJhd24gYWdhaW46IHRoZSBzYW1lIHdvcmRzLCBuZWFyIHRoZSBzYW1lIHBsYWNlLCB3aXRob3V0IHNjcm9sbGluZy4gKi9cbiAgcHJpdmF0ZSBhZ2FpbigpOiB2b2lkIHtcbiAgICB0aGlzLnBhZ2UgPSBudWxsO1xuICAgIHRoaXMud2F0Y2hTaXplKCk7XG4gICAgdGhpcy5sb29rKHRydWUpO1xuICB9XG5cbiAgcHJpdmF0ZSBsb29rKHN0aWxsOiBib29sZWFuKTogdm9pZCB7XG4gICAgY29uc3QgcGFnZSA9IHRoaXMucmVhZCgpO1xuICAgIHRoaXMubWF0Y2hlcyA9IHBhZ2UgPyBmaW5kQWxsKHBhZ2UudGV4dCwgdGhpcy53b3JkcykgOiBbXTtcbiAgICB0aGlzLmF0ID0gbWF0Y2hGcm9tKHRoaXMubWF0Y2hlcywgdGhpcy5mcm9tKTtcbiAgICB0aGlzLm1hcmtzLnNob3codGhpcy5tYXRjaGVzLm1hcCgobSkgPT4gcGFnZSEubWFyayhtKSkpO1xuICAgIGlmIChzdGlsbCkgdGhpcy5jaXJjbGUoKTtcbiAgICBlbHNlIHRoaXMucmV2ZWFsKCk7XG4gICAgdGhpcy5yZXBvcnQodGhpcy5tYXRjaGVzLmxlbmd0aCwgdGhpcy5hdCk7XG4gIH1cblxuICBwcml2YXRlIGNpcmNsZSgpOiB2b2lkIHtcbiAgICBjb25zdCBub3cgPSB0aGlzLm1hdGNoZXNbdGhpcy5hdF07XG4gICAgY29uc3QgcmFuZ2UgPSBub3cgJiYgdGhpcy5wYWdlID8gdGhpcy5wYWdlLnJhbmdlKG5vdykgOiBudWxsO1xuICAgIC8vIEluIGEgZm9sZGVkIHNlY3Rpb24gdGhlcmUgaXMgbm90aGluZyB0byBwdXQgYSByaW5nIGFyb3VuZCB1bnRpbCB5b3UgZ28gdG8gdGhlIG1hdGNoLlxuICAgIHRoaXMubWFya3MuY2lyY2xlKHJhbmdlPy5zdGFydENvbnRhaW5lci5wYXJlbnRFbGVtZW50Py5jbG9zZXN0KCdbaW5lcnRdJykgPyBudWxsIDogcmFuZ2UpO1xuICB9XG5cbiAgLyoqIEJyaW5ncyB0aGUgbWF0Y2ggb24gc2NyZWVuLCBpbiB0aGUgbWlkZGxlIHVubGVzcyBpdCBpcyB3ZWxsIGluIHZpZXcgYWxyZWFkeS4gKi9cbiAgcHJpdmF0ZSByZXZlYWwoKTogdm9pZCB7XG4gICAgY29uc3Qgbm93ID0gdGhpcy5tYXRjaGVzW3RoaXMuYXRdO1xuICAgIGlmICghbm93IHx8ICF0aGlzLnBhZ2UpIHJldHVybiB0aGlzLmNpcmNsZSgpO1xuICAgIGNvbnN0IHJhbmdlID0gdGhpcy5wYWdlLnJhbmdlKG5vdyk7XG4gICAgcmFuZ2Uuc3RhcnRDb250YWluZXIucGFyZW50RWxlbWVudCEuZGlzcGF0Y2hFdmVudChuZXcgQ3VzdG9tRXZlbnQoUkVWRUFMLCB7IGJ1YmJsZXM6IHRydWUgfSkpO1xuICAgIGZvciAobGV0IGVsID0gcmFuZ2Uuc3RhcnRDb250YWluZXIucGFyZW50RWxlbWVudDsgZWwgJiYgdGhpcy5yb290LmNvbnRhaW5zKGVsKTsgZWwgPSBlbC5wYXJlbnRFbGVtZW50KSB7XG4gICAgICBpZiAoZWwuc2Nyb2xsV2lkdGggPD0gZWwuY2xpZW50V2lkdGggfHwgIS9hdXRvfHNjcm9sbC8udGVzdChnZXRDb21wdXRlZFN0eWxlKGVsKS5vdmVyZmxvd1gpKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGJveCA9IGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgY29uc3QgYXQgPSByYW5nZS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgIGlmIChhdC5sZWZ0IDwgYm94LmxlZnQgfHwgYXQucmlnaHQgPiBib3gucmlnaHQpIGVsLnNjcm9sbExlZnQgKz0gYXQubGVmdCAtIGJveC5sZWZ0IC0gKGJveC53aWR0aCAtIGF0LndpZHRoKSAvIDI7XG4gICAgfVxuICAgIGNvbnN0IGJveCA9IHRoaXMucm9vdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCBhdCA9IHJhbmdlLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGlmIChhdC50b3AgPCBib3gudG9wICsgRURHRSB8fCBhdC5ib3R0b20gPiBib3guYm90dG9tIC0gRURHRSkgdGhpcy5yb290LnNjcm9sbFRvcCArPSBhdC50b3AgLSBib3gudG9wIC0gKGJveC5oZWlnaHQgLSBhdC5oZWlnaHQpIC8gMjtcbiAgICB0aGlzLmNpcmNsZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSB3YXRjaFNpemUoKTogdm9pZCB7XG4gICAgdGhpcy5yZXNpemVkLmRpc2Nvbm5lY3QoKTtcbiAgICB0aGlzLnJlc2l6ZWQub2JzZXJ2ZSh0aGlzLnJvb3QpO1xuICAgIGZvciAoY29uc3QgY2hpbGQgb2YgQXJyYXkuZnJvbSh0aGlzLnJvb3QuY2hpbGRyZW4pKSBpZiAoY2hpbGQgIT09IHRoaXMubWFya3MucmluZykgdGhpcy5yZXNpemVkLm9ic2VydmUoY2hpbGQpO1xuICB9XG59XG4iLCAiLy8gRmluZGluZyBpbiBvbmUgbm90ZSB0YWI6IGhvbGRzIHRoZSBiYXIgYW5kIGl0cyB3b3JkcywgYW5kIG1vdmVzIHRoZW0gd2hlbiB5b3Ugc3dpdGNoIGJldHdlZW4gcmVhZGluZyBhbmQgZWRpdGluZy5cbmltcG9ydCB0eXBlIHsgRWRpdG9yVmlldywgUGFuZWwgfSBmcm9tICdAY29kZW1pcnJvci92aWV3JztcbmltcG9ydCB0eXBlIHsgTWFya2Rvd25WaWV3IH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgRmluZEJhciB9IGZyb20gJy4vYmFyJztcbmltcG9ydCB7IEVkaXRpbmdQbGFjZSB9IGZyb20gJy4vZWRpdGluZyc7XG5pbXBvcnQgeyBjb3VudFRleHQsIHdvcmRzT2YgfSBmcm9tICcuL21hdGNoJztcbmltcG9ydCB0eXBlIHsgUGxhY2UgfSBmcm9tICcuL3BsYWNlJztcbmltcG9ydCB7IFJlYWRpbmdQbGFjZSB9IGZyb20gJy4vcmVhZGluZyc7XG5cbmV4cG9ydCBjbGFzcyBGaW5kZXIge1xuICBwcml2YXRlIGJhcjogRmluZEJhcjtcbiAgcHJpdmF0ZSBlZGl0aW5nOiBFZGl0aW5nUGxhY2U7XG4gIHByaXZhdGUgcmVhZGluZzogUmVhZGluZ1BsYWNlO1xuICBwcml2YXRlIHBsYWNlOiBQbGFjZSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHdvcmRzID0gJyc7XG5cbiAgY29uc3RydWN0b3IocHJpdmF0ZSB2aWV3OiBNYXJrZG93blZpZXcsIHByaXZhdGUgY206IEVkaXRvclZpZXcpIHtcbiAgICBjb25zdCByZXBvcnQgPSAodG90YWw6IG51bWJlciwgYXQ6IG51bWJlcik6IHZvaWQgPT4gdGhpcy5iYXIuc2V0Q291bnQoY291bnRUZXh0KHRoaXMud29yZHMsIHRvdGFsLCBhdCkpO1xuICAgIHRoaXMuYmFyID0gbmV3IEZpbmRCYXIodmlldy5jb250YWluZXJFbC5vd25lckRvY3VtZW50LCB7XG4gICAgICBxdWVyeTogKHdvcmRzKSA9PiB7XG4gICAgICAgIHRoaXMud29yZHMgPSB3b3JkcztcbiAgICAgICAgdGhpcy5wbGFjZT8uZmluZCh3b3Jkcyk7XG4gICAgICB9LFxuICAgICAgc3RlcDogKGRpcikgPT4gdGhpcy5wbGFjZT8uc3RlcChkaXIpLFxuICAgICAgY2xvc2U6ICgpID0+IHRoaXMuY2xvc2UoKSxcbiAgICB9KTtcbiAgICB0aGlzLmVkaXRpbmcgPSBuZXcgRWRpdGluZ1BsYWNlKGNtLCByZXBvcnQpO1xuICAgIHRoaXMucmVhZGluZyA9IG5ldyBSZWFkaW5nUGxhY2Uodmlldy5wcmV2aWV3TW9kZS5jb250YWluZXJFbCwgcmVwb3J0KTtcbiAgfVxuXG4gIHByaXZhdGUgY3VycmVudCgpOiBQbGFjZSB7XG4gICAgcmV0dXJuIHRoaXMudmlldy5nZXRNb2RlKCkgPT09ICdwcmV2aWV3JyA/IHRoaXMucmVhZGluZyA6IHRoaXMuZWRpdGluZztcbiAgfVxuXG4gIC8qKiBDbWQrRjogc2hvd3MgdGhlIGJhciwgb3IgZ29lcyBiYWNrIHRvIGl0cyBib3guIFNlbGVjdGVkIHdvcmRzIGdvIGluIHRoZSBib3guICovXG4gIG9wZW4oKTogdm9pZCB7XG4gICAgY29uc3QgcGxhY2UgPSB0aGlzLmN1cnJlbnQoKTtcbiAgICBjb25zdCBzZWxlY3RlZCA9IHRoaXMuYmFyLmZvY3VzZWQgPyAnJyA6IHdvcmRzT2YocGxhY2Uuc2VsZWN0ZWQoKSk7XG4gICAgaWYgKCF0aGlzLnBsYWNlKSB0aGlzLndvcmRzID0gc2VsZWN0ZWQ7XG4gICAgZWxzZSBpZiAoc2VsZWN0ZWQpIHRoaXMud29yZHMgPSBzZWxlY3RlZDtcbiAgICBpZiAodGhpcy5wbGFjZSAhPT0gcGxhY2UpIHRoaXMuc2hvdyhwbGFjZSk7XG4gICAgdGhpcy5iYXIuc2V0V29yZHModGhpcy53b3Jkcyk7XG4gICAgaWYgKHNlbGVjdGVkIHx8ICF0aGlzLndvcmRzKSBwbGFjZS5zdGFydCgpO1xuICAgIGlmIChzZWxlY3RlZCkgcGxhY2UuZmluZCh0aGlzLndvcmRzKTtcbiAgICB0aGlzLmJhci5mb2N1cygpO1xuICB9XG5cbiAgcHJpdmF0ZSBzaG93KHBsYWNlOiBQbGFjZSk6IHZvaWQge1xuICAgIHRoaXMucGxhY2U/LnVubW91bnQoKTtcbiAgICB0aGlzLnBsYWNlID0gcGxhY2U7XG4gICAgcGxhY2UubW91bnQodGhpcy5iYXIuZnJhbWUsIHRoaXMuYmFyLmVsKTtcbiAgfVxuXG4gIC8qKiBUaGUgdGFiIG1heSBoYXZlIHN3aXRjaGVkIGJldHdlZW4gcmVhZGluZyBhbmQgZWRpdGluZzogdGhlIGJhciBnb2VzIGFsb25nLCBhbmQgdGhlIG5vdGUgc3RheXMgd2hlcmUgaXQgaXMuICovXG4gIGZvbGxvdygpOiB2b2lkIHtcbiAgICBjb25zdCBwbGFjZSA9IHRoaXMuY3VycmVudCgpO1xuICAgIGlmICghdGhpcy5wbGFjZSB8fCB0aGlzLnBsYWNlID09PSBwbGFjZSkgcmV0dXJuO1xuICAgIGNvbnN0IGZvY3VzZWQgPSB0aGlzLmJhci5mb2N1c2VkO1xuICAgIHRoaXMuc2hvdyhwbGFjZSk7XG4gICAgcGxhY2Uuc3RhcnQoKTtcbiAgICBwbGFjZS5maW5kKHRoaXMud29yZHMsIHRydWUpO1xuICAgIGlmIChmb2N1c2VkKSB0aGlzLmJhci5pbnB1dC5mb2N1cygpO1xuICB9XG5cbiAgY2xvc2UoKTogdm9pZCB7XG4gICAgY29uc3QgeyBwbGFjZSB9ID0gdGhpcztcbiAgICBpZiAoIXBsYWNlKSByZXR1cm47XG4gICAgdGhpcy5kcm9wKCk7XG4gICAgcGxhY2UuZm9jdXMoKTtcbiAgfVxuXG4gIC8qKiBUYWtlcyB0aGUgYmFyIGFuZCBpdHMgbWFya3MgYXdheSBhbmQgbGVhdmVzIHRoZSBmb2N1cyBhbG9uZS4gKi9cbiAgZHJvcCgpOiB2b2lkIHtcbiAgICBjb25zdCB7IHBsYWNlIH0gPSB0aGlzO1xuICAgIHRoaXMucGxhY2UgPSBudWxsO1xuICAgIHRoaXMud29yZHMgPSAnJztcbiAgICB0aGlzLmJhci5zZXRXb3JkcygnJyk7XG4gICAgdGhpcy5iYXIuc2V0Q291bnQoJycpO1xuICAgIHBsYWNlPy51bm1vdW50KCk7XG4gICAgdGhpcy5iYXIuZnJhbWUucmVtb3ZlKCk7XG4gIH1cblxuICBwYW5lbCgpOiBQYW5lbCB8IG51bGwge1xuICAgIHJldHVybiB0aGlzLmVkaXRpbmcucGFuZWwoKTtcbiAgfVxuXG4gIGhhcyhjbTogRWRpdG9yVmlldyk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmNtID09PSBjbTtcbiAgfVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBSUEsc0JBQXFDOzs7QUNLOUIsU0FBUyxZQUFzQyxVQUE4QixTQUF3QjtBQUMxRyxRQUFNLFdBQVcsU0FBUyxZQUFZLFFBQVEsRUFBRTtBQUNoRCxXQUFTLFdBQVcsT0FBTztBQUMzQixTQUFPLE1BQU07QUFDWCxRQUFJLFNBQVUsVUFBUyxXQUFXLFFBQVE7QUFBQSxRQUNyQyxVQUFTLGNBQWMsUUFBUSxFQUFFO0FBQUEsRUFDeEM7QUFDRjs7O0FDZkEsb0JBQXdHO0FBQ3hHLG1CQUE2RDtBQUM3RCxrQkFBZ0U7OztBQ0t6RCxJQUFNLFlBQVksQ0FBQyxVQUEwQixNQUFNLFFBQVEsd0JBQXdCLE1BQU07QUFHekYsU0FBUyxRQUFRLE1BQWMsT0FBd0I7QUFDNUQsTUFBSSxDQUFDLE1BQU8sUUFBTyxDQUFDO0FBQ3BCLFFBQU0sTUFBZSxDQUFDO0FBRXRCLGFBQVcsS0FBSyxLQUFLLFNBQVMsSUFBSSxPQUFPLFVBQVUsS0FBSyxHQUFHLEtBQUssQ0FBQyxFQUFHLEtBQUksS0FBSyxFQUFFLE1BQU0sRUFBRSxPQUFPLElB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ckI7QUFDRjs7O0FUaEZBLElBQU0sVUFBVTtBQUVoQixJQUFxQixtQkFBckIsY0FBOEMsdUJBQU87QUFBQSxFQUMzQyxVQUFVLG9CQUFJLElBQTBCO0FBQUEsRUFFaEQsU0FBZTtBQUNiLFNBQUssd0JBQXdCLGFBQWEsQ0FBQyxPQUFPLEtBQUssU0FBUyxFQUFFLEdBQUcsTUFBTSxLQUFLLElBQUksQ0FBQztBQUNyRixTQUFLLGNBQWMsS0FBSyxJQUFJLFVBQVUsR0FBRyxpQkFBaUIsTUFBTSxLQUFLLFFBQVEsUUFBUSxDQUFDLFdBQVcsT0FBTyxPQUFPLENBQUMsQ0FBQyxDQUFDO0FBRWxILFVBQU0sRUFBRSxTQUFTLElBQUksS0FBSztBQUMxQixTQUFLLFNBQVMsWUFBWSxVQUFVO0FBQUEsTUFDbEMsSUFBSTtBQUFBLE1BQ0osTUFBTTtBQUFBLE1BQ04sTUFBTTtBQUFBLE1BQ04sZUFBZSxDQUFDLGFBQXNCO0FBQ3BDLGNBQU0sT0FBTyxLQUFLLElBQUksVUFBVSxvQkFBb0IsNEJBQVk7QUFDaEUsWUFBSSxDQUFDLEtBQU0sUUFBTztBQUNsQixZQUFJLENBQUMsU0FBVSxNQUFLLFVBQVUsSUFBSSxFQUFFLEtBQUs7QUFDekMsZUFBTztBQUFBLE1BQ1Q7QUFBQSxJQUNGLENBQUMsQ0FBQztBQUNGLFNBQUssU0FBUyxNQUFNO0FBQ2xCLFdBQUssUUFBUSxRQUFRLENBQUMsV0FBVyxPQUFPLEtBQUssQ0FBQztBQUM5QyxXQUFLLFFBQVEsTUFBTTtBQUFBLElBQ3JCLENBQUM7QUFBQSxFQUNIO0FBQUEsRUFFUSxTQUFTLElBQW9DO0FBQ25ELFdBQU8sTUFBTSxLQUFLLEtBQUssUUFBUSxPQUFPLENBQUMsRUFBRSxLQUFLLENBQUMsV0FBVyxPQUFPLElBQUksRUFBRSxDQUFDO0FBQUEsRUFDMUU7QUFBQSxFQUVRLFVBQVUsTUFBNEI7QUFDNUMsUUFBSSxTQUFTLEtBQUssUUFBUSxJQUFJLElBQUk7QUFDbEMsUUFBSSxDQUFDLFFBQVE7QUFDWCxlQUFTLElBQUksT0FBTyxNQUFPLEtBQUssT0FBeUMsRUFBRTtBQUMzRSxXQUFLLFFBQVEsSUFBSSxNQUFNLE1BQU07QUFDN0IsV0FBSyxTQUFTLE1BQU07QUFDbEIsYUFBSyxRQUFRLElBQUksSUFBSSxHQUFHLEtBQUs7QUFDN0IsYUFBSyxRQUFRLE9BQU8sSUFBSTtBQUFBLE1BQzFCLENBQUM7QUFBQSxJQUNIO0FBQ0EsV0FBTztBQUFBLEVBQ1Q7QUFDRjsiLAogICJuYW1lcyI6IFsiYmxvY2siLCAiYm94IiwgImF0Il0KfQo=
