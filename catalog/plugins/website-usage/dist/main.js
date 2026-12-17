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
  default: () => WebsiteUsagePlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian3 = require("obsidian");
var import_helenite4 = require("helenite");

// ../../../packages/usage-schema/src/index.ts
var USAGE_FOLDER = "Website Usage";
var CONFIG_FILE = "_config.json";
var POST_ACTIONS = ["open", "upvote", "downvote", "unvote", "save", "unsave", "comment", "share", "hide"];
var POST_TYPES = ["text", "link", "image", "video", "gallery", "poll", "crosspost", "other"];
var DEFAULT_CONFIG = { v: 1, paused: false, detailSites: ["reddit.com"], neverSites: [], updated: 0 };
var MAX_TEXT = 300;
var text = (v, max = MAX_TEXT) => typeof v === "string" && v.trim() ? v.trim().slice(0, max) : void 0;
var count = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : void 0;
var DAY = /^\d{4}-\d{2}-\d{2}$/;
function normalizeDomain(input) {
  let host = input.trim().toLowerCase();
  if (!host) return "";
  if (host.includes("://")) {
    try {
      host = new URL(host).hostname;
    } catch {
      return "";
    }
  }
  host = host.replace(/^www\./, "").replace(/:\d+$/, "").replace(/\.$/, "");
  return /^[a-z0-9.-]+$/.test(host) && host.includes(".") ? host : "";
}
var matchesSite = (domain, site) => domain === site || domain.endsWith(`.${site}`);
function cleanPath(path) {
  const cut = path.split(/[?#]/)[0] || "/";
  return cut.slice(0, 500);
}
function dayOfFile(name) {
  const m = /^events-(\d{4}-\d{2}-\d{2})\.jsonl$/.exec(name);
  return m ? m[1] : null;
}
function parseEvent(line) {
  let o;
  try {
    o = JSON.parse(line);
  } catch {
    return null;
  }
  if (!o || typeof o !== "object") return null;
  const domain = typeof o.domain === "string" ? normalizeDomain(o.domain) : "";
  const ts = count(o.ts);
  if (!domain || ts === void 0 || typeof o.day !== "string" || !DAY.test(o.day)) return null;
  if (o.t === "time") {
    const secs = count(o.secs);
    return secs === void 0 ? null : { t: "time", ts, day: o.day, domain, secs };
  }
  if (o.t !== "post" || !POST_ACTIONS.includes(o.action)) return null;
  const id = text(o.id, 40);
  const title = text(o.title);
  if (!id || !title) return null;
  const ev = { t: "post", ts, day: o.day, domain, path: cleanPath(typeof o.path === "string" ? o.path : "/"), action: o.action, id, title };
  const sub = text(o.sub, 60);
  const author = text(o.author, 60);
  const flair = text(o.flair, 80);
  const linkDomain = typeof o.linkDomain === "string" ? normalizeDomain(o.linkDomain) : "";
  if (sub) ev.sub = sub;
  if (author) ev.author = author;
  if (flair) ev.flair = flair;
  if (POST_TYPES.includes(o.ptype)) ev.ptype = o.ptype;
  if (linkDomain) ev.linkDomain = linkDomain;
  if (o.nsfw === true) ev.nsfw = true;
  const score = typeof o.score === "number" && Number.isFinite(o.score) ? Math.round(o.score) : void 0;
  const comments = count(o.comments);
  if (score !== void 0) ev.score = score;
  if (comments !== void 0) ev.comments = comments;
  return ev;
}
function parseEvents(textContent) {
  const out = [];
  for (const line of textContent.split("\n")) {
    if (!line.trim()) continue;
    const ev = parseEvent(line);
    if (ev) out.push(ev);
  }
  return out;
}
var sites = (v) => Array.isArray(v) ? [...new Set(v.map((s) => typeof s === "string" ? normalizeDomain(s) : "").filter(Boolean))] : [];
function parseConfig(raw) {
  if (!raw) return { ...DEFAULT_CONFIG, detailSites: [...DEFAULT_CONFIG.detailSites] };
  try {
    const o = JSON.parse(raw);
    return {
      v: 1,
      paused: o?.paused === true,
      detailSites: Array.isArray(o?.detailSites) ? sites(o.detailSites) : [...DEFAULT_CONFIG.detailSites],
      neverSites: sites(o?.neverSites),
      updated: count(o?.updated) ?? 0
    };
  } catch {
    return { ...DEFAULT_CONFIG, detailSites: [...DEFAULT_CONFIG.detailSites] };
  }
}
var serializeConfig = (c) => JSON.stringify(c, null, 2);

// src/aggregate.ts
var RANGE_DAYS = { today: 1, "7d": 7, "30d": 30, quarter: 91, year: 365, all: 0 };
var DAILY_DAYS = 5;
var p2 = (n) => String(n).padStart(2, "0");
var dayString = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
function daysBefore(today, n) {
  const [y, m, d] = today.split("-").map(Number);
  return dayString(new Date(y, m - 1, d - n));
}
var rangeStart = (range, today) => RANGE_DAYS[range] ? daysBefore(today, RANGE_DAYS[range] - 1) : "";
function summarizeSites(events, range, today) {
  const from = rangeStart(range, today);
  const weekFrom = daysBefore(today, 6);
  const by = /* @__PURE__ */ new Map();
  const get = (d) => {
    let s = by.get(d);
    if (!s) by.set(d, s = { secs: 0, days: /* @__PURE__ */ new Set(), week: /* @__PURE__ */ new Set(), posts: /* @__PURE__ */ new Set() });
    return s;
  };
  for (const e of events) {
    const s = get(e.domain);
    if (e.day >= weekFrom && e.day <= today) s.week.add(e.day);
    if (e.day < from || e.day > today) continue;
    s.days.add(e.day);
    if (e.t === "time") s.secs += e.secs;
    else s.posts.add(e.id);
  }
  return [...by.entries()].filter(([, s]) => s.days.size > 0).map(([domain, s]) => ({ domain, activeSecs: s.secs, daysUsed: s.days.size, posts: s.posts.size, daily: s.week.size >= DAILY_DAYS })).sort((a, b) => Number(b.daily) - Number(a.daily) || b.activeSecs - a.activeSecs || a.domain.localeCompare(b.domain));
}
var DEFAULT_FILTERS = { range: "30d", sub: "", action: "all" };
var isPost = (e) => e.t === "post";
function postStates(posts) {
  const states = /* @__PURE__ */ new Map();
  for (const e of [...posts].sort((a, b) => a.ts - b.ts)) {
    const s = states.get(e.id) ?? { vote: null, saved: false };
    if (e.action === "upvote") s.vote = "up";
    else if (e.action === "downvote") s.vote = "down";
    else if (e.action === "unvote") s.vote = null;
    else if (e.action === "save") s.saved = true;
    else if (e.action === "unsave") s.saved = false;
    states.set(e.id, s);
  }
  return states;
}
function filterPosts(events, domain, f, today) {
  const from = rangeStart(f.range, today);
  const all = events.filter(isPost).filter((e) => (!domain || matchesSite(e.domain, domain)) && e.day <= today);
  const states = postStates(all);
  const keep = all.filter((e) => {
    if (e.day < from) return false;
    if (f.sub && e.sub !== f.sub) return false;
    const st = states.get(e.id);
    if (f.action === "open") return e.action === "open";
    if (f.action === "liked") return st?.vote === "up" && e.action === "upvote";
    if (f.action === "disliked") return st?.vote === "down" && e.action === "downvote";
    if (f.action === "saved") return st?.saved === true && e.action === "save";
    return true;
  });
  return keep.sort((a, b) => b.ts - a.ts);
}
var monthsBetween = (from, to) => {
  const out = [];
  let [y, m] = from.slice(0, 7).split("-").map(Number);
  const [ty, tm] = to.slice(0, 7).split("-").map(Number);
  while (y < ty || y === ty && m <= tm) {
    out.push(`${y}-${p2(m)}`);
    if (++m > 12) m = 1, y++;
  }
  return out;
};
function insights(events, domain, f, today) {
  const posts = filterPosts(events, domain, { ...f, action: "all" }, today);
  const states = postStates(filterPosts(events, domain, { ...f, range: "all", action: "all" }, today));
  const opened = /* @__PURE__ */ new Set();
  const liked = /* @__PURE__ */ new Set();
  const disliked = /* @__PURE__ */ new Set();
  const saved = /* @__PURE__ */ new Set();
  const perMonth = /* @__PURE__ */ new Map();
  const subs = /* @__PURE__ */ new Map();
  const doms = /* @__PURE__ */ new Map();
  const add = (m, k, id) => {
    if (!k) return;
    (m.get(k) ?? m.set(k, /* @__PURE__ */ new Set()).get(k)).add(id);
  };
  for (const e of posts) {
    const st = states.get(e.id);
    if (e.action === "open") opened.add(e.id);
    if (e.action === "upvote" && st?.vote === "up") liked.add(e.id), add(perMonth, e.day.slice(0, 7), e.id);
    if (e.action === "downvote" && st?.vote === "down") disliked.add(e.id);
    if (e.action === "save" && st?.saved) saved.add(e.id);
    add(subs, e.sub, e.id);
    add(doms, e.linkDomain, e.id);
  }
  const rank = (m) => [...m.entries()].map(([k, v]) => [k, v.size]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8);
  const from = rangeStart(f.range, today) || [...perMonth.keys()].sort()[0] || today;
  const months = monthsBetween(from, today).slice(-12);
  return {
    opened: opened.size,
    liked: liked.size,
    disliked: disliked.size,
    saved: saved.size,
    likedPerMonth: months.map((m) => [m, perMonth.get(m)?.size ?? 0]),
    topSubs: rank(subs),
    topDomains: rank(doms)
  };
}
function subsOf(events, domain) {
  const n = /* @__PURE__ */ new Map();
  for (const e of events) if (isPost(e) && e.sub && (!domain || matchesSite(e.domain, domain))) n.set(e.sub, (n.get(e.sub) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k);
}
function formatDuration(secs) {
  if (secs < 60) return `${Math.round(secs)}s`;
  const m = Math.floor(secs / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
}

// src/exporter.ts
var csvCell = (v) => {
  const s = v === void 0 || v === null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
var COLUMNS = ["day", "time", "action", "subreddit", "title", "author", "flair", "type", "link_domain", "nsfw", "score", "comments", "post_id", "path"];
function toCsv(posts) {
  const rows = posts.map(
    (e) => [e.day, new Date(e.ts).toISOString(), e.action, e.sub, e.title, e.author, e.flair, e.ptype, e.linkDomain, e.nsfw ? "true" : "", e.score, e.comments, e.id, e.path].map(csvCell).join(",")
  );
  return [COLUMNS.join(","), ...rows].join("\n") + "\n";
}
var link = (e) => `${e.title.replace(/[[\]|]/g, " ")}${e.sub ? ` (r/${e.sub})` : ""}`;
function yearInReview(label, posts, i) {
  const states = postStates(posts);
  const seen = /* @__PURE__ */ new Set();
  const likedPosts = posts.filter((e) => e.action === "upvote" && states.get(e.id)?.vote === "up" && !seen.has(e.id) && seen.add(e.id)).sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 25);
  const lines = [
    `# Year in review ${label}`,
    "",
    `Written from the Website Usage folder. Nothing here left your computer.`,
    "",
    "## Counts",
    "",
    `- Opened: ${i.opened}`,
    `- Liked: ${i.liked}`,
    `- Disliked: ${i.disliked}`,
    `- Saved: ${i.saved}`,
    "",
    "## Liked per month",
    "",
    ...i.likedPerMonth.map(([m, n]) => `- ${m}: ${n}`),
    "",
    "## Top subreddits",
    "",
    ...i.topSubs.length ? i.topSubs.map(([s, n]) => `- r/${s}: ${n}`) : ["- None yet"],
    "",
    "## Top link domains",
    "",
    ...i.topDomains.length ? i.topDomains.map(([d, n]) => `- ${d}: ${n}`) : ["- None yet"],
    "",
    "## Posts you liked",
    "",
    ...likedPosts.length ? likedPosts.map((e) => `- ${link(e)}${e.score !== void 0 ? `, ${e.score} points` : ""}`) : ["- None yet"],
    ""
  ];
  return lines.join("\n");
}

// src/settings.ts
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");
var RETAIN_OPTIONS = { "0": "Never", "90": "90 days", "180": "180 days", "365": "1 year" };
var UsageSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  plugin;
  display() {
    void this.draw();
  }
  async draw() {
    const el = this.containerEl;
    const config = await this.plugin.store().loadConfig();
    const top = el.scrollTop;
    el.empty();
    const save = async (patch) => {
      await this.plugin.store().saveConfig({ ...config, ...patch });
      await this.draw();
    };
    const rec = import_helenite.ui.settings.section(el, "Recording");
    new import_helenite.ui.settings.row(rec).setName("Pause recording").setDesc("Nothing is written while paused.").addToggle((t) => t.setValue(config.paused).onChange((v) => void save({ paused: v })));
    this.siteList(rec, "Keep path and title for", "Other sites record only the domain and active time.", config.detailSites, (list) => save({ detailSites: list }));
    this.siteList(rec, "Never record", "These sites write nothing, not even a domain.", config.neverSites, (list) => save({ neverSites: list }));
    const data = import_helenite.ui.settings.section(el, "Data");
    new import_helenite.ui.settings.row(data).setName("Delete older than").setDesc("Checked each time Helenite starts. Never keeps everything.").addDropdown((d) => d.addOptions(RETAIN_OPTIONS).setValue(String(this.plugin.settings.retainDays)).onChange((v) => void this.plugin.setRetainDays(Number(v))));
    const del = new import_helenite.ui.settings.row(data).setName("Delete all usage data").setDesc("Removes every recorded event from the files in the folder.");
    import_helenite.ui.button(del.controlEl, { text: "Delete\u2026", variant: "danger", onClick: () => this.deleteAll() });
    const setup = import_helenite.ui.settings.section(el, "Set up the extension");
    for (const [i, step] of ["Install the Helenite usage tracker extension in Chrome (load it unpacked from browser-extensions/usage-tracker/dist).", "Open its options and pick this vault's \u201CWebsite Usage\u201D folder when Chrome asks.", "Browse as usual. This page and the Website usage view fill in as events are written."].entries()) {
      new import_helenite.ui.settings.row(setup).setName(`${i + 1}. ${step}`);
    }
    el.scrollTop = top;
  }
  /** A row listing sites as removable chips, with a text box to add one. */
  siteList(parent, name, desc, sites2, save) {
    const row = new import_helenite.ui.settings.row(parent).setName(name).setDesc(desc);
    const chips = row.controlEl.createDiv({ cls: "website-usage-filters" });
    for (const s of sites2) import_helenite.ui.chip(chips, s, { onRemove: () => void save(sites2.filter((x) => x !== s)) });
    row.addText((t) => {
      t.setPlaceholder("example.com");
      t.inputEl.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        const d = normalizeDomain(t.getValue());
        if (d && !sites2.includes(d)) void save([...sites2, d]);
        else import_helenite.ui.notice("Enter a site such as example.com.", { kind: "error" });
      });
    });
  }
  async deleteAll() {
    const ok = await import_helenite.ui.confirm(this.app, { title: "Delete all usage data", message: "Delete every recorded event? This cannot be undone.", action: "Delete", danger: true });
    if (!ok) return;
    const n = await this.plugin.store().deleteAll();
    import_helenite.ui.notice(`Deleted ${n} events.`);
  }
};

// src/store.ts
var baseName = (p) => p.slice(p.lastIndexOf("/") + 1);
var UsageStore = class {
  constructor(fs, folder = USAGE_FOLDER) {
    this.fs = fs;
    this.folder = folder;
  }
  fs;
  folder;
  path(name) {
    return `${this.folder}/${name}`;
  }
  async eventFiles() {
    if (!await this.fs.exists(this.folder)) return [];
    return (await this.fs.list(this.folder)).files.filter((f) => dayOfFile(baseName(f))).sort();
  }
  async loadConfig() {
    const p = this.path(CONFIG_FILE);
    return parseConfig(await this.fs.exists(p) ? await this.fs.read(p) : null);
  }
  /** Writes `_config.json`, which the extension re-reads on its next flush. */
  async saveConfig(config) {
    if (!await this.fs.exists(this.folder)) await this.fs.mkdir(this.folder);
    const next = { ...config, updated: Date.now() };
    await this.fs.write(this.path(CONFIG_FILE), serializeConfig(next));
    return next;
  }
  async load() {
    const files = await this.eventFiles();
    const events = [];
    for (const f of files) events.push(...parseEvents(await this.fs.read(f)));
    return { events, config: await this.loadConfig(), hasData: files.length > 0 };
  }
  /** Drops every line `drop` says yes to from every file, and removes a file left empty. Returns how many lines went. */
  async removeWhere(drop) {
    let removed = 0;
    for (const f of await this.eventFiles()) {
      const lines = (await this.fs.read(f)).split("\n").filter((l) => l.trim());
      const keep = lines.filter((l) => {
        const e = parseEvent(l);
        return e && !drop(e);
      });
      if (keep.length === lines.length) continue;
      removed += lines.filter((l) => parseEvent(l)).length - keep.length;
      if (keep.length) await this.fs.write(f, keep.join("\n") + "\n");
      else await this.fs.remove(f);
    }
    return removed;
  }
  deleteSite(domain) {
    return this.removeWhere((e) => matchesSite(e.domain, domain));
  }
  /** Everything from a day before `cutoff` (YYYY-MM-DD). */
  deleteBefore(cutoff) {
    return this.removeWhere((e) => e.day < cutoff);
  }
  deleteAll() {
    return this.removeWhere(() => true);
  }
};

// src/view.ts
var import_obsidian2 = require("obsidian");
var import_helenite3 = require("helenite");

// src/pages.ts
var import_helenite2 = require("helenite");
var RANGES = [
  { value: "today", text: "Today" },
  { value: "7d", text: "7 days" },
  { value: "30d", text: "30 days" }
];
var INSIGHT_RANGES = [...RANGES.slice(1), { value: "quarter", text: "Quarter" }, { value: "year", text: "Year" }, { value: "all", text: "All" }];
var ACTION_ICON = {
  open: { icon: "arrow-up-right", label: "Opened" },
  upvote: { icon: "arrow-big-up", label: "Upvoted" },
  downvote: { icon: "arrow-big-down", label: "Downvoted" },
  unvote: { icon: "undo-2", label: "Removed their vote" },
  save: { icon: "bookmark", label: "Saved" },
  unsave: { icon: "bookmark-x", label: "Removed from saved" },
  comment: { icon: "message-square", label: "Commented" },
  share: { icon: "share-2", label: "Shared" },
  hide: { icon: "eye-off", label: "Hid" }
};
var ACTION_FILTERS = [
  { value: "all", text: "All actions" },
  { value: "open", text: "Opened" },
  { value: "liked", text: "Liked" },
  { value: "disliked", text: "Disliked" },
  { value: "saved", text: "Saved" }
];
var clock = (ts) => new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
var dayLabel = (day, today) => day === today ? "Today" : day;
function header(el, title, buttons, badge) {
  const row = el.createDiv({ cls: "website-usage-header" });
  const name = row.createDiv({ cls: "website-usage-title" });
  name.createSpan({ text: title });
  if (badge) import_helenite2.ui.badge(name, badge, "accent");
  const actions = row.createDiv({ cls: "website-usage-actions" });
  for (const b of buttons) import_helenite2.ui.button(actions, { icon: b.icon, label: b.label, variant: "icon", onClick: b.onClick });
}
function drawOverview(el, h, hasData) {
  header(el, "Website usage", [
    { icon: "bar-chart-3", label: "Insights", onClick: () => h.go({ page: "insights" }) },
    { icon: h.config.paused ? "play" : "pause", label: h.config.paused ? "Resume recording" : "Pause recording", onClick: h.togglePause },
    { icon: "settings", label: "Settings", onClick: h.openSettings }
  ]);
  if (!hasData) {
    const empty = el.createDiv({ cls: "website-usage-empty" });
    import_helenite2.ui.emptyState(empty, "No usage recorded yet.");
    empty.createDiv({ cls: "website-usage-steps", text: "1. Install the Helenite usage extension. 2. In its options, pick this vault's \u201CWebsite Usage\u201D folder." });
    import_helenite2.ui.button(empty, { text: "Open the extension steps", variant: "primary", onClick: h.openSettings });
    return;
  }
  if (h.config.paused) import_helenite2.ui.callout(el, { tone: "warning", text: "Recording is paused. Nothing new is saved until you resume." });
  import_helenite2.ui.segmented(el, { ariaLabel: "Range", value: h.filters.range, options: RANGES, onChange: (range) => h.setFilters({ range }) });
  const sites2 = summarizeSites(h.events, h.filters.range, h.today);
  const secs = sites2.reduce((n, s) => n + s.activeSecs, 0);
  const posts = new Set(filterPosts(h.events, null, { ...h.filters, sub: "", action: "all" }, h.today).map((e) => e.id)).size;
  import_helenite2.ui.statTiles(el, [
    { value: formatDuration(secs), label: "Active" },
    { value: String(sites2.length), label: "Sites" },
    { value: String(posts), label: "Reddit posts" }
  ]);
  const group = import_helenite2.ui.listGroup(el, { title: "Sites", count: sites2.length });
  if (!sites2.length) import_helenite2.ui.emptyState(group.body, "No sites in this range.", { variant: "inline" });
  for (const s of sites2) {
    import_helenite2.ui.listRow(group.body, {
      title: s.domain,
      sub: `${s.daysUsed} ${s.daysUsed === 1 ? "day" : "days"}${s.posts ? ` \xB7 ${s.posts} posts` : ""}`,
      tag: s.daily ? "Daily" : void 0,
      meta: formatDuration(s.activeSecs),
      onClick: () => h.go({ page: "site", domain: s.domain })
    });
  }
}
function filterChips(el, h, domain) {
  const row = el.createDiv({ cls: "website-usage-filters" });
  import_helenite2.ui.dropdown(row, {
    value: h.filters.action,
    options: ACTION_FILTERS,
    onChange: (v) => h.setFilters({ action: v })
  });
  const subs = subsOf(h.events, domain).slice(0, 40);
  if (subs.length) {
    import_helenite2.ui.dropdown(row, {
      value: h.filters.sub,
      options: [{ value: "", text: "All subreddits" }, ...subs.map((s) => ({ value: s, text: `r/${s}` }))],
      onChange: (v) => h.setFilters({ sub: v })
    });
  }
}
function postRow(group, e) {
  const a = ACTION_ICON[e.action];
  const bits = [e.sub && `r/${e.sub}`, e.author && `u/${e.author}`, e.ptype && e.ptype !== "other" && e.ptype, e.linkDomain && `link ${e.linkDomain}`, e.score !== void 0 && `${e.score} pts`, clock(e.ts)].filter(Boolean);
  import_helenite2.ui.listRow(group, { title: e.title, sub: bits.join(" \xB7 "), icon: a.icon, iconLabel: a.label });
}
function drawSite(el, h, domain) {
  const days = new Set(h.events.filter((e) => matchesSite(e.domain, domain)).map((e) => e.day));
  const daily = summarizeSites(h.events, h.filters.range, h.today).find((s) => s.domain === domain)?.daily;
  header(el, domain, [{ icon: "trash-2", label: `Delete ${domain} data`, onClick: () => h.deleteSite(domain) }], daily ? "Daily" : void 0);
  import_helenite2.ui.segmented(el, { ariaLabel: "Range", value: h.filters.range, options: RANGES, onChange: (range) => h.setFilters({ range }) });
  const from = rangeStart(h.filters.range, h.today);
  const mine = h.events.filter((e) => matchesSite(e.domain, domain) && e.day >= from && e.day <= h.today);
  const secs = mine.reduce((n, e) => n + (e.t === "time" ? e.secs : 0), 0);
  const posts = filterPosts(h.events, domain, { ...h.filters, sub: "", action: "all" }, h.today);
  if (!posts.length) {
    import_helenite2.ui.statTiles(el, [{ value: formatDuration(secs), label: "Active" }, { value: String(new Set(mine.map((e) => e.day)).size), label: "Days" }]);
    const group = import_helenite2.ui.listGroup(el, { title: "Days", count: new Set(mine.map((e) => e.day)).size });
    const perDay = /* @__PURE__ */ new Map();
    for (const e of mine) if (e.t === "time") perDay.set(e.day, (perDay.get(e.day) ?? 0) + e.secs);
    if (!perDay.size) import_helenite2.ui.emptyState(group.body, days.size ? "Nothing in this range." : "No time recorded.", { variant: "inline" });
    for (const [day, s] of [...perDay.entries()].sort((a, b) => b[0].localeCompare(a[0]))) import_helenite2.ui.listRow(group.body, { title: dayLabel(day, h.today), meta: formatDuration(s) });
    return;
  }
  filterChips(el, h, domain);
  const i = insights(h.events, domain, { ...h.filters, sub: "", action: "all" }, h.today);
  import_helenite2.ui.statTiles(el, [
    { value: String(i.opened), label: "Opened" },
    { value: String(i.liked + i.disliked), label: "Votes" },
    { value: formatDuration(secs), label: "Active" }
  ]);
  const shown = filterPosts(h.events, domain, h.filters, h.today);
  if (!shown.length) return void import_helenite2.ui.emptyState(el, "No posts match these filters.", { variant: "inline" });
  const byDay = /* @__PURE__ */ new Map();
  for (const e of shown) (byDay.get(e.day) ?? byDay.set(e.day, []).get(e.day)).push(e);
  for (const [day, rows] of [...byDay.entries()].sort((a, b) => b[0].localeCompare(a[0]))) {
    const group = import_helenite2.ui.listGroup(el, { title: dayLabel(day, h.today), count: rows.length });
    for (const e of rows) postRow(group.body, e);
  }
}
function drawInsights(el, h) {
  header(el, "Reddit insights", [{ icon: "download", label: "Export year in review", onClick: () => h.exportReview("reddit.com") }]);
  import_helenite2.ui.segmented(el, { ariaLabel: "Range", value: h.filters.range, options: INSIGHT_RANGES, onChange: (range) => h.setFilters({ range }) });
  const f = { ...h.filters, sub: "", action: "all" };
  const i = insights(h.events, "reddit.com", f, h.today);
  if (!i.opened && !i.liked && !i.disliked) return void import_helenite2.ui.emptyState(el, "No Reddit posts in this range.");
  import_helenite2.ui.statTiles(el, [
    { value: i.opened.toLocaleString(), label: "Opened" },
    { value: i.liked.toLocaleString(), label: "Liked" },
    { value: i.disliked.toLocaleString(), label: "Disliked" }
  ]);
  const month = (m) => (/* @__PURE__ */ new Date(`${m}-01T00:00:00`)).toLocaleString([], { month: "short", year: "2-digit" });
  el.createEl("h4", { text: "Liked per month" });
  import_helenite2.ui.barChart(el, { label: "Liked per month", buckets: i.likedPerMonth.map(([m, n]) => ({ key: m, value: n, title: `${month(m)}: ${n}` })) });
  const ranked = (title, rows, prefix) => {
    if (!rows.length) return;
    el.createEl("h4", { text: title });
    const max = rows[0][1] || 1;
    for (const [name, n] of rows) import_helenite2.ui.meter(el, { layout: "inline", label: `${prefix}${name}`, value: n / max * 100, text: String(n), tone: "accent" });
  };
  ranked("Top subreddits", i.topSubs, "r/");
  ranked("Top link domains", i.topDomains, "");
}

// src/view.ts
var VIEW_TYPE = "website-usage";
var UsageView = class extends import_obsidian2.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
  }
  host;
  page = "overview";
  domain = "";
  events = [];
  config = { ...DEFAULT_CONFIG };
  filters = { ...DEFAULT_FILTERS };
  hasData = false;
  loaded = false;
  timer = 0;
  get today() {
    return dayString(/* @__PURE__ */ new Date());
  }
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "Website usage";
  }
  getIcon() {
    return "bar-chart-3";
  }
  getState() {
    return { page: this.page, domain: this.domain };
  }
  async setState(state, result) {
    this.page = state?.page === "site" || state?.page === "insights" ? state.page : "overview";
    this.domain = this.page === "site" && typeof state?.domain === "string" ? state.domain : "";
    this.draw();
    result.history = true;
    await super.setState(state, result);
  }
  async onOpen() {
    this.contentEl.addClass("website-usage-view", "hel-page");
    this.draw();
    await this.reload();
    this.registerInterval(this.timer = window.setInterval(() => void this.reload(), 3e4));
    this.registerEvent(this.app.workspace.on("active-leaf-change", (l) => l === this.leaf && void this.reload()));
  }
  onResize() {
  }
  async reload() {
    try {
      const r = await this.host.store().load();
      const same = this.loaded && r.events.length === this.events.length && r.config.updated === this.config.updated && r.config.paused === this.config.paused;
      this.events = r.events;
      this.config = r.config;
      this.hasData = r.hasData;
      this.loaded = true;
      if (!same) this.draw();
    } catch (e) {
      import_helenite3.ui.notice(`Could not read Website Usage: ${e instanceof Error ? e.message : String(e)}`, { kind: "error" });
    }
  }
  go(state) {
    void this.leaf.setViewState({ type: VIEW_TYPE, state });
  }
  setFilters(next) {
    this.filters = { ...this.filters, ...next };
    this.draw();
  }
  async togglePause() {
    this.config = await this.host.store().saveConfig({ ...this.config, paused: !this.config.paused });
    this.draw();
  }
  openSettings() {
    this.host.openSettings();
  }
  async deleteSite(domain) {
    const ok = await import_helenite3.ui.confirm(this.app, { title: `Delete ${domain} data`, message: `Delete everything recorded for ${domain}? This removes it from the files in the Website Usage folder and cannot be undone.`, action: "Delete", danger: true });
    if (!ok) return;
    await this.host.store().deleteSite(domain);
    await this.reload();
    this.go({ page: "overview" });
  }
  exportReview(domain) {
    void this.host.exportReview(this.events, domain, this.filters);
  }
  /** Draws the current page, keeping the scroll position. */
  draw() {
    const scroller = this.contentEl;
    const top = scroller.scrollTop;
    scroller.empty();
    if (!this.loaded) import_helenite3.ui.loadingState(scroller);
    else if (this.page === "site" && this.domain) drawSite(scroller, this, this.domain);
    else if (this.page === "insights") drawInsights(scroller, this);
    else drawOverview(scroller, this, this.hasData);
    scroller.scrollTop = top;
  }
};

