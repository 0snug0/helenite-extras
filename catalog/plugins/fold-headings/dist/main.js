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
  default: () => FoldHeadingsPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian3 = require("obsidian");

// src/editor.ts
var import_language3 = require("@codemirror/language");
var import_state3 = require("@codemirror/state");
var import_view3 = require("@codemirror/view");
var import_obsidian2 = require("obsidian");

// src/arrow.ts
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");
var CLASS = "fold-headings-arrow";
function show(el, folded) {
  const label = folded ? "Unfold" : "Fold";
  (0, import_obsidian.setIcon)(el, folded ? "chevron-right" : "chevron-down");
  (0, import_obsidian.setTooltip)(el, label);
  el.setAttribute("aria-label", label);
  el.setAttribute("aria-expanded", String(!folded));
}
function addArrow(parent, folded, onClick) {
  const { el } = import_helenite.ui.button(parent, { variant: "icon", icon: "chevron-down", label: "Fold", onClick });
  el.classList.add(CLASS);
  el.addEventListener("mousedown", (e) => e.preventDefault());
  show(el, folded);
  return el;
}
function turnArrow(el, folded) {
  if (el.getAttribute("aria-expanded") === String(!folded)) return;
  show(el, folded);
}
var arrowIn = (heading) => heading.querySelector(`:scope > .${CLASS}`);

// src/note.ts
var import_language2 = require("@codemirror/language");
var import_view2 = require("@codemirror/view");

