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
  default: () => FinishedPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian3 = require("obsidian");
var import_helenite2 = require("helenite");

// src/daily.ts
var import_obsidian = require("obsidian");

// src/note.ts
var escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var names = (text, id) => new RegExp(`(?<![A-Za-z0-9_-])${escapeRe(id)}(?![A-Za-z0-9_-])`).test(text);
var plain = (s) => s.replace(/\s+/g, " ").trim().replace(/[[<]|%(?=%)/g, "\\$&").replace(/(^|\s)#(?=\S)/g, "$1\\#");
var HEADING = /^(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/;
function headings(lines) {
  let fence = "";
  let frontmatter = lines[0]?.trimEnd() === "---";
  return lines.map((raw, i) => {
    const none = { level: 0, text: "" };
    const line = raw.trimEnd();
    if (frontmatter) {
      if (i > 0 && line === "---") frontmatter = false;
      return none;
    }
    const mark = /^\s{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      if (mark && mark[0] === fence[0] && mark.length >= fence.length) fence = "";
      return none;
    }
    if (mark) {
      fence = mark;
      return none;
    }
    const h = HEADING.exec(line);
    return h ? { level: h[1].length, text: h[2] } : none;
  });
}
function lastFilled(lines, from, to) {
  let end = to;
  while (end > from && !lines[end - 1].trim()) end--;
  return end;
}
function addFinished(text, groups) {
  const seen = /* @__PURE__ */ new Set();
  const fresh = groups.map((g) => ({ project: plain(g.project), tickets: g.tickets.filter((t) => !seen.has(t.id) && (seen.add(t.id), !names(text, t.id))) })).filter((g) => g.tickets.length);
  const added = fresh.reduce((n, g) => n + g.tickets.length, 0);
  if (!added) return { text, added };
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text ? text.split(/\r?\n/) : [];
  const heads = headings(lines);
  const at = heads.findIndex((h) => h.level > 0 && h.text.toLowerCase() === "finished");
  const item = (t, indent) => `${indent}- ${t.id} ${plain(t.title)}`.trimEnd();
  const block = (g) => [`- **${g.project}**`, ...g.tickets.map((t) => item(t, "	"))];
  if (at < 0) {
    const end2 = lastFilled(lines, 0, lines.length);
    const section = [...end2 ? [""] : [], "## Finished", "", ...fresh.flatMap(block)];
    lines.splice(end2, lines.length - end2, ...section, "");
    return { text: lines.join(eol), added };
  }
  let end = heads.findIndex((h, i) => i > at && h.level > 0 && h.level <= heads[at].level);
  if (end < 0) end = lines.length;
  const rest = [];
  for (const g of fresh) {
    const from = lines.findIndex((l, i) => i > at && i < end && l.trimEnd() === `- **${g.project}**`);
    if (from < 0) {
      rest.push(g);
      continue;
    }
    let to = from + 1;
    while (to < end && /^[ \t]+\S/.test(lines[to])) to++;
    const indent = to > from + 1 ? /^[ \t]+/.exec(lines[from + 1])[0] : "	";
    const items = g.tickets.map((t) => item(t, indent));
    lines.splice(to, 0, ...items);
    end += items.length;
  }
  if (rest.length) {
    const tail = lastFilled(lines, at + 1, end);
    const gap = tail === at + 1 ? [""] : [];
    const after = tail === end && end < lines.length ? [""] : [];
    lines.splice(tail, 0, ...gap, ...rest.flatMap(block), ...after);
  }
  return { text: lines.join(eol), added };
}

// src/daily.ts
function dailyNotes(app) {
  const d = app.internalPlugins?.getEnabledPluginById?.("daily-notes");
  return typeof d?.createDailyNote === "function" ? d : null;
}
async function addToDaily(app, daily, day, groups) {
  const note = await daily.createDailyNote((0, import_obsidian.moment)(day, "YYYY-MM-DD"));
  for (const leaf of app.workspace.getLeavesOfType("markdown")) {
    const view = leaf.view;
    if (view.file?.path === note.path) await view.save?.();
  }
  let added = 0;
  await app.vault.process(note, (text) => {
    const next = addFinished(text, groups);
    added = next.added;
    return next.text;
  });
  return { added, path: note.path };
}

// src/days.ts
var pad = (n) => String(n).padStart(2, "0");
var dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function finishedByDay(tickets, only) {
  const done = tickets.filter((t) => t.status === "done" && (only === void 0 || t.vault === only)).map((t) => ({ t, at: Date.parse(t.closed ?? "") })).filter((x) => Number.isFinite(x.at)).sort((a, b) => b.at - a.at);
  const days = /* @__PURE__ */ new Map();
  for (const { t, at } of done) {
    const key = dayKey(new Date(at));
    let groups = days.get(key);
    if (!groups) days.set(key, groups = []);
    let group = groups.find((g) => g.vault === t.vault);
    if (!group) groups.push(group = { vault: t.vault, tickets: [] });
    group.tickets.push({ id: t.id, title: t.title, at });
  }
  return days;
}
var countOf = (groups) => (groups ?? []).reduce((n, g) => n + g.tickets.length, 0);

// src/queue.ts
function find(getPlugin) {
  const q = getPlugin("core-work-queue");
  return q && Array.isArray(q.snapshot?.tickets) ? q : null;
}
function readQueue(getPlugin) {
  const q = find(getPlugin);
  if (!q) return null;
  let here = null;
  try {
    here = q.vaultId?.();
  } catch {
  }
  const tickets = Array.isArray(q.snapshot.all) ? q.snapshot.all : q.snapshot.tickets;
  return { tickets, here: typeof here === "string" && here ? here : null };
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

// src/view.ts
var import_obsidian2 = require("obsidian");
var import_helenite = require("helenite");
var VIEW_TYPE = "finished";
var readState = (s) => ({
  ...typeof s?.month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s.month) ? { month: s.month } : {},
  ...typeof s?.day === "string" && /^\d{4}-\d\d-\d\d$/.test(s.day) ? { day: s.day } : {},
  ...s?.scope === "this" ? { scope: "this" } : {}
});
var dateOf = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d ?? 1);
};
var FinishedView = class extends import_obsidian2.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
  }
  host;
  state = {};
  parts = null;
  listed = "";
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "Finished";
  }
  getIcon() {
    return "calendar-check";
  }
  getState() {
    return { ...this.state };
  }
  async setState(state, result) {
    this.state = readState(state);
    this.draw();
    result.history = true;
    await super.setState(state, result);
  }
  async onOpen() {
    this.contentEl.empty();
    this.contentEl.addClass("finished-view");
    const top = this.contentEl.createDiv({ cls: "finished-top" });
    const cols = this.contentEl.createDiv({ cls: "finished-cols" });
    this.parts = { top, cols, month: cols.createDiv({ cls: "finished-month" }), list: cols.createDiv({ cls: "finished-list" }) };
    this.listed = "";
    this.draw();
  }
  async onClose() {
    this.parts = null;
  }
  go(state) {
    void this.leaf.setViewState({ type: VIEW_TYPE, state: { ...state } });
  }
  draw() {
    const parts = this.parts;
    if (!parts) return;
    const { top, cols, month: grid, list } = parts;
    const queue = this.host.queue();
    const today = dayKey(/* @__PURE__ */ new Date());
    const month = this.state.month ?? today.slice(0, 7);
    const here = queue?.here ?? null;
    const only = this.state.scope === "this" && here ? here : void 0;
    const days = finishedByDay(queue?.tickets ?? [], only);
    const inMonth = [...days.keys()].filter((d) => d.startsWith(month)).sort();
    const day = this.state.day?.startsWith(month) ? this.state.day : today.startsWith(month) ? today : inMonth[inMonth.length - 1];
    const active = this.contentEl.ownerDocument.activeElement;
    const focus = active && this.contentEl.contains(active) ? focusKey(active) : null;
    const scroll = { cols: cols.scrollTop, list: list.scrollTop };
    top.empty();
    grid.empty();
    list.empty();
    cols.toggleClass("is-off", !queue);
    if (!queue) {
      import_helenite.ui.emptyState(list, "Finished needs the Work queue plugin. Turn it on in Settings.");
      return;
    }
    this.drawTop(top, month, here);
    import_helenite.ui.monthGrid(grid, {
      month: dateOf(month),
      picked: day,
      oneLine: true,
      max: 1,
      events: (d) => {
        const n = countOf(days.get(d));
        if (!n) return [];
        return [{ title: String(n), tooltip: `${n} finished`, onClick: () => this.go({ ...this.state, month, day: d }) }];
      }
    });
    markPicked(grid, day);
    if (day) this.drawDay(list, day, days.get(day) ?? []);
    const listed = `${day} ${only ?? ""}`;
    list.scrollTop = listed === this.listed ? scroll.list : 0;
    cols.scrollTop = scroll.cols;
    this.listed = listed;
    if (focus) Array.from(this.contentEl.querySelectorAll(FOCUSABLE)).find((el) => focusKey(el) === focus)?.focus({ preventScroll: true });
  }
  drawTop(top, month, here) {
    const others = here && this.host.queue().tickets.some((t) => t.status === "done" && t.vault !== here);
    if (here && (others || this.state.scope === "this")) {
      import_helenite.ui.projectFilter(top, {
        project: this.host.hereName(),
        value: this.state.scope ?? "all",
        onChange: (v) => this.go({ ...this.state, scope: v === "this" ? "this" : void 0 })
      });
    }
    const nav = top.createDiv({ cls: "finished-nav" });
    const first = dateOf(month);
    const step = (n) => {
      const to = dayKey(new Date(first.getFullYear(), first.getMonth() + n, 1)).slice(0, 7);
      this.go({ month: to, scope: this.state.scope });
    };
    import_helenite.ui.button(nav, { variant: "icon", icon: "chevron-left", label: "Previous month", onClick: () => step(-1) });
    nav.createEl("b", { cls: "finished-month-name", text: first.toLocaleDateString(void 0, { month: "long", year: "numeric" }) });
    import_helenite.ui.button(nav, { variant: "icon", icon: "chevron-right", label: "Next month", onClick: () => step(1) });
  }
  drawDay(list, day, groups) {
    const count = countOf(groups);
    const title = dateOf(day).toLocaleDateString(void 0, { weekday: "short", day: "numeric", month: "long" });
    const head = import_helenite.ui.sectionHeading(list, { title, extra: count ? `${count} finished` : void 0 });
    if (count && this.host.canAddToDaily()) {
      import_helenite.ui.button(head.actions, { variant: "icon", icon: "calendar-plus", label: "Add to the daily note", onClick: () => void this.host.addToDaily(day, groups) });
    }
    if (!count) return void import_helenite.ui.emptyState(list, "Nothing was finished on this day.");
    for (const group of groups) {
      import_helenite.ui.sectionHeading(list, { title: this.host.projectName(group.vault), extra: String(group.tickets.length), level: 3 });
      for (const t of group.tickets) {
        const time = new Date(t.at).toLocaleTimeString(void 0, { hour: "2-digit", minute: "2-digit" });
        import_helenite.ui.listRow(list, { title: t.title, meta: time, sub: t.id, tooltip: t.title, onClick: () => void this.host.openTicket(t.id) });
      }
    }
  }
};
var FOCUSABLE = "button, a[href], [tabindex]";
function focusKey(el) {
  const day = el.closest("[data-day]")?.dataset.day;
  return day ?? `${el.getAttribute("aria-label") ?? ""}|${el.textContent ?? ""}`;
}
function markPicked(parent, day) {
  const grid = parent.querySelector(".hel-month");
  grid?.classList.add("is-one-line");
  const cell = day ? grid?.querySelector(`[data-day="${day}"]`) : null;
  cell?.classList.add("is-picked");
  cell?.querySelector("a")?.setAttribute("aria-current", "true");
}

