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
  default: () => ChangesPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian4 = require("obsidian");
var import_helenite4 = require("helenite");

// ../worktrees/src/queue.ts
function find(getPlugin) {
  const q = getPlugin("core-work-queue");
  return q && Array.isArray(q.snapshot?.all) ? q : null;
}
function readTickets(getPlugin) {
  const all = find(getPlugin)?.snapshot.all;
  if (!all) return null;
  const out = /* @__PURE__ */ new Map();
  for (const t of all) {
    if (typeof t?.id !== "string") continue;
    const id = t.id.toLowerCase();
    out.set(id, [...out.get(id) ?? [], t]);
  }
  return out;
}
function replyTo(getPlugin) {
  const queue = find(getPlugin);
  return typeof queue?.reply === "function" ? async (id, text) => await queue.reply(id, text) ?? null : null;
}

// src/comments.ts
var anchorAt = (file, line) => ({ key: file.key, path: file.path, removed: line.kind === "removed", n: line.n, line: line.text });
var sameLine = (a, b) => a.key === b.key && a.removed === b.removed && a.n === b.n && a.line === b.line;
function finder(lines) {
  const at = /* @__PURE__ */ new Map();
  lines.forEach((l, i) => void (l.kind !== "gap" && at.set(`${l.kind === "removed" ? "-" : "+"}${l.n}`, i)));
  return (a) => {
    const i = at.get(`${a.removed ? "-" : "+"}${a.n}`) ?? -1;
    const line = lines[i];
    return line && line.kind !== "gap" && line.text === a.line ? i : -1;
  };
}
var where = (a) => `${a.removed ? "removed line" : "line"} ${a.n}`;
var QUOTE = 300;
function code(text) {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((t) => t.length));
  const fence = "`".repeat(longest + 1);
  const pad = longest ? " " : "";
  return `${fence}${pad}${text}${pad}${fence}`;
}
function message(comments) {
  const sorted = [...comments].sort((a, b) => a.path === b.path ? a.n - b.n : a.path < b.path ? -1 : 1);
  const parts = sorted.map((c) => {
    const line = c.line.trim();
    const quoted = !line ? "(an empty line)" : code(line.length > QUOTE ? `${line.slice(0, QUOTE)}\u2026` : line);
    return `${code(c.path)}, ${where(c)}:
> ${quoted}

${c.text.trim()}`;
  });
  const what = comments.length === 1 ? "A comment" : `${comments.length} comments`;
  return [`${what} on the changes. A line may have moved since: go by the quoted line, not only by its number.`, ...parts].join("\n\n");
}
var isComment = (c) => !!c && ["id", "key", "path", "line", "text"].every((k) => typeof c[k] === "string") && typeof c.n === "number" && typeof c.removed === "boolean";
var CommentStore = class {
  constructor(disk, changed, failed) {
    this.disk = disk;
    this.changed = changed;
    this.failed = failed;
  }
  disk;
  changed;
  failed;
  all = /* @__PURE__ */ new Map();
  writing = Promise.resolve();
  async load() {
    for (const [path, list2] of Object.entries(await this.saved())) {
      const good = Array.isArray(list2) ? list2.filter(isComment) : [];
      if (good.length) this.all.set(path, good);
    }
  }
  of(path) {
    return this.all.get(path) ?? [];
  }
  /** Adds a comment, or changes the one with its id. */
  put(path, comment) {
    const list2 = this.of(path);
    this.set(path, list2.some((c) => c.id === comment.id) ? list2.map((c) => c.id === comment.id ? comment : c) : [...list2, comment]);
  }
  /** Takes these comments away, but not one whose text was changed since. */
  remove(path, gone) {
    this.set(path, this.of(path).filter((c) => !gone.some((g) => g.id === c.id && g.text === c.text)));
  }
  set(path, list2) {
    if (list2.length) this.all.set(path, list2);
    else this.all.delete(path);
    this.changed(path);
    this.writing = this.writing.then(async () => {
      const comments = await this.saved();
      const now = this.of(path);
      if (now.length) comments[path] = now;
      else delete comments[path];
      await this.disk.save({ comments });
    }).catch(this.failed);
  }
  async saved() {
    const comments = (await this.disk.load())?.comments;
    return comments && typeof comments === "object" && !Array.isArray(comments) ? { ...comments } : {};
  }
  /** Resolves when everything so far is on disk. */
  settled() {
    return this.writing;
  }
};

// src/view.ts
var import_obsidian3 = require("obsidian");
var import_helenite3 = require("helenite");
var import_fs4 = require("fs");
var import_path5 = require("path");

// ../worktrees/src/run.ts
var import_child_process = require("child_process");
var EXTRA_PATH = ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin", "/usr/sbin"];
function gitEnv(env) {
  const { GIT_DIR: _d, GIT_WORK_TREE: _w, GIT_INDEX_FILE: _i, GIT_COMMON_DIR: _c, GIT_OBJECT_DIRECTORY: _o, GIT_NAMESPACE: _n, GIT_PREFIX: _p, ...rest } = env;
  const PATH = [env.PATH, ...EXTRA_PATH].filter(Boolean).join(":");
  return { ...rest, PATH, LC_ALL: "C", GIT_OPTIONAL_LOCKS: "0", GIT_TERMINAL_PROMPT: "0" };
}
function runCommand(cmd, args, cwd, o = {}, env = process.env) {
  const all = cmd === "git" ? ["-c", "core.fsmonitor=false", "-c", "core.untrackedCache=false", ...args] : args;
  return new Promise((resolve) => {
    try {
      (0, import_child_process.execFile)(cmd, all, { cwd, timeout: o.timeout ?? 6e4, signal: o.signal, maxBuffer: 256 * 1024 * 1024, env: gitEnv(env) }, (err, stdout, stderr) => {
        const code2 = !err ? 0 : typeof err.code === "number" ? err.code : -1;
        resolve({ code: code2, stdout: String(stdout ?? ""), stderr: String(stderr || err?.message || "") });
      });
    } catch (e) {
      resolve({ code: -1, stdout: "", stderr: e instanceof Error ? e.message : String(e) });
    }
  });
}

// ../worktrees/src/sort.ts
var isClosed = (t) => t.status === "done" || t.status === "dropped";
var ticketId = (name) => /^([a-z][a-z0-9]*-\d+)-/.exec(name.toLowerCase())?.[1] ?? null;
function ticketsOf(name, tickets) {
  const id = ticketId(name);
  const found = id && tickets?.get(id) || [];
  return [...found].sort((a, b) => Number(isClosed(a)) - Number(isClosed(b)));
}

// src/changes.ts
var import_fs3 = require("fs");
var import_promises = require("fs/promises");
var import_os = require("os");
var import_path3 = require("path");

// ../worktrees/src/git.ts
var import_fs = require("fs");
var import_path = require("path");
async function listWorktrees(run, dir) {
  const r = await run("git", ["worktree", "list", "--porcelain", "-z"], dir);
  if (r.code !== 0) {
    if (/not a git repository/i.test(r.stderr)) return { noGit: true };
    return { error: /ENOENT/.test(r.stderr) ? '"git" was not found. Install git.' : r.stderr.trim() || "git failed." };
  }
  const out = [];
  for (const field of r.stdout.split("\0")) {
    const at = field.indexOf(" ");
    const [key, value] = at < 0 ? [field, ""] : [field.slice(0, at), field.slice(at + 1)];
    if (key === "worktree") out.push({ path: value, head: "" });
    const w = out[out.length - 1];
    if (!w) continue;
    if (key === "HEAD") w.head = value;
    if (key === "branch") w.branch = value.replace(/^refs\/heads\//, "");
    if (key === "locked") w.locked = value;
    if (key === "prunable") w.gone = true;
  }
  return { list: out };
}
async function commitOf(run, dir, ref) {
  const r = await run("git", ["rev-parse", "-q", "--verify", `${ref}^{commit}`], dir);
  return r.code === 0 ? r.stdout.trim() : null;
}
async function gitDir(run, dir) {
  const r = await run("git", ["rev-parse", "--absolute-git-dir"], dir);
  return r.code === 0 ? r.stdout.replace(/\n$/, "") : null;
}
async function lastActive(run, path) {
  const dir = await gitDir(run, path);
  for (const file of dir ? ["logs/HEAD", "HEAD"] : []) {
    try {
      return (0, import_fs.statSync)((0, import_path.join)(dir, file)).mtimeMs;
    } catch {
    }
  }
  return null;
}

// src/copies.ts
var import_fs2 = require("fs");
var import_path2 = require("path");
async function pool(items, width, job) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    for (let i = next++; i < items.length; i = next++) out[i] = await job(items[i]);
  };
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, worker));
  return out;
}
async function listCopies(run, root) {
  const listed = await listWorktrees(run, root);
  if (!("list" in listed)) return listed;
  const [main, ...rest] = listed.list;
  const there = rest.filter((w) => !w.gone && (0, import_fs2.existsSync)(w.path));
  const dated = await pool(there, 8, async (w) => ({ w, at: await lastActive(run, w.path) ?? 0 }));
  dated.sort((a, b) => b.at - a.at || a.w.path.localeCompare(b.w.path));
  const copy = (path, project) => ({ path, name: (0, import_path2.basename)(path), project });
  return { list: [...dated.map(({ w }) => copy(w.path, false)), ...main?.head ? [copy(main.path, true)] : []] };
}
function labels(copies, tickets) {
  const plain = copies.map((c) => {
    if (c.project) return "This project: not committed";
    const ticket = ticketsOf(c.name, tickets)[0];
    return ticket?.title ? `${ticket.id}: ${ticket.title}` : c.name;
  });
  return new Map(copies.map((c, i) => [c.path, plain.indexOf(plain[i]) !== plain.lastIndexOf(plain[i]) ? `${plain[i]} (${c.name})` : plain[i]]));
}

// src/lines.ts
var LONGEST = 2e3;
function clean(text) {
  const line = text.endsWith("\r") ? text.slice(0, -1) : text;
  return line.length > LONGEST ? `${line.slice(0, LONGEST)}\u2026 (${(line.length - LONGEST).toLocaleString("en")} more characters)` : line;
}
function split(text) {
  if (!text) return [];
  const lines = text.split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  return lines;
}
var whole = (text, kind) => split(text).map((l, i) => ({ kind, text: clean(l), n: i + 1 }));
var HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;
function parseDiff(out, total) {
  const lines = [];
  const gap = (count) => {
    if (count > 0) lines.push({ kind: "gap", count });
  };
  let next = 1;
  let before = 0;
  let after = 0;
  let was = 0;
  let is = 0;
  let hunks = 0;
  for (const line of out.split("\n")) {
    if (before > 0 || after > 0) {
      const sign = line[0];
      if (sign === "\\") continue;
      if (sign === "+") after--;
      else if (sign === "-") before--;
      else {
        before--;
        after--;
      }
      const text = clean(line.slice(1));
      if (sign === "-") lines.push({ kind: "removed", text, n: was++ });
      else {
        lines.push({ kind: sign === "+" ? "added" : "same", text, n: is++ });
        if (sign !== "+") was++;
      }
      continue;
    }
    const at = HUNK.exec(line);
    if (!at) {
      if (/^Binary files .* differ\r?$/.test(line)) return null;
      continue;
    }
    before = Number(at[2] ?? 1);
    after = Number(at[4] ?? 1);
    was = Number(at[1]);
    is = Number(at[3]);
    const start = Number(at[3]) + (after === 0 ? 1 : 0);
    gap(start - next);
    next = start + after;
    hunks++;
  }
  if (hunks) gap(total - next + 1);
  return lines;
}

// src/changes.ts
var MAIN = ["origin/main", "main", "origin/master", "master"];
var LARGEST = 20 * 1024 * 1024;
var TOO_LARGE = "This file is too large to show.";
var DIFF = ["diff", "--no-ext-diff", "--no-textconv", "--no-color", "-M"];
var REPOSITORY = "160000";
function said(r) {
  if (r.code === 0) return r.stdout;
  throw new Error(/maxBuffer/.test(r.stderr) ? TOO_LARGE : r.stderr.trim() || "git failed.");
}
async function baseOf(run, copy) {
  const { path } = copy;
  const head = await commitOf(run, path, "HEAD");
  if (!head) return { base: said(await run("git", ["hash-object", "-t", "tree", import_os.devNull], path)).trim(), commits: null };
  if (!copy.project) {
    for (const name of MAIN) {
      if (!await commitOf(run, path, name)) continue;
      const left = await run("git", ["merge-base", name, "HEAD"], path);
      if (left.code !== 0) break;
      const base = left.stdout.trim();
      return { base, commits: Number(said(await run("git", ["rev-list", "--count", `${base}..HEAD`], path)).trim()) || 0 };
    }
  }
  return { base: head, commits: null };
}
function parseList(out) {
  const files = /* @__PURE__ */ new Map();
  const fields = out.split("\0");
  for (let i = 0; i < fields.length; i++) {
    const field = fields[i];
    const raw = /^:(\d+) (\d+) \S+ \S+ ([A-Z])\d*$/.exec(field);
    if (raw) {
      const [, was, is, letter] = raw;
      const from = letter === "R" ? fields[++i] : void 0;
      const path = fields[++i];
      if (letter === "U" && files.has(path)) continue;
      const kind = letter === "A" ? "new" : letter === "D" ? "deleted" : letter === "R" ? "renamed" : "changed";
      files.set(path, { key: path, path, kind, added: 0, removed: 0, ...from ? { from } : {}, ...was === REPOSITORY || is === REPOSITORY ? { closed: "Another repository" } : {} });
      continue;
    }
    const counts2 = /^(\d+|-)\t(\d+|-)\t([\s\S]*)$/.exec(field);
    if (!counts2) continue;
    if (!counts2[3]) i += 2;
    const file = files.get(counts2[3] || fields[i]);
    if (!file) continue;
    if (counts2[1] === "-") file.closed ??= "Not text";
    else {
      file.added = Math.max(file.added, Number(counts2[1]));
      file.removed = Math.max(file.removed, Number(counts2[2]));
    }
  }
  return [...files.values()];
}
var isBinary = (b) => b.subarray(0, 8e3).includes(0);
async function countLines(path) {
  const info = await (0, import_promises.lstat)(path);
  if (info.isSymbolicLink()) return 1;
  if (!info.isFile()) return null;
  const file = await (0, import_promises.open)(path, import_fs3.constants.O_RDONLY);
  try {
    const part = Buffer.allocUnsafe(Math.min(info.size + 1, 256 * 1024));
    let lines = 0;
    let last = 10;
    for (let first = true; ; first = false) {
      const { bytesRead } = await file.read(part, 0, part.length, null);
      if (!bytesRead) return last === 10 ? lines : lines + 1;
      const read = part.subarray(0, bytesRead);
      if (first && isBinary(read)) return null;
      for (let at = read.indexOf(10); at >= 0; at = read.indexOf(10, at + 1)) lines++;
      last = read[bytesRead - 1];
    }
  } finally {
    await file.close();
  }
}
async function untracked(run, copy, others) {
  const out = said(await run("git", ["ls-files", "--others", "--exclude-standard", "-z"], copy.path));
  const paths = out.split("\0").filter(Boolean);
  const files = await pool(paths, 16, async (path) => {
    const file = { key: path, path, kind: "new", added: 0, removed: 0, untracked: true };
    if (path.endsWith("/")) return others.has((0, import_path3.join)(copy.path, path).replace(/[\\/]$/, "")) ? null : { ...file, path: path.slice(0, -1), closed: "Another repository" };
    try {
      const lines = await countLines((0, import_path3.join)(copy.path, path));
      return lines === null ? { ...file, closed: "Not text" } : { ...file, added: lines };
    } catch (e) {
      return e.code === "ENOENT" ? null : file;
    }
  });
  return files.filter((f) => f !== null);
}
async function changedSince(run, copy, since) {
  return parseList(said(await run("git", [...DIFF, "--raw", "-z", since, "--"], copy.path)));
}
async function readChanges(run, copy, copies) {
  const { base, commits } = await baseOf(run, copy);
  const [listed, fresh] = await Promise.all([
    run("git", [...DIFF, "--raw", "--numstat", "-z", base, "--"], copy.path).then((r) => parseList(said(r))),
    untracked(run, copy, new Set(copies.map((c) => c.path)))
  ]);
  const known = new Set(listed.map((f) => f.key));
  const files = [...listed, ...fresh.map((f) => known.has(f.key) ? { ...f, key: `${f.key}\0new` } : f)].sort((a, b) => a.key < b.key ? -1 : 1);
  const sum = (of) => files.reduce((n, f) => n + f[of], 0);
  return { base, files, commits, added: sum("added"), removed: sum("removed") };
}
async function onDisk(path) {
  const info = await (0, import_promises.lstat)(path);
  if (info.isSymbolicLink()) return Buffer.from(await (0, import_promises.readlink)(path));
  if (info.size > LARGEST) throw new Error(TOO_LARGE);
  return (0, import_promises.readFile)(path);
}
async function readLines(run, copy, base, file) {
  const before = `${base}:${file.from ?? file.path}`;
  if (file.kind === "deleted") {
    const text2 = said(await run("git", ["cat-file", "blob", before], copy.path));
    return text2.slice(0, 8e3).includes("\0") ? null : whole(text2, "removed");
  }
  const now = await onDisk((0, import_path3.join)(copy.path, file.path)).catch((e) => {
    throw e.code === "ENOENT" ? new Error("This file is no longer there.") : e;
  });
  if (isBinary(now)) return null;
  const text = now.toString("utf8");
  if (file.kind === "new") return whole(text, "added");
  const out = said(await run("git", ["--literal-pathspecs", ...DIFF, "-U3", before, "--", file.path], copy.path));
  return parseDiff(out, split(text).length);
}

// src/shared.ts
var NOTHING = { files: {}, unread: [] };
var openTicket = (copy, tickets) => {
  const ticket = copy.project ? void 0 : ticketsOf(copy.name, tickets)[0];
  return ticket && !isClosed(ticket) ? ticket : void 0;
};
function othersOf(copy, copies, tickets) {
  const own = copy.project ? void 0 : ticketsOf(copy.name, tickets)[0]?.id;
  return copies.filter((c) => {
    if (c.path === copy.path) return false;
    const ticket = openTicket(c, tickets);
    return c.project || !!ticket && ticket.id !== own;
  });
}
var names = (f) => f.from ? [f.path, f.from] : [f.path];
async function sinceParting(run, copy, changes, parted) {
  const since = changes.base === parted ? changes.files : [...await changedSince(run, copy, parted), ...changes.files.filter((f) => f.untracked)];
  const by = /* @__PURE__ */ new Map();
  for (const f of since) for (const n of names(f)) by.set(n, /* @__PURE__ */ new Set([...by.get(n) ?? [], ...names(f)]));
  return changes.files.flatMap((f) => by.has(f.path) ? [{ key: f.key, names: [.../* @__PURE__ */ new Set([f.path, ...by.get(f.path)])] }] : []);
}
async function meet(run, copy, mine, head, other, copies) {
  const [theirs, there] = await Promise.all([readChanges(run, other, copies), commitOf(run, other.path, "HEAD")]);
  const found = /* @__PURE__ */ new Map();
  if (!theirs.files.length) return found;
  const base = await run("git", ["merge-base", head, there ?? ""], copy.path);
  if (base.code !== 0) throw new Error(base.stderr.trim() || "The two have no commit in common.");
  const parted = base.stdout.trim();
  const [a, b] = await Promise.all([sinceParting(run, copy, mine, parted), sinceParting(run, other, theirs, parted)]);
  const by = /* @__PURE__ */ new Map();
  for (const pick of [(f) => f.names.slice(1), (f) => f.names.slice(0, 1)]) for (const f of b) for (const n of pick(f)) by.set(n, f.key);
  for (const f of a) {
    const hit = f.names.find((n) => by.has(n));
    if (hit !== void 0) found.set(f.key, by.get(hit));
  }
  return found;
}
async function readShared(run, copy, changes, others, copies, signal) {
  if (!changes.files.length || !others.length) return NOTHING;
  const head = await commitOf(run, copy.path, "HEAD").catch(() => null);
  const met = await pool(others, 4, async (other) => {
    if (!head || signal?.aborted) return null;
    return meet(run, copy, changes, head, other, copies).catch(() => null);
  });
  const files = {};
  met.forEach((found, i) => {
    for (const [key, there] of found ?? []) (files[key] ??= []).push({ copy: others[i].path, key: there });
  });
  return { files, unread: others.filter((_, i) => !met[i]).map((c) => c.path) };
}
var inOrder = (files, shared) => [...files.filter((f) => shared.files[f.key]), ...files.filter((f) => !shared.files[f.key])];
function list(paths, copies, tickets) {
  const there = copies.filter((c) => paths.has(c.path));
  const ids = [...new Set(there.filter((c) => !c.project).map((c) => openTicket(c, tickets)?.id ?? c.name))];
  const parts = there.some((c) => c.project) ? [...ids, "in this project"] : [...ids];
  const last = parts.pop() ?? "";
  const text = parts.length ? `${parts.join(", ")} and ${last}` : last;
  return ids.length ? `in ${text}` : text;
}
function summary(shared, copies, tickets) {
  const n = Object.keys(shared.files).length;
  const paths = new Set(Object.values(shared.files).flatMap((places) => places.map((p) => p.copy)));
  const out = shared.unread.length;
  return [
    n && `${n.toLocaleString("en")} ${n === 1 ? "file is" : "files are"} also changed ${list(paths, copies, tickets)}`,
    out && `${out.toLocaleString("en")} ${out === 1 ? "copy" : "copies"} could not be checked`
  ].filter(Boolean).join(". ");
}
function tooltip(places, copies, tickets) {
  const only = places.length === 1 && copies.find((c) => c.path === places[0].copy);
  if (only) return only.project ? "Also changed in this project, not committed" : `Also changed in ${labels(copies, tickets).get(only.path)}`;
  return `Also changed ${list(new Set(places.map((p) => p.copy)), copies, tickets)}`;
}

// src/check.ts
var runUntil = (signal) => (cmd, args, cwd, o) => runCommand(cmd, args, cwd, { ...o, signal });
var Check = class {
  constructor(tickets) {
    this.tickets = tickets;
  }
  tickets;
  under = null;
  /** The copies the last one compared with. */
  last = "";
  others = (copy, copies) => othersOf(copy, copies, this.tickets());
  /** Whether other copies count now than in the last check: a ticket was finished, or the tickets were not known yet. */
  stale(copy, copies) {
    return this.others(copy, copies).map((c) => c.path).join("\n") !== this.last;
  }
  /** Never rejects; null when it was stopped or another one took its place. */
  async start(copy, changes, copies) {
    this.stop();
    const { signal } = this.under = new AbortController();
    const others = this.others(copy, copies);
    this.last = others.map((c) => c.path).join("\n");
    const shared = await readShared(runUntil(signal), copy, changes, others, copies, signal).catch(() => NOTHING);
    return signal.aborted ? null : shared;
  }
  stop() {
    this.under?.abort();
  }
};

// src/elsewhere.ts
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");
var import_path4 = require("path");
var ICON = "git-compare";
function drawSummary(parent, text, unread) {
  const line = parent.createDiv({ cls: "changes-also" });
  (0, import_obsidian.setIcon)(line.createSpan({ attr: { "aria-hidden": "true" } }), ICON);
  line.createSpan({ text });
  if (unread.length) (0, import_obsidian.setTooltip)(line, `Could not be checked: ${unread.join(", ")}`);
}
function drawPlaces(head, key, places, copies, tickets, go) {
  const label = tooltip(places, copies, tickets);
  const button = import_helenite.ui.button(head, {
    variant: "icon",
    icon: ICON,
    label,
    onClick: () => {
      if (places.length === 1) return go(places[0]);
      const names2 = labels(copies, tickets);
      const { left, bottom } = button.el.getBoundingClientRect();
      const items = places.map((p) => {
        const name = names2.get(p.copy) ?? (0, import_path4.basename)(p.copy);
        return { title: name, tooltip: name, onClick: () => go(p) };
      });
      import_helenite.ui.menu(items, { x: left, y: bottom }, { doc: head.ownerDocument });
    }
  });
  button.el.addClass("changes-elsewhere");
  button.el.dataset.noteFocus = `also:${key}`;
  (0, import_obsidian.setTooltip)(button.el, label);
}

// src/notes.ts
var import_obsidian2 = require("obsidian");
var import_helenite2 = require("helenite");
var FOCUS = "[data-note-focus]";
var upper = (text) => text[0].toUpperCase() + text.slice(1);
var nameOf = (a) => `${a.removed ? "-" : "+"}${a.n}`;
function keepFocus(root, draw) {
  const had = root.ownerDocument.activeElement?.closest(FOCUS);
  const id = had && root.contains(had) ? had.dataset.noteFocus : null;
  const box = had instanceof HTMLTextAreaElement ? { from: had.selectionStart, to: had.selectionEnd, top: had.scrollTop } : null;
  draw();
  if (!id || had.isConnected) return !!id;
  const now = root.querySelector(`[data-note-focus="${CSS.escape(id)}"]`);
  now?.focus({ preventScroll: true });
  if (box && now instanceof HTMLTextAreaElement) {
    now.setSelectionRange(box.from, box.to);
    now.scrollTop = box.top;
  }
  return !!now;
}
var FileNotes = class {
  /** `top` is where comments go that have lost their line. `emptied` is called when a draw leaves nothing to show. */
  constructor(host, file, lines, top, emptied) {
    this.host = host;
    this.file = file;
    this.lines = lines;
    this.top = top;
    this.emptied = emptied;
    this.find = finder(lines);
  }
  host;
  file;
  lines;
  top;
  emptied;
  places = /* @__PURE__ */ new Map();
  /** The lines that have something under them now. */
  filled = /* @__PURE__ */ new Set();
  find;
  items() {
    const { host, file } = this;
    const comments = host.comments().filter((c) => c.key === file.key);
    const open2 = host.drafts.filter((d) => d.open && d.key === file.key);
    const edits = (d) => comments.some((c) => c.id === d.edits);
    return [
      ...comments.map((comment) => ({ anchor: comment, comment, draft: open2.find((d) => d.edits === comment.id) })),
      ...open2.filter((d) => !edits(d)).map((draft) => ({ anchor: draft, draft }))
    ];
  }
  /** How many of the lines must be drawn for every comment to show. */
  reach() {
    return Math.max(0, ...this.items().map((i) => this.find(i.anchor) + 1));
  }
  options() {
    return {
      ...this.host.can ? { lineAction: { icon: "message-square-plus", label: "Comment on this line", onClick: (at) => this.toggle(at) } } : {},
      onLine: (at) => {
        this.places.set(at.index, at);
        const line = this.lines[at.index];
        if (at.action && line.kind !== "gap") {
          at.action.dataset.noteFocus = `line:${this.file.key}:${nameOf(anchorAt(this.file, line))}`;
          (0, import_obsidian2.setTooltip)(at.action, "Comment on this line");
        }
        this.fill(at, this.items().filter((i) => this.find(i.anchor) === at.index));
      }
    };
  }
  draw() {
    const by = /* @__PURE__ */ new Map();
    const items = this.items();
    for (const item of items) {
      const i = this.find(item.anchor);
      by.set(i, [...by.get(i) ?? [], item]);
    }
    for (const [i, at] of this.places) if (by.has(i) || this.filled.has(i)) this.fill(at, by.get(i) ?? []);
    this.top.replaceChildren();
    for (const item of by.get(-1) ?? []) {
      const lost = this.top.createDiv({ cls: "changes-lost" });
      lost.createDiv({ cls: "changes-note", text: `${upper(where(item.anchor))} is not the same any more. It was:` });
      lost.createDiv({ cls: "changes-code changes-was", text: item.anchor.line.trim() || "(an empty line)" });
      this.drawItem(lost, item);
    }
    if (!items.length) this.emptied?.();
  }
  fill(at, items) {
    if (items.length || this.filled.has(at.index)) {
      const under = at.under();
      under.replaceChildren();
      for (const item of items) this.drawItem(under, item);
    }
    if (items.length) this.filled.add(at.index);
    else this.filled.delete(at.index);
    at.setPicked(items.some((i) => i.draft));
  }
  drawItem(parent, { anchor, comment, draft }) {
    if (draft) return this.drawBox(parent, draft, comment);
    if (!comment) return;
    const el = parent.createDiv({ cls: "changes-comment" });
    import_helenite2.ui.threadText(el.createDiv({ cls: "changes-comment-text" }), comment.text);
    const button = (icon, label, onClick) => {
      const b = import_helenite2.ui.button(el, { variant: "icon", icon, label, onClick });
      b.el.dataset.noteFocus = `${label}:${comment.id}`;
      (0, import_obsidian2.setTooltip)(b.el, label);
    };
    if (this.host.can) button("pencil", "Edit", () => this.open({ ...anchor, edits: comment.id, text: comment.text, open: true }));
    button("x", "Remove", () => {
      this.host.remove(comment);
      this.focusLine(anchor);
    });
  }
  drawBox(parent, draft, comment) {
    const box = import_helenite2.ui.composer(parent, {
      placeholder: `Comment on ${where(draft)}`,
      submitLabel: comment ? "Save" : "Add comment",
      submitIcon: comment ? "check" : "plus",
      onSubmit: (text) => {
        this.drop(draft);
        const { key, path, removed, n, line } = draft;
        this.host.put({ key, path, removed, n, line, id: comment?.id ?? crypto.randomUUID(), text: text.trim() });
        this.focusLine(draft);
      }
    });
    box.input.value = draft.text;
    box.input.dataset.noteFocus = this.boxId(draft);
    box.input.addEventListener("input", () => draft.text = box.input.value);
    box.input.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || e.isComposing) return;
      e.preventDefault();
      e.stopPropagation();
      if (comment || !draft.text.trim()) this.drop(draft);
      draft.open = false;
      this.draw();
      this.focusLine(draft);
    });
  }
  boxId = (d) => `box:${d.key}:${d.edits ?? nameOf(d)}:${d.line}`;
  toggle(at) {
    const line = this.lines[at.index];
    if (line.kind === "gap") return;
    const anchor = anchorAt(this.file, line);
    const had = this.host.drafts.find((d) => !d.edits && sameLine(d, anchor));
    if (!had?.open) return this.open(had ?? { ...anchor, text: "", open: true });
    had.open = false;
    this.draw();
  }
  open(draft) {
    const { drafts } = this.host;
    for (const d of drafts) if (!d.edits && !d.text.trim()) d.open = false;
    if (!drafts.includes(draft)) drafts.push(draft);
    draft.open = true;
    this.host.redraw();
    const box = this.root()?.querySelector(`[data-note-focus="${CSS.escape(this.boxId(draft))}"]`);
    box?.focus();
    box?.setSelectionRange(box.value.length, box.value.length);
  }
  drop(draft) {
    const i = this.host.drafts.indexOf(draft);
    if (i >= 0) this.host.drafts.splice(i, 1);
  }
  root = () => this.top.parentElement;
  /** What had the focus is gone: the line's button takes it. */
  focusLine(anchor) {
    this.places.get(this.find(anchor))?.action?.focus({ preventScroll: true });
  }
};

