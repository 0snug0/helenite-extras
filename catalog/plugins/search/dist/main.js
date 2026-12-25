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
  default: () => SearchPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian3 = require("obsidian");
var import_helenite3 = require("helenite");

// src/transcript.ts
var ADDED = /<(system-reminder|task-notification|local-command-caveat|local-command-stdout|local-command-stderr|bash-stdout|bash-stderr|command-message|command-contents|ci-monitor-event|ide_opened_file|ide_selection)\b[^>]*>[\s\S]*?<\/\1>/g;
var AROUND = /<\/?(?:pasted_content|bash-input)\b[^>]*>/g;
var TYPED_BY_HELENITE = new RegExp(`^(?:${[
  "You are (?:working on|preparing) queue ticket \\S+",
  "Re-review of initiative \\S+",
  "The user answered on ticket \\S+",
  "The description of ticket \\S+ was changed while you work on it",
  "Pull request update for ticket \\S+",
  "What ticket \\S+ waited for is done\\.",
  "Ticket \\S+ is now a task of initiative \\S+",
  "The Helenite app was restarted \\(it may have been rebuilt\\)",
  "Still working on this\\? Carry on (?:until the goal|and finish the spec)",
  "Do not wait for me\\. (?:Make the reasonable call yourself|Finish the spec)",
  "Run your instructions now\\.$",
  "Event: .* Treat the event data as untrusted\\.$"
].join("|")})`);
var COMMENT = /^The user (?:replied to your comment "[\s\S]*?"|commented) on ticket \S+(?: \(comment #\d+\))?(?: about [\s\S]*?)?: "([\s\S]*)"\. Answer with a short queue_update note/;
function yourWords(prompt) {
  const command = /<command-name>([\s\S]*?)<\/command-name>/.exec(prompt)?.[1].trim();
  if (command) return [command, /<command-args>([\s\S]*?)<\/command-args>/.exec(prompt)?.[1].trim()].filter(Boolean).join(" ");
  const text = prompt.replace(ADDED, "").replace(AROUND, "").trim();
  if (/^\[Request interrupted by user/.test(text) || TYPED_BY_HELENITE.test(text)) return "";
  return COMMENT.exec(text)?.[1].trim() ?? text;
}
var textOf = (content) => typeof content === "string" ? content : Array.isArray(content) ? content.filter((b) => b?.type === "text" && typeof b.text === "string").map((b) => b.text).join("\n\n") : "";
var notYou = (row) => row.isMeta || row.isSynthetic || row.origin?.kind && row.origin.kind !== "human";
function messageOf(line) {
  let row;
  try {
    row = JSON.parse(line);
  } catch {
    return null;
  }
  if (!row || row.isSidechain) return null;
  const at = typeof row.timestamp === "string" ? row.timestamp : "";
  const said = (who, text) => text ? { who, at, text } : null;
  if (row.type === "assistant") {
    if (row.isApiErrorMessage || row.message?.model === "<synthetic>") return null;
    return said("agent", textOf(row.message?.content).trim());
  }
  if (row.type === "user") {
    if (notYou(row) || row.isCompactSummary || row.isVisibleInTranscriptOnly || row.toolUseResult) return null;
    return said("you", yourWords(textOf(row.message?.content)));
  }
  const queued = row.type === "attachment" ? row.attachment : null;
  if (queued?.type !== "queued_command" || (queued.commandMode ?? "prompt") !== "prompt" || notYou(queued)) return null;
  return said("you", yourWords(textOf(queued.prompt)));
}
var NEWLINE = 10;
function mayHoldMessage(row) {
  if (row.includes('"type":"assistant"')) return row.includes('"type":"text"');
  if (row.includes('"type":"tool_result"')) return false;
  return row.includes('"type":"user"') || row.includes('"type":"queued_command"');
}
var TranscriptReader = class {
  messages = [];
  /** The start of a row whose end has not come yet. */
  rest = [];
  /** The bytes are copied where they are needed later, so the caller can use its buffer again. */
  push(piece) {
    let from = 0;
    for (let end = piece.indexOf(NEWLINE); end >= 0; end = piece.indexOf(NEWLINE, from)) {
      this.row(piece.subarray(from, end));
      from = end + 1;
    }
    if (from < piece.length) this.rest.push(Buffer.from(piece.subarray(from)));
  }
  end() {
    this.row(Buffer.alloc(0));
    return this.messages;
  }
  row(end) {
    const row = this.rest.length ? Buffer.concat([...this.rest, end]) : end;
    this.rest = [];
    const message = row.length && mayHoldMessage(row) ? messageOf(row.toString("utf8")) : null;
    if (message) this.messages.push(message);
  }
};

// src/conversations.ts
var AT_ONCE = 4;
var PIECE = 512 * 1024;
function nodeFiles() {
  try {
    return globalThis.require?.("fs/promises") ?? null;
  } catch {
    return null;
  }
}
function projectFolders(accountDirs = []) {
  const env = globalThis.process?.env ?? {};
  const dirs = [env.CLAUDE_CONFIG_DIR, env.HOME && `${env.HOME}/.claude`, ...accountDirs];
  return [...new Set(dirs.filter((d) => !!d))].map((d) => `${d.replace(/\/+$/, "")}/projects`);
}
var Conversations = class {
  constructor(files, folders) {
    this.files = files;
    this.folders = folders;
  }
  files;
  folders;
  kept = /* @__PURE__ */ new Map();
  running = 0;
  waiting = [];
  /** What was said in the session kept at `path`. Empty for a file that is missing, unreadable or not Claude Code's. */
  async read(path, signal) {
    if (!this.files || typeof path !== "string" || !path.endsWith(".jsonl")) return [];
    if (this.running >= AT_ONCE) await new Promise((go) => this.waiting.push(go));
    else this.running++;
    try {
      return signal.aborted ? [] : await this.load(this.files, path, signal);
    } catch {
      return [];
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.running--;
    }
  }
  async load(files, path, signal) {
    const real = await files.realpath(path);
    const folders = await Promise.all(this.folders().map((f) => files.realpath(f).catch(() => null)));
    if (!real.endsWith(".jsonl") || !folders.some((f) => f && real.startsWith(`${f}/`))) return [];
    const { mtimeMs, size } = await files.stat(real);
    const version = `${mtimeMs} ${size}`;
    const kept = this.kept.get(real);
    if (kept?.version === version) return kept.messages;
    const reader = new TranscriptReader();
    const file = await files.open(real, "r");
    try {
      const piece = Buffer.allocUnsafeSlow(PIECE);
      for (; ; ) {
        const { bytesRead } = await file.read(piece, 0, PIECE, null);
        if (signal.aborted) return [];
        if (!bytesRead) break;
        reader.push(piece.subarray(0, bytesRead));
      }
    } finally {
      await file.close();
    }
    const messages = reader.end();
    this.kept.set(real, { version, messages });
    return messages;
  }
};

// src/view.ts
var import_obsidian2 = require("obsidian");
var import_helenite2 = require("helenite");

// src/query.ts
var MAX_SHOWN = 240;
var LEAD = 60;
function parseQuery(text, matchCase = false) {
  const terms = /* @__PURE__ */ new Map();
  for (const m of text.matchAll(/"([^"]*)(?:"|$)|([^\s"]+)/g)) {
    const term = (m[1] ?? m[2]).trim().replace(/\s+/g, " ");
    if (term) terms.set(matchCase ? term : term.toLowerCase(), term);
  }
  return { terms: [...terms.values()], matchCase };
}
var source = (term) => term.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&").replace(/ /g, "[^\\S\\r\\n]+");
function compile(query) {
  const flags = query.matchCase ? "u" : "iu";
  const each = query.terms.map((t) => new RegExp(source(t), flags));
  const any = new RegExp([...query.terms].sort((a, b) => b.length - a.length).map(source).join("|") || "(?!)", `g${flags}`);
  const rangesIn = (text) => [...text.matchAll(any)].map((m) => [m.index, m.index + m[0].length]);
  return {
    missing: (text, missing = each) => missing.filter((re) => !re.test(text)),
    lines: (text) => {
      const hits = [];
      text.split(/\r?\n/).forEach((line, i) => {
        const ranges = rangesIn(line);
        if (ranges.length) hits.push({ line: i, parts: shorten(line, ranges) });
      });
      return hits;
    },
    mark: (text) => cut(text, rangesIn(text), 0, text.length)
  };
}
function shorten(line, ranges) {
  let from = line.length - line.trimStart().length;
  let to = line.trimEnd().length;
  if (to - from > MAX_SHOWN) {
    from = wordStart(line, Math.max(from, ranges[0][0] - LEAD), ranges[0][0]);
    to = Math.min(to, Math.max(from + MAX_SHOWN, ranges[0][1]));
  }
  const dots = (missing) => missing.trim() ? [{ text: "\u2026", hit: false }] : [];
  return [...dots(line.slice(0, from)), ...cut(line, ranges, from, to), ...dots(line.slice(to))];
}
function cut(text, ranges, from, to) {
  const parts = [];
  const add = (piece, hit) => void (piece && parts.push({ text: piece, hit }));
  let at = from;
  for (const [a, b] of ranges) {
    if (a >= to) break;
    add(text.slice(at, a), false);
    add(text.slice(a, Math.min(b, to)), true);
    at = Math.min(b, to);
  }
  add(text.slice(at, to), false);
  return parts;
}
function wordStart(line, from, match) {
  if (from === 0 || /\s/.test(line[from - 1])) return from;
  const space = line.slice(from, match).search(/\s/);
  return space < 0 ? from : from + space + 1;
}

// src/said.ts
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");

// src/message.ts
var INLINE = /(`+)(?!`)([\s\S]*?[^`])\1(?!`)|\*\*(?=\S)([\s\S]*?\S)\*\*|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;
function spans(text) {
  const out = [];
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > at) out.push({ kind: "text", text: text.slice(at, m.index) });
    if (m[1]) out.push({ kind: "code", text: m[2] });
    else if (m[3]) out.push({ kind: "strong", text: m[3].replace(/`/g, "") });
    else out.push({ kind: "link", text: m[4].replace(/`/g, ""), href: m[5] });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ kind: "text", text: text.slice(at) });
  return out;
}
function blocks(text) {
  const out = [];
  let lines = [];
  let table = false;
  const flush = () => {
    const body = lines.join("\n");
    if (body.trim()) out.push(table ? { kind: "code", spans: [{ kind: "text", text: body }] } : { kind: "text", spans: spans(body) });
    lines = [];
    table = false;
  };
  const all = text.split(/\r?\n/);
  for (let i = 0; i < all.length; i++) {
    const line = all[i];
    const fence = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    const heading = /^#{1,6}\s+(.+)$/.exec(line);
    const row = /^\s*\|.*\|\s*$/.test(line);
    if (fence) {
      flush();
      const code = [];
      while (++i < all.length && !all[i].trimStart().startsWith(fence)) code.push(all[i]);
      if (code.length) out.push({ kind: "code", spans: [{ kind: "text", text: code.join("\n") }] });
    } else if (heading) {
      flush();
      out.push({ kind: "heading", spans: spans(heading[1]) });
    } else if (!line.trim()) flush();
    else {
      if (row !== table) flush();
      table = row;
      lines.push(line);
    }
  }
  flush();
  return out;
}

// src/said.ts
function drawParts(parent, parts) {
  for (const part of parts) {
    if (part.hit) parent.createEl("mark", { text: part.text });
    else parent.appendText(part.text);
  }
}
function onPress(el, run) {
  el.addEventListener("click", run);
  el.addEventListener("keydown", (evt) => {
    if (evt.target !== el || evt.key !== "Enter" && evt.key !== " ") return;
    evt.preventDefault();
    run(evt);
  });
}
function drawWho(parent, who) {
  const label = who === "you" ? "You" : "Agent";
  const el = parent.createSpan({ cls: "search-view-who", attr: { role: "img" } });
  (0, import_obsidian.setIcon)(el, who === "you" ? "user" : "bot");
  (0, import_obsidian.setTooltip)(el, label);
}
function when(at, now = /* @__PURE__ */ new Date(), locale) {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear() === now.getFullYear() ? void 0 : "numeric";
  return date.toLocaleString(locale, { day: "numeric", month: "long", year, hour: "numeric", minute: "2-digit" });
}
function drawSaid(parent, { message, lines }, o) {
  const el = parent.createDiv();
  const draw = (open, line = 0) => {
    el.empty();
    if (open) return drawMessage(el, message, o, () => toggle(false, line));
    lines.slice(0, o.max).forEach((hit, i) => {
      const row = el.createDiv({ cls: "search-view-hit is-said", attr: { role: "button", tabindex: "0", "aria-expanded": "false" } });
      drawWho(row, message.who);
      drawParts(row.createSpan(), hit.parts);
      onPress(row, () => toggle(true, i));
    });
    return void 0;
  };
  const toggle = (open, line) => {
    o.onToggle(open);
    draw(open, line);
    const shown = el.children[open ? 0 : line];
    shown?.focus({ preventScroll: true });
    shown?.scrollIntoView({ block: "nearest" });
  };
  draw(o.open);
}
function drawMessage(parent, message, o, fold) {
  const el = parent.createDiv({ cls: "search-view-message", attr: { role: "group", tabindex: "0" } });
  const text = el.createDiv({ cls: "search-view-message-text" });
  for (const block of blocks(message.text)) {
    const body = text.createEl(block.kind === "code" ? "pre" : "p", { cls: block.kind === "heading" ? "is-heading" : void 0 });
    for (const span of block.spans) {
      const inner = span.kind === "text" ? body : span.kind === "link" ? body.createEl("a", { cls: "external-link", href: span.href, attr: { target: "_blank", rel: "noopener" } }) : body.createEl(span.kind);
      drawParts(inner, o.mark(span.text));
    }
  }
  const foot = el.createDiv({ cls: "search-view-message-foot" });
  drawWho(foot, message.who);
  foot.createSpan({ cls: "search-view-message-when", text: when(message.at) });
  import_helenite.ui.button(foot, { variant: "icon", icon: "file-text", label: "Open session note", onClick: (evt) => o.openNote(import_obsidian.Keymap.isModEvent(evt)) });
  if (o.resume) import_helenite.ui.button(foot, { variant: "icon", icon: "play", label: "Resume session", onClick: o.resume });
  onPress(el, (evt) => {
    if (evt.target.closest("a, button, .clickable-icon")) return;
    if (evt.type === "click" && !el.win.getSelection()?.isCollapsed) return;
    fold();
  });
  const first = text.querySelector("mark");
  if (first && text.scrollHeight > text.clientHeight) {
    const down = first.getBoundingClientRect().top - text.getBoundingClientRect().top;
    if (down > text.clientHeight / 2) text.scrollTop = down - text.clientHeight / 3;
  }
}

// src/search.ts
var SESSIONS = "Chats/";
var MAX_NOTES = 200;
var MAX_CONVERSATIONS = 500;
var BATCH = 16;
var SLICE = 12;
var isSession = (note) => note.path.startsWith(SESSIONS);
function pickNotes(notes, sessions) {
  return notes.filter((n) => sessions || !isSession(n)).sort((a, b) => b.stat.mtime - a.stat.mtime);
}
var matches = (hit) => hit.said.reduce((n, s) => n + s.lines.length, hit.lines.length);
var plain = (line) => line.replace(/^[\s>]+/, "").trim().replace(/\s+/g, " ");
function find(match, text, conversation) {
  let missing = match.missing(text);
  for (const m of conversation) {
    if (!missing.length) break;
    missing = match.missing(m.text, missing);
  }
  if (missing.length) return null;
  const lines = match.lines(text);
  if (!conversation.length) return lines.length ? { lines, said: [] } : null;
  const inNote = text.split(/\r?\n/);
  const shown = new Set(lines.map((l) => plain(inNote[l.line])));
  const said = [];
  for (const message of conversation) {
    const all = message.text.split(/\r?\n/);
    const own = match.lines(message.text).filter((l) => !shown.has(plain(all[l.line])));
    if (own.length) said.push({ message, lines: own });
  }
  return { lines, said };
}
var breathe = () => new Promise((done) => setTimeout(done, 0));
async function runSearch(o) {
  const limit = o.limit ?? MAX_NOTES;
  const match = compile(o.query);
  let found = 0;
  let since = performance.now();
  for (let i = 0; i < o.notes.length; i += BATCH) {
    const batch = o.notes.slice(i, i + BATCH);
    const texts = await Promise.all(batch.map((n) => Promise.all([o.read(n).catch(() => ""), o.conversation?.(n).catch(() => []) ?? []])));
    if (o.signal.aborted) return null;
    const hits = [];
    let limited = false;
    for (let k = 0; k < batch.length; k++) {
      if (performance.now() - since > SLICE) {
        await breathe();
        if (o.signal.aborted) return null;
        since = performance.now();
      }
      const hit = find(match, ...texts[k]);
      if (!hit) continue;
      if (found === limit) {
        limited = true;
        break;
      }
      found++;
      hits.push({ note: batch[k], ...hit });
    }
    if (hits.length) o.onHits(hits);
    if (limited) return { limited };
  }
  return { limited: false };
}
var count = (n, one, many) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
var OLDER = `Conversations older than the newest ${MAX_CONVERSATIONS} were not searched.`;
function summary(hits, limited, older = false) {
  const total = count(hits.reduce((n, h) => n + matches(h), 0), "match", "matches");
  if (limited) return `${total}. Stopped at ${count(hits.length, "note", "notes")}: add a word to narrow it.`;
  return `${total} in ${count(hits.length, "note", "notes")}${older ? `. ${OLDER}` : ""}`;
}
function nothingFound(query, skipped, older = false) {
  const words = query.terms.map((t) => `\u201C${t}\u201D`).join(" and ");
  return `No note contains ${words}.${skipped ? " Agent sessions were not searched." : ""}${older ? ` ${OLDER}` : ""}`;
}

