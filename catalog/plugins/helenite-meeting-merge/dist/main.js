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
      child = cp.spawn(shell, args, { cwd: o.cwd, env: process.env, stdio: ["pipe", "pipe", "pipe"], detached: !win });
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
      try {
        if (win || !child.pid) throw new Error("no process group");
        process.kill(-child.pid, "SIGTERM");
      } catch {
        child.kill("SIGTERM");
      }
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
    const end = new RegExp(`<!--[ \\t]*END[ \\t]+${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![ -]?[A-Z0-9_])[^\\n]*?-->`, "g");
    end.lastIndex = m.index + m[0].length;
    const e = end.exec(text);
    if (!e) continue;
    out.push({ name, start: m.index, end: e.index + e[0].length, innerStart: m.index + m[0].length, innerEnd: e.index, inner: text.slice(m.index + m[0].length, e.index), merged: /\(merged\)/i.test(m[0]) });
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
var lineKey = (line) => line.trim().replace(/\s+/g, " ");
var blockKey = (inner) => inner.split("\n").map(lineKey).filter(Boolean).join("\n");
var LIST_ITEM = /^(\s*)(?:[-*+]|\d+[.)])[ \t]/;
var indentOf = (line) => /^\s*/.exec(line)[0].length;
var isTableLine = (line) => line.trim().startsWith("|");
function chunks(text) {
  const out = [];
  const pushLines = (part) => {
    const lines = part.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const f = /^\s*(```+|~~~+)/.exec(line);
      if (f) {
        let j2 = i + 1;
        while (j2 < lines.length && !lines[j2].trim().startsWith(f[1])) j2++;
        out.push({ text: lines.slice(i, j2 + 1).join("\n"), atomic: true });
        i = j2;
        continue;
      }
      let j = i + 1;
      const item = LIST_ITEM.exec(line);
      if (item) while (j < lines.length && lines[j].trim() && indentOf(lines[j]) > item[1].length) j++;
      else if (isTableLine(line)) while (j < lines.length && isTableLine(lines[j])) j++;
      out.push({ text: lines.slice(i, j).join("\n"), atomic: false });
      i = j - 1;
    }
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
  const have = `
${target.split("\n").map(lineKey).join("\n")}
`;
  const hasTitle = /^#[ \t]/m.test(target);
  const add = [];
  for (const c of chunks(extra)) {
    if (c.atomic) {
      if (!target.includes(c.text.trim())) add.push(c.text);
      continue;
    }
    const k = c.text.split("\n").map(lineKey).join("\n");
    if (!k) add.push("");
    else if (skipTitle && hasTitle && /^#[ \t]/.test(c.text.trim())) continue;
    else if (!have.includes(`
${k}
`)) add.push(c.text);
  }
  const text = add.join("\n").replace(/^\n+|\n+$/g, "").replace(/\n{3,}/g, "\n\n");
  if (!text.trim()) return target;
  const tail = /\n*$/.exec(target)[0];
  const head = target.slice(0, target.length - tail.length);
  return `${head}${head ? "\n" : ""}${text}${tail.length ? tail : "\n"}`;
}
function locate(sections, name) {
  for (let i = 0; i < sections.length; i++) {
    const blocks = findBlocks(sections[i].content).filter((b) => b.name === name);
    if (blocks.length) return { index: i, blocks };
  }
  return null;
}
function mergeBodies(survivor, loser) {
  const sections = splitSections(survivor);
  for (const ls of splitSections(loser)) {
    const blocks = findBlocks(ls.content);
    const moved = [];
    for (const lb of blocks) {
      const found = locate(sections, lb.name);
      if (!found) continue;
      moved.push(lb);
      if (isEmptyBlock(lb) || found.blocks.some((b) => blockKey(b.inner) === blockKey(lb.inner))) continue;
      const target = sections[found.index];
      const empty = found.blocks.find(isEmptyBlock);
      if (empty) {
        target.content = replaceInner(target.content, empty, lb.inner);
        continue;
      }
      const after = found.blocks[found.blocks.length - 1].end;
      const copy = `<!-- BEGIN ${lb.name} (merged) -->
${lb.inner.replace(/^\n+|\s+$/g, "")}
<!-- END ${lb.name} (merged) -->`;
      target.content = `${target.content.slice(0, after)}
${copy}${target.content.slice(after)}`;
    }
    let content = ls.content;
    for (const lb of moved.reverse()) content = content.slice(0, lb.start) + content.slice(lb.end);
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
function outsideCode(text, fn) {
  const inline = (prose2) => prose2.split(/((?<!`)(`+)(?!`)[^\n]*?(?<!`)\2(?!`))/).map((part, i) => i % 3 === 0 ? fn(part) : i % 3 === 1 ? part : "").join("");
  let out = "";
  let prose = "";
  let fence = null;
  for (const line of text.split(/(?<=\n)/)) {
    const f = /^\s*(```+|~~~+)/.exec(line);
    if (fence === null && !f) {
      prose += line;
      continue;
    }
    if (fence === null) {
      out += inline(prose);
      prose = "";
      fence = f[1];
    } else if (f && line.trim().startsWith(fence)) fence = null;
    out += line;
  }
  return out + inline(prose);
}
function rebaseLinks(text, fn) {
  return outsideCode(
    text,
    (prose) => prose.replace(/(!?\[[^\]\n]*\]\()(<[^>\n]+>|[^)\s]+)(\))/g, (all, open, raw, close) => {
      const bare = raw.replace(/^<|>$/g, "");
      const hash = bare.indexOf("#");
      const path = hash < 0 ? bare : bare.slice(0, hash);
      if (!path || /^[a-z][a-z0-9+.-]*:/i.test(path)) return all;
      let decoded = path;
      try {
        decoded = decodeURI(path);
      } catch {
        return all;
      }
      const next = fn(decoded);
      if (next === null) return all;
      const sub = hash < 0 ? "" : bare.slice(hash);
      return `${open}${raw.startsWith("<") ? `<${next}${sub}>` : `${encodeURI(next)}${sub}`}${close}`;
    })
  );
}
function rewriteLinks(text, isLoser, to) {
  const out = outsideCode(
    text,
    (prose) => prose.replace(
      /(!?)\[\[([^\]|#^\n]+?)((?:#|\^)[^\]|\n]*?)?(\\?\|[^\]\n]*)?\]\]/g,
      (all, bang, target, sub = "", alias = "") => isLoser(target.trim()) ? `${bang}[[${to.wiki}${sub}${alias}]]` : all
    )
  );
  return rebaseLinks(out, (path) => /\.md$/i.test(path) && isLoser(path) ? to.markdown : null);
}
function relativePath(fromNote, toPath) {
  const from = fromNote.split("/").slice(0, -1);
  const to = toPath.split("/");
  let i = 0;
  while (i < from.length && i < to.length - 1 && from[i] === to[i]) i++;
  return [...from.slice(i).map(() => ".."), ...to.slice(i)].join("/");
}

// src/summary.ts
var SUMMARY = "MEETING SUMMARY";
var wanted = (names) => new Set(names.map((n) => n.trim().toUpperCase()).filter((n) => n && n !== SUMMARY));
var label = (b) => b.merged ? `${b.name} (merged)` : b.name;
var sourceNames = (blocks) => [...new Set(blocks.map((b) => b.name))];
function sourceBlocks(text, names) {
  const want = wanted(names);
  const seen = /* @__PURE__ */ new Set();
  return findBlocks(splitFrontmatter(text).body).filter((b) => {
    if (!want.has(b.name) || isEmptyBlock(b) || seen.has(label(b))) return false;
    seen.add(label(b));
    return true;
  });
}
function sourceHash(blocks) {
  let h = 2166136261;
  const text = blocks.map((b) => `${label(b)}\0${b.inner.trim()}`).join("");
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
  const parts = blocks.map((b) => `=== ${label(b)} ===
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
  const names = sourceNames(blocks).map((n) => n.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()));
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
  const want = wanted(names);
  const lineAt = (offset) => text.slice(0, offset).split("\n").length - 1;
  const lines = text.split("\n");
  const out = [];
  for (const b of findBlocks(text)) {
    if (!want.has(b.name)) continue;
    let h = lineAt(b.start) - 1;
    while (h >= 0 && !lines[h].trim()) h--;
    const prev = out[out.length - 1];
    if (prev && prev.to === h) {
      prev.to = lineAt(b.end);
      continue;
    }
    if (h < 0 || !/^#{1,6}[ \t]+\S/.test(lines[h])) continue;
    out.push({ name: b.name, heading: h, to: lineAt(b.end) });
  }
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
      if (Array.isArray(v)) out[key] = cleanNames(v.filter((x) => typeof x === "string"));
    } else if (typeof v === typeof d) out[key] = v;
  }
  if (out.generator !== "model-free" && out.generator !== "command") out.generator = DEFAULTS.generator;
  return out;
}
var cleanNames = (names) => [...new Set(names.map((s) => s.trim().toUpperCase()).filter((s) => s && s !== SUMMARY))];
function parseList(text) {
  return cleanNames(text.split(","));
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
      if (!e.notified) notify(`Could not finish: ${errorText(e)}`, "error");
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
   * trash. Then the survivor's summary is combined again. Refuses unless both are meeting notes that findDuplicates()
   * offers as a pair.
   */
  async merge(pathA, pathB) {
    const fa = this.requireMeeting(pathA);
    const fb = this.requireMeeting(pathB);
    if (fa === fb) throw new Error("A note cannot be merged with itself.");
    const pairs = await this.findDuplicates();
    if (!pairs.some((p) => p.a === fa.path && p.b === fb.path || p.a === fb.path && p.b === fa.path)) {
      throw new Error(`${fa.path} and ${fb.path} are not a duplicate pair: only pairs findDuplicates() offers can be merged.`);
    }
    const { survivor: s, loser: l } = chooseSurvivor(this.toNote(fa), this.toNote(fb));
    const survivor = this.requireFile(s.path);
    const loser = this.requireFile(l.path);
    const loserText = await this.app.vault.read(loser);
    const { frontmatter, body: loserOwnBody } = splitFrontmatter(loserText);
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
    const loserBody = (survivor.parent?.path ?? "") === (loser.parent?.path ?? "") ? loserOwnBody : rebaseLinks(loserOwnBody, (p) => {
      const dest = mc.getFirstLinkpathDest(p, loser.path);
      return !dest || mc.getFirstLinkpathDest(p, survivor.path) === dest ? null : relativePath(survivor.path, dest.path);
    });
    const linking = Object.entries(mc.resolvedLinks).filter(([from, to]) => to[loser.path] && from !== loser.path && from !== survivor.path).map(([from]) => from);
    let mergedBody = "";
    await this.app.vault.process(survivor, (text) => {
      const own = splitFrontmatter(text);
      mergedBody = rewriteLinks(mergeBodies(own.body, loserBody), isLoser(survivor.path), targets(survivor.path));
      return own.frontmatter + mergedBody;
    });
    await this.app.fileManager.processFrontMatter(survivor, (fm2) => {
      const merged = mergeFrontmatter(fm2, loserProps);
      const loserPath = loser.path.replace(/\.md$/i, "").toLowerCase();
      const isLoserEntry = (v) => {
        const target = linkTarget(String(v));
        return target === loserPath || isLoser(survivor.path)(target);
      };
      if (Array.isArray(merged["Merge-Kept"])) merged["Merge-Kept"] = merged["Merge-Kept"].filter((v) => !isLoserEntry(v));
      for (const [k, v] of Object.entries(merged)) fm2[k] = v;
    });
    const updated = [];
    for (const from of linking) {
      const file = this.app.vault.getFileByPath(from);
      if (!file) continue;
      await this.app.vault.process(file, (text) => rewriteLinks(text, isLoser(from), targets(from)));
      updated.push(from);
    }
    if (!splitFrontmatter(await this.app.vault.read(survivor)).body.includes(mergedBody.trim())) {
      const msg = `${survivor.path} changed while merging, so ${loser.path} was not moved to the trash. Check both notes and merge again.`;
      notify(msg, "error");
      throw Object.assign(new Error(msg), { notified: true });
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
  /** Remembers in both notes (`Merge-Kept`) that they are different meetings, so they are not offered again. Meeting notes only. */
  async keepSeparate(pathA, pathB) {
    const fa = this.requireMeeting(pathA);
    const fb = this.requireMeeting(pathB);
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
    const sources = sourceNames(blocks);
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
  requireMeeting(path) {
    const file = this.requireFile(path);
    if (!this.isMeetingFile(file)) throw new Error(`${path} is not a meeting note.`);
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
      if (r.written) notify(`Combined the summaries${r.reason === "command" ? " with the summary command" : ""}.`, "success");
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2NvbW1hbmQudHMiLCAiLi4vc3JjL21hcmtkb3duLnRzIiwgIi4uL3NyYy9tYXRjaC50cyIsICIuLi9zcmMvbWVyZ2UudHMiLCAiLi4vc3JjL3N1bW1hcnkudHMiLCAiLi4vc3JjL3NldHRpbmdzLnRzIiwgIi4uL3NyYy9zZXR0aW5ncy10YWIudHMiLCAiLi4vc3JjL3VpLnRzIiwgIi4uL3NyYy92aWV3LnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBNZWV0aW5nIE1lcmdlOiBvbmUgbm90ZSBwZXIgbWVldGluZy4gRmluZHMgbWVldGluZyBub3RlcyB3cml0dGVuIHR3aWNlIChtYXRjaC50cyksIG1lcmdlcyB0aGVtIChtZXJnZS50cykgYW5kIGNvbWJpbmVzXG4vLyBzZXZlcmFsIGdlbmVyYXRlZCBzdW1tYXJpZXMgaW4gYSBub3RlIGludG8gb25lIGJsb2NrIChzdW1tYXJ5LnRzKS4gVGhpcyBmaWxlIGlzIHRoZSBPYnNpZGlhbiBnbHVlIGFuZCB0aGUgcHVibGljIEFQSS5cbmltcG9ydCB7IFBsYXRmb3JtLCBQbHVnaW4sIFRGaWxlLCBwYXJzZVlhbWwsIHR5cGUgTWFya2Rvd25Qb3N0UHJvY2Vzc29yQ29udGV4dCwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgQ09NTUFORF9USU1FT1VUX01TLCBydW5Db21tYW5kIH0gZnJvbSAnLi9jb21tYW5kJztcbmltcG9ydCB7IGZpbmRCbG9ja3MsIHNwbGl0RnJvbnRtYXR0ZXIgfSBmcm9tICcuL21hcmtkb3duJztcbmltcG9ydCB7IGZpbmREdXBsaWNhdGVzLCBsaW5rVGFyZ2V0LCB0b01lZXRpbmdOb3RlLCB0eXBlIENhbmRpZGF0ZSwgdHlwZSBNZWV0aW5nTm90ZSB9IGZyb20gJy4vbWF0Y2gnO1xuaW1wb3J0IHsgY2hvb3NlU3Vydml2b3IsIG1lcmdlQm9kaWVzLCBtZXJnZUZyb250bWF0dGVyLCByZWJhc2VMaW5rcywgcmVsYXRpdmVQYXRoLCByZXdyaXRlTGlua3MgfSBmcm9tICcuL21lcmdlJztcbmltcG9ydCB7IGlzTWVldGluZywgbWVyZ2VTZXR0aW5ncywgdHlwZSBTZXR0aW5ncyB9IGZyb20gJy4vc2V0dGluZ3MnO1xuaW1wb3J0IHsgTWVldGluZ01lcmdlU2V0dGluZ1RhYiB9IGZyb20gJy4vc2V0dGluZ3MtdGFiJztcbmltcG9ydCB7IFNVTU1BUlksIGNsZWFuQ29tbWFuZE91dHB1dCwgY29tbWFuZFByb21wdCwgbW9kZWxGcmVlU3VtbWFyeSwgc291cmNlQmxvY2tzLCBzb3VyY2VIYXNoLCBzb3VyY2VOYW1lcywgc291cmNlUmFuZ2VzLCBzdW1tYXJ5Q29udGVudCwgd3JpdGVTdW1tYXJ5IH0gZnJvbSAnLi9zdW1tYXJ5JztcbmltcG9ydCB7IGNvbmZpcm0sIG5vdGlmeSB9IGZyb20gJy4vdWknO1xuaW1wb3J0IHsgUmV2aWV3VmlldywgVklFV19UWVBFIH0gZnJvbSAnLi92aWV3JztcblxuLyoqIEEgY2FuZGlkYXRlIHBhaXIgYXMgdGhlIEFQSSBhbmQgdGhlIHJldmlldyB2aWV3IHNlZSBpdC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgRHVwbGljYXRlUGFpciBleHRlbmRzIENhbmRpZGF0ZSB7XG4gIC8qKiBUaGUgZmlsZSBuYW1lcyAod2l0aG91dCBgLm1kYCkgb2YgYGFgIGFuZCBgYmAuICovXG4gIHRpdGxlczogW3N0cmluZywgc3RyaW5nXTtcbiAgLyoqIFRoZSBtYXJrZXIgYmxvY2tzIGVhY2ggbm90ZSBoYXMsIGZpbGxlZCBvciBub3QuICovXG4gIGJsb2NrczogW3N0cmluZ1tdLCBzdHJpbmdbXV07XG4gIC8qKiBXaGljaCBvZiB0aGUgdHdvIGEgbWVyZ2Uga2VlcHMuICovXG4gIHN1cnZpdm9yOiBzdHJpbmc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWVyZ2VSZXN1bHQge1xuICBzdXJ2aXZvcjogc3RyaW5nO1xuICAvKiogVGhlIG5vdGUgdGhhdCB3YXMgbW92ZWQgdG8gdGhlIHRyYXNoLiAqL1xuICByZW1vdmVkOiBzdHJpbmc7XG4gIC8qKiBPdGhlciBub3RlcyB3aG9zZSBsaW5rcyB0byB0aGUgcmVtb3ZlZCBub3RlIG5vdyBwb2ludCBhdCB0aGUgc3Vydml2b3IuICovXG4gIGxpbmtzVXBkYXRlZDogc3RyaW5nW107XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU3VtbWFyaXplUmVzdWx0IHtcbiAgcGF0aDogc3RyaW5nO1xuICB3cml0dGVuOiBib29sZWFuO1xuICAvKiogV2h5IG5vdGhpbmcgd2FzIHdyaXR0ZW4sIG9yIHdoaWNoIGdlbmVyYXRvciB3cm90ZSBpdC4gKi9cbiAgcmVhc29uOiAnZmV3ZXIgdGhhbiB0d28gc291cmNlcycgfCAndW5jaGFuZ2VkJyB8ICdtb2RlbC1mcmVlJyB8ICdjb21tYW5kJztcbiAgc291cmNlczogc3RyaW5nW107XG59XG5cbmNvbnN0IEFVVE9fREVMQVlfTVMgPSAyMDAwO1xuY29uc3QgUFJFRklYID0gJ1ttZWV0aW5nLW1lcmdlXSc7XG5jb25zdCBlcnJvclRleHQgPSAoZTogdW5rbm93bik6IHN0cmluZyA9PiAoZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpKTtcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgTWVldGluZ01lcmdlUGx1Z2luIGV4dGVuZHMgUGx1Z2luIHtcbiAgc2V0dGluZ3M6IFNldHRpbmdzID0gbWVyZ2VTZXR0aW5ncyhudWxsKTtcbiAgcHJpdmF0ZSB0aW1lcnMgPSBuZXcgTWFwPHN0cmluZywgUmV0dXJuVHlwZTx0eXBlb2Ygc2V0VGltZW91dD4+KCk7XG4gIC8qKiBUaGUgc291cmNlIGhhc2ggbGFzdCB3cml0dGVuIHBlciBub3RlLCBzbyBhIHdyaXRlIG9mIG91cnMgbmV2ZXIgc3RhcnRzIGFub3RoZXIuICovXG4gIHByaXZhdGUgd3JpdHRlbiA9IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCk7XG4gIHByaXZhdGUgcnVubmluZyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnNldHRpbmdzID0gbWVyZ2VTZXR0aW5ncyhhd2FpdCB0aGlzLmxvYWREYXRhKCkpO1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfVFlQRSwgKGxlYWY6IFdvcmtzcGFjZUxlYWYpID0+IG5ldyBSZXZpZXdWaWV3KGxlYWYsIHRoaXMpKTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ2ZpbmQtZHVwbGljYXRlcycsIG5hbWU6ICdGaW5kIGR1cGxpY2F0ZSBtZWV0aW5ncycsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMub3BlblJldmlldyhmYWxzZSkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdmaW5kLWR1cGxpY2F0ZXMtc2lkZWJhcicsIG5hbWU6ICdPcGVuIGR1cGxpY2F0ZSBtZWV0aW5ncyBpbiByaWdodCBzaWRlYmFyJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5vcGVuUmV2aWV3KHRydWUpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7XG4gICAgICBpZDogJ3N1bW1hcml6ZS1ub3RlJyxcbiAgICAgIG5hbWU6ICdDb21iaW5lIHN1bW1hcmllcyBpbiB0aGlzIG5vdGUnLFxuICAgICAgY2hlY2tDYWxsYmFjazogKGNoZWNraW5nOiBib29sZWFuKSA9PiB7XG4gICAgICAgIGNvbnN0IGZpbGUgPSB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0QWN0aXZlRmlsZSgpO1xuICAgICAgICBpZiAoIWZpbGUgfHwgIXRoaXMuaXNNZWV0aW5nRmlsZShmaWxlKSkgcmV0dXJuIGZhbHNlO1xuICAgICAgICBpZiAoIWNoZWNraW5nKSB2b2lkIHRoaXMuc3VtbWFyaXplQ29tbWFuZChmaWxlLnBhdGgpO1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdzdW1tYXJpemUtYWxsJywgbmFtZTogJ0NvbWJpbmUgc3VtbWFyaWVzIGluIGFsbCBtZWV0aW5ncycsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMuc3VtbWFyaXplQWxsKCkgfSk7XG4gICAgdGhpcy5hZGRTZXR0aW5nVGFiKG5ldyBNZWV0aW5nTWVyZ2VTZXR0aW5nVGFiKHRoaXMuYXBwLCB0aGlzKSk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLnZhdWx0Lm9uKCdtb2RpZnknLCAoZmlsZSkgPT4gdGhpcy5zY2hlZHVsZVN1bW1hcnkoZmlsZSkpKTtcbiAgICB0aGlzLnJlZ2lzdGVyTWFya2Rvd25Qb3N0UHJvY2Vzc29yKChlbCwgY3R4KSA9PiB0aGlzLmZvbGRTb3VyY2VzKGVsLCBjdHgpKTtcbiAgICB0aGlzLnJlZ2lzdGVyKCgpID0+IHtcbiAgICAgIGZvciAoY29uc3QgdCBvZiB0aGlzLnRpbWVycy52YWx1ZXMoKSkgY2xlYXJUaW1lb3V0KHQpO1xuICAgICAgdGhpcy50aW1lcnMuY2xlYXIoKTtcbiAgICB9KTtcbiAgfVxuXG4gIGFzeW5jIHVwZGF0ZShwYXRjaDogUGFydGlhbDxTZXR0aW5ncz4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBPYmplY3QuYXNzaWduKHRoaXMuc2V0dGluZ3MsIHBhdGNoKTtcbiAgICBhd2FpdCB0aGlzLnNhdmVEYXRhKHRoaXMuc2V0dGluZ3MpO1xuICB9XG5cbiAgYXN5bmMgcmVzZXRTZXR0aW5ncygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnNldHRpbmdzID0gbWVyZ2VTZXR0aW5ncyhudWxsKTtcbiAgICBhd2FpdCB0aGlzLnNhdmVEYXRhKHRoaXMuc2V0dGluZ3MpO1xuICB9XG5cbiAgLy8gLS0tLSBUaGUgcHVibGljIEFQSTogYXBwLnBsdWdpbnMucGx1Z2luc1snaGVsZW5pdGUtbWVldGluZy1tZXJnZSddLmZpbmREdXBsaWNhdGVzKCkgYW5kIHNvIG9uLiAtLS0tXG5cbiAgLyoqIEV2ZXJ5IHBhaXIgb2YgbWVldGluZyBub3RlcyB0aGF0IGxvb2sgbGlrZSB0aGUgc2FtZSBtZWV0aW5nLCBuZXdlc3QgZmlyc3QuICovXG4gIGFzeW5jIGZpbmREdXBsaWNhdGVzKCk6IFByb21pc2U8RHVwbGljYXRlUGFpcltdPiB7XG4gICAgY29uc3Qgbm90ZXMgPSB0aGlzLm1lZXRpbmdOb3RlcygpO1xuICAgIGNvbnN0IGJ5UGF0aCA9IG5ldyBNYXAobm90ZXMubWFwKChuKSA9PiBbbi5wYXRoLCBuXSkpO1xuICAgIGNvbnN0IHBhaXJzID0gZmluZER1cGxpY2F0ZXMobm90ZXMsIHsgdGltZVdpbmRvdzogdGhpcy5zZXR0aW5ncy50aW1lV2luZG93LCB0aXRsZVRocmVzaG9sZDogdGhpcy5zZXR0aW5ncy50aXRsZVRocmVzaG9sZCB9KTtcbiAgICBjb25zdCBibG9ja05hbWVzID0gYXN5bmMgKHBhdGg6IHN0cmluZykgPT4ge1xuICAgICAgY29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEZpbGVCeVBhdGgocGF0aCk7XG4gICAgICByZXR1cm4gZmlsZSA/IFsuLi5uZXcgU2V0KGZpbmRCbG9ja3MoYXdhaXQgdGhpcy5hcHAudmF1bHQuY2FjaGVkUmVhZChmaWxlKSkubWFwKChiKSA9PiBiLm5hbWUpKV0gOiBbXTtcbiAgICB9O1xuICAgIHJldHVybiBQcm9taXNlLmFsbChcbiAgICAgIHBhaXJzLm1hcChhc3luYyAocCkgPT4ge1xuICAgICAgICBjb25zdCBhID0gYnlQYXRoLmdldChwLmEpITtcbiAgICAgICAgY29uc3QgYiA9IGJ5UGF0aC5nZXQocC5iKSE7XG4gICAgICAgIHJldHVybiB7IC4uLnAsIHRpdGxlczogW2EuYmFzZW5hbWUsIGIuYmFzZW5hbWVdLCBibG9ja3M6IFthd2FpdCBibG9ja05hbWVzKHAuYSksIGF3YWl0IGJsb2NrTmFtZXMocC5iKV0sIHN1cnZpdm9yOiBjaG9vc2VTdXJ2aXZvcihhLCBiKS5zdXJ2aXZvci5wYXRoIH0gYXMgRHVwbGljYXRlUGFpcjtcbiAgICAgIH0pLFxuICAgICk7XG4gIH1cblxuICAvKipcbiAgICogTWVyZ2VzIHR3byBub3RlcyBvZiBvbmUgbWVldGluZzogdGhlIHN1cnZpdm9yIChldmVudCBpZCwgdGhlbiBtb3JlIGF0dGVuZGVlcywgdGhlbiBvbGRlcikgZ2V0cyB0aGUgb3RoZXInc1xuICAgKiBwcm9wZXJ0aWVzLCBtYXJrZXIgYmxvY2tzIGFuZCBodW1hbi13cml0dGVuIGxpbmVzOyBsaW5rcyB0byB0aGUgb3RoZXIgcG9pbnQgYXQgdGhlIHN1cnZpdm9yOyB0aGUgb3RoZXIgZ29lcyB0byB0aGVcbiAgICogdHJhc2guIFRoZW4gdGhlIHN1cnZpdm9yJ3Mgc3VtbWFyeSBpcyBjb21iaW5lZCBhZ2Fpbi4gUmVmdXNlcyB1bmxlc3MgYm90aCBhcmUgbWVldGluZyBub3RlcyB0aGF0IGZpbmREdXBsaWNhdGVzKClcbiAgICogb2ZmZXJzIGFzIGEgcGFpci5cbiAgICovXG4gIGFzeW5jIG1lcmdlKHBhdGhBOiBzdHJpbmcsIHBhdGhCOiBzdHJpbmcpOiBQcm9taXNlPE1lcmdlUmVzdWx0PiB7XG4gICAgY29uc3QgZmEgPSB0aGlzLnJlcXVpcmVNZWV0aW5nKHBhdGhBKTtcbiAgICBjb25zdCBmYiA9IHRoaXMucmVxdWlyZU1lZXRpbmcocGF0aEIpO1xuICAgIGlmIChmYSA9PT0gZmIpIHRocm93IG5ldyBFcnJvcignQSBub3RlIGNhbm5vdCBiZSBtZXJnZWQgd2l0aCBpdHNlbGYuJyk7XG4gICAgY29uc3QgcGFpcnMgPSBhd2FpdCB0aGlzLmZpbmREdXBsaWNhdGVzKCk7XG4gICAgaWYgKCFwYWlycy5zb21lKChwKSA9PiAocC5hID09PSBmYS5wYXRoICYmIHAuYiA9PT0gZmIucGF0aCkgfHwgKHAuYSA9PT0gZmIucGF0aCAmJiBwLmIgPT09IGZhLnBhdGgpKSkge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKGAke2ZhLnBhdGh9IGFuZCAke2ZiLnBhdGh9IGFyZSBub3QgYSBkdXBsaWNhdGUgcGFpcjogb25seSBwYWlycyBmaW5kRHVwbGljYXRlcygpIG9mZmVycyBjYW4gYmUgbWVyZ2VkLmApO1xuICAgIH1cbiAgICBjb25zdCB7IHN1cnZpdm9yOiBzLCBsb3NlcjogbCB9ID0gY2hvb3NlU3Vydml2b3IodGhpcy50b05vdGUoZmEpLCB0aGlzLnRvTm90ZShmYikpO1xuICAgIGNvbnN0IHN1cnZpdm9yID0gdGhpcy5yZXF1aXJlRmlsZShzLnBhdGgpO1xuICAgIGNvbnN0IGxvc2VyID0gdGhpcy5yZXF1aXJlRmlsZShsLnBhdGgpO1xuICAgIGNvbnN0IGxvc2VyVGV4dCA9IGF3YWl0IHRoaXMuYXBwLnZhdWx0LnJlYWQobG9zZXIpO1xuICAgIGNvbnN0IHsgZnJvbnRtYXR0ZXIsIGJvZHk6IGxvc2VyT3duQm9keSB9ID0gc3BsaXRGcm9udG1hdHRlcihsb3NlclRleHQpO1xuICAgIC8vIFJlYWQgdGhlIGxvc2VyJ3MgcHJvcGVydGllcyBmcm9tIGl0cyB0ZXh0LCBub3QgdGhlIGNhY2hlLCB3aGljaCBtYXkgbGFnIGEgd3JpdGUganVzdCBtYWRlLlxuICAgIGxldCBsb3NlclByb3BzOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiA9IHt9O1xuICAgIGlmIChmcm9udG1hdHRlcikge1xuICAgICAgY29uc3QgeWFtbCA9IGZyb250bWF0dGVyLnJlcGxhY2UoL14tLS1cXHI/XFxuLywgJycpLnJlcGxhY2UoL1xccj9cXG4/LS0tWyBcXHRdKlxccj9cXG4/JC8sICcnKTtcbiAgICAgIGNvbnN0IHBhcnNlZCA9IHBhcnNlWWFtbCh5YW1sKTtcbiAgICAgIGlmIChwYXJzZWQgJiYgdHlwZW9mIHBhcnNlZCA9PT0gJ29iamVjdCcpIGxvc2VyUHJvcHMgPSBwYXJzZWQgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj47XG4gICAgfVxuICAgIGNvbnN0IG1jID0gdGhpcy5hcHAubWV0YWRhdGFDYWNoZTtcbiAgICBjb25zdCBpc0xvc2VyID0gKGZyb206IHN0cmluZykgPT4gKHRhcmdldDogc3RyaW5nKSA9PiB7XG4gICAgICBjb25zdCBkZXN0ID0gbWMuZ2V0Rmlyc3RMaW5rcGF0aERlc3QodGFyZ2V0LCBmcm9tKSA/PyBtYy5nZXRGaXJzdExpbmtwYXRoRGVzdCh0YXJnZXQucmVwbGFjZSgvXFwubWQkL2ksICcnKSwgZnJvbSk7XG4gICAgICByZXR1cm4gZGVzdD8ucGF0aCA9PT0gbG9zZXIucGF0aDtcbiAgICB9O1xuICAgIGNvbnN0IHRhcmdldHMgPSAoZnJvbTogc3RyaW5nKSA9PiAoeyB3aWtpOiBtYy5maWxlVG9MaW5rdGV4dChzdXJ2aXZvciwgZnJvbSwgdHJ1ZSksIG1hcmtkb3duOiBzdXJ2aXZvci5wYXRoIH0pO1xuICAgIC8vIFRoZSBsb3NlcidzIHJlbGF0aXZlIG1hcmtkb3duIGxpbmtzIGFuZCBlbWJlZHMsIHJlcG9pbnRlZCBzbyB0aGV5IHN0aWxsIHJlYWNoIHRoZWlyIGZpbGVzIGZyb20gdGhlIHN1cnZpdm9yJ3MgZm9sZGVyLlxuICAgIGNvbnN0IGxvc2VyQm9keSA9XG4gICAgICAoc3Vydml2b3IucGFyZW50Py5wYXRoID8/ICcnKSA9PT0gKGxvc2VyLnBhcmVudD8ucGF0aCA/PyAnJylcbiAgICAgICAgPyBsb3Nlck93bkJvZHlcbiAgICAgICAgOiByZWJhc2VMaW5rcyhsb3Nlck93bkJvZHksIChwKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBkZXN0ID0gbWMuZ2V0Rmlyc3RMaW5rcGF0aERlc3QocCwgbG9zZXIucGF0aCk7XG4gICAgICAgICAgICByZXR1cm4gIWRlc3QgfHwgbWMuZ2V0Rmlyc3RMaW5rcGF0aERlc3QocCwgc3Vydml2b3IucGF0aCkgPT09IGRlc3QgPyBudWxsIDogcmVsYXRpdmVQYXRoKHN1cnZpdm9yLnBhdGgsIGRlc3QucGF0aCk7XG4gICAgICAgICAgfSk7XG4gICAgY29uc3QgbGlua2luZyA9IE9iamVjdC5lbnRyaWVzKG1jLnJlc29sdmVkTGlua3MpXG4gICAgICAuZmlsdGVyKChbZnJvbSwgdG9dKSA9PiB0b1tsb3Nlci5wYXRoXSAmJiBmcm9tICE9PSBsb3Nlci5wYXRoICYmIGZyb20gIT09IHN1cnZpdm9yLnBhdGgpXG4gICAgICAubWFwKChbZnJvbV0pID0+IGZyb20pO1xuXG4gICAgbGV0IG1lcmdlZEJvZHkgPSAnJztcbiAgICBhd2FpdCB0aGlzLmFwcC52YXVsdC5wcm9jZXNzKHN1cnZpdm9yLCAodGV4dCkgPT4ge1xuICAgICAgY29uc3Qgb3duID0gc3BsaXRGcm9udG1hdHRlcih0ZXh0KTtcbiAgICAgIG1lcmdlZEJvZHkgPSByZXdyaXRlTGlua3MobWVyZ2VCb2RpZXMob3duLmJvZHksIGxvc2VyQm9keSksIGlzTG9zZXIoc3Vydml2b3IucGF0aCksIHRhcmdldHMoc3Vydml2b3IucGF0aCkpO1xuICAgICAgcmV0dXJuIG93bi5mcm9udG1hdHRlciArIG1lcmdlZEJvZHk7XG4gICAgfSk7XG4gICAgYXdhaXQgdGhpcy5hcHAuZmlsZU1hbmFnZXIucHJvY2Vzc0Zyb250TWF0dGVyKHN1cnZpdm9yLCAoZm06IFJlY29yZDxzdHJpbmcsIHVua25vd24+KSA9PiB7XG4gICAgICBjb25zdCBtZXJnZWQgPSBtZXJnZUZyb250bWF0dGVyKGZtLCBsb3NlclByb3BzKTtcbiAgICAgIC8vIERyb3AgYE1lcmdlLUtlcHRgIGVudHJpZXMgdGhhdCBhcmUgdGhlIGxvc2VyLCBieSB0aGVpciBmdWxsIGxpbmsgdGFyZ2V0OiBhIG5vdGUgb2YgdGhlIHNhbWUgbmFtZSBlbHNld2hlcmUgc3RheXMuXG4gICAgICBjb25zdCBsb3NlclBhdGggPSBsb3Nlci5wYXRoLnJlcGxhY2UoL1xcLm1kJC9pLCAnJykudG9Mb3dlckNhc2UoKTtcbiAgICAgIGNvbnN0IGlzTG9zZXJFbnRyeSA9ICh2OiB1bmtub3duKSA9PiB7XG4gICAgICAgIGNvbnN0IHRhcmdldCA9IGxpbmtUYXJnZXQoU3RyaW5nKHYpKTtcbiAgICAgICAgcmV0dXJuIHRhcmdldCA9PT0gbG9zZXJQYXRoIHx8IGlzTG9zZXIoc3Vydml2b3IucGF0aCkodGFyZ2V0KTtcbiAgICAgIH07XG4gICAgICBpZiAoQXJyYXkuaXNBcnJheShtZXJnZWRbJ01lcmdlLUtlcHQnXSkpIG1lcmdlZFsnTWVyZ2UtS2VwdCddID0gKG1lcmdlZFsnTWVyZ2UtS2VwdCddIGFzIHVua25vd25bXSkuZmlsdGVyKCh2KSA9PiAhaXNMb3NlckVudHJ5KHYpKTtcbiAgICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKG1lcmdlZCkpIGZtW2tdID0gdjtcbiAgICB9KTtcbiAgICBjb25zdCB1cGRhdGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgZnJvbSBvZiBsaW5raW5nKSB7XG4gICAgICBjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0RmlsZUJ5UGF0aChmcm9tKTtcbiAgICAgIGlmICghZmlsZSkgY29udGludWU7XG4gICAgICBhd2FpdCB0aGlzLmFwcC52YXVsdC5wcm9jZXNzKGZpbGUsICh0ZXh0KSA9PiByZXdyaXRlTGlua3ModGV4dCwgaXNMb3Nlcihmcm9tKSwgdGFyZ2V0cyhmcm9tKSkpO1xuICAgICAgdXBkYXRlZC5wdXNoKGZyb20pO1xuICAgIH1cbiAgICAvLyBBbm90aGVyIHdyaXRlciAoYSBzeW5jIHRvb2wgd3JpdGluZyB3aG9sZSBmaWxlcykgbWF5IGhhdmUgcmVwbGFjZWQgdGhlIHN1cnZpdm9yIG1lYW53aGlsZTsgdGhlbiB0aGUgbG9zZXIgc3RheXMuXG4gICAgaWYgKCFzcGxpdEZyb250bWF0dGVyKGF3YWl0IHRoaXMuYXBwLnZhdWx0LnJlYWQoc3Vydml2b3IpKS5ib2R5LmluY2x1ZGVzKG1lcmdlZEJvZHkudHJpbSgpKSkge1xuICAgICAgY29uc3QgbXNnID0gYCR7c3Vydml2b3IucGF0aH0gY2hhbmdlZCB3aGlsZSBtZXJnaW5nLCBzbyAke2xvc2VyLnBhdGh9IHdhcyBub3QgbW92ZWQgdG8gdGhlIHRyYXNoLiBDaGVjayBib3RoIG5vdGVzIGFuZCBtZXJnZSBhZ2Fpbi5gO1xuICAgICAgbm90aWZ5KG1zZywgJ2Vycm9yJyk7XG4gICAgICB0aHJvdyBPYmplY3QuYXNzaWduKG5ldyBFcnJvcihtc2cpLCB7IG5vdGlmaWVkOiB0cnVlIH0pO1xuICAgIH1cbiAgICBjb25zdCBmbSA9IHRoaXMuYXBwLmZpbGVNYW5hZ2VyIGFzIHVua25vd24gYXMgeyB0cmFzaEZpbGU/OiAoZjogVEZpbGUpID0+IFByb21pc2U8dm9pZD4gfTtcbiAgICBpZiAodHlwZW9mIGZtLnRyYXNoRmlsZSA9PT0gJ2Z1bmN0aW9uJykgYXdhaXQgZm0udHJhc2hGaWxlKGxvc2VyKTtcbiAgICBlbHNlIGF3YWl0IHRoaXMuYXBwLnZhdWx0LnRyYXNoKGxvc2VyLCB0cnVlKTtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgdGhpcy5zdW1tYXJpemUoc3Vydml2b3IucGF0aCk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgY29uc29sZS53YXJuKFBSRUZJWCwgJ21lcmdlZCwgYnV0IGNvdWxkIG5vdCBjb21iaW5lIHRoZSBzdW1tYXJpZXMnLCBlKTtcbiAgICB9XG4gICAgcmV0dXJuIHsgc3Vydml2b3I6IHN1cnZpdm9yLnBhdGgsIHJlbW92ZWQ6IGxvc2VyLnBhdGgsIGxpbmtzVXBkYXRlZDogdXBkYXRlZCB9O1xuICB9XG5cbiAgLyoqIFJlbWVtYmVycyBpbiBib3RoIG5vdGVzIChgTWVyZ2UtS2VwdGApIHRoYXQgdGhleSBhcmUgZGlmZmVyZW50IG1lZXRpbmdzLCBzbyB0aGV5IGFyZSBub3Qgb2ZmZXJlZCBhZ2Fpbi4gTWVldGluZyBub3RlcyBvbmx5LiAqL1xuICBhc3luYyBrZWVwU2VwYXJhdGUocGF0aEE6IHN0cmluZywgcGF0aEI6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGZhID0gdGhpcy5yZXF1aXJlTWVldGluZyhwYXRoQSk7XG4gICAgY29uc3QgZmIgPSB0aGlzLnJlcXVpcmVNZWV0aW5nKHBhdGhCKTtcbiAgICBjb25zdCByZW1lbWJlciA9IGFzeW5jIChmaWxlOiBURmlsZSwgb3RoZXI6IFRGaWxlKSA9PiB7XG4gICAgICBjb25zdCBsaW5rID0gYFtbJHt0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmZpbGVUb0xpbmt0ZXh0KG90aGVyLCBmaWxlLnBhdGgsIHRydWUpfV1dYDtcbiAgICAgIGF3YWl0IHRoaXMuYXBwLmZpbGVNYW5hZ2VyLnByb2Nlc3NGcm9udE1hdHRlcihmaWxlLCAoZm06IFJlY29yZDxzdHJpbmcsIHVua25vd24+KSA9PiB7XG4gICAgICAgIGNvbnN0IGN1ciA9IGZtWydNZXJnZS1LZXB0J107XG4gICAgICAgIGNvbnN0IGxpc3QgPSBBcnJheS5pc0FycmF5KGN1cikgPyBbLi4uY3VyXSA6IGN1ciA/IFtjdXJdIDogW107XG4gICAgICAgIGlmICghbGlzdC5zb21lKCh2KSA9PiBsaW5rVGFyZ2V0KFN0cmluZyh2KSkgPT09IGxpbmtUYXJnZXQobGluaykgfHwgbGlua1RhcmdldChTdHJpbmcodikpID09PSBvdGhlci5iYXNlbmFtZS50b0xvd2VyQ2FzZSgpKSkgbGlzdC5wdXNoKGxpbmspO1xuICAgICAgICBmbVsnTWVyZ2UtS2VwdCddID0gbGlzdDtcbiAgICAgIH0pO1xuICAgIH07XG4gICAgYXdhaXQgcmVtZW1iZXIoZmEsIGZiKTtcbiAgICBhd2FpdCByZW1lbWJlcihmYiwgZmEpO1xuICB9XG5cbiAgLyoqXG4gICAqIFdyaXRlcyB0aGUgY29tYmluZWQgc3VtbWFyeSBibG9jayBvZiBhIG5vdGUgd2l0aCB0d28gb3IgbW9yZSBmaWxsZWQgc291cmNlIGJsb2NrcywgYW5kIGl0cyBgU3VtbWFyeS1Tb3VyY2VzYCBhbmRcbiAgICogYFN1bW1hcnktSGFzaGAgcHJvcGVydGllcy4gV2l0aCBgZm9yY2U6IGZhbHNlYCBpdCBkb2VzIG5vdGhpbmcgd2hpbGUgdGhlIHNvdXJjZXMgYXJlIHVuY2hhbmdlZC5cbiAgICovXG4gIGFzeW5jIHN1bW1hcml6ZShwYXRoOiBzdHJpbmcsIG86IHsgZm9yY2U/OiBib29sZWFuIH0gPSB7fSk6IFByb21pc2U8U3VtbWFyaXplUmVzdWx0PiB7XG4gICAgY29uc3QgZmlsZSA9IHRoaXMucmVxdWlyZUZpbGUocGF0aCk7XG4gICAgY29uc3QgdGV4dCA9IGF3YWl0IHRoaXMuYXBwLnZhdWx0LnJlYWQoZmlsZSk7XG4gICAgY29uc3QgYmxvY2tzID0gc291cmNlQmxvY2tzKHRleHQsIHRoaXMuc2V0dGluZ3Muc291cmNlcyk7XG4gICAgY29uc3Qgc291cmNlcyA9IHNvdXJjZU5hbWVzKGJsb2Nrcyk7XG4gICAgaWYgKGJsb2Nrcy5sZW5ndGggPCAyKSByZXR1cm4geyBwYXRoLCB3cml0dGVuOiBmYWxzZSwgcmVhc29uOiAnZmV3ZXIgdGhhbiB0d28gc291cmNlcycsIHNvdXJjZXMgfTtcbiAgICBjb25zdCBoYXNoID0gc291cmNlSGFzaChibG9ja3MpO1xuICAgIGNvbnN0IGhhc1N1bW1hcnkgPSBmaW5kQmxvY2tzKHNwbGl0RnJvbnRtYXR0ZXIodGV4dCkuYm9keSkuc29tZSgoYikgPT4gYi5uYW1lID09PSBTVU1NQVJZKTtcbiAgICBjb25zdCBzYXZlZCA9IHRoaXMuYXBwLm1ldGFkYXRhQ2FjaGUuZ2V0RmlsZUNhY2hlKGZpbGUpPy5mcm9udG1hdHRlcj8uWydTdW1tYXJ5LUhhc2gnXTtcbiAgICBpZiAoby5mb3JjZSA9PT0gZmFsc2UgJiYgaGFzU3VtbWFyeSAmJiAoc2F2ZWQgPT09IGhhc2ggfHwgdGhpcy53cml0dGVuLmdldChwYXRoKSA9PT0gaGFzaCkpIHJldHVybiB7IHBhdGgsIHdyaXR0ZW46IGZhbHNlLCByZWFzb246ICd1bmNoYW5nZWQnLCBzb3VyY2VzIH07XG4gICAgaWYgKHRoaXMucnVubmluZy5oYXMocGF0aCkpIHJldHVybiB7IHBhdGgsIHdyaXR0ZW46IGZhbHNlLCByZWFzb246ICd1bmNoYW5nZWQnLCBzb3VyY2VzIH07XG4gICAgdGhpcy5ydW5uaW5nLmFkZChwYXRoKTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgeyBzdW1tYXJ5LCBieSB9ID0gYXdhaXQgdGhpcy5nZW5lcmF0ZShibG9ja3MpO1xuICAgICAgdGhpcy53cml0dGVuLnNldChwYXRoLCBoYXNoKTtcbiAgICAgIGF3YWl0IHRoaXMuYXBwLnZhdWx0LnByb2Nlc3MoZmlsZSwgKGN1cikgPT4gd3JpdGVTdW1tYXJ5KGN1ciwgc3VtbWFyeUNvbnRlbnQoc3VtbWFyeSwgYmxvY2tzKSkpO1xuICAgICAgYXdhaXQgdGhpcy5hcHAuZmlsZU1hbmFnZXIucHJvY2Vzc0Zyb250TWF0dGVyKGZpbGUsIChmbTogUmVjb3JkPHN0cmluZywgdW5rbm93bj4pID0+IHtcbiAgICAgICAgZm1bJ1N1bW1hcnktU291cmNlcyddID0gc291cmNlcztcbiAgICAgICAgZm1bJ1N1bW1hcnktSGFzaCddID0gaGFzaDtcbiAgICAgIH0pO1xuICAgICAgcmV0dXJuIHsgcGF0aCwgd3JpdHRlbjogdHJ1ZSwgcmVhc29uOiBieSwgc291cmNlcyB9O1xuICAgIH0gZmluYWxseSB7XG4gICAgICB0aGlzLnJ1bm5pbmcuZGVsZXRlKHBhdGgpO1xuICAgIH1cbiAgfVxuXG4gIC8vIC0tLS0gRXZlcnl0aGluZyBlbHNlLiAtLS0tXG5cbiAgaXNNZWV0aW5nRmlsZShmaWxlOiBURmlsZSk6IGJvb2xlYW4ge1xuICAgIHJldHVybiBmaWxlLmV4dGVuc2lvbiA9PT0gJ21kJyAmJiBpc01lZXRpbmcoZmlsZS5wYXRoLCB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlKT8uZnJvbnRtYXR0ZXIsIHRoaXMuc2V0dGluZ3MpO1xuICB9XG5cbiAgcHJpdmF0ZSB0b05vdGUoZmlsZTogVEZpbGUpOiBNZWV0aW5nTm90ZSB7XG4gICAgcmV0dXJuIHRvTWVldGluZ05vdGUoZmlsZS5wYXRoLCB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlKT8uZnJvbnRtYXR0ZXIsIGZpbGUuc3RhdC5jdGltZSwgdGhpcy5zZXR0aW5ncyk7XG4gIH1cblxuICBtZWV0aW5nTm90ZXMoKTogTWVldGluZ05vdGVbXSB7XG4gICAgcmV0dXJuIHRoaXMuYXBwLnZhdWx0LmdldE1hcmtkb3duRmlsZXMoKS5maWx0ZXIoKGYpID0+IHRoaXMuaXNNZWV0aW5nRmlsZShmKSkubWFwKChmKSA9PiB0aGlzLnRvTm90ZShmKSk7XG4gIH1cblxuICBwcml2YXRlIHJlcXVpcmVGaWxlKHBhdGg6IHN0cmluZyk6IFRGaWxlIHtcbiAgICBjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0RmlsZUJ5UGF0aChwYXRoKTtcbiAgICBpZiAoIWZpbGUgfHwgZmlsZS5leHRlbnNpb24gIT09ICdtZCcpIHRocm93IG5ldyBFcnJvcihgTm8gbm90ZSBhdCAke3BhdGh9LmApO1xuICAgIHJldHVybiBmaWxlO1xuICB9XG5cbiAgcHJpdmF0ZSByZXF1aXJlTWVldGluZyhwYXRoOiBzdHJpbmcpOiBURmlsZSB7XG4gICAgY29uc3QgZmlsZSA9IHRoaXMucmVxdWlyZUZpbGUocGF0aCk7XG4gICAgaWYgKCF0aGlzLmlzTWVldGluZ0ZpbGUoZmlsZSkpIHRocm93IG5ldyBFcnJvcihgJHtwYXRofSBpcyBub3QgYSBtZWV0aW5nIG5vdGUuYCk7XG4gICAgcmV0dXJuIGZpbGU7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGdlbmVyYXRlKGJsb2NrczogUmV0dXJuVHlwZTx0eXBlb2Ygc291cmNlQmxvY2tzPik6IFByb21pc2U8eyBzdW1tYXJ5OiBzdHJpbmc7IGJ5OiAnbW9kZWwtZnJlZScgfCAnY29tbWFuZCcgfT4ge1xuICAgIGlmICh0aGlzLnNldHRpbmdzLmdlbmVyYXRvciA9PT0gJ2NvbW1hbmQnICYmIFBsYXRmb3JtLmlzRGVza3RvcEFwcCAmJiB0aGlzLnNldHRpbmdzLmNvbW1hbmQudHJpbSgpKSB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBhZGFwdGVyID0gdGhpcy5hcHAudmF1bHQuYWRhcHRlciBhcyB7IGdldEJhc2VQYXRoPzogKCkgPT4gc3RyaW5nIH07XG4gICAgICAgIGNvbnN0IG91dCA9IGF3YWl0IHJ1bkNvbW1hbmQodGhpcy5zZXR0aW5ncy5jb21tYW5kLCBjb21tYW5kUHJvbXB0KGJsb2NrcyksIHsgY3dkOiBhZGFwdGVyLmdldEJhc2VQYXRoPy4oKSwgdGltZW91dE1zOiBDT01NQU5EX1RJTUVPVVRfTVMgfSk7XG4gICAgICAgIHJldHVybiB7IHN1bW1hcnk6IGNsZWFuQ29tbWFuZE91dHB1dChvdXQpLCBieTogJ2NvbW1hbmQnIH07XG4gICAgICB9IGNhdGNoIChlKSB7XG4gICAgICAgIGNvbnNvbGUud2FybihQUkVGSVgsIGB0aGUgc3VtbWFyeSBjb21tYW5kIGZhaWxlZCAoJHtlcnJvclRleHQoZSl9KTsgdXNlZCB0aGUgbW9kZWwtZnJlZSBzdW1tYXJ5IGluc3RlYWRgKTtcbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIHsgc3VtbWFyeTogbW9kZWxGcmVlU3VtbWFyeShibG9ja3MpLCBieTogJ21vZGVsLWZyZWUnIH07XG4gIH1cblxuICBhc3luYyBvcGVuUmV2aWV3KHNpZGViYXI6IGJvb2xlYW4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCB3cyA9IHRoaXMuYXBwLndvcmtzcGFjZTtcbiAgICBjb25zdCBvcGVuID0gd3MuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfVFlQRSlbMF07XG4gICAgY29uc3QgbGVhZiA9IG9wZW4gPz8gKHNpZGViYXIgPyB3cy5nZXRSaWdodExlYWYoZmFsc2UpIDogd3MuZ2V0TGVhZigndGFiJykpO1xuICAgIGlmICghbGVhZikgcmV0dXJuO1xuICAgIGlmICghb3BlbikgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1RZUEUsIHN0YXRlOiB7fSwgYWN0aXZlOiB0cnVlIH0pO1xuICAgIHdzLnJldmVhbExlYWYobGVhZik7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHN1bW1hcml6ZUNvbW1hbmQocGF0aDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHIgPSBhd2FpdCB0aGlzLnN1bW1hcml6ZShwYXRoKTtcbiAgICAgIGlmIChyLndyaXR0ZW4pIG5vdGlmeShgQ29tYmluZWQgdGhlIHN1bW1hcmllcyR7ci5yZWFzb24gPT09ICdjb21tYW5kJyA/ICcgd2l0aCB0aGUgc3VtbWFyeSBjb21tYW5kJyA6ICcnfS5gLCAnc3VjY2VzcycpO1xuICAgICAgZWxzZSBub3RpZnkoci5zb3VyY2VzLmxlbmd0aCA/ICdUaGlzIG5vdGUgaGFzIG9ubHkgb25lIGZpbGxlZCBzdW1tYXJ5OyB0aGVyZSBpcyBub3RoaW5nIHRvIGNvbWJpbmUuJyA6ICdUaGlzIG5vdGUgaGFzIG5vIGZpbGxlZCBzdW1tYXJpZXMgdG8gY29tYmluZS4nKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBub3RpZnkoYENvdWxkIG5vdCBjb21iaW5lIHRoZSBzdW1tYXJpZXM6ICR7ZXJyb3JUZXh0KGUpfWAsICdlcnJvcicpO1xuICAgIH1cbiAgfVxuXG4gIC8qKiBDb3VudHMgdGhlIG5vdGVzIHdob3NlIHN1bW1hcnkgaXMgbWlzc2luZyBvciBvdXQgb2YgZGF0ZSwgYXNrcywgdGhlbiBjb21iaW5lcyB0aGVtIHdpdGggYSBwcm9ncmVzcyBub3RpY2UuICovXG4gIGFzeW5jIHN1bW1hcml6ZUFsbCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCB0b2RvOiBzdHJpbmdbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgZmlsZSBvZiB0aGlzLmFwcC52YXVsdC5nZXRNYXJrZG93bkZpbGVzKCkpIHtcbiAgICAgIGlmICghdGhpcy5pc01lZXRpbmdGaWxlKGZpbGUpKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHRleHQgPSBhd2FpdCB0aGlzLmFwcC52YXVsdC5jYWNoZWRSZWFkKGZpbGUpO1xuICAgICAgY29uc3QgYmxvY2tzID0gc291cmNlQmxvY2tzKHRleHQsIHRoaXMuc2V0dGluZ3Muc291cmNlcyk7XG4gICAgICBpZiAoYmxvY2tzLmxlbmd0aCA8IDIpIGNvbnRpbnVlO1xuICAgICAgY29uc3Qgc2F2ZWQgPSB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlKT8uZnJvbnRtYXR0ZXI/LlsnU3VtbWFyeS1IYXNoJ107XG4gICAgICBjb25zdCBoYXNTdW1tYXJ5ID0gZmluZEJsb2Nrcyh0ZXh0KS5zb21lKChiKSA9PiBiLm5hbWUgPT09IFNVTU1BUlkpO1xuICAgICAgaWYgKCFoYXNTdW1tYXJ5IHx8IHNhdmVkICE9PSBzb3VyY2VIYXNoKGJsb2NrcykpIHRvZG8ucHVzaChmaWxlLnBhdGgpO1xuICAgIH1cbiAgICBpZiAoIXRvZG8ubGVuZ3RoKSB7XG4gICAgICBub3RpZnkoJ0V2ZXJ5IG1lZXRpbmcgbm90ZSB3aXRoIHR3byBvciBtb3JlIHN1bW1hcmllcyBhbHJlYWR5IGhhcyBhbiB1cC10by1kYXRlIGNvbWJpbmVkIHN1bW1hcnkuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IG4gPSB0b2RvLmxlbmd0aDtcbiAgICBjb25zdCBvayA9IGF3YWl0IGNvbmZpcm0odGhpcy5hcHAsIHtcbiAgICAgIHRpdGxlOiAnQ29tYmluZSBzdW1tYXJpZXMnLFxuICAgICAgbWVzc2FnZTogYENvbWJpbmUgdGhlIHN1bW1hcmllcyBpbiAke259IG1lZXRpbmcgbm90ZSR7biA9PT0gMSA/ICcnIDogJ3MnfT8gRWFjaCBnZXRzIGEgU3VtbWFyeSBibG9jayBhbmQgdHdvIHByb3BlcnRpZXM7IG5vdGhpbmcgZWxzZSBpbiB0aGUgbm90ZXMgY2hhbmdlcy5gLFxuICAgICAgYWN0aW9uOiAnQ29tYmluZSBzdW1tYXJpZXMnLFxuICAgIH0pO1xuICAgIGlmICghb2spIHJldHVybjtcbiAgICBjb25zdCBwcm9ncmVzcyA9IG5vdGlmeShgQ29tYmluaW5nIHN1bW1hcmllczogMCBvZiAke259YCwgJ2luZm8nLCAwKTtcbiAgICBsZXQgZG9uZSA9IDA7XG4gICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgcGF0aCBvZiB0b2RvKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCB0aGlzLnN1bW1hcml6ZShwYXRoKTtcbiAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgZmFpbGVkLnB1c2gocGF0aCk7XG4gICAgICAgIGNvbnNvbGUud2FybihQUkVGSVgsIGBjb3VsZCBub3QgY29tYmluZSB0aGUgc3VtbWFyaWVzIGluICR7cGF0aH1gLCBlKTtcbiAgICAgIH1cbiAgICAgIHByb2dyZXNzLnNldFRleHQoYENvbWJpbmluZyBzdW1tYXJpZXM6ICR7Kytkb25lfSBvZiAke259YCk7XG4gICAgfVxuICAgIHByb2dyZXNzLmhpZGUoKTtcbiAgICBpZiAoZmFpbGVkLmxlbmd0aCkgbm90aWZ5KGBDb21iaW5lZCBzdW1tYXJpZXMgaW4gJHtuIC0gZmFpbGVkLmxlbmd0aH0gb2YgJHtufSBub3Rlcy4gJHtmYWlsZWQubGVuZ3RofSBmYWlsZWQ7IHNlZSB0aGUgY29uc29sZS5gLCAnZXJyb3InKTtcbiAgICBlbHNlIG5vdGlmeShgQ29tYmluZWQgc3VtbWFyaWVzIGluICR7bn0gbm90ZSR7biA9PT0gMSA/ICcnIDogJ3MnfS5gLCAnc3VjY2VzcycpO1xuICB9XG5cbiAgLyoqIEFmdGVyIGEgbWVldGluZyBub3RlIGNoYW5nZXMsIGNvbWJpbmUgaXRzIHN1bW1hcmllcyBhZ2FpbiBvbmNlIHRoZSB3cml0ZXMgaGF2ZSBzZXR0bGVkLCBpZiBpdHMgc291cmNlcyBjaGFuZ2VkLiAqL1xuICBwcml2YXRlIHNjaGVkdWxlU3VtbWFyeShmaWxlOiB1bmtub3duKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnNldHRpbmdzLmF1dG9Pbk1vZGlmeSB8fCAhKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkgfHwgZmlsZS5leHRlbnNpb24gIT09ICdtZCcpIHJldHVybjtcbiAgICBjb25zdCBwYXRoID0gZmlsZS5wYXRoO1xuICAgIGNsZWFyVGltZW91dCh0aGlzLnRpbWVycy5nZXQocGF0aCkpO1xuICAgIHRoaXMudGltZXJzLnNldChcbiAgICAgIHBhdGgsXG4gICAgICBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgICAgdGhpcy50aW1lcnMuZGVsZXRlKHBhdGgpO1xuICAgICAgICBjb25zdCBub3cgPSB0aGlzLmFwcC52YXVsdC5nZXRGaWxlQnlQYXRoKHBhdGgpO1xuICAgICAgICBpZiAoIW5vdyB8fCAhdGhpcy5pc01lZXRpbmdGaWxlKG5vdykgfHwgdGhpcy5ydW5uaW5nLmhhcyhwYXRoKSkgcmV0dXJuO1xuICAgICAgICB0aGlzLnN1bW1hcml6ZShwYXRoLCB7IGZvcmNlOiBmYWxzZSB9KS5jYXRjaCgoZSkgPT4gY29uc29sZS53YXJuKFBSRUZJWCwgYGNvdWxkIG5vdCBjb21iaW5lIHRoZSBzdW1tYXJpZXMgaW4gJHtwYXRofWAsIGUpKTtcbiAgICAgIH0sIEFVVE9fREVMQVlfTVMpLFxuICAgICk7XG4gIH1cblxuICAvKiogUmVhZGluZyB2aWV3OiBzb3VyY2Ugc2VjdGlvbnMgc3RhcnQgY29sbGFwc2VkIHVuZGVyIHRoZWlyIGhlYWRpbmcsIGluIG5vdGVzIHdpdGggYSBjb21iaW5lZCBzdW1tYXJ5LiAqL1xuICBwcml2YXRlIGZvbGRTb3VyY2VzKGVsOiBIVE1MRWxlbWVudCwgY3R4OiBNYXJrZG93blBvc3RQcm9jZXNzb3JDb250ZXh0KTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnNldHRpbmdzLmZvbGRTb3VyY2VzKSByZXR1cm47XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEZpbGVCeVBhdGgoY3R4LnNvdXJjZVBhdGgpO1xuICAgIGlmICghZmlsZSB8fCAhdGhpcy5pc01lZXRpbmdGaWxlKGZpbGUpKSByZXR1cm47XG4gICAgY29uc3QgaW5mbyA9IGN0eC5nZXRTZWN0aW9uSW5mbyhlbCk7XG4gICAgaWYgKCFpbmZvIHx8ICFmaW5kQmxvY2tzKGluZm8udGV4dCkuc29tZSgoYikgPT4gYi5uYW1lID09PSBTVU1NQVJZKSkgcmV0dXJuO1xuICAgIGZvciAoY29uc3QgciBvZiBzb3VyY2VSYW5nZXMoaW5mby50ZXh0LCB0aGlzLnNldHRpbmdzLnNvdXJjZXMpKSB7XG4gICAgICBpZiAoaW5mby5saW5lU3RhcnQgPT09IHIuaGVhZGluZykge1xuICAgICAgICBlbC5hZGRDbGFzcygnbWVldGluZy1tZXJnZS1zb3VyY2UtaGVhZGluZycpO1xuICAgICAgICBlbC5zZXRBdHRyKCd0aXRsZScsICdTaG93IG9yIGhpZGUgdGhlIHNvdXJjZSBzdW1tYXJpZXMnKTtcbiAgICAgICAgZWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgICAgY29uc3QgdmlldyA9IGVsLmNsb3Nlc3QoJy5tYXJrZG93bi1wcmV2aWV3LXZpZXcnKTtcbiAgICAgICAgICB2aWV3Py50b2dnbGVDbGFzcygnbWVldGluZy1tZXJnZS1zb3VyY2VzLW9wZW4nLCAhdmlldy5oYXNDbGFzcygnbWVldGluZy1tZXJnZS1zb3VyY2VzLW9wZW4nKSk7XG4gICAgICAgIH0pO1xuICAgICAgfSBlbHNlIGlmIChpbmZvLmxpbmVTdGFydCA+IHIuaGVhZGluZyAmJiBpbmZvLmxpbmVTdGFydCA8PSByLnRvKSBlbC5hZGRDbGFzcygnbWVldGluZy1tZXJnZS1zb3VyY2UtYm9keScpO1xuICAgIH1cbiAgfVxufVxuIiwgIi8vIFJ1bm5pbmcgdGhlIHN1bW1hcnkgY29tbWFuZDogYSBzaGVsbCBjb21tYW5kIHRoYXQgcmVhZHMgdGhlIHByb21wdCBvbiBzdGRpbiBhbmQgd3JpdGVzIHRoZSBzdW1tYXJ5IHRvIHN0ZG91dC5cbi8vIE5vZGUgb25seSAoZGVza3RvcCk7IG5vIG9ic2lkaWFuIGltcG9ydCwgc28gaXQgaXMgdGVzdGVkIHdpdGggcmVhbCBwcm9jZXNzZXMuXG5pbXBvcnQgdHlwZSB7IENoaWxkUHJvY2VzcyB9IGZyb20gJ25vZGU6Y2hpbGRfcHJvY2Vzcyc7XG5cbmV4cG9ydCBjb25zdCBDT01NQU5EX1RJTUVPVVRfTVMgPSAxMjBfMDAwO1xuXG4vKipcbiAqIFJ1bnMgYGNvbW1hbmRgIGluIHRoZSB1c2VyJ3MgbG9naW4gc2hlbGwgKHNvIGEgdG9vbCBpbnN0YWxsZWQgaW4gdGhlaXIgcHJvZmlsZSdzIFBBVEggaXMgZm91bmQpLCB3cml0ZXMgYGlucHV0YCB0b1xuICogaXRzIHN0ZGluIGFuZCByZXNvbHZlcyB0byBpdHMgc3Rkb3V0LiBSZWplY3RzIHdoZW4gaXQgY2Fubm90IHN0YXJ0LCBleGl0cyB3aXRoIGFuIGVycm9yIG9yIHJ1bnMgcGFzdCBgdGltZW91dE1zYCAodGhlblxuICogaXQgYW5kIGV2ZXJ5IHByb2Nlc3MgaXQgc3RhcnRlZCBhcmUgc3RvcHBlZCkuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBydW5Db21tYW5kKGNvbW1hbmQ6IHN0cmluZywgaW5wdXQ6IHN0cmluZywgbzogeyBjd2Q/OiBzdHJpbmc7IHRpbWVvdXRNcz86IG51bWJlciB9ID0ge30pOiBQcm9taXNlPHN0cmluZz4ge1xuICBjb25zdCBjcCA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpIGFzIHR5cGVvZiBpbXBvcnQoJ25vZGU6Y2hpbGRfcHJvY2VzcycpO1xuICBjb25zdCB3aW4gPSBwcm9jZXNzLnBsYXRmb3JtID09PSAnd2luMzInO1xuICBjb25zdCBzaGVsbCA9IHdpbiA/IHByb2Nlc3MuZW52LkNvbVNwZWMgfHwgJ2NtZC5leGUnIDogcHJvY2Vzcy5lbnYuU0hFTEwgfHwgJy9iaW4vc2gnO1xuICBjb25zdCBhcmdzID0gd2luID8gWycvZCcsICcvcycsICcvYycsIGNvbW1hbmRdIDogWyctbGMnLCBjb21tYW5kXTtcbiAgcmV0dXJuIG5ldyBQcm9taXNlKChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgY2hpbGQ6IENoaWxkUHJvY2VzcztcbiAgICB0cnkge1xuICAgICAgLy8gSXRzIG93biBwcm9jZXNzIGdyb3VwIChub3Qgb24gV2luZG93cyksIHNvIGEgdGltZW91dCBzdG9wcyB3aGF0IHRoZSBjb21tYW5kIHN0YXJ0ZWQgdG9vLCBub3QganVzdCB0aGUgc2hlbGwuXG4gICAgICBjaGlsZCA9IGNwLnNwYXduKHNoZWxsLCBhcmdzLCB7IGN3ZDogby5jd2QsIGVudjogcHJvY2Vzcy5lbnYsIHN0ZGlvOiBbJ3BpcGUnLCAncGlwZScsICdwaXBlJ10sIGRldGFjaGVkOiAhd2luIH0pO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIHJlamVjdChlKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgbGV0IG91dCA9ICcnO1xuICAgIGxldCBlcnIgPSAnJztcbiAgICBsZXQgZG9uZSA9IGZhbHNlO1xuICAgIGNvbnN0IGZpbmlzaCA9IChlOiBFcnJvciB8IG51bGwpID0+IHtcbiAgICAgIGlmIChkb25lKSByZXR1cm47XG4gICAgICBkb25lID0gdHJ1ZTtcbiAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICBpZiAoZSkgcmVqZWN0KGUpO1xuICAgICAgZWxzZSByZXNvbHZlKG91dCk7XG4gICAgfTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgaWYgKHdpbiB8fCAhY2hpbGQucGlkKSB0aHJvdyBuZXcgRXJyb3IoJ25vIHByb2Nlc3MgZ3JvdXAnKTtcbiAgICAgICAgcHJvY2Vzcy5raWxsKC1jaGlsZC5waWQsICdTSUdURVJNJyk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgY2hpbGQua2lsbCgnU0lHVEVSTScpO1xuICAgICAgfVxuICAgICAgZmluaXNoKG5ldyBFcnJvcihgdGltZWQgb3V0IGFmdGVyICR7TWF0aC5yb3VuZCgoby50aW1lb3V0TXMgPz8gQ09NTUFORF9USU1FT1VUX01TKSAvIDEwMDApfSBzYCkpO1xuICAgIH0sIG8udGltZW91dE1zID8/IENPTU1BTkRfVElNRU9VVF9NUyk7XG4gICAgY2hpbGQuc3Rkb3V0Py5vbignZGF0YScsIChkKSA9PiAob3V0ICs9IFN0cmluZyhkKSkpO1xuICAgIGNoaWxkLnN0ZGVycj8ub24oJ2RhdGEnLCAoZCkgPT4gKGVyciArPSBTdHJpbmcoZCkpKTtcbiAgICBjaGlsZC5vbignZXJyb3InLCAoZSkgPT4gZmluaXNoKGUpKTtcbiAgICBjaGlsZC5vbignY2xvc2UnLCAoY29kZSkgPT4gZmluaXNoKGNvZGUgPT09IDAgPyBudWxsIDogbmV3IEVycm9yKGBleGl0ZWQgd2l0aCBjb2RlICR7Y29kZX0ke2Vyci50cmltKCkgPyBgOiAke2Vyci50cmltKCkuc2xpY2UoMCwgMzAwKX1gIDogJyd9YCkpKTtcbiAgICAvLyBBIGNvbW1hbmQgdGhhdCBleGl0cyB3aXRob3V0IHJlYWRpbmcgaXRzIGlucHV0IGNsb3NlcyB0aGUgcGlwZTsgdGhhdCBpcyBpdHMgZXhpdCBjb2RlJ3MgYnVzaW5lc3MsIG5vdCBhbiBlcnJvciBoZXJlLlxuICAgIGNoaWxkLnN0ZGluPy5vbignZXJyb3InLCAoKSA9PiB1bmRlZmluZWQpO1xuICAgIGNoaWxkLnN0ZGluPy5lbmQoaW5wdXQpO1xuICB9KTtcbn1cbiIsICIvLyBSZWFkaW5nIGEgbWVldGluZyBub3RlJ3MgdGV4dDogZnJvbnRtYXR0ZXIsIG1hcmtlciBibG9ja3MgKGA8IS0tIEJFR0lOIFggLS0+YCAuLi4gYDwhLS0gRU5EIFggLS0+YCkgYW5kIHNlY3Rpb25zLlxuLy8gVGV4dC1vbmx5IGhlbHBlcnMgc2hhcmVkIGJ5IG1lcmdlLnRzIGFuZCBzdW1tYXJ5LnRzLlxuXG5leHBvcnQgaW50ZXJmYWNlIFNwbGl0IHtcbiAgLyoqIFRoZSBmcm9udG1hdHRlciB3aXRoIGl0cyBgLS0tYCBmZW5jZXMgYW5kIHRoZSBsaW5lIGJyZWFrIGFmdGVyIHRoZW0sIG9yICcnLiAqL1xuICBmcm9udG1hdHRlcjogc3RyaW5nO1xuICBib2R5OiBzdHJpbmc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBzcGxpdEZyb250bWF0dGVyKHRleHQ6IHN0cmluZyk6IFNwbGl0IHtcbiAgY29uc3QgbSA9IC9eLS0tXFxyP1xcbltcXHNcXFNdKj9cXHI/XFxuLS0tWyBcXHRdKig/Olxccj9cXG58JCkvLmV4ZWModGV4dCk7XG4gIHJldHVybiBtID8geyBmcm9udG1hdHRlcjogbVswXSwgYm9keTogdGV4dC5zbGljZShtWzBdLmxlbmd0aCkgfSA6IHsgZnJvbnRtYXR0ZXI6ICcnLCBib2R5OiB0ZXh0IH07XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQmxvY2sge1xuICAvKiogVGhlIG1hcmtlciBuYW1lLCB1cHBlciBjYXNlIHdvcmRzOiBgTE9DQUwgU1VNTUFSWWAgaW4gYDwhLS0gQkVHSU4gTE9DQUwgU1VNTUFSWSAoZG8gbm90IGVkaXQpIC0tPmAuICovXG4gIG5hbWU6IHN0cmluZztcbiAgLyoqIE9mZnNldHMgaW50byB0aGUgdGV4dDogdGhlIEJFR0lOIG1hcmtlcidzIHN0YXJ0LCB0aGUgRU5EIG1hcmtlcidzIGVuZCwgYW5kIHRoZSBpbm5lciBjb250ZW50IGJldHdlZW4gdGhlbS4gKi9cbiAgc3RhcnQ6IG51bWJlcjtcbiAgZW5kOiBudW1iZXI7XG4gIGlubmVyU3RhcnQ6IG51bWJlcjtcbiAgaW5uZXJFbmQ6IG51bWJlcjtcbiAgaW5uZXI6IHN0cmluZztcbiAgLyoqIGA8IS0tIEJFR0lOIFggKG1lcmdlZCkgLS0+YDogYW5vdGhlciBub3RlJ3MgY29weSBvZiBibG9jayBYLCBhZGRlZCBieSBhIG1lcmdlLiBJdCBjb3VudHMgYXMgWC4gKi9cbiAgbWVyZ2VkOiBib29sZWFuO1xufVxuXG5jb25zdCBCRUdJTiA9IC88IS0tWyBcXHRdKkJFR0lOWyBcXHRdKyhbQS1aMC05XVtBLVowLTlfXSooPzpbIC1dW0EtWjAtOV9dKykqKVxcYlteXFxuXSo/LS0+L2c7XG5cbi8qKiBUaGUgbWFya2VyIGJsb2NrcyBpbiBgdGV4dGAsIGluIG9yZGVyLiBBIEJFR0lOIHdpdGhvdXQgaXRzIEVORCBpcyBub3QgYSBibG9jay4gQmxvY2tzIGRvIG5vdCBuZXN0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGZpbmRCbG9ja3ModGV4dDogc3RyaW5nKTogQmxvY2tbXSB7XG4gIGNvbnN0IG91dDogQmxvY2tbXSA9IFtdO1xuICBCRUdJTi5sYXN0SW5kZXggPSAwO1xuICBsZXQgbTogUmVnRXhwRXhlY0FycmF5IHwgbnVsbDtcbiAgd2hpbGUgKChtID0gQkVHSU4uZXhlYyh0ZXh0KSkpIHtcbiAgICBjb25zdCBuYW1lID0gbVsxXTtcbiAgICAvLyBMaWtlIEJFR0lOLCBhbiBFTkQgbWF5IGhhdmUgdGV4dCBhZnRlciB0aGUgbmFtZSAoYDwhLS0gRU5EIFpPT00gTk9URVMgKGF1dG8pIC0tPmApLCBidXQgbm90IG1vcmUgb2YgYSBuYW1lLlxuICAgIGNvbnN0IGVuZCA9IG5ldyBSZWdFeHAoYDwhLS1bIFxcXFx0XSpFTkRbIFxcXFx0XSske25hbWUucmVwbGFjZSgvWy4qKz9eJHt9KCl8W1xcXVxcXFxdL2csICdcXFxcJCYnKX0oPyFbIC1dP1tBLVowLTlfXSlbXlxcXFxuXSo/LS0+YCwgJ2cnKTtcbiAgICBlbmQubGFzdEluZGV4ID0gbS5pbmRleCArIG1bMF0ubGVuZ3RoO1xuICAgIGNvbnN0IGUgPSBlbmQuZXhlYyh0ZXh0KTtcbiAgICBpZiAoIWUpIGNvbnRpbnVlO1xuICAgIG91dC5wdXNoKHsgbmFtZSwgc3RhcnQ6IG0uaW5kZXgsIGVuZDogZS5pbmRleCArIGVbMF0ubGVuZ3RoLCBpbm5lclN0YXJ0OiBtLmluZGV4ICsgbVswXS5sZW5ndGgsIGlubmVyRW5kOiBlLmluZGV4LCBpbm5lcjogdGV4dC5zbGljZShtLmluZGV4ICsgbVswXS5sZW5ndGgsIGUuaW5kZXgpLCBtZXJnZWQ6IC9cXChtZXJnZWRcXCkvaS50ZXN0KG1bMF0pIH0pO1xuICAgIEJFR0lOLmxhc3RJbmRleCA9IGUuaW5kZXggKyBlWzBdLmxlbmd0aDtcbiAgfVxuICByZXR1cm4gb3V0O1xufVxuXG5leHBvcnQgY29uc3QgaXNFbXB0eUJsb2NrID0gKGI6IEJsb2NrKTogYm9vbGVhbiA9PiAhYi5pbm5lci50cmltKCk7XG5cbi8qKiBSZXBsYWNlcyBvbmx5IHRoZSBpbm5lciBjb250ZW50IG9mIGBibG9ja2AgKGZvdW5kIGluIGB0ZXh0YCksIGtlZXBpbmcgYm90aCBtYXJrZXJzIGFzIHRoZXkgYXJlLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlcGxhY2VJbm5lcih0ZXh0OiBzdHJpbmcsIGJsb2NrOiBCbG9jaywgaW5uZXI6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGJvZHkgPSBpbm5lci50cmltKCkgPyBgXFxuJHtpbm5lci5yZXBsYWNlKC9eXFxuK3xcXHMrJC9nLCAnJyl9XFxuYCA6ICdcXG4nO1xuICByZXR1cm4gdGV4dC5zbGljZSgwLCBibG9jay5pbm5lclN0YXJ0KSArIGJvZHkgKyB0ZXh0LnNsaWNlKGJsb2NrLmlubmVyRW5kKTtcbn1cblxuLyoqIFRleHQgdGhlIHVzZXIgY2FuIHJlYWQgaW4gYSBibG9jayB3aXRob3V0IGl0IGVuZGluZyB0aGUgYmxvY2sgb3Igb3BlbmluZyBhIGNvbW1lbnQ6IGA8IS0tYCBhbmQgYC0tPmAgZXNjYXBlZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBlc2NhcGVNYXJrZXJzKHRleHQ6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiB0ZXh0LnJlcGxhY2UoLzwhLS0vZywgJyZsdDshLS0nKS5yZXBsYWNlKC8tLSE/Pi9nLCAnLS0mZ3Q7Jyk7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2VjdGlvbiB7XG4gIC8qKiBUaGUgaGVhZGluZyBsaW5lIGFzIHdyaXR0ZW4sIGxpbmUgYnJlYWsgaW5jbHVkZWQgKGAjIyMgQWdlbmRhXFxuYCksIG9yIG51bGwgZm9yIHRoZSB0ZXh0IGJlZm9yZSB0aGUgZmlyc3QgaGVhZGluZy4gKi9cbiAgaGVhZGluZzogc3RyaW5nIHwgbnVsbDtcbiAgLyoqIEV2ZXJ5dGhpbmcgYWZ0ZXIgdGhlIGhlYWRpbmcgbGluZSB1cCB0byB0aGUgbmV4dCBzZWN0aW9uLiAqL1xuICBjb250ZW50OiBzdHJpbmc7XG59XG5cbi8qKlxuICogVGhlIGJvZHkgY3V0IGF0IGl0cyBsZXZlbCAyIGFuZCAzIGhlYWRpbmdzLiBIZWFkaW5ncyBpbnNpZGUgbWFya2VyIGJsb2NrcyBhbmQgY29kZSBmZW5jZXMgZG8gbm90IGN1dCBpdCwgc28gYSBzb3VyY2VcbiAqIGJsb2NrJ3Mgb3duIGAjIyBLZXkgT3V0Y29tZXNgIHN0YXlzIGluIGl0cyBzZWN0aW9uLiBgam9pblNlY3Rpb25zYCBnaXZlcyB0aGUgYm9keSBiYWNrIHVuY2hhbmdlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNwbGl0U2VjdGlvbnMoYm9keTogc3RyaW5nKTogU2VjdGlvbltdIHtcbiAgY29uc3QgYmxvY2tzID0gZmluZEJsb2Nrcyhib2R5KTtcbiAgY29uc3QgaW5CbG9jayA9IChhdDogbnVtYmVyKSA9PiBibG9ja3Muc29tZSgoYikgPT4gYXQgPiBiLnN0YXJ0ICYmIGF0IDwgYi5lbmQpO1xuICBjb25zdCBzZWN0aW9uczogU2VjdGlvbltdID0gW3sgaGVhZGluZzogbnVsbCwgY29udGVudDogJycgfV07XG4gIGxldCBmZW5jZTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBhdCA9IDA7XG4gIGZvciAoY29uc3QgbGluZSBvZiBib2R5LnNwbGl0KC8oPzw9XFxuKS8pKSB7XG4gICAgY29uc3QgYmFyZSA9IGxpbmUucmVwbGFjZSgvXFxyP1xcbiQvLCAnJyk7XG4gICAgY29uc3QgZiA9IGluQmxvY2soYXQpID8gbnVsbCA6IC9eXFxzKihgYGArfH5+fispLy5leGVjKGJhcmUpO1xuICAgIGlmIChmKSBmZW5jZSA9IGZlbmNlID09PSBudWxsID8gZlsxXSA6IGJhcmUudHJpbSgpLnN0YXJ0c1dpdGgoZmVuY2UpID8gbnVsbCA6IGZlbmNlO1xuICAgIGlmIChmZW5jZSA9PT0gbnVsbCAmJiAhZiAmJiAhaW5CbG9jayhhdCkgJiYgL14jezIsM31bIFxcdF0rXFxTLy50ZXN0KGJhcmUpKSBzZWN0aW9ucy5wdXNoKHsgaGVhZGluZzogbGluZSwgY29udGVudDogJycgfSk7XG4gICAgZWxzZSBzZWN0aW9uc1tzZWN0aW9ucy5sZW5ndGggLSAxXS5jb250ZW50ICs9IGxpbmU7XG4gICAgYXQgKz0gbGluZS5sZW5ndGg7XG4gIH1cbiAgcmV0dXJuIHNlY3Rpb25zO1xufVxuXG5leHBvcnQgY29uc3Qgam9pblNlY3Rpb25zID0gKHNlY3Rpb25zOiBTZWN0aW9uW10pOiBzdHJpbmcgPT4gc2VjdGlvbnMubWFwKChzKSA9PiAocy5oZWFkaW5nID8/ICcnKSArIHMuY29udGVudCkuam9pbignJyk7XG5cbi8qKiBgIyMjIEZvbGxvdyB1cHM6YCBhbmQgYCMjIGZvbGxvdy11cHNgIGFyZSB0aGUgc2FtZSBoZWFkaW5nLiAqL1xuZXhwb3J0IGNvbnN0IGhlYWRpbmdLZXkgPSAoaGVhZGluZzogc3RyaW5nIHwgbnVsbCk6IHN0cmluZyA9PlxuICBoZWFkaW5nID09PSBudWxsID8gJycgOiBoZWFkaW5nLnRyaW0oKS5yZXBsYWNlKC9eIysvLCAnJykudG9Mb3dlckNhc2UoKS5yZXBsYWNlKC9bXmEtejAtOV0rL2csICcgJykudHJpbSgpO1xuIiwgIi8vIEZpbmRpbmcgbm90ZXMgd3JpdHRlbiB0d2ljZSBmb3IgdGhlIHNhbWUgbWVldGluZy4gUHVyZSBmdW5jdGlvbnMgb3ZlciBwbGFpbiBub3RlIHJlY29yZHMuXG5cbmV4cG9ydCBpbnRlcmZhY2UgTWVldGluZ05vdGUge1xuICBwYXRoOiBzdHJpbmc7XG4gIC8qKiBGaWxlIG5hbWUgd2l0aG91dCBgLm1kYC4gKi9cbiAgYmFzZW5hbWU6IHN0cmluZztcbiAgZXZlbnRJZDogc3RyaW5nO1xuICAvKiogWVlZWS1NTS1ERCwgb3IgJycuICovXG4gIGRhdGU6IHN0cmluZztcbiAgLyoqIEhIOk1NLCBvciAnJy4gKi9cbiAgc3RhcnQ6IHN0cmluZztcbiAgLyoqIFRoZSBmaWxlIG5hbWUgYW5kIGFueSBhbGlhc2VzOyB0aGUgYmVzdC1tYXRjaGluZyBwYWlyIG9mIHRpdGxlcyBjb3VudHMuICovXG4gIHRpdGxlczogc3RyaW5nW107XG4gIGF0dGVuZGVlczogc3RyaW5nW107XG4gIC8qKiBDcmVhdGVkIHRpbWUgaW4gbXMgKDAgd2hlbiB1bmtub3duKS4gKi9cbiAgY3RpbWU6IG51bWJlcjtcbiAgLyoqIGBQYXJ0LUtlcHQ6IHRydWVgIG9yIGEgYFBhcnQtT2ZgIGxpbms6IGFuIGludGVudGlvbmFsbHkgc2VwYXJhdGUgcGFydCBvZiBhIG1lZXRpbmcuICovXG4gIHBhcnQ6IGJvb2xlYW47XG4gIC8qKiBOb3RlcyB0aGUgdXNlciBjaG9zZSB0byBrZWVwIHNlcGFyYXRlIGZyb20gdGhpcyBvbmUgKGBNZXJnZS1LZXB0YCksIGFzIGxpbmsgdGFyZ2V0cy4gKi9cbiAga2VwdFdpdGg6IHN0cmluZ1tdO1xufVxuXG5leHBvcnQgdHlwZSBSZWFzb24gPSAnZXZlbnQtaWQnIHwgJ3RpbWUnIHwgJ3RpdGxlJztcblxuZXhwb3J0IGludGVyZmFjZSBDYW5kaWRhdGUge1xuICBhOiBzdHJpbmc7XG4gIGI6IHN0cmluZztcbiAgcmVhc29uOiBSZWFzb247XG4gIC8qKiBUaGUgdGl0bGUgc2ltaWxhcml0eSwgMCB0byAxLCB3aGF0ZXZlciB0aGUgcmVhc29uLiAqL1xuICBzY29yZTogbnVtYmVyO1xuICAvKiogTWludXRlcyBiZXR3ZWVuIHRoZSBzdGFydCB0aW1lcywgd2hlbiBib3RoIGhhdmUgb25lLiAqL1xuICBtaW51dGVzPzogbnVtYmVyO1xuICBkYXRlOiBzdHJpbmc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWF0Y2hPcHRpb25zIHtcbiAgLyoqIE1pbnV0ZXM7IGRlZmF1bHQgMjAuICovXG4gIHRpbWVXaW5kb3c/OiBudW1iZXI7XG4gIC8qKiAwIHRvIDE7IGRlZmF1bHQgMC44LiAqL1xuICB0aXRsZVRocmVzaG9sZD86IG51bWJlcjtcbn1cblxuLyoqIEtleXMgb2YgYSBub3RlJ3MgZnJvbnRtYXR0ZXIgdGhhdCB0aGUgbWF0Y2hlciByZWFkcy4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgTWF0Y2hLZXlzIHtcbiAgZXZlbnRJZEtleTogc3RyaW5nO1xuICBkYXRlS2V5OiBzdHJpbmc7XG4gIHN0YXJ0S2V5OiBzdHJpbmc7XG4gIGF0dGVuZGVlc0tleTogc3RyaW5nO1xuICBhbGlhc0tleTogc3RyaW5nO1xufVxuXG5jb25zdCBzdHIgPSAodjogdW5rbm93bik6IHN0cmluZyA9PiAodiA9PT0gbnVsbCB8fCB2ID09PSB1bmRlZmluZWQgPyAnJyA6IFN0cmluZyh2KS50cmltKCkpO1xuY29uc3QgbGlzdCA9ICh2OiB1bmtub3duKTogc3RyaW5nW10gPT4gKEFycmF5LmlzQXJyYXkodikgPyB2Lm1hcChzdHIpIDogc3RyKHYpID8gW3N0cih2KV0gOiBbXSkuZmlsdGVyKEJvb2xlYW4pO1xuY29uc3QgdHJ1dGh5ID0gKHY6IHVua25vd24pOiBib29sZWFuID0+IHYgPT09IHRydWUgfHwgL14odHJ1ZXx5ZXMpJC9pLnRlc3Qoc3RyKHYpKTtcblxuLyoqIGBbW0ZvbGRlci9Ob3RlI2h8QWxpYXNdXWAgLT4gYGZvbGRlci9ub3RlYDsgcGxhaW4gdGV4dCBpcyBsb3dlci1jYXNlZCBhcyBpcy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBsaW5rVGFyZ2V0KGxpbms6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IG0gPSAvXlxccyohP1xcW1xcWyhbXlxcXXwjXSopLy5leGVjKGxpbmspO1xuICByZXR1cm4gKG0gPyBtWzFdIDogbGluaykudHJpbSgpLnJlcGxhY2UoL1xcLm1kJC9pLCAnJykudG9Mb3dlckNhc2UoKTtcbn1cblxuLyoqIERhdGVzIGNvbWUgYXMgYDIwMjYtMDMtMDRgLCBhIERhdGUgKFlBTUwgcGFyc2VzIGJhcmUgZGF0ZXMpLCBvciBgMjAyNi0wMy0wNFQxMDowMGAuICovXG5leHBvcnQgZnVuY3Rpb24gbm9ybWFsaXplRGF0ZSh2OiB1bmtub3duKTogc3RyaW5nIHtcbiAgaWYgKHYgaW5zdGFuY2VvZiBEYXRlICYmICFpc05hTih2LmdldFRpbWUoKSkpIHJldHVybiB2LnRvSVNPU3RyaW5nKCkuc2xpY2UoMCwgMTApO1xuICBjb25zdCBtID0gL14oXFxkezR9KS0/KFxcZHsyfSktPyhcXGR7Mn0pLy5leGVjKHN0cih2KSk7XG4gIHJldHVybiBtID8gYCR7bVsxXX0tJHttWzJdfS0ke21bM119YCA6ICcnO1xufVxuXG4vKiogYDk6MDVgLCBgMDk6MDVgLCBgMDk6MDU6MDBgLCBgOTowNSBQTWAgLT4gYDA5OjA1YCAvIGAyMTowNWA7IGFueXRoaW5nIGVsc2UgLT4gJycuICovXG5leHBvcnQgZnVuY3Rpb24gbm9ybWFsaXplVGltZSh2OiB1bmtub3duKTogc3RyaW5nIHtcbiAgY29uc3QgbSA9IC9eKFxcZHsxLDJ9KTooXFxkezJ9KSg/OjpcXGR7Mn0pP1xccyooW2FwXVxcLj9tXFwuPyk/JC9pLmV4ZWMoc3RyKHYpKTtcbiAgaWYgKCFtKSByZXR1cm4gJyc7XG4gIGxldCBoID0gTnVtYmVyKG1bMV0pO1xuICBpZiAobVszXSkgaCA9IChoICUgMTIpICsgKC9ecC9pLnRlc3QobVszXSkgPyAxMiA6IDApO1xuICByZXR1cm4gaCA8IDI0ID8gYCR7U3RyaW5nKGgpLnBhZFN0YXJ0KDIsICcwJyl9OiR7bVsyXX1gIDogJyc7XG59XG5cbmNvbnN0IG1pbnV0ZXNPZiA9ICh0OiBzdHJpbmcpOiBudW1iZXIgPT4gTnVtYmVyKHQuc2xpY2UoMCwgMikpICogNjAgKyBOdW1iZXIodC5zbGljZSgzLCA1KSk7XG5cbi8qKiBBIG5vdGUgcmVjb3JkIGZyb20gaXRzIHBhdGgsIGZyb250bWF0dGVyIGFuZCBjcmVhdGVkIHRpbWUuICovXG5leHBvcnQgZnVuY3Rpb24gdG9NZWV0aW5nTm90ZShwYXRoOiBzdHJpbmcsIGZtOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVuZGVmaW5lZCwgY3RpbWU6IG51bWJlciwga2V5czogTWF0Y2hLZXlzKTogTWVldGluZ05vdGUge1xuICBjb25zdCBmID0gZm0gPz8ge307XG4gIGNvbnN0IGJhc2VuYW1lID0gcGF0aC5yZXBsYWNlKC9eLipcXC8vLCAnJykucmVwbGFjZSgvXFwubWQkL2ksICcnKTtcbiAgY29uc3QgZGF0ZSA9IG5vcm1hbGl6ZURhdGUoZltrZXlzLmRhdGVLZXldKSB8fCBub3JtYWxpemVEYXRlKGJhc2VuYW1lKTtcbiAgcmV0dXJuIHtcbiAgICBwYXRoLFxuICAgIGJhc2VuYW1lLFxuICAgIGV2ZW50SWQ6IHN0cihmW2tleXMuZXZlbnRJZEtleV0pLFxuICAgIGRhdGUsXG4gICAgc3RhcnQ6IG5vcm1hbGl6ZVRpbWUoZltrZXlzLnN0YXJ0S2V5XSksXG4gICAgdGl0bGVzOiBbYmFzZW5hbWUsIC4uLmxpc3QoZltrZXlzLmFsaWFzS2V5XSldLFxuICAgIGF0dGVuZGVlczogbGlzdChmW2tleXMuYXR0ZW5kZWVzS2V5XSksXG4gICAgY3RpbWUsXG4gICAgcGFydDogdHJ1dGh5KGZbJ1BhcnQtS2VwdCddKSB8fCBsaXN0KGZbJ1BhcnQtT2YnXSkubGVuZ3RoID4gMCxcbiAgICBrZXB0V2l0aDogbGlzdChmWydNZXJnZS1LZXB0J10pLm1hcChsaW5rVGFyZ2V0KSxcbiAgfTtcbn1cblxuLyoqXG4gKiBUaGUgY29tcGFyYWJsZSBmb3JtIG9mIGEgdGl0bGU6IGxvd2VyIGNhc2UsIGEgbGVhZGluZyBkYXRlIChgMjAyNjAzMDQtYCwgYDIwMjYtMDMtMDQgYCkgZHJvcHBlZCwgcHVuY3R1YXRpb24gYW5kIHRoZVxuICogc2VwYXJhdG9ycyB3cml0ZXJzIHN3YXAgKGBfIC0gPD4gOiAvIFx1MjAxNCBcdTIwMTNgIGFuZCB0aGUgbGlrZSkgdHVybmVkIGludG8gc3BhY2VzLCBzcGFjZXMgY29sbGFwc2VkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gbm9ybWFsaXplVGl0bGUodGl0bGU6IHN0cmluZyk6IHN0cmluZyB7XG4gIHJldHVybiB0aXRsZVxuICAgIC5ub3JtYWxpemUoJ05GS0QnKVxuICAgIC5yZXBsYWNlKC9bXFx1MDMwMC1cXHUwMzZmXS9nLCAnJylcbiAgICAudG9Mb3dlckNhc2UoKVxuICAgIC5yZXBsYWNlKC9cXC5tZCQvLCAnJylcbiAgICAucmVwbGFjZSgvXlxccyooXFxkezh9fFxcZHs0fS1cXGR7Mn0tXFxkezJ9KSg/PSR8W14wLTldKVtcXHNfLV0qLywgJycpXG4gICAgLnJlcGxhY2UoL1teXFxwe0x9XFxwe059XSsvZ3UsICcgJylcbiAgICAudHJpbSgpO1xufVxuXG5mdW5jdGlvbiBiaWdyYW1zKHM6IHN0cmluZyk6IE1hcDxzdHJpbmcsIG51bWJlcj4ge1xuICBjb25zdCBvdXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IHMubGVuZ3RoIC0gMTsgaSsrKSB7XG4gICAgY29uc3QgZyA9IHMuc2xpY2UoaSwgaSArIDIpO1xuICAgIG91dC5zZXQoZywgKG91dC5nZXQoZykgPz8gMCkgKyAxKTtcbiAgfVxuICByZXR1cm4gb3V0O1xufVxuXG4vKipcbiAqIEhvdyBhbGlrZSB0d28gdGl0bGVzIGFyZSwgMCB0byAxOiB0aGUgRGljZSBjb2VmZmljaWVudCBvZiB0aGUgY2hhcmFjdGVyIHBhaXJzIG9mIHRoZWlyIG5vcm1hbGl6ZWQgZm9ybXMgd2l0aCBzcGFjZXNcbiAqIHJlbW92ZWQsIHNvIGBBY21lIENvcnBgIGFuZCBgQWNtZUNvcnBgIG1hdGNoLiAxIHdoZW4gdGhlIG5vcm1hbGl6ZWQgZm9ybXMgYXJlIGVxdWFsLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2ltaWxhcml0eShhOiBzdHJpbmcsIGI6IHN0cmluZyk6IG51bWJlciB7XG4gIHJldHVybiBkaWNlT2Yobm9ybWFsaXplVGl0bGUoYSkucmVwbGFjZSgvIC9nLCAnJyksIG5vcm1hbGl6ZVRpdGxlKGIpLnJlcGxhY2UoLyAvZywgJycpKTtcbn1cblxuLyoqIFRoZSBEaWNlIGNvZWZmaWNpZW50IG9mIHR3byBhbHJlYWR5LW5vcm1hbGl6ZWQgc3RyaW5ncy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkaWNlT2YoeDogc3RyaW5nLCB5OiBzdHJpbmcpOiBudW1iZXIge1xuICBpZiAoeCA9PT0geSkgcmV0dXJuIHggPyAxIDogMDtcbiAgaWYgKHgubGVuZ3RoIDwgMiB8fCB5Lmxlbmd0aCA8IDIpIHJldHVybiAwO1xuICBjb25zdCBneCA9IGJpZ3JhbXMoeCk7XG4gIGNvbnN0IGd5ID0gYmlncmFtcyh5KTtcbiAgbGV0IGJvdGggPSAwO1xuICBmb3IgKGNvbnN0IFtnLCBuXSBvZiBneCkgYm90aCArPSBNYXRoLm1pbihuLCBneS5nZXQoZykgPz8gMCk7XG4gIHJldHVybiAoMiAqIGJvdGgpIC8gKHgubGVuZ3RoIC0gMSArICh5Lmxlbmd0aCAtIDEpKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHRpdGxlU2NvcmUoYTogTWVldGluZ05vdGUsIGI6IE1lZXRpbmdOb3RlKTogbnVtYmVyIHtcbiAgbGV0IGJlc3QgPSAwO1xuICBmb3IgKGNvbnN0IHggb2YgYS50aXRsZXMpIGZvciAoY29uc3QgeSBvZiBiLnRpdGxlcykgYmVzdCA9IE1hdGgubWF4KGJlc3QsIHNpbWlsYXJpdHkoeCwgeSkpO1xuICByZXR1cm4gYmVzdDtcbn1cblxuY29uc3QgcmVmZXJzVG8gPSAoZnJvbTogTWVldGluZ05vdGUsIHRvOiBNZWV0aW5nTm90ZSk6IGJvb2xlYW4gPT4ge1xuICBjb25zdCB0YXJnZXRzID0gW3RvLmJhc2VuYW1lLnRvTG93ZXJDYXNlKCksIHRvLnBhdGgucmVwbGFjZSgvXFwubWQkL2ksICcnKS50b0xvd2VyQ2FzZSgpXTtcbiAgcmV0dXJuIGZyb20ua2VwdFdpdGguc29tZSgoaykgPT4gdGFyZ2V0cy5pbmNsdWRlcyhrKSB8fCB0YXJnZXRzWzFdLmVuZHNXaXRoKGAvJHtrfWApKTtcbn07XG5cbi8qKiBXaHkgYGFgIGFuZCBgYmAgYXJlIHRoZSBzYW1lIG1lZXRpbmcsIG9yIG51bGwuICovXG5leHBvcnQgZnVuY3Rpb24gbWF0Y2hQYWlyKGE6IE1lZXRpbmdOb3RlLCBiOiBNZWV0aW5nTm90ZSwgbzogTWF0Y2hPcHRpb25zID0ge30pOiBDYW5kaWRhdGUgfCBudWxsIHtcbiAgaWYgKGEucGFydCB8fCBiLnBhcnQgfHwgcmVmZXJzVG8oYSwgYikgfHwgcmVmZXJzVG8oYiwgYSkpIHJldHVybiBudWxsO1xuICBjb25zdCB3aW5kb3cgPSBvLnRpbWVXaW5kb3cgPz8gMjA7XG4gIGNvbnN0IHRocmVzaG9sZCA9IG8udGl0bGVUaHJlc2hvbGQgPz8gMC44O1xuICBjb25zdCBzY29yZSA9IHRpdGxlU2NvcmUoYSwgYik7XG4gIGNvbnN0IG1pbnV0ZXMgPSBhLnN0YXJ0ICYmIGIuc3RhcnQgPyBNYXRoLmFicyhtaW51dGVzT2YoYS5zdGFydCkgLSBtaW51dGVzT2YoYi5zdGFydCkpIDogdW5kZWZpbmVkO1xuICBjb25zdCBiYXNlID0geyBhOiBhLnBhdGgsIGI6IGIucGF0aCwgc2NvcmUsIGRhdGU6IGEuZGF0ZSB8fCBiLmRhdGUsIC4uLihtaW51dGVzID09PSB1bmRlZmluZWQgPyB7fSA6IHsgbWludXRlcyB9KSB9O1xuICAvLyBBIHJlY3VycmluZyBzZXJpZXMgc2hhcmVzIG9uZSBldmVudCBpZCBhY3Jvc3Mgb2NjdXJyZW5jZXMsIHNvIHRoZSBpZCBvbmx5IGNvdW50cyBvbiB0aGUgc2FtZSBkYXRlIChvciB3aGVuIGEgZGF0ZSBpcyBtaXNzaW5nKS5cbiAgaWYgKGEuZXZlbnRJZCAmJiBhLmV2ZW50SWQgPT09IGIuZXZlbnRJZCAmJiAoIWEuZGF0ZSB8fCAhYi5kYXRlIHx8IGEuZGF0ZSA9PT0gYi5kYXRlKSkgcmV0dXJuIHsgLi4uYmFzZSwgcmVhc29uOiAnZXZlbnQtaWQnIH07XG4gIGlmICghYS5kYXRlIHx8IGEuZGF0ZSAhPT0gYi5kYXRlKSByZXR1cm4gbnVsbDtcbiAgLy8gVHdvIGRpZmZlcmVudCBjYWxlbmRhciBldmVudHM6IG9ubHkgYSBuZWFyLWlkZW50aWNhbCB0aXRsZSBzYXlzIHRoZXkgYXJlIG9uZSBtZWV0aW5nLlxuICBjb25zdCBkaWZmZXJlbnRFdmVudHMgPSAhIWEuZXZlbnRJZCAmJiAhIWIuZXZlbnRJZDtcbiAgaWYgKCFkaWZmZXJlbnRFdmVudHMgJiYgbWludXRlcyAhPT0gdW5kZWZpbmVkICYmIG1pbnV0ZXMgPD0gd2luZG93KSByZXR1cm4geyAuLi5iYXNlLCByZWFzb246ICd0aW1lJyB9O1xuICBpZiAoc2NvcmUgPj0gdGhyZXNob2xkKSByZXR1cm4geyAuLi5iYXNlLCByZWFzb246ICd0aXRsZScgfTtcbiAgcmV0dXJuIG51bGw7XG59XG5cbi8qKiBFdmVyeSBwYWlyIG9mIG5vdGVzIHRoYXQgbG9vayBsaWtlIHRoZSBzYW1lIG1lZXRpbmcsIG5ld2VzdCBkYXRlIGZpcnN0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGZpbmREdXBsaWNhdGVzKG5vdGVzOiBNZWV0aW5nTm90ZVtdLCBvOiBNYXRjaE9wdGlvbnMgPSB7fSk6IENhbmRpZGF0ZVtdIHtcbiAgY29uc3Qgb3V0OiBDYW5kaWRhdGVbXSA9IFtdO1xuICBjb25zdCBieURhdGUgPSBuZXcgTWFwPHN0cmluZywgTWVldGluZ05vdGVbXT4oKTtcbiAgY29uc3QgYnlFdmVudCA9IG5ldyBNYXA8c3RyaW5nLCBNZWV0aW5nTm90ZVtdPigpO1xuICBmb3IgKGNvbnN0IG4gb2Ygbm90ZXMpIHtcbiAgICBpZiAobi5kYXRlKSBieURhdGUuc2V0KG4uZGF0ZSwgWy4uLihieURhdGUuZ2V0KG4uZGF0ZSkgPz8gW10pLCBuXSk7XG4gICAgaWYgKG4uZXZlbnRJZCkgYnlFdmVudC5zZXQobi5ldmVudElkLCBbLi4uKGJ5RXZlbnQuZ2V0KG4uZXZlbnRJZCkgPz8gW10pLCBuXSk7XG4gIH1cbiAgY29uc3Qgc2VlbiA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBjb25zaWRlciA9IChncm91cDogTWVldGluZ05vdGVbXSkgPT4ge1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgZ3JvdXAubGVuZ3RoOyBpKyspIHtcbiAgICAgIGZvciAobGV0IGogPSBpICsgMTsgaiA8IGdyb3VwLmxlbmd0aDsgaisrKSB7XG4gICAgICAgIGNvbnN0IFthLCBiXSA9IGdyb3VwW2ldLnBhdGggPCBncm91cFtqXS5wYXRoID8gW2dyb3VwW2ldLCBncm91cFtqXV0gOiBbZ3JvdXBbal0sIGdyb3VwW2ldXTtcbiAgICAgICAgY29uc3Qga2V5ID0gYCR7YS5wYXRofVxcbiR7Yi5wYXRofWA7XG4gICAgICAgIGlmIChzZWVuLmhhcyhrZXkpKSBjb250aW51ZTtcbiAgICAgICAgc2Vlbi5hZGQoa2V5KTtcbiAgICAgICAgY29uc3QgYyA9IG1hdGNoUGFpcihhLCBiLCBvKTtcbiAgICAgICAgaWYgKGMpIG91dC5wdXNoKGMpO1xuICAgICAgfVxuICAgIH1cbiAgfTtcbiAgZm9yIChjb25zdCBnIG9mIGJ5RXZlbnQudmFsdWVzKCkpIGNvbnNpZGVyKGcpO1xuICBmb3IgKGNvbnN0IGcgb2YgYnlEYXRlLnZhbHVlcygpKSBjb25zaWRlcihnKTtcbiAgY29uc3QgcmFuazogUmVjb3JkPFJlYXNvbiwgbnVtYmVyPiA9IHsgJ2V2ZW50LWlkJzogMCwgdGltZTogMSwgdGl0bGU6IDIgfTtcbiAgcmV0dXJuIG91dC5zb3J0KCh4LCB5KSA9PiB5LmRhdGUubG9jYWxlQ29tcGFyZSh4LmRhdGUpIHx8IHJhbmtbeC5yZWFzb25dIC0gcmFua1t5LnJlYXNvbl0gfHwgeC5hLmxvY2FsZUNvbXBhcmUoeS5hKSk7XG59XG4iLCAiLy8gTWVyZ2luZyB0d28gbm90ZXMgb2Ygb25lIG1lZXRpbmcgaW50byBvbmUsIGFzIHRleHQuIG1haW4udHMgcmVhZHMgdGhlIGZpbGVzLCBjYWxscyB0aGVzZSBhbmQgd3JpdGVzIHRoZSByZXN1bHQuXG5pbXBvcnQgeyBmaW5kQmxvY2tzLCBoZWFkaW5nS2V5LCBpc0VtcHR5QmxvY2ssIGpvaW5TZWN0aW9ucywgcmVwbGFjZUlubmVyLCBzcGxpdFNlY3Rpb25zLCB0eXBlIEJsb2NrLCB0eXBlIFNlY3Rpb24gfSBmcm9tICcuL21hcmtkb3duJztcbmltcG9ydCB7IGxpbmtUYXJnZXQsIHR5cGUgTWVldGluZ05vdGUgfSBmcm9tICcuL21hdGNoJztcblxuLyoqIFRoZSBub3RlIHRoYXQgc3RheXM6IHRoZSBvbmUgd2l0aCBhbiBldmVudCBpZCwgdGhlbiB0aGUgb25lIHdpdGggbW9yZSBhdHRlbmRlZXMsIHRoZW4gdGhlIG9sZGVyIG9uZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjaG9vc2VTdXJ2aXZvcjxUIGV4dGVuZHMgUGljazxNZWV0aW5nTm90ZSwgJ3BhdGgnIHwgJ2V2ZW50SWQnIHwgJ2F0dGVuZGVlcycgfCAnY3RpbWUnPj4oYTogVCwgYjogVCk6IHsgc3Vydml2b3I6IFQ7IGxvc2VyOiBUIH0ge1xuICBjb25zdCBwaWNrID0gKGZpcnN0OiBib29sZWFuKSA9PiAoZmlyc3QgPyB7IHN1cnZpdm9yOiBhLCBsb3NlcjogYiB9IDogeyBzdXJ2aXZvcjogYiwgbG9zZXI6IGEgfSk7XG4gIGlmICghIWEuZXZlbnRJZCAhPT0gISFiLmV2ZW50SWQpIHJldHVybiBwaWNrKCEhYS5ldmVudElkKTtcbiAgaWYgKGEuYXR0ZW5kZWVzLmxlbmd0aCAhPT0gYi5hdHRlbmRlZXMubGVuZ3RoKSByZXR1cm4gcGljayhhLmF0dGVuZGVlcy5sZW5ndGggPiBiLmF0dGVuZGVlcy5sZW5ndGgpO1xuICBpZiAoYS5jdGltZSAmJiBiLmN0aW1lICYmIGEuY3RpbWUgIT09IGIuY3RpbWUpIHJldHVybiBwaWNrKGEuY3RpbWUgPCBiLmN0aW1lKTtcbiAgcmV0dXJuIHBpY2soYS5wYXRoIDw9IGIucGF0aCk7XG59XG5cbmNvbnN0IGJsYW5rID0gKHY6IHVua25vd24pOiBib29sZWFuID0+IHYgPT09IHVuZGVmaW5lZCB8fCB2ID09PSBudWxsIHx8IHYgPT09ICcnIHx8IChBcnJheS5pc0FycmF5KHYpICYmIHYubGVuZ3RoID09PSAwKTtcbmNvbnN0IGl0ZW1LZXkgPSAodjogdW5rbm93bik6IHN0cmluZyA9PiAodHlwZW9mIHYgPT09ICdzdHJpbmcnID8gbGlua1RhcmdldCh2KSA6IEpTT04uc3RyaW5naWZ5KHYpKTtcblxuZnVuY3Rpb24gdW5pb24oYTogdW5rbm93bltdLCBiOiB1bmtub3duW10pOiB1bmtub3duW10ge1xuICBjb25zdCBvdXQgPSBbLi4uYV07XG4gIGNvbnN0IHNlZW4gPSBuZXcgU2V0KGEubWFwKGl0ZW1LZXkpKTtcbiAgZm9yIChjb25zdCB2IG9mIGIpIHtcbiAgICBpZiAoYmxhbmsodikgfHwgc2Vlbi5oYXMoaXRlbUtleSh2KSkpIGNvbnRpbnVlO1xuICAgIHNlZW4uYWRkKGl0ZW1LZXkodikpO1xuICAgIG91dC5wdXNoKHYpO1xuICB9XG4gIHJldHVybiBvdXQ7XG59XG5cbi8qKiBCb3RoIG5vdGVzJyBwcm9wZXJ0aWVzOiB0aGUgc3Vydml2b3IncyB2YWx1ZSB3aW5zLCB0aGUgbG9zZXIgZmlsbHMgd2hhdCBpcyBtaXNzaW5nLCBhbmQgbGlzdHMgYXJlIGpvaW5lZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBtZXJnZUZyb250bWF0dGVyKHN1cnZpdm9yOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiwgbG9zZXI6IFJlY29yZDxzdHJpbmcsIHVua25vd24+KTogUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICBjb25zdCBvdXQ6IFJlY29yZDxzdHJpbmcsIHVua25vd24+ID0geyAuLi5zdXJ2aXZvciB9O1xuICBmb3IgKGNvbnN0IFtrZXksIHZhbHVlXSBvZiBPYmplY3QuZW50cmllcyhsb3NlcikpIHtcbiAgICBjb25zdCBjdXIgPSBvdXRba2V5XTtcbiAgICBpZiAoYmxhbmsoY3VyKSkge1xuICAgICAgaWYgKCFibGFuayh2YWx1ZSkgfHwgIShrZXkgaW4gb3V0KSkgb3V0W2tleV0gPSB2YWx1ZTtcbiAgICB9IGVsc2UgaWYgKEFycmF5LmlzQXJyYXkoY3VyKSkgb3V0W2tleV0gPSB1bmlvbihjdXIsIEFycmF5LmlzQXJyYXkodmFsdWUpID8gdmFsdWUgOiBbdmFsdWVdKTtcbiAgfVxuICByZXR1cm4gb3V0O1xufVxuXG5jb25zdCBsaW5lS2V5ID0gKGxpbmU6IHN0cmluZyk6IHN0cmluZyA9PiBsaW5lLnRyaW0oKS5yZXBsYWNlKC9cXHMrL2csICcgJyk7XG5jb25zdCBibG9ja0tleSA9IChpbm5lcjogc3RyaW5nKTogc3RyaW5nID0+IGlubmVyLnNwbGl0KCdcXG4nKS5tYXAobGluZUtleSkuZmlsdGVyKEJvb2xlYW4pLmpvaW4oJ1xcbicpO1xuXG5pbnRlcmZhY2UgQ2h1bmsge1xuICB0ZXh0OiBzdHJpbmc7XG4gIC8qKiBBIG1hcmtlciBibG9jayBvciBhIGNvZGUgZmVuY2U6IGtlcHQgb3IgZHJvcHBlZCB3aG9sZSwgYnkgaXRzIGV4YWN0IHRleHQuICovXG4gIGF0b21pYzogYm9vbGVhbjtcbn1cblxuY29uc3QgTElTVF9JVEVNID0gL14oXFxzKikoPzpbLSorXXxcXGQrWy4pXSlbIFxcdF0vO1xuY29uc3QgaW5kZW50T2YgPSAobGluZTogc3RyaW5nKTogbnVtYmVyID0+IC9eXFxzKi8uZXhlYyhsaW5lKSFbMF0ubGVuZ3RoO1xuY29uc3QgaXNUYWJsZUxpbmUgPSAobGluZTogc3RyaW5nKTogYm9vbGVhbiA9PiBsaW5lLnRyaW0oKS5zdGFydHNXaXRoKCd8Jyk7XG5cbi8qKlxuICogVGV4dCBjdXQgaW50byB1bml0czogZWFjaCBtYXJrZXIgYmxvY2sgYW5kIGVhY2ggZmVuY2VkIGNvZGUgYmxvY2ssIGVhY2ggbGlzdCBpdGVtIHdpdGggdGhlIGxpbmVzIGluZGVudGVkIHVuZGVyIGl0LFxuICogZWFjaCB0YWJsZSAoaXRzIHJ1biBvZiBgfGAgbGluZXMpLCBhbmQgZXZlcnkgb3RoZXIgbGluZSBvbiBpdHMgb3duLlxuICovXG5mdW5jdGlvbiBjaHVua3ModGV4dDogc3RyaW5nKTogQ2h1bmtbXSB7XG4gIGNvbnN0IG91dDogQ2h1bmtbXSA9IFtdO1xuICBjb25zdCBwdXNoTGluZXMgPSAocGFydDogc3RyaW5nKSA9PiB7XG4gICAgY29uc3QgbGluZXMgPSBwYXJ0LnNwbGl0KCdcXG4nKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGxpbmVzLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCBsaW5lID0gbGluZXNbaV07XG4gICAgICBjb25zdCBmID0gL15cXHMqKGBgYCt8fn5+KykvLmV4ZWMobGluZSk7XG4gICAgICBpZiAoZikge1xuICAgICAgICBsZXQgaiA9IGkgKyAxO1xuICAgICAgICB3aGlsZSAoaiA8IGxpbmVzLmxlbmd0aCAmJiAhbGluZXNbal0udHJpbSgpLnN0YXJ0c1dpdGgoZlsxXSkpIGorKztcbiAgICAgICAgb3V0LnB1c2goeyB0ZXh0OiBsaW5lcy5zbGljZShpLCBqICsgMSkuam9pbignXFxuJyksIGF0b21pYzogdHJ1ZSB9KTtcbiAgICAgICAgaSA9IGo7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgbGV0IGogPSBpICsgMTtcbiAgICAgIGNvbnN0IGl0ZW0gPSBMSVNUX0lURU0uZXhlYyhsaW5lKTtcbiAgICAgIGlmIChpdGVtKSB3aGlsZSAoaiA8IGxpbmVzLmxlbmd0aCAmJiBsaW5lc1tqXS50cmltKCkgJiYgaW5kZW50T2YobGluZXNbal0pID4gaXRlbVsxXS5sZW5ndGgpIGorKztcbiAgICAgIGVsc2UgaWYgKGlzVGFibGVMaW5lKGxpbmUpKSB3aGlsZSAoaiA8IGxpbmVzLmxlbmd0aCAmJiBpc1RhYmxlTGluZShsaW5lc1tqXSkpIGorKztcbiAgICAgIG91dC5wdXNoKHsgdGV4dDogbGluZXMuc2xpY2UoaSwgaikuam9pbignXFxuJyksIGF0b21pYzogZmFsc2UgfSk7XG4gICAgICBpID0gaiAtIDE7XG4gICAgfVxuICB9O1xuICBsZXQgYXQgPSAwO1xuICBmb3IgKGNvbnN0IGIgb2YgZmluZEJsb2Nrcyh0ZXh0KSkge1xuICAgIHB1c2hMaW5lcyh0ZXh0LnNsaWNlKGF0LCBiLnN0YXJ0KSk7XG4gICAgb3V0LnB1c2goeyB0ZXh0OiB0ZXh0LnNsaWNlKGIuc3RhcnQsIGIuZW5kKSwgYXRvbWljOiB0cnVlIH0pO1xuICAgIGF0ID0gYi5lbmQ7XG4gIH1cbiAgcHVzaExpbmVzKHRleHQuc2xpY2UoYXQpKTtcbiAgcmV0dXJuIG91dDtcbn1cblxuLyoqXG4gKiBBZGRzIHRoZSB1bml0cyBvZiBgZXh0cmFgIHRoYXQgYHRhcmdldGAgbGFja3MgdG8gdGhlIGVuZCBvZiBgdGFyZ2V0YCdzIHRleHQsIGJlZm9yZSBpdHMgdHJhaWxpbmcgYmxhbmsgbGluZXMuIEEgdW5pdFxuICogY291bnRzIGFzIHByZXNlbnQgb25seSB3aGVuIHRoZSBzdXJ2aXZvciBoYXMgYWxsIGl0cyBsaW5lcyBpbiBhIHJvdzsgYSB1bml0IGBleHRyYWAgcmVwZWF0cyBpcyBrZXB0IGVhY2ggdGltZS5cbiAqL1xuZnVuY3Rpb24gYXBwZW5kVW5pcXVlKHRhcmdldDogc3RyaW5nLCBleHRyYTogc3RyaW5nLCBza2lwVGl0bGU6IGJvb2xlYW4pOiBzdHJpbmcge1xuICBjb25zdCBoYXZlID0gYFxcbiR7dGFyZ2V0LnNwbGl0KCdcXG4nKS5tYXAobGluZUtleSkuam9pbignXFxuJyl9XFxuYDtcbiAgY29uc3QgaGFzVGl0bGUgPSAvXiNbIFxcdF0vbS50ZXN0KHRhcmdldCk7XG4gIGNvbnN0IGFkZDogc3RyaW5nW10gPSBbXTtcbiAgZm9yIChjb25zdCBjIG9mIGNodW5rcyhleHRyYSkpIHtcbiAgICBpZiAoYy5hdG9taWMpIHtcbiAgICAgIGlmICghdGFyZ2V0LmluY2x1ZGVzKGMudGV4dC50cmltKCkpKSBhZGQucHVzaChjLnRleHQpO1xuICAgICAgY29udGludWU7XG4gICAgfVxuICAgIGNvbnN0IGsgPSBjLnRleHQuc3BsaXQoJ1xcbicpLm1hcChsaW5lS2V5KS5qb2luKCdcXG4nKTtcbiAgICBpZiAoIWspIGFkZC5wdXNoKCcnKTtcbiAgICBlbHNlIGlmIChza2lwVGl0bGUgJiYgaGFzVGl0bGUgJiYgL14jWyBcXHRdLy50ZXN0KGMudGV4dC50cmltKCkpKSBjb250aW51ZTtcbiAgICBlbHNlIGlmICghaGF2ZS5pbmNsdWRlcyhgXFxuJHtrfVxcbmApKSBhZGQucHVzaChjLnRleHQpO1xuICB9XG4gIGNvbnN0IHRleHQgPSBhZGQuam9pbignXFxuJykucmVwbGFjZSgvXlxcbit8XFxuKyQvZywgJycpLnJlcGxhY2UoL1xcbnszLH0vZywgJ1xcblxcbicpO1xuICBpZiAoIXRleHQudHJpbSgpKSByZXR1cm4gdGFyZ2V0O1xuICBjb25zdCB0YWlsID0gL1xcbiokLy5leGVjKHRhcmdldCkhWzBdO1xuICBjb25zdCBoZWFkID0gdGFyZ2V0LnNsaWNlKDAsIHRhcmdldC5sZW5ndGggLSB0YWlsLmxlbmd0aCk7XG4gIHJldHVybiBgJHtoZWFkfSR7aGVhZCA/ICdcXG4nIDogJyd9JHt0ZXh0fSR7dGFpbC5sZW5ndGggPyB0YWlsIDogJ1xcbid9YDtcbn1cblxuLyoqIFRoZSBzZWN0aW9uIGhvbGRpbmcgdGhlIGZpcnN0IG1hcmtlciBibG9jayBvZiB0aGlzIG5hbWUsIGlmIGFueSwgYW5kIHRoYXQgc2VjdGlvbidzIGJsb2NrcyBvZiB0aGUgbmFtZS4gKi9cbmZ1bmN0aW9uIGxvY2F0ZShzZWN0aW9uczogU2VjdGlvbltdLCBuYW1lOiBzdHJpbmcpOiB7IGluZGV4OiBudW1iZXI7IGJsb2NrczogQmxvY2tbXSB9IHwgbnVsbCB7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgc2VjdGlvbnMubGVuZ3RoOyBpKyspIHtcbiAgICBjb25zdCBibG9ja3MgPSBmaW5kQmxvY2tzKHNlY3Rpb25zW2ldLmNvbnRlbnQpLmZpbHRlcigoYikgPT4gYi5uYW1lID09PSBuYW1lKTtcbiAgICBpZiAoYmxvY2tzLmxlbmd0aCkgcmV0dXJuIHsgaW5kZXg6IGksIGJsb2NrcyB9O1xuICB9XG4gIHJldHVybiBudWxsO1xufVxuXG4vKipcbiAqIFRoZSBzdXJ2aXZvcidzIGJvZHkgd2l0aCB0aGUgbG9zZXIncyBhZGRlZC4gQSBtYXJrZXIgYmxvY2sgYm90aCBoYXZlOiBhbiBlbXB0eSBvbmUgaXMgZmlsbGVkIGZyb20gdGhlIG90aGVyOyB0d28gZmlsbGVkXG4gKiBvbmVzIHRoYXQgZGlmZmVyIGFyZSBib3RoIGtlcHQsIHRoZSBsb3NlcidzIGFzIGA8IS0tIEJFR0lOIFggKG1lcmdlZCkgLS0+YCByaWdodCBhZnRlciB0aGUgc3Vydml2b3Incy4gQSBibG9jayBvbmx5IHRoZVxuICogbG9zZXIgaGFzIGNvbWVzIHdpdGggaXRzIHNlY3Rpb24uIFNlY3Rpb25zIGJvdGggaGF2ZSBnZXQgdGhlIGxvc2VyJ3MgbGlzdCBpdGVtcywgdGFibGVzIGFuZCBsaW5lcyB0aGUgc3Vydml2b3IgbGFja3M7XG4gKiBzZWN0aW9ucyBvbmx5IHRoZSBsb3NlciBoYXMgYXJlIGFkZGVkIGF0IHRoZSBlbmQuIE5vdGhpbmcgdGhlIGxvc2VyJ3MgaHVtYW4td3JpdHRlbiBzZWN0aW9ucyBzYXkgaXMgbG9zdC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1lcmdlQm9kaWVzKHN1cnZpdm9yOiBzdHJpbmcsIGxvc2VyOiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBzZWN0aW9ucyA9IHNwbGl0U2VjdGlvbnMoc3Vydml2b3IpO1xuICBmb3IgKGNvbnN0IGxzIG9mIHNwbGl0U2VjdGlvbnMobG9zZXIpKSB7XG4gICAgY29uc3QgYmxvY2tzID0gZmluZEJsb2Nrcyhscy5jb250ZW50KTtcbiAgICBjb25zdCBtb3ZlZDogQmxvY2tbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgbGIgb2YgYmxvY2tzKSB7XG4gICAgICBjb25zdCBmb3VuZCA9IGxvY2F0ZShzZWN0aW9ucywgbGIubmFtZSk7XG4gICAgICBpZiAoIWZvdW5kKSBjb250aW51ZTtcbiAgICAgIG1vdmVkLnB1c2gobGIpO1xuICAgICAgaWYgKGlzRW1wdHlCbG9jayhsYikgfHwgZm91bmQuYmxvY2tzLnNvbWUoKGIpID0+IGJsb2NrS2V5KGIuaW5uZXIpID09PSBibG9ja0tleShsYi5pbm5lcikpKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHRhcmdldCA9IHNlY3Rpb25zW2ZvdW5kLmluZGV4XTtcbiAgICAgIGNvbnN0IGVtcHR5ID0gZm91bmQuYmxvY2tzLmZpbmQoaXNFbXB0eUJsb2NrKTtcbiAgICAgIGlmIChlbXB0eSkge1xuICAgICAgICB0YXJnZXQuY29udGVudCA9IHJlcGxhY2VJbm5lcih0YXJnZXQuY29udGVudCwgZW1wdHksIGxiLmlubmVyKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG4gICAgICBjb25zdCBhZnRlciA9IGZvdW5kLmJsb2Nrc1tmb3VuZC5ibG9ja3MubGVuZ3RoIC0gMV0uZW5kO1xuICAgICAgY29uc3QgY29weSA9IGA8IS0tIEJFR0lOICR7bGIubmFtZX0gKG1lcmdlZCkgLS0+XFxuJHtsYi5pbm5lci5yZXBsYWNlKC9eXFxuK3xcXHMrJC9nLCAnJyl9XFxuPCEtLSBFTkQgJHtsYi5uYW1lfSAobWVyZ2VkKSAtLT5gO1xuICAgICAgdGFyZ2V0LmNvbnRlbnQgPSBgJHt0YXJnZXQuY29udGVudC5zbGljZSgwLCBhZnRlcil9XFxuJHtjb3B5fSR7dGFyZ2V0LmNvbnRlbnQuc2xpY2UoYWZ0ZXIpfWA7XG4gICAgfVxuICAgIGxldCBjb250ZW50ID0gbHMuY29udGVudDtcbiAgICBmb3IgKGNvbnN0IGxiIG9mIG1vdmVkLnJldmVyc2UoKSkgY29udGVudCA9IGNvbnRlbnQuc2xpY2UoMCwgbGIuc3RhcnQpICsgY29udGVudC5zbGljZShsYi5lbmQpO1xuICAgIGNvbnN0IHNhbWUgPSBzZWN0aW9ucy5maW5kKChzKSA9PiBoZWFkaW5nS2V5KHMuaGVhZGluZykgPT09IGhlYWRpbmdLZXkobHMuaGVhZGluZykgJiYgKHMuaGVhZGluZyA9PT0gbnVsbCkgPT09IChscy5oZWFkaW5nID09PSBudWxsKSk7XG4gICAgaWYgKHNhbWUpIHtcbiAgICAgIHNhbWUuY29udGVudCA9IGFwcGVuZFVuaXF1ZShzYW1lLmNvbnRlbnQsIGNvbnRlbnQsIGxzLmhlYWRpbmcgPT09IG51bGwpO1xuICAgICAgY29udGludWU7XG4gICAgfVxuICAgIGlmICghY29udGVudC50cmltKCkgJiYgbHMuaGVhZGluZyAhPT0gbnVsbCAmJiBibG9ja3MubGVuZ3RoKSBjb250aW51ZTsgLy8gaXRzIGJsb2NrcyB3ZXJlIGFsbCBtZXJnZWQgaW50byBvdGhlcnNcbiAgICBpZiAoIWNvbnRlbnQudHJpbSgpICYmIGxzLmhlYWRpbmcgPT09IG51bGwpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGxhc3QgPSBzZWN0aW9uc1tzZWN0aW9ucy5sZW5ndGggLSAxXTtcbiAgICBjb25zdCBsYXN0VGV4dCA9IChsYXN0LmhlYWRpbmcgPz8gJycpICsgbGFzdC5jb250ZW50O1xuICAgIGlmIChsYXN0VGV4dCAmJiAhbGFzdFRleHQuZW5kc1dpdGgoJ1xcblxcbicpKSBsYXN0LmNvbnRlbnQgKz0gbGFzdFRleHQuZW5kc1dpdGgoJ1xcbicpID8gJ1xcbicgOiAnXFxuXFxuJztcbiAgICBjb25zdCBoZWFkaW5nID0gbHMuaGVhZGluZyAmJiAhbHMuaGVhZGluZy5lbmRzV2l0aCgnXFxuJykgPyBgJHtscy5oZWFkaW5nfVxcbmAgOiBscy5oZWFkaW5nO1xuICAgIHNlY3Rpb25zLnB1c2goeyBoZWFkaW5nLCBjb250ZW50OiBjb250ZW50LmVuZHNXaXRoKCdcXG4nKSB8fCAhY29udGVudCA/IGNvbnRlbnQgOiBgJHtjb250ZW50fVxcbmAgfSk7XG4gIH1cbiAgcmV0dXJuIGpvaW5TZWN0aW9ucyhzZWN0aW9ucyk7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTGlua1RhcmdldHMge1xuICAvKiogVGhlIHN1cnZpdm9yIGFzIGEgd2lraWxpbmsgdGFyZ2V0IChgTm90ZWAgb3IgYEZvbGRlci9Ob3RlYCksIGZvciB0aGUgZmlsZSBiZWluZyByZXdyaXR0ZW4uICovXG4gIHdpa2k6IHN0cmluZztcbiAgLyoqIFRoZSBzdXJ2aXZvciBhcyBhIG1hcmtkb3duIGxpbmsgdGFyZ2V0LCB3aXRoIGAubWRgLiAqL1xuICBtYXJrZG93bjogc3RyaW5nO1xufVxuXG4vKiogYHRleHRgIHdpdGggYGZuYCBhcHBsaWVkIHRvIGV2ZXJ5dGhpbmcgb3V0c2lkZSBjb2RlOiBmZW5jZWQgY29kZSBibG9ja3MgYW5kIGlubGluZSBjb2RlIHNwYW5zIGFyZSBsZWZ0IGFzIHRoZXkgYXJlLiAqL1xuZnVuY3Rpb24gb3V0c2lkZUNvZGUodGV4dDogc3RyaW5nLCBmbjogKHByb3NlOiBzdHJpbmcpID0+IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGlubGluZSA9IChwcm9zZTogc3RyaW5nKSA9PiBwcm9zZS5zcGxpdCgvKCg/PCFgKShgKykoPyFgKVteXFxuXSo/KD88IWApXFwyKD8hYCkpLykubWFwKChwYXJ0LCBpKSA9PiAoaSAlIDMgPT09IDAgPyBmbihwYXJ0KSA6IGkgJSAzID09PSAxID8gcGFydCA6ICcnKSkuam9pbignJyk7XG4gIGxldCBvdXQgPSAnJztcbiAgbGV0IHByb3NlID0gJyc7XG4gIGxldCBmZW5jZTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGZvciAoY29uc3QgbGluZSBvZiB0ZXh0LnNwbGl0KC8oPzw9XFxuKS8pKSB7XG4gICAgY29uc3QgZiA9IC9eXFxzKihgYGArfH5+fispLy5leGVjKGxpbmUpO1xuICAgIGlmIChmZW5jZSA9PT0gbnVsbCAmJiAhZikge1xuICAgICAgcHJvc2UgKz0gbGluZTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBpZiAoZmVuY2UgPT09IG51bGwpIHtcbiAgICAgIG91dCArPSBpbmxpbmUocHJvc2UpO1xuICAgICAgcHJvc2UgPSAnJztcbiAgICAgIGZlbmNlID0gZiFbMV07XG4gICAgfSBlbHNlIGlmIChmICYmIGxpbmUudHJpbSgpLnN0YXJ0c1dpdGgoZmVuY2UpKSBmZW5jZSA9IG51bGw7XG4gICAgb3V0ICs9IGxpbmU7XG4gIH1cbiAgcmV0dXJuIG91dCArIGlubGluZShwcm9zZSk7XG59XG5cbi8qKlxuICogYHRleHRgIHdpdGggZWFjaCBtYXJrZG93biBsaW5rIGFuZCBlbWJlZCBvdXRzaWRlIGNvZGUgdGhhdCBgZm5gIGdpdmVzIGEgbmV3IHBhdGggZm9yIHJld3JpdHRlbiB0byBpdC4gYGZuYCBnZXRzIGV2ZXJ5XG4gKiB0YXJnZXQgdGhhdCBpcyBhIHBhdGggKG5vIHNjaGVtZSksIGRlY29kZWQgYW5kIHdpdGggYCMuLi5gIGN1dCBvZmY7IG51bGwgbGVhdmVzIHRoZSBsaW5rIGFzIGl0IGlzLiBtZXJnZSgpIHVzZXMgaXQgdG9cbiAqIGtlZXAgdGhlIGxvc2VyJ3MgcmVsYXRpdmUgbGlua3Mgd29ya2luZyBmcm9tIHRoZSBzdXJ2aXZvcidzIGZvbGRlci5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlYmFzZUxpbmtzKHRleHQ6IHN0cmluZywgZm46IChwYXRoOiBzdHJpbmcpID0+IHN0cmluZyB8IG51bGwpOiBzdHJpbmcge1xuICByZXR1cm4gb3V0c2lkZUNvZGUodGV4dCwgKHByb3NlKSA9PlxuICAgIHByb3NlLnJlcGxhY2UoLyghP1xcW1teXFxdXFxuXSpcXF1cXCgpKDxbXj5cXG5dKz58W14pXFxzXSspKFxcKSkvZywgKGFsbCwgb3Blbjogc3RyaW5nLCByYXc6IHN0cmluZywgY2xvc2U6IHN0cmluZykgPT4ge1xuICAgICAgY29uc3QgYmFyZSA9IHJhdy5yZXBsYWNlKC9ePHw+JC9nLCAnJyk7XG4gICAgICBjb25zdCBoYXNoID0gYmFyZS5pbmRleE9mKCcjJyk7XG4gICAgICBjb25zdCBwYXRoID0gaGFzaCA8IDAgPyBiYXJlIDogYmFyZS5zbGljZSgwLCBoYXNoKTtcbiAgICAgIGlmICghcGF0aCB8fCAvXlthLXpdW2EtejAtOSsuLV0qOi9pLnRlc3QocGF0aCkpIHJldHVybiBhbGw7XG4gICAgICBsZXQgZGVjb2RlZCA9IHBhdGg7XG4gICAgICB0cnkge1xuICAgICAgICBkZWNvZGVkID0gZGVjb2RlVVJJKHBhdGgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybiBhbGw7XG4gICAgICB9XG4gICAgICBjb25zdCBuZXh0ID0gZm4oZGVjb2RlZCk7XG4gICAgICBpZiAobmV4dCA9PT0gbnVsbCkgcmV0dXJuIGFsbDtcbiAgICAgIGNvbnN0IHN1YiA9IGhhc2ggPCAwID8gJycgOiBiYXJlLnNsaWNlKGhhc2gpO1xuICAgICAgcmV0dXJuIGAke29wZW59JHtyYXcuc3RhcnRzV2l0aCgnPCcpID8gYDwke25leHR9JHtzdWJ9PmAgOiBgJHtlbmNvZGVVUkkobmV4dCl9JHtzdWJ9YH0ke2Nsb3NlfWA7XG4gICAgfSksXG4gICk7XG59XG5cbi8qKlxuICogYHRleHRgIHdpdGggZXZlcnkgbGluayB0byB0aGUgbG9zZXIgcG9pbnRlZCBhdCB0aGUgc3Vydml2b3I6IHdpa2lsaW5rcyBhbmQgZW1iZWRzIChrZWVwaW5nIGEgaGVhZGluZyBvciBibG9ja1xuICogcmVmZXJlbmNlIGFuZCBhbiBhbGlhcywgYW5kIGEgdGFibGUncyBlc2NhcGVkIGBcXHxgKSBhbmQgbWFya2Rvd24gbGlua3MsIG91dHNpZGUgY29kZS4gYGlzTG9zZXJgIHNheXMgd2hldGhlciBhIGxpbmtcbiAqIHRhcmdldCByZXNvbHZlcyB0byB0aGUgbG9zZXIuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZXdyaXRlTGlua3ModGV4dDogc3RyaW5nLCBpc0xvc2VyOiAodGFyZ2V0OiBzdHJpbmcpID0+IGJvb2xlYW4sIHRvOiBMaW5rVGFyZ2V0cyk6IHN0cmluZyB7XG4gIGNvbnN0IG91dCA9IG91dHNpZGVDb2RlKHRleHQsIChwcm9zZSkgPT5cbiAgICBwcm9zZS5yZXBsYWNlKC8oIT8pXFxbXFxbKFteXFxdfCNeXFxuXSs/KSgoPzojfFxcXilbXlxcXXxcXG5dKj8pPyhcXFxcP1xcfFteXFxdXFxuXSopP1xcXVxcXS9nLCAoYWxsLCBiYW5nOiBzdHJpbmcsIHRhcmdldDogc3RyaW5nLCBzdWIgPSAnJywgYWxpYXMgPSAnJykgPT5cbiAgICAgIGlzTG9zZXIodGFyZ2V0LnRyaW0oKSkgPyBgJHtiYW5nfVtbJHt0by53aWtpfSR7c3VifSR7YWxpYXN9XV1gIDogYWxsLFxuICAgICksXG4gICk7XG4gIHJldHVybiByZWJhc2VMaW5rcyhvdXQsIChwYXRoKSA9PiAoL1xcLm1kJC9pLnRlc3QocGF0aCkgJiYgaXNMb3NlcihwYXRoKSA/IHRvLm1hcmtkb3duIDogbnVsbCkpO1xufVxuXG4vKiogVGhlIHJlbGF0aXZlIHBhdGggZnJvbSB0aGUgbm90ZSBhdCBgZnJvbU5vdGVgIHRvIHRoZSBmaWxlIGF0IGB0b1BhdGhgLCBib3RoIHZhdWx0IHBhdGhzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlbGF0aXZlUGF0aChmcm9tTm90ZTogc3RyaW5nLCB0b1BhdGg6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGZyb20gPSBmcm9tTm90ZS5zcGxpdCgnLycpLnNsaWNlKDAsIC0xKTtcbiAgY29uc3QgdG8gPSB0b1BhdGguc3BsaXQoJy8nKTtcbiAgbGV0IGkgPSAwO1xuICB3aGlsZSAoaSA8IGZyb20ubGVuZ3RoICYmIGkgPCB0by5sZW5ndGggLSAxICYmIGZyb21baV0gPT09IHRvW2ldKSBpKys7XG4gIHJldHVybiBbLi4uZnJvbS5zbGljZShpKS5tYXAoKCkgPT4gJy4uJyksIC4uLnRvLnNsaWNlKGkpXS5qb2luKCcvJyk7XG59XG4iLCAiLy8gT25lIGNvbWJpbmVkIHN1bW1hcnkgZnJvbSBhIG1lZXRpbmcgbm90ZSdzIHNvdXJjZSBibG9ja3MuIFRleHQgb25seTsgbWFpbi50cyBydW5zIHRoZSBvcHRpb25hbCBjb21tYW5kIGFuZCB3cml0ZXMuXG5pbXBvcnQgeyBkaWNlT2YgfSBmcm9tICcuL21hdGNoJztcbmltcG9ydCB7IGVzY2FwZU1hcmtlcnMsIGZpbmRCbG9ja3MsIGlzRW1wdHlCbG9jaywgcmVwbGFjZUlubmVyLCBzcGxpdEZyb250bWF0dGVyLCB0eXBlIEJsb2NrIH0gZnJvbSAnLi9tYXJrZG93bic7XG5cbmV4cG9ydCBjb25zdCBTVU1NQVJZID0gJ01FRVRJTkcgU1VNTUFSWSc7XG5cbi8qKiBUaGUgbm90ZSdzIGZpbGxlZCBzb3VyY2UgYmxvY2tzLCBpbiB0aGUgb3JkZXIgdGhleSBhcHBlYXIuICovXG4vKiogVGhlIHNvdXJjZSBuYW1lcyB0byBsb29rIGZvcjogdXBwZXIgY2FzZSwgbmV2ZXIgdGhlIGNvbWJpbmVkIHN1bW1hcnkgaXRzZWxmIChpdCBtdXN0IG5vdCBmZWVkIG9uIGl0c2VsZikuICovXG5jb25zdCB3YW50ZWQgPSAobmFtZXM6IHN0cmluZ1tdKTogU2V0PHN0cmluZz4gPT4gbmV3IFNldChuYW1lcy5tYXAoKG4pID0+IG4udHJpbSgpLnRvVXBwZXJDYXNlKCkpLmZpbHRlcigobikgPT4gbiAmJiBuICE9PSBTVU1NQVJZKSk7XG5cbi8qKiBBIGJsb2NrJ3MgbmFtZSBhcyBhIHNvdXJjZTogYFpPT00gTk9URVNgLCBvciBgWk9PTSBOT1RFUyAobWVyZ2VkKWAgZm9yIHRoZSBjb3B5IGEgbWVyZ2UgYWRkZWQuICovXG5jb25zdCBsYWJlbCA9IChiOiBCbG9jayk6IHN0cmluZyA9PiAoYi5tZXJnZWQgPyBgJHtiLm5hbWV9IChtZXJnZWQpYCA6IGIubmFtZSk7XG5cbi8qKiBUaGUgZGlzdGluY3Qgc291cmNlIG5hbWVzIG9mIHRoZXNlIGJsb2NrczogYSBtZXJnZWQgY29weSBvZiBhIHNvdXJjZSBpcyB0aGF0IHNvdXJjZS4gKi9cbmV4cG9ydCBjb25zdCBzb3VyY2VOYW1lcyA9IChibG9ja3M6IEJsb2NrW10pOiBzdHJpbmdbXSA9PiBbLi4ubmV3IFNldChibG9ja3MubWFwKChiKSA9PiBiLm5hbWUpKV07XG5cbi8qKiBUaGUgbm90ZSdzIGZpbGxlZCBzb3VyY2UgYmxvY2tzLCBpbiB0aGUgb3JkZXIgdGhleSBhcHBlYXI7IGEgbWVyZ2UncyBjb3B5IGBYIChtZXJnZWQpYCBjb3VudHMgYXMgc291cmNlIFggdG9vLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNvdXJjZUJsb2Nrcyh0ZXh0OiBzdHJpbmcsIG5hbWVzOiBzdHJpbmdbXSk6IEJsb2NrW10ge1xuICBjb25zdCB3YW50ID0gd2FudGVkKG5hbWVzKTtcbiAgY29uc3Qgc2VlbiA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICByZXR1cm4gZmluZEJsb2NrcyhzcGxpdEZyb250bWF0dGVyKHRleHQpLmJvZHkpLmZpbHRlcigoYikgPT4ge1xuICAgIGlmICghd2FudC5oYXMoYi5uYW1lKSB8fCBpc0VtcHR5QmxvY2soYikgfHwgc2Vlbi5oYXMobGFiZWwoYikpKSByZXR1cm4gZmFsc2U7XG4gICAgc2Vlbi5hZGQobGFiZWwoYikpO1xuICAgIHJldHVybiB0cnVlO1xuICB9KTtcbn1cblxuLyoqIEEgc2hvcnQgZmluZ2VycHJpbnQgb2YgdGhlIHNvdXJjZXMgKEZOVi0xYSksIHNvIHRoZSBzdW1tYXJ5IGlzIHdyaXR0ZW4gYWdhaW4gb25seSB3aGVuIHRoZXkgY2hhbmdlLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNvdXJjZUhhc2goYmxvY2tzOiBCbG9ja1tdKTogc3RyaW5nIHtcbiAgbGV0IGggPSAweDgxMWM5ZGM1O1xuICBjb25zdCB0ZXh0ID0gYmxvY2tzLm1hcCgoYikgPT4gYCR7bGFiZWwoYil9XFx1MDAwMCR7Yi5pbm5lci50cmltKCl9YCkuam9pbignXFx1MDAwMScpO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IHRleHQubGVuZ3RoOyBpKyspIHtcbiAgICBoIF49IHRleHQuY2hhckNvZGVBdChpKTtcbiAgICBoID0gTWF0aC5pbXVsKGgsIDB4MDEwMDAxOTMpID4+PiAwO1xuICB9XG4gIHJldHVybiBoLnRvU3RyaW5nKDE2KS5wYWRTdGFydCg4LCAnMCcpO1xufVxuXG5pbnRlcmZhY2UgSXRlbSB7XG4gIHRleHQ6IHN0cmluZztcbiAgLyoqIG51bGw6IG5vdCBhIGNoZWNrYm94LiAqL1xuICBjaGVja2VkOiBib29sZWFuIHwgbnVsbDtcbiAgLyoqIEluZGVudGVkIGxpbmVzIHVuZGVyIHRoZSBpdGVtIChzdWItYnVsbGV0cywgY29udGludWF0aW9uKSwgYXMgd3JpdHRlbi4gKi9cbiAgY2hpbGRyZW46IHN0cmluZ1tdO1xufVxuXG5pbnRlcmZhY2UgR3JvdXAge1xuICBrZXk6IHN0cmluZztcbiAgdGl0bGU6IHN0cmluZztcbiAgaXRlbXM6IEl0ZW1bXTtcbn1cblxuY29uc3QgQlVMTEVUID0gL14oXFxzezAsMX0pKD86Wy0qK118XFxkK1suKV0pXFxzKyg/OlxcWyhbIHhYXSlcXF1cXHMrKT8oLiopJC87XG5cbi8qKiBXb3JkcyBvbmx5OiBubyBtYXJrZG93biwgbGlua3MgcmVkdWNlZCB0byB0aGVpciB0ZXh0LCBsb3dlciBjYXNlLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGl0ZW1LZXkodGV4dDogc3RyaW5nKTogc3RyaW5nIHtcbiAgcmV0dXJuIHRleHRcbiAgICAucmVwbGFjZSgvXFxbXFxbKFteXFxdfF0qXFx8KT8oW15cXF1dKilcXF1cXF0vZywgJyQyJylcbiAgICAucmVwbGFjZSgvXFxbKFteXFxdXSopXFxdXFwoW14pXSpcXCkvZywgJyQxJylcbiAgICAudG9Mb3dlckNhc2UoKVxuICAgIC5yZXBsYWNlKC9bXlxccHtMfVxccHtOfV0rL2d1LCAnJyk7XG59XG5cbmNvbnN0IGhlYWRLZXkgPSAodGl0bGU6IHN0cmluZyk6IHN0cmluZyA9PiB0aXRsZS50b0xvd2VyQ2FzZSgpLnJlcGxhY2UoL1teXFxwe0x9XFxwe059XSsvZ3UsICcgJykudHJpbSgpO1xuXG4vKiogQSBibG9jaydzIHRleHQgYXMgaGVhZGVkIGdyb3VwcyBvZiBpdGVtcy4gVGV4dCBiZWZvcmUgYW55IGhlYWRpbmcgaXMgYSBncm91cCB3aXRoIGFuIGVtcHR5IHRpdGxlLiAqL1xuZnVuY3Rpb24gcGFyc2VTb3VyY2UoaW5uZXI6IHN0cmluZyk6IEdyb3VwW10ge1xuICBjb25zdCBncm91cHM6IEdyb3VwW10gPSBbeyBrZXk6ICcnLCB0aXRsZTogJycsIGl0ZW1zOiBbXSB9XTtcbiAgbGV0IGl0ZW06IEl0ZW0gfCBudWxsID0gbnVsbDtcbiAgZm9yIChjb25zdCByYXcgb2YgaW5uZXIuc3BsaXQoJ1xcbicpKSB7XG4gICAgY29uc3QgbGluZSA9IHJhdy5yZXBsYWNlKC9cXHMrJC8sICcnKTtcbiAgICBpZiAoIWxpbmUudHJpbSgpKSBjb250aW51ZTtcbiAgICBjb25zdCBoID0gL15cXHN7MCwzfSN7MSw2fVxccysoLio/KVxccyojKiQvLmV4ZWMobGluZSkgPz8gL15cXHMqXFwqXFwqKFteKl0rPyk6P1xcKlxcKjo/XFxzKiQvLmV4ZWMobGluZSk7XG4gICAgaWYgKGgpIHtcbiAgICAgIGNvbnN0IHRpdGxlID0gaFsxXS5yZXBsYWNlKC86JC8sICcnKS50cmltKCk7XG4gICAgICBncm91cHMucHVzaCh7IGtleTogaGVhZEtleSh0aXRsZSksIHRpdGxlLCBpdGVtczogW10gfSk7XG4gICAgICBpdGVtID0gbnVsbDtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBjb25zdCBiID0gQlVMTEVULmV4ZWMobGluZSk7XG4gICAgY29uc3QgZ3JvdXAgPSBncm91cHNbZ3JvdXBzLmxlbmd0aCAtIDFdO1xuICAgIGlmIChiKSB7XG4gICAgICBpdGVtID0geyB0ZXh0OiBiWzNdLnRyaW0oKSwgY2hlY2tlZDogYlsyXSA9PT0gdW5kZWZpbmVkID8gbnVsbCA6IGJbMl0gIT09ICcgJywgY2hpbGRyZW46IFtdIH07XG4gICAgICBncm91cC5pdGVtcy5wdXNoKGl0ZW0pO1xuICAgIH0gZWxzZSBpZiAoaXRlbSAmJiAvXlxccy8udGVzdChsaW5lKSkgaXRlbS5jaGlsZHJlbi5wdXNoKGxpbmUpO1xuICAgIGVsc2Uge1xuICAgICAgaXRlbSA9IHsgdGV4dDogbGluZS50cmltKCksIGNoZWNrZWQ6IG51bGwsIGNoaWxkcmVuOiBbXSB9O1xuICAgICAgZ3JvdXAuaXRlbXMucHVzaChpdGVtKTtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIGdyb3Vwcy5maWx0ZXIoKGcpID0+IGcuaXRlbXMubGVuZ3RoKTtcbn1cblxuLyoqIFNpbWlsYXIgaXRlbXMgKGJ5IGB0aHJlc2hvbGRgLCAwIHRvIDEpIGFyZSBvbmU6IHRoZSBsb25nZXIgdGV4dCwgY2hlY2tlZCBpZiBhbnkgY29weSBpcywgZXZlcnkgZGlzdGluY3Qgc3ViLWxpbmUuICovXG5mdW5jdGlvbiBhZGRJdGVtKGl0ZW1zOiBJdGVtW10sIG5leHQ6IEl0ZW0sIHRocmVzaG9sZDogbnVtYmVyKTogdm9pZCB7XG4gIGNvbnN0IGsgPSBpdGVtS2V5KG5leHQudGV4dCk7XG4gIGNvbnN0IHNhbWUgPSBpdGVtcy5maW5kKChpKSA9PiBkaWNlT2YoaXRlbUtleShpLnRleHQpLCBrKSA+PSB0aHJlc2hvbGQpO1xuICBpZiAoIXNhbWUpIHtcbiAgICBpdGVtcy5wdXNoKHsgLi4ubmV4dCwgY2hpbGRyZW46IFsuLi5uZXh0LmNoaWxkcmVuXSB9KTtcbiAgICByZXR1cm47XG4gIH1cbiAgaWYgKG5leHQudGV4dC5sZW5ndGggPiBzYW1lLnRleHQubGVuZ3RoKSBzYW1lLnRleHQgPSBuZXh0LnRleHQ7XG4gIGlmIChzYW1lLmNoZWNrZWQgIT09IG51bGwgfHwgbmV4dC5jaGVja2VkICE9PSBudWxsKSBzYW1lLmNoZWNrZWQgPSAhIXNhbWUuY2hlY2tlZCB8fCAhIW5leHQuY2hlY2tlZDtcbiAgZm9yIChjb25zdCBjIG9mIG5leHQuY2hpbGRyZW4pIGlmICghc2FtZS5jaGlsZHJlbi5zb21lKCh4KSA9PiBpdGVtS2V5KHgpID09PSBpdGVtS2V5KGMpKSkgc2FtZS5jaGlsZHJlbi5wdXNoKGMpO1xufVxuXG4vKipcbiAqIFRoZSBtb2RlbC1mcmVlIHN1bW1hcnk6IGZvciBlYWNoIGhlYWRpbmcgaW4gYW55IHNvdXJjZSAoaW4gdGhlIG9yZGVyIGZpcnN0IHNlZW4pLCBldmVyeSBpdGVtIGZyb20gZXZlcnkgc291cmNlIHVuZGVyXG4gKiBpdCwgbmVhci1kdXBsaWNhdGVzIChzaW1pbGFyaXR5IGF0IGxlYXN0IGB0aHJlc2hvbGRgKSBrZXB0IG9uY2UuIFRoZSByZXN1bHQgbmV2ZXIgY29udGFpbnMgYSBjb21tZW50IG1hcmtlci5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1vZGVsRnJlZVN1bW1hcnkoYmxvY2tzOiBCbG9ja1tdLCB0aHJlc2hvbGQgPSAwLjg1KTogc3RyaW5nIHtcbiAgY29uc3QgZ3JvdXBzOiBHcm91cFtdID0gW107XG4gIGZvciAoY29uc3QgYmxvY2sgb2YgYmxvY2tzKSB7XG4gICAgZm9yIChjb25zdCBnIG9mIHBhcnNlU291cmNlKGJsb2NrLmlubmVyKSkge1xuICAgICAgbGV0IGludG8gPSBncm91cHMuZmluZCgoeCkgPT4geC5rZXkgPT09IGcua2V5KTtcbiAgICAgIGlmICghaW50bykgZ3JvdXBzLnB1c2goKGludG8gPSB7IGtleTogZy5rZXksIHRpdGxlOiBnLnRpdGxlLCBpdGVtczogW10gfSkpO1xuICAgICAgZm9yIChjb25zdCBpdGVtIG9mIGcuaXRlbXMpIGFkZEl0ZW0oaW50by5pdGVtcywgaXRlbSwgdGhyZXNob2xkKTtcbiAgICB9XG4gIH1cbiAgY29uc3Qgb3V0OiBzdHJpbmdbXSA9IFtdO1xuICBmb3IgKGNvbnN0IGcgb2YgZ3JvdXBzKSB7XG4gICAgaWYgKG91dC5sZW5ndGgpIG91dC5wdXNoKCcnKTtcbiAgICBpZiAoZy50aXRsZSkgb3V0LnB1c2goYCMjIyMgJHtnLnRpdGxlfWAsICcnKTtcbiAgICBmb3IgKGNvbnN0IGkgb2YgZy5pdGVtcykge1xuICAgICAgb3V0LnB1c2goYC0gJHtpLmNoZWNrZWQgPT09IG51bGwgPyAnJyA6IGkuY2hlY2tlZCA/ICdbeF0gJyA6ICdbIF0gJ30ke2kudGV4dH1gKTtcbiAgICAgIGZvciAoY29uc3QgYyBvZiBpLmNoaWxkcmVuKSBvdXQucHVzaCgvXlxcc3syLH0vLnRlc3QoYykgPyBjIDogYCAgJHtjLnRyaW0oKX1gKTtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIGVzY2FwZU1hcmtlcnMob3V0LmpvaW4oJ1xcbicpKTtcbn1cblxuLyoqIFRoZSBwcm9tcHQgc2VudCB0byB0aGUgc3VtbWFyeSBjb21tYW5kIG9uIHN0ZGluLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbW1hbmRQcm9tcHQoYmxvY2tzOiBCbG9ja1tdKTogc3RyaW5nIHtcbiAgY29uc3QgcGFydHMgPSBibG9ja3MubWFwKChiKSA9PiBgPT09ICR7bGFiZWwoYil9ID09PVxcbiR7Yi5pbm5lci50cmltKCl9YCk7XG4gIHJldHVybiBbXG4gICAgJ1NldmVyYWwgdG9vbHMgc3VtbWFyaXplZCB0aGUgc2FtZSBtZWV0aW5nLiBDb21iaW5lIHRoZWlyIHN1bW1hcmllcyBpbnRvIG9uZS4nLFxuICAgICdXcml0ZSBtYXJrZG93biBvbmx5OiAjIyMjIGhlYWRpbmdzIChmb3IgZXhhbXBsZSBLZXkgT3V0Y29tZXMsIERlY2lzaW9ucywgQWN0aW9uIEl0ZW1zKSB3aXRoIGJ1bGxldCBwb2ludHMgdW5kZXIgdGhlbS4nLFxuICAgICdLZWVwIGV2ZXJ5IGRpc3RpbmN0IGZhY3QsIGRlY2lzaW9uIGFuZCBhY3Rpb24gaXRlbSBvbmNlOyBtZXJnZSBpdGVtcyB0aGF0IHNheSB0aGUgc2FtZSB0aGluZy4gS2VlcCB0aGUgb3duZXIgYW5kIGR1ZScsXG4gICAgJ2RhdGUgb2YgYW4gYWN0aW9uIGl0ZW0sIGFuZCB3cml0ZSBhY3Rpb24gaXRlbXMgYXMgXCItIFsgXSBcIiBjaGVja2JveGVzIChcIi0gW3hdIFwiIHdoZW4gYSBzb3VyY2UgbWFya3Mgb25lIGRvbmUpLicsXG4gICAgJ0RvIG5vdCBhZGQgYSB0aXRsZSwgYW4gaW50cm9kdWN0aW9uIG9yIGFueXRoaW5nIHRoYXQgaXMgbm90IGluIHRoZSBzb3VyY2VzLiBEbyBub3QgdXNlIEhUTUwgY29tbWVudHMuJyxcbiAgICAnJyxcbiAgICAuLi5wYXJ0cyxcbiAgXS5qb2luKCdcXG4nKTtcbn1cblxuLyoqIEEgY29tbWFuZCdzIGFuc3dlciBhcyBibG9jayBjb250ZW50OiBhIHdyYXBwaW5nIGNvZGUgZmVuY2UgcmVtb3ZlZCwgY29tbWVudCBtYXJrZXJzIGVzY2FwZWQuIFRocm93cyB3aGVuIGVtcHR5LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNsZWFuQ29tbWFuZE91dHB1dChvdXQ6IHN0cmluZyk6IHN0cmluZyB7XG4gIGxldCB0ZXh0ID0gb3V0LnRyaW0oKTtcbiAgY29uc3QgZmVuY2VkID0gL15gYGAoPzptYXJrZG93bnxtZCk/XFxzKlxcbihbXFxzXFxTXSo/KVxcbmBgYCQvLmV4ZWModGV4dCk7XG4gIGlmIChmZW5jZWQpIHRleHQgPSBmZW5jZWRbMV0udHJpbSgpO1xuICBpZiAoIXRleHQpIHRocm93IG5ldyBFcnJvcigndGhlIGNvbW1hbmQgd3JvdGUgbm90aGluZycpO1xuICByZXR1cm4gZXNjYXBlTWFya2Vycyh0ZXh0KTtcbn1cblxuLyoqIFRoZSBibG9jaydzIGNvbnRlbnQ6IGEgbGluZSBuYW1pbmcgdGhlIHNvdXJjZXMsIHRoZW4gdGhlIHN1bW1hcnkuICovXG5leHBvcnQgZnVuY3Rpb24gc3VtbWFyeUNvbnRlbnQoc3VtbWFyeTogc3RyaW5nLCBibG9ja3M6IEJsb2NrW10pOiBzdHJpbmcge1xuICBjb25zdCBuYW1lcyA9IHNvdXJjZU5hbWVzKGJsb2NrcykubWFwKChuKSA9PiBuLnRvTG93ZXJDYXNlKCkucmVwbGFjZSgvXFxiXFx3L2csIChjKSA9PiBjLnRvVXBwZXJDYXNlKCkpKTtcbiAgcmV0dXJuIGAqQ29tYmluZWQgZnJvbSAke25hbWVzLmpvaW4oJyBhbmQgJyl9LipcXG5cXG4ke3N1bW1hcnkudHJpbSgpfWA7XG59XG5cbi8qKlxuICogYHRleHRgIHdpdGggdGhlIHN1bW1hcnkgYmxvY2sgaG9sZGluZyBgY29udGVudGAuIEFuIGV4aXN0aW5nIGJsb2NrJ3MgaW5zaWRlIGlzIHJlcGxhY2VkIGFuZCBub3RoaW5nIGVsc2UgY2hhbmdlczsgYVxuICogbm90ZSB3aXRob3V0IG9uZSBnZXRzIGAjIyMgU3VtbWFyeWAgYW5kIHRoZSBibG9jayBhZnRlciBpdHMgZnJvbnRtYXR0ZXIgYW5kIHRpdGxlIGxpbmUuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiB3cml0ZVN1bW1hcnkodGV4dDogc3RyaW5nLCBjb250ZW50OiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCB7IGZyb250bWF0dGVyLCBib2R5IH0gPSBzcGxpdEZyb250bWF0dGVyKHRleHQpO1xuICBjb25zdCBzYWZlID0gZXNjYXBlTWFya2Vycyhjb250ZW50KTtcbiAgY29uc3QgZXhpc3RpbmcgPSBmaW5kQmxvY2tzKGJvZHkpLmZpbmQoKGIpID0+IGIubmFtZSA9PT0gU1VNTUFSWSk7XG4gIGlmIChleGlzdGluZykgcmV0dXJuIGZyb250bWF0dGVyICsgcmVwbGFjZUlubmVyKGJvZHksIGV4aXN0aW5nLCBzYWZlKTtcbiAgY29uc3QgYmxvY2sgPSBgIyMjIFN1bW1hcnlcXG48IS0tIEJFR0lOICR7U1VNTUFSWX0gLS0+XFxuJHtzYWZlLnRyaW0oKX1cXG48IS0tIEVORCAke1NVTU1BUll9IC0tPlxcbmA7XG4gIGNvbnN0IHRpdGxlID0gL14oXFxzKlxcbikqI1sgXFx0XVteXFxuXSooXFxufCQpLy5leGVjKGJvZHkpO1xuICBpZiAodGl0bGUpIHtcbiAgICBjb25zdCBhZnRlciA9IGJvZHkuc2xpY2UodGl0bGVbMF0ubGVuZ3RoKTtcbiAgICByZXR1cm4gYCR7ZnJvbnRtYXR0ZXJ9JHt0aXRsZVswXX0ke3RpdGxlWzJdID8gJycgOiAnXFxuJ31cXG4ke2Jsb2NrfSR7YWZ0ZXIudHJpbSgpID8gYFxcbiR7YWZ0ZXIucmVwbGFjZSgvXlxcbisvLCAnJyl9YCA6ICcnfWA7XG4gIH1cbiAgcmV0dXJuIGAke2Zyb250bWF0dGVyfSR7YmxvY2t9JHtib2R5LnRyaW0oKSA/IGBcXG4ke2JvZHkucmVwbGFjZSgvXlxcbisvLCAnJyl9YCA6ICcnfWA7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU291cmNlUmFuZ2Uge1xuICBuYW1lOiBzdHJpbmc7XG4gIC8qKiAwLWJhc2VkIGxpbmUgb2YgdGhlIGAjIyNgIGhlYWRpbmcgb3ZlciB0aGUgYmxvY2suICovXG4gIGhlYWRpbmc6IG51bWJlcjtcbiAgLyoqIDAtYmFzZWQgbGFzdCBsaW5lIG9mIHRoZSBibG9jayAoaXRzIEVORCBtYXJrZXIpLiAqL1xuICB0bzogbnVtYmVyO1xufVxuXG4vKipcbiAqIFdoZXJlIGVhY2ggc291cmNlIGJsb2NrIHNpdHMsIGJ5IGxpbmUsIHdpdGggdGhlIGhlYWRpbmcgcmlnaHQgYWJvdmUgaXQgKG9ubHkgYmxhbmsgbGluZXMgYmV0d2VlbikuIFJlYWRpbmcgdmlldyBoaWRlc1xuICogdGhlIGxpbmVzIGFmdGVyIHN1Y2ggYSBoZWFkaW5nIHVudGlsIHRoZSB1c2VyIG9wZW5zIHRoZW07IGEgYmxvY2sgd2l0aCBubyBoZWFkaW5nIG9mIGl0cyBvd24gaXMgbmV2ZXIgaGlkZGVuLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc291cmNlUmFuZ2VzKHRleHQ6IHN0cmluZywgbmFtZXM6IHN0cmluZ1tdKTogU291cmNlUmFuZ2VbXSB7XG4gIGNvbnN0IHdhbnQgPSB3YW50ZWQobmFtZXMpO1xuICBjb25zdCBsaW5lQXQgPSAob2Zmc2V0OiBudW1iZXIpID0+IHRleHQuc2xpY2UoMCwgb2Zmc2V0KS5zcGxpdCgnXFxuJykubGVuZ3RoIC0gMTtcbiAgY29uc3QgbGluZXMgPSB0ZXh0LnNwbGl0KCdcXG4nKTtcbiAgY29uc3Qgb3V0OiBTb3VyY2VSYW5nZVtdID0gW107XG4gIGZvciAoY29uc3QgYiBvZiBmaW5kQmxvY2tzKHRleHQpKSB7XG4gICAgaWYgKCF3YW50LmhhcyhiLm5hbWUpKSBjb250aW51ZTtcbiAgICBsZXQgaCA9IGxpbmVBdChiLnN0YXJ0KSAtIDE7XG4gICAgd2hpbGUgKGggPj0gMCAmJiAhbGluZXNbaF0udHJpbSgpKSBoLS07XG4gICAgLy8gQSBtZXJnZWQgY29weSByaWdodCBhZnRlciBpdHMgc291cmNlIGJsb2NrIGlzIGhpZGRlbiB3aXRoIGl0LlxuICAgIGNvbnN0IHByZXYgPSBvdXRbb3V0Lmxlbmd0aCAtIDFdO1xuICAgIGlmIChwcmV2ICYmIHByZXYudG8gPT09IGgpIHtcbiAgICAgIHByZXYudG8gPSBsaW5lQXQoYi5lbmQpO1xuICAgICAgY29udGludWU7XG4gICAgfVxuICAgIGlmIChoIDwgMCB8fCAhL14jezEsNn1bIFxcdF0rXFxTLy50ZXN0KGxpbmVzW2hdKSkgY29udGludWU7XG4gICAgb3V0LnB1c2goeyBuYW1lOiBiLm5hbWUsIGhlYWRpbmc6IGgsIHRvOiBsaW5lQXQoYi5lbmQpIH0pO1xuICB9XG4gIHJldHVybiBvdXQ7XG59XG4iLCAiLy8gU2V0dGluZ3M6IHRoZSBkZWZhdWx0cywgdGhlaXIgbWVyZ2Ugd2l0aCBzYXZlZCBkYXRhLCBhbmQgd2hpY2ggbm90ZXMgY291bnQgYXMgbWVldGluZ3MuIE5vIG9ic2lkaWFuIGltcG9ydCwgc28gdGVzdGVkIGFsb25lLlxuaW1wb3J0IHsgU1VNTUFSWSB9IGZyb20gJy4vc3VtbWFyeSc7XG5cbmV4cG9ydCB0eXBlIEdlbmVyYXRvciA9ICdtb2RlbC1mcmVlJyB8ICdjb21tYW5kJztcblxuZXhwb3J0IGludGVyZmFjZSBTZXR0aW5ncyB7XG4gIC8qKiBXaGVyZSBtZWV0aW5nIG5vdGVzIGxpdmUsIGFzIGEgZ2xvYiBvdmVyIHZhdWx0IHBhdGhzLiBFbXB0eTogdGhlIHdob2xlIHZhdWx0LiAqL1xuICBmb2xkZXI6IHN0cmluZztcbiAgLyoqIEEgbm90ZSBpcyBhIG1lZXRpbmcgd2hlbiB0aGlzIHByb3BlcnR5IGhhcyB0aGlzIHZhbHVlLiBBbiBlbXB0eSB2YWx1ZSB0dXJucyB0aGUgZmlsdGVyIG9mZi4gKi9cbiAgdHlwZUtleTogc3RyaW5nO1xuICB0eXBlVmFsdWU6IHN0cmluZztcbiAgZXZlbnRJZEtleTogc3RyaW5nO1xuICBkYXRlS2V5OiBzdHJpbmc7XG4gIHN0YXJ0S2V5OiBzdHJpbmc7XG4gIGF0dGVuZGVlc0tleTogc3RyaW5nO1xuICBhbGlhc0tleTogc3RyaW5nO1xuICAvKiogU3RhcnQgdGltZXMgdGhpcyBtYW55IG1pbnV0ZXMgYXBhcnQsIG9uIHRoZSBzYW1lIGRhdGUsIGFyZSB0aGUgc2FtZSBtZWV0aW5nLiAqL1xuICB0aW1lV2luZG93OiBudW1iZXI7XG4gIC8qKiBUaXRsZXMgYXQgbGVhc3QgdGhpcyBzaW1pbGFyICgwIHRvIDEpLCBvbiB0aGUgc2FtZSBkYXRlLCBhcmUgdGhlIHNhbWUgbWVldGluZy4gKi9cbiAgdGl0bGVUaHJlc2hvbGQ6IG51bWJlcjtcbiAgLyoqIE1hcmtlciBuYW1lcyAoYDwhLS0gQkVHSU4gWCAtLT5gKSB3aG9zZSBibG9ja3MgYXJlIHN1bW1hcmllcyB0byBjb21iaW5lLiAqL1xuICBzb3VyY2VzOiBzdHJpbmdbXTtcbiAgZ2VuZXJhdG9yOiBHZW5lcmF0b3I7XG4gIGNvbW1hbmQ6IHN0cmluZztcbiAgLyoqIFJlLXN1bW1hcml6ZSBhIG1lZXRpbmcgbm90ZSBzaG9ydGx5IGFmdGVyIGl0cyBzb3VyY2UgYmxvY2tzIGNoYW5nZS4gKi9cbiAgYXV0b09uTW9kaWZ5OiBib29sZWFuO1xuICAvKiogQ29sbGFwc2UgdGhlIHNvdXJjZSBzZWN0aW9ucyBpbiByZWFkaW5nIHZpZXc7IGEgY2xpY2sgb24gYSBzb3VyY2UgaGVhZGluZyBzaG93cyB0aGVtLiAqL1xuICBmb2xkU291cmNlczogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGNvbnN0IERFRkFVTFRTOiBTZXR0aW5ncyA9IHtcbiAgZm9sZGVyOiAnTWVldGluZ3MvKionLFxuICB0eXBlS2V5OiAnVHlwZScsXG4gIHR5cGVWYWx1ZTogJ01lZXRpbmcnLFxuICBldmVudElkS2V5OiAnRXZlbnQtaWQnLFxuICBkYXRlS2V5OiAnRGF0ZScsXG4gIHN0YXJ0S2V5OiAnU3RhcnQnLFxuICBhdHRlbmRlZXNLZXk6ICdBdHRlbmRlZXMnLFxuICBhbGlhc0tleTogJ0FsaWFzJyxcbiAgdGltZVdpbmRvdzogMjAsXG4gIHRpdGxlVGhyZXNob2xkOiAwLjgsXG4gIHNvdXJjZXM6IFsnWk9PTSBOT1RFUycsICdMT0NBTCBTVU1NQVJZJ10sXG4gIGdlbmVyYXRvcjogJ21vZGVsLWZyZWUnLFxuICBjb21tYW5kOiAnY2xhdWRlIC1wJyxcbiAgYXV0b09uTW9kaWZ5OiB0cnVlLFxuICBmb2xkU291cmNlczogdHJ1ZSxcbn07XG5cbi8qKiBTYXZlZCBkYXRhIG92ZXIgdGhlIGRlZmF1bHRzOyB2YWx1ZXMgb2YgdGhlIHdyb25nIHR5cGUgZmFsbCBiYWNrIHRvIHRoZSBkZWZhdWx0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1lcmdlU2V0dGluZ3Moc2F2ZWQ6IHVua25vd24pOiBTZXR0aW5ncyB7XG4gIGNvbnN0IG91dDogU2V0dGluZ3MgPSB7IC4uLkRFRkFVTFRTLCBzb3VyY2VzOiBbLi4uREVGQVVMVFMuc291cmNlc10gfTtcbiAgaWYgKCFzYXZlZCB8fCB0eXBlb2Ygc2F2ZWQgIT09ICdvYmplY3QnKSByZXR1cm4gb3V0O1xuICBjb25zdCBzID0gc2F2ZWQgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj47XG4gIGZvciAoY29uc3Qga2V5IG9mIE9iamVjdC5rZXlzKERFRkFVTFRTKSBhcyAoa2V5b2YgU2V0dGluZ3MpW10pIHtcbiAgICBjb25zdCB2ID0gc1trZXldO1xuICAgIGNvbnN0IGQgPSBERUZBVUxUU1trZXldO1xuICAgIGlmIChBcnJheS5pc0FycmF5KGQpKSB7XG4gICAgICBpZiAoQXJyYXkuaXNBcnJheSh2KSkgKG91dCBhcyBhbnkpW2tleV0gPSBjbGVhbk5hbWVzKHYuZmlsdGVyKCh4KTogeCBpcyBzdHJpbmcgPT4gdHlwZW9mIHggPT09ICdzdHJpbmcnKSk7XG4gICAgfSBlbHNlIGlmICh0eXBlb2YgdiA9PT0gdHlwZW9mIGQpIChvdXQgYXMgYW55KVtrZXldID0gdjtcbiAgfVxuICBpZiAob3V0LmdlbmVyYXRvciAhPT0gJ21vZGVsLWZyZWUnICYmIG91dC5nZW5lcmF0b3IgIT09ICdjb21tYW5kJykgb3V0LmdlbmVyYXRvciA9IERFRkFVTFRTLmdlbmVyYXRvcjtcbiAgcmV0dXJuIG91dDtcbn1cblxuLyoqIFNvdXJjZSBuYW1lcyB0cmltbWVkLCB1cHBlciBjYXNlIGFuZCBvbmNlIGVhY2gsIHdpdGhvdXQgdGhlIGNvbWJpbmVkIHN1bW1hcnkncyBvd24gbmFtZSAoaXQgY2Fubm90IGJlIGEgc291cmNlKS4gKi9cbmNvbnN0IGNsZWFuTmFtZXMgPSAobmFtZXM6IHN0cmluZ1tdKTogc3RyaW5nW10gPT4gWy4uLm5ldyBTZXQobmFtZXMubWFwKChzKSA9PiBzLnRyaW0oKS50b1VwcGVyQ2FzZSgpKS5maWx0ZXIoKHMpID0+IHMgJiYgcyAhPT0gU1VNTUFSWSkpXTtcblxuLyoqIFwiWk9PTSBOT1RFUywgbG9jYWwgc3VtbWFyeVwiIC0+IFtcIlpPT00gTk9URVNcIiwgXCJMT0NBTCBTVU1NQVJZXCJdLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlTGlzdCh0ZXh0OiBzdHJpbmcpOiBzdHJpbmdbXSB7XG4gIHJldHVybiBjbGVhbk5hbWVzKHRleHQuc3BsaXQoJywnKSk7XG59XG5cbi8qKiBgKipgIGFueSBkZXB0aCwgYCpgIHdpdGhpbiBvbmUgZm9sZGVyLCBgP2Agb25lIGNoYXJhY3Rlci4gQSBnbG9iIHdpdGhvdXQgd2lsZGNhcmRzIG1hdGNoZXMgdGhhdCBmb2xkZXIgYW5kIGJlbG93LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGdsb2JUb1JlZ0V4cChnbG9iOiBzdHJpbmcpOiBSZWdFeHAge1xuICBjb25zdCBnID0gZ2xvYi50cmltKCkucmVwbGFjZSgvXlxcLysvLCAnJyk7XG4gIGlmICghZykgcmV0dXJuIC9eLztcbiAgaWYgKCEvWyo/XS8udGVzdChnKSkgcmV0dXJuIG5ldyBSZWdFeHAoYF4ke2VzY2FwZVJlKGcucmVwbGFjZSgvXFwvKyQvLCAnJykpfSgvfCQpYCk7XG4gIGxldCByZSA9ICcnO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IGcubGVuZ3RoOyBpKyspIHtcbiAgICBjb25zdCBjID0gZ1tpXTtcbiAgICBpZiAoYyA9PT0gJyonICYmIGdbaSArIDFdID09PSAnKicpIHtcbiAgICAgIHJlICs9ICcuKic7XG4gICAgICBpKys7XG4gICAgICBpZiAoZ1tpICsgMV0gPT09ICcvJykgaSsrO1xuICAgIH0gZWxzZSBpZiAoYyA9PT0gJyonKSByZSArPSAnW14vXSonO1xuICAgIGVsc2UgaWYgKGMgPT09ICc/JykgcmUgKz0gJ1teL10nO1xuICAgIGVsc2UgcmUgKz0gZXNjYXBlUmUoYyk7XG4gIH1cbiAgcmV0dXJuIG5ldyBSZWdFeHAoYF4ke3JlfSRgKTtcbn1cblxuY29uc3QgZXNjYXBlUmUgPSAoczogc3RyaW5nKTogc3RyaW5nID0+IHMucmVwbGFjZSgvWy4qKz9eJHt9KCl8W1xcXVxcXFxdL2csICdcXFxcJCYnKTtcblxuLyoqIFdoZXRoZXIgYSBub3RlIGF0IGBwYXRoYCB3aXRoIHRoaXMgZnJvbnRtYXR0ZXIgaXMgYSBtZWV0aW5nIHVuZGVyIHRoZXNlIHNldHRpbmdzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzTWVldGluZyhwYXRoOiBzdHJpbmcsIGZyb250bWF0dGVyOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVuZGVmaW5lZCwgczogU2V0dGluZ3MpOiBib29sZWFuIHtcbiAgaWYgKCFwYXRoLmVuZHNXaXRoKCcubWQnKSB8fCAhZ2xvYlRvUmVnRXhwKHMuZm9sZGVyKS50ZXN0KHBhdGgpKSByZXR1cm4gZmFsc2U7XG4gIGlmICghcy50eXBlVmFsdWUudHJpbSgpKSByZXR1cm4gdHJ1ZTtcbiAgY29uc3QgdiA9IGZyb250bWF0dGVyPy5bcy50eXBlS2V5XTtcbiAgY29uc3QgdmFsdWVzID0gQXJyYXkuaXNBcnJheSh2KSA/IHYgOiBbdl07XG4gIHJldHVybiB2YWx1ZXMuc29tZSgoeCkgPT4gU3RyaW5nKHggPz8gJycpLnRyaW0oKS50b0xvd2VyQ2FzZSgpID09PSBzLnR5cGVWYWx1ZS50cmltKCkudG9Mb3dlckNhc2UoKSk7XG59XG4iLCAiLy8gVGhlIHNldHRpbmdzIHBhZ2U6IHdoaWNoIG5vdGVzIGFyZSBtZWV0aW5ncywgaG93IHRoZXkgYXJlIG1hdGNoZWQsIGFuZCBob3cgc3VtbWFyaWVzIGFyZSBjb21iaW5lZC5cbmltcG9ydCB7IFBsYXRmb3JtLCBQbHVnaW5TZXR0aW5nVGFiLCBTZXR0aW5nLCB0eXBlIEFwcCwgdHlwZSBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBERUZBVUxUUywgcGFyc2VMaXN0LCB0eXBlIEdlbmVyYXRvciwgdHlwZSBTZXR0aW5ncyB9IGZyb20gJy4vc2V0dGluZ3MnO1xuaW1wb3J0IHsgY29uZmlybSwgaGVsLCBzZWN0aW9uIH0gZnJvbSAnLi91aSc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2V0dGluZ3NIb3N0IGV4dGVuZHMgUGx1Z2luIHtcbiAgc2V0dGluZ3M6IFNldHRpbmdzO1xuICB1cGRhdGUocGF0Y2g6IFBhcnRpYWw8U2V0dGluZ3M+KTogUHJvbWlzZTx2b2lkPjtcbiAgcmVzZXRTZXR0aW5ncygpOiBQcm9taXNlPHZvaWQ+O1xufVxuXG50eXBlIEtleUZpZWxkID0gJ3R5cGVLZXknIHwgJ2V2ZW50SWRLZXknIHwgJ2RhdGVLZXknIHwgJ3N0YXJ0S2V5JyB8ICdhdHRlbmRlZXNLZXknIHwgJ2FsaWFzS2V5JztcblxuY29uc3QgS0VZUzogeyBrZXk6IEtleUZpZWxkOyBuYW1lOiBzdHJpbmc7IGRlc2M6IHN0cmluZyB9W10gPSBbXG4gIHsga2V5OiAndHlwZUtleScsIG5hbWU6ICdUeXBlJywgZGVzYzogJ1RoZSBwcm9wZXJ0eSB0aGF0IHNheXMgYSBub3RlIGlzIGEgbWVldGluZy4nIH0sXG4gIHsga2V5OiAnZXZlbnRJZEtleScsIG5hbWU6ICdFdmVudCBpZCcsIGRlc2M6ICdUaGUgY2FsZW5kYXIgZXZlbnQgaWQuIE5vdGVzIHdpdGggdGhlIHNhbWUgaWQgYXJlIHRoZSBzYW1lIG1lZXRpbmcuJyB9LFxuICB7IGtleTogJ2RhdGVLZXknLCBuYW1lOiAnRGF0ZScsIGRlc2M6ICdUaGUgbWVldGluZyBkYXRlLCBZWVlZLU1NLURELiBXaXRob3V0IGl0LCB0aGUgZGF0ZSBhdCB0aGUgc3RhcnQgb2YgdGhlIGZpbGUgbmFtZSBpcyB1c2VkLicgfSxcbiAgeyBrZXk6ICdzdGFydEtleScsIG5hbWU6ICdTdGFydCB0aW1lJywgZGVzYzogJ1RoZSBzdGFydCB0aW1lLCBISDpNTS4nIH0sXG4gIHsga2V5OiAnYXR0ZW5kZWVzS2V5JywgbmFtZTogJ0F0dGVuZGVlcycsIGRlc2M6ICdUaGUgbGlzdCBvZiBhdHRlbmRlZXMuIE9uIGEgbWVyZ2UsIHRoZSBub3RlIHdpdGggbW9yZSBhdHRlbmRlZXMgc3RheXMuJyB9LFxuICB7IGtleTogJ2FsaWFzS2V5JywgbmFtZTogJ0FsaWFzJywgZGVzYzogJ090aGVyIHRpdGxlcyBvZiB0aGUgbm90ZSwgY29tcGFyZWQgYXMgd2VsbCBhcyB0aGUgZmlsZSBuYW1lLicgfSxcbl07XG5cbmV4cG9ydCBjbGFzcyBNZWV0aW5nTWVyZ2VTZXR0aW5nVGFiIGV4dGVuZHMgUGx1Z2luU2V0dGluZ1RhYiB7XG4gIGNvbnN0cnVjdG9yKGFwcDogQXBwLCBwcml2YXRlIHBsdWdpbjogU2V0dGluZ3NIb3N0KSB7XG4gICAgc3VwZXIoYXBwLCBwbHVnaW4pO1xuICB9XG5cbiAgZGlzcGxheSgpOiB2b2lkIHtcbiAgICBjb25zdCB7IGNvbnRhaW5lckVsIH0gPSB0aGlzO1xuICAgIGNvbnN0IHMgPSB0aGlzLnBsdWdpbi5zZXR0aW5ncztcbiAgICBjb250YWluZXJFbC5lbXB0eSgpO1xuXG4gICAgY29uc3QgbWVldGluZ3MgPSBzZWN0aW9uKGNvbnRhaW5lckVsLCAnTWVldGluZ3MnLCAnV2hpY2ggbm90ZXMgYXJlIG1lZXRpbmcgbm90ZXMuJyk7XG4gICAgbmV3IFNldHRpbmcobWVldGluZ3MpXG4gICAgICAuc2V0TmFtZSgnRm9sZGVyJylcbiAgICAgIC5zZXREZXNjKCdBIGdsb2Igb3ZlciB2YXVsdCBwYXRoczogKiogaXMgYW55IGRlcHRoLCAqIGFueSBuYW1lIGluIG9uZSBmb2xkZXIuIEVtcHR5OiB0aGUgd2hvbGUgdmF1bHQuJylcbiAgICAgIC5hZGRUZXh0KCh0KSA9PiB0LnNldFBsYWNlaG9sZGVyKERFRkFVTFRTLmZvbGRlcikuc2V0VmFsdWUocy5mb2xkZXIpLm9uQ2hhbmdlKCh2KSA9PiB2b2lkIHRoaXMucGx1Z2luLnVwZGF0ZSh7IGZvbGRlcjogdi50cmltKCkgfSkpKTtcbiAgICBuZXcgU2V0dGluZyhtZWV0aW5ncylcbiAgICAgIC5zZXROYW1lKCdOb3RlIHR5cGUnKVxuICAgICAgLnNldERlc2MoYE9ubHkgbm90ZXMgd2hvc2UgJHtzLnR5cGVLZXl9IHByb3BlcnR5IGlzIHRoaXMuIEVtcHR5OiBldmVyeSBub3RlIGluIHRoZSBmb2xkZXIuYClcbiAgICAgIC5hZGRUZXh0KCh0KSA9PiB0LnNldFBsYWNlaG9sZGVyKERFRkFVTFRTLnR5cGVWYWx1ZSkuc2V0VmFsdWUocy50eXBlVmFsdWUpLm9uQ2hhbmdlKCh2KSA9PiB2b2lkIHRoaXMucGx1Z2luLnVwZGF0ZSh7IHR5cGVWYWx1ZTogdi50cmltKCkgfSkpKTtcbiAgICBjb25zdCBuYW1lcyA9ICgpID0+IEtFWVMubWFwKChrKSA9PiB0aGlzLnBsdWdpbi5zZXR0aW5nc1trLmtleV0pLmpvaW4oJywgJyk7XG4gICAgY29uc3Qga2V5c1JvdyA9IChwYWdlOiBIVE1MRWxlbWVudCkgPT4ge1xuICAgICAgZm9yIChjb25zdCBrIG9mIEtFWVMpIHtcbiAgICAgICAgbmV3IFNldHRpbmcocGFnZSlcbiAgICAgICAgICAuc2V0TmFtZShrLm5hbWUpXG4gICAgICAgICAgLnNldERlc2Moay5kZXNjKVxuICAgICAgICAgIC5hZGRUZXh0KCh0KSA9PlxuICAgICAgICAgICAgdFxuICAgICAgICAgICAgICAuc2V0UGxhY2Vob2xkZXIoREVGQVVMVFNbay5rZXldKVxuICAgICAgICAgICAgICAuc2V0VmFsdWUodGhpcy5wbHVnaW4uc2V0dGluZ3Nbay5rZXldKVxuICAgICAgICAgICAgICAub25DaGFuZ2UoKHYpID0+IHZvaWQgdGhpcy5wbHVnaW4udXBkYXRlKHsgW2sua2V5XTogdi50cmltKCkgfHwgREVGQVVMVFNbay5rZXldIH0gYXMgUGFydGlhbDxTZXR0aW5ncz4pKSxcbiAgICAgICAgICApO1xuICAgICAgfVxuICAgIH07XG4gICAgaWYgKGhlbCkgaGVsLnVpLnNldHRpbmdzLnN1YnBhZ2VSb3codGhpcy5hcHAsIG1lZXRpbmdzLCB7IG5hbWU6ICdQcm9wZXJ0eSBuYW1lcycsIGRlc2M6IG5hbWVzKCksIHRpdGxlOiAnUHJvcGVydHkgbmFtZXMnLCByZW5kZXI6IGtleXNSb3cgfSk7XG4gICAgZWxzZSBrZXlzUm93KHNlY3Rpb24oY29udGFpbmVyRWwsICdQcm9wZXJ0eSBuYW1lcycpKTtcblxuICAgIGNvbnN0IG1hdGNoaW5nID0gc2VjdGlvbihjb250YWluZXJFbCwgJ01hdGNoaW5nJywgJ05vdGVzIHdpdGggdGhlIHNhbWUgZXZlbnQgaWQgYXJlIGFsd2F5cyB0aGUgc2FtZSBtZWV0aW5nLiBXaXRob3V0IG9uZSwgbm90ZXMgb24gdGhlIHNhbWUgZGF0ZSBhcmUgbWF0Y2hlZCBieSBzdGFydCB0aW1lLCB0aGVuIGJ5IHRpdGxlLicpO1xuICAgIG5ldyBTZXR0aW5nKG1hdGNoaW5nKVxuICAgICAgLnNldE5hbWUoJ1N0YXJ0IHRpbWUgd2luZG93JylcbiAgICAgIC5zZXREZXNjKCdOb3RlcyB0aGF0IHN0YXJ0IHRoaXMgbWFueSBtaW51dGVzIGFwYXJ0IG9yIGxlc3MgYXJlIHRoZSBzYW1lIG1lZXRpbmcuJylcbiAgICAgIC5hZGRTbGlkZXIoKHNsKSA9PiBzbC5zZXRMaW1pdHMoMCwgMTIwLCA1KS5zZXRWYWx1ZShzLnRpbWVXaW5kb3cpLnNldER5bmFtaWNUb29sdGlwKCkub25DaGFuZ2UoKHYpID0+IHZvaWQgdGhpcy5wbHVnaW4udXBkYXRlKHsgdGltZVdpbmRvdzogdiB9KSkpO1xuICAgIG5ldyBTZXR0aW5nKG1hdGNoaW5nKVxuICAgICAgLnNldE5hbWUoJ1RpdGxlIHNpbWlsYXJpdHknKVxuICAgICAgLnNldERlc2MoJ0hvdyBhbGlrZSB0d28gdGl0bGVzIG11c3QgYmUsIGluIHBlcmNlbnQsIGFmdGVyIGNhc2UgYW5kIHNlcGFyYXRvcnMgc3VjaCBhcyBfIC0gPD4gYXJlIGlnbm9yZWQuJylcbiAgICAgIC5hZGRTbGlkZXIoKHNsKSA9PlxuICAgICAgICBzbFxuICAgICAgICAgIC5zZXRMaW1pdHMoNTAsIDEwMCwgNSlcbiAgICAgICAgICAuc2V0VmFsdWUoTWF0aC5yb3VuZChzLnRpdGxlVGhyZXNob2xkICogMTAwKSlcbiAgICAgICAgICAuc2V0RHluYW1pY1Rvb2x0aXAoKVxuICAgICAgICAgIC5vbkNoYW5nZSgodikgPT4gdm9pZCB0aGlzLnBsdWdpbi51cGRhdGUoeyB0aXRsZVRocmVzaG9sZDogdiAvIDEwMCB9KSksXG4gICAgICApO1xuXG4gICAgY29uc3Qgc3VtbWFyeSA9IHNlY3Rpb24oY29udGFpbmVyRWwsICdDb21iaW5lZCBzdW1tYXJ5JywgJ0Egbm90ZSB3aXRoIHR3byBvciBtb3JlIGZpbGxlZCBzb3VyY2Ugc2VjdGlvbnMgZ2V0cyBvbmUgU3VtbWFyeSBibG9jayBhdCB0aGUgdG9wLiBUZXh0IG91dHNpZGUgdGhlIGJsb2NrIGlzIG5ldmVyIGNoYW5nZWQuJyk7XG4gICAgbmV3IFNldHRpbmcoc3VtbWFyeSlcbiAgICAgIC5zZXROYW1lKCdTb3VyY2Ugc2VjdGlvbnMnKVxuICAgICAgLnNldERlc2MoJ1RoZSBtYXJrZXIgbmFtZXMgb2YgdGhlIGdlbmVyYXRlZCBzdW1tYXJpZXMgdG8gY29tYmluZSAoPCEtLSBCRUdJTiBOQU1FIC0tPiksIHNlcGFyYXRlZCBieSBjb21tYXMuJylcbiAgICAgIC5hZGRUZXh0KCh0KSA9PiB0LnNldFBsYWNlaG9sZGVyKERFRkFVTFRTLnNvdXJjZXMuam9pbignLCAnKSkuc2V0VmFsdWUocy5zb3VyY2VzLmpvaW4oJywgJykpLm9uQ2hhbmdlKCh2KSA9PiB2b2lkIHRoaXMucGx1Z2luLnVwZGF0ZSh7IHNvdXJjZXM6IHBhcnNlTGlzdCh2KSB9KSkpO1xuICAgIG5ldyBTZXR0aW5nKHN1bW1hcnkpXG4gICAgICAuc2V0TmFtZSgnU3VtbWFyaXplIHdpdGgnKVxuICAgICAgLnNldERlc2MoJ01vZGVsLWZyZWUgam9pbnMgdGhlIHNvdXJjZXMgaGVhZGluZyBieSBoZWFkaW5nIGFuZCBkcm9wcyBuZWFyLWR1cGxpY2F0ZSBwb2ludHMuIEEgY29tbWFuZCBnZXRzIHRoZSBzb3VyY2VzIG9uIHN0ZGluIGFuZCB3cml0ZXMgdGhlIHN1bW1hcnk7IGlmIGl0IGZhaWxzLCB0aGUgbW9kZWwtZnJlZSBzdW1tYXJ5IGlzIHVzZWQuJylcbiAgICAgIC5hZGREcm9wZG93bigoZCkgPT5cbiAgICAgICAgZFxuICAgICAgICAgIC5hZGRPcHRpb24oJ21vZGVsLWZyZWUnLCAnTW9kZWwtZnJlZSBtZXJnZScpXG4gICAgICAgICAgLmFkZE9wdGlvbignY29tbWFuZCcsICdBIGNvbW1hbmQgKGRlc2t0b3ApJylcbiAgICAgICAgICAuc2V0VmFsdWUocy5nZW5lcmF0b3IpXG4gICAgICAgICAgLm9uQ2hhbmdlKGFzeW5jICh2KSA9PiB7XG4gICAgICAgICAgICBhd2FpdCB0aGlzLnBsdWdpbi51cGRhdGUoeyBnZW5lcmF0b3I6IHYgYXMgR2VuZXJhdG9yIH0pO1xuICAgICAgICAgICAgdGhpcy5kaXNwbGF5KCk7XG4gICAgICAgICAgfSksXG4gICAgICApO1xuICAgIGlmIChzLmdlbmVyYXRvciA9PT0gJ2NvbW1hbmQnKSB7XG4gICAgICBuZXcgU2V0dGluZyhzdW1tYXJ5KVxuICAgICAgICAuc2V0TmFtZSgnQ29tbWFuZCcpXG4gICAgICAgIC5zZXREZXNjKFBsYXRmb3JtLmlzRGVza3RvcEFwcCA/ICdSdW4gaW4geW91ciBsb2dpbiBzaGVsbCwgaW4gdGhlIHZhdWx0IGZvbGRlciwgd2l0aCBhIDIgbWludXRlIGxpbWl0LicgOiAnQ29tbWFuZHMgcnVuIG9ubHkgaW4gdGhlIGRlc2t0b3AgYXBwOyBoZXJlIHRoZSBtb2RlbC1mcmVlIHN1bW1hcnkgaXMgdXNlZC4nKVxuICAgICAgICAuYWRkVGV4dCgodCkgPT4gdC5zZXRQbGFjZWhvbGRlcihERUZBVUxUUy5jb21tYW5kKS5zZXRWYWx1ZShzLmNvbW1hbmQpLm9uQ2hhbmdlKCh2KSA9PiB2b2lkIHRoaXMucGx1Z2luLnVwZGF0ZSh7IGNvbW1hbmQ6IHYgfSkpKTtcbiAgICB9XG4gICAgbmV3IFNldHRpbmcoc3VtbWFyeSlcbiAgICAgIC5zZXROYW1lKCdVcGRhdGUgd2hlbiBzb3VyY2VzIGNoYW5nZScpXG4gICAgICAuc2V0RGVzYygnQ29tYmluZSB0aGUgc3VtbWFyaWVzIGFnYWluIGEgZmV3IHNlY29uZHMgYWZ0ZXIgYSBzb3VyY2Ugc2VjdGlvbiBvZiBhIG1lZXRpbmcgbm90ZSBjaGFuZ2VzLicpXG4gICAgICAuYWRkVG9nZ2xlKCh0KSA9PiB0LnNldFZhbHVlKHMuYXV0b09uTW9kaWZ5KS5vbkNoYW5nZSgodikgPT4gdm9pZCB0aGlzLnBsdWdpbi51cGRhdGUoeyBhdXRvT25Nb2RpZnk6IHYgfSkpKTtcbiAgICBuZXcgU2V0dGluZyhzdW1tYXJ5KVxuICAgICAgLnNldE5hbWUoJ0NvbGxhcHNlIHNvdXJjZXMgaW4gcmVhZGluZyB2aWV3JylcbiAgICAgIC5zZXREZXNjKCdJbiBub3RlcyB3aXRoIGEgY29tYmluZWQgc3VtbWFyeSwgdGhlIHNvdXJjZSBzZWN0aW9ucyBzdGFydCBjb2xsYXBzZWQ7IGNsaWNrIGEgc291cmNlIGhlYWRpbmcgdG8gc2hvdyB0aGVtLicpXG4gICAgICAuYWRkVG9nZ2xlKCh0KSA9PiB0LnNldFZhbHVlKHMuZm9sZFNvdXJjZXMpLm9uQ2hhbmdlKCh2KSA9PiB2b2lkIHRoaXMucGx1Z2luLnVwZGF0ZSh7IGZvbGRTb3VyY2VzOiB2IH0pKSk7XG5cbiAgICBjb25zdCByZXNldCA9IHNlY3Rpb24oY29udGFpbmVyRWwsICdSZXNldCcpO1xuICAgIG5ldyBTZXR0aW5nKHJlc2V0KVxuICAgICAgLnNldE5hbWUoJ1Jlc2V0IHNldHRpbmdzJylcbiAgICAgIC5zZXREZXNjKCdQdXQgZXZlcnkgc2V0dGluZyBvbiB0aGlzIHBhZ2UgYmFjayB0byBpdHMgZGVmYXVsdC4nKVxuICAgICAgLmFkZEJ1dHRvbigoYikgPT5cbiAgICAgICAgYlxuICAgICAgICAgIC5zZXRCdXR0b25UZXh0KCdSZXNldCcpXG4gICAgICAgICAgLnNldFdhcm5pbmcoKVxuICAgICAgICAgIC5vbkNsaWNrKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IG9rID0gYXdhaXQgY29uZmlybSh0aGlzLmFwcCwgeyB0aXRsZTogJ1Jlc2V0IHNldHRpbmdzJywgbWVzc2FnZTogJ1Jlc2V0IGV2ZXJ5IE1lZXRpbmcgTWVyZ2Ugc2V0dGluZyB0byBpdHMgZGVmYXVsdD8gVGhpcyBjYW5ub3QgYmUgdW5kb25lLicsIGFjdGlvbjogJ1Jlc2V0JywgZGFuZ2VyOiB0cnVlIH0pO1xuICAgICAgICAgICAgaWYgKCFvaykgcmV0dXJuO1xuICAgICAgICAgICAgYXdhaXQgdGhpcy5wbHVnaW4ucmVzZXRTZXR0aW5ncygpO1xuICAgICAgICAgICAgdGhpcy5kaXNwbGF5KCk7XG4gICAgICAgICAgfSksXG4gICAgICApO1xuICB9XG59XG4iLCAiLy8gVGhlIGBoZWxlbml0ZWAgbW9kdWxlIHdoZW4gdGhlIHBsdWdpbiBydW5zIGluIEhlbGVuaXRlOyBpbiBPYnNpZGlhbiBpdCBpcyBtaXNzaW5nIGFuZCBPYnNpZGlhbidzIG93biBVSSBpcyB1c2VkLlxuaW1wb3J0IHsgTW9kYWwsIE5vdGljZSwgU2V0dGluZywgdHlwZSBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5cbmV4cG9ydCB0eXBlIEhlbGVuaXRlID0gdHlwZW9mIGltcG9ydCgnaGVsZW5pdGUnKTtcblxuZXhwb3J0IGNvbnN0IGhlbDogSGVsZW5pdGUgfCB1bmRlZmluZWQgPSAoKCkgPT4ge1xuICB0cnkge1xuICAgIHJldHVybiByZXF1aXJlKCdoZWxlbml0ZScpIGFzIEhlbGVuaXRlO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gdW5kZWZpbmVkO1xuICB9XG59KSgpO1xuXG5leHBvcnQgaW50ZXJmYWNlIFByb2dyZXNzIHtcbiAgc2V0VGV4dCh0ZXh0OiBzdHJpbmcpOiB2b2lkO1xuICBoaWRlKCk6IHZvaWQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBub3RpZnkodGV4dDogc3RyaW5nLCBraW5kOiAnaW5mbycgfCAnc3VjY2VzcycgfCAnZXJyb3InID0gJ2luZm8nLCB0aW1lb3V0TXM/OiBudW1iZXIpOiBQcm9ncmVzcyB7XG4gIGlmIChoZWwpIHJldHVybiBoZWwudWkubm90aWNlKHRleHQsIHsga2luZCwgLi4uKHRpbWVvdXRNcyA9PT0gdW5kZWZpbmVkID8ge30gOiB7IHRpbWVvdXRNcyB9KSB9KTtcbiAgLy8gaGVsLWlnbm9yZSBjb250cm9sOiBPYnNpZGlhbiBoYXMgbm8gaGVsZW5pdGUgbW9kdWxlOyBpdHMgTm90aWNlIGlzIHRoZSBmYWxsYmFja1xuICBjb25zdCBuID0gbmV3IE5vdGljZSh0ZXh0LCB0aW1lb3V0TXMpO1xuICByZXR1cm4geyBzZXRUZXh0OiAodCkgPT4gbi5zZXRNZXNzYWdlKHQpLCBoaWRlOiAoKSA9PiBuLmhpZGUoKSB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY29uZmlybShhcHA6IEFwcCwgbzogeyB0aXRsZTogc3RyaW5nOyBtZXNzYWdlOiBzdHJpbmc7IGFjdGlvbjogc3RyaW5nOyBkYW5nZXI/OiBib29sZWFuIH0pOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgaWYgKGhlbCkgcmV0dXJuIGhlbC51aS5jb25maXJtKGFwcCwgbyk7XG4gIHJldHVybiBuZXcgUHJvbWlzZSgocmVzb2x2ZSkgPT4ge1xuICAgIGxldCBhbnN3ZXIgPSBmYWxzZTtcbiAgICBjb25zdCBtb2RhbCA9IG5ldyBNb2RhbChhcHApO1xuICAgIG1vZGFsLnRpdGxlRWwuc2V0VGV4dChvLnRpdGxlKTtcbiAgICBtb2RhbC5jb250ZW50RWwuY3JlYXRlRWwoJ3AnLCB7IHRleHQ6IG8ubWVzc2FnZSB9KTtcbiAgICBuZXcgU2V0dGluZyhtb2RhbC5jb250ZW50RWwpXG4gICAgICAuYWRkQnV0dG9uKChiKSA9PiBiLnNldEJ1dHRvblRleHQoJ0NhbmNlbCcpLm9uQ2xpY2soKCkgPT4gbW9kYWwuY2xvc2UoKSkpXG4gICAgICAuYWRkQnV0dG9uKChiKSA9PiB7XG4gICAgICAgIGIuc2V0QnV0dG9uVGV4dChvLmFjdGlvbikub25DbGljaygoKSA9PiB7XG4gICAgICAgICAgYW5zd2VyID0gdHJ1ZTtcbiAgICAgICAgICBtb2RhbC5jbG9zZSgpO1xuICAgICAgICB9KTtcbiAgICAgICAgaWYgKG8uZGFuZ2VyKSBiLnNldFdhcm5pbmcoKTtcbiAgICAgICAgZWxzZSBiLnNldEN0YSgpO1xuICAgICAgfSk7XG4gICAgbW9kYWwub25DbG9zZSA9ICgpID0+IHJlc29sdmUoYW5zd2VyKTtcbiAgICBtb2RhbC5vcGVuKCk7XG4gIH0pO1xufVxuXG4vKiogQSBzZXR0aW5ncyBzZWN0aW9uOiBIZWxlbml0ZSdzIHBhcnQsIG9yIGFuIE9ic2lkaWFuIGhlYWRpbmcgcm93LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNlY3Rpb24ocGFyZW50OiBIVE1MRWxlbWVudCwgaGVhZGluZzogc3RyaW5nLCBkZXNjPzogc3RyaW5nKTogSFRNTEVsZW1lbnQge1xuICBpZiAoaGVsKSByZXR1cm4gaGVsLnVpLnNldHRpbmdzLnNlY3Rpb24ocGFyZW50LCBoZWFkaW5nLCBkZXNjID8geyBkZXNjIH0gOiB1bmRlZmluZWQpO1xuICBjb25zdCByb3cgPSBuZXcgU2V0dGluZyhwYXJlbnQpLnNldE5hbWUoaGVhZGluZykuc2V0SGVhZGluZygpO1xuICBpZiAoZGVzYykgcm93LnNldERlc2MoZGVzYyk7XG4gIHJldHVybiBwYXJlbnQ7XG59XG4iLCAiLy8gVGhlIHJldmlldyB2aWV3OiBjYW5kaWRhdGUgcGFpcnMgb2YgZHVwbGljYXRlIG1lZXRpbmcgbm90ZXMsIGVhY2ggd2l0aCBNZXJnZSBhbmQgS2VlcCBzZXBhcmF0ZS4gVHdvIHNjcmVlbnMsIHRoZSBsaXN0XG4vLyBhbmQgb25lIHBhaXIsIGtlcHQgaW4gdGhlIHZpZXcgc3RhdGUgc28gdGhlIHRhYidzIEJhY2sgYW5kIEZvcndhcmQgYnV0dG9ucyBtb3ZlIGJldHdlZW4gdGhlbS5cbmltcG9ydCB7IEl0ZW1WaWV3LCBLZXltYXAsIFNldHRpbmcsIFRGaWxlLCB0eXBlIFZpZXdTdGF0ZVJlc3VsdCwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgeyBMb2FkaW5nTGluZSwgUGFuZVdhdGNoIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgeyBEdXBsaWNhdGVQYWlyLCBNZXJnZVJlc3VsdCB9IGZyb20gJy4vbWFpbic7XG5pbXBvcnQgeyBjb25maXJtLCBoZWwsIG5vdGlmeSB9IGZyb20gJy4vdWknO1xuXG5leHBvcnQgY29uc3QgVklFV19UWVBFID0gJ21lZXRpbmctbWVyZ2UtcmV2aWV3JztcblxuZXhwb3J0IGludGVyZmFjZSBSZXZpZXdIb3N0IHtcbiAgZmluZER1cGxpY2F0ZXMoKTogUHJvbWlzZTxEdXBsaWNhdGVQYWlyW10+O1xuICBtZXJnZShhOiBzdHJpbmcsIGI6IHN0cmluZyk6IFByb21pc2U8TWVyZ2VSZXN1bHQ+O1xuICBrZWVwU2VwYXJhdGUoYTogc3RyaW5nLCBiOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBpc01lZXRpbmdGaWxlKGZpbGU6IFRGaWxlKTogYm9vbGVhbjtcbn1cblxuaW50ZXJmYWNlIFN0YXRlIHtcbiAgYT86IHN0cmluZztcbiAgYj86IHN0cmluZztcbn1cblxuY29uc3QgUkVGUkVTSF9ERUxBWV9NUyA9IDEwMDA7XG5jb25zdCBlcnJvclRleHQgPSAoZTogdW5rbm93bik6IHN0cmluZyA9PiAoZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpKTtcbmNvbnN0IHByZXR0eSA9IChuYW1lOiBzdHJpbmcpOiBzdHJpbmcgPT4gbmFtZS50b0xvd2VyQ2FzZSgpLnJlcGxhY2UoL1xcYlxcdy9nLCAoYykgPT4gYy50b1VwcGVyQ2FzZSgpKTtcblxuZXhwb3J0IGZ1bmN0aW9uIHJlYXNvblRleHQocDogRHVwbGljYXRlUGFpcik6IHN0cmluZyB7XG4gIGlmIChwLnJlYXNvbiA9PT0gJ2V2ZW50LWlkJykgcmV0dXJuICdTYW1lIGNhbGVuZGFyIGV2ZW50JztcbiAgaWYgKHAucmVhc29uID09PSAndGltZScpIHJldHVybiBwLm1pbnV0ZXMgPyBgU3RhcnQgJHtwLm1pbnV0ZXN9IG1pbiBhcGFydGAgOiAnU2FtZSBzdGFydCB0aW1lJztcbiAgcmV0dXJuIGBUaXRsZXMgJHtNYXRoLnJvdW5kKHAuc2NvcmUgKiAxMDApfSUgYWxpa2VgO1xufVxuXG5leHBvcnQgY2xhc3MgUmV2aWV3VmlldyBleHRlbmRzIEl0ZW1WaWV3IHtcbiAgcHJpdmF0ZSBhOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBiOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBwYWlyczogRHVwbGljYXRlUGFpcltdIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZXJyb3I6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICAvKiogUGF0aHMgb2YgcGFpcnMgYmVpbmcgbWVyZ2VkIG9yIGtlcHQgc2VwYXJhdGUsIHNvIHRoZWlyIGJ1dHRvbnMgc2hvdyBidXN5LiAqL1xuICBwcml2YXRlIGJ1c3kgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgcHJpdmF0ZSB3YXRjaDogUGFuZVdhdGNoIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbG9hZGluZzogTG9hZGluZ0xpbmUgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzY2FuID0gMDtcbiAgcHJpdmF0ZSByZWZyZXNoVGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldFRpbWVvdXQ+IHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBob3N0OiBSZXZpZXdIb3N0KSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBWSUVXX1RZUEU7XG4gIH1cblxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiAnRHVwbGljYXRlIG1lZXRpbmdzJztcbiAgfVxuXG4gIGdldEljb24oKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ2NvcHknO1xuICB9XG5cbiAgZ2V0U3RhdGUoKTogUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICAgIHJldHVybiB0aGlzLmEgJiYgdGhpcy5iID8geyBhOiB0aGlzLmEsIGI6IHRoaXMuYiB9IDoge307XG4gIH1cblxuICBhc3luYyBzZXRTdGF0ZShzdGF0ZTogdW5rbm93biwgcmVzdWx0OiBWaWV3U3RhdGVSZXN1bHQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBzID0gKHN0YXRlID8/IHt9KSBhcyBTdGF0ZTtcbiAgICB0aGlzLmEgPSB0eXBlb2Ygcy5hID09PSAnc3RyaW5nJyA/IHMuYSA6IG51bGw7XG4gICAgdGhpcy5iID0gdHlwZW9mIHMuYiA9PT0gJ3N0cmluZycgPyBzLmIgOiBudWxsO1xuICAgIHRoaXMuZHJhdygpO1xuICAgIHJlc3VsdC5oaXN0b3J5ID0gdHJ1ZTtcbiAgICBhd2FpdCBzdXBlci5zZXRTdGF0ZShzdGF0ZSwgcmVzdWx0KTtcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoaGVsKSB0aGlzLndhdGNoID0gaGVsLnVpLndhdGNoUGFuZSh0aGlzLmNvbnRlbnRFbCwgKCkgPT4gdGhpcy5kcmF3KCkpO1xuICAgIGNvbnN0IGxhdGVyID0gKGZpbGU6IHVua25vd24pID0+IHtcbiAgICAgIGlmIChmaWxlIGluc3RhbmNlb2YgVEZpbGUgJiYgZmlsZS5leHRlbnNpb24gPT09ICdtZCcpIHRoaXMucmVmcmVzaFNvb24oKTtcbiAgICB9O1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLm9uKCdjaGFuZ2VkJywgKGZpbGUpID0+IHRoaXMuaG9zdC5pc01lZXRpbmdGaWxlKGZpbGUpICYmIHRoaXMucmVmcmVzaFNvb24oKSkpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh0aGlzLmFwcC52YXVsdC5vbignZGVsZXRlJywgbGF0ZXIpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAudmF1bHQub24oJ3JlbmFtZScsIGxhdGVyKSk7XG4gICAgdGhpcy5kcmF3KCk7XG4gICAgdm9pZCB0aGlzLnJlZnJlc2goKTtcbiAgfVxuXG4gIGFzeW5jIG9uQ2xvc2UoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy53YXRjaD8uc3RvcCgpO1xuICAgIGlmICh0aGlzLnJlZnJlc2hUaW1lcikgY2xlYXJUaW1lb3V0KHRoaXMucmVmcmVzaFRpbWVyKTtcbiAgfVxuXG4gIG9uUmVzaXplKCk6IHZvaWQge1xuICAgIHRoaXMud2F0Y2g/LnJlZnJlc2goKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVmcmVzaFNvb24oKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucmVmcmVzaFRpbWVyKSBjbGVhclRpbWVvdXQodGhpcy5yZWZyZXNoVGltZXIpO1xuICAgIHRoaXMucmVmcmVzaFRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICB0aGlzLnJlZnJlc2hUaW1lciA9IG51bGw7XG4gICAgICB2b2lkIHRoaXMucmVmcmVzaCgpO1xuICAgIH0sIFJFRlJFU0hfREVMQVlfTVMpO1xuICB9XG5cbiAgYXN5bmMgcmVmcmVzaCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBzY2FuID0gKyt0aGlzLnNjYW47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHBhaXJzID0gYXdhaXQgdGhpcy5ob3N0LmZpbmREdXBsaWNhdGVzKCk7XG4gICAgICBpZiAoc2NhbiAhPT0gdGhpcy5zY2FuKSByZXR1cm47XG4gICAgICB0aGlzLnBhaXJzID0gcGFpcnM7XG4gICAgICB0aGlzLmVycm9yID0gbnVsbDtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBpZiAoc2NhbiAhPT0gdGhpcy5zY2FuKSByZXR1cm47XG4gICAgICB0aGlzLmVycm9yID0gZXJyb3JUZXh0KGUpO1xuICAgIH1cbiAgICB0aGlzLmRyYXcoKTtcbiAgfVxuXG4gIHByaXZhdGUgZ28oc3RhdGU6IFN0YXRlKTogdm9pZCB7XG4gICAgdm9pZCB0aGlzLmxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogVklFV19UWVBFLCBzdGF0ZTogc3RhdGUgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4gfSk7XG4gIH1cblxuICAvKiogT3BlbnMgdGhlIG5vdGUgaGVyZSAoQmFjayByZXR1cm5zIHRvIHRoaXMgbGlzdCksIG9yIGluIGEgbmV3IHRhYiB3aXRoIEN0cmwgb3IgQ21kIGhlbGQuICovXG4gIHByaXZhdGUgb3BlbihwYXRoOiBzdHJpbmcsIGU/OiBNb3VzZUV2ZW50IHwgYm9vbGVhbik6IHZvaWQge1xuICAgIHZvaWQgdGhpcy5hcHAud29ya3NwYWNlLm9wZW5MaW5rVGV4dChwYXRoLCAnJywgdHlwZW9mIGUgPT09ICdib29sZWFuJyA/IGUgOiBlID8gS2V5bWFwLmlzTW9kRXZlbnQoZSkgOiBmYWxzZSk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGRvTWVyZ2UocDogRHVwbGljYXRlUGFpcik6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGtlZXAgPSBwLnN1cnZpdm9yID09PSBwLmEgPyAwIDogMTtcbiAgICBjb25zdCBvayA9IGF3YWl0IGNvbmZpcm0odGhpcy5hcHAsIHtcbiAgICAgIHRpdGxlOiAnTWVyZ2UgbWVldGluZyBub3RlcycsXG4gICAgICBtZXNzYWdlOiBgTWVyZ2UgXCIke3AudGl0bGVzWzEgLSBrZWVwXX1cIiBpbnRvIFwiJHtwLnRpdGxlc1trZWVwXX1cIj8gSXRzIHByb3BlcnRpZXMsIHNlY3Rpb25zIGFuZCBsaW5rcyBtb3ZlIHRvIFwiJHtwLnRpdGxlc1trZWVwXX1cIiwgYW5kIFwiJHtwLnRpdGxlc1sxIC0ga2VlcF19XCIgZ29lcyB0byB0aGUgdHJhc2guYCxcbiAgICAgIGFjdGlvbjogJ01lcmdlJyxcbiAgICB9KTtcbiAgICBpZiAoIW9rKSByZXR1cm47XG4gICAgYXdhaXQgdGhpcy5hY3QocCwgYXN5bmMgKCkgPT4ge1xuICAgICAgY29uc3QgciA9IGF3YWl0IHRoaXMuaG9zdC5tZXJnZShwLmEsIHAuYik7XG4gICAgICBjb25zdCBuID0gci5saW5rc1VwZGF0ZWQubGVuZ3RoO1xuICAgICAgbm90aWZ5KGBNZXJnZWQgaW50byAke3AudGl0bGVzW2tlZXBdfSR7biA/IGA7IGxpbmtzIHVwZGF0ZWQgaW4gJHtufSBub3RlJHtuID09PSAxID8gJycgOiAncyd9YCA6ICcnfS5gLCAnc3VjY2VzcycpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBkb0tlZXAocDogRHVwbGljYXRlUGFpcik6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMuYWN0KHAsIGFzeW5jICgpID0+IHtcbiAgICAgIGF3YWl0IHRoaXMuaG9zdC5rZWVwU2VwYXJhdGUocC5hLCBwLmIpO1xuICAgICAgbm90aWZ5KCdLZXB0IHNlcGFyYXRlLiBUaGV5IHdpbGwgbm90IGJlIG9mZmVyZWQgYWdhaW4uJywgJ3N1Y2Nlc3MnKTtcbiAgICB9KTtcbiAgfVxuXG4gIC8qKiBSdW5zIGEgcGFpcidzIGFjdGlvbiB3aXRoIGl0cyBidXR0b25zIGJ1c3k7IGFmdGVyd2FyZHMgdGhlIHBhaXIgaXMgZ29uZSwgc28gdGhlIGxpc3QgaXMgc2hvd24gYW5kIHNjYW5uZWQgYWdhaW4uICovXG4gIHByaXZhdGUgYXN5bmMgYWN0KHA6IER1cGxpY2F0ZVBhaXIsIHJ1bjogKCkgPT4gUHJvbWlzZTx2b2lkPik6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGtleSA9IGAke3AuYX1cXG4ke3AuYn1gO1xuICAgIHRoaXMuYnVzeS5hZGQoa2V5KTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgcnVuKCk7XG4gICAgICBpZiAodGhpcy5wYWlycykgdGhpcy5wYWlycyA9IHRoaXMucGFpcnMuZmlsdGVyKCh4KSA9PiB4ICE9PSBwKTtcbiAgICAgIGlmICh0aGlzLmEgPT09IHAuYSAmJiB0aGlzLmIgPT09IHAuYikgdGhpcy5nbyh7fSk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgaWYgKCEoZSBhcyB7IG5vdGlmaWVkPzogYm9vbGVhbiB9KS5ub3RpZmllZCkgbm90aWZ5KGBDb3VsZCBub3QgZmluaXNoOiAke2Vycm9yVGV4dChlKX1gLCAnZXJyb3InKTtcbiAgICB9IGZpbmFsbHkge1xuICAgICAgdGhpcy5idXN5LmRlbGV0ZShrZXkpO1xuICAgICAgdGhpcy5kcmF3KCk7XG4gICAgICB2b2lkIHRoaXMucmVmcmVzaCgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhdygpOiB2b2lkIHtcbiAgICBjb25zdCByb290ID0gdGhpcy5jb250ZW50RWw7XG4gICAgcm9vdC5lbXB0eSgpO1xuICAgIHJvb3QuYWRkQ2xhc3MoJ21lZXRpbmctbWVyZ2UtcmV2aWV3Jyk7XG4gICAgaWYgKCFoZWwpIHJldHVybiB0aGlzLmRyYXdQbGFpbihyb290KTtcbiAgICBjb25zdCB1aSA9IGhlbC51aTtcbiAgICB1aS5wYW5lSGVhZGVyKHJvb3QsIFt7IGljb246ICdyZWZyZXNoLWN3JywgbGFiZWw6ICdTY2FuIGFnYWluJywgaWQ6ICdyZXNjYW4nLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHRoaXMucmVmcmVzaCgpIH1dKTtcbiAgICBpZiAodGhpcy5lcnJvcikge1xuICAgICAgdWkuZXJyb3JTdGF0ZShyb290LCBgQ291bGQgbm90IGxvb2sgZm9yIGR1cGxpY2F0ZXM6ICR7dGhpcy5lcnJvcn1gLCAoKSA9PiB2b2lkIHRoaXMucmVmcmVzaCgpKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKCF0aGlzLnBhaXJzKSB7XG4gICAgICAodGhpcy5sb2FkaW5nID8/PSB1aS5sb2FkaW5nTGluZSgpKS5kcmF3KHJvb3QsICdMb29raW5nIGZvciBkdXBsaWNhdGUgbWVldGluZ3NcdTIwMjYnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy5sb2FkaW5nPy5jbGVhcigpO1xuICAgIGlmICh0aGlzLmEgJiYgdGhpcy5iKSB0aGlzLmRyYXdQYWlyKHJvb3QpO1xuICAgIGVsc2UgaWYgKHRoaXMud2F0Y2g/LnBhbmUuY29tcGFjdCkgdGhpcy5kcmF3Q29tcGFjdChyb290LCB0aGlzLnBhaXJzKTtcbiAgICBlbHNlIHRoaXMuZHJhd0xpc3Qocm9vdCwgdGhpcy5wYWlycyk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdMaXN0KHJvb3Q6IEhUTUxFbGVtZW50LCBwYWlyczogRHVwbGljYXRlUGFpcltdKTogdm9pZCB7XG4gICAgY29uc3QgdWkgPSBoZWwhLnVpO1xuICAgIHVpLnNlY3Rpb25IZWFkaW5nKHJvb3QsIHsgdGl0bGU6ICdEdXBsaWNhdGUgbWVldGluZ3MnLCBsZXZlbDogMSwgZXh0cmE6IHBhaXJzLmxlbmd0aCA/IGAke3BhaXJzLmxlbmd0aH0gcGFpciR7cGFpcnMubGVuZ3RoID09PSAxID8gJycgOiAncyd9YCA6IHVuZGVmaW5lZCB9KTtcbiAgICBpZiAoIXBhaXJzLmxlbmd0aCkge1xuICAgICAgdWkuZW1wdHlTdGF0ZShyb290LCAnTm8gZHVwbGljYXRlIG1lZXRpbmcgbm90ZXMgZm91bmQuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHVpLnRhYmxlKHJvb3QsIHtcbiAgICAgIHJvd3M6IHBhaXJzLFxuICAgICAgcm93RGF0YTogKHApID0+ICh7IGE6IHAuYSwgYjogcC5iIH0pLFxuICAgICAgb25Sb3dDbGljazogKHApID0+IHRoaXMuZ28oeyBhOiBwLmEsIGI6IHAuYiB9KSxcbiAgICAgIGNvbHVtbnM6IFtcbiAgICAgICAgeyBrZXk6ICdkYXRlJywgdGl0bGU6ICdEYXRlJywgZml0OiB0cnVlLCBjZWxsOiAocCkgPT4gcC5kYXRlIH0sXG4gICAgICAgIHtcbiAgICAgICAgICBrZXk6ICdub3RlcycsXG4gICAgICAgICAgdGl0bGU6ICdOb3RlcycsXG4gICAgICAgICAgY2VsbDogKHAsIHRkKSA9PiB7XG4gICAgICAgICAgICBbcC5hLCBwLmJdLmZvckVhY2goKHBhdGgsIGkpID0+IHtcbiAgICAgICAgICAgICAgY29uc3QgbGluZSA9IHRkLmNyZWF0ZURpdih7IGNsczogJ21lZXRpbmctbWVyZ2Utbm90ZScgfSk7XG4gICAgICAgICAgICAgIHVpLmJ1dHRvbihsaW5lLCB7XG4gICAgICAgICAgICAgICAgdGV4dDogcC50aXRsZXNbaV0sXG4gICAgICAgICAgICAgICAgdmFyaWFudDogJ2xpbmsnLFxuICAgICAgICAgICAgICAgIG9uQ2xpY2s6IChlKSA9PiB7XG4gICAgICAgICAgICAgICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgICAgICAgICAgICAgdGhpcy5vcGVuKHBhdGgsIGUpO1xuICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICBpZiAocGF0aCA9PT0gcC5zdXJ2aXZvcikgdWkuYmFkZ2UobGluZSwgJ1N0YXlzJywgJ3N1Y2Nlc3MnKTtcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgIH0sXG4gICAgICAgIH0sXG4gICAgICAgIHsga2V5OiAncmVhc29uJywgdGl0bGU6ICdXaHknLCBmaXQ6IHRydWUsIGNlbGw6IChwKSA9PiByZWFzb25UZXh0KHApIH0sXG4gICAgICAgIHtcbiAgICAgICAgICBrZXk6ICdibG9ja3MnLFxuICAgICAgICAgIHRpdGxlOiAnU2VjdGlvbnMnLFxuICAgICAgICAgIGNlbGw6IChwLCB0ZCkgPT4ge1xuICAgICAgICAgICAgcC5ibG9ja3MuZm9yRWFjaCgobmFtZXMpID0+IHRkLmNyZWF0ZURpdih7IHRleHQ6IG5hbWVzLmxlbmd0aCA/IG5hbWVzLm1hcChwcmV0dHkpLmpvaW4oJywgJykgOiAnTm9uZScgfSkpO1xuICAgICAgICAgIH0sXG4gICAgICAgIH0sXG4gICAgICBdLFxuICAgICAgYWN0aW9uczogKHAsIGNlbGwpID0+IHtcbiAgICAgICAgY29uc3QgYnVzeSA9IHRoaXMuYnVzeS5oYXMoYCR7cC5hfVxcbiR7cC5ifWApO1xuICAgICAgICBjb25zdCBtZXJnZSA9IHVpLmJ1dHRvbihjZWxsLCB7IHRleHQ6ICdNZXJnZScsIHZhcmlhbnQ6ICdwcmltYXJ5JywgZGlzYWJsZWQ6IGJ1c3ksIG9uQ2xpY2s6IChlKSA9PiAoZS5zdG9wUHJvcGFnYXRpb24oKSwgdm9pZCB0aGlzLmRvTWVyZ2UocCkpIH0pO1xuICAgICAgICBpZiAoYnVzeSkgbWVyZ2Uuc2V0QnVzeSh0cnVlKTtcbiAgICAgICAgdWkuYnV0dG9uKGNlbGwsIHsgdGV4dDogJ0tlZXAgc2VwYXJhdGUnLCBkaXNhYmxlZDogYnVzeSwgb25DbGljazogKGUpID0+IChlLnN0b3BQcm9wYWdhdGlvbigpLCB2b2lkIHRoaXMuZG9LZWVwKHApKSB9KTtcbiAgICAgIH0sXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdDb21wYWN0KHJvb3Q6IEhUTUxFbGVtZW50LCBwYWlyczogRHVwbGljYXRlUGFpcltdKTogdm9pZCB7XG4gICAgY29uc3QgdWkgPSBoZWwhLnVpO1xuICAgIGlmICghcGFpcnMubGVuZ3RoKSB7XG4gICAgICB1aS5lbXB0eVN0YXRlKHJvb3QsICdObyBkdXBsaWNhdGUgbWVldGluZyBub3RlcyBmb3VuZC4nLCB7IHZhcmlhbnQ6ICdwYW5lJyB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgeyBib2R5IH0gPSB1aS5saXN0R3JvdXAocm9vdCwgeyB0aXRsZTogJ0R1cGxpY2F0ZSBtZWV0aW5ncycsIGNvdW50OiBwYWlycy5sZW5ndGggfSk7XG4gICAgZm9yIChjb25zdCBwIG9mIHBhaXJzKSB7XG4gICAgICB1aS5saXN0Um93KGJvZHksIHtcbiAgICAgICAgdGl0bGU6IHAudGl0bGVzWzBdLFxuICAgICAgICBzdWI6IGAke3AudGl0bGVzWzFdfSBcdTAwQjcgJHtyZWFzb25UZXh0KHApfWAsXG4gICAgICAgIG1ldGE6IHAuZGF0ZSxcbiAgICAgICAgY2hldnJvbjogdHJ1ZSxcbiAgICAgICAgb25DbGljazogKCkgPT4gdGhpcy5nbyh7IGE6IHAuYSwgYjogcC5iIH0pLFxuICAgICAgICBhY3Rpb25zOiBbeyBpY29uOiAnZ2l0LW1lcmdlJywgbGFiZWw6ICdNZXJnZScsIGlkOiAnbWVyZ2UnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHRoaXMuZG9NZXJnZShwKSB9XSxcbiAgICAgICAgbWVudTogKCkgPT4gW1xuICAgICAgICAgIHsgdGl0bGU6ICdNZXJnZScsIGljb246ICdnaXQtbWVyZ2UnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHRoaXMuZG9NZXJnZShwKSB9LFxuICAgICAgICAgIHsgdGl0bGU6ICdLZWVwIHNlcGFyYXRlJywgaWNvbjogJ3NwbGl0Jywgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLmRvS2VlcChwKSB9LFxuICAgICAgICAgICdzZXBhcmF0b3InLFxuICAgICAgICAgIHsgdGl0bGU6IGBPcGVuICR7cC50aXRsZXNbMF19YCwgaWNvbjogJ2ZpbGUtdGV4dCcsIG9uQ2xpY2s6ICgpID0+IHRoaXMub3BlbihwLmEpIH0sXG4gICAgICAgICAgeyB0aXRsZTogYE9wZW4gJHtwLnRpdGxlc1sxXX1gLCBpY29uOiAnZmlsZS10ZXh0Jywgb25DbGljazogKCkgPT4gdGhpcy5vcGVuKHAuYikgfSxcbiAgICAgICAgXSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BhaXIocm9vdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb25zdCB1aSA9IGhlbCEudWk7XG4gICAgY29uc3QgcCA9IHRoaXMucGFpcnMhLmZpbmQoKHgpID0+IHguYSA9PT0gdGhpcy5hICYmIHguYiA9PT0gdGhpcy5iKTtcbiAgICBpZiAoIXApIHtcbiAgICAgIHVpLmVtcHR5U3RhdGUocm9vdCwgJ1RoZXNlIG5vdGVzIGFyZSBubyBsb25nZXIgYSBjYW5kaWRhdGUgcGFpcjogdGhleSB3ZXJlIG1lcmdlZCwga2VwdCBzZXBhcmF0ZSwgb3IgY2hhbmdlZC4nKTtcbiAgICAgIHVpLmFjdGlvbihyb290LCAnYmFjaycsIHsgbGFiZWw6ICdBbGwgZHVwbGljYXRlIG1lZXRpbmdzJywgb25DbGljazogKCkgPT4gdGhpcy5nbyh7fSkgfSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IGhlYWQgPSB1aS5zZWN0aW9uSGVhZGluZyhyb290LCB7IHRpdGxlOiBgJHtwLmRhdGUgfHwgJ05vIGRhdGUnfTogJHtyZWFzb25UZXh0KHApfWAsIGxldmVsOiAxIH0pO1xuICAgIGNvbnN0IGJ1c3kgPSB0aGlzLmJ1c3kuaGFzKGAke3AuYX1cXG4ke3AuYn1gKTtcbiAgICBjb25zdCBtZXJnZSA9IHVpLmJ1dHRvbihoZWFkLmFjdGlvbnMsIHsgdGV4dDogJ01lcmdlJywgdmFyaWFudDogJ3ByaW1hcnknLCBkaXNhYmxlZDogYnVzeSwgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLmRvTWVyZ2UocCkgfSk7XG4gICAgaWYgKGJ1c3kpIG1lcmdlLnNldEJ1c3kodHJ1ZSk7XG4gICAgdWkuYnV0dG9uKGhlYWQuYWN0aW9ucywgeyB0ZXh0OiAnS2VlcCBzZXBhcmF0ZScsIGRpc2FibGVkOiBidXN5LCBvbkNsaWNrOiAoKSA9PiB2b2lkIHRoaXMuZG9LZWVwKHApIH0pO1xuICAgIGNvbnN0IGNvbXBhY3QgPSAhIXRoaXMud2F0Y2g/LnBhbmUuY29tcGFjdDtcbiAgICBjb25zdCBncmlkID0gcm9vdC5jcmVhdGVEaXYoeyBjbHM6IGNvbXBhY3QgPyAnbWVldGluZy1tZXJnZS1wYWlyIGlzLWNvbXBhY3QnIDogJ21lZXRpbmctbWVyZ2UtcGFpcicgfSk7XG4gICAgW3AuYSwgcC5iXS5mb3JFYWNoKChwYXRoLCBpKSA9PiB7XG4gICAgICBjb25zdCBjYXJkID0gdWkuY2FyZChncmlkLCB7IHRpdGxlOiBwLnRpdGxlc1tpXSwgaWNvbjogJ2ZpbGUtdGV4dCcgfSk7XG4gICAgICBpZiAocGF0aCA9PT0gcC5zdXJ2aXZvcikgdWkuYmFkZ2UoY2FyZC5oZWFkLCAnU3RheXMnLCAnc3VjY2VzcycpO1xuICAgICAgdWkua2V5VmFsdWUoY2FyZC5ib2R5LCBbXG4gICAgICAgIHsga2V5OiAnUGF0aCcsIHZhbHVlOiBwYXRoIH0sXG4gICAgICAgIHsga2V5OiAnU2VjdGlvbnMnLCB2YWx1ZTogcC5ibG9ja3NbaV0ubWFwKHByZXR0eSksIGVtcHR5OiAnTm9uZScgfSxcbiAgICAgIF0pO1xuICAgICAgdWkuYWN0aW9uKGNhcmQuZm9vdGVyLCAnb3BlbicsIHsgb25DbGljazogKCkgPT4gdGhpcy5vcGVuKHBhdGgpIH0pO1xuICAgIH0pO1xuICB9XG5cbiAgLyoqIEluIE9ic2lkaWFuLCB3aXRob3V0IHRoZSBoZWxlbml0ZSBtb2R1bGU6IG9uZSBzZXR0aW5ncy1zdHlsZSByb3cgcGVyIHBhaXIuICovXG4gIHByaXZhdGUgZHJhd1BsYWluKHJvb3Q6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgbmV3IFNldHRpbmcocm9vdCkuc2V0TmFtZSgnRHVwbGljYXRlIG1lZXRpbmdzJykuc2V0SGVhZGluZygpLmFkZEV4dHJhQnV0dG9uKChiKSA9PiBiLnNldEljb24oJ3JlZnJlc2gtY3cnKS5zZXRUb29sdGlwKCdTY2FuIGFnYWluJykub25DbGljaygoKSA9PiB2b2lkIHRoaXMucmVmcmVzaCgpKSk7XG4gICAgaWYgKHRoaXMuZXJyb3IpIHtcbiAgICAgIHJvb3QuY3JlYXRlRGl2KHsgY2xzOiAnc2V0dGluZy1pdGVtLWRlc2NyaXB0aW9uJywgdGV4dDogYENvdWxkIG5vdCBsb29rIGZvciBkdXBsaWNhdGVzOiAke3RoaXMuZXJyb3J9YCB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKCF0aGlzLnBhaXJzKSB7XG4gICAgICByb290LmNyZWF0ZURpdih7IGNsczogJ3NldHRpbmctaXRlbS1kZXNjcmlwdGlvbicsIHRleHQ6ICdMb29raW5nIGZvciBkdXBsaWNhdGUgbWVldGluZ3NcdTIwMjYnIH0pO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoIXRoaXMucGFpcnMubGVuZ3RoKSByb290LmNyZWF0ZURpdih7IGNsczogJ3NldHRpbmctaXRlbS1kZXNjcmlwdGlvbicsIHRleHQ6ICdObyBkdXBsaWNhdGUgbWVldGluZyBub3RlcyBmb3VuZC4nIH0pO1xuICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnBhaXJzKSB7XG4gICAgICBuZXcgU2V0dGluZyhyb290KVxuICAgICAgICAuc2V0TmFtZShgJHtwLnRpdGxlc1swXX0gIFx1MDBCNyAgJHtwLnRpdGxlc1sxXX1gKVxuICAgICAgICAuc2V0RGVzYyhgJHtwLmRhdGV9OiAke3JlYXNvblRleHQocCl9YClcbiAgICAgICAgLmFkZEJ1dHRvbigoYikgPT4gYi5zZXRCdXR0b25UZXh0KCdPcGVuIGJvdGgnKS5vbkNsaWNrKCgpID0+ICh0aGlzLm9wZW4ocC5hLCB0cnVlKSwgdGhpcy5vcGVuKHAuYiwgdHJ1ZSkpKSlcbiAgICAgICAgLmFkZEJ1dHRvbigoYikgPT4gYi5zZXRCdXR0b25UZXh0KCdLZWVwIHNlcGFyYXRlJykub25DbGljaygoKSA9PiB2b2lkIHRoaXMuZG9LZWVwKHApKSlcbiAgICAgICAgLmFkZEJ1dHRvbigoYikgPT4gYi5zZXRCdXR0b25UZXh0KCdNZXJnZScpLnNldEN0YSgpLm9uQ2xpY2soKCkgPT4gdm9pZCB0aGlzLmRvTWVyZ2UocCkpKTtcbiAgICB9XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUVBLElBQUFBLG1CQUEwRzs7O0FDRW5HLElBQU0scUJBQXFCO0FBTzNCLFNBQVMsV0FBVyxTQUFpQixPQUFlLElBQTBDLENBQUMsR0FBb0I7QUFDeEgsUUFBTSxLQUFLLFFBQVEsZUFBb0I7QUFDdkMsUUFBTSxNQUFNLFFBQVEsYUFBYTtBQUNqQyxRQUFNLFFBQVEsTUFBTSxRQUFRLElBQUksV0FBVyxZQUFZLFFBQVEsSUFBSSxTQUFTO0FBQzVFLFFBQU0sT0FBTyxNQUFNLENBQUMsTUFBTSxNQUFNLE1BQU0sT0FBTyxJQUFJLENBQUMsT0FBTyxPQUFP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S0FBSyxPQUFPLElBQUksSUFBSSxDQUFDO0FBQ2xDLFNBQUssT0FBTztBQUFBLE1BQ1Y7QUFBQSxNQUNBLFdBQVcsTUFBTTtBQUNmLGFBQUssT0FBTyxPQUFPLElBQUk7QUFDdkIsY0FBTSxNQUFNLEtBQUssSUFBSSxNQUFNLGNBQWMsSUFBSTtBQUM3QyxZQUFJLENBQUMsT0FBTyxDQUFDLEtBQUssY0FBYyxHQUFHLEtBQUssS0FBSyxRQUFRLElBQUksSUFBSSxFQUFHO0FBQ2hFLGFBQUssVUFBVSxNQUFNLEVBQUUsT0FBTyxNQUFNLENBQUMsRUFBRSxNQUFNLENBQUMsTUFBTSxRQUFRLEtBQUssUUFBUSxzQ0FBc0MsSUFBSSxJQUFJLENBQUMsQ0FBQztBQUFBLE1BQzNILEdBQUcsYUFBYTtBQUFBLElBQ2xCO0FBQUEsRUFDRjtBQUFBO0FBQUEsRUFHUSxZQUFZLElBQWlCLEtBQXlDO0FBQzVFLFFBQUksQ0FBQyxLQUFLLFNBQVMsWUFBYTtBQUNoQyxVQUFNLE9BQU8sS0FBSyxJQUFJLE1BQU0sY0FBYyxJQUFJLFVBQVU7QUFDeEQsUUFBSSxDQUFDLFFBQVEsQ0FBQyxLQUFLLGNBQWMsSUFBSSxFQUFHO0FBQ3hDLFVBQU0sT0FBTyxJQUFJLGVBQWUsRUFBRTtBQUNsQyxRQUFJLENBQUMsUUFBUSxDQUFDLFdBQVcsS0FBSyxJQUFJLEVBQUUsS0FBSyxDQUFDLE1BQU0sRUFBRSxTQUFTLE9BQU8sRUFBRztBQUNyRSxlQUFXLEtBQUssYUFBYSxLQUFLLE1BQU0sS0FBSyxTQUFTLE9BQU8sR0FBRztBQUM5RCxVQUFJLEtBQUssY0FBYyxFQUFFLFNBQVM7QUFDaEMsV0FBRyxTQUFTLDhCQUE4QjtBQUMxQyxXQUFHLFFBQVEsU0FBUyxtQ0FBbUM7QUFDdkQsV0FBRyxpQkFBaUIsU0FBUyxNQUFNO0FBQ2pDLGdCQUFNLE9BQU8sR0FBRyxRQUFRLHdCQUF3QjtBQUNoRCxnQkFBTSxZQUFZLDhCQUE4QixDQUFDLEtBQUssU0FBUyw0QkFBNEIsQ0FBQztBQUFBLFFBQzlGLENBQUM7QUFBQSxNQUNILFdBQVcsS0FBSyxZQUFZLEVBQUUsV0FBVyxLQUFLLGFBQWEsRUFBRSxHQUFJLElBQUcsU0FBUywyQkFBMkI7QUFBQSxJQUMxRztBQUFBLEVBQ0Y7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgImF0IiwgImoiLCAicHJvc2UiLCAiaXRlbUtleSIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X29ic2lkaWFuIiwgImVycm9yVGV4dCIsICJmbSIsICJsaXN0Il0KfQo=
