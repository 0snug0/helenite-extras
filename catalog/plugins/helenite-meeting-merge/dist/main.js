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

// catalog/plugins/helenite-meeting-merge/src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => MeetingMergePlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian4 = require("obsidian");

// catalog/plugins/helenite-meeting-merge/src/command.ts
var COMMAND_TIMEOUT_MS = 12e4;
function runCommand(command, input, o = {}) {
  const cp = require("child_process");
  const win = process.platform === "win32";
  const shell = win ? process.env.ComSpec || "cmd.exe" : process.env.SHELL || "/bin/sh";
  const args = win ? ["/d", "/s", "/c", command] : ["-lc", command];
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = cp.spawn(shell, args, { cwd: o.cwd, env: process.env, stdio: ["pipe", "pipe", "pipe"] });
    } catch (e) {
      reject(e);
      return;
    }
    let out = "";
    let err = "";
    let done = false;
    const finish = (e) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (e) reject(e);
      else resolve(out);
    };
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      finish(new Error(`timed out after ${Math.round((o.timeoutMs ?? COMMAND_TIMEOUT_MS) / 1e3)} s`));
    }, o.timeoutMs ?? COMMAND_TIMEOUT_MS);
    child.stdout?.on("data", (d) => out += String(d));
    child.stderr?.on("data", (d) => err += String(d));
    child.on("error", (e) => finish(e));
    child.on("close", (code) => finish(code === 0 ? null : new Error(`exited with code ${code}${err.trim() ? `: ${err.trim().slice(0, 300)}` : ""}`)));
    child.stdin?.on("error", () => void 0);
    child.stdin?.end(input);
  });
}

// catalog/plugins/helenite-meeting-merge/src/markdown.ts
function splitFrontmatter(text) {
  const m = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
  return m ? { frontmatter: m[0], body: text.slice(m[0].length) } : { frontmatter: "", body: text };
}
var BEGIN = /<!--[ \t]*BEGIN[ \t]+([A-Z0-9][A-Z0-9_]*(?:[ -][A-Z0-9_]+)*)\b[^\n]*?-->/g;
function findBlocks(text) {
  const out = [];
  BEGIN.lastIndex = 0;
  let m;
  while (m = BEGIN.exec(text)) {
    const name = m[1];
    const end = new RegExp(`<!--[ \\t]*END[ \\t]+${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[ \\t]*-->`, "g");
    end.lastIndex = m.index + m[0].length;
    const e = end.exec(text);
    if (!e) continue;
    out.push({ name, start: m.index, end: e.index + e[0].length, innerStart: m.index + m[0].length, innerEnd: e.index, inner: text.slice(m.index + m[0].length, e.index) });
    BEGIN.lastIndex = e.index + e[0].length;
  }
  return out;
}
var isEmptyBlock = (b) => !b.inner.trim();
function replaceInner(text, block, inner) {
  const body = inner.trim() ? `
${inner.replace(/^\n+|\s+$/g, "")}
` : "\n";
  return text.slice(0, block.innerStart) + body + text.slice(block.innerEnd);
}
function escapeMarkers(text) {
  return text.replace(/<!--/g, "&lt;!--").replace(/--!?>/g, "--&gt;");
}
function splitSections(body) {
  const blocks = findBlocks(body);
  const inBlock = (at2) => blocks.some((b) => at2 > b.start && at2 < b.end);
  const sections = [{ heading: null, content: "" }];
  let fence = null;
  let at = 0;
  for (const line of body.split(/(?<=\n)/)) {
    const bare = line.replace(/\r?\n$/, "");
    const f = inBlock(at) ? null : /^\s*(```+|~~~+)/.exec(bare);
    if (f) fence = fence === null ? f[1] : bare.trim().startsWith(fence) ? null : fence;
    if (fence === null && !f && !inBlock(at) && /^#{2,3}[ \t]+\S/.test(bare)) sections.push({ heading: line, content: "" });
    else sections[sections.length - 1].content += line;
    at += line.length;
  }
  return sections;
}
var joinSections = (sections) => sections.map((s) => (s.heading ?? "") + s.content).join("");
var headingKey = (heading) => heading === null ? "" : heading.trim().replace(/^#+/, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// catalog/plugins/helenite-meeting-merge/src/match.ts
var str = (v) => v === null || v === void 0 ? "" : String(v).trim();
var list = (v) => (Array.isArray(v) ? v.map(str) : str(v) ? [str(v)] : []).filter(Boolean);
var truthy = (v) => v === true || /^(true|yes)$/i.test(str(v));
function linkTarget(link) {
  const m = /^\s*!?\[\[([^\]|#]*)/.exec(link);
  return (m ? m[1] : link).trim().replace(/\.md$/i, "").toLowerCase();
}
function normalizeDate(v) {
  if (v instanceof Date && !isNaN(v.getTime())) return v.toISOString().slice(0, 10);
  const m = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(str(v));
  return m ? `${m[1]}-${m[2]}-${m[3]}` : "";
}
function normalizeTime(v) {
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]\.?m\.?)?$/i.exec(str(v));
  if (!m) return "";
  let h = Number(m[1]);
  if (m[3]) h = h % 12 + (/^p/i.test(m[3]) ? 12 : 0);
  return h < 24 ? `${String(h).padStart(2, "0")}:${m[2]}` : "";
}
var minutesOf = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
function toMeetingNote(path, fm, ctime, keys) {
  const f = fm ?? {};
  const basename = path.replace(/^.*\//, "").replace(/\.md$/i, "");
  const date = normalizeDate(f[keys.dateKey]) || normalizeDate(basename);
  return {
    path,
    basename,
    eventId: str(f[keys.eventIdKey]),
    date,
    start: normalizeTime(f[keys.startKey]),
    titles: [basename, ...list(f[keys.aliasKey])],
    attendees: list(f[keys.attendeesKey]),
    ctime,
    part: truthy(f["Part-Kept"]) || list(f["Part-Of"]).length > 0,
    keptWith: list(f["Merge-Kept"]).map(linkTarget)
  };
}
function normalizeTitle(title) {
  return title.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\.md$/, "").replace(/^\s*(\d{8}|\d{4}-\d{2}-\d{2})(?=$|[^0-9])[\s_-]*/, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
function bigrams(s) {
  const out = /* @__PURE__ */ new Map();
  for (let i = 0; i < s.length - 1; i++) {
    const g = s.slice(i, i + 2);
    out.set(g, (out.get(g) ?? 0) + 1);
  }
  return out;
}
function similarity(a, b) {
  return diceOf(normalizeTitle(a).replace(/ /g, ""), normalizeTitle(b).replace(/ /g, ""));
}
function diceOf(x, y) {
  if (x === y) return x ? 1 : 0;
  if (x.length < 2 || y.length < 2) return 0;
  const gx = bigrams(x);
  const gy = bigrams(y);
  let both = 0;
  for (const [g, n] of gx) both += Math.min(n, gy.get(g) ?? 0);
  return 2 * both / (x.length - 1 + (y.length - 1));
}
function titleScore(a, b) {
  let best = 0;
  for (const x of a.titles) for (const y of b.titles) best = Math.max(best, similarity(x, y));
  return best;
}
var refersTo = (from, to) => {
  const targets = [to.basename.toLowerCase(), to.path.replace(/\.md$/i, "").toLowerCase()];
  return from.keptWith.some((k) => targets.includes(k) || targets[1].endsWith(`/${k}`));
};
function matchPair(a, b, o = {}) {
  if (a.part || b.part || refersTo(a, b) || refersTo(b, a)) return null;
  const window = o.timeWindow ?? 20;
  const threshold = o.titleThreshold ?? 0.8;
  const score = titleScore(a, b);
  const minutes = a.start && b.start ? Math.abs(minutesOf(a.start) - minutesOf(b.start)) : void 0;
  const base = { a: a.path, b: b.path, score, date: a.date || b.date, ...minutes === void 0 ? {} : { minutes } };
  if (a.eventId && a.eventId === b.eventId) return { ...base, reason: "event-id" };
  if (!a.date || a.date !== b.date) return null;
  const differentEvents = !!a.eventId && !!b.eventId;
  if (!differentEvents && minutes !== void 0 && minutes <= window) return { ...base, reason: "time" };
  if (score >= threshold) return { ...base, reason: "title" };
  return null;
}
function findDuplicates(notes, o = {}) {
  const out = [];
  const byDate = /* @__PURE__ */ new Map();
  const byEvent = /* @__PURE__ */ new Map();
  for (const n of notes) {
    if (n.date) byDate.set(n.date, [...byDate.get(n.date) ?? [], n]);
    if (n.eventId) byEvent.set(n.eventId, [...byEvent.get(n.eventId) ?? [], n]);
  }
  const seen = /* @__PURE__ */ new Set();
  const consider = (group) => {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const [a, b] = group[i].path < group[j].path ? [group[i], group[j]] : [group[j], group[i]];
        const key = `${a.path}
${b.path}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const c = matchPair(a, b, o);
        if (c) out.push(c);
      }
    }
  };
  for (const g of byEvent.values()) consider(g);
  for (const g of byDate.values()) consider(g);
  const rank = { "event-id": 0, time: 1, title: 2 };
  return out.sort((x, y) => y.date.localeCompare(x.date) || rank[x.reason] - rank[y.reason] || x.a.localeCompare(y.a));
}

// catalog/plugins/helenite-meeting-merge/src/merge.ts
function chooseSurvivor(a, b) {
  const pick = (first) => first ? { survivor: a, loser: b } : { survivor: b, loser: a };
  if (!!a.eventId !== !!b.eventId) return pick(!!a.eventId);
  if (a.attendees.length !== b.attendees.length) return pick(a.attendees.length > b.attendees.length);
  if (a.ctime && b.ctime && a.ctime !== b.ctime) return pick(a.ctime < b.ctime);
  return pick(a.path <= b.path);
}
var blank = (v) => v === void 0 || v === null || v === "" || Array.isArray(v) && v.length === 0;
var itemKey = (v) => typeof v === "string" ? linkTarget(v) : JSON.stringify(v);
function union(a, b) {
  const out = [...a];
  const seen = new Set(a.map(itemKey));
  for (const v of b) {
    if (blank(v) || seen.has(itemKey(v))) continue;
    seen.add(itemKey(v));
    out.push(v);
  }
  return out;
}
function mergeFrontmatter(survivor, loser) {
  const out = { ...survivor };
  for (const [key, value] of Object.entries(loser)) {
    const cur = out[key];
    if (blank(cur)) {
      if (!blank(value) || !(key in out)) out[key] = value;
    } else if (Array.isArray(cur)) out[key] = union(cur, Array.isArray(value) ? value : [value]);
  }
  return out;
}
var loserWins = (s, l) => !isEmptyBlock(l) && (isEmptyBlock(s) || l.inner.trim().length > s.inner.trim().length);
var lineKey = (line) => line.trim().replace(/\s+/g, " ");
function chunks(text) {
  const out = [];
  const pushLines = (part) => {
    let fence = null;
    let mark = "";
    for (const line of part.split("\n")) {
      const f = /^\s*(```+|~~~+)/.exec(line);
      if (fence) {
        fence.push(line);
        if (f && line.trim().startsWith(mark)) {
          out.push({ text: fence.join("\n"), atomic: true });
          fence = null;
        }
      } else if (f) {
        fence = [line];
        mark = f[1];
      } else out.push({ text: line, atomic: false });
    }
    if (fence) out.push({ text: fence.join("\n"), atomic: true });
  };
  let at = 0;
  for (const b of findBlocks(text)) {
    pushLines(text.slice(at, b.start));
    out.push({ text: text.slice(b.start, b.end), atomic: true });
    at = b.end;
  }
  pushLines(text.slice(at));
  return out;
}
function appendUnique(target, extra, skipTitle) {
  const have = new Set(target.split("\n").map(lineKey));
  const hasTitle = /^#[ \t]/m.test(target);
  const add = [];
  for (const c of chunks(extra)) {
    if (c.atomic) {
      if (!target.includes(c.text.trim())) add.push(c.text);
      continue;
    }
    const k = lineKey(c.text);
    if (!k) add.push("");
    else if (skipTitle && hasTitle && /^#[ \t]/.test(c.text.trim())) continue;
    else if (!have.has(k)) {
      have.add(k);
      add.push(c.text);
    }
  }
  const text = add.join("\n").replace(/^\n+|\n+$/g, "").replace(/\n{3,}/g, "\n\n");
  if (!text.trim()) return target;
  const tail = /\n*$/.exec(target)[0];
  const head = target.slice(0, target.length - tail.length);
  return `${head}${head ? "\n" : ""}${text}${tail.length ? tail : "\n"}`;
}
function locate(sections, name) {
  for (let i = 0; i < sections.length; i++) {
    const block = findBlocks(sections[i].content).find((b) => b.name === name);
    if (block) return { index: i, block };
  }
  return null;
}
function mergeBodies(survivor, loser) {
  const sections = splitSections(survivor);
  for (const ls of splitSections(loser)) {
    let content = ls.content;
    const blocks = findBlocks(content);
    for (let i = blocks.length - 1; i >= 0; i--) {
      const lb = blocks[i];
      const found = locate(sections, lb.name);
      if (!found) continue;
      const target = sections[found.index];
      if (loserWins(found.block, lb)) target.content = replaceInner(target.content, found.block, lb.inner);
      content = content.slice(0, lb.start) + content.slice(lb.end);
    }
    const same = sections.find((s) => headingKey(s.heading) === headingKey(ls.heading) && s.heading === null === (ls.heading === null));
    if (same) {
      same.content = appendUnique(same.content, content, ls.heading === null);
      continue;
    }
    if (!content.trim() && ls.heading !== null && blocks.length) continue;
    if (!content.trim() && ls.heading === null) continue;
    const last = sections[sections.length - 1];
    const lastText = (last.heading ?? "") + last.content;
    if (lastText && !lastText.endsWith("\n\n")) last.content += lastText.endsWith("\n") ? "\n" : "\n\n";
    const heading = ls.heading && !ls.heading.endsWith("\n") ? `${ls.heading}
` : ls.heading;
    sections.push({ heading, content: content.endsWith("\n") || !content ? content : `${content}
` });
  }
  return joinSections(sections);
}
function rewriteLinks(text, isLoser, to) {
  let out = text.replace(
    /(!?)\[\[([^\]|#^\n]+)((?:#|\^)[^\]|\n]*)?(\|[^\]\n]*)?\]\]/g,
    (all, bang, target, sub = "", alias = "") => isLoser(target.trim()) ? `${bang}[[${to.wiki}${sub}${alias}]]` : all
  );
  out = out.replace(/(!?\[[^\]\n]*\]\()(<[^>\n]+>|[^)\s]+)(\))/g, (all, open, raw, close) => {
    const bare = raw.replace(/^<|>$/g, "");
    const hash = bare.indexOf("#");
    const path = hash < 0 ? bare : bare.slice(0, hash);
    if (/^[a-z][a-z0-9+.-]*:/i.test(path) || !/\.md$/i.test(path)) return all;
    let decoded = path;
    try {
      decoded = decodeURI(path);
    } catch {
      return all;
    }
    if (!isLoser(decoded)) return all;
    const sub = hash < 0 ? "" : bare.slice(hash);
    return `${open}${raw.startsWith("<") ? `<${to.markdown}${sub}>` : `${encodeURI(to.markdown)}${sub}`}${close}`;
  });
  return out;
}

// catalog/plugins/helenite-meeting-merge/src/settings.ts
var DEFAULTS = {
  folder: "Meetings/**",
  typeKey: "Type",
  typeValue: "Meeting",
  eventIdKey: "Event-id",
  dateKey: "Date",
  startKey: "Start",
  attendeesKey: "Attendees",
  aliasKey: "Alias",
  timeWindow: 20,
  titleThreshold: 0.8,
  sources: ["ZOOM NOTES", "LOCAL SUMMARY"],
  generator: "model-free",
  command: "claude -p",
  autoOnModify: true,
  foldSources: true
};
function mergeSettings(saved) {
  const out = { ...DEFAULTS, sources: [...DEFAULTS.sources] };
  if (!saved || typeof saved !== "object") return out;
  const s = saved;
  for (const key of Object.keys(DEFAULTS)) {
    const v = s[key];
    const d = DEFAULTS[key];
    if (Array.isArray(d)) {
      if (Array.isArray(v)) out[key] = v.filter((x) => typeof x === "string");
    } else if (typeof v === typeof d) out[key] = v;
  }
  if (out.generator !== "model-free" && out.generator !== "command") out.generator = DEFAULTS.generator;
  return out;
}
function parseList(text) {
  return [...new Set(text.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean))];
}
function globToRegExp(glob) {
  const g = glob.trim().replace(/^\/+/, "");
  if (!g) return /^/;
  if (!/[*?]/.test(g)) return new RegExp(`^${escapeRe(g.replace(/\/+$/, ""))}(/|$)`);
  let re = "";
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === "*" && g[i + 1] === "*") {
      re += ".*";
      i++;
      if (g[i + 1] === "/") i++;
    } else if (c === "*") re += "[^/]*";
    else if (c === "?") re += "[^/]";
    else re += escapeRe(c);
  }
  return new RegExp(`^${re}$`);
}
var escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function isMeeting(path, frontmatter, s) {
  if (!path.endsWith(".md") || !globToRegExp(s.folder).test(path)) return false;
  if (!s.typeValue.trim()) return true;
  const v = frontmatter?.[s.typeKey];
  const values = Array.isArray(v) ? v : [v];
  return values.some((x) => String(x ?? "").trim().toLowerCase() === s.typeValue.trim().toLowerCase());
}

// catalog/plugins/helenite-meeting-merge/src/settings-tab.ts
var import_obsidian2 = require("obsidian");

// catalog/plugins/helenite-meeting-merge/src/ui.ts
var import_obsidian = require("obsidian");
var hel = (() => {
  try {
    return require("helenite");
  } catch {
    return void 0;
  }
})();
function notify(text, kind = "info", timeoutMs) {
  if (hel) return hel.ui.notice(text, { kind, ...timeoutMs === void 0 ? {} : { timeoutMs } });
  const n = new import_obsidian.Notice(text, timeoutMs);
  return { setText: (t) => n.setMessage(t), hide: () => n.hide() };
}
function confirm(app, o) {
  if (hel) return hel.ui.confirm(app, o);
  return new Promise((resolve) => {
    let answer = false;
    const modal = new import_obsidian.Modal(app);
    modal.titleEl.setText(o.title);
    modal.contentEl.createEl("p", { text: o.message });
    new import_obsidian.Setting(modal.contentEl).addButton((b) => b.setButtonText("Cancel").onClick(() => modal.close())).addButton((b) => {
      b.setButtonText(o.action).onClick(() => {
        answer = true;
        modal.close();
      });
      if (o.danger) b.setWarning();
      else b.setCta();
    });
    modal.onClose = () => resolve(answer);
    modal.open();
  });
}
function section(parent, heading, desc) {
  if (hel) return hel.ui.settings.section(parent, heading, desc ? { desc } : void 0);
  const row = new import_obsidian.Setting(parent).setName(heading).setHeading();
  if (desc) row.setDesc(desc);
  return parent;
}

// catalog/plugins/helenite-meeting-merge/src/settings-tab.ts
var KEYS = [
  { key: "typeKey", name: "Type", desc: "The property that says a note is a meeting." },
  { key: "eventIdKey", name: "Event id", desc: "The calendar event id. Notes with the same id are the same meeting." },
  { key: "dateKey", name: "Date", desc: "The meeting date, YYYY-MM-DD. Without it, the date at the start of the file name is used." },
  { key: "startKey", name: "Start time", desc: "The start time, HH:MM." },
  { key: "attendeesKey", name: "Attendees", desc: "The list of attendees. On a merge, the note with more attendees stays." },
  { key: "aliasKey", name: "Alias", desc: "Other titles of the note, compared as well as the file name." }
];
var MeetingMergeSettingTab = class extends import_obsidian2.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  plugin;
  display() {
    const { containerEl } = this;
    const s = this.plugin.settings;
    containerEl.empty();
    const meetings = section(containerEl, "Meetings", "Which notes are meeting notes.");
    new import_obsidian2.Setting(meetings).setName("Folder").setDesc("A glob over vault paths: ** is any depth, * any name in one folder. Empty: the whole vault.").addText((t) => t.setPlaceholder(DEFAULTS.folder).setValue(s.folder).onChange((v) => void this.plugin.update({ folder: v.trim() })));
    new import_obsidian2.Setting(meetings).setName("Note type").setDesc(`Only notes whose ${s.typeKey} property is this. Empty: every note in the folder.`).addText((t) => t.setPlaceholder(DEFAULTS.typeValue).setValue(s.typeValue).onChange((v) => void this.plugin.update({ typeValue: v.trim() })));
    const names = () => KEYS.map((k) => this.plugin.settings[k.key]).join(", ");
    const keysRow = (page) => {
      for (const k of KEYS) {
        new import_obsidian2.Setting(page).setName(k.name).setDesc(k.desc).addText(
          (t) => t.setPlaceholder(DEFAULTS[k.key]).setValue(this.plugin.settings[k.key]).onChange((v) => void this.plugin.update({ [k.key]: v.trim() || DEFAULTS[k.key] }))
        );
      }
    };
    if (hel) hel.ui.settings.subpageRow(this.app, meetings, { name: "Property names", desc: names(), title: "Property names", render: keysRow });
    else keysRow(section(containerEl, "Property names"));
    const matching = section(containerEl, "Matching", "Notes with the same event id are always the same meeting. Without one, notes on the same date are matched by start time, then by title.");
    new import_obsidian2.Setting(matching).setName("Start time window").setDesc("Notes that start this many minutes apart or less are the same meeting.").addSlider((sl) => sl.setLimits(0, 120, 5).setValue(s.timeWindow).setDynamicTooltip().onChange((v) => void this.plugin.update({ timeWindow: v })));
    new import_obsidian2.Setting(matching).setName("Title similarity").setDesc("How alike two titles must be, in percent, after case and separators such as _ - <> are ignored.").addSlider(
      (sl) => sl.setLimits(50, 100, 5).setValue(Math.round(s.titleThreshold * 100)).setDynamicTooltip().onChange((v) => void this.plugin.update({ titleThreshold: v / 100 }))
    );
    const summary = section(containerEl, "Combined summary", "A note with two or more filled source sections gets one Summary block at the top. Text outside the block is never changed.");
    new import_obsidian2.Setting(summary).setName("Source sections").setDesc("The marker names of the generated summaries to combine (<!-- BEGIN NAME -->), separated by commas.").addText((t) => t.setPlaceholder(DEFAULTS.sources.join(", ")).setValue(s.sources.join(", ")).onChange((v) => void this.plugin.update({ sources: parseList(v) })));
    new import_obsidian2.Setting(summary).setName("Summarize with").setDesc("Model-free joins the sources heading by heading and drops near-duplicate points. A command gets the sources on stdin and writes the summary; if it fails, the model-free summary is used.").addDropdown(
      (d) => d.addOption("model-free", "Model-free merge").addOption("command", "A command (desktop)").setValue(s.generator).onChange(async (v) => {
        await this.plugin.update({ generator: v });
        this.display();
      })
    );
    if (s.generator === "command") {
      new import_obsidian2.Setting(summary).setName("Command").setDesc(import_obsidian2.Platform.isDesktopApp ? "Run in your login shell, in the vault folder, with a 2 minute limit." : "Commands run only in the desktop app; here the model-free summary is used.").addText((t) => t.setPlaceholder(DEFAULTS.command).setValue(s.command).onChange((v) => void this.plugin.update({ command: v })));
    }
    new import_obsidian2.Setting(summary).setName("Update when sources change").setDesc("Combine the summaries again a few seconds after a source section of a meeting note changes.").addToggle((t) => t.setValue(s.autoOnModify).onChange((v) => void this.plugin.update({ autoOnModify: v })));
    new import_obsidian2.Setting(summary).setName("Collapse sources in reading view").setDesc("In notes with a combined summary, the source sections start collapsed; click a source heading to show them.").addToggle((t) => t.setValue(s.foldSources).onChange((v) => void this.plugin.update({ foldSources: v })));
    const reset = section(containerEl, "Reset");
    new import_obsidian2.Setting(reset).setName("Reset settings").setDesc("Put every setting on this page back to its default.").addButton(
      (b) => b.setButtonText("Reset").setWarning().onClick(async () => {
        const ok = await confirm(this.app, { title: "Reset settings", message: "Reset every Meeting Merge setting to its default? This cannot be undone.", action: "Reset", danger: true });
        if (!ok) return;
        await this.plugin.resetSettings();
        this.display();
      })
    );
  }
};

// catalog/plugins/helenite-meeting-merge/src/summary.ts
var SUMMARY = "MEETING SUMMARY";
function sourceBlocks(text, names) {
  const want = new Set(names.map((n) => n.trim().toUpperCase()));
  const seen = /* @__PURE__ */ new Set();
  return findBlocks(splitFrontmatter(text).body).filter((b) => {
    if (!want.has(b.name) || isEmptyBlock(b) || seen.has(b.name)) return false;
    seen.add(b.name);
    return true;
  });
}
function sourceHash(blocks) {
  let h = 2166136261;
  const text = blocks.map((b) => `${b.name}\0${b.inner.trim()}`).join("");
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}
var BULLET = /^(\s{0,1})(?:[-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.*)$/;
function itemKey2(text) {
  return text.replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, "$2").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}
var headKey = (title) => title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
function parseSource(inner) {
  const groups = [{ key: "", title: "", items: [] }];
  let item = null;
  for (const raw of inner.split("\n")) {
    const line = raw.replace(/\s+$/, "");
    if (!line.trim()) continue;
    const h = /^\s{0,3}#{1,6}\s+(.*?)\s*#*$/.exec(line) ?? /^\s*\*\*([^*]+?):?\*\*:?\s*$/.exec(line);
    if (h) {
      const title = h[1].replace(/:$/, "").trim();
      groups.push({ key: headKey(title), title, items: [] });
      item = null;
      continue;
    }
    const b = BULLET.exec(line);
    const group = groups[groups.length - 1];
    if (b) {
      item = { text: b[3].trim(), checked: b[2] === void 0 ? null : b[2] !== " ", children: [] };
      group.items.push(item);
    } else if (item && /^\s/.test(line)) item.children.push(line);
    else {
      item = { text: line.trim(), checked: null, children: [] };
      group.items.push(item);
    }
  }
  return groups.filter((g) => g.items.length);
}
function addItem(items, next, threshold) {
  const k = itemKey2(next.text);
  const same = items.find((i) => diceOf(itemKey2(i.text), k) >= threshold);
  if (!same) {
    items.push({ ...next, children: [...next.children] });
    return;
  }
  if (next.text.length > same.text.length) same.text = next.text;
  if (same.checked !== null || next.checked !== null) same.checked = !!same.checked || !!next.checked;
  for (const c of next.children) if (!same.children.some((x) => itemKey2(x) === itemKey2(c))) same.children.push(c);
}
function modelFreeSummary(blocks, threshold = 0.85) {
  const groups = [];
  for (const block of blocks) {
    for (const g of parseSource(block.inner)) {
      let into = groups.find((x) => x.key === g.key);
      if (!into) groups.push(into = { key: g.key, title: g.title, items: [] });
      for (const item of g.items) addItem(into.items, item, threshold);
    }
  }
  const out = [];
  for (const g of groups) {
    if (out.length) out.push("");
    if (g.title) out.push(`#### ${g.title}`, "");
    for (const i of g.items) {
      out.push(`- ${i.checked === null ? "" : i.checked ? "[x] " : "[ ] "}${i.text}`);
      for (const c of i.children) out.push(/^\s{2,}/.test(c) ? c : `  ${c.trim()}`);
    }
  }
  return escapeMarkers(out.join("\n"));
}
function commandPrompt(blocks) {
  const parts = blocks.map((b) => `=== ${b.name} ===
${b.inner.trim()}`);
  return [
    "Several tools summarized the same meeting. Combine their summaries into one.",
    "Write markdown only: #### headings (for example Key Outcomes, Decisions, Action Items) with bullet points under them.",
    "Keep every distinct fact, decision and action item once; merge items that say the same thing. Keep the owner and due",
    'date of an action item, and write action items as "- [ ] " checkboxes ("- [x] " when a source marks one done).',
    "Do not add a title, an introduction or anything that is not in the sources. Do not use HTML comments.",
    "",
    ...parts
  ].join("\n");
}
function cleanCommandOutput(out) {
  let text = out.trim();
  const fenced = /^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/.exec(text);
  if (fenced) text = fenced[1].trim();
  if (!text) throw new Error("the command wrote nothing");
  return escapeMarkers(text);
}
function summaryContent(summary, blocks) {
  const names = blocks.map((b) => b.name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()));
  return `*Combined from ${names.join(" and ")}.*

${summary.trim()}`;
}
function writeSummary(text, content) {
  const { frontmatter, body } = splitFrontmatter(text);
  const safe = escapeMarkers(content);
  const existing = findBlocks(body).find((b) => b.name === SUMMARY);
  if (existing) return frontmatter + replaceInner(body, existing, safe);
  const block = `### Summary
<!-- BEGIN ${SUMMARY} -->
${safe.trim()}
<!-- END ${SUMMARY} -->
`;
  const title = /^(\s*\n)*#[ \t][^\n]*(\n|$)/.exec(body);
  if (title) {
    const after = body.slice(title[0].length);
    return `${frontmatter}${title[0]}${title[2] ? "" : "\n"}
${block}${after.trim() ? `
${after.replace(/^\n+/, "")}` : ""}`;
  }
  return `${frontmatter}${block}${body.trim() ? `
${body.replace(/^\n+/, "")}` : ""}`;
}
function sourceRanges(text, names) {
  const want = new Set(names.map((n) => n.trim().toUpperCase()));
  const lineAt = (offset) => text.slice(0, offset).split("\n").length - 1;
  const lines = text.split("\n");
  const out = [];
  for (const b of findBlocks(text)) {
    if (!want.has(b.name)) continue;
    let h = lineAt(b.start) - 1;
    while (h >= 0 && !lines[h].trim()) h--;
    if (h < 0 || !/^#{1,6}[ \t]+\S/.test(lines[h])) continue;
    out.push({ name: b.name, heading: h, to: lineAt(b.end) });
  }
  return out;
}

// catalog/plugins/helenite-meeting-merge/src/view.ts
var import_obsidian3 = require("obsidian");
var VIEW_TYPE = "meeting-merge-review";
var REFRESH_DELAY_MS = 1e3;
var errorText = (e) => e instanceof Error ? e.message : String(e);
var pretty = (name) => name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
function reasonText(p) {
  if (p.reason === "event-id") return "Same calendar event";
  if (p.reason === "time") return p.minutes ? `Start ${p.minutes} min apart` : "Same start time";
  return `Titles ${Math.round(p.score * 100)}% alike`;
}
var ReviewView = class extends import_obsidian3.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
  }
  host;
  a = null;
  b = null;
  pairs = null;
  error = null;
  /** Paths of pairs being merged or kept separate, so their buttons show busy. */
  busy = /* @__PURE__ */ new Set();
  watch = null;
  loading = null;
  scan = 0;
  refreshTimer = null;
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "Duplicate meetings";
  }
  getIcon() {
    return "copy";
  }
  getState() {
    return this.a && this.b ? { a: this.a, b: this.b } : {};
  }
  async setState(state, result) {
    const s = state ?? {};
    this.a = typeof s.a === "string" ? s.a : null;
    this.b = typeof s.b === "string" ? s.b : null;
    this.draw();
    result.history = true;
    await super.setState(state, result);
  }
  async onOpen() {
    if (hel) this.watch = hel.ui.watchPane(this.contentEl, () => this.draw());
    const later = (file) => {
      if (file instanceof import_obsidian3.TFile && file.extension === "md") this.refreshSoon();
    };
    this.registerEvent(this.app.metadataCache.on("changed", (file) => this.host.isMeetingFile(file) && this.refreshSoon()));
    this.registerEvent(this.app.vault.on("delete", later));
    this.registerEvent(this.app.vault.on("rename", later));
    this.draw();
    void this.refresh();
  }
  async onClose() {
    this.watch?.stop();
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
  }
  onResize() {
    this.watch?.refresh();
  }
  refreshSoon() {
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => {
      this.refreshTimer = null;
      void this.refresh();
    }, REFRESH_DELAY_MS);
  }
  async refresh() {
    const scan = ++this.scan;
    try {
      const pairs = await this.host.findDuplicates();
      if (scan !== this.scan) return;
      this.pairs = pairs;
      this.error = null;
    } catch (e) {
      if (scan !== this.scan) return;
      this.error = errorText(e);
    }
    this.draw();
  }
  go(state) {
    void this.leaf.setViewState({ type: VIEW_TYPE, state });
  }
  /** Opens the note here (Back returns to this list), or in a new tab with Ctrl or Cmd held. */
  open(path, e) {
    void this.app.workspace.openLinkText(path, "", typeof e === "boolean" ? e : e ? import_obsidian3.Keymap.isModEvent(e) : false);
  }
  async doMerge(p) {
    const keep = p.survivor === p.a ? 0 : 1;
    const ok = await confirm(this.app, {
      title: "Merge meeting notes",
      message: `Merge "${p.titles[1 - keep]}" into "${p.titles[keep]}"? Its properties, sections and links move to "${p.titles[keep]}", and "${p.titles[1 - keep]}" goes to the trash.`,
      action: "Merge"
    });
    if (!ok) return;
    await this.act(p, async () => {
      const r = await this.host.merge(p.a, p.b);
      const n = r.linksUpdated.length;
      notify(`Merged into ${p.titles[keep]}${n ? `; links updated in ${n} note${n === 1 ? "" : "s"}` : ""}.`, "success");
    });
  }
  async doKeep(p) {
    await this.act(p, async () => {
      await this.host.keepSeparate(p.a, p.b);
      notify("Kept separate. They will not be offered again.", "success");
    });
  }
  /** Runs a pair's action with its buttons busy; afterwards the pair is gone, so the list is shown and scanned again. */
  async act(p, run) {
    const key = `${p.a}
${p.b}`;
    this.busy.add(key);
    this.draw();
    try {
      await run();
      if (this.pairs) this.pairs = this.pairs.filter((x) => x !== p);
      if (this.a === p.a && this.b === p.b) this.go({});
    } catch (e) {
      notify(`Could not finish: ${errorText(e)}`, "error");
    } finally {
      this.busy.delete(key);
      this.draw();
      void this.refresh();
    }
  }
  draw() {
    const root = this.contentEl;
    root.empty();
    root.addClass("meeting-merge-review");
    if (!hel) return this.drawPlain(root);
    const ui = hel.ui;
    ui.paneHeader(root, [{ icon: "refresh-cw", label: "Scan again", id: "rescan", onClick: () => void this.refresh() }]);
    if (this.error) {
      ui.errorState(root, `Could not look for duplicates: ${this.error}`, () => void this.refresh());
      return;
    }
    if (!this.pairs) {
      (this.loading ??= ui.loadingLine()).draw(root, "Looking for duplicate meetings\u2026");
      return;
    }
    this.loading?.clear();
    if (this.a && this.b) this.drawPair(root);
    else if (this.watch?.pane.compact) this.drawCompact(root, this.pairs);
    else this.drawList(root, this.pairs);
  }
  drawList(root, pairs) {
    const ui = hel.ui;
    ui.sectionHeading(root, { title: "Duplicate meetings", level: 1, extra: pairs.length ? `${pairs.length} pair${pairs.length === 1 ? "" : "s"}` : void 0 });
    if (!pairs.length) {
      ui.emptyState(root, "No duplicate meeting notes found.");
      return;
    }
    ui.table(root, {
      rows: pairs,
      rowData: (p) => ({ a: p.a, b: p.b }),
      onRowClick: (p) => this.go({ a: p.a, b: p.b }),
      columns: [
        { key: "date", title: "Date", fit: true, cell: (p) => p.date },
        {
          key: "notes",
          title: "Notes",
          cell: (p, td) => {
            [p.a, p.b].forEach((path, i) => {
              const line = td.createDiv({ cls: "meeting-merge-note" });
              ui.button(line, {
                text: p.titles[i],
                variant: "link",
                onClick: (e) => {
                  e.stopPropagation();
                  this.open(path, e);
                }
              });
              if (path === p.survivor) ui.badge(line, "Stays", "success");
            });
          }
        },
        { key: "reason", title: "Why", fit: true, cell: (p) => reasonText(p) },
        {
          key: "blocks",
          title: "Sections",
          cell: (p, td) => {
            p.blocks.forEach((names) => td.createDiv({ text: names.length ? names.map(pretty).join(", ") : "None" }));
          }
        }
      ],
      actions: (p, cell) => {
        const busy = this.busy.has(`${p.a}
${p.b}`);
        const merge = ui.button(cell, { text: "Merge", variant: "primary", disabled: busy, onClick: (e) => (e.stopPropagation(), void this.doMerge(p)) });
        if (busy) merge.setBusy(true);
        ui.button(cell, { text: "Keep separate", disabled: busy, onClick: (e) => (e.stopPropagation(), void this.doKeep(p)) });
      }
    });
  }
  drawCompact(root, pairs) {
    const ui = hel.ui;
    if (!pairs.length) {
      ui.emptyState(root, "No duplicate meeting notes found.", { variant: "pane" });
      return;
    }
    const { body } = ui.listGroup(root, { title: "Duplicate meetings", count: pairs.length });
    for (const p of pairs) {
      ui.listRow(body, {
        title: p.titles[0],
        sub: `${p.titles[1]} \xB7 ${reasonText(p)}`,
        meta: p.date,
        chevron: true,
        onClick: () => this.go({ a: p.a, b: p.b }),
        actions: [{ icon: "git-merge", label: "Merge", id: "merge", onClick: () => void this.doMerge(p) }],
        menu: () => [
          { title: "Merge", icon: "git-merge", onClick: () => void this.doMerge(p) },
          { title: "Keep separate", icon: "split", onClick: () => void this.doKeep(p) },
          "separator",
          { title: `Open ${p.titles[0]}`, icon: "file-text", onClick: () => this.open(p.a) },
          { title: `Open ${p.titles[1]}`, icon: "file-text", onClick: () => this.open(p.b) }
        ]
      });
    }
  }
  drawPair(root) {
    const ui = hel.ui;
    const p = this.pairs.find((x) => x.a === this.a && x.b === this.b);
    if (!p) {
      ui.emptyState(root, "These notes are no longer a candidate pair: they were merged, kept separate, or changed.");
      ui.action(root, "back", { label: "All duplicate meetings", onClick: () => this.go({}) });
      return;
    }
    const head = ui.sectionHeading(root, { title: `${p.date || "No date"}: ${reasonText(p)}`, level: 1 });
    const busy = this.busy.has(`${p.a}
${p.b}`);
    const merge = ui.button(head.actions, { text: "Merge", variant: "primary", disabled: busy, onClick: () => void this.doMerge(p) });
    if (busy) merge.setBusy(true);
    ui.button(head.actions, { text: "Keep separate", disabled: busy, onClick: () => void this.doKeep(p) });
    const compact = !!this.watch?.pane.compact;
    const grid = root.createDiv({ cls: compact ? "meeting-merge-pair is-compact" : "meeting-merge-pair" });
    [p.a, p.b].forEach((path, i) => {
      const card = ui.card(grid, { title: p.titles[i], icon: "file-text" });
      if (path === p.survivor) ui.badge(card.head, "Stays", "success");
      ui.keyValue(card.body, [
        { key: "Path", value: path },
        { key: "Sections", value: p.blocks[i].map(pretty), empty: "None" }
      ]);
      ui.action(card.footer, "open", { onClick: () => this.open(path) });
    });
  }
  /** In Obsidian, without the helenite module: one settings-style row per pair. */
  drawPlain(root) {
    new import_obsidian3.Setting(root).setName("Duplicate meetings").setHeading().addExtraButton((b) => b.setIcon("refresh-cw").setTooltip("Scan again").onClick(() => void this.refresh()));
    if (this.error) {
      root.createDiv({ cls: "setting-item-description", text: `Could not look for duplicates: ${this.error}` });
      return;
    }
    if (!this.pairs) {
      root.createDiv({ cls: "setting-item-description", text: "Looking for duplicate meetings\u2026" });
      return;
    }
    if (!this.pairs.length) root.createDiv({ cls: "setting-item-description", text: "No duplicate meeting notes found." });
    for (const p of this.pairs) {
      new import_obsidian3.Setting(root).setName(`${p.titles[0]}  \xB7  ${p.titles[1]}`).setDesc(`${p.date}: ${reasonText(p)}`).addButton((b) => b.setButtonText("Open both").onClick(() => (this.open(p.a, true), this.open(p.b, true)))).addButton((b) => b.setButtonText("Keep separate").onClick(() => void this.doKeep(p))).addButton((b) => b.setButtonText("Merge").setCta().onClick(() => void this.doMerge(p)));
    }
  }
};