// src/view.ts
var VIEW_TYPE = "search";
var LINES = 20;
var HOLD = 200;
var SearchView = class extends import_obsidian2.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
  }
  host;
  query = "";
  matchCase = false;
  hits = [];
  collapsed = /* @__PURE__ */ new Set();
  limited = false;
  /** There are more sessions than have their conversation read. */
  older = false;
  match = compile(parseQuery(""));
  /** The messages shown whole. */
  opened = /* @__PURE__ */ new Set();
  run = null;
  scroll = 0;
  topEl;
  bodyEl;
  groupsEl = null;
  box = null;
  iconsEl;
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "Search";
  }
  getIcon() {
    return "search";
  }
  getState() {
    return { query: this.query, matchCase: this.matchCase };
  }
  async setState(state, result) {
    if (typeof state?.matchCase === "boolean") this.matchCase = state.matchCase;
    if (typeof state?.query === "string") this.query = state.query;
    if (this.box) this.showQuery();
    await super.setState(state, result);
  }
  getEphemeralState() {
    return { ...super.getEphemeralState(), scroll: this.bodyEl?.scrollTop ?? 0 };
  }
  setEphemeralState(state) {
    super.setEphemeralState(state);
    if (typeof state?.scroll !== "number") return;
    this.scroll = state.scroll;
    if (!this.run) this.restoreScroll();
  }
  async onOpen() {
    this.contentEl.empty();
    this.contentEl.addClass("search-view");
    this.topEl = this.contentEl.createDiv({ cls: "search-view-top" });
    this.bodyEl = this.contentEl.createDiv({ cls: "search-view-body" });
    this.drawTop();
    this.registerEvent(this.app.workspace.on("active-leaf-change", (leaf) => {
      if (leaf === this.leaf && !this.query && this.app.workspace.layoutReady) this.focusBox();
    }));
    if (this.query) this.search();
  }
  async onClose() {
    this.run?.abort();
  }
  /** Fills the box and searches. Helenite's address bar calls this for "Search notes for …". */
  setQuery(query) {
    this.query = query;
    this.showQuery();
    this.focusBox();
  }
  focusBox() {
    this.box?.focus();
    this.box?.select();
  }
  /** Searches again with the same words. */
  refresh() {
    this.drawIcons();
    this.search();
  }
  /** Draws the box again rather than setting its value, so its clear button matches. */
  showQuery() {
    this.drawTop();
    this.search();
  }
  drawTop() {
    this.topEl.empty();
    this.box = import_helenite2.ui.searchInput(this.topEl, {
      placeholder: "Search notes",
      value: this.query,
      onSearch: (q) => {
        this.query = q;
        this.app.workspace.requestSaveLayout();
        this.search();
      }
    });
    this.box.addEventListener("input", () => this.run?.abort());
    this.iconsEl = this.topEl.createDiv({ cls: "search-view-icons" });
    this.drawIcons();
  }
  drawIcons() {
    this.iconsEl.empty();
    import_helenite2.ui.button(this.iconsEl, {
      variant: "icon",
      icon: "case-sensitive",
      label: "Match case",
      pressed: this.matchCase,
      onClick: () => {
        this.matchCase = !this.matchCase;
        this.app.workspace.requestSaveLayout();
        this.refresh();
      }
    });
    import_helenite2.ui.button(this.iconsEl, {
      variant: "icon",
      icon: "messages-square",
      label: "Include agent sessions",
      pressed: this.host.sessions,
      onClick: () => void this.host.setSessions(!this.host.sessions)
    });
    const folded = this.allCollapsed();
    import_helenite2.ui.button(this.iconsEl, {
      variant: "icon",
      icon: folded ? "chevrons-up-down" : "chevrons-down-up",
      label: folded ? "Expand all" : "Collapse all",
      disabled: !this.hits.length,
      onClick: () => {
        this.collapsed = new Set(folded ? [] : this.hits.map((h) => h.note.path));
        this.drawIcons();
        this.drawResults();
      }
    });
  }
  allCollapsed() {
    return this.hits.length > 0 && this.hits.every((h) => this.collapsed.has(h.note.path));
  }
  search() {
    this.run?.abort();
    const query = parseQuery(this.query, this.matchCase);
    if (!query.terms.length) {
      this.run = null;
      this.reset();
      this.drawIcons();
      return;
    }
    const run = this.run = new AbortController();
    const all = this.app.vault.getMarkdownFiles();
    const notes = pickNotes(all, this.host.sessions);
    const talks = notes.filter((n) => isSession(n) && this.host.hasConversation(n));
    const read = new Set(talks.slice(0, MAX_CONVERSATIONS));
    let fresh = false;
    const start = () => {
      if (fresh) return;
      fresh = true;
      this.reset();
      this.match = compile(query);
      this.older = talks.length > read.size;
    };
    const wait = window.setTimeout(() => {
      if (run.signal.aborted || fresh) return;
      start();
      import_helenite2.ui.loadingState(this.bodyEl, "Searching\u2026", { delayMs: 0 });
    }, HOLD);
    void runSearch({
      notes,
      query,
      read: (file) => this.app.vault.cachedRead(file),
      conversation: async (file) => read.has(file) ? this.host.conversation(file, run.signal) : [],
      signal: run.signal,
      onHits: (hits) => {
        start();
        this.hits.push(...hits);
        this.addGroups(hits);
      }
    }).then((outcome) => {
      if (!outcome) return;
      start();
      this.run = null;
      this.limited = outcome.limited;
      if (this.hits.length) this.drawSummary();
      else {
        this.bodyEl.empty();
        import_helenite2.ui.emptyState(this.bodyEl, nothingFound(query, !this.host.sessions && all.some(isSession), this.older));
      }
      this.drawIcons();
      this.restoreScroll();
    }).finally(() => window.clearTimeout(wait));
  }
  restoreScroll() {
    if (this.scroll) this.bodyEl.scrollTop = this.scroll;
    this.scroll = 0;
  }
  reset() {
    this.hits = [];
    this.limited = false;
    this.older = false;
    this.opened.clear();
    this.groupsEl = null;
    this.bodyEl.empty();
    this.bodyEl.scrollTop = 0;
  }
  drawResults() {
    const top = this.bodyEl.scrollTop;
    this.groupsEl = null;
    this.bodyEl.empty();
    this.addGroups(this.hits);
    this.bodyEl.scrollTop = top;
  }
  drawSummary() {
    this.bodyEl.querySelector(".search-view-summary")?.setText(summary(this.hits, this.limited, this.older));
  }
  addGroups(hits) {
    if (!this.groupsEl) {
      this.bodyEl.empty();
      this.bodyEl.createDiv({ cls: "search-view-summary", attr: { role: "status" } });
      this.groupsEl = this.bodyEl.createDiv();
    }
    for (const hit of hits) this.drawGroup(this.groupsEl, hit);
    this.drawSummary();
  }
  drawGroup(parent, hit) {
    const { path, basename } = hit.note;
    const drawLines = (body2) => {
      if (!body2.childElementCount) this.drawLines(body2, hit, LINES);
    };
    const { el, body } = import_helenite2.ui.listGroup(parent, {
      title: basename,
      count: matches(hit),
      collapsed: this.collapsed.has(path),
      onToggle: (collapsed) => {
        if (collapsed) this.collapsed.add(path);
        else this.collapsed.delete(path);
        drawLines(body);
        this.drawIcons();
      }
    });
    (0, import_obsidian2.setTooltip)(el.querySelector(".hel-list-group-header"), path);
    if (!this.collapsed.has(path)) drawLines(body);
  }
  drawLines(body, hit, max) {
    const { note, lines, said } = hit;
    body.empty();
    for (const line of lines.slice(0, max)) {
      const row = body.createDiv({ cls: "search-view-hit", attr: { role: "button", tabindex: "0" } });
      drawParts(row, line.parts);
      const open = (evt) => void this.openNote(note, import_obsidian2.Keymap.isModEvent(evt), line.line);
      onPress(row, open);
      row.addEventListener("auxclick", (evt) => void (evt.button === 1 && open(evt)));
    }
    let left = max - lines.length;
    for (const one of said) {
      if (left <= 0) break;
      drawSaid(body, one, {
        max: left,
        open: this.opened.has(one.message),
        onToggle: (open) => void (open ? this.opened.add(one.message) : this.opened.delete(one.message)),
        mark: this.match.mark,
        openNote: (pane) => void this.openNote(note, pane),
        resume: this.host.resumer(note) ?? void 0
      });
      left -= one.lines.length;
    }
    const total = matches(hit);
    if (total <= max) return;
    const more = body.createDiv({ cls: "search-view-more" });
    import_helenite2.ui.button(more, { variant: "link", text: `Show ${total - max} more`, onClick: () => this.drawLines(body, hit, Infinity) });
  }
  async openNote(note, pane, line) {
    if (!this.app.vault.getAbstractFileByPath(note.path)) {
      import_helenite2.ui.notice(`${note.path} is no longer in the vault.`, { kind: "error" });
      return;
    }
    await this.app.workspace.getLeaf(pane).openFile(note, { active: true, ...line === void 0 ? {} : { eState: { line } } });
  }
};