// src/main.ts
var WebsiteUsagePlugin = class extends import_obsidian3.Plugin {
  settings = { retainDays: 0 };
  async onload() {
    const data = await this.loadData();
    this.settings = { retainDays: typeof data?.retainDays === "number" ? data.retainDays : 0 };
    this.registerView(VIEW_TYPE, (leaf) => new UsageView(leaf, this));
    this.addSettingTab(new UsageSettingTab(this.app, this));
    this.addRibbonIcon("bar-chart-3", "Website usage", () => void this.openView());
    this.addCommand({ id: "open", name: "Open website usage", callback: () => void this.openView() });
    this.app.workspace.onLayoutReady(() => void this.prune());
  }
  store() {
    return new UsageStore(this.app.vault.adapter);
  }
  async setRetainDays(days) {
    this.settings.retainDays = days;
    await this.saveData(this.settings);
    await this.prune();
  }
  async prune() {
    if (this.settings.retainDays > 0) await this.store().deleteBefore(daysBefore(dayString(/* @__PURE__ */ new Date()), this.settings.retainDays));
  }
  async openView() {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
    const leaf = existing ?? this.app.workspace.getLeaf("tab");
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    this.app.workspace.revealLeaf(leaf);
  }
  openSettings() {
    const setting = this.app.setting;
    setting?.open?.();
    setting?.openTabById?.(this.manifest.id);
  }
  /** Writes "Year in review <period>" (markdown) and a CSV of the filtered posts into the Website Usage folder. */
  async exportReview(events, domain, filters) {
    const today = dayString(/* @__PURE__ */ new Date());
    const f = { ...DEFAULT_FILTERS, ...filters, action: "all", sub: "" };
    const posts = filterPosts(events, domain, f, today);
    const from = rangeStart(f.range, today);
    const label = f.range === "year" || f.range === "all" ? today.slice(0, 4) : `${from} to ${today}`;
    const fs = this.app.vault.adapter;
    if (!await fs.exists(USAGE_FOLDER)) await fs.mkdir(USAGE_FOLDER);
    const note = `${USAGE_FOLDER}/Year in review ${label}.md`;
    const csv = `${USAGE_FOLDER}/Posts ${label}.csv`;
    await fs.write(note, yearInReview(label, posts, insights(events, domain, f, today)));
    await fs.write(csv, toCsv(posts));
    import_helenite4.ui.notice(`Wrote ${note} and ${csv}.`);
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vLi4vLi4vLi4vcGFja2FnZXMvdXNhZ2Utc2NoZW1hL3NyYy9pbmRleC50cyIsICIuLi9zcmMvYWdncmVnYXRlLnRzIiwgIi4uL3NyYy9leHBvcnRlci50cyIsICIuLi9zcmMvc2V0dGluZ3MudHMiLCAiLi4vc3JjL3N0b3JlLnRzIiwgIi4uL3NyYy92aWV3LnRzIiwgIi4uL3NyYy9wYWdlcy50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gV2Vic2l0ZSB1c2FnZTogc2hvd3MgdGhlIHNpdGVzIHlvdSB1c2UgYW5kLCBmb3IgUmVkZGl0LCB0aGUgcG9zdHMgeW91IG9wZW4gYW5kIHZvdGUgb24uIEl0IG9ubHkgcmVhZHMgYW5kIHdyaXRlcyBmaWxlcyBpbiB0aGVcbi8vIHZhdWx0J3MgXCJXZWJzaXRlIFVzYWdlXCIgZm9sZGVyICh0aGUgYnJvd3NlciBleHRlbnNpb24gd3JpdGVzIHRoZW0pLiBJdCBoYXMgbm8gbmV0d29yayBhY2Nlc3MuXG5pbXBvcnQgeyBQbHVnaW4sIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgVVNBR0VfRk9MREVSLCB0eXBlIFVzYWdlRXZlbnQgfSBmcm9tICdAaGVsZW5pdGUvdXNhZ2Utc2NoZW1hJztcbmltcG9ydCB7IERFRkFVTFRfRklMVEVSUywgZGF5U3RyaW5nLCBkYXlzQmVmb3JlLCBmaWx0ZXJQb3N0cywgaW5zaWdodHMsIHJhbmdlU3RhcnQsIHR5cGUgRmlsdGVycyB9IGZyb20gJy4vYWdncmVnYXRlJztcbmltcG9ydCB7IHRvQ3N2LCB5ZWFySW5SZXZpZXcgfSBmcm9tICcuL2V4cG9ydGVyJztcbmltcG9ydCB7IFVzYWdlU2V0dGluZ1RhYiB9IGZyb20gJy4vc2V0dGluZ3MnO1xuaW1wb3J0IHsgVXNhZ2VTdG9yZSwgdHlwZSBGaWxlQWRhcHRlciB9IGZyb20gJy4vc3RvcmUnO1xuaW1wb3J0IHsgVXNhZ2VWaWV3LCBWSUVXX1RZUEUsIHR5cGUgVXNhZ2VIb3N0IH0gZnJvbSAnLi92aWV3JztcblxuaW50ZXJmYWNlIFBsdWdpbkRhdGEge1xuICAvKiogRGVsZXRlIGV2ZW50cyBvbGRlciB0aGFuIHRoaXMgbWFueSBkYXlzIGF0IHN0YXJ0dXA7IDAga2VlcHMgZXZlcnl0aGluZy4gKi9cbiAgcmV0YWluRGF5czogbnVtYmVyO1xufVxuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBXZWJzaXRlVXNhZ2VQbHVnaW4gZXh0ZW5kcyBQbHVnaW4gaW1wbGVtZW50cyBVc2FnZUhvc3Qge1xuICBzZXR0aW5nczogUGx1Z2luRGF0YSA9IHsgcmV0YWluRGF5czogMCB9O1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBkYXRhID0gKGF3YWl0IHRoaXMubG9hZERhdGEoKSkgYXMgUGFydGlhbDxQbHVnaW5EYXRhPiB8IG51bGw7XG4gICAgdGhpcy5zZXR0aW5ncyA9IHsgcmV0YWluRGF5czogdHlwZW9mIGRhdGE/LnJldGFpbkRheXMgPT09ICdudW1iZXInID8gZGF0YS5yZXRhaW5EYXlzIDogMCB9O1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfVFlQRSwgKGxlYWY6IFdvcmtzcGFjZUxlYWYpID0+IG5ldyBVc2FnZVZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMuYWRkU2V0dGluZ1RhYihuZXcgVXNhZ2VTZXR0aW5nVGFiKHRoaXMuYXBwLCB0aGlzKSk7XG4gICAgdGhpcy5hZGRSaWJib25JY29uKCdiYXItY2hhcnQtMycsICdXZWJzaXRlIHVzYWdlJywgKCkgPT4gdm9pZCB0aGlzLm9wZW5WaWV3KCkpO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnb3BlbicsIG5hbWU6ICdPcGVuIHdlYnNpdGUgdXNhZ2UnLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLm9wZW5WaWV3KCkgfSk7XG4gICAgdGhpcy5hcHAud29ya3NwYWNlLm9uTGF5b3V0UmVhZHkoKCkgPT4gdm9pZCB0aGlzLnBydW5lKCkpO1xuICB9XG5cbiAgc3RvcmUoKTogVXNhZ2VTdG9yZSB7XG4gICAgcmV0dXJuIG5ldyBVc2FnZVN0b3JlKHRoaXMuYXBwLnZhdWx0LmFkYXB0ZXIgYXMgdW5rbm93biBhcyBGaWxlQWRhcHRlcik7XG4gIH1cblxuICBhc3luYyBzZXRSZXRhaW5EYXlzKGRheXM6IG51bWJlcik6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuc2V0dGluZ3MucmV0YWluRGF5cyA9IGRheXM7XG4gICAgYXdhaXQgdGhpcy5zYXZlRGF0YSh0aGlzLnNldHRpbmdzKTtcbiAgICBhd2FpdCB0aGlzLnBydW5lKCk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHBydW5lKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLnNldHRpbmdzLnJldGFpbkRheXMgPiAwKSBhd2FpdCB0aGlzLnN0b3JlKCkuZGVsZXRlQmVmb3JlKGRheXNCZWZvcmUoZGF5U3RyaW5nKG5ldyBEYXRlKCkpLCB0aGlzLnNldHRpbmdzLnJldGFpbkRheXMpKTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5WaWV3KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGV4aXN0aW5nID0gdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpWzBdO1xuICAgIGNvbnN0IGxlYWYgPSBleGlzdGluZyA/PyB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhZigndGFiJyk7XG4gICAgaWYgKCFleGlzdGluZykgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1RZUEUsIGFjdGl2ZTogdHJ1ZSB9KTtcbiAgICB0aGlzLmFwcC53b3Jrc3BhY2UucmV2ZWFsTGVhZihsZWFmKTtcbiAgfVxuXG4gIG9wZW5TZXR0aW5ncygpOiB2b2lkIHtcbiAgICBjb25zdCBzZXR0aW5nID0gKHRoaXMuYXBwIGFzIGFueSkuc2V0dGluZztcbiAgICBzZXR0aW5nPy5vcGVuPy4oKTtcbiAgICBzZXR0aW5nPy5vcGVuVGFiQnlJZD8uKHRoaXMubWFuaWZlc3QuaWQpO1xuICB9XG5cbiAgLyoqIFdyaXRlcyBcIlllYXIgaW4gcmV2aWV3IDxwZXJpb2Q+XCIgKG1hcmtkb3duKSBhbmQgYSBDU1Ygb2YgdGhlIGZpbHRlcmVkIHBvc3RzIGludG8gdGhlIFdlYnNpdGUgVXNhZ2UgZm9sZGVyLiAqL1xuICBhc3luYyBleHBvcnRSZXZpZXcoZXZlbnRzOiBVc2FnZUV2ZW50W10sIGRvbWFpbjogc3RyaW5nIHwgbnVsbCwgZmlsdGVyczogRmlsdGVycyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHRvZGF5ID0gZGF5U3RyaW5nKG5ldyBEYXRlKCkpO1xuICAgIGNvbnN0IGYgPSB7IC4uLkRFRkFVTFRfRklMVEVSUywgLi4uZmlsdGVycywgYWN0aW9uOiAnYWxsJyBhcyBjb25zdCwgc3ViOiAnJyB9O1xuICAgIGNvbnN0IHBvc3RzID0gZmlsdGVyUG9zdHMoZXZlbnRzLCBkb21haW4sIGYsIHRvZGF5KTtcbiAgICBjb25zdCBmcm9tID0gcmFuZ2VTdGFydChmLnJhbmdlLCB0b2RheSk7XG4gICAgY29uc3QgbGFiZWwgPSBmLnJhbmdlID09PSAneWVhcicgfHwgZi5yYW5nZSA9PT0gJ2FsbCcgPyB0b2RheS5zbGljZSgwLCA0KSA6IGAke2Zyb219IHRvICR7dG9kYXl9YDtcbiAgICBjb25zdCBmcyA9IHRoaXMuYXBwLnZhdWx0LmFkYXB0ZXI7XG4gICAgaWYgKCEoYXdhaXQgZnMuZXhpc3RzKFVTQUdFX0ZPTERFUikpKSBhd2FpdCBmcy5ta2RpcihVU0FHRV9GT0xERVIpO1xuICAgIGNvbnN0IG5vdGUgPSBgJHtVU0FHRV9GT0xERVJ9L1llYXIgaW4gcmV2aWV3ICR7bGFiZWx9Lm1kYDtcbiAgICBjb25zdCBjc3YgPSBgJHtVU0FHRV9GT0xERVJ9L1Bvc3RzICR7bGFiZWx9LmNzdmA7XG4gICAgYXdhaXQgZnMud3JpdGUobm90ZSwgeWVhckluUmV2aWV3KGxhYmVsLCBwb3N0cywgaW5zaWdodHMoZXZlbnRzLCBkb21haW4sIGYsIHRvZGF5KSkpO1xuICAgIGF3YWl0IGZzLndyaXRlKGNzdiwgdG9Dc3YocG9zdHMpKTtcbiAgICB1aS5ub3RpY2UoYFdyb3RlICR7bm90ZX0gYW5kICR7Y3N2fS5gKTtcbiAgfVxufVxuIiwgIi8vIFRoZSBmaWxlcyB0aGUgdXNhZ2UgdHJhY2tlcidzIGJyb3dzZXIgZXh0ZW5zaW9uIHdyaXRlcyBhbmQgdGhlIEhlbGVuaXRlIHBsdWdpbiByZWFkcy4gQm90aCBzaWRlcyBpbXBvcnQgdGhpcyBtb2R1bGUsIHNvXG4vLyB0aGUgZm9ybWF0IGhhcyBvbmUgZGVmaW5pdGlvbi4gRXZlcnl0aGluZyBoZXJlIGlzIGEgcHVyZSBmdW5jdGlvbiBvdmVyIHBsYWluIGRhdGEuXG5cbi8qKiBUaGUgZm9sZGVyLCBpbnNpZGUgdGhlIHZhdWx0LCB0aGUgZXh0ZW5zaW9uIHdyaXRlcyB0by4gKi9cbmV4cG9ydCBjb25zdCBVU0FHRV9GT0xERVIgPSAnV2Vic2l0ZSBVc2FnZSc7XG5leHBvcnQgY29uc3QgQ09ORklHX0ZJTEUgPSAnX2NvbmZpZy5qc29uJztcbmV4cG9ydCBjb25zdCBFVkVOVFNfUFJFRklYID0gJ2V2ZW50cy0nO1xuXG4vKiogV2hhdCBhIHVzZXIgZGlkIHRvIGEgcG9zdC4gYG9wZW5gIGlzIGEgY2xpY2sgdGhyb3VnaCB0byBpdCBvciBhIHZpZXcgb2YgaXRzIHBhZ2UuICovXG5leHBvcnQgY29uc3QgUE9TVF9BQ1RJT05TID0gWydvcGVuJywgJ3Vwdm90ZScsICdkb3dudm90ZScsICd1bnZvdGUnLCAnc2F2ZScsICd1bnNhdmUnLCAnY29tbWVudCcsICdzaGFyZScsICdoaWRlJ10gYXMgY29uc3Q7XG5leHBvcnQgdHlwZSBQb3N0QWN0aW9uID0gKHR5cGVvZiBQT1NUX0FDVElPTlMpW251bWJlcl07XG5leHBvcnQgY29uc3QgUE9TVF9UWVBFUyA9IFsndGV4dCcsICdsaW5rJywgJ2ltYWdlJywgJ3ZpZGVvJywgJ2dhbGxlcnknLCAncG9sbCcsICdjcm9zc3Bvc3QnLCAnb3RoZXInXSBhcyBjb25zdDtcbmV4cG9ydCB0eXBlIFBvc3RUeXBlID0gKHR5cGVvZiBQT1NUX1RZUEVTKVtudW1iZXJdO1xuXG4vKiogQWN0aXZlIHNlY29uZHMgb24gYSBzaXRlIG9uIG9uZSBkYXkuIFdyaXR0ZW4gZm9yIGV2ZXJ5IHNpdGUgdGhhdCBpcyBub3Qgb24gdGhlIG5ldmVyLXJlY29yZCBsaXN0LiAqL1xuZXhwb3J0IGludGVyZmFjZSBUaW1lRXZlbnQge1xuICB0OiAndGltZSc7XG4gIC8qKiBFcG9jaCBtcyB3aGVuIHRoZSBsaW5lIHdhcyB3cml0dGVuLiAqL1xuICB0czogbnVtYmVyO1xuICAvKiogTG9jYWwgZGF5LCBZWVlZLU1NLURELiAqL1xuICBkYXk6IHN0cmluZztcbiAgZG9tYWluOiBzdHJpbmc7XG4gIHNlY3M6IG51bWJlcjtcbn1cblxuLyoqIE9uZSBhY3Rpb24gb24gb25lIHBvc3QuIE1ldGFkYXRhIG9ubHk6IG5ldmVyIGEgcG9zdCBib2R5IG9yIGNvbW1lbnQgdGV4dC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgUG9zdEV2ZW50IHtcbiAgdDogJ3Bvc3QnO1xuICB0czogbnVtYmVyO1xuICBkYXk6IHN0cmluZztcbiAgZG9tYWluOiBzdHJpbmc7XG4gIC8qKiBQYXRoIHdpdGhvdXQgcXVlcnkgb3IgaGFzaC4gKi9cbiAgcGF0aDogc3RyaW5nO1xuICBhY3Rpb246IFBvc3RBY3Rpb247XG4gIGlkOiBzdHJpbmc7XG4gIHRpdGxlOiBzdHJpbmc7XG4gIHN1Yj86IHN0cmluZztcbiAgYXV0aG9yPzogc3RyaW5nO1xuICBmbGFpcj86IHN0cmluZztcbiAgcHR5cGU/OiBQb3N0VHlwZTtcbiAgbGlua0RvbWFpbj86IHN0cmluZztcbiAgbnNmdz86IGJvb2xlYW47XG4gIHNjb3JlPzogbnVtYmVyO1xuICBjb21tZW50cz86IG51bWJlcjtcbn1cblxuZXhwb3J0IHR5cGUgVXNhZ2VFdmVudCA9IFRpbWVFdmVudCB8IFBvc3RFdmVudDtcblxuLyoqIFNldHRpbmdzIHRoZSBwbHVnaW4gb3ducyBhbmQgd3JpdGVzOyB0aGUgZXh0ZW5zaW9uIHJlLXJlYWRzIHRoZW0gb24gZXZlcnkgZmx1c2guICovXG5leHBvcnQgaW50ZXJmYWNlIFVzYWdlQ29uZmlnIHtcbiAgdjogMTtcbiAgcGF1c2VkOiBib29sZWFuO1xuICAvKiogU2l0ZXMgdGhhdCBhbHNvIHJlY29yZCBwYXRoIGFuZCBwZXItcG9zdCBkZXRhaWwuICovXG4gIGRldGFpbFNpdGVzOiBzdHJpbmdbXTtcbiAgLyoqIFNpdGVzIHRoYXQgcmVjb3JkIG5vdGhpbmcsIG5vdCBldmVuIGEgZG9tYWluLiAqL1xuICBuZXZlclNpdGVzOiBzdHJpbmdbXTtcbiAgdXBkYXRlZDogbnVtYmVyO1xufVxuXG5leHBvcnQgY29uc3QgREVGQVVMVF9DT05GSUc6IFVzYWdlQ29uZmlnID0geyB2OiAxLCBwYXVzZWQ6IGZhbHNlLCBkZXRhaWxTaXRlczogWydyZWRkaXQuY29tJ10sIG5ldmVyU2l0ZXM6IFtdLCB1cGRhdGVkOiAwIH07XG5cbmNvbnN0IE1BWF9URVhUID0gMzAwO1xuY29uc3QgdGV4dCA9ICh2OiB1bmtub3duLCBtYXggPSBNQVhfVEVYVCk6IHN0cmluZyB8IHVuZGVmaW5lZCA9PiAodHlwZW9mIHYgPT09ICdzdHJpbmcnICYmIHYudHJpbSgpID8gdi50cmltKCkuc2xpY2UoMCwgbWF4KSA6IHVuZGVmaW5lZCk7XG5jb25zdCBjb3VudCA9ICh2OiB1bmtub3duKTogbnVtYmVyIHwgdW5kZWZpbmVkID0+ICh0eXBlb2YgdiA9PT0gJ251bWJlcicgJiYgTnVtYmVyLmlzRmluaXRlKHYpICYmIHYgPj0gMCA/IE1hdGgucm91bmQodikgOiB1bmRlZmluZWQpO1xuY29uc3QgREFZID0gL15cXGR7NH0tXFxkezJ9LVxcZHsyfSQvO1xuXG4vKiogQSBob3N0IG5hbWUgd2l0aG91dCBcInd3dy5cIiBvciBhIHBvcnQsIGxvd2VyIGNhc2U7ICcnIHdoZW4gaXQgaXMgbm90IG9uZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBub3JtYWxpemVEb21haW4oaW5wdXQ6IHN0cmluZyk6IHN0cmluZyB7XG4gIGxldCBob3N0ID0gaW5wdXQudHJpbSgpLnRvTG93ZXJDYXNlKCk7XG4gIGlmICghaG9zdCkgcmV0dXJuICcnO1xuICBpZiAoaG9zdC5pbmNsdWRlcygnOi8vJykpIHtcbiAgICB0cnkge1xuICAgICAgaG9zdCA9IG5ldyBVUkwoaG9zdCkuaG9zdG5hbWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gJyc7XG4gICAgfVxuICB9XG4gIGhvc3QgPSBob3N0LnJlcGxhY2UoL153d3dcXC4vLCAnJykucmVwbGFjZSgvOlxcZCskLywgJycpLnJlcGxhY2UoL1xcLiQvLCAnJyk7XG4gIHJldHVybiAvXlthLXowLTkuLV0rJC8udGVzdChob3N0KSAmJiBob3N0LmluY2x1ZGVzKCcuJykgPyBob3N0IDogJyc7XG59XG5cbi8qKiBUcnVlIHdoZW4gYGRvbWFpbmAgaXMgYHNpdGVgIG9yIGEgc3ViLWRvbWFpbiBvZiBpdC4gKi9cbmV4cG9ydCBjb25zdCBtYXRjaGVzU2l0ZSA9IChkb21haW46IHN0cmluZywgc2l0ZTogc3RyaW5nKTogYm9vbGVhbiA9PiBkb21haW4gPT09IHNpdGUgfHwgZG9tYWluLmVuZHNXaXRoKGAuJHtzaXRlfWApO1xuXG4vKiogQSBwYXRoIHdpdGggaXRzIHF1ZXJ5IHN0cmluZyBhbmQgaGFzaCByZW1vdmVkLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNsZWFuUGF0aChwYXRoOiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBjdXQgPSBwYXRoLnNwbGl0KC9bPyNdLylbMF0gfHwgJy8nO1xuICByZXR1cm4gY3V0LnNsaWNlKDAsIDUwMCk7XG59XG5cbi8qKiBMb2NhbCBkYXkgb2YgYSB0aW1lLCBZWVlZLU1NLURELiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRheU9mKG1zOiBudW1iZXIpOiBzdHJpbmcge1xuICBjb25zdCBkID0gbmV3IERhdGUobXMpO1xuICBjb25zdCBwID0gKG46IG51bWJlcikgPT4gU3RyaW5nKG4pLnBhZFN0YXJ0KDIsICcwJyk7XG4gIHJldHVybiBgJHtkLmdldEZ1bGxZZWFyKCl9LSR7cChkLmdldE1vbnRoKCkgKyAxKX0tJHtwKGQuZ2V0RGF0ZSgpKX1gO1xufVxuXG5leHBvcnQgY29uc3QgZXZlbnRzRmlsZU5hbWUgPSAoZGF5OiBzdHJpbmcpOiBzdHJpbmcgPT4gYCR7RVZFTlRTX1BSRUZJWH0ke2RheX0uanNvbmxgO1xuXG4vKiogVGhlIGRheSBpbiBhbiBldmVudHMgZmlsZSBuYW1lLCBvciBudWxsIHdoZW4gdGhlIG5hbWUgaXMgbm90IG9uZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkYXlPZkZpbGUobmFtZTogc3RyaW5nKTogc3RyaW5nIHwgbnVsbCB7XG4gIGNvbnN0IG0gPSAvXmV2ZW50cy0oXFxkezR9LVxcZHsyfS1cXGR7Mn0pXFwuanNvbmwkLy5leGVjKG5hbWUpO1xuICByZXR1cm4gbSA/IG1bMV0gOiBudWxsO1xufVxuXG4vKiogUmVhZHMgb25lIEpTT05MIGxpbmUuIEFueXRoaW5nIG1hbGZvcm1lZCBvciBvdXQgb2Ygc2hhcGUgaXMgZHJvcHBlZCAobnVsbCksIGFuZCB0ZXh0IGlzIHRyaW1tZWQgYW5kIGNhcHBlZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUV2ZW50KGxpbmU6IHN0cmluZyk6IFVzYWdlRXZlbnQgfCBudWxsIHtcbiAgbGV0IG86IGFueTtcbiAgdHJ5IHtcbiAgICBvID0gSlNPTi5wYXJzZShsaW5lKTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbiAgaWYgKCFvIHx8IHR5cGVvZiBvICE9PSAnb2JqZWN0JykgcmV0dXJuIG51bGw7XG4gIGNvbnN0IGRvbWFpbiA9IHR5cGVvZiBvLmRvbWFpbiA9PT0gJ3N0cmluZycgPyBub3JtYWxpemVEb21haW4oby5kb21haW4pIDogJyc7XG4gIGNvbnN0IHRzID0gY291bnQoby50cyk7XG4gIGlmICghZG9tYWluIHx8IHRzID09PSB1bmRlZmluZWQgfHwgdHlwZW9mIG8uZGF5ICE9PSAnc3RyaW5nJyB8fCAhREFZLnRlc3Qoby5kYXkpKSByZXR1cm4gbnVsbDtcbiAgaWYgKG8udCA9PT0gJ3RpbWUnKSB7XG4gICAgY29uc3Qgc2VjcyA9IGNvdW50KG8uc2Vjcyk7XG4gICAgcmV0dXJuIHNlY3MgPT09IHVuZGVmaW5lZCA/IG51bGwgOiB7IHQ6ICd0aW1lJywgdHMsIGRheTogby5kYXksIGRvbWFpbiwgc2VjcyB9O1xuICB9XG4gIGlmIChvLnQgIT09ICdwb3N0JyB8fCAhKFBPU1RfQUNUSU9OUyBhcyByZWFkb25seSBzdHJpbmdbXSkuaW5jbHVkZXMoby5hY3Rpb24pKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgaWQgPSB0ZXh0KG8uaWQsIDQwKTtcbiAgY29uc3QgdGl0bGUgPSB0ZXh0KG8udGl0bGUpO1xuICBpZiAoIWlkIHx8ICF0aXRsZSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IGV2OiBQb3N0RXZlbnQgPSB7IHQ6ICdwb3N0JywgdHMsIGRheTogby5kYXksIGRvbWFpbiwgcGF0aDogY2xlYW5QYXRoKHR5cGVvZiBvLnBhdGggPT09ICdzdHJpbmcnID8gby5wYXRoIDogJy8nKSwgYWN0aW9uOiBvLmFjdGlvbiwgaWQsIHRpdGxlIH07XG4gIGNvbnN0IHN1YiA9IHRleHQoby5zdWIsIDYwKTtcbiAgY29uc3QgYXV0aG9yID0gdGV4dChvLmF1dGhvciwgNjApO1xuICBjb25zdCBmbGFpciA9IHRleHQoby5mbGFpciwgODApO1xuICBjb25zdCBsaW5rRG9tYWluID0gdHlwZW9mIG8ubGlua0RvbWFpbiA9PT0gJ3N0cmluZycgPyBub3JtYWxpemVEb21haW4oby5saW5rRG9tYWluKSA6ICcnO1xuICBpZiAoc3ViKSBldi5zdWIgPSBzdWI7XG4gIGlmIChhdXRob3IpIGV2LmF1dGhvciA9IGF1dGhvcjtcbiAgaWYgKGZsYWlyKSBldi5mbGFpciA9IGZsYWlyO1xuICBpZiAoKFBPU1RfVFlQRVMgYXMgcmVhZG9ubHkgc3RyaW5nW10pLmluY2x1ZGVzKG8ucHR5cGUpKSBldi5wdHlwZSA9IG8ucHR5cGU7XG4gIGlmIChsaW5rRG9tYWluKSBldi5saW5rRG9tYWluID0gbGlua0RvbWFpbjtcbiAgaWYgKG8ubnNmdyA9PT0gdHJ1ZSkgZXYubnNmdyA9IHRydWU7XG4gIGNvbnN0IHNjb3JlID0gdHlwZW9mIG8uc2NvcmUgPT09ICdudW1iZXInICYmIE51bWJlci5pc0Zpbml0ZShvLnNjb3JlKSA/IE1hdGgucm91bmQoby5zY29yZSkgOiB1bmRlZmluZWQ7XG4gIGNvbnN0IGNvbW1lbnRzID0gY291bnQoby5jb21tZW50cyk7XG4gIGlmIChzY29yZSAhPT0gdW5kZWZpbmVkKSBldi5zY29yZSA9IHNjb3JlO1xuICBpZiAoY29tbWVudHMgIT09IHVuZGVmaW5lZCkgZXYuY29tbWVudHMgPSBjb21tZW50cztcbiAgcmV0dXJuIGV2O1xufVxuXG5leHBvcnQgY29uc3Qgc2VyaWFsaXplRXZlbnQgPSAoZTogVXNhZ2VFdmVudCk6IHN0cmluZyA9PiBKU09OLnN0cmluZ2lmeShlKTtcblxuLyoqIFBhcnNlcyBhIHdob2xlIGZpbGUncyB0ZXh0LCBza2lwcGluZyBibGFuayBhbmQgbWFsZm9ybWVkIGxpbmVzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlRXZlbnRzKHRleHRDb250ZW50OiBzdHJpbmcpOiBVc2FnZUV2ZW50W10ge1xuICBjb25zdCBvdXQ6IFVzYWdlRXZlbnRbXSA9IFtdO1xuICBmb3IgKGNvbnN0IGxpbmUgb2YgdGV4dENvbnRlbnQuc3BsaXQoJ1xcbicpKSB7XG4gICAgaWYgKCFsaW5lLnRyaW0oKSkgY29udGludWU7XG4gICAgY29uc3QgZXYgPSBwYXJzZUV2ZW50KGxpbmUpO1xuICAgIGlmIChldikgb3V0LnB1c2goZXYpO1xuICB9XG4gIHJldHVybiBvdXQ7XG59XG5cbmNvbnN0IHNpdGVzID0gKHY6IHVua25vd24pOiBzdHJpbmdbXSA9PiAoQXJyYXkuaXNBcnJheSh2KSA/IFsuLi5uZXcgU2V0KHYubWFwKChzKSA9PiAodHlwZW9mIHMgPT09ICdzdHJpbmcnID8gbm9ybWFsaXplRG9tYWluKHMpIDogJycpKS5maWx0ZXIoQm9vbGVhbikpXSA6IFtdKTtcblxuLyoqIFJlYWRzIGBfY29uZmlnLmpzb25gOyBhIG1pc3Npbmcgb3IgYnJva2VuIGZpbGUgZ2l2ZXMgdGhlIGRlZmF1bHRzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlQ29uZmlnKHJhdzogc3RyaW5nIHwgbnVsbCB8IHVuZGVmaW5lZCk6IFVzYWdlQ29uZmlnIHtcbiAgaWYgKCFyYXcpIHJldHVybiB7IC4uLkRFRkFVTFRfQ09ORklHLCBkZXRhaWxTaXRlczogWy4uLkRFRkFVTFRfQ09ORklHLmRldGFpbFNpdGVzXSB9O1xuICB0cnkge1xuICAgIGNvbnN0IG8gPSBKU09OLnBhcnNlKHJhdyk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHY6IDEsXG4gICAgICBwYXVzZWQ6IG8/LnBhdXNlZCA9PT0gdHJ1ZSxcbiAgICAgIGRldGFpbFNpdGVzOiBBcnJheS5pc0FycmF5KG8/LmRldGFpbFNpdGVzKSA/IHNpdGVzKG8uZGV0YWlsU2l0ZXMpIDogWy4uLkRFRkFVTFRfQ09ORklHLmRldGFpbFNpdGVzXSxcbiAgICAgIG5ldmVyU2l0ZXM6IHNpdGVzKG8/Lm5ldmVyU2l0ZXMpLFxuICAgICAgdXBkYXRlZDogY291bnQobz8udXBkYXRlZCkgPz8gMCxcbiAgICB9O1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4geyAuLi5ERUZBVUxUX0NPTkZJRywgZGV0YWlsU2l0ZXM6IFsuLi5ERUZBVUxUX0NPTkZJRy5kZXRhaWxTaXRlc10gfTtcbiAgfVxufVxuXG5leHBvcnQgY29uc3Qgc2VyaWFsaXplQ29uZmlnID0gKGM6IFVzYWdlQ29uZmlnKTogc3RyaW5nID0+IEpTT04uc3RyaW5naWZ5KGMsIG51bGwsIDIpO1xuXG4vKiogV2hhdCBhIHNpdGUgbWF5IHJlY29yZCB1bmRlciBhIGNvbmZpZy4gYG5vbmVgOiBub3RoaW5nOyBgdGltZWA6IGRvbWFpbiBhbmQgYWN0aXZlIHRpbWU7IGBkZXRhaWxgOiBhbHNvIHBhdGggYW5kIHBvc3RzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlY29yZGluZ0xldmVsKGNvbmZpZzogVXNhZ2VDb25maWcsIGRvbWFpbjogc3RyaW5nKTogJ25vbmUnIHwgJ3RpbWUnIHwgJ2RldGFpbCcge1xuICBpZiAoY29uZmlnLnBhdXNlZCkgcmV0dXJuICdub25lJztcbiAgY29uc3QgZCA9IG5vcm1hbGl6ZURvbWFpbihkb21haW4pO1xuICBpZiAoIWQgfHwgY29uZmlnLm5ldmVyU2l0ZXMuc29tZSgocykgPT4gbWF0Y2hlc1NpdGUoZCwgcykpKSByZXR1cm4gJ25vbmUnO1xuICByZXR1cm4gY29uZmlnLmRldGFpbFNpdGVzLnNvbWUoKHMpID0+IG1hdGNoZXNTaXRlKGQsIHMpKSA/ICdkZXRhaWwnIDogJ3RpbWUnO1xufVxuIiwgIi8vIFR1cm5zIHRoZSBleHRlbnNpb24ncyBldmVudHMgaW50byB3aGF0IHRoZSB2aWV3cyBzaG93LiBQdXJlIGZ1bmN0aW9uczogbm8gdmF1bHQsIG5vIERPTS5cbmltcG9ydCB7IG1hdGNoZXNTaXRlLCB0eXBlIFBvc3RFdmVudCwgdHlwZSBVc2FnZUV2ZW50IH0gZnJvbSAnQGhlbGVuaXRlL3VzYWdlLXNjaGVtYSc7XG5cbmV4cG9ydCB0eXBlIFJhbmdlS2V5ID0gJ3RvZGF5JyB8ICc3ZCcgfCAnMzBkJyB8ICdxdWFydGVyJyB8ICd5ZWFyJyB8ICdhbGwnO1xuZXhwb3J0IGNvbnN0IFJBTkdFX0RBWVM6IFJlY29yZDxSYW5nZUtleSwgbnVtYmVyPiA9IHsgdG9kYXk6IDEsICc3ZCc6IDcsICczMGQnOiAzMCwgcXVhcnRlcjogOTEsIHllYXI6IDM2NSwgYWxsOiAwIH07XG5cbi8qKiBBIHNpdGUgdXNlZCBvbiBhdCBsZWFzdCB0aGlzIG1hbnkgb2YgdGhlIGxhc3QgNyBkYXlzIGlzIERhaWx5LiAqL1xuZXhwb3J0IGNvbnN0IERBSUxZX0RBWVMgPSA1O1xuXG5jb25zdCBwMiA9IChuOiBudW1iZXIpID0+IFN0cmluZyhuKS5wYWRTdGFydCgyLCAnMCcpO1xuZXhwb3J0IGNvbnN0IGRheVN0cmluZyA9IChkOiBEYXRlKTogc3RyaW5nID0+IGAke2QuZ2V0RnVsbFllYXIoKX0tJHtwMihkLmdldE1vbnRoKCkgKyAxKX0tJHtwMihkLmdldERhdGUoKSl9YDtcbi8qKiBUaGUgZGF5IGBuYCBkYXlzIGJlZm9yZSBgdG9kYXlgIChZWVlZLU1NLUREKS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkYXlzQmVmb3JlKHRvZGF5OiBzdHJpbmcsIG46IG51bWJlcik6IHN0cmluZyB7XG4gIGNvbnN0IFt5LCBtLCBkXSA9IHRvZGF5LnNwbGl0KCctJykubWFwKE51bWJlcik7XG4gIHJldHVybiBkYXlTdHJpbmcobmV3IERhdGUoeSwgbSAtIDEsIGQgLSBuKSk7XG59XG4vKiogVGhlIGZpcnN0IGRheSBhIHJhbmdlIGNvdmVycywgb3IgJycgZm9yIGFsbCB0aW1lLiAqL1xuZXhwb3J0IGNvbnN0IHJhbmdlU3RhcnQgPSAocmFuZ2U6IFJhbmdlS2V5LCB0b2RheTogc3RyaW5nKTogc3RyaW5nID0+IChSQU5HRV9EQVlTW3JhbmdlXSA/IGRheXNCZWZvcmUodG9kYXksIFJBTkdFX0RBWVNbcmFuZ2VdIC0gMSkgOiAnJyk7XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2l0ZVN1bW1hcnkge1xuICBkb21haW46IHN0cmluZztcbiAgYWN0aXZlU2VjczogbnVtYmVyO1xuICBkYXlzVXNlZDogbnVtYmVyO1xuICBwb3N0czogbnVtYmVyO1xuICBkYWlseTogYm9vbGVhbjtcbn1cblxuLyoqIFNpdGVzIHdpdGggdGltZSBpbiB0aGUgcmFuZ2UsIERhaWx5IG9uZXMgZmlyc3QsIHRoZW4gYnkgYWN0aXZlIHRpbWUuIERhaWx5IGxvb2tzIGF0IHRoZSBsYXN0IDcgZGF5cyB3aGF0ZXZlciB0aGUgcmFuZ2UuICovXG5leHBvcnQgZnVuY3Rpb24gc3VtbWFyaXplU2l0ZXMoZXZlbnRzOiBVc2FnZUV2ZW50W10sIHJhbmdlOiBSYW5nZUtleSwgdG9kYXk6IHN0cmluZyk6IFNpdGVTdW1tYXJ5W10ge1xuICBjb25zdCBmcm9tID0gcmFuZ2VTdGFydChyYW5nZSwgdG9kYXkpO1xuICBjb25zdCB3ZWVrRnJvbSA9IGRheXNCZWZvcmUodG9kYXksIDYpO1xuICBjb25zdCBieSA9IG5ldyBNYXA8c3RyaW5nLCB7IHNlY3M6IG51bWJlcjsgZGF5czogU2V0PHN0cmluZz47IHdlZWs6IFNldDxzdHJpbmc+OyBwb3N0czogU2V0PHN0cmluZz4gfT4oKTtcbiAgY29uc3QgZ2V0ID0gKGQ6IHN0cmluZykgPT4ge1xuICAgIGxldCBzID0gYnkuZ2V0KGQpO1xuICAgIGlmICghcykgYnkuc2V0KGQsIChzID0geyBzZWNzOiAwLCBkYXlzOiBuZXcgU2V0KCksIHdlZWs6IG5ldyBTZXQoKSwgcG9zdHM6IG5ldyBTZXQoKSB9KSk7XG4gICAgcmV0dXJuIHM7XG4gIH07XG4gIGZvciAoY29uc3QgZSBvZiBldmVudHMpIHtcbiAgICBjb25zdCBzID0gZ2V0KGUuZG9tYWluKTtcbiAgICBpZiAoZS5kYXkgPj0gd2Vla0Zyb20gJiYgZS5kYXkgPD0gdG9kYXkpIHMud2Vlay5hZGQoZS5kYXkpO1xuICAgIGlmIChlLmRheSA8IGZyb20gfHwgZS5kYXkgPiB0b2RheSkgY29udGludWU7XG4gICAgcy5kYXlzLmFkZChlLmRheSk7XG4gICAgaWYgKGUudCA9PT0gJ3RpbWUnKSBzLnNlY3MgKz0gZS5zZWNzO1xuICAgIGVsc2Ugcy5wb3N0cy5hZGQoZS5pZCk7XG4gIH1cbiAgcmV0dXJuIFsuLi5ieS5lbnRyaWVzKCldXG4gICAgLmZpbHRlcigoWywgc10pID0+IHMuZGF5cy5zaXplID4gMClcbiAgICAubWFwKChbZG9tYWluLCBzXSkgPT4gKHsgZG9tYWluLCBhY3RpdmVTZWNzOiBzLnNlY3MsIGRheXNVc2VkOiBzLmRheXMuc2l6ZSwgcG9zdHM6IHMucG9zdHMuc2l6ZSwgZGFpbHk6IHMud2Vlay5zaXplID49IERBSUxZX0RBWVMgfSkpXG4gICAgLnNvcnQoKGEsIGIpID0+IE51bWJlcihiLmRhaWx5KSAtIE51bWJlcihhLmRhaWx5KSB8fCBiLmFjdGl2ZVNlY3MgLSBhLmFjdGl2ZVNlY3MgfHwgYS5kb21haW4ubG9jYWxlQ29tcGFyZShiLmRvbWFpbikpO1xufVxuXG5leHBvcnQgdHlwZSBBY3Rpb25GaWx0ZXIgPSAnYWxsJyB8ICdvcGVuJyB8ICdsaWtlZCcgfCAnZGlzbGlrZWQnIHwgJ3NhdmVkJztcbmV4cG9ydCBpbnRlcmZhY2UgRmlsdGVycyB7XG4gIHJhbmdlOiBSYW5nZUtleTtcbiAgc3ViOiBzdHJpbmc7XG4gIGFjdGlvbjogQWN0aW9uRmlsdGVyO1xufVxuZXhwb3J0IGNvbnN0IERFRkFVTFRfRklMVEVSUzogRmlsdGVycyA9IHsgcmFuZ2U6ICczMGQnLCBzdWI6ICcnLCBhY3Rpb246ICdhbGwnIH07XG5cbmV4cG9ydCBjb25zdCBpc1Bvc3QgPSAoZTogVXNhZ2VFdmVudCk6IGUgaXMgUG9zdEV2ZW50ID0+IGUudCA9PT0gJ3Bvc3QnO1xuXG4vKiogVGhlIGxhc3Qgdm90ZSBvciBzYXZlIHRoZSB1c2VyIGxlZnQgb24gZWFjaCBwb3N0IGRlY2lkZXMgaWYgaXQgaXMgbGlrZWQsIGRpc2xpa2VkIG9yIHNhdmVkIHRvZGF5LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBvc3RTdGF0ZXMocG9zdHM6IFBvc3RFdmVudFtdKTogTWFwPHN0cmluZywgeyB2b3RlOiAndXAnIHwgJ2Rvd24nIHwgbnVsbDsgc2F2ZWQ6IGJvb2xlYW4gfT4ge1xuICBjb25zdCBzdGF0ZXMgPSBuZXcgTWFwPHN0cmluZywgeyB2b3RlOiAndXAnIHwgJ2Rvd24nIHwgbnVsbDsgc2F2ZWQ6IGJvb2xlYW4gfT4oKTtcbiAgZm9yIChjb25zdCBlIG9mIFsuLi5wb3N0c10uc29ydCgoYSwgYikgPT4gYS50cyAtIGIudHMpKSB7XG4gICAgY29uc3QgcyA9IHN0YXRlcy5nZXQoZS5pZCkgPz8geyB2b3RlOiBudWxsLCBzYXZlZDogZmFsc2UgfTtcbiAgICBpZiAoZS5hY3Rpb24gPT09ICd1cHZvdGUnKSBzLnZvdGUgPSAndXAnO1xuICAgIGVsc2UgaWYgKGUuYWN0aW9uID09PSAnZG93bnZvdGUnKSBzLnZvdGUgPSAnZG93bic7XG4gICAgZWxzZSBpZiAoZS5hY3Rpb24gPT09ICd1bnZvdGUnKSBzLnZvdGUgPSBudWxsO1xuICAgIGVsc2UgaWYgKGUuYWN0aW9uID09PSAnc2F2ZScpIHMuc2F2ZWQgPSB0cnVlO1xuICAgIGVsc2UgaWYgKGUuYWN0aW9uID09PSAndW5zYXZlJykgcy5zYXZlZCA9IGZhbHNlO1xuICAgIHN0YXRlcy5zZXQoZS5pZCwgcyk7XG4gIH1cbiAgcmV0dXJuIHN0YXRlcztcbn1cblxuLyoqIFBvc3QgZXZlbnRzIGZvciBvbmUgc2l0ZSAoYW5kIGl0cyBzdWItZG9tYWlucykgaW5zaWRlIGEgcmFuZ2UsIG5hcnJvd2VkIGJ5IHRoZSBmaWx0ZXJzLiBOZXdlc3QgZmlyc3QuICovXG5leHBvcnQgZnVuY3Rpb24gZmlsdGVyUG9zdHMoZXZlbnRzOiBVc2FnZUV2ZW50W10sIGRvbWFpbjogc3RyaW5nIHwgbnVsbCwgZjogRmlsdGVycywgdG9kYXk6IHN0cmluZyk6IFBvc3RFdmVudFtdIHtcbiAgY29uc3QgZnJvbSA9IHJhbmdlU3RhcnQoZi5yYW5nZSwgdG9kYXkpO1xuICBjb25zdCBhbGwgPSBldmVudHMuZmlsdGVyKGlzUG9zdCkuZmlsdGVyKChlKSA9PiAoIWRvbWFpbiB8fCBtYXRjaGVzU2l0ZShlLmRvbWFpbiwgZG9tYWluKSkgJiYgZS5kYXkgPD0gdG9kYXkpO1xuICAvLyBTdGF0ZXMgY29tZSBmcm9tIHRoZSB3aG9sZSBoaXN0b3J5OiBhIHBvc3Qgdm90ZWQgbGFzdCBtb250aCBhbmQgc3RpbGwgbGlrZWQgaXMgbGlrZWQgbm93LlxuICBjb25zdCBzdGF0ZXMgPSBwb3N0U3RhdGVzKGFsbCk7XG4gIGNvbnN0IGtlZXAgPSBhbGwuZmlsdGVyKChlKSA9PiB7XG4gICAgaWYgKGUuZGF5IDwgZnJvbSkgcmV0dXJuIGZhbHNlO1xuICAgIGlmIChmLnN1YiAmJiBlLnN1YiAhPT0gZi5zdWIpIHJldHVybiBmYWxzZTtcbiAgICBjb25zdCBzdCA9IHN0YXRlcy5nZXQoZS5pZCk7XG4gICAgaWYgKGYuYWN0aW9uID09PSAnb3BlbicpIHJldHVybiBlLmFjdGlvbiA9PT0gJ29wZW4nO1xuICAgIGlmIChmLmFjdGlvbiA9PT0gJ2xpa2VkJykgcmV0dXJuIHN0Py52b3RlID09PSAndXAnICYmIGUuYWN0aW9uID09PSAndXB2b3RlJztcbiAgICBpZiAoZi5hY3Rpb24gPT09ICdkaXNsaWtlZCcpIHJldHVybiBzdD8udm90ZSA9PT0gJ2Rvd24nICYmIGUuYWN0aW9uID09PSAnZG93bnZvdGUnO1xuICAgIGlmIChmLmFjdGlvbiA9PT0gJ3NhdmVkJykgcmV0dXJuIHN0Py5zYXZlZCA9PT0gdHJ1ZSAmJiBlLmFjdGlvbiA9PT0gJ3NhdmUnO1xuICAgIHJldHVybiB0cnVlO1xuICB9KTtcbiAgcmV0dXJuIGtlZXAuc29ydCgoYSwgYikgPT4gYi50cyAtIGEudHMpO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEluc2lnaHRzIHtcbiAgb3BlbmVkOiBudW1iZXI7XG4gIGxpa2VkOiBudW1iZXI7XG4gIGRpc2xpa2VkOiBudW1iZXI7XG4gIHNhdmVkOiBudW1iZXI7XG4gIC8qKiBPbmUgZW50cnkgcGVyIG1vbnRoIGluIHRoZSByYW5nZSwgb2xkZXN0IGZpcnN0OiBbWVlZWS1NTSwgbGlrZXMgbWFkZSB0aGF0IG1vbnRoXS4gKi9cbiAgbGlrZWRQZXJNb250aDogW3N0cmluZywgbnVtYmVyXVtdO1xuICB0b3BTdWJzOiBbc3RyaW5nLCBudW1iZXJdW107XG4gIHRvcERvbWFpbnM6IFtzdHJpbmcsIG51bWJlcl1bXTtcbn1cblxuY29uc3QgbW9udGhzQmV0d2VlbiA9IChmcm9tOiBzdHJpbmcsIHRvOiBzdHJpbmcpOiBzdHJpbmdbXSA9PiB7XG4gIGNvbnN0IG91dDogc3RyaW5nW10gPSBbXTtcbiAgbGV0IFt5LCBtXSA9IGZyb20uc2xpY2UoMCwgNykuc3BsaXQoJy0nKS5tYXAoTnVtYmVyKTtcbiAgY29uc3QgW3R5LCB0bV0gPSB0by5zbGljZSgwLCA3KS5zcGxpdCgnLScpLm1hcChOdW1iZXIpO1xuICB3aGlsZSAoeSA8IHR5IHx8ICh5ID09PSB0eSAmJiBtIDw9IHRtKSkge1xuICAgIG91dC5wdXNoKGAke3l9LSR7cDIobSl9YCk7XG4gICAgaWYgKCsrbSA+IDEyKSAobSA9IDEpLCB5Kys7XG4gIH1cbiAgcmV0dXJuIG91dDtcbn07XG5cbi8qKiBDb3VudHMgb3ZlciBkaXN0aW5jdCBwb3N0czogYSBwb3N0IG9wZW5lZCB0ZW4gdGltZXMgaXMgb3BlbmVkIG9uY2UuICovXG5leHBvcnQgZnVuY3Rpb24gaW5zaWdodHMoZXZlbnRzOiBVc2FnZUV2ZW50W10sIGRvbWFpbjogc3RyaW5nIHwgbnVsbCwgZjogRmlsdGVycywgdG9kYXk6IHN0cmluZyk6IEluc2lnaHRzIHtcbiAgY29uc3QgcG9zdHMgPSBmaWx0ZXJQb3N0cyhldmVudHMsIGRvbWFpbiwgeyAuLi5mLCBhY3Rpb246ICdhbGwnIH0sIHRvZGF5KTtcbiAgY29uc3Qgc3RhdGVzID0gcG9zdFN0YXRlcyhmaWx0ZXJQb3N0cyhldmVudHMsIGRvbWFpbiwgeyAuLi5mLCByYW5nZTogJ2FsbCcsIGFjdGlvbjogJ2FsbCcgfSwgdG9kYXkpKTtcbiAgY29uc3Qgb3BlbmVkID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IGxpa2VkID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IGRpc2xpa2VkID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHNhdmVkID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlck1vbnRoID0gbmV3IE1hcDxzdHJpbmcsIFNldDxzdHJpbmc+PigpO1xuICBjb25zdCBzdWJzID0gbmV3IE1hcDxzdHJpbmcsIFNldDxzdHJpbmc+PigpO1xuICBjb25zdCBkb21zID0gbmV3IE1hcDxzdHJpbmcsIFNldDxzdHJpbmc+PigpO1xuICBjb25zdCBhZGQgPSAobTogTWFwPHN0cmluZywgU2V0PHN0cmluZz4+LCBrOiBzdHJpbmcgfCB1bmRlZmluZWQsIGlkOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoIWspIHJldHVybjtcbiAgICAobS5nZXQoaykgPz8gbS5zZXQoaywgbmV3IFNldCgpKS5nZXQoaykhKS5hZGQoaWQpO1xuICB9O1xuICBmb3IgKGNvbnN0IGUgb2YgcG9zdHMpIHtcbiAgICBjb25zdCBzdCA9IHN0YXRlcy5nZXQoZS5pZCk7XG4gICAgaWYgKGUuYWN0aW9uID09PSAnb3BlbicpIG9wZW5lZC5hZGQoZS5pZCk7XG4gICAgaWYgKGUuYWN0aW9uID09PSAndXB2b3RlJyAmJiBzdD8udm90ZSA9PT0gJ3VwJykgKGxpa2VkLmFkZChlLmlkKSwgYWRkKHBlck1vbnRoLCBlLmRheS5zbGljZSgwLCA3KSwgZS5pZCkpO1xuICAgIGlmIChlLmFjdGlvbiA9PT0gJ2Rvd252b3RlJyAmJiBzdD8udm90ZSA9PT0gJ2Rvd24nKSBkaXNsaWtlZC5hZGQoZS5pZCk7XG4gICAgaWYgKGUuYWN0aW9uID09PSAnc2F2ZScgJiYgc3Q/LnNhdmVkKSBzYXZlZC5hZGQoZS5pZCk7XG4gICAgYWRkKHN1YnMsIGUuc3ViLCBlLmlkKTtcbiAgICBhZGQoZG9tcywgZS5saW5rRG9tYWluLCBlLmlkKTtcbiAgfVxuICBjb25zdCByYW5rID0gKG06IE1hcDxzdHJpbmcsIFNldDxzdHJpbmc+Pik6IFtzdHJpbmcsIG51bWJlcl1bXSA9PlxuICAgIFsuLi5tLmVudHJpZXMoKV0ubWFwKChbaywgdl0pID0+IFtrLCB2LnNpemVdIGFzIFtzdHJpbmcsIG51bWJlcl0pLnNvcnQoKGEsIGIpID0+IGJbMV0gLSBhWzFdIHx8IGFbMF0ubG9jYWxlQ29tcGFyZShiWzBdKSkuc2xpY2UoMCwgOCk7XG4gIGNvbnN0IGZyb20gPSByYW5nZVN0YXJ0KGYucmFuZ2UsIHRvZGF5KSB8fCBbLi4ucGVyTW9udGgua2V5cygpXS5zb3J0KClbMF0gfHwgdG9kYXk7XG4gIGNvbnN0IG1vbnRocyA9IG1vbnRoc0JldHdlZW4oZnJvbSwgdG9kYXkpLnNsaWNlKC0xMik7XG4gIHJldHVybiB7XG4gICAgb3BlbmVkOiBvcGVuZWQuc2l6ZSxcbiAgICBsaWtlZDogbGlrZWQuc2l6ZSxcbiAgICBkaXNsaWtlZDogZGlzbGlrZWQuc2l6ZSxcbiAgICBzYXZlZDogc2F2ZWQuc2l6ZSxcbiAgICBsaWtlZFBlck1vbnRoOiBtb250aHMubWFwKChtKSA9PiBbbSwgcGVyTW9udGguZ2V0KG0pPy5zaXplID8/IDBdKSxcbiAgICB0b3BTdWJzOiByYW5rKHN1YnMpLFxuICAgIHRvcERvbWFpbnM6IHJhbmsoZG9tcyksXG4gIH07XG59XG5cbi8qKiBTdWJyZWRkaXRzIHNlZW4gaW4gdGhlIGV2ZW50cywgbW9zdCB1c2VkIGZpcnN0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHN1YnNPZihldmVudHM6IFVzYWdlRXZlbnRbXSwgZG9tYWluOiBzdHJpbmcgfCBudWxsKTogc3RyaW5nW10ge1xuICBjb25zdCBuID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcbiAgZm9yIChjb25zdCBlIG9mIGV2ZW50cykgaWYgKGlzUG9zdChlKSAmJiBlLnN1YiAmJiAoIWRvbWFpbiB8fCBtYXRjaGVzU2l0ZShlLmRvbWFpbiwgZG9tYWluKSkpIG4uc2V0KGUuc3ViLCAobi5nZXQoZS5zdWIpID8/IDApICsgMSk7XG4gIHJldHVybiBbLi4ubi5lbnRyaWVzKCldLnNvcnQoKGEsIGIpID0+IGJbMV0gLSBhWzFdIHx8IGFbMF0ubG9jYWxlQ29tcGFyZShiWzBdKSkubWFwKChba10pID0+IGspO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZm9ybWF0RHVyYXRpb24oc2VjczogbnVtYmVyKTogc3RyaW5nIHtcbiAgaWYgKHNlY3MgPCA2MCkgcmV0dXJuIGAke01hdGgucm91bmQoc2Vjcyl9c2A7XG4gIGNvbnN0IG0gPSBNYXRoLmZsb29yKHNlY3MgLyA2MCk7XG4gIGlmIChtIDwgNjApIHJldHVybiBgJHttfW1gO1xuICBjb25zdCBoID0gTWF0aC5mbG9vcihtIC8gNjApO1xuICByZXR1cm4gbSAlIDYwID8gYCR7aH1oICR7bSAlIDYwfW1gIDogYCR7aH1oYDtcbn1cblxuIiwgIi8vIFllYXIgaW4gcmV2aWV3OiBhIG1hcmtkb3duIG5vdGUgYW5kIGEgQ1NWIG9mIHRoZSBmaWx0ZXJlZCBwb3N0cywgd3JpdHRlbiBpbnRvIHRoZSB2YXVsdC5cbmltcG9ydCB0eXBlIHsgUG9zdEV2ZW50IH0gZnJvbSAnQGhlbGVuaXRlL3VzYWdlLXNjaGVtYSc7XG5pbXBvcnQgeyBwb3N0U3RhdGVzLCB0eXBlIEluc2lnaHRzIH0gZnJvbSAnLi9hZ2dyZWdhdGUnO1xuXG5jb25zdCBjc3ZDZWxsID0gKHY6IHVua25vd24pOiBzdHJpbmcgPT4ge1xuICBjb25zdCBzID0gdiA9PT0gdW5kZWZpbmVkIHx8IHYgPT09IG51bGwgPyAnJyA6IFN0cmluZyh2KTtcbiAgcmV0dXJuIC9bXCIsXFxuXS8udGVzdChzKSA/IGBcIiR7cy5yZXBsYWNlKC9cIi9nLCAnXCJcIicpfVwiYCA6IHM7XG59O1xuXG5jb25zdCBDT0xVTU5TID0gWydkYXknLCAndGltZScsICdhY3Rpb24nLCAnc3VicmVkZGl0JywgJ3RpdGxlJywgJ2F1dGhvcicsICdmbGFpcicsICd0eXBlJywgJ2xpbmtfZG9tYWluJywgJ25zZncnLCAnc2NvcmUnLCAnY29tbWVudHMnLCAncG9zdF9pZCcsICdwYXRoJ10gYXMgY29uc3Q7XG5cbmV4cG9ydCBmdW5jdGlvbiB0b0Nzdihwb3N0czogUG9zdEV2ZW50W10pOiBzdHJpbmcge1xuICBjb25zdCByb3dzID0gcG9zdHMubWFwKChlKSA9PlxuICAgIFtlLmRheSwgbmV3IERhdGUoZS50cykudG9JU09TdHJpbmcoKSwgZS5hY3Rpb24sIGUuc3ViLCBlLnRpdGxlLCBlLmF1dGhvciwgZS5mbGFpciwgZS5wdHlwZSwgZS5saW5rRG9tYWluLCBlLm5zZncgPyAndHJ1ZScgOiAnJywgZS5zY29yZSwgZS5jb21tZW50cywgZS5pZCwgZS5wYXRoXS5tYXAoY3N2Q2VsbCkuam9pbignLCcpLFxuICApO1xuICByZXR1cm4gW0NPTFVNTlMuam9pbignLCcpLCAuLi5yb3dzXS5qb2luKCdcXG4nKSArICdcXG4nO1xufVxuXG5jb25zdCBsaW5rID0gKGU6IFBvc3RFdmVudCkgPT4gYCR7ZS50aXRsZS5yZXBsYWNlKC9bW1xcXXxdL2csICcgJyl9JHtlLnN1YiA/IGAgKHIvJHtlLnN1Yn0pYCA6ICcnfWA7XG5cbi8qKiBUaGUgbm90ZSBib2R5LiBgbGFiZWxgIG5hbWVzIHRoZSBwZXJpb2QsIGZvciBleGFtcGxlIFwiMjAyNlwiLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHllYXJJblJldmlldyhsYWJlbDogc3RyaW5nLCBwb3N0czogUG9zdEV2ZW50W10sIGk6IEluc2lnaHRzKTogc3RyaW5nIHtcbiAgY29uc3Qgc3RhdGVzID0gcG9zdFN0YXRlcyhwb3N0cyk7XG4gIGNvbnN0IHNlZW4gPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgbGlrZWRQb3N0cyA9IHBvc3RzXG4gICAgLmZpbHRlcigoZSkgPT4gZS5hY3Rpb24gPT09ICd1cHZvdGUnICYmIHN0YXRlcy5nZXQoZS5pZCk/LnZvdGUgPT09ICd1cCcgJiYgIXNlZW4uaGFzKGUuaWQpICYmIHNlZW4uYWRkKGUuaWQpKVxuICAgIC5zb3J0KChhLCBiKSA9PiAoYi5zY29yZSA/PyAwKSAtIChhLnNjb3JlID8/IDApKVxuICAgIC5zbGljZSgwLCAyNSk7XG4gIGNvbnN0IGxpbmVzID0gW1xuICAgIGAjIFllYXIgaW4gcmV2aWV3ICR7bGFiZWx9YCxcbiAgICAnJyxcbiAgICBgV3JpdHRlbiBmcm9tIHRoZSBXZWJzaXRlIFVzYWdlIGZvbGRlci4gTm90aGluZyBoZXJlIGxlZnQgeW91ciBjb21wdXRlci5gLFxuICAgICcnLFxuICAgICcjIyBDb3VudHMnLFxuICAgICcnLFxuICAgIGAtIE9wZW5lZDogJHtpLm9wZW5lZH1gLFxuICAgIGAtIExpa2VkOiAke2kubGlrZWR9YCxcbiAgICBgLSBEaXNsaWtlZDogJHtpLmRpc2xpa2VkfWAsXG4gICAgYC0gU2F2ZWQ6ICR7aS5zYXZlZH1gLFxuICAgICcnLFxuICAgICcjIyBMaWtlZCBwZXIgbW9udGgnLFxuICAgICcnLFxuICAgIC4uLmkubGlrZWRQZXJNb250aC5tYXAoKFttLCBuXSkgPT4gYC0gJHttfTogJHtufWApLFxuICAgICcnLFxuICAgICcjIyBUb3Agc3VicmVkZGl0cycsXG4gICAgJycsXG4gICAgLi4uKGkudG9wU3Vicy5sZW5ndGggPyBpLnRvcFN1YnMubWFwKChbcywgbl0pID0+IGAtIHIvJHtzfTogJHtufWApIDogWyctIE5vbmUgeWV0J10pLFxuICAgICcnLFxuICAgICcjIyBUb3AgbGluayBkb21haW5zJyxcbiAgICAnJyxcbiAgICAuLi4oaS50b3BEb21haW5zLmxlbmd0aCA/IGkudG9wRG9tYWlucy5tYXAoKFtkLCBuXSkgPT4gYC0gJHtkfTogJHtufWApIDogWyctIE5vbmUgeWV0J10pLFxuICAgICcnLFxuICAgICcjIyBQb3N0cyB5b3UgbGlrZWQnLFxuICAgICcnLFxuICAgIC4uLihsaWtlZFBvc3RzLmxlbmd0aCA/IGxpa2VkUG9zdHMubWFwKChlKSA9PiBgLSAke2xpbmsoZSl9JHtlLnNjb3JlICE9PSB1bmRlZmluZWQgPyBgLCAke2Uuc2NvcmV9IHBvaW50c2AgOiAnJ31gKSA6IFsnLSBOb25lIHlldCddKSxcbiAgICAnJyxcbiAgXTtcbiAgcmV0dXJuIGxpbmVzLmpvaW4oJ1xcbicpO1xufVxuIiwgIi8vIFNldHRpbmdzIHRhYjogcmVjb3JkaW5nIGNvbnRyb2xzICh3cml0dGVuIHRvIF9jb25maWcuanNvbiBmb3IgdGhlIGV4dGVuc2lvbiksIGRhdGEgZGVsZXRpb24sIGFuZCB0aGUgc2V0dXAgc3RlcHMuXG5pbXBvcnQgeyBQbHVnaW5TZXR0aW5nVGFiLCB0eXBlIEFwcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgbm9ybWFsaXplRG9tYWluIH0gZnJvbSAnQGhlbGVuaXRlL3VzYWdlLXNjaGVtYSc7XG5pbXBvcnQgdHlwZSBXZWJzaXRlVXNhZ2VQbHVnaW4gZnJvbSAnLi9tYWluJztcblxuZXhwb3J0IGNvbnN0IFJFVEFJTl9PUFRJT05TOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0geyAnMCc6ICdOZXZlcicsICc5MCc6ICc5MCBkYXlzJywgJzE4MCc6ICcxODAgZGF5cycsICczNjUnOiAnMSB5ZWFyJyB9O1xuXG5leHBvcnQgY2xhc3MgVXNhZ2VTZXR0aW5nVGFiIGV4dGVuZHMgUGx1Z2luU2V0dGluZ1RhYiB7XG4gIGNvbnN0cnVjdG9yKGFwcDogQXBwLCBwcml2YXRlIHBsdWdpbjogV2Vic2l0ZVVzYWdlUGx1Z2luKSB7XG4gICAgc3VwZXIoYXBwLCBwbHVnaW4pO1xuICB9XG5cbiAgZGlzcGxheSgpOiB2b2lkIHtcbiAgICB2b2lkIHRoaXMuZHJhdygpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBkcmF3KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGVsID0gdGhpcy5jb250YWluZXJFbDtcbiAgICBjb25zdCBjb25maWcgPSBhd2FpdCB0aGlzLnBsdWdpbi5zdG9yZSgpLmxvYWRDb25maWcoKTtcbiAgICBjb25zdCB0b3AgPSBlbC5zY3JvbGxUb3A7XG4gICAgZWwuZW1wdHkoKTtcbiAgICBjb25zdCBzYXZlID0gYXN5bmMgKHBhdGNoOiBQYXJ0aWFsPHR5cGVvZiBjb25maWc+KSA9PiB7XG4gICAgICBhd2FpdCB0aGlzLnBsdWdpbi5zdG9yZSgpLnNhdmVDb25maWcoeyAuLi5jb25maWcsIC4uLnBhdGNoIH0pO1xuICAgICAgYXdhaXQgdGhpcy5kcmF3KCk7XG4gICAgfTtcblxuICAgIGNvbnN0IHJlYyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdSZWNvcmRpbmcnKTtcbiAgICBuZXcgdWkuc2V0dGluZ3Mucm93KHJlYykuc2V0TmFtZSgnUGF1c2UgcmVjb3JkaW5nJykuc2V0RGVzYygnTm90aGluZyBpcyB3cml0dGVuIHdoaWxlIHBhdXNlZC4nKS5hZGRUb2dnbGUoKHQpID0+IHQuc2V0VmFsdWUoY29uZmlnLnBhdXNlZCkub25DaGFuZ2UoKHYpID0+IHZvaWQgc2F2ZSh7IHBhdXNlZDogdiB9KSkpO1xuICAgIHRoaXMuc2l0ZUxpc3QocmVjLCAnS2VlcCBwYXRoIGFuZCB0aXRsZSBmb3InLCAnT3RoZXIgc2l0ZXMgcmVjb3JkIG9ubHkgdGhlIGRvbWFpbiBhbmQgYWN0aXZlIHRpbWUuJywgY29uZmlnLmRldGFpbFNpdGVzLCAobGlzdCkgPT4gc2F2ZSh7IGRldGFpbFNpdGVzOiBsaXN0IH0pKTtcbiAgICB0aGlzLnNpdGVMaXN0KHJlYywgJ05ldmVyIHJlY29yZCcsICdUaGVzZSBzaXRlcyB3cml0ZSBub3RoaW5nLCBub3QgZXZlbiBhIGRvbWFpbi4nLCBjb25maWcubmV2ZXJTaXRlcywgKGxpc3QpID0+IHNhdmUoeyBuZXZlclNpdGVzOiBsaXN0IH0pKTtcblxuICAgIGNvbnN0IGRhdGEgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGVsLCAnRGF0YScpO1xuICAgIG5ldyB1aS5zZXR0aW5ncy5yb3coZGF0YSlcbiAgICAgIC5zZXROYW1lKCdEZWxldGUgb2xkZXIgdGhhbicpXG4gICAgICAuc2V0RGVzYygnQ2hlY2tlZCBlYWNoIHRpbWUgSGVsZW5pdGUgc3RhcnRzLiBOZXZlciBrZWVwcyBldmVyeXRoaW5nLicpXG4gICAgICAuYWRkRHJvcGRvd24oKGQpID0+IGQuYWRkT3B0aW9ucyhSRVRBSU5fT1BUSU9OUykuc2V0VmFsdWUoU3RyaW5nKHRoaXMucGx1Z2luLnNldHRpbmdzLnJldGFpbkRheXMpKS5vbkNoYW5nZSgodikgPT4gdm9pZCB0aGlzLnBsdWdpbi5zZXRSZXRhaW5EYXlzKE51bWJlcih2KSkpKTtcbiAgICBjb25zdCBkZWwgPSBuZXcgdWkuc2V0dGluZ3Mucm93KGRhdGEpLnNldE5hbWUoJ0RlbGV0ZSBhbGwgdXNhZ2UgZGF0YScpLnNldERlc2MoJ1JlbW92ZXMgZXZlcnkgcmVjb3JkZWQgZXZlbnQgZnJvbSB0aGUgZmlsZXMgaW4gdGhlIGZvbGRlci4nKTtcbiAgICB1aS5idXR0b24oZGVsLmNvbnRyb2xFbCwgeyB0ZXh0OiAnRGVsZXRlXHUyMDI2JywgdmFyaWFudDogJ2RhbmdlcicsIG9uQ2xpY2s6ICgpID0+IHRoaXMuZGVsZXRlQWxsKCkgfSk7XG5cbiAgICBjb25zdCBzZXR1cCA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdTZXQgdXAgdGhlIGV4dGVuc2lvbicpO1xuICAgIGZvciAoY29uc3QgW2ksIHN0ZXBdIG9mIFsnSW5zdGFsbCB0aGUgSGVsZW5pdGUgdXNhZ2UgdHJhY2tlciBleHRlbnNpb24gaW4gQ2hyb21lIChsb2FkIGl0IHVucGFja2VkIGZyb20gYnJvd3Nlci1leHRlbnNpb25zL3VzYWdlLXRyYWNrZXIvZGlzdCkuJywgJ09wZW4gaXRzIG9wdGlvbnMgYW5kIHBpY2sgdGhpcyB2YXVsdFxcJ3MgXHUyMDFDV2Vic2l0ZSBVc2FnZVx1MjAxRCBmb2xkZXIgd2hlbiBDaHJvbWUgYXNrcy4nLCAnQnJvd3NlIGFzIHVzdWFsLiBUaGlzIHBhZ2UgYW5kIHRoZSBXZWJzaXRlIHVzYWdlIHZpZXcgZmlsbCBpbiBhcyBldmVudHMgYXJlIHdyaXR0ZW4uJ10uZW50cmllcygpKSB7XG4gICAgICBuZXcgdWkuc2V0dGluZ3Mucm93KHNldHVwKS5zZXROYW1lKGAke2kgKyAxfS4gJHtzdGVwfWApO1xuICAgIH1cbiAgICBlbC5zY3JvbGxUb3AgPSB0b3A7XG4gIH1cblxuICAvKiogQSByb3cgbGlzdGluZyBzaXRlcyBhcyByZW1vdmFibGUgY2hpcHMsIHdpdGggYSB0ZXh0IGJveCB0byBhZGQgb25lLiAqL1xuICBwcml2YXRlIHNpdGVMaXN0KHBhcmVudDogSFRNTEVsZW1lbnQsIG5hbWU6IHN0cmluZywgZGVzYzogc3RyaW5nLCBzaXRlczogc3RyaW5nW10sIHNhdmU6IChsaXN0OiBzdHJpbmdbXSkgPT4gUHJvbWlzZTx2b2lkPik6IHZvaWQge1xuICAgIGNvbnN0IHJvdyA9IG5ldyB1aS5zZXR0aW5ncy5yb3cocGFyZW50KS5zZXROYW1lKG5hbWUpLnNldERlc2MoZGVzYyk7XG4gICAgY29uc3QgY2hpcHMgPSByb3cuY29udHJvbEVsLmNyZWF0ZURpdih7IGNsczogJ3dlYnNpdGUtdXNhZ2UtZmlsdGVycycgfSk7XG4gICAgZm9yIChjb25zdCBzIG9mIHNpdGVzKSB1aS5jaGlwKGNoaXBzLCBzLCB7IG9uUmVtb3ZlOiAoKSA9PiB2b2lkIHNhdmUoc2l0ZXMuZmlsdGVyKCh4KSA9PiB4ICE9PSBzKSkgfSk7XG4gICAgcm93LmFkZFRleHQoKHQpID0+IHtcbiAgICAgIHQuc2V0UGxhY2Vob2xkZXIoJ2V4YW1wbGUuY29tJyk7XG4gICAgICB0LmlucHV0RWwuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlOiBLZXlib2FyZEV2ZW50KSA9PiB7XG4gICAgICAgIGlmIChlLmtleSAhPT0gJ0VudGVyJykgcmV0dXJuO1xuICAgICAgICBjb25zdCBkID0gbm9ybWFsaXplRG9tYWluKHQuZ2V0VmFsdWUoKSk7XG4gICAgICAgIGlmIChkICYmICFzaXRlcy5pbmNsdWRlcyhkKSkgdm9pZCBzYXZlKFsuLi5zaXRlcywgZF0pO1xuICAgICAgICBlbHNlIHVpLm5vdGljZSgnRW50ZXIgYSBzaXRlIHN1Y2ggYXMgZXhhbXBsZS5jb20uJywgeyBraW5kOiAnZXJyb3InIH0pO1xuICAgICAgfSk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGRlbGV0ZUFsbCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBvayA9IGF3YWl0IHVpLmNvbmZpcm0odGhpcy5hcHAsIHsgdGl0bGU6ICdEZWxldGUgYWxsIHVzYWdlIGRhdGEnLCBtZXNzYWdlOiAnRGVsZXRlIGV2ZXJ5IHJlY29yZGVkIGV2ZW50PyBUaGlzIGNhbm5vdCBiZSB1bmRvbmUuJywgYWN0aW9uOiAnRGVsZXRlJywgZGFuZ2VyOiB0cnVlIH0pO1xuICAgIGlmICghb2spIHJldHVybjtcbiAgICBjb25zdCBuID0gYXdhaXQgdGhpcy5wbHVnaW4uc3RvcmUoKS5kZWxldGVBbGwoKTtcbiAgICB1aS5ub3RpY2UoYERlbGV0ZWQgJHtufSBldmVudHMuYCk7XG4gIH1cbn1cbiIsICIvLyBSZWFkcyBhbmQgZGVsZXRlcyB0aGUgZXh0ZW5zaW9uJ3MgZmlsZXMgaW4gdGhlIHZhdWx0IGZvbGRlci4gVGhlIGZpbGVzIGFyZSB0aGUgc3RvcmU7IG5vdGhpbmcgaXMgY2FjaGVkIG9uIGRpc2suXG5pbXBvcnQgeyBDT05GSUdfRklMRSwgVVNBR0VfRk9MREVSLCBkYXlPZkZpbGUsIG1hdGNoZXNTaXRlLCBwYXJzZUNvbmZpZywgcGFyc2VFdmVudCwgcGFyc2VFdmVudHMsIHNlcmlhbGl6ZUNvbmZpZywgdHlwZSBVc2FnZUNvbmZpZywgdHlwZSBVc2FnZUV2ZW50IH0gZnJvbSAnQGhlbGVuaXRlL3VzYWdlLXNjaGVtYSc7XG5cbi8qKiBUaGUgcGFydCBvZiB0aGUgdmF1bHQgYWRhcHRlciB0aGlzIHN0b3JlIHVzZXMgKE9ic2lkaWFuJ3MgRGF0YUFkYXB0ZXIgaGFzIGFsbCBvZiBpdCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEZpbGVBZGFwdGVyIHtcbiAgZXhpc3RzKHBhdGg6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj47XG4gIGxpc3QocGF0aDogc3RyaW5nKTogUHJvbWlzZTx7IGZpbGVzOiBzdHJpbmdbXTsgZm9sZGVyczogc3RyaW5nW10gfT47XG4gIHJlYWQocGF0aDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+O1xuICB3cml0ZShwYXRoOiBzdHJpbmcsIGRhdGE6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIHJlbW92ZShwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBta2RpcihwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIExvYWRlZCB7XG4gIGV2ZW50czogVXNhZ2VFdmVudFtdO1xuICBjb25maWc6IFVzYWdlQ29uZmlnO1xuICAvKiogRmFsc2UgdW50aWwgdGhlIGV4dGVuc2lvbiBoYXMgd3JpdHRlbiBhIGZpcnN0IGZpbGUgaW50byB0aGUgZm9sZGVyLiAqL1xuICBoYXNEYXRhOiBib29sZWFuO1xufVxuXG5jb25zdCBiYXNlTmFtZSA9IChwOiBzdHJpbmcpID0+IHAuc2xpY2UocC5sYXN0SW5kZXhPZignLycpICsgMSk7XG5cbmV4cG9ydCBjbGFzcyBVc2FnZVN0b3JlIHtcbiAgY29uc3RydWN0b3IocHJpdmF0ZSBmczogRmlsZUFkYXB0ZXIsIHByaXZhdGUgZm9sZGVyID0gVVNBR0VfRk9MREVSKSB7fVxuXG4gIHByaXZhdGUgcGF0aChuYW1lOiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIHJldHVybiBgJHt0aGlzLmZvbGRlcn0vJHtuYW1lfWA7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGV2ZW50RmlsZXMoKTogUHJvbWlzZTxzdHJpbmdbXT4ge1xuICAgIGlmICghKGF3YWl0IHRoaXMuZnMuZXhpc3RzKHRoaXMuZm9sZGVyKSkpIHJldHVybiBbXTtcbiAgICByZXR1cm4gKGF3YWl0IHRoaXMuZnMubGlzdCh0aGlzLmZvbGRlcikpLmZpbGVzLmZpbHRlcigoZikgPT4gZGF5T2ZGaWxlKGJhc2VOYW1lKGYpKSkuc29ydCgpO1xuICB9XG5cbiAgYXN5bmMgbG9hZENvbmZpZygpOiBQcm9taXNlPFVzYWdlQ29uZmlnPiB7XG4gICAgY29uc3QgcCA9IHRoaXMucGF0aChDT05GSUdfRklMRSk7XG4gICAgcmV0dXJuIHBhcnNlQ29uZmlnKChhd2FpdCB0aGlzLmZzLmV4aXN0cyhwKSkgPyBhd2FpdCB0aGlzLmZzLnJlYWQocCkgOiBudWxsKTtcbiAgfVxuXG4gIC8qKiBXcml0ZXMgYF9jb25maWcuanNvbmAsIHdoaWNoIHRoZSBleHRlbnNpb24gcmUtcmVhZHMgb24gaXRzIG5leHQgZmx1c2guICovXG4gIGFzeW5jIHNhdmVDb25maWcoY29uZmlnOiBVc2FnZUNvbmZpZyk6IFByb21pc2U8VXNhZ2VDb25maWc+IHtcbiAgICBpZiAoIShhd2FpdCB0aGlzLmZzLmV4aXN0cyh0aGlzLmZvbGRlcikpKSBhd2FpdCB0aGlzLmZzLm1rZGlyKHRoaXMuZm9sZGVyKTtcbiAgICBjb25zdCBuZXh0ID0geyAuLi5jb25maWcsIHVwZGF0ZWQ6IERhdGUubm93KCkgfTtcbiAgICBhd2FpdCB0aGlzLmZzLndyaXRlKHRoaXMucGF0aChDT05GSUdfRklMRSksIHNlcmlhbGl6ZUNvbmZpZyhuZXh0KSk7XG4gICAgcmV0dXJuIG5leHQ7XG4gIH1cblxuICBhc3luYyBsb2FkKCk6IFByb21pc2U8TG9hZGVkPiB7XG4gICAgY29uc3QgZmlsZXMgPSBhd2FpdCB0aGlzLmV2ZW50RmlsZXMoKTtcbiAgICBjb25zdCBldmVudHM6IFVzYWdlRXZlbnRbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgZiBvZiBmaWxlcykgZXZlbnRzLnB1c2goLi4ucGFyc2VFdmVudHMoYXdhaXQgdGhpcy5mcy5yZWFkKGYpKSk7XG4gICAgcmV0dXJuIHsgZXZlbnRzLCBjb25maWc6IGF3YWl0IHRoaXMubG9hZENvbmZpZygpLCBoYXNEYXRhOiBmaWxlcy5sZW5ndGggPiAwIH07XG4gIH1cblxuICAvKiogRHJvcHMgZXZlcnkgbGluZSBgZHJvcGAgc2F5cyB5ZXMgdG8gZnJvbSBldmVyeSBmaWxlLCBhbmQgcmVtb3ZlcyBhIGZpbGUgbGVmdCBlbXB0eS4gUmV0dXJucyBob3cgbWFueSBsaW5lcyB3ZW50LiAqL1xuICBwcml2YXRlIGFzeW5jIHJlbW92ZVdoZXJlKGRyb3A6IChlOiBVc2FnZUV2ZW50KSA9PiBib29sZWFuKTogUHJvbWlzZTxudW1iZXI+IHtcbiAgICBsZXQgcmVtb3ZlZCA9IDA7XG4gICAgZm9yIChjb25zdCBmIG9mIGF3YWl0IHRoaXMuZXZlbnRGaWxlcygpKSB7XG4gICAgICBjb25zdCBsaW5lcyA9IChhd2FpdCB0aGlzLmZzLnJlYWQoZikpLnNwbGl0KCdcXG4nKS5maWx0ZXIoKGwpID0+IGwudHJpbSgpKTtcbiAgICAgIC8vIEEgbGluZSB0aGF0IGlzIG5vdCBhbiBldmVudCBpcyBqdW5rOyByZXdyaXRpbmcgdGhlIGZpbGUgZHJvcHMgaXQgdG9vLlxuICAgICAgY29uc3Qga2VlcCA9IGxpbmVzLmZpbHRlcigobCkgPT4ge1xuICAgICAgICBjb25zdCBlID0gcGFyc2VFdmVudChsKTtcbiAgICAgICAgcmV0dXJuIGUgJiYgIWRyb3AoZSk7XG4gICAgICB9KTtcbiAgICAgIGlmIChrZWVwLmxlbmd0aCA9PT0gbGluZXMubGVuZ3RoKSBjb250aW51ZTtcbiAgICAgIHJlbW92ZWQgKz0gbGluZXMuZmlsdGVyKChsKSA9PiBwYXJzZUV2ZW50KGwpKS5sZW5ndGggLSBrZWVwLmxlbmd0aDtcbiAgICAgIGlmIChrZWVwLmxlbmd0aCkgYXdhaXQgdGhpcy5mcy53cml0ZShmLCBrZWVwLmpvaW4oJ1xcbicpICsgJ1xcbicpO1xuICAgICAgZWxzZSBhd2FpdCB0aGlzLmZzLnJlbW92ZShmKTtcbiAgICB9XG4gICAgcmV0dXJuIHJlbW92ZWQ7XG4gIH1cblxuICBkZWxldGVTaXRlKGRvbWFpbjogc3RyaW5nKTogUHJvbWlzZTxudW1iZXI+IHtcbiAgICByZXR1cm4gdGhpcy5yZW1vdmVXaGVyZSgoZSkgPT4gbWF0Y2hlc1NpdGUoZS5kb21haW4sIGRvbWFpbikpO1xuICB9XG5cbiAgLyoqIEV2ZXJ5dGhpbmcgZnJvbSBhIGRheSBiZWZvcmUgYGN1dG9mZmAgKFlZWVktTU0tREQpLiAqL1xuICBkZWxldGVCZWZvcmUoY3V0b2ZmOiBzdHJpbmcpOiBQcm9taXNlPG51bWJlcj4ge1xuICAgIHJldHVybiB0aGlzLnJlbW92ZVdoZXJlKChlKSA9PiBlLmRheSA8IGN1dG9mZik7XG4gIH1cblxuICBkZWxldGVBbGwoKTogUHJvbWlzZTxudW1iZXI+IHtcbiAgICByZXR1cm4gdGhpcy5yZW1vdmVXaGVyZSgoKSA9PiB0cnVlKTtcbiAgfVxufVxuIiwgIi8vIFRoZSBcIldlYnNpdGUgdXNhZ2VcIiB2aWV3LiBXaGljaCBwYWdlIHNob3dzIGlzIHZpZXcgc3RhdGUsIHNvIEJhY2sgYW5kIEZvcndhcmQgd2FsayBvdmVydmlldywgc2l0ZSBhbmQgaW5zaWdodHMuXG5pbXBvcnQgeyBJdGVtVmlldywgdHlwZSBWaWV3U3RhdGVSZXN1bHQsIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgREVGQVVMVF9DT05GSUcsIHR5cGUgVXNhZ2VDb25maWcsIHR5cGUgVXNhZ2VFdmVudCB9IGZyb20gJ0BoZWxlbml0ZS91c2FnZS1zY2hlbWEnO1xuaW1wb3J0IHsgREVGQVVMVF9GSUxURVJTLCBkYXlTdHJpbmcsIHR5cGUgRmlsdGVycyB9IGZyb20gJy4vYWdncmVnYXRlJztcbmltcG9ydCB7IGRyYXdJbnNpZ2h0cywgZHJhd092ZXJ2aWV3LCBkcmF3U2l0ZSwgdHlwZSBQYWdlSG9zdCB9IGZyb20gJy4vcGFnZXMnO1xuaW1wb3J0IHR5cGUgeyBVc2FnZVN0b3JlIH0gZnJvbSAnLi9zdG9yZSc7XG5cbmV4cG9ydCBjb25zdCBWSUVXX1RZUEUgPSAnd2Vic2l0ZS11c2FnZSc7XG50eXBlIFBhZ2UgPSAnb3ZlcnZpZXcnIHwgJ3NpdGUnIHwgJ2luc2lnaHRzJztcblxuZXhwb3J0IGludGVyZmFjZSBVc2FnZUhvc3Qge1xuICBzdG9yZSgpOiBVc2FnZVN0b3JlO1xuICBvcGVuU2V0dGluZ3MoKTogdm9pZDtcbiAgZXhwb3J0UmV2aWV3KGV2ZW50czogVXNhZ2VFdmVudFtdLCBkb21haW46IHN0cmluZyB8IG51bGwsIGZpbHRlcnM6IEZpbHRlcnMpOiBQcm9taXNlPHZvaWQ+O1xufVxuXG5leHBvcnQgY2xhc3MgVXNhZ2VWaWV3IGV4dGVuZHMgSXRlbVZpZXcgaW1wbGVtZW50cyBQYWdlSG9zdCB7XG4gIHByaXZhdGUgcGFnZTogUGFnZSA9ICdvdmVydmlldyc7XG4gIHByaXZhdGUgZG9tYWluID0gJyc7XG4gIGV2ZW50czogVXNhZ2VFdmVudFtdID0gW107XG4gIGNvbmZpZzogVXNhZ2VDb25maWcgPSB7IC4uLkRFRkFVTFRfQ09ORklHIH07XG4gIGZpbHRlcnM6IEZpbHRlcnMgPSB7IC4uLkRFRkFVTFRfRklMVEVSUyB9O1xuICBwcml2YXRlIGhhc0RhdGEgPSBmYWxzZTtcbiAgcHJpdmF0ZSBsb2FkZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSB0aW1lciA9IDA7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBob3N0OiBVc2FnZUhvc3QpIHtcbiAgICBzdXBlcihsZWFmKTtcbiAgfVxuXG4gIGdldCB0b2RheSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBkYXlTdHJpbmcobmV3IERhdGUoKSk7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBWSUVXX1RZUEU7XG4gIH1cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ1dlYnNpdGUgdXNhZ2UnO1xuICB9XG4gIGdldEljb24oKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ2Jhci1jaGFydC0zJztcbiAgfVxuXG4gIGdldFN0YXRlKCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgICByZXR1cm4geyBwYWdlOiB0aGlzLnBhZ2UsIGRvbWFpbjogdGhpcy5kb21haW4gfTtcbiAgfVxuXG4gIGFzeW5jIHNldFN0YXRlKHN0YXRlOiBhbnksIHJlc3VsdDogVmlld1N0YXRlUmVzdWx0KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5wYWdlID0gc3RhdGU/LnBhZ2UgPT09ICdzaXRlJyB8fCBzdGF0ZT8ucGFnZSA9PT0gJ2luc2lnaHRzJyA/IHN0YXRlLnBhZ2UgOiAnb3ZlcnZpZXcnO1xuICAgIHRoaXMuZG9tYWluID0gdGhpcy5wYWdlID09PSAnc2l0ZScgJiYgdHlwZW9mIHN0YXRlPy5kb21haW4gPT09ICdzdHJpbmcnID8gc3RhdGUuZG9tYWluIDogJyc7XG4gICAgdGhpcy5kcmF3KCk7XG4gICAgcmVzdWx0Lmhpc3RvcnkgPSB0cnVlO1xuICAgIGF3YWl0IHN1cGVyLnNldFN0YXRlKHN0YXRlLCByZXN1bHQpO1xuICB9XG5cbiAgYXN5bmMgb25PcGVuKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuY29udGVudEVsLmFkZENsYXNzKCd3ZWJzaXRlLXVzYWdlLXZpZXcnLCAnaGVsLXBhZ2UnKTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgICBhd2FpdCB0aGlzLnJlbG9hZCgpO1xuICAgIC8vIFRoZSBleHRlbnNpb24gd3JpdGVzIGZpbGVzIGZyb20gb3V0c2lkZSBIZWxlbml0ZSwgc28gbG9vayBhZ2FpbiBub3cgYW5kIHRoZW4gYW5kIHdoZW4gdGhlIHRhYiBpcyBzaG93bi5cbiAgICB0aGlzLnJlZ2lzdGVySW50ZXJ2YWwoKHRoaXMudGltZXIgPSB3aW5kb3cuc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCB0aGlzLnJlbG9hZCgpLCAzMF8wMDApKSk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLndvcmtzcGFjZS5vbignYWN0aXZlLWxlYWYtY2hhbmdlJywgKGwpID0+IGwgPT09IHRoaXMubGVhZiAmJiB2b2lkIHRoaXMucmVsb2FkKCkpKTtcbiAgfVxuXG4gIG9uUmVzaXplKCk6IHZvaWQge1xuICAgIC8vIFBhcnRzIGxheSB0aGVtc2VsdmVzIG91dCBmcm9tIHRoZSB2aWV3J3Mgd2lkdGg7IG5vdGhpbmcgdG8gcmVkcmF3LlxuICB9XG5cbiAgYXN5bmMgcmVsb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCByID0gYXdhaXQgdGhpcy5ob3N0LnN0b3JlKCkubG9hZCgpO1xuICAgICAgY29uc3Qgc2FtZSA9IHRoaXMubG9hZGVkICYmIHIuZXZlbnRzLmxlbmd0aCA9PT0gdGhpcy5ldmVudHMubGVuZ3RoICYmIHIuY29uZmlnLnVwZGF0ZWQgPT09IHRoaXMuY29uZmlnLnVwZGF0ZWQgJiYgci5jb25maWcucGF1c2VkID09PSB0aGlzLmNvbmZpZy5wYXVzZWQ7XG4gICAgICB0aGlzLmV2ZW50cyA9IHIuZXZlbnRzO1xuICAgICAgdGhpcy5jb25maWcgPSByLmNvbmZpZztcbiAgICAgIHRoaXMuaGFzRGF0YSA9IHIuaGFzRGF0YTtcbiAgICAgIHRoaXMubG9hZGVkID0gdHJ1ZTtcbiAgICAgIGlmICghc2FtZSkgdGhpcy5kcmF3KCk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgdWkubm90aWNlKGBDb3VsZCBub3QgcmVhZCBXZWJzaXRlIFVzYWdlOiAke2UgaW5zdGFuY2VvZiBFcnJvciA/IGUubWVzc2FnZSA6IFN0cmluZyhlKX1gLCB7IGtpbmQ6ICdlcnJvcicgfSk7XG4gICAgfVxuICB9XG5cbiAgZ28oc3RhdGU6IHsgcGFnZTogUGFnZTsgZG9tYWluPzogc3RyaW5nIH0pOiB2b2lkIHtcbiAgICB2b2lkIHRoaXMubGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1RZUEUsIHN0YXRlIH0pO1xuICB9XG5cbiAgc2V0RmlsdGVycyhuZXh0OiBQYXJ0aWFsPEZpbHRlcnM+KTogdm9pZCB7XG4gICAgdGhpcy5maWx0ZXJzID0geyAuLi50aGlzLmZpbHRlcnMsIC4uLm5leHQgfTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgfVxuXG4gIGFzeW5jIHRvZ2dsZVBhdXNlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuY29uZmlnID0gYXdhaXQgdGhpcy5ob3N0LnN0b3JlKCkuc2F2ZUNvbmZpZyh7IC4uLnRoaXMuY29uZmlnLCBwYXVzZWQ6ICF0aGlzLmNvbmZpZy5wYXVzZWQgfSk7XG4gICAgdGhpcy5kcmF3KCk7XG4gIH1cblxuICBvcGVuU2V0dGluZ3MoKTogdm9pZCB7XG4gICAgdGhpcy5ob3N0Lm9wZW5TZXR0aW5ncygpO1xuICB9XG5cbiAgYXN5bmMgZGVsZXRlU2l0ZShkb21haW46IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IG9rID0gYXdhaXQgdWkuY29uZmlybSh0aGlzLmFwcCwgeyB0aXRsZTogYERlbGV0ZSAke2RvbWFpbn0gZGF0YWAsIG1lc3NhZ2U6IGBEZWxldGUgZXZlcnl0aGluZyByZWNvcmRlZCBmb3IgJHtkb21haW59PyBUaGlzIHJlbW92ZXMgaXQgZnJvbSB0aGUgZmlsZXMgaW4gdGhlIFdlYnNpdGUgVXNhZ2UgZm9sZGVyIGFuZCBjYW5ub3QgYmUgdW5kb25lLmAsIGFjdGlvbjogJ0RlbGV0ZScsIGRhbmdlcjogdHJ1ZSB9KTtcbiAgICBpZiAoIW9rKSByZXR1cm47XG4gICAgYXdhaXQgdGhpcy5ob3N0LnN0b3JlKCkuZGVsZXRlU2l0ZShkb21haW4pO1xuICAgIGF3YWl0IHRoaXMucmVsb2FkKCk7XG4gICAgdGhpcy5nbyh7IHBhZ2U6ICdvdmVydmlldycgfSk7XG4gIH1cblxuICBleHBvcnRSZXZpZXcoZG9tYWluOiBzdHJpbmcgfCBudWxsKTogdm9pZCB7XG4gICAgdm9pZCB0aGlzLmhvc3QuZXhwb3J0UmV2aWV3KHRoaXMuZXZlbnRzLCBkb21haW4sIHRoaXMuZmlsdGVycyk7XG4gIH1cblxuICAvKiogRHJhd3MgdGhlIGN1cnJlbnQgcGFnZSwga2VlcGluZyB0aGUgc2Nyb2xsIHBvc2l0aW9uLiAqL1xuICBwcml2YXRlIGRyYXcoKTogdm9pZCB7XG4gICAgY29uc3Qgc2Nyb2xsZXIgPSB0aGlzLmNvbnRlbnRFbDtcbiAgICBjb25zdCB0b3AgPSBzY3JvbGxlci5zY3JvbGxUb3A7XG4gICAgc2Nyb2xsZXIuZW1wdHkoKTtcbiAgICBpZiAoIXRoaXMubG9hZGVkKSB1aS5sb2FkaW5nU3RhdGUoc2Nyb2xsZXIpO1xuICAgIGVsc2UgaWYgKHRoaXMucGFnZSA9PT0gJ3NpdGUnICYmIHRoaXMuZG9tYWluKSBkcmF3U2l0ZShzY3JvbGxlciwgdGhpcywgdGhpcy5kb21haW4pO1xuICAgIGVsc2UgaWYgKHRoaXMucGFnZSA9PT0gJ2luc2lnaHRzJykgZHJhd0luc2lnaHRzKHNjcm9sbGVyLCB0aGlzKTtcbiAgICBlbHNlIGRyYXdPdmVydmlldyhzY3JvbGxlciwgdGhpcywgdGhpcy5oYXNEYXRhKTtcbiAgICBzY3JvbGxlci5zY3JvbGxUb3AgPSB0b3A7XG4gIH1cbn1cbiIsICIvLyBEcmF3cyB0aGUgdGhyZWUgcGFnZXMgb2YgdGhlIHZpZXc6IG92ZXJ2aWV3LCBvbmUgc2l0ZSwgYW5kIGluc2lnaHRzLiBFYWNoIHRha2VzIHBsYWluIGRhdGEgYW5kIGEgc21hbGwgaG9zdC5cbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgbWF0Y2hlc1NpdGUsIHR5cGUgUG9zdEFjdGlvbiwgdHlwZSBQb3N0RXZlbnQsIHR5cGUgVXNhZ2VDb25maWcsIHR5cGUgVXNhZ2VFdmVudCB9IGZyb20gJ0BoZWxlbml0ZS91c2FnZS1zY2hlbWEnO1xuaW1wb3J0IHsgZmlsdGVyUG9zdHMsIGZvcm1hdER1cmF0aW9uLCBpbnNpZ2h0cywgcmFuZ2VTdGFydCwgc3Vic09mLCBzdW1tYXJpemVTaXRlcywgdHlwZSBBY3Rpb25GaWx0ZXIsIHR5cGUgRmlsdGVycywgdHlwZSBSYW5nZUtleSB9IGZyb20gJy4vYWdncmVnYXRlJztcblxuZXhwb3J0IGludGVyZmFjZSBQYWdlSG9zdCB7XG4gIHRvZGF5OiBzdHJpbmc7XG4gIGV2ZW50czogVXNhZ2VFdmVudFtdO1xuICBjb25maWc6IFVzYWdlQ29uZmlnO1xuICBmaWx0ZXJzOiBGaWx0ZXJzO1xuICBzZXRGaWx0ZXJzKG5leHQ6IFBhcnRpYWw8RmlsdGVycz4pOiB2b2lkO1xuICBnbyhzdGF0ZTogeyBwYWdlOiAnb3ZlcnZpZXcnIHwgJ3NpdGUnIHwgJ2luc2lnaHRzJzsgZG9tYWluPzogc3RyaW5nIH0pOiB2b2lkO1xuICB0b2dnbGVQYXVzZSgpOiB2b2lkO1xuICBvcGVuU2V0dGluZ3MoKTogdm9pZDtcbiAgZGVsZXRlU2l0ZShkb21haW46IHN0cmluZyk6IHZvaWQ7XG4gIGV4cG9ydFJldmlldyhkb21haW46IHN0cmluZyB8IG51bGwpOiB2b2lkO1xufVxuXG5jb25zdCBSQU5HRVM6IHsgdmFsdWU6IFJhbmdlS2V5OyB0ZXh0OiBzdHJpbmcgfVtdID0gW1xuICB7IHZhbHVlOiAndG9kYXknLCB0ZXh0OiAnVG9kYXknIH0sXG4gIHsgdmFsdWU6ICc3ZCcsIHRleHQ6ICc3IGRheXMnIH0sXG4gIHsgdmFsdWU6ICczMGQnLCB0ZXh0OiAnMzAgZGF5cycgfSxcbl07XG5jb25zdCBJTlNJR0hUX1JBTkdFUzogeyB2YWx1ZTogUmFuZ2VLZXk7IHRleHQ6IHN0cmluZyB9W10gPSBbLi4uUkFOR0VTLnNsaWNlKDEpLCB7IHZhbHVlOiAncXVhcnRlcicsIHRleHQ6ICdRdWFydGVyJyB9LCB7IHZhbHVlOiAneWVhcicsIHRleHQ6ICdZZWFyJyB9LCB7IHZhbHVlOiAnYWxsJywgdGV4dDogJ0FsbCcgfV07XG5cbmNvbnN0IEFDVElPTl9JQ09OOiBSZWNvcmQ8UG9zdEFjdGlvbiwgeyBpY29uOiBzdHJpbmc7IGxhYmVsOiBzdHJpbmcgfT4gPSB7XG4gIG9wZW46IHsgaWNvbjogJ2Fycm93LXVwLXJpZ2h0JywgbGFiZWw6ICdPcGVuZWQnIH0sXG4gIHVwdm90ZTogeyBpY29uOiAnYXJyb3ctYmlnLXVwJywgbGFiZWw6ICdVcHZvdGVkJyB9LFxuICBkb3dudm90ZTogeyBpY29uOiAnYXJyb3ctYmlnLWRvd24nLCBsYWJlbDogJ0Rvd252b3RlZCcgfSxcbiAgdW52b3RlOiB7IGljb246ICd1bmRvLTInLCBsYWJlbDogJ1JlbW92ZWQgdGhlaXIgdm90ZScgfSxcbiAgc2F2ZTogeyBpY29uOiAnYm9va21hcmsnLCBsYWJlbDogJ1NhdmVkJyB9LFxuICB1bnNhdmU6IHsgaWNvbjogJ2Jvb2ttYXJrLXgnLCBsYWJlbDogJ1JlbW92ZWQgZnJvbSBzYXZlZCcgfSxcbiAgY29tbWVudDogeyBpY29uOiAnbWVzc2FnZS1zcXVhcmUnLCBsYWJlbDogJ0NvbW1lbnRlZCcgfSxcbiAgc2hhcmU6IHsgaWNvbjogJ3NoYXJlLTInLCBsYWJlbDogJ1NoYXJlZCcgfSxcbiAgaGlkZTogeyBpY29uOiAnZXllLW9mZicsIGxhYmVsOiAnSGlkJyB9LFxufTtcblxuY29uc3QgQUNUSU9OX0ZJTFRFUlM6IHsgdmFsdWU6IEFjdGlvbkZpbHRlcjsgdGV4dDogc3RyaW5nIH1bXSA9IFtcbiAgeyB2YWx1ZTogJ2FsbCcsIHRleHQ6ICdBbGwgYWN0aW9ucycgfSxcbiAgeyB2YWx1ZTogJ29wZW4nLCB0ZXh0OiAnT3BlbmVkJyB9LFxuICB7IHZhbHVlOiAnbGlrZWQnLCB0ZXh0OiAnTGlrZWQnIH0sXG4gIHsgdmFsdWU6ICdkaXNsaWtlZCcsIHRleHQ6ICdEaXNsaWtlZCcgfSxcbiAgeyB2YWx1ZTogJ3NhdmVkJywgdGV4dDogJ1NhdmVkJyB9LFxuXTtcblxuY29uc3QgY2xvY2sgPSAodHM6IG51bWJlcikgPT4gbmV3IERhdGUodHMpLnRvTG9jYWxlVGltZVN0cmluZyhbXSwgeyBob3VyOiAnMi1kaWdpdCcsIG1pbnV0ZTogJzItZGlnaXQnIH0pO1xuY29uc3QgZGF5TGFiZWwgPSAoZGF5OiBzdHJpbmcsIHRvZGF5OiBzdHJpbmcpID0+IChkYXkgPT09IHRvZGF5ID8gJ1RvZGF5JyA6IGRheSk7XG5cbi8qKiBBIHRpdGxlIHJvdzogdGhlIG5hbWUgb24gdGhlIGxlZnQsIGljb24gYnV0dG9ucyBvbiB0aGUgcmlnaHQuICovXG5mdW5jdGlvbiBoZWFkZXIoZWw6IEhUTUxFbGVtZW50LCB0aXRsZTogc3RyaW5nLCBidXR0b25zOiB7IGljb246IHN0cmluZzsgbGFiZWw6IHN0cmluZzsgb25DbGljazogKCkgPT4gdm9pZCB9W10sIGJhZGdlPzogc3RyaW5nKTogdm9pZCB7XG4gIGNvbnN0IHJvdyA9IGVsLmNyZWF0ZURpdih7IGNsczogJ3dlYnNpdGUtdXNhZ2UtaGVhZGVyJyB9KTtcbiAgY29uc3QgbmFtZSA9IHJvdy5jcmVhdGVEaXYoeyBjbHM6ICd3ZWJzaXRlLXVzYWdlLXRpdGxlJyB9KTtcbiAgbmFtZS5jcmVhdGVTcGFuKHsgdGV4dDogdGl0bGUgfSk7XG4gIGlmIChiYWRnZSkgdWkuYmFkZ2UobmFtZSwgYmFkZ2UsICdhY2NlbnQnKTtcbiAgY29uc3QgYWN0aW9ucyA9IHJvdy5jcmVhdGVEaXYoeyBjbHM6ICd3ZWJzaXRlLXVzYWdlLWFjdGlvbnMnIH0pO1xuICBmb3IgKGNvbnN0IGIgb2YgYnV0dG9ucykgdWkuYnV0dG9uKGFjdGlvbnMsIHsgaWNvbjogYi5pY29uLCBsYWJlbDogYi5sYWJlbCwgdmFyaWFudDogJ2ljb24nLCBvbkNsaWNrOiBiLm9uQ2xpY2sgfSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBkcmF3T3ZlcnZpZXcoZWw6IEhUTUxFbGVtZW50LCBoOiBQYWdlSG9zdCwgaGFzRGF0YTogYm9vbGVhbik6IHZvaWQge1xuICBoZWFkZXIoZWwsICdXZWJzaXRlIHVzYWdlJywgW1xuICAgIHsgaWNvbjogJ2Jhci1jaGFydC0zJywgbGFiZWw6ICdJbnNpZ2h0cycsIG9uQ2xpY2s6ICgpID0+IGguZ28oeyBwYWdlOiAnaW5zaWdodHMnIH0pIH0sXG4gICAgeyBpY29uOiBoLmNvbmZpZy5wYXVzZWQgPyAncGxheScgOiAncGF1c2UnLCBsYWJlbDogaC5jb25maWcucGF1c2VkID8gJ1Jlc3VtZSByZWNvcmRpbmcnIDogJ1BhdXNlIHJlY29yZGluZycsIG9uQ2xpY2s6IGgudG9nZ2xlUGF1c2UgfSxcbiAgICB7IGljb246ICdzZXR0aW5ncycsIGxhYmVsOiAnU2V0dGluZ3MnLCBvbkNsaWNrOiBoLm9wZW5TZXR0aW5ncyB9LFxuICBdKTtcbiAgaWYgKCFoYXNEYXRhKSB7XG4gICAgY29uc3QgZW1wdHkgPSBlbC5jcmVhdGVEaXYoeyBjbHM6ICd3ZWJzaXRlLXVzYWdlLWVtcHR5JyB9KTtcbiAgICB1aS5lbXB0eVN0YXRlKGVtcHR5LCAnTm8gdXNhZ2UgcmVjb3JkZWQgeWV0LicpO1xuICAgIGVtcHR5LmNyZWF0ZURpdih7IGNsczogJ3dlYnNpdGUtdXNhZ2Utc3RlcHMnLCB0ZXh0OiAnMS4gSW5zdGFsbCB0aGUgSGVsZW5pdGUgdXNhZ2UgZXh0ZW5zaW9uLiAyLiBJbiBpdHMgb3B0aW9ucywgcGljayB0aGlzIHZhdWx0XFwncyBcdTIwMUNXZWJzaXRlIFVzYWdlXHUyMDFEIGZvbGRlci4nIH0pO1xuICAgIHVpLmJ1dHRvbihlbXB0eSwgeyB0ZXh0OiAnT3BlbiB0aGUgZXh0ZW5zaW9uIHN0ZXBzJywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiBoLm9wZW5TZXR0aW5ncyB9KTtcbiAgICByZXR1cm47XG4gIH1cbiAgaWYgKGguY29uZmlnLnBhdXNlZCkgdWkuY2FsbG91dChlbCwgeyB0b25lOiAnd2FybmluZycsIHRleHQ6ICdSZWNvcmRpbmcgaXMgcGF1c2VkLiBOb3RoaW5nIG5ldyBpcyBzYXZlZCB1bnRpbCB5b3UgcmVzdW1lLicgfSk7XG4gIHVpLnNlZ21lbnRlZDxSYW5nZUtleT4oZWwsIHsgYXJpYUxhYmVsOiAnUmFuZ2UnLCB2YWx1ZTogaC5maWx0ZXJzLnJhbmdlLCBvcHRpb25zOiBSQU5HRVMsIG9uQ2hhbmdlOiAocmFuZ2UpID0+IGguc2V0RmlsdGVycyh7IHJhbmdlIH0pIH0pO1xuICBjb25zdCBzaXRlcyA9IHN1bW1hcml6ZVNpdGVzKGguZXZlbnRzLCBoLmZpbHRlcnMucmFuZ2UsIGgudG9kYXkpO1xuICBjb25zdCBzZWNzID0gc2l0ZXMucmVkdWNlKChuLCBzKSA9PiBuICsgcy5hY3RpdmVTZWNzLCAwKTtcbiAgY29uc3QgcG9zdHMgPSBuZXcgU2V0KGZpbHRlclBvc3RzKGguZXZlbnRzLCBudWxsLCB7IC4uLmguZmlsdGVycywgc3ViOiAnJywgYWN0aW9uOiAnYWxsJyB9LCBoLnRvZGF5KS5tYXAoKGUpID0+IGUuaWQpKS5zaXplO1xuICB1aS5zdGF0VGlsZXMoZWwsIFtcbiAgICB7IHZhbHVlOiBmb3JtYXREdXJhdGlvbihzZWNzKSwgbGFiZWw6ICdBY3RpdmUnIH0sXG4gICAgeyB2YWx1ZTogU3RyaW5nKHNpdGVzLmxlbmd0aCksIGxhYmVsOiAnU2l0ZXMnIH0sXG4gICAgeyB2YWx1ZTogU3RyaW5nKHBvc3RzKSwgbGFiZWw6ICdSZWRkaXQgcG9zdHMnIH0sXG4gIF0pO1xuICBjb25zdCBncm91cCA9IHVpLmxpc3RHcm91cChlbCwgeyB0aXRsZTogJ1NpdGVzJywgY291bnQ6IHNpdGVzLmxlbmd0aCB9KTtcbiAgaWYgKCFzaXRlcy5sZW5ndGgpIHVpLmVtcHR5U3RhdGUoZ3JvdXAuYm9keSwgJ05vIHNpdGVzIGluIHRoaXMgcmFuZ2UuJywgeyB2YXJpYW50OiAnaW5saW5lJyB9KTtcbiAgZm9yIChjb25zdCBzIG9mIHNpdGVzKSB7XG4gICAgdWkubGlzdFJvdyhncm91cC5ib2R5LCB7XG4gICAgICB0aXRsZTogcy5kb21haW4sXG4gICAgICBzdWI6IGAke3MuZGF5c1VzZWR9ICR7cy5kYXlzVXNlZCA9PT0gMSA/ICdkYXknIDogJ2RheXMnfSR7cy5wb3N0cyA/IGAgXHUwMEI3ICR7cy5wb3N0c30gcG9zdHNgIDogJyd9YCxcbiAgICAgIHRhZzogcy5kYWlseSA/ICdEYWlseScgOiB1bmRlZmluZWQsXG4gICAgICBtZXRhOiBmb3JtYXREdXJhdGlvbihzLmFjdGl2ZVNlY3MpLFxuICAgICAgb25DbGljazogKCkgPT4gaC5nbyh7IHBhZ2U6ICdzaXRlJywgZG9tYWluOiBzLmRvbWFpbiB9KSxcbiAgICB9KTtcbiAgfVxufVxuXG5mdW5jdGlvbiBmaWx0ZXJDaGlwcyhlbDogSFRNTEVsZW1lbnQsIGg6IFBhZ2VIb3N0LCBkb21haW46IHN0cmluZyB8IG51bGwpOiB2b2lkIHtcbiAgY29uc3Qgcm93ID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAnd2Vic2l0ZS11c2FnZS1maWx0ZXJzJyB9KTtcbiAgdWkuZHJvcGRvd24ocm93LCB7XG4gICAgdmFsdWU6IGguZmlsdGVycy5hY3Rpb24sXG4gICAgb3B0aW9uczogQUNUSU9OX0ZJTFRFUlMsXG4gICAgb25DaGFuZ2U6ICh2OiBzdHJpbmcpID0+IGguc2V0RmlsdGVycyh7IGFjdGlvbjogdiBhcyBBY3Rpb25GaWx0ZXIgfSksXG4gIH0pO1xuICBjb25zdCBzdWJzID0gc3Vic09mKGguZXZlbnRzLCBkb21haW4pLnNsaWNlKDAsIDQwKTtcbiAgaWYgKHN1YnMubGVuZ3RoKSB7XG4gICAgdWkuZHJvcGRvd24ocm93LCB7XG4gICAgICB2YWx1ZTogaC5maWx0ZXJzLnN1YixcbiAgICAgIG9wdGlvbnM6IFt7IHZhbHVlOiAnJywgdGV4dDogJ0FsbCBzdWJyZWRkaXRzJyB9LCAuLi5zdWJzLm1hcCgocykgPT4gKHsgdmFsdWU6IHMsIHRleHQ6IGByLyR7c31gIH0pKV0sXG4gICAgICBvbkNoYW5nZTogKHY6IHN0cmluZykgPT4gaC5zZXRGaWx0ZXJzKHsgc3ViOiB2IH0pLFxuICAgIH0pO1xuICB9XG59XG5cbmZ1bmN0aW9uIHBvc3RSb3coZ3JvdXA6IEhUTUxFbGVtZW50LCBlOiBQb3N0RXZlbnQpOiB2b2lkIHtcbiAgY29uc3QgYSA9IEFDVElPTl9JQ09OW2UuYWN0aW9uXTtcbiAgY29uc3QgYml0cyA9IFtlLnN1YiAmJiBgci8ke2Uuc3VifWAsIGUuYXV0aG9yICYmIGB1LyR7ZS5hdXRob3J9YCwgZS5wdHlwZSAmJiBlLnB0eXBlICE9PSAnb3RoZXInICYmIGUucHR5cGUsIGUubGlua0RvbWFpbiAmJiBgbGluayAke2UubGlua0RvbWFpbn1gLCBlLnNjb3JlICE9PSB1bmRlZmluZWQgJiYgYCR7ZS5zY29yZX0gcHRzYCwgY2xvY2soZS50cyldLmZpbHRlcihCb29sZWFuKTtcbiAgdWkubGlzdFJvdyhncm91cCwgeyB0aXRsZTogZS50aXRsZSwgc3ViOiBiaXRzLmpvaW4oJyBcdTAwQjcgJyksIGljb246IGEuaWNvbiwgaWNvbkxhYmVsOiBhLmxhYmVsIH0pO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZHJhd1NpdGUoZWw6IEhUTUxFbGVtZW50LCBoOiBQYWdlSG9zdCwgZG9tYWluOiBzdHJpbmcpOiB2b2lkIHtcbiAgY29uc3QgZGF5cyA9IG5ldyBTZXQoaC5ldmVudHMuZmlsdGVyKChlKSA9PiBtYXRjaGVzU2l0ZShlLmRvbWFpbiwgZG9tYWluKSkubWFwKChlKSA9PiBlLmRheSkpO1xuICBjb25zdCBkYWlseSA9IHN1bW1hcml6ZVNpdGVzKGguZXZlbnRzLCBoLmZpbHRlcnMucmFuZ2UsIGgudG9kYXkpLmZpbmQoKHMpID0+IHMuZG9tYWluID09PSBkb21haW4pPy5kYWlseTtcbiAgaGVhZGVyKGVsLCBkb21haW4sIFt7IGljb246ICd0cmFzaC0yJywgbGFiZWw6IGBEZWxldGUgJHtkb21haW59IGRhdGFgLCBvbkNsaWNrOiAoKSA9PiBoLmRlbGV0ZVNpdGUoZG9tYWluKSB9XSwgZGFpbHkgPyAnRGFpbHknIDogdW5kZWZpbmVkKTtcbiAgdWkuc2VnbWVudGVkPFJhbmdlS2V5PihlbCwgeyBhcmlhTGFiZWw6ICdSYW5nZScsIHZhbHVlOiBoLmZpbHRlcnMucmFuZ2UsIG9wdGlvbnM6IFJBTkdFUywgb25DaGFuZ2U6IChyYW5nZSkgPT4gaC5zZXRGaWx0ZXJzKHsgcmFuZ2UgfSkgfSk7XG4gIGNvbnN0IGZyb20gPSByYW5nZVN0YXJ0KGguZmlsdGVycy5yYW5nZSwgaC50b2RheSk7XG4gIGNvbnN0IG1pbmUgPSBoLmV2ZW50cy5maWx0ZXIoKGUpID0+IG1hdGNoZXNTaXRlKGUuZG9tYWluLCBkb21haW4pICYmIGUuZGF5ID49IGZyb20gJiYgZS5kYXkgPD0gaC50b2RheSk7XG4gIGNvbnN0IHNlY3MgPSBtaW5lLnJlZHVjZSgobiwgZSkgPT4gbiArIChlLnQgPT09ICd0aW1lJyA/IGUuc2VjcyA6IDApLCAwKTtcbiAgY29uc3QgcG9zdHMgPSBmaWx0ZXJQb3N0cyhoLmV2ZW50cywgZG9tYWluLCB7IC4uLmguZmlsdGVycywgc3ViOiAnJywgYWN0aW9uOiAnYWxsJyB9LCBoLnRvZGF5KTtcbiAgaWYgKCFwb3N0cy5sZW5ndGgpIHtcbiAgICB1aS5zdGF0VGlsZXMoZWwsIFt7IHZhbHVlOiBmb3JtYXREdXJhdGlvbihzZWNzKSwgbGFiZWw6ICdBY3RpdmUnIH0sIHsgdmFsdWU6IFN0cmluZyhuZXcgU2V0KG1pbmUubWFwKChlKSA9PiBlLmRheSkpLnNpemUpLCBsYWJlbDogJ0RheXMnIH1dKTtcbiAgICBjb25zdCBncm91cCA9IHVpLmxpc3RHcm91cChlbCwgeyB0aXRsZTogJ0RheXMnLCBjb3VudDogbmV3IFNldChtaW5lLm1hcCgoZSkgPT4gZS5kYXkpKS5zaXplIH0pO1xuICAgIGNvbnN0IHBlckRheSA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG4gICAgZm9yIChjb25zdCBlIG9mIG1pbmUpIGlmIChlLnQgPT09ICd0aW1lJykgcGVyRGF5LnNldChlLmRheSwgKHBlckRheS5nZXQoZS5kYXkpID8/IDApICsgZS5zZWNzKTtcbiAgICBpZiAoIXBlckRheS5zaXplKSB1aS5lbXB0eVN0YXRlKGdyb3VwLmJvZHksIGRheXMuc2l6ZSA/ICdOb3RoaW5nIGluIHRoaXMgcmFuZ2UuJyA6ICdObyB0aW1lIHJlY29yZGVkLicsIHsgdmFyaWFudDogJ2lubGluZScgfSk7XG4gICAgZm9yIChjb25zdCBbZGF5LCBzXSBvZiBbLi4ucGVyRGF5LmVudHJpZXMoKV0uc29ydCgoYSwgYikgPT4gYlswXS5sb2NhbGVDb21wYXJlKGFbMF0pKSkgdWkubGlzdFJvdyhncm91cC5ib2R5LCB7IHRpdGxlOiBkYXlMYWJlbChkYXksIGgudG9kYXkpLCBtZXRhOiBmb3JtYXREdXJhdGlvbihzKSB9KTtcbiAgICByZXR1cm47XG4gIH1cbiAgZmlsdGVyQ2hpcHMoZWwsIGgsIGRvbWFpbik7XG4gIGNvbnN0IGkgPSBpbnNpZ2h0cyhoLmV2ZW50cywgZG9tYWluLCB7IC4uLmguZmlsdGVycywgc3ViOiAnJywgYWN0aW9uOiAnYWxsJyB9LCBoLnRvZGF5KTtcbiAgdWkuc3RhdFRpbGVzKGVsLCBbXG4gICAgeyB2YWx1ZTogU3RyaW5nKGkub3BlbmVkKSwgbGFiZWw6ICdPcGVuZWQnIH0sXG4gICAgeyB2YWx1ZTogU3RyaW5nKGkubGlrZWQgKyBpLmRpc2xpa2VkKSwgbGFiZWw6ICdWb3RlcycgfSxcbiAgICB7IHZhbHVlOiBmb3JtYXREdXJhdGlvbihzZWNzKSwgbGFiZWw6ICdBY3RpdmUnIH0sXG4gIF0pO1xuICBjb25zdCBzaG93biA9IGZpbHRlclBvc3RzKGguZXZlbnRzLCBkb21haW4sIGguZmlsdGVycywgaC50b2RheSk7XG4gIGlmICghc2hvd24ubGVuZ3RoKSByZXR1cm4gdm9pZCB1aS5lbXB0eVN0YXRlKGVsLCAnTm8gcG9zdHMgbWF0Y2ggdGhlc2UgZmlsdGVycy4nLCB7IHZhcmlhbnQ6ICdpbmxpbmUnIH0pO1xuICBjb25zdCBieURheSA9IG5ldyBNYXA8c3RyaW5nLCBQb3N0RXZlbnRbXT4oKTtcbiAgZm9yIChjb25zdCBlIG9mIHNob3duKSAoYnlEYXkuZ2V0KGUuZGF5KSA/PyBieURheS5zZXQoZS5kYXksIFtdKS5nZXQoZS5kYXkpISkucHVzaChlKTtcbiAgZm9yIChjb25zdCBbZGF5LCByb3dzXSBvZiBbLi4uYnlEYXkuZW50cmllcygpXS5zb3J0KChhLCBiKSA9PiBiWzBdLmxvY2FsZUNvbXBhcmUoYVswXSkpKSB7XG4gICAgY29uc3QgZ3JvdXAgPSB1aS5saXN0R3JvdXAoZWwsIHsgdGl0bGU6IGRheUxhYmVsKGRheSwgaC50b2RheSksIGNvdW50OiByb3dzLmxlbmd0aCB9KTtcbiAgICBmb3IgKGNvbnN0IGUgb2Ygcm93cykgcG9zdFJvdyhncm91cC5ib2R5LCBlKTtcbiAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gZHJhd0luc2lnaHRzKGVsOiBIVE1MRWxlbWVudCwgaDogUGFnZUhvc3QpOiB2b2lkIHtcbiAgaGVhZGVyKGVsLCAnUmVkZGl0IGluc2lnaHRzJywgW3sgaWNvbjogJ2Rvd25sb2FkJywgbGFiZWw6ICdFeHBvcnQgeWVhciBpbiByZXZpZXcnLCBvbkNsaWNrOiAoKSA9PiBoLmV4cG9ydFJldmlldygncmVkZGl0LmNvbScpIH1dKTtcbiAgdWkuc2VnbWVudGVkPFJhbmdlS2V5PihlbCwgeyBhcmlhTGFiZWw6ICdSYW5nZScsIHZhbHVlOiBoLmZpbHRlcnMucmFuZ2UsIG9wdGlvbnM6IElOU0lHSFRfUkFOR0VTLCBvbkNoYW5nZTogKHJhbmdlKSA9PiBoLnNldEZpbHRlcnMoeyByYW5nZSB9KSB9KTtcbiAgY29uc3QgZiA9IHsgLi4uaC5maWx0ZXJzLCBzdWI6ICcnLCBhY3Rpb246ICdhbGwnIGFzIGNvbnN0IH07XG4gIGNvbnN0IGkgPSBpbnNpZ2h0cyhoLmV2ZW50cywgJ3JlZGRpdC5jb20nLCBmLCBoLnRvZGF5KTtcbiAgaWYgKCFpLm9wZW5lZCAmJiAhaS5saWtlZCAmJiAhaS5kaXNsaWtlZCkgcmV0dXJuIHZvaWQgdWkuZW1wdHlTdGF0ZShlbCwgJ05vIFJlZGRpdCBwb3N0cyBpbiB0aGlzIHJhbmdlLicpO1xuICB1aS5zdGF0VGlsZXMoZWwsIFtcbiAgICB7IHZhbHVlOiBpLm9wZW5lZC50b0xvY2FsZVN0cmluZygpLCBsYWJlbDogJ09wZW5lZCcgfSxcbiAgICB7IHZhbHVlOiBpLmxpa2VkLnRvTG9jYWxlU3RyaW5nKCksIGxhYmVsOiAnTGlrZWQnIH0sXG4gICAgeyB2YWx1ZTogaS5kaXNsaWtlZC50b0xvY2FsZVN0cmluZygpLCBsYWJlbDogJ0Rpc2xpa2VkJyB9LFxuICBdKTtcbiAgY29uc3QgbW9udGggPSAobTogc3RyaW5nKSA9PiBuZXcgRGF0ZShgJHttfS0wMVQwMDowMDowMGApLnRvTG9jYWxlU3RyaW5nKFtdLCB7IG1vbnRoOiAnc2hvcnQnLCB5ZWFyOiAnMi1kaWdpdCcgfSk7XG4gIGVsLmNyZWF0ZUVsKCdoNCcsIHsgdGV4dDogJ0xpa2VkIHBlciBtb250aCcgfSk7XG4gIHVpLmJhckNoYXJ0KGVsLCB7IGxhYmVsOiAnTGlrZWQgcGVyIG1vbnRoJywgYnVja2V0czogaS5saWtlZFBlck1vbnRoLm1hcCgoW20sIG5dKSA9PiAoeyBrZXk6IG0sIHZhbHVlOiBuLCB0aXRsZTogYCR7bW9udGgobSl9OiAke259YCB9KSkgfSk7XG4gIGNvbnN0IHJhbmtlZCA9ICh0aXRsZTogc3RyaW5nLCByb3dzOiBbc3RyaW5nLCBudW1iZXJdW10sIHByZWZpeDogc3RyaW5nKSA9PiB7XG4gICAgaWYgKCFyb3dzLmxlbmd0aCkgcmV0dXJuO1xuICAgIGVsLmNyZWF0ZUVsKCdoNCcsIHsgdGV4dDogdGl0bGUgfSk7XG4gICAgY29uc3QgbWF4ID0gcm93c1swXVsxXSB8fCAxO1xuICAgIGZvciAoY29uc3QgW25hbWUsIG5dIG9mIHJvd3MpIHVpLm1ldGVyKGVsLCB7IGxheW91dDogJ2lubGluZScsIGxhYmVsOiBgJHtwcmVmaXh9JHtuYW1lfWAsIHZhbHVlOiAobiAvIG1heCkgKiAxMDAsIHRleHQ6IFN0cmluZyhuKSwgdG9uZTogJ2FjY2VudCcgfSk7XG4gIH07XG4gIHJhbmtlZCgnVG9wIHN1YnJlZGRpdHMnLCBpLnRvcFN1YnMsICdyLycpO1xuICByYW5rZWQoJ1RvcCBsaW5rIGRvbWFpbnMnLCBpLnRvcERvbWFpbnMsICcnKTtcbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUVBLElBQUFBLG1CQUEyQztBQUMzQyxJQUFBQyxtQkFBbUI7OztBQ0NaLElBQU0sZUFBZTtBQUNyQixJQUFNLGNBQWM7QUFJcEIsSUFBTSxlQUFlLENBQUMsUUFBUSxVQUFVLFlBQVksVUFBVSxRQUFRLFVBQVUsV0FBVyxTQUFTLE1BQU07QUFFMUcsSUFBTSxhQUFhLENBQUMsUUFBUSxRQUFRLFNBQVMsU0FBUyxXQUFXLFFBQVEsYUFBYSxPQUFPO0FBZ0Q3RixJQUFNLGlCQUE4QixFQUFFLEdBQUcsR0FBRyxRQUFRLE9BQU8sYUFBYSxDQUFDLFlBQVksR0FBRyxZQUFZLENBQUMsR0FBRyxTQUFTLEVBQUU7QUFFMUgsSUFBTSxXQUFXO0FBQ2pCLElBQU0sT0FBTyxDQUFDLEdBQVksTUFBTSxhQUFrQyxPQUFPLE1BQU0sWUFBWSxFQUFFLEtBQUssSUFBSSxFQUFFLEtBQUssRUFBRSxNQUFNLEdBQUcsR0FBRyxJQUFJO0FBQy9ILElBQU0sUUFBUSxDQUFDLE1BQW9DLE9BQU8sTUFBTSxZQUFZLE9BQU8sU0FBUyxDQUFDLEtBQUssS0FBSyxJQUFJLEtBQUssTUFBTSxDQUFDLElBQUk7QUFDM0gsSUFBTSxNQUFNO0FBR0wsU0FBUyxnQkFBZ0IsT0FBdUI7QUFDckQsTUFBSSxPQUFPLE1BQU0sS0FBSyxFQUFFLFlBQVk7QUFDcEMsTUFBSSxDQUFDLEtBQU0sUUFBTztBQUNsQixNQUFJLEtBQUssU0FBUyxLQUFLLEdBQUc7QUFDeEIsUUFBSTtBQUNGLGFBQU8sSUFBSSxJQUFJLElBQUksRUFBRTtBQUFBLElBQ3ZCLFFBQVE7QUFDTixhQUFPO0FBQUEsSUFDVDtBQUFBLEVBQ0Y7QUFDQSxTQUFPLEtBQUssUUFBUSxVQUFVLEVBQUUsRUFBRSxRQUFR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QUFRLE1BQU0sTUFBTSxHQUFHLENBQUMsSUFBSSxHQUFHLElBQUksT0FBTyxLQUFLO0FBQy9GLFVBQU0sS0FBSyxLQUFLLElBQUksTUFBTTtBQUMxQixRQUFJLENBQUUsTUFBTSxHQUFHLE9BQU8sWUFBWSxFQUFJLE9BQU0sR0FBRyxNQUFNLFlBQVk7QUFDakUsVUFBTSxPQUFPLEdBQUcsWUFBWSxtQkFBbUIsS0FBSztBQUNwRCxVQUFNLE1BQU0sR0FBRyxZQUFZLFVBQVUsS0FBSztBQUMxQyxVQUFNLEdBQUcsTUFBTSxNQUFNLGFBQWEsT0FBTyxPQUFPLFNBQVMsUUFBUSxRQUFRLEdBQUcsS0FBSyxDQUFDLENBQUM7QUFDbkYsVUFBTSxHQUFHLE1BQU0sS0FBSyxNQUFNLEtBQUssQ0FBQztBQUNoQyx3QkFBRyxPQUFPLFNBQVMsSUFBSSxRQUFRLEdBQUcsR0FBRztBQUFBLEVBQ3ZDO0FBQ0Y7IiwKICAibmFtZXMiOiBbImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAic2l0ZXMiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAic2l0ZXMiXQp9Cg==
