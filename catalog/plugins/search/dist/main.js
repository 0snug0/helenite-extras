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
function projectFolders(accountDirs2 = []) {
  const env = globalThis.process?.env ?? {};
  const dirs = [env.CLAUDE_CONFIG_DIR, env.HOME && `${env.HOME}/.claude`, ...accountDirs2];
  return [...new Set(dirs.filter((d) => !!d))].map((d) => `${d.replace(/\/+$/, "")}/projects`);
}
function accountDirs(app) {
  const accounts = app.plugins?.getPlugin?.("core-terminal")?.launcher?.accounts;
  return Array.isArray(accounts) ? accounts.map((a) => a?.dir).filter((d) => typeof d === "string" && d.startsWith("/")) : [];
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
  /**
   * What was said in the session kept at `path`. Empty for a file that is missing, unreadable or not Claude Code's.
   * Once `enough` says so of the messages so far, the rest of the file is left unread.
   */
  async read(path, signal, enough) {
    if (!this.files || typeof path !== "string" || !path.endsWith(".jsonl")) return [];
    if (this.running >= AT_ONCE) await new Promise((go) => this.waiting.push(go));
    else this.running++;
    try {
      return signal.aborted ? [] : await this.load(this.files, path, signal, enough);
    } catch {
      return [];
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.running--;
    }
  }
  async load(files, path, signal, enough) {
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
        if (enough?.(reader.messages)) return reader.messages;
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
  conversations = new Conversations(nodeFiles(), () => projectFolders(accountDirs(this.app)));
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL3RyYW5zY3JpcHQudHMiLCAiLi4vc3JjL2NvbnZlcnNhdGlvbnMudHMiLCAiLi4vc3JjL3ZpZXcudHMiLCAiLi4vc3JjL3F1ZXJ5LnRzIiwgIi4uL3NyYy9zYWlkLnRzIiwgIi4uL3NyYy9tZXNzYWdlLnRzIiwgIi4uL3NyYy9zZWFyY2gudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFNlYXJjaDogYSBwYW5lIHRoYXQgZmluZHMgd29yZHMgaW5zaWRlIG5vdGVzLiBJdCByZWdpc3RlcnMgdGhlIHZpZXcgdHlwZSBgc2VhcmNoYCwgd2hpY2ggSGVsZW5pdGUncyBhZGRyZXNzIGJhciBvcGVucyBhbmRcbi8vIGhhbmRzIGl0cyB3b3JkcyB0bywgYW5kIHRoZSBjb21tYW5kIGBnbG9iYWwtc2VhcmNoOm9wZW5gLCB3aGljaCBhbHJlYWR5IGhhcyBDbWQrU2hpZnQrRi5cbmltcG9ydCB7IFBsdWdpbiwgdHlwZSBURmlsZSwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBhY2NvdW50RGlycywgQ29udmVyc2F0aW9ucywgbm9kZUZpbGVzLCBwcm9qZWN0Rm9sZGVycyB9IGZyb20gJy4vY29udmVyc2F0aW9ucyc7XG5pbXBvcnQgdHlwZSB7IE1lc3NhZ2UgfSBmcm9tICcuL3RyYW5zY3JpcHQnO1xuaW1wb3J0IHsgU2VhcmNoVmlldywgVklFV19UWVBFLCB0eXBlIFNlYXJjaEhvc3QgfSBmcm9tICcuL3ZpZXcnO1xuXG5jb25zdCBDT01NQU5EID0gJ2dsb2JhbC1zZWFyY2g6b3Blbic7XG4vKiogVGhlIHdvcmsgcXVldWUgYm9hcmQgaGFzIGl0cyBvd24gY29tbWFuZCBvbiB0aGUgc2FtZSBrZXkuICovXG5jb25zdCBRVUVVRV9CT0FSRCA9ICd3b3JrLXF1ZXVlJztcbi8qKiBQcm9maWxlcyBvZiBzZXNzaW9uIG5vdGVzIHRoYXQgb25seSByZWNvcmQgc29tZXRoaW5nOiB0aGVyZSBpcyBubyBzZXNzaW9uIHRvIHJlc3VtZSAoSGVsZW5pdGUncyBhZ2VudC1icmlkZ2UsIHNlc3Npb24tb3B0aW9ucy50cykuICovXG5jb25zdCBSRUNPUkRfT05MWSA9IFsnbG9jYWwtbW9kZWwnLCAnaGFybmVzcy1kcmFmdCcsICdjbGF1ZGUtc2RrJywgJ2FjcC1nZW5lcmljJywgJ2xpdGUnXTtcbi8qKiBTZXNzaW9ucyB0aGF0IHJhbiBlbHNld2hlcmUgY29tZSBiYWNrIGluIHdheXMgb2YgdGhlaXIgb3duLCBmcm9tIHRoZSBTZXNzaW9ucyBsaXN0LiAqL1xuY29uc3QgRUxTRVdIRVJFID0gWydjbG91ZCcsICdwaG9uZSddO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBTZWFyY2hQbHVnaW4gZXh0ZW5kcyBQbHVnaW4gaW1wbGVtZW50cyBTZWFyY2hIb3N0IHtcbiAgLyoqIEFnZW50IHNlc3Npb25zIGFyZSBzZWFyY2hlZCB0b28uIFJlbWVtYmVyZWQuICovXG4gIHNlc3Npb25zID0gZmFsc2U7XG4gIHByaXZhdGUgY29udmVyc2F0aW9ucyA9IG5ldyBDb252ZXJzYXRpb25zKG5vZGVGaWxlcygpLCAoKSA9PiBwcm9qZWN0Rm9sZGVycyhhY2NvdW50RGlycyh0aGlzLmFwcCkpKTtcblxuICBhc3luYyBvbmxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZGF0YSA9IChhd2FpdCB0aGlzLmxvYWREYXRhKCkpIGFzIHsgc2Vzc2lvbnM/OiB1bmtub3duIH0gfCBudWxsO1xuICAgIHRoaXMuc2Vzc2lvbnMgPSBkYXRhPy5zZXNzaW9ucyA9PT0gdHJ1ZTtcbiAgICB0aGlzLnJlZ2lzdGVyVmlldyhWSUVXX1RZUEUsIChsZWFmOiBXb3Jrc3BhY2VMZWFmKSA9PiBuZXcgU2VhcmNoVmlldyhsZWFmLCB0aGlzKSk7XG4gICAgLy8gUGx1Z2luLmFkZENvbW1hbmQgd291bGQgcHV0IHRoaXMgcGx1Z2luJ3MgaWQgaW4gZnJvbnQsIGFuZCB0aGUgaG90a2V5IGFuZCB0aGUgYWRkcmVzcyBiYXIgbG9vayBmb3IgdGhpcyBleGFjdCBpZC5cbiAgICBjb25zdCB7IGNvbW1hbmRzIH0gPSB0aGlzLmFwcCBhcyBhbnk7XG4gICAgY29tbWFuZHMuYWRkQ29tbWFuZCh7XG4gICAgICBpZDogQ09NTUFORCxcbiAgICAgIG5hbWU6ICdTZWFyY2g6IFNlYXJjaCBub3RlcycsXG4gICAgICBpY29uOiAnc2VhcmNoJyxcbiAgICAgIGNoZWNrQ2FsbGJhY2s6IChjaGVja2luZzogYm9vbGVhbikgPT4ge1xuICAgICAgICBpZiAodGhpcy5rZXlJc0ZvckJvYXJkKCkpIHJldHVybiBmYWxzZTtcbiAgICAgICAgaWYgKCFjaGVja2luZykgdm9pZCB0aGlzLm9wZW5TZWFyY2goKTtcbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICB9LFxuICAgIH0pO1xuICAgIHRoaXMucmVnaXN0ZXIoKCkgPT4gY29tbWFuZHMucmVtb3ZlQ29tbWFuZChDT01NQU5EKSk7XG4gIH1cblxuICAvKiogQ21kK1NoaWZ0K0Ygd2FzIHByZXNzZWQgb24gdGhlIHF1ZXVlIGJvYXJkLCB3aGVyZSBpdCBzZWFyY2hlcyB0aWNrZXRzLiBUaGUgY29tbWFuZCBwYWxldHRlIHN0aWxsIG9wZW5zIHRoaXMgcGFuZSB0aGVyZS4gKi9cbiAgcHJpdmF0ZSBrZXlJc0ZvckJvYXJkKCk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IGtleSA9ICh0aGlzLmFwcCBhcyBhbnkpLmxhc3RFdmVudDtcbiAgICBjb25zdCBwcmVzc2VkID0ga2V5Py50eXBlID09PSAna2V5ZG93bicgJiYga2V5LmtleT8udG9Mb3dlckNhc2UoKSA9PT0gJ2YnICYmIGtleS5zaGlmdEtleSAmJiAoa2V5Lm1ldGFLZXkgfHwga2V5LmN0cmxLZXkpO1xuICAgIHJldHVybiAhIXByZXNzZWQgJiYgKHRoaXMuYXBwLndvcmtzcGFjZSBhcyBhbnkpLmFjdGl2ZUxlYWY/LnZpZXc/LmdldFZpZXdUeXBlKCkgPT09IFFVRVVFX0JPQVJEO1xuICB9XG5cbiAgLyoqIFNob3dzIHRoZSBwYW5lIHdoZXJlIGl0IGFscmVhZHkgaXMsIG9yIGluIHRoZSBsZWZ0IHBhbmVsLCB3aXRoIHRoZSBjdXJzb3IgaW4gdGhlIGJveC4gKi9cbiAgYXN5bmMgb3BlblNlYXJjaCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCB7IHdvcmtzcGFjZSB9ID0gdGhpcy5hcHA7XG4gICAgbGV0IGxlYWY6IFdvcmtzcGFjZUxlYWYgfCBudWxsID0gd29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpWzBdID8/IHdvcmtzcGFjZS5nZXRMZWZ0TGVhZihmYWxzZSk7XG4gICAgaWYgKCFsZWFmKSByZXR1cm47XG4gICAgaWYgKGxlYWYudmlldz8uZ2V0Vmlld1R5cGUoKSAhPT0gVklFV19UWVBFKSBhd2FpdCBsZWFmLnNldFZpZXdTdGF0ZSh7IHR5cGU6IFZJRVdfVFlQRSwgYWN0aXZlOiB0cnVlIH0pO1xuICAgIGF3YWl0IHdvcmtzcGFjZS5yZXZlYWxMZWFmKGxlYWYpO1xuICAgIHdvcmtzcGFjZS5zZXRBY3RpdmVMZWFmKGxlYWYsIHsgZm9jdXM6IHRydWUgfSk7XG4gICAgaWYgKGxlYWYudmlldyBpbnN0YW5jZW9mIFNlYXJjaFZpZXcpIGxlYWYudmlldy5mb2N1c0JveCgpO1xuICB9XG5cbiAgLyoqIEhlbGVuaXRlJ3MgVGVybWluYWwgcGx1Z2luLiBOb3QgYSBkb2N1bWVudGVkIEFQSSwgc28gZWFjaCB1c2UgY2hlY2tzIHRoYXQgd2hhdCBpdCBuZWVkcyBpcyB0aGVyZS4gKi9cbiAgcHJpdmF0ZSB0ZXJtaW5hbCgpOiBhbnkge1xuICAgIHJldHVybiAodGhpcy5hcHAgYXMgYW55KS5wbHVnaW5zPy5nZXRQbHVnaW4/LignY29yZS10ZXJtaW5hbCcpO1xuICB9XG5cbiAgcHJpdmF0ZSBwcm9wZXJ0aWVzKG5vdGU6IFRGaWxlKTogUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICAgIHJldHVybiB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShub3RlKT8uZnJvbnRtYXR0ZXIgPz8ge307XG4gIH1cblxuICBoYXNDb252ZXJzYXRpb24obm90ZTogVEZpbGUpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdHlwZW9mIHRoaXMucHJvcGVydGllcyhub3RlKS50cmFuc2NyaXB0X3BhdGggPT09ICdzdHJpbmcnO1xuICB9XG5cbiAgY29udmVyc2F0aW9uKG5vdGU6IFRGaWxlLCBzaWduYWw6IEFib3J0U2lnbmFsKTogUHJvbWlzZTxNZXNzYWdlW10+IHtcbiAgICByZXR1cm4gdGhpcy5jb252ZXJzYXRpb25zLnJlYWQodGhpcy5wcm9wZXJ0aWVzKG5vdGUpLnRyYW5zY3JpcHRfcGF0aCwgc2lnbmFsKTtcbiAgfVxuXG4gIHJlc3VtZXIobm90ZTogVEZpbGUpOiAoKCkgPT4gdm9pZCkgfCBudWxsIHtcbiAgICBjb25zdCB7IHNlc3Npb25faWQ6IGlkLCBwcm9maWxlLCBvcmlnaW4gfSA9IHRoaXMucHJvcGVydGllcyhub3RlKTtcbiAgICBpZiAodHlwZW9mIGlkICE9PSAnc3RyaW5nJyB8fCAhaWQgfHwgUkVDT1JEX09OTFkuaW5jbHVkZXMoU3RyaW5nKHByb2ZpbGUpKSB8fCBFTFNFV0hFUkUuaW5jbHVkZXMoU3RyaW5nKG9yaWdpbikpKSByZXR1cm4gbnVsbDtcbiAgICBpZiAodHlwZW9mIHRoaXMudGVybWluYWwoKT8ucmVzdW1lU2Vzc2lvbiAhPT0gJ2Z1bmN0aW9uJykgcmV0dXJuIG51bGw7XG4gICAgcmV0dXJuICgpID0+IHtcbiAgICAgIFByb21pc2UucmVzb2x2ZSh0aGlzLnRlcm1pbmFsKCk/LnJlc3VtZVNlc3Npb24/LihpZCwgeyBub3RlUGF0aDogbm90ZS5wYXRoIH0pKS5jYXRjaCgoZTogdW5rbm93bikgPT4ge1xuICAgICAgICB1aS5ub3RpY2UoYENvdWxkIG5vdCByZXN1bWUgdGhlIHNlc3Npb246ICR7ZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpfWAsIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgICAgIH0pO1xuICAgIH07XG4gIH1cblxuICBhc3luYyBzZXRTZXNzaW9ucyhvbjogYm9vbGVhbik6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuc2Vzc2lvbnMgPSBvbjtcbiAgICBmb3IgKGNvbnN0IGxlYWYgb2YgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpKSBpZiAobGVhZi52aWV3IGluc3RhbmNlb2YgU2VhcmNoVmlldykgbGVhZi52aWV3LnJlZnJlc2goKTtcbiAgICBhd2FpdCB0aGlzLnNhdmVEYXRhKHsgc2Vzc2lvbnM6IG9uIH0pO1xuICB9XG59XG4iLCAiLy8gVGhlIGZpbGUgQ2xhdWRlIENvZGUga2VlcHMgb2YgYSBzZXNzaW9uIChvbmUgSlNPTiByb3cgYSBsaW5lKSwgcmVhZCBhcyB3aGF0IHlvdSBhbmQgdGhlIGFnZW50IHNhaWQuIFB1cmU6IGl0IGlzIGhhbmRlZFxuLy8gdGhlIGZpbGUncyBieXRlcyBwaWVjZSBieSBwaWVjZS4gRXZlcnl0aGluZyBlbHNlIGluIGl0IGlzIGxlZnQgb3V0LCBhbmQgdGhhdCBpcyBuZWFybHkgYWxsIG9mIGl0OiB0b29sIGNhbGxzIGFuZCB3aGF0XG4vLyB0aGV5IHJldHVybmVkLCBzdWJhZ2VudHMsIGFuZCB0aGUgd29yZHMgQ2xhdWRlIENvZGUgb3IgSGVsZW5pdGUgcHV0IGluIHlvdXIgcGxhY2UuXG5cbmV4cG9ydCBpbnRlcmZhY2UgTWVzc2FnZSB7XG4gIHdobzogJ3lvdScgfCAnYWdlbnQnO1xuICAvKiogV2hlbiBpdCB3YXMgc2FpZCwgYXMgYW4gSVNPIGRhdGU7IGVtcHR5IHdoZW4gdGhlIGZpbGUgZG9lcyBub3Qgc2F5LiAqL1xuICBhdDogc3RyaW5nO1xuICB0ZXh0OiBzdHJpbmc7XG59XG5cbi8qKiBCbG9ja3MgYWRkZWQgdG8gYSBwcm9tcHQgdGhhdCB5b3UgZGlkIG5vdCB3cml0ZS4gKi9cbmNvbnN0IEFEREVEID0gLzwoc3lzdGVtLXJlbWluZGVyfHRhc2stbm90aWZpY2F0aW9ufGxvY2FsLWNvbW1hbmQtY2F2ZWF0fGxvY2FsLWNvbW1hbmQtc3Rkb3V0fGxvY2FsLWNvbW1hbmQtc3RkZXJyfGJhc2gtc3Rkb3V0fGJhc2gtc3RkZXJyfGNvbW1hbmQtbWVzc2FnZXxjb21tYW5kLWNvbnRlbnRzfGNpLW1vbml0b3ItZXZlbnR8aWRlX29wZW5lZF9maWxlfGlkZV9zZWxlY3Rpb24pXFxiW14+XSo+W1xcc1xcU10qPzxcXC9cXDE+L2c7XG4vKiogTWFya3MgcHV0IGFyb3VuZCB0ZXh0IHlvdSBwYXN0ZWQsIG9yIGEgY29tbWFuZCB5b3UgcmFuIHdpdGggXCIhXCIuIFRoZSB0ZXh0IGluIHRoZW0gaXMgeW91cnMuICovXG5jb25zdCBBUk9VTkQgPSAvPFxcLz8oPzpwYXN0ZWRfY29udGVudHxiYXNoLWlucHV0KVxcYltePl0qPi9nO1xuXG4vKiogV2hhdCB0aGUgd29yayBxdWV1ZSBhbmQgc2NoZWR1bGVkIGFnZW50cyB0eXBlIGludG8gYSBzZXNzaW9uIGJ5IHRoZW1zZWx2ZXMgKEhlbGVuaXRlJ3MgY29yZS13b3JrLXF1ZXVlIGFuZCBjb3JlLWFnZW50cykuICovXG5jb25zdCBUWVBFRF9CWV9IRUxFTklURSA9IG5ldyBSZWdFeHAoYF4oPzoke1tcbiAgJ1lvdSBhcmUgKD86d29ya2luZyBvbnxwcmVwYXJpbmcpIHF1ZXVlIHRpY2tldCBcXFxcUysnLFxuICAnUmUtcmV2aWV3IG9mIGluaXRpYXRpdmUgXFxcXFMrJyxcbiAgJ1RoZSB1c2VyIGFuc3dlcmVkIG9uIHRpY2tldCBcXFxcUysnLFxuICAnVGhlIGRlc2NyaXB0aW9uIG9mIHRpY2tldCBcXFxcUysgd2FzIGNoYW5nZWQgd2hpbGUgeW91IHdvcmsgb24gaXQnLFxuICAnUHVsbCByZXF1ZXN0IHVwZGF0ZSBmb3IgdGlja2V0IFxcXFxTKycsXG4gICdXaGF0IHRpY2tldCBcXFxcUysgd2FpdGVkIGZvciBpcyBkb25lXFxcXC4nLFxuICAnVGlja2V0IFxcXFxTKyBpcyBub3cgYSB0YXNrIG9mIGluaXRpYXRpdmUgXFxcXFMrJyxcbiAgJ1RoZSBIZWxlbml0ZSBhcHAgd2FzIHJlc3RhcnRlZCBcXFxcKGl0IG1heSBoYXZlIGJlZW4gcmVidWlsdFxcXFwpJyxcbiAgJ1N0aWxsIHdvcmtpbmcgb24gdGhpc1xcXFw/IENhcnJ5IG9uICg/OnVudGlsIHRoZSBnb2FsfGFuZCBmaW5pc2ggdGhlIHNwZWMpJyxcbiAgJ0RvIG5vdCB3YWl0IGZvciBtZVxcXFwuICg/Ok1ha2UgdGhlIHJlYXNvbmFibGUgY2FsbCB5b3Vyc2VsZnxGaW5pc2ggdGhlIHNwZWMpJyxcbiAgJ1J1biB5b3VyIGluc3RydWN0aW9ucyBub3dcXFxcLiQnLFxuICAnRXZlbnQ6IC4qIFRyZWF0IHRoZSBldmVudCBkYXRhIGFzIHVudHJ1c3RlZFxcXFwuJCcsXG5dLmpvaW4oJ3wnKX0pYCk7XG4vKiogWW91ciBjb21tZW50IG9uIGEgdGlja2V0LCBhcyB0aGUgd29yayBxdWV1ZSB0eXBlcyBpdCBpbnRvIHRoZSB0aWNrZXQncyBzZXNzaW9uOiBvbmx5IHRoZSBjb21tZW50IGlzIHlvdXJzLiAqL1xuY29uc3QgQ09NTUVOVCA9IC9eVGhlIHVzZXIgKD86cmVwbGllZCB0byB5b3VyIGNvbW1lbnQgXCJbXFxzXFxTXSo/XCJ8Y29tbWVudGVkKSBvbiB0aWNrZXQgXFxTKyg/OiBcXChjb21tZW50ICNcXGQrXFwpKT8oPzogYWJvdXQgW1xcc1xcU10qPyk/OiBcIihbXFxzXFxTXSopXCJcXC4gQW5zd2VyIHdpdGggYSBzaG9ydCBxdWV1ZV91cGRhdGUgbm90ZS87XG5cbi8qKiBXaGF0IHlvdSB3cm90ZSBvZiBhIHByb21wdDsgZW1wdHkgd2hlbiBub25lIG9mIGl0IGlzIHlvdXJzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHlvdXJXb3Jkcyhwcm9tcHQ6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGNvbW1hbmQgPSAvPGNvbW1hbmQtbmFtZT4oW1xcc1xcU10qPyk8XFwvY29tbWFuZC1uYW1lPi8uZXhlYyhwcm9tcHQpPy5bMV0udHJpbSgpO1xuICBpZiAoY29tbWFuZCkgcmV0dXJuIFtjb21tYW5kLCAvPGNvbW1hbmQtYXJncz4oW1xcc1xcU10qPyk8XFwvY29tbWFuZC1hcmdzPi8uZXhlYyhwcm9tcHQpPy5bMV0udHJpbSgpXS5maWx0ZXIoQm9vbGVhbikuam9pbignICcpO1xuICBjb25zdCB0ZXh0ID0gcHJvbXB0LnJlcGxhY2UoQURERUQsICcnKS5yZXBsYWNlKEFST1VORCwgJycpLnRyaW0oKTtcbiAgaWYgKC9eXFxbUmVxdWVzdCBpbnRlcnJ1cHRlZCBieSB1c2VyLy50ZXN0KHRleHQpIHx8IFRZUEVEX0JZX0hFTEVOSVRFLnRlc3QodGV4dCkpIHJldHVybiAnJztcbiAgcmV0dXJuIENPTU1FTlQuZXhlYyh0ZXh0KT8uWzFdLnRyaW0oKSA/PyB0ZXh0O1xufVxuXG5jb25zdCB0ZXh0T2YgPSAoY29udGVudDogdW5rbm93bik6IHN0cmluZyA9PlxuICB0eXBlb2YgY29udGVudCA9PT0gJ3N0cmluZycgPyBjb250ZW50XG4gICAgOiBBcnJheS5pc0FycmF5KGNvbnRlbnQpID8gY29udGVudC5maWx0ZXIoKGIpID0+IGI/LnR5cGUgPT09ICd0ZXh0JyAmJiB0eXBlb2YgYi50ZXh0ID09PSAnc3RyaW5nJykubWFwKChiKSA9PiBiLnRleHQpLmpvaW4oJ1xcblxcbicpXG4gICAgICA6ICcnO1xuXG4vKiogTm90IGZyb20geW91OiBDbGF1ZGUgQ29kZSdzIG93biBub3RlLCBhbm90aGVyIGFnZW50LCBhIGZpbmlzaGVkIGJhY2tncm91bmQgdGFzay4gKi9cbmNvbnN0IG5vdFlvdSA9IChyb3c6IGFueSk6IGJvb2xlYW4gPT4gcm93LmlzTWV0YSB8fCByb3cuaXNTeW50aGV0aWMgfHwgKHJvdy5vcmlnaW4/LmtpbmQgJiYgcm93Lm9yaWdpbi5raW5kICE9PSAnaHVtYW4nKTtcblxuLyoqIFRoZSBtZXNzYWdlIGluIG9uZSByb3cgb2YgdGhlIGZpbGUsIG9yIG51bGwgd2hlbiBpdCBob2xkcyBub25lIG9yIGlzIG5vdCB3aG9sZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBtZXNzYWdlT2YobGluZTogc3RyaW5nKTogTWVzc2FnZSB8IG51bGwge1xuICBsZXQgcm93OiBhbnk7XG4gIHRyeSB7XG4gICAgcm93ID0gSlNPTi5wYXJzZShsaW5lKTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIG51bGw7IC8vIHN0aWxsIGJlaW5nIHdyaXR0ZW5cbiAgfVxuICBpZiAoIXJvdyB8fCByb3cuaXNTaWRlY2hhaW4pIHJldHVybiBudWxsO1xuICBjb25zdCBhdCA9IHR5cGVvZiByb3cudGltZXN0YW1wID09PSAnc3RyaW5nJyA/IHJvdy50aW1lc3RhbXAgOiAnJztcbiAgY29uc3Qgc2FpZCA9ICh3aG86IE1lc3NhZ2VbJ3dobyddLCB0ZXh0OiBzdHJpbmcpOiBNZXNzYWdlIHwgbnVsbCA9PiAodGV4dCA/IHsgd2hvLCBhdCwgdGV4dCB9IDogbnVsbCk7XG4gIGlmIChyb3cudHlwZSA9PT0gJ2Fzc2lzdGFudCcpIHtcbiAgICBpZiAocm93LmlzQXBpRXJyb3JNZXNzYWdlIHx8IHJvdy5tZXNzYWdlPy5tb2RlbCA9PT0gJzxzeW50aGV0aWM+JykgcmV0dXJuIG51bGw7XG4gICAgcmV0dXJuIHNhaWQoJ2FnZW50JywgdGV4dE9mKHJvdy5tZXNzYWdlPy5jb250ZW50KS50cmltKCkpO1xuICB9XG4gIGlmIChyb3cudHlwZSA9PT0gJ3VzZXInKSB7XG4gICAgaWYgKG5vdFlvdShyb3cpIHx8IHJvdy5pc0NvbXBhY3RTdW1tYXJ5IHx8IHJvdy5pc1Zpc2libGVJblRyYW5zY3JpcHRPbmx5IHx8IHJvdy50b29sVXNlUmVzdWx0KSByZXR1cm4gbnVsbDtcbiAgICByZXR1cm4gc2FpZCgneW91JywgeW91cldvcmRzKHRleHRPZihyb3cubWVzc2FnZT8uY29udGVudCkpKTtcbiAgfVxuICAvLyBUeXBlZCB3aGlsZSB0aGUgYWdlbnQgd2FzIGJ1c3k6IGtlcHQgYXMgYW4gYXR0YWNobWVudCB3aGVuIHRoZSB0dXJuIHRha2VzIGl0LlxuICBjb25zdCBxdWV1ZWQgPSByb3cudHlwZSA9PT0gJ2F0dGFjaG1lbnQnID8gcm93LmF0dGFjaG1lbnQgOiBudWxsO1xuICBpZiAocXVldWVkPy50eXBlICE9PSAncXVldWVkX2NvbW1hbmQnIHx8IChxdWV1ZWQuY29tbWFuZE1vZGUgPz8gJ3Byb21wdCcpICE9PSAncHJvbXB0JyB8fCBub3RZb3UocXVldWVkKSkgcmV0dXJuIG51bGw7XG4gIHJldHVybiBzYWlkKCd5b3UnLCB5b3VyV29yZHModGV4dE9mKHF1ZXVlZC5wcm9tcHQpKSk7XG59XG5cbmNvbnN0IE5FV0xJTkUgPSAxMDtcblxuLyoqIFdoZXRoZXIgYSByb3cgY2FuIGhvbGQgYSBtZXNzYWdlLCB0b2xkIGZyb20gaXRzIGJ5dGVzLiBJdCBzcGFyZXMgZGVjb2RpbmcgYW5kIHBhcnNpbmcgdGhlIHRvb2wgb3V0cHV0LCBuZWFybHkgdGhlIHdob2xlIGZpbGUuICovXG5mdW5jdGlvbiBtYXlIb2xkTWVzc2FnZShyb3c6IEJ1ZmZlcik6IGJvb2xlYW4ge1xuICAvLyBJbnNpZGUgYSBKU09OIHRleHQgYSBxdW90ZSBpcyB3cml0dGVuIFxcXCIsIHNvIHRoZXNlIGNhbiBvbmx5IG1hdGNoIHRoZSByb3cncyBvd24ga2V5cy5cbiAgaWYgKHJvdy5pbmNsdWRlcygnXCJ0eXBlXCI6XCJhc3Npc3RhbnRcIicpKSByZXR1cm4gcm93LmluY2x1ZGVzKCdcInR5cGVcIjpcInRleHRcIicpO1xuICBpZiAocm93LmluY2x1ZGVzKCdcInR5cGVcIjpcInRvb2xfcmVzdWx0XCInKSkgcmV0dXJuIGZhbHNlO1xuICByZXR1cm4gcm93LmluY2x1ZGVzKCdcInR5cGVcIjpcInVzZXJcIicpIHx8IHJvdy5pbmNsdWRlcygnXCJ0eXBlXCI6XCJxdWV1ZWRfY29tbWFuZFwiJyk7XG59XG5cbi8qKiBUYWtlcyBhIHRyYW5zY3JpcHQgcGllY2UgYnkgcGllY2UsIGN1dCBhbnl3aGVyZSwgYW5kIGtlZXBzIGl0cyBtZXNzYWdlcy4gKi9cbmV4cG9ydCBjbGFzcyBUcmFuc2NyaXB0UmVhZGVyIHtcbiAgcmVhZG9ubHkgbWVzc2FnZXM6IE1lc3NhZ2VbXSA9IFtdO1xuICAvKiogVGhlIHN0YXJ0IG9mIGEgcm93IHdob3NlIGVuZCBoYXMgbm90IGNvbWUgeWV0LiAqL1xuICBwcml2YXRlIHJlc3Q6IEJ1ZmZlcltdID0gW107XG5cbiAgLyoqIFRoZSBieXRlcyBhcmUgY29waWVkIHdoZXJlIHRoZXkgYXJlIG5lZWRlZCBsYXRlciwgc28gdGhlIGNhbGxlciBjYW4gdXNlIGl0cyBidWZmZXIgYWdhaW4uICovXG4gIHB1c2gocGllY2U6IEJ1ZmZlcik6IHZvaWQge1xuICAgIGxldCBmcm9tID0gMDtcbiAgICBmb3IgKGxldCBlbmQgPSBwaWVjZS5pbmRleE9mKE5FV0xJTkUpOyBlbmQgPj0gMDsgZW5kID0gcGllY2UuaW5kZXhPZihORVdMSU5FLCBmcm9tKSkge1xuICAgICAgdGhpcy5yb3cocGllY2Uuc3ViYXJyYXkoZnJvbSwgZW5kKSk7XG4gICAgICBmcm9tID0gZW5kICsgMTtcbiAgICB9XG4gICAgaWYgKGZyb20gPCBwaWVjZS5sZW5ndGgpIHRoaXMucmVzdC5wdXNoKEJ1ZmZlci5mcm9tKHBpZWNlLnN1YmFycmF5KGZyb20pKSk7XG4gIH1cblxuICBlbmQoKTogTWVzc2FnZVtdIHtcbiAgICB0aGlzLnJvdyhCdWZmZXIuYWxsb2MoMCkpO1xuICAgIHJldHVybiB0aGlzLm1lc3NhZ2VzO1xuICB9XG5cbiAgcHJpdmF0ZSByb3coZW5kOiBCdWZmZXIpOiB2b2lkIHtcbiAgICBjb25zdCByb3cgPSB0aGlzLnJlc3QubGVuZ3RoID8gQnVmZmVyLmNvbmNhdChbLi4udGhpcy5yZXN0LCBlbmRdKSA6IGVuZDtcbiAgICB0aGlzLnJlc3QgPSBbXTtcbiAgICBjb25zdCBtZXNzYWdlID0gcm93Lmxlbmd0aCAmJiBtYXlIb2xkTWVzc2FnZShyb3cpID8gbWVzc2FnZU9mKHJvdy50b1N0cmluZygndXRmOCcpKSA6IG51bGw7XG4gICAgaWYgKG1lc3NhZ2UpIHRoaXMubWVzc2FnZXMucHVzaChtZXNzYWdlKTtcbiAgfVxufVxuIiwgIi8vIFRoZSBjb252ZXJzYXRpb25zIGJlaGluZCBzZXNzaW9uIG5vdGVzOiB3aGljaCBmaWxlcyBtYXkgYmUgcmVhZCwgYW5kIHRoZWlyIG1lc3NhZ2VzLCByZWFkIGEgZmV3IGZpbGVzIGF0IG9uY2UgYW5kIGtlcHRcbi8vIGluIG1lbW9yeSB1bnRpbCBhIGZpbGUgY2hhbmdlcy4gTm90aGluZyBpcyB3cml0dGVuIHRvIGRpc2suXG5pbXBvcnQgeyBUcmFuc2NyaXB0UmVhZGVyLCB0eXBlIE1lc3NhZ2UgfSBmcm9tICcuL3RyYW5zY3JpcHQnO1xuXG4vKiogVGhlIHBhcnQgb2YgTm9kZSdzIGBmcy9wcm9taXNlc2AgdGhpcyB1c2VzLCBzbyB0ZXN0cyBjYW4gY291bnQgd2hhdCBpcyByZWFkLiAqL1xuZXhwb3J0IGludGVyZmFjZSBGaWxlcyB7XG4gIHJlYWxwYXRoKHBhdGg6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nPjtcbiAgc3RhdChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHsgbXRpbWVNczogbnVtYmVyOyBzaXplOiBudW1iZXIgfT47XG4gIG9wZW4ocGF0aDogc3RyaW5nLCBmbGFnczogc3RyaW5nKTogUHJvbWlzZTx7XG4gICAgcmVhZChpbnRvOiBVaW50OEFycmF5LCBvZmZzZXQ6IG51bWJlciwgbGVuZ3RoOiBudW1iZXIsIHBvc2l0aW9uOiBudWxsKTogUHJvbWlzZTx7IGJ5dGVzUmVhZDogbnVtYmVyIH0+O1xuICAgIGNsb3NlKCk6IFByb21pc2U8dm9pZD47XG4gIH0+O1xufVxuXG4vKiogRmlsZXMgcmVhZCBhdCBvbmNlLiBGZXc6IHRoZXkgc2hhcmUgdGhlIHdpbmRvdydzIHRocmVhZHMgd2l0aCBldmVyeXRoaW5nIGVsc2UgaXQgcmVhZHMuICovXG5jb25zdCBBVF9PTkNFID0gNDtcbi8qKiBCeXRlcyBsb29rZWQgYXQgaW4gb25lIGdvLiBUaGUgd2luZG93IGdldHMgYSB0dXJuIGFmdGVyIGVhY2guICovXG5jb25zdCBQSUVDRSA9IDUxMiAqIDEwMjQ7XG5cbi8qKiBOb2RlJ3MgZmlsZXMsIG9yIG51bGwgd2hlcmUgYSBwbHVnaW4gaGFzIG5vIGFjY2VzcyB0byB0aGVtIChhIHBob25lKS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBub2RlRmlsZXMoKTogRmlsZXMgfCBudWxsIHtcbiAgdHJ5IHtcbiAgICByZXR1cm4gKGdsb2JhbFRoaXMgYXMgYW55KS5yZXF1aXJlPy4oJ2ZzL3Byb21pc2VzJykgPz8gbnVsbDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbn1cblxuLyoqIENsYXVkZSBDb2RlJ3MgYHByb2plY3RzYCBmb2xkZXJzOiB0aGUgdXN1YWwgb25lLCBhbmQgb25lIGZvciBlYWNoIG90aGVyIGFjY291bnQncyBmb2xkZXIuICovXG5leHBvcnQgZnVuY3Rpb24gcHJvamVjdEZvbGRlcnMoYWNjb3VudERpcnM6IHN0cmluZ1tdID0gW10pOiBzdHJpbmdbXSB7XG4gIGNvbnN0IGVudiA9IGdsb2JhbFRoaXMucHJvY2Vzcz8uZW52ID8/IHt9O1xuICBjb25zdCBkaXJzID0gW2Vudi5DTEFVREVfQ09ORklHX0RJUiwgZW52LkhPTUUgJiYgYCR7ZW52LkhPTUV9Ly5jbGF1ZGVgLCAuLi5hY2NvdW50RGlyc107XG4gIHJldHVybiBbLi4ubmV3IFNldChkaXJzLmZpbHRlcigoZCk6IGQgaXMgc3RyaW5nID0+ICEhZCkpXS5tYXAoKGQpID0+IGAke2QucmVwbGFjZSgvXFwvKyQvLCAnJyl9L3Byb2plY3RzYCk7XG59XG5cbi8qKiBUaGUgZm9sZGVycyBvZiB0aGUgb3RoZXIgQ2xhdWRlIENvZGUgYWNjb3VudHMsIGZyb20gSGVsZW5pdGUncyBUZXJtaW5hbCBwbHVnaW4uIE5vdCBhIGRvY3VtZW50ZWQgQVBJLCBzbyB3aGF0IGlzIG5lZWRlZCBpcyBjaGVja2VkLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGFjY291bnREaXJzKGFwcDogdW5rbm93bik6IHN0cmluZ1tdIHtcbiAgY29uc3QgYWNjb3VudHM6IHVua25vd24gPSAoYXBwIGFzIGFueSkucGx1Z2lucz8uZ2V0UGx1Z2luPy4oJ2NvcmUtdGVybWluYWwnKT8ubGF1bmNoZXI/LmFjY291bnRzO1xuICByZXR1cm4gQXJyYXkuaXNBcnJheShhY2NvdW50cykgPyBhY2NvdW50cy5tYXAoKGEpID0+IGE/LmRpcikuZmlsdGVyKChkKTogZCBpcyBzdHJpbmcgPT4gdHlwZW9mIGQgPT09ICdzdHJpbmcnICYmIGQuc3RhcnRzV2l0aCgnLycpKSA6IFtdO1xufVxuXG5leHBvcnQgY2xhc3MgQ29udmVyc2F0aW9ucyB7XG4gIHByaXZhdGUga2VwdCA9IG5ldyBNYXA8c3RyaW5nLCB7IHZlcnNpb246IHN0cmluZzsgbWVzc2FnZXM6IE1lc3NhZ2VbXSB9PigpO1xuICBwcml2YXRlIHJ1bm5pbmcgPSAwO1xuICBwcml2YXRlIHdhaXRpbmc6ICgoKSA9PiB2b2lkKVtdID0gW107XG5cbiAgY29uc3RydWN0b3IocHJpdmF0ZSBmaWxlczogRmlsZXMgfCBudWxsLCBwcml2YXRlIGZvbGRlcnM6ICgpID0+IHN0cmluZ1tdKSB7fVxuXG4gIC8qKlxuICAgKiBXaGF0IHdhcyBzYWlkIGluIHRoZSBzZXNzaW9uIGtlcHQgYXQgYHBhdGhgLiBFbXB0eSBmb3IgYSBmaWxlIHRoYXQgaXMgbWlzc2luZywgdW5yZWFkYWJsZSBvciBub3QgQ2xhdWRlIENvZGUncy5cbiAgICogT25jZSBgZW5vdWdoYCBzYXlzIHNvIG9mIHRoZSBtZXNzYWdlcyBzbyBmYXIsIHRoZSByZXN0IG9mIHRoZSBmaWxlIGlzIGxlZnQgdW5yZWFkLlxuICAgKi9cbiAgYXN5bmMgcmVhZChwYXRoOiB1bmtub3duLCBzaWduYWw6IEFib3J0U2lnbmFsLCBlbm91Z2g/OiAobWVzc2FnZXM6IE1lc3NhZ2VbXSkgPT4gYm9vbGVhbik6IFByb21pc2U8TWVzc2FnZVtdPiB7XG4gICAgaWYgKCF0aGlzLmZpbGVzIHx8IHR5cGVvZiBwYXRoICE9PSAnc3RyaW5nJyB8fCAhcGF0aC5lbmRzV2l0aCgnLmpzb25sJykpIHJldHVybiBbXTtcbiAgICBpZiAodGhpcy5ydW5uaW5nID49IEFUX09OQ0UpIGF3YWl0IG5ldyBQcm9taXNlPHZvaWQ+KChnbykgPT4gdGhpcy53YWl0aW5nLnB1c2goZ28pKTtcbiAgICBlbHNlIHRoaXMucnVubmluZysrO1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gc2lnbmFsLmFib3J0ZWQgPyBbXSA6IGF3YWl0IHRoaXMubG9hZCh0aGlzLmZpbGVzLCBwYXRoLCBzaWduYWwsIGVub3VnaCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gW107XG4gICAgfSBmaW5hbGx5IHtcbiAgICAgIC8vIFRoZSBwbGFjZSBnb2VzIHRvIHRoZSBuZXh0IGluIGxpbmUsIG9yIGlzIGdpdmVuIHVwLlxuICAgICAgY29uc3QgbmV4dCA9IHRoaXMud2FpdGluZy5zaGlmdCgpO1xuICAgICAgaWYgKG5leHQpIG5leHQoKTtcbiAgICAgIGVsc2UgdGhpcy5ydW5uaW5nLS07XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBsb2FkKGZpbGVzOiBGaWxlcywgcGF0aDogc3RyaW5nLCBzaWduYWw6IEFib3J0U2lnbmFsLCBlbm91Z2g/OiAobWVzc2FnZXM6IE1lc3NhZ2VbXSkgPT4gYm9vbGVhbik6IFByb21pc2U8TWVzc2FnZVtdPiB7XG4gICAgLy8gVGhlIG5vdGUgaXMgdGV4dCBhbnlvbmUgY2FuIGVkaXQsIHNvIHRoZSByZWFsIHBsYWNlIG9mIHRoZSBmaWxlIGRlY2lkZXMsIHBhc3QgYW55IGxpbmsgb3IgXCIuLlwiLlxuICAgIGNvbnN0IHJlYWwgPSBhd2FpdCBmaWxlcy5yZWFscGF0aChwYXRoKTtcbiAgICBjb25zdCBmb2xkZXJzID0gYXdhaXQgUHJvbWlzZS5hbGwodGhpcy5mb2xkZXJzKCkubWFwKChmKSA9PiBmaWxlcy5yZWFscGF0aChmKS5jYXRjaCgoKSA9PiBudWxsKSkpO1xuICAgIGlmICghcmVhbC5lbmRzV2l0aCgnLmpzb25sJykgfHwgIWZvbGRlcnMuc29tZSgoZikgPT4gZiAmJiByZWFsLnN0YXJ0c1dpdGgoYCR7Zn0vYCkpKSByZXR1cm4gW107XG4gICAgY29uc3QgeyBtdGltZU1zLCBzaXplIH0gPSBhd2FpdCBmaWxlcy5zdGF0KHJlYWwpO1xuICAgIGNvbnN0IHZlcnNpb24gPSBgJHttdGltZU1zfSAke3NpemV9YDtcbiAgICBjb25zdCBrZXB0ID0gdGhpcy5rZXB0LmdldChyZWFsKTtcbiAgICBpZiAoa2VwdD8udmVyc2lvbiA9PT0gdmVyc2lvbikgcmV0dXJuIGtlcHQubWVzc2FnZXM7XG4gICAgY29uc3QgcmVhZGVyID0gbmV3IFRyYW5zY3JpcHRSZWFkZXIoKTtcbiAgICBjb25zdCBmaWxlID0gYXdhaXQgZmlsZXMub3BlbihyZWFsLCAncicpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBwaWVjZSA9IEJ1ZmZlci5hbGxvY1Vuc2FmZVNsb3coUElFQ0UpO1xuICAgICAgZm9yICg7Oykge1xuICAgICAgICBjb25zdCB7IGJ5dGVzUmVhZCB9ID0gYXdhaXQgZmlsZS5yZWFkKHBpZWNlLCAwLCBQSUVDRSwgbnVsbCk7XG4gICAgICAgIGlmIChzaWduYWwuYWJvcnRlZCkgcmV0dXJuIFtdO1xuICAgICAgICBpZiAoIWJ5dGVzUmVhZCkgYnJlYWs7XG4gICAgICAgIHJlYWRlci5wdXNoKHBpZWNlLnN1YmFycmF5KDAsIGJ5dGVzUmVhZCkpO1xuICAgICAgICBpZiAoZW5vdWdoPy4ocmVhZGVyLm1lc3NhZ2VzKSkgcmV0dXJuIHJlYWRlci5tZXNzYWdlczsgLy8gbm90IGtlcHQ6IGl0IGlzIG9ubHkgYSBwYXJ0XG4gICAgICB9XG4gICAgfSBmaW5hbGx5IHtcbiAgICAgIGF3YWl0IGZpbGUuY2xvc2UoKTtcbiAgICB9XG4gICAgY29uc3QgbWVzc2FnZXMgPSByZWFkZXIuZW5kKCk7XG4gICAgdGhpcy5rZXB0LnNldChyZWFsLCB7IHZlcnNpb24sIG1lc3NhZ2VzIH0pO1xuICAgIHJldHVybiBtZXNzYWdlcztcbiAgfVxufVxuIiwgIi8vIFRoZSBzZWFyY2ggcGFuZTogdGhlIGJveCBhbmQgaXRzIGljb25zIHN0YXkgYXQgdGhlIHRvcCwgdGhlIHJlc3VsdHMgc2Nyb2xsIHVuZGVyIHRoZW0uXG5pbXBvcnQgeyBJdGVtVmlldywgS2V5bWFwLCBzZXRUb29sdGlwLCB0eXBlIFBhbmVUeXBlLCB0eXBlIFRGaWxlLCB0eXBlIFZpZXdTdGF0ZVJlc3VsdCwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBjb21waWxlLCBwYXJzZVF1ZXJ5LCB0eXBlIE1hdGNoZXIgfSBmcm9tICcuL3F1ZXJ5JztcbmltcG9ydCB7IGRyYXdQYXJ0cywgZHJhd1NhaWQsIG9uUHJlc3MgfSBmcm9tICcuL3NhaWQnO1xuaW1wb3J0IHsgaXNTZXNzaW9uLCBtYXRjaGVzLCBNQVhfQ09OVkVSU0FUSU9OUywgbm90aGluZ0ZvdW5kLCBwaWNrTm90ZXMsIHJ1blNlYXJjaCwgc3VtbWFyeSwgdHlwZSBOb3RlSGl0IH0gZnJvbSAnLi9zZWFyY2gnO1xuaW1wb3J0IHR5cGUgeyBNZXNzYWdlIH0gZnJvbSAnLi90cmFuc2NyaXB0JztcblxuZXhwb3J0IGNvbnN0IFZJRVdfVFlQRSA9ICdzZWFyY2gnO1xuLyoqIExpbmVzIGRyYXduIGZvciBvbmUgbm90ZSBiZWZvcmUgXCJTaG93IG1vcmVcIiwgc28gYSBjb21tb24gd29yZCBpbiBsb25nIG5vdGVzIHN0YXlzIHF1aWNrIHRvIGRyYXcuICovXG5jb25zdCBMSU5FUyA9IDIwO1xuLyoqIFRoZSBsYXN0IHJlc3VsdHMgc3RheSB1cCB0aGlzIGxvbmcgd2hpbGUgdGhlIG5leHQgc2VhcmNoIHJ1bnMsIHNvIHR5cGluZyBkb2VzIG5vdCBmbGlja2VyLiAqL1xuY29uc3QgSE9MRCA9IDIwMDtcblxuZXhwb3J0IGludGVyZmFjZSBTZWFyY2hIb3N0IHtcbiAgc2Vzc2lvbnM6IGJvb2xlYW47XG4gIHNldFNlc3Npb25zKG9uOiBib29sZWFuKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFdoYXQgd2FzIHNhaWQgaW4gdGhlIHNlc3Npb24gYSBub3RlIGlzIGFib3V0LiBFbXB0eSB3aGVuIGl0IGhhcyBubyBjb252ZXJzYXRpb24gdGhhdCBjYW4gYmUgcmVhZC4gKi9cbiAgY29udmVyc2F0aW9uKG5vdGU6IFRGaWxlLCBzaWduYWw6IEFib3J0U2lnbmFsKTogUHJvbWlzZTxNZXNzYWdlW10+O1xuICBoYXNDb252ZXJzYXRpb24obm90ZTogVEZpbGUpOiBib29sZWFuO1xuICAvKiogUmVzdW1lcyBhIHNlc3Npb24gbm90ZSdzIHNlc3Npb247IG51bGwgd2hlbiBpdCBjYW5ub3QgYmUgcmVzdW1lZC4gKi9cbiAgcmVzdW1lcihub3RlOiBURmlsZSk6ICgoKSA9PiB2b2lkKSB8IG51bGw7XG59XG5cbmV4cG9ydCBjbGFzcyBTZWFyY2hWaWV3IGV4dGVuZHMgSXRlbVZpZXcge1xuICBwcml2YXRlIHF1ZXJ5ID0gJyc7XG4gIHByaXZhdGUgbWF0Y2hDYXNlID0gZmFsc2U7XG4gIHByaXZhdGUgaGl0czogTm90ZUhpdDxURmlsZT5bXSA9IFtdO1xuICBwcml2YXRlIGNvbGxhcHNlZCA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBwcml2YXRlIGxpbWl0ZWQgPSBmYWxzZTtcbiAgLyoqIFRoZXJlIGFyZSBtb3JlIHNlc3Npb25zIHRoYW4gaGF2ZSB0aGVpciBjb252ZXJzYXRpb24gcmVhZC4gKi9cbiAgcHJpdmF0ZSBvbGRlciA9IGZhbHNlO1xuICBwcml2YXRlIG1hdGNoOiBNYXRjaGVyID0gY29tcGlsZShwYXJzZVF1ZXJ5KCcnKSk7XG4gIC8qKiBUaGUgbWVzc2FnZXMgc2hvd24gd2hvbGUuICovXG4gIHByaXZhdGUgb3BlbmVkID0gbmV3IFNldDxNZXNzYWdlPigpO1xuICBwcml2YXRlIHJ1bjogQWJvcnRDb250cm9sbGVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc2Nyb2xsID0gMDtcbiAgcHJpdmF0ZSB0b3BFbCE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGJvZHlFbCE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGdyb3Vwc0VsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGJveDogSFRNTElucHV0RWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGljb25zRWwhOiBIVE1MRWxlbWVudDtcblxuICBjb25zdHJ1Y3RvcihsZWFmOiBXb3Jrc3BhY2VMZWFmLCBwcml2YXRlIGhvc3Q6IFNlYXJjaEhvc3QpIHtcbiAgICBzdXBlcihsZWFmKTtcbiAgfVxuXG4gIGdldFZpZXdUeXBlKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIFZJRVdfVFlQRTtcbiAgfVxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiAnU2VhcmNoJztcbiAgfVxuICBnZXRJY29uKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuICdzZWFyY2gnO1xuICB9XG5cbiAgZ2V0U3RhdGUoKTogUmVjb3JkPHN0cmluZywgdW5rbm93bj4ge1xuICAgIHJldHVybiB7IHF1ZXJ5OiB0aGlzLnF1ZXJ5LCBtYXRjaENhc2U6IHRoaXMubWF0Y2hDYXNlIH07XG4gIH1cblxuICBhc3luYyBzZXRTdGF0ZShzdGF0ZTogYW55LCByZXN1bHQ6IFZpZXdTdGF0ZVJlc3VsdCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0eXBlb2Ygc3RhdGU/Lm1hdGNoQ2FzZSA9PT0gJ2Jvb2xlYW4nKSB0aGlzLm1hdGNoQ2FzZSA9IHN0YXRlLm1hdGNoQ2FzZTtcbiAgICBpZiAodHlwZW9mIHN0YXRlPy5xdWVyeSA9PT0gJ3N0cmluZycpIHRoaXMucXVlcnkgPSBzdGF0ZS5xdWVyeTtcbiAgICBpZiAodGhpcy5ib3gpIHRoaXMuc2hvd1F1ZXJ5KCk7XG4gICAgYXdhaXQgc3VwZXIuc2V0U3RhdGUoc3RhdGUsIHJlc3VsdCk7XG4gIH1cblxuICBnZXRFcGhlbWVyYWxTdGF0ZSgpOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB7XG4gICAgcmV0dXJuIHsgLi4uKHN1cGVyLmdldEVwaGVtZXJhbFN0YXRlKCkgYXMgb2JqZWN0KSwgc2Nyb2xsOiB0aGlzLmJvZHlFbD8uc2Nyb2xsVG9wID8/IDAgfTtcbiAgfVxuXG4gIHNldEVwaGVtZXJhbFN0YXRlKHN0YXRlOiBhbnkpOiB2b2lkIHtcbiAgICBzdXBlci5zZXRFcGhlbWVyYWxTdGF0ZShzdGF0ZSk7XG4gICAgaWYgKHR5cGVvZiBzdGF0ZT8uc2Nyb2xsICE9PSAnbnVtYmVyJykgcmV0dXJuO1xuICAgIHRoaXMuc2Nyb2xsID0gc3RhdGUuc2Nyb2xsO1xuICAgIGlmICghdGhpcy5ydW4pIHRoaXMucmVzdG9yZVNjcm9sbCgpO1xuICB9XG5cbiAgYXN5bmMgb25PcGVuKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG4gICAgdGhpcy5jb250ZW50RWwuYWRkQ2xhc3MoJ3NlYXJjaC12aWV3Jyk7XG4gICAgdGhpcy50b3BFbCA9IHRoaXMuY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogJ3NlYXJjaC12aWV3LXRvcCcgfSk7XG4gICAgdGhpcy5ib2R5RWwgPSB0aGlzLmNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6ICdzZWFyY2gtdmlldy1ib2R5JyB9KTtcbiAgICB0aGlzLmRyYXdUb3AoKTtcbiAgICAvLyBPcGVuZWQgYnkgaXRzIHRhYiB3aXRoIG5vdGhpbmcgdHlwZWQgeWV0OiB0aGUgY3Vyc29yIGdvZXMgaW4gdGhlIGJveC5cbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAud29ya3NwYWNlLm9uKCdhY3RpdmUtbGVhZi1jaGFuZ2UnLCAobGVhZikgPT4ge1xuICAgICAgaWYgKGxlYWYgPT09IHRoaXMubGVhZiAmJiAhdGhpcy5xdWVyeSAmJiB0aGlzLmFwcC53b3Jrc3BhY2UubGF5b3V0UmVhZHkpIHRoaXMuZm9jdXNCb3goKTtcbiAgICB9KSk7XG4gICAgaWYgKHRoaXMucXVlcnkpIHRoaXMuc2VhcmNoKCk7XG4gIH1cblxuICBhc3luYyBvbkNsb3NlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMucnVuPy5hYm9ydCgpO1xuICB9XG5cbiAgLyoqIEZpbGxzIHRoZSBib3ggYW5kIHNlYXJjaGVzLiBIZWxlbml0ZSdzIGFkZHJlc3MgYmFyIGNhbGxzIHRoaXMgZm9yIFwiU2VhcmNoIG5vdGVzIGZvciBcdTIwMjZcIi4gKi9cbiAgc2V0UXVlcnkocXVlcnk6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMucXVlcnkgPSBxdWVyeTtcbiAgICB0aGlzLnNob3dRdWVyeSgpO1xuICAgIHRoaXMuZm9jdXNCb3goKTtcbiAgfVxuXG4gIGZvY3VzQm94KCk6IHZvaWQge1xuICAgIHRoaXMuYm94Py5mb2N1cygpO1xuICAgIHRoaXMuYm94Py5zZWxlY3QoKTtcbiAgfVxuXG4gIC8qKiBTZWFyY2hlcyBhZ2FpbiB3aXRoIHRoZSBzYW1lIHdvcmRzLiAqL1xuICByZWZyZXNoKCk6IHZvaWQge1xuICAgIHRoaXMuZHJhd0ljb25zKCk7XG4gICAgdGhpcy5zZWFyY2goKTtcbiAgfVxuXG4gIC8qKiBEcmF3cyB0aGUgYm94IGFnYWluIHJhdGhlciB0aGFuIHNldHRpbmcgaXRzIHZhbHVlLCBzbyBpdHMgY2xlYXIgYnV0dG9uIG1hdGNoZXMuICovXG4gIHByaXZhdGUgc2hvd1F1ZXJ5KCk6IHZvaWQge1xuICAgIHRoaXMuZHJhd1RvcCgpO1xuICAgIHRoaXMuc2VhcmNoKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdUb3AoKTogdm9pZCB7XG4gICAgdGhpcy50b3BFbC5lbXB0eSgpO1xuICAgIHRoaXMuYm94ID0gdWkuc2VhcmNoSW5wdXQodGhpcy50b3BFbCwge1xuICAgICAgcGxhY2Vob2xkZXI6ICdTZWFyY2ggbm90ZXMnLFxuICAgICAgdmFsdWU6IHRoaXMucXVlcnksXG4gICAgICBvblNlYXJjaDogKHEpID0+IHtcbiAgICAgICAgdGhpcy5xdWVyeSA9IHE7XG4gICAgICAgIHRoaXMuYXBwLndvcmtzcGFjZS5yZXF1ZXN0U2F2ZUxheW91dCgpO1xuICAgICAgICB0aGlzLnNlYXJjaCgpO1xuICAgICAgfSxcbiAgICB9KTtcbiAgICAvLyBUaGUgYm94IHdhaXRzIGEgbW9tZW50IGJlZm9yZSBpdCBzZWFyY2hlczsgdGhlIHNlYXJjaCBpbiBwcm9ncmVzcyBzdG9wcyBhdCB0aGUgZmlyc3Qga2V5LlxuICAgIHRoaXMuYm94LmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4gdGhpcy5ydW4/LmFib3J0KCkpO1xuICAgIHRoaXMuaWNvbnNFbCA9IHRoaXMudG9wRWwuY3JlYXRlRGl2KHsgY2xzOiAnc2VhcmNoLXZpZXctaWNvbnMnIH0pO1xuICAgIHRoaXMuZHJhd0ljb25zKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdJY29ucygpOiB2b2lkIHtcbiAgICB0aGlzLmljb25zRWwuZW1wdHkoKTtcbiAgICB1aS5idXR0b24odGhpcy5pY29uc0VsLCB7XG4gICAgICB2YXJpYW50OiAnaWNvbicsIGljb246ICdjYXNlLXNlbnNpdGl2ZScsIGxhYmVsOiAnTWF0Y2ggY2FzZScsIHByZXNzZWQ6IHRoaXMubWF0Y2hDYXNlLFxuICAgICAgb25DbGljazogKCkgPT4ge1xuICAgICAgICB0aGlzLm1hdGNoQ2FzZSA9ICF0aGlzLm1hdGNoQ2FzZTtcbiAgICAgICAgdGhpcy5hcHAud29ya3NwYWNlLnJlcXVlc3RTYXZlTGF5b3V0KCk7XG4gICAgICAgIHRoaXMucmVmcmVzaCgpO1xuICAgICAgfSxcbiAgICB9KTtcbiAgICB1aS5idXR0b24odGhpcy5pY29uc0VsLCB7XG4gICAgICB2YXJpYW50OiAnaWNvbicsIGljb246ICdtZXNzYWdlcy1zcXVhcmUnLCBsYWJlbDogJ0luY2x1ZGUgYWdlbnQgc2Vzc2lvbnMnLCBwcmVzc2VkOiB0aGlzLmhvc3Quc2Vzc2lvbnMsXG4gICAgICBvbkNsaWNrOiAoKSA9PiB2b2lkIHRoaXMuaG9zdC5zZXRTZXNzaW9ucyghdGhpcy5ob3N0LnNlc3Npb25zKSxcbiAgICB9KTtcbiAgICBjb25zdCBmb2xkZWQgPSB0aGlzLmFsbENvbGxhcHNlZCgpO1xuICAgIHVpLmJ1dHRvbih0aGlzLmljb25zRWwsIHtcbiAgICAgIHZhcmlhbnQ6ICdpY29uJywgaWNvbjogZm9sZGVkID8gJ2NoZXZyb25zLXVwLWRvd24nIDogJ2NoZXZyb25zLWRvd24tdXAnLCBsYWJlbDogZm9sZGVkID8gJ0V4cGFuZCBhbGwnIDogJ0NvbGxhcHNlIGFsbCcsIGRpc2FibGVkOiAhdGhpcy5oaXRzLmxlbmd0aCxcbiAgICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgICAgdGhpcy5jb2xsYXBzZWQgPSBuZXcgU2V0KGZvbGRlZCA/IFtdIDogdGhpcy5oaXRzLm1hcCgoaCkgPT4gaC5ub3RlLnBhdGgpKTtcbiAgICAgICAgdGhpcy5kcmF3SWNvbnMoKTtcbiAgICAgICAgdGhpcy5kcmF3UmVzdWx0cygpO1xuICAgICAgfSxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYWxsQ29sbGFwc2VkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmhpdHMubGVuZ3RoID4gMCAmJiB0aGlzLmhpdHMuZXZlcnkoKGgpID0+IHRoaXMuY29sbGFwc2VkLmhhcyhoLm5vdGUucGF0aCkpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZWFyY2goKTogdm9pZCB7XG4gICAgdGhpcy5ydW4/LmFib3J0KCk7XG4gICAgY29uc3QgcXVlcnkgPSBwYXJzZVF1ZXJ5KHRoaXMucXVlcnksIHRoaXMubWF0Y2hDYXNlKTtcbiAgICBpZiAoIXF1ZXJ5LnRlcm1zLmxlbmd0aCkge1xuICAgICAgdGhpcy5ydW4gPSBudWxsO1xuICAgICAgdGhpcy5yZXNldCgpO1xuICAgICAgdGhpcy5kcmF3SWNvbnMoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgcnVuID0gKHRoaXMucnVuID0gbmV3IEFib3J0Q29udHJvbGxlcigpKTtcbiAgICBjb25zdCBhbGwgPSB0aGlzLmFwcC52YXVsdC5nZXRNYXJrZG93bkZpbGVzKCk7XG4gICAgY29uc3Qgbm90ZXMgPSBwaWNrTm90ZXMoYWxsLCB0aGlzLmhvc3Quc2Vzc2lvbnMpO1xuICAgIGNvbnN0IHRhbGtzID0gbm90ZXMuZmlsdGVyKChuKSA9PiBpc1Nlc3Npb24obikgJiYgdGhpcy5ob3N0Lmhhc0NvbnZlcnNhdGlvbihuKSk7XG4gICAgY29uc3QgcmVhZCA9IG5ldyBTZXQodGFsa3Muc2xpY2UoMCwgTUFYX0NPTlZFUlNBVElPTlMpKTtcbiAgICBsZXQgZnJlc2ggPSBmYWxzZTtcbiAgICAvKiogVGFrZXMgdGhlIGxhc3Qgc2VhcmNoJ3MgcmVzdWx0cyBhd2F5LCBvbmNlLiAqL1xuICAgIGNvbnN0IHN0YXJ0ID0gKCkgPT4ge1xuICAgICAgaWYgKGZyZXNoKSByZXR1cm47XG4gICAgICBmcmVzaCA9IHRydWU7XG4gICAgICB0aGlzLnJlc2V0KCk7XG4gICAgICB0aGlzLm1hdGNoID0gY29tcGlsZShxdWVyeSk7XG4gICAgICB0aGlzLm9sZGVyID0gdGFsa3MubGVuZ3RoID4gcmVhZC5zaXplO1xuICAgIH07XG4gICAgY29uc3Qgd2FpdCA9IHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChydW4uc2lnbmFsLmFib3J0ZWQgfHwgZnJlc2gpIHJldHVybjtcbiAgICAgIHN0YXJ0KCk7XG4gICAgICB1aS5sb2FkaW5nU3RhdGUodGhpcy5ib2R5RWwsICdTZWFyY2hpbmdcdTIwMjYnLCB7IGRlbGF5TXM6IDAgfSk7XG4gICAgfSwgSE9MRCk7XG4gICAgdm9pZCBydW5TZWFyY2goe1xuICAgICAgbm90ZXMsXG4gICAgICBxdWVyeSxcbiAgICAgIHJlYWQ6IChmaWxlKSA9PiB0aGlzLmFwcC52YXVsdC5jYWNoZWRSZWFkKGZpbGUpLFxuICAgICAgY29udmVyc2F0aW9uOiBhc3luYyAoZmlsZSkgPT4gKHJlYWQuaGFzKGZpbGUpID8gdGhpcy5ob3N0LmNvbnZlcnNhdGlvbihmaWxlLCBydW4uc2lnbmFsKSA6IFtdKSxcbiAgICAgIHNpZ25hbDogcnVuLnNpZ25hbCxcbiAgICAgIG9uSGl0czogKGhpdHMpID0+IHtcbiAgICAgICAgc3RhcnQoKTtcbiAgICAgICAgdGhpcy5oaXRzLnB1c2goLi4uaGl0cyk7XG4gICAgICAgIHRoaXMuYWRkR3JvdXBzKGhpdHMpO1xuICAgICAgfSxcbiAgICB9KS50aGVuKChvdXRjb21lKSA9PiB7XG4gICAgICBpZiAoIW91dGNvbWUpIHJldHVybjtcbiAgICAgIHN0YXJ0KCk7XG4gICAgICB0aGlzLnJ1biA9IG51bGw7XG4gICAgICB0aGlzLmxpbWl0ZWQgPSBvdXRjb21lLmxpbWl0ZWQ7XG4gICAgICBpZiAodGhpcy5oaXRzLmxlbmd0aCkgdGhpcy5kcmF3U3VtbWFyeSgpO1xuICAgICAgZWxzZSB7XG4gICAgICAgIHRoaXMuYm9keUVsLmVtcHR5KCk7XG4gICAgICAgIHVpLmVtcHR5U3RhdGUodGhpcy5ib2R5RWwsIG5vdGhpbmdGb3VuZChxdWVyeSwgIXRoaXMuaG9zdC5zZXNzaW9ucyAmJiBhbGwuc29tZShpc1Nlc3Npb24pLCB0aGlzLm9sZGVyKSk7XG4gICAgICB9XG4gICAgICB0aGlzLmRyYXdJY29ucygpO1xuICAgICAgdGhpcy5yZXN0b3JlU2Nyb2xsKCk7XG4gICAgfSkuZmluYWxseSgoKSA9PiB3aW5kb3cuY2xlYXJUaW1lb3V0KHdhaXQpKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVzdG9yZVNjcm9sbCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JvbGwpIHRoaXMuYm9keUVsLnNjcm9sbFRvcCA9IHRoaXMuc2Nyb2xsO1xuICAgIHRoaXMuc2Nyb2xsID0gMDtcbiAgfVxuXG4gIHByaXZhdGUgcmVzZXQoKTogdm9pZCB7XG4gICAgdGhpcy5oaXRzID0gW107XG4gICAgdGhpcy5saW1pdGVkID0gZmFsc2U7XG4gICAgdGhpcy5vbGRlciA9IGZhbHNlO1xuICAgIHRoaXMub3BlbmVkLmNsZWFyKCk7XG4gICAgdGhpcy5ncm91cHNFbCA9IG51bGw7XG4gICAgdGhpcy5ib2R5RWwuZW1wdHkoKTtcbiAgICB0aGlzLmJvZHlFbC5zY3JvbGxUb3AgPSAwO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UmVzdWx0cygpOiB2b2lkIHtcbiAgICBjb25zdCB0b3AgPSB0aGlzLmJvZHlFbC5zY3JvbGxUb3A7XG4gICAgdGhpcy5ncm91cHNFbCA9IG51bGw7XG4gICAgdGhpcy5ib2R5RWwuZW1wdHkoKTtcbiAgICB0aGlzLmFkZEdyb3Vwcyh0aGlzLmhpdHMpO1xuICAgIHRoaXMuYm9keUVsLnNjcm9sbFRvcCA9IHRvcDtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1N1bW1hcnkoKTogdm9pZCB7XG4gICAgdGhpcy5ib2R5RWwucXVlcnlTZWxlY3RvcignLnNlYXJjaC12aWV3LXN1bW1hcnknKT8uc2V0VGV4dChzdW1tYXJ5KHRoaXMuaGl0cywgdGhpcy5saW1pdGVkLCB0aGlzLm9sZGVyKSk7XG4gIH1cblxuICBwcml2YXRlIGFkZEdyb3VwcyhoaXRzOiBOb3RlSGl0PFRGaWxlPltdKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmdyb3Vwc0VsKSB7XG4gICAgICB0aGlzLmJvZHlFbC5lbXB0eSgpO1xuICAgICAgdGhpcy5ib2R5RWwuY3JlYXRlRGl2KHsgY2xzOiAnc2VhcmNoLXZpZXctc3VtbWFyeScsIGF0dHI6IHsgcm9sZTogJ3N0YXR1cycgfSB9KTtcbiAgICAgIHRoaXMuZ3JvdXBzRWwgPSB0aGlzLmJvZHlFbC5jcmVhdGVEaXYoKTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBoaXQgb2YgaGl0cykgdGhpcy5kcmF3R3JvdXAodGhpcy5ncm91cHNFbCwgaGl0KTtcbiAgICB0aGlzLmRyYXdTdW1tYXJ5KCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdHcm91cChwYXJlbnQ6IEhUTUxFbGVtZW50LCBoaXQ6IE5vdGVIaXQ8VEZpbGU+KTogdm9pZCB7XG4gICAgY29uc3QgeyBwYXRoLCBiYXNlbmFtZSB9ID0gaGl0Lm5vdGU7XG4gICAgY29uc3QgZHJhd0xpbmVzID0gKGJvZHk6IEhUTUxFbGVtZW50KSA9PiB7XG4gICAgICBpZiAoIWJvZHkuY2hpbGRFbGVtZW50Q291bnQpIHRoaXMuZHJhd0xpbmVzKGJvZHksIGhpdCwgTElORVMpO1xuICAgIH07XG4gICAgY29uc3QgeyBlbCwgYm9keSB9ID0gdWkubGlzdEdyb3VwKHBhcmVudCwge1xuICAgICAgdGl0bGU6IGJhc2VuYW1lLFxuICAgICAgY291bnQ6IG1hdGNoZXMoaGl0KSxcbiAgICAgIGNvbGxhcHNlZDogdGhpcy5jb2xsYXBzZWQuaGFzKHBhdGgpLFxuICAgICAgb25Ub2dnbGU6IChjb2xsYXBzZWQpID0+IHtcbiAgICAgICAgaWYgKGNvbGxhcHNlZCkgdGhpcy5jb2xsYXBzZWQuYWRkKHBhdGgpO1xuICAgICAgICBlbHNlIHRoaXMuY29sbGFwc2VkLmRlbGV0ZShwYXRoKTtcbiAgICAgICAgZHJhd0xpbmVzKGJvZHkpO1xuICAgICAgICB0aGlzLmRyYXdJY29ucygpO1xuICAgICAgfSxcbiAgICB9KTtcbiAgICBzZXRUb29sdGlwKGVsLnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KCcuaGVsLWxpc3QtZ3JvdXAtaGVhZGVyJykhLCBwYXRoKTtcbiAgICBpZiAoIXRoaXMuY29sbGFwc2VkLmhhcyhwYXRoKSkgZHJhd0xpbmVzKGJvZHkpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3TGluZXMoYm9keTogSFRNTEVsZW1lbnQsIGhpdDogTm90ZUhpdDxURmlsZT4sIG1heDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgeyBub3RlLCBsaW5lcywgc2FpZCB9ID0gaGl0O1xuICAgIGJvZHkuZW1wdHkoKTtcbiAgICBmb3IgKGNvbnN0IGxpbmUgb2YgbGluZXMuc2xpY2UoMCwgbWF4KSkge1xuICAgICAgY29uc3Qgcm93ID0gYm9keS5jcmVhdGVEaXYoeyBjbHM6ICdzZWFyY2gtdmlldy1oaXQnLCBhdHRyOiB7IHJvbGU6ICdidXR0b24nLCB0YWJpbmRleDogJzAnIH0gfSk7XG4gICAgICBkcmF3UGFydHMocm93LCBsaW5lLnBhcnRzKTtcbiAgICAgIGNvbnN0IG9wZW4gPSAoZXZ0OiBNb3VzZUV2ZW50IHwgS2V5Ym9hcmRFdmVudCkgPT4gdm9pZCB0aGlzLm9wZW5Ob3RlKG5vdGUsIEtleW1hcC5pc01vZEV2ZW50KGV2dCksIGxpbmUubGluZSk7XG4gICAgICBvblByZXNzKHJvdywgb3Blbik7XG4gICAgICByb3cuYWRkRXZlbnRMaXN0ZW5lcignYXV4Y2xpY2snLCAoZXZ0KSA9PiB2b2lkIChldnQuYnV0dG9uID09PSAxICYmIG9wZW4oZXZ0KSkpO1xuICAgIH1cbiAgICBsZXQgbGVmdCA9IG1heCAtIGxpbmVzLmxlbmd0aDtcbiAgICBmb3IgKGNvbnN0IG9uZSBvZiBzYWlkKSB7XG4gICAgICBpZiAobGVmdCA8PSAwKSBicmVhaztcbiAgICAgIGRyYXdTYWlkKGJvZHksIG9uZSwge1xuICAgICAgICBtYXg6IGxlZnQsXG4gICAgICAgIG9wZW46IHRoaXMub3BlbmVkLmhhcyhvbmUubWVzc2FnZSksXG4gICAgICAgIG9uVG9nZ2xlOiAob3BlbikgPT4gdm9pZCAob3BlbiA/IHRoaXMub3BlbmVkLmFkZChvbmUubWVzc2FnZSkgOiB0aGlzLm9wZW5lZC5kZWxldGUob25lLm1lc3NhZ2UpKSxcbiAgICAgICAgbWFyazogdGhpcy5tYXRjaC5tYXJrLFxuICAgICAgICBvcGVuTm90ZTogKHBhbmUpID0+IHZvaWQgdGhpcy5vcGVuTm90ZShub3RlLCBwYW5lKSxcbiAgICAgICAgcmVzdW1lOiB0aGlzLmhvc3QucmVzdW1lcihub3RlKSA/PyB1bmRlZmluZWQsXG4gICAgICB9KTtcbiAgICAgIGxlZnQgLT0gb25lLmxpbmVzLmxlbmd0aDtcbiAgICB9XG4gICAgY29uc3QgdG90YWwgPSBtYXRjaGVzKGhpdCk7XG4gICAgaWYgKHRvdGFsIDw9IG1heCkgcmV0dXJuO1xuICAgIGNvbnN0IG1vcmUgPSBib2R5LmNyZWF0ZURpdih7IGNsczogJ3NlYXJjaC12aWV3LW1vcmUnIH0pO1xuICAgIHVpLmJ1dHRvbihtb3JlLCB7IHZhcmlhbnQ6ICdsaW5rJywgdGV4dDogYFNob3cgJHt0b3RhbCAtIG1heH0gbW9yZWAsIG9uQ2xpY2s6ICgpID0+IHRoaXMuZHJhd0xpbmVzKGJvZHksIGhpdCwgSW5maW5pdHkpIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBvcGVuTm90ZShub3RlOiBURmlsZSwgcGFuZTogUGFuZVR5cGUgfCBib29sZWFuLCBsaW5lPzogbnVtYmVyKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCF0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgobm90ZS5wYXRoKSkge1xuICAgICAgdWkubm90aWNlKGAke25vdGUucGF0aH0gaXMgbm8gbG9uZ2VyIGluIHRoZSBwcm9qZWN0LmAsIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgYXdhaXQgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYWYocGFuZSkub3BlbkZpbGUobm90ZSwgeyBhY3RpdmU6IHRydWUsIC4uLihsaW5lID09PSB1bmRlZmluZWQgPyB7fSA6IHsgZVN0YXRlOiB7IGxpbmUgfSB9KSB9KTtcbiAgfVxufVxuIiwgIi8vIFRoZSBtYXRjaGVyOiB3aGF0IHRoZSBzZWFyY2ggYm94IG1lYW5zLCBhbmQgd2hlcmUgYSBub3RlIG1hdGNoZXMgaXQuIFB1cmUsIHNvIGl0IGlzIHRlc3RlZCB3aXRob3V0IHRoZSBhcHAuXG5cbmV4cG9ydCBpbnRlcmZhY2UgUXVlcnkge1xuICAvKiogVGhlIHdvcmRzIGFuZCBcInF1b3RlZCBwaHJhc2VzXCIsIGFzIHR5cGVkIGFuZCB3aXRob3V0IHJlcGVhdHMuICovXG4gIHRlcm1zOiBzdHJpbmdbXTtcbiAgbWF0Y2hDYXNlOiBib29sZWFuO1xufVxuXG4vKiogQSBwaWVjZSBvZiBhIHNob3duIGxpbmU7IGBoaXRgIG1hcmtzIHRoZSBwYXJ0IHRoYXQgbWF0Y2hlZC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgUGFydCB7XG4gIHRleHQ6IHN0cmluZztcbiAgaGl0OiBib29sZWFuO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIExpbmVIaXQge1xuICAvKiogVGhlIGxpbmUgaW4gdGhlIG5vdGUsIGZyb20gMC4gKi9cbiAgbGluZTogbnVtYmVyO1xuICBwYXJ0czogUGFydFtdO1xufVxuXG4vKiogTG9uZ2VzdCB0ZXh0IHNob3duIGZvciBvbmUgbGluZS4gQSBzZXNzaW9uIG5vdGUgY2FuIGhvbGQgYSB3aG9sZSByZXBseSBvbiBvbmUgbGluZS4gKi9cbmV4cG9ydCBjb25zdCBNQVhfU0hPV04gPSAyNDA7XG4vKiogSG93IG11Y2ggb2YgYSBjdXQgbGluZSBpcyBrZXB0IGJlZm9yZSBpdHMgZmlyc3QgbWF0Y2guICovXG5jb25zdCBMRUFEID0gNjA7XG5cbi8qKiBXb3JkcyBtYXRjaCBpbiBhbnkgb3JkZXI7IFwicXVvdGVzXCIga2VlcCBhIHBocmFzZSB0b2dldGhlci4gQSBxdW90ZSBzdGlsbCBiZWluZyB0eXBlZCBydW5zIHRvIHRoZSBlbmQuICovXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VRdWVyeSh0ZXh0OiBzdHJpbmcsIG1hdGNoQ2FzZSA9IGZhbHNlKTogUXVlcnkge1xuICBjb25zdCB0ZXJtcyA9IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCk7XG4gIGZvciAoY29uc3QgbSBvZiB0ZXh0Lm1hdGNoQWxsKC9cIihbXlwiXSopKD86XCJ8JCl8KFteXFxzXCJdKykvZykpIHtcbiAgICBjb25zdCB0ZXJtID0gKG1bMV0gPz8gbVsyXSkudHJpbSgpLnJlcGxhY2UoL1xccysvZywgJyAnKTtcbiAgICBpZiAodGVybSkgdGVybXMuc2V0KG1hdGNoQ2FzZSA/IHRlcm0gOiB0ZXJtLnRvTG93ZXJDYXNlKCksIHRlcm0pO1xuICB9XG4gIHJldHVybiB7IHRlcm1zOiBbLi4udGVybXMudmFsdWVzKCldLCBtYXRjaENhc2UgfTtcbn1cblxuY29uc3Qgc291cmNlID0gKHRlcm06IHN0cmluZykgPT4gdGVybS5yZXBsYWNlKC9bLiorP14ke30oKXxbXFxdXFxcXFxcL10vZywgJ1xcXFwkJicpLnJlcGxhY2UoLyAvZywgJ1teXFxcXFNcXFxcclxcXFxuXSsnKTtcblxuZXhwb3J0IGludGVyZmFjZSBNYXRjaGVyIHtcbiAgLyoqIFdoaWNoIG9mIGBtaXNzaW5nYCAoYWxsIHRlcm1zIGF0IGZpcnN0KSBhcmUgbm90IGluIHRoaXMgdGV4dCBlaXRoZXIuICovXG4gIG1pc3NpbmcodGV4dDogc3RyaW5nLCBtaXNzaW5nPzogUmVnRXhwW10pOiBSZWdFeHBbXTtcbiAgLyoqIFRoZSBsaW5lcyBvZiBhIHRleHQgdGhhdCBob2xkIGFueSBvZiB0aGUgdGVybXMuICovXG4gIGxpbmVzKHRleHQ6IHN0cmluZyk6IExpbmVIaXRbXTtcbiAgLyoqIFRoZSBzYW1lIHRleHQgY3V0IGF0IGV2ZXJ5IG1hdGNoLCBhbmQgbm90IHNob3J0ZW5lZC4gKi9cbiAgbWFyayh0ZXh0OiBzdHJpbmcpOiBQYXJ0W107XG59XG5cbi8qKiBDb21waWxlcyBhIHF1ZXJ5IG9uY2UgZm9yIG1hbnkgbm90ZXMuICovXG5leHBvcnQgZnVuY3Rpb24gY29tcGlsZShxdWVyeTogUXVlcnkpOiBNYXRjaGVyIHtcbiAgLy8gQSByZWd1bGFyIGV4cHJlc3Npb24gaWdub3JlcyBjYXNlIHdpdGhvdXQgY2hhbmdpbmcgdGhlIHRleHQncyBsZW5ndGgsIHdoaWNoIGxvd2VyLWNhc2luZyBjYW4gKFwiXHUwMTMwXCIpLlxuICBjb25zdCBmbGFncyA9IHF1ZXJ5Lm1hdGNoQ2FzZSA/ICd1JyA6ICdpdSc7XG4gIGNvbnN0IGVhY2ggPSBxdWVyeS50ZXJtcy5tYXAoKHQpID0+IG5ldyBSZWdFeHAoc291cmNlKHQpLCBmbGFncykpO1xuICAvLyBUaGUgbG9uZ2VzdCBmaXJzdCwgc28gXCJvZmZsaW5lXCIgaXMgbWFya2VkIHdob2xlIHdoZW4gXCJvZmZcIiBpcyBzZWFyY2hlZCB0b28uIFdpdGggbm8gdGVybXMgaXQgbWF0Y2hlcyBub3RoaW5nLlxuICBjb25zdCBhbnkgPSBuZXcgUmVnRXhwKFsuLi5xdWVyeS50ZXJtc10uc29ydCgoYSwgYikgPT4gYi5sZW5ndGggLSBhLmxlbmd0aCkubWFwKHNvdXJjZSkuam9pbignfCcpIHx8ICcoPyEpJywgYGcke2ZsYWdzfWApO1xuICBjb25zdCByYW5nZXNJbiA9ICh0ZXh0OiBzdHJpbmcpID0+IFsuLi50ZXh0Lm1hdGNoQWxsKGFueSldLm1hcCgobSk6IFtudW1iZXIsIG51bWJlcl0gPT4gW20uaW5kZXgsIG0uaW5kZXggKyBtWzBdLmxlbmd0aF0pO1xuICByZXR1cm4ge1xuICAgIG1pc3Npbmc6ICh0ZXh0LCBtaXNzaW5nID0gZWFjaCkgPT4gbWlzc2luZy5maWx0ZXIoKHJlKSA9PiAhcmUudGVzdCh0ZXh0KSksXG4gICAgbGluZXM6ICh0ZXh0KSA9PiB7XG4gICAgICBjb25zdCBoaXRzOiBMaW5lSGl0W10gPSBbXTtcbiAgICAgIHRleHQuc3BsaXQoL1xccj9cXG4vKS5mb3JFYWNoKChsaW5lLCBpKSA9PiB7XG4gICAgICAgIGNvbnN0IHJhbmdlcyA9IHJhbmdlc0luKGxpbmUpO1xuICAgICAgICBpZiAocmFuZ2VzLmxlbmd0aCkgaGl0cy5wdXNoKHsgbGluZTogaSwgcGFydHM6IHNob3J0ZW4obGluZSwgcmFuZ2VzKSB9KTtcbiAgICAgIH0pO1xuICAgICAgcmV0dXJuIGhpdHM7XG4gICAgfSxcbiAgICBtYXJrOiAodGV4dCkgPT4gY3V0KHRleHQsIHJhbmdlc0luKHRleHQpLCAwLCB0ZXh0Lmxlbmd0aCksXG4gIH07XG59XG5cbi8qKiBUaGUgbGluZXMgb2Ygb25lIHRleHQgdG8gc2hvdywgb3Igbm9uZSB3aGVuIGEgdGVybSBpcyBtaXNzaW5nIGZyb20gaXQuICovXG5leHBvcnQgZnVuY3Rpb24gbWF0Y2hlcihxdWVyeTogUXVlcnkpOiAodGV4dDogc3RyaW5nKSA9PiBMaW5lSGl0W10ge1xuICBjb25zdCBtID0gY29tcGlsZShxdWVyeSk7XG4gIHJldHVybiAodGV4dCkgPT4gKG0ubWlzc2luZyh0ZXh0KS5sZW5ndGggPyBbXSA6IG0ubGluZXModGV4dCkpO1xufVxuXG4vKiogU3BsaXRzIGEgbGluZSBhdCBpdHMgbWF0Y2hlcywgY3V0IHRvIGBNQVhfU0hPV05gIGNoYXJhY3RlcnMgYXJvdW5kIHRoZSBmaXJzdCBvbmUuICovXG5mdW5jdGlvbiBzaG9ydGVuKGxpbmU6IHN0cmluZywgcmFuZ2VzOiBbbnVtYmVyLCBudW1iZXJdW10pOiBQYXJ0W10ge1xuICBsZXQgZnJvbSA9IGxpbmUubGVuZ3RoIC0gbGluZS50cmltU3RhcnQoKS5sZW5ndGg7XG4gIGxldCB0byA9IGxpbmUudHJpbUVuZCgpLmxlbmd0aDtcbiAgaWYgKHRvIC0gZnJvbSA+IE1BWF9TSE9XTikge1xuICAgIGZyb20gPSB3b3JkU3RhcnQobGluZSwgTWF0aC5tYXgoZnJvbSwgcmFuZ2VzWzBdWzBdIC0gTEVBRCksIHJhbmdlc1swXVswXSk7XG4gICAgdG8gPSBNYXRoLm1pbih0bywgTWF0aC5tYXgoZnJvbSArIE1BWF9TSE9XTiwgcmFuZ2VzWzBdWzFdKSk7XG4gIH1cbiAgY29uc3QgZG90cyA9IChtaXNzaW5nOiBzdHJpbmcpOiBQYXJ0W10gPT4gKG1pc3NpbmcudHJpbSgpID8gW3sgdGV4dDogJ1x1MjAyNicsIGhpdDogZmFsc2UgfV0gOiBbXSk7XG4gIHJldHVybiBbLi4uZG90cyhsaW5lLnNsaWNlKDAsIGZyb20pKSwgLi4uY3V0KGxpbmUsIHJhbmdlcywgZnJvbSwgdG8pLCAuLi5kb3RzKGxpbmUuc2xpY2UodG8pKV07XG59XG5cbi8qKiBUaGUgdGV4dCBiZXR3ZWVuIGBmcm9tYCBhbmQgYHRvYCwgY3V0IGF0IGl0cyBtYXRjaGVzLiAqL1xuZnVuY3Rpb24gY3V0KHRleHQ6IHN0cmluZywgcmFuZ2VzOiBbbnVtYmVyLCBudW1iZXJdW10sIGZyb206IG51bWJlciwgdG86IG51bWJlcik6IFBhcnRbXSB7XG4gIGNvbnN0IHBhcnRzOiBQYXJ0W10gPSBbXTtcbiAgY29uc3QgYWRkID0gKHBpZWNlOiBzdHJpbmcsIGhpdDogYm9vbGVhbikgPT4gdm9pZCAocGllY2UgJiYgcGFydHMucHVzaCh7IHRleHQ6IHBpZWNlLCBoaXQgfSkpO1xuICBsZXQgYXQgPSBmcm9tO1xuICBmb3IgKGNvbnN0IFthLCBiXSBvZiByYW5nZXMpIHtcbiAgICBpZiAoYSA+PSB0bykgYnJlYWs7XG4gICAgYWRkKHRleHQuc2xpY2UoYXQsIGEpLCBmYWxzZSk7XG4gICAgYWRkKHRleHQuc2xpY2UoYSwgTWF0aC5taW4oYiwgdG8pKSwgdHJ1ZSk7XG4gICAgYXQgPSBNYXRoLm1pbihiLCB0byk7XG4gIH1cbiAgYWRkKHRleHQuc2xpY2UoYXQsIHRvKSwgZmFsc2UpO1xuICByZXR1cm4gcGFydHM7XG59XG5cbi8qKiBUaGUgc3RhcnQgb2YgdGhlIGZpcnN0IHdob2xlIHdvcmQgYXQgb3IgYWZ0ZXIgYGZyb21gLCBvciBgZnJvbWAgd2hlbiB0aGVyZSBpcyBub25lIGJlZm9yZSB0aGUgbWF0Y2guICovXG5mdW5jdGlvbiB3b3JkU3RhcnQobGluZTogc3RyaW5nLCBmcm9tOiBudW1iZXIsIG1hdGNoOiBudW1iZXIpOiBudW1iZXIge1xuICBpZiAoZnJvbSA9PT0gMCB8fCAvXFxzLy50ZXN0KGxpbmVbZnJvbSAtIDFdKSkgcmV0dXJuIGZyb207XG4gIGNvbnN0IHNwYWNlID0gbGluZS5zbGljZShmcm9tLCBtYXRjaCkuc2VhcmNoKC9cXHMvKTtcbiAgcmV0dXJuIHNwYWNlIDwgMCA/IGZyb20gOiBmcm9tICsgc3BhY2UgKyAxO1xufVxuIiwgIi8vIFdoYXQgd2FzIHNhaWQgaW4gYSBzZXNzaW9uLCBpbiB0aGUgcmVzdWx0czogaXRzIG1hdGNoaW5nIGxpbmVzLCBhbmQgdGhlIHdob2xlIG1lc3NhZ2UgaW4gdGhlaXIgcGxhY2Ugb25jZSBvbmUgaXMgY2xpY2tlZC5cbmltcG9ydCB7IEtleW1hcCwgc2V0SWNvbiwgc2V0VG9vbHRpcCwgdHlwZSBQYW5lVHlwZSB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgYmxvY2tzIH0gZnJvbSAnLi9tZXNzYWdlJztcbmltcG9ydCB0eXBlIHsgUGFydCB9IGZyb20gJy4vcXVlcnknO1xuaW1wb3J0IHR5cGUgeyBTYWlkSGl0IH0gZnJvbSAnLi9zZWFyY2gnO1xuaW1wb3J0IHR5cGUgeyBNZXNzYWdlIH0gZnJvbSAnLi90cmFuc2NyaXB0JztcblxuZXhwb3J0IGludGVyZmFjZSBTYWlkT3B0aW9ucyB7XG4gIC8qKiBIb3cgbWFueSBvZiBpdHMgbGluZXMgdG8gZHJhdy4gKi9cbiAgbWF4OiBudW1iZXI7XG4gIG9wZW46IGJvb2xlYW47XG4gIG9uVG9nZ2xlOiAob3BlbjogYm9vbGVhbikgPT4gdm9pZDtcbiAgLyoqIEN1dHMgYSB0ZXh0IGF0IHRoZSBtYXRjaGVzLiAqL1xuICBtYXJrOiAodGV4dDogc3RyaW5nKSA9PiBQYXJ0W107XG4gIG9wZW5Ob3RlOiAocGFuZTogUGFuZVR5cGUgfCBib29sZWFuKSA9PiB2b2lkO1xuICAvKiogTGVmdCBvdXQgd2hlbiB0aGUgc2Vzc2lvbiBjYW5ub3QgYmUgcmVzdW1lZC4gKi9cbiAgcmVzdW1lPzogKCkgPT4gdm9pZDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGRyYXdQYXJ0cyhwYXJlbnQ6IEhUTUxFbGVtZW50LCBwYXJ0czogUGFydFtdKTogdm9pZCB7XG4gIGZvciAoY29uc3QgcGFydCBvZiBwYXJ0cykge1xuICAgIGlmIChwYXJ0LmhpdCkgcGFyZW50LmNyZWF0ZUVsKCdtYXJrJywgeyB0ZXh0OiBwYXJ0LnRleHQgfSk7XG4gICAgZWxzZSBwYXJlbnQuYXBwZW5kVGV4dChwYXJ0LnRleHQpO1xuICB9XG59XG5cbi8qKiBDYWxscyBgcnVuYCBmb3IgYSBjbGljaywgRW50ZXIgb3IgU3BhY2Ugb24gYGVsYCBpdHNlbGYuICovXG5leHBvcnQgZnVuY3Rpb24gb25QcmVzcyhlbDogSFRNTEVsZW1lbnQsIHJ1bjogKGV2dDogTW91c2VFdmVudCB8IEtleWJvYXJkRXZlbnQpID0+IHZvaWQpOiB2b2lkIHtcbiAgZWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBydW4pO1xuICBlbC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGV2dCkgPT4ge1xuICAgIGlmIChldnQudGFyZ2V0ICE9PSBlbCB8fCAoZXZ0LmtleSAhPT0gJ0VudGVyJyAmJiBldnQua2V5ICE9PSAnICcpKSByZXR1cm47XG4gICAgZXZ0LnByZXZlbnREZWZhdWx0KCk7XG4gICAgcnVuKGV2dCk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiBkcmF3V2hvKHBhcmVudDogSFRNTEVsZW1lbnQsIHdobzogTWVzc2FnZVsnd2hvJ10pOiB2b2lkIHtcbiAgY29uc3QgbGFiZWwgPSB3aG8gPT09ICd5b3UnID8gJ1lvdScgOiAnQWdlbnQnO1xuICBjb25zdCBlbCA9IHBhcmVudC5jcmVhdGVTcGFuKHsgY2xzOiAnc2VhcmNoLXZpZXctd2hvJywgYXR0cjogeyByb2xlOiAnaW1nJyB9IH0pO1xuICBzZXRJY29uKGVsLCB3aG8gPT09ICd5b3UnID8gJ3VzZXInIDogJ2JvdCcpO1xuICBzZXRUb29sdGlwKGVsLCBsYWJlbCk7XG59XG5cbi8qKiBcIjEyIERlY2VtYmVyLCAxNjo0MlwiLCBpbiB0aGUgdXNlcidzIG93biB3YXkgb2Ygd3JpdGluZyBkYXRlczsgdGhlIHllYXIgb25seSB3aGVuIGl0IGlzIGFub3RoZXIgb25lLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHdoZW4oYXQ6IHN0cmluZywgbm93ID0gbmV3IERhdGUoKSwgbG9jYWxlPzogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3QgZGF0ZSA9IG5ldyBEYXRlKGF0KTtcbiAgaWYgKE51bWJlci5pc05hTihkYXRlLmdldFRpbWUoKSkpIHJldHVybiAnJztcbiAgY29uc3QgeWVhciA9IGRhdGUuZ2V0RnVsbFllYXIoKSA9PT0gbm93LmdldEZ1bGxZZWFyKCkgPyB1bmRlZmluZWQgOiAnbnVtZXJpYyc7XG4gIHJldHVybiBkYXRlLnRvTG9jYWxlU3RyaW5nKGxvY2FsZSwgeyBkYXk6ICdudW1lcmljJywgbW9udGg6ICdsb25nJywgeWVhciwgaG91cjogJ251bWVyaWMnLCBtaW51dGU6ICcyLWRpZ2l0JyB9KTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGRyYXdTYWlkKHBhcmVudDogSFRNTEVsZW1lbnQsIHsgbWVzc2FnZSwgbGluZXMgfTogU2FpZEhpdCwgbzogU2FpZE9wdGlvbnMpOiB2b2lkIHtcbiAgY29uc3QgZWwgPSBwYXJlbnQuY3JlYXRlRGl2KCk7XG4gIGNvbnN0IGRyYXcgPSAob3BlbjogYm9vbGVhbiwgbGluZSA9IDApID0+IHtcbiAgICBlbC5lbXB0eSgpO1xuICAgIGlmIChvcGVuKSByZXR1cm4gZHJhd01lc3NhZ2UoZWwsIG1lc3NhZ2UsIG8sICgpID0+IHRvZ2dsZShmYWxzZSwgbGluZSkpO1xuICAgIGxpbmVzLnNsaWNlKDAsIG8ubWF4KS5mb3JFYWNoKChoaXQsIGkpID0+IHtcbiAgICAgIGNvbnN0IHJvdyA9IGVsLmNyZWF0ZURpdih7IGNsczogJ3NlYXJjaC12aWV3LWhpdCBpcy1zYWlkJywgYXR0cjogeyByb2xlOiAnYnV0dG9uJywgdGFiaW5kZXg6ICcwJywgJ2FyaWEtZXhwYW5kZWQnOiAnZmFsc2UnIH0gfSk7XG4gICAgICBkcmF3V2hvKHJvdywgbWVzc2FnZS53aG8pO1xuICAgICAgZHJhd1BhcnRzKHJvdy5jcmVhdGVTcGFuKCksIGhpdC5wYXJ0cyk7XG4gICAgICBvblByZXNzKHJvdywgKCkgPT4gdG9nZ2xlKHRydWUsIGkpKTtcbiAgICB9KTtcbiAgICByZXR1cm4gdW5kZWZpbmVkO1xuICB9O1xuICAvKiogVGhlIGtleWJvYXJkIHN0YXlzIHdoZXJlIGl0IHdhczogb24gdGhlIG1lc3NhZ2UsIG9yIGJhY2sgb24gdGhlIGxpbmUgaXQgY2FtZSBmcm9tLiAqL1xuICBjb25zdCB0b2dnbGUgPSAob3BlbjogYm9vbGVhbiwgbGluZTogbnVtYmVyKSA9PiB7XG4gICAgby5vblRvZ2dsZShvcGVuKTtcbiAgICBkcmF3KG9wZW4sIGxpbmUpO1xuICAgIGNvbnN0IHNob3duID0gZWwuY2hpbGRyZW5bb3BlbiA/IDAgOiBsaW5lXSBhcyBIVE1MRWxlbWVudCB8IHVuZGVmaW5lZDtcbiAgICBzaG93bj8uZm9jdXMoeyBwcmV2ZW50U2Nyb2xsOiB0cnVlIH0pO1xuICAgIC8vIEl0IGZpdHMgaW4gdGhlIHBhbmUsIHNvIGl0cyBpY29ucyBjb21lIGludG8gdmlldyB3aXRoIGl0LlxuICAgIHNob3duPy5zY3JvbGxJbnRvVmlldyh7IGJsb2NrOiAnbmVhcmVzdCcgfSk7XG4gIH07XG4gIGRyYXcoby5vcGVuKTtcbn1cblxuZnVuY3Rpb24gZHJhd01lc3NhZ2UocGFyZW50OiBIVE1MRWxlbWVudCwgbWVzc2FnZTogTWVzc2FnZSwgbzogU2FpZE9wdGlvbnMsIGZvbGQ6ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgY29uc3QgZWwgPSBwYXJlbnQuY3JlYXRlRGl2KHsgY2xzOiAnc2VhcmNoLXZpZXctbWVzc2FnZScsIGF0dHI6IHsgcm9sZTogJ2dyb3VwJywgdGFiaW5kZXg6ICcwJyB9IH0pO1xuICBjb25zdCB0ZXh0ID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAnc2VhcmNoLXZpZXctbWVzc2FnZS10ZXh0JyB9KTtcbiAgZm9yIChjb25zdCBibG9jayBvZiBibG9ja3MobWVzc2FnZS50ZXh0KSkge1xuICAgIGNvbnN0IGJvZHkgPSB0ZXh0LmNyZWF0ZUVsKGJsb2NrLmtpbmQgPT09ICdjb2RlJyA/ICdwcmUnIDogJ3AnLCB7IGNsczogYmxvY2sua2luZCA9PT0gJ2hlYWRpbmcnID8gJ2lzLWhlYWRpbmcnIDogdW5kZWZpbmVkIH0pO1xuICAgIGZvciAoY29uc3Qgc3BhbiBvZiBibG9jay5zcGFucykge1xuICAgICAgY29uc3QgaW5uZXIgPSBzcGFuLmtpbmQgPT09ICd0ZXh0JyA/IGJvZHlcbiAgICAgICAgOiBzcGFuLmtpbmQgPT09ICdsaW5rJyA/IGJvZHkuY3JlYXRlRWwoJ2EnLCB7IGNsczogJ2V4dGVybmFsLWxpbmsnLCBocmVmOiBzcGFuLmhyZWYsIGF0dHI6IHsgdGFyZ2V0OiAnX2JsYW5rJywgcmVsOiAnbm9vcGVuZXInIH0gfSlcbiAgICAgICAgICA6IGJvZHkuY3JlYXRlRWwoc3Bhbi5raW5kKTtcbiAgICAgIGRyYXdQYXJ0cyhpbm5lciwgby5tYXJrKHNwYW4udGV4dCkpO1xuICAgIH1cbiAgfVxuICBjb25zdCBmb290ID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAnc2VhcmNoLXZpZXctbWVzc2FnZS1mb290JyB9KTtcbiAgZHJhd1dobyhmb290LCBtZXNzYWdlLndobyk7XG4gIGZvb3QuY3JlYXRlU3Bhbih7IGNsczogJ3NlYXJjaC12aWV3LW1lc3NhZ2Utd2hlbicsIHRleHQ6IHdoZW4obWVzc2FnZS5hdCkgfSk7XG4gIHVpLmJ1dHRvbihmb290LCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ2ZpbGUtdGV4dCcsIGxhYmVsOiAnT3BlbiBzZXNzaW9uIG5vdGUnLCBvbkNsaWNrOiAoZXZ0KSA9PiBvLm9wZW5Ob3RlKEtleW1hcC5pc01vZEV2ZW50KGV2dCkpIH0pO1xuICBpZiAoby5yZXN1bWUpIHVpLmJ1dHRvbihmb290LCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ3BsYXknLCBsYWJlbDogJ1Jlc3VtZSBzZXNzaW9uJywgb25DbGljazogby5yZXN1bWUgfSk7XG5cbiAgb25QcmVzcyhlbCwgKGV2dCkgPT4ge1xuICAgIC8vIEEgbGluaywgYW4gaWNvbiwgb3IgdGhlIGVuZCBvZiBzZWxlY3Rpbmcgc29tZSBvZiB0aGUgdGV4dCBpcyBub3QgYSBjbGljayBvbiB0aGUgbWVzc2FnZS5cbiAgICBpZiAoKGV2dC50YXJnZXQgYXMgSFRNTEVsZW1lbnQpLmNsb3Nlc3QoJ2EsIGJ1dHRvbiwgLmNsaWNrYWJsZS1pY29uJykpIHJldHVybjtcbiAgICBpZiAoZXZ0LnR5cGUgPT09ICdjbGljaycgJiYgIWVsLndpbi5nZXRTZWxlY3Rpb24oKT8uaXNDb2xsYXBzZWQpIHJldHVybjtcbiAgICBmb2xkKCk7XG4gIH0pO1xuICAvLyBBIGxvbmcgbWVzc2FnZSBzY3JvbGxzIGluIGl0cyBvd24gYm94OiBzdGFydCBhdCB0aGUgZmlyc3QgbWF0Y2guXG4gIGNvbnN0IGZpcnN0ID0gdGV4dC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignbWFyaycpO1xuICBpZiAoZmlyc3QgJiYgdGV4dC5zY3JvbGxIZWlnaHQgPiB0ZXh0LmNsaWVudEhlaWdodCkge1xuICAgIGNvbnN0IGRvd24gPSBmaXJzdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS50b3AgLSB0ZXh0LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLnRvcDtcbiAgICBpZiAoZG93biA+IHRleHQuY2xpZW50SGVpZ2h0IC8gMikgdGV4dC5zY3JvbGxUb3AgPSBkb3duIC0gdGV4dC5jbGllbnRIZWlnaHQgLyAzO1xuICB9XG59XG4iLCAiLy8gVGhlIHRleHQgb2YgYSBtZXNzYWdlIGFzIGJsb2NrcyB0byBkcmF3LiBQdXJlLiBJdCBpcyBub3QgaGFuZGVkIHRvIEhlbGVuaXRlJ3Mgbm90ZSByZW5kZXJlcjogdGhhdCBydW5zIHdoYXQgYSBub3RlIG1heVxuLy8gaG9sZCAocXVlcmllcywgZW1iZWRzLCBpbWFnZXMgZnJvbSB0aGUgd2ViKSwgYW5kIGFuIG9sZCBtZXNzYWdlIG11c3QgZG8gbm90aGluZyB3aGVuIGl0IGlzIG9wZW5lZC5cblxuZXhwb3J0IGludGVyZmFjZSBTcGFuIHtcbiAgdGV4dDogc3RyaW5nO1xuICBraW5kOiAndGV4dCcgfCAnc3Ryb25nJyB8ICdjb2RlJyB8ICdsaW5rJztcbiAgaHJlZj86IHN0cmluZztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBCbG9jayB7XG4gIC8qKiBgY29kZWAga2VlcHMgaXRzIHNwYWNlcyBhbmQgaXMgbmV2ZXIgZm9ybWF0dGVkOiBhIGNvZGUgYmxvY2sgb3IgYSB0YWJsZS4gKi9cbiAga2luZDogJ3RleHQnIHwgJ2hlYWRpbmcnIHwgJ2NvZGUnO1xuICBzcGFuczogU3BhbltdO1xufVxuXG5jb25zdCBJTkxJTkUgPSAvKGArKSg/IWApKFtcXHNcXFNdKj9bXmBdKVxcMSg/IWApfFxcKlxcKig/PVxcUykoW1xcc1xcU10qP1xcUylcXCpcXCp8XFxbKFteXFxdXFxuXSspXFxdXFwoKGh0dHBzPzpcXC9cXC9bXlxccyldKylcXCkvZztcblxuZnVuY3Rpb24gc3BhbnModGV4dDogc3RyaW5nKTogU3BhbltdIHtcbiAgY29uc3Qgb3V0OiBTcGFuW10gPSBbXTtcbiAgbGV0IGF0ID0gMDtcbiAgZm9yIChjb25zdCBtIG9mIHRleHQubWF0Y2hBbGwoSU5MSU5FKSkge1xuICAgIGlmIChtLmluZGV4ID4gYXQpIG91dC5wdXNoKHsga2luZDogJ3RleHQnLCB0ZXh0OiB0ZXh0LnNsaWNlKGF0LCBtLmluZGV4KSB9KTtcbiAgICBpZiAobVsxXSkgb3V0LnB1c2goeyBraW5kOiAnY29kZScsIHRleHQ6IG1bMl0gfSk7XG4gICAgZWxzZSBpZiAobVszXSkgb3V0LnB1c2goeyBraW5kOiAnc3Ryb25nJywgdGV4dDogbVszXS5yZXBsYWNlKC9gL2csICcnKSB9KTtcbiAgICBlbHNlIG91dC5wdXNoKHsga2luZDogJ2xpbmsnLCB0ZXh0OiBtWzRdLnJlcGxhY2UoL2AvZywgJycpLCBocmVmOiBtWzVdIH0pO1xuICAgIGF0ID0gbS5pbmRleCArIG1bMF0ubGVuZ3RoO1xuICB9XG4gIGlmIChhdCA8IHRleHQubGVuZ3RoKSBvdXQucHVzaCh7IGtpbmQ6ICd0ZXh0JywgdGV4dDogdGV4dC5zbGljZShhdCkgfSk7XG4gIHJldHVybiBvdXQ7XG59XG5cbi8qKiBQYXJhZ3JhcGhzLCBoZWFkaW5ncywgY29kZSBibG9ja3MgYW5kIHRhYmxlcywgd2l0aCBib2xkLCBjb2RlIGFuZCBsaW5rcyBpbiB0aGVtLiBUaGUgcmVzdCBzdGF5cyBhcyBpdCB3YXMgdHlwZWQuICovXG5leHBvcnQgZnVuY3Rpb24gYmxvY2tzKHRleHQ6IHN0cmluZyk6IEJsb2NrW10ge1xuICBjb25zdCBvdXQ6IEJsb2NrW10gPSBbXTtcbiAgbGV0IGxpbmVzOiBzdHJpbmdbXSA9IFtdO1xuICBsZXQgdGFibGUgPSBmYWxzZTtcbiAgY29uc3QgZmx1c2ggPSAoKSA9PiB7XG4gICAgY29uc3QgYm9keSA9IGxpbmVzLmpvaW4oJ1xcbicpO1xuICAgIGlmIChib2R5LnRyaW0oKSkgb3V0LnB1c2godGFibGUgPyB7IGtpbmQ6ICdjb2RlJywgc3BhbnM6IFt7IGtpbmQ6ICd0ZXh0JywgdGV4dDogYm9keSB9XSB9IDogeyBraW5kOiAndGV4dCcsIHNwYW5zOiBzcGFucyhib2R5KSB9KTtcbiAgICBsaW5lcyA9IFtdO1xuICAgIHRhYmxlID0gZmFsc2U7XG4gIH07XG4gIGNvbnN0IGFsbCA9IHRleHQuc3BsaXQoL1xccj9cXG4vKTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBhbGwubGVuZ3RoOyBpKyspIHtcbiAgICBjb25zdCBsaW5lID0gYWxsW2ldO1xuICAgIGNvbnN0IGZlbmNlID0gL15cXHMqKGB7Myx9fH57Myx9KS8uZXhlYyhsaW5lKT8uWzFdO1xuICAgIGNvbnN0IGhlYWRpbmcgPSAvXiN7MSw2fVxccysoLispJC8uZXhlYyhsaW5lKTtcbiAgICBjb25zdCByb3cgPSAvXlxccypcXHwuKlxcfFxccyokLy50ZXN0KGxpbmUpO1xuICAgIGlmIChmZW5jZSkge1xuICAgICAgZmx1c2goKTtcbiAgICAgIGNvbnN0IGNvZGU6IHN0cmluZ1tdID0gW107XG4gICAgICB3aGlsZSAoKytpIDwgYWxsLmxlbmd0aCAmJiAhYWxsW2ldLnRyaW1TdGFydCgpLnN0YXJ0c1dpdGgoZmVuY2UpKSBjb2RlLnB1c2goYWxsW2ldKTtcbiAgICAgIGlmIChjb2RlLmxlbmd0aCkgb3V0LnB1c2goeyBraW5kOiAnY29kZScsIHNwYW5zOiBbeyBraW5kOiAndGV4dCcsIHRleHQ6IGNvZGUuam9pbignXFxuJykgfV0gfSk7XG4gICAgfSBlbHNlIGlmIChoZWFkaW5nKSB7XG4gICAgICBmbHVzaCgpO1xuICAgICAgb3V0LnB1c2goeyBraW5kOiAnaGVhZGluZycsIHNwYW5zOiBzcGFucyhoZWFkaW5nWzFdKSB9KTtcbiAgICB9IGVsc2UgaWYgKCFsaW5lLnRyaW0oKSkgZmx1c2goKTtcbiAgICBlbHNlIHtcbiAgICAgIGlmIChyb3cgIT09IHRhYmxlKSBmbHVzaCgpO1xuICAgICAgdGFibGUgPSByb3c7XG4gICAgICBsaW5lcy5wdXNoKGxpbmUpO1xuICAgIH1cbiAgfVxuICBmbHVzaCgpO1xuICByZXR1cm4gb3V0O1xufVxuIiwgIi8vIE9uZSBzZWFyY2ggb3ZlciB0aGUgbm90ZXM6IHdoaWNoIG5vdGVzLCBpbiB3aGF0IG9yZGVyLCBhbmQgYSBydW4gdGhhdCBzdG9wcyBhcyBzb29uIGFzIGl0IGlzIGNhbmNlbGxlZC4gUHVyZS5cbmltcG9ydCB7IGNvbXBpbGUsIHR5cGUgTGluZUhpdCwgdHlwZSBNYXRjaGVyLCB0eXBlIFF1ZXJ5IH0gZnJvbSAnLi9xdWVyeSc7XG5pbXBvcnQgdHlwZSB7IE1lc3NhZ2UgfSBmcm9tICcuL3RyYW5zY3JpcHQnO1xuXG4vKiogV2hlcmUgSGVsZW5pdGUga2VlcHMgYWdlbnQgc2Vzc2lvbnMuICovXG5leHBvcnQgY29uc3QgU0VTU0lPTlMgPSAnQ2hhdHMvJztcbi8qKiBBIHNlYXJjaCBzdG9wcyBoZXJlOiBwYXN0IGl0LCBhbm90aGVyIHdvcmQgaGVscHMgbW9yZSB0aGFuIG1vcmUgbm90ZXMuICovXG5leHBvcnQgY29uc3QgTUFYX05PVEVTID0gMjAwO1xuLyoqIEhvdyBtYW55IHNlc3Npb25zLCB0aGUgbmV3ZXN0IGZpcnN0LCBoYXZlIHRoZWlyIGNvbnZlcnNhdGlvbiByZWFkIGFzIHdlbGwgYXMgdGhlaXIgbm90ZS4gKi9cbmV4cG9ydCBjb25zdCBNQVhfQ09OVkVSU0FUSU9OUyA9IDUwMDtcbi8qKiBOb3RlcyByZWFkIHRvZ2V0aGVyLiAqL1xuY29uc3QgQkFUQ0ggPSAxNjtcbi8qKiBMb25nZXN0IHN0cmV0Y2ggb2Ygd29yayBiZWZvcmUgdGhlIHdpbmRvdyBnZXRzIGEgdHVybiwgaW4gbXMuICovXG5jb25zdCBTTElDRSA9IDEyO1xuXG5leHBvcnQgaW50ZXJmYWNlIE5vdGUge1xuICBwYXRoOiBzdHJpbmc7XG4gIHN0YXQ6IHsgbXRpbWU6IG51bWJlciB9O1xufVxuXG4vKiogQSBtZXNzYWdlIG9mIGEgc2Vzc2lvbidzIGNvbnZlcnNhdGlvbiwgYW5kIGl0cyBsaW5lcyB0aGF0IG1hdGNoLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTYWlkSGl0IHtcbiAgbWVzc2FnZTogTWVzc2FnZTtcbiAgbGluZXM6IExpbmVIaXRbXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBOb3RlSGl0PE4gZXh0ZW5kcyBOb3RlID0gTm90ZT4ge1xuICBub3RlOiBOO1xuICBsaW5lczogTGluZUhpdFtdO1xuICAvKiogV2hhdCB3YXMgc2FpZCBpbiB0aGUgc2Vzc2lvbiwgZm9yIGEgc2Vzc2lvbiBub3RlLiAqL1xuICBzYWlkOiBTYWlkSGl0W107XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgT3V0Y29tZSB7XG4gIC8qKiBJdCBzdG9wcGVkIGF0IHRoZSBsaW1pdCwgc28gbW9yZSBub3RlcyBtYXkgbWF0Y2guICovXG4gIGxpbWl0ZWQ6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUnVuT3B0aW9uczxOIGV4dGVuZHMgTm90ZT4ge1xuICBub3RlczogTltdO1xuICBxdWVyeTogUXVlcnk7XG4gIHJlYWQ6IChub3RlOiBOKSA9PiBQcm9taXNlPHN0cmluZz47XG4gIC8qKiBXaGF0IHdhcyBzYWlkIGluIHRoZSBzZXNzaW9uIGEgbm90ZSBpcyBhYm91dDsgZW1wdHkgZm9yIGFueSBvdGhlciBub3RlLiAqL1xuICBjb252ZXJzYXRpb24/OiAobm90ZTogTikgPT4gUHJvbWlzZTxNZXNzYWdlW10+O1xuICAvKiogQ2FsbGVkIHdpdGggZWFjaCBncm91cCBvZiBtYXRjaGluZyBub3RlcywgaW4gb3JkZXIuICovXG4gIG9uSGl0czogKGhpdHM6IE5vdGVIaXQ8Tj5bXSkgPT4gdm9pZDtcbiAgc2lnbmFsOiBBYm9ydFNpZ25hbDtcbiAgbGltaXQ/OiBudW1iZXI7XG59XG5cbmV4cG9ydCBjb25zdCBpc1Nlc3Npb24gPSAobm90ZTogeyBwYXRoOiBzdHJpbmcgfSk6IGJvb2xlYW4gPT4gbm90ZS5wYXRoLnN0YXJ0c1dpdGgoU0VTU0lPTlMpO1xuXG4vKiogVGhlIG5vdGVzIHRvIHNlYXJjaCwgdGhlIGxhc3QgY2hhbmdlZCBmaXJzdC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwaWNrTm90ZXM8TiBleHRlbmRzIE5vdGU+KG5vdGVzOiBOW10sIHNlc3Npb25zOiBib29sZWFuKTogTltdIHtcbiAgcmV0dXJuIG5vdGVzLmZpbHRlcigobikgPT4gc2Vzc2lvbnMgfHwgIWlzU2Vzc2lvbihuKSkuc29ydCgoYSwgYikgPT4gYi5zdGF0Lm10aW1lIC0gYS5zdGF0Lm10aW1lKTtcbn1cblxuLyoqIEhvdyBtYW55IGxpbmVzIG1hdGNoZWQuICovXG5leHBvcnQgY29uc3QgbWF0Y2hlcyA9IChoaXQ6IE5vdGVIaXQpOiBudW1iZXIgPT4gaGl0LnNhaWQucmVkdWNlKChuLCBzKSA9PiBuICsgcy5saW5lcy5sZW5ndGgsIGhpdC5saW5lcy5sZW5ndGgpO1xuXG4vKiogQSBsaW5lIHdpdGhvdXQgaXRzIHF1b3RlIG1hcmtzIGFuZCBleHRyYSBzcGFjZXM6IGEgc2Vzc2lvbiBub3RlIHF1b3RlcyB5b3VyIGZpcnN0IHByb21wdC4gKi9cbmNvbnN0IHBsYWluID0gKGxpbmU6IHN0cmluZykgPT4gbGluZS5yZXBsYWNlKC9eW1xccz5dKy8sICcnKS50cmltKCkucmVwbGFjZSgvXFxzKy9nLCAnICcpO1xuXG4vKiogU2VhcmNoZXMgYSBub3RlIGFuZCBpdHMgY29udmVyc2F0aW9uIGFzIG9uZSB0ZXh0OiBhIHdvcmQgbWF5IGJlIGluIGVpdGhlci4gTnVsbCB3aGVuIGEgd29yZCBpcyBpbiBuZWl0aGVyLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGZpbmQobWF0Y2g6IE1hdGNoZXIsIHRleHQ6IHN0cmluZywgY29udmVyc2F0aW9uOiBNZXNzYWdlW10pOiBQaWNrPE5vdGVIaXQsICdsaW5lcycgfCAnc2FpZCc+IHwgbnVsbCB7XG4gIGxldCBtaXNzaW5nID0gbWF0Y2gubWlzc2luZyh0ZXh0KTtcbiAgZm9yIChjb25zdCBtIG9mIGNvbnZlcnNhdGlvbikge1xuICAgIGlmICghbWlzc2luZy5sZW5ndGgpIGJyZWFrO1xuICAgIG1pc3NpbmcgPSBtYXRjaC5taXNzaW5nKG0udGV4dCwgbWlzc2luZyk7XG4gIH1cbiAgaWYgKG1pc3NpbmcubGVuZ3RoKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgbGluZXMgPSBtYXRjaC5saW5lcyh0ZXh0KTtcbiAgaWYgKCFjb252ZXJzYXRpb24ubGVuZ3RoKSByZXR1cm4gbGluZXMubGVuZ3RoID8geyBsaW5lcywgc2FpZDogW10gfSA6IG51bGw7XG4gIC8vIFRoZSBzYW1lIHdvcmRzIGluIHRoZSBub3RlIGFuZCB0aGUgY29udmVyc2F0aW9uIHNob3cgb25jZSwgYXMgdGhlIG5vdGUncyBsaW5lLlxuICBjb25zdCBpbk5vdGUgPSB0ZXh0LnNwbGl0KC9cXHI/XFxuLyk7XG4gIGNvbnN0IHNob3duID0gbmV3IFNldChsaW5lcy5tYXAoKGwpID0+IHBsYWluKGluTm90ZVtsLmxpbmVdKSkpO1xuICBjb25zdCBzYWlkOiBTYWlkSGl0W10gPSBbXTtcbiAgZm9yIChjb25zdCBtZXNzYWdlIG9mIGNvbnZlcnNhdGlvbikge1xuICAgIGNvbnN0IGFsbCA9IG1lc3NhZ2UudGV4dC5zcGxpdCgvXFxyP1xcbi8pO1xuICAgIGNvbnN0IG93biA9IG1hdGNoLmxpbmVzKG1lc3NhZ2UudGV4dCkuZmlsdGVyKChsKSA9PiAhc2hvd24uaGFzKHBsYWluKGFsbFtsLmxpbmVdKSkpO1xuICAgIGlmIChvd24ubGVuZ3RoKSBzYWlkLnB1c2goeyBtZXNzYWdlLCBsaW5lczogb3duIH0pO1xuICB9XG4gIHJldHVybiB7IGxpbmVzLCBzYWlkIH07XG59XG5cbmNvbnN0IGJyZWF0aGUgPSAoKSA9PiBuZXcgUHJvbWlzZTx2b2lkPigoZG9uZSkgPT4gc2V0VGltZW91dChkb25lLCAwKSk7XG5cbi8qKiBTZWFyY2hlcyB0aGUgbm90ZXMgaW4gb3JkZXIuIFJlc29sdmVzIG51bGwgd2hlbiBpdCB3YXMgY2FuY2VsbGVkOyBub3RoaW5nIGlzIHJlcG9ydGVkIGFmdGVyIHRoYXQuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcnVuU2VhcmNoPE4gZXh0ZW5kcyBOb3RlPihvOiBSdW5PcHRpb25zPE4+KTogUHJvbWlzZTxPdXRjb21lIHwgbnVsbD4ge1xuICBjb25zdCBsaW1pdCA9IG8ubGltaXQgPz8gTUFYX05PVEVTO1xuICBjb25zdCBtYXRjaCA9IGNvbXBpbGUoby5xdWVyeSk7XG4gIGxldCBmb3VuZCA9IDA7XG4gIGxldCBzaW5jZSA9IHBlcmZvcm1hbmNlLm5vdygpO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IG8ubm90ZXMubGVuZ3RoOyBpICs9IEJBVENIKSB7XG4gICAgY29uc3QgYmF0Y2ggPSBvLm5vdGVzLnNsaWNlKGksIGkgKyBCQVRDSCk7XG4gICAgLy8gQSBub3RlIGRlbGV0ZWQgb3IgdW5yZWFkYWJsZSBzaW5jZSB0aGUgbGlzdCB3YXMgbWFkZSBpcyBza2lwcGVkLCBub3QgYW4gZXJyb3IuXG4gICAgY29uc3QgdGV4dHMgPSBhd2FpdCBQcm9taXNlLmFsbChiYXRjaC5tYXAoKG4pID0+IFByb21pc2UuYWxsKFtvLnJlYWQobikuY2F0Y2goKCkgPT4gJycpLCBvLmNvbnZlcnNhdGlvbj8uKG4pLmNhdGNoKCgpID0+IFtdKSA/PyBbXV0pKSk7XG4gICAgaWYgKG8uc2lnbmFsLmFib3J0ZWQpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGhpdHM6IE5vdGVIaXQ8Tj5bXSA9IFtdO1xuICAgIGxldCBsaW1pdGVkID0gZmFsc2U7XG4gICAgZm9yIChsZXQgayA9IDA7IGsgPCBiYXRjaC5sZW5ndGg7IGsrKykge1xuICAgICAgaWYgKHBlcmZvcm1hbmNlLm5vdygpIC0gc2luY2UgPiBTTElDRSkge1xuICAgICAgICBhd2FpdCBicmVhdGhlKCk7XG4gICAgICAgIGlmIChvLnNpZ25hbC5hYm9ydGVkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgc2luY2UgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICAgIH1cbiAgICAgIGNvbnN0IGhpdCA9IGZpbmQobWF0Y2gsIC4uLnRleHRzW2tdKTtcbiAgICAgIGlmICghaGl0KSBjb250aW51ZTtcbiAgICAgIGlmIChmb3VuZCA9PT0gbGltaXQpIHtcbiAgICAgICAgbGltaXRlZCA9IHRydWU7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgICAgZm91bmQrKztcbiAgICAgIGhpdHMucHVzaCh7IG5vdGU6IGJhdGNoW2tdLCAuLi5oaXQgfSk7XG4gICAgfVxuICAgIGlmIChoaXRzLmxlbmd0aCkgby5vbkhpdHMoaGl0cyk7XG4gICAgaWYgKGxpbWl0ZWQpIHJldHVybiB7IGxpbWl0ZWQgfTtcbiAgfVxuICByZXR1cm4geyBsaW1pdGVkOiBmYWxzZSB9O1xufVxuXG5jb25zdCBjb3VudCA9IChuOiBudW1iZXIsIG9uZTogc3RyaW5nLCBtYW55OiBzdHJpbmcpID0+IGAke24udG9Mb2NhbGVTdHJpbmcoJ2VuLVVTJyl9ICR7biA9PT0gMSA/IG9uZSA6IG1hbnl9YDtcblxuLyoqIFNhaWQgd2hlbiBvbGRlciBjb252ZXJzYXRpb25zIHdlcmUgbGVmdCBvdXQuICovXG5leHBvcnQgY29uc3QgT0xERVIgPSBgQ29udmVyc2F0aW9ucyBvbGRlciB0aGFuIHRoZSBuZXdlc3QgJHtNQVhfQ09OVkVSU0FUSU9OU30gd2VyZSBub3Qgc2VhcmNoZWQuYDtcblxuLyoqIFRoZSBsaW5lIG92ZXIgdGhlIHJlc3VsdHMuIGBvbGRlcmA6IHRoZXJlIGFyZSBtb3JlIHNlc3Npb25zIHRoYW4gaGF2ZSB0aGVpciBjb252ZXJzYXRpb24gcmVhZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzdW1tYXJ5KGhpdHM6IE5vdGVIaXRbXSwgbGltaXRlZDogYm9vbGVhbiwgb2xkZXIgPSBmYWxzZSk6IHN0cmluZyB7XG4gIGNvbnN0IHRvdGFsID0gY291bnQoaGl0cy5yZWR1Y2UoKG4sIGgpID0+IG4gKyBtYXRjaGVzKGgpLCAwKSwgJ21hdGNoJywgJ21hdGNoZXMnKTtcbiAgaWYgKGxpbWl0ZWQpIHJldHVybiBgJHt0b3RhbH0uIFN0b3BwZWQgYXQgJHtjb3VudChoaXRzLmxlbmd0aCwgJ25vdGUnLCAnbm90ZXMnKX06IGFkZCBhIHdvcmQgdG8gbmFycm93IGl0LmA7XG4gIHJldHVybiBgJHt0b3RhbH0gaW4gJHtjb3VudChoaXRzLmxlbmd0aCwgJ25vdGUnLCAnbm90ZXMnKX0ke29sZGVyID8gYC4gJHtPTERFUn1gIDogJyd9YDtcbn1cblxuLyoqIFdoYXQgdG8gc2F5IHdoZW4gbm90aGluZyBtYXRjaGVkLiBgc2tpcHBlZGA6IHRoZXJlIGFyZSBhZ2VudCBzZXNzaW9ucyBhbmQgdGhleSB3ZXJlIGxlZnQgb3V0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG5vdGhpbmdGb3VuZChxdWVyeTogUXVlcnksIHNraXBwZWQ6IGJvb2xlYW4sIG9sZGVyID0gZmFsc2UpOiBzdHJpbmcge1xuICBjb25zdCB3b3JkcyA9IHF1ZXJ5LnRlcm1zLm1hcCgodCkgPT4gYFx1MjAxQyR7dH1cdTIwMURgKS5qb2luKCcgYW5kICcpO1xuICByZXR1cm4gYE5vIG5vdGUgY29udGFpbnMgJHt3b3Jkc30uJHtza2lwcGVkID8gJyBBZ2VudCBzZXNzaW9ucyB3ZXJlIG5vdCBzZWFyY2hlZC4nIDogJyd9JHtvbGRlciA/IGAgJHtPTERFUn1gIDogJyd9YDtcbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUVBLElBQUFBLG1CQUF1RDtBQUN2RCxJQUFBQyxtQkFBbUI7OztBQ1NuQixJQUFNLFFBQVE7QUFFZCxJQUFNLFNBQVM7QUFHZixJQUFNLG9CQUFvQixJQUFJLE9BQU8sT0FBTztBQUFBLEVBQzFDO0FBQUEsRUFDQTtBQUFBLEVBQ0E7QUFBQSxFQUNBO0FBQUEsRUFDQTtBQUFBLEVBQ0E7QUFBQSxFQUNBO0FBQUEsRUFDQTtBQUFBLEVBQ0E7QUFBQSxFQUNBO0FBQUEsRUFDQTtBQUFBLEVBQ0E7QUFDRixFQUFFLEtBQUssR0FBRyxDQUFDLEdBQUc7QUFFZCxJQUFNLFVBQVU7QUFHVCxTQUFTLFVBQVUsUUFBd0I7QUFDaEQsUUFBTSxVQUFVLDJDQUEyQyxLQUFLLE1BQU0sSUFBSSxDQUFDLEVBQUUsS0FBSztBQUNsRixNQUFJLFFBQVMsUUFBTyxDQUFDLFNBQVMsMkNBQTJDLEtBQUssTUFBTSxJQUFJLENBQUMsRUFBRSxLQUFLLENBQUMsRUFBRSxPQUFPLE9BQU8sRUFBRSxLQUFLLEdBQUc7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QVcsSUFBSTtBQUMvQixjQUFVLGNBQWMsTUFBTSxFQUFFLE9BQU8sS0FBSyxDQUFDO0FBQzdDLFFBQUksS0FBSyxnQkFBZ0IsV0FBWSxNQUFLLEtBQUssU0FBUztBQUFBLEVBQzFEO0FBQUE7QUFBQSxFQUdRLFdBQWdCO0FBQ3RCLFdBQVEsS0FBSyxJQUFZLFNBQVMsWUFBWSxlQUFlO0FBQUEsRUFDL0Q7QUFBQSxFQUVRLFdBQVcsTUFBc0M7QUFDdkQsV0FBTyxLQUFLLElBQUksY0FBYyxhQUFhLElBQUksR0FBRyxlQUFlLENBQUM7QUFBQSxFQUNwRTtBQUFBLEVBRUEsZ0JBQWdCLE1BQXNCO0FBQ3BDLFdBQU8sT0FBTyxLQUFLLFdBQVcsSUFBSSxFQUFFLG9CQUFvQjtBQUFBLEVBQzFEO0FBQUEsRUFFQSxhQUFhLE1BQWEsUUFBeUM7QUFDakUsV0FBTyxLQUFLLGNBQWMsS0FBSyxLQUFLLFdBQVcsSUFBSSxFQUFFLGlCQUFpQixNQUFNO0FBQUEsRUFDOUU7QUFBQSxFQUVBLFFBQVEsTUFBa0M7QUFDeEMsVUFBTSxFQUFFLFlBQVksSUFBSSxTQUFTLE9BQU8sSUFBSSxLQUFLLFdBQVcsSUFBSTtBQUNoRSxRQUFJLE9BQU8sT0FBTyxZQUFZLENBQUMsTUFBTSxZQUFZLFNBQVMsT0FBTyxPQUFPLENBQUMsS0FBSyxVQUFVLFNBQVMsT0FBTyxNQUFNLENBQUMsRUFBRyxRQUFPO0FBQ3pILFFBQUksT0FBTyxLQUFLLFNBQVMsR0FBRyxrQkFBa0IsV0FBWSxRQUFPO0FBQ2pFLFdBQU8sTUFBTTtBQUNYLGNBQVEsUUFBUSxLQUFLLFNBQVMsR0FBRyxnQkFBZ0IsSUFBSSxFQUFFLFVBQVUsS0FBSyxLQUFLLENBQUMsQ0FBQyxFQUFFLE1BQU0sQ0FBQyxNQUFlO0FBQ25HLDRCQUFHLE9BQU8saUNBQWlDLGFBQWEsUUFBUSxFQUFFLFVBQVUsT0FBTyxDQUFDLENBQUMsSUFBSSxFQUFFLE1BQU0sUUFBUSxDQUFDO0FBQUEsTUFDNUcsQ0FBQztBQUFBLElBQ0g7QUFBQSxFQUNGO0FBQUEsRUFFQSxNQUFNLFlBQVksSUFBNEI7QUFDNUMsU0FBSyxXQUFXO0FBQ2hCLGVBQVcsUUFBUSxLQUFLLElBQUksVUFBVSxnQkFBZ0IsU0FBUyxFQUFHLEtBQUksS0FBSyxnQkFBZ0IsV0FBWSxNQUFLLEtBQUssUUFBUTtBQUN6SCxVQUFNLEtBQUssU0FBUyxFQUFFLFVBQVUsR0FBRyxDQUFDO0FBQUEsRUFDdEM7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJhY2NvdW50RGlycyIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIiwgImJvZHkiXQp9Cg==
