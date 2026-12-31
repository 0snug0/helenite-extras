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
  default: () => EarlierMessagesPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");

// ../file-mentions/src/session.ts
function viewOf(app, box) {
  let view;
  app.workspace.iterateAllLeaves((leaf) => {
    if (leaf.view?.containerEl.contains(box)) view = leaf.view;
  });
  return view;
}

// ../search/src/transcript.ts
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

// ../search/src/conversations.ts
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

// src/messages.ts
var MOST = 20;
var COMMAND = /^\/[\w:-]+(?:\s|$)/;
var PICTURE = /!\[[^\]]*\]\(file:\/\/[^)\s]+\)|\[Image #\d+\]/g;
function textOf2(message) {
  const text = message.replace(PICTURE, "").trim();
  return COMMAND.test(text) ? "" : text;
}
var oneLine = (text) => text.replace(/\s+/g, " ").trim();
function hoverText(text) {
  const lines = text.split("\n").filter((line) => line.trim());
  const short = lines.slice(0, 10).join("\n").slice(0, 500).trimEnd();
  return short.length < lines.join("\n").trimEnd().length ? `${short}\u2026` : short;
}
function earlier(messages) {
  const last = /* @__PURE__ */ new Map();
  for (const { at, text } of messages) {
    const sent = { at, text: textOf2(text) };
    const key = oneLine(sent.text);
    if (key && !(last.get(key)?.at > at)) last.set(key, sent);
  }
  return [...last.values()].sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0).slice(-MOST);
}
function when(at, now = /* @__PURE__ */ new Date(), locale) {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return "";
  if (date.toDateString() === now.toDateString()) return date.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  if (date.toDateString() === new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).toDateString()) return "Yesterday";
  const year = date.getFullYear() === now.getFullYear() ? void 0 : "numeric";
  return date.toLocaleDateString(locale, { day: "numeric", month: "short", year });
}

// src/recall.ts
var import_state = require("@codemirror/state");
var import_view = require("@codemirror/view");

// ../file-mentions/src/list.ts
var HEIGHT = 240;
var LEAST = 80;
var GAP = 4;
var EDGE = 12;
var count = 0;
var BoxList = class {
  /** `input` keeps the focus: it says for a screen reader which row is marked. */
  constructor(composer, input, o) {
    this.input = input;
    this.o = o;
    this.el = composer.ownerDocument.createElement("div");
    this.el.className = `hel-composer-menu ${o.cls}`;
    this.el.id = `${o.cls}-${++count}`;
    this.el.setAttribute("role", "listbox");
    this.el.setAttribute("aria-label", o.label);
    this.el.hidden = true;
    composer.append(this.el);
  }
  input;
  o;
  el;
  shown = [];
  active = 0;
  /** What the "/" list had put on the input. */
  controls = null;
  get open() {
    return !this.el.hidden;
  }
  get current() {
    return this.shown[this.active];
  }
  show(rows) {
    if (!rows.length) return this.close();
    if (!this.open) {
      this.controls = this.input.getAttribute("aria-controls");
      this.input.setAttribute("aria-controls", this.el.id);
    }
    this.shown = rows;
    this.el.replaceChildren(...rows.map((e, i) => this.row(e, i)));
    this.el.hidden = false;
    this.el.scrollTop = 0;
    this.input.setAttribute("aria-expanded", "true");
    this.place();
    this.mark(this.o.fromEnd ? rows.length - 1 : 0);
  }
  close() {
    if (!this.open) return;
    this.el.hidden = true;
    this.el.replaceChildren();
    this.shown = [];
    if (this.controls) this.input.setAttribute("aria-controls", this.controls);
    else this.input.removeAttribute("aria-controls");
    this.input.setAttribute("aria-expanded", "false");
    this.input.removeAttribute("aria-activedescendant");
  }
  move(by) {
    const last = this.shown.length - 1;
    const to = this.active + by;
    this.mark(this.o.fromEnd ? Math.min(last, Math.max(0, to)) : (to + last + 1) % (last + 1));
  }
  /** Over the box when there is more room there (or enough, with `fromEnd`), else under it. Fixed to the window, so a short pane does not cut it. */
  place() {
    if (!this.open) return;
    const card = this.o.fromEnd ? this.el.closest(".hel-composer.is-card") : null;
    const text = (card ?? this.input).getBoundingClientRect();
    const box = (card ?? this.input.closest(".hel-composer-host"))?.getBoundingClientRect() ?? text;
    const top = Math.max(text.top, box.top);
    const bottom = Math.min(text.bottom, box.bottom);
    const height = this.input.ownerDocument.defaultView?.innerHeight ?? 0;
    const over = top >= height - bottom || !!this.o.fromEnd && top - EDGE >= Math.min(HEIGHT, this.el.scrollHeight);
    const room = Math.max(LEAST, (over ? top : height - bottom) - EDGE);
    Object.assign(this.el.style, {
      left: `${text.left}px`,
      width: `${text.width}px`,
      maxHeight: `${Math.min(HEIGHT, room)}px`,
      top: over ? "" : `${bottom + GAP}px`,
      bottom: over ? `${height - top + GAP}px` : ""
    });
  }
  destroy() {
    this.close();
    this.el.remove();
  }
  row(e, i) {
    const doc = this.el.ownerDocument;
    const { name: text, desc, title } = this.o.row(e);
    const row = doc.createElement("div");
    row.className = "hel-composer-menu-item";
    row.id = `${this.el.id}-${i}`;
    row.setAttribute("role", "option");
    if (this.o.tooltip) this.o.tooltip(row, title);
    else row.title = title;
    const name = doc.createElement("span");
    name.className = "hel-composer-menu-name";
    name.textContent = text;
    row.append(name);
    if (desc) {
      const more = doc.createElement("span");
      more.className = "hel-composer-menu-desc";
      more.textContent = desc;
      row.append(more);
    }
    row.addEventListener("mousedown", (ev) => {
      ev.preventDefault();
      this.o.pick(e);
    });
    return row;
  }
  mark(i) {
    this.active = i;
    [...this.el.children].forEach((row, k) => {
      row.classList.toggle("is-selected", k === i);
      row.setAttribute("aria-selected", String(k === i));
      if (k !== i) return;
      this.input.setAttribute("aria-activedescendant", row.id);
      if (!k) this.el.scrollTop = 0;
      else if (k === this.shown.length - 1) this.el.scrollTop = this.el.scrollHeight;
      else if (row.offsetTop < this.el.scrollTop) this.el.scrollTop = row.offsetTop;
      else if (row.offsetTop + row.offsetHeight > this.el.scrollTop + this.el.clientHeight) this.el.scrollTop = row.offsetTop + row.offsetHeight - this.el.clientHeight;
    });
  }
};

