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
var import_obsidian4 = require("obsidian");
var import_helenite5 = require("helenite");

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

// src/sidebar-view.ts
var import_obsidian2 = require("obsidian");
var import_helenite3 = require("helenite");

// src/gh.ts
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

// src/detail-view.ts
var import_obsidian = require("obsidian");
var import_helenite2 = require("helenite");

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

// src/detail-body.ts
var import_helenite = require("helenite");
function renderPullBody(side, main, pr, md) {
  import_helenite.ui.keyValue(side, [
    { key: "Review", value: pr.reviewDecision || "None" },
    { key: "Labels", value: pr.labels },
    { key: "Changes", value: `+${pr.additions} \u2212${pr.deletions}` },
    { key: "Files", value: `${pr.changedFiles}` },
    { key: "Updated", value: ago(pr.updatedAt) }
  ]);
  if (pr.checks.length) {
    const group = import_helenite.ui.listGroup(side, { title: "Checks", count: pr.checks.length });
    for (const c of pr.checks) {
      import_helenite.ui.listRow(group.body, { title: c.name, status: { text: c.conclusion.toLowerCase() || "pending", tone: checkTone(c.conclusion) } });
    }
  }
  import_helenite.ui.sectionHeading(main, { title: "Description", level: 3 });
  md(main.createDiv({ cls: "github-md" }), pr.body.trim() || "No description.");
  import_helenite.ui.sectionHeading(main, { title: "Comments", level: 3, extra: `${pr.comments.length}` });
  if (!pr.comments.length) return void import_helenite.ui.emptyState(main, "No comments yet.", { variant: "inline" });
  const thread = import_helenite.ui.thread(main);
  for (const c of pr.comments) {
    const card = import_helenite.ui.card(thread.entry().el, { title: `${c.author} \xB7 ${ago(c.createdAt)}`, compact: true });
    md(card.body.createDiv({ cls: "github-md" }), c.body.trim());
  }
}
function renderCommitBody(side, main, c, md) {
  import_helenite.ui.keyValue(side, [
    { key: "Commit", value: c.sha },
    { key: "Author", value: `${c.author}` },
    { key: "Email", value: c.email },
    { key: "Date", value: ago(c.date) }
  ]);
  const lines = c.stat.split("\n").filter((l) => l.trim());
  const files = lines.filter((l) => l.includes("|"));
  if (files.length) {
    const group = import_helenite.ui.listGroup(side, { title: "Files changed", count: files.length });
    for (const line of files) {
      const [name, change] = line.split("|");
      import_helenite.ui.listRow(group.body, { title: name.trim(), meta: change.trim() });
    }
  }
  import_helenite.ui.sectionHeading(main, { title: "Message", level: 3 });
  md(main.createDiv({ cls: "github-md" }), c.body || c.subject);
}

// src/detail-view.ts
var VIEW_DETAIL = "github-detail";
async function openDetail(app, state) {
  const leaf = app.workspace.getLeavesOfType(VIEW_DETAIL)[0] ?? app.workspace.getLeaf("tab");
  await leaf.setViewState({ type: VIEW_DETAIL, active: true, state });
  app.workspace.revealLeaf(leaf);
}
function parseState(raw) {
  if (!raw || typeof raw !== "object") return null;
  const s = raw;
  if (s.kind === "pull" && typeof s.number === "number") return { kind: "pull", number: s.number };
  if (s.kind === "commit" && typeof s.sha === "string") return { kind: "commit", sha: s.sha };
  return null;
}
var GithubDetailView = class extends import_obsidian.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
  }
  plugin;
  state = null;
  loaded = null;
  loading = false;
  error = "";
  seq = 0;
  /** Owns the markdown the view draws; its children are unloaded when the view closes. */
  markdown = new import_obsidian.Component();
  md = (parent, text) => {
    void import_obsidian.MarkdownRenderer.render(this.app, text, parent, "", this.markdown);
  };
  getViewType() {
    return VIEW_DETAIL;
  }
  getDisplayText() {
    if (!this.state) return "GitHub";
    return this.state.kind === "pull" ? `PR #${this.state.number}` : `Commit ${this.state.sha.slice(0, 7)}`;
  }
  getIcon() {
    return "git-pull-request";
  }
  getState() {
    return this.state ? { ...this.state } : {};
  }
  async setState(state, result) {
    this.state = parseState(state);
    this.loaded = null;
    this.error = "";
    result.history = true;
    await super.setState(state, result);
    this.draw();
    void this.fetchItem();
  }
  async onOpen() {
    this.addChild(this.markdown);
    this.contentEl.addClass("github-detail");
    this.draw();
  }
  async fetchItem() {
    const s = this.state;
    if (!s) return;
    const seq = ++this.seq;
    this.loading = true;
    this.error = "";
    this.draw();
    try {
      const ctx = ghContext(this.app, this.plugin.settings);
      const loaded = s.kind === "pull" ? { kind: "pull", data: await getPull(ctx, s.number) } : { kind: "commit", data: await getCommit(ctx, s.sha) };
      if (seq === this.seq) this.loaded = loaded;
    } catch (e) {
      if (seq === this.seq) this.error = e.message;
    } finally {
      if (seq === this.seq) {
        this.loading = false;
        this.draw();
      }
    }
  }
  draw() {
    const el = this.contentEl;
    el.empty();
    el.addClass("github-detail");
    if (!this.state) {
      import_helenite2.ui.emptyState(el, "Open a pull request or commit from the GitHub sidebar.");
      return;
    }
    const bar = import_helenite2.ui.toolbar(el, { sticky: true });
    import_helenite2.ui.button(bar, { icon: "refresh-cw", label: "Refresh", variant: "icon", onClick: () => void this.fetchItem() });
    if (this.loaded?.kind === "pull") {
      const url = this.loaded.data.url;
      import_helenite2.ui.button(bar, { icon: "external-link", label: "Open on GitHub", variant: "icon", onClick: () => window.open(url) });
    }
    if (this.error) return void import_helenite2.ui.errorState(el, this.error, () => void this.fetchItem());
    if (this.loading && !this.loaded) return void import_helenite2.ui.loadingState(el, "Loading\u2026");
    if (!this.loaded) return;
    this.drawHeader(el, this.loaded);
    const wrap = el.createDiv({ cls: "github-split-wrap" });
    const split = wrap.createDiv({ cls: "github-split" });
    const side = split.createDiv({ cls: "github-side" });
    const main = split.createDiv({ cls: "github-main" });
    if (this.loaded.kind === "pull") renderPullBody(side, main, this.loaded.data, this.md);
    else renderCommitBody(side, main, this.loaded.data, this.md);
  }
  drawHeader(el, loaded) {
    const head = el.createDiv({ cls: "github-head" });
    if (loaded.kind === "pull") {
      const pr = loaded.data;
      head.createEl("h2", { cls: "github-title", text: `${pr.title}` });
      const meta = head.createDiv({ cls: "github-meta" });
      import_helenite2.ui.statusText(meta, pr.isDraft ? "Draft" : pr.state.toLowerCase(), prTone(pr.state));
      meta.createSpan({ text: `#${pr.number} \xB7 ${pr.author} \xB7 opened ${ago(pr.createdAt)} \xB7 ${pr.headRefName} \u2192 ${pr.baseRefName}` });
    } else {
      const c = loaded.data;
      head.createEl("h2", { cls: "github-title", text: c.subject });
      head.createDiv({ cls: "github-meta", text: `${c.short} \xB7 ${c.author} \xB7 ${ago(c.date)}` });
    }
  }
};

// src/sidebar-view.ts
var VIEW_SIDEBAR = "github-sidebar";
var GithubSidebarView = class extends import_obsidian2.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
  }
  plugin;
  tab = "pulls";
  pulls = null;
  commits = null;
  loading = false;
  error = "";
  seq = 0;
  watch = null;
  getViewType() {
    return VIEW_SIDEBAR;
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
  async setState(state, result) {
    const tab = state?.tab;
    if (tab === "pulls" || tab === "commits") this.tab = tab;
    result.history = true;
    await super.setState(state, result);
    this.draw();
    void this.reload();
  }
  async onOpen() {
    this.contentEl.addClass("github-sidebar");
    this.watch = import_helenite3.ui.watchPane(this.contentEl, () => this.draw());
    this.draw();
    void this.reload();
  }
  onClose() {
    this.watch?.stop();
    return Promise.resolve();
  }
  /** Reloads the list of the tab on show. A refresh from the command palette reloads both. */
  async reload() {
    const seq = ++this.seq;
    this.loading = true;
    this.error = "";
    this.draw();
    try {
      const ctx = ghContext(this.app, this.plugin.settings);
      const { prState, prLimit, commitLimit } = this.plugin.settings;
      if (this.tab === "pulls") {
        const pulls = await listPulls(ctx, prState, prLimit);
        if (seq === this.seq) this.pulls = pulls;
      } else {
        const commits = await listCommits(ctx, commitLimit);
        if (seq === this.seq) this.commits = commits;
      }
    } catch (e) {
      if (seq === this.seq) this.error = e.message;
    } finally {
      if (seq === this.seq) {
        this.loading = false;
        this.draw();
      }
    }
  }
  draw() {
    const el = this.contentEl;
    el.empty();
    const bar = import_helenite3.ui.toolbar(el, { label: "GitHub", sticky: true });
    import_helenite3.ui.tabs(bar, {
      tabs: [
        { id: "pulls", text: "Pull requests", badge: this.pulls?.length },
        { id: "commits", text: "Commits", badge: this.commits?.length }
      ],
      value: this.tab,
      onSelect: (id) => void this.leaf.setViewState({ type: VIEW_SIDEBAR, active: true, state: { tab: id } })
    });
    import_helenite3.ui.button(bar, { icon: "refresh-cw", label: "Refresh", variant: "icon", onClick: () => void this.reload() });
    if (this.error) return void import_helenite3.ui.errorState(el, this.error, () => void this.reload(), { variant: "pane" });
    if (this.loading && !this.itemsForTab().length) return void import_helenite3.ui.loadingState(el, "Loading\u2026");
    if (this.tab === "pulls") this.drawPulls(el);
    else this.drawCommits(el);
  }
  itemsForTab() {
    return (this.tab === "pulls" ? this.pulls : this.commits) ?? [];
  }
  drawPulls(el) {
    const pulls = this.pulls ?? [];
    if (!pulls.length) return void import_helenite3.ui.emptyState(el, "No pull requests.", { variant: "pane" });
    const group = import_helenite3.ui.listGroup(el, { title: "Pull requests", count: pulls.length });
    for (const pr of pulls) {
      const state = pr.isDraft ? "draft" : pr.state.toLowerCase();
      import_helenite3.ui.listRow(group.body, {
        title: `#${pr.number} ${pr.title}`,
        sub: `${pr.author} \xB7 ${pr.headRefName}`,
        meta: ago(pr.updatedAt),
        status: { text: state, tone: pr.isDraft ? "default" : prTone(pr.state) },
        onClick: () => void openDetail(this.app, { kind: "pull", number: pr.number })
      });
    }
  }
  drawCommits(el) {
    const commits = this.commits ?? [];
    if (!commits.length) return void import_helenite3.ui.emptyState(el, "No commits.", { variant: "pane" });
    const group = import_helenite3.ui.listGroup(el, { title: "Commits", count: commits.length });
    for (const c of commits) {
      import_helenite3.ui.listRow(group.body, {
        title: c.subject,
        sub: c.author,
        meta: ago(c.date),
        chips: [c.short],
        onClick: () => void openDetail(this.app, { kind: "commit", sha: c.sha })
      });
    }
  }
};

// src/settings-tab.ts
var import_obsidian3 = require("obsidian");
var import_helenite4 = require("helenite");
var GithubSettingTab = class extends import_obsidian3.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  plugin;
  display() {
    const { containerEl } = this;
    containerEl.empty();
    const s = this.plugin.settings;
    const save = () => this.plugin.save();
    const repo = import_helenite4.ui.settings.section(containerEl, "Repository");
    new import_obsidian3.Setting(repo).setName("Repository folder").setDesc("The folder of the git repository. Empty uses this vault\u2019s folder.").addText(
      (t) => t.setPlaceholder("Vault folder").setValue(s.repoPath).onChange(async (v) => {
        s.repoPath = v.trim();
        await save();
      })
    );
    new import_obsidian3.Setting(repo).setName("GitHub CLI").setDesc('The command for gh. Sign in first with "gh auth login" in a terminal.').addText(
      (t) => t.setPlaceholder("gh").setValue(s.ghPath).onChange(async (v) => {
        s.ghPath = v.trim() || "gh";
        await save();
      })
    );
    const lists = import_helenite4.ui.settings.section(containerEl, "Lists");
    new import_obsidian3.Setting(lists).setName("Pull requests to show").addDropdown(
      (d) => d.addOptions({ open: "Open", closed: "Closed", merged: "Merged", all: "All" }).setValue(s.prState).onChange(async (v) => {
        s.prState = v;
        await save();
      })
    );
    new import_obsidian3.Setting(lists).setName("Pull request limit").setDesc("1 to 100.").addText(
      (t) => t.setValue(String(s.prLimit)).onChange(async (v) => {
        s.prLimit = clamp2(v, s.prLimit);
        await save();
      })
    );
    new import_obsidian3.Setting(lists).setName("Commit limit").setDesc("1 to 100.").addText(
      (t) => t.setValue(String(s.commitLimit)).onChange(async (v) => {
        s.commitLimit = clamp2(v, s.commitLimit);
        await save();
      })
    );
    const status = import_helenite4.ui.settings.section(containerEl, "Status bar");
    new import_obsidian3.Setting(status).setName("Show the branch and its pull request").addToggle(
      (t) => t.setValue(s.showStatusBar).onChange(async (on) => {
        s.showStatusBar = on;
        await save();
        this.plugin.applyStatusBar();
      })
    );
  }
};
function clamp2(value, fallback) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? Math.min(100, Math.max(1, n)) : fallback;
}

