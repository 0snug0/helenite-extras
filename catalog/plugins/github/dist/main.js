// Bundled by esbuild from src/. Do not edit.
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
  default: () => GithubPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian7 = require("obsidian");
var import_helenite11 = require("helenite");

// src/settings.ts
var DEFAULT_SETTINGS = {
  repoPath: "",
  accountLabel: "",
  repo: "",
  prState: "open",
  prLimit: 30,
  commitLimit: 30,
  showStatusBar: true
};
var PR_STATES = ["open", "closed", "merged", "all"];
function clamp(value, fallback) {
  const n = typeof value === "number" ? value : Number.parseInt(String(value), 10);
  return Number.isFinite(n) ? Math.min(100, Math.max(1, Math.round(n))) : fallback;
}
function withDefaults(saved) {
  const s = saved !== null && typeof saved === "object" ? saved : {};
  return {
    repoPath: typeof s.repoPath === "string" ? s.repoPath : DEFAULT_SETTINGS.repoPath,
    accountLabel: typeof s.accountLabel === "string" ? s.accountLabel.trim() : DEFAULT_SETTINGS.accountLabel,
    repo: typeof s.repo === "string" ? s.repo.trim() : DEFAULT_SETTINGS.repo,
    prState: PR_STATES.includes(s.prState) ? s.prState : DEFAULT_SETTINGS.prState,
    prLimit: clamp(s.prLimit, DEFAULT_SETTINGS.prLimit),
    commitLimit: clamp(s.commitLimit, DEFAULT_SETTINGS.commitLimit),
    showStatusBar: typeof s.showStatusBar === "boolean" ? s.showStatusBar : DEFAULT_SETTINGS.showStatusBar
  };
}
var OVERRIDE_KEYS = ["repoPath", "prState", "prLimit", "commitLimit"];
function overridePath(configDir) {
  return `${configDir}/github.json`;
}
function parseOverride(raw) {
  const o = raw !== null && typeof raw === "object" ? raw : {};
  const out = {};
  if (typeof o.repoPath === "string") out.repoPath = o.repoPath;
  if (PR_STATES.includes(o.prState)) out.prState = o.prState;
  if (o.prLimit !== void 0 && Number.isFinite(Number(o.prLimit))) out.prLimit = clamp(o.prLimit, DEFAULT_SETTINGS.prLimit);
  if (o.commitLimit !== void 0 && Number.isFinite(Number(o.commitLimit))) out.commitLimit = clamp(o.commitLimit, DEFAULT_SETTINGS.commitLimit);
  return out;
}
function mergeSettings(saved, vaultFile) {
  return { ...withDefaults(saved), ...parseOverride(vaultFile) };
}
function globalToSave(edited, global, vaultFile) {
  const o = parseOverride(vaultFile);
  const out = { ...edited };
  for (const k of OVERRIDE_KEYS) if (k in o) out[k] = global[k];
  return out;
}
function withOverride(vaultFile, key, value) {
  const base = vaultFile !== null && typeof vaultFile === "object" && !Array.isArray(vaultFile) ? { ...vaultFile } : {};
  if (value === void 0) delete base[key];
  else base[key] = value;
  return base;
}
function isOverridden(vaultFile, key) {
  return key in parseOverride(vaultFile);
}

// src/settings-files.ts
async function readVaultFile(app) {
  const path = overridePath(app.vault.configDir);
  try {
    if (!await app.vault.adapter.exists(path)) return null;
    return JSON.parse(await app.vault.adapter.read(path));
  } catch {
    return null;
  }
}
async function writeVaultFile(app, data) {
  const path = overridePath(app.vault.configDir);
  if (Object.keys(data).length === 0) {
    if (await app.vault.adapter.exists(path)) await app.vault.adapter.remove(path);
    return;
  }
  await app.vault.adapter.write(path, JSON.stringify(data, null, 2));
}

// src/gh.ts
var gh_exports = {};
__export(gh_exports, {
  currentBranch: () => currentBranch,
  currentPull: () => currentPull,
  explain: () => explain,
  getCommit: () => getCommit,
  getPull: () => getPull,
  listCommits: () => listCommits,
  listPulls: () => listPulls,
  remoteRepo: () => remoteRepo,
  repoOf: () => repoOf,
  withBinPaths: () => withBinPaths
});

// src/git.ts
var import_child_process = require("child_process");

// src/parse.ts
var SEP = "";
function toPullSummary(r) {
  return {
    number: Number(r.number),
    title: String(r.untrusted?.title ?? ""),
    state: String(r.state ?? "").toUpperCase(),
    isDraft: Boolean(r.draft),
    author: String(r.author ?? ""),
    updatedAt: String(r.updatedAt ?? ""),
    headRefName: String(r.untrusted?.head ?? ""),
    url: String(r.url ?? "")
  };
}
function toPullDetail(r) {
  const files = r.untrusted?.files ?? [];
  const comments = r.untrusted?.comments ?? [];
  return {
    ...toPullSummary(r),
    body: String(r.untrusted?.body ?? ""),
    baseRefName: String(r.base ?? ""),
    // The API's pull request has no creation time: the last update stands in for it.
    createdAt: String(r.updatedAt ?? ""),
    additions: files.reduce((n, f) => n + Number(f.additions ?? 0), 0),
    deletions: files.reduce((n, f) => n + Number(f.deletions ?? 0), 0),
    changedFiles: files.length,
    reviewDecision: "",
    labels: [],
    comments: comments.map((c) => ({ author: String(c.author ?? ""), createdAt: String(c.createdAt ?? ""), body: String(c.untrusted?.body ?? "") })),
    checks: (r.checks?.checks ?? []).map((c) => ({ name: String(c.untrusted?.name ?? ""), conclusion: String(c.state ?? "") })),
    files: files.map((f) => ({ path: String(f.path ?? ""), status: String(f.status ?? ""), additions: Number(f.additions ?? 0), deletions: Number(f.deletions ?? 0) })),
    diff: String(r.untrusted?.diff ?? ""),
    diffTruncated: Boolean(r.untrusted?.diffTruncated)
  };
}
function repoFromRemote(url) {
  const m = /github\.com[:/]+([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/.exec(url.trim());
  return m ? `${m[1]}/${m[2]}` : null;
}
function parseCommits(text) {
  return text.split("\n").filter((line) => line.length > 0).map((line) => {
    const [sha, short, author, date, ...rest] = line.split(SEP);
    return { sha, short, author, date, subject: rest.join(SEP) };
  });
}
function parseCommitDetail(show, stat) {
  const [sha, short, author, email, date, ...message] = show.split(SEP);
  const [subject, ...body] = message.join(SEP).trim().split("\n");
  return {
    sha,
    short,
    author,
    email,
    date,
    subject: subject ?? "",
    body: body.join("\n").trim(),
    stat: stat.trim()
  };
}

// src/git.ts
function withBinPaths(path) {
  const have = (path ?? "").split(":").filter(Boolean);
  const extra = ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin"].filter((p) => !have.includes(p));
  return [...have, ...extra].join(":");
}
function run(args, cwd) {
  const env = { ...process.env, PATH: withBinPaths(process.env.PATH) };
  return new Promise((resolve, reject) => {
    (0, import_child_process.execFile)("git", args, { cwd, env, maxBuffer: 32 * 1024 * 1024, timeout: 3e4 }, (err, stdout, stderr) => {
      if (!err) return resolve(stdout);
      reject(new Error(explain(cwd, stderr || err.message)));
    });
  });
}
function explain(cwd, raw) {
  const text = raw.trim();
  if (/ENOENT/.test(text)) return '"git" was not found. Install git.';
  if (/not a git repository/i.test(text)) return `${cwd} is not a git repository. Set the repository folder in the GitHub settings.`;
  return text.split("\n").slice(0, 3).join("\n") || "git failed.";
}
function listCommits(c, limit) {
  const format = ["%H", "%h", "%an", "%aI", "%s"].join(SEP);
  return run(["log", `-n${limit}`, `--format=${format}`], c.cwd).then(parseCommits);
}
async function getCommit(c, sha) {
  const format = ["%H", "%h", "%an", "%ae", "%aI", "%B"].join(SEP);
  const [show, stat] = await Promise.all([run(["show", "-s", `--format=${format}`, sha], c.cwd), run(["show", "--stat", "--format=", sha], c.cwd)]);
  return parseCommitDetail(show, stat);
}
async function currentBranch(c) {
  return (await run(["rev-parse", "--abbrev-ref", "HEAD"], c.cwd)).trim();
}
async function remoteRepo(c) {
  const url = (await run(["remote", "get-url", "origin"], c.cwd)).trim();
  const repo = repoFromRemote(url);
  if (!repo) throw new Error(`The origin remote (${url}) is not a GitHub repository. Set the repository in the GitHub settings.`);
  return repo;
}

// src/pulls.ts
function api(app) {
  const git = app.accounts?.git;
  if (!git) throw new Error("Helenite\u2019s GitHub accounts are not available here. Connect a GitHub account in Settings, Accounts.");
  return git;
}
function explainApi(e) {
  const text = e instanceof Error ? e.message : String(e);
  if (/not allowed|not granted|no account|denied/i.test(text)) return new Error(`${text} Turn the GitHub account on for this project (Settings, Accounts) and check the account in the GitHub settings.`);
  return e instanceof Error ? e : new Error(text);
}
async function repoOf(c) {
  return c.repo.trim() || remoteRepo(c);
}
var arg = (c) => c.account.trim() ? { account: c.account.trim() } : {};
async function listPulls(c, state, limit) {
  try {
    const res = await api(c.app).prs({ ...arg(c), repo: await repoOf(c), state: state === "merged" ? "closed" : state, limit: state === "merged" ? 100 : limit });
    const items = res.items.map(toPullSummary);
    return (state === "merged" ? items.filter((p) => p.state === "MERGED") : items).slice(0, limit);
  } catch (e) {
    throw explainApi(e);
  }
}
async function getPull(c, number) {
  try {
    return toPullDetail(await api(c.app).pr({ ...arg(c), repo: await repoOf(c), number }));
  } catch (e) {
    throw explainApi(e);
  }
}
async function currentPull(c) {
  const [branch, pulls] = await Promise.all([currentBranch(c), listPulls(c, "open", 100)]);
  return pulls.find((p) => p.headRefName === branch) ?? null;
}

// src/store.ts
var FRESH_MS = 3e4;
var GithubStore = class {
  constructor(source = gh_exports, now = Date.now) {
    this.source = source;
    this.now = now;
  }
  source;
  now;
  entries = /* @__PURE__ */ new Map();
  listeners = /* @__PURE__ */ new Set();
  /** Calls `fn` whenever cached data changes. Returns the function that stops it. */
  subscribe(fn) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }
  getPulls(c, state, limit, o) {
    return this.load(c, `pulls:${state}:${limit}`, () => this.source.listPulls(c, state, limit), o);
  }
  getCommits(c, limit, o) {
    return this.load(c, `commits:${limit}`, () => this.source.listCommits(c, limit), o);
  }
  getPull(c, number, o) {
    return this.load(c, `pull:${number}`, () => this.source.getPull(c, number), o);
  }
  getCommit(c, sha, o) {
    return this.load(c, `commit:${sha}`, () => this.source.getCommit(c, sha), o);
  }
  /** The pull request of the checked-out branch, or null. */
  currentPull(c, o) {
    return this.load(c, "current-pull", () => this.source.currentPull(c), o);
  }
  currentBranch(c, o) {
    return this.load(c, "branch", () => this.source.currentBranch(c), o);
  }
  /** The cached value, without fetching. */
  peek(c, key) {
    return this.entries.get(this.keyOf(c, key))?.data;
  }
  /** Forgets what is cached for a repository folder (all folders when none is given) and notifies. */
  invalidate(c) {
    for (const k of [...this.entries.keys()]) {
      if (!c || k.startsWith(`${c.cwd}
`)) this.entries.delete(k);
    }
    this.notify();
  }
  keyOf(c, key) {
    return `${c.cwd}
${c.account}|${c.repo}
${key}`;
  }
  load(c, key, fetch, o) {
    const id = this.keyOf(c, key);
    const hit = this.entries.get(id);
    if (hit?.promise) return hit.promise;
    if (hit && !o?.force && this.now() - hit.at < FRESH_MS) return Promise.resolve(hit.data);
    const entry = { data: hit?.data, at: hit?.at ?? 0 };
    const promise = fetch().then(
      (data) => {
        this.entries.set(id, { data, at: this.now() });
        this.notify();
        return data;
      },
      (err) => {
        if (entry.data === void 0) this.entries.delete(id);
        else this.entries.set(id, { data: entry.data, at: entry.at });
        throw err;
      }
    );
    entry.promise = promise;
    this.entries.set(id, entry);
    return promise;
  }
  notify() {
    for (const fn of [...this.listeners]) fn();
  }
};
var store = new GithubStore();

// src/view/github-view.ts
var import_obsidian2 = require("obsidian");
var import_helenite6 = require("helenite");

// src/context.ts
function ghContext(app, s) {
  const adapter = app.vault.adapter;
  return { app, cwd: s.repoPath.trim() || adapter.getBasePath?.() || ".", account: s.accountLabel.trim(), repo: s.repo.trim() };
}
function ago(iso) {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso;
  const mins = Math.round((Date.now() - t) / 6e4);
  if (mins < 60) return `${Math.max(mins, 0)} min ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`;
  if (mins < 60 * 24 * 30) return `${Math.round(mins / 1440)} d ago`;
  return new Date(t).toLocaleDateString();
}
function prTone(state) {
  switch (state.toUpperCase()) {
    case "OPEN":
      return "success";
    case "MERGED":
      return "accent";
    case "CLOSED":
      return "danger";
    default:
      return "default";
  }
}
function checkTone(conclusion) {
  const c = conclusion.toUpperCase();
  if (c === "SUCCESS") return "success";
  if (["FAILURE", "ERROR", "TIMED_OUT", "CANCELLED", "ACTION_REQUIRED"].includes(c)) return "danger";
  if (["PENDING", "QUEUED", "IN_PROGRESS", "NEUTRAL", "SKIPPED", "EXPECTED"].includes(c)) return "warning";
  return "default";
}

// src/nav.ts
var VIEW_GITHUB = "github";
function parseState(raw) {
  const s = raw !== null && typeof raw === "object" ? raw : {};
  if (s.screen === "pull" && typeof s.number === "number" && Number.isInteger(s.number) && s.number > 0) {
    return { screen: "pull", number: s.number };
  }
  if (s.screen === "commit" && typeof s.sha === "string" && s.sha.trim()) return { screen: "commit", sha: s.sha.trim() };
  if (s.screen === "commits") return { screen: "commits" };
  return { screen: "pulls" };
}
function isInSidePanel(app, leaf) {
  return !isMain(app, leaf);
}
function isMain(app, leaf) {
  const { leftSplit, rightSplit } = app.workspace;
  const root = leaf.getRoot();
  return root !== leftSplit && root !== rightSplit;
}
async function openGithub(app, state) {
  const leaf = app.workspace.getLeavesOfType(VIEW_GITHUB).find((l) => isMain(app, l)) ?? app.workspace.getLeaf("tab");
  await leaf.setViewState({ type: VIEW_GITHUB, state: { ...parseState(state) }, active: true });
  app.workspace.revealLeaf(leaf);
  return leaf;
}
async function openInSidebar(app, from) {
  const state = parseState(from ? from.view.getState() : { screen: "pulls" });
  const leaf = app.workspace.getRightLeaf(false);
  if (!leaf) return null;
  await leaf.setViewState({ type: VIEW_GITHUB, state: { ...state }, active: true });
  app.workspace.revealLeaf(leaf);
  if (from) from.detach();
  return leaf;
}

// src/screens/lists.ts
var import_helenite = require("helenite");
function drawPulls(el, pulls, filter, env) {
  if (!pulls.length) return void import_helenite.ui.emptyState(el, `No pull requests (${filter}).`, { variant: "pane" });
  const group = import_helenite.ui.listGroup(el, { title: filter[0].toUpperCase() + filter.slice(1), count: pulls.length });
  for (const pr of pulls) {
    import_helenite.ui.listRow(group.body, {
      title: `#${pr.number} ${pr.title}`,
      // The sub line is for wide panes; narrow keeps one line per row.
      sub: env.compact ? void 0 : `${pr.author} \xB7 ${pr.headRefName}`,
      meta: ago(pr.updatedAt),
      status: { text: pr.isDraft ? "draft" : pr.state.toLowerCase(), tone: pr.isDraft ? "default" : prTone(pr.state) },
      onClick: () => env.go({ screen: "pull", number: pr.number })
    });
  }
}
function drawCommits(el, commits, env) {
  if (!commits.length) return void import_helenite.ui.emptyState(el, "No commits.", { variant: "pane" });
  const group = import_helenite.ui.listGroup(el, { title: "Commits", count: commits.length });
  for (const c of commits) {
    import_helenite.ui.listRow(group.body, {
      title: c.subject,
      sub: env.compact ? void 0 : c.author,
      meta: ago(c.date),
      chips: [c.short],
      onClick: () => env.go({ screen: "commit", sha: c.sha })
    });
  }
}

// src/screens/detail.ts
var import_helenite4 = require("helenite");

// src/screens/detail-body.ts
var import_helenite3 = require("helenite");

// src/screens/files.ts
var import_obsidian = require("obsidian");
var import_helenite2 = require("helenite");

// ../changes/src/lines.ts
var LONGEST = 2e3;
function clean(text) {
  const line = text.endsWith("\r") ? text.slice(0, -1) : text;
  return line.length > LONGEST ? `${line.slice(0, LONGEST)}\u2026 (${(line.length - LONGEST).toLocaleString("en")} more characters)` : line;
}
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

// src/diff-files.ts
var BINARY = /^(Binary files .* differ|GIT binary patch)\r?$/m;
var ESCAPES = { a: 7, b: 8, t: 9, n: 10, v: 11, f: 12, r: 13, '"': 34, "\\": 92 };
function unquote(name) {
  if (name.length < 2 || !name.startsWith('"') || !name.endsWith('"')) return name;
  const bytes = [];
  const encode = new TextEncoder();
  for (const m of name.slice(1, -1).matchAll(/\\([0-7]{3})|\\(.)|([^\\]+)/g)) {
    if (m[1]) bytes.push(parseInt(m[1], 8));
    else if (m[2]) bytes.push(ESCAPES[m[2]] ?? m[2].charCodeAt(0));
    else bytes.push(...encode.encode(m[3]));
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}
function sideName(rest) {
  const name = unquote(rest.replace(/\t.*$/, "").replace(/\r$/, ""));
  return name === "/dev/null" ? null : name.replace(/^[ab]\//, "");
}
function namesOf(section, listed) {
  const at = section.indexOf("\n@@ ");
  const head = at < 0 ? section : section.slice(0, at);
  const line = (start) => new RegExp(`^${start} (.*?)\\r?$`, "m").exec(head)?.[1];
  const renamed = line("rename to") ?? line("copy to");
  if (renamed !== void 0) {
    const from = line("rename from");
    return { path: unquote(renamed), from: from === void 0 ? void 0 : unquote(from) };
  }
  const now = line("\\+\\+\\+");
  const was = line("---");
  const side = (now === void 0 ? null : sideName(now)) ?? (was === void 0 ? null : sideName(was));
  if (side !== null) return { path: side };
  const both = /^diff --git (.*?)\r?(?:\n|$)/.exec(head)?.[1] ?? "";
  const quoted = / ("b\/(?:[^"\\]|\\.)*")$/.exec(both)?.[1];
  if (quoted) return { path: unquote(quoted).slice(2) };
  let path = "";
  for (const p of listed) if (p.length > path.length && both.endsWith(` b/${p}`)) path = p;
  return { path };
}
function cutDiff(diff, files, truncated) {
  const listed = new Set(files.map((f) => f.path));
  const sections = diff.split(/^(?=diff --git )/m).filter((s) => s.startsWith("diff --git "));
  if (truncated) sections.pop();
  const parts = /* @__PURE__ */ new Map();
  for (const section of sections) {
    const { path, from } = namesOf(section, listed);
    if (!listed.has(path)) continue;
    const at = section.indexOf("\n@@ ");
    const binary = BINARY.test(at < 0 ? section : section.slice(0, at));
    parts.set(path, binary ? { is: "binary" } : { is: "text", diff: section, from });
  }
  if (truncated) {
    for (const f of files) if (!parts.has(f.path)) parts.set(f.path, { is: "cut" });
  }
  return parts;
}

// src/screens/files.ts
var LISTED = 100;
var FILES = 50;
var LINES = 200;
var ICON = {
  added: { icon: "file-plus", label: "New" },
  removed: { icon: "file-minus", label: "Deleted" },
  renamed: { icon: "file-symlink", label: "Renamed" },
  copied: { icon: "file-symlink", label: "Copied" }
};
var CHANGED = { icon: "file-pen", label: "Changed" };
function drawFiles(main, pr, env) {
  import_helenite2.ui.sectionHeading(main, { title: "Files", level: 3, extra: `${pr.files.length}` });
  if (!pr.files.length) return void import_helenite2.ui.emptyState(main, "No files changed.", { variant: "inline" });
  const parts = cutDiff(pr.diff, pr.files, pr.diffTruncated);
  const list = main.createDiv({ cls: "github-files" });
  const draw = (from) => {
    const to = Math.max(from + FILES, env.kept.get("files") ?? 0);
    for (const file of pr.files.slice(from, to)) drawFile(list, pr, file, parts.get(file.path), env);
    const left = pr.files.length - to;
    if (left <= 0) return;
    const more = import_helenite2.ui.button(list, {
      text: `Show ${Math.min(FILES, left)} more ${left === 1 ? "file" : "files"}`,
      icon: "chevron-down",
      onClick: () => {
        more.el.remove();
        env.kept.set("files", to + FILES);
        draw(to);
        list.querySelectorAll(".hel-card-head")[to]?.focus({ preventScroll: true });
      }
    });
    more.el.addClass("github-files-more");
  };
  draw(0);
  if (pr.files.length === LISTED) main.createDiv({ cls: "github-note", text: `The first ${LISTED} files are listed.` });
}
function drawFile(list, pr, file, part, env) {
  const counts = `+${file.additions} \u2212${file.deletions}`;
  const closed = part?.is === "binary" ? "Not text" : part?.is === "cut" ? `${counts} \xB7 Too large to show here` : "";
  const key = `file:${file.path}`;
  let drawn = false;
  const card = import_helenite2.ui.disclosure(list, {
    title: file.path,
    compact: true,
    summary: closed || counts,
    open: !closed && env.kept.has(key),
    onToggle: (open) => {
      if (closed) return;
      card.setOpen(open);
      if (!open) return void env.kept.delete(key);
      env.kept.set(key, env.kept.get(key) ?? LINES);
      fill2();
    }
  });
  card.titleEl.setAttr("title", file.path);
  const { icon, label } = ICON[file.status] ?? CHANGED;
  const says = part?.is === "text" && part.from ? `Renamed from ${part.from}` : label;
  const sign = card.lead.createSpan({ attr: { role: "img", "aria-label": says } });
  (0, import_obsidian.setIcon)(sign, icon);
  (0, import_obsidian.setTooltip)(sign, says);
  const fill2 = () => {
    if (drawn) return;
    drawn = true;
    if (part?.is !== "text") return void card.body.createDiv({ cls: "github-note", text: "GitHub sent no lines for this file." });
    if (part.from) card.body.createDiv({ cls: "github-note", text: `Renamed from ${part.from}` });
    const lines = parseDiff(part.diff, 0) ?? [];
    if (lines.some((l) => l.kind !== "gap")) {
      const code = card.body.createDiv({ cls: "github-code" });
      import_helenite2.ui.diff(code, lines, { label: `Changed lines, ${file.path}`, limit: Math.max(LINES, env.kept.get(key) ?? 0) });
      code.addEventListener("click", () => env.kept.has(key) && env.kept.set(key, code.querySelectorAll(".hel-diff-line, .hel-diff-gap").length));
    } else if (!part.from) {
      const empty = file.status === "added" || file.status === "removed";
      card.body.createDiv({ cls: "github-note", text: empty ? "This file is empty." : "No lines changed." });
    }
  };
  if (!closed) return void (env.kept.has(key) && fill2());
  card.el.addClass("is-closed-file");
  for (const a of ["role", "tabindex", "aria-expanded", "aria-controls"]) card.head.removeAttribute(a);
  if (part?.is !== "cut" || !pr.url) return;
  import_helenite2.ui.button(card.head, { icon: "arrow-up-right", label: "Open on GitHub", variant: "icon", onClick: () => void window.open(`${pr.url}/files`) });
}

// src/screens/detail-body.ts
function renderPullBody(side, main, pr, env) {
  const { md } = env;
  import_helenite3.ui.keyValue(side, [
    { key: "Changes", value: `+${pr.additions} \u2212${pr.deletions}` },
    { key: "Files", value: `${pr.changedFiles}` },
    { key: "Updated", value: ago(pr.updatedAt) }
  ]);
  if (pr.checks.length) {
    const group = import_helenite3.ui.listGroup(side, { title: "Checks", count: pr.checks.length });
    for (const c of pr.checks) {
      import_helenite3.ui.listRow(group.body, { title: c.name, status: { text: c.conclusion.toLowerCase() || "pending", tone: checkTone(c.conclusion) } });
    }
  }
  import_helenite3.ui.sectionHeading(main, { title: "Description", level: 3 });
  md(main.createDiv({ cls: "github-md" }), pr.body.trim() || "No description.");
  drawFiles(main, pr, env);
  import_helenite3.ui.sectionHeading(main, { title: "Comments", level: 3, extra: `${pr.comments.length}` });
  if (!pr.comments.length) return void import_helenite3.ui.emptyState(main, "No comments yet.", { variant: "inline" });
  const thread = import_helenite3.ui.thread(main);
  for (const c of pr.comments) {
    const card = import_helenite3.ui.card(thread.entry().el, { title: `${c.author} \xB7 ${ago(c.createdAt)}`, compact: true });
    md(card.body.createDiv({ cls: "github-md" }), c.body.trim());
  }
}
function renderCommitBody(side, main, c, md) {
  import_helenite3.ui.keyValue(side, [
    { key: "Commit", value: c.sha },
    { key: "Author", value: `${c.author}` },
    { key: "Email", value: c.email },
    { key: "Date", value: ago(c.date) }
  ]);
  const lines = c.stat.split("\n").filter((l) => l.trim());
  const files = lines.filter((l) => l.includes("|"));
  if (files.length) {
    const group = import_helenite3.ui.listGroup(side, { title: "Files changed", count: files.length });
    for (const line of files) {
      const [name, change] = line.split("|");
      import_helenite3.ui.listRow(group.body, { title: name.trim(), meta: change.trim() });
    }
  }
  import_helenite3.ui.sectionHeading(main, { title: "Message", level: 3 });
  md(main.createDiv({ cls: "github-md" }), c.body || c.subject);
}

// src/screens/detail.ts
function drawItem(el, item, env) {
  const wrap = el.createDiv({ cls: "github-split-wrap" });
  const split = wrap.createDiv({ cls: "github-split" });
  if (env.compact) {
    split.addClass("is-compact");
    const main2 = split.createDiv({ cls: "github-main" });
    drawHead(main2, item);
    const fold = import_helenite4.ui.disclosure(main2, {
      title: "Facts and checks",
      open: env.kept.has("facts"),
      onToggle: (open) => {
        fold.setOpen(open);
        if (open) env.kept.set("facts", 1);
        else env.kept.delete("facts");
      }
    });
    fill(fold.body, main2.createDiv(), item, env);
    env.scrollArea(main2, "main");
    return;
  }
  const side = split.createDiv({ cls: "github-side" });
  const main = split.createDiv({ cls: "github-main" });
  drawHead(main, item);
  fill(side, main, item, env);
  env.scrollArea(side, "side");
  env.scrollArea(main, "main");
}
function fill(side, main, item, env) {
  if (item.kind === "pull") renderPullBody(side, main, item.data, env);
  else renderCommitBody(side, main, item.data, env.md);
}
function drawHead(el, item) {
  const head = el.createDiv({ cls: "github-head" });
  if (item.kind === "pull") {
    const pr = item.data;
    head.createEl("h2", { cls: "github-title", text: pr.title });
    head.createDiv({ cls: "github-meta", text: `${pr.author} \xB7 updated ${ago(pr.updatedAt)} \xB7 ${pr.headRefName} \u2192 ${pr.baseRefName}` });
  } else {
    const c = item.data;
    head.createEl("h2", { cls: "github-title", text: c.subject });
    head.createDiv({ cls: "github-meta", text: `${c.short} \xB7 ${c.author} \xB7 ${ago(c.date)}` });
  }
}
function itemToolbar(item, compact) {
  if (item.kind === "pull") {
    const pr = item.data;
    return { status: { text: pr.isDraft ? "draft" : pr.state.toLowerCase(), tone: pr.isDraft ? "default" : prTone(pr.state) }, title: compact ? `#${pr.number}` : `#${pr.number} ${pr.title}` };
  }
  return { title: item.data.short };
}

// src/view/toolbar.ts
var import_helenite5 = require("helenite");
function drawToolbar(el, i) {
  const bar = import_helenite5.ui.toolbar(el, { label: "GitHub", sticky: true });
  if (i.tabs) {
    const t = i.tabs;
    import_helenite5.ui.tabs(bar, {
      tabs: [
        { id: "pulls", text: i.compact ? "PRs" : "Pull requests", badge: t.pulls },
        { id: "commits", text: "Commits", badge: t.commits }
      ],
      value: t.active,
      onSelect: (id) => i.go({ screen: id })
    });
  } else if (i.item) {
    const head = bar.createDiv({ cls: "github-toolbar-item" });
    if (i.item.status) import_helenite5.ui.statusText(head, i.item.status.text, i.item.status.tone);
    const title = head.createEl("b", { cls: "github-toolbar-title", text: i.item.title });
    title.setAttr("title", i.item.title);
  }
  bar.createSpan({ cls: "github-toolbar-gap" });
  import_helenite5.ui.button(bar, { icon: "refresh-cw", label: "Refresh", variant: "icon", onClick: () => i.refresh() });
  const url = i.url;
  if (!url) return;
  const open = () => void window.open(url);
  if (i.compact) {
    const items = [{ title: "Open on GitHub", icon: "arrow-up-right", onClick: open }];
    import_helenite5.ui.moreButton(bar, () => items);
  } else {
    import_helenite5.ui.button(bar, { icon: "arrow-up-right", label: "Open on GitHub", variant: "icon", onClick: open });
  }
}

// src/view/helpers.ts
function screenKey(s) {
  return s.screen === "pull" ? `pull:${s.number}` : s.screen === "commit" ? `commit:${s.sha}` : s.screen;
}
function titleOf(s) {
  if (s.screen === "pull") return `PR #${s.number}`;
  if (s.screen === "commit") return `Commit ${(s.sha ?? "").slice(0, 7)}`;
  return s.screen === "commits" ? "GitHub commits" : "GitHub";
}
function repoUrl(data) {
  const url = Array.isArray(data) ? data[0]?.url : data.data.url;
  const m = /^(https?:\/\/[^/]+\/[^/]+\/[^/]+)\/pull\//.exec(url ?? "");
  return m ? m[1] : "";
}

// src/view/github-view.ts
var GithubView = class extends import_obsidian2.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
  }
  plugin;
  state = { screen: "pulls" };
  data = null;
  loading = false;
  error = "";
  seq = 0;
  repo = "";
  compact = false;
  watch = null;
  /** Scroll positions by screen and area, kept across a redraw and across Back. */
  scrolls = /* @__PURE__ */ new Map();
  areas = [];
  /** What was opened, by screen. */
  kept = /* @__PURE__ */ new Map();
  markdown = new import_obsidian2.Component();
  /** Markdown still being drawn: until it is, the screen is shorter than it will be. */
  rendering = [];
  settling = false;
  md = (parent, text) => {
    this.rendering.push(import_obsidian2.MarkdownRenderer.render(this.app, text, parent, "", this.markdown));
  };
  getViewType() {
    return VIEW_GITHUB;
  }
  getDisplayText() {
    return titleOf(this.state);
  }
  getIcon() {
    return "git-pull-request";
  }
  getState() {
    return { ...this.state };
  }
  async setState(state, result) {
    this.state = parseState(state);
    this.data = null;
    this.error = "";
    result.history = true;
    await super.setState(state, result);
    this.draw();
    void this.load(false);
  }
  async onOpen() {
    this.addChild(this.markdown);
    this.contentEl.addClass("github-view");
    this.watch = import_helenite6.ui.watchPane(this.contentEl, () => this.draw());
    this.compact = this.watch.pane.compact;
    this.register(store.subscribe(() => void this.load(false)));
    this.draw();
    void this.load(false);
  }
  onPaneMenu(menu, source) {
    const inSide = isInSidePanel(this.app, this.leaf);
    menu.addItem(
      (i) => i.setTitle(inSide ? "Open in main area" : "Open in right sidebar").setIcon(inSide ? "maximize-2" : "panel-right").onClick(() => {
        if (inSide) void openGithub(this.app, this.state).then(() => this.leaf.detach());
        else void openInSidebar(this.app, this.leaf);
      })
    );
    super.onPaneMenu(menu, source);
  }
  onResize() {
    this.watch?.refresh();
  }
  onClose() {
    this.watch?.stop();
    return Promise.resolve();
  }
  /** Fetches the screen's data. `force` skips the shared cache (the Refresh button). */
  async load(force = true) {
    const s = this.state;
    const seq = ++this.seq;
    this.loading = !this.data || force;
    if (force) this.error = "";
    if (force) this.draw();
    try {
      const ctx = ghContext(this.app, this.plugin.settings);
      const { prState, prLimit, commitLimit } = this.plugin.settings;
      const o = { force };
      let data;
      if (s.screen === "pulls") data = await store.getPulls(ctx, prState, prLimit, o);
      else if (s.screen === "commits") data = await store.getCommits(ctx, commitLimit, o);
      else if (s.screen === "pull") data = { kind: "pull", data: await store.getPull(ctx, s.number, o) };
      else data = { kind: "commit", data: await store.getCommit(ctx, s.sha, o) };
      if (seq !== this.seq) return;
      this.data = data;
      this.error = "";
      this.repo = repoUrl(data) || this.repo;
    } catch (e) {
      if (seq !== this.seq) return;
      this.error = e.message;
    }
    this.loading = false;
    this.draw();
  }
  go(next) {
    void this.leaf.setViewState({ type: VIEW_GITHUB, active: true, state: { ...next } });
  }
  draw() {
    this.compact = this.watch?.pane.compact ?? this.compact;
    if (!this.settling) for (const a of this.areas) this.scrolls.set(a.key, a.el.scrollTop);
    this.areas = [];
    this.rendering = [];
    this.settling = false;
    const el = this.contentEl;
    el.empty();
    const s = this.state;
    const isList = s.screen === "pulls" || s.screen === "commits";
    const data = this.data;
    const item = data && !Array.isArray(data) ? data : null;
    const list = Array.isArray(data) ? data : null;
    drawToolbar(el.createDiv({ cls: "github-bar" }), {
      compact: this.compact,
      tabs: isList ? {
        active: s.screen,
        pulls: s.screen === "pulls" ? list?.length : void 0,
        commits: s.screen === "commits" ? list?.length : void 0
      } : void 0,
      item: item ? itemToolbar(item, this.compact) : void 0,
      url: this.urlFor(item),
      go: (n) => this.go(n),
      refresh: () => void this.load(true)
    });
    const key = screenKey(s);
    let kept = this.kept.get(key);
    if (!kept) this.kept.set(key, kept = /* @__PURE__ */ new Map());
    const env = {
      kept,
      compact: this.compact,
      md: this.md,
      go: (n) => this.go(n),
      retry: () => void this.load(true),
      scrollArea: (area, name) => this.trackScroll(area, `${key}:${name}`)
    };
    const body = el.createDiv({ cls: `github-body${this.compact ? " hel-page is-compact" : ""}` });
    if (isList) body.addClass("is-scroll");
    if (this.error) return void import_helenite6.ui.errorState(body, this.error, env.retry, { variant: "pane" });
    if (!data) {
      if (this.loading) import_helenite6.ui.loadingState(body, "Loading\u2026");
      return;
    }
    if (isList) this.trackScroll(body, `${key}:list`);
    if (item) drawItem(body, item, env);
    else if (s.screen === "pulls") drawPulls(body, data, this.plugin.settings.prState, env);
    else drawCommits(body, data, env);
    this.settle();
  }
  /** Puts the scroll places back once the markdown above them has its height. */
  settle() {
    if (!this.rendering.length) return;
    this.settling = true;
    const areas = this.areas;
    void Promise.allSettled(this.rendering).then(() => {
      if (areas !== this.areas) return;
      this.settling = false;
      for (const a of areas) {
        const saved = this.scrolls.get(a.key);
        if (saved && a.el.scrollTop < saved) a.el.scrollTop = saved;
      }
    });
  }
  trackScroll(el, key) {
    this.areas.push({ el, key });
    const saved = this.scrolls.get(key);
    if (saved) el.scrollTop = saved;
  }
  urlFor(item) {
    const s = this.state;
    if (item?.kind === "pull") return item.data.url;
    if (!this.repo) return void 0;
    if (s.screen === "pulls") return `${this.repo}/pulls`;
    if (s.screen === "commits") return `${this.repo}/commits`;
    if (s.screen === "commit") return `${this.repo}/commit/${s.sha}`;
    return void 0;
  }
};