// src/view.ts
var VIEW_TYPE = "changes";
var FILES = 200;
var WAIT = 300;
function same(a, b) {
  const lines = (f) => JSON.stringify([...f.lines].sort(([x], [y]) => x < y ? -1 : 1));
  return a.copy.path === b.copy.path && JSON.stringify([a.changes, a.shared]) === JSON.stringify([b.changes, b.shared]) && lines(a) === lines(b);
}
var ICON2 = {
  new: { icon: "file-plus", label: "New" },
  changed: { icon: "file-pen", label: "Changed" },
  deleted: { icon: "file-minus", label: "Deleted" },
  renamed: { icon: "file-symlink", label: "Renamed" }
};
var many = (n, one) => `${n.toLocaleString("en")} ${one}${n === 1 ? "" : "s"}`;
var counts = (added, removed) => [added && `+${added.toLocaleString("en")}`, removed && `\u2212${removed.toLocaleString("en")}`].filter(Boolean).join(" ");
var words = (e) => e instanceof Error ? e.message : String(e);
var ChangesView = class extends import_obsidian3.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
  }
  host;
  /** The folder of the picked copy; until one is picked, the first of the list once that is read. */
  copy = "";
  /** The key of a file to open and scroll to once the files are drawn. */
  goal = "";
  copies = [];
  shown = { is: "loading" };
  kept = /* @__PURE__ */ new Map();
  topEl = null;
  bodyEl = null;
  topDrawn = "";
  /** The boxes that were opened, by worktree. */
  drafts = /* @__PURE__ */ new Map();
  /** The comments of each file that is drawn open, by its key. */
  notes = /* @__PURE__ */ new Map();
  /** The ticket the files are drawn for, so their comment buttons come and go with it. */
  drawnFor = "";
  /** Ends the reading under way. */
  reading = null;
  /** Looks for who else changes the files. It can go on after the reading. */
  check = new Check(() => this.host.tickets());
  /** The check of the last reading, when the files did not wait for it. */
  late = null;
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "Changes";
  }
  getIcon() {
    return "file-diff";
  }
  getState() {
    return { ...this.copy ? { copy: this.copy } : {}, ...this.goal ? { file: this.goal } : {} };
  }
  async setState(state, result) {
    const copy = typeof state?.copy === "string" ? state.copy : "";
    const goal = typeof state?.file === "string" ? state.file : "";
    if (copy && (copy !== this.copy || goal)) {
      this.goal = goal;
      if (copy !== this.copy) {
        this.keepScroll();
        this.copy = copy;
        this.shown = { is: "loading" };
        this.draw();
      }
      this.readAgain();
    }
    result.history = true;
    await super.setState(state, result);
  }
  async onOpen() {
    this.contentEl.empty();
    this.contentEl.addClass("changes-view");
    this.topEl = this.contentEl.createDiv({ cls: "changes-top" });
    this.bodyEl = this.contentEl.createDiv({ cls: "changes-body" });
    this.topDrawn = "";
    this.draw();
    this.readAgain();
  }
  async onClose() {
    this.reading?.abort();
    this.check.stop();
    this.reading = null;
    this.topEl = this.bodyEl = null;
  }
  ticketsChanged() {
    this.checkAgain();
    if (this.shown.is !== "files" || (this.ticket()?.id ?? "") === this.drawnFor) return this.drawTop();
    this.keepScroll();
    this.draw();
  }
  commentsChanged(path) {
    if (this.shown.is !== "files" || this.shown.copy.path !== path || !this.bodyEl) return;
    keepFocus(this.bodyEl, () => this.drawNotes());
    this.drawTop();
  }
  drawNotes() {
    for (const notes of [...this.notes.values()]) notes.draw();
  }
  /** The ticket comments on the copy on show go to, or null: the project itself, no open ticket, or no work queue. */
  ticket() {
    if (this.shown.is !== "files" || this.shown.copy.project || !this.host.canReply()) return null;
    const ticket = ticketsOf(this.shown.copy.name, this.host.tickets())[0];
    return ticket && !isClosed(ticket) ? ticket : null;
  }
  async send(path, ticket) {
    const { host } = this;
    const sent = host.comments.of(path);
    if (!sent.length || host.sending.has(path)) return;
    host.sending.add(path);
    host.commentsChanged(path);
    try {
      const note = await host.reply(ticket, message(sent));
      host.comments.remove(path, sent);
      if (note) import_helenite3.ui.notice(note, { timeoutMs: 15e3 });
      else import_helenite3.ui.notice(`${many(sent.length, "comment")} sent to ${ticket}.`, { kind: "success" });
    } catch (e) {
      import_helenite3.ui.notice(`Could not send the comments, so they are still here. ${words(e)}`, { kind: "error", timeoutMs: 15e3 });
    } finally {
      host.sending.delete(path);
      host.commentsChanged(path);
    }
  }
  keptOf(path) {
    return this.kept.get(path);
  }
  keepScroll() {
    const kept = this.shown.is === "files" && this.keptOf(this.shown.copy.path);
    if (kept && this.bodyEl) kept.scroll = this.bodyEl.scrollTop;
  }
  /** Reads everything again. What is on show stays until the new reading is complete. */
  readAgain() {
    this.reading?.abort();
    this.check.stop();
    const mine = this.reading = new AbortController();
    const run = runUntil(mine.signal);
    this.drawTop();
    this.app.workspace.onLayoutReady(async () => {
      if (mine.signal.aborted) return;
      const next = await this.read(run).catch((e) => this.copy && !(0, import_fs4.existsSync)(this.copy) ? { is: "gone" } : { is: "error", error: words(e) });
      if (mine.signal.aborted) return;
      this.reading = null;
      this.keepScroll();
      if (!this.goal && next.is === "files" && this.shown.is === "files" && same(this.shown, next)) this.drawTop();
      else {
        this.hold(() => {
          this.shown = next;
          this.draw();
        });
      }
      void this.late?.then((shared) => this.mark(shared));
      this.checkAgain();
    });
  }
  /** Checks again when tickets were finished, started or read since the last check. */
  checkAgain() {
    const { shown } = this;
    if (this.reading || shown.is !== "files" || !this.check.stale(shown.copy, this.copies)) return;
    void this.check.start(shown.copy, shown.changes, this.copies).then((shared) => this.mark(shared));
  }
  /** Marks the files that are on show already. */
  mark(shared) {
    const { shown } = this;
    if (!shared || shown.is !== "files" || JSON.stringify(shown.shared) === JSON.stringify(shared)) return;
    this.keepScroll();
    this.hold(() => {
      shown.shared = shared;
      this.draw();
    });
  }
  /** Runs `draw`, and keeps the files in sight where they are when others come before them. Not when nothing was scrolled, or a file was asked for. */
  hold(draw) {
    const body = this.bodyEl;
    const top = () => body.getBoundingClientRect().top;
    const marked = (key) => this.shown.is === "files" && !!this.shown.shared.files[key];
    const rows = body && body.scrollTop > 0 && !this.goal ? Array.from(body.querySelectorAll("[data-file]")).filter((el) => el.getBoundingClientRect().bottom > top()) : [];
    const was = rows.map((el) => ({ key: el.dataset.file, at: el.getBoundingClientRect().top - top(), marked: marked(el.dataset.file) }));
    draw();
    const still = was.find((r) => r.marked === marked(r.key) && this.fileEl(r.key));
    if (still) body.scrollTop += this.fileEl(still.key).getBoundingClientRect().top - top() - still.at;
  }
  fileEl = (key) => this.bodyEl?.querySelector(`[data-file="${CSS.escape(key)}"]`) ?? null;
  async read(run) {
    const listed = await listCopies(run, this.host.root());
    if ("noGit" in listed) return { is: "no-git" };
    if ("error" in listed) return { is: "error", error: listed.error };
    this.copies = listed.list;
    if (!this.copy) this.copy = listed.list[0]?.path ?? "";
    if (!this.copy) return { is: "none" };
    const copy = listed.list.find((c) => c.path === this.copy);
    if (!copy) return { is: "gone" };
    const changes = await readChanges(run, copy, listed.list);
    const check = this.check.start(copy, changes, this.copies);
    const before = this.shown.is === "files" && this.shown.copy.path === copy.path ? this.shown.shared : NOTHING;
    const found = await Promise.race([check, new Promise((done) => setTimeout(done, WAIT, null))]);
    this.late = found ? null : check;
    const shared = found ?? before;
    const first = inOrder(changes.files, shared).find((f) => !f.closed);
    const goal = changes.files.find((f) => f.key === this.goal);
    if (!this.kept.has(copy.path) && (goal ?? first)) {
      const noted = this.host.comments.of(copy.path).map((c) => c.key);
      this.kept.set(copy.path, { open: /* @__PURE__ */ new Set([(goal ?? first).key, ...noted]), scroll: 0, limit: FILES });
    } else if (goal) this.keptOf(copy.path)?.open.add(goal.key);
    const lines = /* @__PURE__ */ new Map();
    const isOpen = (key) => !!this.keptOf(copy.path)?.open.has(key);
    for (; ; ) {
      const missing = changes.files.filter((f) => !f.closed && isOpen(f.key) && !lines.has(f.key));
      if (!missing.length) break;
      await pool(missing, 8, async (f) => {
        lines.set(f.key, await readLines(run, copy, changes.base, f).catch(words));
      });
    }
    for (const key of lines.keys()) if (!isOpen(key)) lines.delete(key);
    return { is: "files", copy, changes, lines, shared };
  }
  draw() {
    const body = this.bodyEl;
    if (!body) return;
    this.drawTop();
    const { shown } = this;
    const focused = body.ownerDocument.activeElement?.closest("[data-file]")?.dataset.file;
    const drawn = new Map(Array.from(body.querySelectorAll("[data-file]")).map((el) => [el.dataset.file, el.querySelectorAll(".hel-diff-line, .hel-diff-gap").length]));
    this.drawnFor = this.ticket()?.id ?? "";
    const back = keepFocus(body, () => this.drawBody(body, drawn));
    if (focused && !back) body.querySelector(`[data-file="${CSS.escape(focused)}"] .hel-card-head`)?.focus({ preventScroll: true });
    if (shown.is === "loading" || !this.goal) return;
    const goal = this.fileEl(this.goal);
    this.goal = "";
    if (!goal) return;
    body.scrollTop += goal.getBoundingClientRect().top - body.getBoundingClientRect().top;
    goal.querySelector(".hel-card-head")?.focus({ preventScroll: true });
  }
  drawBody(body, drawn) {
    const { shown } = this;
    body.empty();
    this.notes.clear();
    if (shown.is === "files") this.drawLost(body, shown);
    if (shown.is === "loading") import_helenite3.ui.loadingState(body, "Reading the changes\u2026");
    else if (shown.is === "no-git") import_helenite3.ui.emptyState(body, "This project is not in a git repository.");
    else if (shown.is === "none") import_helenite3.ui.emptyState(body, "This repository has no files checked out.");
    else if (shown.is === "gone") import_helenite3.ui.emptyState(body, this.copies.length ? "This worktree is no longer there. Pick another one above." : "This worktree is no longer there.");
    else if (shown.is === "error") import_helenite3.ui.errorState(body, `Could not read the changes. ${shown.error}`, () => this.readAgain());
    else if (shown.is === "files" && !shown.changes.files.length) import_helenite3.ui.emptyState(body, "No changes yet.");
    else if (shown.is === "files") {
      this.drawFiles(body, 0, drawn);
      body.scrollTop = this.keptOf(shown.copy.path)?.scroll ?? 0;
    }
  }
  notesHost(path) {
    const { host } = this;
    if (!this.drafts.has(path)) this.drafts.set(path, []);
    return {
      comments: () => host.comments.of(path),
      drafts: this.drafts.get(path),
      can: !!this.drawnFor,
      put: (c) => host.comments.put(path, c),
      remove: (c) => host.comments.remove(path, [c]),
      redraw: () => this.drawNotes()
    };
  }
  /** The comments on files that are not among the changes any more, or have no lines now: each under its file's path. */
  drawLost(body, { copy, changes }) {
    const there = new Set(changes.files.filter((f) => !f.closed).map((f) => f.key));
    const host = this.notesHost(copy.path);
    const lost = new Map([...host.comments(), ...host.drafts.filter((d) => d.open)].filter((a) => !there.has(a.key)).map((a) => [a.key, a.path]));
    for (const [key, path] of lost) {
      const card = import_helenite3.ui.card(body, { compact: true, title: path });
      card.el.addClass("changes-gone");
      const notes = new FileNotes(host, { key, path }, [], card.body.createDiv({ cls: "changes-top-notes" }), () => {
        card.el.remove();
        this.notes.delete(key);
      });
      this.notes.set(key, notes);
      notes.draw();
    }
  }
  drawTop() {
    const top = this.topEl;
    if (!top) return;
    const { shown, copies, copy } = this;
    const git = shown.is !== "no-git";
    const names2 = labels(git ? copies : [], this.host.tickets());
    if (git && copy && !names2.has(copy)) names2.set(copy, (0, import_path5.basename)(copy));
    const busy = !!this.reading;
    const ticket = this.ticket();
    const unsent = ticket ? this.host.comments.of(copy).length : 0;
    const sending = this.host.sending.has(copy);
    const also = shown.is === "files" ? summary(shown.shared, copies, this.host.tickets()) : "";
    const drawn = JSON.stringify([shown.is, also, [...names2], copy, busy, unsent, sending, ticket?.id, shown.is === "files" && [shown.changes.files.length, shown.changes.added, shown.changes.removed, shown.changes.commits]]);
    if (drawn === this.topDrawn) return;
    this.topDrawn = drawn;
    const focused = top.ownerDocument.activeElement?.closest("[data-changes-focus]")?.dataset.changesFocus;
    top.empty();
    const bar = top.createDiv({ cls: "changes-bar" });
    if (names2.size) {
      const pick = import_helenite3.ui.dropdown(bar, {
        options: [...names2].map(([value, text]) => ({ value, text })),
        value: copy,
        label: "Copy of the project",
        compact: true,
        onChange: (path) => void this.leaf.setViewState({ type: VIEW_TYPE, active: true, state: { copy: path } })
      });
      pick.el.dataset.changesFocus = "copy";
      (0, import_obsidian3.setTooltip)(pick.el, names2.get(copy) ?? "");
    }
    const again = import_helenite3.ui.button(bar, { variant: "icon", icon: "refresh-cw", label: "Read again", disabled: busy, onClick: () => this.readAgain() });
    again.el.addClass("changes-again");
    again.el.dataset.changesFocus = "again";
    if (ticket && unsent) {
      const label = `Send ${many(unsent, "comment")} to ${ticket.id}`;
      const send = import_helenite3.ui.button(bar, { variant: "primary", icon: "send", text: unsent.toLocaleString("en"), label, onClick: () => void this.send(copy, ticket.id) });
      send.el.addClass("changes-send");
      send.el.dataset.changesFocus = "send";
      (0, import_obsidian3.setTooltip)(send.el, label);
      send.setBusy(sending);
    }
    if (shown.is === "files" && shown.changes.files.length) {
      const { files, added, removed, commits } = shown.changes;
      const sum = top.createDiv({ cls: "changes-sum" });
      const own = !shown.copy.project && commits === null ? "not committed" : commits ? many(commits, "commit") : "";
      for (const text of [many(files.length, "file"), counts(added, removed), own]) if (text) sum.createSpan({ text });
    }
    if (also && shown.is === "files") drawSummary(top, also, shown.shared.unread.map((p) => names2.get(p) ?? (0, import_path5.basename)(p)));
    if (focused) (top.querySelector(`[data-changes-focus="${focused}"]`) ?? again.el).focus({ preventScroll: true });
  }
  drawFiles(body, from, drawn) {
    if (this.shown.is !== "files") return;
    const { copy, changes, shared } = this.shown;
    const kept = this.keptOf(copy.path);
    const files = inOrder(changes.files, shared);
    const to = Math.max(kept?.limit ?? FILES, files.findLastIndex((f) => f.key === this.goal || kept?.open.has(f.key)) + 1);
    for (const file of files.slice(from, to)) this.drawFile(body, file, drawn.get(file.key) ?? 0);
    const left = files.length - to;
    if (left <= 0) return;
    const more = import_helenite3.ui.button(body, {
      text: `Show ${many(Math.min(FILES, left), "more file")}`,
      icon: "chevron-down",
      onClick: () => {
        more.el.remove();
        if (kept) kept.limit = to + FILES;
        this.drawFiles(body, to, /* @__PURE__ */ new Map());
        body.querySelectorAll("[data-file] > .hel-card-head")[to]?.focus({ preventScroll: true });
      }
    });
    more.el.addClass("changes-more");
  }
  drawFile(body, file, drawn) {
    if (this.shown.is !== "files") return;
    const { shown } = this;
    const lines = shown.lines.get(file.key);
    const card = import_helenite3.ui.disclosure(body, {
      title: file.path,
      compact: true,
      summary: file.closed ?? counts(file.added, file.removed),
      open: lines !== void 0,
      onToggle: (open2) => void (file.closed || toggle(open2))
    });
    card.el.dataset.file = file.key;
    const { icon, label } = ICON2[file.kind];
    const says = file.from ? `Renamed from ${file.from}` : label;
    const sign = card.lead.createSpan({ attr: { role: "img", "aria-label": says } });
    (0, import_obsidian3.setIcon)(sign, icon);
    (0, import_obsidian3.setTooltip)(sign, says);
    const places = shown.shared.files[file.key];
    if (places) drawPlaces(card.head, file.key, places, this.copies, this.host.tickets(), ({ copy, key }) => void this.leaf.setViewState({ type: VIEW_TYPE, active: true, state: { copy, file: key } }));
    if (file.closed) {
      card.el.addClass("changes-closed");
      for (const a of ["role", "tabindex", "aria-expanded", "aria-controls"]) card.head.removeAttribute(a);
      return;
    }
    const fill = (got) => {
      card.body.empty();
      const top = card.body.createDiv({ cls: "changes-top-notes" });
      const notes = new FileNotes(this.notesHost(shown.copy.path), file, Array.isArray(got) ? got : [], top);
      this.notes.set(file.key, notes);
      notes.draw();
      if (typeof got === "string") return void import_helenite3.ui.errorState(card.body, got, void 0, { variant: "inline" });
      if (file.from) card.body.createDiv({ cls: "changes-note", text: `Renamed from ${file.from}` });
      if (got?.some((l) => l.kind !== "gap")) import_helenite3.ui.diff(card.body.createDiv({ cls: "changes-code" }), got, { label: `Changed lines, ${file.path}`, limit: Math.max(200, drawn, notes.reach()), ...notes.options() });
      else if (!file.from) card.body.createDiv({ cls: "changes-note", text: got === null ? "Not text" : file.kind === "changed" ? "No lines changed." : "This file is empty." });
    };
    if (lines !== void 0) fill(lines);
    const toggle = async (open2) => {
      const keep = this.keptOf(shown.copy.path);
      card.setOpen(open2);
      if (!open2) {
        keep?.open.delete(file.key);
        shown.lines.delete(file.key);
        return;
      }
      keep?.open.add(file.key);
      card.body.empty();
      import_helenite3.ui.loadingState(card.body, "Reading the lines\u2026");
      const got = await readLines(runCommand, shown.copy, shown.changes.base, file).catch(words);
      if (this.shown !== shown || !keep?.open.has(file.key)) return;
      if (typeof got === "string" && !(0, import_fs4.existsSync)(shown.copy.path)) return this.readAgain();
      shown.lines.set(file.key, got);
      if (!card.el.isConnected) return this.draw();
      fill(got);
    };
  }
};