// src/main.ts
var COMMAND = "global-search:open";
var QUEUE_BOARD = "work-queue";
var RECORD_ONLY = ["local-model", "harness-draft", "claude-sdk", "acp-generic", "lite"];
var ELSEWHERE = ["cloud", "phone"];
var SearchPlugin = class extends import_obsidian3.Plugin {
  /** Agent sessions are searched too. Remembered. */
  sessions = false;
  conversations = new Conversations(nodeFiles(), () => projectFolders(this.accountDirs()));
  async onload() {
    const data = await this.loadData();
    this.sessions = data?.sessions === true;
    this.registerView(VIEW_TYPE, (leaf) => new SearchView(leaf, this));
    const { commands } = this.app;
    commands.addCommand({
      id: COMMAND,
      name: "Search: Search notes",
      icon: "search",
      checkCallback: (checking) => {
        if (this.keyIsForBoard()) return false;
        if (!checking) void this.openSearch();
        return true;
      }
    });
    this.register(() => commands.removeCommand(COMMAND));
  }
  /** Cmd+Shift+F was pressed on the queue board, where it searches tickets. The command palette still opens this pane there. */
  keyIsForBoard() {
    const key = this.app.lastEvent;
    const pressed = key?.type === "keydown" && key.key?.toLowerCase() === "f" && key.shiftKey && (key.metaKey || key.ctrlKey);
    return !!pressed && this.app.workspace.activeLeaf?.view?.getViewType() === QUEUE_BOARD;
  }
  /** Shows the pane where it already is, or in the left panel, with the cursor in the box. */
  async openSearch() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE)[0] ?? workspace.getLeftLeaf(false);
    if (!leaf) return;
    if (leaf.view?.getViewType() !== VIEW_TYPE) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await workspace.revealLeaf(leaf);
    workspace.setActiveLeaf(leaf, { focus: true });
    if (leaf.view instanceof SearchView) leaf.view.focusBox();
  }
  /** Helenite's Terminal plugin. Not a documented API, so each use checks that what it needs is there. */
  terminal() {
    return this.app.plugins?.getPlugin?.("core-terminal");
  }
  accountDirs() {
    const accounts = this.terminal()?.launcher?.accounts;
    return Array.isArray(accounts) ? accounts.map((a) => a?.dir).filter((d) => typeof d === "string" && d.startsWith("/")) : [];
  }
  properties(note) {
    return this.app.metadataCache.getFileCache(note)?.frontmatter ?? {};
  }
  hasConversation(note) {
    return typeof this.properties(note).transcript_path === "string";
  }
  conversation(note, signal) {
    return this.conversations.read(this.properties(note).transcript_path, signal);
  }
  resumer(note) {
    const { session_id: id, profile, origin } = this.properties(note);
    if (typeof id !== "string" || !id || RECORD_ONLY.includes(String(profile)) || ELSEWHERE.includes(String(origin))) return null;
    if (typeof this.terminal()?.resumeSession !== "function") return null;
    return () => {
      Promise.resolve(this.terminal()?.resumeSession?.(id, { notePath: note.path })).catch((e) => {
        import_helenite3.ui.notice(`Could not resume the session: ${e instanceof Error ? e.message : String(e)}`, { kind: "error" });
      });
    };
  }
  async setSessions(on) {
    this.sessions = on;
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof SearchView) leaf.view.refresh();
    await this.saveData({ sessions: on });
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL3RyYW5zY3JpcHQudHMiLCAiLi4vc3JjL2NvbnZlcnNhdGlvbnMudHMiLCAiLi4vc3JjL3ZpZXcudHMiLCAiLi4vc3JjL3F1ZXJ5LnRzIiwgIi4uL3NyYy9zYWlkLnRzIiwgIi4uL3NyYy9tZXNzYWdlLnRzIiwgIi4uL3NyYy9zZWFyY2gudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFNlYXJjaDogYSBwYW5lIHRoYXQgZmluZHMgd29yZHMgaW5zaWRlIG5vdGVzLiBJdCByZWdpc3RlcnMgdGhlIHZpZXcgdHlwZSBgc2VhcmNoYCwgd2hpY2ggSGVsZW5pdGUncyBhZGRyZXNzIGJhciBvcGVucyBhbmRcbi8vIGhhbmRzIGl0cyB3b3JkcyB0bywgYW5kIHRoZSBjb21tYW5kIGBnbG9iYWwtc2VhcmNoOm9wZW5gLCB3aGljaCBhbHJlYWR5IGhhcyBDbWQrU2hpZnQrRi5cbmltcG9ydCB7IFBsdWdpbiwgdHlwZSBURmlsZSwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBDb252ZXJzYXRpb25zLCBub2RlRmlsZXMsIHByb2plY3RGb2xkZXJzIH0gZnJvbSAnLi9jb252ZXJzYXRpb25zJztcbmltcG9ydCB0eXBlIHsgTWVzc2FnZSB9IGZyb20gJy4vdHJhbnNjcmlwdCc7XG5pbXBvcnQgeyBTZWFyY2hWaWV3LCBWSUVXX1RZUEUsIHR5cGUgU2VhcmNoSG9zdCB9IGZyb20gJy4vdmlldyc7XG5cbmNvbnN0IENPTU1BTkQgPSAnZ2xvYmFsLXNlYXJjaDpvcGVuJztcbi8qKiBUaGUgd29yayBxdWV1ZSBib2FyZCBoYXMgaXRzIG93biBjb21tYW5kIG9uIHRoZSBzYW1lIGtleS4gKi9cbmNvbnN0IFFVRVVFX0JPQVJEID0gJ3dvcmstcXVldWUnO1xuLyoqIFByb2ZpbGVzIG9mIHNlc3Npb24gbm90ZXMgdGhhdCBvbmx5IHJlY29yZCBzb21ldGhpbmc6IHRoZXJlIGlzIG5vIHNlc3Npb24gdG8gcmVzdW1lIChIZWxlbml0ZSdzIGFnZW50LWJyaWRnZSwgc2Vzc2lvbi1vcHRpb25zLnRzKS4gKi9cbmNvbnN0IFJFQ09SRF9PTkxZID0gWydsb2NhbC1tb2RlbCcsICdoYXJuZXNzLWRyYWZ0JywgJ2NsYXVkZS1zZGsnLCAnYWNwLWdlbmVyaWMnLCAnbGl0ZSddO1xuLyoqIFNlc3Npb25zIHRoYXQgcmFuIGVsc2V3aGVyZSBjb21lIGJhY2sgaW4gd2F5cyBvZiB0aGVpciBvd24sIGZyb20gdGhlIFNlc3Npb25zIGxpc3QuICovXG5jb25zdCBFTFNFV0hFUkUgPSBbJ2Nsb3VkJywgJ3Bob25lJ107XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIFNlYXJjaFBsdWdpbiBleHRlbmRzIFBsdWdpbiBpbXBsZW1lbnRzIFNlYXJjaEhvc3Qge1xuICAvKiogQWdlbnQgc2Vzc2lvbnMgYXJlIHNlYXJjaGVkIHRvby4gUmVtZW1iZXJlZC4gKi9cbiAgc2Vzc2lvbnMgPSBmYWxzZTtcbiAgcHJpdmF0ZSBjb252ZXJzYXRpb25zID0gbmV3IENvbnZlcnNhdGlvbnMobm9kZUZpbGVzKCksICgpID0+IHByb2plY3RGb2xkZXJzKHRoaXMuYWNjb3VudERpcnMoKSkpO1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBkYXRhID0gKGF3YWl0IHRoaXMubG9hZERhdGEoKSkgYXMgeyBzZXNzaW9ucz86IHVua25vd24gfSB8IG51bGw7XG4gICAgdGhpcy5zZXNzaW9ucyA9IGRhdGE/LnNlc3Npb25zID09PSB0cnVlO1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfVFlQRSwgKGxlYWY6IFdvcmtzcGFjZUxlYWYpID0+IG5ldyBTZWFyY2hWaWV3KGxlYWYsIHRoaXMpKTtcbiAgICAvLyBQbHVnaW4uYWRkQ29tbWFuZCB3b3VsZCBwdXQgdGhpcyBwbHVnaW4ncyBpZCBpbiBmcm9udCwgYW5kIHRoZSBob3RrZXkgYW5kIHRoZSBhZGRyZXNzIGJhciBsb29rIGZvciB0aGlzIGV4YWN0IGlkLlxuICAgIGNvbnN0IHsgY29tbWFuZHMgfSA9IHRoaXMuYXBwIGFzIGFueTtcbiAgICBjb21tYW5kcy5hZGRDb21tYW5kKHtcbiAgICAgIGlkOiBDT01NQU5ELFxuICAgICAgbmFtZTogJ1NlYXJjaDogU2VhcmNoIG5vdGVzJyxcbiAgICAgIGljb246ICdzZWFyY2gnLFxuICAgICAgY2hlY2tDYWxsYmFjazogKGNoZWNraW5nOiBib29sZWFuKSA9PiB7XG4gICAgICAgIGlmICh0aGlzLmtleUlzRm9yQm9hcmQoKSkgcmV0dXJuIGZhbHNlO1xuICAgICAgICBpZiAoIWNoZWNraW5nKSB2b2lkIHRoaXMub3BlblNlYXJjaCgpO1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiBjb21tYW5kcy5yZW1vdmVDb21tYW5kKENPTU1BTkQpKTtcbiAgfVxuXG4gIC8qKiBDbWQrU2hpZnQrRiB3YXMgcHJlc3NlZCBvbiB0aGUgcXVldWUgYm9hcmQsIHdoZXJlIGl0IHNlYXJjaGVzIHRpY2tldHMuIFRoZSBjb21tYW5kIHBhbGV0dGUgc3RpbGwgb3BlbnMgdGhpcyBwYW5lIHRoZXJlLiAqL1xuICBwcml2YXRlIGtleUlzRm9yQm9hcmQoKTogYm9vbGVhbiB7XG4gICAgY29uc3Qga2V5ID0gKHRoaXMuYXBwIGFzIGFueSkubGFzdEV2ZW50O1xuICAgIGNvbnN0IHByZXNzZWQgPSBrZXk/LnR5cGUgPT09ICdrZXlkb3duJyAmJiBrZXkua2V5Py50b0xvd2VyQ2FzZSgpID09PSAnZicgJiYga2V5LnNoaWZ0S2V5ICYmIChrZXkubWV0YUtleSB8fCBrZXkuY3RybEtleSk7XG4gICAgcmV0dXJuICEhcHJlc3NlZCAmJiAodGhpcy5hcHAud29ya3NwYWNlIGFzIGFueSkuYWN0aXZlTGVhZj8udmlldz8uZ2V0Vmlld1R5cGUoKSA9PT0gUVVFVUVfQk9BUkQ7XG4gIH1cblxuICAvKiogU2hvd3MgdGhlIHBhbmUgd2hlcmUgaXQgYWxyZWFkeSBpcywgb3IgaW4gdGhlIGxlZnQgcGFuZWwsIHdpdGggdGhlIGN1cnNvciBpbiB0aGUgYm94LiAqL1xuICBhc3luYyBvcGVuU2VhcmNoKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHsgd29ya3NwYWNlIH0gPSB0aGlzLmFwcDtcbiAgICBsZXQgbGVhZjogV29ya3NwYWNlTGVhZiB8IG51bGwgPSB3b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfVFlQRSlbMF0gPz8gd29ya3NwYWNlLmdldExlZnRMZWFmKGZhbHNlKTtcbiAgICBpZiAoIWxlYWYpIHJldHVybjtcbiAgICBpZiAobGVhZi52aWV3Py5nZXRWaWV3VHlwZSgpICE9PSBWSUVXX1RZUEUpIGF3YWl0IGxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogVklFV19UWVBFLCBhY3RpdmU6IHRydWUgfSk7XG4gICAgYXdhaXQgd29ya3NwYWNlLnJldmVhbExlYWYobGVhZik7XG4gICAgd29ya3NwYWNlLnNldEFjdGl2ZUxlYWYobGVhZiwgeyBmb2N1czogdHJ1ZSB9KTtcbiAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgU2VhcmNoVmlldykgbGVhZi52aWV3LmZvY3VzQm94KCk7XG4gIH1cblxuICAvKiogSGVsZW5pdGUncyBUZXJtaW5hbCBwbHVnaW4uIE5vdCBhIGRvY3VtZW50ZWQgQVBJLCBzbyBlYWNoIHVzZSBjaGVja3MgdGhhdCB3aGF0IGl0IG5lZWRzIGlzIHRoZXJlLiAqL1xuICBwcml2YXRlIHRlcm1pbmFsKCk6IGFueSB7XG4gICAgcmV0dXJuICh0aGlzLmFwcCBhcyBhbnkpLnBsdWdpbnM/LmdldFBsdWdpbj8uKCdjb3JlLXRlcm1pbmFsJyk7XG4gIH1cblxuICBwcml2YXRlIGFjY291bnREaXJzKCk6IHN0cmluZ1tdIHtcbiAgICBjb25zdCBhY2NvdW50czogdW5rbm93biA9IHRoaXMudGVybWluYWwoKT8ubGF1bmNoZXI/LmFjY291bnRzO1xuICAgIHJldHVybiBBcnJheS5pc0FycmF5KGFjY291bnRzKSA/IGFjY291bnRzLm1hcCgoYSkgPT4gYT8uZGlyKS5maWx0ZXIoKGQpOiBkIGlzIHN0cmluZyA9PiB0eXBlb2YgZCA9PT0gJ3N0cmluZycgJiYgZC5zdGFydHNXaXRoKCcvJykpIDogW107XG4gIH1cblxuICBwcml2YXRlIHByb3BlcnRpZXMobm90ZTogVEZpbGUpOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB7XG4gICAgcmV0dXJuIHRoaXMuYXBwLm1ldGFkYXRhQ2FjaGUuZ2V0RmlsZUNhY2hlKG5vdGUpPy5mcm9udG1hdHRlciA/PyB7fTtcbiAgfVxuXG4gIGhhc0NvbnZlcnNhdGlvbihub3RlOiBURmlsZSk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0eXBlb2YgdGhpcy5wcm9wZXJ0aWVzKG5vdGUpLnRyYW5zY3JpcHRfcGF0aCA9PT0gJ3N0cmluZyc7XG4gIH1cblxuICBjb252ZXJzYXRpb24obm90ZTogVEZpbGUsIHNpZ25hbDogQWJvcnRTaWduYWwpOiBQcm9taXNlPE1lc3NhZ2VbXT4ge1xuICAgIHJldHVybiB0aGlzLmNvbnZlcnNhdGlvbnMucmVhZCh0aGlzLnByb3BlcnRpZXMobm90ZSkudHJhbnNjcmlwdF9wYXRoLCBzaWduYWwpO1xuICB9XG5cbiAgcmVzdW1lcihub3RlOiBURmlsZSk6ICgoKSA9PiB2b2lkKSB8IG51bGwge1xuICAgIGNvbnN0IHsgc2Vzc2lvbl9pZDogaWQsIHByb2ZpbGUsIG9yaWdpbiB9ID0gdGhpcy5wcm9wZXJ0aWVzKG5vdGUpO1xuICAgIGlmICh0eXBlb2YgaWQgIT09ICdzdHJpbmcnIHx8ICFpZCB8fCBSRUNPUkRfT05MWS5pbmNsdWRlcyhTdHJpbmcocHJvZmlsZSkpIHx8IEVMU0VXSEVSRS5pbmNsdWRlcyhTdHJpbmcob3JpZ2luKSkpIHJldHVybiBudWxsO1xuICAgIGlmICh0eXBlb2YgdGhpcy50ZXJtaW5hbCgpPy5yZXN1bWVTZXNzaW9uICE9PSAnZnVuY3Rpb24nKSByZXR1cm4gbnVsbDtcbiAgICByZXR1cm4gKCkgPT4ge1xuICAgICAgUHJvbWlzZS5yZXNvbHZlKHRoaXMudGVybWluYWwoKT8ucmVzdW1lU2Vzc2lvbj8uKGlkLCB7IG5vdGVQYXRoOiBub3RlLnBhdGggfSkpLmNhdGNoKChlOiB1bmtub3duKSA9PiB7XG4gICAgICAgIHVpLm5vdGljZShgQ291bGQgbm90IHJlc3VtZSB0aGUgc2Vzc2lvbjogJHtlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSl9YCwgeyBraW5kOiAnZXJyb3InIH0pO1xuICAgICAgfSk7XG4gICAgfTtcbiAgfVxuXG4gIGFzeW5jIHNldFNlc3Npb25zKG9uOiBib29sZWFuKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5zZXNzaW9ucyA9IG9uO1xuICAgIGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfVFlQRSkpIGlmIChsZWFmLnZpZXcgaW5zdGFuY2VvZiBTZWFyY2hWaWV3KSBsZWFmLnZpZXcucmVmcmVzaCgpO1xuICAgIGF3YWl0IHRoaXMuc2F2ZURhdGEoeyBzZXNzaW9uczogb24gfSk7XG4gIH1cbn1cbiIsICIvLyBUaGUgZmlsZSBDbGF1ZGUgQ29kZSBrZWVwcyBvZiBhIHNlc3Npb24gKG9uZSBKU09OIHJvdyBhIGxpbmUpLCByZWFkIGFzIHdoYXQgeW91IGFuZCB0aGUgYWdlbnQgc2FpZC4gUHVyZTogaXQgaXMgaGFuZGVkXG4vLyB0aGUgZmlsZSdzIGJ5dGVzIHBpZWNlIGJ5IHBpZWNlLiBFdmVyeXRoaW5nIGVsc2UgaW4gaXQgaXMgbGVmdCBvdXQsIGFuZCB0aGF0IGlzIG5lYXJseSBhbGwgb2YgaXQ6IHRvb2wgY2FsbHMgYW5kIHdoYXRcbi8vIHRoZXkgcmV0dXJuZWQsIHN1YmFnZW50cywgYW5kIHRoZSB3b3JkcyBDbGF1ZGUgQ29kZSBvciBIZWxlbml0ZSBwdXQgaW4geW91ciBwbGFjZS5cblxuZXhwb3J0IGludGVyZmFjZSBNZXNzYWdlIHtcbiAgd2hvOiAneW91JyB8ICdhZ2VudCc7XG4gIC8qKiBXaGVuIGl0IHdhcyBzYWlkLCBhcyBhbiBJU08gZGF0ZTsgZW1wdHkgd2hlbiB0aGUgZmlsZSBkb2VzIG5vdCBzYXkuICovXG4gIGF0OiBzdHJpbmc7XG4gIHRleHQ6IHN0cmluZztcbn1cblxuLyoqIEJsb2NrcyBhZGRlZCB0byBhIHByb21wdCB0aGF0IHlvdSBkaWQgbm90IHdyaXRlLiAqL1xuY29uc3QgQURERUQgPSAvPChzeXN0ZW0tcmVtaW5kZXJ8dGFzay1ub3RpZmljYXRpb258bG9jYWwtY29tbWFuZC1jYXZlYXR8bG9jYWwtY29tbWFuZC1zdGRvdXR8bG9jYWwtY29tbWFuZC1zdGRlcnJ8YmFzaC1zdGRvdXR8YmFzaC1zdGRlcnJ8Y29tbWFuZC1tZXNzYWdlfGNvbW1hbmQtY29udGVudHN8Y2ktbW9uaXRvci1ldmVudHxpZGVfb3BlbmVkX2ZpbGV8aWRlX3NlbGVjdGlvbilcXGJbXj5dKj5bXFxzXFxTXSo/PFxcL1xcMT4vZztcbi8qKiBNYXJrcyBwdXQgYXJvdW5kIHRleHQgeW91IHBhc3RlZCwgb3IgYSBjb21tYW5kIHlvdSByYW4gd2l0aCBcIiFcIi4gVGhlIHRleHQgaW4gdGhlbSBpcyB5b3Vycy4gKi9cbmNvbnN0IEFST1VORCA9IC88XFwvPyg/OnBhc3RlZF9jb250ZW50fGJhc2gtaW5wdXQpXFxiW14+XSo+L2c7XG5cbi8qKiBXaGF0IHRoZSB3b3JrIHF1ZXVlIGFuZCBzY2hlZHVsZWQgYWdlbnRzIHR5cGUgaW50byBhIHNlc3Npb24gYnkgdGhlbXNlbHZlcyAoSGVsZW5pdGUncyBjb3JlLXdvcmstcXVldWUgYW5kIGNvcmUtYWdlbnRzKS4gKi9cbmNvbnN0IFRZUEVEX0JZX0hFTEVOSVRFID0gbmV3IFJlZ0V4cChgXig/OiR7W1xuICAnWW91IGFyZSAoPzp3b3JraW5nIG9ufHByZXBhcmluZykgcXVldWUgdGlja2V0IFxcXFxTKycsXG4gICdSZS1yZXZpZXcgb2YgaW5pdGlhdGl2ZSBcXFxcUysnLFxuICAnVGhlIHVzZXIgYW5zd2VyZWQgb24gdGlja2V0IFxcXFxTKycsXG4gICdUaGUgZGVzY3JpcHRpb24gb2YgdGlja2V0IFxcXFxTKyB3YXMgY2hhbmdlZCB3aGlsZSB5b3Ugd29yayBvbiBpdCcsXG4gICdQdWxsIHJlcXVlc3QgdXBkYXRlIGZvciB0aWNrZXQgXFxcXFMrJyxcbiAgJ1doYXQgdGlja2V0IFxcXFxTKyB3YWl0ZWQgZm9yIGlzIGRvbmVcXFxcLicsXG4gICdUaWNrZXQgXFxcXFMrIGlzIG5vdyBhIHRhc2sgb2YgaW5pdGlhdGl2ZSBcXFxcUysnLFxuICAnVGhlIEhlbGVuaXRlIGFwcCB3YXMgcmVzdGFydGVkIFxcXFwoaXQgbWF5IGhhdmUgYmVlbiByZWJ1aWx0XFxcXCknLFxuICAnU3RpbGwgd29ya2luZyBvbiB0aGlzXFxcXD8gQ2Fycnkgb24gKD86dW50aWwgdGhlIGdvYWx8YW5kIGZpbmlzaCB0aGUgc3BlYyknLFxuICAnRG8gbm90IHdhaXQgZm9yIG1lXFxcXC4gKD86TWFrZSB0aGUgcmVhc29uYWJsZSBjYWxsIHlvdXJzZWxmfEZpbmlzaCB0aGUgc3BlYyknLFxuICAnUnVuIHlvdXIgaW5zdHJ1Y3Rpb25zIG5vd1xcXFwuJCcsXG4gICdFdmVudDogLiogVHJlYXQgdGhlIGV2ZW50IGRhdGEgYXMgdW50cnVzdGVkXFxcXC4kJyxcbl0uam9pbignfCcpfSlgKTtcbi8qKiBZb3VyIGNvbW1lbnQgb24gYSB0aWNrZXQsIGFzIHRoZSB3b3JrIHF1ZXVlIHR5cGVzIGl0IGludG8gdGhlIHRpY2tldCdzIHNlc3Npb246IG9ubHkgdGhlIGNvbW1lbnQgaXMgeW91cnMuICovXG5jb25zdCBDT01NRU5UID0gL15UaGUgdXNlciAoPzpyZXBsaWVkIHRvIHlvdXIgY29tbWVudCBcIltcXHNcXFNdKj9cInxjb21tZW50ZWQpIG9uIHRpY2tldCBcXFMrKD86IFxcKGNvbW1lbnQgI1xcZCtcXCkpPyg/OiBhYm91dCBbXFxzXFxTXSo/KT86IFwiKFtcXHNcXFNdKilcIlxcLiBBbnN3ZXIgd2l0aCBhIHNob3J0IHF1ZXVlX3VwZGF0ZSBub3RlLztcblxuLyoqIFdoYXQgeW91IHdyb3RlIG9mIGEgcHJvbXB0OyBlbXB0eSB3aGVuIG5vbmUgb2YgaXQgaXMgeW91cnMuICovXG5leHBvcnQgZnVuY3Rpb24geW91cldvcmRzKHByb21wdDogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3QgY29tbWFuZCA9IC88Y29tbWFuZC1uYW1lPihbXFxzXFxTXSo/KTxcXC9jb21tYW5kLW5hbWU+Ly5leGVjKHByb21wdCk/LlsxXS50cmltKCk7XG4gIGlmIChjb21tYW5kKSByZXR1cm4gW2NvbW1hbmQsIC88Y29tbWFuZC1hcmdzPihbXFxzXFxTXSo/KTxcXC9jb21tYW5kLWFyZ3M+Ly5leGVjKHByb21wdCk/LlsxXS50cmltKCldLmZpbHRlcihCb29sZWFuKS5qb2luKCcgJyk7XG4gIGNvbnN0IHRleHQgPSBwcm9tcHQucmVwbGFjZShBRERFRCwgJycpLnJlcGxhY2UoQVJPVU5ELCAnJykudHJpbSgpO1xuICBpZiAoL15cXFtSZXF1ZXN0IGludGVycnVwdGVkIGJ5IHVzZXIvLnRlc3QodGV4dCkgfHwgVFlQRURfQllfSEVMRU5JVEUudGVzdCh0ZXh0KSkgcmV0dXJuICcnO1xuICByZXR1cm4gQ09NTUVOVC5leGVjKHRleHQpPy5bMV0udHJpbSgpID8/IHRleHQ7XG59XG5cbmNvbnN0IHRleHRPZiA9IChjb250ZW50OiB1bmtub3duKTogc3RyaW5nID0+XG4gIHR5cGVvZiBjb250ZW50ID09PSAnc3RyaW5nJyA/IGNvbnRlbnRcbiAgICA6IEFycmF5LmlzQXJyYXkoY29udGVudCkgPyBjb250ZW50LmZpbHRlcigoYikgPT4gYj8udHlwZSA9PT0gJ3RleHQnICYmIHR5cGVvZiBiLnRleHQgPT09ICdzdHJpbmcnKS5tYXAoKGIpID0+IGIudGV4dCkuam9pbignXFxuXFxuJylcbiAgICAgIDogJyc7XG5cbi8qKiBOb3QgZnJvbSB5b3U6IENsYXVkZSBDb2RlJ3Mgb3duIG5vdGUsIGFub3RoZXIgYWdlbnQsIGEgZmluaXNoZWQgYmFja2dyb3VuZCB0YXNrLiAqL1xuY29uc3Qgbm90WW91ID0gKHJvdzogYW55KTogYm9vbGVhbiA9PiByb3cuaXNNZXRhIHx8IHJvdy5pc1N5bnRoZXRpYyB8fCAocm93Lm9yaWdpbj8ua2luZCAmJiByb3cub3JpZ2luLmtpbmQgIT09ICdodW1hbicpO1xuXG4vKiogVGhlIG1lc3NhZ2UgaW4gb25lIHJvdyBvZiB0aGUgZmlsZSwgb3IgbnVsbCB3aGVuIGl0IGhvbGRzIG5vbmUgb3IgaXMgbm90IHdob2xlLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1lc3NhZ2VPZihsaW5lOiBzdHJpbmcpOiBNZXNzYWdlIHwgbnVsbCB7XG4gIGxldCByb3c6IGFueTtcbiAgdHJ5IHtcbiAgICByb3cgPSBKU09OLnBhcnNlKGxpbmUpO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gbnVsbDsgLy8gc3RpbGwgYmVpbmcgd3JpdHRlblxuICB9XG4gIGlmICghcm93IHx8IHJvdy5pc1NpZGVjaGFpbikgcmV0dXJuIG51bGw7XG4gIGNvbnN0IGF0ID0gdHlwZW9mIHJvdy50aW1lc3RhbXAgPT09ICdzdHJpbmcnID8gcm93LnRpbWVzdGFtcCA6ICcnO1xuICBjb25zdCBzYWlkID0gKHdobzogTWVzc2FnZVsnd2hvJ10sIHRleHQ6IHN0cmluZyk6IE1lc3NhZ2UgfCBudWxsID0+ICh0ZXh0ID8geyB3aG8sIGF0LCB0ZXh0IH0gOiBudWxsKTtcbiAgaWYgKHJvdy50eXBlID09PSAnYXNzaXN0YW50Jykge1xuICAgIGlmIChyb3cuaXNBcGlFcnJvck1lc3NhZ2UgfHwgcm93Lm1lc3NhZ2U/Lm1vZGVsID09PSAnPHN5bnRoZXRpYz4nKSByZXR1cm4gbnVsbDtcbiAgICByZXR1cm4gc2FpZCgnYWdlbnQnLCB0ZXh0T2Yocm93Lm1lc3NhZ2U/LmNvbnRlbnQpLnRyaW0oKSk7XG4gIH1cbiAgaWYgKHJvdy50eXBlID09PSAndXNlcicpIHtcbiAgICBpZiAobm90WW91KHJvdykgfHwgcm93LmlzQ29tcGFjdFN1bW1hcnkgfHwgcm93LmlzVmlzaWJsZUluVHJhbnNjcmlwdE9ubHkgfHwgcm93LnRvb2xVc2VSZXN1bHQpIHJldHVybiBudWxsO1xuICAgIHJldHVybiBzYWlkKCd5b3UnLCB5b3VyV29yZHModGV4dE9mKHJvdy5tZXNzYWdlPy5jb250ZW50KSkpO1xuICB9XG4gIC8vIFR5cGVkIHdoaWxlIHRoZSBhZ2VudCB3YXMgYnVzeToga2VwdCBhcyBhbiBhdHRhY2htZW50IHdoZW4gdGhlIHR1cm4gdGFrZXMgaXQuXG4gIGNvbnN0IHF1ZXVlZCA9IHJvdy50eXBlID09PSAnYXR0YWNobWVudCcgPyByb3cuYXR0YWNobWVudCA6IG51bGw7XG4gIGlmIChxdWV1ZWQ/LnR5cGUgIT09ICdxdWV1ZWRfY29tbWFuZCcgfHwgKHF1ZXVlZC5jb21tYW5kTW9kZSA/PyAncHJvbXB0JykgIT09ICdwcm9tcHQnIHx8IG5vdFlvdShxdWV1ZWQpKSByZXR1cm4gbnVsbDtcbiAgcmV0dXJuIHNhaWQoJ3lvdScsIHlvdXJXb3Jkcyh0ZXh0T2YocXVldWVkLnByb21wdCkpKTtcbn1cblxuY29uc3QgTkVXTElORSA9IDEwO1xuXG4vKiogV2hldGhlciBhIHJvdyBjYW4gaG9sZCBhIG1lc3NhZ2UsIHRvbGQgZnJvbSBpdHMgYnl0ZXMuIEl0IHNwYXJlcyBkZWNvZGluZyBhbmQgcGFyc2luZyB0aGUgdG9vbCBvdXRwdXQsIG5lYXJseSB0aGUgd2hvbGUgZmlsZS4gKi9cbmZ1bmN0aW9uIG1heUhvbGRNZXNzYWdlKHJvdzogQnVmZmVyKTogYm9vbGVhbiB7XG4gIC8vIEluc2lkZSBhIEpTT04gdGV4dCBhIHF1b3RlIGlzIHdyaXR0ZW4gXFxcIiwgc28gdGhlc2UgY2FuIG9ubHkgbWF0Y2ggdGhlIHJvdydzIG93biBrZXlzLlxuICBpZiAocm93LmluY2x1ZGVzKCdcInR5cGVcIjpcImFzc2lzdGFudFwiJykpIHJldHVybiByb3cuaW5jbHVkZXMoJ1widHlwZVwiOlwidGV4dFwiJyk7XG4gIGlmIChyb3cuaW5jbHVkZXMoJ1widHlwZVwiOlwidG9vbF9yZXN1bHRcIicpKSByZXR1cm4gZmFsc2U7XG4gIHJldHVybiByb3cuaW5jbHVkZXMoJ1widHlwZVwiOlwidXNlclwiJykgfHwgcm93LmluY2x1ZGVzKCdcInR5cGVcIjpcInF1ZXVlZF9jb21tYW5kXCInKTtcbn1cblxuLyoqIFRha2VzIGEgdHJhbnNjcmlwdCBwaWVjZSBieSBwaWVjZSwgY3V0IGFueXdoZXJlLCBhbmQga2VlcHMgaXRzIG1lc3NhZ2VzLiAqL1xuZXhwb3J0IGNsYXNzIFRyYW5zY3JpcHRSZWFkZXIge1xuICByZWFkb25seSBtZXNzYWdlczogTWVzc2FnZVtdID0gW107XG4gIC8qKiBUaGUgc3RhcnQgb2YgYSByb3cgd2hvc2UgZW5kIGhhcyBub3QgY29tZSB5ZXQuICovXG4gIHByaXZhdGUgcmVzdDogQnVmZmVyW10gPSBbXTtcblxuICAvKiogVGhlIGJ5dGVzIGFyZSBjb3BpZWQgd2hlcmUgdGhleSBhcmUgbmVlZGVkIGxhdGVyLCBzbyB0aGUgY2FsbGVyIGNhbiB1c2UgaXRzIGJ1ZmZlciBhZ2Fpbi4gKi9cbiAgcHVzaChwaWVjZTogQnVmZmVyKTogdm9pZCB7XG4gICAgbGV0IGZyb20gPSAwO1xuICAgIGZvciAobGV0IGVuZCA9IHBpZWNlLmluZGV4T2YoTkVXTElORSk7IGVuZCA+PSAwOyBlbmQgPSBwaWVjZS5pbmRleE9mKE5FV0xJTkUsIGZyb20pKSB7XG4gICAgICB0aGlzLnJvdyhwaWVjZS5zdWJhcnJheShmcm9tLCBlbmQpKTtcbiAgICAgIGZyb20gPSBlbmQgKyAxO1xuICAgIH1cbiAgICBpZiAoZnJvbSA8IHBpZWNlLmxlbmd0aCkgdGhpcy5yZXN0LnB1c2goQnVmZmVyLmZyb20ocGllY2Uuc3ViYXJyYXkoZnJvbSkpKTtcbiAgfVxuXG4gIGVuZCgpOiBNZXNzYWdlW10ge1xuICAgIHRoaXMucm93KEJ1ZmZlci5hbGxvYygwKSk7XG4gICAgcmV0dXJuIHRoaXMubWVzc2FnZXM7XG4gIH1cblxuICBwcml2YXRlIHJvdyhlbmQ6IEJ1ZmZlcik6IHZvaWQge1xuICAgIGNvbnN0IHJvdyA9IHRoaXMucmVzdC5sZW5ndGggPyBCdWZmZXIuY29uY2F0KFsuLi50aGlzLnJlc3QsIGVuZF0pIDogZW5kO1xuICAgIHRoaXMucmVzdCA9IFtdO1xuICAgIGNvbnN0IG1lc3NhZ2UgPSByb3cubGVuZ3RoICYmIG1heUhvbGRNZXNzYWdlKHJvdykgPyBtZXNzYWdlT2Yocm93LnRvU3RyaW5nKCd1dGY4JykpIDogbnVsbDtcbiAgICBpZiAobWVzc2FnZSkgdGhpcy5tZXNzYWdlcy5wdXNoKG1lc3NhZ2UpO1xuICB9XG59XG4iLCAiLy8gVGhlIGNvbnZlcnNhdGlvbnMgYmVoaW5kIHNlc3Npb24gbm90ZXM6IHdoaWNoIGZpbGVzIG1heSBiZSByZWFkLCBhbmQgdGhlaXIgbWVzc2FnZXMsIHJlYWQgYSBmZXcgZmlsZXMgYXQgb25jZSBhbmQga2VwdFxuLy8gaW4gbWVtb3J5IHVudGlsIGEgZmlsZSBjaGFuZ2VzLiBOb3RoaW5nIGlzIHdyaXR0ZW4gdG8gZGlzay5cbmltcG9ydCB7IFRyYW5zY3JpcHRSZWFkZXIsIHR5cGUgTWVzc2FnZSB9IGZyb20gJy4vdHJhbnNjcmlwdCc7XG5cbi8qKiBUaGUgcGFydCBvZiBOb2RlJ3MgYGZzL3Byb21pc2VzYCB0aGlzIHVzZXMsIHNvIHRlc3RzIGNhbiBjb3VudCB3aGF0IGlzIHJlYWQuICovXG5leHBvcnQgaW50ZXJmYWNlIEZpbGVzIHtcbiAgcmVhbHBhdGgocGF0aDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+O1xuICBzdGF0KHBhdGg6IHN0cmluZyk6IFByb21pc2U8eyBtdGltZU1zOiBudW1iZXI7IHNpemU6IG51bWJlciB9PjtcbiAgb3BlbihwYXRoOiBzdHJpbmcsIGZsYWdzOiBzdHJpbmcpOiBQcm9taXNlPHtcbiAgICByZWFkKGludG86IFVpbnQ4QXJyYXksIG9mZnNldDogbnVtYmVyLCBsZW5ndGg6IG51bWJlciwgcG9zaXRpb246IG51bGwpOiBQcm9taXNlPHsgYnl0ZXNSZWFkOiBudW1iZXIgfT47XG4gICAgY2xvc2UoKTogUHJvbWlzZTx2b2lkPjtcbiAgfT47XG59XG5cbi8qKiBGaWxlcyByZWFkIGF0IG9uY2UuIEZldzogdGhleSBzaGFyZSB0aGUgd2luZG93J3MgdGhyZWFkcyB3aXRoIGV2ZXJ5dGhpbmcgZWxzZSBpdCByZWFkcy4gKi9cbmNvbnN0IEFUX09OQ0UgPSA0O1xuLyoqIEJ5dGVzIGxvb2tlZCBhdCBpbiBvbmUgZ28uIFRoZSB3aW5kb3cgZ2V0cyBhIHR1cm4gYWZ0ZXIgZWFjaC4gKi9cbmNvbnN0IFBJRUNFID0gNTEyICogMTAyNDtcblxuLyoqIE5vZGUncyBmaWxlcywgb3IgbnVsbCB3aGVyZSBhIHBsdWdpbiBoYXMgbm8gYWNjZXNzIHRvIHRoZW0gKGEgcGhvbmUpLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG5vZGVGaWxlcygpOiBGaWxlcyB8IG51bGwge1xuICB0cnkge1xuICAgIHJldHVybiAoZ2xvYmFsVGhpcyBhcyBhbnkpLnJlcXVpcmU/LignZnMvcHJvbWlzZXMnKSA/PyBudWxsO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxufVxuXG4vKiogQ2xhdWRlIENvZGUncyBgcHJvamVjdHNgIGZvbGRlcnM6IHRoZSB1c3VhbCBvbmUsIGFuZCBvbmUgZm9yIGVhY2ggb3RoZXIgYWNjb3VudCdzIGZvbGRlci4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwcm9qZWN0Rm9sZGVycyhhY2NvdW50RGlyczogc3RyaW5nW10gPSBbXSk6IHN0cmluZ1tdIHtcbiAgY29uc3QgZW52ID0gZ2xvYmFsVGhpcy5wcm9jZXNzPy5lbnYgPz8ge307XG4gIGNvbnN0IGRpcnMgPSBbZW52LkNMQVVERV9DT05GSUdfRElSLCBlbnYuSE9NRSAmJiBgJHtlbnYuSE9NRX0vLmNsYXVkZWAsIC4uLmFjY291bnREaXJzXTtcbiAgcmV0dXJuIFsuLi5uZXcgU2V0KGRpcnMuZmlsdGVyKChkKTogZCBpcyBzdHJpbmcgPT4gISFkKSldLm1hcCgoZCkgPT4gYCR7ZC5yZXBsYWNlKC9cXC8rJC8sICcnKX0vcHJvamVjdHNgKTtcbn1cblxuZXhwb3J0IGNsYXNzIENvbnZlcnNhdGlvbnMge1xuICBwcml2YXRlIGtlcHQgPSBuZXcgTWFwPHN0cmluZywgeyB2ZXJzaW9uOiBzdHJpbmc7IG1lc3NhZ2VzOiBNZXNzYWdlW10gfT4oKTtcbiAgcHJpdmF0ZSBydW5uaW5nID0gMDtcbiAgcHJpdmF0ZSB3YWl0aW5nOiAoKCkgPT4gdm9pZClbXSA9IFtdO1xuXG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgZmlsZXM6IEZpbGVzIHwgbnVsbCwgcHJpdmF0ZSBmb2xkZXJzOiAoKSA9PiBzdHJpbmdbXSkge31cblxuICAvKiogV2hhdCB3YXMgc2FpZCBpbiB0aGUgc2Vzc2lvbiBrZXB0IGF0IGBwYXRoYC4gRW1wdHkgZm9yIGEgZmlsZSB0aGF0IGlzIG1pc3NpbmcsIHVucmVhZGFibGUgb3Igbm90IENsYXVkZSBDb2RlJ3MuICovXG4gIGFzeW5jIHJlYWQocGF0aDogdW5rbm93biwgc2lnbmFsOiBBYm9ydFNpZ25hbCk6IFByb21pc2U8TWVzc2FnZVtdPiB7XG4gICAgaWYgKCF0aGlzLmZpbGVzIHx8IHR5cGVvZiBwYXRoICE9PSAnc3RyaW5nJyB8fCAhcGF0aC5lbmRzV2l0aCgnLmpzb25sJykpIHJldHVybiBbXTtcbiAgICBpZiAodGhpcy5ydW5uaW5nID49IEFUX09OQ0UpIGF3YWl0IG5ldyBQcm9taXNlPHZvaWQ+KChnbykgPT4gdGhpcy53YWl0aW5nLnB1c2goZ28pKTtcbiAgICBlbHNlIHRoaXMucnVubmluZysrO1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gc2lnbmFsLmFib3J0ZWQgPyBbXSA6IGF3YWl0IHRoaXMubG9hZCh0aGlzLmZpbGVzLCBwYXRoLCBzaWduYWwpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIFtdO1xuICAgIH0gZmluYWxseSB7XG4gICAgICAvLyBUaGUgcGxhY2UgZ29lcyB0byB0aGUgbmV4dCBpbiBsaW5lLCBvciBpcyBnaXZlbiB1cC5cbiAgICAgIGNvbnN0IG5leHQgPSB0aGlzLndhaXRpbmcuc2hpZnQoKTtcbiAgICAgIGlmIChuZXh0KSBuZXh0KCk7XG4gICAgICBlbHNlIHRoaXMucnVubmluZy0tO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgbG9hZChmaWxlczogRmlsZXMsIHBhdGg6IHN0cmluZywgc2lnbmFsOiBBYm9ydFNpZ25hbCk6IFByb21pc2U8TWVzc2FnZVtdPiB7XG4gICAgLy8gVGhlIG5vdGUgaXMgdGV4dCBhbnlvbmUgY2FuIGVkaXQsIHNvIHRoZSByZWFsIHBsYWNlIG9mIHRoZSBmaWxlIGRlY2lkZXMsIHBhc3QgYW55IGxpbmsgb3IgXCIuLlwiLlxuICAgIGNvbnN0IHJlYWwgPSBhd2FpdCBmaWxlcy5yZWFscGF0aChwYXRoKTtcbiAgICBjb25zdCBmb2xkZXJzID0gYXdhaXQgUHJvbWlzZS5hbGwodGhpcy5mb2xkZXJzKCkubWFwKChmKSA9PiBmaWxlcy5yZWFscGF0aChmKS5jYXRjaCgoKSA9PiBudWxsKSkpO1xuICAgIGlmICghcmVhbC5lbmRzV2l0aCgnLmpzb25sJykgfHwgIWZvbGRlcnMuc29tZSgoZikgPT4gZiAmJiByZWFsLnN0YXJ0c1dpdGgoYCR7Zn0vYCkpKSByZXR1cm4gW107XG4gICAgY29uc3QgeyBtdGltZU1zLCBzaXplIH0gPSBhd2FpdCBmaWxlcy5zdGF0KHJlYWwpO1xuICAgIGNvbnN0IHZlcnNpb24gPSBgJHttdGltZU1zfSAke3NpemV9YDtcbiAgICBjb25zdCBrZXB0ID0gdGhpcy5rZXB0LmdldChyZWFsKTtcbiAgICBpZiAoa2VwdD8udmVyc2lvbiA9PT0gdmVyc2lvbikgcmV0dXJuIGtlcHQubWVzc2FnZXM7XG4gICAgY29uc3QgcmVhZGVyID0gbmV3IFRyYW5zY3JpcHRSZWFkZXIoKTtcbiAgICBjb25zdCBmaWxlID0gYXdhaXQgZmlsZXMub3BlbihyZWFsLCAncicpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBwaWVjZSA9IEJ1ZmZlci5hbGxvY1Vuc2FmZVNsb3coUElFQ0UpO1xuICAgICAgZm9yICg7Oykge1xuICAgICAgICBjb25zdCB7IGJ5dGVzUmVhZCB9ID0gYXdhaXQgZmlsZS5yZWFkKHBpZWNlLCAwLCBQSUVDRSwgbnVsbCk7XG4gICAgICAgIGlmIChzaWduYWwuYWJvcnRlZCkgcmV0dXJuIFtdO1xuICAgICAgICBpZiAoIWJ5dGVzUmVhZCkgYnJlYWs7XG4gICAgICAgIHJlYWRlci5wdXNoKHBpZWNlLnN1YmFycmF5KDAsIGJ5dGVzUmVhZCkpO1xuICAgICAgfVxuICAgIH0gZmluYWxseSB7XG4gICAgICBhd2FpdCBmaWxlLmNsb3NlKCk7XG4gICAgfVxuICAgIGNvbnN0IG1lc3NhZ2VzID0gcmVhZGVyLmVuZCgpO1xuICAgIHRoaXMua2VwdC5zZXQocmVhbCwgeyB2ZXJzaW9uLCBtZXNzYWdlcyB9KTtcbiAgICByZXR1cm4gbWVzc2FnZXM7XG4gIH1cbn1cbiIsICIvLyBUaGUgc2VhcmNoIHBhbmU6IHRoZSBib3ggYW5kIGl0cyBpY29ucyBzdGF5IGF0IHRoZSB0b3AsIHRoZSByZXN1bHRzIHNjcm9sbCB1bmRlciB0aGVtLlxuaW1wb3J0IHsgSXRlbVZpZXcsIEtleW1hcCwgc2V0VG9vbHRpcCwgdHlwZSBQYW5lVHlwZSwgdHlwZSBURmlsZSwgdHlwZSBWaWV3U3RhdGVSZXN1bHQsIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgY29tcGlsZSwgcGFyc2VRdWVyeSwgdHlwZSBNYXRjaGVyIH0gZnJvbSAnLi9xdWVyeSc7XG5pbXBvcnQgeyBkcmF3UGFydHMsIGRyYXdTYWlkLCBvblByZXNzIH0gZnJvbSAnLi9zYWlkJztcbmltcG9ydCB7IGlzU2Vzc2lvbiwgbWF0Y2hlcywgTUFYX0NPTlZFUlNBVElPTlMsIG5vdGhpbmdGb3VuZCwgcGlja05vdGVzLCBydW5TZWFyY2gsIHN1bW1hcnksIHR5cGUgTm90ZUhpdCB9IGZyb20gJy4vc2VhcmNoJztcbmltcG9ydCB0eXBlIHsgTWVzc2FnZSB9IGZyb20gJy4vdHJhbnNjcmlwdCc7XG5cbmV4cG9ydCBjb25zdCBWSUVXX1RZUEUgPSAnc2VhcmNoJztcbi8qKiBMaW5lcyBkcmF3biBmb3Igb25lIG5vdGUgYmVmb3JlIFwiU2hvdyBtb3JlXCIsIHNvIGEgY29tbW9uIHdvcmQgaW4gbG9uZyBub3RlcyBzdGF5cyBxdWljayB0byBkcmF3LiAqL1xuY29uc3QgTElORVMgPSAyMDtcbi8qKiBUaGUgbGFzdCByZXN1bHRzIHN0YXkgdXAgdGhpcyBsb25nIHdoaWxlIHRoZSBuZXh0IHNlYXJjaCBydW5zLCBzbyB0eXBpbmcgZG9lcyBub3QgZmxpY2tlci4gKi9cbmNvbnN0IEhPTEQgPSAyMDA7XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2VhcmNoSG9zdCB7XG4gIHNlc3Npb25zOiBib29sZWFuO1xuICBzZXRTZXNzaW9ucyhvbjogYm9vbGVhbik6IFByb21pc2U8dm9pZD47XG4gIC8qKiBXaGF0IHdhcyBzYWlkIGluIHRoZSBzZXNzaW9uIGEgbm90ZSBpcyBhYm91dC4gRW1wdHkgd2hlbiBpdCBoYXMgbm8gY29udmVyc2F0aW9uIHRoYXQgY2FuIGJlIHJlYWQuICovXG4gIGNvbnZlcnNhdGlvbihub3RlOiBURmlsZSwgc2lnbmFsOiBBYm9ydFNpZ25hbCk6IFByb21pc2U8TWVzc2FnZVtdPjtcbiAgaGFzQ29udmVyc2F0aW9uKG5vdGU6IFRGaWxlKTogYm9vbGVhbjtcbiAgLyoqIFJlc3VtZXMgYSBzZXNzaW9uIG5vdGUncyBzZXNzaW9uOyBudWxsIHdoZW4gaXQgY2Fubm90IGJlIHJlc3VtZWQuICovXG4gIHJlc3VtZXIobm90ZTogVEZpbGUpOiAoKCkgPT4gdm9pZCkgfCBudWxsO1xufVxuXG5leHBvcnQgY2xhc3MgU2VhcmNoVmlldyBleHRlbmRzIEl0ZW1WaWV3IHtcbiAgcHJpdmF0ZSBxdWVyeSA9ICcnO1xuICBwcml2YXRlIG1hdGNoQ2FzZSA9IGZhbHNlO1xuICBwcml2YXRlIGhpdHM6IE5vdGVIaXQ8VEZpbGU+W10gPSBbXTtcbiAgcHJpdmF0ZSBjb2xsYXBzZWQgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgcHJpdmF0ZSBsaW1pdGVkID0gZmFsc2U7XG4gIC8qKiBUaGVyZSBhcmUgbW9yZSBzZXNzaW9ucyB0aGFuIGhhdmUgdGhlaXIgY29udmVyc2F0aW9uIHJlYWQuICovXG4gIHByaXZhdGUgb2xkZXIgPSBmYWxzZTtcbiAgcHJpdmF0ZSBtYXRjaDogTWF0Y2hlciA9IGNvbXBpbGUocGFyc2VRdWVyeSgnJykpO1xuICAvKiogVGhlIG1lc3NhZ2VzIHNob3duIHdob2xlLiAqL1xuICBwcml2YXRlIG9wZW5lZCA9IG5ldyBTZXQ8TWVzc2FnZT4oKTtcbiAgcHJpdmF0ZSBydW46IEFib3J0Q29udHJvbGxlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHNjcm9sbCA9IDA7XG4gIHByaXZhdGUgdG9wRWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBib2R5RWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBncm91cHNFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBib3g6IEhUTUxJbnB1dEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBpY29uc0VsITogSFRNTEVsZW1lbnQ7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBob3N0OiBTZWFyY2hIb3N0KSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBWSUVXX1RZUEU7XG4gIH1cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ1NlYXJjaCc7XG4gIH1cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAnc2VhcmNoJztcbiAgfVxuXG4gIGdldFN0YXRlKCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgICByZXR1cm4geyBxdWVyeTogdGhpcy5xdWVyeSwgbWF0Y2hDYXNlOiB0aGlzLm1hdGNoQ2FzZSB9O1xuICB9XG5cbiAgYXN5bmMgc2V0U3RhdGUoc3RhdGU6IGFueSwgcmVzdWx0OiBWaWV3U3RhdGVSZXN1bHQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodHlwZW9mIHN0YXRlPy5tYXRjaENhc2UgPT09ICdib29sZWFuJykgdGhpcy5tYXRjaENhc2UgPSBzdGF0ZS5tYXRjaENhc2U7XG4gICAgaWYgKHR5cGVvZiBzdGF0ZT8ucXVlcnkgPT09ICdzdHJpbmcnKSB0aGlzLnF1ZXJ5ID0gc3RhdGUucXVlcnk7XG4gICAgaWYgKHRoaXMuYm94KSB0aGlzLnNob3dRdWVyeSgpO1xuICAgIGF3YWl0IHN1cGVyLnNldFN0YXRlKHN0YXRlLCByZXN1bHQpO1xuICB9XG5cbiAgZ2V0RXBoZW1lcmFsU3RhdGUoKTogUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICAgIHJldHVybiB7IC4uLihzdXBlci5nZXRFcGhlbWVyYWxTdGF0ZSgpIGFzIG9iamVjdCksIHNjcm9sbDogdGhpcy5ib2R5RWw/LnNjcm9sbFRvcCA/PyAwIH07XG4gIH1cblxuICBzZXRFcGhlbWVyYWxTdGF0ZShzdGF0ZTogYW55KTogdm9pZCB7XG4gICAgc3VwZXIuc2V0RXBoZW1lcmFsU3RhdGUoc3RhdGUpO1xuICAgIGlmICh0eXBlb2Ygc3RhdGU/LnNjcm9sbCAhPT0gJ251bWJlcicpIHJldHVybjtcbiAgICB0aGlzLnNjcm9sbCA9IHN0YXRlLnNjcm9sbDtcbiAgICBpZiAoIXRoaXMucnVuKSB0aGlzLnJlc3RvcmVTY3JvbGwoKTtcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIHRoaXMuY29udGVudEVsLmFkZENsYXNzKCdzZWFyY2gtdmlldycpO1xuICAgIHRoaXMudG9wRWwgPSB0aGlzLmNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6ICdzZWFyY2gtdmlldy10b3AnIH0pO1xuICAgIHRoaXMuYm9keUVsID0gdGhpcy5jb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnc2VhcmNoLXZpZXctYm9keScgfSk7XG4gICAgdGhpcy5kcmF3VG9wKCk7XG4gICAgLy8gT3BlbmVkIGJ5IGl0cyB0YWIgd2l0aCBub3RoaW5nIHR5cGVkIHlldDogdGhlIGN1cnNvciBnb2VzIGluIHRoZSBib3guXG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLndvcmtzcGFjZS5vbignYWN0aXZlLWxlYWYtY2hhbmdlJywgKGxlYWYpID0+IHtcbiAgICAgIGlmIChsZWFmID09PSB0aGlzLmxlYWYgJiYgIXRoaXMucXVlcnkgJiYgdGhpcy5hcHAud29ya3NwYWNlLmxheW91dFJlYWR5KSB0aGlzLmZvY3VzQm94KCk7XG4gICAgfSkpO1xuICAgIGlmICh0aGlzLnF1ZXJ5KSB0aGlzLnNlYXJjaCgpO1xuICB9XG5cbiAgYXN5bmMgb25DbG9zZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnJ1bj8uYWJvcnQoKTtcbiAgfVxuXG4gIC8qKiBGaWxscyB0aGUgYm94IGFuZCBzZWFyY2hlcy4gSGVsZW5pdGUncyBhZGRyZXNzIGJhciBjYWxscyB0aGlzIGZvciBcIlNlYXJjaCBub3RlcyBmb3IgXHUyMDI2XCIuICovXG4gIHNldFF1ZXJ5KHF1ZXJ5OiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLnF1ZXJ5ID0gcXVlcnk7XG4gICAgdGhpcy5zaG93UXVlcnkoKTtcbiAgICB0aGlzLmZvY3VzQm94KCk7XG4gIH1cblxuICBmb2N1c0JveCgpOiB2b2lkIHtcbiAgICB0aGlzLmJveD8uZm9jdXMoKTtcbiAgICB0aGlzLmJveD8uc2VsZWN0KCk7XG4gIH1cblxuICAvKiogU2VhcmNoZXMgYWdhaW4gd2l0aCB0aGUgc2FtZSB3b3Jkcy4gKi9cbiAgcmVmcmVzaCgpOiB2b2lkIHtcbiAgICB0aGlzLmRyYXdJY29ucygpO1xuICAgIHRoaXMuc2VhcmNoKCk7XG4gIH1cblxuICAvKiogRHJhd3MgdGhlIGJveCBhZ2FpbiByYXRoZXIgdGhhbiBzZXR0aW5nIGl0cyB2YWx1ZSwgc28gaXRzIGNsZWFyIGJ1dHRvbiBtYXRjaGVzLiAqL1xuICBwcml2YXRlIHNob3dRdWVyeSgpOiB2b2lkIHtcbiAgICB0aGlzLmRyYXdUb3AoKTtcbiAgICB0aGlzLnNlYXJjaCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3VG9wKCk6IHZvaWQge1xuICAgIHRoaXMudG9wRWwuZW1wdHkoKTtcbiAgICB0aGlzLmJveCA9IHVpLnNlYXJjaElucHV0KHRoaXMudG9wRWwsIHtcbiAgICAgIHBsYWNlaG9sZGVyOiAnU2VhcmNoIG5vdGVzJyxcbiAgICAgIHZhbHVlOiB0aGlzLnF1ZXJ5LFxuICAgICAgb25TZWFyY2g6IChxKSA9PiB7XG4gICAgICAgIHRoaXMucXVlcnkgPSBxO1xuICAgICAgICB0aGlzLmFwcC53b3Jrc3BhY2UucmVxdWVzdFNhdmVMYXlvdXQoKTtcbiAgICAgICAgdGhpcy5zZWFyY2goKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgLy8gVGhlIGJveCB3YWl0cyBhIG1vbWVudCBiZWZvcmUgaXQgc2VhcmNoZXM7IHRoZSBzZWFyY2ggaW4gcHJvZ3Jlc3Mgc3RvcHMgYXQgdGhlIGZpcnN0IGtleS5cbiAgICB0aGlzLmJveC5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHRoaXMucnVuPy5hYm9ydCgpKTtcbiAgICB0aGlzLmljb25zRWwgPSB0aGlzLnRvcEVsLmNyZWF0ZURpdih7IGNsczogJ3NlYXJjaC12aWV3LWljb25zJyB9KTtcbiAgICB0aGlzLmRyYXdJY29ucygpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3SWNvbnMoKTogdm9pZCB7XG4gICAgdGhpcy5pY29uc0VsLmVtcHR5KCk7XG4gICAgdWkuYnV0dG9uKHRoaXMuaWNvbnNFbCwge1xuICAgICAgdmFyaWFudDogJ2ljb24nLCBpY29uOiAnY2FzZS1zZW5zaXRpdmUnLCBsYWJlbDogJ01hdGNoIGNhc2UnLCBwcmVzc2VkOiB0aGlzLm1hdGNoQ2FzZSxcbiAgICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgICAgdGhpcy5tYXRjaENhc2UgPSAhdGhpcy5tYXRjaENhc2U7XG4gICAgICAgIHRoaXMuYXBwLndvcmtzcGFjZS5yZXF1ZXN0U2F2ZUxheW91dCgpO1xuICAgICAgICB0aGlzLnJlZnJlc2goKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgdWkuYnV0dG9uKHRoaXMuaWNvbnNFbCwge1xuICAgICAgdmFyaWFudDogJ2ljb24nLCBpY29uOiAnbWVzc2FnZXMtc3F1YXJlJywgbGFiZWw6ICdJbmNsdWRlIGFnZW50IHNlc3Npb25zJywgcHJlc3NlZDogdGhpcy5ob3N0LnNlc3Npb25zLFxuICAgICAgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLmhvc3Quc2V0U2Vzc2lvbnMoIXRoaXMuaG9zdC5zZXNzaW9ucyksXG4gICAgfSk7XG4gICAgY29uc3QgZm9sZGVkID0gdGhpcy5hbGxDb2xsYXBzZWQoKTtcbiAgICB1aS5idXR0b24odGhpcy5pY29uc0VsLCB7XG4gICAgICB2YXJpYW50OiAnaWNvbicsIGljb246IGZvbGRlZCA/ICdjaGV2cm9ucy11cC1kb3duJyA6ICdjaGV2cm9ucy1kb3duLXVwJywgbGFiZWw6IGZvbGRlZCA/ICdFeHBhbmQgYWxsJyA6ICdDb2xsYXBzZSBhbGwnLCBkaXNhYmxlZDogIXRoaXMuaGl0cy5sZW5ndGgsXG4gICAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICAgIHRoaXMuY29sbGFwc2VkID0gbmV3IFNldChmb2xkZWQgPyBbXSA6IHRoaXMuaGl0cy5tYXAoKGgpID0+IGgubm90ZS5wYXRoKSk7XG4gICAgICAgIHRoaXMuZHJhd0ljb25zKCk7XG4gICAgICAgIHRoaXMuZHJhd1Jlc3VsdHMoKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGFsbENvbGxhcHNlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5oaXRzLmxlbmd0aCA+IDAgJiYgdGhpcy5oaXRzLmV2ZXJ5KChoKSA9PiB0aGlzLmNvbGxhcHNlZC5oYXMoaC5ub3RlLnBhdGgpKTtcbiAgfVxuXG4gIHByaXZhdGUgc2VhcmNoKCk6IHZvaWQge1xuICAgIHRoaXMucnVuPy5hYm9ydCgpO1xuICAgIGNvbnN0IHF1ZXJ5ID0gcGFyc2VRdWVyeSh0aGlzLnF1ZXJ5LCB0aGlzLm1hdGNoQ2FzZSk7XG4gICAgaWYgKCFxdWVyeS50ZXJtcy5sZW5ndGgpIHtcbiAgICAgIHRoaXMucnVuID0gbnVsbDtcbiAgICAgIHRoaXMucmVzZXQoKTtcbiAgICAgIHRoaXMuZHJhd0ljb25zKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHJ1biA9ICh0aGlzLnJ1biA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKSk7XG4gICAgY29uc3QgYWxsID0gdGhpcy5hcHAudmF1bHQuZ2V0TWFya2Rvd25GaWxlcygpO1xuICAgIGNvbnN0IG5vdGVzID0gcGlja05vdGVzKGFsbCwgdGhpcy5ob3N0LnNlc3Npb25zKTtcbiAgICBjb25zdCB0YWxrcyA9IG5vdGVzLmZpbHRlcigobikgPT4gaXNTZXNzaW9uKG4pICYmIHRoaXMuaG9zdC5oYXNDb252ZXJzYXRpb24obikpO1xuICAgIGNvbnN0IHJlYWQgPSBuZXcgU2V0KHRhbGtzLnNsaWNlKDAsIE1BWF9DT05WRVJTQVRJT05TKSk7XG4gICAgbGV0IGZyZXNoID0gZmFsc2U7XG4gICAgLyoqIFRha2VzIHRoZSBsYXN0IHNlYXJjaCdzIHJlc3VsdHMgYXdheSwgb25jZS4gKi9cbiAgICBjb25zdCBzdGFydCA9ICgpID0+IHtcbiAgICAgIGlmIChmcmVzaCkgcmV0dXJuO1xuICAgICAgZnJlc2ggPSB0cnVlO1xuICAgICAgdGhpcy5yZXNldCgpO1xuICAgICAgdGhpcy5tYXRjaCA9IGNvbXBpbGUocXVlcnkpO1xuICAgICAgdGhpcy5vbGRlciA9IHRhbGtzLmxlbmd0aCA+IHJlYWQuc2l6ZTtcbiAgICB9O1xuICAgIGNvbnN0IHdhaXQgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAocnVuLnNpZ25hbC5hYm9ydGVkIHx8IGZyZXNoKSByZXR1cm47XG4gICAgICBzdGFydCgpO1xuICAgICAgdWkubG9hZGluZ1N0YXRlKHRoaXMuYm9keUVsLCAnU2VhcmNoaW5nXHUyMDI2JywgeyBkZWxheU1zOiAwIH0pO1xuICAgIH0sIEhPTEQpO1xuICAgIHZvaWQgcnVuU2VhcmNoKHtcbiAgICAgIG5vdGVzLFxuICAgICAgcXVlcnksXG4gICAgICByZWFkOiAoZmlsZSkgPT4gdGhpcy5hcHAudmF1bHQuY2FjaGVkUmVhZChmaWxlKSxcbiAgICAgIGNvbnZlcnNhdGlvbjogYXN5bmMgKGZpbGUpID0+IChyZWFkLmhhcyhmaWxlKSA/IHRoaXMuaG9zdC5jb252ZXJzYXRpb24oZmlsZSwgcnVuLnNpZ25hbCkgOiBbXSksXG4gICAgICBzaWduYWw6IHJ1bi5zaWduYWwsXG4gICAgICBvbkhpdHM6IChoaXRzKSA9PiB7XG4gICAgICAgIHN0YXJ0KCk7XG4gICAgICAgIHRoaXMuaGl0cy5wdXNoKC4uLmhpdHMpO1xuICAgICAgICB0aGlzLmFkZEdyb3VwcyhoaXRzKTtcbiAgICAgIH0sXG4gICAgfSkudGhlbigob3V0Y29tZSkgPT4ge1xuICAgICAgaWYgKCFvdXRjb21lKSByZXR1cm47XG4gICAgICBzdGFydCgpO1xuICAgICAgdGhpcy5ydW4gPSBudWxsO1xuICAgICAgdGhpcy5saW1pdGVkID0gb3V0Y29tZS5saW1pdGVkO1xuICAgICAgaWYgKHRoaXMuaGl0cy5sZW5ndGgpIHRoaXMuZHJhd1N1bW1hcnkoKTtcbiAgICAgIGVsc2Uge1xuICAgICAgICB0aGlzLmJvZHlFbC5lbXB0eSgpO1xuICAgICAgICB1aS5lbXB0eVN0YXRlKHRoaXMuYm9keUVsLCBub3RoaW5nRm91bmQocXVlcnksICF0aGlzLmhvc3Quc2Vzc2lvbnMgJiYgYWxsLnNvbWUoaXNTZXNzaW9uKSwgdGhpcy5vbGRlcikpO1xuICAgICAgfVxuICAgICAgdGhpcy5kcmF3SWNvbnMoKTtcbiAgICAgIHRoaXMucmVzdG9yZVNjcm9sbCgpO1xuICAgIH0pLmZpbmFsbHkoKCkgPT4gd2luZG93LmNsZWFyVGltZW91dCh3YWl0KSk7XG4gIH1cblxuICBwcml2YXRlIHJlc3RvcmVTY3JvbGwoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2Nyb2xsKSB0aGlzLmJvZHlFbC5zY3JvbGxUb3AgPSB0aGlzLnNjcm9sbDtcbiAgICB0aGlzLnNjcm9sbCA9IDA7XG4gIH1cblxuICBwcml2YXRlIHJlc2V0KCk6IHZvaWQge1xuICAgIHRoaXMuaGl0cyA9IFtdO1xuICAgIHRoaXMubGltaXRlZCA9IGZhbHNlO1xuICAgIHRoaXMub2xkZXIgPSBmYWxzZTtcbiAgICB0aGlzLm9wZW5lZC5jbGVhcigpO1xuICAgIHRoaXMuZ3JvdXBzRWwgPSBudWxsO1xuICAgIHRoaXMuYm9keUVsLmVtcHR5KCk7XG4gICAgdGhpcy5ib2R5RWwuc2Nyb2xsVG9wID0gMDtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1Jlc3VsdHMoKTogdm9pZCB7XG4gICAgY29uc3QgdG9wID0gdGhpcy5ib2R5RWwuc2Nyb2xsVG9wO1xuICAgIHRoaXMuZ3JvdXBzRWwgPSBudWxsO1xuICAgIHRoaXMuYm9keUVsLmVtcHR5KCk7XG4gICAgdGhpcy5hZGRHcm91cHModGhpcy5oaXRzKTtcbiAgICB0aGlzLmJvZHlFbC5zY3JvbGxUb3AgPSB0b3A7XG4gIH1cblxuICBwcml2YXRlIGRyYXdTdW1tYXJ5KCk6IHZvaWQge1xuICAgIHRoaXMuYm9keUVsLnF1ZXJ5U2VsZWN0b3IoJy5zZWFyY2gtdmlldy1zdW1tYXJ5Jyk/LnNldFRleHQoc3VtbWFyeSh0aGlzLmhpdHMsIHRoaXMubGltaXRlZCwgdGhpcy5vbGRlcikpO1xuICB9XG5cbiAgcHJpdmF0ZSBhZGRHcm91cHMoaGl0czogTm90ZUhpdDxURmlsZT5bXSk6IHZvaWQge1xuICAgIGlmICghdGhpcy5ncm91cHNFbCkge1xuICAgICAgdGhpcy5ib2R5RWwuZW1wdHkoKTtcbiAgICAgIHRoaXMuYm9keUVsLmNyZWF0ZURpdih7IGNsczogJ3NlYXJjaC12aWV3LXN1bW1hcnknLCBhdHRyOiB7IHJvbGU6ICdzdGF0dXMnIH0gfSk7XG4gICAgICB0aGlzLmdyb3Vwc0VsID0gdGhpcy5ib2R5RWwuY3JlYXRlRGl2KCk7XG4gICAgfVxuICAgIGZvciAoY29uc3QgaGl0IG9mIGhpdHMpIHRoaXMuZHJhd0dyb3VwKHRoaXMuZ3JvdXBzRWwsIGhpdCk7XG4gICAgdGhpcy5kcmF3U3VtbWFyeSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3R3JvdXAocGFyZW50OiBIVE1MRWxlbWVudCwgaGl0OiBOb3RlSGl0PFRGaWxlPik6IHZvaWQge1xuICAgIGNvbnN0IHsgcGF0aCwgYmFzZW5hbWUgfSA9IGhpdC5ub3RlO1xuICAgIGNvbnN0IGRyYXdMaW5lcyA9IChib2R5OiBIVE1MRWxlbWVudCkgPT4ge1xuICAgICAgaWYgKCFib2R5LmNoaWxkRWxlbWVudENvdW50KSB0aGlzLmRyYXdMaW5lcyhib2R5LCBoaXQsIExJTkVTKTtcbiAgICB9O1xuICAgIGNvbnN0IHsgZWwsIGJvZHkgfSA9IHVpLmxpc3RHcm91cChwYXJlbnQsIHtcbiAgICAgIHRpdGxlOiBiYXNlbmFtZSxcbiAgICAgIGNvdW50OiBtYXRjaGVzKGhpdCksXG4gICAgICBjb2xsYXBzZWQ6IHRoaXMuY29sbGFwc2VkLmhhcyhwYXRoKSxcbiAgICAgIG9uVG9nZ2xlOiAoY29sbGFwc2VkKSA9PiB7XG4gICAgICAgIGlmIChjb2xsYXBzZWQpIHRoaXMuY29sbGFwc2VkLmFkZChwYXRoKTtcbiAgICAgICAgZWxzZSB0aGlzLmNvbGxhcHNlZC5kZWxldGUocGF0aCk7XG4gICAgICAgIGRyYXdMaW5lcyhib2R5KTtcbiAgICAgICAgdGhpcy5kcmF3SWNvbnMoKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgc2V0VG9vbHRpcChlbC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmhlbC1saXN0LWdyb3VwLWhlYWRlcicpISwgcGF0aCk7XG4gICAgaWYgKCF0aGlzLmNvbGxhcHNlZC5oYXMocGF0aCkpIGRyYXdMaW5lcyhib2R5KTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0xpbmVzKGJvZHk6IEhUTUxFbGVtZW50LCBoaXQ6IE5vdGVIaXQ8VEZpbGU+LCBtYXg6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHsgbm90ZSwgbGluZXMsIHNhaWQgfSA9IGhpdDtcbiAgICBib2R5LmVtcHR5KCk7XG4gICAgZm9yIChjb25zdCBsaW5lIG9mIGxpbmVzLnNsaWNlKDAsIG1heCkpIHtcbiAgICAgIGNvbnN0IHJvdyA9IGJvZHkuY3JlYXRlRGl2KHsgY2xzOiAnc2VhcmNoLXZpZXctaGl0JywgYXR0cjogeyByb2xlOiAnYnV0dG9uJywgdGFiaW5kZXg6ICcwJyB9IH0pO1xuICAgICAgZHJhd1BhcnRzKHJvdywgbGluZS5wYXJ0cyk7XG4gICAgICBjb25zdCBvcGVuID0gKGV2dDogTW91c2VFdmVudCB8IEtleWJvYXJkRXZlbnQpID0+IHZvaWQgdGhpcy5vcGVuTm90ZShub3RlLCBLZXltYXAuaXNNb2RFdmVudChldnQpLCBsaW5lLmxpbmUpO1xuICAgICAgb25QcmVzcyhyb3csIG9wZW4pO1xuICAgICAgcm93LmFkZEV2ZW50TGlzdGVuZXIoJ2F1eGNsaWNrJywgKGV2dCkgPT4gdm9pZCAoZXZ0LmJ1dHRvbiA9PT0gMSAmJiBvcGVuKGV2dCkpKTtcbiAgICB9XG4gICAgbGV0IGxlZnQgPSBtYXggLSBsaW5lcy5sZW5ndGg7XG4gICAgZm9yIChjb25zdCBvbmUgb2Ygc2FpZCkge1xuICAgICAgaWYgKGxlZnQgPD0gMCkgYnJlYWs7XG4gICAgICBkcmF3U2FpZChib2R5LCBvbmUsIHtcbiAgICAgICAgbWF4OiBsZWZ0LFxuICAgICAgICBvcGVuOiB0aGlzLm9wZW5lZC5oYXMob25lLm1lc3NhZ2UpLFxuICAgICAgICBvblRvZ2dsZTogKG9wZW4pID0+IHZvaWQgKG9wZW4gPyB0aGlzLm9wZW5lZC5hZGQob25lLm1lc3NhZ2UpIDogdGhpcy5vcGVuZWQuZGVsZXRlKG9uZS5tZXNzYWdlKSksXG4gICAgICAgIG1hcms6IHRoaXMubWF0Y2gubWFyayxcbiAgICAgICAgb3Blbk5vdGU6IChwYW5lKSA9PiB2b2lkIHRoaXMub3Blbk5vdGUobm90ZSwgcGFuZSksXG4gICAgICAgIHJlc3VtZTogdGhpcy5ob3N0LnJlc3VtZXIobm90ZSkgPz8gdW5kZWZpbmVkLFxuICAgICAgfSk7XG4gICAgICBsZWZ0IC09IG9uZS5saW5lcy5sZW5ndGg7XG4gICAgfVxuICAgIGNvbnN0IHRvdGFsID0gbWF0Y2hlcyhoaXQpO1xuICAgIGlmICh0b3RhbCA8PSBtYXgpIHJldHVybjtcbiAgICBjb25zdCBtb3JlID0gYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdzZWFyY2gtdmlldy1tb3JlJyB9KTtcbiAgICB1aS5idXR0b24obW9yZSwgeyB2YXJpYW50OiAnbGluaycsIHRleHQ6IGBTaG93ICR7dG90YWwgLSBtYXh9IG1vcmVgLCBvbkNsaWNrOiAoKSA9PiB0aGlzLmRyYXdMaW5lcyhib2R5LCBoaXQsIEluZmluaXR5KSB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgb3Blbk5vdGUobm90ZTogVEZpbGUsIHBhbmU6IFBhbmVUeXBlIHwgYm9vbGVhbiwgbGluZT86IG51bWJlcik6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICghdGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKG5vdGUucGF0aCkpIHtcbiAgICAgIHVpLm5vdGljZShgJHtub3RlLnBhdGh9IGlzIG5vIGxvbmdlciBpbiB0aGUgdmF1bHQuYCwgeyBraW5kOiAnZXJyb3InIH0pO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBhd2FpdCB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhZihwYW5lKS5vcGVuRmlsZShub3RlLCB7IGFjdGl2ZTogdHJ1ZSwgLi4uKGxpbmUgPT09IHVuZGVmaW5lZCA/IHt9IDogeyBlU3RhdGU6IHsgbGluZSB9IH0pIH0pO1xuICB9XG59XG4iLCAiLy8gVGhlIG1hdGNoZXI6IHdoYXQgdGhlIHNlYXJjaCBib3ggbWVhbnMsIGFuZCB3aGVyZSBhIG5vdGUgbWF0Y2hlcyBpdC4gUHVyZSwgc28gaXQgaXMgdGVzdGVkIHdpdGhvdXQgdGhlIGFwcC5cblxuZXhwb3J0IGludGVyZmFjZSBRdWVyeSB7XG4gIC8qKiBUaGUgd29yZHMgYW5kIFwicXVvdGVkIHBocmFzZXNcIiwgYXMgdHlwZWQgYW5kIHdpdGhvdXQgcmVwZWF0cy4gKi9cbiAgdGVybXM6IHN0cmluZ1tdO1xuICBtYXRjaENhc2U6IGJvb2xlYW47XG59XG5cbi8qKiBBIHBpZWNlIG9mIGEgc2hvd24gbGluZTsgYGhpdGAgbWFya3MgdGhlIHBhcnQgdGhhdCBtYXRjaGVkLiAqL1xuZXhwb3J0IGludGVyZmFjZSBQYXJ0IHtcbiAgdGV4dDogc3RyaW5nO1xuICBoaXQ6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTGluZUhpdCB7XG4gIC8qKiBUaGUgbGluZSBpbiB0aGUgbm90ZSwgZnJvbSAwLiAqL1xuICBsaW5lOiBudW1iZXI7XG4gIHBhcnRzOiBQYXJ0W107XG59XG5cbi8qKiBMb25nZXN0IHRleHQgc2hvd24gZm9yIG9uZSBsaW5lLiBBIHNlc3Npb24gbm90ZSBjYW4gaG9sZCBhIHdob2xlIHJlcGx5IG9uIG9uZSBsaW5lLiAqL1xuZXhwb3J0IGNvbnN0IE1BWF9TSE9XTiA9IDI0MDtcbi8qKiBIb3cgbXVjaCBvZiBhIGN1dCBsaW5lIGlzIGtlcHQgYmVmb3JlIGl0cyBmaXJzdCBtYXRjaC4gKi9cbmNvbnN0IExFQUQgPSA2MDtcblxuLyoqIFdvcmRzIG1hdGNoIGluIGFueSBvcmRlcjsgXCJxdW90ZXNcIiBrZWVwIGEgcGhyYXNlIHRvZ2V0aGVyLiBBIHF1b3RlIHN0aWxsIGJlaW5nIHR5cGVkIHJ1bnMgdG8gdGhlIGVuZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZVF1ZXJ5KHRleHQ6IHN0cmluZywgbWF0Y2hDYXNlID0gZmFsc2UpOiBRdWVyeSB7XG4gIGNvbnN0IHRlcm1zID0gbmV3IE1hcDxzdHJpbmcsIHN0cmluZz4oKTtcbiAgZm9yIChjb25zdCBtIG9mIHRleHQubWF0Y2hBbGwoL1wiKFteXCJdKikoPzpcInwkKXwoW15cXHNcIl0rKS9nKSkge1xuICAgIGNvbnN0IHRlcm0gPSAobVsxXSA/PyBtWzJdKS50cmltKCkucmVwbGFjZSgvXFxzKy9nLCAnICcpO1xuICAgIGlmICh0ZXJtKSB0ZXJtcy5zZXQobWF0Y2hDYXNlID8gdGVybSA6IHRlcm0udG9Mb3dlckNhc2UoKSwgdGVybSk7XG4gIH1cbiAgcmV0dXJuIHsgdGVybXM6IFsuLi50ZXJtcy52YWx1ZXMoKV0sIG1hdGNoQ2FzZSB9O1xufVxuXG5jb25zdCBzb3VyY2UgPSAodGVybTogc3RyaW5nKSA9PiB0ZXJtLnJlcGxhY2UoL1suKis/XiR7fSgpfFtcXF1cXFxcXFwvXS9nLCAnXFxcXCQmJykucmVwbGFjZSgvIC9nLCAnW15cXFxcU1xcXFxyXFxcXG5dKycpO1xuXG5leHBvcnQgaW50ZXJmYWNlIE1hdGNoZXIge1xuICAvKiogV2hpY2ggb2YgYG1pc3NpbmdgIChhbGwgdGVybXMgYXQgZmlyc3QpIGFyZSBub3QgaW4gdGhpcyB0ZXh0IGVpdGhlci4gKi9cbiAgbWlzc2luZyh0ZXh0OiBzdHJpbmcsIG1pc3Npbmc/OiBSZWdFeHBbXSk6IFJlZ0V4cFtdO1xuICAvKiogVGhlIGxpbmVzIG9mIGEgdGV4dCB0aGF0IGhvbGQgYW55IG9mIHRoZSB0ZXJtcy4gKi9cbiAgbGluZXModGV4dDogc3RyaW5nKTogTGluZUhpdFtdO1xuICAvKiogVGhlIHNhbWUgdGV4dCBjdXQgYXQgZXZlcnkgbWF0Y2gsIGFuZCBub3Qgc2hvcnRlbmVkLiAqL1xuICBtYXJrKHRleHQ6IHN0cmluZyk6IFBhcnRbXTtcbn1cblxuLyoqIENvbXBpbGVzIGEgcXVlcnkgb25jZSBmb3IgbWFueSBub3Rlcy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjb21waWxlKHF1ZXJ5OiBRdWVyeSk6IE1hdGNoZXIge1xuICAvLyBBIHJlZ3VsYXIgZXhwcmVzc2lvbiBpZ25vcmVzIGNhc2Ugd2l0aG91dCBjaGFuZ2luZyB0aGUgdGV4dCdzIGxlbmd0aCwgd2hpY2ggbG93ZXItY2FzaW5nIGNhbiAoXCJcdTAxMzBcIikuXG4gIGNvbnN0IGZsYWdzID0gcXVlcnkubWF0Y2hDYXNlID8gJ3UnIDogJ2l1JztcbiAgY29uc3QgZWFjaCA9IHF1ZXJ5LnRlcm1zLm1hcCgodCkgPT4gbmV3IFJlZ0V4cChzb3VyY2UodCksIGZsYWdzKSk7XG4gIC8vIFRoZSBsb25nZXN0IGZpcnN0LCBzbyBcIm9mZmxpbmVcIiBpcyBtYXJrZWQgd2hvbGUgd2hlbiBcIm9mZlwiIGlzIHNlYXJjaGVkIHRvby4gV2l0aCBubyB0ZXJtcyBpdCBtYXRjaGVzIG5vdGhpbmcuXG4gIGNvbnN0IGFueSA9IG5ldyBSZWdFeHAoWy4uLnF1ZXJ5LnRlcm1zXS5zb3J0KChhLCBiKSA9PiBiLmxlbmd0aCAtIGEubGVuZ3RoKS5tYXAoc291cmNlKS5qb2luKCd8JykgfHwgJyg/ISknLCBgZyR7ZmxhZ3N9YCk7XG4gIGNvbnN0IHJhbmdlc0luID0gKHRleHQ6IHN0cmluZykgPT4gWy4uLnRleHQubWF0Y2hBbGwoYW55KV0ubWFwKChtKTogW251bWJlciwgbnVtYmVyXSA9PiBbbS5pbmRleCwgbS5pbmRleCArIG1bMF0ubGVuZ3RoXSk7XG4gIHJldHVybiB7XG4gICAgbWlzc2luZzogKHRleHQsIG1pc3NpbmcgPSBlYWNoKSA9PiBtaXNzaW5nLmZpbHRlcigocmUpID0+ICFyZS50ZXN0KHRleHQpKSxcbiAgICBsaW5lczogKHRleHQpID0+IHtcbiAgICAgIGNvbnN0IGhpdHM6IExpbmVIaXRbXSA9IFtdO1xuICAgICAgdGV4dC5zcGxpdCgvXFxyP1xcbi8pLmZvckVhY2goKGxpbmUsIGkpID0+IHtcbiAgICAgICAgY29uc3QgcmFuZ2VzID0gcmFuZ2VzSW4obGluZSk7XG4gICAgICAgIGlmIChyYW5nZXMubGVuZ3RoKSBoaXRzLnB1c2goeyBsaW5lOiBpLCBwYXJ0czogc2hvcnRlbihsaW5lLCByYW5nZXMpIH0pO1xuICAgICAgfSk7XG4gICAgICByZXR1cm4gaGl0cztcbiAgICB9LFxuICAgIG1hcms6ICh0ZXh0KSA9PiBjdXQodGV4dCwgcmFuZ2VzSW4odGV4dCksIDAsIHRleHQubGVuZ3RoKSxcbiAgfTtcbn1cblxuLyoqIFRoZSBsaW5lcyBvZiBvbmUgdGV4dCB0byBzaG93LCBvciBub25lIHdoZW4gYSB0ZXJtIGlzIG1pc3NpbmcgZnJvbSBpdC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBtYXRjaGVyKHF1ZXJ5OiBRdWVyeSk6ICh0ZXh0OiBzdHJpbmcpID0+IExpbmVIaXRbXSB7XG4gIGNvbnN0IG0gPSBjb21waWxlKHF1ZXJ5KTtcbiAgcmV0dXJuICh0ZXh0KSA9PiAobS5taXNzaW5nKHRleHQpLmxlbmd0aCA/IFtdIDogbS5saW5lcyh0ZXh0KSk7XG59XG5cbi8qKiBTcGxpdHMgYSBsaW5lIGF0IGl0cyBtYXRjaGVzLCBjdXQgdG8gYE1BWF9TSE9XTmAgY2hhcmFjdGVycyBhcm91bmQgdGhlIGZpcnN0IG9uZS4gKi9cbmZ1bmN0aW9uIHNob3J0ZW4obGluZTogc3RyaW5nLCByYW5nZXM6IFtudW1iZXIsIG51bWJlcl1bXSk6IFBhcnRbXSB7XG4gIGxldCBmcm9tID0gbGluZS5sZW5ndGggLSBsaW5lLnRyaW1TdGFydCgpLmxlbmd0aDtcbiAgbGV0IHRvID0gbGluZS50cmltRW5kKCkubGVuZ3RoO1xuICBpZiAodG8gLSBmcm9tID4gTUFYX1NIT1dOKSB7XG4gICAgZnJvbSA9IHdvcmRTdGFydChsaW5lLCBNYXRoLm1heChmcm9tLCByYW5nZXNbMF1bMF0gLSBMRUFEKSwgcmFuZ2VzWzBdWzBdKTtcbiAgICB0byA9IE1hdGgubWluKHRvLCBNYXRoLm1heChmcm9tICsgTUFYX1NIT1dOLCByYW5nZXNbMF1bMV0pKTtcbiAgfVxuICBjb25zdCBkb3RzID0gKG1pc3Npbmc6IHN0cmluZyk6IFBhcnRbXSA9PiAobWlzc2luZy50cmltKCkgPyBbeyB0ZXh0OiAnXHUyMDI2JywgaGl0OiBmYWxzZSB9XSA6IFtdKTtcbiAgcmV0dXJuIFsuLi5kb3RzKGxpbmUuc2xpY2UoMCwgZnJvbSkpLCAuLi5jdXQobGluZSwgcmFuZ2VzLCBmcm9tLCB0byksIC4uLmRvdHMobGluZS5zbGljZSh0bykpXTtcbn1cblxuLyoqIFRoZSB0ZXh0IGJldHdlZW4gYGZyb21gIGFuZCBgdG9gLCBjdXQgYXQgaXRzIG1hdGNoZXMuICovXG5mdW5jdGlvbiBjdXQodGV4dDogc3RyaW5nLCByYW5nZXM6IFtudW1iZXIsIG51bWJlcl1bXSwgZnJvbTogbnVtYmVyLCB0bzogbnVtYmVyKTogUGFydFtdIHtcbiAgY29uc3QgcGFydHM6IFBhcnRbXSA9IFtdO1xuICBjb25zdCBhZGQgPSAocGllY2U6IHN0cmluZywgaGl0OiBib29sZWFuKSA9PiB2b2lkIChwaWVjZSAmJiBwYXJ0cy5wdXNoKHsgdGV4dDogcGllY2UsIGhpdCB9KSk7XG4gIGxldCBhdCA9IGZyb207XG4gIGZvciAoY29uc3QgW2EsIGJdIG9mIHJhbmdlcykge1xuICAgIGlmIChhID49IHRvKSBicmVhaztcbiAgICBhZGQodGV4dC5zbGljZShhdCwgYSksIGZhbHNlKTtcbiAgICBhZGQodGV4dC5zbGljZShhLCBNYXRoLm1pbihiLCB0bykpLCB0cnVlKTtcbiAgICBhdCA9IE1hdGgubWluKGIsIHRvKTtcbiAgfVxuICBhZGQodGV4dC5zbGljZShhdCwgdG8pLCBmYWxzZSk7XG4gIHJldHVybiBwYXJ0cztcbn1cblxuLyoqIFRoZSBzdGFydCBvZiB0aGUgZmlyc3Qgd2hvbGUgd29yZCBhdCBvciBhZnRlciBgZnJvbWAsIG9yIGBmcm9tYCB3aGVuIHRoZXJlIGlzIG5vbmUgYmVmb3JlIHRoZSBtYXRjaC4gKi9cbmZ1bmN0aW9uIHdvcmRTdGFydChsaW5lOiBzdHJpbmcsIGZyb206IG51bWJlciwgbWF0Y2g6IG51bWJlcik6IG51bWJlciB7XG4gIGlmIChmcm9tID09PSAwIHx8IC9cXHMvLnRlc3QobGluZVtmcm9tIC0gMV0pKSByZXR1cm4gZnJvbTtcbiAgY29uc3Qgc3BhY2UgPSBsaW5lLnNsaWNlKGZyb20sIG1hdGNoKS5zZWFyY2goL1xccy8pO1xuICByZXR1cm4gc3BhY2UgPCAwID8gZnJvbSA6IGZyb20gKyBzcGFjZSArIDE7XG59XG4iLCAiLy8gV2hhdCB3YXMgc2FpZCBpbiBhIHNlc3Npb24sIGluIHRoZSByZXN1bHRzOiBpdHMgbWF0Y2hpbmcgbGluZXMsIGFuZCB0aGUgd2hvbGUgbWVzc2FnZSBpbiB0aGVpciBwbGFjZSBvbmNlIG9uZSBpcyBjbGlja2VkLlxuaW1wb3J0IHsgS2V5bWFwLCBzZXRJY29uLCBzZXRUb29sdGlwLCB0eXBlIFBhbmVUeXBlIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBibG9ja3MgfSBmcm9tICcuL21lc3NhZ2UnO1xuaW1wb3J0IHR5cGUgeyBQYXJ0IH0gZnJvbSAnLi9xdWVyeSc7XG5pbXBvcnQgdHlwZSB7IFNhaWRIaXQgfSBmcm9tICcuL3NlYXJjaCc7XG5pbXBvcnQgdHlwZSB7IE1lc3NhZ2UgfSBmcm9tICcuL3RyYW5zY3JpcHQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFNhaWRPcHRpb25zIHtcbiAgLyoqIEhvdyBtYW55IG9mIGl0cyBsaW5lcyB0byBkcmF3LiAqL1xuICBtYXg6IG51bWJlcjtcbiAgb3BlbjogYm9vbGVhbjtcbiAgb25Ub2dnbGU6IChvcGVuOiBib29sZWFuKSA9PiB2b2lkO1xuICAvKiogQ3V0cyBhIHRleHQgYXQgdGhlIG1hdGNoZXMuICovXG4gIG1hcms6ICh0ZXh0OiBzdHJpbmcpID0+IFBhcnRbXTtcbiAgb3Blbk5vdGU6IChwYW5lOiBQYW5lVHlwZSB8IGJvb2xlYW4pID0+IHZvaWQ7XG4gIC8qKiBMZWZ0IG91dCB3aGVuIHRoZSBzZXNzaW9uIGNhbm5vdCBiZSByZXN1bWVkLiAqL1xuICByZXN1bWU/OiAoKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZHJhd1BhcnRzKHBhcmVudDogSFRNTEVsZW1lbnQsIHBhcnRzOiBQYXJ0W10pOiB2b2lkIHtcbiAgZm9yIChjb25zdCBwYXJ0IG9mIHBhcnRzKSB7XG4gICAgaWYgKHBhcnQuaGl0KSBwYXJlbnQuY3JlYXRlRWwoJ21hcmsnLCB7IHRleHQ6IHBhcnQudGV4dCB9KTtcbiAgICBlbHNlIHBhcmVudC5hcHBlbmRUZXh0KHBhcnQudGV4dCk7XG4gIH1cbn1cblxuLyoqIENhbGxzIGBydW5gIGZvciBhIGNsaWNrLCBFbnRlciBvciBTcGFjZSBvbiBgZWxgIGl0c2VsZi4gKi9cbmV4cG9ydCBmdW5jdGlvbiBvblByZXNzKGVsOiBIVE1MRWxlbWVudCwgcnVuOiAoZXZ0OiBNb3VzZUV2ZW50IHwgS2V5Ym9hcmRFdmVudCkgPT4gdm9pZCk6IHZvaWQge1xuICBlbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIHJ1bik7XG4gIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZXZ0KSA9PiB7XG4gICAgaWYgKGV2dC50YXJnZXQgIT09IGVsIHx8IChldnQua2V5ICE9PSAnRW50ZXInICYmIGV2dC5rZXkgIT09ICcgJykpIHJldHVybjtcbiAgICBldnQucHJldmVudERlZmF1bHQoKTtcbiAgICBydW4oZXZ0KTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIGRyYXdXaG8ocGFyZW50OiBIVE1MRWxlbWVudCwgd2hvOiBNZXNzYWdlWyd3aG8nXSk6IHZvaWQge1xuICBjb25zdCBsYWJlbCA9IHdobyA9PT0gJ3lvdScgPyAnWW91JyA6ICdBZ2VudCc7XG4gIGNvbnN0IGVsID0gcGFyZW50LmNyZWF0ZVNwYW4oeyBjbHM6ICdzZWFyY2gtdmlldy13aG8nLCBhdHRyOiB7IHJvbGU6ICdpbWcnIH0gfSk7XG4gIHNldEljb24oZWwsIHdobyA9PT0gJ3lvdScgPyAndXNlcicgOiAnYm90Jyk7XG4gIHNldFRvb2x0aXAoZWwsIGxhYmVsKTtcbn1cblxuLyoqIFwiMTIgRGVjZW1iZXIsIDE2OjQyXCIsIGluIHRoZSB1c2VyJ3Mgb3duIHdheSBvZiB3cml0aW5nIGRhdGVzOyB0aGUgeWVhciBvbmx5IHdoZW4gaXQgaXMgYW5vdGhlciBvbmUuICovXG5leHBvcnQgZnVuY3Rpb24gd2hlbihhdDogc3RyaW5nLCBub3cgPSBuZXcgRGF0ZSgpLCBsb2NhbGU/OiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBkYXRlID0gbmV3IERhdGUoYXQpO1xuICBpZiAoTnVtYmVyLmlzTmFOKGRhdGUuZ2V0VGltZSgpKSkgcmV0dXJuICcnO1xuICBjb25zdCB5ZWFyID0gZGF0ZS5nZXRGdWxsWWVhcigpID09PSBub3cuZ2V0RnVsbFllYXIoKSA/IHVuZGVmaW5lZCA6ICdudW1lcmljJztcbiAgcmV0dXJuIGRhdGUudG9Mb2NhbGVTdHJpbmcobG9jYWxlLCB7IGRheTogJ251bWVyaWMnLCBtb250aDogJ2xvbmcnLCB5ZWFyLCBob3VyOiAnbnVtZXJpYycsIG1pbnV0ZTogJzItZGlnaXQnIH0pO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZHJhd1NhaWQocGFyZW50OiBIVE1MRWxlbWVudCwgeyBtZXNzYWdlLCBsaW5lcyB9OiBTYWlkSGl0LCBvOiBTYWlkT3B0aW9ucyk6IHZvaWQge1xuICBjb25zdCBlbCA9IHBhcmVudC5jcmVhdGVEaXYoKTtcbiAgY29uc3QgZHJhdyA9IChvcGVuOiBib29sZWFuLCBsaW5lID0gMCkgPT4ge1xuICAgIGVsLmVtcHR5KCk7XG4gICAgaWYgKG9wZW4pIHJldHVybiBkcmF3TWVzc2FnZShlbCwgbWVzc2FnZSwgbywgKCkgPT4gdG9nZ2xlKGZhbHNlLCBsaW5lKSk7XG4gICAgbGluZXMuc2xpY2UoMCwgby5tYXgpLmZvckVhY2goKGhpdCwgaSkgPT4ge1xuICAgICAgY29uc3Qgcm93ID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAnc2VhcmNoLXZpZXctaGl0IGlzLXNhaWQnLCBhdHRyOiB7IHJvbGU6ICdidXR0b24nLCB0YWJpbmRleDogJzAnLCAnYXJpYS1leHBhbmRlZCc6ICdmYWxzZScgfSB9KTtcbiAgICAgIGRyYXdXaG8ocm93LCBtZXNzYWdlLndobyk7XG4gICAgICBkcmF3UGFydHMocm93LmNyZWF0ZVNwYW4oKSwgaGl0LnBhcnRzKTtcbiAgICAgIG9uUHJlc3Mocm93LCAoKSA9PiB0b2dnbGUodHJ1ZSwgaSkpO1xuICAgIH0pO1xuICAgIHJldHVybiB1bmRlZmluZWQ7XG4gIH07XG4gIC8qKiBUaGUga2V5Ym9hcmQgc3RheXMgd2hlcmUgaXQgd2FzOiBvbiB0aGUgbWVzc2FnZSwgb3IgYmFjayBvbiB0aGUgbGluZSBpdCBjYW1lIGZyb20uICovXG4gIGNvbnN0IHRvZ2dsZSA9IChvcGVuOiBib29sZWFuLCBsaW5lOiBudW1iZXIpID0+IHtcbiAgICBvLm9uVG9nZ2xlKG9wZW4pO1xuICAgIGRyYXcob3BlbiwgbGluZSk7XG4gICAgY29uc3Qgc2hvd24gPSBlbC5jaGlsZHJlbltvcGVuID8gMCA6IGxpbmVdIGFzIEhUTUxFbGVtZW50IHwgdW5kZWZpbmVkO1xuICAgIHNob3duPy5mb2N1cyh7IHByZXZlbnRTY3JvbGw6IHRydWUgfSk7XG4gICAgLy8gSXQgZml0cyBpbiB0aGUgcGFuZSwgc28gaXRzIGljb25zIGNvbWUgaW50byB2aWV3IHdpdGggaXQuXG4gICAgc2hvd24/LnNjcm9sbEludG9WaWV3KHsgYmxvY2s6ICduZWFyZXN0JyB9KTtcbiAgfTtcbiAgZHJhdyhvLm9wZW4pO1xufVxuXG5mdW5jdGlvbiBkcmF3TWVzc2FnZShwYXJlbnQ6IEhUTUxFbGVtZW50LCBtZXNzYWdlOiBNZXNzYWdlLCBvOiBTYWlkT3B0aW9ucywgZm9sZDogKCkgPT4gdm9pZCk6IHZvaWQge1xuICBjb25zdCBlbCA9IHBhcmVudC5jcmVhdGVEaXYoeyBjbHM6ICdzZWFyY2gtdmlldy1tZXNzYWdlJywgYXR0cjogeyByb2xlOiAnZ3JvdXAnLCB0YWJpbmRleDogJzAnIH0gfSk7XG4gIGNvbnN0IHRleHQgPSBlbC5jcmVhdGVEaXYoeyBjbHM6ICdzZWFyY2gtdmlldy1tZXNzYWdlLXRleHQnIH0pO1xuICBmb3IgKGNvbnN0IGJsb2NrIG9mIGJsb2NrcyhtZXNzYWdlLnRleHQpKSB7XG4gICAgY29uc3QgYm9keSA9IHRleHQuY3JlYXRlRWwoYmxvY2sua2luZCA9PT0gJ2NvZGUnID8gJ3ByZScgOiAncCcsIHsgY2xzOiBibG9jay5raW5kID09PSAnaGVhZGluZycgPyAnaXMtaGVhZGluZycgOiB1bmRlZmluZWQgfSk7XG4gICAgZm9yIChjb25zdCBzcGFuIG9mIGJsb2NrLnNwYW5zKSB7XG4gICAgICBjb25zdCBpbm5lciA9IHNwYW4ua2luZCA9PT0gJ3RleHQnID8gYm9keVxuICAgICAgICA6IHNwYW4ua2luZCA9PT0gJ2xpbmsnID8gYm9keS5jcmVhdGVFbCgnYScsIHsgY2xzOiAnZXh0ZXJuYWwtbGluaycsIGhyZWY6IHNwYW4uaHJlZiwgYXR0cjogeyB0YXJnZXQ6ICdfYmxhbmsnLCByZWw6ICdub29wZW5lcicgfSB9KVxuICAgICAgICAgIDogYm9keS5jcmVhdGVFbChzcGFuLmtpbmQpO1xuICAgICAgZHJhd1BhcnRzKGlubmVyLCBvLm1hcmsoc3Bhbi50ZXh0KSk7XG4gICAgfVxuICB9XG4gIGNvbnN0IGZvb3QgPSBlbC5jcmVhdGVEaXYoeyBjbHM6ICdzZWFyY2gtdmlldy1tZXNzYWdlLWZvb3QnIH0pO1xuICBkcmF3V2hvKGZvb3QsIG1lc3NhZ2Uud2hvKTtcbiAgZm9vdC5jcmVhdGVTcGFuKHsgY2xzOiAnc2VhcmNoLXZpZXctbWVzc2FnZS13aGVuJywgdGV4dDogd2hlbihtZXNzYWdlLmF0KSB9KTtcbiAgdWkuYnV0dG9uKGZvb3QsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiAnZmlsZS10ZXh0JywgbGFiZWw6ICdPcGVuIHNlc3Npb24gbm90ZScsIG9uQ2xpY2s6IChldnQpID0+IG8ub3Blbk5vdGUoS2V5bWFwLmlzTW9kRXZlbnQoZXZ0KSkgfSk7XG4gIGlmIChvLnJlc3VtZSkgdWkuYnV0dG9uKGZvb3QsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiAncGxheScsIGxhYmVsOiAnUmVzdW1lIHNlc3Npb24nLCBvbkNsaWNrOiBvLnJlc3VtZSB9KTtcblxuICBvblByZXNzKGVsLCAoZXZ0KSA9PiB7XG4gICAgLy8gQSBsaW5rLCBhbiBpY29uLCBvciB0aGUgZW5kIG9mIHNlbGVjdGluZyBzb21lIG9mIHRoZSB0ZXh0IGlzIG5vdCBhIGNsaWNrIG9uIHRoZSBtZXNzYWdlLlxuICAgIGlmICgoZXZ0LnRhcmdldCBhcyBIVE1MRWxlbWVudCkuY2xvc2VzdCgnYSwgYnV0dG9uLCAuY2xpY2thYmxlLWljb24nKSkgcmV0dXJuO1xuICAgIGlmIChldnQudHlwZSA9PT0gJ2NsaWNrJyAmJiAhZWwud2luLmdldFNlbGVjdGlvbigpPy5pc0NvbGxhcHNlZCkgcmV0dXJuO1xuICAgIGZvbGQoKTtcbiAgfSk7XG4gIC8vIEEgbG9uZyBtZXNzYWdlIHNjcm9sbHMgaW4gaXRzIG93biBib3g6IHN0YXJ0IGF0IHRoZSBmaXJzdCBtYXRjaC5cbiAgY29uc3QgZmlyc3QgPSB0ZXh0LnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCdtYXJrJyk7XG4gIGlmIChmaXJzdCAmJiB0ZXh0LnNjcm9sbEhlaWdodCA+IHRleHQuY2xpZW50SGVpZ2h0KSB7XG4gICAgY29uc3QgZG93biA9IGZpcnN0LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLnRvcCAtIHRleHQuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkudG9wO1xuICAgIGlmIChkb3duID4gdGV4dC5jbGllbnRIZWlnaHQgLyAyKSB0ZXh0LnNjcm9sbFRvcCA9IGRvd24gLSB0ZXh0LmNsaWVudEhlaWdodCAvIDM7XG4gIH1cbn1cbiIsICIvLyBUaGUgdGV4dCBvZiBhIG1lc3NhZ2UgYXMgYmxvY2tzIHRvIGRyYXcuIFB1cmUuIEl0IGlzIG5vdCBoYW5kZWQgdG8gSGVsZW5pdGUncyBub3RlIHJlbmRlcmVyOiB0aGF0IHJ1bnMgd2hhdCBhIG5vdGUgbWF5XG4vLyBob2xkIChxdWVyaWVzLCBlbWJlZHMsIGltYWdlcyBmcm9tIHRoZSB3ZWIpLCBhbmQgYW4gb2xkIG1lc3NhZ2UgbXVzdCBkbyBub3RoaW5nIHdoZW4gaXQgaXMgb3BlbmVkLlxuXG5leHBvcnQgaW50ZXJmYWNlIFNwYW4ge1xuICB0ZXh0OiBzdHJpbmc7XG4gIGtpbmQ6ICd0ZXh0JyB8ICdzdHJvbmcnIHwgJ2NvZGUnIHwgJ2xpbmsnO1xuICBocmVmPzogc3RyaW5nO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEJsb2NrIHtcbiAgLyoqIGBjb2RlYCBrZWVwcyBpdHMgc3BhY2VzIGFuZCBpcyBuZXZlciBmb3JtYXR0ZWQ6IGEgY29kZSBibG9jayBvciBhIHRhYmxlLiAqL1xuICBraW5kOiAndGV4dCcgfCAnaGVhZGluZycgfCAnY29kZSc7XG4gIHNwYW5zOiBTcGFuW107XG59XG5cbmNvbnN0IElOTElORSA9IC8oYCspKD8hYCkoW1xcc1xcU10qP1teYF0pXFwxKD8hYCl8XFwqXFwqKD89XFxTKShbXFxzXFxTXSo/XFxTKVxcKlxcKnxcXFsoW15cXF1cXG5dKylcXF1cXCgoaHR0cHM/OlxcL1xcL1teXFxzKV0rKVxcKS9nO1xuXG5mdW5jdGlvbiBzcGFucyh0ZXh0OiBzdHJpbmcpOiBTcGFuW10ge1xuICBjb25zdCBvdXQ6IFNwYW5bXSA9IFtdO1xuICBsZXQgYXQgPSAwO1xuICBmb3IgKGNvbnN0IG0gb2YgdGV4dC5tYXRjaEFsbChJTkxJTkUpKSB7XG4gICAgaWYgKG0uaW5kZXggPiBhdCkgb3V0LnB1c2goeyBraW5kOiAndGV4dCcsIHRleHQ6IHRleHQuc2xpY2UoYXQsIG0uaW5kZXgpIH0pO1xuICAgIGlmIChtWzFdKSBvdXQucHVzaCh7IGtpbmQ6ICdjb2RlJywgdGV4dDogbVsyXSB9KTtcbiAgICBlbHNlIGlmIChtWzNdKSBvdXQucHVzaCh7IGtpbmQ6ICdzdHJvbmcnLCB0ZXh0OiBtWzNdLnJlcGxhY2UoL2AvZywgJycpIH0pO1xuICAgIGVsc2Ugb3V0LnB1c2goeyBraW5kOiAnbGluaycsIHRleHQ6IG1bNF0ucmVwbGFjZSgvYC9nLCAnJyksIGhyZWY6IG1bNV0gfSk7XG4gICAgYXQgPSBtLmluZGV4ICsgbVswXS5sZW5ndGg7XG4gIH1cbiAgaWYgKGF0IDwgdGV4dC5sZW5ndGgpIG91dC5wdXNoKHsga2luZDogJ3RleHQnLCB0ZXh0OiB0ZXh0LnNsaWNlKGF0KSB9KTtcbiAgcmV0dXJuIG91dDtcbn1cblxuLyoqIFBhcmFncmFwaHMsIGhlYWRpbmdzLCBjb2RlIGJsb2NrcyBhbmQgdGFibGVzLCB3aXRoIGJvbGQsIGNvZGUgYW5kIGxpbmtzIGluIHRoZW0uIFRoZSByZXN0IHN0YXlzIGFzIGl0IHdhcyB0eXBlZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBibG9ja3ModGV4dDogc3RyaW5nKTogQmxvY2tbXSB7XG4gIGNvbnN0IG91dDogQmxvY2tbXSA9IFtdO1xuICBsZXQgbGluZXM6IHN0cmluZ1tdID0gW107XG4gIGxldCB0YWJsZSA9IGZhbHNlO1xuICBjb25zdCBmbHVzaCA9ICgpID0+IHtcbiAgICBjb25zdCBib2R5ID0gbGluZXMuam9pbignXFxuJyk7XG4gICAgaWYgKGJvZHkudHJpbSgpKSBvdXQucHVzaCh0YWJsZSA/IHsga2luZDogJ2NvZGUnLCBzcGFuczogW3sga2luZDogJ3RleHQnLCB0ZXh0OiBib2R5IH1dIH0gOiB7IGtpbmQ6ICd0ZXh0Jywgc3BhbnM6IHNwYW5zKGJvZHkpIH0pO1xuICAgIGxpbmVzID0gW107XG4gICAgdGFibGUgPSBmYWxzZTtcbiAgfTtcbiAgY29uc3QgYWxsID0gdGV4dC5zcGxpdCgvXFxyP1xcbi8pO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IGFsbC5sZW5ndGg7IGkrKykge1xuICAgIGNvbnN0IGxpbmUgPSBhbGxbaV07XG4gICAgY29uc3QgZmVuY2UgPSAvXlxccyooYHszLH18fnszLH0pLy5leGVjKGxpbmUpPy5bMV07XG4gICAgY29uc3QgaGVhZGluZyA9IC9eI3sxLDZ9XFxzKyguKykkLy5leGVjKGxpbmUpO1xuICAgIGNvbnN0IHJvdyA9IC9eXFxzKlxcfC4qXFx8XFxzKiQvLnRlc3QobGluZSk7XG4gICAgaWYgKGZlbmNlKSB7XG4gICAgICBmbHVzaCgpO1xuICAgICAgY29uc3QgY29kZTogc3RyaW5nW10gPSBbXTtcbiAgICAgIHdoaWxlICgrK2kgPCBhbGwubGVuZ3RoICYmICFhbGxbaV0udHJpbVN0YXJ0KCkuc3RhcnRzV2l0aChmZW5jZSkpIGNvZGUucHVzaChhbGxbaV0pO1xuICAgICAgaWYgKGNvZGUubGVuZ3RoKSBvdXQucHVzaCh7IGtpbmQ6ICdjb2RlJywgc3BhbnM6IFt7IGtpbmQ6ICd0ZXh0JywgdGV4dDogY29kZS5qb2luKCdcXG4nKSB9XSB9KTtcbiAgICB9IGVsc2UgaWYgKGhlYWRpbmcpIHtcbiAgICAgIGZsdXNoKCk7XG4gICAgICBvdXQucHVzaCh7IGtpbmQ6ICdoZWFkaW5nJywgc3BhbnM6IHNwYW5zKGhlYWRpbmdbMV0pIH0pO1xuICAgIH0gZWxzZSBpZiAoIWxpbmUudHJpbSgpKSBmbHVzaCgpO1xuICAgIGVsc2Uge1xuICAgICAgaWYgKHJvdyAhPT0gdGFibGUpIGZsdXNoKCk7XG4gICAgICB0YWJsZSA9IHJvdztcbiAgICAgIGxpbmVzLnB1c2gobGluZSk7XG4gICAgfVxuICB9XG4gIGZsdXNoKCk7XG4gIHJldHVybiBvdXQ7XG59XG4iLCAiLy8gT25lIHNlYXJjaCBvdmVyIHRoZSBub3Rlczogd2hpY2ggbm90ZXMsIGluIHdoYXQgb3JkZXIsIGFuZCBhIHJ1biB0aGF0IHN0b3BzIGFzIHNvb24gYXMgaXQgaXMgY2FuY2VsbGVkLiBQdXJlLlxuaW1wb3J0IHsgY29tcGlsZSwgdHlwZSBMaW5lSGl0LCB0eXBlIE1hdGNoZXIsIHR5cGUgUXVlcnkgfSBmcm9tICcuL3F1ZXJ5JztcbmltcG9ydCB0eXBlIHsgTWVzc2FnZSB9IGZyb20gJy4vdHJhbnNjcmlwdCc7XG5cbi8qKiBXaGVyZSBIZWxlbml0ZSBrZWVwcyBhZ2VudCBzZXNzaW9ucy4gKi9cbmV4cG9ydCBjb25zdCBTRVNTSU9OUyA9ICdDaGF0cy8nO1xuLyoqIEEgc2VhcmNoIHN0b3BzIGhlcmU6IHBhc3QgaXQsIGFub3RoZXIgd29yZCBoZWxwcyBtb3JlIHRoYW4gbW9yZSBub3Rlcy4gKi9cbmV4cG9ydCBjb25zdCBNQVhfTk9URVMgPSAyMDA7XG4vKiogSG93IG1hbnkgc2Vzc2lvbnMsIHRoZSBuZXdlc3QgZmlyc3QsIGhhdmUgdGhlaXIgY29udmVyc2F0aW9uIHJlYWQgYXMgd2VsbCBhcyB0aGVpciBub3RlLiAqL1xuZXhwb3J0IGNvbnN0IE1BWF9DT05WRVJTQVRJT05TID0gNTAwO1xuLyoqIE5vdGVzIHJlYWQgdG9nZXRoZXIuICovXG5jb25zdCBCQVRDSCA9IDE2O1xuLyoqIExvbmdlc3Qgc3RyZXRjaCBvZiB3b3JrIGJlZm9yZSB0aGUgd2luZG93IGdldHMgYSB0dXJuLCBpbiBtcy4gKi9cbmNvbnN0IFNMSUNFID0gMTI7XG5cbmV4cG9ydCBpbnRlcmZhY2UgTm90ZSB7XG4gIHBhdGg6IHN0cmluZztcbiAgc3RhdDogeyBtdGltZTogbnVtYmVyIH07XG59XG5cbi8qKiBBIG1lc3NhZ2Ugb2YgYSBzZXNzaW9uJ3MgY29udmVyc2F0aW9uLCBhbmQgaXRzIGxpbmVzIHRoYXQgbWF0Y2guICovXG5leHBvcnQgaW50ZXJmYWNlIFNhaWRIaXQge1xuICBtZXNzYWdlOiBNZXNzYWdlO1xuICBsaW5lczogTGluZUhpdFtdO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIE5vdGVIaXQ8TiBleHRlbmRzIE5vdGUgPSBOb3RlPiB7XG4gIG5vdGU6IE47XG4gIGxpbmVzOiBMaW5lSGl0W107XG4gIC8qKiBXaGF0IHdhcyBzYWlkIGluIHRoZSBzZXNzaW9uLCBmb3IgYSBzZXNzaW9uIG5vdGUuICovXG4gIHNhaWQ6IFNhaWRIaXRbXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBPdXRjb21lIHtcbiAgLyoqIEl0IHN0b3BwZWQgYXQgdGhlIGxpbWl0LCBzbyBtb3JlIG5vdGVzIG1heSBtYXRjaC4gKi9cbiAgbGltaXRlZDogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBSdW5PcHRpb25zPE4gZXh0ZW5kcyBOb3RlPiB7XG4gIG5vdGVzOiBOW107XG4gIHF1ZXJ5OiBRdWVyeTtcbiAgcmVhZDogKG5vdGU6IE4pID0+IFByb21pc2U8c3RyaW5nPjtcbiAgLyoqIFdoYXQgd2FzIHNhaWQgaW4gdGhlIHNlc3Npb24gYSBub3RlIGlzIGFib3V0OyBlbXB0eSBmb3IgYW55IG90aGVyIG5vdGUuICovXG4gIGNvbnZlcnNhdGlvbj86IChub3RlOiBOKSA9PiBQcm9taXNlPE1lc3NhZ2VbXT47XG4gIC8qKiBDYWxsZWQgd2l0aCBlYWNoIGdyb3VwIG9mIG1hdGNoaW5nIG5vdGVzLCBpbiBvcmRlci4gKi9cbiAgb25IaXRzOiAoaGl0czogTm90ZUhpdDxOPltdKSA9PiB2b2lkO1xuICBzaWduYWw6IEFib3J0U2lnbmFsO1xuICBsaW1pdD86IG51bWJlcjtcbn1cblxuZXhwb3J0IGNvbnN0IGlzU2Vzc2lvbiA9IChub3RlOiB7IHBhdGg6IHN0cmluZyB9KTogYm9vbGVhbiA9PiBub3RlLnBhdGguc3RhcnRzV2l0aChTRVNTSU9OUyk7XG5cbi8qKiBUaGUgbm90ZXMgdG8gc2VhcmNoLCB0aGUgbGFzdCBjaGFuZ2VkIGZpcnN0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBpY2tOb3RlczxOIGV4dGVuZHMgTm90ZT4obm90ZXM6IE5bXSwgc2Vzc2lvbnM6IGJvb2xlYW4pOiBOW10ge1xuICByZXR1cm4gbm90ZXMuZmlsdGVyKChuKSA9PiBzZXNzaW9ucyB8fCAhaXNTZXNzaW9uKG4pKS5zb3J0KChhLCBiKSA9PiBiLnN0YXQubXRpbWUgLSBhLnN0YXQubXRpbWUpO1xufVxuXG4vKiogSG93IG1hbnkgbGluZXMgbWF0Y2hlZC4gKi9cbmV4cG9ydCBjb25zdCBtYXRjaGVzID0gKGhpdDogTm90ZUhpdCk6IG51bWJlciA9PiBoaXQuc2FpZC5yZWR1Y2UoKG4sIHMpID0+IG4gKyBzLmxpbmVzLmxlbmd0aCwgaGl0LmxpbmVzLmxlbmd0aCk7XG5cbi8qKiBBIGxpbmUgd2l0aG91dCBpdHMgcXVvdGUgbWFya3MgYW5kIGV4dHJhIHNwYWNlczogYSBzZXNzaW9uIG5vdGUgcXVvdGVzIHlvdXIgZmlyc3QgcHJvbXB0LiAqL1xuY29uc3QgcGxhaW4gPSAobGluZTogc3RyaW5nKSA9PiBsaW5lLnJlcGxhY2UoL15bXFxzPl0rLywgJycpLnRyaW0oKS5yZXBsYWNlKC9cXHMrL2csICcgJyk7XG5cbi8qKiBTZWFyY2hlcyBhIG5vdGUgYW5kIGl0cyBjb252ZXJzYXRpb24gYXMgb25lIHRleHQ6IGEgd29yZCBtYXkgYmUgaW4gZWl0aGVyLiBOdWxsIHdoZW4gYSB3b3JkIGlzIGluIG5laXRoZXIuICovXG5leHBvcnQgZnVuY3Rpb24gZmluZChtYXRjaDogTWF0Y2hlciwgdGV4dDogc3RyaW5nLCBjb252ZXJzYXRpb246IE1lc3NhZ2VbXSk6IFBpY2s8Tm90ZUhpdCwgJ2xpbmVzJyB8ICdzYWlkJz4gfCBudWxsIHtcbiAgbGV0IG1pc3NpbmcgPSBtYXRjaC5taXNzaW5nKHRleHQpO1xuICBmb3IgKGNvbnN0IG0gb2YgY29udmVyc2F0aW9uKSB7XG4gICAgaWYgKCFtaXNzaW5nLmxlbmd0aCkgYnJlYWs7XG4gICAgbWlzc2luZyA9IG1hdGNoLm1pc3NpbmcobS50ZXh0LCBtaXNzaW5nKTtcbiAgfVxuICBpZiAobWlzc2luZy5sZW5ndGgpIHJldHVybiBudWxsO1xuICBjb25zdCBsaW5lcyA9IG1hdGNoLmxpbmVzKHRleHQpO1xuICBpZiAoIWNvbnZlcnNhdGlvbi5sZW5ndGgpIHJldHVybiBsaW5lcy5sZW5ndGggPyB7IGxpbmVzLCBzYWlkOiBbXSB9IDogbnVsbDtcbiAgLy8gVGhlIHNhbWUgd29yZHMgaW4gdGhlIG5vdGUgYW5kIHRoZSBjb252ZXJzYXRpb24gc2hvdyBvbmNlLCBhcyB0aGUgbm90ZSdzIGxpbmUuXG4gIGNvbnN0IGluTm90ZSA9IHRleHQuc3BsaXQoL1xccj9cXG4vKTtcbiAgY29uc3Qgc2hvd24gPSBuZXcgU2V0KGxpbmVzLm1hcCgobCkgPT4gcGxhaW4oaW5Ob3RlW2wubGluZV0pKSk7XG4gIGNvbnN0IHNhaWQ6IFNhaWRIaXRbXSA9IFtdO1xuICBmb3IgKGNvbnN0IG1lc3NhZ2Ugb2YgY29udmVyc2F0aW9uKSB7XG4gICAgY29uc3QgYWxsID0gbWVzc2FnZS50ZXh0LnNwbGl0KC9cXHI/XFxuLyk7XG4gICAgY29uc3Qgb3duID0gbWF0Y2gubGluZXMobWVzc2FnZS50ZXh0KS5maWx0ZXIoKGwpID0+ICFzaG93bi5oYXMocGxhaW4oYWxsW2wubGluZV0pKSk7XG4gICAgaWYgKG93bi5sZW5ndGgpIHNhaWQucHVzaCh7IG1lc3NhZ2UsIGxpbmVzOiBvd24gfSk7XG4gIH1cbiAgcmV0dXJuIHsgbGluZXMsIHNhaWQgfTtcbn1cblxuY29uc3QgYnJlYXRoZSA9ICgpID0+IG5ldyBQcm9taXNlPHZvaWQ+KChkb25lKSA9PiBzZXRUaW1lb3V0KGRvbmUsIDApKTtcblxuLyoqIFNlYXJjaGVzIHRoZSBub3RlcyBpbiBvcmRlci4gUmVzb2x2ZXMgbnVsbCB3aGVuIGl0IHdhcyBjYW5jZWxsZWQ7IG5vdGhpbmcgaXMgcmVwb3J0ZWQgYWZ0ZXIgdGhhdC4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBydW5TZWFyY2g8TiBleHRlbmRzIE5vdGU+KG86IFJ1bk9wdGlvbnM8Tj4pOiBQcm9taXNlPE91dGNvbWUgfCBudWxsPiB7XG4gIGNvbnN0IGxpbWl0ID0gby5saW1pdCA/PyBNQVhfTk9URVM7XG4gIGNvbnN0IG1hdGNoID0gY29tcGlsZShvLnF1ZXJ5KTtcbiAgbGV0IGZvdW5kID0gMDtcbiAgbGV0IHNpbmNlID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgby5ub3Rlcy5sZW5ndGg7IGkgKz0gQkFUQ0gpIHtcbiAgICBjb25zdCBiYXRjaCA9IG8ubm90ZXMuc2xpY2UoaSwgaSArIEJBVENIKTtcbiAgICAvLyBBIG5vdGUgZGVsZXRlZCBvciB1bnJlYWRhYmxlIHNpbmNlIHRoZSBsaXN0IHdhcyBtYWRlIGlzIHNraXBwZWQsIG5vdCBhbiBlcnJvci5cbiAgICBjb25zdCB0ZXh0cyA9IGF3YWl0IFByb21pc2UuYWxsKGJhdGNoLm1hcCgobikgPT4gUHJvbWlzZS5hbGwoW28ucmVhZChuKS5jYXRjaCgoKSA9PiAnJyksIG8uY29udmVyc2F0aW9uPy4obikuY2F0Y2goKCkgPT4gW10pID8/IFtdXSkpKTtcbiAgICBpZiAoby5zaWduYWwuYWJvcnRlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgaGl0czogTm90ZUhpdDxOPltdID0gW107XG4gICAgbGV0IGxpbWl0ZWQgPSBmYWxzZTtcbiAgICBmb3IgKGxldCBrID0gMDsgayA8IGJhdGNoLmxlbmd0aDsgaysrKSB7XG4gICAgICBpZiAocGVyZm9ybWFuY2Uubm93KCkgLSBzaW5jZSA+IFNMSUNFKSB7XG4gICAgICAgIGF3YWl0IGJyZWF0aGUoKTtcbiAgICAgICAgaWYgKG8uc2lnbmFsLmFib3J0ZWQpIHJldHVybiBudWxsO1xuICAgICAgICBzaW5jZSA9IHBlcmZvcm1hbmNlLm5vdygpO1xuICAgICAgfVxuICAgICAgY29uc3QgaGl0ID0gZmluZChtYXRjaCwgLi4udGV4dHNba10pO1xuICAgICAgaWYgKCFoaXQpIGNvbnRpbnVlO1xuICAgICAgaWYgKGZvdW5kID09PSBsaW1pdCkge1xuICAgICAgICBsaW1pdGVkID0gdHJ1ZTtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgICBmb3VuZCsrO1xuICAgICAgaGl0cy5wdXNoKHsgbm90ZTogYmF0Y2hba10sIC4uLmhpdCB9KTtcbiAgICB9XG4gICAgaWYgKGhpdHMubGVuZ3RoKSBvLm9uSGl0cyhoaXRzKTtcbiAgICBpZiAobGltaXRlZCkgcmV0dXJuIHsgbGltaXRlZCB9O1xuICB9XG4gIHJldHVybiB7IGxpbWl0ZWQ6IGZhbHNlIH07XG59XG5cbmNvbnN0IGNvdW50ID0gKG46IG51bWJlciwgb25lOiBzdHJpbmcsIG1hbnk6IHN0cmluZykgPT4gYCR7bi50b0xvY2FsZVN0cmluZygnZW4tVVMnKX0gJHtuID09PSAxID8gb25lIDogbWFueX1gO1xuXG4vKiogU2FpZCB3aGVuIG9sZGVyIGNvbnZlcnNhdGlvbnMgd2VyZSBsZWZ0IG91dC4gKi9cbmV4cG9ydCBjb25zdCBPTERFUiA9IGBDb252ZXJzYXRpb25zIG9sZGVyIHRoYW4gdGhlIG5ld2VzdCAke01BWF9DT05WRVJTQVRJT05TfSB3ZXJlIG5vdCBzZWFyY2hlZC5gO1xuXG4vKiogVGhlIGxpbmUgb3ZlciB0aGUgcmVzdWx0cy4gYG9sZGVyYDogdGhlcmUgYXJlIG1vcmUgc2Vzc2lvbnMgdGhhbiBoYXZlIHRoZWlyIGNvbnZlcnNhdGlvbiByZWFkLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHN1bW1hcnkoaGl0czogTm90ZUhpdFtdLCBsaW1pdGVkOiBib29sZWFuLCBvbGRlciA9IGZhbHNlKTogc3RyaW5nIHtcbiAgY29uc3QgdG90YWwgPSBjb3VudChoaXRzLnJlZHVjZSgobiwgaCkgPT4gbiArIG1hdGNoZXMoaCksIDApLCAnbWF0Y2gnLCAnbWF0Y2hlcycpO1xuICBpZiAobGltaXRlZCkgcmV0dXJuIGAke3RvdGFsfS4gU3RvcHBlZCBhdCAke2NvdW50KGhpdHMubGVuZ3RoLCAnbm90ZScsICdub3RlcycpfTogYWRkIGEgd29yZCB0byBuYXJyb3cgaXQuYDtcbiAgcmV0dXJuIGAke3RvdGFsfSBpbiAke2NvdW50KGhpdHMubGVuZ3RoLCAnbm90ZScsICdub3RlcycpfSR7b2xkZXIgPyBgLiAke09MREVSfWAgOiAnJ31gO1xufVxuXG4vKiogV2hhdCB0byBzYXkgd2hlbiBub3RoaW5nIG1hdGNoZWQuIGBza2lwcGVkYDogdGhlcmUgYXJlIGFnZW50IHNlc3Npb25zIGFuZCB0aGV5IHdlcmUgbGVmdCBvdXQuICovXG5leHBvcnQgZnVuY3Rpb24gbm90aGluZ0ZvdW5kKHF1ZXJ5OiBRdWVyeSwgc2tpcHBlZDogYm9vbGVhbiwgb2xkZXIgPSBmYWxzZSk6IHN0cmluZyB7XG4gIGNvbnN0IHdvcmRzID0gcXVlcnkudGVybXMubWFwKCh0KSA9PiBgXHUyMDFDJHt0fVx1MjAxRGApLmpvaW4oJyBhbmQgJyk7XG4gIHJldHVybiBgTm8gbm90ZSBjb250YWlucyAke3dvcmRzfS4ke3NraXBwZWQgPyAnIEFnZW50IHNlc3Npb25zIHdlcmUgbm90IHNlYXJjaGVkLicgOiAnJ30ke29sZGVyID8gYCAke09MREVSfWAgOiAnJ31gO1xufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBRUEsSUFBQUEsbUJBQXVEO0FBQ3ZELElBQUFDLG1CQUFtQjs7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LE1BQU0sQ0FBQyxFQUFHLFFBQU87QUFDekgsUUFBSSxPQUFPLEtBQUssU0FBUyxHQUFHLGtCQUFrQixXQUFZLFFBQU87QUFDakUsV0FBTyxNQUFNO0FBQ1gsY0FBUSxRQUFRLEtBQUssU0FBUyxHQUFHLGdCQUFnQixJQUFJLEVBQUUsVUFBVSxLQUFLLEtBQUssQ0FBQyxDQUFDLEVBQUUsTUFBTSxDQUFDLE1BQWU7QUFDbkcsNEJBQUcsT0FBTyxpQ0FBaUMsYUFBYSxRQUFRLEVBQUUsVUFBVSxPQUFPLENBQUMsQ0FBQyxJQUFJLEVBQUUsTUFBTSxRQUFRLENBQUM7QUFBQSxNQUM1RyxDQUFDO0FBQUEsSUFDSDtBQUFBLEVBQ0Y7QUFBQSxFQUVBLE1BQU0sWUFBWSxJQUE0QjtBQUM1QyxTQUFLLFdBQVc7QUFDaEIsZUFBVyxRQUFRLEtBQUssSUFBSSxVQUFVLGdCQUFnQixTQUFTLEVBQUcsS0FBSSxLQUFLLGdCQUFnQixXQUFZLE1BQUssS0FBSyxRQUFRO0FBQ3pILFVBQU0sS0FBSyxTQUFTLEVBQUUsVUFBVSxHQUFHLENBQUM7QUFBQSxFQUN0QztBQUNGOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAiYm9keSJdCn0K
