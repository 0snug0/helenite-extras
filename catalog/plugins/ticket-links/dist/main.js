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
  default: () => TicketLinksPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");

// src/find.ts
var ID = /[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-[0-9]+/g;
var BEFORE = /[\p{L}\p{N}_\-/\\.@#=&?%+~]$/u;
var AFTER = /^(?:[\p{L}\p{N}_\-/\\@]|\.[\p{L}\p{N}_])/u;
var ADDRESS = /:\/\/|^\W*www\./i;
function findIds(text, exists) {
  const found = [];
  for (const m of text.matchAll(ID)) {
    const start = m.index;
    const end = start + m[0].length;
    if (!exists(m[0]) || BEFORE.test(text.slice(Math.max(0, start - 2), start)) || AFTER.test(text.slice(end, end + 3))) continue;
    const from = text.slice(0, start).search(/\S*$/);
    const to = end + /^\S*/.exec(text.slice(end))[0].length;
    if (ADDRESS.test(text.slice(from, to))) continue;
    found.push({ start, end, id: m[0] });
  }
  return found;
}

// src/status.ts
var STATUS_DOT = {
  backlog: { tone: "default", label: "Backlog" },
  ready: { tone: "default", label: "Ready" },
  preparing: { tone: "accent", label: "Preparing", pulse: true },
  "eng-ready": { tone: "default", label: "Engineering Ready" },
  doing: { tone: "accent", label: "Running", pulse: true },
  testing: { tone: "accent", label: "Testing", pulse: true },
  review: { tone: "warning", label: "Needs you", pulse: true },
  done: { tone: "success", label: "Done" },
  dropped: { tone: "default", label: "Dropped" }
};
var dotFor = (status) => STATUS_DOT[status] ?? { tone: "default", label: status };

// src/mark.ts
var LINK = "ticket-link";
var SKIP = 'a, code, pre, script, style, textarea, button, select, input, svg, mjx-container, .math, .frontmatter, .metadata-container, .inline-title, .cm-content, [contenteditable="true"]';
function dress(link, ticket, draw2) {
  const dot = dotFor(ticket.status);
  const tip = `${ticket.title} \xB7 ${dot.label}`;
  const state = `${ticket.status}
${tip}`;
  if (link.dataset.state === state) return;
  link.dataset.state = state;
  link.querySelector(".hel-status-dot")?.remove();
  draw2.dot(link, dot);
  link.prepend(link.lastElementChild);
  draw2.tooltip(link, tip);
}
function markLinks(root, tickets, draw2) {
  if (!tickets.size) return;
  const doc = root.ownerDocument;
  const walker = doc.createTreeWalker(
    root,
    4
    /* NodeFilter.SHOW_TEXT */
  );
  const texts = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node;
    if (text.data.includes("-") && !text.parentElement?.closest(SKIP)) texts.push(text);
  }
  for (const text of texts) {
    const found = findIds(text.data, (id) => tickets.has(id));
    for (const { start, end, id } of found.reverse()) {
      const id_ = text.splitText(start);
      id_.splitText(end - start);
      const link = doc.createElement("a");
      link.className = LINK;
      link.dataset.ticket = id;
      link.tabIndex = 0;
      link.setAttribute("role", "link");
      id_.replaceWith(link);
      link.append(id_);
      dress(link, tickets.get(id), draw2);
    }
  }
}
function unlink(link) {
  const parent = link.parentNode;
  link.replaceWith(link.ownerDocument.createTextNode(link.textContent ?? ""));
  parent.normalize();
}
function updateLinks(root, tickets, draw2) {
  for (const link of Array.from(root.querySelectorAll(`a.${LINK}`))) {
    const ticket = tickets.get(link.dataset.ticket ?? "");
    if (ticket) dress(link, ticket, draw2);
    else unlink(link);
  }
}
function removeLinks(root) {
  for (const link of Array.from(root.querySelectorAll(`a.${LINK}`))) unlink(link);
}

// src/tasks.ts
var OPEN = /^[\s>]*(?:[-*+]|\d+[.)])\s+\[ \]\s+(?=\S)/;
var PARTS = /^([^]*?)(\s+\^[A-Za-z0-9-]+)?(\s*)$/;
var QUOTE = /^(?:\s*>)*/;
var parts = (line) => {
  const m = PARTS.exec(line);
  return [m[1], m[2] ?? "", m[3]];
};
function openText(line) {
  const box = OPEN.exec(line ?? "");
  if (!box) return null;
  const text = parts(` ${line.slice(box[0].length)}`)[0].trim();
  return text || null;
}
function indented(line) {
  const inner = line.slice(QUOTE.exec(line)[0].length);
  const text = inner.trimStart();
  return { indent: inner.slice(0, inner.length - text.length).replace(/\t/g, "    ").length, text: text.trimEnd() };
}
function subPoints({ index, lines }) {
  const own = indented(lines[index]).indent;
  const under = [];
  for (const line of lines.slice(index + 1)) {
    const at = indented(line);
    if (at.text && at.indent <= own) break;
    under.push(at);
  }
  const least = Math.min(...under.filter((l) => l.text).map((l) => l.indent));
  return under.map((l) => l.text ? " ".repeat(l.indent - least) + l.text : "").join("\n").trim();
}
function ticketPrompt(at, path, heading) {
  const from = `From the checklist in \`${path}\`${heading ? `, under "${heading}"` : ""}.`;
  return [openText(at.lines[at.index]), subPoints(at), from].filter(Boolean).join("\n\n");
}
function locate(now, { index, lines }) {
  const text = lines[index];
  const same = [];
  now.forEach((line, i) => line === text && same.push(i));
  if (same.length === 1) return same[0];
  return same.includes(index) && now.length === lines.length ? index : -1;
}
function writeIds(note, at, ids) {
  const now = note.split("\n");
  const index = locate(now, at);
  if (index < 0) return null;
  const [text, block, space] = parts(now[index]);
  now[index] = `${text} ${ids.join(", ")}${block}${space}`;
  return now.join("\n");
}