// catalog/plugins/helenite-meeting-merge/src/main.ts
var AUTO_DELAY_MS = 2e3;
var PREFIX = "[meeting-merge]";
var errorText2 = (e) => e instanceof Error ? e.message : String(e);
var MeetingMergePlugin = class extends import_obsidian4.Plugin {
  settings = mergeSettings(null);
  timers = /* @__PURE__ */ new Map();
  /** The source hash last written per note, so a write of ours never starts another. */
  written = /* @__PURE__ */ new Map();
  running = /* @__PURE__ */ new Set();
  async onload() {
    this.settings = mergeSettings(await this.loadData());
    this.registerView(VIEW_TYPE, (leaf) => new ReviewView(leaf, this));
    this.addCommand({ id: "find-duplicates", name: "Find duplicate meetings", callback: () => void this.openReview(false) });
    this.addCommand({ id: "find-duplicates-sidebar", name: "Open duplicate meetings in right sidebar", callback: () => void this.openReview(true) });
    this.addCommand({
      id: "summarize-note",
      name: "Combine summaries in this note",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || !this.isMeetingFile(file)) return false;
        if (!checking) void this.summarizeCommand(file.path);
        return true;
      }
    });
    this.addCommand({ id: "summarize-all", name: "Combine summaries in all meetings", callback: () => void this.summarizeAll() });
    this.addSettingTab(new MeetingMergeSettingTab(this.app, this));
    this.registerEvent(this.app.vault.on("modify", (file) => this.scheduleSummary(file)));
    this.registerMarkdownPostProcessor((el, ctx) => this.foldSources(el, ctx));
    this.register(() => {
      for (const t of this.timers.values()) clearTimeout(t);
      this.timers.clear();
    });
  }
  async update(patch) {
    Object.assign(this.settings, patch);
    await this.saveData(this.settings);
  }
  async resetSettings() {
    this.settings = mergeSettings(null);
    await this.saveData(this.settings);
  }
  // ---- The public API: app.plugins.plugins['helenite-meeting-merge'].findDuplicates() and so on. ----
  /** Every pair of meeting notes that look like the same meeting, newest first. */
  async findDuplicates() {
    const notes = this.meetingNotes();
    const byPath = new Map(notes.map((n) => [n.path, n]));
    const pairs = findDuplicates(notes, { timeWindow: this.settings.timeWindow, titleThreshold: this.settings.titleThreshold });
    const blockNames = async (path) => {
      const file = this.app.vault.getFileByPath(path);
      return file ? [...new Set(findBlocks(await this.app.vault.cachedRead(file)).map((b) => b.name))] : [];
    };
    return Promise.all(
      pairs.map(async (p) => {
        const a = byPath.get(p.a);
        const b = byPath.get(p.b);
        return { ...p, titles: [a.basename, b.basename], blocks: [await blockNames(p.a), await blockNames(p.b)], survivor: chooseSurvivor(a, b).survivor.path };
      })
    );
  }
  /**
   * Merges two notes of one meeting: the survivor (event id, then more attendees, then older) gets the other's
   * properties, marker blocks and human-written lines; links to the other point at the survivor; the other goes to the
   * trash. Then the survivor's summary is combined again.
   */
  async merge(pathA, pathB) {
    const fa = this.requireFile(pathA);
    const fb = this.requireFile(pathB);
    if (fa === fb) throw new Error("A note cannot be merged with itself.");
    const { survivor: s, loser: l } = chooseSurvivor(this.toNote(fa), this.toNote(fb));
    const survivor = this.requireFile(s.path);
    const loser = this.requireFile(l.path);
    const loserText = await this.app.vault.read(loser);
    const { frontmatter, body: loserBody } = splitFrontmatter(loserText);
    let loserProps = {};
    if (frontmatter) {
      const yaml = frontmatter.replace(/^---\r?\n/, "").replace(/\r?\n?---[ \t]*\r?\n?$/, "");
      const parsed = (0, import_obsidian4.parseYaml)(yaml);
      if (parsed && typeof parsed === "object") loserProps = parsed;
    }
    const mc = this.app.metadataCache;
    const isLoser = (from) => (target) => {
      const dest = mc.getFirstLinkpathDest(target, from) ?? mc.getFirstLinkpathDest(target.replace(/\.md$/i, ""), from);
      return dest?.path === loser.path;
    };
    const targets = (from) => ({ wiki: mc.fileToLinktext(survivor, from, true), markdown: survivor.path });
    const linking = Object.entries(mc.resolvedLinks).filter(([from, to]) => to[loser.path] && from !== loser.path && from !== survivor.path).map(([from]) => from);
    await this.app.vault.process(survivor, (text) => {
      const own = splitFrontmatter(text);
      return own.frontmatter + rewriteLinks(mergeBodies(own.body, loserBody), isLoser(survivor.path), targets(survivor.path));
    });
    await this.app.fileManager.processFrontMatter(survivor, (fm2) => {
      const merged = mergeFrontmatter(fm2, loserProps);
      const loserKey = linkTarget(loser.basename);
      if (Array.isArray(merged["Merge-Kept"])) merged["Merge-Kept"] = merged["Merge-Kept"].filter((v) => linkTarget(String(v)) !== loserKey);
      for (const [k, v] of Object.entries(merged)) fm2[k] = v;
    });
    const updated = [];
    for (const from of linking) {
      const file = this.app.vault.getFileByPath(from);
      if (!file) continue;
      await this.app.vault.process(file, (text) => rewriteLinks(text, isLoser(from), targets(from)));
      updated.push(from);
    }
    const fm = this.app.fileManager;
    if (typeof fm.trashFile === "function") await fm.trashFile(loser);
    else await this.app.vault.trash(loser, true);
    try {
      await this.summarize(survivor.path);
    } catch (e) {
      console.warn(PREFIX, "merged, but could not combine the summaries", e);
    }
    return { survivor: survivor.path, removed: loser.path, linksUpdated: updated };
  }
  /** Remembers in both notes (`Merge-Kept`) that they are different meetings, so they are not offered again. */
  async keepSeparate(pathA, pathB) {
    const fa = this.requireFile(pathA);
    const fb = this.requireFile(pathB);
    const remember = async (file, other) => {
      const link = `[[${this.app.metadataCache.fileToLinktext(other, file.path, true)}]]`;
      await this.app.fileManager.processFrontMatter(file, (fm) => {
        const cur = fm["Merge-Kept"];
        const list2 = Array.isArray(cur) ? [...cur] : cur ? [cur] : [];
        if (!list2.some((v) => linkTarget(String(v)) === linkTarget(link) || linkTarget(String(v)) === other.basename.toLowerCase())) list2.push(link);
        fm["Merge-Kept"] = list2;
      });
    };
    await remember(fa, fb);
    await remember(fb, fa);
  }
  /**
   * Writes the combined summary block of a note with two or more filled source blocks, and its `Summary-Sources` and
   * `Summary-Hash` properties. With `force: false` it does nothing while the sources are unchanged.
   */
  async summarize(path, o = {}) {
    const file = this.requireFile(path);
    const text = await this.app.vault.read(file);
    const blocks = sourceBlocks(text, this.settings.sources);
    const sources = blocks.map((b) => b.name);
    if (blocks.length < 2) return { path, written: false, reason: "fewer than two sources", sources };
    const hash = sourceHash(blocks);
    const hasSummary = findBlocks(splitFrontmatter(text).body).some((b) => b.name === SUMMARY);
    const saved = this.app.metadataCache.getFileCache(file)?.frontmatter?.["Summary-Hash"];
    if (o.force === false && hasSummary && (saved === hash || this.written.get(path) === hash)) return { path, written: false, reason: "unchanged", sources };
    if (this.running.has(path)) return { path, written: false, reason: "unchanged", sources };
    this.running.add(path);
    try {
      const { summary, by } = await this.generate(blocks);
      this.written.set(path, hash);
      await this.app.vault.process(file, (cur) => writeSummary(cur, summaryContent(summary, blocks)));
      await this.app.fileManager.processFrontMatter(file, (fm) => {
        fm["Summary-Sources"] = sources;
        fm["Summary-Hash"] = hash;
      });
      return { path, written: true, reason: by, sources };
    } finally {
      this.running.delete(path);
    }
  }
  // ---- Everything else. ----
  isMeetingFile(file) {
    return file.extension === "md" && isMeeting(file.path, this.app.metadataCache.getFileCache(file)?.frontmatter, this.settings);
  }
  toNote(file) {
    return toMeetingNote(file.path, this.app.metadataCache.getFileCache(file)?.frontmatter, file.stat.ctime, this.settings);
  }
  meetingNotes() {
    return this.app.vault.getMarkdownFiles().filter((f) => this.isMeetingFile(f)).map((f) => this.toNote(f));
  }
  requireFile(path) {
    const file = this.app.vault.getFileByPath(path);
    if (!file || file.extension !== "md") throw new Error(`No note at ${path}.`);
    return file;
  }
  async generate(blocks) {
    if (this.settings.generator === "command" && import_obsidian4.Platform.isDesktopApp && this.settings.command.trim()) {
      try {
        const adapter = this.app.vault.adapter;
        const out = await runCommand(this.settings.command, commandPrompt(blocks), { cwd: adapter.getBasePath?.(), timeoutMs: COMMAND_TIMEOUT_MS });
        return { summary: cleanCommandOutput(out), by: "command" };
      } catch (e) {
        console.warn(PREFIX, `the summary command failed (${errorText2(e)}); used the model-free summary instead`);
      }
    }
    return { summary: modelFreeSummary(blocks), by: "model-free" };
  }
  async openReview(sidebar) {
    const ws = this.app.workspace;
    const open = ws.getLeavesOfType(VIEW_TYPE)[0];
    const leaf = open ?? (sidebar ? ws.getRightLeaf(false) : ws.getLeaf("tab"));
    if (!leaf) return;
    if (!open) await leaf.setViewState({ type: VIEW_TYPE, state: {}, active: true });
    ws.revealLeaf(leaf);
  }
  async summarizeCommand(path) {
    try {
      const r = await this.summarize(path);
      if (r.written) notify(`Combined ${r.sources.length} summaries${r.reason === "command" ? " with the summary command" : ""}.`, "success");
      else notify(r.sources.length ? "This note has only one filled summary; there is nothing to combine." : "This note has no filled summaries to combine.");
    } catch (e) {
      notify(`Could not combine the summaries: ${errorText2(e)}`, "error");
    }
  }
  /** Counts the notes whose summary is missing or out of date, asks, then combines them with a progress notice. */
  async summarizeAll() {
    const todo = [];
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (!this.isMeetingFile(file)) continue;
      const text = await this.app.vault.cachedRead(file);
      const blocks = sourceBlocks(text, this.settings.sources);
      if (blocks.length < 2) continue;
      const saved = this.app.metadataCache.getFileCache(file)?.frontmatter?.["Summary-Hash"];
      const hasSummary = findBlocks(text).some((b) => b.name === SUMMARY);
      if (!hasSummary || saved !== sourceHash(blocks)) todo.push(file.path);
    }
    if (!todo.length) {
      notify("Every meeting note with two or more summaries already has an up-to-date combined summary.");
      return;
    }
    const n = todo.length;
    const ok = await confirm(this.app, {
      title: "Combine summaries",
      message: `Combine the summaries in ${n} meeting note${n === 1 ? "" : "s"}? Each gets a Summary block and two properties; nothing else in the notes changes.`,
      action: "Combine summaries"
    });
    if (!ok) return;
    const progress = notify(`Combining summaries: 0 of ${n}`, "info", 0);
    let done = 0;
    const failed = [];
    for (const path of todo) {
      try {
        await this.summarize(path);
      } catch (e) {
        failed.push(path);
        console.warn(PREFIX, `could not combine the summaries in ${path}`, e);
      }
      progress.setText(`Combining summaries: ${++done} of ${n}`);
    }
    progress.hide();
    if (failed.length) notify(`Combined summaries in ${n - failed.length} of ${n} notes. ${failed.length} failed; see the console.`, "error");
    else notify(`Combined summaries in ${n} note${n === 1 ? "" : "s"}.`, "success");
  }
  /** After a meeting note changes, combine its summaries again once the writes have settled, if its sources changed. */
  scheduleSummary(file) {
    if (!this.settings.autoOnModify || !(file instanceof import_obsidian4.TFile) || file.extension !== "md") return;
    const path = file.path;
    clearTimeout(this.timers.get(path));
    this.timers.set(
      path,
      setTimeout(() => {
        this.timers.delete(path);
        const now = this.app.vault.getFileByPath(path);
        if (!now || !this.isMeetingFile(now) || this.running.has(path)) return;
        this.summarize(path, { force: false }).catch((e) => console.warn(PREFIX, `could not combine the summaries in ${path}`, e));
      }, AUTO_DELAY_MS)
    );
  }
  /** Reading view: source sections start collapsed under their heading, in notes with a combined summary. */
  foldSources(el, ctx) {
    if (!this.settings.foldSources) return;
    const file = this.app.vault.getFileByPath(ctx.sourcePath);
    if (!file || !this.isMeetingFile(file)) return;
    const info = ctx.getSectionInfo(el);
    if (!info || !findBlocks(info.text).some((b) => b.name === SUMMARY)) return;
    for (const r of sourceRanges(info.text, this.settings.sources)) {
      if (info.lineStart === r.heading) {
        el.addClass("meeting-merge-source-heading");
        el.setAttr("title", "Show or hide the source summaries");
        el.addEventListener("click", () => {
          const view = el.closest(".markdown-preview-view");
          view?.toggleClass("meeting-merge-sources-open", !view.hasClass("meeting-merge-sources-open"));
        });
      } else if (info.lineStart > r.heading && info.lineStart <= r.to) el.addClass("meeting-merge-source-body");
    }
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2NvbW1hbmQudHMiLCAiLi4vc3JjL21hcmtkb3duLnRzIiwgIi4uL3NyYy9tYXRjaC50cyIsICIuLi9zcmMvbWVyZ2UudHMiLCAiLi4vc3JjL3NldHRpbmdzLnRzIiwgIi4uL3NyYy9zZXR0aW5ncy10YWIudHMiLCAiLi4vc3JjL3VpLnRzIiwgIi4uL3NyYy9zdW1tYXJ5LnRzIiwgIi4uL3NyYy92aWV3LnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBNZWV0aW5nIE1lcmdlOiBvbmUgbm90ZSBwZXIgbWVldGluZy4gRmluZHMgbWVldGluZyBub3RlcyB3cml0dGVuIHR3aWNlIChtYXRjaC50cyksIG1lcmdlcyB0aGVtIChtZXJnZS50cykgYW5kIGNvbWJpbmVzXG4vLyBzZXZlcmFsIGdlbmVyYXRlZCBzdW1tYXJpZXMgaW4gYSBub3RlIGludG8gb25lIGJsb2NrIChzdW1tYXJ5LnRzKS4gVGhpcyBmaWxlIGlzIHRoZSBPYnNpZGlhbiBnbHVlIGFuZCB0aGUgcHVibGljIEFQSS5cbmltcG9ydCB7IFBsYXRmb3JtLCBQbHVnaW4sIFRGaWxlLCBwYXJzZVlhbWwsIHR5cGUgTWFya2Rvd25Qb3N0UHJvY2Vzc29yQ29udGV4dCwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgQ09NTUFORF9USU1FT1VUX01TLCBydW5Db21tYW5kIH0gZnJvbSAnLi9jb21tYW5kJztcbmltcG9ydCB7IGZpbmRCbG9ja3MsIHNwbGl0RnJvbnRtYXR0ZXIgfSBmcm9tICcuL21hcmtkb3duJztcbmltcG9ydCB7IGZpbmREdXBsaWNhdGVzLCBsaW5rVGFyZ2V0LCB0b01lZXRpbmdOb3RlLCB0eXBlIENhbmRpZGF0ZSwgdHlwZSBNZWV0aW5nTm90ZSB9IGZyb20gJy4vbWF0Y2gnO1xuaW1wb3J0IHsgY2hvb3NlU3Vydml2b3IsIG1lcmdlQm9kaWVzLCBtZXJnZUZyb250bWF0dGVyLCByZXdyaXRlTGlua3MgfSBmcm9tICcuL21lcmdlJztcbmltcG9ydCB7IGlzTWVldGluZywgbWVyZ2VTZXR0aW5ncywgdHlwZSBTZXR0aW5ncyB9IGZyb20gJy4vc2V0dGluZ3MnO1xuaW1wb3J0IHsgTWVldGluZ01lcmdlU2V0dGluZ1RhYiB9IGZyb20gJy4vc2V0dGluZ3MtdGFiJztcbmltcG9ydCB7IFNVTU1BUlksIGNsZWFuQ29tbWFuZE91dHB1dCwgY29tbWFuZFByb21wdCwgbW9kZWxGcmVlU3VtbWFyeSwgc291cmNlQmxvY2tzLCBzb3VyY2VIYXNoLCBzb3VyY2VSYW5nZXMsIHN1bW1hcnlDb250ZW50LCB3cml0ZVN1bW1hcnkgfSBmcm9tICcuL3N1bW1hcnknO1xuaW1wb3J0IHsgY29uZmlybSwgbm90aWZ5IH0gZnJvbSAnLi91aSc7XG5pbXBvcnQgeyBSZXZpZXdWaWV3LCBWSUVXX1RZUEUgfSBmcm9tICcuL3ZpZXcnO1xuXG4vKiogQSBjYW5kaWRhdGUgcGFpciBhcyB0aGUgQVBJIGFuZCB0aGUgcmV2aWV3IHZpZXcgc2VlIGl0LiAqL1xuZXhwb3J0IGludGVyZmFjZSBEdXBsaWNhdGVQYWlyIGV4dGVuZHMgQ2FuZGlkYXRlIHtcbiAgLyoqIFRoZSBmaWxlIG5hbWVzICh3aXRob3V0IGAubWRgKSBvZiBgYWAgYW5kIGBiYC4gKi9cbiAgdGl0bGVzOiBbc3RyaW5nLCBzdHJpbmddO1xuICAvKiogVGhlIG1hcmtlciBibG9ja3MgZWFjaCBub3RlIGhhcywgZmlsbGVkIG9yIG5vdC4gKi9cbiAgYmxvY2tzOiBbc3RyaW5nW10sIHN0cmluZ1tdXTtcbiAgLyoqIFdoaWNoIG9mIHRoZSB0d28gYSBtZXJnZSBrZWVwcy4gKi9cbiAgc3Vydml2b3I6IHN0cmluZztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBNZXJnZVJlc3VsdCB7XG4gIHN1cnZpdm9yOiBzdHJpbmc7XG4gIC8qKiBUaGUgbm90ZSB0aGF0IHdhcyBtb3ZlZCB0byB0aGUgdHJhc2guICovXG4gIHJlbW92ZWQ6IHN0cmluZztcbiAgLyoqIE90aGVyIG5vdGVzIHdob3NlIGxpbmtzIHRvIHRoZSByZW1vdmVkIG5vdGUgbm93IHBvaW50IGF0IHRoZSBzdXJ2aXZvci4gKi9cbiAgbGlua3NVcGRhdGVkOiBzdHJpbmdbXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTdW1tYXJpemVSZXN1bHQge1xuICBwYXRoOiBzdHJpbmc7XG4gIHdyaXR0ZW46IGJvb2xlYW47XG4gIC8qKiBXaHkgbm90aGluZyB3YXMgd3JpdHRlbiwgb3Igd2hpY2ggZ2VuZXJhdG9yIHdyb3RlIGl0LiAqL1xuICByZWFzb246ICdmZXdlciB0aGFuIHR3byBzb3VyY2VzJyB8ICd1bmNoYW5nZWQnIHwgJ21vZGVsLWZyZWUnIHwgJ2NvbW1hbmQnO1xuICBzb3VyY2VzOiBzdHJpbmdbXTtcbn1cblxuY29uc3QgQVVUT19ERUxBWV9NUyA9IDIwMDA7XG5jb25zdCBQUkVGSVggPSAnW21lZXRpbmctbWVyZ2VdJztcbmNvbnN0IGVycm9yVGV4dCA9IChlOiB1bmtub3duKTogc3RyaW5nID0+IChlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSkpO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBNZWV0aW5nTWVyZ2VQbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuICBzZXR0aW5nczogU2V0dGluZ3MgPSBtZXJnZVNldHRpbmdzKG51bGwpO1xuICBwcml2YXRlIHRpbWVycyA9IG5ldyBNYXA8c3RyaW5nLCBSZXR1cm5UeXBlPHR5cGVvZiBzZXRUaW1lb3V0Pj4oKTtcbiAgLyoqIFRoZSBzb3VyY2UgaGFzaCBsYXN0IHdyaXR0ZW4gcGVyIG5vdGUsIHNvIGEgd3JpdGUgb2Ygb3VycyBuZXZlciBzdGFydHMgYW5vdGhlci4gKi9cbiAgcHJpdmF0ZSB3cml0dGVuID0gbmV3IE1hcDxzdHJpbmcsIHN0cmluZz4oKTtcbiAgcHJpdmF0ZSBydW5uaW5nID0gbmV3IFNldDxzdHJpbmc+KCk7XG5cbiAgYXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuc2V0dGluZ3MgPSBtZXJnZVNldHRpbmdzKGF3YWl0IHRoaXMubG9hZERhdGEoKSk7XG4gICAgdGhpcy5yZWdpc3RlclZpZXcoVklFV19UWVBFLCAobGVhZjogV29ya3NwYWNlTGVhZikgPT4gbmV3IFJldmlld1ZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnZmluZC1kdXBsaWNhdGVzJywgbmFtZTogJ0ZpbmQgZHVwbGljYXRlIG1lZXRpbmdzJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5vcGVuUmV2aWV3KGZhbHNlKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ2ZpbmQtZHVwbGljYXRlcy1zaWRlYmFyJywgbmFtZTogJ09wZW4gZHVwbGljYXRlIG1lZXRpbmdzIGluIHJpZ2h0IHNpZGViYXInLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLm9wZW5SZXZpZXcodHJ1ZSkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHtcbiAgICAgIGlkOiAnc3VtbWFyaXplLW5vdGUnLFxuICAgICAgbmFtZTogJ0NvbWJpbmUgc3VtbWFyaWVzIGluIHRoaXMgbm90ZScsXG4gICAgICBjaGVja0NhbGxiYWNrOiAoY2hlY2tpbmc6IGJvb2xlYW4pID0+IHtcbiAgICAgICAgY29uc3QgZmlsZSA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRBY3RpdmVGaWxlKCk7XG4gICAgICAgIGlmICghZmlsZSB8fCAhdGhpcy5pc01lZXRpbmdGaWxlKGZpbGUpKSByZXR1cm4gZmFsc2U7XG4gICAgICAgIGlmICghY2hlY2tpbmcpIHZvaWQgdGhpcy5zdW1tYXJpemVDb21tYW5kKGZpbGUucGF0aCk7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgfSxcbiAgICB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3N1bW1hcml6ZS1hbGwnLCBuYW1lOiAnQ29tYmluZSBzdW1tYXJpZXMgaW4gYWxsIG1lZXRpbmdzJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5zdW1tYXJpemVBbGwoKSB9KTtcbiAgICB0aGlzLmFkZFNldHRpbmdUYWIobmV3IE1lZXRpbmdNZXJnZVNldHRpbmdUYWIodGhpcy5hcHAsIHRoaXMpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAudmF1bHQub24oJ21vZGlmeScsIChmaWxlKSA9PiB0aGlzLnNjaGVkdWxlU3VtbWFyeShmaWxlKSkpO1xuICAgIHRoaXMucmVnaXN0ZXJNYXJrZG93blBvc3RQcm9jZXNzb3IoKGVsLCBjdHgpID0+IHRoaXMuZm9sZFNvdXJjZXMoZWwsIGN0eCkpO1xuICAgIHRoaXMucmVnaXN0ZXIoKCkgPT4ge1xuICAgICAgZm9yIChjb25zdCB0IG9mIHRoaXMudGltZXJzLnZhbHVlcygpKSBjbGVhclRpbWVvdXQodCk7XG4gICAgICB0aGlzLnRpbWVycy5jbGVhcigpO1xuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgdXBkYXRlKHBhdGNoOiBQYXJ0aWFsPFNldHRpbmdzPik6IFByb21pc2U8dm9pZD4ge1xuICAgIE9iamVjdC5hc3NpZ24odGhpcy5zZXR0aW5ncywgcGF0Y2gpO1xuICAgIGF3YWl0IHRoaXMuc2F2ZURhdGEodGhpcy5zZXR0aW5ncyk7XG4gIH1cblxuICBhc3luYyByZXNldFNldHRpbmdzKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuc2V0dGluZ3MgPSBtZXJnZVNldHRpbmdzKG51bGwpO1xuICAgIGF3YWl0IHRoaXMuc2F2ZURhdGEodGhpcy5zZXR0aW5ncyk7XG4gIH1cblxuICAvLyAtLS0tIFRoZSBwdWJsaWMgQVBJOiBhcHAucGx1Z2lucy5wbHVnaW5zWydoZWxlbml0ZS1tZWV0aW5nLW1lcmdlJ10uZmluZER1cGxpY2F0ZXMoKSBhbmQgc28gb24uIC0tLS1cblxuICAvKiogRXZlcnkgcGFpciBvZiBtZWV0aW5nIG5vdGVzIHRoYXQgbG9vayBsaWtlIHRoZSBzYW1lIG1lZXRpbmcsIG5ld2VzdCBmaXJzdC4gKi9cbiAgYXN5bmMgZmluZER1cGxpY2F0ZXMoKTogUHJvbWlzZTxEdXBsaWNhdGVQYWlyW10+IHtcbiAgICBjb25zdCBub3RlcyA9IHRoaXMubWVldGluZ05vdGVzKCk7XG4gICAgY29uc3QgYnlQYXRoID0gbmV3IE1hcChub3Rlcy5tYXAoKG4pID0+IFtuLnBhdGgsIG5dKSk7XG4gICAgY29uc3QgcGFpcnMgPSBmaW5kRHVwbGljYXRlcyhub3RlcywgeyB0aW1lV2luZG93OiB0aGlzLnNldHRpbmdzLnRpbWVXaW5kb3csIHRpdGxlVGhyZXNob2xkOiB0aGlzLnNldHRpbmdzLnRpdGxlVGhyZXNob2xkIH0pO1xuICAgIGNvbnN0IGJsb2NrTmFtZXMgPSBhc3luYyAocGF0aDogc3RyaW5nKSA9PiB7XG4gICAgICBjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0RmlsZUJ5UGF0aChwYXRoKTtcbiAgICAgIHJldHVybiBmaWxlID8gWy4uLm5ldyBTZXQoZmluZEJsb2Nrcyhhd2FpdCB0aGlzLmFwcC52YXVsdC5jYWNoZWRSZWFkKGZpbGUpKS5tYXAoKGIpID0+IGIubmFtZSkpXSA6IFtdO1xuICAgIH07XG4gICAgcmV0dXJuIFByb21pc2UuYWxsKFxuICAgICAgcGFpcnMubWFwKGFzeW5jIChwKSA9PiB7XG4gICAgICAgIGNvbnN0IGEgPSBieVBhdGguZ2V0KHAuYSkhO1xuICAgICAgICBjb25zdCBiID0gYnlQYXRoLmdldChwLmIpITtcbiAgICAgICAgcmV0dXJuIHsgLi4ucCwgdGl0bGVzOiBbYS5iYXNlbmFtZSwgYi5iYXNlbmFtZV0sIGJsb2NrczogW2F3YWl0IGJsb2NrTmFtZXMocC5hKSwgYXdhaXQgYmxvY2tOYW1lcyhwLmIpXSwgc3Vydml2b3I6IGNob29zZVN1cnZpdm9yKGEsIGIpLnN1cnZpdm9yLnBhdGggfSBhcyBEdXBsaWNhdGVQYWlyO1xuICAgICAgfSksXG4gICAgKTtcbiAgfVxuXG4gIC8qKlxuICAgKiBNZXJnZXMgdHdvIG5vdGVzIG9mIG9uZSBtZWV0aW5nOiB0aGUgc3Vydml2b3IgKGV2ZW50IGlkLCB0aGVuIG1vcmUgYXR0ZW5kZWVzLCB0aGVuIG9sZGVyKSBnZXRzIHRoZSBvdGhlcidzXG4gICAqIHByb3BlcnRpZXMsIG1hcmtlciBibG9ja3MgYW5kIGh1bWFuLXdyaXR0ZW4gbGluZXM7IGxpbmtzIHRvIHRoZSBvdGhlciBwb2ludCBhdCB0aGUgc3Vydml2b3I7IHRoZSBvdGhlciBnb2VzIHRvIHRoZVxuICAgKiB0cmFzaC4gVGhlbiB0aGUgc3Vydml2b3IncyBzdW1tYXJ5IGlzIGNvbWJpbmVkIGFnYWluLlxuICAgKi9cbiAgYXN5bmMgbWVyZ2UocGF0aEE6IHN0cmluZywgcGF0aEI6IHN0cmluZyk6IFByb21pc2U8TWVyZ2VSZXN1bHQ+IHtcbiAgICBjb25zdCBmYSA9IHRoaXMucmVxdWlyZUZpbGUocGF0aEEpO1xuICAgIGNvbnN0IGZiID0gdGhpcy5yZXF1aXJlRmlsZShwYXRoQik7XG4gICAgaWYgKGZhID09PSBmYikgdGhyb3cgbmV3IEVycm9yKCdBIG5vdGUgY2Fubm90IGJlIG1lcmdlZCB3aXRoIGl0c2VsZi4nKTtcbiAgICBjb25zdCB7IHN1cnZpdm9yOiBzLCBsb3NlcjogbCB9ID0gY2hvb3NlU3Vydml2b3IodGhpcy50b05vdGUoZmEpLCB0aGlzLnRvTm90ZShmYikpO1xuICAgIGNvbnN0IHN1cnZpdm9yID0gdGhpcy5yZXF1aXJlRmlsZShzLnBhdGgpO1xuICAgIGNvbnN0IGxvc2VyID0gdGhpcy5yZXF1aXJlRmlsZShsLnBhdGgpO1xuICAgIGNvbnN0IGxvc2VyVGV4dCA9IGF3YWl0IHRoaXMuYXBwLnZhdWx0LnJlYWQobG9zZXIpO1xuICAgIGNvbnN0IHsgZnJvbnRtYXR0ZXIsIGJvZHk6IGxvc2VyQm9keSB9ID0gc3BsaXRGcm9udG1hdHRlcihsb3NlclRleHQpO1xuICAgIC8vIFJlYWQgdGhlIGxvc2VyJ3MgcHJvcGVydGllcyBmcm9tIGl0cyB0ZXh0LCBub3QgdGhlIGNhY2hlLCB3aGljaCBtYXkgbGFnIGEgd3JpdGUganVzdCBtYWRlLlxuICAgIGxldCBsb3NlclByb3BzOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiA9IHt9O1xuICAgIGlmIChmcm9udG1hdHRlcikge1xuICAgICAgY29uc3QgeWFtbCA9IGZyb250bWF0dGVyLnJlcGxhY2UoL14tLS1cXHI/XFxuLywgJycpLnJlcGxhY2UoL1xccj9cXG4/LS0tWyBcXHRdKlxccj9cXG4/JC8sICcnKTtcbiAgICAgIGNvbnN0IHBhcnNlZCA9IHBhcnNlWWFtbCh5YW1sKTtcbiAgICAgIGlmIChwYXJzZWQgJiYgdHlwZW9mIHBhcnNlZCA9PT0gJ29iamVjdCcpIGxvc2VyUHJvcHMgPSBwYXJzZWQgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj47XG4gICAgfVxuICAgIGNvbnN0IG1jID0gdGhpcy5hcHAubWV0YWRhdGFDYWNoZTtcbiAgICBjb25zdCBpc0xvc2VyID0gKGZyb206IHN0cmluZykgPT4gKHRhcmdldDogc3RyaW5nKSA9PiB7XG4gICAgICBjb25zdCBkZXN0ID0gbWMuZ2V0Rmlyc3RMaW5rcGF0aERlc3QodGFyZ2V0LCBmcm9tKSA/PyBtYy5nZXRGaXJzdExpbmtwYXRoRGVzdCh0YXJnZXQucmVwbGFjZSgvXFwubWQkL2ksICcnKSwgZnJvbSk7XG4gICAgICByZXR1cm4gZGVzdD8ucGF0aCA9PT0gbG9zZXIucGF0aDtcbiAgICB9O1xuICAgIGNvbnN0IHRhcmdldHMgPSAoZnJvbTogc3RyaW5nKSA9PiAoeyB3aWtpOiBtYy5maWxlVG9MaW5rdGV4dChzdXJ2aXZvciwgZnJvbSwgdHJ1ZSksIG1hcmtkb3duOiBzdXJ2aXZvci5wYXRoIH0pO1xuICAgIGNvbnN0IGxpbmtpbmcgPSBPYmplY3QuZW50cmllcyhtYy5yZXNvbHZlZExpbmtzKVxuICAgICAgLmZpbHRlcigoW2Zyb20sIHRvXSkgPT4gdG9bbG9zZXIucGF0aF0gJiYgZnJvbSAhPT0gbG9zZXIucGF0aCAmJiBmcm9tICE9PSBzdXJ2aXZvci5wYXRoKVxuICAgICAgLm1hcCgoW2Zyb21dKSA9PiBmcm9tKTtcblxuICAgIGF3YWl0IHRoaXMuYXBwLnZhdWx0LnByb2Nlc3Moc3Vydml2b3IsICh0ZXh0KSA9PiB7XG4gICAgICBjb25zdCBvd24gPSBzcGxpdEZyb250bWF0dGVyKHRleHQpO1xuICAgICAgcmV0dXJuIG93bi5mcm9udG1hdHRlciArIHJld3JpdGVMaW5rcyhtZXJnZUJvZGllcyhvd24uYm9keSwgbG9zZXJCb2R5KSwgaXNMb3NlcihzdXJ2aXZvci5wYXRoKSwgdGFyZ2V0cyhzdXJ2aXZvci5wYXRoKSk7XG4gICAgfSk7XG4gICAgYXdhaXQgdGhpcy5hcHAuZmlsZU1hbmFnZXIucHJvY2Vzc0Zyb250TWF0dGVyKHN1cnZpdm9yLCAoZm06IFJlY29yZDxzdHJpbmcsIHVua25vd24+KSA9PiB7XG4gICAgICBjb25zdCBtZXJnZWQgPSBtZXJnZUZyb250bWF0dGVyKGZtLCBsb3NlclByb3BzKTtcbiAgICAgIGNvbnN0IGxvc2VyS2V5ID0gbGlua1RhcmdldChsb3Nlci5iYXNlbmFtZSk7XG4gICAgICBpZiAoQXJyYXkuaXNBcnJheShtZXJnZWRbJ01lcmdlLUtlcHQnXSkpIG1lcmdlZFsnTWVyZ2UtS2VwdCddID0gKG1lcmdlZFsnTWVyZ2UtS2VwdCddIGFzIHVua25vd25bXSkuZmlsdGVyKCh2KSA9PiBsaW5rVGFyZ2V0KFN0cmluZyh2KSkgIT09IGxvc2VyS2V5KTtcbiAgICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKG1lcmdlZCkpIGZtW2tdID0gdjtcbiAgICB9KTtcbiAgICBjb25zdCB1cGRhdGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgZnJvbSBvZiBsaW5raW5nKSB7XG4gICAgICBjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0RmlsZUJ5UGF0aChmcm9tKTtcbiAgICAgIGlmICghZmlsZSkgY29udGludWU7XG4gICAgICBhd2FpdCB0aGlzLmFwcC52YXVsdC5wcm9jZXNzKGZpbGUsICh0ZXh0KSA9PiByZXdyaXRlTGlua3ModGV4dCwgaXNMb3Nlcihmcm9tKSwgdGFyZ2V0cyhmcm9tKSkpO1xuICAgICAgdXBkYXRlZC5wdXNoKGZyb20pO1xuICAgIH1cbiAgICBjb25zdCBmbSA9IHRoaXMuYXBwLmZpbGVNYW5hZ2VyIGFzIHVua25vd24gYXMgeyB0cmFzaEZpbGU/OiAoZjogVEZpbGUpID0+IFByb21pc2U8dm9pZD4gfTtcbiAgICBpZiAodHlwZW9mIGZtLnRyYXNoRmlsZSA9PT0gJ2Z1bmN0aW9uJykgYXdhaXQgZm0udHJhc2hGaWxlKGxvc2VyKTtcbiAgICBlbHNlIGF3YWl0IHRoaXMuYXBwLnZhdWx0LnRyYXNoKGxvc2VyLCB0cnVlKTtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgdGhpcy5zdW1tYXJpemUoc3Vydml2b3IucGF0aCk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgY29uc29sZS53YXJuKFBSRUZJWCwgJ21lcmdlZCwgYnV0IGNvdWxkIG5vdCBjb21iaW5lIHRoZSBzdW1tYXJpZXMnLCBlKTtcbiAgICB9XG4gICAgcmV0dXJuIHsgc3Vydml2b3I6IHN1cnZpdm9yLnBhdGgsIHJlbW92ZWQ6IGxvc2VyLnBhdGgsIGxpbmtzVXBkYXRlZDogdXBkYXRlZCB9O1xuICB9XG5cbiAgLyoqIFJlbWVtYmVycyBpbiBib3RoIG5vdGVzIChgTWVyZ2UtS2VwdGApIHRoYXQgdGhleSBhcmUgZGlmZmVyZW50IG1lZXRpbmdzLCBzbyB0aGV5IGFyZSBub3Qgb2ZmZXJlZCBhZ2Fpbi4gKi9cbiAgYXN5bmMga2VlcFNlcGFyYXRlKHBhdGhBOiBzdHJpbmcsIHBhdGhCOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBmYSA9IHRoaXMucmVxdWlyZUZpbGUocGF0aEEpO1xuICAgIGNvbnN0IGZiID0gdGhpcy5yZXF1aXJlRmlsZShwYXRoQik7XG4gICAgY29uc3QgcmVtZW1iZXIgPSBhc3luYyAoZmlsZTogVEZpbGUsIG90aGVyOiBURmlsZSkgPT4ge1xuICAgICAgY29uc3QgbGluayA9IGBbWyR7dGhpcy5hcHAubWV0YWRhdGFDYWNoZS5maWxlVG9MaW5rdGV4dChvdGhlciwgZmlsZS5wYXRoLCB0cnVlKX1dXWA7XG4gICAgICBhd2FpdCB0aGlzLmFwcC5maWxlTWFuYWdlci5wcm9jZXNzRnJvbnRNYXR0ZXIoZmlsZSwgKGZtOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikgPT4ge1xuICAgICAgICBjb25zdCBjdXIgPSBmbVsnTWVyZ2UtS2VwdCddO1xuICAgICAgICBjb25zdCBsaXN0ID0gQXJyYXkuaXNBcnJheShjdXIpID8gWy4uLmN1cl0gOiBjdXIgPyBbY3VyXSA6IFtdO1xuICAgICAgICBpZiAoIWxpc3Quc29tZSgodikgPT4gbGlua1RhcmdldChTdHJpbmcodikpID09PSBsaW5rVGFyZ2V0KGxpbmspIHx8IGxpbmtUYXJnZXQoU3RyaW5nKHYpKSA9PT0gb3RoZXIuYmFzZW5hbWUudG9Mb3dlckNhc2UoKSkpIGxpc3QucHVzaChsaW5rKTtcbiAgICAgICAgZm1bJ01lcmdlLUtlcHQnXSA9IGxpc3Q7XG4gICAgICB9KTtcbiAgICB9O1xuICAgIGF3YWl0IHJlbWVtYmVyKGZhLCBmYik7XG4gICAgYXdhaXQgcmVtZW1iZXIoZmIsIGZhKTtcbiAgfVxuXG4gIC8qKlxuICAgKiBXcml0ZXMgdGhlIGNvbWJpbmVkIHN1bW1hcnkgYmxvY2sgb2YgYSBub3RlIHdpdGggdHdvIG9yIG1vcmUgZmlsbGVkIHNvdXJjZSBibG9ja3MsIGFuZCBpdHMgYFN1bW1hcnktU291cmNlc2AgYW5kXG4gICAqIGBTdW1tYXJ5LUhhc2hgIHByb3BlcnRpZXMuIFdpdGggYGZvcmNlOiBmYWxzZWAgaXQgZG9lcyBub3RoaW5nIHdoaWxlIHRoZSBzb3VyY2VzIGFyZSB1bmNoYW5nZWQuXG4gICAqL1xuICBhc3luYyBzdW1tYXJpemUocGF0aDogc3RyaW5nLCBvOiB7IGZvcmNlPzogYm9vbGVhbiB9ID0ge30pOiBQcm9taXNlPFN1bW1hcml6ZVJlc3VsdD4ge1xuICAgIGNvbnN0IGZpbGUgPSB0aGlzLnJlcXVpcmVGaWxlKHBhdGgpO1xuICAgIGNvbnN0IHRleHQgPSBhd2FpdCB0aGlzLmFwcC52YXVsdC5yZWFkKGZpbGUpO1xuICAgIGNvbnN0IGJsb2NrcyA9IHNvdXJjZUJsb2Nrcyh0ZXh0LCB0aGlzLnNldHRpbmdzLnNvdXJjZXMpO1xuICAgIGNvbnN0IHNvdXJjZXMgPSBibG9ja3MubWFwKChiKSA9PiBiLm5hbWUpO1xuICAgIGlmIChibG9ja3MubGVuZ3RoIDwgMikgcmV0dXJuIHsgcGF0aCwgd3JpdHRlbjogZmFsc2UsIHJlYXNvbjogJ2Zld2VyIHRoYW4gdHdvIHNvdXJjZXMnLCBzb3VyY2VzIH07XG4gICAgY29uc3QgaGFzaCA9IHNvdXJjZUhhc2goYmxvY2tzKTtcbiAgICBjb25zdCBoYXNTdW1tYXJ5ID0gZmluZEJsb2NrcyhzcGxpdEZyb250bWF0dGVyKHRleHQpLmJvZHkpLnNvbWUoKGIpID0+IGIubmFtZSA9PT0gU1VNTUFSWSk7XG4gICAgY29uc3Qgc2F2ZWQgPSB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlKT8uZnJvbnRtYXR0ZXI/LlsnU3VtbWFyeS1IYXNoJ107XG4gICAgaWYgKG8uZm9yY2UgPT09IGZhbHNlICYmIGhhc1N1bW1hcnkgJiYgKHNhdmVkID09PSBoYXNoIHx8IHRoaXMud3JpdHRlbi5nZXQocGF0aCkgPT09IGhhc2gpKSByZXR1cm4geyBwYXRoLCB3cml0dGVuOiBmYWxzZSwgcmVhc29uOiAndW5jaGFuZ2VkJywgc291cmNlcyB9O1xuICAgIGlmICh0aGlzLnJ1bm5pbmcuaGFzKHBhdGgpKSByZXR1cm4geyBwYXRoLCB3cml0dGVuOiBmYWxzZSwgcmVhc29uOiAndW5jaGFuZ2VkJywgc291cmNlcyB9O1xuICAgIHRoaXMucnVubmluZy5hZGQocGF0aCk7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHsgc3VtbWFyeSwgYnkgfSA9IGF3YWl0IHRoaXMuZ2VuZXJhdGUoYmxvY2tzKTtcbiAgICAgIHRoaXMud3JpdHRlbi5zZXQocGF0aCwgaGFzaCk7XG4gICAgICBhd2FpdCB0aGlzLmFwcC52YXVsdC5wcm9jZXNzKGZpbGUsIChjdXIpID0+IHdyaXRlU3VtbWFyeShjdXIsIHN1bW1hcnlDb250ZW50KHN1bW1hcnksIGJsb2NrcykpKTtcbiAgICAgIGF3YWl0IHRoaXMuYXBwLmZpbGVNYW5hZ2VyLnByb2Nlc3NGcm9udE1hdHRlcihmaWxlLCAoZm06IFJlY29yZDxzdHJpbmcsIHVua25vd24+KSA9PiB7XG4gICAgICAgIGZtWydTdW1tYXJ5LVNvdXJjZXMnXSA9IHNvdXJjZXM7XG4gICAgICAgIGZtWydTdW1tYXJ5LUhhc2gnXSA9IGhhc2g7XG4gICAgICB9KTtcbiAgICAgIHJldHVybiB7IHBhdGgsIHdyaXR0ZW46IHRydWUsIHJlYXNvbjogYnksIHNvdXJjZXMgfTtcbiAgICB9IGZpbmFsbHkge1xuICAgICAgdGhpcy5ydW5uaW5nLmRlbGV0ZShwYXRoKTtcbiAgICB9XG4gIH1cblxuICAvLyAtLS0tIEV2ZXJ5dGhpbmcgZWxzZS4gLS0tLVxuXG4gIGlzTWVldGluZ0ZpbGUoZmlsZTogVEZpbGUpOiBib29sZWFuIHtcbiAgICByZXR1cm4gZmlsZS5leHRlbnNpb24gPT09ICdtZCcgJiYgaXNNZWV0aW5nKGZpbGUucGF0aCwgdGhpcy5hcHAubWV0YWRhdGFDYWNoZS5nZXRGaWxlQ2FjaGUoZmlsZSk/LmZyb250bWF0dGVyLCB0aGlzLnNldHRpbmdzKTtcbiAgfVxuXG4gIHByaXZhdGUgdG9Ob3RlKGZpbGU6IFRGaWxlKTogTWVldGluZ05vdGUge1xuICAgIHJldHVybiB0b01lZXRpbmdOb3RlKGZpbGUucGF0aCwgdGhpcy5hcHAubWV0YWRhdGFDYWNoZS5nZXRGaWxlQ2FjaGUoZmlsZSk/LmZyb250bWF0dGVyLCBmaWxlLnN0YXQuY3RpbWUsIHRoaXMuc2V0dGluZ3MpO1xuICB9XG5cbiAgbWVldGluZ05vdGVzKCk6IE1lZXRpbmdOb3RlW10ge1xuICAgIHJldHVybiB0aGlzLmFwcC52YXVsdC5nZXRNYXJrZG93bkZpbGVzKCkuZmlsdGVyKChmKSA9PiB0aGlzLmlzTWVldGluZ0ZpbGUoZikpLm1hcCgoZikgPT4gdGhpcy50b05vdGUoZikpO1xuICB9XG5cbiAgcHJpdmF0ZSByZXF1aXJlRmlsZShwYXRoOiBzdHJpbmcpOiBURmlsZSB7XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEZpbGVCeVBhdGgocGF0aCk7XG4gICAgaWYgKCFmaWxlIHx8IGZpbGUuZXh0ZW5zaW9uICE9PSAnbWQnKSB0aHJvdyBuZXcgRXJyb3IoYE5vIG5vdGUgYXQgJHtwYXRofS5gKTtcbiAgICByZXR1cm4gZmlsZTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgZ2VuZXJhdGUoYmxvY2tzOiBSZXR1cm5UeXBlPHR5cGVvZiBzb3VyY2VCbG9ja3M+KTogUHJvbWlzZTx7IHN1bW1hcnk6IHN0cmluZzsgYnk6ICdtb2RlbC1mcmVlJyB8ICdjb21tYW5kJyB9PiB7XG4gICAgaWYgKHRoaXMuc2V0dGluZ3MuZ2VuZXJhdG9yID09PSAnY29tbWFuZCcgJiYgUGxhdGZvcm0uaXNEZXNrdG9wQXBwICYmIHRoaXMuc2V0dGluZ3MuY29tbWFuZC50cmltKCkpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IGFkYXB0ZXIgPSB0aGlzLmFwcC52YXVsdC5hZGFwdGVyIGFzIHsgZ2V0QmFzZVBhdGg/OiAoKSA9PiBzdHJpbmcgfTtcbiAgICAgICAgY29uc3Qgb3V0ID0gYXdhaXQgcnVuQ29tbWFuZCh0aGlzLnNldHRpbmdzLmNvbW1hbmQsIGNvbW1hbmRQcm9tcHQoYmxvY2tzKSwgeyBjd2Q6IGFkYXB0ZXIuZ2V0QmFzZVBhdGg/LigpLCB0aW1lb3V0TXM6IENPTU1BTkRfVElNRU9VVF9NUyB9KTtcbiAgICAgICAgcmV0dXJuIHsgc3VtbWFyeTogY2xlYW5Db21tYW5kT3V0cHV0KG91dCksIGJ5OiAnY29tbWFuZCcgfTtcbiAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgY29uc29sZS53YXJuKFBSRUZJWCwgYHRoZSBzdW1tYXJ5IGNvbW1hbmQgZmFpbGVkICgke2Vycm9yVGV4dChlKX0pOyB1c2VkIHRoZSBtb2RlbC1mcmVlIHN1bW1hcnkgaW5zdGVhZGApO1xuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4geyBzdW1tYXJ5OiBtb2RlbEZyZWVTdW1tYXJ5KGJsb2NrcyksIGJ5OiAnbW9kZWwtZnJlZScgfTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5SZXZpZXcoc2lkZWJhcjogYm9vbGVhbik6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHdzID0gdGhpcy5hcHAud29ya3NwYWNlO1xuICAgIGNvbnN0IG9wZW4gPSB3cy5nZXRMZWF2ZXNPZlR5cGUoVklFV19UWVBFKVswXTtcbiAgICBjb25zdCBsZWFmID0gb3BlbiA/PyAoc2lkZWJhciA/IHdzLmdldFJpZ2h0TGVhZihmYWxzZSkgOiB3cy5nZXRMZWFmKCd0YWInKSk7XG4gICAgaWYgKCFsZWFmKSByZXR1cm47XG4gICAgaWYgKCFvcGVuKSBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfVFlQRSwgc3RhdGU6IHt9LCBhY3RpdmU6IHRydWUgfSk7XG4gICAgd3MucmV2ZWFsTGVhZihsZWFmKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgc3VtbWFyaXplQ29tbWFuZChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgciA9IGF3YWl0IHRoaXMuc3VtbWFyaXplKHBhdGgpO1xuICAgICAgaWYgKHIud3JpdHRlbikgbm90aWZ5KGBDb21iaW5lZCAke3Iuc291cmNlcy5sZW5ndGh9IHN1bW1hcmllcyR7ci5yZWFzb24gPT09ICdjb21tYW5kJyA/ICcgd2l0aCB0aGUgc3VtbWFyeSBjb21tYW5kJyA6ICcnfS5gLCAnc3VjY2VzcycpO1xuICAgICAgZWxzZSBub3RpZnkoci5zb3VyY2VzLmxlbmd0aCA/ICdUaGlzIG5vdGUgaGFzIG9ubHkgb25lIGZpbGxlZCBzdW1tYXJ5OyB0aGVyZSBpcyBub3RoaW5nIHRvIGNvbWJpbmUuJyA6ICdUaGlzIG5vdGUgaGFzIG5vIGZpbGxlZCBzdW1tYXJpZXMgdG8gY29tYmluZS4nKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBub3RpZnkoYENvdWxkIG5vdCBjb21iaW5lIHRoZSBzdW1tYXJpZXM6ICR7ZXJyb3JUZXh0KGUpfWAsICdlcnJvcicpO1xuICAgIH1cbiAgfVxuXG4gIC8qKiBDb3VudHMgdGhlIG5vdGVzIHdob3NlIHN1bW1hcnkgaXMgbWlzc2luZyBvciBvdXQgb2YgZGF0ZSwgYXNrcywgdGhlbiBjb21iaW5lcyB0aGVtIHdpdGggYSBwcm9ncmVzcyBub3RpY2UuICovXG4gIGFzeW5jIHN1bW1hcml6ZUFsbCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCB0b2RvOiBzdHJpbmdbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgZmlsZSBvZiB0aGlzLmFwcC52YXVsdC5nZXRNYXJrZG93bkZpbGVzKCkpIHtcbiAgICAgIGlmICghdGhpcy5pc01lZXRpbmdGaWxlKGZpbGUpKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHRleHQgPSBhd2FpdCB0aGlzLmFwcC52YXVsdC5jYWNoZWRSZWFkKGZpbGUpO1xuICAgICAgY29uc3QgYmxvY2tzID0gc291cmNlQmxvY2tzKHRleHQsIHRoaXMuc2V0dGluZ3Muc291cmNlcyk7XG4gICAgICBpZiAoYmxvY2tzLmxlbmd0aCA8IDIpIGNvbnRpbnVlO1xuICAgICAgY29uc3Qgc2F2ZWQgPSB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlKT8uZnJvbnRtYXR0ZXI/LlsnU3VtbWFyeS1IYXNoJ107XG4gICAgICBjb25zdCBoYXNTdW1tYXJ5ID0gZmluZEJsb2Nrcyh0ZXh0KS5zb21lKChiKSA9PiBiLm5hbWUgPT09IFNVTU1BUlkpO1xuICAgICAgaWYgKCFoYXNTdW1tYXJ5IHx8IHNhdmVkICE9PSBzb3VyY2VIYXNoKGJsb2NrcykpIHRvZG8ucHVzaChmaWxlLnBhdGgpO1xuICAgIH1cbiAgICBpZiAoIXRvZG8ubGVuZ3RoKSB7XG4gICAgICBub3RpZnkoJ0V2ZXJ5IG1lZXRpbmcgbm90ZSB3aXRoIHR3byBvciBtb3JlIHN1bW1hcmllcyBhbHJlYWR5IGhhcyBhbiB1cC10by1kYXRlIGNvbWJpbmVkIHN1bW1hcnkuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IG4gPSB0b2RvLmxlbmd0aDtcbiAgICBjb25zdCBvayA9IGF3YWl0IGNvbmZpcm0odGhpcy5hcHAsIHtcbiAgICAgIHRpdGxlOiAnQ29tYmluZSBzdW1tYXJpZXMnLFxuICAgICAgbWVzc2FnZTogYENvbWJpbmUgdGhlIHN1bW1hcmllcyBpbiAke259IG1lZXRpbmcgbm90ZSR7biA9PT0gMSA/ICcnIDogJ3MnfT8gRWFjaCBnZXRzIGEgU3VtbWFyeSBibG9jayBhbmQgdHdvIHByb3BlcnRpZXM7IG5vdGhpbmcgZWxzZSBpbiB0aGUgbm90ZXMgY2hhbmdlcy5gLFxuICAgICAgYWN0aW9uOiAnQ29tYmluZSBzdW1tYXJpZXMnLFxuICAgIH0pO1xuICAgIGlmICghb2spIHJldHVybjtcbiAgICBjb25zdCBwcm9ncmVzcyA9IG5vdGlmeShgQ29tYmluaW5nIHN1bW1hcmllczogMCBvZiAke259YCwgJ2luZm8nLCAwKTtcbiAgICBsZXQgZG9uZSA9IDA7XG4gICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgcGF0aCBvZiB0b2RvKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCB0aGlzLnN1bW1hcml6ZShwYXRoKTtcbiAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgZmFpbGVkLnB1c2gocGF0aCk7XG4gICAgICAgIGNvbnNvbGUud2FybihQUkVGSVgsIGBjb3VsZCBub3QgY29tYmluZSB0aGUgc3VtbWFyaWVzIGluICR7cGF0aH1gLCBlKTtcbiAgICAgIH1cbiAgICAgIHByb2dyZXNzLnNldFRleHQoYENvbWJpbmluZyBzdW1tYXJpZXM6ICR7Kytkb25lfSBvZiAke259YCk7XG4gICAgfVxuICAgIHByb2dyZXNzLmhpZGUoKTtcbiAgICBpZiAoZmFpbGVkLmxlbmd0aCkgbm90aWZ5KGBDb21iaW5lZCBzdW1tYXJpZXMgaW4gJHtuIC0gZmFpbGVkLmxlbmd0aH0gb2YgJHtufSBub3Rlcy4gJHtmYWlsZWQubGVuZ3RofSBmYWlsZWQ7IHNlZSB0aGUgY29uc29sZS5gLCAnZXJyb3InKTtcbiAgICBlbHNlIG5vdGlmeShgQ29tYmluZWQgc3VtbWFyaWVzIGluICR7bn0gbm90ZSR7biA9PT0gMSA/ICcnIDogJ3MnfS5gLCAnc3VjY2VzcycpO1xuICB9XG5cbiAgLyoqIEFmdGVyIGEgbWVldGluZyBub3RlIGNoYW5nZXMsIGNvbWJpbmUgaXRzIHN1bW1hcmllcyBhZ2FpbiBvbmNlIHRoZSB3cml0ZXMgaGF2ZSBzZXR0bGVkLCBpZiBpdHMgc291cmNlcyBjaGFuZ2VkLiAqL1xuICBwcml2YXRlIHNjaGVkdWxlU3VtbWFyeShmaWxlOiB1bmtub3duKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnNldHRpbmdzLmF1dG9Pbk1vZGlmeSB8fCAhKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkgfHwgZmlsZS5leHRlbnNpb24gIT09ICdtZCcpIHJldHVybjtcbiAgICBjb25zdCBwYXRoID0gZmlsZS5wYXRoO1xuICAgIGNsZWFyVGltZW91dCh0aGlzLnRpbWVycy5nZXQocGF0aCkpO1xuICAgIHRoaXMudGltZXJzLnNldChcbiAgICAgIHBhdGgsXG4gICAgICBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgICAgdGhpcy50aW1lcnMuZGVsZXRlKHBhdGgpO1xuICAgICAgICBjb25zdCBub3cgPSB0aGlzLmFwcC52YXVsdC5nZXRGaWxlQnlQYXRoKHBhdGgpO1xuICAgICAgICBpZiAoIW5vdyB8fCAhdGhpcy5pc01lZXRpbmdGaWxlKG5vdykgfHwgdGhpcy5ydW5uaW5nLmhhcyhwYXRoKSkgcmV0dXJuO1xuICAgICAgICB0aGlzLnN1bW1hcml6ZShwYXRoLCB7IGZvcmNlOiBmYWxzZSB9KS5jYXRjaCgoZSkgPT4gY29uc29sZS53YXJuKFBSRUZJWCwgYGNvdWxkIG5vdCBjb21iaW5lIHRoZSBzdW1tYXJpZXMgaW4gJHtwYXRofWAsIGUpKTtcbiAgICAgIH0sIEFVVE9fREVMQVlfTVMpLFxuICAgICk7XG4gIH1cblxuICAvKiogUmVhZGluZyB2aWV3OiBzb3VyY2Ugc2VjdGlvbnMgc3RhcnQgY29sbGFwc2VkIHVuZGVyIHRoZWlyIGhlYWRpbmcsIGluIG5vdGVzIHdpdGggYSBjb21iaW5lZCBzdW1tYXJ5LiAqL1xuICBwcml2YXRlIGZvbGRTb3VyY2VzKGVsOiBIVE1MRWxlbWVudCwgY3R4OiBNYXJrZG93blBvc3RQcm9jZXNzb3JDb250ZXh0KTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnNldHRpbmdzLmZvbGRTb3VyY2VzKSByZXR1cm47XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEZpbGVCeVBhdGgoY3R4LnNvdXJjZVBhdGgpO1xuICAgIGlmICghZmlsZSB8fCAhdGhpcy5pc01lZXRpbmdGaWxlKGZpbGUpKSByZXR1cm47XG4gICAgY29uc3QgaW5mbyA9IGN0eC5nZXRTZWN0aW9uSW5mbyhlbCk7XG4gICAgaWYgKCFpbmZvIHx8ICFmaW5kQmxvY2tzKGluZm8udGV4dCkuc29tZSgoYikgPT4gYi5uYW1lID09PSBTVU1NQVJZKSkgcmV0dXJuO1xuICAgIGZvciAoY29uc3QgciBvZiBzb3VyY2VSYW5nZXMoaW5mby50ZXh0LCB0aGlzLnNldHRpbmdzLnNvdXJjZXMpKSB7XG4gICAgICBpZiAoaW5mby5saW5lU3RhcnQgPT09IHIuaGVhZGluZykge1xuICAgICAgICBlbC5hZGRDbGFzcygnbWVldGluZy1tZXJnZS1zb3VyY2UtaGVhZGluZycpO1xuICAgICAgICBlbC5zZXRBdHRyKCd0aXRsZScsICdTaG93IG9yIGhpZGUgdGhlIHNvdXJjZSBzdW1tYXJpZXMnKTtcbiAgICAgICAgZWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgICAgY29uc3QgdmlldyA9IGVsLmNsb3Nlc3QoJy5tYXJrZG93bi1wcmV2aWV3LXZpZXcnKTtcbiAgICAgICAgICB2aWV3Py50b2dnbGVDbGFzcygnbWVldGluZy1tZXJnZS1zb3VyY2VzLW9wZW4nLCAhdmlldy5oYXNDbGFzcygnbWVldGluZy1tZXJnZS1zb3VyY2VzLW9wZW4nKSk7XG4gICAgICAgIH0pO1xuICAgICAgfSBlbHNlIGlmIChpbmZvLmxpbmVTdGFydCA+IHIuaGVhZGluZyAmJiBpbmZvLmxpbmVTdGFydCA8PSByLnRvKSBlbC5hZGRDbGFzcygnbWVldGluZy1tZXJnZS1zb3VyY2UtYm9keScpO1xuICAgIH1cbiAgfVxufVxuIiwgIi8vIFJ1bm5pbmcgdGhlIHN1bW1hcnkgY29tbWFuZDogYSBzaGVsbCBjb21tYW5kIHRoYXQgcmVhZHMgdGhlIHByb21wdCBvbiBzdGRpbiBhbmQgd3JpdGVzIHRoZSBzdW1tYXJ5IHRvIHN0ZG91dC5cbi8vIE5vZGUgb25seSAoZGVza3RvcCk7IG5vIG9ic2lkaWFuIGltcG9ydCwgc28gaXQgaXMgdGVzdGVkIHdpdGggcmVhbCBwcm9jZXNzZXMuXG5pbXBvcnQgdHlwZSB7IENoaWxkUHJvY2VzcyB9IGZyb20gJ25vZGU6Y2hpbGRfcHJvY2Vzcyc7XG5cbmV4cG9ydCBjb25zdCBDT01NQU5EX1RJTUVPVVRfTVMgPSAxMjBfMDAwO1xuXG4vKipcbiAqIFJ1bnMgYGNvbW1hbmRgIGluIHRoZSB1c2VyJ3MgbG9naW4gc2hlbGwgKHNvIGEgdG9vbCBpbnN0YWxsZWQgaW4gdGhlaXIgcHJvZmlsZSdzIFBBVEggaXMgZm91bmQpLCB3cml0ZXMgYGlucHV0YCB0b1xuICogaXRzIHN0ZGluIGFuZCByZXNvbHZlcyB0byBpdHMgc3Rkb3V0LiBSZWplY3RzIHdoZW4gaXQgY2Fubm90IHN0YXJ0LCBleGl0cyB3aXRoIGFuIGVycm9yIG9yIHJ1bnMgcGFzdCBgdGltZW91dE1zYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJ1bkNvbW1hbmQoY29tbWFuZDogc3RyaW5nLCBpbnB1dDogc3RyaW5nLCBvOiB7IGN3ZD86IHN0cmluZzsgdGltZW91dE1zPzogbnVtYmVyIH0gPSB7fSk6IFByb21pc2U8c3RyaW5nPiB7XG4gIGNvbnN0IGNwID0gcmVxdWlyZSgnbm9kZTpjaGlsZF9wcm9jZXNzJykgYXMgdHlwZW9mIGltcG9ydCgnbm9kZTpjaGlsZF9wcm9jZXNzJyk7XG4gIGNvbnN0IHdpbiA9IHByb2Nlc3MucGxhdGZvcm0gPT09ICd3aW4zMic7XG4gIGNvbnN0IHNoZWxsID0gd2luID8gcHJvY2Vzcy5lbnYuQ29tU3BlYyB8fCAnY21kLmV4ZScgOiBwcm9jZXNzLmVudi5TSEVMTCB8fCAnL2Jpbi9zaCc7XG4gIGNvbnN0IGFyZ3MgPSB3aW4gPyBbJy9kJywgJy9zJywgJy9jJywgY29tbWFuZF0gOiBbJy1sYycsIGNvbW1hbmRdO1xuICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBjaGlsZDogQ2hpbGRQcm9jZXNzO1xuICAgIHRyeSB7XG4gICAgICBjaGlsZCA9IGNwLnNwYXduKHNoZWxsLCBhcmdzLCB7IGN3ZDogby5jd2QsIGVudjogcHJvY2Vzcy5lbnYsIHN0ZGlvOiBbJ3BpcGUnLCAncGlwZScsICdwaXBlJ10gfSk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgcmVqZWN0KGUpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBsZXQgb3V0ID0gJyc7XG4gICAgbGV0IGVyciA9ICcnO1xuICAgIGxldCBkb25lID0gZmFsc2U7XG4gICAgY29uc3QgZmluaXNoID0gKGU6IEVycm9yIHwgbnVsbCkgPT4ge1xuICAgICAgaWYgKGRvbmUpIHJldHVybjtcbiAgICAgIGRvbmUgPSB0cnVlO1xuICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgIGlmIChlKSByZWplY3QoZSk7XG4gICAgICBlbHNlIHJlc29sdmUob3V0KTtcbiAgICB9O1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBjaGlsZC5raWxsKCdTSUdURVJNJyk7XG4gICAgICBmaW5pc2gobmV3IEVycm9yKGB0aW1lZCBvdXQgYWZ0ZXIgJHtNYXRoLnJvdW5kKChvLnRpbWVvdXRNcyA/PyBDT01NQU5EX1RJTUVPVVRfTVMpIC8gMTAwMCl9IHNgKSk7XG4gICAgfSwgby50aW1lb3V0TXMgPz8gQ09NTUFORF9USU1FT1VUX01TKTtcbiAgICBjaGlsZC5zdGRvdXQ/Lm9uKCdkYXRhJywgKGQpID0+IChvdXQgKz0gU3RyaW5nKGQpKSk7XG4gICAgY2hpbGQuc3RkZXJyPy5vbignZGF0YScsIChkKSA9PiAoZXJyICs9IFN0cmluZyhkKSkpO1xuICAgIGNoaWxkLm9uKCdlcnJvcicsIChlKSA9PiBmaW5pc2goZSkpO1xuICAgIGNoaWxkLm9uKCdjbG9zZScsIChjb2RlKSA9PiBmaW5pc2goY29kZSA9PT0gMCA/IG51bGwgOiBuZXcgRXJyb3IoYGV4aXRlZCB3aXRoIGNvZGUgJHtjb2RlfSR7ZXJyLnRyaW0oKSA/IGA6ICR7ZXJyLnRyaW0oKS5zbGljZSgwLCAzMDApfWAgOiAnJ31gKSkpO1xuICAgIC8vIEEgY29tbWFuZCB0aGF0IGV4aXRzIHdpdGhvdXQgcmVhZGluZyBpdHMgaW5wdXQgY2xvc2VzIHRoZSBwaXBlOyB0aGF0IGlzIGl0cyBleGl0IGNvZGUncyBidXNpbmVzcywgbm90IGFuIGVycm9yIGhlcmUuXG4gICAgY2hpbGQuc3RkaW4/Lm9uKCdlcnJvcicsICgpID0+IHVuZGVmaW5lZCk7XG4gICAgY2hpbGQuc3RkaW4/LmVuZChpbnB1dCk7XG4gIH0pO1xufVxuIiwgIi8vIFJlYWRpbmcgYSBtZWV0aW5nIG5vdGUncyB0ZXh0OiBmcm9udG1hdHRlciwgbWFya2VyIGJsb2NrcyAoYDwhLS0gQkVHSU4gWCAtLT5gIC4uLiBgPCEtLSBFTkQgWCAtLT5gKSBhbmQgc2VjdGlvbnMuXG4vLyBUZXh0LW9ubHkgaGVscGVycyBzaGFyZWQgYnkgbWVyZ2UudHMgYW5kIHN1bW1hcnkudHMuXG5cbmV4cG9ydCBpbnRlcmZhY2UgU3BsaXQge1xuICAvKiogVGhlIGZyb250bWF0dGVyIHdpdGggaXRzIGAtLS1gIGZlbmNlcyBhbmQgdGhlIGxpbmUgYnJlYWsgYWZ0ZXIgdGhlbSwgb3IgJycuICovXG4gIGZyb250bWF0dGVyOiBzdHJpbmc7XG4gIGJvZHk6IHN0cmluZztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHNwbGl0RnJvbnRtYXR0ZXIodGV4dDogc3RyaW5nKTogU3BsaXQge1xuICBjb25zdCBtID0gL14tLS1cXHI/XFxuW1xcc1xcU10qP1xccj9cXG4tLS1bIFxcdF0qKD86XFxyP1xcbnwkKS8uZXhlYyh0ZXh0KTtcbiAgcmV0dXJuIG0gPyB7IGZyb250bWF0dGVyOiBtWzBdLCBib2R5OiB0ZXh0LnNsaWNlKG1bMF0ubGVuZ3RoKSB9IDogeyBmcm9udG1hdHRlcjogJycsIGJvZHk6IHRleHQgfTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBCbG9jayB7XG4gIC8qKiBUaGUgbWFya2VyIG5hbWUsIHVwcGVyIGNhc2Ugd29yZHM6IGBMT0NBTCBTVU1NQVJZYCBpbiBgPCEtLSBCRUdJTiBMT0NBTCBTVU1NQVJZIChkbyBub3QgZWRpdCkgLS0+YC4gKi9cbiAgbmFtZTogc3RyaW5nO1xuICAvKiogT2Zmc2V0cyBpbnRvIHRoZSB0ZXh0OiB0aGUgQkVHSU4gbWFya2VyJ3Mgc3RhcnQsIHRoZSBFTkQgbWFya2VyJ3MgZW5kLCBhbmQgdGhlIGlubmVyIGNvbnRlbnQgYmV0d2VlbiB0aGVtLiAqL1xuICBzdGFydDogbnVtYmVyO1xuICBlbmQ6IG51bWJlcjtcbiAgaW5uZXJTdGFydDogbnVtYmVyO1xuICBpbm5lckVuZDogbnVtYmVyO1xuICBpbm5lcjogc3RyaW5nO1xufVxuXG5jb25zdCBCRUdJTiA9IC88IS0tWyBcXHRdKkJFR0lOWyBcXHRdKyhbQS1aMC05XVtBLVowLTlfXSooPzpbIC1dW0EtWjAtOV9dKykqKVxcYlteXFxuXSo/LS0+L2c7XG5cbi8qKiBUaGUgbWFya2VyIGJsb2NrcyBpbiBgdGV4dGAsIGluIG9yZGVyLiBBIEJFR0lOIHdpdGhvdXQgaXRzIEVORCBpcyBub3QgYSBibG9jay4gQmxvY2tzIGRvIG5vdCBuZXN0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGZpbmRCbG9ja3ModGV4dDogc3RyaW5nKTogQmxvY2tbXSB7XG4gIGNvbnN0IG91dDogQmxvY2tbXSA9IFtdO1xuICBCRUdJTi5sYXN0SW5kZXggPSAwO1xuICBsZXQgbTogUmVnRXhwRXhlY0FycmF5IHwgbnVsbDtcbiAgd2hpbGUgKChtID0gQkVHSU4uZXhlYyh0ZXh0KSkpIHtcbiAgICBjb25zdCBuYW1lID0gbVsxXTtcbiAgICBjb25zdCBlbmQgPSBuZXcgUmVnRXhwKGA8IS0tWyBcXFxcdF0qRU5EWyBcXFxcdF0rJHtuYW1lLnJlcGxhY2UoL1suKis/XiR7fSgpfFtcXF1cXFxcXS9nLCAnXFxcXCQmJyl9WyBcXFxcdF0qLS0+YCwgJ2cnKTtcbiAgICBlbmQubGFzdEluZGV4ID0gbS5pbmRleCArIG1bMF0ubGVuZ3RoO1xuICAgIGNvbnN0IGUgPSBlbmQuZXhlYyh0ZXh0KTtcbiAgICBpZiAoIWUpIGNvbnRpbnVlO1xuICAgIG91dC5wdXNoKHsgbmFtZSwgc3RhcnQ6IG0uaW5kZXgsIGVuZDogZS5pbmRleCArIGVbMF0ubGVuZ3RoLCBpbm5lclN0YXJ0OiBtLmluZGV4ICsgbVswXS5sZW5ndGgsIGlubmVyRW5kOiBlLmluZGV4LCBpbm5lcjogdGV4dC5zbGljZShtLmluZGV4ICsgbVswXS5sZW5ndGgsIGUuaW5kZXgpIH0pO1xuICAgIEJFR0lOLmxhc3RJbmRleCA9IGUuaW5kZXggKyBlWzBdLmxlbmd0aDtcbiAgfVxuICByZXR1cm4gb3V0O1xufVxuXG5leHBvcnQgY29uc3QgaXNFbXB0eUJsb2NrID0gKGI6IEJsb2NrKTogYm9vbGVhbiA9PiAhYi5pbm5lci50cmltKCk7XG5cbi8qKiBSZXBsYWNlcyBvbmx5IHRoZSBpbm5lciBjb250ZW50IG9mIGBibG9ja2AgKGZvdW5kIGluIGB0ZXh0YCksIGtlZXBpbmcgYm90aCBtYXJrZXJzIGFzIHRoZXkgYXJlLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlcGxhY2VJbm5lcih0ZXh0OiBzdHJpbmcsIGJsb2NrOiBCbG9jaywgaW5uZXI6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGJvZHkgPSBpbm5lci50cmltKCkgPyBgXFxuJHtpbm5lci5yZXBsYWNlKC9eXFxuK3xcXHMrJC9nLCAnJyl9XFxuYCA6ICdcXG4nO1xuICByZXR1cm4gdGV4dC5zbGljZSgwLCBibG9jay5pbm5lclN0YXJ0KSArIGJvZHkgKyB0ZXh0LnNsaWNlKGJsb2NrLmlubmVyRW5kKTtcbn1cblxuLyoqIFRleHQgdGhlIHVzZXIgY2FuIHJlYWQgaW4gYSBibG9jayB3aXRob3V0IGl0IGVuZGluZyB0aGUgYmxvY2sgb3Igb3BlbmluZyBhIGNvbW1lbnQ6IGA8IS0tYCBhbmQgYC0tPmAgZXNjYXBlZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBlc2NhcGVNYXJrZXJzKHRleHQ6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiB0ZXh0LnJlcGxhY2UoLzwhLS0vZywgJyZsdDshLS0nKS5yZXBsYWNlKC8tLSE/Pi9nLCAnLS0mZ3Q7Jyk7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2VjdGlvbiB7XG4gIC8qKiBUaGUgaGVhZGluZyBsaW5lIGFzIHdyaXR0ZW4sIGxpbmUgYnJlYWsgaW5jbHVkZWQgKGAjIyMgQWdlbmRhXFxuYCksIG9yIG51bGwgZm9yIHRoZSB0ZXh0IGJlZm9yZSB0aGUgZmlyc3QgaGVhZGluZy4gKi9cbiAgaGVhZGluZzogc3RyaW5nIHwgbnVsbDtcbiAgLyoqIEV2ZXJ5dGhpbmcgYWZ0ZXIgdGhlIGhlYWRpbmcgbGluZSB1cCB0byB0aGUgbmV4dCBzZWN0aW9uLiAqL1xuICBjb250ZW50OiBzdHJpbmc7XG59XG5cbi8qKlxuICogVGhlIGJvZHkgY3V0IGF0IGl0cyBsZXZlbCAyIGFuZCAzIGhlYWRpbmdzLiBIZWFkaW5ncyBpbnNpZGUgbWFya2VyIGJsb2NrcyBhbmQgY29kZSBmZW5jZXMgZG8gbm90IGN1dCBpdCwgc28gYSBzb3VyY2VcbiAqIGJsb2NrJ3Mgb3duIGAjIyBLZXkgT3V0Y29tZXNgIHN0YXlzIGluIGl0cyBzZWN0aW9uLiBgam9pblNlY3Rpb25zYCBnaXZlcyB0aGUgYm9keSBiYWNrIHVuY2hhbmdlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNwbGl0U2VjdGlvbnMoYm9keTogc3RyaW5nKTogU2VjdGlvbltdIHtcbiAgY29uc3QgYmxvY2tzID0gZmluZEJsb2Nrcyhib2R5KTtcbiAgY29uc3QgaW5CbG9jayA9IChhdDogbnVtYmVyKSA9PiBibG9ja3Muc29tZSgoYikgPT4gYXQgPiBiLnN0YXJ0ICYmIGF0IDwgYi5lbmQpO1xuICBjb25zdCBzZWN0aW9uczogU2VjdGlvbltdID0gW3sgaGVhZGluZzogbnVsbCwgY29udGVudDogJycgfV07XG4gIGxldCBmZW5jZTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBhdCA9IDA7XG4gIGZvciAoY29uc3QgbGluZSBvZiBib2R5LnNwbGl0KC8oPzw9XFxuKS8pKSB7XG4gICAgY29uc3QgYmFyZSA9IGxpbmUucmVwbGFjZSgvXFxyP1xcbiQvLCAnJyk7XG4gICAgY29uc3QgZiA9IGluQmxvY2soYXQpID8gbnVsbCA6IC9eXFxzKihgYGArfH5+fispLy5leGVjKGJhcmUpO1xuICAgIGlmIChmKSBmZW5jZSA9IGZlbmNlID09PSBudWxsID8gZlsxXSA6IGJhcmUudHJpbSgpLnN0YXJ0c1dpdGgoZmVuY2UpID8gbnVsbCA6IGZlbmNlO1xuICAgIGlmIChmZW5jZSA9PT0gbnVsbCAmJiAhZiAmJiAhaW5CbG9jayhhdCkgJiYgL14jezIsM31bIFxcdF0rXFxTLy50ZXN0KGJhcmUpKSBzZWN0aW9ucy5wdXNoKHsgaGVhZGluZzogbGluZSwgY29udGVudDogJycgfSk7XG4gICAgZWxzZSBzZWN0aW9uc1tzZWN0aW9ucy5sZW5ndGggLSAxXS5jb250ZW50ICs9IGxpbmU7XG4gICAgYXQgKz0gbGluZS5sZW5ndGg7XG4gIH1cbiAgcmV0dXJuIHNlY3Rpb25zO1xufVxuXG5leHBvcnQgY29uc3Qgam9pblNlY3Rpb25zID0gKHNlY3Rpb25zOiBTZWN0aW9uW10pOiBzdHJpbmcgPT4gc2VjdGlvbnMubWFwKChzKSA9PiAocy5oZWFkaW5nID8/ICcnKSArIHMuY29udGVudCkuam9pbignJyk7XG5cbi8qKiBgIyMjIEZvbGxvdyB1cHM6YCBhbmQgYCMjIGZvbGxvdy11cHNgIGFyZSB0aGUgc2FtZSBoZWFkaW5nLiAqL1xuZXhwb3J0IGNvbnN0IGhlYWRpbmdLZXkgPSAoaGVhZGluZzogc3RyaW5nIHwgbnVsbCk6IHN0cmluZyA9PlxuICBoZWFkaW5nID09PSBudWxsID8gJycgOiBoZWFkaW5nLnRyaW0oKS5yZXBsYWNlKC9eIysvLCAnJykudG9Mb3dlckNhc2UoKS5yZXBsYWNlKC9bXmEtejAtOV0rL2csICcgJykudHJpbSgpO1xuIiwgIi8vIEZpbmRpbmcgbm90ZXMgd3JpdHRlbiB0d2ljZSBmb3IgdGhlIHNhbWUgbWVldGluZy4gUHVyZSBmdW5jdGlvbnMgb3ZlciBwbGFpbiBub3RlIHJlY29yZHMuXG5cbmV4cG9ydCBpbnRlcmZhY2UgTWVldGluZ05vdGUge1xuICBwYXRoOiBzdHJpbmc7XG4gIC8qKiBGaWxlIG5hbWUgd2l0aG91dCBgLm1kYC4gKi9cbiAgYmFzZW5hbWU6IHN0cmluZztcbiAgZXZlbnRJZDogc3RyaW5nO1xuICAvKiogWVlZWS1NTS1ERCwgb3IgJycuICovXG4gIGRhdGU6IHN0cmluZztcbiAgLyoqIEhIOk1NLCBvciAnJy4gKi9cbiAgc3RhcnQ6IHN0cmluZztcbiAgLyoqIFRoZSBmaWxlIG5hbWUgYW5kIGFueSBhbGlhc2VzOyB0aGUgYmVzdC1tYXRjaGluZyBwYWlyIG9mIHRpdGxlcyBjb3VudHMuICovXG4gIHRpdGxlczogc3RyaW5nW107XG4gIGF0dGVuZGVlczogc3RyaW5nW107XG4gIC8qKiBDcmVhdGVkIHRpbWUgaW4gbXMgKDAgd2hlbiB1bmtub3duKS4gKi9cbiAgY3RpbWU6IG51bWJlcjtcbiAgLyoqIGBQYXJ0LUtlcHQ6IHRydWVgIG9yIGEgYFBhcnQtT2ZgIGxpbms6IGFuIGludGVudGlvbmFsbHkgc2VwYXJhdGUgcGFydCBvZiBhIG1lZXRpbmcuICovXG4gIHBhcnQ6IGJvb2xlYW47XG4gIC8qKiBOb3RlcyB0aGUgdXNlciBjaG9zZSB0byBrZWVwIHNlcGFyYXRlIGZyb20gdGhpcyBvbmUgKGBNZXJnZS1LZXB0YCksIGFzIGxpbmsgdGFyZ2V0cy4gKi9cbiAga2VwdFdpdGg6IHN0cmluZ1tdO1xufVxuXG5leHBvcnQgdHlwZSBSZWFzb24gPSAnZXZlbnQtaWQnIHwgJ3RpbWUnIHwgJ3RpdGxlJztcblxuZXhwb3J0IGludGVyZmFjZSBDYW5kaWRhdGUge1xuICBhOiBzdHJpbmc7XG4gIGI6IHN0cmluZztcbiAgcmVhc29uOiBSZWFzb247XG4gIC8qKiBUaGUgdGl0bGUgc2ltaWxhcml0eSwgMCB0byAxLCB3aGF0ZXZlciB0aGUgcmVhc29uLiAqL1xuICBzY29yZTogbnVtYmVyO1xuICAvKiogTWludXRlcyBiZXR3ZWVuIHRoZSBzdGFydCB0aW1lcywgd2hlbiBib3RoIGhhdmUgb25lLiAqL1xuICBtaW51dGVzPzogbnVtYmVyO1xuICBkYXRlOiBzdHJpbmc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWF0Y2hPcHRpb25zIHtcbiAgLyoqIE1pbnV0ZXM7IGRlZmF1bHQgMjAuICovXG4gIHRpbWVXaW5kb3c/OiBudW1iZXI7XG4gIC8qKiAwIHRvIDE7IGRlZmF1bHQgMC44LiAqL1xuICB0aXRsZVRocmVzaG9sZD86IG51bWJlcjtcbn1cblxuLyoqIEtleXMgb2YgYSBub3RlJ3MgZnJvbnRtYXR0ZXIgdGhhdCB0aGUgbWF0Y2hlciByZWFkcy4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgTWF0Y2hLZXlzIHtcbiAgZXZlbnRJZEtleTogc3RyaW5nO1xuICBkYXRlS2V5OiBzdHJpbmc7XG4gIHN0YXJ0S2V5OiBzdHJpbmc7XG4gIGF0dGVuZGVlc0tleTogc3RyaW5nO1xuICBhbGlhc0tleTogc3RyaW5nO1xufVxuXG5jb25zdCBzdHIgPSAodjogdW5rbm93bik6IHN0cmluZyA9PiAodiA9PT0gbnVsbCB8fCB2ID09PSB1bmRlZmluZWQgPyAnJyA6IFN0cmluZyh2KS50cmltKCkpO1xuY29uc3QgbGlzdCA9ICh2OiB1bmtub3duKTogc3RyaW5nW10gPT4gKEFycmF5LmlzQXJyYXkodikgPyB2Lm1hcChzdHIpIDogc3RyKHYpID8gW3N0cih2KV0gOiBbXSkuZmlsdGVyKEJvb2xlYW4pO1xuY29uc3QgdHJ1dGh5ID0gKHY6IHVua25vd24pOiBib29sZWFuID0+IHYgPT09IHRydWUgfHwgL14odHJ1ZXx5ZXMpJC9pLnRlc3Qoc3RyKHYpKTtcblxuLyoqIGBbW0ZvbGRlci9Ob3RlI2h8QWxpYXNdXWAgLT4gYGZvbGRlci9ub3RlYDsgcGxhaW4gdGV4dCBpcyBsb3dlci1jYXNlZCBhcyBpcy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBsaW5rVGFyZ2V0KGxpbms6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IG0gPSAvXlxccyohP1xcW1xcWyhbXlxcXXwjXSopLy5leGVjKGxpbmspO1xuICByZXR1cm4gKG0gPyBtWzFdIDogbGluaykudHJpbSgpLnJlcGxhY2UoL1xcLm1kJC9pLCAnJykudG9Mb3dlckNhc2UoKTtcbn1cblxuLyoqIERhdGVzIGNvbWUgYXMgYDIwMjYtMDMtMDRgLCBhIERhdGUgKFlBTUwgcGFyc2VzIGJhcmUgZGF0ZXMpLCBvciBgMjAyNi0wMy0wNFQxMDowMGAuICovXG5leHBvcnQgZnVuY3Rpb24gbm9ybWFsaXplRGF0ZSh2OiB1bmtub3duKTogc3RyaW5nIHtcbiAgaWYgKHYgaW5zdGFuY2VvZiBEYXRlICYmICFpc05hTih2LmdldFRpbWUoKSkpIHJldHVybiB2LnRvSVNPU3RyaW5nKCkuc2xpY2UoMCwgMTApO1xuICBjb25zdCBtID0gL14oXFxkezR9KS0/KFxcZHsyfSktPyhcXGR7Mn0pLy5leGVjKHN0cih2KSk7XG4gIHJldHVybiBtID8gYCR7bVsxXX0tJHttWzJdfS0ke21bM119YCA6ICcnO1xufVxuXG4vKiogYDk6MDVgLCBgMDk6MDVgLCBgMDk6MDU6MDBgLCBgOTowNSBQTWAgLT4gYDA5OjA1YCAvIGAyMTowNWA7IGFueXRoaW5nIGVsc2UgLT4gJycuICovXG5leHBvcnQgZnVuY3Rpb24gbm9ybWFsaXplVGltZSh2OiB1bmtub3duKTogc3RyaW5nIHtcbiAgY29uc3QgbSA9IC9eKFxcZHsxLDJ9KTooXFxkezJ9KSg/OjpcXGR7Mn0pP1xccyooW2FwXVxcLj9tXFwuPyk/JC9pLmV4ZWMoc3RyKHYpKTtcbiAgaWYgKCFtKSByZXR1cm4gJyc7XG4gIGxldCBoID0gTnVtYmVyKG1bMV0pO1xuICBpZiAobVszXSkgaCA9IChoICUgMTIpICsgKC9ecC9pLnRlc3QobVszXSkgPyAxMiA6IDApO1xuICByZXR1cm4gaCA8IDI0ID8gYCR7U3RyaW5nKGgpLnBhZFN0YXJ0KDIsICcwJyl9OiR7bVsyXX1gIDogJyc7XG59XG5cbmNvbnN0IG1pbnV0ZXNPZiA9ICh0OiBzdHJpbmcpOiBudW1iZXIgPT4gTnVtYmVyKHQuc2xpY2UoMCwgMikpICogNjAgKyBOdW1iZXIodC5zbGljZSgzLCA1KSk7XG5cbi8qKiBBIG5vdGUgcmVjb3JkIGZyb20gaXRzIHBhdGgsIGZyb250bWF0dGVyIGFuZCBjcmVhdGVkIHRpbWUuICovXG5leHBvcnQgZnVuY3Rpb24gdG9NZWV0aW5nTm90ZShwYXRoOiBzdHJpbmcsIGZtOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVuZGVmaW5lZCwgY3RpbWU6IG51bWJlciwga2V5czogTWF0Y2hLZXlzKTogTWVldGluZ05vdGUge1xuICBjb25zdCBmID0gZm0gPz8ge307XG4gIGNvbnN0IGJhc2VuYW1lID0gcGF0aC5yZXBsYWNlKC9eLipcXC8vLCAnJykucmVwbGFjZSgvXFwubWQkL2ksICcnKTtcbiAgY29uc3QgZGF0ZSA9IG5vcm1hbGl6ZURhdGUoZltrZXlzLmRhdGVLZXldKSB8fCBub3JtYWxpemVEYXRlKGJhc2VuYW1lKTtcbiAgcmV0dXJuIHtcbiAgICBwYXRoLFxuICAgIGJhc2VuYW1lLFxuICAgIGV2ZW50SWQ6IHN0cihmW2tleXMuZXZlbnRJZEtleV0pLFxuICAgIGRhdGUsXG4gICAgc3RhcnQ6IG5vcm1hbGl6ZVRpbWUoZltrZXlzLnN0YXJ0S2V5XSksXG4gICAgdGl0bGVzOiBbYmFzZW5hbWUsIC4uLmxpc3QoZltrZXlzLmFsaWFzS2V5XSldLFxuICAgIGF0dGVuZGVlczogbGlzdChmW2tleXMuYXR0ZW5kZWVzS2V5XSksXG4gICAgY3RpbWUsXG4gICAgcGFydDogdHJ1dGh5KGZbJ1BhcnQtS2VwdCddKSB8fCBsaXN0KGZbJ1BhcnQtT2YnXSkubGVuZ3RoID4gMCxcbiAgICBrZXB0V2l0aDogbGlzdChmWydNZXJnZS1LZXB0J10pLm1hcChsaW5rVGFyZ2V0KSxcbiAgfTtcbn1cblxuLyoqXG4gKiBUaGUgY29tcGFyYWJsZSBmb3JtIG9mIGEgdGl0bGU6IGxvd2VyIGNhc2UsIGEgbGVhZGluZyBkYXRlIChgMjAyNjAzMDQtYCwgYDIwMjYtMDMtMDQgYCkgZHJvcHBlZCwgcHVuY3R1YXRpb24gYW5kIHRoZVxuICogc2VwYXJhdG9ycyB3cml0ZXJzIHN3YXAgKGBfIC0gPD4gOiAvIFx1MjAxNCBcdTIwMTNgIGFuZCB0aGUgbGlrZSkgdHVybmVkIGludG8gc3BhY2VzLCBzcGFjZXMgY29sbGFwc2VkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gbm9ybWFsaXplVGl0bGUodGl0bGU6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiB0aXRsZVxuICAgIC5ub3JtYWxpemUoJ05GS0QnKVxuICAgIC5yZXBsYWNlKC9bXFx1MDMwMC1cXHUwMzZmXS9nLCAnJylcbiAgICAudG9Mb3dlckNhc2UoKVxuICAgIC5yZXBsYWNlKC9cXC5tZCQvLCAnJylcbiAgICAucmVwbGFjZSgvXlxccyooXFxkezh9fFxcZHs0fS1cXGR7Mn0tXFxkezJ9KSg/PSR8W14wLTldKVtcXHNfLV0qLywgJycpXG4gICAgLnJlcGxhY2UoL1teXFxwe0x9XFxwe059XSsvZ3UsICcgJylcbiAgICAudHJpbSgpO1xufVxuXG5mdW5jdGlvbiBiaWdyYW1zKHM6IHN0cmluZyk6IE1hcDxzdHJpbmcsIG51bWJlcj4ge1xuICBjb25zdCBvdXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IHMubGVuZ3RoIC0gMTsgaSsrKSB7XG4gICAgY29uc3QgZyA9IHMuc2xpY2UoaSwgaSArIDIpO1xuICAgIG91dC5zZXQoZywgKG91dC5nZXQoZykgPz8gMCkgKyAxKTtcbiAgfVxuICByZXR1cm4gb3V0O1xufVxuXG4vKipcbiAqIEhvdyBhbGlrZSB0d28gdGl0bGVzIGFyZSwgMCB0byAxOiB0aGUgRGljZSBjb2VmZmljaWVudCBvZiB0aGUgY2hhcmFjdGVyIHBhaXJzIG9mIHRoZWlyIG5vcm1hbGl6ZWQgZm9ybXMgd2l0aCBzcGFjZXNcbiAqIHJlbW92ZWQsIHNvIGBBY21lIENvcnBgIGFuZCBgQWNtZUNvcnBgIG1hdGNoLiAxIHdoZW4gdGhlIG5vcm1hbGl6ZWQgZm9ybXMgYXJlIGVxdWFsLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2ltaWxhcml0eShhOiBzdHJpbmcsIGI6IHN0cmluZyk6IG51bWJlciB7XG4gIHJldHVybiBkaWNlT2Yobm9ybWFsaXplVGl0bGUoYSkucmVwbGFjZSgvIC9nLCAnJyksIG5vcm1hbGl6ZVRpdGxlKGIpLnJlcGxhY2UoLyAvZywgJycpKTtcbn1cblxuLyoqIFRoZSBEaWNlIGNvZWZmaWNpZW50IG9mIHR3byBhbHJlYWR5LW5vcm1hbGl6ZWQgc3RyaW5ncy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkaWNlT2YoeDogc3RyaW5nLCB5OiBzdHJpbmcpOiBudW1iZXIge1xuICBpZiAoeCA9PT0geSkgcmV0dXJuIHggPyAxIDogMDtcbiAgaWYgKHgubGVuZ3RoIDwgMiB8fCB5Lmxlbmd0aCA8IDIpIHJldHVybiAwO1xuICBjb25zdCBneCA9IGJpZ3JhbXMoeCk7XG4gIGNvbnN0IGd5ID0gYmlncmFtcyh5KTtcbiAgbGV0IGJvdGggPSAwO1xuICBmb3IgKGNvbnN0IFtnLCBuXSBvZiBneCkgYm90aCArPSBNYXRoLm1pbihuLCBneS5nZXQoZykgPz8gMCk7XG4gIHJldHVybiAoMiAqIGJvdGgpIC8gKHgubGVuZ3RoIC0gMSArICh5Lmxlbmd0aCAtIDEpKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHRpdGxlU2NvcmUoYTogTWVldGluZ05vdGUsIGI6IE1lZXRpbmdOb3RlKTogbnVtYmVyIHtcbiAgbGV0IGJlc3QgPSAwO1xuICBmb3IgKGNvbnN0IHggb2YgYS50aXRsZXMpIGZvciAoY29uc3QgeSBvZiBiLnRpdGxlcykgYmVzdCA9IE1hdGgubWF4KGJlc3QsIHNpbWlsYXJpdHkoeCwgeSkpO1xuICByZXR1cm4gYmVzdDtcbn1cblxuY29uc3QgcmVmZXJzVG8gPSAoZnJvbTogTWVldGluZ05vdGUsIHRvOiBNZWV0aW5nTm90ZSk6IGJvb2xlYW4gPT4ge1xuICBjb25zdCB0YXJnZXRzID0gW3RvLmJhc2VuYW1lLnRvTG93ZXJDYXNlKCksIHRvLnBhdGgucmVwbGFjZSgvXFwubWQkL2ksICcnKS50b0xvd2VyQ2FzZSgpXTtcbiAgcmV0dXJuIGZyb20ua2VwdFdpdGguc29tZSgoaykgPT4gdGFyZ2V0cy5pbmNsdWRlcyhrKSB8fCB0YXJnZXRzWzFdLmVuZHNXaXRoKGAvJHtrfWApKTtcbn07XG5cbi8qKiBXaHkgYGFgIGFuZCBgYmAgYXJlIHRoZSBzYW1lIG1lZXRpbmcsIG9yIG51bGwuICovXG5leHBvcnQgZnVuY3Rpb24gbWF0Y2hQYWlyKGE6IE1lZXRpbmdOb3RlLCBiOiBNZWV0aW5nTm90ZSwgbzogTWF0Y2hPcHRpb25zID0ge30pOiBDYW5kaWRhdGUgfCBudWxsIHtcbiAgaWYgKGEucGFydCB8fCBiLnBhcnQgfHwgcmVmZXJzVG8oYSwgYikgfHwgcmVmZXJzVG8oYiwgYSkpIHJldHVybiBudWxsO1xuICBjb25zdCB3aW5kb3cgPSBvLnRpbWVXaW5kb3cgPz8gMjA7XG4gIGNvbnN0IHRocmVzaG9sZCA9IG8udGl0bGVUaHJlc2hvbGQgPz8gMC44O1xuICBjb25zdCBzY29yZSA9IHRpdGxlU2NvcmUoYSwgYik7XG4gIGNvbnN0IG1pbnV0ZXMgPSBhLnN0YXJ0ICYmIGIuc3RhcnQgPyBNYXRoLmFicyhtaW51dGVzT2YoYS5zdGFydCkgLSBtaW51dGVzT2YoYi5zdGFydCkpIDogdW5kZWZpbmVkO1xuICBjb25zdCBiYXNlID0geyBhOiBhLnBhdGgsIGI6IGIucGF0aCwgc2NvcmUsIGRhdGU6IGEuZGF0ZSB8fCBiLmRhdGUsIC4uLihtaW51dGVzID09PSB1bmRlZmluZWQgPyB7fSA6IHsgbWludXRlcyB9KSB9O1xuICBpZiAoYS5ldmVudElkICYmIGEuZXZlbnRJZCA9PT0gYi5ldmVudElkKSByZXR1cm4geyAuLi5iYXNlLCByZWFzb246ICdldmVudC1pZCcgfTtcbiAgaWYgKCFhLmRhdGUgfHwgYS5kYXRlICE9PSBiLmRhdGUpIHJldHVybiBudWxsO1xuICAvLyBUd28gZGlmZmVyZW50IGNhbGVuZGFyIGV2ZW50czogb25seSBhIG5lYXItaWRlbnRpY2FsIHRpdGxlIHNheXMgdGhleSBhcmUgb25lIG1lZXRpbmcuXG4gIGNvbnN0IGRpZmZlcmVudEV2ZW50cyA9ICEhYS5ldmVudElkICYmICEhYi5ldmVudElkO1xuICBpZiAoIWRpZmZlcmVudEV2ZW50cyAmJiBtaW51dGVzICE9PSB1bmRlZmluZWQgJiYgbWludXRlcyA8PSB3aW5kb3cpIHJldHVybiB7IC4uLmJhc2UsIHJlYXNvbjogJ3RpbWUnIH07XG4gIGlmIChzY29yZSA+PSB0aHJlc2hvbGQpIHJldHVybiB7IC4uLmJhc2UsIHJlYXNvbjogJ3RpdGxlJyB9O1xuICByZXR1cm4gbnVsbDtcbn1cblxuLyoqIEV2ZXJ5IHBhaXIgb2Ygbm90ZXMgdGhhdCBsb29rIGxpa2UgdGhlIHNhbWUgbWVldGluZywgbmV3ZXN0IGRhdGUgZmlyc3QuICovXG5leHBvcnQgZnVuY3Rpb24gZmluZER1cGxpY2F0ZXMobm90ZXM6IE1lZXRpbmdOb3RlW10sIG86IE1hdGNoT3B0aW9ucyA9IHt9KTogQ2FuZGlkYXRlW10ge1xuICBjb25zdCBvdXQ6IENhbmRpZGF0ZVtdID0gW107XG4gIGNvbnN0IGJ5RGF0ZSA9IG5ldyBNYXA8c3RyaW5nLCBNZWV0aW5nTm90ZVtdPigpO1xuICBjb25zdCBieUV2ZW50ID0gbmV3IE1hcDxzdHJpbmcsIE1lZXRpbmdOb3RlW10+KCk7XG4gIGZvciAoY29uc3QgbiBvZiBub3Rlcykge1xuICAgIGlmIChuLmRhdGUpIGJ5RGF0ZS5zZXQobi5kYXRlLCBbLi4uKGJ5RGF0ZS5nZXQobi5kYXRlKSA/PyBbXSksIG5dKTtcbiAgICBpZiAobi5ldmVudElkKSBieUV2ZW50LnNldChuLmV2ZW50SWQsIFsuLi4oYnlFdmVudC5nZXQobi5ldmVudElkKSA/PyBbXSksIG5dKTtcbiAgfVxuICBjb25zdCBzZWVuID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IGNvbnNpZGVyID0gKGdyb3VwOiBNZWV0aW5nTm90ZVtdKSA9PiB7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBncm91cC5sZW5ndGg7IGkrKykge1xuICAgICAgZm9yIChsZXQgaiA9IGkgKyAxOyBqIDwgZ3JvdXAubGVuZ3RoOyBqKyspIHtcbiAgICAgICAgY29uc3QgW2EsIGJdID0gZ3JvdXBbaV0ucGF0aCA8IGdyb3VwW2pdLnBhdGggPyBbZ3JvdXBbaV0sIGdyb3VwW2pdXSA6IFtncm91cFtqXSwgZ3JvdXBbaV1dO1xuICAgICAgICBjb25zdCBrZXkgPSBgJHthLnBhdGh9XFxuJHtiLnBhdGh9YDtcbiAgICAgICAgaWYgKHNlZW4uaGFzKGtleSkpIGNvbnRpbnVlO1xuICAgICAgICBzZWVuLmFkZChrZXkpO1xuICAgICAgICBjb25zdCBjID0gbWF0Y2hQYWlyKGEsIGIsIG8pO1xuICAgICAgICBpZiAoYykgb3V0LnB1c2goYyk7XG4gICAgICB9XG4gICAgfVxuICB9O1xuICBmb3IgKGNvbnN0IGcgb2YgYnlFdmVudC52YWx1ZXMoKSkgY29uc2lkZXIoZyk7XG4gIGZvciAoY29uc3QgZyBvZiBieURhdGUudmFsdWVzKCkpIGNvbnNpZGVyKGcpO1xuICBjb25zdCByYW5rOiBSZWNvcmQ8UmVhc29uLCBudW1iZXI+ID0geyAnZXZlbnQtaWQnOiAwLCB0aW1lOiAxLCB0aXRsZTogMiB9O1xuICByZXR1cm4gb3V0LnNvcnQoKHgsIHkpID0+IHkuZGF0ZS5sb2NhbGVDb21wYXJlKHguZGF0ZSkgfHwgcmFua1t4LnJlYXNvbl0gLSByYW5rW3kucmVhc29uXSB8fCB4LmEubG9jYWxlQ29tcGFyZSh5LmEpKTtcbn1cbiIsICIvLyBNZXJnaW5nIHR3byBub3RlcyBvZiBvbmUgbWVldGluZyBpbnRvIG9uZSwgYXMgdGV4dC4gbWFpbi50cyByZWFkcyB0aGUgZmlsZXMsIGNhbGxzIHRoZXNlIGFuZCB3cml0ZXMgdGhlIHJlc3VsdC5cbmltcG9ydCB7IGZpbmRCbG9ja3MsIGhlYWRpbmdLZXksIGlzRW1wdHlCbG9jaywgam9pblNlY3Rpb25zLCByZXBsYWNlSW5uZXIsIHNwbGl0U2VjdGlvbnMsIHR5cGUgQmxvY2ssIHR5cGUgU2VjdGlvbiB9IGZyb20gJy4vbWFya2Rvd24nO1xuaW1wb3J0IHsgbGlua1RhcmdldCwgdHlwZSBNZWV0aW5nTm90ZSB9IGZyb20gJy4vbWF0Y2gnO1xuXG4vKiogVGhlIG5vdGUgdGhhdCBzdGF5czogdGhlIG9uZSB3aXRoIGFuIGV2ZW50IGlkLCB0aGVuIHRoZSBvbmUgd2l0aCBtb3JlIGF0dGVuZGVlcywgdGhlbiB0aGUgb2xkZXIgb25lLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNob29zZVN1cnZpdm9yPFQgZXh0ZW5kcyBQaWNrPE1lZXRpbmdOb3RlLCAncGF0aCcgfCAnZXZlbnRJZCcgfCAnYXR0ZW5kZWVzJyB8ICdjdGltZSc+PihhOiBULCBiOiBUKTogeyBzdXJ2aXZvcjogVDsgbG9zZXI6IFQgfSB7XG4gIGNvbnN0IHBpY2sgPSAoZmlyc3Q6IGJvb2xlYW4pID0+IChmaXJzdCA/IHsgc3Vydml2b3I6IGEsIGxvc2VyOiBiIH0gOiB7IHN1cnZpdm9yOiBiLCBsb3NlcjogYSB9KTtcbiAgaWYgKCEhYS5ldmVudElkICE9PSAhIWIuZXZlbnRJZCkgcmV0dXJuIHBpY2soISFhLmV2ZW50SWQpO1xuICBpZiAoYS5hdHRlbmRlZXMubGVuZ3RoICE9PSBiLmF0dGVuZGVlcy5sZW5ndGgpIHJldHVybiBwaWNrKGEuYXR0ZW5kZWVzLmxlbmd0aCA+IGIuYXR0ZW5kZWVzLmxlbmd0aCk7XG4gIGlmIChhLmN0aW1lICYmIGIuY3RpbWUgJiYgYS5jdGltZSAhPT0gYi5jdGltZSkgcmV0dXJuIHBpY2soYS5jdGltZSA8IGIuY3RpbWUpO1xuICByZXR1cm4gcGljayhhLnBhdGggPD0gYi5wYXRoKTtcbn1cblxuY29uc3QgYmxhbmsgPSAodjogdW5rbm93bik6IGJvb2xlYW4gPT4gdiA9PT0gdW5kZWZpbmVkIHx8IHYgPT09IG51bGwgfHwgdiA9PT0gJycgfHwgKEFycmF5LmlzQXJyYXkodikgJiYgdi5sZW5ndGggPT09IDApO1xuY29uc3QgaXRlbUtleSA9ICh2OiB1bmtub3duKTogc3RyaW5nID0+ICh0eXBlb2YgdiA9PT0gJ3N0cmluZycgPyBsaW5rVGFyZ2V0KHYpIDogSlNPTi5zdHJpbmdpZnkodikpO1xuXG5mdW5jdGlvbiB1bmlvbihhOiB1bmtub3duW10sIGI6IHVua25vd25bXSk6IHVua25vd25bXSB7XG4gIGNvbnN0IG91dCA9IFsuLi5hXTtcbiAgY29uc3Qgc2VlbiA9IG5ldyBTZXQoYS5tYXAoaXRlbUtleSkpO1xuICBmb3IgKGNvbnN0IHYgb2YgYikge1xuICAgIGlmIChibGFuayh2KSB8fCBzZWVuLmhhcyhpdGVtS2V5KHYpKSkgY29udGludWU7XG4gICAgc2Vlbi5hZGQoaXRlbUtleSh2KSk7XG4gICAgb3V0LnB1c2godik7XG4gIH1cbiAgcmV0dXJuIG91dDtcbn1cblxuLyoqIEJvdGggbm90ZXMnIHByb3BlcnRpZXM6IHRoZSBzdXJ2aXZvcidzIHZhbHVlIHdpbnMsIHRoZSBsb3NlciBmaWxscyB3aGF0IGlzIG1pc3NpbmcsIGFuZCBsaXN0cyBhcmUgam9pbmVkLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1lcmdlRnJvbnRtYXR0ZXIoc3Vydml2b3I6IFJlY29yZDxzdHJpbmcsIHVua25vd24+LCBsb3NlcjogUmVjb3JkPHN0cmluZywgdW5rbm93bj4pOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB7XG4gIGNvbnN0IG91dDogUmVjb3JkPHN0cmluZywgdW5rbm93bj4gPSB7IC4uLnN1cnZpdm9yIH07XG4gIGZvciAoY29uc3QgW2tleSwgdmFsdWVdIG9mIE9iamVjdC5lbnRyaWVzKGxvc2VyKSkge1xuICAgIGNvbnN0IGN1ciA9IG91dFtrZXldO1xuICAgIGlmIChibGFuayhjdXIpKSB7XG4gICAgICBpZiAoIWJsYW5rKHZhbHVlKSB8fCAhKGtleSBpbiBvdXQpKSBvdXRba2V5XSA9IHZhbHVlO1xuICAgIH0gZWxzZSBpZiAoQXJyYXkuaXNBcnJheShjdXIpKSBvdXRba2V5XSA9IHVuaW9uKGN1ciwgQXJyYXkuaXNBcnJheSh2YWx1ZSkgPyB2YWx1ZSA6IFt2YWx1ZV0pO1xuICB9XG4gIHJldHVybiBvdXQ7XG59XG5cbi8qKiBXaGljaCBtYXJrZXIgYmxvY2sgd2lucyB3aGVuIGJvdGggbm90ZXMgaGF2ZSBpdDogYSBmaWxsZWQgb25lIG92ZXIgYW4gZW1wdHkgb25lLCB0aGVuIHRoZSBsb25nZXIgb25lLiAqL1xuY29uc3QgbG9zZXJXaW5zID0gKHM6IEJsb2NrLCBsOiBCbG9jayk6IGJvb2xlYW4gPT4gIWlzRW1wdHlCbG9jayhsKSAmJiAoaXNFbXB0eUJsb2NrKHMpIHx8IGwuaW5uZXIudHJpbSgpLmxlbmd0aCA+IHMuaW5uZXIudHJpbSgpLmxlbmd0aCk7XG5cbmNvbnN0IGxpbmVLZXkgPSAobGluZTogc3RyaW5nKTogc3RyaW5nID0+IGxpbmUudHJpbSgpLnJlcGxhY2UoL1xccysvZywgJyAnKTtcblxuaW50ZXJmYWNlIENodW5rIHtcbiAgdGV4dDogc3RyaW5nO1xuICAvKiogQSBtYXJrZXIgYmxvY2sgb3IgYSBjb2RlIGZlbmNlOiBrZXB0IG9yIGRyb3BwZWQgd2hvbGUsIG5ldmVyIGxpbmUgYnkgbGluZS4gKi9cbiAgYXRvbWljOiBib29sZWFuO1xufVxuXG4vKiogVGV4dCBjdXQgaW50byBsaW5lcywgd2l0aCBlYWNoIG1hcmtlciBibG9jayBhbmQgZWFjaCBmZW5jZWQgY29kZSBibG9jayBhcyBvbmUgcGllY2UuICovXG5mdW5jdGlvbiBjaHVua3ModGV4dDogc3RyaW5nKTogQ2h1bmtbXSB7XG4gIGNvbnN0IG91dDogQ2h1bmtbXSA9IFtdO1xuICBjb25zdCBwdXNoTGluZXMgPSAocGFydDogc3RyaW5nKSA9PiB7XG4gICAgbGV0IGZlbmNlOiBzdHJpbmdbXSB8IG51bGwgPSBudWxsO1xuICAgIGxldCBtYXJrID0gJyc7XG4gICAgZm9yIChjb25zdCBsaW5lIG9mIHBhcnQuc3BsaXQoJ1xcbicpKSB7XG4gICAgICBjb25zdCBmID0gL15cXHMqKGBgYCt8fn5+KykvLmV4ZWMobGluZSk7XG4gICAgICBpZiAoZmVuY2UpIHtcbiAgICAgICAgZmVuY2UucHVzaChsaW5lKTtcbiAgICAgICAgaWYgKGYgJiYgbGluZS50cmltKCkuc3RhcnRzV2l0aChtYXJrKSkge1xuICAgICAgICAgIG91dC5wdXNoKHsgdGV4dDogZmVuY2Uuam9pbignXFxuJyksIGF0b21pYzogdHJ1ZSB9KTtcbiAgICAgICAgICBmZW5jZSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSBpZiAoZikge1xuICAgICAgICBmZW5jZSA9IFtsaW5lXTtcbiAgICAgICAgbWFyayA9IGZbMV07XG4gICAgICB9IGVsc2Ugb3V0LnB1c2goeyB0ZXh0OiBsaW5lLCBhdG9taWM6IGZhbHNlIH0pO1xuICAgIH1cbiAgICBpZiAoZmVuY2UpIG91dC5wdXNoKHsgdGV4dDogZmVuY2Uuam9pbignXFxuJyksIGF0b21pYzogdHJ1ZSB9KTtcbiAgfTtcbiAgbGV0IGF0ID0gMDtcbiAgZm9yIChjb25zdCBiIG9mIGZpbmRCbG9ja3ModGV4dCkpIHtcbiAgICBwdXNoTGluZXModGV4dC5zbGljZShhdCwgYi5zdGFydCkpO1xuICAgIG91dC5wdXNoKHsgdGV4dDogdGV4dC5zbGljZShiLnN0YXJ0LCBiLmVuZCksIGF0b21pYzogdHJ1ZSB9KTtcbiAgICBhdCA9IGIuZW5kO1xuICB9XG4gIHB1c2hMaW5lcyh0ZXh0LnNsaWNlKGF0KSk7XG4gIHJldHVybiBvdXQ7XG59XG5cbi8qKiBBZGRzIHdoYXQgYGV4dHJhYCBoYXMgdGhhdCBgdGFyZ2V0YCBsYWNrcyB0byB0aGUgZW5kIG9mIGB0YXJnZXRgJ3MgdGV4dCwgYmVmb3JlIGl0cyB0cmFpbGluZyBibGFuayBsaW5lcy4gKi9cbmZ1bmN0aW9uIGFwcGVuZFVuaXF1ZSh0YXJnZXQ6IHN0cmluZywgZXh0cmE6IHN0cmluZywgc2tpcFRpdGxlOiBib29sZWFuKTogc3RyaW5nIHtcbiAgY29uc3QgaGF2ZSA9IG5ldyBTZXQodGFyZ2V0LnNwbGl0KCdcXG4nKS5tYXAobGluZUtleSkpO1xuICBjb25zdCBoYXNUaXRsZSA9IC9eI1sgXFx0XS9tLnRlc3QodGFyZ2V0KTtcbiAgY29uc3QgYWRkOiBzdHJpbmdbXSA9IFtdO1xuICBmb3IgKGNvbnN0IGMgb2YgY2h1bmtzKGV4dHJhKSkge1xuICAgIGlmIChjLmF0b21pYykge1xuICAgICAgaWYgKCF0YXJnZXQuaW5jbHVkZXMoYy50ZXh0LnRyaW0oKSkpIGFkZC5wdXNoKGMudGV4dCk7XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgY29uc3QgayA9IGxpbmVLZXkoYy50ZXh0KTtcbiAgICBpZiAoIWspIGFkZC5wdXNoKCcnKTtcbiAgICBlbHNlIGlmIChza2lwVGl0bGUgJiYgaGFzVGl0bGUgJiYgL14jWyBcXHRdLy50ZXN0KGMudGV4dC50cmltKCkpKSBjb250aW51ZTtcbiAgICBlbHNlIGlmICghaGF2ZS5oYXMoaykpIHtcbiAgICAgIGhhdmUuYWRkKGspO1xuICAgICAgYWRkLnB1c2goYy50ZXh0KTtcbiAgICB9XG4gIH1cbiAgY29uc3QgdGV4dCA9IGFkZC5qb2luKCdcXG4nKS5yZXBsYWNlKC9eXFxuK3xcXG4rJC9nLCAnJykucmVwbGFjZSgvXFxuezMsfS9nLCAnXFxuXFxuJyk7XG4gIGlmICghdGV4dC50cmltKCkpIHJldHVybiB0YXJnZXQ7XG4gIGNvbnN0IHRhaWwgPSAvXFxuKiQvLmV4ZWModGFyZ2V0KSFbMF07XG4gIGNvbnN0IGhlYWQgPSB0YXJnZXQuc2xpY2UoMCwgdGFyZ2V0Lmxlbmd0aCAtIHRhaWwubGVuZ3RoKTtcbiAgcmV0dXJuIGAke2hlYWR9JHtoZWFkID8gJ1xcbicgOiAnJ30ke3RleHR9JHt0YWlsLmxlbmd0aCA/IHRhaWwgOiAnXFxuJ31gO1xufVxuXG4vKiogV2hlcmUgYSBtYXJrZXIgYmxvY2sgb2YgdGhpcyBuYW1lIGlzIGluIHRoZSBzZWN0aW9ucywgaWYgYW55d2hlcmUuICovXG5mdW5jdGlvbiBsb2NhdGUoc2VjdGlvbnM6IFNlY3Rpb25bXSwgbmFtZTogc3RyaW5nKTogeyBpbmRleDogbnVtYmVyOyBibG9jazogQmxvY2sgfSB8IG51bGwge1xuICBmb3IgKGxldCBpID0gMDsgaSA8IHNlY3Rpb25zLmxlbmd0aDsgaSsrKSB7XG4gICAgY29uc3QgYmxvY2sgPSBmaW5kQmxvY2tzKHNlY3Rpb25zW2ldLmNvbnRlbnQpLmZpbmQoKGIpID0+IGIubmFtZSA9PT0gbmFtZSk7XG4gICAgaWYgKGJsb2NrKSByZXR1cm4geyBpbmRleDogaSwgYmxvY2sgfTtcbiAgfVxuICByZXR1cm4gbnVsbDtcbn1cblxuLyoqXG4gKiBUaGUgc3Vydml2b3IncyBib2R5IHdpdGggdGhlIGxvc2VyJ3MgYWRkZWQuIE1hcmtlciBibG9ja3MgYm90aCBoYXZlIGtlZXAgdGhlIGZpbGxlZCBvciBsb25nZXIgb25lOyBhIGJsb2NrIG9ubHkgdGhlXG4gKiBsb3NlciBoYXMgY29tZXMgd2l0aCBpdHMgc2VjdGlvbi4gU2VjdGlvbnMgYm90aCBoYXZlIGdldCB0aGUgbG9zZXIncyBsaW5lcyB0aGUgc3Vydml2b3IgbGFja3M7IHNlY3Rpb25zIG9ubHkgdGhlIGxvc2VyXG4gKiBoYXMgYXJlIGFkZGVkIGF0IHRoZSBlbmQuIE5vdGhpbmcgdGhlIGxvc2VyJ3MgaHVtYW4td3JpdHRlbiBzZWN0aW9ucyBzYXkgaXMgbG9zdC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1lcmdlQm9kaWVzKHN1cnZpdm9yOiBzdHJpbmcsIGxvc2VyOiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBzZWN0aW9ucyA9IHNwbGl0U2VjdGlvbnMoc3Vydml2b3IpO1xuICBmb3IgKGNvbnN0IGxzIG9mIHNwbGl0U2VjdGlvbnMobG9zZXIpKSB7XG4gICAgbGV0IGNvbnRlbnQgPSBscy5jb250ZW50O1xuICAgIGNvbnN0IGJsb2NrcyA9IGZpbmRCbG9ja3MoY29udGVudCk7XG4gICAgZm9yIChsZXQgaSA9IGJsb2Nrcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgbGIgPSBibG9ja3NbaV07XG4gICAgICBjb25zdCBmb3VuZCA9IGxvY2F0ZShzZWN0aW9ucywgbGIubmFtZSk7XG4gICAgICBpZiAoIWZvdW5kKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHRhcmdldCA9IHNlY3Rpb25zW2ZvdW5kLmluZGV4XTtcbiAgICAgIGlmIChsb3NlcldpbnMoZm91bmQuYmxvY2ssIGxiKSkgdGFyZ2V0LmNvbnRlbnQgPSByZXBsYWNlSW5uZXIodGFyZ2V0LmNvbnRlbnQsIGZvdW5kLmJsb2NrLCBsYi5pbm5lcik7XG4gICAgICBjb250ZW50ID0gY29udGVudC5zbGljZSgwLCBsYi5zdGFydCkgKyBjb250ZW50LnNsaWNlKGxiLmVuZCk7XG4gICAgfVxuICAgIGNvbnN0IHNhbWUgPSBzZWN0aW9ucy5maW5kKChzKSA9PiBoZWFkaW5nS2V5KHMuaGVhZGluZykgPT09IGhlYWRpbmdLZXkobHMuaGVhZGluZykgJiYgKHMuaGVhZGluZyA9PT0gbnVsbCkgPT09IChscy5oZWFkaW5nID09PSBudWxsKSk7XG4gICAgaWYgKHNhbWUpIHtcbiAgICAgIHNhbWUuY29udGVudCA9IGFwcGVuZFVuaXF1ZShzYW1lLmNvbnRlbnQsIGNvbnRlbnQsIGxzLmhlYWRpbmcgPT09IG51bGwpO1xuICAgICAgY29udGludWU7XG4gICAgfVxuICAgIGlmICghY29udGVudC50cmltKCkgJiYgbHMuaGVhZGluZyAhPT0gbnVsbCAmJiBibG9ja3MubGVuZ3RoKSBjb250aW51ZTsgLy8gaXRzIGJsb2NrcyB3ZXJlIGFsbCBtZXJnZWQgaW50byBvdGhlcnNcbiAgICBpZiAoIWNvbnRlbnQudHJpbSgpICYmIGxzLmhlYWRpbmcgPT09IG51bGwpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGxhc3QgPSBzZWN0aW9uc1tzZWN0aW9ucy5sZW5ndGggLSAxXTtcbiAgICBjb25zdCBsYXN0VGV4dCA9IChsYXN0LmhlYWRpbmcgPz8gJycpICsgbGFzdC5jb250ZW50O1xuICAgIGlmIChsYXN0VGV4dCAmJiAhbGFzdFRleHQuZW5kc1dpdGgoJ1xcblxcbicpKSBsYXN0LmNvbnRlbnQgKz0gbGFzdFRleHQuZW5kc1dpdGgoJ1xcbicpID8gJ1xcbicgOiAnXFxuXFxuJztcbiAgICBjb25zdCBoZWFkaW5nID0gbHMuaGVhZGluZyAmJiAhbHMuaGVhZGluZy5lbmRzV2l0aCgnXFxuJykgPyBgJHtscy5oZWFkaW5nfVxcbmAgOiBscy5oZWFkaW5nO1xuICAgIHNlY3Rpb25zLnB1c2goeyBoZWFkaW5nLCBjb250ZW50OiBjb250ZW50LmVuZHNXaXRoKCdcXG4nKSB8fCAhY29udGVudCA/IGNvbnRlbnQgOiBgJHtjb250ZW50fVxcbmAgfSk7XG4gIH1cbiAgcmV0dXJuIGpvaW5TZWN0aW9ucyhzZWN0aW9ucyk7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTGlua1RhcmdldHMge1xuICAvKiogVGhlIHN1cnZpdm9yIGFzIGEgd2lraWxpbmsgdGFyZ2V0IChgTm90ZWAgb3IgYEZvbGRlci9Ob3RlYCksIGZvciB0aGUgZmlsZSBiZWluZyByZXdyaXR0ZW4uICovXG4gIHdpa2k6IHN0cmluZztcbiAgLyoqIFRoZSBzdXJ2aXZvciBhcyBhIG1hcmtkb3duIGxpbmsgdGFyZ2V0LCB3aXRoIGAubWRgLiAqL1xuICBtYXJrZG93bjogc3RyaW5nO1xufVxuXG4vKipcbiAqIGB0ZXh0YCB3aXRoIGV2ZXJ5IGxpbmsgdG8gdGhlIGxvc2VyIHBvaW50ZWQgYXQgdGhlIHN1cnZpdm9yOiB3aWtpbGlua3MgYW5kIGVtYmVkcyAoa2VlcGluZyBhIGhlYWRpbmcgb3IgYmxvY2tcbiAqIHJlZmVyZW5jZSBhbmQgYW4gYWxpYXMpIGFuZCBtYXJrZG93biBsaW5rcy4gYGlzTG9zZXJgIHNheXMgd2hldGhlciBhIGxpbmsgdGFyZ2V0IHJlc29sdmVzIHRvIHRoZSBsb3Nlci5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJld3JpdGVMaW5rcyh0ZXh0OiBzdHJpbmcsIGlzTG9zZXI6ICh0YXJnZXQ6IHN0cmluZykgPT4gYm9vbGVhbiwgdG86IExpbmtUYXJnZXRzKTogc3RyaW5nIHtcbiAgbGV0IG91dCA9IHRleHQucmVwbGFjZSgvKCE/KVxcW1xcWyhbXlxcXXwjXlxcbl0rKSgoPzojfFxcXilbXlxcXXxcXG5dKik/KFxcfFteXFxdXFxuXSopP1xcXVxcXS9nLCAoYWxsLCBiYW5nOiBzdHJpbmcsIHRhcmdldDogc3RyaW5nLCBzdWIgPSAnJywgYWxpYXMgPSAnJykgPT5cbiAgICBpc0xvc2VyKHRhcmdldC50cmltKCkpID8gYCR7YmFuZ31bWyR7dG8ud2lraX0ke3N1Yn0ke2FsaWFzfV1dYCA6IGFsbCxcbiAgKTtcbiAgb3V0ID0gb3V0LnJlcGxhY2UoLyghP1xcW1teXFxdXFxuXSpcXF1cXCgpKDxbXj5cXG5dKz58W14pXFxzXSspKFxcKSkvZywgKGFsbCwgb3Blbjogc3RyaW5nLCByYXc6IHN0cmluZywgY2xvc2U6IHN0cmluZykgPT4ge1xuICAgIGNvbnN0IGJhcmUgPSByYXcucmVwbGFjZSgvXjx8PiQvZywgJycpO1xuICAgIGNvbnN0IGhhc2ggPSBiYXJlLmluZGV4T2YoJyMnKTtcbiAgICBjb25zdCBwYXRoID0gaGFzaCA8IDAgPyBiYXJlIDogYmFyZS5zbGljZSgwLCBoYXNoKTtcbiAgICBpZiAoL15bYS16XVthLXowLTkrLi1dKjovaS50ZXN0KHBhdGgpIHx8ICEvXFwubWQkL2kudGVzdChwYXRoKSkgcmV0dXJuIGFsbDtcbiAgICBsZXQgZGVjb2RlZCA9IHBhdGg7XG4gICAgdHJ5IHtcbiAgICAgIGRlY29kZWQgPSBkZWNvZGVVUkkocGF0aCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gYWxsO1xuICAgIH1cbiAgICBpZiAoIWlzTG9zZXIoZGVjb2RlZCkpIHJldHVybiBhbGw7XG4gICAgY29uc3Qgc3ViID0gaGFzaCA8IDAgPyAnJyA6IGJhcmUuc2xpY2UoaGFzaCk7XG4gICAgcmV0dXJuIGAke29wZW59JHtyYXcuc3RhcnRzV2l0aCgnPCcpID8gYDwke3RvLm1hcmtkb3dufSR7c3VifT5gIDogYCR7ZW5jb2RlVVJJKHRvLm1hcmtkb3duKX0ke3N1Yn1gfSR7Y2xvc2V9YDtcbiAgfSk7XG4gIHJldHVybiBvdXQ7XG59XG4iLCAiLy8gU2V0dGluZ3M6IHRoZSBkZWZhdWx0cywgdGhlaXIgbWVyZ2Ugd2l0aCBzYXZlZCBkYXRhLCBhbmQgd2hpY2ggbm90ZXMgY291bnQgYXMgbWVldGluZ3MuIE5vIG9ic2lkaWFuIGltcG9ydCwgc28gdGVzdGVkIGFsb25lLlxuXG5leHBvcnQgdHlwZSBHZW5lcmF0b3IgPSAnbW9kZWwtZnJlZScgfCAnY29tbWFuZCc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2V0dGluZ3Mge1xuICAvKiogV2hlcmUgbWVldGluZyBub3RlcyBsaXZlLCBhcyBhIGdsb2Igb3ZlciB2YXVsdCBwYXRocy4gRW1wdHk6IHRoZSB3aG9sZSB2YXVsdC4gKi9cbiAgZm9sZGVyOiBzdHJpbmc7XG4gIC8qKiBBIG5vdGUgaXMgYSBtZWV0aW5nIHdoZW4gdGhpcyBwcm9wZXJ0eSBoYXMgdGhpcyB2YWx1ZS4gQW4gZW1wdHkgdmFsdWUgdHVybnMgdGhlIGZpbHRlciBvZmYuICovXG4gIHR5cGVLZXk6IHN0cmluZztcbiAgdHlwZVZhbHVlOiBzdHJpbmc7XG4gIGV2ZW50SWRLZXk6IHN0cmluZztcbiAgZGF0ZUtleTogc3RyaW5nO1xuICBzdGFydEtleTogc3RyaW5nO1xuICBhdHRlbmRlZXNLZXk6IHN0cmluZztcbiAgYWxpYXNLZXk6IHN0cmluZztcbiAgLyoqIFN0YXJ0IHRpbWVzIHRoaXMgbWFueSBtaW51dGVzIGFwYXJ0LCBvbiB0aGUgc2FtZSBkYXRlLCBhcmUgdGhlIHNhbWUgbWVldGluZy4gKi9cbiAgdGltZVdpbmRvdzogbnVtYmVyO1xuICAvKiogVGl0bGVzIGF0IGxlYXN0IHRoaXMgc2ltaWxhciAoMCB0byAxKSwgb24gdGhlIHNhbWUgZGF0ZSwgYXJlIHRoZSBzYW1lIG1lZXRpbmcuICovXG4gIHRpdGxlVGhyZXNob2xkOiBudW1iZXI7XG4gIC8qKiBNYXJrZXIgbmFtZXMgKGA8IS0tIEJFR0lOIFggLS0+YCkgd2hvc2UgYmxvY2tzIGFyZSBzdW1tYXJpZXMgdG8gY29tYmluZS4gKi9cbiAgc291cmNlczogc3RyaW5nW107XG4gIGdlbmVyYXRvcjogR2VuZXJhdG9yO1xuICBjb21tYW5kOiBzdHJpbmc7XG4gIC8qKiBSZS1zdW1tYXJpemUgYSBtZWV0aW5nIG5vdGUgc2hvcnRseSBhZnRlciBpdHMgc291cmNlIGJsb2NrcyBjaGFuZ2UuICovXG4gIGF1dG9Pbk1vZGlmeTogYm9vbGVhbjtcbiAgLyoqIENvbGxhcHNlIHRoZSBzb3VyY2Ugc2VjdGlvbnMgaW4gcmVhZGluZyB2aWV3OyBhIGNsaWNrIG9uIGEgc291cmNlIGhlYWRpbmcgc2hvd3MgdGhlbS4gKi9cbiAgZm9sZFNvdXJjZXM6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUUzogU2V0dGluZ3MgPSB7XG4gIGZvbGRlcjogJ01lZXRpbmdzLyoqJyxcbiAgdHlwZUtleTogJ1R5cGUnLFxuICB0eXBlVmFsdWU6ICdNZWV0aW5nJyxcbiAgZXZlbnRJZEtleTogJ0V2ZW50LWlkJyxcbiAgZGF0ZUtleTogJ0RhdGUnLFxuICBzdGFydEtleTogJ1N0YXJ0JyxcbiAgYXR0ZW5kZWVzS2V5OiAnQXR0ZW5kZWVzJyxcbiAgYWxpYXNLZXk6ICdBbGlhcycsXG4gIHRpbWVXaW5kb3c6IDIwLFxuICB0aXRsZVRocmVzaG9sZDogMC44LFxuICBzb3VyY2VzOiBbJ1pPT00gTk9URVMnLCAnTE9DQUwgU1VNTUFSWSddLFxuICBnZW5lcmF0b3I6ICdtb2RlbC1mcmVlJyxcbiAgY29tbWFuZDogJ2NsYXVkZSAtcCcsXG4gIGF1dG9Pbk1vZGlmeTogdHJ1ZSxcbiAgZm9sZFNvdXJjZXM6IHRydWUsXG59O1xuXG4vKiogU2F2ZWQgZGF0YSBvdmVyIHRoZSBkZWZhdWx0czsgdmFsdWVzIG9mIHRoZSB3cm9uZyB0eXBlIGZhbGwgYmFjayB0byB0aGUgZGVmYXVsdC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBtZXJnZVNldHRpbmdzKHNhdmVkOiB1bmtub3duKTogU2V0dGluZ3Mge1xuICBjb25zdCBvdXQ6IFNldHRpbmdzID0geyAuLi5ERUZBVUxUUywgc291cmNlczogWy4uLkRFRkFVTFRTLnNvdXJjZXNdIH07XG4gIGlmICghc2F2ZWQgfHwgdHlwZW9mIHNhdmVkICE9PSAnb2JqZWN0JykgcmV0dXJuIG91dDtcbiAgY29uc3QgcyA9IHNhdmVkIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICBmb3IgKGNvbnN0IGtleSBvZiBPYmplY3Qua2V5cyhERUZBVUxUUykgYXMgKGtleW9mIFNldHRpbmdzKVtdKSB7XG4gICAgY29uc3QgdiA9IHNba2V5XTtcbiAgICBjb25zdCBkID0gREVGQVVMVFNba2V5XTtcbiAgICBpZiAoQXJyYXkuaXNBcnJheShkKSkge1xuICAgICAgaWYgKEFycmF5LmlzQXJyYXkodikpIChvdXQgYXMgYW55KVtrZXldID0gdi5maWx0ZXIoKHgpID0+IHR5cGVvZiB4ID09PSAnc3RyaW5nJyk7XG4gICAgfSBlbHNlIGlmICh0eXBlb2YgdiA9PT0gdHlwZW9mIGQpIChvdXQgYXMgYW55KVtrZXldID0gdjtcbiAgfVxuICBpZiAob3V0LmdlbmVyYXRvciAhPT0gJ21vZGVsLWZyZWUnICYmIG91dC5nZW5lcmF0b3IgIT09ICdjb21tYW5kJykgb3V0LmdlbmVyYXRvciA9IERFRkFVTFRTLmdlbmVyYXRvcjtcbiAgcmV0dXJuIG91dDtcbn1cblxuLyoqIFwiWk9PTSBOT1RFUywgbG9jYWwgc3VtbWFyeVwiIC0+IFtcIlpPT00gTk9URVNcIiwgXCJMT0NBTCBTVU1NQVJZXCJdLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlTGlzdCh0ZXh0OiBzdHJpbmcpOiBzdHJpbmdbXSB7XG4gIHJldHVybiBbLi4ubmV3IFNldCh0ZXh0LnNwbGl0KCcsJykubWFwKChzKSA9PiBzLnRyaW0oKS50b1VwcGVyQ2FzZSgpKS5maWx0ZXIoQm9vbGVhbikpXTtcbn1cblxuLyoqIGAqKmAgYW55IGRlcHRoLCBgKmAgd2l0aGluIG9uZSBmb2xkZXIsIGA/YCBvbmUgY2hhcmFjdGVyLiBBIGdsb2Igd2l0aG91dCB3aWxkY2FyZHMgbWF0Y2hlcyB0aGF0IGZvbGRlciBhbmQgYmVsb3cuICovXG5leHBvcnQgZnVuY3Rpb24gZ2xvYlRvUmVnRXhwKGdsb2I6IHN0cmluZyk6IFJlZ0V4cCB7XG4gIGNvbnN0IGcgPSBnbG9iLnRyaW0oKS5yZXBsYWNlKC9eXFwvKy8sICcnKTtcbiAgaWYgKCFnKSByZXR1cm4gL14vO1xuICBpZiAoIS9bKj9dLy50ZXN0KGcpKSByZXR1cm4gbmV3IFJlZ0V4cChgXiR7ZXNjYXBlUmUoZy5yZXBsYWNlKC9cXC8rJC8sICcnKSl9KC98JClgKTtcbiAgbGV0IHJlID0gJyc7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgZy5sZW5ndGg7IGkrKykge1xuICAgIGNvbnN0IGMgPSBnW2ldO1xuICAgIGlmIChjID09PSAnKicgJiYgZ1tpICsgMV0gPT09ICcqJykge1xuICAgICAgcmUgKz0gJy4qJztcbiAgICAgIGkrKztcbiAgICAgIGlmIChnW2kgKyAxXSA9PT0gJy8nKSBpKys7XG4gICAgfSBlbHNlIGlmIChjID09PSAnKicpIHJlICs9ICdbXi9dKic7XG4gICAgZWxzZSBpZiAoYyA9PT0gJz8nKSByZSArPSAnW14vXSc7XG4gICAgZWxzZSByZSArPSBlc2NhcGVSZShjKTtcbiAgfVxuICByZXR1cm4gbmV3IFJlZ0V4cChgXiR7cmV9JGApO1xufVxuXG5jb25zdCBlc2NhcGVSZSA9IChzOiBzdHJpbmcpOiBzdHJpbmcgPT4gcy5yZXBsYWNlKC9bLiorP14ke30oKXxbXFxdXFxcXF0vZywgJ1xcXFwkJicpO1xuXG4vKiogV2hldGhlciBhIG5vdGUgYXQgYHBhdGhgIHdpdGggdGhpcyBmcm9udG1hdHRlciBpcyBhIG1lZXRpbmcgdW5kZXIgdGhlc2Ugc2V0dGluZ3MuICovXG5leHBvcnQgZnVuY3Rpb24gaXNNZWV0aW5nKHBhdGg6IHN0cmluZywgZnJvbnRtYXR0ZXI6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5kZWZpbmVkLCBzOiBTZXR0aW5ncyk6IGJvb2xlYW4ge1xuICBpZiAoIXBhdGguZW5kc1dpdGgoJy5tZCcpIHx8ICFnbG9iVG9SZWdFeHAocy5mb2xkZXIpLnRlc3QocGF0aCkpIHJldHVybiBmYWxzZTtcbiAgaWYgKCFzLnR5cGVWYWx1ZS50cmltKCkpIHJldHVybiB0cnVlO1xuICBjb25zdCB2ID0gZnJvbnRtYXR0ZXI/LltzLnR5cGVLZXldO1xuICBjb25zdCB2YWx1ZXMgPSBBcnJheS5pc0FycmF5KHYpID8gdiA6IFt2XTtcbiAgcmV0dXJuIHZhbHVlcy5zb21lKCh4KSA9PiBTdHJpbmcoeCA/PyAnJykudHJpbSgpLnRvTG93ZXJDYXNlKCkgPT09IHMudHlwZVZhbHVlLnRyaW0oKS50b0xvd2VyQ2FzZSgpKTtcbn1cbiIsICIvLyBUaGUgc2V0dGluZ3MgcGFnZTogd2hpY2ggbm90ZXMgYXJlIG1lZXRpbmdzLCBob3cgdGhleSBhcmUgbWF0Y2hlZCwgYW5kIGhvdyBzdW1tYXJpZXMgYXJlIGNvbWJpbmVkLlxuaW1wb3J0IHsgUGxhdGZvcm0sIFBsdWdpblNldHRpbmdUYWIsIFNldHRpbmcsIHR5cGUgQXBwLCB0eXBlIFBsdWdpbiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IERFRkFVTFRTLCBwYXJzZUxpc3QsIHR5cGUgR2VuZXJhdG9yLCB0eXBlIFNldHRpbmdzIH0gZnJvbSAnLi9zZXR0aW5ncyc7XG5pbXBvcnQgeyBjb25maXJtLCBoZWwsIHNlY3Rpb24gfSBmcm9tICcuL3VpJztcblxuZXhwb3J0IGludGVyZmFjZSBTZXR0aW5nc0hvc3QgZXh0ZW5kcyBQbHVnaW4ge1xuICBzZXR0aW5nczogU2V0dGluZ3M7XG4gIHVwZGF0ZShwYXRjaDogUGFydGlhbDxTZXR0aW5ncz4pOiBQcm9taXNlPHZvaWQ+O1xuICByZXNldFNldHRpbmdzKCk6IFByb21pc2U8dm9pZD47XG59XG5cbnR5cGUgS2V5RmllbGQgPSAndHlwZUtleScgfCAnZXZlbnRJZEtleScgfCAnZGF0ZUtleScgfCAnc3RhcnRLZXknIHwgJ2F0dGVuZGVlc0tleScgfCAnYWxpYXNLZXknO1xuXG5jb25zdCBLRVlTOiB7IGtleTogS2V5RmllbGQ7IG5hbWU6IHN0cmluZzsgZGVzYzogc3RyaW5nIH1bXSA9IFtcbiAgeyBrZXk6ICd0eXBlS2V5JywgbmFtZTogJ1R5cGUnLCBkZXNjOiAnVGhlIHByb3BlcnR5IHRoYXQgc2F5cyBhIG5vdGUgaXMgYSBtZWV0aW5nLicgfSxcbiAgeyBrZXk6ICdldmVudElkS2V5JywgbmFtZTogJ0V2ZW50IGlkJywgZGVzYzogJ1RoZSBjYWxlbmRhciBldmVudCBpZC4gTm90ZXMgd2l0aCB0aGUgc2FtZSBpZCBhcmUgdGhlIHNhbWUgbWVldGluZy4nIH0sXG4gIHsga2V5OiAnZGF0ZUtleScsIG5hbWU6ICdEYXRlJywgZGVzYzogJ1RoZSBtZWV0aW5nIGRhdGUsIFlZWVktTU0tREQuIFdpdGhvdXQgaXQsIHRoZSBkYXRlIGF0IHRoZSBzdGFydCBvZiB0aGUgZmlsZSBuYW1lIGlzIHVzZWQuJyB9LFxuICB7IGtleTogJ3N0YXJ0S2V5JywgbmFtZTogJ1N0YXJ0IHRpbWUnLCBkZXNjOiAnVGhlIHN0YXJ0IHRpbWUsIEhIOk1NLicgfSxcbiAgeyBrZXk6ICdhdHRlbmRlZXNLZXknLCBuYW1lOiAnQXR0ZW5kZWVzJywgZGVzYzogJ1RoZSBsaXN0IG9mIGF0dGVuZGVlcy4gT24gYSBtZXJnZSwgdGhlIG5vdGUgd2l0aCBtb3JlIGF0dGVuZGVlcyBzdGF5cy4nIH0sXG4gIHsga2V5OiAnYWxpYXNLZXknLCBuYW1lOiAnQWxpYXMnLCBkZXNjOiAnT3RoZXIgdGl0bGVzIG9mIHRoZSBub3RlLCBjb21wYXJlZCBhcyB3ZWxsIGFzIHRoZSBmaWxlIG5hbWUuJyB9LFxuXTtcblxuZXhwb3J0IGNsYXNzIE1lZXRpbmdNZXJnZVNldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHByaXZhdGUgcGx1Z2luOiBTZXR0aW5nc0hvc3QpIHtcbiAgICBzdXBlcihhcHAsIHBsdWdpbik7XG4gIH1cblxuICBkaXNwbGF5KCk6IHZvaWQge1xuICAgIGNvbnN0IHsgY29udGFpbmVyRWwgfSA9IHRoaXM7XG4gICAgY29uc3QgcyA9IHRoaXMucGx1Z2luLnNldHRpbmdzO1xuICAgIGNvbnRhaW5lckVsLmVtcHR5KCk7XG5cbiAgICBjb25zdCBtZWV0aW5ncyA9IHNlY3Rpb24oY29udGFpbmVyRWwsICdNZWV0aW5ncycsICdXaGljaCBub3RlcyBhcmUgbWVldGluZyBub3Rlcy4nKTtcbiAgICBuZXcgU2V0dGluZyhtZWV0aW5ncylcbiAgICAgIC5zZXROYW1lKCdGb2xkZXInKVxuICAgICAgLnNldERlc2MoJ0EgZ2xvYiBvdmVyIHZhdWx0IHBhdGhzOiAqKiBpcyBhbnkgZGVwdGgsICogYW55IG5hbWUgaW4gb25lIGZvbGRlci4gRW1wdHk6IHRoZSB3aG9sZSB2YXVsdC4nKVxuICAgICAgLmFkZFRleHQoKHQpID0+IHQuc2V0UGxhY2Vob2xkZXIoREVGQVVMVFMuZm9sZGVyKS5zZXRWYWx1ZShzLmZvbGRlcikub25DaGFuZ2UoKHYpID0+IHZvaWQgdGhpcy5wbHVnaW4udXBkYXRlKHsgZm9sZGVyOiB2LnRyaW0oKSB9KSkpO1xuICAgIG5ldyBTZXR0aW5nKG1lZXRpbmdzKVxuICAgICAgLnNldE5hbWUoJ05vdGUgdHlwZScpXG4gICAgICAuc2V0RGVzYyhgT25seSBub3RlcyB3aG9zZSAke3MudHlwZUtleX0gcHJvcGVydHkgaXMgdGhpcy4gRW1wdHk6IGV2ZXJ5IG5vdGUgaW4gdGhlIGZvbGRlci5gKVxuICAgICAgLmFkZFRleHQoKHQpID0+IHQuc2V0UGxhY2Vob2xkZXIoREVGQVVMVFMudHlwZVZhbHVlKS5zZXRWYWx1ZShzLnR5cGVWYWx1ZSkub25DaGFuZ2UoKHYpID0+IHZvaWQgdGhpcy5wbHVnaW4udXBkYXRlKHsgdHlwZVZhbHVlOiB2LnRyaW0oKSB9KSkpO1xuICAgIGNvbnN0IG5hbWVzID0gKCkgPT4gS0VZUy5tYXAoKGspID0+IHRoaXMucGx1Z2luLnNldHRpbmdzW2sua2V5XSkuam9pbignLCAnKTtcbiAgICBjb25zdCBrZXlzUm93ID0gKHBhZ2U6IEhUTUxFbGVtZW50KSA9PiB7XG4gICAgICBmb3IgKGNvbnN0IGsgb2YgS0VZUykge1xuICAgICAgICBuZXcgU2V0dGluZyhwYWdlKVxuICAgICAgICAgIC5zZXROYW1lKGsubmFtZSlcbiAgICAgICAgICAuc2V0RGVzYyhrLmRlc2MpXG4gICAgICAgICAgLmFkZFRleHQoKHQpID0+XG4gICAgICAgICAgICB0XG4gICAgICAgICAgICAgIC5zZXRQbGFjZWhvbGRlcihERUZBVUxUU1trLmtleV0pXG4gICAgICAgICAgICAgIC5zZXRWYWx1ZSh0aGlzLnBsdWdpbi5zZXR0aW5nc1trLmtleV0pXG4gICAgICAgICAgICAgIC5vbkNoYW5nZSgodikgPT4gdm9pZCB0aGlzLnBsdWdpbi51cGRhdGUoeyBbay5rZXldOiB2LnRyaW0oKSB8fCBERUZBVUxUU1trLmtleV0gfSBhcyBQYXJ0aWFsPFNldHRpbmdzPikpLFxuICAgICAgICAgICk7XG4gICAgICB9XG4gICAgfTtcbiAgICBpZiAoaGVsKSBoZWwudWkuc2V0dGluZ3Muc3VicGFnZVJvdyh0aGlzLmFwcCwgbWVldGluZ3MsIHsgbmFtZTogJ1Byb3BlcnR5IG5hbWVzJywgZGVzYzogbmFtZXMoKSwgdGl0bGU6ICdQcm9wZXJ0eSBuYW1lcycsIHJlbmRlcjoga2V5c1JvdyB9KTtcbiAgICBlbHNlIGtleXNSb3coc2VjdGlvbihjb250YWluZXJFbCwgJ1Byb3BlcnR5IG5hbWVzJykpO1xuXG4gICAgY29uc3QgbWF0Y2hpbmcgPSBzZWN0aW9uKGNvbnRhaW5lckVsLCAnTWF0Y2hpbmcnLCAnTm90ZXMgd2l0aCB0aGUgc2FtZSBldmVudCBpZCBhcmUgYWx3YXlzIHRoZSBzYW1lIG1lZXRpbmcuIFdpdGhvdXQgb25lLCBub3RlcyBvbiB0aGUgc2FtZSBkYXRlIGFyZSBtYXRjaGVkIGJ5IHN0YXJ0IHRpbWUsIHRoZW4gYnkgdGl0bGUuJyk7XG4gICAgbmV3IFNldHRpbmcobWF0Y2hpbmcpXG4gICAgICAuc2V0TmFtZSgnU3RhcnQgdGltZSB3aW5kb3cnKVxuICAgICAgLnNldERlc2MoJ05vdGVzIHRoYXQgc3RhcnQgdGhpcyBtYW55IG1pbnV0ZXMgYXBhcnQgb3IgbGVzcyBhcmUgdGhlIHNhbWUgbWVldGluZy4nKVxuICAgICAgLmFkZFNsaWRlcigoc2wpID0+IHNsLnNldExpbWl0cygwLCAxMjAsIDUpLnNldFZhbHVlKHMudGltZVdpbmRvdykuc2V0RHluYW1pY1Rvb2x0aXAoKS5vbkNoYW5nZSgodikgPT4gdm9pZCB0aGlzLnBsdWdpbi51cGRhdGUoeyB0aW1lV2luZG93OiB2IH0pKSk7XG4gICAgbmV3IFNldHRpbmcobWF0Y2hpbmcpXG4gICAgICAuc2V0TmFtZSgnVGl0bGUgc2ltaWxhcml0eScpXG4gICAgICAuc2V0RGVzYygnSG93IGFsaWtlIHR3byB0aXRsZXMgbXVzdCBiZSwgaW4gcGVyY2VudCwgYWZ0ZXIgY2FzZSBhbmQgc2VwYXJhdG9ycyBzdWNoIGFzIF8gLSA8PiBhcmUgaWdub3JlZC4nKVxuICAgICAgLmFkZFNsaWRlcigoc2wpID0+XG4gICAgICAgIHNsXG4gICAgICAgICAgLnNldExpbWl0cyg1MCwgMTAwLCA1KVxuICAgICAgICAgIC5zZXRWYWx1ZShNYXRoLnJvdW5kKHMudGl0bGVUaHJlc2hvbGQgKiAxMDApKVxuICAgICAgICAgIC5zZXREeW5hbWljVG9vbHRpcCgpXG4gICAgICAgICAgLm9uQ2hhbmdlKCh2KSA9PiB2b2lkIHRoaXMucGx1Z2luLnVwZGF0ZSh7IHRpdGxlVGhyZXNob2xkOiB2IC8gMTAwIH0pKSxcbiAgICAgICk7XG5cbiAgICBjb25zdCBzdW1tYXJ5ID0gc2VjdGlvbihjb250YWluZXJFbCwgJ0NvbWJpbmVkIHN1bW1hcnknLCAnQSBub3RlIHdpdGggdHdvIG9yIG1vcmUgZmlsbGVkIHNvdXJjZSBzZWN0aW9ucyBnZXRzIG9uZSBTdW1tYXJ5IGJsb2NrIGF0IHRoZSB0b3AuIFRleHQgb3V0c2lkZSB0aGUgYmxvY2sgaXMgbmV2ZXIgY2hhbmdlZC4nKTtcbiAgICBuZXcgU2V0dGluZyhzdW1tYXJ5KVxuICAgICAgLnNldE5hbWUoJ1NvdXJjZSBzZWN0aW9ucycpXG4gICAgICAuc2V0RGVzYygnVGhlIG1hcmtlciBuYW1lcyBvZiB0aGUgZ2VuZXJhdGVkIHN1bW1hcmllcyB0byBjb21iaW5lICg8IS0tIEJFR0lOIE5BTUUgLS0+KSwgc2VwYXJhdGVkIGJ5IGNvbW1hcy4nKVxuICAgICAgLmFkZFRleHQoKHQpID0+IHQuc2V0UGxhY2Vob2xkZXIoREVGQVVMVFMuc291cmNlcy5qb2luKCcsICcpKS5zZXRWYWx1ZShzLnNvdXJjZXMuam9pbignLCAnKSkub25DaGFuZ2UoKHYpID0+IHZvaWQgdGhpcy5wbHVnaW4udXBkYXRlKHsgc291cmNlczogcGFyc2VMaXN0KHYpIH0pKSk7XG4gICAgbmV3IFNldHRpbmcoc3VtbWFyeSlcbiAgICAgIC5zZXROYW1lKCdTdW1tYXJpemUgd2l0aCcpXG4gICAgICAuc2V0RGVzYygnTW9kZWwtZnJlZSBqb2lucyB0aGUgc291cmNlcyBoZWFkaW5nIGJ5IGhlYWRpbmcgYW5kIGRyb3BzIG5lYXItZHVwbGljYXRlIHBvaW50cy4gQSBjb21tYW5kIGdldHMgdGhlIHNvdXJjZXMgb24gc3RkaW4gYW5kIHdyaXRlcyB0aGUgc3VtbWFyeTsgaWYgaXQgZmFpbHMsIHRoZSBtb2RlbC1mcmVlIHN1bW1hcnkgaXMgdXNlZC4nKVxuICAgICAgLmFkZERyb3Bkb3duKChkKSA9PlxuICAgICAgICBkXG4gICAgICAgICAgLmFkZE9wdGlvbignbW9kZWwtZnJlZScsICdNb2RlbC1mcmVlIG1lcmdlJylcbiAgICAgICAgICAuYWRkT3B0aW9uKCdjb21tYW5kJywgJ0EgY29tbWFuZCAoZGVza3RvcCknKVxuICAgICAgICAgIC5zZXRWYWx1ZShzLmdlbmVyYXRvcilcbiAgICAgICAgICAub25DaGFuZ2UoYXN5bmMgKHYpID0+IHtcbiAgICAgICAgICAgIGF3YWl0IHRoaXMucGx1Z2luLnVwZGF0ZSh7IGdlbmVyYXRvcjogdiBhcyBHZW5lcmF0b3IgfSk7XG4gICAgICAgICAgICB0aGlzLmRpc3BsYXkoKTtcbiAgICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgaWYgKHMuZ2VuZXJhdG9yID09PSAnY29tbWFuZCcpIHtcbiAgICAgIG5ldyBTZXR0aW5nKHN1bW1hcnkpXG4gICAgICAgIC5zZXROYW1lKCdDb21tYW5kJylcbiAgICAgICAgLnNldERlc2MoUGxhdGZvcm0uaXNEZXNrdG9wQXBwID8gJ1J1biBpbiB5b3VyIGxvZ2luIHNoZWxsLCBpbiB0aGUgdmF1bHQgZm9sZGVyLCB3aXRoIGEgMiBtaW51dGUgbGltaXQuJyA6ICdDb21tYW5kcyBydW4gb25seSBpbiB0aGUgZGVza3RvcCBhcHA7IGhlcmUgdGhlIG1vZGVsLWZyZWUgc3VtbWFyeSBpcyB1c2VkLicpXG4gICAgICAgIC5hZGRUZXh0KCh0KSA9PiB0LnNldFBsYWNlaG9sZGVyKERFRkFVTFRTLmNvbW1hbmQpLnNldFZhbHVlKHMuY29tbWFuZCkub25DaGFuZ2UoKHYpID0+IHZvaWQgdGhpcy5wbHVnaW4udXBkYXRlKHsgY29tbWFuZDogdiB9KSkpO1xuICAgIH1cbiAgICBuZXcgU2V0dGluZyhzdW1tYXJ5KVxuICAgICAgLnNldE5hbWUoJ1VwZGF0ZSB3aGVuIHNvdXJjZXMgY2hhbmdlJylcbiAgICAgIC5zZXREZXNjKCdDb21iaW5lIHRoZSBzdW1tYXJpZXMgYWdhaW4gYSBmZXcgc2Vjb25kcyBhZnRlciBhIHNvdXJjZSBzZWN0aW9uIG9mIGEgbWVldGluZyBub3RlIGNoYW5nZXMuJylcbiAgICAgIC5hZGRUb2dnbGUoKHQpID0+IHQuc2V0VmFsdWUocy5hdXRvT25Nb2RpZnkpLm9uQ2hhbmdlKCh2KSA9PiB2b2lkIHRoaXMucGx1Z2luLnVwZGF0ZSh7IGF1dG9Pbk1vZGlmeTogdiB9KSkpO1xuICAgIG5ldyBTZXR0aW5nKHN1bW1hcnkpXG4gICAgICAuc2V0TmFtZSgnQ29sbGFwc2Ugc291cmNlcyBpbiByZWFkaW5nIHZpZXcnKVxuICAgICAgLnNldERlc2MoJ0luIG5vdGVzIHdpdGggYSBjb21iaW5lZCBzdW1tYXJ5LCB0aGUgc291cmNlIHNlY3Rpb25zIHN0YXJ0IGNvbGxhcHNlZDsgY2xpY2sgYSBzb3VyY2UgaGVhZGluZyB0byBzaG93IHRoZW0uJylcbiAgICAgIC5hZGRUb2dnbGUoKHQpID0+IHQuc2V0VmFsdWUocy5mb2xkU291cmNlcykub25DaGFuZ2UoKHYpID0+IHZvaWQgdGhpcy5wbHVnaW4udXBkYXRlKHsgZm9sZFNvdXJjZXM6IHYgfSkpKTtcblxuICAgIGNvbnN0IHJlc2V0ID0gc2VjdGlvbihjb250YWluZXJFbCwgJ1Jlc2V0Jyk7XG4gICAgbmV3IFNldHRpbmcocmVzZXQpXG4gICAgICAuc2V0TmFtZSgnUmVzZXQgc2V0dGluZ3MnKVxuICAgICAgLnNldERlc2MoJ1B1dCBldmVyeSBzZXR0aW5nIG9uIHRoaXMgcGFnZSBiYWNrIHRvIGl0cyBkZWZhdWx0LicpXG4gICAgICAuYWRkQnV0dG9uKChiKSA9PlxuICAgICAgICBiXG4gICAgICAgICAgLnNldEJ1dHRvblRleHQoJ1Jlc2V0JylcbiAgICAgICAgICAuc2V0V2FybmluZygpXG4gICAgICAgICAgLm9uQ2xpY2soYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3Qgb2sgPSBhd2FpdCBjb25maXJtKHRoaXMuYXBwLCB7IHRpdGxlOiAnUmVzZXQgc2V0dGluZ3MnLCBtZXNzYWdlOiAnUmVzZXQgZXZlcnkgTWVldGluZyBNZXJnZSBzZXR0aW5nIHRvIGl0cyBkZWZhdWx0PyBUaGlzIGNhbm5vdCBiZSB1bmRvbmUuJywgYWN0aW9uOiAnUmVzZXQnLCBkYW5nZXI6IHRydWUgfSk7XG4gICAgICAgICAgICBpZiAoIW9rKSByZXR1cm47XG4gICAgICAgICAgICBhd2FpdCB0aGlzLnBsdWdpbi5yZXNldFNldHRpbmdzKCk7XG4gICAgICAgICAgICB0aGlzLmRpc3BsYXkoKTtcbiAgICAgICAgICB9KSxcbiAgICAgICk7XG4gIH1cbn1cbiIsICIvLyBUaGUgYGhlbGVuaXRlYCBtb2R1bGUgd2hlbiB0aGUgcGx1Z2luIHJ1bnMgaW4gSGVsZW5pdGU7IGluIE9ic2lkaWFuIGl0IGlzIG1pc3NpbmcgYW5kIE9ic2lkaWFuJ3Mgb3duIFVJIGlzIHVzZWQuXG5pbXBvcnQgeyBNb2RhbCwgTm90aWNlLCBTZXR0aW5nLCB0eXBlIEFwcCB9IGZyb20gJ29ic2lkaWFuJztcblxuZXhwb3J0IHR5cGUgSGVsZW5pdGUgPSB0eXBlb2YgaW1wb3J0KCdoZWxlbml0ZScpO1xuXG5leHBvcnQgY29uc3QgaGVsOiBIZWxlbml0ZSB8IHVuZGVmaW5lZCA9ICgoKSA9PiB7XG4gIHRyeSB7XG4gICAgcmV0dXJuIHJlcXVpcmUoJ2hlbGVuaXRlJykgYXMgSGVsZW5pdGU7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiB1bmRlZmluZWQ7XG4gIH1cbn0pKCk7XG5cbmV4cG9ydCBpbnRlcmZhY2UgUHJvZ3Jlc3Mge1xuICBzZXRUZXh0KHRleHQ6IHN0cmluZyk6IHZvaWQ7XG4gIGhpZGUoKTogdm9pZDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG5vdGlmeSh0ZXh0OiBzdHJpbmcsIGtpbmQ6ICdpbmZvJyB8ICdzdWNjZXNzJyB8ICdlcnJvcicgPSAnaW5mbycsIHRpbWVvdXRNcz86IG51bWJlcik6IFByb2dyZXNzIHtcbiAgaWYgKGhlbCkgcmV0dXJuIGhlbC51aS5ub3RpY2UodGV4dCwgeyBraW5kLCAuLi4odGltZW91dE1zID09PSB1bmRlZmluZWQgPyB7fSA6IHsgdGltZW91dE1zIH0pIH0pO1xuICAvLyBoZWwtaWdub3JlIGNvbnRyb2w6IE9ic2lkaWFuIGhhcyBubyBoZWxlbml0ZSBtb2R1bGU7IGl0cyBOb3RpY2UgaXMgdGhlIGZhbGxiYWNrXG4gIGNvbnN0IG4gPSBuZXcgTm90aWNlKHRleHQsIHRpbWVvdXRNcyk7XG4gIHJldHVybiB7IHNldFRleHQ6ICh0KSA9PiBuLnNldE1lc3NhZ2UodCksIGhpZGU6ICgpID0+IG4uaGlkZSgpIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjb25maXJtKGFwcDogQXBwLCBvOiB7IHRpdGxlOiBzdHJpbmc7IG1lc3NhZ2U6IHN0cmluZzsgYWN0aW9uOiBzdHJpbmc7IGRhbmdlcj86IGJvb2xlYW4gfSk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICBpZiAoaGVsKSByZXR1cm4gaGVsLnVpLmNvbmZpcm0oYXBwLCBvKTtcbiAgcmV0dXJuIG5ldyBQcm9taXNlKChyZXNvbHZlKSA9PiB7XG4gICAgbGV0IGFuc3dlciA9IGZhbHNlO1xuICAgIGNvbnN0IG1vZGFsID0gbmV3IE1vZGFsKGFwcCk7XG4gICAgbW9kYWwudGl0bGVFbC5zZXRUZXh0KG8udGl0bGUpO1xuICAgIG1vZGFsLmNvbnRlbnRFbC5jcmVhdGVFbCgncCcsIHsgdGV4dDogby5tZXNzYWdlIH0pO1xuICAgIG5ldyBTZXR0aW5nKG1vZGFsLmNvbnRlbnRFbClcbiAgICAgIC5hZGRCdXR0b24oKGIpID0+IGIuc2V0QnV0dG9uVGV4dCgnQ2FuY2VsJykub25DbGljaygoKSA9PiBtb2RhbC5jbG9zZSgpKSlcbiAgICAgIC5hZGRCdXR0b24oKGIpID0+IHtcbiAgICAgICAgYi5zZXRCdXR0b25UZXh0KG8uYWN0aW9uKS5vbkNsaWNrKCgpID0+IHtcbiAgICAgICAgICBhbnN3ZXIgPSB0cnVlO1xuICAgICAgICAgIG1vZGFsLmNsb3NlKCk7XG4gICAgICAgIH0pO1xuICAgICAgICBpZiAoby5kYW5nZXIpIGIuc2V0V2FybmluZygpO1xuICAgICAgICBlbHNlIGIuc2V0Q3RhKCk7XG4gICAgICB9KTtcbiAgICBtb2RhbC5vbkNsb3NlID0gKCkgPT4gcmVzb2x2ZShhbnN3ZXIpO1xuICAgIG1vZGFsLm9wZW4oKTtcbiAgfSk7XG59XG5cbi8qKiBBIHNldHRpbmdzIHNlY3Rpb246IEhlbGVuaXRlJ3MgcGFydCwgb3IgYW4gT2JzaWRpYW4gaGVhZGluZyByb3cuICovXG5leHBvcnQgZnVuY3Rpb24gc2VjdGlvbihwYXJlbnQ6IEhUTUxFbGVtZW50LCBoZWFkaW5nOiBzdHJpbmcsIGRlc2M/OiBzdHJpbmcpOiBIVE1MRWxlbWVudCB7XG4gIGlmIChoZWwpIHJldHVybiBoZWwudWkuc2V0dGluZ3Muc2VjdGlvbihwYXJlbnQsIGhlYWRpbmcsIGRlc2MgPyB7IGRlc2MgfSA6IHVuZGVmaW5lZCk7XG4gIGNvbnN0IHJvdyA9IG5ldyBTZXR0aW5nKHBhcmVudCkuc2V0TmFtZShoZWFkaW5nKS5zZXRIZWFkaW5nKCk7XG4gIGlmIChkZXNjKSByb3cuc2V0RGVzYyhkZXNjKTtcbiAgcmV0dXJuIHBhcmVudDtcbn1cbiIsICIvLyBPbmUgY29tYmluZWQgc3VtbWFyeSBmcm9tIGEgbWVldGluZyBub3RlJ3Mgc291cmNlIGJsb2Nrcy4gVGV4dCBvbmx5OyBtYWluLnRzIHJ1bnMgdGhlIG9wdGlvbmFsIGNvbW1hbmQgYW5kIHdyaXRlcy5cbmltcG9ydCB7IGRpY2VPZiB9IGZyb20gJy4vbWF0Y2gnO1xuaW1wb3J0IHsgZXNjYXBlTWFya2VycywgZmluZEJsb2NrcywgaXNFbXB0eUJsb2NrLCByZXBsYWNlSW5uZXIsIHNwbGl0RnJvbnRtYXR0ZXIsIHR5cGUgQmxvY2sgfSBmcm9tICcuL21hcmtkb3duJztcblxuZXhwb3J0IGNvbnN0IFNVTU1BUlkgPSAnTUVFVElORyBTVU1NQVJZJztcblxuLyoqIFRoZSBub3RlJ3MgZmlsbGVkIHNvdXJjZSBibG9ja3MsIGluIHRoZSBvcmRlciB0aGV5IGFwcGVhci4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzb3VyY2VCbG9ja3ModGV4dDogc3RyaW5nLCBuYW1lczogc3RyaW5nW10pOiBCbG9ja1tdIHtcbiAgY29uc3Qgd2FudCA9IG5ldyBTZXQobmFtZXMubWFwKChuKSA9PiBuLnRyaW0oKS50b1VwcGVyQ2FzZSgpKSk7XG4gIGNvbnN0IHNlZW4gPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgcmV0dXJuIGZpbmRCbG9ja3Moc3BsaXRGcm9udG1hdHRlcih0ZXh0KS5ib2R5KS5maWx0ZXIoKGIpID0+IHtcbiAgICBpZiAoIXdhbnQuaGFzKGIubmFtZSkgfHwgaXNFbXB0eUJsb2NrKGIpIHx8IHNlZW4uaGFzKGIubmFtZSkpIHJldHVybiBmYWxzZTtcbiAgICBzZWVuLmFkZChiLm5hbWUpO1xuICAgIHJldHVybiB0cnVlO1xuICB9KTtcbn1cblxuLyoqIEEgc2hvcnQgZmluZ2VycHJpbnQgb2YgdGhlIHNvdXJjZXMgKEZOVi0xYSksIHNvIHRoZSBzdW1tYXJ5IGlzIHdyaXR0ZW4gYWdhaW4gb25seSB3aGVuIHRoZXkgY2hhbmdlLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNvdXJjZUhhc2goYmxvY2tzOiBCbG9ja1tdKTogc3RyaW5nIHtcbiAgbGV0IGggPSAweDgxMWM5ZGM1O1xuICBjb25zdCB0ZXh0ID0gYmxvY2tzLm1hcCgoYikgPT4gYCR7Yi5uYW1lfVxcdTAwMDAke2IuaW5uZXIudHJpbSgpfWApLmpvaW4oJ1xcdTAwMDEnKTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCB0ZXh0Lmxlbmd0aDsgaSsrKSB7XG4gICAgaCBePSB0ZXh0LmNoYXJDb2RlQXQoaSk7XG4gICAgaCA9IE1hdGguaW11bChoLCAweDAxMDAwMTkzKSA+Pj4gMDtcbiAgfVxuICByZXR1cm4gaC50b1N0cmluZygxNikucGFkU3RhcnQoOCwgJzAnKTtcbn1cblxuaW50ZXJmYWNlIEl0ZW0ge1xuICB0ZXh0OiBzdHJpbmc7XG4gIC8qKiBudWxsOiBub3QgYSBjaGVja2JveC4gKi9cbiAgY2hlY2tlZDogYm9vbGVhbiB8IG51bGw7XG4gIC8qKiBJbmRlbnRlZCBsaW5lcyB1bmRlciB0aGUgaXRlbSAoc3ViLWJ1bGxldHMsIGNvbnRpbnVhdGlvbiksIGFzIHdyaXR0ZW4uICovXG4gIGNoaWxkcmVuOiBzdHJpbmdbXTtcbn1cblxuaW50ZXJmYWNlIEdyb3VwIHtcbiAga2V5OiBzdHJpbmc7XG4gIHRpdGxlOiBzdHJpbmc7XG4gIGl0ZW1zOiBJdGVtW107XG59XG5cbmNvbnN0IEJVTExFVCA9IC9eKFxcc3swLDF9KSg/OlstKitdfFxcZCtbLildKVxccysoPzpcXFsoWyB4WF0pXFxdXFxzKyk/KC4qKSQvO1xuXG4vKiogV29yZHMgb25seTogbm8gbWFya2Rvd24sIGxpbmtzIHJlZHVjZWQgdG8gdGhlaXIgdGV4dCwgbG93ZXIgY2FzZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpdGVtS2V5KHRleHQ6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiB0ZXh0XG4gICAgLnJlcGxhY2UoL1xcW1xcWyhbXlxcXXxdKlxcfCk/KFteXFxdXSopXFxdXFxdL2csICckMicpXG4gICAgLnJlcGxhY2UoL1xcWyhbXlxcXV0qKVxcXVxcKFteKV0qXFwpL2csICckMScpXG4gICAgLnRvTG93ZXJDYXNlKClcbiAgICAucmVwbGFjZSgvW15cXHB7TH1cXHB7Tn1dKy9ndSwgJycpO1xufVxuXG5jb25zdCBoZWFkS2V5ID0gKHRpdGxlOiBzdHJpbmcpOiBzdHJpbmcgPT4gdGl0bGUudG9Mb3dlckNhc2UoKS5yZXBsYWNlKC9bXlxccHtMfVxccHtOfV0rL2d1LCAnICcpLnRyaW0oKTtcblxuLyoqIEEgYmxvY2sncyB0ZXh0IGFzIGhlYWRlZCBncm91cHMgb2YgaXRlbXMuIFRleHQgYmVmb3JlIGFueSBoZWFkaW5nIGlzIGEgZ3JvdXAgd2l0aCBhbiBlbXB0eSB0aXRsZS4gKi9cbmZ1bmN0aW9uIHBhcnNlU291cmNlKGlubmVyOiBzdHJpbmcpOiBHcm91cFtdIHtcbiAgY29uc3QgZ3JvdXBzOiBHcm91cFtdID0gW3sga2V5OiAnJywgdGl0bGU6ICcnLCBpdGVtczogW10gfV07XG4gIGxldCBpdGVtOiBJdGVtIHwgbnVsbCA9IG51bGw7XG4gIGZvciAoY29uc3QgcmF3IG9mIGlubmVyLnNwbGl0KCdcXG4nKSkge1xuICAgIGNvbnN0IGxpbmUgPSByYXcucmVwbGFjZSgvXFxzKyQvLCAnJyk7XG4gICAgaWYgKCFsaW5lLnRyaW0oKSkgY29udGludWU7XG4gICAgY29uc3QgaCA9IC9eXFxzezAsM30jezEsNn1cXHMrKC4qPylcXHMqIyokLy5leGVjKGxpbmUpID8/IC9eXFxzKlxcKlxcKihbXipdKz8pOj9cXCpcXCo6P1xccyokLy5leGVjKGxpbmUpO1xuICAgIGlmIChoKSB7XG4gICAgICBjb25zdCB0aXRsZSA9IGhbMV0ucmVwbGFjZSgvOiQvLCAnJykudHJpbSgpO1xuICAgICAgZ3JvdXBzLnB1c2goeyBrZXk6IGhlYWRLZXkodGl0bGUpLCB0aXRsZSwgaXRlbXM6IFtdIH0pO1xuICAgICAgaXRlbSA9IG51bGw7XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgY29uc3QgYiA9IEJVTExFVC5leGVjKGxpbmUpO1xuICAgIGNvbnN0IGdyb3VwID0gZ3JvdXBzW2dyb3Vwcy5sZW5ndGggLSAxXTtcbiAgICBpZiAoYikge1xuICAgICAgaXRlbSA9IHsgdGV4dDogYlszXS50cmltKCksIGNoZWNrZWQ6IGJbMl0gPT09IHVuZGVmaW5lZCA/IG51bGwgOiBiWzJdICE9PSAnICcsIGNoaWxkcmVuOiBbXSB9O1xuICAgICAgZ3JvdXAuaXRlbXMucHVzaChpdGVtKTtcbiAgICB9IGVsc2UgaWYgKGl0ZW0gJiYgL15cXHMvLnRlc3QobGluZSkpIGl0ZW0uY2hpbGRyZW4ucHVzaChsaW5lKTtcbiAgICBlbHNlIHtcbiAgICAgIGl0ZW0gPSB7IHRleHQ6IGxpbmUudHJpbSgpLCBjaGVja2VkOiBudWxsLCBjaGlsZHJlbjogW10gfTtcbiAgICAgIGdyb3VwLml0ZW1zLnB1c2goaXRlbSk7XG4gICAgfVxuICB9XG4gIHJldHVybiBncm91cHMuZmlsdGVyKChnKSA9PiBnLml0ZW1zLmxlbmd0aCk7XG59XG5cbi8qKiBTaW1pbGFyIGl0ZW1zIChieSBgdGhyZXNob2xkYCwgMCB0byAxKSBhcmUgb25lOiB0aGUgbG9uZ2VyIHRleHQsIGNoZWNrZWQgaWYgYW55IGNvcHkgaXMsIGV2ZXJ5IGRpc3RpbmN0IHN1Yi1saW5lLiAqL1xuZnVuY3Rpb24gYWRkSXRlbShpdGVtczogSXRlbVtdLCBuZXh0OiBJdGVtLCB0aHJlc2hvbGQ6IG51bWJlcik6IHZvaWQge1xuICBjb25zdCBrID0gaXRlbUtleShuZXh0LnRleHQpO1xuICBjb25zdCBzYW1lID0gaXRlbXMuZmluZCgoaSkgPT4gZGljZU9mKGl0ZW1LZXkoaS50ZXh0KSwgaykgPj0gdGhyZXNob2xkKTtcbiAgaWYgKCFzYW1lKSB7XG4gICAgaXRlbXMucHVzaCh7IC4uLm5leHQsIGNoaWxkcmVuOiBbLi4ubmV4dC5jaGlsZHJlbl0gfSk7XG4gICAgcmV0dXJuO1xuICB9XG4gIGlmIChuZXh0LnRleHQubGVuZ3RoID4gc2FtZS50ZXh0Lmxlbmd0aCkgc2FtZS50ZXh0ID0gbmV4dC50ZXh0O1xuICBpZiAoc2FtZS5jaGVja2VkICE9PSBudWxsIHx8IG5leHQuY2hlY2tlZCAhPT0gbnVsbCkgc2FtZS5jaGVja2VkID0gISFzYW1lLmNoZWNrZWQgfHwgISFuZXh0LmNoZWNrZWQ7XG4gIGZvciAoY29uc3QgYyBvZiBuZXh0LmNoaWxkcmVuKSBpZiAoIXNhbWUuY2hpbGRyZW4uc29tZSgoeCkgPT4gaXRlbUtleSh4KSA9PT0gaXRlbUtleShjKSkpIHNhbWUuY2hpbGRyZW4ucHVzaChjKTtcbn1cblxuLyoqXG4gKiBUaGUgbW9kZWwtZnJlZSBzdW1tYXJ5OiBmb3IgZWFjaCBoZWFkaW5nIGluIGFueSBzb3VyY2UgKGluIHRoZSBvcmRlciBmaXJzdCBzZWVuKSwgZXZlcnkgaXRlbSBmcm9tIGV2ZXJ5IHNvdXJjZSB1bmRlclxuICogaXQsIG5lYXItZHVwbGljYXRlcyAoc2ltaWxhcml0eSBhdCBsZWFzdCBgdGhyZXNob2xkYCkga2VwdCBvbmNlLiBUaGUgcmVzdWx0IG5ldmVyIGNvbnRhaW5zIGEgY29tbWVudCBtYXJrZXIuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBtb2RlbEZyZWVTdW1tYXJ5KGJsb2NrczogQmxvY2tbXSwgdGhyZXNob2xkID0gMC44NSk6IHN0cmluZyB7XG4gIGNvbnN0IGdyb3VwczogR3JvdXBbXSA9IFtdO1xuICBmb3IgKGNvbnN0IGJsb2NrIG9mIGJsb2Nrcykge1xuICAgIGZvciAoY29uc3QgZyBvZiBwYXJzZVNvdXJjZShibG9jay5pbm5lcikpIHtcbiAgICAgIGxldCBpbnRvID0gZ3JvdXBzLmZpbmQoKHgpID0+IHgua2V5ID09PSBnLmtleSk7XG4gICAgICBpZiAoIWludG8pIGdyb3Vwcy5wdXNoKChpbnRvID0geyBrZXk6IGcua2V5LCB0aXRsZTogZy50aXRsZSwgaXRlbXM6IFtdIH0pKTtcbiAgICAgIGZvciAoY29uc3QgaXRlbSBvZiBnLml0ZW1zKSBhZGRJdGVtKGludG8uaXRlbXMsIGl0ZW0sIHRocmVzaG9sZCk7XG4gICAgfVxuICB9XG4gIGNvbnN0IG91dDogc3RyaW5nW10gPSBbXTtcbiAgZm9yIChjb25zdCBnIG9mIGdyb3Vwcykge1xuICAgIGlmIChvdXQubGVuZ3RoKSBvdXQucHVzaCgnJyk7XG4gICAgaWYgKGcudGl0bGUpIG91dC5wdXNoKGAjIyMjICR7Zy50aXRsZX1gLCAnJyk7XG4gICAgZm9yIChjb25zdCBpIG9mIGcuaXRlbXMpIHtcbiAgICAgIG91dC5wdXNoKGAtICR7aS5jaGVja2VkID09PSBudWxsID8gJycgOiBpLmNoZWNrZWQgPyAnW3hdICcgOiAnWyBdICd9JHtpLnRleHR9YCk7XG4gICAgICBmb3IgKGNvbnN0IGMgb2YgaS5jaGlsZHJlbikgb3V0LnB1c2goL15cXHN7Mix9Ly50ZXN0KGMpID8gYyA6IGAgICR7Yy50cmltKCl9YCk7XG4gICAgfVxuICB9XG4gIHJldHVybiBlc2NhcGVNYXJrZXJzKG91dC5qb2luKCdcXG4nKSk7XG59XG5cbi8qKiBUaGUgcHJvbXB0IHNlbnQgdG8gdGhlIHN1bW1hcnkgY29tbWFuZCBvbiBzdGRpbi4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjb21tYW5kUHJvbXB0KGJsb2NrczogQmxvY2tbXSk6IHN0cmluZyB7XG4gIGNvbnN0IHBhcnRzID0gYmxvY2tzLm1hcCgoYikgPT4gYD09PSAke2IubmFtZX0gPT09XFxuJHtiLmlubmVyLnRyaW0oKX1gKTtcbiAgcmV0dXJuIFtcbiAgICAnU2V2ZXJhbCB0b29scyBzdW1tYXJpemVkIHRoZSBzYW1lIG1lZXRpbmcuIENvbWJpbmUgdGhlaXIgc3VtbWFyaWVzIGludG8gb25lLicsXG4gICAgJ1dyaXRlIG1hcmtkb3duIG9ubHk6ICMjIyMgaGVhZGluZ3MgKGZvciBleGFtcGxlIEtleSBPdXRjb21lcywgRGVjaXNpb25zLCBBY3Rpb24gSXRlbXMpIHdpdGggYnVsbGV0IHBvaW50cyB1bmRlciB0aGVtLicsXG4gICAgJ0tlZXAgZXZlcnkgZGlzdGluY3QgZmFjdCwgZGVjaXNpb24gYW5kIGFjdGlvbiBpdGVtIG9uY2U7IG1lcmdlIGl0ZW1zIHRoYXQgc2F5IHRoZSBzYW1lIHRoaW5nLiBLZWVwIHRoZSBvd25lciBhbmQgZHVlJyxcbiAgICAnZGF0ZSBvZiBhbiBhY3Rpb24gaXRlbSwgYW5kIHdyaXRlIGFjdGlvbiBpdGVtcyBhcyBcIi0gWyBdIFwiIGNoZWNrYm94ZXMgKFwiLSBbeF0gXCIgd2hlbiBhIHNvdXJjZSBtYXJrcyBvbmUgZG9uZSkuJyxcbiAgICAnRG8gbm90IGFkZCBhIHRpdGxlLCBhbiBpbnRyb2R1Y3Rpb24gb3IgYW55dGhpbmcgdGhhdCBpcyBub3QgaW4gdGhlIHNvdXJjZXMuIERvIG5vdCB1c2UgSFRNTCBjb21tZW50cy4nLFxuICAgICcnLFxuICAgIC4uLnBhcnRzLFxuICBdLmpvaW4oJ1xcbicpO1xufVxuXG4vKiogQSBjb21tYW5kJ3MgYW5zd2VyIGFzIGJsb2NrIGNvbnRlbnQ6IGEgd3JhcHBpbmcgY29kZSBmZW5jZSByZW1vdmVkLCBjb21tZW50IG1hcmtlcnMgZXNjYXBlZC4gVGhyb3dzIHdoZW4gZW1wdHkuICovXG5leHBvcnQgZnVuY3Rpb24gY2xlYW5Db21tYW5kT3V0cHV0KG91dDogc3RyaW5nKTogc3RyaW5nIHtcbiAgbGV0IHRleHQgPSBvdXQudHJpbSgpO1xuICBjb25zdCBmZW5jZWQgPSAvXmBgYCg/Om1hcmtkb3dufG1kKT9cXHMqXFxuKFtcXHNcXFNdKj8pXFxuYGBgJC8uZXhlYyh0ZXh0KTtcbiAgaWYgKGZlbmNlZCkgdGV4dCA9IGZlbmNlZFsxXS50cmltKCk7XG4gIGlmICghdGV4dCkgdGhyb3cgbmV3IEVycm9yKCd0aGUgY29tbWFuZCB3cm90ZSBub3RoaW5nJyk7XG4gIHJldHVybiBlc2NhcGVNYXJrZXJzKHRleHQpO1xufVxuXG4vKiogVGhlIGJsb2NrJ3MgY29udGVudDogYSBsaW5lIG5hbWluZyB0aGUgc291cmNlcywgdGhlbiB0aGUgc3VtbWFyeS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzdW1tYXJ5Q29udGVudChzdW1tYXJ5OiBzdHJpbmcsIGJsb2NrczogQmxvY2tbXSk6IHN0cmluZyB7XG4gIGNvbnN0IG5hbWVzID0gYmxvY2tzLm1hcCgoYikgPT4gYi5uYW1lLnRvTG93ZXJDYXNlKCkucmVwbGFjZSgvXFxiXFx3L2csIChjKSA9PiBjLnRvVXBwZXJDYXNlKCkpKTtcbiAgcmV0dXJuIGAqQ29tYmluZWQgZnJvbSAke25hbWVzLmpvaW4oJyBhbmQgJyl9LipcXG5cXG4ke3N1bW1hcnkudHJpbSgpfWA7XG59XG5cbi8qKlxuICogYHRleHRgIHdpdGggdGhlIHN1bW1hcnkgYmxvY2sgaG9sZGluZyBgY29udGVudGAuIEFuIGV4aXN0aW5nIGJsb2NrJ3MgaW5zaWRlIGlzIHJlcGxhY2VkIGFuZCBub3RoaW5nIGVsc2UgY2hhbmdlczsgYVxuICogbm90ZSB3aXRob3V0IG9uZSBnZXRzIGAjIyMgU3VtbWFyeWAgYW5kIHRoZSBibG9jayBhZnRlciBpdHMgZnJvbnRtYXR0ZXIgYW5kIHRpdGxlIGxpbmUuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiB3cml0ZVN1bW1hcnkodGV4dDogc3RyaW5nLCBjb250ZW50OiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCB7IGZyb250bWF0dGVyLCBib2R5IH0gPSBzcGxpdEZyb250bWF0dGVyKHRleHQpO1xuICBjb25zdCBzYWZlID0gZXNjYXBlTWFya2Vycyhjb250ZW50KTtcbiAgY29uc3QgZXhpc3RpbmcgPSBmaW5kQmxvY2tzKGJvZHkpLmZpbmQoKGIpID0+IGIubmFtZSA9PT0gU1VNTUFSWSk7XG4gIGlmIChleGlzdGluZykgcmV0dXJuIGZyb250bWF0dGVyICsgcmVwbGFjZUlubmVyKGJvZHksIGV4aXN0aW5nLCBzYWZlKTtcbiAgY29uc3QgYmxvY2sgPSBgIyMjIFN1bW1hcnlcXG48IS0tIEJFR0lOICR7U1VNTUFSWX0gLS0+XFxuJHtzYWZlLnRyaW0oKX1cXG48IS0tIEVORCAke1NVTU1BUll9IC0tPlxcbmA7XG4gIGNvbnN0IHRpdGxlID0gL14oXFxzKlxcbikqI1sgXFx0XVteXFxuXSooXFxufCQpLy5leGVjKGJvZHkpO1xuICBpZiAodGl0bGUpIHtcbiAgICBjb25zdCBhZnRlciA9IGJvZHkuc2xpY2UodGl0bGVbMF0ubGVuZ3RoKTtcbiAgICByZXR1cm4gYCR7ZnJvbnRtYXR0ZXJ9JHt0aXRsZVswXX0ke3RpdGxlWzJdID8gJycgOiAnXFxuJ31cXG4ke2Jsb2NrfSR7YWZ0ZXIudHJpbSgpID8gYFxcbiR7YWZ0ZXIucmVwbGFjZSgvXlxcbisvLCAnJyl9YCA6ICcnfWA7XG4gIH1cbiAgcmV0dXJuIGAke2Zyb250bWF0dGVyfSR7YmxvY2t9JHtib2R5LnRyaW0oKSA/IGBcXG4ke2JvZHkucmVwbGFjZSgvXlxcbisvLCAnJyl9YCA6ICcnfWA7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU291cmNlUmFuZ2Uge1xuICBuYW1lOiBzdHJpbmc7XG4gIC8qKiAwLWJhc2VkIGxpbmUgb2YgdGhlIGAjIyNgIGhlYWRpbmcgb3ZlciB0aGUgYmxvY2suICovXG4gIGhlYWRpbmc6IG51bWJlcjtcbiAgLyoqIDAtYmFzZWQgbGFzdCBsaW5lIG9mIHRoZSBibG9jayAoaXRzIEVORCBtYXJrZXIpLiAqL1xuICB0bzogbnVtYmVyO1xufVxuXG4vKipcbiAqIFdoZXJlIGVhY2ggc291cmNlIGJsb2NrIHNpdHMsIGJ5IGxpbmUsIHdpdGggdGhlIGhlYWRpbmcgcmlnaHQgYWJvdmUgaXQgKG9ubHkgYmxhbmsgbGluZXMgYmV0d2VlbikuIFJlYWRpbmcgdmlldyBoaWRlc1xuICogdGhlIGxpbmVzIGFmdGVyIHN1Y2ggYSBoZWFkaW5nIHVudGlsIHRoZSB1c2VyIG9wZW5zIHRoZW07IGEgYmxvY2sgd2l0aCBubyBoZWFkaW5nIG9mIGl0cyBvd24gaXMgbmV2ZXIgaGlkZGVuLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc291cmNlUmFuZ2VzKHRleHQ6IHN0cmluZywgbmFtZXM6IHN0cmluZ1tdKTogU291cmNlUmFuZ2VbXSB7XG4gIGNvbnN0IHdhbnQgPSBuZXcgU2V0KG5hbWVzLm1hcCgobikgPT4gbi50cmltKCkudG9VcHBlckNhc2UoKSkpO1xuICBjb25zdCBsaW5lQXQgPSAob2Zmc2V0OiBudW1iZXIpID0+IHRleHQuc2xpY2UoMCwgb2Zmc2V0KS5zcGxpdCgnXFxuJykubGVuZ3RoIC0gMTtcbiAgY29uc3QgbGluZXMgPSB0ZXh0LnNwbGl0KCdcXG4nKTtcbiAgY29uc3Qgb3V0OiBTb3VyY2VSYW5nZVtdID0gW107XG4gIGZvciAoY29uc3QgYiBvZiBmaW5kQmxvY2tzKHRleHQpKSB7XG4gICAgaWYgKCF3YW50LmhhcyhiLm5hbWUpKSBjb250aW51ZTtcbiAgICBsZXQgaCA9IGxpbmVBdChiLnN0YXJ0KSAtIDE7XG4gICAgd2hpbGUgKGggPj0gMCAmJiAhbGluZXNbaF0udHJpbSgpKSBoLS07XG4gICAgaWYgKGggPCAwIHx8ICEvXiN7MSw2fVsgXFx0XStcXFMvLnRlc3QobGluZXNbaF0pKSBjb250aW51ZTtcbiAgICBvdXQucHVzaCh7IG5hbWU6IGIubmFtZSwgaGVhZGluZzogaCwgdG86IGxpbmVBdChiLmVuZCkgfSk7XG4gIH1cbiAgcmV0dXJuIG91dDtcbn1cbiIsICIvLyBUaGUgcmV2aWV3IHZpZXc6IGNhbmRpZGF0ZSBwYWlycyBvZiBkdXBsaWNhdGUgbWVldGluZyBub3RlcywgZWFjaCB3aXRoIE1lcmdlIGFuZCBLZWVwIHNlcGFyYXRlLiBUd28gc2NyZWVucywgdGhlIGxpc3Rcbi8vIGFuZCBvbmUgcGFpciwga2VwdCBpbiB0aGUgdmlldyBzdGF0ZSBzbyB0aGUgdGFiJ3MgQmFjayBhbmQgRm9yd2FyZCBidXR0b25zIG1vdmUgYmV0d2VlbiB0aGVtLlxuaW1wb3J0IHsgSXRlbVZpZXcsIEtleW1hcCwgU2V0dGluZywgVEZpbGUsIHR5cGUgVmlld1N0YXRlUmVzdWx0LCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSB7IExvYWRpbmdMaW5lLCBQYW5lV2F0Y2ggfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgdHlwZSB7IER1cGxpY2F0ZVBhaXIsIE1lcmdlUmVzdWx0IH0gZnJvbSAnLi9tYWluJztcbmltcG9ydCB7IGNvbmZpcm0sIGhlbCwgbm90aWZ5IH0gZnJvbSAnLi91aSc7XG5cbmV4cG9ydCBjb25zdCBWSUVXX1RZUEUgPSAnbWVldGluZy1tZXJnZS1yZXZpZXcnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFJldmlld0hvc3Qge1xuICBmaW5kRHVwbGljYXRlcygpOiBQcm9taXNlPER1cGxpY2F0ZVBhaXJbXT47XG4gIG1lcmdlKGE6IHN0cmluZywgYjogc3RyaW5nKTogUHJvbWlzZTxNZXJnZVJlc3VsdD47XG4gIGtlZXBTZXBhcmF0ZShhOiBzdHJpbmcsIGI6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIGlzTWVldGluZ0ZpbGUoZmlsZTogVEZpbGUpOiBib29sZWFuO1xufVxuXG5pbnRlcmZhY2UgU3RhdGUge1xuICBhPzogc3RyaW5nO1xuICBiPzogc3RyaW5nO1xufVxuXG5jb25zdCBSRUZSRVNIX0RFTEFZX01TID0gMTAwMDtcbmNvbnN0IGVycm9yVGV4dCA9IChlOiB1bmtub3duKTogc3RyaW5nID0+IChlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSkpO1xuY29uc3QgcHJldHR5ID0gKG5hbWU6IHN0cmluZyk6IHN0cmluZyA9PiBuYW1lLnRvTG93ZXJDYXNlKCkucmVwbGFjZSgvXFxiXFx3L2csIChjKSA9PiBjLnRvVXBwZXJDYXNlKCkpO1xuXG5leHBvcnQgZnVuY3Rpb24gcmVhc29uVGV4dChwOiBEdXBsaWNhdGVQYWlyKTogc3RyaW5nIHtcbiAgaWYgKHAucmVhc29uID09PSAnZXZlbnQtaWQnKSByZXR1cm4gJ1NhbWUgY2FsZW5kYXIgZXZlbnQnO1xuICBpZiAocC5yZWFzb24gPT09ICd0aW1lJykgcmV0dXJuIHAubWludXRlcyA/IGBTdGFydCAke3AubWludXRlc30gbWluIGFwYXJ0YCA6ICdTYW1lIHN0YXJ0IHRpbWUnO1xuICByZXR1cm4gYFRpdGxlcyAke01hdGgucm91bmQocC5zY29yZSAqIDEwMCl9JSBhbGlrZWA7XG59XG5cbmV4cG9ydCBjbGFzcyBSZXZpZXdWaWV3IGV4dGVuZHMgSXRlbVZpZXcge1xuICBwcml2YXRlIGE6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGI6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHBhaXJzOiBEdXBsaWNhdGVQYWlyW10gfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBlcnJvcjogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIC8qKiBQYXRocyBvZiBwYWlycyBiZWluZyBtZXJnZWQgb3Iga2VwdCBzZXBhcmF0ZSwgc28gdGhlaXIgYnV0dG9ucyBzaG93IGJ1c3kuICovXG4gIHByaXZhdGUgYnVzeSA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBwcml2YXRlIHdhdGNoOiBQYW5lV2F0Y2ggfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBsb2FkaW5nOiBMb2FkaW5nTGluZSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHNjYW4gPSAwO1xuICBwcml2YXRlIHJlZnJlc2hUaW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0VGltZW91dD4gfCBudWxsID0gbnVsbDtcblxuICBjb25zdHJ1Y3RvcihsZWFmOiBXb3Jrc3BhY2VMZWFmLCBwcml2YXRlIGhvc3Q6IFJldmlld0hvc3QpIHtcbiAgICBzdXBlcihsZWFmKTtcbiAgfVxuXG4gIGdldFZpZXdUeXBlKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIFZJRVdfVFlQRTtcbiAgfVxuXG4gIGdldERpc3BsYXlUZXh0KCk6IHN0cmluZyB7XG4gICAgcmV0dXJuICdEdXBsaWNhdGUgbWVldGluZ3MnO1xuICB9XG5cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAnY29weSc7XG4gIH1cblxuICBnZXRTdGF0ZSgpOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB7XG4gICAgcmV0dXJuIHRoaXMuYSAmJiB0aGlzLmIgPyB7IGE6IHRoaXMuYSwgYjogdGhpcy5iIH0gOiB7fTtcbiAgfVxuXG4gIGFzeW5jIHNldFN0YXRlKHN0YXRlOiB1bmtub3duLCByZXN1bHQ6IFZpZXdTdGF0ZVJlc3VsdCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHMgPSAoc3RhdGUgPz8ge30pIGFzIFN0YXRlO1xuICAgIHRoaXMuYSA9IHR5cGVvZiBzLmEgPT09ICdzdHJpbmcnID8gcy5hIDogbnVsbDtcbiAgICB0aGlzLmIgPSB0eXBlb2Ygcy5iID09PSAnc3RyaW5nJyA/IHMuYiA6IG51bGw7XG4gICAgdGhpcy5kcmF3KCk7XG4gICAgcmVzdWx0Lmhpc3RvcnkgPSB0cnVlO1xuICAgIGF3YWl0IHN1cGVyLnNldFN0YXRlKHN0YXRlLCByZXN1bHQpO1xuICB9XG5cbiAgYXN5bmMgb25PcGVuKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChoZWwpIHRoaXMud2F0Y2ggPSBoZWwudWkud2F0Y2hQYW5lKHRoaXMuY29udGVudEVsLCAoKSA9PiB0aGlzLmRyYXcoKSk7XG4gICAgY29uc3QgbGF0ZXIgPSAoZmlsZTogdW5rbm93bikgPT4ge1xuICAgICAgaWYgKGZpbGUgaW5zdGFuY2VvZiBURmlsZSAmJiBmaWxlLmV4dGVuc2lvbiA9PT0gJ21kJykgdGhpcy5yZWZyZXNoU29vbigpO1xuICAgIH07XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLm1ldGFkYXRhQ2FjaGUub24oJ2NoYW5nZWQnLCAoZmlsZSkgPT4gdGhpcy5ob3N0LmlzTWVldGluZ0ZpbGUoZmlsZSkgJiYgdGhpcy5yZWZyZXNoU29vbigpKSk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLnZhdWx0Lm9uKCdkZWxldGUnLCBsYXRlcikpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh0aGlzLmFwcC52YXVsdC5vbigncmVuYW1lJywgbGF0ZXIpKTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgICB2b2lkIHRoaXMucmVmcmVzaCgpO1xuICB9XG5cbiAgYXN5bmMgb25DbG9zZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLndhdGNoPy5zdG9wKCk7XG4gICAgaWYgKHRoaXMucmVmcmVzaFRpbWVyKSBjbGVhclRpbWVvdXQodGhpcy5yZWZyZXNoVGltZXIpO1xuICB9XG5cbiAgb25SZXNpemUoKTogdm9pZCB7XG4gICAgdGhpcy53YXRjaD8ucmVmcmVzaCgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZWZyZXNoU29vbigpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5yZWZyZXNoVGltZXIpIGNsZWFyVGltZW91dCh0aGlzLnJlZnJlc2hUaW1lcik7XG4gICAgdGhpcy5yZWZyZXNoVGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIHRoaXMucmVmcmVzaFRpbWVyID0gbnVsbDtcbiAgICAgIHZvaWQgdGhpcy5yZWZyZXNoKCk7XG4gICAgfSwgUkVGUkVTSF9ERUxBWV9NUyk7XG4gIH1cblxuICBhc3luYyByZWZyZXNoKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHNjYW4gPSArK3RoaXMuc2NhbjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgcGFpcnMgPSBhd2FpdCB0aGlzLmhvc3QuZmluZER1cGxpY2F0ZXMoKTtcbiAgICAgIGlmIChzY2FuICE9PSB0aGlzLnNjYW4pIHJldHVybjtcbiAgICAgIHRoaXMucGFpcnMgPSBwYWlycztcbiAgICAgIHRoaXMuZXJyb3IgPSBudWxsO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGlmIChzY2FuICE9PSB0aGlzLnNjYW4pIHJldHVybjtcbiAgICAgIHRoaXMuZXJyb3IgPSBlcnJvclRleHQoZSk7XG4gICAgfVxuICAgIHRoaXMuZHJhdygpO1xuICB9XG5cbiAgcHJpdmF0ZSBnbyhzdGF0ZTogU3RhdGUpOiB2b2lkIHtcbiAgICB2b2lkIHRoaXMubGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1RZUEUsIHN0YXRlOiBzdGF0ZSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB9KTtcbiAgfVxuXG4gIC8qKiBPcGVucyB0aGUgbm90ZSBoZXJlIChCYWNrIHJldHVybnMgdG8gdGhpcyBsaXN0KSwgb3IgaW4gYSBuZXcgdGFiIHdpdGggQ3RybCBvciBDbWQgaGVsZC4gKi9cbiAgcHJpdmF0ZSBvcGVuKHBhdGg6IHN0cmluZywgZT86IE1vdXNlRXZlbnQgfCBib29sZWFuKTogdm9pZCB7XG4gICAgdm9pZCB0aGlzLmFwcC53b3Jrc3BhY2Uub3BlbkxpbmtUZXh0KHBhdGgsICcnLCB0eXBlb2YgZSA9PT0gJ2Jvb2xlYW4nID8gZSA6IGUgPyBLZXltYXAuaXNNb2RFdmVudChlKSA6IGZhbHNlKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgZG9NZXJnZShwOiBEdXBsaWNhdGVQYWlyKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3Qga2VlcCA9IHAuc3Vydml2b3IgPT09IHAuYSA/IDAgOiAxO1xuICAgIGNvbnN0IG9rID0gYXdhaXQgY29uZmlybSh0aGlzLmFwcCwge1xuICAgICAgdGl0bGU6ICdNZXJnZSBtZWV0aW5nIG5vdGVzJyxcbiAgICAgIG1lc3NhZ2U6IGBNZXJnZSBcIiR7cC50aXRsZXNbMSAtIGtlZXBdfVwiIGludG8gXCIke3AudGl0bGVzW2tlZXBdfVwiPyBJdHMgcHJvcGVydGllcywgc2VjdGlvbnMgYW5kIGxpbmtzIG1vdmUgdG8gXCIke3AudGl0bGVzW2tlZXBdfVwiLCBhbmQgXCIke3AudGl0bGVzWzEgLSBrZWVwXX1cIiBnb2VzIHRvIHRoZSB0cmFzaC5gLFxuICAgICAgYWN0aW9uOiAnTWVyZ2UnLFxuICAgIH0pO1xuICAgIGlmICghb2spIHJldHVybjtcbiAgICBhd2FpdCB0aGlzLmFjdChwLCBhc3luYyAoKSA9PiB7XG4gICAgICBjb25zdCByID0gYXdhaXQgdGhpcy5ob3N0Lm1lcmdlKHAuYSwgcC5iKTtcbiAgICAgIGNvbnN0IG4gPSByLmxpbmtzVXBkYXRlZC5sZW5ndGg7XG4gICAgICBub3RpZnkoYE1lcmdlZCBpbnRvICR7cC50aXRsZXNba2VlcF19JHtuID8gYDsgbGlua3MgdXBkYXRlZCBpbiAke259IG5vdGUke24gPT09IDEgPyAnJyA6ICdzJ31gIDogJyd9LmAsICdzdWNjZXNzJyk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGRvS2VlcChwOiBEdXBsaWNhdGVQYWlyKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgYXdhaXQgdGhpcy5hY3QocCwgYXN5bmMgKCkgPT4ge1xuICAgICAgYXdhaXQgdGhpcy5ob3N0LmtlZXBTZXBhcmF0ZShwLmEsIHAuYik7XG4gICAgICBub3RpZnkoJ0tlcHQgc2VwYXJhdGUuIFRoZXkgd2lsbCBub3QgYmUgb2ZmZXJlZCBhZ2Fpbi4nLCAnc3VjY2VzcycpO1xuICAgIH0pO1xuICB9XG5cbiAgLyoqIFJ1bnMgYSBwYWlyJ3MgYWN0aW9uIHdpdGggaXRzIGJ1dHRvbnMgYnVzeTsgYWZ0ZXJ3YXJkcyB0aGUgcGFpciBpcyBnb25lLCBzbyB0aGUgbGlzdCBpcyBzaG93biBhbmQgc2Nhbm5lZCBhZ2Fpbi4gKi9cbiAgcHJpdmF0ZSBhc3luYyBhY3QocDogRHVwbGljYXRlUGFpciwgcnVuOiAoKSA9PiBQcm9taXNlPHZvaWQ+KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3Qga2V5ID0gYCR7cC5hfVxcbiR7cC5ifWA7XG4gICAgdGhpcy5idXN5LmFkZChrZXkpO1xuICAgIHRoaXMuZHJhdygpO1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBydW4oKTtcbiAgICAgIGlmICh0aGlzLnBhaXJzKSB0aGlzLnBhaXJzID0gdGhpcy5wYWlycy5maWx0ZXIoKHgpID0+IHggIT09IHApO1xuICAgICAgaWYgKHRoaXMuYSA9PT0gcC5hICYmIHRoaXMuYiA9PT0gcC5iKSB0aGlzLmdvKHt9KTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBub3RpZnkoYENvdWxkIG5vdCBmaW5pc2g6ICR7ZXJyb3JUZXh0KGUpfWAsICdlcnJvcicpO1xuICAgIH0gZmluYWxseSB7XG4gICAgICB0aGlzLmJ1c3kuZGVsZXRlKGtleSk7XG4gICAgICB0aGlzLmRyYXcoKTtcbiAgICAgIHZvaWQgdGhpcy5yZWZyZXNoKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3KCk6IHZvaWQge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLmNvbnRlbnRFbDtcbiAgICByb290LmVtcHR5KCk7XG4gICAgcm9vdC5hZGRDbGFzcygnbWVldGluZy1tZXJnZS1yZXZpZXcnKTtcbiAgICBpZiAoIWhlbCkgcmV0dXJuIHRoaXMuZHJhd1BsYWluKHJvb3QpO1xuICAgIGNvbnN0IHVpID0gaGVsLnVpO1xuICAgIHVpLnBhbmVIZWFkZXIocm9vdCwgW3sgaWNvbjogJ3JlZnJlc2gtY3cnLCBsYWJlbDogJ1NjYW4gYWdhaW4nLCBpZDogJ3Jlc2NhbicsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdGhpcy5yZWZyZXNoKCkgfV0pO1xuICAgIGlmICh0aGlzLmVycm9yKSB7XG4gICAgICB1aS5lcnJvclN0YXRlKHJvb3QsIGBDb3VsZCBub3QgbG9vayBmb3IgZHVwbGljYXRlczogJHt0aGlzLmVycm9yfWAsICgpID0+IHZvaWQgdGhpcy5yZWZyZXNoKCkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoIXRoaXMucGFpcnMpIHtcbiAgICAgICh0aGlzLmxvYWRpbmcgPz89IHVpLmxvYWRpbmdMaW5lKCkpLmRyYXcocm9vdCwgJ0xvb2tpbmcgZm9yIGR1cGxpY2F0ZSBtZWV0aW5nc1x1MjAyNicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLmxvYWRpbmc/LmNsZWFyKCk7XG4gICAgaWYgKHRoaXMuYSAmJiB0aGlzLmIpIHRoaXMuZHJhd1BhaXIocm9vdCk7XG4gICAgZWxzZSBpZiAodGhpcy53YXRjaD8ucGFuZS5jb21wYWN0KSB0aGlzLmRyYXdDb21wYWN0KHJvb3QsIHRoaXMucGFpcnMpO1xuICAgIGVsc2UgdGhpcy5kcmF3TGlzdChyb290LCB0aGlzLnBhaXJzKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0xpc3Qocm9vdDogSFRNTEVsZW1lbnQsIHBhaXJzOiBEdXBsaWNhdGVQYWlyW10pOiB2b2lkIHtcbiAgICBjb25zdCB1aSA9IGhlbCEudWk7XG4gICAgdWkuc2VjdGlvbkhlYWRpbmcocm9vdCwgeyB0aXRsZTogJ0R1cGxpY2F0ZSBtZWV0aW5ncycsIGxldmVsOiAxLCBleHRyYTogcGFpcnMubGVuZ3RoID8gYCR7cGFpcnMubGVuZ3RofSBwYWlyJHtwYWlycy5sZW5ndGggPT09IDEgPyAnJyA6ICdzJ31gIDogdW5kZWZpbmVkIH0pO1xuICAgIGlmICghcGFpcnMubGVuZ3RoKSB7XG4gICAgICB1aS5lbXB0eVN0YXRlKHJvb3QsICdObyBkdXBsaWNhdGUgbWVldGluZyBub3RlcyBmb3VuZC4nKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdWkudGFibGUocm9vdCwge1xuICAgICAgcm93czogcGFpcnMsXG4gICAgICByb3dEYXRhOiAocCkgPT4gKHsgYTogcC5hLCBiOiBwLmIgfSksXG4gICAgICBvblJvd0NsaWNrOiAocCkgPT4gdGhpcy5nbyh7IGE6IHAuYSwgYjogcC5iIH0pLFxuICAgICAgY29sdW1uczogW1xuICAgICAgICB7IGtleTogJ2RhdGUnLCB0aXRsZTogJ0RhdGUnLCBmaXQ6IHRydWUsIGNlbGw6IChwKSA9PiBwLmRhdGUgfSxcbiAgICAgICAge1xuICAgICAgICAgIGtleTogJ25vdGVzJyxcbiAgICAgICAgICB0aXRsZTogJ05vdGVzJyxcbiAgICAgICAgICBjZWxsOiAocCwgdGQpID0+IHtcbiAgICAgICAgICAgIFtwLmEsIHAuYl0uZm9yRWFjaCgocGF0aCwgaSkgPT4ge1xuICAgICAgICAgICAgICBjb25zdCBsaW5lID0gdGQuY3JlYXRlRGl2KHsgY2xzOiAnbWVldGluZy1tZXJnZS1ub3RlJyB9KTtcbiAgICAgICAgICAgICAgdWkuYnV0dG9uKGxpbmUsIHtcbiAgICAgICAgICAgICAgICB0ZXh0OiBwLnRpdGxlc1tpXSxcbiAgICAgICAgICAgICAgICB2YXJpYW50OiAnbGluaycsXG4gICAgICAgICAgICAgICAgb25DbGljazogKGUpID0+IHtcbiAgICAgICAgICAgICAgICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICAgICAgICAgICAgICB0aGlzLm9wZW4ocGF0aCwgZSk7XG4gICAgICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgIGlmIChwYXRoID09PSBwLnN1cnZpdm9yKSB1aS5iYWRnZShsaW5lLCAnU3RheXMnLCAnc3VjY2VzcycpO1xuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgfSxcbiAgICAgICAgfSxcbiAgICAgICAgeyBrZXk6ICdyZWFzb24nLCB0aXRsZTogJ1doeScsIGZpdDogdHJ1ZSwgY2VsbDogKHApID0+IHJlYXNvblRleHQocCkgfSxcbiAgICAgICAge1xuICAgICAgICAgIGtleTogJ2Jsb2NrcycsXG4gICAgICAgICAgdGl0bGU6ICdTZWN0aW9ucycsXG4gICAgICAgICAgY2VsbDogKHAsIHRkKSA9PiB7XG4gICAgICAgICAgICBwLmJsb2Nrcy5mb3JFYWNoKChuYW1lcykgPT4gdGQuY3JlYXRlRGl2KHsgdGV4dDogbmFtZXMubGVuZ3RoID8gbmFtZXMubWFwKHByZXR0eSkuam9pbignLCAnKSA6ICdOb25lJyB9KSk7XG4gICAgICAgICAgfSxcbiAgICAgICAgfSxcbiAgICAgIF0sXG4gICAgICBhY3Rpb25zOiAocCwgY2VsbCkgPT4ge1xuICAgICAgICBjb25zdCBidXN5ID0gdGhpcy5idXN5LmhhcyhgJHtwLmF9XFxuJHtwLmJ9YCk7XG4gICAgICAgIGNvbnN0IG1lcmdlID0gdWkuYnV0dG9uKGNlbGwsIHsgdGV4dDogJ01lcmdlJywgdmFyaWFudDogJ3ByaW1hcnknLCBkaXNhYmxlZDogYnVzeSwgb25DbGljazogKGUpID0+IChlLnN0b3BQcm9wYWdhdGlvbigpLCB2b2lkIHRoaXMuZG9NZXJnZShwKSkgfSk7XG4gICAgICAgIGlmIChidXN5KSBtZXJnZS5zZXRCdXN5KHRydWUpO1xuICAgICAgICB1aS5idXR0b24oY2VsbCwgeyB0ZXh0OiAnS2VlcCBzZXBhcmF0ZScsIGRpc2FibGVkOiBidXN5LCBvbkNsaWNrOiAoZSkgPT4gKGUuc3RvcFByb3BhZ2F0aW9uKCksIHZvaWQgdGhpcy5kb0tlZXAocCkpIH0pO1xuICAgICAgfSxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0NvbXBhY3Qocm9vdDogSFRNTEVsZW1lbnQsIHBhaXJzOiBEdXBsaWNhdGVQYWlyW10pOiB2b2lkIHtcbiAgICBjb25zdCB1aSA9IGhlbCEudWk7XG4gICAgaWYgKCFwYWlycy5sZW5ndGgpIHtcbiAgICAgIHVpLmVtcHR5U3RhdGUocm9vdCwgJ05vIGR1cGxpY2F0ZSBtZWV0aW5nIG5vdGVzIGZvdW5kLicsIHsgdmFyaWFudDogJ3BhbmUnIH0pO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCB7IGJvZHkgfSA9IHVpLmxpc3RHcm91cChyb290LCB7IHRpdGxlOiAnRHVwbGljYXRlIG1lZXRpbmdzJywgY291bnQ6IHBhaXJzLmxlbmd0aCB9KTtcbiAgICBmb3IgKGNvbnN0IHAgb2YgcGFpcnMpIHtcbiAgICAgIHVpLmxpc3RSb3coYm9keSwge1xuICAgICAgICB0aXRsZTogcC50aXRsZXNbMF0sXG4gICAgICAgIHN1YjogYCR7cC50aXRsZXNbMV19IFx1MDBCNyAke3JlYXNvblRleHQocCl9YCxcbiAgICAgICAgbWV0YTogcC5kYXRlLFxuICAgICAgICBjaGV2cm9uOiB0cnVlLFxuICAgICAgICBvbkNsaWNrOiAoKSA9PiB0aGlzLmdvKHsgYTogcC5hLCBiOiBwLmIgfSksXG4gICAgICAgIGFjdGlvbnM6IFt7IGljb246ICdnaXQtbWVyZ2UnLCBsYWJlbDogJ01lcmdlJywgaWQ6ICdtZXJnZScsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdGhpcy5kb01lcmdlKHApIH1dLFxuICAgICAgICBtZW51OiAoKSA9PiBbXG4gICAgICAgICAgeyB0aXRsZTogJ01lcmdlJywgaWNvbjogJ2dpdC1tZXJnZScsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdGhpcy5kb01lcmdlKHApIH0sXG4gICAgICAgICAgeyB0aXRsZTogJ0tlZXAgc2VwYXJhdGUnLCBpY29uOiAnc3BsaXQnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHRoaXMuZG9LZWVwKHApIH0sXG4gICAgICAgICAgJ3NlcGFyYXRvcicsXG4gICAgICAgICAgeyB0aXRsZTogYE9wZW4gJHtwLnRpdGxlc1swXX1gLCBpY29uOiAnZmlsZS10ZXh0Jywgb25DbGljazogKCkgPT4gdGhpcy5vcGVuKHAuYSkgfSxcbiAgICAgICAgICB7IHRpdGxlOiBgT3BlbiAke3AudGl0bGVzWzFdfWAsIGljb246ICdmaWxlLXRleHQnLCBvbkNsaWNrOiAoKSA9PiB0aGlzLm9wZW4ocC5iKSB9LFxuICAgICAgICBdLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UGFpcihyb290OiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGNvbnN0IHVpID0gaGVsIS51aTtcbiAgICBjb25zdCBwID0gdGhpcy5wYWlycyEuZmluZCgoeCkgPT4geC5hID09PSB0aGlzLmEgJiYgeC5iID09PSB0aGlzLmIpO1xuICAgIGlmICghcCkge1xuICAgICAgdWkuZW1wdHlTdGF0ZShyb290LCAnVGhlc2Ugbm90ZXMgYXJlIG5vIGxvbmdlciBhIGNhbmRpZGF0ZSBwYWlyOiB0aGV5IHdlcmUgbWVyZ2VkLCBrZXB0IHNlcGFyYXRlLCBvciBjaGFuZ2VkLicpO1xuICAgICAgdWkuYWN0aW9uKHJvb3QsICdiYWNrJywgeyBsYWJlbDogJ0FsbCBkdXBsaWNhdGUgbWVldGluZ3MnLCBvbkNsaWNrOiAoKSA9PiB0aGlzLmdvKHt9KSB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgaGVhZCA9IHVpLnNlY3Rpb25IZWFkaW5nKHJvb3QsIHsgdGl0bGU6IGAke3AuZGF0ZSB8fCAnTm8gZGF0ZSd9OiAke3JlYXNvblRleHQocCl9YCwgbGV2ZWw6IDEgfSk7XG4gICAgY29uc3QgYnVzeSA9IHRoaXMuYnVzeS5oYXMoYCR7cC5hfVxcbiR7cC5ifWApO1xuICAgIGNvbnN0IG1lcmdlID0gdWkuYnV0dG9uKGhlYWQuYWN0aW9ucywgeyB0ZXh0OiAnTWVyZ2UnLCB2YXJpYW50OiAncHJpbWFyeScsIGRpc2FibGVkOiBidXN5LCBvbkNsaWNrOiAoKSA9PiB2b2lkIHRoaXMuZG9NZXJnZShwKSB9KTtcbiAgICBpZiAoYnVzeSkgbWVyZ2Uuc2V0QnVzeSh0cnVlKTtcbiAgICB1aS5idXR0b24oaGVhZC5hY3Rpb25zLCB7IHRleHQ6ICdLZWVwIHNlcGFyYXRlJywgZGlzYWJsZWQ6IGJ1c3ksIG9uQ2xpY2s6ICgpID0+IHZvaWQgdGhpcy5kb0tlZXAocCkgfSk7XG4gICAgY29uc3QgY29tcGFjdCA9ICEhdGhpcy53YXRjaD8ucGFuZS5jb21wYWN0O1xuICAgIGNvbnN0IGdyaWQgPSByb290LmNyZWF0ZURpdih7IGNsczogY29tcGFjdCA/ICdtZWV0aW5nLW1lcmdlLXBhaXIgaXMtY29tcGFjdCcgOiAnbWVldGluZy1tZXJnZS1wYWlyJyB9KTtcbiAgICBbcC5hLCBwLmJdLmZvckVhY2goKHBhdGgsIGkpID0+IHtcbiAgICAgIGNvbnN0IGNhcmQgPSB1aS5jYXJkKGdyaWQsIHsgdGl0bGU6IHAudGl0bGVzW2ldLCBpY29uOiAnZmlsZS10ZXh0JyB9KTtcbiAgICAgIGlmIChwYXRoID09PSBwLnN1cnZpdm9yKSB1aS5iYWRnZShjYXJkLmhlYWQsICdTdGF5cycsICdzdWNjZXNzJyk7XG4gICAgICB1aS5rZXlWYWx1ZShjYXJkLmJvZHksIFtcbiAgICAgICAgeyBrZXk6ICdQYXRoJywgdmFsdWU6IHBhdGggfSxcbiAgICAgICAgeyBrZXk6ICdTZWN0aW9ucycsIHZhbHVlOiBwLmJsb2Nrc1tpXS5tYXAocHJldHR5KSwgZW1wdHk6ICdOb25lJyB9LFxuICAgICAgXSk7XG4gICAgICB1aS5hY3Rpb24oY2FyZC5mb290ZXIsICdvcGVuJywgeyBvbkNsaWNrOiAoKSA9PiB0aGlzLm9wZW4ocGF0aCkgfSk7XG4gICAgfSk7XG4gIH1cblxuICAvKiogSW4gT2JzaWRpYW4sIHdpdGhvdXQgdGhlIGhlbGVuaXRlIG1vZHVsZTogb25lIHNldHRpbmdzLXN0eWxlIHJvdyBwZXIgcGFpci4gKi9cbiAgcHJpdmF0ZSBkcmF3UGxhaW4ocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBuZXcgU2V0dGluZyhyb290KS5zZXROYW1lKCdEdXBsaWNhdGUgbWVldGluZ3MnKS5zZXRIZWFkaW5nKCkuYWRkRXh0cmFCdXR0b24oKGIpID0+IGIuc2V0SWNvbigncmVmcmVzaC1jdycpLnNldFRvb2x0aXAoJ1NjYW4gYWdhaW4nKS5vbkNsaWNrKCgpID0+IHZvaWQgdGhpcy5yZWZyZXNoKCkpKTtcbiAgICBpZiAodGhpcy5lcnJvcikge1xuICAgICAgcm9vdC5jcmVhdGVEaXYoeyBjbHM6ICdzZXR0aW5nLWl0ZW0tZGVzY3JpcHRpb24nLCB0ZXh0OiBgQ291bGQgbm90IGxvb2sgZm9yIGR1cGxpY2F0ZXM6ICR7dGhpcy5lcnJvcn1gIH0pO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoIXRoaXMucGFpcnMpIHtcbiAgICAgIHJvb3QuY3JlYXRlRGl2KHsgY2xzOiAnc2V0dGluZy1pdGVtLWRlc2NyaXB0aW9uJywgdGV4dDogJ0xvb2tpbmcgZm9yIGR1cGxpY2F0ZSBtZWV0aW5nc1x1MjAyNicgfSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICghdGhpcy5wYWlycy5sZW5ndGgpIHJvb3QuY3JlYXRlRGl2KHsgY2xzOiAnc2V0dGluZy1pdGVtLWRlc2NyaXB0aW9uJywgdGV4dDogJ05vIGR1cGxpY2F0ZSBtZWV0aW5nIG5vdGVzIGZvdW5kLicgfSk7XG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucGFpcnMpIHtcbiAgICAgIG5ldyBTZXR0aW5nKHJvb3QpXG4gICAgICAgIC5zZXROYW1lKGAke3AudGl0bGVzWzBdfSAgXHUwMEI3ICAke3AudGl0bGVzWzFdfWApXG4gICAgICAgIC5zZXREZXNjKGAke3AuZGF0ZX06ICR7cmVhc29uVGV4dChwKX1gKVxuICAgICAgICAuYWRkQnV0dG9uKChiKSA9PiBiLnNldEJ1dHRvblRleHQoJ09wZW4gYm90aCcpLm9uQ2xpY2soKCkgPT4gKHRoaXMub3BlbihwLmEsIHRydWUpLCB0aGlzLm9wZW4ocC5iLCB0cnVlKSkpKVxuICAgICAgICAuYWRkQnV0dG9uKChiKSA9PiBiLnNldEJ1dHRvblRleHQoJ0tlZXAgc2VwYXJhdGUnKS5vbkNsaWNrKCgpID0+IHZvaWQgdGhpcy5kb0tlZXAocCkpKVxuICAgICAgICAuYWRkQnV0dG9uKChiKSA9PiBiLnNldEJ1dHRvblRleHQoJ01lcmdlJykuc2V0Q3RhKCkub25DbGljaygoKSA9PiB2b2lkIHRoaXMuZG9NZXJnZShwKSkpO1xuICAgIH1cbiAgfVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBRUEsSUFBQUEsbUJBQTBHOzs7QUNFbkcsSUFBTSxxQkFBcUI7QUFNM0IsU0FBUyxXQUFXLFNBQWlCLE9BQWUsSUFBMEMsQ0FBQyxHQUFvQjtBQUN4SCxRQUFNLEtBQUssUUFBUSxlQUFvQjtBQUN2QyxRQUFNLE1BQU0sUUFBUSxhQUFhO0FBQ2pDLFFBQU0sUUFBUSxNQUFNLFFBQVEsSUFBSSxXQUFXLFlBQVksUUFBUSxJQUFJLFNBQVM7QUFDNUUsUUFBTSxPQUFPLE1BQU0sQ0FBQyxNQUFNLE1BQU0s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RUFBRztBQUNyRSxlQUFXLEtBQUssYUFBYSxLQUFLLE1BQU0sS0FBSyxTQUFTLE9BQU8sR0FBRztBQUM5RCxVQUFJLEtBQUssY0FBYyxFQUFFLFNBQVM7QUFDaEMsV0FBRyxTQUFTLDhCQUE4QjtBQUMxQyxXQUFHLFFBQVEsU0FBUyxtQ0FBbUM7QUFDdkQsV0FBRyxpQkFBaUIsU0FBUyxNQUFNO0FBQ2pDLGdCQUFNLE9BQU8sR0FBRyxRQUFRLHdCQUF3QjtBQUNoRCxnQkFBTSxZQUFZLDhCQUE4QixDQUFDLEtBQUssU0FBUyw0QkFBNEIsQ0FBQztBQUFBLFFBQzlGLENBQUM7QUFBQSxNQUNILFdBQVcsS0FBSyxZQUFZLEVBQUUsV0FBVyxLQUFLLGFBQWEsRUFBRSxHQUFJLElBQUcsU0FBUywyQkFBMkI7QUFBQSxJQUMxRztBQUFBLEVBQ0Y7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgImF0IiwgImltcG9ydF9vYnNpZGlhbiIsICJpdGVtS2V5IiwgImltcG9ydF9vYnNpZGlhbiIsICJlcnJvclRleHQiLCAiZm0iLCAibGlzdCJdCn0K
