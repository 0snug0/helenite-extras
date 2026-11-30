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
  default: () => MeetingMergePlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian4 = require("obsidian");

// src/command.ts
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

// src/markdown.ts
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

// src/match.ts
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
  if (a.eventId && a.eventId === b.eventId && (!a.date || !b.date || a.date === b.date)) return { ...base, reason: "event-id" };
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

// src/merge.ts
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

// src/settings.ts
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

// src/settings-tab.ts
var import_obsidian2 = require("obsidian");

// src/ui.ts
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

// src/settings-tab.ts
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

// src/summary.ts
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

// src/view.ts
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

// src/main.ts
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2NvbW1hbmQudHMiLCAiLi4vc3JjL21hcmtkb3duLnRzIiwgIi4uL3NyYy9tYXRjaC50cyIsICIuLi9zcmMvbWVyZ2UudHMiLCAiLi4vc3JjL3NldHRpbmdzLnRzIiwgIi4uL3NyYy9zZXR0aW5ncy10YWIudHMiLCAiLi4vc3JjL3VpLnRzIiwgIi4uL3NyYy9zdW1tYXJ5LnRzIiwgIi4uL3NyYy92aWV3LnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBNZWV0aW5nIE1lcmdlOiBvbmUgbm90ZSBwZXIgbWVldGluZy4gRmluZHMgbWVldGluZyBub3RlcyB3cml0dGVuIHR3aWNlIChtYXRjaC50cyksIG1lcmdlcyB0aGVtIChtZXJnZS50cykgYW5kIGNvbWJpbmVzXG4vLyBzZXZlcmFsIGdlbmVyYXRlZCBzdW1tYXJpZXMgaW4gYSBub3RlIGludG8gb25lIGJsb2NrIChzdW1tYXJ5LnRzKS4gVGhpcyBmaWxlIGlzIHRoZSBPYnNpZGlhbiBnbHVlIGFuZCB0aGUgcHVibGljIEFQSS5cbmltcG9ydCB7IFBsYXRmb3JtLCBQbHVnaW4sIFRGaWxlLCBwYXJzZVlhbWwsIHR5cGUgTWFya2Rvd25Qb3N0UHJvY2Vzc29yQ29udGV4dCwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgQ09NTUFORF9USU1FT1VUX01TLCBydW5Db21tYW5kIH0gZnJvbSAnLi9jb21tYW5kJztcbmltcG9ydCB7IGZpbmRCbG9ja3MsIHNwbGl0RnJvbnRtYXR0ZXIgfSBmcm9tICcuL21hcmtkb3duJztcbmltcG9ydCB7IGZpbmREdXBsaWNhdGVzLCBsaW5rVGFyZ2V0LCB0b01lZXRpbmdOb3RlLCB0eXBlIENhbmRpZGF0ZSwgdHlwZSBNZWV0aW5nTm90ZSB9IGZyb20gJy4vbWF0Y2gnO1xuaW1wb3J0IHsgY2hvb3NlU3Vydml2b3IsIG1lcmdlQm9kaWVzLCBtZXJnZUZyb250bWF0dGVyLCByZXdyaXRlTGlua3MgfSBmcm9tICcuL21lcmdlJztcbmltcG9ydCB7IGlzTWVldGluZywgbWVyZ2VTZXR0aW5ncywgdHlwZSBTZXR0aW5ncyB9IGZyb20gJy4vc2V0dGluZ3MnO1xuaW1wb3J0IHsgTWVldGluZ01lcmdlU2V0dGluZ1RhYiB9IGZyb20gJy4vc2V0dGluZ3MtdGFiJztcbmltcG9ydCB7IFNVTU1BUlksIGNsZWFuQ29tbWFuZE91dHB1dCwgY29tbWFuZFByb21wdCwgbW9kZWxGcmVlU3VtbWFyeSwgc291cmNlQmxvY2tzLCBzb3VyY2VIYXNoLCBzb3VyY2VSYW5nZXMsIHN1bW1hcnlDb250ZW50LCB3cml0ZVN1bW1hcnkgfSBmcm9tICcuL3N1bW1hcnknO1xuaW1wb3J0IHsgY29uZmlybSwgbm90aWZ5IH0gZnJvbSAnLi91aSc7XG5pbXBvcnQgeyBSZXZpZXdWaWV3LCBWSUVXX1RZUEUgfSBmcm9tICcuL3ZpZXcnO1xuXG4vKiogQSBjYW5kaWRhdGUgcGFpciBhcyB0aGUgQVBJIGFuZCB0aGUgcmV2aWV3IHZpZXcgc2VlIGl0LiAqL1xuZXhwb3J0IGludGVyZmFjZSBEdXBsaWNhdGVQYWlyIGV4dGVuZHMgQ2FuZGlkYXRlIHtcbiAgLyoqIFRoZSBmaWxlIG5hbWVzICh3aXRob3V0IGAubWRgKSBvZiBgYWAgYW5kIGBiYC4gKi9cbiAgdGl0bGVzOiBbc3RyaW5nLCBzdHJpbmddO1xuICAvKiogVGhlIG1hcmtlciBibG9ja3MgZWFjaCBub3RlIGhhcywgZmlsbGVkIG9yIG5vdC4gKi9cbiAgYmxvY2tzOiBbc3RyaW5nW10sIHN0cmluZ1tdXTtcbiAgLyoqIFdoaWNoIG9mIHRoZSB0d28gYSBtZXJnZSBrZWVwcy4gKi9cbiAgc3Vydml2b3I6IHN0cmluZztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBNZXJnZVJlc3VsdCB7XG4gIHN1cnZpdm9yOiBzdHJpbmc7XG4gIC8qKiBUaGUgbm90ZSB0aGF0IHdhcyBtb3ZlZCB0byB0aGUgdHJhc2guICovXG4gIHJlbW92ZWQ6IHN0cmluZztcbiAgLyoqIE90aGVyIG5vdGVzIHdob3NlIGxpbmtzIHRvIHRoZSByZW1vdmVkIG5vdGUgbm93IHBvaW50IGF0IHRoZSBzdXJ2aXZvci4gKi9cbiAgbGlua3NVcGRhdGVkOiBzdHJpbmdbXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTdW1tYXJpemVSZXN1bHQge1xuICBwYXRoOiBzdHJpbmc7XG4gIHdyaXR0ZW46IGJvb2xlYW47XG4gIC8qKiBXaHkgbm90aGluZyB3YXMgd3JpdHRlbiwgb3Igd2hpY2ggZ2VuZXJhdG9yIHdyb3RlIGl0LiAqL1xuICByZWFzb246ICdmZXdlciB0aGFuIHR3byBzb3VyY2VzJyB8ICd1bmNoYW5nZWQnIHwgJ21vZGVsLWZyZWUnIHwgJ2NvbW1hbmQnO1xuICBzb3VyY2VzOiBzdHJpbmdbXTtcbn1cblxuY29uc3QgQVVUT19ERUxBWV9NUyA9IDIwMDA7XG5jb25zdCBQUkVGSVggPSAnW21lZXRpbmctbWVyZ2VdJztcbmNvbnN0IGVycm9yVGV4dCA9IChlOiB1bmtub3duKTogc3RyaW5nID0+IChlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSkpO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBNZWV0aW5nTWVyZ2VQbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuICBzZXR0aW5nczogU2V0dGluZ3MgPSBtZXJnZVNldHRpbmdzKG51bGwpO1xuICBwcml2YXRlIHRpbWVycyA9IG5ldyBNYXA8c3RyaW5nLCBSZXR1cm5UeXBlPHR5cGVvZiBzZXRUaW1lb3V0Pj4oKTtcbiAgLyoqIFRoZSBzb3VyY2UgaGFzaCBsYXN0IHdyaXR0ZW4gcGVyIG5vdGUsIHNvIGEgd3JpdGUgb2Ygb3VycyBuZXZlciBzdGFydHMgYW5vdGhlci4gKi9cbiAgcHJpdmF0ZSB3cml0dGVuID0gbmV3IE1hcDxzdHJpbmcsIHN0cmluZz4oKTtcbiAgcHJpdmF0ZSBydW5uaW5nID0gbmV3IFNldDxzdHJpbmc+KCk7XG5cbiAgYXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuc2V0dGluZ3MgPSBtZXJnZVNldHRpbmdzKGF3YWl0IHRoaXMubG9hZERhdGEoKSk7XG4gICAgdGhpcy5yZWdpc3RlclZpZXcoVklFV19UWVBFLCAobGVhZjogV29ya3NwYWNlTGVhZikgPT4gbmV3IFJldmlld1ZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnZmluZC1kdXBsaWNhdGVzJywgbmFtZTogJ0ZpbmQgZHVwbGljYXRlIG1lZXRpbmdzJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5vcGVuUmV2aWV3KGZhbHNlKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ2ZpbmQtZHVwbGljYXRlcy1zaWRlYmFyJywgbmFtZTogJ09wZW4gZHVwbGljYXRlIG1lZXRpbmdzIGluIHJpZ2h0IHNpZGViYXInLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLm9wZW5SZXZpZXcodHJ1ZSkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHtcbiAgICAgIGlkOiAnc3VtbWFyaXplLW5vdGUnLFxuICAgICAgbmFtZTogJ0NvbWJpbmUgc3VtbWFyaWVzIGluIHRoaXMgbm90ZScsXG4gICAgICBjaGVja0NhbGxiYWNrOiAoY2hlY2tpbmc6IGJvb2xlYW4pID0+IHtcbiAgICAgICAgY29uc3QgZmlsZSA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRBY3RpdmVGaWxlKCk7XG4gICAgICAgIGlmICghZmlsZSB8fCAhdGhpcy5pc01lZXRpbmdGaWxlKGZpbGUpKSByZXR1cm4gZmFsc2U7XG4gICAgICAgIGlmICghY2hlY2tpbmcpIHZvaWQgdGhpcy5zdW1tYXJpemVDb21tYW5kKGZpbGUucGF0aCk7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgfSxcbiAgICB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3N1bW1hcml6ZS1hbGwnLCBuYW1lOiAnQ29tYmluZSBzdW1tYXJpZXMgaW4gYWxsIG1lZXRpbmdzJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5zdW1tYXJpemVBbGwoKSB9KTtcbiAgICB0aGlzLmFkZFNldHRpbmdUYWIobmV3IE1lZXRpbmdNZXJnZVNldHRpbmdUYWIodGhpcy5hcHAsIHRoaXMpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAudmF1bHQub24oJ21vZGlmeScsIChmaWxlKSA9PiB0aGlzLnNjaGVkdWxlU3VtbWFyeShmaWxlKSkpO1xuICAgIHRoaXMucmVnaXN0ZXJNYXJrZG93blBvc3RQcm9jZXNzb3IoKGVsLCBjdHgpID0+IHRoaXMuZm9sZFNvdXJjZXMoZWwsIGN0eCkpO1xuICAgIHRoaXMucmVnaXN0ZXIoKCkgPT4ge1xuICAgICAgZm9yIChjb25zdCB0IG9mIHRoaXMudGltZXJzLnZhbHVlcygpKSBjbGVhclRpbWVvdXQodCk7XG4gICAgICB0aGlzLnRpbWVycy5jbGVhcigpO1xuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgdXBkYXRlKHBhdGNoOiBQYXJ0aWFsPFNldHRpbmdzPik6IFByb21pc2U8dm9pZD4ge1xuICAgIE9iamVjdC5hc3NpZ24odGhpcy5zZXR0aW5ncywgcGF0Y2gpO1xuICAgIGF3YWl0IHRoaXMuc2F2ZURhdGEodGhpcy5zZXR0aW5ncyk7XG4gIH1cblxuICBhc3luYyByZXNldFNldHRpbmdzKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuc2V0dGluZ3MgPSBtZXJnZVNldHRpbmdzKG51bGwpO1xuICAgIGF3YWl0IHRoaXMuc2F2ZURhdGEodGhpcy5zZXR0aW5ncyk7XG4gIH1cblxuICAvLyAtLS0tIFRoZSBwdWJsaWMgQVBJOiBhcHAucGx1Z2lucy5wbHVnaW5zWydoZWxlbml0ZS1tZWV0aW5nLW1lcmdlJ10uZmluZER1cGxpY2F0ZXMoKSBhbmQgc28gb24uIC0tLS1cblxuICAvKiogRXZlcnkgcGFpciBvZiBtZWV0aW5nIG5vdGVzIHRoYXQgbG9vayBsaWtlIHRoZSBzYW1lIG1lZXRpbmcsIG5ld2VzdCBmaXJzdC4gKi9cbiAgYXN5bmMgZmluZER1cGxpY2F0ZXMoKTogUHJvbWlzZTxEdXBsaWNhdGVQYWlyW10+IHtcbiAgICBjb25zdCBub3RlcyA9IHRoaXMubWVldGluZ05vdGVzKCk7XG4gICAgY29uc3QgYnlQYXRoID0gbmV3IE1hcChub3Rlcy5tYXAoKG4pID0+IFtuLnBhdGgsIG5dKSk7XG4gICAgY29uc3QgcGFpcnMgPSBmaW5kRHVwbGljYXRlcyhub3RlcywgeyB0aW1lV2luZG93OiB0aGlzLnNldHRpbmdzLnRpbWVXaW5kb3csIHRpdGxlVGhyZXNob2xkOiB0aGlzLnNldHRpbmdzLnRpdGxlVGhyZXNob2xkIH0pO1xuICAgIGNvbnN0IGJsb2NrTmFtZXMgPSBhc3luYyAocGF0aDogc3RyaW5nKSA9PiB7XG4gICAgICBjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0RmlsZUJ5UGF0aChwYXRoKTtcbiAgICAgIHJldHVybiBmaWxlID8gWy4uLm5ldyBTZXQoZmluZEJsb2Nrcyhhd2FpdCB0aGlzLmFwcC52YXVsdC5jYWNoZWRSZWFkKGZpbGUpKS5tYXAoKGIpID0+IGIubmFtZSkpXSA6IFtdO1xuICAgIH07XG4gICAgcmV0dXJuIFByb21pc2UuYWxsKFxuICAgICAgcGFpcnMubWFwKGFzeW5jIChwKSA9PiB7XG4gICAgICAgIGNvbnN0IGEgPSBieVBhdGguZ2V0KHAuYSkhO1xuICAgICAgICBjb25zdCBiID0gYnlQYXRoLmdldChwLmIpITtcbiAgICAgICAgcmV0dXJuIHsgLi4ucCwgdGl0bGVzOiBbYS5iYXNlbmFtZSwgYi5iYXNlbmFtZV0sIGJsb2NrczogW2F3YWl0IGJsb2NrTmFtZXMocC5hKSwgYXdhaXQgYmxvY2tOYW1lcyhwLmIpXSwgc3Vydml2b3I6IGNob29zZVN1cnZpdm9yKGEsIGIpLnN1cnZpdm9yLnBhdGggfSBhcyBEdXBsaWNhdGVQYWlyO1xuICAgICAgfSksXG4gICAgKTtcbiAgfVxuXG4gIC8qKlxuICAgKiBNZXJnZXMgdHdvIG5vdGVzIG9mIG9uZSBtZWV0aW5nOiB0aGUgc3Vydml2b3IgKGV2ZW50IGlkLCB0aGVuIG1vcmUgYXR0ZW5kZWVzLCB0aGVuIG9sZGVyKSBnZXRzIHRoZSBvdGhlcidzXG4gICAqIHByb3BlcnRpZXMsIG1hcmtlciBibG9ja3MgYW5kIGh1bWFuLXdyaXR0ZW4gbGluZXM7IGxpbmtzIHRvIHRoZSBvdGhlciBwb2ludCBhdCB0aGUgc3Vydml2b3I7IHRoZSBvdGhlciBnb2VzIHRvIHRoZVxuICAgKiB0cmFzaC4gVGhlbiB0aGUgc3Vydml2b3IncyBzdW1tYXJ5IGlzIGNvbWJpbmVkIGFnYWluLlxuICAgKi9cbiAgYXN5bmMgbWVyZ2UocGF0aEE6IHN0cmluZywgcGF0aEI6IHN0cmluZyk6IFByb21pc2U8TWVyZ2VSZXN1bHQ+IHtcbiAgICBjb25zdCBmYSA9IHRoaXMucmVxdWlyZUZpbGUocGF0aEEpO1xuICAgIGNvbnN0IGZiID0gdGhpcy5yZXF1aXJlRmlsZShwYXRoQik7XG4gICAgaWYgKGZhID09PSBmYikgdGhyb3cgbmV3IEVycm9yKCdBIG5vdGUgY2Fubm90IGJlIG1lcmdlZCB3aXRoIGl0c2VsZi4nKTtcbiAgICBjb25zdCB7IHN1cnZpdm9yOiBzLCBsb3NlcjogbCB9ID0gY2hvb3NlU3Vydml2b3IodGhpcy50b05vdGUoZmEpLCB0aGlzLnRvTm90ZShmYikpO1xuICAgIGNvbnN0IHN1cnZpdm9yID0gdGhpcy5yZXF1aXJlRmlsZShzLnBhdGgpO1xuICAgIGNvbnN0IGxvc2VyID0gdGhpcy5yZXF1aXJlRmlsZShsLnBhdGgpO1xuICAgIGNvbnN0IGxvc2VyVGV4dCA9IGF3YWl0IHRoaXMuYXBwLnZhdWx0LnJlYWQobG9zZXIpO1xuICAgIGNvbnN0IHsgZnJvbnRtYXR0ZXIsIGJvZHk6IGxvc2VyQm9keSB9ID0gc3BsaXRGcm9udG1hdHRlcihsb3NlclRleHQpO1xuICAgIC8vIFJlYWQgdGhlIGxvc2VyJ3MgcHJvcGVydGllcyBmcm9tIGl0cyB0ZXh0LCBub3QgdGhlIGNhY2hlLCB3aGljaCBtYXkgbGFnIGEgd3JpdGUganVzdCBtYWRlLlxuICAgIGxldCBsb3NlclByb3BzOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiA9IHt9O1xuICAgIGlmIChmcm9udG1hdHRlcikge1xuICAgICAgY29uc3QgeWFtbCA9IGZyb250bWF0dGVyLnJlcGxhY2UoL14tLS1cXHI/XFxuLywgJycpLnJlcGxhY2UoL1xccj9cXG4/LS0tWyBcXHRdKlxccj9cXG4/JC8sICcnKTtcbiAgICAgIGNvbnN0IHBhcnNlZCA9IHBhcnNlWWFtbCh5YW1sKTtcbiAgICAgIGlmIChwYXJzZWQgJiYgdHlwZW9mIHBhcnNlZCA9PT0gJ29iamVjdCcpIGxvc2VyUHJvcHMgPSBwYXJzZWQgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj47XG4gICAgfVxuICAgIGNvbnN0IG1jID0gdGhpcy5hcHAubWV0YWRhdGFDYWNoZTtcbiAgICBjb25zdCBpc0xvc2VyID0gKGZyb206IHN0cmluZykgPT4gKHRhcmdldDogc3RyaW5nKSA9PiB7XG4gICAgICBjb25zdCBkZXN0ID0gbWMuZ2V0Rmlyc3RMaW5rcGF0aERlc3QodGFyZ2V0LCBmcm9tKSA/PyBtYy5nZXRGaXJzdExpbmtwYXRoRGVzdCh0YXJnZXQucmVwbGFjZSgvXFwubWQkL2ksICcnKSwgZnJvbSk7XG4gICAgICByZXR1cm4gZGVzdD8ucGF0aCA9PT0gbG9zZXIucGF0aDtcbiAgICB9O1xuICAgIGNvbnN0IHRhcmdldHMgPSAoZnJvbTogc3RyaW5nKSA9PiAoeyB3aWtpOiBtYy5maWxlVG9MaW5rdGV4dChzdXJ2aXZvciwgZnJvbSwgdHJ1ZSksIG1hcmtkb3duOiBzdXJ2aXZvci5wYXRoIH0pO1xuICAgIGNvbnN0IGxpbmtpbmcgPSBPYmplY3QuZW50cmllcyhtYy5yZXNvbHZlZExpbmtzKVxuICAgICAgLmZpbHRlcigoW2Zyb20sIHRvXSkgPT4gdG9bbG9zZXIucGF0aF0gJiYgZnJvbSAhPT0gbG9zZXIucGF0aCAmJiBmcm9tICE9PSBzdXJ2aXZvci5wYXRoKVxuICAgICAgLm1hcCgoW2Zyb21dKSA9PiBmcm9tKTtcblxuICAgIGF3YWl0IHRoaXMuYXBwLnZhdWx0LnByb2Nlc3Moc3Vydml2b3IsICh0ZXh0KSA9PiB7XG4gICAgICBjb25zdCBvd24gPSBzcGxpdEZyb250bWF0dGVyKHRleHQpO1xuICAgICAgcmV0dXJuIG93bi5mcm9udG1hdHRlciArIHJld3JpdGVMaW5rcyhtZXJnZUJvZGllcyhvd24uYm9keSwgbG9zZXJCb2R5KSwgaXNMb3NlcihzdXJ2aXZvci5wYXRoKSwgdGFyZ2V0cyhzdXJ2aXZvci5wYXRoKSk7XG4gICAgfSk7XG4gICAgYXdhaXQgdGhpcy5hcHAuZmlsZU1hbmFnZXIucHJvY2Vzc0Zyb250TWF0dGVyKHN1cnZpdm9yLCAoZm06IFJlY29yZDxzdHJpbmcsIHVua25vd24+KSA9PiB7XG4gICAgICBjb25zdCBtZXJnZWQgPSBtZXJnZUZyb250bWF0dGVyKGZtLCBsb3NlclByb3BzKTtcbiAgICAgIGNvbnN0IGxvc2VyS2V5ID0gbGlua1RhcmdldChsb3Nlci5iYXNlbmFtZSk7XG4gICAgICBpZiAoQXJyYXkuaXNBcnJheShtZXJnZWRbJ01lcmdlLUtlcHQnXSkpIG1lcmdlZFsnTWVyZ2UtS2VwdCddID0gKG1lcmdlZFsnTWVyZ2UtS2VwdCddIGFzIHVua25vd25bXSkuZmlsdGVyKCh2KSA9PiBsaW5rVGFyZ2V0KFN0cmluZyh2KSkgIT09IGxvc2VyS2V5KTtcbiAgICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKG1lcmdlZCkpIGZtW2tdID0gdjtcbiAgICB9KTtcbiAgICBjb25zdCB1cGRhdGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgZnJvbSBvZiBsaW5raW5nKSB7XG4gICAgICBjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0RmlsZUJ5UGF0aChmcm9tKTtcbiAgICAgIGlmICghZmlsZSkgY29udGludWU7XG4gICAgICBhd2FpdCB0aGlzLmFwcC52YXVsdC5wcm9jZXNzKGZpbGUsICh0ZXh0KSA9PiByZXdyaXRlTGlua3ModGV4dCwgaXNMb3Nlcihmcm9tKSwgdGFyZ2V0cyhmcm9tKSkpO1xuICAgICAgdXBkYXRlZC5wdXNoKGZyb20pO1xuICAgIH1cbiAgICBjb25zdCBmbSA9IHRoaXMuYXBwLmZpbGVNYW5hZ2VyIGFzIHVua25vd24gYXMgeyB0cmFzaEZpbGU/OiAoZjogVEZpbGUpID0+IFByb21pc2U8dm9pZD4gfTtcbiAgICBpZiAodHlwZW9mIGZtLnRyYXNoRmlsZSA9PT0gJ2Z1bmN0aW9uJykgYXdhaXQgZm0udHJhc2hGaWxlKGxvc2VyKTtcbiAgICBlbHNlIGF3YWl0IHRoaXMuYXBwLnZhdWx0LnRyYXNoKGxvc2VyLCB0cnVlKTtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgdGhpcy5zdW1tYXJpemUoc3Vydml2b3IucGF0aCk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgY29uc29sZS53YXJuKFBSRUZJWCwgJ21lcmdlZCwgYnV0IGNvdWxkIG5vdCBjb21iaW5lIHRoZSBzdW1tYXJpZXMnLCBlKTtcbiAgICB9XG4gICAgcmV0dXJuIHsgc3Vydml2b3I6IHN1cnZpdm9yLnBhdGgsIHJlbW92ZWQ6IGxvc2VyLnBhdGgsIGxpbmtzVXBkYXRlZDogdXBkYXRlZCB9O1xuICB9XG5cbiAgLyoqIFJlbWVtYmVycyBpbiBib3RoIG5vdGVzIChgTWVyZ2UtS2VwdGApIHRoYXQgdGhleSBhcmUgZGlmZmVyZW50IG1lZXRpbmdzLCBzbyB0aGV5IGFyZSBub3Qgb2ZmZXJlZCBhZ2Fpbi4gKi9cbiAgYXN5bmMga2VlcFNlcGFyYXRlKHBhdGhBOiBzdHJpbmcsIHBhdGhCOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBmYSA9IHRoaXMucmVxdWlyZUZpbGUocGF0aEEpO1xuICAgIGNvbnN0IGZiID0gdGhpcy5yZXF1aXJlRmlsZShwYXRoQik7XG4gICAgY29uc3QgcmVtZW1iZXIgPSBhc3luYyAoZmlsZTogVEZpbGUsIG90aGVyOiBURmlsZSkgPT4ge1xuICAgICAgY29uc3QgbGluayA9IGBbWyR7dGhpcy5hcHAubWV0YWRhdGFDYWNoZS5maWxlVG9MaW5rdGV4dChvdGhlciwgZmlsZS5wYXRoLCB0cnVlKX1dXWA7XG4gICAgICBhd2FpdCB0aGlzLmFwcC5maWxlTWFuYWdlci5wcm9jZXNzRnJvbnRNYXR0ZXIoZmlsZSwgKGZtOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikgPT4ge1xuICAgICAgICBjb25zdCBjdXIgPSBmbVsnTWVyZ2UtS2VwdCddO1xuICAgICAgICBjb25zdCBsaXN0ID0gQXJyYXkuaXNBcnJheShjdXIpID8gWy4uLmN1cl0gOiBjdXIgPyBbY3VyXSA6IFtdO1xuICAgICAgICBpZiAoIWxpc3Quc29tZSgodikgPT4gbGlua1RhcmdldChTdHJpbmcodikpID09PSBsaW5rVGFyZ2V0KGxpbmspIHx8IGxpbmtUYXJnZXQoU3RyaW5nKHYpKSA9PT0gb3RoZXIuYmFzZW5hbWUudG9Mb3dlckNhc2UoKSkpIGxpc3QucHVzaChsaW5rKTtcbiAgICAgICAgZm1bJ01lcmdlLUtlcHQnXSA9IGxpc3Q7XG4gICAgICB9KTtcbiAgICB9O1xuICAgIGF3YWl0IHJlbWVtYmVyKGZhLCBmYik7XG4gICAgYXdhaXQgcmVtZW1iZXIoZmIsIGZhKTtcbiAgfVxuXG4gIC8qKlxuICAgKiBXcml0ZXMgdGhlIGNvbWJpbmVkIHN1bW1hcnkgYmxvY2sgb2YgYSBub3RlIHdpdGggdHdvIG9yIG1vcmUgZmlsbGVkIHNvdXJjZSBibG9ja3MsIGFuZCBpdHMgYFN1bW1hcnktU291cmNlc2AgYW5kXG4gICAqIGBTdW1tYXJ5LUhhc2hgIHByb3BlcnRpZXMuIFdpdGggYGZvcmNlOiBmYWxzZWAgaXQgZG9lcyBub3RoaW5nIHdoaWxlIHRoZSBzb3VyY2VzIGFyZSB1bmNoYW5nZWQuXG4gICAqL1xuICBhc3luYyBzdW1tYXJpemUocGF0aDogc3RyaW5nLCBvOiB7IGZvcmNlPzogYm9vbGVhbiB9ID0ge30pOiBQcm9taXNlPFN1bW1hcml6ZVJlc3VsdD4ge1xuICAgIGNvbnN0IGZpbGUgPSB0aGlzLnJlcXVpcmVGaWxlKHBhdGgpO1xuICAgIGNvbnN0IHRleHQgPSBhd2FpdCB0aGlzLmFwcC52YXVsdC5yZWFkKGZpbGUpO1xuICAgIGNvbnN0IGJsb2NrcyA9IHNvdXJjZUJsb2Nrcyh0ZXh0LCB0aGlzLnNldHRpbmdzLnNvdXJjZXMpO1xuICAgIGNvbnN0IHNvdXJjZXMgPSBibG9ja3MubWFwKChiKSA9PiBiLm5hbWUpO1xuICAgIGlmIChibG9ja3MubGVuZ3RoIDwgMikgcmV0dXJuIHsgcGF0aCwgd3JpdHRlbjogZmFsc2UsIHJlYXNvbjogJ2Zld2VyIHRoYW4gdHdvIHNvdXJjZXMnLCBzb3VyY2VzIH07XG4gICAgY29uc3QgaGFzaCA9IHNvdXJjZUhhc2goYmxvY2tzKTtcbiAgICBjb25zdCBoYXNTdW1tYXJ5ID0gZmluZEJsb2NrcyhzcGxpdEZyb250bWF0dGVyKHRleHQpLmJvZHkpLnNvbWUoKGIpID0+IGIubmFtZSA9PT0gU1VNTUFSWSk7XG4gICAgY29uc3Qgc2F2ZWQgPSB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlKT8uZnJvbnRtYXR0ZXI/LlsnU3VtbWFyeS1IYXNoJ107XG4gICAgaWYgKG8uZm9yY2UgPT09IGZhbHNlICYmIGhhc1N1bW1hcnkgJiYgKHNhdmVkID09PSBoYXNoIHx8IHRoaXMud3JpdHRlbi5nZXQocGF0aCkgPT09IGhhc2gpKSByZXR1cm4geyBwYXRoLCB3cml0dGVuOiBmYWxzZSwgcmVhc29uOiAndW5jaGFuZ2VkJywgc291cmNlcyB9O1xuICAgIGlmICh0aGlzLnJ1bm5pbmcuaGFzKHBhdGgpKSByZXR1cm4geyBwYXRoLCB3cml0dGVuOiBmYWxzZSwgcmVhc29uOiAndW5jaGFuZ2VkJywgc291cmNlcyB9O1xuICAgIHRoaXMucnVubmluZy5hZGQocGF0aCk7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHsgc3VtbWFyeSwgYnkgfSA9IGF3YWl0IHRoaXMuZ2VuZXJhdGUoYmxvY2tzKTtcbiAgICAgIHRoaXMud3JpdHRlbi5zZXQocGF0aCwgaGFzaCk7XG4gICAgICBhd2FpdCB0aGlzLmFwcC52YXVsdC5wcm9jZXNzKGZpbGUsIChjdXIpID0+IHdyaXRlU3VtbWFyeShjdXIsIHN1bW1hcnlDb250ZW50KHN1bW1hcnksIGJsb2NrcykpKTtcbiAgICAgIGF3YWl0IHRoaXMuYXBwLmZpbGVNYW5hZ2VyLnByb2Nlc3NGcm9udE1hdHRlcihmaWxlLCAoZm06IFJlY29yZDxzdHJpbmcsIHVua25vd24+KSA9PiB7XG4gICAgICAgIGZtWydTdW1tYXJ5LVNvdXJjZXMnXSA9IHNvdXJjZXM7XG4gICAgICAgIGZtWydTdW1tYXJ5LUhhc2gnXSA9IGhhc2g7XG4gICAgICB9KTtcbiAgICAgIHJldHVybiB7IHBhdGgsIHdyaXR0ZW46IHRydWUsIHJlYXNvbjogYnksIHNvdXJjZXMgfTtcbiAgICB9IGZpbmFsbHkge1xuICAgICAgdGhpcy5ydW5uaW5nLmRlbGV0ZShwYXRoKTtcbiAgICB9XG4gIH1cblxuICAvLyAtLS0tIEV2ZXJ5dGhpbmcgZWxzZS4gLS0tLVxuXG4gIGlzTWVldGluZ0ZpbGUoZmlsZTogVEZpbGUpOiBib29sZWFuIHtcbiAgICByZXR1cm4gZmlsZS5leHRlbnNpb24gPT09ICdtZCcgJiYgaXNNZWV0aW5nKGZpbGUucGF0aCwgdGhpcy5hcHAubWV0YWRhdGFDYWNoZS5nZXRGaWxlQ2FjaGUoZmlsZSk/LmZyb250bWF0dGVyLCB0aGlzLnNldHRpbmdzKTtcbiAgfVxuXG4gIHByaXZhdGUgdG9Ob3RlKGZpbGU6IFRGaWxlKTogTWVldGluZ05vdGUge1xuICAgIHJldHVybiB0b01lZXRpbmdOb3RlKGZpbGUucGF0aCwgdGhpcy5hcHAubWV0YWRhdGFDYWNoZS5nZXRGaWxlQ2FjaGUoZmlsZSk/LmZyb250bWF0dGVyLCBmaWxlLnN0YXQuY3RpbWUsIHRoaXMuc2V0dGluZ3MpO1xuICB9XG5cbiAgbWVldGluZ05vdGVzKCk6IE1lZXRpbmdOb3RlW10ge1xuICAgIHJldHVybiB0aGlzLmFwcC52YXVsdC5nZXRNYXJrZG93bkZpbGVzKCkuZmlsdGVyKChmKSA9PiB0aGlzLmlzTWVldGluZ0ZpbGUoZikpLm1hcCgoZikgPT4gdGhpcy50b05vdGUoZikpO1xuICB9XG5cbiAgcHJpdmF0ZSByZXF1aXJlRmlsZShwYXRoOiBzdHJpbmcpOiBURmlsZSB7XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEZpbGVCeVBhdGgocGF0aCk7XG4gICAgaWYgKCFmaWxlIHx8IGZpbGUuZXh0ZW5zaW9uICE9PSAnbWQnKSB0aHJvdyBuZXcgRXJyb3IoYE5vIG5vdGUgYXQgJHtwYXRofS5gKTtcbiAgICByZXR1cm4gZmlsZTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgZ2VuZXJhdGUoYmxvY2tzOiBSZXR1cm5UeXBlPHR5cGVvZiBzb3VyY2VCbG9ja3M+KTogUHJvbWlzZTx7IHN1bW1hcnk6IHN0cmluZzsgYnk6ICdtb2RlbC1mcmVlJyB8ICdjb21tYW5kJyB9PiB7XG4gICAgaWYgKHRoaXMuc2V0dGluZ3MuZ2VuZXJhdG9yID09PSAnY29tbWFuZCcgJiYgUGxhdGZvcm0uaXNEZXNrdG9wQXBwICYmIHRoaXMuc2V0dGluZ3MuY29tbWFuZC50cmltKCkpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IGFkYXB0ZXIgPSB0aGlzLmFwcC52YXVsdC5hZGFwdGVyIGFzIHsgZ2V0QmFzZVBhdGg/OiAoKSA9PiBzdHJpbmcgfTtcbiAgICAgICAgY29uc3Qgb3V0ID0gYXdhaXQgcnVuQ29tbWFuZCh0aGlzLnNldHRpbmdzLmNvbW1hbmQsIGNvbW1hbmRQcm9tcHQoYmxvY2tzKSwgeyBjd2Q6IGFkYXB0ZXIuZ2V0QmFzZVBhdGg/LigpLCB0aW1lb3V0TXM6IENPTU1BTkRfVElNRU9VVF9NUyB9KTtcbiAgICAgICAgcmV0dXJuIHsgc3VtbWFyeTogY2xlYW5Db21tYW5kT3V0cHV0KG91dCksIGJ5OiAnY29tbWFuZCcgfTtcbiAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgY29uc29sZS53YXJuKFBSRUZJWCwgYHRoZSBzdW1tYXJ5IGNvbW1hbmQgZmFpbGVkICgke2Vycm9yVGV4dChlKX0pOyB1c2VkIHRoZSBtb2RlbC1mcmVlIHN1bW1hcnkgaW5zdGVhZGApO1xuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4geyBzdW1tYXJ5OiBtb2RlbEZyZWVTdW1tYXJ5KGJsb2NrcyksIGJ5OiAnbW9kZWwtZnJlZScgfTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5SZXZpZXcoc2lkZWJhcjogYm9vbGVhbik6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHdzID0gdGhpcy5hcHAud29ya3NwYWNlO1xuICAgIGNvbnN0IG9wZW4gPSB3cy5nZXRMZWF2ZXNPZlR5cGUoVklFV19UWVBFKVswXTtcbiAgICBjb25zdCBsZWFmID0gb3BlbiA/PyAoc2lkZWJhciA/IHdzLmdldFJpZ2h0TGVhZihmYWxzZSkgOiB3cy5nZXRMZWFmKCd0YWInKSk7XG4gICAgaWYgKCFsZWFmKSByZXR1cm47XG4gICAgaWYgKCFvcGVuKSBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfVFlQRSwgc3RhdGU6IHt9LCBhY3RpdmU6IHRydWUgfSk7XG4gICAgd3MucmV2ZWFsTGVhZihsZWFmKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgc3VtbWFyaXplQ29tbWFuZChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgciA9IGF3YWl0IHRoaXMuc3VtbWFyaXplKHBhdGgpO1xuICAgICAgaWYgKHIud3JpdHRlbikgbm90aWZ5KGBDb21iaW5lZCAke3Iuc291cmNlcy5sZW5ndGh9IHN1bW1hcmllcyR7ci5yZWFzb24gPT09ICdjb21tYW5kJyA/ICcgd2l0aCB0aGUgc3VtbWFyeSBjb21tYW5kJyA6ICcnfS5gLCAnc3VjY2VzcycpO1xuICAgICAgZWxzZSBub3RpZnkoci5zb3VyY2VzLmxlbmd0aCA/ICdUaGlzIG5vdGUgaGFzIG9ubHkgb25lIGZpbGxlZCBzdW1tYXJ5OyB0aGVyZSBpcyBub3RoaW5nIHRvIGNvbWJpbmUuJyA6ICdUaGlzIG5vdGUgaGFzIG5vIGZpbGxlZCBzdW1tYXJpZXMgdG8gY29tYmluZS4nKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBub3RpZnkoYENvdWxkIG5vdCBjb21iaW5lIHRoZSBzdW1tYXJpZXM6ICR7ZXJyb3JUZXh0KGUpfWAsICdlcnJvcicpO1xuICAgIH1cbiAgfVxuXG4gIC8qKiBDb3VudHMgdGhlIG5vdGVzIHdob3NlIHN1bW1hcnkgaXMgbWlzc2luZyBvciBvdXQgb2YgZGF0ZSwgYXNrcywgdGhlbiBjb21iaW5lcyB0aGVtIHdpdGggYSBwcm9ncmVzcyBub3RpY2UuICovXG4gIGFzeW5jIHN1bW1hcml6ZUFsbCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCB0b2RvOiBzdHJpbmdbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgZmlsZSBvZiB0aGlzLmFwcC52YXVsdC5nZXRNYXJrZG93bkZpbGVzKCkpIHtcbiAgICAgIGlmICghdGhpcy5pc01lZXRpbmdGaWxlKGZpbGUpKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHRleHQgPSBhd2FpdCB0aGlzLmFwcC52YXVsdC5jYWNoZWRSZWFkKGZpbGUpO1xuICAgICAgY29uc3QgYmxvY2tzID0gc291cmNlQmxvY2tzKHRleHQsIHRoaXMuc2V0dGluZ3Muc291cmNlcyk7XG4gICAgICBpZiAoYmxvY2tzLmxlbmd0aCA8IDIpIGNvbnRpbnVlO1xuICAgICAgY29uc3Qgc2F2ZWQgPSB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlKT8uZnJvbnRtYXR0ZXI/LlsnU3VtbWFyeS1IYXNoJ107XG4gICAgICBjb25zdCBoYXNTdW1tYXJ5ID0gZmluZEJsb2Nrcyh0ZXh0KS5zb21lKChiKSA9PiBiLm5hbWUgPT09IFNVTU1BUlkpO1xuICAgICAgaWYgKCFoYXNTdW1tYXJ5IHx8IHNhdmVkICE9PSBzb3VyY2VIYXNoKGJsb2NrcykpIHRvZG8ucHVzaChmaWxlLnBhdGgpO1xuICAgIH1cbiAgICBpZiAoIXRvZG8ubGVuZ3RoKSB7XG4gICAgICBub3RpZnkoJ0V2ZXJ5IG1lZXRpbmcgbm90ZSB3aXRoIHR3byBvciBtb3JlIHN1bW1hcmllcyBhbHJlYWR5IGhhcyBhbiB1cC10by1kYXRlIGNvbWJpbmVkIHN1bW1hcnkuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IG4gPSB0b2RvLmxlbmd0aDtcbiAgICBjb25zdCBvayA9IGF3YWl0IGNvbmZpcm0odGhpcy5hcHAsIHtcbiAgICAgIHRpdGxlOiAnQ29tYmluZSBzdW1tYXJpZXMnLFxuICAgICAgbWVzc2FnZTogYENvbWJpbmUgdGhlIHN1bW1hcmllcyBpbiAke259IG1lZXRpbmcgbm90ZSR7biA9PT0gMSA/ICcnIDogJ3MnfT8gRWFjaCBnZXRzIGEgU3VtbWFyeSBibG9jayBhbmQgdHdvIHByb3BlcnRpZXM7IG5vdGhpbmcgZWxzZSBpbiB0aGUgbm90ZXMgY2hhbmdlcy5gLFxuICAgICAgYWN0aW9uOiAnQ29tYmluZSBzdW1tYXJpZXMnLFxuICAgIH0pO1xuICAgIGlmICghb2spIHJldHVybjtcbiAgICBjb25zdCBwcm9ncmVzcyA9IG5vdGlmeShgQ29tYmluaW5nIHN1bW1hcmllczogMCBvZiAke259YCwgJ2luZm8nLCAwKTtcbiAgICBsZXQgZG9uZSA9IDA7XG4gICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgcGF0aCBvZiB0b2RvKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCB0aGlzLnN1bW1hcml6ZShwYXRoKTtcbiAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgZmFpbGVkLnB1c2gocGF0aCk7XG4gICAgICAgIGNvbnNvbGUud2FybihQUkVGSVgsIGBjb3VsZCBub3QgY29tYmluZSB0aGUgc3VtbWFyaWVzIGluICR7cGF0aH1gLCBlKTtcbiAgICAgIH1cbiAgICAgIHByb2dyZXNzLnNldFRleHQoYENvbWJpbmluZyBzdW1tYXJpZXM6ICR7Kytkb25lfSBvZiAke259YCk7XG4gICAgfVxuICAgIHByb2dyZXNzLmhpZGUoKTtcbiAgICBpZiAoZmFpbGVkLmxlbmd0aCkgbm90aWZ5KGBDb21iaW5lZCBzdW1tYXJpZXMgaW4gJHtuIC0gZmFpbGVkLmxlbmd0aH0gb2YgJHtufSBub3Rlcy4gJHtmYWlsZWQubGVuZ3RofSBmYWlsZWQ7IHNlZSB0aGUgY29uc29sZS5gLCAnZXJyb3InKTtcbiAgICBlbHNlIG5vdGlmeShgQ29tYmluZWQgc3VtbWFyaWVzIGluICR7bn0gbm90ZSR7biA9PT0gMSA/ICcnIDogJ3MnfS5gLCAnc3VjY2VzcycpO1xuICB9XG5cbiAgLyoqIEFmdGVyIGEgbWVldGluZyBub3RlIGNoYW5nZXMsIGNvbWJpbmUgaXRzIHN1bW1hcmllcyBhZ2FpbiBvbmNlIHRoZSB3cml0ZXMgaGF2ZSBzZXR0bGVkLCBpZiBpdHMgc291cmNlcyBjaGFuZ2VkLiAqL1xuICBwcml2YXRlIHNjaGVkdWxlU3VtbWFyeShmaWxlOiB1bmtub3duKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnNldHRpbmdzLmF1dG9Pbk1vZGlmeSB8fCAhKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkgfHwgZmlsZS5leHRlbnNpb24gIT09ICdtZCcpIHJldHVybjtcbiAgICBjb25zdCBwYXRoID0gZmlsZS5wYXRoO1xuICAgIGNsZWFyVGltZW91dCh0aGlzLnRpbWVycy5nZXQocGF0aCkpO1xuICAgIHRoaXMudGltZXJzLnNldChcbiAgICAgIHBhdGgsXG4gICAgICBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgICAgdGhpcy50aW1lcnMuZGVsZXRlKHBhdGgpO1xuICAgICAgICBjb25zdCBub3cgPSB0aGlzLmFwcC52YXVsdC5nZXRGaWxlQnlQYXRoKHBhdGgpO1xuICAgICAgICBpZiAoIW5vdyB8fCAhdGhpcy5pc01lZXRpbmdGaWxlKG5vdykgfHwgdGhpcy5ydW5uaW5nLmhhcyhwYXRoKSkgcmV0dXJuO1xuICAgICAgICB0aGlzLnN1bW1hcml6ZShwYXRoLCB7IGZvcmNlOiBmYWxzZSB9KS5jYXRjaCgoZSkgPT4gY29uc29sZS53YXJuKFBSRUZJWCwgYGNvdWxkIG5vdCBjb21iaW5lIHRoZSBzdW1tYXJpZXMgaW4gJHtwYXRofWAsIGUpKTtcbiAgICAgIH0sIEFVVE9fREVMQVlfTVMpLFxuICAgICk7XG4gIH1cblxuICAvKiogUmVhZGluZyB2aWV3OiBzb3VyY2Ugc2VjdGlvbnMgc3RhcnQgY29sbGFwc2VkIHVuZGVyIHRoZWlyIGhlYWRpbmcsIGluIG5vdGVzIHdpdGggYSBjb21iaW5lZCBzdW1tYXJ5LiAqL1xuICBwcml2YXRlIGZvbGRTb3VyY2VzKGVsOiBIVE1MRWxlbWVudCwgY3R4OiBNYXJrZG93blBvc3RQcm9jZXNzb3JDb250ZXh0KTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnNldHRpbmdzLmZvbGRTb3VyY2VzKSByZXR1cm47XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEZpbGVCeVBhdGgoY3R4LnNvdXJjZVBhdGgpO1xuICAgIGlmICghZmlsZSB8fCAhdGhpcy5pc01lZXRpbmdGaWxlKGZpbGUpKSByZXR1cm47XG4gICAgY29uc3QgaW5mbyA9IGN0eC5nZXRTZWN0aW9uSW5mbyhlbCk7XG4gICAgaWYgKCFpbmZvIHx8ICFmaW5kQmxvY2tzKGluZm8udGV4dCkuc29tZSgoYikgPT4gYi5uYW1lID09PSBTVU1NQVJZKSkgcmV0dXJuO1xuICAgIGZvciAoY29uc3QgciBvZiBzb3VyY2VSYW5nZXMoaW5mby50ZXh0LCB0aGlzLnNldHRpbmdzLnNvdXJjZXMpKSB7XG4gICAgICBpZiAoaW5mby5saW5lU3RhcnQgPT09IHIuaGVhZGluZykge1xuICAgICAgICBlbC5hZGRDbGFzcygnbWVldGluZy1tZXJnZS1zb3VyY2UtaGVhZGluZycpO1xuICAgICAgICBlbC5zZXRBdHRyKCd0aXRsZScsICdTaG93IG9yIGhpZGUgdGhlIHNvdXJjZSBzdW1tYXJpZXMnKTtcbiAgICAgICAgZWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgICAgY29uc3QgdmlldyA9IGVsLmNsb3Nlc3QoJy5tYXJrZG93bi1wcmV2aWV3LXZpZXcnKTtcbiAgICAgICAgICB2aWV3Py50b2dnbGVDbGFzcygnbWVldGluZy1tZXJnZS1zb3VyY2VzLW9wZW4nLCAhdmlldy5oYXNDbGFzcygnbWVldGluZy1tZXJnZS1zb3VyY2VzLW9wZW4nKSk7XG4gICAgICAgIH0pO1xuICAgICAgfSBlbHNlIGlmIChpbmZvLmxpbmVTdGFydCA+IHIuaGVhZGluZyAmJiBpbmZvLmxpbmVTdGFydCA8PSByLnRvKSBlbC5hZGRDbGFzcygnbWVldGluZy1tZXJnZS1zb3VyY2UtYm9keScpO1xuICAgIH1cbiAgfVxufVxuIiwgIi8vIFJ1bm5pbmcgdGhlIHN1bW1hcnkgY29tbWFuZDogYSBzaGVsbCBjb21tYW5kIHRoYXQgcmVhZHMgdGhlIHByb21wdCBvbiBzdGRpbiBhbmQgd3JpdGVzIHRoZSBzdW1tYXJ5IHRvIHN0ZG91dC5cbi8vIE5vZGUgb25seSAoZGVza3RvcCk7IG5vIG9ic2lkaWFuIGltcG9ydCwgc28gaXQgaXMgdGVzdGVkIHdpdGggcmVhbCBwcm9jZXNzZXMuXG5pbXBvcnQgdHlwZSB7IENoaWxkUHJvY2VzcyB9IGZyb20gJ25vZGU6Y2hpbGRfcHJvY2Vzcyc7XG5cbmV4cG9ydCBjb25zdCBDT01NQU5EX1RJTUVPVVRfTVMgPSAxMjBfMDAwO1xuXG4vKipcbiAqIFJ1bnMgYGNvbW1hbmRgIGluIHRoZSB1c2VyJ3MgbG9naW4gc2hlbGwgKHNvIGEgdG9vbCBpbnN0YWxsZWQgaW4gdGhlaXIgcHJvZmlsZSdzIFBBVEggaXMgZm91bmQpLCB3cml0ZXMgYGlucHV0YCB0b1xuICogaXRzIHN0ZGluIGFuZCByZXNvbHZlcyB0byBpdHMgc3Rkb3V0LiBSZWplY3RzIHdoZW4gaXQgY2Fubm90IHN0YXJ0LCBleGl0cyB3aXRoIGFuIGVycm9yIG9yIHJ1bnMgcGFzdCBgdGltZW91dE1zYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJ1bkNvbW1hbmQoY29tbWFuZDogc3RyaW5nLCBpbnB1dDogc3RyaW5nLCBvOiB7IGN3ZD86IHN0cmluZzsgdGltZW91dE1zPzogbnVtYmVyIH0gPSB7fSk6IFByb21pc2U8c3RyaW5nPiB7XG4gIGNvbnN0IGNwID0gcmVxdWlyZSgnbm9kZTpjaGlsZF9wcm9jZXNzJykgYXMgdHlwZW9mIGltcG9ydCgnbm9kZTpjaGlsZF9wcm9jZXNzJyk7XG4gIGNvbnN0IHdpbiA9IHByb2Nlc3MucGxhdGZvcm0gPT09ICd3aW4zMic7XG4gIGNvbnN0IHNoZWxsID0gd2luID8gcHJvY2Vzcy5lbnYuQ29tU3BlYyB8fCAnY21kLmV4ZScgOiBwcm9jZXNzLmVudi5TSEVMTCB8fCAnL2Jpbi9zaCc7XG4gIGNvbnN0IGFyZ3MgPSB3aW4gPyBbJy9kJywgJy9zJywgJy9jJywgY29tbWFuZF0gOiBbJy1sYycsIGNvbW1hbmRdO1xuICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBjaGlsZDogQ2hpbGRQcm9jZXNzO1xuICAgIHRyeSB7XG4gICAgICBjaGlsZCA9IGNwLnNwYXduKHNoZWxsLCBhcmdzLCB7IGN3ZDogby5jd2QsIGVudjogcHJvY2Vzcy5lbnYsIHN0ZGlvOiBbJ3BpcGUnLCAncGlwZScsICdwaXBlJ10gfSk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgcmVqZWN0KGUpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBsZXQgb3V0ID0gJyc7XG4gICAgbGV0IGVyciA9ICcnO1xuICAgIGxldCBkb25lID0gZmFsc2U7XG4gICAgY29uc3QgZmluaXNoID0gKGU6IEVycm9yIHwgbnVsbCkgPT4ge1xuICAgICAgaWYgKGRvbmUpIHJldHVybjtcbiAgICAgIGRvbmUgPSB0cnVlO1xuICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgIGlmIChlKSByZWplY3QoZSk7XG4gICAgICBlbHNlIHJlc29sdmUob3V0KTtcbiAgICB9O1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBjaGlsZC5raWxsKCdTSUdURVJNJyk7XG4gICAgICBmaW5pc2gobmV3IEVycm9yKGB0aW1lZCBvdXQgYWZ0ZXIgJHtNYXRoLnJvdW5kKChvLnRpbWVvdXRNcyA/PyBDT01NQU5EX1RJTUVPVVRfTVMpIC8gMTAwMCl9IHNgKSk7XG4gICAgfSwgby50aW1lb3V0TXMgPz8gQ09NTUFORF9USU1FT1VUX01TKTtcbiAgICBjaGlsZC5zdGRvdXQ/Lm9uKCdkYXRhJywgKGQpID0+IChvdXQgKz0gU3RyaW5nKGQpKSk7XG4gICAgY2hpbGQuc3RkZXJyPy5vbignZGF0YScsIChkKSA9PiAoZXJyICs9IFN0cmluZyhkKSkpO1xuICAgIGNoaWxkLm9uKCdlcnJvcicsIChlKSA9PiBmaW5pc2goZSkpO1xuICAgIGNoaWxkLm9uKCdjbG9zZScsIChjb2RlKSA9PiBmaW5pc2goY29kZSA9PT0gMCA/IG51bGwgOiBuZXcgRXJyb3IoYGV4aXRlZCB3aXRoIGNvZGUgJHtjb2RlfSR7ZXJyLnRyaW0oKSA/IGA6ICR7ZXJyLnRyaW0oKS5zbGljZSgwLCAzMDApfWAgOiAnJ31gKSkpO1xuICAgIC8vIEEgY29tbWFuZCB0aGF0IGV4aXRzIHdpdGhvdXQgcmVhZGluZyBpdHMgaW5wdXQgY2xvc2VzIHRoZSBwaXBlOyB0aGF0IGlzIGl0cyBleGl0IGNvZGUncyBidXNpbmVzcywgbm90IGFuIGVycm9yIGhlcmUuXG4gICAgY2hpbGQuc3RkaW4/Lm9uKCdlcnJvcicsICgpID0+IHVuZGVmaW5lZCk7XG4gICAgY2hpbGQuc3RkaW4/LmVuZChpbnB1dCk7XG4gIH0pO1xufVxuIiwgIi8vIFJlYWRpbmcgYSBtZWV0aW5nIG5vdGUncyB0ZXh0OiBmcm9udG1hdHRlciwgbWFya2VyIGJsb2NrcyAoYDwhLS0gQkVHSU4gWCAtLT5gIC4uLiBgPCEtLSBFTkQgWCAtLT5gKSBhbmQgc2VjdGlvbnMuXG4vLyBUZXh0LW9ubHkgaGVscGVycyBzaGFyZWQgYnkgbWVyZ2UudHMgYW5kIHN1bW1hcnkudHMuXG5cbmV4cG9ydCBpbnRlcmZhY2UgU3BsaXQge1xuICAvKiogVGhlIGZyb250bWF0dGVyIHdpdGggaXRzIGAtLS1gIGZlbmNlcyBhbmQgdGhlIGxpbmUgYnJlYWsgYWZ0ZXIgdGhlbSwgb3IgJycuICovXG4gIGZyb250bWF0dGVyOiBzdHJpbmc7XG4gIGJvZHk6IHN0cmluZztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHNwbGl0RnJvbnRtYXR0ZXIodGV4dDogc3RyaW5nKTogU3BsaXQge1xuICBjb25zdCBtID0gL14tLS1cXHI/XFxuW1xcc1xcU10qP1xccj9cXG4tLS1bIFxcdF0qKD86XFxyP1xcbnwkKS8uZXhlYyh0ZXh0KTtcbiAgcmV0dXJuIG0gPyB7IGZyb250bWF0dGVyOiBtWzBdLCBib2R5OiB0ZXh0LnNsaWNlKG1bMF0ubGVuZ3RoKSB9IDogeyBmcm9udG1hdHRlcjogJycsIGJvZHk6IHRleHQgfTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBCbG9jayB7XG4gIC8qKiBUaGUgbWFya2VyIG5hbWUsIHVwcGVyIGNhc2Ugd29yZHM6IGBMT0NBTCBTVU1NQVJZYCBpbiBgPCEtLSBCRUdJTiBMT0NBTCBTVU1NQVJZIChkbyBub3QgZWRpdCkgLS0+YC4gKi9cbiAgbmFtZTogc3RyaW5nO1xuICAvKiogT2Zmc2V0cyBpbnRvIHRoZSB0ZXh0OiB0aGUgQkVHSU4gbWFya2VyJ3Mgc3RhcnQsIHRoZSBFTkQgbWFya2VyJ3MgZW5kLCBhbmQgdGhlIGlubmVyIGNvbnRlbnQgYmV0d2VlbiB0aGVtLiAqL1xuICBzdGFydDogbnVtYmVyO1xuICBlbmQ6IG51bWJlcjtcbiAgaW5uZXJTdGFydDogbnVtYmVyO1xuICBpbm5lckVuZDogbnVtYmVyO1xuICBpbm5lcjogc3RyaW5nO1xufVxuXG5jb25zdCBCRUdJTiA9IC88IS0tWyBcXHRdKkJFR0lOWyBcXHRdKyhbQS1aMC05XVtBLVowLTlfXSooPzpbIC1dW0EtWjAtOV9dKykqKVxcYlteXFxuXSo/LS0+L2c7XG5cbi8qKiBUaGUgbWFya2VyIGJsb2NrcyBpbiBgdGV4dGAsIGluIG9yZGVyLiBBIEJFR0lOIHdpdGhvdXQgaXRzIEVORCBpcyBub3QgYSBibG9jay4gQmxvY2tzIGRvIG5vdCBuZXN0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGZpbmRCbG9ja3ModGV4dDogc3RyaW5nKTogQmxvY2tbXSB7XG4gIGNvbnN0IG91dDogQmxvY2tbXSA9IFtdO1xuICBCRUdJTi5sYXN0SW5kZXggPSAwO1xuICBsZXQgbTogUmVnRXhwRXhlY0FycmF5IHwgbnVsbDtcbiAgd2hpbGUgKChtID0gQkVHSU4uZXhlYyh0ZXh0KSkpIHtcbiAgICBjb25zdCBuYW1lID0gbVsxXTtcbiAgICBjb25zdCBlbmQgPSBuZXcgUmVnRXhwKGA8IS0tWyBcXFxcdF0qRU5EWyBcXFxcdF0rJHtuYW1lLnJlcGxhY2UoL1suKis/XiR7fSgpfFtcXF1cXFxcXS9nLCAnXFxcXCQmJyl9WyBcXFxcdF0qLS0+YCwgJ2cnKTtcbiAgICBlbmQubGFzdEluZGV4ID0gbS5pbmRleCArIG1bMF0ubGVuZ3RoO1xuICAgIGNvbnN0IGUgPSBlbmQuZXhlYyh0ZXh0KTtcbiAgICBpZiAoIWUpIGNvbnRpbnVlO1xuICAgIG91dC5wdXNoKHsgbmFtZSwgc3RhcnQ6IG0uaW5kZXgsIGVuZDogZS5pbmRleCArIGVbMF0ubGVuZ3RoLCBpbm5lclN0YXJ0OiBtLmluZGV4ICsgbVswXS5sZW5ndGgsIGlubmVyRW5kOiBlLmluZGV4LCBpbm5lcjogdGV4dC5zbGljZShtLmluZGV4ICsgbVswXS5sZW5ndGgsIGUuaW5kZXgpIH0pO1xuICAgIEJFR0lOLmxhc3RJbmRleCA9IGUuaW5kZXggKyBlWzBdLmxlbmd0aDtcbiAgfVxuICByZXR1cm4gb3V0O1xufVxuXG5leHBvcnQgY29uc3QgaXNFbXB0eUJsb2NrID0gKGI6IEJsb2NrKTogYm9vbGVhbiA9PiAhYi5pbm5lci50cmltKCk7XG5cbi8qKiBSZXBsYWNlcyBvbmx5IHRoZSBpbm5lciBjb250ZW50IG9mIGBibG9ja2AgKGZvdW5kIGluIGB0ZXh0YCksIGtlZXBpbmcgYm90aCBtYXJrZXJzIGFzIHRoZXkgYXJlLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlcGxhY2VJbm5lcih0ZXh0OiBzdHJpbmcsIGJsb2NrOiBCbG9jaywgaW5uZXI6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGJvZHkgPSBpbm5lci50cmltKCkgPyBgXFxuJHtpbm5lci5yZXBsYWNlKC9eXFxuK3xcXHMrJC9nLCAnJyl9XFxuYCA6ICdcXG4nO1xuICByZXR1cm4gdGV4dC5zbGljZSgwLCBibG9jay5pbm5lclN0YXJ0KSArIGJvZHkgKyB0ZXh0LnNsaWNlKGJsb2NrLmlubmVyRW5kKTtcbn1cblxuLyoqIFRleHQgdGhlIHVzZXIgY2FuIHJlYWQgaW4gYSBibG9jayB3aXRob3V0IGl0IGVuZGluZyB0aGUgYmxvY2sgb3Igb3BlbmluZyBhIGNvbW1lbnQ6IGA8IS0tYCBhbmQgYC0tPmAgZXNjYXBlZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBlc2NhcGVNYXJrZXJzKHRleHQ6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiB0ZXh0LnJlcGxhY2UoLzwhLS0vZywgJyZsdDshLS0nKS5yZXBsYWNlKC8tLSE/Pi9nLCAnLS0mZ3Q7Jyk7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2VjdGlvbiB7XG4gIC8qKiBUaGUgaGVhZGluZyBsaW5lIGFzIHdyaXR0ZW4sIGxpbmUgYnJlYWsgaW5jbHVkZWQgKGAjIyMgQWdlbmRhXFxuYCksIG9yIG51bGwgZm9yIHRoZSB0ZXh0IGJlZm9yZSB0aGUgZmlyc3QgaGVhZGluZy4gKi9cbiAgaGVhZGluZzogc3RyaW5nIHwgbnVsbDtcbiAgLyoqIEV2ZXJ5dGhpbmcgYWZ0ZXIgdGhlIGhlYWRpbmcgbGluZSB1cCB0byB0aGUgbmV4dCBzZWN0aW9uLiAqL1xuICBjb250ZW50OiBzdHJpbmc7XG59XG5cbi8qKlxuICogVGhlIGJvZHkgY3V0IGF0IGl0cyBsZXZlbCAyIGFuZCAzIGhlYWRpbmdzLiBIZWFkaW5ncyBpbnNpZGUgbWFya2VyIGJsb2NrcyBhbmQgY29kZSBmZW5jZXMgZG8gbm90IGN1dCBpdCwgc28gYSBzb3VyY2VcbiAqIGJsb2NrJ3Mgb3duIGAjIyBLZXkgT3V0Y29tZXNgIHN0YXlzIGluIGl0cyBzZWN0aW9uLiBgam9pblNlY3Rpb25zYCBnaXZlcyB0aGUgYm9keSBiYWNrIHVuY2hhbmdlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNwbGl0U2VjdGlvbnMoYm9keTogc3RyaW5nKTogU2VjdGlvbltdIHtcbiAgY29uc3QgYmxvY2tzID0gZmluZEJsb2Nrcyhib2R5KTtcbiAgY29uc3QgaW5CbG9jayA9IChhdDogbnVtYmVyKSA9PiBibG9ja3Muc29tZSgoYikgPT4gYXQgPiBiLnN0YXJ0ICYmIGF0IDwgYi5lbmQpO1xuICBjb25zdCBzZWN0aW9uczogU2VjdGlvbltdID0gW3sgaGVhZGluZzogbnVsbCwgY29udGVudDogJycgfV07XG4gIGxldCBmZW5jZTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBhdCA9IDA7XG4gIGZvciAoY29uc3QgbGluZSBvZiBib2R5LnNwbGl0KC8oPzw9XFxuKS8pKSB7XG4gICAgY29uc3QgYmFyZSA9IGxpbmUucmVwbGFjZSgvXFxyP1xcbiQvLCAnJyk7XG4gICAgY29uc3QgZiA9IGluQmxvY2soYXQpID8gbnVsbCA6IC9eXFxzKihgYGArfH5+fispLy5leGVjKGJhcmUpO1xuICAgIGlmIChmKSBmZW5jZSA9IGZlbmNlID09PSBudWxsID8gZlsxXSA6IGJhcmUudHJpbSgpLnN0YXJ0c1dpdGgoZmVuY2UpID8gbnVsbCA6IGZlbmNlO1xuICAgIGlmIChmZW5jZSA9PT0gbnVsbCAmJiAhZiAmJiAhaW5CbG9jayhhdCkgJiYgL14jezIsM31bIFxcdF0rXFxTLy50ZXN0KGJhcmUpKSBzZWN0aW9ucy5wdXNoKHsgaGVhZGluZzogbGluZSwgY29udGVudDogJycgfSk7XG4gICAgZWxzZSBzZWN0aW9uc1tzZWN0aW9ucy5sZW5ndGggLSAxXS5jb250ZW50ICs9IGxpbmU7XG4gICAgYXQgKz0gbGluZS5sZW5ndGg7XG4gIH1cbiAgcmV0dXJuIHNlY3Rpb25zO1xufVxuXG5leHBvcnQgY29uc3Qgam9pblNlY3Rpb25zID0gKHNlY3Rpb25zOiBTZWN0aW9uW10pOiBzdHJpbmcgPT4gc2VjdGlvbnMubWFwKChzKSA9PiAocy5oZWFkaW5nID8/ICcnKSArIHMuY29udGVudCkuam9pbignJyk7XG5cbi8qKiBgIyMjIEZvbGxvdyB1cHM6YCBhbmQgYCMjIGZvbGxvdy11cHNgIGFyZSB0aGUgc2FtZSBoZWFkaW5nLiAqL1xuZXhwb3J0IGNvbnN0IGhlYWRpbmdLZXkgPSAoaGVhZGluZzogc3RyaW5nIHwgbnVsbCk6IHN0cmluZyA9PlxuICBoZWFkaW5nID09PSBudWxsID8gJycgOiBoZWFkaW5nLnRyaW0oKS5yZXBsYWNlKC9eIysvLCAnJykudG9Mb3dlckNhc2UoKS5yZXBsYWNlKC9bXmEtejAtOV0rL2csICcgJykudHJpbSgpO1xuIiwgIi8vIEZpbmRpbmcgbm90ZXMgd3JpdHRlbiB0d2ljZSBmb3IgdGhlIHNhbWUgbWVldGluZy4gUHVyZSBmdW5jdGlvbnMgb3ZlciBwbGFpbiBub3RlIHJlY29yZHMuXG5cbmV4cG9ydCBpbnRlcmZhY2UgTWVldGluZ05vdGUge1xuICBwYXRoOiBzdHJpbmc7XG4gIC8qKiBGaWxlIG5hbWUgd2l0aG91dCBgLm1kYC4gKi9cbiAgYmFzZW5hbWU6IHN0cmluZztcbiAgZXZlbnRJZDogc3RyaW5nO1xuICAvKiogWVlZWS1NTS1ERCwgb3IgJycuICovXG4gIGRhdGU6IHN0cmluZztcbiAgLyoqIEhIOk1NLCBvciAnJy4gKi9cbiAgc3RhcnQ6IHN0cmluZztcbiAgLyoqIFRoZSBmaWxlIG5hbWUgYW5kIGFueSBhbGlhc2VzOyB0aGUgYmVzdC1tYXRjaGluZyBwYWlyIG9mIHRpdGxlcyBjb3VudHMuICovXG4gIHRpdGxlczogc3RyaW5nW107XG4gIGF0dGVuZGVlczogc3RyaW5nW107XG4gIC8qKiBDcmVhdGVkIHRpbWUgaW4gbXMgKDAgd2hlbiB1bmtub3duKS4gKi9cbiAgY3RpbWU6IG51bWJlcjtcbiAgLyoqIGBQYXJ0LUtlcHQ6IHRydWVgIG9yIGEgYFBhcnQtT2ZgIGxpbms6IGFuIGludGVudGlvbmFsbHkgc2VwYXJhdGUgcGFydCBvZiBhIG1lZXRpbmcuICovXG4gIHBhcnQ6IGJvb2xlYW47XG4gIC8qKiBOb3RlcyB0aGUgdXNlciBjaG9zZSB0byBrZWVwIHNlcGFyYXRlIGZyb20gdGhpcyBvbmUgKGBNZXJnZS1LZXB0YCksIGFzIGxpbmsgdGFyZ2V0cy4gKi9cbiAga2VwdFdpdGg6IHN0cmluZ1tdO1xufVxuXG5leHBvcnQgdHlwZSBSZWFzb24gPSAnZXZlbnQtaWQnIHwgJ3RpbWUnIHwgJ3RpdGxlJztcblxuZXhwb3J0IGludGVyZmFjZSBDYW5kaWRhdGUge1xuICBhOiBzdHJpbmc7XG4gIGI6IHN0cmluZztcbiAgcmVhc29uOiBSZWFzb247XG4gIC8qKiBUaGUgdGl0bGUgc2ltaWxhcml0eSwgMCB0byAxLCB3aGF0ZXZlciB0aGUgcmVhc29uLiAqL1xuICBzY29yZTogbnVtYmVyO1xuICAvKiogTWludXRlcyBiZXR3ZWVuIHRoZSBzdGFydCB0aW1lcywgd2hlbiBib3RoIGhhdmUgb25lLiAqL1xuICBtaW51dGVzPzogbnVtYmVyO1xuICBkYXRlOiBzdHJpbmc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWF0Y2hPcHRpb25zIHtcbiAgLyoqIE1pbnV0ZXM7IGRlZmF1bHQgMjAuICovXG4gIHRpbWVXaW5kb3c/OiBudW1iZXI7XG4gIC8qKiAwIHRvIDE7IGRlZmF1bHQgMC44LiAqL1xuICB0aXRsZVRocmVzaG9sZD86IG51bWJlcjtcbn1cblxuLyoqIEtleXMgb2YgYSBub3RlJ3MgZnJvbnRtYXR0ZXIgdGhhdCB0aGUgbWF0Y2hlciByZWFkcy4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgTWF0Y2hLZXlzIHtcbiAgZXZlbnRJZEtleTogc3RyaW5nO1xuICBkYXRlS2V5OiBzdHJpbmc7XG4gIHN0YXJ0S2V5OiBzdHJpbmc7XG4gIGF0dGVuZGVlc0tleTogc3RyaW5nO1xuICBhbGlhc0tleTogc3RyaW5nO1xufVxuXG5jb25zdCBzdHIgPSAodjogdW5rbm93bik6IHN0cmluZyA9PiAodiA9PT0gbnVsbCB8fCB2ID09PSB1bmRlZmluZWQgPyAnJyA6IFN0cmluZyh2KS50cmltKCkpO1xuY29uc3QgbGlzdCA9ICh2OiB1bmtub3duKTogc3RyaW5nW10gPT4gKEFycmF5LmlzQXJyYXkodikgPyB2Lm1hcChzdHIpIDogc3RyKHYpID8gW3N0cih2KV0gOiBbXSkuZmlsdGVyKEJvb2xlYW4pO1xuY29uc3QgdHJ1dGh5ID0gKHY6IHVua25vd24pOiBib29sZWFuID0+IHYgPT09IHRydWUgfHwgL14odHJ1ZXx5ZXMpJC9pLnRlc3Qoc3RyKHYpKTtcblxuLyoqIGBbW0ZvbGRlci9Ob3RlI2h8QWxpYXNdXWAgLT4gYGZvbGRlci9ub3RlYDsgcGxhaW4gdGV4dCBpcyBsb3dlci1jYXNlZCBhcyBpcy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBsaW5rVGFyZ2V0KGxpbms6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IG0gPSAvXlxccyohP1xcW1xcWyhbXlxcXXwjXSopLy5leGVjKGxpbmspO1xuICByZXR1cm4gKG0gPyBtWzFdIDogbGluaykudHJpbSgpLnJlcGxhY2UoL1xcLm1kJC9pLCAnJykudG9Mb3dlckNhc2UoKTtcbn1cblxuLyoqIERhdGVzIGNvbWUgYXMgYDIwMjYtMDMtMDRgLCBhIERhdGUgKFlBTUwgcGFyc2VzIGJhcmUgZGF0ZXMpLCBvciBgMjAyNi0wMy0wNFQxMDowMGAuICovXG5leHBvcnQgZnVuY3Rpb24gbm9ybWFsaXplRGF0ZSh2OiB1bmtub3duKTogc3RyaW5nIHtcbiAgaWYgKHYgaW5zdGFuY2VvZiBEYXRlICYmICFpc05hTih2LmdldFRpbWUoKSkpIHJldHVybiB2LnRvSVNPU3RyaW5nKCkuc2xpY2UoMCwgMTApO1xuICBjb25zdCBtID0gL14oXFxkezR9KS0/KFxcZHsyfSktPyhcXGR7Mn0pLy5leGVjKHN0cih2KSk7XG4gIHJldHVybiBtID8gYCR7bVsxXX0tJHttWzJdfS0ke21bM119YCA6ICcnO1xufVxuXG4vKiogYDk6MDVgLCBgMDk6MDVgLCBgMDk6MDU6MDBgLCBgOTowNSBQTWAgLT4gYDA5OjA1YCAvIGAyMTowNWA7IGFueXRoaW5nIGVsc2UgLT4gJycuICovXG5leHBvcnQgZnVuY3Rpb24gbm9ybWFsaXplVGltZSh2OiB1bmtub3duKTogc3RyaW5nIHtcbiAgY29uc3QgbSA9IC9eKFxcZHsxLDJ9KTooXFxkezJ9KSg/OjpcXGR7Mn0pP1xccyooW2FwXVxcLj9tXFwuPyk/JC9pLmV4ZWMoc3RyKHYpKTtcbiAgaWYgKCFtKSByZXR1cm4gJyc7XG4gIGxldCBoID0gTnVtYmVyKG1bMV0pO1xuICBpZiAobVszXSkgaCA9IChoICUgMTIpICsgKC9ecC9pLnRlc3QobVszXSkgPyAxMiA6IDApO1xuICByZXR1cm4gaCA8IDI0ID8gYCR7U3RyaW5nKGgpLnBhZFN0YXJ0KDIsICcwJyl9OiR7bVsyXX1gIDogJyc7XG59XG5cbmNvbnN0IG1pbnV0ZXNPZiA9ICh0OiBzdHJpbmcpOiBudW1iZXIgPT4gTnVtYmVyKHQuc2xpY2UoMCwgMikpICogNjAgKyBOdW1iZXIodC5zbGljZSgzLCA1KSk7XG5cbi8qKiBBIG5vdGUgcmVjb3JkIGZyb20gaXRzIHBhdGgsIGZyb250bWF0dGVyIGFuZCBjcmVhdGVkIHRpbWUuICovXG5leHBvcnQgZnVuY3Rpb24gdG9NZWV0aW5nTm90ZShwYXRoOiBzdHJpbmcsIGZtOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVuZGVmaW5lZCwgY3RpbWU6IG51bWJlciwga2V5czogTWF0Y2hLZXlzKTogTWVldGluZ05vdGUge1xuICBjb25zdCBmID0gZm0gPz8ge307XG4gIGNvbnN0IGJhc2VuYW1lID0gcGF0aC5yZXBsYWNlKC9eLipcXC8vLCAnJykucmVwbGFjZSgvXFwubWQkL2ksICcnKTtcbiAgY29uc3QgZGF0ZSA9IG5vcm1hbGl6ZURhdGUoZltrZXlzLmRhdGVLZXldKSB8fCBub3JtYWxpemVEYXRlKGJhc2VuYW1lKTtcbiAgcmV0dXJuIHtcbiAgICBwYXRoLFxuICAgIGJhc2VuYW1lLFxuICAgIGV2ZW50SWQ6IHN0cihmW2tleXMuZXZlbnRJZEtleV0pLFxuICAgIGRhdGUsXG4gICAgc3RhcnQ6IG5vcm1hbGl6ZVRpbWUoZltrZXlzLnN0YXJ0S2V5XSksXG4gICAgdGl0bGVzOiBbYmFzZW5hbWUsIC4uLmxpc3QoZltrZXlzLmFsaWFzS2V5XSldLFxuICAgIGF0dGVuZGVlczogbGlzdChmW2tleXMuYXR0ZW5kZWVzS2V5XSksXG4gICAgY3RpbWUsXG4gICAgcGFydDogdHJ1dGh5KGZbJ1BhcnQtS2VwdCddKSB8fCBsaXN0KGZbJ1BhcnQtT2YnXSkubGVuZ3RoID4gMCxcbiAgICBrZXB0V2l0aDogbGlzdChmWydNZXJnZS1LZXB0J10pLm1hcChsaW5rVGFyZ2V0KSxcbiAgfTtcbn1cblxuLyoqXG4gKiBUaGUgY29tcGFyYWJsZSBmb3JtIG9mIGEgdGl0bGU6IGxvd2VyIGNhc2UsIGEgbGVhZGluZyBkYXRlIChgMjAyNjAzMDQtYCwgYDIwMjYtMDMtMDQgYCkgZHJvcHBlZCwgcHVuY3R1YXRpb24gYW5kIHRoZVxuICogc2VwYXJhdG9ycyB3cml0ZXJzIHN3YXAgKGBfIC0gPD4gOiAvIFx1MjAxNCBcdTIwMTNgIGFuZCB0aGUgbGlrZSkgdHVybmVkIGludG8gc3BhY2VzLCBzcGFjZXMgY29sbGFwc2VkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gbm9ybWFsaXplVGl0bGUodGl0bGU6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiB0aXRsZVxuICAgIC5ub3JtYWxpemUoJ05GS0QnKVxuICAgIC5yZXBsYWNlKC9bXFx1MDMwMC1cXHUwMzZmXS9nLCAnJylcbiAgICAudG9Mb3dlckNhc2UoKVxuICAgIC5yZXBsYWNlKC9cXC5tZCQvLCAnJylcbiAgICAucmVwbGFjZSgvXlxccyooXFxkezh9fFxcZHs0fS1cXGR7Mn0tXFxkezJ9KSg/PSR8W14wLTldKVtcXHNfLV0qLywgJycpXG4gICAgLnJlcGxhY2UoL1teXFxwe0x9XFxwe059XSsvZ3UsICcgJylcbiAgICAudHJpbSgpO1xufVxuXG5mdW5jdGlvbiBiaWdyYW1zKHM6IHN0cmluZyk6IE1hcDxzdHJpbmcsIG51bWJlcj4ge1xuICBjb25zdCBvdXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IHMubGVuZ3RoIC0gMTsgaSsrKSB7XG4gICAgY29uc3QgZyA9IHMuc2xpY2UoaSwgaSArIDIpO1xuICAgIG91dC5zZXQoZywgKG91dC5nZXQoZykgPz8gMCkgKyAxKTtcbiAgfVxuICByZXR1cm4gb3V0O1xufVxuXG4vKipcbiAqIEhvdyBhbGlrZSB0d28gdGl0bGVzIGFyZSwgMCB0byAxOiB0aGUgRGljZSBjb2VmZmljaWVudCBvZiB0aGUgY2hhcmFjdGVyIHBhaXJzIG9mIHRoZWlyIG5vcm1hbGl6ZWQgZm9ybXMgd2l0aCBzcGFjZXNcbiAqIHJlbW92ZWQsIHNvIGBBY21lIENvcnBgIGFuZCBgQWNtZUNvcnBgIG1hdGNoLiAxIHdoZW4gdGhlIG5vcm1hbGl6ZWQgZm9ybXMgYXJlIGVxdWFsLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2ltaWxhcml0eShhOiBzdHJpbmcsIGI6IHN0cmluZyk6IG51bWJlciB7XG4gIHJldHVybiBkaWNlT2Yobm9ybWFsaXplVGl0bGUoYSkucmVwbGFjZSgvIC9nLCAnJyksIG5vcm1hbGl6ZVRpdGxlKGIpLnJlcGxhY2UoLyAvZywgJycpKTtcbn1cblxuLyoqIFRoZSBEaWNlIGNvZWZmaWNpZW50IG9mIHR3byBhbHJlYWR5LW5vcm1hbGl6ZWQgc3RyaW5ncy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkaWNlT2YoeDogc3RyaW5nLCB5OiBzdHJpbmcpOiBudW1iZXIge1xuICBpZiAoeCA9PT0geSkgcmV0dXJuIHggPyAxIDogMDtcbiAgaWYgKHgubGVuZ3RoIDwgMiB8fCB5Lmxlbmd0aCA8IDIpIHJldHVybiAwO1xuICBjb25zdCBneCA9IGJpZ3JhbXMoeCk7XG4gIGNvbnN0IGd5ID0gYmlncmFtcyh5KTtcbiAgbGV0IGJvdGggPSAwO1xuICBmb3IgKGNvbnN0IFtnLCBuXSBvZiBneCkgYm90aCArPSBNYXRoLm1pbihuLCBneS5nZXQoZykgPz8gMCk7XG4gIHJldHVybiAoMiAqIGJvdGgpIC8gKHgubGVuZ3RoIC0gMSArICh5Lmxlbmd0aCAtIDEpKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHRpdGxlU2NvcmUoYTogTWVldGluZ05vdGUsIGI6IE1lZXRpbmdOb3RlKTogbnVtYmVyIHtcbiAgbGV0IGJlc3QgPSAwO1xuICBmb3IgKGNvbnN0IHggb2YgYS50aXRsZXMpIGZvciAoY29uc3QgeSBvZiBiLnRpdGxlcykgYmVzdCA9IE1hdGgubWF4KGJlc3QsIHNpbWlsYXJpdHkoeCwgeSkpO1xuICByZXR1cm4gYmVzdDtcbn1cblxuY29uc3QgcmVmZXJzVG8gPSAoZnJvbTogTWVldGluZ05vdGUsIHRvOiBNZWV0aW5nTm90ZSk6IGJvb2xlYW4gPT4ge1xuICBjb25zdCB0YXJnZXRzID0gW3RvLmJhc2VuYW1lLnRvTG93ZXJDYXNlKCksIHRvLnBhdGgucmVwbGFjZSgvXFwubWQkL2ksICcnKS50b0xvd2VyQ2FzZSgpXTtcbiAgcmV0dXJuIGZyb20ua2VwdFdpdGguc29tZSgoaykgPT4gdGFyZ2V0cy5pbmNsdWRlcyhrKSB8fCB0YXJnZXRzWzFdLmVuZHNXaXRoKGAvJHtrfWApKTtcbn07XG5cbi8qKiBXaHkgYGFgIGFuZCBgYmAgYXJlIHRoZSBzYW1lIG1lZXRpbmcsIG9yIG51bGwuICovXG5leHBvcnQgZnVuY3Rpb24gbWF0Y2hQYWlyKGE6IE1lZXRpbmdOb3RlLCBiOiBNZWV0aW5nTm90ZSwgbzogTWF0Y2hPcHRpb25zID0ge30pOiBDYW5kaWRhdGUgfCBudWxsIHtcbiAgaWYgKGEucGFydCB8fCBiLnBhcnQgfHwgcmVmZXJzVG8oYSwgYikgfHwgcmVmZXJzVG8oYiwgYSkpIHJldHVybiBudWxsO1xuICBjb25zdCB3aW5kb3cgPSBvLnRpbWVXaW5kb3cgPz8gMjA7XG4gIGNvbnN0IHRocmVzaG9sZCA9IG8udGl0bGVUaHJlc2hvbGQgPz8gMC44O1xuICBjb25zdCBzY29yZSA9IHRpdGxlU2NvcmUoYSwgYik7XG4gIGNvbnN0IG1pbnV0ZXMgPSBhLnN0YXJ0ICYmIGIuc3RhcnQgPyBNYXRoLmFicyhtaW51dGVzT2YoYS5zdGFydCkgLSBtaW51dGVzT2YoYi5zdGFydCkpIDogdW5kZWZpbmVkO1xuICBjb25zdCBiYXNlID0geyBhOiBhLnBhdGgsIGI6IGIucGF0aCwgc2NvcmUsIGRhdGU6IGEuZGF0ZSB8fCBiLmRhdGUsIC4uLihtaW51dGVzID09PSB1bmRlZmluZWQgPyB7fSA6IHsgbWludXRlcyB9KSB9O1xuICAvLyBBIHJlY3VycmluZyBzZXJpZXMgc2hhcmVzIG9uZSBldmVudCBpZCBhY3Jvc3Mgb2NjdXJyZW5jZXMsIHNvIHRoZSBpZCBvbmx5IGNvdW50cyBvbiB0aGUgc2FtZSBkYXRlIChvciB3aGVuIGEgZGF0ZSBpcyBtaXNzaW5nKS5cbiAgaWYgKGEuZXZlbnRJZCAmJiBhLmV2ZW50SWQgPT09IGIuZXZlbnRJZCAmJiAoIWEuZGF0ZSB8fCAhYi5kYXRlIHx8IGEuZGF0ZSA9PT0gYi5kYXRlKSkgcmV0dXJuIHsgLi4uYmFzZSwgcmVhc29uOiAnZXZlbnQtaWQnIH07XG4gIGlmICghYS5kYXRlIHx8IGEuZGF0ZSAhPT0gYi5kYXRlKSByZXR1cm4gbnVsbDtcbiAgLy8gVHdvIGRpZmZlcmVudCBjYWxlbmRhciBldmVudHM6IG9ubHkgYSBuZWFyLWlkZW50aWNhbCB0aXRsZSBzYXlzIHRoZXkgYXJlIG9uZSBtZWV0aW5nLlxuICBjb25zdCBkaWZmZXJlbnRFdmVudHMgPSAhIWEuZXZlbnRJZCAmJiAhIWIuZXZlbnRJZDtcbiAgaWYgKCFkaWZmZXJlbnRFdmVudHMgJiYgbWludXRlcyAhPT0gdW5kZWZpbmVkICYmIG1pbnV0ZXMgPD0gd2luZG93KSByZXR1cm4geyAuLi5iYXNlLCByZWFzb246ICd0aW1lJyB9O1xuICBpZiAoc2NvcmUgPj0gdGhyZXNob2xkKSByZXR1cm4geyAuLi5iYXNlLCByZWFzb246ICd0aXRsZScgfTtcbiAgcmV0dXJuIG51bGw7XG59XG5cbi8qKiBFdmVyeSBwYWlyIG9mIG5vdGVzIHRoYXQgbG9vayBsaWtlIHRoZSBzYW1lIG1lZXRpbmcsIG5ld2VzdCBkYXRlIGZpcnN0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGZpbmREdXBsaWNhdGVzKG5vdGVzOiBNZWV0aW5nTm90ZVtdLCBvOiBNYXRjaE9wdGlvbnMgPSB7fSk6IENhbmRpZGF0ZVtdIHtcbiAgY29uc3Qgb3V0OiBDYW5kaWRhdGVbXSA9IFtdO1xuICBjb25zdCBieURhdGUgPSBuZXcgTWFwPHN0cmluZywgTWVldGluZ05vdGVbXT4oKTtcbiAgY29uc3QgYnlFdmVudCA9IG5ldyBNYXA8c3RyaW5nLCBNZWV0aW5nTm90ZVtdPigpO1xuICBmb3IgKGNvbnN0IG4gb2Ygbm90ZXMpIHtcbiAgICBpZiAobi5kYXRlKSBieURhdGUuc2V0KG4uZGF0ZSwgWy4uLihieURhdGUuZ2V0KG4uZGF0ZSkgPz8gW10pLCBuXSk7XG4gICAgaWYgKG4uZXZlbnRJZCkgYnlFdmVudC5zZXQobi5ldmVudElkLCBbLi4uKGJ5RXZlbnQuZ2V0KG4uZXZlbnRJZCkgPz8gW10pLCBuXSk7XG4gIH1cbiAgY29uc3Qgc2VlbiA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBjb25zaWRlciA9IChncm91cDogTWVldGluZ05vdGVbXSkgPT4ge1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgZ3JvdXAubGVuZ3RoOyBpKyspIHtcbiAgICAgIGZvciAobGV0IGogPSBpICsgMTsgaiA8IGdyb3VwLmxlbmd0aDsgaisrKSB7XG4gICAgICAgIGNvbnN0IFthLCBiXSA9IGdyb3VwW2ldLnBhdGggPCBncm91cFtqXS5wYXRoID8gW2dyb3VwW2ldLCBncm91cFtqXV0gOiBbZ3JvdXBbal0sIGdyb3VwW2ldXTtcbiAgICAgICAgY29uc3Qga2V5ID0gYCR7YS5wYXRofVxcbiR7Yi5wYXRofWA7XG4gICAgICAgIGlmIChzZWVuLmhhcyhrZXkpKSBjb250aW51ZTtcbiAgICAgICAgc2Vlbi5hZGQoa2V5KTtcbiAgICAgICAgY29uc3QgYyA9IG1hdGNoUGFpcihhLCBiLCBvKTtcbiAgICAgICAgaWYgKGMpIG91dC5wdXNoKGMpO1xuICAgICAgfVxuICAgIH1cbiAgfTtcbiAgZm9yIChjb25zdCBnIG9mIGJ5RXZlbnQudmFsdWVzKCkpIGNvbnNpZGVyKGcpO1xuICBmb3IgKGNvbnN0IGcgb2YgYnlEYXRlLnZhbHVlcygpKSBjb25zaWRlcihnKTtcbiAgY29uc3QgcmFuazogUmVjb3JkPFJlYXNvbiwgbnVtYmVyPiA9IHsgJ2V2ZW50LWlkJzogMCwgdGltZTogMSwgdGl0bGU6IDIgfTtcbiAgcmV0dXJuIG91dC5zb3J0KCh4LCB5KSA9PiB5LmRhdGUubG9jYWxlQ29tcGFyZSh4LmRhdGUpIHx8IHJhbmtbeC5yZWFzb25dIC0gcmFua1t5LnJlYXNvbl0gfHwgeC5hLmxvY2FsZUNvbXBhcmUoeS5hKSk7XG59XG4iLCAiLy8gTWVyZ2luZyB0d28gbm90ZXMgb2Ygb25lIG1lZXRpbmcgaW50byBvbmUsIGFzIHRleHQuIG1haW4udHMgcmVhZHMgdGhlIGZpbGVzLCBjYWxscyB0aGVzZSBhbmQgd3JpdGVzIHRoZSByZXN1bHQuXG5pbXBvcnQgeyBmaW5kQmxvY2tzLCBoZWFkaW5nS2V5LCBpc0VtcHR5QmxvY2ssIGpvaW5TZWN0aW9ucywgcmVwbGFjZUlubmVyLCBzcGxpdFNlY3Rpb25zLCB0eXBlIEJsb2NrLCB0eXBlIFNlY3Rpb24gfSBmcm9tICcuL21hcmtkb3duJztcbmltcG9ydCB7IGxpbmtUYXJnZXQsIHR5cGUgTWVldGluZ05vdGUgfSBmcm9tICcuL21hdGNoJztcblxuLyoqIFRoZSBub3RlIHRoYXQgc3RheXM6IHRoZSBvbmUgd2l0aCBhbiBldmVudCBpZCwgdGhlbiB0aGUgb25lIHdpdGggbW9yZSBhdHRlbmRlZXMsIHRoZW4gdGhlIG9sZGVyIG9uZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjaG9vc2VTdXJ2aXZvcjxUIGV4dGVuZHMgUGljazxNZWV0aW5nTm90ZSwgJ3BhdGgnIHwgJ2V2ZW50SWQnIHwgJ2F0dGVuZGVlcycgfCAnY3RpbWUnPj4oYTogVCwgYjogVCk6IHsgc3Vydml2b3I6IFQ7IGxvc2VyOiBUIH0ge1xuICBjb25zdCBwaWNrID0gKGZpcnN0OiBib29sZWFuKSA9PiAoZmlyc3QgPyB7IHN1cnZpdm9yOiBhLCBsb3NlcjogYiB9IDogeyBzdXJ2aXZvcjogYiwgbG9zZXI6IGEgfSk7XG4gIGlmICghIWEuZXZlbnRJZCAhPT0gISFiLmV2ZW50SWQpIHJldHVybiBwaWNrKCEhYS5ldmVudElkKTtcbiAgaWYgKGEuYXR0ZW5kZWVzLmxlbmd0aCAhPT0gYi5hdHRlbmRlZXMubGVuZ3RoKSByZXR1cm4gcGljayhhLmF0dGVuZGVlcy5sZW5ndGggPiBiLmF0dGVuZGVlcy5sZW5ndGgpO1xuICBpZiAoYS5jdGltZSAmJiBiLmN0aW1lICYmIGEuY3RpbWUgIT09IGIuY3RpbWUpIHJldHVybiBwaWNrKGEuY3RpbWUgPCBiLmN0aW1lKTtcbiAgcmV0dXJuIHBpY2soYS5wYXRoIDw9IGIucGF0aCk7XG59XG5cbmNvbnN0IGJsYW5rID0gKHY6IHVua25vd24pOiBib29sZWFuID0+IHYgPT09IHVuZGVmaW5lZCB8fCB2ID09PSBudWxsIHx8IHYgPT09ICcnIHx8IChBcnJheS5pc0FycmF5KHYpICYmIHYubGVuZ3RoID09PSAwKTtcbmNvbnN0IGl0ZW1LZXkgPSAodjogdW5rbm93bik6IHN0cmluZyA9PiAodHlwZW9mIHYgPT09ICdzdHJpbmcnID8gbGlua1RhcmdldCh2KSA6IEpTT04uc3RyaW5naWZ5KHYpKTtcblxuZnVuY3Rpb24gdW5pb24oYTogdW5rbm93bltdLCBiOiB1bmtub3duW10pOiB1bmtub3duW10ge1xuICBjb25zdCBvdXQgPSBbLi4uYV07XG4gIGNvbnN0IHNlZW4gPSBuZXcgU2V0KGEubWFwKGl0ZW1LZXkpKTtcbiAgZm9yIChjb25zdCB2IG9mIGIpIHtcbiAgICBpZiAoYmxhbmsodikgfHwgc2Vlbi5oYXMoaXRlbUtleSh2KSkpIGNvbnRpbnVlO1xuICAgIHNlZW4uYWRkKGl0ZW1LZXkodikpO1xuICAgIG91dC5wdXNoKHYpO1xuICB9XG4gIHJldHVybiBvdXQ7XG59XG5cbi8qKiBCb3RoIG5vdGVzJyBwcm9wZXJ0aWVzOiB0aGUgc3Vydml2b3IncyB2YWx1ZSB3aW5zLCB0aGUgbG9zZXIgZmlsbHMgd2hhdCBpcyBtaXNzaW5nLCBhbmQgbGlzdHMgYXJlIGpvaW5lZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBtZXJnZUZyb250bWF0dGVyKHN1cnZpdm9yOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiwgbG9zZXI6IFJlY29yZDxzdHJpbmcsIHVua25vd24+KTogUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICBjb25zdCBvdXQ6IFJlY29yZDxzdHJpbmcsIHVua25vd24+ID0geyAuLi5zdXJ2aXZvciB9O1xuICBmb3IgKGNvbnN0IFtrZXksIHZhbHVlXSBvZiBPYmplY3QuZW50cmllcyhsb3NlcikpIHtcbiAgICBjb25zdCBjdXIgPSBvdXRba2V5XTtcbiAgICBpZiAoYmxhbmsoY3VyKSkge1xuICAgICAgaWYgKCFibGFuayh2YWx1ZSkgfHwgIShrZXkgaW4gb3V0KSkgb3V0W2tleV0gPSB2YWx1ZTtcbiAgICB9IGVsc2UgaWYgKEFycmF5LmlzQXJyYXkoY3VyKSkgb3V0W2tleV0gPSB1bmlvbihjdXIsIEFycmF5LmlzQXJyYXkodmFsdWUpID8gdmFsdWUgOiBbdmFsdWVdKTtcbiAgfVxuICByZXR1cm4gb3V0O1xufVxuXG4vKiogV2hpY2ggbWFya2VyIGJsb2NrIHdpbnMgd2hlbiBib3RoIG5vdGVzIGhhdmUgaXQ6IGEgZmlsbGVkIG9uZSBvdmVyIGFuIGVtcHR5IG9uZSwgdGhlbiB0aGUgbG9uZ2VyIG9uZS4gKi9cbmNvbnN0IGxvc2VyV2lucyA9IChzOiBCbG9jaywgbDogQmxvY2spOiBib29sZWFuID0+ICFpc0VtcHR5QmxvY2sobCkgJiYgKGlzRW1wdHlCbG9jayhzKSB8fCBsLmlubmVyLnRyaW0oKS5sZW5ndGggPiBzLmlubmVyLnRyaW0oKS5sZW5ndGgpO1xuXG5jb25zdCBsaW5lS2V5ID0gKGxpbmU6IHN0cmluZyk6IHN0cmluZyA9PiBsaW5lLnRyaW0oKS5yZXBsYWNlKC9cXHMrL2csICcgJyk7XG5cbmludGVyZmFjZSBDaHVuayB7XG4gIHRleHQ6IHN0cmluZztcbiAgLyoqIEEgbWFya2VyIGJsb2NrIG9yIGEgY29kZSBmZW5jZToga2VwdCBvciBkcm9wcGVkIHdob2xlLCBuZXZlciBsaW5lIGJ5IGxpbmUuICovXG4gIGF0b21pYzogYm9vbGVhbjtcbn1cblxuLyoqIFRleHQgY3V0IGludG8gbGluZXMsIHdpdGggZWFjaCBtYXJrZXIgYmxvY2sgYW5kIGVhY2ggZmVuY2VkIGNvZGUgYmxvY2sgYXMgb25lIHBpZWNlLiAqL1xuZnVuY3Rpb24gY2h1bmtzKHRleHQ6IHN0cmluZyk6IENodW5rW10ge1xuICBjb25zdCBvdXQ6IENodW5rW10gPSBbXTtcbiAgY29uc3QgcHVzaExpbmVzID0gKHBhcnQ6IHN0cmluZykgPT4ge1xuICAgIGxldCBmZW5jZTogc3RyaW5nW10gfCBudWxsID0gbnVsbDtcbiAgICBsZXQgbWFyayA9ICcnO1xuICAgIGZvciAoY29uc3QgbGluZSBvZiBwYXJ0LnNwbGl0KCdcXG4nKSkge1xuICAgICAgY29uc3QgZiA9IC9eXFxzKihgYGArfH5+fispLy5leGVjKGxpbmUpO1xuICAgICAgaWYgKGZlbmNlKSB7XG4gICAgICAgIGZlbmNlLnB1c2gobGluZSk7XG4gICAgICAgIGlmIChmICYmIGxpbmUudHJpbSgpLnN0YXJ0c1dpdGgobWFyaykpIHtcbiAgICAgICAgICBvdXQucHVzaCh7IHRleHQ6IGZlbmNlLmpvaW4oJ1xcbicpLCBhdG9taWM6IHRydWUgfSk7XG4gICAgICAgICAgZmVuY2UgPSBudWxsO1xuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKGYpIHtcbiAgICAgICAgZmVuY2UgPSBbbGluZV07XG4gICAgICAgIG1hcmsgPSBmWzFdO1xuICAgICAgfSBlbHNlIG91dC5wdXNoKHsgdGV4dDogbGluZSwgYXRvbWljOiBmYWxzZSB9KTtcbiAgICB9XG4gICAgaWYgKGZlbmNlKSBvdXQucHVzaCh7IHRleHQ6IGZlbmNlLmpvaW4oJ1xcbicpLCBhdG9taWM6IHRydWUgfSk7XG4gIH07XG4gIGxldCBhdCA9IDA7XG4gIGZvciAoY29uc3QgYiBvZiBmaW5kQmxvY2tzKHRleHQpKSB7XG4gICAgcHVzaExpbmVzKHRleHQuc2xpY2UoYXQsIGIuc3RhcnQpKTtcbiAgICBvdXQucHVzaCh7IHRleHQ6IHRleHQuc2xpY2UoYi5zdGFydCwgYi5lbmQpLCBhdG9taWM6IHRydWUgfSk7XG4gICAgYXQgPSBiLmVuZDtcbiAgfVxuICBwdXNoTGluZXModGV4dC5zbGljZShhdCkpO1xuICByZXR1cm4gb3V0O1xufVxuXG4vKiogQWRkcyB3aGF0IGBleHRyYWAgaGFzIHRoYXQgYHRhcmdldGAgbGFja3MgdG8gdGhlIGVuZCBvZiBgdGFyZ2V0YCdzIHRleHQsIGJlZm9yZSBpdHMgdHJhaWxpbmcgYmxhbmsgbGluZXMuICovXG5mdW5jdGlvbiBhcHBlbmRVbmlxdWUodGFyZ2V0OiBzdHJpbmcsIGV4dHJhOiBzdHJpbmcsIHNraXBUaXRsZTogYm9vbGVhbik6IHN0cmluZyB7XG4gIGNvbnN0IGhhdmUgPSBuZXcgU2V0KHRhcmdldC5zcGxpdCgnXFxuJykubWFwKGxpbmVLZXkpKTtcbiAgY29uc3QgaGFzVGl0bGUgPSAvXiNbIFxcdF0vbS50ZXN0KHRhcmdldCk7XG4gIGNvbnN0IGFkZDogc3RyaW5nW10gPSBbXTtcbiAgZm9yIChjb25zdCBjIG9mIGNodW5rcyhleHRyYSkpIHtcbiAgICBpZiAoYy5hdG9taWMpIHtcbiAgICAgIGlmICghdGFyZ2V0LmluY2x1ZGVzKGMudGV4dC50cmltKCkpKSBhZGQucHVzaChjLnRleHQpO1xuICAgICAgY29udGludWU7XG4gICAgfVxuICAgIGNvbnN0IGsgPSBsaW5lS2V5KGMudGV4dCk7XG4gICAgaWYgKCFrKSBhZGQucHVzaCgnJyk7XG4gICAgZWxzZSBpZiAoc2tpcFRpdGxlICYmIGhhc1RpdGxlICYmIC9eI1sgXFx0XS8udGVzdChjLnRleHQudHJpbSgpKSkgY29udGludWU7XG4gICAgZWxzZSBpZiAoIWhhdmUuaGFzKGspKSB7XG4gICAgICBoYXZlLmFkZChrKTtcbiAgICAgIGFkZC5wdXNoKGMudGV4dCk7XG4gICAgfVxuICB9XG4gIGNvbnN0IHRleHQgPSBhZGQuam9pbignXFxuJykucmVwbGFjZSgvXlxcbit8XFxuKyQvZywgJycpLnJlcGxhY2UoL1xcbnszLH0vZywgJ1xcblxcbicpO1xuICBpZiAoIXRleHQudHJpbSgpKSByZXR1cm4gdGFyZ2V0O1xuICBjb25zdCB0YWlsID0gL1xcbiokLy5leGVjKHRhcmdldCkhWzBdO1xuICBjb25zdCBoZWFkID0gdGFyZ2V0LnNsaWNlKDAsIHRhcmdldC5sZW5ndGggLSB0YWlsLmxlbmd0aCk7XG4gIHJldHVybiBgJHtoZWFkfSR7aGVhZCA/ICdcXG4nIDogJyd9JHt0ZXh0fSR7dGFpbC5sZW5ndGggPyB0YWlsIDogJ1xcbid9YDtcbn1cblxuLyoqIFdoZXJlIGEgbWFya2VyIGJsb2NrIG9mIHRoaXMgbmFtZSBpcyBpbiB0aGUgc2VjdGlvbnMsIGlmIGFueXdoZXJlLiAqL1xuZnVuY3Rpb24gbG9jYXRlKHNlY3Rpb25zOiBTZWN0aW9uW10sIG5hbWU6IHN0cmluZyk6IHsgaW5kZXg6IG51bWJlcjsgYmxvY2s6IEJsb2NrIH0gfCBudWxsIHtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBzZWN0aW9ucy5sZW5ndGg7IGkrKykge1xuICAgIGNvbnN0IGJsb2NrID0gZmluZEJsb2NrcyhzZWN0aW9uc1tpXS5jb250ZW50KS5maW5kKChiKSA9PiBiLm5hbWUgPT09IG5hbWUpO1xuICAgIGlmIChibG9jaykgcmV0dXJuIHsgaW5kZXg6IGksIGJsb2NrIH07XG4gIH1cbiAgcmV0dXJuIG51bGw7XG59XG5cbi8qKlxuICogVGhlIHN1cnZpdm9yJ3MgYm9keSB3aXRoIHRoZSBsb3NlcidzIGFkZGVkLiBNYXJrZXIgYmxvY2tzIGJvdGggaGF2ZSBrZWVwIHRoZSBmaWxsZWQgb3IgbG9uZ2VyIG9uZTsgYSBibG9jayBvbmx5IHRoZVxuICogbG9zZXIgaGFzIGNvbWVzIHdpdGggaXRzIHNlY3Rpb24uIFNlY3Rpb25zIGJvdGggaGF2ZSBnZXQgdGhlIGxvc2VyJ3MgbGluZXMgdGhlIHN1cnZpdm9yIGxhY2tzOyBzZWN0aW9ucyBvbmx5IHRoZSBsb3NlclxuICogaGFzIGFyZSBhZGRlZCBhdCB0aGUgZW5kLiBOb3RoaW5nIHRoZSBsb3NlcidzIGh1bWFuLXdyaXR0ZW4gc2VjdGlvbnMgc2F5IGlzIGxvc3QuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBtZXJnZUJvZGllcyhzdXJ2aXZvcjogc3RyaW5nLCBsb3Nlcjogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3Qgc2VjdGlvbnMgPSBzcGxpdFNlY3Rpb25zKHN1cnZpdm9yKTtcbiAgZm9yIChjb25zdCBscyBvZiBzcGxpdFNlY3Rpb25zKGxvc2VyKSkge1xuICAgIGxldCBjb250ZW50ID0gbHMuY29udGVudDtcbiAgICBjb25zdCBibG9ja3MgPSBmaW5kQmxvY2tzKGNvbnRlbnQpO1xuICAgIGZvciAobGV0IGkgPSBibG9ja3MubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IGxiID0gYmxvY2tzW2ldO1xuICAgICAgY29uc3QgZm91bmQgPSBsb2NhdGUoc2VjdGlvbnMsIGxiLm5hbWUpO1xuICAgICAgaWYgKCFmb3VuZCkgY29udGludWU7XG4gICAgICBjb25zdCB0YXJnZXQgPSBzZWN0aW9uc1tmb3VuZC5pbmRleF07XG4gICAgICBpZiAobG9zZXJXaW5zKGZvdW5kLmJsb2NrLCBsYikpIHRhcmdldC5jb250ZW50ID0gcmVwbGFjZUlubmVyKHRhcmdldC5jb250ZW50LCBmb3VuZC5ibG9jaywgbGIuaW5uZXIpO1xuICAgICAgY29udGVudCA9IGNvbnRlbnQuc2xpY2UoMCwgbGIuc3RhcnQpICsgY29udGVudC5zbGljZShsYi5lbmQpO1xuICAgIH1cbiAgICBjb25zdCBzYW1lID0gc2VjdGlvbnMuZmluZCgocykgPT4gaGVhZGluZ0tleShzLmhlYWRpbmcpID09PSBoZWFkaW5nS2V5KGxzLmhlYWRpbmcpICYmIChzLmhlYWRpbmcgPT09IG51bGwpID09PSAobHMuaGVhZGluZyA9PT0gbnVsbCkpO1xuICAgIGlmIChzYW1lKSB7XG4gICAgICBzYW1lLmNvbnRlbnQgPSBhcHBlbmRVbmlxdWUoc2FtZS5jb250ZW50LCBjb250ZW50LCBscy5oZWFkaW5nID09PSBudWxsKTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBpZiAoIWNvbnRlbnQudHJpbSgpICYmIGxzLmhlYWRpbmcgIT09IG51bGwgJiYgYmxvY2tzLmxlbmd0aCkgY29udGludWU7IC8vIGl0cyBibG9ja3Mgd2VyZSBhbGwgbWVyZ2VkIGludG8gb3RoZXJzXG4gICAgaWYgKCFjb250ZW50LnRyaW0oKSAmJiBscy5oZWFkaW5nID09PSBudWxsKSBjb250aW51ZTtcbiAgICBjb25zdCBsYXN0ID0gc2VjdGlvbnNbc2VjdGlvbnMubGVuZ3RoIC0gMV07XG4gICAgY29uc3QgbGFzdFRleHQgPSAobGFzdC5oZWFkaW5nID8/ICcnKSArIGxhc3QuY29udGVudDtcbiAgICBpZiAobGFzdFRleHQgJiYgIWxhc3RUZXh0LmVuZHNXaXRoKCdcXG5cXG4nKSkgbGFzdC5jb250ZW50ICs9IGxhc3RUZXh0LmVuZHNXaXRoKCdcXG4nKSA/ICdcXG4nIDogJ1xcblxcbic7XG4gICAgY29uc3QgaGVhZGluZyA9IGxzLmhlYWRpbmcgJiYgIWxzLmhlYWRpbmcuZW5kc1dpdGgoJ1xcbicpID8gYCR7bHMuaGVhZGluZ31cXG5gIDogbHMuaGVhZGluZztcbiAgICBzZWN0aW9ucy5wdXNoKHsgaGVhZGluZywgY29udGVudDogY29udGVudC5lbmRzV2l0aCgnXFxuJykgfHwgIWNvbnRlbnQgPyBjb250ZW50IDogYCR7Y29udGVudH1cXG5gIH0pO1xuICB9XG4gIHJldHVybiBqb2luU2VjdGlvbnMoc2VjdGlvbnMpO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIExpbmtUYXJnZXRzIHtcbiAgLyoqIFRoZSBzdXJ2aXZvciBhcyBhIHdpa2lsaW5rIHRhcmdldCAoYE5vdGVgIG9yIGBGb2xkZXIvTm90ZWApLCBmb3IgdGhlIGZpbGUgYmVpbmcgcmV3cml0dGVuLiAqL1xuICB3aWtpOiBzdHJpbmc7XG4gIC8qKiBUaGUgc3Vydml2b3IgYXMgYSBtYXJrZG93biBsaW5rIHRhcmdldCwgd2l0aCBgLm1kYC4gKi9cbiAgbWFya2Rvd246IHN0cmluZztcbn1cblxuLyoqXG4gKiBgdGV4dGAgd2l0aCBldmVyeSBsaW5rIHRvIHRoZSBsb3NlciBwb2ludGVkIGF0IHRoZSBzdXJ2aXZvcjogd2lraWxpbmtzIGFuZCBlbWJlZHMgKGtlZXBpbmcgYSBoZWFkaW5nIG9yIGJsb2NrXG4gKiByZWZlcmVuY2UgYW5kIGFuIGFsaWFzKSBhbmQgbWFya2Rvd24gbGlua3MuIGBpc0xvc2VyYCBzYXlzIHdoZXRoZXIgYSBsaW5rIHRhcmdldCByZXNvbHZlcyB0byB0aGUgbG9zZXIuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZXdyaXRlTGlua3ModGV4dDogc3RyaW5nLCBpc0xvc2VyOiAodGFyZ2V0OiBzdHJpbmcpID0+IGJvb2xlYW4sIHRvOiBMaW5rVGFyZ2V0cyk6IHN0cmluZyB7XG4gIGxldCBvdXQgPSB0ZXh0LnJlcGxhY2UoLyghPylcXFtcXFsoW15cXF18I15cXG5dKykoKD86I3xcXF4pW15cXF18XFxuXSopPyhcXHxbXlxcXVxcbl0qKT9cXF1cXF0vZywgKGFsbCwgYmFuZzogc3RyaW5nLCB0YXJnZXQ6IHN0cmluZywgc3ViID0gJycsIGFsaWFzID0gJycpID0+XG4gICAgaXNMb3Nlcih0YXJnZXQudHJpbSgpKSA/IGAke2Jhbmd9W1ske3RvLndpa2l9JHtzdWJ9JHthbGlhc31dXWAgOiBhbGwsXG4gICk7XG4gIG91dCA9IG91dC5yZXBsYWNlKC8oIT9cXFtbXlxcXVxcbl0qXFxdXFwoKSg8W14+XFxuXSs+fFteKVxcc10rKShcXCkpL2csIChhbGwsIG9wZW46IHN0cmluZywgcmF3OiBzdHJpbmcsIGNsb3NlOiBzdHJpbmcpID0+IHtcbiAgICBjb25zdCBiYXJlID0gcmF3LnJlcGxhY2UoL148fD4kL2csICcnKTtcbiAgICBjb25zdCBoYXNoID0gYmFyZS5pbmRleE9mKCcjJyk7XG4gICAgY29uc3QgcGF0aCA9IGhhc2ggPCAwID8gYmFyZSA6IGJhcmUuc2xpY2UoMCwgaGFzaCk7XG4gICAgaWYgKC9eW2Etel1bYS16MC05Ky4tXSo6L2kudGVzdChwYXRoKSB8fCAhL1xcLm1kJC9pLnRlc3QocGF0aCkpIHJldHVybiBhbGw7XG4gICAgbGV0IGRlY29kZWQgPSBwYXRoO1xuICAgIHRyeSB7XG4gICAgICBkZWNvZGVkID0gZGVjb2RlVVJJKHBhdGgpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIGFsbDtcbiAgICB9XG4gICAgaWYgKCFpc0xvc2VyKGRlY29kZWQpKSByZXR1cm4gYWxsO1xuICAgIGNvbnN0IHN1YiA9IGhhc2ggPCAwID8gJycgOiBiYXJlLnNsaWNlKGhhc2gpO1xuICAgIHJldHVybiBgJHtvcGVufSR7cmF3LnN0YXJ0c1dpdGgoJzwnKSA/IGA8JHt0by5tYXJrZG93bn0ke3N1Yn0+YCA6IGAke2VuY29kZVVSSSh0by5tYXJrZG93bil9JHtzdWJ9YH0ke2Nsb3NlfWA7XG4gIH0pO1xuICByZXR1cm4gb3V0O1xufVxuIiwgIi8vIFNldHRpbmdzOiB0aGUgZGVmYXVsdHMsIHRoZWlyIG1lcmdlIHdpdGggc2F2ZWQgZGF0YSwgYW5kIHdoaWNoIG5vdGVzIGNvdW50IGFzIG1lZXRpbmdzLiBObyBvYnNpZGlhbiBpbXBvcnQsIHNvIHRlc3RlZCBhbG9uZS5cblxuZXhwb3J0IHR5cGUgR2VuZXJhdG9yID0gJ21vZGVsLWZyZWUnIHwgJ2NvbW1hbmQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFNldHRpbmdzIHtcbiAgLyoqIFdoZXJlIG1lZXRpbmcgbm90ZXMgbGl2ZSwgYXMgYSBnbG9iIG92ZXIgdmF1bHQgcGF0aHMuIEVtcHR5OiB0aGUgd2hvbGUgdmF1bHQuICovXG4gIGZvbGRlcjogc3RyaW5nO1xuICAvKiogQSBub3RlIGlzIGEgbWVldGluZyB3aGVuIHRoaXMgcHJvcGVydHkgaGFzIHRoaXMgdmFsdWUuIEFuIGVtcHR5IHZhbHVlIHR1cm5zIHRoZSBmaWx0ZXIgb2ZmLiAqL1xuICB0eXBlS2V5OiBzdHJpbmc7XG4gIHR5cGVWYWx1ZTogc3RyaW5nO1xuICBldmVudElkS2V5OiBzdHJpbmc7XG4gIGRhdGVLZXk6IHN0cmluZztcbiAgc3RhcnRLZXk6IHN0cmluZztcbiAgYXR0ZW5kZWVzS2V5OiBzdHJpbmc7XG4gIGFsaWFzS2V5OiBzdHJpbmc7XG4gIC8qKiBTdGFydCB0aW1lcyB0aGlzIG1hbnkgbWludXRlcyBhcGFydCwgb24gdGhlIHNhbWUgZGF0ZSwgYXJlIHRoZSBzYW1lIG1lZXRpbmcuICovXG4gIHRpbWVXaW5kb3c6IG51bWJlcjtcbiAgLyoqIFRpdGxlcyBhdCBsZWFzdCB0aGlzIHNpbWlsYXIgKDAgdG8gMSksIG9uIHRoZSBzYW1lIGRhdGUsIGFyZSB0aGUgc2FtZSBtZWV0aW5nLiAqL1xuICB0aXRsZVRocmVzaG9sZDogbnVtYmVyO1xuICAvKiogTWFya2VyIG5hbWVzIChgPCEtLSBCRUdJTiBYIC0tPmApIHdob3NlIGJsb2NrcyBhcmUgc3VtbWFyaWVzIHRvIGNvbWJpbmUuICovXG4gIHNvdXJjZXM6IHN0cmluZ1tdO1xuICBnZW5lcmF0b3I6IEdlbmVyYXRvcjtcbiAgY29tbWFuZDogc3RyaW5nO1xuICAvKiogUmUtc3VtbWFyaXplIGEgbWVldGluZyBub3RlIHNob3J0bHkgYWZ0ZXIgaXRzIHNvdXJjZSBibG9ja3MgY2hhbmdlLiAqL1xuICBhdXRvT25Nb2RpZnk6IGJvb2xlYW47XG4gIC8qKiBDb2xsYXBzZSB0aGUgc291cmNlIHNlY3Rpb25zIGluIHJlYWRpbmcgdmlldzsgYSBjbGljayBvbiBhIHNvdXJjZSBoZWFkaW5nIHNob3dzIHRoZW0uICovXG4gIGZvbGRTb3VyY2VzOiBib29sZWFuO1xufVxuXG5leHBvcnQgY29uc3QgREVGQVVMVFM6IFNldHRpbmdzID0ge1xuICBmb2xkZXI6ICdNZWV0aW5ncy8qKicsXG4gIHR5cGVLZXk6ICdUeXBlJyxcbiAgdHlwZVZhbHVlOiAnTWVldGluZycsXG4gIGV2ZW50SWRLZXk6ICdFdmVudC1pZCcsXG4gIGRhdGVLZXk6ICdEYXRlJyxcbiAgc3RhcnRLZXk6ICdTdGFydCcsXG4gIGF0dGVuZGVlc0tleTogJ0F0dGVuZGVlcycsXG4gIGFsaWFzS2V5OiAnQWxpYXMnLFxuICB0aW1lV2luZG93OiAyMCxcbiAgdGl0bGVUaHJlc2hvbGQ6IDAuOCxcbiAgc291cmNlczogWydaT09NIE5PVEVTJywgJ0xPQ0FMIFNVTU1BUlknXSxcbiAgZ2VuZXJhdG9yOiAnbW9kZWwtZnJlZScsXG4gIGNvbW1hbmQ6ICdjbGF1ZGUgLXAnLFxuICBhdXRvT25Nb2RpZnk6IHRydWUsXG4gIGZvbGRTb3VyY2VzOiB0cnVlLFxufTtcblxuLyoqIFNhdmVkIGRhdGEgb3ZlciB0aGUgZGVmYXVsdHM7IHZhbHVlcyBvZiB0aGUgd3JvbmcgdHlwZSBmYWxsIGJhY2sgdG8gdGhlIGRlZmF1bHQuICovXG5leHBvcnQgZnVuY3Rpb24gbWVyZ2VTZXR0aW5ncyhzYXZlZDogdW5rbm93bik6IFNldHRpbmdzIHtcbiAgY29uc3Qgb3V0OiBTZXR0aW5ncyA9IHsgLi4uREVGQVVMVFMsIHNvdXJjZXM6IFsuLi5ERUZBVUxUUy5zb3VyY2VzXSB9O1xuICBpZiAoIXNhdmVkIHx8IHR5cGVvZiBzYXZlZCAhPT0gJ29iamVjdCcpIHJldHVybiBvdXQ7XG4gIGNvbnN0IHMgPSBzYXZlZCBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPjtcbiAgZm9yIChjb25zdCBrZXkgb2YgT2JqZWN0LmtleXMoREVGQVVMVFMpIGFzIChrZXlvZiBTZXR0aW5ncylbXSkge1xuICAgIGNvbnN0IHYgPSBzW2tleV07XG4gICAgY29uc3QgZCA9IERFRkFVTFRTW2tleV07XG4gICAgaWYgKEFycmF5LmlzQXJyYXkoZCkpIHtcbiAgICAgIGlmIChBcnJheS5pc0FycmF5KHYpKSAob3V0IGFzIGFueSlba2V5XSA9IHYuZmlsdGVyKCh4KSA9PiB0eXBlb2YgeCA9PT0gJ3N0cmluZycpO1xuICAgIH0gZWxzZSBpZiAodHlwZW9mIHYgPT09IHR5cGVvZiBkKSAob3V0IGFzIGFueSlba2V5XSA9IHY7XG4gIH1cbiAgaWYgKG91dC5nZW5lcmF0b3IgIT09ICdtb2RlbC1mcmVlJyAmJiBvdXQuZ2VuZXJhdG9yICE9PSAnY29tbWFuZCcpIG91dC5nZW5lcmF0b3IgPSBERUZBVUxUUy5nZW5lcmF0b3I7XG4gIHJldHVybiBvdXQ7XG59XG5cbi8qKiBcIlpPT00gTk9URVMsIGxvY2FsIHN1bW1hcnlcIiAtPiBbXCJaT09NIE5PVEVTXCIsIFwiTE9DQUwgU1VNTUFSWVwiXS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUxpc3QodGV4dDogc3RyaW5nKTogc3RyaW5nW10ge1xuICByZXR1cm4gWy4uLm5ldyBTZXQodGV4dC5zcGxpdCgnLCcpLm1hcCgocykgPT4gcy50cmltKCkudG9VcHBlckNhc2UoKSkuZmlsdGVyKEJvb2xlYW4pKV07XG59XG5cbi8qKiBgKipgIGFueSBkZXB0aCwgYCpgIHdpdGhpbiBvbmUgZm9sZGVyLCBgP2Agb25lIGNoYXJhY3Rlci4gQSBnbG9iIHdpdGhvdXQgd2lsZGNhcmRzIG1hdGNoZXMgdGhhdCBmb2xkZXIgYW5kIGJlbG93LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGdsb2JUb1JlZ0V4cChnbG9iOiBzdHJpbmcpOiBSZWdFeHAge1xuICBjb25zdCBnID0gZ2xvYi50cmltKCkucmVwbGFjZSgvXlxcLysvLCAnJyk7XG4gIGlmICghZykgcmV0dXJuIC9eLztcbiAgaWYgKCEvWyo/XS8udGVzdChnKSkgcmV0dXJuIG5ldyBSZWdFeHAoYF4ke2VzY2FwZVJlKGcucmVwbGFjZSgvXFwvKyQvLCAnJykpfSgvfCQpYCk7XG4gIGxldCByZSA9ICcnO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IGcubGVuZ3RoOyBpKyspIHtcbiAgICBjb25zdCBjID0gZ1tpXTtcbiAgICBpZiAoYyA9PT0gJyonICYmIGdbaSArIDFdID09PSAnKicpIHtcbiAgICAgIHJlICs9ICcuKic7XG4gICAgICBpKys7XG4gICAgICBpZiAoZ1tpICsgMV0gPT09ICcvJykgaSsrO1xuICAgIH0gZWxzZSBpZiAoYyA9PT0gJyonKSByZSArPSAnW14vXSonO1xuICAgIGVsc2UgaWYgKGMgPT09ICc/JykgcmUgKz0gJ1teL10nO1xuICAgIGVsc2UgcmUgKz0gZXNjYXBlUmUoYyk7XG4gIH1cbiAgcmV0dXJuIG5ldyBSZWdFeHAoYF4ke3JlfSRgKTtcbn1cblxuY29uc3QgZXNjYXBlUmUgPSAoczogc3RyaW5nKTogc3RyaW5nID0+IHMucmVwbGFjZSgvWy4qKz9eJHt9KCl8W1xcXVxcXFxdL2csICdcXFxcJCYnKTtcblxuLyoqIFdoZXRoZXIgYSBub3RlIGF0IGBwYXRoYCB3aXRoIHRoaXMgZnJvbnRtYXR0ZXIgaXMgYSBtZWV0aW5nIHVuZGVyIHRoZXNlIHNldHRpbmdzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzTWVldGluZyhwYXRoOiBzdHJpbmcsIGZyb250bWF0dGVyOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVuZGVmaW5lZCwgczogU2V0dGluZ3MpOiBib29sZWFuIHtcbiAgaWYgKCFwYXRoLmVuZHNXaXRoKCcubWQnKSB8fCAhZ2xvYlRvUmVnRXhwKHMuZm9sZGVyKS50ZXN0KHBhdGgpKSByZXR1cm4gZmFsc2U7XG4gIGlmICghcy50eXBlVmFsdWUudHJpbSgpKSByZXR1cm4gdHJ1ZTtcbiAgY29uc3QgdiA9IGZyb250bWF0dGVyPy5bcy50eXBlS2V5XTtcbiAgY29uc3QgdmFsdWVzID0gQXJyYXkuaXNBcnJheSh2KSA/IHYgOiBbdl07XG4gIHJldHVybiB2YWx1ZXMuc29tZSgoeCkgPT4gU3RyaW5nKHggPz8gJycpLnRyaW0oKS50b0xvd2VyQ2FzZSgpID09PSBzLnR5cGVWYWx1ZS50cmltKCkudG9Mb3dlckNhc2UoKSk7XG59XG4iLCAiLy8gVGhlIHNldHRpbmdzIHBhZ2U6IHdoaWNoIG5vdGVzIGFyZSBtZWV0aW5ncywgaG93IHRoZXkgYXJlIG1hdGNoZWQsIGFuZCBob3cgc3VtbWFyaWVzIGFyZSBjb21iaW5lZC5cbmltcG9ydCB7IFBsYXRmb3JtLCBQbHVnaW5TZXR0aW5nVGFiLCBTZXR0aW5nLCB0eXBlIEFwcCwgdHlwZSBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBERUZBVUxUUywgcGFyc2VMaXN0LCB0eXBlIEdlbmVyYXRvciwgdHlwZSBTZXR0aW5ncyB9IGZyb20gJy4vc2V0dGluZ3MnO1xuaW1wb3J0IHsgY29uZmlybSwgaGVsLCBzZWN0aW9uIH0gZnJvbSAnLi91aSc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2V0dGluZ3NIb3N0IGV4dGVuZHMgUGx1Z2luIHtcbiAgc2V0dGluZ3M6IFNldHRpbmdzO1xuICB1cGRhdGUocGF0Y2g6IFBhcnRpYWw8U2V0dGluZ3M+KTogUHJvbWlzZTx2b2lkPjtcbiAgcmVzZXRTZXR0aW5ncygpOiBQcm9taXNlPHZvaWQ+O1xufVxuXG50eXBlIEtleUZpZWxkID0gJ3R5cGVLZXknIHwgJ2V2ZW50SWRLZXknIHwgJ2RhdGVLZXknIHwgJ3N0YXJ0S2V5JyB8ICdhdHRlbmRlZXNLZXknIHwgJ2FsaWFzS2V5JztcblxuY29uc3QgS0VZUzogeyBrZXk6IEtleUZpZWxkOyBuYW1lOiBzdHJpbmc7IGRlc2M6IHN0cmluZyB9W10gPSBbXG4gIHsga2V5OiAndHlwZUtleScsIG5hbWU6ICdUeXBlJywgZGVzYzogJ1RoZSBwcm9wZXJ0eSB0aGF0IHNheXMgYSBub3RlIGlzIGEgbWVldGluZy4nIH0sXG4gIHsga2V5OiAnZXZlbnRJZEtleScsIG5hbWU6ICdFdmVudCBpZCcsIGRlc2M6ICdUaGUgY2FsZW5kYXIgZXZlbnQgaWQuIE5vdGVzIHdpdGggdGhlIHNhbWUgaWQgYXJlIHRoZSBzYW1lIG1lZXRpbmcuJyB9LFxuICB7IGtleTogJ2RhdGVLZXknLCBuYW1lOiAnRGF0ZScsIGRlc2M6ICdUaGUgbWVldGluZyBkYXRlLCBZWVlZLU1NLURELiBXaXRob3V0IGl0LCB0aGUgZGF0ZSBhdCB0aGUgc3RhcnQgb2YgdGhlIGZpbGUgbmFtZSBpcyB1c2VkLicgfSxcbiAgeyBrZXk6ICdzdGFydEtleScsIG5hbWU6ICdTdGFydCB0aW1lJywgZGVzYzogJ1RoZSBzdGFydCB0aW1lLCBISDpNTS4nIH0sXG4gIHsga2V5OiAnYXR0ZW5kZWVzS2V5JywgbmFtZTogJ0F0dGVuZGVlcycsIGRlc2M6ICdUaGUgbGlzdCBvZiBhdHRlbmRlZXMuIE9uIGEgbWVyZ2UsIHRoZSBub3RlIHdpdGggbW9yZSBhdHRlbmRlZXMgc3RheXMuJyB9LFxuICB7IGtleTogJ2FsaWFzS2V5JywgbmFtZTogJ0FsaWFzJywgZGVzYzogJ090aGVyIHRpdGxlcyBvZiB0aGUgbm90ZSwgY29tcGFyZWQgYXMgd2VsbCBhcyB0aGUgZmlsZSBuYW1lLicgfSxcbl07XG5cbmV4cG9ydCBjbGFzcyBNZWV0aW5nTWVyZ2VTZXR0aW5nVGFiIGV4dGVuZHMgUGx1Z2luU2V0dGluZ1RhYiB7XG4gIGNvbnN0cnVjdG9yKGFwcDogQXBwLCBwcml2YXRlIHBsdWdpbjogU2V0dGluZ3NIb3N0KSB7XG4gICAgc3VwZXIoYXBwLCBwbHVnaW4pO1xuICB9XG5cbiAgZGlzcGxheSgpOiB2b2lkIHtcbiAgICBjb25zdCB7IGNvbnRhaW5lckVsIH0gPSB0aGlzO1xuICAgIGNvbnN0IHMgPSB0aGlzLnBsdWdpbi5zZXR0aW5ncztcbiAgICBjb250YWluZXJFbC5lbXB0eSgpO1xuXG4gICAgY29uc3QgbWVldGluZ3MgPSBzZWN0aW9uKGNvbnRhaW5lckVsLCAnTWVldGluZ3MnLCAnV2hpY2ggbm90ZXMgYXJlIG1lZXRpbmcgbm90ZXMuJyk7XG4gICAgbmV3IFNldHRpbmcobWVldGluZ3MpXG4gICAgICAuc2V0TmFtZSgnRm9sZGVyJylcbiAgICAgIC5zZXREZXNjKCdBIGdsb2Igb3ZlciB2YXVsdCBwYXRoczogKiogaXMgYW55IGRlcHRoLCAqIGFueSBuYW1lIGluIG9uZSBmb2xkZXIuIEVtcHR5OiB0aGUgd2hvbGUgdmF1bHQuJylcbiAgICAgIC5hZGRUZXh0KCh0KSA9PiB0LnNldFBsYWNlaG9sZGVyKERFRkFVTFRTLmZvbGRlcikuc2V0VmFsdWUocy5mb2xkZXIpLm9uQ2hhbmdlKCh2KSA9PiB2b2lkIHRoaXMucGx1Z2luLnVwZGF0ZSh7IGZvbGRlcjogdi50cmltKCkgfSkpKTtcbiAgICBuZXcgU2V0dGluZyhtZWV0aW5ncylcbiAgICAgIC5zZXROYW1lKCdOb3RlIHR5cGUnKVxuICAgICAgLnNldERlc2MoYE9ubHkgbm90ZXMgd2hvc2UgJHtzLnR5cGVLZXl9IHByb3BlcnR5IGlzIHRoaXMuIEVtcHR5OiBldmVyeSBub3RlIGluIHRoZSBmb2xkZXIuYClcbiAgICAgIC5hZGRUZXh0KCh0KSA9PiB0LnNldFBsYWNlaG9sZGVyKERFRkFVTFRTLnR5cGVWYWx1ZSkuc2V0VmFsdWUocy50eXBlVmFsdWUpLm9uQ2hhbmdlKCh2KSA9PiB2b2lkIHRoaXMucGx1Z2luLnVwZGF0ZSh7IHR5cGVWYWx1ZTogdi50cmltKCkgfSkpKTtcbiAgICBjb25zdCBuYW1lcyA9ICgpID0+IEtFWVMubWFwKChrKSA9PiB0aGlzLnBsdWdpbi5zZXR0aW5nc1trLmtleV0pLmpvaW4oJywgJyk7XG4gICAgY29uc3Qga2V5c1JvdyA9IChwYWdlOiBIVE1MRWxlbWVudCkgPT4ge1xuICAgICAgZm9yIChjb25zdCBrIG9mIEtFWVMpIHtcbiAgICAgICAgbmV3IFNldHRpbmcocGFnZSlcbiAgICAgICAgICAuc2V0TmFtZShrLm5hbWUpXG4gICAgICAgICAgLnNldERlc2Moay5kZXNjKVxuICAgICAgICAgIC5hZGRUZXh0KCh0KSA9PlxuICAgICAgICAgICAgdFxuICAgICAgICAgICAgICAuc2V0UGxhY2Vob2xkZXIoREVGQVVMVFNbay5rZXldKVxuICAgICAgICAgICAgICAuc2V0VmFsdWUodGhpcy5wbHVnaW4uc2V0dGluZ3Nbay5rZXldKVxuICAgICAgICAgICAgICAub25DaGFuZ2UoKHYpID0+IHZvaWQgdGhpcy5wbHVnaW4udXBkYXRlKHsgW2sua2V5XTogdi50cmltKCkgfHwgREVGQVVMVFNbay5rZXldIH0gYXMgUGFydGlhbDxTZXR0aW5ncz4pKSxcbiAgICAgICAgICApO1xuICAgICAgfVxuICAgIH07XG4gICAgaWYgKGhlbCkgaGVsLnVpLnNldHRpbmdzLnN1YnBhZ2VSb3codGhpcy5hcHAsIG1lZXRpbmdzLCB7IG5hbWU6ICdQcm9wZXJ0eSBuYW1lcycsIGRlc2M6IG5hbWVzKCksIHRpdGxlOiAnUHJvcGVydHkgbmFtZXMnLCByZW5kZXI6IGtleXNSb3cgfSk7XG4gICAgZWxzZSBrZXlzUm93KHNlY3Rpb24oY29udGFpbmVyRWwsICdQcm9wZXJ0eSBuYW1lcycpKTtcblxuICAgIGNvbnN0IG1hdGNoaW5nID0gc2VjdGlvbihjb250YWluZXJFbCwgJ01hdGNoaW5nJywgJ05vdGVzIHdpdGggdGhlIHNhbWUgZXZlbnQgaWQgYXJlIGFsd2F5cyB0aGUgc2FtZSBtZWV0aW5nLiBXaXRob3V0IG9uZSwgbm90ZXMgb24gdGhlIHNhbWUgZGF0ZSBhcmUgbWF0Y2hlZCBieSBzdGFydCB0aW1lLCB0aGVuIGJ5IHRpdGxlLicpO1xuICAgIG5ldyBTZXR0aW5nKG1hdGNoaW5nKVxuICAgICAgLnNldE5hbWUoJ1N0YXJ0IHRpbWUgd2luZG93JylcbiAgICAgIC5zZXREZXNjKCdOb3RlcyB0aGF0IHN0YXJ0IHRoaXMgbWFueSBtaW51dGVzIGFwYXJ0IG9yIGxlc3MgYXJlIHRoZSBzYW1lIG1lZXRpbmcuJylcbiAgICAgIC5hZGRTbGlkZXIoKHNsKSA9PiBzbC5zZXRMaW1pdHMoMCwgMTIwLCA1KS5zZXRWYWx1ZShzLnRpbWVXaW5kb3cpLnNldER5bmFtaWNUb29sdGlwKCkub25DaGFuZ2UoKHYpID0+IHZvaWQgdGhpcy5wbHVnaW4udXBkYXRlKHsgdGltZVdpbmRvdzogdiB9KSkpO1xuICAgIG5ldyBTZXR0aW5nKG1hdGNoaW5nKVxuICAgICAgLnNldE5hbWUoJ1RpdGxlIHNpbWlsYXJpdHknKVxuICAgICAgLnNldERlc2MoJ0hvdyBhbGlrZSB0d28gdGl0bGVzIG11c3QgYmUsIGluIHBlcmNlbnQsIGFmdGVyIGNhc2UgYW5kIHNlcGFyYXRvcnMgc3VjaCBhcyBfIC0gPD4gYXJlIGlnbm9yZWQuJylcbiAgICAgIC5hZGRTbGlkZXIoKHNsKSA9PlxuICAgICAgICBzbFxuICAgICAgICAgIC5zZXRMaW1pdHMoNTAsIDEwMCwgNSlcbiAgICAgICAgICAuc2V0VmFsdWUoTWF0aC5yb3VuZChzLnRpdGxlVGhyZXNob2xkICogMTAwKSlcbiAgICAgICAgICAuc2V0RHluYW1pY1Rvb2x0aXAoKVxuICAgICAgICAgIC5vbkNoYW5nZSgodikgPT4gdm9pZCB0aGlzLnBsdWdpbi51cGRhdGUoeyB0aXRsZVRocmVzaG9sZDogdiAvIDEwMCB9KSksXG4gICAgICApO1xuXG4gICAgY29uc3Qgc3VtbWFyeSA9IHNlY3Rpb24oY29udGFpbmVyRWwsICdDb21iaW5lZCBzdW1tYXJ5JywgJ0Egbm90ZSB3aXRoIHR3byBvciBtb3JlIGZpbGxlZCBzb3VyY2Ugc2VjdGlvbnMgZ2V0cyBvbmUgU3VtbWFyeSBibG9jayBhdCB0aGUgdG9wLiBUZXh0IG91dHNpZGUgdGhlIGJsb2NrIGlzIG5ldmVyIGNoYW5nZWQuJyk7XG4gICAgbmV3IFNldHRpbmcoc3VtbWFyeSlcbiAgICAgIC5zZXROYW1lKCdTb3VyY2Ugc2VjdGlvbnMnKVxuICAgICAgLnNldERlc2MoJ1RoZSBtYXJrZXIgbmFtZXMgb2YgdGhlIGdlbmVyYXRlZCBzdW1tYXJpZXMgdG8gY29tYmluZSAoPCEtLSBCRUdJTiBOQU1FIC0tPiksIHNlcGFyYXRlZCBieSBjb21tYXMuJylcbiAgICAgIC5hZGRUZXh0KCh0KSA9PiB0LnNldFBsYWNlaG9sZGVyKERFRkFVTFRTLnNvdXJjZXMuam9pbignLCAnKSkuc2V0VmFsdWUocy5zb3VyY2VzLmpvaW4oJywgJykpLm9uQ2hhbmdlKCh2KSA9PiB2b2lkIHRoaXMucGx1Z2luLnVwZGF0ZSh7IHNvdXJjZXM6IHBhcnNlTGlzdCh2KSB9KSkpO1xuICAgIG5ldyBTZXR0aW5nKHN1bW1hcnkpXG4gICAgICAuc2V0TmFtZSgnU3VtbWFyaXplIHdpdGgnKVxuICAgICAgLnNldERlc2MoJ01vZGVsLWZyZWUgam9pbnMgdGhlIHNvdXJjZXMgaGVhZGluZyBieSBoZWFkaW5nIGFuZCBkcm9wcyBuZWFyLWR1cGxpY2F0ZSBwb2ludHMuIEEgY29tbWFuZCBnZXRzIHRoZSBzb3VyY2VzIG9uIHN0ZGluIGFuZCB3cml0ZXMgdGhlIHN1bW1hcnk7IGlmIGl0IGZhaWxzLCB0aGUgbW9kZWwtZnJlZSBzdW1tYXJ5IGlzIHVzZWQuJylcbiAgICAgIC5hZGREcm9wZG93bigoZCkgPT5cbiAgICAgICAgZFxuICAgICAgICAgIC5hZGRPcHRpb24oJ21vZGVsLWZyZWUnLCAnTW9kZWwtZnJlZSBtZXJnZScpXG4gICAgICAgICAgLmFkZE9wdGlvbignY29tbWFuZCcsICdBIGNvbW1hbmQgKGRlc2t0b3ApJylcbiAgICAgICAgICAuc2V0VmFsdWUocy5nZW5lcmF0b3IpXG4gICAgICAgICAgLm9uQ2hhbmdlKGFzeW5jICh2KSA9PiB7XG4gICAgICAgICAgICBhd2FpdCB0aGlzLnBsdWdpbi51cGRhdGUoeyBnZW5lcmF0b3I6IHYgYXMgR2VuZXJhdG9yIH0pO1xuICAgICAgICAgICAgdGhpcy5kaXNwbGF5KCk7XG4gICAgICAgICAgfSksXG4gICAgICApO1xuICAgIGlmIChzLmdlbmVyYXRvciA9PT0gJ2NvbW1hbmQnKSB7XG4gICAgICBuZXcgU2V0dGluZyhzdW1tYXJ5KVxuICAgICAgICAuc2V0TmFtZSgnQ29tbWFuZCcpXG4gICAgICAgIC5zZXREZXNjKFBsYXRmb3JtLmlzRGVza3RvcEFwcCA/ICdSdW4gaW4geW91ciBsb2dpbiBzaGVsbCwgaW4gdGhlIHZhdWx0IGZvbGRlciwgd2l0aCBhIDIgbWludXRlIGxpbWl0LicgOiAnQ29tbWFuZHMgcnVuIG9ubHkgaW4gdGhlIGRlc2t0b3AgYXBwOyBoZXJlIHRoZSBtb2RlbC1mcmVlIHN1bW1hcnkgaXMgdXNlZC4nKVxuICAgICAgICAuYWRkVGV4dCgodCkgPT4gdC5zZXRQbGFjZWhvbGRlcihERUZBVUxUUy5jb21tYW5kKS5zZXRWYWx1ZShzLmNvbW1hbmQpLm9uQ2hhbmdlKCh2KSA9PiB2b2lkIHRoaXMucGx1Z2luLnVwZGF0ZSh7IGNvbW1hbmQ6IHYgfSkpKTtcbiAgICB9XG4gICAgbmV3IFNldHRpbmcoc3VtbWFyeSlcbiAgICAgIC5zZXROYW1lKCdVcGRhdGUgd2hlbiBzb3VyY2VzIGNoYW5nZScpXG4gICAgICAuc2V0RGVzYygnQ29tYmluZSB0aGUgc3VtbWFyaWVzIGFnYWluIGEgZmV3IHNlY29uZHMgYWZ0ZXIgYSBzb3VyY2Ugc2VjdGlvbiBvZiBhIG1lZXRpbmcgbm90ZSBjaGFuZ2VzLicpXG4gICAgICAuYWRkVG9nZ2xlKCh0KSA9PiB0LnNldFZhbHVlKHMuYXV0b09uTW9kaWZ5KS5vbkNoYW5nZSgodikgPT4gdm9pZCB0aGlzLnBsdWdpbi51cGRhdGUoeyBhdXRvT25Nb2RpZnk6IHYgfSkpKTtcbiAgICBuZXcgU2V0dGluZyhzdW1tYXJ5KVxuICAgICAgLnNldE5hbWUoJ0NvbGxhcHNlIHNvdXJjZXMgaW4gcmVhZGluZyB2aWV3JylcbiAgICAgIC5zZXREZXNjKCdJbiBub3RlcyB3aXRoIGEgY29tYmluZWQgc3VtbWFyeSwgdGhlIHNvdXJjZSBzZWN0aW9ucyBzdGFydCBjb2xsYXBzZWQ7IGNsaWNrIGEgc291cmNlIGhlYWRpbmcgdG8gc2hvdyB0aGVtLicpXG4gICAgICAuYWRkVG9nZ2xlKCh0KSA9PiB0LnNldFZhbHVlKHMuZm9sZFNvdXJjZXMpLm9uQ2hhbmdlKCh2KSA9PiB2b2lkIHRoaXMucGx1Z2luLnVwZGF0ZSh7IGZvbGRTb3VyY2VzOiB2IH0pKSk7XG5cbiAgICBjb25zdCByZXNldCA9IHNlY3Rpb24oY29udGFpbmVyRWwsICdSZXNldCcpO1xuICAgIG5ldyBTZXR0aW5nKHJlc2V0KVxuICAgICAgLnNldE5hbWUoJ1Jlc2V0IHNldHRpbmdzJylcbiAgICAgIC5zZXREZXNjKCdQdXQgZXZlcnkgc2V0dGluZyBvbiB0aGlzIHBhZ2UgYmFjayB0byBpdHMgZGVmYXVsdC4nKVxuICAgICAgLmFkZEJ1dHRvbigoYikgPT5cbiAgICAgICAgYlxuICAgICAgICAgIC5zZXRCdXR0b25UZXh0KCdSZXNldCcpXG4gICAgICAgICAgLnNldFdhcm5pbmcoKVxuICAgICAgICAgIC5vbkNsaWNrKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IG9rID0gYXdhaXQgY29uZmlybSh0aGlzLmFwcCwgeyB0aXRsZTogJ1Jlc2V0IHNldHRpbmdzJywgbWVzc2FnZTogJ1Jlc2V0IGV2ZXJ5IE1lZXRpbmcgTWVyZ2Ugc2V0dGluZyB0byBpdHMgZGVmYXVsdD8gVGhpcyBjYW5ub3QgYmUgdW5kb25lLicsIGFjdGlvbjogJ1Jlc2V0JywgZGFuZ2VyOiB0cnVlIH0pO1xuICAgICAgICAgICAgaWYgKCFvaykgcmV0dXJuO1xuICAgICAgICAgICAgYXdhaXQgdGhpcy5wbHVnaW4ucmVzZXRTZXR0aW5ncygpO1xuICAgICAgICAgICAgdGhpcy5kaXNwbGF5KCk7XG4gICAgICAgICAgfSksXG4gICAgICApO1xuICB9XG59XG4iLCAiLy8gVGhlIGBoZWxlbml0ZWAgbW9kdWxlIHdoZW4gdGhlIHBsdWdpbiBydW5zIGluIEhlbGVuaXRlOyBpbiBPYnNpZGlhbiBpdCBpcyBtaXNzaW5nIGFuZCBPYnNpZGlhbidzIG93biBVSSBpcyB1c2VkLlxuaW1wb3J0IHsgTW9kYWwsIE5vdGljZSwgU2V0dGluZywgdHlwZSBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5cbmV4cG9ydCB0eXBlIEhlbGVuaXRlID0gdHlwZW9mIGltcG9ydCgnaGVsZW5pdGUnKTtcblxuZXhwb3J0IGNvbnN0IGhlbDogSGVsZW5pdGUgfCB1bmRlZmluZWQgPSAoKCkgPT4ge1xuICB0cnkge1xuICAgIHJldHVybiByZXF1aXJlKCdoZWxlbml0ZScpIGFzIEhlbGVuaXRlO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gdW5kZWZpbmVkO1xuICB9XG59KSgpO1xuXG5leHBvcnQgaW50ZXJmYWNlIFByb2dyZXNzIHtcbiAgc2V0VGV4dCh0ZXh0OiBzdHJpbmcpOiB2b2lkO1xuICBoaWRlKCk6IHZvaWQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBub3RpZnkodGV4dDogc3RyaW5nLCBraW5kOiAnaW5mbycgfCAnc3VjY2VzcycgfCAnZXJyb3InID0gJ2luZm8nLCB0aW1lb3V0TXM/OiBudW1iZXIpOiBQcm9ncmVzcyB7XG4gIGlmIChoZWwpIHJldHVybiBoZWwudWkubm90aWNlKHRleHQsIHsga2luZCwgLi4uKHRpbWVvdXRNcyA9PT0gdW5kZWZpbmVkID8ge30gOiB7IHRpbWVvdXRNcyB9KSB9KTtcbiAgLy8gaGVsLWlnbm9yZSBjb250cm9sOiBPYnNpZGlhbiBoYXMgbm8gaGVsZW5pdGUgbW9kdWxlOyBpdHMgTm90aWNlIGlzIHRoZSBmYWxsYmFja1xuICBjb25zdCBuID0gbmV3IE5vdGljZSh0ZXh0LCB0aW1lb3V0TXMpO1xuICByZXR1cm4geyBzZXRUZXh0OiAodCkgPT4gbi5zZXRNZXNzYWdlKHQpLCBoaWRlOiAoKSA9PiBuLmhpZGUoKSB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY29uZmlybShhcHA6IEFwcCwgbzogeyB0aXRsZTogc3RyaW5nOyBtZXNzYWdlOiBzdHJpbmc7IGFjdGlvbjogc3RyaW5nOyBkYW5nZXI/OiBib29sZWFuIH0pOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgaWYgKGhlbCkgcmV0dXJuIGhlbC51aS5jb25maXJtKGFwcCwgbyk7XG4gIHJldHVybiBuZXcgUHJvbWlzZSgocmVzb2x2ZSkgPT4ge1xuICAgIGxldCBhbnN3ZXIgPSBmYWxzZTtcbiAgICBjb25zdCBtb2RhbCA9IG5ldyBNb2RhbChhcHApO1xuICAgIG1vZGFsLnRpdGxlRWwuc2V0VGV4dChvLnRpdGxlKTtcbiAgICBtb2RhbC5jb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7IHRleHQ6IG8ubWVzc2FnZSB9KTtcbiAgICBuZXcgU2V0dGluZyhtb2RhbC5jb250ZW50RWwpXG4gICAgICAuYWRkQnV0dG9uKChiKSA9PiBiLnNldEJ1dHRvblRleHQoJ0NhbmNlbCcpLm9uQ2xpY2soKCkgPT4gbW9kYWwuY2xvc2UoKSkpXG4gICAgICAuYWRkQnV0dG9uKChiKSA9PiB7XG4gICAgICAgIGIuc2V0QnV0dG9uVGV4dChvLmFjdGlvbikub25DbGljaygoKSA9PiB7XG4gICAgICAgICAgYW5zd2VyID0gdHJ1ZTtcbiAgICAgICAgICBtb2RhbC5jbG9zZSgpO1xuICAgICAgICB9KTtcbiAgICAgICAgaWYgKG8uZGFuZ2VyKSBiLnNldFdhcm5pbmcoKTtcbiAgICAgICAgZWxzZSBiLnNldEN0YSgpO1xuICAgICAgfSk7XG4gICAgbW9kYWwub25DbG9zZSA9ICgpID0+IHJlc29sdmUoYW5zd2VyKTtcbiAgICBtb2RhbC5vcGVuKCk7XG4gIH0pO1xufVxuXG4vKiogQSBzZXR0aW5ncyBzZWN0aW9uOiBIZWxlbml0ZSdzIHBhcnQsIG9yIGFuIE9ic2lkaWFuIGhlYWRpbmcgcm93LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNlY3Rpb24ocGFyZW50OiBIVE1MRWxlbWVudCwgaGVhZGluZzogc3RyaW5nLCBkZXNjPzogc3RyaW5nKTogSFRNTEVsZW1lbnQge1xuICBpZiAoaGVsKSByZXR1cm4gaGVsLnVpLnNldHRpbmdzLnNlY3Rpb24ocGFyZW50LCBoZWFkaW5nLCBkZXNjID8geyBkZXNjIH0gOiB1bmRlZmluZWQpO1xuICBjb25zdCByb3cgPSBuZXcgU2V0dGluZyhwYXJlbnQpLnNldE5hbWUoaGVhZGluZykuc2V0SGVhZGluZygpO1xuICBpZiAoZGVzYykgcm93LnNldERlc2MoZGVzYyk7XG4gIHJldHVybiBwYXJlbnQ7XG59XG4iLCAiLy8gT25lIGNvbWJpbmVkIHN1bW1hcnkgZnJvbSBhIG1lZXRpbmcgbm90ZSdzIHNvdXJjZSBibG9ja3MuIFRleHQgb25seTsgbWFpbi50cyBydW5zIHRoZSBvcHRpb25hbCBjb21tYW5kIGFuZCB3cml0ZXMuXG5pbXBvcnQgeyBkaWNlT2YgfSBmcm9tICcuL21hdGNoJztcbmltcG9ydCB7IGVzY2FwZU1hcmtlcnMsIGZpbmRCbG9ja3MsIGlzRW1wdHlCbG9jaywgcmVwbGFjZUlubmVyLCBzcGxpdEZyb250bWF0dGVyLCB0eXBlIEJsb2NrIH0gZnJvbSAnLi9tYXJrZG93bic7XG5cbmV4cG9ydCBjb25zdCBTVU1NQVJZID0gJ01FRVRJTkcgU1VNTUFSWSc7XG5cbi8qKiBUaGUgbm90ZSdzIGZpbGxlZCBzb3VyY2UgYmxvY2tzLCBpbiB0aGUgb3JkZXIgdGhleSBhcHBlYXIuICovXG5leHBvcnQgZnVuY3Rpb24gc291cmNlQmxvY2tzKHRleHQ6IHN0cmluZywgbmFtZXM6IHN0cmluZ1tdKTogQmxvY2tbXSB7XG4gIGNvbnN0IHdhbnQgPSBuZXcgU2V0KG5hbWVzLm1hcCgobikgPT4gbi50cmltKCkudG9VcHBlckNhc2UoKSkpO1xuICBjb25zdCBzZWVuID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIHJldHVybiBmaW5kQmxvY2tzKHNwbGl0RnJvbnRtYXR0ZXIodGV4dCkuYm9keSkuZmlsdGVyKChiKSA9PiB7XG4gICAgaWYgKCF3YW50LmhhcyhiLm5hbWUpIHx8IGlzRW1wdHlCbG9jayhiKSB8fCBzZWVuLmhhcyhiLm5hbWUpKSByZXR1cm4gZmFsc2U7XG4gICAgc2Vlbi5hZGQoYi5uYW1lKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfSk7XG59XG5cbi8qKiBBIHNob3J0IGZpbmdlcnByaW50IG9mIHRoZSBzb3VyY2VzIChGTlYtMWEpLCBzbyB0aGUgc3VtbWFyeSBpcyB3cml0dGVuIGFnYWluIG9ubHkgd2hlbiB0aGV5IGNoYW5nZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzb3VyY2VIYXNoKGJsb2NrczogQmxvY2tbXSk6IHN0cmluZyB7XG4gIGxldCBoID0gMHg4MTFjOWRjNTtcbiAgY29uc3QgdGV4dCA9IGJsb2Nrcy5tYXAoKGIpID0+IGAke2IubmFtZX1cXHUwMDAwJHtiLmlubmVyLnRyaW0oKX1gKS5qb2luKCdcXHUwMDAxJyk7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgdGV4dC5sZW5ndGg7IGkrKykge1xuICAgIGggXj0gdGV4dC5jaGFyQ29kZUF0KGkpO1xuICAgIGggPSBNYXRoLmltdWwoaCwgMHgwMTAwMDE5MykgPj4+IDA7XG4gIH1cbiAgcmV0dXJuIGgudG9TdHJpbmcoMTYpLnBhZFN0YXJ0KDgsICcwJyk7XG59XG5cbmludGVyZmFjZSBJdGVtIHtcbiAgdGV4dDogc3RyaW5nO1xuICAvKiogbnVsbDogbm90IGEgY2hlY2tib3guICovXG4gIGNoZWNrZWQ6IGJvb2xlYW4gfCBudWxsO1xuICAvKiogSW5kZW50ZWQgbGluZXMgdW5kZXIgdGhlIGl0ZW0gKHN1Yi1idWxsZXRzLCBjb250aW51YXRpb24pLCBhcyB3cml0dGVuLiAqL1xuICBjaGlsZHJlbjogc3RyaW5nW107XG59XG5cbmludGVyZmFjZSBHcm91cCB7XG4gIGtleTogc3RyaW5nO1xuICB0aXRsZTogc3RyaW5nO1xuICBpdGVtczogSXRlbVtdO1xufVxuXG5jb25zdCBCVUxMRVQgPSAvXihcXHN7MCwxfSkoPzpbLSorXXxcXGQrWy4pXSlcXHMrKD86XFxbKFsgeFhdKVxcXVxccyspPyguKikkLztcblxuLyoqIFdvcmRzIG9ubHk6IG5vIG1hcmtkb3duLCBsaW5rcyByZWR1Y2VkIHRvIHRoZWlyIHRleHQsIGxvd2VyIGNhc2UuICovXG5leHBvcnQgZnVuY3Rpb24gaXRlbUtleSh0ZXh0OiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gdGV4dFxuICAgIC5yZXBsYWNlKC9cXFtcXFsoW15cXF18XSpcXHwpPyhbXlxcXV0qKVxcXVxcXS9nLCAnJDInKVxuICAgIC5yZXBsYWNlKC9cXFsoW15cXF1dKilcXF1cXChbXildKlxcKS9nLCAnJDEnKVxuICAgIC50b0xvd2VyQ2FzZSgpXG4gICAgLnJlcGxhY2UoL1teXFxwe0x9XFxwe059XSsvZ3UsICcnKTtcbn1cblxuY29uc3QgaGVhZEtleSA9ICh0aXRsZTogc3RyaW5nKTogc3RyaW5nID0+IHRpdGxlLnRvTG93ZXJDYXNlKCkucmVwbGFjZSgvW15cXHB7TH1cXHB7Tn1dKy9ndSwgJyAnKS50cmltKCk7XG5cbi8qKiBBIGJsb2NrJ3MgdGV4dCBhcyBoZWFkZWQgZ3JvdXBzIG9mIGl0ZW1zLiBUZXh0IGJlZm9yZSBhbnkgaGVhZGluZyBpcyBhIGdyb3VwIHdpdGggYW4gZW1wdHkgdGl0bGUuICovXG5mdW5jdGlvbiBwYXJzZVNvdXJjZShpbm5lcjogc3RyaW5nKTogR3JvdXBbXSB7XG4gIGNvbnN0IGdyb3VwczogR3JvdXBbXSA9IFt7IGtleTogJycsIHRpdGxlOiAnJywgaXRlbXM6IFtdIH1dO1xuICBsZXQgaXRlbTogSXRlbSB8IG51bGwgPSBudWxsO1xuICBmb3IgKGNvbnN0IHJhdyBvZiBpbm5lci5zcGxpdCgnXFxuJykpIHtcbiAgICBjb25zdCBsaW5lID0gcmF3LnJlcGxhY2UoL1xccyskLywgJycpO1xuICAgIGlmICghbGluZS50cmltKCkpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGggPSAvXlxcc3swLDN9I3sxLDZ9XFxzKyguKj8pXFxzKiMqJC8uZXhlYyhsaW5lKSA/PyAvXlxccypcXCpcXCooW14qXSs/KTo/XFwqXFwqOj9cXHMqJC8uZXhlYyhsaW5lKTtcbiAgICBpZiAoaCkge1xuICAgICAgY29uc3QgdGl0bGUgPSBoWzFdLnJlcGxhY2UoLzokLywgJycpLnRyaW0oKTtcbiAgICAgIGdyb3Vwcy5wdXNoKHsga2V5OiBoZWFkS2V5KHRpdGxlKSwgdGl0bGUsIGl0ZW1zOiBbXSB9KTtcbiAgICAgIGl0ZW0gPSBudWxsO1xuICAgICAgY29udGludWU7XG4gICAgfVxuICAgIGNvbnN0IGIgPSBCVUxMRVQuZXhlYyhsaW5lKTtcbiAgICBjb25zdCBncm91cCA9IGdyb3Vwc1tncm91cHMubGVuZ3RoIC0gMV07XG4gICAgaWYgKGIpIHtcbiAgICAgIGl0ZW0gPSB7IHRleHQ6IGJbM10udHJpbSgpLCBjaGVja2VkOiBiWzJdID09PSB1bmRlZmluZWQgPyBudWxsIDogYlsyXSAhPT0gJyAnLCBjaGlsZHJlbjogW10gfTtcbiAgICAgIGdyb3VwLml0ZW1zLnB1c2goaXRlbSk7XG4gICAgfSBlbHNlIGlmIChpdGVtICYmIC9eXFxzLy50ZXN0KGxpbmUpKSBpdGVtLmNoaWxkcmVuLnB1c2gobGluZSk7XG4gICAgZWxzZSB7XG4gICAgICBpdGVtID0geyB0ZXh0OiBsaW5lLnRyaW0oKSwgY2hlY2tlZDogbnVsbCwgY2hpbGRyZW46IFtdIH07XG4gICAgICBncm91cC5pdGVtcy5wdXNoKGl0ZW0pO1xuICAgIH1cbiAgfVxuICByZXR1cm4gZ3JvdXBzLmZpbHRlcigoZykgPT4gZy5pdGVtcy5sZW5ndGgpO1xufVxuXG4vKiogU2ltaWxhciBpdGVtcyAoYnkgYHRocmVzaG9sZGAsIDAgdG8gMSkgYXJlIG9uZTogdGhlIGxvbmdlciB0ZXh0LCBjaGVja2VkIGlmIGFueSBjb3B5IGlzLCBldmVyeSBkaXN0aW5jdCBzdWItbGluZS4gKi9cbmZ1bmN0aW9uIGFkZEl0ZW0oaXRlbXM6IEl0ZW1bXSwgbmV4dDogSXRlbSwgdGhyZXNob2xkOiBudW1iZXIpOiB2b2lkIHtcbiAgY29uc3QgayA9IGl0ZW1LZXkobmV4dC50ZXh0KTtcbiAgY29uc3Qgc2FtZSA9IGl0ZW1zLmZpbmQoKGkpID0+IGRpY2VPZihpdGVtS2V5KGkudGV4dCksIGspID49IHRocmVzaG9sZCk7XG4gIGlmICghc2FtZSkge1xuICAgIGl0ZW1zLnB1c2goeyAuLi5uZXh0LCBjaGlsZHJlbjogWy4uLm5leHQuY2hpbGRyZW5dIH0pO1xuICAgIHJldHVybjtcbiAgfVxuICBpZiAobmV4dC50ZXh0Lmxlbmd0aCA+IHNhbWUudGV4dC5sZW5ndGgpIHNhbWUudGV4dCA9IG5leHQudGV4dDtcbiAgaWYgKHNhbWUuY2hlY2tlZCAhPT0gbnVsbCB8fCBuZXh0LmNoZWNrZWQgIT09IG51bGwpIHNhbWUuY2hlY2tlZCA9ICEhc2FtZS5jaGVja2VkIHx8ICEhbmV4dC5jaGVja2VkO1xuICBmb3IgKGNvbnN0IGMgb2YgbmV4dC5jaGlsZHJlbikgaWYgKCFzYW1lLmNoaWxkcmVuLnNvbWUoKHgpID0+IGl0ZW1LZXkoeCkgPT09IGl0ZW1LZXkoYykpKSBzYW1lLmNoaWxkcmVuLnB1c2goYyk7XG59XG5cbi8qKlxuICogVGhlIG1vZGVsLWZyZWUgc3VtbWFyeTogZm9yIGVhY2ggaGVhZGluZyBpbiBhbnkgc291cmNlIChpbiB0aGUgb3JkZXIgZmlyc3Qgc2VlbiksIGV2ZXJ5IGl0ZW0gZnJvbSBldmVyeSBzb3VyY2UgdW5kZXJcbiAqIGl0LCBuZWFyLWR1cGxpY2F0ZXMgKHNpbWlsYXJpdHkgYXQgbGVhc3QgYHRocmVzaG9sZGApIGtlcHQgb25jZS4gVGhlIHJlc3VsdCBuZXZlciBjb250YWlucyBhIGNvbW1lbnQgbWFya2VyLlxuICovXG5leHBvcnQgZnVuY3Rpb24gbW9kZWxGcmVlU3VtbWFyeShibG9ja3M6IEJsb2NrW10sIHRocmVzaG9sZCA9IDAuODUpOiBzdHJpbmcge1xuICBjb25zdCBncm91cHM6IEdyb3VwW10gPSBbXTtcbiAgZm9yIChjb25zdCBibG9jayBvZiBibG9ja3MpIHtcbiAgICBmb3IgKGNvbnN0IGcgb2YgcGFyc2VTb3VyY2UoYmxvY2suaW5uZXIpKSB7XG4gICAgICBsZXQgaW50byA9IGdyb3Vwcy5maW5kKCh4KSA9PiB4LmtleSA9PT0gZy5rZXkpO1xuICAgICAgaWYgKCFpbnRvKSBncm91cHMucHVzaCgoaW50byA9IHsga2V5OiBnLmtleSwgdGl0bGU6IGcudGl0bGUsIGl0ZW1zOiBbXSB9KSk7XG4gICAgICBmb3IgKGNvbnN0IGl0ZW0gb2YgZy5pdGVtcykgYWRkSXRlbShpbnRvLml0ZW1zLCBpdGVtLCB0aHJlc2hvbGQpO1xuICAgIH1cbiAgfVxuICBjb25zdCBvdXQ6IHN0cmluZ1tdID0gW107XG4gIGZvciAoY29uc3QgZyBvZiBncm91cHMpIHtcbiAgICBpZiAob3V0Lmxlbmd0aCkgb3V0LnB1c2goJycpO1xuICAgIGlmIChnLnRpdGxlKSBvdXQucHVzaChgIyMjIyAke2cudGl0bGV9YCwgJycpO1xuICAgIGZvciAoY29uc3QgaSBvZiBnLml0ZW1zKSB7XG4gICAgICBvdXQucHVzaChgLSAke2kuY2hlY2tlZCA9PT0gbnVsbCA/ICcnIDogaS5jaGVja2VkID8gJ1t4XSAnIDogJ1sgXSAnfSR7aS50ZXh0fWApO1xuICAgICAgZm9yIChjb25zdCBjIG9mIGkuY2hpbGRyZW4pIG91dC5wdXNoKC9eXFxzezIsfS8udGVzdChjKSA/IGMgOiBgICAke2MudHJpbSgpfWApO1xuICAgIH1cbiAgfVxuICByZXR1cm4gZXNjYXBlTWFya2VycyhvdXQuam9pbignXFxuJykpO1xufVxuXG4vKiogVGhlIHByb21wdCBzZW50IHRvIHRoZSBzdW1tYXJ5IGNvbW1hbmQgb24gc3RkaW4uICovXG5leHBvcnQgZnVuY3Rpb24gY29tbWFuZFByb21wdChibG9ja3M6IEJsb2NrW10pOiBzdHJpbmcge1xuICBjb25zdCBwYXJ0cyA9IGJsb2Nrcy5tYXAoKGIpID0+IGA9PT0gJHtiLm5hbWV9ID09PVxcbiR7Yi5pbm5lci50cmltKCl9YCk7XG4gIHJldHVybiBbXG4gICAgJ1NldmVyYWwgdG9vbHMgc3VtbWFyaXplZCB0aGUgc2FtZSBtZWV0aW5nLiBDb21iaW5lIHRoZWlyIHN1bW1hcmllcyBpbnRvIG9uZS4nLFxuICAgICdXcml0ZSBtYXJrZG93biBvbmx5OiAjIyMjIGhlYWRpbmdzIChmb3IgZXhhbXBsZSBLZXkgT3V0Y29tZXMsIERlY2lzaW9ucywgQWN0aW9uIEl0ZW1zKSB3aXRoIGJ1bGxldCBwb2ludHMgdW5kZXIgdGhlbS4nLFxuICAgICdLZWVwIGV2ZXJ5IGRpc3RpbmN0IGZhY3QsIGRlY2lzaW9uIGFuZCBhY3Rpb24gaXRlbSBvbmNlOyBtZXJnZSBpdGVtcyB0aGF0IHNheSB0aGUgc2FtZSB0aGluZy4gS2VlcCB0aGUgb3duZXIgYW5kIGR1ZScsXG4gICAgJ2RhdGUgb2YgYW4gYWN0aW9uIGl0ZW0sIGFuZCB3cml0ZSBhY3Rpb24gaXRlbXMgYXMgXCItIFsgXSBcIiBjaGVja2JveGVzIChcIi0gW3hdIFwiIHdoZW4gYSBzb3VyY2UgbWFya3Mgb25lIGRvbmUpLicsXG4gICAgJ0RvIG5vdCBhZGQgYSB0aXRsZSwgYW4gaW50cm9kdWN0aW9uIG9yIGFueXRoaW5nIHRoYXQgaXMgbm90IGluIHRoZSBzb3VyY2VzLiBEbyBub3QgdXNlIEhUTUwgY29tbWVudHMuJyxcbiAgICAnJyxcbiAgICAuLi5wYXJ0cyxcbiAgXS5qb2luKCdcXG4nKTtcbn1cblxuLyoqIEEgY29tbWFuZCdzIGFuc3dlciBhcyBibG9jayBjb250ZW50OiBhIHdyYXBwaW5nIGNvZGUgZmVuY2UgcmVtb3ZlZCwgY29tbWVudCBtYXJrZXJzIGVzY2FwZWQuIFRocm93cyB3aGVuIGVtcHR5LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNsZWFuQ29tbWFuZE91dHB1dChvdXQ6IHN0cmluZyk6IHN0cmluZyB7XG4gIGxldCB0ZXh0ID0gb3V0LnRyaW0oKTtcbiAgY29uc3QgZmVuY2VkID0gL15gYGAoPzptYXJrZG93bnxtZCk/XFxzKlxcbihbXFxzXFxTXSo/KVxcbmBgYCQvLmV4ZWModGV4dCk7XG4gIGlmIChmZW5jZWQpIHRleHQgPSBmZW5jZWRbMV0udHJpbSgpO1xuICBpZiAoIXRleHQpIHRocm93IG5ldyBFcnJvcigndGhlIGNvbW1hbmQgd3JvdGUgbm90aGluZycpO1xuICByZXR1cm4gZXNjYXBlTWFya2Vycyh0ZXh0KTtcbn1cblxuLyoqIFRoZSBibG9jaydzIGNvbnRlbnQ6IGEgbGluZSBuYW1pbmcgdGhlIHNvdXJjZXMsIHRoZW4gdGhlIHN1bW1hcnkuICovXG5leHBvcnQgZnVuY3Rpb24gc3VtbWFyeUNvbnRlbnQoc3VtbWFyeTogc3RyaW5nLCBibG9ja3M6IEJsb2NrW10pOiBzdHJpbmcge1xuICBjb25zdCBuYW1lcyA9IGJsb2Nrcy5tYXAoKGIpID0+IGIubmFtZS50b0xvd2VyQ2FzZSgpLnJlcGxhY2UoL1xcYlxcdy9nLCAoYykgPT4gYy50b1VwcGVyQ2FzZSgpKSk7XG4gIHJldHVybiBgKkNvbWJpbmVkIGZyb20gJHtuYW1lcy5qb2luKCcgYW5kICcpfS4qXFxuXFxuJHtzdW1tYXJ5LnRyaW0oKX1gO1xufVxuXG4vKipcbiAqIGB0ZXh0YCB3aXRoIHRoZSBzdW1tYXJ5IGJsb2NrIGhvbGRpbmcgYGNvbnRlbnRgLiBBbiBleGlzdGluZyBibG9jaydzIGluc2lkZSBpcyByZXBsYWNlZCBhbmQgbm90aGluZyBlbHNlIGNoYW5nZXM7IGFcbiAqIG5vdGUgd2l0aG91dCBvbmUgZ2V0cyBgIyMjIFN1bW1hcnlgIGFuZCB0aGUgYmxvY2sgYWZ0ZXIgaXRzIGZyb250bWF0dGVyIGFuZCB0aXRsZSBsaW5lLlxuICovXG5leHBvcnQgZnVuY3Rpb24gd3JpdGVTdW1tYXJ5KHRleHQ6IHN0cmluZywgY29udGVudDogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3QgeyBmcm9udG1hdHRlciwgYm9keSB9ID0gc3BsaXRGcm9udG1hdHRlcih0ZXh0KTtcbiAgY29uc3Qgc2FmZSA9IGVzY2FwZU1hcmtlcnMoY29udGVudCk7XG4gIGNvbnN0IGV4aXN0aW5nID0gZmluZEJsb2Nrcyhib2R5KS5maW5kKChiKSA9PiBiLm5hbWUgPT09IFNVTU1BUlkpO1xuICBpZiAoZXhpc3RpbmcpIHJldHVybiBmcm9udG1hdHRlciArIHJlcGxhY2VJbm5lcihib2R5LCBleGlzdGluZywgc2FmZSk7XG4gIGNvbnN0IGJsb2NrID0gYCMjIyBTdW1tYXJ5XFxuPCEtLSBCRUdJTiAke1NVTU1BUll9IC0tPlxcbiR7c2FmZS50cmltKCl9XFxuPCEtLSBFTkQgJHtTVU1NQVJZfSAtLT5cXG5gO1xuICBjb25zdCB0aXRsZSA9IC9eKFxccypcXG4pKiNbIFxcdF1bXlxcbl0qKFxcbnwkKS8uZXhlYyhib2R5KTtcbiAgaWYgKHRpdGxlKSB7XG4gICAgY29uc3QgYWZ0ZXIgPSBib2R5LnNsaWNlKHRpdGxlWzBdLmxlbmd0aCk7XG4gICAgcmV0dXJuIGAke2Zyb250bWF0dGVyfSR7dGl0bGVbMF19JHt0aXRsZVsyXSA/ICcnIDogJ1xcbid9XFxuJHtibG9ja30ke2FmdGVyLnRyaW0oKSA/IGBcXG4ke2FmdGVyLnJlcGxhY2UoL15cXG4rLywgJycpfWAgOiAnJ31gO1xuICB9XG4gIHJldHVybiBgJHtmcm9udG1hdHRlcn0ke2Jsb2NrfSR7Ym9keS50cmltKCkgPyBgXFxuJHtib2R5LnJlcGxhY2UoL15cXG4rLywgJycpfWAgOiAnJ31gO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFNvdXJjZVJhbmdlIHtcbiAgbmFtZTogc3RyaW5nO1xuICAvKiogMC1iYXNlZCBsaW5lIG9mIHRoZSBgIyMjYCBoZWFkaW5nIG92ZXIgdGhlIGJsb2NrLiAqL1xuICBoZWFkaW5nOiBudW1iZXI7XG4gIC8qKiAwLWJhc2VkIGxhc3QgbGluZSBvZiB0aGUgYmxvY2sgKGl0cyBFTkQgbWFya2VyKS4gKi9cbiAgdG86IG51bWJlcjtcbn1cblxuLyoqXG4gKiBXaGVyZSBlYWNoIHNvdXJjZSBibG9jayBzaXRzLCBieSBsaW5lLCB3aXRoIHRoZSBoZWFkaW5nIHJpZ2h0IGFib3ZlIGl0IChvbmx5IGJsYW5rIGxpbmVzIGJldHdlZW4pLiBSZWFkaW5nIHZpZXcgaGlkZXNcbiAqIHRoZSBsaW5lcyBhZnRlciBzdWNoIGEgaGVhZGluZyB1bnRpbCB0aGUgdXNlciBvcGVucyB0aGVtOyBhIGJsb2NrIHdpdGggbm8gaGVhZGluZyBvZiBpdHMgb3duIGlzIG5ldmVyIGhpZGRlbi5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNvdXJjZVJhbmdlcyh0ZXh0OiBzdHJpbmcsIG5hbWVzOiBzdHJpbmdbXSk6IFNvdXJjZVJhbmdlW10ge1xuICBjb25zdCB3YW50ID0gbmV3IFNldChuYW1lcy5tYXAoKG4pID0+IG4udHJpbSgpLnRvVXBwZXJDYXNlKCkpKTtcbiAgY29uc3QgbGluZUF0ID0gKG9mZnNldDogbnVtYmVyKSA9PiB0ZXh0LnNsaWNlKDAsIG9mZnNldCkuc3BsaXQoJ1xcbicpLmxlbmd0aCAtIDE7XG4gIGNvbnN0IGxpbmVzID0gdGV4dC5zcGxpdCgnXFxuJyk7XG4gIGNvbnN0IG91dDogU291cmNlUmFuZ2VbXSA9IFtdO1xuICBmb3IgKGNvbnN0IGIgb2YgZmluZEJsb2Nrcyh0ZXh0KSkge1xuICAgIGlmICghd2FudC5oYXMoYi5uYW1lKSkgY29udGludWU7XG4gICAgbGV0IGggPSBsaW5lQXQoYi5zdGFydCkgLSAxO1xuICAgIHdoaWxlIChoID49IDAgJiYgIWxpbmVzW2hdLnRyaW0oKSkgaC0tO1xuICAgIGlmIChoIDwgMCB8fCAhL14jezEsNn1bIFxcdF0rXFxTLy50ZXN0KGxpbmVzW2hdKSkgY29udGludWU7XG4gICAgb3V0LnB1c2goeyBuYW1lOiBiLm5hbWUsIGhlYWRpbmc6IGgsIHRvOiBsaW5lQXQoYi5lbmQpIH0pO1xuICB9XG4gIHJldHVybiBvdXQ7XG59XG4iLCAiLy8gVGhlIHJldmlldyB2aWV3OiBjYW5kaWRhdGUgcGFpcnMgb2YgZHVwbGljYXRlIG1lZXRpbmcgbm90ZXMsIGVhY2ggd2l0aCBNZXJnZSBhbmQgS2VlcCBzZXBhcmF0ZS4gVHdvIHNjcmVlbnMsIHRoZSBsaXN0XG4vLyBhbmQgb25lIHBhaXIsIGtlcHQgaW4gdGhlIHZpZXcgc3RhdGUgc28gdGhlIHRhYidzIEJhY2sgYW5kIEZvcndhcmQgYnV0dG9ucyBtb3ZlIGJldHdlZW4gdGhlbS5cbmltcG9ydCB7IEl0ZW1WaWV3LCBLZXltYXAsIFNldHRpbmcsIFRGaWxlLCB0eXBlIFZpZXdTdGF0ZVJlc3VsdCwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgeyBMb2FkaW5nTGluZSwgUGFuZVdhdGNoIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgeyBEdXBsaWNhdGVQYWlyLCBNZXJnZVJlc3VsdCB9IGZyb20gJy4vbWFpbic7XG5pbXBvcnQgeyBjb25maXJtLCBoZWwsIG5vdGlmeSB9IGZyb20gJy4vdWknO1xuXG5leHBvcnQgY29uc3QgVklFV19UWVBFID0gJ21lZXRpbmctbWVyZ2UtcmV2aWV3JztcblxuZXhwb3J0IGludGVyZmFjZSBSZXZpZXdIb3N0IHtcbiAgZmluZER1cGxpY2F0ZXMoKTogUHJvbWlzZTxEdXBsaWNhdGVQYWlyW10+O1xuICBtZXJnZShhOiBzdHJpbmcsIGI6IHN0cmluZyk6IFByb21pc2U8TWVyZ2VSZXN1bHQ+O1xuICBrZWVwU2VwYXJhdGUoYTogc3RyaW5nLCBiOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBpc01lZXRpbmdGaWxlKGZpbGU6IFRGaWxlKTogYm9vbGVhbjtcbn1cblxuaW50ZXJmYWNlIFN0YXRlIHtcbiAgYT86IHN0cmluZztcbiAgYj86IHN0cmluZztcbn1cblxuY29uc3QgUkVGUkVTSF9ERUxBWV9NUyA9IDEwMDA7XG5jb25zdCBlcnJvclRleHQgPSAoZTogdW5rbm93bik6IHN0cmluZyA9PiAoZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpKTtcbmNvbnN0IHByZXR0eSA9IChuYW1lOiBzdHJpbmcpOiBzdHJpbmcgPT4gbmFtZS50b0xvd2VyQ2FzZSgpLnJlcGxhY2UoL1xcYlxcdy9nLCAoYykgPT4gYy50b1VwcGVyQ2FzZSgpKTtcblxuZXhwb3J0IGZ1bmN0aW9uIHJlYXNvblRleHQocDogRHVwbGljYXRlUGFpcik6IHN0cmluZyB7XG4gIGlmIChwLnJlYXNvbiA9PT0gJ2V2ZW50LWlkJykgcmV0dXJuICdTYW1lIGNhbGVuZGFyIGV2ZW50JztcbiAgaWYgKHAucmVhc29uID09PSAndGltZScpIHJldHVybiBwLm1pbnV0ZXMgPyBgU3RhcnQgJHtwLm1pbnV0ZXN9IG1pbiBhcGFydGAgOiAnU2FtZSBzdGFydCB0aW1lJztcbiAgcmV0dXJuIGBUaXRsZXMgJHtNYXRoLnJvdW5kKHAuc2NvcmUgKiAxMDApfSUgYWxpa2VgO1xufVxuXG5leHBvcnQgY2xhc3MgUmV2aWV3VmlldyBleHRlbmRzIEl0ZW1WaWV3IHtcbiAgcHJpdmF0ZSBhOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBiOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBwYWlyczogRHVwbGljYXRlUGFpcltdIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZXJyb3I6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICAvKiogUGF0aHMgb2YgcGFpcnMgYmVpbmcgbWVyZ2VkIG9yIGtlcHQgc2VwYXJhdGUsIHNvIHRoZWlyIGJ1dHRvbnMgc2hvdyBidXN5LiAqL1xuICBwcml2YXRlIGJ1c3kgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgcHJpdmF0ZSB3YXRjaDogUGFuZVdhdGNoIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbG9hZGluZzogTG9hZGluZ0xpbmUgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzY2FuID0gMDtcbiAgcHJpdmF0ZSByZWZyZXNoVGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldFRpbWVvdXQ+IHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBob3N0OiBSZXZpZXdIb3N0KSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBWSUVXX1RZUEU7XG4gIH1cblxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiAnRHVwbGljYXRlIG1lZXRpbmdzJztcbiAgfVxuXG4gIGdldEljb24oKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ2NvcHknO1xuICB9XG5cbiAgZ2V0U3RhdGUoKTogUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICAgIHJldHVybiB0aGlzLmEgJiYgdGhpcy5iID8geyBhOiB0aGlzLmEsIGI6IHRoaXMuYiB9IDoge307XG4gIH1cblxuICBhc3luYyBzZXRTdGF0ZShzdGF0ZTogdW5rbm93biwgcmVzdWx0OiBWaWV3U3RhdGVSZXN1bHQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBzID0gKHN0YXRlID8/IHt9KSBhcyBTdGF0ZTtcbiAgICB0aGlzLmEgPSB0eXBlb2Ygcy5hID09PSAnc3RyaW5nJyA/IHMuYSA6IG51bGw7XG4gICAgdGhpcy5iID0gdHlwZW9mIHMuYiA9PT0gJ3N0cmluZycgPyBzLmIgOiBudWxsO1xuICAgIHRoaXMuZHJhdygpO1xuICAgIHJlc3VsdC5oaXN0b3J5ID0gdHJ1ZTtcbiAgICBhd2FpdCBzdXBlci5zZXRTdGF0ZShzdGF0ZSwgcmVzdWx0KTtcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoaGVsKSB0aGlzLndhdGNoID0gaGVsLnVpLndhdGNoUGFuZSh0aGlzLmNvbnRlbnRFbCwgKCkgPT4gdGhpcy5kcmF3KCkpO1xuICAgIGNvbnN0IGxhdGVyID0gKGZpbGU6IHVua25vd24pID0+IHtcbiAgICAgIGlmIChmaWxlIGluc3RhbmNlb2YgVEZpbGUgJiYgZmlsZS5leHRlbnNpb24gPT09ICdtZCcpIHRoaXMucmVmcmVzaFNvb24oKTtcbiAgICB9O1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLm9uKCdjaGFuZ2VkJywgKGZpbGUpID0+IHRoaXMuaG9zdC5pc01lZXRpbmdGaWxlKGZpbGUpICYmIHRoaXMucmVmcmVzaFNvb24oKSkpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh0aGlzLmFwcC52YXVsdC5vbignZGVsZXRlJywgbGF0ZXIpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAudmF1bHQub24oJ3JlbmFtZScsIGxhdGVyKSk7XG4gICAgdGhpcy5kcmF3KCk7XG4gICAgdm9pZCB0aGlzLnJlZnJlc2goKTtcbiAgfVxuXG4gIGFzeW5jIG9uQ2xvc2UoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy53YXRjaD8uc3RvcCgpO1xuICAgIGlmICh0aGlzLnJlZnJlc2hUaW1lcikgY2xlYXJUaW1lb3V0KHRoaXMucmVmcmVzaFRpbWVyKTtcbiAgfVxuXG4gIG9uUmVzaXplKCk6IHZvaWQge1xuICAgIHRoaXMud2F0Y2g/LnJlZnJlc2goKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVmcmVzaFNvb24oKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucmVmcmVzaFRpbWVyKSBjbGVhclRpbWVvdXQodGhpcy5yZWZyZXNoVGltZXIpO1xuICAgIHRoaXMucmVmcmVzaFRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICB0aGlzLnJlZnJlc2hUaW1lciA9IG51bGw7XG4gICAgICB2b2lkIHRoaXMucmVmcmVzaCgpO1xuICAgIH0sIFJFRlJFU0hfREVMQVlfTVMpO1xuICB9XG5cbiAgYXN5bmMgcmVmcmVzaCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBzY2FuID0gKyt0aGlzLnNjYW47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHBhaXJzID0gYXdhaXQgdGhpcy5ob3N0LmZpbmREdXBsaWNhdGVzKCk7XG4gICAgICBpZiAoc2NhbiAhPT0gdGhpcy5zY2FuKSByZXR1cm47XG4gICAgICB0aGlzLnBhaXJzID0gcGFpcnM7XG4gICAgICB0aGlzLmVycm9yID0gbnVsbDtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBpZiAoc2NhbiAhPT0gdGhpcy5zY2FuKSByZXR1cm47XG4gICAgICB0aGlzLmVycm9yID0gZXJyb3JUZXh0KGUpO1xuICAgIH1cbiAgICB0aGlzLmRyYXcoKTtcbiAgfVxuXG4gIHByaXZhdGUgZ28oc3RhdGU6IFN0YXRlKTogdm9pZCB7XG4gICAgdm9pZCB0aGlzLmxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogVklFV19UWVBFLCBzdGF0ZTogc3RhdGUgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4gfSk7XG4gIH1cblxuICAvKiogT3BlbnMgdGhlIG5vdGUgaGVyZSAoQmFjayByZXR1cm5zIHRvIHRoaXMgbGlzdCksIG9yIGluIGEgbmV3IHRhYiB3aXRoIEN0cmwgb3IgQ21kIGhlbGQuICovXG4gIHByaXZhdGUgb3BlbihwYXRoOiBzdHJpbmcsIGU/OiBNb3VzZUV2ZW50IHwgYm9vbGVhbik6IHZvaWQge1xuICAgIHZvaWQgdGhpcy5hcHAud29ya3NwYWNlLm9wZW5MaW5rVGV4dChwYXRoLCAnJywgdHlwZW9mIGUgPT09ICdib29sZWFuJyA/IGUgOiBlID8gS2V5bWFwLmlzTW9kRXZlbnQoZSkgOiBmYWxzZSk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGRvTWVyZ2UocDogRHVwbGljYXRlUGFpcik6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGtlZXAgPSBwLnN1cnZpdm9yID09PSBwLmEgPyAwIDogMTtcbiAgICBjb25zdCBvayA9IGF3YWl0IGNvbmZpcm0odGhpcy5hcHAsIHtcbiAgICAgIHRpdGxlOiAnTWVyZ2UgbWVldGluZyBub3RlcycsXG4gICAgICBtZXNzYWdlOiBgTWVyZ2UgXCIke3AudGl0bGVzWzEgLSBrZWVwXX1cIiBpbnRvIFwiJHtwLnRpdGxlc1trZWVwXX1cIj8gSXRzIHByb3BlcnRpZXMsIHNlY3Rpb25zIGFuZCBsaW5rcyBtb3ZlIHRvIFwiJHtwLnRpdGxlc1trZWVwXX1cIiwgYW5kIFwiJHtwLnRpdGxlc1sxIC0ga2VlcF19XCIgZ29lcyB0byB0aGUgdHJhc2guYCxcbiAgICAgIGFjdGlvbjogJ01lcmdlJyxcbiAgICB9KTtcbiAgICBpZiAoIW9rKSByZXR1cm47XG4gICAgYXdhaXQgdGhpcy5hY3QocCwgYXN5bmMgKCkgPT4ge1xuICAgICAgY29uc3QgciA9IGF3YWl0IHRoaXMuaG9zdC5tZXJnZShwLmEsIHAuYik7XG4gICAgICBjb25zdCBuID0gci5saW5rc1VwZGF0ZWQubGVuZ3RoO1xuICAgICAgbm90aWZ5KGBNZXJnZWQgaW50byAke3AudGl0bGVzW2tlZXBdfSR7biA/IGA7IGxpbmtzIHVwZGF0ZWQgaW4gJHtufSBub3RlJHtuID09PSAxID8gJycgOiAncyd9YCA6ICcnfS5gLCAnc3VjY2VzcycpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBkb0tlZXAocDogRHVwbGljYXRlUGFpcik6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMuYWN0KHAsIGFzeW5jICgpID0+IHtcbiAgICAgIGF3YWl0IHRoaXMuaG9zdC5rZWVwU2VwYXJhdGUocC5hLCBwLmIpO1xuICAgICAgbm90aWZ5KCdLZXB0IHNlcGFyYXRlLiBUaGV5IHdpbGwgbm90IGJlIG9mZmVyZWQgYWdhaW4uJywgJ3N1Y2Nlc3MnKTtcbiAgICB9KTtcbiAgfVxuXG4gIC8qKiBSdW5zIGEgcGFpcidzIGFjdGlvbiB3aXRoIGl0cyBidXR0b25zIGJ1c3k7IGFmdGVyd2FyZHMgdGhlIHBhaXIgaXMgZ29uZSwgc28gdGhlIGxpc3QgaXMgc2hvd24gYW5kIHNjYW5uZWQgYWdhaW4uICovXG4gIHByaXZhdGUgYXN5bmMgYWN0KHA6IER1cGxpY2F0ZVBhaXIsIHJ1bjogKCkgPT4gUHJvbWlzZTx2b2lkPik6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGtleSA9IGAke3AuYX1cXG4ke3AuYn1gO1xuICAgIHRoaXMuYnVzeS5hZGQoa2V5KTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgcnVuKCk7XG4gICAgICBpZiAodGhpcy5wYWlycykgdGhpcy5wYWlycyA9IHRoaXMucGFpcnMuZmlsdGVyKCh4KSA9PiB4ICE9PSBwKTtcbiAgICAgIGlmICh0aGlzLmEgPT09IHAuYSAmJiB0aGlzLmIgPT09IHAuYikgdGhpcy5nbyh7fSk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgbm90aWZ5KGBDb3VsZCBub3QgZmluaXNoOiAke2Vycm9yVGV4dChlKX1gLCAnZXJyb3InKTtcbiAgICB9IGZpbmFsbHkge1xuICAgICAgdGhpcy5idXN5LmRlbGV0ZShrZXkpO1xuICAgICAgdGhpcy5kcmF3KCk7XG4gICAgICB2b2lkIHRoaXMucmVmcmVzaCgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhdygpOiB2b2lkIHtcbiAgICBjb25zdCByb290ID0gdGhpcy5jb250ZW50RWw7XG4gICAgcm9vdC5lbXB0eSgpO1xuICAgIHJvb3QuYWRkQ2xhc3MoJ21lZXRpbmctbWVyZ2UtcmV2aWV3Jyk7XG4gICAgaWYgKCFoZWwpIHJldHVybiB0aGlzLmRyYXdQbGFpbihyb290KTtcbiAgICBjb25zdCB1aSA9IGhlbC51aTtcbiAgICB1aS5wYW5lSGVhZGVyKHJvb3QsIFt7IGljb246ICdyZWZyZXNoLWN3JywgbGFiZWw6ICdTY2FuIGFnYWluJywgaWQ6ICdyZXNjYW4nLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHRoaXMucmVmcmVzaCgpIH1dKTtcbiAgICBpZiAodGhpcy5lcnJvcikge1xuICAgICAgdWkuZXJyb3JTdGF0ZShyb290LCBgQ291bGQgbm90IGxvb2sgZm9yIGR1cGxpY2F0ZXM6ICR7dGhpcy5lcnJvcn1gLCAoKSA9PiB2b2lkIHRoaXMucmVmcmVzaCgpKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKCF0aGlzLnBhaXJzKSB7XG4gICAgICAodGhpcy5sb2FkaW5nID8/PSB1aS5sb2FkaW5nTGluZSgpKS5kcmF3KHJvb3QsICdMb29raW5nIGZvciBkdXBsaWNhdGUgbWVldGluZ3NcdTIwMjYnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5sb2FkaW5nPy5jbGVhcigpO1xuICAgIGlmICh0aGlzLmEgJiYgdGhpcy5iKSB0aGlzLmRyYXdQYWlyKHJvb3QpO1xuICAgIGVsc2UgaWYgKHRoaXMud2F0Y2g/LnBhbmUuY29tcGFjdCkgdGhpcy5kcmF3Q29tcGFjdChyb290LCB0aGlzLnBhaXJzKTtcbiAgICBlbHNlIHRoaXMuZHJhd0xpc3Qocm9vdCwgdGhpcy5wYWlycyk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdMaXN0KHJvb3Q6IEhUTUxFbGVtZW50LCBwYWlyczogRHVwbGljYXRlUGFpcltdKTogdm9pZCB7XG4gICAgY29uc3QgdWkgPSBoZWwhLnVpO1xuICAgIHVpLnNlY3Rpb25IZWFkaW5nKHJvb3QsIHsgdGl0bGU6ICdEdXBsaWNhdGUgbWVldGluZ3MnLCBsZXZlbDogMSwgZXh0cmE6IHBhaXJzLmxlbmd0aCA/IGAke3BhaXJzLmxlbmd0aH0gcGFpciR7cGFpcnMubGVuZ3RoID09PSAxID8gJycgOiAncyd9YCA6IHVuZGVmaW5lZCB9KTtcbiAgICBpZiAoIXBhaXJzLmxlbmd0aCkge1xuICAgICAgdWkuZW1wdHlTdGF0ZShyb290LCAnTm8gZHVwbGljYXRlIG1lZXRpbmcgbm90ZXMgZm91bmQuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHVpLnRhYmxlKHJvb3QsIHtcbiAgICAgIHJvd3M6IHBhaXJzLFxuICAgICAgcm93RGF0YTogKHApID0+ICh7IGE6IHAuYSwgYjogcC5iIH0pLFxuICAgICAgb25Sb3dDbGljazogKHApID0+IHRoaXMuZ28oeyBhOiBwLmEsIGI6IHAuYiB9KSxcbiAgICAgIGNvbHVtbnM6IFtcbiAgICAgICAgeyBrZXk6ICdkYXRlJywgdGl0bGU6ICdEYXRlJywgZml0OiB0cnVlLCBjZWxsOiAocCkgPT4gcC5kYXRlIH0sXG4gICAgICAgIHtcbiAgICAgICAgICBrZXk6ICdub3RlcycsXG4gICAgICAgICAgdGl0bGU6ICdOb3RlcycsXG4gICAgICAgICAgY2VsbDogKHAsIHRkKSA9PiB7XG4gICAgICAgICAgICBbcC5hLCBwLmJdLmZvckVhY2goKHBhdGgsIGkpID0+IHtcbiAgICAgICAgICAgICAgY29uc3QgbGluZSA9IHRkLmNyZWF0ZURpdih7IGNsczogJ21lZXRpbmctbWVyZ2Utbm90ZScgfSk7XG4gICAgICAgICAgICAgIHVpLmJ1dHRvbihsaW5lLCB7XG4gICAgICAgICAgICAgICAgdGV4dDogcC50aXRsZXNbaV0sXG4gICAgICAgICAgICAgICAgdmFyaWFudDogJ2xpbmsnLFxuICAgICAgICAgICAgICAgIG9uQ2xpY2s6IChlKSA9PiB7XG4gICAgICAgICAgICAgICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgICAgICAgICAgICAgdGhpcy5vcGVuKHBhdGgsIGUpO1xuICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICBpZiAocGF0aCA9PT0gcC5zdXJ2aXZvcikgdWkuYmFkZ2UobGluZSwgJ1N0YXlzJywgJ3N1Y2Nlc3MnKTtcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgIH0sXG4gICAgICAgIH0sXG4gICAgICAgIHsga2V5OiAncmVhc29uJywgdGl0bGU6ICdXaHknLCBmaXQ6IHRydWUsIGNlbGw6IChwKSA9PiByZWFzb25UZXh0KHApIH0sXG4gICAgICAgIHtcbiAgICAgICAgICBrZXk6ICdibG9ja3MnLFxuICAgICAgICAgIHRpdGxlOiAnU2VjdGlvbnMnLFxuICAgICAgICAgIGNlbGw6IChwLCB0ZCkgPT4ge1xuICAgICAgICAgICAgcC5ibG9ja3MuZm9yRWFjaCgobmFtZXMpID0+IHRkLmNyZWF0ZURpdih7IHRleHQ6IG5hbWVzLmxlbmd0aCA/IG5hbWVzLm1hcChwcmV0dHkpLmpvaW4oJywgJykgOiAnTm9uZScgfSkpO1xuICAgICAgICAgIH0sXG4gICAgICAgIH0sXG4gICAgICBdLFxuICAgICAgYWN0aW9uczogKHAsIGNlbGwpID0+IHtcbiAgICAgICAgY29uc3QgYnVzeSA9IHRoaXMuYnVzeS5oYXMoYCR7cC5hfVxcbiR7cC5ifWApO1xuICAgICAgICBjb25zdCBtZXJnZSA9IHVpLmJ1dHRvbihjZWxsLCB7IHRleHQ6ICdNZXJnZScsIHZhcmlhbnQ6ICdwcmltYXJ5JywgZGlzYWJsZWQ6IGJ1c3ksIG9uQ2xpY2s6IChlKSA9PiAoZS5zdG9wUHJvcGFnYXRpb24oKSwgdm9pZCB0aGlzLmRvTWVyZ2UocCkpIH0pO1xuICAgICAgICBpZiAoYnVzeSkgbWVyZ2Uuc2V0QnVzeSh0cnVlKTtcbiAgICAgICAgdWkuYnV0dG9uKGNlbGwsIHsgdGV4dDogJ0tlZXAgc2VwYXJhdGUnLCBkaXNhYmxlZDogYnVzeSwgb25DbGljazogKGUpID0+IChlLnN0b3BQcm9wYWdhdGlvbigpLCB2b2lkIHRoaXMuZG9LZWVwKHApKSB9KTtcbiAgICAgIH0sXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdDb21wYWN0KHJvb3Q6IEhUTUxFbGVtZW50LCBwYWlyczogRHVwbGljYXRlUGFpcltdKTogdm9pZCB7XG4gICAgY29uc3QgdWkgPSBoZWwhLnVpO1xuICAgIGlmICghcGFpcnMubGVuZ3RoKSB7XG4gICAgICB1aS5lbXB0eVN0YXRlKHJvb3QsICdObyBkdXBsaWNhdGUgbWVldGluZyBub3RlcyBmb3VuZC4nLCB7IHZhcmlhbnQ6ICdwYW5lJyB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgeyBib2R5IH0gPSB1aS5saXN0R3JvdXAocm9vdCwgeyB0aXRsZTogJ0R1cGxpY2F0ZSBtZWV0aW5ncycsIGNvdW50OiBwYWlycy5sZW5ndGggfSk7XG4gICAgZm9yIChjb25zdCBwIG9mIHBhaXJzKSB7XG4gICAgICB1aS5saXN0Um93KGJvZHksIHtcbiAgICAgICAgdGl0bGU6IHAudGl0bGVzWzBdLFxuICAgICAgICBzdWI6IGAke3AudGl0bGVzWzFdfSBcdTAwQjcgJHtyZWFzb25UZXh0KHApfWAsXG4gICAgICAgIG1ldGE6IHAuZGF0ZSxcbiAgICAgICAgY2hldnJvbjogdHJ1ZSxcbiAgICAgICAgb25DbGljazogKCkgPT4gdGhpcy5nbyh7IGE6IHAuYSwgYjogcC5iIH0pLFxuICAgICAgICBhY3Rpb25zOiBbeyBpY29uOiAnZ2l0LW1lcmdlJywgbGFiZWw6ICdNZXJnZScsIGlkOiAnbWVyZ2UnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHRoaXMuZG9NZXJnZShwKSB9XSxcbiAgICAgICAgbWVudTogKCkgPT4gW1xuICAgICAgICAgIHsgdGl0bGU6ICdNZXJnZScsIGljb246ICdnaXQtbWVyZ2UnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHRoaXMuZG9NZXJnZShwKSB9LFxuICAgICAgICAgIHsgdGl0bGU6ICdLZWVwIHNlcGFyYXRlJywgaWNvbjogJ3NwbGl0Jywgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLmRvS2VlcChwKSB9LFxuICAgICAgICAgICdzZXBhcmF0b3InLFxuICAgICAgICAgIHsgdGl0bGU6IGBPcGVuICR7cC50aXRsZXNbMF19YCwgaWNvbjogJ2ZpbGUtdGV4dCcsIG9uQ2xpY2s6ICgpID0+IHRoaXMub3BlbihwLmEpIH0sXG4gICAgICAgICAgeyB0aXRsZTogYE9wZW4gJHtwLnRpdGxlc1sxXX1gLCBpY29uOiAnZmlsZS10ZXh0Jywgb25DbGljazogKCkgPT4gdGhpcy5vcGVuKHAuYikgfSxcbiAgICAgICAgXSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BhaXIocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb25zdCB1aSA9IGhlbCEudWk7XG4gICAgY29uc3QgcCA9IHRoaXMucGFpcnMhLmZpbmQoKHgpID0+IHguYSA9PT0gdGhpcy5hICYmIHguYiA9PT0gdGhpcy5iKTtcbiAgICBpZiAoIXApIHtcbiAgICAgIHVpLmVtcHR5U3RhdGUocm9vdCwgJ1RoZXNlIG5vdGVzIGFyZSBubyBsb25nZXIgYSBjYW5kaWRhdGUgcGFpcjogdGhleSB3ZXJlIG1lcmdlZCwga2VwdCBzZXBhcmF0ZSwgb3IgY2hhbmdlZC4nKTtcbiAgICAgIHVpLmFjdGlvbihyb290LCAnYmFjaycsIHsgbGFiZWw6ICdBbGwgZHVwbGljYXRlIG1lZXRpbmdzJywgb25DbGljazogKCkgPT4gdGhpcy5nbyh7fSkgfSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IGhlYWQgPSB1aS5zZWN0aW9uSGVhZGluZyhyb290LCB7IHRpdGxlOiBgJHtwLmRhdGUgfHwgJ05vIGRhdGUnfTogJHtyZWFzb25UZXh0KHApfWAsIGxldmVsOiAxIH0pO1xuICAgIGNvbnN0IGJ1c3kgPSB0aGlzLmJ1c3kuaGFzKGAke3AuYX1cXG4ke3AuYn1gKTtcbiAgICBjb25zdCBtZXJnZSA9IHVpLmJ1dHRvbihoZWFkLmFjdGlvbnMsIHsgdGV4dDogJ01lcmdlJywgdmFyaWFudDogJ3ByaW1hcnknLCBkaXNhYmxlZDogYnVzeSwgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLmRvTWVyZ2UocCkgfSk7XG4gICAgaWYgKGJ1c3kpIG1lcmdlLnNldEJ1c3kodHJ1ZSk7XG4gICAgdWkuYnV0dG9uKGhlYWQuYWN0aW9ucywgeyB0ZXh0OiAnS2VlcCBzZXBhcmF0ZScsIGRpc2FibGVkOiBidXN5LCBvbkNsaWNrOiAoKSA9PiB2b2lkIHRoaXMuZG9LZWVwKHApIH0pO1xuICAgIGNvbnN0IGNvbXBhY3QgPSAhIXRoaXMud2F0Y2g/LnBhbmUuY29tcGFjdDtcbiAgICBjb25zdCBncmlkID0gcm9vdC5jcmVhdGVEaXYoeyBjbHM6IGNvbXBhY3QgPyAnbWVldGluZy1tZXJnZS1wYWlyIGlzLWNvbXBhY3QnIDogJ21lZXRpbmctbWVyZ2UtcGFpcicgfSk7XG4gICAgW3AuYSwgcC5iXS5mb3JFYWNoKChwYXRoLCBpKSA9PiB7XG4gICAgICBjb25zdCBjYXJkID0gdWkuY2FyZChncmlkLCB7IHRpdGxlOiBwLnRpdGxlc1tpXSwgaWNvbjogJ2ZpbGUtdGV4dCcgfSk7XG4gICAgICBpZiAocGF0aCA9PT0gcC5zdXJ2aXZvcikgdWkuYmFkZ2UoY2FyZC5oZWFkLCAnU3RheXMnLCAnc3VjY2VzcycpO1xuICAgICAgdWkua2V5VmFsdWUoY2FyZC5ib2R5LCBbXG4gICAgICAgIHsga2V5OiAnUGF0aCcsIHZhbHVlOiBwYXRoIH0sXG4gICAgICAgIHsga2V5OiAnU2VjdGlvbnMnLCB2YWx1ZTogcC5ibG9ja3NbaV0ubWFwKHByZXR0eSksIGVtcHR5OiAnTm9uZScgfSxcbiAgICAgIF0pO1xuICAgICAgdWkuYWN0aW9uKGNhcmQuZm9vdGVyLCAnb3BlbicsIHsgb25DbGljazogKCkgPT4gdGhpcy5vcGVuKHBhdGgpIH0pO1xuICAgIH0pO1xuICB9XG5cbiAgLyoqIEluIE9ic2lkaWFuLCB3aXRob3V0IHRoZSBoZWxlbml0ZSBtb2R1bGU6IG9uZSBzZXR0aW5ncy1zdHlsZSByb3cgcGVyIHBhaXIuICovXG4gIHByaXZhdGUgZHJhd1BsYWluKHJvb3Q6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgbmV3IFNldHRpbmcocm9vdCkuc2V0TmFtZSgnRHVwbGljYXRlIG1lZXRpbmdzJykuc2V0SGVhZGluZygpLmFkZEV4dHJhQnV0dG9uKChiKSA9PiBiLnNldEljb24oJ3JlZnJlc2gtY3cnKS5zZXRUb29sdGlwKCdTY2FuIGFnYWluJykub25DbGljaygoKSA9PiB2b2lkIHRoaXMucmVmcmVzaCgpKSk7XG4gICAgaWYgKHRoaXMuZXJyb3IpIHtcbiAgICAgIHJvb3QuY3JlYXRlRGl2KHsgY2xzOiAnc2V0dGluZy1pdGVtLWRlc2NyaXB0aW9uJywgdGV4dDogYENvdWxkIG5vdCBsb29rIGZvciBkdXBsaWNhdGVzOiAke3RoaXMuZXJyb3J9YCB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKCF0aGlzLnBhaXJzKSB7XG4gICAgICByb290LmNyZWF0ZURpdih7IGNsczogJ3NldHRpbmctaXRlbS1kZXNjcmlwdGlvbicsIHRleHQ6ICdMb29raW5nIGZvciBkdXBsaWNhdGUgbWVldGluZ3NcdTIwMjYnIH0pO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoIXRoaXMucGFpcnMubGVuZ3RoKSByb290LmNyZWF0ZURpdih7IGNsczogJ3NldHRpbmctaXRlbS1kZXNjcmlwdGlvbicsIHRleHQ6ICdObyBkdXBsaWNhdGUgbWVldGluZyBub3RlcyBmb3VuZC4nIH0pO1xuICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnBhaXJzKSB7XG4gICAgICBuZXcgU2V0dGluZyhyb290KVxuICAgICAgICAuc2V0TmFtZShgJHtwLnRpdGxlc1swXX0gIFx1MDBCNyAgJHtwLnRpdGxlc1sxXX1gKVxuICAgICAgICAuc2V0RGVzYyhgJHtwLmRhdGV9OiAke3JlYXNvblRleHQocCl9YClcbiAgICAgICAgLmFkZEJ1dHRvbigoYikgPT4gYi5zZXRCdXR0b25UZXh0KCdPcGVuIGJvdGgnKS5vbkNsaWNrKCgpID0+ICh0aGlzLm9wZW4ocC5hLCB0cnVlKSwgdGhpcy5vcGVuKHAuYiwgdHJ1ZSkpKSlcbiAgICAgICAgLmFkZEJ1dHRvbigoYikgPT4gYi5zZXRCdXR0b25UZXh0KCdLZWVwIHNlcGFyYXRlJykub25DbGljaygoKSA9PiB2b2lkIHRoaXMuZG9LZWVwKHApKSlcbiAgICAgICAgLmFkZEJ1dHRvbigoYikgPT4gYi5zZXRCdXR0b25UZXh0KCdNZXJnZScpLnNldEN0YSgpLm9uQ2xpY2soKCkgPT4gdm9pZCB0aGlzLmRvTWVyZ2UocCkpKTtcbiAgICB9XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUVBLElBQUFBLG1CQUEwRzs7O0FDRW5HLElBQU0scUJBQXFCO0FBTTNCLFNBQVMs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QzVFLFFBQUksQ0FBQyxLQUFLLFNBQVMsWUFBYTtBQUNoQyxVQUFNLE9BQU8sS0FBSyxJQUFJLE1BQU0sY0FBYyxJQUFJLFVBQVU7QUFDeEQsUUFBSSxDQUFDLFFBQVEsQ0FBQyxLQUFLLGNBQWMsSUFBSSxFQUFHO0FBQ3hDLFVBQU0sT0FBTyxJQUFJLGVBQWUsRUFBRTtBQUNsQyxRQUFJLENBQUMsUUFBUSxDQUFDLFdBQVcsS0FBSyxJQUFJLEVBQUUsS0FBSyxDQUFDLE1BQU0sRUFBRSxTQUFTLE9BQU8sRUFBRztBQUNyRSxlQUFXLEtBQUssYUFBYSxLQUFLLE1BQU0sS0FBSyxTQUFTLE9BQU8sR0FBRztBQUM5RCxVQUFJLEtBQUssY0FBYyxFQUFFLFNBQVM7QUFDaEMsV0FBRyxTQUFTLDhCQUE4QjtBQUMxQyxXQUFHLFFBQVEsU0FBUyxtQ0FBbUM7QUFDdkQsV0FBRyxpQkFBaUIsU0FBUyxNQUFNO0FBQ2pDLGdCQUFNLE9BQU8sR0FBRyxRQUFRLHdCQUF3QjtBQUNoRCxnQkFBTSxZQUFZLDhCQUE4QixDQUFDLEtBQUssU0FBUyw0QkFBNEIsQ0FBQztBQUFBLFFBQzlGLENBQUM7QUFBQSxNQUNILFdBQVcsS0FBSyxZQUFZLEVBQUUsV0FBVyxLQUFLLGFBQWEsRUFBRSxHQUFJLElBQUcsU0FBUywyQkFBMkI7QUFBQSxJQUMxRztBQUFBLEVBQ0Y7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgImF0IiwgImltcG9ydF9vYnNpZGlhbiIsICJpdGVtS2V5IiwgImltcG9ydF9vYnNpZGlhbiIsICJlcnJvclRleHQiLCAiZm0iLCAibGlzdCJdCn0K
