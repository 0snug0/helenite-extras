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
  default: () => WorktreesPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian2 = require("obsidian");
var import_helenite2 = require("helenite");

// src/model.ts
var import_fs4 = require("fs");
var import_path4 = require("path");

// src/git.ts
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
async function isAncestor(run, dir, commit, of) {
  return (await run("git", ["merge-base", "--is-ancestor", commit, of], dir)).code === 0;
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

// src/loss.ts
var import_fs3 = require("fs");
var import_path3 = require("path");

// src/paths.ts
var import_fs2 = require("fs");
var import_path2 = require("path");
var within = (path, folder) => path === folder || path.startsWith(folder + import_path2.sep);
function real(path) {
  try {
    return (0, import_fs2.realpathSync)(path);
  } catch {
    return path;
  }
}

// src/loss.ts
var lost = (text, detail) => ({ text, detail, tone: "warning" });
var failed = (detail) => ({ text: "Check failed", detail: detail.trim() || "git could not read it", tone: "warning" });
var UNFINISHED = [
  ["rebase-merge", "rebase"],
  ["rebase-apply", "rebase"],
  ["MERGE_HEAD", "merge"],
  ["CHERRY_PICK_HEAD", "cherry-pick"],
  ["REVERT_HEAD", "revert"],
  ["BISECT_LOG", "bisect"]
];
async function wouldLose(run, dir) {
  const seen = { checkouts: /* @__PURE__ */ new Set([dir]), gitDirs: /* @__PURE__ */ new Set() };
  return await lossIn(run, dir, "", seen) ?? await strayCommits(run, dir) ?? await repositoriesInside(run, dir, seen);
}
function uncommitted(paths) {
  const n = paths.length;
  const names = paths.slice(0, 3).join(", ") + (n > 3 ? ` and ${n - 3} more` : "");
  return lost(`${n} uncommitted`, `${n === 1 ? "1 changed file is" : `${n} changed files are`} not committed: ${names}`);
}
function there(path) {
  try {
    (0, import_fs3.lstatSync)(path);
    return true;
  } catch {
    return false;
  }
}
async function lossIn(run, dir, prefix, seen) {
  const own = await gitDir(run, dir);
  const top = await run("git", ["rev-parse", "--show-toplevel"], dir);
  if (!own || top.code !== 0 || real(top.stdout.replace(/\n$/, "")) !== real(dir)) return failed(`git does not know ${prefix ? prefix.slice(0, -1) : "this folder"} any more, as its .git file is missing or broken`);
  seen.gitDirs.add(own);
  const status = await run("git", ["status", "--porcelain=v1", "-z", "--untracked-files=all", "--ignore-submodules=none", "--no-renames"], dir);
  const index = await run("git", ["ls-files", "-z", "-v", "--stage"], dir);
  if (status.code !== 0 || index.code !== 0) return failed(status.stderr || index.stderr);
  const subs = /* @__PURE__ */ new Map();
  const changed = [];
  const hidden = [];
  for (const entry of index.stdout.split("\0").filter(Boolean)) {
    const m = /^(\S) (\d+) ([0-9a-f]+) \d\t([^]*)$/.exec(entry);
    if (!m) return failed("git listed a file in a way this version does not know");
    const [, tag, mode, commit, path] = m;
    if (mode === "160000") subs.set(path, commit);
    else if ((tag === "S" || tag !== tag.toUpperCase()) && there((0, import_path3.join)(dir, path))) hidden.push(prefix + path);
  }
  const touched = /* @__PURE__ */ new Set();
  for (const entry of status.stdout.split("\0").filter(Boolean)) {
    const staged = entry[0] !== " " && entry[0] !== "?";
    const path = entry.slice(3);
    if (subs.has(path) && !staged) touched.add(path);
    else if (path.endsWith("/")) return lost("Repository inside", `Another repository or worktree is inside it, at ${prefix}${path.slice(0, -1)}`);
    else changed.push(prefix + path);
  }
  if (changed.length) return uncommitted(changed);
  if (hidden.length) return lost("Hidden changes", `git is told not to look for changes in ${hidden.slice(0, 3).join(", ")}${hidden.length > 3 ? ` and ${hidden.length - 3} more` : ""}`);
  const half = UNFINISHED.find(([file]) => (0, import_fs3.existsSync)((0, import_path3.join)(own, file)));
  if (half) return lost(`Unfinished ${half[1]}`, `A ${half[1]} is not finished${prefix ? ` in ${prefix.slice(0, -1)}` : ""}`);
  for (const [path, recorded] of subs) {
    const reason = await lossInSubmodule(run, dir, own, path, prefix + path, recorded, touched.has(path), seen);
    if (reason) return reason;
  }
  return null;
}
async function lossInSubmodule(run, dir, own, path, name, recorded, touched, seen) {
  const at = (0, import_path3.join)(dir, path);
  const moved = lost("Submodule changed", `The submodule ${name} changed and that is not committed`);
  if (!(0, import_fs3.existsSync)((0, import_path3.join)(at, ".git"))) {
    if (touched || (0, import_fs3.existsSync)(at) && (0, import_fs3.readdirSync)(at).length) return moved;
    return (0, import_fs3.existsSync)((0, import_path3.join)(own, "modules", path)) ? lost("Submodule kept", `The submodule ${name} is not checked out, but its repository would be deleted`) : null;
  }
  seen.checkouts.add(at);
  const inner = await lossIn(run, at, `${name}/`, seen);
  if (inner) return inner;
  const unpushed = await run("git", ["rev-list", "--max-count=1", "HEAD", "--branches", "--not", "--remotes"], at);
  if (unpushed.code !== 0) return failed(unpushed.stderr);
  if (unpushed.stdout.trim()) return lost("Not pushed", `Commits in the submodule ${name} are not pushed`);
  if (await commitOf(run, at, "refs/stash")) return lost("Submodule stash", `The submodule ${name} has a stash`);
  const left = await leftBehind(run, at, ["--remotes"]);
  if (left) return left === "failed" ? failed(`git could not read the history of ${name}`) : lost("Not pushed", `The submodule ${name} has a commit, ${left}, that is not pushed`);
  const others = await listWorktrees(run, at);
  if (!("list" in others)) return failed(`git could not list the worktrees of ${name}`);
  if (others.list.length > 1) return lost("Submodule worktree", `The submodule ${name} has a worktree of its own`);
  const head = await commitOf(run, at, "HEAD");
  return head === recorded || head && await isAncestor(run, at, head, recorded) ? null : moved;
}
async function strayCommits(run, dir) {
  const head = await run("git", ["rev-list", "--max-count=1", "HEAD", "--not", "--branches", "--remotes"], dir);
  if (head.code !== 0) return failed(head.stderr);
  if (head.stdout.trim()) return lost("No branch", "Its last commit is on no branch, so it would be lost");
  const left = await leftBehind(run, dir, ["--branches", "--remotes"]);
  if (!left) return null;
  return left === "failed" ? failed("git could not read its history") : lost("No branch", `A commit made in it, ${left}, is on no branch, so it would be lost`);
}
async function leftBehind(run, dir, refs) {
  const log = await run("git", ["log", "-g", "--format=%gs", "HEAD", "--"], dir);
  if (log.code !== 0) return "failed";
  const from = new Set([...log.stdout.matchAll(/^checkout: moving from ([0-9a-f]{40,64}) to /gm)].map((m) => m[1]));
  if (!from.size) return null;
  const r = await run("git", ["rev-list", "--max-count=1", "--ignore-missing", ...from, "--not", ...refs], dir);
  return r.code !== 0 ? "failed" : r.stdout.trim().slice(0, 9) || null;
}
var isRepository = (dir) => (0, import_fs3.existsSync)((0, import_path3.join)(dir, "HEAD")) && (0, import_fs3.existsSync)((0, import_path3.join)(dir, "objects")) && (0, import_fs3.existsSync)((0, import_path3.join)(dir, "refs"));
async function repositoriesInside(run, dir, seen) {
  const found = await find(run, dir);
  if (!found) return failed("Its folders could not all be read");
  for (const path of found) {
    const at = (0, import_path3.dirname)(path);
    const name = at.slice(dir.length + 1);
    if (path.endsWith("/.git")) {
      if (seen.checkouts.has(at) || !(isRepository(path) || isGitFile(path))) continue;
    } else if (!isRepository(at)) continue;
    return lost("Repository inside", `Another repository or worktree is inside it, at ${name}`);
  }
  const own = await gitDir(run, dir);
  if (!own) return failed("");
  const modules = (0, import_path3.join)(own, "modules");
  if (!(0, import_fs3.existsSync)(modules)) return null;
  const kept = await find(run, modules);
  if (!kept) return failed("The repositories of its submodules could not all be read");
  const old = kept.map((p) => (0, import_path3.dirname)(p)).find((p) => isRepository(p) && !seen.gitDirs.has(p));
  return old ? lost("Submodule kept", `The repository of a submodule it no longer has, ${old.slice(modules.length + 1)}, would be deleted`) : null;
}
async function find(run, dir) {
  const r = await run("find", [dir, "-name", ".git", "-prune", "-print0", "-o", "-type", "f", "-name", "HEAD", "-print0"], "/", { timeout: 3e5 });
  return r.code === 0 ? r.stdout.split("\0").filter(Boolean) : null;
}
function isGitFile(path) {
  try {
    return !(0, import_fs3.lstatSync)(path).isDirectory() && (0, import_fs3.readFileSync)(path, "utf8").startsWith("gitdir:");
  } catch {
    return true;
  }
}

// src/in-use.ts
var CLAUDE_LOCK = /^claude (?:session|agent) \S+ \(pid (\d+)(?: start [^)]*)?\)$/;
function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code !== "ESRCH";
  }
}
function heldLock(w) {
  if (w.locked === void 0) return null;
  const pid = Number(CLAUDE_LOCK.exec(w.locked)?.[1]);
  if (pid && !alive(pid)) return null;
  if (pid) return { text: "Session is open", detail: `A Claude Code session has it locked: ${w.locked}`, tone: "success" };
  return { text: "Locked", detail: w.locked ? `Locked: ${w.locked}` : "Locked, with no reason given", tone: "success" };
}
async function lookAround(run, roots) {
  const open = await roots().then(
    (list) => list.filter(Boolean).map(real),
    (e) => ({ error: `Cannot tell which projects are open: ${e instanceof Error ? e.message : String(e)}` })
  );
  const r = await run("lsof", ["-w", "-d", "cwd,txt", "-Fn"], "/", { timeout: 6e4 });
  const running = r.stdout.split("\n").filter((l) => l.startsWith("n")).map((l) => l.slice(1));
  const whole = (r.code === 0 || r.code === 1) && running.length > 0;
  return { roots: open, running: whole ? running : { error: `Cannot list the running programs: ${r.stderr.trim()}` } };
}
function inUse(w, around) {
  const folder = real(w.path);
  const lock = heldLock(w);
  if (lock) return { used: lock, unsure: null };
  const { roots, running } = around;
  if (Array.isArray(roots) && roots.some((r) => within(r, folder))) return { used: { text: "Project is open", detail: "A project is opened from it", tone: "success" }, unsure: null };
  if (Array.isArray(running) && running.some((p) => within(p, folder))) return { used: { text: "Program running", detail: "A program is running from it", tone: "success" }, unsure: null };
  const error = !Array.isArray(roots) ? roots.error : !Array.isArray(running) ? running.error : null;
  return { used: null, unsure: error ? failed(error) : null };
}

// src/run.ts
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

// src/sort.ts
var GROUPS = [
  { id: "go", title: "Can go" },
  { id: "look", title: "Look first" },
  { id: "use", title: "In use" }
];
var STATUS = {
  backlog: "Backlog",
  ready: "Ready",
  preparing: "Preparing",
  "eng-ready": "Engineering Ready",
  doing: "Working",
  testing: "Testing",
  review: "Needs you",
  done: "Done",
  dropped: "Dropped"
};
var isClosed = (t) => t.status === "done" || t.status === "dropped";
var ticketId = (name) => /^([a-z][a-z0-9]*-\d+)-/.exec(name.toLowerCase())?.[1] ?? null;
function ticketsOf(name, tickets) {
  const id = ticketId(name);
  const found = id && tickets?.get(id) || [];
  return [...found].sort((a, b) => Number(isClosed(a)) - Number(isClosed(b)));
}
var SESSION = /\bsession ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/gi;
function sessionsOf(t) {
  const logged = (t.log ?? []).flatMap((l) => [...l.matchAll(SESSION)].map((m) => m[1]));
  return [...logged, t.session, t.prepSession].filter((x) => !!x);
}
function sortOne(facts, tickets, sessions, now) {
  const id = ticketId(facts.name);
  const found = ticketsOf(facts.name, tickets);
  const ticket = found[0];
  const row = (group, reasons2) => {
    const when = group === "use" ? "now" : facts.active === null ? "" : ago(facts.active, now);
    const what = ticket ? [ticket.id, STATUS[ticket.status] ?? ticket.status] : [id ? id.toUpperCase() : "No ticket"];
    const reason = reasons2[0] ? { ...reasons2[0], detail: reasons2.map((r) => r.detail).join(". ") } : null;
    return { facts, group, reason, title: ticket?.title || facts.name, ...ticket ? { ticket } : {}, sub: [...what, when].filter(Boolean).join(" \xB7 ") };
  };
  if (facts.used) return row("use", [facts.used]);
  if (found.some((t) => sessionsOf(t).some((s) => sessions?.has(s)))) return row("use", [{ text: "Session is open", detail: "A session of its ticket is open", tone: "success" }]);
  const reasons = facts.loss ? [facts.loss] : [];
  if (ticket && !isClosed(ticket)) reasons.push({ text: "Ticket is open", detail: `Its ticket, ${ticket.id}, is not finished`, tone: "default" });
  else if (id && !ticket) reasons.push({ text: "Ticket not found", detail: tickets ? `The work queue has no ticket ${id.toUpperCase()}` : `The Work queue plugin is off, so ${id.toUpperCase()} cannot be looked up`, tone: "default" });
  else if (ticket && !sessions) reasons.push({ text: "Check failed", detail: "Cannot tell yet whether a session of its ticket is open", tone: "warning" });
  return row(reasons.length ? "look" : "go", reasons);
}
var DAY = 864e5;
var midnight = (t) => new Date(t).setHours(0, 0, 0, 0);
function ago(then, now) {
  const days = Math.round((midnight(now) - midnight(then)) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 61) return `${Math.floor(days / 7)} weeks ago`;
  return days < 730 ? `${Math.floor(days / 30.44)} months ago` : `${Math.floor(days / 365.25)} years ago`;
}
function sizeText(bytes) {
  if (bytes >= 9995e7) return `${Math.round(bytes / 1e9)} GB`;
  if (bytes >= 9995e5) return `${(bytes / 1e9).toFixed(1)} GB`;
  return bytes >= 1e6 ? `${Math.round(bytes / 1e6)} MB` : "< 1 MB";
}