// src/sections.ts
var FENCE = /^\s*(`{3,}|~{3,})(.*)$/;
var ATX = /^ {0,3}(#{1,6})(?:[ \t]+(.*))?$/;
var UNDERLINE = /^ {0,3}(=+|-+)[ \t]*$/;
var LIST = /^\s*(?:[-*+]|\d+[.)])(?:\s|$)/;
var NOT_TEXT = /^(?: {0,3}[>|<]| {4}|\t| {0,3}(?:[-*_][ \t]*){3,}$)/;
var words = (s) => s.replace(/(^|\s+)#+\s*$/, "").trim().replace(/\s+/g, " ");
function opens(line) {
  const fence = FENCE.exec(line);
  if (fence && !(fence[1][0] === "`" && fence[2].includes("`"))) return new RegExp(`^\\s*\\${fence[1][0]}{${fence[1].length},}\\s*$`);
  const rest = line.trim();
  if (rest.startsWith("$$") && !rest.includes("$$", 2)) return /\$\$/;
  if (rest.startsWith("%%") && !rest.includes("%%", 2)) return /%%/;
  if (rest.startsWith("<!--") && !rest.includes("-->", 4)) return /-->/;
  return null;
}
function headings(lines) {
  const found = [];
  const add = (level, text2, line, last) => void found.push({ level, text: words(text2), line, last, end: last });
  let closes = null;
  let inList = false;
  let text = -1;
  let at = 0;
  if (/^---[ \t]*$/.test(lines[0] ?? "")) {
    const end = lines.findIndex((l, i) => i > 0 && /^(?:---|\.\.\.)[ \t]*$/.test(l));
    if (end > 0) at = end + 1;
  }
  for (; at < lines.length; at++) {
    const line = lines[at];
    if (closes) {
      if (closes.test(line)) closes = null;
      continue;
    }
    if (!line.trim()) {
      text = -1;
      continue;
    }
    const inItem = inList && /^(?: {2}|\t)/.test(line);
    closes = opens(line);
    if (closes) {
      text = -1;
      continue;
    }
    const atx = inItem ? null : ATX.exec(line);
    if (atx) {
      add(atx[1].length, atx[2] ?? "", at, at);
      inList = false;
      text = -1;
    } else if (text >= 0 && UNDERLINE.test(line)) {
      add(line.trim()[0] === "=" ? 1 : 2, lines.slice(text, at).join(" "), text, at);
      text = -1;
    } else if (LIST.test(line)) {
      inList = true;
      text = -1;
    } else {
      if (!inItem && !lines[at - 1]?.trim()) inList = false;
      if (inList || NOT_TEXT.test(line)) text = -1;
      else if (text < 0) text = at;
    }
  }
  found.forEach((h, i) => {
    const next = found.findIndex((o, j) => j > i && o.level <= h.level);
    let end = (next < 0 ? lines.length : found[next].line) - 1;
    while (end > h.last && !lines[end].trim()) end--;
    h.end = Math.max(end, h.last);
  });
  return found;
}
function keys(list) {
  const seen = /* @__PURE__ */ new Map();
  return list.map((h) => {
    const name = `${h.level} ${h.text}`;
    const nth = seen.get(name) ?? 0;
    seen.set(name, nth + 1);
    return `${nth} ${name}`;
  });
}
var hasTitle = (levels) => levels.length > 0 && levels.slice(1).every((l) => l > levels[0]);
var ends = (block, level) => block === void 0 || block !== null && block <= level;
var isEmpty = (blocks, at) => ends(blocks[at + 1], blocks[at]);
function hidden(blocks, folded) {
  let cut = -1;
  return blocks.map((block, i) => {
    if (cut >= 0 && ends(block, cut)) cut = -1;
    const hide = cut >= 0;
    if (!hide && block && folded.has(i)) cut = block;
    return hide;
  });
}
function hiders(blocks, folded, at) {
  const found = [];
  let level = Infinity;
  for (let i = at; i >= 0 && level > 0; i--) {
    const block = blocks[i];
    if (block === null || block === void 0 || block >= level) continue;
    if (i !== at && folded.has(i)) found.push(i);
    level = block;
  }
  return found;
}
function match(list, drawn) {
  let from = 0;
  return drawn.map((d) => {
    const i = list.findIndex((h, at) => at >= from && h.level === d.level && h.text === d.text);
    if (i >= 0) from = i + 1;
    return i;
  });
}

// src/reading.ts
var HIDDEN = "fold-headings-hidden";
var FOLDED = "fold-headings-folded";
var SLACK = 8;
var headingIn = (el) => el.querySelector(":scope > :is(h1, h2, h3, h4, h5, h6)[data-heading]");
var ReadingFolds = class {
  /** `root` is the scroller the note is drawn in. It is filled again each time the note changes. */
  constructor(root, host) {
    this.root = root;
    this.host = host;
    this.redrawn = new MutationObserver(() => this.draw());
    this.redrawn.observe(root, { childList: true });
  }
  root;
  host;
  redrawn;
  sizer = null;
  blocks() {
    const list = Array.from(this.sizer?.children ?? []).map((node) => {
      const el = node;
      const heading = headingIn(el);
      const whole = el.matches(".mod-header, .mod-footer") || !!el.querySelector(":scope > .footnotes");
      return { el, heading, block: heading ? Number(heading.tagName[1]) : whole ? 0 : null, section: null };
    });
    const drawn = list.filter((d) => d.heading);
    const sections2 = this.host.sections();
    const which = match(sections2, drawn.map((d) => ({ level: d.block, text: words(d.heading.dataset.heading) })));
    drawn.forEach((d, i) => d.section = sections2[which[i]] ?? null);
    return list;
  }
  foldedIn(blocks) {
    const folded = new Set(this.host.folded());
    return new Set(blocks.flatMap((d, i) => d.section && folded.has(d.section) ? [i] : []));
  }
  draw() {
    const sizer = this.root.querySelector(":scope > .markdown-preview-sizer");
    if (sizer !== this.sizer) {
      this.sizer = sizer;
      this.redrawn.disconnect();
      this.redrawn.observe(this.root, { childList: true });
      if (sizer) this.redrawn.observe(sizer, { childList: true });
    }
    const drawn = this.blocks();
    const blocks = drawn.map((d) => d.block);
    const folded = this.foldedIn(drawn);
    const hide = hidden(blocks, folded);
    drawn.forEach(({ el, heading, section }, i) => {
      if (el.classList.contains(HIDDEN) !== hide[i]) {
        el.classList.toggle(HIDDEN, hide[i]);
        el.inert = hide[i];
      }
      if (!heading) return;
      const arrow = arrowIn(heading);
      if (!section || isEmpty(blocks, i)) {
        arrow?.remove();
        heading.classList.remove(FOLDED);
        return;
      }
      heading.classList.toggle(FOLDED, folded.has(i));
      if (arrow) turnArrow(arrow, folded.has(i));
      else heading.prepend(addArrow(heading, folded.has(i), () => this.clicked(heading)));
    });
  }
  clicked(heading) {
    const section = this.blocks().find((d) => d.heading === heading)?.section;
    if (section) this.host.toggle(section);
  }
  /** Unfolds what hides this part of the page. */
  reveal(node) {
    const drawn = this.blocks();
    const at = drawn.findIndex((d) => d.el.contains(node));
    if (at < 0 || !drawn[at].el.classList.contains(HIDDEN)) return;
    this.host.unfold(hiders(drawn.map((d) => d.block), this.foldedIn(drawn), at).map((i) => drawn[i].section));
  }
  /** Runs `change`, and keeps the section you were reading at the top. */
  keepPlace(change) {
    const top = this.root.getBoundingClientRect().top;
    const place = (el) => el.getBoundingClientRect().top;
    const drawn = this.blocks().filter((d) => d.heading);
    const shown = (d) => !d.el.classList.contains(HIDDEN);
    const at = drawn.findLastIndex((d) => shown(d) && place(d.heading) <= top + SLACK);
    const was = at < 0 ? 0 : Math.max(place(drawn[at].heading), top);
    change();
    const now = drawn.slice(0, at + 1).findLast(shown);
    if (now) this.root.scrollTop += place(now.heading) - was;
  }
  /** Everything as it was before. */
  drop() {
    this.redrawn.disconnect();
    for (const { el, heading } of this.blocks()) {
      if (el.classList.contains(HIDDEN)) el.inert = false;
      el.classList.remove(HIDDEN);
      heading?.classList.remove(FOLDED);
      if (heading) arrowIn(heading)?.remove();
    }
  }
};

// src/state.ts
var import_language = require("@codemirror/language");
var import_state = require("@codemirror/state");
var import_view = require("@codemirror/view");
var known = /* @__PURE__ */ new WeakMap();
function sections(doc) {
  let list = known.get(doc);
  if (!list) {
    const all = headings(doc.toJSON());
    const names = keys(all);
    list = all.map((h, i) => ({ ...h, key: names[i], from: doc.line(h.line + 1).from, head: doc.line(h.last + 1).to, to: doc.line(h.end + 1).to }));
    known.set(doc, list);
  }
  return list;
}
var canFold = (s) => s.to > s.head;
function ranges(state) {
  const found = [];
  (0, import_language.foldedRanges)(state).between(0, state.doc.length, (from, to) => void found.push({ from, to }));
  return found;
}
function foldedSections(state) {
  const at = new Set(ranges(state).map((r) => r.from));
  return at.size ? sections(state.doc).filter((s) => canFold(s) && at.has(s.head)) : [];
}
var fold = (s) => import_language.foldEffect.of({ from: s.head, to: s.to });
var unfold = (r) => import_language.unfoldEffect.of({ from: r.from, to: r.to });
function foldSpec(state, list) {
  const out = (pos) => list.reduce((p, s) => pos > s.head && pos <= s.to ? Math.min(p, s.head) : p, pos);
  const { selection } = state;
  const moved = import_state.EditorSelection.create(selection.ranges.map((r) => out(r.from) === r.from && out(r.to) === r.to ? r : import_state.EditorSelection.cursor(out(r.from))), selection.mainIndex);
  return { effects: list.map(fold), ...moved.eq(selection) ? {} : { selection: moved } };
}
function unfoldSpec(state, list) {
  const heads = list && new Set(list.map((s) => s.head));
  return { effects: ranges(state).filter((r) => !heads || heads.has(r.from)).map(unfold) };
}
function allSections(state) {
  const list = sections(state.doc);
  return list.slice(hasTitle(list.map((s) => s.level)) ? 1 : 0).filter(canFold);
}
var hiding = (state, from, to) => ranges(state).filter((r) => to > r.from && from <= r.to);
function revealSpec(state, line) {
  if (line < 0 || line >= state.doc.lines) return null;
  const { from } = state.doc.line(line + 1);
  const over = hiding(state, from, from);
  return over.length ? { effects: over.map(unfold) } : null;
}
function after(tr) {
  const now = sections(tr.newDoc);
  const before = foldedSections(tr.startState);
  if (tr.annotation(import_state.Transaction.userEvent) === void 0) return named(now, before.map((s) => s.key));
  const touched = (from, to, s) => to > s.head && from <= s.to;
  return before.flatMap((s) => {
    const at = tr.changes.mapPos(s.from, 1, import_state.MapMode.TrackAfter);
    const is = at === null ? void 0 : now.find((n) => n.from <= at && at <= n.head);
    if (!is) return [];
    let inside = false;
    tr.changes.iterChangedRanges((from, to, newFrom, newTo) => inside ||= touched(from, to, s) || touched(newFrom, newTo, is));
    return inside ? [] : [is];
  });
}
var stayInHeading = import_state.EditorState.transactionFilter.of((tr) => {
  const at = tr.selection?.main;
  if (!at?.empty || tr.docChanged || !tr.isUserEvent("select") || tr.selection.ranges.length > 1) return tr;
  const over = ranges(tr.startState).filter((r) => r.to === at.head);
  return over.length ? [tr, { selection: { anchor: Math.min(...over.map((r) => r.from)) } }] : tr;
});
function pastSpec(state) {
  const { main, ranges: all } = state.selection;
  const over = main.empty && all.length === 1 ? ranges(state).filter((r) => r.from === main.head) : [];
  if (!over.length) return null;
  const next = Math.max(...over.map((r) => r.to)) + 1;
  return next > state.doc.length ? {} : { selection: { anchor: next }, scrollIntoView: true, userEvent: "select" };
}
var named = (list, wanted) => {
  const names = new Set(wanted);
  return list.filter((s) => names.has(s.key));
};
function keepFolds(opened) {
  return import_state.EditorState.transactionExtender.of((tr) => {
    if (tr.docChanged) {
      const back = opened(tr.startState);
      const mapped = (0, import_language.foldedRanges)(tr.startState).map(tr.changes);
      if (!mapped.size && !(0, import_language.foldedRanges)(tr.startState).size && !back?.length) return null;
      const want = (back ? named(sections(tr.newDoc), back) : after(tr)).filter(canFold);
      const stay = /* @__PURE__ */ new Set();
      const effects = [];
      mapped.between(0, tr.newDoc.length, (from2, to2) => {
        const same = want.find((s) => s.head === from2 && s.to === to2);
        if (same) stay.add(same);
        else effects.push(unfold({ from: from2, to: to2 }));
      });
      return { effects: [...effects, ...want.filter((s) => !stay.has(s)).map(fold)] };
    }
    if (!tr.selection) return null;
    if (tr.annotation(import_state.Transaction.userEvent) !== void 0 && !tr.isUserEvent("select.search")) return null;
    const { from, to, head } = tr.selection.main;
    const over = hiding(tr.startState, from, to);
    return over.length ? { effects: [...over.map(unfold), import_view.EditorView.scrollIntoView(head, { y: "center" })] } : null;
  });
}

// src/note.ts
var Kept = class {
  tabs = /* @__PURE__ */ new WeakMap();
  get(leaf, file) {
    return this.tabs.get(leaf)?.get(file) ?? [];
  }
  set(leaf, file, keys2) {
    let notes2 = this.tabs.get(leaf);
    if (!notes2) this.tabs.set(leaf, notes2 = /* @__PURE__ */ new WeakMap());
    notes2.set(file, keys2);
  }
};
var REVEAL = "helenite-reveal";
function ahead(on, name, before) {
  const own = on[name];
  if (typeof own !== "function") return () => {
  };
  const ours = function(...args) {
    before(args[0]);
    return own.apply(this, args);
  };
  const had = Object.hasOwn(on, name);
  on[name] = ours;
  return () => {
    if (on[name] !== ours) return;
    if (had) on[name] = own;
    else delete on[name];
  };
}
var NoteFolds = class {
  constructor(cm, view, kept2) {
    this.cm = cm;
    this.view = view;
    this.kept = kept2;
    this.file = view.file;
    queueMicrotask(() => this.attach());
  }
  cm;
  view;
  kept;
  reading = null;
  undo = [];
  file;
  gone = false;
  attach() {
    const { previewMode } = this.view;
    if (this.gone || !previewMode) return;
    const root = previewMode.containerEl;
    this.reading = new ReadingFolds(root, this);
    const asked = (e) => this.reading?.reveal(e.target);
    root.addEventListener(REVEAL, asked);
    this.undo = [
      () => root.removeEventListener(REVEAL, asked),
      // Every jump to a line, from Outline, Search or a link, ends here once the view has worked out the line.
      ahead(previewMode, "scrollToLine", (line) => this.reveal(line)),
      // Helenite's own Find in note calls this right before it goes to a match, which it has marked by then.
      ahead(previewMode, "stopScroll", () => this.revealFound(root))
    ];
    this.reading.draw();
  }
  /** The folds to put back, when the tab has just been given another note. */
  opened() {
    const { file, leaf } = this.view;
    return file && file !== this.file ? this.kept.get(leaf, file) : null;
  }
  updated(u) {
    const folded = (0, import_language2.foldedRanges)(u.startState) !== (0, import_language2.foldedRanges)(u.state);
    if (!u.docChanged && !folded) return;
    this.file = this.view.file;
    if (this.file) this.kept.set(this.view.leaf, this.file, foldedSections(u.state).map((s) => s.key));
    if (folded && this.isReading()) this.reading?.draw();
  }
  isReading() {
    return this.view.getMode() === "preview";
  }
  sections() {
    return sections(this.cm.state.doc);
  }
  folded() {
    return foldedSections(this.cm.state);
  }
  /** There is a section to fold. */
  any() {
    return this.sections().some(canFold);
  }
  toggle(section) {
    const { state } = this.cm;
    this.cm.dispatch(foldedSections(state).includes(section) ? unfoldSpec(state, [section]) : foldSpec(state, [section]));
  }
  unfold(list) {
    this.cm.dispatch(unfoldSpec(this.cm.state, list));
  }
  all(fold2) {
    const change = () => {
      const { state } = this.cm;
      this.cm.dispatch(fold2 ? foldSpec(state, allSections(state)) : unfoldSpec(state));
    };
    if (this.isReading()) this.reading?.keepPlace(change);
    else this.keepPlace(change);
  }
  /** As reading view's: the section at the top of the editor stays there. */
  keepPlace(change) {
    const { cm } = this;
    const top = cm.scrollDOM.getBoundingClientRect().top - cm.documentTop;
    const { from } = cm.lineBlockAtHeight(top);
    const moved = cm.scrollDOM.scrollTop > 0;
    change();
    const at = this.sections().findLast((s) => s.from <= from);
    if (!moved || !at) return;
    const over = this.folded().find((s) => at.from > s.head && at.from <= s.to) ?? at;
    cm.dispatch({ effects: import_view2.EditorView.scrollIntoView(over.from, { y: "start" }) });
  }
  reveal(line) {
    const spec = revealSpec(this.cm.state, line);
    if (spec) this.cm.dispatch(spec);
  }
  revealFound(root) {
    const found = root.ownerDocument.defaultView?.CSS.highlights?.get("note-find-current");
    found?.forEach((range) => {
      if (root.contains(range.startContainer)) this.reading?.reveal(range.startContainer);
    });
  }
  drop() {
    this.gone = true;
    for (const undo of this.undo) undo();
    this.reading?.drop();
    this.reading = null;
  }
};

// src/editor.ts
var ArrowWidget = class extends import_view3.WidgetType {
  constructor(folded) {
    super();
    this.folded = folded;
  }
  folded;
  eq(other) {
    return other.folded === this.folded;
  }
  toDOM(cm) {
    const el = cm.dom.ownerDocument.createElement("span");
    el.className = "fold-headings-place";
    addArrow(el, this.folded, () => {
      const at = cm.posAtDOM(el);
      const section = sections(cm.state.doc).find((s) => s.from === at);
      if (section) cm.plugin(folding)?.note?.toggle(section);
    });
    return el;
  }
  updateDOM(el) {
    turnArrow(el.firstElementChild, this.folded);
    return true;
  }
  ignoreEvent() {
    return true;
  }
};
var notes = /* @__PURE__ */ new WeakMap();
var foldsOf = (view) => notes.get(view);
function tabOf(state, cm) {
  const view = state.field(import_obsidian2.editorInfoField, false);
  if (!(view instanceof import_obsidian2.MarkdownView)) return null;
  const own = view.editor?.cm;
  const its = cm ?? state.field(import_obsidian2.editorEditorField, false);
  return !own || !its || own === its ? view : null;
}
var Folding = class {
  decorations;
  note = null;
  view;
  constructor(cm) {
    this.view = tabOf(cm.state, cm);
    if (this.view) notes.set(this.view, this.note = new NoteFolds(cm, this.view, kept));
    this.decorations = this.draw(cm);
  }
  update(u) {
    if (!this.note) return;
    if (u.docChanged || u.viewportChanged || (0, import_language3.foldedRanges)(u.startState) !== (0, import_language3.foldedRanges)(u.state)) this.decorations = this.draw(u.view);
  }
  draw(cm) {
    if (!this.note) return import_view3.Decoration.none;
    const { from, to } = cm.viewport;
    const folded = new Set(foldedSections(cm.state));
    const marks = [];
    for (const s of sections(cm.state.doc)) {
      if (s.from < from || s.from > to || !canFold(s)) continue;
      const is = folded.has(s);
      marks.push(import_view3.Decoration.line({ class: `fold-headings-line${is ? " fold-headings-folded" : ""}` }).range(s.from));
      marks.push(import_view3.Decoration.widget({ widget: new ArrowWidget(is), side: -1 }).range(s.from));
    }
    return import_view3.Decoration.set(marks, true);
  }
  destroy() {
    this.note?.drop();
    if (this.view && notes.get(this.view) === this.note) notes.delete(this.view);
  }
};
var kept = new Kept();
var folding = import_view3.ViewPlugin.fromClass(Folding, { decorations: (p) => p.decorations });
function dots(cm, onclick) {
  const el = cm.dom.ownerDocument.createElement("span");
  el.className = "fold-headings-dots";
  el.textContent = "\u2026";
  el.addEventListener("click", onclick);
  return el;
}
function past(cm) {
  const spec = pastSpec(cm.state);
  if (spec) cm.dispatch(spec);
  return !!spec;
}
function foldHeadings() {
  const noteOf = (state) => {
    const view = tabOf(state);
    return view ? notes.get(view) : void 0;
  };
  return [
    (0, import_language3.codeFolding)({ placeholderDOM: dots }),
    import_language3.foldService.of((state, from) => {
      if (!tabOf(state)) return null;
      const s = sections(state.doc).find((h) => h.from === from);
      return s && canFold(s) ? { from: s.head, to: s.to } : null;
    }),
    keepFolds((state) => noteOf(state)?.opened() ?? null),
    stayInHeading,
    import_state3.Prec.high(import_view3.keymap.of([{ key: "ArrowRight", run: past }, { key: "Alt-ArrowRight", run: past }])),
    folding,
    // Once the editor has drawn itself: reading view is drawn from its state.
    import_view3.EditorView.updateListener.of((u) => u.view.plugin(folding)?.note?.updated(u))
  ];
}

// src/main.ts
var ALL = [
  { id: "fold-all", name: "Fold all headings", icon: "list-chevrons-down-up", fold: true },
  { id: "unfold-all", name: "Unfold all headings", icon: "list-chevrons-up-down", fold: false }
];
var FoldHeadingsPlugin = class extends import_obsidian3.Plugin {
  onload() {
    this.registerEditorExtension(foldHeadings());
    for (const { id, name, icon, fold: fold2 } of ALL) {
      this.addCommand({
        id,
        name,
        icon,
        checkCallback: (checking) => {
          const view = this.app.workspace.getActiveViewOfType(import_obsidian3.MarkdownView) ?? this.app.workspace.getMostRecentLeaf()?.view;
          const note = view instanceof import_obsidian3.MarkdownView ? foldsOf(view) : void 0;
          if (!note?.any()) return false;
          if (!checking) note.all(fold2);
          return true;
        }
      });
    }
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, _file, source, leaf) => {
        const view = leaf?.view;
        const note = source === "more-options" && view instanceof import_obsidian3.MarkdownView ? foldsOf(view) : void 0;
        if (!note?.any()) return;
        for (const { name, icon, fold: fold2 } of ALL) menu.addItem((item) => item.setTitle(name).setIcon(icon).setSection("pane").onClick(() => note.all(fold2)));
      })
    );
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2VkaXRvci50cyIsICIuLi9zcmMvYXJyb3cudHMiLCAiLi4vc3JjL25vdGUudHMiLCAiLi4vc3JjL3NlY3Rpb25zLnRzIiwgIi4uL3NyYy9yZWFkaW5nLnRzIiwgIi4uL3NyYy9zdGF0ZS50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gRm9sZCBoZWFkaW5nczogaGlkZXMgYSBzZWN0aW9uIG9mIGEgbm90ZSB1bmRlciBpdHMgaGVhZGluZywgd2hpbGUgcmVhZGluZyBhbmQgd2hpbGUgZWRpdGluZy4gVGhlIGZpbGUgaXMgbmV2ZXIgd3JpdHRlbi5cbmltcG9ydCB7IE1hcmtkb3duVmlldywgUGx1Z2luIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgZm9sZEhlYWRpbmdzLCBmb2xkc09mIH0gZnJvbSAnLi9lZGl0b3InO1xuXG5jb25zdCBBTEwgPSBbXG4gIHsgaWQ6ICdmb2xkLWFsbCcsIG5hbWU6ICdGb2xkIGFsbCBoZWFkaW5ncycsIGljb246ICdsaXN0LWNoZXZyb25zLWRvd24tdXAnLCBmb2xkOiB0cnVlIH0sXG4gIHsgaWQ6ICd1bmZvbGQtYWxsJywgbmFtZTogJ1VuZm9sZCBhbGwgaGVhZGluZ3MnLCBpY29uOiAnbGlzdC1jaGV2cm9ucy11cC1kb3duJywgZm9sZDogZmFsc2UgfSxcbl07XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIEZvbGRIZWFkaW5nc1BsdWdpbiBleHRlbmRzIFBsdWdpbiB7XG4gIG9ubG9hZCgpOiB2b2lkIHtcbiAgICB0aGlzLnJlZ2lzdGVyRWRpdG9yRXh0ZW5zaW9uKGZvbGRIZWFkaW5ncygpKTtcbiAgICBmb3IgKGNvbnN0IHsgaWQsIG5hbWUsIGljb24sIGZvbGQgfSBvZiBBTEwpIHtcbiAgICAgIHRoaXMuYWRkQ29tbWFuZCh7XG4gICAgICAgIGlkLFxuICAgICAgICBuYW1lLFxuICAgICAgICBpY29uLFxuICAgICAgICBjaGVja0NhbGxiYWNrOiAoY2hlY2tpbmcpID0+IHtcbiAgICAgICAgICAvLyBXaXRoIGEgc2lkZSBwYW5lIHN1Y2ggYXMgT3V0bGluZSBpbiB1c2UsIHRoZSBub3RlIGluIGZyb250LlxuICAgICAgICAgIGNvbnN0IHZpZXcgPSB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0QWN0aXZlVmlld09mVHlwZShNYXJrZG93blZpZXcpID8/IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRNb3N0UmVjZW50TGVhZigpPy52aWV3O1xuICAgICAgICAgIGNvbnN0IG5vdGUgPSB2aWV3IGluc3RhbmNlb2YgTWFya2Rvd25WaWV3ID8gZm9sZHNPZih2aWV3KSA6IHVuZGVmaW5lZDtcbiAgICAgICAgICBpZiAoIW5vdGU/LmFueSgpKSByZXR1cm4gZmFsc2U7XG4gICAgICAgICAgaWYgKCFjaGVja2luZykgbm90ZS5hbGwoZm9sZCk7XG4gICAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICAgIH0sXG4gICAgICB9KTtcbiAgICB9XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KFxuICAgICAgdGhpcy5hcHAud29ya3NwYWNlLm9uKCdmaWxlLW1lbnUnLCAobWVudSwgX2ZpbGUsIHNvdXJjZSwgbGVhZikgPT4ge1xuICAgICAgICBjb25zdCB2aWV3ID0gbGVhZj8udmlldztcbiAgICAgICAgY29uc3Qgbm90ZSA9IHNvdXJjZSA9PT0gJ21vcmUtb3B0aW9ucycgJiYgdmlldyBpbnN0YW5jZW9mIE1hcmtkb3duVmlldyA/IGZvbGRzT2YodmlldykgOiB1bmRlZmluZWQ7XG4gICAgICAgIGlmICghbm90ZT8uYW55KCkpIHJldHVybjtcbiAgICAgICAgZm9yIChjb25zdCB7IG5hbWUsIGljb24sIGZvbGQgfSBvZiBBTEwpIG1lbnUuYWRkSXRlbSgoaXRlbSkgPT4gaXRlbS5zZXRUaXRsZShuYW1lKS5zZXRJY29uKGljb24pLnNldFNlY3Rpb24oJ3BhbmUnKS5vbkNsaWNrKCgpID0+IG5vdGUuYWxsKGZvbGQpKSk7XG4gICAgICB9KSxcbiAgICApO1xuICB9XG59XG4iLCAiLy8gVGhlIGVkaXRvcidzIHNpZGU6IHRoZSBhcnJvd3MsIGFuZCB0aGUgcnVsZSBmb3Igd2hhdCBhIGhlYWRpbmcgaG9sZHMuXG5pbXBvcnQgeyBjb2RlRm9sZGluZywgZm9sZGVkUmFuZ2VzLCBmb2xkU2VydmljZSB9IGZyb20gJ0Bjb2RlbWlycm9yL2xhbmd1YWdlJztcbmltcG9ydCB7IFByZWMsIHR5cGUgRWRpdG9yU3RhdGUsIHR5cGUgRXh0ZW5zaW9uLCB0eXBlIFJhbmdlIH0gZnJvbSAnQGNvZGVtaXJyb3Ivc3RhdGUnO1xuaW1wb3J0IHsgRGVjb3JhdGlvbiwgRWRpdG9yVmlldywga2V5bWFwLCBWaWV3UGx1Z2luLCBXaWRnZXRUeXBlLCB0eXBlIERlY29yYXRpb25TZXQsIHR5cGUgVmlld1VwZGF0ZSB9IGZyb20gJ0Bjb2RlbWlycm9yL3ZpZXcnO1xuaW1wb3J0IHsgZWRpdG9yRWRpdG9yRmllbGQsIGVkaXRvckluZm9GaWVsZCwgTWFya2Rvd25WaWV3IH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgYWRkQXJyb3csIHR1cm5BcnJvdyB9IGZyb20gJy4vYXJyb3cnO1xuaW1wb3J0IHsgS2VwdCwgTm90ZUZvbGRzIH0gZnJvbSAnLi9ub3RlJztcbmltcG9ydCB7IGNhbkZvbGQsIGZvbGRlZFNlY3Rpb25zLCBrZWVwRm9sZHMsIHBhc3RTcGVjLCBzZWN0aW9ucywgc3RheUluSGVhZGluZyB9IGZyb20gJy4vc3RhdGUnO1xuXG5jbGFzcyBBcnJvd1dpZGdldCBleHRlbmRzIFdpZGdldFR5cGUge1xuICBjb25zdHJ1Y3Rvcihwcml2YXRlIGZvbGRlZDogYm9vbGVhbikge1xuICAgIHN1cGVyKCk7XG4gIH1cbiAgZXEob3RoZXI6IEFycm93V2lkZ2V0KTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIG90aGVyLmZvbGRlZCA9PT0gdGhpcy5mb2xkZWQ7XG4gIH1cbiAgdG9ET00oY206IEVkaXRvclZpZXcpOiBIVE1MRWxlbWVudCB7XG4gICAgY29uc3QgZWwgPSBjbS5kb20ub3duZXJEb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgZWwuY2xhc3NOYW1lID0gJ2ZvbGQtaGVhZGluZ3MtcGxhY2UnO1xuICAgIGFkZEFycm93KGVsLCB0aGlzLmZvbGRlZCwgKCkgPT4ge1xuICAgICAgY29uc3QgYXQgPSBjbS5wb3NBdERPTShlbCk7XG4gICAgICBjb25zdCBzZWN0aW9uID0gc2VjdGlvbnMoY20uc3RhdGUuZG9jKS5maW5kKChzKSA9PiBzLmZyb20gPT09IGF0KTtcbiAgICAgIGlmIChzZWN0aW9uKSBjbS5wbHVnaW4oZm9sZGluZyk/Lm5vdGU/LnRvZ2dsZShzZWN0aW9uKTtcbiAgICB9KTtcbiAgICByZXR1cm4gZWw7XG4gIH1cbiAgdXBkYXRlRE9NKGVsOiBIVE1MRWxlbWVudCk6IGJvb2xlYW4ge1xuICAgIHR1cm5BcnJvdyhlbC5maXJzdEVsZW1lbnRDaGlsZCBhcyBIVE1MRWxlbWVudCwgdGhpcy5mb2xkZWQpO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG4gIGlnbm9yZUV2ZW50KCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0cnVlO1xuICB9XG59XG5cbmNvbnN0IG5vdGVzID0gbmV3IFdlYWtNYXA8TWFya2Rvd25WaWV3LCBOb3RlRm9sZHM+KCk7XG5leHBvcnQgY29uc3QgZm9sZHNPZiA9ICh2aWV3OiBNYXJrZG93blZpZXcpOiBOb3RlRm9sZHMgfCB1bmRlZmluZWQgPT4gbm90ZXMuZ2V0KHZpZXcpO1xuXG4vKiogVGhlIHRhYiBhbiBlZGl0b3IgaXMgdGhlIG5vdGUgb2YuIE51bGwgZm9yIGEgbWVzc2FnZSBib3gsIGEgYm9hcmQncyBjYXJkIGFuZCBvdGhlciBzbWFsbCBlZGl0b3JzLiAqL1xuZnVuY3Rpb24gdGFiT2Yoc3RhdGU6IEVkaXRvclN0YXRlLCBjbT86IEVkaXRvclZpZXcpOiBNYXJrZG93blZpZXcgfCBudWxsIHtcbiAgY29uc3QgdmlldzogdW5rbm93biA9IHN0YXRlLmZpZWxkKGVkaXRvckluZm9GaWVsZCwgZmFsc2UpO1xuICBpZiAoISh2aWV3IGluc3RhbmNlb2YgTWFya2Rvd25WaWV3KSkgcmV0dXJuIG51bGw7XG4gIC8vIEEgc21hbGwgZWRpdG9yIGNhbiBuYW1lIHRoZSB0YWIgaXQgaXMgaW4gYXMgaXRzIG93bmVyLiBUaGUgdGFiIGhhcyBub25lIG9mIGl0cyBvd24geWV0IHdoaWxlIGl0IGlzIGJlaW5nIG1hZGUuXG4gIGNvbnN0IG93biA9ICh2aWV3LmVkaXRvciBhcyB1bmtub3duIGFzIHsgY20/OiBFZGl0b3JWaWV3IH0gfCB1bmRlZmluZWQpPy5jbTtcbiAgY29uc3QgaXRzID0gY20gPz8gc3RhdGUuZmllbGQoZWRpdG9yRWRpdG9yRmllbGQsIGZhbHNlKTtcbiAgcmV0dXJuICFvd24gfHwgIWl0cyB8fCBvd24gPT09IGl0cyA/IHZpZXcgOiBudWxsO1xufVxuXG5jbGFzcyBGb2xkaW5nIHtcbiAgZGVjb3JhdGlvbnM6IERlY29yYXRpb25TZXQ7XG4gIG5vdGU6IE5vdGVGb2xkcyB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHZpZXc6IE1hcmtkb3duVmlldyB8IG51bGw7XG5cbiAgY29uc3RydWN0b3IoY206IEVkaXRvclZpZXcpIHtcbiAgICB0aGlzLnZpZXcgPSB0YWJPZihjbS5zdGF0ZSwgY20pO1xuICAgIGlmICh0aGlzLnZpZXcpIG5vdGVzLnNldCh0aGlzLnZpZXcsICh0aGlzLm5vdGUgPSBuZXcgTm90ZUZvbGRzKGNtLCB0aGlzLnZpZXcsIGtlcHQpKSk7XG4gICAgdGhpcy5kZWNvcmF0aW9ucyA9IHRoaXMuZHJhdyhjbSk7XG4gIH1cblxuICB1cGRhdGUodTogVmlld1VwZGF0ZSk6IHZvaWQge1xuICAgIGlmICghdGhpcy5ub3RlKSByZXR1cm47XG4gICAgaWYgKHUuZG9jQ2hhbmdlZCB8fCB1LnZpZXdwb3J0Q2hhbmdlZCB8fCBmb2xkZWRSYW5nZXModS5zdGFydFN0YXRlKSAhPT0gZm9sZGVkUmFuZ2VzKHUuc3RhdGUpKSB0aGlzLmRlY29yYXRpb25zID0gdGhpcy5kcmF3KHUudmlldyk7XG4gIH1cblxuICBwcml2YXRlIGRyYXcoY206IEVkaXRvclZpZXcpOiBEZWNvcmF0aW9uU2V0IHtcbiAgICBpZiAoIXRoaXMubm90ZSkgcmV0dXJuIERlY29yYXRpb24ubm9uZTtcbiAgICBjb25zdCB7IGZyb20sIHRvIH0gPSBjbS52aWV3cG9ydDtcbiAgICBjb25zdCBmb2xkZWQgPSBuZXcgU2V0KGZvbGRlZFNlY3Rpb25zKGNtLnN0YXRlKSk7XG4gICAgY29uc3QgbWFya3M6IFJhbmdlPERlY29yYXRpb24+W10gPSBbXTtcbiAgICBmb3IgKGNvbnN0IHMgb2Ygc2VjdGlvbnMoY20uc3RhdGUuZG9jKSkge1xuICAgICAgaWYgKHMuZnJvbSA8IGZyb20gfHwgcy5mcm9tID4gdG8gfHwgIWNhbkZvbGQocykpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgaXMgPSBmb2xkZWQuaGFzKHMpO1xuICAgICAgbWFya3MucHVzaChEZWNvcmF0aW9uLmxpbmUoeyBjbGFzczogYGZvbGQtaGVhZGluZ3MtbGluZSR7aXMgPyAnIGZvbGQtaGVhZGluZ3MtZm9sZGVkJyA6ICcnfWAgfSkucmFuZ2Uocy5mcm9tKSk7XG4gICAgICBtYXJrcy5wdXNoKERlY29yYXRpb24ud2lkZ2V0KHsgd2lkZ2V0OiBuZXcgQXJyb3dXaWRnZXQoaXMpLCBzaWRlOiAtMSB9KS5yYW5nZShzLmZyb20pKTtcbiAgICB9XG4gICAgcmV0dXJuIERlY29yYXRpb24uc2V0KG1hcmtzLCB0cnVlKTtcbiAgfVxuXG4gIGRlc3Ryb3koKTogdm9pZCB7XG4gICAgdGhpcy5ub3RlPy5kcm9wKCk7XG4gICAgaWYgKHRoaXMudmlldyAmJiBub3Rlcy5nZXQodGhpcy52aWV3KSA9PT0gdGhpcy5ub3RlKSBub3Rlcy5kZWxldGUodGhpcy52aWV3KTtcbiAgfVxufVxuXG5jb25zdCBrZXB0ID0gbmV3IEtlcHQoKTtcbmNvbnN0IGZvbGRpbmc6IFZpZXdQbHVnaW48Rm9sZGluZz4gPSBWaWV3UGx1Z2luLmZyb21DbGFzcyhGb2xkaW5nLCB7IGRlY29yYXRpb25zOiAocCkgPT4gcC5kZWNvcmF0aW9ucyB9KTtcblxuLyoqIFN0YW5kcyBmb3IgdGhlIGhpZGRlbiB0ZXh0IGF0IHRoZSBlbmQgb2YgYSBmb2xkZWQgaGVhZGluZy4gQSBjbGljayB1bmZvbGRzIGl0LCBhcyB0aGUgYXJyb3cgZG9lcy4gKi9cbmZ1bmN0aW9uIGRvdHMoY206IEVkaXRvclZpZXcsIG9uY2xpY2s6IChlOiBFdmVudCkgPT4gdm9pZCk6IEhUTUxFbGVtZW50IHtcbiAgY29uc3QgZWwgPSBjbS5kb20ub3duZXJEb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gIGVsLmNsYXNzTmFtZSA9ICdmb2xkLWhlYWRpbmdzLWRvdHMnO1xuICBlbC50ZXh0Q29udGVudCA9ICdcdTIwMjYnO1xuICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIG9uY2xpY2spO1xuICByZXR1cm4gZWw7XG59XG5cbmZ1bmN0aW9uIHBhc3QoY206IEVkaXRvclZpZXcpOiBib29sZWFuIHtcbiAgY29uc3Qgc3BlYyA9IHBhc3RTcGVjKGNtLnN0YXRlKTtcbiAgaWYgKHNwZWMpIGNtLmRpc3BhdGNoKHNwZWMpO1xuICByZXR1cm4gISFzcGVjO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZm9sZEhlYWRpbmdzKCk6IEV4dGVuc2lvbiB7XG4gIGNvbnN0IG5vdGVPZiA9IChzdGF0ZTogRWRpdG9yU3RhdGUpOiBOb3RlRm9sZHMgfCB1bmRlZmluZWQgPT4ge1xuICAgIGNvbnN0IHZpZXcgPSB0YWJPZihzdGF0ZSk7XG4gICAgcmV0dXJuIHZpZXcgPyBub3Rlcy5nZXQodmlldykgOiB1bmRlZmluZWQ7XG4gIH07XG4gIHJldHVybiBbXG4gICAgY29kZUZvbGRpbmcoeyBwbGFjZWhvbGRlckRPTTogZG90cyB9KSxcbiAgICBmb2xkU2VydmljZS5vZigoc3RhdGUsIGZyb20pID0+IHtcbiAgICAgIGlmICghdGFiT2Yoc3RhdGUpKSByZXR1cm4gbnVsbDtcbiAgICAgIGNvbnN0IHMgPSBzZWN0aW9ucyhzdGF0ZS5kb2MpLmZpbmQoKGgpID0+IGguZnJvbSA9PT0gZnJvbSk7XG4gICAgICByZXR1cm4gcyAmJiBjYW5Gb2xkKHMpID8geyBmcm9tOiBzLmhlYWQsIHRvOiBzLnRvIH0gOiBudWxsO1xuICAgIH0pLFxuICAgIGtlZXBGb2xkcygoc3RhdGUpID0+IG5vdGVPZihzdGF0ZSk/Lm9wZW5lZCgpID8/IG51bGwpLFxuICAgIHN0YXlJbkhlYWRpbmcsXG4gICAgUHJlYy5oaWdoKGtleW1hcC5vZihbeyBrZXk6ICdBcnJvd1JpZ2h0JywgcnVuOiBwYXN0IH0sIHsga2V5OiAnQWx0LUFycm93UmlnaHQnLCBydW46IHBhc3QgfV0pKSxcbiAgICBmb2xkaW5nLFxuICAgIC8vIE9uY2UgdGhlIGVkaXRvciBoYXMgZHJhd24gaXRzZWxmOiByZWFkaW5nIHZpZXcgaXMgZHJhd24gZnJvbSBpdHMgc3RhdGUuXG4gICAgRWRpdG9yVmlldy51cGRhdGVMaXN0ZW5lci5vZigodSkgPT4gdS52aWV3LnBsdWdpbihmb2xkaW5nKT8ubm90ZT8udXBkYXRlZCh1KSksXG4gIF07XG59XG4iLCAiLy8gVGhlIGFycm93IGluIHRoZSBtYXJnaW4gb2YgYSBoZWFkaW5nOiB0aGUgc2FtZSBidXR0b24gd2hpbGUgcmVhZGluZyBhbmQgd2hpbGUgZWRpdGluZy5cbmltcG9ydCB7IHNldEljb24sIHNldFRvb2x0aXAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcblxuY29uc3QgQ0xBU1MgPSAnZm9sZC1oZWFkaW5ncy1hcnJvdyc7XG5cbmZ1bmN0aW9uIHNob3coZWw6IEhUTUxFbGVtZW50LCBmb2xkZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgY29uc3QgbGFiZWwgPSBmb2xkZWQgPyAnVW5mb2xkJyA6ICdGb2xkJztcbiAgc2V0SWNvbihlbCwgZm9sZGVkID8gJ2NoZXZyb24tcmlnaHQnIDogJ2NoZXZyb24tZG93bicpO1xuICBzZXRUb29sdGlwKGVsLCBsYWJlbCk7XG4gIGVsLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsIGxhYmVsKTtcbiAgZWwuc2V0QXR0cmlidXRlKCdhcmlhLWV4cGFuZGVkJywgU3RyaW5nKCFmb2xkZWQpKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGFkZEFycm93KHBhcmVudDogSFRNTEVsZW1lbnQsIGZvbGRlZDogYm9vbGVhbiwgb25DbGljazogKCkgPT4gdm9pZCk6IEhUTUxFbGVtZW50IHtcbiAgY29uc3QgeyBlbCB9ID0gdWkuYnV0dG9uKHBhcmVudCwgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICdjaGV2cm9uLWRvd24nLCBsYWJlbDogJ0ZvbGQnLCBvbkNsaWNrIH0pO1xuICBlbC5jbGFzc0xpc3QuYWRkKENMQVNTKTtcbiAgLy8gVGhlIGN1cnNvciBzdGF5cyB3aGVyZSBpdCBpcyBpbiB0aGUgbm90ZS5cbiAgZWwuYWRkRXZlbnRMaXN0ZW5lcignbW91c2Vkb3duJywgKGUpID0+IGUucHJldmVudERlZmF1bHQoKSk7XG4gIHNob3coZWwsIGZvbGRlZCk7XG4gIHJldHVybiBlbDtcbn1cblxuLyoqIFR1cm5zIHRoZSBhcnJvdyBpbiBwbGFjZSwgc28gdGhlIGtleWJvYXJkIHN0YXlzIG9uIGl0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHR1cm5BcnJvdyhlbDogSFRNTEVsZW1lbnQsIGZvbGRlZDogYm9vbGVhbik6IHZvaWQge1xuICBpZiAoZWwuZ2V0QXR0cmlidXRlKCdhcmlhLWV4cGFuZGVkJykgPT09IFN0cmluZyghZm9sZGVkKSkgcmV0dXJuO1xuICBzaG93KGVsLCBmb2xkZWQpO1xufVxuXG5leHBvcnQgY29uc3QgYXJyb3dJbiA9IChoZWFkaW5nOiBIVE1MRWxlbWVudCk6IEhUTUxFbGVtZW50IHwgbnVsbCA9PiBoZWFkaW5nLnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KGA6c2NvcGUgPiAuJHtDTEFTU31gKTtcbiIsICIvLyBUaGUgZm9sZHMgb2Ygb25lIG5vdGUgdGFiOiBoZWxkIGJ5IGl0cyBlZGl0b3IsIGRyYXduIGluIHJlYWRpbmcgdmlldywgYW5kIG9wZW5lZCBieSBhIGp1bXAgaW50byBvbmUuXG5pbXBvcnQgeyBmb2xkZWRSYW5nZXMgfSBmcm9tICdAY29kZW1pcnJvci9sYW5ndWFnZSc7XG5pbXBvcnQgdHlwZSB7IEVkaXRvclZpZXcgYXMgRWRpdG9yLCBWaWV3VXBkYXRlIH0gZnJvbSAnQGNvZGVtaXJyb3Ivdmlldyc7XG5pbXBvcnQgeyBFZGl0b3JWaWV3IH0gZnJvbSAnQGNvZGVtaXJyb3Ivdmlldyc7XG5pbXBvcnQgdHlwZSB7IE1hcmtkb3duVmlldywgVEZpbGUsIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBSZWFkaW5nRm9sZHMsIHR5cGUgUmVhZGluZ0hvc3QgfSBmcm9tICcuL3JlYWRpbmcnO1xuaW1wb3J0IHsgYWxsU2VjdGlvbnMsIGNhbkZvbGQsIGZvbGRlZFNlY3Rpb25zLCBmb2xkU3BlYywgcmV2ZWFsU3BlYywgc2VjdGlvbnMsIHVuZm9sZFNwZWMsIHR5cGUgU2VjdGlvbiB9IGZyb20gJy4vc3RhdGUnO1xuXG4vKiogV2hhdCB3YXMgZm9sZGVkIGluIGVhY2ggbm90ZSBvZiBlYWNoIHRhYiwgYnkgbmFtZTogYSB0YWIgZ29lcyBiYWNrIHRvIGEgbm90ZSBhcyB5b3UgbGVmdCBpdC4gR29uZSB3aXRoIHRoZSB0YWIuICovXG5leHBvcnQgY2xhc3MgS2VwdCB7XG4gIHByaXZhdGUgdGFicyA9IG5ldyBXZWFrTWFwPFdvcmtzcGFjZUxlYWYsIFdlYWtNYXA8VEZpbGUsIHJlYWRvbmx5IHN0cmluZ1tdPj4oKTtcblxuICBnZXQobGVhZjogV29ya3NwYWNlTGVhZiwgZmlsZTogVEZpbGUpOiByZWFkb25seSBzdHJpbmdbXSB7XG4gICAgcmV0dXJuIHRoaXMudGFicy5nZXQobGVhZik/LmdldChmaWxlKSA/PyBbXTtcbiAgfVxuXG4gIHNldChsZWFmOiBXb3Jrc3BhY2VMZWFmLCBmaWxlOiBURmlsZSwga2V5czogcmVhZG9ubHkgc3RyaW5nW10pOiB2b2lkIHtcbiAgICBsZXQgbm90ZXMgPSB0aGlzLnRhYnMuZ2V0KGxlYWYpO1xuICAgIGlmICghbm90ZXMpIHRoaXMudGFicy5zZXQobGVhZiwgKG5vdGVzID0gbmV3IFdlYWtNYXAoKSkpO1xuICAgIG5vdGVzLnNldChmaWxlLCBrZXlzKTtcbiAgfVxufVxuXG4vKiogQXNrcyB3aGF0IGlzIGZvbGRlZCBvdmVyIGFuIGVsZW1lbnQgb2YgdGhlIG5vdGUgdG8gdW5mb2xkOiBGaW5kIGluIG5vdGUgc2VuZHMgaXQgYmVmb3JlIGl0IGdvZXMgdG8gYSBtYXRjaC4gKi9cbmV4cG9ydCBjb25zdCBSRVZFQUwgPSAnaGVsZW5pdGUtcmV2ZWFsJztcblxuLyoqIFJ1bnMgYGJlZm9yZWAgYWhlYWQgb2YgYW4gb2JqZWN0J3Mgb3duIG1ldGhvZC4gUmV0dXJucyB3aGF0IHVuZG9lcyBpdC4gKi9cbmZ1bmN0aW9uIGFoZWFkKG9uOiBhbnksIG5hbWU6IHN0cmluZywgYmVmb3JlOiAoYXJnOiBhbnkpID0+IHZvaWQpOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgb3duID0gb25bbmFtZV07XG4gIGlmICh0eXBlb2Ygb3duICE9PSAnZnVuY3Rpb24nKSByZXR1cm4gKCkgPT4ge307XG4gIGNvbnN0IG91cnMgPSBmdW5jdGlvbiAodGhpczogdW5rbm93biwgLi4uYXJnczogdW5rbm93bltdKTogdW5rbm93biB7XG4gICAgYmVmb3JlKGFyZ3NbMF0pO1xuICAgIHJldHVybiBvd24uYXBwbHkodGhpcywgYXJncyk7XG4gIH07XG4gIGNvbnN0IGhhZCA9IE9iamVjdC5oYXNPd24ob24sIG5hbWUpO1xuICBvbltuYW1lXSA9IG91cnM7XG4gIHJldHVybiAoKSA9PiB7XG4gICAgaWYgKG9uW25hbWVdICE9PSBvdXJzKSByZXR1cm47XG4gICAgaWYgKGhhZCkgb25bbmFtZV0gPSBvd247XG4gICAgZWxzZSBkZWxldGUgb25bbmFtZV07XG4gIH07XG59XG5cbmV4cG9ydCBjbGFzcyBOb3RlRm9sZHMgaW1wbGVtZW50cyBSZWFkaW5nSG9zdCB7XG4gIHByaXZhdGUgcmVhZGluZzogUmVhZGluZ0ZvbGRzIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgdW5kbzogKCgpID0+IHZvaWQpW10gPSBbXTtcbiAgcHJpdmF0ZSBmaWxlOiBURmlsZSB8IG51bGw7XG4gIHByaXZhdGUgZ29uZSA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgY206IEVkaXRvciwgcHJpdmF0ZSB2aWV3OiBNYXJrZG93blZpZXcsIHByaXZhdGUga2VwdDogS2VwdCkge1xuICAgIHRoaXMuZmlsZSA9IHZpZXcuZmlsZTtcbiAgICAvLyBUaGUgdGFiIGlzIHN0aWxsIGJlaW5nIG1hZGU6IHJlYWRpbmcgdmlldyBjb21lcyBhZnRlciB0aGUgZWRpdG9yLlxuICAgIHF1ZXVlTWljcm90YXNrKCgpID0+IHRoaXMuYXR0YWNoKCkpO1xuICB9XG5cbiAgcHJpdmF0ZSBhdHRhY2goKTogdm9pZCB7XG4gICAgY29uc3QgeyBwcmV2aWV3TW9kZSB9ID0gdGhpcy52aWV3O1xuICAgIGlmICh0aGlzLmdvbmUgfHwgIXByZXZpZXdNb2RlKSByZXR1cm47XG4gICAgY29uc3Qgcm9vdCA9IHByZXZpZXdNb2RlLmNvbnRhaW5lckVsO1xuICAgIHRoaXMucmVhZGluZyA9IG5ldyBSZWFkaW5nRm9sZHMocm9vdCwgdGhpcyk7XG4gICAgY29uc3QgYXNrZWQgPSAoZTogRXZlbnQpOiB2b2lkID0+IHRoaXMucmVhZGluZz8ucmV2ZWFsKGUudGFyZ2V0IGFzIE5vZGUpO1xuICAgIHJvb3QuYWRkRXZlbnRMaXN0ZW5lcihSRVZFQUwsIGFza2VkKTtcbiAgICB0aGlzLnVuZG8gPSBbXG4gICAgICAoKSA9PiByb290LnJlbW92ZUV2ZW50TGlzdGVuZXIoUkVWRUFMLCBhc2tlZCksXG4gICAgICAvLyBFdmVyeSBqdW1wIHRvIGEgbGluZSwgZnJvbSBPdXRsaW5lLCBTZWFyY2ggb3IgYSBsaW5rLCBlbmRzIGhlcmUgb25jZSB0aGUgdmlldyBoYXMgd29ya2VkIG91dCB0aGUgbGluZS5cbiAgICAgIGFoZWFkKHByZXZpZXdNb2RlLCAnc2Nyb2xsVG9MaW5lJywgKGxpbmU6IG51bWJlcikgPT4gdGhpcy5yZXZlYWwobGluZSkpLFxuICAgICAgLy8gSGVsZW5pdGUncyBvd24gRmluZCBpbiBub3RlIGNhbGxzIHRoaXMgcmlnaHQgYmVmb3JlIGl0IGdvZXMgdG8gYSBtYXRjaCwgd2hpY2ggaXQgaGFzIG1hcmtlZCBieSB0aGVuLlxuICAgICAgYWhlYWQocHJldmlld01vZGUsICdzdG9wU2Nyb2xsJywgKCkgPT4gdGhpcy5yZXZlYWxGb3VuZChyb290KSksXG4gICAgXTtcbiAgICB0aGlzLnJlYWRpbmcuZHJhdygpO1xuICB9XG5cbiAgLyoqIFRoZSBmb2xkcyB0byBwdXQgYmFjaywgd2hlbiB0aGUgdGFiIGhhcyBqdXN0IGJlZW4gZ2l2ZW4gYW5vdGhlciBub3RlLiAqL1xuICBvcGVuZWQoKTogcmVhZG9ubHkgc3RyaW5nW10gfCBudWxsIHtcbiAgICBjb25zdCB7IGZpbGUsIGxlYWYgfSA9IHRoaXMudmlldztcbiAgICByZXR1cm4gZmlsZSAmJiBmaWxlICE9PSB0aGlzLmZpbGUgPyB0aGlzLmtlcHQuZ2V0KGxlYWYsIGZpbGUpIDogbnVsbDtcbiAgfVxuXG4gIHVwZGF0ZWQodTogVmlld1VwZGF0ZSk6IHZvaWQge1xuICAgIGNvbnN0IGZvbGRlZCA9IGZvbGRlZFJhbmdlcyh1LnN0YXJ0U3RhdGUpICE9PSBmb2xkZWRSYW5nZXModS5zdGF0ZSk7XG4gICAgaWYgKCF1LmRvY0NoYW5nZWQgJiYgIWZvbGRlZCkgcmV0dXJuO1xuICAgIHRoaXMuZmlsZSA9IHRoaXMudmlldy5maWxlO1xuICAgIGlmICh0aGlzLmZpbGUpIHRoaXMua2VwdC5zZXQodGhpcy52aWV3LmxlYWYsIHRoaXMuZmlsZSwgZm9sZGVkU2VjdGlvbnModS5zdGF0ZSkubWFwKChzKSA9PiBzLmtleSkpO1xuICAgIGlmIChmb2xkZWQgJiYgdGhpcy5pc1JlYWRpbmcoKSkgdGhpcy5yZWFkaW5nPy5kcmF3KCk7XG4gIH1cblxuICBwcml2YXRlIGlzUmVhZGluZygpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy52aWV3LmdldE1vZGUoKSA9PT0gJ3ByZXZpZXcnO1xuICB9XG5cbiAgc2VjdGlvbnMoKTogcmVhZG9ubHkgU2VjdGlvbltdIHtcbiAgICByZXR1cm4gc2VjdGlvbnModGhpcy5jbS5zdGF0ZS5kb2MpO1xuICB9XG5cbiAgZm9sZGVkKCk6IHJlYWRvbmx5IFNlY3Rpb25bXSB7XG4gICAgcmV0dXJuIGZvbGRlZFNlY3Rpb25zKHRoaXMuY20uc3RhdGUpO1xuICB9XG5cbiAgLyoqIFRoZXJlIGlzIGEgc2VjdGlvbiB0byBmb2xkLiAqL1xuICBhbnkoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuc2VjdGlvbnMoKS5zb21lKGNhbkZvbGQpO1xuICB9XG5cbiAgdG9nZ2xlKHNlY3Rpb246IFNlY3Rpb24pOiB2b2lkIHtcbiAgICBjb25zdCB7IHN0YXRlIH0gPSB0aGlzLmNtO1xuICAgIHRoaXMuY20uZGlzcGF0Y2goZm9sZGVkU2VjdGlvbnMoc3RhdGUpLmluY2x1ZGVzKHNlY3Rpb24pID8gdW5mb2xkU3BlYyhzdGF0ZSwgW3NlY3Rpb25dKSA6IGZvbGRTcGVjKHN0YXRlLCBbc2VjdGlvbl0pKTtcbiAgfVxuXG4gIHVuZm9sZChsaXN0OiByZWFkb25seSBTZWN0aW9uW10pOiB2b2lkIHtcbiAgICB0aGlzLmNtLmRpc3BhdGNoKHVuZm9sZFNwZWModGhpcy5jbS5zdGF0ZSwgbGlzdCkpO1xuICB9XG5cbiAgYWxsKGZvbGQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBjb25zdCBjaGFuZ2UgPSAoKTogdm9pZCA9PiB7XG4gICAgICBjb25zdCB7IHN0YXRlIH0gPSB0aGlzLmNtO1xuICAgICAgdGhpcy5jbS5kaXNwYXRjaChmb2xkID8gZm9sZFNwZWMoc3RhdGUsIGFsbFNlY3Rpb25zKHN0YXRlKSkgOiB1bmZvbGRTcGVjKHN0YXRlKSk7XG4gICAgfTtcbiAgICBpZiAodGhpcy5pc1JlYWRpbmcoKSkgdGhpcy5yZWFkaW5nPy5rZWVwUGxhY2UoY2hhbmdlKTtcbiAgICBlbHNlIHRoaXMua2VlcFBsYWNlKGNoYW5nZSk7XG4gIH1cblxuICAvKiogQXMgcmVhZGluZyB2aWV3J3M6IHRoZSBzZWN0aW9uIGF0IHRoZSB0b3Agb2YgdGhlIGVkaXRvciBzdGF5cyB0aGVyZS4gKi9cbiAgcHJpdmF0ZSBrZWVwUGxhY2UoY2hhbmdlOiAoKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgY29uc3QgeyBjbSB9ID0gdGhpcztcbiAgICBjb25zdCB0b3AgPSBjbS5zY3JvbGxET00uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkudG9wIC0gY20uZG9jdW1lbnRUb3A7XG4gICAgY29uc3QgeyBmcm9tIH0gPSBjbS5saW5lQmxvY2tBdEhlaWdodCh0b3ApO1xuICAgIGNvbnN0IG1vdmVkID0gY20uc2Nyb2xsRE9NLnNjcm9sbFRvcCA+IDA7XG4gICAgY2hhbmdlKCk7XG4gICAgY29uc3QgYXQgPSB0aGlzLnNlY3Rpb25zKCkuZmluZExhc3QoKHMpID0+IHMuZnJvbSA8PSBmcm9tKTtcbiAgICBpZiAoIW1vdmVkIHx8ICFhdCkgcmV0dXJuO1xuICAgIGNvbnN0IG92ZXIgPSB0aGlzLmZvbGRlZCgpLmZpbmQoKHMpID0+IGF0LmZyb20gPiBzLmhlYWQgJiYgYXQuZnJvbSA8PSBzLnRvKSA/PyBhdDtcbiAgICBjbS5kaXNwYXRjaCh7IGVmZmVjdHM6IEVkaXRvclZpZXcuc2Nyb2xsSW50b1ZpZXcob3Zlci5mcm9tLCB7IHk6ICdzdGFydCcgfSkgfSk7XG4gIH1cblxuICBwcml2YXRlIHJldmVhbChsaW5lOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBzcGVjID0gcmV2ZWFsU3BlYyh0aGlzLmNtLnN0YXRlLCBsaW5lKTtcbiAgICBpZiAoc3BlYykgdGhpcy5jbS5kaXNwYXRjaChzcGVjKTtcbiAgfVxuXG4gIHByaXZhdGUgcmV2ZWFsRm91bmQocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb25zdCBmb3VuZCA9IHJvb3Qub3duZXJEb2N1bWVudC5kZWZhdWx0Vmlldz8uQ1NTLmhpZ2hsaWdodHM/LmdldCgnbm90ZS1maW5kLWN1cnJlbnQnKTtcbiAgICBmb3VuZD8uZm9yRWFjaCgocmFuZ2UpID0+IHtcbiAgICAgIGlmIChyb290LmNvbnRhaW5zKHJhbmdlLnN0YXJ0Q29udGFpbmVyKSkgdGhpcy5yZWFkaW5nPy5yZXZlYWwocmFuZ2Uuc3RhcnRDb250YWluZXIpO1xuICAgIH0pO1xuICB9XG5cbiAgZHJvcCgpOiB2b2lkIHtcbiAgICB0aGlzLmdvbmUgPSB0cnVlO1xuICAgIGZvciAoY29uc3QgdW5kbyBvZiB0aGlzLnVuZG8pIHVuZG8oKTtcbiAgICB0aGlzLnJlYWRpbmc/LmRyb3AoKTtcbiAgICB0aGlzLnJlYWRpbmcgPSBudWxsO1xuICB9XG59XG4iLCAiLy8gVGhlIGhlYWRpbmdzIG9mIGEgbm90ZSwgd2hhdCBlYWNoIG9uZSBob2xkcywgYW5kIHdoYXQgYSBmb2xkZWQgb25lIGhpZGVzLiBQdXJlLlxuXG5leHBvcnQgaW50ZXJmYWNlIEhlYWRpbmcge1xuICBsZXZlbDogbnVtYmVyO1xuICAvKiogQXMgd3JpdHRlbiwgd2l0aG91dCB0aGUgbWFya3MgYXJvdW5kIGl0LiAqL1xuICB0ZXh0OiBzdHJpbmc7XG4gIC8qKiBJdHMgZmlyc3QgYW5kIGxhc3QgbGluZSwgZnJvbSAwOiB0aGV5IGRpZmZlciBvbmx5IGZvciBhIGhlYWRpbmcgdW5kZXJsaW5lZCB3aXRoID09PSBvciAtLS0uICovXG4gIGxpbmU6IG51bWJlcjtcbiAgbGFzdDogbnVtYmVyO1xuICAvKiogVGhlIGxhc3QgbGluZSB3aXRoIHNvbWV0aGluZyBvbiBpdCBiZWZvcmUgdGhlIG5leHQgaGVhZGluZyBvZiB0aGUgc2FtZSBvciBhIGhpZ2hlciBsZXZlbDsgYGxhc3RgIGZvciBhbiBlbXB0eSBzZWN0aW9uLiAqL1xuICBlbmQ6IG51bWJlcjtcbn1cblxuY29uc3QgRkVOQ0UgPSAvXlxccyooYHszLH18fnszLH0pKC4qKSQvO1xuY29uc3QgQVRYID0gL14gezAsM30oI3sxLDZ9KSg/OlsgXFx0XSsoLiopKT8kLztcbmNvbnN0IFVOREVSTElORSA9IC9eIHswLDN9KD0rfC0rKVsgXFx0XSokLztcbmNvbnN0IExJU1QgPSAvXlxccyooPzpbLSorXXxcXGQrWy4pXSkoPzpcXHN8JCkvO1xuLyoqIExpbmVzIHRoYXQgY2Fubm90IGJlIHRoZSB0ZXh0IG9mIGFuIHVuZGVybGluZWQgaGVhZGluZzogYSBxdW90ZSwgYSB0YWJsZSwgYW4gaW5kZW50ZWQgY29kZSBsaW5lLCBhIHJ1bGUuICovXG5jb25zdCBOT1RfVEVYVCA9IC9eKD86IHswLDN9Wz58PF18IHs0fXxcXHR8IHswLDN9KD86Wy0qX11bIFxcdF0qKXszLH0kKS87XG5cbi8qKiBUaGUgd29yZHMgb2YgYSBoZWFkaW5nLCBjb21wYXJlZCB0aGUgc2FtZSB3YXkgaG93ZXZlciBpdCBpcyBzcGFjZWQgb3IgY2xvc2VkIHdpdGggYCNgLiAqL1xuZXhwb3J0IGNvbnN0IHdvcmRzID0gKHM6IHN0cmluZyk6IHN0cmluZyA9PiBzLnJlcGxhY2UoLyhefFxccyspIytcXHMqJC8sICcnKS50cmltKCkucmVwbGFjZSgvXFxzKy9nLCAnICcpO1xuXG4vKiogV2hhdCBhIG11bHRpLWxpbmUgYmxvY2sgdGhhdCBzdGFydHMgb24gdGhpcyBsaW5lIGVuZHMgd2l0aCwgb3IgbnVsbC4gSGVhZGluZ3MgYXJlIG5vdCBsb29rZWQgZm9yIGluc2lkZSBvbmUuICovXG5mdW5jdGlvbiBvcGVucyhsaW5lOiBzdHJpbmcpOiBSZWdFeHAgfCBudWxsIHtcbiAgY29uc3QgZmVuY2UgPSBGRU5DRS5leGVjKGxpbmUpO1xuICBpZiAoZmVuY2UgJiYgIShmZW5jZVsxXSFbMF0gPT09ICdgJyAmJiBmZW5jZVsyXSEuaW5jbHVkZXMoJ2AnKSkpIHJldHVybiBuZXcgUmVnRXhwKGBeXFxcXHMqXFxcXCR7ZmVuY2VbMV0hWzBdfXske2ZlbmNlWzFdIS5sZW5ndGh9LH1cXFxccyokYCk7XG4gIGNvbnN0IHJlc3QgPSBsaW5lLnRyaW0oKTtcbiAgaWYgKHJlc3Quc3RhcnRzV2l0aCgnJCQnKSAmJiAhcmVzdC5pbmNsdWRlcygnJCQnLCAyKSkgcmV0dXJuIC9cXCRcXCQvO1xuICBpZiAocmVzdC5zdGFydHNXaXRoKCclJScpICYmICFyZXN0LmluY2x1ZGVzKCclJScsIDIpKSByZXR1cm4gLyUlLztcbiAgaWYgKHJlc3Quc3RhcnRzV2l0aCgnPCEtLScpICYmICFyZXN0LmluY2x1ZGVzKCctLT4nLCA0KSkgcmV0dXJuIC8tLT4vO1xuICByZXR1cm4gbnVsbDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGhlYWRpbmdzKGxpbmVzOiByZWFkb25seSBzdHJpbmdbXSk6IEhlYWRpbmdbXSB7XG4gIGNvbnN0IGZvdW5kOiBIZWFkaW5nW10gPSBbXTtcbiAgY29uc3QgYWRkID0gKGxldmVsOiBudW1iZXIsIHRleHQ6IHN0cmluZywgbGluZTogbnVtYmVyLCBsYXN0OiBudW1iZXIpOiB2b2lkID0+IHZvaWQgZm91bmQucHVzaCh7IGxldmVsLCB0ZXh0OiB3b3Jkcyh0ZXh0KSwgbGluZSwgbGFzdCwgZW5kOiBsYXN0IH0pO1xuICBsZXQgY2xvc2VzOiBSZWdFeHAgfCBudWxsID0gbnVsbDtcbiAgbGV0IGluTGlzdCA9IGZhbHNlO1xuICAvKiogV2hlcmUgdGhlIHBhcmFncmFwaCBiZWluZyByZWFkIHN0YXJ0cywgb3IgLTEuICovXG4gIGxldCB0ZXh0ID0gLTE7XG4gIGxldCBhdCA9IDA7XG4gIGlmICgvXi0tLVsgXFx0XSokLy50ZXN0KGxpbmVzWzBdID8/ICcnKSkge1xuICAgIGNvbnN0IGVuZCA9IGxpbmVzLmZpbmRJbmRleCgobCwgaSkgPT4gaSA+IDAgJiYgL14oPzotLS18XFwuXFwuXFwuKVsgXFx0XSokLy50ZXN0KGwpKTtcbiAgICBpZiAoZW5kID4gMCkgYXQgPSBlbmQgKyAxO1xuICB9XG4gIGZvciAoOyBhdCA8IGxpbmVzLmxlbmd0aDsgYXQrKykge1xuICAgIGNvbnN0IGxpbmUgPSBsaW5lc1thdF0hO1xuICAgIGlmIChjbG9zZXMpIHtcbiAgICAgIGlmIChjbG9zZXMudGVzdChsaW5lKSkgY2xvc2VzID0gbnVsbDtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBpZiAoIWxpbmUudHJpbSgpKSB7XG4gICAgICB0ZXh0ID0gLTE7XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgY29uc3QgaW5JdGVtID0gaW5MaXN0ICYmIC9eKD86IHsyfXxcXHQpLy50ZXN0KGxpbmUpO1xuICAgIGNsb3NlcyA9IG9wZW5zKGxpbmUpO1xuICAgIGlmIChjbG9zZXMpIHtcbiAgICAgIHRleHQgPSAtMTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBjb25zdCBhdHggPSBpbkl0ZW0gPyBudWxsIDogQVRYLmV4ZWMobGluZSk7XG4gICAgaWYgKGF0eCkge1xuICAgICAgYWRkKGF0eFsxXSEubGVuZ3RoLCBhdHhbMl0gPz8gJycsIGF0LCBhdCk7XG4gICAgICBpbkxpc3QgPSBmYWxzZTtcbiAgICAgIHRleHQgPSAtMTtcbiAgICB9IGVsc2UgaWYgKHRleHQgPj0gMCAmJiBVTkRFUkxJTkUudGVzdChsaW5lKSkge1xuICAgICAgYWRkKGxpbmUudHJpbSgpWzBdID09PSAnPScgPyAxIDogMiwgbGluZXMuc2xpY2UodGV4dCwgYXQpLmpvaW4oJyAnKSwgdGV4dCwgYXQpO1xuICAgICAgdGV4dCA9IC0xO1xuICAgIH0gZWxzZSBpZiAoTElTVC50ZXN0KGxpbmUpKSB7XG4gICAgICBpbkxpc3QgPSB0cnVlO1xuICAgICAgdGV4dCA9IC0xO1xuICAgIH0gZWxzZSB7XG4gICAgICAvLyBBIGxpbmUgcmlnaHQgdW5kZXIgYSBsaXN0IGl0ZW0gc3RpbGwgYmVsb25ncyB0byBpdC5cbiAgICAgIGlmICghaW5JdGVtICYmICFsaW5lc1thdCAtIDFdPy50cmltKCkpIGluTGlzdCA9IGZhbHNlO1xuICAgICAgaWYgKGluTGlzdCB8fCBOT1RfVEVYVC50ZXN0KGxpbmUpKSB0ZXh0ID0gLTE7XG4gICAgICBlbHNlIGlmICh0ZXh0IDwgMCkgdGV4dCA9IGF0O1xuICAgIH1cbiAgfVxuICBmb3VuZC5mb3JFYWNoKChoLCBpKSA9PiB7XG4gICAgY29uc3QgbmV4dCA9IGZvdW5kLmZpbmRJbmRleCgobywgaikgPT4gaiA+IGkgJiYgby5sZXZlbCA8PSBoLmxldmVsKTtcbiAgICBsZXQgZW5kID0gKG5leHQgPCAwID8gbGluZXMubGVuZ3RoIDogZm91bmRbbmV4dF0hLmxpbmUpIC0gMTtcbiAgICB3aGlsZSAoZW5kID4gaC5sYXN0ICYmICFsaW5lc1tlbmRdIS50cmltKCkpIGVuZC0tO1xuICAgIGguZW5kID0gTWF0aC5tYXgoZW5kLCBoLmxhc3QpO1xuICB9KTtcbiAgcmV0dXJuIGZvdW5kO1xufVxuXG4vKiogTmFtZXMgZWFjaCBoZWFkaW5nIGJ5IGxldmVsLCB0ZXh0IGFuZCB3aGljaCBvbmUgb2YgdGhhdCBuYW1lIGl0IGlzLCBzbyBhIGZvbGQgaXMgZm91bmQgYWdhaW4gaW4gYSBjaGFuZ2VkIG5vdGUuICovXG5leHBvcnQgZnVuY3Rpb24ga2V5cyhsaXN0OiByZWFkb25seSB7IGxldmVsOiBudW1iZXI7IHRleHQ6IHN0cmluZyB9W10pOiBzdHJpbmdbXSB7XG4gIGNvbnN0IHNlZW4gPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuICByZXR1cm4gbGlzdC5tYXAoKGgpID0+IHtcbiAgICBjb25zdCBuYW1lID0gYCR7aC5sZXZlbH0gJHtoLnRleHR9YDtcbiAgICBjb25zdCBudGggPSBzZWVuLmdldChuYW1lKSA/PyAwO1xuICAgIHNlZW4uc2V0KG5hbWUsIG50aCArIDEpO1xuICAgIHJldHVybiBgJHtudGh9ICR7bmFtZX1gO1xuICB9KTtcbn1cblxuLyoqIEEgc2luZ2xlIHRpdGxlIGF0IHRoZSB0b3A6IHRoZSBmaXJzdCBoZWFkaW5nLCB3aGVuIG5vIG90aGVyIGlzIGF0IGl0cyBsZXZlbCBvciBhYm92ZS4gRm9sZGluZyBpdCB3b3VsZCBsZWF2ZSBvbmUgbGluZS4gKi9cbmV4cG9ydCBjb25zdCBoYXNUaXRsZSA9IChsZXZlbHM6IHJlYWRvbmx5IG51bWJlcltdKTogYm9vbGVhbiA9PiBsZXZlbHMubGVuZ3RoID4gMCAmJiBsZXZlbHMuc2xpY2UoMSkuZXZlcnkoKGwpID0+IGwgPiBsZXZlbHNbMF0hKTtcblxuLyoqXG4gKiBUaGUgZHJhd24gYmxvY2tzIG9mIGEgbm90ZSwgaW4gb3JkZXI6IGEgaGVhZGluZydzIGxldmVsLCBudWxsIGZvciBhbnkgb3RoZXIgYmxvY2ssIGFuZCAwIGZvciB3aGF0IGJlbG9uZ3MgdG8gdGhlIG5vdGUgYXNcbiAqIGEgd2hvbGUgKGl0cyBmb290bm90ZXMpLCB3aGljaCBlbmRzIGV2ZXJ5IHNlY3Rpb24uXG4gKi9cbmV4cG9ydCB0eXBlIEJsb2NrID0gbnVtYmVyIHwgbnVsbDtcblxuY29uc3QgZW5kcyA9IChibG9jazogQmxvY2sgfCB1bmRlZmluZWQsIGxldmVsOiBudW1iZXIpOiBib29sZWFuID0+IGJsb2NrID09PSB1bmRlZmluZWQgfHwgKGJsb2NrICE9PSBudWxsICYmIGJsb2NrIDw9IGxldmVsKTtcblxuLyoqIE5vdGhpbmcgaXMgZHJhd24gYmV0d2VlbiB0aGlzIGhlYWRpbmcgYW5kIHRoZSBuZXh0IG9mIGl0cyBsZXZlbCBvciBhYm92ZS4gKi9cbmV4cG9ydCBjb25zdCBpc0VtcHR5ID0gKGJsb2NrczogcmVhZG9ubHkgQmxvY2tbXSwgYXQ6IG51bWJlcik6IGJvb2xlYW4gPT4gZW5kcyhibG9ja3NbYXQgKyAxXSwgYmxvY2tzW2F0XSEpO1xuXG4vKiogV2hpY2ggYmxvY2tzIHRoZSBmb2xkZWQgaGVhZGluZ3MgaGlkZTogYWxsIHVwIHRvIHRoZSBuZXh0IGhlYWRpbmcgb2YgdGhlIHNhbWUgb3IgYSBoaWdoZXIgbGV2ZWwuICovXG5leHBvcnQgZnVuY3Rpb24gaGlkZGVuKGJsb2NrczogcmVhZG9ubHkgQmxvY2tbXSwgZm9sZGVkOiBSZWFkb25seVNldDxudW1iZXI+KTogYm9vbGVhbltdIHtcbiAgbGV0IGN1dCA9IC0xO1xuICByZXR1cm4gYmxvY2tzLm1hcCgoYmxvY2ssIGkpID0+IHtcbiAgICBpZiAoY3V0ID49IDAgJiYgZW5kcyhibG9jaywgY3V0KSkgY3V0ID0gLTE7XG4gICAgY29uc3QgaGlkZSA9IGN1dCA+PSAwO1xuICAgIGlmICghaGlkZSAmJiBibG9jayAmJiBmb2xkZWQuaGFzKGkpKSBjdXQgPSBibG9jaztcbiAgICByZXR1cm4gaGlkZTtcbiAgfSk7XG59XG5cbi8qKiBUaGUgZm9sZGVkIGhlYWRpbmdzIHRoYXQgaGlkZSB0aGlzIGJsb2NrLCBvbmUgaW5zaWRlIHRoZSBvdGhlci4gKi9cbmV4cG9ydCBmdW5jdGlvbiBoaWRlcnMoYmxvY2tzOiByZWFkb25seSBCbG9ja1tdLCBmb2xkZWQ6IFJlYWRvbmx5U2V0PG51bWJlcj4sIGF0OiBudW1iZXIpOiBudW1iZXJbXSB7XG4gIGNvbnN0IGZvdW5kOiBudW1iZXJbXSA9IFtdO1xuICBsZXQgbGV2ZWwgPSBJbmZpbml0eTtcbiAgZm9yIChsZXQgaSA9IGF0OyBpID49IDAgJiYgbGV2ZWwgPiAwOyBpLS0pIHtcbiAgICBjb25zdCBibG9jayA9IGJsb2Nrc1tpXTtcbiAgICBpZiAoYmxvY2sgPT09IG51bGwgfHwgYmxvY2sgPT09IHVuZGVmaW5lZCB8fCBibG9jayA+PSBsZXZlbCkgY29udGludWU7XG4gICAgaWYgKGkgIT09IGF0ICYmIGZvbGRlZC5oYXMoaSkpIGZvdW5kLnB1c2goaSk7XG4gICAgbGV2ZWwgPSBibG9jaztcbiAgfVxuICByZXR1cm4gZm91bmQ7XG59XG5cbi8qKlxuICogV2hpY2ggb2YgdGhlIG5vdGUncyBoZWFkaW5ncyBlYWNoIGRyYXduIG9uZSBpcywgaW4gb3JkZXI7IC0xIGZvciBub25lLiBNYXRjaGVkIGJ5IGxldmVsIGFuZCB3b3Jkcywgc28gb25lIHRoYXQgaXNcbiAqIGRyYXduIGJ1dCBub3QgbGlzdGVkLCBvciBsaXN0ZWQgYnV0IG5vdCBkcmF3biwgZG9lcyBub3Qgc2hpZnQgdGhlIG9uZXMgYWZ0ZXIgaXQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBtYXRjaChsaXN0OiByZWFkb25seSB7IGxldmVsOiBudW1iZXI7IHRleHQ6IHN0cmluZyB9W10sIGRyYXduOiByZWFkb25seSB7IGxldmVsOiBudW1iZXI7IHRleHQ6IHN0cmluZyB9W10pOiBudW1iZXJbXSB7XG4gIGxldCBmcm9tID0gMDtcbiAgcmV0dXJuIGRyYXduLm1hcCgoZCkgPT4ge1xuICAgIGNvbnN0IGkgPSBsaXN0LmZpbmRJbmRleCgoaCwgYXQpID0+IGF0ID49IGZyb20gJiYgaC5sZXZlbCA9PT0gZC5sZXZlbCAmJiBoLnRleHQgPT09IGQudGV4dCk7XG4gICAgaWYgKGkgPj0gMCkgZnJvbSA9IGkgKyAxO1xuICAgIHJldHVybiBpO1xuICB9KTtcbn1cbiIsICIvLyBSZWFkaW5nIHZpZXc6IHRoZSBhcnJvd3MsIGFuZCB0aGUgYmxvY2tzIGEgZm9sZGVkIGhlYWRpbmcgaGlkZXMuXG5pbXBvcnQgeyBhZGRBcnJvdywgYXJyb3dJbiwgdHVybkFycm93IH0gZnJvbSAnLi9hcnJvdyc7XG5pbXBvcnQgeyBoaWRkZW4sIGhpZGVycywgaXNFbXB0eSwgbWF0Y2gsIHdvcmRzLCB0eXBlIEJsb2NrIH0gZnJvbSAnLi9zZWN0aW9ucyc7XG5pbXBvcnQgdHlwZSB7IFNlY3Rpb24gfSBmcm9tICcuL3N0YXRlJztcblxuY29uc3QgSElEREVOID0gJ2ZvbGQtaGVhZGluZ3MtaGlkZGVuJztcbmNvbnN0IEZPTERFRCA9ICdmb2xkLWhlYWRpbmdzLWZvbGRlZCc7XG4vKiogQSBoZWFkaW5nIHRoaXMgY2xvc2UgdW5kZXIgdGhlIHRvcCBlZGdlIGNvdW50cyBhcyBhdCB0aGUgdG9wLCBpbiBwaXhlbHMuICovXG5jb25zdCBTTEFDSyA9IDg7XG5cbmV4cG9ydCBpbnRlcmZhY2UgUmVhZGluZ0hvc3Qge1xuICBzZWN0aW9ucygpOiByZWFkb25seSBTZWN0aW9uW107XG4gIGZvbGRlZCgpOiByZWFkb25seSBTZWN0aW9uW107XG4gIHRvZ2dsZShzZWN0aW9uOiBTZWN0aW9uKTogdm9pZDtcbiAgdW5mb2xkKGxpc3Q6IHJlYWRvbmx5IFNlY3Rpb25bXSk6IHZvaWQ7XG59XG5cbmludGVyZmFjZSBEcmF3biB7XG4gIGVsOiBIVE1MRWxlbWVudDtcbiAgaGVhZGluZzogSFRNTEVsZW1lbnQgfCBudWxsO1xuICBibG9jazogQmxvY2s7XG4gIHNlY3Rpb246IFNlY3Rpb24gfCBudWxsO1xufVxuXG4vKiogVGhlIG5vdGUncyBvd24gaGVhZGluZ3MgYXJlIHJpZ2h0IGluIGl0cyBibG9ja3M6IG9uZSBvZiBhbiBlbWJlZGRlZCBub3RlIG9yIGEgZHJhd24gYmxvY2sgc2l0cyBkZWVwZXIuICovXG5jb25zdCBoZWFkaW5nSW4gPSAoZWw6IEVsZW1lbnQpOiBIVE1MRWxlbWVudCB8IG51bGwgPT4gZWwucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJzpzY29wZSA+IDppcyhoMSwgaDIsIGgzLCBoNCwgaDUsIGg2KVtkYXRhLWhlYWRpbmddJyk7XG5cbmV4cG9ydCBjbGFzcyBSZWFkaW5nRm9sZHMge1xuICBwcml2YXRlIHJlZHJhd246IE11dGF0aW9uT2JzZXJ2ZXI7XG4gIHByaXZhdGUgc2l6ZXI6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cbiAgLyoqIGByb290YCBpcyB0aGUgc2Nyb2xsZXIgdGhlIG5vdGUgaXMgZHJhd24gaW4uIEl0IGlzIGZpbGxlZCBhZ2FpbiBlYWNoIHRpbWUgdGhlIG5vdGUgY2hhbmdlcy4gKi9cbiAgY29uc3RydWN0b3IocHJpdmF0ZSByb290OiBIVE1MRWxlbWVudCwgcHJpdmF0ZSBob3N0OiBSZWFkaW5nSG9zdCkge1xuICAgIHRoaXMucmVkcmF3biA9IG5ldyBNdXRhdGlvbk9ic2VydmVyKCgpID0+IHRoaXMuZHJhdygpKTtcbiAgICB0aGlzLnJlZHJhd24ub2JzZXJ2ZShyb290LCB7IGNoaWxkTGlzdDogdHJ1ZSB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYmxvY2tzKCk6IERyYXduW10ge1xuICAgIGNvbnN0IGxpc3QgPSBBcnJheS5mcm9tKHRoaXMuc2l6ZXI/LmNoaWxkcmVuID8/IFtdKS5tYXAoKG5vZGUpOiBEcmF3biA9PiB7XG4gICAgICBjb25zdCBlbCA9IG5vZGUgYXMgSFRNTEVsZW1lbnQ7XG4gICAgICBjb25zdCBoZWFkaW5nID0gaGVhZGluZ0luKGVsKTtcbiAgICAgIGNvbnN0IHdob2xlID0gZWwubWF0Y2hlcygnLm1vZC1oZWFkZXIsIC5tb2QtZm9vdGVyJykgfHwgISFlbC5xdWVyeVNlbGVjdG9yKCc6c2NvcGUgPiAuZm9vdG5vdGVzJyk7XG4gICAgICByZXR1cm4geyBlbCwgaGVhZGluZywgYmxvY2s6IGhlYWRpbmcgPyBOdW1iZXIoaGVhZGluZy50YWdOYW1lWzFdKSA6IHdob2xlID8gMCA6IG51bGwsIHNlY3Rpb246IG51bGwgfTtcbiAgICB9KTtcbiAgICBjb25zdCBkcmF3biA9IGxpc3QuZmlsdGVyKChkKSA9PiBkLmhlYWRpbmcpO1xuICAgIGNvbnN0IHNlY3Rpb25zID0gdGhpcy5ob3N0LnNlY3Rpb25zKCk7XG4gICAgY29uc3Qgd2hpY2ggPSBtYXRjaChzZWN0aW9ucywgZHJhd24ubWFwKChkKSA9PiAoeyBsZXZlbDogZC5ibG9jayEsIHRleHQ6IHdvcmRzKGQuaGVhZGluZyEuZGF0YXNldC5oZWFkaW5nISkgfSkpKTtcbiAgICBkcmF3bi5mb3JFYWNoKChkLCBpKSA9PiAoZC5zZWN0aW9uID0gc2VjdGlvbnNbd2hpY2hbaV0hXSA/PyBudWxsKSk7XG4gICAgcmV0dXJuIGxpc3Q7XG4gIH1cblxuICBwcml2YXRlIGZvbGRlZEluKGJsb2NrczogcmVhZG9ubHkgRHJhd25bXSk6IFNldDxudW1iZXI+IHtcbiAgICBjb25zdCBmb2xkZWQgPSBuZXcgU2V0KHRoaXMuaG9zdC5mb2xkZWQoKSk7XG4gICAgcmV0dXJuIG5ldyBTZXQoYmxvY2tzLmZsYXRNYXAoKGQsIGkpID0+IChkLnNlY3Rpb24gJiYgZm9sZGVkLmhhcyhkLnNlY3Rpb24pID8gW2ldIDogW10pKSk7XG4gIH1cblxuICBkcmF3KCk6IHZvaWQge1xuICAgIGNvbnN0IHNpemVyID0gdGhpcy5yb290LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCc6c2NvcGUgPiAubWFya2Rvd24tcHJldmlldy1zaXplcicpO1xuICAgIGlmIChzaXplciAhPT0gdGhpcy5zaXplcikge1xuICAgICAgdGhpcy5zaXplciA9IHNpemVyO1xuICAgICAgdGhpcy5yZWRyYXduLmRpc2Nvbm5lY3QoKTtcbiAgICAgIHRoaXMucmVkcmF3bi5vYnNlcnZlKHRoaXMucm9vdCwgeyBjaGlsZExpc3Q6IHRydWUgfSk7XG4gICAgICBpZiAoc2l6ZXIpIHRoaXMucmVkcmF3bi5vYnNlcnZlKHNpemVyLCB7IGNoaWxkTGlzdDogdHJ1ZSB9KTtcbiAgICB9XG4gICAgY29uc3QgZHJhd24gPSB0aGlzLmJsb2NrcygpO1xuICAgIGNvbnN0IGJsb2NrcyA9IGRyYXduLm1hcCgoZCkgPT4gZC5ibG9jayk7XG4gICAgY29uc3QgZm9sZGVkID0gdGhpcy5mb2xkZWRJbihkcmF3bik7XG4gICAgY29uc3QgaGlkZSA9IGhpZGRlbihibG9ja3MsIGZvbGRlZCk7XG4gICAgZHJhd24uZm9yRWFjaCgoeyBlbCwgaGVhZGluZywgc2VjdGlvbiB9LCBpKSA9PiB7XG4gICAgICBpZiAoZWwuY2xhc3NMaXN0LmNvbnRhaW5zKEhJRERFTikgIT09IGhpZGVbaV0pIHtcbiAgICAgICAgZWwuY2xhc3NMaXN0LnRvZ2dsZShISURERU4sIGhpZGVbaV0pO1xuICAgICAgICAvLyBPdXQgb2YgcmVhY2ggb2YgdGhlIGtleWJvYXJkIGFuZCBvZiBzY3JlZW4gcmVhZGVycywgYnV0IHN0aWxsIHRoZXJlIGZvciBGaW5kIGluIG5vdGUuXG4gICAgICAgIGVsLmluZXJ0ID0gaGlkZVtpXSE7XG4gICAgICB9XG4gICAgICBpZiAoIWhlYWRpbmcpIHJldHVybjtcbiAgICAgIGNvbnN0IGFycm93ID0gYXJyb3dJbihoZWFkaW5nKTtcbiAgICAgIGlmICghc2VjdGlvbiB8fCBpc0VtcHR5KGJsb2NrcywgaSkpIHtcbiAgICAgICAgYXJyb3c/LnJlbW92ZSgpO1xuICAgICAgICBoZWFkaW5nLmNsYXNzTGlzdC5yZW1vdmUoRk9MREVEKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaGVhZGluZy5jbGFzc0xpc3QudG9nZ2xlKEZPTERFRCwgZm9sZGVkLmhhcyhpKSk7XG4gICAgICBpZiAoYXJyb3cpIHR1cm5BcnJvdyhhcnJvdywgZm9sZGVkLmhhcyhpKSk7XG4gICAgICBlbHNlIGhlYWRpbmcucHJlcGVuZChhZGRBcnJvdyhoZWFkaW5nLCBmb2xkZWQuaGFzKGkpLCAoKSA9PiB0aGlzLmNsaWNrZWQoaGVhZGluZykpKTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgY2xpY2tlZChoZWFkaW5nOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGNvbnN0IHNlY3Rpb24gPSB0aGlzLmJsb2NrcygpLmZpbmQoKGQpID0+IGQuaGVhZGluZyA9PT0gaGVhZGluZyk/LnNlY3Rpb247XG4gICAgaWYgKHNlY3Rpb24pIHRoaXMuaG9zdC50b2dnbGUoc2VjdGlvbik7XG4gIH1cblxuICAvKiogVW5mb2xkcyB3aGF0IGhpZGVzIHRoaXMgcGFydCBvZiB0aGUgcGFnZS4gKi9cbiAgcmV2ZWFsKG5vZGU6IE5vZGUgfCBudWxsKTogdm9pZCB7XG4gICAgY29uc3QgZHJhd24gPSB0aGlzLmJsb2NrcygpO1xuICAgIGNvbnN0IGF0ID0gZHJhd24uZmluZEluZGV4KChkKSA9PiBkLmVsLmNvbnRhaW5zKG5vZGUpKTtcbiAgICBpZiAoYXQgPCAwIHx8ICFkcmF3blthdF0hLmVsLmNsYXNzTGlzdC5jb250YWlucyhISURERU4pKSByZXR1cm47XG4gICAgdGhpcy5ob3N0LnVuZm9sZChoaWRlcnMoZHJhd24ubWFwKChkKSA9PiBkLmJsb2NrKSwgdGhpcy5mb2xkZWRJbihkcmF3biksIGF0KS5tYXAoKGkpID0+IGRyYXduW2ldIS5zZWN0aW9uISkpO1xuICB9XG5cbiAgLyoqIFJ1bnMgYGNoYW5nZWAsIGFuZCBrZWVwcyB0aGUgc2VjdGlvbiB5b3Ugd2VyZSByZWFkaW5nIGF0IHRoZSB0b3AuICovXG4gIGtlZXBQbGFjZShjaGFuZ2U6ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgICBjb25zdCB0b3AgPSB0aGlzLnJvb3QuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkudG9wO1xuICAgIGNvbnN0IHBsYWNlID0gKGVsOiBIVE1MRWxlbWVudCk6IG51bWJlciA9PiBlbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS50b3A7XG4gICAgY29uc3QgZHJhd24gPSB0aGlzLmJsb2NrcygpLmZpbHRlcigoZCkgPT4gZC5oZWFkaW5nKTtcbiAgICBjb25zdCBzaG93biA9IChkOiBEcmF3bik6IGJvb2xlYW4gPT4gIWQuZWwuY2xhc3NMaXN0LmNvbnRhaW5zKEhJRERFTik7XG4gICAgY29uc3QgYXQgPSBkcmF3bi5maW5kTGFzdEluZGV4KChkKSA9PiBzaG93bihkKSAmJiBwbGFjZShkLmhlYWRpbmchKSA8PSB0b3AgKyBTTEFDSyk7XG4gICAgY29uc3Qgd2FzID0gYXQgPCAwID8gMCA6IE1hdGgubWF4KHBsYWNlKGRyYXduW2F0XSEuaGVhZGluZyEpLCB0b3ApO1xuICAgIGNoYW5nZSgpO1xuICAgIGNvbnN0IG5vdyA9IGRyYXduLnNsaWNlKDAsIGF0ICsgMSkuZmluZExhc3Qoc2hvd24pO1xuICAgIGlmIChub3cpIHRoaXMucm9vdC5zY3JvbGxUb3AgKz0gcGxhY2Uobm93LmhlYWRpbmchKSAtIHdhcztcbiAgfVxuXG4gIC8qKiBFdmVyeXRoaW5nIGFzIGl0IHdhcyBiZWZvcmUuICovXG4gIGRyb3AoKTogdm9pZCB7XG4gICAgdGhpcy5yZWRyYXduLmRpc2Nvbm5lY3QoKTtcbiAgICBmb3IgKGNvbnN0IHsgZWwsIGhlYWRpbmcgfSBvZiB0aGlzLmJsb2NrcygpKSB7XG4gICAgICBpZiAoZWwuY2xhc3NMaXN0LmNvbnRhaW5zKEhJRERFTikpIGVsLmluZXJ0ID0gZmFsc2U7XG4gICAgICBlbC5jbGFzc0xpc3QucmVtb3ZlKEhJRERFTik7XG4gICAgICBoZWFkaW5nPy5jbGFzc0xpc3QucmVtb3ZlKEZPTERFRCk7XG4gICAgICBpZiAoaGVhZGluZykgYXJyb3dJbihoZWFkaW5nKT8ucmVtb3ZlKCk7XG4gICAgfVxuICB9XG59XG4iLCAiLy8gRm9sZHMgaW4gdGhlIGVkaXRvcidzIHN0YXRlLiBFYWNoIHRhYiBoYXMgb25lIGVkaXRvciwgYWxzbyB3aGlsZSB5b3UgcmVhZCwgc28gaXRzIGZvbGRzIGFyZSB0aGUgdGFiJ3MuXG5pbXBvcnQgeyBmb2xkRWZmZWN0LCBmb2xkZWRSYW5nZXMsIHVuZm9sZEVmZmVjdCB9IGZyb20gJ0Bjb2RlbWlycm9yL2xhbmd1YWdlJztcbmltcG9ydCB7IEVkaXRvclNlbGVjdGlvbiwgRWRpdG9yU3RhdGUsIE1hcE1vZGUsIFRyYW5zYWN0aW9uLCB0eXBlIEV4dGVuc2lvbiwgdHlwZSBTdGF0ZUVmZmVjdCwgdHlwZSBUZXh0LCB0eXBlIFRyYW5zYWN0aW9uU3BlYyB9IGZyb20gJ0Bjb2RlbWlycm9yL3N0YXRlJztcbmltcG9ydCB7IEVkaXRvclZpZXcgfSBmcm9tICdAY29kZW1pcnJvci92aWV3JztcbmltcG9ydCB7IGhhc1RpdGxlLCBoZWFkaW5ncywga2V5cywgdHlwZSBIZWFkaW5nIH0gZnJvbSAnLi9zZWN0aW9ucyc7XG5cbi8qKiBBIGhlYWRpbmcgd2l0aCBpdHMgcGxhY2VzIGluIHRoZSB0ZXh0LiBGb2xkaW5nIGl0IGhpZGVzIGZyb20gYGhlYWRgLCB0aGUgZW5kIG9mIGl0cyBsaW5lLCB0byBgdG9gLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZWN0aW9uIGV4dGVuZHMgSGVhZGluZyB7XG4gIGZyb206IG51bWJlcjtcbiAgaGVhZDogbnVtYmVyO1xuICB0bzogbnVtYmVyO1xuICBrZXk6IHN0cmluZztcbn1cblxuaW50ZXJmYWNlIFJhbmdlIHtcbiAgZnJvbTogbnVtYmVyO1xuICB0bzogbnVtYmVyO1xufVxuXG5jb25zdCBrbm93biA9IG5ldyBXZWFrTWFwPFRleHQsIFNlY3Rpb25bXT4oKTtcblxuZXhwb3J0IGZ1bmN0aW9uIHNlY3Rpb25zKGRvYzogVGV4dCk6IFNlY3Rpb25bXSB7XG4gIGxldCBsaXN0ID0ga25vd24uZ2V0KGRvYyk7XG4gIGlmICghbGlzdCkge1xuICAgIGNvbnN0IGFsbCA9IGhlYWRpbmdzKGRvYy50b0pTT04oKSk7XG4gICAgY29uc3QgbmFtZXMgPSBrZXlzKGFsbCk7XG4gICAgbGlzdCA9IGFsbC5tYXAoKGgsIGkpID0+ICh7IC4uLmgsIGtleTogbmFtZXNbaV0hLCBmcm9tOiBkb2MubGluZShoLmxpbmUgKyAxKS5mcm9tLCBoZWFkOiBkb2MubGluZShoLmxhc3QgKyAxKS50bywgdG86IGRvYy5saW5lKGguZW5kICsgMSkudG8gfSkpO1xuICAgIGtub3duLnNldChkb2MsIGxpc3QpO1xuICB9XG4gIHJldHVybiBsaXN0O1xufVxuXG5leHBvcnQgY29uc3QgY2FuRm9sZCA9IChzOiBTZWN0aW9uKTogYm9vbGVhbiA9PiBzLnRvID4gcy5oZWFkO1xuXG5mdW5jdGlvbiByYW5nZXMoc3RhdGU6IEVkaXRvclN0YXRlKTogUmFuZ2VbXSB7XG4gIGNvbnN0IGZvdW5kOiBSYW5nZVtdID0gW107XG4gIGZvbGRlZFJhbmdlcyhzdGF0ZSkuYmV0d2VlbigwLCBzdGF0ZS5kb2MubGVuZ3RoLCAoZnJvbSwgdG8pID0+IHZvaWQgZm91bmQucHVzaCh7IGZyb20sIHRvIH0pKTtcbiAgcmV0dXJuIGZvdW5kO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZm9sZGVkU2VjdGlvbnMoc3RhdGU6IEVkaXRvclN0YXRlKTogU2VjdGlvbltdIHtcbiAgY29uc3QgYXQgPSBuZXcgU2V0KHJhbmdlcyhzdGF0ZSkubWFwKChyKSA9PiByLmZyb20pKTtcbiAgcmV0dXJuIGF0LnNpemUgPyBzZWN0aW9ucyhzdGF0ZS5kb2MpLmZpbHRlcigocykgPT4gY2FuRm9sZChzKSAmJiBhdC5oYXMocy5oZWFkKSkgOiBbXTtcbn1cblxuY29uc3QgZm9sZCA9IChzOiBTZWN0aW9uKTogU3RhdGVFZmZlY3Q8UmFuZ2U+ID0+IGZvbGRFZmZlY3Qub2YoeyBmcm9tOiBzLmhlYWQsIHRvOiBzLnRvIH0pO1xuY29uc3QgdW5mb2xkID0gKHI6IFJhbmdlKTogU3RhdGVFZmZlY3Q8UmFuZ2U+ID0+IHVuZm9sZEVmZmVjdC5vZih7IGZyb206IHIuZnJvbSwgdG86IHIudG8gfSk7XG5cbi8qKiBGb2xkcyB0aGVzZSBzZWN0aW9ucy4gQSBjdXJzb3IgaW4gb25lIGdvZXMgdG8gdGhlIGVuZCBvZiBpdHMgaGVhZGluZzogbGVmdCBpbnNpZGUsIGl0IHdvdWxkIG9wZW4gdGhlIGZvbGQgYWdhaW4uICovXG5leHBvcnQgZnVuY3Rpb24gZm9sZFNwZWMoc3RhdGU6IEVkaXRvclN0YXRlLCBsaXN0OiByZWFkb25seSBTZWN0aW9uW10pOiBUcmFuc2FjdGlvblNwZWMge1xuICBjb25zdCBvdXQgPSAocG9zOiBudW1iZXIpOiBudW1iZXIgPT4gbGlzdC5yZWR1Y2UoKHAsIHMpID0+IChwb3MgPiBzLmhlYWQgJiYgcG9zIDw9IHMudG8gPyBNYXRoLm1pbihwLCBzLmhlYWQpIDogcCksIHBvcyk7XG4gIGNvbnN0IHsgc2VsZWN0aW9uIH0gPSBzdGF0ZTtcbiAgY29uc3QgbW92ZWQgPSBFZGl0b3JTZWxlY3Rpb24uY3JlYXRlKHNlbGVjdGlvbi5yYW5nZXMubWFwKChyKSA9PiAob3V0KHIuZnJvbSkgPT09IHIuZnJvbSAmJiBvdXQoci50bykgPT09IHIudG8gPyByIDogRWRpdG9yU2VsZWN0aW9uLmN1cnNvcihvdXQoci5mcm9tKSkpKSwgc2VsZWN0aW9uLm1haW5JbmRleCk7XG4gIHJldHVybiB7IGVmZmVjdHM6IGxpc3QubWFwKGZvbGQpLCAuLi4obW92ZWQuZXEoc2VsZWN0aW9uKSA/IHt9IDogeyBzZWxlY3Rpb246IG1vdmVkIH0pIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiB1bmZvbGRTcGVjKHN0YXRlOiBFZGl0b3JTdGF0ZSwgbGlzdD86IHJlYWRvbmx5IFNlY3Rpb25bXSk6IFRyYW5zYWN0aW9uU3BlYyB7XG4gIGNvbnN0IGhlYWRzID0gbGlzdCAmJiBuZXcgU2V0KGxpc3QubWFwKChzKSA9PiBzLmhlYWQpKTtcbiAgcmV0dXJuIHsgZWZmZWN0czogcmFuZ2VzKHN0YXRlKS5maWx0ZXIoKHIpID0+ICFoZWFkcyB8fCBoZWFkcy5oYXMoci5mcm9tKSkubWFwKHVuZm9sZCkgfTtcbn1cblxuLyoqIFdoYXQgRm9sZCBhbGwgaGVhZGluZ3MgZm9sZHM6IGV2ZXJ5IHNlY3Rpb24gYnV0IHRoZSBvbmUgb2YgYSBzaW5nbGUgdGl0bGUgYXQgdGhlIHRvcC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBhbGxTZWN0aW9ucyhzdGF0ZTogRWRpdG9yU3RhdGUpOiBTZWN0aW9uW10ge1xuICBjb25zdCBsaXN0ID0gc2VjdGlvbnMoc3RhdGUuZG9jKTtcbiAgcmV0dXJuIGxpc3Quc2xpY2UoaGFzVGl0bGUobGlzdC5tYXAoKHMpID0+IHMubGV2ZWwpKSA/IDEgOiAwKS5maWx0ZXIoY2FuRm9sZCk7XG59XG5cbmNvbnN0IGhpZGluZyA9IChzdGF0ZTogRWRpdG9yU3RhdGUsIGZyb206IG51bWJlciwgdG86IG51bWJlcik6IFJhbmdlW10gPT4gcmFuZ2VzKHN0YXRlKS5maWx0ZXIoKHIpID0+IHRvID4gci5mcm9tICYmIGZyb20gPD0gci50byk7XG5cbi8qKiBPcGVucyBldmVyeSBmb2xkIG92ZXIgYSBsaW5lIG9mIHRoZSBub3RlLCBmcm9tIDAuIE51bGwgd2hlbiBpdCBpcyBpbiBub25lLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJldmVhbFNwZWMoc3RhdGU6IEVkaXRvclN0YXRlLCBsaW5lOiBudW1iZXIpOiBUcmFuc2FjdGlvblNwZWMgfCBudWxsIHtcbiAgaWYgKGxpbmUgPCAwIHx8IGxpbmUgPj0gc3RhdGUuZG9jLmxpbmVzKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgeyBmcm9tIH0gPSBzdGF0ZS5kb2MubGluZShsaW5lICsgMSk7XG4gIGNvbnN0IG92ZXIgPSBoaWRpbmcoc3RhdGUsIGZyb20sIGZyb20pO1xuICByZXR1cm4gb3Zlci5sZW5ndGggPyB7IGVmZmVjdHM6IG92ZXIubWFwKHVuZm9sZCkgfSA6IG51bGw7XG59XG5cbi8qKiBUaGUgc2VjdGlvbnMgdGhhdCBhcmUgZm9sZGVkIG9uY2UgYHRyYCBoYXMgY2hhbmdlZCB0aGUgdGV4dC4gKi9cbmZ1bmN0aW9uIGFmdGVyKHRyOiBUcmFuc2FjdGlvbik6IFNlY3Rpb25bXSB7XG4gIGNvbnN0IG5vdyA9IHNlY3Rpb25zKHRyLm5ld0RvYyk7XG4gIGNvbnN0IGJlZm9yZSA9IGZvbGRlZFNlY3Rpb25zKHRyLnN0YXJ0U3RhdGUpO1xuICAvLyBXcml0dGVuIGZyb20gb3V0c2lkZSwgc3VjaCBhcyBieSBhbiBhZ2VudDogdGhlIHRleHQgbWF5IGJlIHB1dCBiYWNrIGluIG9uZSBwaWVjZSwgc28gdGhlIGhlYWRpbmdzIGdvIGJ5IG5hbWUuXG4gIGlmICh0ci5hbm5vdGF0aW9uKFRyYW5zYWN0aW9uLnVzZXJFdmVudCkgPT09IHVuZGVmaW5lZCkgcmV0dXJuIG5hbWVkKG5vdywgYmVmb3JlLm1hcCgocykgPT4gcy5rZXkpKTtcbiAgLy8gV2hhdCB5b3UgdHlwZSBzdGF5cyBpbiBzaWdodDogYSBjaGFuZ2UgaW4gd2hhdCBhIGhlYWRpbmcgaGlkZXMgb3BlbnMgaXQsIGFsc28gb25lIHRoYXQgaGFzIGp1c3QgYmVjb21lIHBhcnQgb2YgaXQuXG4gIGNvbnN0IHRvdWNoZWQgPSAoZnJvbTogbnVtYmVyLCB0bzogbnVtYmVyLCBzOiBTZWN0aW9uKTogYm9vbGVhbiA9PiB0byA+IHMuaGVhZCAmJiBmcm9tIDw9IHMudG87XG4gIHJldHVybiBiZWZvcmUuZmxhdE1hcCgocykgPT4ge1xuICAgIGNvbnN0IGF0ID0gdHIuY2hhbmdlcy5tYXBQb3Mocy5mcm9tLCAxLCBNYXBNb2RlLlRyYWNrQWZ0ZXIpO1xuICAgIGNvbnN0IGlzID0gYXQgPT09IG51bGwgPyB1bmRlZmluZWQgOiBub3cuZmluZCgobikgPT4gbi5mcm9tIDw9IGF0ICYmIGF0IDw9IG4uaGVhZCk7XG4gICAgaWYgKCFpcykgcmV0dXJuIFtdO1xuICAgIGxldCBpbnNpZGUgPSBmYWxzZTtcbiAgICB0ci5jaGFuZ2VzLml0ZXJDaGFuZ2VkUmFuZ2VzKChmcm9tLCB0bywgbmV3RnJvbSwgbmV3VG8pID0+IChpbnNpZGUgfHw9IHRvdWNoZWQoZnJvbSwgdG8sIHMpIHx8IHRvdWNoZWQobmV3RnJvbSwgbmV3VG8sIGlzKSkpO1xuICAgIHJldHVybiBpbnNpZGUgPyBbXSA6IFtpc107XG4gIH0pO1xufVxuXG4vKipcbiAqIEVuZCwgb3IgYSBjbGljayBhZnRlciB0aGUgXCJcdTIwMjZcIiwgcHV0cyB0aGUgY3Vyc29yIGJlaGluZCB0aGUgaGlkZGVuIHRleHQsIHdoZXJlIHR5cGluZyB3b3VsZCBhZGQgdG8gd2hhdCB5b3UgY2Fubm90IHNlZS5cbiAqIEl0IGdvZXMgdG8gdGhlIGVuZCBvZiB0aGUgaGVhZGluZyBpbnN0ZWFkLlxuICovXG5leHBvcnQgY29uc3Qgc3RheUluSGVhZGluZzogRXh0ZW5zaW9uID0gRWRpdG9yU3RhdGUudHJhbnNhY3Rpb25GaWx0ZXIub2YoKHRyKSA9PiB7XG4gIGNvbnN0IGF0ID0gdHIuc2VsZWN0aW9uPy5tYWluO1xuICBpZiAoIWF0Py5lbXB0eSB8fCB0ci5kb2NDaGFuZ2VkIHx8ICF0ci5pc1VzZXJFdmVudCgnc2VsZWN0JykgfHwgdHIuc2VsZWN0aW9uIS5yYW5nZXMubGVuZ3RoID4gMSkgcmV0dXJuIHRyO1xuICBjb25zdCBvdmVyID0gcmFuZ2VzKHRyLnN0YXJ0U3RhdGUpLmZpbHRlcigocikgPT4gci50byA9PT0gYXQuaGVhZCk7XG4gIHJldHVybiBvdmVyLmxlbmd0aCA/IFt0ciwgeyBzZWxlY3Rpb246IHsgYW5jaG9yOiBNYXRoLm1pbiguLi5vdmVyLm1hcCgocikgPT4gci5mcm9tKSkgfSB9XSA6IHRyO1xufSk7XG5cbi8qKiBUaGUgc3RlcCByaWdodCBmcm9tIHRoZSBlbmQgb2YgYSBmb2xkZWQgaGVhZGluZzogdG8gdGhlIGxpbmUgYWZ0ZXIgd2hhdCBpdCBoaWRlcy4gTnVsbCB3aGVuIGl0IGlzIG5vdCB0aGVyZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXN0U3BlYyhzdGF0ZTogRWRpdG9yU3RhdGUpOiBUcmFuc2FjdGlvblNwZWMgfCBudWxsIHtcbiAgY29uc3QgeyBtYWluLCByYW5nZXM6IGFsbCB9ID0gc3RhdGUuc2VsZWN0aW9uO1xuICBjb25zdCBvdmVyID0gbWFpbi5lbXB0eSAmJiBhbGwubGVuZ3RoID09PSAxID8gcmFuZ2VzKHN0YXRlKS5maWx0ZXIoKHIpID0+IHIuZnJvbSA9PT0gbWFpbi5oZWFkKSA6IFtdO1xuICBpZiAoIW92ZXIubGVuZ3RoKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgbmV4dCA9IE1hdGgubWF4KC4uLm92ZXIubWFwKChyKSA9PiByLnRvKSkgKyAxO1xuICByZXR1cm4gbmV4dCA+IHN0YXRlLmRvYy5sZW5ndGggPyB7fSA6IHsgc2VsZWN0aW9uOiB7IGFuY2hvcjogbmV4dCB9LCBzY3JvbGxJbnRvVmlldzogdHJ1ZSwgdXNlckV2ZW50OiAnc2VsZWN0JyB9O1xufVxuXG5jb25zdCBuYW1lZCA9IChsaXN0OiByZWFkb25seSBTZWN0aW9uW10sIHdhbnRlZDogcmVhZG9ubHkgc3RyaW5nW10pOiBTZWN0aW9uW10gPT4ge1xuICBjb25zdCBuYW1lcyA9IG5ldyBTZXQod2FudGVkKTtcbiAgcmV0dXJuIGxpc3QuZmlsdGVyKChzKSA9PiBuYW1lcy5oYXMocy5rZXkpKTtcbn07XG5cbi8qKlxuICogS2VlcHMgdGhlIGZvbGRzIHJpZ2h0IGFzIHRoZSB0ZXh0IGNoYW5nZXMsIGFuZCBvcGVucyBvbmUgdGhhdCBhIGp1bXAgbGFuZHMgaW4uXG4gKiBgb3BlbmVkYCBnaXZlcyB0aGUgZm9sZHMgdG8gcHV0IGJhY2sgd2hlbiB0aGUgdGFiIGhhcyBqdXN0IGJlZW4gZ2l2ZW4gYW5vdGhlciBub3RlLCBlbHNlIG51bGwuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBrZWVwRm9sZHMob3BlbmVkOiAoc3RhdGU6IEVkaXRvclN0YXRlKSA9PiByZWFkb25seSBzdHJpbmdbXSB8IG51bGwpOiBFeHRlbnNpb24ge1xuICByZXR1cm4gRWRpdG9yU3RhdGUudHJhbnNhY3Rpb25FeHRlbmRlci5vZigodHIpID0+IHtcbiAgICBpZiAodHIuZG9jQ2hhbmdlZCkge1xuICAgICAgY29uc3QgYmFjayA9IG9wZW5lZCh0ci5zdGFydFN0YXRlKTtcbiAgICAgIGNvbnN0IG1hcHBlZCA9IGZvbGRlZFJhbmdlcyh0ci5zdGFydFN0YXRlKS5tYXAodHIuY2hhbmdlcyk7XG4gICAgICBpZiAoIW1hcHBlZC5zaXplICYmICFmb2xkZWRSYW5nZXModHIuc3RhcnRTdGF0ZSkuc2l6ZSAmJiAhYmFjaz8ubGVuZ3RoKSByZXR1cm4gbnVsbDtcbiAgICAgIGNvbnN0IHdhbnQgPSAoYmFjayA/IG5hbWVkKHNlY3Rpb25zKHRyLm5ld0RvYyksIGJhY2spIDogYWZ0ZXIodHIpKS5maWx0ZXIoY2FuRm9sZCk7XG4gICAgICBjb25zdCBzdGF5ID0gbmV3IFNldDxTZWN0aW9uPigpO1xuICAgICAgY29uc3QgZWZmZWN0czogU3RhdGVFZmZlY3Q8UmFuZ2U+W10gPSBbXTtcbiAgICAgIG1hcHBlZC5iZXR3ZWVuKDAsIHRyLm5ld0RvYy5sZW5ndGgsIChmcm9tLCB0bykgPT4ge1xuICAgICAgICBjb25zdCBzYW1lID0gd2FudC5maW5kKChzKSA9PiBzLmhlYWQgPT09IGZyb20gJiYgcy50byA9PT0gdG8pO1xuICAgICAgICBpZiAoc2FtZSkgc3RheS5hZGQoc2FtZSk7XG4gICAgICAgIGVsc2UgZWZmZWN0cy5wdXNoKHVuZm9sZCh7IGZyb20sIHRvIH0pKTtcbiAgICAgIH0pO1xuICAgICAgcmV0dXJuIHsgZWZmZWN0czogWy4uLmVmZmVjdHMsIC4uLndhbnQuZmlsdGVyKChzKSA9PiAhc3RheS5oYXMocykpLm1hcChmb2xkKV0gfTtcbiAgICB9XG4gICAgaWYgKCF0ci5zZWxlY3Rpb24pIHJldHVybiBudWxsO1xuICAgIC8vIFRoZSBjdXJzb3IgcHV0IHNvbWV3aGVyZSBieSBhIGxpbmssIGEgc2VhcmNoIG9yIGEgY29tbWFuZCwgbm90IG1vdmVkIHRoZXJlIGJ5IGhhbmQuXG4gICAgaWYgKHRyLmFubm90YXRpb24oVHJhbnNhY3Rpb24udXNlckV2ZW50KSAhPT0gdW5kZWZpbmVkICYmICF0ci5pc1VzZXJFdmVudCgnc2VsZWN0LnNlYXJjaCcpKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCB7IGZyb20sIHRvLCBoZWFkIH0gPSB0ci5zZWxlY3Rpb24ubWFpbjtcbiAgICBjb25zdCBvdmVyID0gaGlkaW5nKHRyLnN0YXJ0U3RhdGUsIGZyb20sIHRvKTtcbiAgICByZXR1cm4gb3Zlci5sZW5ndGggPyB7IGVmZmVjdHM6IFsuLi5vdmVyLm1hcCh1bmZvbGQpLCBFZGl0b3JWaWV3LnNjcm9sbEludG9WaWV3KGhlYWQsIHsgeTogJ2NlbnRlcicgfSldIH0gOiBudWxsO1xuICB9KTtcbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUNBLElBQUFBLG1CQUFxQzs7O0FDQXJDLElBQUFDLG1CQUF1RDtBQUN2RCxJQUFBQyxnQkFBbUU7QUFDbkUsSUFBQUMsZUFBNEc7QUFDNUcsSUFBQUMsbUJBQWlFOzs7QUNIakUsc0JBQW9DO0FBQ3BDLHNCQUFtQjtBQUVuQixJQUFNLFFBQVE7QUFFZCxTQUFTLEtBQUssSUFBaUIsUUFBdUI7QUFDcEQsUUFBTSxRQUFRLFNBQVMsV0FBVztBQUNsQywrQkFBUSxJQUFJLFNBQVMsa0JBQWtCLGNBQWM7QUFDckQsa0NBQVcsSUFBSSxLQUFLO0FBQ3BCLEtBQUcsYUFBYSxjQUFjLEtBQUs7QUFDbkMsS0FBRyxhQUFhLGlCQUFpQixPQUFPLENBQUMsTUFBTSxDQUFDO0FBQ2xEO0FBRU8sU0FBUyxTQUFTLFFBQXFCLFFBQWlCLFNBQWtDO0FBQy9GLFFBQU0sRUFBRSxHQUFHLElBQUksbUJBQUcsT0FBTyxRQUFRLEVBQUUsU0FBUyxRQUFRLE1BQU0sZ0JBQWdCLE9BQU8sUUFBUSxRQUFRLENBQUM7QUFDbEcsS0FBRyxVQUFVLElBQUksS0FBSztBQUV0QixLQUFHLGlCQUFpQixhQUFhLENBQUMsTUFBTSxFQUFFLGVBQWUsQ0FBQztBQUMxRCxPQUFLLElBQUksTUFBTTtBQUNmLFNBQU87QUFDVDtBQUdPLFNBQVMsVUFBVSxJQUFpQixRQUF1QjtBQUNoRSxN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QUFVLG9CQUFvQiw2QkFBWSxLQUFLLEtBQUssSUFBSSxVQUFVLGtCQUFrQixHQUFHO0FBQzdHLGdCQUFNLE9BQU8sZ0JBQWdCLGdDQUFlLFFBQVEsSUFBSSxJQUFJO0FBQzVELGNBQUksQ0FBQyxNQUFNLElBQUksRUFBRyxRQUFPO0FBQ3pCLGNBQUksQ0FBQyxTQUFVLE1BQUssSUFBSUEsS0FBSTtBQUM1QixpQkFBTztBQUFBLFFBQ1Q7QUFBQSxNQUNGLENBQUM7QUFBQSxJQUNIO0FBQ0EsU0FBSztBQUFBLE1BQ0gsS0FBSyxJQUFJLFVBQVUsR0FBRyxhQUFhLENBQUMsTUFBTSxPQUFPLFFBQVEsU0FBUztBQUNoRSxjQUFNLE9BQU8sTUFBTTtBQUNuQixjQUFNLE9BQU8sV0FBVyxrQkFBa0IsZ0JBQWdCLGdDQUFlLFFBQVEsSUFBSSxJQUFJO0FBQ3pGLFlBQUksQ0FBQyxNQUFNLElBQUksRUFBRztBQUNsQixtQkFBVyxFQUFFLE1BQU0sTUFBTSxNQUFBQSxNQUFLLEtBQUssSUFBSyxNQUFLLFFBQVEsQ0FBQyxTQUFTLEtBQUssU0FBUyxJQUFJLEVBQUUsUUFBUSxJQUFJLEVBQUUsV0FBVyxNQUFNLEVBQUUsUUFBUSxNQUFNLEtBQUssSUFBSUEsS0FBSSxDQUFDLENBQUM7QUFBQSxNQUNuSixDQUFDO0FBQUEsSUFDSDtBQUFBLEVBQ0Y7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9sYW5ndWFnZSIsICJpbXBvcnRfc3RhdGUiLCAiaW1wb3J0X3ZpZXciLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9sYW5ndWFnZSIsICJpbXBvcnRfdmlldyIsICJ0ZXh0IiwgInNlY3Rpb25zIiwgImZyb20iLCAidG8iLCAia2V5cyIsICJub3RlcyIsICJrZXB0IiwgImZvbGQiLCAiZm9sZCJdCn0K
