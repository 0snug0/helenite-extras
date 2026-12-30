"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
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
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => NextStepsPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian2 = require("obsidian");
var import_helenite2 = require("helenite");

// src/steps.ts
var FIRST_LOOK_DAYS = 14;
var firstSince = (now) => now - FIRST_LOOK_DAYS * 864e5;
var CLOSED = /* @__PURE__ */ new Set(["done", "dropped"]);
var NOTHING = /^nothing( else| more)?( for you)?( to do)?( here)?( *([.;,:!(—–-]|$))/i;
var NOT_YET = /^nothing( else| more)?( for you)?( to do)? (now|yet)[.!]?$/i;
function stepsOf(tickets, since) {
  const out = [];
  for (const t of tickets) {
    if (!t || !CLOSED.has(t.status) || typeof t.next !== "string") continue;
    const text = t.next.trim();
    if (!text || NOTHING.test(text) || NOT_YET.test(text)) continue;
    const stamp = t.closed || t.updated || t.created || "";
    const closedAt = Date.parse(stamp);
    if (!(closedAt >= since)) continue;
    out.push({ key: `${t.id}@${stamp}`, id: t.id, title: t.title, text, closedAt });
  }
  return out.sort((a, b) => b.closedAt - a.closedAt || a.id.localeCompare(b.id));
}
function split(steps, ticked) {
  return { todo: steps.filter((s) => !ticked.has(s.key)), done: steps.filter((s) => ticked.has(s.key)) };
}
var startOfDay = (at) => new Date(at).setHours(0, 0, 0, 0);
function dayLabel(at, now) {
  const back = Math.round((startOfDay(now) - startOfDay(at)) / 864e5);
  if (back === 0) return "Today";
  if (back === 1) return "Yesterday";
  const year = new Date(at).getFullYear() === new Date(now).getFullYear() ? {} : { year: "numeric" };
  return new Date(at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", ...year });
}
function byDay(steps, now) {
  const days = [];
  for (const s of steps) {
    const label = dayLabel(s.closedAt, now);
    const last = days[days.length - 1];
    if (last?.label === label) last.steps.push(s);
    else days.push({ label, steps: [s] });
  }
  return days;
}

// src/data.ts
var keys = (v) => Array.isArray(v) ? v.filter((k) => typeof k === "string") : [];
function readData(saved, now) {
  const d = saved ?? {};
  return {
    since: typeof d.since === "number" && Number.isFinite(d.since) ? d.since : firstSince(now),
    ticked: keys(d.ticked),
    unticked: keys(d.unticked)
  };
}
function setTick(data, key, on) {
  const ticked = data.ticked.filter((k) => k !== key);
  const unticked = data.unticked.filter((k) => k !== key);
  return { since: data.since, ticked: on ? [...ticked, key] : ticked, unticked: on ? unticked : [...unticked, key] };
}

// src/installed.ts
var import_node_fs = __toESM(require("fs"), 1);
var import_node_path = __toESM(require("path"), 1);
var RECORD = ".helenite-install.json";
function recordOf(id, roots) {
  const dirs = [
    roots.basePath && import_node_path.default.join(roots.basePath, roots.configDir, "plugins", id),
    roots.userRoot && import_node_path.default.join(roots.userRoot, "plugins", id)
  ];
  for (const dir of dirs) {
    if (!dir) continue;
    try {
      const record = JSON.parse(import_node_fs.default.readFileSync(import_node_path.default.join(dir, RECORD), "utf8"));
      const at = Date.parse(String(record?.installedAt));
      return Number.isFinite(at) ? { installedAt: at } : {};
    } catch {
    }
  }
  return null;
}
function standingOf(app, id) {
  const a = app;
  const roots = { userRoot: a.vault?.userRoot, basePath: a.vault?.adapter?.getBasePath?.(), configDir: a.vault?.configDir ?? "" };
  const record = recordOf(id, roots);
  const on = !!a.plugins?.getPlugin?.(id);
  return { installed: on || !!record || !!a.plugins?.manifests?.[id], on, ...record };
}
function listingOpener(getPlugin) {
  const browser = getPlugin("core-plugin-browser");
  if (typeof browser?.openListing !== "function") return null;
  return (id, doc) => void browser.openListing("plugin", id, doc);
}

// src/match.ts
var NOT_RELEASED = "not-released";
var BEFORE = String.raw`\b(?:[Ii]nstall|[Aa]dd|[Tt]urn on)(?:\s+(?:or|and)\s+(?:update|enable|turn on))?(?:\s+the)?\s+["'“‘*_\x60\[]*`;
var AFTER = String.raw`(?![\p{L}\p{N}_-])`;
var literal = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var asksToInstall = (text) => /\b(?:install|add|turn on)\b/i.test(text);
function whichPlugin(text, plugins) {
  let best = null;
  for (const p of plugins) {
    if (best && p.name.length <= best.name.length) continue;
    if (new RegExp(BEFORE + literal(p.name) + AFTER, "u").test(text)) best = p;
  }
  if (best) return best.id;
  if (!/\binstall\b/i.test(text) || !/\breleased?\b/i.test(text)) return null;
  const mentioned = plugins.some((p) => new RegExp(String.raw`(?<![\p{L}\p{N}_-])` + literal(p.name) + AFTER, "u").test(text));
  return mentioned ? null : NOT_RELEASED;
}

// src/offers.ts
function offersFor(steps, data, plugins, standing, canOpen) {
  const out = { byKey: {}, finished: [] };
  const done = new Set(data.ticked);
  const held = new Set(data.unticked);
  for (const step of steps) {
    if (done.has(step.key)) continue;
    const id = whichPlugin(step.text, plugins);
    if (!id) continue;
    if (id === NOT_RELEASED) {
      out.byKey[step.key] = { line: "Not released yet" };
      continue;
    }
    const s = standing(id);
    if (s.on && (s.installedAt ?? 0) > step.closedAt && !held.has(step.key)) out.finished.push(step.key);
    else if (s.installed && !s.on) out.byKey[step.key] = { line: "Installed, but off: turn it on in Settings" };
    else if (!s.installed && canOpen) out.byKey[step.key] = { install: { id, name: plugins.find((p) => p.id === id).name } };
  }
  return out;
}

// src/published.ts
var INDEX_URL = "https://0snug0.github.io/helenite-extras/index.json";
var HOUR = 36e5;
function pluginsOf(index) {
  const entries = index?.entries;
  if (!Array.isArray(entries)) return null;
  return entries.flatMap((e) => {
    const { id, name, kind } = e ?? {};
    return kind === "plugin" && typeof id === "string" && /^[a-z0-9][a-z0-9._-]*$/i.test(id) && typeof name === "string" && name ? [{ id, name }] : [];
  });
}
var Published = class {
  constructor(get, changed) {
    this.get = get;
    this.changed = changed;
  }
  get;
  changed;
  /** Null until a read succeeds; a later failure keeps what was read. */
  plugins = null;
  tried = -Infinity;
  /** Reads the index unless it was tried within the hour. */
  async want(now) {
    if (now - this.tried < HOUR) return;
    this.tried = now;
    try {
      const plugins = pluginsOf(await this.get(INDEX_URL));
      if (!plugins) return;
      this.plugins = plugins;
      this.changed();
    } catch {
    }
  }
};

// src/queue.ts
function find(getPlugin) {
  const q = getPlugin("core-work-queue");
  return q && Array.isArray(q.snapshot?.tickets) ? q : null;
}
function readTickets(getPlugin) {
  return find(getPlugin)?.snapshot.tickets ?? null;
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
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");
var VIEW_TYPE = "next-steps";
var NextStepsView = class extends import_obsidian.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
  }
  host;
  page = "todo";
  topEl = null;
  bodyEl = null;
  shown = null;
  scrolls = { todo: 0, done: 0 };
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "Next steps";
  }
  getIcon() {
    return "list-checks";
  }
  getState() {
    return { page: this.page };
  }
  async setState(state, result) {
    this.page = state?.page === "done" ? "done" : "todo";
    this.draw();
    result.history = true;
    await super.setState(state, result);
  }
  async onOpen() {
    this.shown = null;
    this.contentEl.empty();
    this.contentEl.addClass("next-steps-view");
    this.topEl = this.contentEl.createDiv({ cls: "next-steps-top" });
    this.bodyEl = this.contentEl.createDiv({ cls: "next-steps-body" });
    this.draw();
  }
  async onClose() {
    this.topEl = this.bodyEl = null;
  }
  draw() {
    const { topEl: top, bodyEl: body } = this;
    if (!top || !body) return;
    const lists = this.host.lists();
    if (this.shown) this.scrolls[this.shown] = body.scrollTop;
    this.shown = this.page;
    const focused = this.focusMark(top.ownerDocument.activeElement);
    this.drawTop(top, lists);
    body.empty();
    this.drawBody(body, lists);
    body.scrollTop = this.scrolls[this.page];
    if (focused) this.refocus(focused);
  }
  focusables() {
    return Array.from(this.contentEl.querySelectorAll("button, input"));
  }
  focusMark(el) {
    const at = this.focusables().indexOf(el);
    if (at < 0) return null;
    const key = el.closest(".next-steps-step")?.dataset.key;
    return { at, key, what: el.dataset.what };
  }
  /** The same control of the same step; failing that, whatever is now in its place. */
  refocus({ at, key, what }) {
    const now = this.focusables();
    const row = key ? now.filter((el) => el.closest(".next-steps-step")?.dataset.key === key) : [];
    const same = row.find((el) => el.dataset.what === what) ?? row[0];
    (same ?? now[Math.min(at, now.length - 1)])?.focus({ preventScroll: true });
  }
  drawTop(top, lists) {
    top.empty();
    if (!lists) return;
    import_helenite.ui.segmented(top, {
      ariaLabel: "Show",
      value: this.page,
      options: [{ value: "todo", text: lists.todo.length ? `To do ${lists.todo.length}` : "To do" }, { value: "done", text: "Ticked off" }],
      onChange: (page) => {
        if (page !== this.page) void this.leaf.setViewState({ type: VIEW_TYPE, state: { page } });
      }
    });
  }
  drawBody(body, lists) {
    if (!lists) return void import_helenite.ui.emptyState(body, "Next steps needs the Work queue plugin. Turn it on in Settings.");
    const steps = lists[this.page];
    if (!steps.length) return void import_helenite.ui.emptyState(body, this.page === "todo" ? "Nothing left to do from finished tickets." : "Nothing ticked off yet.");
    for (const day of byDay(steps, Date.now())) {
      import_helenite.ui.sectionHeading(body, { title: day.label, extra: String(day.steps.length), level: 3 });
      for (const step of day.steps) this.drawStep(body, step, this.page === "todo" ? lists.offers[step.key] : void 0);
    }
  }
  drawStep(body, step, offer) {
    const row = body.createDiv({ cls: "next-steps-step" });
    row.dataset.key = step.key;
    const ticket = `${step.id} ${step.title}`;
    const list = import_helenite.ui.checkList(row, {
      label: ticket,
      // The part has one detail line, so a second one goes in it (styles.css keeps the break).
      options: [{ value: step.key, text: step.text, detail: offer?.line ? `${ticket}
${offer.line}` : ticket }],
      value: this.page === "done" ? [step.key] : [],
      onChange: (v) => void this.host.tick(step, v.includes(step.key))
    });
    list.el.querySelector("input").dataset.what = "tick";
    const install = offer?.install;
    if (install) {
      const button = import_helenite.ui.button(row, { text: "Install", onClick: () => this.host.openListing(install.id, row.ownerDocument) }).el;
      button.title = `Opens Community plugins on ${install.name}`;
      button.dataset.what = "install";
    }
    import_helenite.ui.button(row, { variant: "icon", icon: "arrow-up-right", label: `Open ${step.id}`, onClick: () => void this.host.openTicket(step.id) }).el.dataset.what = "open";
  }
};