// src/main.ts
var GithubPlugin = class extends import_obsidian4.Plugin {
  statusEl = null;
  timer = null;
  async onload() {
    this.settings = withDefaults(await this.loadData());
    this.registerView(VIEW_SIDEBAR, (leaf) => new GithubSidebarView(leaf, this));
    this.registerView(VIEW_DETAIL, (leaf) => new GithubDetailView(leaf, this));
    this.addRibbonIcon("git-pull-request", "GitHub", () => void this.openSidebar());
    this.addCommand({ id: "open-sidebar", name: "Open the GitHub sidebar", callback: () => void this.openSidebar() });
    this.addCommand({ id: "refresh", name: "Refresh the GitHub sidebar", callback: () => void this.refresh() });
    this.addCommand({ id: "open-pull", name: "Open a pull request by number", callback: () => void this.openPullByNumber() });
    this.addCommand({ id: "current-pull", name: "Open the pull request of this branch", callback: () => void this.openCurrentPull() });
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
  async save() {
    await this.saveData(this.settings);
  }
  async openSidebar() {
    const leaf = this.app.workspace.getRightLeaf(false);
    if (!leaf) return;
    await leaf.setViewState({ type: VIEW_SIDEBAR, active: true });
    this.app.workspace.revealLeaf(leaf);
  }
  /** Reloads every open sidebar. */
  async refresh() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_SIDEBAR)) {
      await leaf.view.reload?.();
    }
  }
  async openPullByNumber() {
    const raw = await import_helenite5.ui.prompt(this.app, { title: "Open a pull request", label: "Pull request number", placeholder: "42", action: "Open" });
    const number = Number.parseInt(String(raw ?? "").replace(/^#/, ""), 10);
    if (Number.isFinite(number)) await openDetail(this.app, { kind: "pull", number });
  }
  async openCurrentPull() {
    try {
      const pr = await currentPull(ghContext(this.app, this.settings));
      if (!pr) return void import_helenite5.ui.notice("This branch has no pull request.");
      await openDetail(this.app, { kind: "pull", number: pr.number });
    } catch (e) {
      import_helenite5.ui.notice(e.message, { kind: "error" });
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
      const branch = await currentBranch(ctx);
      const pr = await currentPull(ctx).catch(() => null);
      el.setText(pr ? `${branch} \xB7 PR #${pr.number}` : branch);
      el.title = "Open the pull request of this branch";
    } catch {
      el.setText("GitHub");
      el.title = "Not a git repository, or gh is not set up. Check the GitHub settings.";
    }
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL3NldHRpbmdzLnRzIiwgIi4uL3NyYy9zaWRlYmFyLXZpZXcudHMiLCAiLi4vc3JjL2doLnRzIiwgIi4uL3NyYy9wYXJzZS50cyIsICIuLi9zcmMvZGV0YWlsLXZpZXcudHMiLCAiLi4vc3JjL2NvbnRleHQudHMiLCAiLi4vc3JjL2RldGFpbC1ib2R5LnRzIiwgIi4uL3NyYy9zZXR0aW5ncy10YWIudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIGdpdGh1YjogYSBtb3JlIGludGVncmF0ZWQgR2l0SHViIHZpZXcgZm9yIEhlbGVuaXRlLiBTdGFydCB3aXRoIFJFQURNRS5tZC5cbmltcG9ydCB7IFBsdWdpbiwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyB3aXRoRGVmYXVsdHMsIHR5cGUgU2V0dGluZ3MgfSBmcm9tICcuL3NldHRpbmdzJztcbmltcG9ydCB7IEdpdGh1YlNpZGViYXJWaWV3LCBWSUVXX1NJREVCQVIgfSBmcm9tICcuL3NpZGViYXItdmlldyc7XG5pbXBvcnQgeyBHaXRodWJEZXRhaWxWaWV3LCBWSUVXX0RFVEFJTCwgb3BlbkRldGFpbCB9IGZyb20gJy4vZGV0YWlsLXZpZXcnO1xuaW1wb3J0IHsgR2l0aHViU2V0dGluZ1RhYiB9IGZyb20gJy4vc2V0dGluZ3MtdGFiJztcbmltcG9ydCB7IGdoQ29udGV4dCB9IGZyb20gJy4vY29udGV4dCc7XG5pbXBvcnQgeyBjdXJyZW50QnJhbmNoLCBjdXJyZW50UHVsbCB9IGZyb20gJy4vZ2gnO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBHaXRodWJQbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuICBkZWNsYXJlIHNldHRpbmdzOiBTZXR0aW5ncztcbiAgcHJpdmF0ZSBzdGF0dXNFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSB0aW1lcjogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG5cbiAgYXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuc2V0dGluZ3MgPSB3aXRoRGVmYXVsdHMoYXdhaXQgdGhpcy5sb2FkRGF0YSgpKTtcbiAgICB0aGlzLnJlZ2lzdGVyVmlldyhWSUVXX1NJREVCQVIsIChsZWFmOiBXb3Jrc3BhY2VMZWFmKSA9PiBuZXcgR2l0aHViU2lkZWJhclZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfREVUQUlMLCAobGVhZjogV29ya3NwYWNlTGVhZikgPT4gbmV3IEdpdGh1YkRldGFpbFZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMuYWRkUmliYm9uSWNvbignZ2l0LXB1bGwtcmVxdWVzdCcsICdHaXRIdWInLCAoKSA9PiB2b2lkIHRoaXMub3BlblNpZGViYXIoKSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdvcGVuLXNpZGViYXInLCBuYW1lOiAnT3BlbiB0aGUgR2l0SHViIHNpZGViYXInLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLm9wZW5TaWRlYmFyKCkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdyZWZyZXNoJywgbmFtZTogJ1JlZnJlc2ggdGhlIEdpdEh1YiBzaWRlYmFyJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5yZWZyZXNoKCkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdvcGVuLXB1bGwnLCBuYW1lOiAnT3BlbiBhIHB1bGwgcmVxdWVzdCBieSBudW1iZXInLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLm9wZW5QdWxsQnlOdW1iZXIoKSB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ2N1cnJlbnQtcHVsbCcsIG5hbWU6ICdPcGVuIHRoZSBwdWxsIHJlcXVlc3Qgb2YgdGhpcyBicmFuY2gnLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLm9wZW5DdXJyZW50UHVsbCgpIH0pO1xuICAgIHRoaXMuYWRkU2V0dGluZ1RhYihuZXcgR2l0aHViU2V0dGluZ1RhYih0aGlzLmFwcCwgdGhpcykpO1xuICAgIHRoaXMuc3RhdHVzRWwgPSB0aGlzLmFkZFN0YXR1c0Jhckl0ZW0oKTtcbiAgICB0aGlzLnN0YXR1c0VsLmFkZENsYXNzKCdnaXRodWItc3RhdHVzJyk7XG4gICAgdGhpcy5zdGF0dXNFbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHZvaWQgdGhpcy5vcGVuQ3VycmVudFB1bGwoKSk7XG4gICAgdGhpcy5yZWdpc3RlckludGVydmFsKHdpbmRvdy5zZXRJbnRlcnZhbCgoKSA9PiB0aGlzLmFwcGx5U3RhdHVzQmFyKCksIDUgKiA2MF8wMDApKTtcbiAgICB0aGlzLmFwcC53b3Jrc3BhY2Uub25MYXlvdXRSZWFkeSgoKSA9PiB0aGlzLmFwcGx5U3RhdHVzQmFyKCkpO1xuICB9XG5cbiAgb251bmxvYWQoKTogdm9pZCB7XG4gICAgdGhpcy5zdGF0dXNFbD8ucmVtb3ZlKCk7XG4gIH1cblxuICBhc3luYyBzYXZlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMuc2F2ZURhdGEodGhpcy5zZXR0aW5ncyk7XG4gIH1cblxuICBhc3luYyBvcGVuU2lkZWJhcigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBsZWFmID0gdGhpcy5hcHAud29ya3NwYWNlLmdldFJpZ2h0TGVhZihmYWxzZSk7XG4gICAgaWYgKCFsZWFmKSByZXR1cm47XG4gICAgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1NJREVCQVIsIGFjdGl2ZTogdHJ1ZSB9KTtcbiAgICB0aGlzLmFwcC53b3Jrc3BhY2UucmV2ZWFsTGVhZihsZWFmKTtcbiAgfVxuXG4gIC8qKiBSZWxvYWRzIGV2ZXJ5IG9wZW4gc2lkZWJhci4gKi9cbiAgYXN5bmMgcmVmcmVzaCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1NJREVCQVIpKSB7XG4gICAgICBhd2FpdCAobGVhZi52aWV3IGFzIHVua25vd24gYXMgeyByZWxvYWQ/OiAoKSA9PiBQcm9taXNlPHZvaWQ+IH0pLnJlbG9hZD8uKCk7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgb3BlblB1bGxCeU51bWJlcigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCByYXcgPSBhd2FpdCB1aS5wcm9tcHQodGhpcy5hcHAsIHsgdGl0bGU6ICdPcGVuIGEgcHVsbCByZXF1ZXN0JywgbGFiZWw6ICdQdWxsIHJlcXVlc3QgbnVtYmVyJywgcGxhY2Vob2xkZXI6ICc0MicsIGFjdGlvbjogJ09wZW4nIH0pO1xuICAgIGNvbnN0IG51bWJlciA9IE51bWJlci5wYXJzZUludChTdHJpbmcocmF3ID8/ICcnKS5yZXBsYWNlKC9eIy8sICcnKSwgMTApO1xuICAgIGlmIChOdW1iZXIuaXNGaW5pdGUobnVtYmVyKSkgYXdhaXQgb3BlbkRldGFpbCh0aGlzLmFwcCwgeyBraW5kOiAncHVsbCcsIG51bWJlciB9KTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5DdXJyZW50UHVsbCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgcHIgPSBhd2FpdCBjdXJyZW50UHVsbChnaENvbnRleHQodGhpcy5hcHAsIHRoaXMuc2V0dGluZ3MpKTtcbiAgICAgIGlmICghcHIpIHJldHVybiB2b2lkIHVpLm5vdGljZSgnVGhpcyBicmFuY2ggaGFzIG5vIHB1bGwgcmVxdWVzdC4nKTtcbiAgICAgIGF3YWl0IG9wZW5EZXRhaWwodGhpcy5hcHAsIHsga2luZDogJ3B1bGwnLCBudW1iZXI6IHByLm51bWJlciB9KTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICB1aS5ub3RpY2UoKGUgYXMgRXJyb3IpLm1lc3NhZ2UsIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgICB9XG4gIH1cblxuICAvKiogU2hvd3MgdGhlIGJyYW5jaCwgYW5kIGl0cyBwdWxsIHJlcXVlc3Qgd2hlbiB0aGVyZSBpcyBvbmUsIGluIHRoZSBzdGF0dXMgYmFyLiAqL1xuICBhc3luYyBhcHBseVN0YXR1c0JhcigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBlbCA9IHRoaXMuc3RhdHVzRWw7XG4gICAgaWYgKCFlbCkgcmV0dXJuO1xuICAgIGlmICghdGhpcy5zZXR0aW5ncy5zaG93U3RhdHVzQmFyKSB7XG4gICAgICBlbC5oaWRlKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGVsLnNob3coKTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgY3R4ID0gZ2hDb250ZXh0KHRoaXMuYXBwLCB0aGlzLnNldHRpbmdzKTtcbiAgICAgIGNvbnN0IGJyYW5jaCA9IGF3YWl0IGN1cnJlbnRCcmFuY2goY3R4KTtcbiAgICAgIGNvbnN0IHByID0gYXdhaXQgY3VycmVudFB1bGwoY3R4KS5jYXRjaCgoKSA9PiBudWxsKTtcbiAgICAgIGVsLnNldFRleHQocHIgPyBgJHticmFuY2h9IFx1MDBCNyBQUiAjJHtwci5udW1iZXJ9YCA6IGJyYW5jaCk7XG4gICAgICBlbC50aXRsZSA9ICdPcGVuIHRoZSBwdWxsIHJlcXVlc3Qgb2YgdGhpcyBicmFuY2gnO1xuICAgIH0gY2F0Y2gge1xuICAgICAgZWwuc2V0VGV4dCgnR2l0SHViJyk7XG4gICAgICBlbC50aXRsZSA9ICdOb3QgYSBnaXQgcmVwb3NpdG9yeSwgb3IgZ2ggaXMgbm90IHNldCB1cC4gQ2hlY2sgdGhlIEdpdEh1YiBzZXR0aW5ncy4nO1xuICAgIH1cbiAgfVxufVxuIiwgIi8vIFRoZSBwbHVnaW4ncyBzYXZlZCBkYXRhIChkYXRhLmpzb24pIGFuZCBpdHMgZGVmYXVsdHMuIFBsYWluIFR5cGVTY3JpcHQ6IHRlc3Qvc2V0dGluZ3MudGVzdC50cyBydW5zIGl0IHVuZGVyIE5vZGUuXG5pbXBvcnQgdHlwZSB7IFByU3RhdGUgfSBmcm9tICcuL3BhcnNlJztcblxuZXhwb3J0IGludGVyZmFjZSBTZXR0aW5ncyB7XG4gIC8qKiBUaGUgZ2l0IHJlcG9zaXRvcnkncyBmb2xkZXIuIEVtcHR5IG1lYW5zIHRoaXMgdmF1bHQncyBmb2xkZXIuICovXG4gIHJlcG9QYXRoOiBzdHJpbmc7XG4gIC8qKiBUaGUgR2l0SHViIENMSSBjb21tYW5kIChgZ2hgLCBvciBhIGZ1bGwgcGF0aCkuIEl0IG11c3QgYmUgc2lnbmVkIGluIHdpdGggYGdoIGF1dGggbG9naW5gLiAqL1xuICBnaFBhdGg6IHN0cmluZztcbiAgcHJTdGF0ZTogUHJTdGF0ZTtcbiAgcHJMaW1pdDogbnVtYmVyO1xuICBjb21taXRMaW1pdDogbnVtYmVyO1xuICBzaG93U3RhdHVzQmFyOiBib29sZWFuO1xufVxuXG5leHBvcnQgY29uc3QgREVGQVVMVF9TRVRUSU5HUzogU2V0dGluZ3MgPSB7XG4gIHJlcG9QYXRoOiAnJyxcbiAgZ2hQYXRoOiAnZ2gnLFxuICBwclN0YXRlOiAnb3BlbicsXG4gIHByTGltaXQ6IDMwLFxuICBjb21taXRMaW1pdDogMzAsXG4gIHNob3dTdGF0dXNCYXI6IHRydWUsXG59O1xuXG5jb25zdCBQUl9TVEFURVM6IFByU3RhdGVbXSA9IFsnb3BlbicsICdjbG9zZWQnLCAnbWVyZ2VkJywgJ2FsbCddO1xuXG5mdW5jdGlvbiBjbGFtcCh2YWx1ZTogdW5rbm93biwgZmFsbGJhY2s6IG51bWJlcik6IG51bWJlciB7XG4gIGNvbnN0IG4gPSB0eXBlb2YgdmFsdWUgPT09ICdudW1iZXInID8gdmFsdWUgOiBOdW1iZXIucGFyc2VJbnQoU3RyaW5nKHZhbHVlKSwgMTApO1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKG4pID8gTWF0aC5taW4oMTAwLCBNYXRoLm1heCgxLCBNYXRoLnJvdW5kKG4pKSkgOiBmYWxsYmFjaztcbn1cblxuLyoqIFdoYXQgYGxvYWREYXRhKClgIHJldHVybmVkIChudWxsIG9uIHRoZSBmaXJzdCBydW4pLCB3aXRoIGV2ZXJ5IG1pc3Npbmcgb3IgYmFkIHNldHRpbmcgZmlsbGVkIGluIGZyb20gdGhlIGRlZmF1bHRzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHdpdGhEZWZhdWx0cyhzYXZlZDogdW5rbm93bik6IFNldHRpbmdzIHtcbiAgY29uc3QgcyA9IChzYXZlZCAhPT0gbnVsbCAmJiB0eXBlb2Ygc2F2ZWQgPT09ICdvYmplY3QnID8gc2F2ZWQgOiB7fSkgYXMgUGFydGlhbDxTZXR0aW5ncz47XG4gIHJldHVybiB7XG4gICAgcmVwb1BhdGg6IHR5cGVvZiBzLnJlcG9QYXRoID09PSAnc3RyaW5nJyA/IHMucmVwb1BhdGggOiBERUZBVUxUX1NFVFRJTkdTLnJlcG9QYXRoLFxuICAgIGdoUGF0aDogdHlwZW9mIHMuZ2hQYXRoID09PSAnc3RyaW5nJyAmJiBzLmdoUGF0aC50cmltKCkgPyBzLmdoUGF0aCA6IERFRkFVTFRfU0VUVElOR1MuZ2hQYXRoLFxuICAgIHByU3RhdGU6IFBSX1NUQVRFUy5pbmNsdWRlcyhzLnByU3RhdGUgYXMgUHJTdGF0ZSkgPyAocy5wclN0YXRlIGFzIFByU3RhdGUpIDogREVGQVVMVF9TRVRUSU5HUy5wclN0YXRlLFxuICAgIHByTGltaXQ6IGNsYW1wKHMucHJMaW1pdCwgREVGQVVMVF9TRVRUSU5HUy5wckxpbWl0KSxcbiAgICBjb21taXRMaW1pdDogY2xhbXAocy5jb21taXRMaW1pdCwgREVGQVVMVF9TRVRUSU5HUy5jb21taXRMaW1pdCksXG4gICAgc2hvd1N0YXR1c0JhcjogdHlwZW9mIHMuc2hvd1N0YXR1c0JhciA9PT0gJ2Jvb2xlYW4nID8gcy5zaG93U3RhdHVzQmFyIDogREVGQVVMVF9TRVRUSU5HUy5zaG93U3RhdHVzQmFyLFxuICB9O1xufVxuIiwgIi8vIFRoZSBzaWRlYmFyIHZpZXc6IHB1bGwgcmVxdWVzdHMgYW5kIGNvbW1pdHMgb2YgdGhlIHJlcG9zaXRvcnksIGFzIGxpc3RzLiBBIHJvdyBvcGVucyB0aGUgaXRlbSBpbiB0aGUgbWFpbiBwYW5lLlxuaW1wb3J0IHsgSXRlbVZpZXcsIHR5cGUgVmlld1N0YXRlUmVzdWx0LCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIEdpdGh1YlBsdWdpbiBmcm9tICcuL21haW4nO1xuaW1wb3J0IHsgbGlzdENvbW1pdHMsIGxpc3RQdWxscyB9IGZyb20gJy4vZ2gnO1xuaW1wb3J0IHR5cGUgeyBDb21taXRTdW1tYXJ5LCBQdWxsU3VtbWFyeSB9IGZyb20gJy4vcGFyc2UnO1xuaW1wb3J0IHsgb3BlbkRldGFpbCB9IGZyb20gJy4vZGV0YWlsLXZpZXcnO1xuaW1wb3J0IHsgYWdvLCBnaENvbnRleHQsIHByVG9uZSB9IGZyb20gJy4vY29udGV4dCc7XG5cbmV4cG9ydCBjb25zdCBWSUVXX1NJREVCQVIgPSAnZ2l0aHViLXNpZGViYXInO1xuXG50eXBlIFRhYiA9ICdwdWxscycgfCAnY29tbWl0cyc7XG5cbmV4cG9ydCBjbGFzcyBHaXRodWJTaWRlYmFyVmlldyBleHRlbmRzIEl0ZW1WaWV3IHtcbiAgcHJpdmF0ZSB0YWI6IFRhYiA9ICdwdWxscyc7XG4gIHByaXZhdGUgcHVsbHM6IFB1bGxTdW1tYXJ5W10gfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBjb21taXRzOiBDb21taXRTdW1tYXJ5W10gfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBsb2FkaW5nID0gZmFsc2U7XG4gIHByaXZhdGUgZXJyb3IgPSAnJztcbiAgcHJpdmF0ZSBzZXEgPSAwO1xuICBwcml2YXRlIHdhdGNoOiB7IHN0b3AoKTogdm9pZCB9IHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBwbHVnaW46IEdpdGh1YlBsdWdpbikge1xuICAgIHN1cGVyKGxlYWYpO1xuICB9XG5cbiAgZ2V0Vmlld1R5cGUoKTogc3RyaW5nIHsgcmV0dXJuIFZJRVdfU0lERUJBUjsgfVxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcgeyByZXR1cm4gJ0dpdEh1Yic7IH1cbiAgZ2V0SWNvbigpOiBzdHJpbmcgeyByZXR1cm4gJ2dpdC1wdWxsLXJlcXVlc3QnOyB9XG5cbiAgZ2V0U3RhdGUoKTogUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICAgIHJldHVybiB7IHRhYjogdGhpcy50YWIgfTtcbiAgfVxuXG4gIGFzeW5jIHNldFN0YXRlKHN0YXRlOiB1bmtub3duLCByZXN1bHQ6IFZpZXdTdGF0ZVJlc3VsdCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHRhYiA9IChzdGF0ZSBhcyB7IHRhYj86IHVua25vd24gfSB8IG51bGwpPy50YWI7XG4gICAgaWYgKHRhYiA9PT0gJ3B1bGxzJyB8fCB0YWIgPT09ICdjb21taXRzJykgdGhpcy50YWIgPSB0YWI7XG4gICAgcmVzdWx0Lmhpc3RvcnkgPSB0cnVlO1xuICAgIGF3YWl0IHN1cGVyLnNldFN0YXRlKHN0YXRlLCByZXN1bHQpO1xuICAgIHRoaXMuZHJhdygpO1xuICAgIHZvaWQgdGhpcy5yZWxvYWQoKTtcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5hZGRDbGFzcygnZ2l0aHViLXNpZGViYXInKTtcbiAgICB0aGlzLndhdGNoID0gdWkud2F0Y2hQYW5lKHRoaXMuY29udGVudEVsLCAoKSA9PiB0aGlzLmRyYXcoKSk7XG4gICAgdGhpcy5kcmF3KCk7XG4gICAgdm9pZCB0aGlzLnJlbG9hZCgpO1xuICB9XG5cbiAgb25DbG9zZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLndhdGNoPy5zdG9wKCk7XG4gICAgcmV0dXJuIFByb21pc2UucmVzb2x2ZSgpO1xuICB9XG5cbiAgLyoqIFJlbG9hZHMgdGhlIGxpc3Qgb2YgdGhlIHRhYiBvbiBzaG93LiBBIHJlZnJlc2ggZnJvbSB0aGUgY29tbWFuZCBwYWxldHRlIHJlbG9hZHMgYm90aC4gKi9cbiAgYXN5bmMgcmVsb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHNlcSA9ICsrdGhpcy5zZXE7XG4gICAgdGhpcy5sb2FkaW5nID0gdHJ1ZTtcbiAgICB0aGlzLmVycm9yID0gJyc7XG4gICAgdGhpcy5kcmF3KCk7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGN0eCA9IGdoQ29udGV4dCh0aGlzLmFwcCwgdGhpcy5wbHVnaW4uc2V0dGluZ3MpO1xuICAgICAgY29uc3QgeyBwclN0YXRlLCBwckxpbWl0LCBjb21taXRMaW1pdCB9ID0gdGhpcy5wbHVnaW4uc2V0dGluZ3M7XG4gICAgICBpZiAodGhpcy50YWIgPT09ICdwdWxscycpIHtcbiAgICAgICAgY29uc3QgcHVsbHMgPSBhd2FpdCBsaXN0UHVsbHMoY3R4LCBwclN0YXRlLCBwckxpbWl0KTtcbiAgICAgICAgaWYgKHNlcSA9PT0gdGhpcy5zZXEpIHRoaXMucHVsbHMgPSBwdWxscztcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGNvbnN0IGNvbW1pdHMgPSBhd2FpdCBsaXN0Q29tbWl0cyhjdHgsIGNvbW1pdExpbWl0KTtcbiAgICAgICAgaWYgKHNlcSA9PT0gdGhpcy5zZXEpIHRoaXMuY29tbWl0cyA9IGNvbW1pdHM7XG4gICAgICB9XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgaWYgKHNlcSA9PT0gdGhpcy5zZXEpIHRoaXMuZXJyb3IgPSAoZSBhcyBFcnJvcikubWVzc2FnZTtcbiAgICB9IGZpbmFsbHkge1xuICAgICAgaWYgKHNlcSA9PT0gdGhpcy5zZXEpIHtcbiAgICAgICAgdGhpcy5sb2FkaW5nID0gZmFsc2U7XG4gICAgICAgIHRoaXMuZHJhdygpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGRyYXcoKTogdm9pZCB7XG4gICAgY29uc3QgZWwgPSB0aGlzLmNvbnRlbnRFbDtcbiAgICBlbC5lbXB0eSgpO1xuICAgIGNvbnN0IGJhciA9IHVpLnRvb2xiYXIoZWwsIHsgbGFiZWw6ICdHaXRIdWInLCBzdGlja3k6IHRydWUgfSk7XG4gICAgdWkudGFiczxUYWI+KGJhciwge1xuICAgICAgdGFiczogW1xuICAgICAgICB7IGlkOiAncHVsbHMnLCB0ZXh0OiAnUHVsbCByZXF1ZXN0cycsIGJhZGdlOiB0aGlzLnB1bGxzPy5sZW5ndGggfSxcbiAgICAgICAgeyBpZDogJ2NvbW1pdHMnLCB0ZXh0OiAnQ29tbWl0cycsIGJhZGdlOiB0aGlzLmNvbW1pdHM/Lmxlbmd0aCB9LFxuICAgICAgXSxcbiAgICAgIHZhbHVlOiB0aGlzLnRhYixcbiAgICAgIG9uU2VsZWN0OiAoaWQpID0+IHZvaWQgdGhpcy5sZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfU0lERUJBUiwgYWN0aXZlOiB0cnVlLCBzdGF0ZTogeyB0YWI6IGlkIH0gfSksXG4gICAgfSk7XG4gICAgdWkuYnV0dG9uKGJhciwgeyBpY29uOiAncmVmcmVzaC1jdycsIGxhYmVsOiAnUmVmcmVzaCcsIHZhcmlhbnQ6ICdpY29uJywgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLnJlbG9hZCgpIH0pO1xuXG4gICAgaWYgKHRoaXMuZXJyb3IpIHJldHVybiB2b2lkIHVpLmVycm9yU3RhdGUoZWwsIHRoaXMuZXJyb3IsICgpID0+IHZvaWQgdGhpcy5yZWxvYWQoKSwgeyB2YXJpYW50OiAncGFuZScgfSk7XG4gICAgaWYgKHRoaXMubG9hZGluZyAmJiAhdGhpcy5pdGVtc0ZvclRhYigpLmxlbmd0aCkgcmV0dXJuIHZvaWQgdWkubG9hZGluZ1N0YXRlKGVsLCAnTG9hZGluZ1x1MjAyNicpO1xuICAgIGlmICh0aGlzLnRhYiA9PT0gJ3B1bGxzJykgdGhpcy5kcmF3UHVsbHMoZWwpO1xuICAgIGVsc2UgdGhpcy5kcmF3Q29tbWl0cyhlbCk7XG4gIH1cblxuICBwcml2YXRlIGl0ZW1zRm9yVGFiKCk6IHVua25vd25bXSB7XG4gICAgcmV0dXJuICh0aGlzLnRhYiA9PT0gJ3B1bGxzJyA/IHRoaXMucHVsbHMgOiB0aGlzLmNvbW1pdHMpID8/IFtdO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UHVsbHMoZWw6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgY29uc3QgcHVsbHMgPSB0aGlzLnB1bGxzID8/IFtdO1xuICAgIGlmICghcHVsbHMubGVuZ3RoKSByZXR1cm4gdm9pZCB1aS5lbXB0eVN0YXRlKGVsLCAnTm8gcHVsbCByZXF1ZXN0cy4nLCB7IHZhcmlhbnQ6ICdwYW5lJyB9KTtcbiAgICBjb25zdCBncm91cCA9IHVpLmxpc3RHcm91cChlbCwgeyB0aXRsZTogJ1B1bGwgcmVxdWVzdHMnLCBjb3VudDogcHVsbHMubGVuZ3RoIH0pO1xuICAgIGZvciAoY29uc3QgcHIgb2YgcHVsbHMpIHtcbiAgICAgIGNvbnN0IHN0YXRlID0gcHIuaXNEcmFmdCA/ICdkcmFmdCcgOiBwci5zdGF0ZS50b0xvd2VyQ2FzZSgpO1xuICAgICAgdWkubGlzdFJvdyhncm91cC5ib2R5LCB7XG4gICAgICAgIHRpdGxlOiBgIyR7cHIubnVtYmVyfSAke3ByLnRpdGxlfWAsXG4gICAgICAgIHN1YjogYCR7cHIuYXV0aG9yfSBcdTAwQjcgJHtwci5oZWFkUmVmTmFtZX1gLFxuICAgICAgICBtZXRhOiBhZ28ocHIudXBkYXRlZEF0KSxcbiAgICAgICAgc3RhdHVzOiB7IHRleHQ6IHN0YXRlLCB0b25lOiBwci5pc0RyYWZ0ID8gJ2RlZmF1bHQnIDogcHJUb25lKHByLnN0YXRlKSB9LFxuICAgICAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIG9wZW5EZXRhaWwodGhpcy5hcHAsIHsga2luZDogJ3B1bGwnLCBudW1iZXI6IHByLm51bWJlciB9KSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0NvbW1pdHMoZWw6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgY29uc3QgY29tbWl0cyA9IHRoaXMuY29tbWl0cyA/PyBbXTtcbiAgICBpZiAoIWNvbW1pdHMubGVuZ3RoKSByZXR1cm4gdm9pZCB1aS5lbXB0eVN0YXRlKGVsLCAnTm8gY29tbWl0cy4nLCB7IHZhcmlhbnQ6ICdwYW5lJyB9KTtcbiAgICBjb25zdCBncm91cCA9IHVpLmxpc3RHcm91cChlbCwgeyB0aXRsZTogJ0NvbW1pdHMnLCBjb3VudDogY29tbWl0cy5sZW5ndGggfSk7XG4gICAgZm9yIChjb25zdCBjIG9mIGNvbW1pdHMpIHtcbiAgICAgIHVpLmxpc3RSb3coZ3JvdXAuYm9keSwge1xuICAgICAgICB0aXRsZTogYy5zdWJqZWN0LFxuICAgICAgICBzdWI6IGMuYXV0aG9yLFxuICAgICAgICBtZXRhOiBhZ28oYy5kYXRlKSxcbiAgICAgICAgY2hpcHM6IFtjLnNob3J0XSxcbiAgICAgICAgb25DbGljazogKCkgPT4gdm9pZCBvcGVuRGV0YWlsKHRoaXMuYXBwLCB7IGtpbmQ6ICdjb21taXQnLCBzaGE6IGMuc2hhIH0pLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG59XG4iLCAiLy8gUnVucyB0aGUgR2l0SHViIENMSSAoYGdoYCkgYW5kIGdpdCBpbiB0aGUgcmVwb3NpdG9yeSBmb2xkZXIuIEFyZ3VtZW50cyBnbyBzdHJhaWdodCB0byB0aGUgcHJvZ3JhbSAobm8gc2hlbGwpLlxuaW1wb3J0IHsgZXhlY0ZpbGUgfSBmcm9tICdjaGlsZF9wcm9jZXNzJztcbmltcG9ydCB7XG4gIHBhcnNlQ29tbWl0RGV0YWlsLFxuICBwYXJzZUNvbW1pdHMsXG4gIHBhcnNlUHVsbCxcbiAgcGFyc2VQdWxscyxcbiAgdHlwZSBDb21taXREZXRhaWwsXG4gIHR5cGUgQ29tbWl0U3VtbWFyeSxcbiAgdHlwZSBQclN0YXRlLFxuICB0eXBlIFB1bGxEZXRhaWwsXG4gIHR5cGUgUHVsbFN1bW1hcnksXG4gIFNFUCxcbn0gZnJvbSAnLi9wYXJzZSc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgR2hDb250ZXh0IHtcbiAgLyoqIFRoZSByZXBvc2l0b3J5IGZvbGRlci4gKi9cbiAgY3dkOiBzdHJpbmc7XG4gIC8qKiBUaGUgYGdoYCBjb21tYW5kLiAqL1xuICBnaFBhdGg6IHN0cmluZztcbn1cblxuY29uc3QgTElTVF9GSUVMRFMgPSAnbnVtYmVyLHRpdGxlLHN0YXRlLGlzRHJhZnQsYXV0aG9yLHVwZGF0ZWRBdCxoZWFkUmVmTmFtZSx1cmwnO1xuY29uc3QgVklFV19GSUVMRFMgPSBgJHtMSVNUX0ZJRUxEU30sYm9keSxiYXNlUmVmTmFtZSxjcmVhdGVkQXQsYWRkaXRpb25zLGRlbGV0aW9ucyxjaGFuZ2VkRmlsZXMscmV2aWV3RGVjaXNpb24sbGFiZWxzLGNvbW1lbnRzLHN0YXR1c0NoZWNrUm9sbHVwYDtcblxuZnVuY3Rpb24gcnVuKGNtZDogc3RyaW5nLCBhcmdzOiBzdHJpbmdbXSwgY3dkOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz4ge1xuICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGV4ZWNGaWxlKGNtZCwgYXJncywgeyBjd2QsIG1heEJ1ZmZlcjogMzIgKiAxMDI0ICogMTAyNCwgdGltZW91dDogMzBfMDAwIH0sIChlcnIsIHN0ZG91dCwgc3RkZXJyKSA9PiB7XG4gICAgICBpZiAoIWVycikgcmV0dXJuIHJlc29sdmUoc3Rkb3V0KTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoZXhwbGFpbihjbWQsIGN3ZCwgc3RkZXJyIHx8IGVyci5tZXNzYWdlKSkpO1xuICAgIH0pO1xuICB9KTtcbn1cblxuLyoqIEEgc2hvcnQgbWVzc2FnZSBhIHBlcnNvbiBjYW4gYWN0IG9uLCBub3QgYSBzdGFjay4gKi9cbmZ1bmN0aW9uIGV4cGxhaW4oY21kOiBzdHJpbmcsIGN3ZDogc3RyaW5nLCByYXc6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IHRleHQgPSByYXcudHJpbSgpO1xuICBpZiAoL0VOT0VOVC8udGVzdCh0ZXh0KSkgcmV0dXJuIGBcIiR7Y21kfVwiIHdhcyBub3QgZm91bmQuIEluc3RhbGwgaXQsIG9yIHNldCBpdHMgcGF0aCBpbiB0aGUgR2l0SHViIHNldHRpbmdzLmA7XG4gIGlmICgvbm90IGEgZ2l0IHJlcG9zaXRvcnkvaS50ZXN0KHRleHQpKSByZXR1cm4gYCR7Y3dkfSBpcyBub3QgYSBnaXQgcmVwb3NpdG9yeS4gU2V0IHRoZSByZXBvc2l0b3J5IGZvbGRlciBpbiB0aGUgR2l0SHViIHNldHRpbmdzLmA7XG4gIGlmICgvZ2ggYXV0aCBsb2dpbnxhdXRoZW50aWNhdGlvbnxub3QgbG9nZ2VkL2kudGVzdCh0ZXh0KSkgcmV0dXJuICdHaXRIdWIgQ0xJIGlzIG5vdCBzaWduZWQgaW4uIFJ1biBcImdoIGF1dGggbG9naW5cIiBpbiBhIHRlcm1pbmFsLic7XG4gIGlmICgvbm8gcHVsbCByZXF1ZXN0cz8gZm91bmQvaS50ZXN0KHRleHQpKSByZXR1cm4gJ05vIHB1bGwgcmVxdWVzdCBmb3IgdGhpcyBicmFuY2guJztcbiAgcmV0dXJuIHRleHQuc3BsaXQoJ1xcbicpLnNsaWNlKDAsIDMpLmpvaW4oJ1xcbicpIHx8IGAke2NtZH0gZmFpbGVkLmA7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBsaXN0UHVsbHMoYzogR2hDb250ZXh0LCBzdGF0ZTogUHJTdGF0ZSwgbGltaXQ6IG51bWJlcik6IFByb21pc2U8UHVsbFN1bW1hcnlbXT4ge1xuICByZXR1cm4gcnVuKGMuZ2hQYXRoLCBbJ3ByJywgJ2xpc3QnLCAnLS1zdGF0ZScsIHN0YXRlLCAnLS1saW1pdCcsIFN0cmluZyhsaW1pdCksICctLWpzb24nLCBMSVNUX0ZJRUxEU10sIGMuY3dkKS50aGVuKHBhcnNlUHVsbHMpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0UHVsbChjOiBHaENvbnRleHQsIG51bWJlcjogbnVtYmVyKTogUHJvbWlzZTxQdWxsRGV0YWlsPiB7XG4gIHJldHVybiBydW4oYy5naFBhdGgsIFsncHInLCAndmlldycsIFN0cmluZyhudW1iZXIpLCAnLS1qc29uJywgVklFV19GSUVMRFNdLCBjLmN3ZCkudGhlbihwYXJzZVB1bGwpO1xufVxuXG4vKiogVGhlIHB1bGwgcmVxdWVzdCBvZiB0aGUgY2hlY2tlZC1vdXQgYnJhbmNoLCBvciBudWxsIHdoZW4gaXQgaGFzIG5vbmUuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gY3VycmVudFB1bGwoYzogR2hDb250ZXh0KTogUHJvbWlzZTxQdWxsU3VtbWFyeSB8IG51bGw+IHtcbiAgdHJ5IHtcbiAgICBjb25zdCBvdXQgPSBhd2FpdCBydW4oYy5naFBhdGgsIFsncHInLCAndmlldycsICctLWpzb24nLCBMSVNUX0ZJRUxEU10sIGMuY3dkKTtcbiAgICByZXR1cm4gcGFyc2VQdWxscyhgWyR7b3V0fV1gKVswXSA/PyBudWxsO1xuICB9IGNhdGNoIChlKSB7XG4gICAgaWYgKC9ObyBwdWxsIHJlcXVlc3QgZm9yIHRoaXMgYnJhbmNoLy50ZXN0KChlIGFzIEVycm9yKS5tZXNzYWdlKSkgcmV0dXJuIG51bGw7XG4gICAgdGhyb3cgZTtcbiAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gbGlzdENvbW1pdHMoYzogR2hDb250ZXh0LCBsaW1pdDogbnVtYmVyKTogUHJvbWlzZTxDb21taXRTdW1tYXJ5W10+IHtcbiAgY29uc3QgZm9ybWF0ID0gWyclSCcsICclaCcsICclYW4nLCAnJWFJJywgJyVzJ10uam9pbihTRVApO1xuICByZXR1cm4gcnVuKCdnaXQnLCBbJ2xvZycsIGAtbiR7bGltaXR9YCwgYC0tZm9ybWF0PSR7Zm9ybWF0fWBdLCBjLmN3ZCkudGhlbihwYXJzZUNvbW1pdHMpO1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZ2V0Q29tbWl0KGM6IEdoQ29udGV4dCwgc2hhOiBzdHJpbmcpOiBQcm9taXNlPENvbW1pdERldGFpbD4ge1xuICBjb25zdCBmb3JtYXQgPSBbJyVIJywgJyVoJywgJyVhbicsICclYWUnLCAnJWFJJywgJyVCJ10uam9pbihTRVApO1xuICBjb25zdCBbc2hvdywgc3RhdF0gPSBhd2FpdCBQcm9taXNlLmFsbChbXG4gICAgcnVuKCdnaXQnLCBbJ3Nob3cnLCAnLXMnLCBgLS1mb3JtYXQ9JHtmb3JtYXR9YCwgc2hhXSwgYy5jd2QpLFxuICAgIHJ1bignZ2l0JywgWydzaG93JywgJy0tc3RhdCcsICctLWZvcm1hdD0nLCBzaGFdLCBjLmN3ZCksXG4gIF0pO1xuICByZXR1cm4gcGFyc2VDb21taXREZXRhaWwoc2hvdywgc3RhdCk7XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBjdXJyZW50QnJhbmNoKGM6IEdoQ29udGV4dCk6IFByb21pc2U8c3RyaW5nPiB7XG4gIHJldHVybiAoYXdhaXQgcnVuKCdnaXQnLCBbJ3Jldi1wYXJzZScsICctLWFiYnJldi1yZWYnLCAnSEVBRCddLCBjLmN3ZCkpLnRyaW0oKTtcbn1cbiIsICIvLyBUdXJucyB0aGUgb3V0cHV0IG9mIGBnaGAgYW5kIGBnaXRgIGludG8gcGxhaW4gb2JqZWN0cy4gTm8gT2JzaWRpYW4gb3IgSGVsZW5pdGUgaW1wb3J0cywgc28gdGhlIHRlc3RzIHJ1biB1bmRlciBOb2RlLlxuXG5leHBvcnQgdHlwZSBQclN0YXRlID0gJ29wZW4nIHwgJ2Nsb3NlZCcgfCAnbWVyZ2VkJyB8ICdhbGwnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFB1bGxTdW1tYXJ5IHtcbiAgbnVtYmVyOiBudW1iZXI7XG4gIHRpdGxlOiBzdHJpbmc7XG4gIHN0YXRlOiBzdHJpbmc7XG4gIGlzRHJhZnQ6IGJvb2xlYW47XG4gIGF1dGhvcjogc3RyaW5nO1xuICB1cGRhdGVkQXQ6IHN0cmluZztcbiAgaGVhZFJlZk5hbWU6IHN0cmluZztcbiAgdXJsOiBzdHJpbmc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUHVsbERldGFpbCBleHRlbmRzIFB1bGxTdW1tYXJ5IHtcbiAgYm9keTogc3RyaW5nO1xuICBiYXNlUmVmTmFtZTogc3RyaW5nO1xuICBjcmVhdGVkQXQ6IHN0cmluZztcbiAgYWRkaXRpb25zOiBudW1iZXI7XG4gIGRlbGV0aW9uczogbnVtYmVyO1xuICBjaGFuZ2VkRmlsZXM6IG51bWJlcjtcbiAgcmV2aWV3RGVjaXNpb246IHN0cmluZztcbiAgbGFiZWxzOiBzdHJpbmdbXTtcbiAgY29tbWVudHM6IHsgYXV0aG9yOiBzdHJpbmc7IGNyZWF0ZWRBdDogc3RyaW5nOyBib2R5OiBzdHJpbmcgfVtdO1xuICBjaGVja3M6IHsgbmFtZTogc3RyaW5nOyBjb25jbHVzaW9uOiBzdHJpbmcgfVtdO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIENvbW1pdFN1bW1hcnkge1xuICBzaGE6IHN0cmluZztcbiAgc2hvcnQ6IHN0cmluZztcbiAgYXV0aG9yOiBzdHJpbmc7XG4gIGRhdGU6IHN0cmluZztcbiAgc3ViamVjdDogc3RyaW5nO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIENvbW1pdERldGFpbCB7XG4gIHNoYTogc3RyaW5nO1xuICBzaG9ydDogc3RyaW5nO1xuICBhdXRob3I6IHN0cmluZztcbiAgZW1haWw6IHN0cmluZztcbiAgZGF0ZTogc3RyaW5nO1xuICBzdWJqZWN0OiBzdHJpbmc7XG4gIGJvZHk6IHN0cmluZztcbiAgc3RhdDogc3RyaW5nO1xufVxuXG4vKiogVGhlIGZpZWxkIHNlcGFyYXRvciBnaXQncyBgLS1mb3JtYXRgIG91dHB1dCB1c2VzIChBU0NJSSB1bml0IHNlcGFyYXRvciwgbmV2ZXIgaW4gYSBjb21taXQgbWVzc2FnZSBpbiBwcmFjdGljZSkuICovXG5leHBvcnQgY29uc3QgU0VQID0gJ1xceDFmJztcblxuZnVuY3Rpb24gbGlzdChyYXc6IHVua25vd24sIHdoYXQ6IHN0cmluZyk6IGFueVtdIHtcbiAgaWYgKCFBcnJheS5pc0FycmF5KHJhdykpIHRocm93IG5ldyBFcnJvcihgJHt3aGF0fSBkaWQgbm90IHJldHVybiBhIGxpc3QuYCk7XG4gIHJldHVybiByYXc7XG59XG5cbmZ1bmN0aW9uIHRvUHVsbFN1bW1hcnkocjogYW55KTogUHVsbFN1bW1hcnkge1xuICByZXR1cm4ge1xuICAgIG51bWJlcjogTnVtYmVyKHIubnVtYmVyKSxcbiAgICB0aXRsZTogU3RyaW5nKHIudGl0bGUgPz8gJycpLFxuICAgIHN0YXRlOiBTdHJpbmcoci5zdGF0ZSA/PyAnJyksXG4gICAgaXNEcmFmdDogQm9vbGVhbihyLmlzRHJhZnQpLFxuICAgIGF1dGhvcjogU3RyaW5nKHIuYXV0aG9yPy5sb2dpbiA/PyAnJyksXG4gICAgdXBkYXRlZEF0OiBTdHJpbmcoci51cGRhdGVkQXQgPz8gJycpLFxuICAgIGhlYWRSZWZOYW1lOiBTdHJpbmcoci5oZWFkUmVmTmFtZSA/PyAnJyksXG4gICAgdXJsOiBTdHJpbmcoci51cmwgPz8gJycpLFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VQdWxscyhqc29uOiBzdHJpbmcpOiBQdWxsU3VtbWFyeVtdIHtcbiAgcmV0dXJuIGxpc3QoSlNPTi5wYXJzZShqc29uKSwgJ2doIHByIGxpc3QnKS5tYXAodG9QdWxsU3VtbWFyeSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZVB1bGwoanNvbjogc3RyaW5nKTogUHVsbERldGFpbCB7XG4gIGNvbnN0IHIgPSBKU09OLnBhcnNlKGpzb24pO1xuICByZXR1cm4ge1xuICAgIC4uLnRvUHVsbFN1bW1hcnkociksXG4gICAgYm9keTogU3RyaW5nKHIuYm9keSA/PyAnJyksXG4gICAgYmFzZVJlZk5hbWU6IFN0cmluZyhyLmJhc2VSZWZOYW1lID8/ICcnKSxcbiAgICBjcmVhdGVkQXQ6IFN0cmluZyhyLmNyZWF0ZWRBdCA/PyAnJyksXG4gICAgYWRkaXRpb25zOiBOdW1iZXIoci5hZGRpdGlvbnMgPz8gMCksXG4gICAgZGVsZXRpb25zOiBOdW1iZXIoci5kZWxldGlvbnMgPz8gMCksXG4gICAgY2hhbmdlZEZpbGVzOiBOdW1iZXIoci5jaGFuZ2VkRmlsZXMgPz8gMCksXG4gICAgcmV2aWV3RGVjaXNpb246IFN0cmluZyhyLnJldmlld0RlY2lzaW9uID8/ICcnKSxcbiAgICBsYWJlbHM6IGxpc3Qoci5sYWJlbHMgPz8gW10sICdsYWJlbHMnKS5tYXAoKGwpID0+IFN0cmluZyhsLm5hbWUpKSxcbiAgICBjb21tZW50czogbGlzdChyLmNvbW1lbnRzID8/IFtdLCAnY29tbWVudHMnKS5tYXAoKGMpID0+ICh7XG4gICAgICBhdXRob3I6IFN0cmluZyhjLmF1dGhvcj8ubG9naW4gPz8gJycpLFxuICAgICAgY3JlYXRlZEF0OiBTdHJpbmcoYy5jcmVhdGVkQXQgPz8gJycpLFxuICAgICAgYm9keTogU3RyaW5nKGMuYm9keSA/PyAnJyksXG4gICAgfSkpLFxuICAgIGNoZWNrczogbGlzdChyLnN0YXR1c0NoZWNrUm9sbHVwID8/IFtdLCAnc3RhdHVzQ2hlY2tSb2xsdXAnKS5tYXAoKGMpID0+ICh7XG4gICAgICBuYW1lOiBTdHJpbmcoYy5uYW1lID8/IGMuY29udGV4dCA/PyAnJyksXG4gICAgICBjb25jbHVzaW9uOiBTdHJpbmcoYy5jb25jbHVzaW9uIHx8IGMuc3RhdGUgfHwgYy5zdGF0dXMgfHwgJycpLFxuICAgIH0pKSxcbiAgfTtcbn1cblxuLyoqIE91dHB1dCBvZiBgZ2l0IGxvZyAtLXByZXR0eT1mb3JtYXQ6JUggU0VQICVoIFNFUCAlYW4gU0VQICVhSSBTRVAgJXNgLCBvbmUgY29tbWl0IHBlciBsaW5lLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlQ29tbWl0cyh0ZXh0OiBzdHJpbmcpOiBDb21taXRTdW1tYXJ5W10ge1xuICByZXR1cm4gdGV4dFxuICAgIC5zcGxpdCgnXFxuJylcbiAgICAuZmlsdGVyKChsaW5lKSA9PiBsaW5lLmxlbmd0aCA+IDApXG4gICAgLm1hcCgobGluZSkgPT4ge1xuICAgICAgY29uc3QgW3NoYSwgc2hvcnQsIGF1dGhvciwgZGF0ZSwgLi4ucmVzdF0gPSBsaW5lLnNwbGl0KFNFUCk7XG4gICAgICByZXR1cm4geyBzaGEsIHNob3J0LCBhdXRob3IsIGRhdGUsIHN1YmplY3Q6IHJlc3Quam9pbihTRVApIH07XG4gICAgfSk7XG59XG5cbi8qKiBgc2hvd2AgaXMgYGdpdCBzaG93IC1zIC0tZm9ybWF0PSVIIFNFUCAlaCBTRVAgJWFuIFNFUCAlYWUgU0VQICVhSSBTRVAgJUJgOyBgc3RhdGAgaXMgYGdpdCBzaG93IC0tc3RhdCAtLWZvcm1hdD1gLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlQ29tbWl0RGV0YWlsKHNob3c6IHN0cmluZywgc3RhdDogc3RyaW5nKTogQ29tbWl0RGV0YWlsIHtcbiAgY29uc3QgW3NoYSwgc2hvcnQsIGF1dGhvciwgZW1haWwsIGRhdGUsIC4uLm1lc3NhZ2VdID0gc2hvdy5zcGxpdChTRVApO1xuICBjb25zdCBbc3ViamVjdCwgLi4uYm9keV0gPSBtZXNzYWdlLmpvaW4oU0VQKS50cmltKCkuc3BsaXQoJ1xcbicpO1xuICByZXR1cm4ge1xuICAgIHNoYSxcbiAgICBzaG9ydCxcbiAgICBhdXRob3IsXG4gICAgZW1haWwsXG4gICAgZGF0ZSxcbiAgICBzdWJqZWN0OiBzdWJqZWN0ID8/ICcnLFxuICAgIGJvZHk6IGJvZHkuam9pbignXFxuJykudHJpbSgpLFxuICAgIHN0YXQ6IHN0YXQudHJpbSgpLFxuICB9O1xufVxuIiwgIi8vIFRoZSBtYWluLXBhbmUgdmlldzogb25lIHB1bGwgcmVxdWVzdCBvciBvbmUgY29tbWl0LiBFYWNoIG9wZW5lZCBpdGVtIGlzIGEgdmlldyBzdGF0ZSwgc28gQmFjayBhbmQgRm9yd2FyZCBtb3ZlIGJldHdlZW4gdGhlbS5cbi8vIExheW91dDogYSBmaXhlZCBoZWFkZXIsIHRoZW4gdHdvIGNvbHVtbnMgdGhhdCBzY3JvbGwgb24gdGhlaXIgb3duIChhIG5hcnJvdyBzaWRlIHJhaWwsIGFuZCB0aGUgbWFpbiBjb250ZW50KS5cbmltcG9ydCB7IENvbXBvbmVudCwgSXRlbVZpZXcsIE1hcmtkb3duUmVuZGVyZXIsIHR5cGUgQXBwLCB0eXBlIFZpZXdTdGF0ZVJlc3VsdCwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgdHlwZSBHaXRodWJQbHVnaW4gZnJvbSAnLi9tYWluJztcbmltcG9ydCB7IGdldENvbW1pdCwgZ2V0UHVsbCB9IGZyb20gJy4vZ2gnO1xuaW1wb3J0IHR5cGUgeyBDb21taXREZXRhaWwsIFB1bGxEZXRhaWwgfSBmcm9tICcuL3BhcnNlJztcbmltcG9ydCB7IGFnbywgZ2hDb250ZXh0LCBwclRvbmUgfSBmcm9tICcuL2NvbnRleHQnO1xuaW1wb3J0IHsgcmVuZGVyUHVsbEJvZHksIHJlbmRlckNvbW1pdEJvZHkgfSBmcm9tICcuL2RldGFpbC1ib2R5JztcbmltcG9ydCB0eXBlIHsgTWFya2Rvd24gfSBmcm9tICcuL21hcmtkb3duJztcblxuZXhwb3J0IGNvbnN0IFZJRVdfREVUQUlMID0gJ2dpdGh1Yi1kZXRhaWwnO1xuXG5leHBvcnQgdHlwZSBEZXRhaWxTdGF0ZSA9IHsga2luZDogJ3B1bGwnOyBudW1iZXI6IG51bWJlciB9IHwgeyBraW5kOiAnY29tbWl0Jzsgc2hhOiBzdHJpbmcgfTtcblxuLyoqIE9wZW5zIGFuIGl0ZW0gaW4gdGhlIG1haW4gcGFuZSwgcmV1c2luZyB0aGUgZGV0YWlsIHRhYiB0aGF0IGlzIGFscmVhZHkgb3BlbiBzbyBCYWNrIHJldHVybnMgdG8gdGhlIGxhc3QgaXRlbS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBvcGVuRGV0YWlsKGFwcDogQXBwLCBzdGF0ZTogRGV0YWlsU3RhdGUpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3QgbGVhZiA9IGFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfREVUQUlMKVswXSA/PyBhcHAud29ya3NwYWNlLmdldExlYWYoJ3RhYicpO1xuICBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfREVUQUlMLCBhY3RpdmU6IHRydWUsIHN0YXRlIH0pO1xuICBhcHAud29ya3NwYWNlLnJldmVhbExlYWYobGVhZik7XG59XG5cbmZ1bmN0aW9uIHBhcnNlU3RhdGUocmF3OiB1bmtub3duKTogRGV0YWlsU3RhdGUgfCBudWxsIHtcbiAgaWYgKCFyYXcgfHwgdHlwZW9mIHJhdyAhPT0gJ29iamVjdCcpIHJldHVybiBudWxsO1xuICBjb25zdCBzID0gcmF3IGFzIHsga2luZD86IHVua25vd247IG51bWJlcj86IHVua25vd247IHNoYT86IHVua25vd24gfTtcbiAgaWYgKHMua2luZCA9PT0gJ3B1bGwnICYmIHR5cGVvZiBzLm51bWJlciA9PT0gJ251bWJlcicpIHJldHVybiB7IGtpbmQ6ICdwdWxsJywgbnVtYmVyOiBzLm51bWJlciB9O1xuICBpZiAocy5raW5kID09PSAnY29tbWl0JyAmJiB0eXBlb2Ygcy5zaGEgPT09ICdzdHJpbmcnKSByZXR1cm4geyBraW5kOiAnY29tbWl0Jywgc2hhOiBzLnNoYSB9O1xuICByZXR1cm4gbnVsbDtcbn1cblxuZXhwb3J0IHR5cGUgTG9hZGVkID0geyBraW5kOiAncHVsbCc7IGRhdGE6IFB1bGxEZXRhaWwgfSB8IHsga2luZDogJ2NvbW1pdCc7IGRhdGE6IENvbW1pdERldGFpbCB9O1xuXG5leHBvcnQgY2xhc3MgR2l0aHViRGV0YWlsVmlldyBleHRlbmRzIEl0ZW1WaWV3IHtcbiAgcHJpdmF0ZSBzdGF0ZTogRGV0YWlsU3RhdGUgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBsb2FkZWQ6IExvYWRlZCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGxvYWRpbmcgPSBmYWxzZTtcbiAgcHJpdmF0ZSBlcnJvciA9ICcnO1xuICBwcml2YXRlIHNlcSA9IDA7XG4gIC8qKiBPd25zIHRoZSBtYXJrZG93biB0aGUgdmlldyBkcmF3czsgaXRzIGNoaWxkcmVuIGFyZSB1bmxvYWRlZCB3aGVuIHRoZSB2aWV3IGNsb3Nlcy4gKi9cbiAgcHJpdmF0ZSBtYXJrZG93biA9IG5ldyBDb21wb25lbnQoKTtcbiAgcHJpdmF0ZSBtZDogTWFya2Rvd24gPSAocGFyZW50LCB0ZXh0KSA9PiB7XG4gICAgdm9pZCBNYXJrZG93blJlbmRlcmVyLnJlbmRlcih0aGlzLmFwcCwgdGV4dCwgcGFyZW50LCAnJywgdGhpcy5tYXJrZG93bik7XG4gIH07XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBwbHVnaW46IEdpdGh1YlBsdWdpbikge1xuICAgIHN1cGVyKGxlYWYpO1xuICB9XG5cbiAgZ2V0Vmlld1R5cGUoKTogc3RyaW5nIHsgcmV0dXJuIFZJRVdfREVUQUlMOyB9XG4gIGdldERpc3BsYXlUZXh0KCk6IHN0cmluZyB7XG4gICAgaWYgKCF0aGlzLnN0YXRlKSByZXR1cm4gJ0dpdEh1Yic7XG4gICAgcmV0dXJuIHRoaXMuc3RhdGUua2luZCA9PT0gJ3B1bGwnID8gYFBSICMke3RoaXMuc3RhdGUubnVtYmVyfWAgOiBgQ29tbWl0ICR7dGhpcy5zdGF0ZS5zaGEuc2xpY2UoMCwgNyl9YDtcbiAgfVxuICBnZXRJY29uKCk6IHN0cmluZyB7IHJldHVybiAnZ2l0LXB1bGwtcmVxdWVzdCc7IH1cblxuICBnZXRTdGF0ZSgpOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB7XG4gICAgcmV0dXJuIHRoaXMuc3RhdGUgPyB7IC4uLnRoaXMuc3RhdGUgfSA6IHt9O1xuICB9XG5cbiAgYXN5bmMgc2V0U3RhdGUoc3RhdGU6IHVua25vd24sIHJlc3VsdDogVmlld1N0YXRlUmVzdWx0KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5zdGF0ZSA9IHBhcnNlU3RhdGUoc3RhdGUpO1xuICAgIHRoaXMubG9hZGVkID0gbnVsbDtcbiAgICB0aGlzLmVycm9yID0gJyc7XG4gICAgcmVzdWx0Lmhpc3RvcnkgPSB0cnVlO1xuICAgIGF3YWl0IHN1cGVyLnNldFN0YXRlKHN0YXRlLCByZXN1bHQpO1xuICAgIHRoaXMuZHJhdygpO1xuICAgIHZvaWQgdGhpcy5mZXRjaEl0ZW0oKTtcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmFkZENoaWxkKHRoaXMubWFya2Rvd24pO1xuICAgIHRoaXMuY29udGVudEVsLmFkZENsYXNzKCdnaXRodWItZGV0YWlsJyk7XG4gICAgdGhpcy5kcmF3KCk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGZldGNoSXRlbSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBzID0gdGhpcy5zdGF0ZTtcbiAgICBpZiAoIXMpIHJldHVybjtcbiAgICBjb25zdCBzZXEgPSArK3RoaXMuc2VxO1xuICAgIHRoaXMubG9hZGluZyA9IHRydWU7XG4gICAgdGhpcy5lcnJvciA9ICcnO1xuICAgIHRoaXMuZHJhdygpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBjdHggPSBnaENvbnRleHQodGhpcy5hcHAsIHRoaXMucGx1Z2luLnNldHRpbmdzKTtcbiAgICAgIGNvbnN0IGxvYWRlZDogTG9hZGVkID0gcy5raW5kID09PSAncHVsbCdcbiAgICAgICAgPyB7IGtpbmQ6ICdwdWxsJywgZGF0YTogYXdhaXQgZ2V0UHVsbChjdHgsIHMubnVtYmVyKSB9XG4gICAgICAgIDogeyBraW5kOiAnY29tbWl0JywgZGF0YTogYXdhaXQgZ2V0Q29tbWl0KGN0eCwgcy5zaGEpIH07XG4gICAgICBpZiAoc2VxID09PSB0aGlzLnNlcSkgdGhpcy5sb2FkZWQgPSBsb2FkZWQ7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgaWYgKHNlcSA9PT0gdGhpcy5zZXEpIHRoaXMuZXJyb3IgPSAoZSBhcyBFcnJvcikubWVzc2FnZTtcbiAgICB9IGZpbmFsbHkge1xuICAgICAgaWYgKHNlcSA9PT0gdGhpcy5zZXEpIHtcbiAgICAgICAgdGhpcy5sb2FkaW5nID0gZmFsc2U7XG4gICAgICAgIHRoaXMuZHJhdygpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhdygpOiB2b2lkIHtcbiAgICBjb25zdCBlbCA9IHRoaXMuY29udGVudEVsO1xuICAgIGVsLmVtcHR5KCk7XG4gICAgZWwuYWRkQ2xhc3MoJ2dpdGh1Yi1kZXRhaWwnKTtcbiAgICBpZiAoIXRoaXMuc3RhdGUpIHtcbiAgICAgIHVpLmVtcHR5U3RhdGUoZWwsICdPcGVuIGEgcHVsbCByZXF1ZXN0IG9yIGNvbW1pdCBmcm9tIHRoZSBHaXRIdWIgc2lkZWJhci4nKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgYmFyID0gdWkudG9vbGJhcihlbCwgeyBzdGlja3k6IHRydWUgfSk7XG4gICAgdWkuYnV0dG9uKGJhciwgeyBpY29uOiAncmVmcmVzaC1jdycsIGxhYmVsOiAnUmVmcmVzaCcsIHZhcmlhbnQ6ICdpY29uJywgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLmZldGNoSXRlbSgpIH0pO1xuICAgIGlmICh0aGlzLmxvYWRlZD8ua2luZCA9PT0gJ3B1bGwnKSB7XG4gICAgICBjb25zdCB1cmwgPSB0aGlzLmxvYWRlZC5kYXRhLnVybDtcbiAgICAgIHVpLmJ1dHRvbihiYXIsIHsgaWNvbjogJ2V4dGVybmFsLWxpbmsnLCBsYWJlbDogJ09wZW4gb24gR2l0SHViJywgdmFyaWFudDogJ2ljb24nLCBvbkNsaWNrOiAoKSA9PiB3aW5kb3cub3Blbih1cmwpIH0pO1xuICAgIH1cbiAgICBpZiAodGhpcy5lcnJvcikgcmV0dXJuIHZvaWQgdWkuZXJyb3JTdGF0ZShlbCwgdGhpcy5lcnJvciwgKCkgPT4gdm9pZCB0aGlzLmZldGNoSXRlbSgpKTtcbiAgICBpZiAodGhpcy5sb2FkaW5nICYmICF0aGlzLmxvYWRlZCkgcmV0dXJuIHZvaWQgdWkubG9hZGluZ1N0YXRlKGVsLCAnTG9hZGluZ1x1MjAyNicpO1xuICAgIGlmICghdGhpcy5sb2FkZWQpIHJldHVybjtcblxuICAgIHRoaXMuZHJhd0hlYWRlcihlbCwgdGhpcy5sb2FkZWQpO1xuICAgIGNvbnN0IHdyYXAgPSBlbC5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItc3BsaXQtd3JhcCcgfSk7XG4gICAgY29uc3Qgc3BsaXQgPSB3cmFwLmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1zcGxpdCcgfSk7XG4gICAgY29uc3Qgc2lkZSA9IHNwbGl0LmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1zaWRlJyB9KTtcbiAgICBjb25zdCBtYWluID0gc3BsaXQuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLW1haW4nIH0pO1xuICAgIGlmICh0aGlzLmxvYWRlZC5raW5kID09PSAncHVsbCcpIHJlbmRlclB1bGxCb2R5KHNpZGUsIG1haW4sIHRoaXMubG9hZGVkLmRhdGEsIHRoaXMubWQpO1xuICAgIGVsc2UgcmVuZGVyQ29tbWl0Qm9keShzaWRlLCBtYWluLCB0aGlzLmxvYWRlZC5kYXRhLCB0aGlzLm1kKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0hlYWRlcihlbDogSFRNTEVsZW1lbnQsIGxvYWRlZDogTG9hZGVkKTogdm9pZCB7XG4gICAgY29uc3QgaGVhZCA9IGVsLmNyZWF0ZURpdih7IGNsczogJ2dpdGh1Yi1oZWFkJyB9KTtcbiAgICBpZiAobG9hZGVkLmtpbmQgPT09ICdwdWxsJykge1xuICAgICAgY29uc3QgcHIgPSBsb2FkZWQuZGF0YTtcbiAgICAgIGhlYWQuY3JlYXRlRWwoJ2gyJywgeyBjbHM6ICdnaXRodWItdGl0bGUnLCB0ZXh0OiBgJHtwci50aXRsZX1gIH0pO1xuICAgICAgY29uc3QgbWV0YSA9IGhlYWQuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLW1ldGEnIH0pO1xuICAgICAgdWkuc3RhdHVzVGV4dChtZXRhLCBwci5pc0RyYWZ0ID8gJ0RyYWZ0JyA6IHByLnN0YXRlLnRvTG93ZXJDYXNlKCksIHByVG9uZShwci5zdGF0ZSkpO1xuICAgICAgbWV0YS5jcmVhdGVTcGFuKHsgdGV4dDogYCMke3ByLm51bWJlcn0gXHUwMEI3ICR7cHIuYXV0aG9yfSBcdTAwQjcgb3BlbmVkICR7YWdvKHByLmNyZWF0ZWRBdCl9IFx1MDBCNyAke3ByLmhlYWRSZWZOYW1lfSBcdTIxOTIgJHtwci5iYXNlUmVmTmFtZX1gIH0pO1xuICAgIH0gZWxzZSB7XG4gICAgICBjb25zdCBjID0gbG9hZGVkLmRhdGE7XG4gICAgICBoZWFkLmNyZWF0ZUVsKCdoMicsIHsgY2xzOiAnZ2l0aHViLXRpdGxlJywgdGV4dDogYy5zdWJqZWN0IH0pO1xuICAgICAgaGVhZC5jcmVhdGVEaXYoeyBjbHM6ICdnaXRodWItbWV0YScsIHRleHQ6IGAke2Muc2hvcnR9IFx1MDBCNyAke2MuYXV0aG9yfSBcdTAwQjcgJHthZ28oYy5kYXRlKX1gIH0pO1xuICAgIH1cbiAgfVxufVxuXG4iLCAiaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSB7IFNldHRpbmdzIH0gZnJvbSAnLi9zZXR0aW5ncyc7XG5pbXBvcnQgdHlwZSB7IEdoQ29udGV4dCB9IGZyb20gJy4vZ2gnO1xuXG4vKiogV2hlcmUgYGdoYCBhbmQgZ2l0IHJ1bjogdGhlIHJlcG9zaXRvcnkgZm9sZGVyIGZyb20gdGhlIHNldHRpbmdzLCBvciB0aGlzIHZhdWx0J3MgZm9sZGVyLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGdoQ29udGV4dChhcHA6IEFwcCwgczogU2V0dGluZ3MpOiBHaENvbnRleHQge1xuICBjb25zdCBhZGFwdGVyID0gYXBwLnZhdWx0LmFkYXB0ZXIgYXMgeyBnZXRCYXNlUGF0aD86ICgpID0+IHN0cmluZyB9O1xuICByZXR1cm4geyBjd2Q6IHMucmVwb1BhdGgudHJpbSgpIHx8IGFkYXB0ZXIuZ2V0QmFzZVBhdGg/LigpIHx8ICcuJywgZ2hQYXRoOiBzLmdoUGF0aC50cmltKCkgfHwgJ2doJyB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gYWdvKGlzbzogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3QgdCA9IERhdGUucGFyc2UoaXNvKTtcbiAgaWYgKE51bWJlci5pc05hTih0KSkgcmV0dXJuIGlzbztcbiAgY29uc3QgbWlucyA9IE1hdGgucm91bmQoKERhdGUubm93KCkgLSB0KSAvIDYwXzAwMCk7XG4gIGlmIChtaW5zIDwgNjApIHJldHVybiBgJHtNYXRoLm1heChtaW5zLCAwKX0gbWluIGFnb2A7XG4gIGlmIChtaW5zIDwgNjAgKiAyNCkgcmV0dXJuIGAke01hdGgucm91bmQobWlucyAvIDYwKX0gaCBhZ29gO1xuICBpZiAobWlucyA8IDYwICogMjQgKiAzMCkgcmV0dXJuIGAke01hdGgucm91bmQobWlucyAvIDE0NDApfSBkIGFnb2A7XG4gIHJldHVybiBuZXcgRGF0ZSh0KS50b0xvY2FsZURhdGVTdHJpbmcoKTtcbn1cblxuLyoqIFRvbmUgb2YgYSBQUiBzdGF0ZSBvciBjaGVjayBjb25jbHVzaW9uLCBmb3IgYSBzdGF0dXMgdGV4dC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwclRvbmUoc3RhdGU6IHN0cmluZyk6ICdzdWNjZXNzJyB8ICdkYW5nZXInIHwgJ2FjY2VudCcgfCAnZGVmYXVsdCcge1xuICBzd2l0Y2ggKHN0YXRlLnRvVXBwZXJDYXNlKCkpIHtcbiAgICBjYXNlICdPUEVOJzogcmV0dXJuICdzdWNjZXNzJztcbiAgICBjYXNlICdNRVJHRUQnOiByZXR1cm4gJ2FjY2VudCc7XG4gICAgY2FzZSAnQ0xPU0VEJzogcmV0dXJuICdkYW5nZXInO1xuICAgIGRlZmF1bHQ6IHJldHVybiAnZGVmYXVsdCc7XG4gIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNoZWNrVG9uZShjb25jbHVzaW9uOiBzdHJpbmcpOiAnc3VjY2VzcycgfCAnZGFuZ2VyJyB8ICd3YXJuaW5nJyB8ICdkZWZhdWx0JyB7XG4gIGNvbnN0IGMgPSBjb25jbHVzaW9uLnRvVXBwZXJDYXNlKCk7XG4gIGlmIChjID09PSAnU1VDQ0VTUycpIHJldHVybiAnc3VjY2Vzcyc7XG4gIGlmIChbJ0ZBSUxVUkUnLCAnRVJST1InLCAnVElNRURfT1VUJywgJ0NBTkNFTExFRCcsICdBQ1RJT05fUkVRVUlSRUQnXS5pbmNsdWRlcyhjKSkgcmV0dXJuICdkYW5nZXInO1xuICBpZiAoWydQRU5ESU5HJywgJ1FVRVVFRCcsICdJTl9QUk9HUkVTUycsICdORVVUUkFMJywgJ1NLSVBQRUQnLCAnRVhQRUNURUQnXS5pbmNsdWRlcyhjKSkgcmV0dXJuICd3YXJuaW5nJztcbiAgcmV0dXJuICdkZWZhdWx0Jztcbn1cbiIsICIvLyBUaGUgdHdvIGNvbHVtbnMgb2YgdGhlIGRldGFpbCB2aWV3OiB0aGUgc2lkZSByYWlsIChmYWN0cywgY2hlY2tzLCBmaWxlcykgYW5kIHRoZSBtYWluIGNvbnRlbnQgKGRlc2NyaXB0aW9uLCBjb21tZW50cykuXG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIHsgTWFya2Rvd24gfSBmcm9tICcuL21hcmtkb3duJztcbmltcG9ydCB0eXBlIHsgQ29tbWl0RGV0YWlsLCBQdWxsRGV0YWlsIH0gZnJvbSAnLi9wYXJzZSc7XG5pbXBvcnQgeyBhZ28sIGNoZWNrVG9uZSB9IGZyb20gJy4vY29udGV4dCc7XG5cbmV4cG9ydCBmdW5jdGlvbiByZW5kZXJQdWxsQm9keShzaWRlOiBIVE1MRWxlbWVudCwgbWFpbjogSFRNTEVsZW1lbnQsIHByOiBQdWxsRGV0YWlsLCBtZDogTWFya2Rvd24pOiB2b2lkIHtcbiAgdWkua2V5VmFsdWUoc2lkZSwgW1xuICAgIHsga2V5OiAnUmV2aWV3JywgdmFsdWU6IHByLnJldmlld0RlY2lzaW9uIHx8ICdOb25lJyB9LFxuICAgIHsga2V5OiAnTGFiZWxzJywgdmFsdWU6IHByLmxhYmVscyB9LFxuICAgIHsga2V5OiAnQ2hhbmdlcycsIHZhbHVlOiBgKyR7cHIuYWRkaXRpb25zfSBcdTIyMTIke3ByLmRlbGV0aW9uc31gIH0sXG4gICAgeyBrZXk6ICdGaWxlcycsIHZhbHVlOiBgJHtwci5jaGFuZ2VkRmlsZXN9YCB9LFxuICAgIHsga2V5OiAnVXBkYXRlZCcsIHZhbHVlOiBhZ28ocHIudXBkYXRlZEF0KSB9LFxuICBdKTtcbiAgaWYgKHByLmNoZWNrcy5sZW5ndGgpIHtcbiAgICBjb25zdCBncm91cCA9IHVpLmxpc3RHcm91cChzaWRlLCB7IHRpdGxlOiAnQ2hlY2tzJywgY291bnQ6IHByLmNoZWNrcy5sZW5ndGggfSk7XG4gICAgZm9yIChjb25zdCBjIG9mIHByLmNoZWNrcykge1xuICAgICAgdWkubGlzdFJvdyhncm91cC5ib2R5LCB7IHRpdGxlOiBjLm5hbWUsIHN0YXR1czogeyB0ZXh0OiBjLmNvbmNsdXNpb24udG9Mb3dlckNhc2UoKSB8fCAncGVuZGluZycsIHRvbmU6IGNoZWNrVG9uZShjLmNvbmNsdXNpb24pIH0gfSk7XG4gICAgfVxuICB9XG5cbiAgdWkuc2VjdGlvbkhlYWRpbmcobWFpbiwgeyB0aXRsZTogJ0Rlc2NyaXB0aW9uJywgbGV2ZWw6IDMgfSk7XG4gIG1kKG1haW4uY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLW1kJyB9KSwgcHIuYm9keS50cmltKCkgfHwgJ05vIGRlc2NyaXB0aW9uLicpO1xuXG4gIHVpLnNlY3Rpb25IZWFkaW5nKG1haW4sIHsgdGl0bGU6ICdDb21tZW50cycsIGxldmVsOiAzLCBleHRyYTogYCR7cHIuY29tbWVudHMubGVuZ3RofWAgfSk7XG4gIGlmICghcHIuY29tbWVudHMubGVuZ3RoKSByZXR1cm4gdm9pZCB1aS5lbXB0eVN0YXRlKG1haW4sICdObyBjb21tZW50cyB5ZXQuJywgeyB2YXJpYW50OiAnaW5saW5lJyB9KTtcbiAgY29uc3QgdGhyZWFkID0gdWkudGhyZWFkKG1haW4pO1xuICBmb3IgKGNvbnN0IGMgb2YgcHIuY29tbWVudHMpIHtcbiAgICBjb25zdCBjYXJkID0gdWkuY2FyZCh0aHJlYWQuZW50cnkoKS5lbCwgeyB0aXRsZTogYCR7Yy5hdXRob3J9IFx1MDBCNyAke2FnbyhjLmNyZWF0ZWRBdCl9YCwgY29tcGFjdDogdHJ1ZSB9KTtcbiAgICBtZChjYXJkLmJvZHkuY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLW1kJyB9KSwgYy5ib2R5LnRyaW0oKSk7XG4gIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJlbmRlckNvbW1pdEJvZHkoc2lkZTogSFRNTEVsZW1lbnQsIG1haW46IEhUTUxFbGVtZW50LCBjOiBDb21taXREZXRhaWwsIG1kOiBNYXJrZG93bik6IHZvaWQge1xuICB1aS5rZXlWYWx1ZShzaWRlLCBbXG4gICAgeyBrZXk6ICdDb21taXQnLCB2YWx1ZTogYy5zaGEgfSxcbiAgICB7IGtleTogJ0F1dGhvcicsIHZhbHVlOiBgJHtjLmF1dGhvcn1gIH0sXG4gICAgeyBrZXk6ICdFbWFpbCcsIHZhbHVlOiBjLmVtYWlsIH0sXG4gICAgeyBrZXk6ICdEYXRlJywgdmFsdWU6IGFnbyhjLmRhdGUpIH0sXG4gIF0pO1xuICAvLyBgZ2l0IHNob3cgLS1zdGF0YCBsaW5lcyBhcmUgXCJwYXRoIHwgNCArKy0tXCIsIHRoZW4gYSBzdW1tYXJ5IGxpbmUgXCIyIGZpbGVzIGNoYW5nZWQsIC4uLlwiLlxuICBjb25zdCBsaW5lcyA9IGMuc3RhdC5zcGxpdCgnXFxuJykuZmlsdGVyKChsKSA9PiBsLnRyaW0oKSk7XG4gIGNvbnN0IGZpbGVzID0gbGluZXMuZmlsdGVyKChsKSA9PiBsLmluY2x1ZGVzKCd8JykpO1xuICBpZiAoZmlsZXMubGVuZ3RoKSB7XG4gICAgY29uc3QgZ3JvdXAgPSB1aS5saXN0R3JvdXAoc2lkZSwgeyB0aXRsZTogJ0ZpbGVzIGNoYW5nZWQnLCBjb3VudDogZmlsZXMubGVuZ3RoIH0pO1xuICAgIGZvciAoY29uc3QgbGluZSBvZiBmaWxlcykge1xuICAgICAgY29uc3QgW25hbWUsIGNoYW5nZV0gPSBsaW5lLnNwbGl0KCd8Jyk7XG4gICAgICB1aS5saXN0Um93KGdyb3VwLmJvZHksIHsgdGl0bGU6IG5hbWUudHJpbSgpLCBtZXRhOiBjaGFuZ2UudHJpbSgpIH0pO1xuICAgIH1cbiAgfVxuXG4gIHVpLnNlY3Rpb25IZWFkaW5nKG1haW4sIHsgdGl0bGU6ICdNZXNzYWdlJywgbGV2ZWw6IDMgfSk7XG4gIG1kKG1haW4uY3JlYXRlRGl2KHsgY2xzOiAnZ2l0aHViLW1kJyB9KSwgYy5ib2R5IHx8IGMuc3ViamVjdCk7XG59XG4iLCAiaW1wb3J0IHsgUGx1Z2luU2V0dGluZ1RhYiwgU2V0dGluZywgdHlwZSBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIEdpdGh1YlBsdWdpbiBmcm9tICcuL21haW4nO1xuaW1wb3J0IHR5cGUgeyBQclN0YXRlIH0gZnJvbSAnLi9wYXJzZSc7XG5cbmV4cG9ydCBjbGFzcyBHaXRodWJTZXR0aW5nVGFiIGV4dGVuZHMgUGx1Z2luU2V0dGluZ1RhYiB7XG4gIGNvbnN0cnVjdG9yKGFwcDogQXBwLCBwcml2YXRlIHBsdWdpbjogR2l0aHViUGx1Z2luKSB7XG4gICAgc3VwZXIoYXBwLCBwbHVnaW4pO1xuICB9XG5cbiAgZGlzcGxheSgpOiB2b2lkIHtcbiAgICBjb25zdCB7IGNvbnRhaW5lckVsIH0gPSB0aGlzO1xuICAgIGNvbnRhaW5lckVsLmVtcHR5KCk7XG4gICAgY29uc3QgcyA9IHRoaXMucGx1Z2luLnNldHRpbmdzO1xuICAgIGNvbnN0IHNhdmUgPSAoKSA9PiB0aGlzLnBsdWdpbi5zYXZlKCk7XG5cbiAgICBjb25zdCByZXBvID0gdWkuc2V0dGluZ3Muc2VjdGlvbihjb250YWluZXJFbCwgJ1JlcG9zaXRvcnknKTtcbiAgICBuZXcgU2V0dGluZyhyZXBvKVxuICAgICAgLnNldE5hbWUoJ1JlcG9zaXRvcnkgZm9sZGVyJylcbiAgICAgIC5zZXREZXNjKCdUaGUgZm9sZGVyIG9mIHRoZSBnaXQgcmVwb3NpdG9yeS4gRW1wdHkgdXNlcyB0aGlzIHZhdWx0XHUyMDE5cyBmb2xkZXIuJylcbiAgICAgIC5hZGRUZXh0KCh0KSA9PlxuICAgICAgICB0LnNldFBsYWNlaG9sZGVyKCdWYXVsdCBmb2xkZXInKS5zZXRWYWx1ZShzLnJlcG9QYXRoKS5vbkNoYW5nZShhc3luYyAodikgPT4ge1xuICAgICAgICAgIHMucmVwb1BhdGggPSB2LnRyaW0oKTtcbiAgICAgICAgICBhd2FpdCBzYXZlKCk7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICBuZXcgU2V0dGluZyhyZXBvKVxuICAgICAgLnNldE5hbWUoJ0dpdEh1YiBDTEknKVxuICAgICAgLnNldERlc2MoJ1RoZSBjb21tYW5kIGZvciBnaC4gU2lnbiBpbiBmaXJzdCB3aXRoIFwiZ2ggYXV0aCBsb2dpblwiIGluIGEgdGVybWluYWwuJylcbiAgICAgIC5hZGRUZXh0KCh0KSA9PlxuICAgICAgICB0LnNldFBsYWNlaG9sZGVyKCdnaCcpLnNldFZhbHVlKHMuZ2hQYXRoKS5vbkNoYW5nZShhc3luYyAodikgPT4ge1xuICAgICAgICAgIHMuZ2hQYXRoID0gdi50cmltKCkgfHwgJ2doJztcbiAgICAgICAgICBhd2FpdCBzYXZlKCk7XG4gICAgICAgIH0pLFxuICAgICAgKTtcblxuICAgIGNvbnN0IGxpc3RzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihjb250YWluZXJFbCwgJ0xpc3RzJyk7XG4gICAgbmV3IFNldHRpbmcobGlzdHMpXG4gICAgICAuc2V0TmFtZSgnUHVsbCByZXF1ZXN0cyB0byBzaG93JylcbiAgICAgIC5hZGREcm9wZG93bigoZCkgPT5cbiAgICAgICAgZFxuICAgICAgICAgIC5hZGRPcHRpb25zKHsgb3BlbjogJ09wZW4nLCBjbG9zZWQ6ICdDbG9zZWQnLCBtZXJnZWQ6ICdNZXJnZWQnLCBhbGw6ICdBbGwnIH0pXG4gICAgICAgICAgLnNldFZhbHVlKHMucHJTdGF0ZSlcbiAgICAgICAgICAub25DaGFuZ2UoYXN5bmMgKHYpID0+IHtcbiAgICAgICAgICAgIHMucHJTdGF0ZSA9IHYgYXMgUHJTdGF0ZTtcbiAgICAgICAgICAgIGF3YWl0IHNhdmUoKTtcbiAgICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgbmV3IFNldHRpbmcobGlzdHMpXG4gICAgICAuc2V0TmFtZSgnUHVsbCByZXF1ZXN0IGxpbWl0JylcbiAgICAgIC5zZXREZXNjKCcxIHRvIDEwMC4nKVxuICAgICAgLmFkZFRleHQoKHQpID0+XG4gICAgICAgIHQuc2V0VmFsdWUoU3RyaW5nKHMucHJMaW1pdCkpLm9uQ2hhbmdlKGFzeW5jICh2KSA9PiB7XG4gICAgICAgICAgcy5wckxpbWl0ID0gY2xhbXAodiwgcy5wckxpbWl0KTtcbiAgICAgICAgICBhd2FpdCBzYXZlKCk7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICBuZXcgU2V0dGluZyhsaXN0cylcbiAgICAgIC5zZXROYW1lKCdDb21taXQgbGltaXQnKVxuICAgICAgLnNldERlc2MoJzEgdG8gMTAwLicpXG4gICAgICAuYWRkVGV4dCgodCkgPT5cbiAgICAgICAgdC5zZXRWYWx1ZShTdHJpbmcocy5jb21taXRMaW1pdCkpLm9uQ2hhbmdlKGFzeW5jICh2KSA9PiB7XG4gICAgICAgICAgcy5jb21taXRMaW1pdCA9IGNsYW1wKHYsIHMuY29tbWl0TGltaXQpO1xuICAgICAgICAgIGF3YWl0IHNhdmUoKTtcbiAgICAgICAgfSksXG4gICAgICApO1xuXG4gICAgY29uc3Qgc3RhdHVzID0gdWkuc2V0dGluZ3Muc2VjdGlvbihjb250YWluZXJFbCwgJ1N0YXR1cyBiYXInKTtcbiAgICBuZXcgU2V0dGluZyhzdGF0dXMpXG4gICAgICAuc2V0TmFtZSgnU2hvdyB0aGUgYnJhbmNoIGFuZCBpdHMgcHVsbCByZXF1ZXN0JylcbiAgICAgIC5hZGRUb2dnbGUoKHQpID0+XG4gICAgICAgIHQuc2V0VmFsdWUocy5zaG93U3RhdHVzQmFyKS5vbkNoYW5nZShhc3luYyAob24pID0+IHtcbiAgICAgICAgICBzLnNob3dTdGF0dXNCYXIgPSBvbjtcbiAgICAgICAgICBhd2FpdCBzYXZlKCk7XG4gICAgICAgICAgdGhpcy5wbHVnaW4uYXBwbHlTdGF0dXNCYXIoKTtcbiAgICAgICAgfSksXG4gICAgICApO1xuICB9XG59XG5cbmZ1bmN0aW9uIGNsYW1wKHZhbHVlOiBzdHJpbmcsIGZhbGxiYWNrOiBudW1iZXIpOiBudW1iZXIge1xuICBjb25zdCBuID0gTnVtYmVyLnBhcnNlSW50KHZhbHVlLCAxMCk7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUobikgPyBNYXRoLm1pbigxMDAsIE1hdGgubWF4KDEsIG4pKSA6IGZhbGxiYWNrO1xufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUNBLElBQUFBLG1CQUEyQztBQUMzQyxJQUFBQyxtQkFBbUI7OztBQ1laLElBQU0sbUJBQTZCO0FBQUEsRUFDeEMsVUFBVTtBQUFBLEVBQ1YsUUFBUTtBQUFBLEVBQ1IsU0FBUztBQUFBLEVBQ1QsU0FBUztBQUFBLEVBQ1QsYUFBYTtBQUFBLEVBQ2IsZUFBZTtBQUNqQjtBQUVBLElBQU0sWUFBdUIsQ0FBQyxRQUFRLFVBQVUsVUFBVSxLQUFLO0FBRS9ELFNBQVMsTUFBTSxPQUFnQixVQUEwQjtBQUN2RCxRQUFNLElBQUksT0FBTyxVQUFVLFdBQVcsUUFBUSxPQUFPLFNBQVMsT0FBTyxLQUFLLEdBQUcsRUFBRTtBQUMvRSxTQUFPLE9BQU8sU0FBUyxDQUFDLElBQUksS0FBSyxJQUFJLEtBQUssS0FBSyxJQUFJLEdBQUcsS0FBSyxNQUFNLENBQUMsQ0FBQyxDQUFDLElBQUk7QUFDMUU7QUFHTyxTQUFTLGFBQWEsT0FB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
