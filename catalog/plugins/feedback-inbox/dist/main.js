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
  default: () => FeedbackInboxPlugin
});
module.exports = __toCommonJS(main_exports);
var import_node_fs = require("fs");
var import_node_os = require("os");
var import_node_path2 = require("path");
var import_obsidian2 = require("obsidian");
var import_helenite2 = require("helenite");

// src/match.ts
function lane(t) {
  switch (t.status) {
    case "backlog":
      return { lane: "Backlog", tone: "default" };
    case "ready":
    case "preparing":
    case "eng-ready":
      return { lane: "Up next", tone: "default" };
    case "doing":
    case "testing":
      return { lane: "Working", tone: "accent" };
    case "review":
      return t.resumeAt ? { lane: "Working", tone: "accent" } : { lane: "Needs you", tone: "warning" };
    case "done":
      return { lane: "Done", tone: "success" };
    case "dropped":
      return { lane: "Dropped", tone: "default" };
    default:
      return { lane: t.status, tone: "default" };
  }
}
var STAMPED = /^\d{8}-\d{6}[\w-]*$/;
var STAMPS = /(?<![\w-])\d{8}-\d{6}[\w-]*/g;
var stamp = (id) => STAMPED.test(id) ? id.slice(0, 15) : "";
var escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function names(reports) {
  const seconds = /* @__PURE__ */ new Map();
  for (const r of reports) if (stamp(r.id)) seconds.set(stamp(r.id), (seconds.get(stamp(r.id)) ?? 0) + 1);
  const words = /* @__PURE__ */ new Map();
  const others = [];
  for (const r of reports) {
    if (!stamp(r.id)) others.push([new RegExp(`(?<![\\w-])${escape(r.id)}\\.md(?![\\w-])`), r.id]);
    else {
      words.set(r.id, r.id);
      if (seconds.get(stamp(r.id)) === 1) words.set(stamp(r.id), r.id);
    }
  }
  return { words, others };
}
function named(text, { words, others }) {
  const found = /* @__PURE__ */ new Set();
  for (const [word] of text.matchAll(STAMPS)) {
    const id = words.get(word);
    if (id) found.add(id);
  }
  for (const [pattern, id] of others) if (pattern.test(text)) found.add(id);
  return found;
}
var isOpen = (t) => t.status !== "done" && t.status !== "dropped";
function better(a, b) {
  if (isOpen(a) !== isOpen(b)) return isOpen(a);
  const key = isOpen(a) ? "created" : "closed";
  return (a[key] ?? "") > (b[key] ?? "");
}
function matchReports(reports, tickets2) {
  const out = /* @__PURE__ */ new Map();
  const byId = new Map(tickets2.map((t) => [t.id, t]));
  for (const r of reports) {
    const t = r.state === "ticketed" ? byId.get(r.ticket) : void 0;
    if (t) out.set(r.id, { ticket: t.id, ...lane(t), covered: true });
  }
  const wanted = reports.filter((r) => r.state === "new" && r.matching && !r.problem);
  if (!wanted.length) return out;
  const all = names(reports);
  const open = new Set(wanted.map((r) => r.id));
  const described = /* @__PURE__ */ new Map();
  const logged = /* @__PURE__ */ new Map();
  const keep = (into, text, t) => {
    for (const id of named(text, all)) {
      const had = into.get(id);
      if (open.has(id) && (!had || better(t, had))) into.set(id, t);
    }
  };
  for (const t of tickets2) {
    if (t.body) keep(described, t.body, t);
    if (t.log?.length) keep(logged, t.log.join("\n"), t);
  }
  for (const id of open) {
    const t = described.get(id) ?? logged.get(id);
    if (t) out.set(id, { ticket: t.id, ...lane(t), covered: described.has(id) });
  }
  return out;
}
var shownState = (r, m) => r.state === "new" && m?.covered ? "ticketed" : r.state;

// src/queue.ts
var isTicket = (t) => {
  const x = t;
  return !!x && typeof x.id === "string" && typeof x.status === "string" && (x.body === void 0 || typeof x.body === "string") && (x.log === void 0 || Array.isArray(x.log));
};
function queueSnapshot(queue) {
  const all = queue?.snapshot?.all;
  return Array.isArray(all) ? all : null;
}
var tickets = (snapshot) => snapshot?.filter(isTicket) ?? [];

// src/report.ts
var FENCE = /^---[ \t]*\r?$/;
function frontmatter(lines) {
  if (!FENCE.test(lines[0] ?? "")) return null;
  const end = lines.findIndex((l, i) => i > 0 && FENCE.test(l));
  return end < 0 ? "open" : { end };
}
function unquote(v) {
  if (v.startsWith('"')) {
    try {
      const parsed = JSON.parse(v);
      if (typeof parsed === "string") return parsed;
    } catch {
    }
  }
  return v.replace(/^(['"])(.*)\1$/, "$2");
}
function stampOf(id) {
  const m = /^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)/.exec(id);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : 0;
}
function parseReport(id, path, text) {
  const clean = text.replace(/^\uFEFF/, "");
  const lines = clean.split("\n");
  const fm = frontmatter(lines);
  const fields = {};
  let body = clean;
  if (fm && fm !== "open") {
    for (const line of lines.slice(1, fm.end)) {
      const m = /^([\w-]+):[ \t]*(.*?)[ \t\r]*$/.exec(line);
      if (m) fields[m[1]] = unquote(m[2]);
    }
    body = lines.slice(fm.end + 1).join("\n");
  }
  body = body.trim();
  const heading = /^#[ \t]+(.+?)[ \t\r]*$/m.exec(body)?.[1];
  const status = (fields.status ?? "").toLowerCase();
  const severity = (fields.severity ?? "").toLowerCase();
  return {
    id,
    path,
    kind: fields.kind === "bug" || fields.kind === "feature" ? fields.kind : "unknown",
    title: fields.title || heading || id,
    severity: severity === "low" || severity === "medium" || severity === "high" ? severity : "",
    state: status === "" || status === "new" ? "new" : status === "ticketed" ? "ticketed" : "dismissed",
    created: Date.parse(fields.created ?? "") || stampOf(id),
    vault: fields.vault ?? "",
    session: fields.session && fields.session !== "unknown" ? fields.session : "",
    ticket: fields.ticket ?? "",
    matching: fields.matching !== "off",
    body,
    problem: fm === "open" ? "Its frontmatter is never closed, so it cannot be marked. Fix the file first." : ""
  };
}
function withFields(text, set) {
  const bom = text.startsWith("\uFEFF") ? "\uFEFF" : "";
  const lines = text.slice(bom.length).split("\n");
  const fm = frontmatter(lines);
  if (fm === "open") throw new Error("The report has frontmatter that is never closed.");
  const eol = lines[0]?.endsWith("\r") ? "\r" : "";
  if (!fm) return `${bom}---
${Object.entries(set).map(([k, v]) => `${k}: ${v}`).join("\n")}
---
${lines.join("\n")}`;
  let end = fm.end;
  for (const [key, value] of Object.entries(set)) {
    const at = lines.findIndex((l, i) => i > 0 && i < end && l.startsWith(`${key}:`));
    if (at >= 0) lines[at] = `${key}: ${value}${eol}`;
    else lines.splice(end++, 0, `${key}: ${value}${eol}`);
  }
  return bom + lines.join("\n");
}
function age(created, now) {
  if (!created) return "";
  const days = Math.floor(Math.max(0, now - created) / 864e5);
  if (days < 1) return "today";
  if (days < 7) return `${days}d`;
  if (days < 60) return `${Math.floor(days / 7)}w`;
  return `${Math.floor(days / 30)}mo`;
}
var vaultName = (id, names2) => names2.get(id) ?? id.replace(/-[0-9a-f]{6}$/, "");
function details(r, names2, ticket = r.ticket) {
  const kind = r.kind === "bug" ? "Bug" : r.kind === "feature" ? "Request" : "Report";
  return [kind, r.severity, r.vault && vaultName(r.vault, names2), ticket].filter(Boolean).join(" \xB7 ");
}

// src/store.ts
var import_promises = require("fs/promises");
var import_node_path = require("path");
var missing = (e) => e?.code === "ENOENT";
var ReportStore = class {
  constructor(dir) {
    this.dir = dir;
  }
  dir;
  /** Newest first. A folder that is not there yet holds no reports. */
  async list() {
    let names2;
    try {
      names2 = await (0, import_promises.readdir)(this.dir);
    } catch (e) {
      if (missing(e)) return [];
      throw e;
    }
    const read = names2.filter((n) => n.endsWith(".md") && !n.startsWith(".")).map(async (name) => {
      const path = (0, import_node_path.join)(this.dir, name);
      const id = name.slice(0, -3);
      try {
        return parseReport(id, path, await (0, import_promises.readFile)(path, "utf8"));
      } catch (e) {
        if (missing(e)) return null;
        return { ...parseReport(id, path, ""), problem: `Could not read the file: ${e instanceof Error ? e.message : String(e)}` };
      }
    });
    return (await Promise.all(read)).filter((r) => r !== null).sort((a, b) => b.created - a.created || b.id.localeCompare(a.id));
  }
  /** Reads the file again first, so a change made meanwhile is kept; written beside it and moved over it. */
  async mark(report, fields) {
    const text = withFields(await (0, import_promises.readFile)(report.path, "utf8"), fields);
    const temp = (0, import_node_path.join)(this.dir, `.${report.id}.tmp`);
    await (0, import_promises.writeFile)(temp, text);
    await (0, import_promises.rename)(temp, report.path);
  }
};

// src/ticket.ts
var BODY_LIMIT = 6e3;
function ticketPrompt(r, project) {
  const what = r.kind === "feature" ? "feature request" : r.kind === "bug" ? "bug report" : "report";
  const about = [r.severity && `severity ${r.severity}`, project && `filed from the project ${project}`].filter(Boolean).join(", ");
  const body = r.body.length > BODY_LIMIT ? `${r.body.slice(0, BODY_LIMIT)}

(Cut here: the report file has the rest.)` : r.body;
  return [
    r.title,
    "",
    `One ticket for this ${what} an agent filed${about ? ` (${about})` : ""}.`,
    r.kind === "feature" ? "First check that it is still missing. If it is already there, close the ticket as dropped and say what you saw." : "First check that the problem still happens. If it does not, close the ticket as dropped and say what you saw.",
    `The report is at ${r.path}.`,
    "",
    body
  ].join("\n");
}
var isIds = (v) => Array.isArray(v) && v.every((x) => typeof x === "string");
var CHANGED = "The Work queue plugin has changed, so this ticket could not be confirmed. Check the queue before trying again.";
async function fileTicket(queue, prompt) {
  const q = queue;
  if (typeof q?.newTicket !== "function") throw new Error("Turn on the Work queue plugin to make tickets.");
  const added = await q.newTicket(void 0, prompt, void 0, true);
  if (added == null) throw new Error("The ticket was not filed.");
  if (!isIds(added.ids)) throw new Error(CHANGED);
  const ids = added.later ? await added.later : added.ids;
  if (!isIds(ids)) throw new Error(CHANGED);
  if (!ids[0]) throw new Error("The ticket was not filed. The Work queue says why.");
  return ids[0];
}

// src/view.ts
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");
var VIEW_TYPE = "feedback-inbox";
var STATES = ["new", "ticketed", "dismissed"];
var EMPTY = {
  new: "No new reports. Agents file them here when a Helenite tool fails.",
  ticketed: "No ticketed reports.",
  dismissed: "No dismissed reports."
};
var FeedbackView = class extends import_obsidian.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
  }
  host;
  tab = "new";
  report = "";
  md = null;
  rendered = null;
  drawn = "";
  /** What the report's body was drawn from: a redraw that leaves it alone keeps its place. */
  shownBody = "";
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "Feedback";
  }
  getIcon() {
    return "message-square-warning";
  }
  getState() {
    return { tab: this.tab, report: this.report };
  }
  async setState(state, result) {
    this.tab = STATES.includes(state?.tab) ? state.tab : "new";
    this.report = typeof state?.report === "string" ? state.report : "";
    this.draw();
    result.history = true;
    await super.setState(state, result);
  }
  async onOpen() {
    this.contentEl.addClass("feedback-inbox-view");
    this.md = import_helenite.ui.masterDetail(this.contentEl, { masterWidth: 340, onBack: () => {
    } });
    this.md.back.el.remove();
    this.draw();
    await this.host.reload();
  }
  async onClose() {
    this.md?.stop();
    this.md = null;
    this.drawn = "";
    this.shownBody = "";
    if (this.rendered) this.removeChild(this.rendered);
    this.rendered = null;
  }
  go(tab, report = "") {
    if (tab === this.tab && report === this.report) return;
    void this.leaf.setViewState({ type: VIEW_TYPE, state: { tab, report } });
  }
  /** Redraws the list and the open report, keeping each pane's scroll. */
  draw() {
    const md = this.md;
    if (!md) return;
    const open = this.host.reports.find((r) => r.id === this.report);
    const same = this.drawn === `${this.tab}/${this.report}`;
    const tops = [md.master.scrollTop, md.detail.scrollTop];
    const listTab = this.drawn.split("/")[0];
    this.drawn = `${this.tab}/${this.report}`;
    this.drawList(md.masterHeader, md.master);
    this.drawReport(md.detailHeader, md.detail, open);
    md.setOpen(!!this.report);
    if (listTab === this.tab) md.master.scrollTop = tops[0];
    md.detail.scrollTop = same ? tops[1] : 0;
  }
  drawList(header, list) {
    header.empty();
    list.empty();
    const state = (r) => shownState(r, this.host.matches.get(r.id));
    const fresh = this.host.reports.filter((r) => state(r) === "new").length;
    import_helenite.ui.segmented(header, {
      ariaLabel: "Show",
      value: this.tab,
      options: [{ value: "new", text: fresh ? `New ${fresh}` : "New" }, { value: "ticketed", text: "Ticketed" }, { value: "dismissed", text: "Dismissed" }],
      onChange: (tab) => this.go(tab)
    });
    if (!this.host.loaded) return void import_helenite.ui.loadingState(list);
    if (this.host.error) return void import_helenite.ui.errorState(list, this.host.error, () => void this.host.reload());
    const reports = this.host.reports.filter((r) => state(r) === this.tab);
    if (!reports.length) return void import_helenite.ui.emptyState(list, EMPTY[this.tab]);
    const rows = list.createDiv({ cls: "feedback-inbox-rows" });
    for (const r of reports) this.drawRow(rows, r);
  }
  /** What the lists show of a report: its list, and the ticket it is under. */
  view(r) {
    const match = this.host.matches.get(r.id);
    const state = shownState(r, match);
    const ticket = state === "ticketed" ? match?.ticket || r.ticket : "";
    const hint = state === "new" && match ? ` \xB7 in the log of ${match.ticket}` : "";
    const text = this.host.filing.has(r.id) ? "Filing a ticket\u2026" : details(r, this.host.names, ticket) + hint;
    return { state, match, ticket, text };
  }
  drawRow(parent, r) {
    const filing = this.host.filing.has(r.id);
    const { state, match, text } = this.view(r);
    const row = import_helenite.ui.listRow(parent, {
      title: r.title,
      ...icon(r, filing),
      ...state === "ticketed" && match ? { status: { text: match.lane, tone: match.tone } } : {},
      meta: age(r.created, Date.now()),
      sub: r.problem && !filing ? "Unreadable report" : text,
      active: r.id === this.report,
      actions: state === "new" && !filing && !r.problem ? [
        { icon: "ticket-plus", label: "Make a ticket", onClick: () => void this.host.makeTicket(r) },
        { icon: "x", label: "Dismiss", onClick: () => void this.host.dismiss(r) }
      ] : [],
      onClick: () => this.go(this.tab, r.id)
    });
    row.title = r.title;
  }
  drawReport(header, body, r) {
    header.empty();
    if (!r) {
      this.drawBody(body, this.report ? "gone" : "none", () => {
        if (this.host.loaded) import_helenite.ui.emptyState(body, this.report ? "This report is no longer there." : "Choose a report to read it.");
      });
      return;
    }
    const filing = this.host.filing.has(r.id);
    const { state, ticket, text } = this.view(r);
    header.createSpan({ cls: "feedback-inbox-meta", text, attr: { title: text } });
    const action = (glyph, label, onClick) => import_helenite.ui.button(header, { variant: "icon", icon: glyph, label, onClick });
    if (r.session) action("message-square", "Open the session that reported it", () => void this.host.openSession(r.session));
    if (state === "ticketed" && !r.problem) action("undo-2", "Move back to New", () => void this.host.moveBack(r));
    if (ticket) action("arrow-up-right", `Open ${ticket}`, () => void this.openTicket(ticket));
    if (state === "new" && !filing && !r.problem) {
      action("x", "Dismiss", () => void this.host.dismiss(r));
      action("ticket-plus", "Make a ticket", () => void this.host.makeTicket(r));
    }
    this.drawBody(body, JSON.stringify([r.path, r.body, r.problem]), () => {
      const content = body.createDiv({ cls: "feedback-inbox-report markdown-rendered" });
      if (r.problem) import_helenite.ui.callout(content, { tone: "warning", text: r.problem });
      this.rendered = this.addChild(new import_obsidian.Component());
      void import_obsidian.MarkdownRenderer.render(this.app, r.body, content.createDiv(), r.path, this.rendered);
    });
  }
  drawBody(body, key, render) {
    const full = `${this.host.loaded}
${key}`;
    if (full === this.shownBody) return;
    this.shownBody = full;
    body.empty();
    if (this.rendered) this.removeChild(this.rendered);
    this.rendered = null;
    render();
  }
  async openTicket(id) {
    if (!await this.host.openTicket(id)) import_helenite.ui.notice(`Could not find ${id} in the work queue.`, { kind: "error" });
  }
};
function icon(r, filing) {
  if (filing) return { icon: "loader-circle", spin: true };
  if (r.problem) return { icon: "file-warning", iconTone: "warning" };
  if (r.kind === "feature") return { icon: "lightbulb", iconTone: "accent" };
  if (r.kind !== "bug") return { icon: "file-text" };
  return { icon: "bug", iconTone: r.severity === "high" ? "danger" : r.severity === "medium" ? "warning" : void 0 };
}