// src/checklist.ts
var BUTTON = "ticket-make";
var ITEM = "li.task-list-item[data-line]";
var EMBED = ".internal-embed, .markdown-embed";
var nameOf = (note) => note.path.replace(/^.*\//, "").replace(/\.md$/, "");
var Checklist = class {
  constructor(host) {
    this.host = host;
  }
  host;
  places = /* @__PURE__ */ new WeakMap();
  /** Lines whose ticket is being written. A note drawn again meanwhile finds its busy buttons here. */
  waiting = /* @__PURE__ */ new Set();
  /** Ids written here: the board can be a moment behind the note. */
  added = /* @__PURE__ */ new Set();
  stopped = false;
  /** A section of a note was drawn from the source that starts at `lineStart`. */
  drawn(section, note, source) {
    let lines = null;
    for (const item of Array.from(section.querySelectorAll(ITEM))) {
      const embed = item.closest(EMBED);
      if (embed && embed !== section && section.contains(embed)) continue;
      lines ??= source.text.split("\n");
      const index = source.lineStart + Number(item.dataset.line);
      if (openText(lines[index]) === null) continue;
      this.places.set(item, { note, index, lines });
      this.dress(item);
    }
  }
  /** Brings the buttons under `root` up to date, after the queue or a waiting line changed. */
  update(root) {
    for (const item of Array.from(root.querySelectorAll(ITEM))) this.dress(item);
  }
  stop(roots) {
    this.stopped = true;
    for (const root of roots) for (const el of Array.from(root.querySelectorAll(`.${BUTTON}`))) el.remove();
  }
  dress(item) {
    const place = this.places.get(item);
    if (!place) return;
    const old = item.querySelector(`:scope > .${BUTTON}`);
    const want = !this.host.ready() || this.hasTicket(item, place) ? null : this.isWaiting(place) ? "busy" : "idle";
    if ((old?.dataset.state ?? null) === want) return;
    old?.remove();
    if (!want) return;
    const button = this.host.button(item, want === "busy", () => void this.make(place, item.ownerDocument));
    button.classList.add(BUTTON);
    button.dataset.state = want;
    item.querySelector(":scope > input")?.after(button);
  }
  hasTicket(item, { index, lines }) {
    if (findIds(lines[index], (id) => this.added.has(id) || this.host.exists(id)).length) return true;
    return Array.from(item.querySelectorAll(`a.${LINK}`)).some((link) => link.closest("li") === item);
  }
  isWaiting({ note, index, lines }) {
    return Array.from(this.waiting).some((w) => w.note === note && locate(lines, w) === index);
  }
  async make(place, doc) {
    if (this.isWaiting(place)) return;
    this.waiting.add(place);
    this.update(doc);
    try {
      const { note, index } = place;
      const ids = await this.host.ask(ticketPrompt(place, note.path, this.host.heading(note, index)));
      if (ids.length && !this.stopped) await this.write(place, ids);
    } catch (e) {
      this.host.say(e instanceof Error ? e.message : String(e));
    } finally {
      this.waiting.delete(place);
      if (!this.stopped) this.update(doc);
    }
  }
  async write(place, ids) {
    for (const id of ids) this.added.add(id);
    const names = ids.join(", ");
    const were = ids.length === 1 ? "was" : "were";
    let written = false;
    let there;
    try {
      there = await this.host.process(place.note, (text) => {
        const next = writeIds(text, place, ids);
        written = next !== null;
        return next ?? text;
      });
    } catch (e) {
      console.error("[ticket-links]", e);
      return this.host.say(`${names} ${were} added, but ${nameOf(place.note)} could not be changed.`);
    }
    if (!there) this.host.say(`${names} ${were} added, but ${nameOf(place.note)} is gone.`);
    else if (!written) this.host.say(`${names} ${were} added. The line in ${nameOf(place.note)} has changed, so nothing was written there.`);
  }
};

// src/queue.ts
function find(getPlugin) {
  const q = getPlugin("core-work-queue");
  return q && Array.isArray(q.snapshot?.all) && typeof q.openTicket === "function" ? q : null;
}
var NONE = /* @__PURE__ */ new Map();
function ticketReader(getPlugin) {
  let list = null;
  let byId = NONE;
  return () => {
    const all = find(getPlugin)?.snapshot.all;
    if (!all) return NONE;
    if (all !== list) {
      list = all;
      byId = new Map(all.filter((t) => typeof t?.id === "string").map((t) => [t.id, t]));
    }
    return byId;
  };
}
async function openTicket(getPlugin, id) {
  try {
    return !!await find(getPlugin)?.openTicket(id);
  } catch {
    return false;
  }
}

// src/ticket.ts
var isIds = (v) => Array.isArray(v) && v.every((x) => typeof x === "string");
var CHANGED = "The Work queue plugin has changed, so its ticket could not be read. Look on the board before trying again.";
var canAsk = (queue) => typeof queue?.newTicket === "function";
async function askTicket(queue, prompt) {
  if (!canAsk(queue)) throw new Error("Turn on the Work queue plugin to make tickets.");
  const added = await queue.newTicket(void 0, prompt);
  if (added == null) return [];
  const ids = added.later ? await added.later : added.ids;
  if (!isIds(ids)) throw new Error(CHANGED);
  return ids;
}

// src/main.ts
var draw = {
  dot(parent, { tone, label, pulse }) {
    const dot = import_helenite.ui.statusDot(parent, tone, label, { pulse });
    dot.removeAttribute("aria-label");
    dot.removeAttribute("title");
    dot.setAttribute("aria-hidden", "true");
  },
  tooltip: (el, text) => (0, import_obsidian.setTooltip)(el, text)
};
var TicketLinksPlugin = class extends import_obsidian.Plugin {
  getPlugin = (id) => this.app.plugins?.getPlugin?.(id);
  tickets = ticketReader(this.getPlugin);
  /** The tickets at the last look: a note drawn before the queue had read one is linked once it is there. */
  last = /* @__PURE__ */ new Map();
  checklist = new Checklist(this.host());
  onload() {
    this.registerMarkdownPostProcessor((el, ctx) => {
      markLinks(el, this.tickets(), draw);
      const source = ctx.getSectionInfo(el);
      const note = source && this.app.vault.getFileByPath(ctx.sourcePath);
      if (note) this.checklist.drawn(el, note, source);
    });
    const { workspace } = this.app;
    this.registerEvent(workspace.on("work-queue:changed", () => this.update()));
    this.registerEvent(workspace.on("layout-change", () => this.update()));
    this.registerEvent(workspace.on("window-open", (_, win) => this.listen(win.document)));
    for (const doc of this.documents()) this.listen(doc);
    if (workspace.layoutReady) this.redrawOpenNotes();
    workspace.onLayoutReady(() => this.update());
  }
  onunload() {
    this.checklist.stop(this.documents());
    for (const doc of this.documents()) removeLinks(doc);
  }
  host() {
    const queue = () => this.getPlugin("core-work-queue");
    return {
      ready: () => canAsk(queue()),
      exists: (id) => this.tickets().has(id),
      ask: (prompt) => askTicket(queue(), prompt),
      heading: (note, line) => this.app.metadataCache.getFileCache(note)?.headings?.filter((h) => h.position.start.line < line).at(-1)?.heading,
      process: async (note, change) => {
        const file = this.app.vault.getFileByPath(note.path);
        if (file) await this.app.vault.process(file, change);
        return !!file;
      },
      button: (parent, busy, onClick) => {
        const label = busy ? "Making a ticket" : "Make a ticket";
        const margin = parent.createSpan();
        const button = import_helenite.ui.button(margin, { variant: "icon", icon: busy ? "loader-circle" : "ticket-plus", label, onClick });
        button.setBusy(busy);
        (0, import_obsidian.setTooltip)(button.el, label);
        return margin;
      },
      say: (message) => void import_helenite.ui.notice(message, { kind: "error", timeoutMs: 0 })
    };
  }
  documents() {
    const docs = /* @__PURE__ */ new Set([document]);
    this.app.workspace.iterateAllLeaves((leaf) => {
      const doc = leaf.view.containerEl?.ownerDocument;
      if (doc) docs.add(doc);
    });
    return docs;
  }
  /** One listener for every link, so there is none to remove when a note closes. */
  listen(doc) {
    this.registerDomEvent(doc, "click", (e) => this.follow(e), { capture: true });
    this.registerDomEvent(doc, "keydown", (e) => e.key === "Enter" && this.follow(e), { capture: true });
  }
  follow(e) {
    const link = e.target?.closest?.(`a.${LINK}`);
    const id = link?.dataset.ticket;
    if (!id) return;
    e.preventDefault();
    e.stopPropagation();
    if (!this.tickets().size) return this.update();
    void openTicket(this.getPlugin, id).then((opened) => {
      if (!opened) import_helenite.ui.notice(`Could not open ${id} in the work queue.`, { kind: "error" });
    });
  }
  update() {
    const tickets = this.tickets();
    const documents = this.documents();
    for (const doc of documents) updateLinks(doc, tickets, draw);
    if (tickets !== this.last && Array.from(tickets.keys()).some((id) => !this.last.has(id))) this.markOpenNotes(tickets);
    this.last = tickets;
    for (const doc of documents) this.checklist.update(doc);
  }
  /** Turned on with notes open: drawn again, so that their checklist lines are known. Each keeps its place. */
  redrawOpenNotes() {
    for (const { view } of this.app.workspace.getLeavesOfType("markdown")) {
      if (!(view instanceof import_obsidian.MarkdownView) || view.getMode() !== "preview") continue;
      const top = view.previewMode.getScroll();
      view.previewMode.rerender(true);
      view.previewMode.applyScroll(top);
    }
  }
  markOpenNotes(tickets) {
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const views = leaf.view.containerEl?.querySelectorAll(".markdown-preview-view");
      views?.forEach((el) => markLinks(el, tickets, draw));
    }
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2ZpbmQudHMiLCAiLi4vc3JjL3N0YXR1cy50cyIsICIuLi9zcmMvbWFyay50cyIsICIuLi9zcmMvdGFza3MudHMiLCAiLi4vc3JjL2NoZWNrbGlzdC50cyIsICIuLi9zcmMvcXVldWUudHMiLCAiLi4vc3JjL3RpY2tldC50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gVGlja2V0IGxpbmtzOiBhIHdvcmsgcXVldWUgdGlja2V0J3MgaWQgaW4gYSBub3RlIGlzIGEgbGluayB3aXRoIGl0cyBzdGF0dXMgYmVzaWRlIGl0LCBhbmQgYW4gb3BlbiBjaGVja2xpc3QgbGluZSBoYXMgYVxuLy8gYnV0dG9uIHRoYXQgbWFrZXMgaXQgYSB0aWNrZXQuXG5pbXBvcnQgeyBNYXJrZG93blZpZXcsIFBsdWdpbiwgc2V0VG9vbHRpcCwgdHlwZSBURmlsZSB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgQ2hlY2tsaXN0LCB0eXBlIEhvc3QgfSBmcm9tICcuL2NoZWNrbGlzdCc7XG5pbXBvcnQgeyBMSU5LLCBtYXJrTGlua3MsIHJlbW92ZUxpbmtzLCB1cGRhdGVMaW5rcywgdHlwZSBEcmF3IH0gZnJvbSAnLi9tYXJrJztcbmltcG9ydCB7IG9wZW5UaWNrZXQsIHRpY2tldFJlYWRlciwgdHlwZSBMb29rdXAgfSBmcm9tICcuL3F1ZXVlJztcbmltcG9ydCB7IGFza1RpY2tldCwgY2FuQXNrIH0gZnJvbSAnLi90aWNrZXQnO1xuXG5jb25zdCBkcmF3OiBEcmF3ID0ge1xuICBkb3QocGFyZW50LCB7IHRvbmUsIGxhYmVsLCBwdWxzZSB9KSB7XG4gICAgY29uc3QgZG90ID0gdWkuc3RhdHVzRG90KHBhcmVudCwgdG9uZSwgbGFiZWwsIHsgcHVsc2UgfSk7XG4gICAgLy8gVGhlIGxpbmsncyBvd24gdG9vbHRpcCBzYXlzIHRoZSBzdGF0dXM7IGEgc2Vjb25kIG9uZSBvbiB0aGUgZG90IHdvdWxkIGNvdmVyIGl0LlxuICAgIGRvdC5yZW1vdmVBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnKTtcbiAgICBkb3QucmVtb3ZlQXR0cmlidXRlKCd0aXRsZScpO1xuICAgIGRvdC5zZXRBdHRyaWJ1dGUoJ2FyaWEtaGlkZGVuJywgJ3RydWUnKTtcbiAgfSxcbiAgdG9vbHRpcDogKGVsLCB0ZXh0KSA9PiBzZXRUb29sdGlwKGVsLCB0ZXh0KSxcbn07XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIFRpY2tldExpbmtzUGx1Z2luIGV4dGVuZHMgUGx1Z2luIHtcbiAgcHJpdmF0ZSByZWFkb25seSBnZXRQbHVnaW4gPSAoaWQ6IHN0cmluZyk6IHVua25vd24gPT4gKHRoaXMuYXBwIGFzIGFueSkucGx1Z2lucz8uZ2V0UGx1Z2luPy4oaWQpO1xuICBwcml2YXRlIHJlYWRvbmx5IHRpY2tldHMgPSB0aWNrZXRSZWFkZXIodGhpcy5nZXRQbHVnaW4pO1xuICAvKiogVGhlIHRpY2tldHMgYXQgdGhlIGxhc3QgbG9vazogYSBub3RlIGRyYXduIGJlZm9yZSB0aGUgcXVldWUgaGFkIHJlYWQgb25lIGlzIGxpbmtlZCBvbmNlIGl0IGlzIHRoZXJlLiAqL1xuICBwcml2YXRlIGxhc3Q6IExvb2t1cCA9IG5ldyBNYXAoKTtcbiAgcHJpdmF0ZSByZWFkb25seSBjaGVja2xpc3QgPSBuZXcgQ2hlY2tsaXN0KHRoaXMuaG9zdCgpKTtcblxuICBvbmxvYWQoKTogdm9pZCB7XG4gICAgdGhpcy5yZWdpc3Rlck1hcmtkb3duUG9zdFByb2Nlc3NvcigoZWwsIGN0eCkgPT4ge1xuICAgICAgbWFya0xpbmtzKGVsLCB0aGlzLnRpY2tldHMoKSwgZHJhdyk7XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguZ2V0U2VjdGlvbkluZm8oZWwpO1xuICAgICAgY29uc3Qgbm90ZSA9IHNvdXJjZSAmJiB0aGlzLmFwcC52YXVsdC5nZXRGaWxlQnlQYXRoKGN0eC5zb3VyY2VQYXRoKTtcbiAgICAgIGlmIChub3RlKSB0aGlzLmNoZWNrbGlzdC5kcmF3bihlbCwgbm90ZSwgc291cmNlKTtcbiAgICB9KTtcbiAgICBjb25zdCB7IHdvcmtzcGFjZSB9ID0gdGhpcy5hcHA7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KCh3b3Jrc3BhY2UgYXMgYW55KS5vbignd29yay1xdWV1ZTpjaGFuZ2VkJywgKCkgPT4gdGhpcy51cGRhdGUoKSkpO1xuICAgIC8vIEEgcGx1Z2luIHR1cm5lZCBvbiBvciBvZmYgc2F5cyBub3RoaW5nOyBhIGxheW91dCBjaGFuZ2UgaXMgd2hlbiB0aGUgcXVldWUgaXMgbG9va2VkIGZvciBhZ2Fpbi5cbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQod29ya3NwYWNlLm9uKCdsYXlvdXQtY2hhbmdlJywgKCkgPT4gdGhpcy51cGRhdGUoKSkpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh3b3Jrc3BhY2Uub24oJ3dpbmRvdy1vcGVuJywgKF8sIHdpbikgPT4gdGhpcy5saXN0ZW4od2luLmRvY3VtZW50KSkpO1xuICAgIGZvciAoY29uc3QgZG9jIG9mIHRoaXMuZG9jdW1lbnRzKCkpIHRoaXMubGlzdGVuKGRvYyk7XG4gICAgaWYgKHdvcmtzcGFjZS5sYXlvdXRSZWFkeSkgdGhpcy5yZWRyYXdPcGVuTm90ZXMoKTtcbiAgICB3b3Jrc3BhY2Uub25MYXlvdXRSZWFkeSgoKSA9PiB0aGlzLnVwZGF0ZSgpKTtcbiAgfVxuXG4gIG9udW5sb2FkKCk6IHZvaWQge1xuICAgIHRoaXMuY2hlY2tsaXN0LnN0b3AodGhpcy5kb2N1bWVudHMoKSk7XG4gICAgZm9yIChjb25zdCBkb2Mgb2YgdGhpcy5kb2N1bWVudHMoKSkgcmVtb3ZlTGlua3MoZG9jKTtcbiAgfVxuXG4gIHByaXZhdGUgaG9zdCgpOiBIb3N0IHtcbiAgICBjb25zdCBxdWV1ZSA9ICgpID0+IHRoaXMuZ2V0UGx1Z2luKCdjb3JlLXdvcmstcXVldWUnKTtcbiAgICByZXR1cm4ge1xuICAgICAgcmVhZHk6ICgpID0+IGNhbkFzayhxdWV1ZSgpKSxcbiAgICAgIGV4aXN0czogKGlkKSA9PiB0aGlzLnRpY2tldHMoKS5oYXMoaWQpLFxuICAgICAgYXNrOiAocHJvbXB0KSA9PiBhc2tUaWNrZXQocXVldWUoKSwgcHJvbXB0KSxcbiAgICAgIGhlYWRpbmc6IChub3RlLCBsaW5lKSA9PiB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShub3RlIGFzIFRGaWxlKT8uaGVhZGluZ3M/LmZpbHRlcigoaCkgPT4gaC5wb3NpdGlvbi5zdGFydC5saW5lIDwgbGluZSkuYXQoLTEpPy5oZWFkaW5nLFxuICAgICAgcHJvY2VzczogYXN5bmMgKG5vdGUsIGNoYW5nZSkgPT4ge1xuICAgICAgICBjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0RmlsZUJ5UGF0aChub3RlLnBhdGgpO1xuICAgICAgICBpZiAoZmlsZSkgYXdhaXQgdGhpcy5hcHAudmF1bHQucHJvY2VzcyhmaWxlLCBjaGFuZ2UpO1xuICAgICAgICByZXR1cm4gISFmaWxlO1xuICAgICAgfSxcbiAgICAgIGJ1dHRvbjogKHBhcmVudCwgYnVzeSwgb25DbGljaykgPT4ge1xuICAgICAgICBjb25zdCBsYWJlbCA9IGJ1c3kgPyAnTWFraW5nIGEgdGlja2V0JyA6ICdNYWtlIGEgdGlja2V0JztcbiAgICAgICAgY29uc3QgbWFyZ2luID0gcGFyZW50LmNyZWF0ZVNwYW4oKTtcbiAgICAgICAgY29uc3QgYnV0dG9uID0gdWkuYnV0dG9uKG1hcmdpbiwgeyB2YXJpYW50OiAnaWNvbicsIGljb246IGJ1c3kgPyAnbG9hZGVyLWNpcmNsZScgOiAndGlja2V0LXBsdXMnLCBsYWJlbCwgb25DbGljayB9KTtcbiAgICAgICAgYnV0dG9uLnNldEJ1c3koYnVzeSk7XG4gICAgICAgIHNldFRvb2x0aXAoYnV0dG9uLmVsLCBsYWJlbCk7XG4gICAgICAgIHJldHVybiBtYXJnaW47XG4gICAgICB9LFxuICAgICAgc2F5OiAobWVzc2FnZSkgPT4gdm9pZCB1aS5ub3RpY2UobWVzc2FnZSwgeyBraW5kOiAnZXJyb3InLCB0aW1lb3V0TXM6IDAgfSksXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgZG9jdW1lbnRzKCk6IFNldDxEb2N1bWVudD4ge1xuICAgIGNvbnN0IGRvY3MgPSBuZXcgU2V0KFtkb2N1bWVudF0pO1xuICAgIHRoaXMuYXBwLndvcmtzcGFjZS5pdGVyYXRlQWxsTGVhdmVzKChsZWFmKSA9PiB7XG4gICAgICBjb25zdCBkb2MgPSAobGVhZi52aWV3IGFzIHsgY29udGFpbmVyRWw/OiBIVE1MRWxlbWVudCB9KS5jb250YWluZXJFbD8ub3duZXJEb2N1bWVudDtcbiAgICAgIGlmIChkb2MpIGRvY3MuYWRkKGRvYyk7XG4gICAgfSk7XG4gICAgcmV0dXJuIGRvY3M7XG4gIH1cblxuICAvKiogT25lIGxpc3RlbmVyIGZvciBldmVyeSBsaW5rLCBzbyB0aGVyZSBpcyBub25lIHRvIHJlbW92ZSB3aGVuIGEgbm90ZSBjbG9zZXMuICovXG4gIHByaXZhdGUgbGlzdGVuKGRvYzogRG9jdW1lbnQpOiB2b2lkIHtcbiAgICB0aGlzLnJlZ2lzdGVyRG9tRXZlbnQoZG9jLCAnY2xpY2snLCAoZSkgPT4gdGhpcy5mb2xsb3coZSksIHsgY2FwdHVyZTogdHJ1ZSB9KTtcbiAgICB0aGlzLnJlZ2lzdGVyRG9tRXZlbnQoZG9jLCAna2V5ZG93bicsIChlKSA9PiBlLmtleSA9PT0gJ0VudGVyJyAmJiB0aGlzLmZvbGxvdyhlKSwgeyBjYXB0dXJlOiB0cnVlIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBmb2xsb3coZTogRXZlbnQpOiB2b2lkIHtcbiAgICBjb25zdCBsaW5rID0gKGUudGFyZ2V0IGFzIEVsZW1lbnQgfCBudWxsKT8uY2xvc2VzdD8uPEhUTUxFbGVtZW50PihgYS4ke0xJTkt9YCk7XG4gICAgY29uc3QgaWQgPSBsaW5rPy5kYXRhc2V0LnRpY2tldDtcbiAgICBpZiAoIWlkKSByZXR1cm47XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgaWYgKCF0aGlzLnRpY2tldHMoKS5zaXplKSByZXR1cm4gdGhpcy51cGRhdGUoKTtcbiAgICB2b2lkIG9wZW5UaWNrZXQodGhpcy5nZXRQbHVnaW4sIGlkKS50aGVuKChvcGVuZWQpID0+IHtcbiAgICAgIGlmICghb3BlbmVkKSB1aS5ub3RpY2UoYENvdWxkIG5vdCBvcGVuICR7aWR9IGluIHRoZSB3b3JrIHF1ZXVlLmAsIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlKCk6IHZvaWQge1xuICAgIGNvbnN0IHRpY2tldHM6IExvb2t1cCA9IHRoaXMudGlja2V0cygpO1xuICAgIGNvbnN0IGRvY3VtZW50cyA9IHRoaXMuZG9jdW1lbnRzKCk7XG4gICAgZm9yIChjb25zdCBkb2Mgb2YgZG9jdW1lbnRzKSB1cGRhdGVMaW5rcyhkb2MsIHRpY2tldHMsIGRyYXcpO1xuICAgIGlmICh0aWNrZXRzICE9PSB0aGlzLmxhc3QgJiYgQXJyYXkuZnJvbSh0aWNrZXRzLmtleXMoKSkuc29tZSgoaWQpID0+ICF0aGlzLmxhc3QuaGFzKGlkKSkpIHRoaXMubWFya09wZW5Ob3Rlcyh0aWNrZXRzKTtcbiAgICB0aGlzLmxhc3QgPSB0aWNrZXRzO1xuICAgIGZvciAoY29uc3QgZG9jIG9mIGRvY3VtZW50cykgdGhpcy5jaGVja2xpc3QudXBkYXRlKGRvYyk7XG4gIH1cblxuICAvKiogVHVybmVkIG9uIHdpdGggbm90ZXMgb3BlbjogZHJhd24gYWdhaW4sIHNvIHRoYXQgdGhlaXIgY2hlY2tsaXN0IGxpbmVzIGFyZSBrbm93bi4gRWFjaCBrZWVwcyBpdHMgcGxhY2UuICovXG4gIHByaXZhdGUgcmVkcmF3T3Blbk5vdGVzKCk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgeyB2aWV3IH0gb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZSgnbWFya2Rvd24nKSkge1xuICAgICAgaWYgKCEodmlldyBpbnN0YW5jZW9mIE1hcmtkb3duVmlldykgfHwgdmlldy5nZXRNb2RlKCkgIT09ICdwcmV2aWV3JykgY29udGludWU7XG4gICAgICBjb25zdCB0b3AgPSB2aWV3LnByZXZpZXdNb2RlLmdldFNjcm9sbCgpO1xuICAgICAgdmlldy5wcmV2aWV3TW9kZS5yZXJlbmRlcih0cnVlKTtcbiAgICAgIHZpZXcucHJldmlld01vZGUuYXBwbHlTY3JvbGwodG9wKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIG1hcmtPcGVuTm90ZXModGlja2V0czogTG9va3VwKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBsZWFmIG9mIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoJ21hcmtkb3duJykpIHtcbiAgICAgIGNvbnN0IHZpZXdzID0gKGxlYWYudmlldyBhcyB7IGNvbnRhaW5lckVsPzogSFRNTEVsZW1lbnQgfSkuY29udGFpbmVyRWw/LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCcubWFya2Rvd24tcHJldmlldy12aWV3Jyk7XG4gICAgICB2aWV3cz8uZm9yRWFjaCgoZWwpID0+IG1hcmtMaW5rcyhlbCwgdGlja2V0cywgZHJhdykpO1xuICAgIH1cbiAgfVxufVxuIiwgIi8vIEZpbmRzIHRpY2tldCBpZHMgaW4gYSBydW4gb2YgdGV4dC4gUHVyZTogd2hhdCBjb3VudHMgYXMgYSB0aWNrZXQgaXMgdGhlIGNhbGxlcidzIHRvIHNheS5cblxuZXhwb3J0IGludGVyZmFjZSBGb3VuZCB7XG4gIHN0YXJ0OiBudW1iZXI7XG4gIGVuZDogbnVtYmVyO1xuICBpZDogc3RyaW5nO1xufVxuXG4vKiogQSBwcm9qZWN0J3MgbmFtZSBpbiBjYXBpdGFscyAoaXQgbWF5IGhvbGQgaHlwaGVucyksIHRoZW4gdGhlIHRpY2tldCdzIG51bWJlci4gKi9cbmNvbnN0IElEID0gL1tBLVpdW0EtWjAtOV0qKD86LVtBLVowLTldKykqLVswLTldKy9nO1xuLyoqIEJlZm9yZSBhbiBpZCwgdGhlc2UgbWFrZSBpdCBwYXJ0IG9mIGEgbG9uZ2VyIHdvcmQsIGEgcGF0aCBvciBhbiBhZGRyZXNzLiAqL1xuY29uc3QgQkVGT1JFID0gL1tcXHB7TH1cXHB7Tn1fXFwtL1xcXFwuQCM9Jj8lK35dJC91O1xuLyoqIEFmdGVyIGl0OiBtb3JlIHdvcmQgb3IgcGF0aCwgb3IgYSBkb3QgdGhhdCBsZWFkcyBvbiwgYXMgaW4gYSBmaWxlIG5hbWUuICovXG5jb25zdCBBRlRFUiA9IC9eKD86W1xccHtMfVxccHtOfV9cXC0vXFxcXEBdfFxcLltcXHB7TH1cXHB7Tn1fXSkvdTtcbmNvbnN0IEFERFJFU1MgPSAvOlxcL1xcL3xeXFxXKnd3d1xcLi9pO1xuXG4vKiogVGhlIHdob2xlIGlkcyBpbiBgdGV4dGAgdGhhdCBgZXhpc3RzYCBhY2NlcHRzLCBpbiBvcmRlci4gKi9cbmV4cG9ydCBmdW5jdGlvbiBmaW5kSWRzKHRleHQ6IHN0cmluZywgZXhpc3RzOiAoaWQ6IHN0cmluZykgPT4gYm9vbGVhbik6IEZvdW5kW10ge1xuICBjb25zdCBmb3VuZDogRm91bmRbXSA9IFtdO1xuICBmb3IgKGNvbnN0IG0gb2YgdGV4dC5tYXRjaEFsbChJRCkpIHtcbiAgICBjb25zdCBzdGFydCA9IG0uaW5kZXg7XG4gICAgY29uc3QgZW5kID0gc3RhcnQgKyBtWzBdLmxlbmd0aDtcbiAgICBpZiAoIWV4aXN0cyhtWzBdKSB8fCBCRUZPUkUudGVzdCh0ZXh0LnNsaWNlKE1hdGgubWF4KDAsIHN0YXJ0IC0gMiksIHN0YXJ0KSkgfHwgQUZURVIudGVzdCh0ZXh0LnNsaWNlKGVuZCwgZW5kICsgMykpKSBjb250aW51ZTtcbiAgICAvLyBUaGUgcnVuIHdpdGhvdXQgc3BhY2VzIHRoYXQgaG9sZHMgdGhlIGlkOiBhbiBhZGRyZXNzIGFueXdoZXJlIGluIGl0IHRha2VzIHRoZSBpZCB3aXRoIGl0LlxuICAgIGNvbnN0IGZyb20gPSB0ZXh0LnNsaWNlKDAsIHN0YXJ0KS5zZWFyY2goL1xcUyokLyk7XG4gICAgY29uc3QgdG8gPSBlbmQgKyAvXlxcUyovLmV4ZWModGV4dC5zbGljZShlbmQpKSFbMF0ubGVuZ3RoO1xuICAgIGlmIChBRERSRVNTLnRlc3QodGV4dC5zbGljZShmcm9tLCB0bykpKSBjb250aW51ZTtcbiAgICBmb3VuZC5wdXNoKHsgc3RhcnQsIGVuZCwgaWQ6IG1bMF0gfSk7XG4gIH1cbiAgcmV0dXJuIGZvdW5kO1xufVxuIiwgIi8vIFRoZSBib2FyZCdzIGRvdHM6IFNUQVRVU19ET1QgaW4gSGVsZW5pdGUncyBwbHVnaW5zL2NvcmUtd29yay1xdWV1ZS9zcmMvY2FyZC50cy4gS2VlcCB0aGUgdHdvIGluIHN0ZXAuXG5cbmV4cG9ydCBpbnRlcmZhY2UgRG90IHtcbiAgdG9uZTogJ2RlZmF1bHQnIHwgJ2FjY2VudCcgfCAnd2FybmluZycgfCAnc3VjY2Vzcyc7XG4gIGxhYmVsOiBzdHJpbmc7XG4gIHB1bHNlPzogYm9vbGVhbjtcbn1cblxuY29uc3QgU1RBVFVTX0RPVDogUmVjb3JkPHN0cmluZywgRG90PiA9IHtcbiAgYmFja2xvZzogeyB0b25lOiAnZGVmYXVsdCcsIGxhYmVsOiAnQmFja2xvZycgfSxcbiAgcmVhZHk6IHsgdG9uZTogJ2RlZmF1bHQnLCBsYWJlbDogJ1JlYWR5JyB9LFxuICBwcmVwYXJpbmc6IHsgdG9uZTogJ2FjY2VudCcsIGxhYmVsOiAnUHJlcGFyaW5nJywgcHVsc2U6IHRydWUgfSxcbiAgJ2VuZy1yZWFkeSc6IHsgdG9uZTogJ2RlZmF1bHQnLCBsYWJlbDogJ0VuZ2luZWVyaW5nIFJlYWR5JyB9LFxuICBkb2luZzogeyB0b25lOiAnYWNjZW50JywgbGFiZWw6ICdSdW5uaW5nJywgcHVsc2U6IHRydWUgfSxcbiAgdGVzdGluZzogeyB0b25lOiAnYWNjZW50JywgbGFiZWw6ICdUZXN0aW5nJywgcHVsc2U6IHRydWUgfSxcbiAgcmV2aWV3OiB7IHRvbmU6ICd3YXJuaW5nJywgbGFiZWw6ICdOZWVkcyB5b3UnLCBwdWxzZTogdHJ1ZSB9LFxuICBkb25lOiB7IHRvbmU6ICdzdWNjZXNzJywgbGFiZWw6ICdEb25lJyB9LFxuICBkcm9wcGVkOiB7IHRvbmU6ICdkZWZhdWx0JywgbGFiZWw6ICdEcm9wcGVkJyB9LFxufTtcblxuLyoqIEEgc3RhdHVzIHRoaXMgdmVyc2lvbiBkb2VzIG5vdCBrbm93IHNob3dzIGFzIGl0cyBvd24gbmFtZSwgd2l0aCBhIHBsYWluIGRvdC4gKi9cbmV4cG9ydCBjb25zdCBkb3RGb3IgPSAoc3RhdHVzOiBzdHJpbmcpOiBEb3QgPT4gU1RBVFVTX0RPVFtzdGF0dXNdID8/IHsgdG9uZTogJ2RlZmF1bHQnLCBsYWJlbDogc3RhdHVzIH07XG4iLCAiLy8gVHVybnMgdGhlIHRpY2tldCBpZHMgb2YgYSByZW5kZXJlZCBub3RlIGludG8gbGlua3MsIGFuZCBrZWVwcyB0aGVtIHVwIHRvIGRhdGUuIE9ubHkgdGhlIGRyYXdpbmcgY2hhbmdlcywgbmV2ZXIgdGhlIG5vdGUuXG5pbXBvcnQgeyBmaW5kSWRzIH0gZnJvbSAnLi9maW5kJztcbmltcG9ydCB0eXBlIHsgTG9va3VwLCBUaWNrZXQgfSBmcm9tICcuL3F1ZXVlJztcbmltcG9ydCB7IGRvdEZvciwgdHlwZSBEb3QgfSBmcm9tICcuL3N0YXR1cyc7XG5cbmV4cG9ydCBjb25zdCBMSU5LID0gJ3RpY2tldC1saW5rJztcblxuLyoqIFRleHQgdGhhdCBpcyBsZWZ0IGFsb25lOiBjb2RlLCBsaW5rcyAob3VycyBpbmNsdWRlZCksIGNvbnRyb2xzLCBkcmF3aW5ncywgdGhlIGVkaXRvciBhbmQgdGhlIG5vdGUncyBvd24gaGVhZGVyLiAqL1xuY29uc3QgU0tJUCA9ICdhLCBjb2RlLCBwcmUsIHNjcmlwdCwgc3R5bGUsIHRleHRhcmVhLCBidXR0b24sIHNlbGVjdCwgaW5wdXQsIHN2ZywgbWp4LWNvbnRhaW5lciwgLm1hdGgsIC5mcm9udG1hdHRlciwgLm1ldGFkYXRhLWNvbnRhaW5lciwgLmlubGluZS10aXRsZSwgLmNtLWNvbnRlbnQsIFtjb250ZW50ZWRpdGFibGU9XCJ0cnVlXCJdJztcblxuZXhwb3J0IGludGVyZmFjZSBEcmF3IHtcbiAgZG90KHBhcmVudDogSFRNTEVsZW1lbnQsIGRvdDogRG90KTogdm9pZDtcbiAgdG9vbHRpcChlbDogSFRNTEVsZW1lbnQsIHRleHQ6IHN0cmluZyk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGRyZXNzKGxpbms6IEhUTUxFbGVtZW50LCB0aWNrZXQ6IFRpY2tldCwgZHJhdzogRHJhdyk6IHZvaWQge1xuICBjb25zdCBkb3QgPSBkb3RGb3IodGlja2V0LnN0YXR1cyk7XG4gIGNvbnN0IHRpcCA9IGAke3RpY2tldC50aXRsZX0gXHUwMEI3ICR7ZG90LmxhYmVsfWA7XG4gIGNvbnN0IHN0YXRlID0gYCR7dGlja2V0LnN0YXR1c31cXG4ke3RpcH1gO1xuICBpZiAobGluay5kYXRhc2V0LnN0YXRlID09PSBzdGF0ZSkgcmV0dXJuO1xuICBsaW5rLmRhdGFzZXQuc3RhdGUgPSBzdGF0ZTtcbiAgbGluay5xdWVyeVNlbGVjdG9yKCcuaGVsLXN0YXR1cy1kb3QnKT8ucmVtb3ZlKCk7XG4gIGRyYXcuZG90KGxpbmssIGRvdCk7XG4gIGxpbmsucHJlcGVuZChsaW5rLmxhc3RFbGVtZW50Q2hpbGQhKTtcbiAgZHJhdy50b29sdGlwKGxpbmssIHRpcCk7XG59XG5cbi8qKiBMaW5rcyBldmVyeSBpZCB1bmRlciBgcm9vdGAgdGhhdCBuYW1lcyBhIHRpY2tldC4gUnVubmluZyBpdCBhZ2FpbiBjaGFuZ2VzIG5vdGhpbmcuICovXG5leHBvcnQgZnVuY3Rpb24gbWFya0xpbmtzKHJvb3Q6IEhUTUxFbGVtZW50LCB0aWNrZXRzOiBMb29rdXAsIGRyYXc6IERyYXcpOiB2b2lkIHtcbiAgaWYgKCF0aWNrZXRzLnNpemUpIHJldHVybjtcbiAgY29uc3QgZG9jID0gcm9vdC5vd25lckRvY3VtZW50O1xuICBjb25zdCB3YWxrZXIgPSBkb2MuY3JlYXRlVHJlZVdhbGtlcihyb290LCA0IC8qIE5vZGVGaWx0ZXIuU0hPV19URVhUICovKTtcbiAgY29uc3QgdGV4dHM6IFRleHRbXSA9IFtdO1xuICBmb3IgKGxldCBub2RlID0gd2Fsa2VyLm5leHROb2RlKCk7IG5vZGU7IG5vZGUgPSB3YWxrZXIubmV4dE5vZGUoKSkge1xuICAgIGNvbnN0IHRleHQgPSBub2RlIGFzIFRleHQ7XG4gICAgaWYgKHRleHQuZGF0YS5pbmNsdWRlcygnLScpICYmICF0ZXh0LnBhcmVudEVsZW1lbnQ/LmNsb3Nlc3QoU0tJUCkpIHRleHRzLnB1c2godGV4dCk7XG4gIH1cbiAgZm9yIChjb25zdCB0ZXh0IG9mIHRleHRzKSB7XG4gICAgY29uc3QgZm91bmQgPSBmaW5kSWRzKHRleHQuZGF0YSwgKGlkKSA9PiB0aWNrZXRzLmhhcyhpZCkpO1xuICAgIC8vIEZyb20gdGhlIGVuZCwgc28gdGhhdCB0aGUgZWFybGllciBwb3NpdGlvbnMgc3RpbGwgaG9sZC5cbiAgICBmb3IgKGNvbnN0IHsgc3RhcnQsIGVuZCwgaWQgfSBvZiBmb3VuZC5yZXZlcnNlKCkpIHtcbiAgICAgIGNvbnN0IGlkXyA9IHRleHQuc3BsaXRUZXh0KHN0YXJ0KTtcbiAgICAgIGlkXy5zcGxpdFRleHQoZW5kIC0gc3RhcnQpO1xuICAgICAgY29uc3QgbGluayA9IGRvYy5jcmVhdGVFbGVtZW50KCdhJyk7XG4gICAgICBsaW5rLmNsYXNzTmFtZSA9IExJTks7XG4gICAgICBsaW5rLmRhdGFzZXQudGlja2V0ID0gaWQ7XG4gICAgICBsaW5rLnRhYkluZGV4ID0gMDtcbiAgICAgIGxpbmsuc2V0QXR0cmlidXRlKCdyb2xlJywgJ2xpbmsnKTtcbiAgICAgIGlkXy5yZXBsYWNlV2l0aChsaW5rKTtcbiAgICAgIGxpbmsuYXBwZW5kKGlkXyk7XG4gICAgICBkcmVzcyhsaW5rLCB0aWNrZXRzLmdldChpZCkhLCBkcmF3KTtcbiAgICB9XG4gIH1cbn1cblxuLyoqIFBsYWluIHRleHQgYWdhaW4uICovXG5mdW5jdGlvbiB1bmxpbmsobGluazogRWxlbWVudCk6IHZvaWQge1xuICBjb25zdCBwYXJlbnQgPSBsaW5rLnBhcmVudE5vZGUhO1xuICBsaW5rLnJlcGxhY2VXaXRoKGxpbmsub3duZXJEb2N1bWVudC5jcmVhdGVUZXh0Tm9kZShsaW5rLnRleHRDb250ZW50ID8/ICcnKSk7XG4gIHBhcmVudC5ub3JtYWxpemUoKTtcbn1cblxuLyoqIEJyaW5ncyB0aGUgbGlua3MgdW5kZXIgYHJvb3RgIHVwIHRvIGRhdGUgaW4gcGxhY2U7IG9uZSB3aG9zZSB0aWNrZXQgaXMgZ29uZSBnb2VzIGJhY2sgdG8gdGV4dC4gKi9cbmV4cG9ydCBmdW5jdGlvbiB1cGRhdGVMaW5rcyhyb290OiBQYXJlbnROb2RlLCB0aWNrZXRzOiBMb29rdXAsIGRyYXc6IERyYXcpOiB2b2lkIHtcbiAgZm9yIChjb25zdCBsaW5rIG9mIEFycmF5LmZyb20ocm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PihgYS4ke0xJTkt9YCkpKSB7XG4gICAgY29uc3QgdGlja2V0ID0gdGlja2V0cy5nZXQobGluay5kYXRhc2V0LnRpY2tldCA/PyAnJyk7XG4gICAgaWYgKHRpY2tldCkgZHJlc3MobGluaywgdGlja2V0LCBkcmF3KTtcbiAgICBlbHNlIHVubGluayhsaW5rKTtcbiAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gcmVtb3ZlTGlua3Mocm9vdDogUGFyZW50Tm9kZSk6IHZvaWQge1xuICBmb3IgKGNvbnN0IGxpbmsgb2YgQXJyYXkuZnJvbShyb290LnF1ZXJ5U2VsZWN0b3JBbGwoYGEuJHtMSU5LfWApKSkgdW5saW5rKGxpbmspO1xufVxuIiwgIi8vIFRoZSBjaGVja2xpc3QgbGluZXMgb2YgYSBub3RlJ3Mgc291cmNlOiB3aGljaCBhcmUgb3Blbiwgd2hhdCBhIHRpY2tldCBhYm91dCBvbmUgc2F5cywgYW5kIHdoZXJlIGl0cyBpZCBpcyB3cml0dGVuLlxuLy8gUHVyZTogc3RyaW5ncyBpbiwgc3RyaW5ncyBvdXQuXG5cbi8qKiBBIGxpbmUgYXMgaXQgd2FzIGRyYXduOiBpdHMgbnVtYmVyLCBhbmQgdGhlIG5vdGUncyBsaW5lcyBhdCB0aGF0IHRpbWUuICovXG5leHBvcnQgaW50ZXJmYWNlIFRhc2tMaW5lIHtcbiAgaW5kZXg6IG51bWJlcjtcbiAgbGluZXM6IHJlYWRvbmx5IHN0cmluZ1tdO1xufVxuXG5jb25zdCBPUEVOID0gL15bXFxzPl0qKD86Wy0qK118XFxkK1suKV0pXFxzK1xcWyBcXF1cXHMrKD89XFxTKS87XG4vKiogQSBsaW5lJ3MgdGV4dCwgdGhlbiB0aGUgcGFydHMgdGhhdCBzdGF5IGxhc3Qgb24gaXQ6IGEgYmxvY2sgaWQgKGBeYWJjYCkgYW5kIGFueSBzcGFjZSwgd2hpY2ggY2FuIGJlIGEgbGluZSBicmVhay4gKi9cbmNvbnN0IFBBUlRTID0gL14oW15dKj8pKFxccytcXF5bQS1aYS16MC05LV0rKT8oXFxzKikkLztcbmNvbnN0IFFVT1RFID0gL14oPzpcXHMqPikqLztcblxuY29uc3QgcGFydHMgPSAobGluZTogc3RyaW5nKTogW3RleHQ6IHN0cmluZywgYmxvY2s6IHN0cmluZywgc3BhY2U6IHN0cmluZ10gPT4ge1xuICBjb25zdCBtID0gUEFSVFMuZXhlYyhsaW5lKSE7XG4gIHJldHVybiBbbVsxXSwgbVsyXSA/PyAnJywgbVszXV07XG59O1xuXG4vKiogVGhlIHRleHQgb2YgYW4gb3BlbiBjaGVja2xpc3QgbGluZSwgd2l0aG91dCBpdHMgYm94IGFuZCBibG9jayBpZDsgbnVsbCB3aGVuIGl0IGlzIG5vdCBvbmUsIG9yIGlzIGVtcHR5LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG9wZW5UZXh0KGxpbmU6IHN0cmluZyB8IHVuZGVmaW5lZCk6IHN0cmluZyB8IG51bGwge1xuICBjb25zdCBib3ggPSBPUEVOLmV4ZWMobGluZSA/PyAnJyk7XG4gIGlmICghYm94KSByZXR1cm4gbnVsbDtcbiAgY29uc3QgdGV4dCA9IHBhcnRzKGAgJHtsaW5lIS5zbGljZShib3hbMF0ubGVuZ3RoKX1gKVswXS50cmltKCk7XG4gIHJldHVybiB0ZXh0IHx8IG51bGw7XG59XG5cbi8qKiBIb3cgZmFyIGEgbGluZSBpcyBpbmRlbnRlZCwgaW5zaWRlIGEgcXVvdGUgb3IgY2FsbG91dCB0b28sIGFuZCB3aGF0IHN0YW5kcyB0aGVyZS4gQSB0YWIgY291bnRzIGFzIGZvdXIuICovXG5mdW5jdGlvbiBpbmRlbnRlZChsaW5lOiBzdHJpbmcpOiB7IGluZGVudDogbnVtYmVyOyB0ZXh0OiBzdHJpbmcgfSB7XG4gIGNvbnN0IGlubmVyID0gbGluZS5zbGljZShRVU9URS5leGVjKGxpbmUpIVswXS5sZW5ndGgpO1xuICBjb25zdCB0ZXh0ID0gaW5uZXIudHJpbVN0YXJ0KCk7XG4gIHJldHVybiB7IGluZGVudDogaW5uZXIuc2xpY2UoMCwgaW5uZXIubGVuZ3RoIC0gdGV4dC5sZW5ndGgpLnJlcGxhY2UoL1xcdC9nLCAnICAgICcpLmxlbmd0aCwgdGV4dDogdGV4dC50cmltRW5kKCkgfTtcbn1cblxuLyoqIFRoZSBsaW5lcyB0aGF0IGJlbG9uZyB0byB0aGUgaXRlbTogdGhvc2UgaW5kZW50ZWQgZnVydGhlciB0aGFuIGl0LCBtb3ZlZCBvdXQgdG8gdGhlIGxlZnQgZWRnZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzdWJQb2ludHMoeyBpbmRleCwgbGluZXMgfTogVGFza0xpbmUpOiBzdHJpbmcge1xuICBjb25zdCBvd24gPSBpbmRlbnRlZChsaW5lc1tpbmRleF0pLmluZGVudDtcbiAgY29uc3QgdW5kZXI6IHsgaW5kZW50OiBudW1iZXI7IHRleHQ6IHN0cmluZyB9W10gPSBbXTtcbiAgZm9yIChjb25zdCBsaW5lIG9mIGxpbmVzLnNsaWNlKGluZGV4ICsgMSkpIHtcbiAgICBjb25zdCBhdCA9IGluZGVudGVkKGxpbmUpO1xuICAgIGlmIChhdC50ZXh0ICYmIGF0LmluZGVudCA8PSBvd24pIGJyZWFrO1xuICAgIHVuZGVyLnB1c2goYXQpO1xuICB9XG4gIGNvbnN0IGxlYXN0ID0gTWF0aC5taW4oLi4udW5kZXIuZmlsdGVyKChsKSA9PiBsLnRleHQpLm1hcCgobCkgPT4gbC5pbmRlbnQpKTtcbiAgcmV0dXJuIHVuZGVyLm1hcCgobCkgPT4gKGwudGV4dCA/ICcgJy5yZXBlYXQobC5pbmRlbnQgLSBsZWFzdCkgKyBsLnRleHQgOiAnJykpLmpvaW4oJ1xcbicpLnRyaW0oKTtcbn1cblxuLyoqIFdoYXQgTmV3IHRpY2tldCBvcGVucyB3aXRoLiBUaGUgbGluZSBsZWFkcywgYmVjYXVzZSB0aGUgZmlyc3QgbGluZSBiZWNvbWVzIHRoZSB0aXRsZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiB0aWNrZXRQcm9tcHQoYXQ6IFRhc2tMaW5lLCBwYXRoOiBzdHJpbmcsIGhlYWRpbmc/OiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBmcm9tID0gYEZyb20gdGhlIGNoZWNrbGlzdCBpbiBcXGAke3BhdGh9XFxgJHtoZWFkaW5nID8gYCwgdW5kZXIgXCIke2hlYWRpbmd9XCJgIDogJyd9LmA7XG4gIHJldHVybiBbb3BlblRleHQoYXQubGluZXNbYXQuaW5kZXhdKSwgc3ViUG9pbnRzKGF0KSwgZnJvbV0uZmlsdGVyKEJvb2xlYW4pLmpvaW4oJ1xcblxcbicpO1xufVxuXG4vKipcbiAqIFdoZXJlIHRoZSBsaW5lIGlzIGluIHRoZSBub3RlIG5vdzogYXQgaXRzIG9sZCBwbGFjZSBpZiBpdHMgdGV4dCBpcyB1bmNoYW5nZWQsIGVsc2Ugb24gdGhlIG9ubHkgbGluZSB3aXRoIHRoYXQgdGV4dCxcbiAqIGVsc2Ugbm93aGVyZSAoLTEpLiBXaXRoIGVxdWFsIGxpbmVzIHRoZSBvbGQgcGxhY2UgY291bnRzIG9ubHkgd2hpbGUgdGhlIG5vdGUgaGFzIGFzIG1hbnkgbGluZXMgYXMgYmVmb3JlOiBhZnRlciBhblxuICogaW5zZXJ0aW9uIGFub3RoZXIgb2YgdGhlbSBtYXkgc3RhbmQgdGhlcmUuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBsb2NhdGUobm93OiByZWFkb25seSBzdHJpbmdbXSwgeyBpbmRleCwgbGluZXMgfTogVGFza0xpbmUpOiBudW1iZXIge1xuICBjb25zdCB0ZXh0ID0gbGluZXNbaW5kZXhdO1xuICBjb25zdCBzYW1lOiBudW1iZXJbXSA9IFtdO1xuICBub3cuZm9yRWFjaCgobGluZSwgaSkgPT4gbGluZSA9PT0gdGV4dCAmJiBzYW1lLnB1c2goaSkpO1xuICBpZiAoc2FtZS5sZW5ndGggPT09IDEpIHJldHVybiBzYW1lWzBdO1xuICByZXR1cm4gc2FtZS5pbmNsdWRlcyhpbmRleCkgJiYgbm93Lmxlbmd0aCA9PT0gbGluZXMubGVuZ3RoID8gaW5kZXggOiAtMTtcbn1cblxuLyoqIFRoZSBub3RlIHdpdGggdGhlIGlkcyBhdCB0aGUgZW5kIG9mIHRoZSBsaW5lLCBiZWZvcmUgaXRzIGJsb2NrIGlkOyBudWxsIHdoZW4gdGhlIGxpbmUgaXMgbm90IHRvIGJlIGZvdW5kLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHdyaXRlSWRzKG5vdGU6IHN0cmluZywgYXQ6IFRhc2tMaW5lLCBpZHM6IHJlYWRvbmx5IHN0cmluZ1tdKTogc3RyaW5nIHwgbnVsbCB7XG4gIGNvbnN0IG5vdyA9IG5vdGUuc3BsaXQoJ1xcbicpO1xuICBjb25zdCBpbmRleCA9IGxvY2F0ZShub3csIGF0KTtcbiAgaWYgKGluZGV4IDwgMCkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IFt0ZXh0LCBibG9jaywgc3BhY2VdID0gcGFydHMobm93W2luZGV4XSk7XG4gIG5vd1tpbmRleF0gPSBgJHt0ZXh0fSAke2lkcy5qb2luKCcsICcpfSR7YmxvY2t9JHtzcGFjZX1gO1xuICByZXR1cm4gbm93LmpvaW4oJ1xcbicpO1xufVxuIiwgIi8vIFRoZSBidXR0b24gYmVzaWRlIGVhY2ggb3BlbiBjaGVja2xpc3QgbGluZSBvZiBhIHJlbmRlcmVkIG5vdGUsIGFuZCB3aGF0IGEgcHJlc3MgZG9lczogTmV3IHRpY2tldCBvcGVucyB3aXRoIHRoZSBsaW5lLFxuLy8gYW5kIHRoZSBpZHMgaXQgYWRkcyBhcmUgd3JpdHRlbiBhdCB0aGUgZW5kIG9mIHRoYXQgbGluZS5cbmltcG9ydCB7IGZpbmRJZHMgfSBmcm9tICcuL2ZpbmQnO1xuaW1wb3J0IHsgTElOSyB9IGZyb20gJy4vbWFyayc7XG5pbXBvcnQgeyBsb2NhdGUsIG9wZW5UZXh0LCB0aWNrZXRQcm9tcHQsIHdyaXRlSWRzLCB0eXBlIFRhc2tMaW5lIH0gZnJvbSAnLi90YXNrcyc7XG5cbmV4cG9ydCBjb25zdCBCVVRUT04gPSAndGlja2V0LW1ha2UnO1xuY29uc3QgSVRFTSA9ICdsaS50YXNrLWxpc3QtaXRlbVtkYXRhLWxpbmVdJztcbmNvbnN0IEVNQkVEID0gJy5pbnRlcm5hbC1lbWJlZCwgLm1hcmtkb3duLWVtYmVkJztcblxuLyoqIEEgbm90ZS4gVGhlIHNhbWUgb2JqZWN0IGFmdGVyIGEgcmVuYW1lLCB3aXRoIGl0cyBuZXcgcGF0aC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgTm90ZSB7XG4gIHBhdGg6IHN0cmluZztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBIb3N0IHtcbiAgLyoqIFdoZXRoZXIgYSB0aWNrZXQgY2FuIGJlIG1hZGU6IHRoZSB3b3JrIHF1ZXVlIGlzIG9uLiAqL1xuICByZWFkeSgpOiBib29sZWFuO1xuICBleGlzdHMoaWQ6IHN0cmluZyk6IGJvb2xlYW47XG4gIGFzayhwcm9tcHQ6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nW10+O1xuICBoZWFkaW5nKG5vdGU6IE5vdGUsIGxpbmU6IG51bWJlcik6IHN0cmluZyB8IHVuZGVmaW5lZDtcbiAgLyoqIENoYW5nZXMgdGhlIG5vdGUncyB0ZXh0LiBGYWxzZSB3aGVuIHRoZSBub3RlIGlzIGdvbmUuICovXG4gIHByb2Nlc3Mobm90ZTogTm90ZSwgY2hhbmdlOiAodGV4dDogc3RyaW5nKSA9PiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+O1xuICBidXR0b24ocGFyZW50OiBIVE1MRWxlbWVudCwgYnVzeTogYm9vbGVhbiwgcHJlc3M6ICgpID0+IHZvaWQpOiBIVE1MRWxlbWVudDtcbiAgc2F5KG1lc3NhZ2U6IHN0cmluZyk6IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQbGFjZSBleHRlbmRzIFRhc2tMaW5lIHtcbiAgbm90ZTogTm90ZTtcbn1cblxuY29uc3QgbmFtZU9mID0gKG5vdGU6IE5vdGUpOiBzdHJpbmcgPT4gbm90ZS5wYXRoLnJlcGxhY2UoL14uKlxcLy8sICcnKS5yZXBsYWNlKC9cXC5tZCQvLCAnJyk7XG5cbmV4cG9ydCBjbGFzcyBDaGVja2xpc3Qge1xuICBwcml2YXRlIHJlYWRvbmx5IHBsYWNlcyA9IG5ldyBXZWFrTWFwPEVsZW1lbnQsIFBsYWNlPigpO1xuICAvKiogTGluZXMgd2hvc2UgdGlja2V0IGlzIGJlaW5nIHdyaXR0ZW4uIEEgbm90ZSBkcmF3biBhZ2FpbiBtZWFud2hpbGUgZmluZHMgaXRzIGJ1c3kgYnV0dG9ucyBoZXJlLiAqL1xuICBwcml2YXRlIHJlYWRvbmx5IHdhaXRpbmcgPSBuZXcgU2V0PFBsYWNlPigpO1xuICAvKiogSWRzIHdyaXR0ZW4gaGVyZTogdGhlIGJvYXJkIGNhbiBiZSBhIG1vbWVudCBiZWhpbmQgdGhlIG5vdGUuICovXG4gIHByaXZhdGUgcmVhZG9ubHkgYWRkZWQgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgcHJpdmF0ZSBzdG9wcGVkID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IocHJpdmF0ZSByZWFkb25seSBob3N0OiBIb3N0KSB7fVxuXG4gIC8qKiBBIHNlY3Rpb24gb2YgYSBub3RlIHdhcyBkcmF3biBmcm9tIHRoZSBzb3VyY2UgdGhhdCBzdGFydHMgYXQgYGxpbmVTdGFydGAuICovXG4gIGRyYXduKHNlY3Rpb246IEhUTUxFbGVtZW50LCBub3RlOiBOb3RlLCBzb3VyY2U6IHsgdGV4dDogc3RyaW5nOyBsaW5lU3RhcnQ6IG51bWJlciB9KTogdm9pZCB7XG4gICAgbGV0IGxpbmVzOiBzdHJpbmdbXSB8IG51bGwgPSBudWxsO1xuICAgIGZvciAoY29uc3QgaXRlbSBvZiBBcnJheS5mcm9tKHNlY3Rpb24ucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oSVRFTSkpKSB7XG4gICAgICBjb25zdCBlbWJlZCA9IGl0ZW0uY2xvc2VzdChFTUJFRCk7XG4gICAgICAvLyBBIG5vdGUgc2hvd24gaW5zaWRlIHRoaXMgb25lIGNvdW50cyBpdHMgbGluZXMgZnJvbSBpdHMgb3duIHN0YXJ0LlxuICAgICAgaWYgKGVtYmVkICYmIGVtYmVkICE9PSBzZWN0aW9uICYmIHNlY3Rpb24uY29udGFpbnMoZW1iZWQpKSBjb250aW51ZTtcbiAgICAgIGxpbmVzID8/PSBzb3VyY2UudGV4dC5zcGxpdCgnXFxuJyk7XG4gICAgICBjb25zdCBpbmRleCA9IHNvdXJjZS5saW5lU3RhcnQgKyBOdW1iZXIoaXRlbS5kYXRhc2V0LmxpbmUpO1xuICAgICAgaWYgKG9wZW5UZXh0KGxpbmVzW2luZGV4XSkgPT09IG51bGwpIGNvbnRpbnVlO1xuICAgICAgdGhpcy5wbGFjZXMuc2V0KGl0ZW0sIHsgbm90ZSwgaW5kZXgsIGxpbmVzIH0pO1xuICAgICAgdGhpcy5kcmVzcyhpdGVtKTtcbiAgICB9XG4gIH1cblxuICAvKiogQnJpbmdzIHRoZSBidXR0b25zIHVuZGVyIGByb290YCB1cCB0byBkYXRlLCBhZnRlciB0aGUgcXVldWUgb3IgYSB3YWl0aW5nIGxpbmUgY2hhbmdlZC4gKi9cbiAgdXBkYXRlKHJvb3Q6IFBhcmVudE5vZGUpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IGl0ZW0gb2YgQXJyYXkuZnJvbShyb290LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KElURU0pKSkgdGhpcy5kcmVzcyhpdGVtKTtcbiAgfVxuXG4gIHN0b3Aocm9vdHM6IEl0ZXJhYmxlPFBhcmVudE5vZGU+KTogdm9pZCB7XG4gICAgdGhpcy5zdG9wcGVkID0gdHJ1ZTtcbiAgICBmb3IgKGNvbnN0IHJvb3Qgb2Ygcm9vdHMpIGZvciAoY29uc3QgZWwgb2YgQXJyYXkuZnJvbShyb290LnF1ZXJ5U2VsZWN0b3JBbGwoYC4ke0JVVFRPTn1gKSkpIGVsLnJlbW92ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmVzcyhpdGVtOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuICAgIGNvbnN0IHBsYWNlID0gdGhpcy5wbGFjZXMuZ2V0KGl0ZW0pO1xuICAgIGlmICghcGxhY2UpIHJldHVybjtcbiAgICBjb25zdCBvbGQgPSBpdGVtLnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KGA6c2NvcGUgPiAuJHtCVVRUT059YCk7XG4gICAgY29uc3Qgd2FudCA9ICF0aGlzLmhvc3QucmVhZHkoKSB8fCB0aGlzLmhhc1RpY2tldChpdGVtLCBwbGFjZSkgPyBudWxsIDogdGhpcy5pc1dhaXRpbmcocGxhY2UpID8gJ2J1c3knIDogJ2lkbGUnO1xuICAgIGlmICgob2xkPy5kYXRhc2V0LnN0YXRlID8/IG51bGwpID09PSB3YW50KSByZXR1cm47XG4gICAgb2xkPy5yZW1vdmUoKTtcbiAgICBpZiAoIXdhbnQpIHJldHVybjtcbiAgICBjb25zdCBidXR0b24gPSB0aGlzLmhvc3QuYnV0dG9uKGl0ZW0sIHdhbnQgPT09ICdidXN5JywgKCkgPT4gdm9pZCB0aGlzLm1ha2UocGxhY2UsIGl0ZW0ub3duZXJEb2N1bWVudCkpO1xuICAgIGJ1dHRvbi5jbGFzc0xpc3QuYWRkKEJVVFRPTik7XG4gICAgYnV0dG9uLmRhdGFzZXQuc3RhdGUgPSB3YW50O1xuICAgIC8vIEFmdGVyIHRoZSBib3gsIHNvIHRoYXQgVGFiIGdvZXMgZnJvbSBhIGxpbmUncyBib3ggdG8gaXRzIGJ1dHRvbi5cbiAgICBpdGVtLnF1ZXJ5U2VsZWN0b3IoJzpzY29wZSA+IGlucHV0Jyk/LmFmdGVyKGJ1dHRvbik7XG4gIH1cblxuICBwcml2YXRlIGhhc1RpY2tldChpdGVtOiBIVE1MRWxlbWVudCwgeyBpbmRleCwgbGluZXMgfTogUGxhY2UpOiBib29sZWFuIHtcbiAgICBpZiAoZmluZElkcyhsaW5lc1tpbmRleF0sIChpZCkgPT4gdGhpcy5hZGRlZC5oYXMoaWQpIHx8IHRoaXMuaG9zdC5leGlzdHMoaWQpKS5sZW5ndGgpIHJldHVybiB0cnVlO1xuICAgIHJldHVybiBBcnJheS5mcm9tKGl0ZW0ucXVlcnlTZWxlY3RvckFsbChgYS4ke0xJTkt9YCkpLnNvbWUoKGxpbmspID0+IGxpbmsuY2xvc2VzdCgnbGknKSA9PT0gaXRlbSk7XG4gIH1cblxuICBwcml2YXRlIGlzV2FpdGluZyh7IG5vdGUsIGluZGV4LCBsaW5lcyB9OiBQbGFjZSk6IGJvb2xlYW4ge1xuICAgIHJldHVybiBBcnJheS5mcm9tKHRoaXMud2FpdGluZykuc29tZSgodykgPT4gdy5ub3RlID09PSBub3RlICYmIGxvY2F0ZShsaW5lcywgdykgPT09IGluZGV4KTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgbWFrZShwbGFjZTogUGxhY2UsIGRvYzogRG9jdW1lbnQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5pc1dhaXRpbmcocGxhY2UpKSByZXR1cm47XG4gICAgdGhpcy53YWl0aW5nLmFkZChwbGFjZSk7XG4gICAgdGhpcy51cGRhdGUoZG9jKTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgeyBub3RlLCBpbmRleCB9ID0gcGxhY2U7XG4gICAgICBjb25zdCBpZHMgPSBhd2FpdCB0aGlzLmhvc3QuYXNrKHRpY2tldFByb21wdChwbGFjZSwgbm90ZS5wYXRoLCB0aGlzLmhvc3QuaGVhZGluZyhub3RlLCBpbmRleCkpKTtcbiAgICAgIGlmIChpZHMubGVuZ3RoICYmICF0aGlzLnN0b3BwZWQpIGF3YWl0IHRoaXMud3JpdGUocGxhY2UsIGlkcyk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgdGhpcy5ob3N0LnNheShlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSkpO1xuICAgIH0gZmluYWxseSB7XG4gICAgICB0aGlzLndhaXRpbmcuZGVsZXRlKHBsYWNlKTtcbiAgICAgIGlmICghdGhpcy5zdG9wcGVkKSB0aGlzLnVwZGF0ZShkb2MpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgd3JpdGUocGxhY2U6IFBsYWNlLCBpZHM6IHN0cmluZ1tdKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgZm9yIChjb25zdCBpZCBvZiBpZHMpIHRoaXMuYWRkZWQuYWRkKGlkKTtcbiAgICBjb25zdCBuYW1lcyA9IGlkcy5qb2luKCcsICcpO1xuICAgIGNvbnN0IHdlcmUgPSBpZHMubGVuZ3RoID09PSAxID8gJ3dhcycgOiAnd2VyZSc7XG4gICAgbGV0IHdyaXR0ZW4gPSBmYWxzZTtcbiAgICBsZXQgdGhlcmU6IGJvb2xlYW47XG4gICAgdHJ5IHtcbiAgICAgIHRoZXJlID0gYXdhaXQgdGhpcy5ob3N0LnByb2Nlc3MocGxhY2Uubm90ZSwgKHRleHQpID0+IHtcbiAgICAgICAgY29uc3QgbmV4dCA9IHdyaXRlSWRzKHRleHQsIHBsYWNlLCBpZHMpO1xuICAgICAgICB3cml0dGVuID0gbmV4dCAhPT0gbnVsbDtcbiAgICAgICAgcmV0dXJuIG5leHQgPz8gdGV4dDtcbiAgICAgIH0pO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t0aWNrZXQtbGlua3NdJywgZSk7XG4gICAgICByZXR1cm4gdGhpcy5ob3N0LnNheShgJHtuYW1lc30gJHt3ZXJlfSBhZGRlZCwgYnV0ICR7bmFtZU9mKHBsYWNlLm5vdGUpfSBjb3VsZCBub3QgYmUgY2hhbmdlZC5gKTtcbiAgICB9XG4gICAgaWYgKCF0aGVyZSkgdGhpcy5ob3N0LnNheShgJHtuYW1lc30gJHt3ZXJlfSBhZGRlZCwgYnV0ICR7bmFtZU9mKHBsYWNlLm5vdGUpfSBpcyBnb25lLmApO1xuICAgIGVsc2UgaWYgKCF3cml0dGVuKSB0aGlzLmhvc3Quc2F5KGAke25hbWVzfSAke3dlcmV9IGFkZGVkLiBUaGUgbGluZSBpbiAke25hbWVPZihwbGFjZS5ub3RlKX0gaGFzIGNoYW5nZWQsIHNvIG5vdGhpbmcgd2FzIHdyaXR0ZW4gdGhlcmUuYCk7XG4gIH1cbn1cbiIsICIvLyBSZWFkcyB0aGUgV29yayBxdWV1ZSBwbHVnaW4uIEl0IGlzIEhlbGVuaXRlJ3Mgb3duIGFuZCB0aGlzIGlzIG5vdCBhIGRvY3VtZW50ZWQgQVBJLCBzbyBldmVyeSBzdGVwIGlzIGd1YXJkZWQuXG5cbmV4cG9ydCBpbnRlcmZhY2UgVGlja2V0IHtcbiAgaWQ6IHN0cmluZztcbiAgdGl0bGU6IHN0cmluZztcbiAgc3RhdHVzOiBzdHJpbmc7XG59XG5cbmludGVyZmFjZSBRdWV1ZSB7XG4gIHNuYXBzaG90OiB7IGFsbDogcmVhZG9ubHkgVGlja2V0W10gfTtcbiAgb3BlblRpY2tldChpZDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPjtcbn1cblxuZnVuY3Rpb24gZmluZChnZXRQbHVnaW46IChpZDogc3RyaW5nKSA9PiB1bmtub3duKTogUXVldWUgfCBudWxsIHtcbiAgY29uc3QgcSA9IGdldFBsdWdpbignY29yZS13b3JrLXF1ZXVlJykgYXMgUGFydGlhbDxRdWV1ZT4gfCBudWxsIHwgdW5kZWZpbmVkO1xuICByZXR1cm4gcSAmJiBBcnJheS5pc0FycmF5KHEuc25hcHNob3Q/LmFsbCkgJiYgdHlwZW9mIHEub3BlblRpY2tldCA9PT0gJ2Z1bmN0aW9uJyA/IChxIGFzIFF1ZXVlKSA6IG51bGw7XG59XG5cbmV4cG9ydCB0eXBlIExvb2t1cCA9IFJlYWRvbmx5TWFwPHN0cmluZywgVGlja2V0PjtcblxuY29uc3QgTk9ORTogTG9va3VwID0gbmV3IE1hcCgpO1xuXG4vKiogRXZlcnkgcHJvamVjdCdzIHRpY2tldHMgYnkgaWQuIFRoZSBxdWV1ZSByZXBsYWNlcyBpdHMgbGlzdCBvbiBlYWNoIGNoYW5nZSwgc28gZWFjaCBsaXN0IGlzIGluZGV4ZWQgb25jZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiB0aWNrZXRSZWFkZXIoZ2V0UGx1Z2luOiAoaWQ6IHN0cmluZykgPT4gdW5rbm93bik6ICgpID0+IExvb2t1cCB7XG4gIGxldCBsaXN0OiByZWFkb25seSBUaWNrZXRbXSB8IG51bGwgPSBudWxsO1xuICBsZXQgYnlJZCA9IE5PTkU7XG4gIHJldHVybiAoKSA9PiB7XG4gICAgY29uc3QgYWxsID0gZmluZChnZXRQbHVnaW4pPy5zbmFwc2hvdC5hbGw7XG4gICAgaWYgKCFhbGwpIHJldHVybiBOT05FO1xuICAgIGlmIChhbGwgIT09IGxpc3QpIHtcbiAgICAgIGxpc3QgPSBhbGw7XG4gICAgICBieUlkID0gbmV3IE1hcChhbGwuZmlsdGVyKCh0KSA9PiB0eXBlb2YgdD8uaWQgPT09ICdzdHJpbmcnKS5tYXAoKHQpID0+IFt0LmlkLCB0XSkpO1xuICAgIH1cbiAgICByZXR1cm4gYnlJZDtcbiAgfTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIG9wZW5UaWNrZXQoZ2V0UGx1Z2luOiAoaWQ6IHN0cmluZykgPT4gdW5rbm93biwgaWQ6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICB0cnkge1xuICAgIHJldHVybiAhIShhd2FpdCBmaW5kKGdldFBsdWdpbik/Lm9wZW5UaWNrZXQoaWQpKTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGZhbHNlO1xuICB9XG59XG4iLCAiLy8gT3BlbmluZyBOZXcgdGlja2V0LiBgbmV3VGlja2V0YCBpcyB0aGUgd29yayBxdWV1ZSBwbHVnaW4ncyBvd24gbWV0aG9kLCBub3QgYSBkb2N1bWVudGVkIEFQSSwgc28gdGhlIGNhbGwgaXMgZ3VhcmRlZDpcbi8vIGFueXRoaW5nIHVuZXhwZWN0ZWQgdGhyb3dzLCBhbmQgdGhlIG5vdGUgaXMgbGVmdCBhcyBpdCB3YXMuXG5cbmludGVyZmFjZSBXb3JrUXVldWUge1xuICBuZXdUaWNrZXQocGFyZW50OiB1bmRlZmluZWQsIHByb21wdDogc3RyaW5nKTogUHJvbWlzZTx1bmtub3duPjtcbn1cblxuY29uc3QgaXNJZHMgPSAodjogdW5rbm93bik6IHYgaXMgc3RyaW5nW10gPT4gQXJyYXkuaXNBcnJheSh2KSAmJiB2LmV2ZXJ5KCh4KSA9PiB0eXBlb2YgeCA9PT0gJ3N0cmluZycpO1xuY29uc3QgQ0hBTkdFRCA9ICdUaGUgV29yayBxdWV1ZSBwbHVnaW4gaGFzIGNoYW5nZWQsIHNvIGl0cyB0aWNrZXQgY291bGQgbm90IGJlIHJlYWQuIExvb2sgb24gdGhlIGJvYXJkIGJlZm9yZSB0cnlpbmcgYWdhaW4uJztcblxuZXhwb3J0IGNvbnN0IGNhbkFzayA9IChxdWV1ZTogdW5rbm93bik6IHF1ZXVlIGlzIFdvcmtRdWV1ZSA9PiB0eXBlb2YgKHF1ZXVlIGFzIFBhcnRpYWw8V29ya1F1ZXVlPiB8IG51bGwgfCB1bmRlZmluZWQpPy5uZXdUaWNrZXQgPT09ICdmdW5jdGlvbic7XG5cbi8qKlxuICogT3BlbnMgTmV3IHRpY2tldCB3aXRoIHRoZSBwcm9tcHQgYW5kIGdpdmVzIHRoZSBpZHMgaXQgYWRkZWQsIG9uY2UgYSBkcmFmdCBzdGlsbCBiZWluZyB3cml0dGVuIGlzIGZpbGVkLiBOb25lIHdoZW4gdGhlXG4gKiBkaWFsb2cgd2FzIGNsb3NlZCwgb3Igd2hlbiB0aGUgZHJhZnQgZmFpbGVkOiB0aGUgcXVldWUgc2F5cyBzbyBpdHNlbGYuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBhc2tUaWNrZXQocXVldWU6IHVua25vd24sIHByb21wdDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmdbXT4ge1xuICBpZiAoIWNhbkFzayhxdWV1ZSkpIHRocm93IG5ldyBFcnJvcignVHVybiBvbiB0aGUgV29yayBxdWV1ZSBwbHVnaW4gdG8gbWFrZSB0aWNrZXRzLicpO1xuICBjb25zdCBhZGRlZCA9IChhd2FpdCBxdWV1ZS5uZXdUaWNrZXQodW5kZWZpbmVkLCBwcm9tcHQpKSBhcyB7IGlkcz86IHVua25vd247IGxhdGVyPzogdW5rbm93biB9IHwgbnVsbCB8IHVuZGVmaW5lZDtcbiAgaWYgKGFkZGVkID09IG51bGwpIHJldHVybiBbXTtcbiAgY29uc3QgaWRzID0gYWRkZWQubGF0ZXIgPyBhd2FpdCBhZGRlZC5sYXRlciA6IGFkZGVkLmlkcztcbiAgaWYgKCFpc0lkcyhpZHMpKSB0aHJvdyBuZXcgRXJyb3IoQ0hBTkdFRCk7XG4gIHJldHVybiBpZHM7XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFFQSxzQkFBNkQ7QUFDN0Qsc0JBQW1COzs7QUNNbkIsSUFBTSxLQUFLO0FBRVgsSUFBTSxTQUFTO0FBRWYsSUFBTSxRQUFRO0FBQ2QsSUFBTSxVQUFVO0FBR1QsU0FBUyxRQUFRLE1BQWMsUUFBMEM7QUFDOUUsUUFBTSxRQUFpQixDQUFDO0FBQ3hCLGFBQVcsS0FBSyxLQUFLLFNBQVMsRUFBRSxHQUFHO0FBQ2pDLFVBQU0sUUFBUSxFQUFFO0FBQ2hCLFVBQU0sTUFBTSxRQUFRLEVBQUUsQ0FBQyxFQUFFO0FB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