// src/main.ts
var ChangesPlugin = class extends import_obsidian4.Plugin {
  sending = /* @__PURE__ */ new Set();
  comments = new CommentStore(
    { load: () => this.loadData(), save: (data) => this.saveData(data) },
    (path) => this.commentsChanged(path),
    (e) => import_helenite4.ui.notice(`Could not save your comments. ${e instanceof Error ? e.message : String(e)}`, { kind: "error" })
  );
  async onload() {
    await this.comments.load().catch((e) => console.error("changes: could not read the comments", e));
    this.registerView(VIEW_TYPE, (leaf) => new ChangesView(leaf, this));
    this.addCommand({ id: "open", name: "Show", icon: "file-diff", callback: () => void this.openView() });
    this.addCommand({ id: "open-right", name: "Show in right sidebar", icon: "file-diff", callback: () => void this.openView({ right: true }) });
    this.registerEvent(this.app.workspace.on("work-queue:changed", () => {
      for (const view of this.views()) view.ticketsChanged();
    }));
  }
  views() {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE).map((l) => l.view).filter((v) => v instanceof ChangesView);
  }
  commentsChanged(path) {
    for (const view of this.views()) view.commentsChanged(path);
  }
  root() {
    const { adapter } = this.app.vault;
    return adapter instanceof import_obsidian4.FileSystemAdapter ? adapter.getBasePath() : adapter.basePath ?? "";
  }
  plugin = (id) => this.app.plugins?.getPlugin?.(id);
  tickets() {
    return readTickets(this.plugin);
  }
  canReply() {
    return !!replyTo(this.plugin);
  }
  async reply(id, text) {
    const reply = replyTo(this.plugin);
    if (!reply) throw new Error("The Work queue plugin is off.");
    return reply(id, text);
  }
  /** Shows the changes of the copy in the folder `path`. The Worktrees plugin calls this too. */
  async showCopy(path) {
    await this.openView({ copy: path });
  }
  async openView({ right = false, copy } = {}) {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(VIEW_TYPE).find((l) => !right || l.getRoot() === workspace.rightSplit);
    const leaf = existing ?? (right ? workspace.getRightLeaf(false) : workspace.getLeaf("tab"));
    if (!leaf) return;
    if (!existing || copy) await leaf.setViewState({ type: VIEW_TYPE, active: true, state: copy ? { copy } : {} });
    await workspace.revealLeaf(leaf);
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vLi4vd29ya3RyZWVzL3NyYy9xdWV1ZS50cyIsICIuLi9zcmMvY29tbWVudHMudHMiLCAiLi4vc3JjL3ZpZXcudHMiLCAiLi4vLi4vd29ya3RyZWVzL3NyYy9ydW4udHMiLCAiLi4vLi4vd29ya3RyZWVzL3NyYy9zb3J0LnRzIiwgIi4uL3NyYy9jaGFuZ2VzLnRzIiwgIi4uLy4uL3dvcmt0cmVlcy9zcmMvZ2l0LnRzIiwgIi4uL3NyYy9jb3BpZXMudHMiLCAiLi4vc3JjL2xpbmVzLnRzIiwgIi4uL3NyYy9zaGFyZWQudHMiLCAiLi4vc3JjL2NoZWNrLnRzIiwgIi4uL3NyYy9lbHNld2hlcmUudHMiLCAiLi4vc3JjL25vdGVzLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBDaGFuZ2VzOiB3aGF0IGFuIGFnZW50IGNoYW5nZWQgaW4gYSB3b3JrdHJlZSwgb3Igd2hhdCBpcyBub3QgY29tbWl0dGVkIGluIHRoZSBwcm9qZWN0LCBmaWxlIGJ5IGZpbGUuXG5pbXBvcnQgeyBGaWxlU3lzdGVtQWRhcHRlciwgUGx1Z2luLCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IHJlYWRUaWNrZXRzLCByZXBseVRvIH0gZnJvbSAnLi4vLi4vd29ya3RyZWVzL3NyYy9xdWV1ZSc7XG5pbXBvcnQgeyBDb21tZW50U3RvcmUgfSBmcm9tICcuL2NvbW1lbnRzJztcbmltcG9ydCB7IENoYW5nZXNWaWV3LCBWSUVXX1RZUEUsIHR5cGUgVmlld0hvc3QgfSBmcm9tICcuL3ZpZXcnO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBDaGFuZ2VzUGx1Z2luIGV4dGVuZHMgUGx1Z2luIGltcGxlbWVudHMgVmlld0hvc3Qge1xuICBzZW5kaW5nID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbW1lbnRzID0gbmV3IENvbW1lbnRTdG9yZShcbiAgICB7IGxvYWQ6ICgpID0+IHRoaXMubG9hZERhdGEoKSwgc2F2ZTogKGRhdGEpID0+IHRoaXMuc2F2ZURhdGEoZGF0YSkgfSxcbiAgICAocGF0aCkgPT4gdGhpcy5jb21tZW50c0NoYW5nZWQocGF0aCksXG4gICAgKGUpID0+IHVpLm5vdGljZShgQ291bGQgbm90IHNhdmUgeW91ciBjb21tZW50cy4gJHtlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSl9YCwgeyBraW5kOiAnZXJyb3InIH0pLFxuICApO1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCB0aGlzLmNvbW1lbnRzLmxvYWQoKS5jYXRjaCgoZTogdW5rbm93bikgPT4gY29uc29sZS5lcnJvcignY2hhbmdlczogY291bGQgbm90IHJlYWQgdGhlIGNvbW1lbnRzJywgZSkpO1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfVFlQRSwgKGxlYWY6IFdvcmtzcGFjZUxlYWYpID0+IG5ldyBDaGFuZ2VzVmlldyhsZWFmLCB0aGlzKSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdvcGVuJywgbmFtZTogJ1Nob3cnLCBpY29uOiAnZmlsZS1kaWZmJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldygpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnb3Blbi1yaWdodCcsIG5hbWU6ICdTaG93IGluIHJpZ2h0IHNpZGViYXInLCBpY29uOiAnZmlsZS1kaWZmJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldyh7IHJpZ2h0OiB0cnVlIH0pIH0pO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCgodGhpcy5hcHAud29ya3NwYWNlIGFzIGFueSkub24oJ3dvcmstcXVldWU6Y2hhbmdlZCcsICgpID0+IHtcbiAgICAgIGZvciAoY29uc3QgdmlldyBvZiB0aGlzLnZpZXdzKCkpIHZpZXcudGlja2V0c0NoYW5nZWQoKTtcbiAgICB9KSk7XG4gIH1cblxuICBwcml2YXRlIHZpZXdzKCk6IENoYW5nZXNWaWV3W10ge1xuICAgIHJldHVybiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfVFlQRSkubWFwKChsKSA9PiBsLnZpZXcpLmZpbHRlcigodik6IHYgaXMgQ2hhbmdlc1ZpZXcgPT4gdiBpbnN0YW5jZW9mIENoYW5nZXNWaWV3KTtcbiAgfVxuXG4gIGNvbW1lbnRzQ2hhbmdlZChwYXRoOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IHZpZXcgb2YgdGhpcy52aWV3cygpKSB2aWV3LmNvbW1lbnRzQ2hhbmdlZChwYXRoKTtcbiAgfVxuXG4gIHJvb3QoKTogc3RyaW5nIHtcbiAgICBjb25zdCB7IGFkYXB0ZXIgfSA9IHRoaXMuYXBwLnZhdWx0O1xuICAgIHJldHVybiBhZGFwdGVyIGluc3RhbmNlb2YgRmlsZVN5c3RlbUFkYXB0ZXIgPyBhZGFwdGVyLmdldEJhc2VQYXRoKCkgOiAoYWRhcHRlciBhcyBhbnkpLmJhc2VQYXRoID8/ICcnO1xuICB9XG5cbiAgcHJpdmF0ZSBwbHVnaW4gPSAoaWQ6IHN0cmluZyk6IHVua25vd24gPT4gKHRoaXMuYXBwIGFzIGFueSkucGx1Z2lucz8uZ2V0UGx1Z2luPy4oaWQpO1xuXG4gIHRpY2tldHMoKSB7XG4gICAgcmV0dXJuIHJlYWRUaWNrZXRzKHRoaXMucGx1Z2luKTtcbiAgfVxuXG4gIGNhblJlcGx5KCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiAhIXJlcGx5VG8odGhpcy5wbHVnaW4pO1xuICB9XG5cbiAgYXN5bmMgcmVwbHkoaWQ6IHN0cmluZywgdGV4dDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmcgfCBudWxsPiB7XG4gICAgY29uc3QgcmVwbHkgPSByZXBseVRvKHRoaXMucGx1Z2luKTtcbiAgICBpZiAoIXJlcGx5KSB0aHJvdyBuZXcgRXJyb3IoJ1RoZSBXb3JrIHF1ZXVlIHBsdWdpbiBpcyBvZmYuJyk7XG4gICAgcmV0dXJuIHJlcGx5KGlkLCB0ZXh0KTtcbiAgfVxuXG4gIC8qKiBTaG93cyB0aGUgY2hhbmdlcyBvZiB0aGUgY29weSBpbiB0aGUgZm9sZGVyIGBwYXRoYC4gVGhlIFdvcmt0cmVlcyBwbHVnaW4gY2FsbHMgdGhpcyB0b28uICovXG4gIGFzeW5jIHNob3dDb3B5KHBhdGg6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMub3BlblZpZXcoeyBjb3B5OiBwYXRoIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBvcGVuVmlldyh7IHJpZ2h0ID0gZmFsc2UsIGNvcHkgfTogeyByaWdodD86IGJvb2xlYW47IGNvcHk/OiBzdHJpbmcgfSA9IHt9KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgeyB3b3Jrc3BhY2UgfSA9IHRoaXMuYXBwO1xuICAgIGNvbnN0IGV4aXN0aW5nID0gd29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpLmZpbmQoKGwpID0+ICFyaWdodCB8fCBsLmdldFJvb3QoKSA9PT0gd29ya3NwYWNlLnJpZ2h0U3BsaXQpO1xuICAgIGNvbnN0IGxlYWYgPSBleGlzdGluZyA/PyAocmlnaHQgPyB3b3Jrc3BhY2UuZ2V0UmlnaHRMZWFmKGZhbHNlKSA6IHdvcmtzcGFjZS5nZXRMZWFmKCd0YWInKSk7XG4gICAgaWYgKCFsZWFmKSByZXR1cm47XG4gICAgaWYgKCFleGlzdGluZyB8fCBjb3B5KSBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfVFlQRSwgYWN0aXZlOiB0cnVlLCBzdGF0ZTogY29weSA/IHsgY29weSB9IDoge30gfSk7XG4gICAgYXdhaXQgd29ya3NwYWNlLnJldmVhbExlYWYobGVhZik7XG4gIH1cbn1cbiIsICIvLyBSZWFkcyB0aGUgV29yayBxdWV1ZSBwbHVnaW4uIEl0IGlzIEhlbGVuaXRlJ3Mgb3duIGFuZCB0aGlzIGlzIG5vdCBhIGRvY3VtZW50ZWQgQVBJLCBzbyBldmVyeSBzdGVwIGlzIGd1YXJkZWQuXG5pbXBvcnQgdHlwZSB7IFRpY2tldCwgVGlja2V0cyB9IGZyb20gJy4vc29ydCc7XG5cbnR5cGUgR2V0UGx1Z2luID0gKGlkOiBzdHJpbmcpID0+IHVua25vd247XG5cbmludGVyZmFjZSBRdWV1ZSB7XG4gIHNuYXBzaG90OiB7IGFsbDogcmVhZG9ubHkgVGlja2V0W10gfTtcbiAgbGl2ZVNlc3Npb25zPygpOiBQcm9taXNlPHsgc2Vzc2lvbklkOiBzdHJpbmc7IGV4aXRlZD86IGJvb2xlYW4gfVtdIHwgbnVsbD47XG4gIG9wZW5UaWNrZXQ/KGlkOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+O1xuICByZXBseT8oaWQ6IHN0cmluZywgdGV4dDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmcgfCBudWxsPjtcbn1cblxuZnVuY3Rpb24gZmluZChnZXRQbHVnaW46IEdldFBsdWdpbik6IFF1ZXVlIHwgbnVsbCB7XG4gIGNvbnN0IHEgPSBnZXRQbHVnaW4oJ2NvcmUtd29yay1xdWV1ZScpIGFzIFBhcnRpYWw8UXVldWU+IHwgbnVsbCB8IHVuZGVmaW5lZDtcbiAgcmV0dXJuIHEgJiYgQXJyYXkuaXNBcnJheShxLnNuYXBzaG90Py5hbGwpID8gKHEgYXMgUXVldWUpIDogbnVsbDtcbn1cblxuLyoqIEV2ZXJ5IHByb2plY3QncyB0aWNrZXRzIGJ5IGlkIGluIGxvd2VyIGNhc2UsIGFzIGZvbGRlcnMgYXJlIG5hbWVkOyBudWxsIHdoZW4gdGhlIHF1ZXVlIGlzIG9mZiwgb3Igc2hhcGVkIGRpZmZlcmVudGx5LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlYWRUaWNrZXRzKGdldFBsdWdpbjogR2V0UGx1Z2luKTogVGlja2V0cyB8IG51bGwge1xuICBjb25zdCBhbGwgPSBmaW5kKGdldFBsdWdpbik/LnNuYXBzaG90LmFsbDtcbiAgaWYgKCFhbGwpIHJldHVybiBudWxsO1xuICBjb25zdCBvdXQgPSBuZXcgTWFwPHN0cmluZywgVGlja2V0W10+KCk7XG4gIGZvciAoY29uc3QgdCBvZiBhbGwpIHtcbiAgICBpZiAodHlwZW9mIHQ/LmlkICE9PSAnc3RyaW5nJykgY29udGludWU7XG4gICAgY29uc3QgaWQgPSB0LmlkLnRvTG93ZXJDYXNlKCk7XG4gICAgb3V0LnNldChpZCwgWy4uLihvdXQuZ2V0KGlkKSA/PyBbXSksIHRdKTtcbiAgfVxuICByZXR1cm4gb3V0O1xufVxuXG4vKiogVGhlIGlkcyBvZiB0aGUgb3BlbiBzZXNzaW9uczsgbnVsbCB3aGVuIHRoYXQgY2Fubm90IGJlIHRvbGQgKHlldCkuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVhZFNlc3Npb25zKGdldFBsdWdpbjogR2V0UGx1Z2luKTogUHJvbWlzZTxSZWFkb25seVNldDxzdHJpbmc+IHwgbnVsbD4ge1xuICB0cnkge1xuICAgIGNvbnN0IGxpc3QgPSBhd2FpdCBmaW5kKGdldFBsdWdpbik/LmxpdmVTZXNzaW9ucz8uKCk7XG4gICAgcmV0dXJuIEFycmF5LmlzQXJyYXkobGlzdCkgPyBuZXcgU2V0KGxpc3QuZmlsdGVyKChzKSA9PiAhcy5leGl0ZWQpLm1hcCgocykgPT4gcy5zZXNzaW9uSWQpKSA6IG51bGw7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBudWxsO1xuICB9XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBvcGVuVGlja2V0KGdldFBsdWdpbjogR2V0UGx1Z2luLCBpZDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPiB7XG4gIHRyeSB7XG4gICAgcmV0dXJuICEhKGF3YWl0IGZpbmQoZ2V0UGx1Z2luKT8ub3BlblRpY2tldD8uKGlkKSk7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBmYWxzZTtcbiAgfVxufVxuXG4vKiogUHV0cyBhIGNvbW1lbnQgb2YgdGhlIHVzZXIncyBvbiBhIHRpY2tldCwgd2hpY2ggaXRzIHNlc3Npb24gdGhlbiBnZXRzOyBudWxsIHdoZW4gdGhlIHF1ZXVlIGlzIG9mZiBvciBjYW5ub3QuICovXG5leHBvcnQgZnVuY3Rpb24gcmVwbHlUbyhnZXRQbHVnaW46IEdldFBsdWdpbik6ICgoaWQ6IHN0cmluZywgdGV4dDogc3RyaW5nKSA9PiBQcm9taXNlPHN0cmluZyB8IG51bGw+KSB8IG51bGwge1xuICBjb25zdCBxdWV1ZSA9IGZpbmQoZ2V0UGx1Z2luKTtcbiAgcmV0dXJuIHR5cGVvZiBxdWV1ZT8ucmVwbHkgPT09ICdmdW5jdGlvbicgPyBhc3luYyAoaWQsIHRleHQpID0+IChhd2FpdCBxdWV1ZS5yZXBseSEoaWQsIHRleHQpKSA/PyBudWxsIDogbnVsbDtcbn1cbiIsICIvLyBDb21tZW50cyBvbiBsaW5lcyB0aGF0IGFyZSBub3Qgc2VudCB5ZXQ6IHdoZXJlIGVhY2ggYmVsb25ncywgdGhlIG1lc3NhZ2UgdGhleSBiZWNvbWUsIGFuZCBrZWVwaW5nIHRoZW0uIFB1cmUgYnV0IGZvclxuLy8gd2hhdCB0aGUgc3RvcmUgaXMgZ2l2ZW4gdG8gbG9hZCBhbmQgc2F2ZSB3aXRoLlxuaW1wb3J0IHR5cGUgeyBMaW5lIH0gZnJvbSAnLi9saW5lcyc7XG5cbi8qKiBUaGUgbGluZSBhIGNvbW1lbnQgaXMgb24sIGFzIGl0IHdhcyB3aGVuIHRoZSBjb21tZW50IHdhcyBzdGFydGVkLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBbmNob3Ige1xuICAvKiogVGhlIGZpbGUncyBrZXkgaW4gdGhlIGxpc3Qgb2YgY2hhbmdlcy4gKi9cbiAga2V5OiBzdHJpbmc7XG4gIHBhdGg6IHN0cmluZztcbiAgLyoqIEEgcmVtb3ZlZCBsaW5lIGhhcyBpdHMgbnVtYmVyIGluIHRoZSBmaWxlIGFzIGl0IHdhcy4gKi9cbiAgcmVtb3ZlZDogYm9vbGVhbjtcbiAgbjogbnVtYmVyO1xuICAvKiogVGhlIGxpbmUgaXRzZWxmLiBBIGxpbmUgd2hvc2UgbnVtYmVyIG5vdyBob2xkcyBvdGhlciB0ZXh0IGlzIG5vdCB0aGlzIGxpbmUuICovXG4gIGxpbmU6IHN0cmluZztcbn1cbmV4cG9ydCBpbnRlcmZhY2UgQ29tbWVudCBleHRlbmRzIEFuY2hvciB7XG4gIGlkOiBzdHJpbmc7XG4gIHRleHQ6IHN0cmluZztcbn1cbi8qKiBBIGJveCB0aGF0IHdhcyBvcGVuZWQ6IGZvciBhIG5ldyBjb21tZW50LCBvciBmb3Igb25lIHRoYXQgaXMgYmVpbmcgZWRpdGVkLiBJdCBrZWVwcyBpdHMgdGV4dCB3aGlsZSBpdCBpcyBjbG9zZWQuICovXG5leHBvcnQgaW50ZXJmYWNlIERyYWZ0IGV4dGVuZHMgQW5jaG9yIHtcbiAgZWRpdHM/OiBzdHJpbmc7XG4gIHRleHQ6IHN0cmluZztcbiAgb3BlbjogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGNvbnN0IGFuY2hvckF0ID0gKGZpbGU6IHsga2V5OiBzdHJpbmc7IHBhdGg6IHN0cmluZyB9LCBsaW5lOiBFeGNsdWRlPExpbmUsIHsga2luZDogJ2dhcCcgfT4pOiBBbmNob3IgPT4gKHsga2V5OiBmaWxlLmtleSwgcGF0aDogZmlsZS5wYXRoLCByZW1vdmVkOiBsaW5lLmtpbmQgPT09ICdyZW1vdmVkJywgbjogbGluZS5uLCBsaW5lOiBsaW5lLnRleHQgfSk7XG5leHBvcnQgY29uc3Qgc2FtZUxpbmUgPSAoYTogQW5jaG9yLCBiOiBBbmNob3IpOiBib29sZWFuID0+IGEua2V5ID09PSBiLmtleSAmJiBhLnJlbW92ZWQgPT09IGIucmVtb3ZlZCAmJiBhLm4gPT09IGIubiAmJiBhLmxpbmUgPT09IGIubGluZTtcblxuLyoqIEZpbmRzIHRoZSBsaW5lIGFuIGFuY2hvciBpcyBvbiBpbiBgbGluZXNgLCBieSBpdHMgbnVtYmVyIGFuZCBpdHMgdGV4dCBib3RoOyAtMSB3aGVuIGl0IGlzIG5vdCB0aGVyZSBhbnkgbW9yZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBmaW5kZXIobGluZXM6IHJlYWRvbmx5IExpbmVbXSk6IChhOiBBbmNob3IpID0+IG51bWJlciB7XG4gIGNvbnN0IGF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcbiAgbGluZXMuZm9yRWFjaCgobCwgaSkgPT4gdm9pZCAobC5raW5kICE9PSAnZ2FwJyAmJiBhdC5zZXQoYCR7bC5raW5kID09PSAncmVtb3ZlZCcgPyAnLScgOiAnKyd9JHtsLm59YCwgaSkpKTtcbiAgcmV0dXJuIChhKSA9PiB7XG4gICAgY29uc3QgaSA9IGF0LmdldChgJHthLnJlbW92ZWQgPyAnLScgOiAnKyd9JHthLm59YCkgPz8gLTE7XG4gICAgY29uc3QgbGluZSA9IGxpbmVzW2ldO1xuICAgIHJldHVybiBsaW5lICYmIGxpbmUua2luZCAhPT0gJ2dhcCcgJiYgbGluZS50ZXh0ID09PSBhLmxpbmUgPyBpIDogLTE7XG4gIH07XG59XG5cbmV4cG9ydCBjb25zdCB3aGVyZSA9IChhOiBBbmNob3IpOiBzdHJpbmcgPT4gYCR7YS5yZW1vdmVkID8gJ3JlbW92ZWQgbGluZScgOiAnbGluZSd9ICR7YS5ufWA7XG5cbi8qKiBBIGxvbmdlciBsaW5lIGlzIGN1dCB3aGVyZSBpdCBpcyBxdW90ZWQ6IHRoZSBzdGFydCBvZiBpdCBpcyBlbm91Z2ggdG8ga25vdyBpdCBieS4gKi9cbmNvbnN0IFFVT1RFID0gMzAwO1xuLyoqIFRleHQgYXMgY29kZSBpbiBtYXJrZG93biwgd2hhdGV2ZXIgYmFja3RpY2tzIGl0IGhvbGRzLiAqL1xuZnVuY3Rpb24gY29kZSh0ZXh0OiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBsb25nZXN0ID0gTWF0aC5tYXgoMCwgLi4uKHRleHQubWF0Y2goL2ArL2cpID8/IFtdKS5tYXAoKHQpID0+IHQubGVuZ3RoKSk7XG4gIGNvbnN0IGZlbmNlID0gJ2AnLnJlcGVhdChsb25nZXN0ICsgMSk7XG4gIGNvbnN0IHBhZCA9IGxvbmdlc3QgPyAnICcgOiAnJztcbiAgcmV0dXJuIGAke2ZlbmNlfSR7cGFkfSR7dGV4dH0ke3BhZH0ke2ZlbmNlfWA7XG59XG5cbi8qKiBUaGUgb25lIG1lc3NhZ2UgZm9yIGFsbCBvZiBgY29tbWVudHNgOiBieSBmaWxlLCB0aGVuIGJ5IGxpbmUuICovXG5leHBvcnQgZnVuY3Rpb24gbWVzc2FnZShjb21tZW50czogcmVhZG9ubHkgQ29tbWVudFtdKTogc3RyaW5nIHtcbiAgY29uc3Qgc29ydGVkID0gWy4uLmNvbW1lbnRzXS5zb3J0KChhLCBiKSA9PiAoYS5wYXRoID09PSBiLnBhdGggPyBhLm4gLSBiLm4gOiBhLnBhdGggPCBiLnBhdGggPyAtMSA6IDEpKTtcbiAgY29uc3QgcGFydHMgPSBzb3J0ZWQubWFwKChjKSA9PiB7XG4gICAgY29uc3QgbGluZSA9IGMubGluZS50cmltKCk7XG4gICAgY29uc3QgcXVvdGVkID0gIWxpbmUgPyAnKGFuIGVtcHR5IGxpbmUpJyA6IGNvZGUobGluZS5sZW5ndGggPiBRVU9URSA/IGAke2xpbmUuc2xpY2UoMCwgUVVPVEUpfVx1MjAyNmAgOiBsaW5lKTtcbiAgICByZXR1cm4gYCR7Y29kZShjLnBhdGgpfSwgJHt3aGVyZShjKX06XFxuPiAke3F1b3RlZH1cXG5cXG4ke2MudGV4dC50cmltKCl9YDtcbiAgfSk7XG4gIGNvbnN0IHdoYXQgPSBjb21tZW50cy5sZW5ndGggPT09IDEgPyAnQSBjb21tZW50JyA6IGAke2NvbW1lbnRzLmxlbmd0aH0gY29tbWVudHNgO1xuICByZXR1cm4gW2Ake3doYXR9IG9uIHRoZSBjaGFuZ2VzLiBBIGxpbmUgbWF5IGhhdmUgbW92ZWQgc2luY2U6IGdvIGJ5IHRoZSBxdW90ZWQgbGluZSwgbm90IG9ubHkgYnkgaXRzIG51bWJlci5gLCAuLi5wYXJ0c10uam9pbignXFxuXFxuJyk7XG59XG5cbmNvbnN0IGlzQ29tbWVudCA9IChjOiBhbnkpOiBjIGlzIENvbW1lbnQgPT5cbiAgISFjICYmIFsnaWQnLCAna2V5JywgJ3BhdGgnLCAnbGluZScsICd0ZXh0J10uZXZlcnkoKGspID0+IHR5cGVvZiBjW2tdID09PSAnc3RyaW5nJykgJiYgdHlwZW9mIGMubiA9PT0gJ251bWJlcicgJiYgdHlwZW9mIGMucmVtb3ZlZCA9PT0gJ2Jvb2xlYW4nO1xuXG5leHBvcnQgaW50ZXJmYWNlIERpc2sge1xuICBsb2FkKCk6IFByb21pc2U8dW5rbm93bj47XG4gIHNhdmUoZGF0YTogdW5rbm93bik6IFByb21pc2U8dm9pZD47XG59XG5cbi8qKiBUaGUgY29tbWVudHMgdGhhdCBhcmUgbm90IHNlbnQgeWV0LCBieSB0aGUgZm9sZGVyIG9mIHRoZSB3b3JrdHJlZSB0aGV5IGFyZSBvbi4gKi9cbmV4cG9ydCBjbGFzcyBDb21tZW50U3RvcmUge1xuICBwcml2YXRlIGFsbCA9IG5ldyBNYXA8c3RyaW5nLCByZWFkb25seSBDb21tZW50W10+KCk7XG4gIHByaXZhdGUgd3JpdGluZzogUHJvbWlzZTx1bmtub3duPiA9IFByb21pc2UucmVzb2x2ZSgpO1xuXG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgZGlzazogRGlzaywgcHJpdmF0ZSBjaGFuZ2VkOiAocGF0aDogc3RyaW5nKSA9PiB2b2lkLCBwcml2YXRlIGZhaWxlZDogKGU6IHVua25vd24pID0+IHZvaWQpIHt9XG5cbiAgYXN5bmMgbG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBmb3IgKGNvbnN0IFtwYXRoLCBsaXN0XSBvZiBPYmplY3QuZW50cmllcyhhd2FpdCB0aGlzLnNhdmVkKCkpKSB7XG4gICAgICBjb25zdCBnb29kID0gQXJyYXkuaXNBcnJheShsaXN0KSA/IGxpc3QuZmlsdGVyKGlzQ29tbWVudCkgOiBbXTtcbiAgICAgIGlmIChnb29kLmxlbmd0aCkgdGhpcy5hbGwuc2V0KHBhdGgsIGdvb2QpO1xuICAgIH1cbiAgfVxuXG4gIG9mKHBhdGg6IHN0cmluZyk6IHJlYWRvbmx5IENvbW1lbnRbXSB7XG4gICAgcmV0dXJuIHRoaXMuYWxsLmdldChwYXRoKSA/PyBbXTtcbiAgfVxuXG4gIC8qKiBBZGRzIGEgY29tbWVudCwgb3IgY2hhbmdlcyB0aGUgb25lIHdpdGggaXRzIGlkLiAqL1xuICBwdXQocGF0aDogc3RyaW5nLCBjb21tZW50OiBDb21tZW50KTogdm9pZCB7XG4gICAgY29uc3QgbGlzdCA9IHRoaXMub2YocGF0aCk7XG4gICAgdGhpcy5zZXQocGF0aCwgbGlzdC5zb21lKChjKSA9PiBjLmlkID09PSBjb21tZW50LmlkKSA/IGxpc3QubWFwKChjKSA9PiAoYy5pZCA9PT0gY29tbWVudC5pZCA/IGNvbW1lbnQgOiBjKSkgOiBbLi4ubGlzdCwgY29tbWVudF0pO1xuICB9XG5cbiAgLyoqIFRha2VzIHRoZXNlIGNvbW1lbnRzIGF3YXksIGJ1dCBub3Qgb25lIHdob3NlIHRleHQgd2FzIGNoYW5nZWQgc2luY2UuICovXG4gIHJlbW92ZShwYXRoOiBzdHJpbmcsIGdvbmU6IHJlYWRvbmx5IENvbW1lbnRbXSk6IHZvaWQge1xuICAgIHRoaXMuc2V0KHBhdGgsIHRoaXMub2YocGF0aCkuZmlsdGVyKChjKSA9PiAhZ29uZS5zb21lKChnKSA9PiBnLmlkID09PSBjLmlkICYmIGcudGV4dCA9PT0gYy50ZXh0KSkpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXQocGF0aDogc3RyaW5nLCBsaXN0OiByZWFkb25seSBDb21tZW50W10pOiB2b2lkIHtcbiAgICBpZiAobGlzdC5sZW5ndGgpIHRoaXMuYWxsLnNldChwYXRoLCBsaXN0KTtcbiAgICBlbHNlIHRoaXMuYWxsLmRlbGV0ZShwYXRoKTtcbiAgICB0aGlzLmNoYW5nZWQocGF0aCk7XG4gICAgLy8gVGhlIGZpbGUgaXMgb25lIGZvciBldmVyeSBvcGVuIHByb2plY3QsIHNvIG9ubHkgdGhpcyB3b3JrdHJlZSdzIHBhcnQgb2Ygd2hhdCBpdCBob2xkcyBub3cgaXMgcmVwbGFjZWQuXG4gICAgdGhpcy53cml0aW5nID0gdGhpcy53cml0aW5nLnRoZW4oYXN5bmMgKCkgPT4ge1xuICAgICAgY29uc3QgY29tbWVudHMgPSBhd2FpdCB0aGlzLnNhdmVkKCk7XG4gICAgICBjb25zdCBub3cgPSB0aGlzLm9mKHBhdGgpO1xuICAgICAgaWYgKG5vdy5sZW5ndGgpIGNvbW1lbnRzW3BhdGhdID0gbm93O1xuICAgICAgZWxzZSBkZWxldGUgY29tbWVudHNbcGF0aF07XG4gICAgICBhd2FpdCB0aGlzLmRpc2suc2F2ZSh7IGNvbW1lbnRzIH0pO1xuICAgIH0pLmNhdGNoKHRoaXMuZmFpbGVkKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgc2F2ZWQoKTogUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPj4ge1xuICAgIGNvbnN0IGNvbW1lbnRzID0gKChhd2FpdCB0aGlzLmRpc2subG9hZCgpKSBhcyBhbnkpPy5jb21tZW50cztcbiAgICByZXR1cm4gY29tbWVudHMgJiYgdHlwZW9mIGNvbW1lbnRzID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShjb21tZW50cykgPyB7IC4uLmNvbW1lbnRzIH0gOiB7fTtcbiAgfVxuXG4gIC8qKiBSZXNvbHZlcyB3aGVuIGV2ZXJ5dGhpbmcgc28gZmFyIGlzIG9uIGRpc2suICovXG4gIHNldHRsZWQoKTogUHJvbWlzZTx1bmtub3duPiB7XG4gICAgcmV0dXJuIHRoaXMud3JpdGluZztcbiAgfVxufVxuIiwgIi8vIFRoZSBDaGFuZ2VzIHZpZXcuIFRoZSBwaWNrZWQgY29weSBpcyBpdHMgc3RhdGUsIHNvIEJhY2sgYW5kIEZvcndhcmQgd2FsayBmcm9tIG9uZSBjb3B5IHRvIHRoZSBuZXh0LlxuaW1wb3J0IHsgSXRlbVZpZXcsIHNldEljb24sIHNldFRvb2x0aXAsIHR5cGUgVmlld1N0YXRlUmVzdWx0LCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGV4aXN0c1N5bmMgfSBmcm9tICdmcyc7XG5pbXBvcnQgeyBiYXNlbmFtZSB9IGZyb20gJ3BhdGgnO1xuaW1wb3J0IHsgcnVuQ29tbWFuZCwgdHlwZSBSdW4gfSBmcm9tICcuLi8uLi93b3JrdHJlZXMvc3JjL3J1bic7XG5pbXBvcnQgeyBpc0Nsb3NlZCwgdGlja2V0c09mLCB0eXBlIFRpY2tldCwgdHlwZSBUaWNrZXRzIH0gZnJvbSAnLi4vLi4vd29ya3RyZWVzL3NyYy9zb3J0JztcbmltcG9ydCB7IHJlYWRDaGFuZ2VzLCByZWFkTGluZXMsIHR5cGUgQ2hhbmdlcywgdHlwZSBGaWxlQ2hhbmdlLCB0eXBlIEtpbmQgfSBmcm9tICcuL2NoYW5nZXMnO1xuaW1wb3J0IHsgQ2hlY2ssIHJ1blVudGlsIH0gZnJvbSAnLi9jaGVjayc7XG5pbXBvcnQgeyBtZXNzYWdlLCB0eXBlIENvbW1lbnRTdG9yZSwgdHlwZSBEcmFmdCB9IGZyb20gJy4vY29tbWVudHMnO1xuaW1wb3J0IHsgbGFiZWxzLCBsaXN0Q29waWVzLCBwb29sLCB0eXBlIENvcHkgfSBmcm9tICcuL2NvcGllcyc7XG5pbXBvcnQgeyBkcmF3UGxhY2VzLCBkcmF3U3VtbWFyeSB9IGZyb20gJy4vZWxzZXdoZXJlJztcbmltcG9ydCB0eXBlIHsgTGluZSB9IGZyb20gJy4vbGluZXMnO1xuaW1wb3J0IHsgRmlsZU5vdGVzLCBrZWVwRm9jdXMsIHR5cGUgTm90ZXNIb3N0IH0gZnJvbSAnLi9ub3Rlcyc7XG5pbXBvcnQgeyBpbk9yZGVyLCBOT1RISU5HLCBzdW1tYXJ5LCB0eXBlIFNoYXJlZCB9IGZyb20gJy4vc2hhcmVkJztcblxuZXhwb3J0IGNvbnN0IFZJRVdfVFlQRSA9ICdjaGFuZ2VzJztcbi8qKiBIb3cgbWFueSBmaWxlcyBhcmUgZHJhd24gYXQgZmlyc3Q7IGEgYnV0dG9uIHVuZGVyIHRoZW0gZHJhd3MgYXMgbWFueSBhZ2Fpbi4gKi9cbmNvbnN0IEZJTEVTID0gMjAwO1xuLyoqIEhvdyBsb25nIHRoZSBmaWxlcyB3YWl0IGZvciB0aGUgY2hlY2sgZm9yIG90aGVycyB3aG8gY2hhbmdlIHRoZW0sIGluIG1zLCBzbyB0aGUgbWFya3Mgc2VsZG9tIGNvbWUgaW4gYWZ0ZXIgdGhlbS4gKi9cbmNvbnN0IFdBSVQgPSAzMDA7XG5cbmV4cG9ydCBpbnRlcmZhY2UgVmlld0hvc3Qge1xuICByb290KCk6IHN0cmluZztcbiAgdGlja2V0cygpOiBUaWNrZXRzIHwgbnVsbDtcbiAgY29tbWVudHM6IENvbW1lbnRTdG9yZTtcbiAgLyoqIFRoZSB3b3JrdHJlZXMgd2hvc2UgY29tbWVudHMgYXJlIG9uIHRoZWlyIHdheSB0byBhIHRpY2tldC4gKi9cbiAgc2VuZGluZzogU2V0PHN0cmluZz47XG4gIC8qKiBXaGV0aGVyIHRoZSB3b3JrIHF1ZXVlIGNhbiB0YWtlIGEgY29tbWVudC4gKi9cbiAgY2FuUmVwbHkoKTogYm9vbGVhbjtcbiAgLyoqIFB1dHMgYSBjb21tZW50IG9uIGEgdGlja2V0LiBHaXZlcyBhIG5vdGUgd2hlbiBpdCBpcyBzYXZlZCBidXQgaXRzIHNlc3Npb24gd2FzIG5vdCByZWFjaGVkOyByZWplY3RzIHdoZW4gaXQgaXMgbm90IHNhdmVkLiAqL1xuICByZXBseShpZDogc3RyaW5nLCB0ZXh0OiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZyB8IG51bGw+O1xuICAvKiogRHJhd3MgdGhlIGNvbW1lbnRzIG9mIGEgd29ya3RyZWUgYWdhaW4sIGluIGV2ZXJ5IHZpZXcuICovXG4gIGNvbW1lbnRzQ2hhbmdlZChwYXRoOiBzdHJpbmcpOiB2b2lkO1xufVxuXG4vKiogQW4gb3BlbiBmaWxlJ3MgbGluZXMsIG51bGwgd2hlbiBpdCBpcyBub3QgdGV4dCBhZnRlciBhbGwsIG9yIHdoeSB0aGV5IGNvdWxkIG5vdCBiZSByZWFkLiAqL1xudHlwZSBMaW5lcyA9IExpbmVbXSB8IG51bGwgfCBzdHJpbmc7XG4vKiogV2hhdCBpcyBrZXB0IG9mIGEgY29weSB3aGlsZSBhbm90aGVyIG9uZSBpcyBzaG93bi4gKi9cbmludGVyZmFjZSBLZXB0IHtcbiAgb3BlbjogU2V0PHN0cmluZz47XG4gIHNjcm9sbDogbnVtYmVyO1xuICBsaW1pdDogbnVtYmVyO1xufVxuLyoqIFdoYXQgaXMgb24gc2hvdy4gKi9cbnR5cGUgRmlsZXMgPSB7IGlzOiAnZmlsZXMnOyBjb3B5OiBDb3B5OyBjaGFuZ2VzOiBDaGFuZ2VzOyBsaW5lczogTWFwPHN0cmluZywgTGluZXM+OyBzaGFyZWQ6IFNoYXJlZCB9O1xudHlwZSBTaG93biA9IHsgaXM6ICdsb2FkaW5nJyB8ICdnb25lJyB8ICduby1naXQnIHwgJ25vbmUnIH0gfCB7IGlzOiAnZXJyb3InOyBlcnJvcjogc3RyaW5nIH0gfCBGaWxlcztcblxuLyoqIFdoZXRoZXIgdHdvIHJlYWRpbmdzIGZvdW5kIHRoZSBzYW1lLCBieSB0aGUgbGluZXMgb2YgdGhlIGZpbGVzIG9wZW4gaW4gZWl0aGVyLiAqL1xuZnVuY3Rpb24gc2FtZShhOiBGaWxlcywgYjogRmlsZXMpOiBib29sZWFuIHtcbiAgY29uc3QgbGluZXMgPSAoZjogRmlsZXMpID0+IEpTT04uc3RyaW5naWZ5KFsuLi5mLmxpbmVzXS5zb3J0KChbeF0sIFt5XSkgPT4gKHggPCB5ID8gLTEgOiAxKSkpO1xuICByZXR1cm4gYS5jb3B5LnBhdGggPT09IGIuY29weS5wYXRoICYmIEpTT04uc3RyaW5naWZ5KFthLmNoYW5nZXMsIGEuc2hhcmVkXSkgPT09IEpTT04uc3RyaW5naWZ5KFtiLmNoYW5nZXMsIGIuc2hhcmVkXSkgJiYgbGluZXMoYSkgPT09IGxpbmVzKGIpO1xufVxuXG5jb25zdCBJQ09OOiBSZWNvcmQ8S2luZCwgeyBpY29uOiBzdHJpbmc7IGxhYmVsOiBzdHJpbmcgfT4gPSB7XG4gIG5ldzogeyBpY29uOiAnZmlsZS1wbHVzJywgbGFiZWw6ICdOZXcnIH0sXG4gIGNoYW5nZWQ6IHsgaWNvbjogJ2ZpbGUtcGVuJywgbGFiZWw6ICdDaGFuZ2VkJyB9LFxuICBkZWxldGVkOiB7IGljb246ICdmaWxlLW1pbnVzJywgbGFiZWw6ICdEZWxldGVkJyB9LFxuICByZW5hbWVkOiB7IGljb246ICdmaWxlLXN5bWxpbmsnLCBsYWJlbDogJ1JlbmFtZWQnIH0sXG59O1xuY29uc3QgbWFueSA9IChuOiBudW1iZXIsIG9uZTogc3RyaW5nKSA9PiBgJHtuLnRvTG9jYWxlU3RyaW5nKCdlbicpfSAke29uZX0ke24gPT09IDEgPyAnJyA6ICdzJ31gO1xuZXhwb3J0IGNvbnN0IGNvdW50cyA9IChhZGRlZDogbnVtYmVyLCByZW1vdmVkOiBudW1iZXIpID0+IFthZGRlZCAmJiBgKyR7YWRkZWQudG9Mb2NhbGVTdHJpbmcoJ2VuJyl9YCwgcmVtb3ZlZCAmJiBgXHUyMjEyJHtyZW1vdmVkLnRvTG9jYWxlU3RyaW5nKCdlbicpfWBdLmZpbHRlcihCb29sZWFuKS5qb2luKCcgJyk7XG5jb25zdCB3b3JkcyA9IChlOiB1bmtub3duKSA9PiAoZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpKTtcblxuZXhwb3J0IGNsYXNzIENoYW5nZXNWaWV3IGV4dGVuZHMgSXRlbVZpZXcge1xuICAvKiogVGhlIGZvbGRlciBvZiB0aGUgcGlja2VkIGNvcHk7IHVudGlsIG9uZSBpcyBwaWNrZWQsIHRoZSBmaXJzdCBvZiB0aGUgbGlzdCBvbmNlIHRoYXQgaXMgcmVhZC4gKi9cbiAgcHJpdmF0ZSBjb3B5ID0gJyc7XG4gIC8qKiBUaGUga2V5IG9mIGEgZmlsZSB0byBvcGVuIGFuZCBzY3JvbGwgdG8gb25jZSB0aGUgZmlsZXMgYXJlIGRyYXduLiAqL1xuICBwcml2YXRlIGdvYWwgPSAnJztcbiAgcHJpdmF0ZSBjb3BpZXM6IENvcHlbXSA9IFtdO1xuICBwcml2YXRlIHNob3duOiBTaG93biA9IHsgaXM6ICdsb2FkaW5nJyB9O1xuICBwcml2YXRlIGtlcHQgPSBuZXcgTWFwPHN0cmluZywgS2VwdD4oKTtcbiAgcHJpdmF0ZSB0b3BFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBib2R5RWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgdG9wRHJhd24gPSAnJztcbiAgLyoqIFRoZSBib3hlcyB0aGF0IHdlcmUgb3BlbmVkLCBieSB3b3JrdHJlZS4gKi9cbiAgcHJpdmF0ZSBkcmFmdHMgPSBuZXcgTWFwPHN0cmluZywgRHJhZnRbXT4oKTtcbiAgLyoqIFRoZSBjb21tZW50cyBvZiBlYWNoIGZpbGUgdGhhdCBpcyBkcmF3biBvcGVuLCBieSBpdHMga2V5LiAqL1xuICBwcml2YXRlIG5vdGVzID0gbmV3IE1hcDxzdHJpbmcsIEZpbGVOb3Rlcz4oKTtcbiAgLyoqIFRoZSB0aWNrZXQgdGhlIGZpbGVzIGFyZSBkcmF3biBmb3IsIHNvIHRoZWlyIGNvbW1lbnQgYnV0dG9ucyBjb21lIGFuZCBnbyB3aXRoIGl0LiAqL1xuICBwcml2YXRlIGRyYXduRm9yID0gJyc7XG4gIC8qKiBFbmRzIHRoZSByZWFkaW5nIHVuZGVyIHdheS4gKi9cbiAgcHJpdmF0ZSByZWFkaW5nOiBBYm9ydENvbnRyb2xsZXIgfCBudWxsID0gbnVsbDtcbiAgLyoqIExvb2tzIGZvciB3aG8gZWxzZSBjaGFuZ2VzIHRoZSBmaWxlcy4gSXQgY2FuIGdvIG9uIGFmdGVyIHRoZSByZWFkaW5nLiAqL1xuICBwcml2YXRlIGNoZWNrID0gbmV3IENoZWNrKCgpID0+IHRoaXMuaG9zdC50aWNrZXRzKCkpO1xuICAvKiogVGhlIGNoZWNrIG9mIHRoZSBsYXN0IHJlYWRpbmcsIHdoZW4gdGhlIGZpbGVzIGRpZCBub3Qgd2FpdCBmb3IgaXQuICovXG4gIHByaXZhdGUgbGF0ZTogUHJvbWlzZTxTaGFyZWQgfCBudWxsPiB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKGxlYWY6IFdvcmtzcGFjZUxlYWYsIHByaXZhdGUgaG9zdDogVmlld0hvc3QpIHtcbiAgICBzdXBlcihsZWFmKTtcbiAgfVxuXG4gIGdldFZpZXdUeXBlKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIFZJRVdfVFlQRTtcbiAgfVxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiAnQ2hhbmdlcyc7XG4gIH1cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAnZmlsZS1kaWZmJztcbiAgfVxuXG4gIGdldFN0YXRlKCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgICByZXR1cm4geyAuLi4odGhpcy5jb3B5ID8geyBjb3B5OiB0aGlzLmNvcHkgfSA6IHt9KSwgLi4uKHRoaXMuZ29hbCA/IHsgZmlsZTogdGhpcy5nb2FsIH0gOiB7fSkgfTtcbiAgfVxuXG4gIGFzeW5jIHNldFN0YXRlKHN0YXRlOiBhbnksIHJlc3VsdDogVmlld1N0YXRlUmVzdWx0KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgY29weSA9IHR5cGVvZiBzdGF0ZT8uY29weSA9PT0gJ3N0cmluZycgPyBzdGF0ZS5jb3B5IDogJyc7XG4gICAgY29uc3QgZ29hbCA9IHR5cGVvZiBzdGF0ZT8uZmlsZSA9PT0gJ3N0cmluZycgPyBzdGF0ZS5maWxlIDogJyc7XG4gICAgaWYgKGNvcHkgJiYgKGNvcHkgIT09IHRoaXMuY29weSB8fCBnb2FsKSkge1xuICAgICAgdGhpcy5nb2FsID0gZ29hbDtcbiAgICAgIGlmIChjb3B5ICE9PSB0aGlzLmNvcHkpIHtcbiAgICAgICAgdGhpcy5rZWVwU2Nyb2xsKCk7XG4gICAgICAgIHRoaXMuY29weSA9IGNvcHk7XG4gICAgICAgIHRoaXMuc2hvd24gPSB7IGlzOiAnbG9hZGluZycgfTtcbiAgICAgICAgdGhpcy5kcmF3KCk7XG4gICAgICB9XG4gICAgICB0aGlzLnJlYWRBZ2FpbigpO1xuICAgIH1cbiAgICByZXN1bHQuaGlzdG9yeSA9IHRydWU7XG4gICAgYXdhaXQgc3VwZXIuc2V0U3RhdGUoc3RhdGUsIHJlc3VsdCk7XG4gIH1cblxuICBhc3luYyBvbk9wZW4oKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5jb250ZW50RWwuZW1wdHkoKTtcbiAgICB0aGlzLmNvbnRlbnRFbC5hZGRDbGFzcygnY2hhbmdlcy12aWV3Jyk7XG4gICAgdGhpcy50b3BFbCA9IHRoaXMuY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ2NoYW5nZXMtdG9wJyB9KTtcbiAgICB0aGlzLmJvZHlFbCA9IHRoaXMuY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ2NoYW5nZXMtYm9keScgfSk7XG4gICAgdGhpcy50b3BEcmF3biA9ICcnO1xuICAgIHRoaXMuZHJhdygpO1xuICAgIHRoaXMucmVhZEFnYWluKCk7XG4gIH1cblxuICBhc3luYyBvbkNsb3NlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMucmVhZGluZz8uYWJvcnQoKTtcbiAgICB0aGlzLmNoZWNrLnN0b3AoKTtcbiAgICB0aGlzLnJlYWRpbmcgPSBudWxsO1xuICAgIHRoaXMudG9wRWwgPSB0aGlzLmJvZHlFbCA9IG51bGw7XG4gIH1cblxuICB0aWNrZXRzQ2hhbmdlZCgpOiB2b2lkIHtcbiAgICB0aGlzLmNoZWNrQWdhaW4oKTtcbiAgICBpZiAodGhpcy5zaG93bi5pcyAhPT0gJ2ZpbGVzJyB8fCAodGhpcy50aWNrZXQoKT8uaWQgPz8gJycpID09PSB0aGlzLmRyYXduRm9yKSByZXR1cm4gdGhpcy5kcmF3VG9wKCk7XG4gICAgdGhpcy5rZWVwU2Nyb2xsKCk7XG4gICAgdGhpcy5kcmF3KCk7XG4gIH1cblxuICBjb21tZW50c0NoYW5nZWQocGF0aDogc3RyaW5nKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2hvd24uaXMgIT09ICdmaWxlcycgfHwgdGhpcy5zaG93bi5jb3B5LnBhdGggIT09IHBhdGggfHwgIXRoaXMuYm9keUVsKSByZXR1cm47XG4gICAga2VlcEZvY3VzKHRoaXMuYm9keUVsLCAoKSA9PiB0aGlzLmRyYXdOb3RlcygpKTtcbiAgICB0aGlzLmRyYXdUb3AoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd05vdGVzKCk6IHZvaWQge1xuICAgIGZvciAoY29uc3Qgbm90ZXMgb2YgWy4uLnRoaXMubm90ZXMudmFsdWVzKCldKSBub3Rlcy5kcmF3KCk7XG4gIH1cblxuICAvKiogVGhlIHRpY2tldCBjb21tZW50cyBvbiB0aGUgY29weSBvbiBzaG93IGdvIHRvLCBvciBudWxsOiB0aGUgcHJvamVjdCBpdHNlbGYsIG5vIG9wZW4gdGlja2V0LCBvciBubyB3b3JrIHF1ZXVlLiAqL1xuICBwcml2YXRlIHRpY2tldCgpOiBUaWNrZXQgfCBudWxsIHtcbiAgICBpZiAodGhpcy5zaG93bi5pcyAhPT0gJ2ZpbGVzJyB8fCB0aGlzLnNob3duLmNvcHkucHJvamVjdCB8fCAhdGhpcy5ob3N0LmNhblJlcGx5KCkpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IHRpY2tldCA9IHRpY2tldHNPZih0aGlzLnNob3duLmNvcHkubmFtZSwgdGhpcy5ob3N0LnRpY2tldHMoKSlbMF07XG4gICAgcmV0dXJuIHRpY2tldCAmJiAhaXNDbG9zZWQodGlja2V0KSA/IHRpY2tldCA6IG51bGw7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHNlbmQocGF0aDogc3RyaW5nLCB0aWNrZXQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHsgaG9zdCB9ID0gdGhpcztcbiAgICBjb25zdCBzZW50ID0gaG9zdC5jb21tZW50cy5vZihwYXRoKTtcbiAgICBpZiAoIXNlbnQubGVuZ3RoIHx8IGhvc3Quc2VuZGluZy5oYXMocGF0aCkpIHJldHVybjtcbiAgICBob3N0LnNlbmRpbmcuYWRkKHBhdGgpO1xuICAgIGhvc3QuY29tbWVudHNDaGFuZ2VkKHBhdGgpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBub3RlID0gYXdhaXQgaG9zdC5yZXBseSh0aWNrZXQsIG1lc3NhZ2Uoc2VudCkpO1xuICAgICAgaG9zdC5jb21tZW50cy5yZW1vdmUocGF0aCwgc2VudCk7XG4gICAgICBpZiAobm90ZSkgdWkubm90aWNlKG5vdGUsIHsgdGltZW91dE1zOiAxNV8wMDAgfSk7XG4gICAgICBlbHNlIHVpLm5vdGljZShgJHttYW55KHNlbnQubGVuZ3RoLCAnY29tbWVudCcpfSBzZW50IHRvICR7dGlja2V0fS5gLCB7IGtpbmQ6ICdzdWNjZXNzJyB9KTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICB1aS5ub3RpY2UoYENvdWxkIG5vdCBzZW5kIHRoZSBjb21tZW50cywgc28gdGhleSBhcmUgc3RpbGwgaGVyZS4gJHt3b3JkcyhlKX1gLCB7IGtpbmQ6ICdlcnJvcicsIHRpbWVvdXRNczogMTVfMDAwIH0pO1xuICAgIH0gZmluYWxseSB7XG4gICAgICBob3N0LnNlbmRpbmcuZGVsZXRlKHBhdGgpO1xuICAgICAgaG9zdC5jb21tZW50c0NoYW5nZWQocGF0aCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBrZXB0T2YocGF0aDogc3RyaW5nKTogS2VwdCB8IHVuZGVmaW5lZCB7XG4gICAgcmV0dXJuIHRoaXMua2VwdC5nZXQocGF0aCk7XG4gIH1cblxuICBwcml2YXRlIGtlZXBTY3JvbGwoKTogdm9pZCB7XG4gICAgY29uc3Qga2VwdCA9IHRoaXMuc2hvd24uaXMgPT09ICdmaWxlcycgJiYgdGhpcy5rZXB0T2YodGhpcy5zaG93bi5jb3B5LnBhdGgpO1xuICAgIGlmIChrZXB0ICYmIHRoaXMuYm9keUVsKSBrZXB0LnNjcm9sbCA9IHRoaXMuYm9keUVsLnNjcm9sbFRvcDtcbiAgfVxuXG4gIC8qKiBSZWFkcyBldmVyeXRoaW5nIGFnYWluLiBXaGF0IGlzIG9uIHNob3cgc3RheXMgdW50aWwgdGhlIG5ldyByZWFkaW5nIGlzIGNvbXBsZXRlLiAqL1xuICBwcml2YXRlIHJlYWRBZ2FpbigpOiB2b2lkIHtcbiAgICB0aGlzLnJlYWRpbmc/LmFib3J0KCk7XG4gICAgdGhpcy5jaGVjay5zdG9wKCk7XG4gICAgY29uc3QgbWluZSA9ICh0aGlzLnJlYWRpbmcgPSBuZXcgQWJvcnRDb250cm9sbGVyKCkpO1xuICAgIGNvbnN0IHJ1biA9IHJ1blVudGlsKG1pbmUuc2lnbmFsKTtcbiAgICB0aGlzLmRyYXdUb3AoKTtcbiAgICAvLyBSZXN0b3JlZCB3aXRoIHRoZSB3aW5kb3c6IHRoZSB0aWNrZXRzIGFyZSBrbm93biBvbmNlIHRoZSBsYXlvdXQgaXMgYmFjay5cbiAgICB0aGlzLmFwcC53b3Jrc3BhY2Uub25MYXlvdXRSZWFkeShhc3luYyAoKSA9PiB7XG4gICAgICBpZiAobWluZS5zaWduYWwuYWJvcnRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgbmV4dCA9IGF3YWl0IHRoaXMucmVhZChydW4pLmNhdGNoKChlOiB1bmtub3duKTogU2hvd24gPT4gKHRoaXMuY29weSAmJiAhZXhpc3RzU3luYyh0aGlzLmNvcHkpID8geyBpczogJ2dvbmUnIH0gOiB7IGlzOiAnZXJyb3InLCBlcnJvcjogd29yZHMoZSkgfSkpO1xuICAgICAgaWYgKG1pbmUuc2lnbmFsLmFib3J0ZWQpIHJldHVybjtcbiAgICAgIHRoaXMucmVhZGluZyA9IG51bGw7XG4gICAgICB0aGlzLmtlZXBTY3JvbGwoKTtcbiAgICAgIC8vIE5vdGhpbmcgdG8gZHJhdyBhZ2Fpbjogd2hhdCBpcyBvcGVuLCBzZWxlY3RlZCBhbmQgc2Nyb2xsZWQgdG8gc3RheXMgYXMgaXQgaXMsIGFsc28gYSBmaWxlIHRoYXQgaXMgYmVpbmcgb3BlbmVkLlxuICAgICAgaWYgKCF0aGlzLmdvYWwgJiYgbmV4dC5pcyA9PT0gJ2ZpbGVzJyAmJiB0aGlzLnNob3duLmlzID09PSAnZmlsZXMnICYmIHNhbWUodGhpcy5zaG93biwgbmV4dCkpIHRoaXMuZHJhd1RvcCgpO1xuICAgICAgZWxzZSB7XG4gICAgICAgIHRoaXMuaG9sZCgoKSA9PiB7XG4gICAgICAgICAgdGhpcy5zaG93biA9IG5leHQ7XG4gICAgICAgICAgdGhpcy5kcmF3KCk7XG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgICAgdm9pZCB0aGlzLmxhdGU/LnRoZW4oKHNoYXJlZCkgPT4gdGhpcy5tYXJrKHNoYXJlZCkpO1xuICAgICAgdGhpcy5jaGVja0FnYWluKCk7XG4gICAgfSk7XG4gIH1cblxuICAvKiogQ2hlY2tzIGFnYWluIHdoZW4gdGlja2V0cyB3ZXJlIGZpbmlzaGVkLCBzdGFydGVkIG9yIHJlYWQgc2luY2UgdGhlIGxhc3QgY2hlY2suICovXG4gIHByaXZhdGUgY2hlY2tBZ2FpbigpOiB2b2lkIHtcbiAgICBjb25zdCB7IHNob3duIH0gPSB0aGlzO1xuICAgIGlmICh0aGlzLnJlYWRpbmcgfHwgc2hvd24uaXMgIT09ICdmaWxlcycgfHwgIXRoaXMuY2hlY2suc3RhbGUoc2hvd24uY29weSwgdGhpcy5jb3BpZXMpKSByZXR1cm47XG4gICAgdm9pZCB0aGlzLmNoZWNrLnN0YXJ0KHNob3duLmNvcHksIHNob3duLmNoYW5nZXMsIHRoaXMuY29waWVzKS50aGVuKChzaGFyZWQpID0+IHRoaXMubWFyayhzaGFyZWQpKTtcbiAgfVxuXG4gIC8qKiBNYXJrcyB0aGUgZmlsZXMgdGhhdCBhcmUgb24gc2hvdyBhbHJlYWR5LiAqL1xuICBwcml2YXRlIG1hcmsoc2hhcmVkOiBTaGFyZWQgfCBudWxsKTogdm9pZCB7XG4gICAgY29uc3QgeyBzaG93biB9ID0gdGhpcztcbiAgICBpZiAoIXNoYXJlZCB8fCBzaG93bi5pcyAhPT0gJ2ZpbGVzJyB8fCBKU09OLnN0cmluZ2lmeShzaG93bi5zaGFyZWQpID09PSBKU09OLnN0cmluZ2lmeShzaGFyZWQpKSByZXR1cm47XG4gICAgdGhpcy5rZWVwU2Nyb2xsKCk7XG4gICAgdGhpcy5ob2xkKCgpID0+IHtcbiAgICAgIHNob3duLnNoYXJlZCA9IHNoYXJlZDtcbiAgICAgIHRoaXMuZHJhdygpO1xuICAgIH0pO1xuICB9XG5cbiAgLyoqIFJ1bnMgYGRyYXdgLCBhbmQga2VlcHMgdGhlIGZpbGVzIGluIHNpZ2h0IHdoZXJlIHRoZXkgYXJlIHdoZW4gb3RoZXJzIGNvbWUgYmVmb3JlIHRoZW0uIE5vdCB3aGVuIG5vdGhpbmcgd2FzIHNjcm9sbGVkLCBvciBhIGZpbGUgd2FzIGFza2VkIGZvci4gKi9cbiAgcHJpdmF0ZSBob2xkKGRyYXc6ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgICBjb25zdCBib2R5ID0gdGhpcy5ib2R5RWw7XG4gICAgY29uc3QgdG9wID0gKCkgPT4gYm9keSEuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkudG9wO1xuICAgIGNvbnN0IG1hcmtlZCA9IChrZXk6IHN0cmluZykgPT4gdGhpcy5zaG93bi5pcyA9PT0gJ2ZpbGVzJyAmJiAhIXRoaXMuc2hvd24uc2hhcmVkLmZpbGVzW2tleV07XG4gICAgY29uc3Qgcm93cyA9IGJvZHkgJiYgYm9keS5zY3JvbGxUb3AgPiAwICYmICF0aGlzLmdvYWwgPyBBcnJheS5mcm9tKGJvZHkucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJ1tkYXRhLWZpbGVdJykpLmZpbHRlcigoZWwpID0+IGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLmJvdHRvbSA+IHRvcCgpKSA6IFtdO1xuICAgIGNvbnN0IHdhcyA9IHJvd3MubWFwKChlbCkgPT4gKHsga2V5OiBlbC5kYXRhc2V0LmZpbGUhLCBhdDogZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkudG9wIC0gdG9wKCksIG1hcmtlZDogbWFya2VkKGVsLmRhdGFzZXQuZmlsZSEpIH0pKTtcbiAgICBkcmF3KCk7XG4gICAgLy8gT25lIHRoYXQgZ290IG9yIGxvc3QgaXRzIG1hcmsgd2VudCB0byBhbm90aGVyIHBsYWNlIGl0c2VsZi5cbiAgICBjb25zdCBzdGlsbCA9IHdhcy5maW5kKChyKSA9PiByLm1hcmtlZCA9PT0gbWFya2VkKHIua2V5KSAmJiB0aGlzLmZpbGVFbChyLmtleSkpO1xuICAgIGlmIChzdGlsbCkgYm9keSEuc2Nyb2xsVG9wICs9IHRoaXMuZmlsZUVsKHN0aWxsLmtleSkhLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLnRvcCAtIHRvcCgpIC0gc3RpbGwuYXQ7XG4gIH1cblxuICBwcml2YXRlIGZpbGVFbCA9IChrZXk6IHN0cmluZykgPT4gdGhpcy5ib2R5RWw/LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KGBbZGF0YS1maWxlPVwiJHtDU1MuZXNjYXBlKGtleSl9XCJdYCkgPz8gbnVsbDtcblxuICBwcml2YXRlIGFzeW5jIHJlYWQocnVuOiBSdW4pOiBQcm9taXNlPFNob3duPiB7XG4gICAgY29uc3QgbGlzdGVkID0gYXdhaXQgbGlzdENvcGllcyhydW4sIHRoaXMuaG9zdC5yb290KCkpO1xuICAgIGlmICgnbm9HaXQnIGluIGxpc3RlZCkgcmV0dXJuIHsgaXM6ICduby1naXQnIH07XG4gICAgaWYgKCdlcnJvcicgaW4gbGlzdGVkKSByZXR1cm4geyBpczogJ2Vycm9yJywgZXJyb3I6IGxpc3RlZC5lcnJvciB9O1xuICAgIHRoaXMuY29waWVzID0gbGlzdGVkLmxpc3Q7XG4gICAgaWYgKCF0aGlzLmNvcHkpIHRoaXMuY29weSA9IGxpc3RlZC5saXN0WzBdPy5wYXRoID8/ICcnO1xuICAgIGlmICghdGhpcy5jb3B5KSByZXR1cm4geyBpczogJ25vbmUnIH07XG4gICAgY29uc3QgY29weSA9IGxpc3RlZC5saXN0LmZpbmQoKGMpID0+IGMucGF0aCA9PT0gdGhpcy5jb3B5KTtcbiAgICBpZiAoIWNvcHkpIHJldHVybiB7IGlzOiAnZ29uZScgfTtcbiAgICBjb25zdCBjaGFuZ2VzID0gYXdhaXQgcmVhZENoYW5nZXMocnVuLCBjb3B5LCBsaXN0ZWQubGlzdCk7XG4gICAgY29uc3QgY2hlY2sgPSB0aGlzLmNoZWNrLnN0YXJ0KGNvcHksIGNoYW5nZXMsIHRoaXMuY29waWVzKTtcbiAgICBjb25zdCBiZWZvcmUgPSB0aGlzLnNob3duLmlzID09PSAnZmlsZXMnICYmIHRoaXMuc2hvd24uY29weS5wYXRoID09PSBjb3B5LnBhdGggPyB0aGlzLnNob3duLnNoYXJlZCA6IE5PVEhJTkc7XG4gICAgY29uc3QgZm91bmQgPSBhd2FpdCBQcm9taXNlLnJhY2UoW2NoZWNrLCBuZXcgUHJvbWlzZTxudWxsPigoZG9uZSkgPT4gc2V0VGltZW91dChkb25lLCBXQUlULCBudWxsKSldKTtcbiAgICAvLyBJdCB0YWtlcyBsb25nZXI6IHRoZSBmaWxlcyBhcmUgc2hvd24gbWVhbndoaWxlLCBhbmQgbWFya2VkIHdoZW4gaXQgaXMgZG9uZS5cbiAgICB0aGlzLmxhdGUgPSBmb3VuZCA/IG51bGwgOiBjaGVjaztcbiAgICBjb25zdCBzaGFyZWQgPSBmb3VuZCA/PyBiZWZvcmU7XG4gICAgY29uc3QgZmlyc3QgPSBpbk9yZGVyKGNoYW5nZXMuZmlsZXMsIHNoYXJlZCkuZmluZCgoZikgPT4gIWYuY2xvc2VkKTtcbiAgICBjb25zdCBnb2FsID0gY2hhbmdlcy5maWxlcy5maW5kKChmKSA9PiBmLmtleSA9PT0gdGhpcy5nb2FsKTtcbiAgICAvLyBUaGUgZmlyc3QgZmlsZSBzdGFydHMgb3Blbiwgb3IgdGhlIG9uZSB0aGF0IHdhcyBhc2tlZCBmb3IsIGFuZCBzbyBkb2VzIGVhY2ggd2l0aCBhIGNvbW1lbnQgdGhhdCBpcyBub3Qgc2VudCB5ZXQuXG4gICAgaWYgKCF0aGlzLmtlcHQuaGFzKGNvcHkucGF0aCkgJiYgKGdvYWwgPz8gZmlyc3QpKSB7XG4gICAgICBjb25zdCBub3RlZCA9IHRoaXMuaG9zdC5jb21tZW50cy5vZihjb3B5LnBhdGgpLm1hcCgoYykgPT4gYy5rZXkpO1xuICAgICAgdGhpcy5rZXB0LnNldChjb3B5LnBhdGgsIHsgb3BlbjogbmV3IFNldChbKGdvYWwgPz8gZmlyc3QpIS5rZXksIC4uLm5vdGVkXSksIHNjcm9sbDogMCwgbGltaXQ6IEZJTEVTIH0pO1xuICAgIH0gZWxzZSBpZiAoZ29hbCkgdGhpcy5rZXB0T2YoY29weS5wYXRoKT8ub3Blbi5hZGQoZ29hbC5rZXkpO1xuICAgIGNvbnN0IGxpbmVzID0gbmV3IE1hcDxzdHJpbmcsIExpbmVzPigpO1xuICAgIC8vIEZpbGVzIGNhbiBiZSBvcGVuZWQgYW5kIGNsb3NlZCB3aGlsZSB0aGlzIHJlYWRzLCBzbyBpdCBsb29rcyBhZ2FpbiB1bnRpbCBpdCBoYXMgZXZlcnkgb3BlbiBvbmUuXG4gICAgY29uc3QgaXNPcGVuID0gKGtleTogc3RyaW5nKSA9PiAhIXRoaXMua2VwdE9mKGNvcHkucGF0aCk/Lm9wZW4uaGFzKGtleSk7XG4gICAgZm9yICg7Oykge1xuICAgICAgY29uc3QgbWlzc2luZyA9IGNoYW5nZXMuZmlsZXMuZmlsdGVyKChmKSA9PiAhZi5jbG9zZWQgJiYgaXNPcGVuKGYua2V5KSAmJiAhbGluZXMuaGFzKGYua2V5KSk7XG4gICAgICBpZiAoIW1pc3NpbmcubGVuZ3RoKSBicmVhaztcbiAgICAgIGF3YWl0IHBvb2wobWlzc2luZywgOCwgYXN5bmMgKGYpID0+IHtcbiAgICAgICAgbGluZXMuc2V0KGYua2V5LCBhd2FpdCByZWFkTGluZXMocnVuLCBjb3B5LCBjaGFuZ2VzLmJhc2UsIGYpLmNhdGNoKHdvcmRzKSk7XG4gICAgICB9KTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBrZXkgb2YgbGluZXMua2V5cygpKSBpZiAoIWlzT3BlbihrZXkpKSBsaW5lcy5kZWxldGUoa2V5KTtcbiAgICByZXR1cm4geyBpczogJ2ZpbGVzJywgY29weSwgY2hhbmdlcywgbGluZXMsIHNoYXJlZCB9O1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3KCk6IHZvaWQge1xuICAgIGNvbnN0IGJvZHkgPSB0aGlzLmJvZHlFbDtcbiAgICBpZiAoIWJvZHkpIHJldHVybjtcbiAgICB0aGlzLmRyYXdUb3AoKTtcbiAgICBjb25zdCB7IHNob3duIH0gPSB0aGlzO1xuICAgIGNvbnN0IGZvY3VzZWQgPSAoYm9keS5vd25lckRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgYXMgSFRNTEVsZW1lbnQgfCBudWxsKT8uY2xvc2VzdDxIVE1MRWxlbWVudD4oJ1tkYXRhLWZpbGVdJyk/LmRhdGFzZXQuZmlsZTtcbiAgICAvLyBIb3cgZmFyIFwiU2hvdyBtb3JlIGxpbmVzXCIgd2FzIGZvbGxvd2VkIGluIGVhY2ggb3BlbiBmaWxlLlxuICAgIGNvbnN0IGRyYXduID0gbmV3IE1hcChBcnJheS5mcm9tKGJvZHkucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJ1tkYXRhLWZpbGVdJykpLm1hcCgoZWwpID0+IFtlbC5kYXRhc2V0LmZpbGUhLCBlbC5xdWVyeVNlbGVjdG9yQWxsKCcuaGVsLWRpZmYtbGluZSwgLmhlbC1kaWZmLWdhcCcpLmxlbmd0aF0pKTtcbiAgICB0aGlzLmRyYXduRm9yID0gdGhpcy50aWNrZXQoKT8uaWQgPz8gJyc7XG4gICAgY29uc3QgYmFjayA9IGtlZXBGb2N1cyhib2R5LCAoKSA9PiB0aGlzLmRyYXdCb2R5KGJvZHksIGRyYXduKSk7XG4gICAgaWYgKGZvY3VzZWQgJiYgIWJhY2spIGJvZHkucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oYFtkYXRhLWZpbGU9XCIke0NTUy5lc2NhcGUoZm9jdXNlZCl9XCJdIC5oZWwtY2FyZC1oZWFkYCk/LmZvY3VzKHsgcHJldmVudFNjcm9sbDogdHJ1ZSB9KTtcbiAgICBpZiAoc2hvd24uaXMgPT09ICdsb2FkaW5nJyB8fCAhdGhpcy5nb2FsKSByZXR1cm47XG4gICAgY29uc3QgZ29hbCA9IHRoaXMuZmlsZUVsKHRoaXMuZ29hbCk7XG4gICAgdGhpcy5nb2FsID0gJyc7XG4gICAgaWYgKCFnb2FsKSByZXR1cm47XG4gICAgYm9keS5zY3JvbGxUb3AgKz0gZ29hbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS50b3AgLSBib2R5LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLnRvcDtcbiAgICBnb2FsLnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuaGVsLWNhcmQtaGVhZCcpPy5mb2N1cyh7IHByZXZlbnRTY3JvbGw6IHRydWUgfSk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdCb2R5KGJvZHk6IEhUTUxFbGVtZW50LCBkcmF3bjogUmVhZG9ubHlNYXA8c3RyaW5nLCBudW1iZXI+KTogdm9pZCB7XG4gICAgY29uc3QgeyBzaG93biB9ID0gdGhpcztcbiAgICBib2R5LmVtcHR5KCk7XG4gICAgdGhpcy5ub3Rlcy5jbGVhcigpO1xuICAgIGlmIChzaG93bi5pcyA9PT0gJ2ZpbGVzJykgdGhpcy5kcmF3TG9zdChib2R5LCBzaG93bik7XG4gICAgaWYgKHNob3duLmlzID09PSAnbG9hZGluZycpIHVpLmxvYWRpbmdTdGF0ZShib2R5LCAnUmVhZGluZyB0aGUgY2hhbmdlc1x1MjAyNicpO1xuICAgIGVsc2UgaWYgKHNob3duLmlzID09PSAnbm8tZ2l0JykgdWkuZW1wdHlTdGF0ZShib2R5LCAnVGhpcyBwcm9qZWN0IGlzIG5vdCBpbiBhIGdpdCByZXBvc2l0b3J5LicpO1xuICAgIGVsc2UgaWYgKHNob3duLmlzID09PSAnbm9uZScpIHVpLmVtcHR5U3RhdGUoYm9keSwgJ1RoaXMgcmVwb3NpdG9yeSBoYXMgbm8gZmlsZXMgY2hlY2tlZCBvdXQuJyk7XG4gICAgZWxzZSBpZiAoc2hvd24uaXMgPT09ICdnb25lJykgdWkuZW1wdHlTdGF0ZShib2R5LCB0aGlzLmNvcGllcy5sZW5ndGggPyAnVGhpcyB3b3JrdHJlZSBpcyBubyBsb25nZXIgdGhlcmUuIFBpY2sgYW5vdGhlciBvbmUgYWJvdmUuJyA6ICdUaGlzIHdvcmt0cmVlIGlzIG5vIGxvbmdlciB0aGVyZS4nKTtcbiAgICBlbHNlIGlmIChzaG93bi5pcyA9PT0gJ2Vycm9yJykgdWkuZXJyb3JTdGF0ZShib2R5LCBgQ291bGQgbm90IHJlYWQgdGhlIGNoYW5nZXMuICR7c2hvd24uZXJyb3J9YCwgKCkgPT4gdGhpcy5yZWFkQWdhaW4oKSk7XG4gICAgZWxzZSBpZiAoc2hvd24uaXMgPT09ICdmaWxlcycgJiYgIXNob3duLmNoYW5nZXMuZmlsZXMubGVuZ3RoKSB1aS5lbXB0eVN0YXRlKGJvZHksICdObyBjaGFuZ2VzIHlldC4nKTtcbiAgICBlbHNlIGlmIChzaG93bi5pcyA9PT0gJ2ZpbGVzJykge1xuICAgICAgdGhpcy5kcmF3RmlsZXMoYm9keSwgMCwgZHJhd24pO1xuICAgICAgYm9keS5zY3JvbGxUb3AgPSB0aGlzLmtlcHRPZihzaG93bi5jb3B5LnBhdGgpPy5zY3JvbGwgPz8gMDtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIG5vdGVzSG9zdChwYXRoOiBzdHJpbmcpOiBOb3Rlc0hvc3Qge1xuICAgIGNvbnN0IHsgaG9zdCB9ID0gdGhpcztcbiAgICBpZiAoIXRoaXMuZHJhZnRzLmhhcyhwYXRoKSkgdGhpcy5kcmFmdHMuc2V0KHBhdGgsIFtdKTtcbiAgICByZXR1cm4ge1xuICAgICAgY29tbWVudHM6ICgpID0+IGhvc3QuY29tbWVudHMub2YocGF0aCksXG4gICAgICBkcmFmdHM6IHRoaXMuZHJhZnRzLmdldChwYXRoKSEsXG4gICAgICBjYW46ICEhdGhpcy5kcmF3bkZvcixcbiAgICAgIHB1dDogKGMpID0+IGhvc3QuY29tbWVudHMucHV0KHBhdGgsIGMpLFxuICAgICAgcmVtb3ZlOiAoYykgPT4gaG9zdC5jb21tZW50cy5yZW1vdmUocGF0aCwgW2NdKSxcbiAgICAgIHJlZHJhdzogKCkgPT4gdGhpcy5kcmF3Tm90ZXMoKSxcbiAgICB9O1xuICB9XG5cbiAgLyoqIFRoZSBjb21tZW50cyBvbiBmaWxlcyB0aGF0IGFyZSBub3QgYW1vbmcgdGhlIGNoYW5nZXMgYW55IG1vcmUsIG9yIGhhdmUgbm8gbGluZXMgbm93OiBlYWNoIHVuZGVyIGl0cyBmaWxlJ3MgcGF0aC4gKi9cbiAgcHJpdmF0ZSBkcmF3TG9zdChib2R5OiBIVE1MRWxlbWVudCwgeyBjb3B5LCBjaGFuZ2VzIH06IEZpbGVzKTogdm9pZCB7XG4gICAgY29uc3QgdGhlcmUgPSBuZXcgU2V0KGNoYW5nZXMuZmlsZXMuZmlsdGVyKChmKSA9PiAhZi5jbG9zZWQpLm1hcCgoZikgPT4gZi5rZXkpKTtcbiAgICBjb25zdCBob3N0ID0gdGhpcy5ub3Rlc0hvc3QoY29weS5wYXRoKTtcbiAgICBjb25zdCBsb3N0ID0gbmV3IE1hcChbLi4uaG9zdC5jb21tZW50cygpLCAuLi5ob3N0LmRyYWZ0cy5maWx0ZXIoKGQpID0+IGQub3BlbildLmZpbHRlcigoYSkgPT4gIXRoZXJlLmhhcyhhLmtleSkpLm1hcCgoYSkgPT4gW2Eua2V5LCBhLnBhdGhdKSk7XG4gICAgZm9yIChjb25zdCBba2V5LCBwYXRoXSBvZiBsb3N0KSB7XG4gICAgICBjb25zdCBjYXJkID0gdWkuY2FyZChib2R5LCB7IGNvbXBhY3Q6IHRydWUsIHRpdGxlOiBwYXRoIH0pO1xuICAgICAgY2FyZC5lbC5hZGRDbGFzcygnY2hhbmdlcy1nb25lJyk7XG4gICAgICBjb25zdCBub3RlcyA9IG5ldyBGaWxlTm90ZXMoaG9zdCwgeyBrZXksIHBhdGggfSwgW10sIGNhcmQuYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdjaGFuZ2VzLXRvcC1ub3RlcycgfSksICgpID0+IHtcbiAgICAgICAgY2FyZC5lbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5ub3Rlcy5kZWxldGUoa2V5KTtcbiAgICAgIH0pO1xuICAgICAgdGhpcy5ub3Rlcy5zZXQoa2V5LCBub3Rlcyk7XG4gICAgICBub3Rlcy5kcmF3KCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3VG9wKCk6IHZvaWQge1xuICAgIGNvbnN0IHRvcCA9IHRoaXMudG9wRWw7XG4gICAgaWYgKCF0b3ApIHJldHVybjtcbiAgICBjb25zdCB7IHNob3duLCBjb3BpZXMsIGNvcHkgfSA9IHRoaXM7XG4gICAgY29uc3QgZ2l0ID0gc2hvd24uaXMgIT09ICduby1naXQnO1xuICAgIGNvbnN0IG5hbWVzID0gbGFiZWxzKGdpdCA/IGNvcGllcyA6IFtdLCB0aGlzLmhvc3QudGlja2V0cygpKTtcbiAgICAvLyBUaGUgb25lIG9uIHNob3cgbWF5IGhhdmUgZ29uZSBzaW5jZSBpdCB3YXMgcGlja2VkLlxuICAgIGlmIChnaXQgJiYgY29weSAmJiAhbmFtZXMuaGFzKGNvcHkpKSBuYW1lcy5zZXQoY29weSwgYmFzZW5hbWUoY29weSkpO1xuICAgIGNvbnN0IGJ1c3kgPSAhIXRoaXMucmVhZGluZztcbiAgICBjb25zdCB0aWNrZXQgPSB0aGlzLnRpY2tldCgpO1xuICAgIGNvbnN0IHVuc2VudCA9IHRpY2tldCA/IHRoaXMuaG9zdC5jb21tZW50cy5vZihjb3B5KS5sZW5ndGggOiAwO1xuICAgIGNvbnN0IHNlbmRpbmcgPSB0aGlzLmhvc3Quc2VuZGluZy5oYXMoY29weSk7XG4gICAgY29uc3QgYWxzbyA9IHNob3duLmlzID09PSAnZmlsZXMnID8gc3VtbWFyeShzaG93bi5zaGFyZWQsIGNvcGllcywgdGhpcy5ob3N0LnRpY2tldHMoKSkgOiAnJztcbiAgICBjb25zdCBkcmF3biA9IEpTT04uc3RyaW5naWZ5KFtzaG93bi5pcywgYWxzbywgWy4uLm5hbWVzXSwgY29weSwgYnVzeSwgdW5zZW50LCBzZW5kaW5nLCB0aWNrZXQ/LmlkLCBzaG93bi5pcyA9PT0gJ2ZpbGVzJyAmJiBbc2hvd24uY2hhbmdlcy5maWxlcy5sZW5ndGgsIHNob3duLmNoYW5nZXMuYWRkZWQsIHNob3duLmNoYW5nZXMucmVtb3ZlZCwgc2hvd24uY2hhbmdlcy5jb21taXRzXV0pO1xuICAgIGlmIChkcmF3biA9PT0gdGhpcy50b3BEcmF3bikgcmV0dXJuO1xuICAgIHRoaXMudG9wRHJhd24gPSBkcmF3bjtcbiAgICBjb25zdCBmb2N1c2VkID0gKHRvcC5vd25lckRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgYXMgSFRNTEVsZW1lbnQgfCBudWxsKT8uY2xvc2VzdDxIVE1MRWxlbWVudD4oJ1tkYXRhLWNoYW5nZXMtZm9jdXNdJyk/LmRhdGFzZXQuY2hhbmdlc0ZvY3VzO1xuICAgIHRvcC5lbXB0eSgpO1xuICAgIGNvbnN0IGJhciA9IHRvcC5jcmVhdGVEaXYoeyBjbHM6ICdjaGFuZ2VzLWJhcicgfSk7XG4gICAgaWYgKG5hbWVzLnNpemUpIHtcbiAgICAgIGNvbnN0IHBpY2sgPSB1aS5kcm9wZG93bihiYXIsIHtcbiAgICAgICAgb3B0aW9uczogWy4uLm5hbWVzXS5tYXAoKFt2YWx1ZSwgdGV4dF0pID0+ICh7IHZhbHVlLCB0ZXh0IH0pKSxcbiAgICAgICAgdmFsdWU6IGNvcHksXG4gICAgICAgIGxhYmVsOiAnQ29weSBvZiB0aGUgcHJvamVjdCcsXG4gICAgICAgIGNvbXBhY3Q6IHRydWUsXG4gICAgICAgIG9uQ2hhbmdlOiAocGF0aCkgPT4gdm9pZCB0aGlzLmxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogVklFV19UWVBFLCBhY3RpdmU6IHRydWUsIHN0YXRlOiB7IGNvcHk6IHBhdGggfSB9KSxcbiAgICAgIH0pO1xuICAgICAgcGljay5lbC5kYXRhc2V0LmNoYW5nZXNGb2N1cyA9ICdjb3B5JztcbiAgICAgIHNldFRvb2x0aXAocGljay5lbCwgbmFtZXMuZ2V0KGNvcHkpID8/ICcnKTtcbiAgICB9XG4gICAgY29uc3QgYWdhaW4gPSB1aS5idXR0b24oYmFyLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ3JlZnJlc2gtY3cnLCBsYWJlbDogJ1JlYWQgYWdhaW4nLCBkaXNhYmxlZDogYnVzeSwgb25DbGljazogKCkgPT4gdGhpcy5yZWFkQWdhaW4oKSB9KTtcbiAgICBhZ2Fpbi5lbC5hZGRDbGFzcygnY2hhbmdlcy1hZ2FpbicpO1xuICAgIGFnYWluLmVsLmRhdGFzZXQuY2hhbmdlc0ZvY3VzID0gJ2FnYWluJztcbiAgICBpZiAodGlja2V0ICYmIHVuc2VudCkge1xuICAgICAgY29uc3QgbGFiZWwgPSBgU2VuZCAke21hbnkodW5zZW50LCAnY29tbWVudCcpfSB0byAke3RpY2tldC5pZH1gO1xuICAgICAgY29uc3Qgc2VuZCA9IHVpLmJ1dHRvbihiYXIsIHsgdmFyaWFudDogJ3ByaW1hcnknLCBpY29uOiAnc2VuZCcsIHRleHQ6IHVuc2VudC50b0xvY2FsZVN0cmluZygnZW4nKSwgbGFiZWwsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdGhpcy5zZW5kKGNvcHksIHRpY2tldC5pZCkgfSk7XG4gICAgICBzZW5kLmVsLmFkZENsYXNzKCdjaGFuZ2VzLXNlbmQnKTtcbiAgICAgIHNlbmQuZWwuZGF0YXNldC5jaGFuZ2VzRm9jdXMgPSAnc2VuZCc7XG4gICAgICBzZXRUb29sdGlwKHNlbmQuZWwsIGxhYmVsKTtcbiAgICAgIHNlbmQuc2V0QnVzeShzZW5kaW5nKTtcbiAgICB9XG4gICAgaWYgKHNob3duLmlzID09PSAnZmlsZXMnICYmIHNob3duLmNoYW5nZXMuZmlsZXMubGVuZ3RoKSB7XG4gICAgICBjb25zdCB7IGZpbGVzLCBhZGRlZCwgcmVtb3ZlZCwgY29tbWl0cyB9ID0gc2hvd24uY2hhbmdlcztcbiAgICAgIGNvbnN0IHN1bSA9IHRvcC5jcmVhdGVEaXYoeyBjbHM6ICdjaGFuZ2VzLXN1bScgfSk7XG4gICAgICBjb25zdCBvd24gPSAhc2hvd24uY29weS5wcm9qZWN0ICYmIGNvbW1pdHMgPT09IG51bGwgPyAnbm90IGNvbW1pdHRlZCcgOiBjb21taXRzID8gbWFueShjb21taXRzLCAnY29tbWl0JykgOiAnJztcbiAgICAgIGZvciAoY29uc3QgdGV4dCBvZiBbbWFueShmaWxlcy5sZW5ndGgsICdmaWxlJyksIGNvdW50cyhhZGRlZCwgcmVtb3ZlZCksIG93bl0pIGlmICh0ZXh0KSBzdW0uY3JlYXRlU3Bhbih7IHRleHQgfSk7XG4gICAgfVxuICAgIGlmIChhbHNvICYmIHNob3duLmlzID09PSAnZmlsZXMnKSBkcmF3U3VtbWFyeSh0b3AsIGFsc28sIHNob3duLnNoYXJlZC51bnJlYWQubWFwKChwKSA9PiBuYW1lcy5nZXQocCkgPz8gYmFzZW5hbWUocCkpKTtcbiAgICBpZiAoZm9jdXNlZCkgKHRvcC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PihgW2RhdGEtY2hhbmdlcy1mb2N1cz1cIiR7Zm9jdXNlZH1cIl1gKSA/PyBhZ2Fpbi5lbCkuZm9jdXMoeyBwcmV2ZW50U2Nyb2xsOiB0cnVlIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3RmlsZXMoYm9keTogSFRNTEVsZW1lbnQsIGZyb206IG51bWJlciwgZHJhd246IFJlYWRvbmx5TWFwPHN0cmluZywgbnVtYmVyPik6IHZvaWQge1xuICAgIGlmICh0aGlzLnNob3duLmlzICE9PSAnZmlsZXMnKSByZXR1cm47XG4gICAgY29uc3QgeyBjb3B5LCBjaGFuZ2VzLCBzaGFyZWQgfSA9IHRoaXMuc2hvd247XG4gICAgY29uc3Qga2VwdCA9IHRoaXMua2VwdE9mKGNvcHkucGF0aCk7XG4gICAgY29uc3QgZmlsZXMgPSBpbk9yZGVyKGNoYW5nZXMuZmlsZXMsIHNoYXJlZCk7XG4gICAgY29uc3QgdG8gPSBNYXRoLm1heChrZXB0Py5saW1pdCA/PyBGSUxFUywgZmlsZXMuZmluZExhc3RJbmRleCgoZikgPT4gZi5rZXkgPT09IHRoaXMuZ29hbCB8fCBrZXB0Py5vcGVuLmhhcyhmLmtleSkpICsgMSk7XG4gICAgZm9yIChjb25zdCBmaWxlIG9mIGZpbGVzLnNsaWNlKGZyb20sIHRvKSkgdGhpcy5kcmF3RmlsZShib2R5LCBmaWxlLCBkcmF3bi5nZXQoZmlsZS5rZXkpID8/IDApO1xuICAgIGNvbnN0IGxlZnQgPSBmaWxlcy5sZW5ndGggLSB0bztcbiAgICBpZiAobGVmdCA8PSAwKSByZXR1cm47XG4gICAgY29uc3QgbW9yZSA9IHVpLmJ1dHRvbihib2R5LCB7XG4gICAgICB0ZXh0OiBgU2hvdyAke21hbnkoTWF0aC5taW4oRklMRVMsIGxlZnQpLCAnbW9yZSBmaWxlJyl9YCxcbiAgICAgIGljb246ICdjaGV2cm9uLWRvd24nLFxuICAgICAgb25DbGljazogKCkgPT4ge1xuICAgICAgICBtb3JlLmVsLnJlbW92ZSgpO1xuICAgICAgICBpZiAoa2VwdCkga2VwdC5saW1pdCA9IHRvICsgRklMRVM7XG4gICAgICAgIHRoaXMuZHJhd0ZpbGVzKGJvZHksIHRvLCBuZXcgTWFwKCkpO1xuICAgICAgICAvLyBUaGUgYnV0dG9uIHRoYXQgaGFkIHRoZSBmb2N1cyBpcyBnb25lOiB0aGUgZmlyc3QgZmlsZSBpdCBicm91Z2h0IHRha2VzIGl0LlxuICAgICAgICBib2R5LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCdbZGF0YS1maWxlXSA+IC5oZWwtY2FyZC1oZWFkJylbdG9dPy5mb2N1cyh7IHByZXZlbnRTY3JvbGw6IHRydWUgfSk7XG4gICAgICB9LFxuICAgIH0pO1xuICAgIG1vcmUuZWwuYWRkQ2xhc3MoJ2NoYW5nZXMtbW9yZScpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3RmlsZShib2R5OiBIVE1MRWxlbWVudCwgZmlsZTogRmlsZUNoYW5nZSwgZHJhd246IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnNob3duLmlzICE9PSAnZmlsZXMnKSByZXR1cm47XG4gICAgY29uc3QgeyBzaG93biB9ID0gdGhpcztcbiAgICBjb25zdCBsaW5lcyA9IHNob3duLmxpbmVzLmdldChmaWxlLmtleSk7XG4gICAgY29uc3QgY2FyZCA9IHVpLmRpc2Nsb3N1cmUoYm9keSwge1xuICAgICAgdGl0bGU6IGZpbGUucGF0aCxcbiAgICAgIGNvbXBhY3Q6IHRydWUsXG4gICAgICBzdW1tYXJ5OiBmaWxlLmNsb3NlZCA/PyBjb3VudHMoZmlsZS5hZGRlZCwgZmlsZS5yZW1vdmVkKSxcbiAgICAgIG9wZW46IGxpbmVzICE9PSB1bmRlZmluZWQsXG4gICAgICBvblRvZ2dsZTogKG9wZW4pID0+IHZvaWQgKGZpbGUuY2xvc2VkIHx8IHRvZ2dsZShvcGVuKSksXG4gICAgfSk7XG4gICAgY2FyZC5lbC5kYXRhc2V0LmZpbGUgPSBmaWxlLmtleTtcbiAgICBjb25zdCB7IGljb24sIGxhYmVsIH0gPSBJQ09OW2ZpbGUua2luZF07XG4gICAgY29uc3Qgc2F5cyA9IGZpbGUuZnJvbSA/IGBSZW5hbWVkIGZyb20gJHtmaWxlLmZyb219YCA6IGxhYmVsO1xuICAgIGNvbnN0IHNpZ24gPSBjYXJkLmxlYWQuY3JlYXRlU3Bhbih7IGF0dHI6IHsgcm9sZTogJ2ltZycsICdhcmlhLWxhYmVsJzogc2F5cyB9IH0pO1xuICAgIHNldEljb24oc2lnbiwgaWNvbik7XG4gICAgc2V0VG9vbHRpcChzaWduLCBzYXlzKTtcbiAgICBjb25zdCBwbGFjZXMgPSBzaG93bi5zaGFyZWQuZmlsZXNbZmlsZS5rZXldO1xuICAgIGlmIChwbGFjZXMpIGRyYXdQbGFjZXMoY2FyZC5oZWFkLCBmaWxlLmtleSwgcGxhY2VzLCB0aGlzLmNvcGllcywgdGhpcy5ob3N0LnRpY2tldHMoKSwgKHsgY29weSwga2V5IH0pID0+IHZvaWQgdGhpcy5sZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfVFlQRSwgYWN0aXZlOiB0cnVlLCBzdGF0ZTogeyBjb3B5LCBmaWxlOiBrZXkgfSB9KSk7XG4gICAgaWYgKGZpbGUuY2xvc2VkKSB7XG4gICAgICAvLyBOb3RoaW5nIHRvIG9wZW4sIHNvIGl0cyBoZWFkIGlzIG5vdCBhIGJ1dHRvbi5cbiAgICAgIGNhcmQuZWwuYWRkQ2xhc3MoJ2NoYW5nZXMtY2xvc2VkJyk7XG4gICAgICBmb3IgKGNvbnN0IGEgb2YgWydyb2xlJywgJ3RhYmluZGV4JywgJ2FyaWEtZXhwYW5kZWQnLCAnYXJpYS1jb250cm9scyddKSBjYXJkLmhlYWQucmVtb3ZlQXR0cmlidXRlKGEpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBmaWxsID0gKGdvdDogTGluZXMpID0+IHtcbiAgICAgIGNhcmQuYm9keS5lbXB0eSgpO1xuICAgICAgY29uc3QgdG9wID0gY2FyZC5ib2R5LmNyZWF0ZURpdih7IGNsczogJ2NoYW5nZXMtdG9wLW5vdGVzJyB9KTtcbiAgICAgIGNvbnN0IG5vdGVzID0gbmV3IEZpbGVOb3Rlcyh0aGlzLm5vdGVzSG9zdChzaG93bi5jb3B5LnBhdGgpLCBmaWxlLCBBcnJheS5pc0FycmF5KGdvdCkgPyBnb3QgOiBbXSwgdG9wKTtcbiAgICAgIHRoaXMubm90ZXMuc2V0KGZpbGUua2V5LCBub3Rlcyk7XG4gICAgICBub3Rlcy5kcmF3KCk7XG4gICAgICBpZiAodHlwZW9mIGdvdCA9PT0gJ3N0cmluZycpIHJldHVybiB2b2lkIHVpLmVycm9yU3RhdGUoY2FyZC5ib2R5LCBnb3QsIHVuZGVmaW5lZCwgeyB2YXJpYW50OiAnaW5saW5lJyB9KTtcbiAgICAgIGlmIChmaWxlLmZyb20pIGNhcmQuYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdjaGFuZ2VzLW5vdGUnLCB0ZXh0OiBgUmVuYW1lZCBmcm9tICR7ZmlsZS5mcm9tfWAgfSk7XG4gICAgICBpZiAoZ290Py5zb21lKChsKSA9PiBsLmtpbmQgIT09ICdnYXAnKSkgdWkuZGlmZihjYXJkLmJvZHkuY3JlYXRlRGl2KHsgY2xzOiAnY2hhbmdlcy1jb2RlJyB9KSwgZ290LCB7IGxhYmVsOiBgQ2hhbmdlZCBsaW5lcywgJHtmaWxlLnBhdGh9YCwgbGltaXQ6IE1hdGgubWF4KDIwMCwgZHJhd24sIG5vdGVzLnJlYWNoKCkpLCAuLi5ub3Rlcy5vcHRpb25zKCkgfSk7XG4gICAgICBlbHNlIGlmICghZmlsZS5mcm9tKSBjYXJkLmJvZHkuY3JlYXRlRGl2KHsgY2xzOiAnY2hhbmdlcy1ub3RlJywgdGV4dDogZ290ID09PSBudWxsID8gJ05vdCB0ZXh0JyA6IGZpbGUua2luZCA9PT0gJ2NoYW5nZWQnID8gJ05vIGxpbmVzIGNoYW5nZWQuJyA6ICdUaGlzIGZpbGUgaXMgZW1wdHkuJyB9KTtcbiAgICB9O1xuICAgIGlmIChsaW5lcyAhPT0gdW5kZWZpbmVkKSBmaWxsKGxpbmVzKTtcbiAgICBjb25zdCB0b2dnbGUgPSBhc3luYyAob3BlbjogYm9vbGVhbik6IFByb21pc2U8dm9pZD4gPT4ge1xuICAgICAgY29uc3Qga2VlcCA9IHRoaXMua2VwdE9mKHNob3duLmNvcHkucGF0aCk7XG4gICAgICBjYXJkLnNldE9wZW4ob3Blbik7XG4gICAgICBpZiAoIW9wZW4pIHtcbiAgICAgICAga2VlcD8ub3Blbi5kZWxldGUoZmlsZS5rZXkpO1xuICAgICAgICBzaG93bi5saW5lcy5kZWxldGUoZmlsZS5rZXkpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBrZWVwPy5vcGVuLmFkZChmaWxlLmtleSk7XG4gICAgICBjYXJkLmJvZHkuZW1wdHkoKTtcbiAgICAgIHVpLmxvYWRpbmdTdGF0ZShjYXJkLmJvZHksICdSZWFkaW5nIHRoZSBsaW5lc1x1MjAyNicpO1xuICAgICAgY29uc3QgZ290ID0gYXdhaXQgcmVhZExpbmVzKHJ1bkNvbW1hbmQsIHNob3duLmNvcHksIHNob3duLmNoYW5nZXMuYmFzZSwgZmlsZSkuY2F0Y2god29yZHMpO1xuICAgICAgLy8gQ2xvc2VkLCBvciByZWFkIGFnYWluLCBtZWFud2hpbGUuXG4gICAgICBpZiAodGhpcy5zaG93biAhPT0gc2hvd24gfHwgIWtlZXA/Lm9wZW4uaGFzKGZpbGUua2V5KSkgcmV0dXJuO1xuICAgICAgLy8gVGhlIHdob2xlIHdvcmt0cmVlIHdlbnQgYXdheSB3aGlsZSBpdCB3YXMgb24gc2hvdy5cbiAgICAgIGlmICh0eXBlb2YgZ290ID09PSAnc3RyaW5nJyAmJiAhZXhpc3RzU3luYyhzaG93bi5jb3B5LnBhdGgpKSByZXR1cm4gdGhpcy5yZWFkQWdhaW4oKTtcbiAgICAgIHNob3duLmxpbmVzLnNldChmaWxlLmtleSwgZ290KTtcbiAgICAgIC8vIFRoZSBmaWxlcyB3ZXJlIGRyYXduIGFnYWluIG1lYW53aGlsZSwgd2l0aG91dCB0aGlzIG9uZSdzIGxpbmVzLlxuICAgICAgaWYgKCFjYXJkLmVsLmlzQ29ubmVjdGVkKSByZXR1cm4gdGhpcy5kcmF3KCk7XG4gICAgICBmaWxsKGdvdCk7XG4gICAgfTtcbiAgfVxufVxuIiwgIi8vIFJ1bnMgZ2l0LCBsc29mLCBmaW5kIGFuZCBkdSB3aXRob3V0IGEgc2hlbGwuIEFuIGFwcCBvcGVuZWQgZnJvbSB0aGUgRmluZGVyIGRvZXMgbm90IGluaGVyaXQgdGhlIGxvZ2luIFBBVEgsIHNvIHRoZVxuLy8gdXN1YWwgcGxhY2VzIHRoZXNlIGxpdmUgYXJlIGFkZGVkIGFmdGVyIGl0LlxuaW1wb3J0IHsgZXhlY0ZpbGUgfSBmcm9tICdjaGlsZF9wcm9jZXNzJztcblxuZXhwb3J0IGludGVyZmFjZSBSYW4ge1xuICBjb2RlOiBudW1iZXI7XG4gIHN0ZG91dDogc3RyaW5nO1xuICBzdGRlcnI6IHN0cmluZztcbn1cbmV4cG9ydCBpbnRlcmZhY2UgUnVuT3B0aW9ucyB7XG4gIC8qKiAwIGZvciBubyBsaW1pdC4gKi9cbiAgdGltZW91dD86IG51bWJlcjtcbiAgLyoqIEVuZHMgdGhlIHByb2dyYW0gZWFybHkuICovXG4gIHNpZ25hbD86IEFib3J0U2lnbmFsO1xufVxuZXhwb3J0IHR5cGUgUnVuID0gKGNtZDogc3RyaW5nLCBhcmdzOiBzdHJpbmdbXSwgY3dkOiBzdHJpbmcsIG8/OiBSdW5PcHRpb25zKSA9PiBQcm9taXNlPFJhbj47XG5cbmNvbnN0IEVYVFJBX1BBVEggPSBbJy9vcHQvaG9tZWJyZXcvYmluJywgJy91c3IvbG9jYWwvYmluJywgJy91c3IvYmluJywgJy9iaW4nLCAnL3Vzci9zYmluJ107XG5cbi8qKiBUaGUgZW52aXJvbm1lbnQgd2l0aG91dCB3aGF0IHdvdWxkIHBvaW50IGdpdCBhdCBhbm90aGVyIHJlcG9zaXRvcnkgdGhhbiB0aGUgZm9sZGVyIGl0IHJ1bnMgaW4uICovXG5mdW5jdGlvbiBnaXRFbnYoZW52OiBOb2RlSlMuUHJvY2Vzc0Vudik6IE5vZGVKUy5Qcm9jZXNzRW52IHtcbiAgY29uc3QgeyBHSVRfRElSOiBfZCwgR0lUX1dPUktfVFJFRTogX3csIEdJVF9JTkRFWF9GSUxFOiBfaSwgR0lUX0NPTU1PTl9ESVI6IF9jLCBHSVRfT0JKRUNUX0RJUkVDVE9SWTogX28sIEdJVF9OQU1FU1BBQ0U6IF9uLCBHSVRfUFJFRklYOiBfcCwgLi4ucmVzdCB9ID0gZW52O1xuICBjb25zdCBQQVRIID0gW2Vudi5QQVRILCAuLi5FWFRSQV9QQVRIXS5maWx0ZXIoQm9vbGVhbikuam9pbignOicpO1xuICByZXR1cm4geyAuLi5yZXN0LCBQQVRILCBMQ19BTEw6ICdDJywgR0lUX09QVElPTkFMX0xPQ0tTOiAnMCcsIEdJVF9URVJNSU5BTF9QUk9NUFQ6ICcwJyB9O1xufVxuXG4vKiogTmV2ZXIgcmVqZWN0czogYSBwcm9ncmFtIHRoYXQgZGlkIG5vdCBydW4sIHdhcyBjdXQgb2ZmIG9yIHdhcyBlbmRlZCBoYXMgdGhlIGNvZGUgLTEuICovXG5leHBvcnQgZnVuY3Rpb24gcnVuQ29tbWFuZChjbWQ6IHN0cmluZywgYXJnczogc3RyaW5nW10sIGN3ZDogc3RyaW5nLCBvOiBSdW5PcHRpb25zID0ge30sIGVudjogTm9kZUpTLlByb2Nlc3NFbnYgPSBwcm9jZXNzLmVudik6IFByb21pc2U8UmFuPiB7XG4gIGNvbnN0IGFsbCA9IGNtZCA9PT0gJ2dpdCcgPyBbJy1jJywgJ2NvcmUuZnNtb25pdG9yPWZhbHNlJywgJy1jJywgJ2NvcmUudW50cmFja2VkQ2FjaGU9ZmFsc2UnLCAuLi5hcmdzXSA6IGFyZ3M7XG4gIHJldHVybiBuZXcgUHJvbWlzZSgocmVzb2x2ZSkgPT4ge1xuICAgIHRyeSB7XG4gICAgICBleGVjRmlsZShjbWQsIGFsbCwgeyBjd2QsIHRpbWVvdXQ6IG8udGltZW91dCA/PyA2MF8wMDAsIHNpZ25hbDogby5zaWduYWwsIG1heEJ1ZmZlcjogMjU2ICogMTAyNCAqIDEwMjQsIGVudjogZ2l0RW52KGVudikgfSwgKGVyciwgc3Rkb3V0LCBzdGRlcnIpID0+IHtcbiAgICAgICAgY29uc3QgY29kZSA9ICFlcnIgPyAwIDogdHlwZW9mIGVyci5jb2RlID09PSAnbnVtYmVyJyA/IGVyci5jb2RlIDogLTE7XG4gICAgICAgIHJlc29sdmUoeyBjb2RlLCBzdGRvdXQ6IFN0cmluZyhzdGRvdXQgPz8gJycpLCBzdGRlcnI6IFN0cmluZyhzdGRlcnIgfHwgZXJyPy5tZXNzYWdlIHx8ICcnKSB9KTtcbiAgICAgIH0pO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIHJlc29sdmUoeyBjb2RlOiAtMSwgc3Rkb3V0OiAnJywgc3RkZXJyOiBlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSkgfSk7XG4gICAgfVxuICB9KTtcbn1cbiIsICIvLyBXaGljaCBncm91cCBhIHdvcmt0cmVlIGlzIGluLCBhbmQgdGhlIHdvcmRzIGZvciBpdC4gUHVyZTogd2hhdCB3YXMgcmVhZCBmcm9tIHRoZSBkaXNrLCB0aGUgcXVldWUgYW5kIHRoZSBvcGVuIHNlc3Npb25zXG4vLyBjb21lcyBpbiwgc28gYSB0aWNrZXQgdGhhdCBjaGFuZ2VzIG1vdmVzIGl0cyByb3cgd2l0aG91dCBsb29raW5nIGF0IHRoZSBmb2xkZXIgYWdhaW4uXG5pbXBvcnQgdHlwZSB7IFdvcmt0cmVlIH0gZnJvbSAnLi9naXQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFJlYXNvbiB7XG4gIC8qKiBBIGZldyB3b3Jkcywgb24gdGhlIHJvdydzIGJhZGdlLiAqL1xuICB0ZXh0OiBzdHJpbmc7XG4gIC8qKiBUaGUgd2hvbGUgcmVhc29uLCBvbiBob3Zlci4gKi9cbiAgZGV0YWlsOiBzdHJpbmc7XG4gIHRvbmU6ICdkZWZhdWx0JyB8ICd3YXJuaW5nJyB8ICdzdWNjZXNzJztcbn1cblxuLyoqIFdoYXQgd2FzIGZvdW5kIGluIGFuZCBhcm91bmQgb25lIHdvcmt0cmVlLiAqL1xuZXhwb3J0IGludGVyZmFjZSBGYWN0cyB7XG4gIHc6IFdvcmt0cmVlO1xuICAvKiogVGhlIGZvbGRlcidzIG5hbWUuICovXG4gIG5hbWU6IHN0cmluZztcbiAgdXNlZDogUmVhc29uIHwgbnVsbDtcbiAgLyoqIFdoYXQgcmVtb3ZpbmcgaXQgd291bGQgbG9zZSwgb3IgYSBjaGVjayB0aGF0IGZhaWxlZC4gKi9cbiAgbG9zczogUmVhc29uIHwgbnVsbDtcbiAgLyoqIFdoZW4gaXQgd2FzIGxhc3QgY29tbWl0dGVkIGluIG9yIHN3aXRjaGVkLCBvciBudWxsLiAqL1xuICBhY3RpdmU6IG51bWJlciB8IG51bGw7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgVGlja2V0IHtcbiAgaWQ6IHN0cmluZztcbiAgdGl0bGU6IHN0cmluZztcbiAgc3RhdHVzOiBzdHJpbmc7XG4gIHNlc3Npb24/OiBzdHJpbmc7XG4gIHByZXBTZXNzaW9uPzogc3RyaW5nO1xuICBsb2c/OiByZWFkb25seSBzdHJpbmdbXTtcbn1cbmV4cG9ydCB0eXBlIFRpY2tldHMgPSBSZWFkb25seU1hcDxzdHJpbmcsIHJlYWRvbmx5IFRpY2tldFtdPjtcblxuZXhwb3J0IHR5cGUgR3JvdXAgPSAnZ28nIHwgJ2xvb2snIHwgJ3VzZSc7XG5leHBvcnQgY29uc3QgR1JPVVBTOiB7IGlkOiBHcm91cDsgdGl0bGU6IHN0cmluZyB9W10gPSBbXG4gIHsgaWQ6ICdnbycsIHRpdGxlOiAnQ2FuIGdvJyB9LFxuICB7IGlkOiAnbG9vaycsIHRpdGxlOiAnTG9vayBmaXJzdCcgfSxcbiAgeyBpZDogJ3VzZScsIHRpdGxlOiAnSW4gdXNlJyB9LFxuXTtcblxuZXhwb3J0IGludGVyZmFjZSBSb3cge1xuICBmYWN0czogRmFjdHM7XG4gIGdyb3VwOiBHcm91cDtcbiAgcmVhc29uOiBSZWFzb24gfCBudWxsO1xuICB0aXRsZTogc3RyaW5nO1xuICB0aWNrZXQ/OiBUaWNrZXQ7XG4gIC8qKiBcIkdBUkRFTi0zMSBcdTAwQjcgRG9uZSBcdTAwQjcgNiBkYXlzIGFnb1wiICovXG4gIHN1Yjogc3RyaW5nO1xufVxuXG5jb25zdCBTVEFUVVM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XG4gIGJhY2tsb2c6ICdCYWNrbG9nJywgcmVhZHk6ICdSZWFkeScsIHByZXBhcmluZzogJ1ByZXBhcmluZycsICdlbmctcmVhZHknOiAnRW5naW5lZXJpbmcgUmVhZHknLCBkb2luZzogJ1dvcmtpbmcnLFxuICB0ZXN0aW5nOiAnVGVzdGluZycsIHJldmlldzogJ05lZWRzIHlvdScsIGRvbmU6ICdEb25lJywgZHJvcHBlZDogJ0Ryb3BwZWQnLFxufTtcbmV4cG9ydCBjb25zdCBpc0Nsb3NlZCA9ICh0OiBUaWNrZXQpID0+IHQuc3RhdHVzID09PSAnZG9uZScgfHwgdC5zdGF0dXMgPT09ICdkcm9wcGVkJztcblxuLyoqIFRoZSB0aWNrZXQgaWQgYSBmb2xkZXIncyBuYW1lIHN0YXJ0cyB3aXRoLCBpbiBsb3dlciBjYXNlLCBvciBudWxsLiAqL1xuZXhwb3J0IGNvbnN0IHRpY2tldElkID0gKG5hbWU6IHN0cmluZyk6IHN0cmluZyB8IG51bGwgPT4gL14oW2Etel1bYS16MC05XSotXFxkKyktLy5leGVjKG5hbWUudG9Mb3dlckNhc2UoKSk/LlsxXSA/PyBudWxsO1xuXG4vKiogVGhlIHRpY2tldHMgYSBmb2xkZXIncyBuYW1lIG1heSBtZWFuLCB0aGUgb25lIHRoYXQgY291bnRzIGZpcnN0OiB0d28gcHJvamVjdHMgY2FuIGVhY2ggaGF2ZSBhIHRpY2tldCB3aXRoIHRoZSBzYW1lIGlkLCBhbmQgdGhlIG9wZW4gb25lIGNvdW50cy4gKi9cbmV4cG9ydCBmdW5jdGlvbiB0aWNrZXRzT2YobmFtZTogc3RyaW5nLCB0aWNrZXRzOiBUaWNrZXRzIHwgbnVsbCk6IHJlYWRvbmx5IFRpY2tldFtdIHtcbiAgY29uc3QgaWQgPSB0aWNrZXRJZChuYW1lKTtcbiAgY29uc3QgZm91bmQgPSAoaWQgJiYgdGlja2V0cz8uZ2V0KGlkKSkgfHwgW107XG4gIHJldHVybiBbLi4uZm91bmRdLnNvcnQoKGEsIGIpID0+IE51bWJlcihpc0Nsb3NlZChhKSkgLSBOdW1iZXIoaXNDbG9zZWQoYikpKTtcbn1cblxuY29uc3QgU0VTU0lPTiA9IC9cXGJzZXNzaW9uIChbMC05YS1mXXs4fS1bMC05YS1mXXs0fS1bMC05YS1mXXs0fS1bMC05YS1mXXs0fS1bMC05YS1mXXsxMn0pXFxiL2dpO1xuLyoqIEV2ZXJ5IHNlc3Npb24gdGhlIHRpY2tldCBuYW1lcy4gKi9cbmZ1bmN0aW9uIHNlc3Npb25zT2YodDogVGlja2V0KTogc3RyaW5nW10ge1xuICBjb25zdCBsb2dnZWQgPSAodC5sb2cgPz8gW10pLmZsYXRNYXAoKGwpID0+IFsuLi5sLm1hdGNoQWxsKFNFU1NJT04pXS5tYXAoKG0pID0+IG1bMV0hKSk7XG4gIHJldHVybiBbLi4ubG9nZ2VkLCB0LnNlc3Npb24sIHQucHJlcFNlc3Npb25dLmZpbHRlcigoeCk6IHggaXMgc3RyaW5nID0+ICEheCk7XG59XG5cbi8qKiBgdGlja2V0c2AgYW5kIGBzZXNzaW9uc2AgYXJlIG51bGwgd2hlbiB0aGV5IGNhbm5vdCBiZSB0b2xkLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNvcnRPbmUoZmFjdHM6IEZhY3RzLCB0aWNrZXRzOiBUaWNrZXRzIHwgbnVsbCwgc2Vzc2lvbnM6IFJlYWRvbmx5U2V0PHN0cmluZz4gfCBudWxsLCBub3c6IG51bWJlcik6IFJvdyB7XG4gIGNvbnN0IGlkID0gdGlja2V0SWQoZmFjdHMubmFtZSk7XG4gIGNvbnN0IGZvdW5kID0gdGlja2V0c09mKGZhY3RzLm5hbWUsIHRpY2tldHMpO1xuICBjb25zdCB0aWNrZXQgPSBmb3VuZFswXTtcbiAgY29uc3Qgcm93ID0gKGdyb3VwOiBHcm91cCwgcmVhc29uczogUmVhc29uW10pOiBSb3cgPT4ge1xuICAgIGNvbnN0IHdoZW4gPSBncm91cCA9PT0gJ3VzZScgPyAnbm93JyA6IGZhY3RzLmFjdGl2ZSA9PT0gbnVsbCA/ICcnIDogYWdvKGZhY3RzLmFjdGl2ZSwgbm93KTtcbiAgICBjb25zdCB3aGF0ID0gdGlja2V0ID8gW3RpY2tldC5pZCwgU1RBVFVTW3RpY2tldC5zdGF0dXNdID8/IHRpY2tldC5zdGF0dXNdIDogW2lkID8gaWQudG9VcHBlckNhc2UoKSA6ICdObyB0aWNrZXQnXTtcbiAgICBjb25zdCByZWFzb24gPSByZWFzb25zWzBdID8geyAuLi5yZWFzb25zWzBdLCBkZXRhaWw6IHJlYXNvbnMubWFwKChyKSA9PiByLmRldGFpbCkuam9pbignLiAnKSB9IDogbnVsbDtcbiAgICByZXR1cm4geyBmYWN0cywgZ3JvdXAsIHJlYXNvbiwgdGl0bGU6IHRpY2tldD8udGl0bGUgfHwgZmFjdHMubmFtZSwgLi4uKHRpY2tldCA/IHsgdGlja2V0IH0gOiB7fSksIHN1YjogWy4uLndoYXQsIHdoZW5dLmZpbHRlcihCb29sZWFuKS5qb2luKCcgXHUwMEI3ICcpIH07XG4gIH07XG5cbiAgaWYgKGZhY3RzLnVzZWQpIHJldHVybiByb3coJ3VzZScsIFtmYWN0cy51c2VkXSk7XG4gIGlmIChmb3VuZC5zb21lKCh0KSA9PiBzZXNzaW9uc09mKHQpLnNvbWUoKHMpID0+IHNlc3Npb25zPy5oYXMocykpKSkgcmV0dXJuIHJvdygndXNlJywgW3sgdGV4dDogJ1Nlc3Npb24gaXMgb3BlbicsIGRldGFpbDogJ0Egc2Vzc2lvbiBvZiBpdHMgdGlja2V0IGlzIG9wZW4nLCB0b25lOiAnc3VjY2VzcycgfV0pO1xuXG4gIGNvbnN0IHJlYXNvbnM6IFJlYXNvbltdID0gZmFjdHMubG9zcyA/IFtmYWN0cy5sb3NzXSA6IFtdO1xuICBpZiAodGlja2V0ICYmICFpc0Nsb3NlZCh0aWNrZXQpKSByZWFzb25zLnB1c2goeyB0ZXh0OiAnVGlja2V0IGlzIG9wZW4nLCBkZXRhaWw6IGBJdHMgdGlja2V0LCAke3RpY2tldC5pZH0sIGlzIG5vdCBmaW5pc2hlZGAsIHRvbmU6ICdkZWZhdWx0JyB9KTtcbiAgZWxzZSBpZiAoaWQgJiYgIXRpY2tldCkgcmVhc29ucy5wdXNoKHsgdGV4dDogJ1RpY2tldCBub3QgZm91bmQnLCBkZXRhaWw6IHRpY2tldHMgPyBgVGhlIHdvcmsgcXVldWUgaGFzIG5vIHRpY2tldCAke2lkLnRvVXBwZXJDYXNlKCl9YCA6IGBUaGUgV29yayBxdWV1ZSBwbHVnaW4gaXMgb2ZmLCBzbyAke2lkLnRvVXBwZXJDYXNlKCl9IGNhbm5vdCBiZSBsb29rZWQgdXBgLCB0b25lOiAnZGVmYXVsdCcgfSk7XG4gIGVsc2UgaWYgKHRpY2tldCAmJiAhc2Vzc2lvbnMpIHJlYXNvbnMucHVzaCh7IHRleHQ6ICdDaGVjayBmYWlsZWQnLCBkZXRhaWw6ICdDYW5ub3QgdGVsbCB5ZXQgd2hldGhlciBhIHNlc3Npb24gb2YgaXRzIHRpY2tldCBpcyBvcGVuJywgdG9uZTogJ3dhcm5pbmcnIH0pO1xuICByZXR1cm4gcm93KHJlYXNvbnMubGVuZ3RoID8gJ2xvb2snIDogJ2dvJywgcmVhc29ucyk7XG59XG5cbmNvbnN0IERBWSA9IDg2XzQwMF8wMDA7XG5jb25zdCBtaWRuaWdodCA9ICh0OiBudW1iZXIpID0+IG5ldyBEYXRlKHQpLnNldEhvdXJzKDAsIDAsIDAsIDApO1xuZXhwb3J0IGZ1bmN0aW9uIGFnbyh0aGVuOiBudW1iZXIsIG5vdzogbnVtYmVyKTogc3RyaW5nIHtcbiAgY29uc3QgZGF5cyA9IE1hdGgucm91bmQoKG1pZG5pZ2h0KG5vdykgLSBtaWRuaWdodCh0aGVuKSkgLyBEQVkpO1xuICBpZiAoZGF5cyA8PSAwKSByZXR1cm4gJ3RvZGF5JztcbiAgaWYgKGRheXMgPT09IDEpIHJldHVybiAneWVzdGVyZGF5JztcbiAgaWYgKGRheXMgPCAxNCkgcmV0dXJuIGAke2RheXN9IGRheXMgYWdvYDtcbiAgaWYgKGRheXMgPCA2MSkgcmV0dXJuIGAke01hdGguZmxvb3IoZGF5cyAvIDcpfSB3ZWVrcyBhZ29gO1xuICByZXR1cm4gZGF5cyA8IDczMCA/IGAke01hdGguZmxvb3IoZGF5cyAvIDMwLjQ0KX0gbW9udGhzIGFnb2AgOiBgJHtNYXRoLmZsb29yKGRheXMgLyAzNjUuMjUpfSB5ZWFycyBhZ29gO1xufVxuXG4vKiogQXMgdGhlIEZpbmRlciBjb3VudHM6IDEgR0IgaXMgMSwwMDAgTUIuICovXG5leHBvcnQgZnVuY3Rpb24gc2l6ZVRleHQoYnl0ZXM6IG51bWJlcik6IHN0cmluZyB7XG4gIGlmIChieXRlcyA+PSA5OS45NWU5KSByZXR1cm4gYCR7TWF0aC5yb3VuZChieXRlcyAvIDFlOSl9IEdCYDtcbiAgaWYgKGJ5dGVzID49IDk5OS41ZTYpIHJldHVybiBgJHsoYnl0ZXMgLyAxZTkpLnRvRml4ZWQoMSl9IEdCYDtcbiAgcmV0dXJuIGJ5dGVzID49IDFlNiA/IGAke01hdGgucm91bmQoYnl0ZXMgLyAxZTYpfSBNQmAgOiAnPCAxIE1CJztcbn1cbiIsICIvLyBXaGF0IGNoYW5nZWQgaW4gb25lIGNvcHkgb2YgdGhlIHByb2plY3QsIHJlYWQgd2l0aCBnaXQuIE5vdGhpbmcgaGVyZSB3cml0ZXM6IG9ubHkgY29tbWFuZHMgdGhhdCByZWFkIGFyZSBydW4uXG5pbXBvcnQgeyBjb25zdGFudHMgfSBmcm9tICdmcyc7XG5pbXBvcnQgeyBsc3RhdCwgb3BlbiwgcmVhZEZpbGUsIHJlYWRsaW5rIH0gZnJvbSAnZnMvcHJvbWlzZXMnO1xuaW1wb3J0IHsgZGV2TnVsbCB9IGZyb20gJ29zJztcbmltcG9ydCB7IGpvaW4gfSBmcm9tICdwYXRoJztcbmltcG9ydCB7IGNvbW1pdE9mIH0gZnJvbSAnLi4vLi4vd29ya3RyZWVzL3NyYy9naXQnO1xuaW1wb3J0IHR5cGUgeyBSYW4sIFJ1biB9IGZyb20gJy4uLy4uL3dvcmt0cmVlcy9zcmMvcnVuJztcbmltcG9ydCB7IHBvb2wsIHR5cGUgQ29weSB9IGZyb20gJy4vY29waWVzJztcbmltcG9ydCB7IHBhcnNlRGlmZiwgc3BsaXQsIHdob2xlLCB0eXBlIExpbmUgfSBmcm9tICcuL2xpbmVzJztcblxuZXhwb3J0IHR5cGUgS2luZCA9ICduZXcnIHwgJ2NoYW5nZWQnIHwgJ2RlbGV0ZWQnIHwgJ3JlbmFtZWQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEZpbGVDaGFuZ2Uge1xuICAvKiogVGVsbHMgdGhlIHJvd3MgYXBhcnQ6IHRoZSBwYXRoLCBidXQgZm9yIGEgZmlsZSBnaXQgZm9yZ290IHRoYXQgaXMgc3RpbGwgdGhlcmUsIHdoaWNoIGhhcyB0d28gcm93cy4gKi9cbiAga2V5OiBzdHJpbmc7XG4gIHBhdGg6IHN0cmluZztcbiAgLyoqIFdoZXJlIGEgcmVuYW1lZCBmaWxlIHdhcy4gKi9cbiAgZnJvbT86IHN0cmluZztcbiAga2luZDogS2luZDtcbiAgYWRkZWQ6IG51bWJlcjtcbiAgcmVtb3ZlZDogbnVtYmVyO1xuICAvKiogV2h5IGl0cyBsaW5lcyBjYW5ub3QgYmUgc2hvd24uICovXG4gIGNsb3NlZD86ICdOb3QgdGV4dCcgfCAnQW5vdGhlciByZXBvc2l0b3J5JztcbiAgLyoqIE5vdCBpbiBnaXQgeWV0LiAqL1xuICB1bnRyYWNrZWQ/OiBib29sZWFuO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIENoYW5nZXMge1xuICAvKiogVGhlIGNvbW1pdCwgb3IgdGhlIGVtcHR5IHRyZWUsIHRoZSBmaWxlcyBhcmUgY29tcGFyZWQgd2l0aC4gKi9cbiAgYmFzZTogc3RyaW5nO1xuICBmaWxlczogRmlsZUNoYW5nZVtdO1xuICBhZGRlZDogbnVtYmVyO1xuICByZW1vdmVkOiBudW1iZXI7XG4gIC8qKiBDb21taXRzIHNpbmNlIHRoZSBjb3B5IGxlZnQgdGhlIG1haW4gYnJhbmNoOyBudWxsIHdoZW4gaXQgaXMgY29tcGFyZWQgd2l0aCBpdHMgb3duIGxhc3QgY29tbWl0LiAqL1xuICBjb21taXRzOiBudW1iZXIgfCBudWxsO1xufVxuXG4vKiogQXMgdGhlIHNlc3Npb24ncyBkZXRhaWxzIGZpbmQgaXQgKGBjb250ZXh0LWdpdC50c2AgaW4gdGhlIGhlbGVuaXRlIHJlcG9zaXRvcnkpLiAqL1xuY29uc3QgTUFJTiA9IFsnb3JpZ2luL21haW4nLCAnbWFpbicsICdvcmlnaW4vbWFzdGVyJywgJ21hc3RlciddO1xuLyoqIEEgZmlsZSB3aXRoIG1vcmUgYnl0ZXMgdGhhbiB0aGlzIGlzIG5vdCBvcGVuZWQuICovXG5jb25zdCBMQVJHRVNUID0gMjAgKiAxMDI0ICogMTAyNDtcbmV4cG9ydCBjb25zdCBUT09fTEFSR0UgPSAnVGhpcyBmaWxlIGlzIHRvbyBsYXJnZSB0byBzaG93Lic7XG4vLyBUaGUgdXNlcidzIG93biBzZXR0aW5ncyBtdXN0IG5vdCBjaGFuZ2Ugd2hhdCBjb21lcyBvdXQuXG5jb25zdCBESUZGID0gWydkaWZmJywgJy0tbm8tZXh0LWRpZmYnLCAnLS1uby10ZXh0Y29udicsICctLW5vLWNvbG9yJywgJy1NJ107XG5jb25zdCBSRVBPU0lUT1JZID0gJzE2MDAwMCc7XG5cbmZ1bmN0aW9uIHNhaWQocjogUmFuKTogc3RyaW5nIHtcbiAgaWYgKHIuY29kZSA9PT0gMCkgcmV0dXJuIHIuc3Rkb3V0O1xuICB0aHJvdyBuZXcgRXJyb3IoL21heEJ1ZmZlci8udGVzdChyLnN0ZGVycikgPyBUT09fTEFSR0UgOiByLnN0ZGVyci50cmltKCkgfHwgJ2dpdCBmYWlsZWQuJyk7XG59XG5cbi8qKiBXaGF0IHRoZSBjb3B5IGlzIGNvbXBhcmVkIHdpdGguICovXG5hc3luYyBmdW5jdGlvbiBiYXNlT2YocnVuOiBSdW4sIGNvcHk6IENvcHkpOiBQcm9taXNlPHsgYmFzZTogc3RyaW5nOyBjb21taXRzOiBudW1iZXIgfCBudWxsIH0+IHtcbiAgY29uc3QgeyBwYXRoIH0gPSBjb3B5O1xuICBjb25zdCBoZWFkID0gYXdhaXQgY29tbWl0T2YocnVuLCBwYXRoLCAnSEVBRCcpO1xuICAvLyBObyBjb21taXQgeWV0OiBldmVyeSBmaWxlIGlzIG5ldy4gV2l0aG91dCAtdyB0aGlzIG9ubHkgY29tcHV0ZXMgdGhlIGVtcHR5IHRyZWUncyBuYW1lLlxuICBpZiAoIWhlYWQpIHJldHVybiB7IGJhc2U6IHNhaWQoYXdhaXQgcnVuKCdnaXQnLCBbJ2hhc2gtb2JqZWN0JywgJy10JywgJ3RyZWUnLCBkZXZOdWxsXSwgcGF0aCkpLnRyaW0oKSwgY29tbWl0czogbnVsbCB9O1xuICBpZiAoIWNvcHkucHJvamVjdCkge1xuICAgIGZvciAoY29uc3QgbmFtZSBvZiBNQUlOKSB7XG4gICAgICBpZiAoIShhd2FpdCBjb21taXRPZihydW4sIHBhdGgsIG5hbWUpKSkgY29udGludWU7XG4gICAgICBjb25zdCBsZWZ0ID0gYXdhaXQgcnVuKCdnaXQnLCBbJ21lcmdlLWJhc2UnLCBuYW1lLCAnSEVBRCddLCBwYXRoKTtcbiAgICAgIGlmIChsZWZ0LmNvZGUgIT09IDApIGJyZWFrO1xuICAgICAgY29uc3QgYmFzZSA9IGxlZnQuc3Rkb3V0LnRyaW0oKTtcbiAgICAgIHJldHVybiB7IGJhc2UsIGNvbW1pdHM6IE51bWJlcihzYWlkKGF3YWl0IHJ1bignZ2l0JywgWydyZXYtbGlzdCcsICctLWNvdW50JywgYCR7YmFzZX0uLkhFQURgXSwgcGF0aCkpLnRyaW0oKSkgfHwgMCB9O1xuICAgIH1cbiAgfVxuICByZXR1cm4geyBiYXNlOiBoZWFkLCBjb21taXRzOiBudWxsIH07XG59XG5cbi8qKiBSZWFkcyBgZ2l0IGRpZmYgLS1yYXcgLS1udW1zdGF0IC16YDogZmlyc3QgYSBsaXN0IG9mIHdoYXQgaGFwcGVuZWQgdG8gZWFjaCBmaWxlLCB0aGVuIGl0cyBjb3VudHMuICovXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VMaXN0KG91dDogc3RyaW5nKTogRmlsZUNoYW5nZVtdIHtcbiAgY29uc3QgZmlsZXMgPSBuZXcgTWFwPHN0cmluZywgRmlsZUNoYW5nZT4oKTtcbiAgY29uc3QgZmllbGRzID0gb3V0LnNwbGl0KCdcXDAnKTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBmaWVsZHMubGVuZ3RoOyBpKyspIHtcbiAgICBjb25zdCBmaWVsZCA9IGZpZWxkc1tpXSE7XG4gICAgY29uc3QgcmF3ID0gL146KFxcZCspIChcXGQrKSBcXFMrIFxcUysgKFtBLVpdKVxcZCokLy5leGVjKGZpZWxkKTtcbiAgICBpZiAocmF3KSB7XG4gICAgICBjb25zdCBbLCB3YXMsIGlzLCBsZXR0ZXJdID0gcmF3O1xuICAgICAgY29uc3QgZnJvbSA9IGxldHRlciA9PT0gJ1InID8gZmllbGRzWysraV0gOiB1bmRlZmluZWQ7XG4gICAgICBjb25zdCBwYXRoID0gZmllbGRzWysraV0hO1xuICAgICAgLy8gQSBmaWxlIGluIGFuIHVuZmluaXNoZWQgbWVyZ2UgaXMgbGlzdGVkIHR3aWNlLCBhbmQgdGhlIG90aGVyIGVudHJ5IHNheXMgbW9yZS5cbiAgICAgIGlmIChsZXR0ZXIgPT09ICdVJyAmJiBmaWxlcy5oYXMocGF0aCkpIGNvbnRpbnVlO1xuICAgICAgY29uc3Qga2luZDogS2luZCA9IGxldHRlciA9PT0gJ0EnID8gJ25ldycgOiBsZXR0ZXIgPT09ICdEJyA/ICdkZWxldGVkJyA6IGxldHRlciA9PT0gJ1InID8gJ3JlbmFtZWQnIDogJ2NoYW5nZWQnO1xuICAgICAgZmlsZXMuc2V0KHBhdGgsIHsga2V5OiBwYXRoLCBwYXRoLCBraW5kLCBhZGRlZDogMCwgcmVtb3ZlZDogMCwgLi4uKGZyb20gPyB7IGZyb20gfSA6IHt9KSwgLi4uKHdhcyA9PT0gUkVQT1NJVE9SWSB8fCBpcyA9PT0gUkVQT1NJVE9SWSA/IHsgY2xvc2VkOiAnQW5vdGhlciByZXBvc2l0b3J5JyBhcyBjb25zdCB9IDoge30pIH0pO1xuICAgICAgY29udGludWU7XG4gICAgfVxuICAgIGNvbnN0IGNvdW50cyA9IC9eKFxcZCt8LSlcXHQoXFxkK3wtKVxcdChbXFxzXFxTXSopJC8uZXhlYyhmaWVsZCk7XG4gICAgaWYgKCFjb3VudHMpIGNvbnRpbnVlO1xuICAgIC8vIEEgcmVuYW1lZCBmaWxlIGxlYXZlcyB0aGUgcGF0aCBlbXB0eTsgaXRzIG9sZCBhbmQgbmV3IG9uZXMgZm9sbG93LlxuICAgIGlmICghY291bnRzWzNdKSBpICs9IDI7XG4gICAgY29uc3QgZmlsZSA9IGZpbGVzLmdldChjb3VudHNbM10gfHwgZmllbGRzW2ldISk7XG4gICAgaWYgKCFmaWxlKSBjb250aW51ZTtcbiAgICBpZiAoY291bnRzWzFdID09PSAnLScpIGZpbGUuY2xvc2VkID8/PSAnTm90IHRleHQnO1xuICAgIGVsc2Uge1xuICAgICAgZmlsZS5hZGRlZCA9IE1hdGgubWF4KGZpbGUuYWRkZWQsIE51bWJlcihjb3VudHNbMV0pKTtcbiAgICAgIGZpbGUucmVtb3ZlZCA9IE1hdGgubWF4KGZpbGUucmVtb3ZlZCwgTnVtYmVyKGNvdW50c1syXSkpO1xuICAgIH1cbiAgfVxuICByZXR1cm4gWy4uLmZpbGVzLnZhbHVlcygpXTtcbn1cblxuLyoqIEFzIGdpdCB0ZWxscyBhIGJpbmFyeSBmaWxlOiBhIE5VTCBuZWFyIGl0cyBzdGFydC4gKi9cbmNvbnN0IGlzQmluYXJ5ID0gKGI6IEJ1ZmZlcikgPT4gYi5zdWJhcnJheSgwLCA4MDAwKS5pbmNsdWRlcygwKTtcblxuLyoqIEhvdyBtYW55IGxpbmVzIGEgZmlsZSBoYXMsIG9yIG51bGwgd2hlbiBpdCBpcyBub3QgdGV4dC4gSXQgaXMgcmVhZCBpbiBwYXJ0cywgYXMgaXQgY2FuIGJlIG9mIGFueSBzaXplLiAqL1xuYXN5bmMgZnVuY3Rpb24gY291bnRMaW5lcyhwYXRoOiBzdHJpbmcpOiBQcm9taXNlPG51bWJlciB8IG51bGw+IHtcbiAgY29uc3QgaW5mbyA9IGF3YWl0IGxzdGF0KHBhdGgpO1xuICBpZiAoaW5mby5pc1N5bWJvbGljTGluaygpKSByZXR1cm4gMTtcbiAgaWYgKCFpbmZvLmlzRmlsZSgpKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgZmlsZSA9IGF3YWl0IG9wZW4ocGF0aCwgY29uc3RhbnRzLk9fUkRPTkxZKTtcbiAgdHJ5IHtcbiAgICBjb25zdCBwYXJ0ID0gQnVmZmVyLmFsbG9jVW5zYWZlKE1hdGgubWluKGluZm8uc2l6ZSArIDEsIDI1NiAqIDEwMjQpKTtcbiAgICBsZXQgbGluZXMgPSAwO1xuICAgIGxldCBsYXN0ID0gMTA7XG4gICAgZm9yIChsZXQgZmlyc3QgPSB0cnVlOyA7IGZpcnN0ID0gZmFsc2UpIHtcbiAgICAgIGNvbnN0IHsgYnl0ZXNSZWFkIH0gPSBhd2FpdCBmaWxlLnJlYWQocGFydCwgMCwgcGFydC5sZW5ndGgsIG51bGwpO1xuICAgICAgaWYgKCFieXRlc1JlYWQpIHJldHVybiBsYXN0ID09PSAxMCA/IGxpbmVzIDogbGluZXMgKyAxO1xuICAgICAgY29uc3QgcmVhZCA9IHBhcnQuc3ViYXJyYXkoMCwgYnl0ZXNSZWFkKTtcbiAgICAgIGlmIChmaXJzdCAmJiBpc0JpbmFyeShyZWFkKSkgcmV0dXJuIG51bGw7XG4gICAgICBmb3IgKGxldCBhdCA9IHJlYWQuaW5kZXhPZigxMCk7IGF0ID49IDA7IGF0ID0gcmVhZC5pbmRleE9mKDEwLCBhdCArIDEpKSBsaW5lcysrO1xuICAgICAgbGFzdCA9IHJlYWRbYnl0ZXNSZWFkIC0gMV0hO1xuICAgIH1cbiAgfSBmaW5hbGx5IHtcbiAgICBhd2FpdCBmaWxlLmNsb3NlKCk7XG4gIH1cbn1cblxuLyoqIFRoZSBuZXcgZmlsZXMgZ2l0IGRvZXMgbm90IHRyYWNrIGFuZCBkb2VzIG5vdCBpZ25vcmUuICovXG5hc3luYyBmdW5jdGlvbiB1bnRyYWNrZWQocnVuOiBSdW4sIGNvcHk6IENvcHksIG90aGVyczogUmVhZG9ubHlTZXQ8c3RyaW5nPik6IFByb21pc2U8RmlsZUNoYW5nZVtdPiB7XG4gIGNvbnN0IG91dCA9IHNhaWQoYXdhaXQgcnVuKCdnaXQnLCBbJ2xzLWZpbGVzJywgJy0tb3RoZXJzJywgJy0tZXhjbHVkZS1zdGFuZGFyZCcsICcteiddLCBjb3B5LnBhdGgpKTtcbiAgY29uc3QgcGF0aHMgPSBvdXQuc3BsaXQoJ1xcMCcpLmZpbHRlcihCb29sZWFuKTtcbiAgY29uc3QgZmlsZXMgPSBhd2FpdCBwb29sKHBhdGhzLCAxNiwgYXN5bmMgKHBhdGgpOiBQcm9taXNlPEZpbGVDaGFuZ2UgfCBudWxsPiA9PiB7XG4gICAgY29uc3QgZmlsZTogRmlsZUNoYW5nZSA9IHsga2V5OiBwYXRoLCBwYXRoLCBraW5kOiAnbmV3JywgYWRkZWQ6IDAsIHJlbW92ZWQ6IDAsIHVudHJhY2tlZDogdHJ1ZSB9O1xuICAgIC8vIEdpdCBsaXN0cyBhIHJlcG9zaXRvcnkgaW5zaWRlIHRoaXMgb25lIGFzIGEgZm9sZGVyLCBhbHNvIGEgd29ya3RyZWUgb2YgdGhpcyBvbmUuXG4gICAgaWYgKHBhdGguZW5kc1dpdGgoJy8nKSkgcmV0dXJuIG90aGVycy5oYXMoam9pbihjb3B5LnBhdGgsIHBhdGgpLnJlcGxhY2UoL1tcXFxcL10kLywgJycpKSA/IG51bGwgOiB7IC4uLmZpbGUsIHBhdGg6IHBhdGguc2xpY2UoMCwgLTEpLCBjbG9zZWQ6ICdBbm90aGVyIHJlcG9zaXRvcnknIH07XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGxpbmVzID0gYXdhaXQgY291bnRMaW5lcyhqb2luKGNvcHkucGF0aCwgcGF0aCkpO1xuICAgICAgcmV0dXJuIGxpbmVzID09PSBudWxsID8geyAuLi5maWxlLCBjbG9zZWQ6ICdOb3QgdGV4dCcgfSA6IHsgLi4uZmlsZSwgYWRkZWQ6IGxpbmVzIH07XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgLy8gR29uZSBzaW5jZSBnaXQgbGlzdGVkIGl0LlxuICAgICAgcmV0dXJuIChlIGFzIE5vZGVKUy5FcnJub0V4Y2VwdGlvbikuY29kZSA9PT0gJ0VOT0VOVCcgPyBudWxsIDogZmlsZTtcbiAgICB9XG4gIH0pO1xuICByZXR1cm4gZmlsZXMuZmlsdGVyKChmKSA9PiBmICE9PSBudWxsKTtcbn1cblxuLyoqIFRoZSBmaWxlcyBnaXQgdHJhY2tzIHRoYXQgZGlmZmVyIGJldHdlZW4gdGhlIGNvbW1pdCBgc2luY2VgIGFuZCBgY29weWAgYXMgaXQgaXMgbm93LCB3aXRob3V0IHRoZWlyIGNvdW50cy4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBjaGFuZ2VkU2luY2UocnVuOiBSdW4sIGNvcHk6IENvcHksIHNpbmNlOiBzdHJpbmcpOiBQcm9taXNlPEZpbGVDaGFuZ2VbXT4ge1xuICByZXR1cm4gcGFyc2VMaXN0KHNhaWQoYXdhaXQgcnVuKCdnaXQnLCBbLi4uRElGRiwgJy0tcmF3JywgJy16Jywgc2luY2UsICctLSddLCBjb3B5LnBhdGgpKSk7XG59XG5cbi8qKiBFdmVyeSBmaWxlIHRoYXQgY2hhbmdlZCBpbiBgY29weWAsIGJ5IHBhdGguIGBjb3BpZXNgIGFyZSBhbGwgY29waWVzLCB3aGljaCBhcmUgbm90IGZpbGVzIG9mIG9uZSBhbm90aGVyLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlYWRDaGFuZ2VzKHJ1bjogUnVuLCBjb3B5OiBDb3B5LCBjb3BpZXM6IHJlYWRvbmx5IENvcHlbXSk6IFByb21pc2U8Q2hhbmdlcz4ge1xuICBjb25zdCB7IGJhc2UsIGNvbW1pdHMgfSA9IGF3YWl0IGJhc2VPZihydW4sIGNvcHkpO1xuICBjb25zdCBbbGlzdGVkLCBmcmVzaF0gPSBhd2FpdCBQcm9taXNlLmFsbChbXG4gICAgcnVuKCdnaXQnLCBbLi4uRElGRiwgJy0tcmF3JywgJy0tbnVtc3RhdCcsICcteicsIGJhc2UsICctLSddLCBjb3B5LnBhdGgpLnRoZW4oKHIpID0+IHBhcnNlTGlzdChzYWlkKHIpKSksXG4gICAgdW50cmFja2VkKHJ1biwgY29weSwgbmV3IFNldChjb3BpZXMubWFwKChjKSA9PiBjLnBhdGgpKSksXG4gIF0pO1xuICBjb25zdCBrbm93biA9IG5ldyBTZXQobGlzdGVkLm1hcCgoZikgPT4gZi5rZXkpKTtcbiAgLy8gT25lIGdpdCB3YXMgdG9sZCB0byBmb3JnZXQgaXMgZGVsZXRlZCB0aGVyZSBhbmQgbmV3IGhlcmUuXG4gIGNvbnN0IGZpbGVzID0gWy4uLmxpc3RlZCwgLi4uZnJlc2gubWFwKChmKSA9PiAoa25vd24uaGFzKGYua2V5KSA/IHsgLi4uZiwga2V5OiBgJHtmLmtleX1cXDBuZXdgIH0gOiBmKSldLnNvcnQoKGEsIGIpID0+IChhLmtleSA8IGIua2V5ID8gLTEgOiAxKSk7XG4gIGNvbnN0IHN1bSA9IChvZjogJ2FkZGVkJyB8ICdyZW1vdmVkJykgPT4gZmlsZXMucmVkdWNlKChuLCBmKSA9PiBuICsgZltvZl0sIDApO1xuICByZXR1cm4geyBiYXNlLCBmaWxlcywgY29tbWl0cywgYWRkZWQ6IHN1bSgnYWRkZWQnKSwgcmVtb3ZlZDogc3VtKCdyZW1vdmVkJykgfTtcbn1cblxuLyoqIEEgZmlsZSBhcyBpdCBpcyBvbiBkaXNrOyBhIGxpbmsgaXMgdGhlIHBhdGggaXQgbGVhZHMgdG8sIGFzIGdpdCBrZWVwcyBpdC4gKi9cbmFzeW5jIGZ1bmN0aW9uIG9uRGlzayhwYXRoOiBzdHJpbmcpOiBQcm9taXNlPEJ1ZmZlcj4ge1xuICBjb25zdCBpbmZvID0gYXdhaXQgbHN0YXQocGF0aCk7XG4gIGlmIChpbmZvLmlzU3ltYm9saWNMaW5rKCkpIHJldHVybiBCdWZmZXIuZnJvbShhd2FpdCByZWFkbGluayhwYXRoKSk7XG4gIGlmIChpbmZvLnNpemUgPiBMQVJHRVNUKSB0aHJvdyBuZXcgRXJyb3IoVE9PX0xBUkdFKTtcbiAgcmV0dXJuIHJlYWRGaWxlKHBhdGgpO1xufVxuXG4vKiogVGhlIGxpbmVzIG9mIG9uZSBmaWxlLCBvciBudWxsIHdoZW4gaXQgdHVybnMgb3V0IG5vdCB0byBiZSB0ZXh0LiBSZWplY3RzIHdpdGggd29yZHMgZm9yIHRoZSB1c2VyLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlYWRMaW5lcyhydW46IFJ1biwgY29weTogQ29weSwgYmFzZTogc3RyaW5nLCBmaWxlOiBGaWxlQ2hhbmdlKTogUHJvbWlzZTxMaW5lW10gfCBudWxsPiB7XG4gIGNvbnN0IGJlZm9yZSA9IGAke2Jhc2V9OiR7ZmlsZS5mcm9tID8/IGZpbGUucGF0aH1gO1xuICBpZiAoZmlsZS5raW5kID09PSAnZGVsZXRlZCcpIHtcbiAgICBjb25zdCB0ZXh0ID0gc2FpZChhd2FpdCBydW4oJ2dpdCcsIFsnY2F0LWZpbGUnLCAnYmxvYicsIGJlZm9yZV0sIGNvcHkucGF0aCkpO1xuICAgIHJldHVybiB0ZXh0LnNsaWNlKDAsIDgwMDApLmluY2x1ZGVzKCdcXDAnKSA/IG51bGwgOiB3aG9sZSh0ZXh0LCAncmVtb3ZlZCcpO1xuICB9XG4gIGNvbnN0IG5vdyA9IGF3YWl0IG9uRGlzayhqb2luKGNvcHkucGF0aCwgZmlsZS5wYXRoKSkuY2F0Y2goKGU6IE5vZGVKUy5FcnJub0V4Y2VwdGlvbikgPT4ge1xuICAgIHRocm93IGUuY29kZSA9PT0gJ0VOT0VOVCcgPyBuZXcgRXJyb3IoJ1RoaXMgZmlsZSBpcyBubyBsb25nZXIgdGhlcmUuJykgOiBlO1xuICB9KTtcbiAgaWYgKGlzQmluYXJ5KG5vdykpIHJldHVybiBudWxsO1xuICBjb25zdCB0ZXh0ID0gbm93LnRvU3RyaW5nKCd1dGY4Jyk7XG4gIGlmIChmaWxlLmtpbmQgPT09ICduZXcnKSByZXR1cm4gd2hvbGUodGV4dCwgJ2FkZGVkJyk7XG4gIC8vIE9uZSBibG9iIGFnYWluc3Qgb25lIGZpbGU6IGEgcGF0aCBhbG9uZSBjb3VsZCBhbHNvIG1hdGNoIHRoZSBmaWxlcyBvZiBhIGZvbGRlciB3aXRoIHRoYXQgbmFtZS5cbiAgY29uc3Qgb3V0ID0gc2FpZChhd2FpdCBydW4oJ2dpdCcsIFsnLS1saXRlcmFsLXBhdGhzcGVjcycsIC4uLkRJRkYsICctVTMnLCBiZWZvcmUsICctLScsIGZpbGUucGF0aF0sIGNvcHkucGF0aCkpO1xuICByZXR1cm4gcGFyc2VEaWZmKG91dCwgc3BsaXQodGV4dCkubGVuZ3RoKTtcbn1cbiIsICIvLyBUaGUgbGl0dGxlIG9mIGdpdCB0aGF0IHRoZSBsaXN0IG9mIHdvcmt0cmVlcyByZWFkcy5cbmltcG9ydCB7IHN0YXRTeW5jIH0gZnJvbSAnZnMnO1xuaW1wb3J0IHsgam9pbiB9IGZyb20gJ3BhdGgnO1xuaW1wb3J0IHR5cGUgeyBSdW4gfSBmcm9tICcuL3J1bic7XG5cbmV4cG9ydCBpbnRlcmZhY2UgV29ya3RyZWUge1xuICBwYXRoOiBzdHJpbmc7XG4gIGhlYWQ6IHN0cmluZztcbiAgYnJhbmNoPzogc3RyaW5nO1xuICAvKiogVGhlIGxvY2sncyByZWFzb24sICcnIHdpdGhvdXQgb25lOyBhYnNlbnQgd2hlbiB1bmxvY2tlZC4gKi9cbiAgbG9ja2VkPzogc3RyaW5nO1xuICAvKiogR2l0IG5vIGxvbmdlciBmaW5kcyBpdHMgZm9sZGVyLiAqL1xuICBnb25lPzogYm9vbGVhbjtcbn1cblxuZXhwb3J0IHR5cGUgTGlzdGVkID0geyBsaXN0OiBXb3JrdHJlZVtdIH0gfCB7IG5vR2l0OiB0cnVlIH0gfCB7IGVycm9yOiBzdHJpbmcgfTtcblxuLyoqIFRoZSB3b3JrdHJlZXMgb2YgdGhlIHJlcG9zaXRvcnkgYGRpcmAgaXMgaW4sIHRoZSBtYWluIG9uZSBmaXJzdC4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsaXN0V29ya3RyZWVzKHJ1bjogUnVuLCBkaXI6IHN0cmluZyk6IFByb21pc2U8TGlzdGVkPiB7XG4gIGNvbnN0IHIgPSBhd2FpdCBydW4oJ2dpdCcsIFsnd29ya3RyZWUnLCAnbGlzdCcsICctLXBvcmNlbGFpbicsICcteiddLCBkaXIpO1xuICBpZiAoci5jb2RlICE9PSAwKSB7XG4gICAgaWYgKC9ub3QgYSBnaXQgcmVwb3NpdG9yeS9pLnRlc3Qoci5zdGRlcnIpKSByZXR1cm4geyBub0dpdDogdHJ1ZSB9O1xuICAgIHJldHVybiB7IGVycm9yOiAvRU5PRU5ULy50ZXN0KHIuc3RkZXJyKSA/ICdcImdpdFwiIHdhcyBub3QgZm91bmQuIEluc3RhbGwgZ2l0LicgOiByLnN0ZGVyci50cmltKCkgfHwgJ2dpdCBmYWlsZWQuJyB9O1xuICB9XG4gIGNvbnN0IG91dDogV29ya3RyZWVbXSA9IFtdO1xuICBmb3IgKGNvbnN0IGZpZWxkIG9mIHIuc3Rkb3V0LnNwbGl0KCdcXDAnKSkge1xuICAgIGNvbnN0IGF0ID0gZmllbGQuaW5kZXhPZignICcpO1xuICAgIGNvbnN0IFtrZXksIHZhbHVlXSA9IGF0IDwgMCA/IFtmaWVsZCwgJyddIDogW2ZpZWxkLnNsaWNlKDAsIGF0KSwgZmllbGQuc2xpY2UoYXQgKyAxKV07XG4gICAgaWYgKGtleSA9PT0gJ3dvcmt0cmVlJykgb3V0LnB1c2goeyBwYXRoOiB2YWx1ZSwgaGVhZDogJycgfSk7XG4gICAgY29uc3QgdyA9IG91dFtvdXQubGVuZ3RoIC0gMV07XG4gICAgaWYgKCF3KSBjb250aW51ZTtcbiAgICBpZiAoa2V5ID09PSAnSEVBRCcpIHcuaGVhZCA9IHZhbHVlO1xuICAgIGlmIChrZXkgPT09ICdicmFuY2gnKSB3LmJyYW5jaCA9IHZhbHVlLnJlcGxhY2UoL15yZWZzXFwvaGVhZHNcXC8vLCAnJyk7XG4gICAgaWYgKGtleSA9PT0gJ2xvY2tlZCcpIHcubG9ja2VkID0gdmFsdWU7XG4gICAgaWYgKGtleSA9PT0gJ3BydW5hYmxlJykgdy5nb25lID0gdHJ1ZTtcbiAgfVxuICByZXR1cm4geyBsaXN0OiBvdXQgfTtcbn1cblxuLyoqIFRoZSBjb21taXQgYHJlZmAgbmFtZXMsIG9yIG51bGwuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gY29tbWl0T2YocnVuOiBSdW4sIGRpcjogc3RyaW5nLCByZWY6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nIHwgbnVsbD4ge1xuICBjb25zdCByID0gYXdhaXQgcnVuKCdnaXQnLCBbJ3Jldi1wYXJzZScsICctcScsICctLXZlcmlmeScsIGAke3JlZn1ee2NvbW1pdH1gXSwgZGlyKTtcbiAgcmV0dXJuIHIuY29kZSA9PT0gMCA/IHIuc3Rkb3V0LnRyaW0oKSA6IG51bGw7XG59XG5cbi8qKiBXaGV0aGVyIGBjb21taXRgIGlzIGBvZmAgb3Igb25lIG9mIGl0cyBhbmNlc3RvcnM7IGZhbHNlIHRvbyB3aGVuIGdpdCBjYW5ub3Qgc2F5LiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGlzQW5jZXN0b3IocnVuOiBSdW4sIGRpcjogc3RyaW5nLCBjb21taXQ6IHN0cmluZywgb2Y6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICByZXR1cm4gKGF3YWl0IHJ1bignZ2l0JywgWydtZXJnZS1iYXNlJywgJy0taXMtYW5jZXN0b3InLCBjb21taXQsIG9mXSwgZGlyKSkuY29kZSA9PT0gMDtcbn1cblxuLyoqIFRoZSBmb2xkZXIgZ2l0IGtlZXBzIGZvciB0aGUgY2hlY2tvdXQgYXQgYGRpcmA6IGl0cyBIRUFELCBpbmRleCBhbmQsIGZvciBhIHdvcmt0cmVlLCBpdHMgc3VibW9kdWxlcycgcmVwb3NpdG9yaWVzLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGdpdERpcihydW46IFJ1biwgZGlyOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZyB8IG51bGw+IHtcbiAgY29uc3QgciA9IGF3YWl0IHJ1bignZ2l0JywgWydyZXYtcGFyc2UnLCAnLS1hYnNvbHV0ZS1naXQtZGlyJ10sIGRpcik7XG4gIHJldHVybiByLmNvZGUgPT09IDAgPyByLnN0ZG91dC5yZXBsYWNlKC9cXG4kLywgJycpIDogbnVsbDtcbn1cblxuLyoqIFdoZW4gaXQgd2FzIGxhc3QgY29tbWl0dGVkIGluIG9yIHN3aXRjaGVkOiBnaXQgd3JpdGVzIGl0cyBsb2cgdGhlbi4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsYXN0QWN0aXZlKHJ1bjogUnVuLCBwYXRoOiBzdHJpbmcpOiBQcm9taXNlPG51bWJlciB8IG51bGw+IHtcbiAgY29uc3QgZGlyID0gYXdhaXQgZ2l0RGlyKHJ1biwgcGF0aCk7XG4gIGZvciAoY29uc3QgZmlsZSBvZiBkaXIgPyBbJ2xvZ3MvSEVBRCcsICdIRUFEJ10gOiBbXSkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gc3RhdFN5bmMoam9pbihkaXIhLCBmaWxlKSkubXRpbWVNcztcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFRoZSBuZXh0IG9uZS5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIG51bGw7XG59XG4iLCAiLy8gVGhlIGNvcGllcyBvZiB0aGUgcHJvamVjdCB3aG9zZSBjaGFuZ2VzIGNhbiBiZSBzaG93bjogaXRzIHdvcmt0cmVlcyBhbmQgdGhlIHByb2plY3QgaXRzZWxmLlxuaW1wb3J0IHsgZXhpc3RzU3luYyB9IGZyb20gJ2ZzJztcbmltcG9ydCB7IGJhc2VuYW1lIH0gZnJvbSAncGF0aCc7XG5pbXBvcnQgeyBsYXN0QWN0aXZlLCBsaXN0V29ya3RyZWVzIH0gZnJvbSAnLi4vLi4vd29ya3RyZWVzL3NyYy9naXQnO1xuaW1wb3J0IHR5cGUgeyBSdW4gfSBmcm9tICcuLi8uLi93b3JrdHJlZXMvc3JjL3J1bic7XG5pbXBvcnQgeyB0aWNrZXRzT2YsIHR5cGUgVGlja2V0cyB9IGZyb20gJy4uLy4uL3dvcmt0cmVlcy9zcmMvc29ydCc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29weSB7XG4gIHBhdGg6IHN0cmluZztcbiAgLyoqIFRoZSBmb2xkZXIncyBuYW1lLiAqL1xuICBuYW1lOiBzdHJpbmc7XG4gIC8qKiBUaGUgcHJvamVjdCBpdHNlbGYsIG5vdCBhIHdvcmt0cmVlIG9mIGl0LiAqL1xuICBwcm9qZWN0OiBib29sZWFuO1xufVxuZXhwb3J0IHR5cGUgQ29waWVzID0geyBsaXN0OiBDb3B5W10gfSB8IHsgbm9HaXQ6IHRydWUgfSB8IHsgZXJyb3I6IHN0cmluZyB9O1xuXG4vKiogUnVucyBgam9iYCBvbiBlYWNoIG9mIGBpdGVtc2AsIGB3aWR0aGAgYXQgb25jZSwgYW5kIGdpdmVzIHRoZSByZXN1bHRzIGluIHRoZSBpdGVtcycgb3JkZXIuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcG9vbDxULCBSPihpdGVtczogcmVhZG9ubHkgVFtdLCB3aWR0aDogbnVtYmVyLCBqb2I6IChpdGVtOiBUKSA9PiBQcm9taXNlPFI+KTogUHJvbWlzZTxSW10+IHtcbiAgY29uc3Qgb3V0OiBSW10gPSBuZXcgQXJyYXkoaXRlbXMubGVuZ3RoKTtcbiAgbGV0IG5leHQgPSAwO1xuICBjb25zdCB3b3JrZXIgPSBhc3luYyAoKSA9PiB7XG4gICAgZm9yIChsZXQgaSA9IG5leHQrKzsgaSA8IGl0ZW1zLmxlbmd0aDsgaSA9IG5leHQrKykgb3V0W2ldID0gYXdhaXQgam9iKGl0ZW1zW2ldISk7XG4gIH07XG4gIGF3YWl0IFByb21pc2UuYWxsKEFycmF5LmZyb20oeyBsZW5ndGg6IE1hdGgubWluKHdpZHRoLCBpdGVtcy5sZW5ndGgpIH0sIHdvcmtlcikpO1xuICByZXR1cm4gb3V0O1xufVxuXG4vKiogRXZlcnkgY29weSBvZiB0aGUgcmVwb3NpdG9yeSBgcm9vdGAgaXMgaW46IHRoZSB3b3JrdHJlZXMsIG5ld2VzdCB3b3JrIGZpcnN0LCB0aGVuIHRoZSBwcm9qZWN0LiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxpc3RDb3BpZXMocnVuOiBSdW4sIHJvb3Q6IHN0cmluZyk6IFByb21pc2U8Q29waWVzPiB7XG4gIGNvbnN0IGxpc3RlZCA9IGF3YWl0IGxpc3RXb3JrdHJlZXMocnVuLCByb290KTtcbiAgaWYgKCEoJ2xpc3QnIGluIGxpc3RlZCkpIHJldHVybiBsaXN0ZWQ7XG4gIGNvbnN0IFttYWluLCAuLi5yZXN0XSA9IGxpc3RlZC5saXN0O1xuICBjb25zdCB0aGVyZSA9IHJlc3QuZmlsdGVyKCh3KSA9PiAhdy5nb25lICYmIGV4aXN0c1N5bmMody5wYXRoKSk7XG4gIGNvbnN0IGRhdGVkID0gYXdhaXQgcG9vbCh0aGVyZSwgOCwgYXN5bmMgKHcpID0+ICh7IHcsIGF0OiAoYXdhaXQgbGFzdEFjdGl2ZShydW4sIHcucGF0aCkpID8/IDAgfSkpO1xuICBkYXRlZC5zb3J0KChhLCBiKSA9PiBiLmF0IC0gYS5hdCB8fCBhLncucGF0aC5sb2NhbGVDb21wYXJlKGIudy5wYXRoKSk7XG4gIGNvbnN0IGNvcHkgPSAocGF0aDogc3RyaW5nLCBwcm9qZWN0OiBib29sZWFuKTogQ29weSA9PiAoeyBwYXRoLCBuYW1lOiBiYXNlbmFtZShwYXRoKSwgcHJvamVjdCB9KTtcbiAgLy8gQSBiYXJlIHJlcG9zaXRvcnkgaGFzIG5vIGZpbGVzIG9mIGl0cyBvd24sIGFuZCBnaXQgbmFtZXMgbm8gY29tbWl0IGZvciBpdC5cbiAgcmV0dXJuIHsgbGlzdDogWy4uLmRhdGVkLm1hcCgoeyB3IH0pID0+IGNvcHkody5wYXRoLCBmYWxzZSkpLCAuLi4obWFpbj8uaGVhZCA/IFtjb3B5KG1haW4ucGF0aCwgdHJ1ZSldIDogW10pXSB9O1xufVxuXG4vKiogVGhlIHdvcmRzIGZvciBlYWNoIGNvcHksIGJ5IHBhdGguIFR3byBmb2xkZXJzIG9mIG9uZSB0aWNrZXQgYXJlIHRvbGQgYXBhcnQgYnkgdGhlaXIgbmFtZXMuICovXG5leHBvcnQgZnVuY3Rpb24gbGFiZWxzKGNvcGllczogcmVhZG9ubHkgQ29weVtdLCB0aWNrZXRzOiBUaWNrZXRzIHwgbnVsbCk6IE1hcDxzdHJpbmcsIHN0cmluZz4ge1xuICBjb25zdCBwbGFpbiA9IGNvcGllcy5tYXAoKGMpID0+IHtcbiAgICBpZiAoYy5wcm9qZWN0KSByZXR1cm4gJ1RoaXMgcHJvamVjdDogbm90IGNvbW1pdHRlZCc7XG4gICAgY29uc3QgdGlja2V0ID0gdGlja2V0c09mKGMubmFtZSwgdGlja2V0cylbMF07XG4gICAgcmV0dXJuIHRpY2tldD8udGl0bGUgPyBgJHt0aWNrZXQuaWR9OiAke3RpY2tldC50aXRsZX1gIDogYy5uYW1lO1xuICB9KTtcbiAgcmV0dXJuIG5ldyBNYXAoY29waWVzLm1hcCgoYywgaSkgPT4gW2MucGF0aCwgcGxhaW4uaW5kZXhPZihwbGFpbltpXSEpICE9PSBwbGFpbi5sYXN0SW5kZXhPZihwbGFpbltpXSEpID8gYCR7cGxhaW5baV19ICgke2MubmFtZX0pYCA6IHBsYWluW2ldIV0pKTtcbn1cbiIsICIvLyBUdXJucyB3aGF0IGdpdCBzYXlzIGFib3V0IG9uZSBmaWxlIGludG8gdGhlIGxpbmVzIHVpLmRpZmYgZHJhd3MuIFB1cmUuXG5pbXBvcnQgdHlwZSB7IERpZmZMaW5lLCBEaWZmTGluZUtpbmQgfSBmcm9tICdoZWxlbml0ZSc7XG5cbi8qKiBBIGxpbmUgd2l0aCBpdHMgbnVtYmVyOiBpbiB0aGUgZmlsZSBhcyBpdCBpcyBub3csIG9yIGZvciBhIHJlbW92ZWQgbGluZSBpbiB0aGUgZmlsZSBhcyBpdCB3YXMuICovXG5leHBvcnQgdHlwZSBMaW5lID0geyBraW5kOiBEaWZmTGluZUtpbmQ7IHRleHQ6IHN0cmluZzsgbjogbnVtYmVyIH0gfCBFeHRyYWN0PERpZmZMaW5lLCB7IGtpbmQ6ICdnYXAnIH0+O1xuXG4vKiogQSBsb25nZXIgbGluZSwgc3VjaCBhcyBvbmUgb2YgYSBtaW5pZmllZCBmaWxlLCBpcyBjdXQ6IGRyYXdpbmcgaXQgd2hvbGUgd291bGQgaG9sZCB1cCB0aGUgd2luZG93LiAqL1xuY29uc3QgTE9OR0VTVCA9IDIwMDA7XG5cbmZ1bmN0aW9uIGNsZWFuKHRleHQ6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGxpbmUgPSB0ZXh0LmVuZHNXaXRoKCdcXHInKSA/IHRleHQuc2xpY2UoMCwgLTEpIDogdGV4dDtcbiAgcmV0dXJuIGxpbmUubGVuZ3RoID4gTE9OR0VTVCA/IGAke2xpbmUuc2xpY2UoMCwgTE9OR0VTVCl9XHUyMDI2ICgkeyhsaW5lLmxlbmd0aCAtIExPTkdFU1QpLnRvTG9jYWxlU3RyaW5nKCdlbicpfSBtb3JlIGNoYXJhY3RlcnMpYCA6IGxpbmU7XG59XG5cbi8qKiBUaGUgbGluZXMgb2YgYSB0ZXh0OyBhIGxpbmUgZW5kIGF0IGl0cyBlbmQgc3RhcnRzIG5vIGxpbmUgb2YgaXRzIG93bi4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzcGxpdCh0ZXh0OiBzdHJpbmcpOiBzdHJpbmdbXSB7XG4gIGlmICghdGV4dCkgcmV0dXJuIFtdO1xuICBjb25zdCBsaW5lcyA9IHRleHQuc3BsaXQoJ1xcbicpO1xuICBpZiAobGluZXNbbGluZXMubGVuZ3RoIC0gMV0gPT09ICcnKSBsaW5lcy5wb3AoKTtcbiAgcmV0dXJuIGxpbmVzO1xufVxuXG4vKiogRXZlcnkgbGluZSBvZiBhIG5ldyBvciBhIGRlbGV0ZWQgZmlsZS4gKi9cbmV4cG9ydCBjb25zdCB3aG9sZSA9ICh0ZXh0OiBzdHJpbmcsIGtpbmQ6ICdhZGRlZCcgfCAncmVtb3ZlZCcpOiBMaW5lW10gPT4gc3BsaXQodGV4dCkubWFwKChsLCBpKSA9PiAoeyBraW5kLCB0ZXh0OiBjbGVhbihsKSwgbjogaSArIDEgfSkpO1xuXG5jb25zdCBIVU5LID0gL15AQCAtKFxcZCspKD86LChcXGQrKSk/IFxcKyhcXGQrKSg/OiwoXFxkKykpPyBAQC87XG5cbi8qKlxuICogVGhlIGxpbmVzIG9mIGBnaXQgZGlmZmAgZm9yIG9uZSBmaWxlLCB3aXRoIGEgZ2FwIHdoZXJlIGxpbmVzIGFyZSBsZWZ0IG91dC4gYHRvdGFsYCBpcyBob3cgbWFueSBsaW5lcyB0aGUgZmlsZSBoYXMgbm93LFxuICogZm9yIHRoZSBnYXAgYXQgdGhlIGVuZC4gTnVsbCB3aGVuIGdpdCBjYWxscyB0aGUgZmlsZSBiaW5hcnkuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZURpZmYob3V0OiBzdHJpbmcsIHRvdGFsOiBudW1iZXIpOiBMaW5lW10gfCBudWxsIHtcbiAgY29uc3QgbGluZXM6IExpbmVbXSA9IFtdO1xuICBjb25zdCBnYXAgPSAoY291bnQ6IG51bWJlcikgPT4ge1xuICAgIGlmIChjb3VudCA+IDApIGxpbmVzLnB1c2goeyBraW5kOiAnZ2FwJywgY291bnQgfSk7XG4gIH07XG4gIC8qKiBUaGUgZmlyc3QgbGluZSBvZiB0aGUgZmlsZSBhcyBpdCBpcyBub3cgdGhhdCBpcyBub3QgYWNjb3VudGVkIGZvciB5ZXQuICovXG4gIGxldCBuZXh0ID0gMTtcbiAgLy8gV2hhdCB0aGUgaHVuayBzdGlsbCBob2xkcy4gQ291bnRpbmcgdGVsbHMgYSByZW1vdmVkIFwiLS0geFwiIGZyb20gdGhlIGhlYWQgb2YgYSBmaWxlLlxuICBsZXQgYmVmb3JlID0gMDtcbiAgbGV0IGFmdGVyID0gMDtcbiAgLy8gVGhlIG51bWJlciBvZiB0aGUgaHVuaydzIG5leHQgbGluZSBpbiB0aGUgZmlsZSBhcyBpdCB3YXMgYW5kIGFzIGl0IGlzLlxuICBsZXQgd2FzID0gMDtcbiAgbGV0IGlzID0gMDtcbiAgbGV0IGh1bmtzID0gMDtcbiAgZm9yIChjb25zdCBsaW5lIG9mIG91dC5zcGxpdCgnXFxuJykpIHtcbiAgICBpZiAoYmVmb3JlID4gMCB8fCBhZnRlciA+IDApIHtcbiAgICAgIGNvbnN0IHNpZ24gPSBsaW5lWzBdO1xuICAgICAgaWYgKHNpZ24gPT09ICdcXFxcJykgY29udGludWU7XG4gICAgICBpZiAoc2lnbiA9PT0gJysnKSBhZnRlci0tO1xuICAgICAgZWxzZSBpZiAoc2lnbiA9PT0gJy0nKSBiZWZvcmUtLTtcbiAgICAgIGVsc2Uge1xuICAgICAgICBiZWZvcmUtLTtcbiAgICAgICAgYWZ0ZXItLTtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHRleHQgPSBjbGVhbihsaW5lLnNsaWNlKDEpKTtcbiAgICAgIGlmIChzaWduID09PSAnLScpIGxpbmVzLnB1c2goeyBraW5kOiAncmVtb3ZlZCcsIHRleHQsIG46IHdhcysrIH0pO1xuICAgICAgZWxzZSB7XG4gICAgICAgIGxpbmVzLnB1c2goeyBraW5kOiBzaWduID09PSAnKycgPyAnYWRkZWQnIDogJ3NhbWUnLCB0ZXh0LCBuOiBpcysrIH0pO1xuICAgICAgICBpZiAoc2lnbiAhPT0gJysnKSB3YXMrKztcbiAgICAgIH1cbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBjb25zdCBhdCA9IEhVTksuZXhlYyhsaW5lKTtcbiAgICBpZiAoIWF0KSB7XG4gICAgICBpZiAoL15CaW5hcnkgZmlsZXMgLiogZGlmZmVyXFxyPyQvLnRlc3QobGluZSkpIHJldHVybiBudWxsO1xuICAgICAgY29udGludWU7XG4gICAgfVxuICAgIGJlZm9yZSA9IE51bWJlcihhdFsyXSA/PyAxKTtcbiAgICBhZnRlciA9IE51bWJlcihhdFs0XSA/PyAxKTtcbiAgICB3YXMgPSBOdW1iZXIoYXRbMV0pO1xuICAgIGlzID0gTnVtYmVyKGF0WzNdKTtcbiAgICAvLyBBIGh1bmsgdGhhdCBsZWF2ZXMgbm8gbGluZSBuYW1lcyB0aGUgbGluZSBiZWZvcmUgaXQuXG4gICAgY29uc3Qgc3RhcnQgPSBOdW1iZXIoYXRbM10pICsgKGFmdGVyID09PSAwID8gMSA6IDApO1xuICAgIGdhcChzdGFydCAtIG5leHQpO1xuICAgIG5leHQgPSBzdGFydCArIGFmdGVyO1xuICAgIGh1bmtzKys7XG4gIH1cbiAgaWYgKGh1bmtzKSBnYXAodG90YWwgLSBuZXh0ICsgMSk7XG4gIHJldHVybiBsaW5lcztcbn1cbiIsICIvLyBUaGUgZmlsZXMgdGhhdCBhcmUgY2hhbmdlZCBpbiBhbm90aGVyIGNvcHkgb2YgdGhlIHByb2plY3QgdG9vOiBpbiB0aGUgd29ya3RyZWUgb2YgYSB0aWNrZXQgdGhhdCBpcyBub3QgZmluaXNoZWQsIG9yIGluXG4vLyB0aGUgcHJvamVjdCBpdHNlbGYuIFJlYWQgd2l0aCBnaXQsIGxpa2UgdGhlIGNoYW5nZXMgdGhlbXNlbHZlczsgbm90aGluZyBoZXJlIHdyaXRlcy5cbmltcG9ydCB7IGNvbW1pdE9mIH0gZnJvbSAnLi4vLi4vd29ya3RyZWVzL3NyYy9naXQnO1xuaW1wb3J0IHR5cGUgeyBSdW4gfSBmcm9tICcuLi8uLi93b3JrdHJlZXMvc3JjL3J1bic7XG5pbXBvcnQgeyBpc0Nsb3NlZCwgdGlja2V0c09mLCB0eXBlIFRpY2tldHMgfSBmcm9tICcuLi8uLi93b3JrdHJlZXMvc3JjL3NvcnQnO1xuaW1wb3J0IHsgY2hhbmdlZFNpbmNlLCByZWFkQ2hhbmdlcywgdHlwZSBDaGFuZ2VzLCB0eXBlIEZpbGVDaGFuZ2UgfSBmcm9tICcuL2NoYW5nZXMnO1xuaW1wb3J0IHsgbGFiZWxzLCBwb29sLCB0eXBlIENvcHkgfSBmcm9tICcuL2NvcGllcyc7XG5cbi8qKiBBbm90aGVyIGNvcHkgdGhhdCBjaGFuZ2VzIHRoZSBmaWxlLCBhbmQgdGhlIGZpbGUncyBrZXkgdGhlcmUuICovXG5leHBvcnQgaW50ZXJmYWNlIFBsYWNlIHtcbiAgY29weTogc3RyaW5nO1xuICBrZXk6IHN0cmluZztcbn1cbmV4cG9ydCBpbnRlcmZhY2UgU2hhcmVkIHtcbiAgLyoqIEJ5IHRoZSBmaWxlJ3Mga2V5LCB0aGUgcGxhY2VzIGluIHRoZSBvcmRlciBvZiB0aGUgY29waWVzLiBPbmx5IGZpbGVzIHdpdGggYSBwbGFjZSBhcmUgaW4gaXQuICovXG4gIGZpbGVzOiBSZWNvcmQ8c3RyaW5nLCBQbGFjZVtdPjtcbiAgLyoqIFRoZSBjb3BpZXMgdGhhdCBjb3VsZCBub3QgYmUgcmVhZC4gKi9cbiAgdW5yZWFkOiBzdHJpbmdbXTtcbn1cbmV4cG9ydCBjb25zdCBOT1RISU5HOiBTaGFyZWQgPSB7IGZpbGVzOiB7fSwgdW5yZWFkOiBbXSB9O1xuXG4vKiogVGhlIG9wZW4gdGlja2V0IGEgd29ya3RyZWUgaXMgb2YsIG9yIHVuZGVmaW5lZC4gKi9cbmNvbnN0IG9wZW5UaWNrZXQgPSAoY29weTogQ29weSwgdGlja2V0czogVGlja2V0cyB8IG51bGwpID0+IHtcbiAgY29uc3QgdGlja2V0ID0gY29weS5wcm9qZWN0ID8gdW5kZWZpbmVkIDogdGlja2V0c09mKGNvcHkubmFtZSwgdGlja2V0cylbMF07XG4gIHJldHVybiB0aWNrZXQgJiYgIWlzQ2xvc2VkKHRpY2tldCkgPyB0aWNrZXQgOiB1bmRlZmluZWQ7XG59O1xuXG4vKiogVGhlIGNvcGllcyBgY29weWAgaXMgY29tcGFyZWQgd2l0aDogd29ya3RyZWVzIG9mIG90aGVyIHRpY2tldHMgdGhhdCBhcmUgbm90IGZpbmlzaGVkLCBhbmQgdGhlIHByb2plY3QuICovXG5leHBvcnQgZnVuY3Rpb24gb3RoZXJzT2YoY29weTogQ29weSwgY29waWVzOiByZWFkb25seSBDb3B5W10sIHRpY2tldHM6IFRpY2tldHMgfCBudWxsKTogQ29weVtdIHtcbiAgY29uc3Qgb3duID0gY29weS5wcm9qZWN0ID8gdW5kZWZpbmVkIDogdGlja2V0c09mKGNvcHkubmFtZSwgdGlja2V0cylbMF0/LmlkO1xuICByZXR1cm4gY29waWVzLmZpbHRlcigoYykgPT4ge1xuICAgIGlmIChjLnBhdGggPT09IGNvcHkucGF0aCkgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IHRpY2tldCA9IG9wZW5UaWNrZXQoYywgdGlja2V0cyk7XG4gICAgcmV0dXJuIGMucHJvamVjdCB8fCAoISF0aWNrZXQgJiYgdGlja2V0LmlkICE9PSBvd24pO1xuICB9KTtcbn1cblxuLyoqIEV2ZXJ5IG5hbWUgYSBmaWxlIGhhcyBvciBoYWQuICovXG5jb25zdCBuYW1lcyA9IChmOiBGaWxlQ2hhbmdlKSA9PiAoZi5mcm9tID8gW2YucGF0aCwgZi5mcm9tXSA6IFtmLnBhdGhdKTtcblxuLyoqIFRoZSBmaWxlcyBvZiBgY2hhbmdlc2AgdGhhdCB3ZXJlIGFsc28gY2hhbmdlZCBzaW5jZSBgcGFydGVkYCwgZWFjaCB3aXRoIGFsbCBpdHMgbmFtZXMgc2luY2UgdGhlbiwgdGhlIG9uZSBpdCBoYXMgbm93IGZpcnN0LiAqL1xuYXN5bmMgZnVuY3Rpb24gc2luY2VQYXJ0aW5nKHJ1bjogUnVuLCBjb3B5OiBDb3B5LCBjaGFuZ2VzOiBDaGFuZ2VzLCBwYXJ0ZWQ6IHN0cmluZyk6IFByb21pc2U8eyBrZXk6IHN0cmluZzsgbmFtZXM6IHN0cmluZ1tdIH1bXT4ge1xuICAvLyBXaGF0IHRoZSBjb3B5IGdvdCBmcm9tIHRoZSBtYWluIGJyYW5jaCwgb3IgZnJvbSB0aGUgYnJhbmNoIGl0IHNoYXJlcyB3aXRoIHRoZSBvdGhlciwgaXMgaW4gb25seSBvbmUgb2YgdGhlIHR3byBsaXN0cy5cbiAgY29uc3Qgc2luY2UgPSBjaGFuZ2VzLmJhc2UgPT09IHBhcnRlZCA/IGNoYW5nZXMuZmlsZXMgOiBbLi4uKGF3YWl0IGNoYW5nZWRTaW5jZShydW4sIGNvcHksIHBhcnRlZCkpLCAuLi5jaGFuZ2VzLmZpbGVzLmZpbHRlcigoZikgPT4gZi51bnRyYWNrZWQpXTtcbiAgY29uc3QgYnkgPSBuZXcgTWFwPHN0cmluZywgU2V0PHN0cmluZz4+KCk7XG4gIGZvciAoY29uc3QgZiBvZiBzaW5jZSkgZm9yIChjb25zdCBuIG9mIG5hbWVzKGYpKSBieS5zZXQobiwgbmV3IFNldChbLi4uKGJ5LmdldChuKSA/PyBbXSksIC4uLm5hbWVzKGYpXSkpO1xuICByZXR1cm4gY2hhbmdlcy5maWxlcy5mbGF0TWFwKChmKSA9PiAoYnkuaGFzKGYucGF0aCkgPyBbeyBrZXk6IGYua2V5LCBuYW1lczogWy4uLm5ldyBTZXQoW2YucGF0aCwgLi4uYnkuZ2V0KGYucGF0aCkhXSldIH1dIDogW10pKTtcbn1cblxuLyoqIEZvciBlYWNoIGZpbGUgb2YgYG1pbmVgIHRoYXQgYG90aGVyYCBjaGFuZ2VkIHRvbyBzaW5jZSB0aGUgdHdvIHBhcnRlZCwgaXRzIGtleSB0aGVyZS4gUmVqZWN0cyB3aGVuIGdpdCBjYW5ub3QgdGVsbC4gKi9cbmFzeW5jIGZ1bmN0aW9uIG1lZXQocnVuOiBSdW4sIGNvcHk6IENvcHksIG1pbmU6IENoYW5nZXMsIGhlYWQ6IHN0cmluZywgb3RoZXI6IENvcHksIGNvcGllczogcmVhZG9ubHkgQ29weVtdKTogUHJvbWlzZTxNYXA8c3RyaW5nLCBzdHJpbmc+PiB7XG4gIGNvbnN0IFt0aGVpcnMsIHRoZXJlXSA9IGF3YWl0IFByb21pc2UuYWxsKFtyZWFkQ2hhbmdlcyhydW4sIG90aGVyLCBjb3BpZXMpLCBjb21taXRPZihydW4sIG90aGVyLnBhdGgsICdIRUFEJyldKTtcbiAgY29uc3QgZm91bmQgPSBuZXcgTWFwPHN0cmluZywgc3RyaW5nPigpO1xuICBpZiAoIXRoZWlycy5maWxlcy5sZW5ndGgpIHJldHVybiBmb3VuZDtcbiAgY29uc3QgYmFzZSA9IGF3YWl0IHJ1bignZ2l0JywgWydtZXJnZS1iYXNlJywgaGVhZCwgdGhlcmUgPz8gJyddLCBjb3B5LnBhdGgpO1xuICBpZiAoYmFzZS5jb2RlICE9PSAwKSB0aHJvdyBuZXcgRXJyb3IoYmFzZS5zdGRlcnIudHJpbSgpIHx8ICdUaGUgdHdvIGhhdmUgbm8gY29tbWl0IGluIGNvbW1vbi4nKTtcbiAgY29uc3QgcGFydGVkID0gYmFzZS5zdGRvdXQudHJpbSgpO1xuICBjb25zdCBbYSwgYl0gPSBhd2FpdCBQcm9taXNlLmFsbChbc2luY2VQYXJ0aW5nKHJ1biwgY29weSwgbWluZSwgcGFydGVkKSwgc2luY2VQYXJ0aW5nKHJ1biwgb3RoZXIsIHRoZWlycywgcGFydGVkKV0pO1xuICBjb25zdCBieSA9IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCk7XG4gIC8vIFRoZSBmaWxlIHRoYXQgaGFzIHRoZSBuYW1lIG5vdyBnb2VzIGJlZm9yZSBvbmUgdGhhdCBoYWQgaXQuXG4gIGZvciAoY29uc3QgcGljayBvZiBbKGY6IHsgbmFtZXM6IHN0cmluZ1tdIH0pID0+IGYubmFtZXMuc2xpY2UoMSksIChmOiB7IG5hbWVzOiBzdHJpbmdbXSB9KSA9PiBmLm5hbWVzLnNsaWNlKDAsIDEpXSkgZm9yIChjb25zdCBmIG9mIGIpIGZvciAoY29uc3QgbiBvZiBwaWNrKGYpKSBieS5zZXQobiwgZi5rZXkpO1xuICBmb3IgKGNvbnN0IGYgb2YgYSkge1xuICAgIGNvbnN0IGhpdCA9IGYubmFtZXMuZmluZCgobikgPT4gYnkuaGFzKG4pKTtcbiAgICBpZiAoaGl0ICE9PSB1bmRlZmluZWQpIGZvdW5kLnNldChmLmtleSwgYnkuZ2V0KGhpdCkhKTtcbiAgfVxuICByZXR1cm4gZm91bmQ7XG59XG5cbi8qKiBXaGljaCBmaWxlcyBvZiBgY2hhbmdlc2AgYXJlIGNoYW5nZWQgaW4gYG90aGVyc2AgdG9vLiBOZXZlciByZWplY3RzOiBhIGNvcHkgdGhhdCBjYW5ub3QgYmUgcmVhZCBpcyBuYW1lZCBpbiBgdW5yZWFkYC4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiByZWFkU2hhcmVkKHJ1bjogUnVuLCBjb3B5OiBDb3B5LCBjaGFuZ2VzOiBDaGFuZ2VzLCBvdGhlcnM6IHJlYWRvbmx5IENvcHlbXSwgY29waWVzOiByZWFkb25seSBDb3B5W10sIHNpZ25hbD86IEFib3J0U2lnbmFsKTogUHJvbWlzZTxTaGFyZWQ+IHtcbiAgaWYgKCFjaGFuZ2VzLmZpbGVzLmxlbmd0aCB8fCAhb3RoZXJzLmxlbmd0aCkgcmV0dXJuIE5PVEhJTkc7XG4gIGNvbnN0IGhlYWQgPSBhd2FpdCBjb21taXRPZihydW4sIGNvcHkucGF0aCwgJ0hFQUQnKS5jYXRjaCgoKSA9PiBudWxsKTtcbiAgY29uc3QgbWV0ID0gYXdhaXQgcG9vbChvdGhlcnMsIDQsIGFzeW5jIChvdGhlcikgPT4ge1xuICAgIGlmICghaGVhZCB8fCBzaWduYWw/LmFib3J0ZWQpIHJldHVybiBudWxsO1xuICAgIHJldHVybiBtZWV0KHJ1biwgY29weSwgY2hhbmdlcywgaGVhZCwgb3RoZXIsIGNvcGllcykuY2F0Y2goKCkgPT4gbnVsbCk7XG4gIH0pO1xuICBjb25zdCBmaWxlczogU2hhcmVkWydmaWxlcyddID0ge307XG4gIG1ldC5mb3JFYWNoKChmb3VuZCwgaSkgPT4ge1xuICAgIGZvciAoY29uc3QgW2tleSwgdGhlcmVdIG9mIGZvdW5kID8/IFtdKSAoZmlsZXNba2V5XSA/Pz0gW10pLnB1c2goeyBjb3B5OiBvdGhlcnNbaV0hLnBhdGgsIGtleTogdGhlcmUgfSk7XG4gIH0pO1xuICByZXR1cm4geyBmaWxlcywgdW5yZWFkOiBvdGhlcnMuZmlsdGVyKChfLCBpKSA9PiAhbWV0W2ldKS5tYXAoKGMpID0+IGMucGF0aCkgfTtcbn1cblxuLyoqIFRoZSBmaWxlcywgdGhvc2UgdGhhdCBhcmUgY2hhbmdlZCBlbHNld2hlcmUgdG9vIGZpcnN0LiAqL1xuZXhwb3J0IGNvbnN0IGluT3JkZXIgPSAoZmlsZXM6IHJlYWRvbmx5IEZpbGVDaGFuZ2VbXSwgc2hhcmVkOiBTaGFyZWQpOiBGaWxlQ2hhbmdlW10gPT4gWy4uLmZpbGVzLmZpbHRlcigoZikgPT4gc2hhcmVkLmZpbGVzW2Yua2V5XSksIC4uLmZpbGVzLmZpbHRlcigoZikgPT4gIXNoYXJlZC5maWxlc1tmLmtleV0pXTtcblxuLyoqIFwiVFJJUFMtMjgsIFRSSVBTLTMwIGFuZCBpbiB0aGlzIHByb2plY3RcIiAqL1xuZnVuY3Rpb24gbGlzdChwYXRoczogUmVhZG9ubHlTZXQ8c3RyaW5nPiwgY29waWVzOiByZWFkb25seSBDb3B5W10sIHRpY2tldHM6IFRpY2tldHMgfCBudWxsKTogc3RyaW5nIHtcbiAgY29uc3QgdGhlcmUgPSBjb3BpZXMuZmlsdGVyKChjKSA9PiBwYXRocy5oYXMoYy5wYXRoKSk7XG4gIGNvbnN0IGlkcyA9IFsuLi5uZXcgU2V0KHRoZXJlLmZpbHRlcigoYykgPT4gIWMucHJvamVjdCkubWFwKChjKSA9PiBvcGVuVGlja2V0KGMsIHRpY2tldHMpPy5pZCA/PyBjLm5hbWUpKV07XG4gIGNvbnN0IHBhcnRzID0gdGhlcmUuc29tZSgoYykgPT4gYy5wcm9qZWN0KSA/IFsuLi5pZHMsICdpbiB0aGlzIHByb2plY3QnXSA6IFsuLi5pZHNdO1xuICBjb25zdCBsYXN0ID0gcGFydHMucG9wKCkgPz8gJyc7XG4gIGNvbnN0IHRleHQgPSBwYXJ0cy5sZW5ndGggPyBgJHtwYXJ0cy5qb2luKCcsICcpfSBhbmQgJHtsYXN0fWAgOiBsYXN0O1xuICByZXR1cm4gaWRzLmxlbmd0aCA/IGBpbiAke3RleHR9YCA6IHRleHQ7XG59XG5cbi8qKiBUaGUgbGluZSBhYm92ZSB0aGUgZmlsZXMsIG9yICcnIHdoZW4gdGhlcmUgaXMgbm90aGluZyB0byBzYXkuICovXG5leHBvcnQgZnVuY3Rpb24gc3VtbWFyeShzaGFyZWQ6IFNoYXJlZCwgY29waWVzOiByZWFkb25seSBDb3B5W10sIHRpY2tldHM6IFRpY2tldHMgfCBudWxsKTogc3RyaW5nIHtcbiAgY29uc3QgbiA9IE9iamVjdC5rZXlzKHNoYXJlZC5maWxlcykubGVuZ3RoO1xuICBjb25zdCBwYXRocyA9IG5ldyBTZXQoT2JqZWN0LnZhbHVlcyhzaGFyZWQuZmlsZXMpLmZsYXRNYXAoKHBsYWNlcykgPT4gcGxhY2VzLm1hcCgocCkgPT4gcC5jb3B5KSkpO1xuICBjb25zdCBvdXQgPSBzaGFyZWQudW5yZWFkLmxlbmd0aDtcbiAgcmV0dXJuIFtcbiAgICBuICYmIGAke24udG9Mb2NhbGVTdHJpbmcoJ2VuJyl9ICR7biA9PT0gMSA/ICdmaWxlIGlzJyA6ICdmaWxlcyBhcmUnfSBhbHNvIGNoYW5nZWQgJHtsaXN0KHBhdGhzLCBjb3BpZXMsIHRpY2tldHMpfWAsXG4gICAgb3V0ICYmIGAke291dC50b0xvY2FsZVN0cmluZygnZW4nKX0gJHtvdXQgPT09IDEgPyAnY29weScgOiAnY29waWVzJ30gY291bGQgbm90IGJlIGNoZWNrZWRgLFxuICBdLmZpbHRlcihCb29sZWFuKS5qb2luKCcuICcpO1xufVxuXG4vKiogVGhlIHRvb2x0aXAgb2YgYSBmaWxlJ3MgaWNvbi4gKi9cbmV4cG9ydCBmdW5jdGlvbiB0b29sdGlwKHBsYWNlczogcmVhZG9ubHkgUGxhY2VbXSwgY29waWVzOiByZWFkb25seSBDb3B5W10sIHRpY2tldHM6IFRpY2tldHMgfCBudWxsKTogc3RyaW5nIHtcbiAgY29uc3Qgb25seSA9IHBsYWNlcy5sZW5ndGggPT09IDEgJiYgY29waWVzLmZpbmQoKGMpID0+IGMucGF0aCA9PT0gcGxhY2VzWzBdIS5jb3B5KTtcbiAgaWYgKG9ubHkpIHJldHVybiBvbmx5LnByb2plY3QgPyAnQWxzbyBjaGFuZ2VkIGluIHRoaXMgcHJvamVjdCwgbm90IGNvbW1pdHRlZCcgOiBgQWxzbyBjaGFuZ2VkIGluICR7bGFiZWxzKGNvcGllcywgdGlja2V0cykuZ2V0KG9ubHkucGF0aCl9YDtcbiAgcmV0dXJuIGBBbHNvIGNoYW5nZWQgJHtsaXN0KG5ldyBTZXQocGxhY2VzLm1hcCgocCkgPT4gcC5jb3B5KSksIGNvcGllcywgdGlja2V0cyl9YDtcbn1cbiIsICIvLyBSdW5zIHRoZSBjaGVjayBmb3Igd2hvIGVsc2UgY2hhbmdlcyB0aGUgZmlsZXMgb24gc2hvdzogb25lIGF0IGEgdGltZSwgdGhlIG5ld2VzdCBjb3VudHMuXG5pbXBvcnQgeyBydW5Db21tYW5kLCB0eXBlIFJ1biB9IGZyb20gJy4uLy4uL3dvcmt0cmVlcy9zcmMvcnVuJztcbmltcG9ydCB0eXBlIHsgVGlja2V0cyB9IGZyb20gJy4uLy4uL3dvcmt0cmVlcy9zcmMvc29ydCc7XG5pbXBvcnQgdHlwZSB7IENoYW5nZXMgfSBmcm9tICcuL2NoYW5nZXMnO1xuaW1wb3J0IHR5cGUgeyBDb3B5IH0gZnJvbSAnLi9jb3BpZXMnO1xuaW1wb3J0IHsgTk9USElORywgb3RoZXJzT2YsIHJlYWRTaGFyZWQsIHR5cGUgU2hhcmVkIH0gZnJvbSAnLi9zaGFyZWQnO1xuXG4vKiogUnVucyBwcm9ncmFtcyB1bnRpbCBgc2lnbmFsYCBlbmRzIHRoZW0uICovXG5leHBvcnQgY29uc3QgcnVuVW50aWwgPSAoc2lnbmFsOiBBYm9ydFNpZ25hbCk6IFJ1biA9PiAoY21kLCBhcmdzLCBjd2QsIG8pID0+IHJ1bkNvbW1hbmQoY21kLCBhcmdzLCBjd2QsIHsgLi4ubywgc2lnbmFsIH0pO1xuXG5leHBvcnQgY2xhc3MgQ2hlY2sge1xuICBwcml2YXRlIHVuZGVyOiBBYm9ydENvbnRyb2xsZXIgfCBudWxsID0gbnVsbDtcbiAgLyoqIFRoZSBjb3BpZXMgdGhlIGxhc3Qgb25lIGNvbXBhcmVkIHdpdGguICovXG4gIHByaXZhdGUgbGFzdCA9ICcnO1xuXG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgdGlja2V0czogKCkgPT4gVGlja2V0cyB8IG51bGwpIHt9XG5cbiAgcHJpdmF0ZSBvdGhlcnMgPSAoY29weTogQ29weSwgY29waWVzOiByZWFkb25seSBDb3B5W10pID0+IG90aGVyc09mKGNvcHksIGNvcGllcywgdGhpcy50aWNrZXRzKCkpO1xuXG4gIC8qKiBXaGV0aGVyIG90aGVyIGNvcGllcyBjb3VudCBub3cgdGhhbiBpbiB0aGUgbGFzdCBjaGVjazogYSB0aWNrZXQgd2FzIGZpbmlzaGVkLCBvciB0aGUgdGlja2V0cyB3ZXJlIG5vdCBrbm93biB5ZXQuICovXG4gIHN0YWxlKGNvcHk6IENvcHksIGNvcGllczogcmVhZG9ubHkgQ29weVtdKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMub3RoZXJzKGNvcHksIGNvcGllcykubWFwKChjKSA9PiBjLnBhdGgpLmpvaW4oJ1xcbicpICE9PSB0aGlzLmxhc3Q7XG4gIH1cblxuICAvKiogTmV2ZXIgcmVqZWN0czsgbnVsbCB3aGVuIGl0IHdhcyBzdG9wcGVkIG9yIGFub3RoZXIgb25lIHRvb2sgaXRzIHBsYWNlLiAqL1xuICBhc3luYyBzdGFydChjb3B5OiBDb3B5LCBjaGFuZ2VzOiBDaGFuZ2VzLCBjb3BpZXM6IHJlYWRvbmx5IENvcHlbXSk6IFByb21pc2U8U2hhcmVkIHwgbnVsbD4ge1xuICAgIHRoaXMuc3RvcCgpO1xuICAgIGNvbnN0IHsgc2lnbmFsIH0gPSAodGhpcy51bmRlciA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKSk7XG4gICAgY29uc3Qgb3RoZXJzID0gdGhpcy5vdGhlcnMoY29weSwgY29waWVzKTtcbiAgICB0aGlzLmxhc3QgPSBvdGhlcnMubWFwKChjKSA9PiBjLnBhdGgpLmpvaW4oJ1xcbicpO1xuICAgIGNvbnN0IHNoYXJlZCA9IGF3YWl0IHJlYWRTaGFyZWQocnVuVW50aWwoc2lnbmFsKSwgY29weSwgY2hhbmdlcywgb3RoZXJzLCBjb3BpZXMsIHNpZ25hbCkuY2F0Y2goKCkgPT4gTk9USElORyk7XG4gICAgcmV0dXJuIHNpZ25hbC5hYm9ydGVkID8gbnVsbCA6IHNoYXJlZDtcbiAgfVxuXG4gIHN0b3AoKTogdm9pZCB7XG4gICAgdGhpcy51bmRlcj8uYWJvcnQoKTtcbiAgfVxufVxuIiwgIi8vIERyYXdzIHdoaWNoIGZpbGVzIGFyZSBjaGFuZ2VkIGluIGFub3RoZXIgY29weSB0b286IHRoZSBsaW5lIGFib3ZlIHRoZSBmaWxlcywgYW5kIHRoZSBpY29uIGF0IHRoZSBlbmQgb2YgYSBmaWxlJ3Mgcm93LlxuaW1wb3J0IHsgc2V0SWNvbiwgc2V0VG9vbHRpcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgYmFzZW5hbWUgfSBmcm9tICdwYXRoJztcbmltcG9ydCB0eXBlIHsgVGlja2V0cyB9IGZyb20gJy4uLy4uL3dvcmt0cmVlcy9zcmMvc29ydCc7XG5pbXBvcnQgeyBsYWJlbHMsIHR5cGUgQ29weSB9IGZyb20gJy4vY29waWVzJztcbmltcG9ydCB7IHRvb2x0aXAsIHR5cGUgUGxhY2UgfSBmcm9tICcuL3NoYXJlZCc7XG5cbmNvbnN0IElDT04gPSAnZ2l0LWNvbXBhcmUnO1xuXG4vKiogVGhlIGxpbmUgdW5kZXIgdGhlIGNvdW50cy4gYHVucmVhZGAgYXJlIHRoZSBuYW1lcyBvZiB0aGUgY29waWVzIHRoYXQgY291bGQgbm90IGJlIGNoZWNrZWQuICovXG5leHBvcnQgZnVuY3Rpb24gZHJhd1N1bW1hcnkocGFyZW50OiBIVE1MRWxlbWVudCwgdGV4dDogc3RyaW5nLCB1bnJlYWQ6IHJlYWRvbmx5IHN0cmluZ1tdKTogdm9pZCB7XG4gIGNvbnN0IGxpbmUgPSBwYXJlbnQuY3JlYXRlRGl2KHsgY2xzOiAnY2hhbmdlcy1hbHNvJyB9KTtcbiAgc2V0SWNvbihsaW5lLmNyZWF0ZVNwYW4oeyBhdHRyOiB7ICdhcmlhLWhpZGRlbic6ICd0cnVlJyB9IH0pLCBJQ09OKTtcbiAgbGluZS5jcmVhdGVTcGFuKHsgdGV4dCB9KTtcbiAgaWYgKHVucmVhZC5sZW5ndGgpIHNldFRvb2x0aXAobGluZSwgYENvdWxkIG5vdCBiZSBjaGVja2VkOiAke3VucmVhZC5qb2luKCcsICcpfWApO1xufVxuXG4vKiogVGhlIGljb24gaW4gYSBmaWxlJ3MgYGhlYWRgOiB3aG8gZWxzZSBjaGFuZ2VzIHRoZSBmaWxlLCBhbmQgdGhlIHdheSB0aGVyZS4gV2l0aCBzZXZlcmFsIHBsYWNlcyBpdCBhc2tzIHdoaWNoLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRyYXdQbGFjZXMoaGVhZDogSFRNTEVsZW1lbnQsIGtleTogc3RyaW5nLCBwbGFjZXM6IHJlYWRvbmx5IFBsYWNlW10sIGNvcGllczogcmVhZG9ubHkgQ29weVtdLCB0aWNrZXRzOiBUaWNrZXRzIHwgbnVsbCwgZ286ICh0bzogUGxhY2UpID0+IHZvaWQpOiB2b2lkIHtcbiAgY29uc3QgbGFiZWwgPSB0b29sdGlwKHBsYWNlcywgY29waWVzLCB0aWNrZXRzKTtcbiAgY29uc3QgYnV0dG9uID0gdWkuYnV0dG9uKGhlYWQsIHtcbiAgICB2YXJpYW50OiAnaWNvbicsXG4gICAgaWNvbjogSUNPTixcbiAgICBsYWJlbCxcbiAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICBpZiAocGxhY2VzLmxlbmd0aCA9PT0gMSkgcmV0dXJuIGdvKHBsYWNlc1swXSEpO1xuICAgICAgY29uc3QgbmFtZXMgPSBsYWJlbHMoY29waWVzLCB0aWNrZXRzKTtcbiAgICAgIGNvbnN0IHsgbGVmdCwgYm90dG9tIH0gPSBidXR0b24uZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICBjb25zdCBpdGVtcyA9IHBsYWNlcy5tYXAoKHApID0+IHtcbiAgICAgICAgY29uc3QgbmFtZSA9IG5hbWVzLmdldChwLmNvcHkpID8/IGJhc2VuYW1lKHAuY29weSk7XG4gICAgICAgIHJldHVybiB7IHRpdGxlOiBuYW1lLCB0b29sdGlwOiBuYW1lLCBvbkNsaWNrOiAoKSA9PiBnbyhwKSB9O1xuICAgICAgfSk7XG4gICAgICB1aS5tZW51KGl0ZW1zLCB7IHg6IGxlZnQsIHk6IGJvdHRvbSB9LCB7IGRvYzogaGVhZC5vd25lckRvY3VtZW50IH0pO1xuICAgIH0sXG4gIH0pO1xuICBidXR0b24uZWwuYWRkQ2xhc3MoJ2NoYW5nZXMtZWxzZXdoZXJlJyk7XG4gIC8vIFRoZSBmb2N1cyBjb21lcyBiYWNrIHRvIGl0IHdoZW4gdGhlIGZpbGVzIGFyZSBkcmF3biBhZ2Fpbi5cbiAgYnV0dG9uLmVsLmRhdGFzZXQubm90ZUZvY3VzID0gYGFsc286JHtrZXl9YDtcbiAgc2V0VG9vbHRpcChidXR0b24uZWwsIGxhYmVsKTtcbn1cbiIsICIvLyBEcmF3cyB0aGUgY29tbWVudHMgb2Ygb25lIGZpbGU6IHVuZGVyIHRoZWlyIGxpbmVzLCBvciBhdCB0aGUgdG9wIG9mIHRoZSBmaWxlIHdoZW4gdGhlIGxpbmUgaXMgbm90IHRoZXJlIGFueSBtb3JlLlxuaW1wb3J0IHsgc2V0VG9vbHRpcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpLCB0eXBlIERpZmZPcHRpb25zIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgYW5jaG9yQXQsIGZpbmRlciwgc2FtZUxpbmUsIHdoZXJlLCB0eXBlIEFuY2hvciwgdHlwZSBDb21tZW50LCB0eXBlIERyYWZ0IH0gZnJvbSAnLi9jb21tZW50cyc7XG5pbXBvcnQgdHlwZSB7IExpbmUgfSBmcm9tICcuL2xpbmVzJztcblxuZXhwb3J0IGludGVyZmFjZSBOb3Rlc0hvc3Qge1xuICBjb21tZW50cygpOiByZWFkb25seSBDb21tZW50W107XG4gIC8qKiBUaGUgYm94ZXMgdGhhdCB3ZXJlIG9wZW5lZC4gQ2hhbmdlZCBpbiBwbGFjZS4gKi9cbiAgZHJhZnRzOiBEcmFmdFtdO1xuICAvKiogV2hldGhlciBjb21tZW50cyBjYW4gYmUgYWRkZWQgYW5kIGNoYW5nZWQ6IHRoZXJlIGlzIGEgc2Vzc2lvbiB0byBzZW5kIHRoZW0gdG8uICovXG4gIGNhbjogYm9vbGVhbjtcbiAgcHV0KGNvbW1lbnQ6IENvbW1lbnQpOiB2b2lkO1xuICByZW1vdmUoY29tbWVudDogQ29tbWVudCk6IHZvaWQ7XG4gIC8qKiBEcmF3cyB0aGUgY29tbWVudHMgb2YgZXZlcnkgb3BlbiBmaWxlIGFnYWluLiAqL1xuICByZWRyYXcoKTogdm9pZDtcbn1cblxuLyoqIFdoYXQgc2hvd3Mgb24gb25lIGxpbmU6IGEgY29tbWVudCwgYSBib3gsIG9yIGEgY29tbWVudCdzIGJveCBpbiBpdHMgcGxhY2UuICovXG5pbnRlcmZhY2UgSXRlbSB7XG4gIGFuY2hvcjogQW5jaG9yO1xuICBjb21tZW50PzogQ29tbWVudDtcbiAgZHJhZnQ/OiBEcmFmdDtcbn1cblxuLyoqIEEgZHJhd24gbGluZSwgYXMgYHVpLmRpZmZgIGhhbmRzIGl0IG92ZXIuICovXG50eXBlIERpZmZQbGFjZSA9IFBhcmFtZXRlcnM8Tm9uTnVsbGFibGU8RGlmZk9wdGlvbnNbJ29uTGluZSddPj5bMF07XG5cbmNvbnN0IEZPQ1VTID0gJ1tkYXRhLW5vdGUtZm9jdXNdJztcbmNvbnN0IHVwcGVyID0gKHRleHQ6IHN0cmluZykgPT4gdGV4dFswXSEudG9VcHBlckNhc2UoKSArIHRleHQuc2xpY2UoMSk7XG5jb25zdCBuYW1lT2YgPSAoYTogQW5jaG9yKSA9PiBgJHthLnJlbW92ZWQgPyAnLScgOiAnKyd9JHthLm59YDtcblxuLyoqIFJ1bnMgYGRyYXdgLCB0aGVuIGdpdmVzIHRoZSBmb2N1cyBiYWNrIHRvIHdoYXQgaGFkIGl0IHVuZGVyIGByb290YCwgd2l0aCB0aGUgY2FyZXQgd2hlcmUgaXQgd2FzLiBGYWxzZSB3aGVuIG5vdGhpbmcgZGlkLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGtlZXBGb2N1cyhyb290OiBIVE1MRWxlbWVudCwgZHJhdzogKCkgPT4gdm9pZCk6IGJvb2xlYW4ge1xuICBjb25zdCBoYWQgPSAocm9vdC5vd25lckRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgYXMgSFRNTEVsZW1lbnQgfCBudWxsKT8uY2xvc2VzdDxIVE1MRWxlbWVudD4oRk9DVVMpO1xuICBjb25zdCBpZCA9IGhhZCAmJiByb290LmNvbnRhaW5zKGhhZCkgPyBoYWQuZGF0YXNldC5ub3RlRm9jdXMhIDogbnVsbDtcbiAgY29uc3QgYm94ID0gaGFkIGluc3RhbmNlb2YgSFRNTFRleHRBcmVhRWxlbWVudCA/IHsgZnJvbTogaGFkLnNlbGVjdGlvblN0YXJ0LCB0bzogaGFkLnNlbGVjdGlvbkVuZCwgdG9wOiBoYWQuc2Nyb2xsVG9wIH0gOiBudWxsO1xuICBkcmF3KCk7XG4gIGlmICghaWQgfHwgaGFkIS5pc0Nvbm5lY3RlZCkgcmV0dXJuICEhaWQ7XG4gIGNvbnN0IG5vdyA9IHJvb3QucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oYFtkYXRhLW5vdGUtZm9jdXM9XCIke0NTUy5lc2NhcGUoaWQpfVwiXWApO1xuICBub3c/LmZvY3VzKHsgcHJldmVudFNjcm9sbDogdHJ1ZSB9KTtcbiAgaWYgKGJveCAmJiBub3cgaW5zdGFuY2VvZiBIVE1MVGV4dEFyZWFFbGVtZW50KSB7XG4gICAgbm93LnNldFNlbGVjdGlvblJhbmdlKGJveC5mcm9tLCBib3gudG8pO1xuICAgIG5vdy5zY3JvbGxUb3AgPSBib3gudG9wO1xuICB9XG4gIHJldHVybiAhIW5vdztcbn1cblxuZXhwb3J0IGNsYXNzIEZpbGVOb3RlcyB7XG4gIHByaXZhdGUgcGxhY2VzID0gbmV3IE1hcDxudW1iZXIsIERpZmZQbGFjZT4oKTtcbiAgLyoqIFRoZSBsaW5lcyB0aGF0IGhhdmUgc29tZXRoaW5nIHVuZGVyIHRoZW0gbm93LiAqL1xuICBwcml2YXRlIGZpbGxlZCA9IG5ldyBTZXQ8bnVtYmVyPigpO1xuICBwcml2YXRlIGZpbmQ6IChhOiBBbmNob3IpID0+IG51bWJlcjtcblxuICAvKiogYHRvcGAgaXMgd2hlcmUgY29tbWVudHMgZ28gdGhhdCBoYXZlIGxvc3QgdGhlaXIgbGluZS4gYGVtcHRpZWRgIGlzIGNhbGxlZCB3aGVuIGEgZHJhdyBsZWF2ZXMgbm90aGluZyB0byBzaG93LiAqL1xuICBjb25zdHJ1Y3Rvcihwcml2YXRlIGhvc3Q6IE5vdGVzSG9zdCwgcHJpdmF0ZSBmaWxlOiB7IGtleTogc3RyaW5nOyBwYXRoOiBzdHJpbmcgfSwgcHJpdmF0ZSBsaW5lczogcmVhZG9ubHkgTGluZVtdLCBwcml2YXRlIHRvcDogSFRNTEVsZW1lbnQsIHByaXZhdGUgZW1wdGllZD86ICgpID0+IHZvaWQpIHtcbiAgICB0aGlzLmZpbmQgPSBmaW5kZXIobGluZXMpO1xuICB9XG5cbiAgcHJpdmF0ZSBpdGVtcygpOiBJdGVtW10ge1xuICAgIGNvbnN0IHsgaG9zdCwgZmlsZSB9ID0gdGhpcztcbiAgICBjb25zdCBjb21tZW50cyA9IGhvc3QuY29tbWVudHMoKS5maWx0ZXIoKGMpID0+IGMua2V5ID09PSBmaWxlLmtleSk7XG4gICAgY29uc3Qgb3BlbiA9IGhvc3QuZHJhZnRzLmZpbHRlcigoZCkgPT4gZC5vcGVuICYmIGQua2V5ID09PSBmaWxlLmtleSk7XG4gICAgLy8gQSBjb21tZW50IHRoYXQgd2FzIHNlbnQgd2hpbGUgaXQgd2FzIGJlaW5nIGVkaXRlZCBsZWF2ZXMgaXRzIGJveCBiZWhpbmQsIGFzIG9uZSBmb3IgYSBuZXcgY29tbWVudC5cbiAgICBjb25zdCBlZGl0cyA9IChkOiBEcmFmdCkgPT4gY29tbWVudHMuc29tZSgoYykgPT4gYy5pZCA9PT0gZC5lZGl0cyk7XG4gICAgcmV0dXJuIFtcbiAgICAgIC4uLmNvbW1lbnRzLm1hcCgoY29tbWVudCk6IEl0ZW0gPT4gKHsgYW5jaG9yOiBjb21tZW50LCBjb21tZW50LCBkcmFmdDogb3Blbi5maW5kKChkKSA9PiBkLmVkaXRzID09PSBjb21tZW50LmlkKSB9KSksXG4gICAgICAuLi5vcGVuLmZpbHRlcigoZCkgPT4gIWVkaXRzKGQpKS5tYXAoKGRyYWZ0KTogSXRlbSA9PiAoeyBhbmNob3I6IGRyYWZ0LCBkcmFmdCB9KSksXG4gICAgXTtcbiAgfVxuXG4gIC8qKiBIb3cgbWFueSBvZiB0aGUgbGluZXMgbXVzdCBiZSBkcmF3biBmb3IgZXZlcnkgY29tbWVudCB0byBzaG93LiAqL1xuICByZWFjaCgpOiBudW1iZXIge1xuICAgIHJldHVybiBNYXRoLm1heCgwLCAuLi50aGlzLml0ZW1zKCkubWFwKChpKSA9PiB0aGlzLmZpbmQoaS5hbmNob3IpICsgMSkpO1xuICB9XG5cbiAgb3B0aW9ucygpOiBQaWNrPERpZmZPcHRpb25zLCAnbGluZUFjdGlvbicgfCAnb25MaW5lJz4ge1xuICAgIHJldHVybiB7XG4gICAgICAuLi4odGhpcy5ob3N0LmNhbiA/IHsgbGluZUFjdGlvbjogeyBpY29uOiAnbWVzc2FnZS1zcXVhcmUtcGx1cycsIGxhYmVsOiAnQ29tbWVudCBvbiB0aGlzIGxpbmUnLCBvbkNsaWNrOiAoYXQpID0+IHRoaXMudG9nZ2xlKGF0KSB9IH0gOiB7fSksXG4gICAgICBvbkxpbmU6IChhdCkgPT4ge1xuICAgICAgICB0aGlzLnBsYWNlcy5zZXQoYXQuaW5kZXgsIGF0KTtcbiAgICAgICAgY29uc3QgbGluZSA9IHRoaXMubGluZXNbYXQuaW5kZXhdITtcbiAgICAgICAgaWYgKGF0LmFjdGlvbiAmJiBsaW5lLmtpbmQgIT09ICdnYXAnKSB7XG4gICAgICAgICAgYXQuYWN0aW9uLmRhdGFzZXQubm90ZUZvY3VzID0gYGxpbmU6JHt0aGlzLmZpbGUua2V5fToke25hbWVPZihhbmNob3JBdCh0aGlzLmZpbGUsIGxpbmUpKX1gO1xuICAgICAgICAgIHNldFRvb2x0aXAoYXQuYWN0aW9uLCAnQ29tbWVudCBvbiB0aGlzIGxpbmUnKTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLmZpbGwoYXQsIHRoaXMuaXRlbXMoKS5maWx0ZXIoKGkpID0+IHRoaXMuZmluZChpLmFuY2hvcikgPT09IGF0LmluZGV4KSk7XG4gICAgICB9LFxuICAgIH07XG4gIH1cblxuICBkcmF3KCk6IHZvaWQge1xuICAgIGNvbnN0IGJ5ID0gbmV3IE1hcDxudW1iZXIsIEl0ZW1bXT4oKTtcbiAgICBjb25zdCBpdGVtcyA9IHRoaXMuaXRlbXMoKTtcbiAgICBmb3IgKGNvbnN0IGl0ZW0gb2YgaXRlbXMpIHtcbiAgICAgIGNvbnN0IGkgPSB0aGlzLmZpbmQoaXRlbS5hbmNob3IpO1xuICAgICAgYnkuc2V0KGksIFsuLi4oYnkuZ2V0KGkpID8/IFtdKSwgaXRlbV0pO1xuICAgIH1cbiAgICBmb3IgKGNvbnN0IFtpLCBhdF0gb2YgdGhpcy5wbGFjZXMpIGlmIChieS5oYXMoaSkgfHwgdGhpcy5maWxsZWQuaGFzKGkpKSB0aGlzLmZpbGwoYXQsIGJ5LmdldChpKSA/PyBbXSk7XG4gICAgdGhpcy50b3AucmVwbGFjZUNoaWxkcmVuKCk7XG4gICAgZm9yIChjb25zdCBpdGVtIG9mIGJ5LmdldCgtMSkgPz8gW10pIHtcbiAgICAgIGNvbnN0IGxvc3QgPSB0aGlzLnRvcC5jcmVhdGVEaXYoeyBjbHM6ICdjaGFuZ2VzLWxvc3QnIH0pO1xuICAgICAgbG9zdC5jcmVhdGVEaXYoeyBjbHM6ICdjaGFuZ2VzLW5vdGUnLCB0ZXh0OiBgJHt1cHBlcih3aGVyZShpdGVtLmFuY2hvcikpfSBpcyBub3QgdGhlIHNhbWUgYW55IG1vcmUuIEl0IHdhczpgIH0pO1xuICAgICAgbG9zdC5jcmVhdGVEaXYoeyBjbHM6ICdjaGFuZ2VzLWNvZGUgY2hhbmdlcy13YXMnLCB0ZXh0OiBpdGVtLmFuY2hvci5saW5lLnRyaW0oKSB8fCAnKGFuIGVtcHR5IGxpbmUpJyB9KTtcbiAgICAgIHRoaXMuZHJhd0l0ZW0obG9zdCwgaXRlbSk7XG4gICAgfVxuICAgIGlmICghaXRlbXMubGVuZ3RoKSB0aGlzLmVtcHRpZWQ/LigpO1xuICB9XG5cbiAgcHJpdmF0ZSBmaWxsKGF0OiBEaWZmUGxhY2UsIGl0ZW1zOiByZWFkb25seSBJdGVtW10pOiB2b2lkIHtcbiAgICBpZiAoaXRlbXMubGVuZ3RoIHx8IHRoaXMuZmlsbGVkLmhhcyhhdC5pbmRleCkpIHtcbiAgICAgIGNvbnN0IHVuZGVyID0gYXQudW5kZXIoKTtcbiAgICAgIHVuZGVyLnJlcGxhY2VDaGlsZHJlbigpO1xuICAgICAgZm9yIChjb25zdCBpdGVtIG9mIGl0ZW1zKSB0aGlzLmRyYXdJdGVtKHVuZGVyLCBpdGVtKTtcbiAgICB9XG4gICAgaWYgKGl0ZW1zLmxlbmd0aCkgdGhpcy5maWxsZWQuYWRkKGF0LmluZGV4KTtcbiAgICBlbHNlIHRoaXMuZmlsbGVkLmRlbGV0ZShhdC5pbmRleCk7XG4gICAgYXQuc2V0UGlja2VkKGl0ZW1zLnNvbWUoKGkpID0+IGkuZHJhZnQpKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0l0ZW0ocGFyZW50OiBIVE1MRWxlbWVudCwgeyBhbmNob3IsIGNvbW1lbnQsIGRyYWZ0IH06IEl0ZW0pOiB2b2lkIHtcbiAgICBpZiAoZHJhZnQpIHJldHVybiB0aGlzLmRyYXdCb3gocGFyZW50LCBkcmFmdCwgY29tbWVudCk7XG4gICAgaWYgKCFjb21tZW50KSByZXR1cm47XG4gICAgY29uc3QgZWwgPSBwYXJlbnQuY3JlYXRlRGl2KHsgY2xzOiAnY2hhbmdlcy1jb21tZW50JyB9KTtcbiAgICB1aS50aHJlYWRUZXh0KGVsLmNyZWF0ZURpdih7IGNsczogJ2NoYW5nZXMtY29tbWVudC10ZXh0JyB9KSwgY29tbWVudC50ZXh0KTtcbiAgICBjb25zdCBidXR0b24gPSAoaWNvbjogc3RyaW5nLCBsYWJlbDogc3RyaW5nLCBvbkNsaWNrOiAoKSA9PiB2b2lkKSA9PiB7XG4gICAgICBjb25zdCBiID0gdWkuYnV0dG9uKGVsLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbiwgbGFiZWwsIG9uQ2xpY2sgfSk7XG4gICAgICBiLmVsLmRhdGFzZXQubm90ZUZvY3VzID0gYCR7bGFiZWx9OiR7Y29tbWVudC5pZH1gO1xuICAgICAgc2V0VG9vbHRpcChiLmVsLCBsYWJlbCk7XG4gICAgfTtcbiAgICBpZiAodGhpcy5ob3N0LmNhbikgYnV0dG9uKCdwZW5jaWwnLCAnRWRpdCcsICgpID0+IHRoaXMub3Blbih7IC4uLmFuY2hvciwgZWRpdHM6IGNvbW1lbnQuaWQsIHRleHQ6IGNvbW1lbnQudGV4dCwgb3BlbjogdHJ1ZSB9KSk7XG4gICAgYnV0dG9uKCd4JywgJ1JlbW92ZScsICgpID0+IHtcbiAgICAgIHRoaXMuaG9zdC5yZW1vdmUoY29tbWVudCk7XG4gICAgICB0aGlzLmZvY3VzTGluZShhbmNob3IpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Qm94KHBhcmVudDogSFRNTEVsZW1lbnQsIGRyYWZ0OiBEcmFmdCwgY29tbWVudD86IENvbW1lbnQpOiB2b2lkIHtcbiAgICBjb25zdCBib3ggPSB1aS5jb21wb3NlcihwYXJlbnQsIHtcbiAgICAgIHBsYWNlaG9sZGVyOiBgQ29tbWVudCBvbiAke3doZXJlKGRyYWZ0KX1gLFxuICAgICAgc3VibWl0TGFiZWw6IGNvbW1lbnQgPyAnU2F2ZScgOiAnQWRkIGNvbW1lbnQnLFxuICAgICAgc3VibWl0SWNvbjogY29tbWVudCA/ICdjaGVjaycgOiAncGx1cycsXG4gICAgICBvblN1Ym1pdDogKHRleHQpID0+IHtcbiAgICAgICAgdGhpcy5kcm9wKGRyYWZ0KTtcbiAgICAgICAgY29uc3QgeyBrZXksIHBhdGgsIHJlbW92ZWQsIG4sIGxpbmUgfSA9IGRyYWZ0O1xuICAgICAgICB0aGlzLmhvc3QucHV0KHsga2V5LCBwYXRoLCByZW1vdmVkLCBuLCBsaW5lLCBpZDogY29tbWVudD8uaWQgPz8gY3J5cHRvLnJhbmRvbVVVSUQoKSwgdGV4dDogdGV4dC50cmltKCkgfSk7XG4gICAgICAgIHRoaXMuZm9jdXNMaW5lKGRyYWZ0KTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgYm94LmlucHV0LnZhbHVlID0gZHJhZnQudGV4dDtcbiAgICBib3guaW5wdXQuZGF0YXNldC5ub3RlRm9jdXMgPSB0aGlzLmJveElkKGRyYWZ0KTtcbiAgICBib3guaW5wdXQuYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiAoZHJhZnQudGV4dCA9IGJveC5pbnB1dC52YWx1ZSkpO1xuICAgIGJveC5pbnB1dC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHtcbiAgICAgIGlmIChlLmtleSAhPT0gJ0VzY2FwZScgfHwgZS5pc0NvbXBvc2luZykgcmV0dXJuO1xuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICAgIC8vIEFuIGVkaXQgaXMgZ2l2ZW4gdXA7IGEgbmV3IGNvbW1lbnQncyB0ZXh0IGlzIHRoZXJlIGFnYWluIHdoZW4gaXRzIGJveCBpcyBvcGVuZWQgYWdhaW4uXG4gICAgICBpZiAoY29tbWVudCB8fCAhZHJhZnQudGV4dC50cmltKCkpIHRoaXMuZHJvcChkcmFmdCk7XG4gICAgICBkcmFmdC5vcGVuID0gZmFsc2U7XG4gICAgICB0aGlzLmRyYXcoKTtcbiAgICAgIHRoaXMuZm9jdXNMaW5lKGRyYWZ0KTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYm94SWQgPSAoZDogRHJhZnQpID0+IGBib3g6JHtkLmtleX06JHtkLmVkaXRzID8/IG5hbWVPZihkKX06JHtkLmxpbmV9YDtcblxuICBwcml2YXRlIHRvZ2dsZShhdDogRGlmZlBsYWNlKTogdm9pZCB7XG4gICAgY29uc3QgbGluZSA9IHRoaXMubGluZXNbYXQuaW5kZXhdITtcbiAgICBpZiAobGluZS5raW5kID09PSAnZ2FwJykgcmV0dXJuO1xuICAgIGNvbnN0IGFuY2hvciA9IGFuY2hvckF0KHRoaXMuZmlsZSwgbGluZSk7XG4gICAgY29uc3QgaGFkID0gdGhpcy5ob3N0LmRyYWZ0cy5maW5kKChkKSA9PiAhZC5lZGl0cyAmJiBzYW1lTGluZShkLCBhbmNob3IpKTtcbiAgICBpZiAoIWhhZD8ub3BlbikgcmV0dXJuIHRoaXMub3BlbihoYWQgPz8geyAuLi5hbmNob3IsIHRleHQ6ICcnLCBvcGVuOiB0cnVlIH0pO1xuICAgIGhhZC5vcGVuID0gZmFsc2U7XG4gICAgdGhpcy5kcmF3KCk7XG4gIH1cblxuICBwcml2YXRlIG9wZW4oZHJhZnQ6IERyYWZ0KTogdm9pZCB7XG4gICAgY29uc3QgeyBkcmFmdHMgfSA9IHRoaXMuaG9zdDtcbiAgICAvLyBBIGJveCB0aGF0IHdhcyBvcGVuZWQgYW5kIGxlZnQgZW1wdHkgbWFrZXMgcm9vbSBmb3IgdGhpcyBvbmUuXG4gICAgZm9yIChjb25zdCBkIG9mIGRyYWZ0cykgaWYgKCFkLmVkaXRzICYmICFkLnRleHQudHJpbSgpKSBkLm9wZW4gPSBmYWxzZTtcbiAgICBpZiAoIWRyYWZ0cy5pbmNsdWRlcyhkcmFmdCkpIGRyYWZ0cy5wdXNoKGRyYWZ0KTtcbiAgICBkcmFmdC5vcGVuID0gdHJ1ZTtcbiAgICB0aGlzLmhvc3QucmVkcmF3KCk7XG4gICAgY29uc3QgYm94ID0gdGhpcy5yb290KCk/LnF1ZXJ5U2VsZWN0b3I8SFRNTFRleHRBcmVhRWxlbWVudD4oYFtkYXRhLW5vdGUtZm9jdXM9XCIke0NTUy5lc2NhcGUodGhpcy5ib3hJZChkcmFmdCkpfVwiXWApO1xuICAgIGJveD8uZm9jdXMoKTtcbiAgICBib3g/LnNldFNlbGVjdGlvblJhbmdlKGJveC52YWx1ZS5sZW5ndGgsIGJveC52YWx1ZS5sZW5ndGgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcm9wKGRyYWZ0OiBEcmFmdCk6IHZvaWQge1xuICAgIGNvbnN0IGkgPSB0aGlzLmhvc3QuZHJhZnRzLmluZGV4T2YoZHJhZnQpO1xuICAgIGlmIChpID49IDApIHRoaXMuaG9zdC5kcmFmdHMuc3BsaWNlKGksIDEpO1xuICB9XG5cbiAgcHJpdmF0ZSByb290ID0gKCk6IEhUTUxFbGVtZW50IHwgbnVsbCA9PiB0aGlzLnRvcC5wYXJlbnRFbGVtZW50O1xuXG4gIC8qKiBXaGF0IGhhZCB0aGUgZm9jdXMgaXMgZ29uZTogdGhlIGxpbmUncyBidXR0b24gdGFrZXMgaXQuICovXG4gIHByaXZhdGUgZm9jdXNMaW5lKGFuY2hvcjogQW5jaG9yKTogdm9pZCB7XG4gICAgdGhpcy5wbGFjZXMuZ2V0KHRoaXMuZmluZChhbmNob3IpKT8uYWN0aW9uPy5mb2N1cyh7IHByZXZlbnRTY3JvbGw6IHRydWUgfSk7XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUNBLElBQUFBLG1CQUE4RDtBQUM5RCxJQUFBQyxtQkFBbUI7OztBQ1VuQixTQUFTLEtBQUssV0FBb0M7QUFDaEQsUUFBTSxJQUFJLFVBQVUsaUJBQWlCO0FBQ3JDLFNBQU8sS0FBSyxNQUFNLFFBQVEsRUFBRSxVQUFVLEdBQUcsSUFBSyxJQUFjO0FBQzlEO0FBR08sU0FBUyxZQUFZLFdBQXNDO0FBQ2hFLFFBQU0sTUFBTSxLQUFLLFNBQVMsR0FBRyxTQUFTO0FBQ3RDLE1BQUksQ0FBQyxJQUFLLFFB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VztBQUFBLEVBQ2xJO0FBQUEsRUFFQSxnQkFBZ0IsTUFBb0I7QUFDbEMsZUFBVyxRQUFRLEtBQUssTUFBTSxFQUFHLE1BQUssZ0JBQWdCLElBQUk7QUFBQSxFQUM1RDtBQUFBLEVBRUEsT0FBZTtBQUNiLFVBQU0sRUFBRSxRQUFRLElBQUksS0FBSyxJQUFJO0FBQzdCLFdBQU8sbUJBQW1CLHFDQUFvQixRQUFRLFlBQVksSUFBSyxRQUFnQixZQUFZO0FBQUEsRUFDckc7QUFBQSxFQUVRLFNBQVMsQ0FBQyxPQUF5QixLQUFLLElBQVksU0FBUyxZQUFZLEVBQUU7QUFBQSxFQUVuRixVQUFVO0FBQ1IsV0FBTyxZQUFZLEtBQUssTUFBTTtBQUFBLEVBQ2hDO0FBQUEsRUFFQSxXQUFvQjtBQUNsQixXQUFPLENBQUMsQ0FBQyxRQUFRLEtBQUssTUFBTTtBQUFBLEVBQzlCO0FBQUEsRUFFQSxNQUFNLE1BQU0sSUFBWSxNQUFzQztBQUM1RCxVQUFNLFFBQVEsUUFBUSxLQUFLLE1BQU07QUFDakMsUUFBSSxDQUFDLE1BQU8sT0FBTSxJQUFJLE1BQU0sK0JBQStCO0FBQzNELFdBQU8sTUFBTSxJQUFJLElBQUk7QUFBQSxFQUN2QjtBQUFBO0FBQUEsRUFHQSxNQUFNLFNBQVMsTUFBNkI7QUFDMUMsVUFBTSxLQUFLLFNBQVMsRUFBRSxNQUFNLEtBQUssQ0FBQztBQUFBLEVBQ3BDO0FBQUEsRUFFQSxNQUFjLFNBQVMsRUFBRSxRQUFRLE9BQU8sS0FBSyxJQUF3QyxDQUFDLEdBQWtCO0FBQ3RHLFVBQU0sRUFBRSxVQUFVLElBQUksS0FBSztBQUMzQixVQUFNLFdBQVcsVUFBVSxnQkFBZ0IsU0FBUyxFQUFFLEtBQUssQ0FBQyxNQUFNLENBQUMsU0FBUyxFQUFFLFFBQVEsTUFBTSxVQUFVLFVBQVU7QUFDaEgsVUFBTSxPQUFPLGFBQWEsUUFBUSxVQUFVLGFBQWEsS0FBSyxJQUFJLFVBQVUsUUFBUSxLQUFLO0FBQ3pGLFFBQUksQ0FBQyxLQUFNO0FBQ1gsUUFBSSxDQUFDLFlBQVksS0FBTSxPQUFNLEtBQUssYUFBYSxFQUFFLE1BQU0sV0FBVyxRQUFRLE1BQU0sT0FBTyxPQUFPLEVBQUUsS0FBSyxJQUFJLENBQUMsRUFBRSxDQUFDO0FBQzdHLFVBQU0sVUFBVSxXQUFXLElBQUk7QUFBQSxFQUNqQztBQUNGOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIiwgImxpc3QiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfZnMiLCAiaW1wb3J0X3BhdGgiLCAiY29kZSIsICJpbXBvcnRfZnMiLCAiaW1wb3J0X3BhdGgiLCAiaW1wb3J0X2ZzIiwgImltcG9ydF9wYXRoIiwgImNvdW50cyIsICJ0ZXh0IiwgImltcG9ydF9wYXRoIiwgIm5hbWVzIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAib3BlbiIsICJJQ09OIiwgIm5hbWVzIiwgIm9wZW4iXQp9Cg==