// src/main.ts
var FinishedPlugin = class extends import_obsidian3.Plugin {
  names = /* @__PURE__ */ new Map();
  /** Project ids already looked up, so an unknown one is not asked for again and again. */
  asked = /* @__PURE__ */ new Set();
  drawn = "";
  adding = false;
  async onload() {
    this.registerView(VIEW_TYPE, (leaf) => new FinishedView(leaf, this));
    this.addCommand({ id: "open", name: "Show", icon: "calendar-check", callback: () => void this.openView() });
    this.addCommand({ id: "open-right", name: "Show in right sidebar", icon: "calendar-check", callback: () => void this.openView(true) });
    this.registerEvent(this.app.workspace.on("work-queue:changed", () => this.refresh()));
    this.registerInterval(window.setInterval(() => this.refresh(), 5e3));
    this.app.workspace.onLayoutReady(() => this.refresh());
  }
  plugin(id) {
    return this.app.plugins?.getPlugin?.(id);
  }
  queue() {
    const queue = readQueue((id) => this.plugin(id));
    if (queue?.tickets.some((t) => !this.asked.has(t.vault))) {
      for (const t of queue.tickets) this.asked.add(t.vault);
      void this.readNames();
    }
    return queue;
  }
  async readNames() {
    const api = window.helenite?.vaults;
    const list = await Promise.resolve(api?.list?.()).catch(() => null);
    for (const v of list ?? []) if (v.id && v.name) this.names.set(v.id, v.name);
    this.refresh();
  }
  projectName(id) {
    return this.names.get(id) ?? (id === this.queue()?.here ? this.hereName() : id);
  }
  hereName() {
    return this.app.vault.getName();
  }
  canAddToDaily() {
    return !!dailyNotes(this.app);
  }
  /** Redraws the open views when what they show has changed. */
  refresh() {
    if (!this.app.workspace.getLeavesOfType(VIEW_TYPE).length) return;
    const queue = this.queue();
    const done = queue?.tickets.filter((t) => t.status === "done").map((t) => [t.id, t.title, t.closed, t.vault]);
    const now = JSON.stringify([queue?.here, done, [...this.names], this.canAddToDaily(), dayKey(/* @__PURE__ */ new Date())]);
    if (now === this.drawn) return;
    this.drawn = now;
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof FinishedView) leaf.view.draw();
  }
  async addToDaily(day, groups) {
    const daily = dailyNotes(this.app);
    if (!daily || this.adding) return;
    this.adding = true;
    try {
      const list = groups.map((g) => ({ project: this.projectName(g.vault), tickets: g.tickets }));
      const { added, path } = await addToDaily(this.app, daily, day, list);
      const note = path.replace(/\.md$/, "");
      import_helenite2.ui.notice(added ? `Added ${added} ${added === 1 ? "ticket" : "tickets"} to ${note}.` : `${note} already names them all.`, { kind: "success" });
    } catch (e) {
      import_helenite2.ui.notice(`Could not add to the daily note: ${e instanceof Error ? e.message : String(e)}`, { kind: "error" });
    } finally {
      this.adding = false;
    }
  }
  async openTicket(id) {
    if (!await openTicket((p) => this.plugin(p), id)) import_helenite2.ui.notice(`Could not open ${id} in the work queue.`, { kind: "error" });
  }
  async openView(right = false) {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(VIEW_TYPE).find((l) => !right || l.getRoot() === workspace.rightSplit);
    const leaf = existing ?? (right ? workspace.getRightLeaf(false) : workspace.getLeaf("tab"));
    if (!leaf) return;
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await workspace.revealLeaf(leaf);
    this.refresh();
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2RhaWx5LnRzIiwgIi4uL3NyYy9ub3RlLnRzIiwgIi4uL3NyYy9kYXlzLnRzIiwgIi4uL3NyYy9xdWV1ZS50cyIsICIuLi9zcmMvdmlldy50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gRmluaXNoZWQ6IGEgY2FsZW5kYXIgb2YgdGhlIHRpY2tldHMgeW91ciBhZ2VudHMgZmluaXNoZWQsIGFuZCBhIGRheSdzIGxpc3QgaW4gaXRzIGRhaWx5IG5vdGUuXG5pbXBvcnQgeyBQbHVnaW4sIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgYWRkVG9EYWlseSwgZGFpbHlOb3RlcyB9IGZyb20gJy4vZGFpbHknO1xuaW1wb3J0IHsgZGF5S2V5LCB0eXBlIFByb2plY3RHcm91cCB9IGZyb20gJy4vZGF5cyc7XG5pbXBvcnQgeyBvcGVuVGlja2V0LCByZWFkUXVldWUgfSBmcm9tICcuL3F1ZXVlJztcbmltcG9ydCB7IEZpbmlzaGVkVmlldywgVklFV19UWVBFLCB0eXBlIEZpbmlzaGVkSG9zdCB9IGZyb20gJy4vdmlldyc7XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIEZpbmlzaGVkUGx1Z2luIGV4dGVuZHMgUGx1Z2luIGltcGxlbWVudHMgRmluaXNoZWRIb3N0IHtcbiAgcHJpdmF0ZSBuYW1lcyA9IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCk7XG4gIC8qKiBQcm9qZWN0IGlkcyBhbHJlYWR5IGxvb2tlZCB1cCwgc28gYW4gdW5rbm93biBvbmUgaXMgbm90IGFza2VkIGZvciBhZ2FpbiBhbmQgYWdhaW4uICovXG4gIHByaXZhdGUgYXNrZWQgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgcHJpdmF0ZSBkcmF3biA9ICcnO1xuICBwcml2YXRlIGFkZGluZyA9IGZhbHNlO1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnJlZ2lzdGVyVmlldyhWSUVXX1RZUEUsIChsZWFmOiBXb3Jrc3BhY2VMZWFmKSA9PiBuZXcgRmluaXNoZWRWaWV3KGxlYWYsIHRoaXMpKTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4nLCBuYW1lOiAnU2hvdycsIGljb246ICdjYWxlbmRhci1jaGVjaycsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMub3BlblZpZXcoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4tcmlnaHQnLCBuYW1lOiAnU2hvdyBpbiByaWdodCBzaWRlYmFyJywgaWNvbjogJ2NhbGVuZGFyLWNoZWNrJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldyh0cnVlKSB9KTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQoKHRoaXMuYXBwLndvcmtzcGFjZSBhcyBhbnkpLm9uKCd3b3JrLXF1ZXVlOmNoYW5nZWQnLCAoKSA9PiB0aGlzLnJlZnJlc2goKSkpO1xuICAgIC8vIFRoZSBxdWV1ZSBvciBEYWlseSBub3RlcyB0dXJuZWQgb24gb3Igb2ZmIHNheXMgbm90aGluZywgYW5kIG1pZG5pZ2h0IG1vdmVzIHRvZGF5LlxuICAgIHRoaXMucmVnaXN0ZXJJbnRlcnZhbCh3aW5kb3cuc2V0SW50ZXJ2YWwoKCkgPT4gdGhpcy5yZWZyZXNoKCksIDUwMDApKTtcbiAgICB0aGlzLmFwcC53b3Jrc3BhY2Uub25MYXlvdXRSZWFkeSgoKSA9PiB0aGlzLnJlZnJlc2goKSk7XG4gIH1cblxuICBwcml2YXRlIHBsdWdpbihpZDogc3RyaW5nKTogdW5rbm93biB7XG4gICAgcmV0dXJuICh0aGlzLmFwcCBhcyBhbnkpLnBsdWdpbnM/LmdldFBsdWdpbj8uKGlkKTtcbiAgfVxuXG4gIHF1ZXVlKCkge1xuICAgIGNvbnN0IHF1ZXVlID0gcmVhZFF1ZXVlKChpZCkgPT4gdGhpcy5wbHVnaW4oaWQpKTtcbiAgICBpZiAocXVldWU/LnRpY2tldHMuc29tZSgodCkgPT4gIXRoaXMuYXNrZWQuaGFzKHQudmF1bHQpKSkge1xuICAgICAgZm9yIChjb25zdCB0IG9mIHF1ZXVlLnRpY2tldHMpIHRoaXMuYXNrZWQuYWRkKHQudmF1bHQpO1xuICAgICAgdm9pZCB0aGlzLnJlYWROYW1lcygpO1xuICAgIH1cbiAgICByZXR1cm4gcXVldWU7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHJlYWROYW1lcygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBhcGkgPSAod2luZG93IGFzIHVua25vd24gYXMgeyBoZWxlbml0ZT86IHsgdmF1bHRzPzogeyBsaXN0PygpOiBQcm9taXNlPHsgaWQ/OiBzdHJpbmc7IG5hbWU/OiBzdHJpbmcgfVtdPiB9IH0gfSkuaGVsZW5pdGU/LnZhdWx0cztcbiAgICBjb25zdCBsaXN0ID0gYXdhaXQgUHJvbWlzZS5yZXNvbHZlKGFwaT8ubGlzdD8uKCkpLmNhdGNoKCgpID0+IG51bGwpO1xuICAgIGZvciAoY29uc3QgdiBvZiBsaXN0ID8/IFtdKSBpZiAodi5pZCAmJiB2Lm5hbWUpIHRoaXMubmFtZXMuc2V0KHYuaWQsIHYubmFtZSk7XG4gICAgdGhpcy5yZWZyZXNoKCk7XG4gIH1cblxuICBwcm9qZWN0TmFtZShpZDogc3RyaW5nKTogc3RyaW5nIHtcbiAgICByZXR1cm4gdGhpcy5uYW1lcy5nZXQoaWQpID8/IChpZCA9PT0gdGhpcy5xdWV1ZSgpPy5oZXJlID8gdGhpcy5oZXJlTmFtZSgpIDogaWQpO1xuICB9XG5cbiAgaGVyZU5hbWUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gdGhpcy5hcHAudmF1bHQuZ2V0TmFtZSgpO1xuICB9XG5cbiAgY2FuQWRkVG9EYWlseSgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gISFkYWlseU5vdGVzKHRoaXMuYXBwKTtcbiAgfVxuXG4gIC8qKiBSZWRyYXdzIHRoZSBvcGVuIHZpZXdzIHdoZW4gd2hhdCB0aGV5IHNob3cgaGFzIGNoYW5nZWQuICovXG4gIHJlZnJlc2goKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfVFlQRSkubGVuZ3RoKSByZXR1cm47XG4gICAgY29uc3QgcXVldWUgPSB0aGlzLnF1ZXVlKCk7XG4gICAgY29uc3QgZG9uZSA9IHF1ZXVlPy50aWNrZXRzLmZpbHRlcigodCkgPT4gdC5zdGF0dXMgPT09ICdkb25lJykubWFwKCh0KSA9PiBbdC5pZCwgdC50aXRsZSwgdC5jbG9zZWQsIHQudmF1bHRdKTtcbiAgICBjb25zdCBub3cgPSBKU09OLnN0cmluZ2lmeShbcXVldWU/LmhlcmUsIGRvbmUsIFsuLi50aGlzLm5hbWVzXSwgdGhpcy5jYW5BZGRUb0RhaWx5KCksIGRheUtleShuZXcgRGF0ZSgpKV0pO1xuICAgIGlmIChub3cgPT09IHRoaXMuZHJhd24pIHJldHVybjtcbiAgICB0aGlzLmRyYXduID0gbm93O1xuICAgIGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfVFlQRSkpIGlmIChsZWFmLnZpZXcgaW5zdGFuY2VvZiBGaW5pc2hlZFZpZXcpIGxlYWYudmlldy5kcmF3KCk7XG4gIH1cblxuICBhc3luYyBhZGRUb0RhaWx5KGRheTogc3RyaW5nLCBncm91cHM6IFByb2plY3RHcm91cFtdKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZGFpbHkgPSBkYWlseU5vdGVzKHRoaXMuYXBwKTtcbiAgICBpZiAoIWRhaWx5IHx8IHRoaXMuYWRkaW5nKSByZXR1cm47XG4gICAgdGhpcy5hZGRpbmcgPSB0cnVlO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBsaXN0ID0gZ3JvdXBzLm1hcCgoZykgPT4gKHsgcHJvamVjdDogdGhpcy5wcm9qZWN0TmFtZShnLnZhdWx0KSwgdGlja2V0czogZy50aWNrZXRzIH0pKTtcbiAgICAgIGNvbnN0IHsgYWRkZWQsIHBhdGggfSA9IGF3YWl0IGFkZFRvRGFpbHkodGhpcy5hcHAsIGRhaWx5LCBkYXksIGxpc3QpO1xuICAgICAgY29uc3Qgbm90ZSA9IHBhdGgucmVwbGFjZSgvXFwubWQkLywgJycpO1xuICAgICAgdWkubm90aWNlKGFkZGVkID8gYEFkZGVkICR7YWRkZWR9ICR7YWRkZWQgPT09IDEgPyAndGlja2V0JyA6ICd0aWNrZXRzJ30gdG8gJHtub3RlfS5gIDogYCR7bm90ZX0gYWxyZWFkeSBuYW1lcyB0aGVtIGFsbC5gLCB7IGtpbmQ6ICdzdWNjZXNzJyB9KTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICB1aS5ub3RpY2UoYENvdWxkIG5vdCBhZGQgdG8gdGhlIGRhaWx5IG5vdGU6ICR7ZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpfWAsIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgICB9IGZpbmFsbHkge1xuICAgICAgdGhpcy5hZGRpbmcgPSBmYWxzZTtcbiAgICB9XG4gIH1cblxuICBhc3luYyBvcGVuVGlja2V0KGlkOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoIShhd2FpdCBvcGVuVGlja2V0KChwKSA9PiB0aGlzLnBsdWdpbihwKSwgaWQpKSkgdWkubm90aWNlKGBDb3VsZCBub3Qgb3BlbiAke2lkfSBpbiB0aGUgd29yayBxdWV1ZS5gLCB7IGtpbmQ6ICdlcnJvcicgfSk7XG4gIH1cblxuICBhc3luYyBvcGVuVmlldyhyaWdodCA9IGZhbHNlKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgeyB3b3Jrc3BhY2UgfSA9IHRoaXMuYXBwO1xuICAgIGNvbnN0IGV4aXN0aW5nID0gd29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpLmZpbmQoKGwpID0+ICFyaWdodCB8fCBsLmdldFJvb3QoKSA9PT0gd29ya3NwYWNlLnJpZ2h0U3BsaXQpO1xuICAgIGNvbnN0IGxlYWYgPSBleGlzdGluZyA/PyAocmlnaHQgPyB3b3Jrc3BhY2UuZ2V0UmlnaHRMZWFmKGZhbHNlKSA6IHdvcmtzcGFjZS5nZXRMZWFmKCd0YWInKSk7XG4gICAgaWYgKCFsZWFmKSByZXR1cm47XG4gICAgaWYgKCFleGlzdGluZykgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1RZUEUsIGFjdGl2ZTogdHJ1ZSB9KTtcbiAgICBhd2FpdCB3b3Jrc3BhY2UucmV2ZWFsTGVhZihsZWFmKTtcbiAgICB0aGlzLnJlZnJlc2goKTtcbiAgfVxufVxuIiwgIi8vIFB1dHMgYSBkYXkncyBsaXN0IGluIHRoYXQgZGF5J3MgZGFpbHkgbm90ZSwgbWFkZSBieSB0aGUgRGFpbHkgbm90ZXMgcGx1Z2luIHNvIHlvdXIgZm9sZGVyLCBmb3JtYXQgYW5kIHRlbXBsYXRlIGFwcGx5LlxuaW1wb3J0IHsgbW9tZW50LCB0eXBlIEFwcCwgdHlwZSBURmlsZSB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IGFkZEZpbmlzaGVkLCB0eXBlIE5vdGVHcm91cCB9IGZyb20gJy4vbm90ZSc7XG5cbmludGVyZmFjZSBEYWlseU5vdGVzIHtcbiAgY3JlYXRlRGFpbHlOb3RlKGRhdGU6IHVua25vd24pOiBQcm9taXNlPFRGaWxlPjtcbn1cblxuLyoqIE51bGwgd2hlbiBEYWlseSBub3RlcyBpcyBvZmYuICovXG5leHBvcnQgZnVuY3Rpb24gZGFpbHlOb3RlcyhhcHA6IEFwcCk6IERhaWx5Tm90ZXMgfCBudWxsIHtcbiAgY29uc3QgZCA9IChhcHAgYXMgYW55KS5pbnRlcm5hbFBsdWdpbnM/LmdldEVuYWJsZWRQbHVnaW5CeUlkPy4oJ2RhaWx5LW5vdGVzJykgYXMgUGFydGlhbDxEYWlseU5vdGVzPiB8IG51bGwgfCB1bmRlZmluZWQ7XG4gIHJldHVybiB0eXBlb2YgZD8uY3JlYXRlRGFpbHlOb3RlID09PSAnZnVuY3Rpb24nID8gKGQgYXMgRGFpbHlOb3RlcykgOiBudWxsO1xufVxuXG4vKiogUmV0dXJucyBob3cgbWFueSB0aWNrZXRzIHRoZSBub3RlIGRpZCBub3QgbmFtZSB5ZXQsIGFuZCBpdHMgcGF0aC4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBhZGRUb0RhaWx5KGFwcDogQXBwLCBkYWlseTogRGFpbHlOb3RlcywgZGF5OiBzdHJpbmcsIGdyb3VwczogcmVhZG9ubHkgTm90ZUdyb3VwW10pOiBQcm9taXNlPHsgYWRkZWQ6IG51bWJlcjsgcGF0aDogc3RyaW5nIH0+IHtcbiAgY29uc3Qgbm90ZSA9IGF3YWl0IGRhaWx5LmNyZWF0ZURhaWx5Tm90ZSgobW9tZW50IGFzIGFueSkoZGF5LCAnWVlZWS1NTS1ERCcpKTtcbiAgLy8gQW4gb3BlbiBlZGl0b3Igc2F2ZXMgd2hhdCBpcyB0eXBlZCBhIG1vbWVudCBsYXRlcjsgc2F2ZSBpdCBmaXJzdCwgb3Igb3VyIHdyaXRlIHdvdWxkIHJlcGxhY2UgaXQuXG4gIGZvciAoY29uc3QgbGVhZiBvZiBhcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZSgnbWFya2Rvd24nKSkge1xuICAgIGNvbnN0IHZpZXcgPSBsZWFmLnZpZXcgYXMgdW5rbm93biBhcyB7IGZpbGU/OiBURmlsZSB8IG51bGw7IHNhdmU/KCk6IFByb21pc2U8dm9pZD4gfTtcbiAgICBpZiAodmlldy5maWxlPy5wYXRoID09PSBub3RlLnBhdGgpIGF3YWl0IHZpZXcuc2F2ZT8uKCk7XG4gIH1cbiAgbGV0IGFkZGVkID0gMDtcbiAgYXdhaXQgYXBwLnZhdWx0LnByb2Nlc3Mobm90ZSwgKHRleHQpID0+IHtcbiAgICBjb25zdCBuZXh0ID0gYWRkRmluaXNoZWQodGV4dCwgZ3JvdXBzKTtcbiAgICBhZGRlZCA9IG5leHQuYWRkZWQ7XG4gICAgcmV0dXJuIG5leHQudGV4dDtcbiAgfSk7XG4gIHJldHVybiB7IGFkZGVkLCBwYXRoOiBub3RlLnBhdGggfTtcbn1cbiIsICIvLyBBZGRzIGEgZGF5J3MgZmluaXNoZWQgdGlja2V0cyB0byBhIG5vdGUncyB0ZXh0LiBJdCBvbmx5IGluc2VydHMgbGluZXM6IHdoYXQgaXMgdGhlcmUgc3RheXMgYXMgaXQgaXMuXG5leHBvcnQgaW50ZXJmYWNlIE5vdGVHcm91cCB7XG4gIHByb2plY3Q6IHN0cmluZztcbiAgdGlja2V0czogeyBpZDogc3RyaW5nOyB0aXRsZTogc3RyaW5nIH1bXTtcbn1cblxuY29uc3QgZXNjYXBlUmUgPSAoczogc3RyaW5nKTogc3RyaW5nID0+IHMucmVwbGFjZSgvWy4qKz9eJHt9KCl8W1xcXVxcXFxdL2csICdcXFxcJCYnKTtcblxuLyoqIFRydWUgd2hlbiB0aGUgdGV4dCBuYW1lcyB0aGUgdGlja2V0LiBUUklQUy0zIGlzIG5vdCBuYW1lZCBieSBUUklQUy0zMS4gKi9cbmV4cG9ydCBjb25zdCBuYW1lcyA9ICh0ZXh0OiBzdHJpbmcsIGlkOiBzdHJpbmcpOiBib29sZWFuID0+IG5ldyBSZWdFeHAoYCg/PCFbQS1aYS16MC05Xy1dKSR7ZXNjYXBlUmUoaWQpfSg/IVtBLVphLXowLTlfLV0pYCkudGVzdCh0ZXh0KTtcblxuLyoqIE9uZSBsaW5lIG9mIHBsYWluIHRleHQ6IGEgdGl0bGUgbXVzdCBub3QgbWFrZSBhIGxpbmssIGEgdGFnLCBhIGNvbW1lbnQgb3IgSFRNTCBpbiB5b3VyIG5vdGUuICovXG5jb25zdCBwbGFpbiA9IChzOiBzdHJpbmcpOiBzdHJpbmcgPT5cbiAgcy5yZXBsYWNlKC9cXHMrL2csICcgJykudHJpbSgpLnJlcGxhY2UoL1tbPF18JSg/PSUpL2csICdcXFxcJCYnKS5yZXBsYWNlKC8oXnxcXHMpIyg/PVxcUykvZywgJyQxXFxcXCMnKTtcblxuY29uc3QgSEVBRElORyA9IC9eKCN7MSw2fSlcXHMrKC4qPykoPzpcXHMrIyspP1xccyokLztcblxuLyoqIFRoZSBsZXZlbCBvZiBlYWNoIGxpbmUgdGhhdCBpcyBhIGhlYWRpbmcgb3V0c2lkZSBmcm9udG1hdHRlciBhbmQgY29kZSBmZW5jZXMsIGFuZCAwIGZvciB0aGUgb3RoZXJzLiAqL1xuZnVuY3Rpb24gaGVhZGluZ3MobGluZXM6IHN0cmluZ1tdKTogeyBsZXZlbDogbnVtYmVyOyB0ZXh0OiBzdHJpbmcgfVtdIHtcbiAgbGV0IGZlbmNlID0gJyc7XG4gIGxldCBmcm9udG1hdHRlciA9IGxpbmVzWzBdPy50cmltRW5kKCkgPT09ICctLS0nO1xuICByZXR1cm4gbGluZXMubWFwKChyYXcsIGkpID0+IHtcbiAgICBjb25zdCBub25lID0geyBsZXZlbDogMCwgdGV4dDogJycgfTtcbiAgICBjb25zdCBsaW5lID0gcmF3LnRyaW1FbmQoKTtcbiAgICBpZiAoZnJvbnRtYXR0ZXIpIHtcbiAgICAgIGlmIChpID4gMCAmJiBsaW5lID09PSAnLS0tJykgZnJvbnRtYXR0ZXIgPSBmYWxzZTtcbiAgICAgIHJldHVybiBub25lO1xuICAgIH1cbiAgICBjb25zdCBtYXJrID0gL15cXHN7MCwzfShgezMsfXx+ezMsfSkvLmV4ZWMobGluZSk/LlsxXTtcbiAgICBpZiAoZmVuY2UpIHtcbiAgICAgIGlmIChtYXJrICYmIG1hcmtbMF0gPT09IGZlbmNlWzBdICYmIG1hcmsubGVuZ3RoID49IGZlbmNlLmxlbmd0aCkgZmVuY2UgPSAnJztcbiAgICAgIHJldHVybiBub25lO1xuICAgIH1cbiAgICBpZiAobWFyaykge1xuICAgICAgZmVuY2UgPSBtYXJrO1xuICAgICAgcmV0dXJuIG5vbmU7XG4gICAgfVxuICAgIGNvbnN0IGggPSBIRUFESU5HLmV4ZWMobGluZSk7XG4gICAgcmV0dXJuIGggPyB7IGxldmVsOiBoWzFdIS5sZW5ndGgsIHRleHQ6IGhbMl0hIH0gOiBub25lO1xuICB9KTtcbn1cblxuLyoqIEFmdGVyIHRoZSBsYXN0IGxpbmUgb2YgYFtmcm9tLCB0bylgIHRoYXQgaGFzIHNvbWV0aGluZyBvbiBpdC4gKi9cbmZ1bmN0aW9uIGxhc3RGaWxsZWQobGluZXM6IHN0cmluZ1tdLCBmcm9tOiBudW1iZXIsIHRvOiBudW1iZXIpOiBudW1iZXIge1xuICBsZXQgZW5kID0gdG87XG4gIHdoaWxlIChlbmQgPiBmcm9tICYmICFsaW5lc1tlbmQgLSAxXSEudHJpbSgpKSBlbmQtLTtcbiAgcmV0dXJuIGVuZDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGFkZEZpbmlzaGVkKHRleHQ6IHN0cmluZywgZ3JvdXBzOiByZWFkb25seSBOb3RlR3JvdXBbXSk6IHsgdGV4dDogc3RyaW5nOyBhZGRlZDogbnVtYmVyIH0ge1xuICBjb25zdCBzZWVuID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IGZyZXNoID0gZ3JvdXBzXG4gICAgLm1hcCgoZykgPT4gKHsgcHJvamVjdDogcGxhaW4oZy5wcm9qZWN0KSwgdGlja2V0czogZy50aWNrZXRzLmZpbHRlcigodCkgPT4gIXNlZW4uaGFzKHQuaWQpICYmIChzZWVuLmFkZCh0LmlkKSwgIW5hbWVzKHRleHQsIHQuaWQpKSkgfSkpXG4gICAgLmZpbHRlcigoZykgPT4gZy50aWNrZXRzLmxlbmd0aCk7XG4gIGNvbnN0IGFkZGVkID0gZnJlc2gucmVkdWNlKChuLCBnKSA9PiBuICsgZy50aWNrZXRzLmxlbmd0aCwgMCk7XG4gIGlmICghYWRkZWQpIHJldHVybiB7IHRleHQsIGFkZGVkIH07XG5cbiAgY29uc3QgZW9sID0gdGV4dC5pbmNsdWRlcygnXFxyXFxuJykgPyAnXFxyXFxuJyA6ICdcXG4nO1xuICBjb25zdCBsaW5lcyA9IHRleHQgPyB0ZXh0LnNwbGl0KC9cXHI/XFxuLykgOiBbXTtcbiAgY29uc3QgaGVhZHMgPSBoZWFkaW5ncyhsaW5lcyk7XG4gIGNvbnN0IGF0ID0gaGVhZHMuZmluZEluZGV4KChoKSA9PiBoLmxldmVsID4gMCAmJiBoLnRleHQudG9Mb3dlckNhc2UoKSA9PT0gJ2ZpbmlzaGVkJyk7XG4gIGNvbnN0IGl0ZW0gPSAodDogeyBpZDogc3RyaW5nOyB0aXRsZTogc3RyaW5nIH0sIGluZGVudDogc3RyaW5nKTogc3RyaW5nID0+IGAke2luZGVudH0tICR7dC5pZH0gJHtwbGFpbih0LnRpdGxlKX1gLnRyaW1FbmQoKTtcbiAgY29uc3QgYmxvY2sgPSAoZzogTm90ZUdyb3VwKTogc3RyaW5nW10gPT4gW2AtICoqJHtnLnByb2plY3R9KipgLCAuLi5nLnRpY2tldHMubWFwKCh0KSA9PiBpdGVtKHQsICdcXHQnKSldO1xuXG4gIGlmIChhdCA8IDApIHtcbiAgICBjb25zdCBlbmQgPSBsYXN0RmlsbGVkKGxpbmVzLCAwLCBsaW5lcy5sZW5ndGgpO1xuICAgIGNvbnN0IHNlY3Rpb24gPSBbLi4uKGVuZCA/IFsnJ10gOiBbXSksICcjIyBGaW5pc2hlZCcsICcnLCAuLi5mcmVzaC5mbGF0TWFwKGJsb2NrKV07XG4gICAgbGluZXMuc3BsaWNlKGVuZCwgbGluZXMubGVuZ3RoIC0gZW5kLCAuLi5zZWN0aW9uLCAnJyk7XG4gICAgcmV0dXJuIHsgdGV4dDogbGluZXMuam9pbihlb2wpLCBhZGRlZCB9O1xuICB9XG5cbiAgbGV0IGVuZCA9IGhlYWRzLmZpbmRJbmRleCgoaCwgaSkgPT4gaSA+IGF0ICYmIGgubGV2ZWwgPiAwICYmIGgubGV2ZWwgPD0gaGVhZHNbYXRdIS5sZXZlbCk7XG4gIGlmIChlbmQgPCAwKSBlbmQgPSBsaW5lcy5sZW5ndGg7XG4gIGNvbnN0IHJlc3Q6IE5vdGVHcm91cFtdID0gW107XG4gIGZvciAoY29uc3QgZyBvZiBmcmVzaCkge1xuICAgIGNvbnN0IGZyb20gPSBsaW5lcy5maW5kSW5kZXgoKGwsIGkpID0+IGkgPiBhdCAmJiBpIDwgZW5kICYmIGwudHJpbUVuZCgpID09PSBgLSAqKiR7Zy5wcm9qZWN0fSoqYCk7XG4gICAgaWYgKGZyb20gPCAwKSB7XG4gICAgICByZXN0LnB1c2goZyk7XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgbGV0IHRvID0gZnJvbSArIDE7XG4gICAgd2hpbGUgKHRvIDwgZW5kICYmIC9eWyBcXHRdK1xcUy8udGVzdChsaW5lc1t0b10hKSkgdG8rKztcbiAgICBjb25zdCBpbmRlbnQgPSB0byA+IGZyb20gKyAxID8gL15bIFxcdF0rLy5leGVjKGxpbmVzW2Zyb20gKyAxXSEpIVswXSA6ICdcXHQnO1xuICAgIGNvbnN0IGl0ZW1zID0gZy50aWNrZXRzLm1hcCgodCkgPT4gaXRlbSh0LCBpbmRlbnQpKTtcbiAgICBsaW5lcy5zcGxpY2UodG8sIDAsIC4uLml0ZW1zKTtcbiAgICBlbmQgKz0gaXRlbXMubGVuZ3RoO1xuICB9XG4gIGlmIChyZXN0Lmxlbmd0aCkge1xuICAgIGNvbnN0IHRhaWwgPSBsYXN0RmlsbGVkKGxpbmVzLCBhdCArIDEsIGVuZCk7XG4gICAgY29uc3QgZ2FwID0gdGFpbCA9PT0gYXQgKyAxID8gWycnXSA6IFtdO1xuICAgIGNvbnN0IGFmdGVyID0gdGFpbCA9PT0gZW5kICYmIGVuZCA8IGxpbmVzLmxlbmd0aCA/IFsnJ10gOiBbXTtcbiAgICBsaW5lcy5zcGxpY2UodGFpbCwgMCwgLi4uZ2FwLCAuLi5yZXN0LmZsYXRNYXAoYmxvY2spLCAuLi5hZnRlcik7XG4gIH1cbiAgcmV0dXJuIHsgdGV4dDogbGluZXMuam9pbihlb2wpLCBhZGRlZCB9O1xufVxuIiwgIi8vIFdoaWNoIHRpY2tldHMgd2VyZSBmaW5pc2hlZCBvbiB3aGljaCBkYXkuIFRoZSBxdWV1ZSBzdG9yZXMgYGNsb3NlZGAgaW4gVVRDOyBhIGRheSBoZXJlIGlzIHlvdXIgbG9jYWwgZGF5LlxuZXhwb3J0IGludGVyZmFjZSBRdWV1ZVRpY2tldCB7XG4gIGlkOiBzdHJpbmc7XG4gIHRpdGxlOiBzdHJpbmc7XG4gIHN0YXR1czogc3RyaW5nO1xuICAvKiogSVNPIHRpbWUgdGhlIHRpY2tldCB3YXMgY2xvc2VkLiAqL1xuICBjbG9zZWQ/OiBzdHJpbmc7XG4gIC8qKiBUaGUgaWQgb2YgdGhlIHByb2plY3QgdGhhdCBvd25zIGl0LiAqL1xuICB2YXVsdDogc3RyaW5nO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEZpbmlzaGVkIHtcbiAgaWQ6IHN0cmluZztcbiAgdGl0bGU6IHN0cmluZztcbiAgYXQ6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBQcm9qZWN0R3JvdXAge1xuICB2YXVsdDogc3RyaW5nO1xuICB0aWNrZXRzOiBGaW5pc2hlZFtdO1xufVxuXG5jb25zdCBwYWQgPSAobjogbnVtYmVyKTogc3RyaW5nID0+IFN0cmluZyhuKS5wYWRTdGFydCgyLCAnMCcpO1xuXG4vKiogXCJZWVlZLU1NLUREXCIgb2YgYSB0aW1lLCBpbiBsb2NhbCB0aW1lLiAqL1xuZXhwb3J0IGNvbnN0IGRheUtleSA9IChkOiBEYXRlKTogc3RyaW5nID0+IGAke2QuZ2V0RnVsbFllYXIoKX0tJHtwYWQoZC5nZXRNb250aCgpICsgMSl9LSR7cGFkKGQuZ2V0RGF0ZSgpKX1gO1xuXG4vKipcbiAqIERvbmUgdGlja2V0cyAobm90IGRyb3BwZWQpIGJ5IGxvY2FsIGRheSwgdGhlbiBieSBwcm9qZWN0LiBQcm9qZWN0cyBhbmQgdGhlaXIgdGlja2V0cyBhcmUgdGhlIGxhc3QgZmluaXNoZWQgZmlyc3QuXG4gKiBgb25seWAga2VlcHMgb25lIHByb2plY3QuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBmaW5pc2hlZEJ5RGF5KHRpY2tldHM6IHJlYWRvbmx5IFF1ZXVlVGlja2V0W10sIG9ubHk/OiBzdHJpbmcpOiBNYXA8c3RyaW5nLCBQcm9qZWN0R3JvdXBbXT4ge1xuICBjb25zdCBkb25lID0gdGlja2V0c1xuICAgIC5maWx0ZXIoKHQpID0+IHQuc3RhdHVzID09PSAnZG9uZScgJiYgKG9ubHkgPT09IHVuZGVmaW5lZCB8fCB0LnZhdWx0ID09PSBvbmx5KSlcbiAgICAubWFwKCh0KSA9PiAoeyB0LCBhdDogRGF0ZS5wYXJzZSh0LmNsb3NlZCA/PyAnJykgfSkpXG4gICAgLmZpbHRlcigoeCkgPT4gTnVtYmVyLmlzRmluaXRlKHguYXQpKVxuICAgIC5zb3J0KChhLCBiKSA9PiBiLmF0IC0gYS5hdCk7XG4gIGNvbnN0IGRheXMgPSBuZXcgTWFwPHN0cmluZywgUHJvamVjdEdyb3VwW10+KCk7XG4gIGZvciAoY29uc3QgeyB0LCBhdCB9IG9mIGRvbmUpIHtcbiAgICBjb25zdCBrZXkgPSBkYXlLZXkobmV3IERhdGUoYXQpKTtcbiAgICBsZXQgZ3JvdXBzID0gZGF5cy5nZXQoa2V5KTtcbiAgICBpZiAoIWdyb3VwcykgZGF5cy5zZXQoa2V5LCAoZ3JvdXBzID0gW10pKTtcbiAgICBsZXQgZ3JvdXAgPSBncm91cHMuZmluZCgoZykgPT4gZy52YXVsdCA9PT0gdC52YXVsdCk7XG4gICAgaWYgKCFncm91cCkgZ3JvdXBzLnB1c2goKGdyb3VwID0geyB2YXVsdDogdC52YXVsdCwgdGlja2V0czogW10gfSkpO1xuICAgIGdyb3VwLnRpY2tldHMucHVzaCh7IGlkOiB0LmlkLCB0aXRsZTogdC50aXRsZSwgYXQgfSk7XG4gIH1cbiAgcmV0dXJuIGRheXM7XG59XG5cbmV4cG9ydCBjb25zdCBjb3VudE9mID0gKGdyb3VwczogcmVhZG9ubHkgUHJvamVjdEdyb3VwW10gfCB1bmRlZmluZWQpOiBudW1iZXIgPT4gKGdyb3VwcyA/PyBbXSkucmVkdWNlKChuLCBnKSA9PiBuICsgZy50aWNrZXRzLmxlbmd0aCwgMCk7XG4iLCAiLy8gUmVhZHMgdGhlIFdvcmsgcXVldWUgcGx1Z2luLiBJdCBpcyBIZWxlbml0ZSdzIG93biBhbmQgdGhpcyBpcyBub3QgYSBkb2N1bWVudGVkIEFQSSwgc28gZXZlcnkgc3RlcCBpcyBndWFyZGVkLlxuaW1wb3J0IHR5cGUgeyBRdWV1ZVRpY2tldCB9IGZyb20gJy4vZGF5cyc7XG5cbmludGVyZmFjZSBRdWV1ZSB7XG4gIHNuYXBzaG90OiB7IHRpY2tldHM/OiByZWFkb25seSBRdWV1ZVRpY2tldFtdOyBhbGw/OiByZWFkb25seSBRdWV1ZVRpY2tldFtdIH07XG4gIHZhdWx0SWQ/KCk6IHN0cmluZztcbiAgb3BlblRpY2tldD8oaWQ6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj47XG59XG5cbmZ1bmN0aW9uIGZpbmQoZ2V0UGx1Z2luOiAoaWQ6IHN0cmluZykgPT4gdW5rbm93bik6IFF1ZXVlIHwgbnVsbCB7XG4gIGNvbnN0IHEgPSBnZXRQbHVnaW4oJ2NvcmUtd29yay1xdWV1ZScpIGFzIFBhcnRpYWw8UXVldWU+IHwgbnVsbCB8IHVuZGVmaW5lZDtcbiAgcmV0dXJuIHEgJiYgQXJyYXkuaXNBcnJheShxLnNuYXBzaG90Py50aWNrZXRzKSA/IChxIGFzIFF1ZXVlKSA6IG51bGw7XG59XG5cbi8qKlxuICogRXZlcnkgcHJvamVjdCdzIHRpY2tldHMgKGBhbGxgOyBgdGlja2V0c2AgaXMgb25seSB0aGUgb3BlbiBwcm9qZWN0J3MpIGFuZCB0aGUgb3BlbiBwcm9qZWN0J3MgaWQuXG4gKiBOdWxsIHdoZW4gdGhlIHF1ZXVlIGlzIG9mZiwgb3Igc2hhcGVkIGRpZmZlcmVudGx5LlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVhZFF1ZXVlKGdldFBsdWdpbjogKGlkOiBzdHJpbmcpID0+IHVua25vd24pOiB7IHRpY2tldHM6IHJlYWRvbmx5IFF1ZXVlVGlja2V0W107IGhlcmU6IHN0cmluZyB8IG51bGwgfSB8IG51bGwge1xuICBjb25zdCBxID0gZmluZChnZXRQbHVnaW4pO1xuICBpZiAoIXEpIHJldHVybiBudWxsO1xuICBsZXQgaGVyZTogdW5rbm93biA9IG51bGw7XG4gIHRyeSB7XG4gICAgaGVyZSA9IHEudmF1bHRJZD8uKCk7XG4gIH0gY2F0Y2gge1xuICAgIC8qIG5vIHByb2plY3QgZmlsdGVyIHRoZW4gKi9cbiAgfVxuICBjb25zdCB0aWNrZXRzID0gQXJyYXkuaXNBcnJheShxLnNuYXBzaG90LmFsbCkgPyBxLnNuYXBzaG90LmFsbCA6IHEuc25hcHNob3QudGlja2V0cyE7XG4gIHJldHVybiB7IHRpY2tldHMsIGhlcmU6IHR5cGVvZiBoZXJlID09PSAnc3RyaW5nJyAmJiBoZXJlID8gaGVyZSA6IG51bGwgfTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIG9wZW5UaWNrZXQoZ2V0UGx1Z2luOiAoaWQ6IHN0cmluZykgPT4gdW5rbm93biwgaWQ6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICBjb25zdCBxdWV1ZSA9IGZpbmQoZ2V0UGx1Z2luKTtcbiAgaWYgKHR5cGVvZiBxdWV1ZT8ub3BlblRpY2tldCAhPT0gJ2Z1bmN0aW9uJykgcmV0dXJuIGZhbHNlO1xuICB0cnkge1xuICAgIHJldHVybiAhIShhd2FpdCBxdWV1ZS5vcGVuVGlja2V0KGlkKSk7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBmYWxzZTtcbiAgfVxufVxuIiwgIi8vIFRoZSBcIkZpbmlzaGVkXCIgdmlldy4gVGhlIG1vbnRoLCB0aGUgcGlja2VkIGRheSBhbmQgdGhlIHByb2plY3QgZmlsdGVyIGFyZSB2aWV3IHN0YXRlLCBzbyBCYWNrIGFuZCBGb3J3YXJkIHdhbGsgdGhlbS5cbmltcG9ydCB7IEl0ZW1WaWV3LCB0eXBlIFZpZXdTdGF0ZVJlc3VsdCwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBjb3VudE9mLCBkYXlLZXksIGZpbmlzaGVkQnlEYXksIHR5cGUgUHJvamVjdEdyb3VwLCB0eXBlIFF1ZXVlVGlja2V0IH0gZnJvbSAnLi9kYXlzJztcblxuZXhwb3J0IGNvbnN0IFZJRVdfVFlQRSA9ICdmaW5pc2hlZCc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgU3RhdGUge1xuICAvKiogXCJZWVlZLU1NXCIuIERlZmF1bHQ6IHRoaXMgbW9udGguICovXG4gIG1vbnRoPzogc3RyaW5nO1xuICAvKiogXCJZWVlZLU1NLUREXCIuIERlZmF1bHQ6IHRvZGF5LCBvciB0aGUgbW9udGgncyBsYXN0IGRheSB3aXRoIHNvbWV0aGluZyBmaW5pc2hlZC4gKi9cbiAgZGF5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdDogYWxsIHByb2plY3RzLiAqL1xuICBzY29wZT86ICd0aGlzJztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBGaW5pc2hlZEhvc3Qge1xuICAvKiogTnVsbCB3aGVuIHRoZSB3b3JrIHF1ZXVlIGlzIG9mZi4gKi9cbiAgcXVldWUoKTogeyB0aWNrZXRzOiByZWFkb25seSBRdWV1ZVRpY2tldFtdOyBoZXJlOiBzdHJpbmcgfCBudWxsIH0gfCBudWxsO1xuICBwcm9qZWN0TmFtZShpZDogc3RyaW5nKTogc3RyaW5nO1xuICBoZXJlTmFtZSgpOiBzdHJpbmc7XG4gIGNhbkFkZFRvRGFpbHkoKTogYm9vbGVhbjtcbiAgYWRkVG9EYWlseShkYXk6IHN0cmluZywgZ3JvdXBzOiBQcm9qZWN0R3JvdXBbXSk6IFByb21pc2U8dm9pZD47XG4gIG9wZW5UaWNrZXQoaWQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG59XG5cbmNvbnN0IHJlYWRTdGF0ZSA9IChzOiBhbnkpOiBTdGF0ZSA9PiAoe1xuICAuLi4odHlwZW9mIHM/Lm1vbnRoID09PSAnc3RyaW5nJyAmJiAvXlxcZHs0fS0oMFsxLTldfDFbMC0yXSkkLy50ZXN0KHMubW9udGgpID8geyBtb250aDogcy5tb250aCB9IDoge30pLFxuICAuLi4odHlwZW9mIHM/LmRheSA9PT0gJ3N0cmluZycgJiYgL15cXGR7NH0tXFxkXFxkLVxcZFxcZCQvLnRlc3Qocy5kYXkpID8geyBkYXk6IHMuZGF5IH0gOiB7fSksXG4gIC4uLihzPy5zY29wZSA9PT0gJ3RoaXMnID8geyBzY29wZTogJ3RoaXMnIGFzIGNvbnN0IH0gOiB7fSksXG59KTtcblxuY29uc3QgZGF0ZU9mID0gKGtleTogc3RyaW5nKTogRGF0ZSA9PiB7XG4gIGNvbnN0IFt5LCBtLCBkXSA9IGtleS5zcGxpdCgnLScpLm1hcChOdW1iZXIpO1xuICByZXR1cm4gbmV3IERhdGUoeSEsIG0hIC0gMSwgZCA/PyAxKTtcbn07XG5cbmV4cG9ydCBjbGFzcyBGaW5pc2hlZFZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHByaXZhdGUgc3RhdGU6IFN0YXRlID0ge307XG4gIHByaXZhdGUgcGFydHM6IHsgdG9wOiBIVE1MRWxlbWVudDsgY29sczogSFRNTEVsZW1lbnQ7IG1vbnRoOiBIVE1MRWxlbWVudDsgbGlzdDogSFRNTEVsZW1lbnQgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGxpc3RlZCA9ICcnO1xuXG4gIGNvbnN0cnVjdG9yKGxlYWY6IFdvcmtzcGFjZUxlYWYsIHByaXZhdGUgaG9zdDogRmluaXNoZWRIb3N0KSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBWSUVXX1RZUEU7XG4gIH1cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ0ZpbmlzaGVkJztcbiAgfVxuICBnZXRJY29uKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuICdjYWxlbmRhci1jaGVjayc7XG4gIH1cblxuICBnZXRTdGF0ZSgpOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB7XG4gICAgcmV0dXJuIHsgLi4udGhpcy5zdGF0ZSB9O1xuICB9XG5cbiAgYXN5bmMgc2V0U3RhdGUoc3RhdGU6IGFueSwgcmVzdWx0OiBWaWV3U3RhdGVSZXN1bHQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnN0YXRlID0gcmVhZFN0YXRlKHN0YXRlKTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgICByZXN1bHQuaGlzdG9yeSA9IHRydWU7XG4gICAgYXdhaXQgc3VwZXIuc2V0U3RhdGUoc3RhdGUsIHJlc3VsdCk7XG4gIH1cblxuICBhc3luYyBvbk9wZW4oKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5jb250ZW50RWwuZW1wdHkoKTtcbiAgICB0aGlzLmNvbnRlbnRFbC5hZGRDbGFzcygnZmluaXNoZWQtdmlldycpO1xuICAgIGNvbnN0IHRvcCA9IHRoaXMuY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ2ZpbmlzaGVkLXRvcCcgfSk7XG4gICAgY29uc3QgY29scyA9IHRoaXMuY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ2ZpbmlzaGVkLWNvbHMnIH0pO1xuICAgIHRoaXMucGFydHMgPSB7IHRvcCwgY29scywgbW9udGg6IGNvbHMuY3JlYXRlRGl2KHsgY2xzOiAnZmluaXNoZWQtbW9udGgnIH0pLCBsaXN0OiBjb2xzLmNyZWF0ZURpdih7IGNsczogJ2ZpbmlzaGVkLWxpc3QnIH0pIH07XG4gICAgdGhpcy5saXN0ZWQgPSAnJztcbiAgICB0aGlzLmRyYXcoKTtcbiAgfVxuXG4gIGFzeW5jIG9uQ2xvc2UoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5wYXJ0cyA9IG51bGw7XG4gIH1cblxuICBwcml2YXRlIGdvKHN0YXRlOiBTdGF0ZSk6IHZvaWQge1xuICAgIHZvaWQgdGhpcy5sZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfVFlQRSwgc3RhdGU6IHsgLi4uc3RhdGUgfSB9KTtcbiAgfVxuXG4gIGRyYXcoKTogdm9pZCB7XG4gICAgY29uc3QgcGFydHMgPSB0aGlzLnBhcnRzO1xuICAgIGlmICghcGFydHMpIHJldHVybjtcbiAgICBjb25zdCB7IHRvcCwgY29scywgbW9udGg6IGdyaWQsIGxpc3QgfSA9IHBhcnRzO1xuICAgIGNvbnN0IHF1ZXVlID0gdGhpcy5ob3N0LnF1ZXVlKCk7XG4gICAgY29uc3QgdG9kYXkgPSBkYXlLZXkobmV3IERhdGUoKSk7XG4gICAgY29uc3QgbW9udGggPSB0aGlzLnN0YXRlLm1vbnRoID8/IHRvZGF5LnNsaWNlKDAsIDcpO1xuICAgIGNvbnN0IGhlcmUgPSBxdWV1ZT8uaGVyZSA/PyBudWxsO1xuICAgIGNvbnN0IG9ubHkgPSB0aGlzLnN0YXRlLnNjb3BlID09PSAndGhpcycgJiYgaGVyZSA/IGhlcmUgOiB1bmRlZmluZWQ7XG4gICAgY29uc3QgZGF5cyA9IGZpbmlzaGVkQnlEYXkocXVldWU/LnRpY2tldHMgPz8gW10sIG9ubHkpO1xuICAgIGNvbnN0IGluTW9udGggPSBbLi4uZGF5cy5rZXlzKCldLmZpbHRlcigoZCkgPT4gZC5zdGFydHNXaXRoKG1vbnRoKSkuc29ydCgpO1xuICAgIGNvbnN0IGRheSA9IHRoaXMuc3RhdGUuZGF5Py5zdGFydHNXaXRoKG1vbnRoKSA/IHRoaXMuc3RhdGUuZGF5IDogdG9kYXkuc3RhcnRzV2l0aChtb250aCkgPyB0b2RheSA6IGluTW9udGhbaW5Nb250aC5sZW5ndGggLSAxXTtcblxuICAgIC8vIFdoYXQgdGhlIGtleWJvYXJkIHdhcyBvbiwgdG8gcHV0IGl0IGJhY2sgb24gdGhlIHNhbWUgY29udHJvbC5cbiAgICBjb25zdCBhY3RpdmUgPSB0aGlzLmNvbnRlbnRFbC5vd25lckRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIGNvbnN0IGZvY3VzID0gYWN0aXZlICYmIHRoaXMuY29udGVudEVsLmNvbnRhaW5zKGFjdGl2ZSkgPyBmb2N1c0tleShhY3RpdmUpIDogbnVsbDtcbiAgICBjb25zdCBzY3JvbGwgPSB7IGNvbHM6IGNvbHMuc2Nyb2xsVG9wLCBsaXN0OiBsaXN0LnNjcm9sbFRvcCB9O1xuICAgIHRvcC5lbXB0eSgpO1xuICAgIGdyaWQuZW1wdHkoKTtcbiAgICBsaXN0LmVtcHR5KCk7XG4gICAgY29scy50b2dnbGVDbGFzcygnaXMtb2ZmJywgIXF1ZXVlKTtcbiAgICBpZiAoIXF1ZXVlKSB7XG4gICAgICB1aS5lbXB0eVN0YXRlKGxpc3QsICdGaW5pc2hlZCBuZWVkcyB0aGUgV29yayBxdWV1ZSBwbHVnaW4uIFR1cm4gaXQgb24gaW4gU2V0dGluZ3MuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgdGhpcy5kcmF3VG9wKHRvcCwgbW9udGgsIGhlcmUpO1xuICAgIHVpLm1vbnRoR3JpZChncmlkLCB7XG4gICAgICBtb250aDogZGF0ZU9mKG1vbnRoKSxcbiAgICAgIHBpY2tlZDogZGF5LFxuICAgICAgb25lTGluZTogdHJ1ZSxcbiAgICAgIG1heDogMSxcbiAgICAgIGV2ZW50czogKGQpID0+IHtcbiAgICAgICAgY29uc3QgbiA9IGNvdW50T2YoZGF5cy5nZXQoZCkpO1xuICAgICAgICBpZiAoIW4pIHJldHVybiBbXTtcbiAgICAgICAgcmV0dXJuIFt7IHRpdGxlOiBTdHJpbmcobiksIHRvb2x0aXA6IGAke259IGZpbmlzaGVkYCwgb25DbGljazogKCkgPT4gdGhpcy5nbyh7IC4uLnRoaXMuc3RhdGUsIG1vbnRoLCBkYXk6IGQgfSkgfV07XG4gICAgICB9LFxuICAgIH0pO1xuICAgIG1hcmtQaWNrZWQoZ3JpZCwgZGF5KTtcbiAgICBpZiAoZGF5KSB0aGlzLmRyYXdEYXkobGlzdCwgZGF5LCBkYXlzLmdldChkYXkpID8/IFtdKTtcblxuICAgIC8vIEFub3RoZXIgZGF5J3MgbGlzdCBzdGFydHMgYXQgaXRzIHRvcDsgYSByZWRyYXcgb2YgdGhlIHNhbWUgb25lIHN0YXlzIHdoZXJlIGl0IHdhcy5cbiAgICBjb25zdCBsaXN0ZWQgPSBgJHtkYXl9ICR7b25seSA/PyAnJ31gO1xuICAgIGxpc3Quc2Nyb2xsVG9wID0gbGlzdGVkID09PSB0aGlzLmxpc3RlZCA/IHNjcm9sbC5saXN0IDogMDtcbiAgICBjb2xzLnNjcm9sbFRvcCA9IHNjcm9sbC5jb2xzO1xuICAgIHRoaXMubGlzdGVkID0gbGlzdGVkO1xuICAgIGlmIChmb2N1cykgQXJyYXkuZnJvbSh0aGlzLmNvbnRlbnRFbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PihGT0NVU0FCTEUpKS5maW5kKChlbCkgPT4gZm9jdXNLZXkoZWwpID09PSBmb2N1cyk/LmZvY3VzKHsgcHJldmVudFNjcm9sbDogdHJ1ZSB9KTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1RvcCh0b3A6IEhUTUxFbGVtZW50LCBtb250aDogc3RyaW5nLCBoZXJlOiBzdHJpbmcgfCBudWxsKTogdm9pZCB7XG4gICAgLy8gTm8gY29udHJvbCB3aGlsZSBldmVyeSBmaW5pc2hlZCB0aWNrZXQgaXMgdGhpcyBwcm9qZWN0J3MuXG4gICAgY29uc3Qgb3RoZXJzID0gaGVyZSAmJiB0aGlzLmhvc3QucXVldWUoKSEudGlja2V0cy5zb21lKCh0KSA9PiB0LnN0YXR1cyA9PT0gJ2RvbmUnICYmIHQudmF1bHQgIT09IGhlcmUpO1xuICAgIGlmIChoZXJlICYmIChvdGhlcnMgfHwgdGhpcy5zdGF0ZS5zY29wZSA9PT0gJ3RoaXMnKSkge1xuICAgICAgdWkucHJvamVjdEZpbHRlcih0b3AsIHtcbiAgICAgICAgcHJvamVjdDogdGhpcy5ob3N0LmhlcmVOYW1lKCksXG4gICAgICAgIHZhbHVlOiB0aGlzLnN0YXRlLnNjb3BlID8/ICdhbGwnLFxuICAgICAgICBvbkNoYW5nZTogKHYpID0+IHRoaXMuZ28oeyAuLi50aGlzLnN0YXRlLCBzY29wZTogdiA9PT0gJ3RoaXMnID8gJ3RoaXMnIDogdW5kZWZpbmVkIH0pLFxuICAgICAgfSk7XG4gICAgfVxuICAgIGNvbnN0IG5hdiA9IHRvcC5jcmVhdGVEaXYoeyBjbHM6ICdmaW5pc2hlZC1uYXYnIH0pO1xuICAgIGNvbnN0IGZpcnN0ID0gZGF0ZU9mKG1vbnRoKTtcbiAgICBjb25zdCBzdGVwID0gKG46IG51bWJlcik6IHZvaWQgPT4ge1xuICAgICAgY29uc3QgdG8gPSBkYXlLZXkobmV3IERhdGUoZmlyc3QuZ2V0RnVsbFllYXIoKSwgZmlyc3QuZ2V0TW9udGgoKSArIG4sIDEpKS5zbGljZSgwLCA3KTtcbiAgICAgIHRoaXMuZ28oeyBtb250aDogdG8sIHNjb3BlOiB0aGlzLnN0YXRlLnNjb3BlIH0pO1xuICAgIH07XG4gICAgdWkuYnV0dG9uKG5hdiwgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICdjaGV2cm9uLWxlZnQnLCBsYWJlbDogJ1ByZXZpb3VzIG1vbnRoJywgb25DbGljazogKCkgPT4gc3RlcCgtMSkgfSk7XG4gICAgbmF2LmNyZWF0ZUVsKCdiJywgeyBjbHM6ICdmaW5pc2hlZC1tb250aC1uYW1lJywgdGV4dDogZmlyc3QudG9Mb2NhbGVEYXRlU3RyaW5nKHVuZGVmaW5lZCwgeyBtb250aDogJ2xvbmcnLCB5ZWFyOiAnbnVtZXJpYycgfSkgfSk7XG4gICAgdWkuYnV0dG9uKG5hdiwgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICdjaGV2cm9uLXJpZ2h0JywgbGFiZWw6ICdOZXh0IG1vbnRoJywgb25DbGljazogKCkgPT4gc3RlcCgxKSB9KTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0RheShsaXN0OiBIVE1MRWxlbWVudCwgZGF5OiBzdHJpbmcsIGdyb3VwczogUHJvamVjdEdyb3VwW10pOiB2b2lkIHtcbiAgICBjb25zdCBjb3VudCA9IGNvdW50T2YoZ3JvdXBzKTtcbiAgICBjb25zdCB0aXRsZSA9IGRhdGVPZihkYXkpLnRvTG9jYWxlRGF0ZVN0cmluZyh1bmRlZmluZWQsIHsgd2Vla2RheTogJ3Nob3J0JywgZGF5OiAnbnVtZXJpYycsIG1vbnRoOiAnbG9uZycgfSk7XG4gICAgY29uc3QgaGVhZCA9IHVpLnNlY3Rpb25IZWFkaW5nKGxpc3QsIHsgdGl0bGUsIGV4dHJhOiBjb3VudCA/IGAke2NvdW50fSBmaW5pc2hlZGAgOiB1bmRlZmluZWQgfSk7XG4gICAgaWYgKGNvdW50ICYmIHRoaXMuaG9zdC5jYW5BZGRUb0RhaWx5KCkpIHtcbiAgICAgIHVpLmJ1dHRvbihoZWFkLmFjdGlvbnMsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiAnY2FsZW5kYXItcGx1cycsIGxhYmVsOiAnQWRkIHRvIHRoZSBkYWlseSBub3RlJywgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLmhvc3QuYWRkVG9EYWlseShkYXksIGdyb3VwcykgfSk7XG4gICAgfVxuICAgIGlmICghY291bnQpIHJldHVybiB2b2lkIHVpLmVtcHR5U3RhdGUobGlzdCwgJ05vdGhpbmcgd2FzIGZpbmlzaGVkIG9uIHRoaXMgZGF5LicpO1xuICAgIGZvciAoY29uc3QgZ3JvdXAgb2YgZ3JvdXBzKSB7XG4gICAgICB1aS5zZWN0aW9uSGVhZGluZyhsaXN0LCB7IHRpdGxlOiB0aGlzLmhvc3QucHJvamVjdE5hbWUoZ3JvdXAudmF1bHQpLCBleHRyYTogU3RyaW5nKGdyb3VwLnRpY2tldHMubGVuZ3RoKSwgbGV2ZWw6IDMgfSk7XG4gICAgICBmb3IgKGNvbnN0IHQgb2YgZ3JvdXAudGlja2V0cykge1xuICAgICAgICBjb25zdCB0aW1lID0gbmV3IERhdGUodC5hdCkudG9Mb2NhbGVUaW1lU3RyaW5nKHVuZGVmaW5lZCwgeyBob3VyOiAnMi1kaWdpdCcsIG1pbnV0ZTogJzItZGlnaXQnIH0pO1xuICAgICAgICB1aS5saXN0Um93KGxpc3QsIHsgdGl0bGU6IHQudGl0bGUsIG1ldGE6IHRpbWUsIHN1YjogdC5pZCwgdG9vbHRpcDogdC50aXRsZSwgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLmhvc3Qub3BlblRpY2tldCh0LmlkKSB9KTtcbiAgICAgIH1cbiAgICB9XG4gIH1cbn1cblxuY29uc3QgRk9DVVNBQkxFID0gJ2J1dHRvbiwgYVtocmVmXSwgW3RhYmluZGV4XSc7XG5cbmZ1bmN0aW9uIGZvY3VzS2V5KGVsOiBIVE1MRWxlbWVudCk6IHN0cmluZyB7XG4gIGNvbnN0IGRheSA9IGVsLmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1kYXldJyk/LmRhdGFzZXQuZGF5O1xuICByZXR1cm4gZGF5ID8/IGAke2VsLmdldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcpID8/ICcnfXwke2VsLnRleHRDb250ZW50ID8/ICcnfWA7XG59XG5cbi8qKiBBIEhlbGVuaXRlIGZyb20gYmVmb3JlIHRoZSBncmlkIGhhZCBgcGlja2VkYCBhbmQgYG9uZUxpbmVgIGlnbm9yZXMgYm90aDsgc3R5bGVzLmNzcyBkcmF3cyB0aGVzZSBjbGFzc2VzIHRoZXJlLiAqL1xuZnVuY3Rpb24gbWFya1BpY2tlZChwYXJlbnQ6IEhUTUxFbGVtZW50LCBkYXk6IHN0cmluZyB8IHVuZGVmaW5lZCk6IHZvaWQge1xuICBjb25zdCBncmlkID0gcGFyZW50LnF1ZXJ5U2VsZWN0b3IoJy5oZWwtbW9udGgnKTtcbiAgZ3JpZD8uY2xhc3NMaXN0LmFkZCgnaXMtb25lLWxpbmUnKTtcbiAgY29uc3QgY2VsbCA9IGRheSA/IGdyaWQ/LnF1ZXJ5U2VsZWN0b3IoYFtkYXRhLWRheT1cIiR7ZGF5fVwiXWApIDogbnVsbDtcbiAgY2VsbD8uY2xhc3NMaXN0LmFkZCgnaXMtcGlja2VkJyk7XG4gIGNlbGw/LnF1ZXJ5U2VsZWN0b3IoJ2EnKT8uc2V0QXR0cmlidXRlKCdhcmlhLWN1cnJlbnQnLCAndHJ1ZScpO1xufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQ0EsSUFBQUEsbUJBQTJDO0FBQzNDLElBQUFDLG1CQUFtQjs7O0FDRG5CLHNCQUE2Qzs7O0FDSzdDLElBQU0sV0FBVyxDQUFDLE1BQXNCLEVBQUUsUUFBUSx1QkFBdUIsTUFBTTtBQUd4RSxJQUFNLFFBQVEsQ0FBQyxNQUFjLE9BQXdCLElBQUksT0FBTyxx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LFFBQVEsV0FBVyxLQUFLLEdBQUc7QUFDakMsUUFBSSxDQUFDLFNBQVMsS0FBSyxPQUFRO0FBQzNCLFNBQUssU0FBUztBQUNkLFFBQUk7QUFDRixZQUFNLE9BQU8sT0FBTyxJQUFJLENBQUMsT0FBTyxFQUFFLFNBQVMsS0FBSyxZQUFZLEVBQUUsS0FBSyxHQUFHLFNBQVMsRUFBRSxRQUFRLEVBQUU7QUFDM0YsWUFBTSxFQUFFLE9BQU8sS0FBSyxJQUFJLE1BQU0sV0FBVyxLQUFLLEtBQUssT0FBTyxLQUFLLElBQUk7QUFDbkUsWUFBTSxPQUFPLEtBQUssUUFBUSxTQUFTLEVBQUU7QUFDckMsMEJBQUcsT0FBTyxRQUFRLFNBQVMsS0FBSyxJQUFJLFVBQVUsSUFBSSxXQUFXLFNBQVMsT0FBTyxJQUFJLE1BQU0sR0FBRyxJQUFJLDRCQUE0QixFQUFFLE1BQU0sVUFBVSxDQUFDO0FBQUEsSUFDL0ksU0FBUyxHQUFHO0FBQ1YsMEJBQUcsT0FBTyxvQ0FBb0MsYUFBYSxRQUFRLEVBQUUsVUFBVSxPQUFPLENBQUMsQ0FBQyxJQUFJLEVBQUUsTUFBTSxRQUFRLENBQUM7QUFBQSxJQUMvRyxVQUFFO0FBQ0EsV0FBSyxTQUFTO0FBQUEsSUFDaEI7QUFBQSxFQUNGO0FBQUEsRUFFQSxNQUFNLFdBQVcsSUFBMkI7QUFDMUMsUUFBSSxDQUFFLE1BQU0sV0FBVyxDQUFDLE1BQU0sS0FBSyxPQUFPLENBQUMsR0FBRyxFQUFFLEVBQUkscUJBQUcsT0FBTyxrQkFBa0IsRUFBRSx1QkFBdUIsRUFBRSxNQUFNLFFBQVEsQ0FBQztBQUFBLEVBQzVIO0FBQUEsRUFFQSxNQUFNLFNBQVMsUUFBUSxPQUFzQjtBQUMzQyxVQUFNLEVBQUUsVUFBVSxJQUFJLEtBQUs7QUFDM0IsVUFBTSxXQUFXLFVBQVUsZ0JBQWdCLFNBQVMsRUFBRSxLQUFLLENBQUMsTUFBTSxDQUFDLFNBQVMsRUFBRSxRQUFRLE1BQU0sVUFBVSxVQUFVO0FBQ2hILFVBQU0sT0FBTyxhQUFhLFFBQVEsVUFBVSxhQUFhLEtBQUssSUFBSSxVQUFVLFFBQVEsS0FBSztBQUN6RixRQUFJLENBQUMsS0FBTTtBQUNYLFFBQUksQ0FBQyxTQUFVLE9BQU0sS0FBSyxhQUFhLEVBQUUsTUFBTSxXQUFXLFFBQVEsS0FBSyxDQUFDO0FBQ3hFLFVBQU0sVUFBVSxXQUFXLElBQUk7QUFDL0IsU0FBSyxRQUFRO0FBQUEsRUFDZjtBQUNGOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIiwgImVuZCIsICJpbXBvcnRfb2JzaWRpYW4iXQp9Cg==
