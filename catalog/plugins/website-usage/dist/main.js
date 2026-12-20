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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vLi4vLi4vLi4vcGFja2FnZXMvdXNhZ2Utc2NoZW1hL3NyYy9sZWFybi50cyIsICIuLi8uLi8uLi8uLi9wYWNrYWdlcy91c2FnZS1zY2hlbWEvc3JjL2luZGV4LnRzIiwgIi4uL3NyYy9hZ2dyZWdhdGUudHMiLCAiLi4vc3JjL2V4cG9ydGVyLnRzIiwgIi4uL3NyYy9zZXR0aW5ncy50cyIsICIuLi9zcmMvc3RvcmUudHMiLCAiLi4vc3JjL3ZpZXcudHMiLCAiLi4vc3JjL3BhZ2VzLnRzIiwgIi4uL3NyYy9sZWFybi9pbmZvLnRzIiwgIi4uL3NyYy9sZWFybi9wYWdlcy50cyIsICIuLi9zcmMvbGVhcm4vc2NvcmUudHMiLCAiLi4vc3JjL2xlYXJuL3Byb2ZpbGUudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFdlYnNpdGUgdXNhZ2U6IHNob3dzIHRoZSBzaXRlcyB5b3UgdXNlIGFuZCwgZm9yIFJlZGRpdCwgdGhlIHBvc3RzIHlvdSBvcGVuIGFuZCB2b3RlIG9uLiBJdCBvbmx5IHJlYWRzIGFuZCB3cml0ZXMgZmlsZXMgaW4gdGhlXG4vLyB2YXVsdCdzIFwiV2Vic2l0ZSBVc2FnZVwiIGZvbGRlciAodGhlIGJyb3dzZXIgZXh0ZW5zaW9uIHdyaXRlcyB0aGVtKS4gSXQgaGFzIG5vIG5ldHdvcmsgYWNjZXNzLlxuaW1wb3J0IHsgUGx1Z2luLCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IFVTQUdFX0ZPTERFUiwgdHlwZSBVc2FnZUV2ZW50IH0gZnJvbSAnQGhlbGVuaXRlL3VzYWdlLXNjaGVtYSc7XG5pbXBvcnQgeyBERUZBVUxUX0ZJTFRFUlMsIGRheVN0cmluZywgZGF5c0JlZm9yZSwgZmlsdGVyUG9zdHMsIGluc2lnaHRzLCByYW5nZVN0YXJ0LCB0eXBlIEZpbHRlcnMgfSBmcm9tICcuL2FnZ3JlZ2F0ZSc7XG5pbXBvcnQgeyB0b0NzdiwgeWVhckluUmV2aWV3IH0gZnJvbSAnLi9leHBvcnRlcic7XG5pbXBvcnQgeyBVc2FnZVNldHRpbmdUYWIgfSBmcm9tICcuL3NldHRpbmdzJztcbmltcG9ydCB7IFVzYWdlU3RvcmUsIHR5cGUgRmlsZUFkYXB0ZXIgfSBmcm9tICcuL3N0b3JlJztcbmltcG9ydCB7IFVzYWdlVmlldywgVklFV19UWVBFLCB0eXBlIFVzYWdlSG9zdCB9IGZyb20gJy4vdmlldyc7XG5cbmludGVyZmFjZSBQbHVnaW5EYXRhIHtcbiAgLyoqIERlbGV0ZSBldmVudHMgb2xkZXIgdGhhbiB0aGlzIG1hbnkgZGF5cyBhdCBzdGFydHVwOyAwIGtlZXBzIGV2ZXJ5dGhpbmcuICovXG4gIHJldGFpbkRheXM6IG51bWJlcjtcbn1cblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgV2Vic2l0ZVVzYWdlUGx1Z2luIGV4dGVuZHMgUGx1Z2luIGltcGxlbWVudHMgVXNhZ2VIb3N0IHtcbiAgc2V0dGluZ3M6IFBsdWdpbkRhdGEgPSB7IHJldGFpbkRheXM6IDAgfTtcblxuICBhc3luYyBvbmxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZGF0YSA9IChhd2FpdCB0aGlzLmxvYWREYXRhKCkpIGFzIFBhcnRpYWw8UGx1Z2luRGF0YT4gfCBudWxsO1xuICAgIHRoaXMuc2V0dGluZ3MgPSB7IHJldGFpbkRheXM6IHR5cGVvZiBkYXRhPy5yZXRhaW5EYXlzID09PSAnbnVtYmVyJyA/IGRhdGEucmV0YWluRGF5cyA6IDAgfTtcbiAgICB0aGlzLnJlZ2lzdGVyVmlldyhWSUVXX1RZUEUsIChsZWFmOiBXb3Jrc3BhY2VMZWFmKSA9PiBuZXcgVXNhZ2VWaWV3KGxlYWYsIHRoaXMpKTtcbiAgICB0aGlzLmFkZFNldHRpbmdUYWIobmV3IFVzYWdlU2V0dGluZ1RhYih0aGlzLmFwcCwgdGhpcykpO1xuICAgIHRoaXMuYWRkUmliYm9uSWNvbignYmFyLWNoYXJ0LTMnLCAnV2Vic2l0ZSB1c2FnZScsICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldygpKTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4nLCBuYW1lOiAnT3BlbiB3ZWJzaXRlIHVzYWdlJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldygpIH0pO1xuICAgIHRoaXMuYXBwLndvcmtzcGFjZS5vbkxheW91dFJlYWR5KCgpID0+IHZvaWQgdGhpcy5wcnVuZSgpKTtcbiAgfVxuXG4gIHN0b3JlKCk6IFVzYWdlU3RvcmUge1xuICAgIHJldHVybiBuZXcgVXNhZ2VTdG9yZSh0aGlzLmFwcC52YXVsdC5hZGFwdGVyIGFzIHVua25vd24gYXMgRmlsZUFkYXB0ZXIpO1xuICB9XG5cbiAgZnMoKTogRmlsZUFkYXB0ZXIge1xuICAgIHJldHVybiB0aGlzLmFwcC52YXVsdC5hZGFwdGVyIGFzIHVua25vd24gYXMgRmlsZUFkYXB0ZXI7XG4gIH1cblxuICBhc3luYyBzZXRSZXRhaW5EYXlzKGRheXM6IG51bWJlcik6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuc2V0dGluZ3MucmV0YWluRGF5cyA9IGRheXM7XG4gICAgYXdhaXQgdGhpcy5zYXZlRGF0YSh0aGlzLnNldHRpbmdzKTtcbiAgICBhd2FpdCB0aGlzLnBydW5lKCk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHBydW5lKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLnNldHRpbmdzLnJldGFpbkRheXMgPiAwKSBhd2FpdCB0aGlzLnN0b3JlKCkuZGVsZXRlQmVmb3JlKGRheXNCZWZvcmUoZGF5U3RyaW5nKG5ldyBEYXRlKCkpLCB0aGlzLnNldHRpbmdzLnJldGFpbkRheXMpKTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5WaWV3KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGV4aXN0aW5nID0gdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpWzBdO1xuICAgIGNvbnN0IGxlYWYgPSBleGlzdGluZyA/PyB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhZigndGFiJyk7XG4gICAgaWYgKCFleGlzdGluZykgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1RZUEUsIGFjdGl2ZTogdHJ1ZSB9KTtcbiAgICB0aGlzLmFwcC53b3Jrc3BhY2UucmV2ZWFsTGVhZihsZWFmKTtcbiAgfVxuXG4gIG9wZW5TZXR0aW5ncygpOiB2b2lkIHtcbiAgICBjb25zdCBzZXR0aW5nID0gKHRoaXMuYXBwIGFzIGFueSkuc2V0dGluZztcbiAgICBzZXR0aW5nPy5vcGVuPy4oKTtcbiAgICBzZXR0aW5nPy5vcGVuVGFiQnlJZD8uKHRoaXMubWFuaWZlc3QuaWQpO1xuICB9XG5cbiAgLyoqIFdyaXRlcyBcIlllYXIgaW4gcmV2aWV3IDxwZXJpb2Q+XCIgKG1hcmtkb3duKSBhbmQgYSBDU1Ygb2YgdGhlIGZpbHRlcmVkIHBvc3RzIGludG8gdGhlIFdlYnNpdGUgVXNhZ2UgZm9sZGVyLiAqL1xuICBhc3luYyBleHBvcnRSZXZpZXcoZXZlbnRzOiBVc2FnZUV2ZW50W10sIGRvbWFpbjogc3RyaW5nIHwgbnVsbCwgZmlsdGVyczogRmlsdGVycyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHRvZGF5ID0gZGF5U3RyaW5nKG5ldyBEYXRlKCkpO1xuICAgIGNvbnN0IGYgPSB7IC4uLkRFRkFVTFRfRklMVEVSUywgLi4uZmlsdGVycywgYWN0aW9uOiAnYWxsJyBhcyBjb25zdCwgc3ViOiAnJyB9O1xuICAgIGNvbnN0IHBvc3RzID0gZmlsdGVyUG9zdHMoZXZlbnRzLCBkb21haW4sIGYsIHRvZGF5KTtcbiAgICBjb25zdCBmcm9tID0gcmFuZ2VTdGFydChmLnJhbmdlLCB0b2RheSk7XG4gICAgY29uc3QgbGFiZWwgPSBmLnJhbmdlID09PSAneWVhcicgfHwgZi5yYW5nZSA9PT0gJ2FsbCcgPyB0b2RheS5zbGljZSgwLCA0KSA6IGAke2Zyb219IHRvICR7dG9kYXl9YDtcbiAgICBjb25zdCBmcyA9IHRoaXMuYXBwLnZhdWx0LmFkYXB0ZXI7XG4gICAgaWYgKCEoYXdhaXQgZnMuZXhpc3RzKFVTQUdFX0ZPTERFUikpKSBhd2FpdCBmcy5ta2RpcihVU0FHRV9GT0xERVIpO1xuICAgIGNvbnN0IG5vdGUgPSBgJHtVU0FHRV9GT0xERVJ9L1llYXIgaW4gcmV2aWV3ICR7bGFiZWx9Lm1kYDtcbiAgICBjb25zdCBjc3YgPSBgJHtVU0FHRV9GT0xERVJ9L1Bvc3RzICR7bGFiZWx9LmNzdmA7XG4gICAgYXdhaXQgZnMud3JpdGUobm90ZSwgeWVhckluUmV2aWV3KGxhYmVsLCBwb3N0cywgaW5zaWdodHMoZXZlbnRzLCBkb21haW4sIGYsIHRvZGF5KSkpO1xuICAgIGF3YWl0IGZzLndyaXRlKGNzdiwgdG9Dc3YocG9zdHMpKTtcbiAgICB1aS5ub3RpY2UoYFdyb3RlICR7bm90ZX0gYW5kICR7Y3N2fS5gKTtcbiAgfVxufVxuIiwgIi8vIExlYXJuaW5nIG1vZGU6IHRoZSBzYW1wbGUsIHByb2dyZXNzIGFuZCBwcm9maWxlIGZpbGVzLCB0aGUgdGhyZXNob2xkcywgYW5kIHRoZSBzZWNyZXQgY2hlY2sgYm90aCB0aGUgYnJvd3NlciBleHRlbnNpb24gYW5kXG4vLyB0aGUgcGx1Z2luJ3Mgc2NvcmVyIGFwcGx5LiBTYW1wbGVzIGhvbGQgcGFnZSBzdHJ1Y3R1cmUgYW5kIHNob3J0IGxhYmVscyBvbmx5LCBuZXZlciB2YWx1ZXMgYSB1c2VyIHR5cGVkLlxuXG4vKiogVGhyZXNob2xkcywgaW4gb25lIHBsYWNlLiAqL1xuZXhwb3J0IGNvbnN0IExFQVJOID0ge1xuICAvKiogU2FtcGxlcyB0byBjb2xsZWN0IGJlZm9yZSB0aGUgcGx1Z2luIHNjb3JlcyB0aGVtLiAqL1xuICBzYW1wbGVzOiAxMDAsXG4gIC8qKiBGZXdlc3Qgc2FtcGxlcyB0aGF0IG1heSBiZSByZXZpZXdlZCB3aGVuIGxlYXJuaW5nIGlzIHN0b3BwZWQgZWFybHkuICovXG4gIG1pblNhbXBsZXM6IDIwLFxuICAvKiogQSBmaWVsZCBtdXN0IGJlIHByZXNlbnQgaW4gdGhpcyBzaGFyZSBvZiB0aGUgc2FtcGxlcyBvZiBhIHBhZ2UgdHlwZS4gKi9cbiAgY292ZXJhZ2U6IDAuNixcbiAgLyoqIE9uZSBkaXN0aW5jdCB2YWx1ZSBpbiB0aGlzIG1hbnkgc2FtcGxlcyBvciBtb3JlIGlzIGEgY29uc3RhbnQuICovXG4gIGNvbnN0YW50TWluOiAxMCxcbiAgLyoqIEEgY2xpY2sgdGFyZ2V0IG11c3QgYmUgc2VlbiB0aGlzIG1hbnkgdGltZXMuICovXG4gIGNsaWNrTWluOiAzLFxuICAvKiogTG9uZ2VzdCBrZXB0IHZhbHVlOyBhIGxvbmdlciBvbmUgaXMgXCJ0b28gbG9uZ1wiLiAqL1xuICBtYXhWYWx1ZTogODAsXG4gIC8qKiBMb25nZXN0IGxhYmVsIG9yIHZhbHVlIHN0b3JlZCBpbiBhIHNhbXBsZS4gKi9cbiAgbWF4TGFiZWw6IDEyMCxcbn0gYXMgY29uc3Q7XG5cbmV4cG9ydCBjb25zdCBMRUFSTklOR19GT0xERVIgPSAnbGVhcm5pbmcnO1xuZXhwb3J0IGNvbnN0IFBST0ZJTEVTX0ZPTERFUiA9ICdwcm9maWxlcyc7XG5leHBvcnQgY29uc3Qgc2FtcGxlc0ZpbGVOYW1lID0gKGRvbWFpbjogc3RyaW5nKTogc3RyaW5nID0+IGAke2RvbWFpbn0uc2FtcGxlcy5qc29uYDtcbmV4cG9ydCBjb25zdCBwcm9ncmVzc0ZpbGVOYW1lID0gKGRvbWFpbjogc3RyaW5nKTogc3RyaW5nID0+IGAke2RvbWFpbn0ucHJvZ3Jlc3MuanNvbmA7XG5leHBvcnQgY29uc3QgcHJvZmlsZUZpbGVOYW1lID0gKGRvbWFpbjogc3RyaW5nKTogc3RyaW5nID0+IGAke2RvbWFpbn0uanNvbmA7XG5cbmNvbnN0IEVNQUlMID0gL1teXFxzQF0rQFteXFxzQF0rXFwuW2Etel17Mix9L2k7XG5jb25zdCBKV1QgPSAvXFxiZXlKW1xcdy1dezUsfVxcLltcXHctXXs1LH1cXC5bXFx3LV17MCx9LztcbmNvbnN0IFBSRUZJWEVEID0gL1xcYig/OnNrfHBrfGdocHxnaG98eG94W2JhcF18QUtJQXxBSXphfHlhMjkpWy1fLkEtWmEtejAtOV17OCx9LztcbmNvbnN0IFVVSUQgPSAvXlswLTlhLWZdezh9LVswLTlhLWZdezR9LVswLTlhLWZdezR9LVswLTlhLWZdezR9LVswLTlhLWZdezEyfSQvaTtcbmNvbnN0IEhFWCA9IC9eWzAtOWEtZl17MTYsfSQvaTtcbmNvbnN0IExBQkVMTEVEID0gL1xcYig/OnBhc3N3b3JkfHBhc3N3ZHxzZWNyZXR8dG9rZW58YXBpW18tXT9rZXl8YmVhcmVyfHNlc3Npb24oPzppZCk/KVxcYlxccypbOj1dL2k7XG5cbi8qKiBUcnVlIHdoZW4gYSB2YWx1ZSBsb29rcyBsaWtlIHNvbWV0aGluZyBwcml2YXRlOiBhbiBlbWFpbCwgYSB0b2tlbiwgYSBrZXksIGEgY2FyZCBudW1iZXIsIGEgbG9uZyBoZXggb3IgYmFzZTY0IHN0cmluZy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBsb29rc1NlY3JldCh2YWx1ZTogc3RyaW5nKTogYm9vbGVhbiB7XG4gIGNvbnN0IHYgPSB2YWx1ZS50cmltKCk7XG4gIGlmICghdikgcmV0dXJuIGZhbHNlO1xuICBpZiAoRU1BSUwudGVzdCh2KSB8fCBKV1QudGVzdCh2KSB8fCBQUkVGSVhFRC50ZXN0KHYpIHx8IExBQkVMTEVELnRlc3QodikgfHwgVVVJRC50ZXN0KHYpKSByZXR1cm4gdHJ1ZTtcbiAgY29uc3QgZGlnaXRzID0gdi5yZXBsYWNlKC9bXFxzLV0vZywgJycpO1xuICBpZiAoL15cXGR7MTMsMTl9JC8udGVzdChkaWdpdHMpICYmIC9eW1xcZFxccy1dKyQvLnRlc3QodikpIHJldHVybiB0cnVlO1xuICBpZiAoSEVYLnRlc3QodikpIHJldHVybiB0cnVlO1xuICAvLyBBIGxvbmcgcnVuIHdpdGggbm8gc3BhY2VzIHRoYXQgbWl4ZXMgbGV0dGVycyBhbmQgZGlnaXRzIChiYXNlNjQsIGFuIG9wYXF1ZSB0b2tlbikuXG4gIHJldHVybiAhL1xccy8udGVzdCh2KSAmJiB2Lmxlbmd0aCA+PSAyNCAmJiAvXltBLVphLXowLTkrLz1fLV0rJC8udGVzdCh2KSAmJiAvXFxkLy50ZXN0KHYpICYmIC9bQS1aYS16XS8udGVzdCh2KTtcbn1cblxuLyoqIEEgdmFsdWUgdGhhdCBjaGFuZ2VzIG9uIGV2ZXJ5IGxvYWQ6IGFuIGlkLCBhIGxvbmcgbnVtYmVyLCBvciBtb3N0bHkgZGlnaXRzIGFuZCBzeW1ib2xzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGxvb2tzTm9pc3kodmFsdWU6IHN0cmluZyk6IGJvb2xlYW4ge1xuICBjb25zdCB2ID0gdmFsdWUudHJpbSgpO1xuICBpZiAoIXYpIHJldHVybiB0cnVlO1xuICBpZiAoVVVJRC50ZXN0KHYpIHx8IEhFWC50ZXN0KHYpIHx8IC9eXFxkezUsfSQvLnRlc3QodikpIHJldHVybiB0cnVlO1xuICBpZiAoIS9cXHMvLnRlc3QodikgJiYgdi5sZW5ndGggPj0gMTAgJiYgL1xcZC8udGVzdCh2KSAmJiAvW0EtWmEtel0vLnRlc3QodikgJiYgIS9bYWVpb3VdezF9W2Etel17Mix9XFxiL2kudGVzdCh2LnJlcGxhY2UoL1xcZC9nLCAnJykpKSByZXR1cm4gdHJ1ZTtcbiAgY29uc3QgcGxhaW4gPSB2LnJlcGxhY2UoL1tBLVphLXpcXHNdL2csICcnKTtcbiAgcmV0dXJuIHYubGVuZ3RoID49IDYgJiYgcGxhaW4ubGVuZ3RoIC8gdi5sZW5ndGggPiAwLjQ7XG59XG5cbi8qKiBUaGUgZmlyc3QgcGF0aCBzZWdtZW50IG9mIGEgVVJMIHBhdHRlcm4gd2hlbiB0aGUgcGF0dGVybiBpcyBkZWVwZXIgdGhhbiBvbmUgbGV2ZWw7IHRoZSBcInNlY3Rpb25cIiBvZiBhIHNpdGUuICovXG5leHBvcnQgZnVuY3Rpb24gc2VjdGlvbk9mKHBhdHRlcm46IHN0cmluZyk6IHN0cmluZyB8IG51bGwge1xuICBjb25zdCBzZWdzID0gcGF0dGVybi5zcGxpdCgnPycpWzBdLnNwbGl0KCcvJykuZmlsdGVyKEJvb2xlYW4pO1xuICByZXR1cm4gc2Vncy5sZW5ndGggPiAxICYmICFzZWdzWzBdLnN0YXJ0c1dpdGgoJzonKSA/IHNlZ3NbMF0gOiBudWxsO1xufVxuXG4vKiogT25lIHBhZ2UgdmlldyBvciBvbmUgY2xpY2ssIHN0cnVjdHVyZSBvbmx5LiBgcGAgaXMgdGhlIFVSTCBwYXR0ZXJuIChpZHMgYW5kIG51bWJlcnMgdHVybmVkIGludG8gOmlkLCBxdWVyeSBrZXlzIG9ubHkpLiAqL1xuZXhwb3J0IHR5cGUgU2FtcGxlID0geyBrOiAncGFnZSc7IHA6IHN0cmluZzsgZjogUmVjb3JkPHN0cmluZywgc3RyaW5nPiB9IHwgeyBrOiAnY2xpY2snOyBwOiBzdHJpbmc7IGxhYmVsOiBzdHJpbmc7IHRhZzogc3RyaW5nIH07XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2FtcGxlc0ZpbGUge1xuICB2OiAxO1xuICBkb21haW46IHN0cmluZztcbiAgc2FtcGxlczogU2FtcGxlW107XG59XG5cbi8qKiBQcm9ncmVzcyB0aGUgZXh0ZW5zaW9uIHdyaXRlcyBzbyB0aGUgcGx1Z2luIGNhbiBzaG93IGl0LiAqL1xuZXhwb3J0IGludGVyZmFjZSBMZWFyblByb2dyZXNzIHtcbiAgdjogMTtcbiAgZG9tYWluOiBzdHJpbmc7XG4gIGNvdW50OiBudW1iZXI7XG4gIHRhcmdldDogbnVtYmVyO1xuICBwYWdlVHlwZXM6IG51bWJlcjtcbiAgY2xpY2tUYXJnZXRzOiBudW1iZXI7XG4gIHVwZGF0ZWQ6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBQcm9maWxlRmllbGQge1xuICAvKiogYHRpdGxlYCwgYGgxYCwgYHNlY3Rpb25gLCBgY2xpY2s6TGlrZWAsIC4uLiAqL1xuICBrZXk6IHN0cmluZztcbiAgbmFtZTogc3RyaW5nO1xuICAvKiogV2hlcmUgaXQgY29tZXMgZnJvbSwgZm9yIHRoZSByZXZpZXcgcm93LiAqL1xuICBzb3VyY2U6IHN0cmluZztcbiAga2luZDogJ2ZpZWxkJyB8ICdjbGljayc7XG4gIC8qKiBTaGFyZSBvZiBzYW1wbGVzICgwLTEpIGZvciBhIGZpZWxkOyB0aW1lcyBzZWVuIGZvciBhIGNsaWNrLiAqL1xuICBjb3ZlcmFnZTogbnVtYmVyO1xuICB0aW1lcz86IG51bWJlcjtcbiAgZW5hYmxlZDogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBEcm9wcGVkRmllbGQge1xuICBrZXk6IHN0cmluZztcbiAgbmFtZTogc3RyaW5nO1xuICByZWFzb246IHN0cmluZztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBQcm9maWxlIHtcbiAgdjogMTtcbiAgZG9tYWluOiBzdHJpbmc7XG4gIHN0YXR1czogJ3JldmlldycgfCAnYWN0aXZlJztcbiAgc2FtcGxlczogbnVtYmVyO1xuICBjcmVhdGVkOiBudW1iZXI7XG4gIGZpZWxkczogUHJvZmlsZUZpZWxkW107XG4gIGRyb3BwZWQ6IERyb3BwZWRGaWVsZFtdO1xufVxuXG5jb25zdCBzdHIgPSAodjogdW5rbm93biwgbWF4OiBudW1iZXIgPSBMRUFSTi5tYXhMYWJlbCk6IHN0cmluZyB8IG51bGwgPT4gKHR5cGVvZiB2ID09PSAnc3RyaW5nJyAmJiB2LnRyaW0oKSA/IHYudHJpbSgpLnNsaWNlKDAsIG1heCkgOiBudWxsKTtcblxuLyoqIFJlYWRzIGEgc2FtcGxlLCBvciBudWxsIHdoZW4gaXQgaXMgb3V0IG9mIHNoYXBlIG9yIGFueSB2YWx1ZSBsb29rcyBsaWtlIGEgc2VjcmV0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlU2FtcGxlKG86IGFueSk6IFNhbXBsZSB8IG51bGwge1xuICBpZiAoIW8gfHwgdHlwZW9mIG8gIT09ICdvYmplY3QnKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgcCA9IHN0cihvLnAsIDIwMCk7XG4gIGlmICghcCkgcmV0dXJuIG51bGw7XG4gIGlmIChvLmsgPT09ICdjbGljaycpIHtcbiAgICBjb25zdCBsYWJlbCA9IHN0cihvLmxhYmVsLCA0MCk7XG4gICAgY29uc3QgdGFnID0gc3RyKG8udGFnLCAyMCk7XG4gICAgcmV0dXJuIGxhYmVsICYmIHRhZyAmJiAhbG9va3NTZWNyZXQobGFiZWwpID8geyBrOiAnY2xpY2snLCBwLCBsYWJlbCwgdGFnIH0gOiBudWxsO1xuICB9XG4gIGlmIChvLmsgIT09ICdwYWdlJyB8fCAhby5mIHx8IHR5cGVvZiBvLmYgIT09ICdvYmplY3QnKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgZjogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHt9O1xuICBmb3IgKGNvbnN0IFtrZXksIHZhbF0gb2YgT2JqZWN0LmVudHJpZXMoby5mKSkge1xuICAgIGNvbnN0IHMgPSBzdHIodmFsKTtcbiAgICBpZiAoIXMgfHwgIS9eW1xcdzouLV17MSwyNH0kLy50ZXN0KGtleSkpIGNvbnRpbnVlO1xuICAgIGlmIChsb29rc1NlY3JldChzKSkgcmV0dXJuIG51bGw7XG4gICAgZltrZXldID0gcztcbiAgfVxuICByZXR1cm4geyBrOiAncGFnZScsIHAsIGYgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlU2FtcGxlcyhyYXc6IHN0cmluZyB8IG51bGwgfCB1bmRlZmluZWQpOiBTYW1wbGVzRmlsZSB8IG51bGwge1xuICB0cnkge1xuICAgIGNvbnN0IG8gPSBKU09OLnBhcnNlKHJhdyA/PyAnJyk7XG4gICAgaWYgKCFvIHx8IHR5cGVvZiBvLmRvbWFpbiAhPT0gJ3N0cmluZycgfHwgIUFycmF5LmlzQXJyYXkoby5zYW1wbGVzKSkgcmV0dXJuIG51bGw7XG4gICAgY29uc3Qgc2FtcGxlcyA9IG8uc2FtcGxlcy5tYXAocGFyc2VTYW1wbGUpLmZpbHRlcigoczogU2FtcGxlIHwgbnVsbCk6IHMgaXMgU2FtcGxlID0+ICEhcyk7XG4gICAgcmV0dXJuIHsgdjogMSwgZG9tYWluOiBvLmRvbWFpbiwgc2FtcGxlcyB9O1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxufVxuZXhwb3J0IGNvbnN0IHNlcmlhbGl6ZVNhbXBsZXMgPSAoczogU2FtcGxlc0ZpbGUpOiBzdHJpbmcgPT4gSlNPTi5zdHJpbmdpZnkocyk7XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZVByb2dyZXNzKHJhdzogc3RyaW5nIHwgbnVsbCB8IHVuZGVmaW5lZCk6IExlYXJuUHJvZ3Jlc3MgfCBudWxsIHtcbiAgdHJ5IHtcbiAgICBjb25zdCBvID0gSlNPTi5wYXJzZShyYXcgPz8gJycpO1xuICAgIGlmICghbyB8fCB0eXBlb2Ygby5kb21haW4gIT09ICdzdHJpbmcnKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBuID0gKHY6IHVua25vd24pID0+ICh0eXBlb2YgdiA9PT0gJ251bWJlcicgJiYgTnVtYmVyLmlzRmluaXRlKHYpICYmIHYgPj0gMCA/IE1hdGgucm91bmQodikgOiAwKTtcbiAgICByZXR1cm4geyB2OiAxLCBkb21haW46IG8uZG9tYWluLCBjb3VudDogbihvLmNvdW50KSwgdGFyZ2V0OiBuKG8udGFyZ2V0KSB8fCBMRUFSTi5zYW1wbGVzLCBwYWdlVHlwZXM6IG4oby5wYWdlVHlwZXMpLCBjbGlja1RhcmdldHM6IG4oby5jbGlja1RhcmdldHMpLCB1cGRhdGVkOiBuKG8udXBkYXRlZCkgfTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbn1cbmV4cG9ydCBjb25zdCBzZXJpYWxpemVQcm9ncmVzcyA9IChwOiBMZWFyblByb2dyZXNzKTogc3RyaW5nID0+IEpTT04uc3RyaW5naWZ5KHApO1xuXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VQcm9maWxlKHJhdzogc3RyaW5nIHwgbnVsbCB8IHVuZGVmaW5lZCk6IFByb2ZpbGUgfCBudWxsIHtcbiAgdHJ5IHtcbiAgICBjb25zdCBvID0gSlNPTi5wYXJzZShyYXcgPz8gJycpO1xuICAgIGlmICghbyB8fCB0eXBlb2Ygby5kb21haW4gIT09ICdzdHJpbmcnIHx8ICFBcnJheS5pc0FycmF5KG8uZmllbGRzKSkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgZmllbGRzOiBQcm9maWxlRmllbGRbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgZiBvZiBvLmZpZWxkcykge1xuICAgICAgY29uc3Qga2V5ID0gc3RyKGY/LmtleSwgNjApO1xuICAgICAgaWYgKCFrZXkpIGNvbnRpbnVlO1xuICAgICAgZmllbGRzLnB1c2goeyBrZXksIG5hbWU6IHN0cihmLm5hbWUsIDYwKSA/PyBrZXksIHNvdXJjZTogc3RyKGYuc291cmNlLCA4MCkgPz8gJycsIGtpbmQ6IGYua2luZCA9PT0gJ2NsaWNrJyA/ICdjbGljaycgOiAnZmllbGQnLCBjb3ZlcmFnZTogdHlwZW9mIGYuY292ZXJhZ2UgPT09ICdudW1iZXInID8gZi5jb3ZlcmFnZSA6IDAsIHRpbWVzOiB0eXBlb2YgZi50aW1lcyA9PT0gJ251bWJlcicgPyBmLnRpbWVzIDogdW5kZWZpbmVkLCBlbmFibGVkOiBmLmVuYWJsZWQgPT09IHRydWUgfSk7XG4gICAgfVxuICAgIGNvbnN0IGRyb3BwZWQ6IERyb3BwZWRGaWVsZFtdID0gKEFycmF5LmlzQXJyYXkoby5kcm9wcGVkKSA/IG8uZHJvcHBlZCA6IFtdKS5mbGF0TWFwKChkOiBhbnkpID0+IChzdHIoZD8ua2V5LCA2MCkgPyBbeyBrZXk6IHN0cihkLmtleSwgNjApISwgbmFtZTogc3RyKGQubmFtZSwgNjApID8/IGQua2V5LCByZWFzb246IHN0cihkLnJlYXNvbiwgODApID8/ICcnIH1dIDogW10pKTtcbiAgICByZXR1cm4geyB2OiAxLCBkb21haW46IG8uZG9tYWluLCBzdGF0dXM6IG8uc3RhdHVzID09PSAnYWN0aXZlJyA/ICdhY3RpdmUnIDogJ3JldmlldycsIHNhbXBsZXM6IHR5cGVvZiBvLnNhbXBsZXMgPT09ICdudW1iZXInID8gby5zYW1wbGVzIDogMCwgY3JlYXRlZDogdHlwZW9mIG8uY3JlYXRlZCA9PT0gJ251bWJlcicgPyBvLmNyZWF0ZWQgOiAwLCBmaWVsZHMsIGRyb3BwZWQgfTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbn1cbmV4cG9ydCBjb25zdCBzZXJpYWxpemVQcm9maWxlID0gKHA6IFByb2ZpbGUpOiBzdHJpbmcgPT4gSlNPTi5zdHJpbmdpZnkocCwgbnVsbCwgMik7XG5cbi8qKiBUaGUga2V5cyBhbiBhY3RpdmUgcHJvZmlsZSByZWNvcmRzLiAqL1xuZXhwb3J0IGNvbnN0IGVuYWJsZWRLZXlzID0gKHA6IFByb2ZpbGUgfCBudWxsIHwgdW5kZWZpbmVkKTogc3RyaW5nW10gPT4gKHAgJiYgcC5zdGF0dXMgPT09ICdhY3RpdmUnID8gcC5maWVsZHMuZmlsdGVyKChmKSA9PiBmLmVuYWJsZWQpLm1hcCgoZikgPT4gZi5rZXkpIDogW10pO1xuIiwgIi8vIFRoZSBmaWxlcyB0aGUgdXNhZ2UgdHJhY2tlcidzIGJyb3dzZXIgZXh0ZW5zaW9uIHdyaXRlcyBhbmQgdGhlIEhlbGVuaXRlIHBsdWdpbiByZWFkcy4gQm90aCBzaWRlcyBpbXBvcnQgdGhpcyBtb2R1bGUsIHNvXG4vLyB0aGUgZm9ybWF0IGhhcyBvbmUgZGVmaW5pdGlvbi4gRXZlcnl0aGluZyBoZXJlIGlzIGEgcHVyZSBmdW5jdGlvbiBvdmVyIHBsYWluIGRhdGEuXG5pbXBvcnQgeyBsb29rc1NlY3JldCB9IGZyb20gJy4vbGVhcm4nO1xuZXhwb3J0ICogZnJvbSAnLi9sZWFybic7XG5cbi8qKiBUaGUgZm9sZGVyLCBpbnNpZGUgdGhlIHZhdWx0LCB0aGUgZXh0ZW5zaW9uIHdyaXRlcyB0by4gKi9cbmV4cG9ydCBjb25zdCBVU0FHRV9GT0xERVIgPSAnV2Vic2l0ZSBVc2FnZSc7XG5leHBvcnQgY29uc3QgQ09ORklHX0ZJTEUgPSAnX2NvbmZpZy5qc29uJztcbmV4cG9ydCBjb25zdCBFVkVOVFNfUFJFRklYID0gJ2V2ZW50cy0nO1xuXG4vKiogV2hhdCBhIHVzZXIgZGlkIHRvIGEgcG9zdC4gYG9wZW5gIGlzIGEgY2xpY2sgdGhyb3VnaCB0byBpdCBvciBhIHZpZXcgb2YgaXRzIHBhZ2UuICovXG5leHBvcnQgY29uc3QgUE9TVF9BQ1RJT05TID0gWydvcGVuJywgJ3Vwdm90ZScsICdkb3dudm90ZScsICd1bnZvdGUnLCAnc2F2ZScsICd1bnNhdmUnLCAnY29tbWVudCcsICdzaGFyZScsICdoaWRlJ10gYXMgY29uc3Q7XG5leHBvcnQgdHlwZSBQb3N0QWN0aW9uID0gKHR5cGVvZiBQT1NUX0FDVElPTlMpW251bWJlcl07XG5leHBvcnQgY29uc3QgUE9TVF9UWVBFUyA9IFsndGV4dCcsICdsaW5rJywgJ2ltYWdlJywgJ3ZpZGVvJywgJ2dhbGxlcnknLCAncG9sbCcsICdjcm9zc3Bvc3QnLCAnb3RoZXInXSBhcyBjb25zdDtcbmV4cG9ydCB0eXBlIFBvc3RUeXBlID0gKHR5cGVvZiBQT1NUX1RZUEVTKVtudW1iZXJdO1xuXG4vKiogQWN0aXZlIHNlY29uZHMgb24gYSBzaXRlIG9uIG9uZSBkYXkuIFdyaXR0ZW4gZm9yIGV2ZXJ5IHNpdGUgdGhhdCBpcyBub3Qgb24gdGhlIG5ldmVyLXJlY29yZCBsaXN0LiAqL1xuZXhwb3J0IGludGVyZmFjZSBUaW1lRXZlbnQge1xuICB0OiAndGltZSc7XG4gIC8qKiBFcG9jaCBtcyB3aGVuIHRoZSBsaW5lIHdhcyB3cml0dGVuLiAqL1xuICB0czogbnVtYmVyO1xuICAvKiogTG9jYWwgZGF5LCBZWVlZLU1NLURELiAqL1xuICBkYXk6IHN0cmluZztcbiAgZG9tYWluOiBzdHJpbmc7XG4gIHNlY3M6IG51bWJlcjtcbn1cblxuLyoqIE9uZSBhY3Rpb24gb24gb25lIHBvc3QuIE1ldGFkYXRhIG9ubHk6IG5ldmVyIGEgcG9zdCBib2R5IG9yIGNvbW1lbnQgdGV4dC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgUG9zdEV2ZW50IHtcbiAgdDogJ3Bvc3QnO1xuICB0czogbnVtYmVyO1xuICBkYXk6IHN0cmluZztcbiAgZG9tYWluOiBzdHJpbmc7XG4gIC8qKiBQYXRoIHdpdGhvdXQgcXVlcnkgb3IgaGFzaC4gKi9cbiAgcGF0aDogc3RyaW5nO1xuICBhY3Rpb246IFBvc3RBY3Rpb247XG4gIGlkOiBzdHJpbmc7XG4gIHRpdGxlOiBzdHJpbmc7XG4gIHN1Yj86IHN0cmluZztcbiAgYXV0aG9yPzogc3RyaW5nO1xuICBmbGFpcj86IHN0cmluZztcbiAgcHR5cGU/OiBQb3N0VHlwZTtcbiAgbGlua0RvbWFpbj86IHN0cmluZztcbiAgbnNmdz86IGJvb2xlYW47XG4gIHNjb3JlPzogbnVtYmVyO1xuICBjb21tZW50cz86IG51bWJlcjtcbn1cblxuLyoqIEEgcGFnZSB2aWV3IG9yIGNsaWNrIG9uIGEgbGVhcm5lZCBzaXRlOiB0aGUgVVJMIHBhdHRlcm4gYW5kIHRoZSB2YWx1ZXMgb2YgdGhlIHByb2ZpbGUncyBlbmFibGVkIGZpZWxkcy4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgSXRlbUV2ZW50IHtcbiAgdDogJ2l0ZW0nO1xuICB0czogbnVtYmVyO1xuICBkYXk6IHN0cmluZztcbiAgZG9tYWluOiBzdHJpbmc7XG4gIC8qKiBVUkwgcGF0dGVybiwgaWRzIHR1cm5lZCBpbnRvIDppZC4gKi9cbiAgcGF0aDogc3RyaW5nO1xuICAvKiogRmllbGQga2V5IHRvIHNob3J0IHZhbHVlLCBlLmcuIGB0aXRsZWAsIGBjbGljazpMaWtlYC4gKi9cbiAgZmllbGRzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+O1xufVxuXG5leHBvcnQgdHlwZSBVc2FnZUV2ZW50ID0gVGltZUV2ZW50IHwgUG9zdEV2ZW50IHwgSXRlbUV2ZW50O1xuXG4vKiogU2V0dGluZ3MgdGhlIHBsdWdpbiBvd25zIGFuZCB3cml0ZXM7IHRoZSBleHRlbnNpb24gcmUtcmVhZHMgdGhlbSBvbiBldmVyeSBmbHVzaC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgVXNhZ2VDb25maWcge1xuICB2OiAxO1xuICBwYXVzZWQ6IGJvb2xlYW47XG4gIC8qKiBTaXRlcyB0aGF0IGFsc28gcmVjb3JkIHBhdGggYW5kIHBlci1wb3N0IGRldGFpbC4gKi9cbiAgZGV0YWlsU2l0ZXM6IHN0cmluZ1tdO1xuICAvKiogU2l0ZXMgdGhhdCByZWNvcmQgbm90aGluZywgbm90IGV2ZW4gYSBkb21haW4uICovXG4gIG5ldmVyU2l0ZXM6IHN0cmluZ1tdO1xuICAvKiogU2l0ZXMgaW4gbGVhcm5pbmcgbW9kZSAodGhlIGV4dGVuc2lvbiBzYW1wbGVzIHRoZW07IHRoZSBwbHVnaW4gc2NvcmVzIGFuZCByZXZpZXdzKS4gKi9cbiAgbGVhcm5TaXRlczogc3RyaW5nW107XG4gIC8qKiBMZWFybmluZyBzaXRlcyB0aGUgdXNlciBzdG9wcGVkIGVhcmx5OiB0aGUgZXh0ZW5zaW9uIGhhbmRzIG92ZXIgd2hhdCBpdCBoYXMuICovXG4gIGxlYXJuU3RvcDogc3RyaW5nW107XG4gIHVwZGF0ZWQ6IG51bWJlcjtcbn1cblxuZXhwb3J0IGNvbnN0IERFRkFVTFRfQ09ORklHOiBVc2FnZUNvbmZpZyA9IHsgdjogMSwgcGF1c2VkOiBmYWxzZSwgZGV0YWlsU2l0ZXM6IFsncmVkZGl0LmNvbSddLCBuZXZlclNpdGVzOiBbXSwgbGVhcm5TaXRlczogW10sIGxlYXJuU3RvcDogW10sIHVwZGF0ZWQ6IDAgfTtcblxuY29uc3QgTUFYX1RFWFQgPSAzMDA7XG5jb25zdCB0ZXh0ID0gKHY6IHVua25vd24sIG1heCA9IE1BWF9URVhUKTogc3RyaW5nIHwgdW5kZWZpbmVkID0+ICh0eXBlb2YgdiA9PT0gJ3N0cmluZycgJiYgdi50cmltKCkgPyB2LnRyaW0oKS5zbGljZSgwLCBtYXgpIDogdW5kZWZpbmVkKTtcbmNvbnN0IGNvdW50ID0gKHY6IHVua25vd24pOiBudW1iZXIgfCB1bmRlZmluZWQgPT4gKHR5cGVvZiB2ID09PSAnbnVtYmVyJyAmJiBOdW1iZXIuaXNGaW5pdGUodikgJiYgdiA+PSAwID8gTWF0aC5yb3VuZCh2KSA6IHVuZGVmaW5lZCk7XG5jb25zdCBEQVkgPSAvXlxcZHs0fS1cXGR7Mn0tXFxkezJ9JC87XG5cbi8qKiBBIGhvc3QgbmFtZSB3aXRob3V0IFwid3d3LlwiIG9yIGEgcG9ydCwgbG93ZXIgY2FzZTsgJycgd2hlbiBpdCBpcyBub3Qgb25lLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG5vcm1hbGl6ZURvbWFpbihpbnB1dDogc3RyaW5nKTogc3RyaW5nIHtcbiAgbGV0IGhvc3QgPSBpbnB1dC50cmltKCkudG9Mb3dlckNhc2UoKTtcbiAgaWYgKCFob3N0KSByZXR1cm4gJyc7XG4gIGlmIChob3N0LmluY2x1ZGVzKCc6Ly8nKSkge1xuICAgIHRyeSB7XG4gICAgICBob3N0ID0gbmV3IFVSTChob3N0KS5ob3N0bmFtZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiAnJztcbiAgICB9XG4gIH1cbiAgaG9zdCA9IGhvc3QucmVwbGFjZSgvXnd3d1xcLi8sICcnKS5yZXBsYWNlKC86XFxkKyQvLCAnJykucmVwbGFjZSgvXFwuJC8sICcnKTtcbiAgcmV0dXJuIC9eW2EtejAtOS4tXSskLy50ZXN0KGhvc3QpICYmIGhvc3QuaW5jbHVkZXMoJy4nKSA/IGhvc3QgOiAnJztcbn1cblxuLyoqIFRydWUgd2hlbiBgZG9tYWluYCBpcyBgc2l0ZWAgb3IgYSBzdWItZG9tYWluIG9mIGl0LiAqL1xuZXhwb3J0IGNvbnN0IG1hdGNoZXNTaXRlID0gKGRvbWFpbjogc3RyaW5nLCBzaXRlOiBzdHJpbmcpOiBib29sZWFuID0+IGRvbWFpbiA9PT0gc2l0ZSB8fCBkb21haW4uZW5kc1dpdGgoYC4ke3NpdGV9YCk7XG5cbi8qKiBBIHBhdGggd2l0aCBpdHMgcXVlcnkgc3RyaW5nIGFuZCBoYXNoIHJlbW92ZWQuICovXG5leHBvcnQgZnVuY3Rpb24gY2xlYW5QYXRoKHBhdGg6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGN1dCA9IHBhdGguc3BsaXQoL1s/I10vKVswXSB8fCAnLyc7XG4gIHJldHVybiBjdXQuc2xpY2UoMCwgNTAwKTtcbn1cblxuLyoqIExvY2FsIGRheSBvZiBhIHRpbWUsIFlZWVktTU0tREQuICovXG5leHBvcnQgZnVuY3Rpb24gZGF5T2YobXM6IG51bWJlcik6IHN0cmluZyB7XG4gIGNvbnN0IGQgPSBuZXcgRGF0ZShtcyk7XG4gIGNvbnN0IHAgPSAobjogbnVtYmVyKSA9PiBTdHJpbmcobikucGFkU3RhcnQoMiwgJzAnKTtcbiAgcmV0dXJuIGAke2QuZ2V0RnVsbFllYXIoKX0tJHtwKGQuZ2V0TW9udGgoKSArIDEpfS0ke3AoZC5nZXREYXRlKCkpfWA7XG59XG5cbmV4cG9ydCBjb25zdCBldmVudHNGaWxlTmFtZSA9IChkYXk6IHN0cmluZyk6IHN0cmluZyA9PiBgJHtFVkVOVFNfUFJFRklYfSR7ZGF5fS5qc29ubGA7XG5cbi8qKiBUaGUgZGF5IGluIGFuIGV2ZW50cyBmaWxlIG5hbWUsIG9yIG51bGwgd2hlbiB0aGUgbmFtZSBpcyBub3Qgb25lLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRheU9mRmlsZShuYW1lOiBzdHJpbmcpOiBzdHJpbmcgfCBudWxsIHtcbiAgY29uc3QgbSA9IC9eZXZlbnRzLShcXGR7NH0tXFxkezJ9LVxcZHsyfSlcXC5qc29ubCQvLmV4ZWMobmFtZSk7XG4gIHJldHVybiBtID8gbVsxXSA6IG51bGw7XG59XG5cbi8qKiBSZWFkcyBvbmUgSlNPTkwgbGluZS4gQW55dGhpbmcgbWFsZm9ybWVkIG9yIG91dCBvZiBzaGFwZSBpcyBkcm9wcGVkIChudWxsKSwgYW5kIHRleHQgaXMgdHJpbW1lZCBhbmQgY2FwcGVkLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlRXZlbnQobGluZTogc3RyaW5nKTogVXNhZ2VFdmVudCB8IG51bGwge1xuICBsZXQgbzogYW55O1xuICB0cnkge1xuICAgIG8gPSBKU09OLnBhcnNlKGxpbmUpO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuICBpZiAoIW8gfHwgdHlwZW9mIG8gIT09ICdvYmplY3QnKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgZG9tYWluID0gdHlwZW9mIG8uZG9tYWluID09PSAnc3RyaW5nJyA/IG5vcm1hbGl6ZURvbWFpbihvLmRvbWFpbikgOiAnJztcbiAgY29uc3QgdHMgPSBjb3VudChvLnRzKTtcbiAgaWYgKCFkb21haW4gfHwgdHMgPT09IHVuZGVmaW5lZCB8fCB0eXBlb2Ygby5kYXkgIT09ICdzdHJpbmcnIHx8ICFEQVkudGVzdChvLmRheSkpIHJldHVybiBudWxsO1xuICBpZiAoby50ID09PSAndGltZScpIHtcbiAgICBjb25zdCBzZWNzID0gY291bnQoby5zZWNzKTtcbiAgICByZXR1cm4gc2VjcyA9PT0gdW5kZWZpbmVkID8gbnVsbCA6IHsgdDogJ3RpbWUnLCB0cywgZGF5OiBvLmRheSwgZG9tYWluLCBzZWNzIH07XG4gIH1cbiAgaWYgKG8udCA9PT0gJ2l0ZW0nKSB7XG4gICAgY29uc3QgZmllbGRzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge307XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoby5maWVsZHMgPz8ge30pKSB7XG4gICAgICBjb25zdCB0ID0gdGV4dCh2LCAxMjApO1xuICAgICAgaWYgKHQgJiYgL15bXFx3Oi4tXXsxLDI0fSQvLnRlc3QoaykgJiYgIWxvb2tzU2VjcmV0KHQpKSBmaWVsZHNba10gPSB0O1xuICAgIH1cbiAgICByZXR1cm4gT2JqZWN0LmtleXMoZmllbGRzKS5sZW5ndGggPyB7IHQ6ICdpdGVtJywgdHMsIGRheTogby5kYXksIGRvbWFpbiwgcGF0aDogY2xlYW5QYXRoKHR5cGVvZiBvLnBhdGggPT09ICdzdHJpbmcnID8gby5wYXRoIDogJy8nKSwgZmllbGRzIH0gOiBudWxsO1xuICB9XG4gIGlmIChvLnQgIT09ICdwb3N0JyB8fCAhKFBPU1RfQUNUSU9OUyBhcyByZWFkb25seSBzdHJpbmdbXSkuaW5jbHVkZXMoby5hY3Rpb24pKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgaWQgPSB0ZXh0KG8uaWQsIDQwKTtcbiAgY29uc3QgdGl0bGUgPSB0ZXh0KG8udGl0bGUpO1xuICBpZiAoIWlkIHx8ICF0aXRsZSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IGV2OiBQb3N0RXZlbnQgPSB7IHQ6ICdwb3N0JywgdHMsIGRheTogby5kYXksIGRvbWFpbiwgcGF0aDogY2xlYW5QYXRoKHR5cGVvZiBvLnBhdGggPT09ICdzdHJpbmcnID8gby5wYXRoIDogJy8nKSwgYWN0aW9uOiBvLmFjdGlvbiwgaWQsIHRpdGxlIH07XG4gIGNvbnN0IHN1YiA9IHRleHQoby5zdWIsIDYwKTtcbiAgY29uc3QgYXV0aG9yID0gdGV4dChvLmF1dGhvciwgNjApO1xuICBjb25zdCBmbGFpciA9IHRleHQoby5mbGFpciwgODApO1xuICBjb25zdCBsaW5rRG9tYWluID0gdHlwZW9mIG8ubGlua0RvbWFpbiA9PT0gJ3N0cmluZycgPyBub3JtYWxpemVEb21haW4oby5saW5rRG9tYWluKSA6ICcnO1xuICBpZiAoc3ViKSBldi5zdWIgPSBzdWI7XG4gIGlmIChhdXRob3IpIGV2LmF1dGhvciA9IGF1dGhvcjtcbiAgaWYgKGZsYWlyKSBldi5mbGFpciA9IGZsYWlyO1xuICBpZiAoKFBPU1RfVFlQRVMgYXMgcmVhZG9ubHkgc3RyaW5nW10pLmluY2x1ZGVzKG8ucHR5cGUpKSBldi5wdHlwZSA9IG8ucHR5cGU7XG4gIGlmIChsaW5rRG9tYWluKSBldi5saW5rRG9tYWluID0gbGlua0RvbWFpbjtcbiAgaWYgKG8ubnNmdyA9PT0gdHJ1ZSkgZXYubnNmdyA9IHRydWU7XG4gIGNvbnN0IHNjb3JlID0gdHlwZW9mIG8uc2NvcmUgPT09ICdudW1iZXInICYmIE51bWJlci5pc0Zpbml0ZShvLnNjb3JlKSA/IE1hdGgucm91bmQoby5zY29yZSkgOiB1bmRlZmluZWQ7XG4gIGNvbnN0IGNvbW1lbnRzID0gY291bnQoby5jb21tZW50cyk7XG4gIGlmIChzY29yZSAhPT0gdW5kZWZpbmVkKSBldi5zY29yZSA9IHNjb3JlO1xuICBpZiAoY29tbWVudHMgIT09IHVuZGVmaW5lZCkgZXYuY29tbWVudHMgPSBjb21tZW50cztcbiAgcmV0dXJuIGV2O1xufVxuXG5leHBvcnQgY29uc3Qgc2VyaWFsaXplRXZlbnQgPSAoZTogVXNhZ2VFdmVudCk6IHN0cmluZyA9PiBKU09OLnN0cmluZ2lmeShlKTtcblxuLyoqIFBhcnNlcyBhIHdob2xlIGZpbGUncyB0ZXh0LCBza2lwcGluZyBibGFuayBhbmQgbWFsZm9ybWVkIGxpbmVzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlRXZlbnRzKHRleHRDb250ZW50OiBzdHJpbmcpOiBVc2FnZUV2ZW50W10ge1xuICBjb25zdCBvdXQ6IFVzYWdlRXZlbnRbXSA9IFtdO1xuICBmb3IgKGNvbnN0IGxpbmUgb2YgdGV4dENvbnRlbnQuc3BsaXQoJ1xcbicpKSB7XG4gICAgaWYgKCFsaW5lLnRyaW0oKSkgY29udGludWU7XG4gICAgY29uc3QgZXYgPSBwYXJzZUV2ZW50KGxpbmUpO1xuICAgIGlmIChldikgb3V0LnB1c2goZXYpO1xuICB9XG4gIHJldHVybiBvdXQ7XG59XG5cbmNvbnN0IHNpdGVzID0gKHY6IHVua25vd24pOiBzdHJpbmdbXSA9PiAoQXJyYXkuaXNBcnJheSh2KSA/IFsuLi5uZXcgU2V0KHYubWFwKChzKSA9PiAodHlwZW9mIHMgPT09ICdzdHJpbmcnID8gbm9ybWFsaXplRG9tYWluKHMpIDogJycpKS5maWx0ZXIoQm9vbGVhbikpXSA6IFtdKTtcblxuLyoqIFJlYWRzIGBfY29uZmlnLmpzb25gOyBhIG1pc3Npbmcgb3IgYnJva2VuIGZpbGUgZ2l2ZXMgdGhlIGRlZmF1bHRzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlQ29uZmlnKHJhdzogc3RyaW5nIHwgbnVsbCB8IHVuZGVmaW5lZCk6IFVzYWdlQ29uZmlnIHtcbiAgaWYgKCFyYXcpIHJldHVybiB7IC4uLkRFRkFVTFRfQ09ORklHLCBkZXRhaWxTaXRlczogWy4uLkRFRkFVTFRfQ09ORklHLmRldGFpbFNpdGVzXSB9O1xuICB0cnkge1xuICAgIGNvbnN0IG8gPSBKU09OLnBhcnNlKHJhdyk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHY6IDEsXG4gICAgICBwYXVzZWQ6IG8/LnBhdXNlZCA9PT0gdHJ1ZSxcbiAgICAgIGRldGFpbFNpdGVzOiBBcnJheS5pc0FycmF5KG8/LmRldGFpbFNpdGVzKSA/IHNpdGVzKG8uZGV0YWlsU2l0ZXMpIDogWy4uLkRFRkFVTFRfQ09ORklHLmRldGFpbFNpdGVzXSxcbiAgICAgIG5ldmVyU2l0ZXM6IHNpdGVzKG8/Lm5ldmVyU2l0ZXMpLFxuICAgICAgbGVhcm5TaXRlczogc2l0ZXMobz8ubGVhcm5TaXRlcyksXG4gICAgICBsZWFyblN0b3A6IHNpdGVzKG8/LmxlYXJuU3RvcCksXG4gICAgICB1cGRhdGVkOiBjb3VudChvPy51cGRhdGVkKSA/PyAwLFxuICAgIH07XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiB7IC4uLkRFRkFVTFRfQ09ORklHLCBkZXRhaWxTaXRlczogWy4uLkRFRkFVTFRfQ09ORklHLmRldGFpbFNpdGVzXSB9O1xuICB9XG59XG5cbmV4cG9ydCBjb25zdCBzZXJpYWxpemVDb25maWcgPSAoYzogVXNhZ2VDb25maWcpOiBzdHJpbmcgPT4gSlNPTi5zdHJpbmdpZnkoYywgbnVsbCwgMik7XG5cbi8qKiBXaGF0IGEgc2l0ZSBtYXkgcmVjb3JkIHVuZGVyIGEgY29uZmlnLiBgbm9uZWA6IG5vdGhpbmc7IGB0aW1lYDogZG9tYWluIGFuZCBhY3RpdmUgdGltZTsgYGRldGFpbGA6IGFsc28gcGF0aCBhbmQgcG9zdHMuICovXG5leHBvcnQgZnVuY3Rpb24gcmVjb3JkaW5nTGV2ZWwoY29uZmlnOiBVc2FnZUNvbmZpZywgZG9tYWluOiBzdHJpbmcpOiAnbm9uZScgfCAndGltZScgfCAnZGV0YWlsJyB7XG4gIGlmIChjb25maWcucGF1c2VkKSByZXR1cm4gJ25vbmUnO1xuICBjb25zdCBkID0gbm9ybWFsaXplRG9tYWluKGRvbWFpbik7XG4gIGlmICghZCB8fCBjb25maWcubmV2ZXJTaXRlcy5zb21lKChzKSA9PiBtYXRjaGVzU2l0ZShkLCBzKSkpIHJldHVybiAnbm9uZSc7XG4gIHJldHVybiBjb25maWcuZGV0YWlsU2l0ZXMuc29tZSgocykgPT4gbWF0Y2hlc1NpdGUoZCwgcykpID8gJ2RldGFpbCcgOiAndGltZSc7XG59XG4iLCAiLy8gVHVybnMgdGhlIGV4dGVuc2lvbidzIGV2ZW50cyBpbnRvIHdoYXQgdGhlIHZpZXdzIHNob3cuIFB1cmUgZnVuY3Rpb25zOiBubyB2YXVsdCwgbm8gRE9NLlxuaW1wb3J0IHsgbWF0Y2hlc1NpdGUsIHR5cGUgUG9zdEV2ZW50LCB0eXBlIFVzYWdlRXZlbnQgfSBmcm9tICdAaGVsZW5pdGUvdXNhZ2Utc2NoZW1hJztcblxuZXhwb3J0IHR5cGUgUmFuZ2VLZXkgPSAndG9kYXknIHwgJzdkJyB8ICczMGQnIHwgJ3F1YXJ0ZXInIHwgJ3llYXInIHwgJ2FsbCc7XG5leHBvcnQgY29uc3QgUkFOR0VfREFZUzogUmVjb3JkPFJhbmdlS2V5LCBudW1iZXI+ID0geyB0b2RheTogMSwgJzdkJzogNywgJzMwZCc6IDMwLCBxdWFydGVyOiA5MSwgeWVhcjogMzY1LCBhbGw6IDAgfTtcblxuLyoqIEEgc2l0ZSB1c2VkIG9uIGF0IGxlYXN0IHRoaXMgbWFueSBvZiB0aGUgbGFzdCA3IGRheXMgaXMgRGFpbHkuICovXG5leHBvcnQgY29uc3QgREFJTFlfREFZUyA9IDU7XG5cbmNvbnN0IHAyID0gKG46IG51bWJlcikgPT4gU3RyaW5nKG4pLnBhZFN0YXJ0KDIsICcwJyk7XG5leHBvcnQgY29uc3QgZGF5U3RyaW5nID0gKGQ6IERhdGUpOiBzdHJpbmcgPT4gYCR7ZC5nZXRGdWxsWWVhcigpfS0ke3AyKGQuZ2V0TW9udGgoKSArIDEpfS0ke3AyKGQuZ2V0RGF0ZSgpKX1gO1xuLyoqIFRoZSBkYXkgYG5gIGRheXMgYmVmb3JlIGB0b2RheWAgKFlZWVktTU0tREQpLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRheXNCZWZvcmUodG9kYXk6IHN0cmluZywgbjogbnVtYmVyKTogc3RyaW5nIHtcbiAgY29uc3QgW3ksIG0sIGRdID0gdG9kYXkuc3BsaXQoJy0nKS5tYXAoTnVtYmVyKTtcbiAgcmV0dXJuIGRheVN0cmluZyhuZXcgRGF0ZSh5LCBtIC0gMSwgZCAtIG4pKTtcbn1cbi8qKiBUaGUgZmlyc3QgZGF5IGEgcmFuZ2UgY292ZXJzLCBvciAnJyBmb3IgYWxsIHRpbWUuICovXG5leHBvcnQgY29uc3QgcmFuZ2VTdGFydCA9IChyYW5nZTogUmFuZ2VLZXksIHRvZGF5OiBzdHJpbmcpOiBzdHJpbmcgPT4gKFJBTkdFX0RBWVNbcmFuZ2VdID8gZGF5c0JlZm9yZSh0b2RheSwgUkFOR0VfREFZU1tyYW5nZV0gLSAxKSA6ICcnKTtcblxuZXhwb3J0IGludGVyZmFjZSBTaXRlU3VtbWFyeSB7XG4gIGRvbWFpbjogc3RyaW5nO1xuICBhY3RpdmVTZWNzOiBudW1iZXI7XG4gIGRheXNVc2VkOiBudW1iZXI7XG4gIHBvc3RzOiBudW1iZXI7XG4gIGRhaWx5OiBib29sZWFuO1xufVxuXG4vKiogU2l0ZXMgd2l0aCB0aW1lIGluIHRoZSByYW5nZSwgRGFpbHkgb25lcyBmaXJzdCwgdGhlbiBieSBhY3RpdmUgdGltZS4gRGFpbHkgbG9va3MgYXQgdGhlIGxhc3QgNyBkYXlzIHdoYXRldmVyIHRoZSByYW5nZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzdW1tYXJpemVTaXRlcyhldmVudHM6IFVzYWdlRXZlbnRbXSwgcmFuZ2U6IFJhbmdlS2V5LCB0b2RheTogc3RyaW5nKTogU2l0ZVN1bW1hcnlbXSB7XG4gIGNvbnN0IGZyb20gPSByYW5nZVN0YXJ0KHJhbmdlLCB0b2RheSk7XG4gIGNvbnN0IHdlZWtGcm9tID0gZGF5c0JlZm9yZSh0b2RheSwgNik7XG4gIGNvbnN0IGJ5ID0gbmV3IE1hcDxzdHJpbmcsIHsgc2VjczogbnVtYmVyOyBkYXlzOiBTZXQ8c3RyaW5nPjsgd2VlazogU2V0PHN0cmluZz47IHBvc3RzOiBTZXQ8c3RyaW5nPiB9PigpO1xuICBjb25zdCBnZXQgPSAoZDogc3RyaW5nKSA9PiB7XG4gICAgbGV0IHMgPSBieS5nZXQoZCk7XG4gICAgaWYgKCFzKSBieS5zZXQoZCwgKHMgPSB7IHNlY3M6IDAsIGRheXM6IG5ldyBTZXQoKSwgd2VlazogbmV3IFNldCgpLCBwb3N0czogbmV3IFNldCgpIH0pKTtcbiAgICByZXR1cm4gcztcbiAgfTtcbiAgZm9yIChjb25zdCBlIG9mIGV2ZW50cykge1xuICAgIGNvbnN0IHMgPSBnZXQoZS5kb21haW4pO1xuICAgIGlmIChlLmRheSA+PSB3ZWVrRnJvbSAmJiBlLmRheSA8PSB0b2RheSkgcy53ZWVrLmFkZChlLmRheSk7XG4gICAgaWYgKGUuZGF5IDwgZnJvbSB8fCBlLmRheSA+IHRvZGF5KSBjb250aW51ZTtcbiAgICBzLmRheXMuYWRkKGUuZGF5KTtcbiAgICBpZiAoZS50ID09PSAndGltZScpIHMuc2VjcyArPSBlLnNlY3M7XG4gICAgZWxzZSBzLnBvc3RzLmFkZChlLnQgPT09ICdwb3N0JyA/IGUuaWQgOiBgaSR7ZS50c30ke2UucGF0aH1gKTtcbiAgfVxuICByZXR1cm4gWy4uLmJ5LmVudHJpZXMoKV1cbiAgICAuZmlsdGVyKChbLCBzXSkgPT4gcy5kYXlzLnNpemUgPiAwKVxuICAgIC5tYXAoKFtkb21haW4sIHNdKSA9PiAoeyBkb21haW4sIGFjdGl2ZVNlY3M6IHMuc2VjcywgZGF5c1VzZWQ6IHMuZGF5cy5zaXplLCBwb3N0czogcy5wb3N0cy5zaXplLCBkYWlseTogcy53ZWVrLnNpemUgPj0gREFJTFlfREFZUyB9KSlcbiAgICAuc29ydCgoYSwgYikgPT4gTnVtYmVyKGIuZGFpbHkpIC0gTnVtYmVyKGEuZGFpbHkpIHx8IGIuYWN0aXZlU2VjcyAtIGEuYWN0aXZlU2VjcyB8fCBhLmRvbWFpbi5sb2NhbGVDb21wYXJlKGIuZG9tYWluKSk7XG59XG5cbmV4cG9ydCB0eXBlIEFjdGlvbkZpbHRlciA9ICdhbGwnIHwgJ29wZW4nIHwgJ2xpa2VkJyB8ICdkaXNsaWtlZCcgfCAnc2F2ZWQnO1xuZXhwb3J0IGludGVyZmFjZSBGaWx0ZXJzIHtcbiAgcmFuZ2U6IFJhbmdlS2V5O1xuICBzdWI6IHN0cmluZztcbiAgYWN0aW9uOiBBY3Rpb25GaWx0ZXI7XG59XG5leHBvcnQgY29uc3QgREVGQVVMVF9GSUxURVJTOiBGaWx0ZXJzID0geyByYW5nZTogJzMwZCcsIHN1YjogJycsIGFjdGlvbjogJ2FsbCcgfTtcblxuZXhwb3J0IGNvbnN0IGlzUG9zdCA9IChlOiBVc2FnZUV2ZW50KTogZSBpcyBQb3N0RXZlbnQgPT4gZS50ID09PSAncG9zdCc7XG5cbi8qKiBUaGUgbGFzdCB2b3RlIG9yIHNhdmUgdGhlIHVzZXIgbGVmdCBvbiBlYWNoIHBvc3QgZGVjaWRlcyBpZiBpdCBpcyBsaWtlZCwgZGlzbGlrZWQgb3Igc2F2ZWQgdG9kYXkuICovXG5leHBvcnQgZnVuY3Rpb24gcG9zdFN0YXRlcyhwb3N0czogUG9zdEV2ZW50W10pOiBNYXA8c3RyaW5nLCB7IHZvdGU6ICd1cCcgfCAnZG93bicgfCBudWxsOyBzYXZlZDogYm9vbGVhbiB9PiB7XG4gIGNvbnN0IHN0YXRlcyA9IG5ldyBNYXA8c3RyaW5nLCB7IHZvdGU6ICd1cCcgfCAnZG93bicgfCBudWxsOyBzYXZlZDogYm9vbGVhbiB9PigpO1xuICBmb3IgKGNvbnN0IGUgb2YgWy4uLnBvc3RzXS5zb3J0KChhLCBiKSA9PiBhLnRzIC0gYi50cykpIHtcbiAgICBjb25zdCBzID0gc3RhdGVzLmdldChlLmlkKSA/PyB7IHZvdGU6IG51bGwsIHNhdmVkOiBmYWxzZSB9O1xuICAgIGlmIChlLmFjdGlvbiA9PT0gJ3Vwdm90ZScpIHMudm90ZSA9ICd1cCc7XG4gICAgZWxzZSBpZiAoZS5hY3Rpb24gPT09ICdkb3dudm90ZScpIHMudm90ZSA9ICdkb3duJztcbiAgICBlbHNlIGlmIChlLmFjdGlvbiA9PT0gJ3Vudm90ZScpIHMudm90ZSA9IG51bGw7XG4gICAgZWxzZSBpZiAoZS5hY3Rpb24gPT09ICdzYXZlJykgcy5zYXZlZCA9IHRydWU7XG4gICAgZWxzZSBpZiAoZS5hY3Rpb24gPT09ICd1bnNhdmUnKSBzLnNhdmVkID0gZmFsc2U7XG4gICAgc3RhdGVzLnNldChlLmlkLCBzKTtcbiAgfVxuICByZXR1cm4gc3RhdGVzO1xufVxuXG4vKiogUG9zdCBldmVudHMgZm9yIG9uZSBzaXRlIChhbmQgaXRzIHN1Yi1kb21haW5zKSBpbnNpZGUgYSByYW5nZSwgbmFycm93ZWQgYnkgdGhlIGZpbHRlcnMuIE5ld2VzdCBmaXJzdC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBmaWx0ZXJQb3N0cyhldmVudHM6IFVzYWdlRXZlbnRbXSwgZG9tYWluOiBzdHJpbmcgfCBudWxsLCBmOiBGaWx0ZXJzLCB0b2RheTogc3RyaW5nKTogUG9zdEV2ZW50W10ge1xuICBjb25zdCBmcm9tID0gcmFuZ2VTdGFydChmLnJhbmdlLCB0b2RheSk7XG4gIGNvbnN0IGFsbCA9IGV2ZW50cy5maWx0ZXIoaXNQb3N0KS5maWx0ZXIoKGUpID0+ICghZG9tYWluIHx8IG1hdGNoZXNTaXRlKGUuZG9tYWluLCBkb21haW4pKSAmJiBlLmRheSA8PSB0b2RheSk7XG4gIC8vIFN0YXRlcyBjb21lIGZyb20gdGhlIHdob2xlIGhpc3Rvcnk6IGEgcG9zdCB2b3RlZCBsYXN0IG1vbnRoIGFuZCBzdGlsbCBsaWtlZCBpcyBsaWtlZCBub3cuXG4gIGNvbnN0IHN0YXRlcyA9IHBvc3RTdGF0ZXMoYWxsKTtcbiAgY29uc3Qga2VlcCA9IGFsbC5maWx0ZXIoKGUpID0+IHtcbiAgICBpZiAoZS5kYXkgPCBmcm9tKSByZXR1cm4gZmFsc2U7XG4gICAgaWYgKGYuc3ViICYmIGUuc3ViICE9PSBmLnN1YikgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IHN0ID0gc3RhdGVzLmdldChlLmlkKTtcbiAgICBpZiAoZi5hY3Rpb24gPT09ICdvcGVuJykgcmV0dXJuIGUuYWN0aW9uID09PSAnb3Blbic7XG4gICAgaWYgKGYuYWN0aW9uID09PSAnbGlrZWQnKSByZXR1cm4gc3Q/LnZvdGUgPT09ICd1cCcgJiYgZS5hY3Rpb24gPT09ICd1cHZvdGUnO1xuICAgIGlmIChmLmFjdGlvbiA9PT0gJ2Rpc2xpa2VkJykgcmV0dXJuIHN0Py52b3RlID09PSAnZG93bicgJiYgZS5hY3Rpb24gPT09ICdkb3dudm90ZSc7XG4gICAgaWYgKGYuYWN0aW9uID09PSAnc2F2ZWQnKSByZXR1cm4gc3Q/LnNhdmVkID09PSB0cnVlICYmIGUuYWN0aW9uID09PSAnc2F2ZSc7XG4gICAgcmV0dXJuIHRydWU7XG4gIH0pO1xuICByZXR1cm4ga2VlcC5zb3J0KChhLCBiKSA9PiBiLnRzIC0gYS50cyk7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgSW5zaWdodHMge1xuICBvcGVuZWQ6IG51bWJlcjtcbiAgbGlrZWQ6IG51bWJlcjtcbiAgZGlzbGlrZWQ6IG51bWJlcjtcbiAgc2F2ZWQ6IG51bWJlcjtcbiAgLyoqIE9uZSBlbnRyeSBwZXIgbW9udGggaW4gdGhlIHJhbmdlLCBvbGRlc3QgZmlyc3Q6IFtZWVlZLU1NLCBsaWtlcyBtYWRlIHRoYXQgbW9udGhdLiAqL1xuICBsaWtlZFBlck1vbnRoOiBbc3RyaW5nLCBudW1iZXJdW107XG4gIHRvcFN1YnM6IFtzdHJpbmcsIG51bWJlcl1bXTtcbiAgdG9wRG9tYWluczogW3N0cmluZywgbnVtYmVyXVtdO1xufVxuXG5jb25zdCBtb250aHNCZXR3ZWVuID0gKGZyb206IHN0cmluZywgdG86IHN0cmluZyk6IHN0cmluZ1tdID0+IHtcbiAgY29uc3Qgb3V0OiBzdHJpbmdbXSA9IFtdO1xuICBsZXQgW3ksIG1dID0gZnJvbS5zbGljZSgwLCA3KS5zcGxpdCgnLScpLm1hcChOdW1iZXIpO1xuICBjb25zdCBbdHksIHRtXSA9IHRvLnNsaWNlKDAsIDcpLnNwbGl0KCctJykubWFwKE51bWJlcik7XG4gIHdoaWxlICh5IDwgdHkgfHwgKHkgPT09IHR5ICYmIG0gPD0gdG0pKSB7XG4gICAgb3V0LnB1c2goYCR7eX0tJHtwMihtKX1gKTtcbiAgICBpZiAoKyttID4gMTIpIChtID0gMSksIHkrKztcbiAgfVxuICByZXR1cm4gb3V0O1xufTtcblxuLyoqIENvdW50cyBvdmVyIGRpc3RpbmN0IHBvc3RzOiBhIHBvc3Qgb3BlbmVkIHRlbiB0aW1lcyBpcyBvcGVuZWQgb25jZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpbnNpZ2h0cyhldmVudHM6IFVzYWdlRXZlbnRbXSwgZG9tYWluOiBzdHJpbmcgfCBudWxsLCBmOiBGaWx0ZXJzLCB0b2RheTogc3RyaW5nKTogSW5zaWdodHMge1xuICBjb25zdCBwb3N0cyA9IGZpbHRlclBvc3RzKGV2ZW50cywgZG9tYWluLCB7IC4uLmYsIGFjdGlvbjogJ2FsbCcgfSwgdG9kYXkpO1xuICBjb25zdCBzdGF0ZXMgPSBwb3N0U3RhdGVzKGZpbHRlclBvc3RzKGV2ZW50cywgZG9tYWluLCB7IC4uLmYsIHJhbmdlOiAnYWxsJywgYWN0aW9uOiAnYWxsJyB9LCB0b2RheSkpO1xuICBjb25zdCBvcGVuZWQgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgbGlrZWQgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgZGlzbGlrZWQgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3Qgc2F2ZWQgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVyTW9udGggPSBuZXcgTWFwPHN0cmluZywgU2V0PHN0cmluZz4+KCk7XG4gIGNvbnN0IHN1YnMgPSBuZXcgTWFwPHN0cmluZywgU2V0PHN0cmluZz4+KCk7XG4gIGNvbnN0IGRvbXMgPSBuZXcgTWFwPHN0cmluZywgU2V0PHN0cmluZz4+KCk7XG4gIGNvbnN0IGFkZCA9IChtOiBNYXA8c3RyaW5nLCBTZXQ8c3RyaW5nPj4sIGs6IHN0cmluZyB8IHVuZGVmaW5lZCwgaWQ6IHN0cmluZykgPT4ge1xuICAgIGlmICghaykgcmV0dXJuO1xuICAgIChtLmdldChrKSA/PyBtLnNldChrLCBuZXcgU2V0KCkpLmdldChrKSEpLmFkZChpZCk7XG4gIH07XG4gIGZvciAoY29uc3QgZSBvZiBwb3N0cykge1xuICAgIGNvbnN0IHN0ID0gc3RhdGVzLmdldChlLmlkKTtcbiAgICBpZiAoZS5hY3Rpb24gPT09ICdvcGVuJykgb3BlbmVkLmFkZChlLmlkKTtcbiAgICBpZiAoZS5hY3Rpb24gPT09ICd1cHZvdGUnICYmIHN0Py52b3RlID09PSAndXAnKSAobGlrZWQuYWRkKGUuaWQpLCBhZGQocGVyTW9udGgsIGUuZGF5LnNsaWNlKDAsIDcpLCBlLmlkKSk7XG4gICAgaWYgKGUuYWN0aW9uID09PSAnZG93bnZvdGUnICYmIHN0Py52b3RlID09PSAnZG93bicpIGRpc2xpa2VkLmFkZChlLmlkKTtcbiAgICBpZiAoZS5hY3Rpb24gPT09ICdzYXZlJyAmJiBzdD8uc2F2ZWQpIHNhdmVkLmFkZChlLmlkKTtcbiAgICBhZGQoc3VicywgZS5zdWIsIGUuaWQpO1xuICAgIGFkZChkb21zLCBlLmxpbmtEb21haW4sIGUuaWQpO1xuICB9XG4gIGNvbnN0IHJhbmsgPSAobTogTWFwPHN0cmluZywgU2V0PHN0cmluZz4+KTogW3N0cmluZywgbnVtYmVyXVtdID0+XG4gICAgWy4uLm0uZW50cmllcygpXS5tYXAoKFtrLCB2XSkgPT4gW2ssIHYuc2l6ZV0gYXMgW3N0cmluZywgbnVtYmVyXSkuc29ydCgoYSwgYikgPT4gYlsxXSAtIGFbMV0gfHwgYVswXS5sb2NhbGVDb21wYXJlKGJbMF0pKS5zbGljZSgwLCA4KTtcbiAgY29uc3QgZnJvbSA9IHJhbmdlU3RhcnQoZi5yYW5nZSwgdG9kYXkpIHx8IFsuLi5wZXJNb250aC5rZXlzKCldLnNvcnQoKVswXSB8fCB0b2RheTtcbiAgY29uc3QgbW9udGhzID0gbW9udGhzQmV0d2Vlbihmcm9tLCB0b2RheSkuc2xpY2UoLTEyKTtcbiAgcmV0dXJuIHtcbiAgICBvcGVuZWQ6IG9wZW5lZC5zaXplLFxuICAgIGxpa2VkOiBsaWtlZC5zaXplLFxuICAgIGRpc2xpa2VkOiBkaXNsaWtlZC5zaXplLFxuICAgIHNhdmVkOiBzYXZlZC5zaXplLFxuICAgIGxpa2VkUGVyTW9udGg6IG1vbnRocy5tYXAoKG0pID0+IFttLCBwZXJNb250aC5nZXQobSk/LnNpemUgPz8gMF0pLFxuICAgIHRvcFN1YnM6IHJhbmsoc3VicyksXG4gICAgdG9wRG9tYWluczogcmFuayhkb21zKSxcbiAgfTtcbn1cblxuLyoqIFN1YnJlZGRpdHMgc2VlbiBpbiB0aGUgZXZlbnRzLCBtb3N0IHVzZWQgZmlyc3QuICovXG5leHBvcnQgZnVuY3Rpb24gc3Vic09mKGV2ZW50czogVXNhZ2VFdmVudFtdLCBkb21haW46IHN0cmluZyB8IG51bGwpOiBzdHJpbmdbXSB7XG4gIGNvbnN0IG4gPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuICBmb3IgKGNvbnN0IGUgb2YgZXZlbnRzKSBpZiAoaXNQb3N0KGUpICYmIGUuc3ViICYmICghZG9tYWluIHx8IG1hdGNoZXNTaXRlKGUuZG9tYWluLCBkb21haW4pKSkgbi5zZXQoZS5zdWIsIChuLmdldChlLnN1YikgPz8gMCkgKyAxKTtcbiAgcmV0dXJuIFsuLi5uLmVudHJpZXMoKV0uc29ydCgoYSwgYikgPT4gYlsxXSAtIGFbMV0gfHwgYVswXS5sb2NhbGVDb21wYXJlKGJbMF0pKS5tYXAoKFtrXSkgPT4gayk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmb3JtYXREdXJhdGlvbihzZWNzOiBudW1iZXIpOiBzdHJpbmcge1xuICBpZiAoc2VjcyA8IDYwKSByZXR1cm4gYCR7TWF0aC5yb3VuZChzZWNzKX1zYDtcbiAgY29uc3QgbSA9IE1hdGguZmxvb3Ioc2VjcyAvIDYwKTtcbiAgaWYgKG0gPCA2MCkgcmV0dXJuIGAke219bWA7XG4gIGNvbnN0IGggPSBNYXRoLmZsb29yKG0gLyA2MCk7XG4gIHJldHVybiBtICUgNjAgPyBgJHtofWggJHttICUgNjB9bWAgOiBgJHtofWhgO1xufVxuXG4iLCAiLy8gWWVhciBpbiByZXZpZXc6IGEgbWFya2Rvd24gbm90ZSBhbmQgYSBDU1Ygb2YgdGhlIGZpbHRlcmVkIHBvc3RzLCB3cml0dGVuIGludG8gdGhlIHZhdWx0LlxuaW1wb3J0IHR5cGUgeyBQb3N0RXZlbnQgfSBmcm9tICdAaGVsZW5pdGUvdXNhZ2Utc2NoZW1hJztcbmltcG9ydCB7IHBvc3RTdGF0ZXMsIHR5cGUgSW5zaWdodHMgfSBmcm9tICcuL2FnZ3JlZ2F0ZSc7XG5cbmNvbnN0IGNzdkNlbGwgPSAodjogdW5rbm93bik6IHN0cmluZyA9PiB7XG4gIGNvbnN0IHMgPSB2ID09PSB1bmRlZmluZWQgfHwgdiA9PT0gbnVsbCA/ICcnIDogU3RyaW5nKHYpO1xuICByZXR1cm4gL1tcIixcXG5dLy50ZXN0KHMpID8gYFwiJHtzLnJlcGxhY2UoL1wiL2csICdcIlwiJyl9XCJgIDogcztcbn07XG5cbmNvbnN0IENPTFVNTlMgPSBbJ2RheScsICd0aW1lJywgJ2FjdGlvbicsICdzdWJyZWRkaXQnLCAndGl0bGUnLCAnYXV0aG9yJywgJ2ZsYWlyJywgJ3R5cGUnLCAnbGlua19kb21haW4nLCAnbnNmdycsICdzY29yZScsICdjb21tZW50cycsICdwb3N0X2lkJywgJ3BhdGgnXSBhcyBjb25zdDtcblxuZXhwb3J0IGZ1bmN0aW9uIHRvQ3N2KHBvc3RzOiBQb3N0RXZlbnRbXSk6IHN0cmluZyB7XG4gIGNvbnN0IHJvd3MgPSBwb3N0cy5tYXAoKGUpID0+XG4gICAgW2UuZGF5LCBuZXcgRGF0ZShlLnRzKS50b0lTT1N0cmluZygpLCBlLmFjdGlvbiwgZS5zdWIsIGUudGl0bGUsIGUuYXV0aG9yLCBlLmZsYWlyLCBlLnB0eXBlLCBlLmxpbmtEb21haW4sIGUubnNmdyA/ICd0cnVlJyA6ICcnLCBlLnNjb3JlLCBlLmNvbW1lbnRzLCBlLmlkLCBlLnBhdGhdLm1hcChjc3ZDZWxsKS5qb2luKCcsJyksXG4gICk7XG4gIHJldHVybiBbQ09MVU1OUy5qb2luKCcsJyksIC4uLnJvd3NdLmpvaW4oJ1xcbicpICsgJ1xcbic7XG59XG5cbmNvbnN0IGxpbmsgPSAoZTogUG9zdEV2ZW50KSA9PiBgJHtlLnRpdGxlLnJlcGxhY2UoL1tbXFxdfF0vZywgJyAnKX0ke2Uuc3ViID8gYCAoci8ke2Uuc3VifSlgIDogJyd9YDtcblxuLyoqIFRoZSBub3RlIGJvZHkuIGBsYWJlbGAgbmFtZXMgdGhlIHBlcmlvZCwgZm9yIGV4YW1wbGUgXCIyMDI2XCIuICovXG5leHBvcnQgZnVuY3Rpb24geWVhckluUmV2aWV3KGxhYmVsOiBzdHJpbmcsIHBvc3RzOiBQb3N0RXZlbnRbXSwgaTogSW5zaWdodHMpOiBzdHJpbmcge1xuICBjb25zdCBzdGF0ZXMgPSBwb3N0U3RhdGVzKHBvc3RzKTtcbiAgY29uc3Qgc2VlbiA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBsaWtlZFBvc3RzID0gcG9zdHNcbiAgICAuZmlsdGVyKChlKSA9PiBlLmFjdGlvbiA9PT0gJ3Vwdm90ZScgJiYgc3RhdGVzLmdldChlLmlkKT8udm90ZSA9PT0gJ3VwJyAmJiAhc2Vlbi5oYXMoZS5pZCkgJiYgc2Vlbi5hZGQoZS5pZCkpXG4gICAgLnNvcnQoKGEsIGIpID0+IChiLnNjb3JlID8/IDApIC0gKGEuc2NvcmUgPz8gMCkpXG4gICAgLnNsaWNlKDAsIDI1KTtcbiAgY29uc3QgbGluZXMgPSBbXG4gICAgYCMgWWVhciBpbiByZXZpZXcgJHtsYWJlbH1gLFxuICAgICcnLFxuICAgIGBXcml0dGVuIGZyb20gdGhlIFdlYnNpdGUgVXNhZ2UgZm9sZGVyLiBOb3RoaW5nIGhlcmUgbGVmdCB5b3VyIGNvbXB1dGVyLmAsXG4gICAgJycsXG4gICAgJyMjIENvdW50cycsXG4gICAgJycsXG4gICAgYC0gT3BlbmVkOiAke2kub3BlbmVkfWAsXG4gICAgYC0gTGlrZWQ6ICR7aS5saWtlZH1gLFxuICAgIGAtIERpc2xpa2VkOiAke2kuZGlzbGlrZWR9YCxcbiAgICBgLSBTYXZlZDogJHtpLnNhdmVkfWAsXG4gICAgJycsXG4gICAgJyMjIExpa2VkIHBlciBtb250aCcsXG4gICAgJycsXG4gICAgLi4uaS5saWtlZFBlck1vbnRoLm1hcCgoW20sIG5dKSA9PiBgLSAke219OiAke259YCksXG4gICAgJycsXG4gICAgJyMjIFRvcCBzdWJyZWRkaXRzJyxcbiAgICAnJyxcbiAgICAuLi4oaS50b3BTdWJzLmxlbmd0aCA/IGkudG9wU3Vicy5tYXAoKFtzLCBuXSkgPT4gYC0gci8ke3N9OiAke259YCkgOiBbJy0gTm9uZSB5ZXQnXSksXG4gICAgJycsXG4gICAgJyMjIFRvcCBsaW5rIGRvbWFpbnMnLFxuICAgICcnLFxuICAgIC4uLihpLnRvcERvbWFpbnMubGVuZ3RoID8gaS50b3BEb21haW5zLm1hcCgoW2QsIG5dKSA9PiBgLSAke2R9OiAke259YCkgOiBbJy0gTm9uZSB5ZXQnXSksXG4gICAgJycsXG4gICAgJyMjIFBvc3RzIHlvdSBsaWtlZCcsXG4gICAgJycsXG4gICAgLi4uKGxpa2VkUG9zdHMubGVuZ3RoID8gbGlrZWRQb3N0cy5tYXAoKGUpID0+IGAtICR7bGluayhlKX0ke2Uuc2NvcmUgIT09IHVuZGVmaW5lZCA/IGAsICR7ZS5zY29yZX0gcG9pbnRzYCA6ICcnfWApIDogWyctIE5vbmUgeWV0J10pLFxuICAgICcnLFxuICBdO1xuICByZXR1cm4gbGluZXMuam9pbignXFxuJyk7XG59XG4iLCAiLy8gU2V0dGluZ3MgdGFiOiByZWNvcmRpbmcgY29udHJvbHMgKHdyaXR0ZW4gdG8gX2NvbmZpZy5qc29uIGZvciB0aGUgZXh0ZW5zaW9uKSwgZGF0YSBkZWxldGlvbiwgYW5kIHRoZSBzZXR1cCBzdGVwcy5cbmltcG9ydCB7IFBsdWdpblNldHRpbmdUYWIsIHR5cGUgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBub3JtYWxpemVEb21haW4gfSBmcm9tICdAaGVsZW5pdGUvdXNhZ2Utc2NoZW1hJztcbmltcG9ydCB0eXBlIFdlYnNpdGVVc2FnZVBsdWdpbiBmcm9tICcuL21haW4nO1xuXG5leHBvcnQgY29uc3QgUkVUQUlOX09QVElPTlM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7ICcwJzogJ05ldmVyJywgJzkwJzogJzkwIGRheXMnLCAnMTgwJzogJzE4MCBkYXlzJywgJzM2NSc6ICcxIHllYXInIH07XG5cbmV4cG9ydCBjbGFzcyBVc2FnZVNldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHByaXZhdGUgcGx1Z2luOiBXZWJzaXRlVXNhZ2VQbHVnaW4pIHtcbiAgICBzdXBlcihhcHAsIHBsdWdpbik7XG4gIH1cblxuICBkaXNwbGF5KCk6IHZvaWQge1xuICAgIHZvaWQgdGhpcy5kcmF3KCk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGRyYXcoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZWwgPSB0aGlzLmNvbnRhaW5lckVsO1xuICAgIGNvbnN0IGNvbmZpZyA9IGF3YWl0IHRoaXMucGx1Z2luLnN0b3JlKCkubG9hZENvbmZpZygpO1xuICAgIGNvbnN0IHRvcCA9IGVsLnNjcm9sbFRvcDtcbiAgICBlbC5lbXB0eSgpO1xuICAgIGNvbnN0IHNhdmUgPSBhc3luYyAocGF0Y2g6IFBhcnRpYWw8dHlwZW9mIGNvbmZpZz4pID0+IHtcbiAgICAgIGF3YWl0IHRoaXMucGx1Z2luLnN0b3JlKCkuc2F2ZUNvbmZpZyh7IC4uLmNvbmZpZywgLi4ucGF0Y2ggfSk7XG4gICAgICBhd2FpdCB0aGlzLmRyYXcoKTtcbiAgICB9O1xuXG4gICAgY29uc3QgcmVjID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1JlY29yZGluZycpO1xuICAgIG5ldyB1aS5zZXR0aW5ncy5yb3cocmVjKS5zZXROYW1lKCdQYXVzZSByZWNvcmRpbmcnKS5zZXREZXNjKCdOb3RoaW5nIGlzIHdyaXR0ZW4gd2hpbGUgcGF1c2VkLicpLmFkZFRvZ2dsZSgodCkgPT4gdC5zZXRWYWx1ZShjb25maWcucGF1c2VkKS5vbkNoYW5nZSgodikgPT4gdm9pZCBzYXZlKHsgcGF1c2VkOiB2IH0pKSk7XG4gICAgdGhpcy5zaXRlTGlzdChyZWMsICdLZWVwIHBhdGggYW5kIHRpdGxlIGZvcicsICdPdGhlciBzaXRlcyByZWNvcmQgb25seSB0aGUgZG9tYWluIGFuZCBhY3RpdmUgdGltZS4nLCBjb25maWcuZGV0YWlsU2l0ZXMsIChsaXN0KSA9PiBzYXZlKHsgZGV0YWlsU2l0ZXM6IGxpc3QgfSkpO1xuICAgIHRoaXMuc2l0ZUxpc3QocmVjLCAnTmV2ZXIgcmVjb3JkJywgJ1RoZXNlIHNpdGVzIHdyaXRlIG5vdGhpbmcsIG5vdCBldmVuIGEgZG9tYWluLicsIGNvbmZpZy5uZXZlclNpdGVzLCAobGlzdCkgPT4gc2F2ZSh7IG5ldmVyU2l0ZXM6IGxpc3QgfSkpO1xuXG4gICAgY29uc3QgZGF0YSA9IHVpLnNldHRpbmdzLnNlY3Rpb24oZWwsICdEYXRhJyk7XG4gICAgbmV3IHVpLnNldHRpbmdzLnJvdyhkYXRhKVxuICAgICAgLnNldE5hbWUoJ0RlbGV0ZSBvbGRlciB0aGFuJylcbiAgICAgIC5zZXREZXNjKCdDaGVja2VkIGVhY2ggdGltZSBIZWxlbml0ZSBzdGFydHMuIE5ldmVyIGtlZXBzIGV2ZXJ5dGhpbmcuJylcbiAgICAgIC5hZGREcm9wZG93bigoZCkgPT4gZC5hZGRPcHRpb25zKFJFVEFJTl9PUFRJT05TKS5zZXRWYWx1ZShTdHJpbmcodGhpcy5wbHVnaW4uc2V0dGluZ3MucmV0YWluRGF5cykpLm9uQ2hhbmdlKCh2KSA9PiB2b2lkIHRoaXMucGx1Z2luLnNldFJldGFpbkRheXMoTnVtYmVyKHYpKSkpO1xuICAgIGNvbnN0IGRlbCA9IG5ldyB1aS5zZXR0aW5ncy5yb3coZGF0YSkuc2V0TmFtZSgnRGVsZXRlIGFsbCB1c2FnZSBkYXRhJykuc2V0RGVzYygnUmVtb3ZlcyBldmVyeSByZWNvcmRlZCBldmVudCBmcm9tIHRoZSBmaWxlcyBpbiB0aGUgZm9sZGVyLicpO1xuICAgIHVpLmJ1dHRvbihkZWwuY29udHJvbEVsLCB7IHRleHQ6ICdEZWxldGVcdTIwMjYnLCB2YXJpYW50OiAnZGFuZ2VyJywgb25DbGljazogKCkgPT4gdGhpcy5kZWxldGVBbGwoKSB9KTtcblxuICAgIGNvbnN0IHNldHVwID0gdWkuc2V0dGluZ3Muc2VjdGlvbihlbCwgJ1NldCB1cCB0aGUgZXh0ZW5zaW9uJyk7XG4gICAgZm9yIChjb25zdCBbaSwgc3RlcF0gb2YgWydJbnN0YWxsIHRoZSBIZWxlbml0ZSB1c2FnZSB0cmFja2VyIGV4dGVuc2lvbiBpbiBDaHJvbWUgKGxvYWQgaXQgdW5wYWNrZWQgZnJvbSBicm93c2VyLWV4dGVuc2lvbnMvdXNhZ2UtdHJhY2tlci9kaXN0KS4nLCAnT3BlbiBpdHMgb3B0aW9ucyBhbmQgcGljayB0aGlzIHZhdWx0XFwncyBcdTIwMUNXZWJzaXRlIFVzYWdlXHUyMDFEIGZvbGRlciB3aGVuIENocm9tZSBhc2tzLicsICdCcm93c2UgYXMgdXN1YWwuIFRoaXMgcGFnZSBhbmQgdGhlIFdlYnNpdGUgdXNhZ2UgdmlldyBmaWxsIGluIGFzIGV2ZW50cyBhcmUgd3JpdHRlbi4nXS5lbnRyaWVzKCkpIHtcbiAgICAgIG5ldyB1aS5zZXR0aW5ncy5yb3coc2V0dXApLnNldE5hbWUoYCR7aSArIDF9LiAke3N0ZXB9YCk7XG4gICAgfVxuICAgIGVsLnNjcm9sbFRvcCA9IHRvcDtcbiAgfVxuXG4gIC8qKiBBIHJvdyBsaXN0aW5nIHNpdGVzIGFzIHJlbW92YWJsZSBjaGlwcywgd2l0aCBhIHRleHQgYm94IHRvIGFkZCBvbmUuICovXG4gIHByaXZhdGUgc2l0ZUxpc3QocGFyZW50OiBIVE1MRWxlbWVudCwgbmFtZTogc3RyaW5nLCBkZXNjOiBzdHJpbmcsIHNpdGVzOiBzdHJpbmdbXSwgc2F2ZTogKGxpc3Q6IHN0cmluZ1tdKSA9PiBQcm9taXNlPHZvaWQ+KTogdm9pZCB7XG4gICAgY29uc3Qgcm93ID0gbmV3IHVpLnNldHRpbmdzLnJvdyhwYXJlbnQpLnNldE5hbWUobmFtZSkuc2V0RGVzYyhkZXNjKTtcbiAgICBjb25zdCBjaGlwcyA9IHJvdy5jb250cm9sRWwuY3JlYXRlRGl2KHsgY2xzOiAnd2Vic2l0ZS11c2FnZS1maWx0ZXJzJyB9KTtcbiAgICBmb3IgKGNvbnN0IHMgb2Ygc2l0ZXMpIHVpLmNoaXAoY2hpcHMsIHMsIHsgb25SZW1vdmU6ICgpID0+IHZvaWQgc2F2ZShzaXRlcy5maWx0ZXIoKHgpID0+IHggIT09IHMpKSB9KTtcbiAgICByb3cuYWRkVGV4dCgodCkgPT4ge1xuICAgICAgdC5zZXRQbGFjZWhvbGRlcignZXhhbXBsZS5jb20nKTtcbiAgICAgIHQuaW5wdXRFbC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGU6IEtleWJvYXJkRXZlbnQpID0+IHtcbiAgICAgICAgaWYgKGUua2V5ICE9PSAnRW50ZXInKSByZXR1cm47XG4gICAgICAgIGNvbnN0IGQgPSBub3JtYWxpemVEb21haW4odC5nZXRWYWx1ZSgpKTtcbiAgICAgICAgaWYgKGQgJiYgIXNpdGVzLmluY2x1ZGVzKGQpKSB2b2lkIHNhdmUoWy4uLnNpdGVzLCBkXSk7XG4gICAgICAgIGVsc2UgdWkubm90aWNlKCdFbnRlciBhIHNpdGUgc3VjaCBhcyBleGFtcGxlLmNvbS4nLCB7IGtpbmQ6ICdlcnJvcicgfSk7XG4gICAgICB9KTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgZGVsZXRlQWxsKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IG9rID0gYXdhaXQgdWkuY29uZmlybSh0aGlzLmFwcCwgeyB0aXRsZTogJ0RlbGV0ZSBhbGwgdXNhZ2UgZGF0YScsIG1lc3NhZ2U6ICdEZWxldGUgZXZlcnkgcmVjb3JkZWQgZXZlbnQ/IFRoaXMgY2Fubm90IGJlIHVuZG9uZS4nLCBhY3Rpb246ICdEZWxldGUnLCBkYW5nZXI6IHRydWUgfSk7XG4gICAgaWYgKCFvaykgcmV0dXJuO1xuICAgIGNvbnN0IG4gPSBhd2FpdCB0aGlzLnBsdWdpbi5zdG9yZSgpLmRlbGV0ZUFsbCgpO1xuICAgIHVpLm5vdGljZShgRGVsZXRlZCAke259IGV2ZW50cy5gKTtcbiAgfVxufVxuIiwgIi8vIFJlYWRzIGFuZCBkZWxldGVzIHRoZSBleHRlbnNpb24ncyBmaWxlcyBpbiB0aGUgdmF1bHQgZm9sZGVyLiBUaGUgZmlsZXMgYXJlIHRoZSBzdG9yZTsgbm90aGluZyBpcyBjYWNoZWQgb24gZGlzay5cbmltcG9ydCB7IENPTkZJR19GSUxFLCBVU0FHRV9GT0xERVIsIGRheU9mRmlsZSwgbWF0Y2hlc1NpdGUsIHBhcnNlQ29uZmlnLCBwYXJzZUV2ZW50LCBwYXJzZUV2ZW50cywgc2VyaWFsaXplQ29uZmlnLCB0eXBlIFVzYWdlQ29uZmlnLCB0eXBlIFVzYWdlRXZlbnQgfSBmcm9tICdAaGVsZW5pdGUvdXNhZ2Utc2NoZW1hJztcblxuLyoqIFRoZSBwYXJ0IG9mIHRoZSB2YXVsdCBhZGFwdGVyIHRoaXMgc3RvcmUgdXNlcyAoT2JzaWRpYW4ncyBEYXRhQWRhcHRlciBoYXMgYWxsIG9mIGl0KS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgRmlsZUFkYXB0ZXIge1xuICBleGlzdHMocGF0aDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPjtcbiAgbGlzdChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHsgZmlsZXM6IHN0cmluZ1tdOyBmb2xkZXJzOiBzdHJpbmdbXSB9PjtcbiAgcmVhZChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz47XG4gIHdyaXRlKHBhdGg6IHN0cmluZywgZGF0YTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgcmVtb3ZlKHBhdGg6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG1rZGlyKHBhdGg6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTG9hZGVkIHtcbiAgZXZlbnRzOiBVc2FnZUV2ZW50W107XG4gIGNvbmZpZzogVXNhZ2VDb25maWc7XG4gIC8qKiBGYWxzZSB1bnRpbCB0aGUgZXh0ZW5zaW9uIGhhcyB3cml0dGVuIGEgZmlyc3QgZmlsZSBpbnRvIHRoZSBmb2xkZXIuICovXG4gIGhhc0RhdGE6IGJvb2xlYW47XG59XG5cbmNvbnN0IGJhc2VOYW1lID0gKHA6IHN0cmluZykgPT4gcC5zbGljZShwLmxhc3RJbmRleE9mKCcvJykgKyAxKTtcblxuZXhwb3J0IGNsYXNzIFVzYWdlU3RvcmUge1xuICBjb25zdHJ1Y3Rvcihwcml2YXRlIGZzOiBGaWxlQWRhcHRlciwgcHJpdmF0ZSBmb2xkZXIgPSBVU0FHRV9GT0xERVIpIHt9XG5cbiAgcHJpdmF0ZSBwYXRoKG5hbWU6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGAke3RoaXMuZm9sZGVyfS8ke25hbWV9YDtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgZXZlbnRGaWxlcygpOiBQcm9taXNlPHN0cmluZ1tdPiB7XG4gICAgaWYgKCEoYXdhaXQgdGhpcy5mcy5leGlzdHModGhpcy5mb2xkZXIpKSkgcmV0dXJuIFtdO1xuICAgIHJldHVybiAoYXdhaXQgdGhpcy5mcy5saXN0KHRoaXMuZm9sZGVyKSkuZmlsZXMuZmlsdGVyKChmKSA9PiBkYXlPZkZpbGUoYmFzZU5hbWUoZikpKS5zb3J0KCk7XG4gIH1cblxuICBhc3luYyBsb2FkQ29uZmlnKCk6IFByb21pc2U8VXNhZ2VDb25maWc+IHtcbiAgICBjb25zdCBwID0gdGhpcy5wYXRoKENPTkZJR19GSUxFKTtcbiAgICByZXR1cm4gcGFyc2VDb25maWcoKGF3YWl0IHRoaXMuZnMuZXhpc3RzKHApKSA/IGF3YWl0IHRoaXMuZnMucmVhZChwKSA6IG51bGwpO1xuICB9XG5cbiAgLyoqIFdyaXRlcyBgX2NvbmZpZy5qc29uYCwgd2hpY2ggdGhlIGV4dGVuc2lvbiByZS1yZWFkcyBvbiBpdHMgbmV4dCBmbHVzaC4gKi9cbiAgYXN5bmMgc2F2ZUNvbmZpZyhjb25maWc6IFVzYWdlQ29uZmlnKTogUHJvbWlzZTxVc2FnZUNvbmZpZz4ge1xuICAgIGlmICghKGF3YWl0IHRoaXMuZnMuZXhpc3RzKHRoaXMuZm9sZGVyKSkpIGF3YWl0IHRoaXMuZnMubWtkaXIodGhpcy5mb2xkZXIpO1xuICAgIGNvbnN0IG5leHQgPSB7IC4uLmNvbmZpZywgdXBkYXRlZDogRGF0ZS5ub3coKSB9O1xuICAgIGF3YWl0IHRoaXMuZnMud3JpdGUodGhpcy5wYXRoKENPTkZJR19GSUxFKSwgc2VyaWFsaXplQ29uZmlnKG5leHQpKTtcbiAgICByZXR1cm4gbmV4dDtcbiAgfVxuXG4gIGFzeW5jIGxvYWQoKTogUHJvbWlzZTxMb2FkZWQ+IHtcbiAgICBjb25zdCBmaWxlcyA9IGF3YWl0IHRoaXMuZXZlbnRGaWxlcygpO1xuICAgIGNvbnN0IGV2ZW50czogVXNhZ2VFdmVudFtdID0gW107XG4gICAgZm9yIChjb25zdCBmIG9mIGZpbGVzKSBldmVudHMucHVzaCguLi5wYXJzZUV2ZW50cyhhd2FpdCB0aGlzLmZzLnJlYWQoZikpKTtcbiAgICByZXR1cm4geyBldmVudHMsIGNvbmZpZzogYXdhaXQgdGhpcy5sb2FkQ29uZmlnKCksIGhhc0RhdGE6IGZpbGVzLmxlbmd0aCA+IDAgfTtcbiAgfVxuXG4gIC8qKiBEcm9wcyBldmVyeSBsaW5lIGBkcm9wYCBzYXlzIHllcyB0byBmcm9tIGV2ZXJ5IGZpbGUsIGFuZCByZW1vdmVzIGEgZmlsZSBsZWZ0IGVtcHR5LiBSZXR1cm5zIGhvdyBtYW55IGxpbmVzIHdlbnQuICovXG4gIHByaXZhdGUgYXN5bmMgcmVtb3ZlV2hlcmUoZHJvcDogKGU6IFVzYWdlRXZlbnQpID0+IGJvb2xlYW4pOiBQcm9taXNlPG51bWJlcj4ge1xuICAgIGxldCByZW1vdmVkID0gMDtcbiAgICBmb3IgKGNvbnN0IGYgb2YgYXdhaXQgdGhpcy5ldmVudEZpbGVzKCkpIHtcbiAgICAgIGNvbnN0IGxpbmVzID0gKGF3YWl0IHRoaXMuZnMucmVhZChmKSkuc3BsaXQoJ1xcbicpLmZpbHRlcigobCkgPT4gbC50cmltKCkpO1xuICAgICAgLy8gQSBsaW5lIHRoYXQgaXMgbm90IGFuIGV2ZW50IGlzIGp1bms7IHJld3JpdGluZyB0aGUgZmlsZSBkcm9wcyBpdCB0b28uXG4gICAgICBjb25zdCBrZWVwID0gbGluZXMuZmlsdGVyKChsKSA9PiB7XG4gICAgICAgIGNvbnN0IGUgPSBwYXJzZUV2ZW50KGwpO1xuICAgICAgICByZXR1cm4gZSAmJiAhZHJvcChlKTtcbiAgICAgIH0pO1xuICAgICAgaWYgKGtlZXAubGVuZ3RoID09PSBsaW5lcy5sZW5ndGgpIGNvbnRpbnVlO1xuICAgICAgcmVtb3ZlZCArPSBsaW5lcy5maWx0ZXIoKGwpID0+IHBhcnNlRXZlbnQobCkpLmxlbmd0aCAtIGtlZXAubGVuZ3RoO1xuICAgICAgaWYgKGtlZXAubGVuZ3RoKSBhd2FpdCB0aGlzLmZzLndyaXRlKGYsIGtlZXAuam9pbignXFxuJykgKyAnXFxuJyk7XG4gICAgICBlbHNlIGF3YWl0IHRoaXMuZnMucmVtb3ZlKGYpO1xuICAgIH1cbiAgICByZXR1cm4gcmVtb3ZlZDtcbiAgfVxuXG4gIGRlbGV0ZVNpdGUoZG9tYWluOiBzdHJpbmcpOiBQcm9taXNlPG51bWJlcj4ge1xuICAgIHJldHVybiB0aGlzLnJlbW92ZVdoZXJlKChlKSA9PiBtYXRjaGVzU2l0ZShlLmRvbWFpbiwgZG9tYWluKSk7XG4gIH1cblxuICAvKiogRXZlcnl0aGluZyBmcm9tIGEgZGF5IGJlZm9yZSBgY3V0b2ZmYCAoWVlZWS1NTS1ERCkuICovXG4gIGRlbGV0ZUJlZm9yZShjdXRvZmY6IHN0cmluZyk6IFByb21pc2U8bnVtYmVyPiB7XG4gICAgcmV0dXJuIHRoaXMucmVtb3ZlV2hlcmUoKGUpID0+IGUuZGF5IDwgY3V0b2ZmKTtcbiAgfVxuXG4gIGRlbGV0ZUFsbCgpOiBQcm9taXNlPG51bWJlcj4ge1xuICAgIHJldHVybiB0aGlzLnJlbW92ZVdoZXJlKCgpID0+IHRydWUpO1xuICB9XG59XG4iLCAiLy8gVGhlIFwiV2Vic2l0ZSB1c2FnZVwiIHZpZXcuIFdoaWNoIHBhZ2Ugc2hvd3MgaXMgdmlldyBzdGF0ZSwgc28gQmFjayBhbmQgRm9yd2FyZCB3YWxrIG92ZXJ2aWV3LCBzaXRlIGFuZCBpbnNpZ2h0cy5cbmltcG9ydCB7IEl0ZW1WaWV3LCB0eXBlIFZpZXdTdGF0ZVJlc3VsdCwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBERUZBVUxUX0NPTkZJRywgdHlwZSBVc2FnZUNvbmZpZywgdHlwZSBVc2FnZUV2ZW50IH0gZnJvbSAnQGhlbGVuaXRlL3VzYWdlLXNjaGVtYSc7XG5pbXBvcnQgeyBERUZBVUxUX0ZJTFRFUlMsIGRheVN0cmluZywgdHlwZSBGaWx0ZXJzIH0gZnJvbSAnLi9hZ2dyZWdhdGUnO1xuaW1wb3J0IHsgZHJhd0luc2lnaHRzLCBkcmF3T3ZlcnZpZXcsIGRyYXdTaXRlLCBoZWFkZXIsIHR5cGUgUGFnZUhvc3QgfSBmcm9tICcuL3BhZ2VzJztcbmltcG9ydCB7IGxvYWRMZWFybiwgdHlwZSBMZWFybkluZm8gfSBmcm9tICcuL2xlYXJuL2luZm8nO1xuaW1wb3J0IHsgZHJhd0xlYXJuaW5nLCBkcmF3UmV2aWV3LCB0eXBlIExlYXJuSG9zdCB9IGZyb20gJy4vbGVhcm4vcGFnZXMnO1xuaW1wb3J0IHsgUHJvZmlsZVN0b3JlIH0gZnJvbSAnLi9sZWFybi9wcm9maWxlJztcbmltcG9ydCB0eXBlIHsgRmlsZUFkYXB0ZXIsIFVzYWdlU3RvcmUgfSBmcm9tICcuL3N0b3JlJztcblxuZXhwb3J0IGNvbnN0IFZJRVdfVFlQRSA9ICd3ZWJzaXRlLXVzYWdlJztcbnR5cGUgUGFnZSA9ICdvdmVydmlldycgfCAnc2l0ZScgfCAnaW5zaWdodHMnIHwgJ2xlYXJuJyB8ICdyZXZpZXcnO1xuY29uc3QgUEFHRVM6IFBhZ2VbXSA9IFsnc2l0ZScsICdpbnNpZ2h0cycsICdsZWFybicsICdyZXZpZXcnXTtcblxuZXhwb3J0IGludGVyZmFjZSBVc2FnZUhvc3Qge1xuICBzdG9yZSgpOiBVc2FnZVN0b3JlO1xuICBmcygpOiBGaWxlQWRhcHRlcjtcbiAgb3BlblNldHRpbmdzKCk6IHZvaWQ7XG4gIGV4cG9ydFJldmlldyhldmVudHM6IFVzYWdlRXZlbnRbXSwgZG9tYWluOiBzdHJpbmcgfCBudWxsLCBmaWx0ZXJzOiBGaWx0ZXJzKTogUHJvbWlzZTx2b2lkPjtcbn1cblxuZXhwb3J0IGNsYXNzIFVzYWdlVmlldyBleHRlbmRzIEl0ZW1WaWV3IGltcGxlbWVudHMgUGFnZUhvc3QsIExlYXJuSG9zdCB7XG4gIHByaXZhdGUgcGFnZTogUGFnZSA9ICdvdmVydmlldyc7XG4gIHByaXZhdGUgZG9tYWluID0gJyc7XG4gIGV2ZW50czogVXNhZ2VFdmVudFtdID0gW107XG4gIGNvbmZpZzogVXNhZ2VDb25maWcgPSB7IC4uLkRFRkFVTFRfQ09ORklHIH07XG4gIGxlYXJuID0gbmV3IE1hcDxzdHJpbmcsIExlYXJuSW5mbz4oKTtcbiAgaGVhZGVyID0gaGVhZGVyO1xuICBmaWx0ZXJzOiBGaWx0ZXJzID0geyAuLi5ERUZBVUxUX0ZJTFRFUlMgfTtcbiAgcHJpdmF0ZSBoYXNEYXRhID0gZmFsc2U7XG4gIHByaXZhdGUgbG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgdGltZXIgPSAwO1xuXG4gIGNvbnN0cnVjdG9yKGxlYWY6IFdvcmtzcGFjZUxlYWYsIHByaXZhdGUgaG9zdDogVXNhZ2VIb3N0KSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXQgdG9kYXkoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gZGF5U3RyaW5nKG5ldyBEYXRlKCkpO1xuICB9XG5cbiAgZ2V0Vmlld1R5cGUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gVklFV19UWVBFO1xuICB9XG4gIGdldERpc3BsYXlUZXh0KCk6IHN0cmluZyB7XG4gICAgcmV0dXJuICdXZWJzaXRlIHVzYWdlJztcbiAgfVxuICBnZXRJY29uKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuICdiYXItY2hhcnQtMyc7XG4gIH1cblxuICBnZXRTdGF0ZSgpOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB7XG4gICAgcmV0dXJuIHsgcGFnZTogdGhpcy5wYWdlLCBkb21haW46IHRoaXMuZG9tYWluIH07XG4gIH1cblxuICBhc3luYyBzZXRTdGF0ZShzdGF0ZTogYW55LCByZXN1bHQ6IFZpZXdTdGF0ZVJlc3VsdCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMucGFnZSA9IFBBR0VTLmluY2x1ZGVzKHN0YXRlPy5wYWdlKSA/IHN0YXRlLnBhZ2UgOiAnb3ZlcnZpZXcnO1xuICAgIHRoaXMuZG9tYWluID0gdGhpcy5wYWdlICE9PSAnb3ZlcnZpZXcnICYmIHRoaXMucGFnZSAhPT0gJ2luc2lnaHRzJyAmJiB0eXBlb2Ygc3RhdGU/LmRvbWFpbiA9PT0gJ3N0cmluZycgPyBzdGF0ZS5kb21haW4gOiAnJztcbiAgICB0aGlzLmRyYXcoKTtcbiAgICByZXN1bHQuaGlzdG9yeSA9IHRydWU7XG4gICAgYXdhaXQgc3VwZXIuc2V0U3RhdGUoc3RhdGUsIHJlc3VsdCk7XG4gIH1cblxuICBhc3luYyBvbk9wZW4oKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5jb250ZW50RWwuYWRkQ2xhc3MoJ3dlYnNpdGUtdXNhZ2UtdmlldycsICdoZWwtcGFnZScpO1xuICAgIHRoaXMuZHJhdygpO1xuICAgIGF3YWl0IHRoaXMucmVsb2FkKCk7XG4gICAgLy8gVGhlIGV4dGVuc2lvbiB3cml0ZXMgZmlsZXMgZnJvbSBvdXRzaWRlIEhlbGVuaXRlLCBzbyBsb29rIGFnYWluIG5vdyBhbmQgdGhlbiBhbmQgd2hlbiB0aGUgdGFiIGlzIHNob3duLlxuICAgIHRoaXMucmVnaXN0ZXJJbnRlcnZhbCgodGhpcy50aW1lciA9IHdpbmRvdy5zZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHRoaXMucmVsb2FkKCksIDMwXzAwMCkpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAud29ya3NwYWNlLm9uKCdhY3RpdmUtbGVhZi1jaGFuZ2UnLCAobCkgPT4gbCA9PT0gdGhpcy5sZWFmICYmIHZvaWQgdGhpcy5yZWxvYWQoKSkpO1xuICB9XG5cbiAgb25SZXNpemUoKTogdm9pZCB7XG4gICAgLy8gUGFydHMgbGF5IHRoZW1zZWx2ZXMgb3V0IGZyb20gdGhlIHZpZXcncyB3aWR0aDsgbm90aGluZyB0byByZWRyYXcuXG4gIH1cblxuICBhc3luYyByZWxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHIgPSBhd2FpdCB0aGlzLmhvc3Quc3RvcmUoKS5sb2FkKCk7XG4gICAgICBjb25zdCBsID0gYXdhaXQgbG9hZExlYXJuKHRoaXMuaG9zdC5zdG9yZSgpLCB0aGlzLnByb2ZpbGVzKCksIHIuY29uZmlnKTtcbiAgICAgIGNvbnN0IHNpZyA9IChtOiBNYXA8c3RyaW5nLCBMZWFybkluZm8+KSA9PiBbLi4ubV0ubWFwKChbZCwgaV0pID0+IGAke2R9OiR7aS5waGFzZX06JHtpLnByb2dyZXNzPy5jb3VudCA/PyAwfToke2kucHJvZmlsZT8uZmllbGRzLm1hcCgoZikgPT4gK2YuZW5hYmxlZCkuam9pbignJykgPz8gJyd9YCkuam9pbignfCcpO1xuICAgICAgY29uc3Qgc2FtZSA9IHRoaXMubG9hZGVkICYmIHIuZXZlbnRzLmxlbmd0aCA9PT0gdGhpcy5ldmVudHMubGVuZ3RoICYmIGwuY29uZmlnLnVwZGF0ZWQgPT09IHRoaXMuY29uZmlnLnVwZGF0ZWQgJiYgbC5jb25maWcucGF1c2VkID09PSB0aGlzLmNvbmZpZy5wYXVzZWQgJiYgc2lnKGwuaW5mbykgPT09IHNpZyh0aGlzLmxlYXJuKTtcbiAgICAgIHRoaXMuZXZlbnRzID0gci5ldmVudHM7XG4gICAgICB0aGlzLmNvbmZpZyA9IGwuY29uZmlnO1xuICAgICAgdGhpcy5sZWFybiA9IGwuaW5mbztcbiAgICAgIHRoaXMuaGFzRGF0YSA9IHIuaGFzRGF0YTtcbiAgICAgIHRoaXMubG9hZGVkID0gdHJ1ZTtcbiAgICAgIGlmICghc2FtZSkgdGhpcy5kcmF3KCk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgdWkubm90aWNlKGBDb3VsZCBub3QgcmVhZCBXZWJzaXRlIFVzYWdlOiAke2UgaW5zdGFuY2VvZiBFcnJvciA/IGUubWVzc2FnZSA6IFN0cmluZyhlKX1gLCB7IGtpbmQ6ICdlcnJvcicgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBwcm9maWxlcygpOiBQcm9maWxlU3RvcmUge1xuICAgIHJldHVybiBuZXcgUHJvZmlsZVN0b3JlKHRoaXMuaG9zdC5mcygpKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgc2F2ZUNvbmZpZyhwYXRjaDogUGFydGlhbDxVc2FnZUNvbmZpZz4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbmZpZyA9IGF3YWl0IHRoaXMuaG9zdC5zdG9yZSgpLnNhdmVDb25maWcoeyAuLi50aGlzLmNvbmZpZywgLi4ucGF0Y2ggfSk7XG4gIH1cblxuICAvKiogQXNrcyB0aGUgZXh0ZW5zaW9uIHRvIGhhbmQgb3ZlciB3aGF0IGl0IGhhcyBhbmQgcmV2aWV3IGl0LiAqL1xuICBhc3luYyBzdG9wTGVhcm5pbmcoZG9tYWluOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCB0aGlzLnNhdmVDb25maWcoeyBsZWFyblN0b3A6IFsuLi5uZXcgU2V0KFsuLi50aGlzLmNvbmZpZy5sZWFyblN0b3AsIGRvbWFpbl0pXSB9KTtcbiAgICB1aS5ub3RpY2UoJ1N0b3BwaW5nLiBUaGUgZXh0ZW5zaW9uIGhhbmRzIHRoZSBzYW1wbGVzIG92ZXIgd2l0aGluIGEgbWludXRlLicpO1xuICB9XG5cbiAgLyoqIERpc2NhcmRzIHNhbXBsZXMgb3IgYSBwcm9maWxlIGFuZCB0YWtlcyB0aGUgc2l0ZSBvZmYgdGhlIGxlYXJuIGxpc3QuICovXG4gIGFzeW5jIGRpc2NhcmRMZWFybmluZyhkb21haW46IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IG9rID0gYXdhaXQgdWkuY29uZmlybSh0aGlzLmFwcCwgeyB0aXRsZTogYERpc2NhcmQgbGVhcm5pbmcgZm9yICR7ZG9tYWlufWAsIG1lc3NhZ2U6ICdEZWxldGUgdGhlIHNhbXBsZXMgb3IgdGhlIGxlYXJuZWQgcHJvZmlsZSBmb3IgdGhpcyBzaXRlPyBOb3RoaW5nIGlzIHJlY29yZGVkIGZvciBpdCBhZnRlcndhcmRzLicsIGFjdGlvbjogJ0Rpc2NhcmQnLCBkYW5nZXI6IHRydWUgfSk7XG4gICAgaWYgKCFvaykgcmV0dXJuO1xuICAgIGF3YWl0IHRoaXMuc2F2ZUNvbmZpZyh7IGxlYXJuU2l0ZXM6IHRoaXMuY29uZmlnLmxlYXJuU2l0ZXMuZmlsdGVyKChkKSA9PiBkICE9PSBkb21haW4pLCBsZWFyblN0b3A6IHRoaXMuY29uZmlnLmxlYXJuU3RvcC5maWx0ZXIoKGQpID0+IGQgIT09IGRvbWFpbikgfSk7XG4gICAgYXdhaXQgdGhpcy5wcm9maWxlcygpLmRpc2NhcmQoZG9tYWluKTtcbiAgICBhd2FpdCB0aGlzLnJlbG9hZCgpO1xuICAgIHRoaXMuZ28oeyBwYWdlOiAnb3ZlcnZpZXcnIH0pO1xuICB9XG5cbiAgYXN5bmMgdG9nZ2xlRmllbGQoZG9tYWluOiBzdHJpbmcsIGtleTogc3RyaW5nLCBlbmFibGVkOiBib29sZWFuKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgYXdhaXQgdGhpcy5wcm9maWxlcygpLnRvZ2dsZShkb21haW4sIGtleSwgZW5hYmxlZCk7XG4gICAgYXdhaXQgdGhpcy5yZWxvYWQoKTtcbiAgfVxuXG4gIGFzeW5jIHN0YXJ0UmVjb3JkaW5nKGRvbWFpbjogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgYXdhaXQgdGhpcy5wcm9maWxlcygpLnN0YXJ0KGRvbWFpbik7XG4gICAgYXdhaXQgdGhpcy5yZWxvYWQoKTtcbiAgICB0aGlzLmdvKHsgcGFnZTogJ3NpdGUnLCBkb21haW4gfSk7XG4gIH1cblxuICAvKiogRGVsZXRlcyB0aGUgcHJvZmlsZSBhbmQgc3RhcnRzIHNhbXBsaW5nIGFnYWluLiAqL1xuICBhc3luYyByZWxlYXJuKGRvbWFpbjogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3Qgb2sgPSBhd2FpdCB1aS5jb25maXJtKHRoaXMuYXBwLCB7IHRpdGxlOiBgUmVsZWFybiAke2RvbWFpbn1gLCBtZXNzYWdlOiAnRGVsZXRlIHRoZSBsZWFybmVkIHByb2ZpbGUgYW5kIGNvbGxlY3Qgc2FtcGxlcyBhZ2Fpbj8gUmVjb3JkZWQgcGFnZXMgYXJlIGtlcHQuJywgYWN0aW9uOiAnUmVsZWFybicgfSk7XG4gICAgaWYgKCFvaykgcmV0dXJuO1xuICAgIGF3YWl0IHRoaXMucHJvZmlsZXMoKS5kaXNjYXJkKGRvbWFpbik7XG4gICAgYXdhaXQgdGhpcy5zYXZlQ29uZmlnKHsgbGVhcm5TaXRlczogWy4uLm5ldyBTZXQoWy4uLnRoaXMuY29uZmlnLmxlYXJuU2l0ZXMsIGRvbWFpbl0pXSwgbGVhcm5TdG9wOiB0aGlzLmNvbmZpZy5sZWFyblN0b3AuZmlsdGVyKChkKSA9PiBkICE9PSBkb21haW4pIH0pO1xuICAgIGF3YWl0IHRoaXMucmVsb2FkKCk7XG4gICAgdGhpcy5nbyh7IHBhZ2U6ICdsZWFybicsIGRvbWFpbiB9KTtcbiAgfVxuXG4gIGFzeW5jIGRlbGV0ZVByb2ZpbGUoZG9tYWluOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBvayA9IGF3YWl0IHVpLmNvbmZpcm0odGhpcy5hcHAsIHsgdGl0bGU6IGBEZWxldGUgJHtkb21haW59IHByb2ZpbGVgLCBtZXNzYWdlOiAnU3RvcCByZWNvcmRpbmcgcGFnZXMgZm9yIHRoaXMgc2l0ZSBhbmQgZGVsZXRlIGl0cyBsZWFybmVkIHByb2ZpbGU/IFJlY29yZGVkIHBhZ2VzIGFyZSBrZXB0LicsIGFjdGlvbjogJ0RlbGV0ZScsIGRhbmdlcjogdHJ1ZSB9KTtcbiAgICBpZiAoIW9rKSByZXR1cm47XG4gICAgYXdhaXQgdGhpcy5wcm9maWxlcygpLmRpc2NhcmQoZG9tYWluKTtcbiAgICBhd2FpdCB0aGlzLnJlbG9hZCgpO1xuICB9XG5cbiAgZ28oc3RhdGU6IHsgcGFnZTogUGFnZTsgZG9tYWluPzogc3RyaW5nIH0pOiB2b2lkIHtcbiAgICB2b2lkIHRoaXMubGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1RZUEUsIHN0YXRlIH0pO1xuICB9XG5cbiAgc2V0RmlsdGVycyhuZXh0OiBQYXJ0aWFsPEZpbHRlcnM+KTogdm9pZCB7XG4gICAgdGhpcy5maWx0ZXJzID0geyAuLi50aGlzLmZpbHRlcnMsIC4uLm5leHQgfTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgfVxuXG4gIGFzeW5jIHRvZ2dsZVBhdXNlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuY29uZmlnID0gYXdhaXQgdGhpcy5ob3N0LnN0b3JlKCkuc2F2ZUNvbmZpZyh7IC4uLnRoaXMuY29uZmlnLCBwYXVzZWQ6ICF0aGlzLmNvbmZpZy5wYXVzZWQgfSk7XG4gICAgdGhpcy5kcmF3KCk7XG4gIH1cblxuICBvcGVuU2V0dGluZ3MoKTogdm9pZCB7XG4gICAgdGhpcy5ob3N0Lm9wZW5TZXR0aW5ncygpO1xuICB9XG5cbiAgYXN5bmMgZGVsZXRlU2l0ZShkb21haW46IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IG9rID0gYXdhaXQgdWkuY29uZmlybSh0aGlzLmFwcCwgeyB0aXRsZTogYERlbGV0ZSAke2RvbWFpbn0gZGF0YWAsIG1lc3NhZ2U6IGBEZWxldGUgZXZlcnl0aGluZyByZWNvcmRlZCBmb3IgJHtkb21haW59PyBUaGlzIHJlbW92ZXMgaXQgZnJvbSB0aGUgZmlsZXMgaW4gdGhlIFdlYnNpdGUgVXNhZ2UgZm9sZGVyIGFuZCBjYW5ub3QgYmUgdW5kb25lLmAsIGFjdGlvbjogJ0RlbGV0ZScsIGRhbmdlcjogdHJ1ZSB9KTtcbiAgICBpZiAoIW9rKSByZXR1cm47XG4gICAgYXdhaXQgdGhpcy5ob3N0LnN0b3JlKCkuZGVsZXRlU2l0ZShkb21haW4pO1xuICAgIGF3YWl0IHRoaXMucmVsb2FkKCk7XG4gICAgdGhpcy5nbyh7IHBhZ2U6ICdvdmVydmlldycgfSk7XG4gIH1cblxuICBleHBvcnRSZXZpZXcoZG9tYWluOiBzdHJpbmcgfCBudWxsKTogdm9pZCB7XG4gICAgdm9pZCB0aGlzLmhvc3QuZXhwb3J0UmV2aWV3KHRoaXMuZXZlbnRzLCBkb21haW4sIHRoaXMuZmlsdGVycyk7XG4gIH1cblxuICAvKiogVGhlIGxlYXJuIHBhZ2VzIGRyYXcgYnkgdGhlIHNpdGUncyByZWFsIHBoYXNlLCBzbyBhIHN0YWxlIGhpc3RvcnkgZW50cnkgc3RpbGwgc2hvd3MgdGhlIHJpZ2h0IHNjcmVlbi4gKi9cbiAgcHJpdmF0ZSBkcmF3TGVhcm4oZWw6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgY29uc3QgaW5mbyA9IHRoaXMubGVhcm4uZ2V0KHRoaXMuZG9tYWluKTtcbiAgICBpZiAoIWluZm8pIGRyYXdPdmVydmlldyhlbCwgdGhpcywgdGhpcy5oYXNEYXRhKTtcbiAgICBlbHNlIGlmIChpbmZvLnBoYXNlID09PSAnbGVhcm5pbmcnKSBkcmF3TGVhcm5pbmcoZWwsIHRoaXMsIHRoaXMuZG9tYWluLCBpbmZvKTtcbiAgICBlbHNlIGlmIChpbmZvLnBoYXNlID09PSAncmV2aWV3JyAmJiBpbmZvLnByb2ZpbGUpIGRyYXdSZXZpZXcoZWwsIHRoaXMsIHRoaXMuZG9tYWluLCBpbmZvLnByb2ZpbGUpO1xuICAgIGVsc2UgZHJhd1NpdGUoZWwsIHRoaXMsIHRoaXMuZG9tYWluKTtcbiAgfVxuXG4gIC8qKiBEcmF3cyB0aGUgY3VycmVudCBwYWdlLCBrZWVwaW5nIHRoZSBzY3JvbGwgcG9zaXRpb24uICovXG4gIHByaXZhdGUgZHJhdygpOiB2b2lkIHtcbiAgICBjb25zdCBzY3JvbGxlciA9IHRoaXMuY29udGVudEVsO1xuICAgIGNvbnN0IHRvcCA9IHNjcm9sbGVyLnNjcm9sbFRvcDtcbiAgICBzY3JvbGxlci5lbXB0eSgpO1xuICAgIGlmICghdGhpcy5sb2FkZWQpIHVpLmxvYWRpbmdTdGF0ZShzY3JvbGxlcik7XG4gICAgZWxzZSBpZiAodGhpcy5wYWdlID09PSAnc2l0ZScgJiYgdGhpcy5kb21haW4pIGRyYXdTaXRlKHNjcm9sbGVyLCB0aGlzLCB0aGlzLmRvbWFpbik7XG4gICAgZWxzZSBpZiAodGhpcy5wYWdlID09PSAnaW5zaWdodHMnKSBkcmF3SW5zaWdodHMoc2Nyb2xsZXIsIHRoaXMpO1xuICAgIGVsc2UgaWYgKCh0aGlzLnBhZ2UgPT09ICdsZWFybicgfHwgdGhpcy5wYWdlID09PSAncmV2aWV3JykgJiYgdGhpcy5kb21haW4pIHRoaXMuZHJhd0xlYXJuKHNjcm9sbGVyKTtcbiAgICBlbHNlIGRyYXdPdmVydmlldyhzY3JvbGxlciwgdGhpcywgdGhpcy5oYXNEYXRhKTtcbiAgICBzY3JvbGxlci5zY3JvbGxUb3AgPSB0b3A7XG4gIH1cbn1cbiIsICIvLyBEcmF3cyB0aGUgdGhyZWUgcGFnZXMgb2YgdGhlIHZpZXc6IG92ZXJ2aWV3LCBvbmUgc2l0ZSwgYW5kIGluc2lnaHRzLiBFYWNoIHRha2VzIHBsYWluIGRhdGEgYW5kIGEgc21hbGwgaG9zdC5cbmltcG9ydCB7IHVpLCB0eXBlIE1lbnVJdGVtU3BlYyB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IG1hdGNoZXNTaXRlLCB0eXBlIFBvc3RBY3Rpb24sIHR5cGUgSXRlbUV2ZW50LCB0eXBlIFBvc3RFdmVudCwgdHlwZSBVc2FnZUNvbmZpZywgdHlwZSBVc2FnZUV2ZW50IH0gZnJvbSAnQGhlbGVuaXRlL3VzYWdlLXNjaGVtYSc7XG5pbXBvcnQgdHlwZSB7IExlYXJuSW5mbyB9IGZyb20gJy4vbGVhcm4vaW5mbyc7XG5pbXBvcnQgeyBmaWx0ZXJQb3N0cywgZm9ybWF0RHVyYXRpb24sIGluc2lnaHRzLCByYW5nZVN0YXJ0LCBzdWJzT2YsIHN1bW1hcml6ZVNpdGVzLCB0eXBlIEFjdGlvbkZpbHRlciwgdHlwZSBGaWx0ZXJzLCB0eXBlIFJhbmdlS2V5IH0gZnJvbSAnLi9hZ2dyZWdhdGUnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFBhZ2VIb3N0IHtcbiAgdG9kYXk6IHN0cmluZztcbiAgbGVhcm46IE1hcDxzdHJpbmcsIExlYXJuSW5mbz47XG4gIGV2ZW50czogVXNhZ2VFdmVudFtdO1xuICBjb25maWc6IFVzYWdlQ29uZmlnO1xuICBmaWx0ZXJzOiBGaWx0ZXJzO1xuICBzZXRGaWx0ZXJzKG5leHQ6IFBhcnRpYWw8RmlsdGVycz4pOiB2b2lkO1xuICBnbyhzdGF0ZTogeyBwYWdlOiAnb3ZlcnZpZXcnIHwgJ3NpdGUnIHwgJ2luc2lnaHRzJyB8ICdsZWFybicgfCAncmV2aWV3JzsgZG9tYWluPzogc3RyaW5nIH0pOiB2b2lkO1xuICByZWxlYXJuKGRvbWFpbjogc3RyaW5nKTogdm9pZDtcbiAgZGVsZXRlUHJvZmlsZShkb21haW46IHN0cmluZyk6IHZvaWQ7XG4gIHRvZ2dsZVBhdXNlKCk6IHZvaWQ7XG4gIG9wZW5TZXR0aW5ncygpOiB2b2lkO1xuICBkZWxldGVTaXRlKGRvbWFpbjogc3RyaW5nKTogdm9pZDtcbiAgZXhwb3J0UmV2aWV3KGRvbWFpbjogc3RyaW5nIHwgbnVsbCk6IHZvaWQ7XG59XG5cbmNvbnN0IFJBTkdFUzogeyB2YWx1ZTogUmFuZ2VLZXk7IHRleHQ6IHN0cmluZyB9W10gPSBbXG4gIHsgdmFsdWU6ICd0b2RheScsIHRleHQ6ICdUb2RheScgfSxcbiAgeyB2YWx1ZTogJzdkJywgdGV4dDogJzcgZGF5cycgfSxcbiAgeyB2YWx1ZTogJzMwZCcsIHRleHQ6ICczMCBkYXlzJyB9LFxuXTtcbmNvbnN0IElOU0lHSFRfUkFOR0VTOiB7IHZhbHVlOiBSYW5nZUtleTsgdGV4dDogc3RyaW5nIH1bXSA9IFsuLi5SQU5HRVMuc2xpY2UoMSksIHsgdmFsdWU6ICdxdWFydGVyJywgdGV4dDogJ1F1YXJ0ZXInIH0sIHsgdmFsdWU6ICd5ZWFyJywgdGV4dDogJ1llYXInIH0sIHsgdmFsdWU6ICdhbGwnLCB0ZXh0OiAnQWxsJyB9XTtcblxuY29uc3QgQUNUSU9OX0lDT046IFJlY29yZDxQb3N0QWN0aW9uLCB7IGljb246IHN0cmluZzsgbGFiZWw6IHN0cmluZyB9PiA9IHtcbiAgb3BlbjogeyBpY29uOiAnYXJyb3ctdXAtcmlnaHQnLCBsYWJlbDogJ09wZW5lZCcgfSxcbiAgdXB2b3RlOiB7IGljb246ICdhcnJvdy1iaWctdXAnLCBsYWJlbDogJ1Vwdm90ZWQnIH0sXG4gIGRvd252b3RlOiB7IGljb246ICdhcnJvdy1iaWctZG93bicsIGxhYmVsOiAnRG93bnZvdGVkJyB9LFxuICB1bnZvdGU6IHsgaWNvbjogJ3VuZG8tMicsIGxhYmVsOiAnUmVtb3ZlZCB0aGVpciB2b3RlJyB9LFxuICBzYXZlOiB7IGljb246ICdib29rbWFyaycsIGxhYmVsOiAnU2F2ZWQnIH0sXG4gIHVuc2F2ZTogeyBpY29uOiAnYm9va21hcmsteCcsIGxhYmVsOiAnUmVtb3ZlZCBmcm9tIHNhdmVkJyB9LFxuICBjb21tZW50OiB7IGljb246ICdtZXNzYWdlLXNxdWFyZScsIGxhYmVsOiAnQ29tbWVudGVkJyB9LFxuICBzaGFyZTogeyBpY29uOiAnc2hhcmUtMicsIGxhYmVsOiAnU2hhcmVkJyB9LFxuICBoaWRlOiB7IGljb246ICdleWUtb2ZmJywgbGFiZWw6ICdIaWQnIH0sXG59O1xuXG5jb25zdCBBQ1RJT05fRklMVEVSUzogeyB2YWx1ZTogQWN0aW9uRmlsdGVyOyB0ZXh0OiBzdHJpbmcgfVtdID0gW1xuICB7IHZhbHVlOiAnYWxsJywgdGV4dDogJ0FsbCBhY3Rpb25zJyB9LFxuICB7IHZhbHVlOiAnb3BlbicsIHRleHQ6ICdPcGVuZWQnIH0sXG4gIHsgdmFsdWU6ICdsaWtlZCcsIHRleHQ6ICdMaWtlZCcgfSxcbiAgeyB2YWx1ZTogJ2Rpc2xpa2VkJywgdGV4dDogJ0Rpc2xpa2VkJyB9LFxuICB7IHZhbHVlOiAnc2F2ZWQnLCB0ZXh0OiAnU2F2ZWQnIH0sXG5dO1xuXG5jb25zdCBjbG9jayA9ICh0czogbnVtYmVyKSA9PiBuZXcgRGF0ZSh0cykudG9Mb2NhbGVUaW1lU3RyaW5nKFtdLCB7IGhvdXI6ICcyLWRpZ2l0JywgbWludXRlOiAnMi1kaWdpdCcgfSk7XG5jb25zdCBkYXlMYWJlbCA9IChkYXk6IHN0cmluZywgdG9kYXk6IHN0cmluZykgPT4gKGRheSA9PT0gdG9kYXkgPyAnVG9kYXknIDogZGF5KTtcblxuLyoqIEEgdGl0bGUgcm93OiB0aGUgbmFtZSBvbiB0aGUgbGVmdCwgaWNvbiBidXR0b25zIG9uIHRoZSByaWdodC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBoZWFkZXIoZWw6IEhUTUxFbGVtZW50LCB0aXRsZTogc3RyaW5nLCBidXR0b25zOiB7IGljb246IHN0cmluZzsgbGFiZWw6IHN0cmluZzsgb25DbGljazogKCkgPT4gdm9pZCB9W10sIGJhZGdlPzogc3RyaW5nLCBtZW51PzogKCkgPT4gTWVudUl0ZW1TcGVjW10pOiB2b2lkIHtcbiAgY29uc3Qgcm93ID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAnd2Vic2l0ZS11c2FnZS1oZWFkZXInIH0pO1xuICBjb25zdCBuYW1lID0gcm93LmNyZWF0ZURpdih7IGNsczogJ3dlYnNpdGUtdXNhZ2UtdGl0bGUnIH0pO1xuICBuYW1lLmNyZWF0ZVNwYW4oeyB0ZXh0OiB0aXRsZSB9KTtcbiAgaWYgKGJhZGdlKSB1aS5iYWRnZShuYW1lLCBiYWRnZSwgJ2FjY2VudCcpO1xuICBjb25zdCBhY3Rpb25zID0gcm93LmNyZWF0ZURpdih7IGNsczogJ3dlYnNpdGUtdXNhZ2UtYWN0aW9ucycgfSk7XG4gIGZvciAoY29uc3QgYiBvZiBidXR0b25zKSB1aS5idXR0b24oYWN0aW9ucywgeyBpY29uOiBiLmljb24sIGxhYmVsOiBiLmxhYmVsLCB2YXJpYW50OiAnaWNvbicsIG9uQ2xpY2s6IGIub25DbGljayB9KTtcbiAgaWYgKG1lbnUpIHVpLm1vcmVCdXR0b24oYWN0aW9ucywgbWVudSwgJ01vcmUgYWN0aW9ucycpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZHJhd092ZXJ2aWV3KGVsOiBIVE1MRWxlbWVudCwgaDogUGFnZUhvc3QsIGhhc0RhdGE6IGJvb2xlYW4pOiB2b2lkIHtcbiAgaGVhZGVyKGVsLCAnV2Vic2l0ZSB1c2FnZScsIFtcbiAgICB7IGljb246ICdiYXItY2hhcnQtMycsIGxhYmVsOiAnSW5zaWdodHMnLCBvbkNsaWNrOiAoKSA9PiBoLmdvKHsgcGFnZTogJ2luc2lnaHRzJyB9KSB9LFxuICAgIHsgaWNvbjogaC5jb25maWcucGF1c2VkID8gJ3BsYXknIDogJ3BhdXNlJywgbGFiZWw6IGguY29uZmlnLnBhdXNlZCA/ICdSZXN1bWUgcmVjb3JkaW5nJyA6ICdQYXVzZSByZWNvcmRpbmcnLCBvbkNsaWNrOiBoLnRvZ2dsZVBhdXNlIH0sXG4gICAgeyBpY29uOiAnc2V0dGluZ3MnLCBsYWJlbDogJ1NldHRpbmdzJywgb25DbGljazogaC5vcGVuU2V0dGluZ3MgfSxcbiAgXSk7XG4gIGlmICghaGFzRGF0YSkge1xuICAgIGNvbnN0IGVtcHR5ID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAnd2Vic2l0ZS11c2FnZS1lbXB0eScgfSk7XG4gICAgdWkuZW1wdHlTdGF0ZShlbXB0eSwgJ05vIHVzYWdlIHJlY29yZGVkIHlldC4nKTtcbiAgICBlbXB0eS5jcmVhdGVEaXYoeyBjbHM6ICd3ZWJzaXRlLXVzYWdlLXN0ZXBzJywgdGV4dDogJzEuIEluc3RhbGwgdGhlIEhlbGVuaXRlIHVzYWdlIGV4dGVuc2lvbi4gMi4gSW4gaXRzIG9wdGlvbnMsIHBpY2sgdGhpcyB2YXVsdFxcJ3MgXHUyMDFDV2Vic2l0ZSBVc2FnZVx1MjAxRCBmb2xkZXIuJyB9KTtcbiAgICB1aS5idXR0b24oZW1wdHksIHsgdGV4dDogJ09wZW4gdGhlIGV4dGVuc2lvbiBzdGVwcycsIHZhcmlhbnQ6ICdwcmltYXJ5Jywgb25DbGljazogaC5vcGVuU2V0dGluZ3MgfSk7XG4gICAgcmV0dXJuO1xuICB9XG4gIGlmIChoLmNvbmZpZy5wYXVzZWQpIHVpLmNhbGxvdXQoZWwsIHsgdG9uZTogJ3dhcm5pbmcnLCB0ZXh0OiAnUmVjb3JkaW5nIGlzIHBhdXNlZC4gTm90aGluZyBuZXcgaXMgc2F2ZWQgdW50aWwgeW91IHJlc3VtZS4nIH0pO1xuICB1aS5zZWdtZW50ZWQ8UmFuZ2VLZXk+KGVsLCB7IGFyaWFMYWJlbDogJ1JhbmdlJywgdmFsdWU6IGguZmlsdGVycy5yYW5nZSwgb3B0aW9uczogUkFOR0VTLCBvbkNoYW5nZTogKHJhbmdlKSA9PiBoLnNldEZpbHRlcnMoeyByYW5nZSB9KSB9KTtcbiAgY29uc3Qgc2l0ZXMgPSBzdW1tYXJpemVTaXRlcyhoLmV2ZW50cywgaC5maWx0ZXJzLnJhbmdlLCBoLnRvZGF5KTtcbiAgY29uc3Qgc2VjcyA9IHNpdGVzLnJlZHVjZSgobiwgcykgPT4gbiArIHMuYWN0aXZlU2VjcywgMCk7XG4gIGNvbnN0IHBvc3RzID0gbmV3IFNldChmaWx0ZXJQb3N0cyhoLmV2ZW50cywgbnVsbCwgeyAuLi5oLmZpbHRlcnMsIHN1YjogJycsIGFjdGlvbjogJ2FsbCcgfSwgaC50b2RheSkubWFwKChlKSA9PiBlLmlkKSkuc2l6ZTtcbiAgdWkuc3RhdFRpbGVzKGVsLCBbXG4gICAgeyB2YWx1ZTogZm9ybWF0RHVyYXRpb24oc2VjcyksIGxhYmVsOiAnQWN0aXZlJyB9LFxuICAgIHsgdmFsdWU6IFN0cmluZyhzaXRlcy5sZW5ndGgpLCBsYWJlbDogJ1NpdGVzJyB9LFxuICAgIHsgdmFsdWU6IFN0cmluZyhwb3N0cyksIGxhYmVsOiAnUmVkZGl0IHBvc3RzJyB9LFxuICBdKTtcbiAgbGVhcm5Hcm91cChlbCwgaCk7XG4gIGNvbnN0IGdyb3VwID0gdWkubGlzdEdyb3VwKGVsLCB7IHRpdGxlOiAnU2l0ZXMnLCBjb3VudDogc2l0ZXMubGVuZ3RoIH0pO1xuICBpZiAoIXNpdGVzLmxlbmd0aCkgdWkuZW1wdHlTdGF0ZShncm91cC5ib2R5LCAnTm8gc2l0ZXMgaW4gdGhpcyByYW5nZS4nLCB7IHZhcmlhbnQ6ICdpbmxpbmUnIH0pO1xuICBmb3IgKGNvbnN0IHMgb2Ygc2l0ZXMpIHtcbiAgICB1aS5saXN0Um93KGdyb3VwLmJvZHksIHtcbiAgICAgIHRpdGxlOiBzLmRvbWFpbixcbiAgICAgIHN1YjogYCR7cy5kYXlzVXNlZH0gJHtzLmRheXNVc2VkID09PSAxID8gJ2RheScgOiAnZGF5cyd9JHtzLnBvc3RzID8gYCBcdTAwQjcgJHtzLnBvc3RzfSBwb3N0c2AgOiAnJ31gLFxuICAgICAgdGFnOiBzLmRhaWx5ID8gJ0RhaWx5JyA6IHVuZGVmaW5lZCxcbiAgICAgIG1ldGE6IGZvcm1hdER1cmF0aW9uKHMuYWN0aXZlU2VjcyksXG4gICAgICBvbkNsaWNrOiAoKSA9PiBoLmdvKHsgcGFnZTogJ3NpdGUnLCBkb21haW46IHMuZG9tYWluIH0pLFxuICAgIH0pO1xuICB9XG59XG5cbi8qKiBTaXRlcyBiZWluZyBsZWFybmVkIG9yIHdhaXRpbmcgZm9yIHJldmlldywgYWJvdmUgdGhlIGxpc3Qgb2Ygc2l0ZXMuICovXG5mdW5jdGlvbiBsZWFybkdyb3VwKGVsOiBIVE1MRWxlbWVudCwgaDogUGFnZUhvc3QpOiB2b2lkIHtcbiAgY29uc3Qgcm93cyA9IFsuLi5oLmxlYXJuLmVudHJpZXMoKV0uZmlsdGVyKChbLCBpXSkgPT4gaS5waGFzZSAhPT0gJ2FjdGl2ZScpO1xuICBpZiAoIXJvd3MubGVuZ3RoKSByZXR1cm47XG4gIGNvbnN0IGdyb3VwID0gdWkubGlzdEdyb3VwKGVsLCB7IHRpdGxlOiAnTGVhcm5pbmcnLCBjb3VudDogcm93cy5sZW5ndGggfSk7XG4gIGZvciAoY29uc3QgW2RvbWFpbiwgaV0gb2Ygcm93cykge1xuICAgIGNvbnN0IGxlYXJuaW5nID0gaS5waGFzZSA9PT0gJ2xlYXJuaW5nJztcbiAgICB1aS5saXN0Um93KGdyb3VwLmJvZHksIHtcbiAgICAgIHRpdGxlOiBkb21haW4sXG4gICAgICBzdWI6IGxlYXJuaW5nID8gYCR7aS5wcm9ncmVzcz8uY291bnQgPz8gMH0gb2YgMTAwIHNhbXBsZXNgIDogJ1JlYWR5IHRvIHJldmlldycsXG4gICAgICBzdGF0dXM6IHsgdGV4dDogbGVhcm5pbmcgPyAnTGVhcm5pbmcnIDogJ1JldmlldycsIHRvbmU6ICdhY2NlbnQnIH0sXG4gICAgICBjaGV2cm9uOiB0cnVlLFxuICAgICAgb25DbGljazogKCkgPT4gaC5nbyh7IHBhZ2U6IGxlYXJuaW5nID8gJ2xlYXJuJyA6ICdyZXZpZXcnLCBkb21haW4gfSksXG4gICAgfSk7XG4gIH1cbn1cblxuZnVuY3Rpb24gZmlsdGVyQ2hpcHMoZWw6IEhUTUxFbGVtZW50LCBoOiBQYWdlSG9zdCwgZG9tYWluOiBzdHJpbmcgfCBudWxsKTogdm9pZCB7XG4gIGNvbnN0IHJvdyA9IGVsLmNyZWF0ZURpdih7IGNsczogJ3dlYnNpdGUtdXNhZ2UtZmlsdGVycycgfSk7XG4gIHVpLmRyb3Bkb3duKHJvdywge1xuICAgIHZhbHVlOiBoLmZpbHRlcnMuYWN0aW9uLFxuICAgIG9wdGlvbnM6IEFDVElPTl9GSUxURVJTLFxuICAgIG9uQ2hhbmdlOiAodjogc3RyaW5nKSA9PiBoLnNldEZpbHRlcnMoeyBhY3Rpb246IHYgYXMgQWN0aW9uRmlsdGVyIH0pLFxuICB9KTtcbiAgY29uc3Qgc3VicyA9IHN1YnNPZihoLmV2ZW50cywgZG9tYWluKS5zbGljZSgwLCA0MCk7XG4gIGlmIChzdWJzLmxlbmd0aCkge1xuICAgIHVpLmRyb3Bkb3duKHJvdywge1xuICAgICAgdmFsdWU6IGguZmlsdGVycy5zdWIsXG4gICAgICBvcHRpb25zOiBbeyB2YWx1ZTogJycsIHRleHQ6ICdBbGwgc3VicmVkZGl0cycgfSwgLi4uc3Vicy5tYXAoKHMpID0+ICh7IHZhbHVlOiBzLCB0ZXh0OiBgci8ke3N9YCB9KSldLFxuICAgICAgb25DaGFuZ2U6ICh2OiBzdHJpbmcpID0+IGguc2V0RmlsdGVycyh7IHN1YjogdiB9KSxcbiAgICB9KTtcbiAgfVxufVxuXG5mdW5jdGlvbiBwb3N0Um93KGdyb3VwOiBIVE1MRWxlbWVudCwgZTogUG9zdEV2ZW50KTogdm9pZCB7XG4gIGNvbnN0IGEgPSBBQ1RJT05fSUNPTltlLmFjdGlvbl07XG4gIGNvbnN0IGJpdHMgPSBbZS5zdWIgJiYgYHIvJHtlLnN1Yn1gLCBlLmF1dGhvciAmJiBgdS8ke2UuYXV0aG9yfWAsIGUucHR5cGUgJiYgZS5wdHlwZSAhPT0gJ290aGVyJyAmJiBlLnB0eXBlLCBlLmxpbmtEb21haW4gJiYgYGxpbmsgJHtlLmxpbmtEb21haW59YCwgZS5zY29yZSAhPT0gdW5kZWZpbmVkICYmIGAke2Uuc2NvcmV9IHB0c2AsIGNsb2NrKGUudHMpXS5maWx0ZXIoQm9vbGVhbik7XG4gIHVpLmxpc3RSb3coZ3JvdXAsIHsgdGl0bGU6IGUudGl0bGUsIHN1YjogYml0cy5qb2luKCcgXHUwMEI3ICcpLCBpY29uOiBhLmljb24sIGljb25MYWJlbDogYS5sYWJlbCB9KTtcbn1cblxuLyoqIFBhZ2VzIGFuZCBjbGlja3MgcmVjb3JkZWQgb24gYSBsZWFybmVkIHNpdGU6IHRoZSB0aXRsZSBsaW5lLCB0aGVuIHRoZSBvdGhlciBlbmFibGVkIGZpZWxkcycgdmFsdWVzLiAqL1xuZnVuY3Rpb24gZHJhd0l0ZW1zKGVsOiBIVE1MRWxlbWVudCwgZXZlbnRzOiBVc2FnZUV2ZW50W10pOiB2b2lkIHtcbiAgY29uc3QgaXRlbXMgPSBldmVudHMuZmlsdGVyKChlKTogZSBpcyBJdGVtRXZlbnQgPT4gZS50ID09PSAnaXRlbScpLnNvcnQoKGEsIGIpID0+IGIudHMgLSBhLnRzKS5zbGljZSgwLCAxMDApO1xuICBpZiAoIWl0ZW1zLmxlbmd0aCkgcmV0dXJuO1xuICBjb25zdCBncm91cCA9IHVpLmxpc3RHcm91cChlbCwgeyB0aXRsZTogJ1BhZ2VzJywgY291bnQ6IGl0ZW1zLmxlbmd0aCB9KTtcbiAgZm9yIChjb25zdCBlIG9mIGl0ZW1zKSB7XG4gICAgY29uc3QgdGl0bGUgPSBlLmZpZWxkcy50aXRsZSA/PyBlLmZpZWxkcy5oMSA/PyBPYmplY3QudmFsdWVzKGUuZmllbGRzKVswXSA/PyBlLnBhdGg7XG4gICAgY29uc3QgcmVzdCA9IE9iamVjdC5lbnRyaWVzKGUuZmllbGRzKS5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB0aXRsZSkubWFwKChbLCB2XSkgPT4gdik7XG4gICAgdWkubGlzdFJvdyhncm91cC5ib2R5LCB7IHRpdGxlLCBzdWI6IFsuLi5yZXN0LCBjbG9jayhlLnRzKV0uam9pbignIFx1MDBCNyAnKSB9KTtcbiAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gZHJhd1NpdGUoZWw6IEhUTUxFbGVtZW50LCBoOiBQYWdlSG9zdCwgZG9tYWluOiBzdHJpbmcpOiB2b2lkIHtcbiAgY29uc3QgZGF5cyA9IG5ldyBTZXQoaC5ldmVudHMuZmlsdGVyKChlKSA9PiBtYXRjaGVzU2l0ZShlLmRvbWFpbiwgZG9tYWluKSkubWFwKChlKSA9PiBlLmRheSkpO1xuICBjb25zdCBkYWlseSA9IHN1bW1hcml6ZVNpdGVzKGguZXZlbnRzLCBoLmZpbHRlcnMucmFuZ2UsIGgudG9kYXkpLmZpbmQoKHMpID0+IHMuZG9tYWluID09PSBkb21haW4pPy5kYWlseTtcbiAgY29uc3QgbGVhcm5lZCA9IGgubGVhcm4uZ2V0KGRvbWFpbik/LnBoYXNlID09PSAnYWN0aXZlJztcbiAgaWYgKGxlYXJuZWQpIHtcbiAgICBoZWFkZXIoZWwsIGRvbWFpbiwgW3sgaWNvbjogJ3JlZnJlc2gtY3cnLCBsYWJlbDogJ1JlbGVhcm4gdGhpcyBzaXRlJywgb25DbGljazogKCkgPT4gaC5yZWxlYXJuKGRvbWFpbikgfV0sICdMZWFybmVkJywgKCkgPT4gW1xuICAgICAgeyB0aXRsZTogJ0RlbGV0ZSBwcm9maWxlJywgaWNvbjogJ3RyYXNoJywgb25DbGljazogKCkgPT4gaC5kZWxldGVQcm9maWxlKGRvbWFpbikgfSxcbiAgICAgIHsgdGl0bGU6IGBEZWxldGUgJHtkb21haW59IGRhdGFgLCBpY29uOiAndHJhc2gtMicsIGRhbmdlcjogdHJ1ZSwgb25DbGljazogKCkgPT4gaC5kZWxldGVTaXRlKGRvbWFpbikgfSxcbiAgICBdKTtcbiAgfSBlbHNlIGhlYWRlcihlbCwgZG9tYWluLCBbeyBpY29uOiAndHJhc2gtMicsIGxhYmVsOiBgRGVsZXRlICR7ZG9tYWlufSBkYXRhYCwgb25DbGljazogKCkgPT4gaC5kZWxldGVTaXRlKGRvbWFpbikgfV0sIGRhaWx5ID8gJ0RhaWx5JyA6IHVuZGVmaW5lZCk7XG4gIHVpLnNlZ21lbnRlZDxSYW5nZUtleT4oZWwsIHsgYXJpYUxhYmVsOiAnUmFuZ2UnLCB2YWx1ZTogaC5maWx0ZXJzLnJhbmdlLCBvcHRpb25zOiBSQU5HRVMsIG9uQ2hhbmdlOiAocmFuZ2UpID0+IGguc2V0RmlsdGVycyh7IHJhbmdlIH0pIH0pO1xuICBjb25zdCBmcm9tID0gcmFuZ2VTdGFydChoLmZpbHRlcnMucmFuZ2UsIGgudG9kYXkpO1xuICBjb25zdCBtaW5lID0gaC5ldmVudHMuZmlsdGVyKChlKSA9PiBtYXRjaGVzU2l0ZShlLmRvbWFpbiwgZG9tYWluKSAmJiBlLmRheSA+PSBmcm9tICYmIGUuZGF5IDw9IGgudG9kYXkpO1xuICBjb25zdCBzZWNzID0gbWluZS5yZWR1Y2UoKG4sIGUpID0+IG4gKyAoZS50ID09PSAndGltZScgPyBlLnNlY3MgOiAwKSwgMCk7XG4gIGNvbnN0IHBvc3RzID0gZmlsdGVyUG9zdHMoaC5ldmVudHMsIGRvbWFpbiwgeyAuLi5oLmZpbHRlcnMsIHN1YjogJycsIGFjdGlvbjogJ2FsbCcgfSwgaC50b2RheSk7XG4gIGlmICghcG9zdHMubGVuZ3RoKSB7XG4gICAgdWkuc3RhdFRpbGVzKGVsLCBbeyB2YWx1ZTogZm9ybWF0RHVyYXRpb24oc2VjcyksIGxhYmVsOiAnQWN0aXZlJyB9LCB7IHZhbHVlOiBTdHJpbmcobmV3IFNldChtaW5lLm1hcCgoZSkgPT4gZS5kYXkpKS5zaXplKSwgbGFiZWw6ICdEYXlzJyB9XSk7XG4gICAgY29uc3QgZ3JvdXAgPSB1aS5saXN0R3JvdXAoZWwsIHsgdGl0bGU6ICdEYXlzJywgY291bnQ6IG5ldyBTZXQobWluZS5tYXAoKGUpID0+IGUuZGF5KSkuc2l6ZSB9KTtcbiAgICBjb25zdCBwZXJEYXkgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuICAgIGZvciAoY29uc3QgZSBvZiBtaW5lKSBpZiAoZS50ID09PSAndGltZScpIHBlckRheS5zZXQoZS5kYXksIChwZXJEYXkuZ2V0KGUuZGF5KSA/PyAwKSArIGUuc2Vjcyk7XG4gICAgaWYgKCFwZXJEYXkuc2l6ZSkgdWkuZW1wdHlTdGF0ZShncm91cC5ib2R5LCBkYXlzLnNpemUgPyAnTm90aGluZyBpbiB0aGlzIHJhbmdlLicgOiAnTm8gdGltZSByZWNvcmRlZC4nLCB7IHZhcmlhbnQ6ICdpbmxpbmUnIH0pO1xuICAgIGZvciAoY29uc3QgW2RheSwgc10gb2YgWy4uLnBlckRheS5lbnRyaWVzKCldLnNvcnQoKGEsIGIpID0+IGJbMF0ubG9jYWxlQ29tcGFyZShhWzBdKSkpIHVpLmxpc3RSb3coZ3JvdXAuYm9keSwgeyB0aXRsZTogZGF5TGFiZWwoZGF5LCBoLnRvZGF5KSwgbWV0YTogZm9ybWF0RHVyYXRpb24ocykgfSk7XG4gICAgZHJhd0l0ZW1zKGVsLCBtaW5lKTtcbiAgICByZXR1cm47XG4gIH1cbiAgZmlsdGVyQ2hpcHMoZWwsIGgsIGRvbWFpbik7XG4gIGNvbnN0IGkgPSBpbnNpZ2h0cyhoLmV2ZW50cywgZG9tYWluLCB7IC4uLmguZmlsdGVycywgc3ViOiAnJywgYWN0aW9uOiAnYWxsJyB9LCBoLnRvZGF5KTtcbiAgdWkuc3RhdFRpbGVzKGVsLCBbXG4gICAgeyB2YWx1ZTogU3RyaW5nKGkub3BlbmVkKSwgbGFiZWw6ICdPcGVuZWQnIH0sXG4gICAgeyB2YWx1ZTogU3RyaW5nKGkubGlrZWQgKyBpLmRpc2xpa2VkKSwgbGFiZWw6ICdWb3RlcycgfSxcbiAgICB7IHZhbHVlOiBmb3JtYXREdXJhdGlvbihzZWNzKSwgbGFiZWw6ICdBY3RpdmUnIH0sXG4gIF0pO1xuICBjb25zdCBzaG93biA9IGZpbHRlclBvc3RzKGguZXZlbnRzLCBkb21haW4sIGguZmlsdGVycywgaC50b2RheSk7XG4gIGlmICghc2hvd24ubGVuZ3RoKSByZXR1cm4gdm9pZCB1aS5lbXB0eVN0YXRlKGVsLCAnTm8gcG9zdHMgbWF0Y2ggdGhlc2UgZmlsdGVycy4nLCB7IHZhcmlhbnQ6ICdpbmxpbmUnIH0pO1xuICBjb25zdCBieURheSA9IG5ldyBNYXA8c3RyaW5nLCBQb3N0RXZlbnRbXT4oKTtcbiAgZm9yIChjb25zdCBlIG9mIHNob3duKSAoYnlEYXkuZ2V0KGUuZGF5KSA/PyBieURheS5zZXQoZS5kYXksIFtdKS5nZXQoZS5kYXkpISkucHVzaChlKTtcbiAgZm9yIChjb25zdCBbZGF5LCByb3dzXSBvZiBbLi4uYnlEYXkuZW50cmllcygpXS5zb3J0KChhLCBiKSA9PiBiWzBdLmxvY2FsZUNvbXBhcmUoYVswXSkpKSB7XG4gICAgY29uc3QgZ3JvdXAgPSB1aS5saXN0R3JvdXAoZWwsIHsgdGl0bGU6IGRheUxhYmVsKGRheSwgaC50b2RheSksIGNvdW50OiByb3dzLmxlbmd0aCB9KTtcbiAgICBmb3IgKGNvbnN0IGUgb2Ygcm93cykgcG9zdFJvdyhncm91cC5ib2R5LCBlKTtcbiAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gZHJhd0luc2lnaHRzKGVsOiBIVE1MRWxlbWVudCwgaDogUGFnZUhvc3QpOiB2b2lkIHtcbiAgaGVhZGVyKGVsLCAnUmVkZGl0IGluc2lnaHRzJywgW3sgaWNvbjogJ2Rvd25sb2FkJywgbGFiZWw6ICdFeHBvcnQgeWVhciBpbiByZXZpZXcnLCBvbkNsaWNrOiAoKSA9PiBoLmV4cG9ydFJldmlldygncmVkZGl0LmNvbScpIH1dKTtcbiAgdWkuc2VnbWVudGVkPFJhbmdlS2V5PihlbCwgeyBhcmlhTGFiZWw6ICdSYW5nZScsIHZhbHVlOiBoLmZpbHRlcnMucmFuZ2UsIG9wdGlvbnM6IElOU0lHSFRfUkFOR0VTLCBvbkNoYW5nZTogKHJhbmdlKSA9PiBoLnNldEZpbHRlcnMoeyByYW5nZSB9KSB9KTtcbiAgY29uc3QgZiA9IHsgLi4uaC5maWx0ZXJzLCBzdWI6ICcnLCBhY3Rpb246ICdhbGwnIGFzIGNvbnN0IH07XG4gIGNvbnN0IGkgPSBpbnNpZ2h0cyhoLmV2ZW50cywgJ3JlZGRpdC5jb20nLCBmLCBoLnRvZGF5KTtcbiAgaWYgKCFpLm9wZW5lZCAmJiAhaS5saWtlZCAmJiAhaS5kaXNsaWtlZCkgcmV0dXJuIHZvaWQgdWkuZW1wdHlTdGF0ZShlbCwgJ05vIFJlZGRpdCBwb3N0cyBpbiB0aGlzIHJhbmdlLicpO1xuICB1aS5zdGF0VGlsZXMoZWwsIFtcbiAgICB7IHZhbHVlOiBpLm9wZW5lZC50b0xvY2FsZVN0cmluZygpLCBsYWJlbDogJ09wZW5lZCcgfSxcbiAgICB7IHZhbHVlOiBpLmxpa2VkLnRvTG9jYWxlU3RyaW5nKCksIGxhYmVsOiAnTGlrZWQnIH0sXG4gICAgeyB2YWx1ZTogaS5kaXNsaWtlZC50b0xvY2FsZVN0cmluZygpLCBsYWJlbDogJ0Rpc2xpa2VkJyB9LFxuICBdKTtcbiAgY29uc3QgbW9udGggPSAobTogc3RyaW5nKSA9PiBuZXcgRGF0ZShgJHttfS0wMVQwMDowMDowMGApLnRvTG9jYWxlU3RyaW5nKFtdLCB7IG1vbnRoOiAnc2hvcnQnLCB5ZWFyOiAnMi1kaWdpdCcgfSk7XG4gIGVsLmNyZWF0ZUVsKCdoNCcsIHsgdGV4dDogJ0xpa2VkIHBlciBtb250aCcgfSk7XG4gIHVpLmJhckNoYXJ0KGVsLCB7IGxhYmVsOiAnTGlrZWQgcGVyIG1vbnRoJywgYnVja2V0czogaS5saWtlZFBlck1vbnRoLm1hcCgoW20sIG5dKSA9PiAoeyBrZXk6IG0sIHZhbHVlOiBuLCB0aXRsZTogYCR7bW9udGgobSl9OiAke259YCB9KSkgfSk7XG4gIGNvbnN0IHJhbmtlZCA9ICh0aXRsZTogc3RyaW5nLCByb3dzOiBbc3RyaW5nLCBudW1iZXJdW10sIHByZWZpeDogc3RyaW5nKSA9PiB7XG4gICAgaWYgKCFyb3dzLmxlbmd0aCkgcmV0dXJuO1xuICAgIGVsLmNyZWF0ZUVsKCdoNCcsIHsgdGV4dDogdGl0bGUgfSk7XG4gICAgY29uc3QgbWF4ID0gcm93c1swXVsxXSB8fCAxO1xuICAgIGZvciAoY29uc3QgW25hbWUsIG5dIG9mIHJvd3MpIHVpLm1ldGVyKGVsLCB7IGxheW91dDogJ2lubGluZScsIGxhYmVsOiBgJHtwcmVmaXh9JHtuYW1lfWAsIHZhbHVlOiAobiAvIG1heCkgKiAxMDAsIHRleHQ6IFN0cmluZyhuKSwgdG9uZTogJ2FjY2VudCcgfSk7XG4gIH07XG4gIHJhbmtlZCgnVG9wIHN1YnJlZGRpdHMnLCBpLnRvcFN1YnMsICdyLycpO1xuICByYW5rZWQoJ1RvcCBsaW5rIGRvbWFpbnMnLCBpLnRvcERvbWFpbnMsICcnKTtcbn1cbiIsICIvLyBXaGF0IHRoZSB2aWV3IGtub3dzIGFib3V0IGVhY2ggbGVhcm5lZCBzaXRlOiBwaGFzZSwgcHJvZ3Jlc3MgYW5kIHByb2ZpbGUuIExvYWRpbmcgaXQgYWxzbyBzY29yZXMgYW55IGZpbmlzaGVkIHNhbXBsZXMgZmlsZS5cbmltcG9ydCB7IExFQVJOLCB0eXBlIExlYXJuUHJvZ3Jlc3MsIHR5cGUgUHJvZmlsZSwgdHlwZSBVc2FnZUNvbmZpZyB9IGZyb20gJ0BoZWxlbml0ZS91c2FnZS1zY2hlbWEnO1xuaW1wb3J0IHR5cGUgeyBVc2FnZVN0b3JlIH0gZnJvbSAnLi4vc3RvcmUnO1xuaW1wb3J0IHsgUHJvZmlsZVN0b3JlLCB0eXBlIExlYXJuUGhhc2UgfSBmcm9tICcuL3Byb2ZpbGUnO1xuXG5leHBvcnQgaW50ZXJmYWNlIExlYXJuSW5mbyB7XG4gIHBoYXNlOiBMZWFyblBoYXNlO1xuICBwcm9maWxlOiBQcm9maWxlIHwgbnVsbDtcbiAgcHJvZ3Jlc3M6IExlYXJuUHJvZ3Jlc3MgfCBudWxsO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIExlYXJuTG9hZCB7XG4gIGNvbmZpZzogVXNhZ2VDb25maWc7XG4gIGluZm86IE1hcDxzdHJpbmcsIExlYXJuSW5mbz47XG59XG5cbi8qKlxuICogU2NvcmVzIHNhbXBsZXMgdGhlIGV4dGVuc2lvbiBoYW5kZWQgb3ZlciAoYSBwcm9maWxlIGluIHJldmlldywgb3Igbm90aGluZyB3aGVuIHRoZXJlIHdlcmUgdG9vIGZldyksIHRha2VzIHRob3NlIHNpdGVzIG9mZlxuICogdGhlIGNvbmZpZydzIGxlYXJuIGxpc3RzLCBhbmQgcmV0dXJucyB0aGUgcGhhc2Ugb2YgZXZlcnkgc2l0ZSB0aGF0IGlzIGJlaW5nIGxlYXJuZWQgb3IgaGFzIGEgcHJvZmlsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRMZWFybihzdG9yZTogVXNhZ2VTdG9yZSwgcHJvZmlsZXM6IFByb2ZpbGVTdG9yZSwgY29uZmlnOiBVc2FnZUNvbmZpZyk6IFByb21pc2U8TGVhcm5Mb2FkPiB7XG4gIGxldCBjZmcgPSBjb25maWc7XG4gIGZvciAoY29uc3QgZG9tYWluIG9mIGNvbmZpZy5sZWFyblNpdGVzKSB7XG4gICAgaWYgKChhd2FpdCBwcm9maWxlcy5zY29yZVBlbmRpbmcoZG9tYWluKSkgPT09ICdub25lJykgY29udGludWU7XG4gICAgY2ZnID0geyAuLi5jZmcsIGxlYXJuU2l0ZXM6IGNmZy5sZWFyblNpdGVzLmZpbHRlcigoZCkgPT4gZCAhPT0gZG9tYWluKSwgbGVhcm5TdG9wOiBjZmcubGVhcm5TdG9wLmZpbHRlcigoZCkgPT4gZCAhPT0gZG9tYWluKSB9O1xuICB9XG4gIGlmIChjZmcgIT09IGNvbmZpZykgY2ZnID0gYXdhaXQgc3RvcmUuc2F2ZUNvbmZpZyhjZmcpO1xuICBjb25zdCBpbmZvID0gbmV3IE1hcDxzdHJpbmcsIExlYXJuSW5mbz4oKTtcbiAgZm9yIChjb25zdCBwIG9mIGF3YWl0IHByb2ZpbGVzLmFsbCgpKSBpbmZvLnNldChwLmRvbWFpbiwgeyBwaGFzZTogcC5zdGF0dXMsIHByb2ZpbGU6IHAsIHByb2dyZXNzOiBudWxsIH0pO1xuICBmb3IgKGNvbnN0IGRvbWFpbiBvZiBjZmcubGVhcm5TaXRlcykgaWYgKCFpbmZvLmhhcyhkb21haW4pKSBpbmZvLnNldChkb21haW4sIHsgcGhhc2U6ICdsZWFybmluZycsIHByb2ZpbGU6IG51bGwsIHByb2dyZXNzOiBhd2FpdCBwcm9maWxlcy5wcm9ncmVzcyhkb21haW4pIH0pO1xuICByZXR1cm4geyBjb25maWc6IGNmZywgaW5mbyB9O1xufVxuXG5leHBvcnQgY29uc3QgcGVyY2VudCA9IChuOiBudW1iZXIsIHRhcmdldDogbnVtYmVyID0gTEVBUk4uc2FtcGxlcyk6IG51bWJlciA9PiBNYXRoLm1pbigxMDAsIE1hdGgucm91bmQoKG4gLyB0YXJnZXQpICogMTAwKSk7XG4iLCAiLy8gVGhlIGxlYXJuaW5nIHNjcmVlbnM6IHByb2dyZXNzIHdoaWxlIHNhbXBsZXMgYXJlIGNvbGxlY3RlZCwgYW5kIHRoZSBwcm9maWxlIHJldmlldy4gUGxhaW4gZGF0YSBpbiwgdWkgcGFydHMgb3V0LlxuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBMRUFSTiwgdHlwZSBQcm9maWxlLCB0eXBlIFByb2ZpbGVGaWVsZCB9IGZyb20gJ0BoZWxlbml0ZS91c2FnZS1zY2hlbWEnO1xuaW1wb3J0IHR5cGUgeyBMZWFybkluZm8gfSBmcm9tICcuL2luZm8nO1xuaW1wb3J0IHsgcGVyY2VudCB9IGZyb20gJy4vaW5mbyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgTGVhcm5Ib3N0IHtcbiAgLyoqIERyYXdzIGEgdGl0bGUgcm93IHdpdGggaWNvbiBidXR0b25zIGF0IHRoZSByaWdodC4gKi9cbiAgaGVhZGVyKGVsOiBIVE1MRWxlbWVudCwgdGl0bGU6IHN0cmluZywgYnV0dG9uczogeyBpY29uOiBzdHJpbmc7IGxhYmVsOiBzdHJpbmc7IG9uQ2xpY2s6ICgpID0+IHZvaWQgfVtdLCBiYWRnZT86IHN0cmluZyk6IHZvaWQ7XG4gIHN0b3BMZWFybmluZyhkb21haW46IHN0cmluZyk6IHZvaWQ7XG4gIGRpc2NhcmRMZWFybmluZyhkb21haW46IHN0cmluZyk6IHZvaWQ7XG4gIHRvZ2dsZUZpZWxkKGRvbWFpbjogc3RyaW5nLCBrZXk6IHN0cmluZywgZW5hYmxlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHN0YXJ0UmVjb3JkaW5nKGRvbWFpbjogc3RyaW5nKTogdm9pZDtcbiAgcmVsZWFybihkb21haW46IHN0cmluZyk6IHZvaWQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBkcmF3TGVhcm5pbmcoZWw6IEhUTUxFbGVtZW50LCBoOiBMZWFybkhvc3QsIGRvbWFpbjogc3RyaW5nLCBpbmZvOiBMZWFybkluZm8pOiB2b2lkIHtcbiAgaC5oZWFkZXIoZWwsIGRvbWFpbiwgW1xuICAgIHsgaWNvbjogJ3BhdXNlJywgbGFiZWw6ICdTdG9wIGxlYXJuaW5nIGFuZCByZXZpZXcnLCBvbkNsaWNrOiAoKSA9PiBoLnN0b3BMZWFybmluZyhkb21haW4pIH0sXG4gICAgeyBpY29uOiAndHJhc2gnLCBsYWJlbDogJ0Rpc2NhcmQgc2FtcGxlcycsIG9uQ2xpY2s6ICgpID0+IGguZGlzY2FyZExlYXJuaW5nKGRvbWFpbikgfSxcbiAgXSwgJ0xlYXJuaW5nJyk7XG4gIGNvbnN0IG4gPSBpbmZvLnByb2dyZXNzPy5jb3VudCA/PyAwO1xuICBjb25zdCBib3ggPSBlbC5jcmVhdGVEaXYoeyBjbHM6ICd3ZWJzaXRlLXVzYWdlLWNhcmQnIH0pO1xuICBib3guY3JlYXRlRGl2KHsgdGV4dDogYENvbGxlY3Rpbmcgc2FtcGxlcy4gQXQgJHtMRUFSTi5zYW1wbGVzfSB0aGUgcGx1Z2luIHdvcmtzIG91dCB3aGF0IGlzIHVzZWZ1bCBhbmQgYXNrcyB5b3UgdG8gcmV2aWV3IGl0LmAgfSk7XG4gIHVpLm1ldGVyKGJveCwgeyBsYXlvdXQ6ICdzdGFja2VkJywgbGFiZWw6ICdTYW1wbGVzJywgdmFsdWU6IHBlcmNlbnQobiksIHRleHQ6IGAke259IG9mICR7TEVBUk4uc2FtcGxlc31gLCB0b25lOiAnYWNjZW50JyB9KTtcbiAgYm94LmNyZWF0ZURpdih7IGNsczogJ3dlYnNpdGUtdXNhZ2Utc3ViJywgdGV4dDogJ1NhbXBsZXMgc3RheSBpbiB0aGUgZXh0ZW5zaW9uIHVudGlsIGxlYXJuaW5nIGVuZHMuJyB9KTtcbiAgY29uc3Qgc2VlbiA9IGluZm8ucHJvZ3Jlc3MgPyBgU2VlbiBzbyBmYXI6ICR7aW5mby5wcm9ncmVzcy5wYWdlVHlwZXN9IHBhZ2UgdHlwZXMsICR7aW5mby5wcm9ncmVzcy5jbGlja1RhcmdldHN9IGNsaWNrIHRhcmdldHMuIGAgOiAnJztcbiAgZWwuY3JlYXRlRGl2KHsgY2xzOiAnd2Vic2l0ZS11c2FnZS1zdWInLCB0ZXh0OiBgJHtzZWVufU5ldmVyIHNhbXBsZWQ6IGZpZWxkIHZhbHVlcywgcGFzc3dvcmRzLCBjb29raWVzLCB0ZXh0IHlvdSB0eXBlLmAgfSk7XG59XG5cbmZ1bmN0aW9uIGZpZWxkUm93KHBhcmVudDogSFRNTEVsZW1lbnQsIGg6IExlYXJuSG9zdCwgZG9tYWluOiBzdHJpbmcsIGY6IFByb2ZpbGVGaWVsZCwgbG9ja2VkOiBib29sZWFuKTogdm9pZCB7XG4gIGNvbnN0IGRldGFpbCA9IGYua2luZCA9PT0gJ2NsaWNrJyA/IGAke2Yuc291cmNlfSBcdTAwQjcgJHtmLnRpbWVzID8/IDB9IHRpbWVzYCA6IGAke2Yuc291cmNlfSBcdTAwQjcgJHtNYXRoLnJvdW5kKGYuY292ZXJhZ2UgKiAxMDApfSVgO1xuICBuZXcgdWkuc2V0dGluZ3Mucm93KHBhcmVudCkuc2V0TmFtZShmLm5hbWUpLnNldERlc2MoZGV0YWlsKS5hZGRUb2dnbGUoKHQpID0+IHQuc2V0VmFsdWUoZi5lbmFibGVkKS5zZXREaXNhYmxlZChsb2NrZWQpLm9uQ2hhbmdlKCh2KSA9PiBoLnRvZ2dsZUZpZWxkKGRvbWFpbiwgZi5rZXksIHYpKSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBkcmF3UmV2aWV3KGVsOiBIVE1MRWxlbWVudCwgaDogTGVhcm5Ib3N0LCBkb21haW46IHN0cmluZywgcDogUHJvZmlsZSk6IHZvaWQge1xuICBjb25zdCBhY3RpdmUgPSBwLnN0YXR1cyA9PT0gJ2FjdGl2ZSc7XG4gIGguaGVhZGVyKGVsLCBkb21haW4sIFt7IGljb246ICd0cmFzaCcsIGxhYmVsOiAnRGlzY2FyZCBwcm9maWxlJywgb25DbGljazogKCkgPT4gaC5kaXNjYXJkTGVhcm5pbmcoZG9tYWluKSB9XSwgJ1JldmlldycpO1xuICBpZiAoIXAuZmllbGRzLmxlbmd0aCkge1xuICAgIGNvbnN0IGVtcHR5ID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAnd2Vic2l0ZS11c2FnZS1lbXB0eScgfSk7XG4gICAgdWkuZW1wdHlTdGF0ZShlbXB0eSwgJ05vdGhpbmcgdXNlZnVsIGZvdW5kLicpO1xuICAgIGVtcHR5LmNyZWF0ZURpdih7IGNsczogJ3dlYnNpdGUtdXNhZ2Utc3RlcHMnLCB0ZXh0OiAnRXZlcnkgZmllbGQgd2FzIGNvbnN0YW50LCBub2lzeSBvciBsb29rZWQgbGlrZSBhIHNlY3JldC4gTm90aGluZyB3YXMgcmVjb3JkZWQgZm9yIHRoaXMgc2l0ZS4nIH0pO1xuICAgIHVpLmJ1dHRvbihlbXB0eSwgeyB0ZXh0OiAnTGVhcm4gYWdhaW4nLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6ICgpID0+IGgucmVsZWFybihkb21haW4pIH0pO1xuICAgIHJldHVybjtcbiAgfVxuICBlbC5jcmVhdGVEaXYoeyBjbHM6ICd3ZWJzaXRlLXVzYWdlLXN1YicsIHRleHQ6IGBGcm9tICR7cC5zYW1wbGVzfSBzYW1wbGVzIHRoZSBwbHVnaW4ga2VwdCAke3AuZmllbGRzLmxlbmd0aH0gb2YgJHtwLmZpZWxkcy5sZW5ndGggKyBwLmRyb3BwZWQubGVuZ3RofSB0aGluZ3MuIFN3aXRjaCBvZmYgYW55dGhpbmcgeW91IGRvIG5vdCB3YW50IHJlY29yZGVkLmAgfSk7XG4gIGNvbnN0IGtlcHQgPSB1aS5saXN0R3JvdXAoZWwsIHsgdGl0bGU6ICdLZXB0JywgY291bnQ6IHAuZmllbGRzLmxlbmd0aCB9KTtcbiAgZm9yIChjb25zdCBmIG9mIHAuZmllbGRzKSBmaWVsZFJvdyhrZXB0LmJvZHksIGgsIGRvbWFpbiwgZiwgZmFsc2UpO1xuICBpZiAocC5kcm9wcGVkLmxlbmd0aCkge1xuICAgIGNvbnN0IGQgPSB1aS5kaXNjbG9zdXJlKGVsLCB7IHRpdGxlOiAnRHJvcHBlZCcsIHN1bW1hcnk6IFN0cmluZyhwLmRyb3BwZWQubGVuZ3RoKSB9KTtcbiAgICBmb3IgKGNvbnN0IGYgb2YgcC5kcm9wcGVkKSB1aS5saXN0Um93KGQuYm9keSwgeyB0aXRsZTogZi5uYW1lLCBtZXRhOiBmLnJlYXNvbiB9KTtcbiAgfVxuICBpZiAoIWFjdGl2ZSkge1xuICAgIGNvbnN0IGZvb3QgPSBlbC5jcmVhdGVEaXYoeyBjbHM6ICd3ZWJzaXRlLXVzYWdlLWZvb3QnIH0pO1xuICAgIHVpLmJ1dHRvbihmb290LCB7IHRleHQ6ICdTdGFydCByZWNvcmRpbmcnLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6ICgpID0+IGguc3RhcnRSZWNvcmRpbmcoZG9tYWluKSB9KTtcbiAgfVxufVxuIiwgIi8vIFRoZSBzY29yZXI6IHB1cmUgZnVuY3Rpb25zIGZyb20gc2FtcGxlcyB0byBhIHByb2ZpbGUuIE5vIG5ldHdvcmssIG5vIG1vZGVsLCBubyBjbG9jayBleGNlcHQgdGhlIGBub3dgIGl0IGlzIGdpdmVuLlxuLy8gUnVsZXMgKHRocmVzaG9sZHMgYXJlIGluIExFQVJOKToga2VlcCBhIGZpZWxkIHByZXNlbnQgaW4gZW5vdWdoIHNhbXBsZXMgb2YgaXRzIHBhZ2UgdHlwZSwgZHJvcCBjb25zdGFudHMsIG5vaXNlLCBzZWNyZXRzIGFuZFxuLy8gbG9uZyB0ZXh0OyBrZWVwIGEgY2xpY2sgdGFyZ2V0IHNlZW4gc2V2ZXJhbCB0aW1lcy4gVGhlIHJldmlldyBzaG93cyByZWFzb25zLCBuZXZlciBzYW1wbGVkIHZhbHVlcy5cbmltcG9ydCB7IExFQVJOLCBsb29rc05vaXN5LCBsb29rc1NlY3JldCwgc2VjdGlvbk9mLCB0eXBlIERyb3BwZWRGaWVsZCwgdHlwZSBQcm9maWxlLCB0eXBlIFByb2ZpbGVGaWVsZCwgdHlwZSBTYW1wbGUgfSBmcm9tICdAaGVsZW5pdGUvdXNhZ2Utc2NoZW1hJztcblxuY29uc3QgTkFNRVM6IFJlY29yZDxzdHJpbmcsIHsgbmFtZTogc3RyaW5nOyBzb3VyY2U6IHN0cmluZyB9PiA9IHtcbiAgdGl0bGU6IHsgbmFtZTogJ1BhZ2UgdGl0bGUnLCBzb3VyY2U6ICdQYWdlIHRpdGxlJyB9LFxuICBoMTogeyBuYW1lOiAnSGVhZGxpbmUnLCBzb3VyY2U6ICdoMScgfSxcbiAgaDI6IHsgbmFtZTogJ1N1YmhlYWRpbmcnLCBzb3VyY2U6ICdoMicgfSxcbiAgYXV0aG9yOiB7IG5hbWU6ICdCeWxpbmUnLCBzb3VyY2U6ICdhW3JlbD1hdXRob3JdJyB9LFxuICAnb2c6dHlwZSc6IHsgbmFtZTogJ1BhZ2Uga2luZCcsIHNvdXJjZTogJ29nOnR5cGUnIH0sXG4gICdsZDp0eXBlJzogeyBuYW1lOiAnU3RydWN0dXJlZCB0eXBlJywgc291cmNlOiAnSlNPTi1MRCBAdHlwZScgfSxcbiAgJ2xkOmhlYWRsaW5lJzogeyBuYW1lOiAnU3RydWN0dXJlZCBoZWFkbGluZScsIHNvdXJjZTogJ0pTT04tTEQgaGVhZGxpbmUnIH0sXG4gIHNlY3Rpb246IHsgbmFtZTogJ0FydGljbGUgc2VjdGlvbicsIHNvdXJjZTogJ1VSTCBwYXRoJyB9LFxufTtcbmNvbnN0IENPTlNFTlQgPSAvXFxiKGFjY2VwdHxhZ3JlZXxjb25zZW50fGNvb2tpZXM/fGRpc21pc3N8Z290IGl0fGNsb3NlfHJlamVjdHxkZWNsaW5lKVxcYi9pO1xuXG5jb25zdCBkZXNjcmliZSA9IChrZXk6IHN0cmluZykgPT4gTkFNRVNba2V5XSA/PyB7IG5hbWU6IGtleS5yZXBsYWNlKC9eW2Etel0rOi8sICcnKSwgc291cmNlOiBrZXkgfTtcblxuaW50ZXJmYWNlIENhbmRpZGF0ZSB7XG4gIC8qKiBWYWx1ZSBwZXIgc2FtcGxlIHRoYXQgaGFzIGl0LCBhbmQgdGhlIHBhZ2UgdHlwZSBvZiBlYWNoLiAqL1xuICB2YWx1ZXM6IHN0cmluZ1tdO1xuICB0eXBlczogc3RyaW5nW107XG59XG5cbmZ1bmN0aW9uIHBhZ2VDYW5kaWRhdGVzKHBhZ2VzOiBFeHRyYWN0PFNhbXBsZSwgeyBrOiAncGFnZScgfT5bXSk6IE1hcDxzdHJpbmcsIENhbmRpZGF0ZT4ge1xuICBjb25zdCBvdXQgPSBuZXcgTWFwPHN0cmluZywgQ2FuZGlkYXRlPigpO1xuICBjb25zdCBhZGQgPSAoa2V5OiBzdHJpbmcsIHZhbHVlOiBzdHJpbmcsIHR5cGU6IHN0cmluZykgPT4ge1xuICAgIGNvbnN0IGMgPSBvdXQuZ2V0KGtleSkgPz8geyB2YWx1ZXM6IFtdLCB0eXBlczogW10gfTtcbiAgICBjLnZhbHVlcy5wdXNoKHZhbHVlKTtcbiAgICBjLnR5cGVzLnB1c2godHlwZSk7XG4gICAgb3V0LnNldChrZXksIGMpO1xuICB9O1xuICBmb3IgKGNvbnN0IHMgb2YgcGFnZXMpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhzLmYpKSBhZGQoaywgdiwgcy5wKTtcbiAgICBjb25zdCBzZWMgPSBzZWN0aW9uT2Yocy5wKTtcbiAgICBpZiAoc2VjKSBhZGQoJ3NlY3Rpb24nLCBzZWMsIHMucCk7XG4gIH1cbiAgcmV0dXJuIG91dDtcbn1cblxuLyoqIENvdmVyYWdlIG9mIGEgZmllbGQ6IGl0cyBiZXN0IHNoYXJlIG9mIHRoZSBzYW1wbGVzIG9mIG9uZSBwYWdlIHR5cGUgKHR5cGVzIHdpdGggZmV3ZXIgdGhhbiAzIHNhbXBsZXMgYXJlIGlnbm9yZWQgd2hlbiBvdGhlcnMgZXhpc3QpLiAqL1xuZnVuY3Rpb24gY292ZXJhZ2VPZihjOiBDYW5kaWRhdGUsIHBlclR5cGU6IE1hcDxzdHJpbmcsIG51bWJlcj4pOiBudW1iZXIge1xuICBjb25zdCBoYXZlID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcbiAgZm9yIChjb25zdCB0IG9mIGMudHlwZXMpIGhhdmUuc2V0KHQsIChoYXZlLmdldCh0KSA/PyAwKSArIDEpO1xuICBjb25zdCBiaWcgPSBbLi4ucGVyVHlwZS5lbnRyaWVzKCldLmZpbHRlcigoWywgbl0pID0+IG4gPj0gMyk7XG4gIGNvbnN0IHBvb2wgPSBiaWcubGVuZ3RoID8gYmlnIDogWy4uLnBlclR5cGUuZW50cmllcygpXTtcbiAgcmV0dXJuIE1hdGgubWF4KDAsIC4uLnBvb2wubWFwKChbdCwgbl0pID0+IChoYXZlLmdldCh0KSA/PyAwKSAvIG4pKTtcbn1cblxuLyoqIFdoeSBhIGZpZWxkIGlzIG5vdCBrZXB0LCBvciBudWxsIHdoZW4gaXQgaXMuICovXG5leHBvcnQgZnVuY3Rpb24gZHJvcFJlYXNvbih2YWx1ZXM6IHN0cmluZ1tdLCBjb3ZlcmFnZTogbnVtYmVyKTogc3RyaW5nIHwgbnVsbCB7XG4gIGlmIChjb3ZlcmFnZSA8IExFQVJOLmNvdmVyYWdlKSByZXR1cm4gJ3JhcmUnO1xuICBpZiAodmFsdWVzLnNvbWUobG9va3NTZWNyZXQpKSByZXR1cm4gJ2xvb2tzIGxpa2UgYSBzZWNyZXQnO1xuICBjb25zdCBhdmcgPSB2YWx1ZXMucmVkdWNlKChuLCB2KSA9PiBuICsgdi5sZW5ndGgsIDApIC8gdmFsdWVzLmxlbmd0aDtcbiAgaWYgKGF2ZyA+IExFQVJOLm1heFZhbHVlKSByZXR1cm4gJ3RvbyBsb25nJztcbiAgaWYgKHZhbHVlcy5maWx0ZXIobG9va3NOb2lzeSkubGVuZ3RoIC8gdmFsdWVzLmxlbmd0aCA+IDAuNSkgcmV0dXJuICdjaGFuZ2VzIG9uIGV2ZXJ5IGxvYWQnO1xuICBpZiAobmV3IFNldCh2YWx1ZXMpLnNpemUgPT09IDEgJiYgdmFsdWVzLmxlbmd0aCA+PSBMRUFSTi5jb25zdGFudE1pbikgcmV0dXJuICdjb25zdGFudCBvbiBldmVyeSBwYWdlJztcbiAgcmV0dXJuIG51bGw7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBzY29yZVNhbXBsZXMoZG9tYWluOiBzdHJpbmcsIHNhbXBsZXM6IFNhbXBsZVtdLCBub3c6IG51bWJlcik6IFByb2ZpbGUge1xuICBjb25zdCBwYWdlcyA9IHNhbXBsZXMuZmlsdGVyKChzKTogcyBpcyBFeHRyYWN0PFNhbXBsZSwgeyBrOiAncGFnZScgfT4gPT4gcy5rID09PSAncGFnZScpO1xuICBjb25zdCBjbGlja3MgPSBzYW1wbGVzLmZpbHRlcigocyk6IHMgaXMgRXh0cmFjdDxTYW1wbGUsIHsgazogJ2NsaWNrJyB9PiA9PiBzLmsgPT09ICdjbGljaycpO1xuICBjb25zdCBwZXJUeXBlID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcbiAgZm9yIChjb25zdCBzIG9mIHBhZ2VzKSBwZXJUeXBlLnNldChzLnAsIChwZXJUeXBlLmdldChzLnApID8/IDApICsgMSk7XG4gIGNvbnN0IGZpZWxkczogUHJvZmlsZUZpZWxkW10gPSBbXTtcbiAgY29uc3QgZHJvcHBlZDogRHJvcHBlZEZpZWxkW10gPSBbXTtcblxuICBmb3IgKGNvbnN0IFtrZXksIGNdIG9mIHBhZ2VDYW5kaWRhdGVzKHBhZ2VzKSkge1xuICAgIGNvbnN0IGNvdmVyYWdlID0gY292ZXJhZ2VPZihjLCBwZXJUeXBlKTtcbiAgICBjb25zdCB7IG5hbWUsIHNvdXJjZSB9ID0gZGVzY3JpYmUoa2V5KTtcbiAgICBjb25zdCByZWFzb24gPSBkcm9wUmVhc29uKGMudmFsdWVzLCBjb3ZlcmFnZSk7XG4gICAgaWYgKHJlYXNvbikgZHJvcHBlZC5wdXNoKHsga2V5LCBuYW1lLCByZWFzb24gfSk7XG4gICAgZWxzZSBmaWVsZHMucHVzaCh7IGtleSwgbmFtZSwgc291cmNlLCBraW5kOiAnZmllbGQnLCBjb3ZlcmFnZTogTWF0aC5yb3VuZChjb3ZlcmFnZSAqIDEwMCkgLyAxMDAsIGVuYWJsZWQ6IHRydWUgfSk7XG4gIH1cblxuICBjb25zdCBzZWVuID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcbiAgZm9yIChjb25zdCBzIG9mIGNsaWNrcykgc2Vlbi5zZXQocy5sYWJlbCwgKHNlZW4uZ2V0KHMubGFiZWwpID8/IDApICsgMSk7XG4gIGZvciAoY29uc3QgW2xhYmVsLCB0aW1lc10gb2Ygc2Vlbikge1xuICAgIGNvbnN0IGtleSA9IGBjbGljazoke2xhYmVsfWA7XG4gICAgY29uc3QgbmFtZSA9IGAke2xhYmVsfSBidXR0b25gO1xuICAgIGNvbnN0IHJlYXNvbiA9IGxvb2tzU2VjcmV0KGxhYmVsKSA/ICdsb29rcyBsaWtlIGEgc2VjcmV0JyA6IGxvb2tzTm9pc3kobGFiZWwpID8gJ2NoYW5nZXMgb24gZXZlcnkgbG9hZCcgOiBDT05TRU5ULnRlc3QobGFiZWwpID8gJ2Jhbm5lciBvciBjb25zZW50IGNvbnRyb2wnIDogdGltZXMgPCBMRUFSTi5jbGlja01pbiA/ICdyYXJlJyA6IG51bGw7XG4gICAgaWYgKHJlYXNvbikgZHJvcHBlZC5wdXNoKHsga2V5LCBuYW1lLCByZWFzb24gfSk7XG4gICAgZWxzZSBmaWVsZHMucHVzaCh7IGtleSwgbmFtZSwgc291cmNlOiBgY2xpY2sgXHUyMDFDJHtsYWJlbH1cdTIwMURgLCBraW5kOiAnY2xpY2snLCBjb3ZlcmFnZTogMCwgdGltZXMsIGVuYWJsZWQ6IHRydWUgfSk7XG4gIH1cbiAgZmllbGRzLnNvcnQoKGEsIGIpID0+IE51bWJlcihhLmtpbmQgPT09ICdjbGljaycpIC0gTnVtYmVyKGIua2luZCA9PT0gJ2NsaWNrJykgfHwgYi5jb3ZlcmFnZSAtIGEuY292ZXJhZ2UgfHwgYS5rZXkubG9jYWxlQ29tcGFyZShiLmtleSkpO1xuICByZXR1cm4geyB2OiAxLCBkb21haW4sIHN0YXR1czogJ3JldmlldycsIHNhbXBsZXM6IHNhbXBsZXMubGVuZ3RoLCBjcmVhdGVkOiBub3csIGZpZWxkcywgZHJvcHBlZCB9O1xufVxuIiwgIi8vIFJlYWRzLCB3cml0ZXMgYW5kIHJlbW92ZXMgdGhlIGxlYXJuaW5nIGZpbGVzIGluIHRoZSB2YXVsdCBmb2xkZXIsIGFuZCB0dXJucyBhIHNhbXBsZXMgZmlsZSBpbnRvIGEgcHJvZmlsZS5cbmltcG9ydCB7IExFQVJOLCBMRUFSTklOR19GT0xERVIsIFBST0ZJTEVTX0ZPTERFUiwgVVNBR0VfRk9MREVSLCBwYXJzZVByb2ZpbGUsIHBhcnNlUHJvZ3Jlc3MsIHBhcnNlU2FtcGxlcywgcHJvZmlsZUZpbGVOYW1lLCBwcm9ncmVzc0ZpbGVOYW1lLCBzYW1wbGVzRmlsZU5hbWUsIHNlcmlhbGl6ZVByb2ZpbGUsIHR5cGUgTGVhcm5Qcm9ncmVzcywgdHlwZSBQcm9maWxlLCB0eXBlIFVzYWdlQ29uZmlnIH0gZnJvbSAnQGhlbGVuaXRlL3VzYWdlLXNjaGVtYSc7XG5pbXBvcnQgeyBzY29yZVNhbXBsZXMgfSBmcm9tICcuL3Njb3JlJztcbmltcG9ydCB0eXBlIHsgRmlsZUFkYXB0ZXIgfSBmcm9tICcuLi9zdG9yZSc7XG5cbmV4cG9ydCB0eXBlIExlYXJuUGhhc2UgPSAnbGVhcm5pbmcnIHwgJ3JldmlldycgfCAnYWN0aXZlJztcblxuZXhwb3J0IGNsYXNzIFByb2ZpbGVTdG9yZSB7XG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgZnM6IEZpbGVBZGFwdGVyLCBwcml2YXRlIGZvbGRlciA9IFVTQUdFX0ZPTERFUikge31cblxuICBwcml2YXRlIGxlYXJuID0gKG5hbWU6IHN0cmluZykgPT4gYCR7dGhpcy5mb2xkZXJ9LyR7TEVBUk5JTkdfRk9MREVSfS8ke25hbWV9YDtcbiAgcHJpdmF0ZSBwcm9mID0gKGRvbWFpbjogc3RyaW5nKSA9PiBgJHt0aGlzLmZvbGRlcn0vJHtQUk9GSUxFU19GT0xERVJ9LyR7cHJvZmlsZUZpbGVOYW1lKGRvbWFpbil9YDtcblxuICBwcml2YXRlIGFzeW5jIHJlYWRJZihwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZyB8IG51bGw+IHtcbiAgICByZXR1cm4gKGF3YWl0IHRoaXMuZnMuZXhpc3RzKHBhdGgpKSA/IHRoaXMuZnMucmVhZChwYXRoKSA6IG51bGw7XG4gIH1cbiAgcHJpdmF0ZSBhc3luYyByZW1vdmVJZihwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoYXdhaXQgdGhpcy5mcy5leGlzdHMocGF0aCkpIGF3YWl0IHRoaXMuZnMucmVtb3ZlKHBhdGgpO1xuICB9XG5cbiAgYXN5bmMgcHJvZmlsZShkb21haW46IHN0cmluZyk6IFByb21pc2U8UHJvZmlsZSB8IG51bGw+IHtcbiAgICByZXR1cm4gcGFyc2VQcm9maWxlKGF3YWl0IHRoaXMucmVhZElmKHRoaXMucHJvZihkb21haW4pKSk7XG4gIH1cbiAgYXN5bmMgcHJvZ3Jlc3MoZG9tYWluOiBzdHJpbmcpOiBQcm9taXNlPExlYXJuUHJvZ3Jlc3MgfCBudWxsPiB7XG4gICAgcmV0dXJuIHBhcnNlUHJvZ3Jlc3MoYXdhaXQgdGhpcy5yZWFkSWYodGhpcy5sZWFybihwcm9ncmVzc0ZpbGVOYW1lKGRvbWFpbikpKSk7XG4gIH1cblxuICBhc3luYyBzYXZlUHJvZmlsZShwOiBQcm9maWxlKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZGlyID0gYCR7dGhpcy5mb2xkZXJ9LyR7UFJPRklMRVNfRk9MREVSfWA7XG4gICAgaWYgKCEoYXdhaXQgdGhpcy5mcy5leGlzdHMoZGlyKSkpIGF3YWl0IHRoaXMuZnMubWtkaXIoZGlyKTtcbiAgICBhd2FpdCB0aGlzLmZzLndyaXRlKHRoaXMucHJvZihwLmRvbWFpbiksIHNlcmlhbGl6ZVByb2ZpbGUocCkpO1xuICB9XG5cbiAgLyoqIFN3aXRjaGVzIG9uZSBmaWVsZCBvZiBhIHByb2ZpbGUgb24gb3Igb2ZmLiAqL1xuICBhc3luYyB0b2dnbGUoZG9tYWluOiBzdHJpbmcsIGtleTogc3RyaW5nLCBlbmFibGVkOiBib29sZWFuKTogUHJvbWlzZTxQcm9maWxlIHwgbnVsbD4ge1xuICAgIGNvbnN0IHAgPSBhd2FpdCB0aGlzLnByb2ZpbGUoZG9tYWluKTtcbiAgICBpZiAoIXApIHJldHVybiBudWxsO1xuICAgIGNvbnN0IG5leHQgPSB7IC4uLnAsIGZpZWxkczogcC5maWVsZHMubWFwKChmKSA9PiAoZi5rZXkgPT09IGtleSA/IHsgLi4uZiwgZW5hYmxlZCB9IDogZikpIH07XG4gICAgYXdhaXQgdGhpcy5zYXZlUHJvZmlsZShuZXh0KTtcbiAgICByZXR1cm4gbmV4dDtcbiAgfVxuXG4gIGFzeW5jIHN0YXJ0KGRvbWFpbjogc3RyaW5nKTogUHJvbWlzZTxQcm9maWxlIHwgbnVsbD4ge1xuICAgIGNvbnN0IHAgPSBhd2FpdCB0aGlzLnByb2ZpbGUoZG9tYWluKTtcbiAgICBpZiAoIXApIHJldHVybiBudWxsO1xuICAgIGNvbnN0IG5leHQ6IFByb2ZpbGUgPSB7IC4uLnAsIHN0YXR1czogJ2FjdGl2ZScgfTtcbiAgICBhd2FpdCB0aGlzLnNhdmVQcm9maWxlKG5leHQpO1xuICAgIHJldHVybiBuZXh0O1xuICB9XG5cbiAgLyoqXG4gICAqIFNjb3JlcyBhIGZpbmlzaGVkIHNhbXBsZXMgZmlsZSBpbnRvIGEgcHJvZmlsZSBpbiByZXZpZXcsIHRoZW4gZGVsZXRlcyB0aGUgc2FtcGxlcyBhbmQgcHJvZ3Jlc3MgZmlsZXMuIGBzY29yZWRgIHdoZW4gYVxuICAgKiBwcm9maWxlIHdhcyB3cml0dGVuLCBgZGlzY2FyZGVkYCB3aGVuIHRoZXJlIHdlcmUgdG9vIGZldyBzYW1wbGVzIHRvIHJldmlldywgYG5vbmVgIHdoZW4gdGhlcmUgaXMgbm8gc2FtcGxlcyBmaWxlLlxuICAgKi9cbiAgYXN5bmMgc2NvcmVQZW5kaW5nKGRvbWFpbjogc3RyaW5nLCBub3cgPSBEYXRlLm5vdygpKTogUHJvbWlzZTwnc2NvcmVkJyB8ICdkaXNjYXJkZWQnIHwgJ25vbmUnPiB7XG4gICAgY29uc3QgcGF0aCA9IHRoaXMubGVhcm4oc2FtcGxlc0ZpbGVOYW1lKGRvbWFpbikpO1xuICAgIGNvbnN0IHJhdyA9IGF3YWl0IHRoaXMucmVhZElmKHBhdGgpO1xuICAgIGlmIChyYXcgPT09IG51bGwpIHJldHVybiAnbm9uZSc7XG4gICAgY29uc3QgZmlsZSA9IHBhcnNlU2FtcGxlcyhyYXcpO1xuICAgIGNvbnN0IGVub3VnaCA9ICEhZmlsZSAmJiBmaWxlLnNhbXBsZXMubGVuZ3RoID49IExFQVJOLm1pblNhbXBsZXM7XG4gICAgaWYgKGZpbGUgJiYgZW5vdWdoKSBhd2FpdCB0aGlzLnNhdmVQcm9maWxlKHNjb3JlU2FtcGxlcyhkb21haW4sIGZpbGUuc2FtcGxlcywgbm93KSk7XG4gICAgYXdhaXQgdGhpcy5yZW1vdmVJZihwYXRoKTtcbiAgICBhd2FpdCB0aGlzLnJlbW92ZUlmKHRoaXMubGVhcm4ocHJvZ3Jlc3NGaWxlTmFtZShkb21haW4pKSk7XG4gICAgcmV0dXJuIGVub3VnaCA/ICdzY29yZWQnIDogJ2Rpc2NhcmRlZCc7XG4gIH1cblxuICAvKiogRGVsZXRlcyB0aGUgcHJvZmlsZSwgcHJvZ3Jlc3MgYW5kIHNhbXBsZXMgZm9yIGEgc2l0ZS4gKi9cbiAgYXN5bmMgZGlzY2FyZChkb21haW46IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMucmVtb3ZlSWYodGhpcy5wcm9mKGRvbWFpbikpO1xuICAgIGF3YWl0IHRoaXMucmVtb3ZlSWYodGhpcy5sZWFybihzYW1wbGVzRmlsZU5hbWUoZG9tYWluKSkpO1xuICAgIGF3YWl0IHRoaXMucmVtb3ZlSWYodGhpcy5sZWFybihwcm9ncmVzc0ZpbGVOYW1lKGRvbWFpbikpKTtcbiAgfVxuXG4gIC8qKiBFdmVyeSBwcm9maWxlIGluIHRoZSBmb2xkZXIsIGJ5IGRvbWFpbi4gKi9cbiAgYXN5bmMgYWxsKCk6IFByb21pc2U8UHJvZmlsZVtdPiB7XG4gICAgY29uc3QgZGlyID0gYCR7dGhpcy5mb2xkZXJ9LyR7UFJPRklMRVNfRk9MREVSfWA7XG4gICAgaWYgKCEoYXdhaXQgdGhpcy5mcy5leGlzdHMoZGlyKSkpIHJldHVybiBbXTtcbiAgICBjb25zdCBvdXQ6IFByb2ZpbGVbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgZiBvZiAoYXdhaXQgdGhpcy5mcy5saXN0KGRpcikpLmZpbGVzKSB7XG4gICAgICBjb25zdCBwID0gcGFyc2VQcm9maWxlKGF3YWl0IHRoaXMuZnMucmVhZChmKSk7XG4gICAgICBpZiAocCkgb3V0LnB1c2gocCk7XG4gICAgfVxuICAgIHJldHVybiBvdXQ7XG4gIH1cblxuICAvKiogVGhlIHBoYXNlIG9mIGEgc2l0ZTogbGVhcm5pbmcgd2hpbGUgaXQgaXMgb24gdGhlIGNvbmZpZydzIGxlYXJuIGxpc3QsIGVsc2UgYnkgaXRzIHByb2ZpbGUuICovXG4gIGFzeW5jIHBoYXNlKGRvbWFpbjogc3RyaW5nLCBjb25maWc6IFVzYWdlQ29uZmlnKTogUHJvbWlzZTx7IHBoYXNlOiBMZWFyblBoYXNlOyBwcm9maWxlOiBQcm9maWxlIHwgbnVsbDsgcHJvZ3Jlc3M6IExlYXJuUHJvZ3Jlc3MgfCBudWxsIH0gfCBudWxsPiB7XG4gICAgY29uc3QgcHJvZmlsZSA9IGF3YWl0IHRoaXMucHJvZmlsZShkb21haW4pO1xuICAgIGlmIChjb25maWcubGVhcm5TaXRlcy5pbmNsdWRlcyhkb21haW4pICYmICFwcm9maWxlKSByZXR1cm4geyBwaGFzZTogJ2xlYXJuaW5nJywgcHJvZmlsZTogbnVsbCwgcHJvZ3Jlc3M6IGF3YWl0IHRoaXMucHJvZ3Jlc3MoZG9tYWluKSB9O1xuICAgIHJldHVybiBwcm9maWxlID8geyBwaGFzZTogcHJvZmlsZS5zdGF0dXMsIHByb2ZpbGUsIHByb2dyZXNzOiBudWxsIH0gOiBudWxsO1xuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFFQSxJQUFBQSxtQkFBMkM7QUFDM0MsSUFBQUMsbUJBQW1COzs7QUNDWixJQUFNLFFBQVE7QUFBQTtBQUFBLEVBRW5CLFNBQVM7QUFBQTtBQUFBLEVBRVQsWUFBWTtBQUFBO0FBQUEsRUFFWixVQUFVO0FBQUE7QUFBQSxFQUVWLGFBQWE7QUFBQTtBQUFBLEVBRWIsVUFBVTtBQUFBO0FBQUEsRUFFVixVQUFVO0FBQUE7QUFBQSxFQUVWLFVBQVU7QUFDWjtBQUVPLElBQU0sa0JBQWtCO0FBQ3hCLElBQU0sa0JBQWtCO0FBQ3hCLElBQU0sa0JBQWtCLENBQUMsV0FBMkIsR0FBRyxNQUFNO0FBQzdELElBQU0sbUJBQW1CLENBQUMsV0FBMkIsR0FBRyxNQUFNO0FBQzlELElBQU0sa0JBQWtCLENBQUMsV0FBMkIsR0FBRyxNQUFNO0FBRXBFLElBQU0sUUFBUTtBQUNkLElBQU0sTUFBTTtBQUNaLElBQU0sV0FBVztBQUNqQixJQUFNLE9BQU87QUFDYixJQUFNLE1BQU07QUFDWixJQUFNLFdBQVc7QUFHVixTQUFTLFlBQVksT0FBd0I7QUFDbEQsUUFBTSxJQUFJLE1BQU0sS0FBSztBQUNyQixNQUFJLENBQUMsRUFBRyxRQUFPO0FBQ2YsTUFBSSxNQUFNLEtBQUssQ0FBQyxLQUFLLElBQUksS0FBSyxDQUFDLEtBQUssU0FBUyxLQUFLLENBQUMsS0FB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
