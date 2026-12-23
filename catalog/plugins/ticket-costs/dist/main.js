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
  default: () => TicketCostsPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian2 = require("obsidian");

// src/costs.ts
var STARTED = /^(\S+) (?:\[[^\]]*\] )?Started a (?:design )?session\b.*?\(session ([^)\s]+)\)/;
function sessionStarts(t) {
  const out = [];
  for (const line of t.log) {
    const m = STARTED.exec(line);
    if (m) out.push({ session: m[2], at: Date.parse(m[1]) || 0 });
  }
  for (const session of [t.prepSession, t.session]) {
    if (session && !out.some((s) => s.session === session)) out.push({ session, at: Date.parse(t.created) || 0 });
  }
  return out;
}
function owners(tickets) {
  const bySession = /* @__PURE__ */ new Map();
  const lastStart = /* @__PURE__ */ new Map();
  for (const t of tickets) {
    for (const { session, at } of sessionStarts(t)) {
      const starts = bySession.get(session);
      if (starts) starts.push({ ticket: t.id, at });
      else bySession.set(session, [{ ticket: t.id, at }]);
      lastStart.set(t.id, Math.max(lastStart.get(t.id) ?? 0, at));
    }
  }
  for (const starts of bySession.values()) starts.sort((a, b) => a.at - b.at);
  return { bySession, lastStart };
}
function ownerAt(starts, ts) {
  let i = starts.length - 1;
  while (i > 0 && starts[i].at > ts) i--;
  return starts[i].ticket;
}
function ticketCosts(tickets, calls) {
  const { bySession, lastStart } = owners(tickets);
  const sums = /* @__PURE__ */ new Map();
  for (const c of calls) {
    const starts = c.sessionId ? bySession.get(c.sessionId) : void 0;
    if (!starts) continue;
    const id = starts.length === 1 ? starts[0].ticket : ownerAt(starts, c.ts);
    let sum = sums.get(id);
    if (!sum) sums.set(id, sum = { models: /* @__PURE__ */ new Map(), last: 0 });
    let m = sum.models.get(c.model);
    if (!m) sum.models.set(c.model, m = { model: c.model, calls: 0, costUsd: 0, priced: false, own: 0, ownCalls: 0 });
    const cost = c.costUsd ?? 0;
    m.calls++;
    m.costUsd += cost;
    if (c.origin !== "subagent") {
      m.own += cost;
      m.ownCalls++;
    }
    if (c.costUsd !== null) m.priced = true;
    if (c.ts > sum.last) sum.last = c.ts;
  }
  const out = [];
  for (const t of tickets) {
    const started = lastStart.get(t.id);
    if (started === void 0) continue;
    const sum = sums.get(t.id);
    const models = [...sum?.models.values() ?? []];
    const main = models.reduce(
      (a, b) => !a || b.own > a.own || b.own === a.own && b.ownCalls > a.ownCalls ? b : a,
      void 0
    );
    const costUsd = models.some((m) => m.priced) ? models.reduce((n, m) => n + m.costUsd, 0) : null;
    out.push({
      id: t.id,
      title: t.title,
      costUsd,
      model: main?.model ?? "",
      models: models.map(({ model, calls: n, costUsd: usd, priced }) => ({ model, calls: n, costUsd: usd, priced })).sort((a, b) => b.costUsd - a.costUsd),
      ...t.harness ? { harness: t.harness } : {},
      last: Math.max(sum?.last ?? 0, started)
    });
  }
  return out.sort((a, b) => (b.costUsd ?? -1) - (a.costUsd ?? -1) || b.last - a.last);
}

// src/source.ts
var EVERY = 3e3;
var CostSource = class {
  constructor(getPlugin, changed, wanted = () => true) {
    this.getPlugin = getPlugin;
    this.changed = changed;
    this.wanted = wanted;
  }
  getPlugin;
  changed;
  wanted;
  status = { kind: "loading" };
  costs = [];
  ledger = null;
  off = null;
  timer;
  lastRead = -Infinity;
  drawn = "";
  findLedger() {
    const l = this.getPlugin("core-usage")?.ledger;
    return typeof l?.all === "function" && typeof l.whenReady === "function" && typeof l.onChange === "function" ? l : null;
  }
  findQueue() {
    const q = this.getPlugin("core-work-queue");
    return Array.isArray(q?.snapshot?.tickets) ? q : null;
  }
  /** Follows the Usage plugin that is running now. Cheap: called on a timer, so a plugin turned on or off is noticed. */
  check() {
    const ledger = this.findLedger();
    if (ledger !== this.ledger) {
      this.off?.();
      this.ledger = ledger;
      this.off = ledger?.onChange(() => this.schedule()) ?? null;
      void ledger?.whenReady().then(() => this.schedule(), () => this.schedule());
      this.schedule();
    } else if (this.status.kind === "missing" !== (!ledger || !this.findQueue())) this.schedule();
  }
  /** Reads soon: at once, or when `EVERY` has passed since the last reading. */
  schedule() {
    if (this.timer !== void 0 || !this.wanted()) return;
    this.timer = setTimeout(() => {
      this.timer = void 0;
      this.read();
    }, Math.max(0, this.lastRead + EVERY - Date.now()));
  }
  read() {
    this.lastRead = Date.now();
    const queue = this.findQueue();
    const ledger = this.findLedger();
    try {
      this.status = this.statusOf(ledger, queue);
      if (this.status.kind === "ready") this.costs = this.match(ledger, queue);
    } catch (e) {
      this.status = { kind: "error", text: `Could not read the costs: ${e instanceof Error ? e.message : String(e)}` };
    }
    const now = JSON.stringify([this.status, this.status.kind === "ready" ? this.costs : 0]);
    if (now === this.drawn) return;
    this.drawn = now;
    this.changed();
  }
  statusOf(ledger, queue) {
    const plugins = [...ledger ? [] : ["Usage"], ...queue ? [] : ["Work queue"]];
    if (plugins.length) return { kind: "missing", plugins };
    if (ledger.status === "loading" || ledger.importing && !ledger.all().length) return { kind: "loading" };
    if (ledger.status === "failed") return { kind: "error", text: `Could not read Usage: ${ledger.loadError ?? "unknown error"}` };
    return { kind: "ready" };
  }
  /** Matched against the whole queue, so a session shared with another project's ticket is split, then cut to this vault's. */
  match(ledger, queue) {
    const { tickets, all } = queue.snapshot;
    const costs = ticketCosts(Array.isArray(all) && all.length ? all : tickets, ledger.all());
    const mine = new Set(tickets.map((t) => t.id));
    return costs.filter((c) => mine.has(c.id));
  }
  /** Tries again after an error: a ledger that failed to load reads its files again. */
  retry() {
    if (this.ledger?.status === "failed") void this.ledger.reload?.();
    this.schedule();
  }
  async openTicket(id) {
    const queue = this.findQueue();
    return typeof queue?.openTicket === "function" && !!await queue.openTicket(id).catch(() => false);
  }
  stop() {
    this.off?.();
    this.off = null;
    this.ledger = null;
    clearTimeout(this.timer);
    this.timer = void 0;
  }
};

