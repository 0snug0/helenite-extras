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
var import_helenite5 = require("helenite");

// ../../../packages/usage-schema/src/learn.ts
var LEARN = {
  /** Samples to collect before the plugin scores them. */
  samples: 100,
  /** Fewest samples that may be reviewed when learning is stopped early. */
  minSamples: 20,
  /** A field must be present in this share of the samples of a page type. */
  coverage: 0.6,
  /** One distinct value in this many samples or more is a constant. */
  constantMin: 10,
  /** A click target must be seen this many times. */
  clickMin: 3,
  /** Longest kept value; a longer one is "too long". */
  maxValue: 80,
  /** Longest label or value stored in a sample. */
  maxLabel: 120
};
var LEARNING_FOLDER = "learning";
var PROFILES_FOLDER = "profiles";
var samplesFileName = (domain) => `${domain}.samples.json`;
var progressFileName = (domain) => `${domain}.progress.json`;
var profileFileName = (domain) => `${domain}.json`;
var EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
var JWT = /\beyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]{0,}/;
var PREFIXED = /\b(?:sk|pk|ghp|gho|xox[bap]|AKIA|AIza|ya29)[-_.A-Za-z0-9]{8,}/;
var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var HEX = /^[0-9a-f]{16,}$/i;
var LABELLED = /\b(?:password|passwd|secret|token|api[_-]?key|bearer|session(?:id)?)\b\s*[:=]/i;
function looksSecret(value) {
  const v = value.trim();
  if (!v) return false;
  if (EMAIL.test(v) || JWT.test(v) || PREFIXED.test(v) || LABELLED.test(v) || UUID.test(v)) return true;
  const digits = v.replace(/[\s-]/g, "");
  if (/^\d{13,19}$/.test(digits) && /^[\d\s-]+$/.test(v)) return true;
  if (HEX.test(v)) return true;
  return !/\s/.test(v) && v.length >= 24 && /^[A-Za-z0-9+/=_-]+$/.test(v) && /\d/.test(v) && /[A-Za-z]/.test(v);
}
function looksNoisy(value) {
  const v = value.trim();
  if (!v) return true;
  if (UUID.test(v) || HEX.test(v) || /^\d{5,}$/.test(v)) return true;
  if (!/\s/.test(v) && v.length >= 10 && /\d/.test(v) && /[A-Za-z]/.test(v) && !/[aeiou]{1}[a-z]{2,}\b/i.test(v.replace(/\d/g, ""))) return true;
  const plain = v.replace(/[A-Za-z\s]/g, "");
  return v.length >= 6 && plain.length / v.length > 0.4;
}
function sectionOf(pattern) {
  const segs = pattern.split("?")[0].split("/").filter(Boolean);
  return segs.length > 1 && !segs[0].startsWith(":") ? segs[0] : null;
}
var str = (v, max = LEARN.maxLabel) => typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
function parseSample(o) {
  if (!o || typeof o !== "object") return null;
  const p = str(o.p, 200);
  if (!p) return null;
  if (o.k === "click") {
    const label = str(o.label, 40);
    const tag = str(o.tag, 20);
    return label && tag && !looksSecret(label) ? { k: "click", p, label, tag } : null;
  }
  if (o.k !== "page" || !o.f || typeof o.f !== "object") return null;
  const f = {};
  for (const [key, val] of Object.entries(o.f)) {
    const s = str(val);
    if (!s || !/^[\w:.-]{1,24}$/.test(key)) continue;
    if (looksSecret(s)) return null;
    f[key] = s;
  }
  return { k: "page", p, f };
}
function parseSamples(raw) {
  try {
    const o = JSON.parse(raw ?? "");
    if (!o || typeof o.domain !== "string" || !Array.isArray(o.samples)) return null;
    const samples = o.samples.map(parseSample).filter((s) => !!s);
    return { v: 1, domain: o.domain, samples };
  } catch {
    return null;
  }
}
function parseProgress(raw) {
  try {
    const o = JSON.parse(raw ?? "");
    if (!o || typeof o.domain !== "string") return null;
    const n = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0;
    return { v: 1, domain: o.domain, count: n(o.count), target: n(o.target) || LEARN.samples, pageTypes: n(o.pageTypes), clickTargets: n(o.clickTargets), updated: n(o.updated) };
  } catch {
    return null;
  }
}
function parseProfile(raw) {
  try {
    const o = JSON.parse(raw ?? "");
    if (!o || typeof o.domain !== "string" || !Array.isArray(o.fields)) return null;
    const fields = [];
    for (const f of o.fields) {
      const key = str(f?.key, 60);
      if (!key) continue;
      fields.push({ key, name: str(f.name, 60) ?? key, source: str(f.source, 80) ?? "", kind: f.kind === "click" ? "click" : "field", coverage: typeof f.coverage === "number" ? f.coverage : 0, times: typeof f.times === "number" ? f.times : void 0, enabled: f.enabled === true });
    }
    const dropped = (Array.isArray(o.dropped) ? o.dropped : []).flatMap((d) => str(d?.key, 60) ? [{ key: str(d.key, 60), name: str(d.name, 60) ?? d.key, reason: str(d.reason, 80) ?? "" }] : []);
    return { v: 1, domain: o.domain, status: o.status === "active" ? "active" : "review", samples: typeof o.samples === "number" ? o.samples : 0, created: typeof o.created === "number" ? o.created : 0, fields, dropped };
  } catch {
    return null;
  }
}
var serializeProfile = (p) => JSON.stringify(p, null, 2);

// ../../../packages/usage-schema/src/index.ts
var USAGE_FOLDER = "Website Usage";
var CONFIG_FILE = "_config.json";
var POST_ACTIONS = ["open", "upvote", "downvote", "unvote", "save", "unsave", "comment", "share", "hide"];
var POST_TYPES = ["text", "link", "image", "video", "gallery", "poll", "crosspost", "other"];
var DEFAULT_CONFIG = { v: 1, paused: false, detailSites: ["reddit.com"], neverSites: [], learnSites: [], learnStop: [], updated: 0 };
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
  if (o.t === "item") {
    const fields = {};
    for (const [k, v] of Object.entries(o.fields ?? {})) {
      const t = text(v, 120);
      if (t && /^[\w:.-]{1,24}$/.test(k) && !looksSecret(t)) fields[k] = t;
    }
    return Object.keys(fields).length ? { t: "item", ts, day: o.day, domain, path: cleanPath(typeof o.path === "string" ? o.path : "/"), fields } : null;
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
      learnSites: sites(o?.learnSites),
      learnStop: sites(o?.learnStop),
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
    else s.posts.add(e.t === "post" ? e.id : `i${e.ts}${e.path}`);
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
    for (const [i, step] of ["Install the Helenite usage tracker extension in Chrome (load it unpacked from browser-extensions/usage-tracker/dist).", "Open its options and pick this project's \u201CWebsite Usage\u201D folder when Chrome asks.", "Browse as usual. This page and the Website usage view fill in as events are written."].entries()) {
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
var import_helenite4 = require("helenite");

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
function header(el, title, buttons, badge, menu) {
  const row = el.createDiv({ cls: "website-usage-header" });
  const name = row.createDiv({ cls: "website-usage-title" });
  name.createSpan({ text: title });
  if (badge) import_helenite2.ui.badge(name, badge, "accent");
  const actions = row.createDiv({ cls: "website-usage-actions" });
  for (const b of buttons) import_helenite2.ui.button(actions, { icon: b.icon, label: b.label, variant: "icon", onClick: b.onClick });
  if (menu) import_helenite2.ui.moreButton(actions, menu, "More actions");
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
    empty.createDiv({ cls: "website-usage-steps", text: "1. Install the Helenite usage extension. 2. In its options, pick this project's \u201CWebsite Usage\u201D folder." });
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
  learnGroup(el, h);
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
function learnGroup(el, h) {
  const rows = [...h.learn.entries()].filter(([, i]) => i.phase !== "active");
  if (!rows.length) return;
  const group = import_helenite2.ui.listGroup(el, { title: "Learning", count: rows.length });
  for (const [domain, i] of rows) {
    const learning = i.phase === "learning";
    import_helenite2.ui.listRow(group.body, {
      title: domain,
      sub: learning ? `${i.progress?.count ?? 0} of 100 samples` : "Ready to review",
      status: { text: learning ? "Learning" : "Review", tone: "accent" },
      chevron: true,
      onClick: () => h.go({ page: learning ? "learn" : "review", domain })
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
function drawItems(el, events) {
  const items = events.filter((e) => e.t === "item").sort((a, b) => b.ts - a.ts).slice(0, 100);
  if (!items.length) return;
  const group = import_helenite2.ui.listGroup(el, { title: "Pages", count: items.length });
  for (const e of items) {
    const title = e.fields.title ?? e.fields.h1 ?? Object.values(e.fields)[0] ?? e.path;
    const rest = Object.entries(e.fields).filter(([, v]) => v !== title).map(([, v]) => v);
    import_helenite2.ui.listRow(group.body, { title, sub: [...rest, clock(e.ts)].join(" \xB7 ") });
  }
}
function drawSite(el, h, domain) {
  const days = new Set(h.events.filter((e) => matchesSite(e.domain, domain)).map((e) => e.day));
  const daily = summarizeSites(h.events, h.filters.range, h.today).find((s) => s.domain === domain)?.daily;
  const learned = h.learn.get(domain)?.phase === "active";
  if (learned) {
    header(el, domain, [{ icon: "refresh-cw", label: "Relearn this site", onClick: () => h.relearn(domain) }], "Learned", () => [
      { title: "Delete profile", icon: "trash", onClick: () => h.deleteProfile(domain) },
      { title: `Delete ${domain} data`, icon: "trash-2", danger: true, onClick: () => h.deleteSite(domain) }
    ]);
  } else header(el, domain, [{ icon: "trash-2", label: `Delete ${domain} data`, onClick: () => h.deleteSite(domain) }], daily ? "Daily" : void 0);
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
    drawItems(el, mine);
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

// src/learn/info.ts
async function loadLearn(store, profiles, config) {
  let cfg = config;
  for (const domain of config.learnSites) {
    if (await profiles.scorePending(domain) === "none") continue;
    cfg = { ...cfg, learnSites: cfg.learnSites.filter((d) => d !== domain), learnStop: cfg.learnStop.filter((d) => d !== domain) };
  }
  if (cfg !== config) cfg = await store.saveConfig(cfg);
  const info = /* @__PURE__ */ new Map();
  for (const p of await profiles.all()) info.set(p.domain, { phase: p.status, profile: p, progress: null });
  for (const domain of cfg.learnSites) if (!info.has(domain)) info.set(domain, { phase: "learning", profile: null, progress: await profiles.progress(domain) });
  return { config: cfg, info };
}
var percent = (n, target = LEARN.samples) => Math.min(100, Math.round(n / target * 100));

// src/learn/pages.ts
var import_helenite3 = require("helenite");
function drawLearning(el, h, domain, info) {
  h.header(el, domain, [
    { icon: "pause", label: "Stop learning and review", onClick: () => h.stopLearning(domain) },
    { icon: "trash", label: "Discard samples", onClick: () => h.discardLearning(domain) }
  ], "Learning");
  const n = info.progress?.count ?? 0;
  const box = el.createDiv({ cls: "website-usage-card" });
  box.createDiv({ text: `Collecting samples. At ${LEARN.samples} the plugin works out what is useful and asks you to review it.` });
  import_helenite3.ui.meter(box, { layout: "stacked", label: "Samples", value: percent(n), text: `${n} of ${LEARN.samples}`, tone: "accent" });
  box.createDiv({ cls: "website-usage-sub", text: "Samples stay in the extension until learning ends." });
  const seen = info.progress ? `Seen so far: ${info.progress.pageTypes} page types, ${info.progress.clickTargets} click targets. ` : "";
  el.createDiv({ cls: "website-usage-sub", text: `${seen}Never sampled: field values, passwords, cookies, text you type.` });
}
function fieldRow(parent, h, domain, f, locked) {
  const detail = f.kind === "click" ? `${f.source} \xB7 ${f.times ?? 0} times` : `${f.source} \xB7 ${Math.round(f.coverage * 100)}%`;
  new import_helenite3.ui.settings.row(parent).setName(f.name).setDesc(detail).addToggle((t) => t.setValue(f.enabled).setDisabled(locked).onChange((v) => h.toggleField(domain, f.key, v)));
}
function drawReview(el, h, domain, p) {
  const active = p.status === "active";
  h.header(el, domain, [{ icon: "trash", label: "Discard profile", onClick: () => h.discardLearning(domain) }], "Review");
  if (!p.fields.length) {
    const empty = el.createDiv({ cls: "website-usage-empty" });
    import_helenite3.ui.emptyState(empty, "Nothing useful found.");
    empty.createDiv({ cls: "website-usage-steps", text: "Every field was constant, noisy or looked like a secret. Nothing was recorded for this site." });
    import_helenite3.ui.button(empty, { text: "Learn again", variant: "primary", onClick: () => h.relearn(domain) });
    return;
  }
  el.createDiv({ cls: "website-usage-sub", text: `From ${p.samples} samples the plugin kept ${p.fields.length} of ${p.fields.length + p.dropped.length} things. Switch off anything you do not want recorded.` });
  const kept = import_helenite3.ui.listGroup(el, { title: "Kept", count: p.fields.length });
  for (const f of p.fields) fieldRow(kept.body, h, domain, f, false);
  if (p.dropped.length) {
    const d = import_helenite3.ui.disclosure(el, { title: "Dropped", summary: String(p.dropped.length) });
    for (const f of p.dropped) import_helenite3.ui.listRow(d.body, { title: f.name, meta: f.reason });
  }
  if (!active) {
    const foot = el.createDiv({ cls: "website-usage-foot" });
    import_helenite3.ui.button(foot, { text: "Start recording", variant: "primary", onClick: () => h.startRecording(domain) });
  }
}

// src/learn/score.ts
var NAMES = {
  title: { name: "Page title", source: "Page title" },
  h1: { name: "Headline", source: "h1" },
  h2: { name: "Subheading", source: "h2" },
  author: { name: "Byline", source: "a[rel=author]" },
  "og:type": { name: "Page kind", source: "og:type" },
  "ld:type": { name: "Structured type", source: "JSON-LD @type" },
  "ld:headline": { name: "Structured headline", source: "JSON-LD headline" },
  section: { name: "Article section", source: "URL path" }
};
var CONSENT = /\b(accept|agree|consent|cookies?|dismiss|got it|close|reject|decline)\b/i;
var describe = (key) => NAMES[key] ?? { name: key.replace(/^[a-z]+:/, ""), source: key };
function pageCandidates(pages) {
  const out = /* @__PURE__ */ new Map();
  const add = (key, value, type) => {
    const c = out.get(key) ?? { values: [], types: [] };
    c.values.push(value);
    c.types.push(type);
    out.set(key, c);
  };
  for (const s of pages) {
    for (const [k, v] of Object.entries(s.f)) add(k, v, s.p);
    const sec = sectionOf(s.p);
    if (sec) add("section", sec, s.p);
  }
  return out;
}
function coverageOf(c, perType) {
  const have = /* @__PURE__ */ new Map();
  for (const t of c.types) have.set(t, (have.get(t) ?? 0) + 1);
  const big = [...perType.entries()].filter(([, n]) => n >= 3);
  const pool = big.length ? big : [...perType.entries()];
  return Math.max(0, ...pool.map(([t, n]) => (have.get(t) ?? 0) / n));
}
function dropReason(values, coverage) {
  if (coverage < LEARN.coverage) return "rare";
  if (values.some(looksSecret)) return "looks like a secret";
  const avg = values.reduce((n, v) => n + v.length, 0) / values.length;
  if (avg > LEARN.maxValue) return "too long";
  if (values.filter(looksNoisy).length / values.length > 0.5) return "changes on every load";
  if (new Set(values).size === 1 && values.length >= LEARN.constantMin) return "constant on every page";
  return null;
}
function scoreSamples(domain, samples, now) {
  const pages = samples.filter((s) => s.k === "page");
  const clicks = samples.filter((s) => s.k === "click");
  const perType = /* @__PURE__ */ new Map();
  for (const s of pages) perType.set(s.p, (perType.get(s.p) ?? 0) + 1);
  const fields = [];
  const dropped = [];
  for (const [key, c] of pageCandidates(pages)) {
    const coverage = coverageOf(c, perType);
    const { name, source } = describe(key);
    const reason = dropReason(c.values, coverage);
    if (reason) dropped.push({ key, name, reason });
    else fields.push({ key, name, source, kind: "field", coverage: Math.round(coverage * 100) / 100, enabled: true });
  }
  const seen = /* @__PURE__ */ new Map();
  for (const s of clicks) seen.set(s.label, (seen.get(s.label) ?? 0) + 1);
  for (const [label, times] of seen) {
    const key = `click:${label}`;
    const name = `${label} button`;
    const reason = looksSecret(label) ? "looks like a secret" : looksNoisy(label) ? "changes on every load" : CONSENT.test(label) ? "banner or consent control" : times < LEARN.clickMin ? "rare" : null;
    if (reason) dropped.push({ key, name, reason });
    else fields.push({ key, name, source: `click \u201C${label}\u201D`, kind: "click", coverage: 0, times, enabled: true });
  }
  fields.sort((a, b) => Number(a.kind === "click") - Number(b.kind === "click") || b.coverage - a.coverage || a.key.localeCompare(b.key));
  return { v: 1, domain, status: "review", samples: samples.length, created: now, fields, dropped };
}

// src/learn/profile.ts
var ProfileStore = class {
  constructor(fs, folder = USAGE_FOLDER) {
    this.fs = fs;
    this.folder = folder;
  }
  fs;
  folder;
  learn = (name) => `${this.folder}/${LEARNING_FOLDER}/${name}`;
  prof = (domain) => `${this.folder}/${PROFILES_FOLDER}/${profileFileName(domain)}`;
  async readIf(path) {
    return await this.fs.exists(path) ? this.fs.read(path) : null;
  }
  async removeIf(path) {
    if (await this.fs.exists(path)) await this.fs.remove(path);
  }
  async profile(domain) {
    return parseProfile(await this.readIf(this.prof(domain)));
  }
  async progress(domain) {
    return parseProgress(await this.readIf(this.learn(progressFileName(domain))));
  }
  async saveProfile(p) {
    const dir = `${this.folder}/${PROFILES_FOLDER}`;
    if (!await this.fs.exists(dir)) await this.fs.mkdir(dir);
    await this.fs.write(this.prof(p.domain), serializeProfile(p));
  }
  /** Switches one field of a profile on or off. */
  async toggle(domain, key, enabled) {
    const p = await this.profile(domain);
    if (!p) return null;
    const next = { ...p, fields: p.fields.map((f) => f.key === key ? { ...f, enabled } : f) };
    await this.saveProfile(next);
    return next;
  }
  async start(domain) {
    const p = await this.profile(domain);
    if (!p) return null;
    const next = { ...p, status: "active" };
    await this.saveProfile(next);
    return next;
  }
  /**
   * Scores a finished samples file into a profile in review, then deletes the samples and progress files. `scored` when a
   * profile was written, `discarded` when there were too few samples to review, `none` when there is no samples file.
   */
  async scorePending(domain, now = Date.now()) {
    const path = this.learn(samplesFileName(domain));
    const raw = await this.readIf(path);
    if (raw === null) return "none";
    const file = parseSamples(raw);
    const enough = !!file && file.samples.length >= LEARN.minSamples;
    if (file && enough) await this.saveProfile(scoreSamples(domain, file.samples, now));
    await this.removeIf(path);
    await this.removeIf(this.learn(progressFileName(domain)));
    return enough ? "scored" : "discarded";
  }
  /** Deletes the profile, progress and samples for a site. */
  async discard(domain) {
    await this.removeIf(this.prof(domain));
    await this.removeIf(this.learn(samplesFileName(domain)));
    await this.removeIf(this.learn(progressFileName(domain)));
  }
  /** Every profile in the folder, by domain. */
  async all() {
    const dir = `${this.folder}/${PROFILES_FOLDER}`;
    if (!await this.fs.exists(dir)) return [];
    const out = [];
    for (const f of (await this.fs.list(dir)).files) {
      const p = parseProfile(await this.fs.read(f));
      if (p) out.push(p);
    }
    return out;
  }
  /** The phase of a site: learning while it is on the config's learn list, else by its profile. */
  async phase(domain, config) {
    const profile = await this.profile(domain);
    if (config.learnSites.includes(domain) && !profile) return { phase: "learning", profile: null, progress: await this.progress(domain) };
    return profile ? { phase: profile.status, profile, progress: null } : null;
  }
};

// src/view.ts
var VIEW_TYPE = "website-usage";
var PAGES = ["site", "insights", "learn", "review"];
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
  learn = /* @__PURE__ */ new Map();
  header = header;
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
    this.page = PAGES.includes(state?.page) ? state.page : "overview";
    this.domain = this.page !== "overview" && this.page !== "insights" && typeof state?.domain === "string" ? state.domain : "";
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
      const l = await loadLearn(this.host.store(), this.profiles(), r.config);
      const sig = (m) => [...m].map(([d, i]) => `${d}:${i.phase}:${i.progress?.count ?? 0}:${i.profile?.fields.map((f) => +f.enabled).join("") ?? ""}`).join("|");
      const same = this.loaded && r.events.length === this.events.length && l.config.updated === this.config.updated && l.config.paused === this.config.paused && sig(l.info) === sig(this.learn);
      this.events = r.events;
      this.config = l.config;
      this.learn = l.info;
      this.hasData = r.hasData;
      this.loaded = true;
      if (!same) this.draw();
    } catch (e) {
      import_helenite4.ui.notice(`Could not read Website Usage: ${e instanceof Error ? e.message : String(e)}`, { kind: "error" });
    }
  }
  profiles() {
    return new ProfileStore(this.host.fs());
  }
  async saveConfig(patch) {
    this.config = await this.host.store().saveConfig({ ...this.config, ...patch });
  }
  /** Asks the extension to hand over what it has and review it. */
  async stopLearning(domain) {
    await this.saveConfig({ learnStop: [.../* @__PURE__ */ new Set([...this.config.learnStop, domain])] });
    import_helenite4.ui.notice("Stopping. The extension hands the samples over within a minute.");
  }
  /** Discards samples or a profile and takes the site off the learn list. */
  async discardLearning(domain) {
    const ok = await import_helenite4.ui.confirm(this.app, { title: `Discard learning for ${domain}`, message: "Delete the samples or the learned profile for this site? Nothing is recorded for it afterwards.", action: "Discard", danger: true });
    if (!ok) return;
    await this.saveConfig({ learnSites: this.config.learnSites.filter((d) => d !== domain), learnStop: this.config.learnStop.filter((d) => d !== domain) });
    await this.profiles().discard(domain);
    await this.reload();
    this.go({ page: "overview" });
  }
  async toggleField(domain, key, enabled) {
    await this.profiles().toggle(domain, key, enabled);
    await this.reload();
  }
  async startRecording(domain) {
    await this.profiles().start(domain);
    await this.reload();
    this.go({ page: "site", domain });
  }
  /** Deletes the profile and starts sampling again. */
  async relearn(domain) {
    const ok = await import_helenite4.ui.confirm(this.app, { title: `Relearn ${domain}`, message: "Delete the learned profile and collect samples again? Recorded pages are kept.", action: "Relearn" });
    if (!ok) return;
    await this.profiles().discard(domain);
    await this.saveConfig({ learnSites: [.../* @__PURE__ */ new Set([...this.config.learnSites, domain])], learnStop: this.config.learnStop.filter((d) => d !== domain) });
    await this.reload();
    this.go({ page: "learn", domain });
  }
  async deleteProfile(domain) {
    const ok = await import_helenite4.ui.confirm(this.app, { title: `Delete ${domain} profile`, message: "Stop recording pages for this site and delete its learned profile? Recorded pages are kept.", action: "Delete", danger: true });
    if (!ok) return;
    await this.profiles().discard(domain);
    await this.reload();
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
    const ok = await import_helenite4.ui.confirm(this.app, { title: `Delete ${domain} data`, message: `Delete everything recorded for ${domain}? This removes it from the files in the Website Usage folder and cannot be undone.`, action: "Delete", danger: true });
    if (!ok) return;
    await this.host.store().deleteSite(domain);
    await this.reload();
    this.go({ page: "overview" });
  }
  exportReview(domain) {
    void this.host.exportReview(this.events, domain, this.filters);
  }
  /** The learn pages draw by the site's real phase, so a stale history entry still shows the right screen. */
  drawLearn(el) {
    const info = this.learn.get(this.domain);
    if (!info) drawOverview(el, this, this.hasData);
    else if (info.phase === "learning") drawLearning(el, this, this.domain, info);
    else if (info.phase === "review" && info.profile) drawReview(el, this, this.domain, info.profile);
    else drawSite(el, this, this.domain);
  }
  /** Draws the current page, keeping the scroll position. */
  draw() {
    const scroller = this.contentEl;
    const top = scroller.scrollTop;
    scroller.empty();
    if (!this.loaded) import_helenite4.ui.loadingState(scroller);
    else if (this.page === "site" && this.domain) drawSite(scroller, this, this.domain);
    else if (this.page === "insights") drawInsights(scroller, this);
    else if ((this.page === "learn" || this.page === "review") && this.domain) this.drawLearn(scroller);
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
  fs() {
    return this.app.vault.adapter;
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
    import_helenite5.ui.notice(`Wrote ${note} and ${csv}.`);
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vLi4vLi4vLi4vcGFja2FnZXMvdXNhZ2Utc2NoZW1hL3NyYy9sZWFybi50cyIsICIuLi8uLi8uLi8uLi9wYWNrYWdlcy91c2FnZS1zY2hlbWEvc3JjL2luZGV4LnRzIiwgIi4uL3NyYy9hZ2dyZWdhdGUudHMiLCAiLi4vc3JjL2V4cG9ydGVyLnRzIiwgIi4uL3NyYy9zZXR0aW5ncy50cyIsICIuLi9zcmMvc3RvcmUudHMiLCAiLi4vc3JjL3ZpZXcudHMiLCAiLi4vc3JjL3BhZ2VzLnRzIiwgIi4uL3NyYy9sZWFybi9pbmZvLnRzIiwgIi4uL3NyYy9sZWFybi9wYWdlcy50cyIsICIuLi9zcmMvbGVhcm4vc2NvcmUudHMiLCAiLi4vc3JjL2xlYXJuL3Byb2ZpbGUudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFdlYnNpdGUgdXNhZ2U6IHNob3dzIHRoZSBzaXRlcyB5b3UgdXNlIGFuZCwgZm9yIFJlZGRpdCwgdGhlIHBvc3RzIHlvdSBvcGVuIGFuZCB2b3RlIG9uLiBJdCBvbmx5IHJlYWRzIGFuZCB3cml0ZXMgZmlsZXMgaW4gdGhlXG4vLyB2YXVsdCdzIFwiV2Vic2l0ZSBVc2FnZVwiIGZvbGRlciAodGhlIGJyb3dzZXIgZXh0ZW5zaW9uIHdyaXRlcyB0aGVtKS4gSXQgaGFzIG5vIG5ldHdvcmsgYWNjZXNzLlxuaW1wb3J0IHsgUGx1Z2luLCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IFVTQUdFX0ZPTERFUiwgdHlwZSBVc2FnZUV2ZW50IH0gZnJvbSAnQGhlbGVuaXRlL3VzYWdlLXNjaGVtYSc7XG5pbXBvcnQgeyBERUZBVUxUX0ZJTFRFUlMsIGRheVN0cmluZywgZGF5c0JlZm9yZSwgZmlsdGVyUG9zdHMsIGluc2lnaHRzLCByYW5nZVN0YXJ0LCB0eXBlIEZpbHRlcnMgfSBmcm9tICcuL2FnZ3JlZ2F0ZSc7XG5pbXBvcnQgeyB0b0NzdiwgeWVhckluUmV2aWV3IH0gZnJvbSAnLi9leHBvcnRlcic7XG5pbXBvcnQgeyBVc2FnZVNldHRpbmdUYWIgfSBmcm9tICcuL3NldHRpbmdzJztcbmltcG9ydCB7IFVzYWdlU3RvcmUsIHR5cGUgRmlsZUFkYXB0ZXIgfSBmcm9tICcuL3N0b3JlJztcbmltcG9ydCB7IFVzYWdlVmlldywgVklFV19UWVBFLCB0eXBlIFVzYWdlSG9zdCB9IGZyb20gJy4vdmlldyc7XG5cbmludGVyZmFjZSBQbHVnaW5EYXRhIHtcbiAgLyoqIERlbGV0ZSBldmVudHMgb2xkZXIgdGhhbiB0aGlzIG1hbnkgZGF5cyBhdCBzdGFydHVwOyAwIGtlZXBzIGV2ZXJ5dGhpbmcuICovXG4gIHJldGFpbkRheXM6IG51bWJlcjtcbn1cblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgV2Vic2l0ZVVzYWdlUGx1Z2luIGV4dGVuZHMgUGx1Z2luIGltcGxlbWVudHMgVXNhZ2VIb3N0IHtcbiAgc2V0dGluZ3M6IFBsdWdpbkRhdGEgPSB7IHJldGFpbkRheXM6IDAgfTtcblxuICBhc3luYyBvbmxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZGF0YSA9IChhd2FpdCB0aGlzLmxvYWREYXRhKCkpIGFzIFBhcnRpYWw8UGx1Z2luRGF0YT4gfCBudWxsO1xuICAgIHRoaXMuc2V0dGluZ3MgPSB7IHJldGFpbkRheXM6IHR5cGVvZiBkYXRhPy5yZXRhaW5EYXlzID09PSAnbnVtYmVyJyA/IGRhdGEucmV0YWluRGF5cyA6IDAgfTtcbiAgICB0aGlzLnJlZ2lzdGVyVmlldyhWSUVXX1RZUEUsIChsZWFmOiBXb3Jrc3BhY2VMZWFmKSA9PiBuZXcgVXNhZ2VWaWV3KGxlYWYsIHRoaXMpKTtcbiAgICB0aGlzLmFkZFNldHRpbmdUYWIobmV3IFVzYWdlU2V0dGluZ1RhYih0aGlzLmFwcCwgdGhpcykpO1xuICAgIHRoaXMuYWRkUmliYm9uSWNvbignYmFyLWNoYXJ0LTMnLCAnV2Vic2l0ZSB1c2FnZScsICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldygpKTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4nLCBuYW1lOiAnT3BlbiB3ZWJzaXRlIHVzYWdlJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldygpIH0pO1xuICAgIHRoaXMuYXBwLndvcmtzcGFjZS5vbkxheW91dFJlYWR5KCgpID0+IHZvaWQgdGhpcy5wcnVuZSgpKTtcbiAgfVxuXG4gIHN0b3JlKCk6IFVzYWdlU3RvcmUge1xuICAgIHJldHVybiBuZXcgVXNhZ2VTdG9yZSh0aGlzLmFwcC52YXVsdC5hZGFwdGVyIGFzIHVua25vd24gYXMgRmlsZUFkYXB0ZXIpO1xuICB9XG5cbiAgZnMoKTogRmlsZUFkYXB0ZXIge1xuICAgIHJldHVybiB0aGlzLmFwcC52YXVsdC5hZGFwdGVyIGFzIHVua25vd24gYXMgRmlsZUFkYXB0ZXI7XG4gIH1cblxuICBhc3luYyBzZXRSZXRhaW5EYXlzKGRheXM6IG51bWJlcik6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuc2V0dGluZ3MucmV0YWluRGF5cyA9IGRheXM7XG4gICAgYXdhaXQgdGhpcy5zYXZlRGF0YSh0aGlzLnNldHRpbmdzKTtcbiAgICBhd2FpdCB0aGlzLnBydW5lKCk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHBydW5lKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLnNldHRpbmdzLnJldGFpbkRheXMgPiAwKSBhd2FpdCB0aGlzLnN0b3JlKCkuZGVsZXRlQmVmb3JlKGRheXNCZWZvcmUoZGF5U3RyaW5nKG5ldyBEYXRlKCkpLCB0aGlzLnNldHRpbmdzLnJldGFpbkRheXMpKTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5WaWV3KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGV4aXN0aW5nID0gdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpWzBdO1xuICAgIGNvbnN0IGxlYWYgPSBleGlzdGluZyA/PyB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhZigndGFiJyk7XG4gICAgaWYgKCFleGlzdGluZykgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1RZUEUsIGFjdGl2ZTogdHJ1ZSB9KTtcbiAgICB0aGlzLmFwcC53b3Jrc3BhY2UucmV2ZWFsTGVhZihsZWFmKTtcbiAgfVxuXG4gIG9wZW5TZXR0aW5ncygpOiB2b2lkIHtcbiAgICBjb25zdCBzZXR0aW5nID0gKHRoaXMuYXBwIGFzIGFueSkuc2V0dGluZztcbiAgICBzZXR0aW5nPy5vcGVuPy4oKTtcbiAgICBzZXR0aW5nPy5vcGVuVGFiQnlJZD8uKHRoaXMubWFuaWZlc3QuaWQpO1xuICB9XG5cbiAgLyoqIFdyaXRlcyBcIlllYXIgaW4gcmV2aWV3IDxwZXJpb2Q+XCIgKG1hcmtkb3duKSBhbmQgYSBDU1Ygb2YgdGhlIGZpbHRlcmVkIHBvc3RzIGludG8gdGhlIFdlYnNpdGUgVXNhZ2UgZm9sZGVyLiAqL1xuICBhc3luYyBleHBvcnRSZXZpZXcoZXZlbnRzOiBVc2FnZUV2ZW50W10sIGRvbWFpbjogc3RyaW5nIHwgbnVsbCwgZmlsdGVyczogRmlsdGVycyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHRvZGF5ID0gZGF5U3RyaW5nKG5ldyBEYXRlKCkpO1xuICAgIGNvbnN0IGYgPSB7IC4uLkRFRkFVTFRfRklMVEVSUywgLi4uZmlsdGVycywgYWN0aW9uOiAnYWxsJyBhcyBjb25zdCwgc3ViOiAnJyB9O1xuICAgIGNvbnN0IHBvc3RzID0gZmlsdGVyUG9zdHMoZXZlbnRzLCBkb21haW4sIGYsIHRvZGF5KTtcbiAgICBjb25zdCBmcm9tID0gcmFuZ2VTdGFydChmLnJhbmdlLCB0b2RheSk7XG4gICAgY29uc3QgbGFiZWwgPSBmLnJhbmdlID09PSAneWVhcicgfHwgZi5yYW5nZSA9PT0gJ2FsbCcgPyB0b2RheS5zbGljZSgwLCA0KSA6IGAke2Zyb219IHRvICR7dG9kYXl9YDtcbiAgICBjb25zdCBmcyA9IHRoaXMuYXBwLnZhdWx0LmFkYXB0ZXI7XG4gICAgaWYgKCEoYXdhaXQgZnMuZXhpc3RzKFVTQUdFX0ZPTERFUikpKSBhd2FpdCBmcy5ta2RpcihVU0FHRV9GT0xERVIpO1xuICAgIGNvbnN0IG5vdGUgPSBgJHtVU0FHRV9GT0xERVJ9L1llYXIgaW4gcmV2aWV3ICR7bGFiZWx9Lm1kYDtcbiAgICBjb25zdCBjc3YgPSBgJHtVU0FHRV9GT0xERVJ9L1Bvc3RzICR7bGFiZWx9LmNzdmA7XG4gICAgYXdhaXQgZnMud3JpdGUobm90ZSwgeWVhckluUmV2aWV3KGxhYmVsLCBwb3N0cywgaW5zaWdodHMoZXZlbnRzLCBkb21haW4sIGYsIHRvZGF5KSkpO1xuICAgIGF3YWl0IGZzLndyaXRlKGNzdiwgdG9Dc3YocG9zdHMpKTtcbiAgICB1aS5ub3RpY2UoYFdyb3RlICR7bm90ZX0gYW5kICR7Y3N2fS5gKTtcbiAgfVxufVxuIiwgIi8vIExlYXJuaW5nIG1vZGU6IHRoZSBzYW1wbGUsIHByb2dyZXNzIGFuZCBwcm9maWxlIGZpbGVzLCB0aGUgdGhyZXNob2xkcywgYW5kIHRoZSBzZWNyZXQgY2hlY2sgYm90aCB0aGUgYnJvd3NlciBleHRlbnNpb24gYW5kXG4vLyB0aGUgcGx1Z2luJ3Mgc2NvcmVyIGFwcGx5LiBTYW1wbGVzIGhvbGQgcGFnZSBzdHJ1Y3R1cmUgYW5kIHNob3J0IGxhYmVscyBvbmx5LCBuZXZlciB2YWx1ZXMgYSB1c2VyIHR5cGVkLlxuXG4vKiogVGhyZXNob2xkcywgaW4gb25lIHBsYWNlLiAqL1xuZXhwb3J0IGNvbnN0IExFQVJOID0ge1xuICAvKiogU2FtcGxlcyB0byBjb2xsZWN0IGJlZm9yZSB0aGUgcGx1Z2luIHNjb3JlcyB0aGVtLiAqL1xuICBzYW1wbGVzOiAxMDAsXG4gIC8qKiBGZXdlc3Qgc2FtcGxlcyB0aGF0IG1heSBiZSByZXZpZXdlZCB3aGVuIGxlYXJuaW5nIGlzIHN0b3BwZWQgZWFybHkuICovXG4gIG1pblNhbXBsZXM6IDIwLFxuICAvKiogQSBmaWVsZCBtdXN0IGJlIHByZXNlbnQgaW4gdGhpcyBzaGFyZSBvZiB0aGUgc2FtcGxlcyBvZiBhIHBhZ2UgdHlwZS4gKi9cbiAgY292ZXJhZ2U6IDAuNixcbiAgLyoqIE9uZSBkaXN0aW5jdCB2YWx1ZSBpbiB0aGlzIG1hbnkgc2FtcGxlcyBvciBtb3JlIGlzIGEgY29uc3RhbnQuICovXG4gIGNvbnN0YW50TWluOiAxMCxcbiAgLyoqIEEgY2xpY2sgdGFyZ2V0IG11c3QgYmUgc2VlbiB0aGlzIG1hbnkgdGltZXMuICovXG4gIGNsaWNrTWluOiAzLFxuICAvKiogTG9uZ2VzdCBrZXB0IHZhbHVlOyBhIGxvbmdlciBvbmUgaXMgXCJ0b28gbG9uZ1wiLiAqL1xuICBtYXhWYWx1ZTogODAsXG4gIC8qKiBMb25nZXN0IGxhYmVsIG9yIHZhbHVlIHN0b3JlZCBpbiBhIHNhbXBsZS4gKi9cbiAgbWF4TGFiZWw6IDEyMCxcbn0gYXMgY29uc3Q7XG5cbmV4cG9ydCBjb25zdCBMRUFSTklOR19GT0xERVIgPSAnbGVhcm5pbmcnO1xuZXhwb3J0IGNvbnN0IFBST0ZJTEVTX0ZPTERFUiA9ICdwcm9maWxlcyc7XG5leHBvcnQgY29uc3Qgc2FtcGxlc0ZpbGVOYW1lID0gKGRvbWFpbjogc3RyaW5nKTogc3RyaW5nID0+IGAke2RvbWFpbn0uc2FtcGxlcy5qc29uYDtcbmV4cG9ydCBjb25zdCBwcm9ncmVzc0ZpbGVOYW1lID0gKGRvbWFpbjogc3RyaW5nKTogc3RyaW5nID0+IGAke2RvbWFpbn0ucHJvZ3Jlc3MuanNvbmA7XG5leHBvcnQgY29uc3QgcHJvZmlsZUZpbGVOYW1lID0gKGRvbWFpbjogc3RyaW5nKTogc3RyaW5nID0+IGAke2RvbWFpbn0uanNvbmA7XG5cbmNvbnN0IEVNQUlMID0gL1teXFxzQF0rQFteXFxzQF0rXFwuW2Etel17Mix9L2k7XG5jb25zdCBKV1QgPSAvXFxiZXlKW1xcdy1dezUsfVxcLltcXHctXXs1LH1cXC5bXFx3LV17MCx9LztcbmNvbnN0IFBSRUZJWEVEID0gL1xcYig/OnNrfHBrfGdocHxnaG98eG94W2JhcF18QUtJQXxBSXphfHlhMjkpWy1fLkEtWmEtejAtOV17OCx9LztcbmNvbnN0IFVVSUQgPSAvXlswLTlhLWZdezh9LVswLTlhLWZdezR9LVswLTlhLWZdezR9LVswLTlhLWZdezR9LVswLTlhLWZdezEyfSQvaTtcbmNvbnN0IEhFWCA9IC9eWzAtOWEtZl17MTYsfSQvaTtcbmNvbnN0IExBQkVMTEVEID0gL1xcYig/OnBhc3N3b3JkfHBhc3N3ZHxzZWNyZXR8dG9rZW58YXBpW18tXT9rZXl8YmVhcmVyfHNlc3Npb24oPzppZCk/KVxcYlxccypbOj1dL2k7XG5cbi8qKiBUcnVlIHdoZW4gYSB2YWx1ZSBsb29rcyBsaWtlIHNvbWV0aGluZyBwcml2YXRlOiBhbiBlbWFpbCwgYSB0b2tlbiwgYSBrZXksIGEgY2FyZCBudW1iZXIsIGEgbG9uZyBoZXggb3IgYmFzZTY0IHN0cmluZy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBsb29rc1NlY3JldCh2YWx1ZTogc3RyaW5nKTogYm9vbGVhbiB7XG4gIGNvbnN0IHYgPSB2YWx1ZS50cmltKCk7XG4gIGlmICghdikgcmV0dXJuIGZhbHNlO1xuICBpZiAoRU1BSUwudGVzdCh2KSB8fCBKV1QudGVzdCh2KSB8fCBQUkVGSVhFRC50ZXN0KHYpIHx8IExBQkVMTEVELnRlc3QodikgfHwgVVVJRC50ZXN0KHYpKSByZXR1cm4gdHJ1ZTtcbiAgY29uc3QgZGlnaXRzID0gdi5yZXBsYWNlKC9bXFxzLV0vZywgJycpO1xuICBpZiAoL15cXGR7MTMsMTl9JC8udGVzdChkaWdpdHMpICYmIC9eW1xcZFxccy1dKyQvLnRlc3QodikpIHJldHVybiB0cnVlO1xuICBpZiAoSEVYLnRlc3QodikpIHJldHVybiB0cnVlO1xuICAvLyBBIGxvbmcgcnVuIHdpdGggbm8gc3BhY2VzIHRoYXQgbWl4ZXMgbGV0dGVycyBhbmQgZGlnaXRzIChiYXNlNjQsIGFuIG9wYXF1ZSB0b2tlbikuXG4gIHJldHVybiAhL1xccy8udGVzdCh2KSAmJiB2Lmxlbmd0aCA+PSAyNCAmJiAvXltBLVphLXowLTkrLz1fLV0rJC8udGVzdCh2KSAmJiAvXFxkLy50ZXN0KHYpICYmIC9bQS1aYS16XS8udGVzdCh2KTtcbn1cblxuLyoqIEEgdmFsdWUgdGhhdCBjaGFuZ2VzIG9uIGV2ZXJ5IGxvYWQ6IGFuIGlkLCBhIGxvbmcgbnVtYmVyLCBvciBtb3N0bHkgZGlnaXRzIGFuZCBzeW1ib2xzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGxvb2tzTm9pc3kodmFsdWU6IHN0cmluZyk6IGJvb2xlYW4ge1xuICBjb25zdCB2ID0gdmFsdWUudHJpbSgpO1xuICBpZiAoIXYpIHJldHVybiB0cnVlO1xuICBpZiAoVVVJRC50ZXN0KHYpIHx8IEhFWC50ZXN0KHYpIHx8IC9eXFxkezUsfSQvLnRlc3QodikpIHJldHVybiB0cnVlO1xuICBpZiAoIS9cXHMvLnRlc3QodikgJiYgdi5sZW5ndGggPj0gMTAgJiYgL1xcZC8udGVzdCh2KSAmJiAvW0EtWmEtel0vLnRlc3QodikgJiYgIS9bYWVpb3VdezF9W2Etel17Mix9XFxiL2kudGVzdCh2LnJlcGxhY2UoL1xcZC9nLCAnJykpKSByZXR1cm4gdHJ1ZTtcbiAgY29uc3QgcGxhaW4gPSB2LnJlcGxhY2UoL1tBLVphLXpcXHNdL2csICcnKTtcbiAgcmV0dXJuIHYubGVuZ3RoID49IDYgJiYgcGxhaW4ubGVuZ3RoIC8gdi5sZW5ndGggPiAwLjQ7XG59XG5cbi8qKiBUaGUgZmlyc3QgcGF0aCBzZWdtZW50IG9mIGEgVVJMIHBhdHRlcm4gd2hlbiB0aGUgcGF0dGVybiBpcyBkZWVwZXIgdGhhbiBvbmUgbGV2ZWw7IHRoZSBcInNlY3Rpb25cIiBvZiBhIHNpdGUuICovXG5leHBvcnQgZnVuY3Rpb24gc2VjdGlvbk9mKHBhdHRlcm46IHN0cmluZyk6IHN0cmluZyB8IG51bGwge1xuICBjb25zdCBzZWdzID0gcGF0dGVybi5zcGxpdCgnPycpWzBdLnNwbGl0KCcvJykuZmlsdGVyKEJvb2xlYW4pO1xuICByZXR1cm4gc2Vncy5sZW5ndGggPiAxICYmICFzZWdzWzBdLnN0YXJ0c1dpdGgoJzonKSA/IHNlZ3NbMF0gOiBudWxsO1xufVxuXG4vKiogT25lIHBhZ2UgdmlldyBvciBvbmUgY2xpY2ssIHN0cnVjdHVyZSBvbmx5LiBgcGAgaXMgdGhlIFVSTCBwYXR0ZXJuIChpZHMgYW5kIG51bWJlcnMgdHVybmVkIGludG8gOmlkLCBxdWVyeSBrZXlzIG9ubHkpLiAqL1xuZXhwb3J0IHR5cGUgU2FtcGxlID0geyBrOiAncGFnZSc7IHA6IHN0cmluZzsgZjogUmVjb3JkPHN0cmluZywgc3RyaW5nPiB9IHwgeyBrOiAnY2xpY2snOyBwOiBzdHJpbmc7IGxhYmVsOiBzdHJpbmc7IHRhZzogc3RyaW5nIH07XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2FtcGxlc0ZpbGUge1xuICB2OiAxO1xuICBkb21haW46IHN0cmluZztcbiAgc2FtcGxlczogU2FtcGxlW107XG59XG5cbi8qKiBQcm9ncmVzcyB0aGUgZXh0ZW5zaW9uIHdyaXRlcyBzbyB0aGUgcGx1Z2luIGNhbiBzaG93IGl0LiAqL1xuZXhwb3J0IGludGVyZmFjZSBMZWFyblByb2dyZXNzIHtcbiAgdjogMTtcbiAgZG9tYWluOiBzdHJpbmc7XG4gIGNvdW50OiBudW1iZXI7XG4gIHRhcmdldDogbnVtYmVyO1xuICBwYWdlVHlwZXM6IG51bWJlcjtcbiAgY2xpY2tUYXJnZXRzOiBudW1iZXI7XG4gIHVwZGF0ZWQ6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBQcm9maWxlRmllbGQge1xuICAvKiogYHRpdGxlYCwgYGgxYCwgYHNlY3Rpb25gLCBgY2xpY2s6TGlrZWAsIC4uLiAqL1xuICBrZXk6IHN0cmluZztcbiAgbmFtZTogc3RyaW5nO1xuICAvKiogV2hlcmUgaXQgY29tZXMgZnJvbSwgZm9yIHRoZSByZXZpZXcgcm93LiAqL1xuICBzb3VyY2U6IHN0cmluZztcbiAga2luZDogJ2ZpZWxkJyB8ICdjbGljayc7XG4gIC8qKiBTaGFyZSBvZiBzYW1wbGVzICgwLTEpIGZvciBhIGZpZWxkOyB0aW1lcyBzZWVuIGZvciBhIGNsaWNrLiAqL1xuICBjb3ZlcmFnZTogbnVtYmVyO1xuICB0aW1lcz86IG51bWJlcjtcbiAgZW5hYmxlZDogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBEcm9wcGVkRmllbGQge1xuICBrZXk6IHN0cmluZztcbiAgbmFtZTogc3RyaW5nO1xuICByZWFzb246IHN0cmluZztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBQcm9maWxlIHtcbiAgdjogMTtcbiAgZG9tYWluOiBzdHJpbmc7XG4gIHN0YXR1czogJ3JldmlldycgfCAnYWN0aXZlJztcbiAgc2FtcGxlczogbnVtYmVyO1xuICBjcmVhdGVkOiBudW1iZXI7XG4gIGZpZWxkczogUHJvZmlsZUZpZWxkW107XG4gIGRyb3BwZWQ6IERyb3BwZWRGaWVsZFtdO1xufVxuXG5jb25zdCBzdHIgPSAodjogdW5rbm93biwgbWF4OiBudW1iZXIgPSBMRUFSTi5tYXhMYWJlbCk6IHN0cmluZyB8IG51bGwgPT4gKHR5cGVvZiB2ID09PSAnc3RyaW5nJyAmJiB2LnRyaW0oKSA/IHYudHJpbSgpLnNsaWNlKDAsIG1heCkgOiBudWxsKTtcblxuLyoqIFJlYWRzIGEgc2FtcGxlLCBvciBudWxsIHdoZW4gaXQgaXMgb3V0IG9mIHNoYXBlIG9yIGFueSB2YWx1ZSBsb29rcyBsaWtlIGEgc2VjcmV0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlU2FtcGxlKG86IGFueSk6IFNhbXBsZSB8IG51bGwge1xuICBpZiAoIW8gfHwgdHlwZW9mIG8gIT09ICdvYmplY3QnKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgcCA9IHN0cihvLnAsIDIwMCk7XG4gIGlmICghcCkgcmV0dXJuIG51bGw7XG4gIGlmIChvLmsgPT09ICdjbGljaycpIHtcbiAgICBjb25zdCBsYWJlbCA9IHN0cihvLmxhYmVsLCA0MCk7XG4gICAgY29uc3QgdGFnID0gc3RyKG8udGFnLCAyMCk7XG4gICAgcmV0dXJuIGxhYmVsICYmIHRhZyAmJiAhbG9va3NTZWNyZXQobGFiZWwpID8geyBrOiAnY2xpY2snLCBwLCBsYWJlbCwgdGFnIH0gOiBudWxsO1xuICB9XG4gIGlmIChvLmsgIT09ICdwYWdlJyB8fCAhby5mIHx8IHR5cGVvZiBvLmYgIT09ICdvYmplY3QnKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgZjogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHt9O1xuICBmb3IgKGNvbnN0IFtrZXksIHZhbF0gb2YgT2JqZWN0LmVudHJpZXMoby5mKSkge1xuICAgIGNvbnN0IHMgPSBzdHIodmFsKTtcbiAgICBpZiAoIXMgfHwgIS9eW1xcdzouLV17MSwyNH0kLy50ZXN0KGtleSkpIGNvbnRpbnVlO1xuICAgIGlmIChsb29rc1NlY3JldChzKSkgcmV0dXJuIG51bGw7XG4gICAgZltrZXldID0gcztcbiAgfVxuICByZXR1cm4geyBrOiAncGFnZScsIHAsIGYgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlU2FtcGxlcyhyYXc6IHN0cmluZyB8IG51bGwgfCB1bmRlZmluZWQpOiBTYW1wbGVzRmlsZSB8IG51bGwge1xuICB0cnkge1xuICAgIGNvbnN0IG8gPSBKU09OLnBhcnNlKHJhdyA/PyAnJyk7XG4gICAgaWYgKCFvIHx8IHR5cGVvZiBvLmRvbWFpbiAhPT0gJ3N0cmluZycgfHwgIUFycmF5LmlzQXJyYXkoby5zYW1wbGVzKSkgcmV0dXJuIG51bGw7XG4gICAgY29uc3Qgc2FtcGxlcyA9IG8uc2FtcGxlcy5tYXAocGFyc2VTYW1wbGUpLmZpbHRlcigoczogU2FtcGxlIHwgbnVsbCk6IHMgaXMgU2FtcGxlID0+ICEhcyk7XG4gICAgcmV0dXJuIHsgdjogMSwgZG9tYWluOiBvLmRvbWFpbiwgc2FtcGxlcyB9O1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxufVxuZXhwb3J0IGNvbnN0IHNlcmlhbGl6ZVNhbXBsZXMgPSAoczogU2FtcGxlc0ZpbGUpOiBzdHJpbmcgPT4gSlNPTi5zdHJpbmdpZnkocyk7XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZVByb2dyZXNzKHJhdzogc3RyaW5nIHwgbnVsbCB8IHVuZGVmaW5lZCk6IExlYXJuUHJvZ3Jlc3MgfCBudWxsIHtcbiAgdHJ5IHtcbiAgICBjb25zdCBvID0gSlNPTi5wYXJzZShyYXcgPz8gJycpO1xuICAgIGlmICghbyB8fCB0eXBlb2Ygby5kb21haW4gIT09ICdzdHJpbmcnKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBuID0gKHY6IHVua25vd24pID0+ICh0eXBlb2YgdiA9PT0gJ251bWJlcicgJiYgTnVtYmVyLmlzRmluaXRlKHYpICYmIHYgPj0gMCA/IE1hdGgucm91bmQodikgOiAwKTtcbiAgICByZXR1cm4geyB2OiAxLCBkb21haW46IG8uZG9tYWluLCBjb3VudDogbihvLmNvdW50KSwgdGFyZ2V0OiBuKG8udGFyZ2V0KSB8fCBMRUFSTi5zYW1wbGVzLCBwYWdlVHlwZXM6IG4oby5wYWdlVHlwZXMpLCBjbGlja1RhcmdldHM6IG4oby5jbGlja1RhcmdldHMpLCB1cGRhdGVkOiBuKG8udXBkYXRlZCkgfTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbn1cbmV4cG9ydCBjb25zdCBzZXJpYWxpemVQcm9ncmVzcyA9IChwOiBMZWFyblByb2dyZXNzKTogc3RyaW5nID0+IEpTT04uc3RyaW5naWZ5KHApO1xuXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VQcm9maWxlKHJhdzogc3RyaW5nIHwgbnVsbCB8IHVuZGVmaW5lZCk6IFByb2ZpbGUgfCBudWxsIHtcbiAgdHJ5IHtcbiAgICBjb25zdCBvID0gSlNPTi5wYXJzZShyYXcgPz8gJycpO1xuICAgIGlmICghbyB8fCB0eXBlb2Ygby5kb21haW4gIT09ICdzdHJpbmcnIHx8ICFBcnJheS5pc0FycmF5KG8uZmllbGRzKSkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgZmllbGRzOiBQcm9maWxlRmllbGRbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgZiBvZiBvLmZpZWxkcykge1xuICAgICAgY29uc3Qga2V5ID0gc3RyKGY/LmtleSwgNjApO1xuICAgICAgaWYgKCFrZXkpIGNvbnRpbnVlO1xuICAgICAgZmllbGRzLnB1c2goeyBrZXksIG5hbWU6IHN0cihmLm5hbWUsIDYwKSA/PyBrZXksIHNvdXJjZTogc3RyKGYuc291cmNlLCA4MCkgPz8gJycsIGtpbmQ6IGYua2luZCA9PT0gJ2NsaWNrJyA/ICdjbGljaycgOiAnZmllbGQnLCBjb3ZlcmFnZTogdHlwZW9mIGYuY292ZXJhZ2UgPT09ICdudW1iZXInID8gZi5jb3ZlcmFnZSA6IDAsIHRpbWVzOiB0eXBlb2YgZi50aW1lcyA9PT0gJ251bWJlcicgPyBmLnRpbWVzIDogdW5kZWZpbmVkLCBlbmFibGVkOiBmLmVuYWJsZWQgPT09IHRydWUgfSk7XG4gICAgfVxuICAgIGNvbnN0IGRyb3BwZWQ6IERyb3BwZWRGaWVsZFtdID0gKEFycmF5LmlzQXJyYXkoby5kcm9wcGVkKSA/IG8uZHJvcHBlZCA6IFtdKS5mbGF0TWFwKChkOiBhbnkpID0+IChzdHIoZD8ua2V5LCA2MCkgPyBbeyBrZXk6IHN0cihkLmtleSwgNjApISwgbmFtZTogc3RyKGQubmFtZSwgNjApID8/IGQua2V5LCByZWFzb246IHN0cihkLnJlYXNvbiwgODApID8/ICcnIH1dIDogW10pKTtcbiAgICByZXR1cm4geyB2OiAxLCBkb21haW46IG8uZG9tYWluLCBzdGF0dXM6IG8uc3RhdHVzID09PSAnYWN0aXZlJyA/ICdhY3RpdmUnIDogJ3JldmlldycsIHNhbXBsZXM6IHR5cGVvZiBvLnNhbXBsZXMgPT09ICdudW1iZXInID8gby5zYW1wbGVzIDogMCwgY3JlYXRlZDogdHlwZW9mIG8uY3JlYXRlZCA9PT0gJ251bWJlcicgPyBvLmNyZWF0ZWQgOiAwLCBmaWVsZHMsIGRyb3BwZWQgfTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbn1cbmV4cG9ydCBjb25zdCBzZXJpYWxpemVQcm9maWxlID0gKHA6IFByb2ZpbGUpOiBzdHJpbmcgPT4gSlNPTi5zdHJpbmdpZnkocCwgbnVsbCwgMik7XG5cbi8qKiBUaGUga2V5cyBhbiBhY3RpdmUgcHJvZmlsZSByZWNvcmRzLiAqL1xuZXhwb3J0IGNvbnN0IGVuYWJsZWRLZXlzID0gKHA6IFByb2ZpbGUgfCBudWxsIHwgdW5kZWZpbmVkKTogc3RyaW5nW10gPT4gKHAgJiYgcC5zdGF0dXMgPT09ICdhY3RpdmUnID8gcC5maWVsZHMuZmlsdGVyKChmKSA9PiBmLmVuYWJsZWQpLm1hcCgoZikgPT4gZi5rZXkpIDogW10pO1xuIiwgIi8vIFRoZSBmaWxlcyB0aGUgdXNhZ2UgdHJhY2tlcidzIGJyb3dzZXIgZXh0ZW5zaW9uIHdyaXRlcyBhbmQgdGhlIEhlbGVuaXRlIHBsdWdpbiByZWFkcy4gQm90aCBzaWRlcyBpbXBvcnQgdGhpcyBtb2R1bGUsIHNvXG4vLyB0aGUgZm9ybWF0IGhhcyBvbmUgZGVmaW5pdGlvbi4gRXZlcnl0aGluZyBoZXJlIGlzIGEgcHVyZSBmdW5jdGlvbiBvdmVyIHBsYWluIGRhdGEuXG5pbXBvcnQgeyBsb29rc1NlY3JldCB9IGZyb20gJy4vbGVhcm4nO1xuZXhwb3J0ICogZnJvbSAnLi9sZWFybic7XG5cbi8qKiBUaGUgZm9sZGVyLCBpbnNpZGUgdGhlIHZhdWx0LCB0aGUgZXh0ZW5zaW9uIHdyaXRlcyB0by4gKi9cbmV4cG9ydCBjb25zdCBVU0FHRV9GT0xERVIgPSAnV2Vic2l0ZSBVc2FnZSc7XG5leHBvcnQgY29uc3QgQ09ORklHX0ZJTEUgPSAnX2NvbmZpZy5qc29uJztcbmV4cG9ydCBjb25zdCBFVkVOVFNfUFJFRklYID0gJ2V2ZW50cy0nO1xuXG4vKiogV2hhdCBhIHVzZXIgZGlkIHRvIGEgcG9zdC4gYG9wZW5gIGlzIGEgY2xpY2sgdGhyb3VnaCB0byBpdCBvciBhIHZpZXcgb2YgaXRzIHBhZ2UuICovXG5leHBvcnQgY29uc3QgUE9TVF9BQ1RJT05TID0gWydvcGVuJywgJ3Vwdm90ZScsICdkb3dudm90ZScsICd1bnZvdGUnLCAnc2F2ZScsICd1bnNhdmUnLCAnY29tbWVudCcsICdzaGFyZScsICdoaWRlJ10gYXMgY29uc3Q7XG5leHBvcnQgdHlwZSBQb3N0QWN0aW9uID0gKHR5cGVvZiBQT1NUX0FDVElPTlMpW251bWJlcl07XG5leHBvcnQgY29uc3QgUE9TVF9UWVBFUyA9IFsndGV4dCcsICdsaW5rJywgJ2ltYWdlJywgJ3ZpZGVvJywgJ2dhbGxlcnknLCAncG9sbCcsICdjcm9zc3Bvc3QnLCAnb3RoZXInXSBhcyBjb25zdDtcbmV4cG9ydCB0eXBlIFBvc3RUeXBlID0gKHR5cGVvZiBQT1NUX1RZUEVTKVtudW1iZXJdO1xuXG4vKiogQWN0aXZlIHNlY29uZHMgb24gYSBzaXRlIG9uIG9uZSBkYXkuIFdyaXR0ZW4gZm9yIGV2ZXJ5IHNpdGUgdGhhdCBpcyBub3Qgb24gdGhlIG5ldmVyLXJlY29yZCBsaXN0LiAqL1xuZXhwb3J0IGludGVyZmFjZSBUaW1lRXZlbnQge1xuICB0OiAndGltZSc7XG4gIC8qKiBFcG9jaCBtcyB3aGVuIHRoZSBsaW5lIHdhcyB3cml0dGVuLiAqL1xuICB0czogbnVtYmVyO1xuICAvKiogTG9jYWwgZGF5LCBZWVlZLU1NLURELiAqL1xuICBkYXk6IHN0cmluZztcbiAgZG9tYWluOiBzdHJpbmc7XG4gIHNlY3M6IG51bWJlcjtcbn1cblxuLyoqIE9uZSBhY3Rpb24gb24gb25lIHBvc3QuIE1ldGFkYXRhIG9ubHk6IG5ldmVyIGEgcG9zdCBib2R5IG9yIGNvbW1lbnQgdGV4dC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgUG9zdEV2ZW50IHtcbiAgdDogJ3Bvc3QnO1xuICB0czogbnVtYmVyO1xuICBkYXk6IHN0cmluZztcbiAgZG9tYWluOiBzdHJpbmc7XG4gIC8qKiBQYXRoIHdpdGhvdXQgcXVlcnkgb3IgaGFzaC4gKi9cbiAgcGF0aDogc3RyaW5nO1xuICBhY3Rpb246IFBvc3RBY3Rpb247XG4gIGlkOiBzdHJpbmc7XG4gIHRpdGxlOiBzdHJpbmc7XG4gIHN1Yj86IHN0cmluZztcbiAgYXV0aG9yPzogc3RyaW5nO1xuICBmbGFpcj86IHN0cmluZztcbiAgcHR5cGU/OiBQb3N0VHlwZTtcbiAgbGlua0RvbWFpbj86IHN0cmluZztcbiAgbnNmdz86IGJvb2xlYW47XG4gIHNjb3JlPzogbnVtYmVyO1xuICBjb21tZW50cz86IG51bWJlcjtcbn1cblxuLyoqIEEgcGFnZSB2aWV3IG9yIGNsaWNrIG9uIGEgbGVhcm5lZCBzaXRlOiB0aGUgVVJMIHBhdHRlcm4gYW5kIHRoZSB2YWx1ZXMgb2YgdGhlIHByb2ZpbGUncyBlbmFibGVkIGZpZWxkcy4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgSXRlbUV2ZW50IHtcbiAgdDogJ2l0ZW0nO1xuICB0czogbnVtYmVyO1xuICBkYXk6IHN0cmluZztcbiAgZG9tYWluOiBzdHJpbmc7XG4gIC8qKiBVUkwgcGF0dGVybiwgaWRzIHR1cm5lZCBpbnRvIDppZC4gKi9cbiAgcGF0aDogc3RyaW5nO1xuICAvKiogRmllbGQga2V5IHRvIHNob3J0IHZhbHVlLCBlLmcuIGB0aXRsZWAsIGBjbGljazpMaWtlYC4gKi9cbiAgZmllbGRzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+O1xufVxuXG5leHBvcnQgdHlwZSBVc2FnZUV2ZW50ID0gVGltZUV2ZW50IHwgUG9zdEV2ZW50IHwgSXRlbUV2ZW50O1xuXG4vKiogU2V0dGluZ3MgdGhlIHBsdWdpbiBvd25zIGFuZCB3cml0ZXM7IHRoZSBleHRlbnNpb24gcmUtcmVhZHMgdGhlbSBvbiBldmVyeSBmbHVzaC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgVXNhZ2VDb25maWcge1xuICB2OiAxO1xuICBwYXVzZWQ6IGJvb2xlYW47XG4gIC8qKiBTaXRlcyB0aGF0IGFsc28gcmVjb3JkIHBhdGggYW5kIHBlci1wb3N0IGRldGFpbC4gKi9cbiAgZGV0YWlsU2l0ZXM6IHN0cmluZ1tdO1xuICAvKiogU2l0ZXMgdGhhdCByZWNvcmQgbm90aGluZywgbm90IGV2ZW4gYSBkb21haW4uICovXG4gIG5ldmVyU2l0ZXM6IHN0cmluZ1tdO1xuICAvKiogU2l0ZXMgaW4gbGVhcm5pbmcgbW9kZSAodGhlIGV4dGVuc2lvbiBzYW1wbGVzIHRoZW07IHRoZSBwbHVnaW4gc2NvcmVzIGFuZCByZXZpZXdzKS4gKi9cbiAgbGVhcm5TaXRlczogc3RyaW5nW107XG4gIC8qKiBMZWFybmluZyBzaXRlcyB0aGUgdXNlciBzdG9wcGVkIGVhcmx5OiB0aGUgZXh0ZW5zaW9uIGhhbmRzIG92ZXIgd2hhdCBpdCBoYXMuICovXG4gIGxlYXJuU3RvcDogc3RyaW5nW107XG4gIHVwZGF0ZWQ6IG51bWJlcjtcbn1cblxuZXhwb3J0IGNvbnN0IERFRkFVTFRfQ09ORklHOiBVc2FnZUNvbmZpZyA9IHsgdjogMSwgcGF1c2VkOiBmYWxzZSwgZGV0YWlsU2l0ZXM6IFsncmVkZGl0LmNvbSddLCBuZXZlclNpdGVzOiBbXSwgbGVhcm5TaXRlczogW10sIGxlYXJuU3RvcDogW10sIHVwZGF0ZWQ6IDAgfTtcblxuY29uc3QgTUFYX1RFWFQgPSAzMDA7XG5jb25zdCB0ZXh0ID0gKHY6IHVua25vd24sIG1heCA9IE1BWF9URVhUKTogc3RyaW5nIHwgdW5kZWZpbmVkID0+ICh0eXBlb2YgdiA9PT0gJ3N0cmluZycgJiYgdi50cmltKCkgPyB2LnRyaW0oKS5zbGljZSgwLCBtYXgpIDogdW5kZWZpbmVkKTtcbmNvbnN0IGNvdW50ID0gKHY6IHVua25vd24pOiBudW1iZXIgfCB1bmRlZmluZWQgPT4gKHR5cGVvZiB2ID09PSAnbnVtYmVyJyAmJiBOdW1iZXIuaXNGaW5pdGUodikgJiYgdiA+PSAwID8gTWF0aC5yb3VuZCh2KSA6IHVuZGVmaW5lZCk7XG5jb25zdCBEQVkgPSAvXlxcZHs0fS1cXGR7Mn0tXFxkezJ9JC87XG5cbi8qKiBBIGhvc3QgbmFtZSB3aXRob3V0IFwid3d3LlwiIG9yIGEgcG9ydCwgbG93ZXIgY2FzZTsgJycgd2hlbiBpdCBpcyBub3Qgb25lLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG5vcm1hbGl6ZURvbWFpbihpbnB1dDogc3RyaW5nKTogc3RyaW5nIHtcbiAgbGV0IGhvc3QgPSBpbnB1dC50cmltKCkudG9Mb3dlckNhc2UoKTtcbiAgaWYgKCFob3N0KSByZXR1cm4gJyc7XG4gIGlmIChob3N0LmluY2x1ZGVzKCc6Ly8nKSkge1xuICAgIHRyeSB7XG4gICAgICBob3N0ID0gbmV3IFVSTChob3N0KS5ob3N0bmFtZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiAnJztcbiAgICB9XG4gIH1cbiAgaG9zdCA9IGhvc3QucmVwbGFjZSgvXnd3d1xcLi8sICcnKS5yZXBsYWNlKC86XFxkKyQvLCAnJykucmVwbGFjZSgvXFwuJC8sICcnKTtcbiAgcmV0dXJuIC9eW2EtejAtOS4tXSskLy50ZXN0KGhvc3QpICYmIGhvc3QuaW5jbHVkZXMoJy4nKSA/IGhvc3QgOiAnJztcbn1cblxuLyoqIFRydWUgd2hlbiBgZG9tYWluYCBpcyBgc2l0ZWAgb3IgYSBzdWItZG9tYWluIG9mIGl0LiAqL1xuZXhwb3J0IGNvbnN0IG1hdGNoZXNTaXRlID0gKGRvbWFpbjogc3RyaW5nLCBzaXRlOiBzdHJpbmcpOiBib29sZWFuID0+IGRvbWFpbiA9PT0gc2l0ZSB8fCBkb21haW4uZW5kc1dpdGgoYC4ke3NpdGV9YCk7XG5cbi8qKiBBIHBhdGggd2l0aCBpdHMgcXVlcnkgc3RyaW5nIGFuZCBoYXNoIHJlbW92ZWQuICovXG5leHBvcnQgZnVuY3Rpb24gY2xlYW5QYXRoKHBhdGg6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGN1dCA9IHBhdGguc3BsaXQoL1s/I10vKVswXSB8fCAnLyc7XG4gIHJldHVybiBjdXQuc2xpY2UoMCwgNTAwKTtcbn1cblxuLyoqIExvY2FsIGRheSBvZiBhIHRpbWUsIFlZWVktTU0tREQuICovXG5leHBvcnQgZnVuY3Rpb24gZGF5T2YobXM6IG51bWJlcik6IHN0cmluZyB7XG4gIGNvbnN0IGQgPSBuZXcgRGF0ZShtcyk7XG4gIGNvbnN0IHAgPSAobjogbnVtYmVyKSA9PiBTdHJpbmcobikucGFkU3RhcnQoMiwgJzAnKTtcbiAgcmV0dXJuIGAke2QuZ2V0RnVsbFllYXIoKX0tJHtwKGQuZ2V0TW9udGgoKSArIDEpfS0ke3AoZC5nZXREYXRlKCkpfWA7XG59XG5cbmV4cG9ydCBjb25zdCBldmVudHNGaWxlTmFtZSA9IChkYXk6IHN0cmluZyk6IHN0cmluZyA9PiBgJHtFVkVOVFNfUFJFRklYfSR7ZGF5fS5qc29ubGA7XG5cbi8qKiBUaGUgZGF5IGluIGFuIGV2ZW50cyBmaWxlIG5hbWUsIG9yIG51bGwgd2hlbiB0aGUgbmFtZSBpcyBub3Qgb25lLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRheU9mRmlsZShuYW1lOiBzdHJpbmcpOiBzdHJpbmcgfCBudWxsIHtcbiAgY29uc3QgbSA9IC9eZXZlbnRzLShcXGR7NH0tXFxkezJ9LVxcZHsyfSlcXC5qc29ubCQvLmV4ZWMobmFtZSk7XG4gIHJldHVybiBtID8gbVsxXSA6IG51bGw7XG59XG5cbi8qKiBSZWFkcyBvbmUgSlNPTkwgbGluZS4gQW55dGhpbmcgbWFsZm9ybWVkIG9yIG91dCBvZiBzaGFwZSBpcyBkcm9wcGVkIChudWxsKSwgYW5kIHRleHQgaXMgdHJpbW1lZCBhbmQgY2FwcGVkLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlRXZlbnQobGluZTogc3RyaW5nKTogVXNhZ2VFdmVudCB8IG51bGwge1xuICBsZXQgbzogYW55O1xuICB0cnkge1xuICAgIG8gPSBKU09OLnBhcnNlKGxpbmUpO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuICBpZiAoIW8gfHwgdHlwZW9mIG8gIT09ICdvYmplY3QnKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgZG9tYWluID0gdHlwZW9mIG8uZG9tYWluID09PSAnc3RyaW5nJyA/IG5vcm1hbGl6ZURvbWFpbihvLmRvbWFpbikgOiAnJztcbiAgY29uc3QgdHMgPSBjb3VudChvLnRzKTtcbiAgaWYgKCFkb21haW4gfHwgdHMgPT09IHVuZGVmaW5lZCB8fCB0eXBlb2Ygby5kYXkgIT09ICdzdHJpbmcnIHx8ICFEQVkudGVzdChvLmRheSkpIHJldHVybiBudWxsO1xuICBpZiAoby50ID09PSAndGltZScpIHtcbiAgICBjb25zdCBzZWNzID0gY291bnQoby5zZWNzKTtcbiAgICByZXR1cm4gc2VjcyA9PT0gdW5kZWZpbmVkID8gbnVsbCA6IHsgdDogJ3RpbWUnLCB0cywgZGF5OiBvLmRheSwgZG9tYWluLCBzZWNzIH07XG4gIH1cbiAgaWYgKG8udCA9PT0gJ2l0ZW0nKSB7XG4gICAgY29uc3QgZmllbGRzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge307XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoby5maWVsZHMgPz8ge30pKSB7XG4gICAgICBjb25zdCB0ID0gdGV4dCh2LCAxMjApO1xuICAgICAgaWYgKHQgJiYgL15bXFx3Oi4tXXsxLDI0fSQvLnRlc3QoaykgJiYgIWxvb2tzU2VjcmV0KHQpKSBmaWVsZHNba10gPSB0O1xuICAgIH1cbiAgICByZXR1cm4gT2JqZWN0LmtleXMoZmllbGRzKS5sZW5ndGggPyB7IHQ6ICdpdGVtJywgdHMsIGRheTogby5kYXksIGRvbWFpbiwgcGF0aDogY2xlYW5QYXRoKHR5cGVvZiBvLnBhdGggPT09ICdzdHJpbmcnID8gby5wYXRoIDogJy8nKSwgZmllbGRzIH0gOiBudWxsO1xuICB9XG4gIGlmIChvLnQgIT09ICdwb3N0JyB8fCAhKFBPU1RfQUNUSU9OUyBhcyByZWFkb25seSBzdHJpbmdbXSkuaW5jbHVkZXMoby5hY3Rpb24pKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgaWQgPSB0ZXh0KG8uaWQsIDQwKTtcbiAgY29uc3QgdGl0bGUgPSB0ZXh0KG8udGl0bGUpO1xuICBpZiAoIWlkIHx8ICF0aXRsZSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IGV2OiBQb3N0RXZlbnQgPSB7IHQ6ICdwb3N0JywgdHMsIGRheTogby5kYXksIGRvbWFpbiwgcGF0aDogY2xlYW5QYXRoKHR5cGVvZiBvLnBhdGggPT09ICdzdHJpbmcnID8gby5wYXRoIDogJy8nKSwgYWN0aW9uOiBvLmFjdGlvbiwgaWQsIHRpdGxlIH07XG4gIGNvbnN0IHN1YiA9IHRleHQoby5zdWIsIDYwKTtcbiAgY29uc3QgYXV0aG9yID0gdGV4dChvLmF1dGhvciwgNjApO1xuICBjb25zdCBmbGFpciA9IHRleHQoby5mbGFpciwgODApO1xuICBjb25zdCBsaW5rRG9tYWluID0gdHlwZW9mIG8ubGlua0RvbWFpbiA9PT0gJ3N0cmluZycgPyBub3JtYWxpemVEb21haW4oby5saW5rRG9tYWluKSA6ICcnO1xuICBpZiAoc3ViKSBldi5zdWIgPSBzdWI7XG4gIGlmIChhdXRob3IpIGV2LmF1dGhvciA9IGF1dGhvcjtcbiAgaWYgKGZsYWlyKSBldi5mbGFpciA9IGZsYWlyO1xuICBpZiAoKFBPU1RfVFlQRVMgYXMgcmVhZG9ubHkgc3RyaW5nW10pLmluY2x1ZGVzKG8ucHR5cGUpKSBldi5wdHlwZSA9IG8ucHR5cGU7XG4gIGlmIChsaW5rRG9tYWluKSBldi5saW5rRG9tYWluID0gbGlua0RvbWFpbjtcbiAgaWYgKG8ubnNmdyA9PT0gdHJ1ZSkgZXYubnNmdyA9IHRydWU7XG4gIGNvbnN0IHNjb3JlID0gdHlwZW9mIG8uc2NvcmUgPT09ICdudW1iZXInICYmIE51bWJlci5pc0Zpbml0ZShvLnNjb3JlKSA/IE1hdGgucm91bmQoby5zY29yZSkgOiB1bmRlZmluZWQ7XG4gIGNvbnN0IGNvbW1lbnRzID0gY291bnQoby5jb21tZW50cyk7XG4gIGlmIChzY29yZSAhPT0gdW5kZWZpbmVkKSBldi5zY29yZSA9IHNjb3JlO1xuICBpZiAoY29tbWVudHMgIT09IHVuZGVmaW5lZCkgZXYuY29tbWVudHMgPSBjb21tZW50cztcbiAgcmV0dXJuIGV2O1xufVxuXG5leHBvcnQgY29uc3Qgc2VyaWFsaXplRXZlbnQgPSAoZTogVXNhZ2VFdmVudCk6IHN0cmluZyA9PiBKU09OLnN0cmluZ2lmeShlKTtcblxuLyoqIFBhcnNlcyBhIHdob2xlIGZpbGUncyB0ZXh0LCBza2lwcGluZyBibGFuayBhbmQgbWFsZm9ybWVkIGxpbmVzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlRXZlbnRzKHRleHRDb250ZW50OiBzdHJpbmcpOiBVc2FnZUV2ZW50W10ge1xuICBjb25zdCBvdXQ6IFVzYWdlRXZlbnRbXSA9IFtdO1xuICBmb3IgKGNvbnN0IGxpbmUgb2YgdGV4dENvbnRlbnQuc3BsaXQoJ1xcbicpKSB7XG4gICAgaWYgKCFsaW5lLnRyaW0oKSkgY29udGludWU7XG4gICAgY29uc3QgZXYgPSBwYXJzZUV2ZW50KGxpbmUpO1xuICAgIGlmIChldikgb3V0LnB1c2goZXYpO1xuICB9XG4gIHJldHVybiBvdXQ7XG59XG5cbmNvbnN0IHNpdGVzID0gKHY6IHVua25vd24pOiBzdHJpbmdbXSA9PiAoQXJyYXkuaXNBcnJheSh2KSA/IFsuLi5uZXcgU2V0KHYubWFwKChzKSA9PiAodHlwZW9mIHMgPT09ICdzdHJpbmcnID8gbm9ybWFsaXplRG9tYWluKHMpIDogJycpKS5maWx0ZXIoQm9vbGVhbikpXSA6IFtdKTtcblxuLyoqIFJlYWRzIGBfY29uZmlnLmpzb25gOyBhIG1pc3Npbmcgb3IgYnJva2VuIGZpbGUgZ2l2ZXMgdGhlIGRlZmF1bHRzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlQ29uZmlnKHJhdzogc3RyaW5nIHwgbnVsbCB8IHVuZGVmaW5lZCk6IFVzYWdlQ29uZmlnIHtcbiAgaWYgKCFyYXcpIHJldHVybiB7IC4uLkRFRkFVTFRfQ09ORklHLCBkZXRhaWxTaXRlczogWy4uLkRFRkFVTFRfQ09ORklHLmRldGFpbFNpdGVzXSB9O1xuICB0cnkge1xuICAgIGNvbnN0IG8gPSBKU09OLnBhcnNlKHJhdyk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHY6IDEsXG4gICAgICBwYXVzZWQ6IG8/LnBhdXNlZCA9PT0gdHJ1ZSxcbiAgICAgIGRldGFpbFNpdGVzOiBBcnJheS5pc0FycmF5KG8/LmRldGFpbFNpdGVzKSA/IHNpdGVzKG8uZGV0YWlsU2l0ZXMpIDogWy4uLkRFRkFVTFRfQ09ORklHLmRldGFpbFNpdGVzXSxcbiAgICAgIG5ldmVyU2l0ZXM6IHNpdGVzKG8/Lm5ldmVyU2l0ZXMpLFxuICAgICAgbGVhcm5TaXRlczogc2l0ZXMobz8ubGVhcm5TaXRlcyksXG4gICAgICBsZWFyblN0b3A6IHNpdGVzKG8/LmxlYXJuU3RvcCksXG4gICAgICB1cGRhdGVkOiBjb3VudChvPy51cGRhdGVkKSA/PyAwLFxuICAgIH07XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiB7IC4uLkRFRkFVTFRfQ09ORklHLCBkZXRhaWxTaXRlczogWy4uLkRFRkFVTFRfQ09ORklHLmRldGFpbFNpdGVzXSB9O1xuICB9XG59XG5cbmV4cG9ydCBjb25zdCBzZXJpYWxpemVDb25maWcgPSAoYzogVXNhZ2VDb25maWcpOiBzdHJpbmcgPT4gSlNPTi5zdHJpbmdpZnkoYywgbnVsbCwgMik7XG5cbi8qKiBXaGF0IGEgc2l0ZSBtYXkgcmVjb3JkIHVuZGVyIGEgY29uZmlnLiBgbm9uZWA6IG5vdGhpbmc7IGB0aW1lYDogZG9tYWluIGFuZCBhY3RpdmUgdGltZTsgYGRldGFpbGA6IGFsc28gcGF0aCBhbmQgcG9zdHMuICovXG5leHBvcnQgZnVuY3Rpb24gcmVjb3JkaW5nTGV2ZWwoY29uZmlnOiBVc2FnZUNvbmZpZywgZG9tYWluOiBzdHJpbmcpOiAnbm9uZScgfCAndGltZScgfCAnZGV0YWlsJyB7XG4gIGlmIChjb25maWcucGF1c2VkKSByZXR1cm4gJ25vbmUnO1xuICBjb25zdCBkID0gbm9ybWFsaXplRG9tYWluKGRvbWFpbik7XG4gIGlmICghZCB8fCBjb25maWcubmV2ZXJTaXRlcy5zb21lKChzKSA9PiBtYXRjaGVzU2l0ZShkLCBzKSkpIHJldHVybiAnbm9uZSc7XG4gIHJldHVybiBjb25maWcuZGV0YWlsU2l0ZXMuc29tZSgocykgPT4gbWF0Y2hlc1NpdGUoZCwgcykpID8gJ2RldGFpbCcgOiAndGltZSc7XG59XG4iLCAiLy8gVHVybnMgdGhlIGV4dGVuc2lvbidzIGV2ZW50cyBpbnRvIHdoYXQgdGhlIHZpZXdzIHNob3cuIFB1cmUgZnVuY3Rpb25zOiBubyB2YXVsdCwgbm8gRE9NLlxuaW1wb3J0IHsgbWF0Y2hlc1NpdGUsIHR5cGUgUG9zdEV2ZW50LCB0eXBlIFVzYWdlRXZlbnQgfSBmcm9tICdAaGVsZW5pdGUvdXNhZ2Utc2NoZW1hJztcblxuZXhwb3J0IHR5cGUgUmFuZ2VLZXkgPSAndG9kYXknIHwgJzdkJyB8ICczMGQnIHwgJ3F1YXJ0ZXInIHwgJ3llYXInIHwgJ2FsbCc7XG5leHBvcnQgY29uc3QgUkFOR0VfREFZUzogUmVjb3JkPFJhbmdlS2V5LCBudW1iZXI+ID0geyB0b2RheTogMSwgJzdkJzogNywgJzMwZCc6IDMwLCBxdWFydGVyOiA5MSwgeWVhcjogMzY1LCBhbGw6IDAgfTtcblxuLyoqIEEgc2l0ZSB1c2VkIG9uIGF0IGxlYXN0IHRoaXMgbWFueSBvZiB0aGUgbGFzdCA3IGRheXMgaXMgRGFpbHkuICovXG5leHBvcnQgY29uc3QgREFJTFlfREFZUyA9IDU7XG5cbmNvbnN0IHAyID0gKG46IG51bWJlcikgPT4gU3RyaW5nKG4pLnBhZFN0YXJ0KDIsICcwJyk7XG5leHBvcnQgY29uc3QgZGF5U3RyaW5nID0gKGQ6IERhdGUpOiBzdHJpbmcgPT4gYCR7ZC5nZXRGdWxsWWVhcigpfS0ke3AyKGQuZ2V0TW9udGgoKSArIDEpfS0ke3AyKGQuZ2V0RGF0ZSgpKX1gO1xuLyoqIFRoZSBkYXkgYG5gIGRheXMgYmVmb3JlIGB0b2RheWAgKFlZWVktTU0tREQpLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRheXNCZWZvcmUodG9kYXk6IHN0cmluZywgbjogbnVtYmVyKTogc3RyaW5nIHtcbiAgY29uc3QgW3ksIG0sIGRdID0gdG9kYXkuc3BsaXQoJy0nKS5tYXAoTnVtYmVyKTtcbiAgcmV0dXJuIGRheVN0cmluZyhuZXcgRGF0ZSh5LCBtIC0gMSwgZCAtIG4pKTtcbn1cbi8qKiBUaGUgZmlyc3QgZGF5IGEgcmFuZ2UgY292ZXJzLCBvciAnJyBmb3IgYWxsIHRpbWUuICovXG5leHBvcnQgY29uc3QgcmFuZ2VTdGFydCA9IChyYW5nZTogUmFuZ2VLZXksIHRvZGF5OiBzdHJpbmcpOiBzdHJpbmcgPT4gKFJBTkdFX0RBWVNbcmFuZ2VdID8gZGF5c0JlZm9yZSh0b2RheSwgUkFOR0VfREFZU1tyYW5nZV0gLSAxKSA6ICcnKTtcblxuZXhwb3J0IGludGVyZmFjZSBTaXRlU3VtbWFyeSB7XG4gIGRvbWFpbjogc3RyaW5nO1xuICBhY3RpdmVTZWNzOiBudW1iZXI7XG4gIGRheXNVc2VkOiBudW1iZXI7XG4gIHBvc3RzOiBudW1iZXI7XG4gIGRhaWx5OiBib29sZWFuO1xufVxuXG4vKiogU2l0ZXMgd2l0aCB0aW1lIGluIHRoZSByYW5nZSwgRGFpbHkgb25lcyBmaXJzdCwgdGhlbiBieSBhY3RpdmUgdGltZS4gRGFpbHkgbG9va3MgYXQgdGhlIGxhc3QgNyBkYXlzIHdoYXRldmVyIHRoZSByYW5nZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzdW1tYXJpemVTaXRlcyhldmVudHM6IFVzYWdlRXZlbnRbXSwgcmFuZ2U6IFJhbmdlS2V5LCB0b2RheTogc3RyaW5nKTogU2l0ZVN1bW1hcnlbXSB7XG4gIGNvbnN0IGZyb20gPSByYW5nZVN0YXJ0KHJhbmdlLCB0b2RheSk7XG4gIGNvbnN0IHdlZWtGcm9tID0gZGF5c0JlZm9yZSh0b2RheSwgNik7XG4gIGNvbnN0IGJ5ID0gbmV3IE1hcDxzdHJpbmcsIHsgc2VjczogbnVtYmVyOyBkYXlzOiBTZXQ8c3RyaW5nPjsgd2VlazogU2V0PHN0cmluZz47IHBvc3RzOiBTZXQ8c3RyaW5nPiB9PigpO1xuICBjb25zdCBnZXQgPSAoZDogc3RyaW5nKSA9PiB7XG4gICAgbGV0IHMgPSBieS5nZXQoZCk7XG4gICAgaWYgKCFzKSBieS5zZXQoZCwgKHMgPSB7IHNlY3M6IDAsIGRheXM6IG5ldyBTZXQoKSwgd2VlazogbmV3IFNldCgpLCBwb3N0czogbmV3IFNldCgpIH0pKTtcbiAgICByZXR1cm4gcztcbiAgfTtcbiAgZm9yIChjb25zdCBlIG9mIGV2ZW50cykge1xuICAgIGNvbnN0IHMgPSBnZXQoZS5kb21haW4pO1xuICAgIGlmIChlLmRheSA+PSB3ZWVrRnJvbSAmJiBlLmRheSA8PSB0b2RheSkgcy53ZWVrLmFkZChlLmRheSk7XG4gICAgaWYgKGUuZGF5IDwgZnJvbSB8fCBlLmRheSA+IHRvZGF5KSBjb250aW51ZTtcbiAgICBzLmRheXMuYWRkKGUuZGF5KTtcbiAgICBpZiAoZS50ID09PSAndGltZScpIHMuc2VjcyArPSBlLnNlY3M7XG4gICAgZWxzZSBzLnBvc3RzLmFkZChlLnQgPT09ICdwb3N0JyA/IGUuaWQgOiBgaSR7ZS50c30ke2UucGF0aH1gKTtcbiAgfVxuICByZXR1cm4gWy4uLmJ5LmVudHJpZXMoKV1cbiAgICAuZmlsdGVyKChbLCBzXSkgPT4gcy5kYXlzLnNpemUgPiAwKVxuICAgIC5tYXAoKFtkb21haW4sIHNdKSA9PiAoeyBkb21haW4sIGFjdGl2ZVNlY3M6IHMuc2VjcywgZGF5c1VzZWQ6IHMuZGF5cy5zaXplLCBwb3N0czogcy5wb3N0cy5zaXplLCBkYWlseTogcy53ZWVrLnNpemUgPj0gREFJTFlfREFZUyB9KSlcbiAgICAuc29ydCgoYSwgYikgPT4gTnVtYmVyKGIuZGFpbHkpIC0gTnVtYmVyKGEuZGFpbHkpIHx8IGIuYWN0aXZlU2VjcyAtIGEuYWN0aXZlU2VjcyB8fCBhLmRvbWFpbi5sb2NhbGVDb21wYXJlKGIuZG9tYWluKSk7XG59XG5cbmV4cG9ydCB0eXBlIEFjdGlvbkZpbHRlciA9ICdhbGwnIHwgJ29wZW4nIHwgJ2xpa2VkJyB8ICdkaXNsaWtlZCcgfCAnc2F2ZWQnO1xuZXhwb3J0IGludGVyZmFjZSBGaWx0ZXJzIHtcbiAgcmFuZ2U6IFJhbmdlS2V5O1xuICBzdWI6IHN0cmluZztcbiAgYWN0aW9uOiBBY3Rpb25GaWx0ZXI7XG59XG5leHBvcnQgY29uc3QgREVGQVVMVF9GSUxURVJTOiBGaWx0ZXJzID0geyByYW5nZTogJzMwZCcsIHN1YjogJycsIGFjdGlvbjogJ2FsbCcgfTtcblxuZXhwb3J0IGNvbnN0IGlzUG9zdCA9IChlOiBVc2FnZUV2ZW50KTogZSBpcyBQb3N0RXZlbnQgPT4gZS50ID09PSAncG9zdCc7XG5cbi8qKiBUaGUgbGFzdCB2b3RlIG9yIHNhdmUgdGhlIHVzZXIgbGVmdCBvbiBlYWNoIHBvc3QgZGVjaWRlcyBpZiBpdCBpcyBsaWtlZCwgZGlzbGlrZWQgb3Igc2F2ZWQgdG9kYXkuICovXG5leHBvcnQgZnVuY3Rpb24gcG9zdFN0YXRlcyhwb3N0czogUG9zdEV2ZW50W10pOiBNYXA8c3RyaW5nLCB7IHZvdGU6ICd1cCcgfCAnZG93bicgfCBudWxsOyBzYXZlZDogYm9vbGVhbiB9PiB7XG4gIGNvbnN0IHN0YXRlcyA9IG5ldyBNYXA8c3RyaW5nLCB7IHZvdGU6ICd1cCcgfCAnZG93bicgfCBudWxsOyBzYXZlZDogYm9vbGVhbiB9PigpO1xuICBmb3IgKGNvbnN0IGUgb2YgWy4uLnBvc3RzXS5zb3J0KChhLCBiKSA9PiBhLnRzIC0gYi50cykpIHtcbiAgICBjb25zdCBzID0gc3RhdGVzLmdldChlLmlkKSA/PyB7IHZvdGU6IG51bGwsIHNhdmVkOiBmYWxzZSB9O1xuICAgIGlmIChlLmFjdGlvbiA9PT0gJ3Vwdm90ZScpIHMudm90ZSA9ICd1cCc7XG4gICAgZWxzZSBpZiAoZS5hY3Rpb24gPT09ICdkb3dudm90ZScpIHMudm90ZSA9ICdkb3duJztcbiAgICBlbHNlIGlmIChlLmFjdGlvbiA9PT0gJ3Vudm90ZScpIHMudm90ZSA9IG51bGw7XG4gICAgZWxzZSBpZiAoZS5hY3Rpb24gPT09ICdzYXZlJykgcy5zYXZlZCA9IHRydWU7XG4gICAgZWxzZSBpZiAoZS5hY3Rpb24gPT09ICd1bnNhdmUnKSBzLnNhdmVkID0gZmFsc2U7XG4gICAgc3RhdGVzLnNldChlLmlkLCBzKTtcbiAgfVxuICByZXR1cm4gc3RhdGVzO1xufVxuXG4vKiogUG9zdCBldmVudHMgZm9yIG9uZSBzaXRlIChhbmQgaXRzIHN1Yi1kb21haW5zKSBpbnNpZGUgYSByYW5nZSwgbmFycm93ZWQgYnkgdGhlIGZpbHRlcnMuIE5ld2VzdCBmaXJzdC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBmaWx0ZXJQb3N0cyhldmVudHM6IFVzYWdlRXZlbnRbXSwgZG9tYWluOiBzdHJpbmcgfCBudWxsLCBmOiBGaWx0ZXJzLCB0b2RheTogc3RyaW5nKTogUG9zdEV2ZW50W10ge1xuICBjb25zdCBmcm9tID0gcmFuZ2VTdGFydChmLnJhbmdlLCB0b2RheSk7XG4gIGNvbnN0IGFsbCA9IGV2ZW50cy5maWx0ZXIoaXNQb3N0KS5maWx0ZXIoKGUpID0+ICghZG9tYWluIHx8IG1hdGNoZXNTaXRlKGUuZG9tYWluLCBkb21haW4pKSAmJiBlLmRheSA8PSB0b2RheSk7XG4gIC8vIFN0YXRlcyBjb21lIGZyb20gdGhlIHdob2xlIGhpc3Rvcnk6IGEgcG9zdCB2b3RlZCBsYXN0IG1vbnRoIGFuZCBzdGlsbCBsaWtlZCBpcyBsaWtlZCBub3cuXG4gIGNvbnN0IHN0YXRlcyA9IHBvc3RTdGF0ZXMoYWxsKTtcbiAgY29uc3Qga2VlcCA9IGFsbC5maWx0ZXIoKGUpID0+IHtcbiAgICBpZiAoZS5kYXkgPCBmcm9tKSByZXR1cm4gZmFsc2U7XG4gICAgaWYgKGYuc3ViICYmIGUuc3ViICE9PSBmLnN1YikgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IHN0ID0gc3RhdGVzLmdldChlLmlkKTtcbiAgICBpZiAoZi5hY3Rpb24gPT09ICdvcGVuJykgcmV0dXJuIGUuYWN0aW9uID09PSAnb3Blbic7XG4gICAgaWYgKGYuYWN0aW9uID09PSAnbGlrZWQnKSByZXR1cm4gc3Q/LnZvdGUgPT09ICd1cCcgJiYgZS5hY3Rpb24gPT09ICd1cHZvdGUnO1xuICAgIGlmIChmLmFjdGlvbiA9PT0gJ2Rpc2xpa2VkJykgcmV0dXJuIHN0Py52b3RlID09PSAnZG93bicgJiYgZS5hY3Rpb24gPT09ICdkb3dudm90ZSc7XG4gICAgaWYgKGYuYWN0aW9uID09PSAnc2F2ZWQnKSByZXR1cm4gc3Q/LnNhdmVkID09PSB0cnVlICYmIGUuYWN0aW9uID09PSAnc2F2ZSc7XG4gICAgcmV0dXJuIHRydWU7XG4gIH0pO1xuICByZXR1cm4ga2VlcC5zb3J0KChhLCBiKSA9PiBiLnRzIC0gYS50cyk7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgSW5zaWdodHMge1xuICBvcGVuZWQ6IG51bWJlcjtcbiAgbGlrZWQ6IG51bWJlcjtcbiAgZGlzbGlrZWQ6IG51bWJlcjtcbiAgc2F2ZWQ6IG51bWJlcjtcbiAgLyoqIE9uZSBlbnRyeSBwZXIgbW9udGggaW4gdGhlIHJhbmdlLCBvbGRlc3QgZmlyc3Q6IFtZWVlZLU1NLCBsaWtlcyBtYWRlIHRoYXQgbW9udGhdLiAqL1xuICBsaWtlZFBlck1vbnRoOiBbc3RyaW5nLCBudW1iZXJdW107XG4gIHRvcFN1YnM6IFtzdHJpbmcsIG51bWJlcl1bXTtcbiAgdG9wRG9tYWluczogW3N0cmluZywgbnVtYmVyXVtdO1xufVxuXG5jb25zdCBtb250aHNCZXR3ZWVuID0gKGZyb206IHN0cmluZywgdG86IHN0cmluZyk6IHN0cmluZ1tdID0+IHtcbiAgY29uc3Qgb3V0OiBzdHJpbmdbXSA9IFtdO1xuICBsZXQgW3ksIG1dID0gZnJvbS5zbGljZSgwLCA3KS5zcGxpdCgnLScpLm1hcChOdW1iZXIpO1xuICBjb25zdCBbdHksIHRtXSA9IHRvLnNsaWNlKDAsIDcpLnNwbGl0KCctJykubWFwKE51bWJlcik7XG4gIHdoaWxlICh5IDwgdHkgfHwgKHkgPT09IHR5ICYmIG0gPD0gdG0pKSB7XG4gICAgb3V0LnB1c2goYCR7eX0tJHtwMihtKX1gKTtcbiAgICBpZiAoKyttID4gMTIpIChtID0gMSksIHkrKztcbiAgfVxuICByZXR1cm4gb3V0O1xufTtcblxuLyoqIENvdW50cyBvdmVyIGRpc3RpbmN0IHBvc3RzOiBhIHBvc3Qgb3BlbmVkIHRlbiB0aW1lcyBpcyBvcGVuZWQgb25jZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpbnNpZ2h0cyhldmVudHM6IFVzYWdlRXZlbnRbXSwgZG9tYWluOiBzdHJpbmcgfCBudWxsLCBmOiBGaWx0ZXJzLCB0b2RheTogc3RyaW5nKTogSW5zaWdodHMge1xuICBjb25zdCBwb3N0cyA9IGZpbHRlclBvc3RzKGV2ZW50cywgZG9tYWluLCB7IC4uLmYsIGFjdGlvbjogJ2FsbCcgfSwgdG9kYXkpO1xuICBjb25zdCBzdGF0ZXMgPSBwb3N0U3RhdGVzKGZpbHRlclBvc3RzKGV2ZW50cywgZG9tYWluLCB7IC4uLmYsIHJhbmdlOiAnYWxsJywgYWN0aW9uOiAnYWxsJyB9LCB0b2RheSkpO1xuICBjb25zdCBvcGVuZWQgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgbGlrZWQgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgZGlzbGlrZWQgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3Qgc2F2ZWQgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVyTW9udGggPSBuZXcgTWFwPHN0cmluZywgU2V0PHN0cmluZz4+KCk7XG4gIGNvbnN0IHN1YnMgPSBuZXcgTWFwPHN0cmluZywgU2V0PHN0cmluZz4+KCk7XG4gIGNvbnN0IGRvbXMgPSBuZXcgTWFwPHN0cmluZywgU2V0PHN0cmluZz4+KCk7XG4gIGNvbnN0IGFkZCA9IChtOiBNYXA8c3RyaW5nLCBTZXQ8c3RyaW5nPj4sIGs6IHN0cmluZyB8IHVuZGVmaW5lZCwgaWQ6IHN0cmluZykgPT4ge1xuICAgIGlmICghaykgcmV0dXJuO1xuICAgIChtLmdldChrKSA/PyBtLnNldChrLCBuZXcgU2V0KCkpLmdldChrKSEpLmFkZChpZCk7XG4gIH07XG4gIGZvciAoY29uc3QgZSBvZiBwb3N0cykge1xuICAgIGNvbnN0IHN0ID0gc3RhdGVzLmdldChlLmlkKTtcbiAgICBpZiAoZS5hY3Rpb24gPT09ICdvcGVuJykgb3BlbmVkLmFkZChlLmlkKTtcbiAgICBpZiAoZS5hY3Rpb24gPT09ICd1cHZvdGUnICYmIHN0Py52b3RlID09PSAndXAnKSAobGlrZWQuYWRkKGUuaWQpLCBhZGQocGVyTW9udGgsIGUuZGF5LnNsaWNlKDAsIDcpLCBlLmlkKSk7XG4gICAgaWYgKGUuYWN0aW9uID09PSAnZG93bnZvdGUnICYmIHN0Py52b3RlID09PSAnZG93bicpIGRpc2xpa2VkLmFkZChlLmlkKTtcbiAgICBpZiAoZS5hY3Rpb24gPT09ICdzYXZlJyAmJiBzdD8uc2F2ZWQpIHNhdmVkLmFkZChlLmlkKTtcbiAgICBhZGQoc3VicywgZS5zdWIsIGUuaWQpO1xuICAgIGFkZChkb21zLCBlLmxpbmtEb21haW4sIGUuaWQpO1xuICB9XG4gIGNvbnN0IHJhbmsgPSAobTogTWFwPHN0cmluZywgU2V0PHN0cmluZz4+KTogW3N0cmluZywgbnVtYmVyXVtdID0+XG4gICAgWy4uLm0uZW50cmllcygpXS5tYXAoKFtrLCB2XSkgPT4gW2ssIHYuc2l6ZV0gYXMgW3N0cmluZywgbnVtYmVyXSkuc29ydCgoYSwgYikgPT4gYlsxXSAtIGFbMV0gfHwgYVswXS5sb2NhbGVDb21wYXJlKGJbMF0pKS5zbGljZSgwLCA4KTtcbiAgY29uc3QgZnJvbSA9IHJhbmdlU3RhcnQoZi5yYW5nZSwgdG9kYXkpIHx8IFsuLi5wZXJNb250aC5rZXlzKCldLnNvcnQoKVswXSB8fCB0b2RheTtcbiAgY29uc3QgbW9udGhzID0gbW9udGhzQmV0d2Vlbihmcm9tLCB0b2RheSkuc2xpY2UoLTEyKTtcbiAgcmV0dXJuIHtcbiAgICBvcGVuZWQ6IG9wZW5lZC5zaXplLFxuICAgIGxpa2VkOiBsaWtlZC5zaXplLFxuICAgIGRpc2xpa2VkOiBkaXNsaWtlZC5zaXplLFxuICAgIHNhdmVkOiBzYXZlZC5zaXplLFxuICAgIGxpa2VkUGVyTW9udGg6IG1vbnRocy5tYXAoKG0pID0+IFttLCBwZXJNb250aC5nZXQobSk/LnNpemUgPz8gMF0pLFxuICAgIHRvcFN1YnM6IHJhbmsoc3VicyksXG4gICAgdG9wRG9tYWluczogcmFuayhkb21zKSxcbiAgfTtcbn1cblxuLyoqIFN1YnJlZGRpdHMgc2VlbiBpbiB0aGUgZXZlbnRzLCBtb3N0IHVzZWQgZmlyc3QuICovXG5leHBvcnQgZnVuY3Rpb24gc3Vic09mKGV2ZW50czogVXNhZ2VFdmVudFtdLCBkb21haW46IHN0cmluZyB8IG51bGwpOiBzdHJpbmdbXSB7XG4gIGNvbnN0IG4gPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuICBmb3IgKGNvbnN0IGUgb2YgZXZlbnRzKSBpZiAoaXNQb3N0KGUpICYmIGUuc3ViICYmICghZG9tYWluIHx8IG1hdGNoZXNTaXRlKGUuZG9tYWluLCBkb21haW4pKSkgbi5zZXQoZS5zdWIsIChuLmdldChlLnN1YikgPz8gMCkgKyAxKTtcbiAgcmV0dXJuIFsuLi5uLmVudHJpZXMoKV0uc29ydCgoYSwgYikgPT4gYlsxXSAtIGFbMV0gfHwgYVswXS5sb2NhbGVDb21wYXJlKGJbMF0pKS5tYXAoKFtrXSkgPT4gayk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmb3JtYXREdXJhdGlvbihzZWNzOiBudW1iZXIpOiBzdHJpbmcge1xuICBpZiAoc2VjcyA8IDYwKSByZXR1cm4gYCR7TWF0aC5yb3VuZChzZWNzKX1zYDtcbiAgY29uc3QgbSA9IE1hdGguZmxvb3Ioc2VjcyAvIDYwKTtcbiAgaWYgKG0gPCA2MCkgcmV0dXJuIGAke219bWA7XG4gIGNvbnN0IGggPSBNYXRoLmZsb29yKG0gLyA2MCk7XG4gIHJldHVybiBtICUgNjAgPyBgJHtofWggJHttICUgNjB9bWAgOiBgJHtofWhgO1xufVxuXG4iLCAiLy8gWWVhciBpbiByZXZpZXc6IGEgbWFya2Rvd24gbm90ZSBhbmQgYSBDU1Ygb2YgdGhlIGZpbHRlcmVkIHBvc3RzLCB3cml0dGVuIGludG8gdGhlIHZhdWx0LlxuaW1wb3J0IHR5cGUgeyBQb3N0RXZlbnQgfSBmcm9tICdAaGVsZW5pdGUvdXNhZ2Utc2NoZW1hJztcbmltcG9ydCB7IHBvc3RTdGF0ZXMsIHR5cGUgSW5zaWdodHMgfSBmcm9tICcuL2FnZ3JlZ2F0ZSc7XG5cbmNvbnN0IGNzdkNlbGwgPSAodjogdW5rbm93bik6IHN0cmluZyA9PiB7XG4gIGNvbnN0IHMgPSB2ID09PSB1bmRlZmluZWQgfHwgdiA9PT0gbnVsbCA/ICcnIDogU3RyaW5nKHYpO1xuICByZXR1cm4gL1tcIixcXG5dLy50ZXN0KHMpID8gYFwiJHtzLnJlcGxhY2UoL1wiL2csICdcIlwiJyl9XCJgIDogcztcbn07XG5cbmNvbnN0IENPTFVNTlMgPSBbJ2RheScsICd0aW1lJywgJ2FjdGlvbicsICdzdWJyZWRkaXQnLCAndGl0bGUnLCAnYXV0aG9yJywgJ2ZsYWlyJywgJ3R5cGUnLCAnbGlua19kb21haW4nLCAnbnNmdycsICdzY29yZScsICdjb21tZW50cycsICdwb3N0X2lkJywgJ3BhdGgnXSBhcyBjb25zdDtcblxuZXhwb3J0IGZ1bmN0aW9uIHRvQ3N2KHBvc3RzOiBQb3N0RXZlbnRbXSk6IHN0cmluZyB7XG4gIGNvbnN0IHJvd3MgPSBwb3N0cy5tYXAoKGUpID0+XG4gICAgW2UuZGF5LCBuZXcgRGF0ZShlLnRzKS50b0lTT1N0cmluZygpLCBlLmFjdGlvbiwgZS5zdWIsIGUudGl0bGUsIGUuYXV0aG9yLCBlLmZsYWlyLCBlLnB0eXBlLCBlLmxpbmtEb21haW4sIGUubnNmdyA/ICd0cnVlJyA6ICcnLCBlLnNjb3JlLCBlLmNvbW1lbnRzLCBlLmlkLCBlLnBhdGhdLm1hcChjc3ZDZWxsKS5qb2luKCcsJyksXG4gICk7XG4gIHJldHVybiBbQ09MVU1OUy5qb2luKCcsJyksIC4uLnJvd3NdLmpvaW4oJ1xcbicpICsgJ1xcbic7XG59XG5cbmNvbnN0IGxpbmsgPSAoZTogUG9zdEV2ZW50KSA9PiBgJHtlLnRpdGxlLnJlcGxhY2UoL1tbXFxdfF0vZywgJyAnKX0ke2Uuc3ViID8gYCAoci8ke2Uuc3VifSlgIDogJyd9YDtcblxuLyoqIFRoZSBub3RlIGJvZHkuIGBsYWJlbGAgbmFtZXMgdGhlIHBlcmlvZCwgZm9yIGV4YW1wbGUgXCIyMDI2XCIuICovXG5leHBvcnQgZnVuY3Rpb24geWVhckluUmV2aWV3KGxhYmVsOiBzdHJpbmcsIHBvc3RzOiBQb3N0RXZlbnRbXSwgaTogSW5zaWdodHMpOiBzdHJpbmcge1xuICBjb25zdCBzdGF0ZXMgPSBwb3N0U3RhdGVzKHBvc3RzKTtcbiAgY29uc3Qgc2VlbiA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBsaWtlZFBvc3RzID0gcG9zdHNcbiAgICAuZmlsdGVyKChlKSA9PiBlLmFjdGlvbiA9PT0gJ3Vwdm90ZScgJiYgc3RhdGVzLmdldChlLmlkKT8udm90ZSA9PT0gJ3VwJyAmJiAhc2Vlbi5oYXMoZS5pZCkgJiYgc2Vlbi5hZGQoZS5pZCkpXG4gICAgLnNvcnQoKGEsIGIpID0+IChiLnNjb3JlID8/IDApIC0gKGEuc2NvcmUgPz8gMCkpXG4gICAgLnNsaWNlKDAsIDI1KTtcbiAgY29uc3QgbGluZXMgPSBbXG4gICAgYCMgWWVhciBpbiByZXZpZXcgJHtsYWJlbH1gLFxuICAgICcnLFxuICAgIGBXcml0dGVuIGZyb20gdGhlIFdlYnNpdGUgVXNhZ2UgZm9sZGVyLiBOb3RoaW5nIGhlcmUgbGVmdCB5b3VyIGNvbXB1dGVyLmAsXG4gICAgJycsXG4gICAgJyMjIENvdW50cycsXG4gICAgJycsXG4gICAgYC0gT3BlbmVkOiAke2kub3BlbmVkfWAsXG4gICAgYC0gTGlrZWQ6ICR7aS5saWtlZH1gLFxuICAgIGAtIERpc2xpa2VkOiAke2kuZGlzbGlrZWR9YCxcbiAgICBgLSBTYXZlZDogJHtpLnNhdmVkfWAsXG4gICAgJycsXG4gICAgJyMjIExpa2VkIHBlciBtb250aCcsXG4gICAgJycsXG4gICAgLi4uaS5saWtlZFBlck1vbnRoLm1hcCgoW20sIG5dKSA9PiBgLSAke219OiAke259YCksXG4gICAgJycsXG4gICAgJyMjIFRvcCBzdWJyZWRkaXRzJyxcbiAgICAnJyxcbiAgICAuLi4oaS50b3BTdWJzLmxlbmd0aCA/IGkudG9wU3Vicy5tYXAoKFtzLCBuXSkgPT4gYC0gci8ke3N9OiAke259YCkgOiBbJy0gTm9uZSB5ZXQnXSksXG4gICAgJycsXG4gICAgJyMjIFRvcCBsaW5rIGRvbWFpbnMnLFxuICAgICcnLFxuICAgIC4uLihpLnRvcERvbWFpbnMubGVuZ3RoID8gaS50b3BEb21haW5zLm1hcCgoW2QsIG5dKSA9PiBgLSAke2R9OiAke259YCkgOiBbJy0gTm9uZSB5ZXQnXSksXG4gICAgJycsXG4gICAgJyMjIFBvc3RzIHlvdSBsaWtlZCcsXG4gICAgJycsXG4gICAgLi4uKGxpa2VkUG9zdHMubGVuZ3RoID8gbGlrZWRQb3N0cy5tYXAoKGUpID0+IGAtICR7bGluayhlKX0ke2Uuc2NvcmUgIT09IHVuZGVmaW5lZCA/IGAsICR7ZS5zY29yZX0gcG9pbnRzYCA6ICcnfWApIDogWyctIE5vbmUgeWV0J10pLFxuICAgICcnLFxuICBdO1xuICByZXR1cm4gbGluZXMuam9pbignXFxuJyk7XG59XG4iLCAiLy8gU2V0dGluZ3MgdGFiOiByZWNvcmRpbmcgY29udHJvbHMgKHdyaXR0ZW4gdG8gX2NvbmZpZy5qc29uIGZvciB0aGUgZXh0ZW5zaW9uKSwgZGF0YSBkZWxldGlvbiwgYW5kIHRoZSBzZXR1cCBzdGVwcy5cbmltcG9ydCB7IFBsdWdpblNldHRpbmdUYWIsIHR5cGUgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBub3JtYWxpemVEb21haW4gfSBmcm9tICdAaGVsZW5pdGUvdXNhZ2Utc2NoZW1hJztcbmltcG9ydCB0eXBlIFdlYnNpdGVVc2FnZVBsdWdpbiBmcm9tICcuL21haW4nO1xuXG5leHBvcnQgY29uc3QgUkVUQUlOX09QVElPTlM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7ICcwJzogJ05ldmVyJywgJzkwJzogJzkwIGRheXMnLCAnMTgwJzogJzE4MCBkYXlzJywgJzM2NSc6ICcxIHllYXInIH07XG5cbmV4cG9ydCBjbGFzcyBVc2FnZVNldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHByaXZhdGUgcGx1Z2luOiBXZWJzaXRlVXNhZ2VQbHVnaW4pIHtcbiAgICBzdXBlcihhcHAsIHBsdWdpbik7XG4gIH1cblxuICBkaXNwbGF5KCk6IHZvaWQge1xuICAgIHZvaWQgdGhpcy5kcmF3KCk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGRyYXcoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZWwgPSB0aGlzLmNvbnRhaW5lckVsO1xuICAgIGNvbnN0IGNvbmZpZyA9IGF3YWl0IHRoaXMucGx1Z2luLnN0b3JlKCkubG9hZENvbmZpZygpO1xuICAgIGNvbnN0IHRvcCA9IGVsLnNjcm9sbFRvcDtcbiAgICBlbC5lbXB0eSgpO1xuICAgIGNvbnN0IHNhdmUgPSBhc3luYyAocGF0Y2g6IFBhcnRpYWw8dHlwZW9mIGNvbmZpZz4pID0+IHtcbiAgICAgIGF3YWl0IHRoaXMucGx1Z2luLnN0b3JlKCkuc2F2ZUNvbmZpZyh7IC4uLmNvbmZpZywgLi4ucGF0Y2ggfSk7XG4gICAgICBhd2FpdCB0aGlzLmRyYXcoKTtcbiAgICB9O1xuXG4gICAgY29uc3QgcmVjID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1JlY29yZGluZycpO1xuICAgIG5ldyB1aS5zZXR0aW5ncy5yb3cocmVjKS5zZXROYW1lKCdQYXVzZSByZWNvcmRpbmcnKS5zZXREZXNjKCdOb3RoaW5nIGlzIHdyaXR0ZW4gd2hpbGUgcGF1c2VkLicpLmFkZFRvZ2dsZSgodCkgPT4gdC5zZXRWYWx1ZShjb25maWcucGF1c2VkKS5vbkNoYW5nZSgodikgPT4gdm9pZCBzYXZlKHsgcGF1c2VkOiB2IH0pKSk7XG4gICAgdGhpcy5zaXRlTGlzdChyZWMsICdLZWVwIHBhdGggYW5kIHRpdGxlIGZvcicsICdPdGhlciBzaXRlcyByZWNvcmQgb25seSB0aGUgZG9tYWluIGFuZCBhY3RpdmUgdGltZS4nLCBjb25maWcuZGV0YWlsU2l0ZXMsIChsaXN0KSA9PiBzYXZlKHsgZGV0YWlsU2l0ZXM6IGxpc3QgfSkpO1xuICAgIHRoaXMuc2l0ZUxpc3QocmVjLCAnTmV2ZXIgcmVjb3JkJywgJ1RoZXNlIHNpdGVzIHdyaXRlIG5vdGhpbmcsIG5vdCBldmVuIGEgZG9tYWluLicsIGNvbmZpZy5uZXZlclNpdGVzLCAobGlzdCkgPT4gc2F2ZSh7IG5ldmVyU2l0ZXM6IGxpc3QgfSkpO1xuXG4gICAgY29uc3QgZGF0YSA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdEYXRhJyk7XG4gICAgbmV3IHVpLnNldHRpbmdzLnJvdyhkYXRhKVxuICAgICAgLnNldE5hbWUoJ0RlbGV0ZSBvbGRlciB0aGFuJylcbiAgICAgIC5zZXREZXNjKCdDaGVja2VkIGVhY2ggdGltZSBIZWxlbml0ZSBzdGFydHMuIE5ldmVyIGtlZXBzIGV2ZXJ5dGhpbmcuJylcbiAgICAgIC5hZGREcm9wZG93bigoZCkgPT4gZC5hZGRPcHRpb25zKFJFVEFJTl9PUFRJT05TKS5zZXRWYWx1ZShTdHJpbmcodGhpcy5wbHVnaW4uc2V0dGluZ3MucmV0YWluRGF5cykpLm9uQ2hhbmdlKCh2KSA9PiB2b2lkIHRoaXMucGx1Z2luLnNldFJldGFpbkRheXMoTnVtYmVyKHYpKSkpO1xuICAgIGNvbnN0IGRlbCA9IG5ldyB1aS5zZXR0aW5ncy5yb3coZGF0YSkuc2V0TmFtZSgnRGVsZXRlIGFsbCB1c2FnZSBkYXRhJykuc2V0RGVzYygnUmVtb3ZlcyBldmVyeSByZWNvcmRlZCBldmVudCBmcm9tIHRoZSBmaWxlcyBpbiB0aGUgZm9sZGVyLicpO1xuICAgIHVpLmJ1dHRvbihkZWwuY29udHJvbEVsLCB7IHRleHQ6ICdEZWxldGVcdTIwMjYnLCB2YXJpYW50OiAnZGFuZ2VyJywgb25DbGljazogKCkgPT4gdGhpcy5kZWxldGVBbGwoKSB9KTtcblxuICAgIGNvbnN0IHNldHVwID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1NldCB1cCB0aGUgZXh0ZW5zaW9uJyk7XG4gICAgZm9yIChjb25zdCBbaSwgc3RlcF0gb2YgWydJbnN0YWxsIHRoZSBIZWxlbml0ZSB1c2FnZSB0cmFja2VyIGV4dGVuc2lvbiBpbiBDaHJvbWUgKGxvYWQgaXQgdW5wYWNrZWQgZnJvbSBicm93c2VyLWV4dGVuc2lvbnMvdXNhZ2UtdHJhY2tlci9kaXN0KS4nLCAnT3BlbiBpdHMgb3B0aW9ucyBhbmQgcGljayB0aGlzIHByb2plY3RcXCdzIFx1MjAxQ1dlYnNpdGUgVXNhZ2VcdTIwMUQgZm9sZGVyIHdoZW4gQ2hyb21lIGFza3MuJywgJ0Jyb3dzZSBhcyB1c3VhbC4gVGhpcyBwYWdlIGFuZCB0aGUgV2Vic2l0ZSB1c2FnZSB2aWV3IGZpbGwgaW4gYXMgZXZlbnRzIGFyZSB3cml0dGVuLiddLmVudHJpZXMoKSkge1xuICAgICAgbmV3IHVpLnNldHRpbmdzLnJvdyhzZXR1cCkuc2V0TmFtZShgJHtpICsgMX0uICR7c3RlcH1gKTtcbiAgICB9XG4gICAgZWwuc2Nyb2xsVG9wID0gdG9wO1xuICB9XG5cbiAgLyoqIEEgcm93IGxpc3Rpbmcgc2l0ZXMgYXMgcmVtb3ZhYmxlIGNoaXBzLCB3aXRoIGEgdGV4dCBib3ggdG8gYWRkIG9uZS4gKi9cbiAgcHJpdmF0ZSBzaXRlTGlzdChwYXJlbnQ6IEhUTUxFbGVtZW50LCBuYW1lOiBzdHJpbmcsIGRlc2M6IHN0cmluZywgc2l0ZXM6IHN0cmluZ1tdLCBzYXZlOiAobGlzdDogc3RyaW5nW10pID0+IFByb21pc2U8dm9pZD4pOiB2b2lkIHtcbiAgICBjb25zdCByb3cgPSBuZXcgdWkuc2V0dGluZ3Mucm93KHBhcmVudCkuc2V0TmFtZShuYW1lKS5zZXREZXNjKGRlc2MpO1xuICAgIGNvbnN0IGNoaXBzID0gcm93LmNvbnRyb2xFbC5jcmVhdGVEaXYoeyBjbHM6ICd3ZWJzaXRlLXVzYWdlLWZpbHRlcnMnIH0pO1xuICAgIGZvciAoY29uc3QgcyBvZiBzaXRlcykgdWkuY2hpcChjaGlwcywgcywgeyBvblJlbW92ZTogKCkgPT4gdm9pZCBzYXZlKHNpdGVzLmZpbHRlcigoeCkgPT4geCAhPT0gcykpIH0pO1xuICAgIHJvdy5hZGRUZXh0KCh0KSA9PiB7XG4gICAgICB0LnNldFBsYWNlaG9sZGVyKCdleGFtcGxlLmNvbScpO1xuICAgICAgdC5pbnB1dEVsLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZTogS2V5Ym9hcmRFdmVudCkgPT4ge1xuICAgICAgICBpZiAoZS5rZXkgIT09ICdFbnRlcicpIHJldHVybjtcbiAgICAgICAgY29uc3QgZCA9IG5vcm1hbGl6ZURvbWFpbih0LmdldFZhbHVlKCkpO1xuICAgICAgICBpZiAoZCAmJiAhc2l0ZXMuaW5jbHVkZXMoZCkpIHZvaWQgc2F2ZShbLi4uc2l0ZXMsIGRdKTtcbiAgICAgICAgZWxzZSB1aS5ub3RpY2UoJ0VudGVyIGEgc2l0ZSBzdWNoIGFzIGV4YW1wbGUuY29tLicsIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgICAgIH0pO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBkZWxldGVBbGwoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3Qgb2sgPSBhd2FpdCB1aS5jb25maXJtKHRoaXMuYXBwLCB7IHRpdGxlOiAnRGVsZXRlIGFsbCB1c2FnZSBkYXRhJywgbWVzc2FnZTogJ0RlbGV0ZSBldmVyeSByZWNvcmRlZCBldmVudD8gVGhpcyBjYW5ub3QgYmUgdW5kb25lLicsIGFjdGlvbjogJ0RlbGV0ZScsIGRhbmdlcjogdHJ1ZSB9KTtcbiAgICBpZiAoIW9rKSByZXR1cm47XG4gICAgY29uc3QgbiA9IGF3YWl0IHRoaXMucGx1Z2luLnN0b3JlKCkuZGVsZXRlQWxsKCk7XG4gICAgdWkubm90aWNlKGBEZWxldGVkICR7bn0gZXZlbnRzLmApO1xuICB9XG59XG4iLCAiLy8gUmVhZHMgYW5kIGRlbGV0ZXMgdGhlIGV4dGVuc2lvbidzIGZpbGVzIGluIHRoZSB2YXVsdCBmb2xkZXIuIFRoZSBmaWxlcyBhcmUgdGhlIHN0b3JlOyBub3RoaW5nIGlzIGNhY2hlZCBvbiBkaXNrLlxuaW1wb3J0IHsgQ09ORklHX0ZJTEUsIFVTQUdFX0ZPTERFUiwgZGF5T2ZGaWxlLCBtYXRjaGVzU2l0ZSwgcGFyc2VDb25maWcsIHBhcnNlRXZlbnQsIHBhcnNlRXZlbnRzLCBzZXJpYWxpemVDb25maWcsIHR5cGUgVXNhZ2VDb25maWcsIHR5cGUgVXNhZ2VFdmVudCB9IGZyb20gJ0BoZWxlbml0ZS91c2FnZS1zY2hlbWEnO1xuXG4vKiogVGhlIHBhcnQgb2YgdGhlIHZhdWx0IGFkYXB0ZXIgdGhpcyBzdG9yZSB1c2VzIChPYnNpZGlhbidzIERhdGFBZGFwdGVyIGhhcyBhbGwgb2YgaXQpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBGaWxlQWRhcHRlciB7XG4gIGV4aXN0cyhwYXRoOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+O1xuICBsaXN0KHBhdGg6IHN0cmluZyk6IFByb21pc2U8eyBmaWxlczogc3RyaW5nW107IGZvbGRlcnM6IHN0cmluZ1tdIH0+O1xuICByZWFkKHBhdGg6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nPjtcbiAgd3JpdGUocGF0aDogc3RyaW5nLCBkYXRhOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICByZW1vdmUocGF0aDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgbWtkaXIocGF0aDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBMb2FkZWQge1xuICBldmVudHM6IFVzYWdlRXZlbnRbXTtcbiAgY29uZmlnOiBVc2FnZUNvbmZpZztcbiAgLyoqIEZhbHNlIHVudGlsIHRoZSBleHRlbnNpb24gaGFzIHdyaXR0ZW4gYSBmaXJzdCBmaWxlIGludG8gdGhlIGZvbGRlci4gKi9cbiAgaGFzRGF0YTogYm9vbGVhbjtcbn1cblxuY29uc3QgYmFzZU5hbWUgPSAocDogc3RyaW5nKSA9PiBwLnNsaWNlKHAubGFzdEluZGV4T2YoJy8nKSArIDEpO1xuXG5leHBvcnQgY2xhc3MgVXNhZ2VTdG9yZSB7XG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgZnM6IEZpbGVBZGFwdGVyLCBwcml2YXRlIGZvbGRlciA9IFVTQUdFX0ZPTERFUikge31cblxuICBwcml2YXRlIHBhdGgobmFtZTogc3RyaW5nKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYCR7dGhpcy5mb2xkZXJ9LyR7bmFtZX1gO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBldmVudEZpbGVzKCk6IFByb21pc2U8c3RyaW5nW10+IHtcbiAgICBpZiAoIShhd2FpdCB0aGlzLmZzLmV4aXN0cyh0aGlzLmZvbGRlcikpKSByZXR1cm4gW107XG4gICAgcmV0dXJuIChhd2FpdCB0aGlzLmZzLmxpc3QodGhpcy5mb2xkZXIpKS5maWxlcy5maWx0ZXIoKGYpID0+IGRheU9mRmlsZShiYXNlTmFtZShmKSkpLnNvcnQoKTtcbiAgfVxuXG4gIGFzeW5jIGxvYWRDb25maWcoKTogUHJvbWlzZTxVc2FnZUNvbmZpZz4ge1xuICAgIGNvbnN0IHAgPSB0aGlzLnBhdGgoQ09ORklHX0ZJTEUpO1xuICAgIHJldHVybiBwYXJzZUNvbmZpZygoYXdhaXQgdGhpcy5mcy5leGlzdHMocCkpID8gYXdhaXQgdGhpcy5mcy5yZWFkKHApIDogbnVsbCk7XG4gIH1cblxuICAvKiogV3JpdGVzIGBfY29uZmlnLmpzb25gLCB3aGljaCB0aGUgZXh0ZW5zaW9uIHJlLXJlYWRzIG9uIGl0cyBuZXh0IGZsdXNoLiAqL1xuICBhc3luYyBzYXZlQ29uZmlnKGNvbmZpZzogVXNhZ2VDb25maWcpOiBQcm9taXNlPFVzYWdlQ29uZmlnPiB7XG4gICAgaWYgKCEoYXdhaXQgdGhpcy5mcy5leGlzdHModGhpcy5mb2xkZXIpKSkgYXdhaXQgdGhpcy5mcy5ta2Rpcih0aGlzLmZvbGRlcik7XG4gICAgY29uc3QgbmV4dCA9IHsgLi4uY29uZmlnLCB1cGRhdGVkOiBEYXRlLm5vdygpIH07XG4gICAgYXdhaXQgdGhpcy5mcy53cml0ZSh0aGlzLnBhdGgoQ09ORklHX0ZJTEUpLCBzZXJpYWxpemVDb25maWcobmV4dCkpO1xuICAgIHJldHVybiBuZXh0O1xuICB9XG5cbiAgYXN5bmMgbG9hZCgpOiBQcm9taXNlPExvYWRlZD4ge1xuICAgIGNvbnN0IGZpbGVzID0gYXdhaXQgdGhpcy5ldmVudEZpbGVzKCk7XG4gICAgY29uc3QgZXZlbnRzOiBVc2FnZUV2ZW50W10gPSBbXTtcbiAgICBmb3IgKGNvbnN0IGYgb2YgZmlsZXMpIGV2ZW50cy5wdXNoKC4uLnBhcnNlRXZlbnRzKGF3YWl0IHRoaXMuZnMucmVhZChmKSkpO1xuICAgIHJldHVybiB7IGV2ZW50cywgY29uZmlnOiBhd2FpdCB0aGlzLmxvYWRDb25maWcoKSwgaGFzRGF0YTogZmlsZXMubGVuZ3RoID4gMCB9O1xuICB9XG5cbiAgLyoqIERyb3BzIGV2ZXJ5IGxpbmUgYGRyb3BgIHNheXMgeWVzIHRvIGZyb20gZXZlcnkgZmlsZSwgYW5kIHJlbW92ZXMgYSBmaWxlIGxlZnQgZW1wdHkuIFJldHVybnMgaG93IG1hbnkgbGluZXMgd2VudC4gKi9cbiAgcHJpdmF0ZSBhc3luYyByZW1vdmVXaGVyZShkcm9wOiAoZTogVXNhZ2VFdmVudCkgPT4gYm9vbGVhbik6IFByb21pc2U8bnVtYmVyPiB7XG4gICAgbGV0IHJlbW92ZWQgPSAwO1xuICAgIGZvciAoY29uc3QgZiBvZiBhd2FpdCB0aGlzLmV2ZW50RmlsZXMoKSkge1xuICAgICAgY29uc3QgbGluZXMgPSAoYXdhaXQgdGhpcy5mcy5yZWFkKGYpKS5zcGxpdCgnXFxuJykuZmlsdGVyKChsKSA9PiBsLnRyaW0oKSk7XG4gICAgICAvLyBBIGxpbmUgdGhhdCBpcyBub3QgYW4gZXZlbnQgaXMganVuazsgcmV3cml0aW5nIHRoZSBmaWxlIGRyb3BzIGl0IHRvby5cbiAgICAgIGNvbnN0IGtlZXAgPSBsaW5lcy5maWx0ZXIoKGwpID0+IHtcbiAgICAgICAgY29uc3QgZSA9IHBhcnNlRXZlbnQobCk7XG4gICAgICAgIHJldHVybiBlICYmICFkcm9wKGUpO1xuICAgICAgfSk7XG4gICAgICBpZiAoa2VlcC5sZW5ndGggPT09IGxpbmVzLmxlbmd0aCkgY29udGludWU7XG4gICAgICByZW1vdmVkICs9IGxpbmVzLmZpbHRlcigobCkgPT4gcGFyc2VFdmVudChsKSkubGVuZ3RoIC0ga2VlcC5sZW5ndGg7XG4gICAgICBpZiAoa2VlcC5sZW5ndGgpIGF3YWl0IHRoaXMuZnMud3JpdGUoZiwga2VlcC5qb2luKCdcXG4nKSArICdcXG4nKTtcbiAgICAgIGVsc2UgYXdhaXQgdGhpcy5mcy5yZW1vdmUoZik7XG4gICAgfVxuICAgIHJldHVybiByZW1vdmVkO1xuICB9XG5cbiAgZGVsZXRlU2l0ZShkb21haW46IHN0cmluZyk6IFByb21pc2U8bnVtYmVyPiB7XG4gICAgcmV0dXJuIHRoaXMucmVtb3ZlV2hlcmUoKGUpID0+IG1hdGNoZXNTaXRlKGUuZG9tYWluLCBkb21haW4pKTtcbiAgfVxuXG4gIC8qKiBFdmVyeXRoaW5nIGZyb20gYSBkYXkgYmVmb3JlIGBjdXRvZmZgIChZWVlZLU1NLUREKS4gKi9cbiAgZGVsZXRlQmVmb3JlKGN1dG9mZjogc3RyaW5nKTogUHJvbWlzZTxudW1iZXI+IHtcbiAgICByZXR1cm4gdGhpcy5yZW1vdmVXaGVyZSgoZSkgPT4gZS5kYXkgPCBjdXRvZmYpO1xuICB9XG5cbiAgZGVsZXRlQWxsKCk6IFByb21pc2U8bnVtYmVyPiB7XG4gICAgcmV0dXJuIHRoaXMucmVtb3ZlV2hlcmUoKCkgPT4gdHJ1ZSk7XG4gIH1cbn1cbiIsICIvLyBUaGUgXCJXZWJzaXRlIHVzYWdlXCIgdmlldy4gV2hpY2ggcGFnZSBzaG93cyBpcyB2aWV3IHN0YXRlLCBzbyBCYWNrIGFuZCBGb3J3YXJkIHdhbGsgb3ZlcnZpZXcsIHNpdGUgYW5kIGluc2lnaHRzLlxuaW1wb3J0IHsgSXRlbVZpZXcsIHR5cGUgVmlld1N0YXRlUmVzdWx0LCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IERFRkFVTFRfQ09ORklHLCB0eXBlIFVzYWdlQ29uZmlnLCB0eXBlIFVzYWdlRXZlbnQgfSBmcm9tICdAaGVsZW5pdGUvdXNhZ2Utc2NoZW1hJztcbmltcG9ydCB7IERFRkFVTFRfRklMVEVSUywgZGF5U3RyaW5nLCB0eXBlIEZpbHRlcnMgfSBmcm9tICcuL2FnZ3JlZ2F0ZSc7XG5pbXBvcnQgeyBkcmF3SW5zaWdodHMsIGRyYXdPdmVydmlldywgZHJhd1NpdGUsIGhlYWRlciwgdHlwZSBQYWdlSG9zdCB9IGZyb20gJy4vcGFnZXMnO1xuaW1wb3J0IHsgbG9hZExlYXJuLCB0eXBlIExlYXJuSW5mbyB9IGZyb20gJy4vbGVhcm4vaW5mbyc7XG5pbXBvcnQgeyBkcmF3TGVhcm5pbmcsIGRyYXdSZXZpZXcsIHR5cGUgTGVhcm5Ib3N0IH0gZnJvbSAnLi9sZWFybi9wYWdlcyc7XG5pbXBvcnQgeyBQcm9maWxlU3RvcmUgfSBmcm9tICcuL2xlYXJuL3Byb2ZpbGUnO1xuaW1wb3J0IHR5cGUgeyBGaWxlQWRhcHRlciwgVXNhZ2VTdG9yZSB9IGZyb20gJy4vc3RvcmUnO1xuXG5leHBvcnQgY29uc3QgVklFV19UWVBFID0gJ3dlYnNpdGUtdXNhZ2UnO1xudHlwZSBQYWdlID0gJ292ZXJ2aWV3JyB8ICdzaXRlJyB8ICdpbnNpZ2h0cycgfCAnbGVhcm4nIHwgJ3Jldmlldyc7XG5jb25zdCBQQUdFUzogUGFnZVtdID0gWydzaXRlJywgJ2luc2lnaHRzJywgJ2xlYXJuJywgJ3JldmlldyddO1xuXG5leHBvcnQgaW50ZXJmYWNlIFVzYWdlSG9zdCB7XG4gIHN0b3JlKCk6IFVzYWdlU3RvcmU7XG4gIGZzKCk6IEZpbGVBZGFwdGVyO1xuICBvcGVuU2V0dGluZ3MoKTogdm9pZDtcbiAgZXhwb3J0UmV2aWV3KGV2ZW50czogVXNhZ2VFdmVudFtdLCBkb21haW46IHN0cmluZyB8IG51bGwsIGZpbHRlcnM6IEZpbHRlcnMpOiBQcm9taXNlPHZvaWQ+O1xufVxuXG5leHBvcnQgY2xhc3MgVXNhZ2VWaWV3IGV4dGVuZHMgSXRlbVZpZXcgaW1wbGVtZW50cyBQYWdlSG9zdCwgTGVhcm5Ib3N0IHtcbiAgcHJpdmF0ZSBwYWdlOiBQYWdlID0gJ292ZXJ2aWV3JztcbiAgcHJpdmF0ZSBkb21haW4gPSAnJztcbiAgZXZlbnRzOiBVc2FnZUV2ZW50W10gPSBbXTtcbiAgY29uZmlnOiBVc2FnZUNvbmZpZyA9IHsgLi4uREVGQVVMVF9DT05GSUcgfTtcbiAgbGVhcm4gPSBuZXcgTWFwPHN0cmluZywgTGVhcm5JbmZvPigpO1xuICBoZWFkZXIgPSBoZWFkZXI7XG4gIGZpbHRlcnM6IEZpbHRlcnMgPSB7IC4uLkRFRkFVTFRfRklMVEVSUyB9O1xuICBwcml2YXRlIGhhc0RhdGEgPSBmYWxzZTtcbiAgcHJpdmF0ZSBsb2FkZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSB0aW1lciA9IDA7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBob3N0OiBVc2FnZUhvc3QpIHtcbiAgICBzdXBlcihsZWFmKTtcbiAgfVxuXG4gIGdldCB0b2RheSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBkYXlTdHJpbmcobmV3IERhdGUoKSk7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBWSUVXX1RZUEU7XG4gIH1cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ1dlYnNpdGUgdXNhZ2UnO1xuICB9XG4gIGdldEljb24oKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ2Jhci1jaGFydC0zJztcbiAgfVxuXG4gIGdldFN0YXRlKCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgICByZXR1cm4geyBwYWdlOiB0aGlzLnBhZ2UsIGRvbWFpbjogdGhpcy5kb21haW4gfTtcbiAgfVxuXG4gIGFzeW5jIHNldFN0YXRlKHN0YXRlOiBhbnksIHJlc3VsdDogVmlld1N0YXRlUmVzdWx0KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5wYWdlID0gUEFHRVMuaW5jbHVkZXMoc3RhdGU/LnBhZ2UpID8gc3RhdGUucGFnZSA6ICdvdmVydmlldyc7XG4gICAgdGhpcy5kb21haW4gPSB0aGlzLnBhZ2UgIT09ICdvdmVydmlldycgJiYgdGhpcy5wYWdlICE9PSAnaW5zaWdodHMnICYmIHR5cGVvZiBzdGF0ZT8uZG9tYWluID09PSAnc3RyaW5nJyA/IHN0YXRlLmRvbWFpbiA6ICcnO1xuICAgIHRoaXMuZHJhdygpO1xuICAgIHJlc3VsdC5oaXN0b3J5ID0gdHJ1ZTtcbiAgICBhd2FpdCBzdXBlci5zZXRTdGF0ZShzdGF0ZSwgcmVzdWx0KTtcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5hZGRDbGFzcygnd2Vic2l0ZS11c2FnZS12aWV3JywgJ2hlbC1wYWdlJyk7XG4gICAgdGhpcy5kcmF3KCk7XG4gICAgYXdhaXQgdGhpcy5yZWxvYWQoKTtcbiAgICAvLyBUaGUgZXh0ZW5zaW9uIHdyaXRlcyBmaWxlcyBmcm9tIG91dHNpZGUgSGVsZW5pdGUsIHNvIGxvb2sgYWdhaW4gbm93IGFuZCB0aGVuIGFuZCB3aGVuIHRoZSB0YWIgaXMgc2hvd24uXG4gICAgdGhpcy5yZWdpc3RlckludGVydmFsKCh0aGlzLnRpbWVyID0gd2luZG93LnNldEludGVydmFsKCgpID0+IHZvaWQgdGhpcy5yZWxvYWQoKSwgMzBfMDAwKSkpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh0aGlzLmFwcC53b3Jrc3BhY2Uub24oJ2FjdGl2ZS1sZWFmLWNoYW5nZScsIChsKSA9PiBsID09PSB0aGlzLmxlYWYgJiYgdm9pZCB0aGlzLnJlbG9hZCgpKSk7XG4gIH1cblxuICBvblJlc2l6ZSgpOiB2b2lkIHtcbiAgICAvLyBQYXJ0cyBsYXkgdGhlbXNlbHZlcyBvdXQgZnJvbSB0aGUgdmlldydzIHdpZHRoOyBub3RoaW5nIHRvIHJlZHJhdy5cbiAgfVxuXG4gIGFzeW5jIHJlbG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgciA9IGF3YWl0IHRoaXMuaG9zdC5zdG9yZSgpLmxvYWQoKTtcbiAgICAgIGNvbnN0IGwgPSBhd2FpdCBsb2FkTGVhcm4odGhpcy5ob3N0LnN0b3JlKCksIHRoaXMucHJvZmlsZXMoKSwgci5jb25maWcpO1xuICAgICAgY29uc3Qgc2lnID0gKG06IE1hcDxzdHJpbmcsIExlYXJuSW5mbz4pID0+IFsuLi5tXS5tYXAoKFtkLCBpXSkgPT4gYCR7ZH06JHtpLnBoYXNlfToke2kucHJvZ3Jlc3M/LmNvdW50ID8/IDB9OiR7aS5wcm9maWxlPy5maWVsZHMubWFwKChmKSA9PiArZi5lbmFibGVkKS5qb2luKCcnKSA/PyAnJ31gKS5qb2luKCd8Jyk7XG4gICAgICBjb25zdCBzYW1lID0gdGhpcy5sb2FkZWQgJiYgci5ldmVudHMubGVuZ3RoID09PSB0aGlzLmV2ZW50cy5sZW5ndGggJiYgbC5jb25maWcudXBkYXRlZCA9PT0gdGhpcy5jb25maWcudXBkYXRlZCAmJiBsLmNvbmZpZy5wYXVzZWQgPT09IHRoaXMuY29uZmlnLnBhdXNlZCAmJiBzaWcobC5pbmZvKSA9PT0gc2lnKHRoaXMubGVhcm4pO1xuICAgICAgdGhpcy5ldmVudHMgPSByLmV2ZW50cztcbiAgICAgIHRoaXMuY29uZmlnID0gbC5jb25maWc7XG4gICAgICB0aGlzLmxlYXJuID0gbC5pbmZvO1xuICAgICAgdGhpcy5oYXNEYXRhID0gci5oYXNEYXRhO1xuICAgICAgdGhpcy5sb2FkZWQgPSB0cnVlO1xuICAgICAgaWYgKCFzYW1lKSB0aGlzLmRyYXcoKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICB1aS5ub3RpY2UoYENvdWxkIG5vdCByZWFkIFdlYnNpdGUgVXNhZ2U6ICR7ZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpfWAsIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHByb2ZpbGVzKCk6IFByb2ZpbGVTdG9yZSB7XG4gICAgcmV0dXJuIG5ldyBQcm9maWxlU3RvcmUodGhpcy5ob3N0LmZzKCkpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBzYXZlQ29uZmlnKHBhdGNoOiBQYXJ0aWFsPFVzYWdlQ29uZmlnPik6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuY29uZmlnID0gYXdhaXQgdGhpcy5ob3N0LnN0b3JlKCkuc2F2ZUNvbmZpZyh7IC4uLnRoaXMuY29uZmlnLCAuLi5wYXRjaCB9KTtcbiAgfVxuXG4gIC8qKiBBc2tzIHRoZSBleHRlbnNpb24gdG8gaGFuZCBvdmVyIHdoYXQgaXQgaGFzIGFuZCByZXZpZXcgaXQuICovXG4gIGFzeW5jIHN0b3BMZWFybmluZyhkb21haW46IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMuc2F2ZUNvbmZpZyh7IGxlYXJuU3RvcDogWy4uLm5ldyBTZXQoWy4uLnRoaXMuY29uZmlnLmxlYXJuU3RvcCwgZG9tYWluXSldIH0pO1xuICAgIHVpLm5vdGljZSgnU3RvcHBpbmcuIFRoZSBleHRlbnNpb24gaGFuZHMgdGhlIHNhbXBsZXMgb3ZlciB3aXRoaW4gYSBtaW51dGUuJyk7XG4gIH1cblxuICAvKiogRGlzY2FyZHMgc2FtcGxlcyBvciBhIHByb2ZpbGUgYW5kIHRha2VzIHRoZSBzaXRlIG9mZiB0aGUgbGVhcm4gbGlzdC4gKi9cbiAgYXN5bmMgZGlzY2FyZExlYXJuaW5nKGRvbWFpbjogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3Qgb2sgPSBhd2FpdCB1aS5jb25maXJtKHRoaXMuYXBwLCB7IHRpdGxlOiBgRGlzY2FyZCBsZWFybmluZyBmb3IgJHtkb21haW59YCwgbWVzc2FnZTogJ0RlbGV0ZSB0aGUgc2FtcGxlcyBvciB0aGUgbGVhcm5lZCBwcm9maWxlIGZvciB0aGlzIHNpdGU/IE5vdGhpbmcgaXMgcmVjb3JkZWQgZm9yIGl0IGFmdGVyd2FyZHMuJywgYWN0aW9uOiAnRGlzY2FyZCcsIGRhbmdlcjogdHJ1ZSB9KTtcbiAgICBpZiAoIW9rKSByZXR1cm47XG4gICAgYXdhaXQgdGhpcy5zYXZlQ29uZmlnKHsgbGVhcm5TaXRlczogdGhpcy5jb25maWcubGVhcm5TaXRlcy5maWx0ZXIoKGQpID0+IGQgIT09IGRvbWFpbiksIGxlYXJuU3RvcDogdGhpcy5jb25maWcubGVhcm5TdG9wLmZpbHRlcigoZCkgPT4gZCAhPT0gZG9tYWluKSB9KTtcbiAgICBhd2FpdCB0aGlzLnByb2ZpbGVzKCkuZGlzY2FyZChkb21haW4pO1xuICAgIGF3YWl0IHRoaXMucmVsb2FkKCk7XG4gICAgdGhpcy5nbyh7IHBhZ2U6ICdvdmVydmlldycgfSk7XG4gIH1cblxuICBhc3luYyB0b2dnbGVGaWVsZChkb21haW46IHN0cmluZywga2V5OiBzdHJpbmcsIGVuYWJsZWQ6IGJvb2xlYW4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCB0aGlzLnByb2ZpbGVzKCkudG9nZ2xlKGRvbWFpbiwga2V5LCBlbmFibGVkKTtcbiAgICBhd2FpdCB0aGlzLnJlbG9hZCgpO1xuICB9XG5cbiAgYXN5bmMgc3RhcnRSZWNvcmRpbmcoZG9tYWluOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCB0aGlzLnByb2ZpbGVzKCkuc3RhcnQoZG9tYWluKTtcbiAgICBhd2FpdCB0aGlzLnJlbG9hZCgpO1xuICAgIHRoaXMuZ28oeyBwYWdlOiAnc2l0ZScsIGRvbWFpbiB9KTtcbiAgfVxuXG4gIC8qKiBEZWxldGVzIHRoZSBwcm9maWxlIGFuZCBzdGFydHMgc2FtcGxpbmcgYWdhaW4uICovXG4gIGFzeW5jIHJlbGVhcm4oZG9tYWluOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBvayA9IGF3YWl0IHVpLmNvbmZpcm0odGhpcy5hcHAsIHsgdGl0bGU6IGBSZWxlYXJuICR7ZG9tYWlufWAsIG1lc3NhZ2U6ICdEZWxldGUgdGhlIGxlYXJuZWQgcHJvZmlsZSBhbmQgY29sbGVjdCBzYW1wbGVzIGFnYWluPyBSZWNvcmRlZCBwYWdlcyBhcmUga2VwdC4nLCBhY3Rpb246ICdSZWxlYXJuJyB9KTtcbiAgICBpZiAoIW9rKSByZXR1cm47XG4gICAgYXdhaXQgdGhpcy5wcm9maWxlcygpLmRpc2NhcmQoZG9tYWluKTtcbiAgICBhd2FpdCB0aGlzLnNhdmVDb25maWcoeyBsZWFyblNpdGVzOiBbLi4ubmV3IFNldChbLi4udGhpcy5jb25maWcubGVhcm5TaXRlcywgZG9tYWluXSldLCBsZWFyblN0b3A6IHRoaXMuY29uZmlnLmxlYXJuU3RvcC5maWx0ZXIoKGQpID0+IGQgIT09IGRvbWFpbikgfSk7XG4gICAgYXdhaXQgdGhpcy5yZWxvYWQoKTtcbiAgICB0aGlzLmdvKHsgcGFnZTogJ2xlYXJuJywgZG9tYWluIH0pO1xuICB9XG5cbiAgYXN5bmMgZGVsZXRlUHJvZmlsZShkb21haW46IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IG9rID0gYXdhaXQgdWkuY29uZmlybSh0aGlzLmFwcCwgeyB0aXRsZTogYERlbGV0ZSAke2RvbWFpbn0gcHJvZmlsZWAsIG1lc3NhZ2U6ICdTdG9wIHJlY29yZGluZyBwYWdlcyBmb3IgdGhpcyBzaXRlIGFuZCBkZWxldGUgaXRzIGxlYXJuZWQgcHJvZmlsZT8gUmVjb3JkZWQgcGFnZXMgYXJlIGtlcHQuJywgYWN0aW9uOiAnRGVsZXRlJywgZGFuZ2VyOiB0cnVlIH0pO1xuICAgIGlmICghb2spIHJldHVybjtcbiAgICBhd2FpdCB0aGlzLnByb2ZpbGVzKCkuZGlzY2FyZChkb21haW4pO1xuICAgIGF3YWl0IHRoaXMucmVsb2FkKCk7XG4gIH1cblxuICBnbyhzdGF0ZTogeyBwYWdlOiBQYWdlOyBkb21haW4/OiBzdHJpbmcgfSk6IHZvaWQge1xuICAgIHZvaWQgdGhpcy5sZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfVFlQRSwgc3RhdGUgfSk7XG4gIH1cblxuICBzZXRGaWx0ZXJzKG5leHQ6IFBhcnRpYWw8RmlsdGVycz4pOiB2b2lkIHtcbiAgICB0aGlzLmZpbHRlcnMgPSB7IC4uLnRoaXMuZmlsdGVycywgLi4ubmV4dCB9O1xuICAgIHRoaXMuZHJhdygpO1xuICB9XG5cbiAgYXN5bmMgdG9nZ2xlUGF1c2UoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5jb25maWcgPSBhd2FpdCB0aGlzLmhvc3Quc3RvcmUoKS5zYXZlQ29uZmlnKHsgLi4udGhpcy5jb25maWcsIHBhdXNlZDogIXRoaXMuY29uZmlnLnBhdXNlZCB9KTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgfVxuXG4gIG9wZW5TZXR0aW5ncygpOiB2b2lkIHtcbiAgICB0aGlzLmhvc3Qub3BlblNldHRpbmdzKCk7XG4gIH1cblxuICBhc3luYyBkZWxldGVTaXRlKGRvbWFpbjogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3Qgb2sgPSBhd2FpdCB1aS5jb25maXJtKHRoaXMuYXBwLCB7IHRpdGxlOiBgRGVsZXRlICR7ZG9tYWlufSBkYXRhYCwgbWVzc2FnZTogYERlbGV0ZSBldmVyeXRoaW5nIHJlY29yZGVkIGZvciAke2RvbWFpbn0/IFRoaXMgcmVtb3ZlcyBpdCBmcm9tIHRoZSBmaWxlcyBpbiB0aGUgV2Vic2l0ZSBVc2FnZSBmb2xkZXIgYW5kIGNhbm5vdCBiZSB1bmRvbmUuYCwgYWN0aW9uOiAnRGVsZXRlJywgZGFuZ2VyOiB0cnVlIH0pO1xuICAgIGlmICghb2spIHJldHVybjtcbiAgICBhd2FpdCB0aGlzLmhvc3Quc3RvcmUoKS5kZWxldGVTaXRlKGRvbWFpbik7XG4gICAgYXdhaXQgdGhpcy5yZWxvYWQoKTtcbiAgICB0aGlzLmdvKHsgcGFnZTogJ292ZXJ2aWV3JyB9KTtcbiAgfVxuXG4gIGV4cG9ydFJldmlldyhkb21haW46IHN0cmluZyB8IG51bGwpOiB2b2lkIHtcbiAgICB2b2lkIHRoaXMuaG9zdC5leHBvcnRSZXZpZXcodGhpcy5ldmVudHMsIGRvbWFpbiwgdGhpcy5maWx0ZXJzKTtcbiAgfVxuXG4gIC8qKiBUaGUgbGVhcm4gcGFnZXMgZHJhdyBieSB0aGUgc2l0ZSdzIHJlYWwgcGhhc2UsIHNvIGEgc3RhbGUgaGlzdG9yeSBlbnRyeSBzdGlsbCBzaG93cyB0aGUgcmlnaHQgc2NyZWVuLiAqL1xuICBwcml2YXRlIGRyYXdMZWFybihlbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb25zdCBpbmZvID0gdGhpcy5sZWFybi5nZXQodGhpcy5kb21haW4pO1xuICAgIGlmICghaW5mbykgZHJhd092ZXJ2aWV3KGVsLCB0aGlzLCB0aGlzLmhhc0RhdGEpO1xuICAgIGVsc2UgaWYgKGluZm8ucGhhc2UgPT09ICdsZWFybmluZycpIGRyYXdMZWFybmluZyhlbCwgdGhpcywgdGhpcy5kb21haW4sIGluZm8pO1xuICAgIGVsc2UgaWYgKGluZm8ucGhhc2UgPT09ICdyZXZpZXcnICYmIGluZm8ucHJvZmlsZSkgZHJhd1JldmlldyhlbCwgdGhpcywgdGhpcy5kb21haW4sIGluZm8ucHJvZmlsZSk7XG4gICAgZWxzZSBkcmF3U2l0ZShlbCwgdGhpcywgdGhpcy5kb21haW4pO1xuICB9XG5cbiAgLyoqIERyYXdzIHRoZSBjdXJyZW50IHBhZ2UsIGtlZXBpbmcgdGhlIHNjcm9sbCBwb3NpdGlvbi4gKi9cbiAgcHJpdmF0ZSBkcmF3KCk6IHZvaWQge1xuICAgIGNvbnN0IHNjcm9sbGVyID0gdGhpcy5jb250ZW50RWw7XG4gICAgY29uc3QgdG9wID0gc2Nyb2xsZXIuc2Nyb2xsVG9wO1xuICAgIHNjcm9sbGVyLmVtcHR5KCk7XG4gICAgaWYgKCF0aGlzLmxvYWRlZCkgdWkubG9hZGluZ1N0YXRlKHNjcm9sbGVyKTtcbiAgICBlbHNlIGlmICh0aGlzLnBhZ2UgPT09ICdzaXRlJyAmJiB0aGlzLmRvbWFpbikgZHJhd1NpdGUoc2Nyb2xsZXIsIHRoaXMsIHRoaXMuZG9tYWluKTtcbiAgICBlbHNlIGlmICh0aGlzLnBhZ2UgPT09ICdpbnNpZ2h0cycpIGRyYXdJbnNpZ2h0cyhzY3JvbGxlciwgdGhpcyk7XG4gICAgZWxzZSBpZiAoKHRoaXMucGFnZSA9PT0gJ2xlYXJuJyB8fCB0aGlzLnBhZ2UgPT09ICdyZXZpZXcnKSAmJiB0aGlzLmRvbWFpbikgdGhpcy5kcmF3TGVhcm4oc2Nyb2xsZXIpO1xuICAgIGVsc2UgZHJhd092ZXJ2aWV3KHNjcm9sbGVyLCB0aGlzLCB0aGlzLmhhc0RhdGEpO1xuICAgIHNjcm9sbGVyLnNjcm9sbFRvcCA9IHRvcDtcbiAgfVxufVxuIiwgIi8vIERyYXdzIHRoZSB0aHJlZSBwYWdlcyBvZiB0aGUgdmlldzogb3ZlcnZpZXcsIG9uZSBzaXRlLCBhbmQgaW5zaWdodHMuIEVhY2ggdGFrZXMgcGxhaW4gZGF0YSBhbmQgYSBzbWFsbCBob3N0LlxuaW1wb3J0IHsgdWksIHR5cGUgTWVudUl0ZW1TcGVjIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgbWF0Y2hlc1NpdGUsIHR5cGUgUG9zdEFjdGlvbiwgdHlwZSBJdGVtRXZlbnQsIHR5cGUgUG9zdEV2ZW50LCB0eXBlIFVzYWdlQ29uZmlnLCB0eXBlIFVzYWdlRXZlbnQgfSBmcm9tICdAaGVsZW5pdGUvdXNhZ2Utc2NoZW1hJztcbmltcG9ydCB0eXBlIHsgTGVhcm5JbmZvIH0gZnJvbSAnLi9sZWFybi9pbmZvJztcbmltcG9ydCB7IGZpbHRlclBvc3RzLCBmb3JtYXREdXJhdGlvbiwgaW5zaWdodHMsIHJhbmdlU3RhcnQsIHN1YnNPZiwgc3VtbWFyaXplU2l0ZXMsIHR5cGUgQWN0aW9uRmlsdGVyLCB0eXBlIEZpbHRlcnMsIHR5cGUgUmFuZ2VLZXkgfSBmcm9tICcuL2FnZ3JlZ2F0ZSc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgUGFnZUhvc3Qge1xuICB0b2RheTogc3RyaW5nO1xuICBsZWFybjogTWFwPHN0cmluZywgTGVhcm5JbmZvPjtcbiAgZXZlbnRzOiBVc2FnZUV2ZW50W107XG4gIGNvbmZpZzogVXNhZ2VDb25maWc7XG4gIGZpbHRlcnM6IEZpbHRlcnM7XG4gIHNldEZpbHRlcnMobmV4dDogUGFydGlhbDxGaWx0ZXJzPik6IHZvaWQ7XG4gIGdvKHN0YXRlOiB7IHBhZ2U6ICdvdmVydmlldycgfCAnc2l0ZScgfCAnaW5zaWdodHMnIHwgJ2xlYXJuJyB8ICdyZXZpZXcnOyBkb21haW4/OiBzdHJpbmcgfSk6IHZvaWQ7XG4gIHJlbGVhcm4oZG9tYWluOiBzdHJpbmcpOiB2b2lkO1xuICBkZWxldGVQcm9maWxlKGRvbWFpbjogc3RyaW5nKTogdm9pZDtcbiAgdG9nZ2xlUGF1c2UoKTogdm9pZDtcbiAgb3BlblNldHRpbmdzKCk6IHZvaWQ7XG4gIGRlbGV0ZVNpdGUoZG9tYWluOiBzdHJpbmcpOiB2b2lkO1xuICBleHBvcnRSZXZpZXcoZG9tYWluOiBzdHJpbmcgfCBudWxsKTogdm9pZDtcbn1cblxuY29uc3QgUkFOR0VTOiB7IHZhbHVlOiBSYW5nZUtleTsgdGV4dDogc3RyaW5nIH1bXSA9IFtcbiAgeyB2YWx1ZTogJ3RvZGF5JywgdGV4dDogJ1RvZGF5JyB9LFxuICB7IHZhbHVlOiAnN2QnLCB0ZXh0OiAnNyBkYXlzJyB9LFxuICB7IHZhbHVlOiAnMzBkJywgdGV4dDogJzMwIGRheXMnIH0sXG5dO1xuY29uc3QgSU5TSUdIVF9SQU5HRVM6IHsgdmFsdWU6IFJhbmdlS2V5OyB0ZXh0OiBzdHJpbmcgfVtdID0gWy4uLlJBTkdFUy5zbGljZSgxKSwgeyB2YWx1ZTogJ3F1YXJ0ZXInLCB0ZXh0OiAnUXVhcnRlcicgfSwgeyB2YWx1ZTogJ3llYXInLCB0ZXh0OiAnWWVhcicgfSwgeyB2YWx1ZTogJ2FsbCcsIHRleHQ6ICdBbGwnIH1dO1xuXG5jb25zdCBBQ1RJT05fSUNPTjogUmVjb3JkPFBvc3RBY3Rpb24sIHsgaWNvbjogc3RyaW5nOyBsYWJlbDogc3RyaW5nIH0+ID0ge1xuICBvcGVuOiB7IGljb246ICdhcnJvdy11cC1yaWdodCcsIGxhYmVsOiAnT3BlbmVkJyB9LFxuICB1cHZvdGU6IHsgaWNvbjogJ2Fycm93LWJpZy11cCcsIGxhYmVsOiAnVXB2b3RlZCcgfSxcbiAgZG93bnZvdGU6IHsgaWNvbjogJ2Fycm93LWJpZy1kb3duJywgbGFiZWw6ICdEb3dudm90ZWQnIH0sXG4gIHVudm90ZTogeyBpY29uOiAndW5kby0yJywgbGFiZWw6ICdSZW1vdmVkIHRoZWlyIHZvdGUnIH0sXG4gIHNhdmU6IHsgaWNvbjogJ2Jvb2ttYXJrJywgbGFiZWw6ICdTYXZlZCcgfSxcbiAgdW5zYXZlOiB7IGljb246ICdib29rbWFyay14JywgbGFiZWw6ICdSZW1vdmVkIGZyb20gc2F2ZWQnIH0sXG4gIGNvbW1lbnQ6IHsgaWNvbjogJ21lc3NhZ2Utc3F1YXJlJywgbGFiZWw6ICdDb21tZW50ZWQnIH0sXG4gIHNoYXJlOiB7IGljb246ICdzaGFyZS0yJywgbGFiZWw6ICdTaGFyZWQnIH0sXG4gIGhpZGU6IHsgaWNvbjogJ2V5ZS1vZmYnLCBsYWJlbDogJ0hpZCcgfSxcbn07XG5cbmNvbnN0IEFDVElPTl9GSUxURVJTOiB7IHZhbHVlOiBBY3Rpb25GaWx0ZXI7IHRleHQ6IHN0cmluZyB9W10gPSBbXG4gIHsgdmFsdWU6ICdhbGwnLCB0ZXh0OiAnQWxsIGFjdGlvbnMnIH0sXG4gIHsgdmFsdWU6ICdvcGVuJywgdGV4dDogJ09wZW5lZCcgfSxcbiAgeyB2YWx1ZTogJ2xpa2VkJywgdGV4dDogJ0xpa2VkJyB9LFxuICB7IHZhbHVlOiAnZGlzbGlrZWQnLCB0ZXh0OiAnRGlzbGlrZWQnIH0sXG4gIHsgdmFsdWU6ICdzYXZlZCcsIHRleHQ6ICdTYXZlZCcgfSxcbl07XG5cbmNvbnN0IGNsb2NrID0gKHRzOiBudW1iZXIpID0+IG5ldyBEYXRlKHRzKS50b0xvY2FsZVRpbWVTdHJpbmcoW10sIHsgaG91cjogJzItZGlnaXQnLCBtaW51dGU6ICcyLWRpZ2l0JyB9KTtcbmNvbnN0IGRheUxhYmVsID0gKGRheTogc3RyaW5nLCB0b2RheTogc3RyaW5nKSA9PiAoZGF5ID09PSB0b2RheSA/ICdUb2RheScgOiBkYXkpO1xuXG4vKiogQSB0aXRsZSByb3c6IHRoZSBuYW1lIG9uIHRoZSBsZWZ0LCBpY29uIGJ1dHRvbnMgb24gdGhlIHJpZ2h0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGhlYWRlcihlbDogSFRNTEVsZW1lbnQsIHRpdGxlOiBzdHJpbmcsIGJ1dHRvbnM6IHsgaWNvbjogc3RyaW5nOyBsYWJlbDogc3RyaW5nOyBvbkNsaWNrOiAoKSA9PiB2b2lkIH1bXSwgYmFkZ2U/OiBzdHJpbmcsIG1lbnU/OiAoKSA9PiBNZW51SXRlbVNwZWNbXSk6IHZvaWQge1xuICBjb25zdCByb3cgPSBlbC5jcmVhdGVEaXYoeyBjbHM6ICd3ZWJzaXRlLXVzYWdlLWhlYWRlcicgfSk7XG4gIGNvbnN0IG5hbWUgPSByb3cuY3JlYXRlRGl2KHsgY2xzOiAnd2Vic2l0ZS11c2FnZS10aXRsZScgfSk7XG4gIG5hbWUuY3JlYXRlU3Bhbih7IHRleHQ6IHRpdGxlIH0pO1xuICBpZiAoYmFkZ2UpIHVpLmJhZGdlKG5hbWUsIGJhZGdlLCAnYWNjZW50Jyk7XG4gIGNvbnN0IGFjdGlvbnMgPSByb3cuY3JlYXRlRGl2KHsgY2xzOiAnd2Vic2l0ZS11c2FnZS1hY3Rpb25zJyB9KTtcbiAgZm9yIChjb25zdCBiIG9mIGJ1dHRvbnMpIHVpLmJ1dHRvbihhY3Rpb25zLCB7IGljb246IGIuaWNvbiwgbGFiZWw6IGIubGFiZWwsIHZhcmlhbnQ6ICdpY29uJywgb25DbGljazogYi5vbkNsaWNrIH0pO1xuICBpZiAobWVudSkgdWkubW9yZUJ1dHRvbihhY3Rpb25zLCBtZW51LCAnTW9yZSBhY3Rpb25zJyk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBkcmF3T3ZlcnZpZXcoZWw6IEhUTUxFbGVtZW50LCBoOiBQYWdlSG9zdCwgaGFzRGF0YTogYm9vbGVhbik6IHZvaWQge1xuICBoZWFkZXIoZWwsICdXZWJzaXRlIHVzYWdlJywgW1xuICAgIHsgaWNvbjogJ2Jhci1jaGFydC0zJywgbGFiZWw6ICdJbnNpZ2h0cycsIG9uQ2xpY2s6ICgpID0+IGguZ28oeyBwYWdlOiAnaW5zaWdodHMnIH0pIH0sXG4gICAgeyBpY29uOiBoLmNvbmZpZy5wYXVzZWQgPyAncGxheScgOiAncGF1c2UnLCBsYWJlbDogaC5jb25maWcucGF1c2VkID8gJ1Jlc3VtZSByZWNvcmRpbmcnIDogJ1BhdXNlIHJlY29yZGluZycsIG9uQ2xpY2s6IGgudG9nZ2xlUGF1c2UgfSxcbiAgICB7IGljb246ICdzZXR0aW5ncycsIGxhYmVsOiAnU2V0dGluZ3MnLCBvbkNsaWNrOiBoLm9wZW5TZXR0aW5ncyB9LFxuICBdKTtcbiAgaWYgKCFoYXNEYXRhKSB7XG4gICAgY29uc3QgZW1wdHkgPSBlbC5jcmVhdGVEaXYoeyBjbHM6ICd3ZWJzaXRlLXVzYWdlLWVtcHR5JyB9KTtcbiAgICB1aS5lbXB0eVN0YXRlKGVtcHR5LCAnTm8gdXNhZ2UgcmVjb3JkZWQgeWV0LicpO1xuICAgIGVtcHR5LmNyZWF0ZURpdih7IGNsczogJ3dlYnNpdGUtdXNhZ2Utc3RlcHMnLCB0ZXh0OiAnMS4gSW5zdGFsbCB0aGUgSGVsZW5pdGUgdXNhZ2UgZXh0ZW5zaW9uLiAyLiBJbiBpdHMgb3B0aW9ucywgcGljayB0aGlzIHByb2plY3RcXCdzIFx1MjAxQ1dlYnNpdGUgVXNhZ2VcdTIwMUQgZm9sZGVyLicgfSk7XG4gICAgdWkuYnV0dG9uKGVtcHR5LCB7IHRleHQ6ICdPcGVuIHRoZSBleHRlbnNpb24gc3RlcHMnLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6IGgub3BlblNldHRpbmdzIH0pO1xuICAgIHJldHVybjtcbiAgfVxuICBpZiAoaC5jb25maWcucGF1c2VkKSB1aS5jYWxsb3V0KGVsLCB7IHRvbmU6ICd3YXJuaW5nJywgdGV4dDogJ1JlY29yZGluZyBpcyBwYXVzZWQuIE5vdGhpbmcgbmV3IGlzIHNhdmVkIHVudGlsIHlvdSByZXN1bWUuJyB9KTtcbiAgdWkuc2VnbWVudGVkPFJhbmdlS2V5PihlbCwgeyBhcmlhTGFiZWw6ICdSYW5nZScsIHZhbHVlOiBoLmZpbHRlcnMucmFuZ2UsIG9wdGlvbnM6IFJBTkdFUywgb25DaGFuZ2U6IChyYW5nZSkgPT4gaC5zZXRGaWx0ZXJzKHsgcmFuZ2UgfSkgfSk7XG4gIGNvbnN0IHNpdGVzID0gc3VtbWFyaXplU2l0ZXMoaC5ldmVudHMsIGguZmlsdGVycy5yYW5nZSwgaC50b2RheSk7XG4gIGNvbnN0IHNlY3MgPSBzaXRlcy5yZWR1Y2UoKG4sIHMpID0+IG4gKyBzLmFjdGl2ZVNlY3MsIDApO1xuICBjb25zdCBwb3N0cyA9IG5ldyBTZXQoZmlsdGVyUG9zdHMoaC5ldmVudHMsIG51bGwsIHsgLi4uaC5maWx0ZXJzLCBzdWI6ICcnLCBhY3Rpb246ICdhbGwnIH0sIGgudG9kYXkpLm1hcCgoZSkgPT4gZS5pZCkpLnNpemU7XG4gIHVpLnN0YXRUaWxlcyhlbCwgW1xuICAgIHsgdmFsdWU6IGZvcm1hdER1cmF0aW9uKHNlY3MpLCBsYWJlbDogJ0FjdGl2ZScgfSxcbiAgICB7IHZhbHVlOiBTdHJpbmcoc2l0ZXMubGVuZ3RoKSwgbGFiZWw6ICdTaXRlcycgfSxcbiAgICB7IHZhbHVlOiBTdHJpbmcocG9zdHMpLCBsYWJlbDogJ1JlZGRpdCBwb3N0cycgfSxcbiAgXSk7XG4gIGxlYXJuR3JvdXAoZWwsIGgpO1xuICBjb25zdCBncm91cCA9IHVpLmxpc3RHcm91cChlbCwgeyB0aXRsZTogJ1NpdGVzJywgY291bnQ6IHNpdGVzLmxlbmd0aCB9KTtcbiAgaWYgKCFzaXRlcy5sZW5ndGgpIHVpLmVtcHR5U3RhdGUoZ3JvdXAuYm9keSwgJ05vIHNpdGVzIGluIHRoaXMgcmFuZ2UuJywgeyB2YXJpYW50OiAnaW5saW5lJyB9KTtcbiAgZm9yIChjb25zdCBzIG9mIHNpdGVzKSB7XG4gICAgdWkubGlzdFJvdyhncm91cC5ib2R5LCB7XG4gICAgICB0aXRsZTogcy5kb21haW4sXG4gICAgICBzdWI6IGAke3MuZGF5c1VzZWR9ICR7cy5kYXlzVXNlZCA9PT0gMSA/ICdkYXknIDogJ2RheXMnfSR7cy5wb3N0cyA/IGAgXHUwMEI3ICR7cy5wb3N0c30gcG9zdHNgIDogJyd9YCxcbiAgICAgIHRhZzogcy5kYWlseSA/ICdEYWlseScgOiB1bmRlZmluZWQsXG4gICAgICBtZXRhOiBmb3JtYXREdXJhdGlvbihzLmFjdGl2ZVNlY3MpLFxuICAgICAgb25DbGljazogKCkgPT4gaC5nbyh7IHBhZ2U6ICdzaXRlJywgZG9tYWluOiBzLmRvbWFpbiB9KSxcbiAgICB9KTtcbiAgfVxufVxuXG4vKiogU2l0ZXMgYmVpbmcgbGVhcm5lZCBvciB3YWl0aW5nIGZvciByZXZpZXcsIGFib3ZlIHRoZSBsaXN0IG9mIHNpdGVzLiAqL1xuZnVuY3Rpb24gbGVhcm5Hcm91cChlbDogSFRNTEVsZW1lbnQsIGg6IFBhZ2VIb3N0KTogdm9pZCB7XG4gIGNvbnN0IHJvd3MgPSBbLi4uaC5sZWFybi5lbnRyaWVzKCldLmZpbHRlcigoWywgaV0pID0+IGkucGhhc2UgIT09ICdhY3RpdmUnKTtcbiAgaWYgKCFyb3dzLmxlbmd0aCkgcmV0dXJuO1xuICBjb25zdCBncm91cCA9IHVpLmxpc3RHcm91cChlbCwgeyB0aXRsZTogJ0xlYXJuaW5nJywgY291bnQ6IHJvd3MubGVuZ3RoIH0pO1xuICBmb3IgKGNvbnN0IFtkb21haW4sIGldIG9mIHJvd3MpIHtcbiAgICBjb25zdCBsZWFybmluZyA9IGkucGhhc2UgPT09ICdsZWFybmluZyc7XG4gICAgdWkubGlzdFJvdyhncm91cC5ib2R5LCB7XG4gICAgICB0aXRsZTogZG9tYWluLFxuICAgICAgc3ViOiBsZWFybmluZyA/IGAke2kucHJvZ3Jlc3M/LmNvdW50ID8/IDB9IG9mIDEwMCBzYW1wbGVzYCA6ICdSZWFkeSB0byByZXZpZXcnLFxuICAgICAgc3RhdHVzOiB7IHRleHQ6IGxlYXJuaW5nID8gJ0xlYXJuaW5nJyA6ICdSZXZpZXcnLCB0b25lOiAnYWNjZW50JyB9LFxuICAgICAgY2hldnJvbjogdHJ1ZSxcbiAgICAgIG9uQ2xpY2s6ICgpID0+IGguZ28oeyBwYWdlOiBsZWFybmluZyA/ICdsZWFybicgOiAncmV2aWV3JywgZG9tYWluIH0pLFxuICAgIH0pO1xuICB9XG59XG5cbmZ1bmN0aW9uIGZpbHRlckNoaXBzKGVsOiBIVE1MRWxlbWVudCwgaDogUGFnZUhvc3QsIGRvbWFpbjogc3RyaW5nIHwgbnVsbCk6IHZvaWQge1xuICBjb25zdCByb3cgPSBlbC5jcmVhdGVEaXYoeyBjbHM6ICd3ZWJzaXRlLXVzYWdlLWZpbHRlcnMnIH0pO1xuICB1aS5kcm9wZG93bihyb3csIHtcbiAgICB2YWx1ZTogaC5maWx0ZXJzLmFjdGlvbixcbiAgICBvcHRpb25zOiBBQ1RJT05fRklMVEVSUyxcbiAgICBvbkNoYW5nZTogKHY6IHN0cmluZykgPT4gaC5zZXRGaWx0ZXJzKHsgYWN0aW9uOiB2IGFzIEFjdGlvbkZpbHRlciB9KSxcbiAgfSk7XG4gIGNvbnN0IHN1YnMgPSBzdWJzT2YoaC5ldmVudHMsIGRvbWFpbikuc2xpY2UoMCwgNDApO1xuICBpZiAoc3Vicy5sZW5ndGgpIHtcbiAgICB1aS5kcm9wZG93bihyb3csIHtcbiAgICAgIHZhbHVlOiBoLmZpbHRlcnMuc3ViLFxuICAgICAgb3B0aW9uczogW3sgdmFsdWU6ICcnLCB0ZXh0OiAnQWxsIHN1YnJlZGRpdHMnIH0sIC4uLnN1YnMubWFwKChzKSA9PiAoeyB2YWx1ZTogcywgdGV4dDogYHIvJHtzfWAgfSkpXSxcbiAgICAgIG9uQ2hhbmdlOiAodjogc3RyaW5nKSA9PiBoLnNldEZpbHRlcnMoeyBzdWI6IHYgfSksXG4gICAgfSk7XG4gIH1cbn1cblxuZnVuY3Rpb24gcG9zdFJvdyhncm91cDogSFRNTEVsZW1lbnQsIGU6IFBvc3RFdmVudCk6IHZvaWQge1xuICBjb25zdCBhID0gQUNUSU9OX0lDT05bZS5hY3Rpb25dO1xuICBjb25zdCBiaXRzID0gW2Uuc3ViICYmIGByLyR7ZS5zdWJ9YCwgZS5hdXRob3IgJiYgYHUvJHtlLmF1dGhvcn1gLCBlLnB0eXBlICYmIGUucHR5cGUgIT09ICdvdGhlcicgJiYgZS5wdHlwZSwgZS5saW5rRG9tYWluICYmIGBsaW5rICR7ZS5saW5rRG9tYWlufWAsIGUuc2NvcmUgIT09IHVuZGVmaW5lZCAmJiBgJHtlLnNjb3JlfSBwdHNgLCBjbG9jayhlLnRzKV0uZmlsdGVyKEJvb2xlYW4pO1xuICB1aS5saXN0Um93KGdyb3VwLCB7IHRpdGxlOiBlLnRpdGxlLCBzdWI6IGJpdHMuam9pbignIFx1MDBCNyAnKSwgaWNvbjogYS5pY29uLCBpY29uTGFiZWw6IGEubGFiZWwgfSk7XG59XG5cbi8qKiBQYWdlcyBhbmQgY2xpY2tzIHJlY29yZGVkIG9uIGEgbGVhcm5lZCBzaXRlOiB0aGUgdGl0bGUgbGluZSwgdGhlbiB0aGUgb3RoZXIgZW5hYmxlZCBmaWVsZHMnIHZhbHVlcy4gKi9cbmZ1bmN0aW9uIGRyYXdJdGVtcyhlbDogSFRNTEVsZW1lbnQsIGV2ZW50czogVXNhZ2VFdmVudFtdKTogdm9pZCB7XG4gIGNvbnN0IGl0ZW1zID0gZXZlbnRzLmZpbHRlcigoZSk6IGUgaXMgSXRlbUV2ZW50ID0+IGUudCA9PT0gJ2l0ZW0nKS5zb3J0KChhLCBiKSA9PiBiLnRzIC0gYS50cykuc2xpY2UoMCwgMTAwKTtcbiAgaWYgKCFpdGVtcy5sZW5ndGgpIHJldHVybjtcbiAgY29uc3QgZ3JvdXAgPSB1aS5saXN0R3JvdXAoZWwsIHsgdGl0bGU6ICdQYWdlcycsIGNvdW50OiBpdGVtcy5sZW5ndGggfSk7XG4gIGZvciAoY29uc3QgZSBvZiBpdGVtcykge1xuICAgIGNvbnN0IHRpdGxlID0gZS5maWVsZHMudGl0bGUgPz8gZS5maWVsZHMuaDEgPz8gT2JqZWN0LnZhbHVlcyhlLmZpZWxkcylbMF0gPz8gZS5wYXRoO1xuICAgIGNvbnN0IHJlc3QgPSBPYmplY3QuZW50cmllcyhlLmZpZWxkcykuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdGl0bGUpLm1hcCgoWywgdl0pID0+IHYpO1xuICAgIHVpLmxpc3RSb3coZ3JvdXAuYm9keSwgeyB0aXRsZSwgc3ViOiBbLi4ucmVzdCwgY2xvY2soZS50cyldLmpvaW4oJyBcdTAwQjcgJykgfSk7XG4gIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGRyYXdTaXRlKGVsOiBIVE1MRWxlbWVudCwgaDogUGFnZUhvc3QsIGRvbWFpbjogc3RyaW5nKTogdm9pZCB7XG4gIGNvbnN0IGRheXMgPSBuZXcgU2V0KGguZXZlbnRzLmZpbHRlcigoZSkgPT4gbWF0Y2hlc1NpdGUoZS5kb21haW4sIGRvbWFpbikpLm1hcCgoZSkgPT4gZS5kYXkpKTtcbiAgY29uc3QgZGFpbHkgPSBzdW1tYXJpemVTaXRlcyhoLmV2ZW50cywgaC5maWx0ZXJzLnJhbmdlLCBoLnRvZGF5KS5maW5kKChzKSA9PiBzLmRvbWFpbiA9PT0gZG9tYWluKT8uZGFpbHk7XG4gIGNvbnN0IGxlYXJuZWQgPSBoLmxlYXJuLmdldChkb21haW4pPy5waGFzZSA9PT0gJ2FjdGl2ZSc7XG4gIGlmIChsZWFybmVkKSB7XG4gICAgaGVhZGVyKGVsLCBkb21haW4sIFt7IGljb246ICdyZWZyZXNoLWN3JywgbGFiZWw6ICdSZWxlYXJuIHRoaXMgc2l0ZScsIG9uQ2xpY2s6ICgpID0+IGgucmVsZWFybihkb21haW4pIH1dLCAnTGVhcm5lZCcsICgpID0+IFtcbiAgICAgIHsgdGl0bGU6ICdEZWxldGUgcHJvZmlsZScsIGljb246ICd0cmFzaCcsIG9uQ2xpY2s6ICgpID0+IGguZGVsZXRlUHJvZmlsZShkb21haW4pIH0sXG4gICAgICB7IHRpdGxlOiBgRGVsZXRlICR7ZG9tYWlufSBkYXRhYCwgaWNvbjogJ3RyYXNoLTInLCBkYW5nZXI6IHRydWUsIG9uQ2xpY2s6ICgpID0+IGguZGVsZXRlU2l0ZShkb21haW4pIH0sXG4gICAgXSk7XG4gIH0gZWxzZSBoZWFkZXIoZWwsIGRvbWFpbiwgW3sgaWNvbjogJ3RyYXNoLTInLCBsYWJlbDogYERlbGV0ZSAke2RvbWFpbn0gZGF0YWAsIG9uQ2xpY2s6ICgpID0+IGguZGVsZXRlU2l0ZShkb21haW4pIH1dLCBkYWlseSA/ICdEYWlseScgOiB1bmRlZmluZWQpO1xuICB1aS5zZWdtZW50ZWQ8UmFuZ2VLZXk+KGVsLCB7IGFyaWFMYWJlbDogJ1JhbmdlJywgdmFsdWU6IGguZmlsdGVycy5yYW5nZSwgb3B0aW9uczogUkFOR0VTLCBvbkNoYW5nZTogKHJhbmdlKSA9PiBoLnNldEZpbHRlcnMoeyByYW5nZSB9KSB9KTtcbiAgY29uc3QgZnJvbSA9IHJhbmdlU3RhcnQoaC5maWx0ZXJzLnJhbmdlLCBoLnRvZGF5KTtcbiAgY29uc3QgbWluZSA9IGguZXZlbnRzLmZpbHRlcigoZSkgPT4gbWF0Y2hlc1NpdGUoZS5kb21haW4sIGRvbWFpbikgJiYgZS5kYXkgPj0gZnJvbSAmJiBlLmRheSA8PSBoLnRvZGF5KTtcbiAgY29uc3Qgc2VjcyA9IG1pbmUucmVkdWNlKChuLCBlKSA9PiBuICsgKGUudCA9PT0gJ3RpbWUnID8gZS5zZWNzIDogMCksIDApO1xuICBjb25zdCBwb3N0cyA9IGZpbHRlclBvc3RzKGguZXZlbnRzLCBkb21haW4sIHsgLi4uaC5maWx0ZXJzLCBzdWI6ICcnLCBhY3Rpb246ICdhbGwnIH0sIGgudG9kYXkpO1xuICBpZiAoIXBvc3RzLmxlbmd0aCkge1xuICAgIHVpLnN0YXRUaWxlcyhlbCwgW3sgdmFsdWU6IGZvcm1hdER1cmF0aW9uKHNlY3MpLCBsYWJlbDogJ0FjdGl2ZScgfSwgeyB2YWx1ZTogU3RyaW5nKG5ldyBTZXQobWluZS5tYXAoKGUpID0+IGUuZGF5KSkuc2l6ZSksIGxhYmVsOiAnRGF5cycgfV0pO1xuICAgIGNvbnN0IGdyb3VwID0gdWkubGlzdEdyb3VwKGVsLCB7IHRpdGxlOiAnRGF5cycsIGNvdW50OiBuZXcgU2V0KG1pbmUubWFwKChlKSA9PiBlLmRheSkpLnNpemUgfSk7XG4gICAgY29uc3QgcGVyRGF5ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcbiAgICBmb3IgKGNvbnN0IGUgb2YgbWluZSkgaWYgKGUudCA9PT0gJ3RpbWUnKSBwZXJEYXkuc2V0KGUuZGF5LCAocGVyRGF5LmdldChlLmRheSkgPz8gMCkgKyBlLnNlY3MpO1xuICAgIGlmICghcGVyRGF5LnNpemUpIHVpLmVtcHR5U3RhdGUoZ3JvdXAuYm9keSwgZGF5cy5zaXplID8gJ05vdGhpbmcgaW4gdGhpcyByYW5nZS4nIDogJ05vIHRpbWUgcmVjb3JkZWQuJywgeyB2YXJpYW50OiAnaW5saW5lJyB9KTtcbiAgICBmb3IgKGNvbnN0IFtkYXksIHNdIG9mIFsuLi5wZXJEYXkuZW50cmllcygpXS5zb3J0KChhLCBiKSA9PiBiWzBdLmxvY2FsZUNvbXBhcmUoYVswXSkpKSB1aS5saXN0Um93KGdyb3VwLmJvZHksIHsgdGl0bGU6IGRheUxhYmVsKGRheSwgaC50b2RheSksIG1ldGE6IGZvcm1hdER1cmF0aW9uKHMpIH0pO1xuICAgIGRyYXdJdGVtcyhlbCwgbWluZSk7XG4gICAgcmV0dXJuO1xuICB9XG4gIGZpbHRlckNoaXBzKGVsLCBoLCBkb21haW4pO1xuICBjb25zdCBpID0gaW5zaWdodHMoaC5ldmVudHMsIGRvbWFpbiwgeyAuLi5oLmZpbHRlcnMsIHN1YjogJycsIGFjdGlvbjogJ2FsbCcgfSwgaC50b2RheSk7XG4gIHVpLnN0YXRUaWxlcyhlbCwgW1xuICAgIHsgdmFsdWU6IFN0cmluZyhpLm9wZW5lZCksIGxhYmVsOiAnT3BlbmVkJyB9LFxuICAgIHsgdmFsdWU6IFN0cmluZyhpLmxpa2VkICsgaS5kaXNsaWtlZCksIGxhYmVsOiAnVm90ZXMnIH0sXG4gICAgeyB2YWx1ZTogZm9ybWF0RHVyYXRpb24oc2VjcyksIGxhYmVsOiAnQWN0aXZlJyB9LFxuICBdKTtcbiAgY29uc3Qgc2hvd24gPSBmaWx0ZXJQb3N0cyhoLmV2ZW50cywgZG9tYWluLCBoLmZpbHRlcnMsIGgudG9kYXkpO1xuICBpZiAoIXNob3duLmxlbmd0aCkgcmV0dXJuIHZvaWQgdWkuZW1wdHlTdGF0ZShlbCwgJ05vIHBvc3RzIG1hdGNoIHRoZXNlIGZpbHRlcnMuJywgeyB2YXJpYW50OiAnaW5saW5lJyB9KTtcbiAgY29uc3QgYnlEYXkgPSBuZXcgTWFwPHN0cmluZywgUG9zdEV2ZW50W10+KCk7XG4gIGZvciAoY29uc3QgZSBvZiBzaG93bikgKGJ5RGF5LmdldChlLmRheSkgPz8gYnlEYXkuc2V0KGUuZGF5LCBbXSkuZ2V0KGUuZGF5KSEpLnB1c2goZSk7XG4gIGZvciAoY29uc3QgW2RheSwgcm93c10gb2YgWy4uLmJ5RGF5LmVudHJpZXMoKV0uc29ydCgoYSwgYikgPT4gYlswXS5sb2NhbGVDb21wYXJlKGFbMF0pKSkge1xuICAgIGNvbnN0IGdyb3VwID0gdWkubGlzdEdyb3VwKGVsLCB7IHRpdGxlOiBkYXlMYWJlbChkYXksIGgudG9kYXkpLCBjb3VudDogcm93cy5sZW5ndGggfSk7XG4gICAgZm9yIChjb25zdCBlIG9mIHJvd3MpIHBvc3RSb3coZ3JvdXAuYm9keSwgZSk7XG4gIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGRyYXdJbnNpZ2h0cyhlbDogSFRNTEVsZW1lbnQsIGg6IFBhZ2VIb3N0KTogdm9pZCB7XG4gIGhlYWRlcihlbCwgJ1JlZGRpdCBpbnNpZ2h0cycsIFt7IGljb246ICdkb3dubG9hZCcsIGxhYmVsOiAnRXhwb3J0IHllYXIgaW4gcmV2aWV3Jywgb25DbGljazogKCkgPT4gaC5leHBvcnRSZXZpZXcoJ3JlZGRpdC5jb20nKSB9XSk7XG4gIHVpLnNlZ21lbnRlZDxSYW5nZUtleT4oZWwsIHsgYXJpYUxhYmVsOiAnUmFuZ2UnLCB2YWx1ZTogaC5maWx0ZXJzLnJhbmdlLCBvcHRpb25zOiBJTlNJR0hUX1JBTkdFUywgb25DaGFuZ2U6IChyYW5nZSkgPT4gaC5zZXRGaWx0ZXJzKHsgcmFuZ2UgfSkgfSk7XG4gIGNvbnN0IGYgPSB7IC4uLmguZmlsdGVycywgc3ViOiAnJywgYWN0aW9uOiAnYWxsJyBhcyBjb25zdCB9O1xuICBjb25zdCBpID0gaW5zaWdodHMoaC5ldmVudHMsICdyZWRkaXQuY29tJywgZiwgaC50b2RheSk7XG4gIGlmICghaS5vcGVuZWQgJiYgIWkubGlrZWQgJiYgIWkuZGlzbGlrZWQpIHJldHVybiB2b2lkIHVpLmVtcHR5U3RhdGUoZWwsICdObyBSZWRkaXQgcG9zdHMgaW4gdGhpcyByYW5nZS4nKTtcbiAgdWkuc3RhdFRpbGVzKGVsLCBbXG4gICAgeyB2YWx1ZTogaS5vcGVuZWQudG9Mb2NhbGVTdHJpbmcoKSwgbGFiZWw6ICdPcGVuZWQnIH0sXG4gICAgeyB2YWx1ZTogaS5saWtlZC50b0xvY2FsZVN0cmluZygpLCBsYWJlbDogJ0xpa2VkJyB9LFxuICAgIHsgdmFsdWU6IGkuZGlzbGlrZWQudG9Mb2NhbGVTdHJpbmcoKSwgbGFiZWw6ICdEaXNsaWtlZCcgfSxcbiAgXSk7XG4gIGNvbnN0IG1vbnRoID0gKG06IHN0cmluZykgPT4gbmV3IERhdGUoYCR7bX0tMDFUMDA6MDA6MDBgKS50b0xvY2FsZVN0cmluZyhbXSwgeyBtb250aDogJ3Nob3J0JywgeWVhcjogJzItZGlnaXQnIH0pO1xuICBlbC5jcmVhdGVFbCgnaDQnLCB7IHRleHQ6ICdMaWtlZCBwZXIgbW9udGgnIH0pO1xuICB1aS5iYXJDaGFydChlbCwgeyBsYWJlbDogJ0xpa2VkIHBlciBtb250aCcsIGJ1Y2tldHM6IGkubGlrZWRQZXJNb250aC5tYXAoKFttLCBuXSkgPT4gKHsga2V5OiBtLCB2YWx1ZTogbiwgdGl0bGU6IGAke21vbnRoKG0pfTogJHtufWAgfSkpIH0pO1xuICBjb25zdCByYW5rZWQgPSAodGl0bGU6IHN0cmluZywgcm93czogW3N0cmluZywgbnVtYmVyXVtdLCBwcmVmaXg6IHN0cmluZykgPT4ge1xuICAgIGlmICghcm93cy5sZW5ndGgpIHJldHVybjtcbiAgICBlbC5jcmVhdGVFbCgnaDQnLCB7IHRleHQ6IHRpdGxlIH0pO1xuICAgIGNvbnN0IG1heCA9IHJvd3NbMF1bMV0gfHwgMTtcbiAgICBmb3IgKGNvbnN0IFtuYW1lLCBuXSBvZiByb3dzKSB1aS5tZXRlcihlbCwgeyBsYXlvdXQ6ICdpbmxpbmUnLCBsYWJlbDogYCR7cHJlZml4fSR7bmFtZX1gLCB2YWx1ZTogKG4gLyBtYXgpICogMTAwLCB0ZXh0OiBTdHJpbmcobiksIHRvbmU6ICdhY2NlbnQnIH0pO1xuICB9O1xuICByYW5rZWQoJ1RvcCBzdWJyZWRkaXRzJywgaS50b3BTdWJzLCAnci8nKTtcbiAgcmFua2VkKCdUb3AgbGluayBkb21haW5zJywgaS50b3BEb21haW5zLCAnJyk7XG59XG4iLCAiLy8gV2hhdCB0aGUgdmlldyBrbm93cyBhYm91dCBlYWNoIGxlYXJuZWQgc2l0ZTogcGhhc2UsIHByb2dyZXNzIGFuZCBwcm9maWxlLiBMb2FkaW5nIGl0IGFsc28gc2NvcmVzIGFueSBmaW5pc2hlZCBzYW1wbGVzIGZpbGUuXG5pbXBvcnQgeyBMRUFSTiwgdHlwZSBMZWFyblByb2dyZXNzLCB0eXBlIFByb2ZpbGUsIHR5cGUgVXNhZ2VDb25maWcgfSBmcm9tICdAaGVsZW5pdGUvdXNhZ2Utc2NoZW1hJztcbmltcG9ydCB0eXBlIHsgVXNhZ2VTdG9yZSB9IGZyb20gJy4uL3N0b3JlJztcbmltcG9ydCB7IFByb2ZpbGVTdG9yZSwgdHlwZSBMZWFyblBoYXNlIH0gZnJvbSAnLi9wcm9maWxlJztcblxuZXhwb3J0IGludGVyZmFjZSBMZWFybkluZm8ge1xuICBwaGFzZTogTGVhcm5QaGFzZTtcbiAgcHJvZmlsZTogUHJvZmlsZSB8IG51bGw7XG4gIHByb2dyZXNzOiBMZWFyblByb2dyZXNzIHwgbnVsbDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBMZWFybkxvYWQge1xuICBjb25maWc6IFVzYWdlQ29uZmlnO1xuICBpbmZvOiBNYXA8c3RyaW5nLCBMZWFybkluZm8+O1xufVxuXG4vKipcbiAqIFNjb3JlcyBzYW1wbGVzIHRoZSBleHRlbnNpb24gaGFuZGVkIG92ZXIgKGEgcHJvZmlsZSBpbiByZXZpZXcsIG9yIG5vdGhpbmcgd2hlbiB0aGVyZSB3ZXJlIHRvbyBmZXcpLCB0YWtlcyB0aG9zZSBzaXRlcyBvZmZcbiAqIHRoZSBjb25maWcncyBsZWFybiBsaXN0cywgYW5kIHJldHVybnMgdGhlIHBoYXNlIG9mIGV2ZXJ5IHNpdGUgdGhhdCBpcyBiZWluZyBsZWFybmVkIG9yIGhhcyBhIHByb2ZpbGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkTGVhcm4oc3RvcmU6IFVzYWdlU3RvcmUsIHByb2ZpbGVzOiBQcm9maWxlU3RvcmUsIGNvbmZpZzogVXNhZ2VDb25maWcpOiBQcm9taXNlPExlYXJuTG9hZD4ge1xuICBsZXQgY2ZnID0gY29uZmlnO1xuICBmb3IgKGNvbnN0IGRvbWFpbiBvZiBjb25maWcubGVhcm5TaXRlcykge1xuICAgIGlmICgoYXdhaXQgcHJvZmlsZXMuc2NvcmVQZW5kaW5nKGRvbWFpbikpID09PSAnbm9uZScpIGNvbnRpbnVlO1xuICAgIGNmZyA9IHsgLi4uY2ZnLCBsZWFyblNpdGVzOiBjZmcubGVhcm5TaXRlcy5maWx0ZXIoKGQpID0+IGQgIT09IGRvbWFpbiksIGxlYXJuU3RvcDogY2ZnLmxlYXJuU3RvcC5maWx0ZXIoKGQpID0+IGQgIT09IGRvbWFpbikgfTtcbiAgfVxuICBpZiAoY2ZnICE9PSBjb25maWcpIGNmZyA9IGF3YWl0IHN0b3JlLnNhdmVDb25maWcoY2ZnKTtcbiAgY29uc3QgaW5mbyA9IG5ldyBNYXA8c3RyaW5nLCBMZWFybkluZm8+KCk7XG4gIGZvciAoY29uc3QgcCBvZiBhd2FpdCBwcm9maWxlcy5hbGwoKSkgaW5mby5zZXQocC5kb21haW4sIHsgcGhhc2U6IHAuc3RhdHVzLCBwcm9maWxlOiBwLCBwcm9ncmVzczogbnVsbCB9KTtcbiAgZm9yIChjb25zdCBkb21haW4gb2YgY2ZnLmxlYXJuU2l0ZXMpIGlmICghaW5mby5oYXMoZG9tYWluKSkgaW5mby5zZXQoZG9tYWluLCB7IHBoYXNlOiAnbGVhcm5pbmcnLCBwcm9maWxlOiBudWxsLCBwcm9ncmVzczogYXdhaXQgcHJvZmlsZXMucHJvZ3Jlc3MoZG9tYWluKSB9KTtcbiAgcmV0dXJuIHsgY29uZmlnOiBjZmcsIGluZm8gfTtcbn1cblxuZXhwb3J0IGNvbnN0IHBlcmNlbnQgPSAobjogbnVtYmVyLCB0YXJnZXQ6IG51bWJlciA9IExFQVJOLnNhbXBsZXMpOiBudW1iZXIgPT4gTWF0aC5taW4oMTAwLCBNYXRoLnJvdW5kKChuIC8gdGFyZ2V0KSAqIDEwMCkpO1xuIiwgIi8vIFRoZSBsZWFybmluZyBzY3JlZW5zOiBwcm9ncmVzcyB3aGlsZSBzYW1wbGVzIGFyZSBjb2xsZWN0ZWQsIGFuZCB0aGUgcHJvZmlsZSByZXZpZXcuIFBsYWluIGRhdGEgaW4sIHVpIHBhcnRzIG91dC5cbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgTEVBUk4sIHR5cGUgUHJvZmlsZSwgdHlwZSBQcm9maWxlRmllbGQgfSBmcm9tICdAaGVsZW5pdGUvdXNhZ2Utc2NoZW1hJztcbmltcG9ydCB0eXBlIHsgTGVhcm5JbmZvIH0gZnJvbSAnLi9pbmZvJztcbmltcG9ydCB7IHBlcmNlbnQgfSBmcm9tICcuL2luZm8nO1xuXG5leHBvcnQgaW50ZXJmYWNlIExlYXJuSG9zdCB7XG4gIC8qKiBEcmF3cyBhIHRpdGxlIHJvdyB3aXRoIGljb24gYnV0dG9ucyBhdCB0aGUgcmlnaHQuICovXG4gIGhlYWRlcihlbDogSFRNTEVsZW1lbnQsIHRpdGxlOiBzdHJpbmcsIGJ1dHRvbnM6IHsgaWNvbjogc3RyaW5nOyBsYWJlbDogc3RyaW5nOyBvbkNsaWNrOiAoKSA9PiB2b2lkIH1bXSwgYmFkZ2U/OiBzdHJpbmcpOiB2b2lkO1xuICBzdG9wTGVhcm5pbmcoZG9tYWluOiBzdHJpbmcpOiB2b2lkO1xuICBkaXNjYXJkTGVhcm5pbmcoZG9tYWluOiBzdHJpbmcpOiB2b2lkO1xuICB0b2dnbGVGaWVsZChkb21haW46IHN0cmluZywga2V5OiBzdHJpbmcsIGVuYWJsZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICBzdGFydFJlY29yZGluZyhkb21haW46IHN0cmluZyk6IHZvaWQ7XG4gIHJlbGVhcm4oZG9tYWluOiBzdHJpbmcpOiB2b2lkO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZHJhd0xlYXJuaW5nKGVsOiBIVE1MRWxlbWVudCwgaDogTGVhcm5Ib3N0LCBkb21haW46IHN0cmluZywgaW5mbzogTGVhcm5JbmZvKTogdm9pZCB7XG4gIGguaGVhZGVyKGVsLCBkb21haW4sIFtcbiAgICB7IGljb246ICdwYXVzZScsIGxhYmVsOiAnU3RvcCBsZWFybmluZyBhbmQgcmV2aWV3Jywgb25DbGljazogKCkgPT4gaC5zdG9wTGVhcm5pbmcoZG9tYWluKSB9LFxuICAgIHsgaWNvbjogJ3RyYXNoJywgbGFiZWw6ICdEaXNjYXJkIHNhbXBsZXMnLCBvbkNsaWNrOiAoKSA9PiBoLmRpc2NhcmRMZWFybmluZyhkb21haW4pIH0sXG4gIF0sICdMZWFybmluZycpO1xuICBjb25zdCBuID0gaW5mby5wcm9ncmVzcz8uY291bnQgPz8gMDtcbiAgY29uc3QgYm94ID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAnd2Vic2l0ZS11c2FnZS1jYXJkJyB9KTtcbiAgYm94LmNyZWF0ZURpdih7IHRleHQ6IGBDb2xsZWN0aW5nIHNhbXBsZXMuIEF0ICR7TEVBUk4uc2FtcGxlc30gdGhlIHBsdWdpbiB3b3JrcyBvdXQgd2hhdCBpcyB1c2VmdWwgYW5kIGFza3MgeW91IHRvIHJldmlldyBpdC5gIH0pO1xuICB1aS5tZXRlcihib3gsIHsgbGF5b3V0OiAnc3RhY2tlZCcsIGxhYmVsOiAnU2FtcGxlcycsIHZhbHVlOiBwZXJjZW50KG4pLCB0ZXh0OiBgJHtufSBvZiAke0xFQVJOLnNhbXBsZXN9YCwgdG9uZTogJ2FjY2VudCcgfSk7XG4gIGJveC5jcmVhdGVEaXYoeyBjbHM6ICd3ZWJzaXRlLXVzYWdlLXN1YicsIHRleHQ6ICdTYW1wbGVzIHN0YXkgaW4gdGhlIGV4dGVuc2lvbiB1bnRpbCBsZWFybmluZyBlbmRzLicgfSk7XG4gIGNvbnN0IHNlZW4gPSBpbmZvLnByb2dyZXNzID8gYFNlZW4gc28gZmFyOiAke2luZm8ucHJvZ3Jlc3MucGFnZVR5cGVzfSBwYWdlIHR5cGVzLCAke2luZm8ucHJvZ3Jlc3MuY2xpY2tUYXJnZXRzfSBjbGljayB0YXJnZXRzLiBgIDogJyc7XG4gIGVsLmNyZWF0ZURpdih7IGNsczogJ3dlYnNpdGUtdXNhZ2Utc3ViJywgdGV4dDogYCR7c2Vlbn1OZXZlciBzYW1wbGVkOiBmaWVsZCB2YWx1ZXMsIHBhc3N3b3JkcywgY29va2llcywgdGV4dCB5b3UgdHlwZS5gIH0pO1xufVxuXG5mdW5jdGlvbiBmaWVsZFJvdyhwYXJlbnQ6IEhUTUxFbGVtZW50LCBoOiBMZWFybkhvc3QsIGRvbWFpbjogc3RyaW5nLCBmOiBQcm9maWxlRmllbGQsIGxvY2tlZDogYm9vbGVhbik6IHZvaWQge1xuICBjb25zdCBkZXRhaWwgPSBmLmtpbmQgPT09ICdjbGljaycgPyBgJHtmLnNvdXJjZX0gXHUwMEI3ICR7Zi50aW1lcyA/PyAwfSB0aW1lc2AgOiBgJHtmLnNvdXJjZX0gXHUwMEI3ICR7TWF0aC5yb3VuZChmLmNvdmVyYWdlICogMTAwKX0lYDtcbiAgbmV3IHVpLnNldHRpbmdzLnJvdyhwYXJlbnQpLnNldE5hbWUoZi5uYW1lKS5zZXREZXNjKGRldGFpbCkuYWRkVG9nZ2xlKCh0KSA9PiB0LnNldFZhbHVlKGYuZW5hYmxlZCkuc2V0RGlzYWJsZWQobG9ja2VkKS5vbkNoYW5nZSgodikgPT4gaC50b2dnbGVGaWVsZChkb21haW4sIGYua2V5LCB2KSkpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZHJhd1JldmlldyhlbDogSFRNTEVsZW1lbnQsIGg6IExlYXJuSG9zdCwgZG9tYWluOiBzdHJpbmcsIHA6IFByb2ZpbGUpOiB2b2lkIHtcbiAgY29uc3QgYWN0aXZlID0gcC5zdGF0dXMgPT09ICdhY3RpdmUnO1xuICBoLmhlYWRlcihlbCwgZG9tYWluLCBbeyBpY29uOiAndHJhc2gnLCBsYWJlbDogJ0Rpc2NhcmQgcHJvZmlsZScsIG9uQ2xpY2s6ICgpID0+IGguZGlzY2FyZExlYXJuaW5nKGRvbWFpbikgfV0sICdSZXZpZXcnKTtcbiAgaWYgKCFwLmZpZWxkcy5sZW5ndGgpIHtcbiAgICBjb25zdCBlbXB0eSA9IGVsLmNyZWF0ZURpdih7IGNsczogJ3dlYnNpdGUtdXNhZ2UtZW1wdHknIH0pO1xuICAgIHVpLmVtcHR5U3RhdGUoZW1wdHksICdOb3RoaW5nIHVzZWZ1bCBmb3VuZC4nKTtcbiAgICBlbXB0eS5jcmVhdGVEaXYoeyBjbHM6ICd3ZWJzaXRlLXVzYWdlLXN0ZXBzJywgdGV4dDogJ0V2ZXJ5IGZpZWxkIHdhcyBjb25zdGFudCwgbm9pc3kgb3IgbG9va2VkIGxpa2UgYSBzZWNyZXQuIE5vdGhpbmcgd2FzIHJlY29yZGVkIGZvciB0aGlzIHNpdGUuJyB9KTtcbiAgICB1aS5idXR0b24oZW1wdHksIHsgdGV4dDogJ0xlYXJuIGFnYWluJywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiAoKSA9PiBoLnJlbGVhcm4oZG9tYWluKSB9KTtcbiAgICByZXR1cm47XG4gIH1cbiAgZWwuY3JlYXRlRGl2KHsgY2xzOiAnd2Vic2l0ZS11c2FnZS1zdWInLCB0ZXh0OiBgRnJvbSAke3Auc2FtcGxlc30gc2FtcGxlcyB0aGUgcGx1Z2luIGtlcHQgJHtwLmZpZWxkcy5sZW5ndGh9IG9mICR7cC5maWVsZHMubGVuZ3RoICsgcC5kcm9wcGVkLmxlbmd0aH0gdGhpbmdzLiBTd2l0Y2ggb2ZmIGFueXRoaW5nIHlvdSBkbyBub3Qgd2FudCByZWNvcmRlZC5gIH0pO1xuICBjb25zdCBrZXB0ID0gdWkubGlzdEdyb3VwKGVsLCB7IHRpdGxlOiAnS2VwdCcsIGNvdW50OiBwLmZpZWxkcy5sZW5ndGggfSk7XG4gIGZvciAoY29uc3QgZiBvZiBwLmZpZWxkcykgZmllbGRSb3coa2VwdC5ib2R5LCBoLCBkb21haW4sIGYsIGZhbHNlKTtcbiAgaWYgKHAuZHJvcHBlZC5sZW5ndGgpIHtcbiAgICBjb25zdCBkID0gdWkuZGlzY2xvc3VyZShlbCwgeyB0aXRsZTogJ0Ryb3BwZWQnLCBzdW1tYXJ5OiBTdHJpbmcocC5kcm9wcGVkLmxlbmd0aCkgfSk7XG4gICAgZm9yIChjb25zdCBmIG9mIHAuZHJvcHBlZCkgdWkubGlzdFJvdyhkLmJvZHksIHsgdGl0bGU6IGYubmFtZSwgbWV0YTogZi5yZWFzb24gfSk7XG4gIH1cbiAgaWYgKCFhY3RpdmUpIHtcbiAgICBjb25zdCBmb290ID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAnd2Vic2l0ZS11c2FnZS1mb290JyB9KTtcbiAgICB1aS5idXR0b24oZm9vdCwgeyB0ZXh0OiAnU3RhcnQgcmVjb3JkaW5nJywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiAoKSA9PiBoLnN0YXJ0UmVjb3JkaW5nKGRvbWFpbikgfSk7XG4gIH1cbn1cbiIsICIvLyBUaGUgc2NvcmVyOiBwdXJlIGZ1bmN0aW9ucyBmcm9tIHNhbXBsZXMgdG8gYSBwcm9maWxlLiBObyBuZXR3b3JrLCBubyBtb2RlbCwgbm8gY2xvY2sgZXhjZXB0IHRoZSBgbm93YCBpdCBpcyBnaXZlbi5cbi8vIFJ1bGVzICh0aHJlc2hvbGRzIGFyZSBpbiBMRUFSTik6IGtlZXAgYSBmaWVsZCBwcmVzZW50IGluIGVub3VnaCBzYW1wbGVzIG9mIGl0cyBwYWdlIHR5cGUsIGRyb3AgY29uc3RhbnRzLCBub2lzZSwgc2VjcmV0cyBhbmRcbi8vIGxvbmcgdGV4dDsga2VlcCBhIGNsaWNrIHRhcmdldCBzZWVuIHNldmVyYWwgdGltZXMuIFRoZSByZXZpZXcgc2hvd3MgcmVhc29ucywgbmV2ZXIgc2FtcGxlZCB2YWx1ZXMuXG5pbXBvcnQgeyBMRUFSTiwgbG9va3NOb2lzeSwgbG9va3NTZWNyZXQsIHNlY3Rpb25PZiwgdHlwZSBEcm9wcGVkRmllbGQsIHR5cGUgUHJvZmlsZSwgdHlwZSBQcm9maWxlRmllbGQsIHR5cGUgU2FtcGxlIH0gZnJvbSAnQGhlbGVuaXRlL3VzYWdlLXNjaGVtYSc7XG5cbmNvbnN0IE5BTUVTOiBSZWNvcmQ8c3RyaW5nLCB7IG5hbWU6IHN0cmluZzsgc291cmNlOiBzdHJpbmcgfT4gPSB7XG4gIHRpdGxlOiB7IG5hbWU6ICdQYWdlIHRpdGxlJywgc291cmNlOiAnUGFnZSB0aXRsZScgfSxcbiAgaDE6IHsgbmFtZTogJ0hlYWRsaW5lJywgc291cmNlOiAnaDEnIH0sXG4gIGgyOiB7IG5hbWU6ICdTdWJoZWFkaW5nJywgc291cmNlOiAnaDInIH0sXG4gIGF1dGhvcjogeyBuYW1lOiAnQnlsaW5lJywgc291cmNlOiAnYVtyZWw9YXV0aG9yXScgfSxcbiAgJ29nOnR5cGUnOiB7IG5hbWU6ICdQYWdlIGtpbmQnLCBzb3VyY2U6ICdvZzp0eXBlJyB9LFxuICAnbGQ6dHlwZSc6IHsgbmFtZTogJ1N0cnVjdHVyZWQgdHlwZScsIHNvdXJjZTogJ0pTT04tTEQgQHR5cGUnIH0sXG4gICdsZDpoZWFkbGluZSc6IHsgbmFtZTogJ1N0cnVjdHVyZWQgaGVhZGxpbmUnLCBzb3VyY2U6ICdKU09OLUxEIGhlYWRsaW5lJyB9LFxuICBzZWN0aW9uOiB7IG5hbWU6ICdBcnRpY2xlIHNlY3Rpb24nLCBzb3VyY2U6ICdVUkwgcGF0aCcgfSxcbn07XG5jb25zdCBDT05TRU5UID0gL1xcYihhY2NlcHR8YWdyZWV8Y29uc2VudHxjb29raWVzP3xkaXNtaXNzfGdvdCBpdHxjbG9zZXxyZWplY3R8ZGVjbGluZSlcXGIvaTtcblxuY29uc3QgZGVzY3JpYmUgPSAoa2V5OiBzdHJpbmcpID0+IE5BTUVTW2tleV0gPz8geyBuYW1lOiBrZXkucmVwbGFjZSgvXlthLXpdKzovLCAnJyksIHNvdXJjZToga2V5IH07XG5cbmludGVyZmFjZSBDYW5kaWRhdGUge1xuICAvKiogVmFsdWUgcGVyIHNhbXBsZSB0aGF0IGhhcyBpdCwgYW5kIHRoZSBwYWdlIHR5cGUgb2YgZWFjaC4gKi9cbiAgdmFsdWVzOiBzdHJpbmdbXTtcbiAgdHlwZXM6IHN0cmluZ1tdO1xufVxuXG5mdW5jdGlvbiBwYWdlQ2FuZGlkYXRlcyhwYWdlczogRXh0cmFjdDxTYW1wbGUsIHsgazogJ3BhZ2UnIH0+W10pOiBNYXA8c3RyaW5nLCBDYW5kaWRhdGU+IHtcbiAgY29uc3Qgb3V0ID0gbmV3IE1hcDxzdHJpbmcsIENhbmRpZGF0ZT4oKTtcbiAgY29uc3QgYWRkID0gKGtleTogc3RyaW5nLCB2YWx1ZTogc3RyaW5nLCB0eXBlOiBzdHJpbmcpID0+IHtcbiAgICBjb25zdCBjID0gb3V0LmdldChrZXkpID8/IHsgdmFsdWVzOiBbXSwgdHlwZXM6IFtdIH07XG4gICAgYy52YWx1ZXMucHVzaCh2YWx1ZSk7XG4gICAgYy50eXBlcy5wdXNoKHR5cGUpO1xuICAgIG91dC5zZXQoa2V5LCBjKTtcbiAgfTtcbiAgZm9yIChjb25zdCBzIG9mIHBhZ2VzKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMocy5mKSkgYWRkKGssIHYsIHMucCk7XG4gICAgY29uc3Qgc2VjID0gc2VjdGlvbk9mKHMucCk7XG4gICAgaWYgKHNlYykgYWRkKCdzZWN0aW9uJywgc2VjLCBzLnApO1xuICB9XG4gIHJldHVybiBvdXQ7XG59XG5cbi8qKiBDb3ZlcmFnZSBvZiBhIGZpZWxkOiBpdHMgYmVzdCBzaGFyZSBvZiB0aGUgc2FtcGxlcyBvZiBvbmUgcGFnZSB0eXBlICh0eXBlcyB3aXRoIGZld2VyIHRoYW4gMyBzYW1wbGVzIGFyZSBpZ25vcmVkIHdoZW4gb3RoZXJzIGV4aXN0KS4gKi9cbmZ1bmN0aW9uIGNvdmVyYWdlT2YoYzogQ2FuZGlkYXRlLCBwZXJUeXBlOiBNYXA8c3RyaW5nLCBudW1iZXI+KTogbnVtYmVyIHtcbiAgY29uc3QgaGF2ZSA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG4gIGZvciAoY29uc3QgdCBvZiBjLnR5cGVzKSBoYXZlLnNldCh0LCAoaGF2ZS5nZXQodCkgPz8gMCkgKyAxKTtcbiAgY29uc3QgYmlnID0gWy4uLnBlclR5cGUuZW50cmllcygpXS5maWx0ZXIoKFssIG5dKSA9PiBuID49IDMpO1xuICBjb25zdCBwb29sID0gYmlnLmxlbmd0aCA/IGJpZyA6IFsuLi5wZXJUeXBlLmVudHJpZXMoKV07XG4gIHJldHVybiBNYXRoLm1heCgwLCAuLi5wb29sLm1hcCgoW3QsIG5dKSA9PiAoaGF2ZS5nZXQodCkgPz8gMCkgLyBuKSk7XG59XG5cbi8qKiBXaHkgYSBmaWVsZCBpcyBub3Qga2VwdCwgb3IgbnVsbCB3aGVuIGl0IGlzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRyb3BSZWFzb24odmFsdWVzOiBzdHJpbmdbXSwgY292ZXJhZ2U6IG51bWJlcik6IHN0cmluZyB8IG51bGwge1xuICBpZiAoY292ZXJhZ2UgPCBMRUFSTi5jb3ZlcmFnZSkgcmV0dXJuICdyYXJlJztcbiAgaWYgKHZhbHVlcy5zb21lKGxvb2tzU2VjcmV0KSkgcmV0dXJuICdsb29rcyBsaWtlIGEgc2VjcmV0JztcbiAgY29uc3QgYXZnID0gdmFsdWVzLnJlZHVjZSgobiwgdikgPT4gbiArIHYubGVuZ3RoLCAwKSAvIHZhbHVlcy5sZW5ndGg7XG4gIGlmIChhdmcgPiBMRUFSTi5tYXhWYWx1ZSkgcmV0dXJuICd0b28gbG9uZyc7XG4gIGlmICh2YWx1ZXMuZmlsdGVyKGxvb2tzTm9pc3kpLmxlbmd0aCAvIHZhbHVlcy5sZW5ndGggPiAwLjUpIHJldHVybiAnY2hhbmdlcyBvbiBldmVyeSBsb2FkJztcbiAgaWYgKG5ldyBTZXQodmFsdWVzKS5zaXplID09PSAxICYmIHZhbHVlcy5sZW5ndGggPj0gTEVBUk4uY29uc3RhbnRNaW4pIHJldHVybiAnY29uc3RhbnQgb24gZXZlcnkgcGFnZSc7XG4gIHJldHVybiBudWxsO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gc2NvcmVTYW1wbGVzKGRvbWFpbjogc3RyaW5nLCBzYW1wbGVzOiBTYW1wbGVbXSwgbm93OiBudW1iZXIpOiBQcm9maWxlIHtcbiAgY29uc3QgcGFnZXMgPSBzYW1wbGVzLmZpbHRlcigocyk6IHMgaXMgRXh0cmFjdDxTYW1wbGUsIHsgazogJ3BhZ2UnIH0+ID0+IHMuayA9PT0gJ3BhZ2UnKTtcbiAgY29uc3QgY2xpY2tzID0gc2FtcGxlcy5maWx0ZXIoKHMpOiBzIGlzIEV4dHJhY3Q8U2FtcGxlLCB7IGs6ICdjbGljaycgfT4gPT4gcy5rID09PSAnY2xpY2snKTtcbiAgY29uc3QgcGVyVHlwZSA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG4gIGZvciAoY29uc3QgcyBvZiBwYWdlcykgcGVyVHlwZS5zZXQocy5wLCAocGVyVHlwZS5nZXQocy5wKSA/PyAwKSArIDEpO1xuICBjb25zdCBmaWVsZHM6IFByb2ZpbGVGaWVsZFtdID0gW107XG4gIGNvbnN0IGRyb3BwZWQ6IERyb3BwZWRGaWVsZFtdID0gW107XG5cbiAgZm9yIChjb25zdCBba2V5LCBjXSBvZiBwYWdlQ2FuZGlkYXRlcyhwYWdlcykpIHtcbiAgICBjb25zdCBjb3ZlcmFnZSA9IGNvdmVyYWdlT2YoYywgcGVyVHlwZSk7XG4gICAgY29uc3QgeyBuYW1lLCBzb3VyY2UgfSA9IGRlc2NyaWJlKGtleSk7XG4gICAgY29uc3QgcmVhc29uID0gZHJvcFJlYXNvbihjLnZhbHVlcywgY292ZXJhZ2UpO1xuICAgIGlmIChyZWFzb24pIGRyb3BwZWQucHVzaCh7IGtleSwgbmFtZSwgcmVhc29uIH0pO1xuICAgIGVsc2UgZmllbGRzLnB1c2goeyBrZXksIG5hbWUsIHNvdXJjZSwga2luZDogJ2ZpZWxkJywgY292ZXJhZ2U6IE1hdGgucm91bmQoY292ZXJhZ2UgKiAxMDApIC8gMTAwLCBlbmFibGVkOiB0cnVlIH0pO1xuICB9XG5cbiAgY29uc3Qgc2VlbiA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG4gIGZvciAoY29uc3QgcyBvZiBjbGlja3MpIHNlZW4uc2V0KHMubGFiZWwsIChzZWVuLmdldChzLmxhYmVsKSA/PyAwKSArIDEpO1xuICBmb3IgKGNvbnN0IFtsYWJlbCwgdGltZXNdIG9mIHNlZW4pIHtcbiAgICBjb25zdCBrZXkgPSBgY2xpY2s6JHtsYWJlbH1gO1xuICAgIGNvbnN0IG5hbWUgPSBgJHtsYWJlbH0gYnV0dG9uYDtcbiAgICBjb25zdCByZWFzb24gPSBsb29rc1NlY3JldChsYWJlbCkgPyAnbG9va3MgbGlrZSBhIHNlY3JldCcgOiBsb29rc05vaXN5KGxhYmVsKSA/ICdjaGFuZ2VzIG9uIGV2ZXJ5IGxvYWQnIDogQ09OU0VOVC50ZXN0KGxhYmVsKSA/ICdiYW5uZXIgb3IgY29uc2VudCBjb250cm9sJyA6IHRpbWVzIDwgTEVBUk4uY2xpY2tNaW4gPyAncmFyZScgOiBudWxsO1xuICAgIGlmIChyZWFzb24pIGRyb3BwZWQucHVzaCh7IGtleSwgbmFtZSwgcmVhc29uIH0pO1xuICAgIGVsc2UgZmllbGRzLnB1c2goeyBrZXksIG5hbWUsIHNvdXJjZTogYGNsaWNrIFx1MjAxQyR7bGFiZWx9XHUyMDFEYCwga2luZDogJ2NsaWNrJywgY292ZXJhZ2U6IDAsIHRpbWVzLCBlbmFibGVkOiB0cnVlIH0pO1xuICB9XG4gIGZpZWxkcy5zb3J0KChhLCBiKSA9PiBOdW1iZXIoYS5raW5kID09PSAnY2xpY2snKSAtIE51bWJlcihiLmtpbmQgPT09ICdjbGljaycpIHx8IGIuY292ZXJhZ2UgLSBhLmNvdmVyYWdlIHx8IGEua2V5LmxvY2FsZUNvbXBhcmUoYi5rZXkpKTtcbiAgcmV0dXJuIHsgdjogMSwgZG9tYWluLCBzdGF0dXM6ICdyZXZpZXcnLCBzYW1wbGVzOiBzYW1wbGVzLmxlbmd0aCwgY3JlYXRlZDogbm93LCBmaWVsZHMsIGRyb3BwZWQgfTtcbn1cbiIsICIvLyBSZWFkcywgd3JpdGVzIGFuZCByZW1vdmVzIHRoZSBsZWFybmluZyBmaWxlcyBpbiB0aGUgdmF1bHQgZm9sZGVyLCBhbmQgdHVybnMgYSBzYW1wbGVzIGZpbGUgaW50byBhIHByb2ZpbGUuXG5pbXBvcnQgeyBMRUFSTiwgTEVBUk5JTkdfRk9MREVSLCBQUk9GSUxFU19GT0xERVIsIFVTQUdFX0ZPTERFUiwgcGFyc2VQcm9maWxlLCBwYXJzZVByb2dyZXNzLCBwYXJzZVNhbXBsZXMsIHByb2ZpbGVGaWxlTmFtZSwgcHJvZ3Jlc3NGaWxlTmFtZSwgc2FtcGxlc0ZpbGVOYW1lLCBzZXJpYWxpemVQcm9maWxlLCB0eXBlIExlYXJuUHJvZ3Jlc3MsIHR5cGUgUHJvZmlsZSwgdHlwZSBVc2FnZUNvbmZpZyB9IGZyb20gJ0BoZWxlbml0ZS91c2FnZS1zY2hlbWEnO1xuaW1wb3J0IHsgc2NvcmVTYW1wbGVzIH0gZnJvbSAnLi9zY29yZSc7XG5pbXBvcnQgdHlwZSB7IEZpbGVBZGFwdGVyIH0gZnJvbSAnLi4vc3RvcmUnO1xuXG5leHBvcnQgdHlwZSBMZWFyblBoYXNlID0gJ2xlYXJuaW5nJyB8ICdyZXZpZXcnIHwgJ2FjdGl2ZSc7XG5cbmV4cG9ydCBjbGFzcyBQcm9maWxlU3RvcmUge1xuICBjb25zdHJ1Y3Rvcihwcml2YXRlIGZzOiBGaWxlQWRhcHRlciwgcHJpdmF0ZSBmb2xkZXIgPSBVU0FHRV9GT0xERVIpIHt9XG5cbiAgcHJpdmF0ZSBsZWFybiA9IChuYW1lOiBzdHJpbmcpID0+IGAke3RoaXMuZm9sZGVyfS8ke0xFQVJOSU5HX0ZPTERFUn0vJHtuYW1lfWA7XG4gIHByaXZhdGUgcHJvZiA9IChkb21haW46IHN0cmluZykgPT4gYCR7dGhpcy5mb2xkZXJ9LyR7UFJPRklMRVNfRk9MREVSfS8ke3Byb2ZpbGVGaWxlTmFtZShkb21haW4pfWA7XG5cbiAgcHJpdmF0ZSBhc3luYyByZWFkSWYocGF0aDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmcgfCBudWxsPiB7XG4gICAgcmV0dXJuIChhd2FpdCB0aGlzLmZzLmV4aXN0cyhwYXRoKSkgPyB0aGlzLmZzLnJlYWQocGF0aCkgOiBudWxsO1xuICB9XG4gIHByaXZhdGUgYXN5bmMgcmVtb3ZlSWYocGF0aDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGF3YWl0IHRoaXMuZnMuZXhpc3RzKHBhdGgpKSBhd2FpdCB0aGlzLmZzLnJlbW92ZShwYXRoKTtcbiAgfVxuXG4gIGFzeW5jIHByb2ZpbGUoZG9tYWluOiBzdHJpbmcpOiBQcm9taXNlPFByb2ZpbGUgfCBudWxsPiB7XG4gICAgcmV0dXJuIHBhcnNlUHJvZmlsZShhd2FpdCB0aGlzLnJlYWRJZih0aGlzLnByb2YoZG9tYWluKSkpO1xuICB9XG4gIGFzeW5jIHByb2dyZXNzKGRvbWFpbjogc3RyaW5nKTogUHJvbWlzZTxMZWFyblByb2dyZXNzIHwgbnVsbD4ge1xuICAgIHJldHVybiBwYXJzZVByb2dyZXNzKGF3YWl0IHRoaXMucmVhZElmKHRoaXMubGVhcm4ocHJvZ3Jlc3NGaWxlTmFtZShkb21haW4pKSkpO1xuICB9XG5cbiAgYXN5bmMgc2F2ZVByb2ZpbGUocDogUHJvZmlsZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGRpciA9IGAke3RoaXMuZm9sZGVyfS8ke1BST0ZJTEVTX0ZPTERFUn1gO1xuICAgIGlmICghKGF3YWl0IHRoaXMuZnMuZXhpc3RzKGRpcikpKSBhd2FpdCB0aGlzLmZzLm1rZGlyKGRpcik7XG4gICAgYXdhaXQgdGhpcy5mcy53cml0ZSh0aGlzLnByb2YocC5kb21haW4pLCBzZXJpYWxpemVQcm9maWxlKHApKTtcbiAgfVxuXG4gIC8qKiBTd2l0Y2hlcyBvbmUgZmllbGQgb2YgYSBwcm9maWxlIG9uIG9yIG9mZi4gKi9cbiAgYXN5bmMgdG9nZ2xlKGRvbWFpbjogc3RyaW5nLCBrZXk6IHN0cmluZywgZW5hYmxlZDogYm9vbGVhbik6IFByb21pc2U8UHJvZmlsZSB8IG51bGw+IHtcbiAgICBjb25zdCBwID0gYXdhaXQgdGhpcy5wcm9maWxlKGRvbWFpbik7XG4gICAgaWYgKCFwKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBuZXh0ID0geyAuLi5wLCBmaWVsZHM6IHAuZmllbGRzLm1hcCgoZikgPT4gKGYua2V5ID09PSBrZXkgPyB7IC4uLmYsIGVuYWJsZWQgfSA6IGYpKSB9O1xuICAgIGF3YWl0IHRoaXMuc2F2ZVByb2ZpbGUobmV4dCk7XG4gICAgcmV0dXJuIG5leHQ7XG4gIH1cblxuICBhc3luYyBzdGFydChkb21haW46IHN0cmluZyk6IFByb21pc2U8UHJvZmlsZSB8IG51bGw+IHtcbiAgICBjb25zdCBwID0gYXdhaXQgdGhpcy5wcm9maWxlKGRvbWFpbik7XG4gICAgaWYgKCFwKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBuZXh0OiBQcm9maWxlID0geyAuLi5wLCBzdGF0dXM6ICdhY3RpdmUnIH07XG4gICAgYXdhaXQgdGhpcy5zYXZlUHJvZmlsZShuZXh0KTtcbiAgICByZXR1cm4gbmV4dDtcbiAgfVxuXG4gIC8qKlxuICAgKiBTY29yZXMgYSBmaW5pc2hlZCBzYW1wbGVzIGZpbGUgaW50byBhIHByb2ZpbGUgaW4gcmV2aWV3LCB0aGVuIGRlbGV0ZXMgdGhlIHNhbXBsZXMgYW5kIHByb2dyZXNzIGZpbGVzLiBgc2NvcmVkYCB3aGVuIGFcbiAgICogcHJvZmlsZSB3YXMgd3JpdHRlbiwgYGRpc2NhcmRlZGAgd2hlbiB0aGVyZSB3ZXJlIHRvbyBmZXcgc2FtcGxlcyB0byByZXZpZXcsIGBub25lYCB3aGVuIHRoZXJlIGlzIG5vIHNhbXBsZXMgZmlsZS5cbiAgICovXG4gIGFzeW5jIHNjb3JlUGVuZGluZyhkb21haW46IHN0cmluZywgbm93ID0gRGF0ZS5ub3coKSk6IFByb21pc2U8J3Njb3JlZCcgfCAnZGlzY2FyZGVkJyB8ICdub25lJz4ge1xuICAgIGNvbnN0IHBhdGggPSB0aGlzLmxlYXJuKHNhbXBsZXNGaWxlTmFtZShkb21haW4pKTtcbiAgICBjb25zdCByYXcgPSBhd2FpdCB0aGlzLnJlYWRJZihwYXRoKTtcbiAgICBpZiAocmF3ID09PSBudWxsKSByZXR1cm4gJ25vbmUnO1xuICAgIGNvbnN0IGZpbGUgPSBwYXJzZVNhbXBsZXMocmF3KTtcbiAgICBjb25zdCBlbm91Z2ggPSAhIWZpbGUgJiYgZmlsZS5zYW1wbGVzLmxlbmd0aCA+PSBMRUFSTi5taW5TYW1wbGVzO1xuICAgIGlmIChmaWxlICYmIGVub3VnaCkgYXdhaXQgdGhpcy5zYXZlUHJvZmlsZShzY29yZVNhbXBsZXMoZG9tYWluLCBmaWxlLnNhbXBsZXMsIG5vdykpO1xuICAgIGF3YWl0IHRoaXMucmVtb3ZlSWYocGF0aCk7XG4gICAgYXdhaXQgdGhpcy5yZW1vdmVJZih0aGlzLmxlYXJuKHByb2dyZXNzRmlsZU5hbWUoZG9tYWluKSkpO1xuICAgIHJldHVybiBlbm91Z2ggPyAnc2NvcmVkJyA6ICdkaXNjYXJkZWQnO1xuICB9XG5cbiAgLyoqIERlbGV0ZXMgdGhlIHByb2ZpbGUsIHByb2dyZXNzIGFuZCBzYW1wbGVzIGZvciBhIHNpdGUuICovXG4gIGFzeW5jIGRpc2NhcmQoZG9tYWluOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCB0aGlzLnJlbW92ZUlmKHRoaXMucHJvZihkb21haW4pKTtcbiAgICBhd2FpdCB0aGlzLnJlbW92ZUlmKHRoaXMubGVhcm4oc2FtcGxlc0ZpbGVOYW1lKGRvbWFpbikpKTtcbiAgICBhd2FpdCB0aGlzLnJlbW92ZUlmKHRoaXMubGVhcm4ocHJvZ3Jlc3NGaWxlTmFtZShkb21haW4pKSk7XG4gIH1cblxuICAvKiogRXZlcnkgcHJvZmlsZSBpbiB0aGUgZm9sZGVyLCBieSBkb21haW4uICovXG4gIGFzeW5jIGFsbCgpOiBQcm9taXNlPFByb2ZpbGVbXT4ge1xuICAgIGNvbnN0IGRpciA9IGAke3RoaXMuZm9sZGVyfS8ke1BST0ZJTEVTX0ZPTERFUn1gO1xuICAgIGlmICghKGF3YWl0IHRoaXMuZnMuZXhpc3RzKGRpcikpKSByZXR1cm4gW107XG4gICAgY29uc3Qgb3V0OiBQcm9maWxlW10gPSBbXTtcbiAgICBmb3IgKGNvbnN0IGYgb2YgKGF3YWl0IHRoaXMuZnMubGlzdChkaXIpKS5maWxlcykge1xuICAgICAgY29uc3QgcCA9IHBhcnNlUHJvZmlsZShhd2FpdCB0aGlzLmZzLnJlYWQoZikpO1xuICAgICAgaWYgKHApIG91dC5wdXNoKHApO1xuICAgIH1cbiAgICByZXR1cm4gb3V0O1xuICB9XG5cbiAgLyoqIFRoZSBwaGFzZSBvZiBhIHNpdGU6IGxlYXJuaW5nIHdoaWxlIGl0IGlzIG9uIHRoZSBjb25maWcncyBsZWFybiBsaXN0LCBlbHNlIGJ5IGl0cyBwcm9maWxlLiAqL1xuICBhc3luYyBwaGFzZShkb21haW46IHN0cmluZywgY29uZmlnOiBVc2FnZUNvbmZpZyk6IFByb21pc2U8eyBwaGFzZTogTGVhcm5QaGFzZTsgcHJvZmlsZTogUHJvZmlsZSB8IG51bGw7IHByb2dyZXNzOiBMZWFyblByb2dyZXNzIHwgbnVsbCB9IHwgbnVsbD4ge1xuICAgIGNvbnN0IHByb2ZpbGUgPSBhd2FpdCB0aGlzLnByb2ZpbGUoZG9tYWluKTtcbiAgICBpZiAoY29uZmlnLmxlYXJuU2l0ZXMuaW5jbHVkZXMoZG9tYWluKSAmJiAhcHJvZmlsZSkgcmV0dXJuIHsgcGhhc2U6ICdsZWFybmluZycsIHByb2ZpbGU6IG51bGwsIHByb2dyZXNzOiBhd2FpdCB0aGlzLnByb2dyZXNzKGRvbWFpbikgfTtcbiAgICByZXR1cm4gcHJvZmlsZSA/IHsgcGhhc2U6IHByb2ZpbGUuc3RhdHVzLCBwcm9maWxlLCBwcm9ncmVzczogbnVsbCB9IDogbnVsbDtcbiAgfVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBRUEsSUFBQUEsbUJBQTJDO0FBQzNDLElBQUFDLG1CQUFtQjs7O0FDQ1osSUFBTSxRQUFRO0FBQUE7QUFBQSxFQUVuQixTQUFTO0FBQUE7QUFBQSxFQUVULFlBQVk7QUFBQTtBQUFBLEVBRVosVUFBVTtBQUFBO0FBQUEsRUFFVixhQUFhO0FBQUE7QUFBQSxFQUViLFVBQVU7QUFBQTtBQUFBLEVBRVYsVUFBVTtBQUFBO0FBQUEsRUFFVixVQUFVO0FBQ1o7QUFFTyxJQUFNLGtCQUFrQjtBQUN4QixJQUFNLGtCQUFrQjtBQUN4QixJQUFNLGtCQUFrQixDQUFDLFdBQTJCLEdBQUcsTUFBTTtBQUM3RCxJQUFNLG1CQUFtQixDQUFDLFdBQTJCLEdBQUcsTUFBTTtBQUM5RCxJQUFNLGtCQUFrQixDQUFDLFdBQTJCLEdBQUcsTUFBTTtBQUVwRSxJQUFNLFFBQVE7QUFDZCxJQUFNLE1BQU07QUFDWixJQUFNLFdBQVc7QUFDakIsSUFBTSxPQUFPO0FBQ2IsSUFBTSxNQUFNO0FBQ1osSUFBTSxXQUFXO0FBR1YsU0FBUyxZQUFZLE9BQXdCO0FBQ2xELFFBQU0sSUFBSSxNQUFNLEtBQUs7QUFDckIsTUFBSSxDQUFDLEVBQUcsUUFBTztBQUNmLE1BQUksTUFBTSxLQUFLLENBQUMsS0FBSyxJQUFJLEtBQUssQ0FBQyxLQUFLLFNBQVMsS0FBSyxDQUFDLEtBQUssU0FBUyxLQUFLLENBQUMsS0FBSyxLQUFLLEtBQUssQ0FBQyxFQUFHLFFBQU87QUFDakcsUUFBTSxTQUFTLEVBQUUsUUFBUSxVQUFVLEVBQUU7QUFDckMsTUFBSSxjQUFjLEtBQUssTUFBTSxLQUFLLGFBQWEsS0FBSyxDQUFDLEVBQUcsUUFBTztBQUMvRCxNQUFJLElBQUksS0FBSyxDQUFDLEVBQUcsUUFBTztBQUV4QixTQUFPLENBQUMsS0FBSyxLQUFLLENBQUMsS0FBSyxFQUFFLFVBQVUsTUFBTSxzQkFBc0IsS0FBSyxDQUFDLEtBQUssS0FBSyxLQUFLLENBQUMsS0FBSyxXQUFXLEtBQUssQ0FBQztBQUM5RztBQUdPLFNBQVMsV0FBVyxPQUF3QjtBQUNqRCxRQUFNLElBQUksTUFBTSxLQUFLO0FBQ3JCLE1BQUksQ0FBQyxFQUFHLFFBQU87QUFDZixNQUFJLEtBQUssS0FBSyxDQUFDLEtBQUssSUFBSSxLQUFLLENBQUMsS0FBSyxXQUFXLEtBQUssQ0FBQyxFQUFHLFFBQU87QUFDOUQsTUFBSSxDQUFDLEtBQUssS0FBSyxDQUFDLEtBQUssRUFBRSxVQUFVLE1BQU0sS0FBSyxLQUFLLENBQUMsS0FBSyxXQUFXLEtBQUssQ0FBQyxLQUFLLENBQUMseUJBQXlCLEtBQUssRUFBRSxRQUFRLE9BQU8sRUFBRSxDQUFDLEVBQUcsUUFBTztBQUMxSSxRQUFNLFFBQVEsRUFBRSxRQUFRLGVBQWUsRUFBRTtBQUN6QyxTQUFPLEVBQUUsVUFBVSxLQUFLLE1BQU0sU0FBUyxFQUFFLFNBQVM7QUFDcEQ7QUFHTyxTQUFTLFVBQVUsU0FBZ0M7QUFDeEQsUUFBTSxPQUFPLFFBQVEsTUFBTSxHQUFHLEVBQUUsQ0FBQyxFQUFFLE1BQU0sR0FBRyxFQUFFLE9BQU8sT0FBTztBQUM1RCxTQUFPLEtBQUssU0FBUyxLQUFLLENBQUMsS0FBSyxDQUFDLEVBQUUsV0FBVyxHQUFHLElBQUksS0FBSyxDQUFDLElBQUk7QUFDakU7QUFtREEsSUFBTSxNQUFNLENBQUMsR0FBWSxNQUFjLE1BQU0sYUFBNkIsT0FBTyxNQUFNLFlBQVksRUFBRSxLQUFLLElBQUksRUFBRSxLQUFLLEVBQUUsTUFBTSxHQUFHLEdBQUcsSUFBSTtBQUdoSSxTQUFTLFlBQVksR0FBdUI7QUFDakQsTUFBSSxDQUFDLEtBQUssT0FBTyxNQUFNLFNBQVUsUUFBTztBQUN4QyxRQUFNLElBQUksSUFBSSxFQUFFLEdBQUcsR0FBRztBQUN0QixNQUFJLENBQUMsRUFBRyxRQUFPO0FBQ2YsTUFBSSxFQUFFLE1BQU0sU0FBUztBQUNuQixVQUFNLFFBQVEsSUFBSSxFQUFFLE9BQU8sRUFBRTtBQUM3QixVQUFNLE1BQU0sSUFBSSxFQUFFLEtBQUssRUFBRTtBQUN6QixXQUFPLFNBQVMsT0FBTyxDQUFDLFlBQVksS0FBSyxJQUFJLEVBQUUsR0FBRyxTQUFTLEdBQUcsT0FBTyxJQUFJLElBQUk7QUFBQSxFQUMvRTtBQUNBLE1BQUksRUFBRSxNQUFNLFVBQVUsQ0FBQyxFQUFFLEtBQUssT0FBTyxFQUFFLE1BQU0sU0FBVSxRQUFPO0FBQzlELFFBQU0sSUFBNEIsQ0FBQztBQUNuQyxhQUFXLENBQUMsS0FBSyxHQUFHLEtBQUssT0FBTyxRQUFRLEVBQUUsQ0FBQyxHQUFHO0FBQzVDLFVBQU0sSUFBSSxJQUFJLEdBQUc7QUFDakIsUUFBSSxDQUFDLEtBQUssQ0FBQyxrQkFBa0IsS0FBSyxHQUFHLEVBQUc7QUFDeEMsUUFBSSxZQUFZLENBQUMsRUFBRyxRQUFPO0FBQzNCLE1BQUUsR0FBRyxJQUFJO0FBQUEsRUFDWDtBQUNBLFNBQU8sRUFBRSxHQUFHLFFBQVEsR0FBRyxFQUFFO0FBQzNCO0FBRU8sU0FBUyxhQUFhLEtBQW9EO0FBQy9FLE1BQUk7QUFDRixVQUFNLElBQUksS0FBSyxNQUFNLE9BQU8sRUFBRTtBQUM5QixRQUFJLENBQUMsS0FBSyxPQUFPLEVBQUUsV0FBVyxZQUFZLENBQUMsTUFBTSxRQUFRLEVBQUUsT0FBTyxFQUFHLFFBQU87QUFDNUUsVUFBTSxVQUFVLEVBQUUsUUFBUSxJQUFJLFdBQVcsRUFBRSxPQUFPLENBQUMsTUFBa0MsQ0FBQyxDQUFDLENBQUM7QUFDeEYsV0FBTyxFQUFFLEdBQUcsR0FBRyxRQUFRLEVBQUUsUUFBUSxRQUFRO0FBQUEsRUFDM0MsUUFBUTtBQUNOLFdBQU87QUFBQSxFQUNUO0FBQ0Y7QUFHTyxTQUFTLGNBQWMsS0FBc0Q7QUFDbEYsTUFBSTtBQUNGLFVBQU0sSUFBSSxLQUFLLE1BQU0sT0FBTyxFQUFFO0FBQzlCLFFBQUksQ0FBQyxLQUFLLE9BQU8sRUFBRSxXQUFXLFNBQVUsUUFBTztBQUMvQyxVQUFNLElBQUksQ0FBQyxNQUFnQixPQUFPLE1BQU0sWUFBWSxPQUFPLFNBQVMsQ0FBQyxLQUFLLEtBQUssSUFBSSxLQUFLLE1BQU0sQ0FBQyxJQUFJO0FBQ25HLFdBQU8sRUFBRSxHQUFHLEdBQUcsUUFBUSxFQUFFLFFBQVEsT0FBTyxFQUFFLEVBQUUsS0FBSyxHQUFHLFFBQVEsRUFBRSxFQUFFLE1BQU0sS0FBSyxNQUFNLFNBQVMsV0FBVyxFQUFFLEVBQUUsU0FBUyxHQUFHLGNBQWMsRUFBRSxFQUFFLFlBQVksR0FBRyxTQUFTLEVBQUUsRUFBRSxPQUFPLEVBQUU7QUFBQSxFQUM5SyxRQUFRO0FBQ04sV0FBTztBQUFBLEVBQ1Q7QUFDRjtBQUdPLFNBQVMsYUFBYSxLQUFnRDtBQUMzRSxNQUFJO0FBQ0YsVUFBTSxJQUFJLEtBQUssTUFBTSxPQUFPLEVBQUU7QUFDOUIsUUFBSSxDQUFDLEtBQUssT0FBTyxFQUFFLFdBQVcsWUFBWSxDQUFDLE1BQU0sUUFBUSxFQUFFLE1BQU0sRUFBRyxRQUFPO0FBQzNFLFVBQU0sU0FBeUIsQ0FBQztBQUNoQyxlQUFXLEtBQUssRUFBRSxRQUFRO0FBQ3hCLFlBQU0sTUFBTSxJQUFJLEdBQUcsS0FBSyxFQUFFO0FBQzFCLFVBQUksQ0FBQyxJQUFLO0FBQ1YsYUFBTyxLQUFLLEVBQUUsS0FBSyxNQUFNLElBQUksRUFBRSxNQUFNLEVBQUUsS0FBSyxLQUFLLFFBQVEsSUFBSSxFQUFFLFFBQVEsRUFBRSxLQUFLLElBQUksTUFBTSxFQUFFLFNBQVMsVUFBVSxVQUFVLFNBQVMsVUFBVSxPQUFPLEVBQUUsYUFBYSxXQUFXLEVBQUUsV0FBVyxHQUFHLE9BQU8sT0FBTyxFQUFFLFVBQVUsV0FBVyxFQUFFLFFBQVEsUUFBVyxTQUFTLEVBQUUsWUFBWSxLQUFLLENBQUM7QUFBQSxJQUNwUjtBQUNBLFVBQU0sV0FBMkIsTUFBTSxRQUFRLEVBQUUsT0FBTyxJQUFJLEVBQUUsVUFBVSxDQUFDLEdBQUcsUUFBUSxDQUFDLE1BQVksSUFBSSxHQUFHLEtBQUssRUFBRSxJQUFJLENBQUMsRUFBRSxLQUFLLElBQUksRUFBRSxLQUFLLEVBQUUsR0FBSSxNQUFNLElBQUksRUFBRSxNQUFNLEVBQUUsS0FBSyxFQUFFLEtBQUssUUFBUSxJQUFJLEVBQUUsUUFBUSxFQUFFLEtBQUssR0FBRyxDQUFDLElBQUksQ0FBQyxDQUFFO0FBQ3BOLFdBQU8sRUFBRSxHQUFHLEdBQUcsUUFBUSxFQUFFLFFBQVEsUUFBUSxFQUFFLFdBQVcsV0FBVyxXQUFXLFVBQVUsU0FBUyxPQUFPLEVBQUUsWUFBWSxXQUFXLEVBQUUsVUFBVSxHQUFHLFNBQVMsT0FBTyxFQUFFLFlBQVksV0FBVyxFQUFFLFVBQVUsR0FBRyxRQUFRLFFBQVE7QUFBQSxFQUN4TixRQUFRO0FBQ04sV0FBTztBQUFBLEVBQ1Q7QUFDRjtBQUNPLElBQU0sbUJBQW1CLENBQUMsTUFBdUIsS0FBSyxVQUFVLEdBQUcsTUFBTSxDQUFDOzs7QUN4SzFFLElBQU0sZUFBZTtBQUNyQixJQUFNLGNBQWM7QUFJcEIsSUFBTSxlQUFlLENBQUMsUUFBUSxVQUFVLFlBQVksVUFBVSxRQUFRLFVBQVUsV0FBVyxTQUFTLE1BQU07QUFFMUcsSUFBTSxhQUFhLENBQUMsUUFBUSxRQUFRLFNBQVMsU0FBUyxXQUFXLFFBQVEsYUFBYSxPQUFPO0FBZ0U3RixJQUFNLGlCQUE4QixFQUFFLEdBQUcsR0FBRyxRQUFRLE9BQU8sYUFBYSxDQUFDLFlBQVksR0FBRyxZQUFZLENBQUMsR0FBRyxZQUFZLENBQUMsR0FBRyxXQUFXLENBQUMsR0FBRyxTQUFTLEVBQUU7QUFFekosSUFBTSxXQUFXO0FBQ2pCLElBQU0sT0FBTyxDQUFDLEdBQVksTUFBTSxhQUFrQyxPQUFPLE1BQU0sWUFBWSxFQUFFLEtBQUssSUFBSSxFQUFFLEtBQUssRUFBRSxNQUFNLEdBQUcsR0FBRyxJQUFJO0FBQy9ILElBQU0sUUFBUSxDQUFDLE1BQW9DLE9BQU8sTUFBTSxZQUFZLE9BQU8sU0FBUyxDQUFDLEtBQUssS0FBSyxJQUFJLEtBQUssTUFBTSxDQUFDLElBQUk7QUFDM0gsSUFBTSxNQUFNO0FBR0wsU0FBUyxnQkFBZ0IsT0FBdUI7QUFDckQsTUFBSSxPQUFPLE1BQU0sS0FBSyxFQUFFLFlBQVk7QUFDcEMsTUFBSSxDQUFDLEtBQU0sUUFBTztBQUNsQixNQUFJLEtBQUssU0FBUyxLQUFLLEdBQUc7QUFDeEIsUUFBSTtBQUNGLGFBQU8sSUFBSSxJQUFJLElBQUksRUFBRTtBQUFBLElBQ3ZCLFFBQVE7QUFDTixhQUFPO0FBQUEsSUFDVDtBQUFBLEVBQ0Y7QUFDQSxTQUFPLEtBQUssUUFBUSxVQUFVLEVBQUUsRUFBRSxRQUFRLFNBQVMsRUFBRSxFQUFFLFFBQVEsT0FBTyxFQUFFO0FBQ3hFLFNBQU8sZ0JBQWdCLEtBQUssSUFBSSxLQUFLLEtBQUssU0FBUyxHQUFHLElBQUksT0FBTztBQUNuRTtBQUdPLElBQU0sY0FBYyxDQUFDLFFBQWdCLFNBQTBCLFdBQVcsUUFBUSxPQUFPLFNBQVMsSUFBSSxJQUFJLEVBQUU7QUFHNUcsU0FBUyxVQUFVLE1BQXNCO0FBQzlDLFFBQU0sTUFBTSxLQUFLLE1BQU0sTUFBTSxFQUFFLENBQUMsS0FBSztBQUNyQyxTQUFPLElBQUksTUFBTSxHQUFHLEdBQUc7QUFDekI7QUFZTyxTQUFTLFVBQVUsTUFBNkI7QUFDckQsUUFBTSxJQUFJLHNDQUFzQyxLQUFLLElBQUk7QUFDekQsU0FBTyxJQUFJLEVBQUUsQ0FBQyxJQUFJO0FBQ3BCO0FBR08sU0FBUyxXQUFXLE1BQWlDO0FBQzFELE1BQUk7QUFDSixNQUFJO0FBQ0YsUUFBSSxLQUFLLE1BQU0sSUFBSTtBQUFBLEVBQ3JCLFFBQVE7QUFDTixXQUFPO0FBQUEsRUFDVDtBQUNBLE1BQUksQ0FBQyxLQUFLLE9BQU8sTUFBTSxTQUFVLFFBQU87QUFDeEMsUUFBTSxTQUFTLE9BQU8sRUFBRSxXQUFXLFdBQVcsZ0JBQWdCLEVBQUUsTUFBTSxJQUFJO0FBQzFFLFFBQU0sS0FBSyxNQUFNLEVBQUUsRUFBRTtBQUNyQixNQUFJLENBQUMsVUFBVSxPQUFPLFVBQWEsT0FBTyxFQUFFLFFBQVEsWUFBWSxDQUFDLElBQUksS0FBSyxFQUFFLEdBQUcsRUFBRyxRQUFPO0FBQ3pGLE1BQUksRUFBRSxNQUFNLFFBQVE7QUFDbEIsVUFBTSxPQUFPLE1BQU0sRUFBRSxJQUFJO0FBQ3pCLFdBQU8sU0FBUyxTQUFZLE9BQU8sRUFBRSxHQUFHLFFBQVEsSUFBSSxLQUFLLEVBQUUsS0FBSyxRQUFRLEtBQUs7QUFBQSxFQUMvRTtBQUNBLE1BQUksRUFBRSxNQUFNLFFBQVE7QUFDbEIsVUFBTSxTQUFpQyxDQUFDO0FBQ3hDLGVBQVcsQ0FBQyxHQUFHLENBQUMsS0FBSyxPQUFPLFFBQVEsRUFBRSxVQUFVLENBQUMsQ0FBQyxHQUFHO0FBQ25ELFlBQU0sSUFBSSxLQUFLLEdBQUcsR0FBRztBQUNyQixVQUFJLEtBQUssa0JBQWtCLEtBQUssQ0FBQyxLQUFLLENBQUMsWUFBWSxDQUFDLEVBQUcsUUFBTyxDQUFDLElBQUk7QUFBQSxJQUNyRTtBQUNBLFdBQU8sT0FBTyxLQUFLLE1BQU0sRUFBRSxTQUFTLEVBQUUsR0FBRyxRQUFRLElBQUksS0FBSyxFQUFFLEtBQUssUUFBUSxNQUFNLFVBQVUsT0FBTyxFQUFFLFNBQVMsV0FBVyxFQUFFLE9BQU8sR0FBRyxHQUFHLE9BQU8sSUFBSTtBQUFBLEVBQ2xKO0FBQ0EsTUFBSSxFQUFFLE1BQU0sVUFBVSxDQUFFLGFBQW1DLFNBQVMsRUFBRSxNQUFNLEVBQUcsUUFBTztBQUN0RixRQUFNLEtBQUssS0FBSyxFQUFFLElBQUksRUFBRTtBQUN4QixRQUFNLFFBQVEsS0FBSyxFQUFFLEtBQUs7QUFDMUIsTUFBSSxDQUFDLE1BQU0sQ0FBQyxNQUFPLFFBQU87QUFDMUIsUUFBTSxLQUFnQixFQUFFLEdBQUcsUUFBUSxJQUFJLEtBQUssRUFBRSxLQUFLLFFBQVEsTUFBTSxVQUFVLE9BQU8sRUFBRSxTQUFTLFdBQVcsRUFBRSxPQUFPLEdBQUcsR0FBRyxRQUFRLEVBQUUsUUFBUSxJQUFJLE1BQU07QUFDbkosUUFBTSxNQUFNLEtBQUssRUFBRSxLQUFLLEVBQUU7QUFDMUIsUUFBTSxTQUFTLEtBQUssRUFBRSxRQUFRLEVBQUU7QUFDaEMsUUFBTSxRQUFRLEtBQUssRUFBRSxPQUFPLEVBQUU7QUFDOUIsUUFBTSxhQUFhLE9BQU8sRUFBRSxlQUFlLFdBQVcsZ0JBQWdCLEVBQUUsVUFBVSxJQUFJO0FBQ3RGLE1BQUksSUFBSyxJQUFHLE1BQU07QUFDbEIsTUFBSSxPQUFRLElBQUcsU0FBUztBQUN4QixNQUFJLE1BQU8sSUFBRyxRQUFRO0FBQ3RCLE1BQUssV0FBaUMsU0FBUyxFQUFFLEtBQUssRUFBRyxJQUFHLFFBQVEsRUFBRTtBQUN0RSxNQUFJLFdBQVksSUFBRyxhQUFhO0FBQ2hDLE1BQUksRUFBRSxTQUFTLEtBQU0sSUFBRyxPQUFPO0FBQy9CLFFBQU0sUUFBUSxPQUFPLEVBQUUsVUFBVSxZQUFZLE9BQU8sU0FBUyxFQUFFLEtBQUssSUFBSSxLQUFLLE1BQU0sRUFBRSxLQUFLLElBQUk7QUFDOUYsUUFBTSxXQUFXLE1BQU0sRUFBRSxRQUFRO0FBQ2pDLE1BQUksVUFBVSxPQUFXLElBQUcsUUFBUTtBQUNwQyxNQUFJLGFBQWEsT0FBVyxJQUFHLFdBQVc7QUFDMUMsU0FBTztBQUNUO0FBS08sU0FBUyxZQUFZLGFBQW1DO0FBQzdELFFBQU0sTUFBb0IsQ0FBQztBQUMzQixhQUFXLFFBQVEsWUFBWSxNQUFNLElBQUksR0FBRztBQUMxQyxRQUFJLENBQUMsS0FBSyxLQUFLLEVBQUc7QUFDbEIsVUFBTSxLQUFLLFdBQVcsSUFBSTtBQUMxQixRQUFJLEdBQUksS0FBSSxLQUFLLEVBQUU7QUFBQSxFQUNyQjtBQUNBLFNBQU87QUFDVDtBQUVBLElBQU0sUUFBUSxDQUFDLE1BQTBCLE1BQU0sUUFBUSxDQUFDLElBQUksQ0FBQyxHQUFHLElBQUksSUFBSSxFQUFFLElBQUksQ0FBQyxNQUFPLE9BQU8sTUFBTSxXQUFXLGdCQUFnQixDQUFDLElBQUksRUFBRyxFQUFFLE9BQU8sT0FBTyxDQUFDLENBQUMsSUFBSSxDQUFDO0FBR3RKLFNBQVMsWUFBWSxLQUE2QztBQUN2RSxNQUFJLENBQUMsSUFBSyxRQUFPLEVBQUUsR0FBRyxnQkFBZ0IsYUFBYSxDQUFDLEdBQUcsZUFBZSxXQUFXLEVBQUU7QUFDbkYsTUFBSTtBQUNGLFVBQU0sSUFBSSxLQUFLLE1BQU0sR0FBRztBQUN4QixXQUFPO0FBQUEsTUFDTCxHQUFHO0FBQUEsTUFDSCxRQUFRLEdBQUcsV0FBVztBQUFBLE1BQ3RCLGFBQWEsTUFBTSxRQUFRLEdBQUcsV0FBVyxJQUFJLE1BQU0sRUFBRSxXQUFXLElBQUksQ0FBQyxHQUFHLGVBQWUsV0FBVztBQUFBLE1BQ2xHLFlBQVksTUFBTSxHQUFHLFVBQVU7QUFBQSxNQUMvQixZQUFZLE1BQU0sR0FBRyxVQUFVO0FBQUEsTUFDL0IsV0FBVyxNQUFNLEdBQUcsU0FBUztBQUFBLE1BQzdCLFNBQVMsTUFBTSxHQUFHLE9BQU8sS0FBSztBQUFBLElBQ2hDO0FBQUEsRUFDRixRQUFRO0FBQ04sV0FBTyxFQUFFLEdBQUcsZ0JBQWdCLGFBQWEsQ0FBQyxHQUFHLGVBQWUsV0FBVyxFQUFFO0FBQUEsRUFDM0U7QUFDRjtBQUVPLElBQU0sa0JBQWtCLENBQUMsTUFBMkIsS0FBSyxVQUFVLEdBQUcsTUFBTSxDQUFDOzs7QUN2TTdFLElBQU0sYUFBdUMsRUFBRSxPQUFPLEdBQUcsTUFBTSxHQUFHLE9BQU8sSUFBSSxTQUFTLElBQUksTUFBTSxLQUFLLEtBQUssRUFBRTtBQUc1RyxJQUFNLGFBQWE7QUFFMUIsSUFBTSxLQUFLLENBQUMsTUFBYyxPQUFPLENBQUMsRUFBRSxTQUFTLEdBQUcsR0FBRztBQUM1QyxJQUFNLFlBQVksQ0FBQyxNQUFvQixHQUFHLEVBQUUsWUFBWSxDQUFDLElBQUksR0FBRyxFQUFFLFNBQVMsSUFBSSxDQUFDLENBQUMsSUFBSSxHQUFHLEVBQUUsUUFBUSxDQUFDLENBQUM7QUFFcEcsU0FBUyxXQUFXLE9BQWUsR0FBbUI7QUFDM0QsUUFBTSxDQUFDLEdBQUcsR0FBRyxDQUFDLElBQUksTUFBTSxNQUFNLEdBQUcsRUFBRSxJQUFJLE1BQU07QUFDN0MsU0FBTyxVQUFVLElBQUksS0FBSyxHQUFHLElBQUksR0FBRyxJQUFJLENBQUMsQ0FBQztBQUM1QztBQUVPLElBQU0sYUFBYSxDQUFDLE9BQWlCLFVBQTJCLFdBQVcsS0FBSyxJQUFJLFdBQVcsT0FBTyxXQUFXLEtBQUssSUFBSSxDQUFDLElBQUk7QUFXL0gsU0FBUyxlQUFlLFFBQXNCLE9BQWlCLE9BQThCO0FBQ2xHLFFBQU0sT0FBTyxXQUFXLE9BQU8sS0FBSztBQUNwQyxRQUFNLFdBQVcsV0FBVyxPQUFPLENBQUM7QUFDcEMsUUFBTSxLQUFLLG9CQUFJLElBQXdGO0FBQ3ZHLFFBQU0sTUFBTSxDQUFDLE1BQWM7QUFDekIsUUFBSSxJQUFJLEdBQUcsSUFBSSxDQUFDO0FBQ2hCLFFBQUksQ0FBQyxFQUFHLElBQUcsSUFBSSxHQUFJLElBQUksRUFBRSxNQUFNLEdBQUcsTUFBTSxvQkFBSSxJQUFJLEdBQUcsTUFBTSxvQkFBSSxJQUFJLEdBQUcsT0FBTyxvQkFBSSxJQUFJLEVBQUUsQ0FBRTtBQUN2RixXQUFPO0FBQUEsRUFDVDtBQUNBLGFBQVcsS0FBSyxRQUFRO0FBQ3RCLFVBQU0sSUFBSSxJQUFJLEVBQUUsTUFBTTtBQUN0QixRQUFJLEVBQUUsT0FBTyxZQUFZLEVBQUUsT0FBTyxNQUFPLEdBQUUsS0FBSyxJQUFJLEVBQUUsR0FBRztBQUN6RCxRQUFJLEVBQUUsTUFBTSxRQUFRLEVBQUUsTUFBTSxNQUFPO0FBQ25DLE1BQUUsS0FBSyxJQUFJLEVBQUUsR0FBRztBQUNoQixRQUFJLEVBQUUsTUFBTSxPQUFRLEdBQUUsUUFBUSxFQUFFO0FBQUEsUUFDM0IsR0FBRSxNQUFNLElBQUksRUFBRSxNQUFNLFNBQVMsRUFBRSxLQUFLLElBQUksRUFBRSxFQUFFLEdBQUcsRUFBRSxJQUFJLEVBQUU7QUFBQSxFQUM5RDtBQUNBLFNBQU8sQ0FBQyxHQUFHLEdBQUcsUUFBUSxDQUFDLEVBQ3BCLE9BQU8sQ0FBQyxDQUFDLEVBQUUsQ0FBQyxNQUFNLEVBQUUsS0FBSyxPQUFPLENBQUMsRUFDakMsSUFBSSxDQUFDLENBQUMsUUFBUSxDQUFDLE9BQU8sRUFBRSxRQUFRLFlBQVksRUFBRSxNQUFNLFVBQVUsRUFBRSxLQUFLLE1BQU0sT0FBTyxFQUFFLE1BQU0sTUFBTSxPQUFPLEVBQUUsS0FBSyxRQUFRLFdBQVcsRUFBRSxFQUNuSSxLQUFLLENBQUMsR0FBRyxNQUFNLE9BQU8sRUFBRSxLQUFLLElBQUksT0FBTyxFQUFFLEtBQUssS0FBSyxFQUFFLGFBQWEsRUFBRSxjQUFjLEVBQUUsT0FBTyxjQUFjLEVBQUUsTUFBTSxDQUFDO0FBQ3hIO0FBUU8sSUFBTSxrQkFBMkIsRUFBRSxPQUFPLE9BQU8sS0FBSyxJQUFJLFFBQVEsTUFBTTtBQUV4RSxJQUFNLFNBQVMsQ0FBQyxNQUFrQyxFQUFFLE1BQU07QUFHMUQsU0FBUyxXQUFXLE9BQWlGO0FBQzFHLFFBQU0sU0FBUyxvQkFBSSxJQUE0RDtBQUMvRSxhQUFXLEtBQUssQ0FBQyxHQUFHLEtBQUssRUFBRSxLQUFLLENBQUMsR0FBRyxNQUFNLEVBQUUsS0FBSyxFQUFFLEVBQUUsR0FBRztBQUN0RCxVQUFNLElBQUksT0FBTyxJQUFJLEVBQUUsRUFBRSxLQUFLLEVBQUUsTUFBTSxNQUFNLE9BQU8sTUFBTTtBQUN6RCxRQUFJLEVBQUUsV0FBVyxTQUFVLEdBQUUsT0FBTztBQUFBLGFBQzNCLEVBQUUsV0FBVyxXQUFZLEdBQUUsT0FBTztBQUFBLGFBQ2xDLEVBQUUsV0FBVyxTQUFVLEdBQUUsT0FBTztBQUFBLGFBQ2hDLEVBQUUsV0FBVyxPQUFRLEdBQUUsUUFBUTtBQUFBLGFBQy9CLEVBQUUsV0FBVyxTQUFVLEdBQUUsUUFBUTtBQUMxQyxXQUFPLElBQUksRUFBRSxJQUFJLENBQUM7QUFBQSxFQUNwQjtBQUNBLFNBQU87QUFDVDtBQUdPLFNBQVMsWUFBWSxRQUFzQixRQUF1QixHQUFZLE9BQTRCO0FBQy9HLFFBQU0sT0FBTyxXQUFXLEVBQUUsT0FBTyxLQUFLO0FBQ3RDLFFBQU0sTUFBTSxPQUFPLE9BQU8sTUFBTSxFQUFFLE9BQU8sQ0FBQyxPQUFPLENBQUMsVUFBVSxZQUFZLEVBQUUsUUFBUSxNQUFNLE1BQU0sRUFBRSxPQUFPLEtBQUs7QUFFNUcsUUFBTSxTQUFTLFdBQVcsR0FBRztBQUM3QixRQUFNLE9BQU8sSUFBSSxPQUFPLENBQUMsTUFBTTtBQUM3QixRQUFJLEVBQUUsTUFBTSxLQUFNLFFBQU87QUFDekIsUUFBSSxFQUFFLE9BQU8sRUFBRSxRQUFRLEVBQUUsSUFBSyxRQUFPO0FBQ3JDLFVBQU0sS0FBSyxPQUFPLElBQUksRUFBRSxFQUFFO0FBQzFCLFFBQUksRUFBRSxXQUFXLE9BQVEsUUFBTyxFQUFFLFdBQVc7QUFDN0MsUUFBSSxFQUFFLFdBQVcsUUFBUyxRQUFPLElBQUksU0FBUyxRQUFRLEVBQUUsV0FBVztBQUNuRSxRQUFJLEVBQUUsV0FBVyxXQUFZLFFBQU8sSUFBSSxTQUFTLFVBQVUsRUFBRSxXQUFXO0FBQ3hFLFFBQUksRUFBRSxXQUFXLFFBQVMsUUFBTyxJQUFJLFVBQVUsUUFBUSxFQUFFLFdBQVc7QUFDcEUsV0FBTztBQUFBLEVBQ1QsQ0FBQztBQUNELFNBQU8sS0FBSyxLQUFLLENBQUMsR0FBRyxNQUFNLEVBQUUsS0FBSyxFQUFFLEVBQUU7QUFDeEM7QUFhQSxJQUFNLGdCQUFnQixDQUFDLE1BQWMsT0FBeUI7QUFDNUQsUUFBTSxNQUFnQixDQUFDO0FBQ3ZCLE1BQUksQ0FBQyxHQUFHLENBQUMsSUFBSSxLQUFLLE1BQU0sR0FBRyxDQUFDLEVBQUUsTUFBTSxHQUFHLEVBQUUsSUFBSSxNQUFNO0FBQ25ELFFBQU0sQ0FBQyxJQUFJLEVBQUUsSUFBSSxHQUFHLE1BQU0sR0FBRyxDQUFDLEVBQUUsTUFBTSxHQUFHLEVBQUUsSUFBSSxNQUFNO0FBQ3JELFNBQU8sSUFBSSxNQUFPLE1BQU0sTUFBTSxLQUFLLElBQUs7QUFDdEMsUUFBSSxLQUFLLEdBQUcsQ0FBQyxJQUFJLEdBQUcsQ0FBQyxDQUFDLEVBQUU7QUFDeEIsUUFBSSxFQUFFLElBQUksR0FBSSxDQUFDLElBQUksR0FBSTtBQUFBLEVBQ3pCO0FBQ0EsU0FBTztBQUNUO0FBR08sU0FBUyxTQUFTLFFBQXNCLFFBQXVCLEdBQVksT0FBeUI7QUFDekcsUUFBTSxRQUFRLFlBQVksUUFBUSxRQUFRLEVBQUUsR0FBRyxHQUFHLFFBQVEsTUFBTSxHQUFHLEtBQUs7QUFDeEUsUUFBTSxTQUFTLFdBQVcsWUFBWSxRQUFRLFFBQVEsRUFBRSxHQUFHLEdBQUcsT0FBTyxPQUFPLFFBQVEsTUFBTSxHQUFHLEtBQUssQ0FBQztBQUNuRyxRQUFNLFNBQVMsb0JBQUksSUFBWTtBQUMvQixRQUFNLFFBQVEsb0JBQUksSUFBWTtBQUM5QixRQUFNLFdBQVcsb0JBQUksSUFBWTtBQUNqQyxRQUFNLFFBQVEsb0JBQUksSUFBWTtBQUM5QixRQUFNLFdBQVcsb0JBQUksSUFBeUI7QUFDOUMsUUFBTSxPQUFPLG9CQUFJLElBQXlCO0FBQzFDLFFBQU0sT0FBTyxvQkFBSSxJQUF5QjtBQUMxQyxRQUFNLE1BQU0sQ0FBQyxHQUE2QixHQUF1QixPQUFlO0FBQzlFLFFBQUksQ0FBQyxFQUFHO0FBQ1IsS0FBQyxFQUFFLElBQUksQ0FBQyxLQUFLLEVBQUUsSUFBSSxHQUFHLG9CQUFJLElBQUksQ0FBQyxFQUFFLElBQUksQ0FBQyxHQUFJLElBQUksRUFBRTtBQUFBLEVBQ2xEO0FBQ0EsYUFBVyxLQUFLLE9BQU87QUFDckIsVUFBTSxLQUFLLE9BQU8sSUFBSSxFQUFFLEVBQUU7QUFDMUIsUUFBSSxFQUFFLFdBQVcsT0FBUSxRQUFPLElBQUksRUFBRSxFQUFFO0FBQ3hDLFFBQUksRUFBRSxXQUFXLFlBQVksSUFBSSxTQUFTLEtBQU0sQ0FBQyxNQUFNLElBQUksRUFBRSxFQUFFLEdBQUcsSUFBSSxVQUFVLEVBQUUsSUFBSSxNQUFNLEdBQUcsQ0FBQyxHQUFHLEVBQUUsRUFBRTtBQUN2RyxRQUFJLEVBQUUsV0FBVyxjQUFjLElBQUksU0FBUyxPQUFRLFVBQVMsSUFBSSxFQUFFLEVBQUU7QUFDckUsUUFBSSxFQUFFLFdBQVcsVUFBVSxJQUFJLE1BQU8sT0FBTSxJQUFJLEVBQUUsRUFBRTtBQUNwRCxRQUFJLE1BQU0sRUFBRSxLQUFLLEVBQUUsRUFBRTtBQUNyQixRQUFJLE1BQU0sRUFBRSxZQUFZLEVBQUUsRUFBRTtBQUFBLEVBQzlCO0FBQ0EsUUFBTSxPQUFPLENBQUMsTUFDWixDQUFDLEdBQUcsRUFBRSxRQUFRLENBQUMsRUFBRSxJQUFJLENBQUMsQ0FBQyxHQUFHLENBQUMsTUFBTSxDQUFDLEdBQUcsRUFBRSxJQUFJLENBQXFCLEVBQUUsS0FBSyxDQUFDLEdBQUcsTUFBTSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsS0FBSyxFQUFFLENBQUMsRUFBRSxjQUFjLEVBQUUsQ0FBQyxDQUFDLENBQUMsRUFBRSxNQUFNLEdBQUcsQ0FBQztBQUN0SSxRQUFNLE9BQU8sV0FBVyxFQUFFLE9BQU8sS0FBSyxLQUFLLENBQUMsR0FBRyxTQUFTLEtBQUssQ0FBQyxFQUFFLEtBQUssRUFBRSxDQUFDLEtBQUs7QUFDN0UsUUFBTSxTQUFTLGNBQWMsTUFBTSxLQUFLLEVBQUUsTUFBTSxHQUFHO0FBQ25ELFNBQU87QUFBQSxJQUNMLFFBQVEsT0FBTztBQUFBLElBQ2YsT0FBTyxNQUFNO0FBQUEsSUFDYixVQUFVLFNBQVM7QUFBQSxJQUNuQixPQUFPLE1BQU07QUFBQSxJQUNiLGVBQWUsT0FBTyxJQUFJLENBQUMsTUFBTSxDQUFDLEdBQUcsU0FBUyxJQUFJLENBQUMsR0FBRyxRQUFRLENBQUMsQ0FBQztBQUFBLElBQ2hFLFNBQVMsS0FBSyxJQUFJO0FBQUEsSUFDbEIsWUFBWSxLQUFLLElBQUk7QUFBQSxFQUN2QjtBQUNGO0FBR08sU0FBUyxPQUFPLFFBQXNCLFFBQWlDO0FBQzVFLFFBQU0sSUFBSSxvQkFBSSxJQUFvQjtBQUNsQyxhQUFXLEtBQUssT0FBUSxLQUFJLE9BQU8sQ0FBQyxLQUFLLEVBQUUsUUFBUSxDQUFDLFVBQVUsWUFBWSxFQUFFLFFBQVEsTUFBTSxHQUFJLEdBQUUsSUFBSSxFQUFFLE1BQU0sRUFBRSxJQUFJLEVBQUUsR0FBRyxLQUFLLEtBQUssQ0FBQztBQUNsSSxTQUFPLENBQUMsR0FBRyxFQUFFLFFBQVEsQ0FBQyxFQUFFLEtBQUssQ0FBQyxHQUFHLE1BQU0sRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEtBQUssRUFBRSxDQUFDLEVBQUUsY0FBYyxFQUFFLENBQUMsQ0FBQyxDQUFDLEVBQUUsSUFBSSxDQUFDLENBQUMsQ0FBQyxNQUFNLENBQUM7QUFDaEc7QUFFTyxTQUFTLGVBQWUsTUFBc0I7QUFDbkQsTUFBSSxPQUFPLEdBQUksUUFBTyxHQUFHLEtBQUssTUFBTSxJQUFJLENBQUM7QUFDekMsUUFBTSxJQUFJLEtBQUssTUFBTSxPQUFPLEVBQUU7QUFDOUIsTUFBSSxJQUFJLEdBQUksUUFBTyxHQUFHLENBQUM7QUFDdkIsUUFBTSxJQUFJLEtBQUssTUFBTSxJQUFJLEVBQUU7QUFDM0IsU0FBTyxJQUFJLEtBQUssR0FBRyxDQUFDLEtBQUssSUFBSSxFQUFFLE1BQU0sR0FBRyxDQUFDO0FBQzNDOzs7QUNyS0EsSUFBTSxVQUFVLENBQUMsTUFBdUI7QUFDdEMsUUFBTSxJQUFJLE1BQU0sVUFBYSxNQUFNLE9BQU8sS0FBSyxPQUFPLENBQUM7QUFDdkQsU0FBTyxTQUFTLEtBQUssQ0FBQyxJQUFJLElBQUksRUFBRSxRQUFRLE1BQU0sSUFBSSxDQUFDLE1BQU07QUFDM0Q7QUFFQSxJQUFNLFVBQVUsQ0FBQyxPQUFPLFFBQVEsVUFBVSxhQUFhLFNBQVMsVUFBVSxTQUFTLFFBQVEsZUFBZSxRQUFRLFNBQVMsWUFBWSxXQUFXLE1BQU07QUFFakosU0FBUyxNQUFNLE9BQTRCO0FBQ2hELFFBQU0sT0FBTyxNQUFNO0FBQUEsSUFBSSxDQUFDLE1BQ3RCLENBQUMsRUFBRSxLQUFLLElBQUksS0FBSyxFQUFFLEVBQUUsRUFBRSxZQUFZLEdBQUcsRUFBRSxRQUFRLEVBQUUsS0FBSyxFQUFFLE9BQU8sRUFBRSxRQUFRLEVBQUUsT0FBTyxFQUFFLE9BQU8sRUFBRSxZQUFZLEVBQUUsT0FBTyxTQUFTLElBQUksRUFBRSxPQUFPLEVBQUUsVUFBVSxFQUFFLElBQUksRUFBRSxJQUFJLEVBQUUsSUFBSSxPQUFPLEVBQUUsS0FBSyxHQUFHO0FBQUEsRUFDMUw7QUFDQSxTQUFPLENBQUMsUUFBUSxLQUFLLEdBQUcsR0FBRyxHQUFHLElBQUksRUFBRSxLQUFLLElBQUksSUFBSTtBQUNuRDtBQUVBLElBQU0sT0FBTyxDQUFDLE1BQWlCLEdBQUcsRUFBRSxNQUFNLFFBQVEsV0FBVyxHQUFHLENBQUMsR0FBRyxFQUFFLE1BQU0sT0FBTyxFQUFFLEdBQUcsTUFBTSxFQUFFO0FBR3pGLFNBQVMsYUFBYSxPQUFlLE9BQW9CLEdBQXFCO0FBQ25GLFFBQU0sU0FBUyxXQUFXLEtBQUs7QUFDL0IsUUFBTSxPQUFPLG9CQUFJLElBQVk7QUFDN0IsUUFBTSxhQUFhLE1BQ2hCLE9BQU8sQ0FBQyxNQUFNLEVBQUUsV0FBVyxZQUFZLE9BQU8sSUFBSSxFQUFFLEVBQUUsR0FBRyxTQUFTLFFBQVEsQ0FBQyxLQUFLLElBQUksRUFBRSxFQUFFLEtBQUssS0FBSyxJQUFJLEVBQUUsRUFBRSxDQUFDLEVBQzNHLEtBQUssQ0FBQyxHQUFHLE9BQU8sRUFBRSxTQUFTLE1BQU0sRUFBRSxTQUFTLEVBQUUsRUFDOUMsTUFBTSxHQUFHLEVBQUU7QUFDZCxRQUFNLFFBQVE7QUFBQSxJQUNaLG9CQUFvQixLQUFLO0FBQUEsSUFDekI7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQSxhQUFhLEVBQUUsTUFBTTtBQUFBLElBQ3JCLFlBQVksRUFBRSxLQUFLO0FBQUEsSUFDbkIsZUFBZSxFQUFFLFFBQVE7QUFBQSxJQUN6QixZQUFZLEVBQUUsS0FBSztBQUFBLElBQ25CO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBLEdBQUcsRUFBRSxjQUFjLElBQUksQ0FBQyxDQUFDLEdBQUcsQ0FBQyxNQUFNLEtBQUssQ0FBQyxLQUFLLENBQUMsRUFBRTtBQUFBLElBQ2pEO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBLEdBQUksRUFBRSxRQUFRLFNBQVMsRUFBRSxRQUFRLElBQUksQ0FBQyxDQUFDLEdBQUcsQ0FBQyxNQUFNLE9BQU8sQ0FBQyxLQUFLLENBQUMsRUFBRSxJQUFJLENBQUMsWUFBWTtBQUFBLElBQ2xGO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBLEdBQUksRUFBRSxXQUFXLFNBQVMsRUFBRSxXQUFXLElBQUksQ0FBQyxDQUFDLEdBQUcsQ0FBQyxNQUFNLEtBQUssQ0FBQyxLQUFLLENBQUMsRUFBRSxJQUFJLENBQUMsWUFBWTtBQUFBLElBQ3RGO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBLEdBQUksV0FBVyxTQUFTLFdBQVcsSUFBSSxDQUFDLE1BQU0sS0FBSyxLQUFLLENBQUMsQ0FBQyxHQUFHLEVBQUUsVUFBVSxTQUFZLEtBQUssRUFBRSxLQUFLLFlBQVksRUFBRSxFQUFFLElBQUksQ0FBQyxZQUFZO0FBQUEsSUFDbEk7QUFBQSxFQUNGO0FBQ0EsU0FBTyxNQUFNLEtBQUssSUFBSTtBQUN4Qjs7O0FDekRBLHNCQUEyQztBQUMzQyxzQkFBbUI7QUFJWixJQUFNLGlCQUF5QyxFQUFFLEtBQUssU0FBUyxNQUFNLFdBQVcsT0FBTyxZQUFZLE9BQU8sU0FBUztBQUVuSCxJQUFNLGtCQUFOLGNBQThCLGlDQUFpQjtBQUFBLEVBQ3BELFlBQVksS0FBa0IsUUFBNEI7QUFDeEQsVUFBTSxLQUFLLE1BQU07QUFEVztBQUFBLEVBRTlCO0FBQUEsRUFGOEI7QUFBQSxFQUk5QixVQUFnQjtBQUNkLFNBQUssS0FBSyxLQUFLO0FBQUEsRUFDakI7QUFBQSxFQUVBLE1BQWMsT0FBc0I7QUFDbEMsVUFBTSxLQUFLLEtBQUs7QUFDaEIsVUFBTSxTQUFTLE1BQU0sS0FBSyxPQUFPLE1BQU0sRUFBRSxXQUFXO0FBQ3BELFVBQU0sTUFBTSxHQUFHO0FBQ2YsT0FBRyxNQUFNO0FBQ1QsVUFBTSxPQUFPLE9BQU8sVUFBa0M7QUFDcEQsWUFBTSxLQUFLLE9BQU8sTUFBTSxFQUFFLFdBQVcsRUFBRSxHQUFHLFFBQVEsR0FBRyxNQUFNLENBQUM7QUFDNUQsWUFBTSxLQUFLLEtBQUs7QUFBQSxJQUNsQjtBQUVBLFVBQU0sTUFBTSxtQkFBRyxTQUFTLFFBQVEsSUFBSSxXQUFXO0FBQy9DLFFBQUksbUJBQUcsU0FBUyxJQUFJLEdBQUcsRUFBRSxRQUFRLGlCQUFpQixFQUFFLFFBQVEsa0NBQWtDLEVBQUUsVUFBVSxDQUFDLE1BQU0sRUFBRSxTQUFTLE9BQU8sTUFBTSxFQUFFLFNBQVMsQ0FBQyxNQUFNLEtBQUssS0FBSyxFQUFFLFFBQVEsRUFBRSxDQUFDLENBQUMsQ0FBQztBQUNwTCxTQUFLLFNBQVMsS0FBSywyQkFBMkIsdURBQXVELE9BQU8sYUFBYSxDQUFDLFNBQVMsS0FBSyxFQUFFLGFBQWEsS0FBSyxDQUFDLENBQUM7QUFDOUosU0FBSyxTQUFTLEtBQUssZ0JBQWdCLGlEQUFpRCxPQUFPLFlBQVksQ0FBQyxTQUFTLEtBQUssRUFBRSxZQUFZLEtBQUssQ0FBQyxDQUFDO0FBRTNJLFVBQU0sT0FBTyxtQkFBRyxTQUFTLFFBQVEsSUFBSSxNQUFNO0FBQzNDLFFBQUksbUJBQUcsU0FBUyxJQUFJLElBQUksRUFDckIsUUFBUSxtQkFBbUIsRUFDM0IsUUFBUSw0REFBNEQsRUFDcEUsWUFBWSxDQUFDLE1BQU0sRUFBRSxXQUFXLGNBQWMsRUFBRSxTQUFTLE9BQU8sS0FBSyxPQUFPLFNBQVMsVUFBVSxDQUFDLEVBQUUsU0FBUyxDQUFDLE1BQU0sS0FBSyxLQUFLLE9BQU8sY0FBYyxPQUFPLENBQUMsQ0FBQyxDQUFDLENBQUM7QUFDL0osVUFBTSxNQUFNLElBQUksbUJBQUcsU0FBUyxJQUFJLElBQUksRUFBRSxRQUFRLHVCQUF1QixFQUFFLFFBQVEsNERBQTREO0FBQzNJLHVCQUFHLE9BQU8sSUFBSSxXQUFXLEVBQUUsTUFBTSxnQkFBVyxTQUFTLFVBQVUsU0FBUyxNQUFNLEtBQUssVUFBVSxFQUFFLENBQUM7QUFFaEcsVUFBTSxRQUFRLG1CQUFHLFNBQVMsUUFBUSxJQUFJLHNCQUFzQjtBQUM1RCxlQUFXLENBQUMsR0FBRyxJQUFJLEtBQUssQ0FBQyx5SEFBeUgsK0ZBQXNGLHNGQUFzRixFQUFFLFFBQVEsR0FBRztBQUN6VSxVQUFJLG1CQUFHLFNBQVMsSUFBSSxLQUFLLEVBQUUsUUFBUSxHQUFHLElBQUksQ0FBQyxLQUFLLElBQUksRUFBRTtBQUFBLElBQ3hEO0FBQ0EsT0FBRyxZQUFZO0FBQUEsRUFDakI7QUFBQTtBQUFBLEVBR1EsU0FBUyxRQUFxQixNQUFjLE1BQWNDLFFBQWlCLE1BQStDO0FBQ2hJLFVBQU0sTUFBTSxJQUFJLG1CQUFHLFNBQVMsSUFBSSxNQUFNLEVBQUUsUUFBUSxJQUFJLEVBQUUsUUFBUSxJQUFJO0FBQ2xFLFVBQU0sUUFBUSxJQUFJLFVBQVUsVUFBVSxFQUFFLEtBQUssd0JBQXdCLENBQUM7QUFDdEUsZUFBVyxLQUFLQSxPQUFPLG9CQUFHLEtBQUssT0FBTyxHQUFHLEVBQUUsVUFBVSxNQUFNLEtBQUssS0FBS0EsT0FBTSxPQUFPLENBQUMsTUFBTSxNQUFNLENBQUMsQ0FBQyxFQUFFLENBQUM7QUFDcEcsUUFBSSxRQUFRLENBQUMsTUFBTTtBQUNqQixRQUFFLGVBQWUsYUFBYTtBQUM5QixRQUFFLFFBQVEsaUJBQWlCLFdBQVcsQ0FBQyxNQUFxQjtBQUMxRCxZQUFJLEVBQUUsUUFBUSxRQUFTO0FBQ3ZCLGNBQU0sSUFBSSxnQkFBZ0IsRUFBRSxTQUFTLENBQUM7QUFDdEMsWUFBSSxLQUFLLENBQUNBLE9BQU0sU0FBUyxDQUFDLEVBQUcsTUFBSyxLQUFLLENBQUMsR0FBR0EsUUFBTyxDQUFDLENBQUM7QUFBQSxZQUMvQyxvQkFBRyxPQUFPLHFDQUFxQyxFQUFFLE1BQU0sUUFBUSxDQUFDO0FBQUEsTUFDdkUsQ0FBQztBQUFBLElBQ0gsQ0FBQztBQUFBLEVBQ0g7QUFBQSxFQUVBLE1BQWMsWUFBMkI7QUFDdkMsVUFBTSxLQUFLLE1BQU0sbUJBQUcsUUFBUSxLQUFLLEtBQUssRUFBRSxPQUFPLHlCQUF5QixTQUFTLHVEQUF1RCxRQUFRLFVBQVUsUUFBUSxLQUFLLENBQUM7QUFDeEssUUFBSSxDQUFDLEdBQUk7QUFDVCxVQUFNLElBQUksTUFBTSxLQUFLLE9BQU8sTUFBTSxFQUFFLFVBQVU7QUFDOUMsdUJBQUcsT0FBTyxXQUFXLENBQUMsVUFBVTtBQUFBLEVBQ2xDO0FBQ0Y7OztBQ2pEQSxJQUFNLFdBQVcsQ0FBQyxNQUFjLEVBQUUsTUFBTSxFQUFFLFlBQVksR0FBRyxJQUFJLENBQUM7QUFFdkQsSUFBTSxhQUFOLE1BQWlCO0FBQUEsRUFDdEIsWUFBb0IsSUFBeUIsU0FBUyxjQUFjO0FBQWhEO0FBQXlCO0FBQUEsRUFBd0I7QUFBQSxFQUFqRDtBQUFBLEVBQXlCO0FBQUEsRUFFckMsS0FBSyxNQUFzQjtBQUNqQyxXQUFPLEdBQUcsS0FBSyxNQUFNLElBQUksSUFBSTtBQUFBLEVBQy9CO0FBQUEsRUFFQSxNQUFjLGFBQWdDO0FBQzVDLFFBQUksQ0FBRSxNQUFNLEtBQUssR0FBRyxPQUFPLEtBQUssTUFBTSxFQUFJLFFBQU8sQ0FBQztBQUNsRCxZQUFRLE1BQU0sS0FBSyxHQUFHLEtBQUssS0FBSyxNQUFNLEdBQUcsTUFBTSxPQUFPLENBQUMsTUFBTSxVQUFVLFNBQVMsQ0FBQyxDQUFDLENBQUMsRUFBRSxLQUFLO0FBQUEsRUFDNUY7QUFBQSxFQUVBLE1BQU0sYUFBbUM7QUFDdkMsVUFBTSxJQUFJLEtBQUssS0FBSyxXQUFXO0FBQy9CLFdBQU8sWUFBYSxNQUFNLEtBQUssR0FBRyxPQUFPLENBQUMsSUFBSyxNQUFNLEtBQUssR0FBRyxLQUFLLENBQUMsSUFBSSxJQUFJO0FBQUEsRUFDN0U7QUFBQTtBQUFBLEVBR0EsTUFBTSxXQUFXLFFBQTJDO0FBQzFELFFBQUksQ0FBRSxNQUFNLEtBQUssR0FBRyxPQUFPLEtBQUssTUFBTSxFQUFJLE9BQU0sS0FBSyxHQUFHLE1BQU0sS0FBSyxNQUFNO0FBQ3pFLFVBQU0sT0FBTyxFQUFFLEdBQUcsUUFBUSxTQUFTLEtBQUssSUFBSSxFQUFFO0FBQzlDLFVBQU0sS0FBSyxHQUFHLE1BQU0sS0FBSyxLQUFLLFdBQVcsR0FBRyxnQkFBZ0IsSUFBSSxDQUFDO0FBQ2pFLFdBQU87QUFBQSxFQUNUO0FBQUEsRUFFQSxNQUFNLE9BQXdCO0FBQzVCLFVBQU0sUUFBUSxNQUFNLEtBQUssV0FBVztBQUNwQyxVQUFNLFNBQXVCLENBQUM7QUFDOUIsZUFBVyxLQUFLLE1BQU8sUUFBTyxLQUFLLEdBQUcsWUFBWSxNQUFNLEtBQUssR0FBRyxLQUFLLENBQUMsQ0FBQyxDQUFDO0FBQ3hFLFdBQU8sRUFBRSxRQUFRLFFBQVEsTUFBTSxLQUFLLFdBQVcsR0FBRyxTQUFTLE1BQU0sU0FBUyxFQUFFO0FBQUEsRUFDOUU7QUFBQTtBQUFBLEVBR0EsTUFBYyxZQUFZLE1BQW1EO0FBQzNFLFFBQUksVUFBVTtBQUNkLGVBQVcsS0FBSyxNQUFNLEtBQUssV0FBVyxHQUFHO0FBQ3ZDLFlBQU0sU0FBUyxNQUFNLEtBQUssR0FBRyxLQUFLLENBQUMsR0FBRyxNQUFNLElBQUksRUFBRSxPQUFPLENBQUMsTUFBTSxFQUFFLEtBQUssQ0FBQztBQUV4RSxZQUFNLE9BQU8sTUFBTSxPQUFPLENBQUMsTUFBTTtBQUMvQixjQUFNLElBQUksV0FBVyxDQUFDO0FBQ3RCLGVBQU8sS0FBSyxDQUFDLEtBQUssQ0FBQztBQUFBLE1BQ3JCLENBQUM7QUFDRCxVQUFJLEtBQUssV0FBVyxNQUFNLE9BQVE7QUFDbEMsaUJBQVcsTUFBTSxPQUFPLENBQUMsTUFBTSxXQUFXLENBQUMsQ0FBQyxFQUFFLFNBQVMsS0FBSztBQUM1RCxVQUFJLEtBQUssT0FBUSxPQUFNLEtBQUssR0FBRyxNQUFNLEdBQUcsS0FBSyxLQUFLLElBQUksSUFBSSxJQUFJO0FBQUEsVUFDekQsT0FBTSxLQUFLLEdBQUcsT0FBTyxDQUFDO0FBQUEsSUFDN0I7QUFDQSxXQUFPO0FBQUEsRUFDVDtBQUFBLEVBRUEsV0FBVyxRQUFpQztBQUMxQyxXQUFPLEtBQUssWUFBWSxDQUFDLE1BQU0sWUFBWSxFQUFFLFFBQVEsTUFBTSxDQUFDO0FBQUEsRUFDOUQ7QUFBQTtBQUFBLEVBR0EsYUFBYSxRQUFpQztBQUM1QyxXQUFPLEtBQUssWUFBWSxDQUFDLE1BQU0sRUFBRSxNQUFNLE1BQU07QUFBQSxFQUMvQztBQUFBLEVBRUEsWUFBNkI7QUFDM0IsV0FBTyxLQUFLLFlBQVksTUFBTSxJQUFJO0FBQUEsRUFDcEM7QUFDRjs7O0FDbkZBLElBQUFDLG1CQUFtRTtBQUNuRSxJQUFBQyxtQkFBbUI7OztBQ0RuQixJQUFBQyxtQkFBc0M7QUFxQnRDLElBQU0sU0FBOEM7QUFBQSxFQUNsRCxFQUFFLE9BQU8sU0FBUyxNQUFNLFFBQVE7QUFBQSxFQUNoQyxFQUFFLE9BQU8sTUFBTSxNQUFNLFNBQVM7QUFBQSxFQUM5QixFQUFFLE9BQU8sT0FBTyxNQUFNLFVBQVU7QUFDbEM7QUFDQSxJQUFNLGlCQUFzRCxDQUFDLEdBQUcsT0FBTyxNQUFNLENBQUMsR0FBRyxFQUFFLE9BQU8sV0FBVyxNQUFNLFVBQVUsR0FBRyxFQUFFLE9BQU8sUUFBUSxNQUFNLE9BQU8sR0FBRyxFQUFFLE9BQU8sT0FBTyxNQUFNLE1BQU0sQ0FBQztBQUV0TCxJQUFNLGNBQW1FO0FBQUEsRUFDdkUsTUFBTSxFQUFFLE1BQU0sa0JBQWtCLE9BQU8sU0FBUztBQUFBLEVBQ2hELFFBQVEsRUFBRSxNQUFNLGdCQUFnQixPQUFPLFVBQVU7QUFBQSxFQUNqRCxVQUFVLEVBQUUsTUFBTSxrQkFBa0IsT0FBTyxZQUFZO0FBQUEsRUFDdkQsUUFBUSxFQUFFLE1BQU0sVUFBVSxPQUFPLHFCQUFxQjtBQUFBLEVBQ3RELE1BQU0sRUFBRSxNQUFNLFlBQVksT0FBTyxRQUFRO0FBQUEsRUFDekMsUUFBUSxFQUFFLE1BQU0sY0FBYyxPQUFPLHFCQUFxQjtBQUFBLEVBQzFELFNBQVMsRUFBRSxNQUFNLGtCQUFrQixPQUFPLFlBQVk7QUFBQSxFQUN0RCxPQUFPLEVBQUUsTUFBTSxXQUFXLE9BQU8sU0FBUztBQUFBLEVBQzFDLE1BQU0sRUFBRSxNQUFNLFdBQVcsT0FBTyxNQUFNO0FBQ3hDO0FBRUEsSUFBTSxpQkFBMEQ7QUFBQSxFQUM5RCxFQUFFLE9BQU8sT0FBTyxNQUFNLGNBQWM7QUFBQSxFQUNwQyxFQUFFLE9BQU8sUUFBUSxNQUFNLFNBQVM7QUFBQSxFQUNoQyxFQUFFLE9BQU8sU0FBUyxNQUFNLFFBQVE7QUFBQSxFQUNoQyxFQUFFLE9BQU8sWUFBWSxNQUFNLFdBQVc7QUFBQSxFQUN0QyxFQUFFLE9BQU8sU0FBUyxNQUFNLFFBQVE7QUFDbEM7QUFFQSxJQUFNLFFBQVEsQ0FBQyxPQUFlLElBQUksS0FBSyxFQUFFLEVBQUUsbUJBQW1CLENBQUMsR0FBRyxFQUFFLE1BQU0sV0FBVyxRQUFRLFVBQVUsQ0FBQztBQUN4RyxJQUFNLFdBQVcsQ0FBQyxLQUFhLFVBQW1CLFFBQVEsUUFBUSxVQUFVO0FBR3JFLFNBQVMsT0FBTyxJQUFpQixPQUFlLFNBQWlFLE9BQWdCLE1BQW1DO0FBQ3pLLFFBQU0sTUFBTSxHQUFHLFVBQVUsRUFBRSxLQUFLLHVCQUF1QixDQUFDO0FBQ3hELFFBQU0sT0FBTyxJQUFJLFVBQVUsRUFBRSxLQUFLLHNCQUFzQixDQUFDO0FBQ3pELE9BQUssV0FBVyxFQUFFLE1BQU0sTUFBTSxDQUFDO0FBQy9CLE1BQUksTUFBTyxxQkFBRyxNQUFNLE1BQU0sT0FBTyxRQUFRO0FBQ3pDLFFBQU0sVUFBVSxJQUFJLFVBQVUsRUFBRSxLQUFLLHdCQUF3QixDQUFDO0FBQzlELGFBQVcsS0FBSyxRQUFTLHFCQUFHLE9BQU8sU0FBUyxFQUFFLE1BQU0sRUFBRSxNQUFNLE9BQU8sRUFBRSxPQUFPLFNBQVMsUUFBUSxTQUFTLEVBQUUsUUFBUSxDQUFDO0FBQ2pILE1BQUksS0FBTSxxQkFBRyxXQUFXLFNBQVMsTUFBTSxjQUFjO0FBQ3ZEO0FBRU8sU0FBUyxhQUFhLElBQWlCLEdBQWEsU0FBd0I7QUFDakYsU0FBTyxJQUFJLGlCQUFpQjtBQUFBLElBQzFCLEVBQUUsTUFBTSxlQUFlLE9BQU8sWUFBWSxTQUFTLE1BQU0sRUFBRSxHQUFHLEVBQUUsTUFBTSxXQUFXLENBQUMsRUFBRTtBQUFBLElBQ3BGLEVBQUUsTUFBTSxFQUFFLE9BQU8sU0FBUyxTQUFTLFNBQVMsT0FBTyxFQUFFLE9BQU8sU0FBUyxxQkFBcUIsbUJBQW1CLFNBQVMsRUFBRSxZQUFZO0FBQUEsSUFDcEksRUFBRSxNQUFNLFlBQVksT0FBTyxZQUFZLFNBQVMsRUFBRSxhQUFhO0FBQUEsRUFDakUsQ0FBQztBQUNELE1BQUksQ0FBQyxTQUFTO0FBQ1osVUFBTSxRQUFRLEdBQUcsVUFBVSxFQUFFLEtBQUssc0JBQXNCLENBQUM7QUFDekQsd0JBQUcsV0FBVyxPQUFPLHdCQUF3QjtBQUM3QyxVQUFNLFVBQVUsRUFBRSxLQUFLLHVCQUF1QixNQUFNLG9IQUEyRyxDQUFDO0FBQ2hLLHdCQUFHLE9BQU8sT0FBTyxFQUFFLE1BQU0sNEJBQTRCLFNBQVMsV0FBVyxTQUFTLEVBQUUsYUFBYSxDQUFDO0FBQ2xHO0FBQUEsRUFDRjtBQUNBLE1BQUksRUFBRSxPQUFPLE9BQVEscUJBQUcsUUFBUSxJQUFJLEVBQUUsTUFBTSxXQUFXLE1BQU0sOERBQThELENBQUM7QUFDNUgsc0JBQUcsVUFBb0IsSUFBSSxFQUFFLFdBQVcsU0FBUyxPQUFPLEVBQUUsUUFBUSxPQUFPLFNBQVMsUUFBUSxVQUFVLENBQUMsVUFBVSxFQUFFLFdBQVcsRUFBRSxNQUFNLENBQUMsRUFBRSxDQUFDO0FBQ3hJLFFBQU1DLFNBQVEsZUFBZSxFQUFFLFFBQVEsRUFBRSxRQUFRLE9BQU8sRUFBRSxLQUFLO0FBQy9ELFFBQU0sT0FBT0EsT0FBTSxPQUFPLENBQUMsR0FBRyxNQUFNLElBQUksRUFBRSxZQUFZLENBQUM7QUFDdkQsUUFBTSxRQUFRLElBQUksSUFBSSxZQUFZLEVBQUUsUUFBUSxNQUFNLEVBQUUsR0FBRyxFQUFFLFNBQVMsS0FBSyxJQUFJLFFBQVEsTUFBTSxHQUFHLEVBQUUsS0FBSyxFQUFFLElBQUksQ0FBQyxNQUFNLEVBQUUsRUFBRSxDQUFDLEVBQUU7QUFDdkgsc0JBQUcsVUFBVSxJQUFJO0FBQUEsSUFDZixFQUFFLE9BQU8sZUFBZSxJQUFJLEdBQUcsT0FBTyxTQUFTO0FBQUEsSUFDL0MsRUFBRSxPQUFPLE9BQU9BLE9BQU0sTUFBTSxHQUFHLE9BQU8sUUFBUTtBQUFBLElBQzlDLEVBQUUsT0FBTyxPQUFPLEtBQUssR0FBRyxPQUFPLGVBQWU7QUFBQSxFQUNoRCxDQUFDO0FBQ0QsYUFBVyxJQUFJLENBQUM7QUFDaEIsUUFBTSxRQUFRLG9CQUFHLFVBQVUsSUFBSSxFQUFFLE9BQU8sU0FBUyxPQUFPQSxPQUFNLE9BQU8sQ0FBQztBQUN0RSxNQUFJLENBQUNBLE9BQU0sT0FBUSxxQkFBRyxXQUFXLE1BQU0sTUFBTSwyQkFBMkIsRUFBRSxTQUFTLFNBQVMsQ0FBQztBQUM3RixhQUFXLEtBQUtBLFFBQU87QUFDckIsd0JBQUcsUUFBUSxNQUFNLE1BQU07QUFBQSxNQUNyQixPQUFPLEVBQUU7QUFBQSxNQUNULEtBQUssR0FBRyxFQUFFLFFBQVEsSUFBSSxFQUFFLGFBQWEsSUFBSSxRQUFRLE1BQU0sR0FBRyxFQUFFLFFBQVEsU0FBTSxFQUFFLEtBQUssV0FBVyxFQUFFO0FBQUEsTUFDOUYsS0FBSyxFQUFFLFFBQVEsVUFBVTtBQUFBLE1BQ3pCLE1BQU0sZUFBZSxFQUFFLFVBQVU7QUFBQSxNQUNqQyxTQUFTLE1BQU0sRUFBRSxHQUFHLEVBQUUsTUFBTSxRQUFRLFFBQVEsRUFBRSxPQUFPLENBQUM7QUFBQSxJQUN4RCxDQUFDO0FBQUEsRUFDSDtBQUNGO0FBR0EsU0FBUyxXQUFXLElBQWlCLEdBQW1CO0FBQ3RELFFBQU0sT0FBTyxDQUFDLEdBQUcsRUFBRSxNQUFNLFFBQVEsQ0FBQyxFQUFFLE9BQU8sQ0FBQyxDQUFDLEVBQUUsQ0FBQyxNQUFNLEVBQUUsVUFBVSxRQUFRO0FBQzFFLE1BQUksQ0FBQyxLQUFLLE9BQVE7QUFDbEIsUUFBTSxRQUFRLG9CQUFHLFVBQVUsSUFBSSxFQUFFLE9BQU8sWUFBWSxPQUFPLEtBQUssT0FBTyxDQUFDO0FBQ3hFLGFBQVcsQ0FBQyxRQUFRLENBQUMsS0FBSyxNQUFNO0FBQzlCLFVBQU0sV0FBVyxFQUFFLFVBQVU7QUFDN0Isd0JBQUcsUUFBUSxNQUFNLE1BQU07QUFBQSxNQUNyQixPQUFPO0FBQUEsTUFDUCxLQUFLLFdBQVcsR0FBRyxFQUFFLFVBQVUsU0FBUyxDQUFDLG9CQUFvQjtBQUFBLE1BQzdELFFBQVEsRUFBRSxNQUFNLFdBQVcsYUFBYSxVQUFVLE1BQU0sU0FBUztBQUFBLE1BQ2pFLFNBQVM7QUFBQSxNQUNULFNBQVMsTUFBTSxFQUFFLEdBQUcsRUFBRSxNQUFNLFdBQVcsVUFBVSxVQUFVLE9BQU8sQ0FBQztBQUFBLElBQ3JFLENBQUM7QUFBQSxFQUNIO0FBQ0Y7QUFFQSxTQUFTLFlBQVksSUFBaUIsR0FBYSxRQUE2QjtBQUM5RSxRQUFNLE1BQU0sR0FBRyxVQUFVLEVBQUUsS0FBSyx3QkFBd0IsQ0FBQztBQUN6RCxzQkFBRyxTQUFTLEtBQUs7QUFBQSxJQUNmLE9BQU8sRUFBRSxRQUFRO0FBQUEsSUFDakIsU0FBUztBQUFBLElBQ1QsVUFBVSxDQUFDLE1BQWMsRUFBRSxXQUFXLEVBQUUsUUFBUSxFQUFrQixDQUFDO0FBQUEsRUFDckUsQ0FBQztBQUNELFFBQU0sT0FBTyxPQUFPLEVBQUUsUUFBUSxNQUFNLEVBQUUsTUFBTSxHQUFHLEVBQUU7QUFDakQsTUFBSSxLQUFLLFFBQVE7QUFDZix3QkFBRyxTQUFTLEtBQUs7QUFBQSxNQUNmLE9BQU8sRUFBRSxRQUFRO0FBQUEsTUFDakIsU0FBUyxDQUFDLEVBQUUsT0FBTyxJQUFJLE1BQU0saUJBQWlCLEdBQUcsR0FBRyxLQUFLLElBQUksQ0FBQyxPQUFPLEVBQUUsT0FBTyxHQUFHLE1BQU0sS0FBSyxDQUFDLEdBQUcsRUFBRSxDQUFDO0FBQUEsTUFDbkcsVUFBVSxDQUFDLE1BQWMsRUFBRSxXQUFXLEVBQUUsS0FBSyxFQUFFLENBQUM7QUFBQSxJQUNsRCxDQUFDO0FBQUEsRUFDSDtBQUNGO0FBRUEsU0FBUyxRQUFRLE9BQW9CLEdBQW9CO0FBQ3ZELFFBQU0sSUFBSSxZQUFZLEVBQUUsTUFBTTtBQUM5QixRQUFNLE9BQU8sQ0FBQyxFQUFFLE9BQU8sS0FBSyxFQUFFLEdBQUcsSUFBSSxFQUFFLFVBQVUsS0FBSyxFQUFFLE1BQU0sSUFBSSxFQUFFLFNBQVMsRUFBRSxVQUFVLFdBQVcsRUFBRSxPQUFPLEVBQUUsY0FBYyxRQUFRLEVBQUUsVUFBVSxJQUFJLEVBQUUsVUFBVSxVQUFhLEdBQUcsRUFBRSxLQUFLLFFBQVEsTUFBTSxFQUFFLEVBQUUsQ0FBQyxFQUFFLE9BQU8sT0FBTztBQUMzTixzQkFBRyxRQUFRLE9BQU8sRUFBRSxPQUFPLEVBQUUsT0FBTyxLQUFLLEtBQUssS0FBSyxRQUFLLEdBQUcsTUFBTSxFQUFFLE1BQU0sV0FBVyxFQUFFLE1BQU0sQ0FBQztBQUMvRjtBQUdBLFNBQVMsVUFBVSxJQUFpQixRQUE0QjtBQUM5RCxRQUFNLFFBQVEsT0FBTyxPQUFPLENBQUMsTUFBc0IsRUFBRSxNQUFNLE1BQU0sRUFBRSxLQUFLLENBQUMsR0FBRyxNQUFNLEVBQUUsS0FBSyxFQUFFLEVBQUUsRUFBRSxNQUFNLEdBQUcsR0FBRztBQUMzRyxNQUFJLENBQUMsTUFBTSxPQUFRO0FBQ25CLFFBQU0sUUFBUSxvQkFBRyxVQUFVLElBQUksRUFBRSxPQUFPLFNBQVMsT0FBTyxNQUFNLE9BQU8sQ0FBQztBQUN0RSxhQUFXLEtBQUssT0FBTztBQUNyQixVQUFNLFFBQVEsRUFBRSxPQUFPLFNBQVMsRUFBRSxPQUFPLE1BQU0sT0FBTyxPQUFPLEVBQUUsTUFBTSxFQUFFLENBQUMsS0FBSyxFQUFFO0FBQy9FLFVBQU0sT0FBTyxPQUFPLFFBQVEsRUFBRSxNQUFNLEVBQUUsT0FBTyxDQUFDLENBQUMsRUFBRSxDQUFDLE1BQU0sTUFBTSxLQUFLLEVBQUUsSUFBSSxDQUFDLENBQUMsRUFBRSxDQUFDLE1BQU0sQ0FBQztBQUNyRix3QkFBRyxRQUFRLE1BQU0sTUFBTSxFQUFFLE9BQU8sS0FBSyxDQUFDLEdBQUcsTUFBTSxNQUFNLEVBQUUsRUFBRSxDQUFDLEVBQUUsS0FBSyxRQUFLLEVBQUUsQ0FBQztBQUFBLEVBQzNFO0FBQ0Y7QUFFTyxTQUFTLFNBQVMsSUFBaUIsR0FBYSxRQUFzQjtBQUMzRSxRQUFNLE9BQU8sSUFBSSxJQUFJLEVBQUUsT0FBTyxPQUFPLENBQUMsTUFBTSxZQUFZLEVBQUUsUUFBUSxNQUFNLENBQUMsRUFBRSxJQUFJLENBQUMsTUFBTSxFQUFFLEdBQUcsQ0FBQztBQUM1RixRQUFNLFFBQVEsZUFBZSxFQUFFLFFBQVEsRUFBRSxRQUFRLE9BQU8sRUFBRSxLQUFLLEVBQUUsS0FBSyxDQUFDLE1BQU0sRUFBRSxXQUFXLE1BQU0sR0FBRztBQUNuRyxRQUFNLFVBQVUsRUFBRSxNQUFNLElBQUksTUFBTSxHQUFHLFVBQVU7QUFDL0MsTUFBSSxTQUFTO0FBQ1gsV0FBTyxJQUFJLFFBQVEsQ0FBQyxFQUFFLE1BQU0sY0FBYyxPQUFPLHFCQUFxQixTQUFTLE1BQU0sRUFBRSxRQUFRLE1BQU0sRUFBRSxDQUFDLEdBQUcsV0FBVyxNQUFNO0FBQUEsTUFDMUgsRUFBRSxPQUFPLGtCQUFrQixNQUFNLFNBQVMsU0FBUyxNQUFNLEVBQUUsY0FBYyxNQUFNLEVBQUU7QUFBQSxNQUNqRixFQUFFLE9BQU8sVUFBVSxNQUFNLFNBQVMsTUFBTSxXQUFXLFFBQVEsTUFBTSxTQUFTLE1BQU0sRUFBRSxXQUFXLE1BQU0sRUFBRTtBQUFBLElBQ3ZHLENBQUM7QUFBQSxFQUNILE1BQU8sUUFBTyxJQUFJLFFBQVEsQ0FBQyxFQUFFLE1BQU0sV0FBVyxPQUFPLFVBQVUsTUFBTSxTQUFTLFNBQVMsTUFBTSxFQUFFLFdBQVcsTUFBTSxFQUFFLENBQUMsR0FBRyxRQUFRLFVBQVUsTUFBUztBQUNqSixzQkFBRyxVQUFvQixJQUFJLEVBQUUsV0FBVyxTQUFTLE9BQU8sRUFBRSxRQUFRLE9BQU8sU0FBUyxRQUFRLFVBQVUsQ0FBQyxVQUFVLEVBQUUsV0FBVyxFQUFFLE1BQU0sQ0FBQyxFQUFFLENBQUM7QUFDeEksUUFBTSxPQUFPLFdBQVcsRUFBRSxRQUFRLE9BQU8sRUFBRSxLQUFLO0FBQ2hELFFBQU0sT0FBTyxFQUFFLE9BQU8sT0FBTyxDQUFDLE1BQU0sWUFBWSxFQUFFLFFBQVEsTUFBTSxLQUFLLEVBQUUsT0FBTyxRQUFRLEVBQUUsT0FBTyxFQUFFLEtBQUs7QUFDdEcsUUFBTSxPQUFPLEtBQUssT0FBTyxDQUFDLEdBQUcsTUFBTSxLQUFLLEVBQUUsTUFBTSxTQUFTLEVBQUUsT0FBTyxJQUFJLENBQUM7QUFDdkUsUUFBTSxRQUFRLFlBQVksRUFBRSxRQUFRLFFBQVEsRUFBRSxHQUFHLEVBQUUsU0FBUyxLQUFLLElBQUksUUFBUSxNQUFNLEdBQUcsRUFBRSxLQUFLO0FBQzdGLE1BQUksQ0FBQyxNQUFNLFFBQVE7QUFDakIsd0JBQUcsVUFBVSxJQUFJLENBQUMsRUFBRSxPQUFPLGVBQWUsSUFBSSxHQUFHLE9BQU8sU0FBUyxHQUFHLEVBQUUsT0FBTyxPQUFPLElBQUksSUFBSSxLQUFLLElBQUksQ0FBQyxNQUFNLEVBQUUsR0FBRyxDQUFDLEVBQUUsSUFBSSxHQUFHLE9BQU8sT0FBTyxDQUFDLENBQUM7QUFDM0ksVUFBTSxRQUFRLG9CQUFHLFVBQVUsSUFBSSxFQUFFLE9BQU8sUUFBUSxPQUFPLElBQUksSUFBSSxLQUFLLElBQUksQ0FBQyxNQUFNLEVBQUUsR0FBRyxDQUFDLEVBQUUsS0FBSyxDQUFDO0FBQzdGLFVBQU0sU0FBUyxvQkFBSSxJQUFvQjtBQUN2QyxlQUFXLEtBQUssS0FBTSxLQUFJLEVBQUUsTUFBTSxPQUFRLFFBQU8sSUFBSSxFQUFFLE1BQU0sT0FBTyxJQUFJLEVBQUUsR0FBRyxLQUFLLEtBQUssRUFBRSxJQUFJO0FBQzdGLFFBQUksQ0FBQyxPQUFPLEtBQU0scUJBQUcsV0FBVyxNQUFNLE1BQU0sS0FBSyxPQUFPLDJCQUEyQixxQkFBcUIsRUFBRSxTQUFTLFNBQVMsQ0FBQztBQUM3SCxlQUFXLENBQUMsS0FBSyxDQUFDLEtBQUssQ0FBQyxHQUFHLE9BQU8sUUFBUSxDQUFDLEVBQUUsS0FBSyxDQUFDLEdBQUcsTUFBTSxFQUFFLENBQUMsRUFBRSxjQUFjLEVBQUUsQ0FBQyxDQUFDLENBQUMsRUFBRyxxQkFBRyxRQUFRLE1BQU0sTUFBTSxFQUFFLE9BQU8sU0FBUyxLQUFLLEVBQUUsS0FBSyxHQUFHLE1BQU0sZUFBZSxDQUFDLEVBQUUsQ0FBQztBQUN4SyxjQUFVLElBQUksSUFBSTtBQUNsQjtBQUFBLEVBQ0Y7QUFDQSxjQUFZLElBQUksR0FBRyxNQUFNO0FBQ3pCLFFBQU0sSUFBSSxTQUFTLEVBQUUsUUFBUSxRQUFRLEVBQUUsR0FBRyxFQUFFLFNBQVMsS0FBSyxJQUFJLFFBQVEsTUFBTSxHQUFHLEVBQUUsS0FBSztBQUN0RixzQkFBRyxVQUFVLElBQUk7QUFBQSxJQUNmLEVBQUUsT0FBTyxPQUFPLEVBQUUsTUFBTSxHQUFHLE9BQU8sU0FBUztBQUFBLElBQzNDLEVBQUUsT0FBTyxPQUFPLEVBQUUsUUFBUSxFQUFFLFFBQVEsR0FBRyxPQUFPLFFBQVE7QUFBQSxJQUN0RCxFQUFFLE9BQU8sZUFBZSxJQUFJLEdBQUcsT0FBTyxTQUFTO0FBQUEsRUFDakQsQ0FBQztBQUNELFFBQU0sUUFBUSxZQUFZLEVBQUUsUUFBUSxRQUFRLEVBQUUsU0FBUyxFQUFFLEtBQUs7QUFDOUQsTUFBSSxDQUFDLE1BQU0sT0FBUSxRQUFPLEtBQUssb0JBQUcsV0FBVyxJQUFJLGlDQUFpQyxFQUFFLFNBQVMsU0FBUyxDQUFDO0FBQ3ZHLFFBQU0sUUFBUSxvQkFBSSxJQUF5QjtBQUMzQyxhQUFXLEtBQUssTUFBTyxFQUFDLE1BQU0sSUFBSSxFQUFFLEdBQUcsS0FBSyxNQUFNLElBQUksRUFBRSxLQUFLLENBQUMsQ0FBQyxFQUFFLElBQUksRUFBRSxHQUFHLEdBQUksS0FBSyxDQUFDO0FBQ3BGLGFBQVcsQ0FBQyxLQUFLLElBQUksS0FBSyxDQUFDLEdBQUcsTUFBTSxRQUFRLENBQUMsRUFBRSxLQUFLLENBQUMsR0FBRyxNQUFNLEVBQUUsQ0FBQyxFQUFFLGNBQWMsRUFBRSxDQUFDLENBQUMsQ0FBQyxHQUFHO0FBQ3ZGLFVBQU0sUUFBUSxvQkFBRyxVQUFVLElBQUksRUFBRSxPQUFPLFNBQVMsS0FBSyxFQUFFLEtBQUssR0FBRyxPQUFPLEtBQUssT0FBTyxDQUFDO0FBQ3BGLGVBQVcsS0FBSyxLQUFNLFNBQVEsTUFBTSxNQUFNLENBQUM7QUFBQSxFQUM3QztBQUNGO0FBRU8sU0FBUyxhQUFhLElBQWlCLEdBQW1CO0FBQy9ELFNBQU8sSUFBSSxtQkFBbUIsQ0FBQyxFQUFFLE1BQU0sWUFBWSxPQUFPLHlCQUF5QixTQUFTLE1BQU0sRUFBRSxhQUFhLFlBQVksRUFBRSxDQUFDLENBQUM7QUFDakksc0JBQUcsVUFBb0IsSUFBSSxFQUFFLFdBQVcsU0FBUyxPQUFPLEVBQUUsUUFBUSxPQUFPLFNBQVMsZ0JBQWdCLFVBQVUsQ0FBQyxVQUFVLEVBQUUsV0FBVyxFQUFFLE1BQU0sQ0FBQyxFQUFFLENBQUM7QUFDaEosUUFBTSxJQUFJLEVBQUUsR0FBRyxFQUFFLFNBQVMsS0FBSyxJQUFJLFFBQVEsTUFBZTtBQUMxRCxRQUFNLElBQUksU0FBUyxFQUFFLFFBQVEsY0FBYyxHQUFHLEVBQUUsS0FBSztBQUNyRCxNQUFJLENBQUMsRUFBRSxVQUFVLENBQUMsRUFBRSxTQUFTLENBQUMsRUFBRSxTQUFVLFFBQU8sS0FBSyxvQkFBRyxXQUFXLElBQUksZ0NBQWdDO0FBQ3hHLHNCQUFHLFVBQVUsSUFBSTtBQUFBLElBQ2YsRUFBRSxPQUFPLEVBQUUsT0FBTyxlQUFlLEdBQUcsT0FBTyxTQUFTO0FBQUEsSUFDcEQsRUFBRSxPQUFPLEVBQUUsTUFBTSxlQUFlLEdBQUcsT0FBTyxRQUFRO0FBQUEsSUFDbEQsRUFBRSxPQUFPLEVBQUUsU0FBUyxlQUFlLEdBQUcsT0FBTyxXQUFXO0FBQUEsRUFDMUQsQ0FBQztBQUNELFFBQU0sUUFBUSxDQUFDLE9BQWMsb0JBQUksS0FBSyxHQUFHLENBQUMsY0FBYyxHQUFFLGVBQWUsQ0FBQyxHQUFHLEVBQUUsT0FBTyxTQUFTLE1BQU0sVUFBVSxDQUFDO0FBQ2hILEtBQUcsU0FBUyxNQUFNLEVBQUUsTUFBTSxrQkFBa0IsQ0FBQztBQUM3QyxzQkFBRyxTQUFTLElBQUksRUFBRSxPQUFPLG1CQUFtQixTQUFTLEVBQUUsY0FBYyxJQUFJLENBQUMsQ0FBQyxHQUFHLENBQUMsT0FBTyxFQUFFLEtBQUssR0FBRyxPQUFPLEdBQUcsT0FBTyxHQUFHLE1BQU0sQ0FBQyxDQUFDLEtBQUssQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDO0FBQzFJLFFBQU0sU0FBUyxDQUFDLE9BQWUsTUFBMEIsV0FBbUI7QUFDMUUsUUFBSSxDQUFDLEtBQUssT0FBUTtBQUNsQixPQUFHLFNBQVMsTUFBTSxFQUFFLE1BQU0sTUFBTSxDQUFDO0FBQ2pDLFVBQU0sTUFBTSxLQUFLLENBQUMsRUFBRSxDQUFDLEtBQUs7QUFDMUIsZUFBVyxDQUFDLE1BQU0sQ0FBQyxLQUFLLEtBQU0scUJBQUcsTUFBTSxJQUFJLEVBQUUsUUFBUSxVQUFVLE9BQU8sR0FBRyxNQUFNLEdBQUcsSUFBSSxJQUFJLE9BQVEsSUFBSSxNQUFPLEtBQUssTUFBTSxPQUFPLENBQUMsR0FBRyxNQUFNLFNBQVMsQ0FBQztBQUFBLEVBQ3JKO0FBQ0EsU0FBTyxrQkFBa0IsRUFBRSxTQUFTLElBQUk7QUFDeEMsU0FBTyxvQkFBb0IsRUFBRSxZQUFZLEVBQUU7QUFDN0M7OztBQ3BNQSxlQUFzQixVQUFVLE9BQW1CLFVBQXdCLFFBQXlDO0FBQ2xILE1BQUksTUFBTTtBQUNWLGFBQVcsVUFBVSxPQUFPLFlBQVk7QUFDdEMsUUFBSyxNQUFNLFNBQVMsYUFBYSxNQUFNLE1BQU8sT0FBUTtBQUN0RCxVQUFNLEVBQUUsR0FBRyxLQUFLLFlBQVksSUFBSSxXQUFXLE9BQU8sQ0FBQyxNQUFNLE1BQU0sTUFBTSxHQUFHLFdBQVcsSUFBSSxVQUFVLE9BQU8sQ0FBQyxNQUFNLE1BQU0sTUFBTSxFQUFFO0FBQUEsRUFDL0g7QUFDQSxNQUFJLFFBQVEsT0FBUSxPQUFNLE1BQU0sTUFBTSxXQUFXLEdBQUc7QUFDcEQsUUFBTSxPQUFPLG9CQUFJLElBQXVCO0FBQ3hDLGFBQVcsS0FBSyxNQUFNLFNBQVMsSUFBSSxFQUFHLE1BQUssSUFBSSxFQUFFLFFBQVEsRUFBRSxPQUFPLEVBQUUsUUFBUSxTQUFTLEdBQUcsVUFBVSxLQUFLLENBQUM7QUFDeEcsYUFBVyxVQUFVLElBQUksV0FBWSxLQUFJLENBQUMsS0FBSyxJQUFJLE1BQU0sRUFBRyxNQUFLLElBQUksUUFBUSxFQUFFLE9BQU8sWUFBWSxTQUFTLE1BQU0sVUFBVSxNQUFNLFNBQVMsU0FBUyxNQUFNLEVBQUUsQ0FBQztBQUM1SixTQUFPLEVBQUUsUUFBUSxLQUFLLEtBQUs7QUFDN0I7QUFFTyxJQUFNLFVBQVUsQ0FBQyxHQUFXLFNBQWlCLE1BQU0sWUFBb0IsS0FBSyxJQUFJLEtBQUssS0FBSyxNQUFPLElBQUksU0FBVSxHQUFHLENBQUM7OztBQ2hDMUgsSUFBQUMsbUJBQW1CO0FBZVosU0FBUyxhQUFhLElBQWlCLEdBQWMsUUFBZ0IsTUFBdUI7QUFDakcsSUFBRSxPQUFPLElBQUksUUFBUTtBQUFBLElBQ25CLEVBQUUsTUFBTSxTQUFTLE9BQU8sNEJBQTRCLFNBQVMsTUFBTSxFQUFFLGFBQWEsTUFBTSxFQUFFO0FBQUEsSUFDMUYsRUFBRSxNQUFNLFNBQVMsT0FBTyxtQkFBbUIsU0FBUyxNQUFNLEVBQUUsZ0JBQWdCLE1BQU0sRUFBRTtBQUFBLEVBQ3RGLEdBQUcsVUFBVTtBQUNiLFFBQU0sSUFBSSxLQUFLLFVBQVUsU0FBUztBQUNsQyxRQUFNLE1BQU0sR0FBRyxVQUFVLEVBQUUsS0FBSyxxQkFBcUIsQ0FBQztBQUN0RCxNQUFJLFVBQVUsRUFBRSxNQUFNLDBCQUEwQixNQUFNLE9BQU8sa0VBQWtFLENBQUM7QUFDaEksc0JBQUcsTUFBTSxLQUFLLEVBQUUsUUFBUSxXQUFXLE9BQU8sV0FBVyxPQUFPLFFBQVEsQ0FBQyxHQUFHLE1BQU0sR0FBRyxDQUFDLE9BQU8sTUFBTSxPQUFPLElBQUksTUFBTSxTQUFTLENBQUM7QUFDMUgsTUFBSSxVQUFVLEVBQUUsS0FBSyxxQkFBcUIsTUFBTSxxREFBcUQsQ0FBQztBQUN0RyxRQUFNLE9BQU8sS0FBSyxXQUFXLGdCQUFnQixLQUFLLFNBQVMsU0FBUyxnQkFBZ0IsS0FBSyxTQUFTLFlBQVkscUJBQXFCO0FBQ25JLEtBQUcsVUFBVSxFQUFFLEtBQUsscUJBQXFCLE1BQU0sR0FBRyxJQUFJLGtFQUFrRSxDQUFDO0FBQzNIO0FBRUEsU0FBUyxTQUFTLFFBQXFCLEdBQWMsUUFBZ0IsR0FBaUIsUUFBdUI7QUFDM0csUUFBTSxTQUFTLEVBQUUsU0FBUyxVQUFVLEdBQUcsRUFBRSxNQUFNLFNBQU0sRUFBRSxTQUFTLENBQUMsV0FBVyxHQUFHLEVBQUUsTUFBTSxTQUFNLEtBQUssTUFBTSxFQUFFLFdBQVcsR0FBRyxDQUFDO0FBQ3pILE1BQUksb0JBQUcsU0FBUyxJQUFJLE1BQU0sRUFBRSxRQUFRLEVBQUUsSUFBSSxFQUFFLFFBQVEsTUFBTSxFQUFFLFVBQVUsQ0FBQyxNQUFNLEVBQUUsU0FBUyxFQUFFLE9BQU8sRUFBRSxZQUFZLE1BQU0sRUFBRSxTQUFTLENBQUMsTUFBTSxFQUFFLFlBQVksUUFBUSxFQUFFLEtBQUssQ0FBQyxDQUFDLENBQUM7QUFDeks7QUFFTyxTQUFTLFdBQVcsSUFBaUIsR0FBYyxRQUFnQixHQUFrQjtBQUMxRixRQUFNLFNBQVMsRUFBRSxXQUFXO0FBQzVCLElBQUUsT0FBTyxJQUFJLFFBQVEsQ0FBQyxFQUFFLE1BQU0sU0FBUyxPQUFPLG1CQUFtQixTQUFTLE1BQU0sRUFBRSxnQkFBZ0IsTUFBTSxFQUFFLENBQUMsR0FBRyxRQUFRO0FBQ3RILE1BQUksQ0FBQyxFQUFFLE9BQU8sUUFBUTtBQUNwQixVQUFNLFFBQVEsR0FBRyxVQUFVLEVBQUUsS0FBSyxzQkFBc0IsQ0FBQztBQUN6RCx3QkFBRyxXQUFXLE9BQU8sdUJBQXVCO0FBQzVDLFVBQU0sVUFBVSxFQUFFLEtBQUssdUJBQXVCLE1BQU0sK0ZBQStGLENBQUM7QUFDcEosd0JBQUcsT0FBTyxPQUFPLEVBQUUsTUFBTSxlQUFlLFNBQVMsV0FBVyxTQUFTLE1BQU0sRUFBRSxRQUFRLE1BQU0sRUFBRSxDQUFDO0FBQzlGO0FBQUEsRUFDRjtBQUNBLEtBQUcsVUFBVSxFQUFFLEtBQUsscUJBQXFCLE1BQU0sUUFBUSxFQUFFLE9BQU8sNEJBQTRCLEVBQUUsT0FBTyxNQUFNLE9BQU8sRUFBRSxPQUFPLFNBQVMsRUFBRSxRQUFRLE1BQU0seURBQXlELENBQUM7QUFDOU0sUUFBTSxPQUFPLG9CQUFHLFVBQVUsSUFBSSxFQUFFLE9BQU8sUUFBUSxPQUFPLEVBQUUsT0FBTyxPQUFPLENBQUM7QUFDdkUsYUFBVyxLQUFLLEVBQUUsT0FBUSxVQUFTLEtBQUssTUFBTSxHQUFHLFFBQVEsR0FBRyxLQUFLO0FBQ2pFLE1BQUksRUFBRSxRQUFRLFFBQVE7QUFDcEIsVUFBTSxJQUFJLG9CQUFHLFdBQVcsSUFBSSxFQUFFLE9BQU8sV0FBVyxTQUFTLE9BQU8sRUFBRSxRQUFRLE1BQU0sRUFBRSxDQUFDO0FBQ25GLGVBQVcsS0FBSyxFQUFFLFFBQVMscUJBQUcsUUFBUSxFQUFFLE1BQU0sRUFBRSxPQUFPLEVBQUUsTUFBTSxNQUFNLEVBQUUsT0FBTyxDQUFDO0FBQUEsRUFDakY7QUFDQSxNQUFJLENBQUMsUUFBUTtBQUNYLFVBQU0sT0FBTyxHQUFHLFVBQVUsRUFBRSxLQUFLLHFCQUFxQixDQUFDO0FBQ3ZELHdCQUFHLE9BQU8sTUFBTSxFQUFFLE1BQU0sbUJBQW1CLFNBQVMsV0FBVyxTQUFTLE1BQU0sRUFBRSxlQUFlLE1BQU0sRUFBRSxDQUFDO0FBQUEsRUFDMUc7QUFDRjs7O0FDbkRBLElBQU0sUUFBMEQ7QUFBQSxFQUM5RCxPQUFPLEVBQUUsTUFBTSxjQUFjLFFBQVEsYUFBYTtBQUFBLEVBQ2xELElBQUksRUFBRSxNQUFNLFlBQVksUUFBUSxLQUFLO0FBQUEsRUFDckMsSUFBSSxFQUFFLE1BQU0sY0FBYyxRQUFRLEtBQUs7QUFBQSxFQUN2QyxRQUFRLEVBQUUsTUFBTSxVQUFVLFFBQVEsZ0JBQWdCO0FBQUEsRUFDbEQsV0FBVyxFQUFFLE1BQU0sYUFBYSxRQUFRLFVBQVU7QUFBQSxFQUNsRCxXQUFXLEVBQUUsTUFBTSxtQkFBbUIsUUFBUSxnQkFBZ0I7QUFBQSxFQUM5RCxlQUFlLEVBQUUsTUFBTSx1QkFBdUIsUUFBUSxtQkFBbUI7QUFBQSxFQUN6RSxTQUFTLEVBQUUsTUFBTSxtQkFBbUIsUUFBUSxXQUFXO0FBQ3pEO0FBQ0EsSUFBTSxVQUFVO0FBRWhCLElBQU0sV0FBVyxDQUFDLFFBQWdCLE1BQU0sR0FBRyxLQUFLLEVBQUUsTUFBTSxJQUFJLFFBQVEsWUFBWSxFQUFFLEdBQUcsUUFBUSxJQUFJO0FBUWpHLFNBQVMsZUFBZSxPQUFpRTtBQUN2RixRQUFNLE1BQU0sb0JBQUksSUFBdUI7QUFDdkMsUUFBTSxNQUFNLENBQUMsS0FBYSxPQUFlLFNBQWlCO0FBQ3hELFVBQU0sSUFBSSxJQUFJLElBQUksR0FBRyxLQUFLLEVBQUUsUUFBUSxDQUFDLEdBQUcsT0FBTyxDQUFDLEVBQUU7QUFDbEQsTUFBRSxPQUFPLEtBQUssS0FBSztBQUNuQixNQUFFLE1BQU0sS0FBSyxJQUFJO0FBQ2pCLFFBQUksSUFBSSxLQUFLLENBQUM7QUFBQSxFQUNoQjtBQUNBLGFBQVcsS0FBSyxPQUFPO0FBQ3JCLGVBQVcsQ0FBQyxHQUFHLENBQUMsS0FBSyxPQUFPLFFBQVEsRUFBRSxDQUFDLEVBQUcsS0FBSSxHQUFHLEdBQUcsRUFBRSxDQUFDO0FBQ3ZELFVBQU0sTUFBTSxVQUFVLEVBQUUsQ0FBQztBQUN6QixRQUFJLElBQUssS0FBSSxXQUFXLEtBQUssRUFBRSxDQUFDO0FBQUEsRUFDbEM7QUFDQSxTQUFPO0FBQ1Q7QUFHQSxTQUFTLFdBQVcsR0FBYyxTQUFzQztBQUN0RSxRQUFNLE9BQU8sb0JBQUksSUFBb0I7QUFDckMsYUFBVyxLQUFLLEVBQUUsTUFBTyxNQUFLLElBQUksSUFBSSxLQUFLLElBQUksQ0FBQyxLQUFLLEtBQUssQ0FBQztBQUMzRCxRQUFNLE1BQU0sQ0FBQyxHQUFHLFFBQVEsUUFBUSxDQUFDLEVBQUUsT0FBTyxDQUFDLENBQUMsRUFBRSxDQUFDLE1BQU0sS0FBSyxDQUFDO0FBQzNELFFBQU0sT0FBTyxJQUFJLFNBQVMsTUFBTSxDQUFDLEdBQUcsUUFBUSxRQUFRLENBQUM7QUFDckQsU0FBTyxLQUFLLElBQUksR0FBRyxHQUFHLEtBQUssSUFBSSxDQUFDLENBQUMsR0FBRyxDQUFDLE9BQU8sS0FBSyxJQUFJLENBQUMsS0FBSyxLQUFLLENBQUMsQ0FBQztBQUNwRTtBQUdPLFNBQVMsV0FBVyxRQUFrQixVQUFpQztBQUM1RSxNQUFJLFdBQVcsTUFBTSxTQUFVLFFBQU87QUFDdEMsTUFBSSxPQUFPLEtBQUssV0FBVyxFQUFHLFFBQU87QUFDckMsUUFBTSxNQUFNLE9BQU8sT0FBTyxDQUFDLEdBQUcsTUFBTSxJQUFJLEVBQUUsUUFBUSxDQUFDLElBQUksT0FBTztBQUM5RCxNQUFJLE1BQU0sTUFBTSxTQUFVLFFBQU87QUFDakMsTUFBSSxPQUFPLE9BQU8sVUFBVSxFQUFFLFNBQVMsT0FBTyxTQUFTLElBQUssUUFBTztBQUNuRSxNQUFJLElBQUksSUFBSSxNQUFNLEVBQUUsU0FBUyxLQUFLLE9BQU8sVUFBVSxNQUFNLFlBQWEsUUFBTztBQUM3RSxTQUFPO0FBQ1Q7QUFFTyxTQUFTLGFBQWEsUUFBZ0IsU0FBbUIsS0FBc0I7QUFDcEYsUUFBTSxRQUFRLFFBQVEsT0FBTyxDQUFDLE1BQTJDLEVBQUUsTUFBTSxNQUFNO0FBQ3ZGLFFBQU0sU0FBUyxRQUFRLE9BQU8sQ0FBQyxNQUE0QyxFQUFFLE1BQU0sT0FBTztBQUMxRixRQUFNLFVBQVUsb0JBQUksSUFBb0I7QUFDeEMsYUFBVyxLQUFLLE1BQU8sU0FBUSxJQUFJLEVBQUUsSUFBSSxRQUFRLElBQUksRUFBRSxDQUFDLEtBQUssS0FBSyxDQUFDO0FBQ25FLFFBQU0sU0FBeUIsQ0FBQztBQUNoQyxRQUFNLFVBQTBCLENBQUM7QUFFakMsYUFBVyxDQUFDLEtBQUssQ0FBQyxLQUFLLGVBQWUsS0FBSyxHQUFHO0FBQzVDLFVBQU0sV0FBVyxXQUFXLEdBQUcsT0FBTztBQUN0QyxVQUFNLEVBQUUsTUFBTSxPQUFPLElBQUksU0FBUyxHQUFHO0FBQ3JDLFVBQU0sU0FBUyxXQUFXLEVBQUUsUUFBUSxRQUFRO0FBQzVDLFFBQUksT0FBUSxTQUFRLEtBQUssRUFBRSxLQUFLLE1BQU0sT0FBTyxDQUFDO0FBQUEsUUFDekMsUUFBTyxLQUFLLEVBQUUsS0FBSyxNQUFNLFFBQVEsTUFBTSxTQUFTLFVBQVUsS0FBSyxNQUFNLFdBQVcsR0FBRyxJQUFJLEtBQUssU0FBUyxLQUFLLENBQUM7QUFBQSxFQUNsSDtBQUVBLFFBQU0sT0FBTyxvQkFBSSxJQUFvQjtBQUNyQyxhQUFXLEtBQUssT0FBUSxNQUFLLElBQUksRUFBRSxRQUFRLEtBQUssSUFBSSxFQUFFLEtBQUssS0FBSyxLQUFLLENBQUM7QUFDdEUsYUFBVyxDQUFDLE9BQU8sS0FBSyxLQUFLLE1BQU07QUFDakMsVUFBTSxNQUFNLFNBQVMsS0FBSztBQUMxQixVQUFNLE9BQU8sR0FBRyxLQUFLO0FBQ3JCLFVBQU0sU0FBUyxZQUFZLEtBQUssSUFBSSx3QkFBd0IsV0FBVyxLQUFLLElBQUksMEJBQTBCLFFBQVEsS0FBSyxLQUFLLElBQUksOEJBQThCLFFBQVEsTUFBTSxXQUFXLFNBQVM7QUFDaE0sUUFBSSxPQUFRLFNBQVEsS0FBSyxFQUFFLEtBQUssTUFBTSxPQUFPLENBQUM7QUFBQSxRQUN6QyxRQUFPLEtBQUssRUFBRSxLQUFLLE1BQU0sUUFBUSxlQUFVLEtBQUssVUFBSyxNQUFNLFNBQVMsVUFBVSxHQUFHLE9BQU8sU0FBUyxLQUFLLENBQUM7QUFBQSxFQUM5RztBQUNBLFNBQU8sS0FBSyxDQUFDLEdBQUcsTUFBTSxPQUFPLEVBQUUsU0FBUyxPQUFPLElBQUksT0FBTyxFQUFFLFNBQVMsT0FBTyxLQUFLLEVBQUUsV0FBVyxFQUFFLFlBQVksRUFBRSxJQUFJLGNBQWMsRUFBRSxHQUFHLENBQUM7QUFDdEksU0FBTyxFQUFFLEdBQUcsR0FBRyxRQUFRLFFBQVEsVUFBVSxTQUFTLFFBQVEsUUFBUSxTQUFTLEtBQUssUUFBUSxRQUFRO0FBQ2xHOzs7QUNqRk8sSUFBTSxlQUFOLE1BQW1CO0FBQUEsRUFDeEIsWUFBb0IsSUFBeUIsU0FBUyxjQUFjO0FBQWhEO0FBQXlCO0FBQUEsRUFBd0I7QUFBQSxFQUFqRDtBQUFBLEVBQXlCO0FBQUEsRUFFckMsUUFBUSxDQUFDLFNBQWlCLEdBQUcsS0FBSyxNQUFNLElBQUksZUFBZSxJQUFJLElBQUk7QUFBQSxFQUNuRSxPQUFPLENBQUMsV0FBbUIsR0FBRyxLQUFLLE1BQU0sSUFBSSxlQUFlLElBQUksZ0JBQWdCLE1BQU0sQ0FBQztBQUFBLEVBRS9GLE1BQWMsT0FBTyxNQUFzQztBQUN6RCxXQUFRLE1BQU0sS0FBSyxHQUFHLE9BQU8sSUFBSSxJQUFLLEtBQUssR0FBRyxLQUFLLElBQUksSUFBSTtBQUFBLEVBQzdEO0FBQUEsRUFDQSxNQUFjLFNBQVMsTUFBNkI7QUFDbEQsUUFBSSxNQUFNLEtBQUssR0FBRyxPQUFPLElBQUksRUFBRyxPQUFNLEtBQUssR0FBRyxPQUFPLElBQUk7QUFBQSxFQUMzRDtBQUFBLEVBRUEsTUFBTSxRQUFRLFFBQXlDO0FBQ3JELFdBQU8sYUFBYSxNQUFNLEtBQUssT0FBTyxLQUFLLEtBQUssTUFBTSxDQUFDLENBQUM7QUFBQSxFQUMxRDtBQUFBLEVBQ0EsTUFBTSxTQUFTLFFBQStDO0FBQzVELFdBQU8sY0FBYyxNQUFNLEtBQUssT0FBTyxLQUFLLE1BQU0saUJBQWlCLE1BQU0sQ0FBQyxDQUFDLENBQUM7QUFBQSxFQUM5RTtBQUFBLEVBRUEsTUFBTSxZQUFZLEdBQTJCO0FBQzNDLFVBQU0sTUFBTSxHQUFHLEtBQUssTUFBTSxJQUFJLGVBQWU7QUFDN0MsUUFBSSxDQUFFLE1BQU0sS0FBSyxHQUFHLE9BQU8sR0FBRyxFQUFJLE9BQU0sS0FBSyxHQUFHLE1BQU0sR0FBRztBQUN6RCxVQUFNLEtBQUssR0FBRyxNQUFNLEtBQUssS0FBSyxFQUFFLE1BQU0sR0FBRyxpQkFBaUIsQ0FBQyxDQUFDO0FBQUEsRUFDOUQ7QUFBQTtBQUFBLEVBR0EsTUFBTSxPQUFPLFFBQWdCLEtBQWEsU0FBMkM7QUFDbkYsVUFBTSxJQUFJLE1BQU0sS0FBSyxRQUFRLE1BQU07QUFDbkMsUUFBSSxDQUFDLEVBQUcsUUFBTztBQUNmLFVBQU0sT0FBTyxFQUFFLEdBQUcsR0FBRyxRQUFRLEVBQUUsT0FBTyxJQUFJLENBQUMsTUFBTyxFQUFFLFFBQVEsTUFBTSxFQUFFLEdBQUcsR0FBRyxRQUFRLElBQUksQ0FBRSxFQUFFO0FBQzFGLFVBQU0sS0FBSyxZQUFZLElBQUk7QUFDM0IsV0FBTztBQUFBLEVBQ1Q7QUFBQSxFQUVBLE1BQU0sTUFBTSxRQUF5QztBQUNuRCxVQUFNLElBQUksTUFBTSxLQUFLLFFBQVEsTUFBTTtBQUNuQyxRQUFJLENBQUMsRUFBRyxRQUFPO0FBQ2YsVUFBTSxPQUFnQixFQUFFLEdBQUcsR0FBRyxRQUFRLFNBQVM7QUFDL0MsVUFBTSxLQUFLLFlBQVksSUFBSTtBQUMzQixXQUFPO0FBQUEsRUFDVDtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsRUFNQSxNQUFNLGFBQWEsUUFBZ0IsTUFBTSxLQUFLLElBQUksR0FBNkM7QUFDN0YsVUFBTSxPQUFPLEtBQUssTUFBTSxnQkFBZ0IsTUFBTSxDQUFDO0FBQy9DLFVBQU0sTUFBTSxNQUFNLEtBQUssT0FBTyxJQUFJO0FBQ2xDLFFBQUksUUFBUSxLQUFNLFFBQU87QUFDekIsVUFBTSxPQUFPLGFBQWEsR0FBRztBQUM3QixVQUFNLFNBQVMsQ0FBQyxDQUFDLFFBQVEsS0FBSyxRQUFRLFVBQVUsTUFBTTtBQUN0RCxRQUFJLFFBQVEsT0FBUSxPQUFNLEtBQUssWUFBWSxhQUFhLFFBQVEsS0FBSyxTQUFTLEdBQUcsQ0FBQztBQUNsRixVQUFNLEtBQUssU0FBUyxJQUFJO0FBQ3hCLFVBQU0sS0FBSyxTQUFTLEtBQUssTUFBTSxpQkFBaUIsTUFBTSxDQUFDLENBQUM7QUFDeEQsV0FBTyxTQUFTLFdBQVc7QUFBQSxFQUM3QjtBQUFBO0FBQUEsRUFHQSxNQUFNLFFBQVEsUUFBK0I7QUFDM0MsVUFBTSxLQUFLLFNBQVMsS0FBSyxLQUFLLE1BQU0sQ0FBQztBQUNyQyxVQUFNLEtBQUssU0FBUyxLQUFLLE1BQU0sZ0JBQWdCLE1BQU0sQ0FBQyxDQUFDO0FBQ3ZELFVBQU0sS0FBSyxTQUFTLEtBQUssTUFBTSxpQkFBaUIsTUFBTSxDQUFDLENBQUM7QUFBQSxFQUMxRDtBQUFBO0FBQUEsRUFHQSxNQUFNLE1BQTBCO0FBQzlCLFVBQU0sTUFBTSxHQUFHLEtBQUssTUFBTSxJQUFJLGVBQWU7QUFDN0MsUUFBSSxDQUFFLE1BQU0sS0FBSyxHQUFHLE9BQU8sR0FBRyxFQUFJLFFBQU8sQ0FBQztBQUMxQyxVQUFNLE1BQWlCLENBQUM7QUFDeEIsZUFBVyxNQUFNLE1BQU0sS0FBSyxHQUFHLEtBQUssR0FBRyxHQUFHLE9BQU87QUFDL0MsWUFBTSxJQUFJLGFBQWEsTUFBTSxLQUFLLEdBQUcsS0FBSyxDQUFDLENBQUM7QUFDNUMsVUFBSSxFQUFHLEtBQUksS0FBSyxDQUFDO0FBQUEsSUFDbkI7QUFDQSxXQUFPO0FBQUEsRUFDVDtBQUFBO0FBQUEsRUFHQSxNQUFNLE1BQU0sUUFBZ0IsUUFBcUg7QUFDL0ksVUFBTSxVQUFVLE1BQU0sS0FBSyxRQUFRLE1BQU07QUFDekMsUUFBSSxPQUFPLFdBQVcsU0FBUyxNQUFNLEtBQUssQ0FBQyxRQUFTLFFBQU8sRUFBRSxPQUFPLFlBQVksU0FBUyxNQUFNLFVBQVUsTUFBTSxLQUFLLFNBQVMsTUFBTSxFQUFFO0FBQ3JJLFdBQU8sVUFBVSxFQUFFLE9BQU8sUUFBUSxRQUFRLFNBQVMsVUFBVSxLQUFLLElBQUk7QUFBQSxFQUN4RTtBQUNGOzs7QUxoRk8sSUFBTSxZQUFZO0FBRXpCLElBQU0sUUFBZ0IsQ0FBQyxRQUFRLFlBQVksU0FBUyxRQUFRO0FBU3JELElBQU0sWUFBTixjQUF3QiwwQkFBd0M7QUFBQSxFQVlyRSxZQUFZLE1BQTZCLE1BQWlCO0FBQ3hELFVBQU0sSUFBSTtBQUQ2QjtBQUFBLEVBRXpDO0FBQUEsRUFGeUM7QUFBQSxFQVhqQyxPQUFhO0FBQUEsRUFDYixTQUFTO0FBQUEsRUFDakIsU0FBdUIsQ0FBQztBQUFBLEVBQ3hCLFNBQXNCLEVBQUUsR0FBRyxlQUFlO0FBQUEsRUFDMUMsUUFBUSxvQkFBSSxJQUF1QjtBQUFBLEVBQ25DLFNBQVM7QUFBQSxFQUNULFVBQW1CLEVBQUUsR0FBRyxnQkFBZ0I7QUFBQSxFQUNoQyxVQUFVO0FBQUEsRUFDVixTQUFTO0FBQUEsRUFDVCxRQUFRO0FBQUEsRUFNaEIsSUFBSSxRQUFnQjtBQUNsQixXQUFPLFVBQVUsb0JBQUksS0FBSyxDQUFDO0FBQUEsRUFDN0I7QUFBQSxFQUVBLGNBQXNCO0FBQ3BCLFdBQU87QUFBQSxFQUNUO0FBQUEsRUFDQSxpQkFBeUI7QUFDdkIsV0FBTztBQUFBLEVBQ1Q7QUFBQSxFQUNBLFVBQWtCO0FBQ2hCLFdBQU87QUFBQSxFQUNUO0FBQUEsRUFFQSxXQUFvQztBQUNsQyxXQUFPLEVBQUUsTUFBTSxLQUFLLE1BQU0sUUFBUSxLQUFLLE9BQU87QUFBQSxFQUNoRDtBQUFBLEVBRUEsTUFBTSxTQUFTLE9BQVksUUFBd0M7QUFDakUsU0FBSyxPQUFPLE1BQU0sU0FBUyxPQUFPLElBQUksSUFBSSxNQUFNLE9BQU87QUFDdkQsU0FBSyxTQUFTLEtBQUssU0FBUyxjQUFjLEtBQUssU0FBUyxjQUFjLE9BQU8sT0FBTyxXQUFXLFdBQVcsTUFBTSxTQUFTO0FBQ3pILFNBQUssS0FBSztBQUNWLFdBQU8sVUFBVTtBQUNqQixVQUFNLE1BQU0sU0FBUyxPQUFPLE1BQU07QUFBQSxFQUNwQztBQUFBLEVBRUEsTUFBTSxTQUF3QjtBQUM1QixTQUFLLFVBQVUsU0FBUyxzQkFBc0IsVUFBVTtBQUN4RCxTQUFLLEtBQUs7QUFDVixVQUFNLEtBQUssT0FBTztBQUVsQixTQUFLLGlCQUFrQixLQUFLLFFBQVEsT0FBTyxZQUFZLE1BQU0sS0FBSyxLQUFLLE9BQU8sR0FBRyxHQUFNLENBQUU7QUFDekYsU0FBSyxjQUFjLEtBQUssSUFBSSxVQUFVLEdBQUcsc0JBQXNCLENBQUMsTUFBTSxNQUFNLEtBQUssUUFBUSxLQUFLLEtBQUssT0FBTyxDQUFDLENBQUM7QUFBQSxFQUM5RztBQUFBLEVBRUEsV0FBaUI7QUFBQSxFQUVqQjtBQUFBLEVBRUEsTUFBTSxTQUF3QjtBQUM1QixRQUFJO0FBQ0YsWUFBTSxJQUFJLE1BQU0sS0FBSyxLQUFLLE1BQU0sRUFBRSxLQUFLO0FBQ3ZDLFlBQU0sSUFBSSxNQUFNLFVBQVUsS0FBSyxLQUFLLE1BQU0sR0FBRyxLQUFLLFNBQVMsR0FBRyxFQUFFLE1BQU07QUFDdEUsWUFBTSxNQUFNLENBQUMsTUFBOEIsQ0FBQyxHQUFHLENBQUMsRUFBRSxJQUFJLENBQUMsQ0FBQyxHQUFHLENBQUMsTUFBTSxHQUFHLENBQUMsSUFBSSxFQUFFLEtBQUssSUFBSSxFQUFFLFVBQVUsU0FBUyxDQUFDLElBQUksRUFBRSxTQUFTLE9BQU8sSUFBSSxDQUFDLE1BQU0sQ0FBQyxFQUFFLE9BQU8sRUFBRSxLQUFLLEVBQUUsS0FBSyxFQUFFLEVBQUUsRUFBRSxLQUFLLEdBQUc7QUFDbEwsWUFBTSxPQUFPLEtBQUssVUFBVSxFQUFFLE9BQU8sV0FBVyxLQUFLLE9BQU8sVUFBVSxFQUFFLE9BQU8sWUFBWSxLQUFLLE9BQU8sV0FBVyxFQUFFLE9BQU8sV0FBVyxLQUFLLE9BQU8sVUFBVSxJQUFJLEVBQUUsSUFBSSxNQUFNLElBQUksS0FBSyxLQUFLO0FBQzFMLFdBQUssU0FBUyxFQUFFO0FBQ2hCLFdBQUssU0FBUyxFQUFFO0FBQ2hCLFdBQUssUUFBUSxFQUFFO0FBQ2YsV0FBSyxVQUFVLEVBQUU7QUFDakIsV0FBSyxTQUFTO0FBQ2QsVUFBSSxDQUFDLEtBQU0sTUFBSyxLQUFLO0FBQUEsSUFDdkIsU0FBUyxHQUFHO0FBQ1YsMEJBQUcsT0FBTyxpQ0FBaUMsYUFBYSxRQUFRLEVBQUUsVUFBVSxPQUFPLENBQUMsQ0FBQyxJQUFJLEVBQUUsTUFBTSxRQUFRLENBQUM7QUFBQSxJQUM1RztBQUFBLEVBQ0Y7QUFBQSxFQUVRLFdBQXlCO0FBQy9CLFdBQU8sSUFBSSxhQUFhLEtBQUssS0FBSyxHQUFHLENBQUM7QUFBQSxFQUN4QztBQUFBLEVBRUEsTUFBYyxXQUFXLE9BQTRDO0FBQ25FLFNBQUssU0FBUyxNQUFNLEtBQUssS0FBSyxNQUFNLEVBQUUsV0FBVyxFQUFFLEdBQUcsS0FBSyxRQUFRLEdBQUcsTUFBTSxDQUFDO0FBQUEsRUFDL0U7QUFBQTtBQUFBLEVBR0EsTUFBTSxhQUFhLFFBQStCO0FBQ2hELFVBQU0sS0FBSyxXQUFXLEVBQUUsV0FBVyxDQUFDLEdBQUcsb0JBQUksSUFBSSxDQUFDLEdBQUcsS0FBSyxPQUFPLFdBQVcsTUFBTSxDQUFDLENBQUMsRUFBRSxDQUFDO0FBQ3JGLHdCQUFHLE9BQU8saUVBQWlFO0FBQUEsRUFDN0U7QUFBQTtBQUFBLEVBR0EsTUFBTSxnQkFBZ0IsUUFBK0I7QUFDbkQsVUFBTSxLQUFLLE1BQU0sb0JBQUcsUUFBUSxLQUFLLEtBQUssRUFBRSxPQUFPLHdCQUF3QixNQUFNLElBQUksU0FBUyxtR0FBbUcsUUFBUSxXQUFXLFFBQVEsS0FBSyxDQUFDO0FBQzlOLFFBQUksQ0FBQyxHQUFJO0FBQ1QsVUFBTSxLQUFLLFdBQVcsRUFBRSxZQUFZLEtBQUssT0FBTyxXQUFXLE9BQU8sQ0FBQyxNQUFNLE1BQU0sTUFBTSxHQUFHLFdBQVcsS0FBSyxPQUFPLFVBQVUsT0FBTyxDQUFDLE1BQU0sTUFBTSxNQUFNLEVBQUUsQ0FBQztBQUN0SixVQUFNLEtBQUssU0FBUyxFQUFFLFFBQVEsTUFBTTtBQUNwQyxVQUFNLEtBQUssT0FBTztBQUNsQixTQUFLLEdBQUcsRUFBRSxNQUFNLFdBQVcsQ0FBQztBQUFBLEVBQzlCO0FBQUEsRUFFQSxNQUFNLFlBQVksUUFBZ0IsS0FBYSxTQUFpQztBQUM5RSxVQUFNLEtBQUssU0FBUyxFQUFFLE9BQU8sUUFBUSxLQUFLLE9BQU87QUFDakQsVUFBTSxLQUFLLE9BQU87QUFBQSxFQUNwQjtBQUFBLEVBRUEsTUFBTSxlQUFlLFFBQStCO0FBQ2xELFVBQU0sS0FBSyxTQUFTLEVBQUUsTUFBTSxNQUFNO0FBQ2xDLFVBQU0sS0FBSyxPQUFPO0FBQ2xCLFNBQUssR0FBRyxFQUFFLE1BQU0sUUFBUSxPQUFPLENBQUM7QUFBQSxFQUNsQztBQUFBO0FBQUEsRUFHQSxNQUFNLFFBQVEsUUFBK0I7QUFDM0MsVUFBTSxLQUFLLE1BQU0sb0JBQUcsUUFBUSxLQUFLLEtBQUssRUFBRSxPQUFPLFdBQVcsTUFBTSxJQUFJLFNBQVMsa0ZBQWtGLFFBQVEsVUFBVSxDQUFDO0FBQ2xMLFFBQUksQ0FBQyxHQUFJO0FBQ1QsVUFBTSxLQUFLLFNBQVMsRUFBRSxRQUFRLE1BQU07QUFDcEMsVUFBTSxLQUFLLFdBQVcsRUFBRSxZQUFZLENBQUMsR0FBRyxvQkFBSSxJQUFJLENBQUMsR0FBRyxLQUFLLE9BQU8sWUFBWSxNQUFNLENBQUMsQ0FBQyxHQUFHLFdBQVcsS0FBSyxPQUFPLFVBQVUsT0FBTyxDQUFDLE1BQU0sTUFBTSxNQUFNLEVBQUUsQ0FBQztBQUNySixVQUFNLEtBQUssT0FBTztBQUNsQixTQUFLLEdBQUcsRUFBRSxNQUFNLFNBQVMsT0FBTyxDQUFDO0FBQUEsRUFDbkM7QUFBQSxFQUVBLE1BQU0sY0FBYyxRQUErQjtBQUNqRCxVQUFNLEtBQUssTUFBTSxvQkFBRyxRQUFRLEtBQUssS0FBSyxFQUFFLE9BQU8sVUFBVSxNQUFNLFlBQVksU0FBUywrRkFBK0YsUUFBUSxVQUFVLFFBQVEsS0FBSyxDQUFDO0FBQ25OLFFBQUksQ0FBQyxHQUFJO0FBQ1QsVUFBTSxLQUFLLFNBQVMsRUFBRSxRQUFRLE1BQU07QUFDcEMsVUFBTSxLQUFLLE9BQU87QUFBQSxFQUNwQjtBQUFBLEVBRUEsR0FBRyxPQUE4QztBQUMvQyxTQUFLLEtBQUssS0FBSyxhQUFhLEVBQUUsTUFBTSxXQUFXLE1BQU0sQ0FBQztBQUFBLEVBQ3hEO0FBQUEsRUFFQSxXQUFXLE1BQThCO0FBQ3ZDLFNBQUssVUFBVSxFQUFFLEdBQUcsS0FBSyxTQUFTLEdBQUcsS0FBSztBQUMxQyxTQUFLLEtBQUs7QUFBQSxFQUNaO0FBQUEsRUFFQSxNQUFNLGNBQTZCO0FBQ2pDLFNBQUssU0FBUyxNQUFNLEtBQUssS0FBSyxNQUFNLEVBQUUsV0FBVyxFQUFFLEdBQUcsS0FBSyxRQUFRLFFBQVEsQ0FBQyxLQUFLLE9BQU8sT0FBTyxDQUFDO0FBQ2hHLFNBQUssS0FBSztBQUFBLEVBQ1o7QUFBQSxFQUVBLGVBQXFCO0FBQ25CLFNBQUssS0FBSyxhQUFhO0FBQUEsRUFDekI7QUFBQSxFQUVBLE1BQU0sV0FBVyxRQUErQjtBQUM5QyxVQUFNLEtBQUssTUFBTSxvQkFBRyxRQUFRLEtBQUssS0FBSyxFQUFFLE9BQU8sVUFBVSxNQUFNLFNBQVMsU0FBUyxrQ0FBa0MsTUFBTSxzRkFBc0YsUUFBUSxVQUFVLFFBQVEsS0FBSyxDQUFDO0FBQy9PLFFBQUksQ0FBQyxHQUFJO0FBQ1QsVUFBTSxLQUFLLEtBQUssTUFBTSxFQUFFLFdBQVcsTUFBTTtBQUN6QyxVQUFNLEtBQUssT0FBTztBQUNsQixTQUFLLEdBQUcsRUFBRSxNQUFNLFdBQVcsQ0FBQztBQUFBLEVBQzlCO0FBQUEsRUFFQSxhQUFhLFFBQTZCO0FBQ3hDLFNBQUssS0FBSyxLQUFLLGFBQWEsS0FBSyxRQUFRLFFBQVEsS0FBSyxPQUFPO0FBQUEsRUFDL0Q7QUFBQTtBQUFBLEVBR1EsVUFBVSxJQUF1QjtBQUN2QyxVQUFNLE9BQU8sS0FBSyxNQUFNLElBQUksS0FBSyxNQUFNO0FBQ3ZDLFFBQUksQ0FBQyxLQUFNLGNBQWEsSUFBSSxNQUFNLEtBQUssT0FBTztBQUFBLGFBQ3JDLEtBQUssVUFBVSxXQUFZLGNBQWEsSUFBSSxNQUFNLEtBQUssUUFBUSxJQUFJO0FBQUEsYUFDbkUsS0FBSyxVQUFVLFlBQVksS0FBSyxRQUFTLFlBQVcsSUFBSSxNQUFNLEtBQUssUUFBUSxLQUFLLE9BQU87QUFBQSxRQUMzRixVQUFTLElBQUksTUFBTSxLQUFLLE1BQU07QUFBQSxFQUNyQztBQUFBO0FBQUEsRUFHUSxPQUFhO0FBQ25CLFVBQU0sV0FBVyxLQUFLO0FBQ3RCLFVBQU0sTUFBTSxTQUFTO0FBQ3JCLGFBQVMsTUFBTTtBQUNmLFFBQUksQ0FBQyxLQUFLLE9BQVEscUJBQUcsYUFBYSxRQUFRO0FBQUEsYUFDakMsS0FBSyxTQUFTLFVBQVUsS0FBSyxPQUFRLFVBQVMsVUFBVSxNQUFNLEtBQUssTUFBTTtBQUFBLGFBQ3pFLEtBQUssU0FBUyxXQUFZLGNBQWEsVUFBVSxJQUFJO0FBQUEsY0FDcEQsS0FBSyxTQUFTLFdBQVcsS0FBSyxTQUFTLGFBQWEsS0FBSyxPQUFRLE1BQUssVUFBVSxRQUFRO0FBQUEsUUFDN0YsY0FBYSxVQUFVLE1BQU0sS0FBSyxPQUFPO0FBQzlDLGFBQVMsWUFBWTtBQUFBLEVBQ3ZCO0FBQ0Y7OztBUHJMQSxJQUFxQixxQkFBckIsY0FBZ0Qsd0JBQTRCO0FBQUEsRUFDMUUsV0FBdUIsRUFBRSxZQUFZLEVBQUU7QUFBQSxFQUV2QyxNQUFNLFNBQXdCO0FBQzVCLFVBQU0sT0FBUSxNQUFNLEtBQUssU0FBUztBQUNsQyxTQUFLLFdBQVcsRUFBRSxZQUFZLE9BQU8sTUFBTSxlQUFlLFdBQVcsS0FBSyxhQUFhLEVBQUU7QUFDekYsU0FBSyxhQUFhLFdBQVcsQ0FBQyxTQUF3QixJQUFJLFVBQVUsTUFBTSxJQUFJLENBQUM7QUFDL0UsU0FBSyxjQUFjLElBQUksZ0JBQWdCLEtBQUssS0FBSyxJQUFJLENBQUM7QUFDdEQsU0FBSyxjQUFjLGVBQWUsaUJBQWlCLE1BQU0sS0FBSyxLQUFLLFNBQVMsQ0FBQztBQUM3RSxTQUFLLFdBQVcsRUFBRSxJQUFJLFFBQVEsTUFBTSxzQkFBc0IsVUFBVSxNQUFNLEtBQUssS0FBSyxTQUFTLEVBQUUsQ0FBQztBQUNoRyxTQUFLLElBQUksVUFBVSxjQUFjLE1BQU0sS0FBSyxLQUFLLE1BQU0sQ0FBQztBQUFBLEVBQzFEO0FBQUEsRUFFQSxRQUFvQjtBQUNsQixXQUFPLElBQUksV0FBVyxLQUFLLElBQUksTUFBTSxPQUFpQztBQUFBLEVBQ3hFO0FBQUEsRUFFQSxLQUFrQjtBQUNoQixXQUFPLEtBQUssSUFBSSxNQUFNO0FBQUEsRUFDeEI7QUFBQSxFQUVBLE1BQU0sY0FBYyxNQUE2QjtBQUMvQyxTQUFLLFNBQVMsYUFBYTtBQUMzQixVQUFNLEtBQUssU0FBUyxLQUFLLFFBQVE7QUFDakMsVUFBTSxLQUFLLE1BQU07QUFBQSxFQUNuQjtBQUFBLEVBRUEsTUFBYyxRQUF1QjtBQUNuQyxRQUFJLEtBQUssU0FBUyxhQUFhLEVBQUcsT0FBTSxLQUFLLE1BQU0sRUFBRSxhQUFhLFdBQVcsVUFBVSxvQkFBSSxLQUFLLENBQUMsR0FBRyxLQUFLLFNBQVMsVUFBVSxDQUFDO0FBQUEsRUFDL0g7QUFBQSxFQUVBLE1BQU0sV0FBMEI7QUFDOUIsVUFBTSxXQUFXLEtBQUssSUFBSSxVQUFVLGdCQUFnQixTQUFTLEVBQUUsQ0FBQztBQUNoRSxVQUFNLE9BQU8sWUFBWSxLQUFLLElBQUksVUFBVSxRQUFRLEtBQUs7QUFDekQsUUFBSSxDQUFDLFNBQVUsT0FBTSxLQUFLLGFBQWEsRUFBRSxNQUFNLFdBQVcsUUFBUSxLQUFLLENBQUM7QUFDeEUsU0FBSyxJQUFJLFVBQVUsV0FBVyxJQUFJO0FBQUEsRUFDcEM7QUFBQSxFQUVBLGVBQXFCO0FBQ25CLFVBQU0sVUFBVyxLQUFLLElBQVk7QUFDbEMsYUFBUyxPQUFPO0FBQ2hCLGFBQVMsY0FBYyxLQUFLLFNBQVMsRUFBRTtBQUFBLEVBQ3pDO0FBQUE7QUFBQSxFQUdBLE1BQU0sYUFBYSxRQUFzQixRQUF1QixTQUFpQztBQUMvRixVQUFNLFFBQVEsVUFBVSxvQkFBSSxLQUFLLENBQUM7QUFDbEMsVUFBTSxJQUFJLEVBQUUsR0FBRyxpQkFBaUIsR0FBRyxTQUFTLFFBQVEsT0FBZ0IsS0FBSyxHQUFHO0FBQzVFLFVBQU0sUUFBUSxZQUFZLFFBQVEsUUFBUSxHQUFHLEtBQUs7QUFDbEQsVUFBTSxPQUFPLFdBQVcsRUFBRSxPQUFPLEtBQUs7QUFDdEMsVUFBTSxRQUFRLEVBQUUsVUFBVSxVQUFVLEVBQUUsVUFBVSxRQUFRLE1BQU0sTUFBTSxHQUFHLENBQUMsSUFBSSxHQUFHLElBQUksT0FBTyxLQUFLO0FBQy9GLFVBQU0sS0FBSyxLQUFLLElBQUksTUFBTTtBQUMxQixRQUFJLENBQUUsTUFBTSxHQUFHLE9BQU8sWUFBWSxFQUFJLE9BQU0sR0FBRyxNQUFNLFlBQVk7QUFDakUsVUFBTSxPQUFPLEdBQUcsWUFBWSxtQkFBbUIsS0FBSztBQUNwRCxVQUFNLE1BQU0sR0FBRyxZQUFZLFVBQVUsS0FBSztBQUMxQyxVQUFNLEdBQUcsTUFBTSxNQUFNLGFBQWEsT0FBTyxPQUFPLFNBQVMsUUFBUSxRQUFRLEdBQUcsS0FBSyxDQUFDLENBQUM7QUFDbkYsVUFBTSxHQUFHLE1BQU0sS0FBSyxNQUFNLEtBQUssQ0FBQztBQUNoQyx3QkFBRyxPQUFPLFNBQVMsSUFBSSxRQUFRLEdBQUcsR0FBRztBQUFBLEVBQ3ZDO0FBQ0Y7IiwKICAibmFtZXMiOiBbImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAic2l0ZXMiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAic2l0ZXMiLCAiaW1wb3J0X2hlbGVuaXRlIl0KfQo=
