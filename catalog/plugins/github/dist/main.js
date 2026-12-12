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
  if (/not allowed|not granted|no account|denied/i.test(text)) return new Error(`${text} Turn the GitHub account on for this vault (Settings, Accounts) and check the account in the GitHub settings.`);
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
var SOURCE_VAULT = "Override for this vault.";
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
        (b) => b.setIcon(over ? "rotate-ccw" : "pin").setTooltip(over ? "Reset to the global default" : "Override in this vault").onClick(async () => {
          await p.writeOverride(key, over ? void 0 : s[key]);
          this.display();
        })
      );
      return row;
    };
    const repo = import_helenite6.ui.settings.section(containerEl, "Repository");
    sourced(
      new import_obsidian2.Setting(repo).setName("Repository folder").addText(
        (t) => t.setPlaceholder("Vault folder").setValue(s.repoPath).onChange(async (v) => p.setValue("repoPath", v.trim()))
      ),
      "repoPath",
      "Empty uses this vault\u2019s folder."
    );
    new import_obsidian2.Setting(repo).setName("GitHub repository").setDesc("owner/name of the pull requests. Empty uses this folder\u2019s origin remote.").addText(
      (t) => t.setPlaceholder("owner/name").setValue(s.repo).onChange(async (v) => {
        s.repo = v.trim();
        await p.save();
      })
    );
    new import_obsidian2.Setting(repo).setName("GitHub account").setDesc("The account label from Settings, Accounts, turned on for this vault. Empty uses the only one available. No token is stored here.").addText(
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL3NldHRpbmdzLnRzIiwgIi4uL3NyYy9zZXR0aW5ncy1maWxlcy50cyIsICIuLi9zcmMvZ2gudHMiLCAiLi4vc3JjL2dpdC50cyIsICIuLi9zcmMvcGFyc2UudHMiLCAiLi4vc3JjL3B1bGxzLnRzIiwgIi4uL3NyYy9zdG9yZS50cyIsICIuLi9zcmMvdmlldy9naXRodWItdmlldy50cyIsICIuLi9zcmMvY29udGV4dC50cyIsICIuLi9zcmMvbmF2LnRzIiwgIi4uL3NyYy9zY3JlZW5zL2xpc3RzLnRzIiwgIi4uL3NyYy9zY3JlZW5zL2RldGFpbC50cyIsICIuLi9zcmMvc2NyZWVucy9kZXRhaWwtYm9keS50cyIsICIuLi9zcmMvdmlldy90b29sYmFyLnRzIiwgIi4uL3NyYy92aWV3L2hlbHBlcnMudHMiLCAiLi4vc3JjL3NldHRpbmdzLXRhYi50cyIsICIuLi9zcmMvd2lkZ2V0L3ZpZXcudHMiLCAiLi4vc3JjL3dpZGdldC9kcmF3LnRzIiwgIi4uL3NyYy93aWRnZXQvbG9hZC50cyIsICIuLi9zcmMvd2lkZ2V0L3NpemUudHMiLCAiLi4vc3JjL3dpZGdldC9ibG9jay50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gZ2l0aHViOiBhIG1vcmUgaW50ZWdyYXRlZCBHaXRIdWIgdmlldyBmb3IgSGVsZW5pdGUuIFN0YXJ0IHdpdGggUkVBRE1FLm1kLlxuaW1wb3J0IHsgUGx1Z2luLCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGdsb2JhbFRvU2F2ZSwgaXNPdmVycmlkZGVuLCBtZXJnZVNldHRpbmdzLCB3aXRoRGVmYXVsdHMsIHdpdGhPdmVycmlkZSwgdHlwZSBTZXR0aW5ncywgdHlwZSBWYXVsdE92ZXJyaWRlIH0gZnJvbSAnLi9zZXR0aW5ncyc7XG5pbXBvcnQgeyByZWFkVmF1bHRGaWxlLCB3cml0ZVZhdWx0RmlsZSB9IGZyb20gJy4vc2V0dGluZ3MtZmlsZXMnO1xuaW1wb3J0IHsgc3RvcmUgfSBmcm9tICcuL3N0b3JlJztcbmltcG9ydCB7IEdpdGh1YlZpZXcgfSBmcm9tICcuL3ZpZXcvZ2l0aHViLXZpZXcnO1xuaW1wb3J0IHsgVklFV19HSVRIVUIsIG9wZW5HaXRodWIsIG9wZW5JblNpZGViYXIgfSBmcm9tICcuL25hdic7XG5pbXBvcnQgeyBHaXRodWJTZXR0aW5nVGFiIH0gZnJvbSAnLi9zZXR0aW5ncy10YWInO1xuaW1wb3J0IHsgZ2hDb250ZXh0IH0gZnJvbSAnLi9jb250ZXh0JztcbmltcG9ydCB7IEdpdGh1YldpZGdldFZpZXcsIFZJRVdfV0lER0VUIH0gZnJvbSAnLi93aWRnZXQvdmlldyc7XG5pbXBvcnQgeyByZW5kZXJCbG9jayB9IGZyb20gJy4vd2lkZ2V0L2Jsb2NrJztcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgR2l0aHViUGx1Z2luIGV4dGVuZHMgUGx1Z2luIHtcbiAgLyoqIFRoZSBzZXR0aW5ncyBpbiB1c2U6IGdsb2JhbCBkZWZhdWx0cyB3aXRoIHRoaXMgdmF1bHQncyBgZ2l0aHViLmpzb25gIG9uIHRvcC4gKi9cbiAgZGVjbGFyZSBzZXR0aW5nczogU2V0dGluZ3M7XG4gIHByaXZhdGUgc2F2ZWQ6IHVua25vd24gPSBudWxsO1xuICBwcml2YXRlIHZhdWx0RmlsZTogdW5rbm93biA9IG51bGw7XG4gIHByaXZhdGUgc3RhdHVzRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgdGltZXI6IG51bWJlciB8IG51bGwgPSBudWxsO1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCB0aGlzLmxvYWRTZXR0aW5ncygpO1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfR0lUSFVCLCAobGVhZjogV29ya3NwYWNlTGVhZikgPT4gbmV3IEdpdGh1YlZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfV0lER0VULCAobGVhZjogV29ya3NwYWNlTGVhZikgPT4gbmV3IEdpdGh1YldpZGdldFZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMucmVnaXN0ZXJNYXJrZG93bkNvZGVCbG9ja1Byb2Nlc3NvcignZ2l0aHViLXdpZGdldCcsIChzb3VyY2UsIGVsLCBjdHgpID0+IHJlbmRlckJsb2NrKHRoaXMsIHNvdXJjZSwgZWwsIGN0eCkpO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnYWRkLXdpZGdldCcsIG5hbWU6ICdBZGQgdGhlIEdpdEh1YiB3aWRnZXQgdG8gdGhlIHNpZGUgcGFuZWwnLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLmFkZFdpZGdldCgpIH0pO1xuICAgIC8vIFRoZSByaWJib24gb3BlbnMgdGhlIGZ1bGwgdmlldzsgaW4gYSBzaWRlIHBhbmVsIHRoZSBzYW1lIHZpZXcganVzdCBkcmF3cyBjb21wYWN0LlxuICAgIHRoaXMuYWRkUmliYm9uSWNvbignZ2l0LXB1bGwtcmVxdWVzdCcsICdHaXRIdWInLCAoKSA9PiB2b2lkIG9wZW5HaXRodWIodGhpcy5hcHAsIHsgc2NyZWVuOiAncHVsbHMnIH0pKTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4nLCBuYW1lOiAnT3BlbiB0aGUgR2l0SHViIHZpZXcnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBvcGVuR2l0aHViKHRoaXMuYXBwLCB7IHNjcmVlbjogJ3B1bGxzJyB9KSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4tc2lkZWJhcicsIG5hbWU6ICdPcGVuIGluIHJpZ2h0IHNpZGViYXInLCBjYWxsYmFjazogKCkgPT4gdm9pZCBvcGVuSW5TaWRlYmFyKHRoaXMuYXBwKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3JlZnJlc2gnLCBuYW1lOiAnUmVmcmVzaCB0aGUgR2l0SHViIHZpZXcnLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLnJlZnJlc2goKSB9KTtcbiAgICB0aGlzLmFkZFNldHRpbmdUYWIobmV3IEdpdGh1YlNldHRpbmdUYWIodGhpcy5hcHAsIHRoaXMpKTtcbiAgICB0aGlzLnN0YXR1c0VsID0gdGhpcy5hZGRTdGF0dXNCYXJJdGVtKCk7XG4gICAgdGhpcy5zdGF0dXNFbC5hZGRDbGFzcygnZ2l0aHViLXN0YXR1cycpO1xuICAgIHRoaXMuc3RhdHVzRWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB2b2lkIHRoaXMub3BlbkN1cnJlbnRQdWxsKCkpO1xuICAgIHRoaXMucmVnaXN0ZXJJbnRlcnZhbCh3aW5kb3cuc2V0SW50ZXJ2YWwoKCkgPT4gdGhpcy5hcHBseVN0YXR1c0JhcigpLCA1ICogNjBfMDAwKSk7XG4gICAgdGhpcy5hcHAud29ya3NwYWNlLm9uTGF5b3V0UmVhZHkoKCkgPT4gdGhpcy5hcHBseVN0YXR1c0JhcigpKTtcbiAgfVxuXG4gIG9udW5sb2FkKCk6IHZvaWQge1xuICAgIHRoaXMuc3RhdHVzRWw/LnJlbW92ZSgpO1xuICB9XG5cbiAgLyoqIFJlYWRzIGRhdGEuanNvbiBhbmQgdGhlIHZhdWx0IGZpbGUgYWdhaW4uICovXG4gIGFzeW5jIGxvYWRTZXR0aW5ncygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnNhdmVkID0gYXdhaXQgdGhpcy5sb2FkRGF0YSgpO1xuICAgIHRoaXMudmF1bHRGaWxlID0gYXdhaXQgcmVhZFZhdWx0RmlsZSh0aGlzLmFwcCk7XG4gICAgdGhpcy5zZXR0aW5ncyA9IG1lcmdlU2V0dGluZ3ModGhpcy5zYXZlZCwgdGhpcy52YXVsdEZpbGUpO1xuICB9XG5cbiAgLyoqIFNhdmVzIHRvIGRhdGEuanNvbjsgYSBzZXR0aW5nIHRoaXMgdmF1bHQgb3ZlcnJpZGVzIGtlZXBzIGl0cyBnbG9iYWwgdmFsdWUgdGhlcmUuICovXG4gIGFzeW5jIHNhdmUoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgbmV4dCA9IGdsb2JhbFRvU2F2ZSh0aGlzLnNldHRpbmdzLCB3aXRoRGVmYXVsdHModGhpcy5zYXZlZCksIHRoaXMudmF1bHRGaWxlKTtcbiAgICB0aGlzLnNhdmVkID0gbmV4dDtcbiAgICBhd2FpdCB0aGlzLnNhdmVEYXRhKG5leHQpO1xuICB9XG5cbiAgLyoqIFRoZSBzYXZlZCBnbG9iYWwgZGVmYXVsdHMgKHdoYXQgdGhlIHNldHRpbmdzIGZhbGwgYmFjayB0byB3aXRob3V0IGEgdmF1bHQgb3ZlcnJpZGUpLiAqL1xuICBnbG9iYWxTZXR0aW5ncygpOiBTZXR0aW5ncyB7XG4gICAgcmV0dXJuIHdpdGhEZWZhdWx0cyh0aGlzLnNhdmVkKTtcbiAgfVxuXG4gIC8qKiBXaGV0aGVyIHRoaXMgdmF1bHQncyBgZ2l0aHViLmpzb25gIG92ZXJyaWRlcyBga2V5YC4gKi9cbiAgaXNPdmVycmlkZGVuKGtleToga2V5b2YgVmF1bHRPdmVycmlkZSk6IGJvb2xlYW4ge1xuICAgIHJldHVybiBpc092ZXJyaWRkZW4odGhpcy52YXVsdEZpbGUsIGtleSk7XG4gIH1cblxuICAvKiogU2V0cyBvbmUgb3ZlcnJpZGFibGUgc2V0dGluZyB3aGVyZSBpdCBsaXZlcyBub3c6IGluIHRoZSB2YXVsdCBmaWxlIHdoZW4gb3ZlcnJpZGRlbiwgZWxzZSBpbiB0aGUgZ2xvYmFsIGRlZmF1bHRzLiAqL1xuICBhc3luYyBzZXRWYWx1ZTxLIGV4dGVuZHMga2V5b2YgVmF1bHRPdmVycmlkZT4oa2V5OiBLLCB2YWx1ZTogU2V0dGluZ3NbS10pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnNldHRpbmdzW2tleV0gPSB2YWx1ZTtcbiAgICBpZiAodGhpcy5pc092ZXJyaWRkZW4oa2V5KSkgYXdhaXQgdGhpcy53cml0ZU92ZXJyaWRlKGtleSwgdmFsdWUpO1xuICAgIGVsc2UgYXdhaXQgdGhpcy5zYXZlKCk7XG4gIH1cblxuICAvKiogT3ZlcnJpZGVzIGBrZXlgIGluIHRoaXMgdmF1bHQgd2l0aCBgdmFsdWVgLCBvciB3aXRoIGB1bmRlZmluZWRgIHJlbW92ZXMgdGhlIG92ZXJyaWRlIChiYWNrIHRvIHRoZSBnbG9iYWwgZGVmYXVsdCkuICovXG4gIGFzeW5jIHdyaXRlT3ZlcnJpZGU8SyBleHRlbmRzIGtleW9mIFZhdWx0T3ZlcnJpZGU+KGtleTogSywgdmFsdWU6IFNldHRpbmdzW0tdIHwgdW5kZWZpbmVkKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy52YXVsdEZpbGUgPSB3aXRoT3ZlcnJpZGUodGhpcy52YXVsdEZpbGUsIGtleSwgdmFsdWUpO1xuICAgIGF3YWl0IHdyaXRlVmF1bHRGaWxlKHRoaXMuYXBwLCB0aGlzLnZhdWx0RmlsZSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPik7XG4gICAgdGhpcy5zZXR0aW5ncyA9IG1lcmdlU2V0dGluZ3ModGhpcy5zYXZlZCwgdGhpcy52YXVsdEZpbGUpO1xuICAgIHN0b3JlLmludmFsaWRhdGUoKTtcbiAgfVxuXG4gIC8qKiBTaG93cyB0aGUgd2lkZ2V0IGluIHRoZSByaWdodCBzaWRlIHBhbmVsLCByZXVzaW5nIG9uZSB0aGF0IGlzIGFscmVhZHkgdGhlcmUuICovXG4gIGFzeW5jIGFkZFdpZGdldCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBleGlzdGluZyA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19XSURHRVQpWzBdO1xuICAgIGNvbnN0IGxlYWYgPSBleGlzdGluZyA/PyB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0UmlnaHRMZWFmKGZhbHNlKTtcbiAgICBpZiAoIWxlYWYpIHJldHVybjtcbiAgICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfV0lER0VULCBhY3RpdmU6IHRydWUgfSk7XG4gICAgYXdhaXQgdGhpcy5hcHAud29ya3NwYWNlLnJldmVhbExlYWYobGVhZik7XG4gIH1cblxuICAvKiogUmVsb2FkcyBldmVyeSBvcGVuIEdpdEh1YiB2aWV3LiAqL1xuICBhc3luYyByZWZyZXNoKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMubG9hZFNldHRpbmdzKCk7XG4gICAgc3RvcmUuaW52YWxpZGF0ZSgpO1xuICAgIGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfR0lUSFVCKSkgYXdhaXQgKGxlYWYudmlldyBhcyBHaXRodWJWaWV3KS5sb2FkKCk7XG4gIH1cblxuICBhc3luYyBvcGVuUHVsbEJ5TnVtYmVyKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHJhdyA9IGF3YWl0IHVpLnByb21wdCh0aGlzLmFwcCwgeyB0aXRsZTogJ09wZW4gYSBwdWxsIHJlcXVlc3QnLCBsYWJlbDogJ1B1bGwgcmVxdWVzdCBudW1iZXInLCBwbGFjZWhvbGRlcjogJzQyJywgYWN0aW9uOiAnT3BlbicgfSk7XG4gICAgY29uc3QgbnVtYmVyID0gTnVtYmVyLnBhcnNlSW50KFN0cmluZyhyYXcgPz8gJycpLnJlcGxhY2UoL14jLywgJycpLCAxMCk7XG4gICAgaWYgKE51bWJlci5pc0Zpbml0ZShudW1iZXIpKSBhd2FpdCBvcGVuR2l0aHViKHRoaXMuYXBwLCB7IHNjcmVlbjogJ3B1bGwnLCBudW1iZXIgfSk7XG4gIH1cblxuICBhc3luYyBvcGVuQ3VycmVudFB1bGwoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHByID0gYXdhaXQgc3RvcmUuY3VycmVudFB1bGwoZ2hDb250ZXh0KHRoaXMuYXBwLCB0aGlzLnNldHRpbmdzKSwgeyBmb3JjZTogdHJ1ZSB9KTtcbiAgICAgIGlmICghcHIpIHJldHVybiB2b2lkIHVpLm5vdGljZSgnVGhpcyBicmFuY2ggaGFzIG5vIHB1bGwgcmVxdWVzdC4nKTtcbiAgICAgIGF3YWl0IG9wZW5HaXRodWIodGhpcy5hcHAsIHsgc2NyZWVuOiAncHVsbCcsIG51bWJlcjogcHIubnVtYmVyIH0pO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIHVpLm5vdGljZSgoZSBhcyBFcnJvcikubWVzc2FnZSwgeyBraW5kOiAnZXJyb3InIH0pO1xuICAgIH1cbiAgfVxuXG4gIC8qKiBTaG93cyB0aGUgYnJhbmNoLCBhbmQgaXRzIHB1bGwgcmVxdWVzdCB3aGVuIHRoZXJlIGlzIG9uZSwgaW4gdGhlIHN0YXR1cyBiYXIuICovXG4gIGFzeW5jIGFwcGx5U3RhdHVzQmFyKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGVsID0gdGhpcy5zdGF0dXNFbDtcbiAgICBpZiAoIWVsKSByZXR1cm47XG4gICAgaWYgKCF0aGlzLnNldHRpbmdzLnNob3dTdGF0dXNCYXIpIHtcbiAgICAgIGVsLmhpZGUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgZWwuc2hvdygpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBjdHggPSBnaENvbnRleHQodGhpcy5hcHAsIHRoaXMuc2V0dGluZ3MpO1xuICAgICAgY29uc3QgYnJhbmNoID0gYXdhaXQgc3RvcmUuY3VycmVudEJyYW5jaChjdHgpO1xuICAgICAgY29uc3QgcHIgPSBhd2FpdCBzdG9yZS5jdXJyZW50UHVsbChjdHgpLmNhdGNoKCgpID0+IG51bGwpO1xuICAgICAgZWwuc2V0VGV4dChwciA/IGAke2JyYW5jaH0gXHUwMEI3IFBSICMke3ByLm51bWJlcn1gIDogYnJhbmNoKTtcbiAgICAgIGVsLnRpdGxlID0gJ09wZW4gdGhlIHB1bGwgcmVxdWVzdCBvZiB0aGlzIGJyYW5jaCc7XG4gICAgfSBjYXRjaCB7XG4gICAgICBlbC5zZXRUZXh0KCdHaXRIdWInKTtcbiAgICAgIGVsLnRpdGxlID0gJ05vdCBhIGdpdCByZXBvc2l0b3J5LiBDaGVjayB0aGUgR2l0SHViIHNldHRpbmdzLic7XG4gICAgfVxuICB9XG59XG4iLCAiLy8gVGhlIHBsdWdpbidzIHNhdmVkIGRhdGEgKGRhdGEuanNvbikgYW5kIGl0cyBkZWZhdWx0cy4gUGxhaW4gVHlwZVNjcmlwdDogdGVzdC9zZXR0aW5ncy50ZXN0LnRzIHJ1bnMgaXQgdW5kZXIgTm9kZS5cbmltcG9ydCB0eXBlIHsgUHJTdGF0ZSB9IGZyb20gJy4vcGFyc2UnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFNldHRpbmdzIHtcbiAgLyoqIFRoZSBnaXQgcmVwb3NpdG9yeSdzIGZvbGRlci4gRW1wdHkgbWVhbnMgdGhpcyB2YXVsdCdzIGZvbGRlci4gKi9cbiAgcmVwb1BhdGg6IHN0cmluZztcbiAgLyoqIFRoZSBHaXRIdWIgYWNjb3VudCB0byB1c2UsIGFzIGxhYmVsbGVkIGluIFNldHRpbmdzLCBBY2NvdW50cy4gRW1wdHkgdXNlcyB0aGUgb25seSBvbmUgdGhpcyB2YXVsdCBtYXkgdXNlLiAqL1xuICBhY2NvdW50TGFiZWw6IHN0cmluZztcbiAgLyoqIGBvd25lci9yZXBvYCBvZiB0aGUgcHVsbCByZXF1ZXN0cy4gRW1wdHkgcmVhZHMgaXQgZnJvbSB0aGUgcmVwb3NpdG9yeSdzIG9yaWdpbiByZW1vdGUuICovXG4gIHJlcG86IHN0cmluZztcbiAgcHJTdGF0ZTogUHJTdGF0ZTtcbiAgcHJMaW1pdDogbnVtYmVyO1xuICBjb21taXRMaW1pdDogbnVtYmVyO1xuICBzaG93U3RhdHVzQmFyOiBib29sZWFuO1xufVxuXG5leHBvcnQgY29uc3QgREVGQVVMVF9TRVRUSU5HUzogU2V0dGluZ3MgPSB7XG4gIHJlcG9QYXRoOiAnJyxcbiAgYWNjb3VudExhYmVsOiAnJyxcbiAgcmVwbzogJycsXG4gIHByU3RhdGU6ICdvcGVuJyxcbiAgcHJMaW1pdDogMzAsXG4gIGNvbW1pdExpbWl0OiAzMCxcbiAgc2hvd1N0YXR1c0JhcjogdHJ1ZSxcbn07XG5cbmNvbnN0IFBSX1NUQVRFUzogUHJTdGF0ZVtdID0gWydvcGVuJywgJ2Nsb3NlZCcsICdtZXJnZWQnLCAnYWxsJ107XG5cbmZ1bmN0aW9uIGNsYW1wKHZhbHVlOiB1bmtub3duLCBmYWxsYmFjazogbnVtYmVyKTogbnVtYmVyIHtcbiAgY29uc3QgbiA9IHR5cGVvZiB2YWx1ZSA9PT0gJ251bWJlcicgPyB2YWx1ZSA6IE51bWJlci5wYXJzZUludChTdHJpbmcodmFsdWUpLCAxMCk7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUobikgPyBNYXRoLm1pbigxMDAsIE1hdGgubWF4KDEsIE1hdGgucm91bmQobikpKSA6IGZhbGxiYWNrO1xufVxuXG4vKiogV2hhdCBgbG9hZERhdGEoKWAgcmV0dXJuZWQgKG51bGwgb24gdGhlIGZpcnN0IHJ1biksIHdpdGggZXZlcnkgbWlzc2luZyBvciBiYWQgc2V0dGluZyBmaWxsZWQgaW4gZnJvbSB0aGUgZGVmYXVsdHMuICovXG5leHBvcnQgZnVuY3Rpb24gd2l0aERlZmF1bHRzKHNhdmVkOiB1bmtub3duKTogU2V0dGluZ3Mge1xuICBjb25zdCBzID0gKHNhdmVkICE9PSBudWxsICYmIHR5cGVvZiBzYXZlZCA9PT0gJ29iamVjdCcgPyBzYXZlZCA6IHt9KSBhcyBQYXJ0aWFsPFNldHRpbmdzPjtcbiAgcmV0dXJuIHtcbiAgICByZXBvUGF0aDogdHlwZW9mIHMucmVwb1BhdGggPT09ICdzdHJpbmcnID8gcy5yZXBvUGF0aCA6IERFRkFVTFRfU0VUVElOR1MucmVwb1BhdGgsXG4gICAgYWNjb3VudExhYmVsOiB0eXBlb2Ygcy5hY2NvdW50TGFiZWwgPT09ICdzdHJpbmcnID8gcy5hY2NvdW50TGFiZWwudHJpbSgpIDogREVGQVVMVF9TRVRUSU5HUy5hY2NvdW50TGFiZWwsXG4gICAgcmVwbzogdHlwZW9mIHMucmVwbyA9PT0gJ3N0cmluZycgPyBzLnJlcG8udHJpbSgpIDogREVGQVVMVF9TRVRUSU5HUy5yZXBvLFxuICAgIHByU3RhdGU6IFBSX1NUQVRFUy5pbmNsdWRlcyhzLnByU3RhdGUgYXMgUHJTdGF0ZSkgPyAocy5wclN0YXRlIGFzIFByU3RhdGUpIDogREVGQVVMVF9TRVRUSU5HUy5wclN0YXRlLFxuICAgIHByTGltaXQ6IGNsYW1wKHMucHJMaW1pdCwgREVGQVVMVF9TRVRUSU5HUy5wckxpbWl0KSxcbiAgICBjb21taXRMaW1pdDogY2xhbXAocy5jb21taXRMaW1pdCwgREVGQVVMVF9TRVRUSU5HUy5jb21taXRMaW1pdCksXG4gICAgc2hvd1N0YXR1c0JhcjogdHlwZW9mIHMuc2hvd1N0YXR1c0JhciA9PT0gJ2Jvb2xlYW4nID8gcy5zaG93U3RhdHVzQmFyIDogREVGQVVMVF9TRVRUSU5HUy5zaG93U3RhdHVzQmFyLFxuICB9O1xufVxuXG4vKiogVGhlIHNldHRpbmdzIGEgdmF1bHQgbWF5IG92ZXJyaWRlIGluIGA8Y29uZmlnRGlyPi9naXRodWIuanNvbmAuICovXG5leHBvcnQgdHlwZSBWYXVsdE92ZXJyaWRlID0gUGFydGlhbDxQaWNrPFNldHRpbmdzLCAncmVwb1BhdGgnIHwgJ3ByU3RhdGUnIHwgJ3ByTGltaXQnIHwgJ2NvbW1pdExpbWl0Jz4+O1xuXG5leHBvcnQgY29uc3QgT1ZFUlJJREVfS0VZUzogKGtleW9mIFZhdWx0T3ZlcnJpZGUpW10gPSBbJ3JlcG9QYXRoJywgJ3ByU3RhdGUnLCAncHJMaW1pdCcsICdjb21taXRMaW1pdCddO1xuXG4vKiogVGhlIHZhdWx0IGZpbGUncyBwYXRoIGluc2lkZSB0aGUgdmF1bHQuICovXG5leHBvcnQgZnVuY3Rpb24gb3ZlcnJpZGVQYXRoKGNvbmZpZ0Rpcjogc3RyaW5nKTogc3RyaW5nIHtcbiAgcmV0dXJuIGAke2NvbmZpZ0Rpcn0vZ2l0aHViLmpzb25gO1xufVxuXG4vKiogV2hhdCB0aGUgdmF1bHQgZmlsZSBoZWxkLCBrZWVwaW5nIG9ubHkgdmFsaWQgdmFsdWVzIG9mIHRoZSBvdmVycmlkYWJsZSBzZXR0aW5ncy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZU92ZXJyaWRlKHJhdzogdW5rbm93bik6IFZhdWx0T3ZlcnJpZGUge1xuICBjb25zdCBvID0gKHJhdyAhPT0gbnVsbCAmJiB0eXBlb2YgcmF3ID09PSAnb2JqZWN0JyA/IHJhdyA6IHt9KSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPjtcbiAgY29uc3Qgb3V0OiBWYXVsdE92ZXJyaWRlID0ge307XG4gIGlmICh0eXBlb2Ygby5yZXBvUGF0aCA9PT0gJ3N0cmluZycpIG91dC5yZXBvUGF0aCA9IG8ucmVwb1BhdGg7XG4gIGlmIChQUl9TVEFURVMuaW5jbHVkZXMoby5wclN0YXRlIGFzIFByU3RhdGUpKSBvdXQucHJTdGF0ZSA9IG8ucHJTdGF0ZSBhcyBQclN0YXRlO1xuICBpZiAoby5wckxpbWl0ICE9PSB1bmRlZmluZWQgJiYgTnVtYmVyLmlzRmluaXRlKE51bWJlcihvLnByTGltaXQpKSkgb3V0LnByTGltaXQgPSBjbGFtcChvLnByTGltaXQsIERFRkFVTFRfU0VUVElOR1MucHJMaW1pdCk7XG4gIGlmIChvLmNvbW1pdExpbWl0ICE9PSB1bmRlZmluZWQgJiYgTnVtYmVyLmlzRmluaXRlKE51bWJlcihvLmNvbW1pdExpbWl0KSkpIG91dC5jb21taXRMaW1pdCA9IGNsYW1wKG8uY29tbWl0TGltaXQsIERFRkFVTFRfU0VUVElOR1MuY29tbWl0TGltaXQpO1xuICByZXR1cm4gb3V0O1xufVxuXG4vKiogVGhlIGdsb2JhbCBzZXR0aW5ncyAoYGRhdGEuanNvbmApIHdpdGggdGhpcyB2YXVsdCdzIG92ZXJyaWRlcyBvbiB0b3A6IHRoZSB2YXVsdCB3aW5zLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1lcmdlU2V0dGluZ3Moc2F2ZWQ6IHVua25vd24sIHZhdWx0RmlsZTogdW5rbm93bik6IFNldHRpbmdzIHtcbiAgcmV0dXJuIHsgLi4ud2l0aERlZmF1bHRzKHNhdmVkKSwgLi4ucGFyc2VPdmVycmlkZSh2YXVsdEZpbGUpIH07XG59XG5cbi8qKiBXaGF0IHRvIHdyaXRlIHRvIGBkYXRhLmpzb25gOiB0aGUgZWRpdGVkIHNldHRpbmdzLCBidXQgYSB2YWx1ZSB0aGUgdmF1bHQgb3ZlcnJpZGVzIGtlZXBzIGl0cyBnbG9iYWwgdmFsdWUuICovXG5leHBvcnQgZnVuY3Rpb24gZ2xvYmFsVG9TYXZlKGVkaXRlZDogU2V0dGluZ3MsIGdsb2JhbDogU2V0dGluZ3MsIHZhdWx0RmlsZTogdW5rbm93bik6IFNldHRpbmdzIHtcbiAgY29uc3QgbyA9IHBhcnNlT3ZlcnJpZGUodmF1bHRGaWxlKTtcbiAgY29uc3Qgb3V0OiBTZXR0aW5ncyA9IHsgLi4uZWRpdGVkIH07XG4gIGZvciAoY29uc3QgayBvZiBPVkVSUklERV9LRVlTKSBpZiAoayBpbiBvKSAob3V0IGFzIHVua25vd24gYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pW2tdID0gZ2xvYmFsW2tdO1xuICByZXR1cm4gb3V0O1xufVxuXG4vKiogVGhlIHZhdWx0IGZpbGUncyBjb250ZW50IHdpdGggYGtleWAgc2V0IHRvIGB2YWx1ZWAgKG9yIHJlbW92ZWQgd2hlbiBgdmFsdWVgIGlzIHVuZGVmaW5lZCkuIE90aGVyIGtleXMgYXJlIGtlcHQuICovXG5leHBvcnQgZnVuY3Rpb24gd2l0aE92ZXJyaWRlKHZhdWx0RmlsZTogdW5rbm93biwga2V5OiBrZXlvZiBWYXVsdE92ZXJyaWRlLCB2YWx1ZTogVmF1bHRPdmVycmlkZVtrZXlvZiBWYXVsdE92ZXJyaWRlXSB8IHVuZGVmaW5lZCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgY29uc3QgYmFzZSA9ICh2YXVsdEZpbGUgIT09IG51bGwgJiYgdHlwZW9mIHZhdWx0RmlsZSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkodmF1bHRGaWxlKSA/IHsgLi4uKHZhdWx0RmlsZSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikgfSA6IHt9KSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPjtcbiAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIGRlbGV0ZSBiYXNlW2tleV07XG4gIGVsc2UgYmFzZVtrZXldID0gdmFsdWU7XG4gIHJldHVybiBiYXNlO1xufVxuXG4vKiogV2hldGhlciB0aGlzIHZhdWx0J3MgZmlsZSBvdmVycmlkZXMgYGtleWAuICovXG5leHBvcnQgZnVuY3Rpb24gaXNPdmVycmlkZGVuKHZhdWx0RmlsZTogdW5rbm93biwga2V5OiBrZXlvZiBWYXVsdE92ZXJyaWRlKTogYm9vbGVhbiB7XG4gIHJldHVybiBrZXkgaW4gcGFyc2VPdmVycmlkZSh2YXVsdEZpbGUpO1xufVxuIiwgIi8vIFJlYWRzIHRoZSBwZXItdmF1bHQgb3ZlcnJpZGUgZmlsZSBgPGNvbmZpZ0Rpcj4vZ2l0aHViLmpzb25gLlxuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBvdmVycmlkZVBhdGggfSBmcm9tICcuL3NldHRpbmdzJztcblxuLyoqIFRoZSBmaWxlJ3MgcGFyc2VkIEpTT04sIG9yIG51bGwgd2hlbiBpdCBpcyBtaXNzaW5nIG9yIG5vdCB2YWxpZCBKU09OLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlYWRWYXVsdEZpbGUoYXBwOiBBcHApOiBQcm9taXNlPHVua25vd24+IHtcbiAgY29uc3QgcGF0aCA9IG92ZXJyaWRlUGF0aChhcHAudmF1bHQuY29uZmlnRGlyKTtcbiAgdHJ5IHtcbiAgICBpZiAoIShhd2FpdCBhcHAudmF1bHQuYWRhcHRlci5leGlzdHMocGF0aCkpKSByZXR1cm4gbnVsbDtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShhd2FpdCBhcHAudmF1bHQuYWRhcHRlci5yZWFkKHBhdGgpKTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbn1cblxuLyoqIFdyaXRlcyB0aGUgcGVyLXZhdWx0IG92ZXJyaWRlIGZpbGU7IGFuIGVtcHR5IG9iamVjdCByZW1vdmVzIGl0IHNvIHRoZSB2YXVsdCBmYWxscyBiYWNrIHRvIHRoZSBnbG9iYWwgZGVmYXVsdHMuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gd3JpdGVWYXVsdEZpbGUoYXBwOiBBcHAsIGRhdGE6IFJlY29yZDxzdHJpbmcsIHVua25vd24+KTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHBhdGggPSBvdmVycmlkZVBhdGgoYXBwLnZhdWx0LmNvbmZpZ0Rpcik7XG4gIGlmIChPYmplY3Qua2V5cyhkYXRhKS5sZW5ndGggPT09IDApIHtcbiAgICBpZiAoYXdhaXQgYXBwLnZhdWx0LmFkYXB0ZXIuZXhpc3RzKHBhdGgpKSBhd2FpdCBhcHAudmF1bHQuYWRhcHRlci5yZW1vdmUocGF0aCk7XG4gICAgcmV0dXJuO1xuICB9XG4gIGF3YWl0IGFwcC52YXVsdC5hZGFwdGVyLndyaXRlKHBhdGgsIEpTT04uc3RyaW5naWZ5KGRhdGEsIG51bGwsIDIpKTtcbn1cbiIsICIvLyBUaGUgY2FsbHMgdGhlIHN0b3JlIG1ha2VzOiBwdWxsIHJlcXVlc3RzIHRocm91Z2ggdGhlIEdpdEh1YiBhY2NvdW50IChwdWxscy50cykgYW5kIHRoZSBjb21taXQgaGlzdG9yeSB0aHJvdWdoIGdpdCAoZ2l0LnRzKS5cbmltcG9ydCB0eXBlIHsgQXBpQ29udGV4dCB9IGZyb20gJy4vcHVsbHMnO1xuXG5leHBvcnQgKiBmcm9tICcuL2dpdCc7XG5leHBvcnQgKiBmcm9tICcuL3B1bGxzJztcbi8qKiBXaGF0IGV2ZXJ5IGNhbGwgbmVlZHM6IHRoZSByZXBvc2l0b3J5IGZvbGRlciwgdGhlIEdpdEh1YiBhY2NvdW50IGFuZCB0aGUgcmVwb3NpdG9yeS4gKi9cbmV4cG9ydCB0eXBlIEdoQ29udGV4dCA9IEFwaUNvbnRleHQ7XG4iLCAiLy8gUnVucyBnaXQgaW4gdGhlIHJlcG9zaXRvcnkgZm9sZGVyLCBmb3IgdGhlIGNvbW1pdCBoaXN0b3J5IGFuZCB0aGUgYnJhbmNoLiBBcmd1bWVudHMgZ28gc3RyYWlnaHQgdG8gdGhlIHByb2dyYW0gKG5vIHNoZWxsKS5cbmltcG9ydCB7IGV4ZWNGaWxlIH0gZnJvbSAnY2hpbGRfcHJvY2Vzcyc7XG5pbXBvcnQgeyBwYXJzZUNvbW1pdERldGFpbCwgcGFyc2VDb21taXRzLCByZXBvRnJvbVJlbW90ZSwgU0VQLCB0eXBlIENvbW1pdERldGFpbCwgdHlwZSBDb21taXRTdW1tYXJ5IH0gZnJvbSAnLi9wYXJzZSc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgR2l0Q29udGV4dCB7XG4gIC8qKiBUaGUgcmVwb3NpdG9yeSBmb2xkZXIuICovXG4gIGN3ZDogc3RyaW5nO1xufVxuXG4vKiogVGhlIEVsZWN0cm9uIGFwcCBzdGFydHMgd2l0aCB0aGUgR1VJIGBQQVRIYCwgd2hpY2ggbGFja3MgSG9tZWJyZXcncyBmb2xkZXJzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHdpdGhCaW5QYXRocyhwYXRoOiBzdHJpbmcgfCB1bmRlZmluZWQpOiBzdHJpbmcge1xuICBjb25zdCBoYXZlID0gKHBhdGggPz8gJycpLnNwbGl0KCc6JykuZmlsdGVyKEJvb2xlYW4pO1xuICBjb25zdCBleHRyYSA9IFsnL29wdC9ob21lYnJldy9iaW4nLCAnL3Vzci9sb2NhbC9iaW4nLCAnL3Vzci9iaW4nXS5maWx0ZXIoKHApID0+ICFoYXZlLmluY2x1ZGVzKHApKTtcbiAgcmV0dXJuIFsuLi5oYXZlLCAuLi5leHRyYV0uam9pbignOicpO1xufVxuXG5mdW5jdGlvbiBydW4oYXJnczogc3RyaW5nW10sIGN3ZDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgY29uc3QgZW52ID0geyAuLi5wcm9jZXNzLmVudiwgUEFUSDogd2l0aEJpblBhdGhzKHByb2Nlc3MuZW52LlBBVEgpIH07XG4gIHJldHVybiBuZXcgUHJvbWlzZSgocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgZXhlY0ZpbGUoJ2dpdCcsIGFyZ3MsIHsgY3dkLCBlbnYsIG1heEJ1ZmZlcjogMzIgKiAxMDI0ICogMTAyNCwgdGltZW91dDogMzBfMDAwIH0sIChlcnIsIHN0ZG91dCwgc3RkZXJyKSA9PiB7XG4gICAgICBpZiAoIWVycikgcmV0dXJuIHJlc29sdmUoc3Rkb3V0KTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoZXhwbGFpbihjd2QsIHN0ZGVyciB8fCBlcnIubWVzc2FnZSkpKTtcbiAgICB9KTtcbiAgfSk7XG59XG5cbi8qKiBBIHNob3J0IG1lc3NhZ2UgYSBwZXJzb24gY2FuIGFjdCBvbiwgbm90IGEgc3RhY2suICovXG5leHBvcnQgZnVuY3Rpb24gZXhwbGFpbihjd2Q6IHN0cmluZywgcmF3OiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCB0ZXh0ID0gcmF3LnRyaW0oKTtcbiAgaWYgKC9FTk9FTlQvLnRlc3QodGV4dCkpIHJldHVybiAnXCJnaXRcIiB3YXMgbm90IGZvdW5kLiBJbnN0YWxsIGdpdC4nO1xuICBpZiAoL25vdCBhIGdpdCByZXBvc2l0b3J5L2kudGVzdCh0ZXh0KSkgcmV0dXJuIGAke2N3ZH0gaXMgbm90IGEgZ2l0IHJlcG9zaXRvcnkuIFNldCB0aGUgcmVwb3NpdG9yeSBmb2xkZXIgaW4gdGhlIEdpdEh1YiBzZXR0aW5ncy5gO1xuICByZXR1cm4gdGV4dC5zcGxpdCgnXFxuJykuc2xpY2UoMCwgMykuam9pbignXFxuJykgfHwgJ2dpdCBmYWlsZWQuJztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGxpc3RDb21taXRzKGM6IEdpdENvbnRleHQsIGxpbWl0OiBudW1iZXIpOiBQcm9taXNlPENvbW1pdFN1bW1hcnlbXT4ge1xuICBjb25zdCBmb3JtYXQgPSBbJyVIJywgJyVoJywgJyVhbicsICclYUknLCAnJXMnXS5qb2luKFNFUCk7XG4gIHJldHVybiBydW4oWydsb2cnLCBgLW4ke2xpbWl0fWAsIGAtLWZvcm1hdD0ke2Zvcm1hdH1gXSwgYy5jd2QpLnRoZW4ocGFyc2VDb21taXRzKTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGdldENvbW1pdChjOiBHaXRDb250ZXh0LCBzaGE6IHN0cmluZyk6IFByb21pc2U8Q29tbWl0RGV0YWlsPiB7XG4gIGNvbnN0IGZvcm1hdCA9IFsnJUgnLCAnJWgnLCAnJWFuJywgJyVhZScsICclYUknLCAnJUInXS5qb2luKFNFUCk7XG4gIGNvbnN0IFtzaG93LCBzdGF0XSA9IGF3YWl0IFByb21pc2UuYWxsKFtydW4oWydzaG93JywgJy1zJywgYC0tZm9ybWF0PSR7Zm9ybWF0fWAsIHNoYV0sIGMuY3dkKSwgcnVuKFsnc2hvdycsICctLXN0YXQnLCAnLS1mb3JtYXQ9Jywgc2hhXSwgYy5jd2QpXSk7XG4gIHJldHVybiBwYXJzZUNvbW1pdERldGFpbChzaG93LCBzdGF0KTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGN1cnJlbnRCcmFuY2goYzogR2l0Q29udGV4dCk6IFByb21pc2U8c3RyaW5nPiB7XG4gIHJldHVybiAoYXdhaXQgcnVuKFsncmV2LXBhcnNlJywgJy0tYWJicmV2LXJlZicsICdIRUFEJ10sIGMuY3dkKSkudHJpbSgpO1xufVxuXG4vKiogYG93bmVyL3JlcG9gIG9mIHRoZSBgb3JpZ2luYCByZW1vdGUuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVtb3RlUmVwbyhjOiBHaXRDb250ZXh0KTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgY29uc3QgdXJsID0gKGF3YWl0IHJ1bihbJ3JlbW90ZScsICdnZXQtdXJsJywgJ29yaWdpbiddLCBjLmN3ZCkpLnRyaW0oKTtcbiAgY29uc3QgcmVwbyA9IHJlcG9Gcm9tUmVtb3RlKHVybCk7XG4gIGlmICghcmVwbykgdGhyb3cgbmV3IEVycm9yKGBUaGUgb3JpZ2luIHJlbW90ZSAoJHt1cmx9KSBpcyBub3QgYSBHaXRIdWIgcmVwb3NpdG9yeS4gU2V0IHRoZSByZXBvc2l0b3J5IGluIHRoZSBHaXRIdWIgc2V0dGluZ3MuYCk7XG4gIHJldHVybiByZXBvO1xufVxuIiwgIi8vIFR1cm5zIEdpdEh1YiBBUEkgcmVzdWx0cyAoYGFwcC5hY2NvdW50cy5naXRgKSBhbmQgYGdpdGAgb3V0cHV0IGludG8gcGxhaW4gb2JqZWN0cy4gTm8gT2JzaWRpYW4gb3IgSGVsZW5pdGUgaW1wb3J0cywgc28gdGhlIHRlc3RzIHJ1biB1bmRlciBOb2RlLlxuXG5leHBvcnQgdHlwZSBQclN0YXRlID0gJ29wZW4nIHwgJ2Nsb3NlZCcgfCAnbWVyZ2VkJyB8ICdhbGwnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFB1bGxTdW1tYXJ5IHtcbiAgbnVtYmVyOiBudW1iZXI7XG4gIHRpdGxlOiBzdHJpbmc7XG4gIHN0YXRlOiBzdHJpbmc7XG4gIGlzRHJhZnQ6IGJvb2xlYW47XG4gIGF1dGhvcjogc3RyaW5nO1xuICB1cGRhdGVkQXQ6IHN0cmluZztcbiAgaGVhZFJlZk5hbWU6IHN0cmluZztcbiAgdXJsOiBzdHJpbmc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUHVsbERldGFpbCBleHRlbmRzIFB1bGxTdW1tYXJ5IHtcbiAgYm9keTogc3RyaW5nO1xuICBiYXNlUmVmTmFtZTogc3RyaW5nO1xuICBjcmVhdGVkQXQ6IHN0cmluZztcbiAgYWRkaXRpb25zOiBudW1iZXI7XG4gIGRlbGV0aW9uczogbnVtYmVyO1xuICBjaGFuZ2VkRmlsZXM6IG51bWJlcjtcbiAgcmV2aWV3RGVjaXNpb246IHN0cmluZztcbiAgbGFiZWxzOiBzdHJpbmdbXTtcbiAgY29tbWVudHM6IHsgYXV0aG9yOiBzdHJpbmc7IGNyZWF0ZWRBdDogc3RyaW5nOyBib2R5OiBzdHJpbmcgfVtdO1xuICBjaGVja3M6IHsgbmFtZTogc3RyaW5nOyBjb25jbHVzaW9uOiBzdHJpbmcgfVtdO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIENvbW1pdFN1bW1hcnkge1xuICBzaGE6IHN0cmluZztcbiAgc2hvcnQ6IHN0cmluZztcbiAgYXV0aG9yOiBzdHJpbmc7XG4gIGRhdGU6IHN0cmluZztcbiAgc3ViamVjdDogc3RyaW5nO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIENvbW1pdERldGFpbCB7XG4gIHNoYTogc3RyaW5nO1xuICBzaG9ydDogc3RyaW5nO1xuICBhdXRob3I6IHN0cmluZztcbiAgZW1haWw6IHN0cmluZztcbiAgZGF0ZTogc3RyaW5nO1xuICBzdWJqZWN0OiBzdHJpbmc7XG4gIGJvZHk6IHN0cmluZztcbiAgc3RhdDogc3RyaW5nO1xufVxuXG4vKiogVGhlIGZpZWxkIHNlcGFyYXRvciBnaXQncyBgLS1mb3JtYXRgIG91dHB1dCB1c2VzIChBU0NJSSB1bml0IHNlcGFyYXRvciwgbmV2ZXIgaW4gYSBjb21taXQgbWVzc2FnZSBpbiBwcmFjdGljZSkuICovXG5leHBvcnQgY29uc3QgU0VQID0gJ1xceDFmJztcblxuLyoqIFRoZSBzbGljZSBvZiBgYXBwLmFjY291bnRzLmdpdGAgcmVzdWx0cyB0aGUgcGx1Z2luIHJlYWRzIChzZWUgSGVsZW5pdGUncyBHaXRBcGkpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBcGlQclN1bW1hcnkge1xuICBudW1iZXI6IG51bWJlcjtcbiAgc3RhdGU6IHN0cmluZztcbiAgZHJhZnQ6IGJvb2xlYW47XG4gIGF1dGhvcjogc3RyaW5nO1xuICBiYXNlOiBzdHJpbmc7XG4gIHVwZGF0ZWRBdDogc3RyaW5nO1xuICB1cmw6IHN0cmluZztcbiAgdW50cnVzdGVkOiB7IHRpdGxlOiBzdHJpbmc7IGhlYWQ6IHN0cmluZyB9O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEFwaVByIGV4dGVuZHMgQXBpUHJTdW1tYXJ5IHtcbiAgY2hlY2tzPzogeyBjaGVja3M/OiB7IHN0YXRlOiBzdHJpbmc7IHVudHJ1c3RlZDogeyBuYW1lOiBzdHJpbmcgfSB9W10gfTtcbiAgdW50cnVzdGVkOiBBcGlQclN1bW1hcnlbJ3VudHJ1c3RlZCddICYge1xuICAgIGJvZHk/OiBzdHJpbmc7XG4gICAgY29tbWVudHM/OiB7IGF1dGhvcjogc3RyaW5nOyBjcmVhdGVkQXQ6IHN0cmluZzsgdW50cnVzdGVkOiB7IGJvZHk6IHN0cmluZyB9IH1bXTtcbiAgICBmaWxlcz86IHsgcGF0aDogc3RyaW5nOyBhZGRpdGlvbnM/OiBudW1iZXI7IGRlbGV0aW9ucz86IG51bWJlciB9W107XG4gIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiB0b1B1bGxTdW1tYXJ5KHI6IEFwaVByU3VtbWFyeSk6IFB1bGxTdW1tYXJ5IHtcbiAgcmV0dXJuIHtcbiAgICBudW1iZXI6IE51bWJlcihyLm51bWJlciksXG4gICAgdGl0bGU6IFN0cmluZyhyLnVudHJ1c3RlZD8udGl0bGUgPz8gJycpLFxuICAgIHN0YXRlOiBTdHJpbmcoci5zdGF0ZSA/PyAnJykudG9VcHBlckNhc2UoKSxcbiAgICBpc0RyYWZ0OiBCb29sZWFuKHIuZHJhZnQpLFxuICAgIGF1dGhvcjogU3RyaW5nKHIuYXV0aG9yID8/ICcnKSxcbiAgICB1cGRhdGVkQXQ6IFN0cmluZyhyLnVwZGF0ZWRBdCA/PyAnJyksXG4gICAgaGVhZFJlZk5hbWU6IFN0cmluZyhyLnVudHJ1c3RlZD8uaGVhZCA/PyAnJyksXG4gICAgdXJsOiBTdHJpbmcoci51cmwgPz8gJycpLFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdG9QdWxsRGV0YWlsKHI6IEFwaVByKTogUHVsbERldGFpbCB7XG4gIGNvbnN0IGZpbGVzID0gci51bnRydXN0ZWQ/LmZpbGVzID8/IFtdO1xuICBjb25zdCBjb21tZW50cyA9IHIudW50cnVzdGVkPy5jb21tZW50cyA/PyBbXTtcbiAgcmV0dXJuIHtcbiAgICAuLi50b1B1bGxTdW1tYXJ5KHIpLFxuICAgIGJvZHk6IFN0cmluZyhyLnVudHJ1c3RlZD8uYm9keSA/PyAnJyksXG4gICAgYmFzZVJlZk5hbWU6IFN0cmluZyhyLmJhc2UgPz8gJycpLFxuICAgIC8vIFRoZSBBUEkncyBwdWxsIHJlcXVlc3QgaGFzIG5vIGNyZWF0aW9uIHRpbWU6IHRoZSBsYXN0IHVwZGF0ZSBzdGFuZHMgaW4gZm9yIGl0LlxuICAgIGNyZWF0ZWRBdDogU3RyaW5nKHIudXBkYXRlZEF0ID8/ICcnKSxcbiAgICBhZGRpdGlvbnM6IGZpbGVzLnJlZHVjZSgobiwgZikgPT4gbiArIE51bWJlcihmLmFkZGl0aW9ucyA/PyAwKSwgMCksXG4gICAgZGVsZXRpb25zOiBmaWxlcy5yZWR1Y2UoKG4sIGYpID0+IG4gKyBOdW1iZXIoZi5kZWxldGlvbnMgPz8gMCksIDApLFxuICAgIGNoYW5nZWRGaWxlczogZmlsZXMubGVuZ3RoLFxuICAgIHJldmlld0RlY2lzaW9uOiAnJyxcbiAgICBsYWJlbHM6IFtdLFxuICAgIGNvbW1lbnRzOiBjb21tZW50cy5tYXAoKGMpID0+ICh7IGF1dGhvcjogU3RyaW5nKGMuYXV0aG9yID8/ICcnKSwgY3JlYXRlZEF0OiBTdHJpbmcoYy5jcmVhdGVkQXQgPz8gJycpLCBib2R5OiBTdHJpbmcoYy51bnRydXN0ZWQ/LmJvZHkgPz8gJycpIH0pKSxcbiAgICBjaGVja3M6IChyLmNoZWNrcz8uY2hlY2tzID8/IFtdKS5tYXAoKGMpID0+ICh7IG5hbWU6IFN0cmluZyhjLnVudHJ1c3RlZD8ubmFtZSA/PyAnJyksIGNvbmNsdXNpb246IFN0cmluZyhjLnN0YXRlID8/ICcnKSB9KSksXG4gIH07XG59XG5cbi8qKiBgb3duZXIvcmVwb2Agb3V0IG9mIGEgZ2l0IHJlbW90ZSBVUkwgKGh0dHBzLCBzc2ggb3Igc2NwIHN0eWxlKSwgb3IgbnVsbCB3aGVuIGl0IGlzIG5vdCBhIEdpdEh1YiByZW1vdGUuICovXG5leHBvcnQgZnVuY3Rpb24gcmVwb0Zyb21SZW1vdGUodXJsOiBzdHJpbmcpOiBzdHJpbmcgfCBudWxsIHtcbiAgY29uc3QgbSA9IC9naXRodWJcXC5jb21bOi9dKyhbXi9cXHNdKylcXC8oW14vXFxzXSs/KSg/OlxcLmdpdCk/XFwvPyQvLmV4ZWModXJsLnRyaW0oKSk7XG4gIHJldHVybiBtID8gYCR7bVsxXX0vJHttWzJdfWAgOiBudWxsO1xufVxuXG4vKiogT3V0cHV0IG9mIGBnaXQgbG9nIC0tcHJldHR5PWZvcm1hdDolSCBTRVAgJWggU0VQICVhbiBTRVAgJWFJIFNFUCAlc2AsIG9uZSBjb21taXQgcGVyIGxpbmUuICovXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VDb21taXRzKHRleHQ6IHN0cmluZyk6IENvbW1pdFN1bW1hcnlbXSB7XG4gIHJldHVybiB0ZXh0XG4gICAgLnNwbGl0KCdcXG4nKVxuICAgIC5maWx0ZXIoKGxpbmUpID0+IGxpbmUubGVuZ3RoID4gMClcbiAgICAubWFwKChsaW5lKSA9PiB7XG4gICAgICBjb25zdCBbc2hhLCBzaG9ydCwgYXV0aG9yLCBkYXRlLCAuLi5yZXN0XSA9IGxpbmUuc3BsaXQoU0VQKTtcbiAgICAgIHJldHVybiB7IHNoYSwgc2hvcnQsIGF1dGhvciwgZGF0ZSwgc3ViamVjdDogcmVzdC5qb2luKFNFUCkgfTtcbiAgICB9KTtcbn1cblxuLyoqIGBzaG93YCBpcyBgZ2l0IHNob3cgLXMgLS1mb3JtYXQ9JUggU0VQICVoIFNFUCAlYW4gU0VQICVhZSBTRVAgJWFJIFNFUCAlQmA7IGBzdGF0YCBpcyBgZ2l0IHNob3cgLS1zdGF0IC0tZm9ybWF0PWAuICovXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VDb21taXREZXRhaWwoc2hvdzogc3RyaW5nLCBzdGF0OiBzdHJpbmcpOiBDb21taXREZXRhaWwge1xuICBjb25zdCBbc2hhLCBzaG9ydCwgYXV0aG9yLCBlbWFpbCwgZGF0ZSwgLi4ubWVzc2FnZV0gPSBzaG93LnNwbGl0KFNFUCk7XG4gIGNvbnN0IFtzdWJqZWN0LCAuLi5ib2R5XSA9IG1lc3NhZ2Uuam9pbihTRVApLnRyaW0oKS5zcGxpdCgnXFxuJyk7XG4gIHJldHVybiB7XG4gICAgc2hhLFxuICAgIHNob3J0LFxuICAgIGF1dGhvcixcbiAgICBlbWFpbCxcbiAgICBkYXRlLFxuICAgIHN1YmplY3Q6IHN1YmplY3QgPz8gJycsXG4gICAgYm9keTogYm9keS5qb2luKCdcXG4nKS50cmltKCksXG4gICAgc3RhdDogc3RhdC50cmltKCksXG4gIH07XG59XG4iLCAiLy8gUHVsbCByZXF1ZXN0cyB0aHJvdWdoIEhlbGVuaXRlJ3MgR2l0SHViIGFjY291bnQgKGBhcHAuYWNjb3VudHMuZ2l0YCkuIFRoZSB0b2tlbiBzdGF5cyBpbiB0aGUgYXBwOyBub3RoaW5nIHJ1bnMgYGdoYC5cbmltcG9ydCB0eXBlIHsgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgY3VycmVudEJyYW5jaCwgcmVtb3RlUmVwbywgdHlwZSBHaXRDb250ZXh0IH0gZnJvbSAnLi9naXQnO1xuaW1wb3J0IHsgdG9QdWxsRGV0YWlsLCB0b1B1bGxTdW1tYXJ5LCB0eXBlIEFwaVByLCB0eXBlIEFwaVByU3VtbWFyeSwgdHlwZSBQclN0YXRlLCB0eXBlIFB1bGxEZXRhaWwsIHR5cGUgUHVsbFN1bW1hcnkgfSBmcm9tICcuL3BhcnNlJztcblxuZXhwb3J0IGludGVyZmFjZSBBcGlDb250ZXh0IGV4dGVuZHMgR2l0Q29udGV4dCB7XG4gIGFwcDogQXBwO1xuICAvKiogVGhlIGFjY291bnQncyBsYWJlbCBvciBpZC4gRW1wdHkgdXNlcyB0aGUgb25seSBhY2NvdW50IHRoaXMgdmF1bHQgbWF5IHVzZS4gKi9cbiAgYWNjb3VudDogc3RyaW5nO1xuICAvKiogYG93bmVyL3JlcG9gLiBFbXB0eSByZWFkcyBpdCBmcm9tIHRoZSBvcmlnaW4gcmVtb3RlLiAqL1xuICByZXBvOiBzdHJpbmc7XG59XG5cbmludGVyZmFjZSBHaXRBcGkge1xuICBwcnMobzogeyBhY2NvdW50Pzogc3RyaW5nOyByZXBvOiBzdHJpbmc7IHN0YXRlPzogc3RyaW5nOyBsaW1pdD86IG51bWJlciB9KTogUHJvbWlzZTx7IGl0ZW1zOiBBcGlQclN1bW1hcnlbXSB9PjtcbiAgcHIobzogeyBhY2NvdW50Pzogc3RyaW5nOyByZXBvOiBzdHJpbmc7IG51bWJlcjogbnVtYmVyIH0pOiBQcm9taXNlPEFwaVByPjtcbn1cblxuZnVuY3Rpb24gYXBpKGFwcDogQXBwKTogR2l0QXBpIHtcbiAgY29uc3QgZ2l0ID0gKGFwcCBhcyB1bmtub3duIGFzIHsgYWNjb3VudHM/OiB7IGdpdD86IEdpdEFwaSB9IH0pLmFjY291bnRzPy5naXQ7XG4gIGlmICghZ2l0KSB0aHJvdyBuZXcgRXJyb3IoJ0hlbGVuaXRlXHUyMDE5cyBHaXRIdWIgYWNjb3VudHMgYXJlIG5vdCBhdmFpbGFibGUgaGVyZS4gQ29ubmVjdCBhIEdpdEh1YiBhY2NvdW50IGluIFNldHRpbmdzLCBBY2NvdW50cy4nKTtcbiAgcmV0dXJuIGdpdDtcbn1cblxuLyoqIEEgbWVzc2FnZSBhIHBlcnNvbiBjYW4gYWN0IG9uIGZvciB3aGF0IHRoZSBhY2NvdW50IGNhbGwgdGhyZXcuICovXG5mdW5jdGlvbiBleHBsYWluQXBpKGU6IHVua25vd24pOiBFcnJvciB7XG4gIGNvbnN0IHRleHQgPSBlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSk7XG4gIGlmICgvbm90IGFsbG93ZWR8bm90IGdyYW50ZWR8bm8gYWNjb3VudHxkZW5pZWQvaS50ZXN0KHRleHQpKSByZXR1cm4gbmV3IEVycm9yKGAke3RleHR9IFR1cm4gdGhlIEdpdEh1YiBhY2NvdW50IG9uIGZvciB0aGlzIHZhdWx0IChTZXR0aW5ncywgQWNjb3VudHMpIGFuZCBjaGVjayB0aGUgYWNjb3VudCBpbiB0aGUgR2l0SHViIHNldHRpbmdzLmApO1xuICByZXR1cm4gZSBpbnN0YW5jZW9mIEVycm9yID8gZSA6IG5ldyBFcnJvcih0ZXh0KTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlcG9PZihjOiBBcGlDb250ZXh0KTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgcmV0dXJuIGMucmVwby50cmltKCkgfHwgcmVtb3RlUmVwbyhjKTtcbn1cblxuY29uc3QgYXJnID0gKGM6IEFwaUNvbnRleHQpID0+IChjLmFjY291bnQudHJpbSgpID8geyBhY2NvdW50OiBjLmFjY291bnQudHJpbSgpIH0gOiB7fSk7XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsaXN0UHVsbHMoYzogQXBpQ29udGV4dCwgc3RhdGU6IFByU3RhdGUsIGxpbWl0OiBudW1iZXIpOiBQcm9taXNlPFB1bGxTdW1tYXJ5W10+IHtcbiAgdHJ5IHtcbiAgICBjb25zdCByZXMgPSBhd2FpdCBhcGkoYy5hcHApLnBycyh7IC4uLmFyZyhjKSwgcmVwbzogYXdhaXQgcmVwb09mKGMpLCBzdGF0ZTogc3RhdGUgPT09ICdtZXJnZWQnID8gJ2Nsb3NlZCcgOiBzdGF0ZSwgbGltaXQ6IHN0YXRlID09PSAnbWVyZ2VkJyA/IDEwMCA6IGxpbWl0IH0pO1xuICAgIGNvbnN0IGl0ZW1zID0gcmVzLml0ZW1zLm1hcCh0b1B1bGxTdW1tYXJ5KTtcbiAgICByZXR1cm4gKHN0YXRlID09PSAnbWVyZ2VkJyA/IGl0ZW1zLmZpbHRlcigocCkgPT4gcC5zdGF0ZSA9PT0gJ01FUkdFRCcpIDogaXRlbXMpLnNsaWNlKDAsIGxpbWl0KTtcbiAgfSBjYXRjaCAoZSkge1xuICAgIHRocm93IGV4cGxhaW5BcGkoZSk7XG4gIH1cbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGdldFB1bGwoYzogQXBpQ29udGV4dCwgbnVtYmVyOiBudW1iZXIpOiBQcm9taXNlPFB1bGxEZXRhaWw+IHtcbiAgdHJ5IHtcbiAgICByZXR1cm4gdG9QdWxsRGV0YWlsKGF3YWl0IGFwaShjLmFwcCkucHIoeyAuLi5hcmcoYyksIHJlcG86IGF3YWl0IHJlcG9PZihjKSwgbnVtYmVyIH0pKTtcbiAgfSBjYXRjaCAoZSkge1xuICAgIHRocm93IGV4cGxhaW5BcGkoZSk7XG4gIH1cbn1cblxuLyoqIFRoZSBvcGVuIHB1bGwgcmVxdWVzdCBvZiB0aGUgY2hlY2tlZC1vdXQgYnJhbmNoLCBvciBudWxsIHdoZW4gaXQgaGFzIG5vbmUuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gY3VycmVudFB1bGwoYzogQXBpQ29udGV4dCk6IFByb21pc2U8UHVsbFN1bW1hcnkgfCBudWxsPiB7XG4gIGNvbnN0IFticmFuY2gsIHB1bGxzXSA9IGF3YWl0IFByb21pc2UuYWxsKFtjdXJyZW50QnJhbmNoKGMpLCBsaXN0UHVsbHMoYywgJ29wZW4nLCAxMDApXSk7XG4gIHJldHVybiBwdWxscy5maW5kKChwKSA9PiBwLmhlYWRSZWZOYW1lID09PSBicmFuY2gpID8/IG51bGw7XG59XG4iLCAiLy8gT25lIGNhY2hlIG92ZXIgdGhlIEdpdEh1YiBhY2NvdW50IGFuZCBnaXQgY2FsbHMgKGdoLnRzKSBmb3IgdGhlIHZpZXcsIHRoZSB3aWRnZXRzIGFuZCB0aGUgc3RhdHVzIGJhci4gS2V5ZWQgYnkgcmVwb3NpdG9yeSBmb2xkZXIsXG4vLyBkZS1kdXBsaWNhdGVzIGNhbGxzIGluIGZsaWdodCBhbmQgdGVsbHMgc3Vic2NyaWJlcnMgd2hlbiBkYXRhIGNoYW5nZXMuXG5pbXBvcnQgKiBhcyBnaCBmcm9tICcuL2doJztcbmltcG9ydCB0eXBlIHsgR2hDb250ZXh0IH0gZnJvbSAnLi9naCc7XG5pbXBvcnQgdHlwZSB7IENvbW1pdERldGFpbCwgQ29tbWl0U3VtbWFyeSwgUHJTdGF0ZSwgUHVsbERldGFpbCwgUHVsbFN1bW1hcnkgfSBmcm9tICcuL3BhcnNlJztcblxuLyoqIFRoZSBjYWxscyB0aGUgc3RvcmUgbWFrZXM7IHRlc3RzIGdpdmUgaXQgZmFrZXMuICovXG5leHBvcnQgaW50ZXJmYWNlIFNvdXJjZSB7XG4gIGxpc3RQdWxsczogdHlwZW9mIGdoLmxpc3RQdWxscztcbiAgZ2V0UHVsbDogdHlwZW9mIGdoLmdldFB1bGw7XG4gIGN1cnJlbnRQdWxsOiB0eXBlb2YgZ2guY3VycmVudFB1bGw7XG4gIGxpc3RDb21taXRzOiB0eXBlb2YgZ2gubGlzdENvbW1pdHM7XG4gIGdldENvbW1pdDogdHlwZW9mIGdoLmdldENvbW1pdDtcbiAgY3VycmVudEJyYW5jaDogdHlwZW9mIGdoLmN1cnJlbnRCcmFuY2g7XG59XG5cbmludGVyZmFjZSBFbnRyeSB7XG4gIGRhdGE/OiB1bmtub3duO1xuICBhdDogbnVtYmVyO1xuICBwcm9taXNlPzogUHJvbWlzZTx1bmtub3duPjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBGZXRjaE9wdGlvbnMge1xuICAvKiogU2tpcCB0aGUgY2FjaGUgYW5kIGZldGNoIGFnYWluLiAqL1xuICBmb3JjZT86IGJvb2xlYW47XG59XG5cbmV4cG9ydCBjb25zdCBGUkVTSF9NUyA9IDMwXzAwMDtcblxuZXhwb3J0IGNsYXNzIEdpdGh1YlN0b3JlIHtcbiAgcHJpdmF0ZSBlbnRyaWVzID0gbmV3IE1hcDxzdHJpbmcsIEVudHJ5PigpO1xuICBwcml2YXRlIGxpc3RlbmVycyA9IG5ldyBTZXQ8KCkgPT4gdm9pZD4oKTtcblxuICBjb25zdHJ1Y3Rvcihwcml2YXRlIHNvdXJjZTogU291cmNlID0gZ2gsIHByaXZhdGUgbm93OiAoKSA9PiBudW1iZXIgPSBEYXRlLm5vdykge31cblxuICAvKiogQ2FsbHMgYGZuYCB3aGVuZXZlciBjYWNoZWQgZGF0YSBjaGFuZ2VzLiBSZXR1cm5zIHRoZSBmdW5jdGlvbiB0aGF0IHN0b3BzIGl0LiAqL1xuICBzdWJzY3JpYmUoZm46ICgpID0+IHZvaWQpOiAoKSA9PiB2b2lkIHtcbiAgICB0aGlzLmxpc3RlbmVycy5hZGQoZm4pO1xuICAgIHJldHVybiAoKSA9PiB2b2lkIHRoaXMubGlzdGVuZXJzLmRlbGV0ZShmbik7XG4gIH1cblxuICBnZXRQdWxscyhjOiBHaENvbnRleHQsIHN0YXRlOiBQclN0YXRlLCBsaW1pdDogbnVtYmVyLCBvPzogRmV0Y2hPcHRpb25zKTogUHJvbWlzZTxQdWxsU3VtbWFyeVtdPiB7XG4gICAgcmV0dXJuIHRoaXMubG9hZChjLCBgcHVsbHM6JHtzdGF0ZX06JHtsaW1pdH1gLCAoKSA9PiB0aGlzLnNvdXJjZS5saXN0UHVsbHMoYywgc3RhdGUsIGxpbWl0KSwgbyk7XG4gIH1cblxuICBnZXRDb21taXRzKGM6IEdoQ29udGV4dCwgbGltaXQ6IG51bWJlciwgbz86IEZldGNoT3B0aW9ucyk6IFByb21pc2U8Q29tbWl0U3VtbWFyeVtdPiB7XG4gICAgcmV0dXJuIHRoaXMubG9hZChjLCBgY29tbWl0czoke2xpbWl0fWAsICgpID0+IHRoaXMuc291cmNlLmxpc3RDb21taXRzKGMsIGxpbWl0KSwgbyk7XG4gIH1cblxuICBnZXRQdWxsKGM6IEdoQ29udGV4dCwgbnVtYmVyOiBudW1iZXIsIG8/OiBGZXRjaE9wdGlvbnMpOiBQcm9taXNlPFB1bGxEZXRhaWw+IHtcbiAgICByZXR1cm4gdGhpcy5sb2FkKGMsIGBwdWxsOiR7bnVtYmVyfWAsICgpID0+IHRoaXMuc291cmNlLmdldFB1bGwoYywgbnVtYmVyKSwgbyk7XG4gIH1cblxuICBnZXRDb21taXQoYzogR2hDb250ZXh0LCBzaGE6IHN0cmluZywgbz86IEZldGNoT3B0aW9ucyk6IFByb21pc2U8Q29tbWl0RGV0YWlsPiB7XG4gICAgcmV0dXJuIHRoaXMubG9hZChjLCBgY29tbWl0OiR7c2hhfWAsICgpID0+IHRoaXMuc291cmNlLmdldENvbW1pdChjLCBzaGEpLCBvKTtcbiAgfVxuXG4gIC8qKiBUaGUgcHVsbCByZXF1ZXN0IG9mIHRoZSBjaGVja2VkLW91dCBicmFuY2gsIG9yIG51bGwuICovXG4gIGN1cnJlbnRQdWxsKGM6IEdoQ29udGV4dCwgbz86IEZldGNoT3B0aW9ucyk6IFByb21pc2U8UHVsbFN1bW1hcnkgfCBudWxsPiB7XG4gICAgcmV0dXJuIHRoaXMubG9hZChjLCAnY3VycmVudC1wdWxsJywgKCkgPT4gdGhpcy5zb3VyY2UuY3VycmVudFB1bGwoYyksIG8pO1xuICB9XG5cbiAgY3VycmVudEJyYW5jaChjOiBHaENvbnRleHQsIG8/OiBGZXRjaE9wdGlvbnMpOiBQcm9taXNlPHN0cmluZz4ge1xuICAgIHJldHVybiB0aGlzLmxvYWQoYywgJ2JyYW5jaCcsICgpID0+IHRoaXMuc291cmNlLmN1cnJlbnRCcmFuY2goYyksIG8pO1xuICB9XG5cbiAgLyoqIFRoZSBjYWNoZWQgdmFsdWUsIHdpdGhvdXQgZmV0Y2hpbmcuICovXG4gIHBlZWs8VD4oYzogR2hDb250ZXh0LCBrZXk6IHN0cmluZyk6IFQgfCB1bmRlZmluZWQge1xuICAgIHJldHVybiB0aGlzLmVudHJpZXMuZ2V0KHRoaXMua2V5T2YoYywga2V5KSk/LmRhdGEgYXMgVCB8IHVuZGVmaW5lZDtcbiAgfVxuXG4gIC8qKiBGb3JnZXRzIHdoYXQgaXMgY2FjaGVkIGZvciBhIHJlcG9zaXRvcnkgZm9sZGVyIChhbGwgZm9sZGVycyB3aGVuIG5vbmUgaXMgZ2l2ZW4pIGFuZCBub3RpZmllcy4gKi9cbiAgaW52YWxpZGF0ZShjPzogR2hDb250ZXh0KTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBrIG9mIFsuLi50aGlzLmVudHJpZXMua2V5cygpXSkge1xuICAgICAgaWYgKCFjIHx8IGsuc3RhcnRzV2l0aChgJHtjLmN3ZH1cXG5gKSkgdGhpcy5lbnRyaWVzLmRlbGV0ZShrKTtcbiAgICB9XG4gICAgdGhpcy5ub3RpZnkoKTtcbiAgfVxuXG4gIHByaXZhdGUga2V5T2YoYzogR2hDb250ZXh0LCBrZXk6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGAke2MuY3dkfVxcbiR7Yy5hY2NvdW50fXwke2MucmVwb31cXG4ke2tleX1gO1xuICB9XG5cbiAgcHJpdmF0ZSBsb2FkPFQ+KGM6IEdoQ29udGV4dCwga2V5OiBzdHJpbmcsIGZldGNoOiAoKSA9PiBQcm9taXNlPFQ+LCBvPzogRmV0Y2hPcHRpb25zKTogUHJvbWlzZTxUPiB7XG4gICAgY29uc3QgaWQgPSB0aGlzLmtleU9mKGMsIGtleSk7XG4gICAgY29uc3QgaGl0ID0gdGhpcy5lbnRyaWVzLmdldChpZCk7XG4gICAgaWYgKGhpdD8ucHJvbWlzZSkgcmV0dXJuIGhpdC5wcm9taXNlIGFzIFByb21pc2U8VD47XG4gICAgaWYgKGhpdCAmJiAhbz8uZm9yY2UgJiYgdGhpcy5ub3coKSAtIGhpdC5hdCA8IEZSRVNIX01TKSByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKGhpdC5kYXRhIGFzIFQpO1xuICAgIGNvbnN0IGVudHJ5OiBFbnRyeSA9IHsgZGF0YTogaGl0Py5kYXRhLCBhdDogaGl0Py5hdCA/PyAwIH07XG4gICAgY29uc3QgcHJvbWlzZSA9IGZldGNoKCkudGhlbihcbiAgICAgIChkYXRhKSA9PiB7XG4gICAgICAgIHRoaXMuZW50cmllcy5zZXQoaWQsIHsgZGF0YSwgYXQ6IHRoaXMubm93KCkgfSk7XG4gICAgICAgIHRoaXMubm90aWZ5KCk7XG4gICAgICAgIHJldHVybiBkYXRhO1xuICAgICAgfSxcbiAgICAgIChlcnI6IHVua25vd24pID0+IHtcbiAgICAgICAgLy8gS2VlcCB0aGUgbGFzdCBnb29kIGRhdGE7IGEgZmFpbHVyZSBpcyBub3QgY2FjaGVkLlxuICAgICAgICBpZiAoZW50cnkuZGF0YSA9PT0gdW5kZWZpbmVkKSB0aGlzLmVudHJpZXMuZGVsZXRlKGlkKTtcbiAgICAgICAgZWxzZSB0aGlzLmVudHJpZXMuc2V0KGlkLCB7IGRhdGE6IGVudHJ5LmRhdGEsIGF0OiBlbnRyeS5hdCB9KTtcbiAgICAgICAgdGhyb3cgZXJyO1xuICAgICAgfSxcbiAgICApO1xuICAgIGVudHJ5LnByb21pc2UgPSBwcm9taXNlO1xuICAgIHRoaXMuZW50cmllcy5zZXQoaWQsIGVudHJ5KTtcbiAgICByZXR1cm4gcHJvbWlzZTtcbiAgfVxuXG4gIHByaXZhdGUgbm90aWZ5KCk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgZm4gb2YgWy4uLnRoaXMubGlzdGVuZXJzXSkgZm4oKTtcbiAgfVxufVxuXG4vKiogVGhlIHN0b3JlIHRoZSB3aG9sZSBwbHVnaW4gc2hhcmVzLiAqL1xuZXhwb3J0IGNvbnN0IHN0b3JlID0gbmV3IEdpdGh1YlN0b3JlKCk7XG4iLCAiLy8gVGhlIG9uZSBgZ2l0aHViYCB2aWV3OiBwdWxsIHJlcXVlc3QgbGlzdCwgY29tbWl0IGxpc3QsIGEgcHVsbCByZXF1ZXN0LCBhIGNvbW1pdC4gVGhlIHNjcmVlbiBpcyB0aGUgdmlldyBzdGF0ZSwgc29cbi8vIGV2ZXJ5IG1vdmUgaXMgYGxlYWYuc2V0Vmlld1N0YXRlYCBhbmQgQmFjayBhbmQgRm9yd2FyZCB3YWxrIGl0LiBBIHJlZnJlc2ggb25seSByZWRyYXdzOyBpdCBuZXZlciBhZGRzIGEgc3RlcC5cbmltcG9ydCB7IENvbXBvbmVudCwgSXRlbVZpZXcsIE1hcmtkb3duUmVuZGVyZXIsIHR5cGUgTWVudSwgdHlwZSBWaWV3U3RhdGVSZXN1bHQsIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgR2l0aHViUGx1Z2luIGZyb20gJy4uL21haW4nO1xuaW1wb3J0IHsgZ2hDb250ZXh0IH0gZnJvbSAnLi4vY29udGV4dCc7XG5pbXBvcnQgeyBWSUVXX0dJVEhVQiwgaXNJblNpZGVQYW5lbCwgb3BlbkdpdGh1Yiwgb3BlbkluU2lkZWJhciwgcGFyc2VTdGF0ZSwgdHlwZSBHaXRodWJTdGF0ZSB9IGZyb20gJy4uL25hdic7XG5pbXBvcnQgeyBzdG9yZSB9IGZyb20gJy4uL3N0b3JlJztcbmltcG9ydCB0eXBlIHsgQ29tbWl0U3VtbWFyeSwgUHVsbFN1bW1hcnkgfSBmcm9tICcuLi9wYXJzZSc7XG5pbXBvcnQgeyBkcmF3Q29tbWl0cywgZHJhd1B1bGxzIH0gZnJvbSAnLi4vc2NyZWVucy9saXN0cyc7XG5pbXBvcnQgeyBkcmF3SXRlbSwgaXRlbVRvb2xiYXIsIHR5cGUgSXRlbSB9IGZyb20gJy4uL3NjcmVlbnMvZGV0YWlsJztcbmltcG9ydCB7IGRyYXdUb29sYmFyIH0gZnJvbSAnLi90b29sYmFyJztcbmltcG9ydCB0eXBlIHsgU2NyZWVuRW52IH0gZnJvbSAnLi90eXBlcyc7XG5pbXBvcnQgeyByZXBvVXJsLCBzY3JlZW5LZXksIHRpdGxlT2YgfSBmcm9tICcuL2hlbHBlcnMnO1xuXG50eXBlIERhdGEgPSBQdWxsU3VtbWFyeVtdIHwgQ29tbWl0U3VtbWFyeVtdIHwgSXRlbTtcblxuZXhwb3J0IGNsYXNzIEdpdGh1YlZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHByaXZhdGUgc3RhdGU6IEdpdGh1YlN0YXRlID0geyBzY3JlZW46ICdwdWxscycgfTtcbiAgcHJpdmF0ZSBkYXRhOiBEYXRhIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbG9hZGluZyA9IGZhbHNlO1xuICBwcml2YXRlIGVycm9yID0gJyc7XG4gIHByaXZhdGUgc2VxID0gMDtcbiAgcHJpdmF0ZSByZXBvID0gJyc7XG4gIHByaXZhdGUgY29tcGFjdCA9IGZhbHNlO1xuICBwcml2YXRlIHdhdGNoOiB7IHJlZnJlc2goKTogdm9pZDsgc3RvcCgpOiB2b2lkOyBwYW5lOiB7IGNvbXBhY3Q6IGJvb2xlYW4gfSB9IHwgbnVsbCA9IG51bGw7XG4gIC8qKiBTY3JvbGwgcG9zaXRpb25zIGJ5IHNjcmVlbiBhbmQgYXJlYSwga2VwdCBhY3Jvc3MgYSByZWRyYXcgYW5kIGFjcm9zcyBCYWNrLiAqL1xuICBwcml2YXRlIHNjcm9sbHMgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuICBwcml2YXRlIGFyZWFzOiB7IGVsOiBIVE1MRWxlbWVudDsga2V5OiBzdHJpbmcgfVtdID0gW107XG4gIHByaXZhdGUgbWFya2Rvd24gPSBuZXcgQ29tcG9uZW50KCk7XG4gIHByaXZhdGUgbWQ6IFNjcmVlbkVudlsnbWQnXSA9IChwYXJlbnQsIHRleHQpID0+IHtcbiAgICB2b2lkIE1hcmtkb3duUmVuZGVyZXIucmVuZGVyKHRoaXMuYXBwLCB0ZXh0LCBwYXJlbnQsICcnLCB0aGlzLm1hcmtkb3duKTtcbiAgfTtcblxuICBjb25zdHJ1Y3RvcihsZWFmOiBXb3Jrc3BhY2VMZWFmLCBwcml2YXRlIHBsdWdpbjogR2l0aHViUGx1Z2luKSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcgeyByZXR1cm4gVklFV19HSVRIVUI7IH1cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHsgcmV0dXJuIHRpdGxlT2YodGhpcy5zdGF0ZSk7IH1cbiAgZ2V0SWNvbigpOiBzdHJpbmcgeyByZXR1cm4gJ2dpdC1wdWxsLXJlcXVlc3QnOyB9XG5cbiAgZ2V0U3RhdGUoKTogUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICAgIHJldHVybiB7IC4uLnRoaXMuc3RhdGUgfTtcbiAgfVxuXG4gIGFzeW5jIHNldFN0YXRlKHN0YXRlOiB1bmtub3duLCByZXN1bHQ6IFZpZXdTdGF0ZVJlc3VsdCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuc3RhdGUgPSBwYXJzZVN0YXRlKHN0YXRlKTtcbiAgICB0aGlzLmRhdGEgPSBudWxsO1xuICAgIHRoaXMuZXJyb3IgPSAnJztcbiAgICAvLyBBIHNjcmVlbiBjaGFuZ2UgaXMgYSBoaXN0b3J5IHN0ZXA7IGEgcmVmcmVzaCBuZXZlciBjb21lcyB0aHJvdWdoIGhlcmUuXG4gICAgcmVzdWx0Lmhpc3RvcnkgPSB0cnVlO1xuICAgIGF3YWl0IHN1cGVyLnNldFN0YXRlKHN0YXRlLCByZXN1bHQpO1xuICAgIHRoaXMuZHJhdygpO1xuICAgIHZvaWQgdGhpcy5sb2FkKGZhbHNlKTtcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmFkZENoaWxkKHRoaXMubWFya2Rvd24pO1xuICAgIHRoaXMuY29udGVudEVsLmFkZENsYXNzKCdnaXRodWItdmlldycpO1xuICAgIHRoaXMud2F0Y2ggPSB1aS53YXRjaFBhbmUodGhpcy5jb250ZW50RWwsICgpID0+IHRoaXMuZHJhdygpKTtcbiAgICB0aGlzLmNvbXBhY3QgPSB0aGlzLndhdGNoLnBhbmUuY29tcGFjdDtcbiAgICB0aGlzLnJlZ2lzdGVyKHN0b3JlLnN1YnNjcmliZSgoKSA9PiB2b2lkIHRoaXMubG9hZChmYWxzZSkpKTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgICB2b2lkIHRoaXMubG9hZChmYWxzZSk7XG4gIH1cblxuICBvblBhbmVNZW51KG1lbnU6IE1lbnUsIHNvdXJjZTogc3RyaW5nKTogdm9pZCB7XG4gICAgY29uc3QgaW5TaWRlID0gaXNJblNpZGVQYW5lbCh0aGlzLmFwcCwgdGhpcy5sZWFmKTtcbiAgICBtZW51LmFkZEl0ZW0oKGkpID0+XG4gICAgICBpLnNldFRpdGxlKGluU2lkZSA/ICdPcGVuIGluIG1haW4gYXJlYScgOiAnT3BlbiBpbiByaWdodCBzaWRlYmFyJykuc2V0SWNvbihpblNpZGUgPyAnbWF4aW1pemUtMicgOiAncGFuZWwtcmlnaHQnKS5vbkNsaWNrKCgpID0+IHtcbiAgICAgICAgaWYgKGluU2lkZSkgdm9pZCBvcGVuR2l0aHViKHRoaXMuYXBwLCB0aGlzLnN0YXRlKS50aGVuKCgpID0+IHRoaXMubGVhZi5kZXRhY2goKSk7XG4gICAgICAgIGVsc2Ugdm9pZCBvcGVuSW5TaWRlYmFyKHRoaXMuYXBwLCB0aGlzLmxlYWYpO1xuICAgICAgfSksXG4gICAgKTtcbiAgICBzdXBlci5vblBhbmVNZW51KG1lbnUsIHNvdXJjZSk7XG4gIH1cblxuICBvblJlc2l6ZSgpOiB2b2lkIHtcbiAgICB0aGlzLndhdGNoPy5yZWZyZXNoKCk7XG4gIH1cblxuICBvbkNsb3NlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMud2F0Y2g/LnN0b3AoKTtcbiAgICByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKCk7XG4gIH1cblxuICAvKiogRmV0Y2hlcyB0aGUgc2NyZWVuJ3MgZGF0YS4gYGZvcmNlYCBza2lwcyB0aGUgc2hhcmVkIGNhY2hlICh0aGUgUmVmcmVzaCBidXR0b24pLiAqL1xuICBhc3luYyBsb2FkKGZvcmNlID0gdHJ1ZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHMgPSB0aGlzLnN0YXRlO1xuICAgIGNvbnN0IHNlcSA9ICsrdGhpcy5zZXE7XG4gICAgdGhpcy5sb2FkaW5nID0gIXRoaXMuZGF0YSB8fCBmb3JjZTtcbiAgICBpZiAoZm9yY2UpIHRoaXMuZXJyb3IgPSAnJztcbiAgICBpZiAoZm9yY2UpIHRoaXMuZHJhdygpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBjdHggPSBnaENvbnRleHQodGhpcy5hcHAsIHRoaXMucGx1Z2luLnNldHRpbmdzKTtcbiAgICAgIGNvbnN0IHsgcHJTdGF0ZSwgcHJMaW1pdCwgY29tbWl0TGltaXQgfSA9IHRoaXMucGx1Z2luLnNldHRpbmdzO1xuICAgICAgY29uc3QgbyA9IHsgZm9yY2UgfTtcbiAgICAgIGxldCBkYXRhOiBEYXRhO1xuICAgICAgaWYgKHMuc2NyZWVuID09PSAncHVsbHMnKSBkYXRhID0gYXdhaXQgc3RvcmUuZ2V0UHVsbHMoY3R4LCBwclN0YXRlLCBwckxpbWl0LCBvKTtcbiAgICAgIGVsc2UgaWYgKHMuc2NyZWVuID09PSAnY29tbWl0cycpIGRhdGEgPSBhd2FpdCBzdG9yZS5nZXRDb21taXRzKGN0eCwgY29tbWl0TGltaXQsIG8pO1xuICAgICAgZWxzZSBpZiAocy5zY3JlZW4gPT09ICdwdWxsJykgZGF0YSA9IHsga2luZDogJ3B1bGwnLCBkYXRhOiBhd2FpdCBzdG9yZS5nZXRQdWxsKGN0eCwgcy5udW1iZXIhLCBvKSB9O1xuICAgICAgZWxzZSBkYXRhID0geyBraW5kOiAnY29tbWl0JywgZGF0YTogYXdhaXQgc3RvcmUuZ2V0Q29tbWl0KGN0eCwgcy5zaGEhLCBvKSB9O1xuICAgICAgaWYgKHNlcSAhPT0gdGhpcy5zZXEpIHJldHVybjtcbiAgICAgIHRoaXMuZGF0YSA9IGRhdGE7XG4gICAgICB0aGlzLmVycm9yID0gJyc7XG4gICAgICB0aGlzLnJlcG8gPSByZXBvVXJsKGRhdGEpIHx8IHRoaXMucmVwbztcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBpZiAoc2VxICE9PSB0aGlzLnNlcSkgcmV0dXJuO1xuICAgICAgdGhpcy5lcnJvciA9IChlIGFzIEVycm9yKS5tZXNzYWdlO1xuICAgIH1cbiAgICB0aGlzLmxvYWRpbmcgPSBmYWxzZTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgfVxuXG4gIHByaXZhdGUgZ28obmV4dDogR2l0aHViU3RhdGUpOiB2b2lkIHtcbiAgICB2b2lkIHRoaXMubGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX0dJVEhVQiwgYWN0aXZlOiB0cnVlLCBzdGF0ZTogeyAuLi5uZXh0IH0gfSk7XG4gIH1cblxuICBkcmF3KCk6IHZvaWQge1xuICAgIHRoaXMuY29tcGFjdCA9IHRoaXMud2F0Y2g/LnBhbmUuY29tcGFjdCA/PyB0aGlzLmNvbXBhY3Q7XG4gICAgZm9yIChjb25zdCBhIG9mIHRoaXMuYXJlYXMpIHRoaXMuc2Nyb2xscy5zZXQoYS5rZXksIGEuZWwuc2Nyb2xsVG9wKTtcbiAgICB0aGlzLmFyZWFzID0gW107XG4gICAgY29uc3QgZWwgPSB0aGlzLmNvbnRlbnRFbDtcbiAgICBlbC5lbXB0eSgpO1xuICAgIGNvbnN0IHMgPSB0aGlzLnN0YXRlO1xuICAgIGNvbnN0IGlzTGlzdCA9IHMuc2NyZWVuID09PSAncHVsbHMnIHx8IHMuc2NyZWVuID09PSAnY29tbWl0cyc7XG4gICAgY29uc3QgZGF0YSA9IHRoaXMuZGF0YTtcbiAgICBjb25zdCBpdGVtID0gZGF0YSAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSA/IGRhdGEgOiBudWxsO1xuICAgIGNvbnN0IGxpc3QgPSBBcnJheS5pc0FycmF5KGRhdGEpID8gZGF0YSA6IG51bGw7XG5cbiAgICBkcmF3VG9vbGJhcihlbCwge1xuICAgICAgY29tcGFjdDogdGhpcy5jb21wYWN0LFxuICAgICAgdGFiczogaXNMaXN0XG4gICAgICAgID8ge1xuICAgICAgICAgICAgYWN0aXZlOiBzLnNjcmVlbiBhcyAncHVsbHMnIHwgJ2NvbW1pdHMnLFxuICAgICAgICAgICAgcHVsbHM6IHMuc2NyZWVuID09PSAncHVsbHMnID8gbGlzdD8ubGVuZ3RoIDogdW5kZWZpbmVkLFxuICAgICAgICAgICAgY29tbWl0czogcy5zY3JlZW4gPT09ICdjb21taXRzJyA/IGxpc3Q/Lmxlbmd0aCA6IHVuZGVmaW5lZCxcbiAgICAgICAgICB9XG4gICAgICAgIDogdW5kZWZpbmVkLFxuICAgICAgaXRlbTogaXRlbSA/IGl0ZW1Ub29sYmFyKGl0ZW0sIHRoaXMuY29tcGFjdCkgOiB1bmRlZmluZWQsXG4gICAgICB1cmw6IHRoaXMudXJsRm9yKGl0ZW0pLFxuICAgICAgZ286IChuKSA9PiB0aGlzLmdvKG4pLFxuICAgICAgcmVmcmVzaDogKCkgPT4gdm9pZCB0aGlzLmxvYWQodHJ1ZSksXG4gICAgfSk7XG5cbiAgICBjb25zdCBrZXkgPSBzY3JlZW5LZXkocyk7XG4gICAgY29uc3QgZW52OiBTY3JlZW5FbnYgPSB7XG4gICAgICBjb21wYWN0OiB0aGlzLmNvbXBhY3QsXG4gICAgICBtZDogdGhpcy5tZCxcbiAgICAgIGdvOiAobikgPT4gdGhpcy5nbyhuKSxcbiAgICAgIHJldHJ5OiAoKSA9PiB2b2lkIHRoaXMubG9hZCh0cnVlKSxcbiAgICAgIHNjcm9sbEFyZWE6IChhcmVhLCBuYW1lKSA9PiB0aGlzLnRyYWNrU2Nyb2xsKGFyZWEsIGAke2tleX06JHtuYW1lfWApLFxuICAgIH07XG4gICAgY29uc3QgYm9keSA9IGVsLmNyZWF0ZURpdih7IGNsczogYGdpdGh1Yi1ib2R5JHt0aGlzLmNvbXBhY3QgPyAnIGhlbC1wYWdlIGlzLWNvbXBhY3QnIDogJyd9YCB9KTtcbiAgICBpZiAoaXNMaXN0KSBib2R5LmFkZENsYXNzKCdpcy1zY3JvbGwnKTtcbiAgICBpZiAodGhpcy5lcnJvcikgcmV0dXJuIHZvaWQgdWkuZXJyb3JTdGF0ZShib2R5LCB0aGlzLmVycm9yLCBlbnYucmV0cnksIHsgdmFyaWFudDogJ3BhbmUnIH0pO1xuICAgIGlmICghZGF0YSkge1xuICAgICAgaWYgKHRoaXMubG9hZGluZykgdWkubG9hZGluZ1N0YXRlKGJvZHksICdMb2FkaW5nXHUyMDI2Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChpc0xpc3QpIHRoaXMudHJhY2tTY3JvbGwoYm9keSwgYCR7a2V5fTpsaXN0YCk7XG4gICAgaWYgKGl0ZW0pIGRyYXdJdGVtKGJvZHksIGl0ZW0sIGVudik7XG4gICAgZWxzZSBpZiAocy5zY3JlZW4gPT09ICdwdWxscycpIGRyYXdQdWxscyhib2R5LCBkYXRhIGFzIFB1bGxTdW1tYXJ5W10sIHRoaXMucGx1Z2luLnNldHRpbmdzLnByU3RhdGUsIGVudik7XG4gICAgZWxzZSBkcmF3Q29tbWl0cyhib2R5LCBkYXRhIGFzIENvbW1pdFN1bW1hcnlbXSwgZW52KTtcbiAgfVxuXG4gIHByaXZhdGUgdHJhY2tTY3JvbGwoZWw6IEhUTUxFbGVtZW50LCBrZXk6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuYXJlYXMucHVzaCh7IGVsLCBrZXkgfSk7XG4gICAgY29uc3Qgc2F2ZWQgPSB0aGlzLnNjcm9sbHMuZ2V0KGtleSk7XG4gICAgaWYgKHNhdmVkKSBlbC5zY3JvbGxUb3AgPSBzYXZlZDtcbiAgfVxuXG4gIHByaXZhdGUgdXJsRm9yKGl0ZW06IEl0ZW0gfCBudWxsKTogc3RyaW5nIHwgdW5kZWZpbmVkIHtcbiAgICBjb25zdCBzID0gdGhpcy5zdGF0ZTtcbiAgICBpZiAoaXRlbT8ua2luZCA9PT0gJ3B1bGwnKSByZXR1cm4gaXRlbS5kYXRhLnVybDtcbiAgICBpZiAoIXRoaXMucmVwbykgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICBpZiAocy5zY3JlZW4gPT09ICdwdWxscycpIHJldHVybiBgJHt0aGlzLnJlcG99L3B1bGxzYDtcbiAgICBpZiAocy5zY3JlZW4gPT09ICdjb21taXRzJykgcmV0dXJuIGAke3RoaXMucmVwb30vY29tbWl0c2A7XG4gICAgaWYgKHMuc2NyZWVuID09PSAnY29tbWl0JykgcmV0dXJuIGAke3RoaXMucmVwb30vY29tbWl0LyR7cy5zaGF9YDtcbiAgICByZXR1cm4gdW5kZWZpbmVkO1xuICB9XG59XG4iLCAiaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSB7IFNldHRpbmdzIH0gZnJvbSAnLi9zZXR0aW5ncyc7XG5pbXBvcnQgdHlwZSB7IEdoQ29udGV4dCB9IGZyb20gJy4vZ2gnO1xuXG4vKiogV2hlcmUgZ2l0IHJ1bnMgKHRoZSByZXBvc2l0b3J5IGZvbGRlciwgb3IgdGhpcyB2YXVsdCdzIGZvbGRlciksIGFuZCB3aGljaCBhY2NvdW50IGFuZCByZXBvc2l0b3J5IHRoZSBwdWxsIHJlcXVlc3RzIGNvbWUgZnJvbS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBnaENvbnRleHQoYXBwOiBBcHAsIHM6IFNldHRpbmdzKTogR2hDb250ZXh0IHtcbiAgY29uc3QgYWRhcHRlciA9IGFwcC52YXVsdC5hZGFwdGVyIGFzIHsgZ2V0QmFzZVBhdGg/OiAoKSA9PiBzdHJpbmcgfTtcbiAgcmV0dXJuIHsgYXBwLCBjd2Q6IHMucmVwb1BhdGgudHJpbSgpIHx8IGFkYXB0ZXIuZ2V0QmFzZVBhdGg/LigpIHx8ICcuJywgYWNjb3VudDogcy5hY2NvdW50TGFiZWwudHJpbSgpLCByZXBvOiBzLnJlcG8udHJpbSgpIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBhZ28oaXNvOiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCB0ID0gRGF0ZS5wYXJzZShpc28pO1xuICBpZiAoTnVtYmVyLmlzTmFOKHQpKSByZXR1cm4gaXNvO1xuICBjb25zdCBtaW5zID0gTWF0aC5yb3VuZCgoRGF0ZS5ub3coKSAtIHQpIC8gNjBfMDAwKTtcbiAgaWYgKG1pbnMgPCA2MCkgcmV0dXJuIGAke01hdGgubWF4KG1pbnMsIDApfSBtaW4gYWdvYDtcbiAgaWYgKG1pbnMgPCA2MCAqIDI0KSByZXR1cm4gYCR7TWF0aC5yb3VuZChtaW5zIC8gNjApfSBoIGFnb2A7XG4gIGlmIChtaW5zIDwgNjAgKiAyNCAqIDMwKSByZXR1cm4gYCR7TWF0aC5yb3VuZChtaW5zIC8gMTQ0MCl9IGQgYWdvYDtcbiAgcmV0dXJuIG5ldyBEYXRlKHQpLnRvTG9jYWxlRGF0ZVN0cmluZygpO1xufVxuXG4vKiogVG9uZSBvZiBhIFBSIHN0YXRlIG9yIGNoZWNrIGNvbmNsdXNpb24sIGZvciBhIHN0YXR1cyB0ZXh0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHByVG9uZShzdGF0ZTogc3RyaW5nKTogJ3N1Y2Nlc3MnIHwgJ2RhbmdlcicgfCAnYWNjZW50JyB8ICdkZWZhdWx0JyB7XG4gIHN3aXRjaCAoc3RhdGUudG9VcHBlckNhc2UoKSkge1xuICAgIGNhc2UgJ09QRU4nOiByZXR1cm4gJ3N1Y2Nlc3MnO1xuICAgIGNhc2UgJ01FUkdFRCc6IHJldHVybiAnYWNjZW50JztcbiAgICBjYXNlICdDTE9TRUQnOiByZXR1cm4gJ2Rhbmdlcic7XG4gICAgZGVmYXVsdDogcmV0dXJuICdkZWZhdWx0JztcbiAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gY2hlY2tUb25lKGNvbmNsdXNpb246IHN0cmluZyk6ICdzdWNjZXNzJyB8ICdkYW5nZXInIHwgJ3dhcm5pbmcnIHwgJ2RlZmF1bHQnIHtcbiAgY29uc3QgYyA9IGNvbmNsdXNpb24udG9VcHBlckNhc2UoKTtcbiAgaWYgKGMgPT09ICdTVUNDRVNTJykgcmV0dXJuICdzdWNjZXNzJztcbiAgaWYgKFsnRkFJTFVSRScsICdFUlJPUicsICdUSU1FRF9PVVQnLCAnQ0FOQ0VMTEVEJywgJ0FDVElPTl9SRVFVSVJFRCddLmluY2x1ZGVzKGMpKSByZXR1cm4gJ2Rhbmdlcic7XG4gIGlmIChbJ1BFTkRJTkcnLCAnUVVFVUVEJywgJ0lOX1BST0dSRVNTJywgJ05FVVRSQUwnLCAnU0tJUFBFRCcsICdFWFBFQ1RFRCddLmluY2x1ZGVzKGMpKSByZXR1cm4gJ3dhcm5pbmcnO1xuICByZXR1cm4gJ2RlZmF1bHQnO1xufVxuIiwgIi8vIE5hdmlnYXRpb24gc3RhdGUgb2YgdGhlIGBnaXRodWJgIHZpZXcgYW5kIHRoZSBvbmUgaGVscGVyIGV2ZXJ5IHdpZGdldCBhbmQgY29tbWFuZCB1c2VzIHRvIG9wZW4gaXQuXG5pbXBvcnQgdHlwZSB7IEFwcCwgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcblxuZXhwb3J0IGNvbnN0IFZJRVdfR0lUSFVCID0gJ2dpdGh1Yic7XG5cbmV4cG9ydCB0eXBlIEdpdGh1YlNjcmVlbiA9ICdwdWxscycgfCAnY29tbWl0cycgfCAncHVsbCcgfCAnY29tbWl0JztcblxuZXhwb3J0IGludGVyZmFjZSBHaXRodWJTdGF0ZSB7XG4gIHNjcmVlbjogR2l0aHViU2NyZWVuO1xuICAvKiogUHVsbCByZXF1ZXN0IG51bWJlciwgb24gdGhlIGBwdWxsYCBzY3JlZW4uICovXG4gIG51bWJlcj86IG51bWJlcjtcbiAgLyoqIENvbW1pdCBoYXNoLCBvbiB0aGUgYGNvbW1pdGAgc2NyZWVuLiAqL1xuICBzaGE/OiBzdHJpbmc7XG59XG5cbi8qKiBBIHN0YXRlIHJlYWQgZnJvbSBzYXZlZCB2aWV3IHN0YXRlOiBhbnl0aGluZyB1bnVzYWJsZSBiZWNvbWVzIHRoZSBwdWxsIHJlcXVlc3QgbGlzdC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZVN0YXRlKHJhdzogdW5rbm93bik6IEdpdGh1YlN0YXRlIHtcbiAgY29uc3QgcyA9IChyYXcgIT09IG51bGwgJiYgdHlwZW9mIHJhdyA9PT0gJ29iamVjdCcgPyByYXcgOiB7fSkgYXMgeyBzY3JlZW4/OiB1bmtub3duOyBudW1iZXI/OiB1bmtub3duOyBzaGE/OiB1bmtub3duIH07XG4gIGlmIChzLnNjcmVlbiA9PT0gJ3B1bGwnICYmIHR5cGVvZiBzLm51bWJlciA9PT0gJ251bWJlcicgJiYgTnVtYmVyLmlzSW50ZWdlcihzLm51bWJlcikgJiYgcy5udW1iZXIgPiAwKSB7XG4gICAgcmV0dXJuIHsgc2NyZWVuOiAncHVsbCcsIG51bWJlcjogcy5udW1iZXIgfTtcbiAgfVxuICBpZiAocy5zY3JlZW4gPT09ICdjb21taXQnICYmIHR5cGVvZiBzLnNoYSA9PT0gJ3N0cmluZycgJiYgcy5zaGEudHJpbSgpKSByZXR1cm4geyBzY3JlZW46ICdjb21taXQnLCBzaGE6IHMuc2hhLnRyaW0oKSB9O1xuICBpZiAocy5zY3JlZW4gPT09ICdjb21taXRzJykgcmV0dXJuIHsgc2NyZWVuOiAnY29tbWl0cycgfTtcbiAgcmV0dXJuIHsgc2NyZWVuOiAncHVsbHMnIH07XG59XG5cbnR5cGUgUm9vdCA9IHVua25vd247XG5pbnRlcmZhY2UgU3BsaXRzIHtcbiAgbGVmdFNwbGl0PzogUm9vdDtcbiAgcmlnaHRTcGxpdD86IFJvb3Q7XG59XG5cbi8qKiBUcnVlIHdoZW4gdGhlIGxlYWYgc2l0cyBpbiBhIHNpZGUgcGFuZWwuICovXG5leHBvcnQgZnVuY3Rpb24gaXNJblNpZGVQYW5lbChhcHA6IEFwcCwgbGVhZjogV29ya3NwYWNlTGVhZik6IGJvb2xlYW4ge1xuICByZXR1cm4gIWlzTWFpbihhcHAsIGxlYWYpO1xufVxuXG4vKiogVHJ1ZSB3aGVuIHRoZSBsZWFmIHNpdHMgaW4gdGhlIG1haW4gYXJlYSwgbm90IGluIGEgc2lkZSBwYW5lbC4gKi9cbmZ1bmN0aW9uIGlzTWFpbihhcHA6IEFwcCwgbGVhZjogV29ya3NwYWNlTGVhZik6IGJvb2xlYW4ge1xuICBjb25zdCB7IGxlZnRTcGxpdCwgcmlnaHRTcGxpdCB9ID0gYXBwLndvcmtzcGFjZSBhcyB1bmtub3duIGFzIFNwbGl0cztcbiAgY29uc3Qgcm9vdCA9IGxlYWYuZ2V0Um9vdCgpIGFzIFJvb3Q7XG4gIHJldHVybiByb290ICE9PSBsZWZ0U3BsaXQgJiYgcm9vdCAhPT0gcmlnaHRTcGxpdDtcbn1cblxuLyoqXG4gKiBTaG93cyBhIHNjcmVlbiBvZiB0aGUgR2l0SHViIHZpZXc6IHJldXNlcyBhIGBnaXRodWJgIGxlYWYgb3V0c2lkZSB0aGUgc2lkZSBwYW5lbHMsIG9yIG1ha2VzIGEgdGFiLlxuICogU2V0cyB0aGUgdmlldyBzdGF0ZSBzbyBCYWNrIGFuZCBGb3J3YXJkIHdhbGsgdGhlIHNjcmVlbnMuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBvcGVuR2l0aHViKGFwcDogQXBwLCBzdGF0ZTogR2l0aHViU3RhdGUpOiBQcm9taXNlPFdvcmtzcGFjZUxlYWY+IHtcbiAgY29uc3QgbGVhZiA9IGFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfR0lUSFVCKS5maW5kKChsKSA9PiBpc01haW4oYXBwLCBsKSkgPz8gYXBwLndvcmtzcGFjZS5nZXRMZWFmKCd0YWInKTtcbiAgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX0dJVEhVQiwgc3RhdGU6IHsgLi4ucGFyc2VTdGF0ZShzdGF0ZSkgfSwgYWN0aXZlOiB0cnVlIH0pO1xuICBhcHAud29ya3NwYWNlLnJldmVhbExlYWYobGVhZik7XG4gIHJldHVybiBsZWFmO1xufVxuXG4vKiogU2hvd3MgdGhlIEdpdEh1YiB2aWV3IGluIHRoZSByaWdodCBzaWRlIHBhbmVsLCB3aGVyZSBpdCBkcmF3cyBjb21wYWN0LiBNb3ZlcyBgZnJvbWAgdGhlcmUsIG9yIHJldXNlcyBhIHBhbmVsIGxlYWYuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gb3BlbkluU2lkZWJhcihhcHA6IEFwcCwgZnJvbT86IFdvcmtzcGFjZUxlYWYpOiBQcm9taXNlPFdvcmtzcGFjZUxlYWYgfCBudWxsPiB7XG4gIGNvbnN0IHN0YXRlID0gcGFyc2VTdGF0ZShmcm9tID8gKGZyb20udmlldyBhcyB1bmtub3duIGFzIHsgZ2V0U3RhdGUoKTogdW5rbm93biB9KS5nZXRTdGF0ZSgpIDogeyBzY3JlZW46ICdwdWxscycgfSk7XG4gIGNvbnN0IGxlYWYgPSBhcHAud29ya3NwYWNlLmdldFJpZ2h0TGVhZihmYWxzZSk7XG4gIGlmICghbGVhZikgcmV0dXJuIG51bGw7XG4gIGF3YWl0IGxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogVklFV19HSVRIVUIsIHN0YXRlOiB7IC4uLnN0YXRlIH0sIGFjdGl2ZTogdHJ1ZSB9KTtcbiAgYXBwLndvcmtzcGFjZS5yZXZlYWxMZWFmKGxlYWYpO1xuICBpZiAoZnJvbSkgZnJvbS5kZXRhY2goKTtcbiAgcmV0dXJuIGxlYWY7XG59XG4iLCAiLy8gVGhlIHR3byBsaXN0IHNjcmVlbnM6IHB1bGwgcmVxdWVzdHMgYW5kIGNvbW1pdHMuIEEgcm93IG9wZW5zIHRoZSBpdGVtIGFzIGFub3RoZXIgc2NyZWVuIG9mIHRoZSBzYW1lIHZpZXcuXG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGFnbywgcHJUb25lIH0gZnJvbSAnLi4vY29udGV4dCc7XG5pbXBvcnQgdHlwZSB7IENvbW1pdFN1bW1hcnksIFB1bGxTdW1tYXJ5IH0gZnJvbSAnLi4vcGFyc2UnO1xuaW1wb3J0IHR5cGUgeyBTY3JlZW5FbnYgfSBmcm9tICcuLi92aWV3L3R5cGVzJztcblxuZXhwb3J0IGZ1bmN0aW9uIGRyYXdQdWxscyhlbDogSFRNTEVsZW1lbnQsIHB1bGxzOiBQdWxsU3VtbWFyeVtdLCBmaWx0ZXI6IHN0cmluZywgZW52OiBTY3JlZW5FbnYpOiB2b2lkIHtcbiAgaWYgKCFwdWxscy5sZW5ndGgpIHJldHVybiB2b2lkIHVpLmVtcHR5U3RhdGUoZWwsIGBObyBwdWxsIHJlcXVlc3RzICgke2ZpbHRlcn0pLmAsIHsgdmFyaWFudDogJ3BhbmUnIH0pO1xuICBjb25zdCBncm91cCA9IHVpLmxpc3RHcm91cChlbCwgeyB0aXRsZTogZmlsdGVyWzBdLnRvVXBwZXJDYXNlKCkgKyBmaWx0ZXIuc2xpY2UoMSksIGNvdW50OiBwdWxscy5sZW5ndGggfSk7XG4gIGZvciAoY29uc3QgcHIgb2YgcHVsbHMpIHtcbiAgICB1aS5saXN0Um93KGdyb3VwLmJvZHksIHtcbiAgICAgIHRpdGxlOiBgIyR7cHIubnVtYmVyfSAke3ByLnRpdGxlfWAsXG4gICAgICAvLyBUaGUgc3ViIGxpbmUgaXMgZm9yIHdpZGUgcGFuZXM7IG5hcnJvdyBrZWVwcyBvbmUgbGluZSBwZXIgcm93LlxuICAgICAgc3ViOiBlbnYuY29tcGFjdCA/IHVuZGVmaW5lZCA6IGAke3ByLmF1dGhvcn0gXHUwMEI3ICR7cHIuaGVhZFJlZk5hbWV9YCxcbiAgICAgIG1ldGE6IGFnbyhwci51cGRhdGVkQXQpLFxuICAgICAgc3RhdHVzOiB7IHRleHQ6IHByLmlzRHJhZnQgPyAnZHJhZnQnIDogcHIuc3RhdGUudG9Mb3dlckNhc2UoKSwgdG9uZTogcHIuaXNEcmFmdCA/ICdkZWZhdWx0JyA6IHByVG9uZShwci5zdGF0ZSkgfSxcbiAgICAgIG9uQ2xpY2s6ICgpID0+IGVudi5nbyh7IHNjcmVlbjogJ3B1bGwnLCBudW1iZXI6IHByLm51bWJlciB9KSxcbiAgICB9KTtcbiAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gZHJhd0NvbW1pdHMoZWw6IEhUTUxFbGVtZW50LCBjb21taXRzOiBDb21taXRTdW1tYXJ5W10sIGVudjogU2NyZWVuRW52KTogdm9pZCB7XG4gIGlmICghY29tbWl0cy5sZW5ndGgpIHJldHVybiB2b2lkIHVpLmVtcHR5U3RhdGUoZWwsICdObyBjb21taXRzLicsIHsgdmFyaWFudDogJ3BhbmUnIH0pO1xuICBjb25zdCBncm91cCA9IHVpLmxpc3RHcm91cChlbCwgeyB0aXRsZTogJ0NvbW1pdHMnLCBjb3VudDogY29tbWl0cy5sZW5ndGggfSk7XG4gIGZvciAoY29uc3QgYyBvZiBjb21taXRzKSB7XG4gICAgdWkubGlzdFJvdyhncm91cC5ib2R5LCB7XG4gICAgICB0aXRsZTogYy5zdWJqZWN0LFxuICAgICAgc3ViOiBlbnYuY29tcGFjdCA/IHVuZGVmaW5lZCA6IGMuYXV0aG9yLFxuICAgICAgbWV0YTogYWdvKGMuZGF0ZSksXG4gICAgICBjaGlwczogW2Muc2hvcnRdLFxuICAgICAgb25DbGljazogKCkgPT4gZW52LmdvKHsgc2NyZWVuOiAnY29tbWl0Jywgc2hhOiBjLnNoYSB9KSxcbiAgICB9KTtcbiAgfVxufVxuIiwgIi8vIFRoZSBpdGVtIHNjcmVlbnM6IG9uZSBwdWxsIHJlcXVlc3Qgb3Igb25lIGNvbW1pdC4gV2lkZTogdHdvIGNvbHVtbnMgdGhhdCBzY3JvbGwgb24gdGhlaXIgb3duLlxuLy8gTmFycm93OiBvbmUgY29sdW1uLCB3aXRoIEZhY3RzIGFuZCBDaGVja3MgZm9sZGVkIGludG8gYSBkaXNjbG9zdXJlIGFib3ZlIHRoZSBkZXNjcmlwdGlvbi5cbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgYWdvLCBwclRvbmUgfSBmcm9tICcuLi9jb250ZXh0JztcbmltcG9ydCB0eXBlIHsgQ29tbWl0RGV0YWlsLCBQdWxsRGV0YWlsIH0gZnJvbSAnLi4vcGFyc2UnO1xuaW1wb3J0IHR5cGUgeyBTY3JlZW5FbnYgfSBmcm9tICcuLi92aWV3L3R5cGVzJztcbmltcG9ydCB7IHJlbmRlckNvbW1pdEJvZHksIHJlbmRlclB1bGxCb2R5IH0gZnJvbSAnLi9kZXRhaWwtYm9keSc7XG5cbmV4cG9ydCB0eXBlIEl0ZW0gPSB7IGtpbmQ6ICdwdWxsJzsgZGF0YTogUHVsbERldGFpbCB9IHwgeyBraW5kOiAnY29tbWl0JzsgZGF0YTogQ29tbWl0RGV0YWlsIH07XG5cbmV4cG9ydCBmdW5jdGlvbiBkcmF3SXRlbShlbDogSFRNTEVsZW1lbnQsIGl0ZW06IEl0ZW0sIGVudjogU2NyZWVuRW52KTogdm9pZCB7XG4gIGNvbnN0IHdyYXAgPSBlbC5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItc3BsaXQtd3JhcCcgfSk7XG4gIGNvbnN0IHNwbGl0ID0gd3JhcC5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItc3BsaXQnIH0pO1xuICBpZiAoZW52LmNvbXBhY3QpIHtcbiAgICAvLyBPbmUgY29sdW1uOiB0aXRsZSBhbmQgbWV0YSwgRmFjdHMgYW5kIENoZWNrcyBpbiBhIGNsb3NlZCBkaXNjbG9zdXJlLCB0aGVuIHRoZSBjb250ZW50LlxuICAgIHNwbGl0LmFkZENsYXNzKCdpcy1jb21wYWN0Jyk7XG4gICAgY29uc3QgbWFpbiA9IHNwbGl0LmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1tYWluJyB9KTtcbiAgICBkcmF3SGVhZChtYWluLCBpdGVtKTtcbiAgICBjb25zdCBmb2xkID0gdWkuZGlzY2xvc3VyZShtYWluLCB7IHRpdGxlOiAnRmFjdHMgYW5kIGNoZWNrcycgfSk7XG4gICAgZmlsbChmb2xkLmJvZHksIG1haW4uY3JlYXRlRGl2KCksIGl0ZW0sIGVudik7XG4gICAgZW52LnNjcm9sbEFyZWEobWFpbiwgJ21haW4nKTtcbiAgICByZXR1cm47XG4gIH1cbiAgY29uc3Qgc2lkZSA9IHNwbGl0LmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1zaWRlJyB9KTtcbiAgY29uc3QgbWFpbiA9IHNwbGl0LmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1tYWluJyB9KTtcbiAgZHJhd0hlYWQobWFpbiwgaXRlbSk7XG4gIGZpbGwoc2lkZSwgbWFpbiwgaXRlbSwgZW52KTtcbiAgZW52LnNjcm9sbEFyZWEoc2lkZSwgJ3NpZGUnKTtcbiAgZW52LnNjcm9sbEFyZWEobWFpbiwgJ21haW4nKTtcbn1cblxuZnVuY3Rpb24gZmlsbChzaWRlOiBIVE1MRWxlbWVudCwgbWFpbjogSFRNTEVsZW1lbnQsIGl0ZW06IEl0ZW0sIGVudjogU2NyZWVuRW52KTogdm9pZCB7XG4gIGlmIChpdGVtLmtpbmQgPT09ICdwdWxsJykgcmVuZGVyUHVsbEJvZHkoc2lkZSwgbWFpbiwgaXRlbS5kYXRhLCBlbnYubWQpO1xuICBlbHNlIHJlbmRlckNvbW1pdEJvZHkoc2lkZSwgbWFpbiwgaXRlbS5kYXRhLCBlbnYubWQpO1xufVxuXG5mdW5jdGlvbiBkcmF3SGVhZChlbDogSFRNTEVsZW1lbnQsIGl0ZW06IEl0ZW0pOiB2b2lkIHtcbiAgY29uc3QgaGVhZCA9IGVsLmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1oZWFkJyB9KTtcbiAgaWYgKGl0ZW0ua2luZCA9PT0gJ3B1bGwnKSB7XG4gICAgY29uc3QgcHIgPSBpdGVtLmRhdGE7XG4gICAgaGVhZC5jcmVhdGVFbCgnaDInLCB7IGNsczogJ2dpdGh1Yi10aXRsZScsIHRleHQ6IHByLnRpdGxlIH0pO1xuICAgIGhlYWQuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLW1ldGEnLCB0ZXh0OiBgJHtwci5hdXRob3J9IFx1MDBCNyB1cGRhdGVkICR7YWdvKHByLnVwZGF0ZWRBdCl9IFx1MDBCNyAke3ByLmhlYWRSZWZOYW1lfSBcdTIxOTIgJHtwci5iYXNlUmVmTmFtZX1gIH0pO1xuICB9IGVsc2Uge1xuICAgIGNvbnN0IGMgPSBpdGVtLmRhdGE7XG4gICAgaGVhZC5jcmVhdGVFbCgnaDInLCB7IGNsczogJ2dpdGh1Yi10aXRsZScsIHRleHQ6IGMuc3ViamVjdCB9KTtcbiAgICBoZWFkLmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1tZXRhJywgdGV4dDogYCR7Yy5zaG9ydH0gXHUwMEI3ICR7Yy5hdXRob3J9IFx1MDBCNyAke2FnbyhjLmRhdGUpfWAgfSk7XG4gIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGl0ZW1Ub29sYmFyKGl0ZW06IEl0ZW0sIGNvbXBhY3Q6IGJvb2xlYW4pOiB7IHN0YXR1cz86IHsgdGV4dDogc3RyaW5nOyB0b25lOiBSZXR1cm5UeXBlPHR5cGVvZiBwclRvbmU+IH07IHRpdGxlOiBzdHJpbmcgfSB7XG4gIGlmIChpdGVtLmtpbmQgPT09ICdwdWxsJykge1xuICAgIGNvbnN0IHByID0gaXRlbS5kYXRhO1xuICAgIHJldHVybiB7IHN0YXR1czogeyB0ZXh0OiBwci5pc0RyYWZ0ID8gJ2RyYWZ0JyA6IHByLnN0YXRlLnRvTG93ZXJDYXNlKCksIHRvbmU6IHByLmlzRHJhZnQgPyAnZGVmYXVsdCcgOiBwclRvbmUocHIuc3RhdGUpIH0sIHRpdGxlOiBjb21wYWN0ID8gYCMke3ByLm51bWJlcn1gIDogYCMke3ByLm51bWJlcn0gJHtwci50aXRsZX1gIH07XG4gIH1cbiAgcmV0dXJuIHsgdGl0bGU6IGl0ZW0uZGF0YS5zaG9ydCB9O1xufVxuIiwgIi8vIFRoZSB0d28gY29sdW1ucyBvZiB0aGUgZGV0YWlsIHZpZXc6IHRoZSBzaWRlIHJhaWwgKGZhY3RzLCBjaGVja3MsIGZpbGVzKSBhbmQgdGhlIG1haW4gY29udGVudCAoZGVzY3JpcHRpb24sIGNvbW1lbnRzKS5cbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgeyBNYXJrZG93biB9IGZyb20gJy4uL21hcmtkb3duJztcbmltcG9ydCB0eXBlIHsgQ29tbWl0RGV0YWlsLCBQdWxsRGV0YWlsIH0gZnJvbSAnLi4vcGFyc2UnO1xuaW1wb3J0IHsgYWdvLCBjaGVja1RvbmUgfSBmcm9tICcuLi9jb250ZXh0JztcblxuZXhwb3J0IGZ1bmN0aW9uIHJlbmRlclB1bGxCb2R5KHNpZGU6IEhUTUxFbGVtZW50LCBtYWluOiBIVE1MRWxlbWVudCwgcHI6IFB1bGxEZXRhaWwsIG1kOiBNYXJrZG93bik6IHZvaWQge1xuICB1aS5rZXlWYWx1ZShzaWRlLCBbXG4gICAgeyBrZXk6ICdDaGFuZ2VzJywgdmFsdWU6IGArJHtwci5hZGRpdGlvbnN9IFx1MjIxMiR7cHIuZGVsZXRpb25zfWAgfSxcbiAgICB7IGtleTogJ0ZpbGVzJywgdmFsdWU6IGAke3ByLmNoYW5nZWRGaWxlc31gIH0sXG4gICAgeyBrZXk6ICdVcGRhdGVkJywgdmFsdWU6IGFnbyhwci51cGRhdGVkQXQpIH0sXG4gIF0pO1xuICBpZiAocHIuY2hlY2tzLmxlbmd0aCkge1xuICAgIGNvbnN0IGdyb3VwID0gdWkubGlzdEdyb3VwKHNpZGUsIHsgdGl0bGU6ICdDaGVja3MnLCBjb3VudDogcHIuY2hlY2tzLmxlbmd0aCB9KTtcbiAgICBmb3IgKGNvbnN0IGMgb2YgcHIuY2hlY2tzKSB7XG4gICAgICB1aS5saXN0Um93KGdyb3VwLmJvZHksIHsgdGl0bGU6IGMubmFtZSwgc3RhdHVzOiB7IHRleHQ6IGMuY29uY2x1c2lvbi50b0xvd2VyQ2FzZSgpIHx8ICdwZW5kaW5nJywgdG9uZTogY2hlY2tUb25lKGMuY29uY2x1c2lvbikgfSB9KTtcbiAgICB9XG4gIH1cblxuICB1aS5zZWN0aW9uSGVhZGluZyhtYWluLCB7IHRpdGxlOiAnRGVzY3JpcHRpb24nLCBsZXZlbDogMyB9KTtcbiAgbWQobWFpbi5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItbWQnIH0pLCBwci5ib2R5LnRyaW0oKSB8fCAnTm8gZGVzY3JpcHRpb24uJyk7XG5cbiAgdWkuc2VjdGlvbkhlYWRpbmcobWFpbiwgeyB0aXRsZTogJ0NvbW1lbnRzJywgbGV2ZWw6IDMsIGV4dHJhOiBgJHtwci5jb21tZW50cy5sZW5ndGh9YCB9KTtcbiAgaWYgKCFwci5jb21tZW50cy5sZW5ndGgpIHJldHVybiB2b2lkIHVpLmVtcHR5U3RhdGUobWFpbiwgJ05vIGNvbW1lbnRzIHlldC4nLCB7IHZhcmlhbnQ6ICdpbmxpbmUnIH0pO1xuICBjb25zdCB0aHJlYWQgPSB1aS50aHJlYWQobWFpbik7XG4gIGZvciAoY29uc3QgYyBvZiBwci5jb21tZW50cykge1xuICAgIGNvbnN0IGNhcmQgPSB1aS5jYXJkKHRocmVhZC5lbnRyeSgpLmVsLCB7IHRpdGxlOiBgJHtjLmF1dGhvcn0gXHUwMEI3ICR7YWdvKGMuY3JlYXRlZEF0KX1gLCBjb21wYWN0OiB0cnVlIH0pO1xuICAgIG1kKGNhcmQuYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItbWQnIH0pLCBjLmJvZHkudHJpbSgpKTtcbiAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gcmVuZGVyQ29tbWl0Qm9keShzaWRlOiBIVE1MRWxlbWVudCwgbWFpbjogSFRNTEVsZW1lbnQsIGM6IENvbW1pdERldGFpbCwgbWQ6IE1hcmtkb3duKTogdm9pZCB7XG4gIHVpLmtleVZhbHVlKHNpZGUsIFtcbiAgICB7IGtleTogJ0NvbW1pdCcsIHZhbHVlOiBjLnNoYSB9LFxuICAgIHsga2V5OiAnQXV0aG9yJywgdmFsdWU6IGAke2MuYXV0aG9yfWAgfSxcbiAgICB7IGtleTogJ0VtYWlsJywgdmFsdWU6IGMuZW1haWwgfSxcbiAgICB7IGtleTogJ0RhdGUnLCB2YWx1ZTogYWdvKGMuZGF0ZSkgfSxcbiAgXSk7XG4gIC8vIGBnaXQgc2hvdyAtLXN0YXRgIGxpbmVzIGFyZSBcInBhdGggfCA0ICsrLS1cIiwgdGhlbiBhIHN1bW1hcnkgbGluZSBcIjIgZmlsZXMgY2hhbmdlZCwgLi4uXCIuXG4gIGNvbnN0IGxpbmVzID0gYy5zdGF0LnNwbGl0KCdcXG4nKS5maWx0ZXIoKGwpID0+IGwudHJpbSgpKTtcbiAgY29uc3QgZmlsZXMgPSBsaW5lcy5maWx0ZXIoKGwpID0+IGwuaW5jbHVkZXMoJ3wnKSk7XG4gIGlmIChmaWxlcy5sZW5ndGgpIHtcbiAgICBjb25zdCBncm91cCA9IHVpLmxpc3RHcm91cChzaWRlLCB7IHRpdGxlOiAnRmlsZXMgY2hhbmdlZCcsIGNvdW50OiBmaWxlcy5sZW5ndGggfSk7XG4gICAgZm9yIChjb25zdCBsaW5lIG9mIGZpbGVzKSB7XG4gICAgICBjb25zdCBbbmFtZSwgY2hhbmdlXSA9IGxpbmUuc3BsaXQoJ3wnKTtcbiAgICAgIHVpLmxpc3RSb3coZ3JvdXAuYm9keSwgeyB0aXRsZTogbmFtZS50cmltKCksIG1ldGE6IGNoYW5nZS50cmltKCkgfSk7XG4gICAgfVxuICB9XG5cbiAgdWkuc2VjdGlvbkhlYWRpbmcobWFpbiwgeyB0aXRsZTogJ01lc3NhZ2UnLCBsZXZlbDogMyB9KTtcbiAgbWQobWFpbi5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItbWQnIH0pLCBjLmJvZHkgfHwgYy5zdWJqZWN0KTtcbn1cbiIsICIvLyBUaGUgc3RpY2t5IHRvb2xiYXIgb2YgdGhlIGBnaXRodWJgIHZpZXc6IHRhYnMgb3IgdGhlIGl0ZW0ncyB0aXRsZSBvbiB0aGUgbGVmdCwgaWNvbiBidXR0b25zIG9uIHRoZSByaWdodC5cbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgeyBNZW51SXRlbVNwZWMgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgdHlwZSB7IEdpdGh1YlN0YXRlIH0gZnJvbSAnLi4vbmF2JztcblxudHlwZSBUYWIgPSAncHVsbHMnIHwgJ2NvbW1pdHMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFRvb2xiYXJJbnB1dCB7XG4gIGNvbXBhY3Q6IGJvb2xlYW47XG4gIC8qKiBUYWJzIG9mIHRoZSBsaXN0IHNjcmVlbnM6IGNvdW50cyBvbmNlIGxvYWRlZC4gKi9cbiAgdGFicz86IHsgYWN0aXZlOiBUYWI7IHB1bGxzPzogbnVtYmVyOyBjb21taXRzPzogbnVtYmVyIH07XG4gIC8qKiBUaGUgaXRlbSBzY3JlZW5zOiBhIHN0YXR1cyB3b3JkIGFuZCBhIHRpdGxlLiAqL1xuICBpdGVtPzogeyBzdGF0dXM/OiB7IHRleHQ6IHN0cmluZzsgdG9uZTogJ3N1Y2Nlc3MnIHwgJ2RhbmdlcicgfCAnYWNjZW50JyB8ICdkZWZhdWx0JyB9OyB0aXRsZTogc3RyaW5nIH07XG4gIC8qKiBUaGUgcGFnZSBvbiBHaXRIdWIgZm9yIHRoaXMgc2NyZWVuLCB3aGVuIGl0IGlzIGtub3duLiAqL1xuICB1cmw/OiBzdHJpbmc7XG4gIGdvKHN0YXRlOiBHaXRodWJTdGF0ZSk6IHZvaWQ7XG4gIHJlZnJlc2goKTogdm9pZDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGRyYXdUb29sYmFyKGVsOiBIVE1MRWxlbWVudCwgaTogVG9vbGJhcklucHV0KTogdm9pZCB7XG4gIGNvbnN0IGJhciA9IHVpLnRvb2xiYXIoZWwsIHsgbGFiZWw6ICdHaXRIdWInLCBzdGlja3k6IHRydWUgfSk7XG4gIGlmIChpLnRhYnMpIHtcbiAgICBjb25zdCB0ID0gaS50YWJzO1xuICAgIHVpLnRhYnM8VGFiPihiYXIsIHtcbiAgICAgIHRhYnM6IFtcbiAgICAgICAgeyBpZDogJ3B1bGxzJywgdGV4dDogaS5jb21wYWN0ID8gJ1BScycgOiAnUHVsbCByZXF1ZXN0cycsIGJhZGdlOiB0LnB1bGxzIH0sXG4gICAgICAgIHsgaWQ6ICdjb21taXRzJywgdGV4dDogJ0NvbW1pdHMnLCBiYWRnZTogdC5jb21taXRzIH0sXG4gICAgICBdLFxuICAgICAgdmFsdWU6IHQuYWN0aXZlLFxuICAgICAgb25TZWxlY3Q6IChpZCkgPT4gaS5nbyh7IHNjcmVlbjogaWQgfSksXG4gICAgfSk7XG4gIH0gZWxzZSBpZiAoaS5pdGVtKSB7XG4gICAgY29uc3QgaGVhZCA9IGJhci5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItdG9vbGJhci1pdGVtJyB9KTtcbiAgICBpZiAoaS5pdGVtLnN0YXR1cykgdWkuc3RhdHVzVGV4dChoZWFkLCBpLml0ZW0uc3RhdHVzLnRleHQsIGkuaXRlbS5zdGF0dXMudG9uZSk7XG4gICAgY29uc3QgdGl0bGUgPSBoZWFkLmNyZWF0ZUVsKCdiJywgeyBjbHM6ICdnaXRodWItdG9vbGJhci10aXRsZScsIHRleHQ6IGkuaXRlbS50aXRsZSB9KTtcbiAgICB0aXRsZS5zZXRBdHRyKCd0aXRsZScsIGkuaXRlbS50aXRsZSk7XG4gIH1cbiAgYmFyLmNyZWF0ZVNwYW4oeyBjbHM6ICdnaXRodWItdG9vbGJhci1nYXAnIH0pO1xuICB1aS5idXR0b24oYmFyLCB7IGljb246ICdyZWZyZXNoLWN3JywgbGFiZWw6ICdSZWZyZXNoJywgdmFyaWFudDogJ2ljb24nLCBvbkNsaWNrOiAoKSA9PiBpLnJlZnJlc2goKSB9KTtcbiAgY29uc3QgdXJsID0gaS51cmw7XG4gIGlmICghdXJsKSByZXR1cm47XG4gIGNvbnN0IG9wZW4gPSAoKSA9PiB2b2lkIHdpbmRvdy5vcGVuKHVybCk7XG4gIGlmIChpLmNvbXBhY3QpIHtcbiAgICBjb25zdCBpdGVtczogTWVudUl0ZW1TcGVjW10gPSBbeyB0aXRsZTogJ09wZW4gb24gR2l0SHViJywgaWNvbjogJ2Fycm93LXVwLXJpZ2h0Jywgb25DbGljazogb3BlbiB9XTtcbiAgICB1aS5tb3JlQnV0dG9uKGJhciwgKCkgPT4gaXRlbXMpO1xuICB9IGVsc2Uge1xuICAgIHVpLmJ1dHRvbihiYXIsIHsgaWNvbjogJ2Fycm93LXVwLXJpZ2h0JywgbGFiZWw6ICdPcGVuIG9uIEdpdEh1YicsIHZhcmlhbnQ6ICdpY29uJywgb25DbGljazogb3BlbiB9KTtcbiAgfVxufVxuIiwgIi8vIFNtYWxsIHB1cmUgaGVscGVycyBvZiB0aGUgYGdpdGh1YmAgdmlldy5cbmltcG9ydCB0eXBlIHsgR2l0aHViU3RhdGUgfSBmcm9tICcuLi9uYXYnO1xuaW1wb3J0IHR5cGUgeyBDb21taXRTdW1tYXJ5LCBQdWxsU3VtbWFyeSB9IGZyb20gJy4uL3BhcnNlJztcblxuLyoqIEEgc3RhYmxlIGtleSBmb3IgYSBzY3JlZW4sIGZvciBpdHMgc2F2ZWQgc2Nyb2xsIHBvc2l0aW9uLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNjcmVlbktleShzOiBHaXRodWJTdGF0ZSk6IHN0cmluZyB7XG4gIHJldHVybiBzLnNjcmVlbiA9PT0gJ3B1bGwnID8gYHB1bGw6JHtzLm51bWJlcn1gIDogcy5zY3JlZW4gPT09ICdjb21taXQnID8gYGNvbW1pdDoke3Muc2hhfWAgOiBzLnNjcmVlbjtcbn1cblxuLyoqIFRoZSB0YWIgdGl0bGUgZm9yIGEgc2NyZWVuLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHRpdGxlT2YoczogR2l0aHViU3RhdGUpOiBzdHJpbmcge1xuICBpZiAocy5zY3JlZW4gPT09ICdwdWxsJykgcmV0dXJuIGBQUiAjJHtzLm51bWJlcn1gO1xuICBpZiAocy5zY3JlZW4gPT09ICdjb21taXQnKSByZXR1cm4gYENvbW1pdCAkeyhzLnNoYSA/PyAnJykuc2xpY2UoMCwgNyl9YDtcbiAgcmV0dXJuIHMuc2NyZWVuID09PSAnY29tbWl0cycgPyAnR2l0SHViIGNvbW1pdHMnIDogJ0dpdEh1Yic7XG59XG5cbi8qKiBUaGUgcmVwb3NpdG9yeSdzIHdlYiBhZGRyZXNzLCByZWFkIGZyb20gYSBwdWxsIHJlcXVlc3QncyB1cmwgKFwiaHR0cHM6Ly9naXRodWIuY29tL28vci9wdWxsLzNcIikuICovXG5leHBvcnQgZnVuY3Rpb24gcmVwb1VybChkYXRhOiBQdWxsU3VtbWFyeVtdIHwgQ29tbWl0U3VtbWFyeVtdIHwgeyBraW5kOiBzdHJpbmc7IGRhdGE6IHVua25vd24gfSk6IHN0cmluZyB7XG4gIGNvbnN0IHVybCA9IEFycmF5LmlzQXJyYXkoZGF0YSkgPyAoZGF0YVswXSBhcyBQYXJ0aWFsPFB1bGxTdW1tYXJ5PiB8IHVuZGVmaW5lZCk/LnVybCA6IChkYXRhLmRhdGEgYXMgUGFydGlhbDxQdWxsU3VtbWFyeT4pLnVybDtcbiAgY29uc3QgbSA9IC9eKGh0dHBzPzpcXC9cXC9bXi9dK1xcL1teL10rXFwvW14vXSspXFwvcHVsbFxcLy8uZXhlYyh1cmwgPz8gJycpO1xuICByZXR1cm4gbSA/IG1bMV0gOiAnJztcbn1cbiIsICJpbXBvcnQgeyBQbHVnaW5TZXR0aW5nVGFiLCBTZXR0aW5nLCB0eXBlIEFwcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgR2l0aHViUGx1Z2luIGZyb20gJy4vbWFpbic7XG5pbXBvcnQgdHlwZSB7IFByU3RhdGUgfSBmcm9tICcuL3BhcnNlJztcbmltcG9ydCB0eXBlIHsgVmF1bHRPdmVycmlkZSB9IGZyb20gJy4vc2V0dGluZ3MnO1xuXG5jb25zdCBTT1VSQ0VfVkFVTFQgPSAnT3ZlcnJpZGUgZm9yIHRoaXMgdmF1bHQuJztcbmNvbnN0IFNPVVJDRV9HTE9CQUwgPSAnR2xvYmFsIGRlZmF1bHQuJztcblxuZXhwb3J0IGNsYXNzIEdpdGh1YlNldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHByaXZhdGUgcGx1Z2luOiBHaXRodWJQbHVnaW4pIHtcbiAgICBzdXBlcihhcHAsIHBsdWdpbik7XG4gIH1cblxuICBkaXNwbGF5KCk6IHZvaWQge1xuICAgIGNvbnN0IHsgY29udGFpbmVyRWwgfSA9IHRoaXM7XG4gICAgY29udGFpbmVyRWwuZW1wdHkoKTtcbiAgICBjb25zdCBwID0gdGhpcy5wbHVnaW47XG4gICAgY29uc3QgcyA9IHAuc2V0dGluZ3M7XG5cbiAgICAvKiogQWRkcyB0aGUgc291cmNlIGxpbmUgYW5kIHRoZSBpY29uOiBwaW4gYW4gb3ZlcnJpZGUgaW50byB0aGlzIHZhdWx0LCBvciByZXNldCBpdCB0byB0aGUgZ2xvYmFsIGRlZmF1bHQuICovXG4gICAgY29uc3Qgc291cmNlZCA9IChyb3c6IFNldHRpbmcsIGtleToga2V5b2YgVmF1bHRPdmVycmlkZSwgZGVzYzogc3RyaW5nKTogU2V0dGluZyA9PiB7XG4gICAgICBjb25zdCBvdmVyID0gcC5pc092ZXJyaWRkZW4oa2V5KTtcbiAgICAgIHJvdy5zZXREZXNjKGAke292ZXIgPyBTT1VSQ0VfVkFVTFQgOiBTT1VSQ0VfR0xPQkFMfSR7ZGVzYyA/ICcgJyArIGRlc2MgOiAnJ31gKTtcbiAgICAgIHJvdy5zZXR0aW5nRWwudG9nZ2xlQ2xhc3MoJ2dpdGh1Yi1vdmVycmlkZGVuJywgb3Zlcik7XG4gICAgICByb3cuYWRkRXh0cmFCdXR0b24oKGIpID0+XG4gICAgICAgIGJcbiAgICAgICAgICAuc2V0SWNvbihvdmVyID8gJ3JvdGF0ZS1jY3cnIDogJ3BpbicpXG4gICAgICAgICAgLnNldFRvb2x0aXAob3ZlciA/ICdSZXNldCB0byB0aGUgZ2xvYmFsIGRlZmF1bHQnIDogJ092ZXJyaWRlIGluIHRoaXMgdmF1bHQnKVxuICAgICAgICAgIC5vbkNsaWNrKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGF3YWl0IHAud3JpdGVPdmVycmlkZShrZXksIG92ZXIgPyB1bmRlZmluZWQgOiAoc1trZXldIGFzIG5ldmVyKSk7XG4gICAgICAgICAgICB0aGlzLmRpc3BsYXkoKTtcbiAgICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gcm93O1xuICAgIH07XG5cbiAgICBjb25zdCByZXBvID0gdWkuc2V0dGluZ3Muc2VjdGlvbihjb250YWluZXJFbCwgJ1JlcG9zaXRvcnknKTtcbiAgICBzb3VyY2VkKFxuICAgICAgbmV3IFNldHRpbmcocmVwbykuc2V0TmFtZSgnUmVwb3NpdG9yeSBmb2xkZXInKS5hZGRUZXh0KCh0KSA9PlxuICAgICAgICB0LnNldFBsYWNlaG9sZGVyKCdWYXVsdCBmb2xkZXInKS5zZXRWYWx1ZShzLnJlcG9QYXRoKS5vbkNoYW5nZShhc3luYyAodikgPT4gcC5zZXRWYWx1ZSgncmVwb1BhdGgnLCB2LnRyaW0oKSkpLFxuICAgICAgKSxcbiAgICAgICdyZXBvUGF0aCcsXG4gICAgICAnRW1wdHkgdXNlcyB0aGlzIHZhdWx0XHUyMDE5cyBmb2xkZXIuJyxcbiAgICApO1xuICAgIG5ldyBTZXR0aW5nKHJlcG8pXG4gICAgICAuc2V0TmFtZSgnR2l0SHViIHJlcG9zaXRvcnknKVxuICAgICAgLnNldERlc2MoJ293bmVyL25hbWUgb2YgdGhlIHB1bGwgcmVxdWVzdHMuIEVtcHR5IHVzZXMgdGhpcyBmb2xkZXJcdTIwMTlzIG9yaWdpbiByZW1vdGUuJylcbiAgICAgIC5hZGRUZXh0KCh0KSA9PlxuICAgICAgICB0LnNldFBsYWNlaG9sZGVyKCdvd25lci9uYW1lJykuc2V0VmFsdWUocy5yZXBvKS5vbkNoYW5nZShhc3luYyAodikgPT4ge1xuICAgICAgICAgIHMucmVwbyA9IHYudHJpbSgpO1xuICAgICAgICAgIGF3YWl0IHAuc2F2ZSgpO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgbmV3IFNldHRpbmcocmVwbylcbiAgICAgIC5zZXROYW1lKCdHaXRIdWIgYWNjb3VudCcpXG4gICAgICAuc2V0RGVzYygnVGhlIGFjY291bnQgbGFiZWwgZnJvbSBTZXR0aW5ncywgQWNjb3VudHMsIHR1cm5lZCBvbiBmb3IgdGhpcyB2YXVsdC4gRW1wdHkgdXNlcyB0aGUgb25seSBvbmUgYXZhaWxhYmxlLiBObyB0b2tlbiBpcyBzdG9yZWQgaGVyZS4nKVxuICAgICAgLmFkZFRleHQoKHQpID0+XG4gICAgICAgIHQuc2V0UGxhY2Vob2xkZXIoJ1BlcnNvbmFsJykuc2V0VmFsdWUocy5hY2NvdW50TGFiZWwpLm9uQ2hhbmdlKGFzeW5jICh2KSA9PiB7XG4gICAgICAgICAgcy5hY2NvdW50TGFiZWwgPSB2LnRyaW0oKTtcbiAgICAgICAgICBhd2FpdCBwLnNhdmUoKTtcbiAgICAgICAgfSksXG4gICAgICApO1xuXG4gICAgY29uc3QgbGlzdHMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGNvbnRhaW5lckVsLCAnTGlzdHMnKTtcbiAgICBzb3VyY2VkKFxuICAgICAgbmV3IFNldHRpbmcobGlzdHMpLnNldE5hbWUoJ1B1bGwgcmVxdWVzdHMgdG8gc2hvdycpLmFkZERyb3Bkb3duKChkKSA9PlxuICAgICAgICBkXG4gICAgICAgICAgLmFkZE9wdGlvbnMoeyBvcGVuOiAnT3BlbicsIGNsb3NlZDogJ0Nsb3NlZCcsIG1lcmdlZDogJ01lcmdlZCcsIGFsbDogJ0FsbCcgfSlcbiAgICAgICAgICAuc2V0VmFsdWUocy5wclN0YXRlKVxuICAgICAgICAgIC5vbkNoYW5nZShhc3luYyAodikgPT4gcC5zZXRWYWx1ZSgncHJTdGF0ZScsIHYgYXMgUHJTdGF0ZSkpLFxuICAgICAgKSxcbiAgICAgICdwclN0YXRlJyxcbiAgICAgICcnLFxuICAgICk7XG4gICAgc291cmNlZChcbiAgICAgIG5ldyBTZXR0aW5nKGxpc3RzKS5zZXROYW1lKCdQdWxsIHJlcXVlc3QgbGltaXQnKS5hZGRUZXh0KCh0KSA9PlxuICAgICAgICB0LnNldFZhbHVlKFN0cmluZyhzLnByTGltaXQpKS5vbkNoYW5nZShhc3luYyAodikgPT4gcC5zZXRWYWx1ZSgncHJMaW1pdCcsIGNsYW1wKHYsIHMucHJMaW1pdCkpKSxcbiAgICAgICksXG4gICAgICAncHJMaW1pdCcsXG4gICAgICAnMSB0byAxMDAuJyxcbiAgICApO1xuICAgIHNvdXJjZWQoXG4gICAgICBuZXcgU2V0dGluZyhsaXN0cykuc2V0TmFtZSgnQ29tbWl0IGxpbWl0JykuYWRkVGV4dCgodCkgPT5cbiAgICAgICAgdC5zZXRWYWx1ZShTdHJpbmcocy5jb21taXRMaW1pdCkpLm9uQ2hhbmdlKGFzeW5jICh2KSA9PiBwLnNldFZhbHVlKCdjb21taXRMaW1pdCcsIGNsYW1wKHYsIHMuY29tbWl0TGltaXQpKSksXG4gICAgICApLFxuICAgICAgJ2NvbW1pdExpbWl0JyxcbiAgICAgICcxIHRvIDEwMC4nLFxuICAgICk7XG5cbiAgICBjb25zdCBzdGF0dXMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGNvbnRhaW5lckVsLCAnU3RhdHVzIGJhcicpO1xuICAgIG5ldyBTZXR0aW5nKHN0YXR1cykuc2V0TmFtZSgnU2hvdyB0aGUgYnJhbmNoIGFuZCBpdHMgcHVsbCByZXF1ZXN0JykuYWRkVG9nZ2xlKCh0KSA9PlxuICAgICAgdC5zZXRWYWx1ZShzLnNob3dTdGF0dXNCYXIpLm9uQ2hhbmdlKGFzeW5jIChvbikgPT4ge1xuICAgICAgICBzLnNob3dTdGF0dXNCYXIgPSBvbjtcbiAgICAgICAgYXdhaXQgcC5zYXZlKCk7XG4gICAgICAgIHAuYXBwbHlTdGF0dXNCYXIoKTtcbiAgICAgIH0pLFxuICAgICk7XG4gIH1cbn1cblxuZnVuY3Rpb24gY2xhbXAodmFsdWU6IHN0cmluZywgZmFsbGJhY2s6IG51bWJlcik6IG51bWJlciB7XG4gIGNvbnN0IG4gPSBOdW1iZXIucGFyc2VJbnQodmFsdWUsIDEwKTtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZShuKSA/IE1hdGgubWluKDEwMCwgTWF0aC5tYXgoMSwgbikpIDogZmFsbGJhY2s7XG59XG5cbiIsICIvLyBUaGUgYGdpdGh1Yi13aWRnZXRgIHZpZXc6IGEgc21hbGwgY2FyZCBmb3IgdGhlIHJpZ2h0IHNpZGUgcGFuZWwuIEl0IGRyYXdzIHRoZSBsYXJnZXN0IHNpemUgdGhhdCBmaXRzIGl0cyBoZWlnaHQuXG5pbXBvcnQgeyBJdGVtVmlldywgdHlwZSBWaWV3U3RhdGVSZXN1bHQsIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgR2l0aHViUGx1Z2luIGZyb20gJy4uL21haW4nO1xuaW1wb3J0IHsgb3BlbkdpdGh1YiB9IGZyb20gJy4uL25hdic7XG5pbXBvcnQgeyBzdG9yZSB9IGZyb20gJy4uL3N0b3JlJztcbmltcG9ydCB7IGRyYXdXaWRnZXQsIHR5cGUgV2lkZ2V0VGFiIH0gZnJvbSAnLi9kcmF3JztcbmltcG9ydCB7IGxvYWRXaWRnZXQgfSBmcm9tICcuL2xvYWQnO1xuaW1wb3J0IHsgcGlja1NpemUsIHR5cGUgV2lkZ2V0U2l6ZSB9IGZyb20gJy4vc2l6ZSc7XG5cbmV4cG9ydCBjb25zdCBWSUVXX1dJREdFVCA9ICdnaXRodWItd2lkZ2V0JztcblxuZXhwb3J0IGNsYXNzIEdpdGh1YldpZGdldFZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHByaXZhdGUgdGFiOiBXaWRnZXRUYWIgPSAncHVsbHMnO1xuICBwcml2YXRlIHNpemU6IFdpZGdldFNpemUgPSAnc21hbGwnO1xuICBwcml2YXRlIHNlcSA9IDA7XG4gIHByaXZhdGUgZXJyb3IgPSAnJztcbiAgcHJpdmF0ZSBvYnNlcnZlcjogUmVzaXplT2JzZXJ2ZXIgfCBudWxsID0gbnVsbDtcblxuICBjb25zdHJ1Y3RvcihsZWFmOiBXb3Jrc3BhY2VMZWFmLCBwcml2YXRlIHBsdWdpbjogR2l0aHViUGx1Z2luKSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcgeyByZXR1cm4gVklFV19XSURHRVQ7IH1cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHsgcmV0dXJuICdHaXRIdWInOyB9XG4gIGdldEljb24oKTogc3RyaW5nIHsgcmV0dXJuICdnaXQtcHVsbC1yZXF1ZXN0JzsgfVxuXG4gIGdldFN0YXRlKCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgICByZXR1cm4geyB0YWI6IHRoaXMudGFiIH07XG4gIH1cblxuICAvKiogVGhlIHRhYiBpcyBzYXZlZCB3aXRoIHRoZSBsYXlvdXQgYnV0IGlzIG5vdCBhIHNjcmVlbjogaXQgbmV2ZXIgYWRkcyBhIEJhY2sgc3RlcC4gKi9cbiAgYXN5bmMgc2V0U3RhdGUoc3RhdGU6IHVua25vd24sIHJlc3VsdDogVmlld1N0YXRlUmVzdWx0KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgdCA9IChzdGF0ZSBhcyB7IHRhYj86IHVua25vd24gfSB8IG51bGwpPy50YWI7XG4gICAgdGhpcy50YWIgPSB0ID09PSAnY29tbWl0cycgPyAnY29tbWl0cycgOiAncHVsbHMnO1xuICAgIGF3YWl0IHN1cGVyLnNldFN0YXRlKHN0YXRlLCByZXN1bHQpO1xuICAgIHZvaWQgdGhpcy5yZW5kZXIoKTtcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5hZGRDbGFzcygnZ2l0aHViLXdpZGdldC1wYW5lJyk7XG4gICAgdGhpcy5vYnNlcnZlciA9IG5ldyBSZXNpemVPYnNlcnZlcigoKSA9PiB7XG4gICAgICBjb25zdCBzaXplID0gcGlja1NpemUodGhpcy5jb250ZW50RWwuY2xpZW50SGVpZ2h0KTtcbiAgICAgIGlmIChzaXplICE9PSB0aGlzLnNpemUpIHZvaWQgdGhpcy5yZW5kZXIoKTtcbiAgICB9KTtcbiAgICB0aGlzLm9ic2VydmVyLm9ic2VydmUodGhpcy5jb250ZW50RWwpO1xuICAgIHRoaXMucmVnaXN0ZXIoc3RvcmUuc3Vic2NyaWJlKCgpID0+IHZvaWQgdGhpcy5yZW5kZXIoKSkpO1xuICAgIGF3YWl0IHRoaXMucmVuZGVyKCk7XG4gIH1cblxuICBvbkNsb3NlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMub2JzZXJ2ZXI/LmRpc2Nvbm5lY3QoKTtcbiAgICByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKCk7XG4gIH1cblxuICBhc3luYyByZW5kZXIoZm9yY2UgPSBmYWxzZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHNlcSA9ICsrdGhpcy5zZXE7XG4gICAgdGhpcy5zaXplID0gcGlja1NpemUodGhpcy5jb250ZW50RWwuY2xpZW50SGVpZ2h0KTtcbiAgICBjb25zdCB7IHNldHRpbmdzIH0gPSB0aGlzLnBsdWdpbjtcbiAgICBjb25zdCBzaXplID0gdGhpcy5zaXplO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgbG9hZFdpZGdldCh0aGlzLmFwcCwgc2V0dGluZ3MsIHNpemUsIHNldHRpbmdzLnByU3RhdGUsIHRoaXMudGFiLCBmb3JjZSk7XG4gICAgICBpZiAoc2VxICE9PSB0aGlzLnNlcSkgcmV0dXJuO1xuICAgICAgdGhpcy5lcnJvciA9ICcnO1xuICAgICAgdGhpcy5jb250ZW50RWwuZW1wdHkoKTtcbiAgICAgIGRyYXdXaWRnZXQodGhpcy5jb250ZW50RWwsIGRhdGEsIHtcbiAgICAgICAgc2l6ZSxcbiAgICAgICAgdGFiOiB0aGlzLnRhYixcbiAgICAgICAgc3RhdGU6IHNldHRpbmdzLnByU3RhdGUsXG4gICAgICAgIG9wZW46IChzKSA9PiB2b2lkIG9wZW5HaXRodWIodGhpcy5hcHAsIHMpLFxuICAgICAgICBzZXRUYWI6ICh0YWIpID0+IHtcbiAgICAgICAgICB0aGlzLnRhYiA9IHRhYjtcbiAgICAgICAgICB2b2lkIHRoaXMucmVuZGVyKCk7XG4gICAgICAgIH0sXG4gICAgICB9KTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBpZiAoc2VxICE9PSB0aGlzLnNlcSkgcmV0dXJuO1xuICAgICAgdGhpcy5lcnJvciA9IChlIGFzIEVycm9yKS5tZXNzYWdlO1xuICAgICAgdGhpcy5jb250ZW50RWwuZW1wdHkoKTtcbiAgICAgIHVpLmVycm9yU3RhdGUodGhpcy5jb250ZW50RWwsIHRoaXMuZXJyb3IsICgpID0+IHZvaWQgdGhpcy5yZW5kZXIodHJ1ZSksIHsgdmFyaWFudDogJ3BhbmUnIH0pO1xuICAgIH1cbiAgfVxufVxuIiwgIi8vIERyYXdzIHRoZSB0aHJlZSB3aWRnZXQgc2l6ZXMgZnJvbSBsb2FkZWQgZGF0YS4gUHVyZSBkcmF3aW5nOiB0aGUgY2FsbGVyIGxvYWRzLCBwaWNrcyB0aGUgc2l6ZSBhbmQgaGFuZGxlcyBvcGVuaW5nLlxuaW1wb3J0IHsgc2V0VG9vbHRpcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgYWdvLCBwclRvbmUgfSBmcm9tICcuLi9jb250ZXh0JztcbmltcG9ydCB0eXBlIHsgR2l0aHViU3RhdGUgfSBmcm9tICcuLi9uYXYnO1xuaW1wb3J0IHR5cGUgeyBDb21taXRTdW1tYXJ5LCBQdWxsU3VtbWFyeSB9IGZyb20gJy4uL3BhcnNlJztcbmltcG9ydCB0eXBlIHsgV2lkZ2V0U2l6ZSB9IGZyb20gJy4vc2l6ZSc7XG5cbmV4cG9ydCB0eXBlIFdpZGdldFRhYiA9ICdwdWxscycgfCAnY29tbWl0cyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgV2lkZ2V0RGF0YSB7XG4gIGJyYW5jaDogc3RyaW5nO1xuICAvKiogVGhlIHB1bGwgcmVxdWVzdCBvZiB0aGlzIGJyYW5jaCwgaWYgYW55LiAqL1xuICBwdWxsOiBQdWxsU3VtbWFyeSB8IG51bGw7XG4gIC8qKiBFdmVyeSBvcGVuIHB1bGwgcmVxdWVzdCAodGhlIGNvdW50KS4gKi9cbiAgb3BlbkNvdW50OiBudW1iZXI7XG4gIC8qKiBUaGUgbGlzdCB0aGUgd2lkZ2V0IHNob3dzLCBieSB0aGUgYHN0YXRlYCBvcHRpb24uICovXG4gIHB1bGxzOiBQdWxsU3VtbWFyeVtdO1xuICAvKiogT25seSBsb2FkZWQgZm9yIHRoZSBsYXJnZSBzaXplLiAqL1xuICBjb21taXRzOiBDb21taXRTdW1tYXJ5W107XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgV2lkZ2V0RW52IHtcbiAgc2l6ZTogV2lkZ2V0U2l6ZTtcbiAgdGFiOiBXaWRnZXRUYWI7XG4gIC8qKiBUaGUgcHVsbCByZXF1ZXN0IGZpbHRlciBpbiB1c2UsIG5hbWVkIGluIGVtcHR5IHN0YXRlcy4gKi9cbiAgc3RhdGU6IHN0cmluZztcbiAgb3BlbihzdGF0ZTogR2l0aHViU3RhdGUpOiB2b2lkO1xuICBzZXRUYWIodGFiOiBXaWRnZXRUYWIpOiB2b2lkO1xufVxuXG4vKiogTWFrZXMgYW4gZWxlbWVudCBhY3QgYXMgYSBidXR0b246IGNsaWNrLCBFbnRlciBhbmQgU3BhY2UgY2FsbCBgZm5gLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGFjdGl2YXRlKGVsOiBIVE1MRWxlbWVudCwgbGFiZWw6IHN0cmluZywgZm46ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgZWwuc2V0QXR0cigncm9sZScsICdidXR0b24nKTtcbiAgZWwuc2V0QXR0cigndGFiaW5kZXgnLCAnMCcpO1xuICBlbC5zZXRBdHRyKCdhcmlhLWxhYmVsJywgbGFiZWwpO1xuICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICBmbigpO1xuICB9KTtcbiAgZWwuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgaWYgKGUudGFyZ2V0ICE9PSBlbCB8fCAoZS5rZXkgIT09ICdFbnRlcicgJiYgZS5rZXkgIT09ICcgJykpIHJldHVybjtcbiAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICBmbigpO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcHVsbFN0YXR1cyhlbDogSFRNTEVsZW1lbnQsIHByOiBQdWxsU3VtbWFyeSB8IG51bGwpOiB2b2lkIHtcbiAgaWYgKCFwcikgcmV0dXJuIHZvaWQgZWwuY3JlYXRlU3Bhbih7IGNsczogJ2dpdGh1Yi13aWRnZXQtbXV0ZWQnLCB0ZXh0OiAnTm8gcHVsbCByZXF1ZXN0IGZvciB0aGlzIGJyYW5jaC4nIH0pO1xuICB1aS5zdGF0dXNUZXh0KGVsLCBwci5pc0RyYWZ0ID8gJ2RyYWZ0JyA6IHByLnN0YXRlLnRvTG93ZXJDYXNlKCksIHByLmlzRHJhZnQgPyAnZGVmYXVsdCcgOiBwclRvbmUocHIuc3RhdGUpKTtcbiAgY29uc3QgdCA9IGVsLmNyZWF0ZVNwYW4oeyBjbHM6ICdnaXRodWItd2lkZ2V0LXN0cm9uZycsIHRleHQ6IGBQUiAjJHtwci5udW1iZXJ9YCB9KTtcbiAgc2V0VG9vbHRpcCh0LCBwci50aXRsZSk7XG59XG5cbmZ1bmN0aW9uIHN1bW1hcnkoYm9keTogSFRNTEVsZW1lbnQsIGQ6IFdpZGdldERhdGEpOiB2b2lkIHtcbiAgY29uc3Qgc3RhdHVzID0gYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItd2lkZ2V0LXN0YXR1cycgfSk7XG4gIHB1bGxTdGF0dXMoc3RhdHVzLCBkLnB1bGwpO1xuICBib2R5LmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi13aWRnZXQtbXV0ZWQnLCB0ZXh0OiBgJHtkLm9wZW5Db3VudH0gb3BlbiBwdWxsIHJlcXVlc3Qke2Qub3BlbkNvdW50ID09PSAxID8gJycgOiAncyd9YCB9KTtcbn1cblxuZnVuY3Rpb24gcHVsbFJvd3MocGFyZW50OiBIVE1MRWxlbWVudCwgcHVsbHM6IFB1bGxTdW1tYXJ5W10sIGVudjogV2lkZ2V0RW52LCBtYXg6IG51bWJlcik6IHZvaWQge1xuICBpZiAoIXB1bGxzLmxlbmd0aCkgcmV0dXJuIHZvaWQgdWkuZW1wdHlTdGF0ZShwYXJlbnQsIGBObyBwdWxsIHJlcXVlc3RzICgke2Vudi5zdGF0ZX0pLmAsIHsgdmFyaWFudDogJ3BhbmUnIH0pO1xuICBmb3IgKGNvbnN0IHByIG9mIHB1bGxzLnNsaWNlKDAsIG1heCkpIHtcbiAgICBjb25zdCByb3cgPSB1aS5saXN0Um93KHBhcmVudCwgeyB0aXRsZTogYCMke3ByLm51bWJlcn0gJHtwci50aXRsZX1gLCBtZXRhOiBhZ28ocHIudXBkYXRlZEF0KSB9KTtcbiAgICBzZXRUb29sdGlwKHJvdywgcHIudGl0bGUpO1xuICAgIGFjdGl2YXRlKHJvdywgYE9wZW4gcHVsbCByZXF1ZXN0ICMke3ByLm51bWJlcn1gLCAoKSA9PiBlbnYub3Blbih7IHNjcmVlbjogJ3B1bGwnLCBudW1iZXI6IHByLm51bWJlciB9KSk7XG4gIH1cbn1cblxuZnVuY3Rpb24gY29tbWl0Um93cyhwYXJlbnQ6IEhUTUxFbGVtZW50LCBjb21taXRzOiBDb21taXRTdW1tYXJ5W10sIGVudjogV2lkZ2V0RW52KTogdm9pZCB7XG4gIGlmICghY29tbWl0cy5sZW5ndGgpIHJldHVybiB2b2lkIHVpLmVtcHR5U3RhdGUocGFyZW50LCAnTm8gY29tbWl0cy4nLCB7IHZhcmlhbnQ6ICdwYW5lJyB9KTtcbiAgZm9yIChjb25zdCBjIG9mIGNvbW1pdHMpIHtcbiAgICBjb25zdCByb3cgPSB1aS5saXN0Um93KHBhcmVudCwgeyB0aXRsZTogYy5zdWJqZWN0LCBtZXRhOiBhZ28oYy5kYXRlKSwgY2hpcHM6IFtjLnNob3J0XSB9KTtcbiAgICBzZXRUb29sdGlwKHJvdywgYy5zdWJqZWN0KTtcbiAgICBhY3RpdmF0ZShyb3csIGBPcGVuIGNvbW1pdCAke2Muc2hvcnR9YCwgKCkgPT4gZW52Lm9wZW4oeyBzY3JlZW46ICdjb21taXQnLCBzaGE6IGMuc2hhIH0pKTtcbiAgfVxufVxuXG4vKiogRHJhd3MgdGhlIHdpZGdldCBjYXJkIGZvciBgZW52LnNpemVgIGludG8gYHBhcmVudGAuIFJldHVybnMgdGhlIGNhcmQncyBlbGVtZW50LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRyYXdXaWRnZXQocGFyZW50OiBIVE1MRWxlbWVudCwgZDogV2lkZ2V0RGF0YSwgZW52OiBXaWRnZXRFbnYpOiBIVE1MRWxlbWVudCB7XG4gIGNvbnN0IGxhcmdlID0gZW52LnNpemUgPT09ICdsYXJnZSc7XG4gIGNvbnN0IGNhcmQgPSB1aS5jYXJkKHBhcmVudCwgeyB0aXRsZTogbGFyZ2UgPyAnR2l0SHViJyA6IGQuYnJhbmNoIH0pO1xuICBjb25zdCBlbCA9IGNhcmQuZWw7XG4gIGVsLmFkZENsYXNzKCdnaXRodWItd2lkZ2V0JywgYGlzLSR7ZW52LnNpemV9YCk7XG4gIGlmICghbGFyZ2UpIHNldFRvb2x0aXAoY2FyZC50aXRsZUVsID8/IGVsLCBkLmJyYW5jaCk7XG4gIGNvbnN0IGxpc3Q6IEdpdGh1YlN0YXRlID0geyBzY3JlZW46IGxhcmdlICYmIGVudi50YWIgPT09ICdjb21taXRzJyA/ICdjb21taXRzJyA6ICdwdWxscycgfTtcbiAgYWN0aXZhdGUoZWwsIGxhcmdlID8gJ09wZW4gdGhlIEdpdEh1YiB2aWV3JyA6IGBPcGVuIHRoZSBHaXRIdWIgdmlldyBmb3IgJHtkLmJyYW5jaH1gLCAoKSA9PiBlbnYub3BlbihsaXN0KSk7XG4gIGNvbnN0IGJvZHkgPSBjYXJkLmJvZHk7XG4gIGlmIChlbnYuc2l6ZSA9PT0gJ3NtYWxsJykgcmV0dXJuIHN1bW1hcnkoYm9keSwgZCksIGVsO1xuICBpZiAoZW52LnNpemUgPT09ICdtZWRpdW0nKSB7XG4gICAgc3VtbWFyeShib2R5LCBkKTtcbiAgICBwdWxsUm93cyhib2R5LmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi13aWRnZXQtcm93cycgfSksIGQucHVsbHMsIGVudiwgMik7XG4gICAgcmV0dXJuIGVsO1xuICB9XG4gIGNvbnN0IHRhYnMgPSB1aS50YWJzPFdpZGdldFRhYj4oYm9keSwge1xuICAgIHRhYnM6IFtcbiAgICAgIHsgaWQ6ICdwdWxscycsIHRleHQ6ICdQUnMnLCBiYWRnZTogZC5vcGVuQ291bnQgfSxcbiAgICAgIHsgaWQ6ICdjb21taXRzJywgdGV4dDogJ0NvbW1pdHMnIH0sXG4gICAgXSxcbiAgICB2YWx1ZTogZW52LnRhYixcbiAgICBvblNlbGVjdDogKGlkKSA9PiBlbnYuc2V0VGFiKGlkKSxcbiAgfSk7XG4gIC8vIEEgdGFiIHByZXNzIG11c3Qgbm90IGNvdW50IGFzIGEgY2xpY2sgb24gdGhlIGNhcmQuXG4gIHRhYnMuZWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4gZS5zdG9wUHJvcGFnYXRpb24oKSk7XG4gIHRhYnMuZWwuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiBlLnN0b3BQcm9wYWdhdGlvbigpKTtcbiAgY29uc3Qgcm93cyA9IGJvZHkuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLXdpZGdldC1yb3dzIGlzLXNjcm9sbCcgfSk7XG4gIGlmIChlbnYudGFiID09PSAnY29tbWl0cycpIGNvbW1pdFJvd3Mocm93cywgZC5jb21taXRzLCBlbnYpO1xuICBlbHNlIHB1bGxSb3dzKHJvd3MsIGQucHVsbHMsIGVudiwgMTAwKTtcbiAgcmV0dXJuIGVsO1xufVxuIiwgIi8vIExvYWRzIHdoYXQgdGhlIHdpZGdldCBzaG93cyBmcm9tIHRoZSBzaGFyZWQgc3RvcmUsIHNvIGFueSBudW1iZXIgb2Ygd2lkZ2V0cyBydW4gYGdoYCBvbmNlLlxuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBnaENvbnRleHQgfSBmcm9tICcuLi9jb250ZXh0JztcbmltcG9ydCB0eXBlIHsgUHJTdGF0ZSB9IGZyb20gJy4uL3BhcnNlJztcbmltcG9ydCB0eXBlIHsgU2V0dGluZ3MgfSBmcm9tICcuLi9zZXR0aW5ncyc7XG5pbXBvcnQgeyBzdG9yZSB9IGZyb20gJy4uL3N0b3JlJztcbmltcG9ydCB0eXBlIHsgV2lkZ2V0RGF0YSwgV2lkZ2V0VGFiIH0gZnJvbSAnLi9kcmF3JztcbmltcG9ydCB0eXBlIHsgV2lkZ2V0U2l6ZSB9IGZyb20gJy4vc2l6ZSc7XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkV2lkZ2V0KGFwcDogQXBwLCBzOiBTZXR0aW5ncywgc2l6ZTogV2lkZ2V0U2l6ZSwgc3RhdGU6IFByU3RhdGUsIHRhYjogV2lkZ2V0VGFiLCBmb3JjZSA9IGZhbHNlKTogUHJvbWlzZTxXaWRnZXREYXRhPiB7XG4gIGNvbnN0IGN0eCA9IGdoQ29udGV4dChhcHAsIHMpO1xuICBjb25zdCBvID0geyBmb3JjZSB9O1xuICBjb25zdCBicmFuY2ggPSBhd2FpdCBzdG9yZS5jdXJyZW50QnJhbmNoKGN0eCwgbyk7XG4gIGNvbnN0IFtwdWxsLCBvcGVuLCBwdWxscywgY29tbWl0c10gPSBhd2FpdCBQcm9taXNlLmFsbChbXG4gICAgc3RvcmUuY3VycmVudFB1bGwoY3R4LCBvKS5jYXRjaCgoKSA9PiBudWxsKSxcbiAgICBzdG9yZS5nZXRQdWxscyhjdHgsICdvcGVuJywgcy5wckxpbWl0LCBvKSxcbiAgICBzaXplID09PSAnc21hbGwnIHx8IHN0YXRlID09PSAnb3BlbicgPyBQcm9taXNlLnJlc29sdmUobnVsbCkgOiBzdG9yZS5nZXRQdWxscyhjdHgsIHN0YXRlLCBzLnByTGltaXQsIG8pLFxuICAgIHNpemUgPT09ICdsYXJnZScgJiYgdGFiID09PSAnY29tbWl0cycgPyBzdG9yZS5nZXRDb21taXRzKGN0eCwgcy5jb21taXRMaW1pdCwgbykgOiBQcm9taXNlLnJlc29sdmUoW10pLFxuICBdKTtcbiAgcmV0dXJuIHsgYnJhbmNoLCBwdWxsLCBvcGVuQ291bnQ6IG9wZW4ubGVuZ3RoLCBwdWxsczogcHVsbHMgPz8gb3BlbiwgY29tbWl0cyB9O1xufVxuIiwgIi8vIFB1cmUgaGVscGVycyBvZiB0aGUgd2lkZ2V0OiB3aGljaCBzaXplIGZpdHMsIGFuZCB3aGF0IGEgY29kZSBibG9jaydzIGJvZHkgYXNrcyBmb3IuIE5vIE9ic2lkaWFuIGltcG9ydHMgKHRlc3RzIHJ1biB1bmRlciBOb2RlKS5cbmltcG9ydCB0eXBlIHsgUHJTdGF0ZSB9IGZyb20gJy4uL3BhcnNlJztcblxuZXhwb3J0IHR5cGUgV2lkZ2V0U2l6ZSA9ICdzbWFsbCcgfCAnbWVkaXVtJyB8ICdsYXJnZSc7XG5leHBvcnQgY29uc3QgU0laRVM6IFdpZGdldFNpemVbXSA9IFsnc21hbGwnLCAnbWVkaXVtJywgJ2xhcmdlJ107XG5cbi8qKiBSb29tIGVhY2ggc2l6ZSBuZWVkcywgaW4gcHggb2YgcGFuZSBoZWlnaHQuIFNtYWxsIGlzIGFib3V0IDE2MCwgbWVkaXVtIGFib3V0IDI4MCwgbGFyZ2UgZmlsbHMgdGhlIHBhbmVsLiAqL1xuZXhwb3J0IGNvbnN0IE1FRElVTV9NSU4gPSAyODA7XG5leHBvcnQgY29uc3QgTEFSR0VfTUlOID0gNDIwO1xuXG4vKiogVGhlIGxhcmdlc3Qgc2l6ZSB0aGF0IGZpdHMgYSBwYW5lIG9mIHRoaXMgaGVpZ2h0LiBBbiB1bm1lYXN1cmVkIHBhbmUgKDApIGdldHMgc21hbGwuICovXG5leHBvcnQgZnVuY3Rpb24gcGlja1NpemUoaGVpZ2h0OiBudW1iZXIpOiBXaWRnZXRTaXplIHtcbiAgaWYgKGhlaWdodCA+PSBMQVJHRV9NSU4pIHJldHVybiAnbGFyZ2UnO1xuICBpZiAoaGVpZ2h0ID49IE1FRElVTV9NSU4pIHJldHVybiAnbWVkaXVtJztcbiAgcmV0dXJuICdzbWFsbCc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQmxvY2tPcHRpb25zIHtcbiAgc2l6ZTogV2lkZ2V0U2l6ZTtcbiAgc3RhdGU6IFByU3RhdGU7XG4gIC8qKiBPbmUgbWVzc2FnZSBwZXIgYmFkIGxpbmU7IHRoZSBibG9jayBzaG93cyB0aGVtIGluIGEgY2FsbG91dC4gKi9cbiAgZXJyb3JzOiBzdHJpbmdbXTtcbn1cblxuY29uc3QgU1RBVEVTOiBQclN0YXRlW10gPSBbJ29wZW4nLCAnY2xvc2VkJywgJ21lcmdlZCcsICdhbGwnXTtcblxuLyoqIFJlYWRzIHRoZSBsaW5lcyBvZiBhIGBnaXRodWItd2lkZ2V0YCBibG9jayBib2R5OiBgc2l6ZTogc21hbGx8bWVkaXVtfGxhcmdlYCwgYHN0YXRlOiBvcGVufGNsb3NlZHxtZXJnZWR8YWxsYC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUJsb2NrKHNvdXJjZTogc3RyaW5nLCBmYWxsYmFja1N0YXRlOiBQclN0YXRlID0gJ29wZW4nKTogQmxvY2tPcHRpb25zIHtcbiAgY29uc3Qgb3V0OiBCbG9ja09wdGlvbnMgPSB7IHNpemU6ICdtZWRpdW0nLCBzdGF0ZTogZmFsbGJhY2tTdGF0ZSwgZXJyb3JzOiBbXSB9O1xuICBmb3IgKGNvbnN0IHJhdyBvZiBzb3VyY2Uuc3BsaXQoL1xccj9cXG4vKSkge1xuICAgIGNvbnN0IGxpbmUgPSByYXcudHJpbSgpO1xuICAgIGlmICghbGluZSB8fCBsaW5lLnN0YXJ0c1dpdGgoJyMnKSkgY29udGludWU7XG4gICAgY29uc3QgbSA9IC9eKFtBLVphLXpdKylcXHMqOlxccyooLiopJC8uZXhlYyhsaW5lKTtcbiAgICBpZiAoIW0pIHtcbiAgICAgIG91dC5lcnJvcnMucHVzaChgTm90IGEgXCJuYW1lOiB2YWx1ZVwiIGxpbmU6ICR7bGluZX1gKTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBjb25zdCBrZXkgPSBtWzFdLnRvTG93ZXJDYXNlKCk7XG4gICAgY29uc3QgdmFsdWUgPSBtWzJdLnRyaW0oKS50b0xvd2VyQ2FzZSgpO1xuICAgIGlmIChrZXkgPT09ICdzaXplJykge1xuICAgICAgaWYgKFNJWkVTLmluY2x1ZGVzKHZhbHVlIGFzIFdpZGdldFNpemUpKSBvdXQuc2l6ZSA9IHZhbHVlIGFzIFdpZGdldFNpemU7XG4gICAgICBlbHNlIG91dC5lcnJvcnMucHVzaChgc2l6ZSBtdXN0IGJlIHNtYWxsLCBtZWRpdW0gb3IgbGFyZ2UsIG5vdCBcIiR7bVsyXS50cmltKCl9XCIuYCk7XG4gICAgfSBlbHNlIGlmIChrZXkgPT09ICdzdGF0ZScpIHtcbiAgICAgIGlmIChTVEFURVMuaW5jbHVkZXModmFsdWUgYXMgUHJTdGF0ZSkpIG91dC5zdGF0ZSA9IHZhbHVlIGFzIFByU3RhdGU7XG4gICAgICBlbHNlIG91dC5lcnJvcnMucHVzaChgc3RhdGUgbXVzdCBiZSBvcGVuLCBjbG9zZWQsIG1lcmdlZCBvciBhbGwsIG5vdCBcIiR7bVsyXS50cmltKCl9XCIuYCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIG91dC5lcnJvcnMucHVzaChgVW5rbm93biBvcHRpb24gXCIke21bMV19XCIuIFVzZSBzaXplIG9yIHN0YXRlLmApO1xuICAgIH1cbiAgfVxuICByZXR1cm4gb3V0O1xufVxuIiwgIi8vIFRoZSBgZ2l0aHViLXdpZGdldGAgY29kZSBibG9jazogc2l6ZSBhbmQgb3B0aW9ucyBhcmUgbGluZXMgaW4gdGhlIGJsb2NrIGJvZHkuXG5pbXBvcnQgeyBNYXJrZG93blJlbmRlckNoaWxkLCB0eXBlIE1hcmtkb3duUG9zdFByb2Nlc3NvckNvbnRleHQgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIEdpdGh1YlBsdWdpbiBmcm9tICcuLi9tYWluJztcbmltcG9ydCB7IG9wZW5HaXRodWIgfSBmcm9tICcuLi9uYXYnO1xuaW1wb3J0IHsgc3RvcmUgfSBmcm9tICcuLi9zdG9yZSc7XG5pbXBvcnQgeyBkcmF3V2lkZ2V0LCB0eXBlIFdpZGdldFRhYiB9IGZyb20gJy4vZHJhdyc7XG5pbXBvcnQgeyBsb2FkV2lkZ2V0IH0gZnJvbSAnLi9sb2FkJztcbmltcG9ydCB7IHBhcnNlQmxvY2sgfSBmcm9tICcuL3NpemUnO1xuXG5leHBvcnQgZnVuY3Rpb24gcmVuZGVyQmxvY2socGx1Z2luOiBHaXRodWJQbHVnaW4sIHNvdXJjZTogc3RyaW5nLCBlbDogSFRNTEVsZW1lbnQsIGN0eDogTWFya2Rvd25Qb3N0UHJvY2Vzc29yQ29udGV4dCk6IHZvaWQge1xuICBjb25zdCBvcHRzID0gcGFyc2VCbG9jayhzb3VyY2UsIHBsdWdpbi5zZXR0aW5ncy5wclN0YXRlKTtcbiAgZWwuYWRkQ2xhc3MoJ2dpdGh1Yi13aWRnZXQtYmxvY2snKTtcbiAgaWYgKG9wdHMuZXJyb3JzLmxlbmd0aCkge1xuICAgIGZvciAoY29uc3QgdGV4dCBvZiBvcHRzLmVycm9ycykgdWkuY2FsbG91dChlbCwgeyB0b25lOiAnd2FybmluZycsIHRleHQgfSk7XG4gICAgcmV0dXJuO1xuICB9XG4gIGxldCB0YWI6IFdpZGdldFRhYiA9ICdwdWxscyc7XG4gIGxldCBzZXEgPSAwO1xuICBjb25zdCBob3N0ID0gZWwuY3JlYXRlRGl2KCk7XG4gIGNvbnN0IGRyYXcgPSBhc3luYyAoZm9yY2UgPSBmYWxzZSk6IFByb21pc2U8dm9pZD4gPT4ge1xuICAgIGNvbnN0IG15ID0gKytzZXE7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBsb2FkV2lkZ2V0KHBsdWdpbi5hcHAsIHBsdWdpbi5zZXR0aW5ncywgb3B0cy5zaXplLCBvcHRzLnN0YXRlLCB0YWIsIGZvcmNlKTtcbiAgICAgIGlmIChteSAhPT0gc2VxKSByZXR1cm47XG4gICAgICBob3N0LmVtcHR5KCk7XG4gICAgICBkcmF3V2lkZ2V0KGhvc3QsIGRhdGEsIHtcbiAgICAgICAgc2l6ZTogb3B0cy5zaXplLFxuICAgICAgICB0YWIsXG4gICAgICAgIHN0YXRlOiBvcHRzLnN0YXRlLFxuICAgICAgICBvcGVuOiAocykgPT4gdm9pZCBvcGVuR2l0aHViKHBsdWdpbi5hcHAsIHMpLFxuICAgICAgICBzZXRUYWI6ICh0KSA9PiB7XG4gICAgICAgICAgdGFiID0gdDtcbiAgICAgICAgICB2b2lkIGRyYXcoKTtcbiAgICAgICAgfSxcbiAgICAgIH0pO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGlmIChteSAhPT0gc2VxKSByZXR1cm47XG4gICAgICBob3N0LmVtcHR5KCk7XG4gICAgICB1aS5lcnJvclN0YXRlKGhvc3QsIChlIGFzIEVycm9yKS5tZXNzYWdlLCAoKSA9PiB2b2lkIGRyYXcodHJ1ZSksIHsgdmFyaWFudDogJ3BhbmUnIH0pO1xuICAgIH1cbiAgfTtcbiAgdm9pZCBkcmF3KCk7XG4gIC8vIFN0b3BzIGxpc3RlbmluZyB3aGVuIHRoZSBub3RlIHJlZHJhd3Mgb3IgY2xvc2VzLlxuICBjb25zdCBjaGlsZCA9IG5ldyBNYXJrZG93blJlbmRlckNoaWxkKGVsKTtcbiAgY2hpbGQucmVnaXN0ZXIoc3RvcmUuc3Vic2NyaWJlKCgpID0+IHZvaWQgZHJhdygpKSk7XG4gIGN0eC5hZGRDaGlsZChjaGlsZCk7XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQ0EsSUFBQUEsbUJBQTJDO0FBQzNDLElBQUFDLG9CQUFtQjs7O0FDY1osSUFBTSxtQkFBNkI7QUFBQSxFQUN4QyxVQUFVO0FBQUEsRUFDVixjQUFjO0FBQUEsRUFDZCxNQUFNO0FBQUEsRUFDTixTQUFTO0FBQUEsRUFDVCxTQUFTO0FBQUEsRUFDVCxhQUFhO0FBQUEsRUFDYixlQUFlO0FBQ2pCO0FBRUEsSUFBTSxZQUF1QixDQUFDLFFBQVEsVUFBVSxVQUFVLEtBQUs7QUFFL0QsU0FBUyxNQUFNLE9BQWdCLFVBQTBCO0FBQ3ZELFFBQU0sSUFBSSxPQUFPLFVBQVUsV0FBVyxRQUFRLE9BQU8sU0FBUyxPQUFPLEtBQUssR0FBRyxFQUFFO0FBQy9FLFNBQU8sT0FBTyxTQUFTLENBQUMsSUFBSSxLQUFLLElBQUksS0FBSyxLQUFLLElBQUksR0FBRyxLQUFLLE1BQU0sQ0FBQyxDQUFDLENBQUMsSUFBSTtBQUMxRTtBQUdPLFNBQVMsYUFBYSxPQUEwQjtBQUNyRCxRQUFNLElBQUssVUFBVSxRQUFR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QSxJQUNuRDtBQUFBLEVBQ0Y7QUFBQTtBQUFBLEVBR0EsTUFBTSxpQkFBZ0M7QUFDcEMsVUFBTSxLQUFLLEtBQUs7QUFDaEIsUUFBSSxDQUFDLEdBQUk7QUFDVCxRQUFJLENBQUMsS0FBSyxTQUFTLGVBQWU7QUFDaEMsU0FBRyxLQUFLO0FBQ1I7QUFBQSxJQUNGO0FBQ0EsT0FBRyxLQUFLO0FBQ1IsUUFBSTtBQUNGLFlBQU0sTUFBTSxVQUFVLEtBQUssS0FBSyxLQUFLLFFBQVE7QUFDN0MsWUFBTSxTQUFTLE1BQU0sTUFBTSxjQUFjLEdBQUc7QUFDNUMsWUFBTSxLQUFLLE1BQU0sTUFBTSxZQUFZLEdBQUcsRUFBRSxNQUFNLE1BQU0sSUFBSTtBQUN4RCxTQUFHLFFBQVEsS0FBSyxHQUFHLE1BQU0sYUFBVSxHQUFHLE1BQU0sS0FBSyxNQUFNO0FBQ3ZELFNBQUcsUUFBUTtBQUFBLElBQ2IsUUFBUTtBQUNOLFNBQUcsUUFBUSxRQUFRO0FBQ25CLFNBQUcsUUFBUTtBQUFBLElBQ2I7QUFBQSxFQUNGO0FBQ0Y7IiwKICAibmFtZXMiOiBbImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAibWFpbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJjbGFtcCIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSJdCn0K