// src/settings-tab.ts
var import_obsidian3 = require("obsidian");
var import_helenite7 = require("helenite");
var SOURCE_VAULT = "Override for this project.";
var SOURCE_GLOBAL = "Global default.";
var GithubSettingTab = class extends import_obsidian3.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  plugin;
  display() {
    const { containerEl } = this;
    containerEl.empty();
    const p = this.plugin;
    const s = p.settings;
    const sourced = (row, key, desc) => {
      const over = p.isOverridden(key);
      row.setDesc(`${over ? SOURCE_VAULT : SOURCE_GLOBAL}${desc ? " " + desc : ""}`);
      row.settingEl.toggleClass("github-overridden", over);
      row.addExtraButton(
        (b) => b.setIcon(over ? "rotate-ccw" : "pin").setTooltip(over ? "Reset to the global default" : "Override in this project").onClick(async () => {
          await p.writeOverride(key, over ? void 0 : s[key]);
          this.display();
        })
      );
      return row;
    };
    const repo = import_helenite7.ui.settings.section(containerEl, "Repository");
    sourced(
      new import_obsidian3.Setting(repo).setName("Repository folder").addText(
        (t) => t.setPlaceholder("Project folder").setValue(s.repoPath).onChange(async (v) => p.setValue("repoPath", v.trim()))
      ),
      "repoPath",
      "Empty uses this project\u2019s folder."
    );
    new import_obsidian3.Setting(repo).setName("GitHub repository").setDesc("owner/name of the pull requests. Empty uses this folder\u2019s origin remote.").addText(
      (t) => t.setPlaceholder("owner/name").setValue(s.repo).onChange(async (v) => {
        s.repo = v.trim();
        await p.save();
      })
    );
    new import_obsidian3.Setting(repo).setName("GitHub account").setDesc("The account label from Settings, Accounts, turned on for this project. Empty uses the only one available. No token is stored here.").addText(
      (t) => t.setPlaceholder("Personal").setValue(s.accountLabel).onChange(async (v) => {
        s.accountLabel = v.trim();
        await p.save();
      })
    );
    const lists = import_helenite7.ui.settings.section(containerEl, "Lists");
    sourced(
      new import_obsidian3.Setting(lists).setName("Pull requests to show").addDropdown(
        (d) => d.addOptions({ open: "Open", closed: "Closed", merged: "Merged", all: "All" }).setValue(s.prState).onChange(async (v) => p.setValue("prState", v))
      ),
      "prState",
      ""
    );
    sourced(
      new import_obsidian3.Setting(lists).setName("Pull request limit").addText(
        (t) => t.setValue(String(s.prLimit)).onChange(async (v) => p.setValue("prLimit", clamp2(v, s.prLimit)))
      ),
      "prLimit",
      "1 to 100."
    );
    sourced(
      new import_obsidian3.Setting(lists).setName("Commit limit").addText(
        (t) => t.setValue(String(s.commitLimit)).onChange(async (v) => p.setValue("commitLimit", clamp2(v, s.commitLimit)))
      ),
      "commitLimit",
      "1 to 100."
    );
    const status = import_helenite7.ui.settings.section(containerEl, "Status bar");
    new import_obsidian3.Setting(status).setName("Show the branch and its pull request").addToggle(
      (t) => t.setValue(s.showStatusBar).onChange(async (on) => {
        s.showStatusBar = on;
        await p.save();
        p.applyStatusBar();
      })
    );
  }
};
function clamp2(value, fallback) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? Math.min(100, Math.max(1, n)) : fallback;
}

// src/widget/view.ts
var import_obsidian5 = require("obsidian");
var import_helenite9 = require("helenite");

// src/widget/draw.ts
var import_obsidian4 = require("obsidian");
var import_helenite8 = require("helenite");
function activate(el, label, fn) {
  el.setAttr("role", "button");
  el.setAttr("tabindex", "0");
  el.setAttr("aria-label", label);
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    fn();
  });
  el.addEventListener("keydown", (e) => {
    if (e.target !== el || e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopPropagation();
    fn();
  });
}
function pullStatus(el, pr) {
  if (!pr) return void el.createSpan({ cls: "github-widget-muted", text: "No pull request for this branch." });
  import_helenite8.ui.statusText(el, pr.isDraft ? "draft" : pr.state.toLowerCase(), pr.isDraft ? "default" : prTone(pr.state));
  const t = el.createSpan({ cls: "github-widget-strong", text: `PR #${pr.number}` });
  (0, import_obsidian4.setTooltip)(t, pr.title);
}
function summary(body, d) {
  const status = body.createDiv({ cls: "github-widget-status" });
  pullStatus(status, d.pull);
  body.createDiv({ cls: "github-widget-muted", text: `${d.openCount} open pull request${d.openCount === 1 ? "" : "s"}` });
}
function pullRows(parent, pulls, env, max) {
  if (!pulls.length) return void import_helenite8.ui.emptyState(parent, `No pull requests (${env.state}).`, { variant: "pane" });
  for (const pr of pulls.slice(0, max)) {
    const row = import_helenite8.ui.listRow(parent, { title: `#${pr.number} ${pr.title}`, meta: ago(pr.updatedAt) });
    (0, import_obsidian4.setTooltip)(row, pr.title);
    activate(row, `Open pull request #${pr.number}`, () => env.open({ screen: "pull", number: pr.number }));
  }
}
function commitRows(parent, commits, env) {
  if (!commits.length) return void import_helenite8.ui.emptyState(parent, "No commits.", { variant: "pane" });
  for (const c of commits) {
    const row = import_helenite8.ui.listRow(parent, { title: c.subject, meta: ago(c.date), chips: [c.short] });
    (0, import_obsidian4.setTooltip)(row, c.subject);
    activate(row, `Open commit ${c.short}`, () => env.open({ screen: "commit", sha: c.sha }));
  }
}
function drawWidget(parent, d, env) {
  const large = env.size === "large";
  const card = import_helenite8.ui.card(parent, { title: large ? "GitHub" : d.branch });
  const el = card.el;
  el.addClass("github-widget", `is-${env.size}`);
  if (!large) (0, import_obsidian4.setTooltip)(card.titleEl ?? el, d.branch);
  const list = { screen: large && env.tab === "commits" ? "commits" : "pulls" };
  activate(el, large ? "Open the GitHub view" : `Open the GitHub view for ${d.branch}`, () => env.open(list));
  const body = card.body;
  if (env.size === "small") return summary(body, d), el;
  if (env.size === "medium") {
    summary(body, d);
    pullRows(body.createDiv({ cls: "github-widget-rows" }), d.pulls, env, 2);
    return el;
  }
  const tabs = import_helenite8.ui.tabs(body, {
    tabs: [
      { id: "pulls", text: "PRs", badge: d.openCount },
      { id: "commits", text: "Commits" }
    ],
    value: env.tab,
    onSelect: (id) => env.setTab(id)
  });
  tabs.el.addEventListener("click", (e) => e.stopPropagation());
  tabs.el.addEventListener("keydown", (e) => e.stopPropagation());
  const rows = body.createDiv({ cls: "github-widget-rows is-scroll" });
  if (env.tab === "commits") commitRows(rows, d.commits, env);
  else pullRows(rows, d.pulls, env, 100);
  return el;
}

// src/widget/load.ts
async function loadWidget(app, s, size, state, tab, force = false) {
  const ctx = ghContext(app, s);
  const o = { force };
  const branch = await store.currentBranch(ctx, o);
  const [pull, open, pulls, commits] = await Promise.all([
    store.currentPull(ctx, o).catch(() => null),
    store.getPulls(ctx, "open", s.prLimit, o),
    size === "small" || state === "open" ? Promise.resolve(null) : store.getPulls(ctx, state, s.prLimit, o),
    size === "large" && tab === "commits" ? store.getCommits(ctx, s.commitLimit, o) : Promise.resolve([])
  ]);
  return { branch, pull, openCount: open.length, pulls: pulls ?? open, commits };
}

// src/widget/size.ts
var SIZES = ["small", "medium", "large"];
var MEDIUM_MIN = 280;
var LARGE_MIN = 420;
function pickSize(height) {
  if (height >= LARGE_MIN) return "large";
  if (height >= MEDIUM_MIN) return "medium";
  return "small";
}
var STATES = ["open", "closed", "merged", "all"];
function parseBlock(source, fallbackState = "open") {
  const out = { size: "medium", state: fallbackState, errors: [] };
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = /^([A-Za-z]+)\s*:\s*(.*)$/.exec(line);
    if (!m) {
      out.errors.push(`Not a "name: value" line: ${line}`);
      continue;
    }
    const key = m[1].toLowerCase();
    const value = m[2].trim().toLowerCase();
    if (key === "size") {
      if (SIZES.includes(value)) out.size = value;
      else out.errors.push(`size must be small, medium or large, not "${m[2].trim()}".`);
    } else if (key === "state") {
      if (STATES.includes(value)) out.state = value;
      else out.errors.push(`state must be open, closed, merged or all, not "${m[2].trim()}".`);
    } else {
      out.errors.push(`Unknown option "${m[1]}". Use size or state.`);
    }
  }
  return out;
}

// src/widget/view.ts
var VIEW_WIDGET = "github-widget";
var GithubWidgetView = class extends import_obsidian5.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
  }
  plugin;
  tab = "pulls";
  size = "small";
  seq = 0;
  error = "";
  observer = null;
  getViewType() {
    return VIEW_WIDGET;
  }
  getDisplayText() {
    return "GitHub";
  }
  getIcon() {
    return "git-pull-request";
  }
  getState() {
    return { tab: this.tab };
  }
  /** The tab is saved with the layout but is not a screen: it never adds a Back step. */
  async setState(state, result) {
    const t = state?.tab;
    this.tab = t === "commits" ? "commits" : "pulls";
    await super.setState(state, result);
    void this.render();
  }
  async onOpen() {
    this.contentEl.addClass("github-widget-pane");
    this.observer = new ResizeObserver(() => {
      const size = pickSize(this.contentEl.clientHeight);
      if (size !== this.size) void this.render();
    });
    this.observer.observe(this.contentEl);
    this.register(store.subscribe(() => void this.render()));
    await this.render();
  }
  onClose() {
    this.observer?.disconnect();
    return Promise.resolve();
  }
  async render(force = false) {
    const seq = ++this.seq;
    this.size = pickSize(this.contentEl.clientHeight);
    const { settings } = this.plugin;
    const size = this.size;
    try {
      const data = await loadWidget(this.app, settings, size, settings.prState, this.tab, force);
      if (seq !== this.seq) return;
      this.error = "";
      this.contentEl.empty();
      drawWidget(this.contentEl, data, {
        size,
        tab: this.tab,
        state: settings.prState,
        open: (s) => void openGithub(this.app, s),
        setTab: (tab) => {
          this.tab = tab;
          void this.render();
        }
      });
    } catch (e) {
      if (seq !== this.seq) return;
      this.error = e.message;
      this.contentEl.empty();
      import_helenite9.ui.errorState(this.contentEl, this.error, () => void this.render(true), { variant: "pane" });
    }
  }
};

// src/widget/block.ts
var import_obsidian6 = require("obsidian");
var import_helenite10 = require("helenite");
function renderBlock(plugin, source, el, ctx) {
  const opts = parseBlock(source, plugin.settings.prState);
  el.addClass("github-widget-block");
  if (opts.errors.length) {
    for (const text of opts.errors) import_helenite10.ui.callout(el, { tone: "warning", text });
    return;
  }
  let tab = "pulls";
  let seq = 0;
  const host = el.createDiv();
  const draw = async (force = false) => {
    const my = ++seq;
    try {
      const data = await loadWidget(plugin.app, plugin.settings, opts.size, opts.state, tab, force);
      if (my !== seq) return;
      host.empty();
      drawWidget(host, data, {
        size: opts.size,
        tab,
        state: opts.state,
        open: (s) => void openGithub(plugin.app, s),
        setTab: (t) => {
          tab = t;
          void draw();
        }
      });
    } catch (e) {
      if (my !== seq) return;
      host.empty();
      import_helenite10.ui.errorState(host, e.message, () => void draw(true), { variant: "pane" });
    }
  };
  void draw();
  const child = new import_obsidian6.MarkdownRenderChild(el);
  child.register(store.subscribe(() => void draw()));
  ctx.addChild(child);
}