// src/main.ts
var NextStepsPlugin = class extends import_obsidian2.Plugin {
  data = readData(null, Date.now());
  badge = null;
  drawn = "";
  published = new Published(
    async (url) => (await (0, import_obsidian2.requestUrl)({ url })).json,
    () => this.refresh()
  );
  async onload() {
    await this.load_();
    this.registerView(VIEW_TYPE, (leaf) => new NextStepsView(leaf, this));
    const ribbon = this.addRibbonIcon("list-checks", "Next steps", () => void this.openView());
    this.badge = import_helenite2.ui.countBadge(ribbon, 0, { overlay: true, max: 99, label: "steps to do" });
    this.addCommand({ id: "open", name: "Show", icon: "list-checks", callback: () => void this.openView() });
    this.addCommand({ id: "open-right", name: "Show in right sidebar", icon: "list-checks", callback: () => void this.openView(true) });
    this.registerEvent(this.app.workspace.on("work-queue:changed", () => this.refresh()));
    this.registerInterval(window.setInterval(() => this.refresh(), 5e3));
    this.app.workspace.onLayoutReady(() => this.refresh());
  }
  async load_() {
    const saved = await this.loadData();
    this.data = readData(saved, Date.now());
    if (typeof saved?.since !== "number") await this.saveData(this.data);
  }
  async onExternalSettingsChange() {
    await this.load_();
    this.refresh();
  }
  lists() {
    const tickets = readTickets((id) => this.plugin(id));
    if (!tickets) return null;
    const steps = stepsOf(tickets, this.data.since);
    const ticked = new Set(this.data.ticked);
    if (steps.some((s) => !ticked.has(s.key) && asksToInstall(s.text))) void this.published.want(Date.now());
    const opener = listingOpener((id) => this.plugin(id));
    const offers = offersFor(steps, this.data, this.published.plugins ?? [], (id) => standingOf(this.app, id), !!opener);
    for (const key of offers.finished) ticked.add(key);
    return { ...split(steps, ticked), offers: offers.byKey, finished: offers.finished };
  }
  openListing(id, doc) {
    listingOpener((p) => this.plugin(p))?.(id, doc);
  }
  plugin(id) {
    return this.app.plugins?.getPlugin?.(id);
  }
  /** Redraws when what shows has changed. */
  refresh() {
    const lists = this.lists();
    const now = JSON.stringify([lists, (/* @__PURE__ */ new Date()).toDateString()]);
    if (now === this.drawn) return;
    this.drawn = now;
    if (lists?.finished.length) {
      for (const key of lists.finished) this.data = setTick(this.data, key, true);
      void this.save();
    }
    this.badge?.set(lists?.todo.length ?? 0);
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof NextStepsView) leaf.view.draw();
  }
  async tick(step, on) {
    this.data = setTick(this.data, step.key, on);
    this.refresh();
    await this.save();
  }
  async save() {
    try {
      await this.saveData(this.data);
    } catch (e) {
      import_helenite2.ui.notice(`Could not save the tick: ${e instanceof Error ? e.message : String(e)}`, { kind: "error" });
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
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL3N0ZXBzLnRzIiwgIi4uL3NyYy9kYXRhLnRzIiwgIi4uL3NyYy9pbnN0YWxsZWQudHMiLCAiLi4vc3JjL21hdGNoLnRzIiwgIi4uL3NyYy9vZmZlcnMudHMiLCAiLi4vc3JjL3B1Ymxpc2hlZC50cyIsICIuLi9zcmMvcXVldWUudHMiLCAiLi4vc3JjL3ZpZXcudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIE5leHQgc3RlcHM6IHdoYXQgZmluaXNoZWQgd29yayBxdWV1ZSB0aWNrZXRzIGxlZnQgZm9yIHlvdSB0byBkbywgdGlja2VkIG9mZiBhcyB5b3UgZ28uXG5pbXBvcnQgeyBQbHVnaW4sIHJlcXVlc3RVcmwsIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgcmVhZERhdGEsIHNldFRpY2ssIHR5cGUgRGF0YSB9IGZyb20gJy4vZGF0YSc7XG5pbXBvcnQgeyBsaXN0aW5nT3BlbmVyLCBzdGFuZGluZ09mIH0gZnJvbSAnLi9pbnN0YWxsZWQnO1xuaW1wb3J0IHsgYXNrc1RvSW5zdGFsbCB9IGZyb20gJy4vbWF0Y2gnO1xuaW1wb3J0IHsgb2ZmZXJzRm9yIH0gZnJvbSAnLi9vZmZlcnMnO1xuaW1wb3J0IHsgUHVibGlzaGVkIH0gZnJvbSAnLi9wdWJsaXNoZWQnO1xuaW1wb3J0IHsgb3BlblRpY2tldCwgcmVhZFRpY2tldHMgfSBmcm9tICcuL3F1ZXVlJztcbmltcG9ydCB7IHNwbGl0LCBzdGVwc09mLCB0eXBlIFN0ZXAgfSBmcm9tICcuL3N0ZXBzJztcbmltcG9ydCB7IE5leHRTdGVwc1ZpZXcsIFZJRVdfVFlQRSwgdHlwZSBMaXN0cywgdHlwZSBTdGVwc0hvc3QgfSBmcm9tICcuL3ZpZXcnO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBOZXh0U3RlcHNQbHVnaW4gZXh0ZW5kcyBQbHVnaW4gaW1wbGVtZW50cyBTdGVwc0hvc3Qge1xuICBwcml2YXRlIGRhdGE6IERhdGEgPSByZWFkRGF0YShudWxsLCBEYXRlLm5vdygpKTtcbiAgcHJpdmF0ZSBiYWRnZTogeyBzZXQobjogbnVtYmVyKTogdm9pZCB9IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZHJhd24gPSAnJztcbiAgcHJpdmF0ZSBwdWJsaXNoZWQgPSBuZXcgUHVibGlzaGVkKFxuICAgIGFzeW5jICh1cmwpID0+IChhd2FpdCByZXF1ZXN0VXJsKHsgdXJsIH0pKS5qc29uLFxuICAgICgpID0+IHRoaXMucmVmcmVzaCgpLFxuICApO1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCB0aGlzLmxvYWRfKCk7XG4gICAgdGhpcy5yZWdpc3RlclZpZXcoVklFV19UWVBFLCAobGVhZjogV29ya3NwYWNlTGVhZikgPT4gbmV3IE5leHRTdGVwc1ZpZXcobGVhZiwgdGhpcykpO1xuICAgIGNvbnN0IHJpYmJvbiA9IHRoaXMuYWRkUmliYm9uSWNvbignbGlzdC1jaGVja3MnLCAnTmV4dCBzdGVwcycsICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldygpKTtcbiAgICB0aGlzLmJhZGdlID0gdWkuY291bnRCYWRnZShyaWJib24sIDAsIHsgb3ZlcmxheTogdHJ1ZSwgbWF4OiA5OSwgbGFiZWw6ICdzdGVwcyB0byBkbycgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdvcGVuJywgbmFtZTogJ1Nob3cnLCBpY29uOiAnbGlzdC1jaGVja3MnLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLm9wZW5WaWV3KCkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdvcGVuLXJpZ2h0JywgbmFtZTogJ1Nob3cgaW4gcmlnaHQgc2lkZWJhcicsIGljb246ICdsaXN0LWNoZWNrcycsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMub3BlblZpZXcodHJ1ZSkgfSk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KCh0aGlzLmFwcC53b3Jrc3BhY2UgYXMgYW55KS5vbignd29yay1xdWV1ZTpjaGFuZ2VkJywgKCkgPT4gdGhpcy5yZWZyZXNoKCkpKTtcbiAgICAvLyBUaGUgcXVldWUgdHVybmVkIG9uIG9yIG9mZiBzYXlzIG5vdGhpbmcsIGFuZCBtaWRuaWdodCByZW5hbWVzIHRoZSBkYXlzLlxuICAgIHRoaXMucmVnaXN0ZXJJbnRlcnZhbCh3aW5kb3cuc2V0SW50ZXJ2YWwoKCkgPT4gdGhpcy5yZWZyZXNoKCksIDUwMDApKTtcbiAgICB0aGlzLmFwcC53b3Jrc3BhY2Uub25MYXlvdXRSZWFkeSgoKSA9PiB0aGlzLnJlZnJlc2goKSk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGxvYWRfKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHNhdmVkID0gKGF3YWl0IHRoaXMubG9hZERhdGEoKSkgYXMgeyBzaW5jZT86IHVua25vd24gfSB8IG51bGw7XG4gICAgdGhpcy5kYXRhID0gcmVhZERhdGEoc2F2ZWQsIERhdGUubm93KCkpO1xuICAgIGlmICh0eXBlb2Ygc2F2ZWQ/LnNpbmNlICE9PSAnbnVtYmVyJykgYXdhaXQgdGhpcy5zYXZlRGF0YSh0aGlzLmRhdGEpO1xuICB9XG5cbiAgYXN5bmMgb25FeHRlcm5hbFNldHRpbmdzQ2hhbmdlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMubG9hZF8oKTtcbiAgICB0aGlzLnJlZnJlc2goKTtcbiAgfVxuXG4gIGxpc3RzKCk6IExpc3RzIHwgbnVsbCB7XG4gICAgY29uc3QgdGlja2V0cyA9IHJlYWRUaWNrZXRzKChpZCkgPT4gdGhpcy5wbHVnaW4oaWQpKTtcbiAgICBpZiAoIXRpY2tldHMpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IHN0ZXBzID0gc3RlcHNPZih0aWNrZXRzLCB0aGlzLmRhdGEuc2luY2UpO1xuICAgIGNvbnN0IHRpY2tlZCA9IG5ldyBTZXQodGhpcy5kYXRhLnRpY2tlZCk7XG4gICAgaWYgKHN0ZXBzLnNvbWUoKHMpID0+ICF0aWNrZWQuaGFzKHMua2V5KSAmJiBhc2tzVG9JbnN0YWxsKHMudGV4dCkpKSB2b2lkIHRoaXMucHVibGlzaGVkLndhbnQoRGF0ZS5ub3coKSk7XG4gICAgY29uc3Qgb3BlbmVyID0gbGlzdGluZ09wZW5lcigoaWQpID0+IHRoaXMucGx1Z2luKGlkKSk7XG4gICAgY29uc3Qgb2ZmZXJzID0gb2ZmZXJzRm9yKHN0ZXBzLCB0aGlzLmRhdGEsIHRoaXMucHVibGlzaGVkLnBsdWdpbnMgPz8gW10sIChpZCkgPT4gc3RhbmRpbmdPZih0aGlzLmFwcCwgaWQpLCAhIW9wZW5lcik7XG4gICAgZm9yIChjb25zdCBrZXkgb2Ygb2ZmZXJzLmZpbmlzaGVkKSB0aWNrZWQuYWRkKGtleSk7XG4gICAgcmV0dXJuIHsgLi4uc3BsaXQoc3RlcHMsIHRpY2tlZCksIG9mZmVyczogb2ZmZXJzLmJ5S2V5LCBmaW5pc2hlZDogb2ZmZXJzLmZpbmlzaGVkIH07XG4gIH1cblxuICBvcGVuTGlzdGluZyhpZDogc3RyaW5nLCBkb2M6IERvY3VtZW50KTogdm9pZCB7XG4gICAgbGlzdGluZ09wZW5lcigocCkgPT4gdGhpcy5wbHVnaW4ocCkpPy4oaWQsIGRvYyk7XG4gIH1cblxuICBwcml2YXRlIHBsdWdpbihpZDogc3RyaW5nKTogdW5rbm93biB7XG4gICAgcmV0dXJuICh0aGlzLmFwcCBhcyBhbnkpLnBsdWdpbnM/LmdldFBsdWdpbj8uKGlkKTtcbiAgfVxuXG4gIC8qKiBSZWRyYXdzIHdoZW4gd2hhdCBzaG93cyBoYXMgY2hhbmdlZC4gKi9cbiAgcmVmcmVzaCgpOiB2b2lkIHtcbiAgICBjb25zdCBsaXN0cyA9IHRoaXMubGlzdHMoKTtcbiAgICBjb25zdCBub3cgPSBKU09OLnN0cmluZ2lmeShbbGlzdHMsIG5ldyBEYXRlKCkudG9EYXRlU3RyaW5nKCldKTtcbiAgICBpZiAobm93ID09PSB0aGlzLmRyYXduKSByZXR1cm47XG4gICAgdGhpcy5kcmF3biA9IG5vdztcbiAgICBpZiAobGlzdHM/LmZpbmlzaGVkLmxlbmd0aCkge1xuICAgICAgZm9yIChjb25zdCBrZXkgb2YgbGlzdHMuZmluaXNoZWQpIHRoaXMuZGF0YSA9IHNldFRpY2sodGhpcy5kYXRhLCBrZXksIHRydWUpO1xuICAgICAgdm9pZCB0aGlzLnNhdmUoKTtcbiAgICB9XG4gICAgdGhpcy5iYWRnZT8uc2V0KGxpc3RzPy50b2RvLmxlbmd0aCA/PyAwKTtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpKSBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgTmV4dFN0ZXBzVmlldykgbGVhZi52aWV3LmRyYXcoKTtcbiAgfVxuXG4gIGFzeW5jIHRpY2soc3RlcDogU3RlcCwgb246IGJvb2xlYW4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmRhdGEgPSBzZXRUaWNrKHRoaXMuZGF0YSwgc3RlcC5rZXksIG9uKTtcbiAgICB0aGlzLnJlZnJlc2goKTtcbiAgICBhd2FpdCB0aGlzLnNhdmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgc2F2ZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgdGhpcy5zYXZlRGF0YSh0aGlzLmRhdGEpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIHVpLm5vdGljZShgQ291bGQgbm90IHNhdmUgdGhlIHRpY2s6ICR7ZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpfWAsIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgICB9XG4gIH1cblxuICBhc3luYyBvcGVuVGlja2V0KGlkOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoIShhd2FpdCBvcGVuVGlja2V0KChwKSA9PiB0aGlzLnBsdWdpbihwKSwgaWQpKSkgdWkubm90aWNlKGBDb3VsZCBub3Qgb3BlbiAke2lkfSBpbiB0aGUgd29yayBxdWV1ZS5gLCB7IGtpbmQ6ICdlcnJvcicgfSk7XG4gIH1cblxuICBhc3luYyBvcGVuVmlldyhyaWdodCA9IGZhbHNlKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgeyB3b3Jrc3BhY2UgfSA9IHRoaXMuYXBwO1xuICAgIGNvbnN0IGV4aXN0aW5nID0gd29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpLmZpbmQoKGwpID0+ICFyaWdodCB8fCBsLmdldFJvb3QoKSA9PT0gd29ya3NwYWNlLnJpZ2h0U3BsaXQpO1xuICAgIGNvbnN0IGxlYWYgPSBleGlzdGluZyA/PyAocmlnaHQgPyB3b3Jrc3BhY2UuZ2V0UmlnaHRMZWFmKGZhbHNlKSA6IHdvcmtzcGFjZS5nZXRMZWFmKCd0YWInKSk7XG4gICAgaWYgKCFsZWFmKSByZXR1cm47XG4gICAgaWYgKCFleGlzdGluZykgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1RZUEUsIGFjdGl2ZTogdHJ1ZSB9KTtcbiAgICBhd2FpdCB3b3Jrc3BhY2UucmV2ZWFsTGVhZihsZWFmKTtcbiAgfVxufVxuIiwgIi8vIFBpY2tzIHRoZSBzdGVwcyBmaW5pc2hlZCB0aWNrZXRzIGxlZnQgZm9yIHRoZSB1c2VyLiBQdXJlOiB0aGUgdGlja3MgYXJlIGtleXMsIHRoZSB0aWNrZXRzIGFyZSBuZXZlciBjaGFuZ2VkLlxuXG5leHBvcnQgaW50ZXJmYWNlIFN0ZXBUaWNrZXQge1xuICBpZDogc3RyaW5nO1xuICB0aXRsZTogc3RyaW5nO1xuICBzdGF0dXM6IHN0cmluZztcbiAgY2xvc2VkPzogc3RyaW5nO1xuICB1cGRhdGVkPzogc3RyaW5nO1xuICBjcmVhdGVkPzogc3RyaW5nO1xuICAvKiogV2hhdCB0aGUgcXVldWUgc2F5cyB0aGUgdXNlciBkb2VzIG5leHQ7IGFic2VudCB3aGVuIHRoZXJlIGlzIG5vdGhpbmcuICovXG4gIG5leHQ/OiBzdHJpbmc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU3RlcCB7XG4gIC8qKiBUaGUgdGlja2V0IGFuZCB3aGVuIGl0IHdhcyBjbG9zZWQ6IGEgdGlja2V0IGNsb3NlZCBhZ2FpbiBpcyBhIG5ldyBzdGVwLiAqL1xuICBrZXk6IHN0cmluZztcbiAgaWQ6IHN0cmluZztcbiAgdGl0bGU6IHN0cmluZztcbiAgdGV4dDogc3RyaW5nO1xuICBjbG9zZWRBdDogbnVtYmVyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIERheSB7XG4gIGxhYmVsOiBzdHJpbmc7XG4gIHN0ZXBzOiBTdGVwW107XG59XG5cbi8qKiBIb3cgZmFyIGJhY2sgdGhlIGZpcnN0IGxvb2sgZ29lcy4gKi9cbmV4cG9ydCBjb25zdCBGSVJTVF9MT09LX0RBWVMgPSAxNDtcblxuZXhwb3J0IGNvbnN0IGZpcnN0U2luY2UgPSAobm93OiBudW1iZXIpOiBudW1iZXIgPT4gbm93IC0gRklSU1RfTE9PS19EQVlTICogODZfNDAwXzAwMDtcblxuY29uc3QgQ0xPU0VEID0gbmV3IFNldChbJ2RvbmUnLCAnZHJvcHBlZCddKTtcbi8vIFRoZSBxdWV1ZSBrZWVwcyBubyBzdGVwIGZvciBhIGJhcmUgXCJOb3RoaW5nIGZvciB5b3UgdG8gZG9cIiwgYnV0IGtlZXBzIG9uZSB3aXRoIGEgc2VudGVuY2UgYWZ0ZXIgaXQuXG5jb25zdCBOT1RISU5HID0gL15ub3RoaW5nKCBlbHNlfCBtb3JlKT8oIGZvciB5b3UpPyggdG8gZG8pPyggaGVyZSk/KCAqKFsuOyw6IShcdTIwMTRcdTIwMTMtXXwkKSkvaTtcbi8qKiBcIm5vd1wiIG9yIFwieWV0XCIgd2l0aCBub3RoaW5nIGFmdGVyIGl0LiBXaXRoIG1vcmUgYWZ0ZXIgaXQsIHRoYXQgbmFtZXMgYSBzdGVwIGZvciBsYXRlciwgc28gaXQgc3RheXMuICovXG5jb25zdCBOT1RfWUVUID0gL15ub3RoaW5nKCBlbHNlfCBtb3JlKT8oIGZvciB5b3UpPyggdG8gZG8pPyAobm93fHlldClbLiFdPyQvaTtcblxuLyoqIFRoZSBjbG9zZWQgdGlja2V0cyB3aXRoIGEgc3RlcCwgY2xvc2VkIGF0IGBzaW5jZWAgb3IgbGF0ZXIsIG5ld2VzdCBmaXJzdC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzdGVwc09mKHRpY2tldHM6IHJlYWRvbmx5IFN0ZXBUaWNrZXRbXSwgc2luY2U6IG51bWJlcik6IFN0ZXBbXSB7XG4gIGNvbnN0IG91dDogU3RlcFtdID0gW107XG4gIGZvciAoY29uc3QgdCBvZiB0aWNrZXRzKSB7XG4gICAgaWYgKCF0IHx8ICFDTE9TRUQuaGFzKHQuc3RhdHVzKSB8fCB0eXBlb2YgdC5uZXh0ICE9PSAnc3RyaW5nJykgY29udGludWU7XG4gICAgY29uc3QgdGV4dCA9IHQubmV4dC50cmltKCk7XG4gICAgaWYgKCF0ZXh0IHx8IE5PVEhJTkcudGVzdCh0ZXh0KSB8fCBOT1RfWUVULnRlc3QodGV4dCkpIGNvbnRpbnVlO1xuICAgIGNvbnN0IHN0YW1wID0gdC5jbG9zZWQgfHwgdC51cGRhdGVkIHx8IHQuY3JlYXRlZCB8fCAnJztcbiAgICBjb25zdCBjbG9zZWRBdCA9IERhdGUucGFyc2Uoc3RhbXApO1xuICAgIGlmICghKGNsb3NlZEF0ID49IHNpbmNlKSkgY29udGludWU7XG4gICAgb3V0LnB1c2goeyBrZXk6IGAke3QuaWR9QCR7c3RhbXB9YCwgaWQ6IHQuaWQsIHRpdGxlOiB0LnRpdGxlLCB0ZXh0LCBjbG9zZWRBdCB9KTtcbiAgfVxuICByZXR1cm4gb3V0LnNvcnQoKGEsIGIpID0+IGIuY2xvc2VkQXQgLSBhLmNsb3NlZEF0IHx8IGEuaWQubG9jYWxlQ29tcGFyZShiLmlkKSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBzcGxpdChzdGVwczogcmVhZG9ubHkgU3RlcFtdLCB0aWNrZWQ6IFJlYWRvbmx5U2V0PHN0cmluZz4pOiB7IHRvZG86IFN0ZXBbXTsgZG9uZTogU3RlcFtdIH0ge1xuICByZXR1cm4geyB0b2RvOiBzdGVwcy5maWx0ZXIoKHMpID0+ICF0aWNrZWQuaGFzKHMua2V5KSksIGRvbmU6IHN0ZXBzLmZpbHRlcigocykgPT4gdGlja2VkLmhhcyhzLmtleSkpIH07XG59XG5cbmNvbnN0IHN0YXJ0T2ZEYXkgPSAoYXQ6IG51bWJlcik6IG51bWJlciA9PiBuZXcgRGF0ZShhdCkuc2V0SG91cnMoMCwgMCwgMCwgMCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBkYXlMYWJlbChhdDogbnVtYmVyLCBub3c6IG51bWJlcik6IHN0cmluZyB7XG4gIC8vIFJvdW5kZWQ6IGEgZGF5IG5leHQgdG8gYSBjbG9jayBjaGFuZ2UgaXMgbm90IGV4YWN0bHkgMjQgaG91cnMuXG4gIGNvbnN0IGJhY2sgPSBNYXRoLnJvdW5kKChzdGFydE9mRGF5KG5vdykgLSBzdGFydE9mRGF5KGF0KSkgLyA4Nl80MDBfMDAwKTtcbiAgaWYgKGJhY2sgPT09IDApIHJldHVybiAnVG9kYXknO1xuICBpZiAoYmFjayA9PT0gMSkgcmV0dXJuICdZZXN0ZXJkYXknO1xuICBjb25zdCB5ZWFyID0gbmV3IERhdGUoYXQpLmdldEZ1bGxZZWFyKCkgPT09IG5ldyBEYXRlKG5vdykuZ2V0RnVsbFllYXIoKSA/IHt9IDogeyB5ZWFyOiAnbnVtZXJpYycgYXMgY29uc3QgfTtcbiAgcmV0dXJuIG5ldyBEYXRlKGF0KS50b0xvY2FsZURhdGVTdHJpbmcoJ2VuLUdCJywgeyB3ZWVrZGF5OiAnc2hvcnQnLCBkYXk6ICdudW1lcmljJywgbW9udGg6ICdzaG9ydCcsIC4uLnllYXIgfSk7XG59XG5cbi8qKiBTdGVwcyBhbHJlYWR5IG5ld2VzdCBmaXJzdCwgZ3JvdXBlZCBieSB0aGUgbG9jYWwgZGF5IHRoZXkgd2VyZSBjbG9zZWQuICovXG5leHBvcnQgZnVuY3Rpb24gYnlEYXkoc3RlcHM6IHJlYWRvbmx5IFN0ZXBbXSwgbm93OiBudW1iZXIpOiBEYXlbXSB7XG4gIGNvbnN0IGRheXM6IERheVtdID0gW107XG4gIGZvciAoY29uc3QgcyBvZiBzdGVwcykge1xuICAgIGNvbnN0IGxhYmVsID0gZGF5TGFiZWwocy5jbG9zZWRBdCwgbm93KTtcbiAgICBjb25zdCBsYXN0ID0gZGF5c1tkYXlzLmxlbmd0aCAtIDFdO1xuICAgIGlmIChsYXN0Py5sYWJlbCA9PT0gbGFiZWwpIGxhc3Quc3RlcHMucHVzaChzKTtcbiAgICBlbHNlIGRheXMucHVzaCh7IGxhYmVsLCBzdGVwczogW3NdIH0pO1xuICB9XG4gIHJldHVybiBkYXlzO1xufVxuIiwgIi8vIFdoYXQgdGhlIHBsdWdpbiBrZWVwczogd2hlbiBpdCB3YXMgZmlyc3QgdHVybmVkIG9uIChsZXNzIHRoZSBmaXJzdCBsb29rKSwgd2hhdCB3YXMgdGlja2VkLCBhbmQgd2hhdCB3YXMgdW50aWNrZWQuXG5pbXBvcnQgeyBmaXJzdFNpbmNlIH0gZnJvbSAnLi9zdGVwcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgRGF0YSB7XG4gIHNpbmNlOiBudW1iZXI7XG4gIHRpY2tlZDogc3RyaW5nW107XG4gIC8qKiBVbnRpY2tlZCBieSBoYW5kOiBhIHN0ZXAgaGVyZSBuZXZlciB0aWNrcyBpdHNlbGYgYWdhaW4uICovXG4gIHVudGlja2VkOiBzdHJpbmdbXTtcbn1cblxuY29uc3Qga2V5cyA9ICh2OiB1bmtub3duKTogc3RyaW5nW10gPT4gKEFycmF5LmlzQXJyYXkodikgPyB2LmZpbHRlcigoayk6IGsgaXMgc3RyaW5nID0+IHR5cGVvZiBrID09PSAnc3RyaW5nJykgOiBbXSk7XG5cbmV4cG9ydCBmdW5jdGlvbiByZWFkRGF0YShzYXZlZDogdW5rbm93biwgbm93OiBudW1iZXIpOiBEYXRhIHtcbiAgY29uc3QgZCA9IChzYXZlZCA/PyB7fSkgYXMgeyBzaW5jZT86IHVua25vd247IHRpY2tlZD86IHVua25vd247IHVudGlja2VkPzogdW5rbm93biB9O1xuICByZXR1cm4ge1xuICAgIHNpbmNlOiB0eXBlb2YgZC5zaW5jZSA9PT0gJ251bWJlcicgJiYgTnVtYmVyLmlzRmluaXRlKGQuc2luY2UpID8gZC5zaW5jZSA6IGZpcnN0U2luY2Uobm93KSxcbiAgICB0aWNrZWQ6IGtleXMoZC50aWNrZWQpLFxuICAgIHVudGlja2VkOiBrZXlzKGQudW50aWNrZWQpLFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gc2V0VGljayhkYXRhOiBEYXRhLCBrZXk6IHN0cmluZywgb246IGJvb2xlYW4pOiBEYXRhIHtcbiAgY29uc3QgdGlja2VkID0gZGF0YS50aWNrZWQuZmlsdGVyKChrKSA9PiBrICE9PSBrZXkpO1xuICBjb25zdCB1bnRpY2tlZCA9IGRhdGEudW50aWNrZWQuZmlsdGVyKChrKSA9PiBrICE9PSBrZXkpO1xuICByZXR1cm4geyBzaW5jZTogZGF0YS5zaW5jZSwgdGlja2VkOiBvbiA/IFsuLi50aWNrZWQsIGtleV0gOiB0aWNrZWQsIHVudGlja2VkOiBvbiA/IHVudGlja2VkIDogWy4uLnVudGlja2VkLCBrZXldIH07XG59XG4iLCAiLy8gSG93IGEgcGx1Z2luIHN0YW5kcyBoZXJlLCBhbmQgdGhlIGNhbGwgdGhhdCBvcGVucyBDb21tdW5pdHkgcGx1Z2lucyBvbiBpdC4gSGVsZW5pdGUncyBpbnRlcm5hbHM6IGVhY2ggb25lIGlzIGd1YXJkZWQuXG5pbXBvcnQgZnMgZnJvbSAnbm9kZTpmcyc7XG5pbXBvcnQgcGF0aCBmcm9tICdub2RlOnBhdGgnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFN0YW5kaW5nIHtcbiAgaW5zdGFsbGVkOiBib29sZWFuO1xuICAvKiogUnVubmluZyBpbiB0aGlzIHdpbmRvdy4gKi9cbiAgb246IGJvb2xlYW47XG4gIC8qKiBXaGVuIENvbW11bml0eSBwbHVnaW5zIGluc3RhbGxlZCBpdDsgYWJzZW50IGZvciBhIGNvcHkgcHV0IHRoZXJlIGJ5IGhhbmQuICovXG4gIGluc3RhbGxlZEF0PzogbnVtYmVyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFJvb3RzIHtcbiAgdXNlclJvb3Q/OiBzdHJpbmc7XG4gIGJhc2VQYXRoPzogc3RyaW5nO1xuICBjb25maWdEaXI6IHN0cmluZztcbn1cblxuY29uc3QgUkVDT1JEID0gJy5oZWxlbml0ZS1pbnN0YWxsLmpzb24nO1xuXG4vKiogVGhlIHJlY29yZCBvZiB0aGUgY29weSB0aGF0IHJ1bnM6IHRoZSBwcm9qZWN0J3Mgb3duIGJlZm9yZSB0aGUgb25lIGluIHlvdXIgZm9sZGVyLiAqL1xuZnVuY3Rpb24gcmVjb3JkT2YoaWQ6IHN0cmluZywgcm9vdHM6IFJvb3RzKTogeyBpbnN0YWxsZWRBdD86IG51bWJlciB9IHwgbnVsbCB7XG4gIGNvbnN0IGRpcnMgPSBbXG4gICAgcm9vdHMuYmFzZVBhdGggJiYgcGF0aC5qb2luKHJvb3RzLmJhc2VQYXRoLCByb290cy5jb25maWdEaXIsICdwbHVnaW5zJywgaWQpLFxuICAgIHJvb3RzLnVzZXJSb290ICYmIHBhdGguam9pbihyb290cy51c2VyUm9vdCwgJ3BsdWdpbnMnLCBpZCksXG4gIF07XG4gIGZvciAoY29uc3QgZGlyIG9mIGRpcnMpIHtcbiAgICBpZiAoIWRpcikgY29udGludWU7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHJlY29yZCA9IEpTT04ucGFyc2UoZnMucmVhZEZpbGVTeW5jKHBhdGguam9pbihkaXIsIFJFQ09SRCksICd1dGY4JykpIGFzIHsgaW5zdGFsbGVkQXQ/OiB1bmtub3duIH07XG4gICAgICBjb25zdCBhdCA9IERhdGUucGFyc2UoU3RyaW5nKHJlY29yZD8uaW5zdGFsbGVkQXQpKTtcbiAgICAgIHJldHVybiBOdW1iZXIuaXNGaW5pdGUoYXQpID8geyBpbnN0YWxsZWRBdDogYXQgfSA6IHt9O1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gTm8gcmVjb3JkIGhlcmUuXG4gICAgfVxuICB9XG4gIHJldHVybiBudWxsO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gc3RhbmRpbmdPZihhcHA6IHVua25vd24sIGlkOiBzdHJpbmcpOiBTdGFuZGluZyB7XG4gIGNvbnN0IGEgPSBhcHAgYXMgYW55O1xuICBjb25zdCByb290czogUm9vdHMgPSB7IHVzZXJSb290OiBhLnZhdWx0Py51c2VyUm9vdCwgYmFzZVBhdGg6IGEudmF1bHQ/LmFkYXB0ZXI/LmdldEJhc2VQYXRoPy4oKSwgY29uZmlnRGlyOiBhLnZhdWx0Py5jb25maWdEaXIgPz8gJycgfTtcbiAgY29uc3QgcmVjb3JkID0gcmVjb3JkT2YoaWQsIHJvb3RzKTtcbiAgY29uc3Qgb24gPSAhIWEucGx1Z2lucz8uZ2V0UGx1Z2luPy4oaWQpO1xuICByZXR1cm4geyBpbnN0YWxsZWQ6IG9uIHx8ICEhcmVjb3JkIHx8ICEhYS5wbHVnaW5zPy5tYW5pZmVzdHM/LltpZF0sIG9uLCAuLi5yZWNvcmQgfTtcbn1cblxuLyoqIE51bGwgd2hlbiBDb21tdW5pdHkgcGx1Z2lucyBpcyBvZmYsIG9yIGFuIG9sZGVyIEhlbGVuaXRlIHRoYXQgY2Fubm90IG9wZW4gb24gb25lIGl0ZW0uICovXG5leHBvcnQgZnVuY3Rpb24gbGlzdGluZ09wZW5lcihnZXRQbHVnaW46IChpZDogc3RyaW5nKSA9PiB1bmtub3duKTogKChpZDogc3RyaW5nLCBkb2M6IERvY3VtZW50KSA9PiB2b2lkKSB8IG51bGwge1xuICBjb25zdCBicm93c2VyID0gZ2V0UGx1Z2luKCdjb3JlLXBsdWdpbi1icm93c2VyJykgYXMgeyBvcGVuTGlzdGluZz8oa2luZDogJ3BsdWdpbicsIGlkOiBzdHJpbmcsIGRvYz86IERvY3VtZW50KTogdW5rbm93biB9IHwgbnVsbCB8IHVuZGVmaW5lZDtcbiAgaWYgKHR5cGVvZiBicm93c2VyPy5vcGVuTGlzdGluZyAhPT0gJ2Z1bmN0aW9uJykgcmV0dXJuIG51bGw7XG4gIHJldHVybiAoaWQsIGRvYykgPT4gdm9pZCBicm93c2VyLm9wZW5MaXN0aW5nISgncGx1Z2luJywgaWQsIGRvYyk7XG59XG4iLCAiLy8gV2hpY2ggcHVibGlzaGVkIHBsdWdpbiBhIHN0ZXAgYXNrcyBmb3IuIFB1cmU6IHRoZSBzdGVwJ3MgdGV4dCBhbmQgdGhlIGNhdGFsb2cncyBwbHVnaW5zLCBub3RoaW5nIGVsc2UuXG5cbmV4cG9ydCBpbnRlcmZhY2UgUHVibGlzaGVkUGx1Z2luIHtcbiAgaWQ6IHN0cmluZztcbiAgbmFtZTogc3RyaW5nO1xufVxuXG5leHBvcnQgY29uc3QgTk9UX1JFTEVBU0VEID0gJ25vdC1yZWxlYXNlZCc7XG5cbi8vIFwiaW5zdGFsbFwiLCBcImFkZFwiIG9yIFwidHVybiBvblwiLCBtYXliZSBcIm9yIHVwZGF0ZVwiLCBcInRoZVwiIGFuZCBhIHF1b3RlIG9yIGJvbGQgbWFyaywgdGhlbiB0aGUgbmFtZS5cbmNvbnN0IEJFRk9SRSA9IFN0cmluZy5yYXdgXFxiKD86W0lpXW5zdGFsbHxbQWFdZGR8W1R0XXVybiBvbikoPzpcXHMrKD86b3J8YW5kKVxccysoPzp1cGRhdGV8ZW5hYmxlfHR1cm4gb24pKT8oPzpcXHMrdGhlKT9cXHMrW1wiJ1x1MjAxQ1x1MjAxOCpfXFx4NjBcXFtdKmA7XG5jb25zdCBBRlRFUiA9IFN0cmluZy5yYXdgKD8hW1xccHtMfVxccHtOfV8tXSlgO1xuXG5jb25zdCBsaXRlcmFsID0gKHM6IHN0cmluZyk6IHN0cmluZyA9PiBzLnJlcGxhY2UoL1suKis/XiR7fSgpfFtcXF1cXFxcXS9nLCAnXFxcXCQmJyk7XG5cbi8qKiBXaGV0aGVyIGEgc3RlcCBhc2tzIGZvciBzb21ldGhpbmcgdG8gYmUgaW5zdGFsbGVkIGF0IGFsbDogdGhlIG9ubHkgcmVhc29uIHRvIHJlYWQgd2hhdCBpcyBwdWJsaXNoZWQuICovXG5leHBvcnQgY29uc3QgYXNrc1RvSW5zdGFsbCA9ICh0ZXh0OiBzdHJpbmcpOiBib29sZWFuID0+IC9cXGIoPzppbnN0YWxsfGFkZHx0dXJuIG9uKVxcYi9pLnRlc3QodGV4dCk7XG5cbi8qKlxuICogQSBwbHVnaW4ncyBpZCB3aGVuIHRoZSBzdGVwIG5hbWVzIGl0IHJpZ2h0IGFmdGVyIHRoZSB2ZXJiLCB3aXRoIGl0cyBjYXBpdGFsczogdGhlIGxvbmdlc3QgbmFtZSB3aW5zLlxuICogTk9UX1JFTEVBU0VEIHdoZW4gdGhlIHN0ZXAgc3BlYWtzIG9mIGluc3RhbGxpbmcgYW5kIG9mIGEgcmVsZWFzZSBhbmQgbm8gcHVibGlzaGVkIHBsdWdpbiBpcyBtZW50aW9uZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiB3aGljaFBsdWdpbih0ZXh0OiBzdHJpbmcsIHBsdWdpbnM6IHJlYWRvbmx5IFB1Ymxpc2hlZFBsdWdpbltdKTogc3RyaW5nIHwgbnVsbCB7XG4gIGxldCBiZXN0OiBQdWJsaXNoZWRQbHVnaW4gfCBudWxsID0gbnVsbDtcbiAgZm9yIChjb25zdCBwIG9mIHBsdWdpbnMpIHtcbiAgICBpZiAoYmVzdCAmJiBwLm5hbWUubGVuZ3RoIDw9IGJlc3QubmFtZS5sZW5ndGgpIGNvbnRpbnVlO1xuICAgIGlmIChuZXcgUmVnRXhwKEJFRk9SRSArIGxpdGVyYWwocC5uYW1lKSArIEFGVEVSLCAndScpLnRlc3QodGV4dCkpIGJlc3QgPSBwO1xuICB9XG4gIGlmIChiZXN0KSByZXR1cm4gYmVzdC5pZDtcbiAgaWYgKCEvXFxiaW5zdGFsbFxcYi9pLnRlc3QodGV4dCkgfHwgIS9cXGJyZWxlYXNlZD9cXGIvaS50ZXN0KHRleHQpKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgbWVudGlvbmVkID0gcGx1Z2lucy5zb21lKChwKSA9PiBuZXcgUmVnRXhwKFN0cmluZy5yYXdgKD88IVtcXHB7TH1cXHB7Tn1fLV0pYCArIGxpdGVyYWwocC5uYW1lKSArIEFGVEVSLCAndScpLnRlc3QodGV4dCkpO1xuICByZXR1cm4gbWVudGlvbmVkID8gbnVsbCA6IE5PVF9SRUxFQVNFRDtcbn1cbiIsICIvLyBXaGF0IGEgc3RlcCB0aGF0IGFza3MgZm9yIGEgcGx1Z2luIGdldHM6IGEgbGluZSB1bmRlciBpdHMgdGlja2V0LCBhbiBJbnN0YWxsIGJ1dHRvbiwgb3IgYSB0aWNrLlxuaW1wb3J0IHR5cGUgeyBEYXRhIH0gZnJvbSAnLi9kYXRhJztcbmltcG9ydCB0eXBlIHsgU3RhbmRpbmcgfSBmcm9tICcuL2luc3RhbGxlZCc7XG5pbXBvcnQgeyBOT1RfUkVMRUFTRUQsIHdoaWNoUGx1Z2luLCB0eXBlIFB1Ymxpc2hlZFBsdWdpbiB9IGZyb20gJy4vbWF0Y2gnO1xuaW1wb3J0IHR5cGUgeyBTdGVwIH0gZnJvbSAnLi9zdGVwcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgT2ZmZXIge1xuICAvKiogQSBzZWNvbmQgbGluZSB1bmRlciB0aGUgdGlja2V0LiAqL1xuICBsaW5lPzogc3RyaW5nO1xuICAvKiogVGhlIHBsdWdpbiBpdHMgSW5zdGFsbCBidXR0b24gb3BlbnMuICovXG4gIGluc3RhbGw/OiB7IGlkOiBzdHJpbmc7IG5hbWU6IHN0cmluZyB9O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIE9mZmVycyB7XG4gIGJ5S2V5OiBSZWNvcmQ8c3RyaW5nLCBPZmZlcj47XG4gIC8qKiBVbnRpY2tlZCBzdGVwcyB3aG9zZSBwbHVnaW4gaXMgb24gYW5kIHdhcyBpbnN0YWxsZWQgYWZ0ZXIgdGhlaXIgdGlja2V0IGNsb3NlZC4gKi9cbiAgZmluaXNoZWQ6IHN0cmluZ1tdO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gb2ZmZXJzRm9yKHN0ZXBzOiByZWFkb25seSBTdGVwW10sIGRhdGE6IERhdGEsIHBsdWdpbnM6IHJlYWRvbmx5IFB1Ymxpc2hlZFBsdWdpbltdLCBzdGFuZGluZzogKGlkOiBzdHJpbmcpID0+IFN0YW5kaW5nLCBjYW5PcGVuOiBib29sZWFuKTogT2ZmZXJzIHtcbiAgY29uc3Qgb3V0OiBPZmZlcnMgPSB7IGJ5S2V5OiB7fSwgZmluaXNoZWQ6IFtdIH07XG4gIGNvbnN0IGRvbmUgPSBuZXcgU2V0KGRhdGEudGlja2VkKTtcbiAgY29uc3QgaGVsZCA9IG5ldyBTZXQoZGF0YS51bnRpY2tlZCk7XG4gIGZvciAoY29uc3Qgc3RlcCBvZiBzdGVwcykge1xuICAgIGlmIChkb25lLmhhcyhzdGVwLmtleSkpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGlkID0gd2hpY2hQbHVnaW4oc3RlcC50ZXh0LCBwbHVnaW5zKTtcbiAgICBpZiAoIWlkKSBjb250aW51ZTtcbiAgICBpZiAoaWQgPT09IE5PVF9SRUxFQVNFRCkge1xuICAgICAgb3V0LmJ5S2V5W3N0ZXAua2V5XSA9IHsgbGluZTogJ05vdCByZWxlYXNlZCB5ZXQnIH07XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgY29uc3QgcyA9IHN0YW5kaW5nKGlkKTtcbiAgICBpZiAocy5vbiAmJiAocy5pbnN0YWxsZWRBdCA/PyAwKSA+IHN0ZXAuY2xvc2VkQXQgJiYgIWhlbGQuaGFzKHN0ZXAua2V5KSkgb3V0LmZpbmlzaGVkLnB1c2goc3RlcC5rZXkpO1xuICAgIGVsc2UgaWYgKHMuaW5zdGFsbGVkICYmICFzLm9uKSBvdXQuYnlLZXlbc3RlcC5rZXldID0geyBsaW5lOiAnSW5zdGFsbGVkLCBidXQgb2ZmOiB0dXJuIGl0IG9uIGluIFNldHRpbmdzJyB9O1xuICAgIGVsc2UgaWYgKCFzLmluc3RhbGxlZCAmJiBjYW5PcGVuKSBvdXQuYnlLZXlbc3RlcC5rZXldID0geyBpbnN0YWxsOiB7IGlkLCBuYW1lOiBwbHVnaW5zLmZpbmQoKHApID0+IHAuaWQgPT09IGlkKSEubmFtZSB9IH07XG4gIH1cbiAgcmV0dXJuIG91dDtcbn1cbiIsICIvLyBUaGUgcGx1Z2lucyB0aGUgQ29tbXVuaXR5IEh1YiBoYXMgcHVibGlzaGVkLCByZWFkIGF0IG1vc3Qgb25jZSBhbiBob3VyLiBOb3RoaW5nIGlzIHNlbnQgYnV0IHRoZSByZXF1ZXN0LlxuaW1wb3J0IHR5cGUgeyBQdWJsaXNoZWRQbHVnaW4gfSBmcm9tICcuL21hdGNoJztcblxuZXhwb3J0IGNvbnN0IElOREVYX1VSTCA9ICdodHRwczovLzBzbnVnMC5naXRodWIuaW8vaGVsZW5pdGUtZXh0cmFzL2luZGV4Lmpzb24nO1xuZXhwb3J0IGNvbnN0IEhPVVIgPSAzXzYwMF8wMDA7XG5cbi8qKiBUaGUgcGx1Z2lucyBpbiBhbiBpbmRleCwgb3IgbnVsbCB3aGVuIGl0IGlzIG5vdCBzaGFwZWQgbGlrZSBvbmUuICovXG5leHBvcnQgZnVuY3Rpb24gcGx1Z2luc09mKGluZGV4OiB1bmtub3duKTogUHVibGlzaGVkUGx1Z2luW10gfCBudWxsIHtcbiAgY29uc3QgZW50cmllcyA9IChpbmRleCBhcyB7IGVudHJpZXM/OiB1bmtub3duIH0gfCBudWxsKT8uZW50cmllcztcbiAgaWYgKCFBcnJheS5pc0FycmF5KGVudHJpZXMpKSByZXR1cm4gbnVsbDtcbiAgcmV0dXJuIGVudHJpZXMuZmxhdE1hcCgoZSkgPT4ge1xuICAgIGNvbnN0IHsgaWQsIG5hbWUsIGtpbmQgfSA9IChlID8/IHt9KSBhcyB7IGlkPzogdW5rbm93bjsgbmFtZT86IHVua25vd247IGtpbmQ/OiB1bmtub3duIH07XG4gICAgLy8gVGhlIGlkIG5hbWVzIGEgZm9sZGVyIG9uIGRpc2ssIHNvIG9ubHkgYSBwbGFpbiBvbmUgaXMgdGFrZW4uXG4gICAgcmV0dXJuIGtpbmQgPT09ICdwbHVnaW4nICYmIHR5cGVvZiBpZCA9PT0gJ3N0cmluZycgJiYgL15bYS16MC05XVthLXowLTkuXy1dKiQvaS50ZXN0KGlkKSAmJiB0eXBlb2YgbmFtZSA9PT0gJ3N0cmluZycgJiYgbmFtZSA/IFt7IGlkLCBuYW1lIH1dIDogW107XG4gIH0pO1xufVxuXG5leHBvcnQgY2xhc3MgUHVibGlzaGVkIHtcbiAgLyoqIE51bGwgdW50aWwgYSByZWFkIHN1Y2NlZWRzOyBhIGxhdGVyIGZhaWx1cmUga2VlcHMgd2hhdCB3YXMgcmVhZC4gKi9cbiAgcGx1Z2luczogUHVibGlzaGVkUGx1Z2luW10gfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSB0cmllZCA9IC1JbmZpbml0eTtcblxuICBjb25zdHJ1Y3Rvcihwcml2YXRlIGdldDogKHVybDogc3RyaW5nKSA9PiBQcm9taXNlPHVua25vd24+LCBwcml2YXRlIGNoYW5nZWQ6ICgpID0+IHZvaWQpIHt9XG5cbiAgLyoqIFJlYWRzIHRoZSBpbmRleCB1bmxlc3MgaXQgd2FzIHRyaWVkIHdpdGhpbiB0aGUgaG91ci4gKi9cbiAgYXN5bmMgd2FudChub3c6IG51bWJlcik6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChub3cgLSB0aGlzLnRyaWVkIDwgSE9VUikgcmV0dXJuO1xuICAgIHRoaXMudHJpZWQgPSBub3c7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHBsdWdpbnMgPSBwbHVnaW5zT2YoYXdhaXQgdGhpcy5nZXQoSU5ERVhfVVJMKSk7XG4gICAgICBpZiAoIXBsdWdpbnMpIHJldHVybjtcbiAgICAgIHRoaXMucGx1Z2lucyA9IHBsdWdpbnM7XG4gICAgICB0aGlzLmNoYW5nZWQoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIE9mZmxpbmU6IHRoZSBzdGVwcyBsb29rIGFzIHRoZXkgZG8gd2l0aG91dCBpdC5cbiAgICB9XG4gIH1cbn1cbiIsICIvLyBSZWFkcyB0aGUgV29yayBxdWV1ZSBwbHVnaW4uIEl0IGlzIEhlbGVuaXRlJ3Mgb3duIGFuZCB0aGlzIGlzIG5vdCBhIGRvY3VtZW50ZWQgQVBJLCBzbyBldmVyeSBzdGVwIGlzIGd1YXJkZWQuXG5pbXBvcnQgdHlwZSB7IFN0ZXBUaWNrZXQgfSBmcm9tICcuL3N0ZXBzJztcblxuaW50ZXJmYWNlIFF1ZXVlIHtcbiAgc25hcHNob3Q6IHsgdGlja2V0czogcmVhZG9ubHkgU3RlcFRpY2tldFtdIH07XG4gIG9wZW5UaWNrZXQ/KGlkOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+O1xufVxuXG5mdW5jdGlvbiBmaW5kKGdldFBsdWdpbjogKGlkOiBzdHJpbmcpID0+IHVua25vd24pOiBRdWV1ZSB8IG51bGwge1xuICBjb25zdCBxID0gZ2V0UGx1Z2luKCdjb3JlLXdvcmstcXVldWUnKSBhcyBQYXJ0aWFsPFF1ZXVlPiB8IG51bGwgfCB1bmRlZmluZWQ7XG4gIHJldHVybiBxICYmIEFycmF5LmlzQXJyYXkocS5zbmFwc2hvdD8udGlja2V0cykgPyAocSBhcyBRdWV1ZSkgOiBudWxsO1xufVxuXG4vKiogTnVsbCB3aGVuIHRoZSBxdWV1ZSBpcyBvZmYsIG9yIHNoYXBlZCBkaWZmZXJlbnRseS4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWFkVGlja2V0cyhnZXRQbHVnaW46IChpZDogc3RyaW5nKSA9PiB1bmtub3duKTogcmVhZG9ubHkgU3RlcFRpY2tldFtdIHwgbnVsbCB7XG4gIHJldHVybiBmaW5kKGdldFBsdWdpbik/LnNuYXBzaG90LnRpY2tldHMgPz8gbnVsbDtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIG9wZW5UaWNrZXQoZ2V0UGx1Z2luOiAoaWQ6IHN0cmluZykgPT4gdW5rbm93biwgaWQ6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICBjb25zdCBxdWV1ZSA9IGZpbmQoZ2V0UGx1Z2luKTtcbiAgaWYgKHR5cGVvZiBxdWV1ZT8ub3BlblRpY2tldCAhPT0gJ2Z1bmN0aW9uJykgcmV0dXJuIGZhbHNlO1xuICB0cnkge1xuICAgIHJldHVybiAhIShhd2FpdCBxdWV1ZS5vcGVuVGlja2V0KGlkKSk7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBmYWxzZTtcbiAgfVxufVxuIiwgIi8vIFRoZSBcIk5leHQgc3RlcHNcIiB2aWV3LiBUbyBkbyBhbmQgVGlja2VkIG9mZiBhcmUgdmlldyBzdGF0ZSwgc28gdGhlIHRhYidzIEJhY2sgYW5kIEZvcndhcmQgd2FsayB0aGVtLlxuaW1wb3J0IHsgSXRlbVZpZXcsIHR5cGUgVmlld1N0YXRlUmVzdWx0LCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIHsgT2ZmZXIgfSBmcm9tICcuL29mZmVycyc7XG5pbXBvcnQgeyBieURheSwgdHlwZSBTdGVwIH0gZnJvbSAnLi9zdGVwcyc7XG5cbmV4cG9ydCBjb25zdCBWSUVXX1RZUEUgPSAnbmV4dC1zdGVwcyc7XG50eXBlIFBhZ2UgPSAndG9kbycgfCAnZG9uZSc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgTGlzdHMge1xuICB0b2RvOiBTdGVwW107XG4gIGRvbmU6IFN0ZXBbXTtcbiAgLyoqIEJ5IHN0ZXAga2V5OyBvbmx5IHN0ZXBzIHN0aWxsIHRvIGRvIHRoYXQgYXNrIGZvciBhIHBsdWdpbi4gKi9cbiAgb2ZmZXJzOiBSZWNvcmQ8c3RyaW5nLCBPZmZlcj47XG4gIC8qKiBTdGVwcyB0aGF0IHRpY2tlZCB0aGVtc2VsdmVzIGFuZCBhcmUgbm90IHNhdmVkIHlldC4gKi9cbiAgZmluaXNoZWQ6IHN0cmluZ1tdO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFN0ZXBzSG9zdCB7XG4gIC8qKiBOdWxsIHdoZW4gdGhlIHdvcmsgcXVldWUgaXMgb2ZmLiAqL1xuICBsaXN0cygpOiBMaXN0cyB8IG51bGw7XG4gIHRpY2soc3RlcDogU3RlcCwgb246IGJvb2xlYW4pOiBQcm9taXNlPHZvaWQ+O1xuICBvcGVuVGlja2V0KGlkOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvcGVuTGlzdGluZyhpZDogc3RyaW5nLCBkb2M6IERvY3VtZW50KTogdm9pZDtcbn1cblxuZXhwb3J0IGNsYXNzIE5leHRTdGVwc1ZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHByaXZhdGUgcGFnZTogUGFnZSA9ICd0b2RvJztcbiAgcHJpdmF0ZSB0b3BFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBib2R5RWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc2hvd246IFBhZ2UgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzY3JvbGxzOiBSZWNvcmQ8UGFnZSwgbnVtYmVyPiA9IHsgdG9kbzogMCwgZG9uZTogMCB9O1xuXG4gIGNvbnN0cnVjdG9yKGxlYWY6IFdvcmtzcGFjZUxlYWYsIHByaXZhdGUgaG9zdDogU3RlcHNIb3N0KSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBWSUVXX1RZUEU7XG4gIH1cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ05leHQgc3RlcHMnO1xuICB9XG4gIGdldEljb24oKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ2xpc3QtY2hlY2tzJztcbiAgfVxuXG4gIGdldFN0YXRlKCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgICByZXR1cm4geyBwYWdlOiB0aGlzLnBhZ2UgfTtcbiAgfVxuXG4gIGFzeW5jIHNldFN0YXRlKHN0YXRlOiBhbnksIHJlc3VsdDogVmlld1N0YXRlUmVzdWx0KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5wYWdlID0gc3RhdGU/LnBhZ2UgPT09ICdkb25lJyA/ICdkb25lJyA6ICd0b2RvJztcbiAgICB0aGlzLmRyYXcoKTtcbiAgICByZXN1bHQuaGlzdG9yeSA9IHRydWU7XG4gICAgYXdhaXQgc3VwZXIuc2V0U3RhdGUoc3RhdGUsIHJlc3VsdCk7XG4gIH1cblxuICBhc3luYyBvbk9wZW4oKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5zaG93biA9IG51bGw7XG4gICAgdGhpcy5jb250ZW50RWwuZW1wdHkoKTtcbiAgICB0aGlzLmNvbnRlbnRFbC5hZGRDbGFzcygnbmV4dC1zdGVwcy12aWV3Jyk7XG4gICAgdGhpcy50b3BFbCA9IHRoaXMuY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ25leHQtc3RlcHMtdG9wJyB9KTtcbiAgICB0aGlzLmJvZHlFbCA9IHRoaXMuY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ25leHQtc3RlcHMtYm9keScgfSk7XG4gICAgdGhpcy5kcmF3KCk7XG4gIH1cblxuICBhc3luYyBvbkNsb3NlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMudG9wRWwgPSB0aGlzLmJvZHlFbCA9IG51bGw7XG4gIH1cblxuICBkcmF3KCk6IHZvaWQge1xuICAgIGNvbnN0IHsgdG9wRWw6IHRvcCwgYm9keUVsOiBib2R5IH0gPSB0aGlzO1xuICAgIGlmICghdG9wIHx8ICFib2R5KSByZXR1cm47XG4gICAgY29uc3QgbGlzdHMgPSB0aGlzLmhvc3QubGlzdHMoKTtcbiAgICBpZiAodGhpcy5zaG93bikgdGhpcy5zY3JvbGxzW3RoaXMuc2hvd25dID0gYm9keS5zY3JvbGxUb3A7XG4gICAgdGhpcy5zaG93biA9IHRoaXMucGFnZTtcbiAgICAvLyBXaGVyZSB0aGUga2V5Ym9hcmQgd2FzLCBzbyB0aWNraW5nIHdpdGggaXQgb3IgYSBidXR0b24gYXBwZWFyaW5nIGRvZXMgbm90IGxvc2UgaXRzIHBsYWNlLlxuICAgIGNvbnN0IGZvY3VzZWQgPSB0aGlzLmZvY3VzTWFyayh0b3Aub3duZXJEb2N1bWVudC5hY3RpdmVFbGVtZW50KTtcbiAgICB0aGlzLmRyYXdUb3AodG9wLCBsaXN0cyk7XG4gICAgYm9keS5lbXB0eSgpO1xuICAgIHRoaXMuZHJhd0JvZHkoYm9keSwgbGlzdHMpO1xuICAgIGJvZHkuc2Nyb2xsVG9wID0gdGhpcy5zY3JvbGxzW3RoaXMucGFnZV07XG4gICAgaWYgKGZvY3VzZWQpIHRoaXMucmVmb2N1cyhmb2N1c2VkKTtcbiAgfVxuXG4gIHByaXZhdGUgZm9jdXNhYmxlcygpOiBIVE1MRWxlbWVudFtdIHtcbiAgICByZXR1cm4gQXJyYXkuZnJvbSh0aGlzLmNvbnRlbnRFbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignYnV0dG9uLCBpbnB1dCcpKTtcbiAgfVxuXG4gIHByaXZhdGUgZm9jdXNNYXJrKGVsOiBFbGVtZW50IHwgbnVsbCk6IHsgYXQ6IG51bWJlcjsga2V5Pzogc3RyaW5nOyB3aGF0Pzogc3RyaW5nIH0gfCBudWxsIHtcbiAgICBjb25zdCBhdCA9IHRoaXMuZm9jdXNhYmxlcygpLmluZGV4T2YoZWwgYXMgSFRNTEVsZW1lbnQpO1xuICAgIGlmIChhdCA8IDApIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGtleSA9IGVsIS5jbG9zZXN0PEhUTUxFbGVtZW50PignLm5leHQtc3RlcHMtc3RlcCcpPy5kYXRhc2V0LmtleTtcbiAgICByZXR1cm4geyBhdCwga2V5LCB3aGF0OiAoZWwgYXMgSFRNTEVsZW1lbnQpLmRhdGFzZXQud2hhdCB9O1xuICB9XG5cbiAgLyoqIFRoZSBzYW1lIGNvbnRyb2wgb2YgdGhlIHNhbWUgc3RlcDsgZmFpbGluZyB0aGF0LCB3aGF0ZXZlciBpcyBub3cgaW4gaXRzIHBsYWNlLiAqL1xuICBwcml2YXRlIHJlZm9jdXMoeyBhdCwga2V5LCB3aGF0IH06IHsgYXQ6IG51bWJlcjsga2V5Pzogc3RyaW5nOyB3aGF0Pzogc3RyaW5nIH0pOiB2b2lkIHtcbiAgICBjb25zdCBub3cgPSB0aGlzLmZvY3VzYWJsZXMoKTtcbiAgICBjb25zdCByb3cgPSBrZXkgPyBub3cuZmlsdGVyKChlbCkgPT4gZWwuY2xvc2VzdDxIVE1MRWxlbWVudD4oJy5uZXh0LXN0ZXBzLXN0ZXAnKT8uZGF0YXNldC5rZXkgPT09IGtleSkgOiBbXTtcbiAgICBjb25zdCBzYW1lID0gcm93LmZpbmQoKGVsKSA9PiBlbC5kYXRhc2V0LndoYXQgPT09IHdoYXQpID8/IHJvd1swXTtcbiAgICAoc2FtZSA/PyBub3dbTWF0aC5taW4oYXQsIG5vdy5sZW5ndGggLSAxKV0pPy5mb2N1cyh7IHByZXZlbnRTY3JvbGw6IHRydWUgfSk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdUb3AodG9wOiBIVE1MRWxlbWVudCwgbGlzdHM6IExpc3RzIHwgbnVsbCk6IHZvaWQge1xuICAgIHRvcC5lbXB0eSgpO1xuICAgIGlmICghbGlzdHMpIHJldHVybjtcbiAgICB1aS5zZWdtZW50ZWQ8UGFnZT4odG9wLCB7XG4gICAgICBhcmlhTGFiZWw6ICdTaG93JyxcbiAgICAgIHZhbHVlOiB0aGlzLnBhZ2UsXG4gICAgICBvcHRpb25zOiBbeyB2YWx1ZTogJ3RvZG8nLCB0ZXh0OiBsaXN0cy50b2RvLmxlbmd0aCA/IGBUbyBkbyAke2xpc3RzLnRvZG8ubGVuZ3RofWAgOiAnVG8gZG8nIH0sIHsgdmFsdWU6ICdkb25lJywgdGV4dDogJ1RpY2tlZCBvZmYnIH1dLFxuICAgICAgb25DaGFuZ2U6IChwYWdlKSA9PiB7XG4gICAgICAgIGlmIChwYWdlICE9PSB0aGlzLnBhZ2UpIHZvaWQgdGhpcy5sZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfVFlQRSwgc3RhdGU6IHsgcGFnZSB9IH0pO1xuICAgICAgfSxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0JvZHkoYm9keTogSFRNTEVsZW1lbnQsIGxpc3RzOiBMaXN0cyB8IG51bGwpOiB2b2lkIHtcbiAgICBpZiAoIWxpc3RzKSByZXR1cm4gdm9pZCB1aS5lbXB0eVN0YXRlKGJvZHksICdOZXh0IHN0ZXBzIG5lZWRzIHRoZSBXb3JrIHF1ZXVlIHBsdWdpbi4gVHVybiBpdCBvbiBpbiBTZXR0aW5ncy4nKTtcbiAgICBjb25zdCBzdGVwcyA9IGxpc3RzW3RoaXMucGFnZV07XG4gICAgaWYgKCFzdGVwcy5sZW5ndGgpIHJldHVybiB2b2lkIHVpLmVtcHR5U3RhdGUoYm9keSwgdGhpcy5wYWdlID09PSAndG9kbycgPyAnTm90aGluZyBsZWZ0IHRvIGRvIGZyb20gZmluaXNoZWQgdGlja2V0cy4nIDogJ05vdGhpbmcgdGlja2VkIG9mZiB5ZXQuJyk7XG4gICAgZm9yIChjb25zdCBkYXkgb2YgYnlEYXkoc3RlcHMsIERhdGUubm93KCkpKSB7XG4gICAgICB1aS5zZWN0aW9uSGVhZGluZyhib2R5LCB7IHRpdGxlOiBkYXkubGFiZWwsIGV4dHJhOiBTdHJpbmcoZGF5LnN0ZXBzLmxlbmd0aCksIGxldmVsOiAzIH0pO1xuICAgICAgZm9yIChjb25zdCBzdGVwIG9mIGRheS5zdGVwcykgdGhpcy5kcmF3U3RlcChib2R5LCBzdGVwLCB0aGlzLnBhZ2UgPT09ICd0b2RvJyA/IGxpc3RzLm9mZmVyc1tzdGVwLmtleV0gOiB1bmRlZmluZWQpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd1N0ZXAoYm9keTogSFRNTEVsZW1lbnQsIHN0ZXA6IFN0ZXAsIG9mZmVyPzogT2ZmZXIpOiB2b2lkIHtcbiAgICBjb25zdCByb3cgPSBib2R5LmNyZWF0ZURpdih7IGNsczogJ25leHQtc3RlcHMtc3RlcCcgfSk7XG4gICAgcm93LmRhdGFzZXQua2V5ID0gc3RlcC5rZXk7XG4gICAgY29uc3QgdGlja2V0ID0gYCR7c3RlcC5pZH0gJHtzdGVwLnRpdGxlfWA7XG4gICAgY29uc3QgbGlzdCA9IHVpLmNoZWNrTGlzdDxzdHJpbmc+KHJvdywge1xuICAgICAgbGFiZWw6IHRpY2tldCxcbiAgICAgIC8vIFRoZSBwYXJ0IGhhcyBvbmUgZGV0YWlsIGxpbmUsIHNvIGEgc2Vjb25kIG9uZSBnb2VzIGluIGl0IChzdHlsZXMuY3NzIGtlZXBzIHRoZSBicmVhaykuXG4gICAgICBvcHRpb25zOiBbeyB2YWx1ZTogc3RlcC5rZXksIHRleHQ6IHN0ZXAudGV4dCwgZGV0YWlsOiBvZmZlcj8ubGluZSA/IGAke3RpY2tldH1cXG4ke29mZmVyLmxpbmV9YCA6IHRpY2tldCB9XSxcbiAgICAgIHZhbHVlOiB0aGlzLnBhZ2UgPT09ICdkb25lJyA/IFtzdGVwLmtleV0gOiBbXSxcbiAgICAgIG9uQ2hhbmdlOiAodikgPT4gdm9pZCB0aGlzLmhvc3QudGljayhzdGVwLCB2LmluY2x1ZGVzKHN0ZXAua2V5KSksXG4gICAgfSk7XG4gICAgbGlzdC5lbC5xdWVyeVNlbGVjdG9yKCdpbnB1dCcpIS5kYXRhc2V0LndoYXQgPSAndGljayc7XG4gICAgY29uc3QgaW5zdGFsbCA9IG9mZmVyPy5pbnN0YWxsO1xuICAgIGlmIChpbnN0YWxsKSB7XG4gICAgICBjb25zdCBidXR0b24gPSB1aS5idXR0b24ocm93LCB7IHRleHQ6ICdJbnN0YWxsJywgb25DbGljazogKCkgPT4gdGhpcy5ob3N0Lm9wZW5MaXN0aW5nKGluc3RhbGwuaWQsIHJvdy5vd25lckRvY3VtZW50KSB9KS5lbDtcbiAgICAgIGJ1dHRvbi50aXRsZSA9IGBPcGVucyBDb21tdW5pdHkgcGx1Z2lucyBvbiAke2luc3RhbGwubmFtZX1gO1xuICAgICAgYnV0dG9uLmRhdGFzZXQud2hhdCA9ICdpbnN0YWxsJztcbiAgICB9XG4gICAgdWkuYnV0dG9uKHJvdywgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICdhcnJvdy11cC1yaWdodCcsIGxhYmVsOiBgT3BlbiAke3N0ZXAuaWR9YCwgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLmhvc3Qub3BlblRpY2tldChzdGVwLmlkKSB9KS5lbC5kYXRhc2V0LndoYXQgPSAnb3Blbic7XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFDQSxJQUFBQSxtQkFBdUQ7QUFDdkQsSUFBQUMsbUJBQW1COzs7QUMwQlosSUFBTSxrQkFBa0I7QUFFeEIsSUFBTSxhQUFhLENBQUMsUUFBd0IsTUFBTSxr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QUFDeEIsU0FBSyxRQUFRO0FBQ2IsUUFBSSxPQUFPLFNBQVMsUUFBUTtBQUMxQixpQkFBVyxPQUFPLE1BQU0sU0FBVSxNQUFLLE9BQU8sUUFBUSxLQUFLLE1BQU0sS0FBSyxJQUFJO0FBQzFFLFdBQUssS0FBSyxLQUFLO0FBQUEsSUFDakI7QUFDQSxTQUFLLE9BQU8sSUFBSSxPQUFPLEtBQUssVUFBVSxDQUFDO0FBQ3ZDLGVBQVcsUUFBUSxLQUFLLElBQUksVUFBVSxnQkFBZ0IsU0FBUyxFQUFHLEtBQUksS0FBSyxnQkFBZ0IsY0FBZSxNQUFLLEtBQUssS0FBSztBQUFBLEVBQzNIO0FBQUEsRUFFQSxNQUFNLEtBQUssTUFBWSxJQUE0QjtBQUNqRCxTQUFLLE9BQU8sUUFBUSxLQUFLLE1BQU0sS0FBSyxLQUFLLEVBQUU7QUFDM0MsU0FBSyxRQUFRO0FBQ2IsVUFBTSxLQUFLLEtBQUs7QUFBQSxFQUNsQjtBQUFBLEVBRUEsTUFBYyxPQUFzQjtBQUNsQyxRQUFJO0FBQ0YsWUFBTSxLQUFLLFNBQVMsS0FBSyxJQUFJO0FBQUEsSUFDL0IsU0FBUyxHQUFHO0FBQ1YsMEJBQUcsT0FBTyw0QkFBNEIsYUFBYSxRQUFRLEVBQUUsVUFBVSxPQUFPLENBQUMsQ0FBQyxJQUFJLEVBQUUsTUFBTSxRQUFRLENBQUM7QUFBQSxJQUN2RztBQUFBLEVBQ0Y7QUFBQSxFQUVBLE1BQU0sV0FBVyxJQUEyQjtBQUMxQyxRQUFJLENBQUUsTUFBTSxXQUFXLENBQUMsTUFBTSxLQUFLLE9BQU8sQ0FBQyxHQUFHLEVBQUUsRUFBSSxxQkFBRyxPQUFPLGtCQUFrQixFQUFFLHVCQUF1QixFQUFFLE1BQU0sUUFBUSxDQUFDO0FBQUEsRUFDNUg7QUFBQSxFQUVBLE1BQU0sU0FBUyxRQUFRLE9BQXNCO0FBQzNDLFVBQU0sRUFBRSxVQUFVLElBQUksS0FBSztBQUMzQixVQUFNLFdBQVcsVUFBVSxnQkFBZ0IsU0FBUyxFQUFFLEtBQUssQ0FBQyxNQUFNLENBQUMsU0FBUyxFQUFFLFFBQVEsTUFBTSxVQUFVLFVBQVU7QUFDaEgsVUFBTSxPQUFPLGFBQWEsUUFBUSxVQUFVLGFBQWEsS0FBSyxJQUFJLFVBQVUsUUFBUSxLQUFLO0FBQ3pGLFFBQUksQ0FBQyxLQUFNO0FBQ1gsUUFBSSxDQUFDLFNBQVUsT0FBTSxLQUFLLGFBQWEsRUFBRSxNQUFNLFdBQVcsUUFBUSxLQUFLLENBQUM7QUFDeEUsVUFBTSxVQUFVLFdBQVcsSUFBSTtBQUFBLEVBQ2pDO0FBQ0Y7IiwKICAibmFtZXMiOiBbImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAicGF0aCIsICJmcyJdCn0K
