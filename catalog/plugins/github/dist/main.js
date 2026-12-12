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
  ghPath: "gh",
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
    ghPath: typeof s.ghPath === "string" && s.ghPath.trim() ? s.ghPath : DEFAULT_SETTINGS.ghPath,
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
  getCommit: () => getCommit,
  getPull: () => getPull,
  listCommits: () => listCommits,
  listPulls: () => listPulls
});
var import_child_process = require("child_process");

// src/parse.ts
var SEP = "";
function list(raw, what) {
  if (!Array.isArray(raw)) throw new Error(`${what} did not return a list.`);
  return raw;
}
function toPullSummary(r) {
  return {
    number: Number(r.number),
    title: String(r.title ?? ""),
    state: String(r.state ?? ""),
    isDraft: Boolean(r.isDraft),
    author: String(r.author?.login ?? ""),
    updatedAt: String(r.updatedAt ?? ""),
    headRefName: String(r.headRefName ?? ""),
    url: String(r.url ?? "")
  };
}
function parsePulls(json) {
  return list(JSON.parse(json), "gh pr list").map(toPullSummary);
}
function parsePull(json) {
  const r = JSON.parse(json);
  return {
    ...toPullSummary(r),
    body: String(r.body ?? ""),
    baseRefName: String(r.baseRefName ?? ""),
    createdAt: String(r.createdAt ?? ""),
    additions: Number(r.additions ?? 0),
    deletions: Number(r.deletions ?? 0),
    changedFiles: Number(r.changedFiles ?? 0),
    reviewDecision: String(r.reviewDecision ?? ""),
    labels: list(r.labels ?? [], "labels").map((l) => String(l.name)),
    comments: list(r.comments ?? [], "comments").map((c) => ({
      author: String(c.author?.login ?? ""),
      createdAt: String(c.createdAt ?? ""),
      body: String(c.body ?? "")
    })),
    checks: list(r.statusCheckRollup ?? [], "statusCheckRollup").map((c) => ({
      name: String(c.name ?? c.context ?? ""),
      conclusion: String(c.conclusion || c.state || c.status || "")
    }))
  };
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

// src/gh.ts
var LIST_FIELDS = "number,title,state,isDraft,author,updatedAt,headRefName,url";
var VIEW_FIELDS = `${LIST_FIELDS},body,baseRefName,createdAt,additions,deletions,changedFiles,reviewDecision,labels,comments,statusCheckRollup`;
function run(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    (0, import_child_process.execFile)(cmd, args, { cwd, maxBuffer: 32 * 1024 * 1024, timeout: 3e4 }, (err, stdout, stderr) => {
      if (!err) return resolve(stdout);
      reject(new Error(explain(cmd, cwd, stderr || err.message)));
    });
  });
}
function explain(cmd, cwd, raw) {
  const text = raw.trim();
  if (/ENOENT/.test(text)) return `"${cmd}" was not found. Install it, or set its path in the GitHub settings.`;
  if (/not a git repository/i.test(text)) return `${cwd} is not a git repository. Set the repository folder in the GitHub settings.`;
  if (/gh auth login|authentication|not logged/i.test(text)) return 'GitHub CLI is not signed in. Run "gh auth login" in a terminal.';
  if (/no pull requests? found/i.test(text)) return "No pull request for this branch.";
  return text.split("\n").slice(0, 3).join("\n") || `${cmd} failed.`;
}
function listPulls(c, state, limit) {
  return run(c.ghPath, ["pr", "list", "--state", state, "--limit", String(limit), "--json", LIST_FIELDS], c.cwd).then(parsePulls);
}
function getPull(c, number) {
  return run(c.ghPath, ["pr", "view", String(number), "--json", VIEW_FIELDS], c.cwd).then(parsePull);
}
async function currentPull(c) {
  try {
    const out = await run(c.ghPath, ["pr", "view", "--json", LIST_FIELDS], c.cwd);
    return parsePulls(`[${out}]`)[0] ?? null;
  } catch (e) {
    if (/No pull request for this branch/.test(e.message)) return null;
    throw e;
  }
}
function listCommits(c, limit) {
  const format = ["%H", "%h", "%an", "%aI", "%s"].join(SEP);
  return run("git", ["log", `-n${limit}`, `--format=${format}`], c.cwd).then(parseCommits);
}
async function getCommit(c, sha) {
  const format = ["%H", "%h", "%an", "%ae", "%aI", "%B"].join(SEP);
  const [show, stat] = await Promise.all([
    run("git", ["show", "-s", `--format=${format}`, sha], c.cwd),
    run("git", ["show", "--stat", "--format=", sha], c.cwd)
  ]);
  return parseCommitDetail(show, stat);
}
async function currentBranch(c) {
  return (await run("git", ["rev-parse", "--abbrev-ref", "HEAD"], c.cwd)).trim();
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
  return { cwd: s.repoPath.trim() || adapter.getBasePath?.() || ".", ghPath: s.ghPath.trim() || "gh" };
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
    { key: "Review", value: pr.reviewDecision || "None" },
    { key: "Labels", value: pr.labels },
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
    head.createDiv({ cls: "github-meta", text: `${pr.author} \xB7 opened ${ago(pr.createdAt)} \xB7 ${pr.headRefName} \u2192 ${pr.baseRefName}` });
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
    const list2 = Array.isArray(data) ? data : null;
    drawToolbar(el, {
      compact: this.compact,
      tabs: isList ? {
        active: s.screen,
        pulls: s.screen === "pulls" ? list2?.length : void 0,
        commits: s.screen === "commits" ? list2?.length : void 0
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
    new import_obsidian2.Setting(repo).setName("GitHub CLI").setDesc('The command for gh, signed in with "gh auth login". No token is stored.').addText(
      (t) => t.setPlaceholder("gh").setValue(s.ghPath).onChange(async (v) => {
        s.ghPath = v.trim() || "gh";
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
  const list2 = { screen: large && env.tab === "commits" ? "commits" : "pulls" };
  activate(el, large ? "Open the GitHub view" : `Open the GitHub view for ${d.branch}`, () => env.open(list2));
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
      el.title = "Not a git repository, or gh is not set up. Check the GitHub settings.";
    }
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL3NldHRpbmdzLnRzIiwgIi4uL3NyYy9zZXR0aW5ncy1maWxlcy50cyIsICIuLi9zcmMvZ2gudHMiLCAiLi4vc3JjL3BhcnNlLnRzIiwgIi4uL3NyYy9zdG9yZS50cyIsICIuLi9zcmMvdmlldy9naXRodWItdmlldy50cyIsICIuLi9zcmMvY29udGV4dC50cyIsICIuLi9zcmMvbmF2LnRzIiwgIi4uL3NyYy9zY3JlZW5zL2xpc3RzLnRzIiwgIi4uL3NyYy9zY3JlZW5zL2RldGFpbC50cyIsICIuLi9zcmMvc2NyZWVucy9kZXRhaWwtYm9keS50cyIsICIuLi9zcmMvdmlldy90b29sYmFyLnRzIiwgIi4uL3NyYy92aWV3L2hlbHBlcnMudHMiLCAiLi4vc3JjL3NldHRpbmdzLXRhYi50cyIsICIuLi9zcmMvd2lkZ2V0L3ZpZXcudHMiLCAiLi4vc3JjL3dpZGdldC9kcmF3LnRzIiwgIi4uL3NyYy93aWRnZXQvbG9hZC50cyIsICIuLi9zcmMvd2lkZ2V0L3NpemUudHMiLCAiLi4vc3JjL3dpZGdldC9ibG9jay50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gZ2l0aHViOiBhIG1vcmUgaW50ZWdyYXRlZCBHaXRIdWIgdmlldyBmb3IgSGVsZW5pdGUuIFN0YXJ0IHdpdGggUkVBRE1FLm1kLlxuaW1wb3J0IHsgUGx1Z2luLCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGdsb2JhbFRvU2F2ZSwgaXNPdmVycmlkZGVuLCBtZXJnZVNldHRpbmdzLCB3aXRoRGVmYXVsdHMsIHdpdGhPdmVycmlkZSwgdHlwZSBTZXR0aW5ncywgdHlwZSBWYXVsdE92ZXJyaWRlIH0gZnJvbSAnLi9zZXR0aW5ncyc7XG5pbXBvcnQgeyByZWFkVmF1bHRGaWxlLCB3cml0ZVZhdWx0RmlsZSB9IGZyb20gJy4vc2V0dGluZ3MtZmlsZXMnO1xuaW1wb3J0IHsgc3RvcmUgfSBmcm9tICcuL3N0b3JlJztcbmltcG9ydCB7IEdpdGh1YlZpZXcgfSBmcm9tICcuL3ZpZXcvZ2l0aHViLXZpZXcnO1xuaW1wb3J0IHsgVklFV19HSVRIVUIsIG9wZW5HaXRodWIsIG9wZW5JblNpZGViYXIgfSBmcm9tICcuL25hdic7XG5pbXBvcnQgeyBHaXRodWJTZXR0aW5nVGFiIH0gZnJvbSAnLi9zZXR0aW5ncy10YWInO1xuaW1wb3J0IHsgZ2hDb250ZXh0IH0gZnJvbSAnLi9jb250ZXh0JztcbmltcG9ydCB7IEdpdGh1YldpZGdldFZpZXcsIFZJRVdfV0lER0VUIH0gZnJvbSAnLi93aWRnZXQvdmlldyc7XG5pbXBvcnQgeyByZW5kZXJCbG9jayB9IGZyb20gJy4vd2lkZ2V0L2Jsb2NrJztcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgR2l0aHViUGx1Z2luIGV4dGVuZHMgUGx1Z2luIHtcbiAgLyoqIFRoZSBzZXR0aW5ncyBpbiB1c2U6IGdsb2JhbCBkZWZhdWx0cyB3aXRoIHRoaXMgdmF1bHQncyBgZ2l0aHViLmpzb25gIG9uIHRvcC4gKi9cbiAgZGVjbGFyZSBzZXR0aW5nczogU2V0dGluZ3M7XG4gIHByaXZhdGUgc2F2ZWQ6IHVua25vd24gPSBudWxsO1xuICBwcml2YXRlIHZhdWx0RmlsZTogdW5rbm93biA9IG51bGw7XG4gIHByaXZhdGUgc3RhdHVzRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgdGltZXI6IG51bWJlciB8IG51bGwgPSBudWxsO1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCB0aGlzLmxvYWRTZXR0aW5ncygpO1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfR0lUSFVCLCAobGVhZjogV29ya3NwYWNlTGVhZikgPT4gbmV3IEdpdGh1YlZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfV0lER0VULCAobGVhZjogV29ya3NwYWNlTGVhZikgPT4gbmV3IEdpdGh1YldpZGdldFZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMucmVnaXN0ZXJNYXJrZG93bkNvZGVCbG9ja1Byb2Nlc3NvcignZ2l0aHViLXdpZGdldCcsIChzb3VyY2UsIGVsLCBjdHgpID0+IHJlbmRlckJsb2NrKHRoaXMsIHNvdXJjZSwgZWwsIGN0eCkpO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnYWRkLXdpZGdldCcsIG5hbWU6ICdBZGQgdGhlIEdpdEh1YiB3aWRnZXQgdG8gdGhlIHNpZGUgcGFuZWwnLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLmFkZFdpZGdldCgpIH0pO1xuICAgIC8vIFRoZSByaWJib24gb3BlbnMgdGhlIGZ1bGwgdmlldzsgaW4gYSBzaWRlIHBhbmVsIHRoZSBzYW1lIHZpZXcganVzdCBkcmF3cyBjb21wYWN0LlxuICAgIHRoaXMuYWRkUmliYm9uSWNvbignZ2l0LXB1bGwtcmVxdWVzdCcsICdHaXRIdWInLCAoKSA9PiB2b2lkIG9wZW5HaXRodWIodGhpcy5hcHAsIHsgc2NyZWVuOiAncHVsbHMnIH0pKTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4nLCBuYW1lOiAnT3BlbiB0aGUgR2l0SHViIHZpZXcnLCBjYWxsYmFjazogKCkgPT4gdm9pZCBvcGVuR2l0aHViKHRoaXMuYXBwLCB7IHNjcmVlbjogJ3B1bGxzJyB9KSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4tc2lkZWJhcicsIG5hbWU6ICdPcGVuIGluIHJpZ2h0IHNpZGViYXInLCBjYWxsYmFjazogKCkgPT4gdm9pZCBvcGVuSW5TaWRlYmFyKHRoaXMuYXBwKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ3JlZnJlc2gnLCBuYW1lOiAnUmVmcmVzaCB0aGUgR2l0SHViIHZpZXcnLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLnJlZnJlc2goKSB9KTtcbiAgICB0aGlzLmFkZFNldHRpbmdUYWIobmV3IEdpdGh1YlNldHRpbmdUYWIodGhpcy5hcHAsIHRoaXMpKTtcbiAgICB0aGlzLnN0YXR1c0VsID0gdGhpcy5hZGRTdGF0dXNCYXJJdGVtKCk7XG4gICAgdGhpcy5zdGF0dXNFbC5hZGRDbGFzcygnZ2l0aHViLXN0YXR1cycpO1xuICAgIHRoaXMuc3RhdHVzRWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB2b2lkIHRoaXMub3BlbkN1cnJlbnRQdWxsKCkpO1xuICAgIHRoaXMucmVnaXN0ZXJJbnRlcnZhbCh3aW5kb3cuc2V0SW50ZXJ2YWwoKCkgPT4gdGhpcy5hcHBseVN0YXR1c0JhcigpLCA1ICogNjBfMDAwKSk7XG4gICAgdGhpcy5hcHAud29ya3NwYWNlLm9uTGF5b3V0UmVhZHkoKCkgPT4gdGhpcy5hcHBseVN0YXR1c0JhcigpKTtcbiAgfVxuXG4gIG9udW5sb2FkKCk6IHZvaWQge1xuICAgIHRoaXMuc3RhdHVzRWw/LnJlbW92ZSgpO1xuICB9XG5cbiAgLyoqIFJlYWRzIGRhdGEuanNvbiBhbmQgdGhlIHZhdWx0IGZpbGUgYWdhaW4uICovXG4gIGFzeW5jIGxvYWRTZXR0aW5ncygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnNhdmVkID0gYXdhaXQgdGhpcy5sb2FkRGF0YSgpO1xuICAgIHRoaXMudmF1bHRGaWxlID0gYXdhaXQgcmVhZFZhdWx0RmlsZSh0aGlzLmFwcCk7XG4gICAgdGhpcy5zZXR0aW5ncyA9IG1lcmdlU2V0dGluZ3ModGhpcy5zYXZlZCwgdGhpcy52YXVsdEZpbGUpO1xuICB9XG5cbiAgLyoqIFNhdmVzIHRvIGRhdGEuanNvbjsgYSBzZXR0aW5nIHRoaXMgdmF1bHQgb3ZlcnJpZGVzIGtlZXBzIGl0cyBnbG9iYWwgdmFsdWUgdGhlcmUuICovXG4gIGFzeW5jIHNhdmUoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgbmV4dCA9IGdsb2JhbFRvU2F2ZSh0aGlzLnNldHRpbmdzLCB3aXRoRGVmYXVsdHModGhpcy5zYXZlZCksIHRoaXMudmF1bHRGaWxlKTtcbiAgICB0aGlzLnNhdmVkID0gbmV4dDtcbiAgICBhd2FpdCB0aGlzLnNhdmVEYXRhKG5leHQpO1xuICB9XG5cbiAgLyoqIFRoZSBzYXZlZCBnbG9iYWwgZGVmYXVsdHMgKHdoYXQgdGhlIHNldHRpbmdzIGZhbGwgYmFjayB0byB3aXRob3V0IGEgdmF1bHQgb3ZlcnJpZGUpLiAqL1xuICBnbG9iYWxTZXR0aW5ncygpOiBTZXR0aW5ncyB7XG4gICAgcmV0dXJuIHdpdGhEZWZhdWx0cyh0aGlzLnNhdmVkKTtcbiAgfVxuXG4gIC8qKiBXaGV0aGVyIHRoaXMgdmF1bHQncyBgZ2l0aHViLmpzb25gIG92ZXJyaWRlcyBga2V5YC4gKi9cbiAgaXNPdmVycmlkZGVuKGtleToga2V5b2YgVmF1bHRPdmVycmlkZSk6IGJvb2xlYW4ge1xuICAgIHJldHVybiBpc092ZXJyaWRkZW4odGhpcy52YXVsdEZpbGUsIGtleSk7XG4gIH1cblxuICAvKiogU2V0cyBvbmUgb3ZlcnJpZGFibGUgc2V0dGluZyB3aGVyZSBpdCBsaXZlcyBub3c6IGluIHRoZSB2YXVsdCBmaWxlIHdoZW4gb3ZlcnJpZGRlbiwgZWxzZSBpbiB0aGUgZ2xvYmFsIGRlZmF1bHRzLiAqL1xuICBhc3luYyBzZXRWYWx1ZTxLIGV4dGVuZHMga2V5b2YgVmF1bHRPdmVycmlkZT4oa2V5OiBLLCB2YWx1ZTogU2V0dGluZ3NbS10pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnNldHRpbmdzW2tleV0gPSB2YWx1ZTtcbiAgICBpZiAodGhpcy5pc092ZXJyaWRkZW4oa2V5KSkgYXdhaXQgdGhpcy53cml0ZU92ZXJyaWRlKGtleSwgdmFsdWUpO1xuICAgIGVsc2UgYXdhaXQgdGhpcy5zYXZlKCk7XG4gIH1cblxuICAvKiogT3ZlcnJpZGVzIGBrZXlgIGluIHRoaXMgdmF1bHQgd2l0aCBgdmFsdWVgLCBvciB3aXRoIGB1bmRlZmluZWRgIHJlbW92ZXMgdGhlIG92ZXJyaWRlIChiYWNrIHRvIHRoZSBnbG9iYWwgZGVmYXVsdCkuICovXG4gIGFzeW5jIHdyaXRlT3ZlcnJpZGU8SyBleHRlbmRzIGtleW9mIFZhdWx0T3ZlcnJpZGU+KGtleTogSywgdmFsdWU6IFNldHRpbmdzW0tdIHwgdW5kZWZpbmVkKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy52YXVsdEZpbGUgPSB3aXRoT3ZlcnJpZGUodGhpcy52YXVsdEZpbGUsIGtleSwgdmFsdWUpO1xuICAgIGF3YWl0IHdyaXRlVmF1bHRGaWxlKHRoaXMuYXBwLCB0aGlzLnZhdWx0RmlsZSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPik7XG4gICAgdGhpcy5zZXR0aW5ncyA9IG1lcmdlU2V0dGluZ3ModGhpcy5zYXZlZCwgdGhpcy52YXVsdEZpbGUpO1xuICAgIHN0b3JlLmludmFsaWRhdGUoKTtcbiAgfVxuXG4gIC8qKiBTaG93cyB0aGUgd2lkZ2V0IGluIHRoZSByaWdodCBzaWRlIHBhbmVsLCByZXVzaW5nIG9uZSB0aGF0IGlzIGFscmVhZHkgdGhlcmUuICovXG4gIGFzeW5jIGFkZFdpZGdldCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBleGlzdGluZyA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19XSURHRVQpWzBdO1xuICAgIGNvbnN0IGxlYWYgPSBleGlzdGluZyA/PyB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0UmlnaHRMZWFmKGZhbHNlKTtcbiAgICBpZiAoIWxlYWYpIHJldHVybjtcbiAgICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfV0lER0VULCBhY3RpdmU6IHRydWUgfSk7XG4gICAgYXdhaXQgdGhpcy5hcHAud29ya3NwYWNlLnJldmVhbExlYWYobGVhZik7XG4gIH1cblxuICAvKiogUmVsb2FkcyBldmVyeSBvcGVuIEdpdEh1YiB2aWV3LiAqL1xuICBhc3luYyByZWZyZXNoKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMubG9hZFNldHRpbmdzKCk7XG4gICAgc3RvcmUuaW52YWxpZGF0ZSgpO1xuICAgIGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfR0lUSFVCKSkgYXdhaXQgKGxlYWYudmlldyBhcyBHaXRodWJWaWV3KS5sb2FkKCk7XG4gIH1cblxuICBhc3luYyBvcGVuUHVsbEJ5TnVtYmVyKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHJhdyA9IGF3YWl0IHVpLnByb21wdCh0aGlzLmFwcCwgeyB0aXRsZTogJ09wZW4gYSBwdWxsIHJlcXVlc3QnLCBsYWJlbDogJ1B1bGwgcmVxdWVzdCBudW1iZXInLCBwbGFjZWhvbGRlcjogJzQyJywgYWN0aW9uOiAnT3BlbicgfSk7XG4gICAgY29uc3QgbnVtYmVyID0gTnVtYmVyLnBhcnNlSW50KFN0cmluZyhyYXcgPz8gJycpLnJlcGxhY2UoL14jLywgJycpLCAxMCk7XG4gICAgaWYgKE51bWJlci5pc0Zpbml0ZShudW1iZXIpKSBhd2FpdCBvcGVuR2l0aHViKHRoaXMuYXBwLCB7IHNjcmVlbjogJ3B1bGwnLCBudW1iZXIgfSk7XG4gIH1cblxuICBhc3luYyBvcGVuQ3VycmVudFB1bGwoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHByID0gYXdhaXQgc3RvcmUuY3VycmVudFB1bGwoZ2hDb250ZXh0KHRoaXMuYXBwLCB0aGlzLnNldHRpbmdzKSwgeyBmb3JjZTogdHJ1ZSB9KTtcbiAgICAgIGlmICghcHIpIHJldHVybiB2b2lkIHVpLm5vdGljZSgnVGhpcyBicmFuY2ggaGFzIG5vIHB1bGwgcmVxdWVzdC4nKTtcbiAgICAgIGF3YWl0IG9wZW5HaXRodWIodGhpcy5hcHAsIHsgc2NyZWVuOiAncHVsbCcsIG51bWJlcjogcHIubnVtYmVyIH0pO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIHVpLm5vdGljZSgoZSBhcyBFcnJvcikubWVzc2FnZSwgeyBraW5kOiAnZXJyb3InIH0pO1xuICAgIH1cbiAgfVxuXG4gIC8qKiBTaG93cyB0aGUgYnJhbmNoLCBhbmQgaXRzIHB1bGwgcmVxdWVzdCB3aGVuIHRoZXJlIGlzIG9uZSwgaW4gdGhlIHN0YXR1cyBiYXIuICovXG4gIGFzeW5jIGFwcGx5U3RhdHVzQmFyKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGVsID0gdGhpcy5zdGF0dXNFbDtcbiAgICBpZiAoIWVsKSByZXR1cm47XG4gICAgaWYgKCF0aGlzLnNldHRpbmdzLnNob3dTdGF0dXNCYXIpIHtcbiAgICAgIGVsLmhpZGUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgZWwuc2hvdygpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBjdHggPSBnaENvbnRleHQodGhpcy5hcHAsIHRoaXMuc2V0dGluZ3MpO1xuICAgICAgY29uc3QgYnJhbmNoID0gYXdhaXQgc3RvcmUuY3VycmVudEJyYW5jaChjdHgpO1xuICAgICAgY29uc3QgcHIgPSBhd2FpdCBzdG9yZS5jdXJyZW50UHVsbChjdHgpLmNhdGNoKCgpID0+IG51bGwpO1xuICAgICAgZWwuc2V0VGV4dChwciA/IGAke2JyYW5jaH0gXHUwMEI3IFBSICMke3ByLm51bWJlcn1gIDogYnJhbmNoKTtcbiAgICAgIGVsLnRpdGxlID0gJ09wZW4gdGhlIHB1bGwgcmVxdWVzdCBvZiB0aGlzIGJyYW5jaCc7XG4gICAgfSBjYXRjaCB7XG4gICAgICBlbC5zZXRUZXh0KCdHaXRIdWInKTtcbiAgICAgIGVsLnRpdGxlID0gJ05vdCBhIGdpdCByZXBvc2l0b3J5LCBvciBnaCBpcyBub3Qgc2V0IHVwLiBDaGVjayB0aGUgR2l0SHViIHNldHRpbmdzLic7XG4gICAgfVxuICB9XG59XG4iLCAiLy8gVGhlIHBsdWdpbidzIHNhdmVkIGRhdGEgKGRhdGEuanNvbikgYW5kIGl0cyBkZWZhdWx0cy4gUGxhaW4gVHlwZVNjcmlwdDogdGVzdC9zZXR0aW5ncy50ZXN0LnRzIHJ1bnMgaXQgdW5kZXIgTm9kZS5cbmltcG9ydCB0eXBlIHsgUHJTdGF0ZSB9IGZyb20gJy4vcGFyc2UnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFNldHRpbmdzIHtcbiAgLyoqIFRoZSBnaXQgcmVwb3NpdG9yeSdzIGZvbGRlci4gRW1wdHkgbWVhbnMgdGhpcyB2YXVsdCdzIGZvbGRlci4gKi9cbiAgcmVwb1BhdGg6IHN0cmluZztcbiAgLyoqIFRoZSBHaXRIdWIgQ0xJIGNvbW1hbmQgKGBnaGAsIG9yIGEgZnVsbCBwYXRoKS4gSXQgbXVzdCBiZSBzaWduZWQgaW4gd2l0aCBgZ2ggYXV0aCBsb2dpbmAuICovXG4gIGdoUGF0aDogc3RyaW5nO1xuICBwclN0YXRlOiBQclN0YXRlO1xuICBwckxpbWl0OiBudW1iZXI7XG4gIGNvbW1pdExpbWl0OiBudW1iZXI7XG4gIHNob3dTdGF0dXNCYXI6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUX1NFVFRJTkdTOiBTZXR0aW5ncyA9IHtcbiAgcmVwb1BhdGg6ICcnLFxuICBnaFBhdGg6ICdnaCcsXG4gIHByU3RhdGU6ICdvcGVuJyxcbiAgcHJMaW1pdDogMzAsXG4gIGNvbW1pdExpbWl0OiAzMCxcbiAgc2hvd1N0YXR1c0JhcjogdHJ1ZSxcbn07XG5cbmNvbnN0IFBSX1NUQVRFUzogUHJTdGF0ZVtdID0gWydvcGVuJywgJ2Nsb3NlZCcsICdtZXJnZWQnLCAnYWxsJ107XG5cbmZ1bmN0aW9uIGNsYW1wKHZhbHVlOiB1bmtub3duLCBmYWxsYmFjazogbnVtYmVyKTogbnVtYmVyIHtcbiAgY29uc3QgbiA9IHR5cGVvZiB2YWx1ZSA9PT0gJ251bWJlcicgPyB2YWx1ZSA6IE51bWJlci5wYXJzZUludChTdHJpbmcodmFsdWUpLCAxMCk7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUobikgPyBNYXRoLm1pbigxMDAsIE1hdGgubWF4KDEsIE1hdGgucm91bmQobikpKSA6IGZhbGxiYWNrO1xufVxuXG4vKiogV2hhdCBgbG9hZERhdGEoKWAgcmV0dXJuZWQgKG51bGwgb24gdGhlIGZpcnN0IHJ1biksIHdpdGggZXZlcnkgbWlzc2luZyBvciBiYWQgc2V0dGluZyBmaWxsZWQgaW4gZnJvbSB0aGUgZGVmYXVsdHMuICovXG5leHBvcnQgZnVuY3Rpb24gd2l0aERlZmF1bHRzKHNhdmVkOiB1bmtub3duKTogU2V0dGluZ3Mge1xuICBjb25zdCBzID0gKHNhdmVkICE9PSBudWxsICYmIHR5cGVvZiBzYXZlZCA9PT0gJ29iamVjdCcgPyBzYXZlZCA6IHt9KSBhcyBQYXJ0aWFsPFNldHRpbmdzPjtcbiAgcmV0dXJuIHtcbiAgICByZXBvUGF0aDogdHlwZW9mIHMucmVwb1BhdGggPT09ICdzdHJpbmcnID8gcy5yZXBvUGF0aCA6IERFRkFVTFRfU0VUVElOR1MucmVwb1BhdGgsXG4gICAgZ2hQYXRoOiB0eXBlb2Ygcy5naFBhdGggPT09ICdzdHJpbmcnICYmIHMuZ2hQYXRoLnRyaW0oKSA/IHMuZ2hQYXRoIDogREVGQVVMVF9TRVRUSU5HUy5naFBhdGgsXG4gICAgcHJTdGF0ZTogUFJfU1RBVEVTLmluY2x1ZGVzKHMucHJTdGF0ZSBhcyBQclN0YXRlKSA/IChzLnByU3RhdGUgYXMgUHJTdGF0ZSkgOiBERUZBVUxUX1NFVFRJTkdTLnByU3RhdGUsXG4gICAgcHJMaW1pdDogY2xhbXAocy5wckxpbWl0LCBERUZBVUxUX1NFVFRJTkdTLnByTGltaXQpLFxuICAgIGNvbW1pdExpbWl0OiBjbGFtcChzLmNvbW1pdExpbWl0LCBERUZBVUxUX1NFVFRJTkdTLmNvbW1pdExpbWl0KSxcbiAgICBzaG93U3RhdHVzQmFyOiB0eXBlb2Ygcy5zaG93U3RhdHVzQmFyID09PSAnYm9vbGVhbicgPyBzLnNob3dTdGF0dXNCYXIgOiBERUZBVUxUX1NFVFRJTkdTLnNob3dTdGF0dXNCYXIsXG4gIH07XG59XG5cbi8qKiBUaGUgc2V0dGluZ3MgYSB2YXVsdCBtYXkgb3ZlcnJpZGUgaW4gYDxjb25maWdEaXI+L2dpdGh1Yi5qc29uYC4gKi9cbmV4cG9ydCB0eXBlIFZhdWx0T3ZlcnJpZGUgPSBQYXJ0aWFsPFBpY2s8U2V0dGluZ3MsICdyZXBvUGF0aCcgfCAncHJTdGF0ZScgfCAncHJMaW1pdCcgfCAnY29tbWl0TGltaXQnPj47XG5cbmV4cG9ydCBjb25zdCBPVkVSUklERV9LRVlTOiAoa2V5b2YgVmF1bHRPdmVycmlkZSlbXSA9IFsncmVwb1BhdGgnLCAncHJTdGF0ZScsICdwckxpbWl0JywgJ2NvbW1pdExpbWl0J107XG5cbi8qKiBUaGUgdmF1bHQgZmlsZSdzIHBhdGggaW5zaWRlIHRoZSB2YXVsdC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBvdmVycmlkZVBhdGgoY29uZmlnRGlyOiBzdHJpbmcpOiBzdHJpbmcge1xuICByZXR1cm4gYCR7Y29uZmlnRGlyfS9naXRodWIuanNvbmA7XG59XG5cbi8qKiBXaGF0IHRoZSB2YXVsdCBmaWxlIGhlbGQsIGtlZXBpbmcgb25seSB2YWxpZCB2YWx1ZXMgb2YgdGhlIG92ZXJyaWRhYmxlIHNldHRpbmdzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlT3ZlcnJpZGUocmF3OiB1bmtub3duKTogVmF1bHRPdmVycmlkZSB7XG4gIGNvbnN0IG8gPSAocmF3ICE9PSBudWxsICYmIHR5cGVvZiByYXcgPT09ICdvYmplY3QnID8gcmF3IDoge30pIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICBjb25zdCBvdXQ6IFZhdWx0T3ZlcnJpZGUgPSB7fTtcbiAgaWYgKHR5cGVvZiBvLnJlcG9QYXRoID09PSAnc3RyaW5nJykgb3V0LnJlcG9QYXRoID0gby5yZXBvUGF0aDtcbiAgaWYgKFBSX1NUQVRFUy5pbmNsdWRlcyhvLnByU3RhdGUgYXMgUHJTdGF0ZSkpIG91dC5wclN0YXRlID0gby5wclN0YXRlIGFzIFByU3RhdGU7XG4gIGlmIChvLnByTGltaXQgIT09IHVuZGVmaW5lZCAmJiBOdW1iZXIuaXNGaW5pdGUoTnVtYmVyKG8ucHJMaW1pdCkpKSBvdXQucHJMaW1pdCA9IGNsYW1wKG8ucHJMaW1pdCwgREVGQVVMVF9TRVRUSU5HUy5wckxpbWl0KTtcbiAgaWYgKG8uY29tbWl0TGltaXQgIT09IHVuZGVmaW5lZCAmJiBOdW1iZXIuaXNGaW5pdGUoTnVtYmVyKG8uY29tbWl0TGltaXQpKSkgb3V0LmNvbW1pdExpbWl0ID0gY2xhbXAoby5jb21taXRMaW1pdCwgREVGQVVMVF9TRVRUSU5HUy5jb21taXRMaW1pdCk7XG4gIHJldHVybiBvdXQ7XG59XG5cbi8qKiBUaGUgZ2xvYmFsIHNldHRpbmdzIChgZGF0YS5qc29uYCkgd2l0aCB0aGlzIHZhdWx0J3Mgb3ZlcnJpZGVzIG9uIHRvcDogdGhlIHZhdWx0IHdpbnMuICovXG5leHBvcnQgZnVuY3Rpb24gbWVyZ2VTZXR0aW5ncyhzYXZlZDogdW5rbm93biwgdmF1bHRGaWxlOiB1bmtub3duKTogU2V0dGluZ3Mge1xuICByZXR1cm4geyAuLi53aXRoRGVmYXVsdHMoc2F2ZWQpLCAuLi5wYXJzZU92ZXJyaWRlKHZhdWx0RmlsZSkgfTtcbn1cblxuLyoqIFdoYXQgdG8gd3JpdGUgdG8gYGRhdGEuanNvbmA6IHRoZSBlZGl0ZWQgc2V0dGluZ3MsIGJ1dCBhIHZhbHVlIHRoZSB2YXVsdCBvdmVycmlkZXMga2VlcHMgaXRzIGdsb2JhbCB2YWx1ZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBnbG9iYWxUb1NhdmUoZWRpdGVkOiBTZXR0aW5ncywgZ2xvYmFsOiBTZXR0aW5ncywgdmF1bHRGaWxlOiB1bmtub3duKTogU2V0dGluZ3Mge1xuICBjb25zdCBvID0gcGFyc2VPdmVycmlkZSh2YXVsdEZpbGUpO1xuICBjb25zdCBvdXQ6IFNldHRpbmdzID0geyAuLi5lZGl0ZWQgfTtcbiAgZm9yIChjb25zdCBrIG9mIE9WRVJSSURFX0tFWVMpIGlmIChrIGluIG8pIChvdXQgYXMgdW5rbm93biBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilba10gPSBnbG9iYWxba107XG4gIHJldHVybiBvdXQ7XG59XG5cbi8qKiBUaGUgdmF1bHQgZmlsZSdzIGNvbnRlbnQgd2l0aCBga2V5YCBzZXQgdG8gYHZhbHVlYCAob3IgcmVtb3ZlZCB3aGVuIGB2YWx1ZWAgaXMgdW5kZWZpbmVkKS4gT3RoZXIga2V5cyBhcmUga2VwdC4gKi9cbmV4cG9ydCBmdW5jdGlvbiB3aXRoT3ZlcnJpZGUodmF1bHRGaWxlOiB1bmtub3duLCBrZXk6IGtleW9mIFZhdWx0T3ZlcnJpZGUsIHZhbHVlOiBWYXVsdE92ZXJyaWRlW2tleW9mIFZhdWx0T3ZlcnJpZGVdIHwgdW5kZWZpbmVkKTogUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICBjb25zdCBiYXNlID0gKHZhdWx0RmlsZSAhPT0gbnVsbCAmJiB0eXBlb2YgdmF1bHRGaWxlID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheSh2YXVsdEZpbGUpID8geyAuLi4odmF1bHRGaWxlIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSB9IDoge30pIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkgZGVsZXRlIGJhc2Vba2V5XTtcbiAgZWxzZSBiYXNlW2tleV0gPSB2YWx1ZTtcbiAgcmV0dXJuIGJhc2U7XG59XG5cbi8qKiBXaGV0aGVyIHRoaXMgdmF1bHQncyBmaWxlIG92ZXJyaWRlcyBga2V5YC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpc092ZXJyaWRkZW4odmF1bHRGaWxlOiB1bmtub3duLCBrZXk6IGtleW9mIFZhdWx0T3ZlcnJpZGUpOiBib29sZWFuIHtcbiAgcmV0dXJuIGtleSBpbiBwYXJzZU92ZXJyaWRlKHZhdWx0RmlsZSk7XG59XG4iLCAiLy8gUmVhZHMgdGhlIHBlci12YXVsdCBvdmVycmlkZSBmaWxlIGA8Y29uZmlnRGlyPi9naXRodWIuanNvbmAuXG5pbXBvcnQgdHlwZSB7IEFwcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IG92ZXJyaWRlUGF0aCB9IGZyb20gJy4vc2V0dGluZ3MnO1xuXG4vKiogVGhlIGZpbGUncyBwYXJzZWQgSlNPTiwgb3IgbnVsbCB3aGVuIGl0IGlzIG1pc3Npbmcgb3Igbm90IHZhbGlkIEpTT04uICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVhZFZhdWx0RmlsZShhcHA6IEFwcCk6IFByb21pc2U8dW5rbm93bj4ge1xuICBjb25zdCBwYXRoID0gb3ZlcnJpZGVQYXRoKGFwcC52YXVsdC5jb25maWdEaXIpO1xuICB0cnkge1xuICAgIGlmICghKGF3YWl0IGFwcC52YXVsdC5hZGFwdGVyLmV4aXN0cyhwYXRoKSkpIHJldHVybiBudWxsO1xuICAgIHJldHVybiBKU09OLnBhcnNlKGF3YWl0IGFwcC52YXVsdC5hZGFwdGVyLnJlYWQocGF0aCkpO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxufVxuXG4vKiogV3JpdGVzIHRoZSBwZXItdmF1bHQgb3ZlcnJpZGUgZmlsZTsgYW4gZW1wdHkgb2JqZWN0IHJlbW92ZXMgaXQgc28gdGhlIHZhdWx0IGZhbGxzIGJhY2sgdG8gdGhlIGdsb2JhbCBkZWZhdWx0cy4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiB3cml0ZVZhdWx0RmlsZShhcHA6IEFwcCwgZGF0YTogUmVjb3JkPHN0cmluZywgdW5rbm93bj4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3QgcGF0aCA9IG92ZXJyaWRlUGF0aChhcHAudmF1bHQuY29uZmlnRGlyKTtcbiAgaWYgKE9iamVjdC5rZXlzKGRhdGEpLmxlbmd0aCA9PT0gMCkge1xuICAgIGlmIChhd2FpdCBhcHAudmF1bHQuYWRhcHRlci5leGlzdHMocGF0aCkpIGF3YWl0IGFwcC52YXVsdC5hZGFwdGVyLnJlbW92ZShwYXRoKTtcbiAgICByZXR1cm47XG4gIH1cbiAgYXdhaXQgYXBwLnZhdWx0LmFkYXB0ZXIud3JpdGUocGF0aCwgSlNPTi5zdHJpbmdpZnkoZGF0YSwgbnVsbCwgMikpO1xufVxuIiwgIi8vIFJ1bnMgdGhlIEdpdEh1YiBDTEkgKGBnaGApIGFuZCBnaXQgaW4gdGhlIHJlcG9zaXRvcnkgZm9sZGVyLiBBcmd1bWVudHMgZ28gc3RyYWlnaHQgdG8gdGhlIHByb2dyYW0gKG5vIHNoZWxsKS5cbmltcG9ydCB7IGV4ZWNGaWxlIH0gZnJvbSAnY2hpbGRfcHJvY2Vzcyc7XG5pbXBvcnQge1xuICBwYXJzZUNvbW1pdERldGFpbCxcbiAgcGFyc2VDb21taXRzLFxuICBwYXJzZVB1bGwsXG4gIHBhcnNlUHVsbHMsXG4gIHR5cGUgQ29tbWl0RGV0YWlsLFxuICB0eXBlIENvbW1pdFN1bW1hcnksXG4gIHR5cGUgUHJTdGF0ZSxcbiAgdHlwZSBQdWxsRGV0YWlsLFxuICB0eXBlIFB1bGxTdW1tYXJ5LFxuICBTRVAsXG59IGZyb20gJy4vcGFyc2UnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEdoQ29udGV4dCB7XG4gIC8qKiBUaGUgcmVwb3NpdG9yeSBmb2xkZXIuICovXG4gIGN3ZDogc3RyaW5nO1xuICAvKiogVGhlIGBnaGAgY29tbWFuZC4gKi9cbiAgZ2hQYXRoOiBzdHJpbmc7XG59XG5cbmNvbnN0IExJU1RfRklFTERTID0gJ251bWJlcix0aXRsZSxzdGF0ZSxpc0RyYWZ0LGF1dGhvcix1cGRhdGVkQXQsaGVhZFJlZk5hbWUsdXJsJztcbmNvbnN0IFZJRVdfRklFTERTID0gYCR7TElTVF9GSUVMRFN9LGJvZHksYmFzZVJlZk5hbWUsY3JlYXRlZEF0LGFkZGl0aW9ucyxkZWxldGlvbnMsY2hhbmdlZEZpbGVzLHJldmlld0RlY2lzaW9uLGxhYmVscyxjb21tZW50cyxzdGF0dXNDaGVja1JvbGx1cGA7XG5cbmZ1bmN0aW9uIHJ1bihjbWQ6IHN0cmluZywgYXJnczogc3RyaW5nW10sIGN3ZDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgcmV0dXJuIG5ldyBQcm9taXNlKChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBleGVjRmlsZShjbWQsIGFyZ3MsIHsgY3dkLCBtYXhCdWZmZXI6IDMyICogMTAyNCAqIDEwMjQsIHRpbWVvdXQ6IDMwXzAwMCB9LCAoZXJyLCBzdGRvdXQsIHN0ZGVycikgPT4ge1xuICAgICAgaWYgKCFlcnIpIHJldHVybiByZXNvbHZlKHN0ZG91dCk7XG4gICAgICByZWplY3QobmV3IEVycm9yKGV4cGxhaW4oY21kLCBjd2QsIHN0ZGVyciB8fCBlcnIubWVzc2FnZSkpKTtcbiAgICB9KTtcbiAgfSk7XG59XG5cbi8qKiBBIHNob3J0IG1lc3NhZ2UgYSBwZXJzb24gY2FuIGFjdCBvbiwgbm90IGEgc3RhY2suICovXG5mdW5jdGlvbiBleHBsYWluKGNtZDogc3RyaW5nLCBjd2Q6IHN0cmluZywgcmF3OiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCB0ZXh0ID0gcmF3LnRyaW0oKTtcbiAgaWYgKC9FTk9FTlQvLnRlc3QodGV4dCkpIHJldHVybiBgXCIke2NtZH1cIiB3YXMgbm90IGZvdW5kLiBJbnN0YWxsIGl0LCBvciBzZXQgaXRzIHBhdGggaW4gdGhlIEdpdEh1YiBzZXR0aW5ncy5gO1xuICBpZiAoL25vdCBhIGdpdCByZXBvc2l0b3J5L2kudGVzdCh0ZXh0KSkgcmV0dXJuIGAke2N3ZH0gaXMgbm90IGEgZ2l0IHJlcG9zaXRvcnkuIFNldCB0aGUgcmVwb3NpdG9yeSBmb2xkZXIgaW4gdGhlIEdpdEh1YiBzZXR0aW5ncy5gO1xuICBpZiAoL2doIGF1dGggbG9naW58YXV0aGVudGljYXRpb258bm90IGxvZ2dlZC9pLnRlc3QodGV4dCkpIHJldHVybiAnR2l0SHViIENMSSBpcyBub3Qgc2lnbmVkIGluLiBSdW4gXCJnaCBhdXRoIGxvZ2luXCIgaW4gYSB0ZXJtaW5hbC4nO1xuICBpZiAoL25vIHB1bGwgcmVxdWVzdHM/IGZvdW5kL2kudGVzdCh0ZXh0KSkgcmV0dXJuICdObyBwdWxsIHJlcXVlc3QgZm9yIHRoaXMgYnJhbmNoLic7XG4gIHJldHVybiB0ZXh0LnNwbGl0KCdcXG4nKS5zbGljZSgwLCAzKS5qb2luKCdcXG4nKSB8fCBgJHtjbWR9IGZhaWxlZC5gO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbGlzdFB1bGxzKGM6IEdoQ29udGV4dCwgc3RhdGU6IFByU3RhdGUsIGxpbWl0OiBudW1iZXIpOiBQcm9taXNlPFB1bGxTdW1tYXJ5W10+IHtcbiAgcmV0dXJuIHJ1bihjLmdoUGF0aCwgWydwcicsICdsaXN0JywgJy0tc3RhdGUnLCBzdGF0ZSwgJy0tbGltaXQnLCBTdHJpbmcobGltaXQpLCAnLS1qc29uJywgTElTVF9GSUVMRFNdLCBjLmN3ZCkudGhlbihwYXJzZVB1bGxzKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldFB1bGwoYzogR2hDb250ZXh0LCBudW1iZXI6IG51bWJlcik6IFByb21pc2U8UHVsbERldGFpbD4ge1xuICByZXR1cm4gcnVuKGMuZ2hQYXRoLCBbJ3ByJywgJ3ZpZXcnLCBTdHJpbmcobnVtYmVyKSwgJy0tanNvbicsIFZJRVdfRklFTERTXSwgYy5jd2QpLnRoZW4ocGFyc2VQdWxsKTtcbn1cblxuLyoqIFRoZSBwdWxsIHJlcXVlc3Qgb2YgdGhlIGNoZWNrZWQtb3V0IGJyYW5jaCwgb3IgbnVsbCB3aGVuIGl0IGhhcyBub25lLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGN1cnJlbnRQdWxsKGM6IEdoQ29udGV4dCk6IFByb21pc2U8UHVsbFN1bW1hcnkgfCBudWxsPiB7XG4gIHRyeSB7XG4gICAgY29uc3Qgb3V0ID0gYXdhaXQgcnVuKGMuZ2hQYXRoLCBbJ3ByJywgJ3ZpZXcnLCAnLS1qc29uJywgTElTVF9GSUVMRFNdLCBjLmN3ZCk7XG4gICAgcmV0dXJuIHBhcnNlUHVsbHMoYFske291dH1dYClbMF0gPz8gbnVsbDtcbiAgfSBjYXRjaCAoZSkge1xuICAgIGlmICgvTm8gcHVsbCByZXF1ZXN0IGZvciB0aGlzIGJyYW5jaC8udGVzdCgoZSBhcyBFcnJvcikubWVzc2FnZSkpIHJldHVybiBudWxsO1xuICAgIHRocm93IGU7XG4gIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGxpc3RDb21taXRzKGM6IEdoQ29udGV4dCwgbGltaXQ6IG51bWJlcik6IFByb21pc2U8Q29tbWl0U3VtbWFyeVtdPiB7XG4gIGNvbnN0IGZvcm1hdCA9IFsnJUgnLCAnJWgnLCAnJWFuJywgJyVhSScsICclcyddLmpvaW4oU0VQKTtcbiAgcmV0dXJuIHJ1bignZ2l0JywgWydsb2cnLCBgLW4ke2xpbWl0fWAsIGAtLWZvcm1hdD0ke2Zvcm1hdH1gXSwgYy5jd2QpLnRoZW4ocGFyc2VDb21taXRzKTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGdldENvbW1pdChjOiBHaENvbnRleHQsIHNoYTogc3RyaW5nKTogUHJvbWlzZTxDb21taXREZXRhaWw+IHtcbiAgY29uc3QgZm9ybWF0ID0gWyclSCcsICclaCcsICclYW4nLCAnJWFlJywgJyVhSScsICclQiddLmpvaW4oU0VQKTtcbiAgY29uc3QgW3Nob3csIHN0YXRdID0gYXdhaXQgUHJvbWlzZS5hbGwoW1xuICAgIHJ1bignZ2l0JywgWydzaG93JywgJy1zJywgYC0tZm9ybWF0PSR7Zm9ybWF0fWAsIHNoYV0sIGMuY3dkKSxcbiAgICBydW4oJ2dpdCcsIFsnc2hvdycsICctLXN0YXQnLCAnLS1mb3JtYXQ9Jywgc2hhXSwgYy5jd2QpLFxuICBdKTtcbiAgcmV0dXJuIHBhcnNlQ29tbWl0RGV0YWlsKHNob3csIHN0YXQpO1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gY3VycmVudEJyYW5jaChjOiBHaENvbnRleHQpOiBQcm9taXNlPHN0cmluZz4ge1xuICByZXR1cm4gKGF3YWl0IHJ1bignZ2l0JywgWydyZXYtcGFyc2UnLCAnLS1hYmJyZXYtcmVmJywgJ0hFQUQnXSwgYy5jd2QpKS50cmltKCk7XG59XG4iLCAiLy8gVHVybnMgdGhlIG91dHB1dCBvZiBgZ2hgIGFuZCBgZ2l0YCBpbnRvIHBsYWluIG9iamVjdHMuIE5vIE9ic2lkaWFuIG9yIEhlbGVuaXRlIGltcG9ydHMsIHNvIHRoZSB0ZXN0cyBydW4gdW5kZXIgTm9kZS5cblxuZXhwb3J0IHR5cGUgUHJTdGF0ZSA9ICdvcGVuJyB8ICdjbG9zZWQnIHwgJ21lcmdlZCcgfCAnYWxsJztcblxuZXhwb3J0IGludGVyZmFjZSBQdWxsU3VtbWFyeSB7XG4gIG51bWJlcjogbnVtYmVyO1xuICB0aXRsZTogc3RyaW5nO1xuICBzdGF0ZTogc3RyaW5nO1xuICBpc0RyYWZ0OiBib29sZWFuO1xuICBhdXRob3I6IHN0cmluZztcbiAgdXBkYXRlZEF0OiBzdHJpbmc7XG4gIGhlYWRSZWZOYW1lOiBzdHJpbmc7XG4gIHVybDogc3RyaW5nO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFB1bGxEZXRhaWwgZXh0ZW5kcyBQdWxsU3VtbWFyeSB7XG4gIGJvZHk6IHN0cmluZztcbiAgYmFzZVJlZk5hbWU6IHN0cmluZztcbiAgY3JlYXRlZEF0OiBzdHJpbmc7XG4gIGFkZGl0aW9uczogbnVtYmVyO1xuICBkZWxldGlvbnM6IG51bWJlcjtcbiAgY2hhbmdlZEZpbGVzOiBudW1iZXI7XG4gIHJldmlld0RlY2lzaW9uOiBzdHJpbmc7XG4gIGxhYmVsczogc3RyaW5nW107XG4gIGNvbW1lbnRzOiB7IGF1dGhvcjogc3RyaW5nOyBjcmVhdGVkQXQ6IHN0cmluZzsgYm9keTogc3RyaW5nIH1bXTtcbiAgY2hlY2tzOiB7IG5hbWU6IHN0cmluZzsgY29uY2x1c2lvbjogc3RyaW5nIH1bXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBDb21taXRTdW1tYXJ5IHtcbiAgc2hhOiBzdHJpbmc7XG4gIHNob3J0OiBzdHJpbmc7XG4gIGF1dGhvcjogc3RyaW5nO1xuICBkYXRlOiBzdHJpbmc7XG4gIHN1YmplY3Q6IHN0cmluZztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBDb21taXREZXRhaWwge1xuICBzaGE6IHN0cmluZztcbiAgc2hvcnQ6IHN0cmluZztcbiAgYXV0aG9yOiBzdHJpbmc7XG4gIGVtYWlsOiBzdHJpbmc7XG4gIGRhdGU6IHN0cmluZztcbiAgc3ViamVjdDogc3RyaW5nO1xuICBib2R5OiBzdHJpbmc7XG4gIHN0YXQ6IHN0cmluZztcbn1cblxuLyoqIFRoZSBmaWVsZCBzZXBhcmF0b3IgZ2l0J3MgYC0tZm9ybWF0YCBvdXRwdXQgdXNlcyAoQVNDSUkgdW5pdCBzZXBhcmF0b3IsIG5ldmVyIGluIGEgY29tbWl0IG1lc3NhZ2UgaW4gcHJhY3RpY2UpLiAqL1xuZXhwb3J0IGNvbnN0IFNFUCA9ICdcXHgxZic7XG5cbmZ1bmN0aW9uIGxpc3QocmF3OiB1bmtub3duLCB3aGF0OiBzdHJpbmcpOiBhbnlbXSB7XG4gIGlmICghQXJyYXkuaXNBcnJheShyYXcpKSB0aHJvdyBuZXcgRXJyb3IoYCR7d2hhdH0gZGlkIG5vdCByZXR1cm4gYSBsaXN0LmApO1xuICByZXR1cm4gcmF3O1xufVxuXG5mdW5jdGlvbiB0b1B1bGxTdW1tYXJ5KHI6IGFueSk6IFB1bGxTdW1tYXJ5IHtcbiAgcmV0dXJuIHtcbiAgICBudW1iZXI6IE51bWJlcihyLm51bWJlciksXG4gICAgdGl0bGU6IFN0cmluZyhyLnRpdGxlID8/ICcnKSxcbiAgICBzdGF0ZTogU3RyaW5nKHIuc3RhdGUgPz8gJycpLFxuICAgIGlzRHJhZnQ6IEJvb2xlYW4oci5pc0RyYWZ0KSxcbiAgICBhdXRob3I6IFN0cmluZyhyLmF1dGhvcj8ubG9naW4gPz8gJycpLFxuICAgIHVwZGF0ZWRBdDogU3RyaW5nKHIudXBkYXRlZEF0ID8/ICcnKSxcbiAgICBoZWFkUmVmTmFtZTogU3RyaW5nKHIuaGVhZFJlZk5hbWUgPz8gJycpLFxuICAgIHVybDogU3RyaW5nKHIudXJsID8/ICcnKSxcbiAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlUHVsbHMoanNvbjogc3RyaW5nKTogUHVsbFN1bW1hcnlbXSB7XG4gIHJldHVybiBsaXN0KEpTT04ucGFyc2UoanNvbiksICdnaCBwciBsaXN0JykubWFwKHRvUHVsbFN1bW1hcnkpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VQdWxsKGpzb246IHN0cmluZyk6IFB1bGxEZXRhaWwge1xuICBjb25zdCByID0gSlNPTi5wYXJzZShqc29uKTtcbiAgcmV0dXJuIHtcbiAgICAuLi50b1B1bGxTdW1tYXJ5KHIpLFxuICAgIGJvZHk6IFN0cmluZyhyLmJvZHkgPz8gJycpLFxuICAgIGJhc2VSZWZOYW1lOiBTdHJpbmcoci5iYXNlUmVmTmFtZSA/PyAnJyksXG4gICAgY3JlYXRlZEF0OiBTdHJpbmcoci5jcmVhdGVkQXQgPz8gJycpLFxuICAgIGFkZGl0aW9uczogTnVtYmVyKHIuYWRkaXRpb25zID8/IDApLFxuICAgIGRlbGV0aW9uczogTnVtYmVyKHIuZGVsZXRpb25zID8/IDApLFxuICAgIGNoYW5nZWRGaWxlczogTnVtYmVyKHIuY2hhbmdlZEZpbGVzID8/IDApLFxuICAgIHJldmlld0RlY2lzaW9uOiBTdHJpbmcoci5yZXZpZXdEZWNpc2lvbiA/PyAnJyksXG4gICAgbGFiZWxzOiBsaXN0KHIubGFiZWxzID8/IFtdLCAnbGFiZWxzJykubWFwKChsKSA9PiBTdHJpbmcobC5uYW1lKSksXG4gICAgY29tbWVudHM6IGxpc3Qoci5jb21tZW50cyA/PyBbXSwgJ2NvbW1lbnRzJykubWFwKChjKSA9PiAoe1xuICAgICAgYXV0aG9yOiBTdHJpbmcoYy5hdXRob3I/LmxvZ2luID8/ICcnKSxcbiAgICAgIGNyZWF0ZWRBdDogU3RyaW5nKGMuY3JlYXRlZEF0ID8/ICcnKSxcbiAgICAgIGJvZHk6IFN0cmluZyhjLmJvZHkgPz8gJycpLFxuICAgIH0pKSxcbiAgICBjaGVja3M6IGxpc3Qoci5zdGF0dXNDaGVja1JvbGx1cCA/PyBbXSwgJ3N0YXR1c0NoZWNrUm9sbHVwJykubWFwKChjKSA9PiAoe1xuICAgICAgbmFtZTogU3RyaW5nKGMubmFtZSA/PyBjLmNvbnRleHQgPz8gJycpLFxuICAgICAgY29uY2x1c2lvbjogU3RyaW5nKGMuY29uY2x1c2lvbiB8fCBjLnN0YXRlIHx8IGMuc3RhdHVzIHx8ICcnKSxcbiAgICB9KSksXG4gIH07XG59XG5cbi8qKiBPdXRwdXQgb2YgYGdpdCBsb2cgLS1wcmV0dHk9Zm9ybWF0OiVIIFNFUCAlaCBTRVAgJWFuIFNFUCAlYUkgU0VQICVzYCwgb25lIGNvbW1pdCBwZXIgbGluZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUNvbW1pdHModGV4dDogc3RyaW5nKTogQ29tbWl0U3VtbWFyeVtdIHtcbiAgcmV0dXJuIHRleHRcbiAgICAuc3BsaXQoJ1xcbicpXG4gICAgLmZpbHRlcigobGluZSkgPT4gbGluZS5sZW5ndGggPiAwKVxuICAgIC5tYXAoKGxpbmUpID0+IHtcbiAgICAgIGNvbnN0IFtzaGEsIHNob3J0LCBhdXRob3IsIGRhdGUsIC4uLnJlc3RdID0gbGluZS5zcGxpdChTRVApO1xuICAgICAgcmV0dXJuIHsgc2hhLCBzaG9ydCwgYXV0aG9yLCBkYXRlLCBzdWJqZWN0OiByZXN0LmpvaW4oU0VQKSB9O1xuICAgIH0pO1xufVxuXG4vKiogYHNob3dgIGlzIGBnaXQgc2hvdyAtcyAtLWZvcm1hdD0lSCBTRVAgJWggU0VQICVhbiBTRVAgJWFlIFNFUCAlYUkgU0VQICVCYDsgYHN0YXRgIGlzIGBnaXQgc2hvdyAtLXN0YXQgLS1mb3JtYXQ9YC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUNvbW1pdERldGFpbChzaG93OiBzdHJpbmcsIHN0YXQ6IHN0cmluZyk6IENvbW1pdERldGFpbCB7XG4gIGNvbnN0IFtzaGEsIHNob3J0LCBhdXRob3IsIGVtYWlsLCBkYXRlLCAuLi5tZXNzYWdlXSA9IHNob3cuc3BsaXQoU0VQKTtcbiAgY29uc3QgW3N1YmplY3QsIC4uLmJvZHldID0gbWVzc2FnZS5qb2luKFNFUCkudHJpbSgpLnNwbGl0KCdcXG4nKTtcbiAgcmV0dXJuIHtcbiAgICBzaGEsXG4gICAgc2hvcnQsXG4gICAgYXV0aG9yLFxuICAgIGVtYWlsLFxuICAgIGRhdGUsXG4gICAgc3ViamVjdDogc3ViamVjdCA/PyAnJyxcbiAgICBib2R5OiBib2R5LmpvaW4oJ1xcbicpLnRyaW0oKSxcbiAgICBzdGF0OiBzdGF0LnRyaW0oKSxcbiAgfTtcbn1cbiIsICIvLyBPbmUgY2FjaGUgb3ZlciBnaC50cyBmb3IgdGhlIHZpZXcsIHRoZSB3aWRnZXRzIGFuZCB0aGUgc3RhdHVzIGJhci4gS2V5ZWQgYnkgcmVwb3NpdG9yeSBmb2xkZXIsXG4vLyBkZS1kdXBsaWNhdGVzIGNhbGxzIGluIGZsaWdodCBhbmQgdGVsbHMgc3Vic2NyaWJlcnMgd2hlbiBkYXRhIGNoYW5nZXMuXG5pbXBvcnQgKiBhcyBnaCBmcm9tICcuL2doJztcbmltcG9ydCB0eXBlIHsgR2hDb250ZXh0IH0gZnJvbSAnLi9naCc7XG5pbXBvcnQgdHlwZSB7IENvbW1pdERldGFpbCwgQ29tbWl0U3VtbWFyeSwgUHJTdGF0ZSwgUHVsbERldGFpbCwgUHVsbFN1bW1hcnkgfSBmcm9tICcuL3BhcnNlJztcblxuLyoqIFRoZSBjYWxscyB0aGUgc3RvcmUgbWFrZXM7IHRlc3RzIGdpdmUgaXQgZmFrZXMuICovXG5leHBvcnQgaW50ZXJmYWNlIFNvdXJjZSB7XG4gIGxpc3RQdWxsczogdHlwZW9mIGdoLmxpc3RQdWxscztcbiAgZ2V0UHVsbDogdHlwZW9mIGdoLmdldFB1bGw7XG4gIGN1cnJlbnRQdWxsOiB0eXBlb2YgZ2guY3VycmVudFB1bGw7XG4gIGxpc3RDb21taXRzOiB0eXBlb2YgZ2gubGlzdENvbW1pdHM7XG4gIGdldENvbW1pdDogdHlwZW9mIGdoLmdldENvbW1pdDtcbiAgY3VycmVudEJyYW5jaDogdHlwZW9mIGdoLmN1cnJlbnRCcmFuY2g7XG59XG5cbmludGVyZmFjZSBFbnRyeSB7XG4gIGRhdGE/OiB1bmtub3duO1xuICBhdDogbnVtYmVyO1xuICBwcm9taXNlPzogUHJvbWlzZTx1bmtub3duPjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBGZXRjaE9wdGlvbnMge1xuICAvKiogU2tpcCB0aGUgY2FjaGUgYW5kIGZldGNoIGFnYWluLiAqL1xuICBmb3JjZT86IGJvb2xlYW47XG59XG5cbmV4cG9ydCBjb25zdCBGUkVTSF9NUyA9IDMwXzAwMDtcblxuZXhwb3J0IGNsYXNzIEdpdGh1YlN0b3JlIHtcbiAgcHJpdmF0ZSBlbnRyaWVzID0gbmV3IE1hcDxzdHJpbmcsIEVudHJ5PigpO1xuICBwcml2YXRlIGxpc3RlbmVycyA9IG5ldyBTZXQ8KCkgPT4gdm9pZD4oKTtcblxuICBjb25zdHJ1Y3Rvcihwcml2YXRlIHNvdXJjZTogU291cmNlID0gZ2gsIHByaXZhdGUgbm93OiAoKSA9PiBudW1iZXIgPSBEYXRlLm5vdykge31cblxuICAvKiogQ2FsbHMgYGZuYCB3aGVuZXZlciBjYWNoZWQgZGF0YSBjaGFuZ2VzLiBSZXR1cm5zIHRoZSBmdW5jdGlvbiB0aGF0IHN0b3BzIGl0LiAqL1xuICBzdWJzY3JpYmUoZm46ICgpID0+IHZvaWQpOiAoKSA9PiB2b2lkIHtcbiAgICB0aGlzLmxpc3RlbmVycy5hZGQoZm4pO1xuICAgIHJldHVybiAoKSA9PiB2b2lkIHRoaXMubGlzdGVuZXJzLmRlbGV0ZShmbik7XG4gIH1cblxuICBnZXRQdWxscyhjOiBHaENvbnRleHQsIHN0YXRlOiBQclN0YXRlLCBsaW1pdDogbnVtYmVyLCBvPzogRmV0Y2hPcHRpb25zKTogUHJvbWlzZTxQdWxsU3VtbWFyeVtdPiB7XG4gICAgcmV0dXJuIHRoaXMubG9hZChjLCBgcHVsbHM6JHtzdGF0ZX06JHtsaW1pdH1gLCAoKSA9PiB0aGlzLnNvdXJjZS5saXN0UHVsbHMoYywgc3RhdGUsIGxpbWl0KSwgbyk7XG4gIH1cblxuICBnZXRDb21taXRzKGM6IEdoQ29udGV4dCwgbGltaXQ6IG51bWJlciwgbz86IEZldGNoT3B0aW9ucyk6IFByb21pc2U8Q29tbWl0U3VtbWFyeVtdPiB7XG4gICAgcmV0dXJuIHRoaXMubG9hZChjLCBgY29tbWl0czoke2xpbWl0fWAsICgpID0+IHRoaXMuc291cmNlLmxpc3RDb21taXRzKGMsIGxpbWl0KSwgbyk7XG4gIH1cblxuICBnZXRQdWxsKGM6IEdoQ29udGV4dCwgbnVtYmVyOiBudW1iZXIsIG8/OiBGZXRjaE9wdGlvbnMpOiBQcm9taXNlPFB1bGxEZXRhaWw+IHtcbiAgICByZXR1cm4gdGhpcy5sb2FkKGMsIGBwdWxsOiR7bnVtYmVyfWAsICgpID0+IHRoaXMuc291cmNlLmdldFB1bGwoYywgbnVtYmVyKSwgbyk7XG4gIH1cblxuICBnZXRDb21taXQoYzogR2hDb250ZXh0LCBzaGE6IHN0cmluZywgbz86IEZldGNoT3B0aW9ucyk6IFByb21pc2U8Q29tbWl0RGV0YWlsPiB7XG4gICAgcmV0dXJuIHRoaXMubG9hZChjLCBgY29tbWl0OiR7c2hhfWAsICgpID0+IHRoaXMuc291cmNlLmdldENvbW1pdChjLCBzaGEpLCBvKTtcbiAgfVxuXG4gIC8qKiBUaGUgcHVsbCByZXF1ZXN0IG9mIHRoZSBjaGVja2VkLW91dCBicmFuY2gsIG9yIG51bGwuICovXG4gIGN1cnJlbnRQdWxsKGM6IEdoQ29udGV4dCwgbz86IEZldGNoT3B0aW9ucyk6IFByb21pc2U8UHVsbFN1bW1hcnkgfCBudWxsPiB7XG4gICAgcmV0dXJuIHRoaXMubG9hZChjLCAnY3VycmVudC1wdWxsJywgKCkgPT4gdGhpcy5zb3VyY2UuY3VycmVudFB1bGwoYyksIG8pO1xuICB9XG5cbiAgY3VycmVudEJyYW5jaChjOiBHaENvbnRleHQsIG8/OiBGZXRjaE9wdGlvbnMpOiBQcm9taXNlPHN0cmluZz4ge1xuICAgIHJldHVybiB0aGlzLmxvYWQoYywgJ2JyYW5jaCcsICgpID0+IHRoaXMuc291cmNlLmN1cnJlbnRCcmFuY2goYyksIG8pO1xuICB9XG5cbiAgLyoqIFRoZSBjYWNoZWQgdmFsdWUsIHdpdGhvdXQgZmV0Y2hpbmcuICovXG4gIHBlZWs8VD4oYzogR2hDb250ZXh0LCBrZXk6IHN0cmluZyk6IFQgfCB1bmRlZmluZWQge1xuICAgIHJldHVybiB0aGlzLmVudHJpZXMuZ2V0KHRoaXMua2V5T2YoYywga2V5KSk/LmRhdGEgYXMgVCB8IHVuZGVmaW5lZDtcbiAgfVxuXG4gIC8qKiBGb3JnZXRzIHdoYXQgaXMgY2FjaGVkIGZvciBhIHJlcG9zaXRvcnkgZm9sZGVyIChhbGwgZm9sZGVycyB3aGVuIG5vbmUgaXMgZ2l2ZW4pIGFuZCBub3RpZmllcy4gKi9cbiAgaW52YWxpZGF0ZShjPzogR2hDb250ZXh0KTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBrIG9mIFsuLi50aGlzLmVudHJpZXMua2V5cygpXSkge1xuICAgICAgaWYgKCFjIHx8IGsuc3RhcnRzV2l0aChgJHtjLmN3ZH1cXG5gKSkgdGhpcy5lbnRyaWVzLmRlbGV0ZShrKTtcbiAgICB9XG4gICAgdGhpcy5ub3RpZnkoKTtcbiAgfVxuXG4gIHByaXZhdGUga2V5T2YoYzogR2hDb250ZXh0LCBrZXk6IHN0cmluZyk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGAke2MuY3dkfVxcbiR7a2V5fWA7XG4gIH1cblxuICBwcml2YXRlIGxvYWQ8VD4oYzogR2hDb250ZXh0LCBrZXk6IHN0cmluZywgZmV0Y2g6ICgpID0+IFByb21pc2U8VD4sIG8/OiBGZXRjaE9wdGlvbnMpOiBQcm9taXNlPFQ+IHtcbiAgICBjb25zdCBpZCA9IHRoaXMua2V5T2YoYywga2V5KTtcbiAgICBjb25zdCBoaXQgPSB0aGlzLmVudHJpZXMuZ2V0KGlkKTtcbiAgICBpZiAoaGl0Py5wcm9taXNlKSByZXR1cm4gaGl0LnByb21pc2UgYXMgUHJvbWlzZTxUPjtcbiAgICBpZiAoaGl0ICYmICFvPy5mb3JjZSAmJiB0aGlzLm5vdygpIC0gaGl0LmF0IDwgRlJFU0hfTVMpIHJldHVybiBQcm9taXNlLnJlc29sdmUoaGl0LmRhdGEgYXMgVCk7XG4gICAgY29uc3QgZW50cnk6IEVudHJ5ID0geyBkYXRhOiBoaXQ/LmRhdGEsIGF0OiBoaXQ/LmF0ID8/IDAgfTtcbiAgICBjb25zdCBwcm9taXNlID0gZmV0Y2goKS50aGVuKFxuICAgICAgKGRhdGEpID0+IHtcbiAgICAgICAgdGhpcy5lbnRyaWVzLnNldChpZCwgeyBkYXRhLCBhdDogdGhpcy5ub3coKSB9KTtcbiAgICAgICAgdGhpcy5ub3RpZnkoKTtcbiAgICAgICAgcmV0dXJuIGRhdGE7XG4gICAgICB9LFxuICAgICAgKGVycjogdW5rbm93bikgPT4ge1xuICAgICAgICAvLyBLZWVwIHRoZSBsYXN0IGdvb2QgZGF0YTsgYSBmYWlsdXJlIGlzIG5vdCBjYWNoZWQuXG4gICAgICAgIGlmIChlbnRyeS5kYXRhID09PSB1bmRlZmluZWQpIHRoaXMuZW50cmllcy5kZWxldGUoaWQpO1xuICAgICAgICBlbHNlIHRoaXMuZW50cmllcy5zZXQoaWQsIHsgZGF0YTogZW50cnkuZGF0YSwgYXQ6IGVudHJ5LmF0IH0pO1xuICAgICAgICB0aHJvdyBlcnI7XG4gICAgICB9LFxuICAgICk7XG4gICAgZW50cnkucHJvbWlzZSA9IHByb21pc2U7XG4gICAgdGhpcy5lbnRyaWVzLnNldChpZCwgZW50cnkpO1xuICAgIHJldHVybiBwcm9taXNlO1xuICB9XG5cbiAgcHJpdmF0ZSBub3RpZnkoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBmbiBvZiBbLi4udGhpcy5saXN0ZW5lcnNdKSBmbigpO1xuICB9XG59XG5cbi8qKiBUaGUgc3RvcmUgdGhlIHdob2xlIHBsdWdpbiBzaGFyZXMuICovXG5leHBvcnQgY29uc3Qgc3RvcmUgPSBuZXcgR2l0aHViU3RvcmUoKTtcbiIsICIvLyBUaGUgb25lIGBnaXRodWJgIHZpZXc6IHB1bGwgcmVxdWVzdCBsaXN0LCBjb21taXQgbGlzdCwgYSBwdWxsIHJlcXVlc3QsIGEgY29tbWl0LiBUaGUgc2NyZWVuIGlzIHRoZSB2aWV3IHN0YXRlLCBzb1xuLy8gZXZlcnkgbW92ZSBpcyBgbGVhZi5zZXRWaWV3U3RhdGVgIGFuZCBCYWNrIGFuZCBGb3J3YXJkIHdhbGsgaXQuIEEgcmVmcmVzaCBvbmx5IHJlZHJhd3M7IGl0IG5ldmVyIGFkZHMgYSBzdGVwLlxuaW1wb3J0IHsgQ29tcG9uZW50LCBJdGVtVmlldywgTWFya2Rvd25SZW5kZXJlciwgdHlwZSBNZW51LCB0eXBlIFZpZXdTdGF0ZVJlc3VsdCwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgdHlwZSBHaXRodWJQbHVnaW4gZnJvbSAnLi4vbWFpbic7XG5pbXBvcnQgeyBnaENvbnRleHQgfSBmcm9tICcuLi9jb250ZXh0JztcbmltcG9ydCB7IFZJRVdfR0lUSFVCLCBpc0luU2lkZVBhbmVsLCBvcGVuR2l0aHViLCBvcGVuSW5TaWRlYmFyLCBwYXJzZVN0YXRlLCB0eXBlIEdpdGh1YlN0YXRlIH0gZnJvbSAnLi4vbmF2JztcbmltcG9ydCB7IHN0b3JlIH0gZnJvbSAnLi4vc3RvcmUnO1xuaW1wb3J0IHR5cGUgeyBDb21taXRTdW1tYXJ5LCBQdWxsU3VtbWFyeSB9IGZyb20gJy4uL3BhcnNlJztcbmltcG9ydCB7IGRyYXdDb21taXRzLCBkcmF3UHVsbHMgfSBmcm9tICcuLi9zY3JlZW5zL2xpc3RzJztcbmltcG9ydCB7IGRyYXdJdGVtLCBpdGVtVG9vbGJhciwgdHlwZSBJdGVtIH0gZnJvbSAnLi4vc2NyZWVucy9kZXRhaWwnO1xuaW1wb3J0IHsgZHJhd1Rvb2xiYXIgfSBmcm9tICcuL3Rvb2xiYXInO1xuaW1wb3J0IHR5cGUgeyBTY3JlZW5FbnYgfSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB7IHJlcG9VcmwsIHNjcmVlbktleSwgdGl0bGVPZiB9IGZyb20gJy4vaGVscGVycyc7XG5cbnR5cGUgRGF0YSA9IFB1bGxTdW1tYXJ5W10gfCBDb21taXRTdW1tYXJ5W10gfCBJdGVtO1xuXG5leHBvcnQgY2xhc3MgR2l0aHViVmlldyBleHRlbmRzIEl0ZW1WaWV3IHtcbiAgcHJpdmF0ZSBzdGF0ZTogR2l0aHViU3RhdGUgPSB7IHNjcmVlbjogJ3B1bGxzJyB9O1xuICBwcml2YXRlIGRhdGE6IERhdGEgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBsb2FkaW5nID0gZmFsc2U7XG4gIHByaXZhdGUgZXJyb3IgPSAnJztcbiAgcHJpdmF0ZSBzZXEgPSAwO1xuICBwcml2YXRlIHJlcG8gPSAnJztcbiAgcHJpdmF0ZSBjb21wYWN0ID0gZmFsc2U7XG4gIHByaXZhdGUgd2F0Y2g6IHsgcmVmcmVzaCgpOiB2b2lkOyBzdG9wKCk6IHZvaWQ7IHBhbmU6IHsgY29tcGFjdDogYm9vbGVhbiB9IH0gfCBudWxsID0gbnVsbDtcbiAgLyoqIFNjcm9sbCBwb3NpdGlvbnMgYnkgc2NyZWVuIGFuZCBhcmVhLCBrZXB0IGFjcm9zcyBhIHJlZHJhdyBhbmQgYWNyb3NzIEJhY2suICovXG4gIHByaXZhdGUgc2Nyb2xscyA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG4gIHByaXZhdGUgYXJlYXM6IHsgZWw6IEhUTUxFbGVtZW50OyBrZXk6IHN0cmluZyB9W10gPSBbXTtcbiAgcHJpdmF0ZSBtYXJrZG93biA9IG5ldyBDb21wb25lbnQoKTtcbiAgcHJpdmF0ZSBtZDogU2NyZWVuRW52WydtZCddID0gKHBhcmVudCwgdGV4dCkgPT4ge1xuICAgIHZvaWQgTWFya2Rvd25SZW5kZXJlci5yZW5kZXIodGhpcy5hcHAsIHRleHQsIHBhcmVudCwgJycsIHRoaXMubWFya2Rvd24pO1xuICB9O1xuXG4gIGNvbnN0cnVjdG9yKGxlYWY6IFdvcmtzcGFjZUxlYWYsIHByaXZhdGUgcGx1Z2luOiBHaXRodWJQbHVnaW4pIHtcbiAgICBzdXBlcihsZWFmKTtcbiAgfVxuXG4gIGdldFZpZXdUeXBlKCk6IHN0cmluZyB7IHJldHVybiBWSUVXX0dJVEhVQjsgfVxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcgeyByZXR1cm4gdGl0bGVPZih0aGlzLnN0YXRlKTsgfVxuICBnZXRJY29uKCk6IHN0cmluZyB7IHJldHVybiAnZ2l0LXB1bGwtcmVxdWVzdCc7IH1cblxuICBnZXRTdGF0ZSgpOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB7XG4gICAgcmV0dXJuIHsgLi4udGhpcy5zdGF0ZSB9O1xuICB9XG5cbiAgYXN5bmMgc2V0U3RhdGUoc3RhdGU6IHVua25vd24sIHJlc3VsdDogVmlld1N0YXRlUmVzdWx0KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5zdGF0ZSA9IHBhcnNlU3RhdGUoc3RhdGUpO1xuICAgIHRoaXMuZGF0YSA9IG51bGw7XG4gICAgdGhpcy5lcnJvciA9ICcnO1xuICAgIC8vIEEgc2NyZWVuIGNoYW5nZSBpcyBhIGhpc3Rvcnkgc3RlcDsgYSByZWZyZXNoIG5ldmVyIGNvbWVzIHRocm91Z2ggaGVyZS5cbiAgICByZXN1bHQuaGlzdG9yeSA9IHRydWU7XG4gICAgYXdhaXQgc3VwZXIuc2V0U3RhdGUoc3RhdGUsIHJlc3VsdCk7XG4gICAgdGhpcy5kcmF3KCk7XG4gICAgdm9pZCB0aGlzLmxvYWQoZmFsc2UpO1xuICB9XG5cbiAgYXN5bmMgb25PcGVuKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuYWRkQ2hpbGQodGhpcy5tYXJrZG93bik7XG4gICAgdGhpcy5jb250ZW50RWwuYWRkQ2xhc3MoJ2dpdGh1Yi12aWV3Jyk7XG4gICAgdGhpcy53YXRjaCA9IHVpLndhdGNoUGFuZSh0aGlzLmNvbnRlbnRFbCwgKCkgPT4gdGhpcy5kcmF3KCkpO1xuICAgIHRoaXMuY29tcGFjdCA9IHRoaXMud2F0Y2gucGFuZS5jb21wYWN0O1xuICAgIHRoaXMucmVnaXN0ZXIoc3RvcmUuc3Vic2NyaWJlKCgpID0+IHZvaWQgdGhpcy5sb2FkKGZhbHNlKSkpO1xuICAgIHRoaXMuZHJhdygpO1xuICAgIHZvaWQgdGhpcy5sb2FkKGZhbHNlKTtcbiAgfVxuXG4gIG9uUGFuZU1lbnUobWVudTogTWVudSwgc291cmNlOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBjb25zdCBpblNpZGUgPSBpc0luU2lkZVBhbmVsKHRoaXMuYXBwLCB0aGlzLmxlYWYpO1xuICAgIG1lbnUuYWRkSXRlbSgoaSkgPT5cbiAgICAgIGkuc2V0VGl0bGUoaW5TaWRlID8gJ09wZW4gaW4gbWFpbiBhcmVhJyA6ICdPcGVuIGluIHJpZ2h0IHNpZGViYXInKS5zZXRJY29uKGluU2lkZSA/ICdtYXhpbWl6ZS0yJyA6ICdwYW5lbC1yaWdodCcpLm9uQ2xpY2soKCkgPT4ge1xuICAgICAgICBpZiAoaW5TaWRlKSB2b2lkIG9wZW5HaXRodWIodGhpcy5hcHAsIHRoaXMuc3RhdGUpLnRoZW4oKCkgPT4gdGhpcy5sZWFmLmRldGFjaCgpKTtcbiAgICAgICAgZWxzZSB2b2lkIG9wZW5JblNpZGViYXIodGhpcy5hcHAsIHRoaXMubGVhZik7XG4gICAgICB9KSxcbiAgICApO1xuICAgIHN1cGVyLm9uUGFuZU1lbnUobWVudSwgc291cmNlKTtcbiAgfVxuXG4gIG9uUmVzaXplKCk6IHZvaWQge1xuICAgIHRoaXMud2F0Y2g/LnJlZnJlc2goKTtcbiAgfVxuXG4gIG9uQ2xvc2UoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy53YXRjaD8uc3RvcCgpO1xuICAgIHJldHVybiBQcm9taXNlLnJlc29sdmUoKTtcbiAgfVxuXG4gIC8qKiBGZXRjaGVzIHRoZSBzY3JlZW4ncyBkYXRhLiBgZm9yY2VgIHNraXBzIHRoZSBzaGFyZWQgY2FjaGUgKHRoZSBSZWZyZXNoIGJ1dHRvbikuICovXG4gIGFzeW5jIGxvYWQoZm9yY2UgPSB0cnVlKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgcyA9IHRoaXMuc3RhdGU7XG4gICAgY29uc3Qgc2VxID0gKyt0aGlzLnNlcTtcbiAgICB0aGlzLmxvYWRpbmcgPSAhdGhpcy5kYXRhIHx8IGZvcmNlO1xuICAgIGlmIChmb3JjZSkgdGhpcy5lcnJvciA9ICcnO1xuICAgIGlmIChmb3JjZSkgdGhpcy5kcmF3KCk7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGN0eCA9IGdoQ29udGV4dCh0aGlzLmFwcCwgdGhpcy5wbHVnaW4uc2V0dGluZ3MpO1xuICAgICAgY29uc3QgeyBwclN0YXRlLCBwckxpbWl0LCBjb21taXRMaW1pdCB9ID0gdGhpcy5wbHVnaW4uc2V0dGluZ3M7XG4gICAgICBjb25zdCBvID0geyBmb3JjZSB9O1xuICAgICAgbGV0IGRhdGE6IERhdGE7XG4gICAgICBpZiAocy5zY3JlZW4gPT09ICdwdWxscycpIGRhdGEgPSBhd2FpdCBzdG9yZS5nZXRQdWxscyhjdHgsIHByU3RhdGUsIHByTGltaXQsIG8pO1xuICAgICAgZWxzZSBpZiAocy5zY3JlZW4gPT09ICdjb21taXRzJykgZGF0YSA9IGF3YWl0IHN0b3JlLmdldENvbW1pdHMoY3R4LCBjb21taXRMaW1pdCwgbyk7XG4gICAgICBlbHNlIGlmIChzLnNjcmVlbiA9PT0gJ3B1bGwnKSBkYXRhID0geyBraW5kOiAncHVsbCcsIGRhdGE6IGF3YWl0IHN0b3JlLmdldFB1bGwoY3R4LCBzLm51bWJlciEsIG8pIH07XG4gICAgICBlbHNlIGRhdGEgPSB7IGtpbmQ6ICdjb21taXQnLCBkYXRhOiBhd2FpdCBzdG9yZS5nZXRDb21taXQoY3R4LCBzLnNoYSEsIG8pIH07XG4gICAgICBpZiAoc2VxICE9PSB0aGlzLnNlcSkgcmV0dXJuO1xuICAgICAgdGhpcy5kYXRhID0gZGF0YTtcbiAgICAgIHRoaXMuZXJyb3IgPSAnJztcbiAgICAgIHRoaXMucmVwbyA9IHJlcG9VcmwoZGF0YSkgfHwgdGhpcy5yZXBvO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGlmIChzZXEgIT09IHRoaXMuc2VxKSByZXR1cm47XG4gICAgICB0aGlzLmVycm9yID0gKGUgYXMgRXJyb3IpLm1lc3NhZ2U7XG4gICAgfVxuICAgIHRoaXMubG9hZGluZyA9IGZhbHNlO1xuICAgIHRoaXMuZHJhdygpO1xuICB9XG5cbiAgcHJpdmF0ZSBnbyhuZXh0OiBHaXRodWJTdGF0ZSk6IHZvaWQge1xuICAgIHZvaWQgdGhpcy5sZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfR0lUSFVCLCBhY3RpdmU6IHRydWUsIHN0YXRlOiB7IC4uLm5leHQgfSB9KTtcbiAgfVxuXG4gIGRyYXcoKTogdm9pZCB7XG4gICAgdGhpcy5jb21wYWN0ID0gdGhpcy53YXRjaD8ucGFuZS5jb21wYWN0ID8/IHRoaXMuY29tcGFjdDtcbiAgICBmb3IgKGNvbnN0IGEgb2YgdGhpcy5hcmVhcykgdGhpcy5zY3JvbGxzLnNldChhLmtleSwgYS5lbC5zY3JvbGxUb3ApO1xuICAgIHRoaXMuYXJlYXMgPSBbXTtcbiAgICBjb25zdCBlbCA9IHRoaXMuY29udGVudEVsO1xuICAgIGVsLmVtcHR5KCk7XG4gICAgY29uc3QgcyA9IHRoaXMuc3RhdGU7XG4gICAgY29uc3QgaXNMaXN0ID0gcy5zY3JlZW4gPT09ICdwdWxscycgfHwgcy5zY3JlZW4gPT09ICdjb21taXRzJztcbiAgICBjb25zdCBkYXRhID0gdGhpcy5kYXRhO1xuICAgIGNvbnN0IGl0ZW0gPSBkYXRhICYmICFBcnJheS5pc0FycmF5KGRhdGEpID8gZGF0YSA6IG51bGw7XG4gICAgY29uc3QgbGlzdCA9IEFycmF5LmlzQXJyYXkoZGF0YSkgPyBkYXRhIDogbnVsbDtcblxuICAgIGRyYXdUb29sYmFyKGVsLCB7XG4gICAgICBjb21wYWN0OiB0aGlzLmNvbXBhY3QsXG4gICAgICB0YWJzOiBpc0xpc3RcbiAgICAgICAgPyB7XG4gICAgICAgICAgICBhY3RpdmU6IHMuc2NyZWVuIGFzICdwdWxscycgfCAnY29tbWl0cycsXG4gICAgICAgICAgICBwdWxsczogcy5zY3JlZW4gPT09ICdwdWxscycgPyBsaXN0Py5sZW5ndGggOiB1bmRlZmluZWQsXG4gICAgICAgICAgICBjb21taXRzOiBzLnNjcmVlbiA9PT0gJ2NvbW1pdHMnID8gbGlzdD8ubGVuZ3RoIDogdW5kZWZpbmVkLFxuICAgICAgICAgIH1cbiAgICAgICAgOiB1bmRlZmluZWQsXG4gICAgICBpdGVtOiBpdGVtID8gaXRlbVRvb2xiYXIoaXRlbSwgdGhpcy5jb21wYWN0KSA6IHVuZGVmaW5lZCxcbiAgICAgIHVybDogdGhpcy51cmxGb3IoaXRlbSksXG4gICAgICBnbzogKG4pID0+IHRoaXMuZ28obiksXG4gICAgICByZWZyZXNoOiAoKSA9PiB2b2lkIHRoaXMubG9hZCh0cnVlKSxcbiAgICB9KTtcblxuICAgIGNvbnN0IGtleSA9IHNjcmVlbktleShzKTtcbiAgICBjb25zdCBlbnY6IFNjcmVlbkVudiA9IHtcbiAgICAgIGNvbXBhY3Q6IHRoaXMuY29tcGFjdCxcbiAgICAgIG1kOiB0aGlzLm1kLFxuICAgICAgZ286IChuKSA9PiB0aGlzLmdvKG4pLFxuICAgICAgcmV0cnk6ICgpID0+IHZvaWQgdGhpcy5sb2FkKHRydWUpLFxuICAgICAgc2Nyb2xsQXJlYTogKGFyZWEsIG5hbWUpID0+IHRoaXMudHJhY2tTY3JvbGwoYXJlYSwgYCR7a2V5fToke25hbWV9YCksXG4gICAgfTtcbiAgICBjb25zdCBib2R5ID0gZWwuY3JlYXRlRGl2KHsgY2xzOiBgZ2l0aHViLWJvZHkke3RoaXMuY29tcGFjdCA/ICcgaGVsLXBhZ2UgaXMtY29tcGFjdCcgOiAnJ31gIH0pO1xuICAgIGlmIChpc0xpc3QpIGJvZHkuYWRkQ2xhc3MoJ2lzLXNjcm9sbCcpO1xuICAgIGlmICh0aGlzLmVycm9yKSByZXR1cm4gdm9pZCB1aS5lcnJvclN0YXRlKGJvZHksIHRoaXMuZXJyb3IsIGVudi5yZXRyeSwgeyB2YXJpYW50OiAncGFuZScgfSk7XG4gICAgaWYgKCFkYXRhKSB7XG4gICAgICBpZiAodGhpcy5sb2FkaW5nKSB1aS5sb2FkaW5nU3RhdGUoYm9keSwgJ0xvYWRpbmdcdTIwMjYnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKGlzTGlzdCkgdGhpcy50cmFja1Njcm9sbChib2R5LCBgJHtrZXl9Omxpc3RgKTtcbiAgICBpZiAoaXRlbSkgZHJhd0l0ZW0oYm9keSwgaXRlbSwgZW52KTtcbiAgICBlbHNlIGlmIChzLnNjcmVlbiA9PT0gJ3B1bGxzJykgZHJhd1B1bGxzKGJvZHksIGRhdGEgYXMgUHVsbFN1bW1hcnlbXSwgdGhpcy5wbHVnaW4uc2V0dGluZ3MucHJTdGF0ZSwgZW52KTtcbiAgICBlbHNlIGRyYXdDb21taXRzKGJvZHksIGRhdGEgYXMgQ29tbWl0U3VtbWFyeVtdLCBlbnYpO1xuICB9XG5cbiAgcHJpdmF0ZSB0cmFja1Njcm9sbChlbDogSFRNTEVsZW1lbnQsIGtleTogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5hcmVhcy5wdXNoKHsgZWwsIGtleSB9KTtcbiAgICBjb25zdCBzYXZlZCA9IHRoaXMuc2Nyb2xscy5nZXQoa2V5KTtcbiAgICBpZiAoc2F2ZWQpIGVsLnNjcm9sbFRvcCA9IHNhdmVkO1xuICB9XG5cbiAgcHJpdmF0ZSB1cmxGb3IoaXRlbTogSXRlbSB8IG51bGwpOiBzdHJpbmcgfCB1bmRlZmluZWQge1xuICAgIGNvbnN0IHMgPSB0aGlzLnN0YXRlO1xuICAgIGlmIChpdGVtPy5raW5kID09PSAncHVsbCcpIHJldHVybiBpdGVtLmRhdGEudXJsO1xuICAgIGlmICghdGhpcy5yZXBvKSByZXR1cm4gdW5kZWZpbmVkO1xuICAgIGlmIChzLnNjcmVlbiA9PT0gJ3B1bGxzJykgcmV0dXJuIGAke3RoaXMucmVwb30vcHVsbHNgO1xuICAgIGlmIChzLnNjcmVlbiA9PT0gJ2NvbW1pdHMnKSByZXR1cm4gYCR7dGhpcy5yZXBvfS9jb21taXRzYDtcbiAgICBpZiAocy5zY3JlZW4gPT09ICdjb21taXQnKSByZXR1cm4gYCR7dGhpcy5yZXBvfS9jb21taXQvJHtzLnNoYX1gO1xuICAgIHJldHVybiB1bmRlZmluZWQ7XG4gIH1cbn1cbiIsICJpbXBvcnQgdHlwZSB7IEFwcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgU2V0dGluZ3MgfSBmcm9tICcuL3NldHRpbmdzJztcbmltcG9ydCB0eXBlIHsgR2hDb250ZXh0IH0gZnJvbSAnLi9naCc7XG5cbi8qKiBXaGVyZSBgZ2hgIGFuZCBnaXQgcnVuOiB0aGUgcmVwb3NpdG9yeSBmb2xkZXIgZnJvbSB0aGUgc2V0dGluZ3MsIG9yIHRoaXMgdmF1bHQncyBmb2xkZXIuICovXG5leHBvcnQgZnVuY3Rpb24gZ2hDb250ZXh0KGFwcDogQXBwLCBzOiBTZXR0aW5ncyk6IEdoQ29udGV4dCB7XG4gIGNvbnN0IGFkYXB0ZXIgPSBhcHAudmF1bHQuYWRhcHRlciBhcyB7IGdldEJhc2VQYXRoPzogKCkgPT4gc3RyaW5nIH07XG4gIHJldHVybiB7IGN3ZDogcy5yZXBvUGF0aC50cmltKCkgfHwgYWRhcHRlci5nZXRCYXNlUGF0aD8uKCkgfHwgJy4nLCBnaFBhdGg6IHMuZ2hQYXRoLnRyaW0oKSB8fCAnZ2gnIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBhZ28oaXNvOiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCB0ID0gRGF0ZS5wYXJzZShpc28pO1xuICBpZiAoTnVtYmVyLmlzTmFOKHQpKSByZXR1cm4gaXNvO1xuICBjb25zdCBtaW5zID0gTWF0aC5yb3VuZCgoRGF0ZS5ub3coKSAtIHQpIC8gNjBfMDAwKTtcbiAgaWYgKG1pbnMgPCA2MCkgcmV0dXJuIGAke01hdGgubWF4KG1pbnMsIDApfSBtaW4gYWdvYDtcbiAgaWYgKG1pbnMgPCA2MCAqIDI0KSByZXR1cm4gYCR7TWF0aC5yb3VuZChtaW5zIC8gNjApfSBoIGFnb2A7XG4gIGlmIChtaW5zIDwgNjAgKiAyNCAqIDMwKSByZXR1cm4gYCR7TWF0aC5yb3VuZChtaW5zIC8gMTQ0MCl9IGQgYWdvYDtcbiAgcmV0dXJuIG5ldyBEYXRlKHQpLnRvTG9jYWxlRGF0ZVN0cmluZygpO1xufVxuXG4vKiogVG9uZSBvZiBhIFBSIHN0YXRlIG9yIGNoZWNrIGNvbmNsdXNpb24sIGZvciBhIHN0YXR1cyB0ZXh0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHByVG9uZShzdGF0ZTogc3RyaW5nKTogJ3N1Y2Nlc3MnIHwgJ2RhbmdlcicgfCAnYWNjZW50JyB8ICdkZWZhdWx0JyB7XG4gIHN3aXRjaCAoc3RhdGUudG9VcHBlckNhc2UoKSkge1xuICAgIGNhc2UgJ09QRU4nOiByZXR1cm4gJ3N1Y2Nlc3MnO1xuICAgIGNhc2UgJ01FUkdFRCc6IHJldHVybiAnYWNjZW50JztcbiAgICBjYXNlICdDTE9TRUQnOiByZXR1cm4gJ2Rhbmdlcic7XG4gICAgZGVmYXVsdDogcmV0dXJuICdkZWZhdWx0JztcbiAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gY2hlY2tUb25lKGNvbmNsdXNpb246IHN0cmluZyk6ICdzdWNjZXNzJyB8ICdkYW5nZXInIHwgJ3dhcm5pbmcnIHwgJ2RlZmF1bHQnIHtcbiAgY29uc3QgYyA9IGNvbmNsdXNpb24udG9VcHBlckNhc2UoKTtcbiAgaWYgKGMgPT09ICdTVUNDRVNTJykgcmV0dXJuICdzdWNjZXNzJztcbiAgaWYgKFsnRkFJTFVSRScsICdFUlJPUicsICdUSU1FRF9PVVQnLCAnQ0FOQ0VMTEVEJywgJ0FDVElPTl9SRVFVSVJFRCddLmluY2x1ZGVzKGMpKSByZXR1cm4gJ2Rhbmdlcic7XG4gIGlmIChbJ1BFTkRJTkcnLCAnUVVFVUVEJywgJ0lOX1BST0dSRVNTJywgJ05FVVRSQUwnLCAnU0tJUFBFRCcsICdFWFBFQ1RFRCddLmluY2x1ZGVzKGMpKSByZXR1cm4gJ3dhcm5pbmcnO1xuICByZXR1cm4gJ2RlZmF1bHQnO1xufVxuIiwgIi8vIE5hdmlnYXRpb24gc3RhdGUgb2YgdGhlIGBnaXRodWJgIHZpZXcgYW5kIHRoZSBvbmUgaGVscGVyIGV2ZXJ5IHdpZGdldCBhbmQgY29tbWFuZCB1c2VzIHRvIG9wZW4gaXQuXG5pbXBvcnQgdHlwZSB7IEFwcCwgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcblxuZXhwb3J0IGNvbnN0IFZJRVdfR0lUSFVCID0gJ2dpdGh1Yic7XG5cbmV4cG9ydCB0eXBlIEdpdGh1YlNjcmVlbiA9ICdwdWxscycgfCAnY29tbWl0cycgfCAncHVsbCcgfCAnY29tbWl0JztcblxuZXhwb3J0IGludGVyZmFjZSBHaXRodWJTdGF0ZSB7XG4gIHNjcmVlbjogR2l0aHViU2NyZWVuO1xuICAvKiogUHVsbCByZXF1ZXN0IG51bWJlciwgb24gdGhlIGBwdWxsYCBzY3JlZW4uICovXG4gIG51bWJlcj86IG51bWJlcjtcbiAgLyoqIENvbW1pdCBoYXNoLCBvbiB0aGUgYGNvbW1pdGAgc2NyZWVuLiAqL1xuICBzaGE/OiBzdHJpbmc7XG59XG5cbi8qKiBBIHN0YXRlIHJlYWQgZnJvbSBzYXZlZCB2aWV3IHN0YXRlOiBhbnl0aGluZyB1bnVzYWJsZSBiZWNvbWVzIHRoZSBwdWxsIHJlcXVlc3QgbGlzdC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZVN0YXRlKHJhdzogdW5rbm93bik6IEdpdGh1YlN0YXRlIHtcbiAgY29uc3QgcyA9IChyYXcgIT09IG51bGwgJiYgdHlwZW9mIHJhdyA9PT0gJ29iamVjdCcgPyByYXcgOiB7fSkgYXMgeyBzY3JlZW4/OiB1bmtub3duOyBudW1iZXI/OiB1bmtub3duOyBzaGE/OiB1bmtub3duIH07XG4gIGlmIChzLnNjcmVlbiA9PT0gJ3B1bGwnICYmIHR5cGVvZiBzLm51bWJlciA9PT0gJ251bWJlcicgJiYgTnVtYmVyLmlzSW50ZWdlcihzLm51bWJlcikgJiYgcy5udW1iZXIgPiAwKSB7XG4gICAgcmV0dXJuIHsgc2NyZWVuOiAncHVsbCcsIG51bWJlcjogcy5udW1iZXIgfTtcbiAgfVxuICBpZiAocy5zY3JlZW4gPT09ICdjb21taXQnICYmIHR5cGVvZiBzLnNoYSA9PT0gJ3N0cmluZycgJiYgcy5zaGEudHJpbSgpKSByZXR1cm4geyBzY3JlZW46ICdjb21taXQnLCBzaGE6IHMuc2hhLnRyaW0oKSB9O1xuICBpZiAocy5zY3JlZW4gPT09ICdjb21taXRzJykgcmV0dXJuIHsgc2NyZWVuOiAnY29tbWl0cycgfTtcbiAgcmV0dXJuIHsgc2NyZWVuOiAncHVsbHMnIH07XG59XG5cbnR5cGUgUm9vdCA9IHVua25vd247XG5pbnRlcmZhY2UgU3BsaXRzIHtcbiAgbGVmdFNwbGl0PzogUm9vdDtcbiAgcmlnaHRTcGxpdD86IFJvb3Q7XG59XG5cbi8qKiBUcnVlIHdoZW4gdGhlIGxlYWYgc2l0cyBpbiBhIHNpZGUgcGFuZWwuICovXG5leHBvcnQgZnVuY3Rpb24gaXNJblNpZGVQYW5lbChhcHA6IEFwcCwgbGVhZjogV29ya3NwYWNlTGVhZik6IGJvb2xlYW4ge1xuICByZXR1cm4gIWlzTWFpbihhcHAsIGxlYWYpO1xufVxuXG4vKiogVHJ1ZSB3aGVuIHRoZSBsZWFmIHNpdHMgaW4gdGhlIG1haW4gYXJlYSwgbm90IGluIGEgc2lkZSBwYW5lbC4gKi9cbmZ1bmN0aW9uIGlzTWFpbihhcHA6IEFwcCwgbGVhZjogV29ya3NwYWNlTGVhZik6IGJvb2xlYW4ge1xuICBjb25zdCB7IGxlZnRTcGxpdCwgcmlnaHRTcGxpdCB9ID0gYXBwLndvcmtzcGFjZSBhcyB1bmtub3duIGFzIFNwbGl0cztcbiAgY29uc3Qgcm9vdCA9IGxlYWYuZ2V0Um9vdCgpIGFzIFJvb3Q7XG4gIHJldHVybiByb290ICE9PSBsZWZ0U3BsaXQgJiYgcm9vdCAhPT0gcmlnaHRTcGxpdDtcbn1cblxuLyoqXG4gKiBTaG93cyBhIHNjcmVlbiBvZiB0aGUgR2l0SHViIHZpZXc6IHJldXNlcyBhIGBnaXRodWJgIGxlYWYgb3V0c2lkZSB0aGUgc2lkZSBwYW5lbHMsIG9yIG1ha2VzIGEgdGFiLlxuICogU2V0cyB0aGUgdmlldyBzdGF0ZSBzbyBCYWNrIGFuZCBGb3J3YXJkIHdhbGsgdGhlIHNjcmVlbnMuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBvcGVuR2l0aHViKGFwcDogQXBwLCBzdGF0ZTogR2l0aHViU3RhdGUpOiBQcm9taXNlPFdvcmtzcGFjZUxlYWY+IHtcbiAgY29uc3QgbGVhZiA9IGFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfR0lUSFVCKS5maW5kKChsKSA9PiBpc01haW4oYXBwLCBsKSkgPz8gYXBwLndvcmtzcGFjZS5nZXRMZWFmKCd0YWInKTtcbiAgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX0dJVEhVQiwgc3RhdGU6IHsgLi4ucGFyc2VTdGF0ZShzdGF0ZSkgfSwgYWN0aXZlOiB0cnVlIH0pO1xuICBhcHAud29ya3NwYWNlLnJldmVhbExlYWYobGVhZik7XG4gIHJldHVybiBsZWFmO1xufVxuXG4vKiogU2hvd3MgdGhlIEdpdEh1YiB2aWV3IGluIHRoZSByaWdodCBzaWRlIHBhbmVsLCB3aGVyZSBpdCBkcmF3cyBjb21wYWN0LiBNb3ZlcyBgZnJvbWAgdGhlcmUsIG9yIHJldXNlcyBhIHBhbmVsIGxlYWYuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gb3BlbkluU2lkZWJhcihhcHA6IEFwcCwgZnJvbT86IFdvcmtzcGFjZUxlYWYpOiBQcm9taXNlPFdvcmtzcGFjZUxlYWYgfCBudWxsPiB7XG4gIGNvbnN0IHN0YXRlID0gcGFyc2VTdGF0ZShmcm9tID8gKGZyb20udmlldyBhcyB1bmtub3duIGFzIHsgZ2V0U3RhdGUoKTogdW5rbm93biB9KS5nZXRTdGF0ZSgpIDogeyBzY3JlZW46ICdwdWxscycgfSk7XG4gIGNvbnN0IGxlYWYgPSBhcHAud29ya3NwYWNlLmdldFJpZ2h0TGVhZihmYWxzZSk7XG4gIGlmICghbGVhZikgcmV0dXJuIG51bGw7XG4gIGF3YWl0IGxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogVklFV19HSVRIVUIsIHN0YXRlOiB7IC4uLnN0YXRlIH0sIGFjdGl2ZTogdHJ1ZSB9KTtcbiAgYXBwLndvcmtzcGFjZS5yZXZlYWxMZWFmKGxlYWYpO1xuICBpZiAoZnJvbSkgZnJvbS5kZXRhY2goKTtcbiAgcmV0dXJuIGxlYWY7XG59XG4iLCAiLy8gVGhlIHR3byBsaXN0IHNjcmVlbnM6IHB1bGwgcmVxdWVzdHMgYW5kIGNvbW1pdHMuIEEgcm93IG9wZW5zIHRoZSBpdGVtIGFzIGFub3RoZXIgc2NyZWVuIG9mIHRoZSBzYW1lIHZpZXcuXG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGFnbywgcHJUb25lIH0gZnJvbSAnLi4vY29udGV4dCc7XG5pbXBvcnQgdHlwZSB7IENvbW1pdFN1bW1hcnksIFB1bGxTdW1tYXJ5IH0gZnJvbSAnLi4vcGFyc2UnO1xuaW1wb3J0IHR5cGUgeyBTY3JlZW5FbnYgfSBmcm9tICcuLi92aWV3L3R5cGVzJztcblxuZXhwb3J0IGZ1bmN0aW9uIGRyYXdQdWxscyhlbDogSFRNTEVsZW1lbnQsIHB1bGxzOiBQdWxsU3VtbWFyeVtdLCBmaWx0ZXI6IHN0cmluZywgZW52OiBTY3JlZW5FbnYpOiB2b2lkIHtcbiAgaWYgKCFwdWxscy5sZW5ndGgpIHJldHVybiB2b2lkIHVpLmVtcHR5U3RhdGUoZWwsIGBObyBwdWxsIHJlcXVlc3RzICgke2ZpbHRlcn0pLmAsIHsgdmFyaWFudDogJ3BhbmUnIH0pO1xuICBjb25zdCBncm91cCA9IHVpLmxpc3RHcm91cChlbCwgeyB0aXRsZTogZmlsdGVyWzBdLnRvVXBwZXJDYXNlKCkgKyBmaWx0ZXIuc2xpY2UoMSksIGNvdW50OiBwdWxscy5sZW5ndGggfSk7XG4gIGZvciAoY29uc3QgcHIgb2YgcHVsbHMpIHtcbiAgICB1aS5saXN0Um93KGdyb3VwLmJvZHksIHtcbiAgICAgIHRpdGxlOiBgIyR7cHIubnVtYmVyfSAke3ByLnRpdGxlfWAsXG4gICAgICAvLyBUaGUgc3ViIGxpbmUgaXMgZm9yIHdpZGUgcGFuZXM7IG5hcnJvdyBrZWVwcyBvbmUgbGluZSBwZXIgcm93LlxuICAgICAgc3ViOiBlbnYuY29tcGFjdCA/IHVuZGVmaW5lZCA6IGAke3ByLmF1dGhvcn0gXHUwMEI3ICR7cHIuaGVhZFJlZk5hbWV9YCxcbiAgICAgIG1ldGE6IGFnbyhwci51cGRhdGVkQXQpLFxuICAgICAgc3RhdHVzOiB7IHRleHQ6IHByLmlzRHJhZnQgPyAnZHJhZnQnIDogcHIuc3RhdGUudG9Mb3dlckNhc2UoKSwgdG9uZTogcHIuaXNEcmFmdCA/ICdkZWZhdWx0JyA6IHByVG9uZShwci5zdGF0ZSkgfSxcbiAgICAgIG9uQ2xpY2s6ICgpID0+IGVudi5nbyh7IHNjcmVlbjogJ3B1bGwnLCBudW1iZXI6IHByLm51bWJlciB9KSxcbiAgICB9KTtcbiAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gZHJhd0NvbW1pdHMoZWw6IEhUTUxFbGVtZW50LCBjb21taXRzOiBDb21taXRTdW1tYXJ5W10sIGVudjogU2NyZWVuRW52KTogdm9pZCB7XG4gIGlmICghY29tbWl0cy5sZW5ndGgpIHJldHVybiB2b2lkIHVpLmVtcHR5U3RhdGUoZWwsICdObyBjb21taXRzLicsIHsgdmFyaWFudDogJ3BhbmUnIH0pO1xuICBjb25zdCBncm91cCA9IHVpLmxpc3RHcm91cChlbCwgeyB0aXRsZTogJ0NvbW1pdHMnLCBjb3VudDogY29tbWl0cy5sZW5ndGggfSk7XG4gIGZvciAoY29uc3QgYyBvZiBjb21taXRzKSB7XG4gICAgdWkubGlzdFJvdyhncm91cC5ib2R5LCB7XG4gICAgICB0aXRsZTogYy5zdWJqZWN0LFxuICAgICAgc3ViOiBlbnYuY29tcGFjdCA/IHVuZGVmaW5lZCA6IGMuYXV0aG9yLFxuICAgICAgbWV0YTogYWdvKGMuZGF0ZSksXG4gICAgICBjaGlwczogW2Muc2hvcnRdLFxuICAgICAgb25DbGljazogKCkgPT4gZW52LmdvKHsgc2NyZWVuOiAnY29tbWl0Jywgc2hhOiBjLnNoYSB9KSxcbiAgICB9KTtcbiAgfVxufVxuIiwgIi8vIFRoZSBpdGVtIHNjcmVlbnM6IG9uZSBwdWxsIHJlcXVlc3Qgb3Igb25lIGNvbW1pdC4gV2lkZTogdHdvIGNvbHVtbnMgdGhhdCBzY3JvbGwgb24gdGhlaXIgb3duLlxuLy8gTmFycm93OiBvbmUgY29sdW1uLCB3aXRoIEZhY3RzIGFuZCBDaGVja3MgZm9sZGVkIGludG8gYSBkaXNjbG9zdXJlIGFib3ZlIHRoZSBkZXNjcmlwdGlvbi5cbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgYWdvLCBwclRvbmUgfSBmcm9tICcuLi9jb250ZXh0JztcbmltcG9ydCB0eXBlIHsgQ29tbWl0RGV0YWlsLCBQdWxsRGV0YWlsIH0gZnJvbSAnLi4vcGFyc2UnO1xuaW1wb3J0IHR5cGUgeyBTY3JlZW5FbnYgfSBmcm9tICcuLi92aWV3L3R5cGVzJztcbmltcG9ydCB7IHJlbmRlckNvbW1pdEJvZHksIHJlbmRlclB1bGxCb2R5IH0gZnJvbSAnLi9kZXRhaWwtYm9keSc7XG5cbmV4cG9ydCB0eXBlIEl0ZW0gPSB7IGtpbmQ6ICdwdWxsJzsgZGF0YTogUHVsbERldGFpbCB9IHwgeyBraW5kOiAnY29tbWl0JzsgZGF0YTogQ29tbWl0RGV0YWlsIH07XG5cbmV4cG9ydCBmdW5jdGlvbiBkcmF3SXRlbShlbDogSFRNTEVsZW1lbnQsIGl0ZW06IEl0ZW0sIGVudjogU2NyZWVuRW52KTogdm9pZCB7XG4gIGNvbnN0IHdyYXAgPSBlbC5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItc3BsaXQtd3JhcCcgfSk7XG4gIGNvbnN0IHNwbGl0ID0gd3JhcC5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItc3BsaXQnIH0pO1xuICBpZiAoZW52LmNvbXBhY3QpIHtcbiAgICAvLyBPbmUgY29sdW1uOiB0aXRsZSBhbmQgbWV0YSwgRmFjdHMgYW5kIENoZWNrcyBpbiBhIGNsb3NlZCBkaXNjbG9zdXJlLCB0aGVuIHRoZSBjb250ZW50LlxuICAgIHNwbGl0LmFkZENsYXNzKCdpcy1jb21wYWN0Jyk7XG4gICAgY29uc3QgbWFpbiA9IHNwbGl0LmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1tYWluJyB9KTtcbiAgICBkcmF3SGVhZChtYWluLCBpdGVtKTtcbiAgICBjb25zdCBmb2xkID0gdWkuZGlzY2xvc3VyZShtYWluLCB7IHRpdGxlOiAnRmFjdHMgYW5kIGNoZWNrcycgfSk7XG4gICAgZmlsbChmb2xkLmJvZHksIG1haW4uY3JlYXRlRGl2KCksIGl0ZW0sIGVudik7XG4gICAgZW52LnNjcm9sbEFyZWEobWFpbiwgJ21haW4nKTtcbiAgICByZXR1cm47XG4gIH1cbiAgY29uc3Qgc2lkZSA9IHNwbGl0LmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1zaWRlJyB9KTtcbiAgY29uc3QgbWFpbiA9IHNwbGl0LmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1tYWluJyB9KTtcbiAgZHJhd0hlYWQobWFpbiwgaXRlbSk7XG4gIGZpbGwoc2lkZSwgbWFpbiwgaXRlbSwgZW52KTtcbiAgZW52LnNjcm9sbEFyZWEoc2lkZSwgJ3NpZGUnKTtcbiAgZW52LnNjcm9sbEFyZWEobWFpbiwgJ21haW4nKTtcbn1cblxuZnVuY3Rpb24gZmlsbChzaWRlOiBIVE1MRWxlbWVudCwgbWFpbjogSFRNTEVsZW1lbnQsIGl0ZW06IEl0ZW0sIGVudjogU2NyZWVuRW52KTogdm9pZCB7XG4gIGlmIChpdGVtLmtpbmQgPT09ICdwdWxsJykgcmVuZGVyUHVsbEJvZHkoc2lkZSwgbWFpbiwgaXRlbS5kYXRhLCBlbnYubWQpO1xuICBlbHNlIHJlbmRlckNvbW1pdEJvZHkoc2lkZSwgbWFpbiwgaXRlbS5kYXRhLCBlbnYubWQpO1xufVxuXG5mdW5jdGlvbiBkcmF3SGVhZChlbDogSFRNTEVsZW1lbnQsIGl0ZW06IEl0ZW0pOiB2b2lkIHtcbiAgY29uc3QgaGVhZCA9IGVsLmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1oZWFkJyB9KTtcbiAgaWYgKGl0ZW0ua2luZCA9PT0gJ3B1bGwnKSB7XG4gICAgY29uc3QgcHIgPSBpdGVtLmRhdGE7XG4gICAgaGVhZC5jcmVhdGVFbCgnaDInLCB7IGNsczogJ2dpdGh1Yi10aXRsZScsIHRleHQ6IHByLnRpdGxlIH0pO1xuICAgIGhlYWQuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLW1ldGEnLCB0ZXh0OiBgJHtwci5hdXRob3J9IFx1MDBCNyBvcGVuZWQgJHthZ28ocHIuY3JlYXRlZEF0KX0gXHUwMEI3ICR7cHIuaGVhZFJlZk5hbWV9IFx1MjE5MiAke3ByLmJhc2VSZWZOYW1lfWAgfSk7XG4gIH0gZWxzZSB7XG4gICAgY29uc3QgYyA9IGl0ZW0uZGF0YTtcbiAgICBoZWFkLmNyZWF0ZUVsKCdoMicsIHsgY2xzOiAnZ2l0aHViLXRpdGxlJywgdGV4dDogYy5zdWJqZWN0IH0pO1xuICAgIGhlYWQuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLW1ldGEnLCB0ZXh0OiBgJHtjLnNob3J0fSBcdTAwQjcgJHtjLmF1dGhvcn0gXHUwMEI3ICR7YWdvKGMuZGF0ZSl9YCB9KTtcbiAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gaXRlbVRvb2xiYXIoaXRlbTogSXRlbSwgY29tcGFjdDogYm9vbGVhbik6IHsgc3RhdHVzPzogeyB0ZXh0OiBzdHJpbmc7IHRvbmU6IFJldHVyblR5cGU8dHlwZW9mIHByVG9uZT4gfTsgdGl0bGU6IHN0cmluZyB9IHtcbiAgaWYgKGl0ZW0ua2luZCA9PT0gJ3B1bGwnKSB7XG4gICAgY29uc3QgcHIgPSBpdGVtLmRhdGE7XG4gICAgcmV0dXJuIHsgc3RhdHVzOiB7IHRleHQ6IHByLmlzRHJhZnQgPyAnZHJhZnQnIDogcHIuc3RhdGUudG9Mb3dlckNhc2UoKSwgdG9uZTogcHIuaXNEcmFmdCA/ICdkZWZhdWx0JyA6IHByVG9uZShwci5zdGF0ZSkgfSwgdGl0bGU6IGNvbXBhY3QgPyBgIyR7cHIubnVtYmVyfWAgOiBgIyR7cHIubnVtYmVyfSAke3ByLnRpdGxlfWAgfTtcbiAgfVxuICByZXR1cm4geyB0aXRsZTogaXRlbS5kYXRhLnNob3J0IH07XG59XG4iLCAiLy8gVGhlIHR3byBjb2x1bW5zIG9mIHRoZSBkZXRhaWwgdmlldzogdGhlIHNpZGUgcmFpbCAoZmFjdHMsIGNoZWNrcywgZmlsZXMpIGFuZCB0aGUgbWFpbiBjb250ZW50IChkZXNjcmlwdGlvbiwgY29tbWVudHMpLlxuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgdHlwZSB7IE1hcmtkb3duIH0gZnJvbSAnLi4vbWFya2Rvd24nO1xuaW1wb3J0IHR5cGUgeyBDb21taXREZXRhaWwsIFB1bGxEZXRhaWwgfSBmcm9tICcuLi9wYXJzZSc7XG5pbXBvcnQgeyBhZ28sIGNoZWNrVG9uZSB9IGZyb20gJy4uL2NvbnRleHQnO1xuXG5leHBvcnQgZnVuY3Rpb24gcmVuZGVyUHVsbEJvZHkoc2lkZTogSFRNTEVsZW1lbnQsIG1haW46IEhUTUxFbGVtZW50LCBwcjogUHVsbERldGFpbCwgbWQ6IE1hcmtkb3duKTogdm9pZCB7XG4gIHVpLmtleVZhbHVlKHNpZGUsIFtcbiAgICB7IGtleTogJ1JldmlldycsIHZhbHVlOiBwci5yZXZpZXdEZWNpc2lvbiB8fCAnTm9uZScgfSxcbiAgICB7IGtleTogJ0xhYmVscycsIHZhbHVlOiBwci5sYWJlbHMgfSxcbiAgICB7IGtleTogJ0NoYW5nZXMnLCB2YWx1ZTogYCske3ByLmFkZGl0aW9uc30gXHUyMjEyJHtwci5kZWxldGlvbnN9YCB9LFxuICAgIHsga2V5OiAnRmlsZXMnLCB2YWx1ZTogYCR7cHIuY2hhbmdlZEZpbGVzfWAgfSxcbiAgICB7IGtleTogJ1VwZGF0ZWQnLCB2YWx1ZTogYWdvKHByLnVwZGF0ZWRBdCkgfSxcbiAgXSk7XG4gIGlmIChwci5jaGVja3MubGVuZ3RoKSB7XG4gICAgY29uc3QgZ3JvdXAgPSB1aS5saXN0R3JvdXAoc2lkZSwgeyB0aXRsZTogJ0NoZWNrcycsIGNvdW50OiBwci5jaGVja3MubGVuZ3RoIH0pO1xuICAgIGZvciAoY29uc3QgYyBvZiBwci5jaGVja3MpIHtcbiAgICAgIHVpLmxpc3RSb3coZ3JvdXAuYm9keSwgeyB0aXRsZTogYy5uYW1lLCBzdGF0dXM6IHsgdGV4dDogYy5jb25jbHVzaW9uLnRvTG93ZXJDYXNlKCkgfHwgJ3BlbmRpbmcnLCB0b25lOiBjaGVja1RvbmUoYy5jb25jbHVzaW9uKSB9IH0pO1xuICAgIH1cbiAgfVxuXG4gIHVpLnNlY3Rpb25IZWFkaW5nKG1haW4sIHsgdGl0bGU6ICdEZXNjcmlwdGlvbicsIGxldmVsOiAzIH0pO1xuICBtZChtYWluLmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1tZCcgfSksIHByLmJvZHkudHJpbSgpIHx8ICdObyBkZXNjcmlwdGlvbi4nKTtcblxuICB1aS5zZWN0aW9uSGVhZGluZyhtYWluLCB7IHRpdGxlOiAnQ29tbWVudHMnLCBsZXZlbDogMywgZXh0cmE6IGAke3ByLmNvbW1lbnRzLmxlbmd0aH1gIH0pO1xuICBpZiAoIXByLmNvbW1lbnRzLmxlbmd0aCkgcmV0dXJuIHZvaWQgdWkuZW1wdHlTdGF0ZShtYWluLCAnTm8gY29tbWVudHMgeWV0LicsIHsgdmFyaWFudDogJ2lubGluZScgfSk7XG4gIGNvbnN0IHRocmVhZCA9IHVpLnRocmVhZChtYWluKTtcbiAgZm9yIChjb25zdCBjIG9mIHByLmNvbW1lbnRzKSB7XG4gICAgY29uc3QgY2FyZCA9IHVpLmNhcmQodGhyZWFkLmVudHJ5KCkuZWwsIHsgdGl0bGU6IGAke2MuYXV0aG9yfSBcdTAwQjcgJHthZ28oYy5jcmVhdGVkQXQpfWAsIGNvbXBhY3Q6IHRydWUgfSk7XG4gICAgbWQoY2FyZC5ib2R5LmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1tZCcgfSksIGMuYm9keS50cmltKCkpO1xuICB9XG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZW5kZXJDb21taXRCb2R5KHNpZGU6IEhUTUxFbGVtZW50LCBtYWluOiBIVE1MRWxlbWVudCwgYzogQ29tbWl0RGV0YWlsLCBtZDogTWFya2Rvd24pOiB2b2lkIHtcbiAgdWkua2V5VmFsdWUoc2lkZSwgW1xuICAgIHsga2V5OiAnQ29tbWl0JywgdmFsdWU6IGMuc2hhIH0sXG4gICAgeyBrZXk6ICdBdXRob3InLCB2YWx1ZTogYCR7Yy5hdXRob3J9YCB9LFxuICAgIHsga2V5OiAnRW1haWwnLCB2YWx1ZTogYy5lbWFpbCB9LFxuICAgIHsga2V5OiAnRGF0ZScsIHZhbHVlOiBhZ28oYy5kYXRlKSB9LFxuICBdKTtcbiAgLy8gYGdpdCBzaG93IC0tc3RhdGAgbGluZXMgYXJlIFwicGF0aCB8IDQgKystLVwiLCB0aGVuIGEgc3VtbWFyeSBsaW5lIFwiMiBmaWxlcyBjaGFuZ2VkLCAuLi5cIi5cbiAgY29uc3QgbGluZXMgPSBjLnN0YXQuc3BsaXQoJ1xcbicpLmZpbHRlcigobCkgPT4gbC50cmltKCkpO1xuICBjb25zdCBmaWxlcyA9IGxpbmVzLmZpbHRlcigobCkgPT4gbC5pbmNsdWRlcygnfCcpKTtcbiAgaWYgKGZpbGVzLmxlbmd0aCkge1xuICAgIGNvbnN0IGdyb3VwID0gdWkubGlzdEdyb3VwKHNpZGUsIHsgdGl0bGU6ICdGaWxlcyBjaGFuZ2VkJywgY291bnQ6IGZpbGVzLmxlbmd0aCB9KTtcbiAgICBmb3IgKGNvbnN0IGxpbmUgb2YgZmlsZXMpIHtcbiAgICAgIGNvbnN0IFtuYW1lLCBjaGFuZ2VdID0gbGluZS5zcGxpdCgnfCcpO1xuICAgICAgdWkubGlzdFJvdyhncm91cC5ib2R5LCB7IHRpdGxlOiBuYW1lLnRyaW0oKSwgbWV0YTogY2hhbmdlLnRyaW0oKSB9KTtcbiAgICB9XG4gIH1cblxuICB1aS5zZWN0aW9uSGVhZGluZyhtYWluLCB7IHRpdGxlOiAnTWVzc2FnZScsIGxldmVsOiAzIH0pO1xuICBtZChtYWluLmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1tZCcgfSksIGMuYm9keSB8fCBjLnN1YmplY3QpO1xufVxuIiwgIi8vIFRoZSBzdGlja3kgdG9vbGJhciBvZiB0aGUgYGdpdGh1YmAgdmlldzogdGFicyBvciB0aGUgaXRlbSdzIHRpdGxlIG9uIHRoZSBsZWZ0LCBpY29uIGJ1dHRvbnMgb24gdGhlIHJpZ2h0LlxuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgdHlwZSB7IE1lbnVJdGVtU3BlYyB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIHsgR2l0aHViU3RhdGUgfSBmcm9tICcuLi9uYXYnO1xuXG50eXBlIFRhYiA9ICdwdWxscycgfCAnY29tbWl0cyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgVG9vbGJhcklucHV0IHtcbiAgY29tcGFjdDogYm9vbGVhbjtcbiAgLyoqIFRhYnMgb2YgdGhlIGxpc3Qgc2NyZWVuczogY291bnRzIG9uY2UgbG9hZGVkLiAqL1xuICB0YWJzPzogeyBhY3RpdmU6IFRhYjsgcHVsbHM/OiBudW1iZXI7IGNvbW1pdHM/OiBudW1iZXIgfTtcbiAgLyoqIFRoZSBpdGVtIHNjcmVlbnM6IGEgc3RhdHVzIHdvcmQgYW5kIGEgdGl0bGUuICovXG4gIGl0ZW0/OiB7IHN0YXR1cz86IHsgdGV4dDogc3RyaW5nOyB0b25lOiAnc3VjY2VzcycgfCAnZGFuZ2VyJyB8ICdhY2NlbnQnIHwgJ2RlZmF1bHQnIH07IHRpdGxlOiBzdHJpbmcgfTtcbiAgLyoqIFRoZSBwYWdlIG9uIEdpdEh1YiBmb3IgdGhpcyBzY3JlZW4sIHdoZW4gaXQgaXMga25vd24uICovXG4gIHVybD86IHN0cmluZztcbiAgZ28oc3RhdGU6IEdpdGh1YlN0YXRlKTogdm9pZDtcbiAgcmVmcmVzaCgpOiB2b2lkO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZHJhd1Rvb2xiYXIoZWw6IEhUTUxFbGVtZW50LCBpOiBUb29sYmFySW5wdXQpOiB2b2lkIHtcbiAgY29uc3QgYmFyID0gdWkudG9vbGJhcihlbCwgeyBsYWJlbDogJ0dpdEh1YicsIHN0aWNreTogdHJ1ZSB9KTtcbiAgaWYgKGkudGFicykge1xuICAgIGNvbnN0IHQgPSBpLnRhYnM7XG4gICAgdWkudGFiczxUYWI+KGJhciwge1xuICAgICAgdGFiczogW1xuICAgICAgICB7IGlkOiAncHVsbHMnLCB0ZXh0OiBpLmNvbXBhY3QgPyAnUFJzJyA6ICdQdWxsIHJlcXVlc3RzJywgYmFkZ2U6IHQucHVsbHMgfSxcbiAgICAgICAgeyBpZDogJ2NvbW1pdHMnLCB0ZXh0OiAnQ29tbWl0cycsIGJhZGdlOiB0LmNvbW1pdHMgfSxcbiAgICAgIF0sXG4gICAgICB2YWx1ZTogdC5hY3RpdmUsXG4gICAgICBvblNlbGVjdDogKGlkKSA9PiBpLmdvKHsgc2NyZWVuOiBpZCB9KSxcbiAgICB9KTtcbiAgfSBlbHNlIGlmIChpLml0ZW0pIHtcbiAgICBjb25zdCBoZWFkID0gYmFyLmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi10b29sYmFyLWl0ZW0nIH0pO1xuICAgIGlmIChpLml0ZW0uc3RhdHVzKSB1aS5zdGF0dXNUZXh0KGhlYWQsIGkuaXRlbS5zdGF0dXMudGV4dCwgaS5pdGVtLnN0YXR1cy50b25lKTtcbiAgICBjb25zdCB0aXRsZSA9IGhlYWQuY3JlYXRlRWwoJ2InLCB7IGNsczogJ2dpdGh1Yi10b29sYmFyLXRpdGxlJywgdGV4dDogaS5pdGVtLnRpdGxlIH0pO1xuICAgIHRpdGxlLnNldEF0dHIoJ3RpdGxlJywgaS5pdGVtLnRpdGxlKTtcbiAgfVxuICBiYXIuY3JlYXRlU3Bhbih7IGNsczogJ2dpdGh1Yi10b29sYmFyLWdhcCcgfSk7XG4gIHVpLmJ1dHRvbihiYXIsIHsgaWNvbjogJ3JlZnJlc2gtY3cnLCBsYWJlbDogJ1JlZnJlc2gnLCB2YXJpYW50OiAnaWNvbicsIG9uQ2xpY2s6ICgpID0+IGkucmVmcmVzaCgpIH0pO1xuICBjb25zdCB1cmwgPSBpLnVybDtcbiAgaWYgKCF1cmwpIHJldHVybjtcbiAgY29uc3Qgb3BlbiA9ICgpID0+IHZvaWQgd2luZG93Lm9wZW4odXJsKTtcbiAgaWYgKGkuY29tcGFjdCkge1xuICAgIGNvbnN0IGl0ZW1zOiBNZW51SXRlbVNwZWNbXSA9IFt7IHRpdGxlOiAnT3BlbiBvbiBHaXRIdWInLCBpY29uOiAnYXJyb3ctdXAtcmlnaHQnLCBvbkNsaWNrOiBvcGVuIH1dO1xuICAgIHVpLm1vcmVCdXR0b24oYmFyLCAoKSA9PiBpdGVtcyk7XG4gIH0gZWxzZSB7XG4gICAgdWkuYnV0dG9uKGJhciwgeyBpY29uOiAnYXJyb3ctdXAtcmlnaHQnLCBsYWJlbDogJ09wZW4gb24gR2l0SHViJywgdmFyaWFudDogJ2ljb24nLCBvbkNsaWNrOiBvcGVuIH0pO1xuICB9XG59XG4iLCAiLy8gU21hbGwgcHVyZSBoZWxwZXJzIG9mIHRoZSBgZ2l0aHViYCB2aWV3LlxuaW1wb3J0IHR5cGUgeyBHaXRodWJTdGF0ZSB9IGZyb20gJy4uL25hdic7XG5pbXBvcnQgdHlwZSB7IENvbW1pdFN1bW1hcnksIFB1bGxTdW1tYXJ5IH0gZnJvbSAnLi4vcGFyc2UnO1xuXG4vKiogQSBzdGFibGUga2V5IGZvciBhIHNjcmVlbiwgZm9yIGl0cyBzYXZlZCBzY3JvbGwgcG9zaXRpb24uICovXG5leHBvcnQgZnVuY3Rpb24gc2NyZWVuS2V5KHM6IEdpdGh1YlN0YXRlKTogc3RyaW5nIHtcbiAgcmV0dXJuIHMuc2NyZWVuID09PSAncHVsbCcgPyBgcHVsbDoke3MubnVtYmVyfWAgOiBzLnNjcmVlbiA9PT0gJ2NvbW1pdCcgPyBgY29tbWl0OiR7cy5zaGF9YCA6IHMuc2NyZWVuO1xufVxuXG4vKiogVGhlIHRhYiB0aXRsZSBmb3IgYSBzY3JlZW4uICovXG5leHBvcnQgZnVuY3Rpb24gdGl0bGVPZihzOiBHaXRodWJTdGF0ZSk6IHN0cmluZyB7XG4gIGlmIChzLnNjcmVlbiA9PT0gJ3B1bGwnKSByZXR1cm4gYFBSICMke3MubnVtYmVyfWA7XG4gIGlmIChzLnNjcmVlbiA9PT0gJ2NvbW1pdCcpIHJldHVybiBgQ29tbWl0ICR7KHMuc2hhID8/ICcnKS5zbGljZSgwLCA3KX1gO1xuICByZXR1cm4gcy5zY3JlZW4gPT09ICdjb21taXRzJyA/ICdHaXRIdWIgY29tbWl0cycgOiAnR2l0SHViJztcbn1cblxuLyoqIFRoZSByZXBvc2l0b3J5J3Mgd2ViIGFkZHJlc3MsIHJlYWQgZnJvbSBhIHB1bGwgcmVxdWVzdCdzIHVybCAoXCJodHRwczovL2dpdGh1Yi5jb20vby9yL3B1bGwvM1wiKS4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZXBvVXJsKGRhdGE6IFB1bGxTdW1tYXJ5W10gfCBDb21taXRTdW1tYXJ5W10gfCB7IGtpbmQ6IHN0cmluZzsgZGF0YTogdW5rbm93biB9KTogc3RyaW5nIHtcbiAgY29uc3QgdXJsID0gQXJyYXkuaXNBcnJheShkYXRhKSA/IChkYXRhWzBdIGFzIFBhcnRpYWw8UHVsbFN1bW1hcnk+IHwgdW5kZWZpbmVkKT8udXJsIDogKGRhdGEuZGF0YSBhcyBQYXJ0aWFsPFB1bGxTdW1tYXJ5PikudXJsO1xuICBjb25zdCBtID0gL14oaHR0cHM/OlxcL1xcL1teL10rXFwvW14vXStcXC9bXi9dKylcXC9wdWxsXFwvLy5leGVjKHVybCA/PyAnJyk7XG4gIHJldHVybiBtID8gbVsxXSA6ICcnO1xufVxuIiwgImltcG9ydCB7IFBsdWdpblNldHRpbmdUYWIsIFNldHRpbmcsIHR5cGUgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgdHlwZSBHaXRodWJQbHVnaW4gZnJvbSAnLi9tYWluJztcbmltcG9ydCB0eXBlIHsgUHJTdGF0ZSB9IGZyb20gJy4vcGFyc2UnO1xuaW1wb3J0IHR5cGUgeyBWYXVsdE92ZXJyaWRlIH0gZnJvbSAnLi9zZXR0aW5ncyc7XG5cbmNvbnN0IFNPVVJDRV9WQVVMVCA9ICdPdmVycmlkZSBmb3IgdGhpcyB2YXVsdC4nO1xuY29uc3QgU09VUkNFX0dMT0JBTCA9ICdHbG9iYWwgZGVmYXVsdC4nO1xuXG5leHBvcnQgY2xhc3MgR2l0aHViU2V0dGluZ1RhYiBleHRlbmRzIFBsdWdpblNldHRpbmdUYWIge1xuICBjb25zdHJ1Y3RvcihhcHA6IEFwcCwgcHJpdmF0ZSBwbHVnaW46IEdpdGh1YlBsdWdpbikge1xuICAgIHN1cGVyKGFwcCwgcGx1Z2luKTtcbiAgfVxuXG4gIGRpc3BsYXkoKTogdm9pZCB7XG4gICAgY29uc3QgeyBjb250YWluZXJFbCB9ID0gdGhpcztcbiAgICBjb250YWluZXJFbC5lbXB0eSgpO1xuICAgIGNvbnN0IHAgPSB0aGlzLnBsdWdpbjtcbiAgICBjb25zdCBzID0gcC5zZXR0aW5ncztcblxuICAgIC8qKiBBZGRzIHRoZSBzb3VyY2UgbGluZSBhbmQgdGhlIGljb246IHBpbiBhbiBvdmVycmlkZSBpbnRvIHRoaXMgdmF1bHQsIG9yIHJlc2V0IGl0IHRvIHRoZSBnbG9iYWwgZGVmYXVsdC4gKi9cbiAgICBjb25zdCBzb3VyY2VkID0gKHJvdzogU2V0dGluZywga2V5OiBrZXlvZiBWYXVsdE92ZXJyaWRlLCBkZXNjOiBzdHJpbmcpOiBTZXR0aW5nID0+IHtcbiAgICAgIGNvbnN0IG92ZXIgPSBwLmlzT3ZlcnJpZGRlbihrZXkpO1xuICAgICAgcm93LnNldERlc2MoYCR7b3ZlciA/IFNPVVJDRV9WQVVMVCA6IFNPVVJDRV9HTE9CQUx9JHtkZXNjID8gJyAnICsgZGVzYyA6ICcnfWApO1xuICAgICAgcm93LnNldHRpbmdFbC50b2dnbGVDbGFzcygnZ2l0aHViLW92ZXJyaWRkZW4nLCBvdmVyKTtcbiAgICAgIHJvdy5hZGRFeHRyYUJ1dHRvbigoYikgPT5cbiAgICAgICAgYlxuICAgICAgICAgIC5zZXRJY29uKG92ZXIgPyAncm90YXRlLWNjdycgOiAncGluJylcbiAgICAgICAgICAuc2V0VG9vbHRpcChvdmVyID8gJ1Jlc2V0IHRvIHRoZSBnbG9iYWwgZGVmYXVsdCcgOiAnT3ZlcnJpZGUgaW4gdGhpcyB2YXVsdCcpXG4gICAgICAgICAgLm9uQ2xpY2soYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgYXdhaXQgcC53cml0ZU92ZXJyaWRlKGtleSwgb3ZlciA/IHVuZGVmaW5lZCA6IChzW2tleV0gYXMgbmV2ZXIpKTtcbiAgICAgICAgICAgIHRoaXMuZGlzcGxheSgpO1xuICAgICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiByb3c7XG4gICAgfTtcblxuICAgIGNvbnN0IHJlcG8gPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGNvbnRhaW5lckVsLCAnUmVwb3NpdG9yeScpO1xuICAgIHNvdXJjZWQoXG4gICAgICBuZXcgU2V0dGluZyhyZXBvKS5zZXROYW1lKCdSZXBvc2l0b3J5IGZvbGRlcicpLmFkZFRleHQoKHQpID0+XG4gICAgICAgIHQuc2V0UGxhY2Vob2xkZXIoJ1ZhdWx0IGZvbGRlcicpLnNldFZhbHVlKHMucmVwb1BhdGgpLm9uQ2hhbmdlKGFzeW5jICh2KSA9PiBwLnNldFZhbHVlKCdyZXBvUGF0aCcsIHYudHJpbSgpKSksXG4gICAgICApLFxuICAgICAgJ3JlcG9QYXRoJyxcbiAgICAgICdFbXB0eSB1c2VzIHRoaXMgdmF1bHRcdTIwMTlzIGZvbGRlci4nLFxuICAgICk7XG4gICAgbmV3IFNldHRpbmcocmVwbylcbiAgICAgIC5zZXROYW1lKCdHaXRIdWIgQ0xJJylcbiAgICAgIC5zZXREZXNjKCdUaGUgY29tbWFuZCBmb3IgZ2gsIHNpZ25lZCBpbiB3aXRoIFwiZ2ggYXV0aCBsb2dpblwiLiBObyB0b2tlbiBpcyBzdG9yZWQuJylcbiAgICAgIC5hZGRUZXh0KCh0KSA9PlxuICAgICAgICB0LnNldFBsYWNlaG9sZGVyKCdnaCcpLnNldFZhbHVlKHMuZ2hQYXRoKS5vbkNoYW5nZShhc3luYyAodikgPT4ge1xuICAgICAgICAgIHMuZ2hQYXRoID0gdi50cmltKCkgfHwgJ2doJztcbiAgICAgICAgICBhd2FpdCBwLnNhdmUoKTtcbiAgICAgICAgfSksXG4gICAgICApO1xuXG4gICAgY29uc3QgbGlzdHMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGNvbnRhaW5lckVsLCAnTGlzdHMnKTtcbiAgICBzb3VyY2VkKFxuICAgICAgbmV3IFNldHRpbmcobGlzdHMpLnNldE5hbWUoJ1B1bGwgcmVxdWVzdHMgdG8gc2hvdycpLmFkZERyb3Bkb3duKChkKSA9PlxuICAgICAgICBkXG4gICAgICAgICAgLmFkZE9wdGlvbnMoeyBvcGVuOiAnT3BlbicsIGNsb3NlZDogJ0Nsb3NlZCcsIG1lcmdlZDogJ01lcmdlZCcsIGFsbDogJ0FsbCcgfSlcbiAgICAgICAgICAuc2V0VmFsdWUocy5wclN0YXRlKVxuICAgICAgICAgIC5vbkNoYW5nZShhc3luYyAodikgPT4gcC5zZXRWYWx1ZSgncHJTdGF0ZScsIHYgYXMgUHJTdGF0ZSkpLFxuICAgICAgKSxcbiAgICAgICdwclN0YXRlJyxcbiAgICAgICcnLFxuICAgICk7XG4gICAgc291cmNlZChcbiAgICAgIG5ldyBTZXR0aW5nKGxpc3RzKS5zZXROYW1lKCdQdWxsIHJlcXVlc3QgbGltaXQnKS5hZGRUZXh0KCh0KSA9PlxuICAgICAgICB0LnNldFZhbHVlKFN0cmluZyhzLnByTGltaXQpKS5vbkNoYW5nZShhc3luYyAodikgPT4gcC5zZXRWYWx1ZSgncHJMaW1pdCcsIGNsYW1wKHYsIHMucHJMaW1pdCkpKSxcbiAgICAgICksXG4gICAgICAncHJMaW1pdCcsXG4gICAgICAnMSB0byAxMDAuJyxcbiAgICApO1xuICAgIHNvdXJjZWQoXG4gICAgICBuZXcgU2V0dGluZyhsaXN0cykuc2V0TmFtZSgnQ29tbWl0IGxpbWl0JykuYWRkVGV4dCgodCkgPT5cbiAgICAgICAgdC5zZXRWYWx1ZShTdHJpbmcocy5jb21taXRMaW1pdCkpLm9uQ2hhbmdlKGFzeW5jICh2KSA9PiBwLnNldFZhbHVlKCdjb21taXRMaW1pdCcsIGNsYW1wKHYsIHMuY29tbWl0TGltaXQpKSksXG4gICAgICApLFxuICAgICAgJ2NvbW1pdExpbWl0JyxcbiAgICAgICcxIHRvIDEwMC4nLFxuICAgICk7XG5cbiAgICBjb25zdCBzdGF0dXMgPSB1aS5zZXR0aW5ncy5zZWN0aW9uKGNvbnRhaW5lckVsLCAnU3RhdHVzIGJhcicpO1xuICAgIG5ldyBTZXR0aW5nKHN0YXR1cykuc2V0TmFtZSgnU2hvdyB0aGUgYnJhbmNoIGFuZCBpdHMgcHVsbCByZXF1ZXN0JykuYWRkVG9nZ2xlKCh0KSA9PlxuICAgICAgdC5zZXRWYWx1ZShzLnNob3dTdGF0dXNCYXIpLm9uQ2hhbmdlKGFzeW5jIChvbikgPT4ge1xuICAgICAgICBzLnNob3dTdGF0dXNCYXIgPSBvbjtcbiAgICAgICAgYXdhaXQgcC5zYXZlKCk7XG4gICAgICAgIHAuYXBwbHlTdGF0dXNCYXIoKTtcbiAgICAgIH0pLFxuICAgICk7XG4gIH1cbn1cblxuZnVuY3Rpb24gY2xhbXAodmFsdWU6IHN0cmluZywgZmFsbGJhY2s6IG51bWJlcik6IG51bWJlciB7XG4gIGNvbnN0IG4gPSBOdW1iZXIucGFyc2VJbnQodmFsdWUsIDEwKTtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZShuKSA/IE1hdGgubWluKDEwMCwgTWF0aC5tYXgoMSwgbikpIDogZmFsbGJhY2s7XG59XG5cbiIsICIvLyBUaGUgYGdpdGh1Yi13aWRnZXRgIHZpZXc6IGEgc21hbGwgY2FyZCBmb3IgdGhlIHJpZ2h0IHNpZGUgcGFuZWwuIEl0IGRyYXdzIHRoZSBsYXJnZXN0IHNpemUgdGhhdCBmaXRzIGl0cyBoZWlnaHQuXG5pbXBvcnQgeyBJdGVtVmlldywgdHlwZSBWaWV3U3RhdGVSZXN1bHQsIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgR2l0aHViUGx1Z2luIGZyb20gJy4uL21haW4nO1xuaW1wb3J0IHsgb3BlbkdpdGh1YiB9IGZyb20gJy4uL25hdic7XG5pbXBvcnQgeyBzdG9yZSB9IGZyb20gJy4uL3N0b3JlJztcbmltcG9ydCB7IGRyYXdXaWRnZXQsIHR5cGUgV2lkZ2V0VGFiIH0gZnJvbSAnLi9kcmF3JztcbmltcG9ydCB7IGxvYWRXaWRnZXQgfSBmcm9tICcuL2xvYWQnO1xuaW1wb3J0IHsgcGlja1NpemUsIHR5cGUgV2lkZ2V0U2l6ZSB9IGZyb20gJy4vc2l6ZSc7XG5cbmV4cG9ydCBjb25zdCBWSUVXX1dJREdFVCA9ICdnaXRodWItd2lkZ2V0JztcblxuZXhwb3J0IGNsYXNzIEdpdGh1YldpZGdldFZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHByaXZhdGUgdGFiOiBXaWRnZXRUYWIgPSAncHVsbHMnO1xuICBwcml2YXRlIHNpemU6IFdpZGdldFNpemUgPSAnc21hbGwnO1xuICBwcml2YXRlIHNlcSA9IDA7XG4gIHByaXZhdGUgZXJyb3IgPSAnJztcbiAgcHJpdmF0ZSBvYnNlcnZlcjogUmVzaXplT2JzZXJ2ZXIgfCBudWxsID0gbnVsbDtcblxuICBjb25zdHJ1Y3RvcihsZWFmOiBXb3Jrc3BhY2VMZWFmLCBwcml2YXRlIHBsdWdpbjogR2l0aHViUGx1Z2luKSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcgeyByZXR1cm4gVklFV19XSURHRVQ7IH1cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHsgcmV0dXJuICdHaXRIdWInOyB9XG4gIGdldEljb24oKTogc3RyaW5nIHsgcmV0dXJuICdnaXQtcHVsbC1yZXF1ZXN0JzsgfVxuXG4gIGdldFN0YXRlKCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgICByZXR1cm4geyB0YWI6IHRoaXMudGFiIH07XG4gIH1cblxuICAvKiogVGhlIHRhYiBpcyBzYXZlZCB3aXRoIHRoZSBsYXlvdXQgYnV0IGlzIG5vdCBhIHNjcmVlbjogaXQgbmV2ZXIgYWRkcyBhIEJhY2sgc3RlcC4gKi9cbiAgYXN5bmMgc2V0U3RhdGUoc3RhdGU6IHVua25vd24sIHJlc3VsdDogVmlld1N0YXRlUmVzdWx0KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgdCA9IChzdGF0ZSBhcyB7IHRhYj86IHVua25vd24gfSB8IG51bGwpPy50YWI7XG4gICAgdGhpcy50YWIgPSB0ID09PSAnY29tbWl0cycgPyAnY29tbWl0cycgOiAncHVsbHMnO1xuICAgIGF3YWl0IHN1cGVyLnNldFN0YXRlKHN0YXRlLCByZXN1bHQpO1xuICAgIHZvaWQgdGhpcy5yZW5kZXIoKTtcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5hZGRDbGFzcygnZ2l0aHViLXdpZGdldC1wYW5lJyk7XG4gICAgdGhpcy5vYnNlcnZlciA9IG5ldyBSZXNpemVPYnNlcnZlcigoKSA9PiB7XG4gICAgICBjb25zdCBzaXplID0gcGlja1NpemUodGhpcy5jb250ZW50RWwuY2xpZW50SGVpZ2h0KTtcbiAgICAgIGlmIChzaXplICE9PSB0aGlzLnNpemUpIHZvaWQgdGhpcy5yZW5kZXIoKTtcbiAgICB9KTtcbiAgICB0aGlzLm9ic2VydmVyLm9ic2VydmUodGhpcy5jb250ZW50RWwpO1xuICAgIHRoaXMucmVnaXN0ZXIoc3RvcmUuc3Vic2NyaWJlKCgpID0+IHZvaWQgdGhpcy5yZW5kZXIoKSkpO1xuICAgIGF3YWl0IHRoaXMucmVuZGVyKCk7XG4gIH1cblxuICBvbkNsb3NlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMub2JzZXJ2ZXI/LmRpc2Nvbm5lY3QoKTtcbiAgICByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKCk7XG4gIH1cblxuICBhc3luYyByZW5kZXIoZm9yY2UgPSBmYWxzZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHNlcSA9ICsrdGhpcy5zZXE7XG4gICAgdGhpcy5zaXplID0gcGlja1NpemUodGhpcy5jb250ZW50RWwuY2xpZW50SGVpZ2h0KTtcbiAgICBjb25zdCB7IHNldHRpbmdzIH0gPSB0aGlzLnBsdWdpbjtcbiAgICBjb25zdCBzaXplID0gdGhpcy5zaXplO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgbG9hZFdpZGdldCh0aGlzLmFwcCwgc2V0dGluZ3MsIHNpemUsIHNldHRpbmdzLnByU3RhdGUsIHRoaXMudGFiLCBmb3JjZSk7XG4gICAgICBpZiAoc2VxICE9PSB0aGlzLnNlcSkgcmV0dXJuO1xuICAgICAgdGhpcy5lcnJvciA9ICcnO1xuICAgICAgdGhpcy5jb250ZW50RWwuZW1wdHkoKTtcbiAgICAgIGRyYXdXaWRnZXQodGhpcy5jb250ZW50RWwsIGRhdGEsIHtcbiAgICAgICAgc2l6ZSxcbiAgICAgICAgdGFiOiB0aGlzLnRhYixcbiAgICAgICAgc3RhdGU6IHNldHRpbmdzLnByU3RhdGUsXG4gICAgICAgIG9wZW46IChzKSA9PiB2b2lkIG9wZW5HaXRodWIodGhpcy5hcHAsIHMpLFxuICAgICAgICBzZXRUYWI6ICh0YWIpID0+IHtcbiAgICAgICAgICB0aGlzLnRhYiA9IHRhYjtcbiAgICAgICAgICB2b2lkIHRoaXMucmVuZGVyKCk7XG4gICAgICAgIH0sXG4gICAgICB9KTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBpZiAoc2VxICE9PSB0aGlzLnNlcSkgcmV0dXJuO1xuICAgICAgdGhpcy5lcnJvciA9IChlIGFzIEVycm9yKS5tZXNzYWdlO1xuICAgICAgdGhpcy5jb250ZW50RWwuZW1wdHkoKTtcbiAgICAgIHVpLmVycm9yU3RhdGUodGhpcy5jb250ZW50RWwsIHRoaXMuZXJyb3IsICgpID0+IHZvaWQgdGhpcy5yZW5kZXIodHJ1ZSksIHsgdmFyaWFudDogJ3BhbmUnIH0pO1xuICAgIH1cbiAgfVxufVxuIiwgIi8vIERyYXdzIHRoZSB0aHJlZSB3aWRnZXQgc2l6ZXMgZnJvbSBsb2FkZWQgZGF0YS4gUHVyZSBkcmF3aW5nOiB0aGUgY2FsbGVyIGxvYWRzLCBwaWNrcyB0aGUgc2l6ZSBhbmQgaGFuZGxlcyBvcGVuaW5nLlxuaW1wb3J0IHsgc2V0VG9vbHRpcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgYWdvLCBwclRvbmUgfSBmcm9tICcuLi9jb250ZXh0JztcbmltcG9ydCB0eXBlIHsgR2l0aHViU3RhdGUgfSBmcm9tICcuLi9uYXYnO1xuaW1wb3J0IHR5cGUgeyBDb21taXRTdW1tYXJ5LCBQdWxsU3VtbWFyeSB9IGZyb20gJy4uL3BhcnNlJztcbmltcG9ydCB0eXBlIHsgV2lkZ2V0U2l6ZSB9IGZyb20gJy4vc2l6ZSc7XG5cbmV4cG9ydCB0eXBlIFdpZGdldFRhYiA9ICdwdWxscycgfCAnY29tbWl0cyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgV2lkZ2V0RGF0YSB7XG4gIGJyYW5jaDogc3RyaW5nO1xuICAvKiogVGhlIHB1bGwgcmVxdWVzdCBvZiB0aGlzIGJyYW5jaCwgaWYgYW55LiAqL1xuICBwdWxsOiBQdWxsU3VtbWFyeSB8IG51bGw7XG4gIC8qKiBFdmVyeSBvcGVuIHB1bGwgcmVxdWVzdCAodGhlIGNvdW50KS4gKi9cbiAgb3BlbkNvdW50OiBudW1iZXI7XG4gIC8qKiBUaGUgbGlzdCB0aGUgd2lkZ2V0IHNob3dzLCBieSB0aGUgYHN0YXRlYCBvcHRpb24uICovXG4gIHB1bGxzOiBQdWxsU3VtbWFyeVtdO1xuICAvKiogT25seSBsb2FkZWQgZm9yIHRoZSBsYXJnZSBzaXplLiAqL1xuICBjb21taXRzOiBDb21taXRTdW1tYXJ5W107XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgV2lkZ2V0RW52IHtcbiAgc2l6ZTogV2lkZ2V0U2l6ZTtcbiAgdGFiOiBXaWRnZXRUYWI7XG4gIC8qKiBUaGUgcHVsbCByZXF1ZXN0IGZpbHRlciBpbiB1c2UsIG5hbWVkIGluIGVtcHR5IHN0YXRlcy4gKi9cbiAgc3RhdGU6IHN0cmluZztcbiAgb3BlbihzdGF0ZTogR2l0aHViU3RhdGUpOiB2b2lkO1xuICBzZXRUYWIodGFiOiBXaWRnZXRUYWIpOiB2b2lkO1xufVxuXG4vKiogTWFrZXMgYW4gZWxlbWVudCBhY3QgYXMgYSBidXR0b246IGNsaWNrLCBFbnRlciBhbmQgU3BhY2UgY2FsbCBgZm5gLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGFjdGl2YXRlKGVsOiBIVE1MRWxlbWVudCwgbGFiZWw6IHN0cmluZywgZm46ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgZWwuc2V0QXR0cigncm9sZScsICdidXR0b24nKTtcbiAgZWwuc2V0QXR0cigndGFiaW5kZXgnLCAnMCcpO1xuICBlbC5zZXRBdHRyKCdhcmlhLWxhYmVsJywgbGFiZWwpO1xuICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICBmbigpO1xuICB9KTtcbiAgZWwuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgaWYgKGUudGFyZ2V0ICE9PSBlbCB8fCAoZS5rZXkgIT09ICdFbnRlcicgJiYgZS5rZXkgIT09ICcgJykpIHJldHVybjtcbiAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICBmbigpO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcHVsbFN0YXR1cyhlbDogSFRNTEVsZW1lbnQsIHByOiBQdWxsU3VtbWFyeSB8IG51bGwpOiB2b2lkIHtcbiAgaWYgKCFwcikgcmV0dXJuIHZvaWQgZWwuY3JlYXRlU3Bhbih7IGNsczogJ2dpdGh1Yi13aWRnZXQtbXV0ZWQnLCB0ZXh0OiAnTm8gcHVsbCByZXF1ZXN0IGZvciB0aGlzIGJyYW5jaC4nIH0pO1xuICB1aS5zdGF0dXNUZXh0KGVsLCBwci5pc0RyYWZ0ID8gJ2RyYWZ0JyA6IHByLnN0YXRlLnRvTG93ZXJDYXNlKCksIHByLmlzRHJhZnQgPyAnZGVmYXVsdCcgOiBwclRvbmUocHIuc3RhdGUpKTtcbiAgY29uc3QgdCA9IGVsLmNyZWF0ZVNwYW4oeyBjbHM6ICdnaXRodWItd2lkZ2V0LXN0cm9uZycsIHRleHQ6IGBQUiAjJHtwci5udW1iZXJ9YCB9KTtcbiAgc2V0VG9vbHRpcCh0LCBwci50aXRsZSk7XG59XG5cbmZ1bmN0aW9uIHN1bW1hcnkoYm9keTogSFRNTEVsZW1lbnQsIGQ6IFdpZGdldERhdGEpOiB2b2lkIHtcbiAgY29uc3Qgc3RhdHVzID0gYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItd2lkZ2V0LXN0YXR1cycgfSk7XG4gIHB1bGxTdGF0dXMoc3RhdHVzLCBkLnB1bGwpO1xuICBib2R5LmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi13aWRnZXQtbXV0ZWQnLCB0ZXh0OiBgJHtkLm9wZW5Db3VudH0gb3BlbiBwdWxsIHJlcXVlc3Qke2Qub3BlbkNvdW50ID09PSAxID8gJycgOiAncyd9YCB9KTtcbn1cblxuZnVuY3Rpb24gcHVsbFJvd3MocGFyZW50OiBIVE1MRWxlbWVudCwgcHVsbHM6IFB1bGxTdW1tYXJ5W10sIGVudjogV2lkZ2V0RW52LCBtYXg6IG51bWJlcik6IHZvaWQge1xuICBpZiAoIXB1bGxzLmxlbmd0aCkgcmV0dXJuIHZvaWQgdWkuZW1wdHlTdGF0ZShwYXJlbnQsIGBObyBwdWxsIHJlcXVlc3RzICgke2Vudi5zdGF0ZX0pLmAsIHsgdmFyaWFudDogJ3BhbmUnIH0pO1xuICBmb3IgKGNvbnN0IHByIG9mIHB1bGxzLnNsaWNlKDAsIG1heCkpIHtcbiAgICBjb25zdCByb3cgPSB1aS5saXN0Um93KHBhcmVudCwgeyB0aXRsZTogYCMke3ByLm51bWJlcn0gJHtwci50aXRsZX1gLCBtZXRhOiBhZ28ocHIudXBkYXRlZEF0KSB9KTtcbiAgICBzZXRUb29sdGlwKHJvdywgcHIudGl0bGUpO1xuICAgIGFjdGl2YXRlKHJvdywgYE9wZW4gcHVsbCByZXF1ZXN0ICMke3ByLm51bWJlcn1gLCAoKSA9PiBlbnYub3Blbih7IHNjcmVlbjogJ3B1bGwnLCBudW1iZXI6IHByLm51bWJlciB9KSk7XG4gIH1cbn1cblxuZnVuY3Rpb24gY29tbWl0Um93cyhwYXJlbnQ6IEhUTUxFbGVtZW50LCBjb21taXRzOiBDb21taXRTdW1tYXJ5W10sIGVudjogV2lkZ2V0RW52KTogdm9pZCB7XG4gIGlmICghY29tbWl0cy5sZW5ndGgpIHJldHVybiB2b2lkIHVpLmVtcHR5U3RhdGUocGFyZW50LCAnTm8gY29tbWl0cy4nLCB7IHZhcmlhbnQ6ICdwYW5lJyB9KTtcbiAgZm9yIChjb25zdCBjIG9mIGNvbW1pdHMpIHtcbiAgICBjb25zdCByb3cgPSB1aS5saXN0Um93KHBhcmVudCwgeyB0aXRsZTogYy5zdWJqZWN0LCBtZXRhOiBhZ28oYy5kYXRlKSwgY2hpcHM6IFtjLnNob3J0XSB9KTtcbiAgICBzZXRUb29sdGlwKHJvdywgYy5zdWJqZWN0KTtcbiAgICBhY3RpdmF0ZShyb3csIGBPcGVuIGNvbW1pdCAke2Muc2hvcnR9YCwgKCkgPT4gZW52Lm9wZW4oeyBzY3JlZW46ICdjb21taXQnLCBzaGE6IGMuc2hhIH0pKTtcbiAgfVxufVxuXG4vKiogRHJhd3MgdGhlIHdpZGdldCBjYXJkIGZvciBgZW52LnNpemVgIGludG8gYHBhcmVudGAuIFJldHVybnMgdGhlIGNhcmQncyBlbGVtZW50LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRyYXdXaWRnZXQocGFyZW50OiBIVE1MRWxlbWVudCwgZDogV2lkZ2V0RGF0YSwgZW52OiBXaWRnZXRFbnYpOiBIVE1MRWxlbWVudCB7XG4gIGNvbnN0IGxhcmdlID0gZW52LnNpemUgPT09ICdsYXJnZSc7XG4gIGNvbnN0IGNhcmQgPSB1aS5jYXJkKHBhcmVudCwgeyB0aXRsZTogbGFyZ2UgPyAnR2l0SHViJyA6IGQuYnJhbmNoIH0pO1xuICBjb25zdCBlbCA9IGNhcmQuZWw7XG4gIGVsLmFkZENsYXNzKCdnaXRodWItd2lkZ2V0JywgYGlzLSR7ZW52LnNpemV9YCk7XG4gIGlmICghbGFyZ2UpIHNldFRvb2x0aXAoY2FyZC50aXRsZUVsID8/IGVsLCBkLmJyYW5jaCk7XG4gIGNvbnN0IGxpc3Q6IEdpdGh1YlN0YXRlID0geyBzY3JlZW46IGxhcmdlICYmIGVudi50YWIgPT09ICdjb21taXRzJyA/ICdjb21taXRzJyA6ICdwdWxscycgfTtcbiAgYWN0aXZhdGUoZWwsIGxhcmdlID8gJ09wZW4gdGhlIEdpdEh1YiB2aWV3JyA6IGBPcGVuIHRoZSBHaXRIdWIgdmlldyBmb3IgJHtkLmJyYW5jaH1gLCAoKSA9PiBlbnYub3BlbihsaXN0KSk7XG4gIGNvbnN0IGJvZHkgPSBjYXJkLmJvZHk7XG4gIGlmIChlbnYuc2l6ZSA9PT0gJ3NtYWxsJykgcmV0dXJuIHN1bW1hcnkoYm9keSwgZCksIGVsO1xuICBpZiAoZW52LnNpemUgPT09ICdtZWRpdW0nKSB7XG4gICAgc3VtbWFyeShib2R5LCBkKTtcbiAgICBwdWxsUm93cyhib2R5LmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi13aWRnZXQtcm93cycgfSksIGQucHVsbHMsIGVudiwgMik7XG4gICAgcmV0dXJuIGVsO1xuICB9XG4gIGNvbnN0IHRhYnMgPSB1aS50YWJzPFdpZGdldFRhYj4oYm9keSwge1xuICAgIHRhYnM6IFtcbiAgICAgIHsgaWQ6ICdwdWxscycsIHRleHQ6ICdQUnMnLCBiYWRnZTogZC5vcGVuQ291bnQgfSxcbiAgICAgIHsgaWQ6ICdjb21taXRzJywgdGV4dDogJ0NvbW1pdHMnIH0sXG4gICAgXSxcbiAgICB2YWx1ZTogZW52LnRhYixcbiAgICBvblNlbGVjdDogKGlkKSA9PiBlbnYuc2V0VGFiKGlkKSxcbiAgfSk7XG4gIC8vIEEgdGFiIHByZXNzIG11c3Qgbm90IGNvdW50IGFzIGEgY2xpY2sgb24gdGhlIGNhcmQuXG4gIHRhYnMuZWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4gZS5zdG9wUHJvcGFnYXRpb24oKSk7XG4gIHRhYnMuZWwuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiBlLnN0b3BQcm9wYWdhdGlvbigpKTtcbiAgY29uc3Qgcm93cyA9IGJvZHkuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLXdpZGdldC1yb3dzIGlzLXNjcm9sbCcgfSk7XG4gIGlmIChlbnYudGFiID09PSAnY29tbWl0cycpIGNvbW1pdFJvd3Mocm93cywgZC5jb21taXRzLCBlbnYpO1xuICBlbHNlIHB1bGxSb3dzKHJvd3MsIGQucHVsbHMsIGVudiwgMTAwKTtcbiAgcmV0dXJuIGVsO1xufVxuIiwgIi8vIExvYWRzIHdoYXQgdGhlIHdpZGdldCBzaG93cyBmcm9tIHRoZSBzaGFyZWQgc3RvcmUsIHNvIGFueSBudW1iZXIgb2Ygd2lkZ2V0cyBydW4gYGdoYCBvbmNlLlxuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBnaENvbnRleHQgfSBmcm9tICcuLi9jb250ZXh0JztcbmltcG9ydCB0eXBlIHsgUHJTdGF0ZSB9IGZyb20gJy4uL3BhcnNlJztcbmltcG9ydCB0eXBlIHsgU2V0dGluZ3MgfSBmcm9tICcuLi9zZXR0aW5ncyc7XG5pbXBvcnQgeyBzdG9yZSB9IGZyb20gJy4uL3N0b3JlJztcbmltcG9ydCB0eXBlIHsgV2lkZ2V0RGF0YSwgV2lkZ2V0VGFiIH0gZnJvbSAnLi9kcmF3JztcbmltcG9ydCB0eXBlIHsgV2lkZ2V0U2l6ZSB9IGZyb20gJy4vc2l6ZSc7XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkV2lkZ2V0KGFwcDogQXBwLCBzOiBTZXR0aW5ncywgc2l6ZTogV2lkZ2V0U2l6ZSwgc3RhdGU6IFByU3RhdGUsIHRhYjogV2lkZ2V0VGFiLCBmb3JjZSA9IGZhbHNlKTogUHJvbWlzZTxXaWRnZXREYXRhPiB7XG4gIGNvbnN0IGN0eCA9IGdoQ29udGV4dChhcHAsIHMpO1xuICBjb25zdCBvID0geyBmb3JjZSB9O1xuICBjb25zdCBicmFuY2ggPSBhd2FpdCBzdG9yZS5jdXJyZW50QnJhbmNoKGN0eCwgbyk7XG4gIGNvbnN0IFtwdWxsLCBvcGVuLCBwdWxscywgY29tbWl0c10gPSBhd2FpdCBQcm9taXNlLmFsbChbXG4gICAgc3RvcmUuY3VycmVudFB1bGwoY3R4LCBvKS5jYXRjaCgoKSA9PiBudWxsKSxcbiAgICBzdG9yZS5nZXRQdWxscyhjdHgsICdvcGVuJywgcy5wckxpbWl0LCBvKSxcbiAgICBzaXplID09PSAnc21hbGwnIHx8IHN0YXRlID09PSAnb3BlbicgPyBQcm9taXNlLnJlc29sdmUobnVsbCkgOiBzdG9yZS5nZXRQdWxscyhjdHgsIHN0YXRlLCBzLnByTGltaXQsIG8pLFxuICAgIHNpemUgPT09ICdsYXJnZScgJiYgdGFiID09PSAnY29tbWl0cycgPyBzdG9yZS5nZXRDb21taXRzKGN0eCwgcy5jb21taXRMaW1pdCwgbykgOiBQcm9taXNlLnJlc29sdmUoW10pLFxuICBdKTtcbiAgcmV0dXJuIHsgYnJhbmNoLCBwdWxsLCBvcGVuQ291bnQ6IG9wZW4ubGVuZ3RoLCBwdWxsczogcHVsbHMgPz8gb3BlbiwgY29tbWl0cyB9O1xufVxuIiwgIi8vIFB1cmUgaGVscGVycyBvZiB0aGUgd2lkZ2V0OiB3aGljaCBzaXplIGZpdHMsIGFuZCB3aGF0IGEgY29kZSBibG9jaydzIGJvZHkgYXNrcyBmb3IuIE5vIE9ic2lkaWFuIGltcG9ydHMgKHRlc3RzIHJ1biB1bmRlciBOb2RlKS5cbmltcG9ydCB0eXBlIHsgUHJTdGF0ZSB9IGZyb20gJy4uL3BhcnNlJztcblxuZXhwb3J0IHR5cGUgV2lkZ2V0U2l6ZSA9ICdzbWFsbCcgfCAnbWVkaXVtJyB8ICdsYXJnZSc7XG5leHBvcnQgY29uc3QgU0laRVM6IFdpZGdldFNpemVbXSA9IFsnc21hbGwnLCAnbWVkaXVtJywgJ2xhcmdlJ107XG5cbi8qKiBSb29tIGVhY2ggc2l6ZSBuZWVkcywgaW4gcHggb2YgcGFuZSBoZWlnaHQuIFNtYWxsIGlzIGFib3V0IDE2MCwgbWVkaXVtIGFib3V0IDI4MCwgbGFyZ2UgZmlsbHMgdGhlIHBhbmVsLiAqL1xuZXhwb3J0IGNvbnN0IE1FRElVTV9NSU4gPSAyODA7XG5leHBvcnQgY29uc3QgTEFSR0VfTUlOID0gNDIwO1xuXG4vKiogVGhlIGxhcmdlc3Qgc2l6ZSB0aGF0IGZpdHMgYSBwYW5lIG9mIHRoaXMgaGVpZ2h0LiBBbiB1bm1lYXN1cmVkIHBhbmUgKDApIGdldHMgc21hbGwuICovXG5leHBvcnQgZnVuY3Rpb24gcGlja1NpemUoaGVpZ2h0OiBudW1iZXIpOiBXaWRnZXRTaXplIHtcbiAgaWYgKGhlaWdodCA+PSBMQVJHRV9NSU4pIHJldHVybiAnbGFyZ2UnO1xuICBpZiAoaGVpZ2h0ID49IE1FRElVTV9NSU4pIHJldHVybiAnbWVkaXVtJztcbiAgcmV0dXJuICdzbWFsbCc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQmxvY2tPcHRpb25zIHtcbiAgc2l6ZTogV2lkZ2V0U2l6ZTtcbiAgc3RhdGU6IFByU3RhdGU7XG4gIC8qKiBPbmUgbWVzc2FnZSBwZXIgYmFkIGxpbmU7IHRoZSBibG9jayBzaG93cyB0aGVtIGluIGEgY2FsbG91dC4gKi9cbiAgZXJyb3JzOiBzdHJpbmdbXTtcbn1cblxuY29uc3QgU1RBVEVTOiBQclN0YXRlW10gPSBbJ29wZW4nLCAnY2xvc2VkJywgJ21lcmdlZCcsICdhbGwnXTtcblxuLyoqIFJlYWRzIHRoZSBsaW5lcyBvZiBhIGBnaXRodWItd2lkZ2V0YCBibG9jayBib2R5OiBgc2l6ZTogc21hbGx8bWVkaXVtfGxhcmdlYCwgYHN0YXRlOiBvcGVufGNsb3NlZHxtZXJnZWR8YWxsYC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUJsb2NrKHNvdXJjZTogc3RyaW5nLCBmYWxsYmFja1N0YXRlOiBQclN0YXRlID0gJ29wZW4nKTogQmxvY2tPcHRpb25zIHtcbiAgY29uc3Qgb3V0OiBCbG9ja09wdGlvbnMgPSB7IHNpemU6ICdtZWRpdW0nLCBzdGF0ZTogZmFsbGJhY2tTdGF0ZSwgZXJyb3JzOiBbXSB9O1xuICBmb3IgKGNvbnN0IHJhdyBvZiBzb3VyY2Uuc3BsaXQoL1xccj9cXG4vKSkge1xuICAgIGNvbnN0IGxpbmUgPSByYXcudHJpbSgpO1xuICAgIGlmICghbGluZSB8fCBsaW5lLnN0YXJ0c1dpdGgoJyMnKSkgY29udGludWU7XG4gICAgY29uc3QgbSA9IC9eKFtBLVphLXpdKylcXHMqOlxccyooLiopJC8uZXhlYyhsaW5lKTtcbiAgICBpZiAoIW0pIHtcbiAgICAgIG91dC5lcnJvcnMucHVzaChgTm90IGEgXCJuYW1lOiB2YWx1ZVwiIGxpbmU6ICR7bGluZX1gKTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBjb25zdCBrZXkgPSBtWzFdLnRvTG93ZXJDYXNlKCk7XG4gICAgY29uc3QgdmFsdWUgPSBtWzJdLnRyaW0oKS50b0xvd2VyQ2FzZSgpO1xuICAgIGlmIChrZXkgPT09ICdzaXplJykge1xuICAgICAgaWYgKFNJWkVTLmluY2x1ZGVzKHZhbHVlIGFzIFdpZGdldFNpemUpKSBvdXQuc2l6ZSA9IHZhbHVlIGFzIFdpZGdldFNpemU7XG4gICAgICBlbHNlIG91dC5lcnJvcnMucHVzaChgc2l6ZSBtdXN0IGJlIHNtYWxsLCBtZWRpdW0gb3IgbGFyZ2UsIG5vdCBcIiR7bVsyXS50cmltKCl9XCIuYCk7XG4gICAgfSBlbHNlIGlmIChrZXkgPT09ICdzdGF0ZScpIHtcbiAgICAgIGlmIChTVEFURVMuaW5jbHVkZXModmFsdWUgYXMgUHJTdGF0ZSkpIG91dC5zdGF0ZSA9IHZhbHVlIGFzIFByU3RhdGU7XG4gICAgICBlbHNlIG91dC5lcnJvcnMucHVzaChgc3RhdGUgbXVzdCBiZSBvcGVuLCBjbG9zZWQsIG1lcmdlZCBvciBhbGwsIG5vdCBcIiR7bVsyXS50cmltKCl9XCIuYCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIG91dC5lcnJvcnMucHVzaChgVW5rbm93biBvcHRpb24gXCIke21bMV19XCIuIFVzZSBzaXplIG9yIHN0YXRlLmApO1xuICAgIH1cbiAgfVxuICByZXR1cm4gb3V0O1xufVxuIiwgIi8vIFRoZSBgZ2l0aHViLXdpZGdldGAgY29kZSBibG9jazogc2l6ZSBhbmQgb3B0aW9ucyBhcmUgbGluZXMgaW4gdGhlIGJsb2NrIGJvZHkuXG5pbXBvcnQgeyBNYXJrZG93blJlbmRlckNoaWxkLCB0eXBlIE1hcmtkb3duUG9zdFByb2Nlc3NvckNvbnRleHQgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIEdpdGh1YlBsdWdpbiBmcm9tICcuLi9tYWluJztcbmltcG9ydCB7IG9wZW5HaXRodWIgfSBmcm9tICcuLi9uYXYnO1xuaW1wb3J0IHsgc3RvcmUgfSBmcm9tICcuLi9zdG9yZSc7XG5pbXBvcnQgeyBkcmF3V2lkZ2V0LCB0eXBlIFdpZGdldFRhYiB9IGZyb20gJy4vZHJhdyc7XG5pbXBvcnQgeyBsb2FkV2lkZ2V0IH0gZnJvbSAnLi9sb2FkJztcbmltcG9ydCB7IHBhcnNlQmxvY2sgfSBmcm9tICcuL3NpemUnO1xuXG5leHBvcnQgZnVuY3Rpb24gcmVuZGVyQmxvY2socGx1Z2luOiBHaXRodWJQbHVnaW4sIHNvdXJjZTogc3RyaW5nLCBlbDogSFRNTEVsZW1lbnQsIGN0eDogTWFya2Rvd25Qb3N0UHJvY2Vzc29yQ29udGV4dCk6IHZvaWQge1xuICBjb25zdCBvcHRzID0gcGFyc2VCbG9jayhzb3VyY2UsIHBsdWdpbi5zZXR0aW5ncy5wclN0YXRlKTtcbiAgZWwuYWRkQ2xhc3MoJ2dpdGh1Yi13aWRnZXQtYmxvY2snKTtcbiAgaWYgKG9wdHMuZXJyb3JzLmxlbmd0aCkge1xuICAgIGZvciAoY29uc3QgdGV4dCBvZiBvcHRzLmVycm9ycykgdWkuY2FsbG91dChlbCwgeyB0b25lOiAnd2FybmluZycsIHRleHQgfSk7XG4gICAgcmV0dXJuO1xuICB9XG4gIGxldCB0YWI6IFdpZGdldFRhYiA9ICdwdWxscyc7XG4gIGxldCBzZXEgPSAwO1xuICBjb25zdCBob3N0ID0gZWwuY3JlYXRlRGl2KCk7XG4gIGNvbnN0IGRyYXcgPSBhc3luYyAoZm9yY2UgPSBmYWxzZSk6IFByb21pc2U8dm9pZD4gPT4ge1xuICAgIGNvbnN0IG15ID0gKytzZXE7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBsb2FkV2lkZ2V0KHBsdWdpbi5hcHAsIHBsdWdpbi5zZXR0aW5ncywgb3B0cy5zaXplLCBvcHRzLnN0YXRlLCB0YWIsIGZvcmNlKTtcbiAgICAgIGlmIChteSAhPT0gc2VxKSByZXR1cm47XG4gICAgICBob3N0LmVtcHR5KCk7XG4gICAgICBkcmF3V2lkZ2V0KGhvc3QsIGRhdGEsIHtcbiAgICAgICAgc2l6ZTogb3B0cy5zaXplLFxuICAgICAgICB0YWIsXG4gICAgICAgIHN0YXRlOiBvcHRzLnN0YXRlLFxuICAgICAgICBvcGVuOiAocykgPT4gdm9pZCBvcGVuR2l0aHViKHBsdWdpbi5hcHAsIHMpLFxuICAgICAgICBzZXRUYWI6ICh0KSA9PiB7XG4gICAgICAgICAgdGFiID0gdDtcbiAgICAgICAgICB2b2lkIGRyYXcoKTtcbiAgICAgICAgfSxcbiAgICAgIH0pO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGlmIChteSAhPT0gc2VxKSByZXR1cm47XG4gICAgICBob3N0LmVtcHR5KCk7XG4gICAgICB1aS5lcnJvclN0YXRlKGhvc3QsIChlIGFzIEVycm9yKS5tZXNzYWdlLCAoKSA9PiB2b2lkIGRyYXcodHJ1ZSksIHsgdmFyaWFudDogJ3BhbmUnIH0pO1xuICAgIH1cbiAgfTtcbiAgdm9pZCBkcmF3KCk7XG4gIC8vIFN0b3BzIGxpc3RlbmluZyB3aGVuIHRoZSBub3RlIHJlZHJhd3Mgb3IgY2xvc2VzLlxuICBjb25zdCBjaGlsZCA9IG5ldyBNYXJrZG93blJlbmRlckNoaWxkKGVsKTtcbiAgY2hpbGQucmVnaXN0ZXIoc3RvcmUuc3Vic2NyaWJlKCgpID0+IHZvaWQgZHJhdygpKSk7XG4gIGN0eC5hZGRDaGlsZChjaGlsZCk7XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQ0EsSUFBQUEsbUJBQTJDO0FBQzNDLElBQUFDLG9CQUFtQjs7O0FDWVosSUFBTSxtQkFBNkI7QUFBQSxFQUN4QyxVQUFVO0FBQUEsRUFDVixRQUFRO0FBQUEsRUFDUixTQUFTO0FBQUEsRUFDVCxTQUFTO0FBQUEsRUFDVCxhQUFhO0FBQUEsRUFDYixlQUFlO0FBQ2pCO0FBRUEsSUFBTSxZQUF1QixDQUFDLFFBQVEsVUFBVSxVQUFVLEtBQUs7QUFFL0QsU0FBUyxNQUFNLE9BQWdCLFVBQTBCO0FBQ3ZELFFBQU0sSUFBSSxPQUFPLFVBQVUsV0FBVyxRQUFRLE9BQU8sU0FBUyxPQUFPLEtBQUssR0FBRyxFQUFFO0FBQy9FLFNBQU8sT0FBTyxTQUFTLENBQUMsSUFBSSxLQUFLLElBQUksS0FBSyxLQUFLLElBQUksR0FBRyxLQUFLLE1BQU0sQ0FBQyxDQUFDLENBQUMsSUFBSTtBQUMxRTtBQUdPLFNBQVMsYUFBYSxPQUEwQjtBQUNyRCxRQUFNLElBQUssVUFBVSxRQUFRLE9BQU8sVUFBVSxXQUFXLFFBQVEsQ0FBQztBQUNsRSxTQUFPO0FBQUEsSUFDTCxVQUFVLE9BQU8sRUFBRSxhQUFhLFdBQVcsRUFBRSxXQUFXLGlCQUFpQjtBQUFBLElBQ3pFLFFBQVEsT0FBTyxFQUFFLFdBQVcsWUFBWSxFQUFFLE9BQU8sS0FBSyxJQUFJLEVBQUUsU0FBUyxpQkFBaUI7QUFBQSxJQUN0RixTQUFTLFVBQVUsU0FBUyxFQUFFLE9BQWtCLElBQUssRUFBRSxVQUFzQixpQkFBaUI7QUFBQSxJQUM5RixTQUFTLE1BQU0sRUFBRSxTQUFTLGlCQUFpQixPQUFPO0FBQUEsSUFDbEQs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VUFBTSxTQUFTLE9BQU8sU0FBUyxPQUFPLE9BQU8sRUFBRSxFQUFFLFFBQVEsTUFBTSxFQUFFLEdBQUcsRUFBRTtBQUN0RSxRQUFJLE9BQU8sU0FBUyxNQUFNLEVBQUcsT0FBTSxXQUFXLEtBQUssS0FBSyxFQUFFLFFBQVEsUUFBUSxPQUFPLENBQUM7QUFBQSxFQUNwRjtBQUFBLEVBRUEsTUFBTSxrQkFBaUM7QUFDckMsUUFBSTtBQUNGLFlBQU0sS0FBSyxNQUFNLE1BQU0sWUFBWSxVQUFVLEtBQUssS0FBSyxLQUFLLFFBQVEsR0FBRyxFQUFFLE9BQU8sS0FBSyxDQUFDO0FBQ3RGLFVBQUksQ0FBQyxHQUFJLFFBQU8sS0FBSyxxQkFBRyxPQUFPLGtDQUFrQztBQUNqRSxZQUFNLFdBQVcsS0FBSyxLQUFLLEVBQUUsUUFBUSxRQUFRLFFBQVEsR0FBRyxPQUFPLENBQUM7QUFBQSxJQUNsRSxTQUFTLEdBQUc7QUFDViwyQkFBRyxPQUFRLEVBQVksU0FBUyxFQUFFLE1BQU0sUUFBUSxDQUFDO0FBQUEsSUFDbkQ7QUFBQSxFQUNGO0FBQUE7QUFBQSxFQUdBLE1BQU0saUJBQWdDO0FBQ3BDLFVBQU0sS0FBSyxLQUFLO0FBQ2hCLFFBQUksQ0FBQyxHQUFJO0FBQ1QsUUFBSSxDQUFDLEtBQUssU0FBUyxlQUFlO0FBQ2hDLFNBQUcsS0FBSztBQUNSO0FBQUEsSUFDRjtBQUNBLE9BQUcsS0FBSztBQUNSLFFBQUk7QUFDRixZQUFNLE1BQU0sVUFBVSxLQUFLLEtBQUssS0FBSyxRQUFRO0FBQzdDLFlBQU0sU0FBUyxNQUFNLE1BQU0sY0FBYyxHQUFHO0FBQzVDLFlBQU0sS0FBSyxNQUFNLE1BQU0sWUFBWSxHQUFHLEVBQUUsTUFBTSxNQUFNLElBQUk7QUFDeEQsU0FBRyxRQUFRLEtBQUssR0FBRyxNQUFNLGFBQVUsR0FBRyxNQUFNLEtBQUssTUFBTTtBQUN2RCxTQUFHLFFBQVE7QUFBQSxJQUNiLFFBQVE7QUFDTixTQUFHLFFBQVEsUUFBUTtBQUNuQixTQUFHLFFBQVE7QUFBQSxJQUNiO0FBQUEsRUFDRjtBQUNGOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X2hlbGVuaXRlIiwgIm1haW4iLCAiaW1wb3J0X2hlbGVuaXRlIiwgImxpc3QiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJjbGFtcCIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAibGlzdCIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIl0KfQo=
