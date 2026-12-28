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
var import_obsidian3 = require("obsidian");
var import_helenite3 = require("helenite");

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
    for (const [path, list] of Object.entries(await this.saved())) {
      const good = Array.isArray(list) ? list.filter(isComment) : [];
      if (good.length) this.all.set(path, good);
    }
  }
  of(path) {
    return this.all.get(path) ?? [];
  }
  /** Adds a comment, or changes the one with its id. */
  put(path, comment) {
    const list = this.of(path);
    this.set(path, list.some((c) => c.id === comment.id) ? list.map((c) => c.id === comment.id ? comment : c) : [...list, comment]);
  }
  /** Takes these comments away, but not one whose text was changed since. */
  remove(path, gone) {
    this.set(path, this.of(path).filter((c) => !gone.some((g) => g.id === c.id && g.text === c.text)));
  }
  set(path, list) {
    if (list.length) this.all.set(path, list);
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
var import_obsidian2 = require("obsidian");
var import_helenite2 = require("helenite");
var import_fs4 = require("fs");
var import_path4 = require("path");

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

// src/notes.ts
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");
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
          (0, import_obsidian.setTooltip)(at.action, "Comment on this line");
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
    import_helenite.ui.threadText(el.createDiv({ cls: "changes-comment-text" }), comment.text);
    const button = (icon, label, onClick) => {
      const b = import_helenite.ui.button(el, { variant: "icon", icon, label, onClick });
      b.el.dataset.noteFocus = `${label}:${comment.id}`;
      (0, import_obsidian.setTooltip)(b.el, label);
    };
    if (this.host.can) button("pencil", "Edit", () => this.open({ ...anchor, edits: comment.id, text: comment.text, open: true }));
    button("x", "Remove", () => {
      this.host.remove(comment);
      this.focusLine(anchor);
    });
  }
  drawBox(parent, draft, comment) {
    const box = import_helenite.ui.composer(parent, {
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
function same(a, b) {
  const lines = (f) => JSON.stringify([...f.lines].sort(([x], [y]) => x < y ? -1 : 1));
  return a.copy.path === b.copy.path && JSON.stringify(a.changes) === JSON.stringify(b.changes) && lines(a) === lines(b);
}
var ICON = {
  new: { icon: "file-plus", label: "New" },
  changed: { icon: "file-pen", label: "Changed" },
  deleted: { icon: "file-minus", label: "Deleted" },
  renamed: { icon: "file-symlink", label: "Renamed" }
};
var many = (n, one) => `${n.toLocaleString("en")} ${one}${n === 1 ? "" : "s"}`;
var counts = (added, removed) => [added && `+${added.toLocaleString("en")}`, removed && `\u2212${removed.toLocaleString("en")}`].filter(Boolean).join(" ");
var words = (e) => e instanceof Error ? e.message : String(e);
var ChangesView = class extends import_obsidian2.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
  }
  host;
  /** The folder of the picked copy; until one is picked, the first of the list once that is read. */
  copy = "";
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
    return this.copy ? { copy: this.copy } : {};
  }
  async setState(state, result) {
    const copy = typeof state?.copy === "string" ? state.copy : "";
    if (copy && copy !== this.copy) {
      this.keepScroll();
      this.copy = copy;
      this.shown = { is: "loading" };
      this.draw();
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
    this.reading = null;
    this.topEl = this.bodyEl = null;
  }
  ticketsChanged() {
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
      if (note) import_helenite2.ui.notice(note, { timeoutMs: 15e3 });
      else import_helenite2.ui.notice(`${many(sent.length, "comment")} sent to ${ticket}.`, { kind: "success" });
    } catch (e) {
      import_helenite2.ui.notice(`Could not send the comments, so they are still here. ${words(e)}`, { kind: "error", timeoutMs: 15e3 });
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
    const mine = this.reading = new AbortController();
    const run = (cmd, args, cwd, o) => runCommand(cmd, args, cwd, { ...o, signal: mine.signal });
    this.drawTop();
    this.app.workspace.onLayoutReady(async () => {
      if (mine.signal.aborted) return;
      const next = await this.read(run).catch((e) => this.copy && !(0, import_fs4.existsSync)(this.copy) ? { is: "gone" } : { is: "error", error: words(e) });
      if (mine.signal.aborted) return;
      this.reading = null;
      this.keepScroll();
      if (next.is === "files" && this.shown.is === "files" && same(this.shown, next)) return this.drawTop();
      this.shown = next;
      this.draw();
    });
  }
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
    const first = changes.files.find((f) => !f.closed);
    if (!this.kept.has(copy.path) && first) {
      const noted = new Set(this.host.comments.of(copy.path).map((c) => c.key));
      const last = changes.files.findLastIndex((f) => noted.has(f.key));
      this.kept.set(copy.path, { open: /* @__PURE__ */ new Set([first.key, ...noted]), scroll: 0, limit: Math.max(FILES, last + 1) });
    }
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
    return { is: "files", copy, changes, lines };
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
  }
  drawBody(body, drawn) {
    const { shown } = this;
    body.empty();
    this.notes.clear();
    if (shown.is === "files") this.drawLost(body, shown);
    if (shown.is === "loading") import_helenite2.ui.loadingState(body, "Reading the changes\u2026");
    else if (shown.is === "no-git") import_helenite2.ui.emptyState(body, "This project is not in a git repository.");
    else if (shown.is === "none") import_helenite2.ui.emptyState(body, "This repository has no files checked out.");
    else if (shown.is === "gone") import_helenite2.ui.emptyState(body, this.copies.length ? "This worktree is no longer there. Pick another one above." : "This worktree is no longer there.");
    else if (shown.is === "error") import_helenite2.ui.errorState(body, `Could not read the changes. ${shown.error}`, () => this.readAgain());
    else if (shown.is === "files" && !shown.changes.files.length) import_helenite2.ui.emptyState(body, "No changes yet.");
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
      const card = import_helenite2.ui.card(body, { compact: true, title: path });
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
    const names = labels(git ? copies : [], this.host.tickets());
    if (git && copy && !names.has(copy)) names.set(copy, (0, import_path4.basename)(copy));
    const busy = !!this.reading;
    const ticket = this.ticket();
    const unsent = ticket ? this.host.comments.of(copy).length : 0;
    const sending = this.host.sending.has(copy);
    const drawn = JSON.stringify([shown.is, [...names], copy, busy, unsent, sending, ticket?.id, shown.is === "files" && [shown.changes.files.length, shown.changes.added, shown.changes.removed, shown.changes.commits]]);
    if (drawn === this.topDrawn) return;
    this.topDrawn = drawn;
    const focused = top.ownerDocument.activeElement?.closest("[data-changes-focus]")?.dataset.changesFocus;
    top.empty();
    const bar = top.createDiv({ cls: "changes-bar" });
    if (names.size) {
      const pick = import_helenite2.ui.dropdown(bar, {
        options: [...names].map(([value, text]) => ({ value, text })),
        value: copy,
        label: "Copy of the project",
        compact: true,
        onChange: (path) => void this.leaf.setViewState({ type: VIEW_TYPE, active: true, state: { copy: path } })
      });
      pick.el.dataset.changesFocus = "copy";
      (0, import_obsidian2.setTooltip)(pick.el, names.get(copy) ?? "");
    }
    const again = import_helenite2.ui.button(bar, { variant: "icon", icon: "refresh-cw", label: "Read again", disabled: busy, onClick: () => this.readAgain() });
    again.el.addClass("changes-again");
    again.el.dataset.changesFocus = "again";
    if (ticket && unsent) {
      const label = `Send ${many(unsent, "comment")} to ${ticket.id}`;
      const send = import_helenite2.ui.button(bar, { variant: "primary", icon: "send", text: unsent.toLocaleString("en"), label, onClick: () => void this.send(copy, ticket.id) });
      send.el.addClass("changes-send");
      send.el.dataset.changesFocus = "send";
      (0, import_obsidian2.setTooltip)(send.el, label);
      send.setBusy(sending);
    }
    if (shown.is === "files" && shown.changes.files.length) {
      const { files, added, removed, commits } = shown.changes;
      const sum = top.createDiv({ cls: "changes-sum" });
      const own = !shown.copy.project && commits === null ? "not committed" : commits ? many(commits, "commit") : "";
      for (const text of [many(files.length, "file"), counts(added, removed), own]) if (text) sum.createSpan({ text });
    }
    if (focused) (top.querySelector(`[data-changes-focus="${focused}"]`) ?? again.el).focus({ preventScroll: true });
  }
  drawFiles(body, from, drawn) {
    if (this.shown.is !== "files") return;
    const { copy, changes } = this.shown;
    const kept = this.keptOf(copy.path);
    const to = kept?.limit ?? FILES;
    for (const file of changes.files.slice(from, to)) this.drawFile(body, file, drawn.get(file.key) ?? 0);
    const left = changes.files.length - to;
    if (left <= 0) return;
    const more = import_helenite2.ui.button(body, {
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
    const card = import_helenite2.ui.disclosure(body, {
      title: file.path,
      compact: true,
      summary: file.closed ?? counts(file.added, file.removed),
      open: lines !== void 0,
      onToggle: (open2) => void (file.closed || toggle(open2))
    });
    card.el.dataset.file = file.key;
    const { icon, label } = ICON[file.kind];
    const says = file.from ? `Renamed from ${file.from}` : label;
    const sign = card.lead.createSpan({ attr: { role: "img", "aria-label": says } });
    (0, import_obsidian2.setIcon)(sign, icon);
    (0, import_obsidian2.setTooltip)(sign, says);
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
      if (typeof got === "string") return void import_helenite2.ui.errorState(card.body, got, void 0, { variant: "inline" });
      if (file.from) card.body.createDiv({ cls: "changes-note", text: `Renamed from ${file.from}` });
      if (got?.some((l) => l.kind !== "gap")) import_helenite2.ui.diff(card.body.createDiv({ cls: "changes-code" }), got, { label: `Changed lines, ${file.path}`, limit: Math.max(200, drawn, notes.reach()), ...notes.options() });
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
      import_helenite2.ui.loadingState(card.body, "Reading the lines\u2026");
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
var ChangesPlugin = class extends import_obsidian3.Plugin {
  sending = /* @__PURE__ */ new Set();
  comments = new CommentStore(
    { load: () => this.loadData(), save: (data) => this.saveData(data) },
    (path) => this.commentsChanged(path),
    (e) => import_helenite3.ui.notice(`Could not save your comments. ${e instanceof Error ? e.message : String(e)}`, { kind: "error" })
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
    return adapter instanceof import_obsidian3.FileSystemAdapter ? adapter.getBasePath() : adapter.basePath ?? "";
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vLi4vd29ya3RyZWVzL3NyYy9xdWV1ZS50cyIsICIuLi9zcmMvY29tbWVudHMudHMiLCAiLi4vc3JjL3ZpZXcudHMiLCAiLi4vLi4vd29ya3RyZWVzL3NyYy9ydW4udHMiLCAiLi4vLi4vd29ya3RyZWVzL3NyYy9zb3J0LnRzIiwgIi4uL3NyYy9jaGFuZ2VzLnRzIiwgIi4uLy4uL3dvcmt0cmVlcy9zcmMvZ2l0LnRzIiwgIi4uL3NyYy9jb3BpZXMudHMiLCAiLi4vc3JjL2xpbmVzLnRzIiwgIi4uL3NyYy9ub3Rlcy50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gQ2hhbmdlczogd2hhdCBhbiBhZ2VudCBjaGFuZ2VkIGluIGEgd29ya3RyZWUsIG9yIHdoYXQgaXMgbm90IGNvbW1pdHRlZCBpbiB0aGUgcHJvamVjdCwgZmlsZSBieSBmaWxlLlxuaW1wb3J0IHsgRmlsZVN5c3RlbUFkYXB0ZXIsIFBsdWdpbiwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyByZWFkVGlja2V0cywgcmVwbHlUbyB9IGZyb20gJy4uLy4uL3dvcmt0cmVlcy9zcmMvcXVldWUnO1xuaW1wb3J0IHsgQ29tbWVudFN0b3JlIH0gZnJvbSAnLi9jb21tZW50cyc7XG5pbXBvcnQgeyBDaGFuZ2VzVmlldywgVklFV19UWVBFLCB0eXBlIFZpZXdIb3N0IH0gZnJvbSAnLi92aWV3JztcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgQ2hhbmdlc1BsdWdpbiBleHRlbmRzIFBsdWdpbiBpbXBsZW1lbnRzIFZpZXdIb3N0IHtcbiAgc2VuZGluZyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb21tZW50cyA9IG5ldyBDb21tZW50U3RvcmUoXG4gICAgeyBsb2FkOiAoKSA9PiB0aGlzLmxvYWREYXRhKCksIHNhdmU6IChkYXRhKSA9PiB0aGlzLnNhdmVEYXRhKGRhdGEpIH0sXG4gICAgKHBhdGgpID0+IHRoaXMuY29tbWVudHNDaGFuZ2VkKHBhdGgpLFxuICAgIChlKSA9PiB1aS5ub3RpY2UoYENvdWxkIG5vdCBzYXZlIHlvdXIgY29tbWVudHMuICR7ZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpfWAsIHsga2luZDogJ2Vycm9yJyB9KSxcbiAgKTtcblxuICBhc3luYyBvbmxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgYXdhaXQgdGhpcy5jb21tZW50cy5sb2FkKCkuY2F0Y2goKGU6IHVua25vd24pID0+IGNvbnNvbGUuZXJyb3IoJ2NoYW5nZXM6IGNvdWxkIG5vdCByZWFkIHRoZSBjb21tZW50cycsIGUpKTtcbiAgICB0aGlzLnJlZ2lzdGVyVmlldyhWSUVXX1RZUEUsIChsZWFmOiBXb3Jrc3BhY2VMZWFmKSA9PiBuZXcgQ2hhbmdlc1ZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnb3BlbicsIG5hbWU6ICdTaG93JywgaWNvbjogJ2ZpbGUtZGlmZicsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMub3BlblZpZXcoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4tcmlnaHQnLCBuYW1lOiAnU2hvdyBpbiByaWdodCBzaWRlYmFyJywgaWNvbjogJ2ZpbGUtZGlmZicsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMub3BlblZpZXcoeyByaWdodDogdHJ1ZSB9KSB9KTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQoKHRoaXMuYXBwLndvcmtzcGFjZSBhcyBhbnkpLm9uKCd3b3JrLXF1ZXVlOmNoYW5nZWQnLCAoKSA9PiB7XG4gICAgICBmb3IgKGNvbnN0IHZpZXcgb2YgdGhpcy52aWV3cygpKSB2aWV3LnRpY2tldHNDaGFuZ2VkKCk7XG4gICAgfSkpO1xuICB9XG5cbiAgcHJpdmF0ZSB2aWV3cygpOiBDaGFuZ2VzVmlld1tdIHtcbiAgICByZXR1cm4gdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpLm1hcCgobCkgPT4gbC52aWV3KS5maWx0ZXIoKHYpOiB2IGlzIENoYW5nZXNWaWV3ID0+IHYgaW5zdGFuY2VvZiBDaGFuZ2VzVmlldyk7XG4gIH1cblxuICBjb21tZW50c0NoYW5nZWQocGF0aDogc3RyaW5nKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCB2aWV3IG9mIHRoaXMudmlld3MoKSkgdmlldy5jb21tZW50c0NoYW5nZWQocGF0aCk7XG4gIH1cblxuICByb290KCk6IHN0cmluZyB7XG4gICAgY29uc3QgeyBhZGFwdGVyIH0gPSB0aGlzLmFwcC52YXVsdDtcbiAgICByZXR1cm4gYWRhcHRlciBpbnN0YW5jZW9mIEZpbGVTeXN0ZW1BZGFwdGVyID8gYWRhcHRlci5nZXRCYXNlUGF0aCgpIDogKGFkYXB0ZXIgYXMgYW55KS5iYXNlUGF0aCA/PyAnJztcbiAgfVxuXG4gIHByaXZhdGUgcGx1Z2luID0gKGlkOiBzdHJpbmcpOiB1bmtub3duID0+ICh0aGlzLmFwcCBhcyBhbnkpLnBsdWdpbnM/LmdldFBsdWdpbj8uKGlkKTtcblxuICB0aWNrZXRzKCkge1xuICAgIHJldHVybiByZWFkVGlja2V0cyh0aGlzLnBsdWdpbik7XG4gIH1cblxuICBjYW5SZXBseSgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gISFyZXBseVRvKHRoaXMucGx1Z2luKTtcbiAgfVxuXG4gIGFzeW5jIHJlcGx5KGlkOiBzdHJpbmcsIHRleHQ6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nIHwgbnVsbD4ge1xuICAgIGNvbnN0IHJlcGx5ID0gcmVwbHlUbyh0aGlzLnBsdWdpbik7XG4gICAgaWYgKCFyZXBseSkgdGhyb3cgbmV3IEVycm9yKCdUaGUgV29yayBxdWV1ZSBwbHVnaW4gaXMgb2ZmLicpO1xuICAgIHJldHVybiByZXBseShpZCwgdGV4dCk7XG4gIH1cblxuICAvKiogU2hvd3MgdGhlIGNoYW5nZXMgb2YgdGhlIGNvcHkgaW4gdGhlIGZvbGRlciBgcGF0aGAuIFRoZSBXb3JrdHJlZXMgcGx1Z2luIGNhbGxzIHRoaXMgdG9vLiAqL1xuICBhc3luYyBzaG93Q29weShwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCB0aGlzLm9wZW5WaWV3KHsgY29weTogcGF0aCB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgb3BlblZpZXcoeyByaWdodCA9IGZhbHNlLCBjb3B5IH06IHsgcmlnaHQ/OiBib29sZWFuOyBjb3B5Pzogc3RyaW5nIH0gPSB7fSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHsgd29ya3NwYWNlIH0gPSB0aGlzLmFwcDtcbiAgICBjb25zdCBleGlzdGluZyA9IHdvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19UWVBFKS5maW5kKChsKSA9PiAhcmlnaHQgfHwgbC5nZXRSb290KCkgPT09IHdvcmtzcGFjZS5yaWdodFNwbGl0KTtcbiAgICBjb25zdCBsZWFmID0gZXhpc3RpbmcgPz8gKHJpZ2h0ID8gd29ya3NwYWNlLmdldFJpZ2h0TGVhZihmYWxzZSkgOiB3b3Jrc3BhY2UuZ2V0TGVhZigndGFiJykpO1xuICAgIGlmICghbGVhZikgcmV0dXJuO1xuICAgIGlmICghZXhpc3RpbmcgfHwgY29weSkgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1RZUEUsIGFjdGl2ZTogdHJ1ZSwgc3RhdGU6IGNvcHkgPyB7IGNvcHkgfSA6IHt9IH0pO1xuICAgIGF3YWl0IHdvcmtzcGFjZS5yZXZlYWxMZWFmKGxlYWYpO1xuICB9XG59XG4iLCAiLy8gUmVhZHMgdGhlIFdvcmsgcXVldWUgcGx1Z2luLiBJdCBpcyBIZWxlbml0ZSdzIG93biBhbmQgdGhpcyBpcyBub3QgYSBkb2N1bWVudGVkIEFQSSwgc28gZXZlcnkgc3RlcCBpcyBndWFyZGVkLlxuaW1wb3J0IHR5cGUgeyBUaWNrZXQsIFRpY2tldHMgfSBmcm9tICcuL3NvcnQnO1xuXG50eXBlIEdldFBsdWdpbiA9IChpZDogc3RyaW5nKSA9PiB1bmtub3duO1xuXG5pbnRlcmZhY2UgUXVldWUge1xuICBzbmFwc2hvdDogeyBhbGw6IHJlYWRvbmx5IFRpY2tldFtdIH07XG4gIGxpdmVTZXNzaW9ucz8oKTogUHJvbWlzZTx7IHNlc3Npb25JZDogc3RyaW5nOyBleGl0ZWQ/OiBib29sZWFuIH1bXSB8IG51bGw+O1xuICBvcGVuVGlja2V0PyhpZDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPjtcbiAgcmVwbHk/KGlkOiBzdHJpbmcsIHRleHQ6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nIHwgbnVsbD47XG59XG5cbmZ1bmN0aW9uIGZpbmQoZ2V0UGx1Z2luOiBHZXRQbHVnaW4pOiBRdWV1ZSB8IG51bGwge1xuICBjb25zdCBxID0gZ2V0UGx1Z2luKCdjb3JlLXdvcmstcXVldWUnKSBhcyBQYXJ0aWFsPFF1ZXVlPiB8IG51bGwgfCB1bmRlZmluZWQ7XG4gIHJldHVybiBxICYmIEFycmF5LmlzQXJyYXkocS5zbmFwc2hvdD8uYWxsKSA/IChxIGFzIFF1ZXVlKSA6IG51bGw7XG59XG5cbi8qKiBFdmVyeSBwcm9qZWN0J3MgdGlja2V0cyBieSBpZCBpbiBsb3dlciBjYXNlLCBhcyBmb2xkZXJzIGFyZSBuYW1lZDsgbnVsbCB3aGVuIHRoZSBxdWV1ZSBpcyBvZmYsIG9yIHNoYXBlZCBkaWZmZXJlbnRseS4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWFkVGlja2V0cyhnZXRQbHVnaW46IEdldFBsdWdpbik6IFRpY2tldHMgfCBudWxsIHtcbiAgY29uc3QgYWxsID0gZmluZChnZXRQbHVnaW4pPy5zbmFwc2hvdC5hbGw7XG4gIGlmICghYWxsKSByZXR1cm4gbnVsbDtcbiAgY29uc3Qgb3V0ID0gbmV3IE1hcDxzdHJpbmcsIFRpY2tldFtdPigpO1xuICBmb3IgKGNvbnN0IHQgb2YgYWxsKSB7XG4gICAgaWYgKHR5cGVvZiB0Py5pZCAhPT0gJ3N0cmluZycpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGlkID0gdC5pZC50b0xvd2VyQ2FzZSgpO1xuICAgIG91dC5zZXQoaWQsIFsuLi4ob3V0LmdldChpZCkgPz8gW10pLCB0XSk7XG4gIH1cbiAgcmV0dXJuIG91dDtcbn1cblxuLyoqIFRoZSBpZHMgb2YgdGhlIG9wZW4gc2Vzc2lvbnM7IG51bGwgd2hlbiB0aGF0IGNhbm5vdCBiZSB0b2xkICh5ZXQpLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlYWRTZXNzaW9ucyhnZXRQbHVnaW46IEdldFBsdWdpbik6IFByb21pc2U8UmVhZG9ubHlTZXQ8c3RyaW5nPiB8IG51bGw+IHtcbiAgdHJ5IHtcbiAgICBjb25zdCBsaXN0ID0gYXdhaXQgZmluZChnZXRQbHVnaW4pPy5saXZlU2Vzc2lvbnM/LigpO1xuICAgIHJldHVybiBBcnJheS5pc0FycmF5KGxpc3QpID8gbmV3IFNldChsaXN0LmZpbHRlcigocykgPT4gIXMuZXhpdGVkKS5tYXAoKHMpID0+IHMuc2Vzc2lvbklkKSkgOiBudWxsO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gb3BlblRpY2tldChnZXRQbHVnaW46IEdldFBsdWdpbiwgaWQ6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICB0cnkge1xuICAgIHJldHVybiAhIShhd2FpdCBmaW5kKGdldFBsdWdpbik/Lm9wZW5UaWNrZXQ/LihpZCkpO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZmFsc2U7XG4gIH1cbn1cblxuLyoqIFB1dHMgYSBjb21tZW50IG9mIHRoZSB1c2VyJ3Mgb24gYSB0aWNrZXQsIHdoaWNoIGl0cyBzZXNzaW9uIHRoZW4gZ2V0czsgbnVsbCB3aGVuIHRoZSBxdWV1ZSBpcyBvZmYgb3IgY2Fubm90LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlcGx5VG8oZ2V0UGx1Z2luOiBHZXRQbHVnaW4pOiAoKGlkOiBzdHJpbmcsIHRleHQ6IHN0cmluZykgPT4gUHJvbWlzZTxzdHJpbmcgfCBudWxsPikgfCBudWxsIHtcbiAgY29uc3QgcXVldWUgPSBmaW5kKGdldFBsdWdpbik7XG4gIHJldHVybiB0eXBlb2YgcXVldWU/LnJlcGx5ID09PSAnZnVuY3Rpb24nID8gYXN5bmMgKGlkLCB0ZXh0KSA9PiAoYXdhaXQgcXVldWUucmVwbHkhKGlkLCB0ZXh0KSkgPz8gbnVsbCA6IG51bGw7XG59XG4iLCAiLy8gQ29tbWVudHMgb24gbGluZXMgdGhhdCBhcmUgbm90IHNlbnQgeWV0OiB3aGVyZSBlYWNoIGJlbG9uZ3MsIHRoZSBtZXNzYWdlIHRoZXkgYmVjb21lLCBhbmQga2VlcGluZyB0aGVtLiBQdXJlIGJ1dCBmb3Jcbi8vIHdoYXQgdGhlIHN0b3JlIGlzIGdpdmVuIHRvIGxvYWQgYW5kIHNhdmUgd2l0aC5cbmltcG9ydCB0eXBlIHsgTGluZSB9IGZyb20gJy4vbGluZXMnO1xuXG4vKiogVGhlIGxpbmUgYSBjb21tZW50IGlzIG9uLCBhcyBpdCB3YXMgd2hlbiB0aGUgY29tbWVudCB3YXMgc3RhcnRlZC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQW5jaG9yIHtcbiAgLyoqIFRoZSBmaWxlJ3Mga2V5IGluIHRoZSBsaXN0IG9mIGNoYW5nZXMuICovXG4gIGtleTogc3RyaW5nO1xuICBwYXRoOiBzdHJpbmc7XG4gIC8qKiBBIHJlbW92ZWQgbGluZSBoYXMgaXRzIG51bWJlciBpbiB0aGUgZmlsZSBhcyBpdCB3YXMuICovXG4gIHJlbW92ZWQ6IGJvb2xlYW47XG4gIG46IG51bWJlcjtcbiAgLyoqIFRoZSBsaW5lIGl0c2VsZi4gQSBsaW5lIHdob3NlIG51bWJlciBub3cgaG9sZHMgb3RoZXIgdGV4dCBpcyBub3QgdGhpcyBsaW5lLiAqL1xuICBsaW5lOiBzdHJpbmc7XG59XG5leHBvcnQgaW50ZXJmYWNlIENvbW1lbnQgZXh0ZW5kcyBBbmNob3Ige1xuICBpZDogc3RyaW5nO1xuICB0ZXh0OiBzdHJpbmc7XG59XG4vKiogQSBib3ggdGhhdCB3YXMgb3BlbmVkOiBmb3IgYSBuZXcgY29tbWVudCwgb3IgZm9yIG9uZSB0aGF0IGlzIGJlaW5nIGVkaXRlZC4gSXQga2VlcHMgaXRzIHRleHQgd2hpbGUgaXQgaXMgY2xvc2VkLiAqL1xuZXhwb3J0IGludGVyZmFjZSBEcmFmdCBleHRlbmRzIEFuY2hvciB7XG4gIGVkaXRzPzogc3RyaW5nO1xuICB0ZXh0OiBzdHJpbmc7XG4gIG9wZW46IGJvb2xlYW47XG59XG5cbmV4cG9ydCBjb25zdCBhbmNob3JBdCA9IChmaWxlOiB7IGtleTogc3RyaW5nOyBwYXRoOiBzdHJpbmcgfSwgbGluZTogRXhjbHVkZTxMaW5lLCB7IGtpbmQ6ICdnYXAnIH0+KTogQW5jaG9yID0+ICh7IGtleTogZmlsZS5rZXksIHBhdGg6IGZpbGUucGF0aCwgcmVtb3ZlZDogbGluZS5raW5kID09PSAncmVtb3ZlZCcsIG46IGxpbmUubiwgbGluZTogbGluZS50ZXh0IH0pO1xuZXhwb3J0IGNvbnN0IHNhbWVMaW5lID0gKGE6IEFuY2hvciwgYjogQW5jaG9yKTogYm9vbGVhbiA9PiBhLmtleSA9PT0gYi5rZXkgJiYgYS5yZW1vdmVkID09PSBiLnJlbW92ZWQgJiYgYS5uID09PSBiLm4gJiYgYS5saW5lID09PSBiLmxpbmU7XG5cbi8qKiBGaW5kcyB0aGUgbGluZSBhbiBhbmNob3IgaXMgb24gaW4gYGxpbmVzYCwgYnkgaXRzIG51bWJlciBhbmQgaXRzIHRleHQgYm90aDsgLTEgd2hlbiBpdCBpcyBub3QgdGhlcmUgYW55IG1vcmUuICovXG5leHBvcnQgZnVuY3Rpb24gZmluZGVyKGxpbmVzOiByZWFkb25seSBMaW5lW10pOiAoYTogQW5jaG9yKSA9PiBudW1iZXIge1xuICBjb25zdCBhdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG4gIGxpbmVzLmZvckVhY2goKGwsIGkpID0+IHZvaWQgKGwua2luZCAhPT0gJ2dhcCcgJiYgYXQuc2V0KGAke2wua2luZCA9PT0gJ3JlbW92ZWQnID8gJy0nIDogJysnfSR7bC5ufWAsIGkpKSk7XG4gIHJldHVybiAoYSkgPT4ge1xuICAgIGNvbnN0IGkgPSBhdC5nZXQoYCR7YS5yZW1vdmVkID8gJy0nIDogJysnfSR7YS5ufWApID8/IC0xO1xuICAgIGNvbnN0IGxpbmUgPSBsaW5lc1tpXTtcbiAgICByZXR1cm4gbGluZSAmJiBsaW5lLmtpbmQgIT09ICdnYXAnICYmIGxpbmUudGV4dCA9PT0gYS5saW5lID8gaSA6IC0xO1xuICB9O1xufVxuXG5leHBvcnQgY29uc3Qgd2hlcmUgPSAoYTogQW5jaG9yKTogc3RyaW5nID0+IGAke2EucmVtb3ZlZCA/ICdyZW1vdmVkIGxpbmUnIDogJ2xpbmUnfSAke2Eubn1gO1xuXG4vKiogQSBsb25nZXIgbGluZSBpcyBjdXQgd2hlcmUgaXQgaXMgcXVvdGVkOiB0aGUgc3RhcnQgb2YgaXQgaXMgZW5vdWdoIHRvIGtub3cgaXQgYnkuICovXG5jb25zdCBRVU9URSA9IDMwMDtcbi8qKiBUZXh0IGFzIGNvZGUgaW4gbWFya2Rvd24sIHdoYXRldmVyIGJhY2t0aWNrcyBpdCBob2xkcy4gKi9cbmZ1bmN0aW9uIGNvZGUodGV4dDogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3QgbG9uZ2VzdCA9IE1hdGgubWF4KDAsIC4uLih0ZXh0Lm1hdGNoKC9gKy9nKSA/PyBbXSkubWFwKCh0KSA9PiB0Lmxlbmd0aCkpO1xuICBjb25zdCBmZW5jZSA9ICdgJy5yZXBlYXQobG9uZ2VzdCArIDEpO1xuICBjb25zdCBwYWQgPSBsb25nZXN0ID8gJyAnIDogJyc7XG4gIHJldHVybiBgJHtmZW5jZX0ke3BhZH0ke3RleHR9JHtwYWR9JHtmZW5jZX1gO1xufVxuXG4vKiogVGhlIG9uZSBtZXNzYWdlIGZvciBhbGwgb2YgYGNvbW1lbnRzYDogYnkgZmlsZSwgdGhlbiBieSBsaW5lLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1lc3NhZ2UoY29tbWVudHM6IHJlYWRvbmx5IENvbW1lbnRbXSk6IHN0cmluZyB7XG4gIGNvbnN0IHNvcnRlZCA9IFsuLi5jb21tZW50c10uc29ydCgoYSwgYikgPT4gKGEucGF0aCA9PT0gYi5wYXRoID8gYS5uIC0gYi5uIDogYS5wYXRoIDwgYi5wYXRoID8gLTEgOiAxKSk7XG4gIGNvbnN0IHBhcnRzID0gc29ydGVkLm1hcCgoYykgPT4ge1xuICAgIGNvbnN0IGxpbmUgPSBjLmxpbmUudHJpbSgpO1xuICAgIGNvbnN0IHF1b3RlZCA9ICFsaW5lID8gJyhhbiBlbXB0eSBsaW5lKScgOiBjb2RlKGxpbmUubGVuZ3RoID4gUVVPVEUgPyBgJHtsaW5lLnNsaWNlKDAsIFFVT1RFKX1cdTIwMjZgIDogbGluZSk7XG4gICAgcmV0dXJuIGAke2NvZGUoYy5wYXRoKX0sICR7d2hlcmUoYyl9Olxcbj4gJHtxdW90ZWR9XFxuXFxuJHtjLnRleHQudHJpbSgpfWA7XG4gIH0pO1xuICBjb25zdCB3aGF0ID0gY29tbWVudHMubGVuZ3RoID09PSAxID8gJ0EgY29tbWVudCcgOiBgJHtjb21tZW50cy5sZW5ndGh9IGNvbW1lbnRzYDtcbiAgcmV0dXJuIFtgJHt3aGF0fSBvbiB0aGUgY2hhbmdlcy4gQSBsaW5lIG1heSBoYXZlIG1vdmVkIHNpbmNlOiBnbyBieSB0aGUgcXVvdGVkIGxpbmUsIG5vdCBvbmx5IGJ5IGl0cyBudW1iZXIuYCwgLi4ucGFydHNdLmpvaW4oJ1xcblxcbicpO1xufVxuXG5jb25zdCBpc0NvbW1lbnQgPSAoYzogYW55KTogYyBpcyBDb21tZW50ID0+XG4gICEhYyAmJiBbJ2lkJywgJ2tleScsICdwYXRoJywgJ2xpbmUnLCAndGV4dCddLmV2ZXJ5KChrKSA9PiB0eXBlb2YgY1trXSA9PT0gJ3N0cmluZycpICYmIHR5cGVvZiBjLm4gPT09ICdudW1iZXInICYmIHR5cGVvZiBjLnJlbW92ZWQgPT09ICdib29sZWFuJztcblxuZXhwb3J0IGludGVyZmFjZSBEaXNrIHtcbiAgbG9hZCgpOiBQcm9taXNlPHVua25vd24+O1xuICBzYXZlKGRhdGE6IHVua25vd24pOiBQcm9taXNlPHZvaWQ+O1xufVxuXG4vKiogVGhlIGNvbW1lbnRzIHRoYXQgYXJlIG5vdCBzZW50IHlldCwgYnkgdGhlIGZvbGRlciBvZiB0aGUgd29ya3RyZWUgdGhleSBhcmUgb24uICovXG5leHBvcnQgY2xhc3MgQ29tbWVudFN0b3JlIHtcbiAgcHJpdmF0ZSBhbGwgPSBuZXcgTWFwPHN0cmluZywgcmVhZG9ubHkgQ29tbWVudFtdPigpO1xuICBwcml2YXRlIHdyaXRpbmc6IFByb21pc2U8dW5rbm93bj4gPSBQcm9taXNlLnJlc29sdmUoKTtcblxuICBjb25zdHJ1Y3Rvcihwcml2YXRlIGRpc2s6IERpc2ssIHByaXZhdGUgY2hhbmdlZDogKHBhdGg6IHN0cmluZykgPT4gdm9pZCwgcHJpdmF0ZSBmYWlsZWQ6IChlOiB1bmtub3duKSA9PiB2b2lkKSB7fVxuXG4gIGFzeW5jIGxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgZm9yIChjb25zdCBbcGF0aCwgbGlzdF0gb2YgT2JqZWN0LmVudHJpZXMoYXdhaXQgdGhpcy5zYXZlZCgpKSkge1xuICAgICAgY29uc3QgZ29vZCA9IEFycmF5LmlzQXJyYXkobGlzdCkgPyBsaXN0LmZpbHRlcihpc0NvbW1lbnQpIDogW107XG4gICAgICBpZiAoZ29vZC5sZW5ndGgpIHRoaXMuYWxsLnNldChwYXRoLCBnb29kKTtcbiAgICB9XG4gIH1cblxuICBvZihwYXRoOiBzdHJpbmcpOiByZWFkb25seSBDb21tZW50W10ge1xuICAgIHJldHVybiB0aGlzLmFsbC5nZXQocGF0aCkgPz8gW107XG4gIH1cblxuICAvKiogQWRkcyBhIGNvbW1lbnQsIG9yIGNoYW5nZXMgdGhlIG9uZSB3aXRoIGl0cyBpZC4gKi9cbiAgcHV0KHBhdGg6IHN0cmluZywgY29tbWVudDogQ29tbWVudCk6IHZvaWQge1xuICAgIGNvbnN0IGxpc3QgPSB0aGlzLm9mKHBhdGgpO1xuICAgIHRoaXMuc2V0KHBhdGgsIGxpc3Quc29tZSgoYykgPT4gYy5pZCA9PT0gY29tbWVudC5pZCkgPyBsaXN0Lm1hcCgoYykgPT4gKGMuaWQgPT09IGNvbW1lbnQuaWQgPyBjb21tZW50IDogYykpIDogWy4uLmxpc3QsIGNvbW1lbnRdKTtcbiAgfVxuXG4gIC8qKiBUYWtlcyB0aGVzZSBjb21tZW50cyBhd2F5LCBidXQgbm90IG9uZSB3aG9zZSB0ZXh0IHdhcyBjaGFuZ2VkIHNpbmNlLiAqL1xuICByZW1vdmUocGF0aDogc3RyaW5nLCBnb25lOiByZWFkb25seSBDb21tZW50W10pOiB2b2lkIHtcbiAgICB0aGlzLnNldChwYXRoLCB0aGlzLm9mKHBhdGgpLmZpbHRlcigoYykgPT4gIWdvbmUuc29tZSgoZykgPT4gZy5pZCA9PT0gYy5pZCAmJiBnLnRleHQgPT09IGMudGV4dCkpKTtcbiAgfVxuXG4gIHByaXZhdGUgc2V0KHBhdGg6IHN0cmluZywgbGlzdDogcmVhZG9ubHkgQ29tbWVudFtdKTogdm9pZCB7XG4gICAgaWYgKGxpc3QubGVuZ3RoKSB0aGlzLmFsbC5zZXQocGF0aCwgbGlzdCk7XG4gICAgZWxzZSB0aGlzLmFsbC5kZWxldGUocGF0aCk7XG4gICAgdGhpcy5jaGFuZ2VkKHBhdGgpO1xuICAgIC8vIFRoZSBmaWxlIGlzIG9uZSBmb3IgZXZlcnkgb3BlbiBwcm9qZWN0LCBzbyBvbmx5IHRoaXMgd29ya3RyZWUncyBwYXJ0IG9mIHdoYXQgaXQgaG9sZHMgbm93IGlzIHJlcGxhY2VkLlxuICAgIHRoaXMud3JpdGluZyA9IHRoaXMud3JpdGluZy50aGVuKGFzeW5jICgpID0+IHtcbiAgICAgIGNvbnN0IGNvbW1lbnRzID0gYXdhaXQgdGhpcy5zYXZlZCgpO1xuICAgICAgY29uc3Qgbm93ID0gdGhpcy5vZihwYXRoKTtcbiAgICAgIGlmIChub3cubGVuZ3RoKSBjb21tZW50c1twYXRoXSA9IG5vdztcbiAgICAgIGVsc2UgZGVsZXRlIGNvbW1lbnRzW3BhdGhdO1xuICAgICAgYXdhaXQgdGhpcy5kaXNrLnNhdmUoeyBjb21tZW50cyB9KTtcbiAgICB9KS5jYXRjaCh0aGlzLmZhaWxlZCk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHNhdmVkKCk6IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4+IHtcbiAgICBjb25zdCBjb21tZW50cyA9ICgoYXdhaXQgdGhpcy5kaXNrLmxvYWQoKSkgYXMgYW55KT8uY29tbWVudHM7XG4gICAgcmV0dXJuIGNvbW1lbnRzICYmIHR5cGVvZiBjb21tZW50cyA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoY29tbWVudHMpID8geyAuLi5jb21tZW50cyB9IDoge307XG4gIH1cblxuICAvKiogUmVzb2x2ZXMgd2hlbiBldmVyeXRoaW5nIHNvIGZhciBpcyBvbiBkaXNrLiAqL1xuICBzZXR0bGVkKCk6IFByb21pc2U8dW5rbm93bj4ge1xuICAgIHJldHVybiB0aGlzLndyaXRpbmc7XG4gIH1cbn1cbiIsICIvLyBUaGUgQ2hhbmdlcyB2aWV3LiBUaGUgcGlja2VkIGNvcHkgaXMgaXRzIHN0YXRlLCBzbyBCYWNrIGFuZCBGb3J3YXJkIHdhbGsgZnJvbSBvbmUgY29weSB0byB0aGUgbmV4dC5cbmltcG9ydCB7IEl0ZW1WaWV3LCBzZXRJY29uLCBzZXRUb29sdGlwLCB0eXBlIFZpZXdTdGF0ZVJlc3VsdCwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBleGlzdHNTeW5jIH0gZnJvbSAnZnMnO1xuaW1wb3J0IHsgYmFzZW5hbWUgfSBmcm9tICdwYXRoJztcbmltcG9ydCB7IHJ1bkNvbW1hbmQsIHR5cGUgUnVuIH0gZnJvbSAnLi4vLi4vd29ya3RyZWVzL3NyYy9ydW4nO1xuaW1wb3J0IHsgaXNDbG9zZWQsIHRpY2tldHNPZiwgdHlwZSBUaWNrZXQsIHR5cGUgVGlja2V0cyB9IGZyb20gJy4uLy4uL3dvcmt0cmVlcy9zcmMvc29ydCc7XG5pbXBvcnQgeyByZWFkQ2hhbmdlcywgcmVhZExpbmVzLCB0eXBlIENoYW5nZXMsIHR5cGUgRmlsZUNoYW5nZSwgdHlwZSBLaW5kIH0gZnJvbSAnLi9jaGFuZ2VzJztcbmltcG9ydCB7IG1lc3NhZ2UsIHR5cGUgQ29tbWVudFN0b3JlLCB0eXBlIERyYWZ0IH0gZnJvbSAnLi9jb21tZW50cyc7XG5pbXBvcnQgeyBsYWJlbHMsIGxpc3RDb3BpZXMsIHBvb2wsIHR5cGUgQ29weSB9IGZyb20gJy4vY29waWVzJztcbmltcG9ydCB0eXBlIHsgTGluZSB9IGZyb20gJy4vbGluZXMnO1xuaW1wb3J0IHsgRmlsZU5vdGVzLCBrZWVwRm9jdXMsIHR5cGUgTm90ZXNIb3N0IH0gZnJvbSAnLi9ub3Rlcyc7XG5cbmV4cG9ydCBjb25zdCBWSUVXX1RZUEUgPSAnY2hhbmdlcyc7XG4vKiogSG93IG1hbnkgZmlsZXMgYXJlIGRyYXduIGF0IGZpcnN0OyBhIGJ1dHRvbiB1bmRlciB0aGVtIGRyYXdzIGFzIG1hbnkgYWdhaW4uICovXG5jb25zdCBGSUxFUyA9IDIwMDtcblxuZXhwb3J0IGludGVyZmFjZSBWaWV3SG9zdCB7XG4gIHJvb3QoKTogc3RyaW5nO1xuICB0aWNrZXRzKCk6IFRpY2tldHMgfCBudWxsO1xuICBjb21tZW50czogQ29tbWVudFN0b3JlO1xuICAvKiogVGhlIHdvcmt0cmVlcyB3aG9zZSBjb21tZW50cyBhcmUgb24gdGhlaXIgd2F5IHRvIGEgdGlja2V0LiAqL1xuICBzZW5kaW5nOiBTZXQ8c3RyaW5nPjtcbiAgLyoqIFdoZXRoZXIgdGhlIHdvcmsgcXVldWUgY2FuIHRha2UgYSBjb21tZW50LiAqL1xuICBjYW5SZXBseSgpOiBib29sZWFuO1xuICAvKiogUHV0cyBhIGNvbW1lbnQgb24gYSB0aWNrZXQuIEdpdmVzIGEgbm90ZSB3aGVuIGl0IGlzIHNhdmVkIGJ1dCBpdHMgc2Vzc2lvbiB3YXMgbm90IHJlYWNoZWQ7IHJlamVjdHMgd2hlbiBpdCBpcyBub3Qgc2F2ZWQuICovXG4gIHJlcGx5KGlkOiBzdHJpbmcsIHRleHQ6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nIHwgbnVsbD47XG4gIC8qKiBEcmF3cyB0aGUgY29tbWVudHMgb2YgYSB3b3JrdHJlZSBhZ2FpbiwgaW4gZXZlcnkgdmlldy4gKi9cbiAgY29tbWVudHNDaGFuZ2VkKHBhdGg6IHN0cmluZyk6IHZvaWQ7XG59XG5cbi8qKiBBbiBvcGVuIGZpbGUncyBsaW5lcywgbnVsbCB3aGVuIGl0IGlzIG5vdCB0ZXh0IGFmdGVyIGFsbCwgb3Igd2h5IHRoZXkgY291bGQgbm90IGJlIHJlYWQuICovXG50eXBlIExpbmVzID0gTGluZVtdIHwgbnVsbCB8IHN0cmluZztcbi8qKiBXaGF0IGlzIGtlcHQgb2YgYSBjb3B5IHdoaWxlIGFub3RoZXIgb25lIGlzIHNob3duLiAqL1xuaW50ZXJmYWNlIEtlcHQge1xuICBvcGVuOiBTZXQ8c3RyaW5nPjtcbiAgc2Nyb2xsOiBudW1iZXI7XG4gIGxpbWl0OiBudW1iZXI7XG59XG4vKiogV2hhdCBpcyBvbiBzaG93LiAqL1xudHlwZSBGaWxlcyA9IHsgaXM6ICdmaWxlcyc7IGNvcHk6IENvcHk7IGNoYW5nZXM6IENoYW5nZXM7IGxpbmVzOiBNYXA8c3RyaW5nLCBMaW5lcz4gfTtcbnR5cGUgU2hvd24gPSB7IGlzOiAnbG9hZGluZycgfCAnZ29uZScgfCAnbm8tZ2l0JyB8ICdub25lJyB9IHwgeyBpczogJ2Vycm9yJzsgZXJyb3I6IHN0cmluZyB9IHwgRmlsZXM7XG5cbi8qKiBXaGV0aGVyIHR3byByZWFkaW5ncyBmb3VuZCB0aGUgc2FtZSwgYnkgdGhlIGxpbmVzIG9mIHRoZSBmaWxlcyBvcGVuIGluIGVpdGhlci4gKi9cbmZ1bmN0aW9uIHNhbWUoYTogRmlsZXMsIGI6IEZpbGVzKTogYm9vbGVhbiB7XG4gIGNvbnN0IGxpbmVzID0gKGY6IEZpbGVzKSA9PiBKU09OLnN0cmluZ2lmeShbLi4uZi5saW5lc10uc29ydCgoW3hdLCBbeV0pID0+ICh4IDwgeSA/IC0xIDogMSkpKTtcbiAgcmV0dXJuIGEuY29weS5wYXRoID09PSBiLmNvcHkucGF0aCAmJiBKU09OLnN0cmluZ2lmeShhLmNoYW5nZXMpID09PSBKU09OLnN0cmluZ2lmeShiLmNoYW5nZXMpICYmIGxpbmVzKGEpID09PSBsaW5lcyhiKTtcbn1cblxuY29uc3QgSUNPTjogUmVjb3JkPEtpbmQsIHsgaWNvbjogc3RyaW5nOyBsYWJlbDogc3RyaW5nIH0+ID0ge1xuICBuZXc6IHsgaWNvbjogJ2ZpbGUtcGx1cycsIGxhYmVsOiAnTmV3JyB9LFxuICBjaGFuZ2VkOiB7IGljb246ICdmaWxlLXBlbicsIGxhYmVsOiAnQ2hhbmdlZCcgfSxcbiAgZGVsZXRlZDogeyBpY29uOiAnZmlsZS1taW51cycsIGxhYmVsOiAnRGVsZXRlZCcgfSxcbiAgcmVuYW1lZDogeyBpY29uOiAnZmlsZS1zeW1saW5rJywgbGFiZWw6ICdSZW5hbWVkJyB9LFxufTtcbmNvbnN0IG1hbnkgPSAobjogbnVtYmVyLCBvbmU6IHN0cmluZykgPT4gYCR7bi50b0xvY2FsZVN0cmluZygnZW4nKX0gJHtvbmV9JHtuID09PSAxID8gJycgOiAncyd9YDtcbmV4cG9ydCBjb25zdCBjb3VudHMgPSAoYWRkZWQ6IG51bWJlciwgcmVtb3ZlZDogbnVtYmVyKSA9PiBbYWRkZWQgJiYgYCske2FkZGVkLnRvTG9jYWxlU3RyaW5nKCdlbicpfWAsIHJlbW92ZWQgJiYgYFx1MjIxMiR7cmVtb3ZlZC50b0xvY2FsZVN0cmluZygnZW4nKX1gXS5maWx0ZXIoQm9vbGVhbikuam9pbignICcpO1xuY29uc3Qgd29yZHMgPSAoZTogdW5rbm93bikgPT4gKGUgaW5zdGFuY2VvZiBFcnJvciA/IGUubWVzc2FnZSA6IFN0cmluZyhlKSk7XG5cbmV4cG9ydCBjbGFzcyBDaGFuZ2VzVmlldyBleHRlbmRzIEl0ZW1WaWV3IHtcbiAgLyoqIFRoZSBmb2xkZXIgb2YgdGhlIHBpY2tlZCBjb3B5OyB1bnRpbCBvbmUgaXMgcGlja2VkLCB0aGUgZmlyc3Qgb2YgdGhlIGxpc3Qgb25jZSB0aGF0IGlzIHJlYWQuICovXG4gIHByaXZhdGUgY29weSA9ICcnO1xuICBwcml2YXRlIGNvcGllczogQ29weVtdID0gW107XG4gIHByaXZhdGUgc2hvd246IFNob3duID0geyBpczogJ2xvYWRpbmcnIH07XG4gIHByaXZhdGUga2VwdCA9IG5ldyBNYXA8c3RyaW5nLCBLZXB0PigpO1xuICBwcml2YXRlIHRvcEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGJvZHlFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSB0b3BEcmF3biA9ICcnO1xuICAvKiogVGhlIGJveGVzIHRoYXQgd2VyZSBvcGVuZWQsIGJ5IHdvcmt0cmVlLiAqL1xuICBwcml2YXRlIGRyYWZ0cyA9IG5ldyBNYXA8c3RyaW5nLCBEcmFmdFtdPigpO1xuICAvKiogVGhlIGNvbW1lbnRzIG9mIGVhY2ggZmlsZSB0aGF0IGlzIGRyYXduIG9wZW4sIGJ5IGl0cyBrZXkuICovXG4gIHByaXZhdGUgbm90ZXMgPSBuZXcgTWFwPHN0cmluZywgRmlsZU5vdGVzPigpO1xuICAvKiogVGhlIHRpY2tldCB0aGUgZmlsZXMgYXJlIGRyYXduIGZvciwgc28gdGhlaXIgY29tbWVudCBidXR0b25zIGNvbWUgYW5kIGdvIHdpdGggaXQuICovXG4gIHByaXZhdGUgZHJhd25Gb3IgPSAnJztcbiAgLyoqIEVuZHMgdGhlIHJlYWRpbmcgdW5kZXIgd2F5LiAqL1xuICBwcml2YXRlIHJlYWRpbmc6IEFib3J0Q29udHJvbGxlciB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKGxlYWY6IFdvcmtzcGFjZUxlYWYsIHByaXZhdGUgaG9zdDogVmlld0hvc3QpIHtcbiAgICBzdXBlcihsZWFmKTtcbiAgfVxuXG4gIGdldFZpZXdUeXBlKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIFZJRVdfVFlQRTtcbiAgfVxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiAnQ2hhbmdlcyc7XG4gIH1cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAnZmlsZS1kaWZmJztcbiAgfVxuXG4gIGdldFN0YXRlKCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgICByZXR1cm4gdGhpcy5jb3B5ID8geyBjb3B5OiB0aGlzLmNvcHkgfSA6IHt9O1xuICB9XG5cbiAgYXN5bmMgc2V0U3RhdGUoc3RhdGU6IGFueSwgcmVzdWx0OiBWaWV3U3RhdGVSZXN1bHQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBjb3B5ID0gdHlwZW9mIHN0YXRlPy5jb3B5ID09PSAnc3RyaW5nJyA/IHN0YXRlLmNvcHkgOiAnJztcbiAgICBpZiAoY29weSAmJiBjb3B5ICE9PSB0aGlzLmNvcHkpIHtcbiAgICAgIHRoaXMua2VlcFNjcm9sbCgpO1xuICAgICAgdGhpcy5jb3B5ID0gY29weTtcbiAgICAgIHRoaXMuc2hvd24gPSB7IGlzOiAnbG9hZGluZycgfTtcbiAgICAgIHRoaXMuZHJhdygpO1xuICAgICAgdGhpcy5yZWFkQWdhaW4oKTtcbiAgICB9XG4gICAgcmVzdWx0Lmhpc3RvcnkgPSB0cnVlO1xuICAgIGF3YWl0IHN1cGVyLnNldFN0YXRlKHN0YXRlLCByZXN1bHQpO1xuICB9XG5cbiAgYXN5bmMgb25PcGVuKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG4gICAgdGhpcy5jb250ZW50RWwuYWRkQ2xhc3MoJ2NoYW5nZXMtdmlldycpO1xuICAgIHRoaXMudG9wRWwgPSB0aGlzLmNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6ICdjaGFuZ2VzLXRvcCcgfSk7XG4gICAgdGhpcy5ib2R5RWwgPSB0aGlzLmNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6ICdjaGFuZ2VzLWJvZHknIH0pO1xuICAgIHRoaXMudG9wRHJhd24gPSAnJztcbiAgICB0aGlzLmRyYXcoKTtcbiAgICB0aGlzLnJlYWRBZ2FpbigpO1xuICB9XG5cbiAgYXN5bmMgb25DbG9zZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnJlYWRpbmc/LmFib3J0KCk7XG4gICAgdGhpcy5yZWFkaW5nID0gbnVsbDtcbiAgICB0aGlzLnRvcEVsID0gdGhpcy5ib2R5RWwgPSBudWxsO1xuICB9XG5cbiAgdGlja2V0c0NoYW5nZWQoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2hvd24uaXMgIT09ICdmaWxlcycgfHwgKHRoaXMudGlja2V0KCk/LmlkID8/ICcnKSA9PT0gdGhpcy5kcmF3bkZvcikgcmV0dXJuIHRoaXMuZHJhd1RvcCgpO1xuICAgIHRoaXMua2VlcFNjcm9sbCgpO1xuICAgIHRoaXMuZHJhdygpO1xuICB9XG5cbiAgY29tbWVudHNDaGFuZ2VkKHBhdGg6IHN0cmluZyk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNob3duLmlzICE9PSAnZmlsZXMnIHx8IHRoaXMuc2hvd24uY29weS5wYXRoICE9PSBwYXRoIHx8ICF0aGlzLmJvZHlFbCkgcmV0dXJuO1xuICAgIGtlZXBGb2N1cyh0aGlzLmJvZHlFbCwgKCkgPT4gdGhpcy5kcmF3Tm90ZXMoKSk7XG4gICAgdGhpcy5kcmF3VG9wKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdOb3RlcygpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IG5vdGVzIG9mIFsuLi50aGlzLm5vdGVzLnZhbHVlcygpXSkgbm90ZXMuZHJhdygpO1xuICB9XG5cbiAgLyoqIFRoZSB0aWNrZXQgY29tbWVudHMgb24gdGhlIGNvcHkgb24gc2hvdyBnbyB0bywgb3IgbnVsbDogdGhlIHByb2plY3QgaXRzZWxmLCBubyBvcGVuIHRpY2tldCwgb3Igbm8gd29yayBxdWV1ZS4gKi9cbiAgcHJpdmF0ZSB0aWNrZXQoKTogVGlja2V0IHwgbnVsbCB7XG4gICAgaWYgKHRoaXMuc2hvd24uaXMgIT09ICdmaWxlcycgfHwgdGhpcy5zaG93bi5jb3B5LnByb2plY3QgfHwgIXRoaXMuaG9zdC5jYW5SZXBseSgpKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCB0aWNrZXQgPSB0aWNrZXRzT2YodGhpcy5zaG93bi5jb3B5Lm5hbWUsIHRoaXMuaG9zdC50aWNrZXRzKCkpWzBdO1xuICAgIHJldHVybiB0aWNrZXQgJiYgIWlzQ2xvc2VkKHRpY2tldCkgPyB0aWNrZXQgOiBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBzZW5kKHBhdGg6IHN0cmluZywgdGlja2V0OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCB7IGhvc3QgfSA9IHRoaXM7XG4gICAgY29uc3Qgc2VudCA9IGhvc3QuY29tbWVudHMub2YocGF0aCk7XG4gICAgaWYgKCFzZW50Lmxlbmd0aCB8fCBob3N0LnNlbmRpbmcuaGFzKHBhdGgpKSByZXR1cm47XG4gICAgaG9zdC5zZW5kaW5nLmFkZChwYXRoKTtcbiAgICBob3N0LmNvbW1lbnRzQ2hhbmdlZChwYXRoKTtcbiAgICB0cnkge1xuICAgICAgY29uc3Qgbm90ZSA9IGF3YWl0IGhvc3QucmVwbHkodGlja2V0LCBtZXNzYWdlKHNlbnQpKTtcbiAgICAgIGhvc3QuY29tbWVudHMucmVtb3ZlKHBhdGgsIHNlbnQpO1xuICAgICAgaWYgKG5vdGUpIHVpLm5vdGljZShub3RlLCB7IHRpbWVvdXRNczogMTVfMDAwIH0pO1xuICAgICAgZWxzZSB1aS5ub3RpY2UoYCR7bWFueShzZW50Lmxlbmd0aCwgJ2NvbW1lbnQnKX0gc2VudCB0byAke3RpY2tldH0uYCwgeyBraW5kOiAnc3VjY2VzcycgfSk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgdWkubm90aWNlKGBDb3VsZCBub3Qgc2VuZCB0aGUgY29tbWVudHMsIHNvIHRoZXkgYXJlIHN0aWxsIGhlcmUuICR7d29yZHMoZSl9YCwgeyBraW5kOiAnZXJyb3InLCB0aW1lb3V0TXM6IDE1XzAwMCB9KTtcbiAgICB9IGZpbmFsbHkge1xuICAgICAgaG9zdC5zZW5kaW5nLmRlbGV0ZShwYXRoKTtcbiAgICAgIGhvc3QuY29tbWVudHNDaGFuZ2VkKHBhdGgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUga2VwdE9mKHBhdGg6IHN0cmluZyk6IEtlcHQgfCB1bmRlZmluZWQge1xuICAgIHJldHVybiB0aGlzLmtlcHQuZ2V0KHBhdGgpO1xuICB9XG5cbiAgcHJpdmF0ZSBrZWVwU2Nyb2xsKCk6IHZvaWQge1xuICAgIGNvbnN0IGtlcHQgPSB0aGlzLnNob3duLmlzID09PSAnZmlsZXMnICYmIHRoaXMua2VwdE9mKHRoaXMuc2hvd24uY29weS5wYXRoKTtcbiAgICBpZiAoa2VwdCAmJiB0aGlzLmJvZHlFbCkga2VwdC5zY3JvbGwgPSB0aGlzLmJvZHlFbC5zY3JvbGxUb3A7XG4gIH1cblxuICAvKiogUmVhZHMgZXZlcnl0aGluZyBhZ2Fpbi4gV2hhdCBpcyBvbiBzaG93IHN0YXlzIHVudGlsIHRoZSBuZXcgcmVhZGluZyBpcyBjb21wbGV0ZS4gKi9cbiAgcHJpdmF0ZSByZWFkQWdhaW4oKTogdm9pZCB7XG4gICAgdGhpcy5yZWFkaW5nPy5hYm9ydCgpO1xuICAgIGNvbnN0IG1pbmUgPSAodGhpcy5yZWFkaW5nID0gbmV3IEFib3J0Q29udHJvbGxlcigpKTtcbiAgICBjb25zdCBydW46IFJ1biA9IChjbWQsIGFyZ3MsIGN3ZCwgbykgPT4gcnVuQ29tbWFuZChjbWQsIGFyZ3MsIGN3ZCwgeyAuLi5vLCBzaWduYWw6IG1pbmUuc2lnbmFsIH0pO1xuICAgIHRoaXMuZHJhd1RvcCgpO1xuICAgIC8vIFJlc3RvcmVkIHdpdGggdGhlIHdpbmRvdzogdGhlIHRpY2tldHMgYXJlIGtub3duIG9uY2UgdGhlIGxheW91dCBpcyBiYWNrLlxuICAgIHRoaXMuYXBwLndvcmtzcGFjZS5vbkxheW91dFJlYWR5KGFzeW5jICgpID0+IHtcbiAgICAgIGlmIChtaW5lLnNpZ25hbC5hYm9ydGVkKSByZXR1cm47XG4gICAgICBjb25zdCBuZXh0ID0gYXdhaXQgdGhpcy5yZWFkKHJ1bikuY2F0Y2goKGU6IHVua25vd24pOiBTaG93biA9PiAodGhpcy5jb3B5ICYmICFleGlzdHNTeW5jKHRoaXMuY29weSkgPyB7IGlzOiAnZ29uZScgfSA6IHsgaXM6ICdlcnJvcicsIGVycm9yOiB3b3JkcyhlKSB9KSk7XG4gICAgICBpZiAobWluZS5zaWduYWwuYWJvcnRlZCkgcmV0dXJuO1xuICAgICAgdGhpcy5yZWFkaW5nID0gbnVsbDtcbiAgICAgIHRoaXMua2VlcFNjcm9sbCgpO1xuICAgICAgLy8gTm90aGluZyB0byBkcmF3IGFnYWluOiB3aGF0IGlzIG9wZW4sIHNlbGVjdGVkIGFuZCBzY3JvbGxlZCB0byBzdGF5cyBhcyBpdCBpcywgYWxzbyBhIGZpbGUgdGhhdCBpcyBiZWluZyBvcGVuZWQuXG4gICAgICBpZiAobmV4dC5pcyA9PT0gJ2ZpbGVzJyAmJiB0aGlzLnNob3duLmlzID09PSAnZmlsZXMnICYmIHNhbWUodGhpcy5zaG93biwgbmV4dCkpIHJldHVybiB0aGlzLmRyYXdUb3AoKTtcbiAgICAgIHRoaXMuc2hvd24gPSBuZXh0O1xuICAgICAgdGhpcy5kcmF3KCk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHJlYWQocnVuOiBSdW4pOiBQcm9taXNlPFNob3duPiB7XG4gICAgY29uc3QgbGlzdGVkID0gYXdhaXQgbGlzdENvcGllcyhydW4sIHRoaXMuaG9zdC5yb290KCkpO1xuICAgIGlmICgnbm9HaXQnIGluIGxpc3RlZCkgcmV0dXJuIHsgaXM6ICduby1naXQnIH07XG4gICAgaWYgKCdlcnJvcicgaW4gbGlzdGVkKSByZXR1cm4geyBpczogJ2Vycm9yJywgZXJyb3I6IGxpc3RlZC5lcnJvciB9O1xuICAgIHRoaXMuY29waWVzID0gbGlzdGVkLmxpc3Q7XG4gICAgaWYgKCF0aGlzLmNvcHkpIHRoaXMuY29weSA9IGxpc3RlZC5saXN0WzBdPy5wYXRoID8/ICcnO1xuICAgIGlmICghdGhpcy5jb3B5KSByZXR1cm4geyBpczogJ25vbmUnIH07XG4gICAgY29uc3QgY29weSA9IGxpc3RlZC5saXN0LmZpbmQoKGMpID0+IGMucGF0aCA9PT0gdGhpcy5jb3B5KTtcbiAgICBpZiAoIWNvcHkpIHJldHVybiB7IGlzOiAnZ29uZScgfTtcbiAgICBjb25zdCBjaGFuZ2VzID0gYXdhaXQgcmVhZENoYW5nZXMocnVuLCBjb3B5LCBsaXN0ZWQubGlzdCk7XG4gICAgY29uc3QgZmlyc3QgPSBjaGFuZ2VzLmZpbGVzLmZpbmQoKGYpID0+ICFmLmNsb3NlZCk7XG4gICAgLy8gVGhlIGZpcnN0IGZpbGUgc3RhcnRzIG9wZW4sIG9uY2UgdGhlcmUgaXMgb25lLCBhbmQgc28gZG9lcyBlYWNoIHdpdGggYSBjb21tZW50IHRoYXQgaXMgbm90IHNlbnQgeWV0LlxuICAgIGlmICghdGhpcy5rZXB0Lmhhcyhjb3B5LnBhdGgpICYmIGZpcnN0KSB7XG4gICAgICBjb25zdCBub3RlZCA9IG5ldyBTZXQodGhpcy5ob3N0LmNvbW1lbnRzLm9mKGNvcHkucGF0aCkubWFwKChjKSA9PiBjLmtleSkpO1xuICAgICAgY29uc3QgbGFzdCA9IGNoYW5nZXMuZmlsZXMuZmluZExhc3RJbmRleCgoZikgPT4gbm90ZWQuaGFzKGYua2V5KSk7XG4gICAgICB0aGlzLmtlcHQuc2V0KGNvcHkucGF0aCwgeyBvcGVuOiBuZXcgU2V0KFtmaXJzdC5rZXksIC4uLm5vdGVkXSksIHNjcm9sbDogMCwgbGltaXQ6IE1hdGgubWF4KEZJTEVTLCBsYXN0ICsgMSkgfSk7XG4gICAgfVxuICAgIGNvbnN0IGxpbmVzID0gbmV3IE1hcDxzdHJpbmcsIExpbmVzPigpO1xuICAgIC8vIEZpbGVzIGNhbiBiZSBvcGVuZWQgYW5kIGNsb3NlZCB3aGlsZSB0aGlzIHJlYWRzLCBzbyBpdCBsb29rcyBhZ2FpbiB1bnRpbCBpdCBoYXMgZXZlcnkgb3BlbiBvbmUuXG4gICAgY29uc3QgaXNPcGVuID0gKGtleTogc3RyaW5nKSA9PiAhIXRoaXMua2VwdE9mKGNvcHkucGF0aCk/Lm9wZW4uaGFzKGtleSk7XG4gICAgZm9yICg7Oykge1xuICAgICAgY29uc3QgbWlzc2luZyA9IGNoYW5nZXMuZmlsZXMuZmlsdGVyKChmKSA9PiAhZi5jbG9zZWQgJiYgaXNPcGVuKGYua2V5KSAmJiAhbGluZXMuaGFzKGYua2V5KSk7XG4gICAgICBpZiAoIW1pc3NpbmcubGVuZ3RoKSBicmVhaztcbiAgICAgIGF3YWl0IHBvb2wobWlzc2luZywgOCwgYXN5bmMgKGYpID0+IHtcbiAgICAgICAgbGluZXMuc2V0KGYua2V5LCBhd2FpdCByZWFkTGluZXMocnVuLCBjb3B5LCBjaGFuZ2VzLmJhc2UsIGYpLmNhdGNoKHdvcmRzKSk7XG4gICAgICB9KTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBrZXkgb2YgbGluZXMua2V5cygpKSBpZiAoIWlzT3BlbihrZXkpKSBsaW5lcy5kZWxldGUoa2V5KTtcbiAgICByZXR1cm4geyBpczogJ2ZpbGVzJywgY29weSwgY2hhbmdlcywgbGluZXMgfTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhdygpOiB2b2lkIHtcbiAgICBjb25zdCBib2R5ID0gdGhpcy5ib2R5RWw7XG4gICAgaWYgKCFib2R5KSByZXR1cm47XG4gICAgdGhpcy5kcmF3VG9wKCk7XG4gICAgY29uc3QgeyBzaG93biB9ID0gdGhpcztcbiAgICBjb25zdCBmb2N1c2VkID0gKGJvZHkub3duZXJEb2N1bWVudC5hY3RpdmVFbGVtZW50IGFzIEhUTUxFbGVtZW50IHwgbnVsbCk/LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1maWxlXScpPy5kYXRhc2V0LmZpbGU7XG4gICAgLy8gSG93IGZhciBcIlNob3cgbW9yZSBsaW5lc1wiIHdhcyBmb2xsb3dlZCBpbiBlYWNoIG9wZW4gZmlsZS5cbiAgICBjb25zdCBkcmF3biA9IG5ldyBNYXAoQXJyYXkuZnJvbShib2R5LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCdbZGF0YS1maWxlXScpKS5tYXAoKGVsKSA9PiBbZWwuZGF0YXNldC5maWxlISwgZWwucXVlcnlTZWxlY3RvckFsbCgnLmhlbC1kaWZmLWxpbmUsIC5oZWwtZGlmZi1nYXAnKS5sZW5ndGhdKSk7XG4gICAgdGhpcy5kcmF3bkZvciA9IHRoaXMudGlja2V0KCk/LmlkID8/ICcnO1xuICAgIGNvbnN0IGJhY2sgPSBrZWVwRm9jdXMoYm9keSwgKCkgPT4gdGhpcy5kcmF3Qm9keShib2R5LCBkcmF3bikpO1xuICAgIGlmIChmb2N1c2VkICYmICFiYWNrKSBib2R5LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KGBbZGF0YS1maWxlPVwiJHtDU1MuZXNjYXBlKGZvY3VzZWQpfVwiXSAuaGVsLWNhcmQtaGVhZGApPy5mb2N1cyh7IHByZXZlbnRTY3JvbGw6IHRydWUgfSk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdCb2R5KGJvZHk6IEhUTUxFbGVtZW50LCBkcmF3bjogUmVhZG9ubHlNYXA8c3RyaW5nLCBudW1iZXI+KTogdm9pZCB7XG4gICAgY29uc3QgeyBzaG93biB9ID0gdGhpcztcbiAgICBib2R5LmVtcHR5KCk7XG4gICAgdGhpcy5ub3Rlcy5jbGVhcigpO1xuICAgIGlmIChzaG93bi5pcyA9PT0gJ2ZpbGVzJykgdGhpcy5kcmF3TG9zdChib2R5LCBzaG93bik7XG4gICAgaWYgKHNob3duLmlzID09PSAnbG9hZGluZycpIHVpLmxvYWRpbmdTdGF0ZShib2R5LCAnUmVhZGluZyB0aGUgY2hhbmdlc1x1MjAyNicpO1xuICAgIGVsc2UgaWYgKHNob3duLmlzID09PSAnbm8tZ2l0JykgdWkuZW1wdHlTdGF0ZShib2R5LCAnVGhpcyBwcm9qZWN0IGlzIG5vdCBpbiBhIGdpdCByZXBvc2l0b3J5LicpO1xuICAgIGVsc2UgaWYgKHNob3duLmlzID09PSAnbm9uZScpIHVpLmVtcHR5U3RhdGUoYm9keSwgJ1RoaXMgcmVwb3NpdG9yeSBoYXMgbm8gZmlsZXMgY2hlY2tlZCBvdXQuJyk7XG4gICAgZWxzZSBpZiAoc2hvd24uaXMgPT09ICdnb25lJykgdWkuZW1wdHlTdGF0ZShib2R5LCB0aGlzLmNvcGllcy5sZW5ndGggPyAnVGhpcyB3b3JrdHJlZSBpcyBubyBsb25nZXIgdGhlcmUuIFBpY2sgYW5vdGhlciBvbmUgYWJvdmUuJyA6ICdUaGlzIHdvcmt0cmVlIGlzIG5vIGxvbmdlciB0aGVyZS4nKTtcbiAgICBlbHNlIGlmIChzaG93bi5pcyA9PT0gJ2Vycm9yJykgdWkuZXJyb3JTdGF0ZShib2R5LCBgQ291bGQgbm90IHJlYWQgdGhlIGNoYW5nZXMuICR7c2hvd24uZXJyb3J9YCwgKCkgPT4gdGhpcy5yZWFkQWdhaW4oKSk7XG4gICAgZWxzZSBpZiAoc2hvd24uaXMgPT09ICdmaWxlcycgJiYgIXNob3duLmNoYW5nZXMuZmlsZXMubGVuZ3RoKSB1aS5lbXB0eVN0YXRlKGJvZHksICdObyBjaGFuZ2VzIHlldC4nKTtcbiAgICBlbHNlIGlmIChzaG93bi5pcyA9PT0gJ2ZpbGVzJykge1xuICAgICAgdGhpcy5kcmF3RmlsZXMoYm9keSwgMCwgZHJhd24pO1xuICAgICAgYm9keS5zY3JvbGxUb3AgPSB0aGlzLmtlcHRPZihzaG93bi5jb3B5LnBhdGgpPy5zY3JvbGwgPz8gMDtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIG5vdGVzSG9zdChwYXRoOiBzdHJpbmcpOiBOb3Rlc0hvc3Qge1xuICAgIGNvbnN0IHsgaG9zdCB9ID0gdGhpcztcbiAgICBpZiAoIXRoaXMuZHJhZnRzLmhhcyhwYXRoKSkgdGhpcy5kcmFmdHMuc2V0KHBhdGgsIFtdKTtcbiAgICByZXR1cm4ge1xuICAgICAgY29tbWVudHM6ICgpID0+IGhvc3QuY29tbWVudHMub2YocGF0aCksXG4gICAgICBkcmFmdHM6IHRoaXMuZHJhZnRzLmdldChwYXRoKSEsXG4gICAgICBjYW46ICEhdGhpcy5kcmF3bkZvcixcbiAgICAgIHB1dDogKGMpID0+IGhvc3QuY29tbWVudHMucHV0KHBhdGgsIGMpLFxuICAgICAgcmVtb3ZlOiAoYykgPT4gaG9zdC5jb21tZW50cy5yZW1vdmUocGF0aCwgW2NdKSxcbiAgICAgIHJlZHJhdzogKCkgPT4gdGhpcy5kcmF3Tm90ZXMoKSxcbiAgICB9O1xuICB9XG5cbiAgLyoqIFRoZSBjb21tZW50cyBvbiBmaWxlcyB0aGF0IGFyZSBub3QgYW1vbmcgdGhlIGNoYW5nZXMgYW55IG1vcmUsIG9yIGhhdmUgbm8gbGluZXMgbm93OiBlYWNoIHVuZGVyIGl0cyBmaWxlJ3MgcGF0aC4gKi9cbiAgcHJpdmF0ZSBkcmF3TG9zdChib2R5OiBIVE1MRWxlbWVudCwgeyBjb3B5LCBjaGFuZ2VzIH06IEZpbGVzKTogdm9pZCB7XG4gICAgY29uc3QgdGhlcmUgPSBuZXcgU2V0KGNoYW5nZXMuZmlsZXMuZmlsdGVyKChmKSA9PiAhZi5jbG9zZWQpLm1hcCgoZikgPT4gZi5rZXkpKTtcbiAgICBjb25zdCBob3N0ID0gdGhpcy5ub3Rlc0hvc3QoY29weS5wYXRoKTtcbiAgICBjb25zdCBsb3N0ID0gbmV3IE1hcChbLi4uaG9zdC5jb21tZW50cygpLCAuLi5ob3N0LmRyYWZ0cy5maWx0ZXIoKGQpID0+IGQub3BlbildLmZpbHRlcigoYSkgPT4gIXRoZXJlLmhhcyhhLmtleSkpLm1hcCgoYSkgPT4gW2Eua2V5LCBhLnBhdGhdKSk7XG4gICAgZm9yIChjb25zdCBba2V5LCBwYXRoXSBvZiBsb3N0KSB7XG4gICAgICBjb25zdCBjYXJkID0gdWkuY2FyZChib2R5LCB7IGNvbXBhY3Q6IHRydWUsIHRpdGxlOiBwYXRoIH0pO1xuICAgICAgY2FyZC5lbC5hZGRDbGFzcygnY2hhbmdlcy1nb25lJyk7XG4gICAgICBjb25zdCBub3RlcyA9IG5ldyBGaWxlTm90ZXMoaG9zdCwgeyBrZXksIHBhdGggfSwgW10sIGNhcmQuYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdjaGFuZ2VzLXRvcC1ub3RlcycgfSksICgpID0+IHtcbiAgICAgICAgY2FyZC5lbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5ub3Rlcy5kZWxldGUoa2V5KTtcbiAgICAgIH0pO1xuICAgICAgdGhpcy5ub3Rlcy5zZXQoa2V5LCBub3Rlcyk7XG4gICAgICBub3Rlcy5kcmF3KCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3VG9wKCk6IHZvaWQge1xuICAgIGNvbnN0IHRvcCA9IHRoaXMudG9wRWw7XG4gICAgaWYgKCF0b3ApIHJldHVybjtcbiAgICBjb25zdCB7IHNob3duLCBjb3BpZXMsIGNvcHkgfSA9IHRoaXM7XG4gICAgY29uc3QgZ2l0ID0gc2hvd24uaXMgIT09ICduby1naXQnO1xuICAgIGNvbnN0IG5hbWVzID0gbGFiZWxzKGdpdCA/IGNvcGllcyA6IFtdLCB0aGlzLmhvc3QudGlja2V0cygpKTtcbiAgICAvLyBUaGUgb25lIG9uIHNob3cgbWF5IGhhdmUgZ29uZSBzaW5jZSBpdCB3YXMgcGlja2VkLlxuICAgIGlmIChnaXQgJiYgY29weSAmJiAhbmFtZXMuaGFzKGNvcHkpKSBuYW1lcy5zZXQoY29weSwgYmFzZW5hbWUoY29weSkpO1xuICAgIGNvbnN0IGJ1c3kgPSAhIXRoaXMucmVhZGluZztcbiAgICBjb25zdCB0aWNrZXQgPSB0aGlzLnRpY2tldCgpO1xuICAgIGNvbnN0IHVuc2VudCA9IHRpY2tldCA/IHRoaXMuaG9zdC5jb21tZW50cy5vZihjb3B5KS5sZW5ndGggOiAwO1xuICAgIGNvbnN0IHNlbmRpbmcgPSB0aGlzLmhvc3Quc2VuZGluZy5oYXMoY29weSk7XG4gICAgY29uc3QgZHJhd24gPSBKU09OLnN0cmluZ2lmeShbc2hvd24uaXMsIFsuLi5uYW1lc10sIGNvcHksIGJ1c3ksIHVuc2VudCwgc2VuZGluZywgdGlja2V0Py5pZCwgc2hvd24uaXMgPT09ICdmaWxlcycgJiYgW3Nob3duLmNoYW5nZXMuZmlsZXMubGVuZ3RoLCBzaG93bi5jaGFuZ2VzLmFkZGVkLCBzaG93bi5jaGFuZ2VzLnJlbW92ZWQsIHNob3duLmNoYW5nZXMuY29tbWl0c11dKTtcbiAgICBpZiAoZHJhd24gPT09IHRoaXMudG9wRHJhd24pIHJldHVybjtcbiAgICB0aGlzLnRvcERyYXduID0gZHJhd247XG4gICAgY29uc3QgZm9jdXNlZCA9ICh0b3Aub3duZXJEb2N1bWVudC5hY3RpdmVFbGVtZW50IGFzIEhUTUxFbGVtZW50IHwgbnVsbCk/LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1jaGFuZ2VzLWZvY3VzXScpPy5kYXRhc2V0LmNoYW5nZXNGb2N1cztcbiAgICB0b3AuZW1wdHkoKTtcbiAgICBjb25zdCBiYXIgPSB0b3AuY3JlYXRlRGl2KHsgY2xzOiAnY2hhbmdlcy1iYXInIH0pO1xuICAgIGlmIChuYW1lcy5zaXplKSB7XG4gICAgICBjb25zdCBwaWNrID0gdWkuZHJvcGRvd24oYmFyLCB7XG4gICAgICAgIG9wdGlvbnM6IFsuLi5uYW1lc10ubWFwKChbdmFsdWUsIHRleHRdKSA9PiAoeyB2YWx1ZSwgdGV4dCB9KSksXG4gICAgICAgIHZhbHVlOiBjb3B5LFxuICAgICAgICBsYWJlbDogJ0NvcHkgb2YgdGhlIHByb2plY3QnLFxuICAgICAgICBjb21wYWN0OiB0cnVlLFxuICAgICAgICBvbkNoYW5nZTogKHBhdGgpID0+IHZvaWQgdGhpcy5sZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfVFlQRSwgYWN0aXZlOiB0cnVlLCBzdGF0ZTogeyBjb3B5OiBwYXRoIH0gfSksXG4gICAgICB9KTtcbiAgICAgIHBpY2suZWwuZGF0YXNldC5jaGFuZ2VzRm9jdXMgPSAnY29weSc7XG4gICAgICBzZXRUb29sdGlwKHBpY2suZWwsIG5hbWVzLmdldChjb3B5KSA/PyAnJyk7XG4gICAgfVxuICAgIGNvbnN0IGFnYWluID0gdWkuYnV0dG9uKGJhciwgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICdyZWZyZXNoLWN3JywgbGFiZWw6ICdSZWFkIGFnYWluJywgZGlzYWJsZWQ6IGJ1c3ksIG9uQ2xpY2s6ICgpID0+IHRoaXMucmVhZEFnYWluKCkgfSk7XG4gICAgYWdhaW4uZWwuYWRkQ2xhc3MoJ2NoYW5nZXMtYWdhaW4nKTtcbiAgICBhZ2Fpbi5lbC5kYXRhc2V0LmNoYW5nZXNGb2N1cyA9ICdhZ2Fpbic7XG4gICAgaWYgKHRpY2tldCAmJiB1bnNlbnQpIHtcbiAgICAgIGNvbnN0IGxhYmVsID0gYFNlbmQgJHttYW55KHVuc2VudCwgJ2NvbW1lbnQnKX0gdG8gJHt0aWNrZXQuaWR9YDtcbiAgICAgIGNvbnN0IHNlbmQgPSB1aS5idXR0b24oYmFyLCB7IHZhcmlhbnQ6ICdwcmltYXJ5JywgaWNvbjogJ3NlbmQnLCB0ZXh0OiB1bnNlbnQudG9Mb2NhbGVTdHJpbmcoJ2VuJyksIGxhYmVsLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHRoaXMuc2VuZChjb3B5LCB0aWNrZXQuaWQpIH0pO1xuICAgICAgc2VuZC5lbC5hZGRDbGFzcygnY2hhbmdlcy1zZW5kJyk7XG4gICAgICBzZW5kLmVsLmRhdGFzZXQuY2hhbmdlc0ZvY3VzID0gJ3NlbmQnO1xuICAgICAgc2V0VG9vbHRpcChzZW5kLmVsLCBsYWJlbCk7XG4gICAgICBzZW5kLnNldEJ1c3koc2VuZGluZyk7XG4gICAgfVxuICAgIGlmIChzaG93bi5pcyA9PT0gJ2ZpbGVzJyAmJiBzaG93bi5jaGFuZ2VzLmZpbGVzLmxlbmd0aCkge1xuICAgICAgY29uc3QgeyBmaWxlcywgYWRkZWQsIHJlbW92ZWQsIGNvbW1pdHMgfSA9IHNob3duLmNoYW5nZXM7XG4gICAgICBjb25zdCBzdW0gPSB0b3AuY3JlYXRlRGl2KHsgY2xzOiAnY2hhbmdlcy1zdW0nIH0pO1xuICAgICAgY29uc3Qgb3duID0gIXNob3duLmNvcHkucHJvamVjdCAmJiBjb21taXRzID09PSBudWxsID8gJ25vdCBjb21taXR0ZWQnIDogY29tbWl0cyA/IG1hbnkoY29tbWl0cywgJ2NvbW1pdCcpIDogJyc7XG4gICAgICBmb3IgKGNvbnN0IHRleHQgb2YgW21hbnkoZmlsZXMubGVuZ3RoLCAnZmlsZScpLCBjb3VudHMoYWRkZWQsIHJlbW92ZWQpLCBvd25dKSBpZiAodGV4dCkgc3VtLmNyZWF0ZVNwYW4oeyB0ZXh0IH0pO1xuICAgIH1cbiAgICBpZiAoZm9jdXNlZCkgKHRvcC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PihgW2RhdGEtY2hhbmdlcy1mb2N1cz1cIiR7Zm9jdXNlZH1cIl1gKSA/PyBhZ2Fpbi5lbCkuZm9jdXMoeyBwcmV2ZW50U2Nyb2xsOiB0cnVlIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3RmlsZXMoYm9keTogSFRNTEVsZW1lbnQsIGZyb206IG51bWJlciwgZHJhd246IFJlYWRvbmx5TWFwPHN0cmluZywgbnVtYmVyPik6IHZvaWQge1xuICAgIGlmICh0aGlzLnNob3duLmlzICE9PSAnZmlsZXMnKSByZXR1cm47XG4gICAgY29uc3QgeyBjb3B5LCBjaGFuZ2VzIH0gPSB0aGlzLnNob3duO1xuICAgIGNvbnN0IGtlcHQgPSB0aGlzLmtlcHRPZihjb3B5LnBhdGgpO1xuICAgIGNvbnN0IHRvID0ga2VwdD8ubGltaXQgPz8gRklMRVM7XG4gICAgZm9yIChjb25zdCBmaWxlIG9mIGNoYW5nZXMuZmlsZXMuc2xpY2UoZnJvbSwgdG8pKSB0aGlzLmRyYXdGaWxlKGJvZHksIGZpbGUsIGRyYXduLmdldChmaWxlLmtleSkgPz8gMCk7XG4gICAgY29uc3QgbGVmdCA9IGNoYW5nZXMuZmlsZXMubGVuZ3RoIC0gdG87XG4gICAgaWYgKGxlZnQgPD0gMCkgcmV0dXJuO1xuICAgIGNvbnN0IG1vcmUgPSB1aS5idXR0b24oYm9keSwge1xuICAgICAgdGV4dDogYFNob3cgJHttYW55KE1hdGgubWluKEZJTEVTLCBsZWZ0KSwgJ21vcmUgZmlsZScpfWAsXG4gICAgICBpY29uOiAnY2hldnJvbi1kb3duJyxcbiAgICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgICAgbW9yZS5lbC5yZW1vdmUoKTtcbiAgICAgICAgaWYgKGtlcHQpIGtlcHQubGltaXQgPSB0byArIEZJTEVTO1xuICAgICAgICB0aGlzLmRyYXdGaWxlcyhib2R5LCB0bywgbmV3IE1hcCgpKTtcbiAgICAgICAgLy8gVGhlIGJ1dHRvbiB0aGF0IGhhZCB0aGUgZm9jdXMgaXMgZ29uZTogdGhlIGZpcnN0IGZpbGUgaXQgYnJvdWdodCB0YWtlcyBpdC5cbiAgICAgICAgYm9keS5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignW2RhdGEtZmlsZV0gPiAuaGVsLWNhcmQtaGVhZCcpW3RvXT8uZm9jdXMoeyBwcmV2ZW50U2Nyb2xsOiB0cnVlIH0pO1xuICAgICAgfSxcbiAgICB9KTtcbiAgICBtb3JlLmVsLmFkZENsYXNzKCdjaGFuZ2VzLW1vcmUnKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0ZpbGUoYm9keTogSFRNTEVsZW1lbnQsIGZpbGU6IEZpbGVDaGFuZ2UsIGRyYXduOiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zaG93bi5pcyAhPT0gJ2ZpbGVzJykgcmV0dXJuO1xuICAgIGNvbnN0IHsgc2hvd24gfSA9IHRoaXM7XG4gICAgY29uc3QgbGluZXMgPSBzaG93bi5saW5lcy5nZXQoZmlsZS5rZXkpO1xuICAgIGNvbnN0IGNhcmQgPSB1aS5kaXNjbG9zdXJlKGJvZHksIHtcbiAgICAgIHRpdGxlOiBmaWxlLnBhdGgsXG4gICAgICBjb21wYWN0OiB0cnVlLFxuICAgICAgc3VtbWFyeTogZmlsZS5jbG9zZWQgPz8gY291bnRzKGZpbGUuYWRkZWQsIGZpbGUucmVtb3ZlZCksXG4gICAgICBvcGVuOiBsaW5lcyAhPT0gdW5kZWZpbmVkLFxuICAgICAgb25Ub2dnbGU6IChvcGVuKSA9PiB2b2lkIChmaWxlLmNsb3NlZCB8fCB0b2dnbGUob3BlbikpLFxuICAgIH0pO1xuICAgIGNhcmQuZWwuZGF0YXNldC5maWxlID0gZmlsZS5rZXk7XG4gICAgY29uc3QgeyBpY29uLCBsYWJlbCB9ID0gSUNPTltmaWxlLmtpbmRdO1xuICAgIGNvbnN0IHNheXMgPSBmaWxlLmZyb20gPyBgUmVuYW1lZCBmcm9tICR7ZmlsZS5mcm9tfWAgOiBsYWJlbDtcbiAgICBjb25zdCBzaWduID0gY2FyZC5sZWFkLmNyZWF0ZVNwYW4oeyBhdHRyOiB7IHJvbGU6ICdpbWcnLCAnYXJpYS1sYWJlbCc6IHNheXMgfSB9KTtcbiAgICBzZXRJY29uKHNpZ24sIGljb24pO1xuICAgIHNldFRvb2x0aXAoc2lnbiwgc2F5cyk7XG4gICAgaWYgKGZpbGUuY2xvc2VkKSB7XG4gICAgICAvLyBOb3RoaW5nIHRvIG9wZW4sIHNvIGl0cyBoZWFkIGlzIG5vdCBhIGJ1dHRvbi5cbiAgICAgIGNhcmQuZWwuYWRkQ2xhc3MoJ2NoYW5nZXMtY2xvc2VkJyk7XG4gICAgICBmb3IgKGNvbnN0IGEgb2YgWydyb2xlJywgJ3RhYmluZGV4JywgJ2FyaWEtZXhwYW5kZWQnLCAnYXJpYS1jb250cm9scyddKSBjYXJkLmhlYWQucmVtb3ZlQXR0cmlidXRlKGEpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBmaWxsID0gKGdvdDogTGluZXMpID0+IHtcbiAgICAgIGNhcmQuYm9keS5lbXB0eSgpO1xuICAgICAgY29uc3QgdG9wID0gY2FyZC5ib2R5LmNyZWF0ZURpdih7IGNsczogJ2NoYW5nZXMtdG9wLW5vdGVzJyB9KTtcbiAgICAgIGNvbnN0IG5vdGVzID0gbmV3IEZpbGVOb3Rlcyh0aGlzLm5vdGVzSG9zdChzaG93bi5jb3B5LnBhdGgpLCBmaWxlLCBBcnJheS5pc0FycmF5KGdvdCkgPyBnb3QgOiBbXSwgdG9wKTtcbiAgICAgIHRoaXMubm90ZXMuc2V0KGZpbGUua2V5LCBub3Rlcyk7XG4gICAgICBub3Rlcy5kcmF3KCk7XG4gICAgICBpZiAodHlwZW9mIGdvdCA9PT0gJ3N0cmluZycpIHJldHVybiB2b2lkIHVpLmVycm9yU3RhdGUoY2FyZC5ib2R5LCBnb3QsIHVuZGVmaW5lZCwgeyB2YXJpYW50OiAnaW5saW5lJyB9KTtcbiAgICAgIGlmIChmaWxlLmZyb20pIGNhcmQuYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdjaGFuZ2VzLW5vdGUnLCB0ZXh0OiBgUmVuYW1lZCBmcm9tICR7ZmlsZS5mcm9tfWAgfSk7XG4gICAgICBpZiAoZ290Py5zb21lKChsKSA9PiBsLmtpbmQgIT09ICdnYXAnKSkgdWkuZGlmZihjYXJkLmJvZHkuY3JlYXRlRGl2KHsgY2xzOiAnY2hhbmdlcy1jb2RlJyB9KSwgZ290LCB7IGxhYmVsOiBgQ2hhbmdlZCBsaW5lcywgJHtmaWxlLnBhdGh9YCwgbGltaXQ6IE1hdGgubWF4KDIwMCwgZHJhd24sIG5vdGVzLnJlYWNoKCkpLCAuLi5ub3Rlcy5vcHRpb25zKCkgfSk7XG4gICAgICBlbHNlIGlmICghZmlsZS5mcm9tKSBjYXJkLmJvZHkuY3JlYXRlRGl2KHsgY2xzOiAnY2hhbmdlcy1ub3RlJywgdGV4dDogZ290ID09PSBudWxsID8gJ05vdCB0ZXh0JyA6IGZpbGUua2luZCA9PT0gJ2NoYW5nZWQnID8gJ05vIGxpbmVzIGNoYW5nZWQuJyA6ICdUaGlzIGZpbGUgaXMgZW1wdHkuJyB9KTtcbiAgICB9O1xuICAgIGlmIChsaW5lcyAhPT0gdW5kZWZpbmVkKSBmaWxsKGxpbmVzKTtcbiAgICBjb25zdCB0b2dnbGUgPSBhc3luYyAob3BlbjogYm9vbGVhbik6IFByb21pc2U8dm9pZD4gPT4ge1xuICAgICAgY29uc3Qga2VlcCA9IHRoaXMua2VwdE9mKHNob3duLmNvcHkucGF0aCk7XG4gICAgICBjYXJkLnNldE9wZW4ob3Blbik7XG4gICAgICBpZiAoIW9wZW4pIHtcbiAgICAgICAga2VlcD8ub3Blbi5kZWxldGUoZmlsZS5rZXkpO1xuICAgICAgICBzaG93bi5saW5lcy5kZWxldGUoZmlsZS5rZXkpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBrZWVwPy5vcGVuLmFkZChmaWxlLmtleSk7XG4gICAgICBjYXJkLmJvZHkuZW1wdHkoKTtcbiAgICAgIHVpLmxvYWRpbmdTdGF0ZShjYXJkLmJvZHksICdSZWFkaW5nIHRoZSBsaW5lc1x1MjAyNicpO1xuICAgICAgY29uc3QgZ290ID0gYXdhaXQgcmVhZExpbmVzKHJ1bkNvbW1hbmQsIHNob3duLmNvcHksIHNob3duLmNoYW5nZXMuYmFzZSwgZmlsZSkuY2F0Y2god29yZHMpO1xuICAgICAgLy8gQ2xvc2VkLCBvciByZWFkIGFnYWluLCBtZWFud2hpbGUuXG4gICAgICBpZiAodGhpcy5zaG93biAhPT0gc2hvd24gfHwgIWtlZXA/Lm9wZW4uaGFzKGZpbGUua2V5KSkgcmV0dXJuO1xuICAgICAgLy8gVGhlIHdob2xlIHdvcmt0cmVlIHdlbnQgYXdheSB3aGlsZSBpdCB3YXMgb24gc2hvdy5cbiAgICAgIGlmICh0eXBlb2YgZ290ID09PSAnc3RyaW5nJyAmJiAhZXhpc3RzU3luYyhzaG93bi5jb3B5LnBhdGgpKSByZXR1cm4gdGhpcy5yZWFkQWdhaW4oKTtcbiAgICAgIHNob3duLmxpbmVzLnNldChmaWxlLmtleSwgZ290KTtcbiAgICAgIC8vIFRoZSBmaWxlcyB3ZXJlIGRyYXduIGFnYWluIG1lYW53aGlsZSwgd2l0aG91dCB0aGlzIG9uZSdzIGxpbmVzLlxuICAgICAgaWYgKCFjYXJkLmVsLmlzQ29ubmVjdGVkKSByZXR1cm4gdGhpcy5kcmF3KCk7XG4gICAgICBmaWxsKGdvdCk7XG4gICAgfTtcbiAgfVxufVxuIiwgIi8vIFJ1bnMgZ2l0LCBsc29mLCBmaW5kIGFuZCBkdSB3aXRob3V0IGEgc2hlbGwuIEFuIGFwcCBvcGVuZWQgZnJvbSB0aGUgRmluZGVyIGRvZXMgbm90IGluaGVyaXQgdGhlIGxvZ2luIFBBVEgsIHNvIHRoZVxuLy8gdXN1YWwgcGxhY2VzIHRoZXNlIGxpdmUgYXJlIGFkZGVkIGFmdGVyIGl0LlxuaW1wb3J0IHsgZXhlY0ZpbGUgfSBmcm9tICdjaGlsZF9wcm9jZXNzJztcblxuZXhwb3J0IGludGVyZmFjZSBSYW4ge1xuICBjb2RlOiBudW1iZXI7XG4gIHN0ZG91dDogc3RyaW5nO1xuICBzdGRlcnI6IHN0cmluZztcbn1cbmV4cG9ydCBpbnRlcmZhY2UgUnVuT3B0aW9ucyB7XG4gIC8qKiAwIGZvciBubyBsaW1pdC4gKi9cbiAgdGltZW91dD86IG51bWJlcjtcbiAgLyoqIEVuZHMgdGhlIHByb2dyYW0gZWFybHkuICovXG4gIHNpZ25hbD86IEFib3J0U2lnbmFsO1xufVxuZXhwb3J0IHR5cGUgUnVuID0gKGNtZDogc3RyaW5nLCBhcmdzOiBzdHJpbmdbXSwgY3dkOiBzdHJpbmcsIG8/OiBSdW5PcHRpb25zKSA9PiBQcm9taXNlPFJhbj47XG5cbmNvbnN0IEVYVFJBX1BBVEggPSBbJy9vcHQvaG9tZWJyZXcvYmluJywgJy91c3IvbG9jYWwvYmluJywgJy91c3IvYmluJywgJy9iaW4nLCAnL3Vzci9zYmluJ107XG5cbi8qKiBUaGUgZW52aXJvbm1lbnQgd2l0aG91dCB3aGF0IHdvdWxkIHBvaW50IGdpdCBhdCBhbm90aGVyIHJlcG9zaXRvcnkgdGhhbiB0aGUgZm9sZGVyIGl0IHJ1bnMgaW4uICovXG5mdW5jdGlvbiBnaXRFbnYoZW52OiBOb2RlSlMuUHJvY2Vzc0Vudik6IE5vZGVKUy5Qcm9jZXNzRW52IHtcbiAgY29uc3QgeyBHSVRfRElSOiBfZCwgR0lUX1dPUktfVFJFRTogX3csIEdJVF9JTkRFWF9GSUxFOiBfaSwgR0lUX0NPTU1PTl9ESVI6IF9jLCBHSVRfT0JKRUNUX0RJUkVDVE9SWTogX28sIEdJVF9OQU1FU1BBQ0U6IF9uLCBHSVRfUFJFRklYOiBfcCwgLi4ucmVzdCB9ID0gZW52O1xuICBjb25zdCBQQVRIID0gW2Vudi5QQVRILCAuLi5FWFRSQV9QQVRIXS5maWx0ZXIoQm9vbGVhbikuam9pbignOicpO1xuICByZXR1cm4geyAuLi5yZXN0LCBQQVRILCBMQ19BTEw6ICdDJywgR0lUX09QVElPTkFMX0xPQ0tTOiAnMCcsIEdJVF9URVJNSU5BTF9QUk9NUFQ6ICcwJyB9O1xufVxuXG4vKiogTmV2ZXIgcmVqZWN0czogYSBwcm9ncmFtIHRoYXQgZGlkIG5vdCBydW4sIHdhcyBjdXQgb2ZmIG9yIHdhcyBlbmRlZCBoYXMgdGhlIGNvZGUgLTEuICovXG5leHBvcnQgZnVuY3Rpb24gcnVuQ29tbWFuZChjbWQ6IHN0cmluZywgYXJnczogc3RyaW5nW10sIGN3ZDogc3RyaW5nLCBvOiBSdW5PcHRpb25zID0ge30sIGVudjogTm9kZUpTLlByb2Nlc3NFbnYgPSBwcm9jZXNzLmVudik6IFByb21pc2U8UmFuPiB7XG4gIGNvbnN0IGFsbCA9IGNtZCA9PT0gJ2dpdCcgPyBbJy1jJywgJ2NvcmUuZnNtb25pdG9yPWZhbHNlJywgJy1jJywgJ2NvcmUudW50cmFja2VkQ2FjaGU9ZmFsc2UnLCAuLi5hcmdzXSA6IGFyZ3M7XG4gIHJldHVybiBuZXcgUHJvbWlzZSgocmVzb2x2ZSkgPT4ge1xuICAgIHRyeSB7XG4gICAgICBleGVjRmlsZShjbWQsIGFsbCwgeyBjd2QsIHRpbWVvdXQ6IG8udGltZW91dCA/PyA2MF8wMDAsIHNpZ25hbDogby5zaWduYWwsIG1heEJ1ZmZlcjogMjU2ICogMTAyNCAqIDEwMjQsIGVudjogZ2l0RW52KGVudikgfSwgKGVyciwgc3Rkb3V0LCBzdGRlcnIpID0+IHtcbiAgICAgICAgY29uc3QgY29kZSA9ICFlcnIgPyAwIDogdHlwZW9mIGVyci5jb2RlID09PSAnbnVtYmVyJyA/IGVyci5jb2RlIDogLTE7XG4gICAgICAgIHJlc29sdmUoeyBjb2RlLCBzdGRvdXQ6IFN0cmluZyhzdGRvdXQgPz8gJycpLCBzdGRlcnI6IFN0cmluZyhzdGRlcnIgfHwgZXJyPy5tZXNzYWdlIHx8ICcnKSB9KTtcbiAgICAgIH0pO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIHJlc29sdmUoeyBjb2RlOiAtMSwgc3Rkb3V0OiAnJywgc3RkZXJyOiBlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSkgfSk7XG4gICAgfVxuICB9KTtcbn1cbiIsICIvLyBXaGljaCBncm91cCBhIHdvcmt0cmVlIGlzIGluLCBhbmQgdGhlIHdvcmRzIGZvciBpdC4gUHVyZTogd2hhdCB3YXMgcmVhZCBmcm9tIHRoZSBkaXNrLCB0aGUgcXVldWUgYW5kIHRoZSBvcGVuIHNlc3Npb25zXG4vLyBjb21lcyBpbiwgc28gYSB0aWNrZXQgdGhhdCBjaGFuZ2VzIG1vdmVzIGl0cyByb3cgd2l0aG91dCBsb29raW5nIGF0IHRoZSBmb2xkZXIgYWdhaW4uXG5pbXBvcnQgdHlwZSB7IFdvcmt0cmVlIH0gZnJvbSAnLi9naXQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFJlYXNvbiB7XG4gIC8qKiBBIGZldyB3b3Jkcywgb24gdGhlIHJvdydzIGJhZGdlLiAqL1xuICB0ZXh0OiBzdHJpbmc7XG4gIC8qKiBUaGUgd2hvbGUgcmVhc29uLCBvbiBob3Zlci4gKi9cbiAgZGV0YWlsOiBzdHJpbmc7XG4gIHRvbmU6ICdkZWZhdWx0JyB8ICd3YXJuaW5nJyB8ICdzdWNjZXNzJztcbn1cblxuLyoqIFdoYXQgd2FzIGZvdW5kIGluIGFuZCBhcm91bmQgb25lIHdvcmt0cmVlLiAqL1xuZXhwb3J0IGludGVyZmFjZSBGYWN0cyB7XG4gIHc6IFdvcmt0cmVlO1xuICAvKiogVGhlIGZvbGRlcidzIG5hbWUuICovXG4gIG5hbWU6IHN0cmluZztcbiAgdXNlZDogUmVhc29uIHwgbnVsbDtcbiAgLyoqIFdoYXQgcmVtb3ZpbmcgaXQgd291bGQgbG9zZSwgb3IgYSBjaGVjayB0aGF0IGZhaWxlZC4gKi9cbiAgbG9zczogUmVhc29uIHwgbnVsbDtcbiAgLyoqIFdoZW4gaXQgd2FzIGxhc3QgY29tbWl0dGVkIGluIG9yIHN3aXRjaGVkLCBvciBudWxsLiAqL1xuICBhY3RpdmU6IG51bWJlciB8IG51bGw7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgVGlja2V0IHtcbiAgaWQ6IHN0cmluZztcbiAgdGl0bGU6IHN0cmluZztcbiAgc3RhdHVzOiBzdHJpbmc7XG4gIHNlc3Npb24/OiBzdHJpbmc7XG4gIHByZXBTZXNzaW9uPzogc3RyaW5nO1xuICBsb2c/OiByZWFkb25seSBzdHJpbmdbXTtcbn1cbmV4cG9ydCB0eXBlIFRpY2tldHMgPSBSZWFkb25seU1hcDxzdHJpbmcsIHJlYWRvbmx5IFRpY2tldFtdPjtcblxuZXhwb3J0IHR5cGUgR3JvdXAgPSAnZ28nIHwgJ2xvb2snIHwgJ3VzZSc7XG5leHBvcnQgY29uc3QgR1JPVVBTOiB7IGlkOiBHcm91cDsgdGl0bGU6IHN0cmluZyB9W10gPSBbXG4gIHsgaWQ6ICdnbycsIHRpdGxlOiAnQ2FuIGdvJyB9LFxuICB7IGlkOiAnbG9vaycsIHRpdGxlOiAnTG9vayBmaXJzdCcgfSxcbiAgeyBpZDogJ3VzZScsIHRpdGxlOiAnSW4gdXNlJyB9LFxuXTtcblxuZXhwb3J0IGludGVyZmFjZSBSb3cge1xuICBmYWN0czogRmFjdHM7XG4gIGdyb3VwOiBHcm91cDtcbiAgcmVhc29uOiBSZWFzb24gfCBudWxsO1xuICB0aXRsZTogc3RyaW5nO1xuICB0aWNrZXQ/OiBUaWNrZXQ7XG4gIC8qKiBcIkdBUkRFTi0zMSBcdTAwQjcgRG9uZSBcdTAwQjcgNiBkYXlzIGFnb1wiICovXG4gIHN1Yjogc3RyaW5nO1xufVxuXG5jb25zdCBTVEFUVVM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XG4gIGJhY2tsb2c6ICdCYWNrbG9nJywgcmVhZHk6ICdSZWFkeScsIHByZXBhcmluZzogJ1ByZXBhcmluZycsICdlbmctcmVhZHknOiAnRW5naW5lZXJpbmcgUmVhZHknLCBkb2luZzogJ1dvcmtpbmcnLFxuICB0ZXN0aW5nOiAnVGVzdGluZycsIHJldmlldzogJ05lZWRzIHlvdScsIGRvbmU6ICdEb25lJywgZHJvcHBlZDogJ0Ryb3BwZWQnLFxufTtcbmV4cG9ydCBjb25zdCBpc0Nsb3NlZCA9ICh0OiBUaWNrZXQpID0+IHQuc3RhdHVzID09PSAnZG9uZScgfHwgdC5zdGF0dXMgPT09ICdkcm9wcGVkJztcblxuLyoqIFRoZSB0aWNrZXQgaWQgYSBmb2xkZXIncyBuYW1lIHN0YXJ0cyB3aXRoLCBpbiBsb3dlciBjYXNlLCBvciBudWxsLiAqL1xuZXhwb3J0IGNvbnN0IHRpY2tldElkID0gKG5hbWU6IHN0cmluZyk6IHN0cmluZyB8IG51bGwgPT4gL14oW2Etel1bYS16MC05XSotXFxkKyktLy5leGVjKG5hbWUudG9Mb3dlckNhc2UoKSk/LlsxXSA/PyBudWxsO1xuXG4vKiogVGhlIHRpY2tldHMgYSBmb2xkZXIncyBuYW1lIG1heSBtZWFuLCB0aGUgb25lIHRoYXQgY291bnRzIGZpcnN0OiB0d28gcHJvamVjdHMgY2FuIGVhY2ggaGF2ZSBhIHRpY2tldCB3aXRoIHRoZSBzYW1lIGlkLCBhbmQgdGhlIG9wZW4gb25lIGNvdW50cy4gKi9cbmV4cG9ydCBmdW5jdGlvbiB0aWNrZXRzT2YobmFtZTogc3RyaW5nLCB0aWNrZXRzOiBUaWNrZXRzIHwgbnVsbCk6IHJlYWRvbmx5IFRpY2tldFtdIHtcbiAgY29uc3QgaWQgPSB0aWNrZXRJZChuYW1lKTtcbiAgY29uc3QgZm91bmQgPSAoaWQgJiYgdGlja2V0cz8uZ2V0KGlkKSkgfHwgW107XG4gIHJldHVybiBbLi4uZm91bmRdLnNvcnQoKGEsIGIpID0+IE51bWJlcihpc0Nsb3NlZChhKSkgLSBOdW1iZXIoaXNDbG9zZWQoYikpKTtcbn1cblxuY29uc3QgU0VTU0lPTiA9IC9cXGJzZXNzaW9uIChbMC05YS1mXXs4fS1bMC05YS1mXXs0fS1bMC05YS1mXXs0fS1bMC05YS1mXXs0fS1bMC05YS1mXXsxMn0pXFxiL2dpO1xuLyoqIEV2ZXJ5IHNlc3Npb24gdGhlIHRpY2tldCBuYW1lcy4gKi9cbmZ1bmN0aW9uIHNlc3Npb25zT2YodDogVGlja2V0KTogc3RyaW5nW10ge1xuICBjb25zdCBsb2dnZWQgPSAodC5sb2cgPz8gW10pLmZsYXRNYXAoKGwpID0+IFsuLi5sLm1hdGNoQWxsKFNFU1NJT04pXS5tYXAoKG0pID0+IG1bMV0hKSk7XG4gIHJldHVybiBbLi4ubG9nZ2VkLCB0LnNlc3Npb24sIHQucHJlcFNlc3Npb25dLmZpbHRlcigoeCk6IHggaXMgc3RyaW5nID0+ICEheCk7XG59XG5cbi8qKiBgdGlja2V0c2AgYW5kIGBzZXNzaW9uc2AgYXJlIG51bGwgd2hlbiB0aGV5IGNhbm5vdCBiZSB0b2xkLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNvcnRPbmUoZmFjdHM6IEZhY3RzLCB0aWNrZXRzOiBUaWNrZXRzIHwgbnVsbCwgc2Vzc2lvbnM6IFJlYWRvbmx5U2V0PHN0cmluZz4gfCBudWxsLCBub3c6IG51bWJlcik6IFJvdyB7XG4gIGNvbnN0IGlkID0gdGlja2V0SWQoZmFjdHMubmFtZSk7XG4gIGNvbnN0IGZvdW5kID0gdGlja2V0c09mKGZhY3RzLm5hbWUsIHRpY2tldHMpO1xuICBjb25zdCB0aWNrZXQgPSBmb3VuZFswXTtcbiAgY29uc3Qgcm93ID0gKGdyb3VwOiBHcm91cCwgcmVhc29uczogUmVhc29uW10pOiBSb3cgPT4ge1xuICAgIGNvbnN0IHdoZW4gPSBncm91cCA9PT0gJ3VzZScgPyAnbm93JyA6IGZhY3RzLmFjdGl2ZSA9PT0gbnVsbCA/ICcnIDogYWdvKGZhY3RzLmFjdGl2ZSwgbm93KTtcbiAgICBjb25zdCB3aGF0ID0gdGlja2V0ID8gW3RpY2tldC5pZCwgU1RBVFVTW3RpY2tldC5zdGF0dXNdID8/IHRpY2tldC5zdGF0dXNdIDogW2lkID8gaWQudG9VcHBlckNhc2UoKSA6ICdObyB0aWNrZXQnXTtcbiAgICBjb25zdCByZWFzb24gPSByZWFzb25zWzBdID8geyAuLi5yZWFzb25zWzBdLCBkZXRhaWw6IHJlYXNvbnMubWFwKChyKSA9PiByLmRldGFpbCkuam9pbignLiAnKSB9IDogbnVsbDtcbiAgICByZXR1cm4geyBmYWN0cywgZ3JvdXAsIHJlYXNvbiwgdGl0bGU6IHRpY2tldD8udGl0bGUgfHwgZmFjdHMubmFtZSwgLi4uKHRpY2tldCA/IHsgdGlja2V0IH0gOiB7fSksIHN1YjogWy4uLndoYXQsIHdoZW5dLmZpbHRlcihCb29sZWFuKS5qb2luKCcgXHUwMEI3ICcpIH07XG4gIH07XG5cbiAgaWYgKGZhY3RzLnVzZWQpIHJldHVybiByb3coJ3VzZScsIFtmYWN0cy51c2VkXSk7XG4gIGlmIChmb3VuZC5zb21lKCh0KSA9PiBzZXNzaW9uc09mKHQpLnNvbWUoKHMpID0+IHNlc3Npb25zPy5oYXMocykpKSkgcmV0dXJuIHJvdygndXNlJywgW3sgdGV4dDogJ1Nlc3Npb24gaXMgb3BlbicsIGRldGFpbDogJ0Egc2Vzc2lvbiBvZiBpdHMgdGlja2V0IGlzIG9wZW4nLCB0b25lOiAnc3VjY2VzcycgfV0pO1xuXG4gIGNvbnN0IHJlYXNvbnM6IFJlYXNvbltdID0gZmFjdHMubG9zcyA/IFtmYWN0cy5sb3NzXSA6IFtdO1xuICBpZiAodGlja2V0ICYmICFpc0Nsb3NlZCh0aWNrZXQpKSByZWFzb25zLnB1c2goeyB0ZXh0OiAnVGlja2V0IGlzIG9wZW4nLCBkZXRhaWw6IGBJdHMgdGlja2V0LCAke3RpY2tldC5pZH0sIGlzIG5vdCBmaW5pc2hlZGAsIHRvbmU6ICdkZWZhdWx0JyB9KTtcbiAgZWxzZSBpZiAoaWQgJiYgIXRpY2tldCkgcmVhc29ucy5wdXNoKHsgdGV4dDogJ1RpY2tldCBub3QgZm91bmQnLCBkZXRhaWw6IHRpY2tldHMgPyBgVGhlIHdvcmsgcXVldWUgaGFzIG5vIHRpY2tldCAke2lkLnRvVXBwZXJDYXNlKCl9YCA6IGBUaGUgV29yayBxdWV1ZSBwbHVnaW4gaXMgb2ZmLCBzbyAke2lkLnRvVXBwZXJDYXNlKCl9IGNhbm5vdCBiZSBsb29rZWQgdXBgLCB0b25lOiAnZGVmYXVsdCcgfSk7XG4gIGVsc2UgaWYgKHRpY2tldCAmJiAhc2Vzc2lvbnMpIHJlYXNvbnMucHVzaCh7IHRleHQ6ICdDaGVjayBmYWlsZWQnLCBkZXRhaWw6ICdDYW5ub3QgdGVsbCB5ZXQgd2hldGhlciBhIHNlc3Npb24gb2YgaXRzIHRpY2tldCBpcyBvcGVuJywgdG9uZTogJ3dhcm5pbmcnIH0pO1xuICByZXR1cm4gcm93KHJlYXNvbnMubGVuZ3RoID8gJ2xvb2snIDogJ2dvJywgcmVhc29ucyk7XG59XG5cbmNvbnN0IERBWSA9IDg2XzQwMF8wMDA7XG5jb25zdCBtaWRuaWdodCA9ICh0OiBudW1iZXIpID0+IG5ldyBEYXRlKHQpLnNldEhvdXJzKDAsIDAsIDAsIDApO1xuZXhwb3J0IGZ1bmN0aW9uIGFnbyh0aGVuOiBudW1iZXIsIG5vdzogbnVtYmVyKTogc3RyaW5nIHtcbiAgY29uc3QgZGF5cyA9IE1hdGgucm91bmQoKG1pZG5pZ2h0KG5vdykgLSBtaWRuaWdodCh0aGVuKSkgLyBEQVkpO1xuICBpZiAoZGF5cyA8PSAwKSByZXR1cm4gJ3RvZGF5JztcbiAgaWYgKGRheXMgPT09IDEpIHJldHVybiAneWVzdGVyZGF5JztcbiAgaWYgKGRheXMgPCAxNCkgcmV0dXJuIGAke2RheXN9IGRheXMgYWdvYDtcbiAgaWYgKGRheXMgPCA2MSkgcmV0dXJuIGAke01hdGguZmxvb3IoZGF5cyAvIDcpfSB3ZWVrcyBhZ29gO1xuICByZXR1cm4gZGF5cyA8IDczMCA/IGAke01hdGguZmxvb3IoZGF5cyAvIDMwLjQ0KX0gbW9udGhzIGFnb2AgOiBgJHtNYXRoLmZsb29yKGRheXMgLyAzNjUuMjUpfSB5ZWFycyBhZ29gO1xufVxuXG4vKiogQXMgdGhlIEZpbmRlciBjb3VudHM6IDEgR0IgaXMgMSwwMDAgTUIuICovXG5leHBvcnQgZnVuY3Rpb24gc2l6ZVRleHQoYnl0ZXM6IG51bWJlcik6IHN0cmluZyB7XG4gIGlmIChieXRlcyA+PSA5OS45NWU5KSByZXR1cm4gYCR7TWF0aC5yb3VuZChieXRlcyAvIDFlOSl9IEdCYDtcbiAgaWYgKGJ5dGVzID49IDk5OS41ZTYpIHJldHVybiBgJHsoYnl0ZXMgLyAxZTkpLnRvRml4ZWQoMSl9IEdCYDtcbiAgcmV0dXJuIGJ5dGVzID49IDFlNiA/IGAke01hdGgucm91bmQoYnl0ZXMgLyAxZTYpfSBNQmAgOiAnPCAxIE1CJztcbn1cbiIsICIvLyBXaGF0IGNoYW5nZWQgaW4gb25lIGNvcHkgb2YgdGhlIHByb2plY3QsIHJlYWQgd2l0aCBnaXQuIE5vdGhpbmcgaGVyZSB3cml0ZXM6IG9ubHkgY29tbWFuZHMgdGhhdCByZWFkIGFyZSBydW4uXG5pbXBvcnQgeyBjb25zdGFudHMgfSBmcm9tICdmcyc7XG5pbXBvcnQgeyBsc3RhdCwgb3BlbiwgcmVhZEZpbGUsIHJlYWRsaW5rIH0gZnJvbSAnZnMvcHJvbWlzZXMnO1xuaW1wb3J0IHsgZGV2TnVsbCB9IGZyb20gJ29zJztcbmltcG9ydCB7IGpvaW4gfSBmcm9tICdwYXRoJztcbmltcG9ydCB7IGNvbW1pdE9mIH0gZnJvbSAnLi4vLi4vd29ya3RyZWVzL3NyYy9naXQnO1xuaW1wb3J0IHR5cGUgeyBSYW4sIFJ1biB9IGZyb20gJy4uLy4uL3dvcmt0cmVlcy9zcmMvcnVuJztcbmltcG9ydCB7IHBvb2wsIHR5cGUgQ29weSB9IGZyb20gJy4vY29waWVzJztcbmltcG9ydCB7IHBhcnNlRGlmZiwgc3BsaXQsIHdob2xlLCB0eXBlIExpbmUgfSBmcm9tICcuL2xpbmVzJztcblxuZXhwb3J0IHR5cGUgS2luZCA9ICduZXcnIHwgJ2NoYW5nZWQnIHwgJ2RlbGV0ZWQnIHwgJ3JlbmFtZWQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEZpbGVDaGFuZ2Uge1xuICAvKiogVGVsbHMgdGhlIHJvd3MgYXBhcnQ6IHRoZSBwYXRoLCBidXQgZm9yIGEgZmlsZSBnaXQgZm9yZ290IHRoYXQgaXMgc3RpbGwgdGhlcmUsIHdoaWNoIGhhcyB0d28gcm93cy4gKi9cbiAga2V5OiBzdHJpbmc7XG4gIHBhdGg6IHN0cmluZztcbiAgLyoqIFdoZXJlIGEgcmVuYW1lZCBmaWxlIHdhcy4gKi9cbiAgZnJvbT86IHN0cmluZztcbiAga2luZDogS2luZDtcbiAgYWRkZWQ6IG51bWJlcjtcbiAgcmVtb3ZlZDogbnVtYmVyO1xuICAvKiogV2h5IGl0cyBsaW5lcyBjYW5ub3QgYmUgc2hvd24uICovXG4gIGNsb3NlZD86ICdOb3QgdGV4dCcgfCAnQW5vdGhlciByZXBvc2l0b3J5JztcbiAgLyoqIE5vdCBpbiBnaXQgeWV0LiAqL1xuICB1bnRyYWNrZWQ/OiBib29sZWFuO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIENoYW5nZXMge1xuICAvKiogVGhlIGNvbW1pdCwgb3IgdGhlIGVtcHR5IHRyZWUsIHRoZSBmaWxlcyBhcmUgY29tcGFyZWQgd2l0aC4gKi9cbiAgYmFzZTogc3RyaW5nO1xuICBmaWxlczogRmlsZUNoYW5nZVtdO1xuICBhZGRlZDogbnVtYmVyO1xuICByZW1vdmVkOiBudW1iZXI7XG4gIC8qKiBDb21taXRzIHNpbmNlIHRoZSBjb3B5IGxlZnQgdGhlIG1haW4gYnJhbmNoOyBudWxsIHdoZW4gaXQgaXMgY29tcGFyZWQgd2l0aCBpdHMgb3duIGxhc3QgY29tbWl0LiAqL1xuICBjb21taXRzOiBudW1iZXIgfCBudWxsO1xufVxuXG4vKiogQXMgdGhlIHNlc3Npb24ncyBkZXRhaWxzIGZpbmQgaXQgKGBjb250ZXh0LWdpdC50c2AgaW4gdGhlIGhlbGVuaXRlIHJlcG9zaXRvcnkpLiAqL1xuY29uc3QgTUFJTiA9IFsnb3JpZ2luL21haW4nLCAnbWFpbicsICdvcmlnaW4vbWFzdGVyJywgJ21hc3RlciddO1xuLyoqIEEgZmlsZSB3aXRoIG1vcmUgYnl0ZXMgdGhhbiB0aGlzIGlzIG5vdCBvcGVuZWQuICovXG5jb25zdCBMQVJHRVNUID0gMjAgKiAxMDI0ICogMTAyNDtcbmV4cG9ydCBjb25zdCBUT09fTEFSR0UgPSAnVGhpcyBmaWxlIGlzIHRvbyBsYXJnZSB0byBzaG93Lic7XG4vLyBUaGUgdXNlcidzIG93biBzZXR0aW5ncyBtdXN0IG5vdCBjaGFuZ2Ugd2hhdCBjb21lcyBvdXQuXG5jb25zdCBESUZGID0gWydkaWZmJywgJy0tbm8tZXh0LWRpZmYnLCAnLS1uby10ZXh0Y29udicsICctLW5vLWNvbG9yJywgJy1NJ107XG5jb25zdCBSRVBPU0lUT1JZID0gJzE2MDAwMCc7XG5cbmZ1bmN0aW9uIHNhaWQocjogUmFuKTogc3RyaW5nIHtcbiAgaWYgKHIuY29kZSA9PT0gMCkgcmV0dXJuIHIuc3Rkb3V0O1xuICB0aHJvdyBuZXcgRXJyb3IoL21heEJ1ZmZlci8udGVzdChyLnN0ZGVycikgPyBUT09fTEFSR0UgOiByLnN0ZGVyci50cmltKCkgfHwgJ2dpdCBmYWlsZWQuJyk7XG59XG5cbi8qKiBXaGF0IHRoZSBjb3B5IGlzIGNvbXBhcmVkIHdpdGguICovXG5hc3luYyBmdW5jdGlvbiBiYXNlT2YocnVuOiBSdW4sIGNvcHk6IENvcHkpOiBQcm9taXNlPHsgYmFzZTogc3RyaW5nOyBjb21taXRzOiBudW1iZXIgfCBudWxsIH0+IHtcbiAgY29uc3QgeyBwYXRoIH0gPSBjb3B5O1xuICBjb25zdCBoZWFkID0gYXdhaXQgY29tbWl0T2YocnVuLCBwYXRoLCAnSEVBRCcpO1xuICAvLyBObyBjb21taXQgeWV0OiBldmVyeSBmaWxlIGlzIG5ldy4gV2l0aG91dCAtdyB0aGlzIG9ubHkgY29tcHV0ZXMgdGhlIGVtcHR5IHRyZWUncyBuYW1lLlxuICBpZiAoIWhlYWQpIHJldHVybiB7IGJhc2U6IHNhaWQoYXdhaXQgcnVuKCdnaXQnLCBbJ2hhc2gtb2JqZWN0JywgJy10JywgJ3RyZWUnLCBkZXZOdWxsXSwgcGF0aCkpLnRyaW0oKSwgY29tbWl0czogbnVsbCB9O1xuICBpZiAoIWNvcHkucHJvamVjdCkge1xuICAgIGZvciAoY29uc3QgbmFtZSBvZiBNQUlOKSB7XG4gICAgICBpZiAoIShhd2FpdCBjb21taXRPZihydW4sIHBhdGgsIG5hbWUpKSkgY29udGludWU7XG4gICAgICBjb25zdCBsZWZ0ID0gYXdhaXQgcnVuKCdnaXQnLCBbJ21lcmdlLWJhc2UnLCBuYW1lLCAnSEVBRCddLCBwYXRoKTtcbiAgICAgIGlmIChsZWZ0LmNvZGUgIT09IDApIGJyZWFrO1xuICAgICAgY29uc3QgYmFzZSA9IGxlZnQuc3Rkb3V0LnRyaW0oKTtcbiAgICAgIHJldHVybiB7IGJhc2UsIGNvbW1pdHM6IE51bWJlcihzYWlkKGF3YWl0IHJ1bignZ2l0JywgWydyZXYtbGlzdCcsICctLWNvdW50JywgYCR7YmFzZX0uLkhFQURgXSwgcGF0aCkpLnRyaW0oKSkgfHwgMCB9O1xuICAgIH1cbiAgfVxuICByZXR1cm4geyBiYXNlOiBoZWFkLCBjb21taXRzOiBudWxsIH07XG59XG5cbi8qKiBSZWFkcyBgZ2l0IGRpZmYgLS1yYXcgLS1udW1zdGF0IC16YDogZmlyc3QgYSBsaXN0IG9mIHdoYXQgaGFwcGVuZWQgdG8gZWFjaCBmaWxlLCB0aGVuIGl0cyBjb3VudHMuICovXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VMaXN0KG91dDogc3RyaW5nKTogRmlsZUNoYW5nZVtdIHtcbiAgY29uc3QgZmlsZXMgPSBuZXcgTWFwPHN0cmluZywgRmlsZUNoYW5nZT4oKTtcbiAgY29uc3QgZmllbGRzID0gb3V0LnNwbGl0KCdcXDAnKTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBmaWVsZHMubGVuZ3RoOyBpKyspIHtcbiAgICBjb25zdCBmaWVsZCA9IGZpZWxkc1tpXSE7XG4gICAgY29uc3QgcmF3ID0gL146KFxcZCspIChcXGQrKSBcXFMrIFxcUysgKFtBLVpdKVxcZCokLy5leGVjKGZpZWxkKTtcbiAgICBpZiAocmF3KSB7XG4gICAgICBjb25zdCBbLCB3YXMsIGlzLCBsZXR0ZXJdID0gcmF3O1xuICAgICAgY29uc3QgZnJvbSA9IGxldHRlciA9PT0gJ1InID8gZmllbGRzWysraV0gOiB1bmRlZmluZWQ7XG4gICAgICBjb25zdCBwYXRoID0gZmllbGRzWysraV0hO1xuICAgICAgLy8gQSBmaWxlIGluIGFuIHVuZmluaXNoZWQgbWVyZ2UgaXMgbGlzdGVkIHR3aWNlLCBhbmQgdGhlIG90aGVyIGVudHJ5IHNheXMgbW9yZS5cbiAgICAgIGlmIChsZXR0ZXIgPT09ICdVJyAmJiBmaWxlcy5oYXMocGF0aCkpIGNvbnRpbnVlO1xuICAgICAgY29uc3Qga2luZDogS2luZCA9IGxldHRlciA9PT0gJ0EnID8gJ25ldycgOiBsZXR0ZXIgPT09ICdEJyA/ICdkZWxldGVkJyA6IGxldHRlciA9PT0gJ1InID8gJ3JlbmFtZWQnIDogJ2NoYW5nZWQnO1xuICAgICAgZmlsZXMuc2V0KHBhdGgsIHsga2V5OiBwYXRoLCBwYXRoLCBraW5kLCBhZGRlZDogMCwgcmVtb3ZlZDogMCwgLi4uKGZyb20gPyB7IGZyb20gfSA6IHt9KSwgLi4uKHdhcyA9PT0gUkVQT1NJVE9SWSB8fCBpcyA9PT0gUkVQT1NJVE9SWSA/IHsgY2xvc2VkOiAnQW5vdGhlciByZXBvc2l0b3J5JyBhcyBjb25zdCB9IDoge30pIH0pO1xuICAgICAgY29udGludWU7XG4gICAgfVxuICAgIGNvbnN0IGNvdW50cyA9IC9eKFxcZCt8LSlcXHQoXFxkK3wtKVxcdChbXFxzXFxTXSopJC8uZXhlYyhmaWVsZCk7XG4gICAgaWYgKCFjb3VudHMpIGNvbnRpbnVlO1xuICAgIC8vIEEgcmVuYW1lZCBmaWxlIGxlYXZlcyB0aGUgcGF0aCBlbXB0eTsgaXRzIG9sZCBhbmQgbmV3IG9uZXMgZm9sbG93LlxuICAgIGlmICghY291bnRzWzNdKSBpICs9IDI7XG4gICAgY29uc3QgZmlsZSA9IGZpbGVzLmdldChjb3VudHNbM10gfHwgZmllbGRzW2ldISk7XG4gICAgaWYgKCFmaWxlKSBjb250aW51ZTtcbiAgICBpZiAoY291bnRzWzFdID09PSAnLScpIGZpbGUuY2xvc2VkID8/PSAnTm90IHRleHQnO1xuICAgIGVsc2Uge1xuICAgICAgZmlsZS5hZGRlZCA9IE1hdGgubWF4KGZpbGUuYWRkZWQsIE51bWJlcihjb3VudHNbMV0pKTtcbiAgICAgIGZpbGUucmVtb3ZlZCA9IE1hdGgubWF4KGZpbGUucmVtb3ZlZCwgTnVtYmVyKGNvdW50c1syXSkpO1xuICAgIH1cbiAgfVxuICByZXR1cm4gWy4uLmZpbGVzLnZhbHVlcygpXTtcbn1cblxuLyoqIEFzIGdpdCB0ZWxscyBhIGJpbmFyeSBmaWxlOiBhIE5VTCBuZWFyIGl0cyBzdGFydC4gKi9cbmNvbnN0IGlzQmluYXJ5ID0gKGI6IEJ1ZmZlcikgPT4gYi5zdWJhcnJheSgwLCA4MDAwKS5pbmNsdWRlcygwKTtcblxuLyoqIEhvdyBtYW55IGxpbmVzIGEgZmlsZSBoYXMsIG9yIG51bGwgd2hlbiBpdCBpcyBub3QgdGV4dC4gSXQgaXMgcmVhZCBpbiBwYXJ0cywgYXMgaXQgY2FuIGJlIG9mIGFueSBzaXplLiAqL1xuYXN5bmMgZnVuY3Rpb24gY291bnRMaW5lcyhwYXRoOiBzdHJpbmcpOiBQcm9taXNlPG51bWJlciB8IG51bGw+IHtcbiAgY29uc3QgaW5mbyA9IGF3YWl0IGxzdGF0KHBhdGgpO1xuICBpZiAoaW5mby5pc1N5bWJvbGljTGluaygpKSByZXR1cm4gMTtcbiAgaWYgKCFpbmZvLmlzRmlsZSgpKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgZmlsZSA9IGF3YWl0IG9wZW4ocGF0aCwgY29uc3RhbnRzLk9fUkRPTkxZKTtcbiAgdHJ5IHtcbiAgICBjb25zdCBwYXJ0ID0gQnVmZmVyLmFsbG9jVW5zYWZlKE1hdGgubWluKGluZm8uc2l6ZSArIDEsIDI1NiAqIDEwMjQpKTtcbiAgICBsZXQgbGluZXMgPSAwO1xuICAgIGxldCBsYXN0ID0gMTA7XG4gICAgZm9yIChsZXQgZmlyc3QgPSB0cnVlOyA7IGZpcnN0ID0gZmFsc2UpIHtcbiAgICAgIGNvbnN0IHsgYnl0ZXNSZWFkIH0gPSBhd2FpdCBmaWxlLnJlYWQocGFydCwgMCwgcGFydC5sZW5ndGgsIG51bGwpO1xuICAgICAgaWYgKCFieXRlc1JlYWQpIHJldHVybiBsYXN0ID09PSAxMCA/IGxpbmVzIDogbGluZXMgKyAxO1xuICAgICAgY29uc3QgcmVhZCA9IHBhcnQuc3ViYXJyYXkoMCwgYnl0ZXNSZWFkKTtcbiAgICAgIGlmIChmaXJzdCAmJiBpc0JpbmFyeShyZWFkKSkgcmV0dXJuIG51bGw7XG4gICAgICBmb3IgKGxldCBhdCA9IHJlYWQuaW5kZXhPZigxMCk7IGF0ID49IDA7IGF0ID0gcmVhZC5pbmRleE9mKDEwLCBhdCArIDEpKSBsaW5lcysrO1xuICAgICAgbGFzdCA9IHJlYWRbYnl0ZXNSZWFkIC0gMV0hO1xuICAgIH1cbiAgfSBmaW5hbGx5IHtcbiAgICBhd2FpdCBmaWxlLmNsb3NlKCk7XG4gIH1cbn1cblxuLyoqIFRoZSBuZXcgZmlsZXMgZ2l0IGRvZXMgbm90IHRyYWNrIGFuZCBkb2VzIG5vdCBpZ25vcmUuICovXG5hc3luYyBmdW5jdGlvbiB1bnRyYWNrZWQocnVuOiBSdW4sIGNvcHk6IENvcHksIG90aGVyczogUmVhZG9ubHlTZXQ8c3RyaW5nPik6IFByb21pc2U8RmlsZUNoYW5nZVtdPiB7XG4gIGNvbnN0IG91dCA9IHNhaWQoYXdhaXQgcnVuKCdnaXQnLCBbJ2xzLWZpbGVzJywgJy0tb3RoZXJzJywgJy0tZXhjbHVkZS1zdGFuZGFyZCcsICcteiddLCBjb3B5LnBhdGgpKTtcbiAgY29uc3QgcGF0aHMgPSBvdXQuc3BsaXQoJ1xcMCcpLmZpbHRlcihCb29sZWFuKTtcbiAgY29uc3QgZmlsZXMgPSBhd2FpdCBwb29sKHBhdGhzLCAxNiwgYXN5bmMgKHBhdGgpOiBQcm9taXNlPEZpbGVDaGFuZ2UgfCBudWxsPiA9PiB7XG4gICAgY29uc3QgZmlsZTogRmlsZUNoYW5nZSA9IHsga2V5OiBwYXRoLCBwYXRoLCBraW5kOiAnbmV3JywgYWRkZWQ6IDAsIHJlbW92ZWQ6IDAsIHVudHJhY2tlZDogdHJ1ZSB9O1xuICAgIC8vIEdpdCBsaXN0cyBhIHJlcG9zaXRvcnkgaW5zaWRlIHRoaXMgb25lIGFzIGEgZm9sZGVyLCBhbHNvIGEgd29ya3RyZWUgb2YgdGhpcyBvbmUuXG4gICAgaWYgKHBhdGguZW5kc1dpdGgoJy8nKSkgcmV0dXJuIG90aGVycy5oYXMoam9pbihjb3B5LnBhdGgsIHBhdGgpLnJlcGxhY2UoL1tcXFxcL10kLywgJycpKSA/IG51bGwgOiB7IC4uLmZpbGUsIHBhdGg6IHBhdGguc2xpY2UoMCwgLTEpLCBjbG9zZWQ6ICdBbm90aGVyIHJlcG9zaXRvcnknIH07XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGxpbmVzID0gYXdhaXQgY291bnRMaW5lcyhqb2luKGNvcHkucGF0aCwgcGF0aCkpO1xuICAgICAgcmV0dXJuIGxpbmVzID09PSBudWxsID8geyAuLi5maWxlLCBjbG9zZWQ6ICdOb3QgdGV4dCcgfSA6IHsgLi4uZmlsZSwgYWRkZWQ6IGxpbmVzIH07XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgLy8gR29uZSBzaW5jZSBnaXQgbGlzdGVkIGl0LlxuICAgICAgcmV0dXJuIChlIGFzIE5vZGVKUy5FcnJub0V4Y2VwdGlvbikuY29kZSA9PT0gJ0VOT0VOVCcgPyBudWxsIDogZmlsZTtcbiAgICB9XG4gIH0pO1xuICByZXR1cm4gZmlsZXMuZmlsdGVyKChmKSA9PiBmICE9PSBudWxsKTtcbn1cblxuLyoqIEV2ZXJ5IGZpbGUgdGhhdCBjaGFuZ2VkIGluIGBjb3B5YCwgYnkgcGF0aC4gYGNvcGllc2AgYXJlIGFsbCBjb3BpZXMsIHdoaWNoIGFyZSBub3QgZmlsZXMgb2Ygb25lIGFub3RoZXIuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVhZENoYW5nZXMocnVuOiBSdW4sIGNvcHk6IENvcHksIGNvcGllczogcmVhZG9ubHkgQ29weVtdKTogUHJvbWlzZTxDaGFuZ2VzPiB7XG4gIGNvbnN0IHsgYmFzZSwgY29tbWl0cyB9ID0gYXdhaXQgYmFzZU9mKHJ1biwgY29weSk7XG4gIGNvbnN0IFtsaXN0ZWQsIGZyZXNoXSA9IGF3YWl0IFByb21pc2UuYWxsKFtcbiAgICBydW4oJ2dpdCcsIFsuLi5ESUZGLCAnLS1yYXcnLCAnLS1udW1zdGF0JywgJy16JywgYmFzZSwgJy0tJ10sIGNvcHkucGF0aCkudGhlbigocikgPT4gcGFyc2VMaXN0KHNhaWQocikpKSxcbiAgICB1bnRyYWNrZWQocnVuLCBjb3B5LCBuZXcgU2V0KGNvcGllcy5tYXAoKGMpID0+IGMucGF0aCkpKSxcbiAgXSk7XG4gIGNvbnN0IGtub3duID0gbmV3IFNldChsaXN0ZWQubWFwKChmKSA9PiBmLmtleSkpO1xuICAvLyBPbmUgZ2l0IHdhcyB0b2xkIHRvIGZvcmdldCBpcyBkZWxldGVkIHRoZXJlIGFuZCBuZXcgaGVyZS5cbiAgY29uc3QgZmlsZXMgPSBbLi4ubGlzdGVkLCAuLi5mcmVzaC5tYXAoKGYpID0+IChrbm93bi5oYXMoZi5rZXkpID8geyAuLi5mLCBrZXk6IGAke2Yua2V5fVxcMG5ld2AgfSA6IGYpKV0uc29ydCgoYSwgYikgPT4gKGEua2V5IDwgYi5rZXkgPyAtMSA6IDEpKTtcbiAgY29uc3Qgc3VtID0gKG9mOiAnYWRkZWQnIHwgJ3JlbW92ZWQnKSA9PiBmaWxlcy5yZWR1Y2UoKG4sIGYpID0+IG4gKyBmW29mXSwgMCk7XG4gIHJldHVybiB7IGJhc2UsIGZpbGVzLCBjb21taXRzLCBhZGRlZDogc3VtKCdhZGRlZCcpLCByZW1vdmVkOiBzdW0oJ3JlbW92ZWQnKSB9O1xufVxuXG4vKiogQSBmaWxlIGFzIGl0IGlzIG9uIGRpc2s7IGEgbGluayBpcyB0aGUgcGF0aCBpdCBsZWFkcyB0bywgYXMgZ2l0IGtlZXBzIGl0LiAqL1xuYXN5bmMgZnVuY3Rpb24gb25EaXNrKHBhdGg6IHN0cmluZyk6IFByb21pc2U8QnVmZmVyPiB7XG4gIGNvbnN0IGluZm8gPSBhd2FpdCBsc3RhdChwYXRoKTtcbiAgaWYgKGluZm8uaXNTeW1ib2xpY0xpbmsoKSkgcmV0dXJuIEJ1ZmZlci5mcm9tKGF3YWl0IHJlYWRsaW5rKHBhdGgpKTtcbiAgaWYgKGluZm8uc2l6ZSA+IExBUkdFU1QpIHRocm93IG5ldyBFcnJvcihUT09fTEFSR0UpO1xuICByZXR1cm4gcmVhZEZpbGUocGF0aCk7XG59XG5cbi8qKiBUaGUgbGluZXMgb2Ygb25lIGZpbGUsIG9yIG51bGwgd2hlbiBpdCB0dXJucyBvdXQgbm90IHRvIGJlIHRleHQuIFJlamVjdHMgd2l0aCB3b3JkcyBmb3IgdGhlIHVzZXIuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVhZExpbmVzKHJ1bjogUnVuLCBjb3B5OiBDb3B5LCBiYXNlOiBzdHJpbmcsIGZpbGU6IEZpbGVDaGFuZ2UpOiBQcm9taXNlPExpbmVbXSB8IG51bGw+IHtcbiAgY29uc3QgYmVmb3JlID0gYCR7YmFzZX06JHtmaWxlLmZyb20gPz8gZmlsZS5wYXRofWA7XG4gIGlmIChmaWxlLmtpbmQgPT09ICdkZWxldGVkJykge1xuICAgIGNvbnN0IHRleHQgPSBzYWlkKGF3YWl0IHJ1bignZ2l0JywgWydjYXQtZmlsZScsICdibG9iJywgYmVmb3JlXSwgY29weS5wYXRoKSk7XG4gICAgcmV0dXJuIHRleHQuc2xpY2UoMCwgODAwMCkuaW5jbHVkZXMoJ1xcMCcpID8gbnVsbCA6IHdob2xlKHRleHQsICdyZW1vdmVkJyk7XG4gIH1cbiAgY29uc3Qgbm93ID0gYXdhaXQgb25EaXNrKGpvaW4oY29weS5wYXRoLCBmaWxlLnBhdGgpKS5jYXRjaCgoZTogTm9kZUpTLkVycm5vRXhjZXB0aW9uKSA9PiB7XG4gICAgdGhyb3cgZS5jb2RlID09PSAnRU5PRU5UJyA/IG5ldyBFcnJvcignVGhpcyBmaWxlIGlzIG5vIGxvbmdlciB0aGVyZS4nKSA6IGU7XG4gIH0pO1xuICBpZiAoaXNCaW5hcnkobm93KSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IHRleHQgPSBub3cudG9TdHJpbmcoJ3V0ZjgnKTtcbiAgaWYgKGZpbGUua2luZCA9PT0gJ25ldycpIHJldHVybiB3aG9sZSh0ZXh0LCAnYWRkZWQnKTtcbiAgLy8gT25lIGJsb2IgYWdhaW5zdCBvbmUgZmlsZTogYSBwYXRoIGFsb25lIGNvdWxkIGFsc28gbWF0Y2ggdGhlIGZpbGVzIG9mIGEgZm9sZGVyIHdpdGggdGhhdCBuYW1lLlxuICBjb25zdCBvdXQgPSBzYWlkKGF3YWl0IHJ1bignZ2l0JywgWyctLWxpdGVyYWwtcGF0aHNwZWNzJywgLi4uRElGRiwgJy1VMycsIGJlZm9yZSwgJy0tJywgZmlsZS5wYXRoXSwgY29weS5wYXRoKSk7XG4gIHJldHVybiBwYXJzZURpZmYob3V0LCBzcGxpdCh0ZXh0KS5sZW5ndGgpO1xufVxuIiwgIi8vIFRoZSBsaXR0bGUgb2YgZ2l0IHRoYXQgdGhlIGxpc3Qgb2Ygd29ya3RyZWVzIHJlYWRzLlxuaW1wb3J0IHsgc3RhdFN5bmMgfSBmcm9tICdmcyc7XG5pbXBvcnQgeyBqb2luIH0gZnJvbSAncGF0aCc7XG5pbXBvcnQgdHlwZSB7IFJ1biB9IGZyb20gJy4vcnVuJztcblxuZXhwb3J0IGludGVyZmFjZSBXb3JrdHJlZSB7XG4gIHBhdGg6IHN0cmluZztcbiAgaGVhZDogc3RyaW5nO1xuICBicmFuY2g/OiBzdHJpbmc7XG4gIC8qKiBUaGUgbG9jaydzIHJlYXNvbiwgJycgd2l0aG91dCBvbmU7IGFic2VudCB3aGVuIHVubG9ja2VkLiAqL1xuICBsb2NrZWQ/OiBzdHJpbmc7XG4gIC8qKiBHaXQgbm8gbG9uZ2VyIGZpbmRzIGl0cyBmb2xkZXIuICovXG4gIGdvbmU/OiBib29sZWFuO1xufVxuXG5leHBvcnQgdHlwZSBMaXN0ZWQgPSB7IGxpc3Q6IFdvcmt0cmVlW10gfSB8IHsgbm9HaXQ6IHRydWUgfSB8IHsgZXJyb3I6IHN0cmluZyB9O1xuXG4vKiogVGhlIHdvcmt0cmVlcyBvZiB0aGUgcmVwb3NpdG9yeSBgZGlyYCBpcyBpbiwgdGhlIG1haW4gb25lIGZpcnN0LiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxpc3RXb3JrdHJlZXMocnVuOiBSdW4sIGRpcjogc3RyaW5nKTogUHJvbWlzZTxMaXN0ZWQ+IHtcbiAgY29uc3QgciA9IGF3YWl0IHJ1bignZ2l0JywgWyd3b3JrdHJlZScsICdsaXN0JywgJy0tcG9yY2VsYWluJywgJy16J10sIGRpcik7XG4gIGlmIChyLmNvZGUgIT09IDApIHtcbiAgICBpZiAoL25vdCBhIGdpdCByZXBvc2l0b3J5L2kudGVzdChyLnN0ZGVycikpIHJldHVybiB7IG5vR2l0OiB0cnVlIH07XG4gICAgcmV0dXJuIHsgZXJyb3I6IC9FTk9FTlQvLnRlc3Qoci5zdGRlcnIpID8gJ1wiZ2l0XCIgd2FzIG5vdCBmb3VuZC4gSW5zdGFsbCBnaXQuJyA6IHIuc3RkZXJyLnRyaW0oKSB8fCAnZ2l0IGZhaWxlZC4nIH07XG4gIH1cbiAgY29uc3Qgb3V0OiBXb3JrdHJlZVtdID0gW107XG4gIGZvciAoY29uc3QgZmllbGQgb2Ygci5zdGRvdXQuc3BsaXQoJ1xcMCcpKSB7XG4gICAgY29uc3QgYXQgPSBmaWVsZC5pbmRleE9mKCcgJyk7XG4gICAgY29uc3QgW2tleSwgdmFsdWVdID0gYXQgPCAwID8gW2ZpZWxkLCAnJ10gOiBbZmllbGQuc2xpY2UoMCwgYXQpLCBmaWVsZC5zbGljZShhdCArIDEpXTtcbiAgICBpZiAoa2V5ID09PSAnd29ya3RyZWUnKSBvdXQucHVzaCh7IHBhdGg6IHZhbHVlLCBoZWFkOiAnJyB9KTtcbiAgICBjb25zdCB3ID0gb3V0W291dC5sZW5ndGggLSAxXTtcbiAgICBpZiAoIXcpIGNvbnRpbnVlO1xuICAgIGlmIChrZXkgPT09ICdIRUFEJykgdy5oZWFkID0gdmFsdWU7XG4gICAgaWYgKGtleSA9PT0gJ2JyYW5jaCcpIHcuYnJhbmNoID0gdmFsdWUucmVwbGFjZSgvXnJlZnNcXC9oZWFkc1xcLy8sICcnKTtcbiAgICBpZiAoa2V5ID09PSAnbG9ja2VkJykgdy5sb2NrZWQgPSB2YWx1ZTtcbiAgICBpZiAoa2V5ID09PSAncHJ1bmFibGUnKSB3LmdvbmUgPSB0cnVlO1xuICB9XG4gIHJldHVybiB7IGxpc3Q6IG91dCB9O1xufVxuXG4vKiogVGhlIGNvbW1pdCBgcmVmYCBuYW1lcywgb3IgbnVsbC4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBjb21taXRPZihydW46IFJ1biwgZGlyOiBzdHJpbmcsIHJlZjogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmcgfCBudWxsPiB7XG4gIGNvbnN0IHIgPSBhd2FpdCBydW4oJ2dpdCcsIFsncmV2LXBhcnNlJywgJy1xJywgJy0tdmVyaWZ5JywgYCR7cmVmfV57Y29tbWl0fWBdLCBkaXIpO1xuICByZXR1cm4gci5jb2RlID09PSAwID8gci5zdGRvdXQudHJpbSgpIDogbnVsbDtcbn1cblxuLyoqIFdoZXRoZXIgYGNvbW1pdGAgaXMgYG9mYCBvciBvbmUgb2YgaXRzIGFuY2VzdG9yczsgZmFsc2UgdG9vIHdoZW4gZ2l0IGNhbm5vdCBzYXkuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gaXNBbmNlc3RvcihydW46IFJ1biwgZGlyOiBzdHJpbmcsIGNvbW1pdDogc3RyaW5nLCBvZjogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPiB7XG4gIHJldHVybiAoYXdhaXQgcnVuKCdnaXQnLCBbJ21lcmdlLWJhc2UnLCAnLS1pcy1hbmNlc3RvcicsIGNvbW1pdCwgb2ZdLCBkaXIpKS5jb2RlID09PSAwO1xufVxuXG4vKiogVGhlIGZvbGRlciBnaXQga2VlcHMgZm9yIHRoZSBjaGVja291dCBhdCBgZGlyYDogaXRzIEhFQUQsIGluZGV4IGFuZCwgZm9yIGEgd29ya3RyZWUsIGl0cyBzdWJtb2R1bGVzJyByZXBvc2l0b3JpZXMuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZ2l0RGlyKHJ1bjogUnVuLCBkaXI6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nIHwgbnVsbD4ge1xuICBjb25zdCByID0gYXdhaXQgcnVuKCdnaXQnLCBbJ3Jldi1wYXJzZScsICctLWFic29sdXRlLWdpdC1kaXInXSwgZGlyKTtcbiAgcmV0dXJuIHIuY29kZSA9PT0gMCA/IHIuc3Rkb3V0LnJlcGxhY2UoL1xcbiQvLCAnJykgOiBudWxsO1xufVxuXG4vKiogV2hlbiBpdCB3YXMgbGFzdCBjb21taXR0ZWQgaW4gb3Igc3dpdGNoZWQ6IGdpdCB3cml0ZXMgaXRzIGxvZyB0aGVuLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxhc3RBY3RpdmUocnVuOiBSdW4sIHBhdGg6IHN0cmluZyk6IFByb21pc2U8bnVtYmVyIHwgbnVsbD4ge1xuICBjb25zdCBkaXIgPSBhd2FpdCBnaXREaXIocnVuLCBwYXRoKTtcbiAgZm9yIChjb25zdCBmaWxlIG9mIGRpciA/IFsnbG9ncy9IRUFEJywgJ0hFQUQnXSA6IFtdKSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBzdGF0U3luYyhqb2luKGRpciEsIGZpbGUpKS5tdGltZU1zO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gVGhlIG5leHQgb25lLlxuICAgIH1cbiAgfVxuICByZXR1cm4gbnVsbDtcbn1cbiIsICIvLyBUaGUgY29waWVzIG9mIHRoZSBwcm9qZWN0IHdob3NlIGNoYW5nZXMgY2FuIGJlIHNob3duOiBpdHMgd29ya3RyZWVzIGFuZCB0aGUgcHJvamVjdCBpdHNlbGYuXG5pbXBvcnQgeyBleGlzdHNTeW5jIH0gZnJvbSAnZnMnO1xuaW1wb3J0IHsgYmFzZW5hbWUgfSBmcm9tICdwYXRoJztcbmltcG9ydCB7IGxhc3RBY3RpdmUsIGxpc3RXb3JrdHJlZXMgfSBmcm9tICcuLi8uLi93b3JrdHJlZXMvc3JjL2dpdCc7XG5pbXBvcnQgdHlwZSB7IFJ1biB9IGZyb20gJy4uLy4uL3dvcmt0cmVlcy9zcmMvcnVuJztcbmltcG9ydCB7IHRpY2tldHNPZiwgdHlwZSBUaWNrZXRzIH0gZnJvbSAnLi4vLi4vd29ya3RyZWVzL3NyYy9zb3J0JztcblxuZXhwb3J0IGludGVyZmFjZSBDb3B5IHtcbiAgcGF0aDogc3RyaW5nO1xuICAvKiogVGhlIGZvbGRlcidzIG5hbWUuICovXG4gIG5hbWU6IHN0cmluZztcbiAgLyoqIFRoZSBwcm9qZWN0IGl0c2VsZiwgbm90IGEgd29ya3RyZWUgb2YgaXQuICovXG4gIHByb2plY3Q6IGJvb2xlYW47XG59XG5leHBvcnQgdHlwZSBDb3BpZXMgPSB7IGxpc3Q6IENvcHlbXSB9IHwgeyBub0dpdDogdHJ1ZSB9IHwgeyBlcnJvcjogc3RyaW5nIH07XG5cbi8qKiBSdW5zIGBqb2JgIG9uIGVhY2ggb2YgYGl0ZW1zYCwgYHdpZHRoYCBhdCBvbmNlLCBhbmQgZ2l2ZXMgdGhlIHJlc3VsdHMgaW4gdGhlIGl0ZW1zJyBvcmRlci4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBwb29sPFQsIFI+KGl0ZW1zOiByZWFkb25seSBUW10sIHdpZHRoOiBudW1iZXIsIGpvYjogKGl0ZW06IFQpID0+IFByb21pc2U8Uj4pOiBQcm9taXNlPFJbXT4ge1xuICBjb25zdCBvdXQ6IFJbXSA9IG5ldyBBcnJheShpdGVtcy5sZW5ndGgpO1xuICBsZXQgbmV4dCA9IDA7XG4gIGNvbnN0IHdvcmtlciA9IGFzeW5jICgpID0+IHtcbiAgICBmb3IgKGxldCBpID0gbmV4dCsrOyBpIDwgaXRlbXMubGVuZ3RoOyBpID0gbmV4dCsrKSBvdXRbaV0gPSBhd2FpdCBqb2IoaXRlbXNbaV0hKTtcbiAgfTtcbiAgYXdhaXQgUHJvbWlzZS5hbGwoQXJyYXkuZnJvbSh7IGxlbmd0aDogTWF0aC5taW4od2lkdGgsIGl0ZW1zLmxlbmd0aCkgfSwgd29ya2VyKSk7XG4gIHJldHVybiBvdXQ7XG59XG5cbi8qKiBFdmVyeSBjb3B5IG9mIHRoZSByZXBvc2l0b3J5IGByb290YCBpcyBpbjogdGhlIHdvcmt0cmVlcywgbmV3ZXN0IHdvcmsgZmlyc3QsIHRoZW4gdGhlIHByb2plY3QuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbGlzdENvcGllcyhydW46IFJ1biwgcm9vdDogc3RyaW5nKTogUHJvbWlzZTxDb3BpZXM+IHtcbiAgY29uc3QgbGlzdGVkID0gYXdhaXQgbGlzdFdvcmt0cmVlcyhydW4sIHJvb3QpO1xuICBpZiAoISgnbGlzdCcgaW4gbGlzdGVkKSkgcmV0dXJuIGxpc3RlZDtcbiAgY29uc3QgW21haW4sIC4uLnJlc3RdID0gbGlzdGVkLmxpc3Q7XG4gIGNvbnN0IHRoZXJlID0gcmVzdC5maWx0ZXIoKHcpID0+ICF3LmdvbmUgJiYgZXhpc3RzU3luYyh3LnBhdGgpKTtcbiAgY29uc3QgZGF0ZWQgPSBhd2FpdCBwb29sKHRoZXJlLCA4LCBhc3luYyAodykgPT4gKHsgdywgYXQ6IChhd2FpdCBsYXN0QWN0aXZlKHJ1biwgdy5wYXRoKSkgPz8gMCB9KSk7XG4gIGRhdGVkLnNvcnQoKGEsIGIpID0+IGIuYXQgLSBhLmF0IHx8IGEudy5wYXRoLmxvY2FsZUNvbXBhcmUoYi53LnBhdGgpKTtcbiAgY29uc3QgY29weSA9IChwYXRoOiBzdHJpbmcsIHByb2plY3Q6IGJvb2xlYW4pOiBDb3B5ID0+ICh7IHBhdGgsIG5hbWU6IGJhc2VuYW1lKHBhdGgpLCBwcm9qZWN0IH0pO1xuICAvLyBBIGJhcmUgcmVwb3NpdG9yeSBoYXMgbm8gZmlsZXMgb2YgaXRzIG93biwgYW5kIGdpdCBuYW1lcyBubyBjb21taXQgZm9yIGl0LlxuICByZXR1cm4geyBsaXN0OiBbLi4uZGF0ZWQubWFwKCh7IHcgfSkgPT4gY29weSh3LnBhdGgsIGZhbHNlKSksIC4uLihtYWluPy5oZWFkID8gW2NvcHkobWFpbi5wYXRoLCB0cnVlKV0gOiBbXSldIH07XG59XG5cbi8qKiBUaGUgd29yZHMgZm9yIGVhY2ggY29weSwgYnkgcGF0aC4gVHdvIGZvbGRlcnMgb2Ygb25lIHRpY2tldCBhcmUgdG9sZCBhcGFydCBieSB0aGVpciBuYW1lcy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBsYWJlbHMoY29waWVzOiByZWFkb25seSBDb3B5W10sIHRpY2tldHM6IFRpY2tldHMgfCBudWxsKTogTWFwPHN0cmluZywgc3RyaW5nPiB7XG4gIGNvbnN0IHBsYWluID0gY29waWVzLm1hcCgoYykgPT4ge1xuICAgIGlmIChjLnByb2plY3QpIHJldHVybiAnVGhpcyBwcm9qZWN0OiBub3QgY29tbWl0dGVkJztcbiAgICBjb25zdCB0aWNrZXQgPSB0aWNrZXRzT2YoYy5uYW1lLCB0aWNrZXRzKVswXTtcbiAgICByZXR1cm4gdGlja2V0Py50aXRsZSA/IGAke3RpY2tldC5pZH06ICR7dGlja2V0LnRpdGxlfWAgOiBjLm5hbWU7XG4gIH0pO1xuICByZXR1cm4gbmV3IE1hcChjb3BpZXMubWFwKChjLCBpKSA9PiBbYy5wYXRoLCBwbGFpbi5pbmRleE9mKHBsYWluW2ldISkgIT09IHBsYWluLmxhc3RJbmRleE9mKHBsYWluW2ldISkgPyBgJHtwbGFpbltpXX0gKCR7Yy5uYW1lfSlgIDogcGxhaW5baV0hXSkpO1xufVxuIiwgIi8vIFR1cm5zIHdoYXQgZ2l0IHNheXMgYWJvdXQgb25lIGZpbGUgaW50byB0aGUgbGluZXMgdWkuZGlmZiBkcmF3cy4gUHVyZS5cbmltcG9ydCB0eXBlIHsgRGlmZkxpbmUsIERpZmZMaW5lS2luZCB9IGZyb20gJ2hlbGVuaXRlJztcblxuLyoqIEEgbGluZSB3aXRoIGl0cyBudW1iZXI6IGluIHRoZSBmaWxlIGFzIGl0IGlzIG5vdywgb3IgZm9yIGEgcmVtb3ZlZCBsaW5lIGluIHRoZSBmaWxlIGFzIGl0IHdhcy4gKi9cbmV4cG9ydCB0eXBlIExpbmUgPSB7IGtpbmQ6IERpZmZMaW5lS2luZDsgdGV4dDogc3RyaW5nOyBuOiBudW1iZXIgfSB8IEV4dHJhY3Q8RGlmZkxpbmUsIHsga2luZDogJ2dhcCcgfT47XG5cbi8qKiBBIGxvbmdlciBsaW5lLCBzdWNoIGFzIG9uZSBvZiBhIG1pbmlmaWVkIGZpbGUsIGlzIGN1dDogZHJhd2luZyBpdCB3aG9sZSB3b3VsZCBob2xkIHVwIHRoZSB3aW5kb3cuICovXG5jb25zdCBMT05HRVNUID0gMjAwMDtcblxuZnVuY3Rpb24gY2xlYW4odGV4dDogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3QgbGluZSA9IHRleHQuZW5kc1dpdGgoJ1xccicpID8gdGV4dC5zbGljZSgwLCAtMSkgOiB0ZXh0O1xuICByZXR1cm4gbGluZS5sZW5ndGggPiBMT05HRVNUID8gYCR7bGluZS5zbGljZSgwLCBMT05HRVNUKX1cdTIwMjYgKCR7KGxpbmUubGVuZ3RoIC0gTE9OR0VTVCkudG9Mb2NhbGVTdHJpbmcoJ2VuJyl9IG1vcmUgY2hhcmFjdGVycylgIDogbGluZTtcbn1cblxuLyoqIFRoZSBsaW5lcyBvZiBhIHRleHQ7IGEgbGluZSBlbmQgYXQgaXRzIGVuZCBzdGFydHMgbm8gbGluZSBvZiBpdHMgb3duLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNwbGl0KHRleHQ6IHN0cmluZyk6IHN0cmluZ1tdIHtcbiAgaWYgKCF0ZXh0KSByZXR1cm4gW107XG4gIGNvbnN0IGxpbmVzID0gdGV4dC5zcGxpdCgnXFxuJyk7XG4gIGlmIChsaW5lc1tsaW5lcy5sZW5ndGggLSAxXSA9PT0gJycpIGxpbmVzLnBvcCgpO1xuICByZXR1cm4gbGluZXM7XG59XG5cbi8qKiBFdmVyeSBsaW5lIG9mIGEgbmV3IG9yIGEgZGVsZXRlZCBmaWxlLiAqL1xuZXhwb3J0IGNvbnN0IHdob2xlID0gKHRleHQ6IHN0cmluZywga2luZDogJ2FkZGVkJyB8ICdyZW1vdmVkJyk6IExpbmVbXSA9PiBzcGxpdCh0ZXh0KS5tYXAoKGwsIGkpID0+ICh7IGtpbmQsIHRleHQ6IGNsZWFuKGwpLCBuOiBpICsgMSB9KSk7XG5cbmNvbnN0IEhVTksgPSAvXkBAIC0oXFxkKykoPzosKFxcZCspKT8gXFwrKFxcZCspKD86LChcXGQrKSk/IEBALztcblxuLyoqXG4gKiBUaGUgbGluZXMgb2YgYGdpdCBkaWZmYCBmb3Igb25lIGZpbGUsIHdpdGggYSBnYXAgd2hlcmUgbGluZXMgYXJlIGxlZnQgb3V0LiBgdG90YWxgIGlzIGhvdyBtYW55IGxpbmVzIHRoZSBmaWxlIGhhcyBub3csXG4gKiBmb3IgdGhlIGdhcCBhdCB0aGUgZW5kLiBOdWxsIHdoZW4gZ2l0IGNhbGxzIHRoZSBmaWxlIGJpbmFyeS5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlRGlmZihvdXQ6IHN0cmluZywgdG90YWw6IG51bWJlcik6IExpbmVbXSB8IG51bGwge1xuICBjb25zdCBsaW5lczogTGluZVtdID0gW107XG4gIGNvbnN0IGdhcCA9IChjb3VudDogbnVtYmVyKSA9PiB7XG4gICAgaWYgKGNvdW50ID4gMCkgbGluZXMucHVzaCh7IGtpbmQ6ICdnYXAnLCBjb3VudCB9KTtcbiAgfTtcbiAgLyoqIFRoZSBmaXJzdCBsaW5lIG9mIHRoZSBmaWxlIGFzIGl0IGlzIG5vdyB0aGF0IGlzIG5vdCBhY2NvdW50ZWQgZm9yIHlldC4gKi9cbiAgbGV0IG5leHQgPSAxO1xuICAvLyBXaGF0IHRoZSBodW5rIHN0aWxsIGhvbGRzLiBDb3VudGluZyB0ZWxscyBhIHJlbW92ZWQgXCItLSB4XCIgZnJvbSB0aGUgaGVhZCBvZiBhIGZpbGUuXG4gIGxldCBiZWZvcmUgPSAwO1xuICBsZXQgYWZ0ZXIgPSAwO1xuICAvLyBUaGUgbnVtYmVyIG9mIHRoZSBodW5rJ3MgbmV4dCBsaW5lIGluIHRoZSBmaWxlIGFzIGl0IHdhcyBhbmQgYXMgaXQgaXMuXG4gIGxldCB3YXMgPSAwO1xuICBsZXQgaXMgPSAwO1xuICBsZXQgaHVua3MgPSAwO1xuICBmb3IgKGNvbnN0IGxpbmUgb2Ygb3V0LnNwbGl0KCdcXG4nKSkge1xuICAgIGlmIChiZWZvcmUgPiAwIHx8IGFmdGVyID4gMCkge1xuICAgICAgY29uc3Qgc2lnbiA9IGxpbmVbMF07XG4gICAgICBpZiAoc2lnbiA9PT0gJ1xcXFwnKSBjb250aW51ZTtcbiAgICAgIGlmIChzaWduID09PSAnKycpIGFmdGVyLS07XG4gICAgICBlbHNlIGlmIChzaWduID09PSAnLScpIGJlZm9yZS0tO1xuICAgICAgZWxzZSB7XG4gICAgICAgIGJlZm9yZS0tO1xuICAgICAgICBhZnRlci0tO1xuICAgICAgfVxuICAgICAgY29uc3QgdGV4dCA9IGNsZWFuKGxpbmUuc2xpY2UoMSkpO1xuICAgICAgaWYgKHNpZ24gPT09ICctJykgbGluZXMucHVzaCh7IGtpbmQ6ICdyZW1vdmVkJywgdGV4dCwgbjogd2FzKysgfSk7XG4gICAgICBlbHNlIHtcbiAgICAgICAgbGluZXMucHVzaCh7IGtpbmQ6IHNpZ24gPT09ICcrJyA/ICdhZGRlZCcgOiAnc2FtZScsIHRleHQsIG46IGlzKysgfSk7XG4gICAgICAgIGlmIChzaWduICE9PSAnKycpIHdhcysrO1xuICAgICAgfVxuICAgICAgY29udGludWU7XG4gICAgfVxuICAgIGNvbnN0IGF0ID0gSFVOSy5leGVjKGxpbmUpO1xuICAgIGlmICghYXQpIHtcbiAgICAgIGlmICgvXkJpbmFyeSBmaWxlcyAuKiBkaWZmZXJcXHI/JC8udGVzdChsaW5lKSkgcmV0dXJuIG51bGw7XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgYmVmb3JlID0gTnVtYmVyKGF0WzJdID8/IDEpO1xuICAgIGFmdGVyID0gTnVtYmVyKGF0WzRdID8/IDEpO1xuICAgIHdhcyA9IE51bWJlcihhdFsxXSk7XG4gICAgaXMgPSBOdW1iZXIoYXRbM10pO1xuICAgIC8vIEEgaHVuayB0aGF0IGxlYXZlcyBubyBsaW5lIG5hbWVzIHRoZSBsaW5lIGJlZm9yZSBpdC5cbiAgICBjb25zdCBzdGFydCA9IE51bWJlcihhdFszXSkgKyAoYWZ0ZXIgPT09IDAgPyAxIDogMCk7XG4gICAgZ2FwKHN0YXJ0IC0gbmV4dCk7XG4gICAgbmV4dCA9IHN0YXJ0ICsgYWZ0ZXI7XG4gICAgaHVua3MrKztcbiAgfVxuICBpZiAoaHVua3MpIGdhcCh0b3RhbCAtIG5leHQgKyAxKTtcbiAgcmV0dXJuIGxpbmVzO1xufVxuIiwgIi8vIERyYXdzIHRoZSBjb21tZW50cyBvZiBvbmUgZmlsZTogdW5kZXIgdGhlaXIgbGluZXMsIG9yIGF0IHRoZSB0b3Agb2YgdGhlIGZpbGUgd2hlbiB0aGUgbGluZSBpcyBub3QgdGhlcmUgYW55IG1vcmUuXG5pbXBvcnQgeyBzZXRUb29sdGlwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWksIHR5cGUgRGlmZk9wdGlvbnMgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBhbmNob3JBdCwgZmluZGVyLCBzYW1lTGluZSwgd2hlcmUsIHR5cGUgQW5jaG9yLCB0eXBlIENvbW1lbnQsIHR5cGUgRHJhZnQgfSBmcm9tICcuL2NvbW1lbnRzJztcbmltcG9ydCB0eXBlIHsgTGluZSB9IGZyb20gJy4vbGluZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIE5vdGVzSG9zdCB7XG4gIGNvbW1lbnRzKCk6IHJlYWRvbmx5IENvbW1lbnRbXTtcbiAgLyoqIFRoZSBib3hlcyB0aGF0IHdlcmUgb3BlbmVkLiBDaGFuZ2VkIGluIHBsYWNlLiAqL1xuICBkcmFmdHM6IERyYWZ0W107XG4gIC8qKiBXaGV0aGVyIGNvbW1lbnRzIGNhbiBiZSBhZGRlZCBhbmQgY2hhbmdlZDogdGhlcmUgaXMgYSBzZXNzaW9uIHRvIHNlbmQgdGhlbSB0by4gKi9cbiAgY2FuOiBib29sZWFuO1xuICBwdXQoY29tbWVudDogQ29tbWVudCk6IHZvaWQ7XG4gIHJlbW92ZShjb21tZW50OiBDb21tZW50KTogdm9pZDtcbiAgLyoqIERyYXdzIHRoZSBjb21tZW50cyBvZiBldmVyeSBvcGVuIGZpbGUgYWdhaW4uICovXG4gIHJlZHJhdygpOiB2b2lkO1xufVxuXG4vKiogV2hhdCBzaG93cyBvbiBvbmUgbGluZTogYSBjb21tZW50LCBhIGJveCwgb3IgYSBjb21tZW50J3MgYm94IGluIGl0cyBwbGFjZS4gKi9cbmludGVyZmFjZSBJdGVtIHtcbiAgYW5jaG9yOiBBbmNob3I7XG4gIGNvbW1lbnQ/OiBDb21tZW50O1xuICBkcmFmdD86IERyYWZ0O1xufVxuXG4vKiogQSBkcmF3biBsaW5lLCBhcyBgdWkuZGlmZmAgaGFuZHMgaXQgb3Zlci4gKi9cbnR5cGUgRGlmZlBsYWNlID0gUGFyYW1ldGVyczxOb25OdWxsYWJsZTxEaWZmT3B0aW9uc1snb25MaW5lJ10+PlswXTtcblxuY29uc3QgRk9DVVMgPSAnW2RhdGEtbm90ZS1mb2N1c10nO1xuY29uc3QgdXBwZXIgPSAodGV4dDogc3RyaW5nKSA9PiB0ZXh0WzBdIS50b1VwcGVyQ2FzZSgpICsgdGV4dC5zbGljZSgxKTtcbmNvbnN0IG5hbWVPZiA9IChhOiBBbmNob3IpID0+IGAke2EucmVtb3ZlZCA/ICctJyA6ICcrJ30ke2Eubn1gO1xuXG4vKiogUnVucyBgZHJhd2AsIHRoZW4gZ2l2ZXMgdGhlIGZvY3VzIGJhY2sgdG8gd2hhdCBoYWQgaXQgdW5kZXIgYHJvb3RgLCB3aXRoIHRoZSBjYXJldCB3aGVyZSBpdCB3YXMuIEZhbHNlIHdoZW4gbm90aGluZyBkaWQuICovXG5leHBvcnQgZnVuY3Rpb24ga2VlcEZvY3VzKHJvb3Q6IEhUTUxFbGVtZW50LCBkcmF3OiAoKSA9PiB2b2lkKTogYm9vbGVhbiB7XG4gIGNvbnN0IGhhZCA9IChyb290Lm93bmVyRG9jdW1lbnQuYWN0aXZlRWxlbWVudCBhcyBIVE1MRWxlbWVudCB8IG51bGwpPy5jbG9zZXN0PEhUTUxFbGVtZW50PihGT0NVUyk7XG4gIGNvbnN0IGlkID0gaGFkICYmIHJvb3QuY29udGFpbnMoaGFkKSA/IGhhZC5kYXRhc2V0Lm5vdGVGb2N1cyEgOiBudWxsO1xuICBjb25zdCBib3ggPSBoYWQgaW5zdGFuY2VvZiBIVE1MVGV4dEFyZWFFbGVtZW50ID8geyBmcm9tOiBoYWQuc2VsZWN0aW9uU3RhcnQsIHRvOiBoYWQuc2VsZWN0aW9uRW5kLCB0b3A6IGhhZC5zY3JvbGxUb3AgfSA6IG51bGw7XG4gIGRyYXcoKTtcbiAgaWYgKCFpZCB8fCBoYWQhLmlzQ29ubmVjdGVkKSByZXR1cm4gISFpZDtcbiAgY29uc3Qgbm93ID0gcm9vdC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PihgW2RhdGEtbm90ZS1mb2N1cz1cIiR7Q1NTLmVzY2FwZShpZCl9XCJdYCk7XG4gIG5vdz8uZm9jdXMoeyBwcmV2ZW50U2Nyb2xsOiB0cnVlIH0pO1xuICBpZiAoYm94ICYmIG5vdyBpbnN0YW5jZW9mIEhUTUxUZXh0QXJlYUVsZW1lbnQpIHtcbiAgICBub3cuc2V0U2VsZWN0aW9uUmFuZ2UoYm94LmZyb20sIGJveC50byk7XG4gICAgbm93LnNjcm9sbFRvcCA9IGJveC50b3A7XG4gIH1cbiAgcmV0dXJuICEhbm93O1xufVxuXG5leHBvcnQgY2xhc3MgRmlsZU5vdGVzIHtcbiAgcHJpdmF0ZSBwbGFjZXMgPSBuZXcgTWFwPG51bWJlciwgRGlmZlBsYWNlPigpO1xuICAvKiogVGhlIGxpbmVzIHRoYXQgaGF2ZSBzb21ldGhpbmcgdW5kZXIgdGhlbSBub3cuICovXG4gIHByaXZhdGUgZmlsbGVkID0gbmV3IFNldDxudW1iZXI+KCk7XG4gIHByaXZhdGUgZmluZDogKGE6IEFuY2hvcikgPT4gbnVtYmVyO1xuXG4gIC8qKiBgdG9wYCBpcyB3aGVyZSBjb21tZW50cyBnbyB0aGF0IGhhdmUgbG9zdCB0aGVpciBsaW5lLiBgZW1wdGllZGAgaXMgY2FsbGVkIHdoZW4gYSBkcmF3IGxlYXZlcyBub3RoaW5nIHRvIHNob3cuICovXG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgaG9zdDogTm90ZXNIb3N0LCBwcml2YXRlIGZpbGU6IHsga2V5OiBzdHJpbmc7IHBhdGg6IHN0cmluZyB9LCBwcml2YXRlIGxpbmVzOiByZWFkb25seSBMaW5lW10sIHByaXZhdGUgdG9wOiBIVE1MRWxlbWVudCwgcHJpdmF0ZSBlbXB0aWVkPzogKCkgPT4gdm9pZCkge1xuICAgIHRoaXMuZmluZCA9IGZpbmRlcihsaW5lcyk7XG4gIH1cblxuICBwcml2YXRlIGl0ZW1zKCk6IEl0ZW1bXSB7XG4gICAgY29uc3QgeyBob3N0LCBmaWxlIH0gPSB0aGlzO1xuICAgIGNvbnN0IGNvbW1lbnRzID0gaG9zdC5jb21tZW50cygpLmZpbHRlcigoYykgPT4gYy5rZXkgPT09IGZpbGUua2V5KTtcbiAgICBjb25zdCBvcGVuID0gaG9zdC5kcmFmdHMuZmlsdGVyKChkKSA9PiBkLm9wZW4gJiYgZC5rZXkgPT09IGZpbGUua2V5KTtcbiAgICAvLyBBIGNvbW1lbnQgdGhhdCB3YXMgc2VudCB3aGlsZSBpdCB3YXMgYmVpbmcgZWRpdGVkIGxlYXZlcyBpdHMgYm94IGJlaGluZCwgYXMgb25lIGZvciBhIG5ldyBjb21tZW50LlxuICAgIGNvbnN0IGVkaXRzID0gKGQ6IERyYWZ0KSA9PiBjb21tZW50cy5zb21lKChjKSA9PiBjLmlkID09PSBkLmVkaXRzKTtcbiAgICByZXR1cm4gW1xuICAgICAgLi4uY29tbWVudHMubWFwKChjb21tZW50KTogSXRlbSA9PiAoeyBhbmNob3I6IGNvbW1lbnQsIGNvbW1lbnQsIGRyYWZ0OiBvcGVuLmZpbmQoKGQpID0+IGQuZWRpdHMgPT09IGNvbW1lbnQuaWQpIH0pKSxcbiAgICAgIC4uLm9wZW4uZmlsdGVyKChkKSA9PiAhZWRpdHMoZCkpLm1hcCgoZHJhZnQpOiBJdGVtID0+ICh7IGFuY2hvcjogZHJhZnQsIGRyYWZ0IH0pKSxcbiAgICBdO1xuICB9XG5cbiAgLyoqIEhvdyBtYW55IG9mIHRoZSBsaW5lcyBtdXN0IGJlIGRyYXduIGZvciBldmVyeSBjb21tZW50IHRvIHNob3cuICovXG4gIHJlYWNoKCk6IG51bWJlciB7XG4gICAgcmV0dXJuIE1hdGgubWF4KDAsIC4uLnRoaXMuaXRlbXMoKS5tYXAoKGkpID0+IHRoaXMuZmluZChpLmFuY2hvcikgKyAxKSk7XG4gIH1cblxuICBvcHRpb25zKCk6IFBpY2s8RGlmZk9wdGlvbnMsICdsaW5lQWN0aW9uJyB8ICdvbkxpbmUnPiB7XG4gICAgcmV0dXJuIHtcbiAgICAgIC4uLih0aGlzLmhvc3QuY2FuID8geyBsaW5lQWN0aW9uOiB7IGljb246ICdtZXNzYWdlLXNxdWFyZS1wbHVzJywgbGFiZWw6ICdDb21tZW50IG9uIHRoaXMgbGluZScsIG9uQ2xpY2s6IChhdCkgPT4gdGhpcy50b2dnbGUoYXQpIH0gfSA6IHt9KSxcbiAgICAgIG9uTGluZTogKGF0KSA9PiB7XG4gICAgICAgIHRoaXMucGxhY2VzLnNldChhdC5pbmRleCwgYXQpO1xuICAgICAgICBjb25zdCBsaW5lID0gdGhpcy5saW5lc1thdC5pbmRleF0hO1xuICAgICAgICBpZiAoYXQuYWN0aW9uICYmIGxpbmUua2luZCAhPT0gJ2dhcCcpIHtcbiAgICAgICAgICBhdC5hY3Rpb24uZGF0YXNldC5ub3RlRm9jdXMgPSBgbGluZToke3RoaXMuZmlsZS5rZXl9OiR7bmFtZU9mKGFuY2hvckF0KHRoaXMuZmlsZSwgbGluZSkpfWA7XG4gICAgICAgICAgc2V0VG9vbHRpcChhdC5hY3Rpb24sICdDb21tZW50IG9uIHRoaXMgbGluZScpO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMuZmlsbChhdCwgdGhpcy5pdGVtcygpLmZpbHRlcigoaSkgPT4gdGhpcy5maW5kKGkuYW5jaG9yKSA9PT0gYXQuaW5kZXgpKTtcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxuXG4gIGRyYXcoKTogdm9pZCB7XG4gICAgY29uc3QgYnkgPSBuZXcgTWFwPG51bWJlciwgSXRlbVtdPigpO1xuICAgIGNvbnN0IGl0ZW1zID0gdGhpcy5pdGVtcygpO1xuICAgIGZvciAoY29uc3QgaXRlbSBvZiBpdGVtcykge1xuICAgICAgY29uc3QgaSA9IHRoaXMuZmluZChpdGVtLmFuY2hvcik7XG4gICAgICBieS5zZXQoaSwgWy4uLihieS5nZXQoaSkgPz8gW10pLCBpdGVtXSk7XG4gICAgfVxuICAgIGZvciAoY29uc3QgW2ksIGF0XSBvZiB0aGlzLnBsYWNlcykgaWYgKGJ5LmhhcyhpKSB8fCB0aGlzLmZpbGxlZC5oYXMoaSkpIHRoaXMuZmlsbChhdCwgYnkuZ2V0KGkpID8/IFtdKTtcbiAgICB0aGlzLnRvcC5yZXBsYWNlQ2hpbGRyZW4oKTtcbiAgICBmb3IgKGNvbnN0IGl0ZW0gb2YgYnkuZ2V0KC0xKSA/PyBbXSkge1xuICAgICAgY29uc3QgbG9zdCA9IHRoaXMudG9wLmNyZWF0ZURpdih7IGNsczogJ2NoYW5nZXMtbG9zdCcgfSk7XG4gICAgICBsb3N0LmNyZWF0ZURpdih7IGNsczogJ2NoYW5nZXMtbm90ZScsIHRleHQ6IGAke3VwcGVyKHdoZXJlKGl0ZW0uYW5jaG9yKSl9IGlzIG5vdCB0aGUgc2FtZSBhbnkgbW9yZS4gSXQgd2FzOmAgfSk7XG4gICAgICBsb3N0LmNyZWF0ZURpdih7IGNsczogJ2NoYW5nZXMtY29kZSBjaGFuZ2VzLXdhcycsIHRleHQ6IGl0ZW0uYW5jaG9yLmxpbmUudHJpbSgpIHx8ICcoYW4gZW1wdHkgbGluZSknIH0pO1xuICAgICAgdGhpcy5kcmF3SXRlbShsb3N0LCBpdGVtKTtcbiAgICB9XG4gICAgaWYgKCFpdGVtcy5sZW5ndGgpIHRoaXMuZW1wdGllZD8uKCk7XG4gIH1cblxuICBwcml2YXRlIGZpbGwoYXQ6IERpZmZQbGFjZSwgaXRlbXM6IHJlYWRvbmx5IEl0ZW1bXSk6IHZvaWQge1xuICAgIGlmIChpdGVtcy5sZW5ndGggfHwgdGhpcy5maWxsZWQuaGFzKGF0LmluZGV4KSkge1xuICAgICAgY29uc3QgdW5kZXIgPSBhdC51bmRlcigpO1xuICAgICAgdW5kZXIucmVwbGFjZUNoaWxkcmVuKCk7XG4gICAgICBmb3IgKGNvbnN0IGl0ZW0gb2YgaXRlbXMpIHRoaXMuZHJhd0l0ZW0odW5kZXIsIGl0ZW0pO1xuICAgIH1cbiAgICBpZiAoaXRlbXMubGVuZ3RoKSB0aGlzLmZpbGxlZC5hZGQoYXQuaW5kZXgpO1xuICAgIGVsc2UgdGhpcy5maWxsZWQuZGVsZXRlKGF0LmluZGV4KTtcbiAgICBhdC5zZXRQaWNrZWQoaXRlbXMuc29tZSgoaSkgPT4gaS5kcmFmdCkpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3SXRlbShwYXJlbnQ6IEhUTUxFbGVtZW50LCB7IGFuY2hvciwgY29tbWVudCwgZHJhZnQgfTogSXRlbSk6IHZvaWQge1xuICAgIGlmIChkcmFmdCkgcmV0dXJuIHRoaXMuZHJhd0JveChwYXJlbnQsIGRyYWZ0LCBjb21tZW50KTtcbiAgICBpZiAoIWNvbW1lbnQpIHJldHVybjtcbiAgICBjb25zdCBlbCA9IHBhcmVudC5jcmVhdGVEaXYoeyBjbHM6ICdjaGFuZ2VzLWNvbW1lbnQnIH0pO1xuICAgIHVpLnRocmVhZFRleHQoZWwuY3JlYXRlRGl2KHsgY2xzOiAnY2hhbmdlcy1jb21tZW50LXRleHQnIH0pLCBjb21tZW50LnRleHQpO1xuICAgIGNvbnN0IGJ1dHRvbiA9IChpY29uOiBzdHJpbmcsIGxhYmVsOiBzdHJpbmcsIG9uQ2xpY2s6ICgpID0+IHZvaWQpID0+IHtcbiAgICAgIGNvbnN0IGIgPSB1aS5idXR0b24oZWwsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uLCBsYWJlbCwgb25DbGljayB9KTtcbiAgICAgIGIuZWwuZGF0YXNldC5ub3RlRm9jdXMgPSBgJHtsYWJlbH06JHtjb21tZW50LmlkfWA7XG4gICAgICBzZXRUb29sdGlwKGIuZWwsIGxhYmVsKTtcbiAgICB9O1xuICAgIGlmICh0aGlzLmhvc3QuY2FuKSBidXR0b24oJ3BlbmNpbCcsICdFZGl0JywgKCkgPT4gdGhpcy5vcGVuKHsgLi4uYW5jaG9yLCBlZGl0czogY29tbWVudC5pZCwgdGV4dDogY29tbWVudC50ZXh0LCBvcGVuOiB0cnVlIH0pKTtcbiAgICBidXR0b24oJ3gnLCAnUmVtb3ZlJywgKCkgPT4ge1xuICAgICAgdGhpcy5ob3N0LnJlbW92ZShjb21tZW50KTtcbiAgICAgIHRoaXMuZm9jdXNMaW5lKGFuY2hvcik7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdCb3gocGFyZW50OiBIVE1MRWxlbWVudCwgZHJhZnQ6IERyYWZ0LCBjb21tZW50PzogQ29tbWVudCk6IHZvaWQge1xuICAgIGNvbnN0IGJveCA9IHVpLmNvbXBvc2VyKHBhcmVudCwge1xuICAgICAgcGxhY2Vob2xkZXI6IGBDb21tZW50IG9uICR7d2hlcmUoZHJhZnQpfWAsXG4gICAgICBzdWJtaXRMYWJlbDogY29tbWVudCA/ICdTYXZlJyA6ICdBZGQgY29tbWVudCcsXG4gICAgICBzdWJtaXRJY29uOiBjb21tZW50ID8gJ2NoZWNrJyA6ICdwbHVzJyxcbiAgICAgIG9uU3VibWl0OiAodGV4dCkgPT4ge1xuICAgICAgICB0aGlzLmRyb3AoZHJhZnQpO1xuICAgICAgICBjb25zdCB7IGtleSwgcGF0aCwgcmVtb3ZlZCwgbiwgbGluZSB9ID0gZHJhZnQ7XG4gICAgICAgIHRoaXMuaG9zdC5wdXQoeyBrZXksIHBhdGgsIHJlbW92ZWQsIG4sIGxpbmUsIGlkOiBjb21tZW50Py5pZCA/PyBjcnlwdG8ucmFuZG9tVVVJRCgpLCB0ZXh0OiB0ZXh0LnRyaW0oKSB9KTtcbiAgICAgICAgdGhpcy5mb2N1c0xpbmUoZHJhZnQpO1xuICAgICAgfSxcbiAgICB9KTtcbiAgICBib3guaW5wdXQudmFsdWUgPSBkcmFmdC50ZXh0O1xuICAgIGJveC5pbnB1dC5kYXRhc2V0Lm5vdGVGb2N1cyA9IHRoaXMuYm94SWQoZHJhZnQpO1xuICAgIGJveC5pbnB1dC5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IChkcmFmdC50ZXh0ID0gYm94LmlucHV0LnZhbHVlKSk7XG4gICAgYm94LmlucHV0LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKGUua2V5ICE9PSAnRXNjYXBlJyB8fCBlLmlzQ29tcG9zaW5nKSByZXR1cm47XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgLy8gQW4gZWRpdCBpcyBnaXZlbiB1cDsgYSBuZXcgY29tbWVudCdzIHRleHQgaXMgdGhlcmUgYWdhaW4gd2hlbiBpdHMgYm94IGlzIG9wZW5lZCBhZ2Fpbi5cbiAgICAgIGlmIChjb21tZW50IHx8ICFkcmFmdC50ZXh0LnRyaW0oKSkgdGhpcy5kcm9wKGRyYWZ0KTtcbiAgICAgIGRyYWZ0Lm9wZW4gPSBmYWxzZTtcbiAgICAgIHRoaXMuZHJhdygpO1xuICAgICAgdGhpcy5mb2N1c0xpbmUoZHJhZnQpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBib3hJZCA9IChkOiBEcmFmdCkgPT4gYGJveDoke2Qua2V5fToke2QuZWRpdHMgPz8gbmFtZU9mKGQpfToke2QubGluZX1gO1xuXG4gIHByaXZhdGUgdG9nZ2xlKGF0OiBEaWZmUGxhY2UpOiB2b2lkIHtcbiAgICBjb25zdCBsaW5lID0gdGhpcy5saW5lc1thdC5pbmRleF0hO1xuICAgIGlmIChsaW5lLmtpbmQgPT09ICdnYXAnKSByZXR1cm47XG4gICAgY29uc3QgYW5jaG9yID0gYW5jaG9yQXQodGhpcy5maWxlLCBsaW5lKTtcbiAgICBjb25zdCBoYWQgPSB0aGlzLmhvc3QuZHJhZnRzLmZpbmQoKGQpID0+ICFkLmVkaXRzICYmIHNhbWVMaW5lKGQsIGFuY2hvcikpO1xuICAgIGlmICghaGFkPy5vcGVuKSByZXR1cm4gdGhpcy5vcGVuKGhhZCA/PyB7IC4uLmFuY2hvciwgdGV4dDogJycsIG9wZW46IHRydWUgfSk7XG4gICAgaGFkLm9wZW4gPSBmYWxzZTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgfVxuXG4gIHByaXZhdGUgb3BlbihkcmFmdDogRHJhZnQpOiB2b2lkIHtcbiAgICBjb25zdCB7IGRyYWZ0cyB9ID0gdGhpcy5ob3N0O1xuICAgIC8vIEEgYm94IHRoYXQgd2FzIG9wZW5lZCBhbmQgbGVmdCBlbXB0eSBtYWtlcyByb29tIGZvciB0aGlzIG9uZS5cbiAgICBmb3IgKGNvbnN0IGQgb2YgZHJhZnRzKSBpZiAoIWQuZWRpdHMgJiYgIWQudGV4dC50cmltKCkpIGQub3BlbiA9IGZhbHNlO1xuICAgIGlmICghZHJhZnRzLmluY2x1ZGVzKGRyYWZ0KSkgZHJhZnRzLnB1c2goZHJhZnQpO1xuICAgIGRyYWZ0Lm9wZW4gPSB0cnVlO1xuICAgIHRoaXMuaG9zdC5yZWRyYXcoKTtcbiAgICBjb25zdCBib3ggPSB0aGlzLnJvb3QoKT8ucXVlcnlTZWxlY3RvcjxIVE1MVGV4dEFyZWFFbGVtZW50PihgW2RhdGEtbm90ZS1mb2N1cz1cIiR7Q1NTLmVzY2FwZSh0aGlzLmJveElkKGRyYWZ0KSl9XCJdYCk7XG4gICAgYm94Py5mb2N1cygpO1xuICAgIGJveD8uc2V0U2VsZWN0aW9uUmFuZ2UoYm94LnZhbHVlLmxlbmd0aCwgYm94LnZhbHVlLmxlbmd0aCk7XG4gIH1cblxuICBwcml2YXRlIGRyb3AoZHJhZnQ6IERyYWZ0KTogdm9pZCB7XG4gICAgY29uc3QgaSA9IHRoaXMuaG9zdC5kcmFmdHMuaW5kZXhPZihkcmFmdCk7XG4gICAgaWYgKGkgPj0gMCkgdGhpcy5ob3N0LmRyYWZ0cy5zcGxpY2UoaSwgMSk7XG4gIH1cblxuICBwcml2YXRlIHJvb3QgPSAoKTogSFRNTEVsZW1lbnQgfCBudWxsID0+IHRoaXMudG9wLnBhcmVudEVsZW1lbnQ7XG5cbiAgLyoqIFdoYXQgaGFkIHRoZSBmb2N1cyBpcyBnb25lOiB0aGUgbGluZSdzIGJ1dHRvbiB0YWtlcyBpdC4gKi9cbiAgcHJpdmF0ZSBmb2N1c0xpbmUoYW5jaG9yOiBBbmNob3IpOiB2b2lkIHtcbiAgICB0aGlzLnBsYWNlcy5nZXQodGhpcy5maW5kKGFuY2hvcikpPy5hY3Rpb24/LmZvY3VzKHsgcHJldmVudFNjcm9sbDogdHJ1ZSB9KTtcbiAgfVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQ0EsSUFBQUEsbUJBQThEO0FBQzlELElBQUFDLG1CQUFtQjs7O0FDVW5CLFNBQVMsS0FBSyxXQUFvQztBQUNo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QUFBQSxFQUNoQztBQUFBLEVBRUEsV0FBb0I7QUFDbEIsV0FBTyxDQUFDLENBQUMsUUFBUSxLQUFLLE1BQU07QUFBQSxFQUM5QjtBQUFBLEVBRUEsTUFBTSxNQUFNLElBQVksTUFBc0M7QUFDNUQsVUFBTSxRQUFRLFFBQVEsS0FBSyxNQUFNO0FBQ2pDLFFBQUksQ0FBQyxNQUFPLE9BQU0sSUFBSSxNQUFNLCtCQUErQjtBQUMzRCxXQUFPLE1BQU0sSUFBSSxJQUFJO0FBQUEsRUFDdkI7QUFBQTtBQUFBLEVBR0EsTUFBTSxTQUFTLE1BQTZCO0FBQzFDLFVBQU0sS0FBSyxTQUFTLEVBQUUsTUFBTSxLQUFLLENBQUM7QUFBQSxFQUNwQztBQUFBLEVBRUEsTUFBYyxTQUFTLEVBQUUsUUFBUSxPQUFPLEtBQUssSUFBd0MsQ0FBQyxHQUFrQjtBQUN0RyxVQUFNLEVBQUUsVUFBVSxJQUFJLEtBQUs7QUFDM0IsVUFBTSxXQUFXLFVBQVUsZ0JBQWdCLFNBQVMsRUFBRSxLQUFLLENBQUMsTUFBTSxDQUFDLFNBQVMsRUFBRSxRQUFRLE1BQU0sVUFBVSxVQUFVO0FBQ2hILFVBQU0sT0FBTyxhQUFhLFFBQVEsVUFBVSxhQUFhLEtBQUssSUFBSSxVQUFVLFFBQVEsS0FBSztBQUN6RixRQUFJLENBQUMsS0FBTTtBQUNYLFFBQUksQ0FBQyxZQUFZLEtBQU0sT0FBTSxLQUFLLGFBQWEsRUFBRSxNQUFNLFdBQVcsUUFBUSxNQUFNLE9BQU8sT0FBTyxFQUFFLEtBQUssSUFBSSxDQUFDLEVBQUUsQ0FBQztBQUM3RyxVQUFNLFVBQVUsV0FBVyxJQUFJO0FBQUEsRUFDakM7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9mcyIsICJpbXBvcnRfcGF0aCIsICJjb2RlIiwgImltcG9ydF9mcyIsICJpbXBvcnRfcGF0aCIsICJpbXBvcnRfZnMiLCAiaW1wb3J0X3BhdGgiLCAiY291bnRzIiwgInRleHQiLCAib3BlbiIsICJvcGVuIl0KfQo=
