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
  default: () => LinkedFromPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian3 = require("obsidian");
var import_helenite2 = require("helenite");

// src/collect.ts
var import_obsidian = require("obsidian");

// src/links.ts
var baseName = (path) => path.split("/").at(-1).replace(/\.md$/i, "");
var isSession = (s) => s.path.startsWith("Chats/") && s.frontmatter?.helenite === "session";
function places(refs) {
  const lines = /* @__PURE__ */ new Map();
  for (const r of refs) {
    const p = r.position;
    if (!p || lines.has(p.start.line)) continue;
    lines.set(p.start.line, { line: p.start.line, col: p.start.col, end: p.end.line === p.start.line ? p.end.col : p.start.col });
  }
  const out = [...lines.values()].sort((a, b) => a.line - b.line);
  return out.length ? out : [null];
}
function rows(sources, open) {
  const notes = [];
  const sessions = [];
  for (const s of sources) {
    if (s.path === open) continue;
    if (isSession(s)) {
      const { title, created } = s.frontmatter;
      const made = typeof created === "string" || created instanceof Date ? new Date(created).getTime() : NaN;
      sessions.push({ path: s.path, name: typeof title === "string" && title.trim() ? title : baseName(s.path), at: places(s.refs)[0], time: Number.isFinite(made) ? made : s.ctime });
    } else for (const at of places(s.refs)) notes.push({ path: s.path, name: baseName(s.path), at });
  }
  notes.sort((a, b) => a.name.localeCompare(b.name, void 0, { numeric: true }) || a.path.localeCompare(b.path) || (a.at?.line ?? 0) - (b.at?.line ?? 0));
  sessions.sort((a, b) => b.time - a.time || a.path.localeCompare(b.path));
  return { notes, sessions };
}
function plain(s) {
  return s.replace(/!?\[\[([^\]|]*)\|([^\]]*)\]\]/g, "$2").replace(/!?\[\[([^\]]*)\]\]/g, "$1").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/(\*\*|__|~~|==|`)/g, "");
}
var LEAD = 30;
function snippet(text, at) {
  if (!at) return "In its properties";
  const line = text.split("\n")[at.line] ?? "";
  const marks = /^\s*(?:(?:>|#{1,6}|[-*+]|\d+[.)])\s+|\[.\]\s+|\[![\w-]+\][+-]?\s*)*/;
  const lead = marks.exec(line)[0].length;
  const before = plain(line.slice(lead, at.col));
  const rest = plain(line.slice(Math.max(lead, at.col)));
  if (before.length <= LEAD) return (before + rest).trim();
  const cut = before.slice(-LEAD);
  const space = cut.indexOf(" ");
  return `\u2026${space < 0 ? cut : cut.slice(space + 1)}${rest}`.trim();
}

// src/queue.ts
function find(getPlugin) {
  const q = getPlugin("core-work-queue");
  return q && Array.isArray(q.snapshot?.tickets) && typeof q.self?.id === "string" ? q : null;
}
function readQueue(getPlugin) {
  const q = find(getPlugin);
  return q && { tickets: q.snapshot.tickets, project: q.self.id };
}
async function openTicket(getPlugin, id) {
  const queue = find(getPlugin);
  if (typeof queue?.openTicket !== "function") return false;
  try {
    return !!await queue.openTicket(id);
  } catch {
    return false;
  }
}

// src/tickets.ts
function lane(t) {
  switch (t.status) {
    case "backlog":
      return { lane: "Backlog", tone: "default" };
    case "ready":
    case "preparing":
    case "eng-ready":
      return { lane: "Up next", tone: "default" };
    case "doing":
    case "testing":
      return { lane: "Working", tone: "accent" };
    case "review":
      return t.resumeAt ? { lane: "Working", tone: "accent" } : { lane: "Needs you", tone: "warning" };
    case "done":
      return { lane: "Done", tone: "success" };
    case "dropped":
      return { lane: "Dropped", tone: "default" };
    default:
      return { lane: t.status, tone: "default" };
  }
}
function docFile(doc, folder, exists) {
  const dir = folder?.replace(/\/+$/, "");
  if (!dir || dir === ".") return doc;
  const name = dir.split("/").at(-1);
  const bare = [dir, name].filter((p) => doc.startsWith(`${p}/`)).map((p) => doc.slice(p.length + 1));
  return [doc, ...bare].map((p) => `${dir}/${p}`).find(exists) ?? doc;
}
function ticketsFor(tickets, project, path, exists) {
  return tickets.filter((t) => t.vault === project && !!t.docs?.some((d) => docFile(d, t.folder, exists) === path)).sort((a, b) => String(b.created ?? "").localeCompare(String(a.created ?? "")) || b.id.localeCompare(a.id, void 0, { numeric: true })).map((t) => ({ id: t.id, title: t.title, ...lane(t) }));
}

// src/collect.ts
async function collect(app, file, limit) {
  const queue = readQueue((id) => app.plugins?.getPlugin?.(id));
  const tickets = queue && ticketsFor(queue.tickets, queue.project, file.path, (p) => app.vault.getAbstractFileByPath(p) instanceof import_obsidian.TFile);
  const backlinks = app.metadataCache.getBacklinksForFile(file).data;
  const sources = [];
  for (const [path, refs] of backlinks) {
    const source = app.vault.getAbstractFileByPath(path);
    if (!(source instanceof import_obsidian.TFile)) continue;
    sources.push({ path, refs, ctime: source.stat.ctime, frontmatter: app.metadataCache.getFileCache(source)?.frontmatter });
  }
  const all = rows(sources, file.path);
  const texts = /* @__PURE__ */ new Map();
  const read = (path) => {
    let text = texts.get(path);
    if (!text) {
      const f = app.vault.getAbstractFileByPath(path);
      text = f instanceof import_obsidian.TFile ? app.vault.cachedRead(f).catch(() => "") : Promise.resolve("");
      texts.set(path, text);
    }
    return text;
  };
  const withText = (list) => Promise.all(list.map(async (r) => ({ ...r, text: snippet(r.at ? await read(r.path) : "", r.at) })));
  return {
    tickets,
    notes: await withText(all.notes),
    sessions: await withText(all.sessions.slice(0, limit)),
    sessionCount: all.sessions.length
  };
}

// src/view.ts
var import_obsidian2 = require("obsidian");
var import_helenite = require("helenite");
var VIEW_TYPE = "backlink";
var day = (time) => {
  const d = new Date(time);
  const year = d.getFullYear() === (/* @__PURE__ */ new Date()).getFullYear() ? void 0 : "numeric";
  return d.toLocaleDateString(void 0, { day: "numeric", month: "short", year });
};
var LinkedFromView = class extends import_obsidian2.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
  }
  host;
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "Linked from";
  }
  getIcon() {
    return "link-2";
  }
  async onOpen() {
    this.contentEl.addClass("linked-from-view");
    this.draw();
    this.host.refresh();
  }
  draw() {
    const el = this.contentEl;
    const scroll = el.scrollTop;
    const focusables = () => Array.from(el.querySelectorAll(".hel-list-row, button"));
    const focused = focusables().indexOf(el.ownerDocument.activeElement);
    el.empty();
    this.body(el);
    el.scrollTop = scroll;
    if (focused >= 0) {
      const now = focusables();
      now[Math.min(focused, now.length - 1)]?.focus({ preventScroll: true });
    }
  }
  body(el) {
    if (!this.host.note()) return void import_helenite.ui.emptyState(el, "Open a note to see what links to it.");
    const found = this.host.found();
    if (!found) return;
    const { tickets, notes, sessions, sessionCount } = found;
    if (!tickets?.length && !notes.length && !sessionCount) return void import_helenite.ui.emptyState(el, "Nothing links to this note yet.");
    if (tickets?.length) {
      this.heading(el, "Tickets", "ticket", tickets.length);
      for (const t of tickets) {
        const row = import_helenite.ui.listRow(el, { title: t.title, sub: t.id, status: { text: t.lane, tone: t.tone }, onClick: () => void this.host.openTicket(t.id) });
        row.title = t.title;
      }
    }
    if (notes.length) {
      this.heading(el, "Notes", "file-text", notes.length);
      for (const n of notes) {
        const row = import_helenite.ui.listRow(el, { title: n.name, sub: n.text || void 0, onClick: (e) => void this.host.openAt(n.path, n.at, e) });
        row.title = n.text ? `${n.path}
${n.text}` : n.path;
      }
    }
    if (sessionCount) {
      this.heading(el, "Sessions", "messages-square", sessionCount);
      for (const s of sessions) {
        const row = import_helenite.ui.listRow(el, { title: s.name, meta: day(s.time), sub: s.text || void 0, onClick: (e) => void this.host.openAt(s.path, s.at, e) });
        row.title = s.text ? `${s.name}
${s.text}` : s.name;
      }
      const left = sessionCount - sessions.length;
      if (left > 0) import_helenite.ui.button(el, { text: `${left} older`, icon: "chevron-down", onClick: () => this.host.showMore() });
    }
  }
  heading(el, title, icon, count) {
    import_helenite.ui.sectionHeading(el, { title, icon, extra: String(count), level: 3 });
  }
};

// src/main.ts
var PAGE = 50;
var LinkedFromPlugin = class extends import_obsidian3.Plugin {
  file = null;
  data = null;
  limit = PAGE;
  drawn = "";
  reading = 0;
  async onload() {
    this.registerView(VIEW_TYPE, (leaf) => new LinkedFromView(leaf, this));
    this.addCommand({ id: "open", name: "Show", icon: "link-2", callback: () => void this.openView() });
    const { workspace, metadataCache, vault } = this.app;
    const later = (0, import_obsidian3.debounce)(() => this.refresh(), 400, false);
    this.register(() => later.cancel());
    this.registerEvent(workspace.on("file-open", (file) => this.follow(file)));
    this.registerEvent(workspace.on("active-leaf-change", (leaf) => this.follow(leaf?.view?.file)));
    this.registerEvent(workspace.on("work-queue:changed", later));
    this.registerEvent(workspace.on("layout-change", later));
    this.registerEvent(metadataCache.on("changed", later));
    this.registerEvent(metadataCache.on("resolved", later));
    this.registerEvent(vault.on("rename", later));
    this.registerEvent(
      vault.on("delete", (f) => {
        if (f === this.file) this.file = null;
        later();
      })
    );
    workspace.onLayoutReady(() => {
      this.follow(workspace.getActiveFile());
      this.refresh();
    });
  }
  /** A tab without a note leaves the last one in place. */
  follow(file) {
    if (!(file instanceof import_obsidian3.TFile) || file.extension !== "md" || file === this.file) return;
    this.file = file;
    this.data = null;
    this.limit = PAGE;
    this.refresh();
  }
  note() {
    return this.file && { path: this.file.path, name: this.file.basename };
  }
  found() {
    return this.data;
  }
  views() {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE).flatMap((l) => l.view instanceof LinkedFromView ? [l.view] : []);
  }
  /** Reads again and redraws when what shows has changed. Nothing is read while no pane is open. */
  refresh() {
    if (!this.views().length) {
      this.drawn = "";
      return;
    }
    const file = this.file;
    const reading = ++this.reading;
    const draw = (data) => {
      if (reading !== this.reading) return;
      this.data = data;
      const now = JSON.stringify([file?.path, data]);
      const views = this.views();
      if (now === this.drawn && views.every((v) => v.contentEl.childElementCount)) return;
      this.drawn = now;
      for (const view of views) view.draw();
    };
    if (!file) return draw(null);
    collect(this.app, file, this.limit).then(draw, (e) => console.error("[linked-from] could not read the links", e));
  }
  showMore() {
    this.limit += PAGE;
    this.refresh();
  }
  async openTicket(id) {
    if (!await openTicket((p) => this.app.plugins?.getPlugin?.(p), id)) import_helenite2.ui.notice(`Could not open ${id} in the work queue.`, { kind: "error" });
  }
  async openAt(path, at, e) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof import_obsidian3.TFile)) return;
    const leaf = this.app.workspace.getLeaf(import_obsidian3.Keymap.isModEvent(e));
    await leaf.openFile(file, at ? { eState: { line: at.line } } : void 0);
  }
  async openView() {
    await this.app.workspace.ensureSideLeaf(VIEW_TYPE, "right", { active: true, reveal: true });
    this.refresh();
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2NvbGxlY3QudHMiLCAiLi4vc3JjL2xpbmtzLnRzIiwgIi4uL3NyYy9xdWV1ZS50cyIsICIuLi9zcmMvdGlja2V0cy50cyIsICIuLi9zcmMvdmlldy50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gTGlua2VkIGZyb206IHdoaWNoIHRpY2tldHMsIG5vdGVzIGFuZCBhZ2VudCBzZXNzaW9ucyBwb2ludCBhdCB0aGUgbm90ZSB5b3UgaGF2ZSBvcGVuLlxuaW1wb3J0IHsgS2V5bWFwLCBQbHVnaW4sIFRGaWxlLCBkZWJvdW5jZSwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBjb2xsZWN0LCB0eXBlIEZvdW5kIH0gZnJvbSAnLi9jb2xsZWN0JztcbmltcG9ydCB0eXBlIHsgUGxhY2UgfSBmcm9tICcuL2xpbmtzJztcbmltcG9ydCB7IG9wZW5UaWNrZXQgfSBmcm9tICcuL3F1ZXVlJztcbmltcG9ydCB7IExpbmtlZEZyb21WaWV3LCBWSUVXX1RZUEUsIHR5cGUgTGlua2VkSG9zdCB9IGZyb20gJy4vdmlldyc7XG5cbi8qKiBIb3cgbWFueSBzZXNzaW9ucyBhcmUgbGlzdGVkIGJlZm9yZSBcIm9sZGVyXCIuICovXG5jb25zdCBQQUdFID0gNTA7XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIExpbmtlZEZyb21QbHVnaW4gZXh0ZW5kcyBQbHVnaW4gaW1wbGVtZW50cyBMaW5rZWRIb3N0IHtcbiAgcHJpdmF0ZSBmaWxlOiBURmlsZSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRhdGE6IEZvdW5kIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbGltaXQgPSBQQUdFO1xuICBwcml2YXRlIGRyYXduID0gJyc7XG4gIHByaXZhdGUgcmVhZGluZyA9IDA7XG5cbiAgYXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfVFlQRSwgKGxlYWY6IFdvcmtzcGFjZUxlYWYpID0+IG5ldyBMaW5rZWRGcm9tVmlldyhsZWFmLCB0aGlzKSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdvcGVuJywgbmFtZTogJ1Nob3cnLCBpY29uOiAnbGluay0yJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldygpIH0pO1xuICAgIGNvbnN0IHsgd29ya3NwYWNlLCBtZXRhZGF0YUNhY2hlLCB2YXVsdCB9ID0gdGhpcy5hcHA7XG4gICAgY29uc3QgbGF0ZXIgPSBkZWJvdW5jZSgoKSA9PiB0aGlzLnJlZnJlc2goKSwgNDAwLCBmYWxzZSk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiBsYXRlci5jYW5jZWwoKSk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHdvcmtzcGFjZS5vbignZmlsZS1vcGVuJywgKGZpbGUpID0+IHRoaXMuZm9sbG93KGZpbGUpKSk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHdvcmtzcGFjZS5vbignYWN0aXZlLWxlYWYtY2hhbmdlJywgKGxlYWYpID0+IHRoaXMuZm9sbG93KChsZWFmPy52aWV3IGFzIHsgZmlsZT86IHVua25vd24gfSB8IHVuZGVmaW5lZCk/LmZpbGUpKSk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KCh3b3Jrc3BhY2UgYXMgYW55KS5vbignd29yay1xdWV1ZTpjaGFuZ2VkJywgbGF0ZXIpKTtcbiAgICAvLyBBIHBsdWdpbiB0dXJuZWQgb24gb3Igb2ZmIHNheXMgbm90aGluZzsgYSBsYXlvdXQgY2hhbmdlIGlzIHdoZW4gdGhlIHF1ZXVlJ3MgZ3JvdXAgaXMgbG9va2VkIGF0IGFnYWluLlxuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh3b3Jrc3BhY2Uub24oJ2xheW91dC1jaGFuZ2UnLCBsYXRlcikpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudChtZXRhZGF0YUNhY2hlLm9uKCdjaGFuZ2VkJywgbGF0ZXIpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQobWV0YWRhdGFDYWNoZS5vbigncmVzb2x2ZWQnLCBsYXRlcikpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh2YXVsdC5vbigncmVuYW1lJywgbGF0ZXIpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQoXG4gICAgICB2YXVsdC5vbignZGVsZXRlJywgKGYpID0+IHtcbiAgICAgICAgaWYgKGYgPT09IHRoaXMuZmlsZSkgdGhpcy5maWxlID0gbnVsbDtcbiAgICAgICAgbGF0ZXIoKTtcbiAgICAgIH0pLFxuICAgICk7XG4gICAgd29ya3NwYWNlLm9uTGF5b3V0UmVhZHkoKCkgPT4ge1xuICAgICAgdGhpcy5mb2xsb3cod29ya3NwYWNlLmdldEFjdGl2ZUZpbGUoKSk7XG4gICAgICB0aGlzLnJlZnJlc2goKTtcbiAgICB9KTtcbiAgfVxuXG4gIC8qKiBBIHRhYiB3aXRob3V0IGEgbm90ZSBsZWF2ZXMgdGhlIGxhc3Qgb25lIGluIHBsYWNlLiAqL1xuICBwcml2YXRlIGZvbGxvdyhmaWxlOiB1bmtub3duKTogdm9pZCB7XG4gICAgaWYgKCEoZmlsZSBpbnN0YW5jZW9mIFRGaWxlKSB8fCBmaWxlLmV4dGVuc2lvbiAhPT0gJ21kJyB8fCBmaWxlID09PSB0aGlzLmZpbGUpIHJldHVybjtcbiAgICB0aGlzLmZpbGUgPSBmaWxlO1xuICAgIHRoaXMuZGF0YSA9IG51bGw7XG4gICAgdGhpcy5saW1pdCA9IFBBR0U7XG4gICAgdGhpcy5yZWZyZXNoKCk7XG4gIH1cblxuICBub3RlKCk6IHsgcGF0aDogc3RyaW5nOyBuYW1lOiBzdHJpbmcgfSB8IG51bGwge1xuICAgIHJldHVybiB0aGlzLmZpbGUgJiYgeyBwYXRoOiB0aGlzLmZpbGUucGF0aCwgbmFtZTogdGhpcy5maWxlLmJhc2VuYW1lIH07XG4gIH1cblxuICBmb3VuZCgpOiBGb3VuZCB8IG51bGwge1xuICAgIHJldHVybiB0aGlzLmRhdGE7XG4gIH1cblxuICBwcml2YXRlIHZpZXdzKCk6IExpbmtlZEZyb21WaWV3W10ge1xuICAgIHJldHVybiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfVFlQRSkuZmxhdE1hcCgobCkgPT4gKGwudmlldyBpbnN0YW5jZW9mIExpbmtlZEZyb21WaWV3ID8gW2wudmlld10gOiBbXSkpO1xuICB9XG5cbiAgLyoqIFJlYWRzIGFnYWluIGFuZCByZWRyYXdzIHdoZW4gd2hhdCBzaG93cyBoYXMgY2hhbmdlZC4gTm90aGluZyBpcyByZWFkIHdoaWxlIG5vIHBhbmUgaXMgb3Blbi4gKi9cbiAgcmVmcmVzaCgpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMudmlld3MoKS5sZW5ndGgpIHtcbiAgICAgIHRoaXMuZHJhd24gPSAnJztcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuZmlsZTtcbiAgICBjb25zdCByZWFkaW5nID0gKyt0aGlzLnJlYWRpbmc7XG4gICAgY29uc3QgZHJhdyA9IChkYXRhOiBGb3VuZCB8IG51bGwpID0+IHtcbiAgICAgIC8vIEEgbmV3ZXIgcmVhZGluZyBoYXMgc3RhcnRlZDogdGhpcyBvbmUgaXMgb3V0IG9mIGRhdGUuXG4gICAgICBpZiAocmVhZGluZyAhPT0gdGhpcy5yZWFkaW5nKSByZXR1cm47XG4gICAgICB0aGlzLmRhdGEgPSBkYXRhO1xuICAgICAgY29uc3Qgbm93ID0gSlNPTi5zdHJpbmdpZnkoW2ZpbGU/LnBhdGgsIGRhdGFdKTtcbiAgICAgIGNvbnN0IHZpZXdzID0gdGhpcy52aWV3cygpO1xuICAgICAgaWYgKG5vdyA9PT0gdGhpcy5kcmF3biAmJiB2aWV3cy5ldmVyeSgodikgPT4gdi5jb250ZW50RWwuY2hpbGRFbGVtZW50Q291bnQpKSByZXR1cm47XG4gICAgICB0aGlzLmRyYXduID0gbm93O1xuICAgICAgZm9yIChjb25zdCB2aWV3IG9mIHZpZXdzKSB2aWV3LmRyYXcoKTtcbiAgICB9O1xuICAgIGlmICghZmlsZSkgcmV0dXJuIGRyYXcobnVsbCk7XG4gICAgY29sbGVjdCh0aGlzLmFwcCwgZmlsZSwgdGhpcy5saW1pdCkudGhlbihkcmF3LCAoZTogdW5rbm93bikgPT4gY29uc29sZS5lcnJvcignW2xpbmtlZC1mcm9tXSBjb3VsZCBub3QgcmVhZCB0aGUgbGlua3MnLCBlKSk7XG4gIH1cblxuICBzaG93TW9yZSgpOiB2b2lkIHtcbiAgICB0aGlzLmxpbWl0ICs9IFBBR0U7XG4gICAgdGhpcy5yZWZyZXNoKCk7XG4gIH1cblxuICBhc3luYyBvcGVuVGlja2V0KGlkOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoIShhd2FpdCBvcGVuVGlja2V0KChwKSA9PiAodGhpcy5hcHAgYXMgYW55KS5wbHVnaW5zPy5nZXRQbHVnaW4/LihwKSwgaWQpKSkgdWkubm90aWNlKGBDb3VsZCBub3Qgb3BlbiAke2lkfSBpbiB0aGUgd29yayBxdWV1ZS5gLCB7IGtpbmQ6ICdlcnJvcicgfSk7XG4gIH1cblxuICBhc3luYyBvcGVuQXQocGF0aDogc3RyaW5nLCBhdDogUGxhY2UsIGU6IE1vdXNlRXZlbnQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKHBhdGgpO1xuICAgIGlmICghKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkpIHJldHVybjtcbiAgICBjb25zdCBsZWFmID0gdGhpcy5hcHAud29ya3NwYWNlLmdldExlYWYoS2V5bWFwLmlzTW9kRXZlbnQoZSkpO1xuICAgIGF3YWl0IGxlYWYub3BlbkZpbGUoZmlsZSwgYXQgPyB7IGVTdGF0ZTogeyBsaW5lOiBhdC5saW5lIH0gfSA6IHVuZGVmaW5lZCk7XG4gIH1cblxuICBhc3luYyBvcGVuVmlldygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCB0aGlzLmFwcC53b3Jrc3BhY2UuZW5zdXJlU2lkZUxlYWYoVklFV19UWVBFLCAncmlnaHQnLCB7IGFjdGl2ZTogdHJ1ZSwgcmV2ZWFsOiB0cnVlIH0pO1xuICAgIHRoaXMucmVmcmVzaCgpO1xuICB9XG59XG4iLCAiLy8gV2hhdCB0aGUgcGFuZSBzaG93cyBmb3Igb25lIG5vdGU6IHRoZSB0aWNrZXRzLCB0aGUgbGlua2luZyBsaW5lcyBhbmQgdGhlIGxpbmtpbmcgc2Vzc2lvbnMuXG5pbXBvcnQgeyBURmlsZSwgdHlwZSBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyByb3dzLCBzbmlwcGV0LCB0eXBlIE5vdGVSb3csIHR5cGUgU2Vzc2lvblJvdywgdHlwZSBTb3VyY2UgfSBmcm9tICcuL2xpbmtzJztcbmltcG9ydCB7IHJlYWRRdWV1ZSB9IGZyb20gJy4vcXVldWUnO1xuaW1wb3J0IHsgdGlja2V0c0ZvciwgdHlwZSBMaW5rZWRUaWNrZXQgfSBmcm9tICcuL3RpY2tldHMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEZvdW5kIHtcbiAgLyoqIE51bGwgd2hlbiB0aGUgd29yayBxdWV1ZSBpcyBvZmYuICovXG4gIHRpY2tldHM6IExpbmtlZFRpY2tldFtdIHwgbnVsbDtcbiAgbm90ZXM6IChOb3RlUm93ICYgeyB0ZXh0OiBzdHJpbmcgfSlbXTtcbiAgc2Vzc2lvbnM6IChTZXNzaW9uUm93ICYgeyB0ZXh0OiBzdHJpbmcgfSlbXTtcbiAgLyoqIEhvdyBtYW55IHNlc3Npb25zIHRoZXJlIGFyZSBpbiBhbGw6IG9ubHkgdGhlIG5ld2VzdCBgbGltaXRgIGFyZSByZWFkIGFuZCBsaXN0ZWQuICovXG4gIHNlc3Npb25Db3VudDogbnVtYmVyO1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gY29sbGVjdChhcHA6IEFwcCwgZmlsZTogVEZpbGUsIGxpbWl0OiBudW1iZXIpOiBQcm9taXNlPEZvdW5kPiB7XG4gIGNvbnN0IHF1ZXVlID0gcmVhZFF1ZXVlKChpZCkgPT4gKGFwcCBhcyBhbnkpLnBsdWdpbnM/LmdldFBsdWdpbj8uKGlkKSk7XG4gIGNvbnN0IHRpY2tldHMgPSBxdWV1ZSAmJiB0aWNrZXRzRm9yKHF1ZXVlLnRpY2tldHMsIHF1ZXVlLnByb2plY3QsIGZpbGUucGF0aCwgKHApID0+IGFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocCkgaW5zdGFuY2VvZiBURmlsZSk7XG5cbiAgY29uc3QgYmFja2xpbmtzID0gKGFwcC5tZXRhZGF0YUNhY2hlIGFzIGFueSkuZ2V0QmFja2xpbmtzRm9yRmlsZShmaWxlKS5kYXRhIGFzIE1hcDxzdHJpbmcsIFNvdXJjZVsncmVmcyddPjtcbiAgY29uc3Qgc291cmNlczogU291cmNlW10gPSBbXTtcbiAgZm9yIChjb25zdCBbcGF0aCwgcmVmc10gb2YgYmFja2xpbmtzKSB7XG4gICAgY29uc3Qgc291cmNlID0gYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKTtcbiAgICBpZiAoIShzb3VyY2UgaW5zdGFuY2VvZiBURmlsZSkpIGNvbnRpbnVlO1xuICAgIHNvdXJjZXMucHVzaCh7IHBhdGgsIHJlZnMsIGN0aW1lOiBzb3VyY2Uuc3RhdC5jdGltZSwgZnJvbnRtYXR0ZXI6IGFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShzb3VyY2UpPy5mcm9udG1hdHRlciB9KTtcbiAgfVxuICBjb25zdCBhbGwgPSByb3dzKHNvdXJjZXMsIGZpbGUucGF0aCk7XG4gIGNvbnN0IHRleHRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8c3RyaW5nPj4oKTtcbiAgY29uc3QgcmVhZCA9IChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz4gPT4ge1xuICAgIGxldCB0ZXh0ID0gdGV4dHMuZ2V0KHBhdGgpO1xuICAgIGlmICghdGV4dCkge1xuICAgICAgY29uc3QgZiA9IGFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocGF0aCk7XG4gICAgICB0ZXh0ID0gZiBpbnN0YW5jZW9mIFRGaWxlID8gYXBwLnZhdWx0LmNhY2hlZFJlYWQoZikuY2F0Y2goKCkgPT4gJycpIDogUHJvbWlzZS5yZXNvbHZlKCcnKTtcbiAgICAgIHRleHRzLnNldChwYXRoLCB0ZXh0KTtcbiAgICB9XG4gICAgcmV0dXJuIHRleHQ7XG4gIH07XG4gIGNvbnN0IHdpdGhUZXh0ID0gPFQgZXh0ZW5kcyBOb3RlUm93IHwgU2Vzc2lvblJvdz4obGlzdDogVFtdKSA9PiBQcm9taXNlLmFsbChsaXN0Lm1hcChhc3luYyAocikgPT4gKHsgLi4uciwgdGV4dDogc25pcHBldChyLmF0ID8gYXdhaXQgcmVhZChyLnBhdGgpIDogJycsIHIuYXQpIH0pKSk7XG4gIHJldHVybiB7XG4gICAgdGlja2V0cyxcbiAgICBub3RlczogYXdhaXQgd2l0aFRleHQoYWxsLm5vdGVzKSxcbiAgICBzZXNzaW9uczogYXdhaXQgd2l0aFRleHQoYWxsLnNlc3Npb25zLnNsaWNlKDAsIGxpbWl0KSksXG4gICAgc2Vzc2lvbkNvdW50OiBhbGwuc2Vzc2lvbnMubGVuZ3RoLFxuICB9O1xufVxuIiwgIi8vIFRoZSBsaW5raW5nIG5vdGVzIGFuZCBzZXNzaW9ucywgYXMgcm93cy4gUHVyZS5cblxuZXhwb3J0IGludGVyZmFjZSBSZWYge1xuICBsaW5rPzogc3RyaW5nO1xuICBwb3NpdGlvbj86IHsgc3RhcnQ6IHsgbGluZTogbnVtYmVyOyBjb2w6IG51bWJlciB9OyBlbmQ6IHsgbGluZTogbnVtYmVyOyBjb2w6IG51bWJlciB9IH07XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU291cmNlIHtcbiAgcGF0aDogc3RyaW5nO1xuICAvKiogSXRzIGZyb250bWF0dGVyLiAqL1xuICBmcm9udG1hdHRlcj86IFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICAvKiogV2hlbiB0aGUgZmlsZSB3YXMgbWFkZSwgaW4gbWlsbGlzZWNvbmRzLiAqL1xuICBjdGltZTogbnVtYmVyO1xuICByZWZzOiByZWFkb25seSBSZWZbXTtcbn1cblxuLyoqIEEgbGluaydzIHBsYWNlOiBpdHMgbGluZSAoZnJvbSAwKSBhbmQgY29sdW1uLCBvciBudWxsIHdoZW4gaXQgaXMgaW4gdGhlIG5vdGUncyBwcm9wZXJ0aWVzLiAqL1xuZXhwb3J0IHR5cGUgUGxhY2UgPSB7IGxpbmU6IG51bWJlcjsgY29sOiBudW1iZXI7IGVuZDogbnVtYmVyIH0gfCBudWxsO1xuXG5leHBvcnQgaW50ZXJmYWNlIE5vdGVSb3cge1xuICBwYXRoOiBzdHJpbmc7XG4gIG5hbWU6IHN0cmluZztcbiAgYXQ6IFBsYWNlO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFNlc3Npb25Sb3cge1xuICBwYXRoOiBzdHJpbmc7XG4gIG5hbWU6IHN0cmluZztcbiAgYXQ6IFBsYWNlO1xuICAvKiogV2hlbiB0aGUgc2Vzc2lvbiBzdGFydGVkLCBpbiBtaWxsaXNlY29uZHMuICovXG4gIHRpbWU6IG51bWJlcjtcbn1cblxuZXhwb3J0IGNvbnN0IGJhc2VOYW1lID0gKHBhdGg6IHN0cmluZyk6IHN0cmluZyA9PiBwYXRoLnNwbGl0KCcvJykuYXQoLTEpIS5yZXBsYWNlKC9cXC5tZCQvaSwgJycpO1xuXG5leHBvcnQgY29uc3QgaXNTZXNzaW9uID0gKHM6IFBpY2s8U291cmNlLCAncGF0aCcgfCAnZnJvbnRtYXR0ZXInPik6IGJvb2xlYW4gPT4gcy5wYXRoLnN0YXJ0c1dpdGgoJ0NoYXRzLycpICYmIHMuZnJvbnRtYXR0ZXI/LmhlbGVuaXRlID09PSAnc2Vzc2lvbic7XG5cbi8qKiBFYWNoIGxpbmtpbmcgbGluZSBvbmNlLCBpbiB0aGUgbm90ZSdzIG9yZGVyOyBhIGxpbmsgaW4gdGhlIHByb3BlcnRpZXMgb25seSBjb3VudHMgd2hlbiB0aGVyZSBpcyBubyBvdGhlci4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwbGFjZXMocmVmczogcmVhZG9ubHkgUmVmW10pOiBQbGFjZVtdIHtcbiAgY29uc3QgbGluZXMgPSBuZXcgTWFwPG51bWJlciwgTm9uTnVsbGFibGU8UGxhY2U+PigpO1xuICBmb3IgKGNvbnN0IHIgb2YgcmVmcykge1xuICAgIGNvbnN0IHAgPSByLnBvc2l0aW9uO1xuICAgIGlmICghcCB8fCBsaW5lcy5oYXMocC5zdGFydC5saW5lKSkgY29udGludWU7XG4gICAgbGluZXMuc2V0KHAuc3RhcnQubGluZSwgeyBsaW5lOiBwLnN0YXJ0LmxpbmUsIGNvbDogcC5zdGFydC5jb2wsIGVuZDogcC5lbmQubGluZSA9PT0gcC5zdGFydC5saW5lID8gcC5lbmQuY29sIDogcC5zdGFydC5jb2wgfSk7XG4gIH1cbiAgY29uc3Qgb3V0OiBQbGFjZVtdID0gWy4uLmxpbmVzLnZhbHVlcygpXS5zb3J0KChhLCBiKSA9PiBhIS5saW5lIC0gYiEubGluZSk7XG4gIHJldHVybiBvdXQubGVuZ3RoID8gb3V0IDogW251bGxdO1xufVxuXG4vKiogTm90ZXMgZ2V0IGEgcm93IGZvciBlYWNoIGxpbmtpbmcgbGluZSwgYnkgbmFtZTsgc2Vzc2lvbnMgb25lIHJvdyBlYWNoLCBuZXdlc3QgZmlyc3QuIFRoZSBvcGVuIG5vdGUgaXRzZWxmIGlzIGxlZnQgb3V0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJvd3Moc291cmNlczogcmVhZG9ubHkgU291cmNlW10sIG9wZW46IHN0cmluZyk6IHsgbm90ZXM6IE5vdGVSb3dbXTsgc2Vzc2lvbnM6IFNlc3Npb25Sb3dbXSB9IHtcbiAgY29uc3Qgbm90ZXM6IE5vdGVSb3dbXSA9IFtdO1xuICBjb25zdCBzZXNzaW9uczogU2Vzc2lvblJvd1tdID0gW107XG4gIGZvciAoY29uc3QgcyBvZiBzb3VyY2VzKSB7XG4gICAgaWYgKHMucGF0aCA9PT0gb3BlbikgY29udGludWU7XG4gICAgaWYgKGlzU2Vzc2lvbihzKSkge1xuICAgICAgY29uc3QgeyB0aXRsZSwgY3JlYXRlZCB9ID0gcy5mcm9udG1hdHRlciE7XG4gICAgICBjb25zdCBtYWRlID0gdHlwZW9mIGNyZWF0ZWQgPT09ICdzdHJpbmcnIHx8IGNyZWF0ZWQgaW5zdGFuY2VvZiBEYXRlID8gbmV3IERhdGUoY3JlYXRlZCkuZ2V0VGltZSgpIDogTmFOO1xuICAgICAgc2Vzc2lvbnMucHVzaCh7IHBhdGg6IHMucGF0aCwgbmFtZTogdHlwZW9mIHRpdGxlID09PSAnc3RyaW5nJyAmJiB0aXRsZS50cmltKCkgPyB0aXRsZSA6IGJhc2VOYW1lKHMucGF0aCksIGF0OiBwbGFjZXMocy5yZWZzKVswXSEsIHRpbWU6IE51bWJlci5pc0Zpbml0ZShtYWRlKSA/IG1hZGUgOiBzLmN0aW1lIH0pO1xuICAgIH0gZWxzZSBmb3IgKGNvbnN0IGF0IG9mIHBsYWNlcyhzLnJlZnMpKSBub3Rlcy5wdXNoKHsgcGF0aDogcy5wYXRoLCBuYW1lOiBiYXNlTmFtZShzLnBhdGgpLCBhdCB9KTtcbiAgfVxuICBub3Rlcy5zb3J0KChhLCBiKSA9PiBhLm5hbWUubG9jYWxlQ29tcGFyZShiLm5hbWUsIHVuZGVmaW5lZCwgeyBudW1lcmljOiB0cnVlIH0pIHx8IGEucGF0aC5sb2NhbGVDb21wYXJlKGIucGF0aCkgfHwgKGEuYXQ/LmxpbmUgPz8gMCkgLSAoYi5hdD8ubGluZSA/PyAwKSk7XG4gIHNlc3Npb25zLnNvcnQoKGEsIGIpID0+IGIudGltZSAtIGEudGltZSB8fCBhLnBhdGgubG9jYWxlQ29tcGFyZShiLnBhdGgpKTtcbiAgcmV0dXJuIHsgbm90ZXMsIHNlc3Npb25zIH07XG59XG5cbi8qKiBNYXJrZG93biByZWFkIGFzIHBsYWluIHdvcmRzOiBsaW5rIGFuZCBsaXN0IG1hcmtzIGdvLCB0aGUgd29yZHMgc3RheS4gKi9cbmZ1bmN0aW9uIHBsYWluKHM6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiBzXG4gICAgLnJlcGxhY2UoLyE/XFxbXFxbKFteXFxdfF0qKVxcfChbXlxcXV0qKVxcXVxcXS9nLCAnJDInKVxuICAgIC5yZXBsYWNlKC8hP1xcW1xcWyhbXlxcXV0qKVxcXVxcXS9nLCAnJDEnKVxuICAgIC5yZXBsYWNlKC8hP1xcWyhbXlxcXV0qKVxcXVxcKFteKV0qXFwpL2csICckMScpXG4gICAgLnJlcGxhY2UoLyhcXCpcXCp8X198fn58PT18YCkvZywgJycpO1xufVxuXG4vKiogSG93IGZhciBpbnRvIGEgbGluZSBhIGxpbmsgbWF5IHN0YXJ0IGJlZm9yZSB0aGUgbGluZSBpcyBjdXQgdG8gc2hvdyBpdC4gKi9cbmNvbnN0IExFQUQgPSAzMDtcblxuLyoqIFRoZSBsaW5lIGEgbGluayBpcyBpbiwgYXMgcGxhaW4gd29yZHMsIGN1dCBiZWZvcmUgdGhlIGxpbmsgd2hlbiBpdCB3b3VsZCBiZSBvdXQgb2Ygc2lnaHQuICovXG5leHBvcnQgZnVuY3Rpb24gc25pcHBldCh0ZXh0OiBzdHJpbmcsIGF0OiBQbGFjZSk6IHN0cmluZyB7XG4gIGlmICghYXQpIHJldHVybiAnSW4gaXRzIHByb3BlcnRpZXMnO1xuICBjb25zdCBsaW5lID0gdGV4dC5zcGxpdCgnXFxuJylbYXQubGluZV0gPz8gJyc7XG4gIGNvbnN0IG1hcmtzID0gL15cXHMqKD86KD86PnwjezEsNn18Wy0qK118XFxkK1suKV0pXFxzK3xcXFsuXFxdXFxzK3xcXFshW1xcdy1dK1xcXVsrLV0/XFxzKikqLztcbiAgY29uc3QgbGVhZCA9IG1hcmtzLmV4ZWMobGluZSkhWzBdLmxlbmd0aDtcbiAgY29uc3QgYmVmb3JlID0gcGxhaW4obGluZS5zbGljZShsZWFkLCBhdC5jb2wpKTtcbiAgY29uc3QgcmVzdCA9IHBsYWluKGxpbmUuc2xpY2UoTWF0aC5tYXgobGVhZCwgYXQuY29sKSkpO1xuICBpZiAoYmVmb3JlLmxlbmd0aCA8PSBMRUFEKSByZXR1cm4gKGJlZm9yZSArIHJlc3QpLnRyaW0oKTtcbiAgY29uc3QgY3V0ID0gYmVmb3JlLnNsaWNlKC1MRUFEKTtcbiAgY29uc3Qgc3BhY2UgPSBjdXQuaW5kZXhPZignICcpO1xuICByZXR1cm4gYFx1MjAyNiR7c3BhY2UgPCAwID8gY3V0IDogY3V0LnNsaWNlKHNwYWNlICsgMSl9JHtyZXN0fWAudHJpbSgpO1xufVxuIiwgIi8vIFJlYWRzIHRoZSBXb3JrIHF1ZXVlIHBsdWdpbi4gSXQgaXMgSGVsZW5pdGUncyBvd24gYW5kIHRoaXMgaXMgbm90IGEgZG9jdW1lbnRlZCBBUEksIHNvIGV2ZXJ5IHN0ZXAgaXMgZ3VhcmRlZC5cbmltcG9ydCB0eXBlIHsgUXVldWVUaWNrZXQgfSBmcm9tICcuL3RpY2tldHMnO1xuXG5pbnRlcmZhY2UgUXVldWUge1xuICBzbmFwc2hvdDogeyB0aWNrZXRzOiByZWFkb25seSBRdWV1ZVRpY2tldFtdIH07XG4gIHNlbGY6IHsgaWQ6IHN0cmluZyB9O1xuICBvcGVuVGlja2V0PyhpZDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPjtcbn1cblxuZnVuY3Rpb24gZmluZChnZXRQbHVnaW46IChpZDogc3RyaW5nKSA9PiB1bmtub3duKTogUXVldWUgfCBudWxsIHtcbiAgY29uc3QgcSA9IGdldFBsdWdpbignY29yZS13b3JrLXF1ZXVlJykgYXMgUGFydGlhbDxRdWV1ZT4gfCBudWxsIHwgdW5kZWZpbmVkO1xuICByZXR1cm4gcSAmJiBBcnJheS5pc0FycmF5KHEuc25hcHNob3Q/LnRpY2tldHMpICYmIHR5cGVvZiBxLnNlbGY/LmlkID09PSAnc3RyaW5nJyA/IChxIGFzIFF1ZXVlKSA6IG51bGw7XG59XG5cbi8qKiBUaGUgdGlja2V0cyBhbmQgdGhlIHByb2plY3QgdGhleSBhcmUgc2VlbiBmcm9tLiBOdWxsIHdoZW4gdGhlIHF1ZXVlIGlzIG9mZiwgb3Igc2hhcGVkIGRpZmZlcmVudGx5LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlYWRRdWV1ZShnZXRQbHVnaW46IChpZDogc3RyaW5nKSA9PiB1bmtub3duKTogeyB0aWNrZXRzOiByZWFkb25seSBRdWV1ZVRpY2tldFtdOyBwcm9qZWN0OiBzdHJpbmcgfSB8IG51bGwge1xuICBjb25zdCBxID0gZmluZChnZXRQbHVnaW4pO1xuICByZXR1cm4gcSAmJiB7IHRpY2tldHM6IHEuc25hcHNob3QudGlja2V0cywgcHJvamVjdDogcS5zZWxmLmlkIH07XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBvcGVuVGlja2V0KGdldFBsdWdpbjogKGlkOiBzdHJpbmcpID0+IHVua25vd24sIGlkOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgY29uc3QgcXVldWUgPSBmaW5kKGdldFBsdWdpbik7XG4gIGlmICh0eXBlb2YgcXVldWU/Lm9wZW5UaWNrZXQgIT09ICdmdW5jdGlvbicpIHJldHVybiBmYWxzZTtcbiAgdHJ5IHtcbiAgICByZXR1cm4gISEoYXdhaXQgcXVldWUub3BlblRpY2tldChpZCkpO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZmFsc2U7XG4gIH1cbn1cbiIsICIvLyBXaGljaCB0aWNrZXRzIHBvaW50IGF0IGEgbm90ZS4gUHVyZS5cblxuZXhwb3J0IGludGVyZmFjZSBRdWV1ZVRpY2tldCB7XG4gIGlkOiBzdHJpbmc7XG4gIHRpdGxlOiBzdHJpbmc7XG4gIHN0YXR1czogc3RyaW5nO1xuICAvKiogVGhlIHByb2plY3QgaXQgaXMgd29ya2VkIGluOiBpdHMgYGRvY3NgIGFyZSBwYXRocyBvZiB0aGF0IHByb2plY3QuICovXG4gIHZhdWx0OiBzdHJpbmc7XG4gIGRvY3M/OiByZWFkb25seSBzdHJpbmdbXTtcbiAgLyoqIFRoZSBwcm9qZWN0J3MgZm9sZGVyIGl0IGlzIGZvciwgYXMgYSBwYXRoIGluc2lkZSBpdDsgYC5gIG9yIGFic2VudCBpcyB0aGUgcHJvamVjdCBmb2xkZXIgaXRzZWxmLiAqL1xuICBmb2xkZXI/OiBzdHJpbmc7XG4gIGNyZWF0ZWQ/OiBzdHJpbmc7XG4gIHJlc3VtZUF0Pzogc3RyaW5nO1xufVxuXG5leHBvcnQgdHlwZSBUb25lID0gJ2RlZmF1bHQnIHwgJ2FjY2VudCcgfCAnc3VjY2VzcycgfCAnd2FybmluZyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgTGlua2VkVGlja2V0IHtcbiAgaWQ6IHN0cmluZztcbiAgdGl0bGU6IHN0cmluZztcbiAgbGFuZTogc3RyaW5nO1xuICB0b25lOiBUb25lO1xufVxuXG4vKiogVGhlIGxhbmUgaW4gdGhlIHdvcmRzIHRoZSB3b3JrIHF1ZXVlJ3MgYm9hcmQgdXNlcy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBsYW5lKHQ6IFBpY2s8UXVldWVUaWNrZXQsICdzdGF0dXMnIHwgJ3Jlc3VtZUF0Jz4pOiB7IGxhbmU6IHN0cmluZzsgdG9uZTogVG9uZSB9IHtcbiAgc3dpdGNoICh0LnN0YXR1cykge1xuICAgIGNhc2UgJ2JhY2tsb2cnOiByZXR1cm4geyBsYW5lOiAnQmFja2xvZycsIHRvbmU6ICdkZWZhdWx0JyB9O1xuICAgIGNhc2UgJ3JlYWR5JzogY2FzZSAncHJlcGFyaW5nJzogY2FzZSAnZW5nLXJlYWR5JzogcmV0dXJuIHsgbGFuZTogJ1VwIG5leHQnLCB0b25lOiAnZGVmYXVsdCcgfTtcbiAgICBjYXNlICdkb2luZyc6IGNhc2UgJ3Rlc3RpbmcnOiByZXR1cm4geyBsYW5lOiAnV29ya2luZycsIHRvbmU6ICdhY2NlbnQnIH07XG4gICAgY2FzZSAncmV2aWV3JzogcmV0dXJuIHQucmVzdW1lQXQgPyB7IGxhbmU6ICdXb3JraW5nJywgdG9uZTogJ2FjY2VudCcgfSA6IHsgbGFuZTogJ05lZWRzIHlvdScsIHRvbmU6ICd3YXJuaW5nJyB9O1xuICAgIGNhc2UgJ2RvbmUnOiByZXR1cm4geyBsYW5lOiAnRG9uZScsIHRvbmU6ICdzdWNjZXNzJyB9O1xuICAgIGNhc2UgJ2Ryb3BwZWQnOiByZXR1cm4geyBsYW5lOiAnRHJvcHBlZCcsIHRvbmU6ICdkZWZhdWx0JyB9O1xuICAgIGRlZmF1bHQ6IHJldHVybiB7IGxhbmU6IHQuc3RhdHVzLCB0b25lOiAnZGVmYXVsdCcgfTtcbiAgfVxufVxuXG4vKipcbiAqIFRoZSBmaWxlIGEgdGlja2V0J3MgZG9jIHBhdGggbWVhbnMgaGVyZS4gQSB0aWNrZXQgZm9yIGEgZm9sZGVyIHRoYXQgaXMgaXRzIG93biByZXBvc2l0b3J5IGtlZXBzIHBhdGhzIGluc2lkZSB0aGF0XG4gKiByZXBvc2l0b3J5ICh3aXRoIG9yIHdpdGhvdXQgdGhlIGZvbGRlcidzIG5hbWUgaW4gZnJvbnQpLCBzbyB0aGF0IGZpbGUgaXMgdHJpZWQgZmlyc3QsIHRoZW4gdGhlIHByb2plY3QncyBvd24uXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkb2NGaWxlKGRvYzogc3RyaW5nLCBmb2xkZXI6IHN0cmluZyB8IHVuZGVmaW5lZCwgZXhpc3RzOiAocGF0aDogc3RyaW5nKSA9PiBib29sZWFuKTogc3RyaW5nIHtcbiAgY29uc3QgZGlyID0gZm9sZGVyPy5yZXBsYWNlKC9cXC8rJC8sICcnKTtcbiAgaWYgKCFkaXIgfHwgZGlyID09PSAnLicpIHJldHVybiBkb2M7XG4gIGNvbnN0IG5hbWUgPSBkaXIuc3BsaXQoJy8nKS5hdCgtMSkhO1xuICBjb25zdCBiYXJlID0gW2RpciwgbmFtZV0uZmlsdGVyKChwKSA9PiBkb2Muc3RhcnRzV2l0aChgJHtwfS9gKSkubWFwKChwKSA9PiBkb2Muc2xpY2UocC5sZW5ndGggKyAxKSk7XG4gIHJldHVybiBbZG9jLCAuLi5iYXJlXS5tYXAoKHApID0+IGAke2Rpcn0vJHtwfWApLmZpbmQoZXhpc3RzKSA/PyBkb2M7XG59XG5cbi8qKiBUaGUgcHJvamVjdCdzIHRpY2tldHMgd2hvc2UgZG9jcyBpbmNsdWRlIGBwYXRoYCwgbmV3ZXN0IGZpcnN0LiBBbm90aGVyIHByb2plY3QncyB0aWNrZXQgY2FuIG5hbWUgdGhlIHNhbWUgcGF0aDogaXQgaXMgbGVmdCBvdXQuICovXG5leHBvcnQgZnVuY3Rpb24gdGlja2V0c0Zvcih0aWNrZXRzOiByZWFkb25seSBRdWV1ZVRpY2tldFtdLCBwcm9qZWN0OiBzdHJpbmcsIHBhdGg6IHN0cmluZywgZXhpc3RzOiAocGF0aDogc3RyaW5nKSA9PiBib29sZWFuKTogTGlua2VkVGlja2V0W10ge1xuICByZXR1cm4gdGlja2V0c1xuICAgIC5maWx0ZXIoKHQpID0+IHQudmF1bHQgPT09IHByb2plY3QgJiYgISF0LmRvY3M/LnNvbWUoKGQpID0+IGRvY0ZpbGUoZCwgdC5mb2xkZXIsIGV4aXN0cykgPT09IHBhdGgpKVxuICAgIC5zb3J0KChhLCBiKSA9PiBTdHJpbmcoYi5jcmVhdGVkID8/ICcnKS5sb2NhbGVDb21wYXJlKFN0cmluZyhhLmNyZWF0ZWQgPz8gJycpKSB8fCBiLmlkLmxvY2FsZUNvbXBhcmUoYS5pZCwgdW5kZWZpbmVkLCB7IG51bWVyaWM6IHRydWUgfSkpXG4gICAgLm1hcCgodCkgPT4gKHsgaWQ6IHQuaWQsIHRpdGxlOiB0LnRpdGxlLCAuLi5sYW5lKHQpIH0pKTtcbn1cbiIsICIvLyBUaGUgXCJMaW5rZWQgZnJvbVwiIHBhbmUuIEl0IGhhcyBvbmUgc2NyZWVuLCB3aGljaCBmb2xsb3dzIHRoZSBub3RlIHlvdSBhcmUgaW4sIHNvIHRoZXJlIGlzIG5vdGhpbmcgZm9yIEJhY2sgdG8gd2Fsay5cbmltcG9ydCB7IEl0ZW1WaWV3LCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIHsgRm91bmQgfSBmcm9tICcuL2NvbGxlY3QnO1xuaW1wb3J0IHR5cGUgeyBQbGFjZSB9IGZyb20gJy4vbGlua3MnO1xuXG4vKiogSGVsZW5pdGUncyBvd24gYG9wZW5CYWNrbGlua3NgIG9wZW5zIHRoZSB2aWV3IG9mIHRoaXMgdHlwZS4gKi9cbmV4cG9ydCBjb25zdCBWSUVXX1RZUEUgPSAnYmFja2xpbmsnO1xuXG5leHBvcnQgaW50ZXJmYWNlIExpbmtlZEhvc3Qge1xuICAvKiogVGhlIG5vdGUgZm9sbG93ZWQsIG9yIG51bGwgd2hlbiBub25lIGhhcyBiZWVuIG9wZW5lZC4gKi9cbiAgbm90ZSgpOiB7IHBhdGg6IHN0cmluZzsgbmFtZTogc3RyaW5nIH0gfCBudWxsO1xuICBmb3VuZCgpOiBGb3VuZCB8IG51bGw7XG4gIG9wZW5UaWNrZXQoaWQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9wZW5BdChwYXRoOiBzdHJpbmcsIGF0OiBQbGFjZSwgZTogTW91c2VFdmVudCk6IFByb21pc2U8dm9pZD47XG4gIHNob3dNb3JlKCk6IHZvaWQ7XG4gIHJlZnJlc2goKTogdm9pZDtcbn1cblxuY29uc3QgZGF5ID0gKHRpbWU6IG51bWJlcik6IHN0cmluZyA9PiB7XG4gIGNvbnN0IGQgPSBuZXcgRGF0ZSh0aW1lKTtcbiAgY29uc3QgeWVhciA9IGQuZ2V0RnVsbFllYXIoKSA9PT0gbmV3IERhdGUoKS5nZXRGdWxsWWVhcigpID8gdW5kZWZpbmVkIDogJ251bWVyaWMnO1xuICByZXR1cm4gZC50b0xvY2FsZURhdGVTdHJpbmcodW5kZWZpbmVkLCB7IGRheTogJ251bWVyaWMnLCBtb250aDogJ3Nob3J0JywgeWVhciB9KTtcbn07XG5cbmV4cG9ydCBjbGFzcyBMaW5rZWRGcm9tVmlldyBleHRlbmRzIEl0ZW1WaWV3IHtcbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBob3N0OiBMaW5rZWRIb3N0KSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBWSUVXX1RZUEU7XG4gIH1cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ0xpbmtlZCBmcm9tJztcbiAgfVxuICBnZXRJY29uKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuICdsaW5rLTInO1xuICB9XG5cbiAgYXN5bmMgb25PcGVuKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuY29udGVudEVsLmFkZENsYXNzKCdsaW5rZWQtZnJvbS12aWV3Jyk7XG4gICAgdGhpcy5kcmF3KCk7XG4gICAgdGhpcy5ob3N0LnJlZnJlc2goKTtcbiAgfVxuXG4gIGRyYXcoKTogdm9pZCB7XG4gICAgY29uc3QgZWwgPSB0aGlzLmNvbnRlbnRFbDtcbiAgICBjb25zdCBzY3JvbGwgPSBlbC5zY3JvbGxUb3A7XG4gICAgLy8gV2hlcmUgdGhlIGtleWJvYXJkIHdhcywgc28gYSByZWRyYXcgZG9lcyBub3QgbG9zZSBpdHMgcGxhY2UuXG4gICAgY29uc3QgZm9jdXNhYmxlcyA9ICgpID0+IEFycmF5LmZyb20oZWwucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJy5oZWwtbGlzdC1yb3csIGJ1dHRvbicpKTtcbiAgICBjb25zdCBmb2N1c2VkID0gZm9jdXNhYmxlcygpLmluZGV4T2YoZWwub3duZXJEb2N1bWVudC5hY3RpdmVFbGVtZW50IGFzIEhUTUxFbGVtZW50KTtcbiAgICBlbC5lbXB0eSgpO1xuICAgIHRoaXMuYm9keShlbCk7XG4gICAgZWwuc2Nyb2xsVG9wID0gc2Nyb2xsO1xuICAgIGlmIChmb2N1c2VkID49IDApIHtcbiAgICAgIGNvbnN0IG5vdyA9IGZvY3VzYWJsZXMoKTtcbiAgICAgIG5vd1tNYXRoLm1pbihmb2N1c2VkLCBub3cubGVuZ3RoIC0gMSldPy5mb2N1cyh7IHByZXZlbnRTY3JvbGw6IHRydWUgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBib2R5KGVsOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5ob3N0Lm5vdGUoKSkgcmV0dXJuIHZvaWQgdWkuZW1wdHlTdGF0ZShlbCwgJ09wZW4gYSBub3RlIHRvIHNlZSB3aGF0IGxpbmtzIHRvIGl0LicpO1xuICAgIGNvbnN0IGZvdW5kID0gdGhpcy5ob3N0LmZvdW5kKCk7XG4gICAgaWYgKCFmb3VuZCkgcmV0dXJuO1xuICAgIGNvbnN0IHsgdGlja2V0cywgbm90ZXMsIHNlc3Npb25zLCBzZXNzaW9uQ291bnQgfSA9IGZvdW5kO1xuICAgIGlmICghdGlja2V0cz8ubGVuZ3RoICYmICFub3Rlcy5sZW5ndGggJiYgIXNlc3Npb25Db3VudCkgcmV0dXJuIHZvaWQgdWkuZW1wdHlTdGF0ZShlbCwgJ05vdGhpbmcgbGlua3MgdG8gdGhpcyBub3RlIHlldC4nKTtcblxuICAgIGlmICh0aWNrZXRzPy5sZW5ndGgpIHtcbiAgICAgIHRoaXMuaGVhZGluZyhlbCwgJ1RpY2tldHMnLCAndGlja2V0JywgdGlja2V0cy5sZW5ndGgpO1xuICAgICAgZm9yIChjb25zdCB0IG9mIHRpY2tldHMpIHtcbiAgICAgICAgY29uc3Qgcm93ID0gdWkubGlzdFJvdyhlbCwgeyB0aXRsZTogdC50aXRsZSwgc3ViOiB0LmlkLCBzdGF0dXM6IHsgdGV4dDogdC5sYW5lLCB0b25lOiB0LnRvbmUgfSwgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLmhvc3Qub3BlblRpY2tldCh0LmlkKSB9KTtcbiAgICAgICAgcm93LnRpdGxlID0gdC50aXRsZTtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKG5vdGVzLmxlbmd0aCkge1xuICAgICAgdGhpcy5oZWFkaW5nKGVsLCAnTm90ZXMnLCAnZmlsZS10ZXh0Jywgbm90ZXMubGVuZ3RoKTtcbiAgICAgIGZvciAoY29uc3QgbiBvZiBub3Rlcykge1xuICAgICAgICBjb25zdCByb3cgPSB1aS5saXN0Um93KGVsLCB7IHRpdGxlOiBuLm5hbWUsIHN1Yjogbi50ZXh0IHx8IHVuZGVmaW5lZCwgb25DbGljazogKGUpID0+IHZvaWQgdGhpcy5ob3N0Lm9wZW5BdChuLnBhdGgsIG4uYXQsIGUpIH0pO1xuICAgICAgICByb3cudGl0bGUgPSBuLnRleHQgPyBgJHtuLnBhdGh9XFxuJHtuLnRleHR9YCA6IG4ucGF0aDtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKHNlc3Npb25Db3VudCkge1xuICAgICAgdGhpcy5oZWFkaW5nKGVsLCAnU2Vzc2lvbnMnLCAnbWVzc2FnZXMtc3F1YXJlJywgc2Vzc2lvbkNvdW50KTtcbiAgICAgIGZvciAoY29uc3QgcyBvZiBzZXNzaW9ucykge1xuICAgICAgICBjb25zdCByb3cgPSB1aS5saXN0Um93KGVsLCB7IHRpdGxlOiBzLm5hbWUsIG1ldGE6IGRheShzLnRpbWUpLCBzdWI6IHMudGV4dCB8fCB1bmRlZmluZWQsIG9uQ2xpY2s6IChlKSA9PiB2b2lkIHRoaXMuaG9zdC5vcGVuQXQocy5wYXRoLCBzLmF0LCBlKSB9KTtcbiAgICAgICAgcm93LnRpdGxlID0gcy50ZXh0ID8gYCR7cy5uYW1lfVxcbiR7cy50ZXh0fWAgOiBzLm5hbWU7XG4gICAgICB9XG4gICAgICBjb25zdCBsZWZ0ID0gc2Vzc2lvbkNvdW50IC0gc2Vzc2lvbnMubGVuZ3RoO1xuICAgICAgaWYgKGxlZnQgPiAwKSB1aS5idXR0b24oZWwsIHsgdGV4dDogYCR7bGVmdH0gb2xkZXJgLCBpY29uOiAnY2hldnJvbi1kb3duJywgb25DbGljazogKCkgPT4gdGhpcy5ob3N0LnNob3dNb3JlKCkgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBoZWFkaW5nKGVsOiBIVE1MRWxlbWVudCwgdGl0bGU6IHN0cmluZywgaWNvbjogc3RyaW5nLCBjb3VudDogbnVtYmVyKTogdm9pZCB7XG4gICAgdWkuc2VjdGlvbkhlYWRpbmcoZWwsIHsgdGl0bGUsIGljb24sIGV4dHJhOiBTdHJpbmcoY291bnQpLCBsZXZlbDogMyB9KTtcbiAgfVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQ0EsSUFBQUEsbUJBQW9FO0FBQ3BFLElBQUFDLG1CQUFtQjs7O0FDRG5CLHNCQUFnQzs7O0FDZ0N6QixJQUFNLFdBQVcsQ0FBQyxTQUF5QixLQUFLLE1BQU0sR0FBRyxFQUFFLEdBQUcsRUFBRSxFQUFHLFFBQVEsVUFBVSxFQUFFO0FBRXZGLElBQU0sWUFBWSxDQUFDLE1BQXFELEVBQUUsS0FBSyxXQUFXLFFBQVEsS0FBSyxFQUFFLGFBQWEsYUFBYTtBQUduSSxTQUFTLE9BQU8sTUFBK0I7QUFDcEQsUUFBTSxRQUFRLG9CQUFJLElBQWdDO0FBQ2xELGFBQVcsS0FBSyxNQUFNO0FBQ3BCLFVBQU0sSUFBSSxFQUFFO0FBQ1osUUFBSSxDQUFDLEtBQUssTUFBTSxJQUFJLEVBQUUsTUFBTSxJQUFJLEVBQUc7QUFDbkMsVUFBTSxJQUFJLEVBQUUsTUFBTSxNQUFNLEVBQUUsTUFBTSxFQUFFLE1BQU0sTUFBTSxLQUFLLEVBQUUsTUFBTSxLQUFLLEtBQUssRUFBRSxJQUFJLFNBQVMsRUFBRSxNQUFNLE9BQU8sRUFBRSxJQUFJLE1BQU0sRUFBRSxNQUFNLElBQUksQ0FBQztBQUFBLEVBQzlIO0FBQ0EsUUFBTSxNQUFlLENBQUMsR0FBRyxNQUFNLE9BQU8sQ0FBQyxFQUFFLEtBQUssQ0FBQyxHQUFHLE1BQU0sRUFBRyxPQUFPLEVBQUcsSUFBSTtBQUN6RSxTQUFPLElBQUksU0FBUyxNQUFNLENBQUMsSUFBSTtBQUNqQztBQUdPLFNBQVMsS0FBSyxTQUE0QixNQUE0RDtBQUMzRyxRQUFNLFFBQW1CLENBQUM7QUFDMUIsUUFBTSxXQUF5QixDQUFDO0FBQ2hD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