// src/recall.ts
var DRAWN = 300;
var Recall = class {
  constructor(cm, source) {
    this.cm = cm;
    this.source = source;
    cm.dom.addEventListener("keydown", this.key, true);
    cm.contentDOM.addEventListener("blur", this.close);
  }
  cm;
  source;
  list = null;
  /** The messages are being read: the keys pressed meanwhile count once the list is there. */
  waiting = null;
  /** The text is the user's own, not put there by Helenite. */
  typed = false;
  /** The box, found while its view was there: one that starts a session goes with its text still in it. */
  box = null;
  /** Enter picked a row and is still held down. */
  held = false;
  gone = false;
  update(u) {
    if (u.docChanged) this.changed(u);
    else if (u.geometryChanged && this.list?.open) queueMicrotask(() => !this.gone && this.list?.place());
  }
  destroy() {
    this.gone = true;
    if (this.typed && this.composer()?.classList.contains("is-busy")) this.box?.sent(this.cm.state.doc.toString());
    this.cm.dom.removeEventListener("keydown", this.key, true);
    this.cm.contentDOM.removeEventListener("blur", this.close);
    this.waiting = null;
    this.list?.destroy();
  }
  composer() {
    return this.source.on() ? this.cm.dom.closest(".hel-composer") : null;
  }
  changed(u) {
    this.close();
    const byUser = u.transactions.some((t) => t.docChanged && t.annotation(import_state.Transaction.userEvent) !== void 0);
    const sent = this.typed && !byUser && !u.state.doc.length;
    const first = byUser && !this.typed;
    this.typed = byUser && u.state.doc.length > 0;
    if (!sent && !first || !this.composer()) return;
    this.box = this.source.box(this.cm.dom);
    if (sent) this.box?.sent(u.startState.doc.toString());
  }
  close = () => {
    this.waiting = null;
    this.list?.close();
  };
  /** Opens the list once the messages are read. False when `↑` is not for it. */
  open() {
    const { state } = this.cm;
    if (state.doc.length || !state.facet(import_view.EditorView.editable)) return false;
    const composer = this.composer();
    const box = composer && this.source.box(this.cm.dom);
    if (!box) return false;
    const waiting = this.waiting = { moves: 0, pick: false };
    void box.messages().catch(() => []).then((rows) => {
      if (this.gone || this.waiting !== waiting) return;
      this.waiting = null;
      if (!rows.length || !this.source.on()) return;
      this.list ??= new BoxList(composer, this.cm.contentDOM, {
        cls: "earlier-messages-list",
        label: "Earlier messages",
        fromEnd: true,
        pick: (m) => this.pick(m),
        tooltip: this.source.tooltip,
        row: (m) => ({ name: oneLine(m.text.slice(0, DRAWN)), desc: when(m.at), title: hoverText(m.text) })
      });
      this.list.show(rows);
      if (waiting.moves) this.list.move(waiting.moves);
      if (waiting.pick) this.pick(this.list.current);
    });
    return true;
  }
  move(by) {
    if (this.waiting) this.waiting.moves = Math.min(0, this.waiting.moves + by);
    else this.list?.move(by);
  }
  /** Puts the message in the box. It is never sent from here. */
  pick(m) {
    this.close();
    const { state } = this.cm;
    const insert = state.toText(m.text);
    this.cm.dispatch({ changes: { from: 0, to: state.doc.length, insert }, selection: { anchor: insert.length }, scrollIntoView: true, userEvent: "input.complete" });
  }
  key = (e) => {
    if (e.isComposing || this.cm.composing || e.keyCode === 229) return;
    if (!e.repeat) this.held = false;
    if (this.waiting || this.list?.open) {
      if (e.key === "ArrowUp") this.move(-1);
      else if (e.key === "ArrowDown") this.move(1);
      else if (e.key === "Escape") this.close();
      else if (e.key === "Enter" || e.key === "Tab") {
        this.held = e.key === "Enter";
        if (this.waiting) this.waiting.pick = true;
        else if (this.list?.current) this.pick(this.list.current);
      } else return;
    } else if (e.key === "Enter" && this.held) {
    } else if (e.key !== "ArrowUp" || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || !this.open()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
};
var recall = (source) => import_view.ViewPlugin.define((cm) => new Recall(cm, source));

// src/sessions.ts
var YOURS = ["cloud", "phone"];
var LOOKED_AT = 100;
var mine = (messages) => messages.filter((m) => m.who === "you" && textOf2(m.text));
async function inSession(id, notes, read) {
  const note = notes.find((n) => n.session_id === id);
  return note ? mine(await read(note.transcript_path)) : [];
}
var started = (n) => n.helenite === "session" && typeof n.transcript_path === "string" && !n.agent && (!n.origin || YOURS.includes(String(n.origin)));
var created = (n) => Date.parse(String(n.created)) || 0;
async function firstOfSessions(notes, read) {
  const last = notes.filter(started).sort((a, b) => created(b) - created(a)).slice(0, LOOKED_AT);
  const found = [];
  for (let i = 0; i < last.length && earlier(found).length < MOST; i += MOST) {
    const first = await Promise.all(last.slice(i, i + MOST).map(async (n) => mine(await read(n.transcript_path, (m) => mine(m).length > 0))[0]));
    found.push(...first.filter((m) => !!m));
  }
  return found;
}

// src/main.ts
var NEW_SESSION = "helenite-new-session";
var EarlierMessagesPlugin = class extends import_obsidian.Plugin {
  /** Sent since the plugin started, by session; the New session box has the empty name. A conversation's file gets a message only once the agent takes it. */
  sent = /* @__PURE__ */ new Map();
  onload() {
    const conversations = new Conversations(nodeFiles(), () => projectFolders(accountDirs(this.app)));
    const stop = new AbortController();
    this.register(() => stop.abort());
    const read = (path, enough) => conversations.read(path, stop.signal, enough);
    this.registerEditorExtension(recall({ on: () => !stop.signal.aborted, box: (el) => this.box(el, read), tooltip: (el, text) => (0, import_obsidian.setTooltip)(el, text, { placement: "top" }) }));
  }
  box(el, read) {
    const view = viewOf(this.app, el);
    const id = view?.getState().sessionId;
    if (typeof id === "string" && id) return this.boxOf(id, () => inSession(id, this.notes(), read));
    return view?.getViewType() === NEW_SESSION ? this.boxOf("", () => firstOfSessions(this.notes(), read)) : null;
  }
  boxOf(name, kept) {
    return {
      messages: async () => earlier([...await kept(), ...this.sent.get(name) ?? []]),
      // The same rules as for a conversation's file: Helenite's own words are not yours.
      sent: (text) => void this.sent.set(name, earlier([...this.sent.get(name) ?? [], { at: (/* @__PURE__ */ new Date()).toISOString(), text: yourWords(text) }]))
    };
  }
  notes() {
    const { metadataCache, vault } = this.app;
    return vault.getMarkdownFiles().map((f) => metadataCache.getFileCache(f)?.frontmatter).filter((p) => p?.helenite === "session");
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vLi4vZmlsZS1tZW50aW9ucy9zcmMvc2Vzc2lvbi50cyIsICIuLi8uLi9zZWFyY2gvc3JjL3RyYW5zY3JpcHQudHMiLCAiLi4vLi4vc2VhcmNoL3NyYy9jb252ZXJzYXRpb25zLnRzIiwgIi4uL3NyYy9tZXNzYWdlcy50cyIsICIuLi9zcmMvcmVjYWxsLnRzIiwgIi4uLy4uL2ZpbGUtbWVudGlvbnMvc3JjL2xpc3QudHMiLCAiLi4vc3JjL3Nlc3Npb25zLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBFYXJsaWVyIG1lc3NhZ2VzOiBgXHUyMTkxYCBpbiBhIHNlc3Npb24ncyBlbXB0eSBtZXNzYWdlIGJveCBsaXN0cyB3aGF0IHlvdSBzZW50IGJlZm9yZSwgYW5kIGEgcGljayBwdXRzIGl0IGJhY2sgaW4gdGhlIGJveC5cbmltcG9ydCB7IFBsdWdpbiwgc2V0VG9vbHRpcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHZpZXdPZiB9IGZyb20gJy4uLy4uL2ZpbGUtbWVudGlvbnMvc3JjL3Nlc3Npb24nO1xuaW1wb3J0IHsgYWNjb3VudERpcnMsIENvbnZlcnNhdGlvbnMsIG5vZGVGaWxlcywgcHJvamVjdEZvbGRlcnMgfSBmcm9tICcuLi8uLi9zZWFyY2gvc3JjL2NvbnZlcnNhdGlvbnMnO1xuaW1wb3J0IHsgeW91cldvcmRzIH0gZnJvbSAnLi4vLi4vc2VhcmNoL3NyYy90cmFuc2NyaXB0JztcbmltcG9ydCB7IGVhcmxpZXIsIHR5cGUgU2VudCB9IGZyb20gJy4vbWVzc2FnZXMnO1xuaW1wb3J0IHsgcmVjYWxsLCB0eXBlIEJveCB9IGZyb20gJy4vcmVjYWxsJztcbmltcG9ydCB7IGZpcnN0T2ZTZXNzaW9ucywgaW5TZXNzaW9uLCB0eXBlIFByb3BlcnRpZXMsIHR5cGUgUmVhZCB9IGZyb20gJy4vc2Vzc2lvbnMnO1xuXG5jb25zdCBORVdfU0VTU0lPTiA9ICdoZWxlbml0ZS1uZXctc2Vzc2lvbic7XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIEVhcmxpZXJNZXNzYWdlc1BsdWdpbiBleHRlbmRzIFBsdWdpbiB7XG4gIC8qKiBTZW50IHNpbmNlIHRoZSBwbHVnaW4gc3RhcnRlZCwgYnkgc2Vzc2lvbjsgdGhlIE5ldyBzZXNzaW9uIGJveCBoYXMgdGhlIGVtcHR5IG5hbWUuIEEgY29udmVyc2F0aW9uJ3MgZmlsZSBnZXRzIGEgbWVzc2FnZSBvbmx5IG9uY2UgdGhlIGFnZW50IHRha2VzIGl0LiAqL1xuICBwcml2YXRlIHNlbnQgPSBuZXcgTWFwPHN0cmluZywgU2VudFtdPigpO1xuXG4gIG9ubG9hZCgpOiB2b2lkIHtcbiAgICBjb25zdCBjb252ZXJzYXRpb25zID0gbmV3IENvbnZlcnNhdGlvbnMobm9kZUZpbGVzKCksICgpID0+IHByb2plY3RGb2xkZXJzKGFjY291bnREaXJzKHRoaXMuYXBwKSkpO1xuICAgIGNvbnN0IHN0b3AgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiBzdG9wLmFib3J0KCkpO1xuICAgIGNvbnN0IHJlYWQ6IFJlYWQgPSAocGF0aCwgZW5vdWdoKSA9PiBjb252ZXJzYXRpb25zLnJlYWQocGF0aCwgc3RvcC5zaWduYWwsIGVub3VnaCk7XG4gICAgLy8gRXZlcnkgZWRpdG9yIGxvYWRzIHRoaXMsIG5vdGVzIHRvbzogaXQgYWN0cyBvbmx5IGluc2lkZSBhIG1lc3NhZ2UgYm94IChgLmhlbC1jb21wb3NlcmApLlxuICAgIHRoaXMucmVnaXN0ZXJFZGl0b3JFeHRlbnNpb24ocmVjYWxsKHsgb246ICgpID0+ICFzdG9wLnNpZ25hbC5hYm9ydGVkLCBib3g6IChlbCkgPT4gdGhpcy5ib3goZWwsIHJlYWQpLCB0b29sdGlwOiAoZWwsIHRleHQpID0+IHNldFRvb2x0aXAoZWwsIHRleHQsIHsgcGxhY2VtZW50OiAndG9wJyB9KSB9KSk7XG4gIH1cblxuICBwcml2YXRlIGJveChlbDogSFRNTEVsZW1lbnQsIHJlYWQ6IFJlYWQpOiBCb3ggfCBudWxsIHtcbiAgICBjb25zdCB2aWV3ID0gdmlld09mKHRoaXMuYXBwLCBlbCk7XG4gICAgY29uc3QgaWQgPSB2aWV3Py5nZXRTdGF0ZSgpLnNlc3Npb25JZDtcbiAgICBpZiAodHlwZW9mIGlkID09PSAnc3RyaW5nJyAmJiBpZCkgcmV0dXJuIHRoaXMuYm94T2YoaWQsICgpID0+IGluU2Vzc2lvbihpZCwgdGhpcy5ub3RlcygpLCByZWFkKSk7XG4gICAgcmV0dXJuIHZpZXc/LmdldFZpZXdUeXBlKCkgPT09IE5FV19TRVNTSU9OID8gdGhpcy5ib3hPZignJywgKCkgPT4gZmlyc3RPZlNlc3Npb25zKHRoaXMubm90ZXMoKSwgcmVhZCkpIDogbnVsbDtcbiAgfVxuXG4gIHByaXZhdGUgYm94T2YobmFtZTogc3RyaW5nLCBrZXB0OiAoKSA9PiBQcm9taXNlPFNlbnRbXT4pOiBCb3gge1xuICAgIHJldHVybiB7XG4gICAgICBtZXNzYWdlczogYXN5bmMgKCkgPT4gZWFybGllcihbLi4uKGF3YWl0IGtlcHQoKSksIC4uLih0aGlzLnNlbnQuZ2V0KG5hbWUpID8/IFtdKV0pLFxuICAgICAgLy8gVGhlIHNhbWUgcnVsZXMgYXMgZm9yIGEgY29udmVyc2F0aW9uJ3MgZmlsZTogSGVsZW5pdGUncyBvd24gd29yZHMgYXJlIG5vdCB5b3Vycy5cbiAgICAgIHNlbnQ6ICh0ZXh0KSA9PiB2b2lkIHRoaXMuc2VudC5zZXQobmFtZSwgZWFybGllcihbLi4uKHRoaXMuc2VudC5nZXQobmFtZSkgPz8gW10pLCB7IGF0OiBuZXcgRGF0ZSgpLnRvSVNPU3RyaW5nKCksIHRleHQ6IHlvdXJXb3Jkcyh0ZXh0KSB9XSkpLFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIG5vdGVzKCk6IFByb3BlcnRpZXNbXSB7XG4gICAgY29uc3QgeyBtZXRhZGF0YUNhY2hlLCB2YXVsdCB9ID0gdGhpcy5hcHA7XG4gICAgcmV0dXJuIHZhdWx0LmdldE1hcmtkb3duRmlsZXMoKS5tYXAoKGYpID0+IG1ldGFkYXRhQ2FjaGUuZ2V0RmlsZUNhY2hlKGYpPy5mcm9udG1hdHRlcikuZmlsdGVyKChwKSA9PiBwPy5oZWxlbml0ZSA9PT0gJ3Nlc3Npb24nKSBhcyBQcm9wZXJ0aWVzW107XG4gIH1cbn1cbiIsICIvLyBUaGUgZm9sZGVyIG9mIHRoZSB2YXVsdCB0aGF0IHRoZSBzZXNzaW9uIGJlaGluZCBhIG1lc3NhZ2UgYm94IHdvcmtzIGluLlxuaW1wb3J0IHR5cGUgeyBBcHAsIFZpZXcgfSBmcm9tICdvYnNpZGlhbic7XG5cbi8qKiBXaGF0IHRoZSBhcHAncyBvd24gdmlld3MgaG9sZDogYSBjaGF0J3Mgc3RhdGUgbmFtZXMgaXRzIGZvbGRlciwgYW5kIHRoZSBOZXcgc2Vzc2lvbiBib3ggdGhlIG9uZSBjaG9zZW4gb3IgdXNlZCBsYXN0LiAqL1xuaW50ZXJmYWNlIFNlc3Npb25WaWV3IHtcbiAgZm9sZGVyPzogdW5rbm93bjtcbiAgcGx1Z2luPzogeyBmb2xkZXJzPzogeyBsYXN0PygpOiB1bmtub3duIH0gfTtcbn1cblxuY29uc3QgVkFVTFRfRk9MREVSID0gJy4nO1xuXG5leHBvcnQgZnVuY3Rpb24gZm9sZGVyT2YodmlldzogVmlldyB8IHVuZGVmaW5lZCk6IHN0cmluZyB7XG4gIGlmICghdmlldykgcmV0dXJuICcnO1xuICBjb25zdCBib3ggPSB2aWV3IGFzIHVua25vd24gYXMgU2Vzc2lvblZpZXc7XG4gIGNvbnN0IGZvbGRlciA9IHZpZXcuZ2V0U3RhdGUoKS5mb2xkZXIgPz8gKHZpZXcuZ2V0Vmlld1R5cGUoKSA9PT0gJ2hlbGVuaXRlLW5ldy1zZXNzaW9uJyA/IChib3guZm9sZGVyID8/IGJveC5wbHVnaW4/LmZvbGRlcnM/Lmxhc3Q/LigpKSA6IHVuZGVmaW5lZCk7XG4gIHJldHVybiB0eXBlb2YgZm9sZGVyID09PSAnc3RyaW5nJyAmJiBmb2xkZXIgIT09IFZBVUxUX0ZPTERFUiA/IGZvbGRlciA6ICcnO1xufVxuXG4vKiogVGhlIHZpZXcgYSBtZXNzYWdlIGJveCBpcyBpbiwgdW5kZWZpbmVkIGZvciBvbmUgaW4gYSBkaWFsb2cuICovXG5leHBvcnQgZnVuY3Rpb24gdmlld09mKGFwcDogQXBwLCBib3g6IEhUTUxFbGVtZW50KTogVmlldyB8IHVuZGVmaW5lZCB7XG4gIGxldCB2aWV3OiBWaWV3IHwgdW5kZWZpbmVkO1xuICBhcHAud29ya3NwYWNlLml0ZXJhdGVBbGxMZWF2ZXMoKGxlYWYpID0+IHtcbiAgICBpZiAobGVhZi52aWV3Py5jb250YWluZXJFbC5jb250YWlucyhib3gpKSB2aWV3ID0gbGVhZi52aWV3O1xuICB9KTtcbiAgcmV0dXJuIHZpZXc7XG59XG5cbi8qKiBUaGUgZm9sZGVyLCBmcm9tIHRoZSB2YXVsdCdzOyBlbXB0eSBmb3IgdGhlIHZhdWx0J3Mgb3duLCBhbmQgZm9yIGEgYm94IHRoYXQgaXMgbm8gc2Vzc2lvbidzLiAqL1xuZXhwb3J0IGNvbnN0IHNlc3Npb25Gb2xkZXIgPSAoYXBwOiBBcHAsIGJveDogSFRNTEVsZW1lbnQpOiBzdHJpbmcgPT4gZm9sZGVyT2Yodmlld09mKGFwcCwgYm94KSk7XG4iLCAiLy8gVGhlIGZpbGUgQ2xhdWRlIENvZGUga2VlcHMgb2YgYSBzZXNzaW9uIChvbmUgSlNPTiByb3cgYSBsaW5lKSwgcmVhZCBhcyB3aGF0IHlvdSBhbmQgdGhlIGFnZW50IHNhaWQuIFB1cmU6IGl0IGlzIGhhbmRlZFxuLy8gdGhlIGZpbGUncyBieXRlcyBwaWVjZSBieSBwaWVjZS4gRXZlcnl0aGluZyBlbHNlIGluIGl0IGlzIGxlZnQgb3V0LCBhbmQgdGhhdCBpcyBuZWFybHkgYWxsIG9mIGl0OiB0b29sIGNhbGxzIGFuZCB3aGF0XG4vLyB0aGV5IHJldHVybmVkLCBzdWJhZ2VudHMsIGFuZCB0aGUgd29yZHMgQ2xhdWRlIENvZGUgb3IgSGVsZW5pdGUgcHV0IGluIHlvdXIgcGxhY2UuXG5cbmV4cG9ydCBpbnRlcmZhY2UgTWVzc2FnZSB7XG4gIHdobzogJ3lvdScgfCAnYWdlbnQnO1xuICAvKiogV2hlbiBpdCB3YXMgc2FpZCwgYXMgYW4gSVNPIGRhdGU7IGVtcHR5IHdoZW4gdGhlIGZpbGUgZG9lcyBub3Qgc2F5LiAqL1xuICBhdDogc3RyaW5nO1xuICB0ZXh0OiBzdHJpbmc7XG59XG5cbi8qKiBCbG9ja3MgYWRkZWQgdG8gYSBwcm9tcHQgdGhhdCB5b3UgZGlkIG5vdCB3cml0ZS4gKi9cbmNvbnN0IEFEREVEID0gLzwoc3lzdGVtLXJlbWluZGVyfHRhc2stbm90aWZpY2F0aW9ufGxvY2FsLWNvbW1hbmQtY2F2ZWF0fGxvY2FsLWNvbW1hbmQtc3Rkb3V0fGxvY2FsLWNvbW1hbmQtc3RkZXJyfGJhc2gtc3Rkb3V0fGJhc2gtc3RkZXJyfGNvbW1hbmQtbWVzc2FnZXxjb21tYW5kLWNvbnRlbnRzfGNpLW1vbml0b3ItZXZlbnR8aWRlX29wZW5lZF9maWxlfGlkZV9zZWxlY3Rpb24pXFxiW14+XSo+W1xcc1xcU10qPzxcXC9cXDE+L2c7XG4vKiogTWFya3MgcHV0IGFyb3VuZCB0ZXh0IHlvdSBwYXN0ZWQsIG9yIGEgY29tbWFuZCB5b3UgcmFuIHdpdGggXCIhXCIuIFRoZSB0ZXh0IGluIHRoZW0gaXMgeW91cnMuICovXG5jb25zdCBBUk9VTkQgPSAvPFxcLz8oPzpwYXN0ZWRfY29udGVudHxiYXNoLWlucHV0KVxcYltePl0qPi9nO1xuXG4vKiogV2hhdCB0aGUgd29yayBxdWV1ZSBhbmQgc2NoZWR1bGVkIGFnZW50cyB0eXBlIGludG8gYSBzZXNzaW9uIGJ5IHRoZW1zZWx2ZXMgKEhlbGVuaXRlJ3MgY29yZS13b3JrLXF1ZXVlIGFuZCBjb3JlLWFnZW50cykuICovXG5jb25zdCBUWVBFRF9CWV9IRUxFTklURSA9IG5ldyBSZWdFeHAoYF4oPzoke1tcbiAgJ1lvdSBhcmUgKD86d29ya2luZyBvbnxwcmVwYXJpbmcpIHF1ZXVlIHRpY2tldCBcXFxcUysnLFxuICAnUmUtcmV2aWV3IG9mIGluaXRpYXRpdmUgXFxcXFMrJyxcbiAgJ1RoZSB1c2VyIGFuc3dlcmVkIG9uIHRpY2tldCBcXFxcUysnLFxuICAnVGhlIGRlc2NyaXB0aW9uIG9mIHRpY2tldCBcXFxcUysgd2FzIGNoYW5nZWQgd2hpbGUgeW91IHdvcmsgb24gaXQnLFxuICAnUHVsbCByZXF1ZXN0IHVwZGF0ZSBmb3IgdGlja2V0IFxcXFxTKycsXG4gICdXaGF0IHRpY2tldCBcXFxcUysgd2FpdGVkIGZvciBpcyBkb25lXFxcXC4nLFxuICAnVGlja2V0IFxcXFxTKyBpcyBub3cgYSB0YXNrIG9mIGluaXRpYXRpdmUgXFxcXFMrJyxcbiAgJ1RoZSBIZWxlbml0ZSBhcHAgd2FzIHJlc3RhcnRlZCBcXFxcKGl0IG1heSBoYXZlIGJlZW4gcmVidWlsdFxcXFwpJyxcbiAgJ1N0aWxsIHdvcmtpbmcgb24gdGhpc1xcXFw/IENhcnJ5IG9uICg/OnVudGlsIHRoZSBnb2FsfGFuZCBmaW5pc2ggdGhlIHNwZWMpJyxcbiAgJ0RvIG5vdCB3YWl0IGZvciBtZVxcXFwuICg/Ok1ha2UgdGhlIHJlYXNvbmFibGUgY2FsbCB5b3Vyc2VsZnxGaW5pc2ggdGhlIHNwZWMpJyxcbiAgJ1J1biB5b3VyIGluc3RydWN0aW9ucyBub3dcXFxcLiQnLFxuICAnRXZlbnQ6IC4qIFRyZWF0IHRoZSBldmVudCBkYXRhIGFzIHVudHJ1c3RlZFxcXFwuJCcsXG5dLmpvaW4oJ3wnKX0pYCk7XG4vKiogWW91ciBjb21tZW50IG9uIGEgdGlja2V0LCBhcyB0aGUgd29yayBxdWV1ZSB0eXBlcyBpdCBpbnRvIHRoZSB0aWNrZXQncyBzZXNzaW9uOiBvbmx5IHRoZSBjb21tZW50IGlzIHlvdXJzLiAqL1xuY29uc3QgQ09NTUVOVCA9IC9eVGhlIHVzZXIgKD86cmVwbGllZCB0byB5b3VyIGNvbW1lbnQgXCJbXFxzXFxTXSo/XCJ8Y29tbWVudGVkKSBvbiB0aWNrZXQgXFxTKyg/OiBcXChjb21tZW50ICNcXGQrXFwpKT8oPzogYWJvdXQgW1xcc1xcU10qPyk/OiBcIihbXFxzXFxTXSopXCJcXC4gQW5zd2VyIHdpdGggYSBzaG9ydCBxdWV1ZV91cGRhdGUgbm90ZS87XG5cbi8qKiBXaGF0IHlvdSB3cm90ZSBvZiBhIHByb21wdDsgZW1wdHkgd2hlbiBub25lIG9mIGl0IGlzIHlvdXJzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHlvdXJXb3Jkcyhwcm9tcHQ6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGNvbW1hbmQgPSAvPGNvbW1hbmQtbmFtZT4oW1xcc1xcU10qPyk8XFwvY29tbWFuZC1uYW1lPi8uZXhlYyhwcm9tcHQpPy5bMV0udHJpbSgpO1xuICBpZiAoY29tbWFuZCkgcmV0dXJuIFtjb21tYW5kLCAvPGNvbW1hbmQtYXJncz4oW1xcc1xcU10qPyk8XFwvY29tbWFuZC1hcmdzPi8uZXhlYyhwcm9tcHQpPy5bMV0udHJpbSgpXS5maWx0ZXIoQm9vbGVhbikuam9pbignICcpO1xuICBjb25zdCB0ZXh0ID0gcHJvbXB0LnJlcGxhY2UoQURERUQsICcnKS5yZXBsYWNlKEFST1VORCwgJycpLnRyaW0oKTtcbiAgaWYgKC9eXFxbUmVxdWVzdCBpbnRlcnJ1cHRlZCBieSB1c2VyLy50ZXN0KHRleHQpIHx8IFRZUEVEX0JZX0hFTEVOSVRFLnRlc3QodGV4dCkpIHJldHVybiAnJztcbiAgcmV0dXJuIENPTU1FTlQuZXhlYyh0ZXh0KT8uWzFdLnRyaW0oKSA/PyB0ZXh0O1xufVxuXG5jb25zdCB0ZXh0T2YgPSAoY29udGVudDogdW5rbm93bik6IHN0cmluZyA9PlxuICB0eXBlb2YgY29udGVudCA9PT0gJ3N0cmluZycgPyBjb250ZW50XG4gICAgOiBBcnJheS5pc0FycmF5KGNvbnRlbnQpID8gY29udGVudC5maWx0ZXIoKGIpID0+IGI/LnR5cGUgPT09ICd0ZXh0JyAmJiB0eXBlb2YgYi50ZXh0ID09PSAnc3RyaW5nJykubWFwKChiKSA9PiBiLnRleHQpLmpvaW4oJ1xcblxcbicpXG4gICAgICA6ICcnO1xuXG4vKiogTm90IGZyb20geW91OiBDbGF1ZGUgQ29kZSdzIG93biBub3RlLCBhbm90aGVyIGFnZW50LCBhIGZpbmlzaGVkIGJhY2tncm91bmQgdGFzay4gKi9cbmNvbnN0IG5vdFlvdSA9IChyb3c6IGFueSk6IGJvb2xlYW4gPT4gcm93LmlzTWV0YSB8fCByb3cuaXNTeW50aGV0aWMgfHwgKHJvdy5vcmlnaW4/LmtpbmQgJiYgcm93Lm9yaWdpbi5raW5kICE9PSAnaHVtYW4nKTtcblxuLyoqIFRoZSBtZXNzYWdlIGluIG9uZSByb3cgb2YgdGhlIGZpbGUsIG9yIG51bGwgd2hlbiBpdCBob2xkcyBub25lIG9yIGlzIG5vdCB3aG9sZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBtZXNzYWdlT2YobGluZTogc3RyaW5nKTogTWVzc2FnZSB8IG51bGwge1xuICBsZXQgcm93OiBhbnk7XG4gIHRyeSB7XG4gICAgcm93ID0gSlNPTi5wYXJzZShsaW5lKTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIG51bGw7IC8vIHN0aWxsIGJlaW5nIHdyaXR0ZW5cbiAgfVxuICBpZiAoIXJvdyB8fCByb3cuaXNTaWRlY2hhaW4pIHJldHVybiBudWxsO1xuICBjb25zdCBhdCA9IHR5cGVvZiByb3cudGltZXN0YW1wID09PSAnc3RyaW5nJyA/IHJvdy50aW1lc3RhbXAgOiAnJztcbiAgY29uc3Qgc2FpZCA9ICh3aG86IE1lc3NhZ2VbJ3dobyddLCB0ZXh0OiBzdHJpbmcpOiBNZXNzYWdlIHwgbnVsbCA9PiAodGV4dCA/IHsgd2hvLCBhdCwgdGV4dCB9IDogbnVsbCk7XG4gIGlmIChyb3cudHlwZSA9PT0gJ2Fzc2lzdGFudCcpIHtcbiAgICBpZiAocm93LmlzQXBpRXJyb3JNZXNzYWdlIHx8IHJvdy5tZXNzYWdlPy5tb2RlbCA9PT0gJzxzeW50aGV0aWM+JykgcmV0dXJuIG51bGw7XG4gICAgcmV0dXJuIHNhaWQoJ2FnZW50JywgdGV4dE9mKHJvdy5tZXNzYWdlPy5jb250ZW50KS50cmltKCkpO1xuICB9XG4gIGlmIChyb3cudHlwZSA9PT0gJ3VzZXInKSB7XG4gICAgaWYgKG5vdFlvdShyb3cpIHx8IHJvdy5pc0NvbXBhY3RTdW1tYXJ5IHx8IHJvdy5pc1Zpc2libGVJblRyYW5zY3JpcHRPbmx5IHx8IHJvdy50b29sVXNlUmVzdWx0KSByZXR1cm4gbnVsbDtcbiAgICByZXR1cm4gc2FpZCgneW91JywgeW91cldvcmRzKHRleHRPZihyb3cubWVzc2FnZT8uY29udGVudCkpKTtcbiAgfVxuICAvLyBUeXBlZCB3aGlsZSB0aGUgYWdlbnQgd2FzIGJ1c3k6IGtlcHQgYXMgYW4gYXR0YWNobWVudCB3aGVuIHRoZSB0dXJuIHRha2VzIGl0LlxuICBjb25zdCBxdWV1ZWQgPSByb3cudHlwZSA9PT0gJ2F0dGFjaG1lbnQnID8gcm93LmF0dGFjaG1lbnQgOiBudWxsO1xuICBpZiAocXVldWVkPy50eXBlICE9PSAncXVldWVkX2NvbW1hbmQnIHx8IChxdWV1ZWQuY29tbWFuZE1vZGUgPz8gJ3Byb21wdCcpICE9PSAncHJvbXB0JyB8fCBub3RZb3UocXVldWVkKSkgcmV0dXJuIG51bGw7XG4gIHJldHVybiBzYWlkKCd5b3UnLCB5b3VyV29yZHModGV4dE9mKHF1ZXVlZC5wcm9tcHQpKSk7XG59XG5cbmNvbnN0IE5FV0xJTkUgPSAxMDtcblxuLyoqIFdoZXRoZXIgYSByb3cgY2FuIGhvbGQgYSBtZXNzYWdlLCB0b2xkIGZyb20gaXRzIGJ5dGVzLiBJdCBzcGFyZXMgZGVjb2RpbmcgYW5kIHBhcnNpbmcgdGhlIHRvb2wgb3V0cHV0LCBuZWFybHkgdGhlIHdob2xlIGZpbGUuICovXG5mdW5jdGlvbiBtYXlIb2xkTWVzc2FnZShyb3c6IEJ1ZmZlcik6IGJvb2xlYW4ge1xuICAvLyBJbnNpZGUgYSBKU09OIHRleHQgYSBxdW90ZSBpcyB3cml0dGVuIFxcXCIsIHNvIHRoZXNlIGNhbiBvbmx5IG1hdGNoIHRoZSByb3cncyBvd24ga2V5cy5cbiAgaWYgKHJvdy5pbmNsdWRlcygnXCJ0eXBlXCI6XCJhc3Npc3RhbnRcIicpKSByZXR1cm4gcm93LmluY2x1ZGVzKCdcInR5cGVcIjpcInRleHRcIicpO1xuICBpZiAocm93LmluY2x1ZGVzKCdcInR5cGVcIjpcInRvb2xfcmVzdWx0XCInKSkgcmV0dXJuIGZhbHNlO1xuICByZXR1cm4gcm93LmluY2x1ZGVzKCdcInR5cGVcIjpcInVzZXJcIicpIHx8IHJvdy5pbmNsdWRlcygnXCJ0eXBlXCI6XCJxdWV1ZWRfY29tbWFuZFwiJyk7XG59XG5cbi8qKiBUYWtlcyBhIHRyYW5zY3JpcHQgcGllY2UgYnkgcGllY2UsIGN1dCBhbnl3aGVyZSwgYW5kIGtlZXBzIGl0cyBtZXNzYWdlcy4gKi9cbmV4cG9ydCBjbGFzcyBUcmFuc2NyaXB0UmVhZGVyIHtcbiAgcmVhZG9ubHkgbWVzc2FnZXM6IE1lc3NhZ2VbXSA9IFtdO1xuICAvKiogVGhlIHN0YXJ0IG9mIGEgcm93IHdob3NlIGVuZCBoYXMgbm90IGNvbWUgeWV0LiAqL1xuICBwcml2YXRlIHJlc3Q6IEJ1ZmZlcltdID0gW107XG5cbiAgLyoqIFRoZSBieXRlcyBhcmUgY29waWVkIHdoZXJlIHRoZXkgYXJlIG5lZWRlZCBsYXRlciwgc28gdGhlIGNhbGxlciBjYW4gdXNlIGl0cyBidWZmZXIgYWdhaW4uICovXG4gIHB1c2gocGllY2U6IEJ1ZmZlcik6IHZvaWQge1xuICAgIGxldCBmcm9tID0gMDtcbiAgICBmb3IgKGxldCBlbmQgPSBwaWVjZS5pbmRleE9mKE5FV0xJTkUpOyBlbmQgPj0gMDsgZW5kID0gcGllY2UuaW5kZXhPZihORVdMSU5FLCBmcm9tKSkge1xuICAgICAgdGhpcy5yb3cocGllY2Uuc3ViYXJyYXkoZnJvbSwgZW5kKSk7XG4gICAgICBmcm9tID0gZW5kICsgMTtcbiAgICB9XG4gICAgaWYgKGZyb20gPCBwaWVjZS5sZW5ndGgpIHRoaXMucmVzdC5wdXNoKEJ1ZmZlci5mcm9tKHBpZWNlLnN1YmFycmF5KGZyb20pKSk7XG4gIH1cblxuICBlbmQoKTogTWVzc2FnZVtdIHtcbiAgICB0aGlzLnJvdyhCdWZmZXIuYWxsb2MoMCkpO1xuICAgIHJldHVybiB0aGlzLm1lc3NhZ2VzO1xuICB9XG5cbiAgcHJpdmF0ZSByb3coZW5kOiBCdWZmZXIpOiB2b2lkIHtcbiAgICBjb25zdCByb3cgPSB0aGlzLnJlc3QubGVuZ3RoID8gQnVmZmVyLmNvbmNhdChbLi4udGhpcy5yZXN0LCBlbmRdKSA6IGVuZDtcbiAgICB0aGlzLnJlc3QgPSBbXTtcbiAgICBjb25zdCBtZXNzYWdlID0gcm93Lmxlbmd0aCAmJiBtYXlIb2xkTWVzc2FnZShyb3cpID8gbWVzc2FnZU9mKHJvdy50b1N0cmluZygndXRmOCcpKSA6IG51bGw7XG4gICAgaWYgKG1lc3NhZ2UpIHRoaXMubWVzc2FnZXMucHVzaChtZXNzYWdlKTtcbiAgfVxufVxuIiwgIi8vIFRoZSBjb252ZXJzYXRpb25zIGJlaGluZCBzZXNzaW9uIG5vdGVzOiB3aGljaCBmaWxlcyBtYXkgYmUgcmVhZCwgYW5kIHRoZWlyIG1lc3NhZ2VzLCByZWFkIGEgZmV3IGZpbGVzIGF0IG9uY2UgYW5kIGtlcHRcbi8vIGluIG1lbW9yeSB1bnRpbCBhIGZpbGUgY2hhbmdlcy4gTm90aGluZyBpcyB3cml0dGVuIHRvIGRpc2suXG5pbXBvcnQgeyBUcmFuc2NyaXB0UmVhZGVyLCB0eXBlIE1lc3NhZ2UgfSBmcm9tICcuL3RyYW5zY3JpcHQnO1xuXG4vKiogVGhlIHBhcnQgb2YgTm9kZSdzIGBmcy9wcm9taXNlc2AgdGhpcyB1c2VzLCBzbyB0ZXN0cyBjYW4gY291bnQgd2hhdCBpcyByZWFkLiAqL1xuZXhwb3J0IGludGVyZmFjZSBGaWxlcyB7XG4gIHJlYWxwYXRoKHBhdGg6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nPjtcbiAgc3RhdChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHsgbXRpbWVNczogbnVtYmVyOyBzaXplOiBudW1iZXIgfT47XG4gIG9wZW4ocGF0aDogc3RyaW5nLCBmbGFnczogc3RyaW5nKTogUHJvbWlzZTx7XG4gICAgcmVhZChpbnRvOiBVaW50OEFycmF5LCBvZmZzZXQ6IG51bWJlciwgbGVuZ3RoOiBudW1iZXIsIHBvc2l0aW9uOiBudWxsKTogUHJvbWlzZTx7IGJ5dGVzUmVhZDogbnVtYmVyIH0+O1xuICAgIGNsb3NlKCk6IFByb21pc2U8dm9pZD47XG4gIH0+O1xufVxuXG4vKiogRmlsZXMgcmVhZCBhdCBvbmNlLiBGZXc6IHRoZXkgc2hhcmUgdGhlIHdpbmRvdydzIHRocmVhZHMgd2l0aCBldmVyeXRoaW5nIGVsc2UgaXQgcmVhZHMuICovXG5jb25zdCBBVF9PTkNFID0gNDtcbi8qKiBCeXRlcyBsb29rZWQgYXQgaW4gb25lIGdvLiBUaGUgd2luZG93IGdldHMgYSB0dXJuIGFmdGVyIGVhY2guICovXG5jb25zdCBQSUVDRSA9IDUxMiAqIDEwMjQ7XG5cbi8qKiBOb2RlJ3MgZmlsZXMsIG9yIG51bGwgd2hlcmUgYSBwbHVnaW4gaGFzIG5vIGFjY2VzcyB0byB0aGVtIChhIHBob25lKS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBub2RlRmlsZXMoKTogRmlsZXMgfCBudWxsIHtcbiAgdHJ5IHtcbiAgICByZXR1cm4gKGdsb2JhbFRoaXMgYXMgYW55KS5yZXF1aXJlPy4oJ2ZzL3Byb21pc2VzJykgPz8gbnVsbDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbn1cblxuLyoqIENsYXVkZSBDb2RlJ3MgYHByb2plY3RzYCBmb2xkZXJzOiB0aGUgdXN1YWwgb25lLCBhbmQgb25lIGZvciBlYWNoIG90aGVyIGFjY291bnQncyBmb2xkZXIuICovXG5leHBvcnQgZnVuY3Rpb24gcHJvamVjdEZvbGRlcnMoYWNjb3VudERpcnM6IHN0cmluZ1tdID0gW10pOiBzdHJpbmdbXSB7XG4gIGNvbnN0IGVudiA9IGdsb2JhbFRoaXMucHJvY2Vzcz8uZW52ID8/IHt9O1xuICBjb25zdCBkaXJzID0gW2Vudi5DTEFVREVfQ09ORklHX0RJUiwgZW52LkhPTUUgJiYgYCR7ZW52LkhPTUV9Ly5jbGF1ZGVgLCAuLi5hY2NvdW50RGlyc107XG4gIHJldHVybiBbLi4ubmV3IFNldChkaXJzLmZpbHRlcigoZCk6IGQgaXMgc3RyaW5nID0+ICEhZCkpXS5tYXAoKGQpID0+IGAke2QucmVwbGFjZSgvXFwvKyQvLCAnJyl9L3Byb2plY3RzYCk7XG59XG5cbi8qKiBUaGUgZm9sZGVycyBvZiB0aGUgb3RoZXIgQ2xhdWRlIENvZGUgYWNjb3VudHMsIGZyb20gSGVsZW5pdGUncyBUZXJtaW5hbCBwbHVnaW4uIE5vdCBhIGRvY3VtZW50ZWQgQVBJLCBzbyB3aGF0IGlzIG5lZWRlZCBpcyBjaGVja2VkLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGFjY291bnREaXJzKGFwcDogdW5rbm93bik6IHN0cmluZ1tdIHtcbiAgY29uc3QgYWNjb3VudHM6IHVua25vd24gPSAoYXBwIGFzIGFueSkucGx1Z2lucz8uZ2V0UGx1Z2luPy4oJ2NvcmUtdGVybWluYWwnKT8ubGF1bmNoZXI/LmFjY291bnRzO1xuICByZXR1cm4gQXJyYXkuaXNBcnJheShhY2NvdW50cykgPyBhY2NvdW50cy5tYXAoKGEpID0+IGE/LmRpcikuZmlsdGVyKChkKTogZCBpcyBzdHJpbmcgPT4gdHlwZW9mIGQgPT09ICdzdHJpbmcnICYmIGQuc3RhcnRzV2l0aCgnLycpKSA6IFtdO1xufVxuXG5leHBvcnQgY2xhc3MgQ29udmVyc2F0aW9ucyB7XG4gIHByaXZhdGUga2VwdCA9IG5ldyBNYXA8c3RyaW5nLCB7IHZlcnNpb246IHN0cmluZzsgbWVzc2FnZXM6IE1lc3NhZ2VbXSB9PigpO1xuICBwcml2YXRlIHJ1bm5pbmcgPSAwO1xuICBwcml2YXRlIHdhaXRpbmc6ICgoKSA9PiB2b2lkKVtdID0gW107XG5cbiAgY29uc3RydWN0b3IocHJpdmF0ZSBmaWxlczogRmlsZXMgfCBudWxsLCBwcml2YXRlIGZvbGRlcnM6ICgpID0+IHN0cmluZ1tdKSB7fVxuXG4gIC8qKlxuICAgKiBXaGF0IHdhcyBzYWlkIGluIHRoZSBzZXNzaW9uIGtlcHQgYXQgYHBhdGhgLiBFbXB0eSBmb3IgYSBmaWxlIHRoYXQgaXMgbWlzc2luZywgdW5yZWFkYWJsZSBvciBub3QgQ2xhdWRlIENvZGUncy5cbiAgICogT25jZSBgZW5vdWdoYCBzYXlzIHNvIG9mIHRoZSBtZXNzYWdlcyBzbyBmYXIsIHRoZSByZXN0IG9mIHRoZSBmaWxlIGlzIGxlZnQgdW5yZWFkLlxuICAgKi9cbiAgYXN5bmMgcmVhZChwYXRoOiB1bmtub3duLCBzaWduYWw6IEFib3J0U2lnbmFsLCBlbm91Z2g/OiAobWVzc2FnZXM6IE1lc3NhZ2VbXSkgPT4gYm9vbGVhbik6IFByb21pc2U8TWVzc2FnZVtdPiB7XG4gICAgaWYgKCF0aGlzLmZpbGVzIHx8IHR5cGVvZiBwYXRoICE9PSAnc3RyaW5nJyB8fCAhcGF0aC5lbmRzV2l0aCgnLmpzb25sJykpIHJldHVybiBbXTtcbiAgICBpZiAodGhpcy5ydW5uaW5nID49IEFUX09OQ0UpIGF3YWl0IG5ldyBQcm9taXNlPHZvaWQ+KChnbykgPT4gdGhpcy53YWl0aW5nLnB1c2goZ28pKTtcbiAgICBlbHNlIHRoaXMucnVubmluZysrO1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gc2lnbmFsLmFib3J0ZWQgPyBbXSA6IGF3YWl0IHRoaXMubG9hZCh0aGlzLmZpbGVzLCBwYXRoLCBzaWduYWwsIGVub3VnaCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gW107XG4gICAgfSBmaW5hbGx5IHtcbiAgICAgIC8vIFRoZSBwbGFjZSBnb2VzIHRvIHRoZSBuZXh0IGluIGxpbmUsIG9yIGlzIGdpdmVuIHVwLlxuICAgICAgY29uc3QgbmV4dCA9IHRoaXMud2FpdGluZy5zaGlmdCgpO1xuICAgICAgaWYgKG5leHQpIG5leHQoKTtcbiAgICAgIGVsc2UgdGhpcy5ydW5uaW5nLS07XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBsb2FkKGZpbGVzOiBGaWxlcywgcGF0aDogc3RyaW5nLCBzaWduYWw6IEFib3J0U2lnbmFsLCBlbm91Z2g/OiAobWVzc2FnZXM6IE1lc3NhZ2VbXSkgPT4gYm9vbGVhbik6IFByb21pc2U8TWVzc2FnZVtdPiB7XG4gICAgLy8gVGhlIG5vdGUgaXMgdGV4dCBhbnlvbmUgY2FuIGVkaXQsIHNvIHRoZSByZWFsIHBsYWNlIG9mIHRoZSBmaWxlIGRlY2lkZXMsIHBhc3QgYW55IGxpbmsgb3IgXCIuLlwiLlxuICAgIGNvbnN0IHJlYWwgPSBhd2FpdCBmaWxlcy5yZWFscGF0aChwYXRoKTtcbiAgICBjb25zdCBmb2xkZXJzID0gYXdhaXQgUHJvbWlzZS5hbGwodGhpcy5mb2xkZXJzKCkubWFwKChmKSA9PiBmaWxlcy5yZWFscGF0aChmKS5jYXRjaCgoKSA9PiBudWxsKSkpO1xuICAgIGlmICghcmVhbC5lbmRzV2l0aCgnLmpzb25sJykgfHwgIWZvbGRlcnMuc29tZSgoZikgPT4gZiAmJiByZWFsLnN0YXJ0c1dpdGgoYCR7Zn0vYCkpKSByZXR1cm4gW107XG4gICAgY29uc3QgeyBtdGltZU1zLCBzaXplIH0gPSBhd2FpdCBmaWxlcy5zdGF0KHJlYWwpO1xuICAgIGNvbnN0IHZlcnNpb24gPSBgJHttdGltZU1zfSAke3NpemV9YDtcbiAgICBjb25zdCBrZXB0ID0gdGhpcy5rZXB0LmdldChyZWFsKTtcbiAgICBpZiAoa2VwdD8udmVyc2lvbiA9PT0gdmVyc2lvbikgcmV0dXJuIGtlcHQubWVzc2FnZXM7XG4gICAgY29uc3QgcmVhZGVyID0gbmV3IFRyYW5zY3JpcHRSZWFkZXIoKTtcbiAgICBjb25zdCBmaWxlID0gYXdhaXQgZmlsZXMub3BlbihyZWFsLCAncicpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBwaWVjZSA9IEJ1ZmZlci5hbGxvY1Vuc2FmZVNsb3coUElFQ0UpO1xuICAgICAgZm9yICg7Oykge1xuICAgICAgICBjb25zdCB7IGJ5dGVzUmVhZCB9ID0gYXdhaXQgZmlsZS5yZWFkKHBpZWNlLCAwLCBQSUVDRSwgbnVsbCk7XG4gICAgICAgIGlmIChzaWduYWwuYWJvcnRlZCkgcmV0dXJuIFtdO1xuICAgICAgICBpZiAoIWJ5dGVzUmVhZCkgYnJlYWs7XG4gICAgICAgIHJlYWRlci5wdXNoKHBpZWNlLnN1YmFycmF5KDAsIGJ5dGVzUmVhZCkpO1xuICAgICAgICBpZiAoZW5vdWdoPy4ocmVhZGVyLm1lc3NhZ2VzKSkgcmV0dXJuIHJlYWRlci5tZXNzYWdlczsgLy8gbm90IGtlcHQ6IGl0IGlzIG9ubHkgYSBwYXJ0XG4gICAgICB9XG4gICAgfSBmaW5hbGx5IHtcbiAgICAgIGF3YWl0IGZpbGUuY2xvc2UoKTtcbiAgICB9XG4gICAgY29uc3QgbWVzc2FnZXMgPSByZWFkZXIuZW5kKCk7XG4gICAgdGhpcy5rZXB0LnNldChyZWFsLCB7IHZlcnNpb24sIG1lc3NhZ2VzIH0pO1xuICAgIHJldHVybiBtZXNzYWdlcztcbiAgfVxufVxuIiwgIi8vIFdoaWNoIG9mIHRoZSBtZXNzYWdlcyB5b3Ugc2VudCB0aGUgbGlzdCBzaG93cywgYW5kIHdoYXQgYSByb3cgc2F5cy4gUHVyZS5cblxuZXhwb3J0IGludGVyZmFjZSBTZW50IHtcbiAgLyoqIFdoZW4sIGFzIGFuIElTTyBkYXRlLiAqL1xuICBhdDogc3RyaW5nO1xuICB0ZXh0OiBzdHJpbmc7XG59XG5cbmV4cG9ydCBjb25zdCBNT1NUID0gMjA7XG5cbi8qKiBgL3JldmlldyB0aGUgYnJhbmNoYCwgYW5kIG5vdCBhIHBhdGggc3VjaCBhcyBgL1VzZXJzL21lL25vdGVzLm1kYC4gKi9cbmNvbnN0IENPTU1BTkQgPSAvXlxcL1tcXHc6LV0rKD86XFxzfCQpLztcbi8qKiBBIHBpY3R1cmUncyBwbGFjZSBpbiBhIG1lc3NhZ2U6IGluIHRoZSBib3gsIGFuZCBpbiB3aGF0IENsYXVkZSBDb2RlIGtlZXBzLiBUaGUgcGljdHVyZSBpdHNlbGYgZG9lcyBub3QgY29tZSBiYWNrLiAqL1xuY29uc3QgUElDVFVSRSA9IC8hXFxbW15cXF1dKlxcXVxcKGZpbGU6XFwvXFwvW14pXFxzXStcXCl8XFxbSW1hZ2UgI1xcZCtcXF0vZztcblxuLyoqIFRoZSB0ZXh0IG9mIGEgbWVzc2FnZSwgd2l0aG91dCBpdHMgcGljdHVyZXM7IGVtcHR5IHdoZW4gbm90aGluZyBvZiBpdCBjYW4gYmUgc2VudCBhZ2Fpbi4gKi9cbmV4cG9ydCBmdW5jdGlvbiB0ZXh0T2YobWVzc2FnZTogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3QgdGV4dCA9IG1lc3NhZ2UucmVwbGFjZShQSUNUVVJFLCAnJykudHJpbSgpO1xuICByZXR1cm4gQ09NTUFORC50ZXN0KHRleHQpID8gJycgOiB0ZXh0O1xufVxuXG4vKiogT25lIGxpbmUgb2YgaXQuICovXG5leHBvcnQgY29uc3Qgb25lTGluZSA9ICh0ZXh0OiBzdHJpbmcpOiBzdHJpbmcgPT4gdGV4dC5yZXBsYWNlKC9cXHMrL2csICcgJykudHJpbSgpO1xuXG4vKiogV2hhdCB0aGUgcG9pbnRlciBzaG93cyBvZiBpdDogYWxsIG9mIGl0LCB1bmxlc3MgdGhhdCB3b3VsZCBjb3ZlciB0aGUgd2luZG93LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGhvdmVyVGV4dCh0ZXh0OiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBsaW5lcyA9IHRleHQuc3BsaXQoJ1xcbicpLmZpbHRlcigobGluZSkgPT4gbGluZS50cmltKCkpO1xuICBjb25zdCBzaG9ydCA9IGxpbmVzLnNsaWNlKDAsIDEwKS5qb2luKCdcXG4nKS5zbGljZSgwLCA1MDApLnRyaW1FbmQoKTtcbiAgcmV0dXJuIHNob3J0Lmxlbmd0aCA8IGxpbmVzLmpvaW4oJ1xcbicpLnRyaW1FbmQoKS5sZW5ndGggPyBgJHtzaG9ydH1cdTIwMjZgIDogc2hvcnQ7XG59XG5cbi8qKiBUaGUgbGFzdCBtZXNzYWdlcywgb2xkZXN0IGZpcnN0LCBlYWNoIHRleHQgb25jZSBhdCB0aGUgbGFzdCB0aW1lIGl0IHdhcyBzZW50LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGVhcmxpZXIobWVzc2FnZXM6IHJlYWRvbmx5IFNlbnRbXSk6IFNlbnRbXSB7XG4gIGNvbnN0IGxhc3QgPSBuZXcgTWFwPHN0cmluZywgU2VudD4oKTtcbiAgZm9yIChjb25zdCB7IGF0LCB0ZXh0IH0gb2YgbWVzc2FnZXMpIHtcbiAgICBjb25zdCBzZW50ID0geyBhdCwgdGV4dDogdGV4dE9mKHRleHQpIH07XG4gICAgLy8gQ2xhdWRlIENvZGUgY2FuIGtlZXAgYSBtZXNzYWdlIHdpdGggb3RoZXIgc3BhY2VzIHRoYW4geW91IHR5cGVkLlxuICAgIGNvbnN0IGtleSA9IG9uZUxpbmUoc2VudC50ZXh0KTtcbiAgICBpZiAoa2V5ICYmICEobGFzdC5nZXQoa2V5KT8uYXQhID4gYXQpKSBsYXN0LnNldChrZXksIHNlbnQpO1xuICB9XG4gIHJldHVybiBbLi4ubGFzdC52YWx1ZXMoKV0uc29ydCgoYSwgYikgPT4gKGEuYXQgPCBiLmF0ID8gLTEgOiBhLmF0ID4gYi5hdCA/IDEgOiAwKSkuc2xpY2UoLU1PU1QpO1xufVxuXG4vKiogXCIxMToxNVwiIHRvZGF5LCBcIlllc3RlcmRheVwiLCBlbHNlIFwiMTIgRGVjXCIsIGluIHRoZSB1c2VyJ3Mgb3duIHdheSBvZiB3cml0aW5nIHRoZW07IHRoZSB5ZWFyIG9ubHkgd2hlbiBpdCBpcyBhbm90aGVyIG9uZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiB3aGVuKGF0OiBzdHJpbmcsIG5vdyA9IG5ldyBEYXRlKCksIGxvY2FsZT86IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGRhdGUgPSBuZXcgRGF0ZShhdCk7XG4gIGlmIChOdW1iZXIuaXNOYU4oZGF0ZS5nZXRUaW1lKCkpKSByZXR1cm4gJyc7XG4gIGlmIChkYXRlLnRvRGF0ZVN0cmluZygpID09PSBub3cudG9EYXRlU3RyaW5nKCkpIHJldHVybiBkYXRlLnRvTG9jYWxlVGltZVN0cmluZyhsb2NhbGUsIHsgaG91cjogJ251bWVyaWMnLCBtaW51dGU6ICcyLWRpZ2l0JyB9KTtcbiAgaWYgKGRhdGUudG9EYXRlU3RyaW5nKCkgPT09IG5ldyBEYXRlKG5vdy5nZXRGdWxsWWVhcigpLCBub3cuZ2V0TW9udGgoKSwgbm93LmdldERhdGUoKSAtIDEpLnRvRGF0ZVN0cmluZygpKSByZXR1cm4gJ1llc3RlcmRheSc7XG4gIGNvbnN0IHllYXIgPSBkYXRlLmdldEZ1bGxZZWFyKCkgPT09IG5vdy5nZXRGdWxsWWVhcigpID8gdW5kZWZpbmVkIDogJ251bWVyaWMnO1xuICByZXR1cm4gZGF0ZS50b0xvY2FsZURhdGVTdHJpbmcobG9jYWxlLCB7IGRheTogJ251bWVyaWMnLCBtb250aDogJ3Nob3J0JywgeWVhciB9KTtcbn1cbiIsICIvLyBUaWVzIHRoZSBsaXN0IHRvIGEgbWVzc2FnZSBib3g6IHdoZW4gaXQgb3BlbnMsIHdoYXQgdGhlIGtleXMgZG8gd2hpbGUgaXQgaXMgb3BlbiwgYW5kIHdoYXQgYSBwaWNrIHB1dHMgaW4gdGhlIGJveC5cbmltcG9ydCB7IFRyYW5zYWN0aW9uLCB0eXBlIEV4dGVuc2lvbiB9IGZyb20gJ0Bjb2RlbWlycm9yL3N0YXRlJztcbmltcG9ydCB7IEVkaXRvclZpZXcsIFZpZXdQbHVnaW4sIHR5cGUgVmlld1VwZGF0ZSB9IGZyb20gJ0Bjb2RlbWlycm9yL3ZpZXcnO1xuaW1wb3J0IHsgQm94TGlzdCB9IGZyb20gJy4uLy4uL2ZpbGUtbWVudGlvbnMvc3JjL2xpc3QnO1xuaW1wb3J0IHsgaG92ZXJUZXh0LCBvbmVMaW5lLCB3aGVuLCB0eXBlIFNlbnQgfSBmcm9tICcuL21lc3NhZ2VzJztcblxuLyoqIEEgc2Vzc2lvbidzIG1lc3NhZ2UgYm94LiAqL1xuZXhwb3J0IGludGVyZmFjZSBCb3gge1xuICAvKiogV2hhdCB3YXMgc2VudCBmcm9tIGl0IGJlZm9yZSwgb2xkZXN0IGZpcnN0LiAqL1xuICBtZXNzYWdlcygpOiBQcm9taXNlPFNlbnRbXT47XG4gIC8qKiBJdCBoYXMganVzdCBzZW50IHRoaXMuICovXG4gIHNlbnQodGV4dDogc3RyaW5nKTogdm9pZDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTb3VyY2Uge1xuICAvKiogRmFsc2Ugb25jZSB0aGUgcGx1Z2luIGlzIG9mZjogYSBib3ggZHJhd24gYmVmb3JlIGtlZXBzIHRoZSBleHRlbnNpb24uICovXG4gIG9uKCk6IGJvb2xlYW47XG4gIC8qKiBUaGUgYm94IHRoaXMgZWRpdG9yIGlzLCBvciBudWxsIHdoZW4gaXQgaXMgbm8gc2Vzc2lvbidzLiAqL1xuICBib3goZWw6IEhUTUxFbGVtZW50KTogQm94IHwgbnVsbDtcbiAgLyoqIFNob3dzIG1vcmUgb2YgYSBtZXNzYWdlIHdoZW4gdGhlIHBvaW50ZXIgaXMgb24gaXRzIHJvdy4gKi9cbiAgdG9vbHRpcD8oZWw6IEhUTUxFbGVtZW50LCB0ZXh0OiBzdHJpbmcpOiB2b2lkO1xufVxuXG4vKiogQSByb3cgaXMgb25lIGxpbmU6IG5vIG5lZWQgdG8gZHJhdyBtb3JlIG9mIGEgbG9uZyBtZXNzYWdlIHRoYW4gZml0cy4gKi9cbmNvbnN0IERSQVdOID0gMzAwO1xuXG5jbGFzcyBSZWNhbGwge1xuICBwcml2YXRlIGxpc3Q6IEJveExpc3Q8U2VudD4gfCBudWxsID0gbnVsbDtcbiAgLyoqIFRoZSBtZXNzYWdlcyBhcmUgYmVpbmcgcmVhZDogdGhlIGtleXMgcHJlc3NlZCBtZWFud2hpbGUgY291bnQgb25jZSB0aGUgbGlzdCBpcyB0aGVyZS4gKi9cbiAgcHJpdmF0ZSB3YWl0aW5nOiB7IG1vdmVzOiBudW1iZXI7IHBpY2s6IGJvb2xlYW4gfSB8IG51bGwgPSBudWxsO1xuICAvKiogVGhlIHRleHQgaXMgdGhlIHVzZXIncyBvd24sIG5vdCBwdXQgdGhlcmUgYnkgSGVsZW5pdGUuICovXG4gIHByaXZhdGUgdHlwZWQgPSBmYWxzZTtcbiAgLyoqIFRoZSBib3gsIGZvdW5kIHdoaWxlIGl0cyB2aWV3IHdhcyB0aGVyZTogb25lIHRoYXQgc3RhcnRzIGEgc2Vzc2lvbiBnb2VzIHdpdGggaXRzIHRleHQgc3RpbGwgaW4gaXQuICovXG4gIHByaXZhdGUgYm94OiBCb3ggfCBudWxsID0gbnVsbDtcbiAgLyoqIEVudGVyIHBpY2tlZCBhIHJvdyBhbmQgaXMgc3RpbGwgaGVsZCBkb3duLiAqL1xuICBwcml2YXRlIGhlbGQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBnb25lID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IocHJpdmF0ZSByZWFkb25seSBjbTogRWRpdG9yVmlldywgcHJpdmF0ZSByZWFkb25seSBzb3VyY2U6IFNvdXJjZSkge1xuICAgIC8vIE9uIHRoZSB3YXkgZG93biB0byB0aGUgdGV4dDogdGhlIGJveCBzZW5kcyBvbiBFbnRlciwgYW5kIEVzYyBzdG9wcyB0aGUgdHVybiwgZnJvbSBsaXN0ZW5lcnMgb24gdGhlIHRleHQgYW5kIGFib3ZlLlxuICAgIGNtLmRvbS5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5rZXksIHRydWUpO1xuICAgIGNtLmNvbnRlbnRET00uYWRkRXZlbnRMaXN0ZW5lcignYmx1cicsIHRoaXMuY2xvc2UpO1xuICB9XG5cbiAgdXBkYXRlKHU6IFZpZXdVcGRhdGUpOiB2b2lkIHtcbiAgICBpZiAodS5kb2NDaGFuZ2VkKSB0aGlzLmNoYW5nZWQodSk7XG4gICAgZWxzZSBpZiAodS5nZW9tZXRyeUNoYW5nZWQgJiYgdGhpcy5saXN0Py5vcGVuKSBxdWV1ZU1pY3JvdGFzaygoKSA9PiAhdGhpcy5nb25lICYmIHRoaXMubGlzdD8ucGxhY2UoKSk7XG4gIH1cblxuICBkZXN0cm95KCk6IHZvaWQge1xuICAgIHRoaXMuZ29uZSA9IHRydWU7XG4gICAgLy8gVGhlIE5ldyBzZXNzaW9uIGJveCB0dXJucyBpbnRvIHRoZSBzZXNzaW9uIHdoaWxlIGl0IGlzIGJ1c3kgc2VuZGluZy5cbiAgICBpZiAodGhpcy50eXBlZCAmJiB0aGlzLmNvbXBvc2VyKCk/LmNsYXNzTGlzdC5jb250YWlucygnaXMtYnVzeScpKSB0aGlzLmJveD8uc2VudCh0aGlzLmNtLnN0YXRlLmRvYy50b1N0cmluZygpKTtcbiAgICB0aGlzLmNtLmRvbS5yZW1vdmVFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5rZXksIHRydWUpO1xuICAgIHRoaXMuY20uY29udGVudERPTS5yZW1vdmVFdmVudExpc3RlbmVyKCdibHVyJywgdGhpcy5jbG9zZSk7XG4gICAgdGhpcy53YWl0aW5nID0gbnVsbDtcbiAgICB0aGlzLmxpc3Q/LmRlc3Ryb3koKTtcbiAgfVxuXG4gIHByaXZhdGUgY29tcG9zZXIoKTogSFRNTEVsZW1lbnQgfCBudWxsIHtcbiAgICByZXR1cm4gdGhpcy5zb3VyY2Uub24oKSA/IHRoaXMuY20uZG9tLmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCcuaGVsLWNvbXBvc2VyJykgOiBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSBjaGFuZ2VkKHU6IFZpZXdVcGRhdGUpOiB2b2lkIHtcbiAgICB0aGlzLmNsb3NlKCk7XG4gICAgY29uc3QgYnlVc2VyID0gdS50cmFuc2FjdGlvbnMuc29tZSgodCkgPT4gdC5kb2NDaGFuZ2VkICYmIHQuYW5ub3RhdGlvbihUcmFuc2FjdGlvbi51c2VyRXZlbnQpICE9PSB1bmRlZmluZWQpO1xuICAgIC8vIFRoZSBib3ggZW1wdGllcyBpdHNlbGYgb25jZSBhIG1lc3NhZ2UgaXMgc2VudDsgd2hhdCB0aGUgdXNlciBkZWxldGVzIGNhcnJpZXMgdGhlaXIgZXZlbnQuXG4gICAgY29uc3Qgc2VudCA9IHRoaXMudHlwZWQgJiYgIWJ5VXNlciAmJiAhdS5zdGF0ZS5kb2MubGVuZ3RoO1xuICAgIGNvbnN0IGZpcnN0ID0gYnlVc2VyICYmICF0aGlzLnR5cGVkO1xuICAgIHRoaXMudHlwZWQgPSBieVVzZXIgJiYgdS5zdGF0ZS5kb2MubGVuZ3RoID4gMDtcbiAgICBpZiAoKCFzZW50ICYmICFmaXJzdCkgfHwgIXRoaXMuY29tcG9zZXIoKSkgcmV0dXJuO1xuICAgIHRoaXMuYm94ID0gdGhpcy5zb3VyY2UuYm94KHRoaXMuY20uZG9tKTtcbiAgICBpZiAoc2VudCkgdGhpcy5ib3g/LnNlbnQodS5zdGFydFN0YXRlLmRvYy50b1N0cmluZygpKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVhZG9ubHkgY2xvc2UgPSAoKTogdm9pZCA9PiB7XG4gICAgdGhpcy53YWl0aW5nID0gbnVsbDtcbiAgICB0aGlzLmxpc3Q/LmNsb3NlKCk7XG4gIH07XG5cbiAgLyoqIE9wZW5zIHRoZSBsaXN0IG9uY2UgdGhlIG1lc3NhZ2VzIGFyZSByZWFkLiBGYWxzZSB3aGVuIGBcdTIxOTFgIGlzIG5vdCBmb3IgaXQuICovXG4gIHByaXZhdGUgb3BlbigpOiBib29sZWFuIHtcbiAgICBjb25zdCB7IHN0YXRlIH0gPSB0aGlzLmNtO1xuICAgIGlmIChzdGF0ZS5kb2MubGVuZ3RoIHx8ICFzdGF0ZS5mYWNldChFZGl0b3JWaWV3LmVkaXRhYmxlKSkgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IGNvbXBvc2VyID0gdGhpcy5jb21wb3NlcigpO1xuICAgIGNvbnN0IGJveCA9IGNvbXBvc2VyICYmIHRoaXMuc291cmNlLmJveCh0aGlzLmNtLmRvbSk7XG4gICAgaWYgKCFib3gpIHJldHVybiBmYWxzZTtcbiAgICBjb25zdCB3YWl0aW5nID0gKHRoaXMud2FpdGluZyA9IHsgbW92ZXM6IDAsIHBpY2s6IGZhbHNlIH0pO1xuICAgIHZvaWQgYm94Lm1lc3NhZ2VzKCkuY2F0Y2goKCkgPT4gW10pLnRoZW4oKHJvd3MpID0+IHtcbiAgICAgIC8vIFR5cGluZywgRXNjIG9yIGEgY2xpY2sgZWxzZXdoZXJlIGNhbGxlZCBpdCBvZmYuXG4gICAgICBpZiAodGhpcy5nb25lIHx8IHRoaXMud2FpdGluZyAhPT0gd2FpdGluZykgcmV0dXJuO1xuICAgICAgdGhpcy53YWl0aW5nID0gbnVsbDtcbiAgICAgIGlmICghcm93cy5sZW5ndGggfHwgIXRoaXMuc291cmNlLm9uKCkpIHJldHVybjtcbiAgICAgIHRoaXMubGlzdCA/Pz0gbmV3IEJveExpc3Q8U2VudD4oY29tcG9zZXIsIHRoaXMuY20uY29udGVudERPTSwge1xuICAgICAgICBjbHM6ICdlYXJsaWVyLW1lc3NhZ2VzLWxpc3QnLCBsYWJlbDogJ0VhcmxpZXIgbWVzc2FnZXMnLCBmcm9tRW5kOiB0cnVlLCBwaWNrOiAobSkgPT4gdGhpcy5waWNrKG0pLCB0b29sdGlwOiB0aGlzLnNvdXJjZS50b29sdGlwLFxuICAgICAgICByb3c6IChtKSA9PiAoeyBuYW1lOiBvbmVMaW5lKG0udGV4dC5zbGljZSgwLCBEUkFXTikpLCBkZXNjOiB3aGVuKG0uYXQpLCB0aXRsZTogaG92ZXJUZXh0KG0udGV4dCkgfSksXG4gICAgICB9KTtcbiAgICAgIHRoaXMubGlzdC5zaG93KHJvd3MpO1xuICAgICAgaWYgKHdhaXRpbmcubW92ZXMpIHRoaXMubGlzdC5tb3ZlKHdhaXRpbmcubW92ZXMpO1xuICAgICAgaWYgKHdhaXRpbmcucGljaykgdGhpcy5waWNrKHRoaXMubGlzdC5jdXJyZW50ISk7XG4gICAgfSk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICBwcml2YXRlIG1vdmUoYnk6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLndhaXRpbmcpIHRoaXMud2FpdGluZy5tb3ZlcyA9IE1hdGgubWluKDAsIHRoaXMud2FpdGluZy5tb3ZlcyArIGJ5KTtcbiAgICBlbHNlIHRoaXMubGlzdD8ubW92ZShieSk7XG4gIH1cblxuICAvKiogUHV0cyB0aGUgbWVzc2FnZSBpbiB0aGUgYm94LiBJdCBpcyBuZXZlciBzZW50IGZyb20gaGVyZS4gKi9cbiAgcHJpdmF0ZSBwaWNrKG06IFNlbnQpOiB2b2lkIHtcbiAgICB0aGlzLmNsb3NlKCk7XG4gICAgY29uc3QgeyBzdGF0ZSB9ID0gdGhpcy5jbTtcbiAgICBjb25zdCBpbnNlcnQgPSBzdGF0ZS50b1RleHQobS50ZXh0KTtcbiAgICB0aGlzLmNtLmRpc3BhdGNoKHsgY2hhbmdlczogeyBmcm9tOiAwLCB0bzogc3RhdGUuZG9jLmxlbmd0aCwgaW5zZXJ0IH0sIHNlbGVjdGlvbjogeyBhbmNob3I6IGluc2VydC5sZW5ndGggfSwgc2Nyb2xsSW50b1ZpZXc6IHRydWUsIHVzZXJFdmVudDogJ2lucHV0LmNvbXBsZXRlJyB9KTtcbiAgfVxuXG4gIHByaXZhdGUgcmVhZG9ubHkga2V5ID0gKGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkID0+IHtcbiAgICAvLyBBbiBpbnB1dCBtZXRob2QncyBvd24ga2V5cy4gMjI5IGlzIHdoYXQgaXQgcmVwb3J0cyB3aGVyZSBpc0NvbXBvc2luZyBpcyBsYXRlLlxuICAgIGlmIChlLmlzQ29tcG9zaW5nIHx8IHRoaXMuY20uY29tcG9zaW5nIHx8IGUua2V5Q29kZSA9PT0gMjI5KSByZXR1cm47XG4gICAgaWYgKCFlLnJlcGVhdCkgdGhpcy5oZWxkID0gZmFsc2U7XG4gICAgaWYgKHRoaXMud2FpdGluZyB8fCB0aGlzLmxpc3Q/Lm9wZW4pIHtcbiAgICAgIGlmIChlLmtleSA9PT0gJ0Fycm93VXAnKSB0aGlzLm1vdmUoLTEpO1xuICAgICAgZWxzZSBpZiAoZS5rZXkgPT09ICdBcnJvd0Rvd24nKSB0aGlzLm1vdmUoMSk7XG4gICAgICBlbHNlIGlmIChlLmtleSA9PT0gJ0VzY2FwZScpIHRoaXMuY2xvc2UoKTtcbiAgICAgIGVsc2UgaWYgKGUua2V5ID09PSAnRW50ZXInIHx8IGUua2V5ID09PSAnVGFiJykge1xuICAgICAgICAvLyBXaXRoIGFueSBvdGhlciBrZXkgaGVsZCB0b286IHNvbWUgb2YgdGhvc2Ugc2VuZC5cbiAgICAgICAgdGhpcy5oZWxkID0gZS5rZXkgPT09ICdFbnRlcic7XG4gICAgICAgIGlmICh0aGlzLndhaXRpbmcpIHRoaXMud2FpdGluZy5waWNrID0gdHJ1ZTtcbiAgICAgICAgZWxzZSBpZiAodGhpcy5saXN0Py5jdXJyZW50KSB0aGlzLnBpY2sodGhpcy5saXN0LmN1cnJlbnQpO1xuICAgICAgfSBlbHNlIHJldHVybjtcbiAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnRW50ZXInICYmIHRoaXMuaGVsZCkge1xuICAgICAgLy8gRW50ZXIgaGVsZCBhIGxpdHRsZSBsb25nIHJlcGVhdHMsIGFuZCB3b3VsZCBzZW5kIHdoYXQgaXQgaGFzIGp1c3QgcGlja2VkLlxuICAgIH0gZWxzZSBpZiAoZS5rZXkgIT09ICdBcnJvd1VwJyB8fCBlLnNoaWZ0S2V5IHx8IGUubWV0YUtleSB8fCBlLmN0cmxLZXkgfHwgZS5hbHRLZXkgfHwgIXRoaXMub3BlbigpKSByZXR1cm47XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGUuc3RvcEltbWVkaWF0ZVByb3BhZ2F0aW9uKCk7XG4gIH07XG59XG5cbmV4cG9ydCBjb25zdCByZWNhbGwgPSAoc291cmNlOiBTb3VyY2UpOiBFeHRlbnNpb24gPT4gVmlld1BsdWdpbi5kZWZpbmUoKGNtKSA9PiBuZXcgUmVjYWxsKGNtLCBzb3VyY2UpKTtcbiIsICIvLyBBIGxpc3QgYXQgYSBtZXNzYWdlIGJveDogdGhlIGJveCdzIG93biBcIi9cIiBsaXN0IChgc2xhc2hNZW51YCBpbiBwYWNrYWdlcy91aS9zcmMvY29tcG9zZXIudHMpLCB3aXRoIG90aGVyIHRoaW5ncyBpbiBpdC5cbi8vIFRoZSBFYXJsaWVyIG1lc3NhZ2VzIHBsdWdpbiBkcmF3cyBpdHMgbGlzdCB3aXRoIGl0IHRvby5cblxuLyoqIEFzIHRoZSBcIi9cIiBsaXN0OiBpdHMgZ3JlYXRlc3QgaGVpZ2h0LCB0aGUgbGVhc3QgaXQgdGFrZXMsIGFuZCB0aGUgZ2FwIHRvIHRoZSBib3ggYW5kIHRvIHRoZSB3aW5kb3cncyBlZGdlLiAqL1xuY29uc3QgSEVJR0hUID0gMjQwO1xuY29uc3QgTEVBU1QgPSA4MDtcbmNvbnN0IEdBUCA9IDQ7XG5jb25zdCBFREdFID0gMTI7XG5cbmxldCBjb3VudCA9IDA7XG5cbmV4cG9ydCBpbnRlcmZhY2UgTGlzdE9wdGlvbnM8VD4ge1xuICAvKiogVGhlIGNsYXNzIG9mIHRoZSBsaXN0LCBhbmQgdGhlIHN0YXJ0IG9mIGl0cyBpZHMuICovXG4gIGNsczogc3RyaW5nO1xuICAvKiogV2hhdCBpdCBpcyBhIGxpc3Qgb2YsIGZvciBhIHNjcmVlbiByZWFkZXIuICovXG4gIGxhYmVsOiBzdHJpbmc7XG4gIHJvdyhlbnRyeTogVCk6IHsgbmFtZTogc3RyaW5nOyBkZXNjOiBzdHJpbmc7IHRpdGxlOiBzdHJpbmcgfTtcbiAgcGljayhlbnRyeTogVCk6IHZvaWQ7XG4gIC8qKiBTaG93cyBhIHJvdydzIGB0aXRsZWAgb24gaG92ZXIsIGluIHBsYWNlIG9mIHRoZSBzeXN0ZW0ncyBvd24gdG9vbHRpcC4gKi9cbiAgdG9vbHRpcD8oZWw6IEhUTUxFbGVtZW50LCB0ZXh0OiBzdHJpbmcpOiB2b2lkO1xuICAvKiogVGhlIGxhc3Qgcm93IGlzIHRoZSBmaXJzdCBvbmUgdG8gcGljazogaXQgaXMgbWFya2VkLCB0aGUgYXJyb3dzIHN0b3AgYXQgYm90aCBlbmRzLCBhbmQgdGhlIGxpc3QgZ29lcyBvdmVyIHRoZSB3aG9sZSBib3gsIGJ1dHRvbnMgaW5jbHVkZWQsIHdoZXJlIGl0IGZpdHMuICovXG4gIGZyb21FbmQ/OiBib29sZWFuO1xufVxuXG5leHBvcnQgY2xhc3MgQm94TGlzdDxUPiB7XG4gIHByaXZhdGUgcmVhZG9ubHkgZWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHNob3duOiBUW10gPSBbXTtcbiAgcHJpdmF0ZSBhY3RpdmUgPSAwO1xuICAvKiogV2hhdCB0aGUgXCIvXCIgbGlzdCBoYWQgcHV0IG9uIHRoZSBpbnB1dC4gKi9cbiAgcHJpdmF0ZSBjb250cm9sczogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG5cbiAgLyoqIGBpbnB1dGAga2VlcHMgdGhlIGZvY3VzOiBpdCBzYXlzIGZvciBhIHNjcmVlbiByZWFkZXIgd2hpY2ggcm93IGlzIG1hcmtlZC4gKi9cbiAgY29uc3RydWN0b3IoY29tcG9zZXI6IEhUTUxFbGVtZW50LCBwcml2YXRlIHJlYWRvbmx5IGlucHV0OiBIVE1MRWxlbWVudCwgcHJpdmF0ZSByZWFkb25seSBvOiBMaXN0T3B0aW9uczxUPikge1xuICAgIHRoaXMuZWwgPSBjb21wb3Nlci5vd25lckRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHRoaXMuZWwuY2xhc3NOYW1lID0gYGhlbC1jb21wb3Nlci1tZW51ICR7by5jbHN9YDtcbiAgICB0aGlzLmVsLmlkID0gYCR7by5jbHN9LSR7Kytjb3VudH1gO1xuICAgIHRoaXMuZWwuc2V0QXR0cmlidXRlKCdyb2xlJywgJ2xpc3Rib3gnKTtcbiAgICB0aGlzLmVsLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsIG8ubGFiZWwpO1xuICAgIHRoaXMuZWwuaGlkZGVuID0gdHJ1ZTtcbiAgICBjb21wb3Nlci5hcHBlbmQodGhpcy5lbCk7XG4gIH1cblxuICBnZXQgb3BlbigpOiBib29sZWFuIHtcbiAgICByZXR1cm4gIXRoaXMuZWwuaGlkZGVuO1xuICB9XG5cbiAgZ2V0IGN1cnJlbnQoKTogVCB8IHVuZGVmaW5lZCB7XG4gICAgcmV0dXJuIHRoaXMuc2hvd25bdGhpcy5hY3RpdmVdO1xuICB9XG5cbiAgc2hvdyhyb3dzOiBUW10pOiB2b2lkIHtcbiAgICBpZiAoIXJvd3MubGVuZ3RoKSByZXR1cm4gdGhpcy5jbG9zZSgpO1xuICAgIGlmICghdGhpcy5vcGVuKSB7XG4gICAgICB0aGlzLmNvbnRyb2xzID0gdGhpcy5pbnB1dC5nZXRBdHRyaWJ1dGUoJ2FyaWEtY29udHJvbHMnKTtcbiAgICAgIHRoaXMuaW5wdXQuc2V0QXR0cmlidXRlKCdhcmlhLWNvbnRyb2xzJywgdGhpcy5lbC5pZCk7XG4gICAgfVxuICAgIHRoaXMuc2hvd24gPSByb3dzO1xuICAgIHRoaXMuZWwucmVwbGFjZUNoaWxkcmVuKC4uLnJvd3MubWFwKChlLCBpKSA9PiB0aGlzLnJvdyhlLCBpKSkpO1xuICAgIHRoaXMuZWwuaGlkZGVuID0gZmFsc2U7XG4gICAgdGhpcy5lbC5zY3JvbGxUb3AgPSAwO1xuICAgIHRoaXMuaW5wdXQuc2V0QXR0cmlidXRlKCdhcmlhLWV4cGFuZGVkJywgJ3RydWUnKTtcbiAgICB0aGlzLnBsYWNlKCk7XG4gICAgdGhpcy5tYXJrKHRoaXMuby5mcm9tRW5kID8gcm93cy5sZW5ndGggLSAxIDogMCk7XG4gIH1cblxuICBjbG9zZSgpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMub3BlbikgcmV0dXJuO1xuICAgIHRoaXMuZWwuaGlkZGVuID0gdHJ1ZTtcbiAgICB0aGlzLmVsLnJlcGxhY2VDaGlsZHJlbigpO1xuICAgIHRoaXMuc2hvd24gPSBbXTtcbiAgICBpZiAodGhpcy5jb250cm9scykgdGhpcy5pbnB1dC5zZXRBdHRyaWJ1dGUoJ2FyaWEtY29udHJvbHMnLCB0aGlzLmNvbnRyb2xzKTtcbiAgICBlbHNlIHRoaXMuaW5wdXQucmVtb3ZlQXR0cmlidXRlKCdhcmlhLWNvbnRyb2xzJyk7XG4gICAgdGhpcy5pbnB1dC5zZXRBdHRyaWJ1dGUoJ2FyaWEtZXhwYW5kZWQnLCAnZmFsc2UnKTtcbiAgICB0aGlzLmlucHV0LnJlbW92ZUF0dHJpYnV0ZSgnYXJpYS1hY3RpdmVkZXNjZW5kYW50Jyk7XG4gIH1cblxuICBtb3ZlKGJ5OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBsYXN0ID0gdGhpcy5zaG93bi5sZW5ndGggLSAxO1xuICAgIGNvbnN0IHRvID0gdGhpcy5hY3RpdmUgKyBieTtcbiAgICB0aGlzLm1hcmsodGhpcy5vLmZyb21FbmQgPyBNYXRoLm1pbihsYXN0LCBNYXRoLm1heCgwLCB0bykpIDogKHRvICsgbGFzdCArIDEpICUgKGxhc3QgKyAxKSk7XG4gIH1cblxuICAvKiogT3ZlciB0aGUgYm94IHdoZW4gdGhlcmUgaXMgbW9yZSByb29tIHRoZXJlIChvciBlbm91Z2gsIHdpdGggYGZyb21FbmRgKSwgZWxzZSB1bmRlciBpdC4gRml4ZWQgdG8gdGhlIHdpbmRvdywgc28gYSBzaG9ydCBwYW5lIGRvZXMgbm90IGN1dCBpdC4gKi9cbiAgcGxhY2UoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLm9wZW4pIHJldHVybjtcbiAgICBjb25zdCBjYXJkID0gdGhpcy5vLmZyb21FbmQgPyB0aGlzLmVsLmNsb3Nlc3QoJy5oZWwtY29tcG9zZXIuaXMtY2FyZCcpIDogbnVsbDtcbiAgICBjb25zdCB0ZXh0ID0gKGNhcmQgPz8gdGhpcy5pbnB1dCkuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgLy8gQSBsb25nIG1lc3NhZ2UgaXMgdGFsbGVyIHRoYW4gdGhlIGJveCBpdCBzY3JvbGxzIGluLlxuICAgIGNvbnN0IGJveCA9IChjYXJkID8/IHRoaXMuaW5wdXQuY2xvc2VzdCgnLmhlbC1jb21wb3Nlci1ob3N0JykpPy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKSA/PyB0ZXh0O1xuICAgIGNvbnN0IHRvcCA9IE1hdGgubWF4KHRleHQudG9wLCBib3gudG9wKTtcbiAgICBjb25zdCBib3R0b20gPSBNYXRoLm1pbih0ZXh0LmJvdHRvbSwgYm94LmJvdHRvbSk7XG4gICAgY29uc3QgaGVpZ2h0ID0gdGhpcy5pbnB1dC5vd25lckRvY3VtZW50LmRlZmF1bHRWaWV3Py5pbm5lckhlaWdodCA/PyAwO1xuICAgIGNvbnN0IG92ZXIgPSB0b3AgPj0gaGVpZ2h0IC0gYm90dG9tIHx8ICghIXRoaXMuby5mcm9tRW5kICYmIHRvcCAtIEVER0UgPj0gTWF0aC5taW4oSEVJR0hULCB0aGlzLmVsLnNjcm9sbEhlaWdodCkpO1xuICAgIGNvbnN0IHJvb20gPSBNYXRoLm1heChMRUFTVCwgKG92ZXIgPyB0b3AgOiBoZWlnaHQgLSBib3R0b20pIC0gRURHRSk7XG4gICAgT2JqZWN0LmFzc2lnbih0aGlzLmVsLnN0eWxlLCB7XG4gICAgICBsZWZ0OiBgJHt0ZXh0LmxlZnR9cHhgLFxuICAgICAgd2lkdGg6IGAke3RleHQud2lkdGh9cHhgLFxuICAgICAgbWF4SGVpZ2h0OiBgJHtNYXRoLm1pbihIRUlHSFQsIHJvb20pfXB4YCxcbiAgICAgIHRvcDogb3ZlciA/ICcnIDogYCR7Ym90dG9tICsgR0FQfXB4YCxcbiAgICAgIGJvdHRvbTogb3ZlciA/IGAke2hlaWdodCAtIHRvcCArIEdBUH1weGAgOiAnJyxcbiAgICB9KTtcbiAgfVxuXG4gIGRlc3Ryb3koKTogdm9pZCB7XG4gICAgdGhpcy5jbG9zZSgpO1xuICAgIHRoaXMuZWwucmVtb3ZlKCk7XG4gIH1cblxuICBwcml2YXRlIHJvdyhlOiBULCBpOiBudW1iZXIpOiBIVE1MRWxlbWVudCB7XG4gICAgY29uc3QgZG9jID0gdGhpcy5lbC5vd25lckRvY3VtZW50O1xuICAgIGNvbnN0IHsgbmFtZTogdGV4dCwgZGVzYywgdGl0bGUgfSA9IHRoaXMuby5yb3coZSk7XG4gICAgY29uc3Qgcm93ID0gZG9jLmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHJvdy5jbGFzc05hbWUgPSAnaGVsLWNvbXBvc2VyLW1lbnUtaXRlbSc7XG4gICAgcm93LmlkID0gYCR7dGhpcy5lbC5pZH0tJHtpfWA7XG4gICAgcm93LnNldEF0dHJpYnV0ZSgncm9sZScsICdvcHRpb24nKTtcbiAgICBpZiAodGhpcy5vLnRvb2x0aXApIHRoaXMuby50b29sdGlwKHJvdywgdGl0bGUpO1xuICAgIGVsc2Ugcm93LnRpdGxlID0gdGl0bGU7XG4gICAgY29uc3QgbmFtZSA9IGRvYy5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgbmFtZS5jbGFzc05hbWUgPSAnaGVsLWNvbXBvc2VyLW1lbnUtbmFtZSc7XG4gICAgbmFtZS50ZXh0Q29udGVudCA9IHRleHQ7XG4gICAgcm93LmFwcGVuZChuYW1lKTtcbiAgICBpZiAoZGVzYykge1xuICAgICAgY29uc3QgbW9yZSA9IGRvYy5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgICBtb3JlLmNsYXNzTmFtZSA9ICdoZWwtY29tcG9zZXItbWVudS1kZXNjJztcbiAgICAgIG1vcmUudGV4dENvbnRlbnQgPSBkZXNjO1xuICAgICAgcm93LmFwcGVuZChtb3JlKTtcbiAgICB9XG4gICAgLy8gbW91c2Vkb3duLCBub3QgY2xpY2s6IHRoZSBmb2N1cywgYW5kIHRoZSBjdXJzb3IsIHN0YXkgaW4gdGhlIGJveC5cbiAgICByb3cuYWRkRXZlbnRMaXN0ZW5lcignbW91c2Vkb3duJywgKGV2KSA9PiB7XG4gICAgICBldi5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgdGhpcy5vLnBpY2soZSk7XG4gICAgfSk7XG4gICAgcmV0dXJuIHJvdztcbiAgfVxuXG4gIHByaXZhdGUgbWFyayhpOiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmFjdGl2ZSA9IGk7XG4gICAgKFsuLi50aGlzLmVsLmNoaWxkcmVuXSBhcyBIVE1MRWxlbWVudFtdKS5mb3JFYWNoKChyb3csIGspID0+IHtcbiAgICAgIHJvdy5jbGFzc0xpc3QudG9nZ2xlKCdpcy1zZWxlY3RlZCcsIGsgPT09IGkpO1xuICAgICAgcm93LnNldEF0dHJpYnV0ZSgnYXJpYS1zZWxlY3RlZCcsIFN0cmluZyhrID09PSBpKSk7XG4gICAgICBpZiAoayAhPT0gaSkgcmV0dXJuO1xuICAgICAgdGhpcy5pbnB1dC5zZXRBdHRyaWJ1dGUoJ2FyaWEtYWN0aXZlZGVzY2VuZGFudCcsIHJvdy5pZCk7XG4gICAgICAvLyBCeSBoYW5kOiBzY3JvbGxJbnRvVmlldyBjb3VsZCBhbHNvIHNjcm9sbCB0aGUgcGFuZSB0aGUgYm94IGlzIGluLlxuICAgICAgLy8gVGhlIGZpcnN0IGFuZCB0aGUgbGFzdCBnbyBhbGwgdGhlIHdheSwgZm9yIHRoZSBzcGFjZSBhcm91bmQgdGhlIHJvd3MuXG4gICAgICBpZiAoIWspIHRoaXMuZWwuc2Nyb2xsVG9wID0gMDtcbiAgICAgIGVsc2UgaWYgKGsgPT09IHRoaXMuc2hvd24ubGVuZ3RoIC0gMSkgdGhpcy5lbC5zY3JvbGxUb3AgPSB0aGlzLmVsLnNjcm9sbEhlaWdodDtcbiAgICAgIGVsc2UgaWYgKHJvdy5vZmZzZXRUb3AgPCB0aGlzLmVsLnNjcm9sbFRvcCkgdGhpcy5lbC5zY3JvbGxUb3AgPSByb3cub2Zmc2V0VG9wO1xuICAgICAgZWxzZSBpZiAocm93Lm9mZnNldFRvcCArIHJvdy5vZmZzZXRIZWlnaHQgPiB0aGlzLmVsLnNjcm9sbFRvcCArIHRoaXMuZWwuY2xpZW50SGVpZ2h0KSB0aGlzLmVsLnNjcm9sbFRvcCA9IHJvdy5vZmZzZXRUb3AgKyByb3cub2Zmc2V0SGVpZ2h0IC0gdGhpcy5lbC5jbGllbnRIZWlnaHQ7XG4gICAgfSk7XG4gIH1cbn1cbiIsICIvLyBXaGVyZSB0aGUgbWVzc2FnZXMgY29tZSBmcm9tOiB0aGUgc2Vzc2lvbiBiZWhpbmQgYSBib3gsIG9yIHRoZSBzZXNzaW9ucyB5b3Ugc3RhcnRlZCBpbiB0aGUgcHJvamVjdC5cbmltcG9ydCB0eXBlIHsgTWVzc2FnZSB9IGZyb20gJy4uLy4uL3NlYXJjaC9zcmMvdHJhbnNjcmlwdCc7XG5pbXBvcnQgeyBlYXJsaWVyLCBNT1NULCB0ZXh0T2YsIHR5cGUgU2VudCB9IGZyb20gJy4vbWVzc2FnZXMnO1xuXG4vKiogQSBzZXNzaW9uIG5vdGUncyBwcm9wZXJ0aWVzLiAqL1xuZXhwb3J0IHR5cGUgUHJvcGVydGllcyA9IFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuLyoqIFJlYWRzIGEgc2Vzc2lvbidzIGNvbnZlcnNhdGlvbiwgdXAgdG8gd2hlcmUgYGVub3VnaGAgc2F5cyBzby4gKi9cbmV4cG9ydCB0eXBlIFJlYWQgPSAodHJhbnNjcmlwdDogdW5rbm93biwgZW5vdWdoPzogKG1lc3NhZ2VzOiBNZXNzYWdlW10pID0+IGJvb2xlYW4pID0+IFByb21pc2U8TWVzc2FnZVtdPjtcblxuLyoqIE9yaWdpbnMgb2YgYSBzZXNzaW9uIHlvdSBzdGFydGVkLCBvbmx5IG5vdCBpbiB0aGlzIHdpbmRvdy4gQW55IG90aGVyIGlzIGEgdGlja2V0IG9yIGFuIGFnZW50IChIZWxlbml0ZSdzIGFnZW50LWJyaWRnZSkuICovXG5jb25zdCBZT1VSUyA9IFsnY2xvdWQnLCAncGhvbmUnXTtcbi8qKiBTZXNzaW9uIG5vdGVzIGxvb2tlZCBhdCBmb3IgdGhlIE5ldyBzZXNzaW9uIGJveDogc29tZSBoYXZlIG5vIGNvbnZlcnNhdGlvbiwgb3Igbm9uZSBvZiB5b3VyIHdvcmRzLiAqL1xuY29uc3QgTE9PS0VEX0FUID0gMTAwO1xuXG5jb25zdCBtaW5lID0gKG1lc3NhZ2VzOiByZWFkb25seSBNZXNzYWdlW10pOiBTZW50W10gPT4gbWVzc2FnZXMuZmlsdGVyKChtKSA9PiBtLndobyA9PT0gJ3lvdScgJiYgdGV4dE9mKG0udGV4dCkpO1xuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gaW5TZXNzaW9uKGlkOiBzdHJpbmcsIG5vdGVzOiByZWFkb25seSBQcm9wZXJ0aWVzW10sIHJlYWQ6IFJlYWQpOiBQcm9taXNlPFNlbnRbXT4ge1xuICBjb25zdCBub3RlID0gbm90ZXMuZmluZCgobikgPT4gbi5zZXNzaW9uX2lkID09PSBpZCk7XG4gIHJldHVybiBub3RlID8gbWluZShhd2FpdCByZWFkKG5vdGUudHJhbnNjcmlwdF9wYXRoKSkgOiBbXTtcbn1cblxuY29uc3Qgc3RhcnRlZCA9IChuOiBQcm9wZXJ0aWVzKTogYm9vbGVhbiA9PlxuICBuLmhlbGVuaXRlID09PSAnc2Vzc2lvbicgJiYgdHlwZW9mIG4udHJhbnNjcmlwdF9wYXRoID09PSAnc3RyaW5nJyAmJiAhbi5hZ2VudCAmJiAoIW4ub3JpZ2luIHx8IFlPVVJTLmluY2x1ZGVzKFN0cmluZyhuLm9yaWdpbikpKTtcblxuY29uc3QgY3JlYXRlZCA9IChuOiBQcm9wZXJ0aWVzKTogbnVtYmVyID0+IERhdGUucGFyc2UoU3RyaW5nKG4uY3JlYXRlZCkpIHx8IDA7XG5cbi8qKiBUaGUgZmlyc3QgbWVzc2FnZSBvZiBlYWNoIG9mIHRoZSBsYXN0IHNlc3Npb25zIHlvdSBzdGFydGVkLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGZpcnN0T2ZTZXNzaW9ucyhub3RlczogcmVhZG9ubHkgUHJvcGVydGllc1tdLCByZWFkOiBSZWFkKTogUHJvbWlzZTxTZW50W10+IHtcbiAgY29uc3QgbGFzdCA9IG5vdGVzLmZpbHRlcihzdGFydGVkKS5zb3J0KChhLCBiKSA9PiBjcmVhdGVkKGIpIC0gY3JlYXRlZChhKSkuc2xpY2UoMCwgTE9PS0VEX0FUKTtcbiAgY29uc3QgZm91bmQ6IFNlbnRbXSA9IFtdO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IGxhc3QubGVuZ3RoICYmIGVhcmxpZXIoZm91bmQpLmxlbmd0aCA8IE1PU1Q7IGkgKz0gTU9TVCkge1xuICAgIGNvbnN0IGZpcnN0ID0gYXdhaXQgUHJvbWlzZS5hbGwobGFzdC5zbGljZShpLCBpICsgTU9TVCkubWFwKGFzeW5jIChuKSA9PiBtaW5lKGF3YWl0IHJlYWQobi50cmFuc2NyaXB0X3BhdGgsIChtKSA9PiBtaW5lKG0pLmxlbmd0aCA+IDApKVswXSkpO1xuICAgIGZvdW5kLnB1c2goLi4uZmlyc3QuZmlsdGVyKChtKSA9PiAhIW0pKTtcbiAgfVxuICByZXR1cm4gZm91bmQ7XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFDQSxzQkFBbUM7OztBQ2tCNUIsU0FBUyxPQUFPLEtBQVUsS0FBb0M7QUFDbkUsTUFBSTtBQUNKLE1BQUksVUFBVSxpQkFBaUIsQ0FBQyxTQUFTO0FBQ3ZDLFFBQUksS0FBSyxNQUFNLFlBQVksU0FBUyxHQUFHLEVBQUcsUUFBTyxLQUFLO0FBQUEsRUFDeEQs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O0FBQ1Q7OztBUDFCQSxJQUFNLGNBQWM7QUFFcEIsSUFBcUIsd0JBQXJCLGNBQW1ELHVCQUFPO0FBQUE7QUFBQSxFQUVoRCxPQUFPLG9CQUFJLElBQW9CO0FBQUEsRUFFdkMsU0FBZTtBQUNiLFVBQU0sZ0JBQWdCLElBQUksY0FBYyxVQUFVLEdBQUcsTUFBTSxlQUFlLFlBQVksS0FBSyxHQUFHLENBQUMsQ0FBQztBQUNoRyxVQUFNLE9BQU8sSUFBSSxnQkFBZ0I7QUFDakMsU0FBSyxTQUFTLE1BQU0sS0FBSyxNQUFNLENBQUM7QUFDaEMsVUFBTSxPQUFhLENBQUMsTUFBTSxXQUFXLGNBQWMsS0FBSyxNQUFNLEtBQUssUUFBUSxNQUFNO0FBRWpGLFNBQUssd0JBQXdCLE9BQU8sRUFBRSxJQUFJLE1BQU0sQ0FBQyxLQUFLLE9BQU8sU0FBUyxLQUFLLENBQUMsT0FBTyxLQUFLLElBQUksSUFBSSxJQUFJLEdBQUcsU0FBUyxDQUFDLElBQUksYUFBUyw0QkFBVyxJQUFJLE1BQU0sRUFBRSxXQUFXLE1BQU0sQ0FBQyxFQUFFLENBQUMsQ0FBQztBQUFBLEVBQzdLO0FBQUEsRUFFUSxJQUFJLElBQWlCLE1BQXdCO0FBQ25ELFVBQU0sT0FBTyxPQUFPLEtBQUssS0FBSyxFQUFFO0FBQ2hDLFVBQU0sS0FBSyxNQUFNLFNBQVMsRUFBRTtBQUM1QixRQUFJLE9BQU8sT0FBTyxZQUFZLEdBQUksUUFBTyxLQUFLLE1BQU0sSUFBSSxNQUFNLFVBQVUsSUFBSSxLQUFLLE1BQU0sR0FBRyxJQUFJLENBQUM7QUFDL0YsV0FBTyxNQUFNLFlBQVksTUFBTSxjQUFjLEtBQUssTUFBTSxJQUFJLE1BQU0sZ0JBQWdCLEtBQUssTUFBTSxHQUFHLElBQUksQ0FBQyxJQUFJO0FBQUEsRUFDM0c7QUFBQSxFQUVRLE1BQU0sTUFBYyxNQUFrQztBQUM1RCxXQUFPO0FBQUEsTUFDTCxVQUFVLFlBQVksUUFBUSxDQUFDLEdBQUksTUFBTSxLQUFLLEdBQUksR0FBSSxLQUFLLEtBQUssSUFBSSxJQUFJLEtBQUssQ0FBQyxDQUFFLENBQUM7QUFBQTtBQUFBLE1BRWpGLE1BQU0sQ0FBQyxTQUFTLEtBQUssS0FBSyxLQUFLLElBQUksTUFBTSxRQUFRLENBQUMsR0FBSSxLQUFLLEtBQUssSUFBSSxJQUFJLEtBQUssQ0FBQyxHQUFJLEVBQUUsS0FBSSxvQkFBSSxLQUFLLEdBQUUsWUFBWSxHQUFHLE1BQU0sVUFBVSxJQUFJLEVBQUUsQ0FBQyxDQUFDLENBQUM7QUFBQSxJQUM3STtBQUFBLEVBQ0Y7QUFBQSxFQUVRLFFBQXNCO0FBQzVCLFVBQU0sRUFBRSxlQUFlLE1BQU0sSUFBSSxLQUFLO0FBQ3RDLFdBQU8sTUFBTSxpQkFBaUIsRUFBRSxJQUFJLENBQUMsTUFBTSxjQUFjLGFBQWEsQ0FBQyxHQUFHLFdBQVcsRUFBRSxPQUFPLENBQUMsTUFBTSxHQUFHLGFBQWEsU0FBUztBQUFBLEVBQ2hJO0FBQ0Y7IiwKICAibmFtZXMiOiBbImFjY291bnREaXJzIiwgInRleHRPZiIsICJ0ZXh0T2YiXQp9Cg==
