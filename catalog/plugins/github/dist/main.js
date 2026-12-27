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
var import_obsidian6 = require("obsidian");
var import_helenite10 = require("helenite");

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
    checks: (r.checks?.checks ?? []).map((c) => ({ name: String(c.untrusted?.name ?? ""), conclusion: String(c.state ?? "") }))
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
var import_obsidian = require("obsidian");
var import_helenite5 = require("helenite");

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
var import_helenite3 = require("helenite");

// src/screens/detail-body.ts
var import_helenite2 = require("helenite");
function renderPullBody(side, main, pr, md) {
  import_helenite2.ui.keyValue(side, [
    { key: "Changes", value: `+${pr.additions} \u2212${pr.deletions}` },
    { key: "Files", value: `${pr.changedFiles}` },
    { key: "Updated", value: ago(pr.updatedAt) }
  ]);
  if (pr.checks.length) {
    const group = import_helenite2.ui.listGroup(side, { title: "Checks", count: pr.checks.length });
    for (const c of pr.checks) {
      import_helenite2.ui.listRow(group.body, { title: c.name, status: { text: c.conclusion.toLowerCase() || "pending", tone: checkTone(c.conclusion) } });
    }
  }
  import_helenite2.ui.sectionHeading(main, { title: "Description", level: 3 });
  md(main.createDiv({ cls: "github-md" }), pr.body.trim() || "No description.");
  import_helenite2.ui.sectionHeading(main, { title: "Comments", level: 3, extra: `${pr.comments.length}` });
  if (!pr.comments.length) return void import_helenite2.ui.emptyState(main, "No comments yet.", { variant: "inline" });
  const thread = import_helenite2.ui.thread(main);
  for (const c of pr.comments) {
    const card = import_helenite2.ui.card(thread.entry().el, { title: `${c.author} \xB7 ${ago(c.createdAt)}`, compact: true });
    md(card.body.createDiv({ cls: "github-md" }), c.body.trim());
  }
}
function renderCommitBody(side, main, c, md) {
  import_helenite2.ui.keyValue(side, [
    { key: "Commit", value: c.sha },
    { key: "Author", value: `${c.author}` },
    { key: "Email", value: c.email },
    { key: "Date", value: ago(c.date) }
  ]);
  const lines = c.stat.split("\n").filter((l) => l.trim());
  const files = lines.filter((l) => l.includes("|"));
  if (files.length) {
    const group = import_helenite2.ui.listGroup(side, { title: "Files changed", count: files.length });
    for (const line of files) {
      const [name, change] = line.split("|");
      import_helenite2.ui.listRow(group.body, { title: name.trim(), meta: change.trim() });
    }
  }
  import_helenite2.ui.sectionHeading(main, { title: "Message", level: 3 });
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
    const fold = import_helenite3.ui.disclosure(main2, { title: "Facts and checks" });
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
  if (item.kind === "pull") renderPullBody(side, main, item.data, env.md);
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
var import_helenite4 = require("helenite");
function drawToolbar(el, i) {
  const bar = import_helenite4.ui.toolbar(el, { label: "GitHub", sticky: true });
  if (i.tabs) {
    const t = i.tabs;
    import_helenite4.ui.tabs(bar, {
      tabs: [
        { id: "pulls", text: i.compact ? "PRs" : "Pull requests", badge: t.pulls },
        { id: "commits", text: "Commits", badge: t.commits }
      ],
      value: t.active,
      onSelect: (id) => i.go({ screen: id })
    });
  } else if (i.item) {
    const head = bar.createDiv({ cls: "github-toolbar-item" });
    if (i.item.status) import_helenite4.ui.statusText(head, i.item.status.text, i.item.status.tone);
    const title = head.createEl("b", { cls: "github-toolbar-title", text: i.item.title });
    title.setAttr("title", i.item.title);
  }
  bar.createSpan({ cls: "github-toolbar-gap" });
  import_helenite4.ui.button(bar, { icon: "refresh-cw", label: "Refresh", variant: "icon", onClick: () => i.refresh() });
  const url = i.url;
  if (!url) return;
  const open = () => void window.open(url);
  if (i.compact) {
    const items = [{ title: "Open on GitHub", icon: "arrow-up-right", onClick: open }];
    import_helenite4.ui.moreButton(bar, () => items);
  } else {
    import_helenite4.ui.button(bar, { icon: "arrow-up-right", label: "Open on GitHub", variant: "icon", onClick: open });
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
var GithubView = class extends import_obsidian.ItemView {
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
  markdown = new import_obsidian.Component();
  md = (parent, text) => {
    void import_obsidian.MarkdownRenderer.render(this.app, text, parent, "", this.markdown);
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
    this.watch = import_helenite5.ui.watchPane(this.contentEl, () => this.draw());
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
    for (const a of this.areas) this.scrolls.set(a.key, a.el.scrollTop);
    this.areas = [];
    const el = this.contentEl;
    el.empty();
    const s = this.state;
    const isList = s.screen === "pulls" || s.screen === "commits";
    const data = this.data;
    const item = data && !Array.isArray(data) ? data : null;
    const list = Array.isArray(data) ? data : null;
    drawToolbar(el, {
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
    const env = {
      compact: this.compact,
      md: this.md,
      go: (n) => this.go(n),
      retry: () => void this.load(true),
      scrollArea: (area, name) => this.trackScroll(area, `${key}:${name}`)
    };
    const body = el.createDiv({ cls: `github-body${this.compact ? " hel-page is-compact" : ""}` });
    if (isList) body.addClass("is-scroll");
    if (this.error) return void import_helenite5.ui.errorState(body, this.error, env.retry, { variant: "pane" });
    if (!data) {
      if (this.loading) import_helenite5.ui.loadingState(body, "Loading\u2026");
      return;
    }
    if (isList) this.trackScroll(body, `${key}:list`);
    if (item) drawItem(body, item, env);
    else if (s.screen === "pulls") drawPulls(body, data, this.plugin.settings.prState, env);
    else drawCommits(body, data, env);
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
var import_obsidian2 = require("obsidian");
var import_helenite6 = require("helenite");
var SOURCE_VAULT = "Override for this project.";
var SOURCE_GLOBAL = "Global default.";
var GithubSettingTab = class extends import_obsidian2.PluginSettingTab {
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
    const repo = import_helenite6.ui.settings.section(containerEl, "Repository");
    sourced(
      new import_obsidian2.Setting(repo).setName("Repository folder").addText(
        (t) => t.setPlaceholder("Project folder").setValue(s.repoPath).onChange(async (v) => p.setValue("repoPath", v.trim()))
      ),
      "repoPath",
      "Empty uses this project\u2019s folder."
    );
    new import_obsidian2.Setting(repo).setName("GitHub repository").setDesc("owner/name of the pull requests. Empty uses this folder\u2019s origin remote.").addText(
      (t) => t.setPlaceholder("owner/name").setValue(s.repo).onChange(async (v) => {
        s.repo = v.trim();
        await p.save();
      })
    );
    new import_obsidian2.Setting(repo).setName("GitHub account").setDesc("The account label from Settings, Accounts, turned on for this project. Empty uses the only one available. No token is stored here.").addText(
      (t) => t.setPlaceholder("Personal").setValue(s.accountLabel).onChange(async (v) => {
        s.accountLabel = v.trim();
        await p.save();
      })
    );
    const lists = import_helenite6.ui.settings.section(containerEl, "Lists");
    sourced(
      new import_obsidian2.Setting(lists).setName("Pull requests to show").addDropdown(
        (d) => d.addOptions({ open: "Open", closed: "Closed", merged: "Merged", all: "All" }).setValue(s.prState).onChange(async (v) => p.setValue("prState", v))
      ),
      "prState",
      ""
    );
    sourced(
      new import_obsidian2.Setting(lists).setName("Pull request limit").addText(
        (t) => t.setValue(String(s.prLimit)).onChange(async (v) => p.setValue("prLimit", clamp2(v, s.prLimit)))
      ),
      "prLimit",
      "1 to 100."
    );
    sourced(
      new import_obsidian2.Setting(lists).setName("Commit limit").addText(
        (t) => t.setValue(String(s.commitLimit)).onChange(async (v) => p.setValue("commitLimit", clamp2(v, s.commitLimit)))
      ),
      "commitLimit",
      "1 to 100."
    );
    const status = import_helenite6.ui.settings.section(containerEl, "Status bar");
    new import_obsidian2.Setting(status).setName("Show the branch and its pull request").addToggle(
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
var import_obsidian4 = require("obsidian");
var import_helenite8 = require("helenite");

// src/widget/draw.ts
var import_obsidian3 = require("obsidian");
var import_helenite7 = require("helenite");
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
  import_helenite7.ui.statusText(el, pr.isDraft ? "draft" : pr.state.toLowerCase(), pr.isDraft ? "default" : prTone(pr.state));
  const t = el.createSpan({ cls: "github-widget-strong", text: `PR #${pr.number}` });
  (0, import_obsidian3.setTooltip)(t, pr.title);
}
function summary(body, d) {
  const status = body.createDiv({ cls: "github-widget-status" });
  pullStatus(status, d.pull);
  body.createDiv({ cls: "github-widget-muted", text: `${d.openCount} open pull request${d.openCount === 1 ? "" : "s"}` });
}
function pullRows(parent, pulls, env, max) {
  if (!pulls.length) return void import_helenite7.ui.emptyState(parent, `No pull requests (${env.state}).`, { variant: "pane" });
  for (const pr of pulls.slice(0, max)) {
    const row = import_helenite7.ui.listRow(parent, { title: `#${pr.number} ${pr.title}`, meta: ago(pr.updatedAt) });
    (0, import_obsidian3.setTooltip)(row, pr.title);
    activate(row, `Open pull request #${pr.number}`, () => env.open({ screen: "pull", number: pr.number }));
  }
}
function commitRows(parent, commits, env) {
  if (!commits.length) return void import_helenite7.ui.emptyState(parent, "No commits.", { variant: "pane" });
  for (const c of commits) {
    const row = import_helenite7.ui.listRow(parent, { title: c.subject, meta: ago(c.date), chips: [c.short] });
    (0, import_obsidian3.setTooltip)(row, c.subject);
    activate(row, `Open commit ${c.short}`, () => env.open({ screen: "commit", sha: c.sha }));
  }
}
function drawWidget(parent, d, env) {
  const large = env.size === "large";
  const card = import_helenite7.ui.card(parent, { title: large ? "GitHub" : d.branch });
  const el = card.el;
  el.addClass("github-widget", `is-${env.size}`);
  if (!large) (0, import_obsidian3.setTooltip)(card.titleEl ?? el, d.branch);
  const list = { screen: large && env.tab === "commits" ? "commits" : "pulls" };
  activate(el, large ? "Open the GitHub view" : `Open the GitHub view for ${d.branch}`, () => env.open(list));
  const body = card.body;
  if (env.size === "small") return summary(body, d), el;
  if (env.size === "medium") {
    summary(body, d);
    pullRows(body.createDiv({ cls: "github-widget-rows" }), d.pulls, env, 2);
    return el;
  }
  const tabs = import_helenite7.ui.tabs(body, {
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
var GithubWidgetView = class extends import_obsidian4.ItemView {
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
      import_helenite8.ui.errorState(this.contentEl, this.error, () => void this.render(true), { variant: "pane" });
    }
  }
};

// src/widget/block.ts
var import_obsidian5 = require("obsidian");
var import_helenite9 = require("helenite");
function renderBlock(plugin, source, el, ctx) {
  const opts = parseBlock(source, plugin.settings.prState);
  el.addClass("github-widget-block");
  if (opts.errors.length) {
    for (const text of opts.errors) import_helenite9.ui.callout(el, { tone: "warning", text });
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
      import_helenite9.ui.errorState(host, e.message, () => void draw(true), { variant: "pane" });
    }
  };
  void draw();
  const child = new import_obsidian5.MarkdownRenderChild(el);
  child.register(store.subscribe(() => void draw()));
  ctx.addChild(child);
}

// src/main.ts
var GithubPlugin = class extends import_obsidian6.Plugin {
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
    const raw = await import_helenite10.ui.prompt(this.app, { title: "Open a pull request", label: "Pull request number", placeholder: "42", action: "Open" });
    const number = Number.parseInt(String(raw ?? "").replace(/^#/, ""), 10);
    if (Number.isFinite(number)) await openGithub(this.app, { screen: "pull", number });
  }
  async openCurrentPull() {
    try {
      const pr = await store.currentPull(ghContext(this.app, this.settings), { force: true });
      if (!pr) return void import_helenite10.ui.notice("This branch has no pull request.");
      await openGithub(this.app, { screen: "pull", number: pr.number });
    } catch (e) {
      import_helenite10.ui.notice(e.message, { kind: "error" });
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL3NldHRpbmdzLnRzIiwgIi4uL3NyYy9zZXR0aW5ncy1maWxlcy50cyIsICIuLi9zcmMvZ2gudHMiLCAiLi4vc3JjL2dpdC50cyIsICIuLi9zcmMvcGFyc2UudHMiLCAiLi4vc3JjL3B1bGxzLnRzIiwgIi4uL3NyYy9zdG9yZS50cyIsICIuLi9zcmMvdmlldy9naXRodWItdmlldy50cyIsICIuLi9zcmMvY29udGV4dC50cyIsICIuLi9zcmMvbmF2LnRzIiwgIi4uL3NyYy9zY3JlZW5zL2xpc3RzLnRzIiwgIi4uL3NyYy9zY3JlZW5zL2RldGFpbC50cyIsICIuLi9zcmMvc2NyZWVucy9kZXRhaWwtYm9keS50cyIsICIuLi9zcmMvdmlldy90b29sYmFyLnRzIiwgIi4uL3NyYy92aWV3L2hlbHBlcnMudHMiLCAiLi4vc3JjL3NldHRpbmdzLXRhYi50cyIsICIuLi9zcmMvd2lkZ2V0L3ZpZXcudHMiLCAiLi4vc3JjL3dpZGdldC9kcmF3LnRzIiwgIi4uL3NyYy93aWRnZXQvbG9hZC50cyIsICIuLi9zcmMvd2lkZ2V0L3NpemUudHMiLCAiLi4vc3JjL3dpZGdldC9ibG9jay50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gZ2l0aHViOiBhIG1vcmUgaW50ZWdyYXRlZCBHaXRIdWIgdmlldyBmb3IgSGVsZW5pdGUuIFN0YXJ0IHdpdGggUkVBRE1FLm1kLlxuaW1wb3J0IHsgUGx1Z2luLCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGdsb2JhbFRvU2F2ZSwgaXNPdmVycmlkZGVuLCBtZXJnZVNldHRpbmdzLCB3aXRoRGVmYXVsdHMsIHdpdGhPdmVycmlkZSwgdHlwZSBTZXR0aW5ncywgdHlwZSBWYXVsdE92ZXJyaWRlIH0gZnJvbSAnLi9zZXR0aW5ncyc7XG5pbXBvcnQgeyByZWFkVmF1bHRGaWxlLCB3cml0ZVZhdWx0RmlsZSB9IGZyb20gJy4vc2V0dGluZ3MtZmlsZXMnO1xuaW1wb3J0IHsgc3RvcmUgfSBmcm9tICcuL3N0b3JlJztcbmltcG9ydCB7IEdpdGh1YlZpZXcgfSBmcm9tICcuL3ZpZXcvZ2l0aHViLXZpZXcnO1xuaW1wb3J0IHsgVklFV19HSVRIVUIsIG9wZW5HaXRodWIsIG9wZW5JblNpZGViYXIgfSBmcm9tICcuL25hdic7XG5pbXBvcnQgeyBHaXRodWJTZXR0aW5nVGFiIH0gZnJvbSAnLi9zZXR0aW5ncy10YWInO1xuaW1wb3J0IHsgZ2hDb250ZXh0IH0gZnJvbSAnLi9jb250ZXh0JztcbmltcG9ydCB7IEdpdGh1YldpZGdldFZpZXcsIFZJRVdfV0lER0VUIH0gZnJvbSAnLi93aWRnZXQvdmlldyc7XG5pbXBvcnQgeyByZW5kZXJCbG9jayB9IGZyb20gJy4vd2lkZ2V0L2Jsb2NrJztcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgR2l0aHViUGx1Z2luIGV4dGVuZHMgUGx1Z2luIHtcbiAgLyoqIFRoZSBzZXR0aW5ncyBpbiB1c2U6IGdsb2JhbCBkZWZhdWx0cyB3aXRoIHRoaXMgdmF1bHQncyBgZ2l0aHViLmpzb25gIG9uIHRvcC4gKi9cbiAgZGVjbGFyZSBzZXR0aW5nczogU2V0dGluZ3M7XG4gIHByaXZhdGUgc2F2ZWQ6IHVua25vd24gPSBudWxsO1xuICBwcml2YXRlIHZhdWx0RmlsZTogdW5rbm93biA9IG51bGw7XG4gIHByaXZhdGUgc3RhdHVzRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgdGltZXI6IG51bWJlciB8IG51bGwgPSBudWxsO1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCB0aGlzLmxvYWRTZXR0aW5ncygpO1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfR0lUSFVCLCAobGVhZjogV29ya3NwYWNlTGVhZikgPT4gbmV3IEdpdGh1YlZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfV0lER0VULCAobGVhZjogV29ya3NwYWNlTGVhZikgPT4gbmV3IEdpdGh1YldpZGdldFZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMucmVnaXN0ZXJNYXJrZG93bkNvZGVCbG9ja1Byb2Nlc3NvcignZ2l0aHViLXdpZGdldCcsIChzb3VyY2UsIGVsLCBjdHgpID0+IHJlbmRlckJsb2NrKHRoaXMsIHNvdXJjZSwgZWwsIGN0eCkpO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnYWRkLXdpZGdldCcsIG5hbWU6ICdBZGQgdGhlIEdpdEh1YiB3aWRnZXQgdG8gdGhlIHNpZGUgcGFuZWwnLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLmFkZFdpZGdldCgpIH0pO1xuICAgIC8vIFRoZSByaWJib24gb3BlbnMgdGhlIGZ1bGwgdmlldzsgaW4gYSBzaWRlIHBhbmVsIHRoZSBzYW1lIHZpZXcganVzdCBkcmF3cyBjb21wYWN0LlxuICAgIHRoaXMuYWRkUmliYm9uSWNvbignZ2l0LXB1bGwtcmVxdWVzdCcsICdHaXRIdWInLCAoKSA9PiB2b2lkIG9wZW5HaXRodWIodGhpcy5hcHAsIHsgc2NyZWVuOiAncHVsbHMnIH0pKTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4nLCBuYW1lOiAnT3BlbiB0aGUgR2l0SHViIHZpZXcnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBvcGVuR2l0aHViKHRoaXMuYXBwLCB7IHNjcmVlbjogJ3B1bGxzJyB9KSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4tc2lkZWJhcicsIG5hbWU6ICdPcGVuIGluIHJpZ2h0IHNpZGViYXInLCBjYWxsYmFjazogKCkgPT4gdm9pZCBvcGVuSW5TaWRlYmFyKHRoaXMuYXBwKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3JlZnJlc2gnLCBuYW1lOiAnUmVmcmVzaCB0aGUgR2l0SHViIHZpZXcnLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLnJlZnJlc2goKSB9KTtcbiAgICB0aGlzLmFkZFNldHRpbmdUYWIobmV3IEdpdGh1YlNldHRpbmdUYWIodGhpcy5hcHAsIHRoaXMpKTtcbiAgICB0aGlzLnN0YXR1c0VsID0gdGhpcy5hZGRTdGF0dXNCYXJJdGVtKCk7XG4gICAgdGhpcy5zdGF0dXNFbC5hZGRDbGFzcygnZ2l0aHViLXN0YXR1cycpO1xuICAgIHRoaXMuc3RhdHVzRWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB2b2lkIHRoaXMub3BlbkN1cnJlbnRQdWxsKCkpO1xuICAgIHRoaXMucmVnaXN0ZXJJbnRlcnZhbCh3aW5kb3cuc2V0SW50ZXJ2YWwoKCkgPT4gdGhpcy5hcHBseVN0YXR1c0JhcigpLCA1ICogNjBfMDAwKSk7XG4gICAgdGhpcy5hcHAud29ya3NwYWNlLm9uTGF5b3V0UmVhZHkoKCkgPT4gdGhpcy5hcHBseVN0YXR1c0JhcigpKTtcbiAgfVxuXG4gIG9udW5sb2FkKCk6IHZvaWQge1xuICAgIHRoaXMuc3RhdHVzRWw/LnJlbW92ZSgpO1xuICB9XG5cbiAgLyoqIFJlYWRzIGRhdGEuanNvbiBhbmQgdGhlIHZhdWx0IGZpbGUgYWdhaW4uICovXG4gIGFzeW5jIGxvYWRTZXR0aW5ncygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnNhdmVkID0gYXdhaXQgdGhpcy5sb2FkRGF0YSgpO1xuICAgIHRoaXMudmF1bHRGaWxlID0gYXdhaXQgcmVhZFZhdWx0RmlsZSh0aGlzLmFwcCk7XG4gICAgdGhpcy5zZXR0aW5ncyA9IG1lcmdlU2V0dGluZ3ModGhpcy5zYXZlZCwgdGhpcy52YXVsdEZpbGUpO1xuICB9XG5cbiAgLyoqIFNhdmVzIHRvIGRhdGEuanNvbjsgYSBzZXR0aW5nIHRoaXMgdmF1bHQgb3ZlcnJpZGVzIGtlZXBzIGl0cyBnbG9iYWwgdmFsdWUgdGhlcmUuICovXG4gIGFzeW5jIHNhdmUoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgbmV4dCA9IGdsb2JhbFRvU2F2ZSh0aGlzLnNldHRpbmdzLCB3aXRoRGVmYXVsdHModGhpcy5zYXZlZCksIHRoaXMudmF1bHRGaWxlKTtcbiAgICB0aGlzLnNhdmVkID0gbmV4dDtcbiAgICBhd2FpdCB0aGlzLnNhdmVEYXRhKG5leHQpO1xuICB9XG5cbiAgLyoqIFRoZSBzYXZlZCBnbG9iYWwgZGVmYXVsdHMgKHdoYXQgdGhlIHNldHRpbmdzIGZhbGwgYmFjayB0byB3aXRob3V0IGEgdmF1bHQgb3ZlcnJpZGUpLiAqL1xuICBnbG9iYWxTZXR0aW5ncygpOiBTZXR0aW5ncyB7XG4gICAgcmV0dXJuIHdpdGhEZWZhdWx0cyh0aGlzLnNhdmVkKTtcbiAgfVxuXG4gIC8qKiBXaGV0aGVyIHRoaXMgdmF1bHQncyBgZ2l0aHViLmpzb25gIG92ZXJyaWRlcyBga2V5YC4gKi9cbiAgaXNPdmVycmlkZGVuKGtleToga2V5b2YgVmF1bHRPdmVycmlkZSk6IGJvb2xlYW4ge1xuICAgIHJldHVybiBpc092ZXJyaWRkZW4odGhpcy52YXVsdEZpbGUsIGtleSk7XG4gIH1cblxuICAvKiogU2V0cyBvbmUgb3ZlcnJpZGFibGUgc2V0dGluZyB3aGVyZSBpdCBsaXZlcyBub3c6IGluIHRoZSB2YXVsdCBmaWxlIHdoZW4gb3ZlcnJpZGRlbiwgZWxzZSBpbiB0aGUgZ2xvYmFsIGRlZmF1bHRzLiAqL1xuICBhc3luYyBzZXRWYWx1ZTxLIGV4dGVuZHMga2V5b2YgVmF1bHRPdmVycmlkZT4oa2V5OiBLLCB2YWx1ZTogU2V0dGluZ3NbS10pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnNldHRpbmdzW2tleV0gPSB2YWx1ZTtcbiAgICBpZiAodGhpcy5pc092ZXJyaWRkZW4oa2V5KSkgYXdhaXQgdGhpcy53cml0ZU92ZXJyaWRlKGtleSwgdmFsdWUpO1xuICAgIGVsc2UgYXdhaXQgdGhpcy5zYXZlKCk7XG4gIH1cblxuICAvKiogT3ZlcnJpZGVzIGBrZXlgIGluIHRoaXMgdmF1bHQgd2l0aCBgdmFsdWVgLCBvciB3aXRoIGB1bmRlZmluZWRgIHJlbW92ZXMgdGhlIG92ZXJyaWRlIChiYWNrIHRvIHRoZSBnbG9iYWwgZGVmYXVsdCkuICovXG4gIGFzeW5jIHdyaXRlT3ZlcnJpZGU8SyBleHRlbmRzIGtleW9mIFZhdWx0T3ZlcnJpZGU+KGtleTogSywgdmFsdWU6IFNldHRpbmdzW0tdIHwgdW5kZWZpbmVkKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy52YXVsdEZpbGUgPSB3aXRoT3ZlcnJpZGUodGhpcy52YXVsdEZpbGUsIGtleSwgdmFsdWUpO1xuICAgIGF3YWl0IHdyaXRlVmF1bHRGaWxlKHRoaXMuYXBwLCB0aGlzLnZhdWx0RmlsZSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPik7XG4gICAgdGhpcy5zZXR0aW5ncyA9IG1lcmdlU2V0dGluZ3ModGhpcy5zYXZlZCwgdGhpcy52YXVsdEZpbGUpO1xuICAgIHN0b3JlLmludmFsaWRhdGUoKTtcbiAgfVxuXG4gIC8qKiBTaG93cyB0aGUgd2lkZ2V0IGluIHRoZSByaWdodCBzaWRlIHBhbmVsLCByZXVzaW5nIG9uZSB0aGF0IGlzIGFscmVhZHkgdGhlcmUuICovXG4gIGFzeW5jIGFkZFdpZGdldCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBleGlzdGluZyA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19XSURHRVQpWzBdO1xuICAgIGNvbnN0IGxlYWYgPSBleGlzdGluZyA/PyB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0UmlnaHRMZWFmKGZhbHNlKTtcbiAgICBpZiAoIWxlYWYpIHJldHVybjtcbiAgICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfV0lER0VULCBhY3RpdmU6IHRydWUgfSk7XG4gICAgYXdhaXQgdGhpcy5hcHAud29ya3NwYWNlLnJldmVhbExlYWYobGVhZik7XG4gIH1cblxuICAvKiogUmVsb2FkcyBldmVyeSBvcGVuIEdpdEh1YiB2aWV3LiAqL1xuICBhc3luYyByZWZyZXNoKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMubG9hZFNldHRpbmdzKCk7XG4gICAgc3RvcmUuaW52YWxpZGF0ZSgpO1xuICAgIGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfR0lUSFVCKSkgYXdhaXQgKGxlYWYudmlldyBhcyBHaXRodWJWaWV3KS5sb2FkKCk7XG4gIH1cblxuICBhc3luYyBvcGVuUHVsbEJ5TnVtYmVyKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHJhdyA9IGF3YWl0IHVpLnByb21wdCh0aGlzLmFwcCwgeyB0aXRsZTogJ09wZW4gYSBwdWxsIHJlcXVlc3QnLCBsYWJlbDogJ1B1bGwgcmVxdWVzdCBudW1iZXInLCBwbGFjZWhvbGRlcjogJzQyJywgYWN0aW9uOiAnT3BlbicgfSk7XG4gICAgY29uc3QgbnVtYmVyID0gTnVtYmVyLnBhcnNlSW50KFN0cmluZyhyYXcgPz8gJycpLnJlcGxhY2UoL14jLywgJycpLCAxMCk7XG4gICAgaWYgKE51bWJlci5pc0Zpbml0ZShudW1iZXIpKSBhd2FpdCBvcGVuR2l0aHViKHRoaXMuYXBwLCB7IHNjcmVlbjogJ3B1bGwnLCBudW1iZXIgfSk7XG4gIH1cblxuICBhc3luYyBvcGVuQ3VycmVudFB1bGwoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHByID0gYXdhaXQgc3RvcmUuY3VycmVudFB1bGwoZ2hDb250ZXh0KHRoaXMuYXBwLCB0aGlzLnNldHRpbmdzKSwgeyBmb3JjZTogdHJ1ZSB9KTtcbiAgICAgIGlmICghcHIpIHJldHVybiB2b2lkIHVpLm5vdGljZSgnVGhpcyBicmFuY2ggaGFzIG5vIHB1bGwgcmVxdWVzdC4nKTtcbiAgICAgIGF3YWl0IG9wZW5HaXRodWIodGhpcy5hcHAsIHsgc2NyZWVuOiAncHVsbCcsIG51bWJlcjogcHIubnVtYmVyIH0pO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIHVpLm5vdGljZSgoZSBhcyBFcnJvcikubWVzc2FnZSwgeyBraW5kOiAnZXJyb3InIH0pO1xuICAgIH1cbiAgfVxuXG4gIC8qKiBTaG93cyB0aGUgYnJhbmNoLCBhbmQgaXRzIHB1bGwgcmVxdWVzdCB3aGVuIHRoZXJlIGlzIG9uZSwgaW4gdGhlIHN0YXR1cyBiYXIuICovXG4gIGFzeW5jIGFwcGx5U3RhdHVzQmFyKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGVsID0gdGhpcy5zdGF0dXNFbDtcbiAgICBpZiAoIWVsKSByZXR1cm47XG4gICAgaWYgKCF0aGlzLnNldHRpbmdzLnNob3dTdGF0dXNCYXIpIHtcbiAgICAgIGVsLmhpZGUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgZWwuc2hvdygpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBjdHggPSBnaENvbnRleHQodGhpcy5hcHAsIHRoaXMuc2V0dGluZ3MpO1xuICAgICAgY29uc3QgYnJhbmNoID0gYXdhaXQgc3RvcmUuY3VycmVudEJyYW5jaChjdHgpO1xuICAgICAgY29uc3QgcHIgPSBhd2FpdCBzdG9yZS5jdXJyZW50UHVsbChjdHgpLmNhdGNoKCgpID0+IG51bGwpO1xuICAgICAgZWwuc2V0VGV4dChwciA/IGAke2JyYW5jaH0gXHUwMEI3IFBSICMke3ByLm51bWJlcn1gIDogYnJhbmNoKTtcbiAgICAgIGVsLnRpdGxlID0gJ09wZW4gdGhlIHB1bGwgcmVxdWVzdCBvZiB0aGlzIGJyYW5jaCc7XG4gICAgfSBjYXRjaCB7XG4gICAgICBlbC5zZXRUZXh0KCdHaXRIdWInKTtcbiAgICAgIGVsLnRpdGxlID0gJ05vdCBhIGdpdCByZXBvc2l0b3J5LiBDaGVjayB0aGUgR2l0SHViIHNldHRpbmdzLic7XG4gICAgfVxuICB9XG59XG4iLCAiLy8gVGhlIHBsdWdpbidzIHNhdmVkIGRhdGEgKGRhdGEuanNvbikgYW5kIGl0cyBkZWZhdWx0cy4gUGxhaW4gVHlwZVNjcmlwdDogdGVzdC9zZXR0aW5ncy50ZXN0LnRzIHJ1bnMgaXQgdW5kZXIgTm9kZS5cbmltcG9ydCB0eXBlIHsgUHJTdGF0ZSB9IGZyb20gJy4vcGFyc2UnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFNldHRpbmdzIHtcbiAgLyoqIFRoZSBnaXQgcmVwb3NpdG9yeSdzIGZvbGRlci4gRW1wdHkgbWVhbnMgdGhpcyB2YXVsdCdzIGZvbGRlci4gKi9cbiAgcmVwb1BhdGg6IHN0cmluZztcbiAgLyoqIFRoZSBHaXRIdWIgYWNjb3VudCB0byB1c2UsIGFzIGxhYmVsbGVkIGluIFNldHRpbmdzLCBBY2NvdW50cy4gRW1wdHkgdXNlcyB0aGUgb25seSBvbmUgdGhpcyB2YXVsdCBtYXkgdXNlLiAqL1xuICBhY2NvdW50TGFiZWw6IHN0cmluZztcbiAgLyoqIGBvd25lci9yZXBvYCBvZiB0aGUgcHVsbCByZXF1ZXN0cy4gRW1wdHkgcmVhZHMgaXQgZnJvbSB0aGUgcmVwb3NpdG9yeSdzIG9yaWdpbiByZW1vdGUuICovXG4gIHJlcG86IHN0cmluZztcbiAgcHJTdGF0ZTogUHJTdGF0ZTtcbiAgcHJMaW1pdDogbnVtYmVyO1xuICBjb21taXRMaW1pdDogbnVtYmVyO1xuICBzaG93U3RhdHVzQmFyOiBib29sZWFuO1xufVxuXG5leHBvcnQgY29uc3QgREVGQVVMVF9TRVRUSU5HUzogU2V0dGluZ3MgPSB7XG4gIHJlcG9QYXRoOiAnJyxcbiAgYWNjb3VudExhYmVsOiAnJyxcbiAgcmVwbzogJycsXG4gIHByU3RhdGU6ICdvcGVuJyxcbiAgcHJMaW1pdDogMzAsXG4gIGNvbW1pdExpbWl0OiAzMCxcbiAgc2hvd1N0YXR1c0JhcjogdHJ1ZSxcbn07XG5cbmNvbnN0IFBSX1NUQVRFUzogUHJTdGF0ZVtdID0gWydvcGVuJywgJ2Nsb3NlZCcsICdtZXJnZWQnLCAnYWxsJ107XG5cbmZ1bmN0aW9uIGNsYW1wKHZhbHVlOiB1bmtub3duLCBmYWxsYmFjazogbnVtYmVyKTogbnVtYmVyIHtcbiAgY29uc3QgbiA9IHR5cGVvZiB2YWx1ZSA9PT0gJ251bWJlcicgPyB2YWx1ZSA6IE51bWJlci5wYXJzZUludChTdHJpbmcodmFsdWUpLCAxMCk7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUobikgPyBNYXRoLm1pbigxMDAsIE1hdGgubWF4KDEsIE1hdGgucm91bmQobikpKSA6IGZhbGxiYWNrO1xufVxuXG4vKiogV2hhdCBgbG9hZERhdGEoKWAgcmV0dXJuZWQgKG51bGwgb24gdGhlIGZpcnN0IHJ1biksIHdpdGggZXZlcnkgbWlzc2luZyBvciBiYWQgc2V0dGluZyBmaWxsZWQgaW4gZnJvbSB0aGUgZGVmYXVsdHMuICovXG5leHBvcnQgZnVuY3Rpb24gd2l0aERlZmF1bHRzKHNhdmVkOiB1bmtub3duKTogU2V0dGluZ3Mge1xuICBjb25zdCBzID0gKHNhdmVkICE9PSBudWxsICYmIHR5cGVvZiBzYXZlZCA9PT0gJ29iamVjdCcgPyBzYXZlZCA6IHt9KSBhcyBQYXJ0aWFsPFNldHRpbmdzPjtcbiAgcmV0dXJuIHtcbiAgICByZXBvUGF0aDogdHlwZW9mIHMucmVwb1BhdGggPT09ICdzdHJpbmcnID8gcy5yZXBvUGF0aCA6IERFRkFVTFRfU0VUVElOR1MucmVwb1BhdGgsXG4gICAgYWNjb3VudExhYmVsOiB0eXBlb2Ygcy5hY2NvdW50TGFiZWwgPT09ICdzdHJpbmcnID8gcy5hY2NvdW50TGFiZWwudHJpbSgpIDogREVGQVVMVF9TRVRUSU5HUy5hY2NvdW50TGFiZWwsXG4gICAgcmVwbzogdHlwZW9mIHMucmVwbyA9PT0gJ3N0cmluZycgPyBzLnJlcG8udHJpbSgpIDogREVGQVVMVF9TRVRUSU5HUy5yZXBvLFxuICAgIHByU3RhdGU6IFBSX1NUQVRFUy5pbmNsdWRlcyhzLnByU3RhdGUgYXMgUHJTdGF0ZSkgPyAocy5wclN0YXRlIGFzIFByU3RhdGUpIDogREVGQVVMVF9TRVRUSU5HUy5wclN0YXRlLFxuICAgIHByTGltaXQ6IGNsYW1wKHMucHJMaW1pdCwgREVGQVVMVF9TRVRUSU5HUy5wckxpbWl0KSxcbiAgICBjb21taXRMaW1pdDogY2xhbXAocy5jb21taXRMaW1pdCwgREVGQVVMVF9TRVRUSU5HUy5jb21taXRMaW1pdCksXG4gICAgc2hvd1N0YXR1c0JhcjogdHlwZW9mIHMuc2hvd1N0YXR1c0JhciA9PT0gJ2Jvb2xlYW4nID8gcy5zaG93U3RhdHVzQmFyIDogREVGQVVMVF9TRVRUSU5HUy5zaG93U3RhdHVzQmFyLFxuICB9O1xufVxuXG4vKiogVGhlIHNldHRpbmdzIGEgdmF1bHQgbWF5IG92ZXJyaWRlIGluIGA8Y29uZmlnRGlyPi9naXRodWIuanNvbmAuICovXG5leHBvcnQgdHlwZSBWYXVsdE92ZXJyaWRlID0gUGFydGlhbDxQaWNrPFNldHRpbmdzLCAncmVwb1BhdGgnIHwgJ3ByU3RhdGUnIHwgJ3ByTGltaXQnIHwgJ2NvbW1pdExpbWl0Jz4+O1xuXG5leHBvcnQgY29uc3QgT1ZFUlJJREVfS0VZUzogKGtleW9mIFZhdWx0T3ZlcnJpZGUpW10gPSBbJ3JlcG9QYXRoJywgJ3ByU3RhdGUnLCAncHJMaW1pdCcsICdjb21taXRMaW1pdCddO1xuXG4vKiogVGhlIHZhdWx0IGZpbGUncyBwYXRoIGluc2lkZSB0aGUgdmF1bHQuICovXG5leHBvcnQgZnVuY3Rpb24gb3ZlcnJpZGVQYXRoKGNvbmZpZ0Rpcjogc3RyaW5nKTogc3RyaW5nIHtcbiAgcmV0dXJuIGAke2NvbmZpZ0Rpcn0vZ2l0aHViLmpzb25gO1xufVxuXG4vKiogV2hhdCB0aGUgdmF1bHQgZmlsZSBoZWxkLCBrZWVwaW5nIG9ubHkgdmFsaWQgdmFsdWVzIG9mIHRoZSBvdmVycmlkYWJsZSBzZXR0aW5ncy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZU92ZXJyaWRlKHJhdzogdW5rbm93bik6IFZhdWx0T3ZlcnJpZGUge1xuICBjb25zdCBvID0gKHJhdyAhPT0gbnVsbCAmJiB0eXBlb2YgcmF3ID09PSAnb2JqZWN0JyA/IHJhdyA6IHt9KSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPjtcbiAgY29uc3Qgb3V0OiBWYXVsdE92ZXJyaWRlID0ge307XG4gIGlmICh0eXBlb2Ygby5yZXBvUGF0aCA9PT0gJ3N0cmluZycpIG91dC5yZXBvUGF0aCA9IG8ucmVwb1BhdGg7XG4gIGlmIChQUl9TVEFURVMuaW5jbHVkZXMoby5wclN0YXRlIGFzIFByU3RhdGUpKSBvdXQucHJTdGF0ZSA9IG8ucHJTdGF0ZSBhcyBQclN0YXRlO1xuICBpZiAoby5wckxpbWl0ICE9PSB1bmRlZmluZWQgJiYgTnVtYmVyLmlzRmluaXRlKE51bWJlcihvLnByTGltaXQpKSkgb3V0LnByTGltaXQgPSBjbGFtcChvLnByTGltaXQsIERFRkFVTFRfU0VUVElOR1MucHJMaW1pdCk7XG4gIGlmIChvLmNvbW1pdExpbWl0ICE9PSB1bmRlZmluZWQgJiYgTnVtYmVyLmlzRmluaXRlKE51bWJlcihvLmNvbW1pdExpbWl0KSkpIG91dC5jb21taXRMaW1pdCA9IGNsYW1wKG8uY29tbWl0TGltaXQsIERFRkFVTFRfU0VUVElOR1MuY29tbWl0TGltaXQpO1xuICByZXR1cm4gb3V0O1xufVxuXG4vKiogVGhlIGdsb2JhbCBzZXR0aW5ncyAoYGRhdGEuanNvbmApIHdpdGggdGhpcyB2YXVsdCdzIG92ZXJyaWRlcyBvbiB0b3A6IHRoZSB2YXVsdCB3aW5zLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1lcmdlU2V0dGluZ3Moc2F2ZWQ6IHVua25vd24sIHZhdWx0RmlsZTogdW5rbm93bik6IFNldHRpbmdzIHtcbiAgcmV0dXJuIHsgLi4ud2l0aERlZmF1bHRzKHNhdmVkKSwgLi4ucGFyc2VPdmVycmlkZSh2YXVsdEZpbGUpIH07XG59XG5cbi8qKiBXaGF0IHRvIHdyaXRlIHRvIGBkYXRhLmpzb25gOiB0aGUgZWRpdGVkIHNldHRpbmdzLCBidXQgYSB2YWx1ZSB0aGUgdmF1bHQgb3ZlcnJpZGVzIGtlZXBzIGl0cyBnbG9iYWwgdmFsdWUuICovXG5leHBvcnQgZnVuY3Rpb24gZ2xvYmFsVG9TYXZlKGVkaXRlZDogU2V0dGluZ3MsIGdsb2JhbDogU2V0dGluZ3MsIHZhdWx0RmlsZTogdW5rbm93bik6IFNldHRpbmdzIHtcbiAgY29uc3QgbyA9IHBhcnNlT3ZlcnJpZGUodmF1bHRGaWxlKTtcbiAgY29uc3Qgb3V0OiBTZXR0aW5ncyA9IHsgLi4uZWRpdGVkIH07XG4gIGZvciAoY29uc3QgayBvZiBPVkVSUklERV9LRVlTKSBpZiAoayBpbiBvKSAob3V0IGFzIHVua25vd24gYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pW2tdID0gZ2xvYmFsW2tdO1xuICByZXR1cm4gb3V0O1xufVxuXG4vKiogVGhlIHZhdWx0IGZpbGUncyBjb250ZW50IHdpdGggYGtleWAgc2V0IHRvIGB2YWx1ZWAgKG9yIHJlbW92ZWQgd2hlbiBgdmFsdWVgIGlzIHVuZGVmaW5lZCkuIE90aGVyIGtleXMgYXJlIGtlcHQuICovXG5leHBvcnQgZnVuY3Rpb24gd2l0aE92ZXJyaWRlKHZhdWx0RmlsZTogdW5rbm93biwga2V5OiBrZXlvZiBWYXVsdE92ZXJyaWRlLCB2YWx1ZTogVmF1bHRPdmVycmlkZVtrZXlvZiBWYXVsdE92ZXJyaWRlXSB8IHVuZGVmaW5lZCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgY29uc3QgYmFzZSA9ICh2YXVsdEZpbGUgIT09IG51bGwgJiYgdHlwZW9mIHZhdWx0RmlsZSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkodmF1bHRGaWxlKSA/IHsgLi4uKHZhdWx0RmlsZSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikgfSA6IHt9KSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPjtcbiAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIGRlbGV0ZSBiYXNlW2tleV07XG4gIGVsc2UgYmFzZVtrZXldID0gdmFsdWU7XG4gIHJldHVybiBiYXNlO1xufVxuXG4vKiogV2hldGhlciB0aGlzIHZhdWx0J3MgZmlsZSBvdmVycmlkZXMgYGtleWAuICovXG5leHBvcnQgZnVuY3Rpb24gaXNPdmVycmlkZGVuKHZhdWx0RmlsZTogdW5rbm93biwga2V5OiBrZXlvZiBWYXVsdE92ZXJyaWRlKTogYm9vbGVhbiB7XG4gIHJldHVybiBrZXkgaW4gcGFyc2VPdmVycmlkZSh2YXVsdEZpbGUpO1xufVxuIiwgIi8vIFJlYWRzIHRoZSBwZXItdmF1bHQgb3ZlcnJpZGUgZmlsZSBgPGNvbmZpZ0Rpcj4vZ2l0aHViLmpzb25gLlxuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBvdmVycmlkZVBhdGggfSBmcm9tICcuL3NldHRpbmdzJztcblxuLyoqIFRoZSBmaWxlJ3MgcGFyc2VkIEpTT04sIG9yIG51bGwgd2hlbiBpdCBpcyBtaXNzaW5nIG9yIG5vdCB2YWxpZCBKU09OLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlYWRWYXVsdEZpbGUoYXBwOiBBcHApOiBQcm9taXNlPHVua25vd24+IHtcbiAgY29uc3QgcGF0aCA9IG92ZXJyaWRlUGF0aChhcHAudmF1bHQuY29uZmlnRGlyKTtcbiAgdHJ5IHtcbiAgICBpZiAoIShhd2FpdCBhcHAudmF1bHQuYWRhcHRlci5leGlzdHMocGF0aCkpKSByZXR1cm4gbnVsbDtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShhd2FpdCBhcHAudmF1bHQuYWRhcHRlci5yZWFkKHBhdGgpKTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbn1cblxuLyoqIFdyaXRlcyB0aGUgcGVyLXZhdWx0IG92ZXJyaWRlIGZpbGU7IGFuIGVtcHR5IG9iamVjdCByZW1vdmVzIGl0IHNvIHRoZSB2YXVsdCBmYWxscyBiYWNrIHRvIHRoZSBnbG9iYWwgZGVmYXVsdHMuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gd3JpdGVWYXVsdEZpbGUoYXBwOiBBcHAsIGRhdGE6IFJlY29yZDxzdHJpbmcsIHVua25vd24+KTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHBhdGggPSBvdmVycmlkZVBhdGgoYXBwLnZhdWx0LmNvbmZpZ0Rpcik7XG4gIGlmIChPYmplY3Qua2V5cyhkYXRhKS5sZW5ndGggPT09IDApIHtcbiAgICBpZiAoYXdhaXQgYXBwLnZhdWx0LmFkYXB0ZXIuZXhpc3RzKHBhdGgpKSBhd2FpdCBhcHAudmF1bHQuYWRhcHRlci5yZW1vdmUocGF0aCk7XG4gICAgcmV0dXJuO1xuICB9XG4gIGF3YWl0IGFwcC52YXVsdC5hZGFwdGVyLndyaXRlKHBhdGgsIEpTT04uc3RyaW5naWZ5KGRhdGEsIG51bGwsIDIpKTtcbn1cbiIsICIvLyBUaGUgY2FsbHMgdGhlIHN0b3JlIG1ha2VzOiBwdWxsIHJlcXVlc3RzIHRocm91Z2ggdGhlIEdpdEh1YiBhY2NvdW50IChwdWxscy50cykgYW5kIHRoZSBjb21taXQgaGlzdG9yeSB0aHJvdWdoIGdpdCAoZ2l0LnRzKS5cbmltcG9ydCB0eXBlIHsgQXBpQ29udGV4dCB9IGZyb20gJy4vcHVsbHMnO1xuXG5leHBvcnQgKiBmcm9tICcuL2dpdCc7XG5leHBvcnQgKiBmcm9tICcuL3B1bGxzJztcbi8qKiBXaGF0IGV2ZXJ5IGNhbGwgbmVlZHM6IHRoZSByZXBvc2l0b3J5IGZvbGRlciwgdGhlIEdpdEh1YiBhY2NvdW50IGFuZCB0aGUgcmVwb3NpdG9yeS4gKi9cbmV4cG9ydCB0eXBlIEdoQ29udGV4dCA9IEFwaUNvbnRleHQ7XG4iLCAiLy8gUnVucyBnaXQgaW4gdGhlIHJlcG9zaXRvcnkgZm9sZGVyLCBmb3IgdGhlIGNvbW1pdCBoaXN0b3J5IGFuZCB0aGUgYnJhbmNoLiBBcmd1bWVudHMgZ28gc3RyYWlnaHQgdG8gdGhlIHByb2dyYW0gKG5vIHNoZWxsKS5cbmltcG9ydCB7IGV4ZWNGaWxlIH0gZnJvbSAnY2hpbGRfcHJvY2Vzcyc7XG5pbXBvcnQgeyBwYXJzZUNvbW1pdERldGFpbCwgcGFyc2VDb21taXRzLCByZXBvRnJvbVJlbW90ZSwgU0VQLCB0eXBlIENvbW1pdERldGFpbCwgdHlwZSBDb21taXRTdW1tYXJ5IH0gZnJvbSAnLi9wYXJzZSc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgR2l0Q29udGV4dCB7XG4gIC8qKiBUaGUgcmVwb3NpdG9yeSBmb2xkZXIuICovXG4gIGN3ZDogc3RyaW5nO1xufVxuXG4vKiogVGhlIEVsZWN0cm9uIGFwcCBzdGFydHMgd2l0aCB0aGUgR1VJIGBQQVRIYCwgd2hpY2ggbGFja3MgSG9tZWJyZXcncyBmb2xkZXJzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHdpdGhCaW5QYXRocyhwYXRoOiBzdHJpbmcgfCB1bmRlZmluZWQpOiBzdHJpbmcge1xuICBjb25zdCBoYXZlID0gKHBhdGggPz8gJycpLnNwbGl0KCc6JykuZmlsdGVyKEJvb2xlYW4pO1xuICBjb25zdCBleHRyYSA9IFsnL29wdC9ob21lYnJldy9iaW4nLCAnL3Vzci9sb2NhbC9iaW4nLCAnL3Vzci9iaW4nXS5maWx0ZXIoKHApID0+ICFoYXZlLmluY2x1ZGVzKHApKTtcbiAgcmV0dXJuIFsuLi5oYXZlLCAuLi5leHRyYV0uam9pbignOicpO1xufVxuXG5mdW5jdGlvbiBydW4oYXJnczogc3RyaW5nW10sIGN3ZDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgY29uc3QgZW52ID0geyAuLi5wcm9jZXNzLmVudiwgUEFUSDogd2l0aEJpblBhdGhzKHByb2Nlc3MuZW52LlBBVEgpIH07XG4gIHJldHVybiBuZXcgUHJvbWlzZSgocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgZXhlY0ZpbGUoJ2dpdCcsIGFyZ3MsIHsgY3dkLCBlbnYsIG1heEJ1ZmZlcjogMzIgKiAxMDI0ICogMTAyNCwgdGltZW91dDogMzBfMDAwIH0sIChlcnIsIHN0ZG91dCwgc3RkZXJyKSA9PiB7XG4gICAgICBpZiAoIWVycikgcmV0dXJuIHJlc29sdmUoc3Rkb3V0KTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoZXhwbGFpbihjd2QsIHN0ZGVyciB8fCBlcnIubWVzc2FnZSkpKTtcbiAgICB9KTtcbiAgfSk7XG59XG5cbi8qKiBBIHNob3J0IG1lc3NhZ2UgYSBwZXJzb24gY2FuIGFjdCBvbiwgbm90IGEgc3RhY2suICovXG5leHBvcnQgZnVuY3Rpb24gZXhwbGFpbihjd2Q6IHN0cmluZywgcmF3OiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCB0ZXh0ID0gcmF3LnRyaW0oKTtcbiAgaWYgKC9FTk9FTlQvLnRlc3QodGV4dCkpIHJldHVybiAnXCJnaXRcIiB3YXMgbm90IGZvdW5kLiBJbnN0YWxsIGdpdC4nO1xuICBpZiAoL25vdCBhIGdpdCByZXBvc2l0b3J5L2kudGVzdCh0ZXh0KSkgcmV0dXJuIGAke2N3ZH0gaXMgbm90IGEgZ2l0IHJlcG9zaXRvcnkuIFNldCB0aGUgcmVwb3NpdG9yeSBmb2xkZXIgaW4gdGhlIEdpdEh1YiBzZXR0aW5ncy5gO1xuICByZXR1cm4gdGV4dC5zcGxpdCgnXFxuJykuc2xpY2UoMCwgMykuam9pbignXFxuJykgfHwgJ2dpdCBmYWlsZWQuJztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGxpc3RDb21taXRzKGM6IEdpdENvbnRleHQsIGxpbWl0OiBudW1iZXIpOiBQcm9taXNlPENvbW1pdFN1bW1hcnlbXT4ge1xuICBjb25zdCBmb3JtYXQgPSBbJyVIJywgJyVoJywgJyVhbicsICclYUknLCAnJXMnXS5qb2luKFNFUCk7XG4gIHJldHVybiBydW4oWydsb2cnLCBgLW4ke2xpbWl0fWAsIGAtLWZvcm1hdD0ke2Zvcm1hdH1gXSwgYy5jd2QpLnRoZW4ocGFyc2VDb21taXRzKTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGdldENvbW1pdChjOiBHaXRDb250ZXh0LCBzaGE6IHN0cmluZyk6IFByb21pc2U8Q29tbWl0RGV0YWlsPiB7XG4gIGNvbnN0IGZvcm1hdCA9IFsnJUgnLCAnJWgnLCAnJWFuJywgJyVhZScsICclYUknLCAnJUInXS5qb2luKFNFUCk7XG4gIGNvbnN0IFtzaG93LCBzdGF0XSA9IGF3YWl0IFByb21pc2UuYWxsKFtydW4oWydzaG93JywgJy1zJywgYC0tZm9ybWF0PSR7Zm9ybWF0fWAsIHNoYV0sIGMuY3dkKSwgcnVuKFsnc2hvdycsICctLXN0YXQnLCAnLS1mb3JtYXQ9Jywgc2hhXSwgYy5jd2QpXSk7XG4gIHJldHVybiBwYXJzZUNvbW1pdERldGFpbChzaG93LCBzdGF0KTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGN1cnJlbnRCcmFuY2goYzogR2l0Q29udGV4dCk6IFByb21pc2U8c3RyaW5nPiB7XG4gIHJldHVybiAoYXdhaXQgcnVuKFsncmV2LXBhcnNlJywgJy0tYWJicmV2LXJlZicsICdIRUFEJ10sIGMuY3dkKSkudHJpbSgpO1xufVxuXG4vKiogYG93bmVyL3JlcG9gIG9mIHRoZSBgb3JpZ2luYCByZW1vdGUuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVtb3RlUmVwbyhjOiBHaXRDb250ZXh0KTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgY29uc3QgdXJsID0gKGF3YWl0IHJ1bihbJ3JlbW90ZScsICdnZXQtdXJsJywgJ29yaWdpbiddLCBjLmN3ZCkpLnRyaW0oKTtcbiAgY29uc3QgcmVwbyA9IHJlcG9Gcm9tUmVtb3RlKHVybCk7XG4gIGlmICghcmVwbykgdGhyb3cgbmV3IEVycm9yKGBUaGUgb3JpZ2luIHJlbW90ZSAoJHt1cmx9KSBpcyBub3QgYSBHaXRIdWIgcmVwb3NpdG9yeS4gU2V0IHRoZSByZXBvc2l0b3J5IGluIHRoZSBHaXRIdWIgc2V0dGluZ3MuYCk7XG4gIHJldHVybiByZXBvO1xufVxuIiwgIi8vIFR1cm5zIEdpdEh1YiBBUEkgcmVzdWx0cyAoYGFwcC5hY2NvdW50cy5naXRgKSBhbmQgYGdpdGAgb3V0cHV0IGludG8gcGxhaW4gb2JqZWN0cy4gTm8gT2JzaWRpYW4gb3IgSGVsZW5pdGUgaW1wb3J0cywgc28gdGhlIHRlc3RzIHJ1biB1bmRlciBOb2RlLlxuXG5leHBvcnQgdHlwZSBQclN0YXRlID0gJ29wZW4nIHwgJ2Nsb3NlZCcgfCAnbWVyZ2VkJyB8ICdhbGwnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFB1bGxTdW1tYXJ5IHtcbiAgbnVtYmVyOiBudW1iZXI7XG4gIHRpdGxlOiBzdHJpbmc7XG4gIHN0YXRlOiBzdHJpbmc7XG4gIGlzRHJhZnQ6IGJvb2xlYW47XG4gIGF1dGhvcjogc3RyaW5nO1xuICB1cGRhdGVkQXQ6IHN0cmluZztcbiAgaGVhZFJlZk5hbWU6IHN0cmluZztcbiAgdXJsOiBzdHJpbmc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUHVsbERldGFpbCBleHRlbmRzIFB1bGxTdW1tYXJ5IHtcbiAgYm9keTogc3RyaW5nO1xuICBiYXNlUmVmTmFtZTogc3RyaW5nO1xuICBjcmVhdGVkQXQ6IHN0cmluZztcbiAgYWRkaXRpb25zOiBudW1iZXI7XG4gIGRlbGV0aW9uczogbnVtYmVyO1xuICBjaGFuZ2VkRmlsZXM6IG51bWJlcjtcbiAgcmV2aWV3RGVjaXNpb246IHN0cmluZztcbiAgbGFiZWxzOiBzdHJpbmdbXTtcbiAgY29tbWVudHM6IHsgYXV0aG9yOiBzdHJpbmc7IGNyZWF0ZWRBdDogc3RyaW5nOyBib2R5OiBzdHJpbmcgfVtdO1xuICBjaGVja3M6IHsgbmFtZTogc3RyaW5nOyBjb25jbHVzaW9uOiBzdHJpbmcgfVtdO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIENvbW1pdFN1bW1hcnkge1xuICBzaGE6IHN0cmluZztcbiAgc2hvcnQ6IHN0cmluZztcbiAgYXV0aG9yOiBzdHJpbmc7XG4gIGRhdGU6IHN0cmluZztcbiAgc3ViamVjdDogc3RyaW5nO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIENvbW1pdERldGFpbCB7XG4gIHNoYTogc3RyaW5nO1xuICBzaG9ydDogc3RyaW5nO1xuICBhdXRob3I6IHN0cmluZztcbiAgZW1haWw6IHN0cmluZztcbiAgZGF0ZTogc3RyaW5nO1xuICBzdWJqZWN0OiBzdHJpbmc7XG4gIGJvZHk6IHN0cmluZztcbiAgc3RhdDogc3RyaW5nO1xufVxuXG4vKiogVGhlIGZpZWxkIHNlcGFyYXRvciBnaXQncyBgLS1mb3JtYXRgIG91dHB1dCB1c2VzIChBU0NJSSB1bml0IHNlcGFyYXRvciwgbmV2ZXIgaW4gYSBjb21taXQgbWVzc2FnZSBpbiBwcmFjdGljZSkuICovXG5leHBvcnQgY29uc3QgU0VQID0gJ1xceDFmJztcblxuLyoqIFRoZSBzbGljZSBvZiBgYXBwLmFjY291bnRzLmdpdGAgcmVzdWx0cyB0aGUgcGx1Z2luIHJlYWRzIChzZWUgSGVsZW5pdGUncyBHaXRBcGkpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBcGlQclN1bW1hcnkge1xuICBudW1iZXI6IG51bWJlcjtcbiAgc3RhdGU6IHN0cmluZztcbiAgZHJhZnQ6IGJvb2xlYW47XG4gIGF1dGhvcjogc3RyaW5nO1xuICBiYXNlOiBzdHJpbmc7XG4gIHVwZGF0ZWRBdDogc3RyaW5nO1xuICB1cmw6IHN0cmluZztcbiAgdW50cnVzdGVkOiB7IHRpdGxlOiBzdHJpbmc7IGhlYWQ6IHN0cmluZyB9O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEFwaVByIGV4dGVuZHMgQXBpUHJTdW1tYXJ5IHtcbiAgY2hlY2tzPzogeyBjaGVja3M/OiB7IHN0YXRlOiBzdHJpbmc7IHVudHJ1c3RlZDogeyBuYW1lOiBzdHJpbmcgfSB9W10gfTtcbiAgdW50cnVzdGVkOiBBcGlQclN1bW1hcnlbJ3VudHJ1c3RlZCddICYge1xuICAgIGJvZHk/OiBzdHJpbmc7XG4gICAgY29tbWVudHM/OiB7IGF1dGhvcjogc3RyaW5nOyBjcmVhdGVkQXQ6IHN0cmluZzsgdW50cnVzdGVkOiB7IGJvZHk6IHN0cmluZyB9IH1bXTtcbiAgICBmaWxlcz86IHsgcGF0aDogc3RyaW5nOyBhZGRpdGlvbnM/OiBudW1iZXI7IGRlbGV0aW9ucz86IG51bWJlciB9W107XG4gIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiB0b1B1bGxTdW1tYXJ5KHI6IEFwaVByU3VtbWFyeSk6IFB1bGxTdW1tYXJ5IHtcbiAgcmV0dXJuIHtcbiAgICBudW1iZXI6IE51bWJlcihyLm51bWJlciksXG4gICAgdGl0bGU6IFN0cmluZyhyLnVudHJ1c3RlZD8udGl0bGUgPz8gJycpLFxuICAgIHN0YXRlOiBTdHJpbmcoci5zdGF0ZSA/PyAnJykudG9VcHBlckNhc2UoKSxcbiAgICBpc0RyYWZ0OiBCb29sZWFuKHIuZHJhZnQpLFxuICAgIGF1dGhvcjogU3RyaW5nKHIuYXV0aG9yID8/ICcnKSxcbiAgICB1cGRhdGVkQXQ6IFN0cmluZyhyLnVwZGF0ZWRBdCA/PyAnJyksXG4gICAgaGVhZFJlZk5hbWU6IFN0cmluZyhyLnVudHJ1c3RlZD8uaGVhZCA/PyAnJyksXG4gICAgdXJsOiBTdHJpbmcoci51cmwgPz8gJycpLFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdG9QdWxsRGV0YWlsKHI6IEFwaVByKTogUHVsbERldGFpbCB7XG4gIGNvbnN0IGZpbGVzID0gci51bnRydXN0ZWQ/LmZpbGVzID8/IFtdO1xuICBjb25zdCBjb21tZW50cyA9IHIudW50cnVzdGVkPy5jb21tZW50cyA/PyBbXTtcbiAgcmV0dXJuIHtcbiAgICAuLi50b1B1bGxTdW1tYXJ5KHIpLFxuICAgIGJvZHk6IFN0cmluZyhyLnVudHJ1c3RlZD8uYm9keSA/PyAnJyksXG4gICAgYmFzZVJlZk5hbWU6IFN0cmluZyhyLmJhc2UgPz8gJycpLFxuICAgIC8vIFRoZSBBUEkncyBwdWxsIHJlcXVlc3QgaGFzIG5vIGNyZWF0aW9uIHRpbWU6IHRoZSBsYXN0IHVwZGF0ZSBzdGFuZHMgaW4gZm9yIGl0LlxuICAgIGNyZWF0ZWRBdDogU3RyaW5nKHIudXBkYXRlZEF0ID8/ICcnKSxcbiAgICBhZGRpdGlvbnM6IGZpbGVzLnJlZHVjZSgobiwgZikgPT4gbiArIE51bWJlcihmLmFkZGl0aW9ucyA/PyAwKSwgMCksXG4gICAgZGVsZXRpb25zOiBmaWxlcy5yZWR1Y2UoKG4sIGYpID0+IG4gKyBOdW1iZXIoZi5kZWxldGlvbnMgPz8gMCksIDApLFxuICAgIGNoYW5nZWRGaWxlczogZmlsZXMubGVuZ3RoLFxuICAgIHJldmlld0RlY2lzaW9uOiAnJyxcbiAgICBsYWJlbHM6IFtdLFxuICAgIGNvbW1lbnRzOiBjb21tZW50cy5tYXAoKGMpID0+ICh7IGF1dGhvcjogU3RyaW5nKGMuYXV0aG9yID8/ICcnKSwgY3JlYXRlZEF0OiBTdHJpbmcoYy5jcmVhdGVkQXQgPz8gJycpLCBib2R5OiBTdHJpbmcoYy51bnRydXN0ZWQ/LmJvZHkgPz8gJycpIH0pKSxcbiAgICBjaGVja3M6IChyLmNoZWNrcz8uY2hlY2tzID8/IFtdKS5tYXAoKGMpID0+ICh7IG5hbWU6IFN0cmluZyhjLnVudHJ1c3RlZD8ubmFtZSA/PyAnJyksIGNvbmNsdXNpb246IFN0cmluZyhjLnN0YXRlID8/ICcnKSB9KSksXG4gIH07XG59XG5cbi8qKiBgb3duZXIvcmVwb2Agb3V0IG9mIGEgZ2l0IHJlbW90ZSBVUkwgKGh0dHBzLCBzc2ggb3Igc2NwIHN0eWxlKSwgb3IgbnVsbCB3aGVuIGl0IGlzIG5vdCBhIEdpdEh1YiByZW1vdGUuICovXG5leHBvcnQgZnVuY3Rpb24gcmVwb0Zyb21SZW1vdGUodXJsOiBzdHJpbmcpOiBzdHJpbmcgfCBudWxsIHtcbiAgY29uc3QgbSA9IC9naXRodWJcXC5jb21bOi9dKyhbXi9cXHNdKylcXC8oW14vXFxzXSs/KSg/OlxcLmdpdCk/XFwvPyQvLmV4ZWModXJsLnRyaW0oKSk7XG4gIHJldHVybiBtID8gYCR7bVsxXX0vJHttWzJdfWAgOiBudWxsO1xufVxuXG4vKiogT3V0cHV0IG9mIGBnaXQgbG9nIC0tcHJldHR5PWZvcm1hdDolSCBTRVAgJWggU0VQICVhbiBTRVAgJWFJIFNFUCAlc2AsIG9uZSBjb21taXQgcGVyIGxpbmUuICovXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VDb21taXRzKHRleHQ6IHN0cmluZyk6IENvbW1pdFN1bW1hcnlbXSB7XG4gIHJldHVybiB0ZXh0XG4gICAgLnNwbGl0KCdcXG4nKVxuICAgIC5maWx0ZXIoKGxpbmUpID0+IGxpbmUubGVuZ3RoID4gMClcbiAgICAubWFwKChsaW5lKSA9PiB7XG4gICAgICBjb25zdCBbc2hhLCBzaG9ydCwgYXV0aG9yLCBkYXRlLCAuLi5yZXN0XSA9IGxpbmUuc3BsaXQoU0VQKTtcbiAgICAgIHJldHVybiB7IHNoYSwgc2hvcnQsIGF1dGhvciwgZGF0ZSwgc3ViamVjdDogcmVzdC5qb2luKFNFUCkgfTtcbiAgICB9KTtcbn1cblxuLyoqIGBzaG93YCBpcyBgZ2l0IHNob3cgLXMgLS1mb3JtYXQ9JUggU0VQICVoIFNFUCAlYW4gU0VQICVhZSBTRVAgJWFJIFNFUCAlQmA7IGBzdGF0YCBpcyBgZ2l0IHNob3cgLS1zdGF0IC0tZm9ybWF0PWAuICovXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VDb21taXREZXRhaWwoc2hvdzogc3RyaW5nLCBzdGF0OiBzdHJpbmcpOiBDb21taXREZXRhaWwge1xuICBjb25zdCBbc2hhLCBzaG9ydCwgYXV0aG9yLCBlbWFpbCwgZGF0ZSwgLi4ubWVzc2FnZV0gPSBzaG93LnNwbGl0KFNFUCk7XG4gIGNvbnN0IFtzdWJqZWN0LCAuLi5ib2R5XSA9IG1lc3NhZ2Uuam9pbihTRVApLnRyaW0oKS5zcGxpdCgnXFxuJyk7XG4gIHJldHVybiB7XG4gICAgc2hhLFxuICAgIHNob3J0LFxuICAgIGF1dGhvcixcbiAgICBlbWFpbCxcbiAgICBkYXRlLFxuICAgIHN1YmplY3Q6IHN1YmplY3QgPz8gJycsXG4gICAgYm9keTogYm9keS5qb2luKCdcXG4nKS50cmltKCksXG4gICAgc3RhdDogc3RhdC50cmltKCksXG4gIH07XG59XG4iLCAiLy8gUHVsbCByZXF1ZXN0cyB0aHJvdWdoIEhlbGVuaXRlJ3MgR2l0SHViIGFjY291bnQgKGBhcHAuYWNjb3VudHMuZ2l0YCkuIFRoZSB0b2tlbiBzdGF5cyBpbiB0aGUgYXBwOyBub3RoaW5nIHJ1bnMgYGdoYC5cbmltcG9ydCB0eXBlIHsgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgY3VycmVudEJyYW5jaCwgcmVtb3RlUmVwbywgdHlwZSBHaXRDb250ZXh0IH0gZnJvbSAnLi9naXQnO1xuaW1wb3J0IHsgdG9QdWxsRGV0YWlsLCB0b1B1bGxTdW1tYXJ5LCB0eXBlIEFwaVByLCB0eXBlIEFwaVByU3VtbWFyeSwgdHlwZSBQclN0YXRlLCB0eXBlIFB1bGxEZXRhaWwsIHR5cGUgUHVsbFN1bW1hcnkgfSBmcm9tICcuL3BhcnNlJztcblxuZXhwb3J0IGludGVyZmFjZSBBcGlDb250ZXh0IGV4dGVuZHMgR2l0Q29udGV4dCB7XG4gIGFwcDogQXBwO1xuICAvKiogVGhlIGFjY291bnQncyBsYWJlbCBvciBpZC4gRW1wdHkgdXNlcyB0aGUgb25seSBhY2NvdW50IHRoaXMgdmF1bHQgbWF5IHVzZS4gKi9cbiAgYWNjb3VudDogc3RyaW5nO1xuICAvKiogYG93bmVyL3JlcG9gLiBFbXB0eSByZWFkcyBpdCBmcm9tIHRoZSBvcmlnaW4gcmVtb3RlLiAqL1xuICByZXBvOiBzdHJpbmc7XG59XG5cbmludGVyZmFjZSBHaXRBcGkge1xuICBwcnMobzogeyBhY2NvdW50Pzogc3RyaW5nOyByZXBvOiBzdHJpbmc7IHN0YXRlPzogc3RyaW5nOyBsaW1pdD86IG51bWJlciB9KTogUHJvbWlzZTx7IGl0ZW1zOiBBcGlQclN1bW1hcnlbXSB9PjtcbiAgcHIobzogeyBhY2NvdW50Pzogc3RyaW5nOyByZXBvOiBzdHJpbmc7IG51bWJlcjogbnVtYmVyIH0pOiBQcm9taXNlPEFwaVByPjtcbn1cblxuZnVuY3Rpb24gYXBpKGFwcDogQXBwKTogR2l0QXBpIHtcbiAgY29uc3QgZ2l0ID0gKGFwcCBhcyB1bmtub3duIGFzIHsgYWNjb3VudHM/OiB7IGdpdD86IEdpdEFwaSB9IH0pLmFjY291bnRzPy5naXQ7XG4gIGlmICghZ2l0KSB0aHJvdyBuZXcgRXJyb3IoJ0hlbGVuaXRlXHUyMDE5cyBHaXRIdWIgYWNjb3VudHMgYXJlIG5vdCBhdmFpbGFibGUgaGVyZS4gQ29ubmVjdCBhIEdpdEh1YiBhY2NvdW50IGluIFNldHRpbmdzLCBBY2NvdW50cy4nKTtcbiAgcmV0dXJuIGdpdDtcbn1cblxuLyoqIEEgbWVzc2FnZSBhIHBlcnNvbiBjYW4gYWN0IG9uIGZvciB3aGF0IHRoZSBhY2NvdW50IGNhbGwgdGhyZXcuICovXG5mdW5jdGlvbiBleHBsYWluQXBpKGU6IHVua25vd24pOiBFcnJvciB7XG4gIGNvbnN0IHRleHQgPSBlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSk7XG4gIGlmICgvbm90IGFsbG93ZWR8bm90IGdyYW50ZWR8bm8gYWNjb3VudHxkZW5pZWQvaS50ZXN0KHRleHQpKSByZXR1cm4gbmV3IEVycm9yKGAke3RleHR9IFR1cm4gdGhlIEdpdEh1YiBhY2NvdW50IG9uIGZvciB0aGlzIHByb2plY3QgKFNldHRpbmdzLCBBY2NvdW50cykgYW5kIGNoZWNrIHRoZSBhY2NvdW50IGluIHRoZSBHaXRIdWIgc2V0dGluZ3MuYCk7XG4gIHJldHVybiBlIGluc3RhbmNlb2YgRXJyb3IgPyBlIDogbmV3IEVycm9yKHRleHQpO1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVwb09mKGM6IEFwaUNvbnRleHQpOiBQcm9taXNlPHN0cmluZz4ge1xuICByZXR1cm4gYy5yZXBvLnRyaW0oKSB8fCByZW1vdGVSZXBvKGMpO1xufVxuXG5jb25zdCBhcmcgPSAoYzogQXBpQ29udGV4dCkgPT4gKGMuYWNjb3VudC50cmltKCkgPyB7IGFjY291bnQ6IGMuYWNjb3VudC50cmltKCkgfSA6IHt9KTtcblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxpc3RQdWxscyhjOiBBcGlDb250ZXh0LCBzdGF0ZTogUHJTdGF0ZSwgbGltaXQ6IG51bWJlcik6IFByb21pc2U8UHVsbFN1bW1hcnlbXT4ge1xuICB0cnkge1xuICAgIGNvbnN0IHJlcyA9IGF3YWl0IGFwaShjLmFwcCkucHJzKHsgLi4uYXJnKGMpLCByZXBvOiBhd2FpdCByZXBvT2YoYyksIHN0YXRlOiBzdGF0ZSA9PT0gJ21lcmdlZCcgPyAnY2xvc2VkJyA6IHN0YXRlLCBsaW1pdDogc3RhdGUgPT09ICdtZXJnZWQnID8gMTAwIDogbGltaXQgfSk7XG4gICAgY29uc3QgaXRlbXMgPSByZXMuaXRlbXMubWFwKHRvUHVsbFN1bW1hcnkpO1xuICAgIHJldHVybiAoc3RhdGUgPT09ICdtZXJnZWQnID8gaXRlbXMuZmlsdGVyKChwKSA9PiBwLnN0YXRlID09PSAnTUVSR0VEJykgOiBpdGVtcykuc2xpY2UoMCwgbGltaXQpO1xuICB9IGNhdGNoIChlKSB7XG4gICAgdGhyb3cgZXhwbGFpbkFwaShlKTtcbiAgfVxufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZ2V0UHVsbChjOiBBcGlDb250ZXh0LCBudW1iZXI6IG51bWJlcik6IFByb21pc2U8UHVsbERldGFpbD4ge1xuICB0cnkge1xuICAgIHJldHVybiB0b1B1bGxEZXRhaWwoYXdhaXQgYXBpKGMuYXBwKS5wcih7IC4uLmFyZyhjKSwgcmVwbzogYXdhaXQgcmVwb09mKGMpLCBudW1iZXIgfSkpO1xuICB9IGNhdGNoIChlKSB7XG4gICAgdGhyb3cgZXhwbGFpbkFwaShlKTtcbiAgfVxufVxuXG4vKiogVGhlIG9wZW4gcHVsbCByZXF1ZXN0IG9mIHRoZSBjaGVja2VkLW91dCBicmFuY2gsIG9yIG51bGwgd2hlbiBpdCBoYXMgbm9uZS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBjdXJyZW50UHVsbChjOiBBcGlDb250ZXh0KTogUHJvbWlzZTxQdWxsU3VtbWFyeSB8IG51bGw+IHtcbiAgY29uc3QgW2JyYW5jaCwgcHVsbHNdID0gYXdhaXQgUHJvbWlzZS5hbGwoW2N1cnJlbnRCcmFuY2goYyksIGxpc3RQdWxscyhjLCAnb3BlbicsIDEwMCldKTtcbiAgcmV0dXJuIHB1bGxzLmZpbmQoKHApID0+IHAuaGVhZFJlZk5hbWUgPT09IGJyYW5jaCkgPz8gbnVsbDtcbn1cbiIsICIvLyBPbmUgY2FjaGUgb3ZlciB0aGUgR2l0SHViIGFjY291bnQgYW5kIGdpdCBjYWxscyAoZ2gudHMpIGZvciB0aGUgdmlldywgdGhlIHdpZGdldHMgYW5kIHRoZSBzdGF0dXMgYmFyLiBLZXllZCBieSByZXBvc2l0b3J5IGZvbGRlcixcbi8vIGRlLWR1cGxpY2F0ZXMgY2FsbHMgaW4gZmxpZ2h0IGFuZCB0ZWxscyBzdWJzY3JpYmVycyB3aGVuIGRhdGEgY2hhbmdlcy5cbmltcG9ydCAqIGFzIGdoIGZyb20gJy4vZ2gnO1xuaW1wb3J0IHR5cGUgeyBHaENvbnRleHQgfSBmcm9tICcuL2doJztcbmltcG9ydCB0eXBlIHsgQ29tbWl0RGV0YWlsLCBDb21taXRTdW1tYXJ5LCBQclN0YXRlLCBQdWxsRGV0YWlsLCBQdWxsU3VtbWFyeSB9IGZyb20gJy4vcGFyc2UnO1xuXG4vKiogVGhlIGNhbGxzIHRoZSBzdG9yZSBtYWtlczsgdGVzdHMgZ2l2ZSBpdCBmYWtlcy4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU291cmNlIHtcbiAgbGlzdFB1bGxzOiB0eXBlb2YgZ2gubGlzdFB1bGxzO1xuICBnZXRQdWxsOiB0eXBlb2YgZ2guZ2V0UHVsbDtcbiAgY3VycmVudFB1bGw6IHR5cGVvZiBnaC5jdXJyZW50UHVsbDtcbiAgbGlzdENvbW1pdHM6IHR5cGVvZiBnaC5saXN0Q29tbWl0cztcbiAgZ2V0Q29tbWl0OiB0eXBlb2YgZ2guZ2V0Q29tbWl0O1xuICBjdXJyZW50QnJhbmNoOiB0eXBlb2YgZ2guY3VycmVudEJyYW5jaDtcbn1cblxuaW50ZXJmYWNlIEVudHJ5IHtcbiAgZGF0YT86IHVua25vd247XG4gIGF0OiBudW1iZXI7XG4gIHByb21pc2U/OiBQcm9taXNlPHVua25vd24+O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEZldGNoT3B0aW9ucyB7XG4gIC8qKiBTa2lwIHRoZSBjYWNoZSBhbmQgZmV0Y2ggYWdhaW4uICovXG4gIGZvcmNlPzogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGNvbnN0IEZSRVNIX01TID0gMzBfMDAwO1xuXG5leHBvcnQgY2xhc3MgR2l0aHViU3RvcmUge1xuICBwcml2YXRlIGVudHJpZXMgPSBuZXcgTWFwPHN0cmluZywgRW50cnk+KCk7XG4gIHByaXZhdGUgbGlzdGVuZXJzID0gbmV3IFNldDwoKSA9PiB2b2lkPigpO1xuXG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgc291cmNlOiBTb3VyY2UgPSBnaCwgcHJpdmF0ZSBub3c6ICgpID0+IG51bWJlciA9IERhdGUubm93KSB7fVxuXG4gIC8qKiBDYWxscyBgZm5gIHdoZW5ldmVyIGNhY2hlZCBkYXRhIGNoYW5nZXMuIFJldHVybnMgdGhlIGZ1bmN0aW9uIHRoYXQgc3RvcHMgaXQuICovXG4gIHN1YnNjcmliZShmbjogKCkgPT4gdm9pZCk6ICgpID0+IHZvaWQge1xuICAgIHRoaXMubGlzdGVuZXJzLmFkZChmbik7XG4gICAgcmV0dXJuICgpID0+IHZvaWQgdGhpcy5saXN0ZW5lcnMuZGVsZXRlKGZuKTtcbiAgfVxuXG4gIGdldFB1bGxzKGM6IEdoQ29udGV4dCwgc3RhdGU6IFByU3RhdGUsIGxpbWl0OiBudW1iZXIsIG8/OiBGZXRjaE9wdGlvbnMpOiBQcm9taXNlPFB1bGxTdW1tYXJ5W10+IHtcbiAgICByZXR1cm4gdGhpcy5sb2FkKGMsIGBwdWxsczoke3N0YXRlfToke2xpbWl0fWAsICgpID0+IHRoaXMuc291cmNlLmxpc3RQdWxscyhjLCBzdGF0ZSwgbGltaXQpLCBvKTtcbiAgfVxuXG4gIGdldENvbW1pdHMoYzogR2hDb250ZXh0LCBsaW1pdDogbnVtYmVyLCBvPzogRmV0Y2hPcHRpb25zKTogUHJvbWlzZTxDb21taXRTdW1tYXJ5W10+IHtcbiAgICByZXR1cm4gdGhpcy5sb2FkKGMsIGBjb21taXRzOiR7bGltaXR9YCwgKCkgPT4gdGhpcy5zb3VyY2UubGlzdENvbW1pdHMoYywgbGltaXQpLCBvKTtcbiAgfVxuXG4gIGdldFB1bGwoYzogR2hDb250ZXh0LCBudW1iZXI6IG51bWJlciwgbz86IEZldGNoT3B0aW9ucyk6IFByb21pc2U8UHVsbERldGFpbD4ge1xuICAgIHJldHVybiB0aGlzLmxvYWQoYywgYHB1bGw6JHtudW1iZXJ9YCwgKCkgPT4gdGhpcy5zb3VyY2UuZ2V0UHVsbChjLCBudW1iZXIpLCBvKTtcbiAgfVxuXG4gIGdldENvbW1pdChjOiBHaENvbnRleHQsIHNoYTogc3RyaW5nLCBvPzogRmV0Y2hPcHRpb25zKTogUHJvbWlzZTxDb21taXREZXRhaWw+IHtcbiAgICByZXR1cm4gdGhpcy5sb2FkKGMsIGBjb21taXQ6JHtzaGF9YCwgKCkgPT4gdGhpcy5zb3VyY2UuZ2V0Q29tbWl0KGMsIHNoYSksIG8pO1xuICB9XG5cbiAgLyoqIFRoZSBwdWxsIHJlcXVlc3Qgb2YgdGhlIGNoZWNrZWQtb3V0IGJyYW5jaCwgb3IgbnVsbC4gKi9cbiAgY3VycmVudFB1bGwoYzogR2hDb250ZXh0LCBvPzogRmV0Y2hPcHRpb25zKTogUHJvbWlzZTxQdWxsU3VtbWFyeSB8IG51bGw+IHtcbiAgICByZXR1cm4gdGhpcy5sb2FkKGMsICdjdXJyZW50LXB1bGwnLCAoKSA9PiB0aGlzLnNvdXJjZS5jdXJyZW50UHVsbChjKSwgbyk7XG4gIH1cblxuICBjdXJyZW50QnJhbmNoKGM6IEdoQ29udGV4dCwgbz86IEZldGNoT3B0aW9ucyk6IFByb21pc2U8c3RyaW5nPiB7XG4gICAgcmV0dXJuIHRoaXMubG9hZChjLCAnYnJhbmNoJywgKCkgPT4gdGhpcy5zb3VyY2UuY3VycmVudEJyYW5jaChjKSwgbyk7XG4gIH1cblxuICAvKiogVGhlIGNhY2hlZCB2YWx1ZSwgd2l0aG91dCBmZXRjaGluZy4gKi9cbiAgcGVlazxUPihjOiBHaENvbnRleHQsIGtleTogc3RyaW5nKTogVCB8IHVuZGVmaW5lZCB7XG4gICAgcmV0dXJuIHRoaXMuZW50cmllcy5nZXQodGhpcy5rZXlPZihjLCBrZXkpKT8uZGF0YSBhcyBUIHwgdW5kZWZpbmVkO1xuICB9XG5cbiAgLyoqIEZvcmdldHMgd2hhdCBpcyBjYWNoZWQgZm9yIGEgcmVwb3NpdG9yeSBmb2xkZXIgKGFsbCBmb2xkZXJzIHdoZW4gbm9uZSBpcyBnaXZlbikgYW5kIG5vdGlmaWVzLiAqL1xuICBpbnZhbGlkYXRlKGM/OiBHaENvbnRleHQpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IGsgb2YgWy4uLnRoaXMuZW50cmllcy5rZXlzKCldKSB7XG4gICAgICBpZiAoIWMgfHwgay5zdGFydHNXaXRoKGAke2MuY3dkfVxcbmApKSB0aGlzLmVudHJpZXMuZGVsZXRlKGspO1xuICAgIH1cbiAgICB0aGlzLm5vdGlmeSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBrZXlPZihjOiBHaENvbnRleHQsIGtleTogc3RyaW5nKTogc3RyaW5nIHtcbiAgICByZXR1cm4gYCR7Yy5jd2R9XFxuJHtjLmFjY291bnR9fCR7Yy5yZXBvfVxcbiR7a2V5fWA7XG4gIH1cblxuICBwcml2YXRlIGxvYWQ8VD4oYzogR2hDb250ZXh0LCBrZXk6IHN0cmluZywgZmV0Y2g6ICgpID0+IFByb21pc2U8VD4sIG8/OiBGZXRjaE9wdGlvbnMpOiBQcm9taXNlPFQ+IHtcbiAgICBjb25zdCBpZCA9IHRoaXMua2V5T2YoYywga2V5KTtcbiAgICBjb25zdCBoaXQgPSB0aGlzLmVudHJpZXMuZ2V0KGlkKTtcbiAgICBpZiAoaGl0Py5wcm9taXNlKSByZXR1cm4gaGl0LnByb21pc2UgYXMgUHJvbWlzZTxUPjtcbiAgICBpZiAoaGl0ICYmICFvPy5mb3JjZSAmJiB0aGlzLm5vdygpIC0gaGl0LmF0IDwgRlJFU0hfTVMpIHJldHVybiBQcm9taXNlLnJlc29sdmUoaGl0LmRhdGEgYXMgVCk7XG4gICAgY29uc3QgZW50cnk6IEVudHJ5ID0geyBkYXRhOiBoaXQ/LmRhdGEsIGF0OiBoaXQ/LmF0ID8/IDAgfTtcbiAgICBjb25zdCBwcm9taXNlID0gZmV0Y2goKS50aGVuKFxuICAgICAgKGRhdGEpID0+IHtcbiAgICAgICAgdGhpcy5lbnRyaWVzLnNldChpZCwgeyBkYXRhLCBhdDogdGhpcy5ub3coKSB9KTtcbiAgICAgICAgdGhpcy5ub3RpZnkoKTtcbiAgICAgICAgcmV0dXJuIGRhdGE7XG4gICAgICB9LFxuICAgICAgKGVycjogdW5rbm93bikgPT4ge1xuICAgICAgICAvLyBLZWVwIHRoZSBsYXN0IGdvb2QgZGF0YTsgYSBmYWlsdXJlIGlzIG5vdCBjYWNoZWQuXG4gICAgICAgIGlmIChlbnRyeS5kYXRhID09PSB1bmRlZmluZWQpIHRoaXMuZW50cmllcy5kZWxldGUoaWQpO1xuICAgICAgICBlbHNlIHRoaXMuZW50cmllcy5zZXQoaWQsIHsgZGF0YTogZW50cnkuZGF0YSwgYXQ6IGVudHJ5LmF0IH0pO1xuICAgICAgICB0aHJvdyBlcnI7XG4gICAgICB9LFxuICAgICk7XG4gICAgZW50cnkucHJvbWlzZSA9IHByb21pc2U7XG4gICAgdGhpcy5lbnRyaWVzLnNldChpZCwgZW50cnkpO1xuICAgIHJldHVybiBwcm9taXNlO1xuICB9XG5cbiAgcHJpdmF0ZSBub3RpZnkoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBmbiBvZiBbLi4udGhpcy5saXN0ZW5lcnNdKSBmbigpO1xuICB9XG59XG5cbi8qKiBUaGUgc3RvcmUgdGhlIHdob2xlIHBsdWdpbiBzaGFyZXMuICovXG5leHBvcnQgY29uc3Qgc3RvcmUgPSBuZXcgR2l0aHViU3RvcmUoKTtcbiIsICIvLyBUaGUgb25lIGBnaXRodWJgIHZpZXc6IHB1bGwgcmVxdWVzdCBsaXN0LCBjb21taXQgbGlzdCwgYSBwdWxsIHJlcXVlc3QsIGEgY29tbWl0LiBUaGUgc2NyZWVuIGlzIHRoZSB2aWV3IHN0YXRlLCBzb1xuLy8gZXZlcnkgbW92ZSBpcyBgbGVhZi5zZXRWaWV3U3RhdGVgIGFuZCBCYWNrIGFuZCBGb3J3YXJkIHdhbGsgaXQuIEEgcmVmcmVzaCBvbmx5IHJlZHJhd3M7IGl0IG5ldmVyIGFkZHMgYSBzdGVwLlxuaW1wb3J0IHsgQ29tcG9uZW50LCBJdGVtVmlldywgTWFya2Rvd25SZW5kZXJlciwgdHlwZSBNZW51LCB0eXBlIFZpZXdTdGF0ZVJlc3VsdCwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgdHlwZSBHaXRodWJQbHVnaW4gZnJvbSAnLi4vbWFpbic7XG5pbXBvcnQgeyBnaENvbnRleHQgfSBmcm9tICcuLi9jb250ZXh0JztcbmltcG9ydCB7IFZJRVdfR0lUSFVCLCBpc0luU2lkZVBhbmVsLCBvcGVuR2l0aHViLCBvcGVuSW5TaWRlYmFyLCBwYXJzZVN0YXRlLCB0eXBlIEdpdGh1YlN0YXRlIH0gZnJvbSAnLi4vbmF2JztcbmltcG9ydCB7IHN0b3JlIH0gZnJvbSAnLi4vc3RvcmUnO1xuaW1wb3J0IHR5cGUgeyBDb21taXRTdW1tYXJ5LCBQdWxsU3VtbWFyeSB9IGZyb20gJy4uL3BhcnNlJztcbmltcG9ydCB7IGRyYXdDb21taXRzLCBkcmF3UHVsbHMgfSBmcm9tICcuLi9zY3JlZW5zL2xpc3RzJztcbmltcG9ydCB7IGRyYXdJdGVtLCBpdGVtVG9vbGJhciwgdHlwZSBJdGVtIH0gZnJvbSAnLi4vc2NyZWVucy9kZXRhaWwnO1xuaW1wb3J0IHsgZHJhd1Rvb2xiYXIgfSBmcm9tICcuL3Rvb2xiYXInO1xuaW1wb3J0IHR5cGUgeyBTY3JlZW5FbnYgfSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB7IHJlcG9VcmwsIHNjcmVlbktleSwgdGl0bGVPZiB9IGZyb20gJy4vaGVscGVycyc7XG5cbnR5cGUgRGF0YSA9IFB1bGxTdW1tYXJ5W10gfCBDb21taXRTdW1tYXJ5W10gfCBJdGVtO1xuXG5leHBvcnQgY2xhc3MgR2l0aHViVmlldyBleHRlbmRzIEl0ZW1WaWV3IHtcbiAgcHJpdmF0ZSBzdGF0ZTogR2l0aHViU3RhdGUgPSB7IHNjcmVlbjogJ3B1bGxzJyB9O1xuICBwcml2YXRlIGRhdGE6IERhdGEgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBsb2FkaW5nID0gZmFsc2U7XG4gIHByaXZhdGUgZXJyb3IgPSAnJztcbiAgcHJpdmF0ZSBzZXEgPSAwO1xuICBwcml2YXRlIHJlcG8gPSAnJztcbiAgcHJpdmF0ZSBjb21wYWN0ID0gZmFsc2U7XG4gIHByaXZhdGUgd2F0Y2g6IHsgcmVmcmVzaCgpOiB2b2lkOyBzdG9wKCk6IHZvaWQ7IHBhbmU6IHsgY29tcGFjdDogYm9vbGVhbiB9IH0gfCBudWxsID0gbnVsbDtcbiAgLyoqIFNjcm9sbCBwb3NpdGlvbnMgYnkgc2NyZWVuIGFuZCBhcmVhLCBrZXB0IGFjcm9zcyBhIHJlZHJhdyBhbmQgYWNyb3NzIEJhY2suICovXG4gIHByaXZhdGUgc2Nyb2xscyA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG4gIHByaXZhdGUgYXJlYXM6IHsgZWw6IEhUTUxFbGVtZW50OyBrZXk6IHN0cmluZyB9W10gPSBbXTtcbiAgcHJpdmF0ZSBtYXJrZG93biA9IG5ldyBDb21wb25lbnQoKTtcbiAgcHJpdmF0ZSBtZDogU2NyZWVuRW52WydtZCddID0gKHBhcmVudCwgdGV4dCkgPT4ge1xuICAgIHZvaWQgTWFya2Rvd25SZW5kZXJlci5yZW5kZXIodGhpcy5hcHAsIHRleHQsIHBhcmVudCwgJycsIHRoaXMubWFya2Rvd24pO1xuICB9O1xuXG4gIGNvbnN0cnVjdG9yKGxlYWY6IFdvcmtzcGFjZUxlYWYsIHByaXZhdGUgcGx1Z2luOiBHaXRodWJQbHVnaW4pIHtcbiAgICBzdXBlcihsZWFmKTtcbiAgfVxuXG4gIGdldFZpZXdUeXBlKCk6IHN0cmluZyB7IHJldHVybiBWSUVXX0dJVEhVQjsgfVxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcgeyByZXR1cm4gdGl0bGVPZih0aGlzLnN0YXRlKTsgfVxuICBnZXRJY29uKCk6IHN0cmluZyB7IHJldHVybiAnZ2l0LXB1bGwtcmVxdWVzdCc7IH1cblxuICBnZXRTdGF0ZSgpOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB7XG4gICAgcmV0dXJuIHsgLi4udGhpcy5zdGF0ZSB9O1xuICB9XG5cbiAgYXN5bmMgc2V0U3RhdGUoc3RhdGU6IHVua25vd24sIHJlc3VsdDogVmlld1N0YXRlUmVzdWx0KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5zdGF0ZSA9IHBhcnNlU3RhdGUoc3RhdGUpO1xuICAgIHRoaXMuZGF0YSA9IG51bGw7XG4gICAgdGhpcy5lcnJvciA9ICcnO1xuICAgIC8vIEEgc2NyZWVuIGNoYW5nZSBpcyBhIGhpc3Rvcnkgc3RlcDsgYSByZWZyZXNoIG5ldmVyIGNvbWVzIHRocm91Z2ggaGVyZS5cbiAgICByZXN1bHQuaGlzdG9yeSA9IHRydWU7XG4gICAgYXdhaXQgc3VwZXIuc2V0U3RhdGUoc3RhdGUsIHJlc3VsdCk7XG4gICAgdGhpcy5kcmF3KCk7XG4gICAgdm9pZCB0aGlzLmxvYWQoZmFsc2UpO1xuICB9XG5cbiAgYXN5bmMgb25PcGVuKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuYWRkQ2hpbGQodGhpcy5tYXJrZG93bik7XG4gICAgdGhpcy5jb250ZW50RWwuYWRkQ2xhc3MoJ2dpdGh1Yi12aWV3Jyk7XG4gICAgdGhpcy53YXRjaCA9IHVpLndhdGNoUGFuZSh0aGlzLmNvbnRlbnRFbCwgKCkgPT4gdGhpcy5kcmF3KCkpO1xuICAgIHRoaXMuY29tcGFjdCA9IHRoaXMud2F0Y2gucGFuZS5jb21wYWN0O1xuICAgIHRoaXMucmVnaXN0ZXIoc3RvcmUuc3Vic2NyaWJlKCgpID0+IHZvaWQgdGhpcy5sb2FkKGZhbHNlKSkpO1xuICAgIHRoaXMuZHJhdygpO1xuICAgIHZvaWQgdGhpcy5sb2FkKGZhbHNlKTtcbiAgfVxuXG4gIG9uUGFuZU1lbnUobWVudTogTWVudSwgc291cmNlOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBjb25zdCBpblNpZGUgPSBpc0luU2lkZVBhbmVsKHRoaXMuYXBwLCB0aGlzLmxlYWYpO1xuICAgIG1lbnUuYWRkSXRlbSgoaSkgPT5cbiAgICAgIGkuc2V0VGl0bGUoaW5TaWRlID8gJ09wZW4gaW4gbWFpbiBhcmVhJyA6ICdPcGVuIGluIHJpZ2h0IHNpZGViYXInKS5zZXRJY29uKGluU2lkZSA/ICdtYXhpbWl6ZS0yJyA6ICdwYW5lbC1yaWdodCcpLm9uQ2xpY2soKCkgPT4ge1xuICAgICAgICBpZiAoaW5TaWRlKSB2b2lkIG9wZW5HaXRodWIodGhpcy5hcHAsIHRoaXMuc3RhdGUpLnRoZW4oKCkgPT4gdGhpcy5sZWFmLmRldGFjaCgpKTtcbiAgICAgICAgZWxzZSB2b2lkIG9wZW5JblNpZGViYXIodGhpcy5hcHAsIHRoaXMubGVhZik7XG4gICAgICB9KSxcbiAgICApO1xuICAgIHN1cGVyLm9uUGFuZU1lbnUobWVudSwgc291cmNlKTtcbiAgfVxuXG4gIG9uUmVzaXplKCk6IHZvaWQge1xuICAgIHRoaXMud2F0Y2g/LnJlZnJlc2goKTtcbiAgfVxuXG4gIG9uQ2xvc2UoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy53YXRjaD8uc3RvcCgpO1xuICAgIHJldHVybiBQcm9taXNlLnJlc29sdmUoKTtcbiAgfVxuXG4gIC8qKiBGZXRjaGVzIHRoZSBzY3JlZW4ncyBkYXRhLiBgZm9yY2VgIHNraXBzIHRoZSBzaGFyZWQgY2FjaGUgKHRoZSBSZWZyZXNoIGJ1dHRvbikuICovXG4gIGFzeW5jIGxvYWQoZm9yY2UgPSB0cnVlKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgcyA9IHRoaXMuc3RhdGU7XG4gICAgY29uc3Qgc2VxID0gKyt0aGlzLnNlcTtcbiAgICB0aGlzLmxvYWRpbmcgPSAhdGhpcy5kYXRhIHx8IGZvcmNlO1xuICAgIGlmIChmb3JjZSkgdGhpcy5lcnJvciA9ICcnO1xuICAgIGlmIChmb3JjZSkgdGhpcy5kcmF3KCk7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGN0eCA9IGdoQ29udGV4dCh0aGlzLmFwcCwgdGhpcy5wbHVnaW4uc2V0dGluZ3MpO1xuICAgICAgY29uc3QgeyBwclN0YXRlLCBwckxpbWl0LCBjb21taXRMaW1pdCB9ID0gdGhpcy5wbHVnaW4uc2V0dGluZ3M7XG4gICAgICBjb25zdCBvID0geyBmb3JjZSB9O1xuICAgICAgbGV0IGRhdGE6IERhdGE7XG4gICAgICBpZiAocy5zY3JlZW4gPT09ICdwdWxscycpIGRhdGEgPSBhd2FpdCBzdG9yZS5nZXRQdWxscyhjdHgsIHByU3RhdGUsIHByTGltaXQsIG8pO1xuICAgICAgZWxzZSBpZiAocy5zY3JlZW4gPT09ICdjb21taXRzJykgZGF0YSA9IGF3YWl0IHN0b3JlLmdldENvbW1pdHMoY3R4LCBjb21taXRMaW1pdCwgbyk7XG4gICAgICBlbHNlIGlmIChzLnNjcmVlbiA9PT0gJ3B1bGwnKSBkYXRhID0geyBraW5kOiAncHVsbCcsIGRhdGE6IGF3YWl0IHN0b3JlLmdldFB1bGwoY3R4LCBzLm51bWJlciEsIG8pIH07XG4gICAgICBlbHNlIGRhdGEgPSB7IGtpbmQ6ICdjb21taXQnLCBkYXRhOiBhd2FpdCBzdG9yZS5nZXRDb21taXQoY3R4LCBzLnNoYSEsIG8pIH07XG4gICAgICBpZiAoc2VxICE9PSB0aGlzLnNlcSkgcmV0dXJuO1xuICAgICAgdGhpcy5kYXRhID0gZGF0YTtcbiAgICAgIHRoaXMuZXJyb3IgPSAnJztcbiAgICAgIHRoaXMucmVwbyA9IHJlcG9VcmwoZGF0YSkgfHwgdGhpcy5yZXBvO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGlmIChzZXEgIT09IHRoaXMuc2VxKSByZXR1cm47XG4gICAgICB0aGlzLmVycm9yID0gKGUgYXMgRXJyb3IpLm1lc3NhZ2U7XG4gICAgfVxuICAgIHRoaXMubG9hZGluZyA9IGZhbHNlO1xuICAgIHRoaXMuZHJhdygpO1xuICB9XG5cbiAgcHJpdmF0ZSBnbyhuZXh0OiBHaXRodWJTdGF0ZSk6IHZvaWQge1xuICAgIHZvaWQgdGhpcy5sZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfR0lUSFVCLCBhY3RpdmU6IHRydWUsIHN0YXRlOiB7IC4uLm5leHQgfSB9KTtcbiAgfVxuXG4gIGRyYXcoKTogdm9pZCB7XG4gICAgdGhpcy5jb21wYWN0ID0gdGhpcy53YXRjaD8ucGFuZS5jb21wYWN0ID8/IHRoaXMuY29tcGFjdDtcbiAgICBmb3IgKGNvbnN0IGEgb2YgdGhpcy5hcmVhcykgdGhpcy5zY3JvbGxzLnNldChhLmtleSwgYS5lbC5zY3JvbGxUb3ApO1xuICAgIHRoaXMuYXJlYXMgPSBbXTtcbiAgICBjb25zdCBlbCA9IHRoaXMuY29udGVudEVsO1xuICAgIGVsLmVtcHR5KCk7XG4gICAgY29uc3QgcyA9IHRoaXMuc3RhdGU7XG4gICAgY29uc3QgaXNMaXN0ID0gcy5zY3JlZW4gPT09ICdwdWxscycgfHwgcy5zY3JlZW4gPT09ICdjb21taXRzJztcbiAgICBjb25zdCBkYXRhID0gdGhpcy5kYXRhO1xuICAgIGNvbnN0IGl0ZW0gPSBkYXRhICYmICFBcnJheS5pc0FycmF5KGRhdGEpID8gZGF0YSA6IG51bGw7XG4gICAgY29uc3QgbGlzdCA9IEFycmF5LmlzQXJyYXkoZGF0YSkgPyBkYXRhIDogbnVsbDtcblxuICAgIGRyYXdUb29sYmFyKGVsLCB7XG4gICAgICBjb21wYWN0OiB0aGlzLmNvbXBhY3QsXG4gICAgICB0YWJzOiBpc0xpc3RcbiAgICAgICAgPyB7XG4gICAgICAgICAgICBhY3RpdmU6IHMuc2NyZWVuIGFzICdwdWxscycgfCAnY29tbWl0cycsXG4gICAgICAgICAgICBwdWxsczogcy5zY3JlZW4gPT09ICdwdWxscycgPyBsaXN0Py5sZW5ndGggOiB1bmRlZmluZWQsXG4gICAgICAgICAgICBjb21taXRzOiBzLnNjcmVlbiA9PT0gJ2NvbW1pdHMnID8gbGlzdD8ubGVuZ3RoIDogdW5kZWZpbmVkLFxuICAgICAgICAgIH1cbiAgICAgICAgOiB1bmRlZmluZWQsXG4gICAgICBpdGVtOiBpdGVtID8gaXRlbVRvb2xiYXIoaXRlbSwgdGhpcy5jb21wYWN0KSA6IHVuZGVmaW5lZCxcbiAgICAgIHVybDogdGhpcy51cmxGb3IoaXRlbSksXG4gICAgICBnbzogKG4pID0+IHRoaXMuZ28obiksXG4gICAgICByZWZyZXNoOiAoKSA9PiB2b2lkIHRoaXMubG9hZCh0cnVlKSxcbiAgICB9KTtcblxuICAgIGNvbnN0IGtleSA9IHNjcmVlbktleShzKTtcbiAgICBjb25zdCBlbnY6IFNjcmVlbkVudiA9IHtcbiAgICAgIGNvbXBhY3Q6IHRoaXMuY29tcGFjdCxcbiAgICAgIG1kOiB0aGlzLm1kLFxuICAgICAgZ286IChuKSA9PiB0aGlzLmdvKG4pLFxuICAgICAgcmV0cnk6ICgpID0+IHZvaWQgdGhpcy5sb2FkKHRydWUpLFxuICAgICAgc2Nyb2xsQXJlYTogKGFyZWEsIG5hbWUpID0+IHRoaXMudHJhY2tTY3JvbGwoYXJlYSwgYCR7a2V5fToke25hbWV9YCksXG4gICAgfTtcbiAgICBjb25zdCBib2R5ID0gZWwuY3JlYXRlRGl2KHsgY2xzOiBgZ2l0aHViLWJvZHkke3RoaXMuY29tcGFjdCA/ICcgaGVsLXBhZ2UgaXMtY29tcGFjdCcgOiAnJ31gIH0pO1xuICAgIGlmIChpc0xpc3QpIGJvZHkuYWRkQ2xhc3MoJ2lzLXNjcm9sbCcpO1xuICAgIGlmICh0aGlzLmVycm9yKSByZXR1cm4gdm9pZCB1aS5lcnJvclN0YXRlKGJvZHksIHRoaXMuZXJyb3IsIGVudi5yZXRyeSwgeyB2YXJpYW50OiAncGFuZScgfSk7XG4gICAgaWYgKCFkYXRhKSB7XG4gICAgICBpZiAodGhpcy5sb2FkaW5nKSB1aS5sb2FkaW5nU3RhdGUoYm9keSwgJ0xvYWRpbmdcdTIwMjYnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKGlzTGlzdCkgdGhpcy50cmFja1Njcm9sbChib2R5LCBgJHtrZXl9Omxpc3RgKTtcbiAgICBpZiAoaXRlbSkgZHJhd0l0ZW0oYm9keSwgaXRlbSwgZW52KTtcbiAgICBlbHNlIGlmIChzLnNjcmVlbiA9PT0gJ3B1bGxzJykgZHJhd1B1bGxzKGJvZHksIGRhdGEgYXMgUHVsbFN1bW1hcnlbXSwgdGhpcy5wbHVnaW4uc2V0dGluZ3MucHJTdGF0ZSwgZW52KTtcbiAgICBlbHNlIGRyYXdDb21taXRzKGJvZHksIGRhdGEgYXMgQ29tbWl0U3VtbWFyeVtdLCBlbnYpO1xuICB9XG5cbiAgcHJpdmF0ZSB0cmFja1Njcm9sbChlbDogSFRNTEVsZW1lbnQsIGtleTogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5hcmVhcy5wdXNoKHsgZWwsIGtleSB9KTtcbiAgICBjb25zdCBzYXZlZCA9IHRoaXMuc2Nyb2xscy5nZXQoa2V5KTtcbiAgICBpZiAoc2F2ZWQpIGVsLnNjcm9sbFRvcCA9IHNhdmVkO1xuICB9XG5cbiAgcHJpdmF0ZSB1cmxGb3IoaXRlbTogSXRlbSB8IG51bGwpOiBzdHJpbmcgfCB1bmRlZmluZWQge1xuICAgIGNvbnN0IHMgPSB0aGlzLnN0YXRlO1xuICAgIGlmIChpdGVtPy5raW5kID09PSAncHVsbCcpIHJldHVybiBpdGVtLmRhdGEudXJsO1xuICAgIGlmICghdGhpcy5yZXBvKSByZXR1cm4gdW5kZWZpbmVkO1xuICAgIGlmIChzLnNjcmVlbiA9PT0gJ3B1bGxzJykgcmV0dXJuIGAke3RoaXMucmVwb30vcHVsbHNgO1xuICAgIGlmIChzLnNjcmVlbiA9PT0gJ2NvbW1pdHMnKSByZXR1cm4gYCR7dGhpcy5yZXBvfS9jb21taXRzYDtcbiAgICBpZiAocy5zY3JlZW4gPT09ICdjb21taXQnKSByZXR1cm4gYCR7dGhpcy5yZXBvfS9jb21taXQvJHtzLnNoYX1gO1xuICAgIHJldHVybiB1bmRlZmluZWQ7XG4gIH1cbn1cbiIsICJpbXBvcnQgdHlwZSB7IEFwcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgU2V0dGluZ3MgfSBmcm9tICcuL3NldHRpbmdzJztcbmltcG9ydCB0eXBlIHsgR2hDb250ZXh0IH0gZnJvbSAnLi9naCc7XG5cbi8qKiBXaGVyZSBnaXQgcnVucyAodGhlIHJlcG9zaXRvcnkgZm9sZGVyLCBvciB0aGlzIHZhdWx0J3MgZm9sZGVyKSwgYW5kIHdoaWNoIGFjY291bnQgYW5kIHJlcG9zaXRvcnkgdGhlIHB1bGwgcmVxdWVzdHMgY29tZSBmcm9tLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGdoQ29udGV4dChhcHA6IEFwcCwgczogU2V0dGluZ3MpOiBHaENvbnRleHQge1xuICBjb25zdCBhZGFwdGVyID0gYXBwLnZhdWx0LmFkYXB0ZXIgYXMgeyBnZXRCYXNlUGF0aD86ICgpID0+IHN0cmluZyB9O1xuICByZXR1cm4geyBhcHAsIGN3ZDogcy5yZXBvUGF0aC50cmltKCkgfHwgYWRhcHRlci5nZXRCYXNlUGF0aD8uKCkgfHwgJy4nLCBhY2NvdW50OiBzLmFjY291bnRMYWJlbC50cmltKCksIHJlcG86IHMucmVwby50cmltKCkgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGFnbyhpc286IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IHQgPSBEYXRlLnBhcnNlKGlzbyk7XG4gIGlmIChOdW1iZXIuaXNOYU4odCkpIHJldHVybiBpc287XG4gIGNvbnN0IG1pbnMgPSBNYXRoLnJvdW5kKChEYXRlLm5vdygpIC0gdCkgLyA2MF8wMDApO1xuICBpZiAobWlucyA8IDYwKSByZXR1cm4gYCR7TWF0aC5tYXgobWlucywgMCl9IG1pbiBhZ29gO1xuICBpZiAobWlucyA8IDYwICogMjQpIHJldHVybiBgJHtNYXRoLnJvdW5kKG1pbnMgLyA2MCl9IGggYWdvYDtcbiAgaWYgKG1pbnMgPCA2MCAqIDI0ICogMzApIHJldHVybiBgJHtNYXRoLnJvdW5kKG1pbnMgLyAxNDQwKX0gZCBhZ29gO1xuICByZXR1cm4gbmV3IERhdGUodCkudG9Mb2NhbGVEYXRlU3RyaW5nKCk7XG59XG5cbi8qKiBUb25lIG9mIGEgUFIgc3RhdGUgb3IgY2hlY2sgY29uY2x1c2lvbiwgZm9yIGEgc3RhdHVzIHRleHQuICovXG5leHBvcnQgZnVuY3Rpb24gcHJUb25lKHN0YXRlOiBzdHJpbmcpOiAnc3VjY2VzcycgfCAnZGFuZ2VyJyB8ICdhY2NlbnQnIHwgJ2RlZmF1bHQnIHtcbiAgc3dpdGNoIChzdGF0ZS50b1VwcGVyQ2FzZSgpKSB7XG4gICAgY2FzZSAnT1BFTic6IHJldHVybiAnc3VjY2Vzcyc7XG4gICAgY2FzZSAnTUVSR0VEJzogcmV0dXJuICdhY2NlbnQnO1xuICAgIGNhc2UgJ0NMT1NFRCc6IHJldHVybiAnZGFuZ2VyJztcbiAgICBkZWZhdWx0OiByZXR1cm4gJ2RlZmF1bHQnO1xuICB9XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjaGVja1RvbmUoY29uY2x1c2lvbjogc3RyaW5nKTogJ3N1Y2Nlc3MnIHwgJ2RhbmdlcicgfCAnd2FybmluZycgfCAnZGVmYXVsdCcge1xuICBjb25zdCBjID0gY29uY2x1c2lvbi50b1VwcGVyQ2FzZSgpO1xuICBpZiAoYyA9PT0gJ1NVQ0NFU1MnKSByZXR1cm4gJ3N1Y2Nlc3MnO1xuICBpZiAoWydGQUlMVVJFJywgJ0VSUk9SJywgJ1RJTUVEX09VVCcsICdDQU5DRUxMRUQnLCAnQUNUSU9OX1JFUVVJUkVEJ10uaW5jbHVkZXMoYykpIHJldHVybiAnZGFuZ2VyJztcbiAgaWYgKFsnUEVORElORycsICdRVUVVRUQnLCAnSU5fUFJPR1JFU1MnLCAnTkVVVFJBTCcsICdTS0lQUEVEJywgJ0VYUEVDVEVEJ10uaW5jbHVkZXMoYykpIHJldHVybiAnd2FybmluZyc7XG4gIHJldHVybiAnZGVmYXVsdCc7XG59XG4iLCAiLy8gTmF2aWdhdGlvbiBzdGF0ZSBvZiB0aGUgYGdpdGh1YmAgdmlldyBhbmQgdGhlIG9uZSBoZWxwZXIgZXZlcnkgd2lkZ2V0IGFuZCBjb21tYW5kIHVzZXMgdG8gb3BlbiBpdC5cbmltcG9ydCB0eXBlIHsgQXBwLCBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuXG5leHBvcnQgY29uc3QgVklFV19HSVRIVUIgPSAnZ2l0aHViJztcblxuZXhwb3J0IHR5cGUgR2l0aHViU2NyZWVuID0gJ3B1bGxzJyB8ICdjb21taXRzJyB8ICdwdWxsJyB8ICdjb21taXQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEdpdGh1YlN0YXRlIHtcbiAgc2NyZWVuOiBHaXRodWJTY3JlZW47XG4gIC8qKiBQdWxsIHJlcXVlc3QgbnVtYmVyLCBvbiB0aGUgYHB1bGxgIHNjcmVlbi4gKi9cbiAgbnVtYmVyPzogbnVtYmVyO1xuICAvKiogQ29tbWl0IGhhc2gsIG9uIHRoZSBgY29tbWl0YCBzY3JlZW4uICovXG4gIHNoYT86IHN0cmluZztcbn1cblxuLyoqIEEgc3RhdGUgcmVhZCBmcm9tIHNhdmVkIHZpZXcgc3RhdGU6IGFueXRoaW5nIHVudXNhYmxlIGJlY29tZXMgdGhlIHB1bGwgcmVxdWVzdCBsaXN0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlU3RhdGUocmF3OiB1bmtub3duKTogR2l0aHViU3RhdGUge1xuICBjb25zdCBzID0gKHJhdyAhPT0gbnVsbCAmJiB0eXBlb2YgcmF3ID09PSAnb2JqZWN0JyA/IHJhdyA6IHt9KSBhcyB7IHNjcmVlbj86IHVua25vd247IG51bWJlcj86IHVua25vd247IHNoYT86IHVua25vd24gfTtcbiAgaWYgKHMuc2NyZWVuID09PSAncHVsbCcgJiYgdHlwZW9mIHMubnVtYmVyID09PSAnbnVtYmVyJyAmJiBOdW1iZXIuaXNJbnRlZ2VyKHMubnVtYmVyKSAmJiBzLm51bWJlciA+IDApIHtcbiAgICByZXR1cm4geyBzY3JlZW46ICdwdWxsJywgbnVtYmVyOiBzLm51bWJlciB9O1xuICB9XG4gIGlmIChzLnNjcmVlbiA9PT0gJ2NvbW1pdCcgJiYgdHlwZW9mIHMuc2hhID09PSAnc3RyaW5nJyAmJiBzLnNoYS50cmltKCkpIHJldHVybiB7IHNjcmVlbjogJ2NvbW1pdCcsIHNoYTogcy5zaGEudHJpbSgpIH07XG4gIGlmIChzLnNjcmVlbiA9PT0gJ2NvbW1pdHMnKSByZXR1cm4geyBzY3JlZW46ICdjb21taXRzJyB9O1xuICByZXR1cm4geyBzY3JlZW46ICdwdWxscycgfTtcbn1cblxudHlwZSBSb290ID0gdW5rbm93bjtcbmludGVyZmFjZSBTcGxpdHMge1xuICBsZWZ0U3BsaXQ/OiBSb290O1xuICByaWdodFNwbGl0PzogUm9vdDtcbn1cblxuLyoqIFRydWUgd2hlbiB0aGUgbGVhZiBzaXRzIGluIGEgc2lkZSBwYW5lbC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpc0luU2lkZVBhbmVsKGFwcDogQXBwLCBsZWFmOiBXb3Jrc3BhY2VMZWFmKTogYm9vbGVhbiB7XG4gIHJldHVybiAhaXNNYWluKGFwcCwgbGVhZik7XG59XG5cbi8qKiBUcnVlIHdoZW4gdGhlIGxlYWYgc2l0cyBpbiB0aGUgbWFpbiBhcmVhLCBub3QgaW4gYSBzaWRlIHBhbmVsLiAqL1xuZnVuY3Rpb24gaXNNYWluKGFwcDogQXBwLCBsZWFmOiBXb3Jrc3BhY2VMZWFmKTogYm9vbGVhbiB7XG4gIGNvbnN0IHsgbGVmdFNwbGl0LCByaWdodFNwbGl0IH0gPSBhcHAud29ya3NwYWNlIGFzIHVua25vd24gYXMgU3BsaXRzO1xuICBjb25zdCByb290ID0gbGVhZi5nZXRSb290KCkgYXMgUm9vdDtcbiAgcmV0dXJuIHJvb3QgIT09IGxlZnRTcGxpdCAmJiByb290ICE9PSByaWdodFNwbGl0O1xufVxuXG4vKipcbiAqIFNob3dzIGEgc2NyZWVuIG9mIHRoZSBHaXRIdWIgdmlldzogcmV1c2VzIGEgYGdpdGh1YmAgbGVhZiBvdXRzaWRlIHRoZSBzaWRlIHBhbmVscywgb3IgbWFrZXMgYSB0YWIuXG4gKiBTZXRzIHRoZSB2aWV3IHN0YXRlIHNvIEJhY2sgYW5kIEZvcndhcmQgd2FsayB0aGUgc2NyZWVucy5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIG9wZW5HaXRodWIoYXBwOiBBcHAsIHN0YXRlOiBHaXRodWJTdGF0ZSk6IFByb21pc2U8V29ya3NwYWNlTGVhZj4ge1xuICBjb25zdCBsZWFmID0gYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19HSVRIVUIpLmZpbmQoKGwpID0+IGlzTWFpbihhcHAsIGwpKSA/PyBhcHAud29ya3NwYWNlLmdldExlYWYoJ3RhYicpO1xuICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfR0lUSFVCLCBzdGF0ZTogeyAuLi5wYXJzZVN0YXRlKHN0YXRlKSB9LCBhY3RpdmU6IHRydWUgfSk7XG4gIGFwcC53b3Jrc3BhY2UucmV2ZWFsTGVhZihsZWFmKTtcbiAgcmV0dXJuIGxlYWY7XG59XG5cbi8qKiBTaG93cyB0aGUgR2l0SHViIHZpZXcgaW4gdGhlIHJpZ2h0IHNpZGUgcGFuZWwsIHdoZXJlIGl0IGRyYXdzIGNvbXBhY3QuIE1vdmVzIGBmcm9tYCB0aGVyZSwgb3IgcmV1c2VzIGEgcGFuZWwgbGVhZi4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBvcGVuSW5TaWRlYmFyKGFwcDogQXBwLCBmcm9tPzogV29ya3NwYWNlTGVhZik6IFByb21pc2U8V29ya3NwYWNlTGVhZiB8IG51bGw+IHtcbiAgY29uc3Qgc3RhdGUgPSBwYXJzZVN0YXRlKGZyb20gPyAoZnJvbS52aWV3IGFzIHVua25vd24gYXMgeyBnZXRTdGF0ZSgpOiB1bmtub3duIH0pLmdldFN0YXRlKCkgOiB7IHNjcmVlbjogJ3B1bGxzJyB9KTtcbiAgY29uc3QgbGVhZiA9IGFwcC53b3Jrc3BhY2UuZ2V0UmlnaHRMZWFmKGZhbHNlKTtcbiAgaWYgKCFsZWFmKSByZXR1cm4gbnVsbDtcbiAgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX0dJVEhVQiwgc3RhdGU6IHsgLi4uc3RhdGUgfSwgYWN0aXZlOiB0cnVlIH0pO1xuICBhcHAud29ya3NwYWNlLnJldmVhbExlYWYobGVhZik7XG4gIGlmIChmcm9tKSBmcm9tLmRldGFjaCgpO1xuICByZXR1cm4gbGVhZjtcbn1cbiIsICIvLyBUaGUgdHdvIGxpc3Qgc2NyZWVuczogcHVsbCByZXF1ZXN0cyBhbmQgY29tbWl0cy4gQSByb3cgb3BlbnMgdGhlIGl0ZW0gYXMgYW5vdGhlciBzY3JlZW4gb2YgdGhlIHNhbWUgdmlldy5cbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgYWdvLCBwclRvbmUgfSBmcm9tICcuLi9jb250ZXh0JztcbmltcG9ydCB0eXBlIHsgQ29tbWl0U3VtbWFyeSwgUHVsbFN1bW1hcnkgfSBmcm9tICcuLi9wYXJzZSc7XG5pbXBvcnQgdHlwZSB7IFNjcmVlbkVudiB9IGZyb20gJy4uL3ZpZXcvdHlwZXMnO1xuXG5leHBvcnQgZnVuY3Rpb24gZHJhd1B1bGxzKGVsOiBIVE1MRWxlbWVudCwgcHVsbHM6IFB1bGxTdW1tYXJ5W10sIGZpbHRlcjogc3RyaW5nLCBlbnY6IFNjcmVlbkVudik6IHZvaWQge1xuICBpZiAoIXB1bGxzLmxlbmd0aCkgcmV0dXJuIHZvaWQgdWkuZW1wdHlTdGF0ZShlbCwgYE5vIHB1bGwgcmVxdWVzdHMgKCR7ZmlsdGVyfSkuYCwgeyB2YXJpYW50OiAncGFuZScgfSk7XG4gIGNvbnN0IGdyb3VwID0gdWkubGlzdEdyb3VwKGVsLCB7IHRpdGxlOiBmaWx0ZXJbMF0udG9VcHBlckNhc2UoKSArIGZpbHRlci5zbGljZSgxKSwgY291bnQ6IHB1bGxzLmxlbmd0aCB9KTtcbiAgZm9yIChjb25zdCBwciBvZiBwdWxscykge1xuICAgIHVpLmxpc3RSb3coZ3JvdXAuYm9keSwge1xuICAgICAgdGl0bGU6IGAjJHtwci5udW1iZXJ9ICR7cHIudGl0bGV9YCxcbiAgICAgIC8vIFRoZSBzdWIgbGluZSBpcyBmb3Igd2lkZSBwYW5lczsgbmFycm93IGtlZXBzIG9uZSBsaW5lIHBlciByb3cuXG4gICAgICBzdWI6IGVudi5jb21wYWN0ID8gdW5kZWZpbmVkIDogYCR7cHIuYXV0aG9yfSBcdTAwQjcgJHtwci5oZWFkUmVmTmFtZX1gLFxuICAgICAgbWV0YTogYWdvKHByLnVwZGF0ZWRBdCksXG4gICAgICBzdGF0dXM6IHsgdGV4dDogcHIuaXNEcmFmdCA/ICdkcmFmdCcgOiBwci5zdGF0ZS50b0xvd2VyQ2FzZSgpLCB0b25lOiBwci5pc0RyYWZ0ID8gJ2RlZmF1bHQnIDogcHJUb25lKHByLnN0YXRlKSB9LFxuICAgICAgb25DbGljazogKCkgPT4gZW52LmdvKHsgc2NyZWVuOiAncHVsbCcsIG51bWJlcjogcHIubnVtYmVyIH0pLFxuICAgIH0pO1xuICB9XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBkcmF3Q29tbWl0cyhlbDogSFRNTEVsZW1lbnQsIGNvbW1pdHM6IENvbW1pdFN1bW1hcnlbXSwgZW52OiBTY3JlZW5FbnYpOiB2b2lkIHtcbiAgaWYgKCFjb21taXRzLmxlbmd0aCkgcmV0dXJuIHZvaWQgdWkuZW1wdHlTdGF0ZShlbCwgJ05vIGNvbW1pdHMuJywgeyB2YXJpYW50OiAncGFuZScgfSk7XG4gIGNvbnN0IGdyb3VwID0gdWkubGlzdEdyb3VwKGVsLCB7IHRpdGxlOiAnQ29tbWl0cycsIGNvdW50OiBjb21taXRzLmxlbmd0aCB9KTtcbiAgZm9yIChjb25zdCBjIG9mIGNvbW1pdHMpIHtcbiAgICB1aS5saXN0Um93KGdyb3VwLmJvZHksIHtcbiAgICAgIHRpdGxlOiBjLnN1YmplY3QsXG4gICAgICBzdWI6IGVudi5jb21wYWN0ID8gdW5kZWZpbmVkIDogYy5hdXRob3IsXG4gICAgICBtZXRhOiBhZ28oYy5kYXRlKSxcbiAgICAgIGNoaXBzOiBbYy5zaG9ydF0sXG4gICAgICBvbkNsaWNrOiAoKSA9PiBlbnYuZ28oeyBzY3JlZW46ICdjb21taXQnLCBzaGE6IGMuc2hhIH0pLFxuICAgIH0pO1xuICB9XG59XG4iLCAiLy8gVGhlIGl0ZW0gc2NyZWVuczogb25lIHB1bGwgcmVxdWVzdCBvciBvbmUgY29tbWl0LiBXaWRlOiB0d28gY29sdW1ucyB0aGF0IHNjcm9sbCBvbiB0aGVpciBvd24uXG4vLyBOYXJyb3c6IG9uZSBjb2x1bW4sIHdpdGggRmFjdHMgYW5kIENoZWNrcyBmb2xkZWQgaW50byBhIGRpc2Nsb3N1cmUgYWJvdmUgdGhlIGRlc2NyaXB0aW9uLlxuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBhZ28sIHByVG9uZSB9IGZyb20gJy4uL2NvbnRleHQnO1xuaW1wb3J0IHR5cGUgeyBDb21taXREZXRhaWwsIFB1bGxEZXRhaWwgfSBmcm9tICcuLi9wYXJzZSc7XG5pbXBvcnQgdHlwZSB7IFNjcmVlbkVudiB9IGZyb20gJy4uL3ZpZXcvdHlwZXMnO1xuaW1wb3J0IHsgcmVuZGVyQ29tbWl0Qm9keSwgcmVuZGVyUHVsbEJvZHkgfSBmcm9tICcuL2RldGFpbC1ib2R5JztcblxuZXhwb3J0IHR5cGUgSXRlbSA9IHsga2luZDogJ3B1bGwnOyBkYXRhOiBQdWxsRGV0YWlsIH0gfCB7IGtpbmQ6ICdjb21taXQnOyBkYXRhOiBDb21taXREZXRhaWwgfTtcblxuZXhwb3J0IGZ1bmN0aW9uIGRyYXdJdGVtKGVsOiBIVE1MRWxlbWVudCwgaXRlbTogSXRlbSwgZW52OiBTY3JlZW5FbnYpOiB2b2lkIHtcbiAgY29uc3Qgd3JhcCA9IGVsLmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1zcGxpdC13cmFwJyB9KTtcbiAgY29uc3Qgc3BsaXQgPSB3cmFwLmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1zcGxpdCcgfSk7XG4gIGlmIChlbnYuY29tcGFjdCkge1xuICAgIC8vIE9uZSBjb2x1bW46IHRpdGxlIGFuZCBtZXRhLCBGYWN0cyBhbmQgQ2hlY2tzIGluIGEgY2xvc2VkIGRpc2Nsb3N1cmUsIHRoZW4gdGhlIGNvbnRlbnQuXG4gICAgc3BsaXQuYWRkQ2xhc3MoJ2lzLWNvbXBhY3QnKTtcbiAgICBjb25zdCBtYWluID0gc3BsaXQuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLW1haW4nIH0pO1xuICAgIGRyYXdIZWFkKG1haW4sIGl0ZW0pO1xuICAgIGNvbnN0IGZvbGQgPSB1aS5kaXNjbG9zdXJlKG1haW4sIHsgdGl0bGU6ICdGYWN0cyBhbmQgY2hlY2tzJyB9KTtcbiAgICBmaWxsKGZvbGQuYm9keSwgbWFpbi5jcmVhdGVEaXYoKSwgaXRlbSwgZW52KTtcbiAgICBlbnYuc2Nyb2xsQXJlYShtYWluLCAnbWFpbicpO1xuICAgIHJldHVybjtcbiAgfVxuICBjb25zdCBzaWRlID0gc3BsaXQuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLXNpZGUnIH0pO1xuICBjb25zdCBtYWluID0gc3BsaXQuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLW1haW4nIH0pO1xuICBkcmF3SGVhZChtYWluLCBpdGVtKTtcbiAgZmlsbChzaWRlLCBtYWluLCBpdGVtLCBlbnYpO1xuICBlbnYuc2Nyb2xsQXJlYShzaWRlLCAnc2lkZScpO1xuICBlbnYuc2Nyb2xsQXJlYShtYWluLCAnbWFpbicpO1xufVxuXG5mdW5jdGlvbiBmaWxsKHNpZGU6IEhUTUxFbGVtZW50LCBtYWluOiBIVE1MRWxlbWVudCwgaXRlbTogSXRlbSwgZW52OiBTY3JlZW5FbnYpOiB2b2lkIHtcbiAgaWYgKGl0ZW0ua2luZCA9PT0gJ3B1bGwnKSByZW5kZXJQdWxsQm9keShzaWRlLCBtYWluLCBpdGVtLmRhdGEsIGVudi5tZCk7XG4gIGVsc2UgcmVuZGVyQ29tbWl0Qm9keShzaWRlLCBtYWluLCBpdGVtLmRhdGEsIGVudi5tZCk7XG59XG5cbmZ1bmN0aW9uIGRyYXdIZWFkKGVsOiBIVE1MRWxlbWVudCwgaXRlbTogSXRlbSk6IHZvaWQge1xuICBjb25zdCBoZWFkID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLWhlYWQnIH0pO1xuICBpZiAoaXRlbS5raW5kID09PSAncHVsbCcpIHtcbiAgICBjb25zdCBwciA9IGl0ZW0uZGF0YTtcbiAgICBoZWFkLmNyZWF0ZUVsKCdoMicsIHsgY2xzOiAnZ2l0aHViLXRpdGxlJywgdGV4dDogcHIudGl0bGUgfSk7XG4gICAgaGVhZC5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItbWV0YScsIHRleHQ6IGAke3ByLmF1dGhvcn0gXHUwMEI3IHVwZGF0ZWQgJHthZ28ocHIudXBkYXRlZEF0KX0gXHUwMEI3ICR7cHIuaGVhZFJlZk5hbWV9IFx1MjE5MiAke3ByLmJhc2VSZWZOYW1lfWAgfSk7XG4gIH0gZWxzZSB7XG4gICAgY29uc3QgYyA9IGl0ZW0uZGF0YTtcbiAgICBoZWFkLmNyZWF0ZUVsKCdoMicsIHsgY2xzOiAnZ2l0aHViLXRpdGxlJywgdGV4dDogYy5zdWJqZWN0IH0pO1xuICAgIGhlYWQuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLW1ldGEnLCB0ZXh0OiBgJHtjLnNob3J0fSBcdTAwQjcgJHtjLmF1dGhvcn0gXHUwMEI3ICR7YWdvKGMuZGF0ZSl9YCB9KTtcbiAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gaXRlbVRvb2xiYXIoaXRlbTogSXRlbSwgY29tcGFjdDogYm9vbGVhbik6IHsgc3RhdHVzPzogeyB0ZXh0OiBzdHJpbmc7IHRvbmU6IFJldHVyblR5cGU8dHlwZW9mIHByVG9uZT4gfTsgdGl0bGU6IHN0cmluZyB9IHtcbiAgaWYgKGl0ZW0ua2luZCA9PT0gJ3B1bGwnKSB7XG4gICAgY29uc3QgcHIgPSBpdGVtLmRhdGE7XG4gICAgcmV0dXJuIHsgc3RhdHVzOiB7IHRleHQ6IHByLmlzRHJhZnQgPyAnZHJhZnQnIDogcHIuc3RhdGUudG9Mb3dlckNhc2UoKSwgdG9uZTogcHIuaXNEcmFmdCA/ICdkZWZhdWx0JyA6IHByVG9uZShwci5zdGF0ZSkgfSwgdGl0bGU6IGNvbXBhY3QgPyBgIyR7cHIubnVtYmVyfWAgOiBgIyR7cHIubnVtYmVyfSAke3ByLnRpdGxlfWAgfTtcbiAgfVxuICByZXR1cm4geyB0aXRsZTogaXRlbS5kYXRhLnNob3J0IH07XG59XG4iLCAiLy8gVGhlIHR3byBjb2x1bW5zIG9mIHRoZSBkZXRhaWwgdmlldzogdGhlIHNpZGUgcmFpbCAoZmFjdHMsIGNoZWNrcywgZmlsZXMpIGFuZCB0aGUgbWFpbiBjb250ZW50IChkZXNjcmlwdGlvbiwgY29tbWVudHMpLlxuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgdHlwZSB7IE1hcmtkb3duIH0gZnJvbSAnLi4vbWFya2Rvd24nO1xuaW1wb3J0IHR5cGUgeyBDb21taXREZXRhaWwsIFB1bGxEZXRhaWwgfSBmcm9tICcuLi9wYXJzZSc7XG5pbXBvcnQgeyBhZ28sIGNoZWNrVG9uZSB9IGZyb20gJy4uL2NvbnRleHQnO1xuXG5leHBvcnQgZnVuY3Rpb24gcmVuZGVyUHVsbEJvZHkoc2lkZTogSFRNTEVsZW1lbnQsIG1haW46IEhUTUxFbGVtZW50LCBwcjogUHVsbERldGFpbCwgbWQ6IE1hcmtkb3duKTogdm9pZCB7XG4gIHVpLmtleVZhbHVlKHNpZGUsIFtcbiAgICB7IGtleTogJ0NoYW5nZXMnLCB2YWx1ZTogYCske3ByLmFkZGl0aW9uc30gXHUyMjEyJHtwci5kZWxldGlvbnN9YCB9LFxuICAgIHsga2V5OiAnRmlsZXMnLCB2YWx1ZTogYCR7cHIuY2hhbmdlZEZpbGVzfWAgfSxcbiAgICB7IGtleTogJ1VwZGF0ZWQnLCB2YWx1ZTogYWdvKHByLnVwZGF0ZWRBdCkgfSxcbiAgXSk7XG4gIGlmIChwci5jaGVja3MubGVuZ3RoKSB7XG4gICAgY29uc3QgZ3JvdXAgPSB1aS5saXN0R3JvdXAoc2lkZSwgeyB0aXRsZTogJ0NoZWNrcycsIGNvdW50OiBwci5jaGVja3MubGVuZ3RoIH0pO1xuICAgIGZvciAoY29uc3QgYyBvZiBwci5jaGVja3MpIHtcbiAgICAgIHVpLmxpc3RSb3coZ3JvdXAuYm9keSwgeyB0aXRsZTogYy5uYW1lLCBzdGF0dXM6IHsgdGV4dDogYy5jb25jbHVzaW9uLnRvTG93ZXJDYXNlKCkgfHwgJ3BlbmRpbmcnLCB0b25lOiBjaGVja1RvbmUoYy5jb25jbHVzaW9uKSB9IH0pO1xuICAgIH1cbiAgfVxuXG4gIHVpLnNlY3Rpb25IZWFkaW5nKG1haW4sIHsgdGl0bGU6ICdEZXNjcmlwdGlvbicsIGxldmVsOiAzIH0pO1xuICBtZChtYWluLmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1tZCcgfSksIHByLmJvZHkudHJpbSgpIHx8ICdObyBkZXNjcmlwdGlvbi4nKTtcblxuICB1aS5zZWN0aW9uSGVhZGluZyhtYWluLCB7IHRpdGxlOiAnQ29tbWVudHMnLCBsZXZlbDogMywgZXh0cmE6IGAke3ByLmNvbW1lbnRzLmxlbmd0aH1gIH0pO1xuICBpZiAoIXByLmNvbW1lbnRzLmxlbmd0aCkgcmV0dXJuIHZvaWQgdWkuZW1wdHlTdGF0ZShtYWluLCAnTm8gY29tbWVudHMgeWV0LicsIHsgdmFyaWFudDogJ2lubGluZScgfSk7XG4gIGNvbnN0IHRocmVhZCA9IHVpLnRocmVhZChtYWluKTtcbiAgZm9yIChjb25zdCBjIG9mIHByLmNvbW1lbnRzKSB7XG4gICAgY29uc3QgY2FyZCA9IHVpLmNhcmQodGhyZWFkLmVudHJ5KCkuZWwsIHsgdGl0bGU6IGAke2MuYXV0aG9yfSBcdTAwQjcgJHthZ28oYy5jcmVhdGVkQXQpfWAsIGNvbXBhY3Q6IHRydWUgfSk7XG4gICAgbWQoY2FyZC5ib2R5LmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1tZCcgfSksIGMuYm9keS50cmltKCkpO1xuICB9XG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZW5kZXJDb21taXRCb2R5KHNpZGU6IEhUTUxFbGVtZW50LCBtYWluOiBIVE1MRWxlbWVudCwgYzogQ29tbWl0RGV0YWlsLCBtZDogTWFya2Rvd24pOiB2b2lkIHtcbiAgdWkua2V5VmFsdWUoc2lkZSwgW1xuICAgIHsga2V5OiAnQ29tbWl0JywgdmFsdWU6IGMuc2hhIH0sXG4gICAgeyBrZXk6ICdBdXRob3InLCB2YWx1ZTogYCR7Yy5hdXRob3J9YCB9LFxuICAgIHsga2V5OiAnRW1haWwnLCB2YWx1ZTogYy5lbWFpbCB9LFxuICAgIHsga2V5OiAnRGF0ZScsIHZhbHVlOiBhZ28oYy5kYXRlKSB9LFxuICBdKTtcbiAgLy8gYGdpdCBzaG93IC0tc3RhdGAgbGluZXMgYXJlIFwicGF0aCB8IDQgKystLVwiLCB0aGVuIGEgc3VtbWFyeSBsaW5lIFwiMiBmaWxlcyBjaGFuZ2VkLCAuLi5cIi5cbiAgY29uc3QgbGluZXMgPSBjLnN0YXQuc3BsaXQoJ1xcbicpLmZpbHRlcigobCkgPT4gbC50cmltKCkpO1xuICBjb25zdCBmaWxlcyA9IGxpbmVzLmZpbHRlcigobCkgPT4gbC5pbmNsdWRlcygnfCcpKTtcbiAgaWYgKGZpbGVzLmxlbmd0aCkge1xuICAgIGNvbnN0IGdyb3VwID0gdWkubGlzdEdyb3VwKHNpZGUsIHsgdGl0bGU6ICdGaWxlcyBjaGFuZ2VkJywgY291bnQ6IGZpbGVzLmxlbmd0aCB9KTtcbiAgICBmb3IgKGNvbnN0IGxpbmUgb2YgZmlsZXMpIHtcbiAgICAgIGNvbnN0IFtuYW1lLCBjaGFuZ2VdID0gbGluZS5zcGxpdCgnfCcpO1xuICAgICAgdWkubGlzdFJvdyhncm91cC5ib2R5LCB7IHRpdGxlOiBuYW1lLnRyaW0oKSwgbWV0YTogY2hhbmdlLnRyaW0oKSB9KTtcbiAgICB9XG4gIH1cblxuICB1aS5zZWN0aW9uSGVhZGluZyhtYWluLCB7IHRpdGxlOiAnTWVzc2FnZScsIGxldmVsOiAzIH0pO1xuICBtZChtYWluLmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1tZCcgfSksIGMuYm9keSB8fCBjLnN1YmplY3QpO1xufVxuIiwgIi8vIFRoZSBzdGlja3kgdG9vbGJhciBvZiB0aGUgYGdpdGh1YmAgdmlldzogdGFicyBvciB0aGUgaXRlbSdzIHRpdGxlIG9uIHRoZSBsZWZ0LCBpY29uIGJ1dHRvbnMgb24gdGhlIHJpZ2h0LlxuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgdHlwZSB7IE1lbnVJdGVtU3BlYyB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIHsgR2l0aHViU3RhdGUgfSBmcm9tICcuLi9uYXYnO1xuXG50eXBlIFRhYiA9ICdwdWxscycgfCAnY29tbWl0cyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgVG9vbGJhcklucHV0IHtcbiAgY29tcGFjdDogYm9vbGVhbjtcbiAgLyoqIFRhYnMgb2YgdGhlIGxpc3Qgc2NyZWVuczogY291bnRzIG9uY2UgbG9hZGVkLiAqL1xuICB0YWJzPzogeyBhY3RpdmU6IFRhYjsgcHVsbHM/OiBudW1iZXI7IGNvbW1pdHM/OiBudW1iZXIgfTtcbiAgLyoqIFRoZSBpdGVtIHNjcmVlbnM6IGEgc3RhdHVzIHdvcmQgYW5kIGEgdGl0bGUuICovXG4gIGl0ZW0/OiB7IHN0YXR1cz86IHsgdGV4dDogc3RyaW5nOyB0b25lOiAnc3VjY2VzcycgfCAnZGFuZ2VyJyB8ICdhY2NlbnQnIHwgJ2RlZmF1bHQnIH07IHRpdGxlOiBzdHJpbmcgfTtcbiAgLyoqIFRoZSBwYWdlIG9uIEdpdEh1YiBmb3IgdGhpcyBzY3JlZW4sIHdoZW4gaXQgaXMga25vd24uICovXG4gIHVybD86IHN0cmluZztcbiAgZ28oc3RhdGU6IEdpdGh1YlN0YXRlKTogdm9pZDtcbiAgcmVmcmVzaCgpOiB2b2lkO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZHJhd1Rvb2xiYXIoZWw6IEhUTUxFbGVtZW50LCBpOiBUb29sYmFySW5wdXQpOiB2b2lkIHtcbiAgY29uc3QgYmFyID0gdWkudG9vbGJhcihlbCwgeyBsYWJlbDogJ0dpdEh1YicsIHN0aWNreTogdHJ1ZSB9KTtcbiAgaWYgKGkudGFicykge1xuICAgIGNvbnN0IHQgPSBpLnRhYnM7XG4gICAgdWkudGFiczxUYWI+KGJhciwge1xuICAgICAgdGFiczogW1xuICAgICAgICB7IGlkOiAncHVsbHMnLCB0ZXh0OiBpLmNvbXBhY3QgPyAnUFJzJyA6ICdQdWxsIHJlcXVlc3RzJywgYmFkZ2U6IHQucHVsbHMgfSxcbiAgICAgICAgeyBpZDogJ2NvbW1pdHMnLCB0ZXh0OiAnQ29tbWl0cycsIGJhZGdlOiB0LmNvbW1pdHMgfSxcbiAgICAgIF0sXG4gICAgICB2YWx1ZTogdC5hY3RpdmUsXG4gICAgICBvblNlbGVjdDogKGlkKSA9PiBpLmdvKHsgc2NyZWVuOiBpZCB9KSxcbiAgICB9KTtcbiAgfSBlbHNlIGlmIChpLml0ZW0pIHtcbiAgICBjb25zdCBoZWFkID0gYmFyLmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi10b29sYmFyLWl0ZW0nIH0pO1xuICAgIGlmIChpLml0ZW0uc3RhdHVzKSB1aS5zdGF0dXNUZXh0KGhlYWQsIGkuaXRlbS5zdGF0dXMudGV4dCwgaS5pdGVtLnN0YXR1cy50b25lKTtcbiAgICBjb25zdCB0aXRsZSA9IGhlYWQuY3JlYXRlRWwoJ2InLCB7IGNsczogJ2dpdGh1Yi10b29sYmFyLXRpdGxlJywgdGV4dDogaS5pdGVtLnRpdGxlIH0pO1xuICAgIHRpdGxlLnNldEF0dHIoJ3RpdGxlJywgaS5pdGVtLnRpdGxlKTtcbiAgfVxuICBiYXIuY3JlYXRlU3Bhbih7IGNsczogJ2dpdGh1Yi10b29sYmFyLWdhcCcgfSk7XG4gIHVpLmJ1dHRvbihiYXIsIHsgaWNvbjogJ3JlZnJlc2gtY3cnLCBsYWJlbDogJ1JlZnJlc2gnLCB2YXJpYW50OiAnaWNvbicsIG9uQ2xpY2s6ICgpID0+IGkucmVmcmVzaCgpIH0pO1xuICBjb25zdCB1cmwgPSBpLnVybDtcbiAgaWYgKCF1cmwpIHJldHVybjtcbiAgY29uc3Qgb3BlbiA9ICgpID0+IHZvaWQgd2luZG93Lm9wZW4odXJsKTtcbiAgaWYgKGkuY29tcGFjdCkge1xuICAgIGNvbnN0IGl0ZW1zOiBNZW51SXRlbVNwZWNbXSA9IFt7IHRpdGxlOiAnT3BlbiBvbiBHaXRIdWInLCBpY29uOiAnYXJyb3ctdXAtcmlnaHQnLCBvbkNsaWNrOiBvcGVuIH1dO1xuICAgIHVpLm1vcmVCdXR0b24oYmFyLCAoKSA9PiBpdGVtcyk7XG4gIH0gZWxzZSB7XG4gICAgdWkuYnV0dG9uKGJhciwgeyBpY29uOiAnYXJyb3ctdXAtcmlnaHQnLCBsYWJlbDogJ09wZW4gb24gR2l0SHViJywgdmFyaWFudDogJ2ljb24nLCBvbkNsaWNrOiBvcGVuIH0pO1xuICB9XG59XG4iLCAiLy8gU21hbGwgcHVyZSBoZWxwZXJzIG9mIHRoZSBgZ2l0aHViYCB2aWV3LlxuaW1wb3J0IHR5cGUgeyBHaXRodWJTdGF0ZSB9IGZyb20gJy4uL25hdic7XG5pbXBvcnQgdHlwZSB7IENvbW1pdFN1bW1hcnksIFB1bGxTdW1tYXJ5IH0gZnJvbSAnLi4vcGFyc2UnO1xuXG4vKiogQSBzdGFibGUga2V5IGZvciBhIHNjcmVlbiwgZm9yIGl0cyBzYXZlZCBzY3JvbGwgcG9zaXRpb24uICovXG5leHBvcnQgZnVuY3Rpb24gc2NyZWVuS2V5KHM6IEdpdGh1YlN0YXRlKTogc3RyaW5nIHtcbiAgcmV0dXJuIHMuc2NyZWVuID09PSAncHVsbCcgPyBgcHVsbDoke3MubnVtYmVyfWAgOiBzLnNjcmVlbiA9PT0gJ2NvbW1pdCcgPyBgY29tbWl0OiR7cy5zaGF9YCA6IHMuc2NyZWVuO1xufVxuXG4vKiogVGhlIHRhYiB0aXRsZSBmb3IgYSBzY3JlZW4uICovXG5leHBvcnQgZnVuY3Rpb24gdGl0bGVPZihzOiBHaXRodWJTdGF0ZSk6IHN0cmluZyB7XG4gIGlmIChzLnNjcmVlbiA9PT0gJ3B1bGwnKSByZXR1cm4gYFBSICMke3MubnVtYmVyfWA7XG4gIGlmIChzLnNjcmVlbiA9PT0gJ2NvbW1pdCcpIHJldHVybiBgQ29tbWl0ICR7KHMuc2hhID8/ICcnKS5zbGljZSgwLCA3KX1gO1xuICByZXR1cm4gcy5zY3JlZW4gPT09ICdjb21taXRzJyA/ICdHaXRIdWIgY29tbWl0cycgOiAnR2l0SHViJztcbn1cblxuLyoqIFRoZSByZXBvc2l0b3J5J3Mgd2ViIGFkZHJlc3MsIHJlYWQgZnJvbSBhIHB1bGwgcmVxdWVzdCdzIHVybCAoXCJodHRwczovL2dpdGh1Yi5jb20vby9yL3B1bGwvM1wiKS4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZXBvVXJsKGRhdGE6IFB1bGxTdW1tYXJ5W10gfCBDb21taXRTdW1tYXJ5W10gfCB7IGtpbmQ6IHN0cmluZzsgZGF0YTogdW5rbm93biB9KTogc3RyaW5nIHtcbiAgY29uc3QgdXJsID0gQXJyYXkuaXNBcnJheShkYXRhKSA/IChkYXRhWzBdIGFzIFBhcnRpYWw8UHVsbFN1bW1hcnk+IHwgdW5kZWZpbmVkKT8udXJsIDogKGRhdGEuZGF0YSBhcyBQYXJ0aWFsPFB1bGxTdW1tYXJ5PikudXJsO1xuICBjb25zdCBtID0gL14oaHR0cHM/OlxcL1xcL1teL10rXFwvW14vXStcXC9bXi9dKylcXC9wdWxsXFwvLy5leGVjKHVybCA/PyAnJyk7XG4gIHJldHVybiBtID8gbVsxXSA6ICcnO1xufVxuIiwgImltcG9ydCB7IFBsdWdpblNldHRpbmdUYWIsIFNldHRpbmcsIHR5cGUgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgdHlwZSBHaXRodWJQbHVnaW4gZnJvbSAnLi9tYWluJztcbmltcG9ydCB0eXBlIHsgUHJTdGF0ZSB9IGZyb20gJy4vcGFyc2UnO1xuaW1wb3J0IHR5cGUgeyBWYXVsdE92ZXJyaWRlIH0gZnJvbSAnLi9zZXR0aW5ncyc7XG5cbmNvbnN0IFNPVVJDRV9WQVVMVCA9ICdPdmVycmlkZSBmb3IgdGhpcyBwcm9qZWN0Lic7XG5jb25zdCBTT1VSQ0VfR0xPQkFMID0gJ0dsb2JhbCBkZWZhdWx0Lic7XG5cbmV4cG9ydCBjbGFzcyBHaXRodWJTZXR0aW5nVGFiIGV4dGVuZHMgUGx1Z2luU2V0dGluZ1RhYiB7XG4gIGNvbnN0cnVjdG9yKGFwcDogQXBwLCBwcml2YXRlIHBsdWdpbjogR2l0aHViUGx1Z2luKSB7XG4gICAgc3VwZXIoYXBwLCBwbHVnaW4pO1xuICB9XG5cbiAgZGlzcGxheSgpOiB2b2lkIHtcbiAgICBjb25zdCB7IGNvbnRhaW5lckVsIH0gPSB0aGlzO1xuICAgIGNvbnRhaW5lckVsLmVtcHR5KCk7XG4gICAgY29uc3QgcCA9IHRoaXMucGx1Z2luO1xuICAgIGNvbnN0IHMgPSBwLnNldHRpbmdzO1xuXG4gICAgLyoqIEFkZHMgdGhlIHNvdXJjZSBsaW5lIGFuZCB0aGUgaWNvbjogcGluIGFuIG92ZXJyaWRlIGludG8gdGhpcyB2YXVsdCwgb3IgcmVzZXQgaXQgdG8gdGhlIGdsb2JhbCBkZWZhdWx0LiAqL1xuICAgIGNvbnN0IHNvdXJjZWQgPSAocm93OiBTZXR0aW5nLCBrZXk6IGtleW9mIFZhdWx0T3ZlcnJpZGUsIGRlc2M6IHN0cmluZyk6IFNldHRpbmcgPT4ge1xuICAgICAgY29uc3Qgb3ZlciA9IHAuaXNPdmVycmlkZGVuKGtleSk7XG4gICAgICByb3cuc2V0RGVzYyhgJHtvdmVyID8gU09VUkNFX1ZBVUxUIDogU09VUkNFX0dMT0JBTH0ke2Rlc2MgPyAnICcgKyBkZXNjIDogJyd9YCk7XG4gICAgICByb3cuc2V0dGluZ0VsLnRvZ2dsZUNsYXNzKCdnaXRodWItb3ZlcnJpZGRlbicsIG92ZXIpO1xuICAgICAgcm93LmFkZEV4dHJhQnV0dG9uKChiKSA9PlxuICAgICAgICBiXG4gICAgICAgICAgLnNldEljb24ob3ZlciA/ICdyb3RhdGUtY2N3JyA6ICdwaW4nKVxuICAgICAgICAgIC5zZXRUb29sdGlwKG92ZXIgPyAnUmVzZXQgdG8gdGhlIGdsb2JhbCBkZWZhdWx0JyA6ICdPdmVycmlkZSBpbiB0aGlzIHByb2plY3QnKVxuICAgICAgICAgIC5vbkNsaWNrKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGF3YWl0IHAud3JpdGVPdmVycmlkZShrZXksIG92ZXIgPyB1bmRlZmluZWQgOiAoc1trZXldIGFzIG5ldmVyKSk7XG4gICAgICAgICAgICB0aGlzLmRpc3BsYXkoKTtcbiAgICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gcm93O1xuICAgIH07XG5cbiAgICBjb25zdCByZXBvID0gdWkuc2V0dGluZ3Muc2VjdGlvbihjb250YWluZXJFbCwgJ1JlcG9zaXRvcnknKTtcbiAgICBzb3VyY2VkKFxuICAgICAgbmV3IFNldHRpbmcocmVwbykuc2V0TmFtZSgnUmVwb3NpdG9yeSBmb2xkZXInKS5hZGRUZXh0KCh0KSA9PlxuICAgICAgICB0LnNldFBsYWNlaG9sZGVyKCdQcm9qZWN0IGZvbGRlcicpLnNldFZhbHVlKHMucmVwb1BhdGgpLm9uQ2hhbmdlKGFzeW5jICh2KSA9PiBwLnNldFZhbHVlKCdyZXBvUGF0aCcsIHYudHJpbSgpKSksXG4gICAgICApLFxuICAgICAgJ3JlcG9QYXRoJyxcbiAgICAgICdFbXB0eSB1c2VzIHRoaXMgcHJvamVjdFx1MjAxOXMgZm9sZGVyLicsXG4gICAgKTtcbiAgICBuZXcgU2V0dGluZyhyZXBvKVxuICAgICAgLnNldE5hbWUoJ0dpdEh1YiByZXBvc2l0b3J5JylcbiAgICAgIC5zZXREZXNjKCdvd25lci9uYW1lIG9mIHRoZSBwdWxsIHJlcXVlc3RzLiBFbXB0eSB1c2VzIHRoaXMgZm9sZGVyXHUyMDE5cyBvcmlnaW4gcmVtb3RlLicpXG4gICAgICAuYWRkVGV4dCgodCkgPT5cbiAgICAgICAgdC5zZXRQbGFjZWhvbGRlcignb3duZXIvbmFtZScpLnNldFZhbHVlKHMucmVwbykub25DaGFuZ2UoYXN5bmMgKHYpID0+IHtcbiAgICAgICAgICBzLnJlcG8gPSB2LnRyaW0oKTtcbiAgICAgICAgICBhd2FpdCBwLnNhdmUoKTtcbiAgICAgICAgfSksXG4gICAgICApO1xuICAgIG5ldyBTZXR0aW5nKHJlcG8pXG4gICAgICAuc2V0TmFtZSgnR2l0SHViIGFjY291bnQnKVxuICAgICAgLnNldERlc2MoJ1RoZSBhY2NvdW50IGxhYmVsIGZyb20gU2V0dGluZ3MsIEFjY291bnRzLCB0dXJuZWQgb24gZm9yIHRoaXMgcHJvamVjdC4gRW1wdHkgdXNlcyB0aGUgb25seSBvbmUgYXZhaWxhYmxlLiBObyB0b2tlbiBpcyBzdG9yZWQgaGVyZS4nKVxuICAgICAgLmFkZFRleHQoKHQpID0+XG4gICAgICAgIHQuc2V0UGxhY2Vob2xkZXIoJ1BlcnNvbmFsJykuc2V0VmFsdWUocy5hY2NvdW50TGFiZWwpLm9uQ2hhbmdlKGFzeW5jICh2KSA9PiB7XG4gICAgICAgICAgcy5hY2NvdW50TGFiZWwgPSB2LnRyaW0oKTtcbiAgICAgICAgICBhd2FpdCBwLnNhdmUoKTtcbiAgICAgICAgfSksXG4gICAgICApO1xuXG4gICAgY29uc3QgbGlzdHMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGNvbnRhaW5lckVsLCAnTGlzdHMnKTtcbiAgICBzb3VyY2VkKFxuICAgICAgbmV3IFNldHRpbmcobGlzdHMpLnNldE5hbWUoJ1B1bGwgcmVxdWVzdHMgdG8gc2hvdycpLmFkZERyb3Bkb3duKChkKSA9PlxuICAgICAgICBkXG4gICAgICAgICAgLmFkZE9wdGlvbnMoeyBvcGVuOiAnT3BlbicsIGNsb3NlZDogJ0Nsb3NlZCcsIG1lcmdlZDogJ01lcmdlZCcsIGFsbDogJ0FsbCcgfSlcbiAgICAgICAgICAuc2V0VmFsdWUocy5wclN0YXRlKVxuICAgICAgICAgIC5vbkNoYW5nZShhc3luYyAodikgPT4gcC5zZXRWYWx1ZSgncHJTdGF0ZScsIHYgYXMgUHJTdGF0ZSkpLFxuICAgICAgKSxcbiAgICAgICdwclN0YXRlJyxcbiAgICAgICcnLFxuICAgICk7XG4gICAgc291cmNlZChcbiAgICAgIG5ldyBTZXR0aW5nKGxpc3RzKS5zZXROYW1lKCdQdWxsIHJlcXVlc3QgbGltaXQnKS5hZGRUZXh0KCh0KSA9PlxuICAgICAgICB0LnNldFZhbHVlKFN0cmluZyhzLnByTGltaXQpKS5vbkNoYW5nZShhc3luYyAodikgPT4gcC5zZXRWYWx1ZSgncHJMaW1pdCcsIGNsYW1wKHYsIHMucHJMaW1pdCkpKSxcbiAgICAgICksXG4gICAgICAncHJMaW1pdCcsXG4gICAgICAnMSB0byAxMDAuJyxcbiAgICApO1xuICAgIHNvdXJjZWQoXG4gICAgICBuZXcgU2V0dGluZyhsaXN0cykuc2V0TmFtZSgnQ29tbWl0IGxpbWl0JykuYWRkVGV4dCgodCkgPT5cbiAgICAgICAgdC5zZXRWYWx1ZShTdHJpbmcocy5jb21taXRMaW1pdCkpLm9uQ2hhbmdlKGFzeW5jICh2KSA9PiBwLnNldFZhbHVlKCdjb21taXRMaW1pdCcsIGNsYW1wKHYsIHMuY29tbWl0TGltaXQpKSksXG4gICAgICApLFxuICAgICAgJ2NvbW1pdExpbWl0JyxcbiAgICAgICcxIHRvIDEwMC4nLFxuICAgICk7XG5cbiAgICBjb25zdCBzdGF0dXMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGNvbnRhaW5lckVsLCAnU3RhdHVzIGJhcicpO1xuICAgIG5ldyBTZXR0aW5nKHN0YXR1cykuc2V0TmFtZSgnU2hvdyB0aGUgYnJhbmNoIGFuZCBpdHMgcHVsbCByZXF1ZXN0JykuYWRkVG9nZ2xlKCh0KSA9PlxuICAgICAgdC5zZXRWYWx1ZShzLnNob3dTdGF0dXNCYXIpLm9uQ2hhbmdlKGFzeW5jIChvbikgPT4ge1xuICAgICAgICBzLnNob3dTdGF0dXNCYXIgPSBvbjtcbiAgICAgICAgYXdhaXQgcC5zYXZlKCk7XG4gICAgICAgIHAuYXBwbHlTdGF0dXNCYXIoKTtcbiAgICAgIH0pLFxuICAgICk7XG4gIH1cbn1cblxuZnVuY3Rpb24gY2xhbXAodmFsdWU6IHN0cmluZywgZmFsbGJhY2s6IG51bWJlcik6IG51bWJlciB7XG4gIGNvbnN0IG4gPSBOdW1iZXIucGFyc2VJbnQodmFsdWUsIDEwKTtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZShuKSA/IE1hdGgubWluKDEwMCwgTWF0aC5tYXgoMSwgbikpIDogZmFsbGJhY2s7XG59XG5cbiIsICIvLyBUaGUgYGdpdGh1Yi13aWRnZXRgIHZpZXc6IGEgc21hbGwgY2FyZCBmb3IgdGhlIHJpZ2h0IHNpZGUgcGFuZWwuIEl0IGRyYXdzIHRoZSBsYXJnZXN0IHNpemUgdGhhdCBmaXRzIGl0cyBoZWlnaHQuXG5pbXBvcnQgeyBJdGVtVmlldywgdHlwZSBWaWV3U3RhdGVSZXN1bHQsIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgR2l0aHViUGx1Z2luIGZyb20gJy4uL21haW4nO1xuaW1wb3J0IHsgb3BlbkdpdGh1YiB9IGZyb20gJy4uL25hdic7XG5pbXBvcnQgeyBzdG9yZSB9IGZyb20gJy4uL3N0b3JlJztcbmltcG9ydCB7IGRyYXdXaWRnZXQsIHR5cGUgV2lkZ2V0VGFiIH0gZnJvbSAnLi9kcmF3JztcbmltcG9ydCB7IGxvYWRXaWRnZXQgfSBmcm9tICcuL2xvYWQnO1xuaW1wb3J0IHsgcGlja1NpemUsIHR5cGUgV2lkZ2V0U2l6ZSB9IGZyb20gJy4vc2l6ZSc7XG5cbmV4cG9ydCBjb25zdCBWSUVXX1dJREdFVCA9ICdnaXRodWItd2lkZ2V0JztcblxuZXhwb3J0IGNsYXNzIEdpdGh1YldpZGdldFZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHByaXZhdGUgdGFiOiBXaWRnZXRUYWIgPSAncHVsbHMnO1xuICBwcml2YXRlIHNpemU6IFdpZGdldFNpemUgPSAnc21hbGwnO1xuICBwcml2YXRlIHNlcSA9IDA7XG4gIHByaXZhdGUgZXJyb3IgPSAnJztcbiAgcHJpdmF0ZSBvYnNlcnZlcjogUmVzaXplT2JzZXJ2ZXIgfCBudWxsID0gbnVsbDtcblxuICBjb25zdHJ1Y3RvcihsZWFmOiBXb3Jrc3BhY2VMZWFmLCBwcml2YXRlIHBsdWdpbjogR2l0aHViUGx1Z2luKSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcgeyByZXR1cm4gVklFV19XSURHRVQ7IH1cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHsgcmV0dXJuICdHaXRIdWInOyB9XG4gIGdldEljb24oKTogc3RyaW5nIHsgcmV0dXJuICdnaXQtcHVsbC1yZXF1ZXN0JzsgfVxuXG4gIGdldFN0YXRlKCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgICByZXR1cm4geyB0YWI6IHRoaXMudGFiIH07XG4gIH1cblxuICAvKiogVGhlIHRhYiBpcyBzYXZlZCB3aXRoIHRoZSBsYXlvdXQgYnV0IGlzIG5vdCBhIHNjcmVlbjogaXQgbmV2ZXIgYWRkcyBhIEJhY2sgc3RlcC4gKi9cbiAgYXN5bmMgc2V0U3RhdGUoc3RhdGU6IHVua25vd24sIHJlc3VsdDogVmlld1N0YXRlUmVzdWx0KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgdCA9IChzdGF0ZSBhcyB7IHRhYj86IHVua25vd24gfSB8IG51bGwpPy50YWI7XG4gICAgdGhpcy50YWIgPSB0ID09PSAnY29tbWl0cycgPyAnY29tbWl0cycgOiAncHVsbHMnO1xuICAgIGF3YWl0IHN1cGVyLnNldFN0YXRlKHN0YXRlLCByZXN1bHQpO1xuICAgIHZvaWQgdGhpcy5yZW5kZXIoKTtcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5hZGRDbGFzcygnZ2l0aHViLXdpZGdldC1wYW5lJyk7XG4gICAgdGhpcy5vYnNlcnZlciA9IG5ldyBSZXNpemVPYnNlcnZlcigoKSA9PiB7XG4gICAgICBjb25zdCBzaXplID0gcGlja1NpemUodGhpcy5jb250ZW50RWwuY2xpZW50SGVpZ2h0KTtcbiAgICAgIGlmIChzaXplICE9PSB0aGlzLnNpemUpIHZvaWQgdGhpcy5yZW5kZXIoKTtcbiAgICB9KTtcbiAgICB0aGlzLm9ic2VydmVyLm9ic2VydmUodGhpcy5jb250ZW50RWwpO1xuICAgIHRoaXMucmVnaXN0ZXIoc3RvcmUuc3Vic2NyaWJlKCgpID0+IHZvaWQgdGhpcy5yZW5kZXIoKSkpO1xuICAgIGF3YWl0IHRoaXMucmVuZGVyKCk7XG4gIH1cblxuICBvbkNsb3NlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMub2JzZXJ2ZXI/LmRpc2Nvbm5lY3QoKTtcbiAgICByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKCk7XG4gIH1cblxuICBhc3luYyByZW5kZXIoZm9yY2UgPSBmYWxzZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHNlcSA9ICsrdGhpcy5zZXE7XG4gICAgdGhpcy5zaXplID0gcGlja1NpemUodGhpcy5jb250ZW50RWwuY2xpZW50SGVpZ2h0KTtcbiAgICBjb25zdCB7IHNldHRpbmdzIH0gPSB0aGlzLnBsdWdpbjtcbiAgICBjb25zdCBzaXplID0gdGhpcy5zaXplO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgbG9hZFdpZGdldCh0aGlzLmFwcCwgc2V0dGluZ3MsIHNpemUsIHNldHRpbmdzLnByU3RhdGUsIHRoaXMudGFiLCBmb3JjZSk7XG4gICAgICBpZiAoc2VxICE9PSB0aGlzLnNlcSkgcmV0dXJuO1xuICAgICAgdGhpcy5lcnJvciA9ICcnO1xuICAgICAgdGhpcy5jb250ZW50RWwuZW1wdHkoKTtcbiAgICAgIGRyYXdXaWRnZXQodGhpcy5jb250ZW50RWwsIGRhdGEsIHtcbiAgICAgICAgc2l6ZSxcbiAgICAgICAgdGFiOiB0aGlzLnRhYixcbiAgICAgICAgc3RhdGU6IHNldHRpbmdzLnByU3RhdGUsXG4gICAgICAgIG9wZW46IChzKSA9PiB2b2lkIG9wZW5HaXRodWIodGhpcy5hcHAsIHMpLFxuICAgICAgICBzZXRUYWI6ICh0YWIpID0+IHtcbiAgICAgICAgICB0aGlzLnRhYiA9IHRhYjtcbiAgICAgICAgICB2b2lkIHRoaXMucmVuZGVyKCk7XG4gICAgICAgIH0sXG4gICAgICB9KTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBpZiAoc2VxICE9PSB0aGlzLnNlcSkgcmV0dXJuO1xuICAgICAgdGhpcy5lcnJvciA9IChlIGFzIEVycm9yKS5tZXNzYWdlO1xuICAgICAgdGhpcy5jb250ZW50RWwuZW1wdHkoKTtcbiAgICAgIHVpLmVycm9yU3RhdGUodGhpcy5jb250ZW50RWwsIHRoaXMuZXJyb3IsICgpID0+IHZvaWQgdGhpcy5yZW5kZXIodHJ1ZSksIHsgdmFyaWFudDogJ3BhbmUnIH0pO1xuICAgIH1cbiAgfVxufVxuIiwgIi8vIERyYXdzIHRoZSB0aHJlZSB3aWRnZXQgc2l6ZXMgZnJvbSBsb2FkZWQgZGF0YS4gUHVyZSBkcmF3aW5nOiB0aGUgY2FsbGVyIGxvYWRzLCBwaWNrcyB0aGUgc2l6ZSBhbmQgaGFuZGxlcyBvcGVuaW5nLlxuaW1wb3J0IHsgc2V0VG9vbHRpcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgYWdvLCBwclRvbmUgfSBmcm9tICcuLi9jb250ZXh0JztcbmltcG9ydCB0eXBlIHsgR2l0aHViU3RhdGUgfSBmcm9tICcuLi9uYXYnO1xuaW1wb3J0IHR5cGUgeyBDb21taXRTdW1tYXJ5LCBQdWxsU3VtbWFyeSB9IGZyb20gJy4uL3BhcnNlJztcbmltcG9ydCB0eXBlIHsgV2lkZ2V0U2l6ZSB9IGZyb20gJy4vc2l6ZSc7XG5cbmV4cG9ydCB0eXBlIFdpZGdldFRhYiA9ICdwdWxscycgfCAnY29tbWl0cyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgV2lkZ2V0RGF0YSB7XG4gIGJyYW5jaDogc3RyaW5nO1xuICAvKiogVGhlIHB1bGwgcmVxdWVzdCBvZiB0aGlzIGJyYW5jaCwgaWYgYW55LiAqL1xuICBwdWxsOiBQdWxsU3VtbWFyeSB8IG51bGw7XG4gIC8qKiBFdmVyeSBvcGVuIHB1bGwgcmVxdWVzdCAodGhlIGNvdW50KS4gKi9cbiAgb3BlbkNvdW50OiBudW1iZXI7XG4gIC8qKiBUaGUgbGlzdCB0aGUgd2lkZ2V0IHNob3dzLCBieSB0aGUgYHN0YXRlYCBvcHRpb24uICovXG4gIHB1bGxzOiBQdWxsU3VtbWFyeVtdO1xuICAvKiogT25seSBsb2FkZWQgZm9yIHRoZSBsYXJnZSBzaXplLiAqL1xuICBjb21taXRzOiBDb21taXRTdW1tYXJ5W107XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgV2lkZ2V0RW52IHtcbiAgc2l6ZTogV2lkZ2V0U2l6ZTtcbiAgdGFiOiBXaWRnZXRUYWI7XG4gIC8qKiBUaGUgcHVsbCByZXF1ZXN0IGZpbHRlciBpbiB1c2UsIG5hbWVkIGluIGVtcHR5IHN0YXRlcy4gKi9cbiAgc3RhdGU6IHN0cmluZztcbiAgb3BlbihzdGF0ZTogR2l0aHViU3RhdGUpOiB2b2lkO1xuICBzZXRUYWIodGFiOiBXaWRnZXRUYWIpOiB2b2lkO1xufVxuXG4vKiogTWFrZXMgYW4gZWxlbWVudCBhY3QgYXMgYSBidXR0b246IGNsaWNrLCBFbnRlciBhbmQgU3BhY2UgY2FsbCBgZm5gLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGFjdGl2YXRlKGVsOiBIVE1MRWxlbWVudCwgbGFiZWw6IHN0cmluZywgZm46ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgZWwuc2V0QXR0cigncm9sZScsICdidXR0b24nKTtcbiAgZWwuc2V0QXR0cigndGFiaW5kZXgnLCAnMCcpO1xuICBlbC5zZXRBdHRyKCdhcmlhLWxhYmVsJywgbGFiZWwpO1xuICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICBmbigpO1xuICB9KTtcbiAgZWwuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgaWYgKGUudGFyZ2V0ICE9PSBlbCB8fCAoZS5rZXkgIT09ICdFbnRlcicgJiYgZS5rZXkgIT09ICcgJykpIHJldHVybjtcbiAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICBmbigpO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcHVsbFN0YXR1cyhlbDogSFRNTEVsZW1lbnQsIHByOiBQdWxsU3VtbWFyeSB8IG51bGwpOiB2b2lkIHtcbiAgaWYgKCFwcikgcmV0dXJuIHZvaWQgZWwuY3JlYXRlU3Bhbih7IGNsczogJ2dpdGh1Yi13aWRnZXQtbXV0ZWQnLCB0ZXh0OiAnTm8gcHVsbCByZXF1ZXN0IGZvciB0aGlzIGJyYW5jaC4nIH0pO1xuICB1aS5zdGF0dXNUZXh0KGVsLCBwci5pc0RyYWZ0ID8gJ2RyYWZ0JyA6IHByLnN0YXRlLnRvTG93ZXJDYXNlKCksIHByLmlzRHJhZnQgPyAnZGVmYXVsdCcgOiBwclRvbmUocHIuc3RhdGUpKTtcbiAgY29uc3QgdCA9IGVsLmNyZWF0ZVNwYW4oeyBjbHM6ICdnaXRodWItd2lkZ2V0LXN0cm9uZycsIHRleHQ6IGBQUiAjJHtwci5udW1iZXJ9YCB9KTtcbiAgc2V0VG9vbHRpcCh0LCBwci50aXRsZSk7XG59XG5cbmZ1bmN0aW9uIHN1bW1hcnkoYm9keTogSFRNTEVsZW1lbnQsIGQ6IFdpZGdldERhdGEpOiB2b2lkIHtcbiAgY29uc3Qgc3RhdHVzID0gYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItd2lkZ2V0LXN0YXR1cycgfSk7XG4gIHB1bGxTdGF0dXMoc3RhdHVzLCBkLnB1bGwpO1xuICBib2R5LmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi13aWRnZXQtbXV0ZWQnLCB0ZXh0OiBgJHtkLm9wZW5Db3VudH0gb3BlbiBwdWxsIHJlcXVlc3Qke2Qub3BlbkNvdW50ID09PSAxID8gJycgOiAncyd9YCB9KTtcbn1cblxuZnVuY3Rpb24gcHVsbFJvd3MocGFyZW50OiBIVE1MRWxlbWVudCwgcHVsbHM6IFB1bGxTdW1tYXJ5W10sIGVudjogV2lkZ2V0RW52LCBtYXg6IG51bWJlcik6IHZvaWQge1xuICBpZiAoIXB1bGxzLmxlbmd0aCkgcmV0dXJuIHZvaWQgdWkuZW1wdHlTdGF0ZShwYXJlbnQsIGBObyBwdWxsIHJlcXVlc3RzICgke2Vudi5zdGF0ZX0pLmAsIHsgdmFyaWFudDogJ3BhbmUnIH0pO1xuICBmb3IgKGNvbnN0IHByIG9mIHB1bGxzLnNsaWNlKDAsIG1heCkpIHtcbiAgICBjb25zdCByb3cgPSB1aS5saXN0Um93KHBhcmVudCwgeyB0aXRsZTogYCMke3ByLm51bWJlcn0gJHtwci50aXRsZX1gLCBtZXRhOiBhZ28ocHIudXBkYXRlZEF0KSB9KTtcbiAgICBzZXRUb29sdGlwKHJvdywgcHIudGl0bGUpO1xuICAgIGFjdGl2YXRlKHJvdywgYE9wZW4gcHVsbCByZXF1ZXN0ICMke3ByLm51bWJlcn1gLCAoKSA9PiBlbnYub3Blbih7IHNjcmVlbjogJ3B1bGwnLCBudW1iZXI6IHByLm51bWJlciB9KSk7XG4gIH1cbn1cblxuZnVuY3Rpb24gY29tbWl0Um93cyhwYXJlbnQ6IEhUTUxFbGVtZW50LCBjb21taXRzOiBDb21taXRTdW1tYXJ5W10sIGVudjogV2lkZ2V0RW52KTogdm9pZCB7XG4gIGlmICghY29tbWl0cy5sZW5ndGgpIHJldHVybiB2b2lkIHVpLmVtcHR5U3RhdGUocGFyZW50LCAnTm8gY29tbWl0cy4nLCB7IHZhcmlhbnQ6ICdwYW5lJyB9KTtcbiAgZm9yIChjb25zdCBjIG9mIGNvbW1pdHMpIHtcbiAgICBjb25zdCByb3cgPSB1aS5saXN0Um93KHBhcmVudCwgeyB0aXRsZTogYy5zdWJqZWN0LCBtZXRhOiBhZ28oYy5kYXRlKSwgY2hpcHM6IFtjLnNob3J0XSB9KTtcbiAgICBzZXRUb29sdGlwKHJvdywgYy5zdWJqZWN0KTtcbiAgICBhY3RpdmF0ZShyb3csIGBPcGVuIGNvbW1pdCAke2Muc2hvcnR9YCwgKCkgPT4gZW52Lm9wZW4oeyBzY3JlZW46ICdjb21taXQnLCBzaGE6IGMuc2hhIH0pKTtcbiAgfVxufVxuXG4vKiogRHJhd3MgdGhlIHdpZGdldCBjYXJkIGZvciBgZW52LnNpemVgIGludG8gYHBhcmVudGAuIFJldHVybnMgdGhlIGNhcmQncyBlbGVtZW50LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRyYXdXaWRnZXQocGFyZW50OiBIVE1MRWxlbWVudCwgZDogV2lkZ2V0RGF0YSwgZW52OiBXaWRnZXRFbnYpOiBIVE1MRWxlbWVudCB7XG4gIGNvbnN0IGxhcmdlID0gZW52LnNpemUgPT09ICdsYXJnZSc7XG4gIGNvbnN0IGNhcmQgPSB1aS5jYXJkKHBhcmVudCwgeyB0aXRsZTogbGFyZ2UgPyAnR2l0SHViJyA6IGQuYnJhbmNoIH0pO1xuICBjb25zdCBlbCA9IGNhcmQuZWw7XG4gIGVsLmFkZENsYXNzKCdnaXRodWItd2lkZ2V0JywgYGlzLSR7ZW52LnNpemV9YCk7XG4gIGlmICghbGFyZ2UpIHNldFRvb2x0aXAoY2FyZC50aXRsZUVsID8/IGVsLCBkLmJyYW5jaCk7XG4gIGNvbnN0IGxpc3Q6IEdpdGh1YlN0YXRlID0geyBzY3JlZW46IGxhcmdlICYmIGVudi50YWIgPT09ICdjb21taXRzJyA/ICdjb21taXRzJyA6ICdwdWxscycgfTtcbiAgYWN0aXZhdGUoZWwsIGxhcmdlID8gJ09wZW4gdGhlIEdpdEh1YiB2aWV3JyA6IGBPcGVuIHRoZSBHaXRIdWIgdmlldyBmb3IgJHtkLmJyYW5jaH1gLCAoKSA9PiBlbnYub3BlbihsaXN0KSk7XG4gIGNvbnN0IGJvZHkgPSBjYXJkLmJvZHk7XG4gIGlmIChlbnYuc2l6ZSA9PT0gJ3NtYWxsJykgcmV0dXJuIHN1bW1hcnkoYm9keSwgZCksIGVsO1xuICBpZiAoZW52LnNpemUgPT09ICdtZWRpdW0nKSB7XG4gICAgc3VtbWFyeShib2R5LCBkKTtcbiAgICBwdWxsUm93cyhib2R5LmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi13aWRnZXQtcm93cycgfSksIGQucHVsbHMsIGVudiwgMik7XG4gICAgcmV0dXJuIGVsO1xuICB9XG4gIGNvbnN0IHRhYnMgPSB1aS50YWJzPFdpZGdldFRhYj4oYm9keSwge1xuICAgIHRhYnM6IFtcbiAgICAgIHsgaWQ6ICdwdWxscycsIHRleHQ6ICdQUnMnLCBiYWRnZTogZC5vcGVuQ291bnQgfSxcbiAgICAgIHsgaWQ6ICdjb21taXRzJywgdGV4dDogJ0NvbW1pdHMnIH0sXG4gICAgXSxcbiAgICB2YWx1ZTogZW52LnRhYixcbiAgICBvblNlbGVjdDogKGlkKSA9PiBlbnYuc2V0VGFiKGlkKSxcbiAgfSk7XG4gIC8vIEEgdGFiIHByZXNzIG11c3Qgbm90IGNvdW50IGFzIGEgY2xpY2sgb24gdGhlIGNhcmQuXG4gIHRhYnMuZWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4gZS5zdG9wUHJvcGFnYXRpb24oKSk7XG4gIHRhYnMuZWwuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiBlLnN0b3BQcm9wYWdhdGlvbigpKTtcbiAgY29uc3Qgcm93cyA9IGJvZHkuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLXdpZGdldC1yb3dzIGlzLXNjcm9sbCcgfSk7XG4gIGlmIChlbnYudGFiID09PSAnY29tbWl0cycpIGNvbW1pdFJvd3Mocm93cywgZC5jb21taXRzLCBlbnYpO1xuICBlbHNlIHB1bGxSb3dzKHJvd3MsIGQucHVsbHMsIGVudiwgMTAwKTtcbiAgcmV0dXJuIGVsO1xufVxuIiwgIi8vIExvYWRzIHdoYXQgdGhlIHdpZGdldCBzaG93cyBmcm9tIHRoZSBzaGFyZWQgc3RvcmUsIHNvIGFueSBudW1iZXIgb2Ygd2lkZ2V0cyBydW4gYGdoYCBvbmNlLlxuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBnaENvbnRleHQgfSBmcm9tICcuLi9jb250ZXh0JztcbmltcG9ydCB0eXBlIHsgUHJTdGF0ZSB9IGZyb20gJy4uL3BhcnNlJztcbmltcG9ydCB0eXBlIHsgU2V0dGluZ3MgfSBmcm9tICcuLi9zZXR0aW5ncyc7XG5pbXBvcnQgeyBzdG9yZSB9IGZyb20gJy4uL3N0b3JlJztcbmltcG9ydCB0eXBlIHsgV2lkZ2V0RGF0YSwgV2lkZ2V0VGFiIH0gZnJvbSAnLi9kcmF3JztcbmltcG9ydCB0eXBlIHsgV2lkZ2V0U2l6ZSB9IGZyb20gJy4vc2l6ZSc7XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkV2lkZ2V0KGFwcDogQXBwLCBzOiBTZXR0aW5ncywgc2l6ZTogV2lkZ2V0U2l6ZSwgc3RhdGU6IFByU3RhdGUsIHRhYjogV2lkZ2V0VGFiLCBmb3JjZSA9IGZhbHNlKTogUHJvbWlzZTxXaWRnZXREYXRhPiB7XG4gIGNvbnN0IGN0eCA9IGdoQ29udGV4dChhcHAsIHMpO1xuICBjb25zdCBvID0geyBmb3JjZSB9O1xuICBjb25zdCBicmFuY2ggPSBhd2FpdCBzdG9yZS5jdXJyZW50QnJhbmNoKGN0eCwgbyk7XG4gIGNvbnN0IFtwdWxsLCBvcGVuLCBwdWxscywgY29tbWl0c10gPSBhd2FpdCBQcm9taXNlLmFsbChbXG4gICAgc3RvcmUuY3VycmVudFB1bGwoY3R4LCBvKS5jYXRjaCgoKSA9PiBudWxsKSxcbiAgICBzdG9yZS5nZXRQdWxscyhjdHgsICdvcGVuJywgcy5wckxpbWl0LCBvKSxcbiAgICBzaXplID09PSAnc21hbGwnIHx8IHN0YXRlID09PSAnb3BlbicgPyBQcm9taXNlLnJlc29sdmUobnVsbCkgOiBzdG9yZS5nZXRQdWxscyhjdHgsIHN0YXRlLCBzLnByTGltaXQsIG8pLFxuICAgIHNpemUgPT09ICdsYXJnZScgJiYgdGFiID09PSAnY29tbWl0cycgPyBzdG9yZS5nZXRDb21taXRzKGN0eCwgcy5jb21taXRMaW1pdCwgbykgOiBQcm9taXNlLnJlc29sdmUoW10pLFxuICBdKTtcbiAgcmV0dXJuIHsgYnJhbmNoLCBwdWxsLCBvcGVuQ291bnQ6IG9wZW4ubGVuZ3RoLCBwdWxsczogcHVsbHMgPz8gb3BlbiwgY29tbWl0cyB9O1xufVxuIiwgIi8vIFB1cmUgaGVscGVycyBvZiB0aGUgd2lkZ2V0OiB3aGljaCBzaXplIGZpdHMsIGFuZCB3aGF0IGEgY29kZSBibG9jaydzIGJvZHkgYXNrcyBmb3IuIE5vIE9ic2lkaWFuIGltcG9ydHMgKHRlc3RzIHJ1biB1bmRlciBOb2RlKS5cbmltcG9ydCB0eXBlIHsgUHJTdGF0ZSB9IGZyb20gJy4uL3BhcnNlJztcblxuZXhwb3J0IHR5cGUgV2lkZ2V0U2l6ZSA9ICdzbWFsbCcgfCAnbWVkaXVtJyB8ICdsYXJnZSc7XG5leHBvcnQgY29uc3QgU0laRVM6IFdpZGdldFNpemVbXSA9IFsnc21hbGwnLCAnbWVkaXVtJywgJ2xhcmdlJ107XG5cbi8qKiBSb29tIGVhY2ggc2l6ZSBuZWVkcywgaW4gcHggb2YgcGFuZSBoZWlnaHQuIFNtYWxsIGlzIGFib3V0IDE2MCwgbWVkaXVtIGFib3V0IDI4MCwgbGFyZ2UgZmlsbHMgdGhlIHBhbmVsLiAqL1xuZXhwb3J0IGNvbnN0IE1FRElVTV9NSU4gPSAyODA7XG5leHBvcnQgY29uc3QgTEFSR0VfTUlOID0gNDIwO1xuXG4vKiogVGhlIGxhcmdlc3Qgc2l6ZSB0aGF0IGZpdHMgYSBwYW5lIG9mIHRoaXMgaGVpZ2h0LiBBbiB1bm1lYXN1cmVkIHBhbmUgKDApIGdldHMgc21hbGwuICovXG5leHBvcnQgZnVuY3Rpb24gcGlja1NpemUoaGVpZ2h0OiBudW1iZXIpOiBXaWRnZXRTaXplIHtcbiAgaWYgKGhlaWdodCA+PSBMQVJHRV9NSU4pIHJldHVybiAnbGFyZ2UnO1xuICBpZiAoaGVpZ2h0ID49IE1FRElVTV9NSU4pIHJldHVybiAnbWVkaXVtJztcbiAgcmV0dXJuICdzbWFsbCc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQmxvY2tPcHRpb25zIHtcbiAgc2l6ZTogV2lkZ2V0U2l6ZTtcbiAgc3RhdGU6IFByU3RhdGU7XG4gIC8qKiBPbmUgbWVzc2FnZSBwZXIgYmFkIGxpbmU7IHRoZSBibG9jayBzaG93cyB0aGVtIGluIGEgY2FsbG91dC4gKi9cbiAgZXJyb3JzOiBzdHJpbmdbXTtcbn1cblxuY29uc3QgU1RBVEVTOiBQclN0YXRlW10gPSBbJ29wZW4nLCAnY2xvc2VkJywgJ21lcmdlZCcsICdhbGwnXTtcblxuLyoqIFJlYWRzIHRoZSBsaW5lcyBvZiBhIGBnaXRodWItd2lkZ2V0YCBibG9jayBib2R5OiBgc2l6ZTogc21hbGx8bWVkaXVtfGxhcmdlYCwgYHN0YXRlOiBvcGVufGNsb3NlZHxtZXJnZWR8YWxsYC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUJsb2NrKHNvdXJjZTogc3RyaW5nLCBmYWxsYmFja1N0YXRlOiBQclN0YXRlID0gJ29wZW4nKTogQmxvY2tPcHRpb25zIHtcbiAgY29uc3Qgb3V0OiBCbG9ja09wdGlvbnMgPSB7IHNpemU6ICdtZWRpdW0nLCBzdGF0ZTogZmFsbGJhY2tTdGF0ZSwgZXJyb3JzOiBbXSB9O1xuICBmb3IgKGNvbnN0IHJhdyBvZiBzb3VyY2Uuc3BsaXQoL1xccj9cXG4vKSkge1xuICAgIGNvbnN0IGxpbmUgPSByYXcudHJpbSgpO1xuICAgIGlmICghbGluZSB8fCBsaW5lLnN0YXJ0c1dpdGgoJyMnKSkgY29udGludWU7XG4gICAgY29uc3QgbSA9IC9eKFtBLVphLXpdKylcXHMqOlxccyooLiopJC8uZXhlYyhsaW5lKTtcbiAgICBpZiAoIW0pIHtcbiAgICAgIG91dC5lcnJvcnMucHVzaChgTm90IGEgXCJuYW1lOiB2YWx1ZVwiIGxpbmU6ICR7bGluZX1gKTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBjb25zdCBrZXkgPSBtWzFdLnRvTG93ZXJDYXNlKCk7XG4gICAgY29uc3QgdmFsdWUgPSBtWzJdLnRyaW0oKS50b0xvd2VyQ2FzZSgpO1xuICAgIGlmIChrZXkgPT09ICdzaXplJykge1xuICAgICAgaWYgKFNJWkVTLmluY2x1ZGVzKHZhbHVlIGFzIFdpZGdldFNpemUpKSBvdXQuc2l6ZSA9IHZhbHVlIGFzIFdpZGdldFNpemU7XG4gICAgICBlbHNlIG91dC5lcnJvcnMucHVzaChgc2l6ZSBtdXN0IGJlIHNtYWxsLCBtZWRpdW0gb3IgbGFyZ2UsIG5vdCBcIiR7bVsyXS50cmltKCl9XCIuYCk7XG4gICAgfSBlbHNlIGlmIChrZXkgPT09ICdzdGF0ZScpIHtcbiAgICAgIGlmIChTVEFURVMuaW5jbHVkZXModmFsdWUgYXMgUHJTdGF0ZSkpIG91dC5zdGF0ZSA9IHZhbHVlIGFzIFByU3RhdGU7XG4gICAgICBlbHNlIG91dC5lcnJvcnMucHVzaChgc3RhdGUgbXVzdCBiZSBvcGVuLCBjbG9zZWQsIG1lcmdlZCBvciBhbGwsIG5vdCBcIiR7bVsyXS50cmltKCl9XCIuYCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIG91dC5lcnJvcnMucHVzaChgVW5rbm93biBvcHRpb24gXCIke21bMV19XCIuIFVzZSBzaXplIG9yIHN0YXRlLmApO1xuICAgIH1cbiAgfVxuICByZXR1cm4gb3V0O1xufVxuIiwgIi8vIFRoZSBgZ2l0aHViLXdpZGdldGAgY29kZSBibG9jazogc2l6ZSBhbmQgb3B0aW9ucyBhcmUgbGluZXMgaW4gdGhlIGJsb2NrIGJvZHkuXG5pbXBvcnQgeyBNYXJrZG93blJlbmRlckNoaWxkLCB0eXBlIE1hcmtkb3duUG9zdFByb2Nlc3NvckNvbnRleHQgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIEdpdGh1YlBsdWdpbiBmcm9tICcuLi9tYWluJztcbmltcG9ydCB7IG9wZW5HaXRodWIgfSBmcm9tICcuLi9uYXYnO1xuaW1wb3J0IHsgc3RvcmUgfSBmcm9tICcuLi9zdG9yZSc7XG5pbXBvcnQgeyBkcmF3V2lkZ2V0LCB0eXBlIFdpZGdldFRhYiB9IGZyb20gJy4vZHJhdyc7XG5pbXBvcnQgeyBsb2FkV2lkZ2V0IH0gZnJvbSAnLi9sb2FkJztcbmltcG9ydCB7IHBhcnNlQmxvY2sgfSBmcm9tICcuL3NpemUnO1xuXG5leHBvcnQgZnVuY3Rpb24gcmVuZGVyQmxvY2socGx1Z2luOiBHaXRodWJQbHVnaW4sIHNvdXJjZTogc3RyaW5nLCBlbDogSFRNTEVsZW1lbnQsIGN0eDogTWFya2Rvd25Qb3N0UHJvY2Vzc29yQ29udGV4dCk6IHZvaWQge1xuICBjb25zdCBvcHRzID0gcGFyc2VCbG9jayhzb3VyY2UsIHBsdWdpbi5zZXR0aW5ncy5wclN0YXRlKTtcbiAgZWwuYWRkQ2xhc3MoJ2dpdGh1Yi13aWRnZXQtYmxvY2snKTtcbiAgaWYgKG9wdHMuZXJyb3JzLmxlbmd0aCkge1xuICAgIGZvciAoY29uc3QgdGV4dCBvZiBvcHRzLmVycm9ycykgdWkuY2FsbG91dChlbCwgeyB0b25lOiAnd2FybmluZycsIHRleHQgfSk7XG4gICAgcmV0dXJuO1xuICB9XG4gIGxldCB0YWI6IFdpZGdldFRhYiA9ICdwdWxscyc7XG4gIGxldCBzZXEgPSAwO1xuICBjb25zdCBob3N0ID0gZWwuY3JlYXRlRGl2KCk7XG4gIGNvbnN0IGRyYXcgPSBhc3luYyAoZm9yY2UgPSBmYWxzZSk6IFByb21pc2U8dm9pZD4gPT4ge1xuICAgIGNvbnN0IG15ID0gKytzZXE7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBsb2FkV2lkZ2V0KHBsdWdpbi5hcHAsIHBsdWdpbi5zZXR0aW5ncywgb3B0cy5zaXplLCBvcHRzLnN0YXRlLCB0YWIsIGZvcmNlKTtcbiAgICAgIGlmIChteSAhPT0gc2VxKSByZXR1cm47XG4gICAgICBob3N0LmVtcHR5KCk7XG4gICAgICBkcmF3V2lkZ2V0KGhvc3QsIGRhdGEsIHtcbiAgICAgICAgc2l6ZTogb3B0cy5zaXplLFxuICAgICAgICB0YWIsXG4gICAgICAgIHN0YXRlOiBvcHRzLnN0YXRlLFxuICAgICAgICBvcGVuOiAocykgPT4gdm9pZCBvcGVuR2l0aHViKHBsdWdpbi5hcHAsIHMpLFxuICAgICAgICBzZXRUYWI6ICh0KSA9PiB7XG4gICAgICAgICAgdGFiID0gdDtcbiAgICAgICAgICB2b2lkIGRyYXcoKTtcbiAgICAgICAgfSxcbiAgICAgIH0pO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGlmIChteSAhPT0gc2VxKSByZXR1cm47XG4gICAgICBob3N0LmVtcHR5KCk7XG4gICAgICB1aS5lcnJvclN0YXRlKGhvc3QsIChlIGFzIEVycm9yKS5tZXNzYWdlLCAoKSA9PiB2b2lkIGRyYXcodHJ1ZSksIHsgdmFyaWFudDogJ3BhbmUnIH0pO1xuICAgIH1cbiAgfTtcbiAgdm9pZCBkcmF3KCk7XG4gIC8vIFN0b3BzIGxpc3RlbmluZyB3aGVuIHRoZSBub3RlIHJlZHJhd3Mgb3IgY2xvc2VzLlxuICBjb25zdCBjaGlsZCA9IG5ldyBNYXJrZG93blJlbmRlckNoaWxkKGVsKTtcbiAgY2hpbGQucmVnaXN0ZXIoc3RvcmUuc3Vic2NyaWJlKCgpID0+IHZvaWQgZHJhdygpKSk7XG4gIGN0eC5hZGRDaGlsZChjaGlsZCk7XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQ0EsSUFBQUEsbUJBQTJDO0FBQzNDLElBQUFDLG9CQUFtQjs7O0FDY1osSUFBTSxtQkFBNkI7QUFBQSxFQUN4QyxVQUFVO0FBQUEsRUFDVixjQUFjO0FBQUEsRUFDZCxNQUFNO0FBQUEsRUFDTixTQUFTO0FBQUEsRUFDVCxTQUFTO0FBQUEsRUFDVCxhQUFhO0FBQUEsRUFDYixlQUFlO0FBQ2pCO0FBRUEsSUFBTSxZQUF1QixDQUFDLFFBQVEsVUFBVSxVQUFVLEtBQUs7QUFFL0QsU0FBUyxNQUFNLE9BQWdCLFVBQTBCO0FBQ3ZELFFBQU0sSUFBSSxPQUFPLFVBQVUsV0FBVyxRQUFRLE9BQU8sU0FBUyxPQUFPLEtBQUssR0FBRyxFQUFFO0FBQy9FLFNBQU8sT0FBTyxTQUFTLENBQUMsSUFBSSxLQUFLLElBQUksS0FBSyxLQUFLLElBQUksR0FBRyxLQUFLLE1BQU0sQ0FBQyxDQUFDLENBQUMsSUFBSTtBQUMxRTtBQUdPLFNBQVMsYUFBYSxPQUEwQjtBQUNyRCxRQUFNLElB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LFFBQVEsQ0FBQztBQUFBLElBQ25EO0FBQUEsRUFDRjtBQUFBO0FBQUEsRUFHQSxNQUFNLGlCQUFnQztBQUNwQyxVQUFNLEtBQUssS0FBSztBQUNoQixRQUFJLENBQUMsR0FBSTtBQUNULFFBQUksQ0FBQyxLQUFLLFNBQVMsZUFBZTtBQUNoQyxTQUFHLEtBQUs7QUFDUjtBQUFBLElBQ0Y7QUFDQSxPQUFHLEtBQUs7QUFDUixRQUFJO0FBQ0YsWUFBTSxNQUFNLFVBQVUsS0FBSyxLQUFLLEtBQUssUUFBUTtBQUM3QyxZQUFNLFNBQVMsTUFBTSxNQUFNLGNBQWMsR0FBRztBQUM1QyxZQUFNLEtBQUssTUFBTSxNQUFNLFlBQVksR0FBRyxFQUFFLE1BQU0sTUFBTSxJQUFJO0FBQ3hELFNBQUcsUUFBUSxLQUFLLEdBQUcsTUFBTSxhQUFVLEdBQUcsTUFBTSxLQUFLLE1BQU07QUFDdkQsU0FBRyxRQUFRO0FBQUEsSUFDYixRQUFRO0FBQ04sU0FBRyxRQUFRLFFBQVE7QUFDbkIsU0FBRyxRQUFRO0FBQUEsSUFDYjtBQUFBLEVBQ0Y7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9oZWxlbml0ZSIsICJtYWluIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIiwgImNsYW1wIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIl0KfQo=
