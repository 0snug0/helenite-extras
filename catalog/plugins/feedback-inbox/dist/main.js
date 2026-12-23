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
var vaultName = (id, names) => names.get(id) ?? id.replace(/-[0-9a-f]{6}$/, "");
function details(r, names) {
  const kind = r.kind === "bug" ? "Bug" : r.kind === "feature" ? "Request" : "Report";
  return [kind, r.severity, r.vault && vaultName(r.vault, names), r.ticket].filter(Boolean).join(" \xB7 ");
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
    let names;
    try {
      names = await (0, import_promises.readdir)(this.dir);
    } catch (e) {
      if (missing(e)) return [];
      throw e;
    }
    const read = names.filter((n) => n.endsWith(".md") && !n.startsWith(".")).map(async (name) => {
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
    const fresh = this.host.reports.filter((r) => r.state === "new").length;
    import_helenite.ui.segmented(header, {
      ariaLabel: "Show",
      value: this.tab,
      options: [{ value: "new", text: fresh ? `New ${fresh}` : "New" }, { value: "ticketed", text: "Ticketed" }, { value: "dismissed", text: "Dismissed" }],
      onChange: (tab) => this.go(tab)
    });
    if (!this.host.loaded) return void import_helenite.ui.loadingState(list);
    if (this.host.error) return void import_helenite.ui.errorState(list, this.host.error, () => void this.host.reload());
    const reports = this.host.reports.filter((r) => r.state === this.tab);
    if (!reports.length) return void import_helenite.ui.emptyState(list, EMPTY[this.tab]);
    const rows = list.createDiv({ cls: "feedback-inbox-rows" });
    for (const r of reports) this.drawRow(rows, r);
  }
  drawRow(parent, r) {
    const filing = this.host.filing.has(r.id);
    const row = import_helenite.ui.listRow(parent, {
      title: r.title,
      ...icon(r, filing),
      meta: age(r.created, Date.now()),
      sub: filing ? "Filing a ticket\u2026" : r.problem ? "Unreadable report" : details(r, this.host.names),
      active: r.id === this.report,
      actions: r.state === "new" && !filing && !r.problem ? [
        { icon: "ticket-plus", label: "Make a ticket", onClick: () => void this.host.makeTicket(r) },
        { icon: "x", label: "Dismiss", onClick: () => void this.host.dismiss(r) }
      ] : [],
      onClick: () => void this.openRow(r)
    });
    row.title = r.title;
  }
  /** A ticketed row opens its ticket; the report itself when the ticket cannot be shown. */
  async openRow(r) {
    if (r.state === "ticketed" && r.ticket && await this.host.openTicket(r.ticket)) return;
    this.go(this.tab, r.id);
  }
  drawReport(header, body, r) {
    header.empty();
    body.empty();
    if (this.rendered) this.removeChild(this.rendered);
    this.rendered = null;
    if (!r) {
      if (this.host.loaded) import_helenite.ui.emptyState(body, this.report ? "This report is no longer there." : "Choose a report to read it.");
      return;
    }
    const filing = this.host.filing.has(r.id);
    const text = filing ? "Filing a ticket\u2026" : details(r, this.host.names);
    header.createSpan({ cls: "feedback-inbox-meta", text, attr: { title: text } });
    const action = (glyph, label, onClick) => import_helenite.ui.button(header, { variant: "icon", icon: glyph, label, onClick });
    if (r.session) action("message-square", "Open the session that reported it", () => void this.host.openSession(r.session));
    if (r.state === "ticketed" && r.ticket) action("arrow-up-right", `Open ${r.ticket}`, () => void this.openTicket(r.ticket));
    if (r.state === "new" && !filing && !r.problem) {
      action("x", "Dismiss", () => void this.host.dismiss(r));
      action("ticket-plus", "Make a ticket", () => void this.host.makeTicket(r));
    }
    const content = body.createDiv({ cls: "feedback-inbox-report markdown-rendered" });
    if (r.problem) import_helenite.ui.callout(content, { tone: "warning", text: r.problem });
    this.rendered = this.addChild(new import_obsidian.Component());
    void import_obsidian.MarkdownRenderer.render(this.app, r.body, content.createDiv(), r.path, this.rendered);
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
  loaded = false;
  error = "";
  /** Reports whose ticket is being written, so a second click files nothing. */
  filing = /* @__PURE__ */ new Set();
  store;
  badge = null;
  watcher = null;
  pending = 0;
  reads = 0;
  async onload() {
    const root = this.app.vault.userRoot || (0, import_node_path2.join)((0, import_node_os.homedir)(), ".helenite");
    this.store = new ReportStore((0, import_node_path2.join)(root, "feedback"));
    this.registerView(VIEW_TYPE, (leaf) => new FeedbackView(leaf, this));
    const ribbon = this.addRibbonIcon("message-square-warning", "Feedback inbox", () => void this.openView());
    this.badge = import_helenite2.ui.countBadge(ribbon, 0, { overlay: true, max: 99, label: "new reports" });
    this.addCommand({ id: "open", name: "Open feedback inbox", callback: () => void this.openView() });
    this.registerInterval(window.setInterval(() => void this.reload(), 3e4));
    this.register(() => (window.clearTimeout(this.pending), this.watcher?.close()));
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
    this.badge?.set(reports.filter((r) => r.state === "new").length);
    if (first || before !== this.signature()) this.redraw();
  }
  signature() {
    return JSON.stringify([this.error, this.reports, [...this.names]]);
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL3JlcG9ydC50cyIsICIuLi9zcmMvc3RvcmUudHMiLCAiLi4vc3JjL3RpY2tldC50cyIsICIuLi9zcmMvdmlldy50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gRmVlZGJhY2sgaW5ib3g6IHRoZSByZXBvcnRzIGFnZW50cyBmaWxlIGluIHlvdXIgSGVsZW5pdGUgZm9sZGVyLCBhbmQgb25lIGNsaWNrIHRvIG1ha2UgYSB0aWNrZXQgb2Ygb25lLlxuaW1wb3J0IHsgd2F0Y2gsIHR5cGUgRlNXYXRjaGVyIH0gZnJvbSAnbm9kZTpmcyc7XG5pbXBvcnQgeyBob21lZGlyIH0gZnJvbSAnbm9kZTpvcyc7XG5pbXBvcnQgeyBqb2luIH0gZnJvbSAnbm9kZTpwYXRoJztcbmltcG9ydCB7IFBsdWdpbiwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyB2YXVsdE5hbWUsIHR5cGUgUmVwb3J0IH0gZnJvbSAnLi9yZXBvcnQnO1xuaW1wb3J0IHsgUmVwb3J0U3RvcmUgfSBmcm9tICcuL3N0b3JlJztcbmltcG9ydCB7IGZpbGVUaWNrZXQsIHRpY2tldFByb21wdCB9IGZyb20gJy4vdGlja2V0JztcbmltcG9ydCB7IEZlZWRiYWNrVmlldywgVklFV19UWVBFLCB0eXBlIEZlZWRiYWNrSG9zdCB9IGZyb20gJy4vdmlldyc7XG5cbmNvbnN0IG1lc3NhZ2UgPSAoZTogdW5rbm93bikgPT4gKGUgaW5zdGFuY2VvZiBFcnJvciA/IGUubWVzc2FnZSA6IFN0cmluZyhlKSk7XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIEZlZWRiYWNrSW5ib3hQbHVnaW4gZXh0ZW5kcyBQbHVnaW4gaW1wbGVtZW50cyBGZWVkYmFja0hvc3Qge1xuICByZXBvcnRzOiBSZXBvcnRbXSA9IFtdO1xuICBuYW1lcyA9IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCk7XG4gIGxvYWRlZCA9IGZhbHNlO1xuICBlcnJvciA9ICcnO1xuICAvKiogUmVwb3J0cyB3aG9zZSB0aWNrZXQgaXMgYmVpbmcgd3JpdHRlbiwgc28gYSBzZWNvbmQgY2xpY2sgZmlsZXMgbm90aGluZy4gKi9cbiAgcmVhZG9ubHkgZmlsaW5nID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIHByaXZhdGUgc3RvcmUhOiBSZXBvcnRTdG9yZTtcbiAgcHJpdmF0ZSBiYWRnZTogeyBzZXQobjogbnVtYmVyKTogdm9pZCB9IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgd2F0Y2hlcjogRlNXYXRjaGVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcGVuZGluZyA9IDA7XG4gIHByaXZhdGUgcmVhZHMgPSAwO1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCByb290ID0gKHRoaXMuYXBwLnZhdWx0IGFzIHVua25vd24gYXMgeyB1c2VyUm9vdD86IHN0cmluZyB9KS51c2VyUm9vdCB8fCBqb2luKGhvbWVkaXIoKSwgJy5oZWxlbml0ZScpO1xuICAgIHRoaXMuc3RvcmUgPSBuZXcgUmVwb3J0U3RvcmUoam9pbihyb290LCAnZmVlZGJhY2snKSk7XG4gICAgdGhpcy5yZWdpc3RlclZpZXcoVklFV19UWVBFLCAobGVhZjogV29ya3NwYWNlTGVhZikgPT4gbmV3IEZlZWRiYWNrVmlldyhsZWFmLCB0aGlzKSk7XG4gICAgY29uc3QgcmliYm9uID0gdGhpcy5hZGRSaWJib25JY29uKCdtZXNzYWdlLXNxdWFyZS13YXJuaW5nJywgJ0ZlZWRiYWNrIGluYm94JywgKCkgPT4gdm9pZCB0aGlzLm9wZW5WaWV3KCkpO1xuICAgIHRoaXMuYmFkZ2UgPSB1aS5jb3VudEJhZGdlKHJpYmJvbiwgMCwgeyBvdmVybGF5OiB0cnVlLCBtYXg6IDk5LCBsYWJlbDogJ25ldyByZXBvcnRzJyB9KTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4nLCBuYW1lOiAnT3BlbiBmZWVkYmFjayBpbmJveCcsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMub3BlblZpZXcoKSB9KTtcbiAgICAvLyBBZ2VudHMgd3JpdGUgZnJvbSBvdXRzaWRlIHRoaXMgd2luZG93OiB0aGUgd2F0Y2ggY2F0Y2hlcyB0aGF0LCB0aGUgaW50ZXJ2YWwgYSBmb2xkZXIgbWFkZSBsYXRlci5cbiAgICB0aGlzLnJlZ2lzdGVySW50ZXJ2YWwod2luZG93LnNldEludGVydmFsKCgpID0+IHZvaWQgdGhpcy5yZWxvYWQoKSwgMzBfMDAwKSk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiAod2luZG93LmNsZWFyVGltZW91dCh0aGlzLnBlbmRpbmcpLCB0aGlzLndhdGNoZXI/LmNsb3NlKCkpKTtcbiAgICB0aGlzLmFwcC53b3Jrc3BhY2Uub25MYXlvdXRSZWFkeSgoKSA9PiB2b2lkIHRoaXMucmVsb2FkKCkpO1xuICB9XG5cbiAgcHJpdmF0ZSB3YXRjaEZvbGRlcigpOiB2b2lkIHtcbiAgICBpZiAodGhpcy53YXRjaGVyKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIHRoaXMud2F0Y2hlciA9IHdhdGNoKHRoaXMuc3RvcmUuZGlyLCAoKSA9PiB7XG4gICAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5wZW5kaW5nKTtcbiAgICAgICAgdGhpcy5wZW5kaW5nID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4gdm9pZCB0aGlzLnJlbG9hZCgpLCAyMDApO1xuICAgICAgfSk7XG4gICAgICB0aGlzLndhdGNoZXIub24oJ2Vycm9yJywgKCkgPT4gKHRoaXMud2F0Y2hlcj8uY2xvc2UoKSwgKHRoaXMud2F0Y2hlciA9IG51bGwpKSk7XG4gICAgfSBjYXRjaCB7IC8qIG5vIGZvbGRlciB5ZXQgKi8gfVxuICB9XG5cbiAgYXN5bmMgcmVsb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMud2F0Y2hGb2xkZXIoKTtcbiAgICBjb25zdCByZWFkID0gKyt0aGlzLnJlYWRzO1xuICAgIGNvbnN0IGJlZm9yZSA9IHRoaXMuc2lnbmF0dXJlKCk7XG4gICAgbGV0IHJlcG9ydHMgPSB0aGlzLnJlcG9ydHM7XG4gICAgbGV0IGVycm9yID0gJyc7XG4gICAgdHJ5IHtcbiAgICAgIHJlcG9ydHMgPSBhd2FpdCB0aGlzLnN0b3JlLmxpc3QoKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBlcnJvciA9IGBDb3VsZCBub3QgcmVhZCAke3RoaXMuc3RvcmUuZGlyfTogJHttZXNzYWdlKGUpfWA7XG4gICAgfVxuICAgIGNvbnN0IGFwaSA9ICh3aW5kb3cgYXMgdW5rbm93biBhcyB7IGhlbGVuaXRlPzogeyB2YXVsdHM/OiB7IGxpc3Q/KCk6IFByb21pc2U8eyBpZD86IHN0cmluZzsgbmFtZT86IHN0cmluZyB9W10+IH0gfSB9KS5oZWxlbml0ZT8udmF1bHRzO1xuICAgIGNvbnN0IHZhdWx0cyA9IGF3YWl0IFByb21pc2UucmVzb2x2ZShhcGk/Lmxpc3Q/LigpKS5jYXRjaCgoKSA9PiBudWxsKTtcbiAgICBpZiAocmVhZCAhPT0gdGhpcy5yZWFkcykgcmV0dXJuO1xuICAgIHRoaXMubmFtZXMgPSBuZXcgTWFwKCh2YXVsdHMgPz8gW10pLmZsYXRNYXAoKHYpID0+ICh2LmlkICYmIHYubmFtZSA/IFtbdi5pZCwgdi5uYW1lXSBhcyBbc3RyaW5nLCBzdHJpbmddXSA6IFtdKSkpO1xuICAgIHRoaXMucmVwb3J0cyA9IHJlcG9ydHM7XG4gICAgdGhpcy5lcnJvciA9IGVycm9yO1xuICAgIGNvbnN0IGZpcnN0ID0gIXRoaXMubG9hZGVkO1xuICAgIHRoaXMubG9hZGVkID0gdHJ1ZTtcbiAgICB0aGlzLmJhZGdlPy5zZXQocmVwb3J0cy5maWx0ZXIoKHIpID0+IHIuc3RhdGUgPT09ICduZXcnKS5sZW5ndGgpO1xuICAgIGlmIChmaXJzdCB8fCBiZWZvcmUgIT09IHRoaXMuc2lnbmF0dXJlKCkpIHRoaXMucmVkcmF3KCk7XG4gIH1cblxuICBwcml2YXRlIHNpZ25hdHVyZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBKU09OLnN0cmluZ2lmeShbdGhpcy5lcnJvciwgdGhpcy5yZXBvcnRzLCBbLi4udGhpcy5uYW1lc11dKTtcbiAgfVxuXG4gIHJlZHJhdygpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpKSBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgRmVlZGJhY2tWaWV3KSBsZWFmLnZpZXcuZHJhdygpO1xuICB9XG5cbiAgYXN5bmMgb3BlblZpZXcoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZXhpc3RpbmcgPSB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfVFlQRSlbMF07XG4gICAgY29uc3QgbGVhZiA9IGV4aXN0aW5nID8/IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWFmKCd0YWInKTtcbiAgICBpZiAoIWV4aXN0aW5nKSBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfVFlQRSwgYWN0aXZlOiB0cnVlIH0pO1xuICAgIHRoaXMuYXBwLndvcmtzcGFjZS5yZXZlYWxMZWFmKGxlYWYpO1xuICAgIGF3YWl0IHRoaXMucmVsb2FkKCk7XG4gIH1cblxuICBwcml2YXRlIHBsdWdpbihpZDogc3RyaW5nKTogYW55IHtcbiAgICByZXR1cm4gKHRoaXMuYXBwIGFzIGFueSkucGx1Z2lucz8uZ2V0UGx1Z2luPy4oaWQpO1xuICB9XG5cbiAgYXN5bmMgbWFrZVRpY2tldChyOiBSZXBvcnQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5maWxpbmcuaGFzKHIuaWQpIHx8IHIucHJvYmxlbSkgcmV0dXJuO1xuICAgIHRoaXMuZmlsaW5nLmFkZChyLmlkKTtcbiAgICB0aGlzLnJlZHJhdygpO1xuICAgIGxldCB0aWNrZXQgPSAnJztcbiAgICB0cnkge1xuICAgICAgdGlja2V0ID0gYXdhaXQgZmlsZVRpY2tldCh0aGlzLnBsdWdpbignY29yZS13b3JrLXF1ZXVlJyksIHRpY2tldFByb21wdChyLCByLnZhdWx0ICYmIHZhdWx0TmFtZShyLnZhdWx0LCB0aGlzLm5hbWVzKSkpO1xuICAgICAgYXdhaXQgdGhpcy5zdG9yZS5tYXJrKHIsIHsgc3RhdHVzOiAndGlja2V0ZWQnLCB0aWNrZXQgfSk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgLy8gV2l0aCBhIHRpY2tldCBmaWxlZCBhbmQgdGhlIG1hcmsgcmVmdXNlZCwgc2F5IHNvOiBhIHNlY29uZCBjbGljayB3b3VsZCBmaWxlIGl0IHR3aWNlLlxuICAgICAgdWkubm90aWNlKHRpY2tldCA/IGBGaWxlZCAke3RpY2tldH0sIGJ1dCB0aGUgcmVwb3J0IGNvdWxkIG5vdCBiZSBtYXJrZWQ6ICR7bWVzc2FnZShlKX1gIDogbWVzc2FnZShlKSwgeyBraW5kOiAnZXJyb3InIH0pO1xuICAgIH0gZmluYWxseSB7XG4gICAgICB0aGlzLmZpbGluZy5kZWxldGUoci5pZCk7XG4gICAgICBhd2FpdCB0aGlzLnJlbG9hZCgpO1xuICAgICAgdGhpcy5yZWRyYXcoKTtcbiAgICB9XG4gIH1cblxuICBhc3luYyBkaXNtaXNzKHI6IFJlcG9ydCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLmZpbGluZy5oYXMoci5pZCkgfHwgci5wcm9ibGVtKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IHRoaXMuc3RvcmUubWFyayhyLCB7IHN0YXR1czogJ2Rpc21pc3NlZCcgfSk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgdWkubm90aWNlKGBDb3VsZCBub3QgZGlzbWlzcyB0aGUgcmVwb3J0OiAke21lc3NhZ2UoZSl9YCwgeyBraW5kOiAnZXJyb3InIH0pO1xuICAgIH1cbiAgICBhd2FpdCB0aGlzLnJlbG9hZCgpO1xuICB9XG5cbiAgLyoqIEZhbHNlIHdoZW4gdGhlIHRpY2tldCBjYW5ub3QgYmUgc2hvd24gaGVyZSwgc28gdGhlIHJlcG9ydCBjYW4gYmUgc2hvd24gaW5zdGVhZC4gKi9cbiAgYXN5bmMgb3BlblRpY2tldChpZDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPiB7XG4gICAgY29uc3QgcXVldWUgPSB0aGlzLnBsdWdpbignY29yZS13b3JrLXF1ZXVlJyk7XG4gICAgaWYgKHR5cGVvZiBxdWV1ZT8ub3BlblRpY2tldCAhPT0gJ2Z1bmN0aW9uJykgcmV0dXJuIGZhbHNlO1xuICAgIHJldHVybiAhIShhd2FpdCBxdWV1ZS5vcGVuVGlja2V0KGlkKSk7XG4gIH1cblxuICBhc3luYyBvcGVuU2Vzc2lvbihpZDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgdGVybWluYWwgPSB0aGlzLnBsdWdpbignY29yZS10ZXJtaW5hbCcpO1xuICAgIGNvbnN0IG9wZW5lZCA9IHR5cGVvZiB0ZXJtaW5hbD8ucmVzdW1lU2Vzc2lvbiA9PT0gJ2Z1bmN0aW9uJyAmJiAoYXdhaXQgdGVybWluYWwucmVzdW1lU2Vzc2lvbihpZCkuY2F0Y2goKCkgPT4gbnVsbCkpO1xuICAgIGlmICghb3BlbmVkKSB1aS5ub3RpY2UoJ1RoYXQgc2Vzc2lvbiBjb3VsZCBub3QgYmUgb3BlbmVkIGZyb20gdGhpcyB3aW5kb3cuJywgeyBraW5kOiAnZXJyb3InIH0pO1xuICB9XG59XG4iLCAiLy8gT25lIGZlZWRiYWNrIHJlcG9ydDogYSBtYXJrZG93biBmaWxlIHdpdGggZnJvbnRtYXR0ZXIsIGFzIEhlbGVuaXRlJ3MgZmVlZGJhY2tfc3VibWl0IHdyaXRlcyBpdC4gUHVyZSwgbm8gZmlsZSBhY2Nlc3MuXG5leHBvcnQgdHlwZSBTdGF0ZSA9ICduZXcnIHwgJ3RpY2tldGVkJyB8ICdkaXNtaXNzZWQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFJlcG9ydCB7XG4gIC8qKiBUaGUgZmlsZSBuYW1lIHdpdGhvdXQgYC5tZGA6IHdoYXQgaGlzdG9yeSBhbmQgd3JpdGVzIG5hbWUgaXQgYnkuICovXG4gIGlkOiBzdHJpbmc7XG4gIHBhdGg6IHN0cmluZztcbiAga2luZDogJ2J1ZycgfCAnZmVhdHVyZScgfCAndW5rbm93bic7XG4gIHRpdGxlOiBzdHJpbmc7XG4gIHNldmVyaXR5OiAnJyB8ICdsb3cnIHwgJ21lZGl1bScgfCAnaGlnaCc7XG4gIHN0YXRlOiBTdGF0ZTtcbiAgLyoqIE1pbGxpc2Vjb25kcyBzaW5jZSB0aGUgZXBvY2g7IDAgd2hlbiBuZWl0aGVyIHRoZSBmcm9udG1hdHRlciBub3IgdGhlIGZpbGUgbmFtZSBzYXlzLiAqL1xuICBjcmVhdGVkOiBudW1iZXI7XG4gIHZhdWx0OiBzdHJpbmc7XG4gIHNlc3Npb246IHN0cmluZztcbiAgdGlja2V0OiBzdHJpbmc7XG4gIGJvZHk6IHN0cmluZztcbiAgLyoqIFdoeSB0aGUgZmlsZSBjYW5ub3QgYmUgbWFya2VkLCBvciAnJyB3aGVuIGl0IGNhbi4gKi9cbiAgcHJvYmxlbTogc3RyaW5nO1xufVxuXG5jb25zdCBGRU5DRSA9IC9eLS0tWyBcXHRdKlxccj8kLztcblxuLyoqIFRoZSBmcm9udG1hdHRlcidzIGxpbmUgcmFuZ2UgKHRoZSB0d28gYC0tLWAgbGluZXMpLCBgbnVsbGAgd2l0aCBub25lLCBgJ29wZW4nYCB3aGVuIGl0IGlzIG5ldmVyIGNsb3NlZC4gKi9cbmZ1bmN0aW9uIGZyb250bWF0dGVyKGxpbmVzOiBzdHJpbmdbXSk6IHsgZW5kOiBudW1iZXIgfSB8IG51bGwgfCAnb3Blbicge1xuICBpZiAoIUZFTkNFLnRlc3QobGluZXNbMF0gPz8gJycpKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgZW5kID0gbGluZXMuZmluZEluZGV4KChsLCBpKSA9PiBpID4gMCAmJiBGRU5DRS50ZXN0KGwpKTtcbiAgcmV0dXJuIGVuZCA8IDAgPyAnb3BlbicgOiB7IGVuZCB9O1xufVxuXG5mdW5jdGlvbiB1bnF1b3RlKHY6IHN0cmluZyk6IHN0cmluZyB7XG4gIGlmICh2LnN0YXJ0c1dpdGgoJ1wiJykpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgcGFyc2VkOiB1bmtub3duID0gSlNPTi5wYXJzZSh2KTtcbiAgICAgIGlmICh0eXBlb2YgcGFyc2VkID09PSAnc3RyaW5nJykgcmV0dXJuIHBhcnNlZDtcbiAgICB9IGNhdGNoIHsgLyogbm90IEpTT046IGtlcHQgYXMgdHlwZWQgKi8gfVxuICB9XG4gIHJldHVybiB2LnJlcGxhY2UoL14oWydcIl0pKC4qKVxcMSQvLCAnJDInKTtcbn1cblxuZnVuY3Rpb24gc3RhbXBPZihpZDogc3RyaW5nKTogbnVtYmVyIHtcbiAgY29uc3QgbSA9IC9eKFxcZHs0fSkoXFxkXFxkKShcXGRcXGQpLShcXGRcXGQpKFxcZFxcZCkoXFxkXFxkKS8uZXhlYyhpZCk7XG4gIHJldHVybiBtID8gRGF0ZS5VVEMoK21bMV0hLCArbVsyXSEgLSAxLCArbVszXSEsICttWzRdISwgK21bNV0hLCArbVs2XSEpIDogMDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlUmVwb3J0KGlkOiBzdHJpbmcsIHBhdGg6IHN0cmluZywgdGV4dDogc3RyaW5nKTogUmVwb3J0IHtcbiAgY29uc3QgY2xlYW4gPSB0ZXh0LnJlcGxhY2UoL15cXHVGRUZGLywgJycpO1xuICBjb25zdCBsaW5lcyA9IGNsZWFuLnNwbGl0KCdcXG4nKTtcbiAgY29uc3QgZm0gPSBmcm9udG1hdHRlcihsaW5lcyk7XG4gIGNvbnN0IGZpZWxkczogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHt9O1xuICBsZXQgYm9keSA9IGNsZWFuO1xuICBpZiAoZm0gJiYgZm0gIT09ICdvcGVuJykge1xuICAgIGZvciAoY29uc3QgbGluZSBvZiBsaW5lcy5zbGljZSgxLCBmbS5lbmQpKSB7XG4gICAgICBjb25zdCBtID0gL14oW1xcdy1dKyk6WyBcXHRdKiguKj8pWyBcXHRcXHJdKiQvLmV4ZWMobGluZSk7XG4gICAgICBpZiAobSkgZmllbGRzW21bMV0hXSA9IHVucXVvdGUobVsyXSEpO1xuICAgIH1cbiAgICBib2R5ID0gbGluZXMuc2xpY2UoZm0uZW5kICsgMSkuam9pbignXFxuJyk7XG4gIH1cbiAgYm9keSA9IGJvZHkudHJpbSgpO1xuICBjb25zdCBoZWFkaW5nID0gL14jWyBcXHRdKyguKz8pWyBcXHRcXHJdKiQvbS5leGVjKGJvZHkpPy5bMV07XG4gIGNvbnN0IHN0YXR1cyA9IChmaWVsZHMuc3RhdHVzID8/ICcnKS50b0xvd2VyQ2FzZSgpO1xuICBjb25zdCBzZXZlcml0eSA9IChmaWVsZHMuc2V2ZXJpdHkgPz8gJycpLnRvTG93ZXJDYXNlKCk7XG4gIHJldHVybiB7XG4gICAgaWQsXG4gICAgcGF0aCxcbiAgICBraW5kOiBmaWVsZHMua2luZCA9PT0gJ2J1ZycgfHwgZmllbGRzLmtpbmQgPT09ICdmZWF0dXJlJyA/IGZpZWxkcy5raW5kIDogJ3Vua25vd24nLFxuICAgIHRpdGxlOiBmaWVsZHMudGl0bGUgfHwgaGVhZGluZyB8fCBpZCxcbiAgICBzZXZlcml0eTogc2V2ZXJpdHkgPT09ICdsb3cnIHx8IHNldmVyaXR5ID09PSAnbWVkaXVtJyB8fCBzZXZlcml0eSA9PT0gJ2hpZ2gnID8gc2V2ZXJpdHkgOiAnJyxcbiAgICBzdGF0ZTogc3RhdHVzID09PSAnJyB8fCBzdGF0dXMgPT09ICduZXcnID8gJ25ldycgOiBzdGF0dXMgPT09ICd0aWNrZXRlZCcgPyAndGlja2V0ZWQnIDogJ2Rpc21pc3NlZCcsXG4gICAgY3JlYXRlZDogRGF0ZS5wYXJzZShmaWVsZHMuY3JlYXRlZCA/PyAnJykgfHwgc3RhbXBPZihpZCksXG4gICAgdmF1bHQ6IGZpZWxkcy52YXVsdCA/PyAnJyxcbiAgICBzZXNzaW9uOiBmaWVsZHMuc2Vzc2lvbiAmJiBmaWVsZHMuc2Vzc2lvbiAhPT0gJ3Vua25vd24nID8gZmllbGRzLnNlc3Npb24gOiAnJyxcbiAgICB0aWNrZXQ6IGZpZWxkcy50aWNrZXQgPz8gJycsXG4gICAgYm9keSxcbiAgICBwcm9ibGVtOiBmbSA9PT0gJ29wZW4nID8gJ0l0cyBmcm9udG1hdHRlciBpcyBuZXZlciBjbG9zZWQsIHNvIGl0IGNhbm5vdCBiZSBtYXJrZWQuIEZpeCB0aGUgZmlsZSBmaXJzdC4nIDogJycsXG4gIH07XG59XG5cbi8qKlxuICogVGhlIGZpbGUncyB0ZXh0IHdpdGggdGhlc2UgZnJvbnRtYXR0ZXIgZmllbGRzIHNldCwgZXZlcnkgb3RoZXIgbGluZSBhcyBpdCB3YXMuIEEgZmlsZSB3aXRoIG5vIGZyb250bWF0dGVyIGdldHMgb25lLlxuICogVGhyb3dzIHdoZW4gdGhlIGZyb250bWF0dGVyIGlzIG5ldmVyIGNsb3NlZDogd3JpdGluZyBpbnRvIGl0IGNvdWxkIGRhbWFnZSB0aGUgcmVwb3J0LlxuICovXG5leHBvcnQgZnVuY3Rpb24gd2l0aEZpZWxkcyh0ZXh0OiBzdHJpbmcsIHNldDogUmVjb3JkPHN0cmluZywgc3RyaW5nPik6IHN0cmluZyB7XG4gIGNvbnN0IGJvbSA9IHRleHQuc3RhcnRzV2l0aCgnXFx1RkVGRicpID8gJ1xcdUZFRkYnIDogJyc7XG4gIGNvbnN0IGxpbmVzID0gdGV4dC5zbGljZShib20ubGVuZ3RoKS5zcGxpdCgnXFxuJyk7XG4gIGNvbnN0IGZtID0gZnJvbnRtYXR0ZXIobGluZXMpO1xuICBpZiAoZm0gPT09ICdvcGVuJykgdGhyb3cgbmV3IEVycm9yKCdUaGUgcmVwb3J0IGhhcyBmcm9udG1hdHRlciB0aGF0IGlzIG5ldmVyIGNsb3NlZC4nKTtcbiAgY29uc3QgZW9sID0gbGluZXNbMF0/LmVuZHNXaXRoKCdcXHInKSA/ICdcXHInIDogJyc7XG4gIGlmICghZm0pIHJldHVybiBgJHtib219LS0tXFxuJHtPYmplY3QuZW50cmllcyhzZXQpLm1hcCgoW2ssIHZdKSA9PiBgJHtrfTogJHt2fWApLmpvaW4oJ1xcbicpfVxcbi0tLVxcbiR7bGluZXMuam9pbignXFxuJyl9YDtcbiAgbGV0IGVuZCA9IGZtLmVuZDtcbiAgZm9yIChjb25zdCBba2V5LCB2YWx1ZV0gb2YgT2JqZWN0LmVudHJpZXMoc2V0KSkge1xuICAgIGNvbnN0IGF0ID0gbGluZXMuZmluZEluZGV4KChsLCBpKSA9PiBpID4gMCAmJiBpIDwgZW5kICYmIGwuc3RhcnRzV2l0aChgJHtrZXl9OmApKTtcbiAgICBpZiAoYXQgPj0gMCkgbGluZXNbYXRdID0gYCR7a2V5fTogJHt2YWx1ZX0ke2VvbH1gO1xuICAgIGVsc2UgbGluZXMuc3BsaWNlKGVuZCsrLCAwLCBgJHtrZXl9OiAke3ZhbHVlfSR7ZW9sfWApO1xuICB9XG4gIHJldHVybiBib20gKyBsaW5lcy5qb2luKCdcXG4nKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGFnZShjcmVhdGVkOiBudW1iZXIsIG5vdzogbnVtYmVyKTogc3RyaW5nIHtcbiAgaWYgKCFjcmVhdGVkKSByZXR1cm4gJyc7XG4gIGNvbnN0IGRheXMgPSBNYXRoLmZsb29yKE1hdGgubWF4KDAsIG5vdyAtIGNyZWF0ZWQpIC8gODZfNDAwXzAwMCk7XG4gIGlmIChkYXlzIDwgMSkgcmV0dXJuICd0b2RheSc7XG4gIGlmIChkYXlzIDwgNykgcmV0dXJuIGAke2RheXN9ZGA7XG4gIGlmIChkYXlzIDwgNjApIHJldHVybiBgJHtNYXRoLmZsb29yKGRheXMgLyA3KX13YDtcbiAgcmV0dXJuIGAke01hdGguZmxvb3IoZGF5cyAvIDMwKX1tb2A7XG59XG5cbi8qKiBBIHByb2plY3QgaWQgKGByZWNpcGVzLTFhMmIzY2ApIGFzIGEgbmFtZSwgd2hlbiB0aGUgcmVnaXN0cnkgZG9lcyBub3Qga25vdyBpdC4gKi9cbmV4cG9ydCBjb25zdCB2YXVsdE5hbWUgPSAoaWQ6IHN0cmluZywgbmFtZXM6IFJlYWRvbmx5TWFwPHN0cmluZywgc3RyaW5nPik6IHN0cmluZyA9PiBuYW1lcy5nZXQoaWQpID8/IGlkLnJlcGxhY2UoLy1bMC05YS1mXXs2fSQvLCAnJyk7XG5cbmV4cG9ydCBmdW5jdGlvbiBkZXRhaWxzKHI6IFJlcG9ydCwgbmFtZXM6IFJlYWRvbmx5TWFwPHN0cmluZywgc3RyaW5nPik6IHN0cmluZyB7XG4gIGNvbnN0IGtpbmQgPSByLmtpbmQgPT09ICdidWcnID8gJ0J1ZycgOiByLmtpbmQgPT09ICdmZWF0dXJlJyA/ICdSZXF1ZXN0JyA6ICdSZXBvcnQnO1xuICByZXR1cm4gW2tpbmQsIHIuc2V2ZXJpdHksIHIudmF1bHQgJiYgdmF1bHROYW1lKHIudmF1bHQsIG5hbWVzKSwgci50aWNrZXRdLmZpbHRlcihCb29sZWFuKS5qb2luKCcgXHUwMEI3ICcpO1xufVxuIiwgIi8vIFRoZSByZXBvcnRzIGZvbGRlci4gUmVhZHMgZXZlcnkgcmVwb3J0LCBhbmQgbWFya3Mgb25lIGJ5IHJld3JpdGluZyBpdHMgZnJvbnRtYXR0ZXIuIE5vdGhpbmcgaGVyZSBkZWxldGVzIGEgcmVwb3J0LlxuaW1wb3J0IHsgcmVhZEZpbGUsIHJlYWRkaXIsIHJlbmFtZSwgd3JpdGVGaWxlIH0gZnJvbSAnbm9kZTpmcy9wcm9taXNlcyc7XG5pbXBvcnQgeyBqb2luIH0gZnJvbSAnbm9kZTpwYXRoJztcbmltcG9ydCB7IHBhcnNlUmVwb3J0LCB3aXRoRmllbGRzLCB0eXBlIFJlcG9ydCB9IGZyb20gJy4vcmVwb3J0JztcblxuY29uc3QgbWlzc2luZyA9IChlOiB1bmtub3duKSA9PiAoZSBhcyB7IGNvZGU/OiBzdHJpbmcgfSB8IG51bGwpPy5jb2RlID09PSAnRU5PRU5UJztcblxuZXhwb3J0IGNsYXNzIFJlcG9ydFN0b3JlIHtcbiAgY29uc3RydWN0b3IocmVhZG9ubHkgZGlyOiBzdHJpbmcpIHt9XG5cbiAgLyoqIE5ld2VzdCBmaXJzdC4gQSBmb2xkZXIgdGhhdCBpcyBub3QgdGhlcmUgeWV0IGhvbGRzIG5vIHJlcG9ydHMuICovXG4gIGFzeW5jIGxpc3QoKTogUHJvbWlzZTxSZXBvcnRbXT4ge1xuICAgIGxldCBuYW1lczogc3RyaW5nW107XG4gICAgdHJ5IHtcbiAgICAgIG5hbWVzID0gYXdhaXQgcmVhZGRpcih0aGlzLmRpcik7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgaWYgKG1pc3NpbmcoZSkpIHJldHVybiBbXTtcbiAgICAgIHRocm93IGU7XG4gICAgfVxuICAgIGNvbnN0IHJlYWQgPSBuYW1lcy5maWx0ZXIoKG4pID0+IG4uZW5kc1dpdGgoJy5tZCcpICYmICFuLnN0YXJ0c1dpdGgoJy4nKSkubWFwKGFzeW5jIChuYW1lKSA9PiB7XG4gICAgICBjb25zdCBwYXRoID0gam9pbih0aGlzLmRpciwgbmFtZSk7XG4gICAgICBjb25zdCBpZCA9IG5hbWUuc2xpY2UoMCwgLTMpO1xuICAgICAgdHJ5IHtcbiAgICAgICAgcmV0dXJuIHBhcnNlUmVwb3J0KGlkLCBwYXRoLCBhd2FpdCByZWFkRmlsZShwYXRoLCAndXRmOCcpKTtcbiAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgaWYgKG1pc3NpbmcoZSkpIHJldHVybiBudWxsO1xuICAgICAgICByZXR1cm4geyAuLi5wYXJzZVJlcG9ydChpZCwgcGF0aCwgJycpLCBwcm9ibGVtOiBgQ291bGQgbm90IHJlYWQgdGhlIGZpbGU6ICR7ZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpfWAgfTtcbiAgICAgIH1cbiAgICB9KTtcbiAgICByZXR1cm4gKGF3YWl0IFByb21pc2UuYWxsKHJlYWQpKVxuICAgICAgLmZpbHRlcigocik6IHIgaXMgUmVwb3J0ID0+IHIgIT09IG51bGwpXG4gICAgICAuc29ydCgoYSwgYikgPT4gYi5jcmVhdGVkIC0gYS5jcmVhdGVkIHx8IGIuaWQubG9jYWxlQ29tcGFyZShhLmlkKSk7XG4gIH1cblxuICAvKiogUmVhZHMgdGhlIGZpbGUgYWdhaW4gZmlyc3QsIHNvIGEgY2hhbmdlIG1hZGUgbWVhbndoaWxlIGlzIGtlcHQ7IHdyaXR0ZW4gYmVzaWRlIGl0IGFuZCBtb3ZlZCBvdmVyIGl0LiAqL1xuICBhc3luYyBtYXJrKHJlcG9ydDogUmVwb3J0LCBmaWVsZHM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCB0ZXh0ID0gd2l0aEZpZWxkcyhhd2FpdCByZWFkRmlsZShyZXBvcnQucGF0aCwgJ3V0ZjgnKSwgZmllbGRzKTtcbiAgICBjb25zdCB0ZW1wID0gam9pbih0aGlzLmRpciwgYC4ke3JlcG9ydC5pZH0udG1wYCk7XG4gICAgYXdhaXQgd3JpdGVGaWxlKHRlbXAsIHRleHQpO1xuICAgIGF3YWl0IHJlbmFtZSh0ZW1wLCByZXBvcnQucGF0aCk7XG4gIH1cbn1cbiIsICIvLyBGaWxpbmcgYSByZXBvcnQgYXMgYSB0aWNrZXQuIGBuZXdUaWNrZXRgIGlzIHRoZSB3b3JrIHF1ZXVlIHBsdWdpbidzIG93biBtZXRob2QsIG5vdCBhIGRvY3VtZW50ZWQgQVBJLCBzbyB0aGUgY2FsbCBpc1xuLy8gZ3VhcmRlZDogYW55dGhpbmcgdW5leHBlY3RlZCB0aHJvd3MsIGFuZCB0aGUgcmVwb3J0IGlzIGxlZnQgYXMgaXQgd2FzLlxuaW1wb3J0IHR5cGUgeyBSZXBvcnQgfSBmcm9tICcuL3JlcG9ydCc7XG5cbmludGVyZmFjZSBBZGRlZCB7IGlkczogc3RyaW5nW107IGxhdGVyOiBQcm9taXNlPHN0cmluZ1tdPiB8IG51bGwgfVxuaW50ZXJmYWNlIFdvcmtRdWV1ZSB7XG4gIG5ld1RpY2tldD8ocGFyZW50OiB1bmRlZmluZWQsIHByb21wdDogc3RyaW5nLCBjb250ZXh0OiB1bmRlZmluZWQsIGRpcmVjdDogYm9vbGVhbik6IFByb21pc2U8dW5rbm93bj47XG59XG5cbmNvbnN0IEJPRFlfTElNSVQgPSA2MDAwO1xuXG5leHBvcnQgZnVuY3Rpb24gdGlja2V0UHJvbXB0KHI6IFJlcG9ydCwgcHJvamVjdDogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3Qgd2hhdCA9IHIua2luZCA9PT0gJ2ZlYXR1cmUnID8gJ2ZlYXR1cmUgcmVxdWVzdCcgOiByLmtpbmQgPT09ICdidWcnID8gJ2J1ZyByZXBvcnQnIDogJ3JlcG9ydCc7XG4gIGNvbnN0IGFib3V0ID0gW3Iuc2V2ZXJpdHkgJiYgYHNldmVyaXR5ICR7ci5zZXZlcml0eX1gLCBwcm9qZWN0ICYmIGBmaWxlZCBmcm9tIHRoZSBwcm9qZWN0ICR7cHJvamVjdH1gXS5maWx0ZXIoQm9vbGVhbikuam9pbignLCAnKTtcbiAgY29uc3QgYm9keSA9IHIuYm9keS5sZW5ndGggPiBCT0RZX0xJTUlUID8gYCR7ci5ib2R5LnNsaWNlKDAsIEJPRFlfTElNSVQpfVxcblxcbihDdXQgaGVyZTogdGhlIHJlcG9ydCBmaWxlIGhhcyB0aGUgcmVzdC4pYCA6IHIuYm9keTtcbiAgLy8gVGhlIHRpdGxlIGxlYWRzOiBhIHF1ZXVlIHRoYXQgY2Fubm90IGRyYWZ0IHRha2VzIHRoZSBmaXJzdCBsaW5lIGFzIHRoZSB0aWNrZXQncyB0aXRsZS5cbiAgcmV0dXJuIFtcbiAgICByLnRpdGxlLFxuICAgICcnLFxuICAgIGBPbmUgdGlja2V0IGZvciB0aGlzICR7d2hhdH0gYW4gYWdlbnQgZmlsZWQke2Fib3V0ID8gYCAoJHthYm91dH0pYCA6ICcnfS5gLFxuICAgIHIua2luZCA9PT0gJ2ZlYXR1cmUnXG4gICAgICA/ICdGaXJzdCBjaGVjayB0aGF0IGl0IGlzIHN0aWxsIG1pc3NpbmcuIElmIGl0IGlzIGFscmVhZHkgdGhlcmUsIGNsb3NlIHRoZSB0aWNrZXQgYXMgZHJvcHBlZCBhbmQgc2F5IHdoYXQgeW91IHNhdy4nXG4gICAgICA6ICdGaXJzdCBjaGVjayB0aGF0IHRoZSBwcm9ibGVtIHN0aWxsIGhhcHBlbnMuIElmIGl0IGRvZXMgbm90LCBjbG9zZSB0aGUgdGlja2V0IGFzIGRyb3BwZWQgYW5kIHNheSB3aGF0IHlvdSBzYXcuJyxcbiAgICBgVGhlIHJlcG9ydCBpcyBhdCAke3IucGF0aH0uYCxcbiAgICAnJyxcbiAgICBib2R5LFxuICBdLmpvaW4oJ1xcbicpO1xufVxuXG5jb25zdCBpc0lkcyA9ICh2OiB1bmtub3duKTogdiBpcyBzdHJpbmdbXSA9PiBBcnJheS5pc0FycmF5KHYpICYmIHYuZXZlcnkoKHgpID0+IHR5cGVvZiB4ID09PSAnc3RyaW5nJyk7XG5jb25zdCBDSEFOR0VEID0gJ1RoZSBXb3JrIHF1ZXVlIHBsdWdpbiBoYXMgY2hhbmdlZCwgc28gdGhpcyB0aWNrZXQgY291bGQgbm90IGJlIGNvbmZpcm1lZC4gQ2hlY2sgdGhlIHF1ZXVlIGJlZm9yZSB0cnlpbmcgYWdhaW4uJztcblxuLyoqIFRoZSBpZCBvZiB0aGUgdGlja2V0IGZpbGVkICh0aGUgZmlyc3QsIHdoZW4gdGhlIGRyYWZ0IHNwbGl0IGl0KSwgd2FpdGluZyBmb3IgYSBkcmFmdCBzdGlsbCBiZWluZyB3cml0dGVuLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGZpbGVUaWNrZXQocXVldWU6IHVua25vd24sIHByb21wdDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgY29uc3QgcSA9IHF1ZXVlIGFzIFdvcmtRdWV1ZSB8IG51bGwgfCB1bmRlZmluZWQ7XG4gIGlmICh0eXBlb2YgcT8ubmV3VGlja2V0ICE9PSAnZnVuY3Rpb24nKSB0aHJvdyBuZXcgRXJyb3IoJ1R1cm4gb24gdGhlIFdvcmsgcXVldWUgcGx1Z2luIHRvIG1ha2UgdGlja2V0cy4nKTtcbiAgY29uc3QgYWRkZWQgPSAoYXdhaXQgcS5uZXdUaWNrZXQodW5kZWZpbmVkLCBwcm9tcHQsIHVuZGVmaW5lZCwgdHJ1ZSkpIGFzIEFkZGVkIHwgbnVsbCB8IHVuZGVmaW5lZDtcbiAgaWYgKGFkZGVkID09IG51bGwpIHRocm93IG5ldyBFcnJvcignVGhlIHRpY2tldCB3YXMgbm90IGZpbGVkLicpO1xuICBpZiAoIWlzSWRzKGFkZGVkLmlkcykpIHRocm93IG5ldyBFcnJvcihDSEFOR0VEKTtcbiAgY29uc3QgaWRzOiB1bmtub3duID0gYWRkZWQubGF0ZXIgPyBhd2FpdCBhZGRlZC5sYXRlciA6IGFkZGVkLmlkcztcbiAgaWYgKCFpc0lkcyhpZHMpKSB0aHJvdyBuZXcgRXJyb3IoQ0hBTkdFRCk7XG4gIGlmICghaWRzWzBdKSB0aHJvdyBuZXcgRXJyb3IoJ1RoZSB0aWNrZXQgd2FzIG5vdCBmaWxlZC4gVGhlIFdvcmsgcXVldWUgc2F5cyB3aHkuJyk7XG4gIHJldHVybiBpZHNbMF07XG59XG4iLCAiLy8gVGhlIFwiRmVlZGJhY2tcIiB2aWV3LiBXaGljaCBsaXN0IHNob3dzIGFuZCB3aGljaCByZXBvcnQgaXMgb3BlbiBhcmUgdmlldyBzdGF0ZSwgc28gdGhlIHRhYidzIEJhY2sgYW5kIEZvcndhcmQgd2FsayB0aGVtLlxuaW1wb3J0IHsgQ29tcG9uZW50LCBJdGVtVmlldywgTWFya2Rvd25SZW5kZXJlciwgdHlwZSBWaWV3U3RhdGVSZXN1bHQsIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgYWdlLCBkZXRhaWxzLCB0eXBlIFJlcG9ydCwgdHlwZSBTdGF0ZSB9IGZyb20gJy4vcmVwb3J0JztcblxuZXhwb3J0IGNvbnN0IFZJRVdfVFlQRSA9ICdmZWVkYmFjay1pbmJveCc7XG5jb25zdCBTVEFURVM6IFN0YXRlW10gPSBbJ25ldycsICd0aWNrZXRlZCcsICdkaXNtaXNzZWQnXTtcbmNvbnN0IEVNUFRZOiBSZWNvcmQ8U3RhdGUsIHN0cmluZz4gPSB7XG4gIG5ldzogJ05vIG5ldyByZXBvcnRzLiBBZ2VudHMgZmlsZSB0aGVtIGhlcmUgd2hlbiBhIEhlbGVuaXRlIHRvb2wgZmFpbHMuJyxcbiAgdGlja2V0ZWQ6ICdObyB0aWNrZXRlZCByZXBvcnRzLicsXG4gIGRpc21pc3NlZDogJ05vIGRpc21pc3NlZCByZXBvcnRzLicsXG59O1xuXG5leHBvcnQgaW50ZXJmYWNlIEZlZWRiYWNrSG9zdCB7XG4gIHJlcG9ydHM6IFJlcG9ydFtdO1xuICBuYW1lczogTWFwPHN0cmluZywgc3RyaW5nPjtcbiAgbG9hZGVkOiBib29sZWFuO1xuICBlcnJvcjogc3RyaW5nO1xuICByZWFkb25seSBmaWxpbmc6IFJlYWRvbmx5U2V0PHN0cmluZz47XG4gIHJlbG9hZCgpOiBQcm9taXNlPHZvaWQ+O1xuICBtYWtlVGlja2V0KHI6IFJlcG9ydCk6IFByb21pc2U8dm9pZD47XG4gIGRpc21pc3MocjogUmVwb3J0KTogUHJvbWlzZTx2b2lkPjtcbiAgb3BlblRpY2tldChpZDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPjtcbiAgb3BlblNlc3Npb24oaWQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG59XG5cbmV4cG9ydCBjbGFzcyBGZWVkYmFja1ZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHByaXZhdGUgdGFiOiBTdGF0ZSA9ICduZXcnO1xuICBwcml2YXRlIHJlcG9ydCA9ICcnO1xuICBwcml2YXRlIG1kOiBSZXR1cm5UeXBlPHR5cGVvZiB1aS5tYXN0ZXJEZXRhaWw+IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcmVuZGVyZWQ6IENvbXBvbmVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRyYXduID0gJyc7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBob3N0OiBGZWVkYmFja0hvc3QpIHtcbiAgICBzdXBlcihsZWFmKTtcbiAgfVxuXG4gIGdldFZpZXdUeXBlKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIFZJRVdfVFlQRTtcbiAgfVxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiAnRmVlZGJhY2snO1xuICB9XG4gIGdldEljb24oKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ21lc3NhZ2Utc3F1YXJlLXdhcm5pbmcnO1xuICB9XG5cbiAgZ2V0U3RhdGUoKTogUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICAgIHJldHVybiB7IHRhYjogdGhpcy50YWIsIHJlcG9ydDogdGhpcy5yZXBvcnQgfTtcbiAgfVxuXG4gIGFzeW5jIHNldFN0YXRlKHN0YXRlOiBhbnksIHJlc3VsdDogVmlld1N0YXRlUmVzdWx0KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy50YWIgPSBTVEFURVMuaW5jbHVkZXMoc3RhdGU/LnRhYikgPyBzdGF0ZS50YWIgOiAnbmV3JztcbiAgICB0aGlzLnJlcG9ydCA9IHR5cGVvZiBzdGF0ZT8ucmVwb3J0ID09PSAnc3RyaW5nJyA/IHN0YXRlLnJlcG9ydCA6ICcnO1xuICAgIHRoaXMuZHJhdygpO1xuICAgIHJlc3VsdC5oaXN0b3J5ID0gdHJ1ZTtcbiAgICBhd2FpdCBzdXBlci5zZXRTdGF0ZShzdGF0ZSwgcmVzdWx0KTtcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5hZGRDbGFzcygnZmVlZGJhY2staW5ib3gtdmlldycpO1xuICAgIHRoaXMubWQgPSB1aS5tYXN0ZXJEZXRhaWwodGhpcy5jb250ZW50RWwsIHsgbWFzdGVyV2lkdGg6IDM0MCwgb25CYWNrOiAoKSA9PiB7fSB9KTtcbiAgICAvLyBUaGUgdGFiJ3Mgb3duIEJhY2sgcmV0dXJucyB0byB0aGUgbGlzdC5cbiAgICB0aGlzLm1kLmJhY2suZWwucmVtb3ZlKCk7XG4gICAgdGhpcy5kcmF3KCk7XG4gICAgYXdhaXQgdGhpcy5ob3N0LnJlbG9hZCgpO1xuICB9XG5cbiAgYXN5bmMgb25DbG9zZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLm1kPy5zdG9wKCk7XG4gICAgdGhpcy5tZCA9IG51bGw7XG4gICAgdGhpcy5kcmF3biA9ICcnO1xuICAgIGlmICh0aGlzLnJlbmRlcmVkKSB0aGlzLnJlbW92ZUNoaWxkKHRoaXMucmVuZGVyZWQpO1xuICAgIHRoaXMucmVuZGVyZWQgPSBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSBnbyh0YWI6IFN0YXRlLCByZXBvcnQgPSAnJyk6IHZvaWQge1xuICAgIGlmICh0YWIgPT09IHRoaXMudGFiICYmIHJlcG9ydCA9PT0gdGhpcy5yZXBvcnQpIHJldHVybjtcbiAgICB2b2lkIHRoaXMubGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1RZUEUsIHN0YXRlOiB7IHRhYiwgcmVwb3J0IH0gfSk7XG4gIH1cblxuICAvKiogUmVkcmF3cyB0aGUgbGlzdCBhbmQgdGhlIG9wZW4gcmVwb3J0LCBrZWVwaW5nIGVhY2ggcGFuZSdzIHNjcm9sbC4gKi9cbiAgZHJhdygpOiB2b2lkIHtcbiAgICBjb25zdCBtZCA9IHRoaXMubWQ7XG4gICAgaWYgKCFtZCkgcmV0dXJuO1xuICAgIGNvbnN0IG9wZW4gPSB0aGlzLmhvc3QucmVwb3J0cy5maW5kKChyKSA9PiByLmlkID09PSB0aGlzLnJlcG9ydCk7XG4gICAgY29uc3Qgc2FtZSA9IHRoaXMuZHJhd24gPT09IGAke3RoaXMudGFifS8ke3RoaXMucmVwb3J0fWA7XG4gICAgY29uc3QgdG9wcyA9IFttZC5tYXN0ZXIuc2Nyb2xsVG9wLCBtZC5kZXRhaWwuc2Nyb2xsVG9wXTtcbiAgICBjb25zdCBsaXN0VGFiID0gdGhpcy5kcmF3bi5zcGxpdCgnLycpWzBdO1xuICAgIHRoaXMuZHJhd24gPSBgJHt0aGlzLnRhYn0vJHt0aGlzLnJlcG9ydH1gO1xuICAgIHRoaXMuZHJhd0xpc3QobWQubWFzdGVySGVhZGVyLCBtZC5tYXN0ZXIpO1xuICAgIHRoaXMuZHJhd1JlcG9ydChtZC5kZXRhaWxIZWFkZXIsIG1kLmRldGFpbCwgb3Blbik7XG4gICAgbWQuc2V0T3BlbighIXRoaXMucmVwb3J0KTtcbiAgICBpZiAobGlzdFRhYiA9PT0gdGhpcy50YWIpIG1kLm1hc3Rlci5zY3JvbGxUb3AgPSB0b3BzWzBdITtcbiAgICBtZC5kZXRhaWwuc2Nyb2xsVG9wID0gc2FtZSA/IHRvcHNbMV0hIDogMDtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0xpc3QoaGVhZGVyOiBIVE1MRWxlbWVudCwgbGlzdDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBoZWFkZXIuZW1wdHkoKTtcbiAgICBsaXN0LmVtcHR5KCk7XG4gICAgY29uc3QgZnJlc2ggPSB0aGlzLmhvc3QucmVwb3J0cy5maWx0ZXIoKHIpID0+IHIuc3RhdGUgPT09ICduZXcnKS5sZW5ndGg7XG4gICAgdWkuc2VnbWVudGVkPFN0YXRlPihoZWFkZXIsIHtcbiAgICAgIGFyaWFMYWJlbDogJ1Nob3cnLFxuICAgICAgdmFsdWU6IHRoaXMudGFiLFxuICAgICAgb3B0aW9uczogW3sgdmFsdWU6ICduZXcnLCB0ZXh0OiBmcmVzaCA/IGBOZXcgJHtmcmVzaH1gIDogJ05ldycgfSwgeyB2YWx1ZTogJ3RpY2tldGVkJywgdGV4dDogJ1RpY2tldGVkJyB9LCB7IHZhbHVlOiAnZGlzbWlzc2VkJywgdGV4dDogJ0Rpc21pc3NlZCcgfV0sXG4gICAgICBvbkNoYW5nZTogKHRhYikgPT4gdGhpcy5nbyh0YWIpLFxuICAgIH0pO1xuICAgIGlmICghdGhpcy5ob3N0LmxvYWRlZCkgcmV0dXJuIHZvaWQgdWkubG9hZGluZ1N0YXRlKGxpc3QpO1xuICAgIGlmICh0aGlzLmhvc3QuZXJyb3IpIHJldHVybiB2b2lkIHVpLmVycm9yU3RhdGUobGlzdCwgdGhpcy5ob3N0LmVycm9yLCAoKSA9PiB2b2lkIHRoaXMuaG9zdC5yZWxvYWQoKSk7XG4gICAgY29uc3QgcmVwb3J0cyA9IHRoaXMuaG9zdC5yZXBvcnRzLmZpbHRlcigocikgPT4gci5zdGF0ZSA9PT0gdGhpcy50YWIpO1xuICAgIGlmICghcmVwb3J0cy5sZW5ndGgpIHJldHVybiB2b2lkIHVpLmVtcHR5U3RhdGUobGlzdCwgRU1QVFlbdGhpcy50YWJdKTtcbiAgICBjb25zdCByb3dzID0gbGlzdC5jcmVhdGVEaXYoeyBjbHM6ICdmZWVkYmFjay1pbmJveC1yb3dzJyB9KTtcbiAgICBmb3IgKGNvbnN0IHIgb2YgcmVwb3J0cykgdGhpcy5kcmF3Um93KHJvd3MsIHIpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Um93KHBhcmVudDogSFRNTEVsZW1lbnQsIHI6IFJlcG9ydCk6IHZvaWQge1xuICAgIGNvbnN0IGZpbGluZyA9IHRoaXMuaG9zdC5maWxpbmcuaGFzKHIuaWQpO1xuICAgIGNvbnN0IHJvdyA9IHVpLmxpc3RSb3cocGFyZW50LCB7XG4gICAgICB0aXRsZTogci50aXRsZSxcbiAgICAgIC4uLmljb24ociwgZmlsaW5nKSxcbiAgICAgIG1ldGE6IGFnZShyLmNyZWF0ZWQsIERhdGUubm93KCkpLFxuICAgICAgc3ViOiBmaWxpbmcgPyAnRmlsaW5nIGEgdGlja2V0XHUyMDI2JyA6IHIucHJvYmxlbSA/ICdVbnJlYWRhYmxlIHJlcG9ydCcgOiBkZXRhaWxzKHIsIHRoaXMuaG9zdC5uYW1lcyksXG4gICAgICBhY3RpdmU6IHIuaWQgPT09IHRoaXMucmVwb3J0LFxuICAgICAgYWN0aW9uczogci5zdGF0ZSA9PT0gJ25ldycgJiYgIWZpbGluZyAmJiAhci5wcm9ibGVtXG4gICAgICAgID8gW1xuICAgICAgICAgICAgeyBpY29uOiAndGlja2V0LXBsdXMnLCBsYWJlbDogJ01ha2UgYSB0aWNrZXQnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHRoaXMuaG9zdC5tYWtlVGlja2V0KHIpIH0sXG4gICAgICAgICAgICB7IGljb246ICd4JywgbGFiZWw6ICdEaXNtaXNzJywgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLmhvc3QuZGlzbWlzcyhyKSB9LFxuICAgICAgICAgIF1cbiAgICAgICAgOiBbXSxcbiAgICAgIG9uQ2xpY2s6ICgpID0+IHZvaWQgdGhpcy5vcGVuUm93KHIpLFxuICAgIH0pO1xuICAgIHJvdy50aXRsZSA9IHIudGl0bGU7XG4gIH1cblxuICAvKiogQSB0aWNrZXRlZCByb3cgb3BlbnMgaXRzIHRpY2tldDsgdGhlIHJlcG9ydCBpdHNlbGYgd2hlbiB0aGUgdGlja2V0IGNhbm5vdCBiZSBzaG93bi4gKi9cbiAgcHJpdmF0ZSBhc3luYyBvcGVuUm93KHI6IFJlcG9ydCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChyLnN0YXRlID09PSAndGlja2V0ZWQnICYmIHIudGlja2V0ICYmIChhd2FpdCB0aGlzLmhvc3Qub3BlblRpY2tldChyLnRpY2tldCkpKSByZXR1cm47XG4gICAgdGhpcy5nbyh0aGlzLnRhYiwgci5pZCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdSZXBvcnQoaGVhZGVyOiBIVE1MRWxlbWVudCwgYm9keTogSFRNTEVsZW1lbnQsIHI6IFJlcG9ydCB8IHVuZGVmaW5lZCk6IHZvaWQge1xuICAgIGhlYWRlci5lbXB0eSgpO1xuICAgIGJvZHkuZW1wdHkoKTtcbiAgICBpZiAodGhpcy5yZW5kZXJlZCkgdGhpcy5yZW1vdmVDaGlsZCh0aGlzLnJlbmRlcmVkKTtcbiAgICB0aGlzLnJlbmRlcmVkID0gbnVsbDtcbiAgICBpZiAoIXIpIHtcbiAgICAgIGlmICh0aGlzLmhvc3QubG9hZGVkKSB1aS5lbXB0eVN0YXRlKGJvZHksIHRoaXMucmVwb3J0ID8gJ1RoaXMgcmVwb3J0IGlzIG5vIGxvbmdlciB0aGVyZS4nIDogJ0Nob29zZSBhIHJlcG9ydCB0byByZWFkIGl0LicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBmaWxpbmcgPSB0aGlzLmhvc3QuZmlsaW5nLmhhcyhyLmlkKTtcbiAgICBjb25zdCB0ZXh0ID0gZmlsaW5nID8gJ0ZpbGluZyBhIHRpY2tldFx1MjAyNicgOiBkZXRhaWxzKHIsIHRoaXMuaG9zdC5uYW1lcyk7XG4gICAgaGVhZGVyLmNyZWF0ZVNwYW4oeyBjbHM6ICdmZWVkYmFjay1pbmJveC1tZXRhJywgdGV4dCwgYXR0cjogeyB0aXRsZTogdGV4dCB9IH0pO1xuICAgIGNvbnN0IGFjdGlvbiA9IChnbHlwaDogc3RyaW5nLCBsYWJlbDogc3RyaW5nLCBvbkNsaWNrOiAoKSA9PiB2b2lkKSA9PiB1aS5idXR0b24oaGVhZGVyLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogZ2x5cGgsIGxhYmVsLCBvbkNsaWNrIH0pO1xuICAgIGlmIChyLnNlc3Npb24pIGFjdGlvbignbWVzc2FnZS1zcXVhcmUnLCAnT3BlbiB0aGUgc2Vzc2lvbiB0aGF0IHJlcG9ydGVkIGl0JywgKCkgPT4gdm9pZCB0aGlzLmhvc3Qub3BlblNlc3Npb24oci5zZXNzaW9uKSk7XG4gICAgaWYgKHIuc3RhdGUgPT09ICd0aWNrZXRlZCcgJiYgci50aWNrZXQpIGFjdGlvbignYXJyb3ctdXAtcmlnaHQnLCBgT3BlbiAke3IudGlja2V0fWAsICgpID0+IHZvaWQgdGhpcy5vcGVuVGlja2V0KHIudGlja2V0KSk7XG4gICAgaWYgKHIuc3RhdGUgPT09ICduZXcnICYmICFmaWxpbmcgJiYgIXIucHJvYmxlbSkge1xuICAgICAgYWN0aW9uKCd4JywgJ0Rpc21pc3MnLCAoKSA9PiB2b2lkIHRoaXMuaG9zdC5kaXNtaXNzKHIpKTtcbiAgICAgIGFjdGlvbigndGlja2V0LXBsdXMnLCAnTWFrZSBhIHRpY2tldCcsICgpID0+IHZvaWQgdGhpcy5ob3N0Lm1ha2VUaWNrZXQocikpO1xuICAgIH1cbiAgICBjb25zdCBjb250ZW50ID0gYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdmZWVkYmFjay1pbmJveC1yZXBvcnQgbWFya2Rvd24tcmVuZGVyZWQnIH0pO1xuICAgIGlmIChyLnByb2JsZW0pIHVpLmNhbGxvdXQoY29udGVudCwgeyB0b25lOiAnd2FybmluZycsIHRleHQ6IHIucHJvYmxlbSB9KTtcbiAgICB0aGlzLnJlbmRlcmVkID0gdGhpcy5hZGRDaGlsZChuZXcgQ29tcG9uZW50KCkpO1xuICAgIHZvaWQgTWFya2Rvd25SZW5kZXJlci5yZW5kZXIodGhpcy5hcHAsIHIuYm9keSwgY29udGVudC5jcmVhdGVEaXYoKSwgci5wYXRoLCB0aGlzLnJlbmRlcmVkKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgb3BlblRpY2tldChpZDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCEoYXdhaXQgdGhpcy5ob3N0Lm9wZW5UaWNrZXQoaWQpKSkgdWkubm90aWNlKGBDb3VsZCBub3QgZmluZCAke2lkfSBpbiB0aGUgd29yayBxdWV1ZS5gLCB7IGtpbmQ6ICdlcnJvcicgfSk7XG4gIH1cbn1cblxuLyoqIFNldmVyaXR5IGlzIHRoZSBidWcncyBjb2xvdXI7IGEgcmVxdWVzdCBpcyBhIGJ1bGIuICovXG5mdW5jdGlvbiBpY29uKHI6IFJlcG9ydCwgZmlsaW5nOiBib29sZWFuKTogeyBpY29uOiBzdHJpbmc7IGljb25Ub25lPzogJ2FjY2VudCcgfCAnZGFuZ2VyJyB8ICd3YXJuaW5nJzsgc3Bpbj86IGJvb2xlYW4gfSB7XG4gIGlmIChmaWxpbmcpIHJldHVybiB7IGljb246ICdsb2FkZXItY2lyY2xlJywgc3BpbjogdHJ1ZSB9O1xuICBpZiAoci5wcm9ibGVtKSByZXR1cm4geyBpY29uOiAnZmlsZS13YXJuaW5nJywgaWNvblRvbmU6ICd3YXJuaW5nJyB9O1xuICBpZiAoci5raW5kID09PSAnZmVhdHVyZScpIHJldHVybiB7IGljb246ICdsaWdodGJ1bGInLCBpY29uVG9uZTogJ2FjY2VudCcgfTtcbiAgaWYgKHIua2luZCAhPT0gJ2J1ZycpIHJldHVybiB7IGljb246ICdmaWxlLXRleHQnIH07XG4gIHJldHVybiB7IGljb246ICdidWcnLCBpY29uVG9uZTogci5zZXZlcml0eSA9PT0gJ2hpZ2gnID8gJ2RhbmdlcicgOiByLnNldmVyaXR5ID09PSAnbWVkaXVtJyA/ICd3YXJuaW5nJyA6IHVuZGVmaW5lZCB9O1xufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQ0EscUJBQXNDO0FBQ3RDLHFCQUF3QjtBQUN4QixJQUFBQSxvQkFBcUI7QUFDckIsSUFBQUMsbUJBQTJDO0FBQzNDLElBQUFDLG1CQUFtQjs7O0FDZ0JuQixJQUFNLFFBQVE7QUFHZCxTQUFTLFlBQVksT0FBa0Q7QUFDckUsTUFBSSxDQUFDLE1BQU0sS0FBSyxNQUFNLENBQUMsS0FBSyxFQUFFLEVBQUcsUUFBTztBQUN4QyxRQUFNLE1BQU0sTUFBTSxVQUFVLENBQUMsR0FBRyxNQUFNLElBQUksS0FBSyxNQUFNLEtBQUssQ0FBQyxDQUFDO0FBQzVELFNBQU8sTUFBTSxJQUFJLFNBQVMsRUFBRSxJQUFJO0FBQ2xDO0FBRUEsU0FBUyxRQUFRLEdBQW1CO0FBQ2xDLE1BQUksRUFBRSxXQUFXLEdBQUcsR0FBRztBQUNyQixRQUFJO0FBQ0YsWUFBTSxTQUFrQixLQUFLLE1BQU0sQ0FBQztBQUNwQyxVQUFJLE9BQU8sV0FBVyxTQUFVLFFBQU87QUFBQSxJQUN6QyxRQUFRO0FBQUEsSUFBZ0M7QUFBQSxFQUMxQztBQUNBLFNBQU8sRUFBRSxRQUFRLGtCQUFrQixJQUFJO0FBQ3pDO0FBRUEsU0FBUyxRQUFRLElBQW9CO0FBQ25DLFFBQU0sSUFBSSwwQ0FBMEMsS0FBSyxFQUFFO0FBQzNELFNBQU8sSUFBSSxLQUFLLElBQUksQ0FBQyxFQUFFLENBQUMsR0FBSSxDQUFDLEVBQUUsQ0FBQyxJQUFLLEdBQUcsQ0FBQyxFQUFFLENBQUMsR0FBSSxDQUFDLEVBQUUsQ0FBQyxHQUFJLENBQUMsRUFBRSxDQUFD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UztBQUN4QyxTQUFLLE9BQU8sSUFBSSxFQUFFLEVBQUU7QUFDcEIsU0FBSyxPQUFPO0FBQ1osUUFBSSxTQUFTO0FBQ2IsUUFBSTtBQUNGLGVBQVMsTUFBTSxXQUFXLEtBQUssT0FBTyxpQkFBaUIsR0FBRyxhQUFhLEdBQUcsRUFBRSxTQUFTLFVBQVUsRUFBRSxPQUFPLEtBQUssS0FBSyxDQUFDLENBQUM7QUFDcEgsWUFBTSxLQUFLLE1BQU0sS0FBSyxHQUFHLEVBQUUsUUFBUSxZQUFZLE9BQU8sQ0FBQztBQUFBLElBQ3pELFNBQVMsR0FBRztBQUVWLDBCQUFHLE9BQU8sU0FBUyxTQUFTLE1BQU0seUNBQXlDLFFBQVEsQ0FBQyxDQUFDLEtBQUssUUFBUSxDQUFDLEdBQUcsRUFBRSxNQUFNLFFBQVEsQ0FBQztBQUFBLElBQ3pILFVBQUU7QUFDQSxXQUFLLE9BQU8sT0FBTyxFQUFFLEVBQUU7QUFDdkIsWUFBTSxLQUFLLE9BQU87QUFDbEIsV0FBSyxPQUFPO0FBQUEsSUFDZDtBQUFBLEVBQ0Y7QUFBQSxFQUVBLE1BQU0sUUFBUSxHQUEwQjtBQUN0QyxRQUFJLEtBQUssT0FBTyxJQUFJLEVBQUUsRUFBRSxLQUFLLEVBQUUsUUFBUztBQUN4QyxRQUFJO0FBQ0YsWUFBTSxLQUFLLE1BQU0sS0FBSyxHQUFHLEVBQUUsUUFBUSxZQUFZLENBQUM7QUFBQSxJQUNsRCxTQUFTLEdBQUc7QUFDViwwQkFBRyxPQUFPLGlDQUFpQyxRQUFRLENBQUMsQ0FBQyxJQUFJLEVBQUUsTUFBTSxRQUFRLENBQUM7QUFBQSxJQUM1RTtBQUNBLFVBQU0sS0FBSyxPQUFPO0FBQUEsRUFDcEI7QUFBQTtBQUFBLEVBR0EsTUFBTSxXQUFXLElBQThCO0FBQzdDLFVBQU0sUUFBUSxLQUFLLE9BQU8saUJBQWlCO0FBQzNDLFFBQUksT0FBTyxPQUFPLGVBQWUsV0FBWSxRQUFPO0FBQ3BELFdBQU8sQ0FBQyxDQUFFLE1BQU0sTUFBTSxXQUFXLEVBQUU7QUFBQSxFQUNyQztBQUFBLEVBRUEsTUFBTSxZQUFZLElBQTJCO0FBQzNDLFVBQU0sV0FBVyxLQUFLLE9BQU8sZUFBZTtBQUM1QyxVQUFNLFNBQVMsT0FBTyxVQUFVLGtCQUFrQixjQUFlLE1BQU0sU0FBUyxjQUFjLEVBQUUsRUFBRSxNQUFNLE1BQU0sSUFBSTtBQUNsSCxRQUFJLENBQUMsT0FBUSxxQkFBRyxPQUFPLHNEQUFzRCxFQUFFLE1BQU0sUUFBUSxDQUFDO0FBQUEsRUFDaEc7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X25vZGVfcGF0aCIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIl0KfQo=
