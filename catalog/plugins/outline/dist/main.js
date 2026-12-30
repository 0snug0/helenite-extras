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
  default: () => OutlinePlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian2 = require("obsidian");

// src/headings.ts
function plain(s) {
  const code = [];
  return s.replace(/`([^`]+)`/g, (_, c) => `\0${code.push(c) - 1}\0`).replace(/%%.*?%%|<!--.*?-->|<\/?[A-Za-z][^>]*>/g, "").replace(/!?\[\[([^\]|]*)\|([^\]]*)\]\]/g, "$2").replace(/!?\[\[([^\]]*)\]\]/g, "$1").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/(\*\*|__|~~|==)(.+?)\1/g, "$2").replace(/(?<![\w\\])([*_])(?!\s)(.+?)(?<!\s)\1(?!\w)/g, "$2").replace(/\s+\^[\w-]+$/, "").replace(/\u0000(\d+)\u0000/g, (_, i) => code[Number(i)]).trim();
}
var bare = (s) => s.replace(/(^|\s+)#+\s*$/, "").trim();
function entries(headings) {
  return headings.map((h, i) => {
    const raw = bare(h.heading);
    return { id: String(i), text: plain(raw) || raw || "Untitled heading", raw, level: h.level, line: h.position.start.line };
  });
}
function match(list, drawn) {
  let from = 0;
  return drawn.map((d) => {
    const raw = bare(d.raw);
    const i = list.findIndex((e, at) => at >= from && e.level === d.level && e.raw === raw);
    if (i >= 0) from = i + 1;
    return i;
  });
}
function current(starts, top) {
  let found = -1;
  for (const s of starts) if (s.at <= top) found = s.index;
  return found >= 0 ? found : starts[0]?.index ?? -1;
}

// src/place.ts
var SLACK = 8;
var HANDS = ["wheel", "touchstart", "pointerdown", "keydown"];
function atTop(view, list) {
  return view.getMode() === "preview" ? reading(view, list) : editing(view, list);
}
function reading(view, list) {
  const root = view.previewMode.containerEl;
  if (!root.clientHeight) return null;
  const drawn = Array.from(root.querySelectorAll(":scope > .markdown-preview-sizer > * > :is(h1, h2, h3, h4, h5, h6)"));
  const which = match(list, drawn.map((h) => ({ level: Number(h.tagName[1]), raw: h.dataset.heading ?? h.textContent ?? "" })));
  const starts = drawn.map((h, i) => ({ at: h.getBoundingClientRect().top, index: which[i] })).filter((s) => s.index >= 0);
  return current(starts, root.getBoundingClientRect().top + SLACK);
}
function editing(view, list) {
  const cm = view.editor.cm;
  if (!cm?.scrollDOM.clientHeight) return null;
  const height = cm.scrollDOM.getBoundingClientRect().top - cm.documentTop + SLACK;
  const line = cm.state.doc.lineAt(cm.lineBlockAtHeight(height).from).number - 1;
  return current(list.map((e, index) => ({ at: e.line, index })), line);
}
function watch(view, moved, taken) {
  const el = view.contentEl;
  const win = el.ownerDocument.defaultView;
  let frame = 0;
  const later = () => {
    frame ||= win.requestAnimationFrame(() => {
      frame = 0;
      moved();
    });
  };
  const resized = new win.ResizeObserver(later);
  const observe = () => {
    resized.disconnect();
    for (const node of el.querySelectorAll(".markdown-preview-sizer, .cm-content, .cm-scroller, .markdown-preview-view")) resized.observe(node);
  };
  const redrawn = new win.MutationObserver((all) => {
    if (all.some((m) => Array.from(m.addedNodes).some((n) => n.classList?.contains("markdown-preview-sizer")))) observe();
    later();
  });
  redrawn.observe(el, { childList: true, subtree: true });
  observe();
  el.addEventListener("scroll", later, { capture: true, passive: true });
  for (const type of HANDS) el.addEventListener(type, taken, { capture: true, passive: true });
  return () => {
    win.cancelAnimationFrame(frame);
    resized.disconnect();
    redrawn.disconnect();
    el.removeEventListener("scroll", later, { capture: true });
    for (const type of HANDS) el.removeEventListener(type, taken, { capture: true });
  };
}

// src/view.ts
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");
var VIEW_TYPE = "outline";
var OutlineView = class extends import_obsidian.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
  }
  host;
  toc = null;
  drawn = null;
  folded = false;
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "Outline";
  }
  getIcon() {
    return "list-tree";
  }
  async onOpen() {
    this.contentEl.addClass("outline-view");
    this.drawn = null;
    this.draw();
    this.host.refresh();
  }
  /** Draws the list again when it changed, keeping the pane's own scroll. */
  draw() {
    const list = this.host.list();
    const key = JSON.stringify(list && list.map((e) => [e.level, e.text]));
    if (key === this.drawn) return this.mark();
    this.drawn = key;
    const el = this.contentEl;
    if (!list?.length) {
      this.toc = null;
      el.empty();
      import_helenite.ui.emptyState(el, list ? "No headings in this note." : "Open a note to see its headings.");
      return;
    }
    const items = list.map((e) => ({ id: e.id, text: e.text, level: e.level }));
    const scroller = () => el.querySelector(".hel-toc-list");
    const scroll = scroller()?.scrollTop ?? 0;
    const focused = el.ownerDocument.activeElement?.closest(".hel-toc-item")?.dataset.id;
    if (this.toc) this.toc.setItems(items);
    else {
      el.empty();
      this.toc = import_helenite.ui.toc(el, {
        items,
        title: "Outline",
        collapsed: this.folded,
        onCollapse: (folded) => {
          this.folded = folded;
          this.toc?.setCollapsed(folded);
        },
        onSelect: (id) => this.host.go(id)
      });
    }
    el.querySelectorAll(".hel-toc-item").forEach((row, i) => (0, import_obsidian.setTooltip)(row, list[i].text));
    this.mark();
    const now = scroller();
    if (now) now.scrollTop = scroll;
    if (focused !== void 0) el.querySelector(`.hel-toc-item[data-id="${focused}"]`)?.focus({ preventScroll: true });
  }
  /** Moves the mark. Nothing is done when it has not moved, so a list scrolled by hand stays put. */
  mark() {
    const at = this.host.active();
    const id = at < 0 ? null : String(at);
    const marked = this.contentEl.querySelector(".hel-toc-item.is-active")?.dataset.id ?? null;
    if (id !== marked) this.toc?.setActive(id);
  }
};

// src/main.ts
var OutlinePlugin = class extends import_obsidian2.Plugin {
  file = null;
  /** The tab the note was last seen in. */
  note = null;
  stop = null;
  headings = [];
  at = -1;
  /** A clicked heading stays marked until the reader moves the note: a click puts it mid-pane, not at the top. */
  pinned = false;
  async onload() {
    this.registerView(VIEW_TYPE, (leaf) => new OutlineView(leaf, this));
    this.addCommand({ id: "open", name: "Show", icon: "list-tree", callback: () => void this.openView() });
    const { workspace, metadataCache, vault } = this.app;
    const later = (0, import_obsidian2.debounce)(() => this.refresh(), 100, false);
    this.register(() => later.cancel());
    this.register(() => this.unwatch());
    this.registerEvent(workspace.on("file-open", () => this.follow()));
    this.registerEvent(workspace.on("active-leaf-change", () => this.follow()));
    this.registerEvent(
      workspace.on("layout-change", () => {
        this.pinned = false;
        this.follow();
        later();
      })
    );
    this.registerEvent(metadataCache.on("changed", later));
    this.registerEvent(metadataCache.on("resolved", later));
    this.registerEvent(vault.on("rename", later));
    this.registerEvent(
      vault.on("delete", (f) => {
        if (f !== this.file) return;
        this.file = null;
        this.unwatch();
        later();
      })
    );
    workspace.onLayoutReady(() => this.follow());
  }
  /** Takes up the note in front. A tab without one leaves the last one in place. */
  follow() {
    const view = this.app.workspace.getActiveViewOfType(import_obsidian2.MarkdownView) ?? this.app.workspace.getMostRecentLeaf()?.view;
    if (!(view instanceof import_obsidian2.MarkdownView) || !view.file) return;
    if (view === this.note && view.file === this.file) return;
    this.unwatch();
    this.note = view;
    this.file = view.file;
    this.pinned = false;
    this.at = -1;
    this.stop = watch(
      view,
      () => this.moved(),
      () => this.pinned = false
    );
    this.refresh();
  }
  unwatch() {
    this.stop?.();
    this.stop = null;
    this.note = null;
  }
  /** The followed tab, while it still shows the followed note. */
  shown() {
    const { note } = this;
    return note && note.file === this.file && note.contentEl.isConnected ? note : null;
  }
  views() {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE).flatMap((l) => l.view instanceof OutlineView ? [l.view] : []);
  }
  list() {
    return this.file && this.headings;
  }
  active() {
    return this.at;
  }
  read() {
    this.headings = this.file ? entries(this.app.metadataCache.getFileCache(this.file)?.headings ?? []) : [];
    if (this.at >= this.headings.length) this.at = -1;
  }
  top() {
    const view = this.shown();
    if (!view || this.pinned) return;
    const at = atTop(view, this.headings);
    if (at !== null) this.at = at;
  }
  moved() {
    const views = this.views();
    if (!views.length) return;
    this.top();
    for (const view of views) view.mark();
  }
  refresh() {
    const views = this.views();
    if (!views.length) return;
    this.read();
    this.top();
    for (const view of views) view.draw();
  }
  go(id) {
    const at = Number(id);
    const entry = this.headings[at];
    const file = this.file;
    if (!entry || !file) return;
    const view = this.shown();
    this.at = at;
    this.pinned = true;
    for (const pane of this.views()) pane.mark();
    if (view) {
      this.app.workspace.revealLeaf(view.leaf);
      view.setEphemeralState({ line: entry.line });
    } else void this.app.workspace.getLeaf(false).openFile(file, { eState: { line: entry.line } });
  }
  async openView() {
    await this.app.workspace.ensureSideLeaf(VIEW_TYPE, "right", { active: true, reveal: true });
    this.follow();
    this.refresh();
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2hlYWRpbmdzLnRzIiwgIi4uL3NyYy9wbGFjZS50cyIsICIuLi9zcmMvdmlldy50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gT3V0bGluZTogdGhlIGhlYWRpbmdzIG9mIHRoZSBub3RlIHlvdSBhcmUgaW4sIGluIGEgc2lkZSBwYW5lLlxuaW1wb3J0IHsgTWFya2Rvd25WaWV3LCBQbHVnaW4sIFRGaWxlLCBkZWJvdW5jZSwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgZW50cmllcywgdHlwZSBFbnRyeSB9IGZyb20gJy4vaGVhZGluZ3MnO1xuaW1wb3J0IHsgYXRUb3AsIHdhdGNoIH0gZnJvbSAnLi9wbGFjZSc7XG5pbXBvcnQgeyBPdXRsaW5lVmlldywgVklFV19UWVBFLCB0eXBlIE91dGxpbmVIb3N0IH0gZnJvbSAnLi92aWV3JztcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgT3V0bGluZVBsdWdpbiBleHRlbmRzIFBsdWdpbiBpbXBsZW1lbnRzIE91dGxpbmVIb3N0IHtcbiAgcHJpdmF0ZSBmaWxlOiBURmlsZSB8IG51bGwgPSBudWxsO1xuICAvKiogVGhlIHRhYiB0aGUgbm90ZSB3YXMgbGFzdCBzZWVuIGluLiAqL1xuICBwcml2YXRlIG5vdGU6IE1hcmtkb3duVmlldyB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHN0b3A6ICgoKSA9PiB2b2lkKSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGhlYWRpbmdzOiBFbnRyeVtdID0gW107XG4gIHByaXZhdGUgYXQgPSAtMTtcbiAgLyoqIEEgY2xpY2tlZCBoZWFkaW5nIHN0YXlzIG1hcmtlZCB1bnRpbCB0aGUgcmVhZGVyIG1vdmVzIHRoZSBub3RlOiBhIGNsaWNrIHB1dHMgaXQgbWlkLXBhbmUsIG5vdCBhdCB0aGUgdG9wLiAqL1xuICBwcml2YXRlIHBpbm5lZCA9IGZhbHNlO1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnJlZ2lzdGVyVmlldyhWSUVXX1RZUEUsIChsZWFmOiBXb3Jrc3BhY2VMZWFmKSA9PiBuZXcgT3V0bGluZVZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnb3BlbicsIG5hbWU6ICdTaG93JywgaWNvbjogJ2xpc3QtdHJlZScsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMub3BlblZpZXcoKSB9KTtcbiAgICBjb25zdCB7IHdvcmtzcGFjZSwgbWV0YWRhdGFDYWNoZSwgdmF1bHQgfSA9IHRoaXMuYXBwO1xuICAgIGNvbnN0IGxhdGVyID0gZGVib3VuY2UoKCkgPT4gdGhpcy5yZWZyZXNoKCksIDEwMCwgZmFsc2UpO1xuICAgIHRoaXMucmVnaXN0ZXIoKCkgPT4gbGF0ZXIuY2FuY2VsKCkpO1xuICAgIHRoaXMucmVnaXN0ZXIoKCkgPT4gdGhpcy51bndhdGNoKCkpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh3b3Jrc3BhY2Uub24oJ2ZpbGUtb3BlbicsICgpID0+IHRoaXMuZm9sbG93KCkpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQod29ya3NwYWNlLm9uKCdhY3RpdmUtbGVhZi1jaGFuZ2UnLCAoKSA9PiB0aGlzLmZvbGxvdygpKSk7XG4gICAgLy8gQSBzd2l0Y2ggYmV0d2VlbiByZWFkaW5nIGFuZCBlZGl0aW5nIGlzIGEgbGF5b3V0IGNoYW5nZS5cbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQoXG4gICAgICB3b3Jrc3BhY2Uub24oJ2xheW91dC1jaGFuZ2UnLCAoKSA9PiB7XG4gICAgICAgIHRoaXMucGlubmVkID0gZmFsc2U7XG4gICAgICAgIHRoaXMuZm9sbG93KCk7XG4gICAgICAgIGxhdGVyKCk7XG4gICAgICB9KSxcbiAgICApO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudChtZXRhZGF0YUNhY2hlLm9uKCdjaGFuZ2VkJywgbGF0ZXIpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQobWV0YWRhdGFDYWNoZS5vbigncmVzb2x2ZWQnLCBsYXRlcikpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh2YXVsdC5vbigncmVuYW1lJywgbGF0ZXIpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQoXG4gICAgICB2YXVsdC5vbignZGVsZXRlJywgKGYpID0+IHtcbiAgICAgICAgaWYgKGYgIT09IHRoaXMuZmlsZSkgcmV0dXJuO1xuICAgICAgICB0aGlzLmZpbGUgPSBudWxsO1xuICAgICAgICB0aGlzLnVud2F0Y2goKTtcbiAgICAgICAgbGF0ZXIoKTtcbiAgICAgIH0pLFxuICAgICk7XG4gICAgd29ya3NwYWNlLm9uTGF5b3V0UmVhZHkoKCkgPT4gdGhpcy5mb2xsb3coKSk7XG4gIH1cblxuICAvKiogVGFrZXMgdXAgdGhlIG5vdGUgaW4gZnJvbnQuIEEgdGFiIHdpdGhvdXQgb25lIGxlYXZlcyB0aGUgbGFzdCBvbmUgaW4gcGxhY2UuICovXG4gIHByaXZhdGUgZm9sbG93KCk6IHZvaWQge1xuICAgIGNvbnN0IHZpZXcgPSB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0QWN0aXZlVmlld09mVHlwZShNYXJrZG93blZpZXcpID8/IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRNb3N0UmVjZW50TGVhZigpPy52aWV3O1xuICAgIGlmICghKHZpZXcgaW5zdGFuY2VvZiBNYXJrZG93blZpZXcpIHx8ICF2aWV3LmZpbGUpIHJldHVybjtcbiAgICBpZiAodmlldyA9PT0gdGhpcy5ub3RlICYmIHZpZXcuZmlsZSA9PT0gdGhpcy5maWxlKSByZXR1cm47XG4gICAgdGhpcy51bndhdGNoKCk7XG4gICAgdGhpcy5ub3RlID0gdmlldztcbiAgICB0aGlzLmZpbGUgPSB2aWV3LmZpbGU7XG4gICAgdGhpcy5waW5uZWQgPSBmYWxzZTtcbiAgICB0aGlzLmF0ID0gLTE7XG4gICAgdGhpcy5zdG9wID0gd2F0Y2goXG4gICAgICB2aWV3LFxuICAgICAgKCkgPT4gdGhpcy5tb3ZlZCgpLFxuICAgICAgKCkgPT4gKHRoaXMucGlubmVkID0gZmFsc2UpLFxuICAgICk7XG4gICAgdGhpcy5yZWZyZXNoKCk7XG4gIH1cblxuICBwcml2YXRlIHVud2F0Y2goKTogdm9pZCB7XG4gICAgdGhpcy5zdG9wPy4oKTtcbiAgICB0aGlzLnN0b3AgPSBudWxsO1xuICAgIHRoaXMubm90ZSA9IG51bGw7XG4gIH1cblxuICAvKiogVGhlIGZvbGxvd2VkIHRhYiwgd2hpbGUgaXQgc3RpbGwgc2hvd3MgdGhlIGZvbGxvd2VkIG5vdGUuICovXG4gIHByaXZhdGUgc2hvd24oKTogTWFya2Rvd25WaWV3IHwgbnVsbCB7XG4gICAgY29uc3QgeyBub3RlIH0gPSB0aGlzO1xuICAgIHJldHVybiBub3RlICYmIG5vdGUuZmlsZSA9PT0gdGhpcy5maWxlICYmIG5vdGUuY29udGVudEVsLmlzQ29ubmVjdGVkID8gbm90ZSA6IG51bGw7XG4gIH1cblxuICBwcml2YXRlIHZpZXdzKCk6IE91dGxpbmVWaWV3W10ge1xuICAgIHJldHVybiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfVFlQRSkuZmxhdE1hcCgobCkgPT4gKGwudmlldyBpbnN0YW5jZW9mIE91dGxpbmVWaWV3ID8gW2wudmlld10gOiBbXSkpO1xuICB9XG5cbiAgbGlzdCgpOiByZWFkb25seSBFbnRyeVtdIHwgbnVsbCB7XG4gICAgcmV0dXJuIHRoaXMuZmlsZSAmJiB0aGlzLmhlYWRpbmdzO1xuICB9XG5cbiAgYWN0aXZlKCk6IG51bWJlciB7XG4gICAgcmV0dXJuIHRoaXMuYXQ7XG4gIH1cblxuICBwcml2YXRlIHJlYWQoKTogdm9pZCB7XG4gICAgdGhpcy5oZWFkaW5ncyA9IHRoaXMuZmlsZSA/IGVudHJpZXModGhpcy5hcHAubWV0YWRhdGFDYWNoZS5nZXRGaWxlQ2FjaGUodGhpcy5maWxlKT8uaGVhZGluZ3MgPz8gW10pIDogW107XG4gICAgaWYgKHRoaXMuYXQgPj0gdGhpcy5oZWFkaW5ncy5sZW5ndGgpIHRoaXMuYXQgPSAtMTtcbiAgfVxuXG4gIHByaXZhdGUgdG9wKCk6IHZvaWQge1xuICAgIGNvbnN0IHZpZXcgPSB0aGlzLnNob3duKCk7XG4gICAgaWYgKCF2aWV3IHx8IHRoaXMucGlubmVkKSByZXR1cm47XG4gICAgY29uc3QgYXQgPSBhdFRvcCh2aWV3LCB0aGlzLmhlYWRpbmdzKTtcbiAgICBpZiAoYXQgIT09IG51bGwpIHRoaXMuYXQgPSBhdDtcbiAgfVxuXG4gIHByaXZhdGUgbW92ZWQoKTogdm9pZCB7XG4gICAgY29uc3Qgdmlld3MgPSB0aGlzLnZpZXdzKCk7XG4gICAgaWYgKCF2aWV3cy5sZW5ndGgpIHJldHVybjtcbiAgICB0aGlzLnRvcCgpO1xuICAgIGZvciAoY29uc3QgdmlldyBvZiB2aWV3cykgdmlldy5tYXJrKCk7XG4gIH1cblxuICByZWZyZXNoKCk6IHZvaWQge1xuICAgIGNvbnN0IHZpZXdzID0gdGhpcy52aWV3cygpO1xuICAgIGlmICghdmlld3MubGVuZ3RoKSByZXR1cm47XG4gICAgdGhpcy5yZWFkKCk7XG4gICAgdGhpcy50b3AoKTtcbiAgICBmb3IgKGNvbnN0IHZpZXcgb2Ygdmlld3MpIHZpZXcuZHJhdygpO1xuICB9XG5cbiAgZ28oaWQ6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IGF0ID0gTnVtYmVyKGlkKTtcbiAgICBjb25zdCBlbnRyeSA9IHRoaXMuaGVhZGluZ3NbYXRdO1xuICAgIGNvbnN0IGZpbGUgPSB0aGlzLmZpbGU7XG4gICAgaWYgKCFlbnRyeSB8fCAhZmlsZSkgcmV0dXJuO1xuICAgIGNvbnN0IHZpZXcgPSB0aGlzLnNob3duKCk7XG4gICAgdGhpcy5hdCA9IGF0O1xuICAgIHRoaXMucGlubmVkID0gdHJ1ZTtcbiAgICBmb3IgKGNvbnN0IHBhbmUgb2YgdGhpcy52aWV3cygpKSBwYW5lLm1hcmsoKTtcbiAgICBpZiAodmlldykge1xuICAgICAgdGhpcy5hcHAud29ya3NwYWNlLnJldmVhbExlYWYodmlldy5sZWFmKTtcbiAgICAgIHZpZXcuc2V0RXBoZW1lcmFsU3RhdGUoeyBsaW5lOiBlbnRyeS5saW5lIH0pO1xuICAgIH0gZWxzZSB2b2lkIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWFmKGZhbHNlKS5vcGVuRmlsZShmaWxlLCB7IGVTdGF0ZTogeyBsaW5lOiBlbnRyeS5saW5lIH0gfSk7XG4gIH1cblxuICBhc3luYyBvcGVuVmlldygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCB0aGlzLmFwcC53b3Jrc3BhY2UuZW5zdXJlU2lkZUxlYWYoVklFV19UWVBFLCAncmlnaHQnLCB7IGFjdGl2ZTogdHJ1ZSwgcmV2ZWFsOiB0cnVlIH0pO1xuICAgIHRoaXMuZm9sbG93KCk7XG4gICAgdGhpcy5yZWZyZXNoKCk7XG4gIH1cbn1cbiIsICIvLyBUaGUgaGVhZGluZ3Mgb2YgYSBub3RlIGFzIHRoZSBwYW5lIGxpc3RzIHRoZW0sIGFuZCB3aGljaCBvbmUgaXMgYXQgdGhlIHRvcC4gUHVyZS5cblxuZXhwb3J0IGludGVyZmFjZSBIZWFkaW5nIHtcbiAgaGVhZGluZzogc3RyaW5nO1xuICBsZXZlbDogbnVtYmVyO1xuICBwb3NpdGlvbjogeyBzdGFydDogeyBsaW5lOiBudW1iZXIgfSB9O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEVudHJ5IHtcbiAgLyoqIEl0cyBwbGFjZSBpbiB0aGUgbGlzdDogdHdvIGVxdWFsIGhlYWRpbmdzIHN0YXkgdHdvIGVudHJpZXMuICovXG4gIGlkOiBzdHJpbmc7XG4gIC8qKiBUaGUgaGVhZGluZyBhcyByZWFkLCB3aXRob3V0IG1hcmtkb3duIG1hcmtzLiAqL1xuICB0ZXh0OiBzdHJpbmc7XG4gIC8qKiBUaGUgaGVhZGluZyBhcyB3cml0dGVuLCB3aGljaCBhIGRyYXduIGhlYWRpbmcgY2FycmllcyB0b28uICovXG4gIHJhdzogc3RyaW5nO1xuICBsZXZlbDogbnVtYmVyO1xuICAvKiogSXRzIGxpbmUgaW4gdGhlIG5vdGUsIGZyb20gMC4gKi9cbiAgbGluZTogbnVtYmVyO1xufVxuXG4vKiogTWFya2Rvd24gcmVhZCBhcyBwbGFpbiB3b3JkczogbGluayBhbmQgZW1waGFzaXMgbWFya3MgZ28sIHRoZSB3b3JkcyBzdGF5LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBsYWluKHM6IHN0cmluZyk6IHN0cmluZyB7XG4gIC8vIENvZGUgc3BhbnMgYXJlIHNldCBhc2lkZSBmaXJzdCwgc28gbWFya3Mgd3JpdHRlbiBpbnNpZGUgb25lIGFyZSBrZXB0LlxuICBjb25zdCBjb2RlOiBzdHJpbmdbXSA9IFtdO1xuICByZXR1cm4gc1xuICAgIC5yZXBsYWNlKC9gKFteYF0rKWAvZywgKF8sIGM6IHN0cmluZykgPT4gYFxcdTAwMDAke2NvZGUucHVzaChjKSAtIDF9XFx1MDAwMGApXG4gICAgLnJlcGxhY2UoLyUlLio/JSV8PCEtLS4qPy0tPnw8XFwvP1tBLVphLXpdW14+XSo+L2csICcnKVxuICAgIC5yZXBsYWNlKC8hP1xcW1xcWyhbXlxcXXxdKilcXHwoW15cXF1dKilcXF1cXF0vZywgJyQyJylcbiAgICAucmVwbGFjZSgvIT9cXFtcXFsoW15cXF1dKilcXF1cXF0vZywgJyQxJylcbiAgICAucmVwbGFjZSgvIT9cXFsoW15cXF1dKilcXF1cXChbXildKlxcKS9nLCAnJDEnKVxuICAgIC5yZXBsYWNlKC8oXFwqXFwqfF9ffH5+fD09KSguKz8pXFwxL2csICckMicpXG4gICAgLnJlcGxhY2UoLyg/PCFbXFx3XFxcXF0pKFsqX10pKD8hXFxzKSguKz8pKD88IVxccylcXDEoPyFcXHcpL2csICckMicpXG4gICAgLnJlcGxhY2UoL1xccytcXF5bXFx3LV0rJC8sICcnKVxuICAgIC5yZXBsYWNlKC9cXHUwMDAwKFxcZCspXFx1MDAwMC9nLCAoXywgaTogc3RyaW5nKSA9PiBjb2RlW051bWJlcihpKV0hKVxuICAgIC50cmltKCk7XG59XG5cbi8qKiBBIHRyYWlsaW5nIHJ1biBvZiBgI2AgY2xvc2VzIGEgaGVhZGluZyBhbmQgaXMgbm90IHBhcnQgb2YgaXQuICovXG5jb25zdCBiYXJlID0gKHM6IHN0cmluZyk6IHN0cmluZyA9PiBzLnJlcGxhY2UoLyhefFxccyspIytcXHMqJC8sICcnKS50cmltKCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBlbnRyaWVzKGhlYWRpbmdzOiByZWFkb25seSBIZWFkaW5nW10pOiBFbnRyeVtdIHtcbiAgcmV0dXJuIGhlYWRpbmdzLm1hcCgoaCwgaSkgPT4ge1xuICAgIGNvbnN0IHJhdyA9IGJhcmUoaC5oZWFkaW5nKTtcbiAgICByZXR1cm4geyBpZDogU3RyaW5nKGkpLCB0ZXh0OiBwbGFpbihyYXcpIHx8IHJhdyB8fCAnVW50aXRsZWQgaGVhZGluZycsIHJhdywgbGV2ZWw6IGgubGV2ZWwsIGxpbmU6IGgucG9zaXRpb24uc3RhcnQubGluZSB9O1xuICB9KTtcbn1cblxuLyoqXG4gKiBXaGljaCBlbnRyeSBlYWNoIGRyYXduIGhlYWRpbmcgaXMsIGluIG9yZGVyLiBNYXRjaGVkIGJ5IGxldmVsIGFuZCB3b3Jkcywgc28gYSBoZWFkaW5nIHRoYXQgaXMgZHJhd24gYnV0IG5vdCBsaXN0ZWRcbiAqIChvciBsaXN0ZWQgYnV0IG5vdCBkcmF3bikgZG9lcyBub3Qgc2hpZnQgdGhlIG9uZXMgYWZ0ZXIgaXQuIC0xIGZvciBvbmUgdGhhdCBpcyBub3QgbGlzdGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gbWF0Y2gobGlzdDogcmVhZG9ubHkgRW50cnlbXSwgZHJhd246IHJlYWRvbmx5IHsgbGV2ZWw6IG51bWJlcjsgcmF3OiBzdHJpbmcgfVtdKTogbnVtYmVyW10ge1xuICBsZXQgZnJvbSA9IDA7XG4gIHJldHVybiBkcmF3bi5tYXAoKGQpID0+IHtcbiAgICBjb25zdCByYXcgPSBiYXJlKGQucmF3KTtcbiAgICBjb25zdCBpID0gbGlzdC5maW5kSW5kZXgoKGUsIGF0KSA9PiBhdCA+PSBmcm9tICYmIGUubGV2ZWwgPT09IGQubGV2ZWwgJiYgZS5yYXcgPT09IHJhdyk7XG4gICAgaWYgKGkgPj0gMCkgZnJvbSA9IGkgKyAxO1xuICAgIHJldHVybiBpO1xuICB9KTtcbn1cblxuLyoqIFRoZSBsYXN0IGVudHJ5IHRoYXQgc3RhcnRzIGF0IG9yIGFib3ZlIGB0b3BgIChsaW5lcywgb3IgcGl4ZWxzIGZyb20gdGhlIHRvcCk7IHRoZSBmaXJzdCB3aGVuIG5vbmUgZG9lcy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjdXJyZW50KHN0YXJ0czogcmVhZG9ubHkgeyBhdDogbnVtYmVyOyBpbmRleDogbnVtYmVyIH1bXSwgdG9wOiBudW1iZXIpOiBudW1iZXIge1xuICBsZXQgZm91bmQgPSAtMTtcbiAgZm9yIChjb25zdCBzIG9mIHN0YXJ0cykgaWYgKHMuYXQgPD0gdG9wKSBmb3VuZCA9IHMuaW5kZXg7XG4gIHJldHVybiBmb3VuZCA+PSAwID8gZm91bmQgOiAoc3RhcnRzWzBdPy5pbmRleCA/PyAtMSk7XG59XG4iLCAiLy8gV2hlcmUgYSBub3RlJ3MgdGFiIGlzIHNjcm9sbGVkIHRvLCBhbmQgd29yZCBvZiBpdCBlYWNoIHRpbWUgdGhhdCBtYXkgaGF2ZSBjaGFuZ2VkLlxuaW1wb3J0IHR5cGUgeyBNYXJrZG93blZpZXcgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBjdXJyZW50LCBtYXRjaCwgdHlwZSBFbnRyeSB9IGZyb20gJy4vaGVhZGluZ3MnO1xuXG4vKiogQSBoZWFkaW5nIHRoaXMgY2xvc2UgdW5kZXIgdGhlIHRvcCBlZGdlIGNvdW50cyBhcyBhdCB0aGUgdG9wLCBpbiBwaXhlbHMuICovXG5jb25zdCBTTEFDSyA9IDg7XG5cbi8qKiBUaGUgcmVhZGVyIG1vdmluZyB0aGUgbm90ZSBieSBoYW5kLiAqL1xuY29uc3QgSEFORFMgPSBbJ3doZWVsJywgJ3RvdWNoc3RhcnQnLCAncG9pbnRlcmRvd24nLCAna2V5ZG93biddIGFzIGNvbnN0O1xuXG4vKiogVGhlIGVudHJ5IHdob3NlIHNlY3Rpb24gaXMgYXQgdGhlIHRvcCBvZiB0aGUgbm90ZSwgb3IgLTEuIE51bGwgd2hpbGUgdGhlIHRhYiBpcyBub3Qgb24gc2NyZWVuLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGF0VG9wKHZpZXc6IE1hcmtkb3duVmlldywgbGlzdDogcmVhZG9ubHkgRW50cnlbXSk6IG51bWJlciB8IG51bGwge1xuICByZXR1cm4gdmlldy5nZXRNb2RlKCkgPT09ICdwcmV2aWV3JyA/IHJlYWRpbmcodmlldywgbGlzdCkgOiBlZGl0aW5nKHZpZXcsIGxpc3QpO1xufVxuXG5mdW5jdGlvbiByZWFkaW5nKHZpZXc6IE1hcmtkb3duVmlldywgbGlzdDogcmVhZG9ubHkgRW50cnlbXSk6IG51bWJlciB8IG51bGwge1xuICBjb25zdCByb290ID0gdmlldy5wcmV2aWV3TW9kZS5jb250YWluZXJFbDtcbiAgaWYgKCFyb290LmNsaWVudEhlaWdodCkgcmV0dXJuIG51bGw7XG4gIC8vIFRoZSBub3RlJ3Mgb3duIGJsb2NrcyBvbmx5OiBhIGhlYWRpbmcgb2YgYW4gZW1iZWRkZWQgbm90ZSBvciBvZiBhIGRyYXduIGJsb2NrIHNpdHMgZGVlcGVyLlxuICBjb25zdCBkcmF3biA9IEFycmF5LmZyb20ocm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignOnNjb3BlID4gLm1hcmtkb3duLXByZXZpZXctc2l6ZXIgPiAqID4gOmlzKGgxLCBoMiwgaDMsIGg0LCBoNSwgaDYpJykpO1xuICBjb25zdCB3aGljaCA9IG1hdGNoKGxpc3QsIGRyYXduLm1hcCgoaCkgPT4gKHsgbGV2ZWw6IE51bWJlcihoLnRhZ05hbWVbMV0pLCByYXc6IGguZGF0YXNldC5oZWFkaW5nID8/IGgudGV4dENvbnRlbnQgPz8gJycgfSkpKTtcbiAgY29uc3Qgc3RhcnRzID0gZHJhd24ubWFwKChoLCBpKSA9PiAoeyBhdDogaC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS50b3AsIGluZGV4OiB3aGljaFtpXSEgfSkpLmZpbHRlcigocykgPT4gcy5pbmRleCA+PSAwKTtcbiAgcmV0dXJuIGN1cnJlbnQoc3RhcnRzLCByb290LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLnRvcCArIFNMQUNLKTtcbn1cblxuZnVuY3Rpb24gZWRpdGluZyh2aWV3OiBNYXJrZG93blZpZXcsIGxpc3Q6IHJlYWRvbmx5IEVudHJ5W10pOiBudW1iZXIgfCBudWxsIHtcbiAgY29uc3QgY20gPSAodmlldy5lZGl0b3IgYXMgdW5rbm93biBhcyB7IGNtPzogYW55IH0pLmNtO1xuICBpZiAoIWNtPy5zY3JvbGxET00uY2xpZW50SGVpZ2h0KSByZXR1cm4gbnVsbDtcbiAgY29uc3QgaGVpZ2h0ID0gY20uc2Nyb2xsRE9NLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLnRvcCAtIGNtLmRvY3VtZW50VG9wICsgU0xBQ0s7XG4gIGNvbnN0IGxpbmUgPSBjbS5zdGF0ZS5kb2MubGluZUF0KGNtLmxpbmVCbG9ja0F0SGVpZ2h0KGhlaWdodCkuZnJvbSkubnVtYmVyIC0gMTtcbiAgcmV0dXJuIGN1cnJlbnQobGlzdC5tYXAoKGUsIGluZGV4KSA9PiAoeyBhdDogZS5saW5lLCBpbmRleCB9KSksIGxpbmUpO1xufVxuXG4vKipcbiAqIENhbGxzIGBtb3ZlZGAgd2hlbiB0aGUgbm90ZSBzY3JvbGxzIG9yIGNoYW5nZXMgaGVpZ2h0IChwaWN0dXJlcyBhbmQgZHJhd2luZ3MgYXJyaXZlIGxhdGUpLCBhbmQgYHRha2VuYCB3aGVuIHRoZVxuICogcmVhZGVyIG1vdmVzIGl0IGJ5IGhhbmQuIFJldHVybnMgd2hhdCBzdG9wcyBpdC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHdhdGNoKHZpZXc6IE1hcmtkb3duVmlldywgbW92ZWQ6ICgpID0+IHZvaWQsIHRha2VuOiAoKSA9PiB2b2lkKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IGVsID0gdmlldy5jb250ZW50RWw7XG4gIGNvbnN0IHdpbiA9IGVsLm93bmVyRG9jdW1lbnQuZGVmYXVsdFZpZXchO1xuICBsZXQgZnJhbWUgPSAwO1xuICBjb25zdCBsYXRlciA9ICgpOiB2b2lkID0+IHtcbiAgICBmcmFtZSB8fD0gd2luLnJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiB7XG4gICAgICBmcmFtZSA9IDA7XG4gICAgICBtb3ZlZCgpO1xuICAgIH0pO1xuICB9O1xuICBjb25zdCByZXNpemVkID0gbmV3IHdpbi5SZXNpemVPYnNlcnZlcihsYXRlcik7XG4gIGNvbnN0IG9ic2VydmUgPSAoKTogdm9pZCA9PiB7XG4gICAgcmVzaXplZC5kaXNjb25uZWN0KCk7XG4gICAgZm9yIChjb25zdCBub2RlIG9mIGVsLnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCcubWFya2Rvd24tcHJldmlldy1zaXplciwgLmNtLWNvbnRlbnQsIC5jbS1zY3JvbGxlciwgLm1hcmtkb3duLXByZXZpZXctdmlldycpKSByZXNpemVkLm9ic2VydmUobm9kZSk7XG4gIH07XG4gIC8vIEEgbm90ZSBkcmF3biBhZ2FpbiBoYXMgYSBuZXcgY29sdW1uIHRvIHdhdGNoLlxuICBjb25zdCByZWRyYXduID0gbmV3IHdpbi5NdXRhdGlvbk9ic2VydmVyKChhbGwpID0+IHtcbiAgICBpZiAoYWxsLnNvbWUoKG0pID0+IEFycmF5LmZyb20obS5hZGRlZE5vZGVzKS5zb21lKChuKSA9PiAobiBhcyBIVE1MRWxlbWVudCkuY2xhc3NMaXN0Py5jb250YWlucygnbWFya2Rvd24tcHJldmlldy1zaXplcicpKSkpIG9ic2VydmUoKTtcbiAgICBsYXRlcigpO1xuICB9KTtcbiAgcmVkcmF3bi5vYnNlcnZlKGVsLCB7IGNoaWxkTGlzdDogdHJ1ZSwgc3VidHJlZTogdHJ1ZSB9KTtcbiAgb2JzZXJ2ZSgpO1xuICBlbC5hZGRFdmVudExpc3RlbmVyKCdzY3JvbGwnLCBsYXRlciwgeyBjYXB0dXJlOiB0cnVlLCBwYXNzaXZlOiB0cnVlIH0pO1xuICBmb3IgKGNvbnN0IHR5cGUgb2YgSEFORFMpIGVsLmFkZEV2ZW50TGlzdGVuZXIodHlwZSwgdGFrZW4sIHsgY2FwdHVyZTogdHJ1ZSwgcGFzc2l2ZTogdHJ1ZSB9KTtcbiAgcmV0dXJuICgpID0+IHtcbiAgICB3aW4uY2FuY2VsQW5pbWF0aW9uRnJhbWUoZnJhbWUpO1xuICAgIHJlc2l6ZWQuZGlzY29ubmVjdCgpO1xuICAgIHJlZHJhd24uZGlzY29ubmVjdCgpO1xuICAgIGVsLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsIGxhdGVyLCB7IGNhcHR1cmU6IHRydWUgfSk7XG4gICAgZm9yIChjb25zdCB0eXBlIG9mIEhBTkRTKSBlbC5yZW1vdmVFdmVudExpc3RlbmVyKHR5cGUsIHRha2VuLCB7IGNhcHR1cmU6IHRydWUgfSk7XG4gIH07XG59XG4iLCAiLy8gVGhlIE91dGxpbmUgcGFuZS4gSXQgaGFzIG9uZSBzY3JlZW4sIHdoaWNoIGZvbGxvd3MgdGhlIG5vdGUgeW91IGFyZSBpbiwgc28gdGhlcmUgaXMgbm90aGluZyBmb3IgQmFjayB0byB3YWxrLlxuaW1wb3J0IHsgSXRlbVZpZXcsIHNldFRvb2x0aXAsIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpLCB0eXBlIFRvY0hhbmRsZSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIHsgRW50cnkgfSBmcm9tICcuL2hlYWRpbmdzJztcblxuLyoqIEhlbGVuaXRlJ3Mgb3duIGBvcGVuT3V0bGluZWAgb3BlbnMgdGhlIHZpZXcgb2YgdGhpcyB0eXBlLiAqL1xuZXhwb3J0IGNvbnN0IFZJRVdfVFlQRSA9ICdvdXRsaW5lJztcblxuZXhwb3J0IGludGVyZmFjZSBPdXRsaW5lSG9zdCB7XG4gIC8qKiBUaGUgbm90ZSdzIGhlYWRpbmdzLCBvciBudWxsIHdoZW4gbm8gbm90ZSBoYXMgYmVlbiBvcGVuZWQuICovXG4gIGxpc3QoKTogcmVhZG9ubHkgRW50cnlbXSB8IG51bGw7XG4gIC8qKiBUaGUgZW50cnkgYXQgdGhlIHRvcCBvZiB0aGUgbm90ZSwgb3IgLTEuICovXG4gIGFjdGl2ZSgpOiBudW1iZXI7XG4gIGdvKGlkOiBzdHJpbmcpOiB2b2lkO1xuICByZWZyZXNoKCk6IHZvaWQ7XG59XG5cbmV4cG9ydCBjbGFzcyBPdXRsaW5lVmlldyBleHRlbmRzIEl0ZW1WaWV3IHtcbiAgcHJpdmF0ZSB0b2M6IFRvY0hhbmRsZSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRyYXduOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBmb2xkZWQgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcihsZWFmOiBXb3Jrc3BhY2VMZWFmLCBwcml2YXRlIGhvc3Q6IE91dGxpbmVIb3N0KSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBWSUVXX1RZUEU7XG4gIH1cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ091dGxpbmUnO1xuICB9XG4gIGdldEljb24oKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ2xpc3QtdHJlZSc7XG4gIH1cblxuICBhc3luYyBvbk9wZW4oKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5jb250ZW50RWwuYWRkQ2xhc3MoJ291dGxpbmUtdmlldycpO1xuICAgIHRoaXMuZHJhd24gPSBudWxsO1xuICAgIHRoaXMuZHJhdygpO1xuICAgIHRoaXMuaG9zdC5yZWZyZXNoKCk7XG4gIH1cblxuICAvKiogRHJhd3MgdGhlIGxpc3QgYWdhaW4gd2hlbiBpdCBjaGFuZ2VkLCBrZWVwaW5nIHRoZSBwYW5lJ3Mgb3duIHNjcm9sbC4gKi9cbiAgZHJhdygpOiB2b2lkIHtcbiAgICBjb25zdCBsaXN0ID0gdGhpcy5ob3N0Lmxpc3QoKTtcbiAgICBjb25zdCBrZXkgPSBKU09OLnN0cmluZ2lmeShsaXN0ICYmIGxpc3QubWFwKChlKSA9PiBbZS5sZXZlbCwgZS50ZXh0XSkpO1xuICAgIGlmIChrZXkgPT09IHRoaXMuZHJhd24pIHJldHVybiB0aGlzLm1hcmsoKTtcbiAgICB0aGlzLmRyYXduID0ga2V5O1xuICAgIGNvbnN0IGVsID0gdGhpcy5jb250ZW50RWw7XG4gICAgaWYgKCFsaXN0Py5sZW5ndGgpIHtcbiAgICAgIHRoaXMudG9jID0gbnVsbDtcbiAgICAgIGVsLmVtcHR5KCk7XG4gICAgICB1aS5lbXB0eVN0YXRlKGVsLCBsaXN0ID8gJ05vIGhlYWRpbmdzIGluIHRoaXMgbm90ZS4nIDogJ09wZW4gYSBub3RlIHRvIHNlZSBpdHMgaGVhZGluZ3MuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IGl0ZW1zID0gbGlzdC5tYXAoKGUpID0+ICh7IGlkOiBlLmlkLCB0ZXh0OiBlLnRleHQsIGxldmVsOiBlLmxldmVsIH0pKTtcbiAgICBjb25zdCBzY3JvbGxlciA9ICgpID0+IGVsLnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuaGVsLXRvYy1saXN0Jyk7XG4gICAgY29uc3Qgc2Nyb2xsID0gc2Nyb2xsZXIoKT8uc2Nyb2xsVG9wID8/IDA7XG4gICAgLy8gV2hlcmUgdGhlIGtleWJvYXJkIHdhcywgc28gYSByZWRyYXcgZG9lcyBub3QgbG9zZSBpdHMgcGxhY2UuXG4gICAgY29uc3QgZm9jdXNlZCA9IChlbC5vd25lckRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgYXMgSFRNTEVsZW1lbnQgfCBudWxsKT8uY2xvc2VzdDxIVE1MRWxlbWVudD4oJy5oZWwtdG9jLWl0ZW0nKT8uZGF0YXNldC5pZDtcbiAgICBpZiAodGhpcy50b2MpIHRoaXMudG9jLnNldEl0ZW1zKGl0ZW1zKTtcbiAgICBlbHNlIHtcbiAgICAgIGVsLmVtcHR5KCk7XG4gICAgICB0aGlzLnRvYyA9IHVpLnRvYyhlbCwge1xuICAgICAgICBpdGVtcyxcbiAgICAgICAgdGl0bGU6ICdPdXRsaW5lJyxcbiAgICAgICAgY29sbGFwc2VkOiB0aGlzLmZvbGRlZCxcbiAgICAgICAgb25Db2xsYXBzZTogKGZvbGRlZCkgPT4ge1xuICAgICAgICAgIHRoaXMuZm9sZGVkID0gZm9sZGVkO1xuICAgICAgICAgIHRoaXMudG9jPy5zZXRDb2xsYXBzZWQoZm9sZGVkKTtcbiAgICAgICAgfSxcbiAgICAgICAgb25TZWxlY3Q6IChpZCkgPT4gdGhpcy5ob3N0LmdvKGlkKSxcbiAgICAgIH0pO1xuICAgIH1cbiAgICBlbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignLmhlbC10b2MtaXRlbScpLmZvckVhY2goKHJvdywgaSkgPT4gc2V0VG9vbHRpcChyb3csIGxpc3RbaV0hLnRleHQpKTtcbiAgICB0aGlzLm1hcmsoKTtcbiAgICBjb25zdCBub3cgPSBzY3JvbGxlcigpO1xuICAgIGlmIChub3cpIG5vdy5zY3JvbGxUb3AgPSBzY3JvbGw7XG4gICAgaWYgKGZvY3VzZWQgIT09IHVuZGVmaW5lZCkgZWwucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oYC5oZWwtdG9jLWl0ZW1bZGF0YS1pZD1cIiR7Zm9jdXNlZH1cIl1gKT8uZm9jdXMoeyBwcmV2ZW50U2Nyb2xsOiB0cnVlIH0pO1xuICB9XG5cbiAgLyoqIE1vdmVzIHRoZSBtYXJrLiBOb3RoaW5nIGlzIGRvbmUgd2hlbiBpdCBoYXMgbm90IG1vdmVkLCBzbyBhIGxpc3Qgc2Nyb2xsZWQgYnkgaGFuZCBzdGF5cyBwdXQuICovXG4gIG1hcmsoKTogdm9pZCB7XG4gICAgY29uc3QgYXQgPSB0aGlzLmhvc3QuYWN0aXZlKCk7XG4gICAgY29uc3QgaWQgPSBhdCA8IDAgPyBudWxsIDogU3RyaW5nKGF0KTtcbiAgICBjb25zdCBtYXJrZWQgPSB0aGlzLmNvbnRlbnRFbC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmhlbC10b2MtaXRlbS5pcy1hY3RpdmUnKT8uZGF0YXNldC5pZCA/PyBudWxsO1xuICAgIGlmIChpZCAhPT0gbWFya2VkKSB0aGlzLnRvYz8uc2V0QWN0aXZlKGlkKTtcbiAgfVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQ0EsSUFBQUEsbUJBQTBFOzs7QUNvQm5FLFNBQVMsTUFBTSxHQUFtQjtBQUV2QyxRQUFNLE9BQWlCLENBQUM7QUFDeEIsU0FBTyxFQUNKLFFBQVEsY0FBYyxDQUFDLEdBQUcsTUFBYyxLQUFTLEtBQUssS0FBSyxDQUFDLElBQUksQ0FBQyxJQUFRLEVBQ3pFLFFBQVEsMENBQTBDLEVBQUUsRUFDcEQsUUFBUSxrQ0FBa0MsSUFBSSxFQUM5QyxRQUFRLHVCQUF1QixJQUFJLEVBQ25DLFFBQVEsNEJBQTRCLElBQUksRUFDeEMsUUFBUSwyQkFBMkIsSUFBSSxFQUN2QyxRQUFRLGdEQUFnRCxJQUFJLEVBQzVELFFBQVEsZ0JBQWdCLEVBQUUsRUFDMUIsUUFBUSxzQkFBc0IsQ0FBQyxHQUFHLE1BQWMsS0FBSyxPQUFPLENBQUMsQ0FBQyxDQUFFLEVBQ2hFLEtBQUs7QUFDVjtBQUdBLElBQU0sT0FBTyxDQUFDLE1BQXNCLEVBQUUsUUFBUSxpQkFBaUIsRUFBRSxFQUFFLEtBQUs7QUFFakUsU0FBUyxRQUFRLFVBQXVDO0FBQzdELFNBQU8sU0FBUyxJQUFJLENBQUMsR0FBRyxNQUFNO0FBQzVCLFVBQU0sTUFBTSxLQUFLLEVBQUUsT0FBTztBQUMxQixXQUFPLEVBQUUsSUFBSSxPQUFPLENBQUMsR0FBRyxNQUFNLE1BQU0sR0FBRyxLQUFLLE9BQU8sb0JBQW9CLEtBQUssT0FBTyxFQUFFLE9BQU8sTUFBTSxFQUFFLFNBQVMsTUFBTSxLQUFLO0FBQUEsRUFDMUgsQ0FBQztBQUNIO0FBTU8sU0FBUyxNQUFNLE1BQXdCLE9BQTREO0FBQ3hHLE1BQUksT0FBTztBQUNYLFNBQU8sTUFBTSxJQUFJLENBQUMsTUFBTTtBQUN0QixVQUFNLE1BQU0sS0FBSyxFQUFFLEdBQUc7QUFDdEIsVUFBTSxJQUFJLEtBQUssVUFBVSxDQUFDLEdBQUcsT0FBTyxNQUFNLFFBQVEsRUFBRSxVQUFVLEVBQUUsU0FBUyxFQUFFLFFBQVEsR0FBRztBQUN0RixRQUFJLEtBQUssRUFBRyxRQUFPLElBQUk7QUFDdkIsV0FBTztBQUFBLEVBQ1QsQ0FBQztBQUNIO0FBR08sU0FBUyxRQUFRLFFBQWtELEtBQXFCO0FBQzdGLE1BQUksUUFBUTtBQUNaLGFBQVcsS0FBSyxPQUFRLEtBQUksRUFBRSxNQUFNLElBQUssU0FBUSxFQUFFO0FBQ25ELFNBQU8sU0FBUyxJQUFJLFFBQVMsT0FBTyxDQUFDLEdBQUcsU0FBUztBQUNuRDs7O0FDN0RBLElBQU0sUUFBUTtBQUdkLElBQU0sUUFBUSxDQUFDLFNBQVMsY0FBYyxlQUFlLFNBQVM7QUFHdkQsU0FBUyxNQUFNLE1BQW9CLE1BQXVDO0FBQy9FLFNBQU8sS0FBSyxRQUFRLE1BQU0sWUFBWSxRQUFRLE1BQU0sSUFBSSxJQUFJLFFBQVEsTUFBTSxJQUFJO0FBQ2hGO0FBRUEsU0FBUyxRQUFRLE1BQW9CLE1BQXVDO0FBQzFFLFFBQU0sT0FBTyxLQUFLLFlBQVk7QUFDOUIsTUFBSSxDQUFDLEtBQUssYUFBYyxRQUFPO0FBRS9CLFFBQU0sUUFBUSxNQUFNLEtBQUssS0FBSyxpQkFBOEIsb0VBQW9FLENBQUM7QUFDakksUUFBTSxRQUFRLE1BQU0sTUFBTSxNQUFNLElBQUksQ0FBQyxPQUFPLEVBQUUsT0FBTyxPQUFPLEVBQUUsUUFBUSxDQUFDLENBQUMsR0FBRyxLQUFLLEVBQUUsUUFBUSxXQUFXLEVBQUUsZUFBZSxHQUFHLEVBQUUsQ0FBQztBQUM1SCxRQUFNLFNBQVMsTUFBTSxJQUFJLENBQUMsR0FBRyxPQUFPLEVBQUUsSUFBSSxFQUFFLHNCQUFzQixFQUFFLEtBQUssT0FBTyxNQUFNLENBQUMsRUFBRyxFQUFFLEVBQUUsT0FBTyxDQUFDLE1BQU0sRUFBRSxTQUFTLENBQUM7QUFDeEgsU0FBTyxRQUFRLFFBQVEsS0FBSyxzQkFBc0IsRUFBRSxNQUFNLEtBQUs7QUFDakU7QUFFQSxTQUFTLFFBQVEsTUFBb0IsTUFBdUM7QUFDMUUsUUFBTSxLQUFNLEtBQUssT0FBbUM7QUFDcEQsTUFBSSxDQUFDLElBQUksVUFBVSxhQUFjLFFBQU87QUFDeEMsUUFBTSxTQUFTLEdBQUcsVUFBVSxzQkFBc0IsRUFBRSxNQUFNLEdBQUcsY0FBYztBQUMzRSxRQUFNLE9BQU8sR0FBRyxNQUFNLElBQUksT0FBTyxHQUFHLGtCQUFrQixNQUFNLEVBQUUsSUFBSSxFQUFFLFNBQVM7QUFDN0UsU0FBTyxRQUFRLEtBQUssSUFBSSxDQUFDLEdBQUcsV0FBVyxFQUFFLElBQUksRUFBRSxNQUFNLE1BQU0sRUFBRSxHQUFHLElBQUk7QUFDdEU7QUFNTyxTQUFTLE1BQU0sTUFBb0IsT0FBbUIsT0FBK0I7QUFDMUYsUUFBTSxLQUFLLEtBQUs7QUFDaEIsUUFBTSxNQUFNLEdBQUcsY0FBYztBQUM3QixNQUFJLFFBQVE7QUFDWixRQUFNLFFBQVEsTUFBWTtBQUN4QixjQUFVLElBQUksc0JBQXNCLE1BQU07QUFDeEMsY0FBUTtBQUNSLFlBQU07QUFBQSxJQUNSLENBQUM7QUFBQSxFQUNIO0FBQ0EsUUFBTSxVQUFVLElBQUksSUFBSSxlQUFlLEtBQUs7QUFDNUMsUUFBTSxVQUFVLE1BQVk7QUFDMUIsWUFBUSxXQUFXO0FBQ25CLGVBQVcsUUFBUSxHQUFHLGlCQUE4Qiw0RUFBNEUsRUFBRyxTQUFRLFFBQVEsSUFBSTtBQUFBLEVBQ3pKO0FBRUEsUUFBTSxVQUFVLElBQUksSUFBSSxpQkFBaUIsQ0FBQyxRQUFRO0FBQ2hELFFBQUksSUFBSSxLQUFLLENBQUMsTUFBTSxNQUFNLEtBQUssRUFBRSxVQUFVLEVBQUUsS0FBSyxDQUFDLE1BQU8sRUFBa0IsV0FBVyxTQUFTLHdCQUF3QixDQUFDLENBQUMsRUFBRyxTQUFRO0FBQ3JJLFVBQU07QUFBQSxFQUNSLENBQUM7QUFDRCxVQUFRLFFBQVEsSUFBSSxFQUFFLFdBQVcsTUFBTSxTQUFTLEtBQUssQ0FBQztBQUN0RCxVQUFRO0FBQ1IsS0FBRyxpQkFBaUIsVUFBVSxPQUFPLEVBQUUsU0FBUyxNQUFNLFNBQVMsS0FBSyxDQUFDO0FBQ3JFLGFBQVcsUUFBUSxNQUFPLElBQUcsaUJBQWlCLE1BQU0sT0FBTyxFQUFFLFNBQVMsTUFBTSxTQUFTLEtBQUssQ0FBQztBQUMzRixTQUFPLE1BQU07QUFDWCxRQUFJLHFCQUFxQixLQUFLO0FBQzlCLFlBQVEsV0FBVztBQUNuQixZQUFRLFdBQVc7QUFDbkIsT0FBRyxvQkFBb0IsVUFBVSxPQUFPLEVBQUUsU0FBUyxLQUFLLENBQUM7QUFDekQsZUFBVyxRQUFRLE1BQU8sSUFBRyxvQkFBb0IsTUFBTSxPQUFPLEVBQUUsU0FBUyxLQUFLLENBQUM7QUFBQSxFQUNqRjtBQUNGOzs7QUNuRUEsc0JBQXlEO0FBQ3pELHNCQUFtQztBQUk1QixJQUFNLFlBQVk7QUFXbEIsSUFBTSxjQUFOLGNBQTBCLHlCQUFTO0FBQUEsRUFLeEMsWUFBWSxNQUE2QixNQUFtQjtBQUMxRCxVQUFNLElBQUk7QUFENkI7QUFBQSxFQUV6QztBQUFBLEVBRnlDO0FBQUEsRUFKakMsTUFBd0I7QUFBQSxFQUN4QixRQUF1QjtBQUFBLEVBQ3ZCLFNBQVM7QUFBQSxFQU1qQixjQUFzQjtBQUNwQixXQUFPO0FBQUEsRUFDVDtBQUFBLEVBQ0EsaUJBQXlCO0FBQ3ZCLFdBQU87QUFBQSxFQUNUO0FBQUEsRUFDQSxVQUFrQjtBQUNoQixXQUFPO0FBQUEsRUFDVDtBQUFBLEVBRUEsTUFBTSxTQUF3QjtBQUM1QixTQUFLLFVBQVUsU0FBUyxjQUFjO0FBQ3RDLFNBQUssUUFBUTtBQUNiLFNBQUssS0FBSztBQUNWLFNBQUssS0FBSyxRQUFRO0FBQUEsRUFDcEI7QUFBQTtBQUFBLEVBR0EsT0FBYTtBQUNYLFVBQU0sT0FBTyxLQUFLLEtBQUssS0FBSztBQUM1QixVQUFNLE1BQU0sS0FBSyxVQUFVLFFBQVEsS0FBSyxJQUFJLENBQUMsTUFBTSxDQUFDLEVBQUUsT0FBTyxFQUFFLElBQUksQ0FBQyxDQUFDO0FBQ3JFLFFBQUksUUFBUSxLQUFLLE1BQU8sUUFBTyxLQUFLLEtBQUs7QUFDekMsU0FBSyxRQUFRO0FBQ2IsVUFBTSxLQUFLLEtBQUs7QUFDaEIsUUFBSSxDQUFDLE1BQU0sUUFBUTtBQUNqQixXQUFLLE1BQU07QUFDWCxTQUFHLE1BQU07QUFDVCx5QkFBRyxXQUFXLElBQUksT0FBTyw4QkFBOEIsa0NBQWtDO0FBQ3pGO0FBQUEsSUFDRjtBQUNBLFVBQU0sUUFBUSxLQUFLLElBQUksQ0FBQyxPQUFPLEVBQUUsSUFBSSxFQUFFLElBQUksTUFBTSxFQUFFLE1BQU0sT0FBTyxFQUFFLE1BQU0sRUFBRTtBQUMxRSxVQUFNLFdBQVcsTUFBTSxHQUFHLGNBQTJCLGVBQWU7QUFDcEUsVUFBTSxTQUFTLFNBQVMsR0FBRyxhQUFhO0FBRXhDLFVBQU0sVUFBVyxHQUFHLGNBQWMsZUFBc0MsUUFBcUIsZUFBZSxHQUFHLFFBQVE7QUFDdkgsUUFBSSxLQUFLLElBQUssTUFBSyxJQUFJLFNBQVMsS0FBSztBQUFBLFNBQ2hDO0FBQ0gsU0FBRyxNQUFNO0FBQ1QsV0FBSyxNQUFNLG1CQUFHLElBQUksSUFBSTtBQUFBLFFBQ3BCO0FBQUEsUUFDQSxPQUFPO0FBQUEsUUFDUCxXQUFXLEtBQUs7QUFBQSxRQUNoQixZQUFZLENBQUMsV0FBVztBQUN0QixlQUFLLFNBQVM7QUFDZCxlQUFLLEtBQUssYUFBYSxNQUFNO0FBQUEsUUFDL0I7QUFBQSxRQUNBLFVBQVUsQ0FBQyxPQUFPLEtBQUssS0FBSyxHQUFHLEVBQUU7QUFBQSxNQUNuQyxDQUFDO0FBQUEsSUFDSDtBQUNBLE9BQUcsaUJBQThCLGVBQWUsRUFBRSxRQUFRLENBQUMsS0FBSyxVQUFNLDRCQUFXLEtBQUssS0FBSyxDQUFDLEVBQUcsSUFBSSxDQUFDO0FBQ3BHLFNBQUssS0FBSztBQUNWLFVBQU0sTUFBTSxTQUFTO0FBQ3JCLFFBQUksSUFBSyxLQUFJLFlBQVk7QUFDekIsUUFBSSxZQUFZLE9BQVcsSUFBRyxjQUEyQiwwQkFBMEIsT0FBTyxJQUFJLEdBQUcsTUFBTSxFQUFFLGVBQWUsS0FBSyxDQUFDO0FBQUEsRUFDaEk7QUFBQTtBQUFBLEVBR0EsT0FBYTtBQUNYLFVBQU0sS0FBSyxLQUFLLEtBQUssT0FBTztBQUM1QixVQUFNLEtBQUssS0FBSyxJQUFJLE9BQU8sT0FBTyxFQUFFO0FBQ3BDLFVBQU0sU0FBUyxLQUFLLFVBQVUsY0FBMkIseUJBQXlCLEdBQUcsUUFBUSxNQUFNO0FBQ25HLFFBQUksT0FBTyxPQUFRLE1BQUssS0FBSyxVQUFVLEVBQUU7QUFBQSxFQUMzQztBQUNGOzs7QUhuRkEsSUFBcUIsZ0JBQXJCLGNBQTJDLHdCQUE4QjtBQUFBLEVBQy9ELE9BQXFCO0FBQUE7QUFBQSxFQUVyQixPQUE0QjtBQUFBLEVBQzVCLE9BQTRCO0FBQUEsRUFDNUIsV0FBb0IsQ0FBQztBQUFBLEVBQ3JCLEtBQUs7QUFBQTtBQUFBLEVBRUwsU0FBUztBQUFBLEVBRWpCLE1BQU0sU0FBd0I7QUFDNUIsU0FBSyxhQUFhLFdBQVcsQ0FBQyxTQUF3QixJQUFJLFlBQVksTUFBTSxJQUFJLENBQUM7QUFDakYsU0FBSyxXQUFXLEVBQUUsSUFBSSxRQUFRLE1BQU0sUUFBUSxNQUFNLGFBQWEsVUFBVSxNQUFNLEtBQUssS0FBSyxTQUFTLEVBQUUsQ0FBQztBQUNyRyxVQUFNLEVBQUUsV0FBVyxlQUFlLE1BQU0sSUFBSSxLQUFLO0FBQ2pELFVBQU0sWUFBUSwyQkFBUyxNQUFNLEtBQUssUUFBUSxHQUFHLEtBQUssS0FBSztBQUN2RCxTQUFLLFNBQVMsTUFBTSxNQUFNLE9BQU8sQ0FBQztBQUNsQyxTQUFLLFNBQVMsTUFBTSxLQUFLLFFBQVEsQ0FBQztBQUNsQyxTQUFLLGNBQWMsVUFBVSxHQUFHLGFBQWEsTUFBTSxLQUFLLE9BQU8sQ0FBQyxDQUFDO0FBQ2pFLFNBQUssY0FBYyxVQUFVLEdBQUcsc0JBQXNCLE1BQU0sS0FBSyxPQUFPLENBQUMsQ0FBQztBQUUxRSxTQUFLO0FBQUEsTUFDSCxVQUFVLEdBQUcsaUJBQWlCLE1BQU07QUFDbEMsYUFBSyxTQUFTO0FBQ2QsYUFBSyxPQUFPO0FBQ1osY0FBTTtBQUFBLE1BQ1IsQ0FBQztBQUFBLElBQ0g7QUFDQSxTQUFLLGNBQWMsY0FBYyxHQUFHLFdBQVcsS0FBSyxDQUFDO0FBQ3JELFNBQUssY0FBYyxjQUFjLEdBQUcsWUFBWSxLQUFLLENBQUM7QUFDdEQsU0FBSyxjQUFjLE1BQU0sR0FBRyxVQUFVLEtBQUssQ0FBQztBQUM1QyxTQUFLO0FBQUEsTUFDSCxNQUFNLEdBQUcsVUFBVSxDQUFDLE1BQU07QUFDeEIsWUFBSSxNQUFNLEtBQUssS0FBTTtBQUNyQixhQUFLLE9BQU87QUFDWixhQUFLLFFBQVE7QUFDYixjQUFNO0FBQUEsTUFDUixDQUFDO0FBQUEsSUFDSDtBQUNBLGNBQVUsY0FBYyxNQUFNLEtBQUssT0FBTyxDQUFDO0FBQUEsRUFDN0M7QUFBQTtBQUFBLEVBR1EsU0FBZTtBQUNyQixVQUFNLE9BQU8sS0FBSyxJQUFJLFVBQVUsb0JBQW9CLDZCQUFZLEtBQUssS0FBSyxJQUFJLFVBQVUsa0JBQWtCLEdBQUc7QUFDN0csUUFBSSxFQUFFLGdCQUFnQixrQ0FBaUIsQ0FBQyxLQUFLLEtBQU07QUFDbkQsUUFBSSxTQUFTLEtBQUssUUFBUSxLQUFLLFNBQVMsS0FBSyxLQUFNO0FBQ25ELFNBQUssUUFBUTtBQUNiLFNBQUssT0FBTztBQUNaLFNBQUssT0FBTyxLQUFLO0FBQ2pCLFNBQUssU0FBUztBQUNkLFNBQUssS0FBSztBQUNWLFNBQUssT0FBTztBQUFBLE1BQ1Y7QUFBQSxNQUNBLE1BQU0sS0FBSyxNQUFNO0FBQUEsTUFDakIsTUFBTyxLQUFLLFNBQVM7QUFBQSxJQUN2QjtBQUNBLFNBQUssUUFBUTtBQUFBLEVBQ2Y7QUFBQSxFQUVRLFVBQWdCO0FBQ3RCLFNBQUssT0FBTztBQUNaLFNBQUssT0FBTztBQUNaLFNBQUssT0FBTztBQUFBLEVBQ2Q7QUFBQTtBQUFBLEVBR1EsUUFBNkI7QUFDbkMsVUFBTSxFQUFFLEtBQUssSUFBSTtBQUNqQixXQUFPLFFBQVEsS0FBSyxTQUFTLEtBQUssUUFBUSxLQUFLLFVBQVUsY0FBYyxPQUFPO0FBQUEsRUFDaEY7QUFBQSxFQUVRLFFBQXVCO0FBQzdCLFdBQU8sS0FBSyxJQUFJLFVBQVUsZ0JBQWdCLFNBQVMsRUFBRSxRQUFRLENBQUMsTUFBTyxFQUFFLGdCQUFnQixjQUFjLENBQUMsRUFBRSxJQUFJLElBQUksQ0FBQyxDQUFFO0FBQUEsRUFDckg7QUFBQSxFQUVBLE9BQWdDO0FBQzlCLFdBQU8sS0FBSyxRQUFRLEtBQUs7QUFBQSxFQUMzQjtBQUFBLEVBRUEsU0FBaUI7QUFDZixXQUFPLEtBQUs7QUFBQSxFQUNkO0FBQUEsRUFFUSxPQUFhO0FBQ25CLFNBQUssV0FBVyxLQUFLLE9BQU8sUUFBUSxLQUFLLElBQUksY0FBYyxhQUFhLEtBQUssSUFBSSxHQUFHLFlBQVksQ0FBQyxDQUFDLElBQUksQ0FBQztBQUN2RyxRQUFJLEtBQUssTUFBTSxLQUFLLFNBQVMsT0FBUSxNQUFLLEtBQUs7QUFBQSxFQUNqRDtBQUFBLEVBRVEsTUFBWTtBQUNsQixVQUFNLE9BQU8sS0FBSyxNQUFNO0FBQ3hCLFFBQUksQ0FBQyxRQUFRLEtBQUssT0FBUTtBQUMxQixVQUFNLEtBQUssTUFBTSxNQUFNLEtBQUssUUFBUTtBQUNwQyxRQUFJLE9BQU8sS0FBTSxNQUFLLEtBQUs7QUFBQSxFQUM3QjtBQUFBLEVBRVEsUUFBYztBQUNwQixVQUFNLFFBQVEsS0FBSyxNQUFNO0FBQ3pCLFFBQUksQ0FBQyxNQUFNLE9BQVE7QUFDbkIsU0FBSyxJQUFJO0FBQ1QsZUFBVyxRQUFRLE1BQU8sTUFBSyxLQUFLO0FBQUEsRUFDdEM7QUFBQSxFQUVBLFVBQWdCO0FBQ2QsVUFBTSxRQUFRLEtBQUssTUFBTTtBQUN6QixRQUFJLENBQUMsTUFBTSxPQUFRO0FBQ25CLFNBQUssS0FBSztBQUNWLFNBQUssSUFBSTtBQUNULGVBQVcsUUFBUSxNQUFPLE1BQUssS0FBSztBQUFBLEVBQ3RDO0FBQUEsRUFFQSxHQUFHLElBQWtCO0FBQ25CLFVBQU0sS0FBSyxPQUFPLEVBQUU7QUFDcEIsVUFBTSxRQUFRLEtBQUssU0FBUyxFQUFFO0FBQzlCLFVBQU0sT0FBTyxLQUFLO0FBQ2xCLFFBQUksQ0FBQyxTQUFTLENBQUMsS0FBTTtBQUNyQixVQUFNLE9BQU8sS0FBSyxNQUFNO0FBQ3hCLFNBQUssS0FBSztBQUNWLFNBQUssU0FBUztBQUNkLGVBQVcsUUFBUSxLQUFLLE1BQU0sRUFBRyxNQUFLLEtBQUs7QUFDM0MsUUFBSSxNQUFNO0FBQ1IsV0FBSyxJQUFJLFVBQVUsV0FBVyxLQUFLLElBQUk7QUFDdkMsV0FBSyxrQkFBa0IsRUFBRSxNQUFNLE1BQU0sS0FBSyxDQUFDO0FBQUEsSUFDN0MsTUFBTyxNQUFLLEtBQUssSUFBSSxVQUFVLFFBQVEsS0FBSyxFQUFFLFNBQVMsTUFBTSxFQUFFLFFBQVEsRUFBRSxNQUFNLE1BQU0sS0FBSyxFQUFFLENBQUM7QUFBQSxFQUMvRjtBQUFBLEVBRUEsTUFBTSxXQUEwQjtBQUM5QixVQUFNLEtBQUssSUFBSSxVQUFVLGVBQWUsV0FBVyxTQUFTLEVBQUUsUUFBUSxNQUFNLFFBQVEsS0FBSyxDQUFDO0FBQzFGLFNBQUssT0FBTztBQUNaLFNBQUssUUFBUTtBQUFBLEVBQ2Y7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIl0KfQo=
