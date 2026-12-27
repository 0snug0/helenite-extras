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
var import_obsidian2 = require("obsidian");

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

// src/view.ts
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");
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
        const code = !err ? 0 : typeof err.code === "number" ? err.code : -1;
        resolve({ code, stdout: String(stdout ?? ""), stderr: String(stderr || err?.message || "") });
      });
    } catch (e) {
      resolve({ code: -1, stdout: "", stderr: e instanceof Error ? e.message : String(e) });
    }
  });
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

// ../worktrees/src/sort.ts
var isClosed = (t) => t.status === "done" || t.status === "dropped";
var ticketId = (name) => /^([a-z][a-z0-9]*-\d+)-/.exec(name.toLowerCase())?.[1] ?? null;
function ticketsOf(name, tickets) {
  const id = ticketId(name);
  const found = id && tickets?.get(id) || [];
  return [...found].sort((a, b) => Number(isClosed(a)) - Number(isClosed(b)));
}

// src/copies.ts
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
var whole = (text, kind) => split(text).map((l) => ({ kind, text: clean(l) }));
var HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;
function parseDiff(out, total) {
  const lines = [];
  const gap = (count) => {
    if (count > 0) lines.push({ kind: "gap", count });
  };
  let next = 1;
  let before = 0;
  let after = 0;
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
      lines.push({ kind: sign === "+" ? "added" : sign === "-" ? "removed" : "same", text: clean(line.slice(1)) });
      continue;
    }
    const at = HUNK.exec(line);
    if (!at) {
      if (/^Binary files .* differ\r?$/.test(line)) return null;
      continue;
    }
    before = Number(at[2] ?? 1);
    after = Number(at[4] ?? 1);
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
var ChangesView = class extends import_obsidian.ItemView {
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
    this.drawTop();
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
    if (!this.kept.has(copy.path) && first) this.kept.set(copy.path, { open: /* @__PURE__ */ new Set([first.key]), scroll: 0, limit: FILES });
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
    const drawn = new Map(Array.from(body.querySelectorAll("[data-file]")).map((el) => [el.dataset.file, el.querySelector(".hel-diff-lines")?.childElementCount ?? 0]));
    body.empty();
    if (shown.is === "loading") import_helenite.ui.loadingState(body, "Reading the changes\u2026");
    else if (shown.is === "no-git") import_helenite.ui.emptyState(body, "This project is not in a git repository.");
    else if (shown.is === "none") import_helenite.ui.emptyState(body, "This repository has no files checked out.");
    else if (shown.is === "gone") import_helenite.ui.emptyState(body, this.copies.length ? "This worktree is no longer there. Pick another one above." : "This worktree is no longer there.");
    else if (shown.is === "error") import_helenite.ui.errorState(body, `Could not read the changes. ${shown.error}`, () => this.readAgain());
    else if (shown.is === "files" && !shown.changes.files.length) import_helenite.ui.emptyState(body, "No changes yet.");
    else if (shown.is === "files") {
      this.drawFiles(body, 0, drawn);
      body.scrollTop = this.keptOf(shown.copy.path)?.scroll ?? 0;
      if (focused) body.querySelector(`[data-file="${CSS.escape(focused)}"] .hel-card-head`)?.focus({ preventScroll: true });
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
    const drawn = JSON.stringify([shown.is, [...names], copy, busy, shown.is === "files" && [shown.changes.files.length, shown.changes.added, shown.changes.removed, shown.changes.commits]]);
    if (drawn === this.topDrawn) return;
    this.topDrawn = drawn;
    const focused = top.ownerDocument.activeElement?.closest("[data-changes-focus]")?.dataset.changesFocus;
    top.empty();
    const bar = top.createDiv({ cls: "changes-bar" });
    if (names.size) {
      const pick = import_helenite.ui.dropdown(bar, {
        options: [...names].map(([value, text]) => ({ value, text })),
        value: copy,
        label: "Copy of the project",
        compact: true,
        onChange: (path) => void this.leaf.setViewState({ type: VIEW_TYPE, active: true, state: { copy: path } })
      });
      pick.el.dataset.changesFocus = "copy";
      (0, import_obsidian.setTooltip)(pick.el, names.get(copy) ?? "");
    }
    const again = import_helenite.ui.button(bar, { variant: "icon", icon: "refresh-cw", label: "Read again", disabled: busy, onClick: () => this.readAgain() });
    again.el.addClass("changes-again");
    again.el.dataset.changesFocus = "again";
    if (shown.is === "files" && shown.changes.files.length) {
      const { files, added, removed, commits } = shown.changes;
      const sum = top.createDiv({ cls: "changes-sum" });
      const own = !shown.copy.project && commits === null ? "not committed" : commits ? many(commits, "commit") : "";
      for (const text of [many(files.length, "file"), counts(added, removed), own]) if (text) sum.createSpan({ text });
    }
    if (focused) top.querySelector(`[data-changes-focus="${focused}"]`)?.focus({ preventScroll: true });
  }
  drawFiles(body, from, drawn) {
    if (this.shown.is !== "files") return;
    const { copy, changes } = this.shown;
    const kept = this.keptOf(copy.path);
    const to = kept?.limit ?? FILES;
    for (const file of changes.files.slice(from, to)) this.drawFile(body, file, drawn.get(file.key) ?? 0);
    const left = changes.files.length - to;
    if (left <= 0) return;
    const more = import_helenite.ui.button(body, {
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
    const card = import_helenite.ui.disclosure(body, {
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
    (0, import_obsidian.setIcon)(sign, icon);
    (0, import_obsidian.setTooltip)(sign, says);
    if (file.closed) {
      card.el.addClass("changes-closed");
      for (const a of ["role", "tabindex", "aria-expanded", "aria-controls"]) card.head.removeAttribute(a);
      return;
    }
    const fill = (got) => {
      card.body.empty();
      if (typeof got === "string") return void import_helenite.ui.errorState(card.body, got, void 0, { variant: "inline" });
      if (file.from) card.body.createDiv({ cls: "changes-note", text: `Renamed from ${file.from}` });
      if (got?.some((l) => l.kind !== "gap")) import_helenite.ui.diff(card.body.createDiv({ cls: "changes-code" }), got, { label: `Changed lines, ${file.path}`, limit: Math.max(200, drawn) });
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
      import_helenite.ui.loadingState(card.body, "Reading the lines\u2026");
      const got = await readLines(runCommand, shown.copy, shown.changes.base, file).catch(words);
      if (this.shown !== shown || !keep?.open.has(file.key)) return;
      if (typeof got === "string" && !(0, import_fs4.existsSync)(shown.copy.path)) return this.readAgain();
      shown.lines.set(file.key, got);
      fill(got);
    };
  }
};

// src/main.ts
var ChangesPlugin = class extends import_obsidian2.Plugin {
  async onload() {
    this.registerView(VIEW_TYPE, (leaf) => new ChangesView(leaf, this));
    this.addCommand({ id: "open", name: "Show", icon: "file-diff", callback: () => void this.openView() });
    this.addCommand({ id: "open-right", name: "Show in right sidebar", icon: "file-diff", callback: () => void this.openView({ right: true }) });
    this.registerEvent(this.app.workspace.on("work-queue:changed", () => {
      for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof ChangesView) leaf.view.ticketsChanged();
    }));
  }
  root() {
    const { adapter } = this.app.vault;
    return adapter instanceof import_obsidian2.FileSystemAdapter ? adapter.getBasePath() : adapter.basePath ?? "";
  }
  tickets() {
    return readTickets((id) => this.app.plugins?.getPlugin?.(id));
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vLi4vd29ya3RyZWVzL3NyYy9xdWV1ZS50cyIsICIuLi9zcmMvdmlldy50cyIsICIuLi8uLi93b3JrdHJlZXMvc3JjL3J1bi50cyIsICIuLi9zcmMvY2hhbmdlcy50cyIsICIuLi8uLi93b3JrdHJlZXMvc3JjL2dpdC50cyIsICIuLi9zcmMvY29waWVzLnRzIiwgIi4uLy4uL3dvcmt0cmVlcy9zcmMvc29ydC50cyIsICIuLi9zcmMvbGluZXMudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIENoYW5nZXM6IHdoYXQgYW4gYWdlbnQgY2hhbmdlZCBpbiBhIHdvcmt0cmVlLCBvciB3aGF0IGlzIG5vdCBjb21taXR0ZWQgaW4gdGhlIHByb2plY3QsIGZpbGUgYnkgZmlsZS5cbmltcG9ydCB7IEZpbGVTeXN0ZW1BZGFwdGVyLCBQbHVnaW4sIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHJlYWRUaWNrZXRzIH0gZnJvbSAnLi4vLi4vd29ya3RyZWVzL3NyYy9xdWV1ZSc7XG5pbXBvcnQgeyBDaGFuZ2VzVmlldywgVklFV19UWVBFLCB0eXBlIFZpZXdIb3N0IH0gZnJvbSAnLi92aWV3JztcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgQ2hhbmdlc1BsdWdpbiBleHRlbmRzIFBsdWdpbiBpbXBsZW1lbnRzIFZpZXdIb3N0IHtcbiAgYXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfVFlQRSwgKGxlYWY6IFdvcmtzcGFjZUxlYWYpID0+IG5ldyBDaGFuZ2VzVmlldyhsZWFmLCB0aGlzKSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdvcGVuJywgbmFtZTogJ1Nob3cnLCBpY29uOiAnZmlsZS1kaWZmJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldygpIH0pO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnb3Blbi1yaWdodCcsIG5hbWU6ICdTaG93IGluIHJpZ2h0IHNpZGViYXInLCBpY29uOiAnZmlsZS1kaWZmJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldyh7IHJpZ2h0OiB0cnVlIH0pIH0pO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCgodGhpcy5hcHAud29ya3NwYWNlIGFzIGFueSkub24oJ3dvcmstcXVldWU6Y2hhbmdlZCcsICgpID0+IHtcbiAgICAgIGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfVFlQRSkpIGlmIChsZWFmLnZpZXcgaW5zdGFuY2VvZiBDaGFuZ2VzVmlldykgbGVhZi52aWV3LnRpY2tldHNDaGFuZ2VkKCk7XG4gICAgfSkpO1xuICB9XG5cbiAgcm9vdCgpOiBzdHJpbmcge1xuICAgIGNvbnN0IHsgYWRhcHRlciB9ID0gdGhpcy5hcHAudmF1bHQ7XG4gICAgcmV0dXJuIGFkYXB0ZXIgaW5zdGFuY2VvZiBGaWxlU3lzdGVtQWRhcHRlciA/IGFkYXB0ZXIuZ2V0QmFzZVBhdGgoKSA6IChhZGFwdGVyIGFzIGFueSkuYmFzZVBhdGggPz8gJyc7XG4gIH1cblxuICB0aWNrZXRzKCkge1xuICAgIHJldHVybiByZWFkVGlja2V0cygoaWQpID0+ICh0aGlzLmFwcCBhcyBhbnkpLnBsdWdpbnM/LmdldFBsdWdpbj8uKGlkKSk7XG4gIH1cblxuICAvKiogU2hvd3MgdGhlIGNoYW5nZXMgb2YgdGhlIGNvcHkgaW4gdGhlIGZvbGRlciBgcGF0aGAuIFRoZSBXb3JrdHJlZXMgcGx1Z2luIGNhbGxzIHRoaXMgdG9vLiAqL1xuICBhc3luYyBzaG93Q29weShwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCB0aGlzLm9wZW5WaWV3KHsgY29weTogcGF0aCB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgb3BlblZpZXcoeyByaWdodCA9IGZhbHNlLCBjb3B5IH06IHsgcmlnaHQ/OiBib29sZWFuOyBjb3B5Pzogc3RyaW5nIH0gPSB7fSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHsgd29ya3NwYWNlIH0gPSB0aGlzLmFwcDtcbiAgICBjb25zdCBleGlzdGluZyA9IHdvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19UWVBFKS5maW5kKChsKSA9PiAhcmlnaHQgfHwgbC5nZXRSb290KCkgPT09IHdvcmtzcGFjZS5yaWdodFNwbGl0KTtcbiAgICBjb25zdCBsZWFmID0gZXhpc3RpbmcgPz8gKHJpZ2h0ID8gd29ya3NwYWNlLmdldFJpZ2h0TGVhZihmYWxzZSkgOiB3b3Jrc3BhY2UuZ2V0TGVhZigndGFiJykpO1xuICAgIGlmICghbGVhZikgcmV0dXJuO1xuICAgIGlmICghZXhpc3RpbmcgfHwgY29weSkgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1RZUEUsIGFjdGl2ZTogdHJ1ZSwgc3RhdGU6IGNvcHkgPyB7IGNvcHkgfSA6IHt9IH0pO1xuICAgIGF3YWl0IHdvcmtzcGFjZS5yZXZlYWxMZWFmKGxlYWYpO1xuICB9XG59XG4iLCAiLy8gUmVhZHMgdGhlIFdvcmsgcXVldWUgcGx1Z2luLiBJdCBpcyBIZWxlbml0ZSdzIG93biBhbmQgdGhpcyBpcyBub3QgYSBkb2N1bWVudGVkIEFQSSwgc28gZXZlcnkgc3RlcCBpcyBndWFyZGVkLlxuaW1wb3J0IHR5cGUgeyBUaWNrZXQsIFRpY2tldHMgfSBmcm9tICcuL3NvcnQnO1xuXG50eXBlIEdldFBsdWdpbiA9IChpZDogc3RyaW5nKSA9PiB1bmtub3duO1xuXG5pbnRlcmZhY2UgUXVldWUge1xuICBzbmFwc2hvdDogeyBhbGw6IHJlYWRvbmx5IFRpY2tldFtdIH07XG4gIGxpdmVTZXNzaW9ucz8oKTogUHJvbWlzZTx7IHNlc3Npb25JZDogc3RyaW5nOyBleGl0ZWQ/OiBib29sZWFuIH1bXSB8IG51bGw+O1xuICBvcGVuVGlja2V0PyhpZDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPjtcbn1cblxuZnVuY3Rpb24gZmluZChnZXRQbHVnaW46IEdldFBsdWdpbik6IFF1ZXVlIHwgbnVsbCB7XG4gIGNvbnN0IHEgPSBnZXRQbHVnaW4oJ2NvcmUtd29yay1xdWV1ZScpIGFzIFBhcnRpYWw8UXVldWU+IHwgbnVsbCB8IHVuZGVmaW5lZDtcbiAgcmV0dXJuIHEgJiYgQXJyYXkuaXNBcnJheShxLnNuYXBzaG90Py5hbGwpID8gKHEgYXMgUXVldWUpIDogbnVsbDtcbn1cblxuLyoqIEV2ZXJ5IHByb2plY3QncyB0aWNrZXRzIGJ5IGlkIGluIGxvd2VyIGNhc2UsIGFzIGZvbGRlcnMgYXJlIG5hbWVkOyBudWxsIHdoZW4gdGhlIHF1ZXVlIGlzIG9mZiwgb3Igc2hhcGVkIGRpZmZlcmVudGx5LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlYWRUaWNrZXRzKGdldFBsdWdpbjogR2V0UGx1Z2luKTogVGlja2V0cyB8IG51bGwge1xuICBjb25zdCBhbGwgPSBmaW5kKGdldFBsdWdpbik/LnNuYXBzaG90LmFsbDtcbiAgaWYgKCFhbGwpIHJldHVybiBudWxsO1xuICBjb25zdCBvdXQgPSBuZXcgTWFwPHN0cmluZywgVGlja2V0W10+KCk7XG4gIGZvciAoY29uc3QgdCBvZiBhbGwpIHtcbiAgICBpZiAodHlwZW9mIHQ/LmlkICE9PSAnc3RyaW5nJykgY29udGludWU7XG4gICAgY29uc3QgaWQgPSB0LmlkLnRvTG93ZXJDYXNlKCk7XG4gICAgb3V0LnNldChpZCwgWy4uLihvdXQuZ2V0KGlkKSA/PyBbXSksIHRdKTtcbiAgfVxuICByZXR1cm4gb3V0O1xufVxuXG4vKiogVGhlIGlkcyBvZiB0aGUgb3BlbiBzZXNzaW9uczsgbnVsbCB3aGVuIHRoYXQgY2Fubm90IGJlIHRvbGQgKHlldCkuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVhZFNlc3Npb25zKGdldFBsdWdpbjogR2V0UGx1Z2luKTogUHJvbWlzZTxSZWFkb25seVNldDxzdHJpbmc+IHwgbnVsbD4ge1xuICB0cnkge1xuICAgIGNvbnN0IGxpc3QgPSBhd2FpdCBmaW5kKGdldFBsdWdpbik/LmxpdmVTZXNzaW9ucz8uKCk7XG4gICAgcmV0dXJuIEFycmF5LmlzQXJyYXkobGlzdCkgPyBuZXcgU2V0KGxpc3QuZmlsdGVyKChzKSA9PiAhcy5leGl0ZWQpLm1hcCgocykgPT4gcy5zZXNzaW9uSWQpKSA6IG51bGw7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBudWxsO1xuICB9XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBvcGVuVGlja2V0KGdldFBsdWdpbjogR2V0UGx1Z2luLCBpZDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPiB7XG4gIHRyeSB7XG4gICAgcmV0dXJuICEhKGF3YWl0IGZpbmQoZ2V0UGx1Z2luKT8ub3BlblRpY2tldD8uKGlkKSk7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBmYWxzZTtcbiAgfVxufVxuIiwgIi8vIFRoZSBDaGFuZ2VzIHZpZXcuIFRoZSBwaWNrZWQgY29weSBpcyBpdHMgc3RhdGUsIHNvIEJhY2sgYW5kIEZvcndhcmQgd2FsayBmcm9tIG9uZSBjb3B5IHRvIHRoZSBuZXh0LlxuaW1wb3J0IHsgSXRlbVZpZXcsIHNldEljb24sIHNldFRvb2x0aXAsIHR5cGUgVmlld1N0YXRlUmVzdWx0LCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSwgdHlwZSBEaWZmTGluZSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGV4aXN0c1N5bmMgfSBmcm9tICdmcyc7XG5pbXBvcnQgeyBiYXNlbmFtZSB9IGZyb20gJ3BhdGgnO1xuaW1wb3J0IHsgcnVuQ29tbWFuZCwgdHlwZSBSdW4gfSBmcm9tICcuLi8uLi93b3JrdHJlZXMvc3JjL3J1bic7XG5pbXBvcnQgdHlwZSB7IFRpY2tldHMgfSBmcm9tICcuLi8uLi93b3JrdHJlZXMvc3JjL3NvcnQnO1xuaW1wb3J0IHsgcmVhZENoYW5nZXMsIHJlYWRMaW5lcywgdHlwZSBDaGFuZ2VzLCB0eXBlIEZpbGVDaGFuZ2UsIHR5cGUgS2luZCB9IGZyb20gJy4vY2hhbmdlcyc7XG5pbXBvcnQgeyBsYWJlbHMsIGxpc3RDb3BpZXMsIHBvb2wsIHR5cGUgQ29weSB9IGZyb20gJy4vY29waWVzJztcblxuZXhwb3J0IGNvbnN0IFZJRVdfVFlQRSA9ICdjaGFuZ2VzJztcbi8qKiBIb3cgbWFueSBmaWxlcyBhcmUgZHJhd24gYXQgZmlyc3Q7IGEgYnV0dG9uIHVuZGVyIHRoZW0gZHJhd3MgYXMgbWFueSBhZ2Fpbi4gKi9cbmNvbnN0IEZJTEVTID0gMjAwO1xuXG5leHBvcnQgaW50ZXJmYWNlIFZpZXdIb3N0IHtcbiAgcm9vdCgpOiBzdHJpbmc7XG4gIHRpY2tldHMoKTogVGlja2V0cyB8IG51bGw7XG59XG5cbi8qKiBBbiBvcGVuIGZpbGUncyBsaW5lcywgbnVsbCB3aGVuIGl0IGlzIG5vdCB0ZXh0IGFmdGVyIGFsbCwgb3Igd2h5IHRoZXkgY291bGQgbm90IGJlIHJlYWQuICovXG50eXBlIExpbmVzID0gRGlmZkxpbmVbXSB8IG51bGwgfCBzdHJpbmc7XG4vKiogV2hhdCBpcyBrZXB0IG9mIGEgY29weSB3aGlsZSBhbm90aGVyIG9uZSBpcyBzaG93bi4gKi9cbmludGVyZmFjZSBLZXB0IHtcbiAgb3BlbjogU2V0PHN0cmluZz47XG4gIHNjcm9sbDogbnVtYmVyO1xuICBsaW1pdDogbnVtYmVyO1xufVxuLyoqIFdoYXQgaXMgb24gc2hvdy4gKi9cbnR5cGUgRmlsZXMgPSB7IGlzOiAnZmlsZXMnOyBjb3B5OiBDb3B5OyBjaGFuZ2VzOiBDaGFuZ2VzOyBsaW5lczogTWFwPHN0cmluZywgTGluZXM+IH07XG50eXBlIFNob3duID0geyBpczogJ2xvYWRpbmcnIHwgJ2dvbmUnIHwgJ25vLWdpdCcgfCAnbm9uZScgfSB8IHsgaXM6ICdlcnJvcic7IGVycm9yOiBzdHJpbmcgfSB8IEZpbGVzO1xuXG4vKiogV2hldGhlciB0d28gcmVhZGluZ3MgZm91bmQgdGhlIHNhbWUsIGJ5IHRoZSBsaW5lcyBvZiB0aGUgZmlsZXMgb3BlbiBpbiBlaXRoZXIuICovXG5mdW5jdGlvbiBzYW1lKGE6IEZpbGVzLCBiOiBGaWxlcyk6IGJvb2xlYW4ge1xuICBjb25zdCBsaW5lcyA9IChmOiBGaWxlcykgPT4gSlNPTi5zdHJpbmdpZnkoWy4uLmYubGluZXNdLnNvcnQoKFt4XSwgW3ldKSA9PiAoeCA8IHkgPyAtMSA6IDEpKSk7XG4gIHJldHVybiBhLmNvcHkucGF0aCA9PT0gYi5jb3B5LnBhdGggJiYgSlNPTi5zdHJpbmdpZnkoYS5jaGFuZ2VzKSA9PT0gSlNPTi5zdHJpbmdpZnkoYi5jaGFuZ2VzKSAmJiBsaW5lcyhhKSA9PT0gbGluZXMoYik7XG59XG5cbmNvbnN0IElDT046IFJlY29yZDxLaW5kLCB7IGljb246IHN0cmluZzsgbGFiZWw6IHN0cmluZyB9PiA9IHtcbiAgbmV3OiB7IGljb246ICdmaWxlLXBsdXMnLCBsYWJlbDogJ05ldycgfSxcbiAgY2hhbmdlZDogeyBpY29uOiAnZmlsZS1wZW4nLCBsYWJlbDogJ0NoYW5nZWQnIH0sXG4gIGRlbGV0ZWQ6IHsgaWNvbjogJ2ZpbGUtbWludXMnLCBsYWJlbDogJ0RlbGV0ZWQnIH0sXG4gIHJlbmFtZWQ6IHsgaWNvbjogJ2ZpbGUtc3ltbGluaycsIGxhYmVsOiAnUmVuYW1lZCcgfSxcbn07XG5jb25zdCBtYW55ID0gKG46IG51bWJlciwgb25lOiBzdHJpbmcpID0+IGAke24udG9Mb2NhbGVTdHJpbmcoJ2VuJyl9ICR7b25lfSR7biA9PT0gMSA/ICcnIDogJ3MnfWA7XG5leHBvcnQgY29uc3QgY291bnRzID0gKGFkZGVkOiBudW1iZXIsIHJlbW92ZWQ6IG51bWJlcikgPT4gW2FkZGVkICYmIGArJHthZGRlZC50b0xvY2FsZVN0cmluZygnZW4nKX1gLCByZW1vdmVkICYmIGBcdTIyMTIke3JlbW92ZWQudG9Mb2NhbGVTdHJpbmcoJ2VuJyl9YF0uZmlsdGVyKEJvb2xlYW4pLmpvaW4oJyAnKTtcbmNvbnN0IHdvcmRzID0gKGU6IHVua25vd24pID0+IChlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSkpO1xuXG5leHBvcnQgY2xhc3MgQ2hhbmdlc1ZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIC8qKiBUaGUgZm9sZGVyIG9mIHRoZSBwaWNrZWQgY29weTsgdW50aWwgb25lIGlzIHBpY2tlZCwgdGhlIGZpcnN0IG9mIHRoZSBsaXN0IG9uY2UgdGhhdCBpcyByZWFkLiAqL1xuICBwcml2YXRlIGNvcHkgPSAnJztcbiAgcHJpdmF0ZSBjb3BpZXM6IENvcHlbXSA9IFtdO1xuICBwcml2YXRlIHNob3duOiBTaG93biA9IHsgaXM6ICdsb2FkaW5nJyB9O1xuICBwcml2YXRlIGtlcHQgPSBuZXcgTWFwPHN0cmluZywgS2VwdD4oKTtcbiAgcHJpdmF0ZSB0b3BFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBib2R5RWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgdG9wRHJhd24gPSAnJztcbiAgLyoqIEVuZHMgdGhlIHJlYWRpbmcgdW5kZXIgd2F5LiAqL1xuICBwcml2YXRlIHJlYWRpbmc6IEFib3J0Q29udHJvbGxlciB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKGxlYWY6IFdvcmtzcGFjZUxlYWYsIHByaXZhdGUgaG9zdDogVmlld0hvc3QpIHtcbiAgICBzdXBlcihsZWFmKTtcbiAgfVxuXG4gIGdldFZpZXdUeXBlKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIFZJRVdfVFlQRTtcbiAgfVxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiAnQ2hhbmdlcyc7XG4gIH1cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAnZmlsZS1kaWZmJztcbiAgfVxuXG4gIGdldFN0YXRlKCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgICByZXR1cm4gdGhpcy5jb3B5ID8geyBjb3B5OiB0aGlzLmNvcHkgfSA6IHt9O1xuICB9XG5cbiAgYXN5bmMgc2V0U3RhdGUoc3RhdGU6IGFueSwgcmVzdWx0OiBWaWV3U3RhdGVSZXN1bHQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBjb3B5ID0gdHlwZW9mIHN0YXRlPy5jb3B5ID09PSAnc3RyaW5nJyA/IHN0YXRlLmNvcHkgOiAnJztcbiAgICBpZiAoY29weSAmJiBjb3B5ICE9PSB0aGlzLmNvcHkpIHtcbiAgICAgIHRoaXMua2VlcFNjcm9sbCgpO1xuICAgICAgdGhpcy5jb3B5ID0gY29weTtcbiAgICAgIHRoaXMuc2hvd24gPSB7IGlzOiAnbG9hZGluZycgfTtcbiAgICAgIHRoaXMuZHJhdygpO1xuICAgICAgdGhpcy5yZWFkQWdhaW4oKTtcbiAgICB9XG4gICAgcmVzdWx0Lmhpc3RvcnkgPSB0cnVlO1xuICAgIGF3YWl0IHN1cGVyLnNldFN0YXRlKHN0YXRlLCByZXN1bHQpO1xuICB9XG5cbiAgYXN5bmMgb25PcGVuKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG4gICAgdGhpcy5jb250ZW50RWwuYWRkQ2xhc3MoJ2NoYW5nZXMtdmlldycpO1xuICAgIHRoaXMudG9wRWwgPSB0aGlzLmNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6ICdjaGFuZ2VzLXRvcCcgfSk7XG4gICAgdGhpcy5ib2R5RWwgPSB0aGlzLmNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6ICdjaGFuZ2VzLWJvZHknIH0pO1xuICAgIHRoaXMudG9wRHJhd24gPSAnJztcbiAgICB0aGlzLmRyYXcoKTtcbiAgICB0aGlzLnJlYWRBZ2FpbigpO1xuICB9XG5cbiAgYXN5bmMgb25DbG9zZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnJlYWRpbmc/LmFib3J0KCk7XG4gICAgdGhpcy5yZWFkaW5nID0gbnVsbDtcbiAgICB0aGlzLnRvcEVsID0gdGhpcy5ib2R5RWwgPSBudWxsO1xuICB9XG5cbiAgdGlja2V0c0NoYW5nZWQoKTogdm9pZCB7XG4gICAgdGhpcy5kcmF3VG9wKCk7XG4gIH1cblxuICBwcml2YXRlIGtlcHRPZihwYXRoOiBzdHJpbmcpOiBLZXB0IHwgdW5kZWZpbmVkIHtcbiAgICByZXR1cm4gdGhpcy5rZXB0LmdldChwYXRoKTtcbiAgfVxuXG4gIHByaXZhdGUga2VlcFNjcm9sbCgpOiB2b2lkIHtcbiAgICBjb25zdCBrZXB0ID0gdGhpcy5zaG93bi5pcyA9PT0gJ2ZpbGVzJyAmJiB0aGlzLmtlcHRPZih0aGlzLnNob3duLmNvcHkucGF0aCk7XG4gICAgaWYgKGtlcHQgJiYgdGhpcy5ib2R5RWwpIGtlcHQuc2Nyb2xsID0gdGhpcy5ib2R5RWwuc2Nyb2xsVG9wO1xuICB9XG5cbiAgLyoqIFJlYWRzIGV2ZXJ5dGhpbmcgYWdhaW4uIFdoYXQgaXMgb24gc2hvdyBzdGF5cyB1bnRpbCB0aGUgbmV3IHJlYWRpbmcgaXMgY29tcGxldGUuICovXG4gIHByaXZhdGUgcmVhZEFnYWluKCk6IHZvaWQge1xuICAgIHRoaXMucmVhZGluZz8uYWJvcnQoKTtcbiAgICBjb25zdCBtaW5lID0gKHRoaXMucmVhZGluZyA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKSk7XG4gICAgY29uc3QgcnVuOiBSdW4gPSAoY21kLCBhcmdzLCBjd2QsIG8pID0+IHJ1bkNvbW1hbmQoY21kLCBhcmdzLCBjd2QsIHsgLi4ubywgc2lnbmFsOiBtaW5lLnNpZ25hbCB9KTtcbiAgICB0aGlzLmRyYXdUb3AoKTtcbiAgICAvLyBSZXN0b3JlZCB3aXRoIHRoZSB3aW5kb3c6IHRoZSB0aWNrZXRzIGFyZSBrbm93biBvbmNlIHRoZSBsYXlvdXQgaXMgYmFjay5cbiAgICB0aGlzLmFwcC53b3Jrc3BhY2Uub25MYXlvdXRSZWFkeShhc3luYyAoKSA9PiB7XG4gICAgICBpZiAobWluZS5zaWduYWwuYWJvcnRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgbmV4dCA9IGF3YWl0IHRoaXMucmVhZChydW4pLmNhdGNoKChlOiB1bmtub3duKTogU2hvd24gPT4gKHRoaXMuY29weSAmJiAhZXhpc3RzU3luYyh0aGlzLmNvcHkpID8geyBpczogJ2dvbmUnIH0gOiB7IGlzOiAnZXJyb3InLCBlcnJvcjogd29yZHMoZSkgfSkpO1xuICAgICAgaWYgKG1pbmUuc2lnbmFsLmFib3J0ZWQpIHJldHVybjtcbiAgICAgIHRoaXMucmVhZGluZyA9IG51bGw7XG4gICAgICB0aGlzLmtlZXBTY3JvbGwoKTtcbiAgICAgIC8vIE5vdGhpbmcgdG8gZHJhdyBhZ2Fpbjogd2hhdCBpcyBvcGVuLCBzZWxlY3RlZCBhbmQgc2Nyb2xsZWQgdG8gc3RheXMgYXMgaXQgaXMsIGFsc28gYSBmaWxlIHRoYXQgaXMgYmVpbmcgb3BlbmVkLlxuICAgICAgaWYgKG5leHQuaXMgPT09ICdmaWxlcycgJiYgdGhpcy5zaG93bi5pcyA9PT0gJ2ZpbGVzJyAmJiBzYW1lKHRoaXMuc2hvd24sIG5leHQpKSByZXR1cm4gdGhpcy5kcmF3VG9wKCk7XG4gICAgICB0aGlzLnNob3duID0gbmV4dDtcbiAgICAgIHRoaXMuZHJhdygpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyByZWFkKHJ1bjogUnVuKTogUHJvbWlzZTxTaG93bj4ge1xuICAgIGNvbnN0IGxpc3RlZCA9IGF3YWl0IGxpc3RDb3BpZXMocnVuLCB0aGlzLmhvc3Qucm9vdCgpKTtcbiAgICBpZiAoJ25vR2l0JyBpbiBsaXN0ZWQpIHJldHVybiB7IGlzOiAnbm8tZ2l0JyB9O1xuICAgIGlmICgnZXJyb3InIGluIGxpc3RlZCkgcmV0dXJuIHsgaXM6ICdlcnJvcicsIGVycm9yOiBsaXN0ZWQuZXJyb3IgfTtcbiAgICB0aGlzLmNvcGllcyA9IGxpc3RlZC5saXN0O1xuICAgIGlmICghdGhpcy5jb3B5KSB0aGlzLmNvcHkgPSBsaXN0ZWQubGlzdFswXT8ucGF0aCA/PyAnJztcbiAgICBpZiAoIXRoaXMuY29weSkgcmV0dXJuIHsgaXM6ICdub25lJyB9O1xuICAgIGNvbnN0IGNvcHkgPSBsaXN0ZWQubGlzdC5maW5kKChjKSA9PiBjLnBhdGggPT09IHRoaXMuY29weSk7XG4gICAgaWYgKCFjb3B5KSByZXR1cm4geyBpczogJ2dvbmUnIH07XG4gICAgY29uc3QgY2hhbmdlcyA9IGF3YWl0IHJlYWRDaGFuZ2VzKHJ1biwgY29weSwgbGlzdGVkLmxpc3QpO1xuICAgIGNvbnN0IGZpcnN0ID0gY2hhbmdlcy5maWxlcy5maW5kKChmKSA9PiAhZi5jbG9zZWQpO1xuICAgIC8vIFRoZSBmaXJzdCBmaWxlIHN0YXJ0cyBvcGVuLCBvbmNlIHRoZXJlIGlzIG9uZS5cbiAgICBpZiAoIXRoaXMua2VwdC5oYXMoY29weS5wYXRoKSAmJiBmaXJzdCkgdGhpcy5rZXB0LnNldChjb3B5LnBhdGgsIHsgb3BlbjogbmV3IFNldChbZmlyc3Qua2V5XSksIHNjcm9sbDogMCwgbGltaXQ6IEZJTEVTIH0pO1xuICAgIGNvbnN0IGxpbmVzID0gbmV3IE1hcDxzdHJpbmcsIExpbmVzPigpO1xuICAgIC8vIEZpbGVzIGNhbiBiZSBvcGVuZWQgYW5kIGNsb3NlZCB3aGlsZSB0aGlzIHJlYWRzLCBzbyBpdCBsb29rcyBhZ2FpbiB1bnRpbCBpdCBoYXMgZXZlcnkgb3BlbiBvbmUuXG4gICAgY29uc3QgaXNPcGVuID0gKGtleTogc3RyaW5nKSA9PiAhIXRoaXMua2VwdE9mKGNvcHkucGF0aCk/Lm9wZW4uaGFzKGtleSk7XG4gICAgZm9yICg7Oykge1xuICAgICAgY29uc3QgbWlzc2luZyA9IGNoYW5nZXMuZmlsZXMuZmlsdGVyKChmKSA9PiAhZi5jbG9zZWQgJiYgaXNPcGVuKGYua2V5KSAmJiAhbGluZXMuaGFzKGYua2V5KSk7XG4gICAgICBpZiAoIW1pc3NpbmcubGVuZ3RoKSBicmVhaztcbiAgICAgIGF3YWl0IHBvb2wobWlzc2luZywgOCwgYXN5bmMgKGYpID0+IHtcbiAgICAgICAgbGluZXMuc2V0KGYua2V5LCBhd2FpdCByZWFkTGluZXMocnVuLCBjb3B5LCBjaGFuZ2VzLmJhc2UsIGYpLmNhdGNoKHdvcmRzKSk7XG4gICAgICB9KTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBrZXkgb2YgbGluZXMua2V5cygpKSBpZiAoIWlzT3BlbihrZXkpKSBsaW5lcy5kZWxldGUoa2V5KTtcbiAgICByZXR1cm4geyBpczogJ2ZpbGVzJywgY29weSwgY2hhbmdlcywgbGluZXMgfTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhdygpOiB2b2lkIHtcbiAgICBjb25zdCBib2R5ID0gdGhpcy5ib2R5RWw7XG4gICAgaWYgKCFib2R5KSByZXR1cm47XG4gICAgdGhpcy5kcmF3VG9wKCk7XG4gICAgY29uc3QgeyBzaG93biB9ID0gdGhpcztcbiAgICBjb25zdCBmb2N1c2VkID0gKGJvZHkub3duZXJEb2N1bWVudC5hY3RpdmVFbGVtZW50IGFzIEhUTUxFbGVtZW50IHwgbnVsbCk/LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1maWxlXScpPy5kYXRhc2V0LmZpbGU7XG4gICAgLy8gSG93IGZhciBcIlNob3cgbW9yZSBsaW5lc1wiIHdhcyBmb2xsb3dlZCBpbiBlYWNoIG9wZW4gZmlsZS5cbiAgICBjb25zdCBkcmF3biA9IG5ldyBNYXAoQXJyYXkuZnJvbShib2R5LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCdbZGF0YS1maWxlXScpKS5tYXAoKGVsKSA9PiBbZWwuZGF0YXNldC5maWxlISwgZWwucXVlcnlTZWxlY3RvcignLmhlbC1kaWZmLWxpbmVzJyk/LmNoaWxkRWxlbWVudENvdW50ID8/IDBdKSk7XG4gICAgYm9keS5lbXB0eSgpO1xuICAgIGlmIChzaG93bi5pcyA9PT0gJ2xvYWRpbmcnKSB1aS5sb2FkaW5nU3RhdGUoYm9keSwgJ1JlYWRpbmcgdGhlIGNoYW5nZXNcdTIwMjYnKTtcbiAgICBlbHNlIGlmIChzaG93bi5pcyA9PT0gJ25vLWdpdCcpIHVpLmVtcHR5U3RhdGUoYm9keSwgJ1RoaXMgcHJvamVjdCBpcyBub3QgaW4gYSBnaXQgcmVwb3NpdG9yeS4nKTtcbiAgICBlbHNlIGlmIChzaG93bi5pcyA9PT0gJ25vbmUnKSB1aS5lbXB0eVN0YXRlKGJvZHksICdUaGlzIHJlcG9zaXRvcnkgaGFzIG5vIGZpbGVzIGNoZWNrZWQgb3V0LicpO1xuICAgIGVsc2UgaWYgKHNob3duLmlzID09PSAnZ29uZScpIHVpLmVtcHR5U3RhdGUoYm9keSwgdGhpcy5jb3BpZXMubGVuZ3RoID8gJ1RoaXMgd29ya3RyZWUgaXMgbm8gbG9uZ2VyIHRoZXJlLiBQaWNrIGFub3RoZXIgb25lIGFib3ZlLicgOiAnVGhpcyB3b3JrdHJlZSBpcyBubyBsb25nZXIgdGhlcmUuJyk7XG4gICAgZWxzZSBpZiAoc2hvd24uaXMgPT09ICdlcnJvcicpIHVpLmVycm9yU3RhdGUoYm9keSwgYENvdWxkIG5vdCByZWFkIHRoZSBjaGFuZ2VzLiAke3Nob3duLmVycm9yfWAsICgpID0+IHRoaXMucmVhZEFnYWluKCkpO1xuICAgIGVsc2UgaWYgKHNob3duLmlzID09PSAnZmlsZXMnICYmICFzaG93bi5jaGFuZ2VzLmZpbGVzLmxlbmd0aCkgdWkuZW1wdHlTdGF0ZShib2R5LCAnTm8gY2hhbmdlcyB5ZXQuJyk7XG4gICAgZWxzZSBpZiAoc2hvd24uaXMgPT09ICdmaWxlcycpIHtcbiAgICAgIHRoaXMuZHJhd0ZpbGVzKGJvZHksIDAsIGRyYXduKTtcbiAgICAgIGJvZHkuc2Nyb2xsVG9wID0gdGhpcy5rZXB0T2Yoc2hvd24uY29weS5wYXRoKT8uc2Nyb2xsID8/IDA7XG4gICAgICBpZiAoZm9jdXNlZCkgYm9keS5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PihgW2RhdGEtZmlsZT1cIiR7Q1NTLmVzY2FwZShmb2N1c2VkKX1cIl0gLmhlbC1jYXJkLWhlYWRgKT8uZm9jdXMoeyBwcmV2ZW50U2Nyb2xsOiB0cnVlIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd1RvcCgpOiB2b2lkIHtcbiAgICBjb25zdCB0b3AgPSB0aGlzLnRvcEVsO1xuICAgIGlmICghdG9wKSByZXR1cm47XG4gICAgY29uc3QgeyBzaG93biwgY29waWVzLCBjb3B5IH0gPSB0aGlzO1xuICAgIGNvbnN0IGdpdCA9IHNob3duLmlzICE9PSAnbm8tZ2l0JztcbiAgICBjb25zdCBuYW1lcyA9IGxhYmVscyhnaXQgPyBjb3BpZXMgOiBbXSwgdGhpcy5ob3N0LnRpY2tldHMoKSk7XG4gICAgLy8gVGhlIG9uZSBvbiBzaG93IG1heSBoYXZlIGdvbmUgc2luY2UgaXQgd2FzIHBpY2tlZC5cbiAgICBpZiAoZ2l0ICYmIGNvcHkgJiYgIW5hbWVzLmhhcyhjb3B5KSkgbmFtZXMuc2V0KGNvcHksIGJhc2VuYW1lKGNvcHkpKTtcbiAgICBjb25zdCBidXN5ID0gISF0aGlzLnJlYWRpbmc7XG4gICAgY29uc3QgZHJhd24gPSBKU09OLnN0cmluZ2lmeShbc2hvd24uaXMsIFsuLi5uYW1lc10sIGNvcHksIGJ1c3ksIHNob3duLmlzID09PSAnZmlsZXMnICYmIFtzaG93bi5jaGFuZ2VzLmZpbGVzLmxlbmd0aCwgc2hvd24uY2hhbmdlcy5hZGRlZCwgc2hvd24uY2hhbmdlcy5yZW1vdmVkLCBzaG93bi5jaGFuZ2VzLmNvbW1pdHNdXSk7XG4gICAgaWYgKGRyYXduID09PSB0aGlzLnRvcERyYXduKSByZXR1cm47XG4gICAgdGhpcy50b3BEcmF3biA9IGRyYXduO1xuICAgIGNvbnN0IGZvY3VzZWQgPSAodG9wLm93bmVyRG9jdW1lbnQuYWN0aXZlRWxlbWVudCBhcyBIVE1MRWxlbWVudCB8IG51bGwpPy5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtY2hhbmdlcy1mb2N1c10nKT8uZGF0YXNldC5jaGFuZ2VzRm9jdXM7XG4gICAgdG9wLmVtcHR5KCk7XG4gICAgY29uc3QgYmFyID0gdG9wLmNyZWF0ZURpdih7IGNsczogJ2NoYW5nZXMtYmFyJyB9KTtcbiAgICBpZiAobmFtZXMuc2l6ZSkge1xuICAgICAgY29uc3QgcGljayA9IHVpLmRyb3Bkb3duKGJhciwge1xuICAgICAgICBvcHRpb25zOiBbLi4ubmFtZXNdLm1hcCgoW3ZhbHVlLCB0ZXh0XSkgPT4gKHsgdmFsdWUsIHRleHQgfSkpLFxuICAgICAgICB2YWx1ZTogY29weSxcbiAgICAgICAgbGFiZWw6ICdDb3B5IG9mIHRoZSBwcm9qZWN0JyxcbiAgICAgICAgY29tcGFjdDogdHJ1ZSxcbiAgICAgICAgb25DaGFuZ2U6IChwYXRoKSA9PiB2b2lkIHRoaXMubGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1RZUEUsIGFjdGl2ZTogdHJ1ZSwgc3RhdGU6IHsgY29weTogcGF0aCB9IH0pLFxuICAgICAgfSk7XG4gICAgICBwaWNrLmVsLmRhdGFzZXQuY2hhbmdlc0ZvY3VzID0gJ2NvcHknO1xuICAgICAgc2V0VG9vbHRpcChwaWNrLmVsLCBuYW1lcy5nZXQoY29weSkgPz8gJycpO1xuICAgIH1cbiAgICBjb25zdCBhZ2FpbiA9IHVpLmJ1dHRvbihiYXIsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiAncmVmcmVzaC1jdycsIGxhYmVsOiAnUmVhZCBhZ2FpbicsIGRpc2FibGVkOiBidXN5LCBvbkNsaWNrOiAoKSA9PiB0aGlzLnJlYWRBZ2FpbigpIH0pO1xuICAgIGFnYWluLmVsLmFkZENsYXNzKCdjaGFuZ2VzLWFnYWluJyk7XG4gICAgYWdhaW4uZWwuZGF0YXNldC5jaGFuZ2VzRm9jdXMgPSAnYWdhaW4nO1xuICAgIGlmIChzaG93bi5pcyA9PT0gJ2ZpbGVzJyAmJiBzaG93bi5jaGFuZ2VzLmZpbGVzLmxlbmd0aCkge1xuICAgICAgY29uc3QgeyBmaWxlcywgYWRkZWQsIHJlbW92ZWQsIGNvbW1pdHMgfSA9IHNob3duLmNoYW5nZXM7XG4gICAgICBjb25zdCBzdW0gPSB0b3AuY3JlYXRlRGl2KHsgY2xzOiAnY2hhbmdlcy1zdW0nIH0pO1xuICAgICAgY29uc3Qgb3duID0gIXNob3duLmNvcHkucHJvamVjdCAmJiBjb21taXRzID09PSBudWxsID8gJ25vdCBjb21taXR0ZWQnIDogY29tbWl0cyA/IG1hbnkoY29tbWl0cywgJ2NvbW1pdCcpIDogJyc7XG4gICAgICBmb3IgKGNvbnN0IHRleHQgb2YgW21hbnkoZmlsZXMubGVuZ3RoLCAnZmlsZScpLCBjb3VudHMoYWRkZWQsIHJlbW92ZWQpLCBvd25dKSBpZiAodGV4dCkgc3VtLmNyZWF0ZVNwYW4oeyB0ZXh0IH0pO1xuICAgIH1cbiAgICBpZiAoZm9jdXNlZCkgdG9wLnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KGBbZGF0YS1jaGFuZ2VzLWZvY3VzPVwiJHtmb2N1c2VkfVwiXWApPy5mb2N1cyh7IHByZXZlbnRTY3JvbGw6IHRydWUgfSk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdGaWxlcyhib2R5OiBIVE1MRWxlbWVudCwgZnJvbTogbnVtYmVyLCBkcmF3bjogUmVhZG9ubHlNYXA8c3RyaW5nLCBudW1iZXI+KTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2hvd24uaXMgIT09ICdmaWxlcycpIHJldHVybjtcbiAgICBjb25zdCB7IGNvcHksIGNoYW5nZXMgfSA9IHRoaXMuc2hvd247XG4gICAgY29uc3Qga2VwdCA9IHRoaXMua2VwdE9mKGNvcHkucGF0aCk7XG4gICAgY29uc3QgdG8gPSBrZXB0Py5saW1pdCA/PyBGSUxFUztcbiAgICBmb3IgKGNvbnN0IGZpbGUgb2YgY2hhbmdlcy5maWxlcy5zbGljZShmcm9tLCB0bykpIHRoaXMuZHJhd0ZpbGUoYm9keSwgZmlsZSwgZHJhd24uZ2V0KGZpbGUua2V5KSA/PyAwKTtcbiAgICBjb25zdCBsZWZ0ID0gY2hhbmdlcy5maWxlcy5sZW5ndGggLSB0bztcbiAgICBpZiAobGVmdCA8PSAwKSByZXR1cm47XG4gICAgY29uc3QgbW9yZSA9IHVpLmJ1dHRvbihib2R5LCB7XG4gICAgICB0ZXh0OiBgU2hvdyAke21hbnkoTWF0aC5taW4oRklMRVMsIGxlZnQpLCAnbW9yZSBmaWxlJyl9YCxcbiAgICAgIGljb246ICdjaGV2cm9uLWRvd24nLFxuICAgICAgb25DbGljazogKCkgPT4ge1xuICAgICAgICBtb3JlLmVsLnJlbW92ZSgpO1xuICAgICAgICBpZiAoa2VwdCkga2VwdC5saW1pdCA9IHRvICsgRklMRVM7XG4gICAgICAgIHRoaXMuZHJhd0ZpbGVzKGJvZHksIHRvLCBuZXcgTWFwKCkpO1xuICAgICAgICAvLyBUaGUgYnV0dG9uIHRoYXQgaGFkIHRoZSBmb2N1cyBpcyBnb25lOiB0aGUgZmlyc3QgZmlsZSBpdCBicm91Z2h0IHRha2VzIGl0LlxuICAgICAgICBib2R5LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCdbZGF0YS1maWxlXSA+IC5oZWwtY2FyZC1oZWFkJylbdG9dPy5mb2N1cyh7IHByZXZlbnRTY3JvbGw6IHRydWUgfSk7XG4gICAgICB9LFxuICAgIH0pO1xuICAgIG1vcmUuZWwuYWRkQ2xhc3MoJ2NoYW5nZXMtbW9yZScpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3RmlsZShib2R5OiBIVE1MRWxlbWVudCwgZmlsZTogRmlsZUNoYW5nZSwgZHJhd246IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnNob3duLmlzICE9PSAnZmlsZXMnKSByZXR1cm47XG4gICAgY29uc3QgeyBzaG93biB9ID0gdGhpcztcbiAgICBjb25zdCBsaW5lcyA9IHNob3duLmxpbmVzLmdldChmaWxlLmtleSk7XG4gICAgY29uc3QgY2FyZCA9IHVpLmRpc2Nsb3N1cmUoYm9keSwge1xuICAgICAgdGl0bGU6IGZpbGUucGF0aCxcbiAgICAgIGNvbXBhY3Q6IHRydWUsXG4gICAgICBzdW1tYXJ5OiBmaWxlLmNsb3NlZCA/PyBjb3VudHMoZmlsZS5hZGRlZCwgZmlsZS5yZW1vdmVkKSxcbiAgICAgIG9wZW46IGxpbmVzICE9PSB1bmRlZmluZWQsXG4gICAgICBvblRvZ2dsZTogKG9wZW4pID0+IHZvaWQgKGZpbGUuY2xvc2VkIHx8IHRvZ2dsZShvcGVuKSksXG4gICAgfSk7XG4gICAgY2FyZC5lbC5kYXRhc2V0LmZpbGUgPSBmaWxlLmtleTtcbiAgICBjb25zdCB7IGljb24sIGxhYmVsIH0gPSBJQ09OW2ZpbGUua2luZF07XG4gICAgY29uc3Qgc2F5cyA9IGZpbGUuZnJvbSA/IGBSZW5hbWVkIGZyb20gJHtmaWxlLmZyb219YCA6IGxhYmVsO1xuICAgIGNvbnN0IHNpZ24gPSBjYXJkLmxlYWQuY3JlYXRlU3Bhbih7IGF0dHI6IHsgcm9sZTogJ2ltZycsICdhcmlhLWxhYmVsJzogc2F5cyB9IH0pO1xuICAgIHNldEljb24oc2lnbiwgaWNvbik7XG4gICAgc2V0VG9vbHRpcChzaWduLCBzYXlzKTtcbiAgICBpZiAoZmlsZS5jbG9zZWQpIHtcbiAgICAgIC8vIE5vdGhpbmcgdG8gb3Blbiwgc28gaXRzIGhlYWQgaXMgbm90IGEgYnV0dG9uLlxuICAgICAgY2FyZC5lbC5hZGRDbGFzcygnY2hhbmdlcy1jbG9zZWQnKTtcbiAgICAgIGZvciAoY29uc3QgYSBvZiBbJ3JvbGUnLCAndGFiaW5kZXgnLCAnYXJpYS1leHBhbmRlZCcsICdhcmlhLWNvbnRyb2xzJ10pIGNhcmQuaGVhZC5yZW1vdmVBdHRyaWJ1dGUoYSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IGZpbGwgPSAoZ290OiBMaW5lcykgPT4ge1xuICAgICAgY2FyZC5ib2R5LmVtcHR5KCk7XG4gICAgICBpZiAodHlwZW9mIGdvdCA9PT0gJ3N0cmluZycpIHJldHVybiB2b2lkIHVpLmVycm9yU3RhdGUoY2FyZC5ib2R5LCBnb3QsIHVuZGVmaW5lZCwgeyB2YXJpYW50OiAnaW5saW5lJyB9KTtcbiAgICAgIGlmIChmaWxlLmZyb20pIGNhcmQuYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdjaGFuZ2VzLW5vdGUnLCB0ZXh0OiBgUmVuYW1lZCBmcm9tICR7ZmlsZS5mcm9tfWAgfSk7XG4gICAgICBpZiAoZ290Py5zb21lKChsKSA9PiBsLmtpbmQgIT09ICdnYXAnKSkgdWkuZGlmZihjYXJkLmJvZHkuY3JlYXRlRGl2KHsgY2xzOiAnY2hhbmdlcy1jb2RlJyB9KSwgZ290LCB7IGxhYmVsOiBgQ2hhbmdlZCBsaW5lcywgJHtmaWxlLnBhdGh9YCwgbGltaXQ6IE1hdGgubWF4KDIwMCwgZHJhd24pIH0pO1xuICAgICAgZWxzZSBpZiAoIWZpbGUuZnJvbSkgY2FyZC5ib2R5LmNyZWF0ZURpdih7IGNsczogJ2NoYW5nZXMtbm90ZScsIHRleHQ6IGdvdCA9PT0gbnVsbCA/ICdOb3QgdGV4dCcgOiBmaWxlLmtpbmQgPT09ICdjaGFuZ2VkJyA/ICdObyBsaW5lcyBjaGFuZ2VkLicgOiAnVGhpcyBmaWxlIGlzIGVtcHR5LicgfSk7XG4gICAgfTtcbiAgICBpZiAobGluZXMgIT09IHVuZGVmaW5lZCkgZmlsbChsaW5lcyk7XG4gICAgY29uc3QgdG9nZ2xlID0gYXN5bmMgKG9wZW46IGJvb2xlYW4pOiBQcm9taXNlPHZvaWQ+ID0+IHtcbiAgICAgIGNvbnN0IGtlZXAgPSB0aGlzLmtlcHRPZihzaG93bi5jb3B5LnBhdGgpO1xuICAgICAgY2FyZC5zZXRPcGVuKG9wZW4pO1xuICAgICAgaWYgKCFvcGVuKSB7XG4gICAgICAgIGtlZXA/Lm9wZW4uZGVsZXRlKGZpbGUua2V5KTtcbiAgICAgICAgc2hvd24ubGluZXMuZGVsZXRlKGZpbGUua2V5KTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAga2VlcD8ub3Blbi5hZGQoZmlsZS5rZXkpO1xuICAgICAgY2FyZC5ib2R5LmVtcHR5KCk7XG4gICAgICB1aS5sb2FkaW5nU3RhdGUoY2FyZC5ib2R5LCAnUmVhZGluZyB0aGUgbGluZXNcdTIwMjYnKTtcbiAgICAgIGNvbnN0IGdvdCA9IGF3YWl0IHJlYWRMaW5lcyhydW5Db21tYW5kLCBzaG93bi5jb3B5LCBzaG93bi5jaGFuZ2VzLmJhc2UsIGZpbGUpLmNhdGNoKHdvcmRzKTtcbiAgICAgIC8vIENsb3NlZCwgb3IgcmVhZCBhZ2FpbiwgbWVhbndoaWxlLlxuICAgICAgaWYgKHRoaXMuc2hvd24gIT09IHNob3duIHx8ICFrZWVwPy5vcGVuLmhhcyhmaWxlLmtleSkpIHJldHVybjtcbiAgICAgIC8vIFRoZSB3aG9sZSB3b3JrdHJlZSB3ZW50IGF3YXkgd2hpbGUgaXQgd2FzIG9uIHNob3cuXG4gICAgICBpZiAodHlwZW9mIGdvdCA9PT0gJ3N0cmluZycgJiYgIWV4aXN0c1N5bmMoc2hvd24uY29weS5wYXRoKSkgcmV0dXJuIHRoaXMucmVhZEFnYWluKCk7XG4gICAgICBzaG93bi5saW5lcy5zZXQoZmlsZS5rZXksIGdvdCk7XG4gICAgICBmaWxsKGdvdCk7XG4gICAgfTtcbiAgfVxufVxuIiwgIi8vIFJ1bnMgZ2l0LCBsc29mLCBmaW5kIGFuZCBkdSB3aXRob3V0IGEgc2hlbGwuIEFuIGFwcCBvcGVuZWQgZnJvbSB0aGUgRmluZGVyIGRvZXMgbm90IGluaGVyaXQgdGhlIGxvZ2luIFBBVEgsIHNvIHRoZVxuLy8gdXN1YWwgcGxhY2VzIHRoZXNlIGxpdmUgYXJlIGFkZGVkIGFmdGVyIGl0LlxuaW1wb3J0IHsgZXhlY0ZpbGUgfSBmcm9tICdjaGlsZF9wcm9jZXNzJztcblxuZXhwb3J0IGludGVyZmFjZSBSYW4ge1xuICBjb2RlOiBudW1iZXI7XG4gIHN0ZG91dDogc3RyaW5nO1xuICBzdGRlcnI6IHN0cmluZztcbn1cbmV4cG9ydCBpbnRlcmZhY2UgUnVuT3B0aW9ucyB7XG4gIC8qKiAwIGZvciBubyBsaW1pdC4gKi9cbiAgdGltZW91dD86IG51bWJlcjtcbiAgLyoqIEVuZHMgdGhlIHByb2dyYW0gZWFybHkuICovXG4gIHNpZ25hbD86IEFib3J0U2lnbmFsO1xufVxuZXhwb3J0IHR5cGUgUnVuID0gKGNtZDogc3RyaW5nLCBhcmdzOiBzdHJpbmdbXSwgY3dkOiBzdHJpbmcsIG8/OiBSdW5PcHRpb25zKSA9PiBQcm9taXNlPFJhbj47XG5cbmNvbnN0IEVYVFJBX1BBVEggPSBbJy9vcHQvaG9tZWJyZXcvYmluJywgJy91c3IvbG9jYWwvYmluJywgJy91c3IvYmluJywgJy9iaW4nLCAnL3Vzci9zYmluJ107XG5cbi8qKiBUaGUgZW52aXJvbm1lbnQgd2l0aG91dCB3aGF0IHdvdWxkIHBvaW50IGdpdCBhdCBhbm90aGVyIHJlcG9zaXRvcnkgdGhhbiB0aGUgZm9sZGVyIGl0IHJ1bnMgaW4uICovXG5mdW5jdGlvbiBnaXRFbnYoZW52OiBOb2RlSlMuUHJvY2Vzc0Vudik6IE5vZGVKUy5Qcm9jZXNzRW52IHtcbiAgY29uc3QgeyBHSVRfRElSOiBfZCwgR0lUX1dPUktfVFJFRTogX3csIEdJVF9JTkRFWF9GSUxFOiBfaSwgR0lUX0NPTU1PTl9ESVI6IF9jLCBHSVRfT0JKRUNUX0RJUkVDVE9SWTogX28sIEdJVF9OQU1FU1BBQ0U6IF9uLCBHSVRfUFJFRklYOiBfcCwgLi4ucmVzdCB9ID0gZW52O1xuICBjb25zdCBQQVRIID0gW2Vudi5QQVRILCAuLi5FWFRSQV9QQVRIXS5maWx0ZXIoQm9vbGVhbikuam9pbignOicpO1xuICByZXR1cm4geyAuLi5yZXN0LCBQQVRILCBMQ19BTEw6ICdDJywgR0lUX09QVElPTkFMX0xPQ0tTOiAnMCcsIEdJVF9URVJNSU5BTF9QUk9NUFQ6ICcwJyB9O1xufVxuXG4vKiogTmV2ZXIgcmVqZWN0czogYSBwcm9ncmFtIHRoYXQgZGlkIG5vdCBydW4sIHdhcyBjdXQgb2ZmIG9yIHdhcyBlbmRlZCBoYXMgdGhlIGNvZGUgLTEuICovXG5leHBvcnQgZnVuY3Rpb24gcnVuQ29tbWFuZChjbWQ6IHN0cmluZywgYXJnczogc3RyaW5nW10sIGN3ZDogc3RyaW5nLCBvOiBSdW5PcHRpb25zID0ge30sIGVudjogTm9kZUpTLlByb2Nlc3NFbnYgPSBwcm9jZXNzLmVudik6IFByb21pc2U8UmFuPiB7XG4gIGNvbnN0IGFsbCA9IGNtZCA9PT0gJ2dpdCcgPyBbJy1jJywgJ2NvcmUuZnNtb25pdG9yPWZhbHNlJywgJy1jJywgJ2NvcmUudW50cmFja2VkQ2FjaGU9ZmFsc2UnLCAuLi5hcmdzXSA6IGFyZ3M7XG4gIHJldHVybiBuZXcgUHJvbWlzZSgocmVzb2x2ZSkgPT4ge1xuICAgIHRyeSB7XG4gICAgICBleGVjRmlsZShjbWQsIGFsbCwgeyBjd2QsIHRpbWVvdXQ6IG8udGltZW91dCA/PyA2MF8wMDAsIHNpZ25hbDogby5zaWduYWwsIG1heEJ1ZmZlcjogMjU2ICogMTAyNCAqIDEwMjQsIGVudjogZ2l0RW52KGVudikgfSwgKGVyciwgc3Rkb3V0LCBzdGRlcnIpID0+IHtcbiAgICAgICAgY29uc3QgY29kZSA9ICFlcnIgPyAwIDogdHlwZW9mIGVyci5jb2RlID09PSAnbnVtYmVyJyA/IGVyci5jb2RlIDogLTE7XG4gICAgICAgIHJlc29sdmUoeyBjb2RlLCBzdGRvdXQ6IFN0cmluZyhzdGRvdXQgPz8gJycpLCBzdGRlcnI6IFN0cmluZyhzdGRlcnIgfHwgZXJyPy5tZXNzYWdlIHx8ICcnKSB9KTtcbiAgICAgIH0pO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIHJlc29sdmUoeyBjb2RlOiAtMSwgc3Rkb3V0OiAnJywgc3RkZXJyOiBlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSkgfSk7XG4gICAgfVxuICB9KTtcbn1cbiIsICIvLyBXaGF0IGNoYW5nZWQgaW4gb25lIGNvcHkgb2YgdGhlIHByb2plY3QsIHJlYWQgd2l0aCBnaXQuIE5vdGhpbmcgaGVyZSB3cml0ZXM6IG9ubHkgY29tbWFuZHMgdGhhdCByZWFkIGFyZSBydW4uXG5pbXBvcnQgeyBjb25zdGFudHMgfSBmcm9tICdmcyc7XG5pbXBvcnQgeyBsc3RhdCwgb3BlbiwgcmVhZEZpbGUsIHJlYWRsaW5rIH0gZnJvbSAnZnMvcHJvbWlzZXMnO1xuaW1wb3J0IHsgZGV2TnVsbCB9IGZyb20gJ29zJztcbmltcG9ydCB7IGpvaW4gfSBmcm9tICdwYXRoJztcbmltcG9ydCB0eXBlIHsgRGlmZkxpbmUgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBjb21taXRPZiB9IGZyb20gJy4uLy4uL3dvcmt0cmVlcy9zcmMvZ2l0JztcbmltcG9ydCB0eXBlIHsgUmFuLCBSdW4gfSBmcm9tICcuLi8uLi93b3JrdHJlZXMvc3JjL3J1bic7XG5pbXBvcnQgeyBwb29sLCB0eXBlIENvcHkgfSBmcm9tICcuL2NvcGllcyc7XG5pbXBvcnQgeyBwYXJzZURpZmYsIHNwbGl0LCB3aG9sZSB9IGZyb20gJy4vbGluZXMnO1xuXG5leHBvcnQgdHlwZSBLaW5kID0gJ25ldycgfCAnY2hhbmdlZCcgfCAnZGVsZXRlZCcgfCAncmVuYW1lZCc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgRmlsZUNoYW5nZSB7XG4gIC8qKiBUZWxscyB0aGUgcm93cyBhcGFydDogdGhlIHBhdGgsIGJ1dCBmb3IgYSBmaWxlIGdpdCBmb3Jnb3QgdGhhdCBpcyBzdGlsbCB0aGVyZSwgd2hpY2ggaGFzIHR3byByb3dzLiAqL1xuICBrZXk6IHN0cmluZztcbiAgcGF0aDogc3RyaW5nO1xuICAvKiogV2hlcmUgYSByZW5hbWVkIGZpbGUgd2FzLiAqL1xuICBmcm9tPzogc3RyaW5nO1xuICBraW5kOiBLaW5kO1xuICBhZGRlZDogbnVtYmVyO1xuICByZW1vdmVkOiBudW1iZXI7XG4gIC8qKiBXaHkgaXRzIGxpbmVzIGNhbm5vdCBiZSBzaG93bi4gKi9cbiAgY2xvc2VkPzogJ05vdCB0ZXh0JyB8ICdBbm90aGVyIHJlcG9zaXRvcnknO1xuICAvKiogTm90IGluIGdpdCB5ZXQuICovXG4gIHVudHJhY2tlZD86IGJvb2xlYW47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ2hhbmdlcyB7XG4gIC8qKiBUaGUgY29tbWl0LCBvciB0aGUgZW1wdHkgdHJlZSwgdGhlIGZpbGVzIGFyZSBjb21wYXJlZCB3aXRoLiAqL1xuICBiYXNlOiBzdHJpbmc7XG4gIGZpbGVzOiBGaWxlQ2hhbmdlW107XG4gIGFkZGVkOiBudW1iZXI7XG4gIHJlbW92ZWQ6IG51bWJlcjtcbiAgLyoqIENvbW1pdHMgc2luY2UgdGhlIGNvcHkgbGVmdCB0aGUgbWFpbiBicmFuY2g7IG51bGwgd2hlbiBpdCBpcyBjb21wYXJlZCB3aXRoIGl0cyBvd24gbGFzdCBjb21taXQuICovXG4gIGNvbW1pdHM6IG51bWJlciB8IG51bGw7XG59XG5cbi8qKiBBcyB0aGUgc2Vzc2lvbidzIGRldGFpbHMgZmluZCBpdCAoYGNvbnRleHQtZ2l0LnRzYCBpbiB0aGUgaGVsZW5pdGUgcmVwb3NpdG9yeSkuICovXG5jb25zdCBNQUlOID0gWydvcmlnaW4vbWFpbicsICdtYWluJywgJ29yaWdpbi9tYXN0ZXInLCAnbWFzdGVyJ107XG4vKiogQSBmaWxlIHdpdGggbW9yZSBieXRlcyB0aGFuIHRoaXMgaXMgbm90IG9wZW5lZC4gKi9cbmNvbnN0IExBUkdFU1QgPSAyMCAqIDEwMjQgKiAxMDI0O1xuZXhwb3J0IGNvbnN0IFRPT19MQVJHRSA9ICdUaGlzIGZpbGUgaXMgdG9vIGxhcmdlIHRvIHNob3cuJztcbi8vIFRoZSB1c2VyJ3Mgb3duIHNldHRpbmdzIG11c3Qgbm90IGNoYW5nZSB3aGF0IGNvbWVzIG91dC5cbmNvbnN0IERJRkYgPSBbJ2RpZmYnLCAnLS1uby1leHQtZGlmZicsICctLW5vLXRleHRjb252JywgJy0tbm8tY29sb3InLCAnLU0nXTtcbmNvbnN0IFJFUE9TSVRPUlkgPSAnMTYwMDAwJztcblxuZnVuY3Rpb24gc2FpZChyOiBSYW4pOiBzdHJpbmcge1xuICBpZiAoci5jb2RlID09PSAwKSByZXR1cm4gci5zdGRvdXQ7XG4gIHRocm93IG5ldyBFcnJvcigvbWF4QnVmZmVyLy50ZXN0KHIuc3RkZXJyKSA/IFRPT19MQVJHRSA6IHIuc3RkZXJyLnRyaW0oKSB8fCAnZ2l0IGZhaWxlZC4nKTtcbn1cblxuLyoqIFdoYXQgdGhlIGNvcHkgaXMgY29tcGFyZWQgd2l0aC4gKi9cbmFzeW5jIGZ1bmN0aW9uIGJhc2VPZihydW46IFJ1biwgY29weTogQ29weSk6IFByb21pc2U8eyBiYXNlOiBzdHJpbmc7IGNvbW1pdHM6IG51bWJlciB8IG51bGwgfT4ge1xuICBjb25zdCB7IHBhdGggfSA9IGNvcHk7XG4gIGNvbnN0IGhlYWQgPSBhd2FpdCBjb21taXRPZihydW4sIHBhdGgsICdIRUFEJyk7XG4gIC8vIE5vIGNvbW1pdCB5ZXQ6IGV2ZXJ5IGZpbGUgaXMgbmV3LiBXaXRob3V0IC13IHRoaXMgb25seSBjb21wdXRlcyB0aGUgZW1wdHkgdHJlZSdzIG5hbWUuXG4gIGlmICghaGVhZCkgcmV0dXJuIHsgYmFzZTogc2FpZChhd2FpdCBydW4oJ2dpdCcsIFsnaGFzaC1vYmplY3QnLCAnLXQnLCAndHJlZScsIGRldk51bGxdLCBwYXRoKSkudHJpbSgpLCBjb21taXRzOiBudWxsIH07XG4gIGlmICghY29weS5wcm9qZWN0KSB7XG4gICAgZm9yIChjb25zdCBuYW1lIG9mIE1BSU4pIHtcbiAgICAgIGlmICghKGF3YWl0IGNvbW1pdE9mKHJ1biwgcGF0aCwgbmFtZSkpKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGxlZnQgPSBhd2FpdCBydW4oJ2dpdCcsIFsnbWVyZ2UtYmFzZScsIG5hbWUsICdIRUFEJ10sIHBhdGgpO1xuICAgICAgaWYgKGxlZnQuY29kZSAhPT0gMCkgYnJlYWs7XG4gICAgICBjb25zdCBiYXNlID0gbGVmdC5zdGRvdXQudHJpbSgpO1xuICAgICAgcmV0dXJuIHsgYmFzZSwgY29tbWl0czogTnVtYmVyKHNhaWQoYXdhaXQgcnVuKCdnaXQnLCBbJ3Jldi1saXN0JywgJy0tY291bnQnLCBgJHtiYXNlfS4uSEVBRGBdLCBwYXRoKSkudHJpbSgpKSB8fCAwIH07XG4gICAgfVxuICB9XG4gIHJldHVybiB7IGJhc2U6IGhlYWQsIGNvbW1pdHM6IG51bGwgfTtcbn1cblxuLyoqIFJlYWRzIGBnaXQgZGlmZiAtLXJhdyAtLW51bXN0YXQgLXpgOiBmaXJzdCBhIGxpc3Qgb2Ygd2hhdCBoYXBwZW5lZCB0byBlYWNoIGZpbGUsIHRoZW4gaXRzIGNvdW50cy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUxpc3Qob3V0OiBzdHJpbmcpOiBGaWxlQ2hhbmdlW10ge1xuICBjb25zdCBmaWxlcyA9IG5ldyBNYXA8c3RyaW5nLCBGaWxlQ2hhbmdlPigpO1xuICBjb25zdCBmaWVsZHMgPSBvdXQuc3BsaXQoJ1xcMCcpO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IGZpZWxkcy5sZW5ndGg7IGkrKykge1xuICAgIGNvbnN0IGZpZWxkID0gZmllbGRzW2ldITtcbiAgICBjb25zdCByYXcgPSAvXjooXFxkKykgKFxcZCspIFxcUysgXFxTKyAoW0EtWl0pXFxkKiQvLmV4ZWMoZmllbGQpO1xuICAgIGlmIChyYXcpIHtcbiAgICAgIGNvbnN0IFssIHdhcywgaXMsIGxldHRlcl0gPSByYXc7XG4gICAgICBjb25zdCBmcm9tID0gbGV0dGVyID09PSAnUicgPyBmaWVsZHNbKytpXSA6IHVuZGVmaW5lZDtcbiAgICAgIGNvbnN0IHBhdGggPSBmaWVsZHNbKytpXSE7XG4gICAgICAvLyBBIGZpbGUgaW4gYW4gdW5maW5pc2hlZCBtZXJnZSBpcyBsaXN0ZWQgdHdpY2UsIGFuZCB0aGUgb3RoZXIgZW50cnkgc2F5cyBtb3JlLlxuICAgICAgaWYgKGxldHRlciA9PT0gJ1UnICYmIGZpbGVzLmhhcyhwYXRoKSkgY29udGludWU7XG4gICAgICBjb25zdCBraW5kOiBLaW5kID0gbGV0dGVyID09PSAnQScgPyAnbmV3JyA6IGxldHRlciA9PT0gJ0QnID8gJ2RlbGV0ZWQnIDogbGV0dGVyID09PSAnUicgPyAncmVuYW1lZCcgOiAnY2hhbmdlZCc7XG4gICAgICBmaWxlcy5zZXQocGF0aCwgeyBrZXk6IHBhdGgsIHBhdGgsIGtpbmQsIGFkZGVkOiAwLCByZW1vdmVkOiAwLCAuLi4oZnJvbSA/IHsgZnJvbSB9IDoge30pLCAuLi4od2FzID09PSBSRVBPU0lUT1JZIHx8IGlzID09PSBSRVBPU0lUT1JZID8geyBjbG9zZWQ6ICdBbm90aGVyIHJlcG9zaXRvcnknIGFzIGNvbnN0IH0gOiB7fSkgfSk7XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgY29uc3QgY291bnRzID0gL14oXFxkK3wtKVxcdChcXGQrfC0pXFx0KFtcXHNcXFNdKikkLy5leGVjKGZpZWxkKTtcbiAgICBpZiAoIWNvdW50cykgY29udGludWU7XG4gICAgLy8gQSByZW5hbWVkIGZpbGUgbGVhdmVzIHRoZSBwYXRoIGVtcHR5OyBpdHMgb2xkIGFuZCBuZXcgb25lcyBmb2xsb3cuXG4gICAgaWYgKCFjb3VudHNbM10pIGkgKz0gMjtcbiAgICBjb25zdCBmaWxlID0gZmlsZXMuZ2V0KGNvdW50c1szXSB8fCBmaWVsZHNbaV0hKTtcbiAgICBpZiAoIWZpbGUpIGNvbnRpbnVlO1xuICAgIGlmIChjb3VudHNbMV0gPT09ICctJykgZmlsZS5jbG9zZWQgPz89ICdOb3QgdGV4dCc7XG4gICAgZWxzZSB7XG4gICAgICBmaWxlLmFkZGVkID0gTWF0aC5tYXgoZmlsZS5hZGRlZCwgTnVtYmVyKGNvdW50c1sxXSkpO1xuICAgICAgZmlsZS5yZW1vdmVkID0gTWF0aC5tYXgoZmlsZS5yZW1vdmVkLCBOdW1iZXIoY291bnRzWzJdKSk7XG4gICAgfVxuICB9XG4gIHJldHVybiBbLi4uZmlsZXMudmFsdWVzKCldO1xufVxuXG4vKiogQXMgZ2l0IHRlbGxzIGEgYmluYXJ5IGZpbGU6IGEgTlVMIG5lYXIgaXRzIHN0YXJ0LiAqL1xuY29uc3QgaXNCaW5hcnkgPSAoYjogQnVmZmVyKSA9PiBiLnN1YmFycmF5KDAsIDgwMDApLmluY2x1ZGVzKDApO1xuXG4vKiogSG93IG1hbnkgbGluZXMgYSBmaWxlIGhhcywgb3IgbnVsbCB3aGVuIGl0IGlzIG5vdCB0ZXh0LiBJdCBpcyByZWFkIGluIHBhcnRzLCBhcyBpdCBjYW4gYmUgb2YgYW55IHNpemUuICovXG5hc3luYyBmdW5jdGlvbiBjb3VudExpbmVzKHBhdGg6IHN0cmluZyk6IFByb21pc2U8bnVtYmVyIHwgbnVsbD4ge1xuICBjb25zdCBpbmZvID0gYXdhaXQgbHN0YXQocGF0aCk7XG4gIGlmIChpbmZvLmlzU3ltYm9saWNMaW5rKCkpIHJldHVybiAxO1xuICBpZiAoIWluZm8uaXNGaWxlKCkpIHJldHVybiBudWxsO1xuICBjb25zdCBmaWxlID0gYXdhaXQgb3BlbihwYXRoLCBjb25zdGFudHMuT19SRE9OTFkpO1xuICB0cnkge1xuICAgIGNvbnN0IHBhcnQgPSBCdWZmZXIuYWxsb2NVbnNhZmUoTWF0aC5taW4oaW5mby5zaXplICsgMSwgMjU2ICogMTAyNCkpO1xuICAgIGxldCBsaW5lcyA9IDA7XG4gICAgbGV0IGxhc3QgPSAxMDtcbiAgICBmb3IgKGxldCBmaXJzdCA9IHRydWU7IDsgZmlyc3QgPSBmYWxzZSkge1xuICAgICAgY29uc3QgeyBieXRlc1JlYWQgfSA9IGF3YWl0IGZpbGUucmVhZChwYXJ0LCAwLCBwYXJ0Lmxlbmd0aCwgbnVsbCk7XG4gICAgICBpZiAoIWJ5dGVzUmVhZCkgcmV0dXJuIGxhc3QgPT09IDEwID8gbGluZXMgOiBsaW5lcyArIDE7XG4gICAgICBjb25zdCByZWFkID0gcGFydC5zdWJhcnJheSgwLCBieXRlc1JlYWQpO1xuICAgICAgaWYgKGZpcnN0ICYmIGlzQmluYXJ5KHJlYWQpKSByZXR1cm4gbnVsbDtcbiAgICAgIGZvciAobGV0IGF0ID0gcmVhZC5pbmRleE9mKDEwKTsgYXQgPj0gMDsgYXQgPSByZWFkLmluZGV4T2YoMTAsIGF0ICsgMSkpIGxpbmVzKys7XG4gICAgICBsYXN0ID0gcmVhZFtieXRlc1JlYWQgLSAxXSE7XG4gICAgfVxuICB9IGZpbmFsbHkge1xuICAgIGF3YWl0IGZpbGUuY2xvc2UoKTtcbiAgfVxufVxuXG4vKiogVGhlIG5ldyBmaWxlcyBnaXQgZG9lcyBub3QgdHJhY2sgYW5kIGRvZXMgbm90IGlnbm9yZS4gKi9cbmFzeW5jIGZ1bmN0aW9uIHVudHJhY2tlZChydW46IFJ1biwgY29weTogQ29weSwgb3RoZXJzOiBSZWFkb25seVNldDxzdHJpbmc+KTogUHJvbWlzZTxGaWxlQ2hhbmdlW10+IHtcbiAgY29uc3Qgb3V0ID0gc2FpZChhd2FpdCBydW4oJ2dpdCcsIFsnbHMtZmlsZXMnLCAnLS1vdGhlcnMnLCAnLS1leGNsdWRlLXN0YW5kYXJkJywgJy16J10sIGNvcHkucGF0aCkpO1xuICBjb25zdCBwYXRocyA9IG91dC5zcGxpdCgnXFwwJykuZmlsdGVyKEJvb2xlYW4pO1xuICBjb25zdCBmaWxlcyA9IGF3YWl0IHBvb2wocGF0aHMsIDE2LCBhc3luYyAocGF0aCk6IFByb21pc2U8RmlsZUNoYW5nZSB8IG51bGw+ID0+IHtcbiAgICBjb25zdCBmaWxlOiBGaWxlQ2hhbmdlID0geyBrZXk6IHBhdGgsIHBhdGgsIGtpbmQ6ICduZXcnLCBhZGRlZDogMCwgcmVtb3ZlZDogMCwgdW50cmFja2VkOiB0cnVlIH07XG4gICAgLy8gR2l0IGxpc3RzIGEgcmVwb3NpdG9yeSBpbnNpZGUgdGhpcyBvbmUgYXMgYSBmb2xkZXIsIGFsc28gYSB3b3JrdHJlZSBvZiB0aGlzIG9uZS5cbiAgICBpZiAocGF0aC5lbmRzV2l0aCgnLycpKSByZXR1cm4gb3RoZXJzLmhhcyhqb2luKGNvcHkucGF0aCwgcGF0aCkucmVwbGFjZSgvW1xcXFwvXSQvLCAnJykpID8gbnVsbCA6IHsgLi4uZmlsZSwgcGF0aDogcGF0aC5zbGljZSgwLCAtMSksIGNsb3NlZDogJ0Fub3RoZXIgcmVwb3NpdG9yeScgfTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgbGluZXMgPSBhd2FpdCBjb3VudExpbmVzKGpvaW4oY29weS5wYXRoLCBwYXRoKSk7XG4gICAgICByZXR1cm4gbGluZXMgPT09IG51bGwgPyB7IC4uLmZpbGUsIGNsb3NlZDogJ05vdCB0ZXh0JyB9IDogeyAuLi5maWxlLCBhZGRlZDogbGluZXMgfTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICAvLyBHb25lIHNpbmNlIGdpdCBsaXN0ZWQgaXQuXG4gICAgICByZXR1cm4gKGUgYXMgTm9kZUpTLkVycm5vRXhjZXB0aW9uKS5jb2RlID09PSAnRU5PRU5UJyA/IG51bGwgOiBmaWxlO1xuICAgIH1cbiAgfSk7XG4gIHJldHVybiBmaWxlcy5maWx0ZXIoKGYpID0+IGYgIT09IG51bGwpO1xufVxuXG4vKiogRXZlcnkgZmlsZSB0aGF0IGNoYW5nZWQgaW4gYGNvcHlgLCBieSBwYXRoLiBgY29waWVzYCBhcmUgYWxsIGNvcGllcywgd2hpY2ggYXJlIG5vdCBmaWxlcyBvZiBvbmUgYW5vdGhlci4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiByZWFkQ2hhbmdlcyhydW46IFJ1biwgY29weTogQ29weSwgY29waWVzOiByZWFkb25seSBDb3B5W10pOiBQcm9taXNlPENoYW5nZXM+IHtcbiAgY29uc3QgeyBiYXNlLCBjb21taXRzIH0gPSBhd2FpdCBiYXNlT2YocnVuLCBjb3B5KTtcbiAgY29uc3QgW2xpc3RlZCwgZnJlc2hdID0gYXdhaXQgUHJvbWlzZS5hbGwoW1xuICAgIHJ1bignZ2l0JywgWy4uLkRJRkYsICctLXJhdycsICctLW51bXN0YXQnLCAnLXonLCBiYXNlLCAnLS0nXSwgY29weS5wYXRoKS50aGVuKChyKSA9PiBwYXJzZUxpc3Qoc2FpZChyKSkpLFxuICAgIHVudHJhY2tlZChydW4sIGNvcHksIG5ldyBTZXQoY29waWVzLm1hcCgoYykgPT4gYy5wYXRoKSkpLFxuICBdKTtcbiAgY29uc3Qga25vd24gPSBuZXcgU2V0KGxpc3RlZC5tYXAoKGYpID0+IGYua2V5KSk7XG4gIC8vIE9uZSBnaXQgd2FzIHRvbGQgdG8gZm9yZ2V0IGlzIGRlbGV0ZWQgdGhlcmUgYW5kIG5ldyBoZXJlLlxuICBjb25zdCBmaWxlcyA9IFsuLi5saXN0ZWQsIC4uLmZyZXNoLm1hcCgoZikgPT4gKGtub3duLmhhcyhmLmtleSkgPyB7IC4uLmYsIGtleTogYCR7Zi5rZXl9XFwwbmV3YCB9IDogZikpXS5zb3J0KChhLCBiKSA9PiAoYS5rZXkgPCBiLmtleSA/IC0xIDogMSkpO1xuICBjb25zdCBzdW0gPSAob2Y6ICdhZGRlZCcgfCAncmVtb3ZlZCcpID0+IGZpbGVzLnJlZHVjZSgobiwgZikgPT4gbiArIGZbb2ZdLCAwKTtcbiAgcmV0dXJuIHsgYmFzZSwgZmlsZXMsIGNvbW1pdHMsIGFkZGVkOiBzdW0oJ2FkZGVkJyksIHJlbW92ZWQ6IHN1bSgncmVtb3ZlZCcpIH07XG59XG5cbi8qKiBBIGZpbGUgYXMgaXQgaXMgb24gZGlzazsgYSBsaW5rIGlzIHRoZSBwYXRoIGl0IGxlYWRzIHRvLCBhcyBnaXQga2VlcHMgaXQuICovXG5hc3luYyBmdW5jdGlvbiBvbkRpc2socGF0aDogc3RyaW5nKTogUHJvbWlzZTxCdWZmZXI+IHtcbiAgY29uc3QgaW5mbyA9IGF3YWl0IGxzdGF0KHBhdGgpO1xuICBpZiAoaW5mby5pc1N5bWJvbGljTGluaygpKSByZXR1cm4gQnVmZmVyLmZyb20oYXdhaXQgcmVhZGxpbmsocGF0aCkpO1xuICBpZiAoaW5mby5zaXplID4gTEFSR0VTVCkgdGhyb3cgbmV3IEVycm9yKFRPT19MQVJHRSk7XG4gIHJldHVybiByZWFkRmlsZShwYXRoKTtcbn1cblxuLyoqIFRoZSBsaW5lcyBvZiBvbmUgZmlsZSwgb3IgbnVsbCB3aGVuIGl0IHR1cm5zIG91dCBub3QgdG8gYmUgdGV4dC4gUmVqZWN0cyB3aXRoIHdvcmRzIGZvciB0aGUgdXNlci4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiByZWFkTGluZXMocnVuOiBSdW4sIGNvcHk6IENvcHksIGJhc2U6IHN0cmluZywgZmlsZTogRmlsZUNoYW5nZSk6IFByb21pc2U8RGlmZkxpbmVbXSB8IG51bGw+IHtcbiAgY29uc3QgYmVmb3JlID0gYCR7YmFzZX06JHtmaWxlLmZyb20gPz8gZmlsZS5wYXRofWA7XG4gIGlmIChmaWxlLmtpbmQgPT09ICdkZWxldGVkJykge1xuICAgIGNvbnN0IHRleHQgPSBzYWlkKGF3YWl0IHJ1bignZ2l0JywgWydjYXQtZmlsZScsICdibG9iJywgYmVmb3JlXSwgY29weS5wYXRoKSk7XG4gICAgcmV0dXJuIHRleHQuc2xpY2UoMCwgODAwMCkuaW5jbHVkZXMoJ1xcMCcpID8gbnVsbCA6IHdob2xlKHRleHQsICdyZW1vdmVkJyk7XG4gIH1cbiAgY29uc3Qgbm93ID0gYXdhaXQgb25EaXNrKGpvaW4oY29weS5wYXRoLCBmaWxlLnBhdGgpKS5jYXRjaCgoZTogTm9kZUpTLkVycm5vRXhjZXB0aW9uKSA9PiB7XG4gICAgdGhyb3cgZS5jb2RlID09PSAnRU5PRU5UJyA/IG5ldyBFcnJvcignVGhpcyBmaWxlIGlzIG5vIGxvbmdlciB0aGVyZS4nKSA6IGU7XG4gIH0pO1xuICBpZiAoaXNCaW5hcnkobm93KSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IHRleHQgPSBub3cudG9TdHJpbmcoJ3V0ZjgnKTtcbiAgaWYgKGZpbGUua2luZCA9PT0gJ25ldycpIHJldHVybiB3aG9sZSh0ZXh0LCAnYWRkZWQnKTtcbiAgLy8gT25lIGJsb2IgYWdhaW5zdCBvbmUgZmlsZTogYSBwYXRoIGFsb25lIGNvdWxkIGFsc28gbWF0Y2ggdGhlIGZpbGVzIG9mIGEgZm9sZGVyIHdpdGggdGhhdCBuYW1lLlxuICBjb25zdCBvdXQgPSBzYWlkKGF3YWl0IHJ1bignZ2l0JywgWyctLWxpdGVyYWwtcGF0aHNwZWNzJywgLi4uRElGRiwgJy1VMycsIGJlZm9yZSwgJy0tJywgZmlsZS5wYXRoXSwgY29weS5wYXRoKSk7XG4gIHJldHVybiBwYXJzZURpZmYob3V0LCBzcGxpdCh0ZXh0KS5sZW5ndGgpO1xufVxuIiwgIi8vIFRoZSBsaXR0bGUgb2YgZ2l0IHRoYXQgdGhlIGxpc3Qgb2Ygd29ya3RyZWVzIHJlYWRzLlxuaW1wb3J0IHsgc3RhdFN5bmMgfSBmcm9tICdmcyc7XG5pbXBvcnQgeyBqb2luIH0gZnJvbSAncGF0aCc7XG5pbXBvcnQgdHlwZSB7IFJ1biB9IGZyb20gJy4vcnVuJztcblxuZXhwb3J0IGludGVyZmFjZSBXb3JrdHJlZSB7XG4gIHBhdGg6IHN0cmluZztcbiAgaGVhZDogc3RyaW5nO1xuICBicmFuY2g/OiBzdHJpbmc7XG4gIC8qKiBUaGUgbG9jaydzIHJlYXNvbiwgJycgd2l0aG91dCBvbmU7IGFic2VudCB3aGVuIHVubG9ja2VkLiAqL1xuICBsb2NrZWQ/OiBzdHJpbmc7XG4gIC8qKiBHaXQgbm8gbG9uZ2VyIGZpbmRzIGl0cyBmb2xkZXIuICovXG4gIGdvbmU/OiBib29sZWFuO1xufVxuXG5leHBvcnQgdHlwZSBMaXN0ZWQgPSB7IGxpc3Q6IFdvcmt0cmVlW10gfSB8IHsgbm9HaXQ6IHRydWUgfSB8IHsgZXJyb3I6IHN0cmluZyB9O1xuXG4vKiogVGhlIHdvcmt0cmVlcyBvZiB0aGUgcmVwb3NpdG9yeSBgZGlyYCBpcyBpbiwgdGhlIG1haW4gb25lIGZpcnN0LiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxpc3RXb3JrdHJlZXMocnVuOiBSdW4sIGRpcjogc3RyaW5nKTogUHJvbWlzZTxMaXN0ZWQ+IHtcbiAgY29uc3QgciA9IGF3YWl0IHJ1bignZ2l0JywgWyd3b3JrdHJlZScsICdsaXN0JywgJy0tcG9yY2VsYWluJywgJy16J10sIGRpcik7XG4gIGlmIChyLmNvZGUgIT09IDApIHtcbiAgICBpZiAoL25vdCBhIGdpdCByZXBvc2l0b3J5L2kudGVzdChyLnN0ZGVycikpIHJldHVybiB7IG5vR2l0OiB0cnVlIH07XG4gICAgcmV0dXJuIHsgZXJyb3I6IC9FTk9FTlQvLnRlc3Qoci5zdGRlcnIpID8gJ1wiZ2l0XCIgd2FzIG5vdCBmb3VuZC4gSW5zdGFsbCBnaXQuJyA6IHIuc3RkZXJyLnRyaW0oKSB8fCAnZ2l0IGZhaWxlZC4nIH07XG4gIH1cbiAgY29uc3Qgb3V0OiBXb3JrdHJlZVtdID0gW107XG4gIGZvciAoY29uc3QgZmllbGQgb2Ygci5zdGRvdXQuc3BsaXQoJ1xcMCcpKSB7XG4gICAgY29uc3QgYXQgPSBmaWVsZC5pbmRleE9mKCcgJyk7XG4gICAgY29uc3QgW2tleSwgdmFsdWVdID0gYXQgPCAwID8gW2ZpZWxkLCAnJ10gOiBbZmllbGQuc2xpY2UoMCwgYXQpLCBmaWVsZC5zbGljZShhdCArIDEpXTtcbiAgICBpZiAoa2V5ID09PSAnd29ya3RyZWUnKSBvdXQucHVzaCh7IHBhdGg6IHZhbHVlLCBoZWFkOiAnJyB9KTtcbiAgICBjb25zdCB3ID0gb3V0W291dC5sZW5ndGggLSAxXTtcbiAgICBpZiAoIXcpIGNvbnRpbnVlO1xuICAgIGlmIChrZXkgPT09ICdIRUFEJykgdy5oZWFkID0gdmFsdWU7XG4gICAgaWYgKGtleSA9PT0gJ2JyYW5jaCcpIHcuYnJhbmNoID0gdmFsdWUucmVwbGFjZSgvXnJlZnNcXC9oZWFkc1xcLy8sICcnKTtcbiAgICBpZiAoa2V5ID09PSAnbG9ja2VkJykgdy5sb2NrZWQgPSB2YWx1ZTtcbiAgICBpZiAoa2V5ID09PSAncHJ1bmFibGUnKSB3LmdvbmUgPSB0cnVlO1xuICB9XG4gIHJldHVybiB7IGxpc3Q6IG91dCB9O1xufVxuXG4vKiogVGhlIGNvbW1pdCBgcmVmYCBuYW1lcywgb3IgbnVsbC4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBjb21taXRPZihydW46IFJ1biwgZGlyOiBzdHJpbmcsIHJlZjogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmcgfCBudWxsPiB7XG4gIGNvbnN0IHIgPSBhd2FpdCBydW4oJ2dpdCcsIFsncmV2LXBhcnNlJywgJy1xJywgJy0tdmVyaWZ5JywgYCR7cmVmfV57Y29tbWl0fWBdLCBkaXIpO1xuICByZXR1cm4gci5jb2RlID09PSAwID8gci5zdGRvdXQudHJpbSgpIDogbnVsbDtcbn1cblxuLyoqIFdoZXRoZXIgYGNvbW1pdGAgaXMgYG9mYCBvciBvbmUgb2YgaXRzIGFuY2VzdG9yczsgZmFsc2UgdG9vIHdoZW4gZ2l0IGNhbm5vdCBzYXkuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gaXNBbmNlc3RvcihydW46IFJ1biwgZGlyOiBzdHJpbmcsIGNvbW1pdDogc3RyaW5nLCBvZjogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPiB7XG4gIHJldHVybiAoYXdhaXQgcnVuKCdnaXQnLCBbJ21lcmdlLWJhc2UnLCAnLS1pcy1hbmNlc3RvcicsIGNvbW1pdCwgb2ZdLCBkaXIpKS5jb2RlID09PSAwO1xufVxuXG4vKiogVGhlIGZvbGRlciBnaXQga2VlcHMgZm9yIHRoZSBjaGVja291dCBhdCBgZGlyYDogaXRzIEhFQUQsIGluZGV4IGFuZCwgZm9yIGEgd29ya3RyZWUsIGl0cyBzdWJtb2R1bGVzJyByZXBvc2l0b3JpZXMuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZ2l0RGlyKHJ1bjogUnVuLCBkaXI6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nIHwgbnVsbD4ge1xuICBjb25zdCByID0gYXdhaXQgcnVuKCdnaXQnLCBbJ3Jldi1wYXJzZScsICctLWFic29sdXRlLWdpdC1kaXInXSwgZGlyKTtcbiAgcmV0dXJuIHIuY29kZSA9PT0gMCA/IHIuc3Rkb3V0LnJlcGxhY2UoL1xcbiQvLCAnJykgOiBudWxsO1xufVxuXG4vKiogV2hlbiBpdCB3YXMgbGFzdCBjb21taXR0ZWQgaW4gb3Igc3dpdGNoZWQ6IGdpdCB3cml0ZXMgaXRzIGxvZyB0aGVuLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxhc3RBY3RpdmUocnVuOiBSdW4sIHBhdGg6IHN0cmluZyk6IFByb21pc2U8bnVtYmVyIHwgbnVsbD4ge1xuICBjb25zdCBkaXIgPSBhd2FpdCBnaXREaXIocnVuLCBwYXRoKTtcbiAgZm9yIChjb25zdCBmaWxlIG9mIGRpciA/IFsnbG9ncy9IRUFEJywgJ0hFQUQnXSA6IFtdKSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBzdGF0U3luYyhqb2luKGRpciEsIGZpbGUpKS5tdGltZU1zO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gVGhlIG5leHQgb25lLlxuICAgIH1cbiAgfVxuICByZXR1cm4gbnVsbDtcbn1cbiIsICIvLyBUaGUgY29waWVzIG9mIHRoZSBwcm9qZWN0IHdob3NlIGNoYW5nZXMgY2FuIGJlIHNob3duOiBpdHMgd29ya3RyZWVzIGFuZCB0aGUgcHJvamVjdCBpdHNlbGYuXG5pbXBvcnQgeyBleGlzdHNTeW5jIH0gZnJvbSAnZnMnO1xuaW1wb3J0IHsgYmFzZW5hbWUgfSBmcm9tICdwYXRoJztcbmltcG9ydCB7IGxhc3RBY3RpdmUsIGxpc3RXb3JrdHJlZXMgfSBmcm9tICcuLi8uLi93b3JrdHJlZXMvc3JjL2dpdCc7XG5pbXBvcnQgdHlwZSB7IFJ1biB9IGZyb20gJy4uLy4uL3dvcmt0cmVlcy9zcmMvcnVuJztcbmltcG9ydCB7IHRpY2tldHNPZiwgdHlwZSBUaWNrZXRzIH0gZnJvbSAnLi4vLi4vd29ya3RyZWVzL3NyYy9zb3J0JztcblxuZXhwb3J0IGludGVyZmFjZSBDb3B5IHtcbiAgcGF0aDogc3RyaW5nO1xuICAvKiogVGhlIGZvbGRlcidzIG5hbWUuICovXG4gIG5hbWU6IHN0cmluZztcbiAgLyoqIFRoZSBwcm9qZWN0IGl0c2VsZiwgbm90IGEgd29ya3RyZWUgb2YgaXQuICovXG4gIHByb2plY3Q6IGJvb2xlYW47XG59XG5leHBvcnQgdHlwZSBDb3BpZXMgPSB7IGxpc3Q6IENvcHlbXSB9IHwgeyBub0dpdDogdHJ1ZSB9IHwgeyBlcnJvcjogc3RyaW5nIH07XG5cbi8qKiBSdW5zIGBqb2JgIG9uIGVhY2ggb2YgYGl0ZW1zYCwgYHdpZHRoYCBhdCBvbmNlLCBhbmQgZ2l2ZXMgdGhlIHJlc3VsdHMgaW4gdGhlIGl0ZW1zJyBvcmRlci4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBwb29sPFQsIFI+KGl0ZW1zOiByZWFkb25seSBUW10sIHdpZHRoOiBudW1iZXIsIGpvYjogKGl0ZW06IFQpID0+IFByb21pc2U8Uj4pOiBQcm9taXNlPFJbXT4ge1xuICBjb25zdCBvdXQ6IFJbXSA9IG5ldyBBcnJheShpdGVtcy5sZW5ndGgpO1xuICBsZXQgbmV4dCA9IDA7XG4gIGNvbnN0IHdvcmtlciA9IGFzeW5jICgpID0+IHtcbiAgICBmb3IgKGxldCBpID0gbmV4dCsrOyBpIDwgaXRlbXMubGVuZ3RoOyBpID0gbmV4dCsrKSBvdXRbaV0gPSBhd2FpdCBqb2IoaXRlbXNbaV0hKTtcbiAgfTtcbiAgYXdhaXQgUHJvbWlzZS5hbGwoQXJyYXkuZnJvbSh7IGxlbmd0aDogTWF0aC5taW4od2lkdGgsIGl0ZW1zLmxlbmd0aCkgfSwgd29ya2VyKSk7XG4gIHJldHVybiBvdXQ7XG59XG5cbi8qKiBFdmVyeSBjb3B5IG9mIHRoZSByZXBvc2l0b3J5IGByb290YCBpcyBpbjogdGhlIHdvcmt0cmVlcywgbmV3ZXN0IHdvcmsgZmlyc3QsIHRoZW4gdGhlIHByb2plY3QuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbGlzdENvcGllcyhydW46IFJ1biwgcm9vdDogc3RyaW5nKTogUHJvbWlzZTxDb3BpZXM+IHtcbiAgY29uc3QgbGlzdGVkID0gYXdhaXQgbGlzdFdvcmt0cmVlcyhydW4sIHJvb3QpO1xuICBpZiAoISgnbGlzdCcgaW4gbGlzdGVkKSkgcmV0dXJuIGxpc3RlZDtcbiAgY29uc3QgW21haW4sIC4uLnJlc3RdID0gbGlzdGVkLmxpc3Q7XG4gIGNvbnN0IHRoZXJlID0gcmVzdC5maWx0ZXIoKHcpID0+ICF3LmdvbmUgJiYgZXhpc3RzU3luYyh3LnBhdGgpKTtcbiAgY29uc3QgZGF0ZWQgPSBhd2FpdCBwb29sKHRoZXJlLCA4LCBhc3luYyAodykgPT4gKHsgdywgYXQ6IChhd2FpdCBsYXN0QWN0aXZlKHJ1biwgdy5wYXRoKSkgPz8gMCB9KSk7XG4gIGRhdGVkLnNvcnQoKGEsIGIpID0+IGIuYXQgLSBhLmF0IHx8IGEudy5wYXRoLmxvY2FsZUNvbXBhcmUoYi53LnBhdGgpKTtcbiAgY29uc3QgY29weSA9IChwYXRoOiBzdHJpbmcsIHByb2plY3Q6IGJvb2xlYW4pOiBDb3B5ID0+ICh7IHBhdGgsIG5hbWU6IGJhc2VuYW1lKHBhdGgpLCBwcm9qZWN0IH0pO1xuICAvLyBBIGJhcmUgcmVwb3NpdG9yeSBoYXMgbm8gZmlsZXMgb2YgaXRzIG93biwgYW5kIGdpdCBuYW1lcyBubyBjb21taXQgZm9yIGl0LlxuICByZXR1cm4geyBsaXN0OiBbLi4uZGF0ZWQubWFwKCh7IHcgfSkgPT4gY29weSh3LnBhdGgsIGZhbHNlKSksIC4uLihtYWluPy5oZWFkID8gW2NvcHkobWFpbi5wYXRoLCB0cnVlKV0gOiBbXSldIH07XG59XG5cbi8qKiBUaGUgd29yZHMgZm9yIGVhY2ggY29weSwgYnkgcGF0aC4gVHdvIGZvbGRlcnMgb2Ygb25lIHRpY2tldCBhcmUgdG9sZCBhcGFydCBieSB0aGVpciBuYW1lcy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBsYWJlbHMoY29waWVzOiByZWFkb25seSBDb3B5W10sIHRpY2tldHM6IFRpY2tldHMgfCBudWxsKTogTWFwPHN0cmluZywgc3RyaW5nPiB7XG4gIGNvbnN0IHBsYWluID0gY29waWVzLm1hcCgoYykgPT4ge1xuICAgIGlmIChjLnByb2plY3QpIHJldHVybiAnVGhpcyBwcm9qZWN0OiBub3QgY29tbWl0dGVkJztcbiAgICBjb25zdCB0aWNrZXQgPSB0aWNrZXRzT2YoYy5uYW1lLCB0aWNrZXRzKVswXTtcbiAgICByZXR1cm4gdGlja2V0Py50aXRsZSA/IGAke3RpY2tldC5pZH06ICR7dGlja2V0LnRpdGxlfWAgOiBjLm5hbWU7XG4gIH0pO1xuICByZXR1cm4gbmV3IE1hcChjb3BpZXMubWFwKChjLCBpKSA9PiBbYy5wYXRoLCBwbGFpbi5pbmRleE9mKHBsYWluW2ldISkgIT09IHBsYWluLmxhc3RJbmRleE9mKHBsYWluW2ldISkgPyBgJHtwbGFpbltpXX0gKCR7Yy5uYW1lfSlgIDogcGxhaW5baV0hXSkpO1xufVxuIiwgIi8vIFdoaWNoIGdyb3VwIGEgd29ya3RyZWUgaXMgaW4sIGFuZCB0aGUgd29yZHMgZm9yIGl0LiBQdXJlOiB3aGF0IHdhcyByZWFkIGZyb20gdGhlIGRpc2ssIHRoZSBxdWV1ZSBhbmQgdGhlIG9wZW4gc2Vzc2lvbnNcbi8vIGNvbWVzIGluLCBzbyBhIHRpY2tldCB0aGF0IGNoYW5nZXMgbW92ZXMgaXRzIHJvdyB3aXRob3V0IGxvb2tpbmcgYXQgdGhlIGZvbGRlciBhZ2Fpbi5cbmltcG9ydCB0eXBlIHsgV29ya3RyZWUgfSBmcm9tICcuL2dpdCc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgUmVhc29uIHtcbiAgLyoqIEEgZmV3IHdvcmRzLCBvbiB0aGUgcm93J3MgYmFkZ2UuICovXG4gIHRleHQ6IHN0cmluZztcbiAgLyoqIFRoZSB3aG9sZSByZWFzb24sIG9uIGhvdmVyLiAqL1xuICBkZXRhaWw6IHN0cmluZztcbiAgdG9uZTogJ2RlZmF1bHQnIHwgJ3dhcm5pbmcnIHwgJ3N1Y2Nlc3MnO1xufVxuXG4vKiogV2hhdCB3YXMgZm91bmQgaW4gYW5kIGFyb3VuZCBvbmUgd29ya3RyZWUuICovXG5leHBvcnQgaW50ZXJmYWNlIEZhY3RzIHtcbiAgdzogV29ya3RyZWU7XG4gIC8qKiBUaGUgZm9sZGVyJ3MgbmFtZS4gKi9cbiAgbmFtZTogc3RyaW5nO1xuICB1c2VkOiBSZWFzb24gfCBudWxsO1xuICAvKiogV2hhdCByZW1vdmluZyBpdCB3b3VsZCBsb3NlLCBvciBhIGNoZWNrIHRoYXQgZmFpbGVkLiAqL1xuICBsb3NzOiBSZWFzb24gfCBudWxsO1xuICAvKiogV2hlbiBpdCB3YXMgbGFzdCBjb21taXR0ZWQgaW4gb3Igc3dpdGNoZWQsIG9yIG51bGwuICovXG4gIGFjdGl2ZTogbnVtYmVyIHwgbnVsbDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBUaWNrZXQge1xuICBpZDogc3RyaW5nO1xuICB0aXRsZTogc3RyaW5nO1xuICBzdGF0dXM6IHN0cmluZztcbiAgc2Vzc2lvbj86IHN0cmluZztcbiAgcHJlcFNlc3Npb24/OiBzdHJpbmc7XG4gIGxvZz86IHJlYWRvbmx5IHN0cmluZ1tdO1xufVxuZXhwb3J0IHR5cGUgVGlja2V0cyA9IFJlYWRvbmx5TWFwPHN0cmluZywgcmVhZG9ubHkgVGlja2V0W10+O1xuXG5leHBvcnQgdHlwZSBHcm91cCA9ICdnbycgfCAnbG9vaycgfCAndXNlJztcbmV4cG9ydCBjb25zdCBHUk9VUFM6IHsgaWQ6IEdyb3VwOyB0aXRsZTogc3RyaW5nIH1bXSA9IFtcbiAgeyBpZDogJ2dvJywgdGl0bGU6ICdDYW4gZ28nIH0sXG4gIHsgaWQ6ICdsb29rJywgdGl0bGU6ICdMb29rIGZpcnN0JyB9LFxuICB7IGlkOiAndXNlJywgdGl0bGU6ICdJbiB1c2UnIH0sXG5dO1xuXG5leHBvcnQgaW50ZXJmYWNlIFJvdyB7XG4gIGZhY3RzOiBGYWN0cztcbiAgZ3JvdXA6IEdyb3VwO1xuICByZWFzb246IFJlYXNvbiB8IG51bGw7XG4gIHRpdGxlOiBzdHJpbmc7XG4gIHRpY2tldD86IFRpY2tldDtcbiAgLyoqIFwiR0FSREVOLTMxIFx1MDBCNyBEb25lIFx1MDBCNyA2IGRheXMgYWdvXCIgKi9cbiAgc3ViOiBzdHJpbmc7XG59XG5cbmNvbnN0IFNUQVRVUzogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgYmFja2xvZzogJ0JhY2tsb2cnLCByZWFkeTogJ1JlYWR5JywgcHJlcGFyaW5nOiAnUHJlcGFyaW5nJywgJ2VuZy1yZWFkeSc6ICdFbmdpbmVlcmluZyBSZWFkeScsIGRvaW5nOiAnV29ya2luZycsXG4gIHRlc3Rpbmc6ICdUZXN0aW5nJywgcmV2aWV3OiAnTmVlZHMgeW91JywgZG9uZTogJ0RvbmUnLCBkcm9wcGVkOiAnRHJvcHBlZCcsXG59O1xuY29uc3QgaXNDbG9zZWQgPSAodDogVGlja2V0KSA9PiB0LnN0YXR1cyA9PT0gJ2RvbmUnIHx8IHQuc3RhdHVzID09PSAnZHJvcHBlZCc7XG5cbi8qKiBUaGUgdGlja2V0IGlkIGEgZm9sZGVyJ3MgbmFtZSBzdGFydHMgd2l0aCwgaW4gbG93ZXIgY2FzZSwgb3IgbnVsbC4gKi9cbmV4cG9ydCBjb25zdCB0aWNrZXRJZCA9IChuYW1lOiBzdHJpbmcpOiBzdHJpbmcgfCBudWxsID0+IC9eKFthLXpdW2EtejAtOV0qLVxcZCspLS8uZXhlYyhuYW1lLnRvTG93ZXJDYXNlKCkpPy5bMV0gPz8gbnVsbDtcblxuLyoqIFRoZSB0aWNrZXRzIGEgZm9sZGVyJ3MgbmFtZSBtYXkgbWVhbiwgdGhlIG9uZSB0aGF0IGNvdW50cyBmaXJzdDogdHdvIHByb2plY3RzIGNhbiBlYWNoIGhhdmUgYSB0aWNrZXQgd2l0aCB0aGUgc2FtZSBpZCwgYW5kIHRoZSBvcGVuIG9uZSBjb3VudHMuICovXG5leHBvcnQgZnVuY3Rpb24gdGlja2V0c09mKG5hbWU6IHN0cmluZywgdGlja2V0czogVGlja2V0cyB8IG51bGwpOiByZWFkb25seSBUaWNrZXRbXSB7XG4gIGNvbnN0IGlkID0gdGlja2V0SWQobmFtZSk7XG4gIGNvbnN0IGZvdW5kID0gKGlkICYmIHRpY2tldHM/LmdldChpZCkpIHx8IFtdO1xuICByZXR1cm4gWy4uLmZvdW5kXS5zb3J0KChhLCBiKSA9PiBOdW1iZXIoaXNDbG9zZWQoYSkpIC0gTnVtYmVyKGlzQ2xvc2VkKGIpKSk7XG59XG5cbmNvbnN0IFNFU1NJT04gPSAvXFxic2Vzc2lvbiAoWzAtOWEtZl17OH0tWzAtOWEtZl17NH0tWzAtOWEtZl17NH0tWzAtOWEtZl17NH0tWzAtOWEtZl17MTJ9KVxcYi9naTtcbi8qKiBFdmVyeSBzZXNzaW9uIHRoZSB0aWNrZXQgbmFtZXMuICovXG5mdW5jdGlvbiBzZXNzaW9uc09mKHQ6IFRpY2tldCk6IHN0cmluZ1tdIHtcbiAgY29uc3QgbG9nZ2VkID0gKHQubG9nID8/IFtdKS5mbGF0TWFwKChsKSA9PiBbLi4ubC5tYXRjaEFsbChTRVNTSU9OKV0ubWFwKChtKSA9PiBtWzFdISkpO1xuICByZXR1cm4gWy4uLmxvZ2dlZCwgdC5zZXNzaW9uLCB0LnByZXBTZXNzaW9uXS5maWx0ZXIoKHgpOiB4IGlzIHN0cmluZyA9PiAhIXgpO1xufVxuXG4vKiogYHRpY2tldHNgIGFuZCBgc2Vzc2lvbnNgIGFyZSBudWxsIHdoZW4gdGhleSBjYW5ub3QgYmUgdG9sZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzb3J0T25lKGZhY3RzOiBGYWN0cywgdGlja2V0czogVGlja2V0cyB8IG51bGwsIHNlc3Npb25zOiBSZWFkb25seVNldDxzdHJpbmc+IHwgbnVsbCwgbm93OiBudW1iZXIpOiBSb3cge1xuICBjb25zdCBpZCA9IHRpY2tldElkKGZhY3RzLm5hbWUpO1xuICBjb25zdCBmb3VuZCA9IHRpY2tldHNPZihmYWN0cy5uYW1lLCB0aWNrZXRzKTtcbiAgY29uc3QgdGlja2V0ID0gZm91bmRbMF07XG4gIGNvbnN0IHJvdyA9IChncm91cDogR3JvdXAsIHJlYXNvbnM6IFJlYXNvbltdKTogUm93ID0+IHtcbiAgICBjb25zdCB3aGVuID0gZ3JvdXAgPT09ICd1c2UnID8gJ25vdycgOiBmYWN0cy5hY3RpdmUgPT09IG51bGwgPyAnJyA6IGFnbyhmYWN0cy5hY3RpdmUsIG5vdyk7XG4gICAgY29uc3Qgd2hhdCA9IHRpY2tldCA/IFt0aWNrZXQuaWQsIFNUQVRVU1t0aWNrZXQuc3RhdHVzXSA/PyB0aWNrZXQuc3RhdHVzXSA6IFtpZCA/IGlkLnRvVXBwZXJDYXNlKCkgOiAnTm8gdGlja2V0J107XG4gICAgY29uc3QgcmVhc29uID0gcmVhc29uc1swXSA/IHsgLi4ucmVhc29uc1swXSwgZGV0YWlsOiByZWFzb25zLm1hcCgocikgPT4gci5kZXRhaWwpLmpvaW4oJy4gJykgfSA6IG51bGw7XG4gICAgcmV0dXJuIHsgZmFjdHMsIGdyb3VwLCByZWFzb24sIHRpdGxlOiB0aWNrZXQ/LnRpdGxlIHx8IGZhY3RzLm5hbWUsIC4uLih0aWNrZXQgPyB7IHRpY2tldCB9IDoge30pLCBzdWI6IFsuLi53aGF0LCB3aGVuXS5maWx0ZXIoQm9vbGVhbikuam9pbignIFx1MDBCNyAnKSB9O1xuICB9O1xuXG4gIGlmIChmYWN0cy51c2VkKSByZXR1cm4gcm93KCd1c2UnLCBbZmFjdHMudXNlZF0pO1xuICBpZiAoZm91bmQuc29tZSgodCkgPT4gc2Vzc2lvbnNPZih0KS5zb21lKChzKSA9PiBzZXNzaW9ucz8uaGFzKHMpKSkpIHJldHVybiByb3coJ3VzZScsIFt7IHRleHQ6ICdTZXNzaW9uIGlzIG9wZW4nLCBkZXRhaWw6ICdBIHNlc3Npb24gb2YgaXRzIHRpY2tldCBpcyBvcGVuJywgdG9uZTogJ3N1Y2Nlc3MnIH1dKTtcblxuICBjb25zdCByZWFzb25zOiBSZWFzb25bXSA9IGZhY3RzLmxvc3MgPyBbZmFjdHMubG9zc10gOiBbXTtcbiAgaWYgKHRpY2tldCAmJiAhaXNDbG9zZWQodGlja2V0KSkgcmVhc29ucy5wdXNoKHsgdGV4dDogJ1RpY2tldCBpcyBvcGVuJywgZGV0YWlsOiBgSXRzIHRpY2tldCwgJHt0aWNrZXQuaWR9LCBpcyBub3QgZmluaXNoZWRgLCB0b25lOiAnZGVmYXVsdCcgfSk7XG4gIGVsc2UgaWYgKGlkICYmICF0aWNrZXQpIHJlYXNvbnMucHVzaCh7IHRleHQ6ICdUaWNrZXQgbm90IGZvdW5kJywgZGV0YWlsOiB0aWNrZXRzID8gYFRoZSB3b3JrIHF1ZXVlIGhhcyBubyB0aWNrZXQgJHtpZC50b1VwcGVyQ2FzZSgpfWAgOiBgVGhlIFdvcmsgcXVldWUgcGx1Z2luIGlzIG9mZiwgc28gJHtpZC50b1VwcGVyQ2FzZSgpfSBjYW5ub3QgYmUgbG9va2VkIHVwYCwgdG9uZTogJ2RlZmF1bHQnIH0pO1xuICBlbHNlIGlmICh0aWNrZXQgJiYgIXNlc3Npb25zKSByZWFzb25zLnB1c2goeyB0ZXh0OiAnQ2hlY2sgZmFpbGVkJywgZGV0YWlsOiAnQ2Fubm90IHRlbGwgeWV0IHdoZXRoZXIgYSBzZXNzaW9uIG9mIGl0cyB0aWNrZXQgaXMgb3BlbicsIHRvbmU6ICd3YXJuaW5nJyB9KTtcbiAgcmV0dXJuIHJvdyhyZWFzb25zLmxlbmd0aCA/ICdsb29rJyA6ICdnbycsIHJlYXNvbnMpO1xufVxuXG5jb25zdCBEQVkgPSA4Nl80MDBfMDAwO1xuY29uc3QgbWlkbmlnaHQgPSAodDogbnVtYmVyKSA9PiBuZXcgRGF0ZSh0KS5zZXRIb3VycygwLCAwLCAwLCAwKTtcbmV4cG9ydCBmdW5jdGlvbiBhZ28odGhlbjogbnVtYmVyLCBub3c6IG51bWJlcik6IHN0cmluZyB7XG4gIGNvbnN0IGRheXMgPSBNYXRoLnJvdW5kKChtaWRuaWdodChub3cpIC0gbWlkbmlnaHQodGhlbikpIC8gREFZKTtcbiAgaWYgKGRheXMgPD0gMCkgcmV0dXJuICd0b2RheSc7XG4gIGlmIChkYXlzID09PSAxKSByZXR1cm4gJ3llc3RlcmRheSc7XG4gIGlmIChkYXlzIDwgMTQpIHJldHVybiBgJHtkYXlzfSBkYXlzIGFnb2A7XG4gIGlmIChkYXlzIDwgNjEpIHJldHVybiBgJHtNYXRoLmZsb29yKGRheXMgLyA3KX0gd2Vla3MgYWdvYDtcbiAgcmV0dXJuIGRheXMgPCA3MzAgPyBgJHtNYXRoLmZsb29yKGRheXMgLyAzMC40NCl9IG1vbnRocyBhZ29gIDogYCR7TWF0aC5mbG9vcihkYXlzIC8gMzY1LjI1KX0geWVhcnMgYWdvYDtcbn1cblxuLyoqIEFzIHRoZSBGaW5kZXIgY291bnRzOiAxIEdCIGlzIDEsMDAwIE1CLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNpemVUZXh0KGJ5dGVzOiBudW1iZXIpOiBzdHJpbmcge1xuICBpZiAoYnl0ZXMgPj0gOTkuOTVlOSkgcmV0dXJuIGAke01hdGgucm91bmQoYnl0ZXMgLyAxZTkpfSBHQmA7XG4gIGlmIChieXRlcyA+PSA5OTkuNWU2KSByZXR1cm4gYCR7KGJ5dGVzIC8gMWU5KS50b0ZpeGVkKDEpfSBHQmA7XG4gIHJldHVybiBieXRlcyA+PSAxZTYgPyBgJHtNYXRoLnJvdW5kKGJ5dGVzIC8gMWU2KX0gTUJgIDogJzwgMSBNQic7XG59XG4iLCAiLy8gVHVybnMgd2hhdCBnaXQgc2F5cyBhYm91dCBvbmUgZmlsZSBpbnRvIHRoZSBsaW5lcyB1aS5kaWZmIGRyYXdzLiBQdXJlLlxuaW1wb3J0IHR5cGUgeyBEaWZmTGluZSB9IGZyb20gJ2hlbGVuaXRlJztcblxuLyoqIEEgbG9uZ2VyIGxpbmUsIHN1Y2ggYXMgb25lIG9mIGEgbWluaWZpZWQgZmlsZSwgaXMgY3V0OiBkcmF3aW5nIGl0IHdob2xlIHdvdWxkIGhvbGQgdXAgdGhlIHdpbmRvdy4gKi9cbmNvbnN0IExPTkdFU1QgPSAyMDAwO1xuXG5mdW5jdGlvbiBjbGVhbih0ZXh0OiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBsaW5lID0gdGV4dC5lbmRzV2l0aCgnXFxyJykgPyB0ZXh0LnNsaWNlKDAsIC0xKSA6IHRleHQ7XG4gIHJldHVybiBsaW5lLmxlbmd0aCA+IExPTkdFU1QgPyBgJHtsaW5lLnNsaWNlKDAsIExPTkdFU1QpfVx1MjAyNiAoJHsobGluZS5sZW5ndGggLSBMT05HRVNUKS50b0xvY2FsZVN0cmluZygnZW4nKX0gbW9yZSBjaGFyYWN0ZXJzKWAgOiBsaW5lO1xufVxuXG4vKiogVGhlIGxpbmVzIG9mIGEgdGV4dDsgYSBsaW5lIGVuZCBhdCBpdHMgZW5kIHN0YXJ0cyBubyBsaW5lIG9mIGl0cyBvd24uICovXG5leHBvcnQgZnVuY3Rpb24gc3BsaXQodGV4dDogc3RyaW5nKTogc3RyaW5nW10ge1xuICBpZiAoIXRleHQpIHJldHVybiBbXTtcbiAgY29uc3QgbGluZXMgPSB0ZXh0LnNwbGl0KCdcXG4nKTtcbiAgaWYgKGxpbmVzW2xpbmVzLmxlbmd0aCAtIDFdID09PSAnJykgbGluZXMucG9wKCk7XG4gIHJldHVybiBsaW5lcztcbn1cblxuLyoqIEV2ZXJ5IGxpbmUgb2YgYSBuZXcgb3IgYSBkZWxldGVkIGZpbGUuICovXG5leHBvcnQgY29uc3Qgd2hvbGUgPSAodGV4dDogc3RyaW5nLCBraW5kOiAnYWRkZWQnIHwgJ3JlbW92ZWQnKTogRGlmZkxpbmVbXSA9PiBzcGxpdCh0ZXh0KS5tYXAoKGwpID0+ICh7IGtpbmQsIHRleHQ6IGNsZWFuKGwpIH0pKTtcblxuY29uc3QgSFVOSyA9IC9eQEAgLShcXGQrKSg/OiwoXFxkKykpPyBcXCsoXFxkKykoPzosKFxcZCspKT8gQEAvO1xuXG4vKipcbiAqIFRoZSBsaW5lcyBvZiBgZ2l0IGRpZmZgIGZvciBvbmUgZmlsZSwgd2l0aCBhIGdhcCB3aGVyZSBsaW5lcyBhcmUgbGVmdCBvdXQuIGB0b3RhbGAgaXMgaG93IG1hbnkgbGluZXMgdGhlIGZpbGUgaGFzIG5vdyxcbiAqIGZvciB0aGUgZ2FwIGF0IHRoZSBlbmQuIE51bGwgd2hlbiBnaXQgY2FsbHMgdGhlIGZpbGUgYmluYXJ5LlxuICovXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VEaWZmKG91dDogc3RyaW5nLCB0b3RhbDogbnVtYmVyKTogRGlmZkxpbmVbXSB8IG51bGwge1xuICBjb25zdCBsaW5lczogRGlmZkxpbmVbXSA9IFtdO1xuICBjb25zdCBnYXAgPSAoY291bnQ6IG51bWJlcikgPT4ge1xuICAgIGlmIChjb3VudCA+IDApIGxpbmVzLnB1c2goeyBraW5kOiAnZ2FwJywgY291bnQgfSk7XG4gIH07XG4gIC8qKiBUaGUgZmlyc3QgbGluZSBvZiB0aGUgZmlsZSBhcyBpdCBpcyBub3cgdGhhdCBpcyBub3QgYWNjb3VudGVkIGZvciB5ZXQuICovXG4gIGxldCBuZXh0ID0gMTtcbiAgLy8gV2hhdCB0aGUgaHVuayBzdGlsbCBob2xkcy4gQ291bnRpbmcgdGVsbHMgYSByZW1vdmVkIFwiLS0geFwiIGZyb20gdGhlIGhlYWQgb2YgYSBmaWxlLlxuICBsZXQgYmVmb3JlID0gMDtcbiAgbGV0IGFmdGVyID0gMDtcbiAgbGV0IGh1bmtzID0gMDtcbiAgZm9yIChjb25zdCBsaW5lIG9mIG91dC5zcGxpdCgnXFxuJykpIHtcbiAgICBpZiAoYmVmb3JlID4gMCB8fCBhZnRlciA+IDApIHtcbiAgICAgIGNvbnN0IHNpZ24gPSBsaW5lWzBdO1xuICAgICAgaWYgKHNpZ24gPT09ICdcXFxcJykgY29udGludWU7XG4gICAgICBpZiAoc2lnbiA9PT0gJysnKSBhZnRlci0tO1xuICAgICAgZWxzZSBpZiAoc2lnbiA9PT0gJy0nKSBiZWZvcmUtLTtcbiAgICAgIGVsc2Uge1xuICAgICAgICBiZWZvcmUtLTtcbiAgICAgICAgYWZ0ZXItLTtcbiAgICAgIH1cbiAgICAgIGxpbmVzLnB1c2goeyBraW5kOiBzaWduID09PSAnKycgPyAnYWRkZWQnIDogc2lnbiA9PT0gJy0nID8gJ3JlbW92ZWQnIDogJ3NhbWUnLCB0ZXh0OiBjbGVhbihsaW5lLnNsaWNlKDEpKSB9KTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBjb25zdCBhdCA9IEhVTksuZXhlYyhsaW5lKTtcbiAgICBpZiAoIWF0KSB7XG4gICAgICBpZiAoL15CaW5hcnkgZmlsZXMgLiogZGlmZmVyXFxyPyQvLnRlc3QobGluZSkpIHJldHVybiBudWxsO1xuICAgICAgY29udGludWU7XG4gICAgfVxuICAgIGJlZm9yZSA9IE51bWJlcihhdFsyXSA/PyAxKTtcbiAgICBhZnRlciA9IE51bWJlcihhdFs0XSA/PyAxKTtcbiAgICAvLyBBIGh1bmsgdGhhdCBsZWF2ZXMgbm8gbGluZSBuYW1lcyB0aGUgbGluZSBiZWZvcmUgaXQuXG4gICAgY29uc3Qgc3RhcnQgPSBOdW1iZXIoYXRbM10pICsgKGFmdGVyID09PSAwID8gMSA6IDApO1xuICAgIGdhcChzdGFydCAtIG5leHQpO1xuICAgIG5leHQgPSBzdGFydCArIGFmdGVyO1xuICAgIGh1bmtzKys7XG4gIH1cbiAgaWYgKGh1bmtzKSBnYXAodG90YWwgLSBuZXh0ICsgMSk7XG4gIHJldHVybiBsaW5lcztcbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUNBLElBQUFBLG1CQUE4RDs7O0FDVTlELFNBQVMsS0FBSyxXQUFvQztBQUNoRCxRQUFNLElBQUksVUFBVSxpQkFBaUI7QUFDckMsU0FBTyxLQUFLLE1BQU0sUUFBUSxFQUFFLFVBQVUsR0FBRyxJQUFLLElBQWM7QUFDOUQ7QUFHTyxTQUFTLFlBQVksV0FBc0M7QUFDaEUsUUFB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U0FBUyxFQUFHLEtBQUksS0FBSyxnQkFBZ0IsWUFBYSxNQUFLLEtBQUssZUFBZTtBQUFBLElBQ25JLENBQUMsQ0FBQztBQUFBLEVBQ0o7QUFBQSxFQUVBLE9BQWU7QUFDYixVQUFNLEVBQUUsUUFBUSxJQUFJLEtBQUssSUFBSTtBQUM3QixXQUFPLG1CQUFtQixxQ0FBb0IsUUFBUSxZQUFZLElBQUssUUFBZ0IsWUFBWTtBQUFBLEVBQ3JHO0FBQUEsRUFFQSxVQUFVO0FBQ1IsV0FBTyxZQUFZLENBQUMsT0FBUSxLQUFLLElBQVksU0FBUyxZQUFZLEVBQUUsQ0FBQztBQUFBLEVBQ3ZFO0FBQUE7QUFBQSxFQUdBLE1BQU0sU0FBUyxNQUE2QjtBQUMxQyxVQUFNLEtBQUssU0FBUyxFQUFFLE1BQU0sS0FBSyxDQUFDO0FBQUEsRUFDcEM7QUFBQSxFQUVBLE1BQWMsU0FBUyxFQUFFLFFBQVEsT0FBTyxLQUFLLElBQXdDLENBQUMsR0FBa0I7QUFDdEcsVUFBTSxFQUFFLFVBQVUsSUFBSSxLQUFLO0FBQzNCLFVBQU0sV0FBVyxVQUFVLGdCQUFnQixTQUFTLEVBQUUsS0FBSyxDQUFDLE1BQU0sQ0FBQyxTQUFTLEVBQUUsUUFBUSxNQUFNLFVBQVUsVUFBVTtBQUNoSCxVQUFNLE9BQU8sYUFBYSxRQUFRLFVBQVUsYUFBYSxLQUFLLElBQUksVUFBVSxRQUFRLEtBQUs7QUFDekYsUUFBSSxDQUFDLEtBQU07QUFDWCxRQUFJLENBQUMsWUFBWSxLQUFNLE9BQU0sS0FBSyxhQUFhLEVBQUUsTUFBTSxXQUFXLFFBQVEsTUFBTSxPQUFPLE9BQU8sRUFBRSxLQUFLLElBQUksQ0FBQyxFQUFFLENBQUM7QUFDN0csVUFBTSxVQUFVLFdBQVcsSUFBSTtBQUFBLEVBQ2pDO0FBQ0Y7IiwKICAibmFtZXMiOiBbImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfZnMiLCAiaW1wb3J0X3BhdGgiLCAiaW1wb3J0X2ZzIiwgImltcG9ydF9wYXRoIiwgImltcG9ydF9mcyIsICJpbXBvcnRfcGF0aCIsICJjb3VudHMiLCAidGV4dCIsICJvcGVuIl0KfQo=