// src/main.ts
var message = (e) => e instanceof Error ? e.message : String(e);
var FeedbackInboxPlugin = class extends import_obsidian2.Plugin {
  reports = [];
  names = /* @__PURE__ */ new Map();
  matches = /* @__PURE__ */ new Map();
  loaded = false;
  error = "";
  /** Reports whose ticket is being written, so a second click files nothing. */
  filing = /* @__PURE__ */ new Set();
  store;
  badge = null;
  watcher = null;
  pending = 0;
  reads = 0;
  matching = 0;
  /** What the matches were made from, to make them again only when it changes. */
  matched = { reports: "", queue: null };
  async onload() {
    const root = this.app.vault.userRoot || (0, import_node_path2.join)((0, import_node_os.homedir)(), ".helenite");
    this.store = new ReportStore((0, import_node_path2.join)(root, "feedback"));
    this.registerView(VIEW_TYPE, (leaf) => new FeedbackView(leaf, this));
    const ribbon = this.addRibbonIcon("message-square-warning", "Feedback inbox", () => void this.openView());
    this.badge = import_helenite2.ui.countBadge(ribbon, 0, { overlay: true, max: 99, label: "new reports" });
    this.addCommand({ id: "open", name: "Open feedback inbox", callback: () => void this.openView() });
    this.registerInterval(window.setInterval(() => void this.reload(), 3e4));
    this.register(() => (window.clearTimeout(this.pending), window.clearTimeout(this.matching), this.watcher?.close()));
    this.registerEvent(this.app.workspace.on("work-queue:changed", () => {
      window.clearTimeout(this.matching);
      this.matching = window.setTimeout(() => this.queueChanged(), 200);
    }));
    this.app.workspace.onLayoutReady(() => void this.reload());
  }
  watchFolder() {
    if (this.watcher) return;
    try {
      this.watcher = (0, import_node_fs.watch)(this.store.dir, () => {
        window.clearTimeout(this.pending);
        this.pending = window.setTimeout(() => void this.reload(), 200);
      });
      this.watcher.on("error", () => (this.watcher?.close(), this.watcher = null));
    } catch {
    }
  }
  async reload() {
    this.watchFolder();
    const read = ++this.reads;
    const before = this.signature();
    let reports = this.reports;
    let error = "";
    try {
      reports = await this.store.list();
    } catch (e) {
      error = `Could not read ${this.store.dir}: ${message(e)}`;
    }
    const api = window.helenite?.vaults;
    const vaults = await Promise.resolve(api?.list?.()).catch(() => null);
    if (read !== this.reads) return;
    this.names = new Map((vaults ?? []).flatMap((v) => v.id && v.name ? [[v.id, v.name]] : []));
    this.reports = reports;
    this.error = error;
    const first = !this.loaded;
    this.loaded = true;
    this.match();
    if (first || before !== this.signature()) this.redraw();
  }
  signature() {
    return JSON.stringify([this.error, this.reports, [...this.names], [...this.matches]]);
  }
  queueChanged() {
    if (!this.loaded) return;
    const before = JSON.stringify([...this.matches]);
    this.match();
    if (before !== JSON.stringify([...this.matches])) this.redraw();
  }
  match() {
    const queue = queueSnapshot(this.plugin("core-work-queue"));
    const reports = JSON.stringify(this.reports);
    if (queue !== this.matched.queue || reports !== this.matched.reports) {
      this.matched = { reports, queue };
      this.matches = matchReports(this.reports, tickets(queue));
    }
    this.badge?.set(this.reports.filter((r) => shownState(r, this.matches.get(r.id)) === "new").length);
  }
  redraw() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof FeedbackView) leaf.view.draw();
  }
  async openView() {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
    const leaf = existing ?? this.app.workspace.getLeaf("tab");
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    this.app.workspace.revealLeaf(leaf);
    await this.reload();
  }
  plugin(id) {
    return this.app.plugins?.getPlugin?.(id);
  }
  async makeTicket(r) {
    if (this.filing.has(r.id) || r.problem) return;
    this.filing.add(r.id);
    this.redraw();
    let ticket = "";
    try {
      ticket = await fileTicket(this.plugin("core-work-queue"), ticketPrompt(r, r.vault && vaultName(r.vault, this.names)));
      await this.store.mark(r, { status: "ticketed", ticket });
    } catch (e) {
      import_helenite2.ui.notice(ticket ? `Filed ${ticket}, but the report could not be marked: ${message(e)}` : message(e), { kind: "error" });
    } finally {
      this.filing.delete(r.id);
      await this.reload();
      this.redraw();
    }
  }
  async dismiss(r) {
    if (this.filing.has(r.id) || r.problem) return;
    try {
      await this.store.mark(r, { status: "dismissed" });
    } catch (e) {
      import_helenite2.ui.notice(`Could not dismiss the report: ${message(e)}`, { kind: "error" });
    }
    await this.reload();
  }
  /** One property in its file, so no ticket that names it moves it again. */
  async moveBack(r) {
    if (this.filing.has(r.id) || r.problem) return;
    try {
      await this.store.mark(r, r.state === "ticketed" ? { status: "new", matching: "off" } : { matching: "off" });
    } catch (e) {
      import_helenite2.ui.notice(`Could not move the report back: ${message(e)}`, { kind: "error" });
    }
    await this.reload();
  }
  /** False when the ticket cannot be shown here, so the report can be shown instead. */
  async openTicket(id) {
    const queue = this.plugin("core-work-queue");
    if (typeof queue?.openTicket !== "function") return false;
    return !!await queue.openTicket(id);
  }
  async openSession(id) {
    const terminal = this.plugin("core-terminal");
    const opened = typeof terminal?.resumeSession === "function" && await terminal.resumeSession(id).catch(() => null);
    if (!opened) import_helenite2.ui.notice("That session could not be opened from this window.", { kind: "error" });
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL21hdGNoLnRzIiwgIi4uL3NyYy9xdWV1ZS50cyIsICIuLi9zcmMvcmVwb3J0LnRzIiwgIi4uL3NyYy9zdG9yZS50cyIsICIuLi9zcmMvdGlja2V0LnRzIiwgIi4uL3NyYy92aWV3LnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBGZWVkYmFjayBpbmJveDogdGhlIHJlcG9ydHMgYWdlbnRzIGZpbGUgaW4geW91ciBIZWxlbml0ZSBmb2xkZXIsIGFuZCBvbmUgY2xpY2sgdG8gbWFrZSBhIHRpY2tldCBvZiBvbmUuXG5pbXBvcnQgeyB3YXRjaCwgdHlwZSBGU1dhdGNoZXIgfSBmcm9tICdub2RlOmZzJztcbmltcG9ydCB7IGhvbWVkaXIgfSBmcm9tICdub2RlOm9zJztcbmltcG9ydCB7IGpvaW4gfSBmcm9tICdub2RlOnBhdGgnO1xuaW1wb3J0IHsgUGx1Z2luLCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IG1hdGNoUmVwb3J0cywgc2hvd25TdGF0ZSwgdHlwZSBNYXRjaCB9IGZyb20gJy4vbWF0Y2gnO1xuaW1wb3J0IHsgcXVldWVTbmFwc2hvdCwgdGlja2V0cyB9IGZyb20gJy4vcXVldWUnO1xuaW1wb3J0IHsgdmF1bHROYW1lLCB0eXBlIFJlcG9ydCB9IGZyb20gJy4vcmVwb3J0JztcbmltcG9ydCB7IFJlcG9ydFN0b3JlIH0gZnJvbSAnLi9zdG9yZSc7XG5pbXBvcnQgeyBmaWxlVGlja2V0LCB0aWNrZXRQcm9tcHQgfSBmcm9tICcuL3RpY2tldCc7XG5pbXBvcnQgeyBGZWVkYmFja1ZpZXcsIFZJRVdfVFlQRSwgdHlwZSBGZWVkYmFja0hvc3QgfSBmcm9tICcuL3ZpZXcnO1xuXG5jb25zdCBtZXNzYWdlID0gKGU6IHVua25vd24pID0+IChlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSkpO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBGZWVkYmFja0luYm94UGx1Z2luIGV4dGVuZHMgUGx1Z2luIGltcGxlbWVudHMgRmVlZGJhY2tIb3N0IHtcbiAgcmVwb3J0czogUmVwb3J0W10gPSBbXTtcbiAgbmFtZXMgPSBuZXcgTWFwPHN0cmluZywgc3RyaW5nPigpO1xuICBtYXRjaGVzID0gbmV3IE1hcDxzdHJpbmcsIE1hdGNoPigpO1xuICBsb2FkZWQgPSBmYWxzZTtcbiAgZXJyb3IgPSAnJztcbiAgLyoqIFJlcG9ydHMgd2hvc2UgdGlja2V0IGlzIGJlaW5nIHdyaXR0ZW4sIHNvIGEgc2Vjb25kIGNsaWNrIGZpbGVzIG5vdGhpbmcuICovXG4gIHJlYWRvbmx5IGZpbGluZyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBwcml2YXRlIHN0b3JlITogUmVwb3J0U3RvcmU7XG4gIHByaXZhdGUgYmFkZ2U6IHsgc2V0KG46IG51bWJlcik6IHZvaWQgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHdhdGNoZXI6IEZTV2F0Y2hlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHBlbmRpbmcgPSAwO1xuICBwcml2YXRlIHJlYWRzID0gMDtcbiAgcHJpdmF0ZSBtYXRjaGluZyA9IDA7XG4gIC8qKiBXaGF0IHRoZSBtYXRjaGVzIHdlcmUgbWFkZSBmcm9tLCB0byBtYWtlIHRoZW0gYWdhaW4gb25seSB3aGVuIGl0IGNoYW5nZXMuICovXG4gIHByaXZhdGUgbWF0Y2hlZDogeyByZXBvcnRzOiBzdHJpbmc7IHF1ZXVlOiByZWFkb25seSB1bmtub3duW10gfCBudWxsIH0gPSB7IHJlcG9ydHM6ICcnLCBxdWV1ZTogbnVsbCB9O1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCByb290ID0gKHRoaXMuYXBwLnZhdWx0IGFzIHVua25vd24gYXMgeyB1c2VyUm9vdD86IHN0cmluZyB9KS51c2VyUm9vdCB8fCBqb2luKGhvbWVkaXIoKSwgJy5oZWxlbml0ZScpO1xuICAgIHRoaXMuc3RvcmUgPSBuZXcgUmVwb3J0U3RvcmUoam9pbihyb290LCAnZmVlZGJhY2snKSk7XG4gICAgdGhpcy5yZWdpc3RlclZpZXcoVklFV19UWVBFLCAobGVhZjogV29ya3NwYWNlTGVhZikgPT4gbmV3IEZlZWRiYWNrVmlldyhsZWFmLCB0aGlzKSk7XG4gICAgY29uc3QgcmliYm9uID0gdGhpcy5hZGRSaWJib25JY29uKCdtZXNzYWdlLXNxdWFyZS13YXJuaW5nJywgJ0ZlZWRiYWNrIGluYm94JywgKCkgPT4gdm9pZCB0aGlzLm9wZW5WaWV3KCkpO1xuICAgIHRoaXMuYmFkZ2UgPSB1aS5jb3VudEJhZGdlKHJpYmJvbiwgMCwgeyBvdmVybGF5OiB0cnVlLCBtYXg6IDk5LCBsYWJlbDogJ25ldyByZXBvcnRzJyB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4nLCBuYW1lOiAnT3BlbiBmZWVkYmFjayBpbmJveCcsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMub3BlblZpZXcoKSB9KTtcbiAgICAvLyBBZ2VudHMgd3JpdGUgZnJvbSBvdXRzaWRlIHRoaXMgd2luZG93OiB0aGUgd2F0Y2ggY2F0Y2hlcyB0aGF0LCB0aGUgaW50ZXJ2YWwgYSBmb2xkZXIgbWFkZSBsYXRlci5cbiAgICB0aGlzLnJlZ2lzdGVySW50ZXJ2YWwod2luZG93LnNldEludGVydmFsKCgpID0+IHZvaWQgdGhpcy5yZWxvYWQoKSwgMzBfMDAwKSk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiAod2luZG93LmNsZWFyVGltZW91dCh0aGlzLnBlbmRpbmcpLCB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMubWF0Y2hpbmcpLCB0aGlzLndhdGNoZXI/LmNsb3NlKCkpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQoKHRoaXMuYXBwLndvcmtzcGFjZSBhcyBhbnkpLm9uKCd3b3JrLXF1ZXVlOmNoYW5nZWQnLCAoKSA9PiB7XG4gICAgICB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMubWF0Y2hpbmcpO1xuICAgICAgdGhpcy5tYXRjaGluZyA9IHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHRoaXMucXVldWVDaGFuZ2VkKCksIDIwMCk7XG4gICAgfSkpO1xuICAgIHRoaXMuYXBwLndvcmtzcGFjZS5vbkxheW91dFJlYWR5KCgpID0+IHZvaWQgdGhpcy5yZWxvYWQoKSk7XG4gIH1cblxuICBwcml2YXRlIHdhdGNoRm9sZGVyKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLndhdGNoZXIpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgdGhpcy53YXRjaGVyID0gd2F0Y2godGhpcy5zdG9yZS5kaXIsICgpID0+IHtcbiAgICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnBlbmRpbmcpO1xuICAgICAgICB0aGlzLnBlbmRpbmcgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB2b2lkIHRoaXMucmVsb2FkKCksIDIwMCk7XG4gICAgICB9KTtcbiAgICAgIHRoaXMud2F0Y2hlci5vbignZXJyb3InLCAoKSA9PiAodGhpcy53YXRjaGVyPy5jbG9zZSgpLCAodGhpcy53YXRjaGVyID0gbnVsbCkpKTtcbiAgICB9IGNhdGNoIHsgLyogbm8gZm9sZGVyIHlldCAqLyB9XG4gIH1cblxuICBhc3luYyByZWxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy53YXRjaEZvbGRlcigpO1xuICAgIGNvbnN0IHJlYWQgPSArK3RoaXMucmVhZHM7XG4gICAgY29uc3QgYmVmb3JlID0gdGhpcy5zaWduYXR1cmUoKTtcbiAgICBsZXQgcmVwb3J0cyA9IHRoaXMucmVwb3J0cztcbiAgICBsZXQgZXJyb3IgPSAnJztcbiAgICB0cnkge1xuICAgICAgcmVwb3J0cyA9IGF3YWl0IHRoaXMuc3RvcmUubGlzdCgpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGVycm9yID0gYENvdWxkIG5vdCByZWFkICR7dGhpcy5zdG9yZS5kaXJ9OiAke21lc3NhZ2UoZSl9YDtcbiAgICB9XG4gICAgY29uc3QgYXBpID0gKHdpbmRvdyBhcyB1bmtub3duIGFzIHsgaGVsZW5pdGU/OiB7IHZhdWx0cz86IHsgbGlzdD8oKTogUHJvbWlzZTx7IGlkPzogc3RyaW5nOyBuYW1lPzogc3RyaW5nIH1bXT4gfSB9IH0pLmhlbGVuaXRlPy52YXVsdHM7XG4gICAgY29uc3QgdmF1bHRzID0gYXdhaXQgUHJvbWlzZS5yZXNvbHZlKGFwaT8ubGlzdD8uKCkpLmNhdGNoKCgpID0+IG51bGwpO1xuICAgIGlmIChyZWFkICE9PSB0aGlzLnJlYWRzKSByZXR1cm47XG4gICAgdGhpcy5uYW1lcyA9IG5ldyBNYXAoKHZhdWx0cyA/PyBbXSkuZmxhdE1hcCgodikgPT4gKHYuaWQgJiYgdi5uYW1lID8gW1t2LmlkLCB2Lm5hbWVdIGFzIFtzdHJpbmcsIHN0cmluZ11dIDogW10pKSk7XG4gICAgdGhpcy5yZXBvcnRzID0gcmVwb3J0cztcbiAgICB0aGlzLmVycm9yID0gZXJyb3I7XG4gICAgY29uc3QgZmlyc3QgPSAhdGhpcy5sb2FkZWQ7XG4gICAgdGhpcy5sb2FkZWQgPSB0cnVlO1xuICAgIHRoaXMubWF0Y2goKTtcbiAgICBpZiAoZmlyc3QgfHwgYmVmb3JlICE9PSB0aGlzLnNpZ25hdHVyZSgpKSB0aGlzLnJlZHJhdygpO1xuICB9XG5cbiAgcHJpdmF0ZSBzaWduYXR1cmUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gSlNPTi5zdHJpbmdpZnkoW3RoaXMuZXJyb3IsIHRoaXMucmVwb3J0cywgWy4uLnRoaXMubmFtZXNdLCBbLi4udGhpcy5tYXRjaGVzXV0pO1xuICB9XG5cbiAgcHJpdmF0ZSBxdWV1ZUNoYW5nZWQoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmxvYWRlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGJlZm9yZSA9IEpTT04uc3RyaW5naWZ5KFsuLi50aGlzLm1hdGNoZXNdKTtcbiAgICB0aGlzLm1hdGNoKCk7XG4gICAgaWYgKGJlZm9yZSAhPT0gSlNPTi5zdHJpbmdpZnkoWy4uLnRoaXMubWF0Y2hlc10pKSB0aGlzLnJlZHJhdygpO1xuICB9XG5cbiAgcHJpdmF0ZSBtYXRjaCgpOiB2b2lkIHtcbiAgICBjb25zdCBxdWV1ZSA9IHF1ZXVlU25hcHNob3QodGhpcy5wbHVnaW4oJ2NvcmUtd29yay1xdWV1ZScpKTtcbiAgICBjb25zdCByZXBvcnRzID0gSlNPTi5zdHJpbmdpZnkodGhpcy5yZXBvcnRzKTtcbiAgICBpZiAocXVldWUgIT09IHRoaXMubWF0Y2hlZC5xdWV1ZSB8fCByZXBvcnRzICE9PSB0aGlzLm1hdGNoZWQucmVwb3J0cykge1xuICAgICAgdGhpcy5tYXRjaGVkID0geyByZXBvcnRzLCBxdWV1ZSB9O1xuICAgICAgdGhpcy5tYXRjaGVzID0gbWF0Y2hSZXBvcnRzKHRoaXMucmVwb3J0cywgdGlja2V0cyhxdWV1ZSkpO1xuICAgIH1cbiAgICB0aGlzLmJhZGdlPy5zZXQodGhpcy5yZXBvcnRzLmZpbHRlcigocikgPT4gc2hvd25TdGF0ZShyLCB0aGlzLm1hdGNoZXMuZ2V0KHIuaWQpKSA9PT0gJ25ldycpLmxlbmd0aCk7XG4gIH1cblxuICByZWRyYXcoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBsZWFmIG9mIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19UWVBFKSkgaWYgKGxlYWYudmlldyBpbnN0YW5jZW9mIEZlZWRiYWNrVmlldykgbGVhZi52aWV3LmRyYXcoKTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5WaWV3KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGV4aXN0aW5nID0gdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpWzBdO1xuICAgIGNvbnN0IGxlYWYgPSBleGlzdGluZyA/PyB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhZigndGFiJyk7XG4gICAgaWYgKCFleGlzdGluZykgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1RZUEUsIGFjdGl2ZTogdHJ1ZSB9KTtcbiAgICB0aGlzLmFwcC53b3Jrc3BhY2UucmV2ZWFsTGVhZihsZWFmKTtcbiAgICBhd2FpdCB0aGlzLnJlbG9hZCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBwbHVnaW4oaWQ6IHN0cmluZyk6IGFueSB7XG4gICAgcmV0dXJuICh0aGlzLmFwcCBhcyBhbnkpLnBsdWdpbnM/LmdldFBsdWdpbj8uKGlkKTtcbiAgfVxuXG4gIGFzeW5jIG1ha2VUaWNrZXQocjogUmVwb3J0KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKHRoaXMuZmlsaW5nLmhhcyhyLmlkKSB8fCByLnByb2JsZW0pIHJldHVybjtcbiAgICB0aGlzLmZpbGluZy5hZGQoci5pZCk7XG4gICAgdGhpcy5yZWRyYXcoKTtcbiAgICBsZXQgdGlja2V0ID0gJyc7XG4gICAgdHJ5IHtcbiAgICAgIHRpY2tldCA9IGF3YWl0IGZpbGVUaWNrZXQodGhpcy5wbHVnaW4oJ2NvcmUtd29yay1xdWV1ZScpLCB0aWNrZXRQcm9tcHQociwgci52YXVsdCAmJiB2YXVsdE5hbWUoci52YXVsdCwgdGhpcy5uYW1lcykpKTtcbiAgICAgIGF3YWl0IHRoaXMuc3RvcmUubWFyayhyLCB7IHN0YXR1czogJ3RpY2tldGVkJywgdGlja2V0IH0pO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIC8vIFdpdGggYSB0aWNrZXQgZmlsZWQgYW5kIHRoZSBtYXJrIHJlZnVzZWQsIHNheSBzbzogYSBzZWNvbmQgY2xpY2sgd291bGQgZmlsZSBpdCB0d2ljZS5cbiAgICAgIHVpLm5vdGljZSh0aWNrZXQgPyBgRmlsZWQgJHt0aWNrZXR9LCBidXQgdGhlIHJlcG9ydCBjb3VsZCBub3QgYmUgbWFya2VkOiAke21lc3NhZ2UoZSl9YCA6IG1lc3NhZ2UoZSksIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgICB9IGZpbmFsbHkge1xuICAgICAgdGhpcy5maWxpbmcuZGVsZXRlKHIuaWQpO1xuICAgICAgYXdhaXQgdGhpcy5yZWxvYWQoKTtcbiAgICAgIHRoaXMucmVkcmF3KCk7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZGlzbWlzcyhyOiBSZXBvcnQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5maWxpbmcuaGFzKHIuaWQpIHx8IHIucHJvYmxlbSkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCB0aGlzLnN0b3JlLm1hcmsociwgeyBzdGF0dXM6ICdkaXNtaXNzZWQnIH0pO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIHVpLm5vdGljZShgQ291bGQgbm90IGRpc21pc3MgdGhlIHJlcG9ydDogJHttZXNzYWdlKGUpfWAsIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgICB9XG4gICAgYXdhaXQgdGhpcy5yZWxvYWQoKTtcbiAgfVxuXG4gIC8qKiBPbmUgcHJvcGVydHkgaW4gaXRzIGZpbGUsIHNvIG5vIHRpY2tldCB0aGF0IG5hbWVzIGl0IG1vdmVzIGl0IGFnYWluLiAqL1xuICBhc3luYyBtb3ZlQmFjayhyOiBSZXBvcnQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5maWxpbmcuaGFzKHIuaWQpIHx8IHIucHJvYmxlbSkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCB0aGlzLnN0b3JlLm1hcmsociwgci5zdGF0ZSA9PT0gJ3RpY2tldGVkJyA/IHsgc3RhdHVzOiAnbmV3JywgbWF0Y2hpbmc6ICdvZmYnIH0gOiB7IG1hdGNoaW5nOiAnb2ZmJyB9KTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICB1aS5ub3RpY2UoYENvdWxkIG5vdCBtb3ZlIHRoZSByZXBvcnQgYmFjazogJHttZXNzYWdlKGUpfWAsIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgICB9XG4gICAgYXdhaXQgdGhpcy5yZWxvYWQoKTtcbiAgfVxuXG4gIC8qKiBGYWxzZSB3aGVuIHRoZSB0aWNrZXQgY2Fubm90IGJlIHNob3duIGhlcmUsIHNvIHRoZSByZXBvcnQgY2FuIGJlIHNob3duIGluc3RlYWQuICovXG4gIGFzeW5jIG9wZW5UaWNrZXQoaWQ6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICAgIGNvbnN0IHF1ZXVlID0gdGhpcy5wbHVnaW4oJ2NvcmUtd29yay1xdWV1ZScpO1xuICAgIGlmICh0eXBlb2YgcXVldWU/Lm9wZW5UaWNrZXQgIT09ICdmdW5jdGlvbicpIHJldHVybiBmYWxzZTtcbiAgICByZXR1cm4gISEoYXdhaXQgcXVldWUub3BlblRpY2tldChpZCkpO1xuICB9XG5cbiAgYXN5bmMgb3BlblNlc3Npb24oaWQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHRlcm1pbmFsID0gdGhpcy5wbHVnaW4oJ2NvcmUtdGVybWluYWwnKTtcbiAgICBjb25zdCBvcGVuZWQgPSB0eXBlb2YgdGVybWluYWw/LnJlc3VtZVNlc3Npb24gPT09ICdmdW5jdGlvbicgJiYgKGF3YWl0IHRlcm1pbmFsLnJlc3VtZVNlc3Npb24oaWQpLmNhdGNoKCgpID0+IG51bGwpKTtcbiAgICBpZiAoIW9wZW5lZCkgdWkubm90aWNlKCdUaGF0IHNlc3Npb24gY291bGQgbm90IGJlIG9wZW5lZCBmcm9tIHRoaXMgd2luZG93LicsIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgfVxufVxuIiwgIi8vIFdoaWNoIHRpY2tldHMgYWxyZWFkeSBjb3ZlciBhIHJlcG9ydC4gUHVyZTogbm90aGluZyBpcyB3cml0dGVuLlxuaW1wb3J0IHR5cGUgeyBSZXBvcnQsIFN0YXRlIH0gZnJvbSAnLi9yZXBvcnQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIE1hdGNoVGlja2V0IHtcbiAgaWQ6IHN0cmluZztcbiAgc3RhdHVzOiBzdHJpbmc7XG4gIGNsb3NlZD86IHN0cmluZztcbiAgY3JlYXRlZD86IHN0cmluZztcbiAgcmVzdW1lQXQ/OiBzdHJpbmc7XG4gIC8qKiBUaGUgZGVzY3JpcHRpb24sIHdpdGhvdXQgdGhlIGxvZy4gKi9cbiAgYm9keT86IHN0cmluZztcbiAgbG9nPzogcmVhZG9ubHkgc3RyaW5nW107XG59XG5cbmV4cG9ydCB0eXBlIFRvbmUgPSAnZGVmYXVsdCcgfCAnYWNjZW50JyB8ICdzdWNjZXNzJyB8ICd3YXJuaW5nJztcblxuZXhwb3J0IGludGVyZmFjZSBNYXRjaCB7XG4gIHRpY2tldDogc3RyaW5nO1xuICAvKiogRW1wdHkgd2hlbiB0aGUgcXVldWUgZG9lcyBub3QgaG9sZCB0aGUgdGlja2V0LiAqL1xuICBsYW5lOiBzdHJpbmc7XG4gIHRvbmU6IFRvbmU7XG4gIC8qKiBGYWxzZSB3aGVuIG9ubHkgdGhlIHRpY2tldCdzIGxvZyBuYW1lcyB0aGUgcmVwb3J0LiAqL1xuICBjb3ZlcmVkOiBib29sZWFuO1xufVxuXG4vKiogVGhlIGxhbmUgaW4gdGhlIHdvcmRzIHRoZSB3b3JrIHF1ZXVlJ3MgYm9hcmQgdXNlcywgYXMgdGhlIExpbmtlZCBmcm9tIHBhbmUgbmFtZXMgdGhlbS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBsYW5lKHQ6IFBpY2s8TWF0Y2hUaWNrZXQsICdzdGF0dXMnIHwgJ3Jlc3VtZUF0Jz4pOiB7IGxhbmU6IHN0cmluZzsgdG9uZTogVG9uZSB9IHtcbiAgc3dpdGNoICh0LnN0YXR1cykge1xuICAgIGNhc2UgJ2JhY2tsb2cnOiByZXR1cm4geyBsYW5lOiAnQmFja2xvZycsIHRvbmU6ICdkZWZhdWx0JyB9O1xuICAgIGNhc2UgJ3JlYWR5JzogY2FzZSAncHJlcGFyaW5nJzogY2FzZSAnZW5nLXJlYWR5JzogcmV0dXJuIHsgbGFuZTogJ1VwIG5leHQnLCB0b25lOiAnZGVmYXVsdCcgfTtcbiAgICBjYXNlICdkb2luZyc6IGNhc2UgJ3Rlc3RpbmcnOiByZXR1cm4geyBsYW5lOiAnV29ya2luZycsIHRvbmU6ICdhY2NlbnQnIH07XG4gICAgY2FzZSAncmV2aWV3JzogcmV0dXJuIHQucmVzdW1lQXQgPyB7IGxhbmU6ICdXb3JraW5nJywgdG9uZTogJ2FjY2VudCcgfSA6IHsgbGFuZTogJ05lZWRzIHlvdScsIHRvbmU6ICd3YXJuaW5nJyB9O1xuICAgIGNhc2UgJ2RvbmUnOiByZXR1cm4geyBsYW5lOiAnRG9uZScsIHRvbmU6ICdzdWNjZXNzJyB9O1xuICAgIGNhc2UgJ2Ryb3BwZWQnOiByZXR1cm4geyBsYW5lOiAnRHJvcHBlZCcsIHRvbmU6ICdkZWZhdWx0JyB9O1xuICAgIGRlZmF1bHQ6IHJldHVybiB7IGxhbmU6IHQuc3RhdHVzLCB0b25lOiAnZGVmYXVsdCcgfTtcbiAgfVxufVxuXG5jb25zdCBTVEFNUEVEID0gL15cXGR7OH0tXFxkezZ9W1xcdy1dKiQvO1xuY29uc3QgU1RBTVBTID0gLyg/PCFbXFx3LV0pXFxkezh9LVxcZHs2fVtcXHctXSovZztcbmNvbnN0IHN0YW1wID0gKGlkOiBzdHJpbmcpID0+IChTVEFNUEVELnRlc3QoaWQpID8gaWQuc2xpY2UoMCwgMTUpIDogJycpO1xuY29uc3QgZXNjYXBlID0gKHM6IHN0cmluZykgPT4gcy5yZXBsYWNlKC9bLiorP14ke30oKXxbXFxdXFxcXF0vZywgJ1xcXFwkJicpO1xuXG4vKiogVGhlIHdvcmRzIHRoYXQgbmFtZSBlYWNoIHJlcG9ydCwgZWFjaCBwb2ludGluZyBhdCBpdHMgcmVwb3J0IGlkcy4gKi9cbmZ1bmN0aW9uIG5hbWVzKHJlcG9ydHM6IHJlYWRvbmx5IFJlcG9ydFtdKTogeyB3b3JkczogTWFwPHN0cmluZywgc3RyaW5nPjsgb3RoZXJzOiBbUmVnRXhwLCBzdHJpbmddW10gfSB7XG4gIGNvbnN0IHNlY29uZHMgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuICBmb3IgKGNvbnN0IHIgb2YgcmVwb3J0cykgaWYgKHN0YW1wKHIuaWQpKSBzZWNvbmRzLnNldChzdGFtcChyLmlkKSwgKHNlY29uZHMuZ2V0KHN0YW1wKHIuaWQpKSA/PyAwKSArIDEpO1xuICBjb25zdCB3b3JkcyA9IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCk7XG4gIGNvbnN0IG90aGVyczogW1JlZ0V4cCwgc3RyaW5nXVtdID0gW107XG4gIGZvciAoY29uc3QgciBvZiByZXBvcnRzKSB7XG4gICAgLy8gQSBuYW1lIHR5cGVkIGJ5IGhhbmQgbWF5IGJlIGFuIG9yZGluYXJ5IHdvcmQsIHNvIGl0IG9ubHkgY291bnRzIHdpdGggaXRzIGAubWRgLlxuICAgIGlmICghc3RhbXAoci5pZCkpIG90aGVycy5wdXNoKFtuZXcgUmVnRXhwKGAoPzwhW1xcXFx3LV0pJHtlc2NhcGUoci5pZCl9XFxcXC5tZCg/IVtcXFxcdy1dKWApLCByLmlkXSk7XG4gICAgZWxzZSB7XG4gICAgICB3b3Jkcy5zZXQoci5pZCwgci5pZCk7XG4gICAgICAvLyBUd28gcmVwb3J0cyBmcm9tIG9uZSBzZWNvbmQ6IHRoZSB0aW1lIGFsb25lIGRvZXMgbm90IHNheSB3aGljaC5cbiAgICAgIGlmIChzZWNvbmRzLmdldChzdGFtcChyLmlkKSkgPT09IDEpIHdvcmRzLnNldChzdGFtcChyLmlkKSwgci5pZCk7XG4gICAgfVxuICB9XG4gIHJldHVybiB7IHdvcmRzLCBvdGhlcnMgfTtcbn1cblxuZnVuY3Rpb24gbmFtZWQodGV4dDogc3RyaW5nLCB7IHdvcmRzLCBvdGhlcnMgfTogUmV0dXJuVHlwZTx0eXBlb2YgbmFtZXM+KTogU2V0PHN0cmluZz4ge1xuICBjb25zdCBmb3VuZCA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBmb3IgKGNvbnN0IFt3b3JkXSBvZiB0ZXh0Lm1hdGNoQWxsKFNUQU1QUykpIHtcbiAgICBjb25zdCBpZCA9IHdvcmRzLmdldCh3b3JkKTtcbiAgICBpZiAoaWQpIGZvdW5kLmFkZChpZCk7XG4gIH1cbiAgZm9yIChjb25zdCBbcGF0dGVybiwgaWRdIG9mIG90aGVycykgaWYgKHBhdHRlcm4udGVzdCh0ZXh0KSkgZm91bmQuYWRkKGlkKTtcbiAgcmV0dXJuIGZvdW5kO1xufVxuXG5jb25zdCBpc09wZW4gPSAodDogTWF0Y2hUaWNrZXQpID0+IHQuc3RhdHVzICE9PSAnZG9uZScgJiYgdC5zdGF0dXMgIT09ICdkcm9wcGVkJztcblxuLyoqIFRoZSBvcGVuIHRpY2tldCB3aW5zICh0aGUgbmV3ZXN0IG9mIHNldmVyYWwpLCBlbHNlIHRoZSBvbmUgY2xvc2VkIGxhc3QuICovXG5mdW5jdGlvbiBiZXR0ZXIoYTogTWF0Y2hUaWNrZXQsIGI6IE1hdGNoVGlja2V0KTogYm9vbGVhbiB7XG4gIGlmIChpc09wZW4oYSkgIT09IGlzT3BlbihiKSkgcmV0dXJuIGlzT3BlbihhKTtcbiAgY29uc3Qga2V5ID0gaXNPcGVuKGEpID8gJ2NyZWF0ZWQnIDogJ2Nsb3NlZCc7XG4gIHJldHVybiAoYVtrZXldID8/ICcnKSA+IChiW2tleV0gPz8gJycpO1xufVxuXG4vKipcbiAqIEJ5IHJlcG9ydCBpZDogdGhlIHRpY2tldCBhIHRpY2tldGVkIHJlcG9ydCBuYW1lcywgYW5kIGZvciBhIG5ldyByZXBvcnQgdGhlIHRpY2tldCB0aGF0IG5hbWVzIGl0LCBpbiBpdHMgZGVzY3JpcHRpb25cbiAqIChjb3ZlcmVkKSBiZWZvcmUgb25seSBpdHMgbG9nLiBBIGRpc21pc3NlZCByZXBvcnQsIGFuIHVucmVhZGFibGUgb25lIGFuZCBvbmUgbW92ZWQgYmFjayB0byBOZXcgYXJlIGxlZnQgYWxvbmUuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBtYXRjaFJlcG9ydHMocmVwb3J0czogcmVhZG9ubHkgUmVwb3J0W10sIHRpY2tldHM6IHJlYWRvbmx5IE1hdGNoVGlja2V0W10pOiBNYXA8c3RyaW5nLCBNYXRjaD4ge1xuICBjb25zdCBvdXQgPSBuZXcgTWFwPHN0cmluZywgTWF0Y2g+KCk7XG4gIGNvbnN0IGJ5SWQgPSBuZXcgTWFwKHRpY2tldHMubWFwKCh0KSA9PiBbdC5pZCwgdF0pKTtcbiAgZm9yIChjb25zdCByIG9mIHJlcG9ydHMpIHtcbiAgICBjb25zdCB0ID0gci5zdGF0ZSA9PT0gJ3RpY2tldGVkJyA/IGJ5SWQuZ2V0KHIudGlja2V0KSA6IHVuZGVmaW5lZDtcbiAgICBpZiAodCkgb3V0LnNldChyLmlkLCB7IHRpY2tldDogdC5pZCwgLi4ubGFuZSh0KSwgY292ZXJlZDogdHJ1ZSB9KTtcbiAgfVxuICBjb25zdCB3YW50ZWQgPSByZXBvcnRzLmZpbHRlcigocikgPT4gci5zdGF0ZSA9PT0gJ25ldycgJiYgci5tYXRjaGluZyAmJiAhci5wcm9ibGVtKTtcbiAgaWYgKCF3YW50ZWQubGVuZ3RoKSByZXR1cm4gb3V0O1xuICAvLyBFdmVyeSByZXBvcnQncyBuYW1lIHRha2VzIHBhcnQgaW4gZGVjaWRpbmcgd2hhdCBhIHRpbWUgYWxvbmUgbWVhbnMsIG1hdGNoZWQgb3Igbm90LlxuICBjb25zdCBhbGwgPSBuYW1lcyhyZXBvcnRzKTtcbiAgY29uc3Qgb3BlbiA9IG5ldyBTZXQod2FudGVkLm1hcCgocikgPT4gci5pZCkpO1xuICBjb25zdCBkZXNjcmliZWQgPSBuZXcgTWFwPHN0cmluZywgTWF0Y2hUaWNrZXQ+KCk7XG4gIGNvbnN0IGxvZ2dlZCA9IG5ldyBNYXA8c3RyaW5nLCBNYXRjaFRpY2tldD4oKTtcbiAgY29uc3Qga2VlcCA9IChpbnRvOiBNYXA8c3RyaW5nLCBNYXRjaFRpY2tldD4sIHRleHQ6IHN0cmluZywgdDogTWF0Y2hUaWNrZXQpID0+IHtcbiAgICBmb3IgKGNvbnN0IGlkIG9mIG5hbWVkKHRleHQsIGFsbCkpIHtcbiAgICAgIGNvbnN0IGhhZCA9IGludG8uZ2V0KGlkKTtcbiAgICAgIGlmIChvcGVuLmhhcyhpZCkgJiYgKCFoYWQgfHwgYmV0dGVyKHQsIGhhZCkpKSBpbnRvLnNldChpZCwgdCk7XG4gICAgfVxuICB9O1xuICBmb3IgKGNvbnN0IHQgb2YgdGlja2V0cykge1xuICAgIGlmICh0LmJvZHkpIGtlZXAoZGVzY3JpYmVkLCB0LmJvZHksIHQpO1xuICAgIGlmICh0LmxvZz8ubGVuZ3RoKSBrZWVwKGxvZ2dlZCwgdC5sb2cuam9pbignXFxuJyksIHQpO1xuICB9XG4gIGZvciAoY29uc3QgaWQgb2Ygb3Blbikge1xuICAgIGNvbnN0IHQgPSBkZXNjcmliZWQuZ2V0KGlkKSA/PyBsb2dnZWQuZ2V0KGlkKTtcbiAgICBpZiAodCkgb3V0LnNldChpZCwgeyB0aWNrZXQ6IHQuaWQsIC4uLmxhbmUodCksIGNvdmVyZWQ6IGRlc2NyaWJlZC5oYXMoaWQpIH0pO1xuICB9XG4gIHJldHVybiBvdXQ7XG59XG5cbi8qKiBUaGUgbGlzdCBhIHJlcG9ydCBzaG93cyB1bmRlci4gSXRzIGZpbGUgaXMgbm90IGNoYW5nZWQgYnkgdGhpcy4gKi9cbmV4cG9ydCBjb25zdCBzaG93blN0YXRlID0gKHI6IFJlcG9ydCwgbTogTWF0Y2ggfCB1bmRlZmluZWQpOiBTdGF0ZSA9PiAoci5zdGF0ZSA9PT0gJ25ldycgJiYgbT8uY292ZXJlZCA/ICd0aWNrZXRlZCcgOiByLnN0YXRlKTtcbiIsICIvLyBSZWFkcyB0aGUgV29yayBxdWV1ZSBwbHVnaW4uIEl0IGlzIEhlbGVuaXRlJ3Mgb3duIGFuZCB0aGlzIGlzIG5vdCBhIGRvY3VtZW50ZWQgQVBJLCBzbyBldmVyeSBzdGVwIGlzIGd1YXJkZWQuXG5pbXBvcnQgdHlwZSB7IE1hdGNoVGlja2V0IH0gZnJvbSAnLi9tYXRjaCc7XG5cbmNvbnN0IGlzVGlja2V0ID0gKHQ6IHVua25vd24pOiB0IGlzIE1hdGNoVGlja2V0ID0+IHtcbiAgY29uc3QgeCA9IHQgYXMgUGFydGlhbDxNYXRjaFRpY2tldD4gfCBudWxsO1xuICByZXR1cm4gISF4ICYmIHR5cGVvZiB4LmlkID09PSAnc3RyaW5nJyAmJiB0eXBlb2YgeC5zdGF0dXMgPT09ICdzdHJpbmcnXG4gICAgJiYgKHguYm9keSA9PT0gdW5kZWZpbmVkIHx8IHR5cGVvZiB4LmJvZHkgPT09ICdzdHJpbmcnKSAmJiAoeC5sb2cgPT09IHVuZGVmaW5lZCB8fCBBcnJheS5pc0FycmF5KHgubG9nKSk7XG59O1xuXG4vKiogRXZlcnkgcHJvamVjdCdzIHRpY2tldHMgYXMgdGhlIHF1ZXVlIGhvbGRzIHRoZW0sIHNvIGEgbmV3IHJlYWQgb2YgaXQgaXMgYSBuZXcgYXJyYXkuIE51bGwgd2hlbiBvZmYgb3IgY2hhbmdlZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBxdWV1ZVNuYXBzaG90KHF1ZXVlOiB1bmtub3duKTogcmVhZG9ubHkgdW5rbm93bltdIHwgbnVsbCB7XG4gIGNvbnN0IGFsbCA9IChxdWV1ZSBhcyB7IHNuYXBzaG90PzogeyBhbGw/OiB1bmtub3duIH0gfSB8IG51bGwgfCB1bmRlZmluZWQpPy5zbmFwc2hvdD8uYWxsO1xuICByZXR1cm4gQXJyYXkuaXNBcnJheShhbGwpID8gYWxsIDogbnVsbDtcbn1cblxuZXhwb3J0IGNvbnN0IHRpY2tldHMgPSAoc25hcHNob3Q6IHJlYWRvbmx5IHVua25vd25bXSB8IG51bGwpOiBNYXRjaFRpY2tldFtdID0+IHNuYXBzaG90Py5maWx0ZXIoaXNUaWNrZXQpID8/IFtdO1xuIiwgIi8vIE9uZSBmZWVkYmFjayByZXBvcnQ6IGEgbWFya2Rvd24gZmlsZSB3aXRoIGZyb250bWF0dGVyLCBhcyBIZWxlbml0ZSdzIGZlZWRiYWNrX3N1Ym1pdCB3cml0ZXMgaXQuIFB1cmUsIG5vIGZpbGUgYWNjZXNzLlxuZXhwb3J0IHR5cGUgU3RhdGUgPSAnbmV3JyB8ICd0aWNrZXRlZCcgfCAnZGlzbWlzc2VkJztcblxuZXhwb3J0IGludGVyZmFjZSBSZXBvcnQge1xuICAvKiogVGhlIGZpbGUgbmFtZSB3aXRob3V0IGAubWRgOiB3aGF0IGhpc3RvcnkgYW5kIHdyaXRlcyBuYW1lIGl0IGJ5LiAqL1xuICBpZDogc3RyaW5nO1xuICBwYXRoOiBzdHJpbmc7XG4gIGtpbmQ6ICdidWcnIHwgJ2ZlYXR1cmUnIHwgJ3Vua25vd24nO1xuICB0aXRsZTogc3RyaW5nO1xuICBzZXZlcml0eTogJycgfCAnbG93JyB8ICdtZWRpdW0nIHwgJ2hpZ2gnO1xuICBzdGF0ZTogU3RhdGU7XG4gIC8qKiBNaWxsaXNlY29uZHMgc2luY2UgdGhlIGVwb2NoOyAwIHdoZW4gbmVpdGhlciB0aGUgZnJvbnRtYXR0ZXIgbm9yIHRoZSBmaWxlIG5hbWUgc2F5cy4gKi9cbiAgY3JlYXRlZDogbnVtYmVyO1xuICB2YXVsdDogc3RyaW5nO1xuICBzZXNzaW9uOiBzdHJpbmc7XG4gIHRpY2tldDogc3RyaW5nO1xuICAvKiogRmFsc2Ugb25jZSBtb3ZlZCBiYWNrIHRvIE5ldzogdGlja2V0cyB0aGF0IG5hbWUgaXQgbm8gbG9uZ2VyIG1vdmUgaXQuICovXG4gIG1hdGNoaW5nOiBib29sZWFuO1xuICBib2R5OiBzdHJpbmc7XG4gIC8qKiBXaHkgdGhlIGZpbGUgY2Fubm90IGJlIG1hcmtlZCwgb3IgJycgd2hlbiBpdCBjYW4uICovXG4gIHByb2JsZW06IHN0cmluZztcbn1cblxuY29uc3QgRkVOQ0UgPSAvXi0tLVsgXFx0XSpcXHI/JC87XG5cbi8qKiBUaGUgZnJvbnRtYXR0ZXIncyBsaW5lIHJhbmdlICh0aGUgdHdvIGAtLS1gIGxpbmVzKSwgYG51bGxgIHdpdGggbm9uZSwgYCdvcGVuJ2Agd2hlbiBpdCBpcyBuZXZlciBjbG9zZWQuICovXG5mdW5jdGlvbiBmcm9udG1hdHRlcihsaW5lczogc3RyaW5nW10pOiB7IGVuZDogbnVtYmVyIH0gfCBudWxsIHwgJ29wZW4nIHtcbiAgaWYgKCFGRU5DRS50ZXN0KGxpbmVzWzBdID8/ICcnKSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IGVuZCA9IGxpbmVzLmZpbmRJbmRleCgobCwgaSkgPT4gaSA+IDAgJiYgRkVOQ0UudGVzdChsKSk7XG4gIHJldHVybiBlbmQgPCAwID8gJ29wZW4nIDogeyBlbmQgfTtcbn1cblxuZnVuY3Rpb24gdW5xdW90ZSh2OiBzdHJpbmcpOiBzdHJpbmcge1xuICBpZiAodi5zdGFydHNXaXRoKCdcIicpKSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHBhcnNlZDogdW5rbm93biA9IEpTT04ucGFyc2Uodik7XG4gICAgICBpZiAodHlwZW9mIHBhcnNlZCA9PT0gJ3N0cmluZycpIHJldHVybiBwYXJzZWQ7XG4gICAgfSBjYXRjaCB7IC8qIG5vdCBKU09OOiBrZXB0IGFzIHR5cGVkICovIH1cbiAgfVxuICByZXR1cm4gdi5yZXBsYWNlKC9eKFsnXCJdKSguKilcXDEkLywgJyQyJyk7XG59XG5cbmZ1bmN0aW9uIHN0YW1wT2YoaWQ6IHN0cmluZyk6IG51bWJlciB7XG4gIGNvbnN0IG0gPSAvXihcXGR7NH0pKFxcZFxcZCkoXFxkXFxkKS0oXFxkXFxkKShcXGRcXGQpKFxcZFxcZCkvLmV4ZWMoaWQpO1xuICByZXR1cm4gbSA/IERhdGUuVVRDKCttWzFdISwgK21bMl0hIC0gMSwgK21bM10hLCArbVs0XSEsICttWzVdISwgK21bNl0hKSA6IDA7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZVJlcG9ydChpZDogc3RyaW5nLCBwYXRoOiBzdHJpbmcsIHRleHQ6IHN0cmluZyk6IFJlcG9ydCB7XG4gIGNvbnN0IGNsZWFuID0gdGV4dC5yZXBsYWNlKC9eXFx1RkVGRi8sICcnKTtcbiAgY29uc3QgbGluZXMgPSBjbGVhbi5zcGxpdCgnXFxuJyk7XG4gIGNvbnN0IGZtID0gZnJvbnRtYXR0ZXIobGluZXMpO1xuICBjb25zdCBmaWVsZHM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7fTtcbiAgbGV0IGJvZHkgPSBjbGVhbjtcbiAgaWYgKGZtICYmIGZtICE9PSAnb3BlbicpIHtcbiAgICBmb3IgKGNvbnN0IGxpbmUgb2YgbGluZXMuc2xpY2UoMSwgZm0uZW5kKSkge1xuICAgICAgY29uc3QgbSA9IC9eKFtcXHctXSspOlsgXFx0XSooLio/KVsgXFx0XFxyXSokLy5leGVjKGxpbmUpO1xuICAgICAgaWYgKG0pIGZpZWxkc1ttWzFdIV0gPSB1bnF1b3RlKG1bMl0hKTtcbiAgICB9XG4gICAgYm9keSA9IGxpbmVzLnNsaWNlKGZtLmVuZCArIDEpLmpvaW4oJ1xcbicpO1xuICB9XG4gIGJvZHkgPSBib2R5LnRyaW0oKTtcbiAgY29uc3QgaGVhZGluZyA9IC9eI1sgXFx0XSsoLis/KVsgXFx0XFxyXSokL20uZXhlYyhib2R5KT8uWzFdO1xuICBjb25zdCBzdGF0dXMgPSAoZmllbGRzLnN0YXR1cyA/PyAnJykudG9Mb3dlckNhc2UoKTtcbiAgY29uc3Qgc2V2ZXJpdHkgPSAoZmllbGRzLnNldmVyaXR5ID8/ICcnKS50b0xvd2VyQ2FzZSgpO1xuICByZXR1cm4ge1xuICAgIGlkLFxuICAgIHBhdGgsXG4gICAga2luZDogZmllbGRzLmtpbmQgPT09ICdidWcnIHx8IGZpZWxkcy5raW5kID09PSAnZmVhdHVyZScgPyBmaWVsZHMua2luZCA6ICd1bmtub3duJyxcbiAgICB0aXRsZTogZmllbGRzLnRpdGxlIHx8IGhlYWRpbmcgfHwgaWQsXG4gICAgc2V2ZXJpdHk6IHNldmVyaXR5ID09PSAnbG93JyB8fCBzZXZlcml0eSA9PT0gJ21lZGl1bScgfHwgc2V2ZXJpdHkgPT09ICdoaWdoJyA/IHNldmVyaXR5IDogJycsXG4gICAgc3RhdGU6IHN0YXR1cyA9PT0gJycgfHwgc3RhdHVzID09PSAnbmV3JyA/ICduZXcnIDogc3RhdHVzID09PSAndGlja2V0ZWQnID8gJ3RpY2tldGVkJyA6ICdkaXNtaXNzZWQnLFxuICAgIGNyZWF0ZWQ6IERhdGUucGFyc2UoZmllbGRzLmNyZWF0ZWQgPz8gJycpIHx8IHN0YW1wT2YoaWQpLFxuICAgIHZhdWx0OiBmaWVsZHMudmF1bHQgPz8gJycsXG4gICAgc2Vzc2lvbjogZmllbGRzLnNlc3Npb24gJiYgZmllbGRzLnNlc3Npb24gIT09ICd1bmtub3duJyA/IGZpZWxkcy5zZXNzaW9uIDogJycsXG4gICAgdGlja2V0OiBmaWVsZHMudGlja2V0ID8/ICcnLFxuICAgIG1hdGNoaW5nOiBmaWVsZHMubWF0Y2hpbmcgIT09ICdvZmYnLFxuICAgIGJvZHksXG4gICAgcHJvYmxlbTogZm0gPT09ICdvcGVuJyA/ICdJdHMgZnJvbnRtYXR0ZXIgaXMgbmV2ZXIgY2xvc2VkLCBzbyBpdCBjYW5ub3QgYmUgbWFya2VkLiBGaXggdGhlIGZpbGUgZmlyc3QuJyA6ICcnLFxuICB9O1xufVxuXG4vKipcbiAqIFRoZSBmaWxlJ3MgdGV4dCB3aXRoIHRoZXNlIGZyb250bWF0dGVyIGZpZWxkcyBzZXQsIGV2ZXJ5IG90aGVyIGxpbmUgYXMgaXQgd2FzLiBBIGZpbGUgd2l0aCBubyBmcm9udG1hdHRlciBnZXRzIG9uZS5cbiAqIFRocm93cyB3aGVuIHRoZSBmcm9udG1hdHRlciBpcyBuZXZlciBjbG9zZWQ6IHdyaXRpbmcgaW50byBpdCBjb3VsZCBkYW1hZ2UgdGhlIHJlcG9ydC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHdpdGhGaWVsZHModGV4dDogc3RyaW5nLCBzZXQ6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4pOiBzdHJpbmcge1xuICBjb25zdCBib20gPSB0ZXh0LnN0YXJ0c1dpdGgoJ1xcdUZFRkYnKSA/ICdcXHVGRUZGJyA6ICcnO1xuICBjb25zdCBsaW5lcyA9IHRleHQuc2xpY2UoYm9tLmxlbmd0aCkuc3BsaXQoJ1xcbicpO1xuICBjb25zdCBmbSA9IGZyb250bWF0dGVyKGxpbmVzKTtcbiAgaWYgKGZtID09PSAnb3BlbicpIHRocm93IG5ldyBFcnJvcignVGhlIHJlcG9ydCBoYXMgZnJvbnRtYXR0ZXIgdGhhdCBpcyBuZXZlciBjbG9zZWQuJyk7XG4gIGNvbnN0IGVvbCA9IGxpbmVzWzBdPy5lbmRzV2l0aCgnXFxyJykgPyAnXFxyJyA6ICcnO1xuICBpZiAoIWZtKSByZXR1cm4gYCR7Ym9tfS0tLVxcbiR7T2JqZWN0LmVudHJpZXMoc2V0KS5tYXAoKFtrLCB2XSkgPT4gYCR7a306ICR7dn1gKS5qb2luKCdcXG4nKX1cXG4tLS1cXG4ke2xpbmVzLmpvaW4oJ1xcbicpfWA7XG4gIGxldCBlbmQgPSBmbS5lbmQ7XG4gIGZvciAoY29uc3QgW2tleSwgdmFsdWVdIG9mIE9iamVjdC5lbnRyaWVzKHNldCkpIHtcbiAgICBjb25zdCBhdCA9IGxpbmVzLmZpbmRJbmRleCgobCwgaSkgPT4gaSA+IDAgJiYgaSA8IGVuZCAmJiBsLnN0YXJ0c1dpdGgoYCR7a2V5fTpgKSk7XG4gICAgaWYgKGF0ID49IDApIGxpbmVzW2F0XSA9IGAke2tleX06ICR7dmFsdWV9JHtlb2x9YDtcbiAgICBlbHNlIGxpbmVzLnNwbGljZShlbmQrKywgMCwgYCR7a2V5fTogJHt2YWx1ZX0ke2VvbH1gKTtcbiAgfVxuICByZXR1cm4gYm9tICsgbGluZXMuam9pbignXFxuJyk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBhZ2UoY3JlYXRlZDogbnVtYmVyLCBub3c6IG51bWJlcik6IHN0cmluZyB7XG4gIGlmICghY3JlYXRlZCkgcmV0dXJuICcnO1xuICBjb25zdCBkYXlzID0gTWF0aC5mbG9vcihNYXRoLm1heCgwLCBub3cgLSBjcmVhdGVkKSAvIDg2XzQwMF8wMDApO1xuICBpZiAoZGF5cyA8IDEpIHJldHVybiAndG9kYXknO1xuICBpZiAoZGF5cyA8IDcpIHJldHVybiBgJHtkYXlzfWRgO1xuICBpZiAoZGF5cyA8IDYwKSByZXR1cm4gYCR7TWF0aC5mbG9vcihkYXlzIC8gNyl9d2A7XG4gIHJldHVybiBgJHtNYXRoLmZsb29yKGRheXMgLyAzMCl9bW9gO1xufVxuXG4vKiogQSBwcm9qZWN0IGlkIChgcmVjaXBlcy0xYTJiM2NgKSBhcyBhIG5hbWUsIHdoZW4gdGhlIHJlZ2lzdHJ5IGRvZXMgbm90IGtub3cgaXQuICovXG5leHBvcnQgY29uc3QgdmF1bHROYW1lID0gKGlkOiBzdHJpbmcsIG5hbWVzOiBSZWFkb25seU1hcDxzdHJpbmcsIHN0cmluZz4pOiBzdHJpbmcgPT4gbmFtZXMuZ2V0KGlkKSA/PyBpZC5yZXBsYWNlKC8tWzAtOWEtZl17Nn0kLywgJycpO1xuXG5leHBvcnQgZnVuY3Rpb24gZGV0YWlscyhyOiBSZXBvcnQsIG5hbWVzOiBSZWFkb25seU1hcDxzdHJpbmcsIHN0cmluZz4sIHRpY2tldCA9IHIudGlja2V0KTogc3RyaW5nIHtcbiAgY29uc3Qga2luZCA9IHIua2luZCA9PT0gJ2J1ZycgPyAnQnVnJyA6IHIua2luZCA9PT0gJ2ZlYXR1cmUnID8gJ1JlcXVlc3QnIDogJ1JlcG9ydCc7XG4gIHJldHVybiBba2luZCwgci5zZXZlcml0eSwgci52YXVsdCAmJiB2YXVsdE5hbWUoci52YXVsdCwgbmFtZXMpLCB0aWNrZXRdLmZpbHRlcihCb29sZWFuKS5qb2luKCcgXHUwMEI3ICcpO1xufVxuIiwgIi8vIFRoZSByZXBvcnRzIGZvbGRlci4gUmVhZHMgZXZlcnkgcmVwb3J0LCBhbmQgbWFya3Mgb25lIGJ5IHJld3JpdGluZyBpdHMgZnJvbnRtYXR0ZXIuIE5vdGhpbmcgaGVyZSBkZWxldGVzIGEgcmVwb3J0LlxuaW1wb3J0IHsgcmVhZEZpbGUsIHJlYWRkaXIsIHJlbmFtZSwgd3JpdGVGaWxlIH0gZnJvbSAnbm9kZTpmcy9wcm9taXNlcyc7XG5pbXBvcnQgeyBqb2luIH0gZnJvbSAnbm9kZTpwYXRoJztcbmltcG9ydCB7IHBhcnNlUmVwb3J0LCB3aXRoRmllbGRzLCB0eXBlIFJlcG9ydCB9IGZyb20gJy4vcmVwb3J0JztcblxuY29uc3QgbWlzc2luZyA9IChlOiB1bmtub3duKSA9PiAoZSBhcyB7IGNvZGU/OiBzdHJpbmcgfSB8IG51bGwpPy5jb2RlID09PSAnRU5PRU5UJztcblxuZXhwb3J0IGNsYXNzIFJlcG9ydFN0b3JlIHtcbiAgY29uc3RydWN0b3IocmVhZG9ubHkgZGlyOiBzdHJpbmcpIHt9XG5cbiAgLyoqIE5ld2VzdCBmaXJzdC4gQSBmb2xkZXIgdGhhdCBpcyBub3QgdGhlcmUgeWV0IGhvbGRzIG5vIHJlcG9ydHMuICovXG4gIGFzeW5jIGxpc3QoKTogUHJvbWlzZTxSZXBvcnRbXT4ge1xuICAgIGxldCBuYW1lczogc3RyaW5nW107XG4gICAgdHJ5IHtcbiAgICAgIG5hbWVzID0gYXdhaXQgcmVhZGRpcih0aGlzLmRpcik7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgaWYgKG1pc3NpbmcoZSkpIHJldHVybiBbXTtcbiAgICAgIHRocm93IGU7XG4gICAgfVxuICAgIGNvbnN0IHJlYWQgPSBuYW1lcy5maWx0ZXIoKG4pID0+IG4uZW5kc1dpdGgoJy5tZCcpICYmICFuLnN0YXJ0c1dpdGgoJy4nKSkubWFwKGFzeW5jIChuYW1lKSA9PiB7XG4gICAgICBjb25zdCBwYXRoID0gam9pbih0aGlzLmRpciwgbmFtZSk7XG4gICAgICBjb25zdCBpZCA9IG5hbWUuc2xpY2UoMCwgLTMpO1xuICAgICAgdHJ5IHtcbiAgICAgICAgcmV0dXJuIHBhcnNlUmVwb3J0KGlkLCBwYXRoLCBhd2FpdCByZWFkRmlsZShwYXRoLCAndXRmOCcpKTtcbiAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgaWYgKG1pc3NpbmcoZSkpIHJldHVybiBudWxsO1xuICAgICAgICByZXR1cm4geyAuLi5wYXJzZVJlcG9ydChpZCwgcGF0aCwgJycpLCBwcm9ibGVtOiBgQ291bGQgbm90IHJlYWQgdGhlIGZpbGU6ICR7ZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpfWAgfTtcbiAgICAgIH1cbiAgICB9KTtcbiAgICByZXR1cm4gKGF3YWl0IFByb21pc2UuYWxsKHJlYWQpKVxuICAgICAgLmZpbHRlcigocik6IHIgaXMgUmVwb3J0ID0+IHIgIT09IG51bGwpXG4gICAgICAuc29ydCgoYSwgYikgPT4gYi5jcmVhdGVkIC0gYS5jcmVhdGVkIHx8IGIuaWQubG9jYWxlQ29tcGFyZShhLmlkKSk7XG4gIH1cblxuICAvKiogUmVhZHMgdGhlIGZpbGUgYWdhaW4gZmlyc3QsIHNvIGEgY2hhbmdlIG1hZGUgbWVhbndoaWxlIGlzIGtlcHQ7IHdyaXR0ZW4gYmVzaWRlIGl0IGFuZCBtb3ZlZCBvdmVyIGl0LiAqL1xuICBhc3luYyBtYXJrKHJlcG9ydDogUmVwb3J0LCBmaWVsZHM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCB0ZXh0ID0gd2l0aEZpZWxkcyhhd2FpdCByZWFkRmlsZShyZXBvcnQucGF0aCwgJ3V0ZjgnKSwgZmllbGRzKTtcbiAgICBjb25zdCB0ZW1wID0gam9pbih0aGlzLmRpciwgYC4ke3JlcG9ydC5pZH0udG1wYCk7XG4gICAgYXdhaXQgd3JpdGVGaWxlKHRlbXAsIHRleHQpO1xuICAgIGF3YWl0IHJlbmFtZSh0ZW1wLCByZXBvcnQucGF0aCk7XG4gIH1cbn1cbiIsICIvLyBGaWxpbmcgYSByZXBvcnQgYXMgYSB0aWNrZXQuIGBuZXdUaWNrZXRgIGlzIHRoZSB3b3JrIHF1ZXVlIHBsdWdpbidzIG93biBtZXRob2QsIG5vdCBhIGRvY3VtZW50ZWQgQVBJLCBzbyB0aGUgY2FsbCBpc1xuLy8gZ3VhcmRlZDogYW55dGhpbmcgdW5leHBlY3RlZCB0aHJvd3MsIGFuZCB0aGUgcmVwb3J0IGlzIGxlZnQgYXMgaXQgd2FzLlxuaW1wb3J0IHR5cGUgeyBSZXBvcnQgfSBmcm9tICcuL3JlcG9ydCc7XG5cbmludGVyZmFjZSBBZGRlZCB7IGlkczogc3RyaW5nW107IGxhdGVyOiBQcm9taXNlPHN0cmluZ1tdPiB8IG51bGwgfVxuaW50ZXJmYWNlIFdvcmtRdWV1ZSB7XG4gIG5ld1RpY2tldD8ocGFyZW50OiB1bmRlZmluZWQsIHByb21wdDogc3RyaW5nLCBjb250ZXh0OiB1bmRlZmluZWQsIGRpcmVjdDogYm9vbGVhbik6IFByb21pc2U8dW5rbm93bj47XG59XG5cbmNvbnN0IEJPRFlfTElNSVQgPSA2MDAwO1xuXG5leHBvcnQgZnVuY3Rpb24gdGlja2V0UHJvbXB0KHI6IFJlcG9ydCwgcHJvamVjdDogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3Qgd2hhdCA9IHIua2luZCA9PT0gJ2ZlYXR1cmUnID8gJ2ZlYXR1cmUgcmVxdWVzdCcgOiByLmtpbmQgPT09ICdidWcnID8gJ2J1ZyByZXBvcnQnIDogJ3JlcG9ydCc7XG4gIGNvbnN0IGFib3V0ID0gW3Iuc2V2ZXJpdHkgJiYgYHNldmVyaXR5ICR7ci5zZXZlcml0eX1gLCBwcm9qZWN0ICYmIGBmaWxlZCBmcm9tIHRoZSBwcm9qZWN0ICR7cHJvamVjdH1gXS5maWx0ZXIoQm9vbGVhbikuam9pbignLCAnKTtcbiAgY29uc3QgYm9keSA9IHIuYm9keS5sZW5ndGggPiBCT0RZX0xJTUlUID8gYCR7ci5ib2R5LnNsaWNlKDAsIEJPRFlfTElNSVQpfVxcblxcbihDdXQgaGVyZTogdGhlIHJlcG9ydCBmaWxlIGhhcyB0aGUgcmVzdC4pYCA6IHIuYm9keTtcbiAgLy8gVGhlIHRpdGxlIGxlYWRzOiBhIHF1ZXVlIHRoYXQgY2Fubm90IGRyYWZ0IHRha2VzIHRoZSBmaXJzdCBsaW5lIGFzIHRoZSB0aWNrZXQncyB0aXRsZS5cbiAgcmV0dXJuIFtcbiAgICByLnRpdGxlLFxuICAgICcnLFxuICAgIGBPbmUgdGlja2V0IGZvciB0aGlzICR7d2hhdH0gYW4gYWdlbnQgZmlsZWQke2Fib3V0ID8gYCAoJHthYm91dH0pYCA6ICcnfS5gLFxuICAgIHIua2luZCA9PT0gJ2ZlYXR1cmUnXG4gICAgICA/ICdGaXJzdCBjaGVjayB0aGF0IGl0IGlzIHN0aWxsIG1pc3NpbmcuIElmIGl0IGlzIGFscmVhZHkgdGhlcmUsIGNsb3NlIHRoZSB0aWNrZXQgYXMgZHJvcHBlZCBhbmQgc2F5IHdoYXQgeW91IHNhdy4nXG4gICAgICA6ICdGaXJzdCBjaGVjayB0aGF0IHRoZSBwcm9ibGVtIHN0aWxsIGhhcHBlbnMuIElmIGl0IGRvZXMgbm90LCBjbG9zZSB0aGUgdGlja2V0IGFzIGRyb3BwZWQgYW5kIHNheSB3aGF0IHlvdSBzYXcuJyxcbiAgICBgVGhlIHJlcG9ydCBpcyBhdCAke3IucGF0aH0uYCxcbiAgICAnJyxcbiAgICBib2R5LFxuICBdLmpvaW4oJ1xcbicpO1xufVxuXG5jb25zdCBpc0lkcyA9ICh2OiB1bmtub3duKTogdiBpcyBzdHJpbmdbXSA9PiBBcnJheS5pc0FycmF5KHYpICYmIHYuZXZlcnkoKHgpID0+IHR5cGVvZiB4ID09PSAnc3RyaW5nJyk7XG5jb25zdCBDSEFOR0VEID0gJ1RoZSBXb3JrIHF1ZXVlIHBsdWdpbiBoYXMgY2hhbmdlZCwgc28gdGhpcyB0aWNrZXQgY291bGQgbm90IGJlIGNvbmZpcm1lZC4gQ2hlY2sgdGhlIHF1ZXVlIGJlZm9yZSB0cnlpbmcgYWdhaW4uJztcblxuLyoqIFRoZSBpZCBvZiB0aGUgdGlja2V0IGZpbGVkICh0aGUgZmlyc3QsIHdoZW4gdGhlIGRyYWZ0IHNwbGl0IGl0KSwgd2FpdGluZyBmb3IgYSBkcmFmdCBzdGlsbCBiZWluZyB3cml0dGVuLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGZpbGVUaWNrZXQocXVldWU6IHVua25vd24sIHByb21wdDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgY29uc3QgcSA9IHF1ZXVlIGFzIFdvcmtRdWV1ZSB8IG51bGwgfCB1bmRlZmluZWQ7XG4gIGlmICh0eXBlb2YgcT8ubmV3VGlja2V0ICE9PSAnZnVuY3Rpb24nKSB0aHJvdyBuZXcgRXJyb3IoJ1R1cm4gb24gdGhlIFdvcmsgcXVldWUgcGx1Z2luIHRvIG1ha2UgdGlja2V0cy4nKTtcbiAgY29uc3QgYWRkZWQgPSAoYXdhaXQgcS5uZXdUaWNrZXQodW5kZWZpbmVkLCBwcm9tcHQsIHVuZGVmaW5lZCwgdHJ1ZSkpIGFzIEFkZGVkIHwgbnVsbCB8IHVuZGVmaW5lZDtcbiAgaWYgKGFkZGVkID09IG51bGwpIHRocm93IG5ldyBFcnJvcignVGhlIHRpY2tldCB3YXMgbm90IGZpbGVkLicpO1xuICBpZiAoIWlzSWRzKGFkZGVkLmlkcykpIHRocm93IG5ldyBFcnJvcihDSEFOR0VEKTtcbiAgY29uc3QgaWRzOiB1bmtub3duID0gYWRkZWQubGF0ZXIgPyBhd2FpdCBhZGRlZC5sYXRlciA6IGFkZGVkLmlkcztcbiAgaWYgKCFpc0lkcyhpZHMpKSB0aHJvdyBuZXcgRXJyb3IoQ0hBTkdFRCk7XG4gIGlmICghaWRzWzBdKSB0aHJvdyBuZXcgRXJyb3IoJ1RoZSB0aWNrZXQgd2FzIG5vdCBmaWxlZC4gVGhlIFdvcmsgcXVldWUgc2F5cyB3aHkuJyk7XG4gIHJldHVybiBpZHNbMF07XG59XG4iLCAiLy8gVGhlIFwiRmVlZGJhY2tcIiB2aWV3LiBXaGljaCBsaXN0IHNob3dzIGFuZCB3aGljaCByZXBvcnQgaXMgb3BlbiBhcmUgdmlldyBzdGF0ZSwgc28gdGhlIHRhYidzIEJhY2sgYW5kIEZvcndhcmQgd2FsayB0aGVtLlxuaW1wb3J0IHsgQ29tcG9uZW50LCBJdGVtVmlldywgTWFya2Rvd25SZW5kZXJlciwgdHlwZSBWaWV3U3RhdGVSZXN1bHQsIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgc2hvd25TdGF0ZSwgdHlwZSBNYXRjaCB9IGZyb20gJy4vbWF0Y2gnO1xuaW1wb3J0IHsgYWdlLCBkZXRhaWxzLCB0eXBlIFJlcG9ydCwgdHlwZSBTdGF0ZSB9IGZyb20gJy4vcmVwb3J0JztcblxuZXhwb3J0IGNvbnN0IFZJRVdfVFlQRSA9ICdmZWVkYmFjay1pbmJveCc7XG5jb25zdCBTVEFURVM6IFN0YXRlW10gPSBbJ25ldycsICd0aWNrZXRlZCcsICdkaXNtaXNzZWQnXTtcbmNvbnN0IEVNUFRZOiBSZWNvcmQ8U3RhdGUsIHN0cmluZz4gPSB7XG4gIG5ldzogJ05vIG5ldyByZXBvcnRzLiBBZ2VudHMgZmlsZSB0aGVtIGhlcmUgd2hlbiBhIEhlbGVuaXRlIHRvb2wgZmFpbHMuJyxcbiAgdGlja2V0ZWQ6ICdObyB0aWNrZXRlZCByZXBvcnRzLicsXG4gIGRpc21pc3NlZDogJ05vIGRpc21pc3NlZCByZXBvcnRzLicsXG59O1xuXG5leHBvcnQgaW50ZXJmYWNlIEZlZWRiYWNrSG9zdCB7XG4gIHJlcG9ydHM6IFJlcG9ydFtdO1xuICBuYW1lczogTWFwPHN0cmluZywgc3RyaW5nPjtcbiAgbWF0Y2hlczogUmVhZG9ubHlNYXA8c3RyaW5nLCBNYXRjaD47XG4gIGxvYWRlZDogYm9vbGVhbjtcbiAgZXJyb3I6IHN0cmluZztcbiAgcmVhZG9ubHkgZmlsaW5nOiBSZWFkb25seVNldDxzdHJpbmc+O1xuICByZWxvYWQoKTogUHJvbWlzZTx2b2lkPjtcbiAgbWFrZVRpY2tldChyOiBSZXBvcnQpOiBQcm9taXNlPHZvaWQ+O1xuICBkaXNtaXNzKHI6IFJlcG9ydCk6IFByb21pc2U8dm9pZD47XG4gIG1vdmVCYWNrKHI6IFJlcG9ydCk6IFByb21pc2U8dm9pZD47XG4gIG9wZW5UaWNrZXQoaWQ6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj47XG4gIG9wZW5TZXNzaW9uKGlkOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xufVxuXG5leHBvcnQgY2xhc3MgRmVlZGJhY2tWaWV3IGV4dGVuZHMgSXRlbVZpZXcge1xuICBwcml2YXRlIHRhYjogU3RhdGUgPSAnbmV3JztcbiAgcHJpdmF0ZSByZXBvcnQgPSAnJztcbiAgcHJpdmF0ZSBtZDogUmV0dXJuVHlwZTx0eXBlb2YgdWkubWFzdGVyRGV0YWlsPiB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHJlbmRlcmVkOiBDb21wb25lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBkcmF3biA9ICcnO1xuICAvKiogV2hhdCB0aGUgcmVwb3J0J3MgYm9keSB3YXMgZHJhd24gZnJvbTogYSByZWRyYXcgdGhhdCBsZWF2ZXMgaXQgYWxvbmUga2VlcHMgaXRzIHBsYWNlLiAqL1xuICBwcml2YXRlIHNob3duQm9keSA9ICcnO1xuXG4gIGNvbnN0cnVjdG9yKGxlYWY6IFdvcmtzcGFjZUxlYWYsIHByaXZhdGUgaG9zdDogRmVlZGJhY2tIb3N0KSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBWSUVXX1RZUEU7XG4gIH1cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ0ZlZWRiYWNrJztcbiAgfVxuICBnZXRJY29uKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuICdtZXNzYWdlLXNxdWFyZS13YXJuaW5nJztcbiAgfVxuXG4gIGdldFN0YXRlKCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgICByZXR1cm4geyB0YWI6IHRoaXMudGFiLCByZXBvcnQ6IHRoaXMucmVwb3J0IH07XG4gIH1cblxuICBhc3luYyBzZXRTdGF0ZShzdGF0ZTogYW55LCByZXN1bHQ6IFZpZXdTdGF0ZVJlc3VsdCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMudGFiID0gU1RBVEVTLmluY2x1ZGVzKHN0YXRlPy50YWIpID8gc3RhdGUudGFiIDogJ25ldyc7XG4gICAgdGhpcy5yZXBvcnQgPSB0eXBlb2Ygc3RhdGU/LnJlcG9ydCA9PT0gJ3N0cmluZycgPyBzdGF0ZS5yZXBvcnQgOiAnJztcbiAgICB0aGlzLmRyYXcoKTtcbiAgICByZXN1bHQuaGlzdG9yeSA9IHRydWU7XG4gICAgYXdhaXQgc3VwZXIuc2V0U3RhdGUoc3RhdGUsIHJlc3VsdCk7XG4gIH1cblxuICBhc3luYyBvbk9wZW4oKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5jb250ZW50RWwuYWRkQ2xhc3MoJ2ZlZWRiYWNrLWluYm94LXZpZXcnKTtcbiAgICB0aGlzLm1kID0gdWkubWFzdGVyRGV0YWlsKHRoaXMuY29udGVudEVsLCB7IG1hc3RlcldpZHRoOiAzNDAsIG9uQmFjazogKCkgPT4ge30gfSk7XG4gICAgLy8gVGhlIHRhYidzIG93biBCYWNrIHJldHVybnMgdG8gdGhlIGxpc3QuXG4gICAgdGhpcy5tZC5iYWNrLmVsLnJlbW92ZSgpO1xuICAgIHRoaXMuZHJhdygpO1xuICAgIGF3YWl0IHRoaXMuaG9zdC5yZWxvYWQoKTtcbiAgfVxuXG4gIGFzeW5jIG9uQ2xvc2UoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5tZD8uc3RvcCgpO1xuICAgIHRoaXMubWQgPSBudWxsO1xuICAgIHRoaXMuZHJhd24gPSAnJztcbiAgICB0aGlzLnNob3duQm9keSA9ICcnO1xuICAgIGlmICh0aGlzLnJlbmRlcmVkKSB0aGlzLnJlbW92ZUNoaWxkKHRoaXMucmVuZGVyZWQpO1xuICAgIHRoaXMucmVuZGVyZWQgPSBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSBnbyh0YWI6IFN0YXRlLCByZXBvcnQgPSAnJyk6IHZvaWQge1xuICAgIGlmICh0YWIgPT09IHRoaXMudGFiICYmIHJlcG9ydCA9PT0gdGhpcy5yZXBvcnQpIHJldHVybjtcbiAgICB2b2lkIHRoaXMubGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1RZUEUsIHN0YXRlOiB7IHRhYiwgcmVwb3J0IH0gfSk7XG4gIH1cblxuICAvKiogUmVkcmF3cyB0aGUgbGlzdCBhbmQgdGhlIG9wZW4gcmVwb3J0LCBrZWVwaW5nIGVhY2ggcGFuZSdzIHNjcm9sbC4gKi9cbiAgZHJhdygpOiB2b2lkIHtcbiAgICBjb25zdCBtZCA9IHRoaXMubWQ7XG4gICAgaWYgKCFtZCkgcmV0dXJuO1xuICAgIGNvbnN0IG9wZW4gPSB0aGlzLmhvc3QucmVwb3J0cy5maW5kKChyKSA9PiByLmlkID09PSB0aGlzLnJlcG9ydCk7XG4gICAgY29uc3Qgc2FtZSA9IHRoaXMuZHJhd24gPT09IGAke3RoaXMudGFifS8ke3RoaXMucmVwb3J0fWA7XG4gICAgY29uc3QgdG9wcyA9IFttZC5tYXN0ZXIuc2Nyb2xsVG9wLCBtZC5kZXRhaWwuc2Nyb2xsVG9wXTtcbiAgICBjb25zdCBsaXN0VGFiID0gdGhpcy5kcmF3bi5zcGxpdCgnLycpWzBdO1xuICAgIHRoaXMuZHJhd24gPSBgJHt0aGlzLnRhYn0vJHt0aGlzLnJlcG9ydH1gO1xuICAgIHRoaXMuZHJhd0xpc3QobWQubWFzdGVySGVhZGVyLCBtZC5tYXN0ZXIpO1xuICAgIHRoaXMuZHJhd1JlcG9ydChtZC5kZXRhaWxIZWFkZXIsIG1kLmRldGFpbCwgb3Blbik7XG4gICAgbWQuc2V0T3BlbighIXRoaXMucmVwb3J0KTtcbiAgICBpZiAobGlzdFRhYiA9PT0gdGhpcy50YWIpIG1kLm1hc3Rlci5zY3JvbGxUb3AgPSB0b3BzWzBdITtcbiAgICBtZC5kZXRhaWwuc2Nyb2xsVG9wID0gc2FtZSA/IHRvcHNbMV0hIDogMDtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0xpc3QoaGVhZGVyOiBIVE1MRWxlbWVudCwgbGlzdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBoZWFkZXIuZW1wdHkoKTtcbiAgICBsaXN0LmVtcHR5KCk7XG4gICAgY29uc3Qgc3RhdGUgPSAocjogUmVwb3J0KSA9PiBzaG93blN0YXRlKHIsIHRoaXMuaG9zdC5tYXRjaGVzLmdldChyLmlkKSk7XG4gICAgY29uc3QgZnJlc2ggPSB0aGlzLmhvc3QucmVwb3J0cy5maWx0ZXIoKHIpID0+IHN0YXRlKHIpID09PSAnbmV3JykubGVuZ3RoO1xuICAgIHVpLnNlZ21lbnRlZDxTdGF0ZT4oaGVhZGVyLCB7XG4gICAgICBhcmlhTGFiZWw6ICdTaG93JyxcbiAgICAgIHZhbHVlOiB0aGlzLnRhYixcbiAgICAgIG9wdGlvbnM6IFt7IHZhbHVlOiAnbmV3JywgdGV4dDogZnJlc2ggPyBgTmV3ICR7ZnJlc2h9YCA6ICdOZXcnIH0sIHsgdmFsdWU6ICd0aWNrZXRlZCcsIHRleHQ6ICdUaWNrZXRlZCcgfSwgeyB2YWx1ZTogJ2Rpc21pc3NlZCcsIHRleHQ6ICdEaXNtaXNzZWQnIH1dLFxuICAgICAgb25DaGFuZ2U6ICh0YWIpID0+IHRoaXMuZ28odGFiKSxcbiAgICB9KTtcbiAgICBpZiAoIXRoaXMuaG9zdC5sb2FkZWQpIHJldHVybiB2b2lkIHVpLmxvYWRpbmdTdGF0ZShsaXN0KTtcbiAgICBpZiAodGhpcy5ob3N0LmVycm9yKSByZXR1cm4gdm9pZCB1aS5lcnJvclN0YXRlKGxpc3QsIHRoaXMuaG9zdC5lcnJvciwgKCkgPT4gdm9pZCB0aGlzLmhvc3QucmVsb2FkKCkpO1xuICAgIGNvbnN0IHJlcG9ydHMgPSB0aGlzLmhvc3QucmVwb3J0cy5maWx0ZXIoKHIpID0+IHN0YXRlKHIpID09PSB0aGlzLnRhYik7XG4gICAgaWYgKCFyZXBvcnRzLmxlbmd0aCkgcmV0dXJuIHZvaWQgdWkuZW1wdHlTdGF0ZShsaXN0LCBFTVBUWVt0aGlzLnRhYl0pO1xuICAgIGNvbnN0IHJvd3MgPSBsaXN0LmNyZWF0ZURpdih7IGNsczogJ2ZlZWRiYWNrLWluYm94LXJvd3MnIH0pO1xuICAgIGZvciAoY29uc3QgciBvZiByZXBvcnRzKSB0aGlzLmRyYXdSb3cocm93cywgcik7XG4gIH1cblxuICAvKiogV2hhdCB0aGUgbGlzdHMgc2hvdyBvZiBhIHJlcG9ydDogaXRzIGxpc3QsIGFuZCB0aGUgdGlja2V0IGl0IGlzIHVuZGVyLiAqL1xuICBwcml2YXRlIHZpZXcocjogUmVwb3J0KTogeyBzdGF0ZTogU3RhdGU7IG1hdGNoOiBNYXRjaCB8IHVuZGVmaW5lZDsgdGlja2V0OiBzdHJpbmc7IHRleHQ6IHN0cmluZyB9IHtcbiAgICBjb25zdCBtYXRjaCA9IHRoaXMuaG9zdC5tYXRjaGVzLmdldChyLmlkKTtcbiAgICBjb25zdCBzdGF0ZSA9IHNob3duU3RhdGUociwgbWF0Y2gpO1xuICAgIGNvbnN0IHRpY2tldCA9IHN0YXRlID09PSAndGlja2V0ZWQnID8gbWF0Y2g/LnRpY2tldCB8fCByLnRpY2tldCA6ICcnO1xuICAgIGNvbnN0IGhpbnQgPSBzdGF0ZSA9PT0gJ25ldycgJiYgbWF0Y2ggPyBgIFx1MDBCNyBpbiB0aGUgbG9nIG9mICR7bWF0Y2gudGlja2V0fWAgOiAnJztcbiAgICBjb25zdCB0ZXh0ID0gdGhpcy5ob3N0LmZpbGluZy5oYXMoci5pZCkgPyAnRmlsaW5nIGEgdGlja2V0XHUyMDI2JyA6IGRldGFpbHMociwgdGhpcy5ob3N0Lm5hbWVzLCB0aWNrZXQpICsgaGludDtcbiAgICByZXR1cm4geyBzdGF0ZSwgbWF0Y2gsIHRpY2tldCwgdGV4dCB9O1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Um93KHBhcmVudDogSFRNTEVsZW1lbnQsIHI6IFJlcG9ydCk6IHZvaWQge1xuICAgIGNvbnN0IGZpbGluZyA9IHRoaXMuaG9zdC5maWxpbmcuaGFzKHIuaWQpO1xuICAgIGNvbnN0IHsgc3RhdGUsIG1hdGNoLCB0ZXh0IH0gPSB0aGlzLnZpZXcocik7XG4gICAgY29uc3Qgcm93ID0gdWkubGlzdFJvdyhwYXJlbnQsIHtcbiAgICAgIHRpdGxlOiByLnRpdGxlLFxuICAgICAgLi4uaWNvbihyLCBmaWxpbmcpLFxuICAgICAgLi4uKHN0YXRlID09PSAndGlja2V0ZWQnICYmIG1hdGNoID8geyBzdGF0dXM6IHsgdGV4dDogbWF0Y2gubGFuZSwgdG9uZTogbWF0Y2gudG9uZSB9IH0gOiB7fSksXG4gICAgICBtZXRhOiBhZ2Uoci5jcmVhdGVkLCBEYXRlLm5vdygpKSxcbiAgICAgIHN1Yjogci5wcm9ibGVtICYmICFmaWxpbmcgPyAnVW5yZWFkYWJsZSByZXBvcnQnIDogdGV4dCxcbiAgICAgIGFjdGl2ZTogci5pZCA9PT0gdGhpcy5yZXBvcnQsXG4gICAgICBhY3Rpb25zOiBzdGF0ZSA9PT0gJ25ldycgJiYgIWZpbGluZyAmJiAhci5wcm9ibGVtXG4gICAgICAgID8gW1xuICAgICAgICAgICAgeyBpY29uOiAndGlja2V0LXBsdXMnLCBsYWJlbDogJ01ha2UgYSB0aWNrZXQnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHRoaXMuaG9zdC5tYWtlVGlja2V0KHIpIH0sXG4gICAgICAgICAgICB7IGljb246ICd4JywgbGFiZWw6ICdEaXNtaXNzJywgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLmhvc3QuZGlzbWlzcyhyKSB9LFxuICAgICAgICAgIF1cbiAgICAgICAgOiBbXSxcbiAgICAgIG9uQ2xpY2s6ICgpID0+IHRoaXMuZ28odGhpcy50YWIsIHIuaWQpLFxuICAgIH0pO1xuICAgIHJvdy50aXRsZSA9IHIudGl0bGU7XG4gIH1cblxuICBwcml2YXRlIGRyYXdSZXBvcnQoaGVhZGVyOiBIVE1MRWxlbWVudCwgYm9keTogSFRNTEVsZW1lbnQsIHI6IFJlcG9ydCB8IHVuZGVmaW5lZCk6IHZvaWQge1xuICAgIGhlYWRlci5lbXB0eSgpO1xuICAgIGlmICghcikge1xuICAgICAgdGhpcy5kcmF3Qm9keShib2R5LCB0aGlzLnJlcG9ydCA/ICdnb25lJyA6ICdub25lJywgKCkgPT4ge1xuICAgICAgICBpZiAodGhpcy5ob3N0LmxvYWRlZCkgdWkuZW1wdHlTdGF0ZShib2R5LCB0aGlzLnJlcG9ydCA/ICdUaGlzIHJlcG9ydCBpcyBubyBsb25nZXIgdGhlcmUuJyA6ICdDaG9vc2UgYSByZXBvcnQgdG8gcmVhZCBpdC4nKTtcbiAgICAgIH0pO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBmaWxpbmcgPSB0aGlzLmhvc3QuZmlsaW5nLmhhcyhyLmlkKTtcbiAgICBjb25zdCB7IHN0YXRlLCB0aWNrZXQsIHRleHQgfSA9IHRoaXMudmlldyhyKTtcbiAgICBoZWFkZXIuY3JlYXRlU3Bhbih7IGNsczogJ2ZlZWRiYWNrLWluYm94LW1ldGEnLCB0ZXh0LCBhdHRyOiB7IHRpdGxlOiB0ZXh0IH0gfSk7XG4gICAgY29uc3QgYWN0aW9uID0gKGdseXBoOiBzdHJpbmcsIGxhYmVsOiBzdHJpbmcsIG9uQ2xpY2s6ICgpID0+IHZvaWQpID0+IHVpLmJ1dHRvbihoZWFkZXIsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiBnbHlwaCwgbGFiZWwsIG9uQ2xpY2sgfSk7XG4gICAgaWYgKHIuc2Vzc2lvbikgYWN0aW9uKCdtZXNzYWdlLXNxdWFyZScsICdPcGVuIHRoZSBzZXNzaW9uIHRoYXQgcmVwb3J0ZWQgaXQnLCAoKSA9PiB2b2lkIHRoaXMuaG9zdC5vcGVuU2Vzc2lvbihyLnNlc3Npb24pKTtcbiAgICBpZiAoc3RhdGUgPT09ICd0aWNrZXRlZCcgJiYgIXIucHJvYmxlbSkgYWN0aW9uKCd1bmRvLTInLCAnTW92ZSBiYWNrIHRvIE5ldycsICgpID0+IHZvaWQgdGhpcy5ob3N0Lm1vdmVCYWNrKHIpKTtcbiAgICBpZiAodGlja2V0KSBhY3Rpb24oJ2Fycm93LXVwLXJpZ2h0JywgYE9wZW4gJHt0aWNrZXR9YCwgKCkgPT4gdm9pZCB0aGlzLm9wZW5UaWNrZXQodGlja2V0KSk7XG4gICAgaWYgKHN0YXRlID09PSAnbmV3JyAmJiAhZmlsaW5nICYmICFyLnByb2JsZW0pIHtcbiAgICAgIGFjdGlvbigneCcsICdEaXNtaXNzJywgKCkgPT4gdm9pZCB0aGlzLmhvc3QuZGlzbWlzcyhyKSk7XG4gICAgICBhY3Rpb24oJ3RpY2tldC1wbHVzJywgJ01ha2UgYSB0aWNrZXQnLCAoKSA9PiB2b2lkIHRoaXMuaG9zdC5tYWtlVGlja2V0KHIpKTtcbiAgICB9XG4gICAgdGhpcy5kcmF3Qm9keShib2R5LCBKU09OLnN0cmluZ2lmeShbci5wYXRoLCByLmJvZHksIHIucHJvYmxlbV0pLCAoKSA9PiB7XG4gICAgICBjb25zdCBjb250ZW50ID0gYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdmZWVkYmFjay1pbmJveC1yZXBvcnQgbWFya2Rvd24tcmVuZGVyZWQnIH0pO1xuICAgICAgaWYgKHIucHJvYmxlbSkgdWkuY2FsbG91dChjb250ZW50LCB7IHRvbmU6ICd3YXJuaW5nJywgdGV4dDogci5wcm9ibGVtIH0pO1xuICAgICAgdGhpcy5yZW5kZXJlZCA9IHRoaXMuYWRkQ2hpbGQobmV3IENvbXBvbmVudCgpKTtcbiAgICAgIHZvaWQgTWFya2Rvd25SZW5kZXJlci5yZW5kZXIodGhpcy5hcHAsIHIuYm9keSwgY29udGVudC5jcmVhdGVEaXYoKSwgci5wYXRoLCB0aGlzLnJlbmRlcmVkKTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0JvZHkoYm9keTogSFRNTEVsZW1lbnQsIGtleTogc3RyaW5nLCByZW5kZXI6ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgICAvLyBBbiBlbXB0eSBzdGF0ZSBkcmF3biB3aGlsZSB0aGUgcmVwb3J0cyB3ZXJlIHN0aWxsIGJlaW5nIHJlYWQgaXMgbm90IG9uZSB0byBrZWVwLlxuICAgIGNvbnN0IGZ1bGwgPSBgJHt0aGlzLmhvc3QubG9hZGVkfVxcbiR7a2V5fWA7XG4gICAgaWYgKGZ1bGwgPT09IHRoaXMuc2hvd25Cb2R5KSByZXR1cm47XG4gICAgdGhpcy5zaG93bkJvZHkgPSBmdWxsO1xuICAgIGJvZHkuZW1wdHkoKTtcbiAgICBpZiAodGhpcy5yZW5kZXJlZCkgdGhpcy5yZW1vdmVDaGlsZCh0aGlzLnJlbmRlcmVkKTtcbiAgICB0aGlzLnJlbmRlcmVkID0gbnVsbDtcbiAgICByZW5kZXIoKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgb3BlblRpY2tldChpZDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCEoYXdhaXQgdGhpcy5ob3N0Lm9wZW5UaWNrZXQoaWQpKSkgdWkubm90aWNlKGBDb3VsZCBub3QgZmluZCAke2lkfSBpbiB0aGUgd29yayBxdWV1ZS5gLCB7IGtpbmQ6ICdlcnJvcicgfSk7XG4gIH1cbn1cblxuLyoqIFNldmVyaXR5IGlzIHRoZSBidWcncyBjb2xvdXI7IGEgcmVxdWVzdCBpcyBhIGJ1bGIuICovXG5mdW5jdGlvbiBpY29uKHI6IFJlcG9ydCwgZmlsaW5nOiBib29sZWFuKTogeyBpY29uOiBzdHJpbmc7IGljb25Ub25lPzogJ2FjY2VudCcgfCAnZGFuZ2VyJyB8ICd3YXJuaW5nJzsgc3Bpbj86IGJvb2xlYW4gfSB7XG4gIGlmIChmaWxpbmcpIHJldHVybiB7IGljb246ICdsb2FkZXItY2lyY2xlJywgc3BpbjogdHJ1ZSB9O1xuICBpZiAoci5wcm9ibGVtKSByZXR1cm4geyBpY29uOiAnZmlsZS13YXJuaW5nJywgaWNvblRvbmU6ICd3YXJuaW5nJyB9O1xuICBpZiAoci5raW5kID09PSAnZmVhdHVyZScpIHJldHVybiB7IGljb246ICdsaWdodGJ1bGInLCBpY29uVG9uZTogJ2FjY2VudCcgfTtcbiAgaWYgKHIua2luZCAhPT0gJ2J1ZycpIHJldHVybiB7IGljb246ICdmaWxlLXRleHQnIH07XG4gIHJldHVybiB7IGljb246ICdidWcnLCBpY29uVG9uZTogci5zZXZlcml0eSA9PT0gJ2hpZ2gnID8gJ2RhbmdlcicgOiByLnNldmVyaXR5ID09PSAnbWVkaXVtJyA/ICd3YXJuaW5nJyA6IHVuZGVmaW5lZCB9O1xufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQ0EscUJBQXNDO0FBQ3RDLHFCQUF3QjtBQUN4QixJQUFBQSxvQkFBcUI7QUFDckIsSUFBQUMsbUJBQTJDO0FBQzNDLElBQUFDLG1CQUFtQjs7O0FDcUJaLFNBQVMsS0FBSyxHQUEyRTtBQUM5RixVQUFRLEVBQUUsUUFBUTtBQUFBLElBQ2hCLEtBQUs7QUFBVyxhQUFPLEVBQUUsTUFBTSxXQUFXLE1BQU0sVUFBVTtBQUFBLElBQzFELEtBQUs7QUFBQSxJQUFTLEtBQUs7QUFBQSxJQUFhLEtBQUs7QUFBYSxhQUFPLEVBQUUsTUFBTSxXQUFXLE1BQU0sVUFBVTtBQUFBLElBQzVGLEtBQUs7QUFBQSxJQUFTLEtBQUs7QUFBVyxhQUFPLEVBQUUsTUFBTSxXQUFXLE1BQU0sU0FBUztBQUFBLElBQ3ZFLEtBQUs7QUFBVSxhQUFPLEVBQUUsV0FBVyxFQUFFLE1BQU0sV0FBVyxNQUFNLFNBQVMsSUFBSSxFQUFFLE1BQU0sYUFBYSxNQUFNLFVBQVU7QUFBQSxJQUM5RyxLQUFLO0FBQVEsYUFBTyxFQUFFLE1BQU0sUUFBUSxNQUFNLFVBQVU7QUFBQSxJQUNwRCxLQUFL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O0FBQ2xCLFdBQUssT0FBTztBQUFBLElBQ2Q7QUFBQSxFQUNGO0FBQUEsRUFFQSxNQUFNLFFBQVEsR0FBMEI7QUFDdEMsUUFBSSxLQUFLLE9BQU8sSUFBSSxFQUFFLEVBQUUsS0FBSyxFQUFFLFFBQVM7QUFDeEMsUUFBSTtBQUNGLFlBQU0sS0FBSyxNQUFNLEtBQUssR0FBRyxFQUFFLFFBQVEsWUFBWSxDQUFDO0FBQUEsSUFDbEQsU0FBUyxHQUFHO0FBQ1YsMEJBQUcsT0FBTyxpQ0FBaUMsUUFBUSxDQUFDLENBQUMsSUFBSSxFQUFFLE1BQU0sUUFBUSxDQUFDO0FBQUEsSUFDNUU7QUFDQSxVQUFNLEtBQUssT0FBTztBQUFBLEVBQ3BCO0FBQUE7QUFBQSxFQUdBLE1BQU0sU0FBUyxHQUEwQjtBQUN2QyxRQUFJLEtBQUssT0FBTyxJQUFJLEVBQUUsRUFBRSxLQUFLLEVBQUUsUUFBUztBQUN4QyxRQUFJO0FBQ0YsWUFBTSxLQUFLLE1BQU0sS0FBSyxHQUFHLEVBQUUsVUFBVSxhQUFhLEVBQUUsUUFBUSxPQUFPLFVBQVUsTUFBTSxJQUFJLEVBQUUsVUFBVSxNQUFNLENBQUM7QUFBQSxJQUM1RyxTQUFTLEdBQUc7QUFDViwwQkFBRyxPQUFPLG1DQUFtQyxRQUFRLENBQUMsQ0FBQyxJQUFJLEVBQUUsTUFBTSxRQUFRLENBQUM7QUFBQSxJQUM5RTtBQUNBLFVBQU0sS0FBSyxPQUFPO0FBQUEsRUFDcEI7QUFBQTtBQUFBLEVBR0EsTUFBTSxXQUFXLElBQThCO0FBQzdDLFVBQU0sUUFBUSxLQUFLLE9BQU8saUJBQWlCO0FBQzNDLFFBQUksT0FBTyxPQUFPLGVBQWUsV0FBWSxRQUFPO0FBQ3BELFdBQU8sQ0FBQyxDQUFFLE1BQU0sTUFBTSxXQUFXLEVBQUU7QUFBQSxFQUNyQztBQUFBLEVBRUEsTUFBTSxZQUFZLElBQTJCO0FBQzNDLFVBQU0sV0FBVyxLQUFLLE9BQU8sZUFBZTtBQUM1QyxVQUFNLFNBQVMsT0FBTyxVQUFVLGtCQUFrQixjQUFlLE1BQU0sU0FBUyxjQUFjLEVBQUUsRUFBRSxNQUFNLE1BQU0sSUFBSTtBQUNsSCxRQUFJLENBQUMsT0FBUSxxQkFBRyxPQUFPLHNEQUFzRCxFQUFFLE1BQU0sUUFBUSxDQUFDO0FBQUEsRUFDaEc7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X25vZGVfcGF0aCIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIiwgInRpY2tldHMiLCAibmFtZXMiLCAibmFtZXMiXQp9Cg==