// src/main.ts
var GithubPlugin = class extends import_obsidian7.Plugin {
  saved = null;
  vaultFile = null;
  statusEl = null;
  timer = null;
  async onload() {
    await this.loadSettings();
    this.registerView(VIEW_GITHUB, (leaf) => new GithubView(leaf, this));
    this.registerView(VIEW_WIDGET, (leaf) => new GithubWidgetView(leaf, this));
    this.registerMarkdownCodeBlockProcessor("github-widget", (source, el, ctx) => renderBlock(this, source, el, ctx));
    this.addCommand({ id: "add-widget", name: "Add the GitHub widget to the side panel", callback: () => void this.addWidget() });
    this.addRibbonIcon("git-pull-request", "GitHub", () => void openGithub(this.app, { screen: "pulls" }));
    this.addCommand({ id: "open", name: "Open the GitHub view", callback: () => void openGithub(this.app, { screen: "pulls" }) });
    this.addCommand({ id: "open-sidebar", name: "Open in right sidebar", callback: () => void openInSidebar(this.app) });
    this.addCommand({ id: "refresh", name: "Refresh the GitHub view", callback: () => void this.refresh() });
    this.addSettingTab(new GithubSettingTab(this.app, this));
    this.statusEl = this.addStatusBarItem();
    this.statusEl.addClass("github-status");
    this.statusEl.addEventListener("click", () => void this.openCurrentPull());
    this.registerInterval(window.setInterval(() => this.applyStatusBar(), 5 * 6e4));
    this.app.workspace.onLayoutReady(() => this.applyStatusBar());
  }
  onunload() {
    this.statusEl?.remove();
  }
  /** Reads data.json and the vault file again. */
  async loadSettings() {
    this.saved = await this.loadData();
    this.vaultFile = await readVaultFile(this.app);
    this.settings = mergeSettings(this.saved, this.vaultFile);
  }
  /** Saves to data.json; a setting this vault overrides keeps its global value there. */
  async save() {
    const next = globalToSave(this.settings, withDefaults(this.saved), this.vaultFile);
    this.saved = next;
    await this.saveData(next);
  }
  /** The saved global defaults (what the settings fall back to without a vault override). */
  globalSettings() {
    return withDefaults(this.saved);
  }
  /** Whether this vault's `github.json` overrides `key`. */
  isOverridden(key) {
    return isOverridden(this.vaultFile, key);
  }
  /** Sets one overridable setting where it lives now: in the vault file when overridden, else in the global defaults. */
  async setValue(key, value) {
    this.settings[key] = value;
    if (this.isOverridden(key)) await this.writeOverride(key, value);
    else await this.save();
  }
  /** Overrides `key` in this vault with `value`, or with `undefined` removes the override (back to the global default). */
  async writeOverride(key, value) {
    this.vaultFile = withOverride(this.vaultFile, key, value);
    await writeVaultFile(this.app, this.vaultFile);
    this.settings = mergeSettings(this.saved, this.vaultFile);
    store.invalidate();
  }
  /** Shows the widget in the right side panel, reusing one that is already there. */
  async addWidget() {
    const existing = this.app.workspace.getLeavesOfType(VIEW_WIDGET)[0];
    const leaf = existing ?? this.app.workspace.getRightLeaf(false);
    if (!leaf) return;
    await leaf.setViewState({ type: VIEW_WIDGET, active: true });
    await this.app.workspace.revealLeaf(leaf);
  }
  /** Reloads every open GitHub view. */
  async refresh() {
    await this.loadSettings();
    store.invalidate();
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_GITHUB)) await leaf.view.load();
  }
  async openPullByNumber() {
    const raw = await import_helenite11.ui.prompt(this.app, { title: "Open a pull request", label: "Pull request number", placeholder: "42", action: "Open" });
    const number = Number.parseInt(String(raw ?? "").replace(/^#/, ""), 10);
    if (Number.isFinite(number)) await openGithub(this.app, { screen: "pull", number });
  }
  async openCurrentPull() {
    try {
      const pr = await store.currentPull(ghContext(this.app, this.settings), { force: true });
      if (!pr) return void import_helenite11.ui.notice("This branch has no pull request.");
      await openGithub(this.app, { screen: "pull", number: pr.number });
    } catch (e) {
      import_helenite11.ui.notice(e.message, { kind: "error" });
    }
  }
  /** Shows the branch, and its pull request when there is one, in the status bar. */
  async applyStatusBar() {
    const el = this.statusEl;
    if (!el) return;
    if (!this.settings.showStatusBar) {
      el.hide();
      return;
    }
    el.show();
    try {
      const ctx = ghContext(this.app, this.settings);
      const branch = await store.currentBranch(ctx);
      const pr = await store.currentPull(ctx).catch(() => null);
      el.setText(pr ? `${branch} \xB7 PR #${pr.number}` : branch);
      el.title = "Open the pull request of this branch";
    } catch {
      el.setText("GitHub");
      el.title = "Not a git repository. Check the GitHub settings.";
    }
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL3NldHRpbmdzLnRzIiwgIi4uL3NyYy9zZXR0aW5ncy1maWxlcy50cyIsICIuLi9zcmMvZ2gudHMiLCAiLi4vc3JjL2dpdC50cyIsICIuLi9zcmMvcGFyc2UudHMiLCAiLi4vc3JjL3B1bGxzLnRzIiwgIi4uL3NyYy9zdG9yZS50cyIsICIuLi9zcmMvdmlldy9naXRodWItdmlldy50cyIsICIuLi9zcmMvY29udGV4dC50cyIsICIuLi9zcmMvbmF2LnRzIiwgIi4uL3NyYy9zY3JlZW5zL2xpc3RzLnRzIiwgIi4uL3NyYy9zY3JlZW5zL2RldGFpbC50cyIsICIuLi9zcmMvc2NyZWVucy9kZXRhaWwtYm9keS50cyIsICIuLi9zcmMvc2NyZWVucy9maWxlcy50cyIsICIuLi8uLi9jaGFuZ2VzL3NyYy9saW5lcy50cyIsICIuLi9zcmMvZGlmZi1maWxlcy50cyIsICIuLi9zcmMvdmlldy90b29sYmFyLnRzIiwgIi4uL3NyYy92aWV3L2hlbHBlcnMudHMiLCAiLi4vc3JjL3NldHRpbmdzLXRhYi50cyIsICIuLi9zcmMvd2lkZ2V0L3ZpZXcudHMiLCAiLi4vc3JjL3dpZGdldC9kcmF3LnRzIiwgIi4uL3NyYy93aWRnZXQvbG9hZC50cyIsICIuLi9zcmMvd2lkZ2V0L3NpemUudHMiLCAiLi4vc3JjL3dpZGdldC9ibG9jay50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gZ2l0aHViOiBhIG1vcmUgaW50ZWdyYXRlZCBHaXRIdWIgdmlldyBmb3IgSGVsZW5pdGUuIFN0YXJ0IHdpdGggUkVBRE1FLm1kLlxuaW1wb3J0IHsgUGx1Z2luLCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGdsb2JhbFRvU2F2ZSwgaXNPdmVycmlkZGVuLCBtZXJnZVNldHRpbmdzLCB3aXRoRGVmYXVsdHMsIHdpdGhPdmVycmlkZSwgdHlwZSBTZXR0aW5ncywgdHlwZSBWYXVsdE92ZXJyaWRlIH0gZnJvbSAnLi9zZXR0aW5ncyc7XG5pbXBvcnQgeyByZWFkVmF1bHRGaWxlLCB3cml0ZVZhdWx0RmlsZSB9IGZyb20gJy4vc2V0dGluZ3MtZmlsZXMnO1xuaW1wb3J0IHsgc3RvcmUgfSBmcm9tICcuL3N0b3JlJztcbmltcG9ydCB7IEdpdGh1YlZpZXcgfSBmcm9tICcuL3ZpZXcvZ2l0aHViLXZpZXcnO1xuaW1wb3J0IHsgVklFV19HSVRIVUIsIG9wZW5HaXRodWIsIG9wZW5JblNpZGViYXIgfSBmcm9tICcuL25hdic7XG5pbXBvcnQgeyBHaXRodWJTZXR0aW5nVGFiIH0gZnJvbSAnLi9zZXR0aW5ncy10YWInO1xuaW1wb3J0IHsgZ2hDb250ZXh0IH0gZnJvbSAnLi9jb250ZXh0JztcbmltcG9ydCB7IEdpdGh1YldpZGdldFZpZXcsIFZJRVdfV0lER0VUIH0gZnJvbSAnLi93aWRnZXQvdmlldyc7XG5pbXBvcnQgeyByZW5kZXJCbG9jayB9IGZyb20gJy4vd2lkZ2V0L2Jsb2NrJztcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgR2l0aHViUGx1Z2luIGV4dGVuZHMgUGx1Z2luIHtcbiAgLyoqIFRoZSBzZXR0aW5ncyBpbiB1c2U6IGdsb2JhbCBkZWZhdWx0cyB3aXRoIHRoaXMgdmF1bHQncyBgZ2l0aHViLmpzb25gIG9uIHRvcC4gKi9cbiAgZGVjbGFyZSBzZXR0aW5nczogU2V0dGluZ3M7XG4gIHByaXZhdGUgc2F2ZWQ6IHVua25vd24gPSBudWxsO1xuICBwcml2YXRlIHZhdWx0RmlsZTogdW5rbm93biA9IG51bGw7XG4gIHByaXZhdGUgc3RhdHVzRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgdGltZXI6IG51bWJlciB8IG51bGwgPSBudWxsO1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCB0aGlzLmxvYWRTZXR0aW5ncygpO1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfR0lUSFVCLCAobGVhZjogV29ya3NwYWNlTGVhZikgPT4gbmV3IEdpdGh1YlZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfV0lER0VULCAobGVhZjogV29ya3NwYWNlTGVhZikgPT4gbmV3IEdpdGh1YldpZGdldFZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMucmVnaXN0ZXJNYXJrZG93bkNvZGVCbG9ja1Byb2Nlc3NvcignZ2l0aHViLXdpZGdldCcsIChzb3VyY2UsIGVsLCBjdHgpID0+IHJlbmRlckJsb2NrKHRoaXMsIHNvdXJjZSwgZWwsIGN0eCkpO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnYWRkLXdpZGdldCcsIG5hbWU6ICdBZGQgdGhlIEdpdEh1YiB3aWRnZXQgdG8gdGhlIHNpZGUgcGFuZWwnLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLmFkZFdpZGdldCgpIH0pO1xuICAgIC8vIFRoZSByaWJib24gb3BlbnMgdGhlIGZ1bGwgdmlldzsgaW4gYSBzaWRlIHBhbmVsIHRoZSBzYW1lIHZpZXcganVzdCBkcmF3cyBjb21wYWN0LlxuICAgIHRoaXMuYWRkUmliYm9uSWNvbignZ2l0LXB1bGwtcmVxdWVzdCcsICdHaXRIdWInLCAoKSA9PiB2b2lkIG9wZW5HaXRodWIodGhpcy5hcHAsIHsgc2NyZWVuOiAncHVsbHMnIH0pKTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4nLCBuYW1lOiAnT3BlbiB0aGUgR2l0SHViIHZpZXcnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBvcGVuR2l0aHViKHRoaXMuYXBwLCB7IHNjcmVlbjogJ3B1bGxzJyB9KSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4tc2lkZWJhcicsIG5hbWU6ICdPcGVuIGluIHJpZ2h0IHNpZGViYXInLCBjYWxsYmFjazogKCkgPT4gdm9pZCBvcGVuSW5TaWRlYmFyKHRoaXMuYXBwKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3JlZnJlc2gnLCBuYW1lOiAnUmVmcmVzaCB0aGUgR2l0SHViIHZpZXcnLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLnJlZnJlc2goKSB9KTtcbiAgICB0aGlzLmFkZFNldHRpbmdUYWIobmV3IEdpdGh1YlNldHRpbmdUYWIodGhpcy5hcHAsIHRoaXMpKTtcbiAgICB0aGlzLnN0YXR1c0VsID0gdGhpcy5hZGRTdGF0dXNCYXJJdGVtKCk7XG4gICAgdGhpcy5zdGF0dXNFbC5hZGRDbGFzcygnZ2l0aHViLXN0YXR1cycpO1xuICAgIHRoaXMuc3RhdHVzRWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB2b2lkIHRoaXMub3BlbkN1cnJlbnRQdWxsKCkpO1xuICAgIHRoaXMucmVnaXN0ZXJJbnRlcnZhbCh3aW5kb3cuc2V0SW50ZXJ2YWwoKCkgPT4gdGhpcy5hcHBseVN0YXR1c0JhcigpLCA1ICogNjBfMDAwKSk7XG4gICAgdGhpcy5hcHAud29ya3NwYWNlLm9uTGF5b3V0UmVhZHkoKCkgPT4gdGhpcy5hcHBseVN0YXR1c0JhcigpKTtcbiAgfVxuXG4gIG9udW5sb2FkKCk6IHZvaWQge1xuICAgIHRoaXMuc3RhdHVzRWw/LnJlbW92ZSgpO1xuICB9XG5cbiAgLyoqIFJlYWRzIGRhdGEuanNvbiBhbmQgdGhlIHZhdWx0IGZpbGUgYWdhaW4uICovXG4gIGFzeW5jIGxvYWRTZXR0aW5ncygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnNhdmVkID0gYXdhaXQgdGhpcy5sb2FkRGF0YSgpO1xuICAgIHRoaXMudmF1bHRGaWxlID0gYXdhaXQgcmVhZFZhdWx0RmlsZSh0aGlzLmFwcCk7XG4gICAgdGhpcy5zZXR0aW5ncyA9IG1lcmdlU2V0dGluZ3ModGhpcy5zYXZlZCwgdGhpcy52YXVsdEZpbGUpO1xuICB9XG5cbiAgLyoqIFNhdmVzIHRvIGRhdGEuanNvbjsgYSBzZXR0aW5nIHRoaXMgdmF1bHQgb3ZlcnJpZGVzIGtlZXBzIGl0cyBnbG9iYWwgdmFsdWUgdGhlcmUuICovXG4gIGFzeW5jIHNhdmUoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgbmV4dCA9IGdsb2JhbFRvU2F2ZSh0aGlzLnNldHRpbmdzLCB3aXRoRGVmYXVsdHModGhpcy5zYXZlZCksIHRoaXMudmF1bHRGaWxlKTtcbiAgICB0aGlzLnNhdmVkID0gbmV4dDtcbiAgICBhd2FpdCB0aGlzLnNhdmVEYXRhKG5leHQpO1xuICB9XG5cbiAgLyoqIFRoZSBzYXZlZCBnbG9iYWwgZGVmYXVsdHMgKHdoYXQgdGhlIHNldHRpbmdzIGZhbGwgYmFjayB0byB3aXRob3V0IGEgdmF1bHQgb3ZlcnJpZGUpLiAqL1xuICBnbG9iYWxTZXR0aW5ncygpOiBTZXR0aW5ncyB7XG4gICAgcmV0dXJuIHdpdGhEZWZhdWx0cyh0aGlzLnNhdmVkKTtcbiAgfVxuXG4gIC8qKiBXaGV0aGVyIHRoaXMgdmF1bHQncyBgZ2l0aHViLmpzb25gIG92ZXJyaWRlcyBga2V5YC4gKi9cbiAgaXNPdmVycmlkZGVuKGtleToga2V5b2YgVmF1bHRPdmVycmlkZSk6IGJvb2xlYW4ge1xuICAgIHJldHVybiBpc092ZXJyaWRkZW4odGhpcy52YXVsdEZpbGUsIGtleSk7XG4gIH1cblxuICAvKiogU2V0cyBvbmUgb3ZlcnJpZGFibGUgc2V0dGluZyB3aGVyZSBpdCBsaXZlcyBub3c6IGluIHRoZSB2YXVsdCBmaWxlIHdoZW4gb3ZlcnJpZGRlbiwgZWxzZSBpbiB0aGUgZ2xvYmFsIGRlZmF1bHRzLiAqL1xuICBhc3luYyBzZXRWYWx1ZTxLIGV4dGVuZHMga2V5b2YgVmF1bHRPdmVycmlkZT4oa2V5OiBLLCB2YWx1ZTogU2V0dGluZ3NbS10pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnNldHRpbmdzW2tleV0gPSB2YWx1ZTtcbiAgICBpZiAodGhpcy5pc092ZXJyaWRkZW4oa2V5KSkgYXdhaXQgdGhpcy53cml0ZU92ZXJyaWRlKGtleSwgdmFsdWUpO1xuICAgIGVsc2UgYXdhaXQgdGhpcy5zYXZlKCk7XG4gIH1cblxuICAvKiogT3ZlcnJpZGVzIGBrZXlgIGluIHRoaXMgdmF1bHQgd2l0aCBgdmFsdWVgLCBvciB3aXRoIGB1bmRlZmluZWRgIHJlbW92ZXMgdGhlIG92ZXJyaWRlIChiYWNrIHRvIHRoZSBnbG9iYWwgZGVmYXVsdCkuICovXG4gIGFzeW5jIHdyaXRlT3ZlcnJpZGU8SyBleHRlbmRzIGtleW9mIFZhdWx0T3ZlcnJpZGU+KGtleTogSywgdmFsdWU6IFNldHRpbmdzW0tdIHwgdW5kZWZpbmVkKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy52YXVsdEZpbGUgPSB3aXRoT3ZlcnJpZGUodGhpcy52YXVsdEZpbGUsIGtleSwgdmFsdWUpO1xuICAgIGF3YWl0IHdyaXRlVmF1bHRGaWxlKHRoaXMuYXBwLCB0aGlzLnZhdWx0RmlsZSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPik7XG4gICAgdGhpcy5zZXR0aW5ncyA9IG1lcmdlU2V0dGluZ3ModGhpcy5zYXZlZCwgdGhpcy52YXVsdEZpbGUpO1xuICAgIHN0b3JlLmludmFsaWRhdGUoKTtcbiAgfVxuXG4gIC8qKiBTaG93cyB0aGUgd2lkZ2V0IGluIHRoZSByaWdodCBzaWRlIHBhbmVsLCByZXVzaW5nIG9uZSB0aGF0IGlzIGFscmVhZHkgdGhlcmUuICovXG4gIGFzeW5jIGFkZFdpZGdldCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBleGlzdGluZyA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19XSURHRVQpWzBdO1xuICAgIGNvbnN0IGxlYWYgPSBleGlzdGluZyA/PyB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0UmlnaHRMZWFmKGZhbHNlKTtcbiAgICBpZiAoIWxlYWYpIHJldHVybjtcbiAgICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfV0lER0VULCBhY3RpdmU6IHRydWUgfSk7XG4gICAgYXdhaXQgdGhpcy5hcHAud29ya3NwYWNlLnJldmVhbExlYWYobGVhZik7XG4gIH1cblxuICAvKiogUmVsb2FkcyBldmVyeSBvcGVuIEdpdEh1YiB2aWV3LiAqL1xuICBhc3luYyByZWZyZXNoKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMubG9hZFNldHRpbmdzKCk7XG4gICAgc3RvcmUuaW52YWxpZGF0ZSgpO1xuICAgIGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfR0lUSFVCKSkgYXdhaXQgKGxlYWYudmlldyBhcyBHaXRodWJWaWV3KS5sb2FkKCk7XG4gIH1cblxuICBhc3luYyBvcGVuUHVsbEJ5TnVtYmVyKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHJhdyA9IGF3YWl0IHVpLnByb21wdCh0aGlzLmFwcCwgeyB0aXRsZTogJ09wZW4gYSBwdWxsIHJlcXVlc3QnLCBsYWJlbDogJ1B1bGwgcmVxdWVzdCBudW1iZXInLCBwbGFjZWhvbGRlcjogJzQyJywgYWN0aW9uOiAnT3BlbicgfSk7XG4gICAgY29uc3QgbnVtYmVyID0gTnVtYmVyLnBhcnNlSW50KFN0cmluZyhyYXcgPz8gJycpLnJlcGxhY2UoL14jLywgJycpLCAxMCk7XG4gICAgaWYgKE51bWJlci5pc0Zpbml0ZShudW1iZXIpKSBhd2FpdCBvcGVuR2l0aHViKHRoaXMuYXBwLCB7IHNjcmVlbjogJ3B1bGwnLCBudW1iZXIgfSk7XG4gIH1cblxuICBhc3luYyBvcGVuQ3VycmVudFB1bGwoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHByID0gYXdhaXQgc3RvcmUuY3VycmVudFB1bGwoZ2hDb250ZXh0KHRoaXMuYXBwLCB0aGlzLnNldHRpbmdzKSwgeyBmb3JjZTogdHJ1ZSB9KTtcbiAgICAgIGlmICghcHIpIHJldHVybiB2b2lkIHVpLm5vdGljZSgnVGhpcyBicmFuY2ggaGFzIG5vIHB1bGwgcmVxdWVzdC4nKTtcbiAgICAgIGF3YWl0IG9wZW5HaXRodWIodGhpcy5hcHAsIHsgc2NyZWVuOiAncHVsbCcsIG51bWJlcjogcHIubnVtYmVyIH0pO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIHVpLm5vdGljZSgoZSBhcyBFcnJvcikubWVzc2FnZSwgeyBraW5kOiAnZXJyb3InIH0pO1xuICAgIH1cbiAgfVxuXG4gIC8qKiBTaG93cyB0aGUgYnJhbmNoLCBhbmQgaXRzIHB1bGwgcmVxdWVzdCB3aGVuIHRoZXJlIGlzIG9uZSwgaW4gdGhlIHN0YXR1cyBiYXIuICovXG4gIGFzeW5jIGFwcGx5U3RhdHVzQmFyKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGVsID0gdGhpcy5zdGF0dXNFbDtcbiAgICBpZiAoIWVsKSByZXR1cm47XG4gICAgaWYgKCF0aGlzLnNldHRpbmdzLnNob3dTdGF0dXNCYXIpIHtcbiAgICAgIGVsLmhpZGUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgZWwuc2hvdygpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBjdHggPSBnaENvbnRleHQodGhpcy5hcHAsIHRoaXMuc2V0dGluZ3MpO1xuICAgICAgY29uc3QgYnJhbmNoID0gYXdhaXQgc3RvcmUuY3VycmVudEJyYW5jaChjdHgpO1xuICAgICAgY29uc3QgcHIgPSBhd2FpdCBzdG9yZS5jdXJyZW50UHVsbChjdHgpLmNhdGNoKCgpID0+IG51bGwpO1xuICAgICAgZWwuc2V0VGV4dChwciA/IGAke2JyYW5jaH0gXHUwMEI3IFBSICMke3ByLm51bWJlcn1gIDogYnJhbmNoKTtcbiAgICAgIGVsLnRpdGxlID0gJ09wZW4gdGhlIHB1bGwgcmVxdWVzdCBvZiB0aGlzIGJyYW5jaCc7XG4gICAgfSBjYXRjaCB7XG4gICAgICBlbC5zZXRUZXh0KCdHaXRIdWInKTtcbiAgICAgIGVsLnRpdGxlID0gJ05vdCBhIGdpdCByZXBvc2l0b3J5LiBDaGVjayB0aGUgR2l0SHViIHNldHRpbmdzLic7XG4gICAgfVxuICB9XG59XG4iLCAiLy8gVGhlIHBsdWdpbidzIHNhdmVkIGRhdGEgKGRhdGEuanNvbikgYW5kIGl0cyBkZWZhdWx0cy4gUGxhaW4gVHlwZVNjcmlwdDogdGVzdC9zZXR0aW5ncy50ZXN0LnRzIHJ1bnMgaXQgdW5kZXIgTm9kZS5cbmltcG9ydCB0eXBlIHsgUHJTdGF0ZSB9IGZyb20gJy4vcGFyc2UnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFNldHRpbmdzIHtcbiAgLyoqIFRoZSBnaXQgcmVwb3NpdG9yeSdzIGZvbGRlci4gRW1wdHkgbWVhbnMgdGhpcyB2YXVsdCdzIGZvbGRlci4gKi9cbiAgcmVwb1BhdGg6IHN0cmluZztcbiAgLyoqIFRoZSBHaXRIdWIgYWNjb3VudCB0byB1c2UsIGFzIGxhYmVsbGVkIGluIFNldHRpbmdzLCBBY2NvdW50cy4gRW1wdHkgdXNlcyB0aGUgb25seSBvbmUgdGhpcyB2YXVsdCBtYXkgdXNlLiAqL1xuICBhY2NvdW50TGFiZWw6IHN0cmluZztcbiAgLyoqIGBvd25lci9yZXBvYCBvZiB0aGUgcHVsbCByZXF1ZXN0cy4gRW1wdHkgcmVhZHMgaXQgZnJvbSB0aGUgcmVwb3NpdG9yeSdzIG9yaWdpbiByZW1vdGUuICovXG4gIHJlcG86IHN0cmluZztcbiAgcHJTdGF0ZTogUHJTdGF0ZTtcbiAgcHJMaW1pdDogbnVtYmVyO1xuICBjb21taXRMaW1pdDogbnVtYmVyO1xuICBzaG93U3RhdHVzQmFyOiBib29sZWFuO1xufVxuXG5leHBvcnQgY29uc3QgREVGQVVMVF9TRVRUSU5HUzogU2V0dGluZ3MgPSB7XG4gIHJlcG9QYXRoOiAnJyxcbiAgYWNjb3VudExhYmVsOiAnJyxcbiAgcmVwbzogJycsXG4gIHByU3RhdGU6ICdvcGVuJyxcbiAgcHJMaW1pdDogMzAsXG4gIGNvbW1pdExpbWl0OiAzMCxcbiAgc2hvd1N0YXR1c0JhcjogdHJ1ZSxcbn07XG5cbmNvbnN0IFBSX1NUQVRFUzogUHJTdGF0ZVtdID0gWydvcGVuJywgJ2Nsb3NlZCcsICdtZXJnZWQnLCAnYWxsJ107XG5cbmZ1bmN0aW9uIGNsYW1wKHZhbHVlOiB1bmtub3duLCBmYWxsYmFjazogbnVtYmVyKTogbnVtYmVyIHtcbiAgY29uc3QgbiA9IHR5cGVvZiB2YWx1ZSA9PT0gJ251bWJlcicgPyB2YWx1ZSA6IE51bWJlci5wYXJzZUludChTdHJpbmcodmFsdWUpLCAxMCk7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUobikgPyBNYXRoLm1pbigxMDAsIE1hdGgubWF4KDEsIE1hdGgucm91bmQobikpKSA6IGZhbGxiYWNrO1xufVxuXG4vKiogV2hhdCBgbG9hZERhdGEoKWAgcmV0dXJuZWQgKG51bGwgb24gdGhlIGZpcnN0IHJ1biksIHdpdGggZXZlcnkgbWlzc2luZyBvciBiYWQgc2V0dGluZyBmaWxsZWQgaW4gZnJvbSB0aGUgZGVmYXVsdHMuICovXG5leHBvcnQgZnVuY3Rpb24gd2l0aERlZmF1bHRzKHNhdmVkOiB1bmtub3duKTogU2V0dGluZ3Mge1xuICBjb25zdCBzID0gKHNhdmVkICE9PSBudWxsICYmIHR5cGVvZiBzYXZlZCA9PT0gJ29iamVjdCcgPyBzYXZlZCA6IHt9KSBhcyBQYXJ0aWFsPFNldHRpbmdzPjtcbiAgcmV0dXJuIHtcbiAgICByZXBvUGF0aDogdHlwZW9mIHMucmVwb1BhdGggPT09ICdzdHJpbmcnID8gcy5yZXBvUGF0aCA6IERFRkFVTFRfU0VUVElOR1MucmVwb1BhdGgsXG4gICAgYWNjb3VudExhYmVsOiB0eXBlb2Ygcy5hY2NvdW50TGFiZWwgPT09ICdzdHJpbmcnID8gcy5hY2NvdW50TGFiZWwudHJpbSgpIDogREVGQVVMVF9TRVRUSU5HUy5hY2NvdW50TGFiZWwsXG4gICAgcmVwbzogdHlwZW9mIHMucmVwbyA9PT0gJ3N0cmluZycgPyBzLnJlcG8udHJpbSgpIDogREVGQVVMVF9TRVRUSU5HUy5yZXBvLFxuICAgIHByU3RhdGU6IFBSX1NUQVRFUy5pbmNsdWRlcyhzLnByU3RhdGUgYXMgUHJTdGF0ZSkgPyAocy5wclN0YXRlIGFzIFByU3RhdGUpIDogREVGQVVMVF9TRVRUSU5HUy5wclN0YXRlLFxuICAgIHByTGltaXQ6IGNsYW1wKHMucHJMaW1pdCwgREVGQVVMVF9TRVRUSU5HUy5wckxpbWl0KSxcbiAgICBjb21taXRMaW1pdDogY2xhbXAocy5jb21taXRMaW1pdCwgREVGQVVMVF9TRVRUSU5HUy5jb21taXRMaW1pdCksXG4gICAgc2hvd1N0YXR1c0JhcjogdHlwZW9mIHMuc2hvd1N0YXR1c0JhciA9PT0gJ2Jvb2xlYW4nID8gcy5zaG93U3RhdHVzQmFyIDogREVGQVVMVF9TRVRUSU5HUy5zaG93U3RhdHVzQmFyLFxuICB9O1xufVxuXG4vKiogVGhlIHNldHRpbmdzIGEgdmF1bHQgbWF5IG92ZXJyaWRlIGluIGA8Y29uZmlnRGlyPi9naXRodWIuanNvbmAuICovXG5leHBvcnQgdHlwZSBWYXVsdE92ZXJyaWRlID0gUGFydGlhbDxQaWNrPFNldHRpbmdzLCAncmVwb1BhdGgnIHwgJ3ByU3RhdGUnIHwgJ3ByTGltaXQnIHwgJ2NvbW1pdExpbWl0Jz4+O1xuXG5leHBvcnQgY29uc3QgT1ZFUlJJREVfS0VZUzogKGtleW9mIFZhdWx0T3ZlcnJpZGUpW10gPSBbJ3JlcG9QYXRoJywgJ3ByU3RhdGUnLCAncHJMaW1pdCcsICdjb21taXRMaW1pdCddO1xuXG4vKiogVGhlIHZhdWx0IGZpbGUncyBwYXRoIGluc2lkZSB0aGUgdmF1bHQuICovXG5leHBvcnQgZnVuY3Rpb24gb3ZlcnJpZGVQYXRoKGNvbmZpZ0Rpcjogc3RyaW5nKTogc3RyaW5nIHtcbiAgcmV0dXJuIGAke2NvbmZpZ0Rpcn0vZ2l0aHViLmpzb25gO1xufVxuXG4vKiogV2hhdCB0aGUgdmF1bHQgZmlsZSBoZWxkLCBrZWVwaW5nIG9ubHkgdmFsaWQgdmFsdWVzIG9mIHRoZSBvdmVycmlkYWJsZSBzZXR0aW5ncy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZU92ZXJyaWRlKHJhdzogdW5rbm93bik6IFZhdWx0T3ZlcnJpZGUge1xuICBjb25zdCBvID0gKHJhdyAhPT0gbnVsbCAmJiB0eXBlb2YgcmF3ID09PSAnb2JqZWN0JyA/IHJhdyA6IHt9KSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPjtcbiAgY29uc3Qgb3V0OiBWYXVsdE92ZXJyaWRlID0ge307XG4gIGlmICh0eXBlb2Ygby5yZXBvUGF0aCA9PT0gJ3N0cmluZycpIG91dC5yZXBvUGF0aCA9IG8ucmVwb1BhdGg7XG4gIGlmIChQUl9TVEFURVMuaW5jbHVkZXMoby5wclN0YXRlIGFzIFByU3RhdGUpKSBvdXQucHJTdGF0ZSA9IG8ucHJTdGF0ZSBhcyBQclN0YXRlO1xuICBpZiAoby5wckxpbWl0ICE9PSB1bmRlZmluZWQgJiYgTnVtYmVyLmlzRmluaXRlKE51bWJlcihvLnByTGltaXQpKSkgb3V0LnByTGltaXQgPSBjbGFtcChvLnByTGltaXQsIERFRkFVTFRfU0VUVElOR1MucHJMaW1pdCk7XG4gIGlmIChvLmNvbW1pdExpbWl0ICE9PSB1bmRlZmluZWQgJiYgTnVtYmVyLmlzRmluaXRlKE51bWJlcihvLmNvbW1pdExpbWl0KSkpIG91dC5jb21taXRMaW1pdCA9IGNsYW1wKG8uY29tbWl0TGltaXQsIERFRkFVTFRfU0VUVElOR1MuY29tbWl0TGltaXQpO1xuICByZXR1cm4gb3V0O1xufVxuXG4vKiogVGhlIGdsb2JhbCBzZXR0aW5ncyAoYGRhdGEuanNvbmApIHdpdGggdGhpcyB2YXVsdCdzIG92ZXJyaWRlcyBvbiB0b3A6IHRoZSB2YXVsdCB3aW5zLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1lcmdlU2V0dGluZ3Moc2F2ZWQ6IHVua25vd24sIHZhdWx0RmlsZTogdW5rbm93bik6IFNldHRpbmdzIHtcbiAgcmV0dXJuIHsgLi4ud2l0aERlZmF1bHRzKHNhdmVkKSwgLi4ucGFyc2VPdmVycmlkZSh2YXVsdEZpbGUpIH07XG59XG5cbi8qKiBXaGF0IHRvIHdyaXRlIHRvIGBkYXRhLmpzb25gOiB0aGUgZWRpdGVkIHNldHRpbmdzLCBidXQgYSB2YWx1ZSB0aGUgdmF1bHQgb3ZlcnJpZGVzIGtlZXBzIGl0cyBnbG9iYWwgdmFsdWUuICovXG5leHBvcnQgZnVuY3Rpb24gZ2xvYmFsVG9TYXZlKGVkaXRlZDogU2V0dGluZ3MsIGdsb2JhbDogU2V0dGluZ3MsIHZhdWx0RmlsZTogdW5rbm93bik6IFNldHRpbmdzIHtcbiAgY29uc3QgbyA9IHBhcnNlT3ZlcnJpZGUodmF1bHRGaWxlKTtcbiAgY29uc3Qgb3V0OiBTZXR0aW5ncyA9IHsgLi4uZWRpdGVkIH07XG4gIGZvciAoY29uc3QgayBvZiBPVkVSUklERV9LRVlTKSBpZiAoayBpbiBvKSAob3V0IGFzIHVua25vd24gYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pW2tdID0gZ2xvYmFsW2tdO1xuICByZXR1cm4gb3V0O1xufVxuXG4vKiogVGhlIHZhdWx0IGZpbGUncyBjb250ZW50IHdpdGggYGtleWAgc2V0IHRvIGB2YWx1ZWAgKG9yIHJlbW92ZWQgd2hlbiBgdmFsdWVgIGlzIHVuZGVmaW5lZCkuIE90aGVyIGtleXMgYXJlIGtlcHQuICovXG5leHBvcnQgZnVuY3Rpb24gd2l0aE92ZXJyaWRlKHZhdWx0RmlsZTogdW5rbm93biwga2V5OiBrZXlvZiBWYXVsdE92ZXJyaWRlLCB2YWx1ZTogVmF1bHRPdmVycmlkZVtrZXlvZiBWYXVsdE92ZXJyaWRlXSB8IHVuZGVmaW5lZCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgY29uc3QgYmFzZSA9ICh2YXVsdEZpbGUgIT09IG51bGwgJiYgdHlwZW9mIHZhdWx0RmlsZSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkodmF1bHRGaWxlKSA/IHsgLi4uKHZhdWx0RmlsZSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikgfSA6IHt9KSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPjtcbiAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIGRlbGV0ZSBiYXNlW2tleV07XG4gIGVsc2UgYmFzZVtrZXldID0gdmFsdWU7XG4gIHJldHVybiBiYXNlO1xufVxuXG4vKiogV2hldGhlciB0aGlzIHZhdWx0J3MgZmlsZSBvdmVycmlkZXMgYGtleWAuICovXG5leHBvcnQgZnVuY3Rpb24gaXNPdmVycmlkZGVuKHZhdWx0RmlsZTogdW5rbm93biwga2V5OiBrZXlvZiBWYXVsdE92ZXJyaWRlKTogYm9vbGVhbiB7XG4gIHJldHVybiBrZXkgaW4gcGFyc2VPdmVycmlkZSh2YXVsdEZpbGUpO1xufVxuIiwgIi8vIFJlYWRzIHRoZSBwZXItdmF1bHQgb3ZlcnJpZGUgZmlsZSBgPGNvbmZpZ0Rpcj4vZ2l0aHViLmpzb25gLlxuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBvdmVycmlkZVBhdGggfSBmcm9tICcuL3NldHRpbmdzJztcblxuLyoqIFRoZSBmaWxlJ3MgcGFyc2VkIEpTT04sIG9yIG51bGwgd2hlbiBpdCBpcyBtaXNzaW5nIG9yIG5vdCB2YWxpZCBKU09OLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlYWRWYXVsdEZpbGUoYXBwOiBBcHApOiBQcm9taXNlPHVua25vd24+IHtcbiAgY29uc3QgcGF0aCA9IG92ZXJyaWRlUGF0aChhcHAudmF1bHQuY29uZmlnRGlyKTtcbiAgdHJ5IHtcbiAgICBpZiAoIShhd2FpdCBhcHAudmF1bHQuYWRhcHRlci5leGlzdHMocGF0aCkpKSByZXR1cm4gbnVsbDtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShhd2FpdCBhcHAudmF1bHQuYWRhcHRlci5yZWFkKHBhdGgpKTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbn1cblxuLyoqIFdyaXRlcyB0aGUgcGVyLXZhdWx0IG92ZXJyaWRlIGZpbGU7IGFuIGVtcHR5IG9iamVjdCByZW1vdmVzIGl0IHNvIHRoZSB2YXVsdCBmYWxscyBiYWNrIHRvIHRoZSBnbG9iYWwgZGVmYXVsdHMuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gd3JpdGVWYXVsdEZpbGUoYXBwOiBBcHAsIGRhdGE6IFJlY29yZDxzdHJpbmcsIHVua25vd24+KTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHBhdGggPSBvdmVycmlkZVBhdGgoYXBwLnZhdWx0LmNvbmZpZ0Rpcik7XG4gIGlmIChPYmplY3Qua2V5cyhkYXRhKS5sZW5ndGggPT09IDApIHtcbiAgICBpZiAoYXdhaXQgYXBwLnZhdWx0LmFkYXB0ZXIuZXhpc3RzKHBhdGgpKSBhd2FpdCBhcHAudmF1bHQuYWRhcHRlci5yZW1vdmUocGF0aCk7XG4gICAgcmV0dXJuO1xuICB9XG4gIGF3YWl0IGFwcC52YXVsdC5hZGFwdGVyLndyaXRlKHBhdGgsIEpTT04uc3RyaW5naWZ5KGRhdGEsIG51bGwsIDIpKTtcbn1cbiIsICIvLyBUaGUgY2FsbHMgdGhlIHN0b3JlIG1ha2VzOiBwdWxsIHJlcXVlc3RzIHRocm91Z2ggdGhlIEdpdEh1YiBhY2NvdW50IChwdWxscy50cykgYW5kIHRoZSBjb21taXQgaGlzdG9yeSB0aHJvdWdoIGdpdCAoZ2l0LnRzKS5cbmltcG9ydCB0eXBlIHsgQXBpQ29udGV4dCB9IGZyb20gJy4vcHVsbHMnO1xuXG5leHBvcnQgKiBmcm9tICcuL2dpdCc7XG5leHBvcnQgKiBmcm9tICcuL3B1bGxzJztcbi8qKiBXaGF0IGV2ZXJ5IGNhbGwgbmVlZHM6IHRoZSByZXBvc2l0b3J5IGZvbGRlciwgdGhlIEdpdEh1YiBhY2NvdW50IGFuZCB0aGUgcmVwb3NpdG9yeS4gKi9cbmV4cG9ydCB0eXBlIEdoQ29udGV4dCA9IEFwaUNvbnRleHQ7XG4iLCAiLy8gUnVucyBnaXQgaW4gdGhlIHJlcG9zaXRvcnkgZm9sZGVyLCBmb3IgdGhlIGNvbW1pdCBoaXN0b3J5IGFuZCB0aGUgYnJhbmNoLiBBcmd1bWVudHMgZ28gc3RyYWlnaHQgdG8gdGhlIHByb2dyYW0gKG5vIHNoZWxsKS5cbmltcG9ydCB7IGV4ZWNGaWxlIH0gZnJvbSAnY2hpbGRfcHJvY2Vzcyc7XG5pbXBvcnQgeyBwYXJzZUNvbW1pdERldGFpbCwgcGFyc2VDb21taXRzLCByZXBvRnJvbVJlbW90ZSwgU0VQLCB0eXBlIENvbW1pdERldGFpbCwgdHlwZSBDb21taXRTdW1tYXJ5IH0gZnJvbSAnLi9wYXJzZSc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgR2l0Q29udGV4dCB7XG4gIC8qKiBUaGUgcmVwb3NpdG9yeSBmb2xkZXIuICovXG4gIGN3ZDogc3RyaW5nO1xufVxuXG4vKiogVGhlIEVsZWN0cm9uIGFwcCBzdGFydHMgd2l0aCB0aGUgR1VJIGBQQVRIYCwgd2hpY2ggbGFja3MgSG9tZWJyZXcncyBmb2xkZXJzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHdpdGhCaW5QYXRocyhwYXRoOiBzdHJpbmcgfCB1bmRlZmluZWQpOiBzdHJpbmcge1xuICBjb25zdCBoYXZlID0gKHBhdGggPz8gJycpLnNwbGl0KCc6JykuZmlsdGVyKEJvb2xlYW4pO1xuICBjb25zdCBleHRyYSA9IFsnL29wdC9ob21lYnJldy9iaW4nLCAnL3Vzci9sb2NhbC9iaW4nLCAnL3Vzci9iaW4nXS5maWx0ZXIoKHApID0+ICFoYXZlLmluY2x1ZGVzKHApKTtcbiAgcmV0dXJuIFsuLi5oYXZlLCAuLi5leHRyYV0uam9pbignOicpO1xufVxuXG5mdW5jdGlvbiBydW4oYXJnczogc3RyaW5nW10sIGN3ZDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgY29uc3QgZW52ID0geyAuLi5wcm9jZXNzLmVudiwgUEFUSDogd2l0aEJpblBhdGhzKHByb2Nlc3MuZW52LlBBVEgpIH07XG4gIHJldHVybiBuZXcgUHJvbWlzZSgocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgZXhlY0ZpbGUoJ2dpdCcsIGFyZ3MsIHsgY3dkLCBlbnYsIG1heEJ1ZmZlcjogMzIgKiAxMDI0ICogMTAyNCwgdGltZW91dDogMzBfMDAwIH0sIChlcnIsIHN0ZG91dCwgc3RkZXJyKSA9PiB7XG4gICAgICBpZiAoIWVycikgcmV0dXJuIHJlc29sdmUoc3Rkb3V0KTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoZXhwbGFpbihjd2QsIHN0ZGVyciB8fCBlcnIubWVzc2FnZSkpKTtcbiAgICB9KTtcbiAgfSk7XG59XG5cbi8qKiBBIHNob3J0IG1lc3NhZ2UgYSBwZXJzb24gY2FuIGFjdCBvbiwgbm90IGEgc3RhY2suICovXG5leHBvcnQgZnVuY3Rpb24gZXhwbGFpbihjd2Q6IHN0cmluZywgcmF3OiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCB0ZXh0ID0gcmF3LnRyaW0oKTtcbiAgaWYgKC9FTk9FTlQvLnRlc3QodGV4dCkpIHJldHVybiAnXCJnaXRcIiB3YXMgbm90IGZvdW5kLiBJbnN0YWxsIGdpdC4nO1xuICBpZiAoL25vdCBhIGdpdCByZXBvc2l0b3J5L2kudGVzdCh0ZXh0KSkgcmV0dXJuIGAke2N3ZH0gaXMgbm90IGEgZ2l0IHJlcG9zaXRvcnkuIFNldCB0aGUgcmVwb3NpdG9yeSBmb2xkZXIgaW4gdGhlIEdpdEh1YiBzZXR0aW5ncy5gO1xuICByZXR1cm4gdGV4dC5zcGxpdCgnXFxuJykuc2xpY2UoMCwgMykuam9pbignXFxuJykgfHwgJ2dpdCBmYWlsZWQuJztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGxpc3RDb21taXRzKGM6IEdpdENvbnRleHQsIGxpbWl0OiBudW1iZXIpOiBQcm9taXNlPENvbW1pdFN1bW1hcnlbXT4ge1xuICBjb25zdCBmb3JtYXQgPSBbJyVIJywgJyVoJywgJyVhbicsICclYUknLCAnJXMnXS5qb2luKFNFUCk7XG4gIHJldHVybiBydW4oWydsb2cnLCBgLW4ke2xpbWl0fWAsIGAtLWZvcm1hdD0ke2Zvcm1hdH1gXSwgYy5jd2QpLnRoZW4ocGFyc2VDb21taXRzKTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGdldENvbW1pdChjOiBHaXRDb250ZXh0LCBzaGE6IHN0cmluZyk6IFByb21pc2U8Q29tbWl0RGV0YWlsPiB7XG4gIGNvbnN0IGZvcm1hdCA9IFsnJUgnLCAnJWgnLCAnJWFuJywgJyVhZScsICclYUknLCAnJUInXS5qb2luKFNFUCk7XG4gIGNvbnN0IFtzaG93LCBzdGF0XSA9IGF3YWl0IFByb21pc2UuYWxsKFtydW4oWydzaG93JywgJy1zJywgYC0tZm9ybWF0PSR7Zm9ybWF0fWAsIHNoYV0sIGMuY3dkKSwgcnVuKFsnc2hvdycsICctLXN0YXQnLCAnLS1mb3JtYXQ9Jywgc2hhXSwgYy5jd2QpXSk7XG4gIHJldHVybiBwYXJzZUNvbW1pdERldGFpbChzaG93LCBzdGF0KTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGN1cnJlbnRCcmFuY2goYzogR2l0Q29udGV4dCk6IFByb21pc2U8c3RyaW5nPiB7XG4gIHJldHVybiAoYXdhaXQgcnVuKFsncmV2LXBhcnNlJywgJy0tYWJicmV2LXJlZicsICdIRUFEJ10sIGMuY3dkKSkudHJpbSgpO1xufVxuXG4vKiogYG93bmVyL3JlcG9gIG9mIHRoZSBgb3JpZ2luYCByZW1vdGUuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVtb3RlUmVwbyhjOiBHaXRDb250ZXh0KTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgY29uc3QgdXJsID0gKGF3YWl0IHJ1bihbJ3JlbW90ZScsICdnZXQtdXJsJywgJ29yaWdpbiddLCBjLmN3ZCkpLnRyaW0oKTtcbiAgY29uc3QgcmVwbyA9IHJlcG9Gcm9tUmVtb3RlKHVybCk7XG4gIGlmICghcmVwbykgdGhyb3cgbmV3IEVycm9yKGBUaGUgb3JpZ2luIHJlbW90ZSAoJHt1cmx9KSBpcyBub3QgYSBHaXRIdWIgcmVwb3NpdG9yeS4gU2V0IHRoZSByZXBvc2l0b3J5IGluIHRoZSBHaXRIdWIgc2V0dGluZ3MuYCk7XG4gIHJldHVybiByZXBvO1xufVxuIiwgIi8vIFR1cm5zIEdpdEh1YiBBUEkgcmVzdWx0cyAoYGFwcC5hY2NvdW50cy5naXRgKSBhbmQgYGdpdGAgb3V0cHV0IGludG8gcGxhaW4gb2JqZWN0cy4gTm8gT2JzaWRpYW4gb3IgSGVsZW5pdGUgaW1wb3J0cywgc28gdGhlIHRlc3RzIHJ1biB1bmRlciBOb2RlLlxuXG5leHBvcnQgdHlwZSBQclN0YXRlID0gJ29wZW4nIHwgJ2Nsb3NlZCcgfCAnbWVyZ2VkJyB8ICdhbGwnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFB1bGxTdW1tYXJ5IHtcbiAgbnVtYmVyOiBudW1iZXI7XG4gIHRpdGxlOiBzdHJpbmc7XG4gIHN0YXRlOiBzdHJpbmc7XG4gIGlzRHJhZnQ6IGJvb2xlYW47XG4gIGF1dGhvcjogc3RyaW5nO1xuICB1cGRhdGVkQXQ6IHN0cmluZztcbiAgaGVhZFJlZk5hbWU6IHN0cmluZztcbiAgdXJsOiBzdHJpbmc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUHVsbERldGFpbCBleHRlbmRzIFB1bGxTdW1tYXJ5IHtcbiAgYm9keTogc3RyaW5nO1xuICBiYXNlUmVmTmFtZTogc3RyaW5nO1xuICBjcmVhdGVkQXQ6IHN0cmluZztcbiAgYWRkaXRpb25zOiBudW1iZXI7XG4gIGRlbGV0aW9uczogbnVtYmVyO1xuICBjaGFuZ2VkRmlsZXM6IG51bWJlcjtcbiAgcmV2aWV3RGVjaXNpb246IHN0cmluZztcbiAgbGFiZWxzOiBzdHJpbmdbXTtcbiAgY29tbWVudHM6IHsgYXV0aG9yOiBzdHJpbmc7IGNyZWF0ZWRBdDogc3RyaW5nOyBib2R5OiBzdHJpbmcgfVtdO1xuICBjaGVja3M6IHsgbmFtZTogc3RyaW5nOyBjb25jbHVzaW9uOiBzdHJpbmcgfVtdO1xuICBmaWxlczogUHVsbEZpbGVbXTtcbiAgLyoqIFRoZSB0ZXh0IG9mIHRoZSBjaGFuZ2VzIG9mIGV2ZXJ5IGZpbGUsIGFzIG9uZSBgZ2l0IGRpZmZgLiBPdGhlciBwZW9wbGUncyB0ZXh0LiAqL1xuICBkaWZmOiBzdHJpbmc7XG4gIC8qKiBUaGUgdGV4dCB3YXMgY3V0IG9mZiAoSGVsZW5pdGUgcGFzc2VzIG9uIHRoZSBmaXJzdCAyMDAgS0IpLiAqL1xuICBkaWZmVHJ1bmNhdGVkOiBib29sZWFuO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFB1bGxGaWxlIHtcbiAgcGF0aDogc3RyaW5nO1xuICAvKiogR2l0SHViJ3Mgd29yZDogYWRkZWQsIHJlbW92ZWQsIG1vZGlmaWVkLCByZW5hbWVkLCBjb3BpZWQsIGNoYW5nZWQgb3IgdW5jaGFuZ2VkLiAqL1xuICBzdGF0dXM6IHN0cmluZztcbiAgYWRkaXRpb25zOiBudW1iZXI7XG4gIGRlbGV0aW9uczogbnVtYmVyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIENvbW1pdFN1bW1hcnkge1xuICBzaGE6IHN0cmluZztcbiAgc2hvcnQ6IHN0cmluZztcbiAgYXV0aG9yOiBzdHJpbmc7XG4gIGRhdGU6IHN0cmluZztcbiAgc3ViamVjdDogc3RyaW5nO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIENvbW1pdERldGFpbCB7XG4gIHNoYTogc3RyaW5nO1xuICBzaG9ydDogc3RyaW5nO1xuICBhdXRob3I6IHN0cmluZztcbiAgZW1haWw6IHN0cmluZztcbiAgZGF0ZTogc3RyaW5nO1xuICBzdWJqZWN0OiBzdHJpbmc7XG4gIGJvZHk6IHN0cmluZztcbiAgc3RhdDogc3RyaW5nO1xufVxuXG4vKiogVGhlIGZpZWxkIHNlcGFyYXRvciBnaXQncyBgLS1mb3JtYXRgIG91dHB1dCB1c2VzIChBU0NJSSB1bml0IHNlcGFyYXRvciwgbmV2ZXIgaW4gYSBjb21taXQgbWVzc2FnZSBpbiBwcmFjdGljZSkuICovXG5leHBvcnQgY29uc3QgU0VQID0gJ1xceDFmJztcblxuLyoqIFRoZSBzbGljZSBvZiBgYXBwLmFjY291bnRzLmdpdGAgcmVzdWx0cyB0aGUgcGx1Z2luIHJlYWRzIChzZWUgSGVsZW5pdGUncyBHaXRBcGkpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBcGlQclN1bW1hcnkge1xuICBudW1iZXI6IG51bWJlcjtcbiAgc3RhdGU6IHN0cmluZztcbiAgZHJhZnQ6IGJvb2xlYW47XG4gIGF1dGhvcjogc3RyaW5nO1xuICBiYXNlOiBzdHJpbmc7XG4gIHVwZGF0ZWRBdDogc3RyaW5nO1xuICB1cmw6IHN0cmluZztcbiAgdW50cnVzdGVkOiB7IHRpdGxlOiBzdHJpbmc7IGhlYWQ6IHN0cmluZyB9O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEFwaVByIGV4dGVuZHMgQXBpUHJTdW1tYXJ5IHtcbiAgY2hlY2tzPzogeyBjaGVja3M/OiB7IHN0YXRlOiBzdHJpbmc7IHVudHJ1c3RlZDogeyBuYW1lOiBzdHJpbmcgfSB9W10gfTtcbiAgdW50cnVzdGVkOiBBcGlQclN1bW1hcnlbJ3VudHJ1c3RlZCddICYge1xuICAgIGJvZHk/OiBzdHJpbmc7XG4gICAgY29tbWVudHM/OiB7IGF1dGhvcjogc3RyaW5nOyBjcmVhdGVkQXQ6IHN0cmluZzsgdW50cnVzdGVkOiB7IGJvZHk6IHN0cmluZyB9IH1bXTtcbiAgICBmaWxlcz86IHsgcGF0aDogc3RyaW5nOyBzdGF0dXM/OiBzdHJpbmc7IGFkZGl0aW9ucz86IG51bWJlcjsgZGVsZXRpb25zPzogbnVtYmVyIH1bXTtcbiAgICBkaWZmPzogc3RyaW5nO1xuICAgIGRpZmZUcnVuY2F0ZWQ/OiBib29sZWFuO1xuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdG9QdWxsU3VtbWFyeShyOiBBcGlQclN1bW1hcnkpOiBQdWxsU3VtbWFyeSB7XG4gIHJldHVybiB7XG4gICAgbnVtYmVyOiBOdW1iZXIoci5udW1iZXIpLFxuICAgIHRpdGxlOiBTdHJpbmcoci51bnRydXN0ZWQ/LnRpdGxlID8/ICcnKSxcbiAgICBzdGF0ZTogU3RyaW5nKHIuc3RhdGUgPz8gJycpLnRvVXBwZXJDYXNlKCksXG4gICAgaXNEcmFmdDogQm9vbGVhbihyLmRyYWZ0KSxcbiAgICBhdXRob3I6IFN0cmluZyhyLmF1dGhvciA/PyAnJyksXG4gICAgdXBkYXRlZEF0OiBTdHJpbmcoci51cGRhdGVkQXQgPz8gJycpLFxuICAgIGhlYWRSZWZOYW1lOiBTdHJpbmcoci51bnRydXN0ZWQ/LmhlYWQgPz8gJycpLFxuICAgIHVybDogU3RyaW5nKHIudXJsID8/ICcnKSxcbiAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHRvUHVsbERldGFpbChyOiBBcGlQcik6IFB1bGxEZXRhaWwge1xuICBjb25zdCBmaWxlcyA9IHIudW50cnVzdGVkPy5maWxlcyA/PyBbXTtcbiAgY29uc3QgY29tbWVudHMgPSByLnVudHJ1c3RlZD8uY29tbWVudHMgPz8gW107XG4gIHJldHVybiB7XG4gICAgLi4udG9QdWxsU3VtbWFyeShyKSxcbiAgICBib2R5OiBTdHJpbmcoci51bnRydXN0ZWQ/LmJvZHkgPz8gJycpLFxuICAgIGJhc2VSZWZOYW1lOiBTdHJpbmcoci5iYXNlID8/ICcnKSxcbiAgICAvLyBUaGUgQVBJJ3MgcHVsbCByZXF1ZXN0IGhhcyBubyBjcmVhdGlvbiB0aW1lOiB0aGUgbGFzdCB1cGRhdGUgc3RhbmRzIGluIGZvciBpdC5cbiAgICBjcmVhdGVkQXQ6IFN0cmluZyhyLnVwZGF0ZWRBdCA/PyAnJyksXG4gICAgYWRkaXRpb25zOiBmaWxlcy5yZWR1Y2UoKG4sIGYpID0+IG4gKyBOdW1iZXIoZi5hZGRpdGlvbnMgPz8gMCksIDApLFxuICAgIGRlbGV0aW9uczogZmlsZXMucmVkdWNlKChuLCBmKSA9PiBuICsgTnVtYmVyKGYuZGVsZXRpb25zID8/IDApLCAwKSxcbiAgICBjaGFuZ2VkRmlsZXM6IGZpbGVzLmxlbmd0aCxcbiAgICByZXZpZXdEZWNpc2lvbjogJycsXG4gICAgbGFiZWxzOiBbXSxcbiAgICBjb21tZW50czogY29tbWVudHMubWFwKChjKSA9PiAoeyBhdXRob3I6IFN0cmluZyhjLmF1dGhvciA/PyAnJyksIGNyZWF0ZWRBdDogU3RyaW5nKGMuY3JlYXRlZEF0ID8/ICcnKSwgYm9keTogU3RyaW5nKGMudW50cnVzdGVkPy5ib2R5ID8/ICcnKSB9KSksXG4gICAgY2hlY2tzOiAoci5jaGVja3M/LmNoZWNrcyA/PyBbXSkubWFwKChjKSA9PiAoeyBuYW1lOiBTdHJpbmcoYy51bnRydXN0ZWQ/Lm5hbWUgPz8gJycpLCBjb25jbHVzaW9uOiBTdHJpbmcoYy5zdGF0ZSA/PyAnJykgfSkpLFxuICAgIGZpbGVzOiBmaWxlcy5tYXAoKGYpID0+ICh7IHBhdGg6IFN0cmluZyhmLnBhdGggPz8gJycpLCBzdGF0dXM6IFN0cmluZyhmLnN0YXR1cyA/PyAnJyksIGFkZGl0aW9uczogTnVtYmVyKGYuYWRkaXRpb25zID8/IDApLCBkZWxldGlvbnM6IE51bWJlcihmLmRlbGV0aW9ucyA/PyAwKSB9KSksXG4gICAgZGlmZjogU3RyaW5nKHIudW50cnVzdGVkPy5kaWZmID8/ICcnKSxcbiAgICBkaWZmVHJ1bmNhdGVkOiBCb29sZWFuKHIudW50cnVzdGVkPy5kaWZmVHJ1bmNhdGVkKSxcbiAgfTtcbn1cblxuLyoqIGBvd25lci9yZXBvYCBvdXQgb2YgYSBnaXQgcmVtb3RlIFVSTCAoaHR0cHMsIHNzaCBvciBzY3Agc3R5bGUpLCBvciBudWxsIHdoZW4gaXQgaXMgbm90IGEgR2l0SHViIHJlbW90ZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZXBvRnJvbVJlbW90ZSh1cmw6IHN0cmluZyk6IHN0cmluZyB8IG51bGwge1xuICBjb25zdCBtID0gL2dpdGh1YlxcLmNvbVs6L10rKFteL1xcc10rKVxcLyhbXi9cXHNdKz8pKD86XFwuZ2l0KT9cXC8/JC8uZXhlYyh1cmwudHJpbSgpKTtcbiAgcmV0dXJuIG0gPyBgJHttWzFdfS8ke21bMl19YCA6IG51bGw7XG59XG5cbi8qKiBPdXRwdXQgb2YgYGdpdCBsb2cgLS1wcmV0dHk9Zm9ybWF0OiVIIFNFUCAlaCBTRVAgJWFuIFNFUCAlYUkgU0VQICVzYCwgb25lIGNvbW1pdCBwZXIgbGluZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUNvbW1pdHModGV4dDogc3RyaW5nKTogQ29tbWl0U3VtbWFyeVtdIHtcbiAgcmV0dXJuIHRleHRcbiAgICAuc3BsaXQoJ1xcbicpXG4gICAgLmZpbHRlcigobGluZSkgPT4gbGluZS5sZW5ndGggPiAwKVxuICAgIC5tYXAoKGxpbmUpID0+IHtcbiAgICAgIGNvbnN0IFtzaGEsIHNob3J0LCBhdXRob3IsIGRhdGUsIC4uLnJlc3RdID0gbGluZS5zcGxpdChTRVApO1xuICAgICAgcmV0dXJuIHsgc2hhLCBzaG9ydCwgYXV0aG9yLCBkYXRlLCBzdWJqZWN0OiByZXN0LmpvaW4oU0VQKSB9O1xuICAgIH0pO1xufVxuXG4vKiogYHNob3dgIGlzIGBnaXQgc2hvdyAtcyAtLWZvcm1hdD0lSCBTRVAgJWggU0VQICVhbiBTRVAgJWFlIFNFUCAlYUkgU0VQICVCYDsgYHN0YXRgIGlzIGBnaXQgc2hvdyAtLXN0YXQgLS1mb3JtYXQ9YC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUNvbW1pdERldGFpbChzaG93OiBzdHJpbmcsIHN0YXQ6IHN0cmluZyk6IENvbW1pdERldGFpbCB7XG4gIGNvbnN0IFtzaGEsIHNob3J0LCBhdXRob3IsIGVtYWlsLCBkYXRlLCAuLi5tZXNzYWdlXSA9IHNob3cuc3BsaXQoU0VQKTtcbiAgY29uc3QgW3N1YmplY3QsIC4uLmJvZHldID0gbWVzc2FnZS5qb2luKFNFUCkudHJpbSgpLnNwbGl0KCdcXG4nKTtcbiAgcmV0dXJuIHtcbiAgICBzaGEsXG4gICAgc2hvcnQsXG4gICAgYXV0aG9yLFxuICAgIGVtYWlsLFxuICAgIGRhdGUsXG4gICAgc3ViamVjdDogc3ViamVjdCA/PyAnJyxcbiAgICBib2R5OiBib2R5LmpvaW4oJ1xcbicpLnRyaW0oKSxcbiAgICBzdGF0OiBzdGF0LnRyaW0oKSxcbiAgfTtcbn1cbiIsICIvLyBQdWxsIHJlcXVlc3RzIHRocm91Z2ggSGVsZW5pdGUncyBHaXRIdWIgYWNjb3VudCAoYGFwcC5hY2NvdW50cy5naXRgKS4gVGhlIHRva2VuIHN0YXlzIGluIHRoZSBhcHA7IG5vdGhpbmcgcnVucyBgZ2hgLlxuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBjdXJyZW50QnJhbmNoLCByZW1vdGVSZXBvLCB0eXBlIEdpdENvbnRleHQgfSBmcm9tICcuL2dpdCc7XG5pbXBvcnQgeyB0b1B1bGxEZXRhaWwsIHRvUHVsbFN1bW1hcnksIHR5cGUgQXBpUHIsIHR5cGUgQXBpUHJTdW1tYXJ5LCB0eXBlIFByU3RhdGUsIHR5cGUgUHVsbERldGFpbCwgdHlwZSBQdWxsU3VtbWFyeSB9IGZyb20gJy4vcGFyc2UnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEFwaUNvbnRleHQgZXh0ZW5kcyBHaXRDb250ZXh0IHtcbiAgYXBwOiBBcHA7XG4gIC8qKiBUaGUgYWNjb3VudCdzIGxhYmVsIG9yIGlkLiBFbXB0eSB1c2VzIHRoZSBvbmx5IGFjY291bnQgdGhpcyB2YXVsdCBtYXkgdXNlLiAqL1xuICBhY2NvdW50OiBzdHJpbmc7XG4gIC8qKiBgb3duZXIvcmVwb2AuIEVtcHR5IHJlYWRzIGl0IGZyb20gdGhlIG9yaWdpbiByZW1vdGUuICovXG4gIHJlcG86IHN0cmluZztcbn1cblxuaW50ZXJmYWNlIEdpdEFwaSB7XG4gIHBycyhvOiB7IGFjY291bnQ/OiBzdHJpbmc7IHJlcG86IHN0cmluZzsgc3RhdGU/OiBzdHJpbmc7IGxpbWl0PzogbnVtYmVyIH0pOiBQcm9taXNlPHsgaXRlbXM6IEFwaVByU3VtbWFyeVtdIH0+O1xuICBwcihvOiB7IGFjY291bnQ/OiBzdHJpbmc7IHJlcG86IHN0cmluZzsgbnVtYmVyOiBudW1iZXIgfSk6IFByb21pc2U8QXBpUHI+O1xufVxuXG5mdW5jdGlvbiBhcGkoYXBwOiBBcHApOiBHaXRBcGkge1xuICBjb25zdCBnaXQgPSAoYXBwIGFzIHVua25vd24gYXMgeyBhY2NvdW50cz86IHsgZ2l0PzogR2l0QXBpIH0gfSkuYWNjb3VudHM/LmdpdDtcbiAgaWYgKCFnaXQpIHRocm93IG5ldyBFcnJvcignSGVsZW5pdGVcdTIwMTlzIEdpdEh1YiBhY2NvdW50cyBhcmUgbm90IGF2YWlsYWJsZSBoZXJlLiBDb25uZWN0IGEgR2l0SHViIGFjY291bnQgaW4gU2V0dGluZ3MsIEFjY291bnRzLicpO1xuICByZXR1cm4gZ2l0O1xufVxuXG4vKiogQSBtZXNzYWdlIGEgcGVyc29uIGNhbiBhY3Qgb24gZm9yIHdoYXQgdGhlIGFjY291bnQgY2FsbCB0aHJldy4gKi9cbmZ1bmN0aW9uIGV4cGxhaW5BcGkoZTogdW5rbm93bik6IEVycm9yIHtcbiAgY29uc3QgdGV4dCA9IGUgaW5zdGFuY2VvZiBFcnJvciA/IGUubWVzc2FnZSA6IFN0cmluZyhlKTtcbiAgaWYgKC9ub3QgYWxsb3dlZHxub3QgZ3JhbnRlZHxubyBhY2NvdW50fGRlbmllZC9pLnRlc3QodGV4dCkpIHJldHVybiBuZXcgRXJyb3IoYCR7dGV4dH0gVHVybiB0aGUgR2l0SHViIGFjY291bnQgb24gZm9yIHRoaXMgcHJvamVjdCAoU2V0dGluZ3MsIEFjY291bnRzKSBhbmQgY2hlY2sgdGhlIGFjY291bnQgaW4gdGhlIEdpdEh1YiBzZXR0aW5ncy5gKTtcbiAgcmV0dXJuIGUgaW5zdGFuY2VvZiBFcnJvciA/IGUgOiBuZXcgRXJyb3IodGV4dCk7XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiByZXBvT2YoYzogQXBpQ29udGV4dCk6IFByb21pc2U8c3RyaW5nPiB7XG4gIHJldHVybiBjLnJlcG8udHJpbSgpIHx8IHJlbW90ZVJlcG8oYyk7XG59XG5cbmNvbnN0IGFyZyA9IChjOiBBcGlDb250ZXh0KSA9PiAoYy5hY2NvdW50LnRyaW0oKSA/IHsgYWNjb3VudDogYy5hY2NvdW50LnRyaW0oKSB9IDoge30pO1xuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbGlzdFB1bGxzKGM6IEFwaUNvbnRleHQsIHN0YXRlOiBQclN0YXRlLCBsaW1pdDogbnVtYmVyKTogUHJvbWlzZTxQdWxsU3VtbWFyeVtdPiB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmVzID0gYXdhaXQgYXBpKGMuYXBwKS5wcnMoeyAuLi5hcmcoYyksIHJlcG86IGF3YWl0IHJlcG9PZihjKSwgc3RhdGU6IHN0YXRlID09PSAnbWVyZ2VkJyA/ICdjbG9zZWQnIDogc3RhdGUsIGxpbWl0OiBzdGF0ZSA9PT0gJ21lcmdlZCcgPyAxMDAgOiBsaW1pdCB9KTtcbiAgICBjb25zdCBpdGVtcyA9IHJlcy5pdGVtcy5tYXAodG9QdWxsU3VtbWFyeSk7XG4gICAgcmV0dXJuIChzdGF0ZSA9PT0gJ21lcmdlZCcgPyBpdGVtcy5maWx0ZXIoKHApID0+IHAuc3RhdGUgPT09ICdNRVJHRUQnKSA6IGl0ZW1zKS5zbGljZSgwLCBsaW1pdCk7XG4gIH0gY2F0Y2ggKGUpIHtcbiAgICB0aHJvdyBleHBsYWluQXBpKGUpO1xuICB9XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBnZXRQdWxsKGM6IEFwaUNvbnRleHQsIG51bWJlcjogbnVtYmVyKTogUHJvbWlzZTxQdWxsRGV0YWlsPiB7XG4gIHRyeSB7XG4gICAgcmV0dXJuIHRvUHVsbERldGFpbChhd2FpdCBhcGkoYy5hcHApLnByKHsgLi4uYXJnKGMpLCByZXBvOiBhd2FpdCByZXBvT2YoYyksIG51bWJlciB9KSk7XG4gIH0gY2F0Y2ggKGUpIHtcbiAgICB0aHJvdyBleHBsYWluQXBpKGUpO1xuICB9XG59XG5cbi8qKiBUaGUgb3BlbiBwdWxsIHJlcXVlc3Qgb2YgdGhlIGNoZWNrZWQtb3V0IGJyYW5jaCwgb3IgbnVsbCB3aGVuIGl0IGhhcyBub25lLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGN1cnJlbnRQdWxsKGM6IEFwaUNvbnRleHQpOiBQcm9taXNlPFB1bGxTdW1tYXJ5IHwgbnVsbD4ge1xuICBjb25zdCBbYnJhbmNoLCBwdWxsc10gPSBhd2FpdCBQcm9taXNlLmFsbChbY3VycmVudEJyYW5jaChjKSwgbGlzdFB1bGxzKGMsICdvcGVuJywgMTAwKV0pO1xuICByZXR1cm4gcHVsbHMuZmluZCgocCkgPT4gcC5oZWFkUmVmTmFtZSA9PT0gYnJhbmNoKSA/PyBudWxsO1xufVxuIiwgIi8vIE9uZSBjYWNoZSBvdmVyIHRoZSBHaXRIdWIgYWNjb3VudCBhbmQgZ2l0IGNhbGxzIChnaC50cykgZm9yIHRoZSB2aWV3LCB0aGUgd2lkZ2V0cyBhbmQgdGhlIHN0YXR1cyBiYXIuIEtleWVkIGJ5IHJlcG9zaXRvcnkgZm9sZGVyLFxuLy8gZGUtZHVwbGljYXRlcyBjYWxscyBpbiBmbGlnaHQgYW5kIHRlbGxzIHN1YnNjcmliZXJzIHdoZW4gZGF0YSBjaGFuZ2VzLlxuaW1wb3J0ICogYXMgZ2ggZnJvbSAnLi9naCc7XG5pbXBvcnQgdHlwZSB7IEdoQ29udGV4dCB9IGZyb20gJy4vZ2gnO1xuaW1wb3J0IHR5cGUgeyBDb21taXREZXRhaWwsIENvbW1pdFN1bW1hcnksIFByU3RhdGUsIFB1bGxEZXRhaWwsIFB1bGxTdW1tYXJ5IH0gZnJvbSAnLi9wYXJzZSc7XG5cbi8qKiBUaGUgY2FsbHMgdGhlIHN0b3JlIG1ha2VzOyB0ZXN0cyBnaXZlIGl0IGZha2VzLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTb3VyY2Uge1xuICBsaXN0UHVsbHM6IHR5cGVvZiBnaC5saXN0UHVsbHM7XG4gIGdldFB1bGw6IHR5cGVvZiBnaC5nZXRQdWxsO1xuICBjdXJyZW50UHVsbDogdHlwZW9mIGdoLmN1cnJlbnRQdWxsO1xuICBsaXN0Q29tbWl0czogdHlwZW9mIGdoLmxpc3RDb21taXRzO1xuICBnZXRDb21taXQ6IHR5cGVvZiBnaC5nZXRDb21taXQ7XG4gIGN1cnJlbnRCcmFuY2g6IHR5cGVvZiBnaC5jdXJyZW50QnJhbmNoO1xufVxuXG5pbnRlcmZhY2UgRW50cnkge1xuICBkYXRhPzogdW5rbm93bjtcbiAgYXQ6IG51bWJlcjtcbiAgcHJvbWlzZT86IFByb21pc2U8dW5rbm93bj47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgRmV0Y2hPcHRpb25zIHtcbiAgLyoqIFNraXAgdGhlIGNhY2hlIGFuZCBmZXRjaCBhZ2Fpbi4gKi9cbiAgZm9yY2U/OiBib29sZWFuO1xufVxuXG5leHBvcnQgY29uc3QgRlJFU0hfTVMgPSAzMF8wMDA7XG5cbmV4cG9ydCBjbGFzcyBHaXRodWJTdG9yZSB7XG4gIHByaXZhdGUgZW50cmllcyA9IG5ldyBNYXA8c3RyaW5nLCBFbnRyeT4oKTtcbiAgcHJpdmF0ZSBsaXN0ZW5lcnMgPSBuZXcgU2V0PCgpID0+IHZvaWQ+KCk7XG5cbiAgY29uc3RydWN0b3IocHJpdmF0ZSBzb3VyY2U6IFNvdXJjZSA9IGdoLCBwcml2YXRlIG5vdzogKCkgPT4gbnVtYmVyID0gRGF0ZS5ub3cpIHt9XG5cbiAgLyoqIENhbGxzIGBmbmAgd2hlbmV2ZXIgY2FjaGVkIGRhdGEgY2hhbmdlcy4gUmV0dXJucyB0aGUgZnVuY3Rpb24gdGhhdCBzdG9wcyBpdC4gKi9cbiAgc3Vic2NyaWJlKGZuOiAoKSA9PiB2b2lkKTogKCkgPT4gdm9pZCB7XG4gICAgdGhpcy5saXN0ZW5lcnMuYWRkKGZuKTtcbiAgICByZXR1cm4gKCkgPT4gdm9pZCB0aGlzLmxpc3RlbmVycy5kZWxldGUoZm4pO1xuICB9XG5cbiAgZ2V0UHVsbHMoYzogR2hDb250ZXh0LCBzdGF0ZTogUHJTdGF0ZSwgbGltaXQ6IG51bWJlciwgbz86IEZldGNoT3B0aW9ucyk6IFByb21pc2U8UHVsbFN1bW1hcnlbXT4ge1xuICAgIHJldHVybiB0aGlzLmxvYWQoYywgYHB1bGxzOiR7c3RhdGV9OiR7bGltaXR9YCwgKCkgPT4gdGhpcy5zb3VyY2UubGlzdFB1bGxzKGMsIHN0YXRlLCBsaW1pdCksIG8pO1xuICB9XG5cbiAgZ2V0Q29tbWl0cyhjOiBHaENvbnRleHQsIGxpbWl0OiBudW1iZXIsIG8/OiBGZXRjaE9wdGlvbnMpOiBQcm9taXNlPENvbW1pdFN1bW1hcnlbXT4ge1xuICAgIHJldHVybiB0aGlzLmxvYWQoYywgYGNvbW1pdHM6JHtsaW1pdH1gLCAoKSA9PiB0aGlzLnNvdXJjZS5saXN0Q29tbWl0cyhjLCBsaW1pdCksIG8pO1xuICB9XG5cbiAgZ2V0UHVsbChjOiBHaENvbnRleHQsIG51bWJlcjogbnVtYmVyLCBvPzogRmV0Y2hPcHRpb25zKTogUHJvbWlzZTxQdWxsRGV0YWlsPiB7XG4gICAgcmV0dXJuIHRoaXMubG9hZChjLCBgcHVsbDoke251bWJlcn1gLCAoKSA9PiB0aGlzLnNvdXJjZS5nZXRQdWxsKGMsIG51bWJlciksIG8pO1xuICB9XG5cbiAgZ2V0Q29tbWl0KGM6IEdoQ29udGV4dCwgc2hhOiBzdHJpbmcsIG8/OiBGZXRjaE9wdGlvbnMpOiBQcm9taXNlPENvbW1pdERldGFpbD4ge1xuICAgIHJldHVybiB0aGlzLmxvYWQoYywgYGNvbW1pdDoke3NoYX1gLCAoKSA9PiB0aGlzLnNvdXJjZS5nZXRDb21taXQoYywgc2hhKSwgbyk7XG4gIH1cblxuICAvKiogVGhlIHB1bGwgcmVxdWVzdCBvZiB0aGUgY2hlY2tlZC1vdXQgYnJhbmNoLCBvciBudWxsLiAqL1xuICBjdXJyZW50UHVsbChjOiBHaENvbnRleHQsIG8/OiBGZXRjaE9wdGlvbnMpOiBQcm9taXNlPFB1bGxTdW1tYXJ5IHwgbnVsbD4ge1xuICAgIHJldHVybiB0aGlzLmxvYWQoYywgJ2N1cnJlbnQtcHVsbCcsICgpID0+IHRoaXMuc291cmNlLmN1cnJlbnRQdWxsKGMpLCBvKTtcbiAgfVxuXG4gIGN1cnJlbnRCcmFuY2goYzogR2hDb250ZXh0LCBvPzogRmV0Y2hPcHRpb25zKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgICByZXR1cm4gdGhpcy5sb2FkKGMsICdicmFuY2gnLCAoKSA9PiB0aGlzLnNvdXJjZS5jdXJyZW50QnJhbmNoKGMpLCBvKTtcbiAgfVxuXG4gIC8qKiBUaGUgY2FjaGVkIHZhbHVlLCB3aXRob3V0IGZldGNoaW5nLiAqL1xuICBwZWVrPFQ+KGM6IEdoQ29udGV4dCwga2V5OiBzdHJpbmcpOiBUIHwgdW5kZWZpbmVkIHtcbiAgICByZXR1cm4gdGhpcy5lbnRyaWVzLmdldCh0aGlzLmtleU9mKGMsIGtleSkpPy5kYXRhIGFzIFQgfCB1bmRlZmluZWQ7XG4gIH1cblxuICAvKiogRm9yZ2V0cyB3aGF0IGlzIGNhY2hlZCBmb3IgYSByZXBvc2l0b3J5IGZvbGRlciAoYWxsIGZvbGRlcnMgd2hlbiBub25lIGlzIGdpdmVuKSBhbmQgbm90aWZpZXMuICovXG4gIGludmFsaWRhdGUoYz86IEdoQ29udGV4dCk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgayBvZiBbLi4udGhpcy5lbnRyaWVzLmtleXMoKV0pIHtcbiAgICAgIGlmICghYyB8fCBrLnN0YXJ0c1dpdGgoYCR7Yy5jd2R9XFxuYCkpIHRoaXMuZW50cmllcy5kZWxldGUoayk7XG4gICAgfVxuICAgIHRoaXMubm90aWZ5KCk7XG4gIH1cblxuICBwcml2YXRlIGtleU9mKGM6IEdoQ29udGV4dCwga2V5OiBzdHJpbmcpOiBzdHJpbmcge1xuICAgIHJldHVybiBgJHtjLmN3ZH1cXG4ke2MuYWNjb3VudH18JHtjLnJlcG99XFxuJHtrZXl9YDtcbiAgfVxuXG4gIHByaXZhdGUgbG9hZDxUPihjOiBHaENvbnRleHQsIGtleTogc3RyaW5nLCBmZXRjaDogKCkgPT4gUHJvbWlzZTxUPiwgbz86IEZldGNoT3B0aW9ucyk6IFByb21pc2U8VD4ge1xuICAgIGNvbnN0IGlkID0gdGhpcy5rZXlPZihjLCBrZXkpO1xuICAgIGNvbnN0IGhpdCA9IHRoaXMuZW50cmllcy5nZXQoaWQpO1xuICAgIGlmIChoaXQ/LnByb21pc2UpIHJldHVybiBoaXQucHJvbWlzZSBhcyBQcm9taXNlPFQ+O1xuICAgIGlmIChoaXQgJiYgIW8/LmZvcmNlICYmIHRoaXMubm93KCkgLSBoaXQuYXQgPCBGUkVTSF9NUykgcmV0dXJuIFByb21pc2UucmVzb2x2ZShoaXQuZGF0YSBhcyBUKTtcbiAgICBjb25zdCBlbnRyeTogRW50cnkgPSB7IGRhdGE6IGhpdD8uZGF0YSwgYXQ6IGhpdD8uYXQgPz8gMCB9O1xuICAgIGNvbnN0IHByb21pc2UgPSBmZXRjaCgpLnRoZW4oXG4gICAgICAoZGF0YSkgPT4ge1xuICAgICAgICB0aGlzLmVudHJpZXMuc2V0KGlkLCB7IGRhdGEsIGF0OiB0aGlzLm5vdygpIH0pO1xuICAgICAgICB0aGlzLm5vdGlmeSgpO1xuICAgICAgICByZXR1cm4gZGF0YTtcbiAgICAgIH0sXG4gICAgICAoZXJyOiB1bmtub3duKSA9PiB7XG4gICAgICAgIC8vIEtlZXAgdGhlIGxhc3QgZ29vZCBkYXRhOyBhIGZhaWx1cmUgaXMgbm90IGNhY2hlZC5cbiAgICAgICAgaWYgKGVudHJ5LmRhdGEgPT09IHVuZGVmaW5lZCkgdGhpcy5lbnRyaWVzLmRlbGV0ZShpZCk7XG4gICAgICAgIGVsc2UgdGhpcy5lbnRyaWVzLnNldChpZCwgeyBkYXRhOiBlbnRyeS5kYXRhLCBhdDogZW50cnkuYXQgfSk7XG4gICAgICAgIHRocm93IGVycjtcbiAgICAgIH0sXG4gICAgKTtcbiAgICBlbnRyeS5wcm9taXNlID0gcHJvbWlzZTtcbiAgICB0aGlzLmVudHJpZXMuc2V0KGlkLCBlbnRyeSk7XG4gICAgcmV0dXJuIHByb21pc2U7XG4gIH1cblxuICBwcml2YXRlIG5vdGlmeSgpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IGZuIG9mIFsuLi50aGlzLmxpc3RlbmVyc10pIGZuKCk7XG4gIH1cbn1cblxuLyoqIFRoZSBzdG9yZSB0aGUgd2hvbGUgcGx1Z2luIHNoYXJlcy4gKi9cbmV4cG9ydCBjb25zdCBzdG9yZSA9IG5ldyBHaXRodWJTdG9yZSgpO1xuIiwgIi8vIFRoZSBvbmUgYGdpdGh1YmAgdmlldzogcHVsbCByZXF1ZXN0IGxpc3QsIGNvbW1pdCBsaXN0LCBhIHB1bGwgcmVxdWVzdCwgYSBjb21taXQuIFRoZSBzY3JlZW4gaXMgdGhlIHZpZXcgc3RhdGUsIHNvXG4vLyBldmVyeSBtb3ZlIGlzIGBsZWFmLnNldFZpZXdTdGF0ZWAgYW5kIEJhY2sgYW5kIEZvcndhcmQgd2FsayBpdC4gQSByZWZyZXNoIG9ubHkgcmVkcmF3czsgaXQgbmV2ZXIgYWRkcyBhIHN0ZXAuXG5pbXBvcnQgeyBDb21wb25lbnQsIEl0ZW1WaWV3LCBNYXJrZG93blJlbmRlcmVyLCB0eXBlIE1lbnUsIHR5cGUgVmlld1N0YXRlUmVzdWx0LCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIEdpdGh1YlBsdWdpbiBmcm9tICcuLi9tYWluJztcbmltcG9ydCB7IGdoQ29udGV4dCB9IGZyb20gJy4uL2NvbnRleHQnO1xuaW1wb3J0IHsgVklFV19HSVRIVUIsIGlzSW5TaWRlUGFuZWwsIG9wZW5HaXRodWIsIG9wZW5JblNpZGViYXIsIHBhcnNlU3RhdGUsIHR5cGUgR2l0aHViU3RhdGUgfSBmcm9tICcuLi9uYXYnO1xuaW1wb3J0IHsgc3RvcmUgfSBmcm9tICcuLi9zdG9yZSc7XG5pbXBvcnQgdHlwZSB7IENvbW1pdFN1bW1hcnksIFB1bGxTdW1tYXJ5IH0gZnJvbSAnLi4vcGFyc2UnO1xuaW1wb3J0IHsgZHJhd0NvbW1pdHMsIGRyYXdQdWxscyB9IGZyb20gJy4uL3NjcmVlbnMvbGlzdHMnO1xuaW1wb3J0IHsgZHJhd0l0ZW0sIGl0ZW1Ub29sYmFyLCB0eXBlIEl0ZW0gfSBmcm9tICcuLi9zY3JlZW5zL2RldGFpbCc7XG5pbXBvcnQgeyBkcmF3VG9vbGJhciB9IGZyb20gJy4vdG9vbGJhcic7XG5pbXBvcnQgdHlwZSB7IFNjcmVlbkVudiB9IGZyb20gJy4vdHlwZXMnO1xuaW1wb3J0IHsgcmVwb1VybCwgc2NyZWVuS2V5LCB0aXRsZU9mIH0gZnJvbSAnLi9oZWxwZXJzJztcblxudHlwZSBEYXRhID0gUHVsbFN1bW1hcnlbXSB8IENvbW1pdFN1bW1hcnlbXSB8IEl0ZW07XG5cbmV4cG9ydCBjbGFzcyBHaXRodWJWaWV3IGV4dGVuZHMgSXRlbVZpZXcge1xuICBwcml2YXRlIHN0YXRlOiBHaXRodWJTdGF0ZSA9IHsgc2NyZWVuOiAncHVsbHMnIH07XG4gIHByaXZhdGUgZGF0YTogRGF0YSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGxvYWRpbmcgPSBmYWxzZTtcbiAgcHJpdmF0ZSBlcnJvciA9ICcnO1xuICBwcml2YXRlIHNlcSA9IDA7XG4gIHByaXZhdGUgcmVwbyA9ICcnO1xuICBwcml2YXRlIGNvbXBhY3QgPSBmYWxzZTtcbiAgcHJpdmF0ZSB3YXRjaDogeyByZWZyZXNoKCk6IHZvaWQ7IHN0b3AoKTogdm9pZDsgcGFuZTogeyBjb21wYWN0OiBib29sZWFuIH0gfSB8IG51bGwgPSBudWxsO1xuICAvKiogU2Nyb2xsIHBvc2l0aW9ucyBieSBzY3JlZW4gYW5kIGFyZWEsIGtlcHQgYWNyb3NzIGEgcmVkcmF3IGFuZCBhY3Jvc3MgQmFjay4gKi9cbiAgcHJpdmF0ZSBzY3JvbGxzID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcbiAgcHJpdmF0ZSBhcmVhczogeyBlbDogSFRNTEVsZW1lbnQ7IGtleTogc3RyaW5nIH1bXSA9IFtdO1xuICAvKiogV2hhdCB3YXMgb3BlbmVkLCBieSBzY3JlZW4uICovXG4gIHByaXZhdGUga2VwdCA9IG5ldyBNYXA8c3RyaW5nLCBNYXA8c3RyaW5nLCBudW1iZXI+PigpO1xuICBwcml2YXRlIG1hcmtkb3duID0gbmV3IENvbXBvbmVudCgpO1xuICAvKiogTWFya2Rvd24gc3RpbGwgYmVpbmcgZHJhd246IHVudGlsIGl0IGlzLCB0aGUgc2NyZWVuIGlzIHNob3J0ZXIgdGhhbiBpdCB3aWxsIGJlLiAqL1xuICBwcml2YXRlIHJlbmRlcmluZzogUHJvbWlzZTx1bmtub3duPltdID0gW107XG4gIHByaXZhdGUgc2V0dGxpbmcgPSBmYWxzZTtcbiAgcHJpdmF0ZSBtZDogU2NyZWVuRW52WydtZCddID0gKHBhcmVudCwgdGV4dCkgPT4ge1xuICAgIHRoaXMucmVuZGVyaW5nLnB1c2goTWFya2Rvd25SZW5kZXJlci5yZW5kZXIodGhpcy5hcHAsIHRleHQsIHBhcmVudCwgJycsIHRoaXMubWFya2Rvd24pKTtcbiAgfTtcblxuICBjb25zdHJ1Y3RvcihsZWFmOiBXb3Jrc3BhY2VMZWFmLCBwcml2YXRlIHBsdWdpbjogR2l0aHViUGx1Z2luKSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcgeyByZXR1cm4gVklFV19HSVRIVUI7IH1cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHsgcmV0dXJuIHRpdGxlT2YodGhpcy5zdGF0ZSk7IH1cbiAgZ2V0SWNvbigpOiBzdHJpbmcgeyByZXR1cm4gJ2dpdC1wdWxsLXJlcXVlc3QnOyB9XG5cbiAgZ2V0U3RhdGUoKTogUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICAgIHJldHVybiB7IC4uLnRoaXMuc3RhdGUgfTtcbiAgfVxuXG4gIGFzeW5jIHNldFN0YXRlKHN0YXRlOiB1bmtub3duLCByZXN1bHQ6IFZpZXdTdGF0ZVJlc3VsdCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuc3RhdGUgPSBwYXJzZVN0YXRlKHN0YXRlKTtcbiAgICB0aGlzLmRhdGEgPSBudWxsO1xuICAgIHRoaXMuZXJyb3IgPSAnJztcbiAgICAvLyBBIHNjcmVlbiBjaGFuZ2UgaXMgYSBoaXN0b3J5IHN0ZXA7IGEgcmVmcmVzaCBuZXZlciBjb21lcyB0aHJvdWdoIGhlcmUuXG4gICAgcmVzdWx0Lmhpc3RvcnkgPSB0cnVlO1xuICAgIGF3YWl0IHN1cGVyLnNldFN0YXRlKHN0YXRlLCByZXN1bHQpO1xuICAgIHRoaXMuZHJhdygpO1xuICAgIHZvaWQgdGhpcy5sb2FkKGZhbHNlKTtcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmFkZENoaWxkKHRoaXMubWFya2Rvd24pO1xuICAgIHRoaXMuY29udGVudEVsLmFkZENsYXNzKCdnaXRodWItdmlldycpO1xuICAgIHRoaXMud2F0Y2ggPSB1aS53YXRjaFBhbmUodGhpcy5jb250ZW50RWwsICgpID0+IHRoaXMuZHJhdygpKTtcbiAgICB0aGlzLmNvbXBhY3QgPSB0aGlzLndhdGNoLnBhbmUuY29tcGFjdDtcbiAgICB0aGlzLnJlZ2lzdGVyKHN0b3JlLnN1YnNjcmliZSgoKSA9PiB2b2lkIHRoaXMubG9hZChmYWxzZSkpKTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgICB2b2lkIHRoaXMubG9hZChmYWxzZSk7XG4gIH1cblxuICBvblBhbmVNZW51KG1lbnU6IE1lbnUsIHNvdXJjZTogc3RyaW5nKTogdm9pZCB7XG4gICAgY29uc3QgaW5TaWRlID0gaXNJblNpZGVQYW5lbCh0aGlzLmFwcCwgdGhpcy5sZWFmKTtcbiAgICBtZW51LmFkZEl0ZW0oKGkpID0+XG4gICAgICBpLnNldFRpdGxlKGluU2lkZSA/ICdPcGVuIGluIG1haW4gYXJlYScgOiAnT3BlbiBpbiByaWdodCBzaWRlYmFyJykuc2V0SWNvbihpblNpZGUgPyAnbWF4aW1pemUtMicgOiAncGFuZWwtcmlnaHQnKS5vbkNsaWNrKCgpID0+IHtcbiAgICAgICAgaWYgKGluU2lkZSkgdm9pZCBvcGVuR2l0aHViKHRoaXMuYXBwLCB0aGlzLnN0YXRlKS50aGVuKCgpID0+IHRoaXMubGVhZi5kZXRhY2goKSk7XG4gICAgICAgIGVsc2Ugdm9pZCBvcGVuSW5TaWRlYmFyKHRoaXMuYXBwLCB0aGlzLmxlYWYpO1xuICAgICAgfSksXG4gICAgKTtcbiAgICBzdXBlci5vblBhbmVNZW51KG1lbnUsIHNvdXJjZSk7XG4gIH1cblxuICBvblJlc2l6ZSgpOiB2b2lkIHtcbiAgICB0aGlzLndhdGNoPy5yZWZyZXNoKCk7XG4gIH1cblxuICBvbkNsb3NlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMud2F0Y2g/LnN0b3AoKTtcbiAgICByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKCk7XG4gIH1cblxuICAvKiogRmV0Y2hlcyB0aGUgc2NyZWVuJ3MgZGF0YS4gYGZvcmNlYCBza2lwcyB0aGUgc2hhcmVkIGNhY2hlICh0aGUgUmVmcmVzaCBidXR0b24pLiAqL1xuICBhc3luYyBsb2FkKGZvcmNlID0gdHJ1ZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHMgPSB0aGlzLnN0YXRlO1xuICAgIGNvbnN0IHNlcSA9ICsrdGhpcy5zZXE7XG4gICAgdGhpcy5sb2FkaW5nID0gIXRoaXMuZGF0YSB8fCBmb3JjZTtcbiAgICBpZiAoZm9yY2UpIHRoaXMuZXJyb3IgPSAnJztcbiAgICBpZiAoZm9yY2UpIHRoaXMuZHJhdygpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBjdHggPSBnaENvbnRleHQodGhpcy5hcHAsIHRoaXMucGx1Z2luLnNldHRpbmdzKTtcbiAgICAgIGNvbnN0IHsgcHJTdGF0ZSwgcHJMaW1pdCwgY29tbWl0TGltaXQgfSA9IHRoaXMucGx1Z2luLnNldHRpbmdzO1xuICAgICAgY29uc3QgbyA9IHsgZm9yY2UgfTtcbiAgICAgIGxldCBkYXRhOiBEYXRhO1xuICAgICAgaWYgKHMuc2NyZWVuID09PSAncHVsbHMnKSBkYXRhID0gYXdhaXQgc3RvcmUuZ2V0UHVsbHMoY3R4LCBwclN0YXRlLCBwckxpbWl0LCBvKTtcbiAgICAgIGVsc2UgaWYgKHMuc2NyZWVuID09PSAnY29tbWl0cycpIGRhdGEgPSBhd2FpdCBzdG9yZS5nZXRDb21taXRzKGN0eCwgY29tbWl0TGltaXQsIG8pO1xuICAgICAgZWxzZSBpZiAocy5zY3JlZW4gPT09ICdwdWxsJykgZGF0YSA9IHsga2luZDogJ3B1bGwnLCBkYXRhOiBhd2FpdCBzdG9yZS5nZXRQdWxsKGN0eCwgcy5udW1iZXIhLCBvKSB9O1xuICAgICAgZWxzZSBkYXRhID0geyBraW5kOiAnY29tbWl0JywgZGF0YTogYXdhaXQgc3RvcmUuZ2V0Q29tbWl0KGN0eCwgcy5zaGEhLCBvKSB9O1xuICAgICAgaWYgKHNlcSAhPT0gdGhpcy5zZXEpIHJldHVybjtcbiAgICAgIHRoaXMuZGF0YSA9IGRhdGE7XG4gICAgICB0aGlzLmVycm9yID0gJyc7XG4gICAgICB0aGlzLnJlcG8gPSByZXBvVXJsKGRhdGEpIHx8IHRoaXMucmVwbztcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBpZiAoc2VxICE9PSB0aGlzLnNlcSkgcmV0dXJuO1xuICAgICAgdGhpcy5lcnJvciA9IChlIGFzIEVycm9yKS5tZXNzYWdlO1xuICAgIH1cbiAgICB0aGlzLmxvYWRpbmcgPSBmYWxzZTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgfVxuXG4gIHByaXZhdGUgZ28obmV4dDogR2l0aHViU3RhdGUpOiB2b2lkIHtcbiAgICB2b2lkIHRoaXMubGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX0dJVEhVQiwgYWN0aXZlOiB0cnVlLCBzdGF0ZTogeyAuLi5uZXh0IH0gfSk7XG4gIH1cblxuICBkcmF3KCk6IHZvaWQge1xuICAgIHRoaXMuY29tcGFjdCA9IHRoaXMud2F0Y2g/LnBhbmUuY29tcGFjdCA/PyB0aGlzLmNvbXBhY3Q7XG4gICAgLy8gQSBzY3JlZW4gdGhhdCBpcyBub3QgZnVsbHkgZHJhd24geWV0IG1heSBiZSBzY3JvbGxlZCBsZXNzIGZhciB0aGFuIHdhcyBzYXZlZDoga2VlcCB0aGUgc2F2ZWQgcGxhY2UgdGhlbi5cbiAgICBpZiAoIXRoaXMuc2V0dGxpbmcpIGZvciAoY29uc3QgYSBvZiB0aGlzLmFyZWFzKSB0aGlzLnNjcm9sbHMuc2V0KGEua2V5LCBhLmVsLnNjcm9sbFRvcCk7XG4gICAgdGhpcy5hcmVhcyA9IFtdO1xuICAgIHRoaXMucmVuZGVyaW5nID0gW107XG4gICAgdGhpcy5zZXR0bGluZyA9IGZhbHNlO1xuICAgIGNvbnN0IGVsID0gdGhpcy5jb250ZW50RWw7XG4gICAgZWwuZW1wdHkoKTtcbiAgICBjb25zdCBzID0gdGhpcy5zdGF0ZTtcbiAgICBjb25zdCBpc0xpc3QgPSBzLnNjcmVlbiA9PT0gJ3B1bGxzJyB8fCBzLnNjcmVlbiA9PT0gJ2NvbW1pdHMnO1xuICAgIGNvbnN0IGRhdGEgPSB0aGlzLmRhdGE7XG4gICAgY29uc3QgaXRlbSA9IGRhdGEgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkgPyBkYXRhIDogbnVsbDtcbiAgICBjb25zdCBsaXN0ID0gQXJyYXkuaXNBcnJheShkYXRhKSA/IGRhdGEgOiBudWxsO1xuXG4gICAgZHJhd1Rvb2xiYXIoZWwuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLWJhcicgfSksIHtcbiAgICAgIGNvbXBhY3Q6IHRoaXMuY29tcGFjdCxcbiAgICAgIHRhYnM6IGlzTGlzdFxuICAgICAgICA/IHtcbiAgICAgICAgICAgIGFjdGl2ZTogcy5zY3JlZW4gYXMgJ3B1bGxzJyB8ICdjb21taXRzJyxcbiAgICAgICAgICAgIHB1bGxzOiBzLnNjcmVlbiA9PT0gJ3B1bGxzJyA/IGxpc3Q/Lmxlbmd0aCA6IHVuZGVmaW5lZCxcbiAgICAgICAgICAgIGNvbW1pdHM6IHMuc2NyZWVuID09PSAnY29tbWl0cycgPyBsaXN0Py5sZW5ndGggOiB1bmRlZmluZWQsXG4gICAgICAgICAgfVxuICAgICAgICA6IHVuZGVmaW5lZCxcbiAgICAgIGl0ZW06IGl0ZW0gPyBpdGVtVG9vbGJhcihpdGVtLCB0aGlzLmNvbXBhY3QpIDogdW5kZWZpbmVkLFxuICAgICAgdXJsOiB0aGlzLnVybEZvcihpdGVtKSxcbiAgICAgIGdvOiAobikgPT4gdGhpcy5nbyhuKSxcbiAgICAgIHJlZnJlc2g6ICgpID0+IHZvaWQgdGhpcy5sb2FkKHRydWUpLFxuICAgIH0pO1xuXG4gICAgY29uc3Qga2V5ID0gc2NyZWVuS2V5KHMpO1xuICAgIGxldCBrZXB0ID0gdGhpcy5rZXB0LmdldChrZXkpO1xuICAgIGlmICgha2VwdCkgdGhpcy5rZXB0LnNldChrZXksIChrZXB0ID0gbmV3IE1hcCgpKSk7XG4gICAgY29uc3QgZW52OiBTY3JlZW5FbnYgPSB7XG4gICAgICBrZXB0LFxuICAgICAgY29tcGFjdDogdGhpcy5jb21wYWN0LFxuICAgICAgbWQ6IHRoaXMubWQsXG4gICAgICBnbzogKG4pID0+IHRoaXMuZ28obiksXG4gICAgICByZXRyeTogKCkgPT4gdm9pZCB0aGlzLmxvYWQodHJ1ZSksXG4gICAgICBzY3JvbGxBcmVhOiAoYXJlYSwgbmFtZSkgPT4gdGhpcy50cmFja1Njcm9sbChhcmVhLCBgJHtrZXl9OiR7bmFtZX1gKSxcbiAgICB9O1xuICAgIGNvbnN0IGJvZHkgPSBlbC5jcmVhdGVEaXYoeyBjbHM6IGBnaXRodWItYm9keSR7dGhpcy5jb21wYWN0ID8gJyBoZWwtcGFnZSBpcy1jb21wYWN0JyA6ICcnfWAgfSk7XG4gICAgaWYgKGlzTGlzdCkgYm9keS5hZGRDbGFzcygnaXMtc2Nyb2xsJyk7XG4gICAgaWYgKHRoaXMuZXJyb3IpIHJldHVybiB2b2lkIHVpLmVycm9yU3RhdGUoYm9keSwgdGhpcy5lcnJvciwgZW52LnJldHJ5LCB7IHZhcmlhbnQ6ICdwYW5lJyB9KTtcbiAgICBpZiAoIWRhdGEpIHtcbiAgICAgIGlmICh0aGlzLmxvYWRpbmcpIHVpLmxvYWRpbmdTdGF0ZShib2R5LCAnTG9hZGluZ1x1MjAyNicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAoaXNMaXN0KSB0aGlzLnRyYWNrU2Nyb2xsKGJvZHksIGAke2tleX06bGlzdGApO1xuICAgIGlmIChpdGVtKSBkcmF3SXRlbShib2R5LCBpdGVtLCBlbnYpO1xuICAgIGVsc2UgaWYgKHMuc2NyZWVuID09PSAncHVsbHMnKSBkcmF3UHVsbHMoYm9keSwgZGF0YSBhcyBQdWxsU3VtbWFyeVtdLCB0aGlzLnBsdWdpbi5zZXR0aW5ncy5wclN0YXRlLCBlbnYpO1xuICAgIGVsc2UgZHJhd0NvbW1pdHMoYm9keSwgZGF0YSBhcyBDb21taXRTdW1tYXJ5W10sIGVudik7XG4gICAgdGhpcy5zZXR0bGUoKTtcbiAgfVxuXG4gIC8qKiBQdXRzIHRoZSBzY3JvbGwgcGxhY2VzIGJhY2sgb25jZSB0aGUgbWFya2Rvd24gYWJvdmUgdGhlbSBoYXMgaXRzIGhlaWdodC4gKi9cbiAgcHJpdmF0ZSBzZXR0bGUoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnJlbmRlcmluZy5sZW5ndGgpIHJldHVybjtcbiAgICB0aGlzLnNldHRsaW5nID0gdHJ1ZTtcbiAgICBjb25zdCBhcmVhcyA9IHRoaXMuYXJlYXM7XG4gICAgdm9pZCBQcm9taXNlLmFsbFNldHRsZWQodGhpcy5yZW5kZXJpbmcpLnRoZW4oKCkgPT4ge1xuICAgICAgaWYgKGFyZWFzICE9PSB0aGlzLmFyZWFzKSByZXR1cm47XG4gICAgICB0aGlzLnNldHRsaW5nID0gZmFsc2U7XG4gICAgICBmb3IgKGNvbnN0IGEgb2YgYXJlYXMpIHtcbiAgICAgICAgY29uc3Qgc2F2ZWQgPSB0aGlzLnNjcm9sbHMuZ2V0KGEua2V5KTtcbiAgICAgICAgaWYgKHNhdmVkICYmIGEuZWwuc2Nyb2xsVG9wIDwgc2F2ZWQpIGEuZWwuc2Nyb2xsVG9wID0gc2F2ZWQ7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHRyYWNrU2Nyb2xsKGVsOiBIVE1MRWxlbWVudCwga2V5OiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLmFyZWFzLnB1c2goeyBlbCwga2V5IH0pO1xuICAgIGNvbnN0IHNhdmVkID0gdGhpcy5zY3JvbGxzLmdldChrZXkpO1xuICAgIGlmIChzYXZlZCkgZWwuc2Nyb2xsVG9wID0gc2F2ZWQ7XG4gIH1cblxuICBwcml2YXRlIHVybEZvcihpdGVtOiBJdGVtIHwgbnVsbCk6IHN0cmluZyB8IHVuZGVmaW5lZCB7XG4gICAgY29uc3QgcyA9IHRoaXMuc3RhdGU7XG4gICAgaWYgKGl0ZW0/LmtpbmQgPT09ICdwdWxsJykgcmV0dXJuIGl0ZW0uZGF0YS51cmw7XG4gICAgaWYgKCF0aGlzLnJlcG8pIHJldHVybiB1bmRlZmluZWQ7XG4gICAgaWYgKHMuc2NyZWVuID09PSAncHVsbHMnKSByZXR1cm4gYCR7dGhpcy5yZXBvfS9wdWxsc2A7XG4gICAgaWYgKHMuc2NyZWVuID09PSAnY29tbWl0cycpIHJldHVybiBgJHt0aGlzLnJlcG99L2NvbW1pdHNgO1xuICAgIGlmIChzLnNjcmVlbiA9PT0gJ2NvbW1pdCcpIHJldHVybiBgJHt0aGlzLnJlcG99L2NvbW1pdC8ke3Muc2hhfWA7XG4gICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgeyBTZXR0aW5ncyB9IGZyb20gJy4vc2V0dGluZ3MnO1xuaW1wb3J0IHR5cGUgeyBHaENvbnRleHQgfSBmcm9tICcuL2doJztcblxuLyoqIFdoZXJlIGdpdCBydW5zICh0aGUgcmVwb3NpdG9yeSBmb2xkZXIsIG9yIHRoaXMgdmF1bHQncyBmb2xkZXIpLCBhbmQgd2hpY2ggYWNjb3VudCBhbmQgcmVwb3NpdG9yeSB0aGUgcHVsbCByZXF1ZXN0cyBjb21lIGZyb20uICovXG5leHBvcnQgZnVuY3Rpb24gZ2hDb250ZXh0KGFwcDogQXBwLCBzOiBTZXR0aW5ncyk6IEdoQ29udGV4dCB7XG4gIGNvbnN0IGFkYXB0ZXIgPSBhcHAudmF1bHQuYWRhcHRlciBhcyB7IGdldEJhc2VQYXRoPzogKCkgPT4gc3RyaW5nIH07XG4gIHJldHVybiB7IGFwcCwgY3dkOiBzLnJlcG9QYXRoLnRyaW0oKSB8fCBhZGFwdGVyLmdldEJhc2VQYXRoPy4oKSB8fCAnLicsIGFjY291bnQ6IHMuYWNjb3VudExhYmVsLnRyaW0oKSwgcmVwbzogcy5yZXBvLnRyaW0oKSB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gYWdvKGlzbzogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3QgdCA9IERhdGUucGFyc2UoaXNvKTtcbiAgaWYgKE51bWJlci5pc05hTih0KSkgcmV0dXJuIGlzbztcbiAgY29uc3QgbWlucyA9IE1hdGgucm91bmQoKERhdGUubm93KCkgLSB0KSAvIDYwXzAwMCk7XG4gIGlmIChtaW5zIDwgNjApIHJldHVybiBgJHtNYXRoLm1heChtaW5zLCAwKX0gbWluIGFnb2A7XG4gIGlmIChtaW5zIDwgNjAgKiAyNCkgcmV0dXJuIGAke01hdGgucm91bmQobWlucyAvIDYwKX0gaCBhZ29gO1xuICBpZiAobWlucyA8IDYwICogMjQgKiAzMCkgcmV0dXJuIGAke01hdGgucm91bmQobWlucyAvIDE0NDApfSBkIGFnb2A7XG4gIHJldHVybiBuZXcgRGF0ZSh0KS50b0xvY2FsZURhdGVTdHJpbmcoKTtcbn1cblxuLyoqIFRvbmUgb2YgYSBQUiBzdGF0ZSBvciBjaGVjayBjb25jbHVzaW9uLCBmb3IgYSBzdGF0dXMgdGV4dC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwclRvbmUoc3RhdGU6IHN0cmluZyk6ICdzdWNjZXNzJyB8ICdkYW5nZXInIHwgJ2FjY2VudCcgfCAnZGVmYXVsdCcge1xuICBzd2l0Y2ggKHN0YXRlLnRvVXBwZXJDYXNlKCkpIHtcbiAgICBjYXNlICdPUEVOJzogcmV0dXJuICdzdWNjZXNzJztcbiAgICBjYXNlICdNRVJHRUQnOiByZXR1cm4gJ2FjY2VudCc7XG4gICAgY2FzZSAnQ0xPU0VEJzogcmV0dXJuICdkYW5nZXInO1xuICAgIGRlZmF1bHQ6IHJldHVybiAnZGVmYXVsdCc7XG4gIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNoZWNrVG9uZShjb25jbHVzaW9uOiBzdHJpbmcpOiAnc3VjY2VzcycgfCAnZGFuZ2VyJyB8ICd3YXJuaW5nJyB8ICdkZWZhdWx0JyB7XG4gIGNvbnN0IGMgPSBjb25jbHVzaW9uLnRvVXBwZXJDYXNlKCk7XG4gIGlmIChjID09PSAnU1VDQ0VTUycpIHJldHVybiAnc3VjY2Vzcyc7XG4gIGlmIChbJ0ZBSUxVUkUnLCAnRVJST1InLCAnVElNRURfT1VUJywgJ0NBTkNFTExFRCcsICdBQ1RJT05fUkVRVUlSRUQnXS5pbmNsdWRlcyhjKSkgcmV0dXJuICdkYW5nZXInO1xuICBpZiAoWydQRU5ESU5HJywgJ1FVRVVFRCcsICdJTl9QUk9HUkVTUycsICdORVVUUkFMJywgJ1NLSVBQRUQnLCAnRVhQRUNURUQnXS5pbmNsdWRlcyhjKSkgcmV0dXJuICd3YXJuaW5nJztcbiAgcmV0dXJuICdkZWZhdWx0Jztcbn1cbiIsICIvLyBOYXZpZ2F0aW9uIHN0YXRlIG9mIHRoZSBgZ2l0aHViYCB2aWV3IGFuZCB0aGUgb25lIGhlbHBlciBldmVyeSB3aWRnZXQgYW5kIGNvbW1hbmQgdXNlcyB0byBvcGVuIGl0LlxuaW1wb3J0IHR5cGUgeyBBcHAsIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5cbmV4cG9ydCBjb25zdCBWSUVXX0dJVEhVQiA9ICdnaXRodWInO1xuXG5leHBvcnQgdHlwZSBHaXRodWJTY3JlZW4gPSAncHVsbHMnIHwgJ2NvbW1pdHMnIHwgJ3B1bGwnIHwgJ2NvbW1pdCc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgR2l0aHViU3RhdGUge1xuICBzY3JlZW46IEdpdGh1YlNjcmVlbjtcbiAgLyoqIFB1bGwgcmVxdWVzdCBudW1iZXIsIG9uIHRoZSBgcHVsbGAgc2NyZWVuLiAqL1xuICBudW1iZXI/OiBudW1iZXI7XG4gIC8qKiBDb21taXQgaGFzaCwgb24gdGhlIGBjb21taXRgIHNjcmVlbi4gKi9cbiAgc2hhPzogc3RyaW5nO1xufVxuXG4vKiogQSBzdGF0ZSByZWFkIGZyb20gc2F2ZWQgdmlldyBzdGF0ZTogYW55dGhpbmcgdW51c2FibGUgYmVjb21lcyB0aGUgcHVsbCByZXF1ZXN0IGxpc3QuICovXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VTdGF0ZShyYXc6IHVua25vd24pOiBHaXRodWJTdGF0ZSB7XG4gIGNvbnN0IHMgPSAocmF3ICE9PSBudWxsICYmIHR5cGVvZiByYXcgPT09ICdvYmplY3QnID8gcmF3IDoge30pIGFzIHsgc2NyZWVuPzogdW5rbm93bjsgbnVtYmVyPzogdW5rbm93bjsgc2hhPzogdW5rbm93biB9O1xuICBpZiAocy5zY3JlZW4gPT09ICdwdWxsJyAmJiB0eXBlb2Ygcy5udW1iZXIgPT09ICdudW1iZXInICYmIE51bWJlci5pc0ludGVnZXIocy5udW1iZXIpICYmIHMubnVtYmVyID4gMCkge1xuICAgIHJldHVybiB7IHNjcmVlbjogJ3B1bGwnLCBudW1iZXI6IHMubnVtYmVyIH07XG4gIH1cbiAgaWYgKHMuc2NyZWVuID09PSAnY29tbWl0JyAmJiB0eXBlb2Ygcy5zaGEgPT09ICdzdHJpbmcnICYmIHMuc2hhLnRyaW0oKSkgcmV0dXJuIHsgc2NyZWVuOiAnY29tbWl0Jywgc2hhOiBzLnNoYS50cmltKCkgfTtcbiAgaWYgKHMuc2NyZWVuID09PSAnY29tbWl0cycpIHJldHVybiB7IHNjcmVlbjogJ2NvbW1pdHMnIH07XG4gIHJldHVybiB7IHNjcmVlbjogJ3B1bGxzJyB9O1xufVxuXG50eXBlIFJvb3QgPSB1bmtub3duO1xuaW50ZXJmYWNlIFNwbGl0cyB7XG4gIGxlZnRTcGxpdD86IFJvb3Q7XG4gIHJpZ2h0U3BsaXQ/OiBSb290O1xufVxuXG4vKiogVHJ1ZSB3aGVuIHRoZSBsZWFmIHNpdHMgaW4gYSBzaWRlIHBhbmVsLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzSW5TaWRlUGFuZWwoYXBwOiBBcHAsIGxlYWY6IFdvcmtzcGFjZUxlYWYpOiBib29sZWFuIHtcbiAgcmV0dXJuICFpc01haW4oYXBwLCBsZWFmKTtcbn1cblxuLyoqIFRydWUgd2hlbiB0aGUgbGVhZiBzaXRzIGluIHRoZSBtYWluIGFyZWEsIG5vdCBpbiBhIHNpZGUgcGFuZWwuICovXG5mdW5jdGlvbiBpc01haW4oYXBwOiBBcHAsIGxlYWY6IFdvcmtzcGFjZUxlYWYpOiBib29sZWFuIHtcbiAgY29uc3QgeyBsZWZ0U3BsaXQsIHJpZ2h0U3BsaXQgfSA9IGFwcC53b3Jrc3BhY2UgYXMgdW5rbm93biBhcyBTcGxpdHM7XG4gIGNvbnN0IHJvb3QgPSBsZWFmLmdldFJvb3QoKSBhcyBSb290O1xuICByZXR1cm4gcm9vdCAhPT0gbGVmdFNwbGl0ICYmIHJvb3QgIT09IHJpZ2h0U3BsaXQ7XG59XG5cbi8qKlxuICogU2hvd3MgYSBzY3JlZW4gb2YgdGhlIEdpdEh1YiB2aWV3OiByZXVzZXMgYSBgZ2l0aHViYCBsZWFmIG91dHNpZGUgdGhlIHNpZGUgcGFuZWxzLCBvciBtYWtlcyBhIHRhYi5cbiAqIFNldHMgdGhlIHZpZXcgc3RhdGUgc28gQmFjayBhbmQgRm9yd2FyZCB3YWxrIHRoZSBzY3JlZW5zLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gb3BlbkdpdGh1YihhcHA6IEFwcCwgc3RhdGU6IEdpdGh1YlN0YXRlKTogUHJvbWlzZTxXb3Jrc3BhY2VMZWFmPiB7XG4gIGNvbnN0IGxlYWYgPSBhcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX0dJVEhVQikuZmluZCgobCkgPT4gaXNNYWluKGFwcCwgbCkpID8/IGFwcC53b3Jrc3BhY2UuZ2V0TGVhZigndGFiJyk7XG4gIGF3YWl0IGxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogVklFV19HSVRIVUIsIHN0YXRlOiB7IC4uLnBhcnNlU3RhdGUoc3RhdGUpIH0sIGFjdGl2ZTogdHJ1ZSB9KTtcbiAgYXBwLndvcmtzcGFjZS5yZXZlYWxMZWFmKGxlYWYpO1xuICByZXR1cm4gbGVhZjtcbn1cblxuLyoqIFNob3dzIHRoZSBHaXRIdWIgdmlldyBpbiB0aGUgcmlnaHQgc2lkZSBwYW5lbCwgd2hlcmUgaXQgZHJhd3MgY29tcGFjdC4gTW92ZXMgYGZyb21gIHRoZXJlLCBvciByZXVzZXMgYSBwYW5lbCBsZWFmLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIG9wZW5JblNpZGViYXIoYXBwOiBBcHAsIGZyb20/OiBXb3Jrc3BhY2VMZWFmKTogUHJvbWlzZTxXb3Jrc3BhY2VMZWFmIHwgbnVsbD4ge1xuICBjb25zdCBzdGF0ZSA9IHBhcnNlU3RhdGUoZnJvbSA/IChmcm9tLnZpZXcgYXMgdW5rbm93biBhcyB7IGdldFN0YXRlKCk6IHVua25vd24gfSkuZ2V0U3RhdGUoKSA6IHsgc2NyZWVuOiAncHVsbHMnIH0pO1xuICBjb25zdCBsZWFmID0gYXBwLndvcmtzcGFjZS5nZXRSaWdodExlYWYoZmFsc2UpO1xuICBpZiAoIWxlYWYpIHJldHVybiBudWxsO1xuICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfR0lUSFVCLCBzdGF0ZTogeyAuLi5zdGF0ZSB9LCBhY3RpdmU6IHRydWUgfSk7XG4gIGFwcC53b3Jrc3BhY2UucmV2ZWFsTGVhZihsZWFmKTtcbiAgaWYgKGZyb20pIGZyb20uZGV0YWNoKCk7XG4gIHJldHVybiBsZWFmO1xufVxuIiwgIi8vIFRoZSB0d28gbGlzdCBzY3JlZW5zOiBwdWxsIHJlcXVlc3RzIGFuZCBjb21taXRzLiBBIHJvdyBvcGVucyB0aGUgaXRlbSBhcyBhbm90aGVyIHNjcmVlbiBvZiB0aGUgc2FtZSB2aWV3LlxuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBhZ28sIHByVG9uZSB9IGZyb20gJy4uL2NvbnRleHQnO1xuaW1wb3J0IHR5cGUgeyBDb21taXRTdW1tYXJ5LCBQdWxsU3VtbWFyeSB9IGZyb20gJy4uL3BhcnNlJztcbmltcG9ydCB0eXBlIHsgU2NyZWVuRW52IH0gZnJvbSAnLi4vdmlldy90eXBlcyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBkcmF3UHVsbHMoZWw6IEhUTUxFbGVtZW50LCBwdWxsczogUHVsbFN1bW1hcnlbXSwgZmlsdGVyOiBzdHJpbmcsIGVudjogU2NyZWVuRW52KTogdm9pZCB7XG4gIGlmICghcHVsbHMubGVuZ3RoKSByZXR1cm4gdm9pZCB1aS5lbXB0eVN0YXRlKGVsLCBgTm8gcHVsbCByZXF1ZXN0cyAoJHtmaWx0ZXJ9KS5gLCB7IHZhcmlhbnQ6ICdwYW5lJyB9KTtcbiAgY29uc3QgZ3JvdXAgPSB1aS5saXN0R3JvdXAoZWwsIHsgdGl0bGU6IGZpbHRlclswXS50b1VwcGVyQ2FzZSgpICsgZmlsdGVyLnNsaWNlKDEpLCBjb3VudDogcHVsbHMubGVuZ3RoIH0pO1xuICBmb3IgKGNvbnN0IHByIG9mIHB1bGxzKSB7XG4gICAgdWkubGlzdFJvdyhncm91cC5ib2R5LCB7XG4gICAgICB0aXRsZTogYCMke3ByLm51bWJlcn0gJHtwci50aXRsZX1gLFxuICAgICAgLy8gVGhlIHN1YiBsaW5lIGlzIGZvciB3aWRlIHBhbmVzOyBuYXJyb3cga2VlcHMgb25lIGxpbmUgcGVyIHJvdy5cbiAgICAgIHN1YjogZW52LmNvbXBhY3QgPyB1bmRlZmluZWQgOiBgJHtwci5hdXRob3J9IFx1MDBCNyAke3ByLmhlYWRSZWZOYW1lfWAsXG4gICAgICBtZXRhOiBhZ28ocHIudXBkYXRlZEF0KSxcbiAgICAgIHN0YXR1czogeyB0ZXh0OiBwci5pc0RyYWZ0ID8gJ2RyYWZ0JyA6IHByLnN0YXRlLnRvTG93ZXJDYXNlKCksIHRvbmU6IHByLmlzRHJhZnQgPyAnZGVmYXVsdCcgOiBwclRvbmUocHIuc3RhdGUpIH0sXG4gICAgICBvbkNsaWNrOiAoKSA9PiBlbnYuZ28oeyBzY3JlZW46ICdwdWxsJywgbnVtYmVyOiBwci5udW1iZXIgfSksXG4gICAgfSk7XG4gIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGRyYXdDb21taXRzKGVsOiBIVE1MRWxlbWVudCwgY29tbWl0czogQ29tbWl0U3VtbWFyeVtdLCBlbnY6IFNjcmVlbkVudik6IHZvaWQge1xuICBpZiAoIWNvbW1pdHMubGVuZ3RoKSByZXR1cm4gdm9pZCB1aS5lbXB0eVN0YXRlKGVsLCAnTm8gY29tbWl0cy4nLCB7IHZhcmlhbnQ6ICdwYW5lJyB9KTtcbiAgY29uc3QgZ3JvdXAgPSB1aS5saXN0R3JvdXAoZWwsIHsgdGl0bGU6ICdDb21taXRzJywgY291bnQ6IGNvbW1pdHMubGVuZ3RoIH0pO1xuICBmb3IgKGNvbnN0IGMgb2YgY29tbWl0cykge1xuICAgIHVpLmxpc3RSb3coZ3JvdXAuYm9keSwge1xuICAgICAgdGl0bGU6IGMuc3ViamVjdCxcbiAgICAgIHN1YjogZW52LmNvbXBhY3QgPyB1bmRlZmluZWQgOiBjLmF1dGhvcixcbiAgICAgIG1ldGE6IGFnbyhjLmRhdGUpLFxuICAgICAgY2hpcHM6IFtjLnNob3J0XSxcbiAgICAgIG9uQ2xpY2s6ICgpID0+IGVudi5nbyh7IHNjcmVlbjogJ2NvbW1pdCcsIHNoYTogYy5zaGEgfSksXG4gICAgfSk7XG4gIH1cbn1cbiIsICIvLyBUaGUgaXRlbSBzY3JlZW5zOiBvbmUgcHVsbCByZXF1ZXN0IG9yIG9uZSBjb21taXQuIFdpZGU6IHR3byBjb2x1bW5zIHRoYXQgc2Nyb2xsIG9uIHRoZWlyIG93bi5cbi8vIE5hcnJvdzogb25lIGNvbHVtbiwgd2l0aCBGYWN0cyBhbmQgQ2hlY2tzIGZvbGRlZCBpbnRvIGEgZGlzY2xvc3VyZSBhYm92ZSB0aGUgZGVzY3JpcHRpb24uXG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGFnbywgcHJUb25lIH0gZnJvbSAnLi4vY29udGV4dCc7XG5pbXBvcnQgdHlwZSB7IENvbW1pdERldGFpbCwgUHVsbERldGFpbCB9IGZyb20gJy4uL3BhcnNlJztcbmltcG9ydCB0eXBlIHsgU2NyZWVuRW52IH0gZnJvbSAnLi4vdmlldy90eXBlcyc7XG5pbXBvcnQgeyByZW5kZXJDb21taXRCb2R5LCByZW5kZXJQdWxsQm9keSB9IGZyb20gJy4vZGV0YWlsLWJvZHknO1xuXG5leHBvcnQgdHlwZSBJdGVtID0geyBraW5kOiAncHVsbCc7IGRhdGE6IFB1bGxEZXRhaWwgfSB8IHsga2luZDogJ2NvbW1pdCc7IGRhdGE6IENvbW1pdERldGFpbCB9O1xuXG5leHBvcnQgZnVuY3Rpb24gZHJhd0l0ZW0oZWw6IEhUTUxFbGVtZW50LCBpdGVtOiBJdGVtLCBlbnY6IFNjcmVlbkVudik6IHZvaWQge1xuICBjb25zdCB3cmFwID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLXNwbGl0LXdyYXAnIH0pO1xuICBjb25zdCBzcGxpdCA9IHdyYXAuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLXNwbGl0JyB9KTtcbiAgaWYgKGVudi5jb21wYWN0KSB7XG4gICAgLy8gT25lIGNvbHVtbjogdGl0bGUgYW5kIG1ldGEsIEZhY3RzIGFuZCBDaGVja3MgaW4gYSBjbG9zZWQgZGlzY2xvc3VyZSwgdGhlbiB0aGUgY29udGVudC5cbiAgICBzcGxpdC5hZGRDbGFzcygnaXMtY29tcGFjdCcpO1xuICAgIGNvbnN0IG1haW4gPSBzcGxpdC5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItbWFpbicgfSk7XG4gICAgZHJhd0hlYWQobWFpbiwgaXRlbSk7XG4gICAgY29uc3QgZm9sZCA9IHVpLmRpc2Nsb3N1cmUobWFpbiwge1xuICAgICAgdGl0bGU6ICdGYWN0cyBhbmQgY2hlY2tzJyxcbiAgICAgIG9wZW46IGVudi5rZXB0LmhhcygnZmFjdHMnKSxcbiAgICAgIG9uVG9nZ2xlOiAob3BlbikgPT4ge1xuICAgICAgICBmb2xkLnNldE9wZW4ob3Blbik7XG4gICAgICAgIGlmIChvcGVuKSBlbnYua2VwdC5zZXQoJ2ZhY3RzJywgMSk7XG4gICAgICAgIGVsc2UgZW52LmtlcHQuZGVsZXRlKCdmYWN0cycpO1xuICAgICAgfSxcbiAgICB9KTtcbiAgICBmaWxsKGZvbGQuYm9keSwgbWFpbi5jcmVhdGVEaXYoKSwgaXRlbSwgZW52KTtcbiAgICBlbnYuc2Nyb2xsQXJlYShtYWluLCAnbWFpbicpO1xuICAgIHJldHVybjtcbiAgfVxuICBjb25zdCBzaWRlID0gc3BsaXQuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLXNpZGUnIH0pO1xuICBjb25zdCBtYWluID0gc3BsaXQuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLW1haW4nIH0pO1xuICBkcmF3SGVhZChtYWluLCBpdGVtKTtcbiAgZmlsbChzaWRlLCBtYWluLCBpdGVtLCBlbnYpO1xuICBlbnYuc2Nyb2xsQXJlYShzaWRlLCAnc2lkZScpO1xuICBlbnYuc2Nyb2xsQXJlYShtYWluLCAnbWFpbicpO1xufVxuXG5mdW5jdGlvbiBmaWxsKHNpZGU6IEhUTUxFbGVtZW50LCBtYWluOiBIVE1MRWxlbWVudCwgaXRlbTogSXRlbSwgZW52OiBTY3JlZW5FbnYpOiB2b2lkIHtcbiAgaWYgKGl0ZW0ua2luZCA9PT0gJ3B1bGwnKSByZW5kZXJQdWxsQm9keShzaWRlLCBtYWluLCBpdGVtLmRhdGEsIGVudik7XG4gIGVsc2UgcmVuZGVyQ29tbWl0Qm9keShzaWRlLCBtYWluLCBpdGVtLmRhdGEsIGVudi5tZCk7XG59XG5cbmZ1bmN0aW9uIGRyYXdIZWFkKGVsOiBIVE1MRWxlbWVudCwgaXRlbTogSXRlbSk6IHZvaWQge1xuICBjb25zdCBoZWFkID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLWhlYWQnIH0pO1xuICBpZiAoaXRlbS5raW5kID09PSAncHVsbCcpIHtcbiAgICBjb25zdCBwciA9IGl0ZW0uZGF0YTtcbiAgICBoZWFkLmNyZWF0ZUVsKCdoMicsIHsgY2xzOiAnZ2l0aHViLXRpdGxlJywgdGV4dDogcHIudGl0bGUgfSk7XG4gICAgaGVhZC5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItbWV0YScsIHRleHQ6IGAke3ByLmF1dGhvcn0gXHUwMEI3IHVwZGF0ZWQgJHthZ28ocHIudXBkYXRlZEF0KX0gXHUwMEI3ICR7cHIuaGVhZFJlZk5hbWV9IFx1MjE5MiAke3ByLmJhc2VSZWZOYW1lfWAgfSk7XG4gIH0gZWxzZSB7XG4gICAgY29uc3QgYyA9IGl0ZW0uZGF0YTtcbiAgICBoZWFkLmNyZWF0ZUVsKCdoMicsIHsgY2xzOiAnZ2l0aHViLXRpdGxlJywgdGV4dDogYy5zdWJqZWN0IH0pO1xuICAgIGhlYWQuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLW1ldGEnLCB0ZXh0OiBgJHtjLnNob3J0fSBcdTAwQjcgJHtjLmF1dGhvcn0gXHUwMEI3ICR7YWdvKGMuZGF0ZSl9YCB9KTtcbiAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gaXRlbVRvb2xiYXIoaXRlbTogSXRlbSwgY29tcGFjdDogYm9vbGVhbik6IHsgc3RhdHVzPzogeyB0ZXh0OiBzdHJpbmc7IHRvbmU6IFJldHVyblR5cGU8dHlwZW9mIHByVG9uZT4gfTsgdGl0bGU6IHN0cmluZyB9IHtcbiAgaWYgKGl0ZW0ua2luZCA9PT0gJ3B1bGwnKSB7XG4gICAgY29uc3QgcHIgPSBpdGVtLmRhdGE7XG4gICAgcmV0dXJuIHsgc3RhdHVzOiB7IHRleHQ6IHByLmlzRHJhZnQgPyAnZHJhZnQnIDogcHIuc3RhdGUudG9Mb3dlckNhc2UoKSwgdG9uZTogcHIuaXNEcmFmdCA/ICdkZWZhdWx0JyA6IHByVG9uZShwci5zdGF0ZSkgfSwgdGl0bGU6IGNvbXBhY3QgPyBgIyR7cHIubnVtYmVyfWAgOiBgIyR7cHIubnVtYmVyfSAke3ByLnRpdGxlfWAgfTtcbiAgfVxuICByZXR1cm4geyB0aXRsZTogaXRlbS5kYXRhLnNob3J0IH07XG59XG4iLCAiLy8gVGhlIHR3byBjb2x1bW5zIG9mIHRoZSBkZXRhaWwgdmlldzogdGhlIHNpZGUgcmFpbCAoZmFjdHMsIGNoZWNrcykgYW5kIHRoZSBtYWluIGNvbnRlbnQgKGRlc2NyaXB0aW9uLCBmaWxlcywgY29tbWVudHMpLlxuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgdHlwZSB7IE1hcmtkb3duIH0gZnJvbSAnLi4vbWFya2Rvd24nO1xuaW1wb3J0IHR5cGUgeyBDb21taXREZXRhaWwsIFB1bGxEZXRhaWwgfSBmcm9tICcuLi9wYXJzZSc7XG5pbXBvcnQgeyBhZ28sIGNoZWNrVG9uZSB9IGZyb20gJy4uL2NvbnRleHQnO1xuaW1wb3J0IHR5cGUgeyBTY3JlZW5FbnYgfSBmcm9tICcuLi92aWV3L3R5cGVzJztcbmltcG9ydCB7IGRyYXdGaWxlcyB9IGZyb20gJy4vZmlsZXMnO1xuXG5leHBvcnQgZnVuY3Rpb24gcmVuZGVyUHVsbEJvZHkoc2lkZTogSFRNTEVsZW1lbnQsIG1haW46IEhUTUxFbGVtZW50LCBwcjogUHVsbERldGFpbCwgZW52OiBTY3JlZW5FbnYpOiB2b2lkIHtcbiAgY29uc3QgeyBtZCB9ID0gZW52O1xuICB1aS5rZXlWYWx1ZShzaWRlLCBbXG4gICAgeyBrZXk6ICdDaGFuZ2VzJywgdmFsdWU6IGArJHtwci5hZGRpdGlvbnN9IFx1MjIxMiR7cHIuZGVsZXRpb25zfWAgfSxcbiAgICB7IGtleTogJ0ZpbGVzJywgdmFsdWU6IGAke3ByLmNoYW5nZWRGaWxlc31gIH0sXG4gICAgeyBrZXk6ICdVcGRhdGVkJywgdmFsdWU6IGFnbyhwci51cGRhdGVkQXQpIH0sXG4gIF0pO1xuICBpZiAocHIuY2hlY2tzLmxlbmd0aCkge1xuICAgIGNvbnN0IGdyb3VwID0gdWkubGlzdEdyb3VwKHNpZGUsIHsgdGl0bGU6ICdDaGVja3MnLCBjb3VudDogcHIuY2hlY2tzLmxlbmd0aCB9KTtcbiAgICBmb3IgKGNvbnN0IGMgb2YgcHIuY2hlY2tzKSB7XG4gICAgICB1aS5saXN0Um93KGdyb3VwLmJvZHksIHsgdGl0bGU6IGMubmFtZSwgc3RhdHVzOiB7IHRleHQ6IGMuY29uY2x1c2lvbi50b0xvd2VyQ2FzZSgpIHx8ICdwZW5kaW5nJywgdG9uZTogY2hlY2tUb25lKGMuY29uY2x1c2lvbikgfSB9KTtcbiAgICB9XG4gIH1cblxuICB1aS5zZWN0aW9uSGVhZGluZyhtYWluLCB7IHRpdGxlOiAnRGVzY3JpcHRpb24nLCBsZXZlbDogMyB9KTtcbiAgbWQobWFpbi5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItbWQnIH0pLCBwci5ib2R5LnRyaW0oKSB8fCAnTm8gZGVzY3JpcHRpb24uJyk7XG5cbiAgZHJhd0ZpbGVzKG1haW4sIHByLCBlbnYpO1xuXG4gIHVpLnNlY3Rpb25IZWFkaW5nKG1haW4sIHsgdGl0bGU6ICdDb21tZW50cycsIGxldmVsOiAzLCBleHRyYTogYCR7cHIuY29tbWVudHMubGVuZ3RofWAgfSk7XG4gIGlmICghcHIuY29tbWVudHMubGVuZ3RoKSByZXR1cm4gdm9pZCB1aS5lbXB0eVN0YXRlKG1haW4sICdObyBjb21tZW50cyB5ZXQuJywgeyB2YXJpYW50OiAnaW5saW5lJyB9KTtcbiAgY29uc3QgdGhyZWFkID0gdWkudGhyZWFkKG1haW4pO1xuICBmb3IgKGNvbnN0IGMgb2YgcHIuY29tbWVudHMpIHtcbiAgICBjb25zdCBjYXJkID0gdWkuY2FyZCh0aHJlYWQuZW50cnkoKS5lbCwgeyB0aXRsZTogYCR7Yy5hdXRob3J9IFx1MDBCNyAke2FnbyhjLmNyZWF0ZWRBdCl9YCwgY29tcGFjdDogdHJ1ZSB9KTtcbiAgICBtZChjYXJkLmJvZHkuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLW1kJyB9KSwgYy5ib2R5LnRyaW0oKSk7XG4gIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJlbmRlckNvbW1pdEJvZHkoc2lkZTogSFRNTEVsZW1lbnQsIG1haW46IEhUTUxFbGVtZW50LCBjOiBDb21taXREZXRhaWwsIG1kOiBNYXJrZG93bik6IHZvaWQge1xuICB1aS5rZXlWYWx1ZShzaWRlLCBbXG4gICAgeyBrZXk6ICdDb21taXQnLCB2YWx1ZTogYy5zaGEgfSxcbiAgICB7IGtleTogJ0F1dGhvcicsIHZhbHVlOiBgJHtjLmF1dGhvcn1gIH0sXG4gICAgeyBrZXk6ICdFbWFpbCcsIHZhbHVlOiBjLmVtYWlsIH0sXG4gICAgeyBrZXk6ICdEYXRlJywgdmFsdWU6IGFnbyhjLmRhdGUpIH0sXG4gIF0pO1xuICAvLyBgZ2l0IHNob3cgLS1zdGF0YCBsaW5lcyBhcmUgXCJwYXRoIHwgNCArKy0tXCIsIHRoZW4gYSBzdW1tYXJ5IGxpbmUgXCIyIGZpbGVzIGNoYW5nZWQsIC4uLlwiLlxuICBjb25zdCBsaW5lcyA9IGMuc3RhdC5zcGxpdCgnXFxuJykuZmlsdGVyKChsKSA9PiBsLnRyaW0oKSk7XG4gIGNvbnN0IGZpbGVzID0gbGluZXMuZmlsdGVyKChsKSA9PiBsLmluY2x1ZGVzKCd8JykpO1xuICBpZiAoZmlsZXMubGVuZ3RoKSB7XG4gICAgY29uc3QgZ3JvdXAgPSB1aS5saXN0R3JvdXAoc2lkZSwgeyB0aXRsZTogJ0ZpbGVzIGNoYW5nZWQnLCBjb3VudDogZmlsZXMubGVuZ3RoIH0pO1xuICAgIGZvciAoY29uc3QgbGluZSBvZiBmaWxlcykge1xuICAgICAgY29uc3QgW25hbWUsIGNoYW5nZV0gPSBsaW5lLnNwbGl0KCd8Jyk7XG4gICAgICB1aS5saXN0Um93KGdyb3VwLmJvZHksIHsgdGl0bGU6IG5hbWUudHJpbSgpLCBtZXRhOiBjaGFuZ2UudHJpbSgpIH0pO1xuICAgIH1cbiAgfVxuXG4gIHVpLnNlY3Rpb25IZWFkaW5nKG1haW4sIHsgdGl0bGU6ICdNZXNzYWdlJywgbGV2ZWw6IDMgfSk7XG4gIG1kKG1haW4uY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLW1kJyB9KSwgYy5ib2R5IHx8IGMuc3ViamVjdCk7XG59XG4iLCAiLy8gVGhlIEZpbGVzIHBhcnQgb2YgYSBwdWxsIHJlcXVlc3Q6IG9uZSBjbG9zZWQgcm93IHBlciBmaWxlLCBpdHMgbGluZXMgZHJhd24gd2hlbiBpdCBpcyBmaXJzdCBvcGVuZWQuXG4vLyBOYW1lcyBhbmQgbGluZXMgYXJlIG90aGVyIHBlb3BsZSdzIHRleHQ6IGRyYXduIGFzIHRleHQgb25seS5cbmltcG9ydCB7IHNldEljb24sIHNldFRvb2x0aXAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IHBhcnNlRGlmZiB9IGZyb20gJy4uLy4uLy4uL2NoYW5nZXMvc3JjL2xpbmVzJztcbmltcG9ydCB7IGN1dERpZmYsIHR5cGUgRmlsZVBhcnQgfSBmcm9tICcuLi9kaWZmLWZpbGVzJztcbmltcG9ydCB0eXBlIHsgUHVsbERldGFpbCwgUHVsbEZpbGUgfSBmcm9tICcuLi9wYXJzZSc7XG5pbXBvcnQgdHlwZSB7IFNjcmVlbkVudiB9IGZyb20gJy4uL3ZpZXcvdHlwZXMnO1xuXG4vKiogSG93IG1hbnkgZmlsZXMgR2l0SHViIGlzIGFza2VkIGZvci4gKi9cbmNvbnN0IExJU1RFRCA9IDEwMDtcbi8qKiBIb3cgbWFueSBmaWxlcyBhcmUgZHJhd24gYXQgZmlyc3Q7IGEgYnV0dG9uIHVuZGVyIHRoZW0gZHJhd3MgYXMgbWFueSBhZ2Fpbi4gKi9cbmNvbnN0IEZJTEVTID0gNTA7XG4vKiogSG93IG1hbnkgbGluZXMgb2YgYSBmaWxlIGFyZSBkcmF3biBhdCBmaXJzdC4gKi9cbmNvbnN0IExJTkVTID0gMjAwO1xuXG5jb25zdCBJQ09OOiBSZWNvcmQ8c3RyaW5nLCB7IGljb246IHN0cmluZzsgbGFiZWw6IHN0cmluZyB9PiA9IHtcbiAgYWRkZWQ6IHsgaWNvbjogJ2ZpbGUtcGx1cycsIGxhYmVsOiAnTmV3JyB9LFxuICByZW1vdmVkOiB7IGljb246ICdmaWxlLW1pbnVzJywgbGFiZWw6ICdEZWxldGVkJyB9LFxuICByZW5hbWVkOiB7IGljb246ICdmaWxlLXN5bWxpbmsnLCBsYWJlbDogJ1JlbmFtZWQnIH0sXG4gIGNvcGllZDogeyBpY29uOiAnZmlsZS1zeW1saW5rJywgbGFiZWw6ICdDb3BpZWQnIH0sXG59O1xuY29uc3QgQ0hBTkdFRCA9IHsgaWNvbjogJ2ZpbGUtcGVuJywgbGFiZWw6ICdDaGFuZ2VkJyB9O1xuXG5leHBvcnQgZnVuY3Rpb24gZHJhd0ZpbGVzKG1haW46IEhUTUxFbGVtZW50LCBwcjogUHVsbERldGFpbCwgZW52OiBTY3JlZW5FbnYpOiB2b2lkIHtcbiAgdWkuc2VjdGlvbkhlYWRpbmcobWFpbiwgeyB0aXRsZTogJ0ZpbGVzJywgbGV2ZWw6IDMsIGV4dHJhOiBgJHtwci5maWxlcy5sZW5ndGh9YCB9KTtcbiAgaWYgKCFwci5maWxlcy5sZW5ndGgpIHJldHVybiB2b2lkIHVpLmVtcHR5U3RhdGUobWFpbiwgJ05vIGZpbGVzIGNoYW5nZWQuJywgeyB2YXJpYW50OiAnaW5saW5lJyB9KTtcbiAgY29uc3QgcGFydHMgPSBjdXREaWZmKHByLmRpZmYsIHByLmZpbGVzLCBwci5kaWZmVHJ1bmNhdGVkKTtcbiAgY29uc3QgbGlzdCA9IG1haW4uY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLWZpbGVzJyB9KTtcbiAgY29uc3QgZHJhdyA9IChmcm9tOiBudW1iZXIpID0+IHtcbiAgICBjb25zdCB0byA9IE1hdGgubWF4KGZyb20gKyBGSUxFUywgZW52LmtlcHQuZ2V0KCdmaWxlcycpID8/IDApO1xuICAgIGZvciAoY29uc3QgZmlsZSBvZiBwci5maWxlcy5zbGljZShmcm9tLCB0bykpIGRyYXdGaWxlKGxpc3QsIHByLCBmaWxlLCBwYXJ0cy5nZXQoZmlsZS5wYXRoKSwgZW52KTtcbiAgICBjb25zdCBsZWZ0ID0gcHIuZmlsZXMubGVuZ3RoIC0gdG87XG4gICAgaWYgKGxlZnQgPD0gMCkgcmV0dXJuO1xuICAgIGNvbnN0IG1vcmUgPSB1aS5idXR0b24obGlzdCwge1xuICAgICAgdGV4dDogYFNob3cgJHtNYXRoLm1pbihGSUxFUywgbGVmdCl9IG1vcmUgJHtsZWZ0ID09PSAxID8gJ2ZpbGUnIDogJ2ZpbGVzJ31gLFxuICAgICAgaWNvbjogJ2NoZXZyb24tZG93bicsXG4gICAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICAgIG1vcmUuZWwucmVtb3ZlKCk7XG4gICAgICAgIGVudi5rZXB0LnNldCgnZmlsZXMnLCB0byArIEZJTEVTKTtcbiAgICAgICAgZHJhdyh0byk7XG4gICAgICAgIGxpc3QucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJy5oZWwtY2FyZC1oZWFkJylbdG9dPy5mb2N1cyh7IHByZXZlbnRTY3JvbGw6IHRydWUgfSk7XG4gICAgICB9LFxuICAgIH0pO1xuICAgIG1vcmUuZWwuYWRkQ2xhc3MoJ2dpdGh1Yi1maWxlcy1tb3JlJyk7XG4gIH07XG4gIGRyYXcoMCk7XG4gIGlmIChwci5maWxlcy5sZW5ndGggPT09IExJU1RFRCkgbWFpbi5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItbm90ZScsIHRleHQ6IGBUaGUgZmlyc3QgJHtMSVNURUR9IGZpbGVzIGFyZSBsaXN0ZWQuYCB9KTtcbn1cblxuZnVuY3Rpb24gZHJhd0ZpbGUobGlzdDogSFRNTEVsZW1lbnQsIHByOiBQdWxsRGV0YWlsLCBmaWxlOiBQdWxsRmlsZSwgcGFydDogRmlsZVBhcnQgfCB1bmRlZmluZWQsIGVudjogU2NyZWVuRW52KTogdm9pZCB7XG4gIGNvbnN0IGNvdW50cyA9IGArJHtmaWxlLmFkZGl0aW9uc30gXHUyMjEyJHtmaWxlLmRlbGV0aW9uc31gO1xuICBjb25zdCBjbG9zZWQgPSBwYXJ0Py5pcyA9PT0gJ2JpbmFyeScgPyAnTm90IHRleHQnIDogcGFydD8uaXMgPT09ICdjdXQnID8gYCR7Y291bnRzfSBcdTAwQjcgVG9vIGxhcmdlIHRvIHNob3cgaGVyZWAgOiAnJztcbiAgY29uc3Qga2V5ID0gYGZpbGU6JHtmaWxlLnBhdGh9YDtcbiAgbGV0IGRyYXduID0gZmFsc2U7XG4gIGNvbnN0IGNhcmQgPSB1aS5kaXNjbG9zdXJlKGxpc3QsIHtcbiAgICB0aXRsZTogZmlsZS5wYXRoLFxuICAgIGNvbXBhY3Q6IHRydWUsXG4gICAgc3VtbWFyeTogY2xvc2VkIHx8IGNvdW50cyxcbiAgICBvcGVuOiAhY2xvc2VkICYmIGVudi5rZXB0LmhhcyhrZXkpLFxuICAgIG9uVG9nZ2xlOiAob3BlbikgPT4ge1xuICAgICAgaWYgKGNsb3NlZCkgcmV0dXJuO1xuICAgICAgY2FyZC5zZXRPcGVuKG9wZW4pO1xuICAgICAgaWYgKCFvcGVuKSByZXR1cm4gdm9pZCBlbnYua2VwdC5kZWxldGUoa2V5KTtcbiAgICAgIGVudi5rZXB0LnNldChrZXksIGVudi5rZXB0LmdldChrZXkpID8/IExJTkVTKTtcbiAgICAgIGZpbGwoKTtcbiAgICB9LFxuICB9KTtcbiAgY2FyZC50aXRsZUVsLnNldEF0dHIoJ3RpdGxlJywgZmlsZS5wYXRoKTtcbiAgY29uc3QgeyBpY29uLCBsYWJlbCB9ID0gSUNPTltmaWxlLnN0YXR1c10gPz8gQ0hBTkdFRDtcbiAgY29uc3Qgc2F5cyA9IHBhcnQ/LmlzID09PSAndGV4dCcgJiYgcGFydC5mcm9tID8gYFJlbmFtZWQgZnJvbSAke3BhcnQuZnJvbX1gIDogbGFiZWw7XG4gIGNvbnN0IHNpZ24gPSBjYXJkLmxlYWQuY3JlYXRlU3Bhbih7IGF0dHI6IHsgcm9sZTogJ2ltZycsICdhcmlhLWxhYmVsJzogc2F5cyB9IH0pO1xuICBzZXRJY29uKHNpZ24sIGljb24pO1xuICBzZXRUb29sdGlwKHNpZ24sIHNheXMpO1xuXG4gIGNvbnN0IGZpbGwgPSAoKSA9PiB7XG4gICAgaWYgKGRyYXduKSByZXR1cm47XG4gICAgZHJhd24gPSB0cnVlO1xuICAgIGlmIChwYXJ0Py5pcyAhPT0gJ3RleHQnKSByZXR1cm4gdm9pZCBjYXJkLmJvZHkuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLW5vdGUnLCB0ZXh0OiAnR2l0SHViIHNlbnQgbm8gbGluZXMgZm9yIHRoaXMgZmlsZS4nIH0pO1xuICAgIGlmIChwYXJ0LmZyb20pIGNhcmQuYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItbm90ZScsIHRleHQ6IGBSZW5hbWVkIGZyb20gJHtwYXJ0LmZyb219YCB9KTtcbiAgICAvLyBHaXRIdWIgZG9lcyBub3Qgc2F5IGhvdyBsb25nIHRoZSBmaWxlIGlzLCBzbyBub3RoaW5nIHN0YW5kcyBmb3IgdGhlIGxpbmVzIGFmdGVyIHRoZSBsYXN0IGNoYW5nZS5cbiAgICBjb25zdCBsaW5lcyA9IHBhcnNlRGlmZihwYXJ0LmRpZmYsIDApID8/IFtdO1xuICAgIGlmIChsaW5lcy5zb21lKChsKSA9PiBsLmtpbmQgIT09ICdnYXAnKSkge1xuICAgICAgY29uc3QgY29kZSA9IGNhcmQuYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItY29kZScgfSk7XG4gICAgICB1aS5kaWZmKGNvZGUsIGxpbmVzLCB7IGxhYmVsOiBgQ2hhbmdlZCBsaW5lcywgJHtmaWxlLnBhdGh9YCwgbGltaXQ6IE1hdGgubWF4KExJTkVTLCBlbnYua2VwdC5nZXQoa2V5KSA/PyAwKSB9KTtcbiAgICAgIC8vIFdoYXQgXCJzaG93IG1vcmUgbGluZXNcIiBicm91Z2h0IHN0YXlzIGFmdGVyIGEgcmVkcmF3LlxuICAgICAgY29kZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IGVudi5rZXB0LmhhcyhrZXkpICYmIGVudi5rZXB0LnNldChrZXksIGNvZGUucXVlcnlTZWxlY3RvckFsbCgnLmhlbC1kaWZmLWxpbmUsIC5oZWwtZGlmZi1nYXAnKS5sZW5ndGgpKTtcbiAgICB9IGVsc2UgaWYgKCFwYXJ0LmZyb20pIHtcbiAgICAgIGNvbnN0IGVtcHR5ID0gZmlsZS5zdGF0dXMgPT09ICdhZGRlZCcgfHwgZmlsZS5zdGF0dXMgPT09ICdyZW1vdmVkJztcbiAgICAgIGNhcmQuYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItbm90ZScsIHRleHQ6IGVtcHR5ID8gJ1RoaXMgZmlsZSBpcyBlbXB0eS4nIDogJ05vIGxpbmVzIGNoYW5nZWQuJyB9KTtcbiAgICB9XG4gIH07XG5cbiAgaWYgKCFjbG9zZWQpIHJldHVybiB2b2lkIChlbnYua2VwdC5oYXMoa2V5KSAmJiBmaWxsKCkpO1xuICAvLyBOb3RoaW5nIHRvIG9wZW4sIHNvIGl0cyBoZWFkIGlzIG5vdCBhIGJ1dHRvbi5cbiAgY2FyZC5lbC5hZGRDbGFzcygnaXMtY2xvc2VkLWZpbGUnKTtcbiAgZm9yIChjb25zdCBhIG9mIFsncm9sZScsICd0YWJpbmRleCcsICdhcmlhLWV4cGFuZGVkJywgJ2FyaWEtY29udHJvbHMnXSkgY2FyZC5oZWFkLnJlbW92ZUF0dHJpYnV0ZShhKTtcbiAgaWYgKHBhcnQ/LmlzICE9PSAnY3V0JyB8fCAhcHIudXJsKSByZXR1cm47XG4gIHVpLmJ1dHRvbihjYXJkLmhlYWQsIHsgaWNvbjogJ2Fycm93LXVwLXJpZ2h0JywgbGFiZWw6ICdPcGVuIG9uIEdpdEh1YicsIHZhcmlhbnQ6ICdpY29uJywgb25DbGljazogKCkgPT4gdm9pZCB3aW5kb3cub3BlbihgJHtwci51cmx9L2ZpbGVzYCkgfSk7XG59XG4iLCAiLy8gVHVybnMgd2hhdCBnaXQgc2F5cyBhYm91dCBvbmUgZmlsZSBpbnRvIHRoZSBsaW5lcyB1aS5kaWZmIGRyYXdzLiBQdXJlLlxuaW1wb3J0IHR5cGUgeyBEaWZmTGluZSwgRGlmZkxpbmVLaW5kIH0gZnJvbSAnaGVsZW5pdGUnO1xuXG4vKiogQSBsaW5lIHdpdGggaXRzIG51bWJlcjogaW4gdGhlIGZpbGUgYXMgaXQgaXMgbm93LCBvciBmb3IgYSByZW1vdmVkIGxpbmUgaW4gdGhlIGZpbGUgYXMgaXQgd2FzLiAqL1xuZXhwb3J0IHR5cGUgTGluZSA9IHsga2luZDogRGlmZkxpbmVLaW5kOyB0ZXh0OiBzdHJpbmc7IG46IG51bWJlciB9IHwgRXh0cmFjdDxEaWZmTGluZSwgeyBraW5kOiAnZ2FwJyB9PjtcblxuLyoqIEEgbG9uZ2VyIGxpbmUsIHN1Y2ggYXMgb25lIG9mIGEgbWluaWZpZWQgZmlsZSwgaXMgY3V0OiBkcmF3aW5nIGl0IHdob2xlIHdvdWxkIGhvbGQgdXAgdGhlIHdpbmRvdy4gKi9cbmNvbnN0IExPTkdFU1QgPSAyMDAwO1xuXG5mdW5jdGlvbiBjbGVhbih0ZXh0OiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBsaW5lID0gdGV4dC5lbmRzV2l0aCgnXFxyJykgPyB0ZXh0LnNsaWNlKDAsIC0xKSA6IHRleHQ7XG4gIHJldHVybiBsaW5lLmxlbmd0aCA+IExPTkdFU1QgPyBgJHtsaW5lLnNsaWNlKDAsIExPTkdFU1QpfVx1MjAyNiAoJHsobGluZS5sZW5ndGggLSBMT05HRVNUKS50b0xvY2FsZVN0cmluZygnZW4nKX0gbW9yZSBjaGFyYWN0ZXJzKWAgOiBsaW5lO1xufVxuXG4vKiogVGhlIGxpbmVzIG9mIGEgdGV4dDsgYSBsaW5lIGVuZCBhdCBpdHMgZW5kIHN0YXJ0cyBubyBsaW5lIG9mIGl0cyBvd24uICovXG5leHBvcnQgZnVuY3Rpb24gc3BsaXQodGV4dDogc3RyaW5nKTogc3RyaW5nW10ge1xuICBpZiAoIXRleHQpIHJldHVybiBbXTtcbiAgY29uc3QgbGluZXMgPSB0ZXh0LnNwbGl0KCdcXG4nKTtcbiAgaWYgKGxpbmVzW2xpbmVzLmxlbmd0aCAtIDFdID09PSAnJykgbGluZXMucG9wKCk7XG4gIHJldHVybiBsaW5lcztcbn1cblxuLyoqIEV2ZXJ5IGxpbmUgb2YgYSBuZXcgb3IgYSBkZWxldGVkIGZpbGUuICovXG5leHBvcnQgY29uc3Qgd2hvbGUgPSAodGV4dDogc3RyaW5nLCBraW5kOiAnYWRkZWQnIHwgJ3JlbW92ZWQnKTogTGluZVtdID0+IHNwbGl0KHRleHQpLm1hcCgobCwgaSkgPT4gKHsga2luZCwgdGV4dDogY2xlYW4obCksIG46IGkgKyAxIH0pKTtcblxuY29uc3QgSFVOSyA9IC9eQEAgLShcXGQrKSg/OiwoXFxkKykpPyBcXCsoXFxkKykoPzosKFxcZCspKT8gQEAvO1xuXG4vKipcbiAqIFRoZSBsaW5lcyBvZiBgZ2l0IGRpZmZgIGZvciBvbmUgZmlsZSwgd2l0aCBhIGdhcCB3aGVyZSBsaW5lcyBhcmUgbGVmdCBvdXQuIGB0b3RhbGAgaXMgaG93IG1hbnkgbGluZXMgdGhlIGZpbGUgaGFzIG5vdyxcbiAqIGZvciB0aGUgZ2FwIGF0IHRoZSBlbmQuIE51bGwgd2hlbiBnaXQgY2FsbHMgdGhlIGZpbGUgYmluYXJ5LlxuICovXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VEaWZmKG91dDogc3RyaW5nLCB0b3RhbDogbnVtYmVyKTogTGluZVtdIHwgbnVsbCB7XG4gIGNvbnN0IGxpbmVzOiBMaW5lW10gPSBbXTtcbiAgY29uc3QgZ2FwID0gKGNvdW50OiBudW1iZXIpID0+IHtcbiAgICBpZiAoY291bnQgPiAwKSBsaW5lcy5wdXNoKHsga2luZDogJ2dhcCcsIGNvdW50IH0pO1xuICB9O1xuICAvKiogVGhlIGZpcnN0IGxpbmUgb2YgdGhlIGZpbGUgYXMgaXQgaXMgbm93IHRoYXQgaXMgbm90IGFjY291bnRlZCBmb3IgeWV0LiAqL1xuICBsZXQgbmV4dCA9IDE7XG4gIC8vIFdoYXQgdGhlIGh1bmsgc3RpbGwgaG9sZHMuIENvdW50aW5nIHRlbGxzIGEgcmVtb3ZlZCBcIi0tIHhcIiBmcm9tIHRoZSBoZWFkIG9mIGEgZmlsZS5cbiAgbGV0IGJlZm9yZSA9IDA7XG4gIGxldCBhZnRlciA9IDA7XG4gIC8vIFRoZSBudW1iZXIgb2YgdGhlIGh1bmsncyBuZXh0IGxpbmUgaW4gdGhlIGZpbGUgYXMgaXQgd2FzIGFuZCBhcyBpdCBpcy5cbiAgbGV0IHdhcyA9IDA7XG4gIGxldCBpcyA9IDA7XG4gIGxldCBodW5rcyA9IDA7XG4gIGZvciAoY29uc3QgbGluZSBvZiBvdXQuc3BsaXQoJ1xcbicpKSB7XG4gICAgaWYgKGJlZm9yZSA+IDAgfHwgYWZ0ZXIgPiAwKSB7XG4gICAgICBjb25zdCBzaWduID0gbGluZVswXTtcbiAgICAgIGlmIChzaWduID09PSAnXFxcXCcpIGNvbnRpbnVlO1xuICAgICAgaWYgKHNpZ24gPT09ICcrJykgYWZ0ZXItLTtcbiAgICAgIGVsc2UgaWYgKHNpZ24gPT09ICctJykgYmVmb3JlLS07XG4gICAgICBlbHNlIHtcbiAgICAgICAgYmVmb3JlLS07XG4gICAgICAgIGFmdGVyLS07XG4gICAgICB9XG4gICAgICBjb25zdCB0ZXh0ID0gY2xlYW4obGluZS5zbGljZSgxKSk7XG4gICAgICBpZiAoc2lnbiA9PT0gJy0nKSBsaW5lcy5wdXNoKHsga2luZDogJ3JlbW92ZWQnLCB0ZXh0LCBuOiB3YXMrKyB9KTtcbiAgICAgIGVsc2Uge1xuICAgICAgICBsaW5lcy5wdXNoKHsga2luZDogc2lnbiA9PT0gJysnID8gJ2FkZGVkJyA6ICdzYW1lJywgdGV4dCwgbjogaXMrKyB9KTtcbiAgICAgICAgaWYgKHNpZ24gIT09ICcrJykgd2FzKys7XG4gICAgICB9XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgY29uc3QgYXQgPSBIVU5LLmV4ZWMobGluZSk7XG4gICAgaWYgKCFhdCkge1xuICAgICAgaWYgKC9eQmluYXJ5IGZpbGVzIC4qIGRpZmZlclxccj8kLy50ZXN0KGxpbmUpKSByZXR1cm4gbnVsbDtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBiZWZvcmUgPSBOdW1iZXIoYXRbMl0gPz8gMSk7XG4gICAgYWZ0ZXIgPSBOdW1iZXIoYXRbNF0gPz8gMSk7XG4gICAgd2FzID0gTnVtYmVyKGF0WzFdKTtcbiAgICBpcyA9IE51bWJlcihhdFszXSk7XG4gICAgLy8gQSBodW5rIHRoYXQgbGVhdmVzIG5vIGxpbmUgbmFtZXMgdGhlIGxpbmUgYmVmb3JlIGl0LlxuICAgIGNvbnN0IHN0YXJ0ID0gTnVtYmVyKGF0WzNdKSArIChhZnRlciA9PT0gMCA/IDEgOiAwKTtcbiAgICBnYXAoc3RhcnQgLSBuZXh0KTtcbiAgICBuZXh0ID0gc3RhcnQgKyBhZnRlcjtcbiAgICBodW5rcysrO1xuICB9XG4gIGlmIChodW5rcykgZ2FwKHRvdGFsIC0gbmV4dCArIDEpO1xuICByZXR1cm4gbGluZXM7XG59XG4iLCAiLy8gQ3V0cyBhIHB1bGwgcmVxdWVzdCdzIHRleHQgaW50byB0aGUgcGFydCBvZiBlYWNoIGxpc3RlZCBmaWxlLiBQdXJlOiBubyBPYnNpZGlhbiBvciBIZWxlbml0ZSBpbXBvcnRzLlxuaW1wb3J0IHR5cGUgeyBQdWxsRmlsZSB9IGZyb20gJy4vcGFyc2UnO1xuXG5leHBvcnQgdHlwZSBGaWxlUGFydCA9XG4gIC8qKiBUaGUgZmlsZSdzIG93biBsaW5lcyBvZiB0aGUgZGlmZiwgYW5kIGl0cyBvbGQgbmFtZSB3aGVuIGl0IHdhcyByZW5hbWVkLiAqL1xuICB8IHsgaXM6ICd0ZXh0JzsgZGlmZjogc3RyaW5nOyBmcm9tPzogc3RyaW5nIH1cbiAgLyoqIEEgZmlsZSBnaXQgZG9lcyBub3Qgc2hvdyBhcyBsaW5lcywgc3VjaCBhcyBhIHBpY3R1cmUuICovXG4gIHwgeyBpczogJ2JpbmFyeScgfVxuICAvKiogVGhlIHRleHQgd2FzIGN1dCBvZmYgYmVmb3JlIHRoZSBmaWxlJ3MgZW5kLiAqL1xuICB8IHsgaXM6ICdjdXQnIH07XG5cbmNvbnN0IEJJTkFSWSA9IC9eKEJpbmFyeSBmaWxlcyAuKiBkaWZmZXJ8R0lUIGJpbmFyeSBwYXRjaClcXHI/JC9tO1xuXG5jb25zdCBFU0NBUEVTOiBSZWNvcmQ8c3RyaW5nLCBudW1iZXI+ID0geyBhOiA3LCBiOiA4LCB0OiA5LCBuOiAxMCwgdjogMTEsIGY6IDEyLCByOiAxMywgJ1wiJzogMzQsICdcXFxcJzogOTIgfTtcblxuLyoqIEEgbmFtZSBhcyBnaXQgd3JpdGVzIGl0OiBxdW90ZWQgd2l0aCBDIGVzY2FwZXMgKGJ5dGVzIG9mIFVURi04IGluIG9jdGFsKSB3aGVuIGl0IGhvbGRzIHVudXN1YWwgY2hhcmFjdGVycy4gKi9cbmV4cG9ydCBmdW5jdGlvbiB1bnF1b3RlKG5hbWU6IHN0cmluZyk6IHN0cmluZyB7XG4gIGlmIChuYW1lLmxlbmd0aCA8IDIgfHwgIW5hbWUuc3RhcnRzV2l0aCgnXCInKSB8fCAhbmFtZS5lbmRzV2l0aCgnXCInKSkgcmV0dXJuIG5hbWU7XG4gIGNvbnN0IGJ5dGVzOiBudW1iZXJbXSA9IFtdO1xuICBjb25zdCBlbmNvZGUgPSBuZXcgVGV4dEVuY29kZXIoKTtcbiAgZm9yIChjb25zdCBtIG9mIG5hbWUuc2xpY2UoMSwgLTEpLm1hdGNoQWxsKC9cXFxcKFswLTddezN9KXxcXFxcKC4pfChbXlxcXFxdKykvZykpIHtcbiAgICBpZiAobVsxXSkgYnl0ZXMucHVzaChwYXJzZUludChtWzFdLCA4KSk7XG4gICAgZWxzZSBpZiAobVsyXSkgYnl0ZXMucHVzaChFU0NBUEVTW21bMl1dID8/IG1bMl0uY2hhckNvZGVBdCgwKSk7XG4gICAgZWxzZSBieXRlcy5wdXNoKC4uLmVuY29kZS5lbmNvZGUobVszXSkpO1xuICB9XG4gIHJldHVybiBuZXcgVGV4dERlY29kZXIoKS5kZWNvZGUobmV3IFVpbnQ4QXJyYXkoYnl0ZXMpKTtcbn1cblxuLyoqIFRoZSBuYW1lIG9uIGEgYC0tLWAgb3IgYCsrK2AgbGluZSwgd2l0aG91dCBpdHMgYGEvYCBvciBgYi9gOyBudWxsIGZvciAvZGV2L251bGwuIEEgbmFtZSB3aXRoIGEgc3BhY2UgZW5kcyBpbiBhIHRhYi4gKi9cbmZ1bmN0aW9uIHNpZGVOYW1lKHJlc3Q6IHN0cmluZyk6IHN0cmluZyB8IG51bGwge1xuICBjb25zdCBuYW1lID0gdW5xdW90ZShyZXN0LnJlcGxhY2UoL1xcdC4qJC8sICcnKS5yZXBsYWNlKC9cXHIkLywgJycpKTtcbiAgcmV0dXJuIG5hbWUgPT09ICcvZGV2L251bGwnID8gbnVsbCA6IG5hbWUucmVwbGFjZSgvXlthYl1cXC8vLCAnJyk7XG59XG5cbi8qKiBUaGUgbmFtZXMgYSBzZWN0aW9uJ3MgaGVhZCBnaXZlczogdGhlIGZpbGUncyBuYW1lIG5vdywgYW5kIHRoZSBvbmUgYmVmb3JlIGEgcmVuYW1lLiAqL1xuZnVuY3Rpb24gbmFtZXNPZihzZWN0aW9uOiBzdHJpbmcsIGxpc3RlZDogUmVhZG9ubHlTZXQ8c3RyaW5nPik6IHsgcGF0aDogc3RyaW5nOyBmcm9tPzogc3RyaW5nIH0ge1xuICAvLyBPbmx5IHRoZSBoZWFkLCB1cCB0byB0aGUgZmlyc3QgaHVuazogYSBsaW5lIG9mIHRoZSBmaWxlIGNhbiBsb29rIGxpa2UgYW55IG9mIHRoZXNlLlxuICBjb25zdCBhdCA9IHNlY3Rpb24uaW5kZXhPZignXFxuQEAgJyk7XG4gIGNvbnN0IGhlYWQgPSBhdCA8IDAgPyBzZWN0aW9uIDogc2VjdGlvbi5zbGljZSgwLCBhdCk7XG4gIGNvbnN0IGxpbmUgPSAoc3RhcnQ6IHN0cmluZykgPT4gbmV3IFJlZ0V4cChgXiR7c3RhcnR9ICguKj8pXFxcXHI/JGAsICdtJykuZXhlYyhoZWFkKT8uWzFdO1xuICBjb25zdCByZW5hbWVkID0gbGluZSgncmVuYW1lIHRvJykgPz8gbGluZSgnY29weSB0bycpO1xuICBpZiAocmVuYW1lZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgY29uc3QgZnJvbSA9IGxpbmUoJ3JlbmFtZSBmcm9tJyk7XG4gICAgcmV0dXJuIHsgcGF0aDogdW5xdW90ZShyZW5hbWVkKSwgZnJvbTogZnJvbSA9PT0gdW5kZWZpbmVkID8gdW5kZWZpbmVkIDogdW5xdW90ZShmcm9tKSB9O1xuICB9XG4gIGNvbnN0IG5vdyA9IGxpbmUoJ1xcXFwrXFxcXCtcXFxcKycpO1xuICBjb25zdCB3YXMgPSBsaW5lKCctLS0nKTtcbiAgY29uc3Qgc2lkZSA9IChub3cgPT09IHVuZGVmaW5lZCA/IG51bGwgOiBzaWRlTmFtZShub3cpKSA/PyAod2FzID09PSB1bmRlZmluZWQgPyBudWxsIDogc2lkZU5hbWUod2FzKSk7XG4gIGlmIChzaWRlICE9PSBudWxsKSByZXR1cm4geyBwYXRoOiBzaWRlIH07XG4gIC8vIE5vIHN1Y2ggbGluZXMgKG5vdCB0ZXh0LCBhbiBlbXB0eSBmaWxlLCBhIG1vZGUgY2hhbmdlKTogb25seSBgZGlmZiAtLWdpdCBhL3ggYi94YCBuYW1lcyBpdC5cbiAgY29uc3QgYm90aCA9IC9eZGlmZiAtLWdpdCAoLio/KVxccj8oPzpcXG58JCkvLmV4ZWMoaGVhZCk/LlsxXSA/PyAnJztcbiAgY29uc3QgcXVvdGVkID0gLyAoXCJiXFwvKD86W15cIlxcXFxdfFxcXFwuKSpcIikkLy5leGVjKGJvdGgpPy5bMV07XG4gIGlmIChxdW90ZWQpIHJldHVybiB7IHBhdGg6IHVucXVvdGUocXVvdGVkKS5zbGljZSgyKSB9O1xuICAvLyBOYW1lcyBtYXkgaG9sZCBcIiBiL1wiLCBzbyB0aGUgbG9uZ2VzdCBsaXN0ZWQgbmFtZSB0aGUgbGluZSBlbmRzIHdpdGggaXMgdGhlIG9uZS5cbiAgbGV0IHBhdGggPSAnJztcbiAgZm9yIChjb25zdCBwIG9mIGxpc3RlZCkgaWYgKHAubGVuZ3RoID4gcGF0aC5sZW5ndGggJiYgYm90aC5lbmRzV2l0aChgIGIvJHtwfWApKSBwYXRoID0gcDtcbiAgcmV0dXJuIHsgcGF0aCB9O1xufVxuXG4vKiogRWFjaCBsaXN0ZWQgZmlsZSdzIHBhcnQgb2YgdGhlIGRpZmYsIGJ5IGl0cyBwYXRoLiBBIGZpbGUgdGhlIHRleHQgZG9lcyBub3QgaG9sZCBpcyBsZWZ0IG91dCwgb3IgXCJjdXRcIiB3aGVuIGl0IHdhcyBjdXQgb2ZmLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGN1dERpZmYoZGlmZjogc3RyaW5nLCBmaWxlczogcmVhZG9ubHkgUHVsbEZpbGVbXSwgdHJ1bmNhdGVkOiBib29sZWFuKTogTWFwPHN0cmluZywgRmlsZVBhcnQ+IHtcbiAgY29uc3QgbGlzdGVkID0gbmV3IFNldChmaWxlcy5tYXAoKGYpID0+IGYucGF0aCkpO1xuICBjb25zdCBzZWN0aW9ucyA9IGRpZmYuc3BsaXQoL14oPz1kaWZmIC0tZ2l0ICkvbSkuZmlsdGVyKChzKSA9PiBzLnN0YXJ0c1dpdGgoJ2RpZmYgLS1naXQgJykpO1xuICAvLyBXaGVyZSB0aGUgdGV4dCB3YXMgY3V0IG9mZiwgaXRzIGxhc3Qgc2VjdGlvbiBpcyBub3Qgd2hvbGUsIGhvd2V2ZXIgaXQgZW5kcy5cbiAgaWYgKHRydW5jYXRlZCkgc2VjdGlvbnMucG9wKCk7XG4gIGNvbnN0IHBhcnRzID0gbmV3IE1hcDxzdHJpbmcsIEZpbGVQYXJ0PigpO1xuICBmb3IgKGNvbnN0IHNlY3Rpb24gb2Ygc2VjdGlvbnMpIHtcbiAgICBjb25zdCB7IHBhdGgsIGZyb20gfSA9IG5hbWVzT2Yoc2VjdGlvbiwgbGlzdGVkKTtcbiAgICBpZiAoIWxpc3RlZC5oYXMocGF0aCkpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGF0ID0gc2VjdGlvbi5pbmRleE9mKCdcXG5AQCAnKTtcbiAgICBjb25zdCBiaW5hcnkgPSBCSU5BUlkudGVzdChhdCA8IDAgPyBzZWN0aW9uIDogc2VjdGlvbi5zbGljZSgwLCBhdCkpO1xuICAgIHBhcnRzLnNldChwYXRoLCBiaW5hcnkgPyB7IGlzOiAnYmluYXJ5JyB9IDogeyBpczogJ3RleHQnLCBkaWZmOiBzZWN0aW9uLCBmcm9tIH0pO1xuICB9XG4gIGlmICh0cnVuY2F0ZWQpIGZvciAoY29uc3QgZiBvZiBmaWxlcykgaWYgKCFwYXJ0cy5oYXMoZi5wYXRoKSkgcGFydHMuc2V0KGYucGF0aCwgeyBpczogJ2N1dCcgfSk7XG4gIHJldHVybiBwYXJ0cztcbn1cbiIsICIvLyBUaGUgc3RpY2t5IHRvb2xiYXIgb2YgdGhlIGBnaXRodWJgIHZpZXc6IHRhYnMgb3IgdGhlIGl0ZW0ncyB0aXRsZSBvbiB0aGUgbGVmdCwgaWNvbiBidXR0b25zIG9uIHRoZSByaWdodC5cbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgeyBNZW51SXRlbVNwZWMgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgdHlwZSB7IEdpdGh1YlN0YXRlIH0gZnJvbSAnLi4vbmF2JztcblxudHlwZSBUYWIgPSAncHVsbHMnIHwgJ2NvbW1pdHMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFRvb2xiYXJJbnB1dCB7XG4gIGNvbXBhY3Q6IGJvb2xlYW47XG4gIC8qKiBUYWJzIG9mIHRoZSBsaXN0IHNjcmVlbnM6IGNvdW50cyBvbmNlIGxvYWRlZC4gKi9cbiAgdGFicz86IHsgYWN0aXZlOiBUYWI7IHB1bGxzPzogbnVtYmVyOyBjb21taXRzPzogbnVtYmVyIH07XG4gIC8qKiBUaGUgaXRlbSBzY3JlZW5zOiBhIHN0YXR1cyB3b3JkIGFuZCBhIHRpdGxlLiAqL1xuICBpdGVtPzogeyBzdGF0dXM/OiB7IHRleHQ6IHN0cmluZzsgdG9uZTogJ3N1Y2Nlc3MnIHwgJ2RhbmdlcicgfCAnYWNjZW50JyB8ICdkZWZhdWx0JyB9OyB0aXRsZTogc3RyaW5nIH07XG4gIC8qKiBUaGUgcGFnZSBvbiBHaXRIdWIgZm9yIHRoaXMgc2NyZWVuLCB3aGVuIGl0IGlzIGtub3duLiAqL1xuICB1cmw/OiBzdHJpbmc7XG4gIGdvKHN0YXRlOiBHaXRodWJTdGF0ZSk6IHZvaWQ7XG4gIHJlZnJlc2goKTogdm9pZDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGRyYXdUb29sYmFyKGVsOiBIVE1MRWxlbWVudCwgaTogVG9vbGJhcklucHV0KTogdm9pZCB7XG4gIGNvbnN0IGJhciA9IHVpLnRvb2xiYXIoZWwsIHsgbGFiZWw6ICdHaXRIdWInLCBzdGlja3k6IHRydWUgfSk7XG4gIGlmIChpLnRhYnMpIHtcbiAgICBjb25zdCB0ID0gaS50YWJzO1xuICAgIHVpLnRhYnM8VGFiPihiYXIsIHtcbiAgICAgIHRhYnM6IFtcbiAgICAgICAgeyBpZDogJ3B1bGxzJywgdGV4dDogaS5jb21wYWN0ID8gJ1BScycgOiAnUHVsbCByZXF1ZXN0cycsIGJhZGdlOiB0LnB1bGxzIH0sXG4gICAgICAgIHsgaWQ6ICdjb21taXRzJywgdGV4dDogJ0NvbW1pdHMnLCBiYWRnZTogdC5jb21taXRzIH0sXG4gICAgICBdLFxuICAgICAgdmFsdWU6IHQuYWN0aXZlLFxuICAgICAgb25TZWxlY3Q6IChpZCkgPT4gaS5nbyh7IHNjcmVlbjogaWQgfSksXG4gICAgfSk7XG4gIH0gZWxzZSBpZiAoaS5pdGVtKSB7XG4gICAgY29uc3QgaGVhZCA9IGJhci5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItdG9vbGJhci1pdGVtJyB9KTtcbiAgICBpZiAoaS5pdGVtLnN0YXR1cykgdWkuc3RhdHVzVGV4dChoZWFkLCBpLml0ZW0uc3RhdHVzLnRleHQsIGkuaXRlbS5zdGF0dXMudG9uZSk7XG4gICAgY29uc3QgdGl0bGUgPSBoZWFkLmNyZWF0ZUVsKCdiJywgeyBjbHM6ICdnaXRodWItdG9vbGJhci10aXRsZScsIHRleHQ6IGkuaXRlbS50aXRsZSB9KTtcbiAgICB0aXRsZS5zZXRBdHRyKCd0aXRsZScsIGkuaXRlbS50aXRsZSk7XG4gIH1cbiAgYmFyLmNyZWF0ZVNwYW4oeyBjbHM6ICdnaXRodWItdG9vbGJhci1nYXAnIH0pO1xuICB1aS5idXR0b24oYmFyLCB7IGljb246ICdyZWZyZXNoLWN3JywgbGFiZWw6ICdSZWZyZXNoJywgdmFyaWFudDogJ2ljb24nLCBvbkNsaWNrOiAoKSA9PiBpLnJlZnJlc2goKSB9KTtcbiAgY29uc3QgdXJsID0gaS51cmw7XG4gIGlmICghdXJsKSByZXR1cm47XG4gIGNvbnN0IG9wZW4gPSAoKSA9PiB2b2lkIHdpbmRvdy5vcGVuKHVybCk7XG4gIGlmIChpLmNvbXBhY3QpIHtcbiAgICBjb25zdCBpdGVtczogTWVudUl0ZW1TcGVjW10gPSBbeyB0aXRsZTogJ09wZW4gb24gR2l0SHViJywgaWNvbjogJ2Fycm93LXVwLXJpZ2h0Jywgb25DbGljazogb3BlbiB9XTtcbiAgICB1aS5tb3JlQnV0dG9uKGJhciwgKCkgPT4gaXRlbXMpO1xuICB9IGVsc2Uge1xuICAgIHVpLmJ1dHRvbihiYXIsIHsgaWNvbjogJ2Fycm93LXVwLXJpZ2h0JywgbGFiZWw6ICdPcGVuIG9uIEdpdEh1YicsIHZhcmlhbnQ6ICdpY29uJywgb25DbGljazogb3BlbiB9KTtcbiAgfVxufVxuIiwgIi8vIFNtYWxsIHB1cmUgaGVscGVycyBvZiB0aGUgYGdpdGh1YmAgdmlldy5cbmltcG9ydCB0eXBlIHsgR2l0aHViU3RhdGUgfSBmcm9tICcuLi9uYXYnO1xuaW1wb3J0IHR5cGUgeyBDb21taXRTdW1tYXJ5LCBQdWxsU3VtbWFyeSB9IGZyb20gJy4uL3BhcnNlJztcblxuLyoqIEEgc3RhYmxlIGtleSBmb3IgYSBzY3JlZW4sIGZvciBpdHMgc2F2ZWQgc2Nyb2xsIHBvc2l0aW9uLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNjcmVlbktleShzOiBHaXRodWJTdGF0ZSk6IHN0cmluZyB7XG4gIHJldHVybiBzLnNjcmVlbiA9PT0gJ3B1bGwnID8gYHB1bGw6JHtzLm51bWJlcn1gIDogcy5zY3JlZW4gPT09ICdjb21taXQnID8gYGNvbW1pdDoke3Muc2hhfWAgOiBzLnNjcmVlbjtcbn1cblxuLyoqIFRoZSB0YWIgdGl0bGUgZm9yIGEgc2NyZWVuLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHRpdGxlT2YoczogR2l0aHViU3RhdGUpOiBzdHJpbmcge1xuICBpZiAocy5zY3JlZW4gPT09ICdwdWxsJykgcmV0dXJuIGBQUiAjJHtzLm51bWJlcn1gO1xuICBpZiAocy5zY3JlZW4gPT09ICdjb21taXQnKSByZXR1cm4gYENvbW1pdCAkeyhzLnNoYSA/PyAnJykuc2xpY2UoMCwgNyl9YDtcbiAgcmV0dXJuIHMuc2NyZWVuID09PSAnY29tbWl0cycgPyAnR2l0SHViIGNvbW1pdHMnIDogJ0dpdEh1Yic7XG59XG5cbi8qKiBUaGUgcmVwb3NpdG9yeSdzIHdlYiBhZGRyZXNzLCByZWFkIGZyb20gYSBwdWxsIHJlcXVlc3QncyB1cmwgKFwiaHR0cHM6Ly9naXRodWIuY29tL28vci9wdWxsLzNcIikuICovXG5leHBvcnQgZnVuY3Rpb24gcmVwb1VybChkYXRhOiBQdWxsU3VtbWFyeVtdIHwgQ29tbWl0U3VtbWFyeVtdIHwgeyBraW5kOiBzdHJpbmc7IGRhdGE6IHVua25vd24gfSk6IHN0cmluZyB7XG4gIGNvbnN0IHVybCA9IEFycmF5LmlzQXJyYXkoZGF0YSkgPyAoZGF0YVswXSBhcyBQYXJ0aWFsPFB1bGxTdW1tYXJ5PiB8IHVuZGVmaW5lZCk/LnVybCA6IChkYXRhLmRhdGEgYXMgUGFydGlhbDxQdWxsU3VtbWFyeT4pLnVybDtcbiAgY29uc3QgbSA9IC9eKGh0dHBzPzpcXC9cXC9bXi9dK1xcL1teL10rXFwvW14vXSspXFwvcHVsbFxcLy8uZXhlYyh1cmwgPz8gJycpO1xuICByZXR1cm4gbSA/IG1bMV0gOiAnJztcbn1cbiIsICJpbXBvcnQgeyBQbHVnaW5TZXR0aW5nVGFiLCBTZXR0aW5nLCB0eXBlIEFwcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgR2l0aHViUGx1Z2luIGZyb20gJy4vbWFpbic7XG5pbXBvcnQgdHlwZSB7IFByU3RhdGUgfSBmcm9tICcuL3BhcnNlJztcbmltcG9ydCB0eXBlIHsgVmF1bHRPdmVycmlkZSB9IGZyb20gJy4vc2V0dGluZ3MnO1xuXG5jb25zdCBTT1VSQ0VfVkFVTFQgPSAnT3ZlcnJpZGUgZm9yIHRoaXMgcHJvamVjdC4nO1xuY29uc3QgU09VUkNFX0dMT0JBTCA9ICdHbG9iYWwgZGVmYXVsdC4nO1xuXG5leHBvcnQgY2xhc3MgR2l0aHViU2V0dGluZ1RhYiBleHRlbmRzIFBsdWdpblNldHRpbmdUYWIge1xuICBjb25zdHJ1Y3RvcihhcHA6IEFwcCwgcHJpdmF0ZSBwbHVnaW46IEdpdGh1YlBsdWdpbikge1xuICAgIHN1cGVyKGFwcCwgcGx1Z2luKTtcbiAgfVxuXG4gIGRpc3BsYXkoKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250YWluZXJFbCB9ID0gdGhpcztcbiAgICBjb250YWluZXJFbC5lbXB0eSgpO1xuICAgIGNvbnN0IHAgPSB0aGlzLnBsdWdpbjtcbiAgICBjb25zdCBzID0gcC5zZXR0aW5ncztcblxuICAgIC8qKiBBZGRzIHRoZSBzb3VyY2UgbGluZSBhbmQgdGhlIGljb246IHBpbiBhbiBvdmVycmlkZSBpbnRvIHRoaXMgdmF1bHQsIG9yIHJlc2V0IGl0IHRvIHRoZSBnbG9iYWwgZGVmYXVsdC4gKi9cbiAgICBjb25zdCBzb3VyY2VkID0gKHJvdzogU2V0dGluZywga2V5OiBrZXlvZiBWYXVsdE92ZXJyaWRlLCBkZXNjOiBzdHJpbmcpOiBTZXR0aW5nID0+IHtcbiAgICAgIGNvbnN0IG92ZXIgPSBwLmlzT3ZlcnJpZGRlbihrZXkpO1xuICAgICAgcm93LnNldERlc2MoYCR7b3ZlciA/IFNPVVJDRV9WQVVMVCA6IFNPVVJDRV9HTE9CQUx9JHtkZXNjID8gJyAnICsgZGVzYyA6ICcnfWApO1xuICAgICAgcm93LnNldHRpbmdFbC50b2dnbGVDbGFzcygnZ2l0aHViLW92ZXJyaWRkZW4nLCBvdmVyKTtcbiAgICAgIHJvdy5hZGRFeHRyYUJ1dHRvbigoYikgPT5cbiAgICAgICAgYlxuICAgICAgICAgIC5zZXRJY29uKG92ZXIgPyAncm90YXRlLWNjdycgOiAncGluJylcbiAgICAgICAgICAuc2V0VG9vbHRpcChvdmVyID8gJ1Jlc2V0IHRvIHRoZSBnbG9iYWwgZGVmYXVsdCcgOiAnT3ZlcnJpZGUgaW4gdGhpcyBwcm9qZWN0JylcbiAgICAgICAgICAub25DbGljayhhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBhd2FpdCBwLndyaXRlT3ZlcnJpZGUoa2V5LCBvdmVyID8gdW5kZWZpbmVkIDogKHNba2V5XSBhcyBuZXZlcikpO1xuICAgICAgICAgICAgdGhpcy5kaXNwbGF5KCk7XG4gICAgICAgICAgfSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHJvdztcbiAgICB9O1xuXG4gICAgY29uc3QgcmVwbyA9IHVpLnNldHRpbmdzLnNlY3Rpb24oY29udGFpbmVyRWwsICdSZXBvc2l0b3J5Jyk7XG4gICAgc291cmNlZChcbiAgICAgIG5ldyBTZXR0aW5nKHJlcG8pLnNldE5hbWUoJ1JlcG9zaXRvcnkgZm9sZGVyJykuYWRkVGV4dCgodCkgPT5cbiAgICAgICAgdC5zZXRQbGFjZWhvbGRlcignUHJvamVjdCBmb2xkZXInKS5zZXRWYWx1ZShzLnJlcG9QYXRoKS5vbkNoYW5nZShhc3luYyAodikgPT4gcC5zZXRWYWx1ZSgncmVwb1BhdGgnLCB2LnRyaW0oKSkpLFxuICAgICAgKSxcbiAgICAgICdyZXBvUGF0aCcsXG4gICAgICAnRW1wdHkgdXNlcyB0aGlzIHByb2plY3RcdTIwMTlzIGZvbGRlci4nLFxuICAgICk7XG4gICAgbmV3IFNldHRpbmcocmVwbylcbiAgICAgIC5zZXROYW1lKCdHaXRIdWIgcmVwb3NpdG9yeScpXG4gICAgICAuc2V0RGVzYygnb3duZXIvbmFtZSBvZiB0aGUgcHVsbCByZXF1ZXN0cy4gRW1wdHkgdXNlcyB0aGlzIGZvbGRlclx1MjAxOXMgb3JpZ2luIHJlbW90ZS4nKVxuICAgICAgLmFkZFRleHQoKHQpID0+XG4gICAgICAgIHQuc2V0UGxhY2Vob2xkZXIoJ293bmVyL25hbWUnKS5zZXRWYWx1ZShzLnJlcG8pLm9uQ2hhbmdlKGFzeW5jICh2KSA9PiB7XG4gICAgICAgICAgcy5yZXBvID0gdi50cmltKCk7XG4gICAgICAgICAgYXdhaXQgcC5zYXZlKCk7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICBuZXcgU2V0dGluZyhyZXBvKVxuICAgICAgLnNldE5hbWUoJ0dpdEh1YiBhY2NvdW50JylcbiAgICAgIC5zZXREZXNjKCdUaGUgYWNjb3VudCBsYWJlbCBmcm9tIFNldHRpbmdzLCBBY2NvdW50cywgdHVybmVkIG9uIGZvciB0aGlzIHByb2plY3QuIEVtcHR5IHVzZXMgdGhlIG9ubHkgb25lIGF2YWlsYWJsZS4gTm8gdG9rZW4gaXMgc3RvcmVkIGhlcmUuJylcbiAgICAgIC5hZGRUZXh0KCh0KSA9PlxuICAgICAgICB0LnNldFBsYWNlaG9sZGVyKCdQZXJzb25hbCcpLnNldFZhbHVlKHMuYWNjb3VudExhYmVsKS5vbkNoYW5nZShhc3luYyAodikgPT4ge1xuICAgICAgICAgIHMuYWNjb3VudExhYmVsID0gdi50cmltKCk7XG4gICAgICAgICAgYXdhaXQgcC5zYXZlKCk7XG4gICAgICAgIH0pLFxuICAgICAgKTtcblxuICAgIGNvbnN0IGxpc3RzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihjb250YWluZXJFbCwgJ0xpc3RzJyk7XG4gICAgc291cmNlZChcbiAgICAgIG5ldyBTZXR0aW5nKGxpc3RzKS5zZXROYW1lKCdQdWxsIHJlcXVlc3RzIHRvIHNob3cnKS5hZGREcm9wZG93bigoZCkgPT5cbiAgICAgICAgZFxuICAgICAgICAgIC5hZGRPcHRpb25zKHsgb3BlbjogJ09wZW4nLCBjbG9zZWQ6ICdDbG9zZWQnLCBtZXJnZWQ6ICdNZXJnZWQnLCBhbGw6ICdBbGwnIH0pXG4gICAgICAgICAgLnNldFZhbHVlKHMucHJTdGF0ZSlcbiAgICAgICAgICAub25DaGFuZ2UoYXN5bmMgKHYpID0+IHAuc2V0VmFsdWUoJ3ByU3RhdGUnLCB2IGFzIFByU3RhdGUpKSxcbiAgICAgICksXG4gICAgICAncHJTdGF0ZScsXG4gICAgICAnJyxcbiAgICApO1xuICAgIHNvdXJjZWQoXG4gICAgICBuZXcgU2V0dGluZyhsaXN0cykuc2V0TmFtZSgnUHVsbCByZXF1ZXN0IGxpbWl0JykuYWRkVGV4dCgodCkgPT5cbiAgICAgICAgdC5zZXRWYWx1ZShTdHJpbmcocy5wckxpbWl0KSkub25DaGFuZ2UoYXN5bmMgKHYpID0+IHAuc2V0VmFsdWUoJ3ByTGltaXQnLCBjbGFtcCh2LCBzLnByTGltaXQpKSksXG4gICAgICApLFxuICAgICAgJ3ByTGltaXQnLFxuICAgICAgJzEgdG8gMTAwLicsXG4gICAgKTtcbiAgICBzb3VyY2VkKFxuICAgICAgbmV3IFNldHRpbmcobGlzdHMpLnNldE5hbWUoJ0NvbW1pdCBsaW1pdCcpLmFkZFRleHQoKHQpID0+XG4gICAgICAgIHQuc2V0VmFsdWUoU3RyaW5nKHMuY29tbWl0TGltaXQpKS5vbkNoYW5nZShhc3luYyAodikgPT4gcC5zZXRWYWx1ZSgnY29tbWl0TGltaXQnLCBjbGFtcCh2LCBzLmNvbW1pdExpbWl0KSkpLFxuICAgICAgKSxcbiAgICAgICdjb21taXRMaW1pdCcsXG4gICAgICAnMSB0byAxMDAuJyxcbiAgICApO1xuXG4gICAgY29uc3Qgc3RhdHVzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihjb250YWluZXJFbCwgJ1N0YXR1cyBiYXInKTtcbiAgICBuZXcgU2V0dGluZyhzdGF0dXMpLnNldE5hbWUoJ1Nob3cgdGhlIGJyYW5jaCBhbmQgaXRzIHB1bGwgcmVxdWVzdCcpLmFkZFRvZ2dsZSgodCkgPT5cbiAgICAgIHQuc2V0VmFsdWUocy5zaG93U3RhdHVzQmFyKS5vbkNoYW5nZShhc3luYyAob24pID0+IHtcbiAgICAgICAgcy5zaG93U3RhdHVzQmFyID0gb247XG4gICAgICAgIGF3YWl0IHAuc2F2ZSgpO1xuICAgICAgICBwLmFwcGx5U3RhdHVzQmFyKCk7XG4gICAgICB9KSxcbiAgICApO1xuICB9XG59XG5cbmZ1bmN0aW9uIGNsYW1wKHZhbHVlOiBzdHJpbmcsIGZhbGxiYWNrOiBudW1iZXIpOiBudW1iZXIge1xuICBjb25zdCBuID0gTnVtYmVyLnBhcnNlSW50KHZhbHVlLCAxMCk7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUobikgPyBNYXRoLm1pbigxMDAsIE1hdGgubWF4KDEsIG4pKSA6IGZhbGxiYWNrO1xufVxuXG4iLCAiLy8gVGhlIGBnaXRodWItd2lkZ2V0YCB2aWV3OiBhIHNtYWxsIGNhcmQgZm9yIHRoZSByaWdodCBzaWRlIHBhbmVsLiBJdCBkcmF3cyB0aGUgbGFyZ2VzdCBzaXplIHRoYXQgZml0cyBpdHMgaGVpZ2h0LlxuaW1wb3J0IHsgSXRlbVZpZXcsIHR5cGUgVmlld1N0YXRlUmVzdWx0LCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIEdpdGh1YlBsdWdpbiBmcm9tICcuLi9tYWluJztcbmltcG9ydCB7IG9wZW5HaXRodWIgfSBmcm9tICcuLi9uYXYnO1xuaW1wb3J0IHsgc3RvcmUgfSBmcm9tICcuLi9zdG9yZSc7XG5pbXBvcnQgeyBkcmF3V2lkZ2V0LCB0eXBlIFdpZGdldFRhYiB9IGZyb20gJy4vZHJhdyc7XG5pbXBvcnQgeyBsb2FkV2lkZ2V0IH0gZnJvbSAnLi9sb2FkJztcbmltcG9ydCB7IHBpY2tTaXplLCB0eXBlIFdpZGdldFNpemUgfSBmcm9tICcuL3NpemUnO1xuXG5leHBvcnQgY29uc3QgVklFV19XSURHRVQgPSAnZ2l0aHViLXdpZGdldCc7XG5cbmV4cG9ydCBjbGFzcyBHaXRodWJXaWRnZXRWaWV3IGV4dGVuZHMgSXRlbVZpZXcge1xuICBwcml2YXRlIHRhYjogV2lkZ2V0VGFiID0gJ3B1bGxzJztcbiAgcHJpdmF0ZSBzaXplOiBXaWRnZXRTaXplID0gJ3NtYWxsJztcbiAgcHJpdmF0ZSBzZXEgPSAwO1xuICBwcml2YXRlIGVycm9yID0gJyc7XG4gIHByaXZhdGUgb2JzZXJ2ZXI6IFJlc2l6ZU9ic2VydmVyIHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBwbHVnaW46IEdpdGh1YlBsdWdpbikge1xuICAgIHN1cGVyKGxlYWYpO1xuICB9XG5cbiAgZ2V0Vmlld1R5cGUoKTogc3RyaW5nIHsgcmV0dXJuIFZJRVdfV0lER0VUOyB9XG4gIGdldERpc3BsYXlUZXh0KCk6IHN0cmluZyB7IHJldHVybiAnR2l0SHViJzsgfVxuICBnZXRJY29uKCk6IHN0cmluZyB7IHJldHVybiAnZ2l0LXB1bGwtcmVxdWVzdCc7IH1cblxuICBnZXRTdGF0ZSgpOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB7XG4gICAgcmV0dXJuIHsgdGFiOiB0aGlzLnRhYiB9O1xuICB9XG5cbiAgLyoqIFRoZSB0YWIgaXMgc2F2ZWQgd2l0aCB0aGUgbGF5b3V0IGJ1dCBpcyBub3QgYSBzY3JlZW46IGl0IG5ldmVyIGFkZHMgYSBCYWNrIHN0ZXAuICovXG4gIGFzeW5jIHNldFN0YXRlKHN0YXRlOiB1bmtub3duLCByZXN1bHQ6IFZpZXdTdGF0ZVJlc3VsdCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHQgPSAoc3RhdGUgYXMgeyB0YWI/OiB1bmtub3duIH0gfCBudWxsKT8udGFiO1xuICAgIHRoaXMudGFiID0gdCA9PT0gJ2NvbW1pdHMnID8gJ2NvbW1pdHMnIDogJ3B1bGxzJztcbiAgICBhd2FpdCBzdXBlci5zZXRTdGF0ZShzdGF0ZSwgcmVzdWx0KTtcbiAgICB2b2lkIHRoaXMucmVuZGVyKCk7XG4gIH1cblxuICBhc3luYyBvbk9wZW4oKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5jb250ZW50RWwuYWRkQ2xhc3MoJ2dpdGh1Yi13aWRnZXQtcGFuZScpO1xuICAgIHRoaXMub2JzZXJ2ZXIgPSBuZXcgUmVzaXplT2JzZXJ2ZXIoKCkgPT4ge1xuICAgICAgY29uc3Qgc2l6ZSA9IHBpY2tTaXplKHRoaXMuY29udGVudEVsLmNsaWVudEhlaWdodCk7XG4gICAgICBpZiAoc2l6ZSAhPT0gdGhpcy5zaXplKSB2b2lkIHRoaXMucmVuZGVyKCk7XG4gICAgfSk7XG4gICAgdGhpcy5vYnNlcnZlci5vYnNlcnZlKHRoaXMuY29udGVudEVsKTtcbiAgICB0aGlzLnJlZ2lzdGVyKHN0b3JlLnN1YnNjcmliZSgoKSA9PiB2b2lkIHRoaXMucmVuZGVyKCkpKTtcbiAgICBhd2FpdCB0aGlzLnJlbmRlcigpO1xuICB9XG5cbiAgb25DbG9zZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLm9ic2VydmVyPy5kaXNjb25uZWN0KCk7XG4gICAgcmV0dXJuIFByb21pc2UucmVzb2x2ZSgpO1xuICB9XG5cbiAgYXN5bmMgcmVuZGVyKGZvcmNlID0gZmFsc2UpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBzZXEgPSArK3RoaXMuc2VxO1xuICAgIHRoaXMuc2l6ZSA9IHBpY2tTaXplKHRoaXMuY29udGVudEVsLmNsaWVudEhlaWdodCk7XG4gICAgY29uc3QgeyBzZXR0aW5ncyB9ID0gdGhpcy5wbHVnaW47XG4gICAgY29uc3Qgc2l6ZSA9IHRoaXMuc2l6ZTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGxvYWRXaWRnZXQodGhpcy5hcHAsIHNldHRpbmdzLCBzaXplLCBzZXR0aW5ncy5wclN0YXRlLCB0aGlzLnRhYiwgZm9yY2UpO1xuICAgICAgaWYgKHNlcSAhPT0gdGhpcy5zZXEpIHJldHVybjtcbiAgICAgIHRoaXMuZXJyb3IgPSAnJztcbiAgICAgIHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG4gICAgICBkcmF3V2lkZ2V0KHRoaXMuY29udGVudEVsLCBkYXRhLCB7XG4gICAgICAgIHNpemUsXG4gICAgICAgIHRhYjogdGhpcy50YWIsXG4gICAgICAgIHN0YXRlOiBzZXR0aW5ncy5wclN0YXRlLFxuICAgICAgICBvcGVuOiAocykgPT4gdm9pZCBvcGVuR2l0aHViKHRoaXMuYXBwLCBzKSxcbiAgICAgICAgc2V0VGFiOiAodGFiKSA9PiB7XG4gICAgICAgICAgdGhpcy50YWIgPSB0YWI7XG4gICAgICAgICAgdm9pZCB0aGlzLnJlbmRlcigpO1xuICAgICAgICB9LFxuICAgICAgfSk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgaWYgKHNlcSAhPT0gdGhpcy5zZXEpIHJldHVybjtcbiAgICAgIHRoaXMuZXJyb3IgPSAoZSBhcyBFcnJvcikubWVzc2FnZTtcbiAgICAgIHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG4gICAgICB1aS5lcnJvclN0YXRlKHRoaXMuY29udGVudEVsLCB0aGlzLmVycm9yLCAoKSA9PiB2b2lkIHRoaXMucmVuZGVyKHRydWUpLCB7IHZhcmlhbnQ6ICdwYW5lJyB9KTtcbiAgICB9XG4gIH1cbn1cbiIsICIvLyBEcmF3cyB0aGUgdGhyZWUgd2lkZ2V0IHNpemVzIGZyb20gbG9hZGVkIGRhdGEuIFB1cmUgZHJhd2luZzogdGhlIGNhbGxlciBsb2FkcywgcGlja3MgdGhlIHNpemUgYW5kIGhhbmRsZXMgb3BlbmluZy5cbmltcG9ydCB7IHNldFRvb2x0aXAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGFnbywgcHJUb25lIH0gZnJvbSAnLi4vY29udGV4dCc7XG5pbXBvcnQgdHlwZSB7IEdpdGh1YlN0YXRlIH0gZnJvbSAnLi4vbmF2JztcbmltcG9ydCB0eXBlIHsgQ29tbWl0U3VtbWFyeSwgUHVsbFN1bW1hcnkgfSBmcm9tICcuLi9wYXJzZSc7XG5pbXBvcnQgdHlwZSB7IFdpZGdldFNpemUgfSBmcm9tICcuL3NpemUnO1xuXG5leHBvcnQgdHlwZSBXaWRnZXRUYWIgPSAncHVsbHMnIHwgJ2NvbW1pdHMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFdpZGdldERhdGEge1xuICBicmFuY2g6IHN0cmluZztcbiAgLyoqIFRoZSBwdWxsIHJlcXVlc3Qgb2YgdGhpcyBicmFuY2gsIGlmIGFueS4gKi9cbiAgcHVsbDogUHVsbFN1bW1hcnkgfCBudWxsO1xuICAvKiogRXZlcnkgb3BlbiBwdWxsIHJlcXVlc3QgKHRoZSBjb3VudCkuICovXG4gIG9wZW5Db3VudDogbnVtYmVyO1xuICAvKiogVGhlIGxpc3QgdGhlIHdpZGdldCBzaG93cywgYnkgdGhlIGBzdGF0ZWAgb3B0aW9uLiAqL1xuICBwdWxsczogUHVsbFN1bW1hcnlbXTtcbiAgLyoqIE9ubHkgbG9hZGVkIGZvciB0aGUgbGFyZ2Ugc2l6ZS4gKi9cbiAgY29tbWl0czogQ29tbWl0U3VtbWFyeVtdO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFdpZGdldEVudiB7XG4gIHNpemU6IFdpZGdldFNpemU7XG4gIHRhYjogV2lkZ2V0VGFiO1xuICAvKiogVGhlIHB1bGwgcmVxdWVzdCBmaWx0ZXIgaW4gdXNlLCBuYW1lZCBpbiBlbXB0eSBzdGF0ZXMuICovXG4gIHN0YXRlOiBzdHJpbmc7XG4gIG9wZW4oc3RhdGU6IEdpdGh1YlN0YXRlKTogdm9pZDtcbiAgc2V0VGFiKHRhYjogV2lkZ2V0VGFiKTogdm9pZDtcbn1cblxuLyoqIE1ha2VzIGFuIGVsZW1lbnQgYWN0IGFzIGEgYnV0dG9uOiBjbGljaywgRW50ZXIgYW5kIFNwYWNlIGNhbGwgYGZuYC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBhY3RpdmF0ZShlbDogSFRNTEVsZW1lbnQsIGxhYmVsOiBzdHJpbmcsIGZuOiAoKSA9PiB2b2lkKTogdm9pZCB7XG4gIGVsLnNldEF0dHIoJ3JvbGUnLCAnYnV0dG9uJyk7XG4gIGVsLnNldEF0dHIoJ3RhYmluZGV4JywgJzAnKTtcbiAgZWwuc2V0QXR0cignYXJpYS1sYWJlbCcsIGxhYmVsKTtcbiAgZWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4ge1xuICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgZm4oKTtcbiAgfSk7XG4gIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgIGlmIChlLnRhcmdldCAhPT0gZWwgfHwgKGUua2V5ICE9PSAnRW50ZXInICYmIGUua2V5ICE9PSAnICcpKSByZXR1cm47XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgZm4oKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHB1bGxTdGF0dXMoZWw6IEhUTUxFbGVtZW50LCBwcjogUHVsbFN1bW1hcnkgfCBudWxsKTogdm9pZCB7XG4gIGlmICghcHIpIHJldHVybiB2b2lkIGVsLmNyZWF0ZVNwYW4oeyBjbHM6ICdnaXRodWItd2lkZ2V0LW11dGVkJywgdGV4dDogJ05vIHB1bGwgcmVxdWVzdCBmb3IgdGhpcyBicmFuY2guJyB9KTtcbiAgdWkuc3RhdHVzVGV4dChlbCwgcHIuaXNEcmFmdCA/ICdkcmFmdCcgOiBwci5zdGF0ZS50b0xvd2VyQ2FzZSgpLCBwci5pc0RyYWZ0ID8gJ2RlZmF1bHQnIDogcHJUb25lKHByLnN0YXRlKSk7XG4gIGNvbnN0IHQgPSBlbC5jcmVhdGVTcGFuKHsgY2xzOiAnZ2l0aHViLXdpZGdldC1zdHJvbmcnLCB0ZXh0OiBgUFIgIyR7cHIubnVtYmVyfWAgfSk7XG4gIHNldFRvb2x0aXAodCwgcHIudGl0bGUpO1xufVxuXG5mdW5jdGlvbiBzdW1tYXJ5KGJvZHk6IEhUTUxFbGVtZW50LCBkOiBXaWRnZXREYXRhKTogdm9pZCB7XG4gIGNvbnN0IHN0YXR1cyA9IGJvZHkuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLXdpZGdldC1zdGF0dXMnIH0pO1xuICBwdWxsU3RhdHVzKHN0YXR1cywgZC5wdWxsKTtcbiAgYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItd2lkZ2V0LW11dGVkJywgdGV4dDogYCR7ZC5vcGVuQ291bnR9IG9wZW4gcHVsbCByZXF1ZXN0JHtkLm9wZW5Db3VudCA9PT0gMSA/ICcnIDogJ3MnfWAgfSk7XG59XG5cbmZ1bmN0aW9uIHB1bGxSb3dzKHBhcmVudDogSFRNTEVsZW1lbnQsIHB1bGxzOiBQdWxsU3VtbWFyeVtdLCBlbnY6IFdpZGdldEVudiwgbWF4OiBudW1iZXIpOiB2b2lkIHtcbiAgaWYgKCFwdWxscy5sZW5ndGgpIHJldHVybiB2b2lkIHVpLmVtcHR5U3RhdGUocGFyZW50LCBgTm8gcHVsbCByZXF1ZXN0cyAoJHtlbnYuc3RhdGV9KS5gLCB7IHZhcmlhbnQ6ICdwYW5lJyB9KTtcbiAgZm9yIChjb25zdCBwciBvZiBwdWxscy5zbGljZSgwLCBtYXgpKSB7XG4gICAgY29uc3Qgcm93ID0gdWkubGlzdFJvdyhwYXJlbnQsIHsgdGl0bGU6IGAjJHtwci5udW1iZXJ9ICR7cHIudGl0bGV9YCwgbWV0YTogYWdvKHByLnVwZGF0ZWRBdCkgfSk7XG4gICAgc2V0VG9vbHRpcChyb3csIHByLnRpdGxlKTtcbiAgICBhY3RpdmF0ZShyb3csIGBPcGVuIHB1bGwgcmVxdWVzdCAjJHtwci5udW1iZXJ9YCwgKCkgPT4gZW52Lm9wZW4oeyBzY3JlZW46ICdwdWxsJywgbnVtYmVyOiBwci5udW1iZXIgfSkpO1xuICB9XG59XG5cbmZ1bmN0aW9uIGNvbW1pdFJvd3MocGFyZW50OiBIVE1MRWxlbWVudCwgY29tbWl0czogQ29tbWl0U3VtbWFyeVtdLCBlbnY6IFdpZGdldEVudik6IHZvaWQge1xuICBpZiAoIWNvbW1pdHMubGVuZ3RoKSByZXR1cm4gdm9pZCB1aS5lbXB0eVN0YXRlKHBhcmVudCwgJ05vIGNvbW1pdHMuJywgeyB2YXJpYW50OiAncGFuZScgfSk7XG4gIGZvciAoY29uc3QgYyBvZiBjb21taXRzKSB7XG4gICAgY29uc3Qgcm93ID0gdWkubGlzdFJvdyhwYXJlbnQsIHsgdGl0bGU6IGMuc3ViamVjdCwgbWV0YTogYWdvKGMuZGF0ZSksIGNoaXBzOiBbYy5zaG9ydF0gfSk7XG4gICAgc2V0VG9vbHRpcChyb3csIGMuc3ViamVjdCk7XG4gICAgYWN0aXZhdGUocm93LCBgT3BlbiBjb21taXQgJHtjLnNob3J0fWAsICgpID0+IGVudi5vcGVuKHsgc2NyZWVuOiAnY29tbWl0Jywgc2hhOiBjLnNoYSB9KSk7XG4gIH1cbn1cblxuLyoqIERyYXdzIHRoZSB3aWRnZXQgY2FyZCBmb3IgYGVudi5zaXplYCBpbnRvIGBwYXJlbnRgLiBSZXR1cm5zIHRoZSBjYXJkJ3MgZWxlbWVudC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkcmF3V2lkZ2V0KHBhcmVudDogSFRNTEVsZW1lbnQsIGQ6IFdpZGdldERhdGEsIGVudjogV2lkZ2V0RW52KTogSFRNTEVsZW1lbnQge1xuICBjb25zdCBsYXJnZSA9IGVudi5zaXplID09PSAnbGFyZ2UnO1xuICBjb25zdCBjYXJkID0gdWkuY2FyZChwYXJlbnQsIHsgdGl0bGU6IGxhcmdlID8gJ0dpdEh1YicgOiBkLmJyYW5jaCB9KTtcbiAgY29uc3QgZWwgPSBjYXJkLmVsO1xuICBlbC5hZGRDbGFzcygnZ2l0aHViLXdpZGdldCcsIGBpcy0ke2Vudi5zaXplfWApO1xuICBpZiAoIWxhcmdlKSBzZXRUb29sdGlwKGNhcmQudGl0bGVFbCA/PyBlbCwgZC5icmFuY2gpO1xuICBjb25zdCBsaXN0OiBHaXRodWJTdGF0ZSA9IHsgc2NyZWVuOiBsYXJnZSAmJiBlbnYudGFiID09PSAnY29tbWl0cycgPyAnY29tbWl0cycgOiAncHVsbHMnIH07XG4gIGFjdGl2YXRlKGVsLCBsYXJnZSA/ICdPcGVuIHRoZSBHaXRIdWIgdmlldycgOiBgT3BlbiB0aGUgR2l0SHViIHZpZXcgZm9yICR7ZC5icmFuY2h9YCwgKCkgPT4gZW52Lm9wZW4obGlzdCkpO1xuICBjb25zdCBib2R5ID0gY2FyZC5ib2R5O1xuICBpZiAoZW52LnNpemUgPT09ICdzbWFsbCcpIHJldHVybiBzdW1tYXJ5KGJvZHksIGQpLCBlbDtcbiAgaWYgKGVudi5zaXplID09PSAnbWVkaXVtJykge1xuICAgIHN1bW1hcnkoYm9keSwgZCk7XG4gICAgcHVsbFJvd3MoYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItd2lkZ2V0LXJvd3MnIH0pLCBkLnB1bGxzLCBlbnYsIDIpO1xuICAgIHJldHVybiBlbDtcbiAgfVxuICBjb25zdCB0YWJzID0gdWkudGFiczxXaWRnZXRUYWI+KGJvZHksIHtcbiAgICB0YWJzOiBbXG4gICAgICB7IGlkOiAncHVsbHMnLCB0ZXh0OiAnUFJzJywgYmFkZ2U6IGQub3BlbkNvdW50IH0sXG4gICAgICB7IGlkOiAnY29tbWl0cycsIHRleHQ6ICdDb21taXRzJyB9LFxuICAgIF0sXG4gICAgdmFsdWU6IGVudi50YWIsXG4gICAgb25TZWxlY3Q6IChpZCkgPT4gZW52LnNldFRhYihpZCksXG4gIH0pO1xuICAvLyBBIHRhYiBwcmVzcyBtdXN0IG5vdCBjb3VudCBhcyBhIGNsaWNrIG9uIHRoZSBjYXJkLlxuICB0YWJzLmVsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IGUuc3RvcFByb3BhZ2F0aW9uKCkpO1xuICB0YWJzLmVsLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4gZS5zdG9wUHJvcGFnYXRpb24oKSk7XG4gIGNvbnN0IHJvd3MgPSBib2R5LmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi13aWRnZXQtcm93cyBpcy1zY3JvbGwnIH0pO1xuICBpZiAoZW52LnRhYiA9PT0gJ2NvbW1pdHMnKSBjb21taXRSb3dzKHJvd3MsIGQuY29tbWl0cywgZW52KTtcbiAgZWxzZSBwdWxsUm93cyhyb3dzLCBkLnB1bGxzLCBlbnYsIDEwMCk7XG4gIHJldHVybiBlbDtcbn1cbiIsICIvLyBMb2FkcyB3aGF0IHRoZSB3aWRnZXQgc2hvd3MgZnJvbSB0aGUgc2hhcmVkIHN0b3JlLCBzbyBhbnkgbnVtYmVyIG9mIHdpZGdldHMgcnVuIGBnaGAgb25jZS5cbmltcG9ydCB0eXBlIHsgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgZ2hDb250ZXh0IH0gZnJvbSAnLi4vY29udGV4dCc7XG5pbXBvcnQgdHlwZSB7IFByU3RhdGUgfSBmcm9tICcuLi9wYXJzZSc7XG5pbXBvcnQgdHlwZSB7IFNldHRpbmdzIH0gZnJvbSAnLi4vc2V0dGluZ3MnO1xuaW1wb3J0IHsgc3RvcmUgfSBmcm9tICcuLi9zdG9yZSc7XG5pbXBvcnQgdHlwZSB7IFdpZGdldERhdGEsIFdpZGdldFRhYiB9IGZyb20gJy4vZHJhdyc7XG5pbXBvcnQgdHlwZSB7IFdpZGdldFNpemUgfSBmcm9tICcuL3NpemUnO1xuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFdpZGdldChhcHA6IEFwcCwgczogU2V0dGluZ3MsIHNpemU6IFdpZGdldFNpemUsIHN0YXRlOiBQclN0YXRlLCB0YWI6IFdpZGdldFRhYiwgZm9yY2UgPSBmYWxzZSk6IFByb21pc2U8V2lkZ2V0RGF0YT4ge1xuICBjb25zdCBjdHggPSBnaENvbnRleHQoYXBwLCBzKTtcbiAgY29uc3QgbyA9IHsgZm9yY2UgfTtcbiAgY29uc3QgYnJhbmNoID0gYXdhaXQgc3RvcmUuY3VycmVudEJyYW5jaChjdHgsIG8pO1xuICBjb25zdCBbcHVsbCwgb3BlbiwgcHVsbHMsIGNvbW1pdHNdID0gYXdhaXQgUHJvbWlzZS5hbGwoW1xuICAgIHN0b3JlLmN1cnJlbnRQdWxsKGN0eCwgbykuY2F0Y2goKCkgPT4gbnVsbCksXG4gICAgc3RvcmUuZ2V0UHVsbHMoY3R4LCAnb3BlbicsIHMucHJMaW1pdCwgbyksXG4gICAgc2l6ZSA9PT0gJ3NtYWxsJyB8fCBzdGF0ZSA9PT0gJ29wZW4nID8gUHJvbWlzZS5yZXNvbHZlKG51bGwpIDogc3RvcmUuZ2V0UHVsbHMoY3R4LCBzdGF0ZSwgcy5wckxpbWl0LCBvKSxcbiAgICBzaXplID09PSAnbGFyZ2UnICYmIHRhYiA9PT0gJ2NvbW1pdHMnID8gc3RvcmUuZ2V0Q29tbWl0cyhjdHgsIHMuY29tbWl0TGltaXQsIG8pIDogUHJvbWlzZS5yZXNvbHZlKFtdKSxcbiAgXSk7XG4gIHJldHVybiB7IGJyYW5jaCwgcHVsbCwgb3BlbkNvdW50OiBvcGVuLmxlbmd0aCwgcHVsbHM6IHB1bGxzID8/IG9wZW4sIGNvbW1pdHMgfTtcbn1cbiIsICIvLyBQdXJlIGhlbHBlcnMgb2YgdGhlIHdpZGdldDogd2hpY2ggc2l6ZSBmaXRzLCBhbmQgd2hhdCBhIGNvZGUgYmxvY2sncyBib2R5IGFza3MgZm9yLiBObyBPYnNpZGlhbiBpbXBvcnRzICh0ZXN0cyBydW4gdW5kZXIgTm9kZSkuXG5pbXBvcnQgdHlwZSB7IFByU3RhdGUgfSBmcm9tICcuLi9wYXJzZSc7XG5cbmV4cG9ydCB0eXBlIFdpZGdldFNpemUgPSAnc21hbGwnIHwgJ21lZGl1bScgfCAnbGFyZ2UnO1xuZXhwb3J0IGNvbnN0IFNJWkVTOiBXaWRnZXRTaXplW10gPSBbJ3NtYWxsJywgJ21lZGl1bScsICdsYXJnZSddO1xuXG4vKiogUm9vbSBlYWNoIHNpemUgbmVlZHMsIGluIHB4IG9mIHBhbmUgaGVpZ2h0LiBTbWFsbCBpcyBhYm91dCAxNjAsIG1lZGl1bSBhYm91dCAyODAsIGxhcmdlIGZpbGxzIHRoZSBwYW5lbC4gKi9cbmV4cG9ydCBjb25zdCBNRURJVU1fTUlOID0gMjgwO1xuZXhwb3J0IGNvbnN0IExBUkdFX01JTiA9IDQyMDtcblxuLyoqIFRoZSBsYXJnZXN0IHNpemUgdGhhdCBmaXRzIGEgcGFuZSBvZiB0aGlzIGhlaWdodC4gQW4gdW5tZWFzdXJlZCBwYW5lICgwKSBnZXRzIHNtYWxsLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBpY2tTaXplKGhlaWdodDogbnVtYmVyKTogV2lkZ2V0U2l6ZSB7XG4gIGlmIChoZWlnaHQgPj0gTEFSR0VfTUlOKSByZXR1cm4gJ2xhcmdlJztcbiAgaWYgKGhlaWdodCA+PSBNRURJVU1fTUlOKSByZXR1cm4gJ21lZGl1bSc7XG4gIHJldHVybiAnc21hbGwnO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEJsb2NrT3B0aW9ucyB7XG4gIHNpemU6IFdpZGdldFNpemU7XG4gIHN0YXRlOiBQclN0YXRlO1xuICAvKiogT25lIG1lc3NhZ2UgcGVyIGJhZCBsaW5lOyB0aGUgYmxvY2sgc2hvd3MgdGhlbSBpbiBhIGNhbGxvdXQuICovXG4gIGVycm9yczogc3RyaW5nW107XG59XG5cbmNvbnN0IFNUQVRFUzogUHJTdGF0ZVtdID0gWydvcGVuJywgJ2Nsb3NlZCcsICdtZXJnZWQnLCAnYWxsJ107XG5cbi8qKiBSZWFkcyB0aGUgbGluZXMgb2YgYSBgZ2l0aHViLXdpZGdldGAgYmxvY2sgYm9keTogYHNpemU6IHNtYWxsfG1lZGl1bXxsYXJnZWAsIGBzdGF0ZTogb3BlbnxjbG9zZWR8bWVyZ2VkfGFsbGAuICovXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VCbG9jayhzb3VyY2U6IHN0cmluZywgZmFsbGJhY2tTdGF0ZTogUHJTdGF0ZSA9ICdvcGVuJyk6IEJsb2NrT3B0aW9ucyB7XG4gIGNvbnN0IG91dDogQmxvY2tPcHRpb25zID0geyBzaXplOiAnbWVkaXVtJywgc3RhdGU6IGZhbGxiYWNrU3RhdGUsIGVycm9yczogW10gfTtcbiAgZm9yIChjb25zdCByYXcgb2Ygc291cmNlLnNwbGl0KC9cXHI/XFxuLykpIHtcbiAgICBjb25zdCBsaW5lID0gcmF3LnRyaW0oKTtcbiAgICBpZiAoIWxpbmUgfHwgbGluZS5zdGFydHNXaXRoKCcjJykpIGNvbnRpbnVlO1xuICAgIGNvbnN0IG0gPSAvXihbQS1aYS16XSspXFxzKjpcXHMqKC4qKSQvLmV4ZWMobGluZSk7XG4gICAgaWYgKCFtKSB7XG4gICAgICBvdXQuZXJyb3JzLnB1c2goYE5vdCBhIFwibmFtZTogdmFsdWVcIiBsaW5lOiAke2xpbmV9YCk7XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgY29uc3Qga2V5ID0gbVsxXS50b0xvd2VyQ2FzZSgpO1xuICAgIGNvbnN0IHZhbHVlID0gbVsyXS50cmltKCkudG9Mb3dlckNhc2UoKTtcbiAgICBpZiAoa2V5ID09PSAnc2l6ZScpIHtcbiAgICAgIGlmIChTSVpFUy5pbmNsdWRlcyh2YWx1ZSBhcyBXaWRnZXRTaXplKSkgb3V0LnNpemUgPSB2YWx1ZSBhcyBXaWRnZXRTaXplO1xuICAgICAgZWxzZSBvdXQuZXJyb3JzLnB1c2goYHNpemUgbXVzdCBiZSBzbWFsbCwgbWVkaXVtIG9yIGxhcmdlLCBub3QgXCIke21bMl0udHJpbSgpfVwiLmApO1xuICAgIH0gZWxzZSBpZiAoa2V5ID09PSAnc3RhdGUnKSB7XG4gICAgICBpZiAoU1RBVEVTLmluY2x1ZGVzKHZhbHVlIGFzIFByU3RhdGUpKSBvdXQuc3RhdGUgPSB2YWx1ZSBhcyBQclN0YXRlO1xuICAgICAgZWxzZSBvdXQuZXJyb3JzLnB1c2goYHN0YXRlIG11c3QgYmUgb3BlbiwgY2xvc2VkLCBtZXJnZWQgb3IgYWxsLCBub3QgXCIke21bMl0udHJpbSgpfVwiLmApO1xuICAgIH0gZWxzZSB7XG4gICAgICBvdXQuZXJyb3JzLnB1c2goYFVua25vd24gb3B0aW9uIFwiJHttWzFdfVwiLiBVc2Ugc2l6ZSBvciBzdGF0ZS5gKTtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIG91dDtcbn1cbiIsICIvLyBUaGUgYGdpdGh1Yi13aWRnZXRgIGNvZGUgYmxvY2s6IHNpemUgYW5kIG9wdGlvbnMgYXJlIGxpbmVzIGluIHRoZSBibG9jayBib2R5LlxuaW1wb3J0IHsgTWFya2Rvd25SZW5kZXJDaGlsZCwgdHlwZSBNYXJrZG93blBvc3RQcm9jZXNzb3JDb250ZXh0IH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgdHlwZSBHaXRodWJQbHVnaW4gZnJvbSAnLi4vbWFpbic7XG5pbXBvcnQgeyBvcGVuR2l0aHViIH0gZnJvbSAnLi4vbmF2JztcbmltcG9ydCB7IHN0b3JlIH0gZnJvbSAnLi4vc3RvcmUnO1xuaW1wb3J0IHsgZHJhd1dpZGdldCwgdHlwZSBXaWRnZXRUYWIgfSBmcm9tICcuL2RyYXcnO1xuaW1wb3J0IHsgbG9hZFdpZGdldCB9IGZyb20gJy4vbG9hZCc7XG5pbXBvcnQgeyBwYXJzZUJsb2NrIH0gZnJvbSAnLi9zaXplJztcblxuZXhwb3J0IGZ1bmN0aW9uIHJlbmRlckJsb2NrKHBsdWdpbjogR2l0aHViUGx1Z2luLCBzb3VyY2U6IHN0cmluZywgZWw6IEhUTUxFbGVtZW50LCBjdHg6IE1hcmtkb3duUG9zdFByb2Nlc3NvckNvbnRleHQpOiB2b2lkIHtcbiAgY29uc3Qgb3B0cyA9IHBhcnNlQmxvY2soc291cmNlLCBwbHVnaW4uc2V0dGluZ3MucHJTdGF0ZSk7XG4gIGVsLmFkZENsYXNzKCdnaXRodWItd2lkZ2V0LWJsb2NrJyk7XG4gIGlmIChvcHRzLmVycm9ycy5sZW5ndGgpIHtcbiAgICBmb3IgKGNvbnN0IHRleHQgb2Ygb3B0cy5lcnJvcnMpIHVpLmNhbGxvdXQoZWwsIHsgdG9uZTogJ3dhcm5pbmcnLCB0ZXh0IH0pO1xuICAgIHJldHVybjtcbiAgfVxuICBsZXQgdGFiOiBXaWRnZXRUYWIgPSAncHVsbHMnO1xuICBsZXQgc2VxID0gMDtcbiAgY29uc3QgaG9zdCA9IGVsLmNyZWF0ZURpdigpO1xuICBjb25zdCBkcmF3ID0gYXN5bmMgKGZvcmNlID0gZmFsc2UpOiBQcm9taXNlPHZvaWQ+ID0+IHtcbiAgICBjb25zdCBteSA9ICsrc2VxO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgbG9hZFdpZGdldChwbHVnaW4uYXBwLCBwbHVnaW4uc2V0dGluZ3MsIG9wdHMuc2l6ZSwgb3B0cy5zdGF0ZSwgdGFiLCBmb3JjZSk7XG4gICAgICBpZiAobXkgIT09IHNlcSkgcmV0dXJuO1xuICAgICAgaG9zdC5lbXB0eSgpO1xuICAgICAgZHJhd1dpZGdldChob3N0LCBkYXRhLCB7XG4gICAgICAgIHNpemU6IG9wdHMuc2l6ZSxcbiAgICAgICAgdGFiLFxuICAgICAgICBzdGF0ZTogb3B0cy5zdGF0ZSxcbiAgICAgICAgb3BlbjogKHMpID0+IHZvaWQgb3BlbkdpdGh1YihwbHVnaW4uYXBwLCBzKSxcbiAgICAgICAgc2V0VGFiOiAodCkgPT4ge1xuICAgICAgICAgIHRhYiA9IHQ7XG4gICAgICAgICAgdm9pZCBkcmF3KCk7XG4gICAgICAgIH0sXG4gICAgICB9KTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBpZiAobXkgIT09IHNlcSkgcmV0dXJuO1xuICAgICAgaG9zdC5lbXB0eSgpO1xuICAgICAgdWkuZXJyb3JTdGF0ZShob3N0LCAoZSBhcyBFcnJvcikubWVzc2FnZSwgKCkgPT4gdm9pZCBkcmF3KHRydWUpLCB7IHZhcmlhbnQ6ICdwYW5lJyB9KTtcbiAgICB9XG4gIH07XG4gIHZvaWQgZHJhdygpO1xuICAvLyBTdG9wcyBsaXN0ZW5pbmcgd2hlbiB0aGUgbm90ZSByZWRyYXdzIG9yIGNsb3Nlcy5cbiAgY29uc3QgY2hpbGQgPSBuZXcgTWFya2Rvd25SZW5kZXJDaGlsZChlbCk7XG4gIGNoaWxkLnJlZ2lzdGVyKHN0b3JlLnN1YnNjcmliZSgoKSA9PiB2b2lkIGRyYXcoKSkpO1xuICBjdHguYWRkQ2hpbGQoY2hpbGQpO1xufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUNBLElBQUFBLG1CQUEyQztBQUMzQyxJQUFBQyxvQkFBbUI7OztBQ2NaLElBQU0sbUJBQTZCO0FBQUEsRUFDeEMsVUFBVTtBQUFBLEVBQ1YsY0FBYztBQUFBLEVBQ2QsTUFBTTtBQUFBLEVBQ04sU0FBUztBQUFBLEVBQ1QsU0FBUztBQUFBLEVBQ1QsYUFBYTtBQUFBLEVBQ2IsZUFBZTtBQUNqQjtBQUVBLElBQU0sWUFBdUIsQ0FBQyxRQUFRLFVBQVUsVUFBVSxLQUFLO0FBRS9ELFNBQVMsTUFBTSxPQUFnQixVQUEwQjtBQUN2RCxRQUFNLElBQUksT0FBTyxVQUFVLFdBQVcsUUFBUSxPQUFPLFNBQVMsT0FBTyxLQUFLLEdBQUcsRUFBRTtBQUMvRSxTQUFPLE9BQU8sU0FBUyxDQUFDLElBQUksS0FBSyxJQUFJLEtBQUssS0FBSyxJQUFJLEdBQUcsS0FBSyxNQUFNLENBQUMsQ0FBQyxDQUFDLElBQUk7QUFDMUU7QUFHTyxTQUFTLGFBQWEsT0FBMEI7QUFDckQsUUFBTSxJQUFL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QUFDdEMsVUFBTSxNQUFNLE1BQU0scUJBQUcsT0FBTyxLQUFLLEtBQUssRUFBRSxPQUFPLHVCQUF1QixPQUFPLHVCQUF1QixhQUFhLE1BQU0sUUFBUSxPQUFPLENBQUM7QUFDdkksVUFBTSxTQUFTLE9BQU8sU0FBUyxPQUFPLE9BQU8sRUFBRSxFQUFFLFFBQVEsTUFBTSxFQUFFLEdBQUcsRUFBRTtBQUN0RSxRQUFJLE9BQU8sU0FBUyxNQUFNLEVBQUcsT0FBTSxXQUFXLEtBQUssS0FBSyxFQUFFLFFBQVEsUUFBUSxPQUFPLENBQUM7QUFBQSxFQUNwRjtBQUFBLEVBRUEsTUFBTSxrQkFBaUM7QUFDckMsUUFBSTtBQUNGLFlBQU0sS0FBSyxNQUFNLE1BQU0sWUFBWSxVQUFVLEtBQUssS0FBSyxLQUFLLFFBQVEsR0FBRyxFQUFFLE9BQU8sS0FBSyxDQUFDO0FBQ3RGLFVBQUksQ0FBQyxHQUFJLFFBQU8sS0FBSyxxQkFBRyxPQUFPLGtDQUFrQztBQUNqRSxZQUFNLFdBQVcsS0FBSyxLQUFLLEVBQUUsUUFBUSxRQUFRLFFBQVEsR0FBRyxPQUFPLENBQUM7QUFBQSxJQUNsRSxTQUFTLEdBQUc7QUFDViwyQkFBRyxPQUFRLEVBQVksU0FBUyxFQUFFLE1BQU0sUUFBUSxDQUFDO0FBQUEsSUFDbkQ7QUFBQSxFQUNGO0FBQUE7QUFBQSxFQUdBLE1BQU0saUJBQWdDO0FBQ3BDLFVBQU0sS0FBSyxLQUFLO0FBQ2hCLFFBQUksQ0FBQyxHQUFJO0FBQ1QsUUFBSSxDQUFDLEtBQUssU0FBUyxlQUFlO0FBQ2hDLFNBQUcsS0FBSztBQUNSO0FBQUEsSUFDRjtBQUNBLE9BQUcsS0FBSztBQUNSLFFBQUk7QUFDRixZQUFNLE1BQU0sVUFBVSxLQUFLLEtBQUssS0FBSyxRQUFRO0FBQzdDLFlBQU0sU0FBUyxNQUFNLE1BQU0sY0FBYyxHQUFHO0FBQzVDLFlBQU0sS0FBSyxNQUFNLE1BQU0sWUFBWSxHQUFHLEVBQUUsTUFBTSxNQUFNLElBQUk7QUFDeEQsU0FBRyxRQUFRLEtBQUssR0FBRyxNQUFNLGFBQVUsR0FBRyxNQUFNLEtBQUssTUFBTTtBQUN2RCxTQUFHLFFBQVE7QUFBQSxJQUNiLFFBQVE7QUFDTixTQUFHLFFBQVEsUUFBUTtBQUNuQixTQUFHLFFBQVE7QUFBQSxJQUNiO0FBQUEsRUFDRjtBQUNGOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAiZmlsbCIsICJtYWluIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIiwgImNsYW1wIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIl0KfQo=