// src/summary.ts
var PERIODS = [
  { value: "7", text: "Last 7 days" },
  { value: "30", text: "Last 30 days" },
  { value: "all", text: "All" }
];
var isPeriod = (v) => PERIODS.some((p) => p.value === v);
var DAY = 864e5;
var DASH = "\u2013";
function inPeriod(costs, period, now) {
  return period === "all" ? [...costs] : costs.filter((c) => c.last >= now - Number(period) * DAY);
}
function median(values) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
function totals(costs) {
  const known = costs.flatMap((c) => c.costUsd === null ? [] : [c.costUsd]);
  return {
    tickets: costs.length,
    unknown: costs.length - known.length,
    total: known.length ? known.reduce((a, b) => a + b, 0) : null,
    typical: median(known)
  };
}
function byModel(costs) {
  const groups = /* @__PURE__ */ new Map();
  for (const c of costs) {
    if (!c.model) continue;
    const name = modelName(c.model);
    const group = groups.get(name);
    if (group) group.push(c);
    else groups.set(name, [c]);
  }
  return [...groups].map(([name, list]) => ({ name, models: [...new Set(list.map((c) => c.model))].sort(), ...totals(list) })).sort((a, b) => (b.total ?? -1) - (a.total ?? -1) || b.tickets - a.tickets);
}
function modelName(model) {
  const family = /(?:^|\/)claude-(?:\d[\d.-]*-)?([a-z]+)/.exec(model)?.[1];
  return family ? family[0].toUpperCase() + family.slice(1) : model;
}
var HARNESSES = { agy: "Antigravity", codex: "Codex", opencode: "OpenCode" };
function ranOn(c) {
  if (c.model) return modelName(c.model);
  return c.harness ? HARNESSES[c.harness] ?? c.harness : "";
}
var cents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
var whole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
function money(usd, short = false) {
  if (usd === null) return DASH;
  if (usd > 0 && usd < 5e-3) return "<$0.01";
  return (short && usd >= 99.995 ? whole : cents).format(usd);
}
var count = (n, one) => `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;
function costDetail(c) {
  if (!c.models.length) return "Usage has no calls from this ticket\u2019s sessions.";
  const lines = c.models.map((m) => `${m.model}: ${m.priced ? money(m.costUsd) : "no known price"}, ${count(m.calls, "call")}`);
  return lines.join("\n");
}
function unknownNote(t) {
  return t.unknown ? `${count(t.unknown, "ticket")} ${t.unknown === 1 ? "has" : "have"} no known cost.` : "";
}

// src/view.ts
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");
var VIEW_TYPE = "ticket-costs";
var TicketCostsView = class extends import_obsidian.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
  }
  host;
  page = "tickets";
  topEl = null;
  bodyEl = null;
  /** What the body shows now, and how far each of the two pages was scrolled. */
  drawn = null;
  scrolls = { tickets: 0, models: 0 };
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "Ticket costs";
  }
  getIcon() {
    return "circle-dollar-sign";
  }
  getState() {
    return { page: this.page };
  }
  async setState(state, result) {
    this.page = state?.page === "models" ? "models" : "tickets";
    this.draw();
    result.history = true;
    await super.setState(state, result);
  }
  async onOpen() {
    this.drawn = null;
    this.contentEl.empty();
    this.contentEl.addClass("ticket-costs-view");
    this.topEl = this.contentEl.createDiv({ cls: "ticket-costs-top" });
    this.bodyEl = this.contentEl.createDiv({ cls: "ticket-costs-body" });
    this.draw();
    this.host.opened();
  }
  async onClose() {
    this.topEl = this.bodyEl = null;
  }
  draw() {
    const { topEl: top, bodyEl: body } = this;
    if (!top || !body) return;
    const { period } = this.host;
    if (this.drawn) this.scrolls[this.drawn.page] = body.scrollTop;
    if (this.drawn && this.drawn.period !== period) this.scrolls = { tickets: 0, models: 0 };
    if (this.drawn?.page !== this.page || this.drawn.period !== period) this.drawTop(top);
    this.drawn = { page: this.page, period };
    body.empty();
    this.drawBody(body);
    body.scrollTop = this.scrolls[this.page];
  }
  drawTop(top) {
    top.empty();
    const bar = import_helenite.ui.toolbar(top, { label: "Ticket costs" });
    import_helenite.ui.segmented(bar, {
      ariaLabel: "Group by",
      value: this.page,
      options: [{ value: "tickets", text: "Tickets" }, { value: "models", text: "Models" }],
      onChange: (page) => {
        if (page !== this.page) void this.leaf.setViewState({ type: VIEW_TYPE, state: { page } });
      }
    });
    import_helenite.ui.dropdown(bar, {
      label: "Period",
      compact: true,
      value: this.host.period,
      options: PERIODS.map((p) => ({ ...p })),
      onChange: (period) => void this.host.setPeriod(period)
    });
  }
  drawBody(body) {
    const { status } = this.host.source;
    if (status.kind === "loading") return void import_helenite.ui.loadingState(body);
    if (status.kind === "error") return void import_helenite.ui.errorState(body, status.text, () => this.host.source.retry());
    if (status.kind === "missing") {
      const names = status.plugins.join(" and ");
      return void import_helenite.ui.emptyState(body, `Ticket costs needs the ${names} plugin${status.plugins.length > 1 ? "s" : ""}. Turn ${status.plugins.length > 1 ? "them" : "it"} on in Settings.`);
    }
    const costs = inPeriod(this.host.source.costs, this.host.period, Date.now());
    const sum = totals(costs);
    if (sum.total === null) return void import_helenite.ui.emptyState(body, "No ticket has a cost in this period.");
    const left = unknownNote(sum);
    import_helenite.ui.statTiles(body, [
      { value: money(sum.total, true), label: "Total", title: [money(sum.total), left].filter(Boolean).join("\n") },
      { value: sum.tickets.toLocaleString("en-US"), label: "Tickets", title: left || void 0 },
      { value: money(sum.typical, true), label: "Typical ticket", title: "The middle ticket: half cost more, half cost less." }
    ]);
    if (this.page === "models") this.drawModels(body, byModel(costs));
    else this.drawTickets(body, costs);
    body.createDiv({ cls: "ticket-costs-foot" }, (el) => void import_helenite.ui.statusText(el, "At API list prices, not what your plan charges."));
  }
  drawTickets(body, costs) {
    const most = costs[0]?.costUsd || 1;
    import_helenite.ui.table(body, {
      rows: costs,
      columns: [
        {
          key: "ticket",
          title: "Ticket",
          truncate: true,
          cell: (c, td) => {
            td.createDiv({ cls: "ticket-costs-title", text: c.title });
            if (c.costUsd !== null) import_helenite.ui.meter(td, { layout: "bar", tone: "accent", label: c.title, value: c.costUsd / most * 100, text: money(c.costUsd) });
            import_helenite.ui.statusText(td, [c.id, ranOn(c)].filter(Boolean).join(" \xB7 "));
            (0, import_obsidian.setTooltip)(td, c.title);
            this.keyboard(td.parentElement, c);
          }
        },
        {
          key: "cost",
          title: "Cost",
          fit: true,
          align: "end",
          cell: (c, td) => {
            (0, import_obsidian.setTooltip)(td, costDetail(c));
            return money(c.costUsd);
          }
        }
      ],
      onRowClick: (c) => void this.openTicket(c.id)
    });
  }
  keyboard(row, c) {
    row.addClass("ticket-costs-row");
    row.tabIndex = 0;
    row.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.target !== row) return;
      e.preventDefault();
      void this.openTicket(c.id);
    });
  }
  drawModels(body, rows) {
    const figure = (key, title) => ({ key, title, fit: true, align: "end", cell: (r) => money(r[key]) });
    import_helenite.ui.table(body, {
      rows,
      columns: [
        {
          key: "model",
          title: "Model",
          truncate: true,
          cell: (r, td) => {
            (0, import_obsidian.setTooltip)(td, r.models.join("\n"));
            return r.name;
          }
        },
        { key: "tickets", title: "Tickets", fit: true, align: "end", cell: (r) => r.tickets.toLocaleString("en-US") },
        figure("typical", "Typical"),
        figure("total", "Total")
      ]
    });
  }
  async openTicket(id) {
    if (!await this.host.source.openTicket(id)) import_helenite.ui.notice(`Could not open ${id} in the work queue.`, { kind: "error" });
  }
};

// src/main.ts
var TicketCostsPlugin = class extends import_obsidian2.Plugin {
  /** Remembered. */
  period = "7";
  source;
  async onload() {
    const data = await this.loadData();
    if (isPeriod(data?.period)) this.period = data.period;
    this.source = new CostSource(
      (id) => this.app.plugins?.getPlugin?.(id),
      () => this.redraw(),
      () => this.views().length > 0
    );
    this.register(() => this.source.stop());
    this.registerView(VIEW_TYPE, (leaf) => new TicketCostsView(leaf, this));
    this.addCommand({ id: "open", name: "Show", icon: "circle-dollar-sign", callback: () => void this.openView() });
    this.registerEvent(this.app.workspace.on("work-queue:changed", () => this.source.schedule()));
    this.registerInterval(window.setInterval(() => this.views().length && this.source.check(), 5e3));
  }
  views() {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE).flatMap((l) => l.view instanceof TicketCostsView ? [l.view] : []);
  }
  /** A view opened: the first one starts the reading, once every plugin has had its turn to load. */
  opened() {
    this.app.workspace.onLayoutReady(() => {
      this.source.check();
      this.source.schedule();
    });
  }
  redraw() {
    for (const view of this.views()) view.draw();
  }
  async setPeriod(period) {
    this.period = period;
    this.redraw();
    await this.saveData({ period });
  }
  async openView() {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(VIEW_TYPE)[0];
    const leaf = existing ?? workspace.getLeaf("tab");
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await workspace.revealLeaf(leaf);
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2Nvc3RzLnRzIiwgIi4uL3NyYy9zb3VyY2UudHMiLCAiLi4vc3JjL3N1bW1hcnkudHMiLCAiLi4vc3JjL3ZpZXcudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFRpY2tldCBjb3N0czogd2hhdCBlYWNoIHdvcmsgcXVldWUgdGlja2V0IGNvc3QsIGFuZCB3aGF0IGEgdHlwaWNhbCBvbmUgY29zdHMgb24gZWFjaCBtb2RlbC5cbmltcG9ydCB7IFBsdWdpbiwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgQ29zdFNvdXJjZSB9IGZyb20gJy4vc291cmNlJztcbmltcG9ydCB7IGlzUGVyaW9kLCB0eXBlIFBlcmlvZCB9IGZyb20gJy4vc3VtbWFyeSc7XG5pbXBvcnQgeyBUaWNrZXRDb3N0c1ZpZXcsIFZJRVdfVFlQRSwgdHlwZSBDb3N0c0hvc3QgfSBmcm9tICcuL3ZpZXcnO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBUaWNrZXRDb3N0c1BsdWdpbiBleHRlbmRzIFBsdWdpbiBpbXBsZW1lbnRzIENvc3RzSG9zdCB7XG4gIC8qKiBSZW1lbWJlcmVkLiAqL1xuICBwZXJpb2Q6IFBlcmlvZCA9ICc3JztcbiAgc291cmNlITogQ29zdFNvdXJjZTtcblxuICBhc3luYyBvbmxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZGF0YSA9IChhd2FpdCB0aGlzLmxvYWREYXRhKCkpIGFzIHsgcGVyaW9kPzogdW5rbm93biB9IHwgbnVsbDtcbiAgICBpZiAoaXNQZXJpb2QoZGF0YT8ucGVyaW9kKSkgdGhpcy5wZXJpb2QgPSBkYXRhLnBlcmlvZDtcbiAgICB0aGlzLnNvdXJjZSA9IG5ldyBDb3N0U291cmNlKFxuICAgICAgKGlkKSA9PiAodGhpcy5hcHAgYXMgYW55KS5wbHVnaW5zPy5nZXRQbHVnaW4/LihpZCksXG4gICAgICAoKSA9PiB0aGlzLnJlZHJhdygpLFxuICAgICAgKCkgPT4gdGhpcy52aWV3cygpLmxlbmd0aCA+IDAsXG4gICAgKTtcbiAgICB0aGlzLnJlZ2lzdGVyKCgpID0+IHRoaXMuc291cmNlLnN0b3AoKSk7XG4gICAgdGhpcy5yZWdpc3RlclZpZXcoVklFV19UWVBFLCAobGVhZjogV29ya3NwYWNlTGVhZikgPT4gbmV3IFRpY2tldENvc3RzVmlldyhsZWFmLCB0aGlzKSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdvcGVuJywgbmFtZTogJ1Nob3cnLCBpY29uOiAnY2lyY2xlLWRvbGxhci1zaWduJywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldygpIH0pO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCgodGhpcy5hcHAud29ya3NwYWNlIGFzIGFueSkub24oJ3dvcmstcXVldWU6Y2hhbmdlZCcsICgpID0+IHRoaXMuc291cmNlLnNjaGVkdWxlKCkpKTtcbiAgICB0aGlzLnJlZ2lzdGVySW50ZXJ2YWwod2luZG93LnNldEludGVydmFsKCgpID0+IHRoaXMudmlld3MoKS5sZW5ndGggJiYgdGhpcy5zb3VyY2UuY2hlY2soKSwgNTAwMCkpO1xuICB9XG5cbiAgcHJpdmF0ZSB2aWV3cygpOiBUaWNrZXRDb3N0c1ZpZXdbXSB7XG4gICAgcmV0dXJuIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19UWVBFKS5mbGF0TWFwKChsKSA9PiAobC52aWV3IGluc3RhbmNlb2YgVGlja2V0Q29zdHNWaWV3ID8gW2wudmlld10gOiBbXSkpO1xuICB9XG5cbiAgLyoqIEEgdmlldyBvcGVuZWQ6IHRoZSBmaXJzdCBvbmUgc3RhcnRzIHRoZSByZWFkaW5nLCBvbmNlIGV2ZXJ5IHBsdWdpbiBoYXMgaGFkIGl0cyB0dXJuIHRvIGxvYWQuICovXG4gIG9wZW5lZCgpOiB2b2lkIHtcbiAgICB0aGlzLmFwcC53b3Jrc3BhY2Uub25MYXlvdXRSZWFkeSgoKSA9PiB7XG4gICAgICB0aGlzLnNvdXJjZS5jaGVjaygpO1xuICAgICAgdGhpcy5zb3VyY2Uuc2NoZWR1bGUoKTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgcmVkcmF3KCk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgdmlldyBvZiB0aGlzLnZpZXdzKCkpIHZpZXcuZHJhdygpO1xuICB9XG5cbiAgYXN5bmMgc2V0UGVyaW9kKHBlcmlvZDogUGVyaW9kKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5wZXJpb2QgPSBwZXJpb2Q7XG4gICAgdGhpcy5yZWRyYXcoKTtcbiAgICBhd2FpdCB0aGlzLnNhdmVEYXRhKHsgcGVyaW9kIH0pO1xuICB9XG5cbiAgYXN5bmMgb3BlblZpZXcoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgeyB3b3Jrc3BhY2UgfSA9IHRoaXMuYXBwO1xuICAgIGNvbnN0IGV4aXN0aW5nID0gd29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpWzBdO1xuICAgIGNvbnN0IGxlYWYgPSBleGlzdGluZyA/PyB3b3Jrc3BhY2UuZ2V0TGVhZigndGFiJyk7XG4gICAgaWYgKCFleGlzdGluZykgYXdhaXQgbGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1RZUEUsIGFjdGl2ZTogdHJ1ZSB9KTtcbiAgICBhd2FpdCB3b3Jrc3BhY2UucmV2ZWFsTGVhZihsZWFmKTtcbiAgfVxufVxuIiwgIi8vIFdoYXQgZWFjaCB0aWNrZXQgY29zdDogdGhlIG1vZGVsIGNhbGxzIG9mIHRoZSBVc2FnZSBsZWRnZXIsIG1hdGNoZWQgdG8gdGlja2V0cyBieSB0aGUgc2Vzc2lvbnMgdGhhdCB3b3JrZWQgdGhlbS5cbi8vIFB1cmU6IHRoZSBwbHVnaW4gcmVhZHMgdGhlIHR3bywgdGhlIHZpZXcgZHJhd3MgdGhlIHJlc3VsdC5cblxuLyoqIFRoZSBwYXJ0IG9mIGEgcXVldWUgdGlja2V0IHRoZSBtYXRjaGluZyByZWFkcy4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQ29zdFRpY2tldCB7XG4gIGlkOiBzdHJpbmc7XG4gIHRpdGxlOiBzdHJpbmc7XG4gIGNyZWF0ZWQ6IHN0cmluZztcbiAgaGFybmVzcz86IHN0cmluZztcbiAgc2Vzc2lvbj86IHN0cmluZztcbiAgcHJlcFNlc3Npb24/OiBzdHJpbmc7XG4gIGxvZzogcmVhZG9ubHkgc3RyaW5nW107XG59XG5cbi8qKiBUaGUgcGFydCBvZiBhIFVzYWdlIGxlZGdlciBldmVudCB0aGUgbWF0Y2hpbmcgcmVhZHMuICovXG5leHBvcnQgaW50ZXJmYWNlIENvc3RDYWxsIHtcbiAgdHM6IG51bWJlcjtcbiAgbW9kZWw6IHN0cmluZztcbiAgLyoqIG51bGwgd2hlbiB0aGUgbW9kZWwgaGFzIG5vIGtub3duIHByaWNlLiAqL1xuICBjb3N0VXNkOiBudW1iZXIgfCBudWxsO1xuICBvcmlnaW4/OiBzdHJpbmc7XG4gIHNlc3Npb25JZD86IHN0cmluZztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBNb2RlbENvc3Qge1xuICBtb2RlbDogc3RyaW5nO1xuICBjYWxsczogbnVtYmVyO1xuICBjb3N0VXNkOiBudW1iZXI7XG4gIC8qKiBXaGV0aGVyIGFueSBvZiBpdHMgY2FsbHMgaGFzIGEga25vd24gcHJpY2UuICovXG4gIHByaWNlZDogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBUaWNrZXRDb3N0IHtcbiAgaWQ6IHN0cmluZztcbiAgdGl0bGU6IHN0cmluZztcbiAgLyoqIG51bGwgd2hlbiBubyBjYWxsIG9mIGl0IGhhcyBhIGtub3duIHByaWNlLiAqL1xuICBjb3N0VXNkOiBudW1iZXIgfCBudWxsO1xuICAvKiogVGhlIG1vZGVsIGl0IHJhbiBvbjogdGhlIG9uZSBpdHMgb3duIHNlc3Npb25zIHNwZW50IG1vc3Qgb24uIEVtcHR5IHdoZW4gbm8gY2FsbCB3YXMgZm91bmQuICovXG4gIG1vZGVsOiBzdHJpbmc7XG4gIC8qKiBFdmVyeSBtb2RlbCBpdCB1c2VkLCBzdWJhZ2VudHMgaW5jbHVkZWQsIHRoZSBtb3N0IGV4cGVuc2l2ZSBmaXJzdC4gKi9cbiAgbW9kZWxzOiBNb2RlbENvc3RbXTtcbiAgLyoqIFRoZSBoYXJuZXNzIHRoZSB0aWNrZXQgd2FzIGdpdmVuIHRvLCB3aGVuIGl0IGlzIG5vdCBDbGF1ZGUgQ29kZS4gKi9cbiAgaGFybmVzcz86IHN0cmluZztcbiAgLyoqIFdoZW4gaXQgd2FzIGxhc3Qgd29ya2VkIG9uIChlcG9jaCBtcykuICovXG4gIGxhc3Q6IG51bWJlcjtcbn1cblxuaW50ZXJmYWNlIFN0YXJ0IHtcbiAgdGlja2V0OiBzdHJpbmc7XG4gIGF0OiBudW1iZXI7XG59XG5cbmNvbnN0IFNUQVJURUQgPSAvXihcXFMrKSAoPzpcXFtbXlxcXV0qXFxdICk/U3RhcnRlZCBhICg/OmRlc2lnbiApP3Nlc3Npb25cXGIuKj9cXChzZXNzaW9uIChbXilcXHNdKylcXCkvO1xuXG4vKiogVGhlIHNlc3Npb25zIHRoYXQgZGVzaWduZWQgb3Igd29ya2VkIGEgdGlja2V0LCBlYWNoIHdpdGggd2hlbiBpdCBzdGFydGVkIG9uIGl0IChlcG9jaCBtcykuICovXG5leHBvcnQgZnVuY3Rpb24gc2Vzc2lvblN0YXJ0cyh0OiBDb3N0VGlja2V0KTogeyBzZXNzaW9uOiBzdHJpbmc7IGF0OiBudW1iZXIgfVtdIHtcbiAgY29uc3Qgb3V0OiB7IHNlc3Npb246IHN0cmluZzsgYXQ6IG51bWJlciB9W10gPSBbXTtcbiAgZm9yIChjb25zdCBsaW5lIG9mIHQubG9nKSB7XG4gICAgY29uc3QgbSA9IFNUQVJURUQuZXhlYyhsaW5lKTtcbiAgICBpZiAobSkgb3V0LnB1c2goeyBzZXNzaW9uOiBtWzJdISwgYXQ6IERhdGUucGFyc2UobVsxXSEpIHx8IDAgfSk7XG4gIH1cbiAgLy8gQSBsb2cgdGhhdCBsb3N0IGl0cyBsaW5lLCBvciBuZXZlciBoYWQgb25lOiB0aGUgc2Vzc2lvbiBpcyBrbm93biwgYnV0IG9ubHkgdGhlIHRpY2tldCdzIG93biBhZ2Ugc2F5cyB3aGVuLlxuICBmb3IgKGNvbnN0IHNlc3Npb24gb2YgW3QucHJlcFNlc3Npb24sIHQuc2Vzc2lvbl0pIHtcbiAgICBpZiAoc2Vzc2lvbiAmJiAhb3V0LnNvbWUoKHMpID0+IHMuc2Vzc2lvbiA9PT0gc2Vzc2lvbikpIG91dC5wdXNoKHsgc2Vzc2lvbiwgYXQ6IERhdGUucGFyc2UodC5jcmVhdGVkKSB8fCAwIH0pO1xuICB9XG4gIHJldHVybiBvdXQ7XG59XG5cbi8qKiBXaG8gYSBzZXNzaW9uIHdhcyB3b3JraW5nIGZvcjogaXRzIHRpY2tldHMgYnkgc3RhcnQsIHRoZSBlYXJsaWVzdCBmaXJzdC4gKi9cbmZ1bmN0aW9uIG93bmVycyh0aWNrZXRzOiByZWFkb25seSBDb3N0VGlja2V0W10pOiB7IGJ5U2Vzc2lvbjogTWFwPHN0cmluZywgU3RhcnRbXT47IGxhc3RTdGFydDogTWFwPHN0cmluZywgbnVtYmVyPiB9IHtcbiAgY29uc3QgYnlTZXNzaW9uID0gbmV3IE1hcDxzdHJpbmcsIFN0YXJ0W10+KCk7XG4gIGNvbnN0IGxhc3RTdGFydCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG4gIGZvciAoY29uc3QgdCBvZiB0aWNrZXRzKSB7XG4gICAgZm9yIChjb25zdCB7IHNlc3Npb24sIGF0IH0gb2Ygc2Vzc2lvblN0YXJ0cyh0KSkge1xuICAgICAgY29uc3Qgc3RhcnRzID0gYnlTZXNzaW9uLmdldChzZXNzaW9uKTtcbiAgICAgIGlmIChzdGFydHMpIHN0YXJ0cy5wdXNoKHsgdGlja2V0OiB0LmlkLCBhdCB9KTtcbiAgICAgIGVsc2UgYnlTZXNzaW9uLnNldChzZXNzaW9uLCBbeyB0aWNrZXQ6IHQuaWQsIGF0IH1dKTtcbiAgICAgIGxhc3RTdGFydC5zZXQodC5pZCwgTWF0aC5tYXgobGFzdFN0YXJ0LmdldCh0LmlkKSA/PyAwLCBhdCkpO1xuICAgIH1cbiAgfVxuICBmb3IgKGNvbnN0IHN0YXJ0cyBvZiBieVNlc3Npb24udmFsdWVzKCkpIHN0YXJ0cy5zb3J0KChhLCBiKSA9PiBhLmF0IC0gYi5hdCk7XG4gIHJldHVybiB7IGJ5U2Vzc2lvbiwgbGFzdFN0YXJ0IH07XG59XG5cbi8qKiBUaGUgb25lIHRpY2tldCBhIGNhbGwgYmVsb25ncyB0bzogdGhlIGxhc3QgaXRzIHNlc3Npb24gaGFkIHN0YXJ0ZWQgYnkgdGhlbi4gQSBjYWxsIGZyb20gYmVmb3JlIHRoZSBmaXJzdCBzdGFydCAodGhlXG4gKiAgc2Vzc2lvbiBvcGVucyBqdXN0IGJlZm9yZSB0aGUgcXVldWUgd3JpdGVzIHRoZSBsaW5lKSBnb2VzIHRvIHRoZSBmaXJzdC4gKi9cbmZ1bmN0aW9uIG93bmVyQXQoc3RhcnRzOiByZWFkb25seSBTdGFydFtdLCB0czogbnVtYmVyKTogc3RyaW5nIHtcbiAgbGV0IGkgPSBzdGFydHMubGVuZ3RoIC0gMTtcbiAgd2hpbGUgKGkgPiAwICYmIHN0YXJ0c1tpXSEuYXQgPiB0cykgaS0tO1xuICByZXR1cm4gc3RhcnRzW2ldIS50aWNrZXQ7XG59XG5cbmludGVyZmFjZSBTdW0ge1xuICBtb2RlbHM6IE1hcDxzdHJpbmcsIE1vZGVsQ29zdCAmIHsgb3duOiBudW1iZXI7IG93bkNhbGxzOiBudW1iZXIgfT47XG4gIGxhc3Q6IG51bWJlcjtcbn1cblxuLyoqIEV2ZXJ5IHRpY2tldCBhIHNlc3Npb24gaGFzIHdvcmtlZCwgd2l0aCBpdHMgY29zdDogdGhlIG1vc3QgZXhwZW5zaXZlIGZpcnN0LCB0aG9zZSB3aXRoIG5vIGtub3duIGNvc3QgbGFzdC4gKi9cbmV4cG9ydCBmdW5jdGlvbiB0aWNrZXRDb3N0cyh0aWNrZXRzOiByZWFkb25seSBDb3N0VGlja2V0W10sIGNhbGxzOiByZWFkb25seSBDb3N0Q2FsbFtdKTogVGlja2V0Q29zdFtdIHtcbiAgY29uc3QgeyBieVNlc3Npb24sIGxhc3RTdGFydCB9ID0gb3duZXJzKHRpY2tldHMpO1xuICBjb25zdCBzdW1zID0gbmV3IE1hcDxzdHJpbmcsIFN1bT4oKTtcbiAgZm9yIChjb25zdCBjIG9mIGNhbGxzKSB7XG4gICAgY29uc3Qgc3RhcnRzID0gYy5zZXNzaW9uSWQgPyBieVNlc3Npb24uZ2V0KGMuc2Vzc2lvbklkKSA6IHVuZGVmaW5lZDtcbiAgICBpZiAoIXN0YXJ0cykgY29udGludWU7XG4gICAgY29uc3QgaWQgPSBzdGFydHMubGVuZ3RoID09PSAxID8gc3RhcnRzWzBdIS50aWNrZXQgOiBvd25lckF0KHN0YXJ0cywgYy50cyk7XG4gICAgbGV0IHN1bSA9IHN1bXMuZ2V0KGlkKTtcbiAgICBpZiAoIXN1bSkgc3Vtcy5zZXQoaWQsIChzdW0gPSB7IG1vZGVsczogbmV3IE1hcCgpLCBsYXN0OiAwIH0pKTtcbiAgICBsZXQgbSA9IHN1bS5tb2RlbHMuZ2V0KGMubW9kZWwpO1xuICAgIGlmICghbSkgc3VtLm1vZGVscy5zZXQoYy5tb2RlbCwgKG0gPSB7IG1vZGVsOiBjLm1vZGVsLCBjYWxsczogMCwgY29zdFVzZDogMCwgcHJpY2VkOiBmYWxzZSwgb3duOiAwLCBvd25DYWxsczogMCB9KSk7XG4gICAgY29uc3QgY29zdCA9IGMuY29zdFVzZCA/PyAwO1xuICAgIG0uY2FsbHMrKztcbiAgICBtLmNvc3RVc2QgKz0gY29zdDtcbiAgICBpZiAoYy5vcmlnaW4gIT09ICdzdWJhZ2VudCcpIHtcbiAgICAgIG0ub3duICs9IGNvc3Q7XG4gICAgICBtLm93bkNhbGxzKys7XG4gICAgfVxuICAgIGlmIChjLmNvc3RVc2QgIT09IG51bGwpIG0ucHJpY2VkID0gdHJ1ZTtcbiAgICBpZiAoYy50cyA+IHN1bS5sYXN0KSBzdW0ubGFzdCA9IGMudHM7XG4gIH1cbiAgY29uc3Qgb3V0OiBUaWNrZXRDb3N0W10gPSBbXTtcbiAgZm9yIChjb25zdCB0IG9mIHRpY2tldHMpIHtcbiAgICBjb25zdCBzdGFydGVkID0gbGFzdFN0YXJ0LmdldCh0LmlkKTtcbiAgICBpZiAoc3RhcnRlZCA9PT0gdW5kZWZpbmVkKSBjb250aW51ZTtcbiAgICBjb25zdCBzdW0gPSBzdW1zLmdldCh0LmlkKTtcbiAgICBjb25zdCBtb2RlbHMgPSBbLi4uKHN1bT8ubW9kZWxzLnZhbHVlcygpID8/IFtdKV07XG4gICAgY29uc3QgbWFpbiA9IG1vZGVscy5yZWR1Y2U8KHR5cGVvZiBtb2RlbHMpW251bWJlcl0gfCB1bmRlZmluZWQ+KFxuICAgICAgKGEsIGIpID0+ICghYSB8fCBiLm93biA+IGEub3duIHx8IChiLm93biA9PT0gYS5vd24gJiYgYi5vd25DYWxscyA+IGEub3duQ2FsbHMpID8gYiA6IGEpLCB1bmRlZmluZWQpO1xuICAgIGNvbnN0IGNvc3RVc2QgPSBtb2RlbHMuc29tZSgobSkgPT4gbS5wcmljZWQpID8gbW9kZWxzLnJlZHVjZSgobiwgbSkgPT4gbiArIG0uY29zdFVzZCwgMCkgOiBudWxsO1xuICAgIG91dC5wdXNoKHtcbiAgICAgIGlkOiB0LmlkLFxuICAgICAgdGl0bGU6IHQudGl0bGUsXG4gICAgICBjb3N0VXNkLFxuICAgICAgbW9kZWw6IG1haW4/Lm1vZGVsID8/ICcnLFxuICAgICAgbW9kZWxzOiBtb2RlbHMubWFwKCh7IG1vZGVsLCBjYWxsczogbiwgY29zdFVzZDogdXNkLCBwcmljZWQgfSkgPT4gKHsgbW9kZWwsIGNhbGxzOiBuLCBjb3N0VXNkOiB1c2QsIHByaWNlZCB9KSkuc29ydCgoYSwgYikgPT4gYi5jb3N0VXNkIC0gYS5jb3N0VXNkKSxcbiAgICAgIC4uLih0Lmhhcm5lc3MgPyB7IGhhcm5lc3M6IHQuaGFybmVzcyB9IDoge30pLFxuICAgICAgbGFzdDogTWF0aC5tYXgoc3VtPy5sYXN0ID8/IDAsIHN0YXJ0ZWQpLFxuICAgIH0pO1xuICB9XG4gIHJldHVybiBvdXQuc29ydCgoYSwgYikgPT4gKGIuY29zdFVzZCA/PyAtMSkgLSAoYS5jb3N0VXNkID8/IC0xKSB8fCBiLmxhc3QgLSBhLmxhc3QpO1xufVxuIiwgIi8vIFJlYWRzIHRoZSBVc2FnZSBhbmQgV29yayBxdWV1ZSBwbHVnaW5zLiBCb3RoIGFyZSBIZWxlbml0ZSdzIG93biBhbmQgbmVpdGhlciBpcyBhIGRvY3VtZW50ZWQgQVBJLCBzbyBldmVyeSBzdGVwIGlzXG4vLyBndWFyZGVkOiB3aXRoIG9uZSBvZmYsIG9yIHNoYXBlZCBkaWZmZXJlbnRseSwgdGhlIHZpZXcgc2F5cyB3aGljaCBpdCBuZWVkcy5cbmltcG9ydCB7IHRpY2tldENvc3RzLCB0eXBlIENvc3RDYWxsLCB0eXBlIENvc3RUaWNrZXQsIHR5cGUgVGlja2V0Q29zdCB9IGZyb20gJy4vY29zdHMnO1xuXG5pbnRlcmZhY2UgTGVkZ2VyIHtcbiAgYWxsKCk6IHJlYWRvbmx5IENvc3RDYWxsW107XG4gIHdoZW5SZWFkeSgpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkNoYW5nZShmbjogKCkgPT4gdm9pZCk6ICgpID0+IHZvaWQ7XG4gIHN0YXR1cz86IHN0cmluZztcbiAgbG9hZEVycm9yPzogc3RyaW5nO1xuICBpbXBvcnRpbmc/OiBib29sZWFuO1xuICByZWxvYWQ/KCk6IFByb21pc2U8dm9pZD47XG59XG5cbmludGVyZmFjZSBRdWV1ZSB7XG4gIHNuYXBzaG90OiB7IHRpY2tldHM6IHJlYWRvbmx5IENvc3RUaWNrZXRbXTsgYWxsPzogcmVhZG9ubHkgQ29zdFRpY2tldFtdIH07XG4gIG9wZW5UaWNrZXQ/KGlkOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+O1xufVxuXG5leHBvcnQgdHlwZSBTdGF0dXMgPVxuICB8IHsga2luZDogJ2xvYWRpbmcnIH1cbiAgfCB7IGtpbmQ6ICdtaXNzaW5nJzsgcGx1Z2luczogc3RyaW5nW10gfVxuICB8IHsga2luZDogJ2Vycm9yJzsgdGV4dDogc3RyaW5nIH1cbiAgfCB7IGtpbmQ6ICdyZWFkeScgfTtcblxuLyoqIFRoZSBsZWFzdCB0aW1lIGJldHdlZW4gdHdvIHJlYWRpbmdzOiBhbiBpbXBvcnQgcmVjb3JkcyBpbiBtYW55IGJhdGNoZXMuICovXG5leHBvcnQgY29uc3QgRVZFUlkgPSAzMDAwO1xuXG5leHBvcnQgY2xhc3MgQ29zdFNvdXJjZSB7XG4gIHN0YXR1czogU3RhdHVzID0geyBraW5kOiAnbG9hZGluZycgfTtcbiAgY29zdHM6IFRpY2tldENvc3RbXSA9IFtdO1xuICBwcml2YXRlIGxlZGdlcjogTGVkZ2VyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgb2ZmOiAoKCkgPT4gdm9pZCkgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0VGltZW91dD4gfCB1bmRlZmluZWQ7XG4gIHByaXZhdGUgbGFzdFJlYWQgPSAtSW5maW5pdHk7XG4gIHByaXZhdGUgZHJhd24gPSAnJztcblxuICBjb25zdHJ1Y3Rvcihwcml2YXRlIGdldFBsdWdpbjogKGlkOiBzdHJpbmcpID0+IGFueSwgcHJpdmF0ZSBjaGFuZ2VkOiAoKSA9PiB2b2lkLCBwcml2YXRlIHdhbnRlZDogKCkgPT4gYm9vbGVhbiA9ICgpID0+IHRydWUpIHt9XG5cbiAgcHJpdmF0ZSBmaW5kTGVkZ2VyKCk6IExlZGdlciB8IG51bGwge1xuICAgIGNvbnN0IGwgPSB0aGlzLmdldFBsdWdpbignY29yZS11c2FnZScpPy5sZWRnZXI7XG4gICAgcmV0dXJuIHR5cGVvZiBsPy5hbGwgPT09ICdmdW5jdGlvbicgJiYgdHlwZW9mIGwud2hlblJlYWR5ID09PSAnZnVuY3Rpb24nICYmIHR5cGVvZiBsLm9uQ2hhbmdlID09PSAnZnVuY3Rpb24nID8gbCA6IG51bGw7XG4gIH1cblxuICBwcml2YXRlIGZpbmRRdWV1ZSgpOiBRdWV1ZSB8IG51bGwge1xuICAgIGNvbnN0IHEgPSB0aGlzLmdldFBsdWdpbignY29yZS13b3JrLXF1ZXVlJyk7XG4gICAgcmV0dXJuIEFycmF5LmlzQXJyYXkocT8uc25hcHNob3Q/LnRpY2tldHMpID8gcSA6IG51bGw7XG4gIH1cblxuICAvKiogRm9sbG93cyB0aGUgVXNhZ2UgcGx1Z2luIHRoYXQgaXMgcnVubmluZyBub3cuIENoZWFwOiBjYWxsZWQgb24gYSB0aW1lciwgc28gYSBwbHVnaW4gdHVybmVkIG9uIG9yIG9mZiBpcyBub3RpY2VkLiAqL1xuICBjaGVjaygpOiB2b2lkIHtcbiAgICBjb25zdCBsZWRnZXIgPSB0aGlzLmZpbmRMZWRnZXIoKTtcbiAgICBpZiAobGVkZ2VyICE9PSB0aGlzLmxlZGdlcikge1xuICAgICAgdGhpcy5vZmY/LigpO1xuICAgICAgdGhpcy5sZWRnZXIgPSBsZWRnZXI7XG4gICAgICB0aGlzLm9mZiA9IGxlZGdlcj8ub25DaGFuZ2UoKCkgPT4gdGhpcy5zY2hlZHVsZSgpKSA/PyBudWxsO1xuICAgICAgdm9pZCBsZWRnZXI/LndoZW5SZWFkeSgpLnRoZW4oKCkgPT4gdGhpcy5zY2hlZHVsZSgpLCAoKSA9PiB0aGlzLnNjaGVkdWxlKCkpO1xuICAgICAgdGhpcy5zY2hlZHVsZSgpO1xuICAgIH0gZWxzZSBpZiAoKHRoaXMuc3RhdHVzLmtpbmQgPT09ICdtaXNzaW5nJykgIT09ICghbGVkZ2VyIHx8ICF0aGlzLmZpbmRRdWV1ZSgpKSkgdGhpcy5zY2hlZHVsZSgpO1xuICB9XG5cbiAgLyoqIFJlYWRzIHNvb246IGF0IG9uY2UsIG9yIHdoZW4gYEVWRVJZYCBoYXMgcGFzc2VkIHNpbmNlIHRoZSBsYXN0IHJlYWRpbmcuICovXG4gIHNjaGVkdWxlKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnRpbWVyICE9PSB1bmRlZmluZWQgfHwgIXRoaXMud2FudGVkKCkpIHJldHVybjtcbiAgICB0aGlzLnRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICB0aGlzLnRpbWVyID0gdW5kZWZpbmVkO1xuICAgICAgdGhpcy5yZWFkKCk7XG4gICAgfSwgTWF0aC5tYXgoMCwgdGhpcy5sYXN0UmVhZCArIEVWRVJZIC0gRGF0ZS5ub3coKSkpO1xuICB9XG5cbiAgcmVhZCgpOiB2b2lkIHtcbiAgICB0aGlzLmxhc3RSZWFkID0gRGF0ZS5ub3coKTtcbiAgICBjb25zdCBxdWV1ZSA9IHRoaXMuZmluZFF1ZXVlKCk7XG4gICAgY29uc3QgbGVkZ2VyID0gdGhpcy5maW5kTGVkZ2VyKCk7XG4gICAgdHJ5IHtcbiAgICAgIHRoaXMuc3RhdHVzID0gdGhpcy5zdGF0dXNPZihsZWRnZXIsIHF1ZXVlKTtcbiAgICAgIGlmICh0aGlzLnN0YXR1cy5raW5kID09PSAncmVhZHknKSB0aGlzLmNvc3RzID0gdGhpcy5tYXRjaChsZWRnZXIhLCBxdWV1ZSEpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIHRoaXMuc3RhdHVzID0geyBraW5kOiAnZXJyb3InLCB0ZXh0OiBgQ291bGQgbm90IHJlYWQgdGhlIGNvc3RzOiAke2UgaW5zdGFuY2VvZiBFcnJvciA/IGUubWVzc2FnZSA6IFN0cmluZyhlKX1gIH07XG4gICAgfVxuICAgIGNvbnN0IG5vdyA9IEpTT04uc3RyaW5naWZ5KFt0aGlzLnN0YXR1cywgdGhpcy5zdGF0dXMua2luZCA9PT0gJ3JlYWR5JyA/IHRoaXMuY29zdHMgOiAwXSk7XG4gICAgaWYgKG5vdyA9PT0gdGhpcy5kcmF3bikgcmV0dXJuO1xuICAgIHRoaXMuZHJhd24gPSBub3c7XG4gICAgdGhpcy5jaGFuZ2VkKCk7XG4gIH1cblxuICBwcml2YXRlIHN0YXR1c09mKGxlZGdlcjogTGVkZ2VyIHwgbnVsbCwgcXVldWU6IFF1ZXVlIHwgbnVsbCk6IFN0YXR1cyB7XG4gICAgY29uc3QgcGx1Z2lucyA9IFsuLi4obGVkZ2VyID8gW10gOiBbJ1VzYWdlJ10pLCAuLi4ocXVldWUgPyBbXSA6IFsnV29yayBxdWV1ZSddKV07XG4gICAgaWYgKHBsdWdpbnMubGVuZ3RoKSByZXR1cm4geyBraW5kOiAnbWlzc2luZycsIHBsdWdpbnMgfTtcbiAgICBpZiAobGVkZ2VyIS5zdGF0dXMgPT09ICdsb2FkaW5nJyB8fCAobGVkZ2VyIS5pbXBvcnRpbmcgJiYgIWxlZGdlciEuYWxsKCkubGVuZ3RoKSkgcmV0dXJuIHsga2luZDogJ2xvYWRpbmcnIH07XG4gICAgaWYgKGxlZGdlciEuc3RhdHVzID09PSAnZmFpbGVkJykgcmV0dXJuIHsga2luZDogJ2Vycm9yJywgdGV4dDogYENvdWxkIG5vdCByZWFkIFVzYWdlOiAke2xlZGdlciEubG9hZEVycm9yID8/ICd1bmtub3duIGVycm9yJ31gIH07XG4gICAgcmV0dXJuIHsga2luZDogJ3JlYWR5JyB9O1xuICB9XG5cbiAgLyoqIE1hdGNoZWQgYWdhaW5zdCB0aGUgd2hvbGUgcXVldWUsIHNvIGEgc2Vzc2lvbiBzaGFyZWQgd2l0aCBhbm90aGVyIHByb2plY3QncyB0aWNrZXQgaXMgc3BsaXQsIHRoZW4gY3V0IHRvIHRoaXMgdmF1bHQncy4gKi9cbiAgcHJpdmF0ZSBtYXRjaChsZWRnZXI6IExlZGdlciwgcXVldWU6IFF1ZXVlKTogVGlja2V0Q29zdFtdIHtcbiAgICBjb25zdCB7IHRpY2tldHMsIGFsbCB9ID0gcXVldWUuc25hcHNob3Q7XG4gICAgY29uc3QgY29zdHMgPSB0aWNrZXRDb3N0cyhBcnJheS5pc0FycmF5KGFsbCkgJiYgYWxsLmxlbmd0aCA/IGFsbCA6IHRpY2tldHMsIGxlZGdlci5hbGwoKSk7XG4gICAgY29uc3QgbWluZSA9IG5ldyBTZXQodGlja2V0cy5tYXAoKHQpID0+IHQuaWQpKTtcbiAgICByZXR1cm4gY29zdHMuZmlsdGVyKChjKSA9PiBtaW5lLmhhcyhjLmlkKSk7XG4gIH1cblxuICAvKiogVHJpZXMgYWdhaW4gYWZ0ZXIgYW4gZXJyb3I6IGEgbGVkZ2VyIHRoYXQgZmFpbGVkIHRvIGxvYWQgcmVhZHMgaXRzIGZpbGVzIGFnYWluLiAqL1xuICByZXRyeSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5sZWRnZXI/LnN0YXR1cyA9PT0gJ2ZhaWxlZCcpIHZvaWQgdGhpcy5sZWRnZXIucmVsb2FkPy4oKTtcbiAgICB0aGlzLnNjaGVkdWxlKCk7XG4gIH1cblxuICBhc3luYyBvcGVuVGlja2V0KGlkOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgICBjb25zdCBxdWV1ZSA9IHRoaXMuZmluZFF1ZXVlKCk7XG4gICAgcmV0dXJuIHR5cGVvZiBxdWV1ZT8ub3BlblRpY2tldCA9PT0gJ2Z1bmN0aW9uJyAmJiAhIShhd2FpdCBxdWV1ZS5vcGVuVGlja2V0KGlkKS5jYXRjaCgoKSA9PiBmYWxzZSkpO1xuICB9XG5cbiAgc3RvcCgpOiB2b2lkIHtcbiAgICB0aGlzLm9mZj8uKCk7XG4gICAgdGhpcy5vZmYgPSBudWxsO1xuICAgIHRoaXMubGVkZ2VyID0gbnVsbDtcbiAgICBjbGVhclRpbWVvdXQodGhpcy50aW1lcik7XG4gICAgdGhpcy50aW1lciA9IHVuZGVmaW5lZDtcbiAgfVxufVxuIiwgIi8vIFRoZSBmaWd1cmVzIHRoZSB2aWV3IHNob3dzOiBhIHBlcmlvZCdzIHRpY2tldHMsIHRoZWlyIHRvdGFscyBwZXIgbW9kZWwsIGFuZCBob3cgYW1vdW50cyBhbmQgbW9kZWxzIGFyZSB3cml0dGVuLlxuaW1wb3J0IHR5cGUgeyBUaWNrZXRDb3N0IH0gZnJvbSAnLi9jb3N0cyc7XG5cbmV4cG9ydCB0eXBlIFBlcmlvZCA9ICc3JyB8ICczMCcgfCAnYWxsJztcbmV4cG9ydCBjb25zdCBQRVJJT0RTOiByZWFkb25seSB7IHZhbHVlOiBQZXJpb2Q7IHRleHQ6IHN0cmluZyB9W10gPSBbXG4gIHsgdmFsdWU6ICc3JywgdGV4dDogJ0xhc3QgNyBkYXlzJyB9LFxuICB7IHZhbHVlOiAnMzAnLCB0ZXh0OiAnTGFzdCAzMCBkYXlzJyB9LFxuICB7IHZhbHVlOiAnYWxsJywgdGV4dDogJ0FsbCcgfSxcbl07XG5leHBvcnQgY29uc3QgaXNQZXJpb2QgPSAodjogdW5rbm93bik6IHYgaXMgUGVyaW9kID0+IFBFUklPRFMuc29tZSgocCkgPT4gcC52YWx1ZSA9PT0gdik7XG5cbmNvbnN0IERBWSA9IDg2XzQwMF8wMDA7XG5leHBvcnQgY29uc3QgREFTSCA9ICdcdTIwMTMnO1xuXG4vKiogVGhlIHRpY2tldHMgbGFzdCB3b3JrZWQgb24gaW4gdGhlIHBlcmlvZCwgZWFjaCB3aXRoIGl0cyB3aG9sZSBjb3N0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGluUGVyaW9kKGNvc3RzOiByZWFkb25seSBUaWNrZXRDb3N0W10sIHBlcmlvZDogUGVyaW9kLCBub3c6IG51bWJlcik6IFRpY2tldENvc3RbXSB7XG4gIHJldHVybiBwZXJpb2QgPT09ICdhbGwnID8gWy4uLmNvc3RzXSA6IGNvc3RzLmZpbHRlcigoYykgPT4gYy5sYXN0ID49IG5vdyAtIE51bWJlcihwZXJpb2QpICogREFZKTtcbn1cblxuLyoqIFRoZSBtaWRkbGUgdmFsdWUsIHNvIG9uZSBodWdlIHRpY2tldCBkb2VzIG5vdCBza2V3IGl0LiBudWxsIGZvciBub25lLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1lZGlhbih2YWx1ZXM6IHJlYWRvbmx5IG51bWJlcltdKTogbnVtYmVyIHwgbnVsbCB7XG4gIGlmICghdmFsdWVzLmxlbmd0aCkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IHMgPSBbLi4udmFsdWVzXS5zb3J0KChhLCBiKSA9PiBhIC0gYik7XG4gIGNvbnN0IG1pZCA9IHMubGVuZ3RoID4+IDE7XG4gIHJldHVybiBzLmxlbmd0aCAlIDIgPyBzW21pZF0hIDogKHNbbWlkIC0gMV0hICsgc1ttaWRdISkgLyAyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFRvdGFscyB7XG4gIHRpY2tldHM6IG51bWJlcjtcbiAgLyoqIFRpY2tldHMgd2l0aCBubyBrbm93biBjb3N0OiB0aGV5IGNvdW50IGluIGB0aWNrZXRzYCBvbmx5LiAqL1xuICB1bmtub3duOiBudW1iZXI7XG4gIHRvdGFsOiBudW1iZXIgfCBudWxsO1xuICB0eXBpY2FsOiBudW1iZXIgfCBudWxsO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdG90YWxzKGNvc3RzOiByZWFkb25seSBUaWNrZXRDb3N0W10pOiBUb3RhbHMge1xuICBjb25zdCBrbm93biA9IGNvc3RzLmZsYXRNYXAoKGMpID0+IChjLmNvc3RVc2QgPT09IG51bGwgPyBbXSA6IFtjLmNvc3RVc2RdKSk7XG4gIHJldHVybiB7XG4gICAgdGlja2V0czogY29zdHMubGVuZ3RoLFxuICAgIHVua25vd246IGNvc3RzLmxlbmd0aCAtIGtub3duLmxlbmd0aCxcbiAgICB0b3RhbDoga25vd24ubGVuZ3RoID8ga25vd24ucmVkdWNlKChhLCBiKSA9PiBhICsgYiwgMCkgOiBudWxsLFxuICAgIHR5cGljYWw6IG1lZGlhbihrbm93biksXG4gIH07XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTW9kZWxSb3cgZXh0ZW5kcyBUb3RhbHMge1xuICBuYW1lOiBzdHJpbmc7XG4gIC8qKiBUaGUgZXhhY3QgbW9kZWxzIGJlaGluZCB0aGUgbmFtZS4gKi9cbiAgbW9kZWxzOiBzdHJpbmdbXTtcbn1cblxuLyoqIFRoZSB0aWNrZXRzIGdyb3VwZWQgYnkgdGhlIG1vZGVsIHRoZXkgcmFuIG9uLCB0aGUgbW9zdCBleHBlbnNpdmUgbW9kZWwgZmlyc3QuIE9uZSB3aXRoIG5vIG1vZGVsIGlzIGxlZnQgb3V0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGJ5TW9kZWwoY29zdHM6IHJlYWRvbmx5IFRpY2tldENvc3RbXSk6IE1vZGVsUm93W10ge1xuICBjb25zdCBncm91cHMgPSBuZXcgTWFwPHN0cmluZywgVGlja2V0Q29zdFtdPigpO1xuICBmb3IgKGNvbnN0IGMgb2YgY29zdHMpIHtcbiAgICBpZiAoIWMubW9kZWwpIGNvbnRpbnVlO1xuICAgIGNvbnN0IG5hbWUgPSBtb2RlbE5hbWUoYy5tb2RlbCk7XG4gICAgY29uc3QgZ3JvdXAgPSBncm91cHMuZ2V0KG5hbWUpO1xuICAgIGlmIChncm91cCkgZ3JvdXAucHVzaChjKTtcbiAgICBlbHNlIGdyb3Vwcy5zZXQobmFtZSwgW2NdKTtcbiAgfVxuICByZXR1cm4gWy4uLmdyb3Vwc11cbiAgICAubWFwKChbbmFtZSwgbGlzdF0pID0+ICh7IG5hbWUsIG1vZGVsczogWy4uLm5ldyBTZXQobGlzdC5tYXAoKGMpID0+IGMubW9kZWwpKV0uc29ydCgpLCAuLi50b3RhbHMobGlzdCkgfSkpXG4gICAgLnNvcnQoKGEsIGIpID0+IChiLnRvdGFsID8/IC0xKSAtIChhLnRvdGFsID8/IC0xKSB8fCBiLnRpY2tldHMgLSBhLnRpY2tldHMpO1xufVxuXG4vKiogXCJjbGF1ZGUtb3B1cy01LTZcIiBhbmQgXCJhbnRocm9waWMvY2xhdWRlLTMtNS1zb25uZXRcIiBhcmUgXCJPcHVzXCIgYW5kIFwiU29ubmV0XCI7IGFueSBvdGhlciBtb2RlbCBrZWVwcyBpdHMgaWQuICovXG5leHBvcnQgZnVuY3Rpb24gbW9kZWxOYW1lKG1vZGVsOiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBmYW1pbHkgPSAvKD86XnxcXC8pY2xhdWRlLSg/OlxcZFtcXGQuLV0qLSk/KFthLXpdKykvLmV4ZWMobW9kZWwpPy5bMV07XG4gIHJldHVybiBmYW1pbHkgPyBmYW1pbHlbMF0hLnRvVXBwZXJDYXNlKCkgKyBmYW1pbHkuc2xpY2UoMSkgOiBtb2RlbDtcbn1cblxuY29uc3QgSEFSTkVTU0VTOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0geyBhZ3k6ICdBbnRpZ3Jhdml0eScsIGNvZGV4OiAnQ29kZXgnLCBvcGVuY29kZTogJ09wZW5Db2RlJyB9O1xuXG4vKiogV2hhdCBhIHRpY2tldCByYW4gb246IGl0cyBtb2RlbCwgb3IgdGhlIGhhcm5lc3Mgd2hlbiBVc2FnZSBoYXMgbm8gY2FsbHMgZnJvbSBpdC4gKi9cbmV4cG9ydCBmdW5jdGlvbiByYW5PbihjOiBUaWNrZXRDb3N0KTogc3RyaW5nIHtcbiAgaWYgKGMubW9kZWwpIHJldHVybiBtb2RlbE5hbWUoYy5tb2RlbCk7XG4gIHJldHVybiBjLmhhcm5lc3MgPyBIQVJORVNTRVNbYy5oYXJuZXNzXSA/PyBjLmhhcm5lc3MgOiAnJztcbn1cblxuY29uc3QgY2VudHMgPSBuZXcgSW50bC5OdW1iZXJGb3JtYXQoJ2VuLVVTJywgeyBzdHlsZTogJ2N1cnJlbmN5JywgY3VycmVuY3k6ICdVU0QnIH0pO1xuY29uc3Qgd2hvbGUgPSBuZXcgSW50bC5OdW1iZXJGb3JtYXQoJ2VuLVVTJywgeyBzdHlsZTogJ2N1cnJlbmN5JywgY3VycmVuY3k6ICdVU0QnLCBtYXhpbXVtRnJhY3Rpb25EaWdpdHM6IDAgfSk7XG5cbi8qKiBBbiBhbW91bnQsIG9yIGEgZGFzaCB3aGVuIGl0IGlzIG5vdCBrbm93bi4gYHNob3J0YCBkcm9wcyB0aGUgY2VudHMgZnJvbSAkMTAwIHVwLCBmb3IgYSBoZWFkbGluZSBudW1iZXIuICovXG5leHBvcnQgZnVuY3Rpb24gbW9uZXkodXNkOiBudW1iZXIgfCBudWxsLCBzaG9ydCA9IGZhbHNlKTogc3RyaW5nIHtcbiAgaWYgKHVzZCA9PT0gbnVsbCkgcmV0dXJuIERBU0g7XG4gIGlmICh1c2QgPiAwICYmIHVzZCA8IDAuMDA1KSByZXR1cm4gJzwkMC4wMSc7XG4gIHJldHVybiAoc2hvcnQgJiYgdXNkID49IDk5Ljk5NSA/IHdob2xlIDogY2VudHMpLmZvcm1hdCh1c2QpO1xufVxuXG5jb25zdCBjb3VudCA9IChuOiBudW1iZXIsIG9uZTogc3RyaW5nKTogc3RyaW5nID0+IGAke24udG9Mb2NhbGVTdHJpbmcoJ2VuLVVTJyl9ICR7b25lfSR7biA9PT0gMSA/ICcnIDogJ3MnfWA7XG5cbi8qKiBBIHRpY2tldCdzIGNvc3QgYnkgZXhhY3QgbW9kZWwsIGFuZCB3aGF0IGl0cyBjb3N0IGxlYXZlcyBvdXQuICovXG5leHBvcnQgZnVuY3Rpb24gY29zdERldGFpbChjOiBUaWNrZXRDb3N0KTogc3RyaW5nIHtcbiAgaWYgKCFjLm1vZGVscy5sZW5ndGgpIHJldHVybiAnVXNhZ2UgaGFzIG5vIGNhbGxzIGZyb20gdGhpcyB0aWNrZXRcdTIwMTlzIHNlc3Npb25zLic7XG4gIGNvbnN0IGxpbmVzID0gYy5tb2RlbHMubWFwKChtKSA9PiBgJHttLm1vZGVsfTogJHttLnByaWNlZCA/IG1vbmV5KG0uY29zdFVzZCkgOiAnbm8ga25vd24gcHJpY2UnfSwgJHtjb3VudChtLmNhbGxzLCAnY2FsbCcpfWApO1xuICByZXR1cm4gbGluZXMuam9pbignXFxuJyk7XG59XG5cbi8qKiBIb3cgbWFueSBvZiB0aGUgdGlja2V0cyBoYXZlIG5vIGtub3duIGNvc3QsIG9yIG5vdGhpbmcuICovXG5leHBvcnQgZnVuY3Rpb24gdW5rbm93bk5vdGUodDogVG90YWxzKTogc3RyaW5nIHtcbiAgcmV0dXJuIHQudW5rbm93biA/IGAke2NvdW50KHQudW5rbm93biwgJ3RpY2tldCcpfSAke3QudW5rbm93biA9PT0gMSA/ICdoYXMnIDogJ2hhdmUnfSBubyBrbm93biBjb3N0LmAgOiAnJztcbn1cbiIsICIvLyBUaGUgXCJUaWNrZXQgY29zdHNcIiB2aWV3LiBUaWNrZXRzIGFuZCBNb2RlbHMgYXJlIHZpZXcgc3RhdGUsIHNvIHRoZSB0YWIncyBCYWNrIGFuZCBGb3J3YXJkIHdhbGsgdGhlbS5cbmltcG9ydCB7IEl0ZW1WaWV3LCBzZXRUb29sdGlwLCB0eXBlIFZpZXdTdGF0ZVJlc3VsdCwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgdHlwZSB7IFRpY2tldENvc3QgfSBmcm9tICcuL2Nvc3RzJztcbmltcG9ydCB0eXBlIHsgQ29zdFNvdXJjZSB9IGZyb20gJy4vc291cmNlJztcbmltcG9ydCB7IGJ5TW9kZWwsIGNvc3REZXRhaWwsIGluUGVyaW9kLCBtb25leSwgUEVSSU9EUywgcmFuT24sIHRvdGFscywgdW5rbm93bk5vdGUsIHR5cGUgTW9kZWxSb3csIHR5cGUgUGVyaW9kIH0gZnJvbSAnLi9zdW1tYXJ5JztcblxuZXhwb3J0IGNvbnN0IFZJRVdfVFlQRSA9ICd0aWNrZXQtY29zdHMnO1xudHlwZSBQYWdlID0gJ3RpY2tldHMnIHwgJ21vZGVscyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29zdHNIb3N0IHtcbiAgcmVhZG9ubHkgcGVyaW9kOiBQZXJpb2Q7XG4gIHJlYWRvbmx5IHNvdXJjZTogQ29zdFNvdXJjZTtcbiAgb3BlbmVkKCk6IHZvaWQ7XG4gIHNldFBlcmlvZChwZXJpb2Q6IFBlcmlvZCk6IFByb21pc2U8dm9pZD47XG59XG5cbmV4cG9ydCBjbGFzcyBUaWNrZXRDb3N0c1ZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHByaXZhdGUgcGFnZTogUGFnZSA9ICd0aWNrZXRzJztcbiAgcHJpdmF0ZSB0b3BFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBib2R5RWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIC8qKiBXaGF0IHRoZSBib2R5IHNob3dzIG5vdywgYW5kIGhvdyBmYXIgZWFjaCBvZiB0aGUgdHdvIHBhZ2VzIHdhcyBzY3JvbGxlZC4gKi9cbiAgcHJpdmF0ZSBkcmF3bjogeyBwYWdlOiBQYWdlOyBwZXJpb2Q6IFBlcmlvZCB9IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc2Nyb2xsczogUmVjb3JkPFBhZ2UsIG51bWJlcj4gPSB7IHRpY2tldHM6IDAsIG1vZGVsczogMCB9O1xuXG4gIGNvbnN0cnVjdG9yKGxlYWY6IFdvcmtzcGFjZUxlYWYsIHByaXZhdGUgaG9zdDogQ29zdHNIb3N0KSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBWSUVXX1RZUEU7XG4gIH1cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ1RpY2tldCBjb3N0cyc7XG4gIH1cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAnY2lyY2xlLWRvbGxhci1zaWduJztcbiAgfVxuXG4gIGdldFN0YXRlKCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgICByZXR1cm4geyBwYWdlOiB0aGlzLnBhZ2UgfTtcbiAgfVxuXG4gIGFzeW5jIHNldFN0YXRlKHN0YXRlOiBhbnksIHJlc3VsdDogVmlld1N0YXRlUmVzdWx0KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5wYWdlID0gc3RhdGU/LnBhZ2UgPT09ICdtb2RlbHMnID8gJ21vZGVscycgOiAndGlja2V0cyc7XG4gICAgdGhpcy5kcmF3KCk7XG4gICAgcmVzdWx0Lmhpc3RvcnkgPSB0cnVlO1xuICAgIGF3YWl0IHN1cGVyLnNldFN0YXRlKHN0YXRlLCByZXN1bHQpO1xuICB9XG5cbiAgYXN5bmMgb25PcGVuKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuZHJhd24gPSBudWxsO1xuICAgIHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG4gICAgdGhpcy5jb250ZW50RWwuYWRkQ2xhc3MoJ3RpY2tldC1jb3N0cy12aWV3Jyk7XG4gICAgdGhpcy50b3BFbCA9IHRoaXMuY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ3RpY2tldC1jb3N0cy10b3AnIH0pO1xuICAgIHRoaXMuYm9keUVsID0gdGhpcy5jb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAndGlja2V0LWNvc3RzLWJvZHknIH0pO1xuICAgIHRoaXMuZHJhdygpO1xuICAgIHRoaXMuaG9zdC5vcGVuZWQoKTtcbiAgfVxuXG4gIGFzeW5jIG9uQ2xvc2UoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy50b3BFbCA9IHRoaXMuYm9keUVsID0gbnVsbDtcbiAgfVxuXG4gIGRyYXcoKTogdm9pZCB7XG4gICAgY29uc3QgeyB0b3BFbDogdG9wLCBib2R5RWw6IGJvZHkgfSA9IHRoaXM7XG4gICAgaWYgKCF0b3AgfHwgIWJvZHkpIHJldHVybjtcbiAgICBjb25zdCB7IHBlcmlvZCB9ID0gdGhpcy5ob3N0O1xuICAgIGlmICh0aGlzLmRyYXduKSB0aGlzLnNjcm9sbHNbdGhpcy5kcmF3bi5wYWdlXSA9IGJvZHkuc2Nyb2xsVG9wO1xuICAgIGlmICh0aGlzLmRyYXduICYmIHRoaXMuZHJhd24ucGVyaW9kICE9PSBwZXJpb2QpIHRoaXMuc2Nyb2xscyA9IHsgdGlja2V0czogMCwgbW9kZWxzOiAwIH07XG4gICAgaWYgKHRoaXMuZHJhd24/LnBhZ2UgIT09IHRoaXMucGFnZSB8fCB0aGlzLmRyYXduLnBlcmlvZCAhPT0gcGVyaW9kKSB0aGlzLmRyYXdUb3AodG9wKTtcbiAgICB0aGlzLmRyYXduID0geyBwYWdlOiB0aGlzLnBhZ2UsIHBlcmlvZCB9O1xuICAgIGJvZHkuZW1wdHkoKTtcbiAgICB0aGlzLmRyYXdCb2R5KGJvZHkpO1xuICAgIGJvZHkuc2Nyb2xsVG9wID0gdGhpcy5zY3JvbGxzW3RoaXMucGFnZV07XG4gIH1cblxuICBwcml2YXRlIGRyYXdUb3AodG9wOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIHRvcC5lbXB0eSgpO1xuICAgIGNvbnN0IGJhciA9IHVpLnRvb2xiYXIodG9wLCB7IGxhYmVsOiAnVGlja2V0IGNvc3RzJyB9KTtcbiAgICB1aS5zZWdtZW50ZWQ8UGFnZT4oYmFyLCB7XG4gICAgICBhcmlhTGFiZWw6ICdHcm91cCBieScsXG4gICAgICB2YWx1ZTogdGhpcy5wYWdlLFxuICAgICAgb3B0aW9uczogW3sgdmFsdWU6ICd0aWNrZXRzJywgdGV4dDogJ1RpY2tldHMnIH0sIHsgdmFsdWU6ICdtb2RlbHMnLCB0ZXh0OiAnTW9kZWxzJyB9XSxcbiAgICAgIG9uQ2hhbmdlOiAocGFnZSkgPT4ge1xuICAgICAgICBpZiAocGFnZSAhPT0gdGhpcy5wYWdlKSB2b2lkIHRoaXMubGVhZi5zZXRWaWV3U3RhdGUoeyB0eXBlOiBWSUVXX1RZUEUsIHN0YXRlOiB7IHBhZ2UgfSB9KTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgdWkuZHJvcGRvd248UGVyaW9kPihiYXIsIHtcbiAgICAgIGxhYmVsOiAnUGVyaW9kJyxcbiAgICAgIGNvbXBhY3Q6IHRydWUsXG4gICAgICB2YWx1ZTogdGhpcy5ob3N0LnBlcmlvZCxcbiAgICAgIG9wdGlvbnM6IFBFUklPRFMubWFwKChwKSA9PiAoeyAuLi5wIH0pKSxcbiAgICAgIG9uQ2hhbmdlOiAocGVyaW9kKSA9PiB2b2lkIHRoaXMuaG9zdC5zZXRQZXJpb2QocGVyaW9kKSxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0JvZHkoYm9keTogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb25zdCB7IHN0YXR1cyB9ID0gdGhpcy5ob3N0LnNvdXJjZTtcbiAgICBpZiAoc3RhdHVzLmtpbmQgPT09ICdsb2FkaW5nJykgcmV0dXJuIHZvaWQgdWkubG9hZGluZ1N0YXRlKGJvZHkpO1xuICAgIGlmIChzdGF0dXMua2luZCA9PT0gJ2Vycm9yJykgcmV0dXJuIHZvaWQgdWkuZXJyb3JTdGF0ZShib2R5LCBzdGF0dXMudGV4dCwgKCkgPT4gdGhpcy5ob3N0LnNvdXJjZS5yZXRyeSgpKTtcbiAgICBpZiAoc3RhdHVzLmtpbmQgPT09ICdtaXNzaW5nJykge1xuICAgICAgY29uc3QgbmFtZXMgPSBzdGF0dXMucGx1Z2lucy5qb2luKCcgYW5kICcpO1xuICAgICAgcmV0dXJuIHZvaWQgdWkuZW1wdHlTdGF0ZShib2R5LCBgVGlja2V0IGNvc3RzIG5lZWRzIHRoZSAke25hbWVzfSBwbHVnaW4ke3N0YXR1cy5wbHVnaW5zLmxlbmd0aCA+IDEgPyAncycgOiAnJ30uIFR1cm4gJHtzdGF0dXMucGx1Z2lucy5sZW5ndGggPiAxID8gJ3RoZW0nIDogJ2l0J30gb24gaW4gU2V0dGluZ3MuYCk7XG4gICAgfVxuICAgIGNvbnN0IGNvc3RzID0gaW5QZXJpb2QodGhpcy5ob3N0LnNvdXJjZS5jb3N0cywgdGhpcy5ob3N0LnBlcmlvZCwgRGF0ZS5ub3coKSk7XG4gICAgY29uc3Qgc3VtID0gdG90YWxzKGNvc3RzKTtcbiAgICBpZiAoc3VtLnRvdGFsID09PSBudWxsKSByZXR1cm4gdm9pZCB1aS5lbXB0eVN0YXRlKGJvZHksICdObyB0aWNrZXQgaGFzIGEgY29zdCBpbiB0aGlzIHBlcmlvZC4nKTtcbiAgICBjb25zdCBsZWZ0ID0gdW5rbm93bk5vdGUoc3VtKTtcbiAgICB1aS5zdGF0VGlsZXMoYm9keSwgW1xuICAgICAgeyB2YWx1ZTogbW9uZXkoc3VtLnRvdGFsLCB0cnVlKSwgbGFiZWw6ICdUb3RhbCcsIHRpdGxlOiBbbW9uZXkoc3VtLnRvdGFsKSwgbGVmdF0uZmlsdGVyKEJvb2xlYW4pLmpvaW4oJ1xcbicpIH0sXG4gICAgICB7IHZhbHVlOiBzdW0udGlja2V0cy50b0xvY2FsZVN0cmluZygnZW4tVVMnKSwgbGFiZWw6ICdUaWNrZXRzJywgdGl0bGU6IGxlZnQgfHwgdW5kZWZpbmVkIH0sXG4gICAgICB7IHZhbHVlOiBtb25leShzdW0udHlwaWNhbCwgdHJ1ZSksIGxhYmVsOiAnVHlwaWNhbCB0aWNrZXQnLCB0aXRsZTogJ1RoZSBtaWRkbGUgdGlja2V0OiBoYWxmIGNvc3QgbW9yZSwgaGFsZiBjb3N0IGxlc3MuJyB9LFxuICAgIF0pO1xuICAgIGlmICh0aGlzLnBhZ2UgPT09ICdtb2RlbHMnKSB0aGlzLmRyYXdNb2RlbHMoYm9keSwgYnlNb2RlbChjb3N0cykpO1xuICAgIGVsc2UgdGhpcy5kcmF3VGlja2V0cyhib2R5LCBjb3N0cyk7XG4gICAgYm9keS5jcmVhdGVEaXYoeyBjbHM6ICd0aWNrZXQtY29zdHMtZm9vdCcgfSwgKGVsKSA9PiB2b2lkIHVpLnN0YXR1c1RleHQoZWwsICdBdCBBUEkgbGlzdCBwcmljZXMsIG5vdCB3aGF0IHlvdXIgcGxhbiBjaGFyZ2VzLicpKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1RpY2tldHMoYm9keTogSFRNTEVsZW1lbnQsIGNvc3RzOiBUaWNrZXRDb3N0W10pOiB2b2lkIHtcbiAgICBjb25zdCBtb3N0ID0gY29zdHNbMF0/LmNvc3RVc2QgfHwgMTtcbiAgICB1aS50YWJsZTxUaWNrZXRDb3N0Pihib2R5LCB7XG4gICAgICByb3dzOiBjb3N0cyxcbiAgICAgIGNvbHVtbnM6IFtcbiAgICAgICAge1xuICAgICAgICAgIGtleTogJ3RpY2tldCcsXG4gICAgICAgICAgdGl0bGU6ICdUaWNrZXQnLFxuICAgICAgICAgIHRydW5jYXRlOiB0cnVlLFxuICAgICAgICAgIGNlbGw6IChjLCB0ZCkgPT4ge1xuICAgICAgICAgICAgdGQuY3JlYXRlRGl2KHsgY2xzOiAndGlja2V0LWNvc3RzLXRpdGxlJywgdGV4dDogYy50aXRsZSB9KTtcbiAgICAgICAgICAgIGlmIChjLmNvc3RVc2QgIT09IG51bGwpIHVpLm1ldGVyKHRkLCB7IGxheW91dDogJ2JhcicsIHRvbmU6ICdhY2NlbnQnLCBsYWJlbDogYy50aXRsZSwgdmFsdWU6IChjLmNvc3RVc2QgLyBtb3N0KSAqIDEwMCwgdGV4dDogbW9uZXkoYy5jb3N0VXNkKSB9KTtcbiAgICAgICAgICAgIHVpLnN0YXR1c1RleHQodGQsIFtjLmlkLCByYW5PbihjKV0uZmlsdGVyKEJvb2xlYW4pLmpvaW4oJyBcdTAwQjcgJykpO1xuICAgICAgICAgICAgc2V0VG9vbHRpcCh0ZCwgYy50aXRsZSk7XG4gICAgICAgICAgICB0aGlzLmtleWJvYXJkKHRkLnBhcmVudEVsZW1lbnQhLCBjKTtcbiAgICAgICAgICB9LFxuICAgICAgICB9LFxuICAgICAgICB7XG4gICAgICAgICAga2V5OiAnY29zdCcsXG4gICAgICAgICAgdGl0bGU6ICdDb3N0JyxcbiAgICAgICAgICBmaXQ6IHRydWUsXG4gICAgICAgICAgYWxpZ246ICdlbmQnLFxuICAgICAgICAgIGNlbGw6IChjLCB0ZCkgPT4ge1xuICAgICAgICAgICAgc2V0VG9vbHRpcCh0ZCwgY29zdERldGFpbChjKSk7XG4gICAgICAgICAgICByZXR1cm4gbW9uZXkoYy5jb3N0VXNkKTtcbiAgICAgICAgICB9LFxuICAgICAgICB9LFxuICAgICAgXSxcbiAgICAgIG9uUm93Q2xpY2s6IChjKSA9PiB2b2lkIHRoaXMub3BlblRpY2tldChjLmlkKSxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUga2V5Ym9hcmQocm93OiBIVE1MRWxlbWVudCwgYzogVGlja2V0Q29zdCk6IHZvaWQge1xuICAgIHJvdy5hZGRDbGFzcygndGlja2V0LWNvc3RzLXJvdycpO1xuICAgIHJvdy50YWJJbmRleCA9IDA7XG4gICAgcm93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKGUua2V5ICE9PSAnRW50ZXInIHx8IGUudGFyZ2V0ICE9PSByb3cpIHJldHVybjtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHZvaWQgdGhpcy5vcGVuVGlja2V0KGMuaWQpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3TW9kZWxzKGJvZHk6IEhUTUxFbGVtZW50LCByb3dzOiBNb2RlbFJvd1tdKTogdm9pZCB7XG4gICAgY29uc3QgZmlndXJlID0gKGtleTogJ3R5cGljYWwnIHwgJ3RvdGFsJywgdGl0bGU6IHN0cmluZykgPT4gKHsga2V5LCB0aXRsZSwgZml0OiB0cnVlLCBhbGlnbjogJ2VuZCcgYXMgY29uc3QsIGNlbGw6IChyOiBNb2RlbFJvdykgPT4gbW9uZXkocltrZXldKSB9KTtcbiAgICB1aS50YWJsZTxNb2RlbFJvdz4oYm9keSwge1xuICAgICAgcm93cyxcbiAgICAgIGNvbHVtbnM6IFtcbiAgICAgICAge1xuICAgICAgICAgIGtleTogJ21vZGVsJyxcbiAgICAgICAgICB0aXRsZTogJ01vZGVsJyxcbiAgICAgICAgICB0cnVuY2F0ZTogdHJ1ZSxcbiAgICAgICAgICBjZWxsOiAociwgdGQpID0+IHtcbiAgICAgICAgICAgIHNldFRvb2x0aXAodGQsIHIubW9kZWxzLmpvaW4oJ1xcbicpKTtcbiAgICAgICAgICAgIHJldHVybiByLm5hbWU7XG4gICAgICAgICAgfSxcbiAgICAgICAgfSxcbiAgICAgICAgeyBrZXk6ICd0aWNrZXRzJywgdGl0bGU6ICdUaWNrZXRzJywgZml0OiB0cnVlLCBhbGlnbjogJ2VuZCcsIGNlbGw6IChyKSA9PiByLnRpY2tldHMudG9Mb2NhbGVTdHJpbmcoJ2VuLVVTJykgfSxcbiAgICAgICAgZmlndXJlKCd0eXBpY2FsJywgJ1R5cGljYWwnKSxcbiAgICAgICAgZmlndXJlKCd0b3RhbCcsICdUb3RhbCcpLFxuICAgICAgXSxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgb3BlblRpY2tldChpZDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCEoYXdhaXQgdGhpcy5ob3N0LnNvdXJjZS5vcGVuVGlja2V0KGlkKSkpIHVpLm5vdGljZShgQ291bGQgbm90IG9wZW4gJHtpZH0gaW4gdGhlIHdvcmsgcXVldWUuYCwgeyBraW5kOiAnZXJyb3InIH0pO1xuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFDQSxJQUFBQSxtQkFBMkM7OztBQ21EM0MsSUFBTSxVQUFVO0FBR1QsU0FBUyxjQUFjLEdBQWtEO0FBQzlFLFFBQU0sTUFBeUMsQ0FBQztBQUNoRCxhQUFXLFFBQVEsRUFBRSxLQUFLO0FBQ3hCLFVBQU0sSUFBSSxRQUFRLEtBQUssSUFBSTtBQUMzQixRQUFJLEVBQUcsS0FBSSxLQUFLLEVBQUUsU0FBUyxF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
