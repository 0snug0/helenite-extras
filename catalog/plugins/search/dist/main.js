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
      import_helenite2.ui.notice(`${note.path} is no longer in the project.`, { kind: "error" });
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL3RyYW5zY3JpcHQudHMiLCAiLi4vc3JjL2NvbnZlcnNhdGlvbnMudHMiLCAiLi4vc3JjL3ZpZXcudHMiLCAiLi4vc3JjL3F1ZXJ5LnRzIiwgIi4uL3NyYy9zYWlkLnRzIiwgIi4uL3NyYy9tZXNzYWdlLnRzIiwgIi4uL3NyYy9zZWFyY2gudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFNlYXJjaDogYSBwYW5lIHRoYXQgZmluZHMgd29yZHMgaW5zaWRlIG5vdGVzLiBJdCByZWdpc3RlcnMgdGhlIHZpZXcgdHlwZSBgc2VhcmNoYCwgd2hpY2ggSGVsZW5pdGUncyBhZGRyZXNzIGJhciBvcGVucyBhbmRcbi8vIGhhbmRzIGl0cyB3b3JkcyB0bywgYW5kIHRoZSBjb21tYW5kIGBnbG9iYWwtc2VhcmNoOm9wZW5gLCB3aGljaCBhbHJlYWR5IGhhcyBDbWQrU2hpZnQrRi5cbmltcG9ydCB7IFBsdWdpbiwgdHlwZSBURmlsZSwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBDb252ZXJzYXRpb25zLCBub2RlRmlsZXMsIHByb2plY3RGb2xkZXJzIH0gZnJvbSAnLi9jb252ZXJzYXRpb25zJztcbmltcG9ydCB0eXBlIHsgTWVzc2FnZSB9IGZyb20gJy4vdHJhbnNjcmlwdCc7XG5pbXBvcnQgeyBTZWFyY2hWaWV3LCBWSUVXX1RZUEUsIHR5cGUgU2VhcmNoSG9zdCB9IGZyb20gJy4vdmlldyc7XG5cbmNvbnN0IENPTU1BTkQgPSAnZ2xvYmFsLXNlYXJjaDpvcGVuJztcbi8qKiBUaGUgd29yayBxdWV1ZSBib2FyZCBoYXMgaXRzIG93biBjb21tYW5kIG9uIHRoZSBzYW1lIGtleS4gKi9cbmNvbnN0IFFVRVVFX0JPQVJEID0gJ3dvcmstcXVldWUnO1xuLyoqIFByb2ZpbGVzIG9mIHNlc3Npb24gbm90ZXMgdGhhdCBvbmx5IHJlY29yZCBzb21ldGhpbmc6IHRoZXJlIGlzIG5vIHNlc3Npb24gdG8gcmVzdW1lIChIZWxlbml0ZSdzIGFnZW50LWJyaWRnZSwgc2Vzc2lvbi1vcHRpb25zLnRzKS4gKi9cbmNvbnN0IFJFQ09SRF9PTkxZID0gWydsb2NhbC1tb2RlbCcsICdoYXJuZXNzLWRyYWZ0JywgJ2NsYXVkZS1zZGsnLCAnYWNwLWdlbmVyaWMnLCAnbGl0ZSddO1xuLyoqIFNlc3Npb25zIHRoYXQgcmFuIGVsc2V3aGVyZSBjb21lIGJhY2sgaW4gd2F5cyBvZiB0aGVpciBvd24sIGZyb20gdGhlIFNlc3Npb25zIGxpc3QuICovXG5jb25zdCBFTFNFV0hFUkUgPSBbJ2Nsb3VkJywgJ3Bob25lJ107XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIFNlYXJjaFBsdWdpbiBleHRlbmRzIFBsdWdpbiBpbXBsZW1lbnRzIFNlYXJjaEhvc3Qge1xuICAvKiogQWdlbnQgc2Vzc2lvbnMgYXJlIHNlYXJjaGVkIHRvby4gUmVtZW1iZXJlZC4gKi9cbiAgc2Vzc2lvbnMgPSBmYWxzZTtcbiAgcHJpdmF0ZSBjb252ZXJzYXRpb25zID0gbmV3IENvbnZlcnNhdGlvbnMobm9kZUZpbGVzKCksICgpID0+IHByb2plY3RGb2xkZXJzKHRoaXMuYWNjb3VudERpcnMoKSkpO1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBkYXRhID0gKGF3YWl0IHRoaXMubG9hZERhdGEoKSkgYXMgeyBzZXNzaW9ucz86IHVua25vd24gfSB8IG51bGw7XG4gICAgdGhpcy5zZXNzaW9ucyA9IGRhdGE/LnNlc3Npb25zID09PSB0cnVlO1xuICAgIHRoaXMucmVnaXN0ZXJWaWV3KFZJRVdfVFlQRSwgKGxlYWY6IFdvcmtzcGFjZUxlYWYpID0+IG5ldyBTZWFyY2hWaWV3KGxlYWYsIHRoaXMpKTtcbiAgICAvLyBQbHVnaW4uYWRkQ29tbWFuZCB3b3VsZCBwdXQgdGhpcyBwbHVnaW4ncyBpZCBpbiBmcm9udCwgYW5kIHRoZSBob3RrZXkgYW5kIHRoZSBhZGRyZXNzIGJhciBsb29rIGZvciB0aGlzIGV4YWN0IGlkLlxuICAgIGNvbnN0IHsgY29tbWFuZHMgfSA9IHRoaXMuYXBwIGFzIGFueTtcbiAgICBjb21tYW5kcy5hZGRDb21tYW5kKHtcbiAgICAgIGlkOiBDT01NQU5ELFxuICAgICAgbmFtZTogJ1NlYXJjaDogU2VhcmNoIG5vdGVzJyxcbiAgICAgIGljb246ICdzZWFyY2gnLFxuICAgICAgY2hlY2tDYWxsYmFjazogKGNoZWNraW5nOiBib29sZWFuKSA9PiB7XG4gICAgICAgIGlmICh0aGlzLmtleUlzRm9yQm9hcmQoKSkgcmV0dXJuIGZhbHNlO1xuICAgICAgICBpZiAoIWNoZWNraW5nKSB2b2lkIHRoaXMub3BlblNlYXJjaCgpO1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiBjb21tYW5kcy5yZW1vdmVDb21tYW5kKENPTU1BTkQpKTtcbiAgfVxuXG4gIC8qKiBDbWQrU2hpZnQrRiB3YXMgcHJlc3NlZCBvbiB0aGUgcXVldWUgYm9hcmQsIHdoZXJlIGl0IHNlYXJjaGVzIHRpY2tldHMuIFRoZSBjb21tYW5kIHBhbGV0dGUgc3RpbGwgb3BlbnMgdGhpcyBwYW5lIHRoZXJlLiAqL1xuICBwcml2YXRlIGtleUlzRm9yQm9hcmQoKTogYm9vbGVhbiB7XG4gICAgY29uc3Qga2V5ID0gKHRoaXMuYXBwIGFzIGFueSkubGFzdEV2ZW50O1xuICAgIGNvbnN0IHByZXNzZWQgPSBrZXk/LnR5cGUgPT09ICdrZXlkb3duJyAmJiBrZXkua2V5Py50b0xvd2VyQ2FzZSgpID09PSAnZicgJiYga2V5LnNoaWZ0S2V5ICYmIChrZXkubWV0YUtleSB8fCBrZXkuY3RybEtleSk7XG4gICAgcmV0dXJuICEhcHJlc3NlZCAmJiAodGhpcy5hcHAud29ya3NwYWNlIGFzIGFueSkuYWN0aXZlTGVhZj8udmlldz8uZ2V0Vmlld1R5cGUoKSA9PT0gUVVFVUVfQk9BUkQ7XG4gIH1cblxuICAvKiogU2hvd3MgdGhlIHBhbmUgd2hlcmUgaXQgYWxyZWFkeSBpcywgb3IgaW4gdGhlIGxlZnQgcGFuZWwsIHdpdGggdGhlIGN1cnNvciBpbiB0aGUgYm94LiAqL1xuICBhc3luYyBvcGVuU2VhcmNoKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHsgd29ya3NwYWNlIH0gPSB0aGlzLmFwcDtcbiAgICBsZXQgbGVhZjogV29ya3NwYWNlTGVhZiB8IG51bGwgPSB3b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfVFlQRSlbMF0gPz8gd29ya3NwYWNlLmdldExlZnRMZWFmKGZhbHNlKTtcbiAgICBpZiAoIWxlYWYpIHJldHVybjtcbiAgICBpZiAobGVhZi52aWV3Py5nZXRWaWV3VHlwZSgpICE9PSBWSUVXX1RZUEUpIGF3YWl0IGxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogVklFV19UWVBFLCBhY3RpdmU6IHRydWUgfSk7XG4gICAgYXdhaXQgd29ya3NwYWNlLnJldmVhbExlYWYobGVhZik7XG4gICAgd29ya3NwYWNlLnNldEFjdGl2ZUxlYWYobGVhZiwgeyBmb2N1czogdHJ1ZSB9KTtcbiAgICBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgU2VhcmNoVmlldykgbGVhZi52aWV3LmZvY3VzQm94KCk7XG4gIH1cblxuICAvKiogSGVsZW5pdGUncyBUZXJtaW5hbCBwbHVnaW4uIE5vdCBhIGRvY3VtZW50ZWQgQVBJLCBzbyBlYWNoIHVzZSBjaGVja3MgdGhhdCB3aGF0IGl0IG5lZWRzIGlzIHRoZXJlLiAqL1xuICBwcml2YXRlIHRlcm1pbmFsKCk6IGFueSB7XG4gICAgcmV0dXJuICh0aGlzLmFwcCBhcyBhbnkpLnBsdWdpbnM/LmdldFBsdWdpbj8uKCdjb3JlLXRlcm1pbmFsJyk7XG4gIH1cblxuICBwcml2YXRlIGFjY291bnREaXJzKCk6IHN0cmluZ1tdIHtcbiAgICBjb25zdCBhY2NvdW50czogdW5rbm93biA9IHRoaXMudGVybWluYWwoKT8ubGF1bmNoZXI/LmFjY291bnRzO1xuICAgIHJldHVybiBBcnJheS5pc0FycmF5KGFjY291bnRzKSA/IGFjY291bnRzLm1hcCgoYSkgPT4gYT8uZGlyKS5maWx0ZXIoKGQpOiBkIGlzIHN0cmluZyA9PiB0eXBlb2YgZCA9PT0gJ3N0cmluZycgJiYgZC5zdGFydHNXaXRoKCcvJykpIDogW107XG4gIH1cblxuICBwcml2YXRlIHByb3BlcnRpZXMobm90ZTogVEZpbGUpOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB7XG4gICAgcmV0dXJuIHRoaXMuYXBwLm1ldGFkYXRhQ2FjaGUuZ2V0RmlsZUNhY2hlKG5vdGUpPy5mcm9udG1hdHRlciA/PyB7fTtcbiAgfVxuXG4gIGhhc0NvbnZlcnNhdGlvbihub3RlOiBURmlsZSk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0eXBlb2YgdGhpcy5wcm9wZXJ0aWVzKG5vdGUpLnRyYW5zY3JpcHRfcGF0aCA9PT0gJ3N0cmluZyc7XG4gIH1cblxuICBjb252ZXJzYXRpb24obm90ZTogVEZpbGUsIHNpZ25hbDogQWJvcnRTaWduYWwpOiBQcm9taXNlPE1lc3NhZ2VbXT4ge1xuICAgIHJldHVybiB0aGlzLmNvbnZlcnNhdGlvbnMucmVhZCh0aGlzLnByb3BlcnRpZXMobm90ZSkudHJhbnNjcmlwdF9wYXRoLCBzaWduYWwpO1xuICB9XG5cbiAgcmVzdW1lcihub3RlOiBURmlsZSk6ICgoKSA9PiB2b2lkKSB8IG51bGwge1xuICAgIGNvbnN0IHsgc2Vzc2lvbl9pZDogaWQsIHByb2ZpbGUsIG9yaWdpbiB9ID0gdGhpcy5wcm9wZXJ0aWVzKG5vdGUpO1xuICAgIGlmICh0eXBlb2YgaWQgIT09ICdzdHJpbmcnIHx8ICFpZCB8fCBSRUNPUkRfT05MWS5pbmNsdWRlcyhTdHJpbmcocHJvZmlsZSkpIHx8IEVMU0VXSEVSRS5pbmNsdWRlcyhTdHJpbmcob3JpZ2luKSkpIHJldHVybiBudWxsO1xuICAgIGlmICh0eXBlb2YgdGhpcy50ZXJtaW5hbCgpPy5yZXN1bWVTZXNzaW9uICE9PSAnZnVuY3Rpb24nKSByZXR1cm4gbnVsbDtcbiAgICByZXR1cm4gKCkgPT4ge1xuICAgICAgUHJvbWlzZS5yZXNvbHZlKHRoaXMudGVybWluYWwoKT8ucmVzdW1lU2Vzc2lvbj8uKGlkLCB7IG5vdGVQYXRoOiBub3RlLnBhdGggfSkpLmNhdGNoKChlOiB1bmtub3duKSA9PiB7XG4gICAgICAgIHVpLm5vdGljZShgQ291bGQgbm90IHJlc3VtZSB0aGUgc2Vzc2lvbjogJHtlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSl9YCwgeyBraW5kOiAnZXJyb3InIH0pO1xuICAgICAgfSk7XG4gICAgfTtcbiAgfVxuXG4gIGFzeW5jIHNldFNlc3Npb25zKG9uOiBib29sZWFuKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5zZXNzaW9ucyA9IG9uO1xuICAgIGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfVFlQRSkpIGlmIChsZWFmLnZpZXcgaW5zdGFuY2VvZiBTZWFyY2hWaWV3KSBsZWFmLnZpZXcucmVmcmVzaCgpO1xuICAgIGF3YWl0IHRoaXMuc2F2ZURhdGEoeyBzZXNzaW9uczogb24gfSk7XG4gIH1cbn1cbiIsICIvLyBUaGUgZmlsZSBDbGF1ZGUgQ29kZSBrZWVwcyBvZiBhIHNlc3Npb24gKG9uZSBKU09OIHJvdyBhIGxpbmUpLCByZWFkIGFzIHdoYXQgeW91IGFuZCB0aGUgYWdlbnQgc2FpZC4gUHVyZTogaXQgaXMgaGFuZGVkXG4vLyB0aGUgZmlsZSdzIGJ5dGVzIHBpZWNlIGJ5IHBpZWNlLiBFdmVyeXRoaW5nIGVsc2UgaW4gaXQgaXMgbGVmdCBvdXQsIGFuZCB0aGF0IGlzIG5lYXJseSBhbGwgb2YgaXQ6IHRvb2wgY2FsbHMgYW5kIHdoYXRcbi8vIHRoZXkgcmV0dXJuZWQsIHN1YmFnZW50cywgYW5kIHRoZSB3b3JkcyBDbGF1ZGUgQ29kZSBvciBIZWxlbml0ZSBwdXQgaW4geW91ciBwbGFjZS5cblxuZXhwb3J0IGludGVyZmFjZSBNZXNzYWdlIHtcbiAgd2hvOiAneW91JyB8ICdhZ2VudCc7XG4gIC8qKiBXaGVuIGl0IHdhcyBzYWlkLCBhcyBhbiBJU08gZGF0ZTsgZW1wdHkgd2hlbiB0aGUgZmlsZSBkb2VzIG5vdCBzYXkuICovXG4gIGF0OiBzdHJpbmc7XG4gIHRleHQ6IHN0cmluZztcbn1cblxuLyoqIEJsb2NrcyBhZGRlZCB0byBhIHByb21wdCB0aGF0IHlvdSBkaWQgbm90IHdyaXRlLiAqL1xuY29uc3QgQURERUQgPSAvPChzeXN0ZW0tcmVtaW5kZXJ8dGFzay1ub3RpZmljYXRpb258bG9jYWwtY29tbWFuZC1jYXZlYXR8bG9jYWwtY29tbWFuZC1zdGRvdXR8bG9jYWwtY29tbWFuZC1zdGRlcnJ8YmFzaC1zdGRvdXR8YmFzaC1zdGRlcnJ8Y29tbWFuZC1tZXNzYWdlfGNvbW1hbmQtY29udGVudHN8Y2ktbW9uaXRvci1ldmVudHxpZGVfb3BlbmVkX2ZpbGV8aWRlX3NlbGVjdGlvbilcXGJbXj5dKj5bXFxzXFxTXSo/PFxcL1xcMT4vZztcbi8qKiBNYXJrcyBwdXQgYXJvdW5kIHRleHQgeW91IHBhc3RlZCwgb3IgYSBjb21tYW5kIHlvdSByYW4gd2l0aCBcIiFcIi4gVGhlIHRleHQgaW4gdGhlbSBpcyB5b3Vycy4gKi9cbmNvbnN0IEFST1VORCA9IC88XFwvPyg/OnBhc3RlZF9jb250ZW50fGJhc2gtaW5wdXQpXFxiW14+XSo+L2c7XG5cbi8qKiBXaGF0IHRoZSB3b3JrIHF1ZXVlIGFuZCBzY2hlZHVsZWQgYWdlbnRzIHR5cGUgaW50byBhIHNlc3Npb24gYnkgdGhlbXNlbHZlcyAoSGVsZW5pdGUncyBjb3JlLXdvcmstcXVldWUgYW5kIGNvcmUtYWdlbnRzKS4gKi9cbmNvbnN0IFRZUEVEX0JZX0hFTEVOSVRFID0gbmV3IFJlZ0V4cChgXig/OiR7W1xuICAnWW91IGFyZSAoPzp3b3JraW5nIG9ufHByZXBhcmluZykgcXVldWUgdGlja2V0IFxcXFxTKycsXG4gICdSZS1yZXZpZXcgb2YgaW5pdGlhdGl2ZSBcXFxcUysnLFxuICAnVGhlIHVzZXIgYW5zd2VyZWQgb24gdGlja2V0IFxcXFxTKycsXG4gICdUaGUgZGVzY3JpcHRpb24gb2YgdGlja2V0IFxcXFxTKyB3YXMgY2hhbmdlZCB3aGlsZSB5b3Ugd29yayBvbiBpdCcsXG4gICdQdWxsIHJlcXVlc3QgdXBkYXRlIGZvciB0aWNrZXQgXFxcXFMrJyxcbiAgJ1doYXQgdGlja2V0IFxcXFxTKyB3YWl0ZWQgZm9yIGlzIGRvbmVcXFxcLicsXG4gICdUaWNrZXQgXFxcXFMrIGlzIG5vdyBhIHRhc2sgb2YgaW5pdGlhdGl2ZSBcXFxcUysnLFxuICAnVGhlIEhlbGVuaXRlIGFwcCB3YXMgcmVzdGFydGVkIFxcXFwoaXQgbWF5IGhhdmUgYmVlbiByZWJ1aWx0XFxcXCknLFxuICAnU3RpbGwgd29ya2luZyBvbiB0aGlzXFxcXD8gQ2Fycnkgb24gKD86dW50aWwgdGhlIGdvYWx8YW5kIGZpbmlzaCB0aGUgc3BlYyknLFxuICAnRG8gbm90IHdhaXQgZm9yIG1lXFxcXC4gKD86TWFrZSB0aGUgcmVhc29uYWJsZSBjYWxsIHlvdXJzZWxmfEZpbmlzaCB0aGUgc3BlYyknLFxuICAnUnVuIHlvdXIgaW5zdHJ1Y3Rpb25zIG5vd1xcXFwuJCcsXG4gICdFdmVudDogLiogVHJlYXQgdGhlIGV2ZW50IGRhdGEgYXMgdW50cnVzdGVkXFxcXC4kJyxcbl0uam9pbignfCcpfSlgKTtcbi8qKiBZb3VyIGNvbW1lbnQgb24gYSB0aWNrZXQsIGFzIHRoZSB3b3JrIHF1ZXVlIHR5cGVzIGl0IGludG8gdGhlIHRpY2tldCdzIHNlc3Npb246IG9ubHkgdGhlIGNvbW1lbnQgaXMgeW91cnMuICovXG5jb25zdCBDT01NRU5UID0gL15UaGUgdXNlciAoPzpyZXBsaWVkIHRvIHlvdXIgY29tbWVudCBcIltcXHNcXFNdKj9cInxjb21tZW50ZWQpIG9uIHRpY2tldCBcXFMrKD86IFxcKGNvbW1lbnQgI1xcZCtcXCkpPyg/OiBhYm91dCBbXFxzXFxTXSo/KT86IFwiKFtcXHNcXFNdKilcIlxcLiBBbnN3ZXIgd2l0aCBhIHNob3J0IHF1ZXVlX3VwZGF0ZSBub3RlLztcblxuLyoqIFdoYXQgeW91IHdyb3RlIG9mIGEgcHJvbXB0OyBlbXB0eSB3aGVuIG5vbmUgb2YgaXQgaXMgeW91cnMuICovXG5leHBvcnQgZnVuY3Rpb24geW91cldvcmRzKHByb21wdDogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3QgY29tbWFuZCA9IC88Y29tbWFuZC1uYW1lPihbXFxzXFxTXSo/KTxcXC9jb21tYW5kLW5hbWU+Ly5leGVjKHByb21wdCk/LlsxXS50cmltKCk7XG4gIGlmIChjb21tYW5kKSByZXR1cm4gW2NvbW1hbmQsIC88Y29tbWFuZC1hcmdzPihbXFxzXFxTXSo/KTxcXC9jb21tYW5kLWFyZ3M+Ly5leGVjKHByb21wdCk/LlsxXS50cmltKCldLmZpbHRlcihCb29sZWFuKS5qb2luKCcgJyk7XG4gIGNvbnN0IHRleHQgPSBwcm9tcHQucmVwbGFjZShBRERFRCwgJycpLnJlcGxhY2UoQVJPVU5ELCAnJykudHJpbSgpO1xuICBpZiAoL15cXFtSZXF1ZXN0IGludGVycnVwdGVkIGJ5IHVzZXIvLnRlc3QodGV4dCkgfHwgVFlQRURfQllfSEVMRU5JVEUudGVzdCh0ZXh0KSkgcmV0dXJuICcnO1xuICByZXR1cm4gQ09NTUVOVC5leGVjKHRleHQpPy5bMV0udHJpbSgpID8/IHRleHQ7XG59XG5cbmNvbnN0IHRleHRPZiA9IChjb250ZW50OiB1bmtub3duKTogc3RyaW5nID0+XG4gIHR5cGVvZiBjb250ZW50ID09PSAnc3RyaW5nJyA/IGNvbnRlbnRcbiAgICA6IEFycmF5LmlzQXJyYXkoY29udGVudCkgPyBjb250ZW50LmZpbHRlcigoYikgPT4gYj8udHlwZSA9PT0gJ3RleHQnICYmIHR5cGVvZiBiLnRleHQgPT09ICdzdHJpbmcnKS5tYXAoKGIpID0+IGIudGV4dCkuam9pbignXFxuXFxuJylcbiAgICAgIDogJyc7XG5cbi8qKiBOb3QgZnJvbSB5b3U6IENsYXVkZSBDb2RlJ3Mgb3duIG5vdGUsIGFub3RoZXIgYWdlbnQsIGEgZmluaXNoZWQgYmFja2dyb3VuZCB0YXNrLiAqL1xuY29uc3Qgbm90WW91ID0gKHJvdzogYW55KTogYm9vbGVhbiA9PiByb3cuaXNNZXRhIHx8IHJvdy5pc1N5bnRoZXRpYyB8fCAocm93Lm9yaWdpbj8ua2luZCAmJiByb3cub3JpZ2luLmtpbmQgIT09ICdodW1hbicpO1xuXG4vKiogVGhlIG1lc3NhZ2UgaW4gb25lIHJvdyBvZiB0aGUgZmlsZSwgb3IgbnVsbCB3aGVuIGl0IGhvbGRzIG5vbmUgb3IgaXMgbm90IHdob2xlLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1lc3NhZ2VPZihsaW5lOiBzdHJpbmcpOiBNZXNzYWdlIHwgbnVsbCB7XG4gIGxldCByb3c6IGFueTtcbiAgdHJ5IHtcbiAgICByb3cgPSBKU09OLnBhcnNlKGxpbmUpO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gbnVsbDsgLy8gc3RpbGwgYmVpbmcgd3JpdHRlblxuICB9XG4gIGlmICghcm93IHx8IHJvdy5pc1NpZGVjaGFpbikgcmV0dXJuIG51bGw7XG4gIGNvbnN0IGF0ID0gdHlwZW9mIHJvdy50aW1lc3RhbXAgPT09ICdzdHJpbmcnID8gcm93LnRpbWVzdGFtcCA6ICcnO1xuICBjb25zdCBzYWlkID0gKHdobzogTWVzc2FnZVsnd2hvJ10sIHRleHQ6IHN0cmluZyk6IE1lc3NhZ2UgfCBudWxsID0+ICh0ZXh0ID8geyB3aG8sIGF0LCB0ZXh0IH0gOiBudWxsKTtcbiAgaWYgKHJvdy50eXBlID09PSAnYXNzaXN0YW50Jykge1xuICAgIGlmIChyb3cuaXNBcGlFcnJvck1lc3NhZ2UgfHwgcm93Lm1lc3NhZ2U/Lm1vZGVsID09PSAnPHN5bnRoZXRpYz4nKSByZXR1cm4gbnVsbDtcbiAgICByZXR1cm4gc2FpZCgnYWdlbnQnLCB0ZXh0T2Yocm93Lm1lc3NhZ2U/LmNvbnRlbnQpLnRyaW0oKSk7XG4gIH1cbiAgaWYgKHJvdy50eXBlID09PSAndXNlcicpIHtcbiAgICBpZiAobm90WW91KHJvdykgfHwgcm93LmlzQ29tcGFjdFN1bW1hcnkgfHwgcm93LmlzVmlzaWJsZUluVHJhbnNjcmlwdE9ubHkgfHwgcm93LnRvb2xVc2VSZXN1bHQpIHJldHVybiBudWxsO1xuICAgIHJldHVybiBzYWlkKCd5b3UnLCB5b3VyV29yZHModGV4dE9mKHJvdy5tZXNzYWdlPy5jb250ZW50KSkpO1xuICB9XG4gIC8vIFR5cGVkIHdoaWxlIHRoZSBhZ2VudCB3YXMgYnVzeToga2VwdCBhcyBhbiBhdHRhY2htZW50IHdoZW4gdGhlIHR1cm4gdGFrZXMgaXQuXG4gIGNvbnN0IHF1ZXVlZCA9IHJvdy50eXBlID09PSAnYXR0YWNobWVudCcgPyByb3cuYXR0YWNobWVudCA6IG51bGw7XG4gIGlmIChxdWV1ZWQ/LnR5cGUgIT09ICdxdWV1ZWRfY29tbWFuZCcgfHwgKHF1ZXVlZC5jb21tYW5kTW9kZSA/PyAncHJvbXB0JykgIT09ICdwcm9tcHQnIHx8IG5vdFlvdShxdWV1ZWQpKSByZXR1cm4gbnVsbDtcbiAgcmV0dXJuIHNhaWQoJ3lvdScsIHlvdXJXb3Jkcyh0ZXh0T2YocXVldWVkLnByb21wdCkpKTtcbn1cblxuY29uc3QgTkVXTElORSA9IDEwO1xuXG4vKiogV2hldGhlciBhIHJvdyBjYW4gaG9sZCBhIG1lc3NhZ2UsIHRvbGQgZnJvbSBpdHMgYnl0ZXMuIEl0IHNwYXJlcyBkZWNvZGluZyBhbmQgcGFyc2luZyB0aGUgdG9vbCBvdXRwdXQsIG5lYXJseSB0aGUgd2hvbGUgZmlsZS4gKi9cbmZ1bmN0aW9uIG1heUhvbGRNZXNzYWdlKHJvdzogQnVmZmVyKTogYm9vbGVhbiB7XG4gIC8vIEluc2lkZSBhIEpTT04gdGV4dCBhIHF1b3RlIGlzIHdyaXR0ZW4gXFxcIiwgc28gdGhlc2UgY2FuIG9ubHkgbWF0Y2ggdGhlIHJvdydzIG93biBrZXlzLlxuICBpZiAocm93LmluY2x1ZGVzKCdcInR5cGVcIjpcImFzc2lzdGFudFwiJykpIHJldHVybiByb3cuaW5jbHVkZXMoJ1widHlwZVwiOlwidGV4dFwiJyk7XG4gIGlmIChyb3cuaW5jbHVkZXMoJ1widHlwZVwiOlwidG9vbF9yZXN1bHRcIicpKSByZXR1cm4gZmFsc2U7XG4gIHJldHVybiByb3cuaW5jbHVkZXMoJ1widHlwZVwiOlwidXNlclwiJykgfHwgcm93LmluY2x1ZGVzKCdcInR5cGVcIjpcInF1ZXVlZF9jb21tYW5kXCInKTtcbn1cblxuLyoqIFRha2VzIGEgdHJhbnNjcmlwdCBwaWVjZSBieSBwaWVjZSwgY3V0IGFueXdoZXJlLCBhbmQga2VlcHMgaXRzIG1lc3NhZ2VzLiAqL1xuZXhwb3J0IGNsYXNzIFRyYW5zY3JpcHRSZWFkZXIge1xuICByZWFkb25seSBtZXNzYWdlczogTWVzc2FnZVtdID0gW107XG4gIC8qKiBUaGUgc3RhcnQgb2YgYSByb3cgd2hvc2UgZW5kIGhhcyBub3QgY29tZSB5ZXQuICovXG4gIHByaXZhdGUgcmVzdDogQnVmZmVyW10gPSBbXTtcblxuICAvKiogVGhlIGJ5dGVzIGFyZSBjb3BpZWQgd2hlcmUgdGhleSBhcmUgbmVlZGVkIGxhdGVyLCBzbyB0aGUgY2FsbGVyIGNhbiB1c2UgaXRzIGJ1ZmZlciBhZ2Fpbi4gKi9cbiAgcHVzaChwaWVjZTogQnVmZmVyKTogdm9pZCB7XG4gICAgbGV0IGZyb20gPSAwO1xuICAgIGZvciAobGV0IGVuZCA9IHBpZWNlLmluZGV4T2YoTkVXTElORSk7IGVuZCA+PSAwOyBlbmQgPSBwaWVjZS5pbmRleE9mKE5FV0xJTkUsIGZyb20pKSB7XG4gICAgICB0aGlzLnJvdyhwaWVjZS5zdWJhcnJheShmcm9tLCBlbmQpKTtcbiAgICAgIGZyb20gPSBlbmQgKyAxO1xuICAgIH1cbiAgICBpZiAoZnJvbSA8IHBpZWNlLmxlbmd0aCkgdGhpcy5yZXN0LnB1c2goQnVmZmVyLmZyb20ocGllY2Uuc3ViYXJyYXkoZnJvbSkpKTtcbiAgfVxuXG4gIGVuZCgpOiBNZXNzYWdlW10ge1xuICAgIHRoaXMucm93KEJ1ZmZlci5hbGxvYygwKSk7XG4gICAgcmV0dXJuIHRoaXMubWVzc2FnZXM7XG4gIH1cblxuICBwcml2YXRlIHJvdyhlbmQ6IEJ1ZmZlcik6IHZvaWQge1xuICAgIGNvbnN0IHJvdyA9IHRoaXMucmVzdC5sZW5ndGggPyBCdWZmZXIuY29uY2F0KFsuLi50aGlzLnJlc3QsIGVuZF0pIDogZW5kO1xuICAgIHRoaXMucmVzdCA9IFtdO1xuICAgIGNvbnN0IG1lc3NhZ2UgPSByb3cubGVuZ3RoICYmIG1heUhvbGRNZXNzYWdlKHJvdykgPyBtZXNzYWdlT2Yocm93LnRvU3RyaW5nKCd1dGY4JykpIDogbnVsbDtcbiAgICBpZiAobWVzc2FnZSkgdGhpcy5tZXNzYWdlcy5wdXNoKG1lc3NhZ2UpO1xuICB9XG59XG4iLCAiLy8gVGhlIGNvbnZlcnNhdGlvbnMgYmVoaW5kIHNlc3Npb24gbm90ZXM6IHdoaWNoIGZpbGVzIG1heSBiZSByZWFkLCBhbmQgdGhlaXIgbWVzc2FnZXMsIHJlYWQgYSBmZXcgZmlsZXMgYXQgb25jZSBhbmQga2VwdFxuLy8gaW4gbWVtb3J5IHVudGlsIGEgZmlsZSBjaGFuZ2VzLiBOb3RoaW5nIGlzIHdyaXR0ZW4gdG8gZGlzay5cbmltcG9ydCB7IFRyYW5zY3JpcHRSZWFkZXIsIHR5cGUgTWVzc2FnZSB9IGZyb20gJy4vdHJhbnNjcmlwdCc7XG5cbi8qKiBUaGUgcGFydCBvZiBOb2RlJ3MgYGZzL3Byb21pc2VzYCB0aGlzIHVzZXMsIHNvIHRlc3RzIGNhbiBjb3VudCB3aGF0IGlzIHJlYWQuICovXG5leHBvcnQgaW50ZXJmYWNlIEZpbGVzIHtcbiAgcmVhbHBhdGgocGF0aDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+O1xuICBzdGF0KHBhdGg6IHN0cmluZyk6IFByb21pc2U8eyBtdGltZU1zOiBudW1iZXI7IHNpemU6IG51bWJlciB9PjtcbiAgb3BlbihwYXRoOiBzdHJpbmcsIGZsYWdzOiBzdHJpbmcpOiBQcm9taXNlPHtcbiAgICByZWFkKGludG86IFVpbnQ4QXJyYXksIG9mZnNldDogbnVtYmVyLCBsZW5ndGg6IG51bWJlciwgcG9zaXRpb246IG51bGwpOiBQcm9taXNlPHsgYnl0ZXNSZWFkOiBudW1iZXIgfT47XG4gICAgY2xvc2UoKTogUHJvbWlzZTx2b2lkPjtcbiAgfT47XG59XG5cbi8qKiBGaWxlcyByZWFkIGF0IG9uY2UuIEZldzogdGhleSBzaGFyZSB0aGUgd2luZG93J3MgdGhyZWFkcyB3aXRoIGV2ZXJ5dGhpbmcgZWxzZSBpdCByZWFkcy4gKi9cbmNvbnN0IEFUX09OQ0UgPSA0O1xuLyoqIEJ5dGVzIGxvb2tlZCBhdCBpbiBvbmUgZ28uIFRoZSB3aW5kb3cgZ2V0cyBhIHR1cm4gYWZ0ZXIgZWFjaC4gKi9cbmNvbnN0IFBJRUNFID0gNTEyICogMTAyNDtcblxuLyoqIE5vZGUncyBmaWxlcywgb3IgbnVsbCB3aGVyZSBhIHBsdWdpbiBoYXMgbm8gYWNjZXNzIHRvIHRoZW0gKGEgcGhvbmUpLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG5vZGVGaWxlcygpOiBGaWxlcyB8IG51bGwge1xuICB0cnkge1xuICAgIHJldHVybiAoZ2xvYmFsVGhpcyBhcyBhbnkpLnJlcXVpcmU/LignZnMvcHJvbWlzZXMnKSA/PyBudWxsO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxufVxuXG4vKiogQ2xhdWRlIENvZGUncyBgcHJvamVjdHNgIGZvbGRlcnM6IHRoZSB1c3VhbCBvbmUsIGFuZCBvbmUgZm9yIGVhY2ggb3RoZXIgYWNjb3VudCdzIGZvbGRlci4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwcm9qZWN0Rm9sZGVycyhhY2NvdW50RGlyczogc3RyaW5nW10gPSBbXSk6IHN0cmluZ1tdIHtcbiAgY29uc3QgZW52ID0gZ2xvYmFsVGhpcy5wcm9jZXNzPy5lbnYgPz8ge307XG4gIGNvbnN0IGRpcnMgPSBbZW52LkNMQVVERV9DT05GSUdfRElSLCBlbnYuSE9NRSAmJiBgJHtlbnYuSE9NRX0vLmNsYXVkZWAsIC4uLmFjY291bnREaXJzXTtcbiAgcmV0dXJuIFsuLi5uZXcgU2V0KGRpcnMuZmlsdGVyKChkKTogZCBpcyBzdHJpbmcgPT4gISFkKSldLm1hcCgoZCkgPT4gYCR7ZC5yZXBsYWNlKC9cXC8rJC8sICcnKX0vcHJvamVjdHNgKTtcbn1cblxuZXhwb3J0IGNsYXNzIENvbnZlcnNhdGlvbnMge1xuICBwcml2YXRlIGtlcHQgPSBuZXcgTWFwPHN0cmluZywgeyB2ZXJzaW9uOiBzdHJpbmc7IG1lc3NhZ2VzOiBNZXNzYWdlW10gfT4oKTtcbiAgcHJpdmF0ZSBydW5uaW5nID0gMDtcbiAgcHJpdmF0ZSB3YWl0aW5nOiAoKCkgPT4gdm9pZClbXSA9IFtdO1xuXG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgZmlsZXM6IEZpbGVzIHwgbnVsbCwgcHJpdmF0ZSBmb2xkZXJzOiAoKSA9PiBzdHJpbmdbXSkge31cblxuICAvKiogV2hhdCB3YXMgc2FpZCBpbiB0aGUgc2Vzc2lvbiBrZXB0IGF0IGBwYXRoYC4gRW1wdHkgZm9yIGEgZmlsZSB0aGF0IGlzIG1pc3NpbmcsIHVucmVhZGFibGUgb3Igbm90IENsYXVkZSBDb2RlJ3MuICovXG4gIGFzeW5jIHJlYWQocGF0aDogdW5rbm93biwgc2lnbmFsOiBBYm9ydFNpZ25hbCk6IFByb21pc2U8TWVzc2FnZVtdPiB7XG4gICAgaWYgKCF0aGlzLmZpbGVzIHx8IHR5cGVvZiBwYXRoICE9PSAnc3RyaW5nJyB8fCAhcGF0aC5lbmRzV2l0aCgnLmpzb25sJykpIHJldHVybiBbXTtcbiAgICBpZiAodGhpcy5ydW5uaW5nID49IEFUX09OQ0UpIGF3YWl0IG5ldyBQcm9taXNlPHZvaWQ+KChnbykgPT4gdGhpcy53YWl0aW5nLnB1c2goZ28pKTtcbiAgICBlbHNlIHRoaXMucnVubmluZysrO1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gc2lnbmFsLmFib3J0ZWQgPyBbXSA6IGF3YWl0IHRoaXMubG9hZCh0aGlzLmZpbGVzLCBwYXRoLCBzaWduYWwpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIFtdO1xuICAgIH0gZmluYWxseSB7XG4gICAgICAvLyBUaGUgcGxhY2UgZ29lcyB0byB0aGUgbmV4dCBpbiBsaW5lLCBvciBpcyBnaXZlbiB1cC5cbiAgICAgIGNvbnN0IG5leHQgPSB0aGlzLndhaXRpbmcuc2hpZnQoKTtcbiAgICAgIGlmIChuZXh0KSBuZXh0KCk7XG4gICAgICBlbHNlIHRoaXMucnVubmluZy0tO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgbG9hZChmaWxlczogRmlsZXMsIHBhdGg6IHN0cmluZywgc2lnbmFsOiBBYm9ydFNpZ25hbCk6IFByb21pc2U8TWVzc2FnZVtdPiB7XG4gICAgLy8gVGhlIG5vdGUgaXMgdGV4dCBhbnlvbmUgY2FuIGVkaXQsIHNvIHRoZSByZWFsIHBsYWNlIG9mIHRoZSBmaWxlIGRlY2lkZXMsIHBhc3QgYW55IGxpbmsgb3IgXCIuLlwiLlxuICAgIGNvbnN0IHJlYWwgPSBhd2FpdCBmaWxlcy5yZWFscGF0aChwYXRoKTtcbiAgICBjb25zdCBmb2xkZXJzID0gYXdhaXQgUHJvbWlzZS5hbGwodGhpcy5mb2xkZXJzKCkubWFwKChmKSA9PiBmaWxlcy5yZWFscGF0aChmKS5jYXRjaCgoKSA9PiBudWxsKSkpO1xuICAgIGlmICghcmVhbC5lbmRzV2l0aCgnLmpzb25sJykgfHwgIWZvbGRlcnMuc29tZSgoZikgPT4gZiAmJiByZWFsLnN0YXJ0c1dpdGgoYCR7Zn0vYCkpKSByZXR1cm4gW107XG4gICAgY29uc3QgeyBtdGltZU1zLCBzaXplIH0gPSBhd2FpdCBmaWxlcy5zdGF0KHJlYWwpO1xuICAgIGNvbnN0IHZlcnNpb24gPSBgJHttdGltZU1zfSAke3NpemV9YDtcbiAgICBjb25zdCBrZXB0ID0gdGhpcy5rZXB0LmdldChyZWFsKTtcbiAgICBpZiAoa2VwdD8udmVyc2lvbiA9PT0gdmVyc2lvbikgcmV0dXJuIGtlcHQubWVzc2FnZXM7XG4gICAgY29uc3QgcmVhZGVyID0gbmV3IFRyYW5zY3JpcHRSZWFkZXIoKTtcbiAgICBjb25zdCBmaWxlID0gYXdhaXQgZmlsZXMub3BlbihyZWFsLCAncicpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBwaWVjZSA9IEJ1ZmZlci5hbGxvY1Vuc2FmZVNsb3coUElFQ0UpO1xuICAgICAgZm9yICg7Oykge1xuICAgICAgICBjb25zdCB7IGJ5dGVzUmVhZCB9ID0gYXdhaXQgZmlsZS5yZWFkKHBpZWNlLCAwLCBQSUVDRSwgbnVsbCk7XG4gICAgICAgIGlmIChzaWduYWwuYWJvcnRlZCkgcmV0dXJuIFtdO1xuICAgICAgICBpZiAoIWJ5dGVzUmVhZCkgYnJlYWs7XG4gICAgICAgIHJlYWRlci5wdXNoKHBpZWNlLnN1YmFycmF5KDAsIGJ5dGVzUmVhZCkpO1xuICAgICAgfVxuICAgIH0gZmluYWxseSB7XG4gICAgICBhd2FpdCBmaWxlLmNsb3NlKCk7XG4gICAgfVxuICAgIGNvbnN0IG1lc3NhZ2VzID0gcmVhZGVyLmVuZCgpO1xuICAgIHRoaXMua2VwdC5zZXQocmVhbCwgeyB2ZXJzaW9uLCBtZXNzYWdlcyB9KTtcbiAgICByZXR1cm4gbWVzc2FnZXM7XG4gIH1cbn1cbiIsICIvLyBUaGUgc2VhcmNoIHBhbmU6IHRoZSBib3ggYW5kIGl0cyBpY29ucyBzdGF5IGF0IHRoZSB0b3AsIHRoZSByZXN1bHRzIHNjcm9sbCB1bmRlciB0aGVtLlxuaW1wb3J0IHsgSXRlbVZpZXcsIEtleW1hcCwgc2V0VG9vbHRpcCwgdHlwZSBQYW5lVHlwZSwgdHlwZSBURmlsZSwgdHlwZSBWaWV3U3RhdGVSZXN1bHQsIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgY29tcGlsZSwgcGFyc2VRdWVyeSwgdHlwZSBNYXRjaGVyIH0gZnJvbSAnLi9xdWVyeSc7XG5pbXBvcnQgeyBkcmF3UGFydHMsIGRyYXdTYWlkLCBvblByZXNzIH0gZnJvbSAnLi9zYWlkJztcbmltcG9ydCB7IGlzU2Vzc2lvbiwgbWF0Y2hlcywgTUFYX0NPTlZFUlNBVElPTlMsIG5vdGhpbmdGb3VuZCwgcGlja05vdGVzLCBydW5TZWFyY2gsIHN1bW1hcnksIHR5cGUgTm90ZUhpdCB9IGZyb20gJy4vc2VhcmNoJztcbmltcG9ydCB0eXBlIHsgTWVzc2FnZSB9IGZyb20gJy4vdHJhbnNjcmlwdCc7XG5cbmV4cG9ydCBjb25zdCBWSUVXX1RZUEUgPSAnc2VhcmNoJztcbi8qKiBMaW5lcyBkcmF3biBmb3Igb25lIG5vdGUgYmVmb3JlIFwiU2hvdyBtb3JlXCIsIHNvIGEgY29tbW9uIHdvcmQgaW4gbG9uZyBub3RlcyBzdGF5cyBxdWljayB0byBkcmF3LiAqL1xuY29uc3QgTElORVMgPSAyMDtcbi8qKiBUaGUgbGFzdCByZXN1bHRzIHN0YXkgdXAgdGhpcyBsb25nIHdoaWxlIHRoZSBuZXh0IHNlYXJjaCBydW5zLCBzbyB0eXBpbmcgZG9lcyBub3QgZmxpY2tlci4gKi9cbmNvbnN0IEhPTEQgPSAyMDA7XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2VhcmNoSG9zdCB7XG4gIHNlc3Npb25zOiBib29sZWFuO1xuICBzZXRTZXNzaW9ucyhvbjogYm9vbGVhbik6IFByb21pc2U8dm9pZD47XG4gIC8qKiBXaGF0IHdhcyBzYWlkIGluIHRoZSBzZXNzaW9uIGEgbm90ZSBpcyBhYm91dC4gRW1wdHkgd2hlbiBpdCBoYXMgbm8gY29udmVyc2F0aW9uIHRoYXQgY2FuIGJlIHJlYWQuICovXG4gIGNvbnZlcnNhdGlvbihub3RlOiBURmlsZSwgc2lnbmFsOiBBYm9ydFNpZ25hbCk6IFByb21pc2U8TWVzc2FnZVtdPjtcbiAgaGFzQ29udmVyc2F0aW9uKG5vdGU6IFRGaWxlKTogYm9vbGVhbjtcbiAgLyoqIFJlc3VtZXMgYSBzZXNzaW9uIG5vdGUncyBzZXNzaW9uOyBudWxsIHdoZW4gaXQgY2Fubm90IGJlIHJlc3VtZWQuICovXG4gIHJlc3VtZXIobm90ZTogVEZpbGUpOiAoKCkgPT4gdm9pZCkgfCBudWxsO1xufVxuXG5leHBvcnQgY2xhc3MgU2VhcmNoVmlldyBleHRlbmRzIEl0ZW1WaWV3IHtcbiAgcHJpdmF0ZSBxdWVyeSA9ICcnO1xuICBwcml2YXRlIG1hdGNoQ2FzZSA9IGZhbHNlO1xuICBwcml2YXRlIGhpdHM6IE5vdGVIaXQ8VEZpbGU+W10gPSBbXTtcbiAgcHJpdmF0ZSBjb2xsYXBzZWQgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgcHJpdmF0ZSBsaW1pdGVkID0gZmFsc2U7XG4gIC8qKiBUaGVyZSBhcmUgbW9yZSBzZXNzaW9ucyB0aGFuIGhhdmUgdGhlaXIgY29udmVyc2F0aW9uIHJlYWQuICovXG4gIHByaXZhdGUgb2xkZXIgPSBmYWxzZTtcbiAgcHJpdmF0ZSBtYXRjaDogTWF0Y2hlciA9IGNvbXBpbGUocGFyc2VRdWVyeSgnJykpO1xuICAvKiogVGhlIG1lc3NhZ2VzIHNob3duIHdob2xlLiAqL1xuICBwcml2YXRlIG9wZW5lZCA9IG5ldyBTZXQ8TWVzc2FnZT4oKTtcbiAgcHJpdmF0ZSBydW46IEFib3J0Q29udHJvbGxlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHNjcm9sbCA9IDA7XG4gIHByaXZhdGUgdG9wRWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBib2R5RWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBncm91cHNFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBib3g6IEhUTUxJbnB1dEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBpY29uc0VsITogSFRNTEVsZW1lbnQ7XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZiwgcHJpdmF0ZSBob3N0OiBTZWFyY2hIb3N0KSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBWSUVXX1RZUEU7XG4gIH1cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ1NlYXJjaCc7XG4gIH1cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAnc2VhcmNoJztcbiAgfVxuXG4gIGdldFN0YXRlKCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgICByZXR1cm4geyBxdWVyeTogdGhpcy5xdWVyeSwgbWF0Y2hDYXNlOiB0aGlzLm1hdGNoQ2FzZSB9O1xuICB9XG5cbiAgYXN5bmMgc2V0U3RhdGUoc3RhdGU6IGFueSwgcmVzdWx0OiBWaWV3U3RhdGVSZXN1bHQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodHlwZW9mIHN0YXRlPy5tYXRjaENhc2UgPT09ICdib29sZWFuJykgdGhpcy5tYXRjaENhc2UgPSBzdGF0ZS5tYXRjaENhc2U7XG4gICAgaWYgKHR5cGVvZiBzdGF0ZT8ucXVlcnkgPT09ICdzdHJpbmcnKSB0aGlzLnF1ZXJ5ID0gc3RhdGUucXVlcnk7XG4gICAgaWYgKHRoaXMuYm94KSB0aGlzLnNob3dRdWVyeSgpO1xuICAgIGF3YWl0IHN1cGVyLnNldFN0YXRlKHN0YXRlLCByZXN1bHQpO1xuICB9XG5cbiAgZ2V0RXBoZW1lcmFsU3RhdGUoKTogUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICAgIHJldHVybiB7IC4uLihzdXBlci5nZXRFcGhlbWVyYWxTdGF0ZSgpIGFzIG9iamVjdCksIHNjcm9sbDogdGhpcy5ib2R5RWw/LnNjcm9sbFRvcCA/PyAwIH07XG4gIH1cblxuICBzZXRFcGhlbWVyYWxTdGF0ZShzdGF0ZTogYW55KTogdm9pZCB7XG4gICAgc3VwZXIuc2V0RXBoZW1lcmFsU3RhdGUoc3RhdGUpO1xuICAgIGlmICh0eXBlb2Ygc3RhdGU/LnNjcm9sbCAhPT0gJ251bWJlcicpIHJldHVybjtcbiAgICB0aGlzLnNjcm9sbCA9IHN0YXRlLnNjcm9sbDtcbiAgICBpZiAoIXRoaXMucnVuKSB0aGlzLnJlc3RvcmVTY3JvbGwoKTtcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuICAgIHRoaXMuY29udGVudEVsLmFkZENsYXNzKCdzZWFyY2gtdmlldycpO1xuICAgIHRoaXMudG9wRWwgPSB0aGlzLmNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6ICdzZWFyY2gtdmlldy10b3AnIH0pO1xuICAgIHRoaXMuYm9keUVsID0gdGhpcy5jb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnc2VhcmNoLXZpZXctYm9keScgfSk7XG4gICAgdGhpcy5kcmF3VG9wKCk7XG4gICAgLy8gT3BlbmVkIGJ5IGl0cyB0YWIgd2l0aCBub3RoaW5nIHR5cGVkIHlldDogdGhlIGN1cnNvciBnb2VzIGluIHRoZSBib3guXG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLndvcmtzcGFjZS5vbignYWN0aXZlLWxlYWYtY2hhbmdlJywgKGxlYWYpID0+IHtcbiAgICAgIGlmIChsZWFmID09PSB0aGlzLmxlYWYgJiYgIXRoaXMucXVlcnkgJiYgdGhpcy5hcHAud29ya3NwYWNlLmxheW91dFJlYWR5KSB0aGlzLmZvY3VzQm94KCk7XG4gICAgfSkpO1xuICAgIGlmICh0aGlzLnF1ZXJ5KSB0aGlzLnNlYXJjaCgpO1xuICB9XG5cbiAgYXN5bmMgb25DbG9zZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnJ1bj8uYWJvcnQoKTtcbiAgfVxuXG4gIC8qKiBGaWxscyB0aGUgYm94IGFuZCBzZWFyY2hlcy4gSGVsZW5pdGUncyBhZGRyZXNzIGJhciBjYWxscyB0aGlzIGZvciBcIlNlYXJjaCBub3RlcyBmb3IgXHUyMDI2XCIuICovXG4gIHNldFF1ZXJ5KHF1ZXJ5OiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLnF1ZXJ5ID0gcXVlcnk7XG4gICAgdGhpcy5zaG93UXVlcnkoKTtcbiAgICB0aGlzLmZvY3VzQm94KCk7XG4gIH1cblxuICBmb2N1c0JveCgpOiB2b2lkIHtcbiAgICB0aGlzLmJveD8uZm9jdXMoKTtcbiAgICB0aGlzLmJveD8uc2VsZWN0KCk7XG4gIH1cblxuICAvKiogU2VhcmNoZXMgYWdhaW4gd2l0aCB0aGUgc2FtZSB3b3Jkcy4gKi9cbiAgcmVmcmVzaCgpOiB2b2lkIHtcbiAgICB0aGlzLmRyYXdJY29ucygpO1xuICAgIHRoaXMuc2VhcmNoKCk7XG4gIH1cblxuICAvKiogRHJhd3MgdGhlIGJveCBhZ2FpbiByYXRoZXIgdGhhbiBzZXR0aW5nIGl0cyB2YWx1ZSwgc28gaXRzIGNsZWFyIGJ1dHRvbiBtYXRjaGVzLiAqL1xuICBwcml2YXRlIHNob3dRdWVyeSgpOiB2b2lkIHtcbiAgICB0aGlzLmRyYXdUb3AoKTtcbiAgICB0aGlzLnNlYXJjaCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3VG9wKCk6IHZvaWQge1xuICAgIHRoaXMudG9wRWwuZW1wdHkoKTtcbiAgICB0aGlzLmJveCA9IHVpLnNlYXJjaElucHV0KHRoaXMudG9wRWwsIHtcbiAgICAgIHBsYWNlaG9sZGVyOiAnU2VhcmNoIG5vdGVzJyxcbiAgICAgIHZhbHVlOiB0aGlzLnF1ZXJ5LFxuICAgICAgb25TZWFyY2g6IChxKSA9PiB7XG4gICAgICAgIHRoaXMucXVlcnkgPSBxO1xuICAgICAgICB0aGlzLmFwcC53b3Jrc3BhY2UucmVxdWVzdFNhdmVMYXlvdXQoKTtcbiAgICAgICAgdGhpcy5zZWFyY2goKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgLy8gVGhlIGJveCB3YWl0cyBhIG1vbWVudCBiZWZvcmUgaXQgc2VhcmNoZXM7IHRoZSBzZWFyY2ggaW4gcHJvZ3Jlc3Mgc3RvcHMgYXQgdGhlIGZpcnN0IGtleS5cbiAgICB0aGlzLmJveC5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHRoaXMucnVuPy5hYm9ydCgpKTtcbiAgICB0aGlzLmljb25zRWwgPSB0aGlzLnRvcEVsLmNyZWF0ZURpdih7IGNsczogJ3NlYXJjaC12aWV3LWljb25zJyB9KTtcbiAgICB0aGlzLmRyYXdJY29ucygpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3SWNvbnMoKTogdm9pZCB7XG4gICAgdGhpcy5pY29uc0VsLmVtcHR5KCk7XG4gICAgdWkuYnV0dG9uKHRoaXMuaWNvbnNFbCwge1xuICAgICAgdmFyaWFudDogJ2ljb24nLCBpY29uOiAnY2FzZS1zZW5zaXRpdmUnLCBsYWJlbDogJ01hdGNoIGNhc2UnLCBwcmVzc2VkOiB0aGlzLm1hdGNoQ2FzZSxcbiAgICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgICAgdGhpcy5tYXRjaENhc2UgPSAhdGhpcy5tYXRjaENhc2U7XG4gICAgICAgIHRoaXMuYXBwLndvcmtzcGFjZS5yZXF1ZXN0U2F2ZUxheW91dCgpO1xuICAgICAgICB0aGlzLnJlZnJlc2goKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgdWkuYnV0dG9uKHRoaXMuaWNvbnNFbCwge1xuICAgICAgdmFyaWFudDogJ2ljb24nLCBpY29uOiAnbWVzc2FnZXMtc3F1YXJlJywgbGFiZWw6ICdJbmNsdWRlIGFnZW50IHNlc3Npb25zJywgcHJlc3NlZDogdGhpcy5ob3N0LnNlc3Npb25zLFxuICAgICAgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLmhvc3Quc2V0U2Vzc2lvbnMoIXRoaXMuaG9zdC5zZXNzaW9ucyksXG4gICAgfSk7XG4gICAgY29uc3QgZm9sZGVkID0gdGhpcy5hbGxDb2xsYXBzZWQoKTtcbiAgICB1aS5idXR0b24odGhpcy5pY29uc0VsLCB7XG4gICAgICB2YXJpYW50OiAnaWNvbicsIGljb246IGZvbGRlZCA/ICdjaGV2cm9ucy11cC1kb3duJyA6ICdjaGV2cm9ucy1kb3duLXVwJywgbGFiZWw6IGZvbGRlZCA/ICdFeHBhbmQgYWxsJyA6ICdDb2xsYXBzZSBhbGwnLCBkaXNhYmxlZDogIXRoaXMuaGl0cy5sZW5ndGgsXG4gICAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICAgIHRoaXMuY29sbGFwc2VkID0gbmV3IFNldChmb2xkZWQgPyBbXSA6IHRoaXMuaGl0cy5tYXAoKGgpID0+IGgubm90ZS5wYXRoKSk7XG4gICAgICAgIHRoaXMuZHJhd0ljb25zKCk7XG4gICAgICAgIHRoaXMuZHJhd1Jlc3VsdHMoKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGFsbENvbGxhcHNlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5oaXRzLmxlbmd0aCA+IDAgJiYgdGhpcy5oaXRzLmV2ZXJ5KChoKSA9PiB0aGlzLmNvbGxhcHNlZC5oYXMoaC5ub3RlLnBhdGgpKTtcbiAgfVxuXG4gIHByaXZhdGUgc2VhcmNoKCk6IHZvaWQge1xuICAgIHRoaXMucnVuPy5hYm9ydCgpO1xuICAgIGNvbnN0IHF1ZXJ5ID0gcGFyc2VRdWVyeSh0aGlzLnF1ZXJ5LCB0aGlzLm1hdGNoQ2FzZSk7XG4gICAgaWYgKCFxdWVyeS50ZXJtcy5sZW5ndGgpIHtcbiAgICAgIHRoaXMucnVuID0gbnVsbDtcbiAgICAgIHRoaXMucmVzZXQoKTtcbiAgICAgIHRoaXMuZHJhd0ljb25zKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHJ1biA9ICh0aGlzLnJ1biA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKSk7XG4gICAgY29uc3QgYWxsID0gdGhpcy5hcHAudmF1bHQuZ2V0TWFya2Rvd25GaWxlcygpO1xuICAgIGNvbnN0IG5vdGVzID0gcGlja05vdGVzKGFsbCwgdGhpcy5ob3N0LnNlc3Npb25zKTtcbiAgICBjb25zdCB0YWxrcyA9IG5vdGVzLmZpbHRlcigobikgPT4gaXNTZXNzaW9uKG4pICYmIHRoaXMuaG9zdC5oYXNDb252ZXJzYXRpb24obikpO1xuICAgIGNvbnN0IHJlYWQgPSBuZXcgU2V0KHRhbGtzLnNsaWNlKDAsIE1BWF9DT05WRVJTQVRJT05TKSk7XG4gICAgbGV0IGZyZXNoID0gZmFsc2U7XG4gICAgLyoqIFRha2VzIHRoZSBsYXN0IHNlYXJjaCdzIHJlc3VsdHMgYXdheSwgb25jZS4gKi9cbiAgICBjb25zdCBzdGFydCA9ICgpID0+IHtcbiAgICAgIGlmIChmcmVzaCkgcmV0dXJuO1xuICAgICAgZnJlc2ggPSB0cnVlO1xuICAgICAgdGhpcy5yZXNldCgpO1xuICAgICAgdGhpcy5tYXRjaCA9IGNvbXBpbGUocXVlcnkpO1xuICAgICAgdGhpcy5vbGRlciA9IHRhbGtzLmxlbmd0aCA+IHJlYWQuc2l6ZTtcbiAgICB9O1xuICAgIGNvbnN0IHdhaXQgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAocnVuLnNpZ25hbC5hYm9ydGVkIHx8IGZyZXNoKSByZXR1cm47XG4gICAgICBzdGFydCgpO1xuICAgICAgdWkubG9hZGluZ1N0YXRlKHRoaXMuYm9keUVsLCAnU2VhcmNoaW5nXHUyMDI2JywgeyBkZWxheU1zOiAwIH0pO1xuICAgIH0sIEhPTEQpO1xuICAgIHZvaWQgcnVuU2VhcmNoKHtcbiAgICAgIG5vdGVzLFxuICAgICAgcXVlcnksXG4gICAgICByZWFkOiAoZmlsZSkgPT4gdGhpcy5hcHAudmF1bHQuY2FjaGVkUmVhZChmaWxlKSxcbiAgICAgIGNvbnZlcnNhdGlvbjogYXN5bmMgKGZpbGUpID0+IChyZWFkLmhhcyhmaWxlKSA/IHRoaXMuaG9zdC5jb252ZXJzYXRpb24oZmlsZSwgcnVuLnNpZ25hbCkgOiBbXSksXG4gICAgICBzaWduYWw6IHJ1bi5zaWduYWwsXG4gICAgICBvbkhpdHM6IChoaXRzKSA9PiB7XG4gICAgICAgIHN0YXJ0KCk7XG4gICAgICAgIHRoaXMuaGl0cy5wdXNoKC4uLmhpdHMpO1xuICAgICAgICB0aGlzLmFkZEdyb3VwcyhoaXRzKTtcbiAgICAgIH0sXG4gICAgfSkudGhlbigob3V0Y29tZSkgPT4ge1xuICAgICAgaWYgKCFvdXRjb21lKSByZXR1cm47XG4gICAgICBzdGFydCgpO1xuICAgICAgdGhpcy5ydW4gPSBudWxsO1xuICAgICAgdGhpcy5saW1pdGVkID0gb3V0Y29tZS5saW1pdGVkO1xuICAgICAgaWYgKHRoaXMuaGl0cy5sZW5ndGgpIHRoaXMuZHJhd1N1bW1hcnkoKTtcbiAgICAgIGVsc2Uge1xuICAgICAgICB0aGlzLmJvZHlFbC5lbXB0eSgpO1xuICAgICAgICB1aS5lbXB0eVN0YXRlKHRoaXMuYm9keUVsLCBub3RoaW5nRm91bmQocXVlcnksICF0aGlzLmhvc3Quc2Vzc2lvbnMgJiYgYWxsLnNvbWUoaXNTZXNzaW9uKSwgdGhpcy5vbGRlcikpO1xuICAgICAgfVxuICAgICAgdGhpcy5kcmF3SWNvbnMoKTtcbiAgICAgIHRoaXMucmVzdG9yZVNjcm9sbCgpO1xuICAgIH0pLmZpbmFsbHkoKCkgPT4gd2luZG93LmNsZWFyVGltZW91dCh3YWl0KSk7XG4gIH1cblxuICBwcml2YXRlIHJlc3RvcmVTY3JvbGwoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2Nyb2xsKSB0aGlzLmJvZHlFbC5zY3JvbGxUb3AgPSB0aGlzLnNjcm9sbDtcbiAgICB0aGlzLnNjcm9sbCA9IDA7XG4gIH1cblxuICBwcml2YXRlIHJlc2V0KCk6IHZvaWQge1xuICAgIHRoaXMuaGl0cyA9IFtdO1xuICAgIHRoaXMubGltaXRlZCA9IGZhbHNlO1xuICAgIHRoaXMub2xkZXIgPSBmYWxzZTtcbiAgICB0aGlzLm9wZW5lZC5jbGVhcigpO1xuICAgIHRoaXMuZ3JvdXBzRWwgPSBudWxsO1xuICAgIHRoaXMuYm9keUVsLmVtcHR5KCk7XG4gICAgdGhpcy5ib2R5RWwuc2Nyb2xsVG9wID0gMDtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1Jlc3VsdHMoKTogdm9pZCB7XG4gICAgY29uc3QgdG9wID0gdGhpcy5ib2R5RWwuc2Nyb2xsVG9wO1xuICAgIHRoaXMuZ3JvdXBzRWwgPSBudWxsO1xuICAgIHRoaXMuYm9keUVsLmVtcHR5KCk7XG4gICAgdGhpcy5hZGRHcm91cHModGhpcy5oaXRzKTtcbiAgICB0aGlzLmJvZHlFbC5zY3JvbGxUb3AgPSB0b3A7XG4gIH1cblxuICBwcml2YXRlIGRyYXdTdW1tYXJ5KCk6IHZvaWQge1xuICAgIHRoaXMuYm9keUVsLnF1ZXJ5U2VsZWN0b3IoJy5zZWFyY2gtdmlldy1zdW1tYXJ5Jyk/LnNldFRleHQoc3VtbWFyeSh0aGlzLmhpdHMsIHRoaXMubGltaXRlZCwgdGhpcy5vbGRlcikpO1xuICB9XG5cbiAgcHJpdmF0ZSBhZGRHcm91cHMoaGl0czogTm90ZUhpdDxURmlsZT5bXSk6IHZvaWQge1xuICAgIGlmICghdGhpcy5ncm91cHNFbCkge1xuICAgICAgdGhpcy5ib2R5RWwuZW1wdHkoKTtcbiAgICAgIHRoaXMuYm9keUVsLmNyZWF0ZURpdih7IGNsczogJ3NlYXJjaC12aWV3LXN1bW1hcnknLCBhdHRyOiB7IHJvbGU6ICdzdGF0dXMnIH0gfSk7XG4gICAgICB0aGlzLmdyb3Vwc0VsID0gdGhpcy5ib2R5RWwuY3JlYXRlRGl2KCk7XG4gICAgfVxuICAgIGZvciAoY29uc3QgaGl0IG9mIGhpdHMpIHRoaXMuZHJhd0dyb3VwKHRoaXMuZ3JvdXBzRWwsIGhpdCk7XG4gICAgdGhpcy5kcmF3U3VtbWFyeSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3R3JvdXAocGFyZW50OiBIVE1MRWxlbWVudCwgaGl0OiBOb3RlSGl0PFRGaWxlPik6IHZvaWQge1xuICAgIGNvbnN0IHsgcGF0aCwgYmFzZW5hbWUgfSA9IGhpdC5ub3RlO1xuICAgIGNvbnN0IGRyYXdMaW5lcyA9IChib2R5OiBIVE1MRWxlbWVudCkgPT4ge1xuICAgICAgaWYgKCFib2R5LmNoaWxkRWxlbWVudENvdW50KSB0aGlzLmRyYXdMaW5lcyhib2R5LCBoaXQsIExJTkVTKTtcbiAgICB9O1xuICAgIGNvbnN0IHsgZWwsIGJvZHkgfSA9IHVpLmxpc3RHcm91cChwYXJlbnQsIHtcbiAgICAgIHRpdGxlOiBiYXNlbmFtZSxcbiAgICAgIGNvdW50OiBtYXRjaGVzKGhpdCksXG4gICAgICBjb2xsYXBzZWQ6IHRoaXMuY29sbGFwc2VkLmhhcyhwYXRoKSxcbiAgICAgIG9uVG9nZ2xlOiAoY29sbGFwc2VkKSA9PiB7XG4gICAgICAgIGlmIChjb2xsYXBzZWQpIHRoaXMuY29sbGFwc2VkLmFkZChwYXRoKTtcbiAgICAgICAgZWxzZSB0aGlzLmNvbGxhcHNlZC5kZWxldGUocGF0aCk7XG4gICAgICAgIGRyYXdMaW5lcyhib2R5KTtcbiAgICAgICAgdGhpcy5kcmF3SWNvbnMoKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gICAgc2V0VG9vbHRpcChlbC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLmhlbC1saXN0LWdyb3VwLWhlYWRlcicpISwgcGF0aCk7XG4gICAgaWYgKCF0aGlzLmNvbGxhcHNlZC5oYXMocGF0aCkpIGRyYXdMaW5lcyhib2R5KTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0xpbmVzKGJvZHk6IEhUTUxFbGVtZW50LCBoaXQ6IE5vdGVIaXQ8VEZpbGU+LCBtYXg6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHsgbm90ZSwgbGluZXMsIHNhaWQgfSA9IGhpdDtcbiAgICBib2R5LmVtcHR5KCk7XG4gICAgZm9yIChjb25zdCBsaW5lIG9mIGxpbmVzLnNsaWNlKDAsIG1heCkpIHtcbiAgICAgIGNvbnN0IHJvdyA9IGJvZHkuY3JlYXRlRGl2KHsgY2xzOiAnc2VhcmNoLXZpZXctaGl0JywgYXR0cjogeyByb2xlOiAnYnV0dG9uJywgdGFiaW5kZXg6ICcwJyB9IH0pO1xuICAgICAgZHJhd1BhcnRzKHJvdywgbGluZS5wYXJ0cyk7XG4gICAgICBjb25zdCBvcGVuID0gKGV2dDogTW91c2VFdmVudCB8IEtleWJvYXJkRXZlbnQpID0+IHZvaWQgdGhpcy5vcGVuTm90ZShub3RlLCBLZXltYXAuaXNNb2RFdmVudChldnQpLCBsaW5lLmxpbmUpO1xuICAgICAgb25QcmVzcyhyb3csIG9wZW4pO1xuICAgICAgcm93LmFkZEV2ZW50TGlzdGVuZXIoJ2F1eGNsaWNrJywgKGV2dCkgPT4gdm9pZCAoZXZ0LmJ1dHRvbiA9PT0gMSAmJiBvcGVuKGV2dCkpKTtcbiAgICB9XG4gICAgbGV0IGxlZnQgPSBtYXggLSBsaW5lcy5sZW5ndGg7XG4gICAgZm9yIChjb25zdCBvbmUgb2Ygc2FpZCkge1xuICAgICAgaWYgKGxlZnQgPD0gMCkgYnJlYWs7XG4gICAgICBkcmF3U2FpZChib2R5LCBvbmUsIHtcbiAgICAgICAgbWF4OiBsZWZ0LFxuICAgICAgICBvcGVuOiB0aGlzLm9wZW5lZC5oYXMob25lLm1lc3NhZ2UpLFxuICAgICAgICBvblRvZ2dsZTogKG9wZW4pID0+IHZvaWQgKG9wZW4gPyB0aGlzLm9wZW5lZC5hZGQob25lLm1lc3NhZ2UpIDogdGhpcy5vcGVuZWQuZGVsZXRlKG9uZS5tZXNzYWdlKSksXG4gICAgICAgIG1hcms6IHRoaXMubWF0Y2gubWFyayxcbiAgICAgICAgb3Blbk5vdGU6IChwYW5lKSA9PiB2b2lkIHRoaXMub3Blbk5vdGUobm90ZSwgcGFuZSksXG4gICAgICAgIHJlc3VtZTogdGhpcy5ob3N0LnJlc3VtZXIobm90ZSkgPz8gdW5kZWZpbmVkLFxuICAgICAgfSk7XG4gICAgICBsZWZ0IC09IG9uZS5saW5lcy5sZW5ndGg7XG4gICAgfVxuICAgIGNvbnN0IHRvdGFsID0gbWF0Y2hlcyhoaXQpO1xuICAgIGlmICh0b3RhbCA8PSBtYXgpIHJldHVybjtcbiAgICBjb25zdCBtb3JlID0gYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdzZWFyY2gtdmlldy1tb3JlJyB9KTtcbiAgICB1aS5idXR0b24obW9yZSwgeyB2YXJpYW50OiAnbGluaycsIHRleHQ6IGBTaG93ICR7dG90YWwgLSBtYXh9IG1vcmVgLCBvbkNsaWNrOiAoKSA9PiB0aGlzLmRyYXdMaW5lcyhib2R5LCBoaXQsIEluZmluaXR5KSB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgb3Blbk5vdGUobm90ZTogVEZpbGUsIHBhbmU6IFBhbmVUeXBlIHwgYm9vbGVhbiwgbGluZT86IG51bWJlcik6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICghdGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKG5vdGUucGF0aCkpIHtcbiAgICAgIHVpLm5vdGljZShgJHtub3RlLnBhdGh9IGlzIG5vIGxvbmdlciBpbiB0aGUgcHJvamVjdC5gLCB7IGtpbmQ6ICdlcnJvcicgfSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGF3YWl0IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWFmKHBhbmUpLm9wZW5GaWxlKG5vdGUsIHsgYWN0aXZlOiB0cnVlLCAuLi4obGluZSA9PT0gdW5kZWZpbmVkID8ge30gOiB7IGVTdGF0ZTogeyBsaW5lIH0gfSkgfSk7XG4gIH1cbn1cbiIsICIvLyBUaGUgbWF0Y2hlcjogd2hhdCB0aGUgc2VhcmNoIGJveCBtZWFucywgYW5kIHdoZXJlIGEgbm90ZSBtYXRjaGVzIGl0LiBQdXJlLCBzbyBpdCBpcyB0ZXN0ZWQgd2l0aG91dCB0aGUgYXBwLlxuXG5leHBvcnQgaW50ZXJmYWNlIFF1ZXJ5IHtcbiAgLyoqIFRoZSB3b3JkcyBhbmQgXCJxdW90ZWQgcGhyYXNlc1wiLCBhcyB0eXBlZCBhbmQgd2l0aG91dCByZXBlYXRzLiAqL1xuICB0ZXJtczogc3RyaW5nW107XG4gIG1hdGNoQ2FzZTogYm9vbGVhbjtcbn1cblxuLyoqIEEgcGllY2Ugb2YgYSBzaG93biBsaW5lOyBgaGl0YCBtYXJrcyB0aGUgcGFydCB0aGF0IG1hdGNoZWQuICovXG5leHBvcnQgaW50ZXJmYWNlIFBhcnQge1xuICB0ZXh0OiBzdHJpbmc7XG4gIGhpdDogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBMaW5lSGl0IHtcbiAgLyoqIFRoZSBsaW5lIGluIHRoZSBub3RlLCBmcm9tIDAuICovXG4gIGxpbmU6IG51bWJlcjtcbiAgcGFydHM6IFBhcnRbXTtcbn1cblxuLyoqIExvbmdlc3QgdGV4dCBzaG93biBmb3Igb25lIGxpbmUuIEEgc2Vzc2lvbiBub3RlIGNhbiBob2xkIGEgd2hvbGUgcmVwbHkgb24gb25lIGxpbmUuICovXG5leHBvcnQgY29uc3QgTUFYX1NIT1dOID0gMjQwO1xuLyoqIEhvdyBtdWNoIG9mIGEgY3V0IGxpbmUgaXMga2VwdCBiZWZvcmUgaXRzIGZpcnN0IG1hdGNoLiAqL1xuY29uc3QgTEVBRCA9IDYwO1xuXG4vKiogV29yZHMgbWF0Y2ggaW4gYW55IG9yZGVyOyBcInF1b3Rlc1wiIGtlZXAgYSBwaHJhc2UgdG9nZXRoZXIuIEEgcXVvdGUgc3RpbGwgYmVpbmcgdHlwZWQgcnVucyB0byB0aGUgZW5kLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlUXVlcnkodGV4dDogc3RyaW5nLCBtYXRjaENhc2UgPSBmYWxzZSk6IFF1ZXJ5IHtcbiAgY29uc3QgdGVybXMgPSBuZXcgTWFwPHN0cmluZywgc3RyaW5nPigpO1xuICBmb3IgKGNvbnN0IG0gb2YgdGV4dC5tYXRjaEFsbCgvXCIoW15cIl0qKSg/OlwifCQpfChbXlxcc1wiXSspL2cpKSB7XG4gICAgY29uc3QgdGVybSA9IChtWzFdID8/IG1bMl0pLnRyaW0oKS5yZXBsYWNlKC9cXHMrL2csICcgJyk7XG4gICAgaWYgKHRlcm0pIHRlcm1zLnNldChtYXRjaENhc2UgPyB0ZXJtIDogdGVybS50b0xvd2VyQ2FzZSgpLCB0ZXJtKTtcbiAgfVxuICByZXR1cm4geyB0ZXJtczogWy4uLnRlcm1zLnZhbHVlcygpXSwgbWF0Y2hDYXNlIH07XG59XG5cbmNvbnN0IHNvdXJjZSA9ICh0ZXJtOiBzdHJpbmcpID0+IHRlcm0ucmVwbGFjZSgvWy4qKz9eJHt9KCl8W1xcXVxcXFxcXC9dL2csICdcXFxcJCYnKS5yZXBsYWNlKC8gL2csICdbXlxcXFxTXFxcXHJcXFxcbl0rJyk7XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWF0Y2hlciB7XG4gIC8qKiBXaGljaCBvZiBgbWlzc2luZ2AgKGFsbCB0ZXJtcyBhdCBmaXJzdCkgYXJlIG5vdCBpbiB0aGlzIHRleHQgZWl0aGVyLiAqL1xuICBtaXNzaW5nKHRleHQ6IHN0cmluZywgbWlzc2luZz86IFJlZ0V4cFtdKTogUmVnRXhwW107XG4gIC8qKiBUaGUgbGluZXMgb2YgYSB0ZXh0IHRoYXQgaG9sZCBhbnkgb2YgdGhlIHRlcm1zLiAqL1xuICBsaW5lcyh0ZXh0OiBzdHJpbmcpOiBMaW5lSGl0W107XG4gIC8qKiBUaGUgc2FtZSB0ZXh0IGN1dCBhdCBldmVyeSBtYXRjaCwgYW5kIG5vdCBzaG9ydGVuZWQuICovXG4gIG1hcmsodGV4dDogc3RyaW5nKTogUGFydFtdO1xufVxuXG4vKiogQ29tcGlsZXMgYSBxdWVyeSBvbmNlIGZvciBtYW55IG5vdGVzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbXBpbGUocXVlcnk6IFF1ZXJ5KTogTWF0Y2hlciB7XG4gIC8vIEEgcmVndWxhciBleHByZXNzaW9uIGlnbm9yZXMgY2FzZSB3aXRob3V0IGNoYW5naW5nIHRoZSB0ZXh0J3MgbGVuZ3RoLCB3aGljaCBsb3dlci1jYXNpbmcgY2FuIChcIlx1MDEzMFwiKS5cbiAgY29uc3QgZmxhZ3MgPSBxdWVyeS5tYXRjaENhc2UgPyAndScgOiAnaXUnO1xuICBjb25zdCBlYWNoID0gcXVlcnkudGVybXMubWFwKCh0KSA9PiBuZXcgUmVnRXhwKHNvdXJjZSh0KSwgZmxhZ3MpKTtcbiAgLy8gVGhlIGxvbmdlc3QgZmlyc3QsIHNvIFwib2ZmbGluZVwiIGlzIG1hcmtlZCB3aG9sZSB3aGVuIFwib2ZmXCIgaXMgc2VhcmNoZWQgdG9vLiBXaXRoIG5vIHRlcm1zIGl0IG1hdGNoZXMgbm90aGluZy5cbiAgY29uc3QgYW55ID0gbmV3IFJlZ0V4cChbLi4ucXVlcnkudGVybXNdLnNvcnQoKGEsIGIpID0+IGIubGVuZ3RoIC0gYS5sZW5ndGgpLm1hcChzb3VyY2UpLmpvaW4oJ3wnKSB8fCAnKD8hKScsIGBnJHtmbGFnc31gKTtcbiAgY29uc3QgcmFuZ2VzSW4gPSAodGV4dDogc3RyaW5nKSA9PiBbLi4udGV4dC5tYXRjaEFsbChhbnkpXS5tYXAoKG0pOiBbbnVtYmVyLCBudW1iZXJdID0+IFttLmluZGV4LCBtLmluZGV4ICsgbVswXS5sZW5ndGhdKTtcbiAgcmV0dXJuIHtcbiAgICBtaXNzaW5nOiAodGV4dCwgbWlzc2luZyA9IGVhY2gpID0+IG1pc3NpbmcuZmlsdGVyKChyZSkgPT4gIXJlLnRlc3QodGV4dCkpLFxuICAgIGxpbmVzOiAodGV4dCkgPT4ge1xuICAgICAgY29uc3QgaGl0czogTGluZUhpdFtdID0gW107XG4gICAgICB0ZXh0LnNwbGl0KC9cXHI/XFxuLykuZm9yRWFjaCgobGluZSwgaSkgPT4ge1xuICAgICAgICBjb25zdCByYW5nZXMgPSByYW5nZXNJbihsaW5lKTtcbiAgICAgICAgaWYgKHJhbmdlcy5sZW5ndGgpIGhpdHMucHVzaCh7IGxpbmU6IGksIHBhcnRzOiBzaG9ydGVuKGxpbmUsIHJhbmdlcykgfSk7XG4gICAgICB9KTtcbiAgICAgIHJldHVybiBoaXRzO1xuICAgIH0sXG4gICAgbWFyazogKHRleHQpID0+IGN1dCh0ZXh0LCByYW5nZXNJbih0ZXh0KSwgMCwgdGV4dC5sZW5ndGgpLFxuICB9O1xufVxuXG4vKiogVGhlIGxpbmVzIG9mIG9uZSB0ZXh0IHRvIHNob3csIG9yIG5vbmUgd2hlbiBhIHRlcm0gaXMgbWlzc2luZyBmcm9tIGl0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1hdGNoZXIocXVlcnk6IFF1ZXJ5KTogKHRleHQ6IHN0cmluZykgPT4gTGluZUhpdFtdIHtcbiAgY29uc3QgbSA9IGNvbXBpbGUocXVlcnkpO1xuICByZXR1cm4gKHRleHQpID0+IChtLm1pc3NpbmcodGV4dCkubGVuZ3RoID8gW10gOiBtLmxpbmVzKHRleHQpKTtcbn1cblxuLyoqIFNwbGl0cyBhIGxpbmUgYXQgaXRzIG1hdGNoZXMsIGN1dCB0byBgTUFYX1NIT1dOYCBjaGFyYWN0ZXJzIGFyb3VuZCB0aGUgZmlyc3Qgb25lLiAqL1xuZnVuY3Rpb24gc2hvcnRlbihsaW5lOiBzdHJpbmcsIHJhbmdlczogW251bWJlciwgbnVtYmVyXVtdKTogUGFydFtdIHtcbiAgbGV0IGZyb20gPSBsaW5lLmxlbmd0aCAtIGxpbmUudHJpbVN0YXJ0KCkubGVuZ3RoO1xuICBsZXQgdG8gPSBsaW5lLnRyaW1FbmQoKS5sZW5ndGg7XG4gIGlmICh0byAtIGZyb20gPiBNQVhfU0hPV04pIHtcbiAgICBmcm9tID0gd29yZFN0YXJ0KGxpbmUsIE1hdGgubWF4KGZyb20sIHJhbmdlc1swXVswXSAtIExFQUQpLCByYW5nZXNbMF1bMF0pO1xuICAgIHRvID0gTWF0aC5taW4odG8sIE1hdGgubWF4KGZyb20gKyBNQVhfU0hPV04sIHJhbmdlc1swXVsxXSkpO1xuICB9XG4gIGNvbnN0IGRvdHMgPSAobWlzc2luZzogc3RyaW5nKTogUGFydFtdID0+IChtaXNzaW5nLnRyaW0oKSA/IFt7IHRleHQ6ICdcdTIwMjYnLCBoaXQ6IGZhbHNlIH1dIDogW10pO1xuICByZXR1cm4gWy4uLmRvdHMobGluZS5zbGljZSgwLCBmcm9tKSksIC4uLmN1dChsaW5lLCByYW5nZXMsIGZyb20sIHRvKSwgLi4uZG90cyhsaW5lLnNsaWNlKHRvKSldO1xufVxuXG4vKiogVGhlIHRleHQgYmV0d2VlbiBgZnJvbWAgYW5kIGB0b2AsIGN1dCBhdCBpdHMgbWF0Y2hlcy4gKi9cbmZ1bmN0aW9uIGN1dCh0ZXh0OiBzdHJpbmcsIHJhbmdlczogW251bWJlciwgbnVtYmVyXVtdLCBmcm9tOiBudW1iZXIsIHRvOiBudW1iZXIpOiBQYXJ0W10ge1xuICBjb25zdCBwYXJ0czogUGFydFtdID0gW107XG4gIGNvbnN0IGFkZCA9IChwaWVjZTogc3RyaW5nLCBoaXQ6IGJvb2xlYW4pID0+IHZvaWQgKHBpZWNlICYmIHBhcnRzLnB1c2goeyB0ZXh0OiBwaWVjZSwgaGl0IH0pKTtcbiAgbGV0IGF0ID0gZnJvbTtcbiAgZm9yIChjb25zdCBbYSwgYl0gb2YgcmFuZ2VzKSB7XG4gICAgaWYgKGEgPj0gdG8pIGJyZWFrO1xuICAgIGFkZCh0ZXh0LnNsaWNlKGF0LCBhKSwgZmFsc2UpO1xuICAgIGFkZCh0ZXh0LnNsaWNlKGEsIE1hdGgubWluKGIsIHRvKSksIHRydWUpO1xuICAgIGF0ID0gTWF0aC5taW4oYiwgdG8pO1xuICB9XG4gIGFkZCh0ZXh0LnNsaWNlKGF0LCB0byksIGZhbHNlKTtcbiAgcmV0dXJuIHBhcnRzO1xufVxuXG4vKiogVGhlIHN0YXJ0IG9mIHRoZSBmaXJzdCB3aG9sZSB3b3JkIGF0IG9yIGFmdGVyIGBmcm9tYCwgb3IgYGZyb21gIHdoZW4gdGhlcmUgaXMgbm9uZSBiZWZvcmUgdGhlIG1hdGNoLiAqL1xuZnVuY3Rpb24gd29yZFN0YXJ0KGxpbmU6IHN0cmluZywgZnJvbTogbnVtYmVyLCBtYXRjaDogbnVtYmVyKTogbnVtYmVyIHtcbiAgaWYgKGZyb20gPT09IDAgfHwgL1xccy8udGVzdChsaW5lW2Zyb20gLSAxXSkpIHJldHVybiBmcm9tO1xuICBjb25zdCBzcGFjZSA9IGxpbmUuc2xpY2UoZnJvbSwgbWF0Y2gpLnNlYXJjaCgvXFxzLyk7XG4gIHJldHVybiBzcGFjZSA8IDAgPyBmcm9tIDogZnJvbSArIHNwYWNlICsgMTtcbn1cbiIsICIvLyBXaGF0IHdhcyBzYWlkIGluIGEgc2Vzc2lvbiwgaW4gdGhlIHJlc3VsdHM6IGl0cyBtYXRjaGluZyBsaW5lcywgYW5kIHRoZSB3aG9sZSBtZXNzYWdlIGluIHRoZWlyIHBsYWNlIG9uY2Ugb25lIGlzIGNsaWNrZWQuXG5pbXBvcnQgeyBLZXltYXAsIHNldEljb24sIHNldFRvb2x0aXAsIHR5cGUgUGFuZVR5cGUgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGJsb2NrcyB9IGZyb20gJy4vbWVzc2FnZSc7XG5pbXBvcnQgdHlwZSB7IFBhcnQgfSBmcm9tICcuL3F1ZXJ5JztcbmltcG9ydCB0eXBlIHsgU2FpZEhpdCB9IGZyb20gJy4vc2VhcmNoJztcbmltcG9ydCB0eXBlIHsgTWVzc2FnZSB9IGZyb20gJy4vdHJhbnNjcmlwdCc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2FpZE9wdGlvbnMge1xuICAvKiogSG93IG1hbnkgb2YgaXRzIGxpbmVzIHRvIGRyYXcuICovXG4gIG1heDogbnVtYmVyO1xuICBvcGVuOiBib29sZWFuO1xuICBvblRvZ2dsZTogKG9wZW46IGJvb2xlYW4pID0+IHZvaWQ7XG4gIC8qKiBDdXRzIGEgdGV4dCBhdCB0aGUgbWF0Y2hlcy4gKi9cbiAgbWFyazogKHRleHQ6IHN0cmluZykgPT4gUGFydFtdO1xuICBvcGVuTm90ZTogKHBhbmU6IFBhbmVUeXBlIHwgYm9vbGVhbikgPT4gdm9pZDtcbiAgLyoqIExlZnQgb3V0IHdoZW4gdGhlIHNlc3Npb24gY2Fubm90IGJlIHJlc3VtZWQuICovXG4gIHJlc3VtZT86ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBkcmF3UGFydHMocGFyZW50OiBIVE1MRWxlbWVudCwgcGFydHM6IFBhcnRbXSk6IHZvaWQge1xuICBmb3IgKGNvbnN0IHBhcnQgb2YgcGFydHMpIHtcbiAgICBpZiAocGFydC5oaXQpIHBhcmVudC5jcmVhdGVFbCgnbWFyaycsIHsgdGV4dDogcGFydC50ZXh0IH0pO1xuICAgIGVsc2UgcGFyZW50LmFwcGVuZFRleHQocGFydC50ZXh0KTtcbiAgfVxufVxuXG4vKiogQ2FsbHMgYHJ1bmAgZm9yIGEgY2xpY2ssIEVudGVyIG9yIFNwYWNlIG9uIGBlbGAgaXRzZWxmLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG9uUHJlc3MoZWw6IEhUTUxFbGVtZW50LCBydW46IChldnQ6IE1vdXNlRXZlbnQgfCBLZXlib2FyZEV2ZW50KSA9PiB2b2lkKTogdm9pZCB7XG4gIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgcnVuKTtcbiAgZWwuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChldnQpID0+IHtcbiAgICBpZiAoZXZ0LnRhcmdldCAhPT0gZWwgfHwgKGV2dC5rZXkgIT09ICdFbnRlcicgJiYgZXZ0LmtleSAhPT0gJyAnKSkgcmV0dXJuO1xuICAgIGV2dC5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIHJ1bihldnQpO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gZHJhd1dobyhwYXJlbnQ6IEhUTUxFbGVtZW50LCB3aG86IE1lc3NhZ2VbJ3dobyddKTogdm9pZCB7XG4gIGNvbnN0IGxhYmVsID0gd2hvID09PSAneW91JyA/ICdZb3UnIDogJ0FnZW50JztcbiAgY29uc3QgZWwgPSBwYXJlbnQuY3JlYXRlU3Bhbih7IGNsczogJ3NlYXJjaC12aWV3LXdobycsIGF0dHI6IHsgcm9sZTogJ2ltZycgfSB9KTtcbiAgc2V0SWNvbihlbCwgd2hvID09PSAneW91JyA/ICd1c2VyJyA6ICdib3QnKTtcbiAgc2V0VG9vbHRpcChlbCwgbGFiZWwpO1xufVxuXG4vKiogXCIxMiBEZWNlbWJlciwgMTY6NDJcIiwgaW4gdGhlIHVzZXIncyBvd24gd2F5IG9mIHdyaXRpbmcgZGF0ZXM7IHRoZSB5ZWFyIG9ubHkgd2hlbiBpdCBpcyBhbm90aGVyIG9uZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiB3aGVuKGF0OiBzdHJpbmcsIG5vdyA9IG5ldyBEYXRlKCksIGxvY2FsZT86IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGRhdGUgPSBuZXcgRGF0ZShhdCk7XG4gIGlmIChOdW1iZXIuaXNOYU4oZGF0ZS5nZXRUaW1lKCkpKSByZXR1cm4gJyc7XG4gIGNvbnN0IHllYXIgPSBkYXRlLmdldEZ1bGxZZWFyKCkgPT09IG5vdy5nZXRGdWxsWWVhcigpID8gdW5kZWZpbmVkIDogJ251bWVyaWMnO1xuICByZXR1cm4gZGF0ZS50b0xvY2FsZVN0cmluZyhsb2NhbGUsIHsgZGF5OiAnbnVtZXJpYycsIG1vbnRoOiAnbG9uZycsIHllYXIsIGhvdXI6ICdudW1lcmljJywgbWludXRlOiAnMi1kaWdpdCcgfSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBkcmF3U2FpZChwYXJlbnQ6IEhUTUxFbGVtZW50LCB7IG1lc3NhZ2UsIGxpbmVzIH06IFNhaWRIaXQsIG86IFNhaWRPcHRpb25zKTogdm9pZCB7XG4gIGNvbnN0IGVsID0gcGFyZW50LmNyZWF0ZURpdigpO1xuICBjb25zdCBkcmF3ID0gKG9wZW46IGJvb2xlYW4sIGxpbmUgPSAwKSA9PiB7XG4gICAgZWwuZW1wdHkoKTtcbiAgICBpZiAob3BlbikgcmV0dXJuIGRyYXdNZXNzYWdlKGVsLCBtZXNzYWdlLCBvLCAoKSA9PiB0b2dnbGUoZmFsc2UsIGxpbmUpKTtcbiAgICBsaW5lcy5zbGljZSgwLCBvLm1heCkuZm9yRWFjaCgoaGl0LCBpKSA9PiB7XG4gICAgICBjb25zdCByb3cgPSBlbC5jcmVhdGVEaXYoeyBjbHM6ICdzZWFyY2gtdmlldy1oaXQgaXMtc2FpZCcsIGF0dHI6IHsgcm9sZTogJ2J1dHRvbicsIHRhYmluZGV4OiAnMCcsICdhcmlhLWV4cGFuZGVkJzogJ2ZhbHNlJyB9IH0pO1xuICAgICAgZHJhd1dobyhyb3csIG1lc3NhZ2Uud2hvKTtcbiAgICAgIGRyYXdQYXJ0cyhyb3cuY3JlYXRlU3BhbigpLCBoaXQucGFydHMpO1xuICAgICAgb25QcmVzcyhyb3csICgpID0+IHRvZ2dsZSh0cnVlLCBpKSk7XG4gICAgfSk7XG4gICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgfTtcbiAgLyoqIFRoZSBrZXlib2FyZCBzdGF5cyB3aGVyZSBpdCB3YXM6IG9uIHRoZSBtZXNzYWdlLCBvciBiYWNrIG9uIHRoZSBsaW5lIGl0IGNhbWUgZnJvbS4gKi9cbiAgY29uc3QgdG9nZ2xlID0gKG9wZW46IGJvb2xlYW4sIGxpbmU6IG51bWJlcikgPT4ge1xuICAgIG8ub25Ub2dnbGUob3Blbik7XG4gICAgZHJhdyhvcGVuLCBsaW5lKTtcbiAgICBjb25zdCBzaG93biA9IGVsLmNoaWxkcmVuW29wZW4gPyAwIDogbGluZV0gYXMgSFRNTEVsZW1lbnQgfCB1bmRlZmluZWQ7XG4gICAgc2hvd24/LmZvY3VzKHsgcHJldmVudFNjcm9sbDogdHJ1ZSB9KTtcbiAgICAvLyBJdCBmaXRzIGluIHRoZSBwYW5lLCBzbyBpdHMgaWNvbnMgY29tZSBpbnRvIHZpZXcgd2l0aCBpdC5cbiAgICBzaG93bj8uc2Nyb2xsSW50b1ZpZXcoeyBibG9jazogJ25lYXJlc3QnIH0pO1xuICB9O1xuICBkcmF3KG8ub3Blbik7XG59XG5cbmZ1bmN0aW9uIGRyYXdNZXNzYWdlKHBhcmVudDogSFRNTEVsZW1lbnQsIG1lc3NhZ2U6IE1lc3NhZ2UsIG86IFNhaWRPcHRpb25zLCBmb2xkOiAoKSA9PiB2b2lkKTogdm9pZCB7XG4gIGNvbnN0IGVsID0gcGFyZW50LmNyZWF0ZURpdih7IGNsczogJ3NlYXJjaC12aWV3LW1lc3NhZ2UnLCBhdHRyOiB7IHJvbGU6ICdncm91cCcsIHRhYmluZGV4OiAnMCcgfSB9KTtcbiAgY29uc3QgdGV4dCA9IGVsLmNyZWF0ZURpdih7IGNsczogJ3NlYXJjaC12aWV3LW1lc3NhZ2UtdGV4dCcgfSk7XG4gIGZvciAoY29uc3QgYmxvY2sgb2YgYmxvY2tzKG1lc3NhZ2UudGV4dCkpIHtcbiAgICBjb25zdCBib2R5ID0gdGV4dC5jcmVhdGVFbChibG9jay5raW5kID09PSAnY29kZScgPyAncHJlJyA6ICdwJywgeyBjbHM6IGJsb2NrLmtpbmQgPT09ICdoZWFkaW5nJyA/ICdpcy1oZWFkaW5nJyA6IHVuZGVmaW5lZCB9KTtcbiAgICBmb3IgKGNvbnN0IHNwYW4gb2YgYmxvY2suc3BhbnMpIHtcbiAgICAgIGNvbnN0IGlubmVyID0gc3Bhbi5raW5kID09PSAndGV4dCcgPyBib2R5XG4gICAgICAgIDogc3Bhbi5raW5kID09PSAnbGluaycgPyBib2R5LmNyZWF0ZUVsKCdhJywgeyBjbHM6ICdleHRlcm5hbC1saW5rJywgaHJlZjogc3Bhbi5ocmVmLCBhdHRyOiB7IHRhcmdldDogJ19ibGFuaycsIHJlbDogJ25vb3BlbmVyJyB9IH0pXG4gICAgICAgICAgOiBib2R5LmNyZWF0ZUVsKHNwYW4ua2luZCk7XG4gICAgICBkcmF3UGFydHMoaW5uZXIsIG8ubWFyayhzcGFuLnRleHQpKTtcbiAgICB9XG4gIH1cbiAgY29uc3QgZm9vdCA9IGVsLmNyZWF0ZURpdih7IGNsczogJ3NlYXJjaC12aWV3LW1lc3NhZ2UtZm9vdCcgfSk7XG4gIGRyYXdXaG8oZm9vdCwgbWVzc2FnZS53aG8pO1xuICBmb290LmNyZWF0ZVNwYW4oeyBjbHM6ICdzZWFyY2gtdmlldy1tZXNzYWdlLXdoZW4nLCB0ZXh0OiB3aGVuKG1lc3NhZ2UuYXQpIH0pO1xuICB1aS5idXR0b24oZm9vdCwgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICdmaWxlLXRleHQnLCBsYWJlbDogJ09wZW4gc2Vzc2lvbiBub3RlJywgb25DbGljazogKGV2dCkgPT4gby5vcGVuTm90ZShLZXltYXAuaXNNb2RFdmVudChldnQpKSB9KTtcbiAgaWYgKG8ucmVzdW1lKSB1aS5idXR0b24oZm9vdCwgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICdwbGF5JywgbGFiZWw6ICdSZXN1bWUgc2Vzc2lvbicsIG9uQ2xpY2s6IG8ucmVzdW1lIH0pO1xuXG4gIG9uUHJlc3MoZWwsIChldnQpID0+IHtcbiAgICAvLyBBIGxpbmssIGFuIGljb24sIG9yIHRoZSBlbmQgb2Ygc2VsZWN0aW5nIHNvbWUgb2YgdGhlIHRleHQgaXMgbm90IGEgY2xpY2sgb24gdGhlIG1lc3NhZ2UuXG4gICAgaWYgKChldnQudGFyZ2V0IGFzIEhUTUxFbGVtZW50KS5jbG9zZXN0KCdhLCBidXR0b24sIC5jbGlja2FibGUtaWNvbicpKSByZXR1cm47XG4gICAgaWYgKGV2dC50eXBlID09PSAnY2xpY2snICYmICFlbC53aW4uZ2V0U2VsZWN0aW9uKCk/LmlzQ29sbGFwc2VkKSByZXR1cm47XG4gICAgZm9sZCgpO1xuICB9KTtcbiAgLy8gQSBsb25nIG1lc3NhZ2Ugc2Nyb2xscyBpbiBpdHMgb3duIGJveDogc3RhcnQgYXQgdGhlIGZpcnN0IG1hdGNoLlxuICBjb25zdCBmaXJzdCA9IHRleHQucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oJ21hcmsnKTtcbiAgaWYgKGZpcnN0ICYmIHRleHQuc2Nyb2xsSGVpZ2h0ID4gdGV4dC5jbGllbnRIZWlnaHQpIHtcbiAgICBjb25zdCBkb3duID0gZmlyc3QuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkudG9wIC0gdGV4dC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS50b3A7XG4gICAgaWYgKGRvd24gPiB0ZXh0LmNsaWVudEhlaWdodCAvIDIpIHRleHQuc2Nyb2xsVG9wID0gZG93biAtIHRleHQuY2xpZW50SGVpZ2h0IC8gMztcbiAgfVxufVxuIiwgIi8vIFRoZSB0ZXh0IG9mIGEgbWVzc2FnZSBhcyBibG9ja3MgdG8gZHJhdy4gUHVyZS4gSXQgaXMgbm90IGhhbmRlZCB0byBIZWxlbml0ZSdzIG5vdGUgcmVuZGVyZXI6IHRoYXQgcnVucyB3aGF0IGEgbm90ZSBtYXlcbi8vIGhvbGQgKHF1ZXJpZXMsIGVtYmVkcywgaW1hZ2VzIGZyb20gdGhlIHdlYiksIGFuZCBhbiBvbGQgbWVzc2FnZSBtdXN0IGRvIG5vdGhpbmcgd2hlbiBpdCBpcyBvcGVuZWQuXG5cbmV4cG9ydCBpbnRlcmZhY2UgU3BhbiB7XG4gIHRleHQ6IHN0cmluZztcbiAga2luZDogJ3RleHQnIHwgJ3N0cm9uZycgfCAnY29kZScgfCAnbGluayc7XG4gIGhyZWY/OiBzdHJpbmc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQmxvY2sge1xuICAvKiogYGNvZGVgIGtlZXBzIGl0cyBzcGFjZXMgYW5kIGlzIG5ldmVyIGZvcm1hdHRlZDogYSBjb2RlIGJsb2NrIG9yIGEgdGFibGUuICovXG4gIGtpbmQ6ICd0ZXh0JyB8ICdoZWFkaW5nJyB8ICdjb2RlJztcbiAgc3BhbnM6IFNwYW5bXTtcbn1cblxuY29uc3QgSU5MSU5FID0gLyhgKykoPyFgKShbXFxzXFxTXSo/W15gXSlcXDEoPyFgKXxcXCpcXCooPz1cXFMpKFtcXHNcXFNdKj9cXFMpXFwqXFwqfFxcWyhbXlxcXVxcbl0rKVxcXVxcKChodHRwcz86XFwvXFwvW15cXHMpXSspXFwpL2c7XG5cbmZ1bmN0aW9uIHNwYW5zKHRleHQ6IHN0cmluZyk6IFNwYW5bXSB7XG4gIGNvbnN0IG91dDogU3BhbltdID0gW107XG4gIGxldCBhdCA9IDA7XG4gIGZvciAoY29uc3QgbSBvZiB0ZXh0Lm1hdGNoQWxsKElOTElORSkpIHtcbiAgICBpZiAobS5pbmRleCA+IGF0KSBvdXQucHVzaCh7IGtpbmQ6ICd0ZXh0JywgdGV4dDogdGV4dC5zbGljZShhdCwgbS5pbmRleCkgfSk7XG4gICAgaWYgKG1bMV0pIG91dC5wdXNoKHsga2luZDogJ2NvZGUnLCB0ZXh0OiBtWzJdIH0pO1xuICAgIGVsc2UgaWYgKG1bM10pIG91dC5wdXNoKHsga2luZDogJ3N0cm9uZycsIHRleHQ6IG1bM10ucmVwbGFjZSgvYC9nLCAnJykgfSk7XG4gICAgZWxzZSBvdXQucHVzaCh7IGtpbmQ6ICdsaW5rJywgdGV4dDogbVs0XS5yZXBsYWNlKC9gL2csICcnKSwgaHJlZjogbVs1XSB9KTtcbiAgICBhdCA9IG0uaW5kZXggKyBtWzBdLmxlbmd0aDtcbiAgfVxuICBpZiAoYXQgPCB0ZXh0Lmxlbmd0aCkgb3V0LnB1c2goeyBraW5kOiAndGV4dCcsIHRleHQ6IHRleHQuc2xpY2UoYXQpIH0pO1xuICByZXR1cm4gb3V0O1xufVxuXG4vKiogUGFyYWdyYXBocywgaGVhZGluZ3MsIGNvZGUgYmxvY2tzIGFuZCB0YWJsZXMsIHdpdGggYm9sZCwgY29kZSBhbmQgbGlua3MgaW4gdGhlbS4gVGhlIHJlc3Qgc3RheXMgYXMgaXQgd2FzIHR5cGVkLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGJsb2Nrcyh0ZXh0OiBzdHJpbmcpOiBCbG9ja1tdIHtcbiAgY29uc3Qgb3V0OiBCbG9ja1tdID0gW107XG4gIGxldCBsaW5lczogc3RyaW5nW10gPSBbXTtcbiAgbGV0IHRhYmxlID0gZmFsc2U7XG4gIGNvbnN0IGZsdXNoID0gKCkgPT4ge1xuICAgIGNvbnN0IGJvZHkgPSBsaW5lcy5qb2luKCdcXG4nKTtcbiAgICBpZiAoYm9keS50cmltKCkpIG91dC5wdXNoKHRhYmxlID8geyBraW5kOiAnY29kZScsIHNwYW5zOiBbeyBraW5kOiAndGV4dCcsIHRleHQ6IGJvZHkgfV0gfSA6IHsga2luZDogJ3RleHQnLCBzcGFuczogc3BhbnMoYm9keSkgfSk7XG4gICAgbGluZXMgPSBbXTtcbiAgICB0YWJsZSA9IGZhbHNlO1xuICB9O1xuICBjb25zdCBhbGwgPSB0ZXh0LnNwbGl0KC9cXHI/XFxuLyk7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgYWxsLmxlbmd0aDsgaSsrKSB7XG4gICAgY29uc3QgbGluZSA9IGFsbFtpXTtcbiAgICBjb25zdCBmZW5jZSA9IC9eXFxzKihgezMsfXx+ezMsfSkvLmV4ZWMobGluZSk/LlsxXTtcbiAgICBjb25zdCBoZWFkaW5nID0gL14jezEsNn1cXHMrKC4rKSQvLmV4ZWMobGluZSk7XG4gICAgY29uc3Qgcm93ID0gL15cXHMqXFx8LipcXHxcXHMqJC8udGVzdChsaW5lKTtcbiAgICBpZiAoZmVuY2UpIHtcbiAgICAgIGZsdXNoKCk7XG4gICAgICBjb25zdCBjb2RlOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgd2hpbGUgKCsraSA8IGFsbC5sZW5ndGggJiYgIWFsbFtpXS50cmltU3RhcnQoKS5zdGFydHNXaXRoKGZlbmNlKSkgY29kZS5wdXNoKGFsbFtpXSk7XG4gICAgICBpZiAoY29kZS5sZW5ndGgpIG91dC5wdXNoKHsga2luZDogJ2NvZGUnLCBzcGFuczogW3sga2luZDogJ3RleHQnLCB0ZXh0OiBjb2RlLmpvaW4oJ1xcbicpIH1dIH0pO1xuICAgIH0gZWxzZSBpZiAoaGVhZGluZykge1xuICAgICAgZmx1c2goKTtcbiAgICAgIG91dC5wdXNoKHsga2luZDogJ2hlYWRpbmcnLCBzcGFuczogc3BhbnMoaGVhZGluZ1sxXSkgfSk7XG4gICAgfSBlbHNlIGlmICghbGluZS50cmltKCkpIGZsdXNoKCk7XG4gICAgZWxzZSB7XG4gICAgICBpZiAocm93ICE9PSB0YWJsZSkgZmx1c2goKTtcbiAgICAgIHRhYmxlID0gcm93O1xuICAgICAgbGluZXMucHVzaChsaW5lKTtcbiAgICB9XG4gIH1cbiAgZmx1c2goKTtcbiAgcmV0dXJuIG91dDtcbn1cbiIsICIvLyBPbmUgc2VhcmNoIG92ZXIgdGhlIG5vdGVzOiB3aGljaCBub3RlcywgaW4gd2hhdCBvcmRlciwgYW5kIGEgcnVuIHRoYXQgc3RvcHMgYXMgc29vbiBhcyBpdCBpcyBjYW5jZWxsZWQuIFB1cmUuXG5pbXBvcnQgeyBjb21waWxlLCB0eXBlIExpbmVIaXQsIHR5cGUgTWF0Y2hlciwgdHlwZSBRdWVyeSB9IGZyb20gJy4vcXVlcnknO1xuaW1wb3J0IHR5cGUgeyBNZXNzYWdlIH0gZnJvbSAnLi90cmFuc2NyaXB0JztcblxuLyoqIFdoZXJlIEhlbGVuaXRlIGtlZXBzIGFnZW50IHNlc3Npb25zLiAqL1xuZXhwb3J0IGNvbnN0IFNFU1NJT05TID0gJ0NoYXRzLyc7XG4vKiogQSBzZWFyY2ggc3RvcHMgaGVyZTogcGFzdCBpdCwgYW5vdGhlciB3b3JkIGhlbHBzIG1vcmUgdGhhbiBtb3JlIG5vdGVzLiAqL1xuZXhwb3J0IGNvbnN0IE1BWF9OT1RFUyA9IDIwMDtcbi8qKiBIb3cgbWFueSBzZXNzaW9ucywgdGhlIG5ld2VzdCBmaXJzdCwgaGF2ZSB0aGVpciBjb252ZXJzYXRpb24gcmVhZCBhcyB3ZWxsIGFzIHRoZWlyIG5vdGUuICovXG5leHBvcnQgY29uc3QgTUFYX0NPTlZFUlNBVElPTlMgPSA1MDA7XG4vKiogTm90ZXMgcmVhZCB0b2dldGhlci4gKi9cbmNvbnN0IEJBVENIID0gMTY7XG4vKiogTG9uZ2VzdCBzdHJldGNoIG9mIHdvcmsgYmVmb3JlIHRoZSB3aW5kb3cgZ2V0cyBhIHR1cm4sIGluIG1zLiAqL1xuY29uc3QgU0xJQ0UgPSAxMjtcblxuZXhwb3J0IGludGVyZmFjZSBOb3RlIHtcbiAgcGF0aDogc3RyaW5nO1xuICBzdGF0OiB7IG10aW1lOiBudW1iZXIgfTtcbn1cblxuLyoqIEEgbWVzc2FnZSBvZiBhIHNlc3Npb24ncyBjb252ZXJzYXRpb24sIGFuZCBpdHMgbGluZXMgdGhhdCBtYXRjaC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2FpZEhpdCB7XG4gIG1lc3NhZ2U6IE1lc3NhZ2U7XG4gIGxpbmVzOiBMaW5lSGl0W107XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTm90ZUhpdDxOIGV4dGVuZHMgTm90ZSA9IE5vdGU+IHtcbiAgbm90ZTogTjtcbiAgbGluZXM6IExpbmVIaXRbXTtcbiAgLyoqIFdoYXQgd2FzIHNhaWQgaW4gdGhlIHNlc3Npb24sIGZvciBhIHNlc3Npb24gbm90ZS4gKi9cbiAgc2FpZDogU2FpZEhpdFtdO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIE91dGNvbWUge1xuICAvKiogSXQgc3RvcHBlZCBhdCB0aGUgbGltaXQsIHNvIG1vcmUgbm90ZXMgbWF5IG1hdGNoLiAqL1xuICBsaW1pdGVkOiBib29sZWFuO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFJ1bk9wdGlvbnM8TiBleHRlbmRzIE5vdGU+IHtcbiAgbm90ZXM6IE5bXTtcbiAgcXVlcnk6IFF1ZXJ5O1xuICByZWFkOiAobm90ZTogTikgPT4gUHJvbWlzZTxzdHJpbmc+O1xuICAvKiogV2hhdCB3YXMgc2FpZCBpbiB0aGUgc2Vzc2lvbiBhIG5vdGUgaXMgYWJvdXQ7IGVtcHR5IGZvciBhbnkgb3RoZXIgbm90ZS4gKi9cbiAgY29udmVyc2F0aW9uPzogKG5vdGU6IE4pID0+IFByb21pc2U8TWVzc2FnZVtdPjtcbiAgLyoqIENhbGxlZCB3aXRoIGVhY2ggZ3JvdXAgb2YgbWF0Y2hpbmcgbm90ZXMsIGluIG9yZGVyLiAqL1xuICBvbkhpdHM6IChoaXRzOiBOb3RlSGl0PE4+W10pID0+IHZvaWQ7XG4gIHNpZ25hbDogQWJvcnRTaWduYWw7XG4gIGxpbWl0PzogbnVtYmVyO1xufVxuXG5leHBvcnQgY29uc3QgaXNTZXNzaW9uID0gKG5vdGU6IHsgcGF0aDogc3RyaW5nIH0pOiBib29sZWFuID0+IG5vdGUucGF0aC5zdGFydHNXaXRoKFNFU1NJT05TKTtcblxuLyoqIFRoZSBub3RlcyB0byBzZWFyY2gsIHRoZSBsYXN0IGNoYW5nZWQgZmlyc3QuICovXG5leHBvcnQgZnVuY3Rpb24gcGlja05vdGVzPE4gZXh0ZW5kcyBOb3RlPihub3RlczogTltdLCBzZXNzaW9uczogYm9vbGVhbik6IE5bXSB7XG4gIHJldHVybiBub3Rlcy5maWx0ZXIoKG4pID0+IHNlc3Npb25zIHx8ICFpc1Nlc3Npb24obikpLnNvcnQoKGEsIGIpID0+IGIuc3RhdC5tdGltZSAtIGEuc3RhdC5tdGltZSk7XG59XG5cbi8qKiBIb3cgbWFueSBsaW5lcyBtYXRjaGVkLiAqL1xuZXhwb3J0IGNvbnN0IG1hdGNoZXMgPSAoaGl0OiBOb3RlSGl0KTogbnVtYmVyID0+IGhpdC5zYWlkLnJlZHVjZSgobiwgcykgPT4gbiArIHMubGluZXMubGVuZ3RoLCBoaXQubGluZXMubGVuZ3RoKTtcblxuLyoqIEEgbGluZSB3aXRob3V0IGl0cyBxdW90ZSBtYXJrcyBhbmQgZXh0cmEgc3BhY2VzOiBhIHNlc3Npb24gbm90ZSBxdW90ZXMgeW91ciBmaXJzdCBwcm9tcHQuICovXG5jb25zdCBwbGFpbiA9IChsaW5lOiBzdHJpbmcpID0+IGxpbmUucmVwbGFjZSgvXltcXHM+XSsvLCAnJykudHJpbSgpLnJlcGxhY2UoL1xccysvZywgJyAnKTtcblxuLyoqIFNlYXJjaGVzIGEgbm90ZSBhbmQgaXRzIGNvbnZlcnNhdGlvbiBhcyBvbmUgdGV4dDogYSB3b3JkIG1heSBiZSBpbiBlaXRoZXIuIE51bGwgd2hlbiBhIHdvcmQgaXMgaW4gbmVpdGhlci4gKi9cbmV4cG9ydCBmdW5jdGlvbiBmaW5kKG1hdGNoOiBNYXRjaGVyLCB0ZXh0OiBzdHJpbmcsIGNvbnZlcnNhdGlvbjogTWVzc2FnZVtdKTogUGljazxOb3RlSGl0LCAnbGluZXMnIHwgJ3NhaWQnPiB8IG51bGwge1xuICBsZXQgbWlzc2luZyA9IG1hdGNoLm1pc3NpbmcodGV4dCk7XG4gIGZvciAoY29uc3QgbSBvZiBjb252ZXJzYXRpb24pIHtcbiAgICBpZiAoIW1pc3NpbmcubGVuZ3RoKSBicmVhaztcbiAgICBtaXNzaW5nID0gbWF0Y2gubWlzc2luZyhtLnRleHQsIG1pc3NpbmcpO1xuICB9XG4gIGlmIChtaXNzaW5nLmxlbmd0aCkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IGxpbmVzID0gbWF0Y2gubGluZXModGV4dCk7XG4gIGlmICghY29udmVyc2F0aW9uLmxlbmd0aCkgcmV0dXJuIGxpbmVzLmxlbmd0aCA/IHsgbGluZXMsIHNhaWQ6IFtdIH0gOiBudWxsO1xuICAvLyBUaGUgc2FtZSB3b3JkcyBpbiB0aGUgbm90ZSBhbmQgdGhlIGNvbnZlcnNhdGlvbiBzaG93IG9uY2UsIGFzIHRoZSBub3RlJ3MgbGluZS5cbiAgY29uc3QgaW5Ob3RlID0gdGV4dC5zcGxpdCgvXFxyP1xcbi8pO1xuICBjb25zdCBzaG93biA9IG5ldyBTZXQobGluZXMubWFwKChsKSA9PiBwbGFpbihpbk5vdGVbbC5saW5lXSkpKTtcbiAgY29uc3Qgc2FpZDogU2FpZEhpdFtdID0gW107XG4gIGZvciAoY29uc3QgbWVzc2FnZSBvZiBjb252ZXJzYXRpb24pIHtcbiAgICBjb25zdCBhbGwgPSBtZXNzYWdlLnRleHQuc3BsaXQoL1xccj9cXG4vKTtcbiAgICBjb25zdCBvd24gPSBtYXRjaC5saW5lcyhtZXNzYWdlLnRleHQpLmZpbHRlcigobCkgPT4gIXNob3duLmhhcyhwbGFpbihhbGxbbC5saW5lXSkpKTtcbiAgICBpZiAob3duLmxlbmd0aCkgc2FpZC5wdXNoKHsgbWVzc2FnZSwgbGluZXM6IG93biB9KTtcbiAgfVxuICByZXR1cm4geyBsaW5lcywgc2FpZCB9O1xufVxuXG5jb25zdCBicmVhdGhlID0gKCkgPT4gbmV3IFByb21pc2U8dm9pZD4oKGRvbmUpID0+IHNldFRpbWVvdXQoZG9uZSwgMCkpO1xuXG4vKiogU2VhcmNoZXMgdGhlIG5vdGVzIGluIG9yZGVyLiBSZXNvbHZlcyBudWxsIHdoZW4gaXQgd2FzIGNhbmNlbGxlZDsgbm90aGluZyBpcyByZXBvcnRlZCBhZnRlciB0aGF0LiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJ1blNlYXJjaDxOIGV4dGVuZHMgTm90ZT4obzogUnVuT3B0aW9uczxOPik6IFByb21pc2U8T3V0Y29tZSB8IG51bGw+IHtcbiAgY29uc3QgbGltaXQgPSBvLmxpbWl0ID8/IE1BWF9OT1RFUztcbiAgY29uc3QgbWF0Y2ggPSBjb21waWxlKG8ucXVlcnkpO1xuICBsZXQgZm91bmQgPSAwO1xuICBsZXQgc2luY2UgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBvLm5vdGVzLmxlbmd0aDsgaSArPSBCQVRDSCkge1xuICAgIGNvbnN0IGJhdGNoID0gby5ub3Rlcy5zbGljZShpLCBpICsgQkFUQ0gpO1xuICAgIC8vIEEgbm90ZSBkZWxldGVkIG9yIHVucmVhZGFibGUgc2luY2UgdGhlIGxpc3Qgd2FzIG1hZGUgaXMgc2tpcHBlZCwgbm90IGFuIGVycm9yLlxuICAgIGNvbnN0IHRleHRzID0gYXdhaXQgUHJvbWlzZS5hbGwoYmF0Y2gubWFwKChuKSA9PiBQcm9taXNlLmFsbChbby5yZWFkKG4pLmNhdGNoKCgpID0+ICcnKSwgby5jb252ZXJzYXRpb24/LihuKS5jYXRjaCgoKSA9PiBbXSkgPz8gW11dKSkpO1xuICAgIGlmIChvLnNpZ25hbC5hYm9ydGVkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBoaXRzOiBOb3RlSGl0PE4+W10gPSBbXTtcbiAgICBsZXQgbGltaXRlZCA9IGZhbHNlO1xuICAgIGZvciAobGV0IGsgPSAwOyBrIDwgYmF0Y2gubGVuZ3RoOyBrKyspIHtcbiAgICAgIGlmIChwZXJmb3JtYW5jZS5ub3coKSAtIHNpbmNlID4gU0xJQ0UpIHtcbiAgICAgICAgYXdhaXQgYnJlYXRoZSgpO1xuICAgICAgICBpZiAoby5zaWduYWwuYWJvcnRlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHNpbmNlID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgICB9XG4gICAgICBjb25zdCBoaXQgPSBmaW5kKG1hdGNoLCAuLi50ZXh0c1trXSk7XG4gICAgICBpZiAoIWhpdCkgY29udGludWU7XG4gICAgICBpZiAoZm91bmQgPT09IGxpbWl0KSB7XG4gICAgICAgIGxpbWl0ZWQgPSB0cnVlO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICAgIGZvdW5kKys7XG4gICAgICBoaXRzLnB1c2goeyBub3RlOiBiYXRjaFtrXSwgLi4uaGl0IH0pO1xuICAgIH1cbiAgICBpZiAoaGl0cy5sZW5ndGgpIG8ub25IaXRzKGhpdHMpO1xuICAgIGlmIChsaW1pdGVkKSByZXR1cm4geyBsaW1pdGVkIH07XG4gIH1cbiAgcmV0dXJuIHsgbGltaXRlZDogZmFsc2UgfTtcbn1cblxuY29uc3QgY291bnQgPSAobjogbnVtYmVyLCBvbmU6IHN0cmluZywgbWFueTogc3RyaW5nKSA9PiBgJHtuLnRvTG9jYWxlU3RyaW5nKCdlbi1VUycpfSAke24gPT09IDEgPyBvbmUgOiBtYW55fWA7XG5cbi8qKiBTYWlkIHdoZW4gb2xkZXIgY29udmVyc2F0aW9ucyB3ZXJlIGxlZnQgb3V0LiAqL1xuZXhwb3J0IGNvbnN0IE9MREVSID0gYENvbnZlcnNhdGlvbnMgb2xkZXIgdGhhbiB0aGUgbmV3ZXN0ICR7TUFYX0NPTlZFUlNBVElPTlN9IHdlcmUgbm90IHNlYXJjaGVkLmA7XG5cbi8qKiBUaGUgbGluZSBvdmVyIHRoZSByZXN1bHRzLiBgb2xkZXJgOiB0aGVyZSBhcmUgbW9yZSBzZXNzaW9ucyB0aGFuIGhhdmUgdGhlaXIgY29udmVyc2F0aW9uIHJlYWQuICovXG5leHBvcnQgZnVuY3Rpb24gc3VtbWFyeShoaXRzOiBOb3RlSGl0W10sIGxpbWl0ZWQ6IGJvb2xlYW4sIG9sZGVyID0gZmFsc2UpOiBzdHJpbmcge1xuICBjb25zdCB0b3RhbCA9IGNvdW50KGhpdHMucmVkdWNlKChuLCBoKSA9PiBuICsgbWF0Y2hlcyhoKSwgMCksICdtYXRjaCcsICdtYXRjaGVzJyk7XG4gIGlmIChsaW1pdGVkKSByZXR1cm4gYCR7dG90YWx9LiBTdG9wcGVkIGF0ICR7Y291bnQoaGl0cy5sZW5ndGgsICdub3RlJywgJ25vdGVzJyl9OiBhZGQgYSB3b3JkIHRvIG5hcnJvdyBpdC5gO1xuICByZXR1cm4gYCR7dG90YWx9IGluICR7Y291bnQoaGl0cy5sZW5ndGgsICdub3RlJywgJ25vdGVzJyl9JHtvbGRlciA/IGAuICR7T0xERVJ9YCA6ICcnfWA7XG59XG5cbi8qKiBXaGF0IHRvIHNheSB3aGVuIG5vdGhpbmcgbWF0Y2hlZC4gYHNraXBwZWRgOiB0aGVyZSBhcmUgYWdlbnQgc2Vzc2lvbnMgYW5kIHRoZXkgd2VyZSBsZWZ0IG91dC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBub3RoaW5nRm91bmQocXVlcnk6IFF1ZXJ5LCBza2lwcGVkOiBib29sZWFuLCBvbGRlciA9IGZhbHNlKTogc3RyaW5nIHtcbiAgY29uc3Qgd29yZHMgPSBxdWVyeS50ZXJtcy5tYXAoKHQpID0+IGBcdTIwMUMke3R9XHUyMDFEYCkuam9pbignIGFuZCAnKTtcbiAgcmV0dXJuIGBObyBub3RlIGNvbnRhaW5zICR7d29yZHN9LiR7c2tpcHBlZCA/ICcgQWdlbnQgc2Vzc2lvbnMgd2VyZSBub3Qgc2VhcmNoZWQuJyA6ICcnfSR7b2xkZXIgPyBgICR7T0xERVJ9YCA6ICcnfWA7XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFFQSxJQUFBQSxtQkFBdUQ7QUFDdkQsSUFBQUMsbUJBQW1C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QU8sTUFBTSxDQUFDLEVBQUcsUUFBTztBQUN6SCxRQUFJLE9BQU8sS0FBSyxTQUFTLEdBQUcsa0JBQWtCLFdBQVksUUFBTztBQUNqRSxXQUFPLE1BQU07QUFDWCxjQUFRLFFBQVEsS0FBSyxTQUFTLEdBQUcsZ0JBQWdCLElBQUksRUFBRSxVQUFVLEtBQUssS0FBSyxDQUFDLENBQUMsRUFBRSxNQUFNLENBQUMsTUFBZTtBQUNuRyw0QkFBRyxPQUFPLGlDQUFpQyxhQUFhLFFBQVEsRUFBRSxVQUFVLE9BQU8sQ0FBQyxDQUFDLElBQUksRUFBRSxNQUFNLFFBQVEsQ0FBQztBQUFBLE1BQzVHLENBQUM7QUFBQSxJQUNIO0FBQUEsRUFDRjtBQUFBLEVBRUEsTUFBTSxZQUFZLElBQTRCO0FBQzVDLFNBQUssV0FBVztBQUNoQixlQUFXLFFBQVEsS0FBSyxJQUFJLFVBQVUsZ0JBQWdCLFNBQVMsRUFBRyxLQUFJLEtBQUssZ0JBQWdCLFdBQVksTUFBSyxLQUFLLFFBQVE7QUFDekgsVUFBTSxLQUFLLFNBQVMsRUFBRSxVQUFVLEdBQUcsQ0FBQztBQUFBLEVBQ3RDO0FBQ0Y7IiwKICAibmFtZXMiOiBbImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJib2R5Il0KfQo=