// src/model.ts
var AT_ONCE = 4;
var Worktrees = class {
  constructor(d) {
    this.d = d;
  }
  d;
  state = "loading";
  error = "";
  /** Set while the folders are being checked. */
  checking = null;
  /** Set while worktrees are being removed. */
  removing = null;
  kept = [];
  /** Bytes by path. */
  sizes = /* @__PURE__ */ new Map();
  facts = /* @__PURE__ */ new Map();
  sessions = null;
  /** Those measured since the last "Check again", or that could not be. */
  measured = /* @__PURE__ */ new Set();
  /** Removed since the running check began, which may still have them on its list. */
  removed = /* @__PURE__ */ new Set();
  queue = [];
  /** Ends the check and the measuring; null while no view is open. */
  stopper = null;
  measuring = false;
  ended = false;
  get run() {
    return this.d.run ?? runCommand;
  }
  now() {
    return this.d.now?.() ?? Date.now();
  }
  /** The rows in the order they are drawn: by group, the longest left first. */
  rows() {
    const tickets = this.d.tickets();
    const order = (r) => GROUPS.findIndex((g) => g.id === r.group);
    return [...this.facts.values()].map((f) => sortOne(f, tickets, this.sessions, this.now())).sort((a, b) => order(a) - order(b) || (a.facts.active ?? 0) - (b.facts.active ?? 0) || a.facts.name.localeCompare(b.facts.name, void 0, { numeric: true }));
  }
  /** A view opened, or "Check again". */
  async check() {
    if (this.checking || this.removing || this.ended) return;
    this.stopper ??= new AbortController();
    const { signal } = this.stopper;
    this.checking = { done: 0, total: 0 };
    this.measured.clear();
    this.removed.clear();
    this.kept = [];
    if (this.state !== "ready") this.state = "loading";
    this.d.changed();
    try {
      await this.pass(signal);
    } catch (e) {
      this.fail("error", e instanceof Error ? e.message : String(e));
    } finally {
      this.checking = null;
      if (signal.aborted && this.stopper) void this.check();
      else this.d.changed();
    }
  }
  fail(state, error = "") {
    this.state = state;
    this.error = error;
    this.facts.clear();
  }
  async pass(signal) {
    const run = (cmd, args, cwd, o) => this.run(cmd, args, cwd, { ...o, signal });
    const listed = await listWorktrees(run, this.d.root());
    if (signal.aborted) return;
    if (!("list" in listed)) return "noGit" in listed ? this.fail("no-git") : this.fail("error", listed.error);
    const list = listed.list.slice(1).filter((w) => !w.gone || (0, import_fs4.existsSync)(w.path));
    const paths = new Set(list.map((w) => w.path));
    for (const path of this.facts.keys()) if (!paths.has(path)) this.facts.delete(path);
    this.state = "ready";
    this.checking = { done: 0, total: list.length };
    this.d.changed();
    const [around, sessions] = await Promise.all([lookAround(run, () => this.d.roots()), this.d.sessions()]);
    if (signal.aborted) return;
    this.sessions = sessions;
    const waiting = [...list];
    const worker = async () => {
      for (let w = waiting.shift(); w && !signal.aborted; w = waiting.shift()) {
        const facts = await look(run, w, async () => around);
        if (signal.aborted) return;
        if (!this.removed.has(w.path)) this.facts.set(w.path, facts);
        this.checking.done++;
        this.d.changed();
        void this.measure();
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
  }
  /** A view closed and none is left. A removal goes on; the rest stops. */
  stop() {
    this.stopper?.abort();
    this.stopper = null;
  }
  /** The plugin is turned off: nothing more is removed after the one under way. */
  end() {
    this.ended = true;
    this.queue = [];
    this.stop();
  }
  /** The queue said that something changed: whether a session is open may have too. */
  async readSessions() {
    if (!this.stopper) return;
    this.sessions = await this.d.sessions();
    this.d.changed();
  }
  async measure() {
    if (this.measuring) return;
    this.measuring = true;
    try {
      for (; ; ) {
        const signal = this.stopper?.signal;
        const next = this.rows().find((r2) => !this.measured.has(r2.facts.w.path))?.facts.w.path;
        if (!signal || !next) return;
        const r = await this.run("du", ["-sk", next], "/", { timeout: 6e5, signal });
        if (signal.aborted) continue;
        this.measured.add(next);
        const kb = /^(\d+)\t/.exec(r.stdout)?.[1];
        if (kb && this.facts.has(next)) this.sizes.set(next, Number(kb) * 1024);
        this.d.changed(next);
      }
    } finally {
      this.measuring = false;
    }
  }
  /** Whether every row has been measured, or could not be. */
  allMeasured(rows) {
    return rows.every((r) => this.sizes.has(r.facts.w.path) || this.measured.has(r.facts.w.path));
  }
  /** Removes the worktrees of `rows`, as the user saw them, one after another. Each is checked again right before. */
  async remove(rows) {
    const add = rows.filter((r) => r.group === "go" && !this.queue.includes(r));
    if (this.ended || !add.length) return;
    this.queue.push(...add);
    if (this.removing) {
      this.removing.total += add.length;
      return this.d.changed();
    }
    this.removing = { done: 0, total: add.length };
    this.kept = [];
    this.d.changed();
    for (let row = this.queue.shift(); row; row = this.queue.shift()) {
      const { path } = row.facts.w;
      const why = await this.removeOne(row).catch((e) => failed(e instanceof Error ? e.message : String(e)));
      if (why) {
        this.kept.push({ title: row.title, why: why.detail });
        const facts = this.facts.get(path);
        if (facts && this.rows().find((r) => r.facts === facts)?.group === "go") this.facts.set(path, { ...facts, loss: why });
      } else {
        this.removed.add(path);
        this.facts.delete(path);
        this.sizes.delete(path);
      }
      this.removing.done++;
      this.d.changed();
    }
    this.removing = null;
    this.d.changed();
  }
  /** Removes one, or says why it stays. */
  async removeOne(row) {
    const { run } = this;
    const { w } = row.facts;
    const listed = async () => {
      const l = await listWorktrees(run, this.d.root());
      return "list" in l ? { main: l.list[0].path, now: l.list.slice(1).find((x) => x.path === w.path) } : null;
    };
    const same = (x) => !!x && x.head === w.head && x.branch === w.branch && x.locked === w.locked;
    const moved = { text: "Changed", detail: "It changed since it was listed", tone: "warning" };
    const first = await listed();
    if (!first) return failed("git could not list the worktrees");
    if (!first.now && !(0, import_fs4.existsSync)(w.path)) return null;
    if (!first.now) return moved;
    const facts = await look(run, first.now, () => lookAround(run, () => this.d.roots()));
    this.sessions = await this.d.sessions();
    if (!this.removed.has(w.path)) this.facts.set(w.path, facts);
    const again = sortOne(facts, this.d.tickets(), this.sessions, this.now());
    if (again.group !== "go") return again.reason;
    const last = await listed();
    if (!same(first.now) || !last || !same(last.now)) return moved;
    if (last.now.locked !== void 0) await run("git", ["worktree", "unlock", w.path], last.main);
    let r = await run("git", ["worktree", "remove", w.path], last.main, { timeout: 0 });
    if (r.code !== 0 && /containing submodules/.test(r.stderr)) r = await run("git", ["worktree", "remove", "--force", w.path], last.main, { timeout: 0 });
    if (r.code === 0) return null;
    return { text: "Not removed", detail: `git did not remove it: ${r.stderr.trim()}`, tone: "warning" };
  }
};
async function look(run, w, around) {
  const [loss, active] = await Promise.all([wouldLose(run, w.path).catch((e) => failed(e instanceof Error ? e.message : String(e))), lastActive(run, w.path)]);
  const { used, unsure } = inUse(w, await around());
  return { w, name: (0, import_path4.basename)(w.path), used, loss: loss ?? unsure, active };
}

// src/queue.ts
function find2(getPlugin) {
  const q = getPlugin("core-work-queue");
  return q && Array.isArray(q.snapshot?.all) ? q : null;
}
function readTickets(getPlugin) {
  const all = find2(getPlugin)?.snapshot.all;
  if (!all) return null;
  const out = /* @__PURE__ */ new Map();
  for (const t of all) {
    if (typeof t?.id !== "string") continue;
    const id = t.id.toLowerCase();
    out.set(id, [...out.get(id) ?? [], t]);
  }
  return out;
}
async function readSessions(getPlugin) {
  try {
    const list = await find2(getPlugin)?.liveSessions?.();
    return Array.isArray(list) ? new Set(list.filter((s) => !s.exited).map((s) => s.sessionId)) : null;
  } catch {
    return null;
  }
}
async function openTicket(getPlugin, id) {
  try {
    return !!await find2(getPlugin)?.openTicket?.(id);
  } catch {
    return false;
  }
}

// src/view.ts
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");
var VIEW_TYPE = "worktrees";
var DRAW_EVERY = 500;
var WorktreesView = class extends import_obsidian.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
  }
  host;
  topEl = null;
  bodyEl = null;
  folded = /* @__PURE__ */ new Set();
  /** Where each row shows its size. */
  metas = /* @__PURE__ */ new Map();
  summaryEl = null;
  timer = null;
  drawnAt = 0;
  /** The mouse button is down: a redraw now would take away what is being clicked. */
  held = false;
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "Worktrees";
  }
  getIcon() {
    return "folder-git-2";
  }
  async onOpen() {
    this.contentEl.empty();
    this.contentEl.addClass("worktrees-view");
    this.topEl = this.contentEl.createDiv({ cls: "worktrees-top" });
    this.bodyEl = this.contentEl.createDiv({ cls: "worktrees-body" });
    this.registerDomEvent(this.contentEl, "pointerdown", () => this.held = true);
    const release = () => {
      if (!this.held) return;
      this.held = false;
      if (this.timer === null) this.later(0);
    };
    this.registerDomEvent(this.contentEl.ownerDocument, "pointerup", release);
    this.registerDomEvent(this.contentEl.ownerDocument, "pointercancel", release);
    this.draw();
    this.host.opened();
  }
  async onClose() {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    this.topEl = this.bodyEl = this.summaryEl = null;
    this.host.closed();
  }
  /** With `path`, only that row's size changed. */
  changed(path) {
    if (path === void 0) return this.later(Math.max(0, this.drawnAt + DRAW_EVERY - Date.now()));
    const size = this.host.model.sizes.get(path);
    const meta = this.metas.get(path);
    if (meta && size !== void 0) meta.setText(sizeText(size));
    this.summaryEl?.setText(this.summary(this.host.model.rows()));
  }
  later(ms) {
    if (this.timer !== null || !this.bodyEl) return;
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (!this.held) this.draw();
    }, ms);
  }
  draw() {
    const { topEl: top, bodyEl: body } = this;
    if (!top || !body) return;
    this.drawnAt = Date.now();
    const { model } = this.host;
    const rows = model.state === "ready" ? model.rows() : [];
    const scroll = body.scrollTop;
    const focused = top.ownerDocument.activeElement?.closest("[data-worktree-focus]")?.dataset.worktreeFocus;
    top.empty();
    body.empty();
    this.metas.clear();
    this.summaryEl = null;
    if (model.state === "loading") import_helenite.ui.loadingState(body, "Looking for worktrees\u2026");
    else if (model.state === "no-git") import_helenite.ui.emptyState(body, "This project is not in a git repository.");
    else if (model.state === "error") import_helenite.ui.errorState(body, `Could not list the worktrees. ${model.error}`, () => void model.check());
    else if (!rows.length && !model.checking && !model.kept.length) import_helenite.ui.emptyState(body, "No worktrees. Sessions that work on their own branch show up here.");
    else {
      this.drawTop(top, rows);
      if (model.kept.length) this.drawKept(body, model.kept);
      if (!rows.length && model.checking) import_helenite.ui.loadingState(body, "Checking worktrees\u2026");
      for (const g of GROUPS) this.drawGroup(body, g, rows.filter((r) => r.group === g.id));
    }
    body.scrollTop = scroll;
    if (focused) this.contentEl.querySelector(`[data-worktree-focus="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  }
  summary(rows) {
    const { model } = this.host;
    if (model.removing) return `Removing ${Math.min(model.removing.done + 1, model.removing.total)} of ${model.removing.total}\u2026`;
    if (model.checking) return model.checking.total ? `Checking ${model.checking.done} of ${model.checking.total}\u2026` : "Checking\u2026";
    const count = `${rows.length} ${rows.length === 1 ? "worktree" : "worktrees"}`;
    const { bytes, all } = total(model, rows);
    return bytes ? `${count}, ${sizeText(bytes)}${all ? "" : " so far"}` : count;
  }
  drawTop(top, rows) {
    const { model } = this.host;
    this.summaryEl = top.createSpan({ cls: "worktrees-summary", text: this.summary(rows) });
    const busy = !!model.checking || !!model.removing;
    const go = rows.filter((r) => r.group === "go");
    if (go.length) {
      const b = import_helenite.ui.button(top, { text: `Remove ${go.length}\u2026`, disabled: busy, onClick: () => void this.host.confirmRemove(go) });
      b.el.dataset.worktreeFocus = "remove";
    }
    const again = import_helenite.ui.button(top, { variant: "icon", icon: "refresh-cw", label: "Check again", disabled: busy, onClick: () => void model.check() });
    again.el.dataset.worktreeFocus = "again";
  }
  /** What was to be removed and stayed. */
  drawKept(body, kept) {
    const text = body.ownerDocument.createDocumentFragment();
    const line = (t) => text.append(Object.assign(body.ownerDocument.createElement("div"), { textContent: t }));
    if (kept.length > 1) line(`${kept.length} worktrees stayed.`);
    for (const k of kept.slice(0, 3)) line(`${k.title} stayed. ${k.why}.`);
    if (kept.length > 3) line("The others say why on their rows.");
    import_helenite.ui.callout(body, {
      tone: "warning",
      text,
      action: { variant: "icon", icon: "x", label: "Dismiss", onClick: () => (this.host.model.kept = [], this.draw()) }
    });
  }
  drawGroup(body, group, rows) {
    if (!rows.length) return;
    const el = import_helenite.ui.listGroup(body, {
      title: group.title,
      count: rows.length,
      collapsed: this.folded.has(group.id),
      onToggle: (c) => c ? this.folded.add(group.id) : this.folded.delete(group.id)
    });
    for (const row of rows) this.drawRow(el.body, row);
  }
  drawRow(parent, row) {
    const { model } = this.host;
    const { ticket, reason, group } = row;
    const { path } = row.facts.w;
    const size = model.sizes.get(path);
    const changes = this.host.showChanges();
    const open = ticket && (() => void this.host.openTicket(ticket.id));
    const actions = [
      ...open ? [{ id: "ticket", icon: "arrow-up-right", label: "Open ticket", onClick: open }] : [],
      ...changes ? [{ id: "changes", icon: "file-diff", label: "Show changes", onClick: () => changes(path) }] : [],
      { id: "folder", icon: "folder-open", label: "Show in Finder", onClick: () => this.host.showFolder(path) },
      ...group === "go" ? [{ id: "remove", icon: "trash-2", label: "Remove worktree", onClick: () => void this.host.confirmRemove([row]) }] : []
    ];
    const el = import_helenite.ui.listRow(parent, {
      title: row.title,
      sub: row.sub,
      meta: size === void 0 ? "" : sizeText(size),
      ...reason ? { status: { text: reason.text, tone: reason.tone, title: reason.detail } } : {},
      actions,
      ...open ? { onClick: open } : {},
      menu: () => actions.map((a) => ({ title: a.label, icon: a.icon, onClick: a.onClick, danger: a.id === "remove" }))
    });
    el.dataset.worktreeFocus = path;
    for (const b of Array.from(el.querySelectorAll("[data-action]"))) b.dataset.worktreeFocus = `${b.dataset.action}:${path}`;
    const meta = el.querySelector(".hel-list-row-meta");
    if (meta) this.metas.set(path, meta);
  }
};
function total(model, rows) {
  return { bytes: rows.reduce((n, r) => n + (model.sizes.get(r.facts.w.path) ?? 0), 0), all: model.allMeasured(rows) };
}

// src/main.ts
var WorktreesPlugin = class extends import_obsidian2.Plugin {
  open = 0;
  plugin = (id) => this.app.plugins?.getPlugin?.(id);
  model = new Worktrees({
    root: () => this.root(),
    roots: () => this.roots(),
    tickets: () => readTickets(this.plugin),
    sessions: () => readSessions(this.plugin),
    changed: (path) => {
      for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof WorktreesView) leaf.view.changed(path);
    }
  });
  async onload() {
    this.registerView(VIEW_TYPE, (leaf) => new WorktreesView(leaf, this));
    this.addCommand({ id: "open", name: "Show", icon: "folder-git-2", callback: () => void this.openView() });
    this.addCommand({ id: "open-right", name: "Show in right sidebar", icon: "folder-git-2", callback: () => void this.openView(true) });
    this.registerEvent(this.app.workspace.on("work-queue:changed", () => void this.model.readSessions()));
    this.register(() => this.model.end());
  }
  root() {
    const { adapter } = this.app.vault;
    return adapter instanceof import_obsidian2.FileSystemAdapter ? adapter.getBasePath() : adapter.basePath ?? "";
  }
  /** The folders projects are opened from, this one first. */
  async roots() {
    const list = window.helenite?.vaults?.list;
    const vaults = typeof list === "function" ? await list() : [];
    if (!Array.isArray(vaults)) throw new Error("Helenite did not say");
    return [this.root(), ...vaults.map((v) => v?.root ?? "")];
  }
  opened() {
    this.open++;
    this.app.workspace.onLayoutReady(() => {
      if (this.open) void this.model.check();
    });
  }
  closed() {
    if (--this.open <= 0) this.model.stop();
  }
  async openTicket(id) {
    if (!await openTicket(this.plugin, id)) import_helenite2.ui.notice(`Could not open ${id} in the work queue.`, { kind: "error" });
  }
  showFolder(path) {
    const show = window.helenite?.external?.showItemInFolder;
    if (typeof show === "function") show(path);
    else window.require?.("electron")?.shell?.showItemInFolder(path);
  }
  showChanges() {
    const changes = this.plugin("changes");
    return typeof changes?.showCopy === "function" ? (path) => void changes.showCopy(path) : null;
  }
  async confirmRemove(rows) {
    const one = rows.length === 1 ? rows[0] : null;
    const { bytes, all } = total(this.model, rows);
    const size = bytes ? `, ${all ? "" : "at least "}${sizeText(bytes)}${one ? "" : " in all"}` : "";
    const ok = await import_helenite2.ui.confirm(this.app, {
      title: one ? "Remove this worktree?" : `Remove ${rows.length} worktrees?`,
      message: `${one ? `The folder of \u201C${one.title}\u201D is` : "Their folders are"} deleted${size}. Builds, installed packages and other files git ignores go with ${one ? "it" : "them"}, for good. Every commit and branch stays.`,
      action: "Remove",
      danger: true
    });
    if (ok) await this.model.remove(rows);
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL21vZGVsLnRzIiwgIi4uL3NyYy9naXQudHMiLCAiLi4vc3JjL2xvc3MudHMiLCAiLi4vc3JjL3BhdGhzLnRzIiwgIi4uL3NyYy9pbi11c2UudHMiLCAiLi4vc3JjL3J1bi50cyIsICIuLi9zcmMvc29ydC50cyIsICIuLi9zcmMvcXVldWUudHMiLCAiLi4vc3JjL3ZpZXcudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFdvcmt0cmVlczogdGhlIGZvbGRlcnMgYWdlbnRzIHdvcmtlZCBpbiBhbmQgbGVmdCBiZWhpbmQsIGFuZCBhIHdheSB0byByZW1vdmUgdGhvc2UgdGhhdCBob2xkIG5vdGhpbmcuXG5pbXBvcnQgeyBGaWxlU3lzdGVtQWRhcHRlciwgUGx1Z2luLCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IFdvcmt0cmVlcyB9IGZyb20gJy4vbW9kZWwnO1xuaW1wb3J0IHsgb3BlblRpY2tldCwgcmVhZFNlc3Npb25zLCByZWFkVGlja2V0cyB9IGZyb20gJy4vcXVldWUnO1xuaW1wb3J0IHsgc2l6ZVRleHQsIHR5cGUgUm93IH0gZnJvbSAnLi9zb3J0JztcbmltcG9ydCB7IHRvdGFsLCBWSUVXX1RZUEUsIFdvcmt0cmVlc1ZpZXcsIHR5cGUgVmlld0hvc3QgfSBmcm9tICcuL3ZpZXcnO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBXb3JrdHJlZXNQbHVnaW4gZXh0ZW5kcyBQbHVnaW4gaW1wbGVtZW50cyBWaWV3SG9zdCB7XG4gIHByaXZhdGUgb3BlbiA9IDA7XG4gIHByaXZhdGUgcmVhZG9ubHkgcGx1Z2luID0gKGlkOiBzdHJpbmcpOiB1bmtub3duID0+ICh0aGlzLmFwcCBhcyBhbnkpLnBsdWdpbnM/LmdldFBsdWdpbj8uKGlkKTtcblxuICByZWFkb25seSBtb2RlbCA9IG5ldyBXb3JrdHJlZXMoe1xuICAgIHJvb3Q6ICgpID0+IHRoaXMucm9vdCgpLFxuICAgIHJvb3RzOiAoKSA9PiB0aGlzLnJvb3RzKCksXG4gICAgdGlja2V0czogKCkgPT4gcmVhZFRpY2tldHModGhpcy5wbHVnaW4pLFxuICAgIHNlc3Npb25zOiAoKSA9PiByZWFkU2Vzc2lvbnModGhpcy5wbHVnaW4pLFxuICAgIGNoYW5nZWQ6IChwYXRoKSA9PiB7XG4gICAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpKSBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgV29ya3RyZWVzVmlldykgbGVhZi52aWV3LmNoYW5nZWQocGF0aCk7XG4gICAgfSxcbiAgfSk7XG5cbiAgYXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfVFlQRSwgKGxlYWY6IFdvcmtzcGFjZUxlYWYpID0+IG5ldyBXb3JrdHJlZXNWaWV3KGxlYWYsIHRoaXMpKTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4nLCBuYW1lOiAnU2hvdycsIGljb246ICdmb2xkZXItZ2l0LTInLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLm9wZW5WaWV3KCkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdvcGVuLXJpZ2h0JywgbmFtZTogJ1Nob3cgaW4gcmlnaHQgc2lkZWJhcicsIGljb246ICdmb2xkZXItZ2l0LTInLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLm9wZW5WaWV3KHRydWUpIH0pO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCgodGhpcy5hcHAud29ya3NwYWNlIGFzIGFueSkub24oJ3dvcmstcXVldWU6Y2hhbmdlZCcsICgpID0+IHZvaWQgdGhpcy5tb2RlbC5yZWFkU2Vzc2lvbnMoKSkpO1xuICAgIHRoaXMucmVnaXN0ZXIoKCkgPT4gdGhpcy5tb2RlbC5lbmQoKSk7XG4gIH1cblxuICBwcml2YXRlIHJvb3QoKTogc3RyaW5nIHtcbiAgICBjb25zdCB7IGFkYXB0ZXIgfSA9IHRoaXMuYXBwLnZhdWx0O1xuICAgIHJldHVybiBhZGFwdGVyIGluc3RhbmNlb2YgRmlsZVN5c3RlbUFkYXB0ZXIgPyBhZGFwdGVyLmdldEJhc2VQYXRoKCkgOiAoYWRhcHRlciBhcyBhbnkpLmJhc2VQYXRoID8/ICcnO1xuICB9XG5cbiAgLyoqIFRoZSBmb2xkZXJzIHByb2plY3RzIGFyZSBvcGVuZWQgZnJvbSwgdGhpcyBvbmUgZmlyc3QuICovXG4gIHByaXZhdGUgYXN5bmMgcm9vdHMoKTogUHJvbWlzZTxzdHJpbmdbXT4ge1xuICAgIGNvbnN0IGxpc3QgPSAod2luZG93IGFzIGFueSkuaGVsZW5pdGU/LnZhdWx0cz8ubGlzdDtcbiAgICBjb25zdCB2YXVsdHM6IHVua25vd24gPSB0eXBlb2YgbGlzdCA9PT0gJ2Z1bmN0aW9uJyA/IGF3YWl0IGxpc3QoKSA6IFtdO1xuICAgIGlmICghQXJyYXkuaXNBcnJheSh2YXVsdHMpKSB0aHJvdyBuZXcgRXJyb3IoJ0hlbGVuaXRlIGRpZCBub3Qgc2F5Jyk7XG4gICAgcmV0dXJuIFt0aGlzLnJvb3QoKSwgLi4udmF1bHRzLm1hcCgodjogeyByb290Pzogc3RyaW5nIH0pID0+IHY/LnJvb3QgPz8gJycpXTtcbiAgfVxuXG4gIG9wZW5lZCgpOiB2b2lkIHtcbiAgICB0aGlzLm9wZW4rKztcbiAgICAvLyBSZXN0b3JlZCB3aXRoIHRoZSB3aW5kb3c6IHRpY2tldHMgYW5kIHNlc3Npb25zIGFyZSBrbm93biBvbmNlIHRoZSBsYXlvdXQgaXMgYmFjay5cbiAgICB0aGlzLmFwcC53b3Jrc3BhY2Uub25MYXlvdXRSZWFkeSgoKSA9PiB7XG4gICAgICBpZiAodGhpcy5vcGVuKSB2b2lkIHRoaXMubW9kZWwuY2hlY2soKTtcbiAgICB9KTtcbiAgfVxuXG4gIGNsb3NlZCgpOiB2b2lkIHtcbiAgICBpZiAoLS10aGlzLm9wZW4gPD0gMCkgdGhpcy5tb2RlbC5zdG9wKCk7XG4gIH1cblxuICBhc3luYyBvcGVuVGlja2V0KGlkOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoIShhd2FpdCBvcGVuVGlja2V0KHRoaXMucGx1Z2luLCBpZCkpKSB1aS5ub3RpY2UoYENvdWxkIG5vdCBvcGVuICR7aWR9IGluIHRoZSB3b3JrIHF1ZXVlLmAsIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgfVxuXG4gIHNob3dGb2xkZXIocGF0aDogc3RyaW5nKTogdm9pZCB7XG4gICAgY29uc3Qgc2hvdyA9ICh3aW5kb3cgYXMgYW55KS5oZWxlbml0ZT8uZXh0ZXJuYWw/LnNob3dJdGVtSW5Gb2xkZXI7XG4gICAgaWYgKHR5cGVvZiBzaG93ID09PSAnZnVuY3Rpb24nKSBzaG93KHBhdGgpO1xuICAgIGVsc2UgKHdpbmRvdyBhcyBhbnkpLnJlcXVpcmU/LignZWxlY3Ryb24nKT8uc2hlbGw/LnNob3dJdGVtSW5Gb2xkZXIocGF0aCk7XG4gIH1cblxuICBzaG93Q2hhbmdlcygpOiAoKHBhdGg6IHN0cmluZykgPT4gdm9pZCkgfCBudWxsIHtcbiAgICBjb25zdCBjaGFuZ2VzID0gdGhpcy5wbHVnaW4oJ2NoYW5nZXMnKSBhcyB7IHNob3dDb3B5PyhwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IH0gfCBudWxsIHwgdW5kZWZpbmVkO1xuICAgIHJldHVybiB0eXBlb2YgY2hhbmdlcz8uc2hvd0NvcHkgPT09ICdmdW5jdGlvbicgPyAocGF0aCkgPT4gdm9pZCBjaGFuZ2VzLnNob3dDb3B5IShwYXRoKSA6IG51bGw7XG4gIH1cblxuICBhc3luYyBjb25maXJtUmVtb3ZlKHJvd3M6IFJvd1tdKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3Qgb25lID0gcm93cy5sZW5ndGggPT09IDEgPyByb3dzWzBdISA6IG51bGw7XG4gICAgY29uc3QgeyBieXRlcywgYWxsIH0gPSB0b3RhbCh0aGlzLm1vZGVsLCByb3dzKTtcbiAgICBjb25zdCBzaXplID0gYnl0ZXMgPyBgLCAke2FsbCA/ICcnIDogJ2F0IGxlYXN0ICd9JHtzaXplVGV4dChieXRlcyl9JHtvbmUgPyAnJyA6ICcgaW4gYWxsJ31gIDogJyc7XG4gICAgY29uc3Qgb2sgPSBhd2FpdCB1aS5jb25maXJtKHRoaXMuYXBwLCB7XG4gICAgICB0aXRsZTogb25lID8gJ1JlbW92ZSB0aGlzIHdvcmt0cmVlPycgOiBgUmVtb3ZlICR7cm93cy5sZW5ndGh9IHdvcmt0cmVlcz9gLFxuICAgICAgbWVzc2FnZTogYCR7b25lID8gYFRoZSBmb2xkZXIgb2YgXHUyMDFDJHtvbmUudGl0bGV9XHUyMDFEIGlzYCA6ICdUaGVpciBmb2xkZXJzIGFyZSd9IGRlbGV0ZWQke3NpemV9LiBCdWlsZHMsIGluc3RhbGxlZCBwYWNrYWdlcyBhbmQgb3RoZXIgZmlsZXMgZ2l0IGlnbm9yZXMgZ28gd2l0aCAke29uZSA/ICdpdCcgOiAndGhlbSd9LCBmb3IgZ29vZC4gRXZlcnkgY29tbWl0IGFuZCBicmFuY2ggc3RheXMuYCxcbiAgICAgIGFjdGlvbjogJ1JlbW92ZScsXG4gICAgICBkYW5nZXI6IHRydWUsXG4gICAgfSk7XG4gICAgaWYgKG9rKSBhd2FpdCB0aGlzLm1vZGVsLnJlbW92ZShyb3dzKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgb3BlblZpZXcocmlnaHQgPSBmYWxzZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHsgd29ya3NwYWNlIH0gPSB0aGlzLmFwcDtcbiAgICBjb25zdCBleGlzdGluZyA9IHdvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19UWVBFKS5maW5kKChsKSA9PiAhcmlnaHQgfHwgbC5nZXRSb290KCkgPT09IHdvcmtzcGFjZS5yaWdodFNwbGl0KTtcbiAgICBjb25zdCBsZWFmID0gZXhpc3RpbmcgPz8gKHJpZ2h0ID8gd29ya3NwYWNlLmdldFJpZ2h0TGVhZihmYWxzZSkgOiB3b3Jrc3BhY2UuZ2V0TGVhZigndGFiJykpO1xuICAgIGlmICghbGVhZikgcmV0dXJuO1xuICAgIGlmICghZXhpc3RpbmcpIGF3YWl0IGxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogVklFV19UWVBFLCBhY3RpdmU6IHRydWUgfSk7XG4gICAgYXdhaXQgd29ya3NwYWNlLnJldmVhbExlYWYobGVhZik7XG4gIH1cbn1cbiIsICIvLyBUaGUgbGlzdCBiZWhpbmQgdGhlIHZpZXc6IGZpbmRzIHRoZSB3b3JrdHJlZXMsIGNoZWNrcyBlYWNoLCBtZWFzdXJlcyB0aGVtIG9uZSBhdCBhIHRpbWUsIGFuZCByZW1vdmVzIHRob3NlIHRoYXQgY2FuIGdvLlxuaW1wb3J0IHsgZXhpc3RzU3luYyB9IGZyb20gJ2ZzJztcbmltcG9ydCB7IGJhc2VuYW1lIH0gZnJvbSAncGF0aCc7XG5pbXBvcnQgeyBsYXN0QWN0aXZlLCBsaXN0V29ya3RyZWVzLCB0eXBlIFdvcmt0cmVlIH0gZnJvbSAnLi9naXQnO1xuaW1wb3J0IHsgaW5Vc2UsIGxvb2tBcm91bmQsIHR5cGUgQXJvdW5kIH0gZnJvbSAnLi9pbi11c2UnO1xuaW1wb3J0IHsgZmFpbGVkLCB3b3VsZExvc2UgfSBmcm9tICcuL2xvc3MnO1xuaW1wb3J0IHsgcnVuQ29tbWFuZCwgdHlwZSBSdW4gfSBmcm9tICcuL3J1bic7XG5pbXBvcnQgeyBHUk9VUFMsIHNvcnRPbmUsIHR5cGUgRmFjdHMsIHR5cGUgUmVhc29uLCB0eXBlIFJvdywgdHlwZSBUaWNrZXRzIH0gZnJvbSAnLi9zb3J0JztcblxuLyoqIEhvdyBtYW55IGZvbGRlcnMgYXJlIGNoZWNrZWQgYXQgb25jZS4gKi9cbmNvbnN0IEFUX09OQ0UgPSA0O1xuXG5leHBvcnQgaW50ZXJmYWNlIERlcHMge1xuICAvKiogVGhlIHByb2plY3QncyBmb2xkZXIuICovXG4gIHJvb3QoKTogc3RyaW5nO1xuICAvKiogVGhlIGZvbGRlcnMgcHJvamVjdHMgYXJlIG9wZW5lZCBmcm9tLiAqL1xuICByb290cygpOiBQcm9taXNlPHN0cmluZ1tdPjtcbiAgdGlja2V0cygpOiBUaWNrZXRzIHwgbnVsbDtcbiAgLyoqIFRoZSBvcGVuIHNlc3Npb25zLCBvciBudWxsIHdoZW4gdGhleSBjYW5ub3QgYmUgdG9sZC4gKi9cbiAgc2Vzc2lvbnMoKTogUHJvbWlzZTxSZWFkb25seVNldDxzdHJpbmc+IHwgbnVsbD47XG4gIC8qKiBTb21ldGhpbmcgdG8gZHJhdyBhZ2Fpbjsgd2l0aCBgcGF0aGAsIG9ubHkgdGhlIHNpemUgb2YgdGhhdCByb3cuICovXG4gIGNoYW5nZWQocGF0aD86IHN0cmluZyk6IHZvaWQ7XG4gIHJ1bj86IFJ1bjtcbiAgbm93PygpOiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUHJvZ3Jlc3Mge1xuICBkb25lOiBudW1iZXI7XG4gIHRvdGFsOiBudW1iZXI7XG59XG4vKiogQSB3b3JrdHJlZSB0aGF0IHdhcyB0byBiZSByZW1vdmVkIGFuZCB3YXMgbm90LiAqL1xuZXhwb3J0IGludGVyZmFjZSBLZXB0IHtcbiAgdGl0bGU6IHN0cmluZztcbiAgd2h5OiBzdHJpbmc7XG59XG5cbmV4cG9ydCBjbGFzcyBXb3JrdHJlZXMge1xuICBzdGF0ZTogJ2xvYWRpbmcnIHwgJ25vLWdpdCcgfCAnZXJyb3InIHwgJ3JlYWR5JyA9ICdsb2FkaW5nJztcbiAgZXJyb3IgPSAnJztcbiAgLyoqIFNldCB3aGlsZSB0aGUgZm9sZGVycyBhcmUgYmVpbmcgY2hlY2tlZC4gKi9cbiAgY2hlY2tpbmc6IFByb2dyZXNzIHwgbnVsbCA9IG51bGw7XG4gIC8qKiBTZXQgd2hpbGUgd29ya3RyZWVzIGFyZSBiZWluZyByZW1vdmVkLiAqL1xuICByZW1vdmluZzogUHJvZ3Jlc3MgfCBudWxsID0gbnVsbDtcbiAga2VwdDogS2VwdFtdID0gW107XG4gIC8qKiBCeXRlcyBieSBwYXRoLiAqL1xuICByZWFkb25seSBzaXplcyA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgcHJpdmF0ZSBmYWN0cyA9IG5ldyBNYXA8c3RyaW5nLCBGYWN0cz4oKTtcbiAgcHJpdmF0ZSBzZXNzaW9uczogUmVhZG9ubHlTZXQ8c3RyaW5nPiB8IG51bGwgPSBudWxsO1xuICAvKiogVGhvc2UgbWVhc3VyZWQgc2luY2UgdGhlIGxhc3QgXCJDaGVjayBhZ2FpblwiLCBvciB0aGF0IGNvdWxkIG5vdCBiZS4gKi9cbiAgcHJpdmF0ZSBtZWFzdXJlZCA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICAvKiogUmVtb3ZlZCBzaW5jZSB0aGUgcnVubmluZyBjaGVjayBiZWdhbiwgd2hpY2ggbWF5IHN0aWxsIGhhdmUgdGhlbSBvbiBpdHMgbGlzdC4gKi9cbiAgcHJpdmF0ZSByZW1vdmVkID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIHByaXZhdGUgcXVldWU6IFJvd1tdID0gW107XG4gIC8qKiBFbmRzIHRoZSBjaGVjayBhbmQgdGhlIG1lYXN1cmluZzsgbnVsbCB3aGlsZSBubyB2aWV3IGlzIG9wZW4uICovXG4gIHByaXZhdGUgc3RvcHBlcjogQWJvcnRDb250cm9sbGVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbWVhc3VyaW5nID0gZmFsc2U7XG4gIHByaXZhdGUgZW5kZWQgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3Rvcihwcml2YXRlIGQ6IERlcHMpIHt9XG5cbiAgcHJpdmF0ZSBnZXQgcnVuKCk6IFJ1biB7XG4gICAgcmV0dXJuIHRoaXMuZC5ydW4gPz8gcnVuQ29tbWFuZDtcbiAgfVxuICBwcml2YXRlIG5vdygpOiBudW1iZXIge1xuICAgIHJldHVybiB0aGlzLmQubm93Py4oKSA/PyBEYXRlLm5vdygpO1xuICB9XG5cbiAgLyoqIFRoZSByb3dzIGluIHRoZSBvcmRlciB0aGV5IGFyZSBkcmF3bjogYnkgZ3JvdXAsIHRoZSBsb25nZXN0IGxlZnQgZmlyc3QuICovXG4gIHJvd3MoKTogUm93W10ge1xuICAgIGNvbnN0IHRpY2tldHMgPSB0aGlzLmQudGlja2V0cygpO1xuICAgIGNvbnN0IG9yZGVyID0gKHI6IFJvdykgPT4gR1JPVVBTLmZpbmRJbmRleCgoZykgPT4gZy5pZCA9PT0gci5ncm91cCk7XG4gICAgcmV0dXJuIFsuLi50aGlzLmZhY3RzLnZhbHVlcygpXVxuICAgICAgLm1hcCgoZikgPT4gc29ydE9uZShmLCB0aWNrZXRzLCB0aGlzLnNlc3Npb25zLCB0aGlzLm5vdygpKSlcbiAgICAgIC5zb3J0KChhLCBiKSA9PiBvcmRlcihhKSAtIG9yZGVyKGIpIHx8IChhLmZhY3RzLmFjdGl2ZSA/PyAwKSAtIChiLmZhY3RzLmFjdGl2ZSA/PyAwKSB8fCBhLmZhY3RzLm5hbWUubG9jYWxlQ29tcGFyZShiLmZhY3RzLm5hbWUsIHVuZGVmaW5lZCwgeyBudW1lcmljOiB0cnVlIH0pKTtcbiAgfVxuXG4gIC8qKiBBIHZpZXcgb3BlbmVkLCBvciBcIkNoZWNrIGFnYWluXCIuICovXG4gIGFzeW5jIGNoZWNrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLmNoZWNraW5nIHx8IHRoaXMucmVtb3ZpbmcgfHwgdGhpcy5lbmRlZCkgcmV0dXJuO1xuICAgIHRoaXMuc3RvcHBlciA/Pz0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICAgIGNvbnN0IHsgc2lnbmFsIH0gPSB0aGlzLnN0b3BwZXI7XG4gICAgdGhpcy5jaGVja2luZyA9IHsgZG9uZTogMCwgdG90YWw6IDAgfTtcbiAgICB0aGlzLm1lYXN1cmVkLmNsZWFyKCk7XG4gICAgdGhpcy5yZW1vdmVkLmNsZWFyKCk7XG4gICAgdGhpcy5rZXB0ID0gW107XG4gICAgaWYgKHRoaXMuc3RhdGUgIT09ICdyZWFkeScpIHRoaXMuc3RhdGUgPSAnbG9hZGluZyc7XG4gICAgdGhpcy5kLmNoYW5nZWQoKTtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgdGhpcy5wYXNzKHNpZ25hbCk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgdGhpcy5mYWlsKCdlcnJvcicsIGUgaW5zdGFuY2VvZiBFcnJvciA/IGUubWVzc2FnZSA6IFN0cmluZyhlKSk7XG4gICAgfSBmaW5hbGx5IHtcbiAgICAgIC8vIENsb3NlZCBhbmQgb3BlbmVkIGFnYWluIG1lYW53aGlsZTogdGhlIGNoZWNrIHRoYXQgd2FzIGN1dCBvZmYgbWFrZXMgd2F5IGZvciBhIG5ldyBvbmUuXG4gICAgICB0aGlzLmNoZWNraW5nID0gbnVsbDtcbiAgICAgIGlmIChzaWduYWwuYWJvcnRlZCAmJiB0aGlzLnN0b3BwZXIpIHZvaWQgdGhpcy5jaGVjaygpO1xuICAgICAgZWxzZSB0aGlzLmQuY2hhbmdlZCgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZmFpbChzdGF0ZTogJ25vLWdpdCcgfCAnZXJyb3InLCBlcnJvciA9ICcnKTogdm9pZCB7XG4gICAgdGhpcy5zdGF0ZSA9IHN0YXRlO1xuICAgIHRoaXMuZXJyb3IgPSBlcnJvcjtcbiAgICB0aGlzLmZhY3RzLmNsZWFyKCk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHBhc3Moc2lnbmFsOiBBYm9ydFNpZ25hbCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHJ1bjogUnVuID0gKGNtZCwgYXJncywgY3dkLCBvKSA9PiB0aGlzLnJ1bihjbWQsIGFyZ3MsIGN3ZCwgeyAuLi5vLCBzaWduYWwgfSk7XG4gICAgY29uc3QgbGlzdGVkID0gYXdhaXQgbGlzdFdvcmt0cmVlcyhydW4sIHRoaXMuZC5yb290KCkpO1xuICAgIGlmIChzaWduYWwuYWJvcnRlZCkgcmV0dXJuO1xuICAgIGlmICghKCdsaXN0JyBpbiBsaXN0ZWQpKSByZXR1cm4gJ25vR2l0JyBpbiBsaXN0ZWQgPyB0aGlzLmZhaWwoJ25vLWdpdCcpIDogdGhpcy5mYWlsKCdlcnJvcicsIGxpc3RlZC5lcnJvcik7XG4gICAgLy8gT25lIHdob3NlIGZvbGRlciBpcyBnb25lIHRha2VzIG5vIHNwYWNlOyBnaXQgZm9yZ2V0cyBpdCBieSBpdHNlbGYuXG4gICAgY29uc3QgbGlzdCA9IGxpc3RlZC5saXN0LnNsaWNlKDEpLmZpbHRlcigodykgPT4gIXcuZ29uZSB8fCBleGlzdHNTeW5jKHcucGF0aCkpO1xuICAgIGNvbnN0IHBhdGhzID0gbmV3IFNldChsaXN0Lm1hcCgodykgPT4gdy5wYXRoKSk7XG4gICAgZm9yIChjb25zdCBwYXRoIG9mIHRoaXMuZmFjdHMua2V5cygpKSBpZiAoIXBhdGhzLmhhcyhwYXRoKSkgdGhpcy5mYWN0cy5kZWxldGUocGF0aCk7XG4gICAgdGhpcy5zdGF0ZSA9ICdyZWFkeSc7XG4gICAgdGhpcy5jaGVja2luZyA9IHsgZG9uZTogMCwgdG90YWw6IGxpc3QubGVuZ3RoIH07XG4gICAgdGhpcy5kLmNoYW5nZWQoKTtcbiAgICBjb25zdCBbYXJvdW5kLCBzZXNzaW9uc10gPSBhd2FpdCBQcm9taXNlLmFsbChbbG9va0Fyb3VuZChydW4sICgpID0+IHRoaXMuZC5yb290cygpKSwgdGhpcy5kLnNlc3Npb25zKCldKTtcbiAgICBpZiAoc2lnbmFsLmFib3J0ZWQpIHJldHVybjtcbiAgICB0aGlzLnNlc3Npb25zID0gc2Vzc2lvbnM7XG4gICAgY29uc3Qgd2FpdGluZyA9IFsuLi5saXN0XTtcbiAgICBjb25zdCB3b3JrZXIgPSBhc3luYyAoKSA9PiB7XG4gICAgICBmb3IgKGxldCB3ID0gd2FpdGluZy5zaGlmdCgpOyB3ICYmICFzaWduYWwuYWJvcnRlZDsgdyA9IHdhaXRpbmcuc2hpZnQoKSkge1xuICAgICAgICBjb25zdCBmYWN0cyA9IGF3YWl0IGxvb2socnVuLCB3LCBhc3luYyAoKSA9PiBhcm91bmQpO1xuICAgICAgICBpZiAoc2lnbmFsLmFib3J0ZWQpIHJldHVybjtcbiAgICAgICAgaWYgKCF0aGlzLnJlbW92ZWQuaGFzKHcucGF0aCkpIHRoaXMuZmFjdHMuc2V0KHcucGF0aCwgZmFjdHMpO1xuICAgICAgICB0aGlzLmNoZWNraW5nIS5kb25lKys7XG4gICAgICAgIHRoaXMuZC5jaGFuZ2VkKCk7XG4gICAgICAgIHZvaWQgdGhpcy5tZWFzdXJlKCk7XG4gICAgICB9XG4gICAgfTtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChBcnJheS5mcm9tKHsgbGVuZ3RoOiBBVF9PTkNFIH0sIHdvcmtlcikpO1xuICB9XG5cbiAgLyoqIEEgdmlldyBjbG9zZWQgYW5kIG5vbmUgaXMgbGVmdC4gQSByZW1vdmFsIGdvZXMgb247IHRoZSByZXN0IHN0b3BzLiAqL1xuICBzdG9wKCk6IHZvaWQge1xuICAgIHRoaXMuc3RvcHBlcj8uYWJvcnQoKTtcbiAgICB0aGlzLnN0b3BwZXIgPSBudWxsO1xuICB9XG5cbiAgLyoqIFRoZSBwbHVnaW4gaXMgdHVybmVkIG9mZjogbm90aGluZyBtb3JlIGlzIHJlbW92ZWQgYWZ0ZXIgdGhlIG9uZSB1bmRlciB3YXkuICovXG4gIGVuZCgpOiB2b2lkIHtcbiAgICB0aGlzLmVuZGVkID0gdHJ1ZTtcbiAgICB0aGlzLnF1ZXVlID0gW107XG4gICAgdGhpcy5zdG9wKCk7XG4gIH1cblxuICAvKiogVGhlIHF1ZXVlIHNhaWQgdGhhdCBzb21ldGhpbmcgY2hhbmdlZDogd2hldGhlciBhIHNlc3Npb24gaXMgb3BlbiBtYXkgaGF2ZSB0b28uICovXG4gIGFzeW5jIHJlYWRTZXNzaW9ucygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoIXRoaXMuc3RvcHBlcikgcmV0dXJuO1xuICAgIHRoaXMuc2Vzc2lvbnMgPSBhd2FpdCB0aGlzLmQuc2Vzc2lvbnMoKTtcbiAgICB0aGlzLmQuY2hhbmdlZCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBtZWFzdXJlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLm1lYXN1cmluZykgcmV0dXJuO1xuICAgIHRoaXMubWVhc3VyaW5nID0gdHJ1ZTtcbiAgICB0cnkge1xuICAgICAgZm9yICg7Oykge1xuICAgICAgICBjb25zdCBzaWduYWwgPSB0aGlzLnN0b3BwZXI/LnNpZ25hbDtcbiAgICAgICAgY29uc3QgbmV4dCA9IHRoaXMucm93cygpLmZpbmQoKHIpID0+ICF0aGlzLm1lYXN1cmVkLmhhcyhyLmZhY3RzLncucGF0aCkpPy5mYWN0cy53LnBhdGg7XG4gICAgICAgIGlmICghc2lnbmFsIHx8ICFuZXh0KSByZXR1cm47XG4gICAgICAgIC8vIGR1IGV4aXRzIDEgd2hlbiBpdCBjb3VsZCBub3QgcmVhZCBzb21lIGZvbGRlciwgYW5kIHN0aWxsIGNvdW50cyB0aGUgcmVzdC5cbiAgICAgICAgY29uc3QgciA9IGF3YWl0IHRoaXMucnVuKCdkdScsIFsnLXNrJywgbmV4dF0sICcvJywgeyB0aW1lb3V0OiA2MDBfMDAwLCBzaWduYWwgfSk7XG4gICAgICAgIGlmIChzaWduYWwuYWJvcnRlZCkgY29udGludWU7XG4gICAgICAgIHRoaXMubWVhc3VyZWQuYWRkKG5leHQpO1xuICAgICAgICBjb25zdCBrYiA9IC9eKFxcZCspXFx0Ly5leGVjKHIuc3Rkb3V0KT8uWzFdO1xuICAgICAgICBpZiAoa2IgJiYgdGhpcy5mYWN0cy5oYXMobmV4dCkpIHRoaXMuc2l6ZXMuc2V0KG5leHQsIE51bWJlcihrYikgKiAxMDI0KTtcbiAgICAgICAgdGhpcy5kLmNoYW5nZWQobmV4dCk7XG4gICAgICB9XG4gICAgfSBmaW5hbGx5IHtcbiAgICAgIHRoaXMubWVhc3VyaW5nID0gZmFsc2U7XG4gICAgfVxuICB9XG5cbiAgLyoqIFdoZXRoZXIgZXZlcnkgcm93IGhhcyBiZWVuIG1lYXN1cmVkLCBvciBjb3VsZCBub3QgYmUuICovXG4gIGFsbE1lYXN1cmVkKHJvd3M6IFJvd1tdKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHJvd3MuZXZlcnkoKHIpID0+IHRoaXMuc2l6ZXMuaGFzKHIuZmFjdHMudy5wYXRoKSB8fCB0aGlzLm1lYXN1cmVkLmhhcyhyLmZhY3RzLncucGF0aCkpO1xuICB9XG5cbiAgLyoqIFJlbW92ZXMgdGhlIHdvcmt0cmVlcyBvZiBgcm93c2AsIGFzIHRoZSB1c2VyIHNhdyB0aGVtLCBvbmUgYWZ0ZXIgYW5vdGhlci4gRWFjaCBpcyBjaGVja2VkIGFnYWluIHJpZ2h0IGJlZm9yZS4gKi9cbiAgYXN5bmMgcmVtb3ZlKHJvd3M6IFJvd1tdKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgYWRkID0gcm93cy5maWx0ZXIoKHIpID0+IHIuZ3JvdXAgPT09ICdnbycgJiYgIXRoaXMucXVldWUuaW5jbHVkZXMocikpO1xuICAgIGlmICh0aGlzLmVuZGVkIHx8ICFhZGQubGVuZ3RoKSByZXR1cm47XG4gICAgdGhpcy5xdWV1ZS5wdXNoKC4uLmFkZCk7XG4gICAgaWYgKHRoaXMucmVtb3ZpbmcpIHtcbiAgICAgIHRoaXMucmVtb3ZpbmcudG90YWwgKz0gYWRkLmxlbmd0aDtcbiAgICAgIHJldHVybiB0aGlzLmQuY2hhbmdlZCgpO1xuICAgIH1cbiAgICB0aGlzLnJlbW92aW5nID0geyBkb25lOiAwLCB0b3RhbDogYWRkLmxlbmd0aCB9O1xuICAgIHRoaXMua2VwdCA9IFtdO1xuICAgIHRoaXMuZC5jaGFuZ2VkKCk7XG4gICAgZm9yIChsZXQgcm93ID0gdGhpcy5xdWV1ZS5zaGlmdCgpOyByb3c7IHJvdyA9IHRoaXMucXVldWUuc2hpZnQoKSkge1xuICAgICAgY29uc3QgeyBwYXRoIH0gPSByb3cuZmFjdHMudztcbiAgICAgIGNvbnN0IHdoeSA9IGF3YWl0IHRoaXMucmVtb3ZlT25lKHJvdykuY2F0Y2goKGU6IHVua25vd24pID0+IGZhaWxlZChlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSkpKTtcbiAgICAgIGlmICh3aHkpIHtcbiAgICAgICAgdGhpcy5rZXB0LnB1c2goeyB0aXRsZTogcm93LnRpdGxlLCB3aHk6IHdoeS5kZXRhaWwgfSk7XG4gICAgICAgIC8vIEl0cyByb3cgc2F5cyBzbyB0b28sIHVudGlsIHRoZSBuZXh0IGNoZWNrLlxuICAgICAgICBjb25zdCBmYWN0cyA9IHRoaXMuZmFjdHMuZ2V0KHBhdGgpO1xuICAgICAgICBpZiAoZmFjdHMgJiYgdGhpcy5yb3dzKCkuZmluZCgocikgPT4gci5mYWN0cyA9PT0gZmFjdHMpPy5ncm91cCA9PT0gJ2dvJykgdGhpcy5mYWN0cy5zZXQocGF0aCwgeyAuLi5mYWN0cywgbG9zczogd2h5IH0pO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5yZW1vdmVkLmFkZChwYXRoKTtcbiAgICAgICAgdGhpcy5mYWN0cy5kZWxldGUocGF0aCk7XG4gICAgICAgIHRoaXMuc2l6ZXMuZGVsZXRlKHBhdGgpO1xuICAgICAgfVxuICAgICAgdGhpcy5yZW1vdmluZy5kb25lKys7XG4gICAgICB0aGlzLmQuY2hhbmdlZCgpO1xuICAgIH1cbiAgICB0aGlzLnJlbW92aW5nID0gbnVsbDtcbiAgICB0aGlzLmQuY2hhbmdlZCgpO1xuICB9XG5cbiAgLyoqIFJlbW92ZXMgb25lLCBvciBzYXlzIHdoeSBpdCBzdGF5cy4gKi9cbiAgcHJpdmF0ZSBhc3luYyByZW1vdmVPbmUocm93OiBSb3cpOiBQcm9taXNlPFJlYXNvbiB8IG51bGw+IHtcbiAgICBjb25zdCB7IHJ1biB9ID0gdGhpcztcbiAgICBjb25zdCB7IHcgfSA9IHJvdy5mYWN0cztcbiAgICBjb25zdCBsaXN0ZWQgPSBhc3luYyAoKSA9PiB7XG4gICAgICBjb25zdCBsID0gYXdhaXQgbGlzdFdvcmt0cmVlcyhydW4sIHRoaXMuZC5yb290KCkpO1xuICAgICAgcmV0dXJuICdsaXN0JyBpbiBsID8geyBtYWluOiBsLmxpc3RbMF0hLnBhdGgsIG5vdzogbC5saXN0LnNsaWNlKDEpLmZpbmQoKHgpID0+IHgucGF0aCA9PT0gdy5wYXRoKSB9IDogbnVsbDtcbiAgICB9O1xuICAgIGNvbnN0IHNhbWUgPSAoeDogV29ya3RyZWUgfCB1bmRlZmluZWQpOiB4IGlzIFdvcmt0cmVlID0+ICEheCAmJiB4LmhlYWQgPT09IHcuaGVhZCAmJiB4LmJyYW5jaCA9PT0gdy5icmFuY2ggJiYgeC5sb2NrZWQgPT09IHcubG9ja2VkO1xuICAgIGNvbnN0IG1vdmVkOiBSZWFzb24gPSB7IHRleHQ6ICdDaGFuZ2VkJywgZGV0YWlsOiAnSXQgY2hhbmdlZCBzaW5jZSBpdCB3YXMgbGlzdGVkJywgdG9uZTogJ3dhcm5pbmcnIH07XG5cbiAgICBjb25zdCBmaXJzdCA9IGF3YWl0IGxpc3RlZCgpO1xuICAgIGlmICghZmlyc3QpIHJldHVybiBmYWlsZWQoJ2dpdCBjb3VsZCBub3QgbGlzdCB0aGUgd29ya3RyZWVzJyk7XG4gICAgLy8gU29tZXRoaW5nIGVsc2UgcmVtb3ZlZCBpdCBtZWFud2hpbGUuXG4gICAgaWYgKCFmaXJzdC5ub3cgJiYgIWV4aXN0c1N5bmMody5wYXRoKSkgcmV0dXJuIG51bGw7XG4gICAgaWYgKCFmaXJzdC5ub3cpIHJldHVybiBtb3ZlZDtcbiAgICAvLyBXaGF0IGl0IGhvbGRzIGNvbWVzIGZpcnN0LCBhcyByZWFkaW5nIHRoYXQgaXMgc2xvdzsgd2hhdCBtYXkgY2hhbmdlIGluIGEgbW9tZW50IGlzIHJlYWQgbGFzdC5cbiAgICBjb25zdCBmYWN0cyA9IGF3YWl0IGxvb2socnVuLCBmaXJzdC5ub3csICgpID0+IGxvb2tBcm91bmQocnVuLCAoKSA9PiB0aGlzLmQucm9vdHMoKSkpO1xuICAgIHRoaXMuc2Vzc2lvbnMgPSBhd2FpdCB0aGlzLmQuc2Vzc2lvbnMoKTtcbiAgICBpZiAoIXRoaXMucmVtb3ZlZC5oYXMody5wYXRoKSkgdGhpcy5mYWN0cy5zZXQody5wYXRoLCBmYWN0cyk7XG4gICAgY29uc3QgYWdhaW4gPSBzb3J0T25lKGZhY3RzLCB0aGlzLmQudGlja2V0cygpLCB0aGlzLnNlc3Npb25zLCB0aGlzLm5vdygpKTtcbiAgICBpZiAoYWdhaW4uZ3JvdXAgIT09ICdnbycpIHJldHVybiBhZ2Fpbi5yZWFzb247XG4gICAgY29uc3QgbGFzdCA9IGF3YWl0IGxpc3RlZCgpO1xuICAgIGlmICghc2FtZShmaXJzdC5ub3cpIHx8ICFsYXN0IHx8ICFzYW1lKGxhc3Qubm93KSkgcmV0dXJuIG1vdmVkO1xuXG4gICAgLy8gT25seSB0aGUgbG9jayBqdXN0IGp1ZGdlZCB0byBiZSBsZWZ0IGJlaGluZC5cbiAgICBpZiAobGFzdC5ub3cubG9ja2VkICE9PSB1bmRlZmluZWQpIGF3YWl0IHJ1bignZ2l0JywgWyd3b3JrdHJlZScsICd1bmxvY2snLCB3LnBhdGhdLCBsYXN0Lm1haW4pO1xuICAgIC8vIE5vIHRpbWUgbGltaXQ6IGEgcmVtb3ZhbCBjdXQgb2ZmIHBhcnQtd2F5IGxlYXZlcyBhIHdvcmt0cmVlIHRoYXQgbG9va3MgY2hhbmdlZC5cbiAgICBsZXQgciA9IGF3YWl0IHJ1bignZ2l0JywgWyd3b3JrdHJlZScsICdyZW1vdmUnLCB3LnBhdGhdLCBsYXN0Lm1haW4sIHsgdGltZW91dDogMCB9KTtcbiAgICAvLyBHaXQgcmVmdXNlcyBhbnkgd29ya3RyZWUgd2l0aCBhIHN1Ym1vZHVsZSB1bmxlc3MgZm9yY2VkLiBUaGVpcnMgd2VyZSBjaGVja2VkIGFib3ZlLCBhbmQgb25lIC0tZm9yY2Ugc3RpbGwgcmVmdXNlc1xuICAgIC8vIGEgd29ya3RyZWUgbG9ja2VkIHNpbmNlIHRoZW4uXG4gICAgaWYgKHIuY29kZSAhPT0gMCAmJiAvY29udGFpbmluZyBzdWJtb2R1bGVzLy50ZXN0KHIuc3RkZXJyKSkgciA9IGF3YWl0IHJ1bignZ2l0JywgWyd3b3JrdHJlZScsICdyZW1vdmUnLCAnLS1mb3JjZScsIHcucGF0aF0sIGxhc3QubWFpbiwgeyB0aW1lb3V0OiAwIH0pO1xuICAgIGlmIChyLmNvZGUgPT09IDApIHJldHVybiBudWxsO1xuICAgIHJldHVybiB7IHRleHQ6ICdOb3QgcmVtb3ZlZCcsIGRldGFpbDogYGdpdCBkaWQgbm90IHJlbW92ZSBpdDogJHtyLnN0ZGVyci50cmltKCl9YCwgdG9uZTogJ3dhcm5pbmcnIH07XG4gIH1cbn1cblxuLyoqIFJlYWRzIGV2ZXJ5dGhpbmcgYWJvdXQgb25lIHdvcmt0cmVlLiBgYXJvdW5kYCBpcyBhc2tlZCBmb3IgbGFzdC4gKi9cbmFzeW5jIGZ1bmN0aW9uIGxvb2socnVuOiBSdW4sIHc6IFdvcmt0cmVlLCBhcm91bmQ6ICgpID0+IFByb21pc2U8QXJvdW5kPik6IFByb21pc2U8RmFjdHM+IHtcbiAgY29uc3QgW2xvc3MsIGFjdGl2ZV0gPSBhd2FpdCBQcm9taXNlLmFsbChbd291bGRMb3NlKHJ1biwgdy5wYXRoKS5jYXRjaCgoZTogdW5rbm93bikgPT4gZmFpbGVkKGUgaW5zdGFuY2VvZiBFcnJvciA/IGUubWVzc2FnZSA6IFN0cmluZyhlKSkpLCBsYXN0QWN0aXZlKHJ1biwgdy5wYXRoKV0pO1xuICBjb25zdCB7IHVzZWQsIHVuc3VyZSB9ID0gaW5Vc2UodywgYXdhaXQgYXJvdW5kKCkpO1xuICByZXR1cm4geyB3LCBuYW1lOiBiYXNlbmFtZSh3LnBhdGgpLCB1c2VkLCBsb3NzOiBsb3NzID8/IHVuc3VyZSwgYWN0aXZlIH07XG59XG4iLCAiLy8gVGhlIGxpdHRsZSBvZiBnaXQgdGhhdCB0aGUgbGlzdCBvZiB3b3JrdHJlZXMgcmVhZHMuXG5pbXBvcnQgeyBzdGF0U3luYyB9IGZyb20gJ2ZzJztcbmltcG9ydCB7IGpvaW4gfSBmcm9tICdwYXRoJztcbmltcG9ydCB0eXBlIHsgUnVuIH0gZnJvbSAnLi9ydW4nO1xuXG5leHBvcnQgaW50ZXJmYWNlIFdvcmt0cmVlIHtcbiAgcGF0aDogc3RyaW5nO1xuICBoZWFkOiBzdHJpbmc7XG4gIGJyYW5jaD86IHN0cmluZztcbiAgLyoqIFRoZSBsb2NrJ3MgcmVhc29uLCAnJyB3aXRob3V0IG9uZTsgYWJzZW50IHdoZW4gdW5sb2NrZWQuICovXG4gIGxvY2tlZD86IHN0cmluZztcbiAgLyoqIEdpdCBubyBsb25nZXIgZmluZHMgaXRzIGZvbGRlci4gKi9cbiAgZ29uZT86IGJvb2xlYW47XG59XG5cbmV4cG9ydCB0eXBlIExpc3RlZCA9IHsgbGlzdDogV29ya3RyZWVbXSB9IHwgeyBub0dpdDogdHJ1ZSB9IHwgeyBlcnJvcjogc3RyaW5nIH07XG5cbi8qKiBUaGUgd29ya3RyZWVzIG9mIHRoZSByZXBvc2l0b3J5IGBkaXJgIGlzIGluLCB0aGUgbWFpbiBvbmUgZmlyc3QuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbGlzdFdvcmt0cmVlcyhydW46IFJ1biwgZGlyOiBzdHJpbmcpOiBQcm9taXNlPExpc3RlZD4ge1xuICBjb25zdCByID0gYXdhaXQgcnVuKCdnaXQnLCBbJ3dvcmt0cmVlJywgJ2xpc3QnLCAnLS1wb3JjZWxhaW4nLCAnLXonXSwgZGlyKTtcbiAgaWYgKHIuY29kZSAhPT0gMCkge1xuICAgIGlmICgvbm90IGEgZ2l0IHJlcG9zaXRvcnkvaS50ZXN0KHIuc3RkZXJyKSkgcmV0dXJuIHsgbm9HaXQ6IHRydWUgfTtcbiAgICByZXR1cm4geyBlcnJvcjogL0VOT0VOVC8udGVzdChyLnN0ZGVycikgPyAnXCJnaXRcIiB3YXMgbm90IGZvdW5kLiBJbnN0YWxsIGdpdC4nIDogci5zdGRlcnIudHJpbSgpIHx8ICdnaXQgZmFpbGVkLicgfTtcbiAgfVxuICBjb25zdCBvdXQ6IFdvcmt0cmVlW10gPSBbXTtcbiAgZm9yIChjb25zdCBmaWVsZCBvZiByLnN0ZG91dC5zcGxpdCgnXFwwJykpIHtcbiAgICBjb25zdCBhdCA9IGZpZWxkLmluZGV4T2YoJyAnKTtcbiAgICBjb25zdCBba2V5LCB2YWx1ZV0gPSBhdCA8IDAgPyBbZmllbGQsICcnXSA6IFtmaWVsZC5zbGljZSgwLCBhdCksIGZpZWxkLnNsaWNlKGF0ICsgMSldO1xuICAgIGlmIChrZXkgPT09ICd3b3JrdHJlZScpIG91dC5wdXNoKHsgcGF0aDogdmFsdWUsIGhlYWQ6ICcnIH0pO1xuICAgIGNvbnN0IHcgPSBvdXRbb3V0Lmxlbmd0aCAtIDFdO1xuICAgIGlmICghdykgY29udGludWU7XG4gICAgaWYgKGtleSA9PT0gJ0hFQUQnKSB3LmhlYWQgPSB2YWx1ZTtcbiAgICBpZiAoa2V5ID09PSAnYnJhbmNoJykgdy5icmFuY2ggPSB2YWx1ZS5yZXBsYWNlKC9ecmVmc1xcL2hlYWRzXFwvLywgJycpO1xuICAgIGlmIChrZXkgPT09ICdsb2NrZWQnKSB3LmxvY2tlZCA9IHZhbHVlO1xuICAgIGlmIChrZXkgPT09ICdwcnVuYWJsZScpIHcuZ29uZSA9IHRydWU7XG4gIH1cbiAgcmV0dXJuIHsgbGlzdDogb3V0IH07XG59XG5cbi8qKiBUaGUgY29tbWl0IGByZWZgIG5hbWVzLCBvciBudWxsLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGNvbW1pdE9mKHJ1bjogUnVuLCBkaXI6IHN0cmluZywgcmVmOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZyB8IG51bGw+IHtcbiAgY29uc3QgciA9IGF3YWl0IHJ1bignZ2l0JywgWydyZXYtcGFyc2UnLCAnLXEnLCAnLS12ZXJpZnknLCBgJHtyZWZ9Xntjb21taXR9YF0sIGRpcik7XG4gIHJldHVybiByLmNvZGUgPT09IDAgPyByLnN0ZG91dC50cmltKCkgOiBudWxsO1xufVxuXG4vKiogV2hldGhlciBgY29tbWl0YCBpcyBgb2ZgIG9yIG9uZSBvZiBpdHMgYW5jZXN0b3JzOyBmYWxzZSB0b28gd2hlbiBnaXQgY2Fubm90IHNheS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBpc0FuY2VzdG9yKHJ1bjogUnVuLCBkaXI6IHN0cmluZywgY29tbWl0OiBzdHJpbmcsIG9mOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgcmV0dXJuIChhd2FpdCBydW4oJ2dpdCcsIFsnbWVyZ2UtYmFzZScsICctLWlzLWFuY2VzdG9yJywgY29tbWl0LCBvZl0sIGRpcikpLmNvZGUgPT09IDA7XG59XG5cbi8qKiBUaGUgZm9sZGVyIGdpdCBrZWVwcyBmb3IgdGhlIGNoZWNrb3V0IGF0IGBkaXJgOiBpdHMgSEVBRCwgaW5kZXggYW5kLCBmb3IgYSB3b3JrdHJlZSwgaXRzIHN1Ym1vZHVsZXMnIHJlcG9zaXRvcmllcy4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBnaXREaXIocnVuOiBSdW4sIGRpcjogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmcgfCBudWxsPiB7XG4gIGNvbnN0IHIgPSBhd2FpdCBydW4oJ2dpdCcsIFsncmV2LXBhcnNlJywgJy0tYWJzb2x1dGUtZ2l0LWRpciddLCBkaXIpO1xuICByZXR1cm4gci5jb2RlID09PSAwID8gci5zdGRvdXQucmVwbGFjZSgvXFxuJC8sICcnKSA6IG51bGw7XG59XG5cbi8qKiBXaGVuIGl0IHdhcyBsYXN0IGNvbW1pdHRlZCBpbiBvciBzd2l0Y2hlZDogZ2l0IHdyaXRlcyBpdHMgbG9nIHRoZW4uICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbGFzdEFjdGl2ZShydW46IFJ1biwgcGF0aDogc3RyaW5nKTogUHJvbWlzZTxudW1iZXIgfCBudWxsPiB7XG4gIGNvbnN0IGRpciA9IGF3YWl0IGdpdERpcihydW4sIHBhdGgpO1xuICBmb3IgKGNvbnN0IGZpbGUgb2YgZGlyID8gWydsb2dzL0hFQUQnLCAnSEVBRCddIDogW10pIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIHN0YXRTeW5jKGpvaW4oZGlyISwgZmlsZSkpLm10aW1lTXM7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBUaGUgbmV4dCBvbmUuXG4gICAgfVxuICB9XG4gIHJldHVybiBudWxsO1xufVxuIiwgIi8vIFdoYXQgcmVtb3ZpbmcgYSB3b3JrdHJlZSB3b3VsZCBsb3NlOiBmaWxlcyB0aGF0IGFyZSBub3QgY29tbWl0dGVkLCBjb21taXRzIG5vIGJyYW5jaCBoYXMsIGFuZCB0aGUgcmVwb3NpdG9yaWVzIGluc2lkZVxuLy8gaXQsIHdoaWNoIGdvIHdpdGggaXQuIFBvcnRlZCBmcm9tIHBsdWdpbnMvY29yZS13b3JrLXF1ZXVlL3NyYy93b3JrdHJlZXMvY2hhbmdlcy50cyBpbiB0aGUgaGVsZW5pdGUgcmVwb3NpdG9yeSwgYW5kXG4vLyBzdHJpY3RlcjogYSBjaGFuZ2VkIGJ1aWxkIG91dHB1dCBvciBsb2NrIGZpbGUgY291bnRzIHRvbywgYXMgdGhpcyBsaXN0IGtub3dzIG5vdGhpbmcgYWJvdXQgdGhlIHByb2plY3QgaXQgaXMgc2hvd24gZm9yLlxuaW1wb3J0IHsgZXhpc3RzU3luYywgbHN0YXRTeW5jLCByZWFkZGlyU3luYywgcmVhZEZpbGVTeW5jIH0gZnJvbSAnZnMnO1xuaW1wb3J0IHsgZGlybmFtZSwgam9pbiB9IGZyb20gJ3BhdGgnO1xuaW1wb3J0IHsgY29tbWl0T2YsIGdpdERpciwgaXNBbmNlc3RvciwgbGlzdFdvcmt0cmVlcyB9IGZyb20gJy4vZ2l0JztcbmltcG9ydCB7IHJlYWwgfSBmcm9tICcuL3BhdGhzJztcbmltcG9ydCB0eXBlIHsgUnVuIH0gZnJvbSAnLi9ydW4nO1xuaW1wb3J0IHR5cGUgeyBSZWFzb24gfSBmcm9tICcuL3NvcnQnO1xuXG5jb25zdCBsb3N0ID0gKHRleHQ6IHN0cmluZywgZGV0YWlsOiBzdHJpbmcpOiBSZWFzb24gPT4gKHsgdGV4dCwgZGV0YWlsLCB0b25lOiAnd2FybmluZycgfSk7XG5leHBvcnQgY29uc3QgZmFpbGVkID0gKGRldGFpbDogc3RyaW5nKTogUmVhc29uID0+ICh7IHRleHQ6ICdDaGVjayBmYWlsZWQnLCBkZXRhaWw6IGRldGFpbC50cmltKCkgfHwgJ2dpdCBjb3VsZCBub3QgcmVhZCBpdCcsIHRvbmU6ICd3YXJuaW5nJyB9KTtcblxuLyoqIFdoYXQgZ2l0IGxlYXZlcyBpbiBpdHMgZm9sZGVyIHdoaWxlIHNvbWV0aGluZyBpcyBoYWxmIGRvbmUsIHdoaWNoIGEgY2xlYW4gc3RhdHVzIGRvZXMgbm90IHNob3cuICovXG5jb25zdCBVTkZJTklTSEVEOiBbc3RyaW5nLCBzdHJpbmddW10gPSBbXG4gIFsncmViYXNlLW1lcmdlJywgJ3JlYmFzZSddLCBbJ3JlYmFzZS1hcHBseScsICdyZWJhc2UnXSwgWydNRVJHRV9IRUFEJywgJ21lcmdlJ10sIFsnQ0hFUlJZX1BJQ0tfSEVBRCcsICdjaGVycnktcGljayddLCBbJ1JFVkVSVF9IRUFEJywgJ3JldmVydCddLCBbJ0JJU0VDVF9MT0cnLCAnYmlzZWN0J10sXG5dO1xuXG4vKiogVGhlIHJlcG9zaXRvcmllcyBtZXQgb24gdGhlIHdheTogdGhlIGNoZWNrb3V0cywgYW5kIHRoZSBmb2xkZXJzIGdpdCBrZWVwcyBmb3IgdGhlbS4gKi9cbmludGVyZmFjZSBTZWVuIHtcbiAgY2hlY2tvdXRzOiBTZXQ8c3RyaW5nPjtcbiAgZ2l0RGlyczogU2V0PHN0cmluZz47XG59XG5cbi8qKiBXaHkgdGhlIHdvcmt0cmVlIGF0IGBkaXJgIG11c3QgYmUga2VwdCBmb3Igd2hhdCBpcyBpbiBpdCwgb3IgbnVsbC4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiB3b3VsZExvc2UocnVuOiBSdW4sIGRpcjogc3RyaW5nKTogUHJvbWlzZTxSZWFzb24gfCBudWxsPiB7XG4gIGNvbnN0IHNlZW46IFNlZW4gPSB7IGNoZWNrb3V0czogbmV3IFNldChbZGlyXSksIGdpdERpcnM6IG5ldyBTZXQoKSB9O1xuICByZXR1cm4gKGF3YWl0IGxvc3NJbihydW4sIGRpciwgJycsIHNlZW4pKSA/PyAoYXdhaXQgc3RyYXlDb21taXRzKHJ1biwgZGlyKSkgPz8gKGF3YWl0IHJlcG9zaXRvcmllc0luc2lkZShydW4sIGRpciwgc2VlbikpO1xufVxuXG5mdW5jdGlvbiB1bmNvbW1pdHRlZChwYXRoczogc3RyaW5nW10pOiBSZWFzb24ge1xuICBjb25zdCBuID0gcGF0aHMubGVuZ3RoO1xuICBjb25zdCBuYW1lcyA9IHBhdGhzLnNsaWNlKDAsIDMpLmpvaW4oJywgJykgKyAobiA+IDMgPyBgIGFuZCAke24gLSAzfSBtb3JlYCA6ICcnKTtcbiAgcmV0dXJuIGxvc3QoYCR7bn0gdW5jb21taXR0ZWRgLCBgJHtuID09PSAxID8gJzEgY2hhbmdlZCBmaWxlIGlzJyA6IGAke259IGNoYW5nZWQgZmlsZXMgYXJlYH0gbm90IGNvbW1pdHRlZDogJHtuYW1lc31gKTtcbn1cblxuLyoqIFdoZXRoZXIgc29tZXRoaW5nIGlzIGF0IGBwYXRoYDsgYSBkYW5nbGluZyBsaW5rIGNvdW50cy4gKi9cbmZ1bmN0aW9uIHRoZXJlKHBhdGg6IHN0cmluZyk6IGJvb2xlYW4ge1xuICB0cnkge1xuICAgIGxzdGF0U3luYyhwYXRoKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGZhbHNlO1xuICB9XG59XG5cbi8qKiBgcHJlZml4YDogd2hlcmUgYSBzdWJtb2R1bGUgc2l0cyBpbiB0aGUgd29ya3RyZWUuICovXG5hc3luYyBmdW5jdGlvbiBsb3NzSW4ocnVuOiBSdW4sIGRpcjogc3RyaW5nLCBwcmVmaXg6IHN0cmluZywgc2VlbjogU2Vlbik6IFByb21pc2U8UmVhc29uIHwgbnVsbD4ge1xuICBjb25zdCBvd24gPSBhd2FpdCBnaXREaXIocnVuLCBkaXIpO1xuICBjb25zdCB0b3AgPSBhd2FpdCBydW4oJ2dpdCcsIFsncmV2LXBhcnNlJywgJy0tc2hvdy10b3BsZXZlbCddLCBkaXIpO1xuICAvLyBXaXRob3V0IGEgd29ya2luZyAuZ2l0IG9mIGl0cyBvd24sIGdpdCBnb2VzIHVwIGFuZCBhbnN3ZXJzIGZvciB0aGUgcmVwb3NpdG9yeSBhcm91bmQgaXQuXG4gIGlmICghb3duIHx8IHRvcC5jb2RlICE9PSAwIHx8IHJlYWwodG9wLnN0ZG91dC5yZXBsYWNlKC9cXG4kLywgJycpKSAhPT0gcmVhbChkaXIpKSByZXR1cm4gZmFpbGVkKGBnaXQgZG9lcyBub3Qga25vdyAke3ByZWZpeCA/IHByZWZpeC5zbGljZSgwLCAtMSkgOiAndGhpcyBmb2xkZXInfSBhbnkgbW9yZSwgYXMgaXRzIC5naXQgZmlsZSBpcyBtaXNzaW5nIG9yIGJyb2tlbmApO1xuICBzZWVuLmdpdERpcnMuYWRkKG93bik7XG4gIGNvbnN0IHN0YXR1cyA9IGF3YWl0IHJ1bignZ2l0JywgWydzdGF0dXMnLCAnLS1wb3JjZWxhaW49djEnLCAnLXonLCAnLS11bnRyYWNrZWQtZmlsZXM9YWxsJywgJy0taWdub3JlLXN1Ym1vZHVsZXM9bm9uZScsICctLW5vLXJlbmFtZXMnXSwgZGlyKTtcbiAgY29uc3QgaW5kZXggPSBhd2FpdCBydW4oJ2dpdCcsIFsnbHMtZmlsZXMnLCAnLXonLCAnLXYnLCAnLS1zdGFnZSddLCBkaXIpO1xuICBpZiAoc3RhdHVzLmNvZGUgIT09IDAgfHwgaW5kZXguY29kZSAhPT0gMCkgcmV0dXJuIGZhaWxlZChzdGF0dXMuc3RkZXJyIHx8IGluZGV4LnN0ZGVycik7XG5cbiAgLyoqIFRoZSBzdWJtb2R1bGVzLCBlYWNoIHdpdGggdGhlIGNvbW1pdCB0aGUgaW5kZXggcmVjb3JkcyBmb3IgaXQuICovXG4gIGNvbnN0IHN1YnMgPSBuZXcgTWFwPHN0cmluZywgc3RyaW5nPigpO1xuICBjb25zdCBjaGFuZ2VkOiBzdHJpbmdbXSA9IFtdO1xuICBjb25zdCBoaWRkZW46IHN0cmluZ1tdID0gW107XG4gIGZvciAoY29uc3QgZW50cnkgb2YgaW5kZXguc3Rkb3V0LnNwbGl0KCdcXDAnKS5maWx0ZXIoQm9vbGVhbikpIHtcbiAgICBjb25zdCBtID0gL14oXFxTKSAoXFxkKykgKFswLTlhLWZdKykgXFxkXFx0KFteXSopJC8uZXhlYyhlbnRyeSk7XG4gICAgaWYgKCFtKSByZXR1cm4gZmFpbGVkKCdnaXQgbGlzdGVkIGEgZmlsZSBpbiBhIHdheSB0aGlzIHZlcnNpb24gZG9lcyBub3Qga25vdycpO1xuICAgIGNvbnN0IFssIHRhZywgbW9kZSwgY29tbWl0LCBwYXRoXSA9IG0gYXMgdW5rbm93biBhcyBbc3RyaW5nLCBzdHJpbmcsIHN0cmluZywgc3RyaW5nLCBzdHJpbmddO1xuICAgIGlmIChtb2RlID09PSAnMTYwMDAwJykgc3Vicy5zZXQocGF0aCwgY29tbWl0KTtcbiAgICAvLyBUb2xkIHRvIHNraXAgYSBmaWxlLCBvciB0byB0YWtlIGl0IGFzIHVuY2hhbmdlZCwgZ2l0IGRvZXMgbm90IHNheSB3aGVuIGl0IGNoYW5nZWQuXG4gICAgZWxzZSBpZiAoKHRhZyA9PT0gJ1MnIHx8IHRhZyAhPT0gdGFnLnRvVXBwZXJDYXNlKCkpICYmIHRoZXJlKGpvaW4oZGlyLCBwYXRoKSkpIGhpZGRlbi5wdXNoKHByZWZpeCArIHBhdGgpO1xuICB9XG5cbiAgY29uc3QgdG91Y2hlZCA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBmb3IgKGNvbnN0IGVudHJ5IG9mIHN0YXR1cy5zdGRvdXQuc3BsaXQoJ1xcMCcpLmZpbHRlcihCb29sZWFuKSkge1xuICAgIGNvbnN0IHN0YWdlZCA9IGVudHJ5WzBdICE9PSAnICcgJiYgZW50cnlbMF0gIT09ICc/JztcbiAgICBjb25zdCBwYXRoID0gZW50cnkuc2xpY2UoMyk7XG4gICAgLy8gQSBzdWJtb2R1bGUgaXMgbG9va2VkIGludG8gYmVsb3c7IG9ubHkgYSBzdGFnZWQgbW92ZSBvZiBpdCBpcyBhIGNoYW5nZSBieSBpdHNlbGYuXG4gICAgaWYgKHN1YnMuaGFzKHBhdGgpICYmICFzdGFnZWQpIHRvdWNoZWQuYWRkKHBhdGgpO1xuICAgIGVsc2UgaWYgKHBhdGguZW5kc1dpdGgoJy8nKSkgcmV0dXJuIGxvc3QoJ1JlcG9zaXRvcnkgaW5zaWRlJywgYEFub3RoZXIgcmVwb3NpdG9yeSBvciB3b3JrdHJlZSBpcyBpbnNpZGUgaXQsIGF0ICR7cHJlZml4fSR7cGF0aC5zbGljZSgwLCAtMSl9YCk7XG4gICAgZWxzZSBjaGFuZ2VkLnB1c2gocHJlZml4ICsgcGF0aCk7XG4gIH1cbiAgaWYgKGNoYW5nZWQubGVuZ3RoKSByZXR1cm4gdW5jb21taXR0ZWQoY2hhbmdlZCk7XG4gIGlmIChoaWRkZW4ubGVuZ3RoKSByZXR1cm4gbG9zdCgnSGlkZGVuIGNoYW5nZXMnLCBgZ2l0IGlzIHRvbGQgbm90IHRvIGxvb2sgZm9yIGNoYW5nZXMgaW4gJHtoaWRkZW4uc2xpY2UoMCwgMykuam9pbignLCAnKX0ke2hpZGRlbi5sZW5ndGggPiAzID8gYCBhbmQgJHtoaWRkZW4ubGVuZ3RoIC0gM30gbW9yZWAgOiAnJ31gKTtcbiAgY29uc3QgaGFsZiA9IFVORklOSVNIRUQuZmluZCgoW2ZpbGVdKSA9PiBleGlzdHNTeW5jKGpvaW4ob3duLCBmaWxlKSkpO1xuICBpZiAoaGFsZikgcmV0dXJuIGxvc3QoYFVuZmluaXNoZWQgJHtoYWxmWzFdfWAsIGBBICR7aGFsZlsxXX0gaXMgbm90IGZpbmlzaGVkJHtwcmVmaXggPyBgIGluICR7cHJlZml4LnNsaWNlKDAsIC0xKX1gIDogJyd9YCk7XG5cbiAgZm9yIChjb25zdCBbcGF0aCwgcmVjb3JkZWRdIG9mIHN1YnMpIHtcbiAgICBjb25zdCByZWFzb24gPSBhd2FpdCBsb3NzSW5TdWJtb2R1bGUocnVuLCBkaXIsIG93biwgcGF0aCwgcHJlZml4ICsgcGF0aCwgcmVjb3JkZWQsIHRvdWNoZWQuaGFzKHBhdGgpLCBzZWVuKTtcbiAgICBpZiAocmVhc29uKSByZXR1cm4gcmVhc29uO1xuICB9XG4gIHJldHVybiBudWxsO1xufVxuXG4vKiogQSBzdWJtb2R1bGUncyByZXBvc2l0b3J5IGlzIGRlbGV0ZWQgd2l0aCB0aGUgd29ya3RyZWUsIHNvIHdoYXQgb25seSBpdCBoYXMgaXMgbG9zdC4gKi9cbmFzeW5jIGZ1bmN0aW9uIGxvc3NJblN1Ym1vZHVsZShydW46IFJ1biwgZGlyOiBzdHJpbmcsIG93bjogc3RyaW5nLCBwYXRoOiBzdHJpbmcsIG5hbWU6IHN0cmluZywgcmVjb3JkZWQ6IHN0cmluZywgdG91Y2hlZDogYm9vbGVhbiwgc2VlbjogU2Vlbik6IFByb21pc2U8UmVhc29uIHwgbnVsbD4ge1xuICBjb25zdCBhdCA9IGpvaW4oZGlyLCBwYXRoKTtcbiAgY29uc3QgbW92ZWQgPSBsb3N0KCdTdWJtb2R1bGUgY2hhbmdlZCcsIGBUaGUgc3VibW9kdWxlICR7bmFtZX0gY2hhbmdlZCBhbmQgdGhhdCBpcyBub3QgY29tbWl0dGVkYCk7XG4gIGlmICghZXhpc3RzU3luYyhqb2luKGF0LCAnLmdpdCcpKSkge1xuICAgIGlmICh0b3VjaGVkIHx8IChleGlzdHNTeW5jKGF0KSAmJiByZWFkZGlyU3luYyhhdCkubGVuZ3RoKSkgcmV0dXJuIG1vdmVkO1xuICAgIHJldHVybiBleGlzdHNTeW5jKGpvaW4ob3duLCAnbW9kdWxlcycsIHBhdGgpKSA/IGxvc3QoJ1N1Ym1vZHVsZSBrZXB0JywgYFRoZSBzdWJtb2R1bGUgJHtuYW1lfSBpcyBub3QgY2hlY2tlZCBvdXQsIGJ1dCBpdHMgcmVwb3NpdG9yeSB3b3VsZCBiZSBkZWxldGVkYCkgOiBudWxsO1xuICB9XG4gIHNlZW4uY2hlY2tvdXRzLmFkZChhdCk7XG4gIGNvbnN0IGlubmVyID0gYXdhaXQgbG9zc0luKHJ1biwgYXQsIGAke25hbWV9L2AsIHNlZW4pO1xuICBpZiAoaW5uZXIpIHJldHVybiBpbm5lcjtcbiAgY29uc3QgdW5wdXNoZWQgPSBhd2FpdCBydW4oJ2dpdCcsIFsncmV2LWxpc3QnLCAnLS1tYXgtY291bnQ9MScsICdIRUFEJywgJy0tYnJhbmNoZXMnLCAnLS1ub3QnLCAnLS1yZW1vdGVzJ10sIGF0KTtcbiAgaWYgKHVucHVzaGVkLmNvZGUgIT09IDApIHJldHVybiBmYWlsZWQodW5wdXNoZWQuc3RkZXJyKTtcbiAgaWYgKHVucHVzaGVkLnN0ZG91dC50cmltKCkpIHJldHVybiBsb3N0KCdOb3QgcHVzaGVkJywgYENvbW1pdHMgaW4gdGhlIHN1Ym1vZHVsZSAke25hbWV9IGFyZSBub3QgcHVzaGVkYCk7XG4gIGlmIChhd2FpdCBjb21taXRPZihydW4sIGF0LCAncmVmcy9zdGFzaCcpKSByZXR1cm4gbG9zdCgnU3VibW9kdWxlIHN0YXNoJywgYFRoZSBzdWJtb2R1bGUgJHtuYW1lfSBoYXMgYSBzdGFzaGApO1xuICBjb25zdCBsZWZ0ID0gYXdhaXQgbGVmdEJlaGluZChydW4sIGF0LCBbJy0tcmVtb3RlcyddKTtcbiAgaWYgKGxlZnQpIHJldHVybiBsZWZ0ID09PSAnZmFpbGVkJyA/IGZhaWxlZChgZ2l0IGNvdWxkIG5vdCByZWFkIHRoZSBoaXN0b3J5IG9mICR7bmFtZX1gKSA6IGxvc3QoJ05vdCBwdXNoZWQnLCBgVGhlIHN1Ym1vZHVsZSAke25hbWV9IGhhcyBhIGNvbW1pdCwgJHtsZWZ0fSwgdGhhdCBpcyBub3QgcHVzaGVkYCk7XG4gIGNvbnN0IG90aGVycyA9IGF3YWl0IGxpc3RXb3JrdHJlZXMocnVuLCBhdCk7XG4gIGlmICghKCdsaXN0JyBpbiBvdGhlcnMpKSByZXR1cm4gZmFpbGVkKGBnaXQgY291bGQgbm90IGxpc3QgdGhlIHdvcmt0cmVlcyBvZiAke25hbWV9YCk7XG4gIGlmIChvdGhlcnMubGlzdC5sZW5ndGggPiAxKSByZXR1cm4gbG9zdCgnU3VibW9kdWxlIHdvcmt0cmVlJywgYFRoZSBzdWJtb2R1bGUgJHtuYW1lfSBoYXMgYSB3b3JrdHJlZSBvZiBpdHMgb3duYCk7XG4gIC8vIENoZWNrZWQgb3V0IGJlaGluZCB3aGF0IGlzIHJlY29yZGVkIGlzIG9ubHkgYSBjaGVja291dCBub2JvZHkgdXBkYXRlZDsgYW55dGhpbmcgZWxzZSBpcyBhIG1vdmUgbm9ib2R5IGNvbW1pdHRlZC5cbiAgY29uc3QgaGVhZCA9IGF3YWl0IGNvbW1pdE9mKHJ1biwgYXQsICdIRUFEJyk7XG4gIHJldHVybiBoZWFkID09PSByZWNvcmRlZCB8fCAoaGVhZCAmJiAoYXdhaXQgaXNBbmNlc3RvcihydW4sIGF0LCBoZWFkLCByZWNvcmRlZCkpKSA/IG51bGwgOiBtb3ZlZDtcbn1cblxuLyoqIENvbW1pdHMgb2YgdGhlIHdvcmt0cmVlIGl0c2VsZiB0aGF0IHdvdWxkIGJlIGxvc3Q6IGl0cyBicmFuY2ggc3RheXMsIHNvIG9ubHkgdGhvc2UgbWFkZSB3aXRob3V0IG9uZS4gKi9cbmFzeW5jIGZ1bmN0aW9uIHN0cmF5Q29tbWl0cyhydW46IFJ1biwgZGlyOiBzdHJpbmcpOiBQcm9taXNlPFJlYXNvbiB8IG51bGw+IHtcbiAgY29uc3QgaGVhZCA9IGF3YWl0IHJ1bignZ2l0JywgWydyZXYtbGlzdCcsICctLW1heC1jb3VudD0xJywgJ0hFQUQnLCAnLS1ub3QnLCAnLS1icmFuY2hlcycsICctLXJlbW90ZXMnXSwgZGlyKTtcbiAgaWYgKGhlYWQuY29kZSAhPT0gMCkgcmV0dXJuIGZhaWxlZChoZWFkLnN0ZGVycik7XG4gIGlmIChoZWFkLnN0ZG91dC50cmltKCkpIHJldHVybiBsb3N0KCdObyBicmFuY2gnLCAnSXRzIGxhc3QgY29tbWl0IGlzIG9uIG5vIGJyYW5jaCwgc28gaXQgd291bGQgYmUgbG9zdCcpO1xuICBjb25zdCBsZWZ0ID0gYXdhaXQgbGVmdEJlaGluZChydW4sIGRpciwgWyctLWJyYW5jaGVzJywgJy0tcmVtb3RlcyddKTtcbiAgaWYgKCFsZWZ0KSByZXR1cm4gbnVsbDtcbiAgcmV0dXJuIGxlZnQgPT09ICdmYWlsZWQnID8gZmFpbGVkKCdnaXQgY291bGQgbm90IHJlYWQgaXRzIGhpc3RvcnknKSA6IGxvc3QoJ05vIGJyYW5jaCcsIGBBIGNvbW1pdCBtYWRlIGluIGl0LCAke2xlZnR9LCBpcyBvbiBubyBicmFuY2gsIHNvIGl0IHdvdWxkIGJlIGxvc3RgKTtcbn1cblxuLyoqIEEgY29tbWl0IGNoZWNrZWQgb3V0IHdpdGhvdXQgYSBicmFuY2ggYW5kIHRoZW4gbGVmdCwgdGhhdCBub3RoaW5nIGluIGByZWZzYCBoYXM6IG9ubHkgdGhpcyBjaGVja291dCdzIG93biBsb2cga25vd3MgaXQuICovXG5hc3luYyBmdW5jdGlvbiBsZWZ0QmVoaW5kKHJ1bjogUnVuLCBkaXI6IHN0cmluZywgcmVmczogc3RyaW5nW10pOiBQcm9taXNlPHN0cmluZyB8IG51bGw+IHtcbiAgY29uc3QgbG9nID0gYXdhaXQgcnVuKCdnaXQnLCBbJ2xvZycsICctZycsICctLWZvcm1hdD0lZ3MnLCAnSEVBRCcsICctLSddLCBkaXIpO1xuICBpZiAobG9nLmNvZGUgIT09IDApIHJldHVybiAnZmFpbGVkJztcbiAgY29uc3QgZnJvbSA9IG5ldyBTZXQoWy4uLmxvZy5zdGRvdXQubWF0Y2hBbGwoL15jaGVja291dDogbW92aW5nIGZyb20gKFswLTlhLWZdezQwLDY0fSkgdG8gL2dtKV0ubWFwKChtKSA9PiBtWzFdISkpO1xuICBpZiAoIWZyb20uc2l6ZSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IHIgPSBhd2FpdCBydW4oJ2dpdCcsIFsncmV2LWxpc3QnLCAnLS1tYXgtY291bnQ9MScsICctLWlnbm9yZS1taXNzaW5nJywgLi4uZnJvbSwgJy0tbm90JywgLi4ucmVmc10sIGRpcik7XG4gIHJldHVybiByLmNvZGUgIT09IDAgPyAnZmFpbGVkJyA6IHIuc3Rkb3V0LnRyaW0oKS5zbGljZSgwLCA5KSB8fCBudWxsO1xufVxuXG5jb25zdCBpc1JlcG9zaXRvcnkgPSAoZGlyOiBzdHJpbmcpID0+IGV4aXN0c1N5bmMoam9pbihkaXIsICdIRUFEJykpICYmIGV4aXN0c1N5bmMoam9pbihkaXIsICdvYmplY3RzJykpICYmIGV4aXN0c1N5bmMoam9pbihkaXIsICdyZWZzJykpO1xuXG4vKiogUmVwb3NpdG9yaWVzIGdpdCBkb2VzIG5vdCBtZW50aW9uOiBpbiBpZ25vcmVkIGZvbGRlcnMsIGFuZCB0aG9zZSBvZiBzdWJtb2R1bGVzIHRoZSBjaGVja2VkLW91dCBjb21taXQgbm8gbG9uZ2VyIGhhcy4gKi9cbmFzeW5jIGZ1bmN0aW9uIHJlcG9zaXRvcmllc0luc2lkZShydW46IFJ1biwgZGlyOiBzdHJpbmcsIHNlZW46IFNlZW4pOiBQcm9taXNlPFJlYXNvbiB8IG51bGw+IHtcbiAgY29uc3QgZm91bmQgPSBhd2FpdCBmaW5kKHJ1biwgZGlyKTtcbiAgaWYgKCFmb3VuZCkgcmV0dXJuIGZhaWxlZCgnSXRzIGZvbGRlcnMgY291bGQgbm90IGFsbCBiZSByZWFkJyk7XG4gIGZvciAoY29uc3QgcGF0aCBvZiBmb3VuZCkge1xuICAgIGNvbnN0IGF0ID0gZGlybmFtZShwYXRoKTtcbiAgICBjb25zdCBuYW1lID0gYXQuc2xpY2UoZGlyLmxlbmd0aCArIDEpO1xuICAgIGlmIChwYXRoLmVuZHNXaXRoKCcvLmdpdCcpKSB7XG4gICAgICBpZiAoc2Vlbi5jaGVja291dHMuaGFzKGF0KSB8fCAhKGlzUmVwb3NpdG9yeShwYXRoKSB8fCBpc0dpdEZpbGUocGF0aCkpKSBjb250aW51ZTtcbiAgICB9IGVsc2UgaWYgKCFpc1JlcG9zaXRvcnkoYXQpKSBjb250aW51ZTtcbiAgICByZXR1cm4gbG9zdCgnUmVwb3NpdG9yeSBpbnNpZGUnLCBgQW5vdGhlciByZXBvc2l0b3J5IG9yIHdvcmt0cmVlIGlzIGluc2lkZSBpdCwgYXQgJHtuYW1lfWApO1xuICB9XG4gIGNvbnN0IG93biA9IGF3YWl0IGdpdERpcihydW4sIGRpcik7XG4gIGlmICghb3duKSByZXR1cm4gZmFpbGVkKCcnKTtcbiAgY29uc3QgbW9kdWxlcyA9IGpvaW4ob3duLCAnbW9kdWxlcycpO1xuICBpZiAoIWV4aXN0c1N5bmMobW9kdWxlcykpIHJldHVybiBudWxsO1xuICBjb25zdCBrZXB0ID0gYXdhaXQgZmluZChydW4sIG1vZHVsZXMpO1xuICBpZiAoIWtlcHQpIHJldHVybiBmYWlsZWQoJ1RoZSByZXBvc2l0b3JpZXMgb2YgaXRzIHN1Ym1vZHVsZXMgY291bGQgbm90IGFsbCBiZSByZWFkJyk7XG4gIGNvbnN0IG9sZCA9IGtlcHQubWFwKChwKSA9PiBkaXJuYW1lKHApKS5maW5kKChwKSA9PiBpc1JlcG9zaXRvcnkocCkgJiYgIXNlZW4uZ2l0RGlycy5oYXMocCkpO1xuICByZXR1cm4gb2xkID8gbG9zdCgnU3VibW9kdWxlIGtlcHQnLCBgVGhlIHJlcG9zaXRvcnkgb2YgYSBzdWJtb2R1bGUgaXQgbm8gbG9uZ2VyIGhhcywgJHtvbGQuc2xpY2UobW9kdWxlcy5sZW5ndGggKyAxKX0sIHdvdWxkIGJlIGRlbGV0ZWRgKSA6IG51bGw7XG59XG5cbi8qKiBFdmVyeSBgLmdpdGAgYW5kIGBIRUFEYCB1bmRlciBgZGlyYCwgb3IgbnVsbCB3aGVuIHNvbWUgZm9sZGVyIGNvdWxkIG5vdCBiZSByZWFkLiAqL1xuYXN5bmMgZnVuY3Rpb24gZmluZChydW46IFJ1biwgZGlyOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZ1tdIHwgbnVsbD4ge1xuICBjb25zdCByID0gYXdhaXQgcnVuKCdmaW5kJywgW2RpciwgJy1uYW1lJywgJy5naXQnLCAnLXBydW5lJywgJy1wcmludDAnLCAnLW8nLCAnLXR5cGUnLCAnZicsICctbmFtZScsICdIRUFEJywgJy1wcmludDAnXSwgJy8nLCB7IHRpbWVvdXQ6IDMwMF8wMDAgfSk7XG4gIHJldHVybiByLmNvZGUgPT09IDAgPyByLnN0ZG91dC5zcGxpdCgnXFwwJykuZmlsdGVyKEJvb2xlYW4pIDogbnVsbDtcbn1cblxuZnVuY3Rpb24gaXNHaXRGaWxlKHBhdGg6IHN0cmluZyk6IGJvb2xlYW4ge1xuICB0cnkge1xuICAgIHJldHVybiAhbHN0YXRTeW5jKHBhdGgpLmlzRGlyZWN0b3J5KCkgJiYgcmVhZEZpbGVTeW5jKHBhdGgsICd1dGY4Jykuc3RhcnRzV2l0aCgnZ2l0ZGlyOicpO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxufVxuIiwgIi8vIENvbXBhcmluZyBmb2xkZXJzLlxuaW1wb3J0IHsgcmVhbHBhdGhTeW5jIH0gZnJvbSAnZnMnO1xuaW1wb3J0IHsgc2VwIH0gZnJvbSAncGF0aCc7XG5cbmV4cG9ydCBjb25zdCB3aXRoaW4gPSAocGF0aDogc3RyaW5nLCBmb2xkZXI6IHN0cmluZykgPT4gcGF0aCA9PT0gZm9sZGVyIHx8IHBhdGguc3RhcnRzV2l0aChmb2xkZXIgKyBzZXApO1xuXG4vKiogVGhlIHBhdGggd2l0aCBpdHMgbGlua3MgcmVzb2x2ZWQsIGFzIGxzb2YgcmVwb3J0cyBwYXRoczsgZ2l0IGtlZXBzIHRoZSBvbmUgaXQgd2FzIGdpdmVuLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlYWwocGF0aDogc3RyaW5nKTogc3RyaW5nIHtcbiAgdHJ5IHtcbiAgICByZXR1cm4gcmVhbHBhdGhTeW5jKHBhdGgpO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gcGF0aDtcbiAgfVxufVxuIiwgIi8vIFdoZXRoZXIgYW55b25lIGlzIHVzaW5nIGEgd29ya3RyZWU6IGEgZ2l0IGxvY2ssIGEgcHJvZ3JhbSBydW5uaW5nIGZyb20gaXQsIG9yIGEgcHJvamVjdCBvcGVuZWQgZnJvbSBpdC4gUG9ydGVkIGZyb21cbi8vIHBsdWdpbnMvY29yZS13b3JrLXF1ZXVlL3NyYy93b3JrdHJlZXMvaW4tdXNlLnRzIGluIHRoZSBoZWxlbml0ZSByZXBvc2l0b3J5LiBTZXNzaW9ucyBvZiBpdHMgdGlja2V0IGFyZSBpbiBzb3J0LnRzLlxuaW1wb3J0IHR5cGUgeyBXb3JrdHJlZSB9IGZyb20gJy4vZ2l0JztcbmltcG9ydCB7IGZhaWxlZCB9IGZyb20gJy4vbG9zcyc7XG5pbXBvcnQgeyByZWFsLCB3aXRoaW4gfSBmcm9tICcuL3BhdGhzJztcbmltcG9ydCB0eXBlIHsgUnVuIH0gZnJvbSAnLi9ydW4nO1xuaW1wb3J0IHR5cGUgeyBSZWFzb24gfSBmcm9tICcuL3NvcnQnO1xuXG4vKiogVGhlIGxvY2sgQ2xhdWRlIENvZGUgcHV0cyBvbiBhIHNlc3Npb24ncyB3b3JrdHJlZS4gQSBzZXNzaW9uIHRoYXQgaXMga2lsbGVkIGxlYXZlcyBpdCBiZWhpbmQuICovXG5jb25zdCBDTEFVREVfTE9DSyA9IC9eY2xhdWRlICg/OnNlc3Npb258YWdlbnQpIFxcUysgXFwocGlkIChcXGQrKSg/OiBzdGFydCBbXildKik/XFwpJC87XG5cbi8qKiBBIHByb2Nlc3MgdGhhdCBjYW5ub3QgYmUgc2lnbmFsbGVkIGZvciBhbm90aGVyIHJlYXNvbiB0aGFuIGJlaW5nIGdvbmUgaXMgdGhlcmUuICovXG5mdW5jdGlvbiBhbGl2ZShwaWQ6IG51bWJlcik6IGJvb2xlYW4ge1xuICB0cnkge1xuICAgIHByb2Nlc3Mua2lsbChwaWQsIDApO1xuICAgIHJldHVybiB0cnVlO1xuICB9IGNhdGNoIChlKSB7XG4gICAgcmV0dXJuIChlIGFzIE5vZGVKUy5FcnJub0V4Y2VwdGlvbikuY29kZSAhPT0gJ0VTUkNIJztcbiAgfVxufVxuXG4vKiogVGhlIGxvY2sgd2hlbiBpdCBzdGlsbCBob2xkczogYW55dGhpbmcgYnV0IGEgQ2xhdWRlIENvZGUgbG9jayB3aG9zZSBwcm9jZXNzIGlzIGdvbmUuICovXG5mdW5jdGlvbiBoZWxkTG9jayh3OiBXb3JrdHJlZSk6IFJlYXNvbiB8IG51bGwge1xuICBpZiAody5sb2NrZWQgPT09IHVuZGVmaW5lZCkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IHBpZCA9IE51bWJlcihDTEFVREVfTE9DSy5leGVjKHcubG9ja2VkKT8uWzFdKTtcbiAgaWYgKHBpZCAmJiAhYWxpdmUocGlkKSkgcmV0dXJuIG51bGw7XG4gIGlmIChwaWQpIHJldHVybiB7IHRleHQ6ICdTZXNzaW9uIGlzIG9wZW4nLCBkZXRhaWw6IGBBIENsYXVkZSBDb2RlIHNlc3Npb24gaGFzIGl0IGxvY2tlZDogJHt3LmxvY2tlZH1gLCB0b25lOiAnc3VjY2VzcycgfTtcbiAgcmV0dXJuIHsgdGV4dDogJ0xvY2tlZCcsIGRldGFpbDogdy5sb2NrZWQgPyBgTG9ja2VkOiAke3cubG9ja2VkfWAgOiAnTG9ja2VkLCB3aXRoIG5vIHJlYXNvbiBnaXZlbicsIHRvbmU6ICdzdWNjZXNzJyB9O1xufVxuXG4vKiogV2hhdCBldmVyeSB3b3JrdHJlZSBpcyBoZWxkIGFnYWluc3QuICovXG5leHBvcnQgaW50ZXJmYWNlIEFyb3VuZCB7XG4gIC8qKiBFdmVyeSBwcm9jZXNzJ3Mgd29ya2luZyBmb2xkZXIsIGFuZCB0aGUgcHJvZ3JhbXMgYW5kIGxpYnJhcmllcyBpdCBydW5zLiAqL1xuICBydW5uaW5nOiBzdHJpbmdbXSB8IHsgZXJyb3I6IHN0cmluZyB9O1xuICAvKiogVGhlIGZvbGRlcnMgcHJvamVjdHMgYXJlIG9wZW5lZCBmcm9tLiAqL1xuICByb290czogc3RyaW5nW10gfCB7IGVycm9yOiBzdHJpbmcgfTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvb2tBcm91bmQocnVuOiBSdW4sIHJvb3RzOiAoKSA9PiBQcm9taXNlPHN0cmluZ1tdPik6IFByb21pc2U8QXJvdW5kPiB7XG4gIGNvbnN0IG9wZW4gPSBhd2FpdCByb290cygpLnRoZW4oXG4gICAgKGxpc3QpID0+IGxpc3QuZmlsdGVyKEJvb2xlYW4pLm1hcChyZWFsKSxcbiAgICAoZTogdW5rbm93bikgPT4gKHsgZXJyb3I6IGBDYW5ub3QgdGVsbCB3aGljaCBwcm9qZWN0cyBhcmUgb3BlbjogJHtlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSl9YCB9KSxcbiAgKTtcbiAgLy8gUnVuIGZyb20gdGhlIHJvb3QgZm9sZGVyLCBvciBsc29mIHdvdWxkIGZpbmQgaXRzZWxmIGluIGEgd29ya3RyZWUuIEl0IGV4aXRzIDEgb24gYSB3YXJuaW5nIHdpdGggdGhlIGxpc3Qgd2hvbGU7IGFueVxuICAvLyBvdGhlciBmYWlsdXJlIG1heSBoYXZlIGN1dCBpdCBvZmYuXG4gIGNvbnN0IHIgPSBhd2FpdCBydW4oJ2xzb2YnLCBbJy13JywgJy1kJywgJ2N3ZCx0eHQnLCAnLUZuJ10sICcvJywgeyB0aW1lb3V0OiA2MF8wMDAgfSk7XG4gIGNvbnN0IHJ1bm5pbmcgPSByLnN0ZG91dC5zcGxpdCgnXFxuJykuZmlsdGVyKChsKSA9PiBsLnN0YXJ0c1dpdGgoJ24nKSkubWFwKChsKSA9PiBsLnNsaWNlKDEpKTtcbiAgY29uc3Qgd2hvbGUgPSAoci5jb2RlID09PSAwIHx8IHIuY29kZSA9PT0gMSkgJiYgcnVubmluZy5sZW5ndGggPiAwO1xuICByZXR1cm4geyByb290czogb3BlbiwgcnVubmluZzogd2hvbGUgPyBydW5uaW5nIDogeyBlcnJvcjogYENhbm5vdCBsaXN0IHRoZSBydW5uaW5nIHByb2dyYW1zOiAke3Iuc3RkZXJyLnRyaW0oKX1gIH0gfTtcbn1cblxuLyoqIFdoeSBgd2AgaXMgaW4gdXNlLCBvciBudWxsLiBgdW5zdXJlYDogdGhhdCBjb3VsZCBub3QgYmUgZm91bmQgb3V0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGluVXNlKHc6IFdvcmt0cmVlLCBhcm91bmQ6IEFyb3VuZCk6IHsgdXNlZDogUmVhc29uIHwgbnVsbDsgdW5zdXJlOiBSZWFzb24gfCBudWxsIH0ge1xuICBjb25zdCBmb2xkZXIgPSByZWFsKHcucGF0aCk7XG4gIGNvbnN0IGxvY2sgPSBoZWxkTG9jayh3KTtcbiAgaWYgKGxvY2spIHJldHVybiB7IHVzZWQ6IGxvY2ssIHVuc3VyZTogbnVsbCB9O1xuICBjb25zdCB7IHJvb3RzLCBydW5uaW5nIH0gPSBhcm91bmQ7XG4gIGlmIChBcnJheS5pc0FycmF5KHJvb3RzKSAmJiByb290cy5zb21lKChyKSA9PiB3aXRoaW4ociwgZm9sZGVyKSkpIHJldHVybiB7IHVzZWQ6IHsgdGV4dDogJ1Byb2plY3QgaXMgb3BlbicsIGRldGFpbDogJ0EgcHJvamVjdCBpcyBvcGVuZWQgZnJvbSBpdCcsIHRvbmU6ICdzdWNjZXNzJyB9LCB1bnN1cmU6IG51bGwgfTtcbiAgaWYgKEFycmF5LmlzQXJyYXkocnVubmluZykgJiYgcnVubmluZy5zb21lKChwKSA9PiB3aXRoaW4ocCwgZm9sZGVyKSkpIHJldHVybiB7IHVzZWQ6IHsgdGV4dDogJ1Byb2dyYW0gcnVubmluZycsIGRldGFpbDogJ0EgcHJvZ3JhbSBpcyBydW5uaW5nIGZyb20gaXQnLCB0b25lOiAnc3VjY2VzcycgfSwgdW5zdXJlOiBudWxsIH07XG4gIGNvbnN0IGVycm9yID0gIUFycmF5LmlzQXJyYXkocm9vdHMpID8gcm9vdHMuZXJyb3IgOiAhQXJyYXkuaXNBcnJheShydW5uaW5nKSA/IHJ1bm5pbmcuZXJyb3IgOiBudWxsO1xuICByZXR1cm4geyB1c2VkOiBudWxsLCB1bnN1cmU6IGVycm9yID8gZmFpbGVkKGVycm9yKSA6IG51bGwgfTtcbn1cbiIsICIvLyBSdW5zIGdpdCwgbHNvZiwgZmluZCBhbmQgZHUgd2l0aG91dCBhIHNoZWxsLiBBbiBhcHAgb3BlbmVkIGZyb20gdGhlIEZpbmRlciBkb2VzIG5vdCBpbmhlcml0IHRoZSBsb2dpbiBQQVRILCBzbyB0aGVcbi8vIHVzdWFsIHBsYWNlcyB0aGVzZSBsaXZlIGFyZSBhZGRlZCBhZnRlciBpdC5cbmltcG9ydCB7IGV4ZWNGaWxlIH0gZnJvbSAnY2hpbGRfcHJvY2Vzcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgUmFuIHtcbiAgY29kZTogbnVtYmVyO1xuICBzdGRvdXQ6IHN0cmluZztcbiAgc3RkZXJyOiBzdHJpbmc7XG59XG5leHBvcnQgaW50ZXJmYWNlIFJ1bk9wdGlvbnMge1xuICAvKiogMCBmb3Igbm8gbGltaXQuICovXG4gIHRpbWVvdXQ/OiBudW1iZXI7XG4gIC8qKiBFbmRzIHRoZSBwcm9ncmFtIGVhcmx5LiAqL1xuICBzaWduYWw/OiBBYm9ydFNpZ25hbDtcbn1cbmV4cG9ydCB0eXBlIFJ1biA9IChjbWQ6IHN0cmluZywgYXJnczogc3RyaW5nW10sIGN3ZDogc3RyaW5nLCBvPzogUnVuT3B0aW9ucykgPT4gUHJvbWlzZTxSYW4+O1xuXG5jb25zdCBFWFRSQV9QQVRIID0gWycvb3B0L2hvbWVicmV3L2JpbicsICcvdXNyL2xvY2FsL2JpbicsICcvdXNyL2JpbicsICcvYmluJywgJy91c3Ivc2JpbiddO1xuXG4vKiogVGhlIGVudmlyb25tZW50IHdpdGhvdXQgd2hhdCB3b3VsZCBwb2ludCBnaXQgYXQgYW5vdGhlciByZXBvc2l0b3J5IHRoYW4gdGhlIGZvbGRlciBpdCBydW5zIGluLiAqL1xuZnVuY3Rpb24gZ2l0RW52KGVudjogTm9kZUpTLlByb2Nlc3NFbnYpOiBOb2RlSlMuUHJvY2Vzc0VudiB7XG4gIGNvbnN0IHsgR0lUX0RJUjogX2QsIEdJVF9XT1JLX1RSRUU6IF93LCBHSVRfSU5ERVhfRklMRTogX2ksIEdJVF9DT01NT05fRElSOiBfYywgR0lUX09CSkVDVF9ESVJFQ1RPUlk6IF9vLCBHSVRfTkFNRVNQQUNFOiBfbiwgR0lUX1BSRUZJWDogX3AsIC4uLnJlc3QgfSA9IGVudjtcbiAgY29uc3QgUEFUSCA9IFtlbnYuUEFUSCwgLi4uRVhUUkFfUEFUSF0uZmlsdGVyKEJvb2xlYW4pLmpvaW4oJzonKTtcbiAgcmV0dXJuIHsgLi4ucmVzdCwgUEFUSCwgTENfQUxMOiAnQycsIEdJVF9PUFRJT05BTF9MT0NLUzogJzAnLCBHSVRfVEVSTUlOQUxfUFJPTVBUOiAnMCcgfTtcbn1cblxuLyoqIE5ldmVyIHJlamVjdHM6IGEgcHJvZ3JhbSB0aGF0IGRpZCBub3QgcnVuLCB3YXMgY3V0IG9mZiBvciB3YXMgZW5kZWQgaGFzIHRoZSBjb2RlIC0xLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJ1bkNvbW1hbmQoY21kOiBzdHJpbmcsIGFyZ3M6IHN0cmluZ1tdLCBjd2Q6IHN0cmluZywgbzogUnVuT3B0aW9ucyA9IHt9LCBlbnY6IE5vZGVKUy5Qcm9jZXNzRW52ID0gcHJvY2Vzcy5lbnYpOiBQcm9taXNlPFJhbj4ge1xuICBjb25zdCBhbGwgPSBjbWQgPT09ICdnaXQnID8gWyctYycsICdjb3JlLmZzbW9uaXRvcj1mYWxzZScsICctYycsICdjb3JlLnVudHJhY2tlZENhY2hlPWZhbHNlJywgLi4uYXJnc10gOiBhcmdzO1xuICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHtcbiAgICB0cnkge1xuICAgICAgZXhlY0ZpbGUoY21kLCBhbGwsIHsgY3dkLCB0aW1lb3V0OiBvLnRpbWVvdXQgPz8gNjBfMDAwLCBzaWduYWw6IG8uc2lnbmFsLCBtYXhCdWZmZXI6IDI1NiAqIDEwMjQgKiAxMDI0LCBlbnY6IGdpdEVudihlbnYpIH0sIChlcnIsIHN0ZG91dCwgc3RkZXJyKSA9PiB7XG4gICAgICAgIGNvbnN0IGNvZGUgPSAhZXJyID8gMCA6IHR5cGVvZiBlcnIuY29kZSA9PT0gJ251bWJlcicgPyBlcnIuY29kZSA6IC0xO1xuICAgICAgICByZXNvbHZlKHsgY29kZSwgc3Rkb3V0OiBTdHJpbmcoc3Rkb3V0ID8/ICcnKSwgc3RkZXJyOiBTdHJpbmcoc3RkZXJyIHx8IGVycj8ubWVzc2FnZSB8fCAnJykgfSk7XG4gICAgICB9KTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICByZXNvbHZlKHsgY29kZTogLTEsIHN0ZG91dDogJycsIHN0ZGVycjogZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpIH0pO1xuICAgIH1cbiAgfSk7XG59XG4iLCAiLy8gV2hpY2ggZ3JvdXAgYSB3b3JrdHJlZSBpcyBpbiwgYW5kIHRoZSB3b3JkcyBmb3IgaXQuIFB1cmU6IHdoYXQgd2FzIHJlYWQgZnJvbSB0aGUgZGlzaywgdGhlIHF1ZXVlIGFuZCB0aGUgb3BlbiBzZXNzaW9uc1xuLy8gY29tZXMgaW4sIHNvIGEgdGlja2V0IHRoYXQgY2hhbmdlcyBtb3ZlcyBpdHMgcm93IHdpdGhvdXQgbG9va2luZyBhdCB0aGUgZm9sZGVyIGFnYWluLlxuaW1wb3J0IHR5cGUgeyBXb3JrdHJlZSB9IGZyb20gJy4vZ2l0JztcblxuZXhwb3J0IGludGVyZmFjZSBSZWFzb24ge1xuICAvKiogQSBmZXcgd29yZHMsIG9uIHRoZSByb3cncyBiYWRnZS4gKi9cbiAgdGV4dDogc3RyaW5nO1xuICAvKiogVGhlIHdob2xlIHJlYXNvbiwgb24gaG92ZXIuICovXG4gIGRldGFpbDogc3RyaW5nO1xuICB0b25lOiAnZGVmYXVsdCcgfCAnd2FybmluZycgfCAnc3VjY2Vzcyc7XG59XG5cbi8qKiBXaGF0IHdhcyBmb3VuZCBpbiBhbmQgYXJvdW5kIG9uZSB3b3JrdHJlZS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgRmFjdHMge1xuICB3OiBXb3JrdHJlZTtcbiAgLyoqIFRoZSBmb2xkZXIncyBuYW1lLiAqL1xuICBuYW1lOiBzdHJpbmc7XG4gIHVzZWQ6IFJlYXNvbiB8IG51bGw7XG4gIC8qKiBXaGF0IHJlbW92aW5nIGl0IHdvdWxkIGxvc2UsIG9yIGEgY2hlY2sgdGhhdCBmYWlsZWQuICovXG4gIGxvc3M6IFJlYXNvbiB8IG51bGw7XG4gIC8qKiBXaGVuIGl0IHdhcyBsYXN0IGNvbW1pdHRlZCBpbiBvciBzd2l0Y2hlZCwgb3IgbnVsbC4gKi9cbiAgYWN0aXZlOiBudW1iZXIgfCBudWxsO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFRpY2tldCB7XG4gIGlkOiBzdHJpbmc7XG4gIHRpdGxlOiBzdHJpbmc7XG4gIHN0YXR1czogc3RyaW5nO1xuICBzZXNzaW9uPzogc3RyaW5nO1xuICBwcmVwU2Vzc2lvbj86IHN0cmluZztcbiAgbG9nPzogcmVhZG9ubHkgc3RyaW5nW107XG59XG5leHBvcnQgdHlwZSBUaWNrZXRzID0gUmVhZG9ubHlNYXA8c3RyaW5nLCByZWFkb25seSBUaWNrZXRbXT47XG5cbmV4cG9ydCB0eXBlIEdyb3VwID0gJ2dvJyB8ICdsb29rJyB8ICd1c2UnO1xuZXhwb3J0IGNvbnN0IEdST1VQUzogeyBpZDogR3JvdXA7IHRpdGxlOiBzdHJpbmcgfVtdID0gW1xuICB7IGlkOiAnZ28nLCB0aXRsZTogJ0NhbiBnbycgfSxcbiAgeyBpZDogJ2xvb2snLCB0aXRsZTogJ0xvb2sgZmlyc3QnIH0sXG4gIHsgaWQ6ICd1c2UnLCB0aXRsZTogJ0luIHVzZScgfSxcbl07XG5cbmV4cG9ydCBpbnRlcmZhY2UgUm93IHtcbiAgZmFjdHM6IEZhY3RzO1xuICBncm91cDogR3JvdXA7XG4gIHJlYXNvbjogUmVhc29uIHwgbnVsbDtcbiAgdGl0bGU6IHN0cmluZztcbiAgdGlja2V0PzogVGlja2V0O1xuICAvKiogXCJHQVJERU4tMzEgXHUwMEI3IERvbmUgXHUwMEI3IDYgZGF5cyBhZ29cIiAqL1xuICBzdWI6IHN0cmluZztcbn1cblxuY29uc3QgU1RBVFVTOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xuICBiYWNrbG9nOiAnQmFja2xvZycsIHJlYWR5OiAnUmVhZHknLCBwcmVwYXJpbmc6ICdQcmVwYXJpbmcnLCAnZW5nLXJlYWR5JzogJ0VuZ2luZWVyaW5nIFJlYWR5JywgZG9pbmc6ICdXb3JraW5nJyxcbiAgdGVzdGluZzogJ1Rlc3RpbmcnLCByZXZpZXc6ICdOZWVkcyB5b3UnLCBkb25lOiAnRG9uZScsIGRyb3BwZWQ6ICdEcm9wcGVkJyxcbn07XG5leHBvcnQgY29uc3QgaXNDbG9zZWQgPSAodDogVGlja2V0KSA9PiB0LnN0YXR1cyA9PT0gJ2RvbmUnIHx8IHQuc3RhdHVzID09PSAnZHJvcHBlZCc7XG5cbi8qKiBUaGUgdGlja2V0IGlkIGEgZm9sZGVyJ3MgbmFtZSBzdGFydHMgd2l0aCwgaW4gbG93ZXIgY2FzZSwgb3IgbnVsbC4gKi9cbmV4cG9ydCBjb25zdCB0aWNrZXRJZCA9IChuYW1lOiBzdHJpbmcpOiBzdHJpbmcgfCBudWxsID0+IC9eKFthLXpdW2EtejAtOV0qLVxcZCspLS8uZXhlYyhuYW1lLnRvTG93ZXJDYXNlKCkpPy5bMV0gPz8gbnVsbDtcblxuLyoqIFRoZSB0aWNrZXRzIGEgZm9sZGVyJ3MgbmFtZSBtYXkgbWVhbiwgdGhlIG9uZSB0aGF0IGNvdW50cyBmaXJzdDogdHdvIHByb2plY3RzIGNhbiBlYWNoIGhhdmUgYSB0aWNrZXQgd2l0aCB0aGUgc2FtZSBpZCwgYW5kIHRoZSBvcGVuIG9uZSBjb3VudHMuICovXG5leHBvcnQgZnVuY3Rpb24gdGlja2V0c09mKG5hbWU6IHN0cmluZywgdGlja2V0czogVGlja2V0cyB8IG51bGwpOiByZWFkb25seSBUaWNrZXRbXSB7XG4gIGNvbnN0IGlkID0gdGlja2V0SWQobmFtZSk7XG4gIGNvbnN0IGZvdW5kID0gKGlkICYmIHRpY2tldHM/LmdldChpZCkpIHx8IFtdO1xuICByZXR1cm4gWy4uLmZvdW5kXS5zb3J0KChhLCBiKSA9PiBOdW1iZXIoaXNDbG9zZWQoYSkpIC0gTnVtYmVyKGlzQ2xvc2VkKGIpKSk7XG59XG5cbmNvbnN0IFNFU1NJT04gPSAvXFxic2Vzc2lvbiAoWzAtOWEtZl17OH0tWzAtOWEtZl17NH0tWzAtOWEtZl17NH0tWzAtOWEtZl17NH0tWzAtOWEtZl17MTJ9KVxcYi9naTtcbi8qKiBFdmVyeSBzZXNzaW9uIHRoZSB0aWNrZXQgbmFtZXMuICovXG5mdW5jdGlvbiBzZXNzaW9uc09mKHQ6IFRpY2tldCk6IHN0cmluZ1tdIHtcbiAgY29uc3QgbG9nZ2VkID0gKHQubG9nID8/IFtdKS5mbGF0TWFwKChsKSA9PiBbLi4ubC5tYXRjaEFsbChTRVNTSU9OKV0ubWFwKChtKSA9PiBtWzFdISkpO1xuICByZXR1cm4gWy4uLmxvZ2dlZCwgdC5zZXNzaW9uLCB0LnByZXBTZXNzaW9uXS5maWx0ZXIoKHgpOiB4IGlzIHN0cmluZyA9PiAhIXgpO1xufVxuXG4vKiogYHRpY2tldHNgIGFuZCBgc2Vzc2lvbnNgIGFyZSBudWxsIHdoZW4gdGhleSBjYW5ub3QgYmUgdG9sZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzb3J0T25lKGZhY3RzOiBGYWN0cywgdGlja2V0czogVGlja2V0cyB8IG51bGwsIHNlc3Npb25zOiBSZWFkb25seVNldDxzdHJpbmc+IHwgbnVsbCwgbm93OiBudW1iZXIpOiBSb3cge1xuICBjb25zdCBpZCA9IHRpY2tldElkKGZhY3RzLm5hbWUpO1xuICBjb25zdCBmb3VuZCA9IHRpY2tldHNPZihmYWN0cy5uYW1lLCB0aWNrZXRzKTtcbiAgY29uc3QgdGlja2V0ID0gZm91bmRbMF07XG4gIGNvbnN0IHJvdyA9IChncm91cDogR3JvdXAsIHJlYXNvbnM6IFJlYXNvbltdKTogUm93ID0+IHtcbiAgICBjb25zdCB3aGVuID0gZ3JvdXAgPT09ICd1c2UnID8gJ25vdycgOiBmYWN0cy5hY3RpdmUgPT09IG51bGwgPyAnJyA6IGFnbyhmYWN0cy5hY3RpdmUsIG5vdyk7XG4gICAgY29uc3Qgd2hhdCA9IHRpY2tldCA/IFt0aWNrZXQuaWQsIFNUQVRVU1t0aWNrZXQuc3RhdHVzXSA/PyB0aWNrZXQuc3RhdHVzXSA6IFtpZCA/IGlkLnRvVXBwZXJDYXNlKCkgOiAnTm8gdGlja2V0J107XG4gICAgY29uc3QgcmVhc29uID0gcmVhc29uc1swXSA/IHsgLi4ucmVhc29uc1swXSwgZGV0YWlsOiByZWFzb25zLm1hcCgocikgPT4gci5kZXRhaWwpLmpvaW4oJy4gJykgfSA6IG51bGw7XG4gICAgcmV0dXJuIHsgZmFjdHMsIGdyb3VwLCByZWFzb24sIHRpdGxlOiB0aWNrZXQ/LnRpdGxlIHx8IGZhY3RzLm5hbWUsIC4uLih0aWNrZXQgPyB7IHRpY2tldCB9IDoge30pLCBzdWI6IFsuLi53aGF0LCB3aGVuXS5maWx0ZXIoQm9vbGVhbikuam9pbignIFx1MDBCNyAnKSB9O1xuICB9O1xuXG4gIGlmIChmYWN0cy51c2VkKSByZXR1cm4gcm93KCd1c2UnLCBbZmFjdHMudXNlZF0pO1xuICBpZiAoZm91bmQuc29tZSgodCkgPT4gc2Vzc2lvbnNPZih0KS5zb21lKChzKSA9PiBzZXNzaW9ucz8uaGFzKHMpKSkpIHJldHVybiByb3coJ3VzZScsIFt7IHRleHQ6ICdTZXNzaW9uIGlzIG9wZW4nLCBkZXRhaWw6ICdBIHNlc3Npb24gb2YgaXRzIHRpY2tldCBpcyBvcGVuJywgdG9uZTogJ3N1Y2Nlc3MnIH1dKTtcblxuICBjb25zdCByZWFzb25zOiBSZWFzb25bXSA9IGZhY3RzLmxvc3MgPyBbZmFjdHMubG9zc10gOiBbXTtcbiAgaWYgKHRpY2tldCAmJiAhaXNDbG9zZWQodGlja2V0KSkgcmVhc29ucy5wdXNoKHsgdGV4dDogJ1RpY2tldCBpcyBvcGVuJywgZGV0YWlsOiBgSXRzIHRpY2tldCwgJHt0aWNrZXQuaWR9LCBpcyBub3QgZmluaXNoZWRgLCB0b25lOiAnZGVmYXVsdCcgfSk7XG4gIGVsc2UgaWYgKGlkICYmICF0aWNrZXQpIHJlYXNvbnMucHVzaCh7IHRleHQ6ICdUaWNrZXQgbm90IGZvdW5kJywgZGV0YWlsOiB0aWNrZXRzID8gYFRoZSB3b3JrIHF1ZXVlIGhhcyBubyB0aWNrZXQgJHtpZC50b1VwcGVyQ2FzZSgpfWAgOiBgVGhlIFdvcmsgcXVldWUgcGx1Z2luIGlzIG9mZiwgc28gJHtpZC50b1VwcGVyQ2FzZSgpfSBjYW5ub3QgYmUgbG9va2VkIHVwYCwgdG9uZTogJ2RlZmF1bHQnIH0pO1xuICBlbHNlIGlmICh0aWNrZXQgJiYgIXNlc3Npb25zKSByZWFzb25zLnB1c2goeyB0ZXh0OiAnQ2hlY2sgZmFpbGVkJywgZGV0YWlsOiAnQ2Fubm90IHRlbGwgeWV0IHdoZXRoZXIgYSBzZXNzaW9uIG9mIGl0cyB0aWNrZXQgaXMgb3BlbicsIHRvbmU6ICd3YXJuaW5nJyB9KTtcbiAgcmV0dXJuIHJvdyhyZWFzb25zLmxlbmd0aCA/ICdsb29rJyA6ICdnbycsIHJlYXNvbnMpO1xufVxuXG5jb25zdCBEQVkgPSA4Nl80MDBfMDAwO1xuY29uc3QgbWlkbmlnaHQgPSAodDogbnVtYmVyKSA9PiBuZXcgRGF0ZSh0KS5zZXRIb3VycygwLCAwLCAwLCAwKTtcbmV4cG9ydCBmdW5jdGlvbiBhZ28odGhlbjogbnVtYmVyLCBub3c6IG51bWJlcik6IHN0cmluZyB7XG4gIGNvbnN0IGRheXMgPSBNYXRoLnJvdW5kKChtaWRuaWdodChub3cpIC0gbWlkbmlnaHQodGhlbikpIC8gREFZKTtcbiAgaWYgKGRheXMgPD0gMCkgcmV0dXJuICd0b2RheSc7XG4gIGlmIChkYXlzID09PSAxKSByZXR1cm4gJ3llc3RlcmRheSc7XG4gIGlmIChkYXlzIDwgMTQpIHJldHVybiBgJHtkYXlzfSBkYXlzIGFnb2A7XG4gIGlmIChkYXlzIDwgNjEpIHJldHVybiBgJHtNYXRoLmZsb29yKGRheXMgLyA3KX0gd2Vla3MgYWdvYDtcbiAgcmV0dXJuIGRheXMgPCA3MzAgPyBgJHtNYXRoLmZsb29yKGRheXMgLyAzMC40NCl9IG1vbnRocyBhZ29gIDogYCR7TWF0aC5mbG9vcihkYXlzIC8gMzY1LjI1KX0geWVhcnMgYWdvYDtcbn1cblxuLyoqIEFzIHRoZSBGaW5kZXIgY291bnRzOiAxIEdCIGlzIDEsMDAwIE1CLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNpemVUZXh0KGJ5dGVzOiBudW1iZXIpOiBzdHJpbmcge1xuICBpZiAoYnl0ZXMgPj0gOTkuOTVlOSkgcmV0dXJuIGAke01hdGgucm91bmQoYnl0ZXMgLyAxZTkpfSBHQmA7XG4gIGlmIChieXRlcyA+PSA5OTkuNWU2KSByZXR1cm4gYCR7KGJ5dGVzIC8gMWU5KS50b0ZpeGVkKDEpfSBHQmA7XG4gIHJldHVybiBieXRlcyA+PSAxZTYgPyBgJHtNYXRoLnJvdW5kKGJ5dGVzIC8gMWU2KX0gTUJgIDogJzwgMSBNQic7XG59XG4iLCAiLy8gUmVhZHMgdGhlIFdvcmsgcXVldWUgcGx1Z2luLiBJdCBpcyBIZWxlbml0ZSdzIG93biBhbmQgdGhpcyBpcyBub3QgYSBkb2N1bWVudGVkIEFQSSwgc28gZXZlcnkgc3RlcCBpcyBndWFyZGVkLlxuaW1wb3J0IHR5cGUgeyBUaWNrZXQsIFRpY2tldHMgfSBmcm9tICcuL3NvcnQnO1xuXG50eXBlIEdldFBsdWdpbiA9IChpZDogc3RyaW5nKSA9PiB1bmtub3duO1xuXG5pbnRlcmZhY2UgUXVldWUge1xuICBzbmFwc2hvdDogeyBhbGw6IHJlYWRvbmx5IFRpY2tldFtdIH07XG4gIGxpdmVTZXNzaW9ucz8oKTogUHJvbWlzZTx7IHNlc3Npb25JZDogc3RyaW5nOyBleGl0ZWQ/OiBib29sZWFuIH1bXSB8IG51bGw+O1xuICBvcGVuVGlja2V0PyhpZDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPjtcbiAgcmVwbHk/KGlkOiBzdHJpbmcsIHRleHQ6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nIHwgbnVsbD47XG59XG5cbmZ1bmN0aW9uIGZpbmQoZ2V0UGx1Z2luOiBHZXRQbHVnaW4pOiBRdWV1ZSB8IG51bGwge1xuICBjb25zdCBxID0gZ2V0UGx1Z2luKCdjb3JlLXdvcmstcXVldWUnKSBhcyBQYXJ0aWFsPFF1ZXVlPiB8IG51bGwgfCB1bmRlZmluZWQ7XG4gIHJldHVybiBxICYmIEFycmF5LmlzQXJyYXkocS5zbmFwc2hvdD8uYWxsKSA/IChxIGFzIFF1ZXVlKSA6IG51bGw7XG59XG5cbi8qKiBFdmVyeSBwcm9qZWN0J3MgdGlja2V0cyBieSBpZCBpbiBsb3dlciBjYXNlLCBhcyBmb2xkZXJzIGFyZSBuYW1lZDsgbnVsbCB3aGVuIHRoZSBxdWV1ZSBpcyBvZmYsIG9yIHNoYXBlZCBkaWZmZXJlbnRseS4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWFkVGlja2V0cyhnZXRQbHVnaW46IEdldFBsdWdpbik6IFRpY2tldHMgfCBudWxsIHtcbiAgY29uc3QgYWxsID0gZmluZChnZXRQbHVnaW4pPy5zbmFwc2hvdC5hbGw7XG4gIGlmICghYWxsKSByZXR1cm4gbnVsbDtcbiAgY29uc3Qgb3V0ID0gbmV3IE1hcDxzdHJpbmcsIFRpY2tldFtdPigpO1xuICBmb3IgKGNvbnN0IHQgb2YgYWxsKSB7XG4gICAgaWYgKHR5cGVvZiB0Py5pZCAhPT0gJ3N0cmluZycpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGlkID0gdC5pZC50b0xvd2VyQ2FzZSgpO1xuICAgIG91dC5zZXQoaWQsIFsuLi4ob3V0LmdldChpZCkgPz8gW10pLCB0XSk7XG4gIH1cbiAgcmV0dXJuIG91dDtcbn1cblxuLyoqIFRoZSBpZHMgb2YgdGhlIG9wZW4gc2Vzc2lvbnM7IG51bGwgd2hlbiB0aGF0IGNhbm5vdCBiZSB0b2xkICh5ZXQpLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlYWRTZXNzaW9ucyhnZXRQbHVnaW46IEdldFBsdWdpbik6IFByb21pc2U8UmVhZG9ubHlTZXQ8c3RyaW5nPiB8IG51bGw+IHtcbiAgdHJ5IHtcbiAgICBjb25zdCBsaXN0ID0gYXdhaXQgZmluZChnZXRQbHVnaW4pPy5saXZlU2Vzc2lvbnM/LigpO1xuICAgIHJldHVybiBBcnJheS5pc0FycmF5KGxpc3QpID8gbmV3IFNldChsaXN0LmZpbHRlcigocykgPT4gIXMuZXhpdGVkKS5tYXAoKHMpID0+IHMuc2Vzc2lvbklkKSkgOiBudWxsO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gb3BlblRpY2tldChnZXRQbHVnaW46IEdldFBsdWdpbiwgaWQ6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICB0cnkge1xuICAgIHJldHVybiAhIShhd2FpdCBmaW5kKGdldFBsdWdpbik/Lm9wZW5UaWNrZXQ/LihpZCkpO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZmFsc2U7XG4gIH1cbn1cblxuLyoqIFB1dHMgYSBjb21tZW50IG9mIHRoZSB1c2VyJ3Mgb24gYSB0aWNrZXQsIHdoaWNoIGl0cyBzZXNzaW9uIHRoZW4gZ2V0czsgbnVsbCB3aGVuIHRoZSBxdWV1ZSBpcyBvZmYgb3IgY2Fubm90LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlcGx5VG8oZ2V0UGx1Z2luOiBHZXRQbHVnaW4pOiAoKGlkOiBzdHJpbmcsIHRleHQ6IHN0cmluZykgPT4gUHJvbWlzZTxzdHJpbmcgfCBudWxsPikgfCBudWxsIHtcbiAgY29uc3QgcXVldWUgPSBmaW5kKGdldFBsdWdpbik7XG4gIHJldHVybiB0eXBlb2YgcXVldWU/LnJlcGx5ID09PSAnZnVuY3Rpb24nID8gYXN5bmMgKGlkLCB0ZXh0KSA9PiAoYXdhaXQgcXVldWUucmVwbHkhKGlkLCB0ZXh0KSkgPz8gbnVsbCA6IG51bGw7XG59XG4iLCAiLy8gVGhlIFdvcmt0cmVlcyB2aWV3OiBvbmUgc2NyZWVuIHdpdGggYSBncm91cCBmb3Igd2hhdCBjYW4gZ28sIHdoYXQgbmVlZHMgYSBsb29rIGFuZCB3aGF0IGlzIGluIHVzZS5cbmltcG9ydCB7IEl0ZW1WaWV3LCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIHsgS2VwdCwgV29ya3RyZWVzIH0gZnJvbSAnLi9tb2RlbCc7XG5pbXBvcnQgeyBHUk9VUFMsIHNpemVUZXh0LCB0eXBlIEdyb3VwLCB0eXBlIFJvdyB9IGZyb20gJy4vc29ydCc7XG5cbmV4cG9ydCBjb25zdCBWSUVXX1RZUEUgPSAnd29ya3RyZWVzJztcbi8qKiBXaGlsZSBmb2xkZXJzIGFyZSBjaGVja2VkLCByb3dzIGFycml2ZSBvbmUgYWZ0ZXIgYW5vdGhlcjogdGhlIGxpc3QgaXMgZHJhd24gYXQgbW9zdCB0aGlzIG9mdGVuLiAqL1xuY29uc3QgRFJBV19FVkVSWSA9IDUwMDtcblxuZXhwb3J0IGludGVyZmFjZSBWaWV3SG9zdCB7XG4gIG1vZGVsOiBXb3JrdHJlZXM7XG4gIG9wZW5UaWNrZXQoaWQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIHNob3dGb2xkZXIocGF0aDogc3RyaW5nKTogdm9pZDtcbiAgLyoqIE9wZW5zIHRoZSBDaGFuZ2VzIHZpZXcgb24gYSB3b3JrdHJlZTsgbnVsbCB3aGVuIHRoYXQgcGx1Z2luIGlzIG9mZi4gKi9cbiAgc2hvd0NoYW5nZXMoKTogKChwYXRoOiBzdHJpbmcpID0+IHZvaWQpIHwgbnVsbDtcbiAgY29uZmlybVJlbW92ZShyb3dzOiBSb3dbXSk6IFByb21pc2U8dm9pZD47XG4gIG9wZW5lZCgpOiB2b2lkO1xuICBjbG9zZWQoKTogdm9pZDtcbn1cblxuZXhwb3J0IGNsYXNzIFdvcmt0cmVlc1ZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHByaXZhdGUgdG9wRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYm9keUVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGZvbGRlZCA9IG5ldyBTZXQ8R3JvdXA+KCk7XG4gIC8qKiBXaGVyZSBlYWNoIHJvdyBzaG93cyBpdHMgc2l6ZS4gKi9cbiAgcHJpdmF0ZSBtZXRhcyA9IG5ldyBNYXA8c3RyaW5nLCBIVE1MRWxlbWVudD4oKTtcbiAgcHJpdmF0ZSBzdW1tYXJ5RWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgdGltZXI6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRyYXduQXQgPSAwO1xuICAvKiogVGhlIG1vdXNlIGJ1dHRvbiBpcyBkb3duOiBhIHJlZHJhdyBub3cgd291bGQgdGFrZSBhd2F5IHdoYXQgaXMgYmVpbmcgY2xpY2tlZC4gKi9cbiAgcHJpdmF0ZSBoZWxkID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBob3N0OiBWaWV3SG9zdCkge1xuICAgIHN1cGVyKGxlYWYpO1xuICB9XG5cbiAgZ2V0Vmlld1R5cGUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gVklFV19UWVBFO1xuICB9XG4gIGdldERpc3BsYXlUZXh0KCk6IHN0cmluZyB7XG4gICAgcmV0dXJuICdXb3JrdHJlZXMnO1xuICB9XG4gIGdldEljb24oKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ2ZvbGRlci1naXQtMic7XG4gIH1cblxuICBhc3luYyBvbk9wZW4oKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5jb250ZW50RWwuZW1wdHkoKTtcbiAgICB0aGlzLmNvbnRlbnRFbC5hZGRDbGFzcygnd29ya3RyZWVzLXZpZXcnKTtcbiAgICB0aGlzLnRvcEVsID0gdGhpcy5jb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnd29ya3RyZWVzLXRvcCcgfSk7XG4gICAgdGhpcy5ib2R5RWwgPSB0aGlzLmNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6ICd3b3JrdHJlZXMtYm9keScgfSk7XG4gICAgdGhpcy5yZWdpc3RlckRvbUV2ZW50KHRoaXMuY29udGVudEVsLCAncG9pbnRlcmRvd24nLCAoKSA9PiAodGhpcy5oZWxkID0gdHJ1ZSkpO1xuICAgIGNvbnN0IHJlbGVhc2UgPSAoKSA9PiB7XG4gICAgICBpZiAoIXRoaXMuaGVsZCkgcmV0dXJuO1xuICAgICAgdGhpcy5oZWxkID0gZmFsc2U7XG4gICAgICBpZiAodGhpcy50aW1lciA9PT0gbnVsbCkgdGhpcy5sYXRlcigwKTtcbiAgICB9O1xuICAgIHRoaXMucmVnaXN0ZXJEb21FdmVudCh0aGlzLmNvbnRlbnRFbC5vd25lckRvY3VtZW50LCAncG9pbnRlcnVwJywgcmVsZWFzZSk7XG4gICAgdGhpcy5yZWdpc3RlckRvbUV2ZW50KHRoaXMuY29udGVudEVsLm93bmVyRG9jdW1lbnQsICdwb2ludGVyY2FuY2VsJywgcmVsZWFzZSk7XG4gICAgdGhpcy5kcmF3KCk7XG4gICAgdGhpcy5ob3N0Lm9wZW5lZCgpO1xuICB9XG5cbiAgYXN5bmMgb25DbG9zZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy50aW1lciAhPT0gbnVsbCkgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnRpbWVyKTtcbiAgICB0aGlzLnRpbWVyID0gbnVsbDtcbiAgICB0aGlzLnRvcEVsID0gdGhpcy5ib2R5RWwgPSB0aGlzLnN1bW1hcnlFbCA9IG51bGw7XG4gICAgdGhpcy5ob3N0LmNsb3NlZCgpO1xuICB9XG5cbiAgLyoqIFdpdGggYHBhdGhgLCBvbmx5IHRoYXQgcm93J3Mgc2l6ZSBjaGFuZ2VkLiAqL1xuICBjaGFuZ2VkKHBhdGg/OiBzdHJpbmcpOiB2b2lkIHtcbiAgICBpZiAocGF0aCA9PT0gdW5kZWZpbmVkKSByZXR1cm4gdGhpcy5sYXRlcihNYXRoLm1heCgwLCB0aGlzLmRyYXduQXQgKyBEUkFXX0VWRVJZIC0gRGF0ZS5ub3coKSkpO1xuICAgIGNvbnN0IHNpemUgPSB0aGlzLmhvc3QubW9kZWwuc2l6ZXMuZ2V0KHBhdGgpO1xuICAgIGNvbnN0IG1ldGEgPSB0aGlzLm1ldGFzLmdldChwYXRoKTtcbiAgICBpZiAobWV0YSAmJiBzaXplICE9PSB1bmRlZmluZWQpIG1ldGEuc2V0VGV4dChzaXplVGV4dChzaXplKSk7XG4gICAgdGhpcy5zdW1tYXJ5RWw/LnNldFRleHQodGhpcy5zdW1tYXJ5KHRoaXMuaG9zdC5tb2RlbC5yb3dzKCkpKTtcbiAgfVxuXG4gIHByaXZhdGUgbGF0ZXIobXM6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnRpbWVyICE9PSBudWxsIHx8ICF0aGlzLmJvZHlFbCkgcmV0dXJuO1xuICAgIHRoaXMudGltZXIgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICB0aGlzLnRpbWVyID0gbnVsbDtcbiAgICAgIGlmICghdGhpcy5oZWxkKSB0aGlzLmRyYXcoKTtcbiAgICB9LCBtcyk7XG4gIH1cblxuICBwcml2YXRlIGRyYXcoKTogdm9pZCB7XG4gICAgY29uc3QgeyB0b3BFbDogdG9wLCBib2R5RWw6IGJvZHkgfSA9IHRoaXM7XG4gICAgaWYgKCF0b3AgfHwgIWJvZHkpIHJldHVybjtcbiAgICB0aGlzLmRyYXduQXQgPSBEYXRlLm5vdygpO1xuICAgIGNvbnN0IHsgbW9kZWwgfSA9IHRoaXMuaG9zdDtcbiAgICBjb25zdCByb3dzID0gbW9kZWwuc3RhdGUgPT09ICdyZWFkeScgPyBtb2RlbC5yb3dzKCkgOiBbXTtcbiAgICBjb25zdCBzY3JvbGwgPSBib2R5LnNjcm9sbFRvcDtcbiAgICBjb25zdCBmb2N1c2VkID0gKHRvcC5vd25lckRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgYXMgSFRNTEVsZW1lbnQgfCBudWxsKT8uY2xvc2VzdDxIVE1MRWxlbWVudD4oJ1tkYXRhLXdvcmt0cmVlLWZvY3VzXScpPy5kYXRhc2V0Lndvcmt0cmVlRm9jdXM7XG4gICAgdG9wLmVtcHR5KCk7XG4gICAgYm9keS5lbXB0eSgpO1xuICAgIHRoaXMubWV0YXMuY2xlYXIoKTtcbiAgICB0aGlzLnN1bW1hcnlFbCA9IG51bGw7XG4gICAgaWYgKG1vZGVsLnN0YXRlID09PSAnbG9hZGluZycpIHVpLmxvYWRpbmdTdGF0ZShib2R5LCAnTG9va2luZyBmb3Igd29ya3RyZWVzXHUyMDI2Jyk7XG4gICAgZWxzZSBpZiAobW9kZWwuc3RhdGUgPT09ICduby1naXQnKSB1aS5lbXB0eVN0YXRlKGJvZHksICdUaGlzIHByb2plY3QgaXMgbm90IGluIGEgZ2l0IHJlcG9zaXRvcnkuJyk7XG4gICAgZWxzZSBpZiAobW9kZWwuc3RhdGUgPT09ICdlcnJvcicpIHVpLmVycm9yU3RhdGUoYm9keSwgYENvdWxkIG5vdCBsaXN0IHRoZSB3b3JrdHJlZXMuICR7bW9kZWwuZXJyb3J9YCwgKCkgPT4gdm9pZCBtb2RlbC5jaGVjaygpKTtcbiAgICBlbHNlIGlmICghcm93cy5sZW5ndGggJiYgIW1vZGVsLmNoZWNraW5nICYmICFtb2RlbC5rZXB0Lmxlbmd0aCkgdWkuZW1wdHlTdGF0ZShib2R5LCAnTm8gd29ya3RyZWVzLiBTZXNzaW9ucyB0aGF0IHdvcmsgb24gdGhlaXIgb3duIGJyYW5jaCBzaG93IHVwIGhlcmUuJyk7XG4gICAgZWxzZSB7XG4gICAgICB0aGlzLmRyYXdUb3AodG9wLCByb3dzKTtcbiAgICAgIGlmIChtb2RlbC5rZXB0Lmxlbmd0aCkgdGhpcy5kcmF3S2VwdChib2R5LCBtb2RlbC5rZXB0KTtcbiAgICAgIGlmICghcm93cy5sZW5ndGggJiYgbW9kZWwuY2hlY2tpbmcpIHVpLmxvYWRpbmdTdGF0ZShib2R5LCAnQ2hlY2tpbmcgd29ya3RyZWVzXHUyMDI2Jyk7XG4gICAgICBmb3IgKGNvbnN0IGcgb2YgR1JPVVBTKSB0aGlzLmRyYXdHcm91cChib2R5LCBnLCByb3dzLmZpbHRlcigocikgPT4gci5ncm91cCA9PT0gZy5pZCkpO1xuICAgIH1cbiAgICBib2R5LnNjcm9sbFRvcCA9IHNjcm9sbDtcbiAgICBpZiAoZm9jdXNlZCkgdGhpcy5jb250ZW50RWwucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oYFtkYXRhLXdvcmt0cmVlLWZvY3VzPVwiJHtDU1MuZXNjYXBlKGZvY3VzZWQpfVwiXWApPy5mb2N1cyh7IHByZXZlbnRTY3JvbGw6IHRydWUgfSk7XG4gIH1cblxuICBwcml2YXRlIHN1bW1hcnkocm93czogUm93W10pOiBzdHJpbmcge1xuICAgIGNvbnN0IHsgbW9kZWwgfSA9IHRoaXMuaG9zdDtcbiAgICBpZiAobW9kZWwucmVtb3ZpbmcpIHJldHVybiBgUmVtb3ZpbmcgJHtNYXRoLm1pbihtb2RlbC5yZW1vdmluZy5kb25lICsgMSwgbW9kZWwucmVtb3ZpbmcudG90YWwpfSBvZiAke21vZGVsLnJlbW92aW5nLnRvdGFsfVx1MjAyNmA7XG4gICAgaWYgKG1vZGVsLmNoZWNraW5nKSByZXR1cm4gbW9kZWwuY2hlY2tpbmcudG90YWwgPyBgQ2hlY2tpbmcgJHttb2RlbC5jaGVja2luZy5kb25lfSBvZiAke21vZGVsLmNoZWNraW5nLnRvdGFsfVx1MjAyNmAgOiAnQ2hlY2tpbmdcdTIwMjYnO1xuICAgIGNvbnN0IGNvdW50ID0gYCR7cm93cy5sZW5ndGh9ICR7cm93cy5sZW5ndGggPT09IDEgPyAnd29ya3RyZWUnIDogJ3dvcmt0cmVlcyd9YDtcbiAgICBjb25zdCB7IGJ5dGVzLCBhbGwgfSA9IHRvdGFsKG1vZGVsLCByb3dzKTtcbiAgICByZXR1cm4gYnl0ZXMgPyBgJHtjb3VudH0sICR7c2l6ZVRleHQoYnl0ZXMpfSR7YWxsID8gJycgOiAnIHNvIGZhcid9YCA6IGNvdW50O1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3VG9wKHRvcDogSFRNTEVsZW1lbnQsIHJvd3M6IFJvd1tdKTogdm9pZCB7XG4gICAgY29uc3QgeyBtb2RlbCB9ID0gdGhpcy5ob3N0O1xuICAgIHRoaXMuc3VtbWFyeUVsID0gdG9wLmNyZWF0ZVNwYW4oeyBjbHM6ICd3b3JrdHJlZXMtc3VtbWFyeScsIHRleHQ6IHRoaXMuc3VtbWFyeShyb3dzKSB9KTtcbiAgICBjb25zdCBidXN5ID0gISFtb2RlbC5jaGVja2luZyB8fCAhIW1vZGVsLnJlbW92aW5nO1xuICAgIGNvbnN0IGdvID0gcm93cy5maWx0ZXIoKHIpID0+IHIuZ3JvdXAgPT09ICdnbycpO1xuICAgIGlmIChnby5sZW5ndGgpIHtcbiAgICAgIGNvbnN0IGIgPSB1aS5idXR0b24odG9wLCB7IHRleHQ6IGBSZW1vdmUgJHtnby5sZW5ndGh9XHUyMDI2YCwgZGlzYWJsZWQ6IGJ1c3ksIG9uQ2xpY2s6ICgpID0+IHZvaWQgdGhpcy5ob3N0LmNvbmZpcm1SZW1vdmUoZ28pIH0pO1xuICAgICAgYi5lbC5kYXRhc2V0Lndvcmt0cmVlRm9jdXMgPSAncmVtb3ZlJztcbiAgICB9XG4gICAgY29uc3QgYWdhaW4gPSB1aS5idXR0b24odG9wLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ3JlZnJlc2gtY3cnLCBsYWJlbDogJ0NoZWNrIGFnYWluJywgZGlzYWJsZWQ6IGJ1c3ksIG9uQ2xpY2s6ICgpID0+IHZvaWQgbW9kZWwuY2hlY2soKSB9KTtcbiAgICBhZ2Fpbi5lbC5kYXRhc2V0Lndvcmt0cmVlRm9jdXMgPSAnYWdhaW4nO1xuICB9XG5cbiAgLyoqIFdoYXQgd2FzIHRvIGJlIHJlbW92ZWQgYW5kIHN0YXllZC4gKi9cbiAgcHJpdmF0ZSBkcmF3S2VwdChib2R5OiBIVE1MRWxlbWVudCwga2VwdDogS2VwdFtdKTogdm9pZCB7XG4gICAgY29uc3QgdGV4dCA9IGJvZHkub3duZXJEb2N1bWVudC5jcmVhdGVEb2N1bWVudEZyYWdtZW50KCk7XG4gICAgY29uc3QgbGluZSA9ICh0OiBzdHJpbmcpID0+IHRleHQuYXBwZW5kKE9iamVjdC5hc3NpZ24oYm9keS5vd25lckRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpLCB7IHRleHRDb250ZW50OiB0IH0pKTtcbiAgICBpZiAoa2VwdC5sZW5ndGggPiAxKSBsaW5lKGAke2tlcHQubGVuZ3RofSB3b3JrdHJlZXMgc3RheWVkLmApO1xuICAgIGZvciAoY29uc3QgayBvZiBrZXB0LnNsaWNlKDAsIDMpKSBsaW5lKGAke2sudGl0bGV9IHN0YXllZC4gJHtrLndoeX0uYCk7XG4gICAgaWYgKGtlcHQubGVuZ3RoID4gMykgbGluZSgnVGhlIG90aGVycyBzYXkgd2h5IG9uIHRoZWlyIHJvd3MuJyk7XG4gICAgdWkuY2FsbG91dChib2R5LCB7XG4gICAgICB0b25lOiAnd2FybmluZycsXG4gICAgICB0ZXh0LFxuICAgICAgYWN0aW9uOiB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ3gnLCBsYWJlbDogJ0Rpc21pc3MnLCBvbkNsaWNrOiAoKSA9PiAoKHRoaXMuaG9zdC5tb2RlbC5rZXB0ID0gW10pLCB0aGlzLmRyYXcoKSkgfSxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0dyb3VwKGJvZHk6IEhUTUxFbGVtZW50LCBncm91cDogeyBpZDogR3JvdXA7IHRpdGxlOiBzdHJpbmcgfSwgcm93czogUm93W10pOiB2b2lkIHtcbiAgICBpZiAoIXJvd3MubGVuZ3RoKSByZXR1cm47XG4gICAgY29uc3QgZWwgPSB1aS5saXN0R3JvdXAoYm9keSwge1xuICAgICAgdGl0bGU6IGdyb3VwLnRpdGxlLFxuICAgICAgY291bnQ6IHJvd3MubGVuZ3RoLFxuICAgICAgY29sbGFwc2VkOiB0aGlzLmZvbGRlZC5oYXMoZ3JvdXAuaWQpLFxuICAgICAgb25Ub2dnbGU6IChjKSA9PiAoYyA/IHRoaXMuZm9sZGVkLmFkZChncm91cC5pZCkgOiB0aGlzLmZvbGRlZC5kZWxldGUoZ3JvdXAuaWQpKSxcbiAgICB9KTtcbiAgICBmb3IgKGNvbnN0IHJvdyBvZiByb3dzKSB0aGlzLmRyYXdSb3coZWwuYm9keSwgcm93KTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1JvdyhwYXJlbnQ6IEhUTUxFbGVtZW50LCByb3c6IFJvdyk6IHZvaWQge1xuICAgIGNvbnN0IHsgbW9kZWwgfSA9IHRoaXMuaG9zdDtcbiAgICBjb25zdCB7IHRpY2tldCwgcmVhc29uLCBncm91cCB9ID0gcm93O1xuICAgIGNvbnN0IHsgcGF0aCB9ID0gcm93LmZhY3RzLnc7XG4gICAgY29uc3Qgc2l6ZSA9IG1vZGVsLnNpemVzLmdldChwYXRoKTtcbiAgICBjb25zdCBjaGFuZ2VzID0gdGhpcy5ob3N0LnNob3dDaGFuZ2VzKCk7XG4gICAgY29uc3Qgb3BlbiA9IHRpY2tldCAmJiAoKCkgPT4gdm9pZCB0aGlzLmhvc3Qub3BlblRpY2tldCh0aWNrZXQuaWQpKTtcbiAgICBjb25zdCBhY3Rpb25zID0gW1xuICAgICAgLi4uKG9wZW4gPyBbeyBpZDogJ3RpY2tldCcsIGljb246ICdhcnJvdy11cC1yaWdodCcsIGxhYmVsOiAnT3BlbiB0aWNrZXQnLCBvbkNsaWNrOiBvcGVuIH1dIDogW10pLFxuICAgICAgLi4uKGNoYW5nZXMgPyBbeyBpZDogJ2NoYW5nZXMnLCBpY29uOiAnZmlsZS1kaWZmJywgbGFiZWw6ICdTaG93IGNoYW5nZXMnLCBvbkNsaWNrOiAoKSA9PiBjaGFuZ2VzKHBhdGgpIH1dIDogW10pLFxuICAgICAgeyBpZDogJ2ZvbGRlcicsIGljb246ICdmb2xkZXItb3BlbicsIGxhYmVsOiAnU2hvdyBpbiBGaW5kZXInLCBvbkNsaWNrOiAoKSA9PiB0aGlzLmhvc3Quc2hvd0ZvbGRlcihwYXRoKSB9LFxuICAgICAgLi4uKGdyb3VwID09PSAnZ28nID8gW3sgaWQ6ICdyZW1vdmUnLCBpY29uOiAndHJhc2gtMicsIGxhYmVsOiAnUmVtb3ZlIHdvcmt0cmVlJywgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLmhvc3QuY29uZmlybVJlbW92ZShbcm93XSkgfV0gOiBbXSksXG4gICAgXTtcbiAgICBjb25zdCBlbCA9IHVpLmxpc3RSb3cocGFyZW50LCB7XG4gICAgICB0aXRsZTogcm93LnRpdGxlLFxuICAgICAgc3ViOiByb3cuc3ViLFxuICAgICAgbWV0YTogc2l6ZSA9PT0gdW5kZWZpbmVkID8gJycgOiBzaXplVGV4dChzaXplKSxcbiAgICAgIC4uLihyZWFzb24gPyB7IHN0YXR1czogeyB0ZXh0OiByZWFzb24udGV4dCwgdG9uZTogcmVhc29uLnRvbmUsIHRpdGxlOiByZWFzb24uZGV0YWlsIH0gfSA6IHt9KSxcbiAgICAgIGFjdGlvbnMsXG4gICAgICAuLi4ob3BlbiA/IHsgb25DbGljazogb3BlbiB9IDoge30pLFxuICAgICAgbWVudTogKCkgPT4gYWN0aW9ucy5tYXAoKGEpID0+ICh7IHRpdGxlOiBhLmxhYmVsLCBpY29uOiBhLmljb24sIG9uQ2xpY2s6IGEub25DbGljaywgZGFuZ2VyOiBhLmlkID09PSAncmVtb3ZlJyB9KSksXG4gICAgfSk7XG4gICAgZWwuZGF0YXNldC53b3JrdHJlZUZvY3VzID0gcGF0aDtcbiAgICBmb3IgKGNvbnN0IGIgb2YgQXJyYXkuZnJvbShlbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignW2RhdGEtYWN0aW9uXScpKSkgYi5kYXRhc2V0Lndvcmt0cmVlRm9jdXMgPSBgJHtiLmRhdGFzZXQuYWN0aW9ufToke3BhdGh9YDtcbiAgICBjb25zdCBtZXRhID0gZWwucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJy5oZWwtbGlzdC1yb3ctbWV0YScpO1xuICAgIGlmIChtZXRhKSB0aGlzLm1ldGFzLnNldChwYXRoLCBtZXRhKTtcbiAgfVxufVxuXG4vKiogVGhlIHNpemUgb2YgYHJvd3NgIHRvZ2V0aGVyLCBhbmQgd2hldGhlciBldmVyeSBvbmUgaXMgaW4gaXQuICovXG5leHBvcnQgZnVuY3Rpb24gdG90YWwobW9kZWw6IFdvcmt0cmVlcywgcm93czogUm93W10pOiB7IGJ5dGVzOiBudW1iZXI7IGFsbDogYm9vbGVhbiB9IHtcbiAgcmV0dXJuIHsgYnl0ZXM6IHJvd3MucmVkdWNlKChuLCByKSA9PiBuICsgKG1vZGVsLnNpemVzLmdldChyLmZhY3RzLncucGF0aCkgPz8gMCksIDApLCBhbGw6IG1vZGVsLmFsbE1lYXN1cmVkKHJvd3MpIH07XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFDQSxJQUFBQSxtQkFBOEQ7QUFDOUQsSUFBQUMsbUJBQW1COzs7QUNEbkIsSUFBQUMsYUFBMkI7QUFDM0IsSUFBQUMsZUFBeUI7OztBQ0R6QixnQkFBeUI7QUFDekIsa0JBQXFCO0FBZ0JyQixlQUFzQixjQUFjLEtBQVUsS0FBOEI7QUFDMUUsUUFBTSxJQUFJLE1BQU0sSUFBSSxPQUFPLENBQUMsWUFBWSxRQUFRLGVBQWUsSUFBSSxHQUFHLEdBQUc7QUFDekUsTUFBSSxFQUFFLFNBQVMsR0FBRztBQUNoQixRQUFJLHdCQUF3QixLQUFLLEVBQUUsTUFBTSxFQUFHLFFBQU8sRUFBRSxPQUFPLEtBQUs7QUFDakUsV0FBTyxFQUFFLE9BQU8sU0FBUyxLQUFLLEVBQUUsTUFBTSxJQUFJLHNDQUFzQyxFQUFFLE9BQU8sS0FBSyxLQUFLLGNBQWM7QUFBQSxFQUNuSDtBQUNBLFFBQU0sTUFBa0IsQ0FBQztBQUN6QixhQUFXLFNBQVMsRUFBRSxPQUFPLE1BQU0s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QSxFQUNsSDtBQUFBLEVBRUEsV0FBVyxNQUFvQjtBQUM3QixVQUFNLE9BQVEsT0FBZSxVQUFVLFVBQVU7QUFDakQsUUFBSSxPQUFPLFNBQVMsV0FBWSxNQUFLLElBQUk7QUFBQSxRQUNwQyxDQUFDLE9BQWUsVUFBVSxVQUFVLEdBQUcsT0FBTyxpQkFBaUIsSUFBSTtBQUFBLEVBQzFFO0FBQUEsRUFFQSxjQUErQztBQUM3QyxVQUFNLFVBQVUsS0FBSyxPQUFPLFNBQVM7QUFDckMsV0FBTyxPQUFPLFNBQVMsYUFBYSxhQUFhLENBQUMsU0FBUyxLQUFLLFFBQVEsU0FBVSxJQUFJLElBQUk7QUFBQSxFQUM1RjtBQUFBLEVBRUEsTUFBTSxjQUFjLE1BQTRCO0FBQzlDLFVBQU0sTUFBTSxLQUFLLFdBQVcsSUFBSSxLQUFLLENBQUMsSUFBSztBQUMzQyxVQUFNLEVBQUUsT0FBTyxJQUFJLElBQUksTUFBTSxLQUFLLE9BQU8sSUFBSTtBQUM3QyxVQUFNLE9BQU8sUUFBUSxLQUFLLE1BQU0sS0FBSyxXQUFXLEdBQUcsU0FBUyxLQUFLLENBQUMsR0FBRyxNQUFNLEtBQUssU0FBUyxLQUFLO0FBQzlGLFVBQU0sS0FBSyxNQUFNLG9CQUFHLFFBQVEsS0FBSyxLQUFLO0FBQUEsTUFDcEMsT0FBTyxNQUFNLDBCQUEwQixVQUFVLEtBQUssTUFBTTtBQUFBLE1BQzVELFNBQVMsR0FBRyxNQUFNLHVCQUFrQixJQUFJLEtBQUssY0FBUyxtQkFBbUIsV0FBVyxJQUFJLG9FQUFvRSxNQUFNLE9BQU8sTUFBTTtBQUFBLE1BQy9LLFFBQVE7QUFBQSxNQUNSLFFBQVE7QUFBQSxJQUNWLENBQUM7QUFDRCxRQUFJLEdBQUksT0FBTSxLQUFLLE1BQU0sT0FBTyxJQUFJO0FBQUEsRUFDdEM7QUFBQSxFQUVBLE1BQWMsU0FBUyxRQUFRLE9BQXNCO0FBQ25ELFVBQU0sRUFBRSxVQUFVLElBQUksS0FBSztBQUMzQixVQUFNLFdBQVcsVUFBVSxnQkFBZ0IsU0FBUyxFQUFFLEtBQUssQ0FBQyxNQUFNLENBQUMsU0FBUyxFQUFFLFFBQVEsTUFBTSxVQUFVLFVBQVU7QUFDaEgsVUFBTSxPQUFPLGFBQWEsUUFBUSxVQUFVLGFBQWEsS0FBSyxJQUFJLFVBQVUsUUFBUSxLQUFLO0FBQ3pGLFFBQUksQ0FBQyxLQUFNO0FBQ1gsUUFBSSxDQUFDLFNBQVUsT0FBTSxLQUFLLGFBQWEsRUFBRSxNQUFNLFdBQVcsUUFBUSxLQUFLLENBQUM7QUFDeEUsVUFBTSxVQUFVLFdBQVcsSUFBSTtBQUFBLEVBQ2pDO0FBQ0Y7IiwKICAibmFtZXMiOiBbImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2ZzIiwgImltcG9ydF9wYXRoIiwgImltcG9ydF9mcyIsICJpbXBvcnRfcGF0aCIsICJpbXBvcnRfZnMiLCAiaW1wb3J0X3BhdGgiLCAicmVhc29ucyIsICJyIiwgImZpbmQiXQp9Cg==
