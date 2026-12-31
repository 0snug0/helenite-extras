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
  default: () => NoteHistoryPlugin
});
module.exports = __toCommonJS(main_exports);
var import_node_path5 = require("path");
var import_obsidian3 = require("obsidian");
var import_helenite2 = require("helenite");

// src/lines.ts
var MAX_EDITS = 2e3;
var plain = (text3) => text3.replace(/\r\n?/g, "\n");
var sameText = (a, b) => a === b || plain(a) === plain(b);
function edits(a, b, max) {
  const n = a.length;
  const m = b.length;
  const most = Math.min(n + m, max);
  const at = new Int32Array(2 * most + 3);
  const mid = most + 1;
  const trace = [];
  let found2 = -1;
  for (let d = 0; d <= most && found2 < 0; d++) {
    trace.push(at.slice(mid - d - 1, mid + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x2 = k === -d || k !== d && at[mid + k - 1] < at[mid + k + 1] ? at[mid + k + 1] : at[mid + k - 1] + 1;
      while (x2 < n && x2 - k < m && a[x2] === b[x2 - k]) x2++;
      at[mid + k] = x2;
      if (x2 >= n && x2 - k >= m) {
        found2 = d;
        break;
      }
    }
  }
  if (found2 < 0) return null;
  const out = [];
  let x = n;
  let y = m;
  for (let d = found2; d >= 0; d--) {
    const row = trace[d];
    const v = (k2) => row[k2 + d + 1];
    const k = x - y;
    const down = k === -d || k !== d && v(k - 1) < v(k + 1);
    const fromK = down ? k + 1 : k - 1;
    const fromX = d === 0 ? 0 : v(fromK);
    const fromY = d === 0 ? 0 : fromX - fromK;
    while (x > fromX && y > fromY) {
      out.push({ kind: "same", text: a[--x] });
      y--;
    }
    if (d > 0) out.push(down ? { kind: "added", text: b[--y] } : { kind: "removed", text: a[--x] });
  }
  return out.reverse();
}
function grouped(lines) {
  const out = [];
  let came = [];
  for (const line of lines) {
    if (line.kind === "added") came.push(line);
    else {
      if (line.kind === "same") {
        out.push(...came);
        came = [];
      }
      out.push(line);
    }
  }
  return [...out, ...came];
}
function compare(before, after) {
  const split = (text3) => text3 === "" ? [] : text3.split("\n");
  let [old, now] = [plain(before), plain(after)];
  const ended = [old, now].map((text3) => text3.replace(/\n$/, ""));
  if (ended[0] !== ended[1]) [old, now] = ended;
  const a = split(old);
  const b = split(now);
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const same2 = (texts) => texts.map((text3) => ({ kind: "same", text: text3 }));
  const went = a.slice(head, a.length - tail);
  const came = b.slice(head, b.length - tail);
  const middle = edits(went, came, MAX_EDITS) ?? [...went.map((text3) => ({ kind: "removed", text: text3 })), ...came.map((text3) => ({ kind: "added", text: text3 }))];
  return [...same2(a.slice(0, head)), ...grouped(middle), ...same2(a.slice(a.length - tail))];
}
function counts(lines) {
  let added = 0;
  let removed = 0;
  for (const l of lines) {
    if (l.kind === "added") added++;
    else if (l.kind === "removed") removed++;
  }
  return { added, removed };
}
function nearChanges(lines, around = 2) {
  const keep = new Uint8Array(lines.length);
  lines.forEach((l, i) => {
    if (l.kind !== "same") keep.fill(1, Math.max(0, i - around), i + around + 1);
  });
  const out = [];
  let left = 0;
  const gap = () => {
    if (left) out.push({ kind: "gap", count: left });
    left = 0;
  };
  lines.forEach((l, i) => {
    if (!keep[i]) return void left++;
    gap();
    out.push(l);
  });
  gap();
  return out;
}
function summary(c) {
  return [c.added && `${c.added} added`, c.removed && `${c.removed} removed`].filter(Boolean).join(", ");
}

// src/rules.ts
var MINUTE = 6e4;
var PAUSE = 5 * MINUTE;
var KEPT = 30 * 24 * 60 * MINUTE;
var MAX_SIZE = 1024 * 1024;
function isSession(text3) {
  const props = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text3)?.[1];
  return !!props && /^helenite:[ \t]*(["']?)session\1[ \t]*\r?$/m.test(props);
}
function skipped(text3) {
  if (Buffer.byteLength(text3, "utf8") > MAX_SIZE) return "large";
  return isSession(text3) ? "session" : null;
}
var BOX = /^(\s*(?:[-*+]|\d+[.)])\s+\[)(.)(\])/;
function isTick(before, after) {
  const a = plain(before).split("\n");
  const b = plain(after).split("\n");
  if (a.length !== b.length) return false;
  const changed = a.flatMap((line, i2) => line === b[i2] ? [] : [i2]);
  if (changed.length !== 1) return false;
  const i = changed[0];
  return BOX.test(a[i]) && BOX.test(b[i]) && a[i].replace(BOX, "$1$3") === b[i].replace(BOX, "$1$3");
}
var dayStart = (time2) => new Date(time2).setHours(0, 0, 0, 0);
function dayName(time2, now) {
  const day = dayStart(time2);
  if (day === dayStart(now)) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (day === dayStart(yesterday.getTime())) return "Yesterday";
  const year = new Date(time2).getFullYear() === new Date(now).getFullYear() ? void 0 : "numeric";
  return new Date(time2).toLocaleDateString(void 0, { weekday: "long", day: "numeric", month: "long", year });
}
var clock = (time2) => new Date(time2).toLocaleTimeString(void 0, { timeStyle: "short" });
function byDay(changes, now) {
  const out = [];
  for (const c of [...changes].reverse()) {
    const start = dayStart(c.at);
    const last = out.at(-1);
    if (last?.start === start) last.changes.push(c);
    else out.push({ start, day: dayName(c.at, now), changes: [c] });
  }
  return out;
}

// src/history.ts
var TRIES = 5;
var wait = (ms) => new Promise((done) => setTimeout(done, ms));
var History = class {
  constructor(store, notes, changed, now = Date.now, settle = 400, who) {
    this.store = store;
    this.notes = notes;
    this.changed = changed;
    this.now = now;
    this.settle = settle;
    this.who = who;
  }
  store;
  notes;
  changed;
  now;
  settle;
  who;
  tail = Promise.resolve();
  /** The text a note is being taken back to, so its change is told from one from outside. */
  goingTo = /* @__PURE__ */ new Map();
  /** Changes whose session is being looked up, with the times the note was written. */
  asking = /* @__PURE__ */ new Map();
  /** Runs after everything asked for before it. */
  next(job) {
    const run = this.tail.then(job);
    this.tail = run.catch(() => void 0);
    return run;
  }
  failed = (path) => (e) => console.error(`[note-history] a change to ${path} could not be kept`, e);
  /** The note was changed. */
  saw(o) {
    o.text.catch(() => void 0);
    return this.next(async () => {
      let text3 = await o.text;
      const head = await this.headText(o.path);
      if (!text3 && head && !o.saving) {
        await wait(this.settle);
        text3 = await this.notes.read(o.path);
      }
      let any = false;
      for (const typed of o.typed) if (typed !== text3 && !skipped(typed)) any = await this.store.record(o.path, typed, "you", { now: this.now() }) || any;
      const by = this.source(o, head, text3);
      const recorded = !skipped(text3) && await this.store.record(o.path, text3, by, { now: this.now(), stat: o.stat });
      if (recorded || any) this.changed(o.path);
      if (by === "outside" && o.stat) await this.ask(o.path, o.stat.mtime, recorded);
    }).catch(this.failed(o.path));
  }
  /** Looks up the session behind the change just recorded, without holding up what comes next. */
  async ask(path, time2, recorded) {
    if (!recorded) return void this.asking.get(path)?.push(time2);
    const change = (await this.store.read(path))?.changes.at(-1);
    if (!this.who || !change) return;
    const times = [time2];
    this.asking.set(path, times);
    void this.who(path, times).then((session) => session && this.next(() => this.store.name(path, change.id, session, this.now())).then((kept) => kept && this.changed(path))).catch((e) => console.error(`[note-history] the session behind a change to ${path} could not be looked up`, e)).finally(() => this.asking.get(path) === times && this.asking.delete(path));
  }
  source(o, head, text3) {
    if (this.goingTo.get(o.path) === text3) return "back";
    return o.saving || o.ticked && head !== null && isTick(head, text3) ? "you" : "outside";
  }
  async headText(path) {
    const note = await this.store.read(path);
    return note && this.store.text(path, note.head.text).catch(() => null);
  }
  /** Keeps the note as it is now, unless it is as last seen. What changed while Helenite was closed is one change. */
  check(path, stat3) {
    if (stat3.size > MAX_SIZE) return Promise.resolve();
    return this.next(async () => {
      if (await this.store.current(path, stat3, this.now())) return;
      const text3 = await this.notes.read(path);
      if (!skipped(text3) && await this.store.record(path, text3, "outside", { now: this.now(), stat: stat3, at: stat3.mtime })) this.changed(path);
    }).catch(this.failed(path));
  }
  moved(from, to) {
    return this.next(() => this.store.move(from, to, this.now())).then(() => this.changed(to), this.failed(to));
  }
  dropGone(paths) {
    return this.next(() => this.store.dropGone(paths, this.now())).catch((e) => console.error("[note-history] old history could not be removed", e));
  }
  list(path) {
    return this.next(async () => {
      const note = await this.store.read(path);
      const why = skipped(await this.notes.read(path).catch(() => ""));
      return { changes: note?.changes ?? [], skipped: why };
    });
  }
  /** The lines a change added and removed. */
  lines(path, id) {
    return this.next(async () => {
      const change = (await this.store.read(path))?.changes.find((c) => c.id === id);
      if (!change) throw new Error("This change is no longer kept.");
      return nearChanges(compare(await this.store.text(path, change.before), await this.store.text(path, change.after)));
    });
  }
  /**
   * Puts the note back to how it was before a change. Unsaved typing is saved and the text there now is kept first,
   * whatever its size or kind; nothing is written until both are on disk. False when the note already reads so.
   */
  async goBack(path, id) {
    for (let i = 0; i < TRIES; i++) {
      await this.notes.saveTyping(path);
      const texts = await this.next(async () => {
        const current = await this.notes.read(path);
        if (await this.store.record(path, current, "outside", { now: this.now() })) this.changed(path);
        const note = await this.store.read(path);
        const change = note?.changes.find((c) => c.id === id);
        if (!note || !change) throw new Error("This change is no longer kept.");
        if (await this.store.text(path, note.head.text) !== current) throw new Error("The text there now could not be kept.");
        return { current, target: await this.store.text(path, change.before) };
      });
      if (texts.current === texts.target) return false;
      this.goingTo.set(path, texts.target);
      try {
        if (!await this.notes.replace(path, texts.current, texts.target)) continue;
        await this.next(() => this.store.record(path, texts.target, "back", { now: this.now() }));
      } finally {
        this.goingTo.delete(path);
      }
      this.changed(path);
      return true;
    }
    throw new Error("The note keeps changing. Try again in a moment.");
  }
};

// src/notes.ts
var import_node_crypto = require("crypto");
var import_promises = require("fs/promises");
var import_node_os = require("os");
var import_node_path = require("path");
var import_obsidian = require("obsidian");
function viewsOf(app, file) {
  const out = [];
  app.workspace.iterateAllLeaves((leaf) => {
    const view = leaf.view;
    if (view?.file === file && typeof view.getViewData === "function" && typeof view.save === "function") out.push(view);
  });
  return out;
}
var isTyped = (view) => typeof view.lastSavedData === "string" && !sameText(view.getViewData(), view.lastSavedData);
var typedIn = (views) => views.filter((v) => !v.saving && isTyped(v)).map((v) => v.getViewData());
var VaultNotes = class {
  constructor(app) {
    this.app = app;
  }
  app;
  file(path) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof import_obsidian.TFile)) throw new Error("The note is no longer there.");
    return file;
  }
  async read(path) {
    return this.app.vault.read(this.file(path));
  }
  async saveTyping(path) {
    for (const view of viewsOf(this.app, this.file(path))) if (isTyped(view)) await view.save();
  }
  async replace(path, expected, text3) {
    const file = this.file(path);
    if (!Buffer.from(await this.app.vault.readBinary(file)).equals(Buffer.from(expected, "utf8"))) {
      if (await this.app.vault.read(file) !== expected) return false;
      throw new Error("The note is not saved as UTF-8, so its text could be damaged.");
    }
    let done = false;
    await this.app.vault.process(file, (now) => {
      if (now !== expected || typedIn(viewsOf(this.app, file)).length || viewsOf(this.app, file).some((v) => v.saving)) return now;
      done = true;
      return text3;
    });
    return done;
  }
};
async function historyFolder(app) {
  const vault = app.vault;
  const base = (0, import_node_path.resolve)(vault.adapter.getBasePath());
  const id = await (0, import_promises.readFile)((0, import_node_path.join)(base, vault.configDir, "vault-id"), "utf8").then((s) => s.trim(), () => "");
  const name = /^[\w-]{8,64}$/.test(id) ? id : (0, import_node_crypto.createHash)("sha1").update(base).digest("hex");
  return (0, import_node_path.join)(vault.userRoot || (0, import_node_path.join)((0, import_node_os.homedir)(), ".helenite"), "note-history", name);
}

// src/sessions.ts
var import_promises2 = require("fs/promises");
var import_node_path3 = require("path");

// src/match.ts
var import_node_os2 = require("os");
var import_node_path2 = require("path");
var same = (path) => (0, import_node_path2.normalize)(path).normalize("NFC");
var written = (path) => [.../* @__PURE__ */ new Set([path, path.replace(/[\s!"#$&'()*;<>?[\\\]^`{|}]/g, "\\$&")])];
function quoted(line) {
  const marks = line.replace(/\\./g, "").replace(/[^"']/g, "");
  return marks.replace(/[^"]/g, "").length % 2 === 1 || marks.replace(/[^']/g, "").length % 2 === 1;
}
function* found(text3, path) {
  for (let i = text3.indexOf(path); i >= 0; i = text3.indexOf(path, i + 1)) {
    const before = text3[i - 1] ?? "\n";
    const after = text3[i + path.length] ?? "\n";
    if (!/[\s"'`=<>([{,;|&]/.test(before) || !/[\s"'`<>)\]},;|&:]/.test(after)) continue;
    const quote = /["'`]/.test(before);
    if (/\s/.test(path) && !path.includes("\\") && !quote) continue;
    if (before === " " && (text3[i - 2] === "\\" || quoted(text3.slice(text3.lastIndexOf("\n", i - 1) + 1, i)))) continue;
    if (quote && after === " ") continue;
    yield i;
  }
}
var CD = /(?:^|[;&|\n({])\s*(?:cd|pushd)(?:[ \t]+(?:--[ \t]+)?("[^"\n]*"|'[^'\n]*'|(?:\\.|[^\s;&|()])+))?/g;
function goes(to, from) {
  if (!to) return (0, import_node_os2.homedir)();
  const single = to.startsWith("'");
  const path = (/^["']/.test(to) ? to.slice(1, -1) : to.replace(/\\(.)/g, "$1")).replace(single ? /$^/ : /^(?:~|\$HOME|\$\{HOME\})(?=\/|$)/, (0, import_node_os2.homedir)());
  if (!path || path.startsWith("-") || !single && /[$`*?]/.test(path)) return void 0;
  return (0, import_node_path2.isAbsolute)(path) ? path : from && (0, import_node_path2.resolve)(from, path);
}
function names(command, note, cwd) {
  const text3 = command.normalize("NFC");
  const path = same(note);
  const home = same((0, import_node_os2.homedir)());
  const heads = path.startsWith(`${home}/`) ? ["~", "$HOME", "${HOME}"] : [];
  const full = [...written(path), ...heads.flatMap((h) => written(path.slice(home.length)).map((rest) => h + rest))];
  for (const w of full) for (const _ of found(text3, w)) return true;
  const moves = [...text3.matchAll(CD)];
  let folder = cwd;
  for (let i = -1; i < moves.length; i++) {
    if (i >= 0) folder = goes(moves[i][1], folder);
    if (!folder) continue;
    const start = i < 0 ? 0 : moves[i].index + moves[i][0].length;
    const end = moves[i + 1]?.index ?? text3.length;
    const rel = (0, import_node_path2.relative)(same(folder), path);
    for (const w of [...written(rel), ...written(`./${rel}`)]) {
      for (const at of found(text3, w)) {
        if (at < start || at >= end) continue;
        const part = text3.slice(0, at).split(/[;&|\n]/).pop();
        if (!/\s(?:-C|--directory|--work-tree|--cwd|--prefix)[\s=]/.test(part)) return true;
      }
    }
  }
  return false;
}
var touches = (call, note) => call.file !== void 0 ? same(call.file) === same(note) : !!call.command && names(call.command, note, call.cwd);
function sessionAt(note, time2, calls) {
  const paths = typeof note === "string" ? [note] : note;
  const at = Math.floor(time2);
  const ids = new Set(calls.filter((c) => c.from <= at && at <= (c.to ?? Infinity) && paths.some((p) => touches(c, p))).map((c) => c.session));
  return ids.size === 1 ? [...ids][0] : null;
}

// src/transcript.ts
var time = (v) => typeof v === "string" ? Date.parse(v) : NaN;
var text = (v) => typeof v === "string" ? v : void 0;
function callsIn(end, session) {
  const found2 = /* @__PURE__ */ new Map();
  let cwd;
  for (const line of end.split("\n")) {
    if (!/"(?:call-started|tool_use|tool_result)"/.test(line)) continue;
    let row;
    try {
      row = JSON.parse(line);
    } catch {
      continue;
    }
    const at = time(row?.timestamp);
    if (Number.isNaN(at)) continue;
    cwd = text(row.cwd) ?? cwd;
    if (row.type === "call-started" && text(row.toolUseId)) {
      const known = found2.get(row.toolUseId);
      found2.set(row.toolUseId, { cwd, ...known, name: row.name, input: row.input ?? {}, started: at });
    }
    if (!Array.isArray(row.message?.content)) continue;
    for (const block of row.message.content) {
      if (block?.type === "tool_use") found2.set(block.id, { ...found2.get(block.id), name: block.name, input: block.input ?? {}, cwd, asked: at });
      const call = block?.type === "tool_result" ? found2.get(block.tool_use_id) : void 0;
      if (call) Object.assign(call, { to: at, failed: block.is_error === true });
    }
  }
  const calls = [];
  for (const { name, input, cwd: folder, asked, started, to, failed } of found2.values()) {
    const file = name === "Edit" || name === "Write" ? text(input.file_path) : void 0;
    const command = name === "Bash" ? text(input.command) : void 0;
    if (file && !failed && (started !== void 0 || to !== void 0)) calls.push({ session, file, from: started ?? asked, to });
    else if (command && started !== void 0) calls.push({ session, command, cwd: folder, from: started, to });
  }
  return calls;
}

// src/sessions.ts
function projectFolders(accountDirs2 = []) {
  const env = process.env;
  const dirs = [env.CLAUDE_CONFIG_DIR, env.HOME && `${env.HOME}/.claude`, ...accountDirs2];
  return [...new Set(dirs.filter((d) => !!d))].map((d) => `${d.replace(/\/+$/, "")}/projects`);
}
function sessionName(title, origin) {
  if (!origin || !/^[A-Z][A-Z0-9]*-\d+$/.test(origin)) return title;
  return `${origin} ${title.startsWith(origin) ? title.slice(origin.length).replace(/^[\s:-]+/, "") : title}`.trim();
}
var RUNS = 10 * 6e4;
var LATE = 3e4;
var END = 2 * 1024 * 1024;
var WAITS = [700, 2500];
async function readEnd(path) {
  const file = await (0, import_promises2.open)(path, "r");
  try {
    const { size } = await file.stat();
    const length = Math.min(size, END);
    const { buffer, bytesRead } = await file.read(Buffer.alloc(length), 0, length, size - length);
    return buffer.toString("utf8", 0, bytesRead);
  } finally {
    await file.close();
  }
}
var Sessions = class {
  constructor(notes, folders, waits = WAITS) {
    this.notes = notes;
    this.folders = folders;
    this.waits = waits;
  }
  notes;
  folders;
  waits;
  /** The last reading. Many notes changed at once share it. */
  last = null;
  /**
   * The session that wrote the note at these times, or null when that is not certain. `times` may grow while this
   * waits: a second write that Helenite could not tell from the first must be the same session's too.
   */
  async who(note, times) {
    if (Date.now() - Math.min(...times) > LATE) return null;
    const paths = [.../* @__PURE__ */ new Set([note, await (0, import_promises2.realpath)(note).catch(() => note)])];
    let notes = [];
    for (const wait2 of this.waits) {
      const asked = Date.now();
      await new Promise((done) => setTimeout(done, wait2));
      notes = this.notes();
      const calls = await this.calls(notes, asked + wait2 / 2);
      const ids = new Set(times.map((t) => sessionAt(paths, t, calls)));
      const id = ids.size === 1 ? [...ids][0] : null;
      const session = id && notes.find((n) => n.id === id);
      if (session) return { id: session.id, name: session.name };
    }
    return null;
  }
  calls(notes, after) {
    if (!this.last || this.last.at < after) this.last = { at: Date.now(), calls: this.read(notes) };
    return this.last.calls;
  }
  async read(notes) {
    const since = Date.now() - RUNS;
    const folders = await Promise.all(this.folders().map((f) => (0, import_promises2.realpath)(f).catch(() => null)));
    const files = /* @__PURE__ */ new Map();
    await Promise.all(
      notes.map(async ({ id, transcript }) => {
        if (!transcript.endsWith(".jsonl") || !((await (0, import_promises2.stat)(transcript).catch(() => null))?.mtimeMs >= since)) return;
        const real = await (0, import_promises2.realpath)(transcript).catch(() => "");
        if (!real.endsWith(".jsonl") || !folders.some((f) => f && real.startsWith(`${f}/`))) return;
        if (!files.has(real) || (0, import_node_path3.basename)(real, ".jsonl") === id) files.set(real, id);
      })
    );
    const calls = [];
    for (const [file, id] of files) calls.push(...callsIn(await readEnd(file).catch(() => ""), id));
    return calls;
  }
};

// src/open.ts
var text2 = (v) => typeof v === "string" && v && v !== "null" ? v : void 0;
function sessionNotes(app) {
  return app.vault.getMarkdownFiles().flatMap((file) => {
    const fm = app.metadataCache.getFileCache(file)?.frontmatter;
    if (fm?.helenite !== "session") return [];
    const ids = [text2(fm.helenite_session), text2(fm.session_id)].filter((id) => !!id);
    if (!ids.length) return [];
    return [{ file, ids, id: ids[0], name: sessionName(text2(fm.title) ?? file.basename, text2(fm.origin)), transcript: text2(fm.transcript_path) ?? "" }];
  });
}
var withTranscript = (app) => sessionNotes(app).filter((n) => n.transcript);
function tabs(app) {
  const out = /* @__PURE__ */ new Map();
  app.workspace.iterateAllLeaves((leaf) => {
    const id = text2(leaf.view?.getState?.()?.sessionId);
    if (id && !out.has(id)) out.set(id, leaf);
  });
  return out;
}
var openable = (app) => /* @__PURE__ */ new Set([...tabs(app).keys(), ...sessionNotes(app).flatMap((n) => n.ids)]);
async function openSession(app, id) {
  const note = sessionNotes(app).find((n) => n.ids.includes(id));
  const open2 = tabs(app);
  const tab = [id, ...note?.ids ?? []].map((i) => open2.get(i)).find((l) => l);
  if (tab) {
    await app.workspace.revealLeaf(tab);
    app.workspace.setActiveLeaf(tab, { focus: true });
  } else if (note) await app.workspace.getLeaf("tab").openFile(note.file);
  return !!(tab || note);
}
function accountDirs(app) {
  const accounts = app.plugins?.getPlugin?.("core-terminal")?.launcher?.accounts;
  return Array.isArray(accounts) ? accounts.map((a) => a?.dir).filter((d) => typeof d === "string" && d.startsWith("/")) : [];
}

// src/store.ts
var import_node_crypto2 = require("crypto");
var import_promises3 = require("fs/promises");
var import_node_path4 = require("path");
var import_node_util = require("util");
var import_node_zlib = require("zlib");
var pack = (0, import_node_util.promisify)(import_node_zlib.gzip);
var unpack = (0, import_node_util.promisify)(import_node_zlib.gunzip);
var FOLDER = /^[0-9a-f]{40}$/;
var TEXT = /^([0-9a-f]{64})\.gz$/;
var nameOf = (text3) => (0, import_node_crypto2.createHash)("sha256").update(text3, "utf8").digest("hex");
var folderOf = (path) => (0, import_node_crypto2.createHash)("sha1").update(path, "utf8").digest("hex");
var missing = (e) => e?.code === "ENOENT";
var HistoryStore = class {
  constructor(dir) {
    this.dir = dir;
  }
  dir;
  at(path, ...more) {
    return (0, import_node_path4.join)(this.dir, folderOf(path), ...more);
  }
  /** The note's record, or null when nothing is kept of it. */
  async read(path) {
    let raw;
    try {
      raw = await (0, import_promises3.readFile)(this.at(path, "note.json"), "utf8");
    } catch (e) {
      if (missing(e)) return null;
      throw e;
    }
    try {
      const note = JSON.parse(raw);
      if (note.version === 1 && note.head && Array.isArray(note.changes)) return note;
    } catch {
    }
    await (0, import_promises3.rename)(this.at(path), `${this.at(path)}.unreadable-${Date.now()}`);
    return null;
  }
  /** A kept text, checked against its name. */
  async text(path, name) {
    const text3 = (await unpack(await (0, import_promises3.readFile)(this.at(path, `${name}.gz`)))).toString("utf8");
    if (nameOf(text3) !== name) throw new Error("A kept text is damaged.");
    return text3;
  }
  async writeWhole(file, data) {
    const temp = `${file}.${(0, import_node_crypto2.randomUUID)()}.tmp`;
    await (0, import_promises3.writeFile)(temp, data, { mode: 384 });
    await (0, import_promises3.rename)(temp, file);
  }
  async keepText(path, text3) {
    const name = nameOf(text3);
    const file = this.at(path, `${name}.gz`);
    if (!await (0, import_promises3.stat)(file).then(() => true, () => false)) await this.writeWhole(file, await pack(Buffer.from(text3, "utf8")));
    return name;
  }
  async write(note, now) {
    note.changes = note.changes.filter((c) => c.at >= now - KEPT);
    await this.writeWhole(this.at(note.path, "note.json"), JSON.stringify(note));
    const named = /* @__PURE__ */ new Set([note.head.text, ...note.changes.flatMap((c) => [c.before, c.after])]);
    for (const file of await (0, import_promises3.readdir)(this.at(note.path))) {
      const name = TEXT.exec(file)?.[1];
      if (name && !named.has(name)) await (0, import_promises3.rm)(this.at(note.path, file), { force: true });
    }
  }
  /** Records that the note now reads `text`. The first time, it is only kept. Returns whether the list of changes is another. */
  async record(path, text3, by, o) {
    const note = await this.read(path);
    const seen = o.stat ?? { mtime: 0, size: -1 };
    if (!note) {
      await (0, import_promises3.mkdir)(this.at(path), { recursive: true, mode: 448 });
      await this.write({ version: 1, path, head: { mtime: seen.mtime, size: seen.size, text: await this.keepText(path, text3) }, changes: [] }, o.now);
      return false;
    }
    const from = note.head.text;
    if (from === nameOf(text3)) {
      if (o.stat && (note.head.mtime !== seen.mtime || note.head.size !== seen.size)) await this.write({ ...note, head: { mtime: seen.mtime, size: seen.size, text: from } }, o.now);
      return false;
    }
    const name = await this.keepText(path, text3);
    const changed = await this.add(note, from, name, text3, by, Math.min(o.at ?? o.now, o.now));
    note.head = { mtime: seen.mtime, size: seen.size, text: name };
    await this.write(note, o.now);
    return changed;
  }
  /** Keeps which session made a change. False when the change is no longer kept. */
  async name(path, id, session, now) {
    const note = await this.read(path);
    const change = note?.changes.find((c) => c.id === id);
    if (!note || !change) return false;
    change.session = session;
    await this.write(note, now);
    return true;
  }
  async add(note, from, name, text3, by, time2) {
    const last = note.changes.at(-1);
    const at = Math.max(time2, last?.at ?? 0);
    const joins = by === "you" && last?.by === "you" && last.after === from && at - last.at <= PAUSE;
    const before = joins ? last.before : from;
    let old;
    try {
      old = await this.text(note.path, before);
    } catch (e) {
      console.error(`[note-history] the text before this change to ${note.path} could not be read`, e);
      return false;
    }
    if (joins) note.changes.pop();
    if (sameText(old, text3)) return joins;
    note.changes.push({ id: joins ? last.id : (0, import_node_crypto2.randomUUID)(), at, by, before, after: name, ...counts(compare(old, text3)) });
    return true;
  }
  /** True when the note is as it was last seen, so it need not be read. Drops what is too old. */
  async current(path, seen, now) {
    const note = await this.read(path);
    if (!note) return false;
    if (note.changes.some((c) => c.at < now - KEPT)) await this.write(note, now);
    return note.head.mtime === seen.mtime && note.head.size === seen.size;
  }
  /** The history goes with the note. What was kept of a note that was at `to` before is replaced. */
  async move(from, to, now) {
    const note = await this.read(from);
    if (!note || from === to) return;
    await (0, import_promises3.rm)(this.at(to), { recursive: true, force: true });
    await (0, import_promises3.rename)(this.at(from), this.at(to));
    await this.write({ ...note, path: to }, now);
  }
  /** Removes what was kept of notes that are gone, once nothing has been added to it for 30 days. */
  async dropGone(paths, now) {
    const here = new Set([...paths].map(folderOf));
    const names2 = await (0, import_promises3.readdir)(this.dir).catch((e) => {
      if (missing(e)) return [];
      throw e;
    });
    for (const name of names2) {
      if (!FOLDER.test(name) || here.has(name)) continue;
      const s = await (0, import_promises3.stat)((0, import_node_path4.join)(this.dir, name, "note.json")).catch(() => null);
      if (s && s.mtimeMs < now - KEPT) await (0, import_promises3.rm)((0, import_node_path4.join)(this.dir, name), { recursive: true, force: true });
    }
  }
};

// src/view.ts
var import_obsidian2 = require("obsidian");
var import_helenite = require("helenite");
var VIEW_TYPE = "note-history";
var SOURCE = {
  you: { icon: "pencil", label: "You wrote this here" },
  outside: { icon: "file-input", label: "Written by an agent, another app or a plugin" },
  back: { icon: "history", label: "You went back to an earlier text" }
};
var AGENT = { icon: "bot", label: "Written by an agent" };
var NOT_KEPT = {
  session: "Changes to a session\u2019s note are not kept: Helenite writes it all day.",
  large: "Changes to notes over 1 MB are not kept."
};
var HistoryView = class extends import_obsidian2.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
  }
  host;
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "Note history";
  }
  getIcon() {
    return "history";
  }
  async onOpen() {
    this.contentEl.addClass("note-history-view");
    this.draw();
    await this.host.refresh();
  }
  /** Draws everything again, keeping the scroll and where the keyboard was. */
  draw() {
    const el = this.contentEl;
    const scroll = el.scrollTop;
    const active = el.ownerDocument.activeElement;
    const row = active && el.contains(active) ? active.closest("[data-change]")?.dataset.change : void 0;
    const button = active?.tagName === "BUTTON" ? active.getAttribute("aria-label") : null;
    el.empty();
    this.body(el);
    el.scrollTop = scroll;
    if (row) el.querySelector(`[data-change="${row}"] ${button ? `.hel-card-head button[aria-label="${button}"]` : ".hel-card-head"}`)?.focus({ preventScroll: true });
  }
  body(el) {
    const { note, listing, error, limit } = this.host.state();
    if (!note) return void import_helenite.ui.emptyState(el, "Open a note to see its changes.");
    if (error) return void import_helenite.ui.errorState(el, error, () => void this.host.refresh());
    if (!listing) return;
    const { changes, skipped: skipped2 } = listing;
    if (!changes.length) return void import_helenite.ui.emptyState(el, skipped2 ? NOT_KEPT[skipped2] : "No changes yet. They are kept from now on.");
    if (skipped2) import_helenite.ui.callout(el, { tone: "info", text: NOT_KEPT[skipped2] });
    const shown = changes.slice(-limit);
    const openable2 = shown.some((c) => c.session) ? this.host.openable() : /* @__PURE__ */ new Set();
    for (const { day, changes: made } of byDay(shown, Date.now())) {
      import_helenite.ui.sectionHeading(el, { title: day, level: 3 });
      for (const change of made) this.row(el, change, openable2);
    }
    const older = changes.length - limit;
    if (older > 0) import_helenite.ui.button(el, { text: `${older} older`, icon: "chevron-down", onClick: () => this.host.showMore() });
  }
  row(el, change, openable2) {
    const lines = this.host.linesOf(change.id);
    const card = import_helenite.ui.disclosure(el, {
      title: clock(change.at),
      compact: true,
      summary: summary(change),
      open: lines != null,
      onToggle: (open2) => void this.host.toggle(change.id, open2)
    });
    card.el.dataset.change = change.id;
    const { icon, label } = change.session ? AGENT : SOURCE[change.by];
    const source = card.lead.createSpan({ attr: { role: "img", "aria-label": label } });
    (0, import_obsidian2.setIcon)(source, icon);
    (0, import_obsidian2.setTooltip)(source, label);
    const { session } = change;
    if (session) {
      const name = card.head.querySelector(".hel-disclosure-heading")?.createDiv({ cls: "note-history-session", text: session.name });
      if (name) (0, import_obsidian2.setTooltip)(name, session.name);
      if (openable2.has(session.id)) import_helenite.ui.button(card.head, { variant: "icon", icon: "arrow-up-right", label: "Open the session", onClick: () => void this.host.openSession(session) });
    }
    import_helenite.ui.button(card.head, { variant: "icon", icon: "undo-2", label: "Go back to before this change", onClick: () => void this.host.goBack(change) });
    if (typeof lines === "string") import_helenite.ui.errorState(card.body, lines);
    else if (lines) import_helenite.ui.diff(card.body, lines, { label: `Changed lines, ${clock(change.at)}` });
  }
};

// src/main.ts
var PAGE = 50;
var TICK = 2e3;
var DAY = 24 * 60 * 6e4;
var message = (e) => e instanceof Error ? e.message : String(e);
var isNote = (file) => file instanceof import_obsidian3.TFile && file.extension === "md";
var NoteHistoryPlugin = class extends import_obsidian3.Plugin {
  history;
  file = null;
  listing = null;
  error = "";
  limit = PAGE;
  /** The rows that are open, with their lines once read. */
  open = /* @__PURE__ */ new Map();
  readings = 0;
  going = false;
  tickedAt = 0;
  stopped = false;
  async onload() {
    const store = new HistoryStore(await historyFolder(this.app));
    const sessions = new Sessions(() => withTranscript(this.app), () => projectFolders(accountDirs(this.app)));
    const base = this.app.vault.adapter.getBasePath();
    this.history = new History(
      store,
      new VaultNotes(this.app),
      (path) => {
        if (path === this.file?.path) void this.refresh();
      },
      Date.now,
      void 0,
      (path, times) => sessions.who((0, import_node_path5.join)(base, path), times)
    );
    this.registerView(VIEW_TYPE, (leaf) => new HistoryView(leaf, this));
    this.addCommand({ id: "open", name: "Show", icon: "history", callback: () => void this.openView() });
    this.register(() => this.stopped = true);
    const { workspace, vault } = this.app;
    this.watchTicks(document);
    this.registerEvent(workspace.on("window-open", (win) => this.watchTicks(win.doc)));
    this.registerEvent(workspace.on("file-open", (file) => this.follow(file)));
    this.registerEvent(workspace.on("active-leaf-change", (leaf) => this.follow(leaf?.view?.file)));
    this.registerEvent(
      workspace.on("file-menu", (menu, file) => {
        if (isNote(file)) menu.addItem((item) => item.setTitle("Note history").setIcon("history").setSection("note-history").onClick(() => void this.openFor(file)));
      })
    );
    this.registerEvent(vault.on("modify", (file) => this.saw(file)));
    this.registerEvent(
      vault.on("rename", (file, from) => {
        if (!isNote(file)) return;
        void this.history.moved(from, file.path);
        void this.history.check(file.path, { mtime: file.stat.mtime, size: file.stat.size });
      })
    );
    workspace.onLayoutReady(() => {
      this.registerEvent(vault.on("create", (file) => this.saw(file)));
      this.follow(workspace.getActiveFile());
      void this.lookAtAll();
    });
    this.registerInterval(window.setInterval(() => void this.lookAtAll(), DAY));
  }
  /** Must read the views at once: `saving` is set only while the event is being told. */
  saw(file) {
    if (!isNote(file) || file.stat.size > MAX_SIZE) return;
    const views = viewsOf(this.app, file);
    void this.history.saw({
      path: file.path,
      stat: { mtime: file.stat.mtime, size: file.stat.size },
      text: this.app.vault.cachedRead(file),
      saving: views.some((v) => v.saving),
      ticked: Date.now() - this.tickedAt < TICK,
      typed: typedIn(views)
    });
  }
  watchTicks(doc) {
    this.registerDomEvent(doc, "click", (e) => {
      if (e.target?.closest?.(".task-list-item-checkbox")) this.tickedAt = Date.now();
    }, { capture: true });
  }
  /** One copy of every note, those on screen first, a few at a time so nothing waits for it. */
  async lookAtAll() {
    const shown = /* @__PURE__ */ new Set();
    this.app.workspace.iterateAllLeaves((leaf) => {
      const file = leaf.view.file;
      if (isNote(file)) shown.add(file);
    });
    const files = [...shown, ...this.app.vault.getMarkdownFiles().filter((f) => !shown.has(f))];
    for (const [i, file] of files.entries()) {
      if (this.stopped) return;
      if (this.app.vault.getAbstractFileByPath(file.path) !== file) continue;
      await this.history.check(file.path, { mtime: file.stat.mtime, size: file.stat.size });
      if (i % 10 === 9) await new Promise((done) => window.setTimeout(done, 10));
    }
    await this.history.dropGone(this.app.vault.getMarkdownFiles().map((f) => f.path));
  }
  /** A tab without a note leaves the last one in place. */
  follow(file) {
    if (!isNote(file) || file === this.file) return;
    this.file = file;
    this.listing = null;
    this.error = "";
    this.limit = PAGE;
    this.open.clear();
    void this.refresh();
  }
  views() {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE).flatMap((l) => l.view instanceof HistoryView ? [l.view] : []);
  }
  draw() {
    for (const view of this.views()) view.draw();
  }
  /** Reads the note's list and its open rows again. Nothing is read while no pane is open. */
  async refresh() {
    if (!this.views().length) return;
    const file = this.file;
    const reading = ++this.readings;
    if (!file) return this.draw();
    try {
      const listing = await this.history.list(file.path);
      const lines = /* @__PURE__ */ new Map();
      for (const c of listing.changes) if (this.open.has(c.id)) lines.set(c.id, await this.readLines(file.path, c.id));
      if (reading !== this.readings || file !== this.file) return;
      this.listing = listing;
      this.error = "";
      for (const id of [...this.open.keys()]) {
        if (lines.has(id)) this.open.set(id, lines.get(id));
        else if (!listing.changes.some((c) => c.id === id)) this.open.delete(id);
      }
    } catch (e) {
      if (reading !== this.readings) return;
      this.error = `The history could not be read: ${message(e)}`;
    }
    this.draw();
  }
  readLines(path, id) {
    return this.history.lines(path, id).catch((e) => `These lines could not be read: ${message(e)}`);
  }
  state() {
    return { note: !!this.file, listing: this.listing, error: this.error, limit: this.limit };
  }
  linesOf(id) {
    return this.open.get(id);
  }
  async toggle(id, open2) {
    if (!open2) {
      this.open.delete(id);
      return this.draw();
    }
    const file = this.file;
    if (!file) return;
    this.open.set(id, null);
    const lines = await this.readLines(file.path, id);
    if (file !== this.file || !this.open.has(id)) return;
    this.open.set(id, lines);
    this.draw();
  }
  openable() {
    return openable(this.app);
  }
  async openSession(session) {
    if (await openSession(this.app, session.id)) return;
    import_helenite2.ui.notice(`${session.name} is no longer here`);
    this.draw();
  }
  showMore() {
    this.limit += PAGE;
    this.draw();
  }
  async goBack(change) {
    const file = this.file;
    if (!file || this.going) return;
    this.going = true;
    try {
      const went = await this.history.goBack(file.path, change.id);
      import_helenite2.ui.notice(went ? `${file.basename} is back to before ${clock(change.at)}` : `${file.basename} already reads as it did before ${clock(change.at)}`);
    } catch (e) {
      import_helenite2.ui.notice(`Could not go back: ${message(e)}`, { kind: "error" });
    } finally {
      this.going = false;
    }
  }
  /** The pane shows the note you are in, so a note picked in the file list is opened first. */
  async openFor(file) {
    if (this.app.workspace.getActiveFile() !== file) await this.app.workspace.getLeaf(false).openFile(file);
    this.follow(file);
    await this.openView();
  }
  async openView() {
    await this.app.workspace.ensureSideLeaf(VIEW_TYPE, "right", { active: true, reveal: true });
    await this.refresh();
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2xpbmVzLnRzIiwgIi4uL3NyYy9ydWxlcy50cyIsICIuLi9zcmMvaGlzdG9yeS50cyIsICIuLi9zcmMvbm90ZXMudHMiLCAiLi4vc3JjL3Nlc3Npb25zLnRzIiwgIi4uL3NyYy9tYXRjaC50cyIsICIuLi9zcmMvdHJhbnNjcmlwdC50cyIsICIuLi9zcmMvb3Blbi50cyIsICIuLi9zcmMvc3RvcmUudHMiLCAiLi4vc3JjL3ZpZXcudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIE5vdGUgaGlzdG9yeTogZXZlcnkgY2hhbmdlIHRvIGEgbm90ZSwgeW91cnMgb3IgZnJvbSBvdXRzaWRlIHRoZSBlZGl0b3IsIGFuZCBhIHdheSBiYWNrIHRvIGJlZm9yZSBpdC5cbmltcG9ydCB7IGpvaW4gfSBmcm9tICdub2RlOnBhdGgnO1xuaW1wb3J0IHsgUGx1Z2luLCBURmlsZSwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWksIHR5cGUgRGlmZkxpbmUgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBIaXN0b3J5LCB0eXBlIExpc3RpbmcgfSBmcm9tICcuL2hpc3RvcnknO1xuaW1wb3J0IHsgVmF1bHROb3RlcywgaGlzdG9yeUZvbGRlciwgdHlwZWRJbiwgdmlld3NPZiB9IGZyb20gJy4vbm90ZXMnO1xuaW1wb3J0IHsgYWNjb3VudERpcnMsIG9wZW5TZXNzaW9uLCBvcGVuYWJsZSwgd2l0aFRyYW5zY3JpcHQgfSBmcm9tICcuL29wZW4nO1xuaW1wb3J0IHsgTUFYX1NJWkUsIGNsb2NrIH0gZnJvbSAnLi9ydWxlcyc7XG5pbXBvcnQgeyBTZXNzaW9ucywgcHJvamVjdEZvbGRlcnMgfSBmcm9tICcuL3Nlc3Npb25zJztcbmltcG9ydCB7IEhpc3RvcnlTdG9yZSwgdHlwZSBDaGFuZ2UsIHR5cGUgU2Vzc2lvbiB9IGZyb20gJy4vc3RvcmUnO1xuaW1wb3J0IHsgSGlzdG9yeVZpZXcsIFZJRVdfVFlQRSwgdHlwZSBIaXN0b3J5SG9zdCB9IGZyb20gJy4vdmlldyc7XG5cbmNvbnN0IFBBR0UgPSA1MDtcbi8qKiBIb3cgbG9uZyBhZnRlciBhIGNsaWNrIG9uIGEgYm94IHRoZSB2YXVsdCdzIHdyaXRlIG9mIGl0IGlzIHRha2VuIGZvciB5b3Vycy4gKi9cbmNvbnN0IFRJQ0sgPSAyMDAwO1xuY29uc3QgREFZID0gMjQgKiA2MCAqIDYwXzAwMDtcbmNvbnN0IG1lc3NhZ2UgPSAoZTogdW5rbm93bikgPT4gKGUgaW5zdGFuY2VvZiBFcnJvciA/IGUubWVzc2FnZSA6IFN0cmluZyhlKSk7XG5jb25zdCBpc05vdGUgPSAoZmlsZTogdW5rbm93bik6IGZpbGUgaXMgVEZpbGUgPT4gZmlsZSBpbnN0YW5jZW9mIFRGaWxlICYmIGZpbGUuZXh0ZW5zaW9uID09PSAnbWQnO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBOb3RlSGlzdG9yeVBsdWdpbiBleHRlbmRzIFBsdWdpbiBpbXBsZW1lbnRzIEhpc3RvcnlIb3N0IHtcbiAgcHJpdmF0ZSBoaXN0b3J5ITogSGlzdG9yeTtcbiAgcHJpdmF0ZSBmaWxlOiBURmlsZSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGxpc3Rpbmc6IExpc3RpbmcgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBlcnJvciA9ICcnO1xuICBwcml2YXRlIGxpbWl0ID0gUEFHRTtcbiAgLyoqIFRoZSByb3dzIHRoYXQgYXJlIG9wZW4sIHdpdGggdGhlaXIgbGluZXMgb25jZSByZWFkLiAqL1xuICBwcml2YXRlIG9wZW4gPSBuZXcgTWFwPHN0cmluZywgRGlmZkxpbmVbXSB8IHN0cmluZyB8IG51bGw+KCk7XG4gIHByaXZhdGUgcmVhZGluZ3MgPSAwO1xuICBwcml2YXRlIGdvaW5nID0gZmFsc2U7XG4gIHByaXZhdGUgdGlja2VkQXQgPSAwO1xuICBwcml2YXRlIHN0b3BwZWQgPSBmYWxzZTtcblxuICBhc3luYyBvbmxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3Qgc3RvcmUgPSBuZXcgSGlzdG9yeVN0b3JlKGF3YWl0IGhpc3RvcnlGb2xkZXIodGhpcy5hcHApKTtcbiAgICBjb25zdCBzZXNzaW9ucyA9IG5ldyBTZXNzaW9ucygoKSA9PiB3aXRoVHJhbnNjcmlwdCh0aGlzLmFwcCksICgpID0+IHByb2plY3RGb2xkZXJzKGFjY291bnREaXJzKHRoaXMuYXBwKSkpO1xuICAgIGNvbnN0IGJhc2UgPSAodGhpcy5hcHAudmF1bHQuYWRhcHRlciBhcyB1bmtub3duIGFzIHsgZ2V0QmFzZVBhdGgoKTogc3RyaW5nIH0pLmdldEJhc2VQYXRoKCk7XG4gICAgdGhpcy5oaXN0b3J5ID0gbmV3IEhpc3RvcnkoXG4gICAgICBzdG9yZSxcbiAgICAgIG5ldyBWYXVsdE5vdGVzKHRoaXMuYXBwKSxcbiAgICAgIChwYXRoKSA9PiB7XG4gICAgICAgIGlmIChwYXRoID09PSB0aGlzLmZpbGU/LnBhdGgpIHZvaWQgdGhpcy5yZWZyZXNoKCk7XG4gICAgICB9LFxuICAgICAgRGF0ZS5ub3csXG4gICAgICB1bmRlZmluZWQsXG4gICAgICAocGF0aCwgdGltZXMpID0+IHNlc3Npb25zLndobyhqb2luKGJhc2UsIHBhdGgpLCB0aW1lcyksXG4gICAgKTtcbiAgICB0aGlzLnJlZ2lzdGVyVmlldyhWSUVXX1RZUEUsIChsZWFmOiBXb3Jrc3BhY2VMZWFmKSA9PiBuZXcgSGlzdG9yeVZpZXcobGVhZiwgdGhpcykpO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnb3BlbicsIG5hbWU6ICdTaG93JywgaWNvbjogJ2hpc3RvcnknLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLm9wZW5WaWV3KCkgfSk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiAodGhpcy5zdG9wcGVkID0gdHJ1ZSkpO1xuICAgIGNvbnN0IHsgd29ya3NwYWNlLCB2YXVsdCB9ID0gdGhpcy5hcHA7XG4gICAgdGhpcy53YXRjaFRpY2tzKGRvY3VtZW50KTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQod29ya3NwYWNlLm9uKCd3aW5kb3ctb3BlbicsICh3aW4pID0+IHRoaXMud2F0Y2hUaWNrcyh3aW4uZG9jKSkpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh3b3Jrc3BhY2Uub24oJ2ZpbGUtb3BlbicsIChmaWxlKSA9PiB0aGlzLmZvbGxvdyhmaWxlKSkpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh3b3Jrc3BhY2Uub24oJ2FjdGl2ZS1sZWFmLWNoYW5nZScsIChsZWFmKSA9PiB0aGlzLmZvbGxvdygobGVhZj8udmlldyBhcyB7IGZpbGU/OiB1bmtub3duIH0gfCB1bmRlZmluZWQpPy5maWxlKSkpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudChcbiAgICAgIHdvcmtzcGFjZS5vbignZmlsZS1tZW51JywgKG1lbnUsIGZpbGUpID0+IHtcbiAgICAgICAgaWYgKGlzTm90ZShmaWxlKSkgbWVudS5hZGRJdGVtKChpdGVtKSA9PiBpdGVtLnNldFRpdGxlKCdOb3RlIGhpc3RvcnknKS5zZXRJY29uKCdoaXN0b3J5Jykuc2V0U2VjdGlvbignbm90ZS1oaXN0b3J5Jykub25DbGljaygoKSA9PiB2b2lkIHRoaXMub3BlbkZvcihmaWxlKSkpO1xuICAgICAgfSksXG4gICAgKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodmF1bHQub24oJ21vZGlmeScsIChmaWxlKSA9PiB0aGlzLnNhdyhmaWxlKSkpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudChcbiAgICAgIHZhdWx0Lm9uKCdyZW5hbWUnLCAoZmlsZSwgZnJvbSkgPT4ge1xuICAgICAgICBpZiAoIWlzTm90ZShmaWxlKSkgcmV0dXJuO1xuICAgICAgICB2b2lkIHRoaXMuaGlzdG9yeS5tb3ZlZChmcm9tLCBmaWxlLnBhdGgpO1xuICAgICAgICAvLyBJdCBtYXkgbm90IGhhdmUgYmVlbiBhIG5vdGUgYmVmb3JlLCBvciBub3Qgb25lIHRoYXQgd2FzIGtlcHQgeWV0LlxuICAgICAgICB2b2lkIHRoaXMuaGlzdG9yeS5jaGVjayhmaWxlLnBhdGgsIHsgbXRpbWU6IGZpbGUuc3RhdC5tdGltZSwgc2l6ZTogZmlsZS5zdGF0LnNpemUgfSk7XG4gICAgICB9KSxcbiAgICApO1xuICAgIHdvcmtzcGFjZS5vbkxheW91dFJlYWR5KCgpID0+IHtcbiAgICAgIC8vIEEgdmF1bHQgdGVsbHMgb2YgZXZlcnkgZmlsZSBpdCBmaW5kcyB3aGlsZSBpdCBvcGVuczsgb25seSB3aGF0IGlzIG1hZGUgbGF0ZXIgaXMgbmV3LlxuICAgICAgdGhpcy5yZWdpc3RlckV2ZW50KHZhdWx0Lm9uKCdjcmVhdGUnLCAoZmlsZSkgPT4gdGhpcy5zYXcoZmlsZSkpKTtcbiAgICAgIHRoaXMuZm9sbG93KHdvcmtzcGFjZS5nZXRBY3RpdmVGaWxlKCkpO1xuICAgICAgdm9pZCB0aGlzLmxvb2tBdEFsbCgpO1xuICAgIH0pO1xuICAgIHRoaXMucmVnaXN0ZXJJbnRlcnZhbCh3aW5kb3cuc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCB0aGlzLmxvb2tBdEFsbCgpLCBEQVkpKTtcbiAgfVxuXG4gIC8qKiBNdXN0IHJlYWQgdGhlIHZpZXdzIGF0IG9uY2U6IGBzYXZpbmdgIGlzIHNldCBvbmx5IHdoaWxlIHRoZSBldmVudCBpcyBiZWluZyB0b2xkLiAqL1xuICBwcml2YXRlIHNhdyhmaWxlOiB1bmtub3duKTogdm9pZCB7XG4gICAgaWYgKCFpc05vdGUoZmlsZSkgfHwgZmlsZS5zdGF0LnNpemUgPiBNQVhfU0laRSkgcmV0dXJuO1xuICAgIGNvbnN0IHZpZXdzID0gdmlld3NPZih0aGlzLmFwcCwgZmlsZSk7XG4gICAgdm9pZCB0aGlzLmhpc3Rvcnkuc2F3KHtcbiAgICAgIHBhdGg6IGZpbGUucGF0aCxcbiAgICAgIHN0YXQ6IHsgbXRpbWU6IGZpbGUuc3RhdC5tdGltZSwgc2l6ZTogZmlsZS5zdGF0LnNpemUgfSxcbiAgICAgIHRleHQ6IHRoaXMuYXBwLnZhdWx0LmNhY2hlZFJlYWQoZmlsZSksXG4gICAgICBzYXZpbmc6IHZpZXdzLnNvbWUoKHYpID0+IHYuc2F2aW5nKSxcbiAgICAgIHRpY2tlZDogRGF0ZS5ub3coKSAtIHRoaXMudGlja2VkQXQgPCBUSUNLLFxuICAgICAgdHlwZWQ6IHR5cGVkSW4odmlld3MpLFxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSB3YXRjaFRpY2tzKGRvYzogRG9jdW1lbnQpOiB2b2lkIHtcbiAgICB0aGlzLnJlZ2lzdGVyRG9tRXZlbnQoZG9jLCAnY2xpY2snLCAoZSkgPT4ge1xuICAgICAgaWYgKChlLnRhcmdldCBhcyBFbGVtZW50IHwgbnVsbCk/LmNsb3Nlc3Q/LignLnRhc2stbGlzdC1pdGVtLWNoZWNrYm94JykpIHRoaXMudGlja2VkQXQgPSBEYXRlLm5vdygpO1xuICAgIH0sIHsgY2FwdHVyZTogdHJ1ZSB9KTtcbiAgfVxuXG4gIC8qKiBPbmUgY29weSBvZiBldmVyeSBub3RlLCB0aG9zZSBvbiBzY3JlZW4gZmlyc3QsIGEgZmV3IGF0IGEgdGltZSBzbyBub3RoaW5nIHdhaXRzIGZvciBpdC4gKi9cbiAgcHJpdmF0ZSBhc3luYyBsb29rQXRBbGwoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3Qgc2hvd24gPSBuZXcgU2V0PFRGaWxlPigpO1xuICAgIHRoaXMuYXBwLndvcmtzcGFjZS5pdGVyYXRlQWxsTGVhdmVzKChsZWFmKSA9PiB7XG4gICAgICBjb25zdCBmaWxlID0gKGxlYWYudmlldyBhcyB7IGZpbGU/OiB1bmtub3duIH0pLmZpbGU7XG4gICAgICBpZiAoaXNOb3RlKGZpbGUpKSBzaG93bi5hZGQoZmlsZSk7XG4gICAgfSk7XG4gICAgY29uc3QgZmlsZXMgPSBbLi4uc2hvd24sIC4uLnRoaXMuYXBwLnZhdWx0LmdldE1hcmtkb3duRmlsZXMoKS5maWx0ZXIoKGYpID0+ICFzaG93bi5oYXMoZikpXTtcbiAgICBmb3IgKGNvbnN0IFtpLCBmaWxlXSBvZiBmaWxlcy5lbnRyaWVzKCkpIHtcbiAgICAgIGlmICh0aGlzLnN0b3BwZWQpIHJldHVybjtcbiAgICAgIGlmICh0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgoZmlsZS5wYXRoKSAhPT0gZmlsZSkgY29udGludWU7XG4gICAgICBhd2FpdCB0aGlzLmhpc3RvcnkuY2hlY2soZmlsZS5wYXRoLCB7IG10aW1lOiBmaWxlLnN0YXQubXRpbWUsIHNpemU6IGZpbGUuc3RhdC5zaXplIH0pO1xuICAgICAgaWYgKGkgJSAxMCA9PT0gOSkgYXdhaXQgbmV3IFByb21pc2UoKGRvbmUpID0+IHdpbmRvdy5zZXRUaW1lb3V0KGRvbmUsIDEwKSk7XG4gICAgfVxuICAgIGF3YWl0IHRoaXMuaGlzdG9yeS5kcm9wR29uZSh0aGlzLmFwcC52YXVsdC5nZXRNYXJrZG93bkZpbGVzKCkubWFwKChmKSA9PiBmLnBhdGgpKTtcbiAgfVxuXG4gIC8qKiBBIHRhYiB3aXRob3V0IGEgbm90ZSBsZWF2ZXMgdGhlIGxhc3Qgb25lIGluIHBsYWNlLiAqL1xuICBwcml2YXRlIGZvbGxvdyhmaWxlOiB1bmtub3duKTogdm9pZCB7XG4gICAgaWYgKCFpc05vdGUoZmlsZSkgfHwgZmlsZSA9PT0gdGhpcy5maWxlKSByZXR1cm47XG4gICAgdGhpcy5maWxlID0gZmlsZTtcbiAgICB0aGlzLmxpc3RpbmcgPSBudWxsO1xuICAgIHRoaXMuZXJyb3IgPSAnJztcbiAgICB0aGlzLmxpbWl0ID0gUEFHRTtcbiAgICB0aGlzLm9wZW4uY2xlYXIoKTtcbiAgICB2b2lkIHRoaXMucmVmcmVzaCgpO1xuICB9XG5cbiAgcHJpdmF0ZSB2aWV3cygpOiBIaXN0b3J5Vmlld1tdIHtcbiAgICByZXR1cm4gdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShWSUVXX1RZUEUpLmZsYXRNYXAoKGwpID0+IChsLnZpZXcgaW5zdGFuY2VvZiBIaXN0b3J5VmlldyA/IFtsLnZpZXddIDogW10pKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhdygpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IHZpZXcgb2YgdGhpcy52aWV3cygpKSB2aWV3LmRyYXcoKTtcbiAgfVxuXG4gIC8qKiBSZWFkcyB0aGUgbm90ZSdzIGxpc3QgYW5kIGl0cyBvcGVuIHJvd3MgYWdhaW4uIE5vdGhpbmcgaXMgcmVhZCB3aGlsZSBubyBwYW5lIGlzIG9wZW4uICovXG4gIGFzeW5jIHJlZnJlc2goKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCF0aGlzLnZpZXdzKCkubGVuZ3RoKSByZXR1cm47XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuZmlsZTtcbiAgICBjb25zdCByZWFkaW5nID0gKyt0aGlzLnJlYWRpbmdzO1xuICAgIGlmICghZmlsZSkgcmV0dXJuIHRoaXMuZHJhdygpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBsaXN0aW5nID0gYXdhaXQgdGhpcy5oaXN0b3J5Lmxpc3QoZmlsZS5wYXRoKTtcbiAgICAgIGNvbnN0IGxpbmVzID0gbmV3IE1hcDxzdHJpbmcsIERpZmZMaW5lW10gfCBzdHJpbmc+KCk7XG4gICAgICBmb3IgKGNvbnN0IGMgb2YgbGlzdGluZy5jaGFuZ2VzKSBpZiAodGhpcy5vcGVuLmhhcyhjLmlkKSkgbGluZXMuc2V0KGMuaWQsIGF3YWl0IHRoaXMucmVhZExpbmVzKGZpbGUucGF0aCwgYy5pZCkpO1xuICAgICAgaWYgKHJlYWRpbmcgIT09IHRoaXMucmVhZGluZ3MgfHwgZmlsZSAhPT0gdGhpcy5maWxlKSByZXR1cm47XG4gICAgICB0aGlzLmxpc3RpbmcgPSBsaXN0aW5nO1xuICAgICAgdGhpcy5lcnJvciA9ICcnO1xuICAgICAgZm9yIChjb25zdCBpZCBvZiBbLi4udGhpcy5vcGVuLmtleXMoKV0pIHtcbiAgICAgICAgaWYgKGxpbmVzLmhhcyhpZCkpIHRoaXMub3Blbi5zZXQoaWQsIGxpbmVzLmdldChpZCkhKTtcbiAgICAgICAgZWxzZSBpZiAoIWxpc3RpbmcuY2hhbmdlcy5zb21lKChjKSA9PiBjLmlkID09PSBpZCkpIHRoaXMub3Blbi5kZWxldGUoaWQpO1xuICAgICAgfVxuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGlmIChyZWFkaW5nICE9PSB0aGlzLnJlYWRpbmdzKSByZXR1cm47XG4gICAgICB0aGlzLmVycm9yID0gYFRoZSBoaXN0b3J5IGNvdWxkIG5vdCBiZSByZWFkOiAke21lc3NhZ2UoZSl9YDtcbiAgICB9XG4gICAgdGhpcy5kcmF3KCk7XG4gIH1cblxuICBwcml2YXRlIHJlYWRMaW5lcyhwYXRoOiBzdHJpbmcsIGlkOiBzdHJpbmcpOiBQcm9taXNlPERpZmZMaW5lW10gfCBzdHJpbmc+IHtcbiAgICByZXR1cm4gdGhpcy5oaXN0b3J5LmxpbmVzKHBhdGgsIGlkKS5jYXRjaCgoZTogdW5rbm93bikgPT4gYFRoZXNlIGxpbmVzIGNvdWxkIG5vdCBiZSByZWFkOiAke21lc3NhZ2UoZSl9YCk7XG4gIH1cblxuICBzdGF0ZSgpOiBSZXR1cm5UeXBlPEhpc3RvcnlIb3N0WydzdGF0ZSddPiB7XG4gICAgcmV0dXJuIHsgbm90ZTogISF0aGlzLmZpbGUsIGxpc3Rpbmc6IHRoaXMubGlzdGluZywgZXJyb3I6IHRoaXMuZXJyb3IsIGxpbWl0OiB0aGlzLmxpbWl0IH07XG4gIH1cblxuICBsaW5lc09mKGlkOiBzdHJpbmcpOiBEaWZmTGluZVtdIHwgc3RyaW5nIHwgbnVsbCB8IHVuZGVmaW5lZCB7XG4gICAgcmV0dXJuIHRoaXMub3Blbi5nZXQoaWQpO1xuICB9XG5cbiAgYXN5bmMgdG9nZ2xlKGlkOiBzdHJpbmcsIG9wZW46IGJvb2xlYW4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoIW9wZW4pIHtcbiAgICAgIHRoaXMub3Blbi5kZWxldGUoaWQpO1xuICAgICAgcmV0dXJuIHRoaXMuZHJhdygpO1xuICAgIH1cbiAgICBjb25zdCBmaWxlID0gdGhpcy5maWxlO1xuICAgIGlmICghZmlsZSkgcmV0dXJuO1xuICAgIHRoaXMub3Blbi5zZXQoaWQsIG51bGwpO1xuICAgIGNvbnN0IGxpbmVzID0gYXdhaXQgdGhpcy5yZWFkTGluZXMoZmlsZS5wYXRoLCBpZCk7XG4gICAgaWYgKGZpbGUgIT09IHRoaXMuZmlsZSB8fCAhdGhpcy5vcGVuLmhhcyhpZCkpIHJldHVybjtcbiAgICB0aGlzLm9wZW4uc2V0KGlkLCBsaW5lcyk7XG4gICAgdGhpcy5kcmF3KCk7XG4gIH1cblxuICBvcGVuYWJsZSgpOiBTZXQ8c3RyaW5nPiB7XG4gICAgcmV0dXJuIG9wZW5hYmxlKHRoaXMuYXBwKTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5TZXNzaW9uKHNlc3Npb246IFNlc3Npb24pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoYXdhaXQgb3BlblNlc3Npb24odGhpcy5hcHAsIHNlc3Npb24uaWQpKSByZXR1cm47XG4gICAgdWkubm90aWNlKGAke3Nlc3Npb24ubmFtZX0gaXMgbm8gbG9uZ2VyIGhlcmVgKTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgfVxuXG4gIHNob3dNb3JlKCk6IHZvaWQge1xuICAgIHRoaXMubGltaXQgKz0gUEFHRTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgfVxuXG4gIGFzeW5jIGdvQmFjayhjaGFuZ2U6IENoYW5nZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGZpbGUgPSB0aGlzLmZpbGU7XG4gICAgaWYgKCFmaWxlIHx8IHRoaXMuZ29pbmcpIHJldHVybjtcbiAgICB0aGlzLmdvaW5nID0gdHJ1ZTtcbiAgICB0cnkge1xuICAgICAgY29uc3Qgd2VudCA9IGF3YWl0IHRoaXMuaGlzdG9yeS5nb0JhY2soZmlsZS5wYXRoLCBjaGFuZ2UuaWQpO1xuICAgICAgdWkubm90aWNlKHdlbnQgPyBgJHtmaWxlLmJhc2VuYW1lfSBpcyBiYWNrIHRvIGJlZm9yZSAke2Nsb2NrKGNoYW5nZS5hdCl9YCA6IGAke2ZpbGUuYmFzZW5hbWV9IGFscmVhZHkgcmVhZHMgYXMgaXQgZGlkIGJlZm9yZSAke2Nsb2NrKGNoYW5nZS5hdCl9YCk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgdWkubm90aWNlKGBDb3VsZCBub3QgZ28gYmFjazogJHttZXNzYWdlKGUpfWAsIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgICB9IGZpbmFsbHkge1xuICAgICAgdGhpcy5nb2luZyA9IGZhbHNlO1xuICAgIH1cbiAgfVxuXG4gIC8qKiBUaGUgcGFuZSBzaG93cyB0aGUgbm90ZSB5b3UgYXJlIGluLCBzbyBhIG5vdGUgcGlja2VkIGluIHRoZSBmaWxlIGxpc3QgaXMgb3BlbmVkIGZpcnN0LiAqL1xuICBwcml2YXRlIGFzeW5jIG9wZW5Gb3IoZmlsZTogVEZpbGUpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5hcHAud29ya3NwYWNlLmdldEFjdGl2ZUZpbGUoKSAhPT0gZmlsZSkgYXdhaXQgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYWYoZmFsc2UpLm9wZW5GaWxlKGZpbGUpO1xuICAgIHRoaXMuZm9sbG93KGZpbGUpO1xuICAgIGF3YWl0IHRoaXMub3BlblZpZXcoKTtcbiAgfVxuXG4gIGFzeW5jIG9wZW5WaWV3KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMuYXBwLndvcmtzcGFjZS5lbnN1cmVTaWRlTGVhZihWSUVXX1RZUEUsICdyaWdodCcsIHsgYWN0aXZlOiB0cnVlLCByZXZlYWw6IHRydWUgfSk7XG4gICAgYXdhaXQgdGhpcy5yZWZyZXNoKCk7XG4gIH1cbn1cbiIsICIvLyBXaGF0IGNoYW5nZWQgYmV0d2VlbiB0d28gdGV4dHMsIGxpbmUgYnkgbGluZS4gUHVyZS5cbmltcG9ydCB0eXBlIHsgRGlmZkxpbmUgfSBmcm9tICdoZWxlbml0ZSc7XG5cbi8qKiBQYXN0IHRoaXMgbWFueSBlZGl0cyB0aGUgY2hhbmdlZCBtaWRkbGUgaXMgc2hvd24gYXMgb25lIGJsb2NrIHRoYXQgd2VudCBhbmQgb25lIHRoYXQgY2FtZSwgdG8ga2VlcCBpdCBxdWljay4gKi9cbmNvbnN0IE1BWF9FRElUUyA9IDIwMDA7XG5cbi8qKiBMaW5lIGVuZHMgYXJlIG5vdCBwYXJ0IG9mIGEgbGluZTogYSBub3RlIHdyaXR0ZW4gd2l0aCBvdGhlciBsaW5lIGVuZHMgaGFzIG5vdCBjaGFuZ2VkIHRvIHRoZSByZWFkZXIuICovXG5leHBvcnQgY29uc3QgcGxhaW4gPSAodGV4dDogc3RyaW5nKTogc3RyaW5nID0+IHRleHQucmVwbGFjZSgvXFxyXFxuPy9nLCAnXFxuJyk7XG5leHBvcnQgY29uc3Qgc2FtZVRleHQgPSAoYTogc3RyaW5nLCBiOiBzdHJpbmcpOiBib29sZWFuID0+IGEgPT09IGIgfHwgcGxhaW4oYSkgPT09IHBsYWluKGIpO1xuXG50eXBlIExpbmUgPSBFeGNsdWRlPERpZmZMaW5lLCB7IGtpbmQ6ICdnYXAnIH0+O1xuXG4vKiogVGhlIHNob3J0ZXN0IGVkaXQgZnJvbSBgYWAgdG8gYGJgIChNeWVycyksIG9yIG51bGwgd2hlbiBpdCB0YWtlcyBtb3JlIHRoYW4gYG1heGAgZWRpdHMuICovXG5mdW5jdGlvbiBlZGl0cyhhOiByZWFkb25seSBzdHJpbmdbXSwgYjogcmVhZG9ubHkgc3RyaW5nW10sIG1heDogbnVtYmVyKTogTGluZVtdIHwgbnVsbCB7XG4gIGNvbnN0IG4gPSBhLmxlbmd0aDtcbiAgY29uc3QgbSA9IGIubGVuZ3RoO1xuICBjb25zdCBtb3N0ID0gTWF0aC5taW4obiArIG0sIG1heCk7XG4gIGNvbnN0IGF0ID0gbmV3IEludDMyQXJyYXkoMiAqIG1vc3QgKyAzKTtcbiAgY29uc3QgbWlkID0gbW9zdCArIDE7XG4gIGNvbnN0IHRyYWNlOiBJbnQzMkFycmF5W10gPSBbXTtcbiAgbGV0IGZvdW5kID0gLTE7XG4gIGZvciAobGV0IGQgPSAwOyBkIDw9IG1vc3QgJiYgZm91bmQgPCAwOyBkKyspIHtcbiAgICB0cmFjZS5wdXNoKGF0LnNsaWNlKG1pZCAtIGQgLSAxLCBtaWQgKyBkICsgMikpO1xuICAgIGZvciAobGV0IGsgPSAtZDsgayA8PSBkOyBrICs9IDIpIHtcbiAgICAgIGxldCB4ID0gayA9PT0gLWQgfHwgKGsgIT09IGQgJiYgYXRbbWlkICsgayAtIDFdISA8IGF0W21pZCArIGsgKyAxXSEpID8gYXRbbWlkICsgayArIDFdISA6IGF0W21pZCArIGsgLSAxXSEgKyAxO1xuICAgICAgd2hpbGUgKHggPCBuICYmIHggLSBrIDwgbSAmJiBhW3hdID09PSBiW3ggLSBrXSkgeCsrO1xuICAgICAgYXRbbWlkICsga10gPSB4O1xuICAgICAgaWYgKHggPj0gbiAmJiB4IC0gayA+PSBtKSB7XG4gICAgICAgIGZvdW5kID0gZDtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgfVxuICB9XG4gIGlmIChmb3VuZCA8IDApIHJldHVybiBudWxsO1xuICBjb25zdCBvdXQ6IExpbmVbXSA9IFtdO1xuICBsZXQgeCA9IG47XG4gIGxldCB5ID0gbTtcbiAgZm9yIChsZXQgZCA9IGZvdW5kOyBkID49IDA7IGQtLSkge1xuICAgIGNvbnN0IHJvdyA9IHRyYWNlW2RdITtcbiAgICBjb25zdCB2ID0gKGs6IG51bWJlcikgPT4gcm93W2sgKyBkICsgMV0hO1xuICAgIGNvbnN0IGsgPSB4IC0geTtcbiAgICBjb25zdCBkb3duID0gayA9PT0gLWQgfHwgKGsgIT09IGQgJiYgdihrIC0gMSkgPCB2KGsgKyAxKSk7XG4gICAgY29uc3QgZnJvbUsgPSBkb3duID8gayArIDEgOiBrIC0gMTtcbiAgICBjb25zdCBmcm9tWCA9IGQgPT09IDAgPyAwIDogdihmcm9tSyk7XG4gICAgY29uc3QgZnJvbVkgPSBkID09PSAwID8gMCA6IGZyb21YIC0gZnJvbUs7XG4gICAgd2hpbGUgKHggPiBmcm9tWCAmJiB5ID4gZnJvbVkpIHtcbiAgICAgIG91dC5wdXNoKHsga2luZDogJ3NhbWUnLCB0ZXh0OiBhWy0teF0hIH0pO1xuICAgICAgeS0tO1xuICAgIH1cbiAgICBpZiAoZCA+IDApIG91dC5wdXNoKGRvd24gPyB7IGtpbmQ6ICdhZGRlZCcsIHRleHQ6IGJbLS15XSEgfSA6IHsga2luZDogJ3JlbW92ZWQnLCB0ZXh0OiBhWy0teF0hIH0pO1xuICB9XG4gIHJldHVybiBvdXQucmV2ZXJzZSgpO1xufVxuXG4vKiogSW4gYSBydW4gb2YgY2hhbmdlcywgd2hhdCB3ZW50IGNvbWVzIGJlZm9yZSB3aGF0IGNhbWUuICovXG5mdW5jdGlvbiBncm91cGVkKGxpbmVzOiBMaW5lW10pOiBMaW5lW10ge1xuICBjb25zdCBvdXQ6IExpbmVbXSA9IFtdO1xuICBsZXQgY2FtZTogTGluZVtdID0gW107XG4gIGZvciAoY29uc3QgbGluZSBvZiBsaW5lcykge1xuICAgIGlmIChsaW5lLmtpbmQgPT09ICdhZGRlZCcpIGNhbWUucHVzaChsaW5lKTtcbiAgICBlbHNlIHtcbiAgICAgIGlmIChsaW5lLmtpbmQgPT09ICdzYW1lJykge1xuICAgICAgICBvdXQucHVzaCguLi5jYW1lKTtcbiAgICAgICAgY2FtZSA9IFtdO1xuICAgICAgfVxuICAgICAgb3V0LnB1c2gobGluZSk7XG4gICAgfVxuICB9XG4gIHJldHVybiBbLi4ub3V0LCAuLi5jYW1lXTtcbn1cblxuLyoqIEV2ZXJ5IGxpbmUgb2YgYm90aCB0ZXh0cy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjb21wYXJlKGJlZm9yZTogc3RyaW5nLCBhZnRlcjogc3RyaW5nKTogTGluZVtdIHtcbiAgLy8gQW4gZW1wdHkgbm90ZSBoYXMgbm8gbGluZXMsIHJhdGhlciB0aGFuIG9uZSBlbXB0eSBvbmUsIGFuZCB0aGUgbGFzdCBsaW5lJ3MgZW5kIGlzIG5vdCBvbmUgbW9yZSBsaW5lLCB1bmxlc3MgaXQgaXNcbiAgLy8gYWxsIHRoYXQgY2hhbmdlZC5cbiAgY29uc3Qgc3BsaXQgPSAodGV4dDogc3RyaW5nKSA9PiAodGV4dCA9PT0gJycgPyBbXSA6IHRleHQuc3BsaXQoJ1xcbicpKTtcbiAgbGV0IFtvbGQsIG5vd10gPSBbcGxhaW4oYmVmb3JlKSwgcGxhaW4oYWZ0ZXIpXTtcbiAgY29uc3QgZW5kZWQgPSBbb2xkLCBub3ddLm1hcCgodGV4dCkgPT4gdGV4dC5yZXBsYWNlKC9cXG4kLywgJycpKSBhcyBbc3RyaW5nLCBzdHJpbmddO1xuICBpZiAoZW5kZWRbMF0gIT09IGVuZGVkWzFdKSBbb2xkLCBub3ddID0gZW5kZWQ7XG4gIGNvbnN0IGEgPSBzcGxpdChvbGQpO1xuICBjb25zdCBiID0gc3BsaXQobm93KTtcbiAgbGV0IGhlYWQgPSAwO1xuICB3aGlsZSAoaGVhZCA8IGEubGVuZ3RoICYmIGhlYWQgPCBiLmxlbmd0aCAmJiBhW2hlYWRdID09PSBiW2hlYWRdKSBoZWFkKys7XG4gIGxldCB0YWlsID0gMDtcbiAgd2hpbGUgKHRhaWwgPCBhLmxlbmd0aCAtIGhlYWQgJiYgdGFpbCA8IGIubGVuZ3RoIC0gaGVhZCAmJiBhW2EubGVuZ3RoIC0gMSAtIHRhaWxdID09PSBiW2IubGVuZ3RoIC0gMSAtIHRhaWxdKSB0YWlsKys7XG4gIGNvbnN0IHNhbWUgPSAodGV4dHM6IHN0cmluZ1tdKTogTGluZVtdID0+IHRleHRzLm1hcCgodGV4dCkgPT4gKHsga2luZDogJ3NhbWUnLCB0ZXh0IH0pKTtcbiAgY29uc3Qgd2VudCA9IGEuc2xpY2UoaGVhZCwgYS5sZW5ndGggLSB0YWlsKTtcbiAgY29uc3QgY2FtZSA9IGIuc2xpY2UoaGVhZCwgYi5sZW5ndGggLSB0YWlsKTtcbiAgY29uc3QgbWlkZGxlID0gZWRpdHMod2VudCwgY2FtZSwgTUFYX0VESVRTKSA/PyBbLi4ud2VudC5tYXAoKHRleHQpOiBMaW5lID0+ICh7IGtpbmQ6ICdyZW1vdmVkJywgdGV4dCB9KSksIC4uLmNhbWUubWFwKCh0ZXh0KTogTGluZSA9PiAoeyBraW5kOiAnYWRkZWQnLCB0ZXh0IH0pKV07XG4gIHJldHVybiBbLi4uc2FtZShhLnNsaWNlKDAsIGhlYWQpKSwgLi4uZ3JvdXBlZChtaWRkbGUpLCAuLi5zYW1lKGEuc2xpY2UoYS5sZW5ndGggLSB0YWlsKSldO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY291bnRzKGxpbmVzOiByZWFkb25seSBEaWZmTGluZVtdKTogeyBhZGRlZDogbnVtYmVyOyByZW1vdmVkOiBudW1iZXIgfSB7XG4gIGxldCBhZGRlZCA9IDA7XG4gIGxldCByZW1vdmVkID0gMDtcbiAgZm9yIChjb25zdCBsIG9mIGxpbmVzKSB7XG4gICAgaWYgKGwua2luZCA9PT0gJ2FkZGVkJykgYWRkZWQrKztcbiAgICBlbHNlIGlmIChsLmtpbmQgPT09ICdyZW1vdmVkJykgcmVtb3ZlZCsrO1xuICB9XG4gIHJldHVybiB7IGFkZGVkLCByZW1vdmVkIH07XG59XG5cbi8qKiBPbmx5IHRoZSBjaGFuZ2VzIGFuZCBgYXJvdW5kYCBsaW5lcyBiZXNpZGUgZWFjaDsgdGhlIHJlc3QgaXMgdG9sZCBhcyBhIG51bWJlciBvZiBsaW5lcy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBuZWFyQ2hhbmdlcyhsaW5lczogcmVhZG9ubHkgTGluZVtdLCBhcm91bmQgPSAyKTogRGlmZkxpbmVbXSB7XG4gIGNvbnN0IGtlZXAgPSBuZXcgVWludDhBcnJheShsaW5lcy5sZW5ndGgpO1xuICBsaW5lcy5mb3JFYWNoKChsLCBpKSA9PiB7XG4gICAgaWYgKGwua2luZCAhPT0gJ3NhbWUnKSBrZWVwLmZpbGwoMSwgTWF0aC5tYXgoMCwgaSAtIGFyb3VuZCksIGkgKyBhcm91bmQgKyAxKTtcbiAgfSk7XG4gIGNvbnN0IG91dDogRGlmZkxpbmVbXSA9IFtdO1xuICBsZXQgbGVmdCA9IDA7XG4gIGNvbnN0IGdhcCA9ICgpID0+IHtcbiAgICBpZiAobGVmdCkgb3V0LnB1c2goeyBraW5kOiAnZ2FwJywgY291bnQ6IGxlZnQgfSk7XG4gICAgbGVmdCA9IDA7XG4gIH07XG4gIGxpbmVzLmZvckVhY2goKGwsIGkpID0+IHtcbiAgICBpZiAoIWtlZXBbaV0pIHJldHVybiB2b2lkIGxlZnQrKztcbiAgICBnYXAoKTtcbiAgICBvdXQucHVzaChsKTtcbiAgfSk7XG4gIGdhcCgpO1xuICByZXR1cm4gb3V0O1xufVxuXG4vKiogXCIxIGFkZGVkLCAyIHJlbW92ZWRcIi4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzdW1tYXJ5KGM6IHsgYWRkZWQ6IG51bWJlcjsgcmVtb3ZlZDogbnVtYmVyIH0pOiBzdHJpbmcge1xuICByZXR1cm4gW2MuYWRkZWQgJiYgYCR7Yy5hZGRlZH0gYWRkZWRgLCBjLnJlbW92ZWQgJiYgYCR7Yy5yZW1vdmVkfSByZW1vdmVkYF0uZmlsdGVyKEJvb2xlYW4pLmpvaW4oJywgJyk7XG59XG4iLCAiLy8gV2hhdCBpcyBrZXB0LCB3aGF0IGNvdW50cyBhcyB5b3VycywgYW5kIGhvdyB0aGUgcm93cyBhcmUgZ3JvdXBlZC4gUHVyZS5cbmltcG9ydCB7IHBsYWluIH0gZnJvbSAnLi9saW5lcyc7XG5cbmNvbnN0IE1JTlVURSA9IDYwXzAwMDtcbi8qKiBZb3VyIHR5cGluZyBpcyBvbmUgY2hhbmdlIHVudGlsIHlvdSBzdG9wIGZvciB0aGlzIGxvbmcuICovXG5leHBvcnQgY29uc3QgUEFVU0UgPSA1ICogTUlOVVRFO1xuZXhwb3J0IGNvbnN0IEtFUFQgPSAzMCAqIDI0ICogNjAgKiBNSU5VVEU7XG5leHBvcnQgY29uc3QgTUFYX1NJWkUgPSAxMDI0ICogMTAyNDtcblxuZXhwb3J0IHR5cGUgQnkgPSAneW91JyB8ICdvdXRzaWRlJyB8ICdiYWNrJztcbmV4cG9ydCB0eXBlIFNraXBwZWQgPSAnc2Vzc2lvbicgfCAnbGFyZ2UnO1xuXG4vKiogSGVsZW5pdGUgd3JpdGVzIGEgc2Vzc2lvbidzIG5vdGUgYWxsIGRheSwgc28gaXRzIGNoYW5nZXMgYXJlIG5vdCBrZXB0LiBSZWFkIGZyb20gdGhlIHRleHQ6IHRoZSBjYWNoZSBtYXkgYmUgYmVoaW5kIGl0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzU2Vzc2lvbih0ZXh0OiBzdHJpbmcpOiBib29sZWFuIHtcbiAgY29uc3QgcHJvcHMgPSAvXlxcdUZFRkY/LS0tWyBcXHRdKlxccj9cXG4oW1xcc1xcU10qPylcXHI/XFxuLS0tWyBcXHRdKig/Olxccj9cXG58JCkvLmV4ZWModGV4dCk/LlsxXTtcbiAgcmV0dXJuICEhcHJvcHMgJiYgL15oZWxlbml0ZTpbIFxcdF0qKFtcIiddPylzZXNzaW9uXFwxWyBcXHRdKlxccj8kL20udGVzdChwcm9wcyk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBza2lwcGVkKHRleHQ6IHN0cmluZyk6IFNraXBwZWQgfCBudWxsIHtcbiAgaWYgKEJ1ZmZlci5ieXRlTGVuZ3RoKHRleHQsICd1dGY4JykgPiBNQVhfU0laRSkgcmV0dXJuICdsYXJnZSc7XG4gIHJldHVybiBpc1Nlc3Npb24odGV4dCkgPyAnc2Vzc2lvbicgOiBudWxsO1xufVxuXG5jb25zdCBCT1ggPSAvXihcXHMqKD86Wy0qK118XFxkK1suKV0pXFxzK1xcWykoLikoXFxdKS87XG5cbi8qKiBUcnVlIHdoZW4gYWxsIHRoYXQgZGlmZmVycyBpcyBvbmUgYm94LCB0aWNrZWQgb3IgY2xlYXJlZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpc1RpY2soYmVmb3JlOiBzdHJpbmcsIGFmdGVyOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgY29uc3QgYSA9IHBsYWluKGJlZm9yZSkuc3BsaXQoJ1xcbicpO1xuICBjb25zdCBiID0gcGxhaW4oYWZ0ZXIpLnNwbGl0KCdcXG4nKTtcbiAgaWYgKGEubGVuZ3RoICE9PSBiLmxlbmd0aCkgcmV0dXJuIGZhbHNlO1xuICBjb25zdCBjaGFuZ2VkID0gYS5mbGF0TWFwKChsaW5lLCBpKSA9PiAobGluZSA9PT0gYltpXSA/IFtdIDogW2ldKSk7XG4gIGlmIChjaGFuZ2VkLmxlbmd0aCAhPT0gMSkgcmV0dXJuIGZhbHNlO1xuICBjb25zdCBpID0gY2hhbmdlZFswXSE7XG4gIHJldHVybiBCT1gudGVzdChhW2ldISkgJiYgQk9YLnRlc3QoYltpXSEpICYmIGFbaV0hLnJlcGxhY2UoQk9YLCAnJDEkMycpID09PSBiW2ldIS5yZXBsYWNlKEJPWCwgJyQxJDMnKTtcbn1cblxuY29uc3QgZGF5U3RhcnQgPSAodGltZTogbnVtYmVyKTogbnVtYmVyID0+IG5ldyBEYXRlKHRpbWUpLnNldEhvdXJzKDAsIDAsIDAsIDApO1xuXG5leHBvcnQgZnVuY3Rpb24gZGF5TmFtZSh0aW1lOiBudW1iZXIsIG5vdzogbnVtYmVyKTogc3RyaW5nIHtcbiAgY29uc3QgZGF5ID0gZGF5U3RhcnQodGltZSk7XG4gIGlmIChkYXkgPT09IGRheVN0YXJ0KG5vdykpIHJldHVybiAnVG9kYXknO1xuICBjb25zdCB5ZXN0ZXJkYXkgPSBuZXcgRGF0ZShub3cpO1xuICB5ZXN0ZXJkYXkuc2V0RGF0ZSh5ZXN0ZXJkYXkuZ2V0RGF0ZSgpIC0gMSk7XG4gIGlmIChkYXkgPT09IGRheVN0YXJ0KHllc3RlcmRheS5nZXRUaW1lKCkpKSByZXR1cm4gJ1llc3RlcmRheSc7XG4gIGNvbnN0IHllYXIgPSBuZXcgRGF0ZSh0aW1lKS5nZXRGdWxsWWVhcigpID09PSBuZXcgRGF0ZShub3cpLmdldEZ1bGxZZWFyKCkgPyB1bmRlZmluZWQgOiAnbnVtZXJpYyc7XG4gIHJldHVybiBuZXcgRGF0ZSh0aW1lKS50b0xvY2FsZURhdGVTdHJpbmcodW5kZWZpbmVkLCB7IHdlZWtkYXk6ICdsb25nJywgZGF5OiAnbnVtZXJpYycsIG1vbnRoOiAnbG9uZycsIHllYXIgfSk7XG59XG5cbmV4cG9ydCBjb25zdCBjbG9jayA9ICh0aW1lOiBudW1iZXIpOiBzdHJpbmcgPT4gbmV3IERhdGUodGltZSkudG9Mb2NhbGVUaW1lU3RyaW5nKHVuZGVmaW5lZCwgeyB0aW1lU3R5bGU6ICdzaG9ydCcgfSk7XG5cbi8qKiBOZXdlc3QgZmlyc3QsIHVuZGVyIHRoZSBkYXkgZWFjaCB3YXMgbWFkZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBieURheTxUIGV4dGVuZHMgeyBhdDogbnVtYmVyIH0+KGNoYW5nZXM6IHJlYWRvbmx5IFRbXSwgbm93OiBudW1iZXIpOiB7IGRheTogc3RyaW5nOyBjaGFuZ2VzOiBUW10gfVtdIHtcbiAgY29uc3Qgb3V0OiB7IHN0YXJ0OiBudW1iZXI7IGRheTogc3RyaW5nOyBjaGFuZ2VzOiBUW10gfVtdID0gW107XG4gIGZvciAoY29uc3QgYyBvZiBbLi4uY2hhbmdlc10ucmV2ZXJzZSgpKSB7XG4gICAgY29uc3Qgc3RhcnQgPSBkYXlTdGFydChjLmF0KTtcbiAgICBjb25zdCBsYXN0ID0gb3V0LmF0KC0xKTtcbiAgICBpZiAobGFzdD8uc3RhcnQgPT09IHN0YXJ0KSBsYXN0LmNoYW5nZXMucHVzaChjKTtcbiAgICBlbHNlIG91dC5wdXNoKHsgc3RhcnQsIGRheTogZGF5TmFtZShjLmF0LCBub3cpLCBjaGFuZ2VzOiBbY10gfSk7XG4gIH1cbiAgcmV0dXJuIG91dDtcbn1cbiIsICIvLyBSZWNvcmRzIGNoYW5nZXMgaW4gdGhlIG9yZGVyIHRoZXkgaGFwcGVuZWQsIG9uZSBhdCBhIHRpbWUsIGFuZCB0YWtlcyBhIG5vdGUgYmFjayB0byBhbiBlYXJsaWVyIHRleHQuXG5pbXBvcnQgdHlwZSB7IERpZmZMaW5lIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgY29tcGFyZSwgbmVhckNoYW5nZXMgfSBmcm9tICcuL2xpbmVzJztcbmltcG9ydCB7IE1BWF9TSVpFLCBpc1RpY2ssIHNraXBwZWQsIHR5cGUgQnksIHR5cGUgU2tpcHBlZCB9IGZyb20gJy4vcnVsZXMnO1xuaW1wb3J0IHR5cGUgeyBDaGFuZ2UsIEhpc3RvcnlTdG9yZSwgU2Vzc2lvbiwgU3RhdCB9IGZyb20gJy4vc3RvcmUnO1xuXG4vKiogVGhlIG5vdGVzIHRoZW1zZWx2ZXMuICovXG5leHBvcnQgaW50ZXJmYWNlIE5vdGVzIHtcbiAgcmVhZChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz47XG4gIC8qKiBTYXZlcyB3aGF0IGlzIHR5cGVkIGluIHRoZSBub3RlJ3MgZWRpdG9ycyBhbmQgbm90IHNhdmVkIHlldC4gVGhyb3dzIHdoZW4gaXQgY291bGQgbm90LiAqL1xuICBzYXZlVHlwaW5nKHBhdGg6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBXcml0ZXMgYHRleHRgIG9ubHkgaWYgdGhlIG5vdGUgc3RpbGwgcmVhZHMgYGV4cGVjdGVkYCBhbmQgbm90aGluZyB1bnNhdmVkIGlzIHR5cGVkIGluIGl0LiBSZXR1cm5zIHdoZXRoZXIgaXQgZGlkLiAqL1xuICByZXBsYWNlKHBhdGg6IHN0cmluZywgZXhwZWN0ZWQ6IHN0cmluZywgdGV4dDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTZWVuIHtcbiAgcGF0aDogc3RyaW5nO1xuICBzdGF0PzogU3RhdDtcbiAgdGV4dDogUHJvbWlzZTxzdHJpbmc+O1xuICAvKiogQSB2aWV3IG9mIHRoZSBub3RlIHdhcyBzYXZpbmcgaXQuICovXG4gIHNhdmluZzogYm9vbGVhbjtcbiAgLyoqIEEgYm94IHdhcyB0aWNrZWQgaW4gcmVhZGluZyB2aWV3IGEgbW9tZW50IGFnbzogdGhhdCBpcyB3cml0dGVuIGJ5IHRoZSB2YXVsdCwgbm90IGJ5IGEgdmlldy4gKi9cbiAgdGlja2VkOiBib29sZWFuO1xuICAvKiogVGV4dHMgdHlwZWQgaW4gdGhlIG5vdGUncyBvdGhlciBlZGl0b3JzIGFuZCBub3Qgc2F2ZWQsIHdoaWNoIHRoaXMgY2hhbmdlIGlzIGFib3V0IHRvIHJlcGxhY2Ugb24gc2NyZWVuLiAqL1xuICB0eXBlZDogc3RyaW5nW107XG59XG5cbi8qKiBUZWxscyB3aGljaCBzZXNzaW9uIHdyb3RlIGEgbm90ZSBhdCB0aGVzZSB0aW1lczsgbnVsbCB3aGVuIHRoYXQgaXMgbm90IGNlcnRhaW4uIGB0aW1lc2AgbWF5IGdyb3cgd2hpbGUgaXQgbG9va3MuICovXG5leHBvcnQgdHlwZSBXaG8gPSAocGF0aDogc3RyaW5nLCB0aW1lczogcmVhZG9ubHkgbnVtYmVyW10pID0+IFByb21pc2U8U2Vzc2lvbiB8IG51bGw+O1xuXG5leHBvcnQgaW50ZXJmYWNlIExpc3Rpbmcge1xuICBjaGFuZ2VzOiBDaGFuZ2VbXTtcbiAgc2tpcHBlZDogU2tpcHBlZCB8IG51bGw7XG59XG5cbmNvbnN0IFRSSUVTID0gNTtcbmNvbnN0IHdhaXQgPSAobXM6IG51bWJlcikgPT4gbmV3IFByb21pc2U8dm9pZD4oKGRvbmUpID0+IHNldFRpbWVvdXQoZG9uZSwgbXMpKTtcblxuZXhwb3J0IGNsYXNzIEhpc3Rvcnkge1xuICBwcml2YXRlIHRhaWw6IFByb21pc2U8dW5rbm93bj4gPSBQcm9taXNlLnJlc29sdmUoKTtcbiAgLyoqIFRoZSB0ZXh0IGEgbm90ZSBpcyBiZWluZyB0YWtlbiBiYWNrIHRvLCBzbyBpdHMgY2hhbmdlIGlzIHRvbGQgZnJvbSBvbmUgZnJvbSBvdXRzaWRlLiAqL1xuICBwcml2YXRlIGdvaW5nVG8gPSBuZXcgTWFwPHN0cmluZywgc3RyaW5nPigpO1xuXG4gIC8qKiBDaGFuZ2VzIHdob3NlIHNlc3Npb24gaXMgYmVpbmcgbG9va2VkIHVwLCB3aXRoIHRoZSB0aW1lcyB0aGUgbm90ZSB3YXMgd3JpdHRlbi4gKi9cbiAgcHJpdmF0ZSBhc2tpbmcgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyW10+KCk7XG5cbiAgY29uc3RydWN0b3IocHJpdmF0ZSBzdG9yZTogSGlzdG9yeVN0b3JlLCBwcml2YXRlIG5vdGVzOiBOb3RlcywgcHJpdmF0ZSBjaGFuZ2VkOiAocGF0aDogc3RyaW5nKSA9PiB2b2lkLCBwcml2YXRlIG5vdzogKCkgPT4gbnVtYmVyID0gRGF0ZS5ub3csIHByaXZhdGUgc2V0dGxlID0gNDAwLCBwcml2YXRlIHdobz86IFdobykge31cblxuICAvKiogUnVucyBhZnRlciBldmVyeXRoaW5nIGFza2VkIGZvciBiZWZvcmUgaXQuICovXG4gIHByaXZhdGUgbmV4dDxUPihqb2I6ICgpID0+IFByb21pc2U8VD4pOiBQcm9taXNlPFQ+IHtcbiAgICBjb25zdCBydW4gPSB0aGlzLnRhaWwudGhlbihqb2IpO1xuICAgIHRoaXMudGFpbCA9IHJ1bi5jYXRjaCgoKSA9PiB1bmRlZmluZWQpO1xuICAgIHJldHVybiBydW47XG4gIH1cblxuICBwcml2YXRlIGZhaWxlZCA9IChwYXRoOiBzdHJpbmcpID0+IChlOiB1bmtub3duKSA9PiBjb25zb2xlLmVycm9yKGBbbm90ZS1oaXN0b3J5XSBhIGNoYW5nZSB0byAke3BhdGh9IGNvdWxkIG5vdCBiZSBrZXB0YCwgZSk7XG5cbiAgLyoqIFRoZSBub3RlIHdhcyBjaGFuZ2VkLiAqL1xuICBzYXcobzogU2Vlbik6IFByb21pc2U8dm9pZD4ge1xuICAgIG8udGV4dC5jYXRjaCgoKSA9PiB1bmRlZmluZWQpO1xuICAgIHJldHVybiB0aGlzLm5leHQoYXN5bmMgKCkgPT4ge1xuICAgICAgbGV0IHRleHQgPSBhd2FpdCBvLnRleHQ7XG4gICAgICBjb25zdCBoZWFkID0gYXdhaXQgdGhpcy5oZWFkVGV4dChvLnBhdGgpO1xuICAgICAgLy8gQW5vdGhlciBwcm9ncmFtIGVtcHRpZXMgYSBmaWxlIGJlZm9yZSBpdCBmaWxscyBpdDogbG9vayBhZ2FpbiBiZWZvcmUgc2F5aW5nIGV2ZXJ5dGhpbmcgd2VudC5cbiAgICAgIGlmICghdGV4dCAmJiBoZWFkICYmICFvLnNhdmluZykge1xuICAgICAgICBhd2FpdCB3YWl0KHRoaXMuc2V0dGxlKTtcbiAgICAgICAgdGV4dCA9IGF3YWl0IHRoaXMubm90ZXMucmVhZChvLnBhdGgpO1xuICAgICAgfVxuICAgICAgbGV0IGFueSA9IGZhbHNlO1xuICAgICAgZm9yIChjb25zdCB0eXBlZCBvZiBvLnR5cGVkKSBpZiAodHlwZWQgIT09IHRleHQgJiYgIXNraXBwZWQodHlwZWQpKSBhbnkgPSAoYXdhaXQgdGhpcy5zdG9yZS5yZWNvcmQoby5wYXRoLCB0eXBlZCwgJ3lvdScsIHsgbm93OiB0aGlzLm5vdygpIH0pKSB8fCBhbnk7XG4gICAgICBjb25zdCBieSA9IHRoaXMuc291cmNlKG8sIGhlYWQsIHRleHQpO1xuICAgICAgY29uc3QgcmVjb3JkZWQgPSAhc2tpcHBlZCh0ZXh0KSAmJiAoYXdhaXQgdGhpcy5zdG9yZS5yZWNvcmQoby5wYXRoLCB0ZXh0LCBieSwgeyBub3c6IHRoaXMubm93KCksIHN0YXQ6IG8uc3RhdCB9KSk7XG4gICAgICBpZiAocmVjb3JkZWQgfHwgYW55KSB0aGlzLmNoYW5nZWQoby5wYXRoKTtcbiAgICAgIGlmIChieSA9PT0gJ291dHNpZGUnICYmIG8uc3RhdCkgYXdhaXQgdGhpcy5hc2soby5wYXRoLCBvLnN0YXQubXRpbWUsIHJlY29yZGVkKTtcbiAgICB9KS5jYXRjaCh0aGlzLmZhaWxlZChvLnBhdGgpKTtcbiAgfVxuXG4gIC8qKiBMb29rcyB1cCB0aGUgc2Vzc2lvbiBiZWhpbmQgdGhlIGNoYW5nZSBqdXN0IHJlY29yZGVkLCB3aXRob3V0IGhvbGRpbmcgdXAgd2hhdCBjb21lcyBuZXh0LiAqL1xuICBwcml2YXRlIGFzeW5jIGFzayhwYXRoOiBzdHJpbmcsIHRpbWU6IG51bWJlciwgcmVjb3JkZWQ6IGJvb2xlYW4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICAvLyBXcml0dGVuIGFnYWluIHdpdGggbm90aGluZyBuZXcgdG8gc2VlOiB0aGUgdGV4dCBvZiB0aGUgY2hhbmdlIG1heSBiZSBmcm9tIGVpdGhlciB3cml0ZS5cbiAgICBpZiAoIXJlY29yZGVkKSByZXR1cm4gdm9pZCB0aGlzLmFza2luZy5nZXQocGF0aCk/LnB1c2godGltZSk7XG4gICAgY29uc3QgY2hhbmdlID0gKGF3YWl0IHRoaXMuc3RvcmUucmVhZChwYXRoKSk/LmNoYW5nZXMuYXQoLTEpO1xuICAgIGlmICghdGhpcy53aG8gfHwgIWNoYW5nZSkgcmV0dXJuO1xuICAgIGNvbnN0IHRpbWVzID0gW3RpbWVdO1xuICAgIHRoaXMuYXNraW5nLnNldChwYXRoLCB0aW1lcyk7XG4gICAgdm9pZCB0aGlzLndobyhwYXRoLCB0aW1lcylcbiAgICAgIC50aGVuKChzZXNzaW9uKSA9PiBzZXNzaW9uICYmIHRoaXMubmV4dCgoKSA9PiB0aGlzLnN0b3JlLm5hbWUocGF0aCwgY2hhbmdlLmlkLCBzZXNzaW9uLCB0aGlzLm5vdygpKSkudGhlbigoa2VwdCkgPT4ga2VwdCAmJiB0aGlzLmNoYW5nZWQocGF0aCkpKVxuICAgICAgLmNhdGNoKChlOiB1bmtub3duKSA9PiBjb25zb2xlLmVycm9yKGBbbm90ZS1oaXN0b3J5XSB0aGUgc2Vzc2lvbiBiZWhpbmQgYSBjaGFuZ2UgdG8gJHtwYXRofSBjb3VsZCBub3QgYmUgbG9va2VkIHVwYCwgZSkpXG4gICAgICAuZmluYWxseSgoKSA9PiB0aGlzLmFza2luZy5nZXQocGF0aCkgPT09IHRpbWVzICYmIHRoaXMuYXNraW5nLmRlbGV0ZShwYXRoKSk7XG4gIH1cblxuICBwcml2YXRlIHNvdXJjZShvOiBTZWVuLCBoZWFkOiBzdHJpbmcgfCBudWxsLCB0ZXh0OiBzdHJpbmcpOiBCeSB7XG4gICAgaWYgKHRoaXMuZ29pbmdUby5nZXQoby5wYXRoKSA9PT0gdGV4dCkgcmV0dXJuICdiYWNrJztcbiAgICByZXR1cm4gby5zYXZpbmcgfHwgKG8udGlja2VkICYmIGhlYWQgIT09IG51bGwgJiYgaXNUaWNrKGhlYWQsIHRleHQpKSA/ICd5b3UnIDogJ291dHNpZGUnO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBoZWFkVGV4dChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZyB8IG51bGw+IHtcbiAgICBjb25zdCBub3RlID0gYXdhaXQgdGhpcy5zdG9yZS5yZWFkKHBhdGgpO1xuICAgIHJldHVybiBub3RlICYmIHRoaXMuc3RvcmUudGV4dChwYXRoLCBub3RlLmhlYWQudGV4dCkuY2F0Y2goKCkgPT4gbnVsbCk7XG4gIH1cblxuICAvKiogS2VlcHMgdGhlIG5vdGUgYXMgaXQgaXMgbm93LCB1bmxlc3MgaXQgaXMgYXMgbGFzdCBzZWVuLiBXaGF0IGNoYW5nZWQgd2hpbGUgSGVsZW5pdGUgd2FzIGNsb3NlZCBpcyBvbmUgY2hhbmdlLiAqL1xuICBjaGVjayhwYXRoOiBzdHJpbmcsIHN0YXQ6IFN0YXQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoc3RhdC5zaXplID4gTUFYX1NJWkUpIHJldHVybiBQcm9taXNlLnJlc29sdmUoKTtcbiAgICByZXR1cm4gdGhpcy5uZXh0KGFzeW5jICgpID0+IHtcbiAgICAgIGlmIChhd2FpdCB0aGlzLnN0b3JlLmN1cnJlbnQocGF0aCwgc3RhdCwgdGhpcy5ub3coKSkpIHJldHVybjtcbiAgICAgIGNvbnN0IHRleHQgPSBhd2FpdCB0aGlzLm5vdGVzLnJlYWQocGF0aCk7XG4gICAgICBpZiAoIXNraXBwZWQodGV4dCkgJiYgKGF3YWl0IHRoaXMuc3RvcmUucmVjb3JkKHBhdGgsIHRleHQsICdvdXRzaWRlJywgeyBub3c6IHRoaXMubm93KCksIHN0YXQsIGF0OiBzdGF0Lm10aW1lIH0pKSkgdGhpcy5jaGFuZ2VkKHBhdGgpO1xuICAgIH0pLmNhdGNoKHRoaXMuZmFpbGVkKHBhdGgpKTtcbiAgfVxuXG4gIG1vdmVkKGZyb206IHN0cmluZywgdG86IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgIHJldHVybiB0aGlzLm5leHQoKCkgPT4gdGhpcy5zdG9yZS5tb3ZlKGZyb20sIHRvLCB0aGlzLm5vdygpKSkudGhlbigoKSA9PiB0aGlzLmNoYW5nZWQodG8pLCB0aGlzLmZhaWxlZCh0bykpO1xuICB9XG5cbiAgZHJvcEdvbmUocGF0aHM6IHN0cmluZ1tdKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgcmV0dXJuIHRoaXMubmV4dCgoKSA9PiB0aGlzLnN0b3JlLmRyb3BHb25lKHBhdGhzLCB0aGlzLm5vdygpKSkuY2F0Y2goKGU6IHVua25vd24pID0+IGNvbnNvbGUuZXJyb3IoJ1tub3RlLWhpc3RvcnldIG9sZCBoaXN0b3J5IGNvdWxkIG5vdCBiZSByZW1vdmVkJywgZSkpO1xuICB9XG5cbiAgbGlzdChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPExpc3Rpbmc+IHtcbiAgICByZXR1cm4gdGhpcy5uZXh0KGFzeW5jICgpID0+IHtcbiAgICAgIGNvbnN0IG5vdGUgPSBhd2FpdCB0aGlzLnN0b3JlLnJlYWQocGF0aCk7XG4gICAgICBjb25zdCB3aHkgPSBza2lwcGVkKGF3YWl0IHRoaXMubm90ZXMucmVhZChwYXRoKS5jYXRjaCgoKSA9PiAnJykpO1xuICAgICAgcmV0dXJuIHsgY2hhbmdlczogbm90ZT8uY2hhbmdlcyA/PyBbXSwgc2tpcHBlZDogd2h5IH07XG4gICAgfSk7XG4gIH1cblxuICAvKiogVGhlIGxpbmVzIGEgY2hhbmdlIGFkZGVkIGFuZCByZW1vdmVkLiAqL1xuICBsaW5lcyhwYXRoOiBzdHJpbmcsIGlkOiBzdHJpbmcpOiBQcm9taXNlPERpZmZMaW5lW10+IHtcbiAgICByZXR1cm4gdGhpcy5uZXh0KGFzeW5jICgpID0+IHtcbiAgICAgIGNvbnN0IGNoYW5nZSA9IChhd2FpdCB0aGlzLnN0b3JlLnJlYWQocGF0aCkpPy5jaGFuZ2VzLmZpbmQoKGMpID0+IGMuaWQgPT09IGlkKTtcbiAgICAgIGlmICghY2hhbmdlKSB0aHJvdyBuZXcgRXJyb3IoJ1RoaXMgY2hhbmdlIGlzIG5vIGxvbmdlciBrZXB0LicpO1xuICAgICAgcmV0dXJuIG5lYXJDaGFuZ2VzKGNvbXBhcmUoYXdhaXQgdGhpcy5zdG9yZS50ZXh0KHBhdGgsIGNoYW5nZS5iZWZvcmUpLCBhd2FpdCB0aGlzLnN0b3JlLnRleHQocGF0aCwgY2hhbmdlLmFmdGVyKSkpO1xuICAgIH0pO1xuICB9XG5cbiAgLyoqXG4gICAqIFB1dHMgdGhlIG5vdGUgYmFjayB0byBob3cgaXQgd2FzIGJlZm9yZSBhIGNoYW5nZS4gVW5zYXZlZCB0eXBpbmcgaXMgc2F2ZWQgYW5kIHRoZSB0ZXh0IHRoZXJlIG5vdyBpcyBrZXB0IGZpcnN0LFxuICAgKiB3aGF0ZXZlciBpdHMgc2l6ZSBvciBraW5kOyBub3RoaW5nIGlzIHdyaXR0ZW4gdW50aWwgYm90aCBhcmUgb24gZGlzay4gRmFsc2Ugd2hlbiB0aGUgbm90ZSBhbHJlYWR5IHJlYWRzIHNvLlxuICAgKi9cbiAgYXN5bmMgZ29CYWNrKHBhdGg6IHN0cmluZywgaWQ6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgVFJJRVM7IGkrKykge1xuICAgICAgYXdhaXQgdGhpcy5ub3Rlcy5zYXZlVHlwaW5nKHBhdGgpO1xuICAgICAgY29uc3QgdGV4dHMgPSBhd2FpdCB0aGlzLm5leHQoYXN5bmMgKCkgPT4ge1xuICAgICAgICBjb25zdCBjdXJyZW50ID0gYXdhaXQgdGhpcy5ub3Rlcy5yZWFkKHBhdGgpO1xuICAgICAgICBpZiAoYXdhaXQgdGhpcy5zdG9yZS5yZWNvcmQocGF0aCwgY3VycmVudCwgJ291dHNpZGUnLCB7IG5vdzogdGhpcy5ub3coKSB9KSkgdGhpcy5jaGFuZ2VkKHBhdGgpO1xuICAgICAgICBjb25zdCBub3RlID0gYXdhaXQgdGhpcy5zdG9yZS5yZWFkKHBhdGgpO1xuICAgICAgICBjb25zdCBjaGFuZ2UgPSBub3RlPy5jaGFuZ2VzLmZpbmQoKGMpID0+IGMuaWQgPT09IGlkKTtcbiAgICAgICAgaWYgKCFub3RlIHx8ICFjaGFuZ2UpIHRocm93IG5ldyBFcnJvcignVGhpcyBjaGFuZ2UgaXMgbm8gbG9uZ2VyIGtlcHQuJyk7XG4gICAgICAgIGlmICgoYXdhaXQgdGhpcy5zdG9yZS50ZXh0KHBhdGgsIG5vdGUuaGVhZC50ZXh0KSkgIT09IGN1cnJlbnQpIHRocm93IG5ldyBFcnJvcignVGhlIHRleHQgdGhlcmUgbm93IGNvdWxkIG5vdCBiZSBrZXB0LicpO1xuICAgICAgICByZXR1cm4geyBjdXJyZW50LCB0YXJnZXQ6IGF3YWl0IHRoaXMuc3RvcmUudGV4dChwYXRoLCBjaGFuZ2UuYmVmb3JlKSB9O1xuICAgICAgfSk7XG4gICAgICBpZiAodGV4dHMuY3VycmVudCA9PT0gdGV4dHMudGFyZ2V0KSByZXR1cm4gZmFsc2U7XG4gICAgICB0aGlzLmdvaW5nVG8uc2V0KHBhdGgsIHRleHRzLnRhcmdldCk7XG4gICAgICB0cnkge1xuICAgICAgICBpZiAoIShhd2FpdCB0aGlzLm5vdGVzLnJlcGxhY2UocGF0aCwgdGV4dHMuY3VycmVudCwgdGV4dHMudGFyZ2V0KSkpIGNvbnRpbnVlO1xuICAgICAgICAvLyBUaGUgdmF1bHQgaGFzIHRvbGQgb2YgdGhlIHdyaXRlIGJ5IG5vdzsgdGhpcyBpcyBmb3Igd2hlbiBpdCBkaWQgbm90LlxuICAgICAgICBhd2FpdCB0aGlzLm5leHQoKCkgPT4gdGhpcy5zdG9yZS5yZWNvcmQocGF0aCwgdGV4dHMudGFyZ2V0LCAnYmFjaycsIHsgbm93OiB0aGlzLm5vdygpIH0pKTtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHRoaXMuZ29pbmdUby5kZWxldGUocGF0aCk7XG4gICAgICB9XG4gICAgICB0aGlzLmNoYW5nZWQocGF0aCk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgdGhyb3cgbmV3IEVycm9yKCdUaGUgbm90ZSBrZWVwcyBjaGFuZ2luZy4gVHJ5IGFnYWluIGluIGEgbW9tZW50LicpO1xuICB9XG59XG4iLCAiLy8gVGhlIHZhdWx0J3Mgbm90ZXMgYW5kIHRoZSB2aWV3cyB0aGV5IGFyZSBvcGVuIGluLiBXaGF0IGlzIGludGVybmFsIHRvIGEgdmlldyAoYHNhdmluZ2AsIGBsYXN0U2F2ZWREYXRhYCkgaXMgcmVhZCBoZXJlIG9ubHkuXG5pbXBvcnQgeyBjcmVhdGVIYXNoIH0gZnJvbSAnbm9kZTpjcnlwdG8nO1xuaW1wb3J0IHsgcmVhZEZpbGUgfSBmcm9tICdub2RlOmZzL3Byb21pc2VzJztcbmltcG9ydCB7IGhvbWVkaXIgfSBmcm9tICdub2RlOm9zJztcbmltcG9ydCB7IGpvaW4sIHJlc29sdmUgfSBmcm9tICdub2RlOnBhdGgnO1xuaW1wb3J0IHsgVEZpbGUsIHR5cGUgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgeyBOb3RlcyB9IGZyb20gJy4vaGlzdG9yeSc7XG5pbXBvcnQgeyBzYW1lVGV4dCB9IGZyb20gJy4vbGluZXMnO1xuXG4vKiogT2JzaWRpYW4ncyBUZXh0RmlsZVZpZXcsIHdpdGggd2hhdCBIZWxlbml0ZSBhbmQgT2JzaWRpYW4ga2VlcCBvbiBpdC4gKi9cbmludGVyZmFjZSBOb3RlVmlldyB7XG4gIGZpbGU/OiBURmlsZSB8IG51bGw7XG4gIHNhdmluZz86IGJvb2xlYW47XG4gIGxhc3RTYXZlZERhdGE/OiBzdHJpbmcgfCBudWxsO1xuICBnZXRWaWV3RGF0YSgpOiBzdHJpbmc7XG4gIHNhdmUoKTogUHJvbWlzZTx2b2lkPjtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHZpZXdzT2YoYXBwOiBBcHAsIGZpbGU6IFRGaWxlKTogTm90ZVZpZXdbXSB7XG4gIGNvbnN0IG91dDogTm90ZVZpZXdbXSA9IFtdO1xuICBhcHAud29ya3NwYWNlLml0ZXJhdGVBbGxMZWF2ZXMoKGxlYWYpID0+IHtcbiAgICBjb25zdCB2aWV3ID0gbGVhZi52aWV3IGFzIHVua25vd24gYXMgTm90ZVZpZXc7XG4gICAgaWYgKHZpZXc/LmZpbGUgPT09IGZpbGUgJiYgdHlwZW9mIHZpZXcuZ2V0Vmlld0RhdGEgPT09ICdmdW5jdGlvbicgJiYgdHlwZW9mIHZpZXcuc2F2ZSA9PT0gJ2Z1bmN0aW9uJykgb3V0LnB1c2godmlldyk7XG4gIH0pO1xuICByZXR1cm4gb3V0O1xufVxuXG4vKiogQW4gZWRpdG9yIGhhcyBpdHMgb3duIGxpbmUgZW5kcywgc28gdGhvc2UgYWxvbmUgYXJlIG5vdCB0eXBpbmcuICovXG5jb25zdCBpc1R5cGVkID0gKHZpZXc6IE5vdGVWaWV3KSA9PiB0eXBlb2Ygdmlldy5sYXN0U2F2ZWREYXRhID09PSAnc3RyaW5nJyAmJiAhc2FtZVRleHQodmlldy5nZXRWaWV3RGF0YSgpLCB2aWV3Lmxhc3RTYXZlZERhdGEpO1xuXG4vKiogV2hhdCBpcyB0eXBlZCBpbiB0aGUgbm90ZSdzIHZpZXdzIGFuZCBub3Qgc2F2ZWQsIGFwYXJ0IGZyb20gYSB2aWV3IHRoYXQgaXMgc2F2aW5nIGl0IG5vdy4gKi9cbmV4cG9ydCBjb25zdCB0eXBlZEluID0gKHZpZXdzOiBOb3RlVmlld1tdKTogc3RyaW5nW10gPT4gdmlld3MuZmlsdGVyKCh2KSA9PiAhdi5zYXZpbmcgJiYgaXNUeXBlZCh2KSkubWFwKCh2KSA9PiB2LmdldFZpZXdEYXRhKCkpO1xuXG5leHBvcnQgY2xhc3MgVmF1bHROb3RlcyBpbXBsZW1lbnRzIE5vdGVzIHtcbiAgY29uc3RydWN0b3IocHJpdmF0ZSBhcHA6IEFwcCkge31cblxuICBwcml2YXRlIGZpbGUocGF0aDogc3RyaW5nKTogVEZpbGUge1xuICAgIGNvbnN0IGZpbGUgPSB0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocGF0aCk7XG4gICAgaWYgKCEoZmlsZSBpbnN0YW5jZW9mIFRGaWxlKSkgdGhyb3cgbmV3IEVycm9yKCdUaGUgbm90ZSBpcyBubyBsb25nZXIgdGhlcmUuJyk7XG4gICAgcmV0dXJuIGZpbGU7XG4gIH1cblxuICBhc3luYyByZWFkKHBhdGg6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nPiB7XG4gICAgcmV0dXJuIHRoaXMuYXBwLnZhdWx0LnJlYWQodGhpcy5maWxlKHBhdGgpKTtcbiAgfVxuXG4gIGFzeW5jIHNhdmVUeXBpbmcocGF0aDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgZm9yIChjb25zdCB2aWV3IG9mIHZpZXdzT2YodGhpcy5hcHAsIHRoaXMuZmlsZShwYXRoKSkpIGlmIChpc1R5cGVkKHZpZXcpKSBhd2FpdCB2aWV3LnNhdmUoKTtcbiAgfVxuXG4gIGFzeW5jIHJlcGxhY2UocGF0aDogc3RyaW5nLCBleHBlY3RlZDogc3RyaW5nLCB0ZXh0OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgICBjb25zdCBmaWxlID0gdGhpcy5maWxlKHBhdGgpO1xuICAgIC8vIEEgbm90ZSBpbiBhbm90aGVyIGVuY29kaW5nIHdhcyByZWFkIHdpdGggY2hhcmFjdGVycyBsb3N0LCBhbmQgd291bGQgYmUgd3JpdHRlbiBzby5cbiAgICBpZiAoIUJ1ZmZlci5mcm9tKGF3YWl0IHRoaXMuYXBwLnZhdWx0LnJlYWRCaW5hcnkoZmlsZSkpLmVxdWFscyhCdWZmZXIuZnJvbShleHBlY3RlZCwgJ3V0ZjgnKSkpIHtcbiAgICAgIGlmICgoYXdhaXQgdGhpcy5hcHAudmF1bHQucmVhZChmaWxlKSkgIT09IGV4cGVjdGVkKSByZXR1cm4gZmFsc2U7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoJ1RoZSBub3RlIGlzIG5vdCBzYXZlZCBhcyBVVEYtOCwgc28gaXRzIHRleHQgY291bGQgYmUgZGFtYWdlZC4nKTtcbiAgICB9XG4gICAgbGV0IGRvbmUgPSBmYWxzZTtcbiAgICBhd2FpdCB0aGlzLmFwcC52YXVsdC5wcm9jZXNzKGZpbGUsIChub3cpID0+IHtcbiAgICAgIGlmIChub3cgIT09IGV4cGVjdGVkIHx8IHR5cGVkSW4odmlld3NPZih0aGlzLmFwcCwgZmlsZSkpLmxlbmd0aCB8fCB2aWV3c09mKHRoaXMuYXBwLCBmaWxlKS5zb21lKCh2KSA9PiB2LnNhdmluZykpIHJldHVybiBub3c7XG4gICAgICBkb25lID0gdHJ1ZTtcbiAgICAgIHJldHVybiB0ZXh0O1xuICAgIH0pO1xuICAgIHJldHVybiBkb25lO1xuICB9XG59XG5cbi8qKiBUaGlzIHZhdWx0J3MgZm9sZGVyIGZvciB0aGUgaGlzdG9yeSwgaW4geW91ciBIZWxlbml0ZSBmb2xkZXIuIFRoZSB2YXVsdCdzIGlkIGdvZXMgYWxvbmcgd2hlbiB0aGUgdmF1bHQgaXMgbW92ZWQuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gaGlzdG9yeUZvbGRlcihhcHA6IEFwcCk6IFByb21pc2U8c3RyaW5nPiB7XG4gIGNvbnN0IHZhdWx0ID0gYXBwLnZhdWx0IGFzIHVua25vd24gYXMgeyB1c2VyUm9vdD86IHN0cmluZzsgY29uZmlnRGlyOiBzdHJpbmc7IGFkYXB0ZXI6IHsgZ2V0QmFzZVBhdGgoKTogc3RyaW5nIH0gfTtcbiAgY29uc3QgYmFzZSA9IHJlc29sdmUodmF1bHQuYWRhcHRlci5nZXRCYXNlUGF0aCgpKTtcbiAgY29uc3QgaWQgPSBhd2FpdCByZWFkRmlsZShqb2luKGJhc2UsIHZhdWx0LmNvbmZpZ0RpciwgJ3ZhdWx0LWlkJyksICd1dGY4JykudGhlbigocykgPT4gcy50cmltKCksICgpID0+ICcnKTtcbiAgY29uc3QgbmFtZSA9IC9eW1xcdy1dezgsNjR9JC8udGVzdChpZCkgPyBpZCA6IGNyZWF0ZUhhc2goJ3NoYTEnKS51cGRhdGUoYmFzZSkuZGlnZXN0KCdoZXgnKTtcbiAgcmV0dXJuIGpvaW4odmF1bHQudXNlclJvb3QgfHwgam9pbihob21lZGlyKCksICcuaGVsZW5pdGUnKSwgJ25vdGUtaGlzdG9yeScsIG5hbWUpO1xufVxuIiwgIi8vIEZpbmRzIHRoZSBzZXNzaW9uIGJlaGluZCBhIGNoYW5nZSwgZnJvbSB0aGUgZW5kIG9mIHRoZSB0cmFuc2NyaXB0cyB0aGF0IHdlcmUganVzdCB3cml0dGVuLiBOb3RoaW5nIGVsc2UgaXMgcmVhZC5cbmltcG9ydCB7IG9wZW4sIHJlYWxwYXRoLCBzdGF0IH0gZnJvbSAnbm9kZTpmcy9wcm9taXNlcyc7XG5pbXBvcnQgeyBiYXNlbmFtZSB9IGZyb20gJ25vZGU6cGF0aCc7XG5pbXBvcnQgeyBzZXNzaW9uQXQsIHR5cGUgQ2FsbCB9IGZyb20gJy4vbWF0Y2gnO1xuaW1wb3J0IHR5cGUgeyBTZXNzaW9uIH0gZnJvbSAnLi9zdG9yZSc7XG5pbXBvcnQgeyBjYWxsc0luIH0gZnJvbSAnLi90cmFuc2NyaXB0JztcblxuLyoqIEEgc2Vzc2lvbidzIG5vdGUuICovXG5leHBvcnQgaW50ZXJmYWNlIFNlc3Npb25Ob3RlIGV4dGVuZHMgU2Vzc2lvbiB7XG4gIHRyYW5zY3JpcHQ6IHN0cmluZztcbn1cblxuLyoqIENsYXVkZSBDb2RlJ3MgYHByb2plY3RzYCBmb2xkZXJzOiB0aGUgdXN1YWwgb25lLCBhbmQgb25lIGZvciBlYWNoIG90aGVyIGFjY291bnQncyBmb2xkZXIuICovXG5leHBvcnQgZnVuY3Rpb24gcHJvamVjdEZvbGRlcnMoYWNjb3VudERpcnM6IHN0cmluZ1tdID0gW10pOiBzdHJpbmdbXSB7XG4gIGNvbnN0IGVudiA9IHByb2Nlc3MuZW52O1xuICBjb25zdCBkaXJzID0gW2Vudi5DTEFVREVfQ09ORklHX0RJUiwgZW52LkhPTUUgJiYgYCR7ZW52LkhPTUV9Ly5jbGF1ZGVgLCAuLi5hY2NvdW50RGlyc107XG4gIHJldHVybiBbLi4ubmV3IFNldChkaXJzLmZpbHRlcigoZCk6IGQgaXMgc3RyaW5nID0+ICEhZCkpXS5tYXAoKGQpID0+IGAke2QucmVwbGFjZSgvXFwvKyQvLCAnJyl9L3Byb2plY3RzYCk7XG59XG5cbi8qKiBBIHRpY2tldCdzIHNlc3Npb24gaXMgY2FsbGVkIGJ5IHRoZSB0aWNrZXQncyBpZCBhbmQgdGl0bGUuICovXG5leHBvcnQgZnVuY3Rpb24gc2Vzc2lvbk5hbWUodGl0bGU6IHN0cmluZywgb3JpZ2luPzogc3RyaW5nKTogc3RyaW5nIHtcbiAgaWYgKCFvcmlnaW4gfHwgIS9eW0EtWl1bQS1aMC05XSotXFxkKyQvLnRlc3Qob3JpZ2luKSkgcmV0dXJuIHRpdGxlO1xuICByZXR1cm4gYCR7b3JpZ2lufSAke3RpdGxlLnN0YXJ0c1dpdGgob3JpZ2luKSA/IHRpdGxlLnNsaWNlKG9yaWdpbi5sZW5ndGgpLnJlcGxhY2UoL15bXFxzOi1dKy8sICcnKSA6IHRpdGxlfWAudHJpbSgpO1xufVxuXG4vKiogQSBjb21tYW5kIGNhbiBydW4gdGhpcyBsb25nIHdpdGggbm90aGluZyB3cml0dGVuIHRvIHRoZSB0cmFuc2NyaXB0LiAqL1xuY29uc3QgUlVOUyA9IDEwICogNjBfMDAwO1xuLyoqIEEgY2hhbmdlIGZvdW5kIGxhdGVyIHRoYW4gdGhpcyBpcyBub3QgbG9va2VkIHVwOiBpdCB3YXMgbWFkZSB3aGlsZSBIZWxlbml0ZSB3YXMgY2xvc2VkIG9yIGJ1c3kuICovXG5jb25zdCBMQVRFID0gMzBfMDAwO1xuY29uc3QgRU5EID0gMiAqIDEwMjQgKiAxMDI0O1xuLyoqIFRoZSB0cmFuc2NyaXB0IGNhbiBiZSB3cml0dGVuIGEgbW9tZW50IGFmdGVyIHRoZSBub3RlLiAqL1xuY29uc3QgV0FJVFMgPSBbNzAwLCAyNTAwXTtcblxuYXN5bmMgZnVuY3Rpb24gcmVhZEVuZChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz4ge1xuICBjb25zdCBmaWxlID0gYXdhaXQgb3BlbihwYXRoLCAncicpO1xuICB0cnkge1xuICAgIGNvbnN0IHsgc2l6ZSB9ID0gYXdhaXQgZmlsZS5zdGF0KCk7XG4gICAgY29uc3QgbGVuZ3RoID0gTWF0aC5taW4oc2l6ZSwgRU5EKTtcbiAgICBjb25zdCB7IGJ1ZmZlciwgYnl0ZXNSZWFkIH0gPSBhd2FpdCBmaWxlLnJlYWQoQnVmZmVyLmFsbG9jKGxlbmd0aCksIDAsIGxlbmd0aCwgc2l6ZSAtIGxlbmd0aCk7XG4gICAgcmV0dXJuIGJ1ZmZlci50b1N0cmluZygndXRmOCcsIDAsIGJ5dGVzUmVhZCk7XG4gIH0gZmluYWxseSB7XG4gICAgYXdhaXQgZmlsZS5jbG9zZSgpO1xuICB9XG59XG5cbmV4cG9ydCBjbGFzcyBTZXNzaW9ucyB7XG4gIC8qKiBUaGUgbGFzdCByZWFkaW5nLiBNYW55IG5vdGVzIGNoYW5nZWQgYXQgb25jZSBzaGFyZSBpdC4gKi9cbiAgcHJpdmF0ZSBsYXN0OiB7IGF0OiBudW1iZXI7IGNhbGxzOiBQcm9taXNlPENhbGxbXT4gfSB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgbm90ZXM6ICgpID0+IFNlc3Npb25Ob3RlW10sIHByaXZhdGUgZm9sZGVyczogKCkgPT4gc3RyaW5nW10sIHByaXZhdGUgd2FpdHMgPSBXQUlUUykge31cblxuICAvKipcbiAgICogVGhlIHNlc3Npb24gdGhhdCB3cm90ZSB0aGUgbm90ZSBhdCB0aGVzZSB0aW1lcywgb3IgbnVsbCB3aGVuIHRoYXQgaXMgbm90IGNlcnRhaW4uIGB0aW1lc2AgbWF5IGdyb3cgd2hpbGUgdGhpc1xuICAgKiB3YWl0czogYSBzZWNvbmQgd3JpdGUgdGhhdCBIZWxlbml0ZSBjb3VsZCBub3QgdGVsbCBmcm9tIHRoZSBmaXJzdCBtdXN0IGJlIHRoZSBzYW1lIHNlc3Npb24ncyB0b28uXG4gICAqL1xuICBhc3luYyB3aG8obm90ZTogc3RyaW5nLCB0aW1lczogcmVhZG9ubHkgbnVtYmVyW10pOiBQcm9taXNlPFNlc3Npb24gfCBudWxsPiB7XG4gICAgaWYgKERhdGUubm93KCkgLSBNYXRoLm1pbiguLi50aW1lcykgPiBMQVRFKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBwYXRocyA9IFsuLi5uZXcgU2V0KFtub3RlLCBhd2FpdCByZWFscGF0aChub3RlKS5jYXRjaCgoKSA9PiBub3RlKV0pXTtcbiAgICBsZXQgbm90ZXM6IFNlc3Npb25Ob3RlW10gPSBbXTtcbiAgICBmb3IgKGNvbnN0IHdhaXQgb2YgdGhpcy53YWl0cykge1xuICAgICAgY29uc3QgYXNrZWQgPSBEYXRlLm5vdygpO1xuICAgICAgYXdhaXQgbmV3IFByb21pc2UoKGRvbmUpID0+IHNldFRpbWVvdXQoZG9uZSwgd2FpdCkpO1xuICAgICAgbm90ZXMgPSB0aGlzLm5vdGVzKCk7XG4gICAgICBjb25zdCBjYWxscyA9IGF3YWl0IHRoaXMuY2FsbHMobm90ZXMsIGFza2VkICsgd2FpdCAvIDIpO1xuICAgICAgY29uc3QgaWRzID0gbmV3IFNldCh0aW1lcy5tYXAoKHQpID0+IHNlc3Npb25BdChwYXRocywgdCwgY2FsbHMpKSk7XG4gICAgICBjb25zdCBpZCA9IGlkcy5zaXplID09PSAxID8gWy4uLmlkc11bMF0gOiBudWxsO1xuICAgICAgY29uc3Qgc2Vzc2lvbiA9IGlkICYmIG5vdGVzLmZpbmQoKG4pID0+IG4uaWQgPT09IGlkKTtcbiAgICAgIGlmIChzZXNzaW9uKSByZXR1cm4geyBpZDogc2Vzc2lvbi5pZCwgbmFtZTogc2Vzc2lvbi5uYW1lIH07XG4gICAgfVxuICAgIHJldHVybiBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSBjYWxscyhub3RlczogU2Vzc2lvbk5vdGVbXSwgYWZ0ZXI6IG51bWJlcik6IFByb21pc2U8Q2FsbFtdPiB7XG4gICAgaWYgKCF0aGlzLmxhc3QgfHwgdGhpcy5sYXN0LmF0IDwgYWZ0ZXIpIHRoaXMubGFzdCA9IHsgYXQ6IERhdGUubm93KCksIGNhbGxzOiB0aGlzLnJlYWQobm90ZXMpIH07XG4gICAgcmV0dXJuIHRoaXMubGFzdC5jYWxscztcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgcmVhZChub3RlczogU2Vzc2lvbk5vdGVbXSk6IFByb21pc2U8Q2FsbFtdPiB7XG4gICAgY29uc3Qgc2luY2UgPSBEYXRlLm5vdygpIC0gUlVOUztcbiAgICBjb25zdCBmb2xkZXJzID0gYXdhaXQgUHJvbWlzZS5hbGwodGhpcy5mb2xkZXJzKCkubWFwKChmKSA9PiByZWFscGF0aChmKS5jYXRjaCgoKSA9PiBudWxsKSkpO1xuICAgIGNvbnN0IGZpbGVzID0gbmV3IE1hcDxzdHJpbmcsIHN0cmluZz4oKTtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIG5vdGVzLm1hcChhc3luYyAoeyBpZCwgdHJhbnNjcmlwdCB9KSA9PiB7XG4gICAgICAgIGlmICghdHJhbnNjcmlwdC5lbmRzV2l0aCgnLmpzb25sJykgfHwgISgoYXdhaXQgc3RhdCh0cmFuc2NyaXB0KS5jYXRjaCgoKSA9PiBudWxsKSk/Lm10aW1lTXMhID49IHNpbmNlKSkgcmV0dXJuO1xuICAgICAgICAvLyBUaGUgbm90ZSBpcyB0ZXh0IGFueW9uZSBjYW4gZWRpdCwgc28gdGhlIHJlYWwgcGxhY2Ugb2YgdGhlIGZpbGUgZGVjaWRlcywgcGFzdCBhbnkgbGluayBvciBcIi4uXCIuXG4gICAgICAgIGNvbnN0IHJlYWwgPSBhd2FpdCByZWFscGF0aCh0cmFuc2NyaXB0KS5jYXRjaCgoKSA9PiAnJyk7XG4gICAgICAgIGlmICghcmVhbC5lbmRzV2l0aCgnLmpzb25sJykgfHwgIWZvbGRlcnMuc29tZSgoZikgPT4gZiAmJiByZWFsLnN0YXJ0c1dpdGgoYCR7Zn0vYCkpKSByZXR1cm47XG4gICAgICAgIC8vIFR3byBub3RlcyBvZiBvbmUgdHJhbnNjcmlwdCBhcmUgb25lIHNlc3Npb246IHRoZSBvbmUgaXQgaXMgbmFtZWQgYWZ0ZXIuXG4gICAgICAgIGlmICghZmlsZXMuaGFzKHJlYWwpIHx8IGJhc2VuYW1lKHJlYWwsICcuanNvbmwnKSA9PT0gaWQpIGZpbGVzLnNldChyZWFsLCBpZCk7XG4gICAgICB9KSxcbiAgICApO1xuICAgIGNvbnN0IGNhbGxzOiBDYWxsW10gPSBbXTtcbiAgICBmb3IgKGNvbnN0IFtmaWxlLCBpZF0gb2YgZmlsZXMpIGNhbGxzLnB1c2goLi4uY2FsbHNJbihhd2FpdCByZWFkRW5kKGZpbGUpLmNhdGNoKCgpID0+ICcnKSwgaWQpKTtcbiAgICByZXR1cm4gY2FsbHM7XG4gIH1cbn1cbiIsICIvLyBXaGljaCBzZXNzaW9uIGNoYW5nZWQgYSBub3RlOiB0aGUgb25lIHdob3NlIHRvb2wgY2FsbCBuYW1lcyBpdCBhbmQgd2FzIHJ1bm5pbmcgYXQgdGhhdCB0aW1lLiBQdXJlLlxuLy8gQSB3cm9uZyBuYW1lIGlzIHdvcnNlIHRoYW4gbm9uZSwgc28gd2hhdGV2ZXIgaXMgdW5jbGVhciBjb3VudHMgYXMgbm8gbWF0Y2guXG5pbXBvcnQgeyBob21lZGlyIH0gZnJvbSAnbm9kZTpvcyc7XG5pbXBvcnQgeyBpc0Fic29sdXRlLCBub3JtYWxpemUsIHJlbGF0aXZlLCByZXNvbHZlIH0gZnJvbSAnbm9kZTpwYXRoJztcblxuLyoqIEEgY2FsbCB0aGF0IGNvdWxkIGhhdmUgd3JpdHRlbiBhIGZpbGUuICovXG5leHBvcnQgaW50ZXJmYWNlIENhbGwge1xuICBzZXNzaW9uOiBzdHJpbmc7XG4gIC8qKiBUaGUgZmlsZSBhbiBlZGl0IHRvb2wgd2FzIGdpdmVuLCBvciB0aGUgY29tbWFuZCBhIHNoZWxsIHdhcy4gKi9cbiAgZmlsZT86IHN0cmluZztcbiAgY29tbWFuZD86IHN0cmluZztcbiAgLyoqIFRoZSBmb2xkZXIgdGhlIHNoZWxsIHdhcyBpbi4gKi9cbiAgY3dkPzogc3RyaW5nO1xuICBmcm9tOiBudW1iZXI7XG4gIC8qKiBBYnNlbnQgd2hpbGUgaXQgcnVucy4gKi9cbiAgdG8/OiBudW1iZXI7XG59XG5cbmNvbnN0IHNhbWUgPSAocGF0aDogc3RyaW5nKSA9PiBub3JtYWxpemUocGF0aCkubm9ybWFsaXplKCdORkMnKTtcblxuLyoqIEV2ZXJ5IHdheSBhIHNoZWxsIG1heSB3cml0ZSBhIHBhdGg6IGFzIGl0IGlzLCBpbnNpZGUgcXVvdGVzLCBvciB3aXRoIGl0cyBvZGQgY2hhcmFjdGVycyBlc2NhcGVkLiAqL1xuY29uc3Qgd3JpdHRlbiA9IChwYXRoOiBzdHJpbmcpID0+IFsuLi5uZXcgU2V0KFtwYXRoLCBwYXRoLnJlcGxhY2UoL1tcXHMhXCIjJCYnKCkqOzw+P1tcXFxcXFxdXmB7fH1dL2csICdcXFxcJCYnKV0pXTtcblxuLyoqIEluc2lkZSBxdW90ZXMgdGhhdCB3ZXJlIG9wZW5lZCBlYXJsaWVyIG9uIHRoZSBsaW5lLiAqL1xuZnVuY3Rpb24gcXVvdGVkKGxpbmU6IHN0cmluZyk6IGJvb2xlYW4ge1xuICBjb25zdCBtYXJrcyA9IGxpbmUucmVwbGFjZSgvXFxcXC4vZywgJycpLnJlcGxhY2UoL1teXCInXS9nLCAnJyk7XG4gIHJldHVybiBtYXJrcy5yZXBsYWNlKC9bXlwiXS9nLCAnJykubGVuZ3RoICUgMiA9PT0gMSB8fCBtYXJrcy5yZXBsYWNlKC9bXiddL2csICcnKS5sZW5ndGggJSAyID09PSAxO1xufVxuXG4vKiogV2hlcmUgYHBhdGhgIHN0YW5kcyBpbiB0aGUgdGV4dCBhcyBhIHdob2xlIHBhdGgsIG5vdCBhcyB0aGUgZW5kIG9yIHRoZSBzdGFydCBvZiBhIGxvbmdlciBvbmUuICovXG5mdW5jdGlvbiogZm91bmQodGV4dDogc3RyaW5nLCBwYXRoOiBzdHJpbmcpOiBHZW5lcmF0b3I8bnVtYmVyPiB7XG4gIGZvciAobGV0IGkgPSB0ZXh0LmluZGV4T2YocGF0aCk7IGkgPj0gMDsgaSA9IHRleHQuaW5kZXhPZihwYXRoLCBpICsgMSkpIHtcbiAgICBjb25zdCBiZWZvcmUgPSB0ZXh0W2kgLSAxXSA/PyAnXFxuJztcbiAgICBjb25zdCBhZnRlciA9IHRleHRbaSArIHBhdGgubGVuZ3RoXSA/PyAnXFxuJztcbiAgICBpZiAoIS9bXFxzXCInYD08Pihbeyw7fCZdLy50ZXN0KGJlZm9yZSkgfHwgIS9bXFxzXCInYDw+KVxcXX0sO3wmOl0vLnRlc3QoYWZ0ZXIpKSBjb250aW51ZTtcbiAgICBjb25zdCBxdW90ZSA9IC9bXCInYF0vLnRlc3QoYmVmb3JlKTtcbiAgICAvLyBgXCJNeSBub3RlLm1kXCJgIGlzIG5vdCBub3RlLm1kLCBhbmQgYFwibm90ZS5tZCBjb3B5XCJgIGlzIG5vdCBlaXRoZXIuXG4gICAgaWYgKC9cXHMvLnRlc3QocGF0aCkgJiYgIXBhdGguaW5jbHVkZXMoJ1xcXFwnKSAmJiAhcXVvdGUpIGNvbnRpbnVlO1xuICAgIGlmIChiZWZvcmUgPT09ICcgJyAmJiAodGV4dFtpIC0gMl0gPT09ICdcXFxcJyB8fCBxdW90ZWQodGV4dC5zbGljZSh0ZXh0Lmxhc3RJbmRleE9mKCdcXG4nLCBpIC0gMSkgKyAxLCBpKSkpKSBjb250aW51ZTtcbiAgICBpZiAocXVvdGUgJiYgYWZ0ZXIgPT09ICcgJykgY29udGludWU7XG4gICAgeWllbGQgaTtcbiAgfVxufVxuXG5jb25zdCBDRCA9IC8oPzpefFs7JnxcXG4oe10pXFxzKig/OmNkfHB1c2hkKSg/OlsgXFx0XSsoPzotLVsgXFx0XSspPyhcIlteXCJcXG5dKlwifCdbXidcXG5dKid8KD86XFxcXC58W15cXHM7JnwoKV0pKykpPy9nO1xuXG4vKiogVGhlIGZvbGRlciBhIGBjZGAgZ29lcyB0bywgb3IgdW5kZWZpbmVkIHdoZW4gb25seSB0aGUgc2hlbGwga25vd3MuICovXG5mdW5jdGlvbiBnb2VzKHRvOiBzdHJpbmcgfCB1bmRlZmluZWQsIGZyb206IHN0cmluZyB8IHVuZGVmaW5lZCk6IHN0cmluZyB8IHVuZGVmaW5lZCB7XG4gIGlmICghdG8pIHJldHVybiBob21lZGlyKCk7XG4gIGNvbnN0IHNpbmdsZSA9IHRvLnN0YXJ0c1dpdGgoXCInXCIpO1xuICBjb25zdCBwYXRoID0gKC9eW1wiJ10vLnRlc3QodG8pID8gdG8uc2xpY2UoMSwgLTEpIDogdG8ucmVwbGFjZSgvXFxcXCguKS9nLCAnJDEnKSkucmVwbGFjZShzaW5nbGUgPyAvJF4vIDogL14oPzp+fFxcJEhPTUV8XFwkXFx7SE9NRVxcfSkoPz1cXC98JCkvLCBob21lZGlyKCkpO1xuICBpZiAoIXBhdGggfHwgcGF0aC5zdGFydHNXaXRoKCctJykgfHwgKCFzaW5nbGUgJiYgL1skYCo/XS8udGVzdChwYXRoKSkpIHJldHVybiB1bmRlZmluZWQ7XG4gIHJldHVybiBpc0Fic29sdXRlKHBhdGgpID8gcGF0aCA6IGZyb20gJiYgcmVzb2x2ZShmcm9tLCBwYXRoKTtcbn1cblxuLyoqIFRydWUgd2hlbiBhIHNoZWxsIGNvbW1hbmQgbmFtZXMgdGhlIG5vdGUsIGJ5IGl0cyBmdWxsIHBhdGggb3IgYnkgaXRzIHBhdGggZnJvbSB0aGUgZm9sZGVyIHRoZSBzaGVsbCBpcyBpbiB0aGVyZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBuYW1lcyhjb21tYW5kOiBzdHJpbmcsIG5vdGU6IHN0cmluZywgY3dkPzogc3RyaW5nKTogYm9vbGVhbiB7XG4gIGNvbnN0IHRleHQgPSBjb21tYW5kLm5vcm1hbGl6ZSgnTkZDJyk7XG4gIGNvbnN0IHBhdGggPSBzYW1lKG5vdGUpO1xuICBjb25zdCBob21lID0gc2FtZShob21lZGlyKCkpO1xuICBjb25zdCBoZWFkcyA9IHBhdGguc3RhcnRzV2l0aChgJHtob21lfS9gKSA/IFsnficsICckSE9NRScsICcke0hPTUV9J10gOiBbXTtcbiAgY29uc3QgZnVsbCA9IFsuLi53cml0dGVuKHBhdGgpLCAuLi5oZWFkcy5mbGF0TWFwKChoKSA9PiB3cml0dGVuKHBhdGguc2xpY2UoaG9tZS5sZW5ndGgpKS5tYXAoKHJlc3QpID0+IGggKyByZXN0KSldO1xuICBmb3IgKGNvbnN0IHcgb2YgZnVsbCkgZm9yIChjb25zdCBfIG9mIGZvdW5kKHRleHQsIHcpKSByZXR1cm4gdHJ1ZTtcblxuICBjb25zdCBtb3ZlcyA9IFsuLi50ZXh0Lm1hdGNoQWxsKENEKV07XG4gIGxldCBmb2xkZXIgPSBjd2Q7XG4gIGZvciAobGV0IGkgPSAtMTsgaSA8IG1vdmVzLmxlbmd0aDsgaSsrKSB7XG4gICAgaWYgKGkgPj0gMCkgZm9sZGVyID0gZ29lcyhtb3Zlc1tpXSFbMV0sIGZvbGRlcik7XG4gICAgaWYgKCFmb2xkZXIpIGNvbnRpbnVlO1xuICAgIGNvbnN0IHN0YXJ0ID0gaSA8IDAgPyAwIDogbW92ZXNbaV0hLmluZGV4ICsgbW92ZXNbaV0hWzBdLmxlbmd0aDtcbiAgICBjb25zdCBlbmQgPSBtb3Zlc1tpICsgMV0/LmluZGV4ID8/IHRleHQubGVuZ3RoO1xuICAgIGNvbnN0IHJlbCA9IHJlbGF0aXZlKHNhbWUoZm9sZGVyKSwgcGF0aCk7XG4gICAgZm9yIChjb25zdCB3IG9mIFsuLi53cml0dGVuKHJlbCksIC4uLndyaXR0ZW4oYC4vJHtyZWx9YCldKSB7XG4gICAgICBmb3IgKGNvbnN0IGF0IG9mIGZvdW5kKHRleHQsIHcpKSB7XG4gICAgICAgIGlmIChhdCA8IHN0YXJ0IHx8IGF0ID49IGVuZCkgY29udGludWU7XG4gICAgICAgIC8vIGBnaXQgLUMgZWxzZXdoZXJlIGFkZCBub3RlLm1kYDogdGhlIHBhdGggaXMgcmVhZCBmcm9tIGFub3RoZXIgZm9sZGVyLlxuICAgICAgICBjb25zdCBwYXJ0ID0gdGV4dC5zbGljZSgwLCBhdCkuc3BsaXQoL1s7JnxcXG5dLykucG9wKCkhO1xuICAgICAgICBpZiAoIS9cXHMoPzotQ3wtLWRpcmVjdG9yeXwtLXdvcmstdHJlZXwtLWN3ZHwtLXByZWZpeClbXFxzPV0vLnRlc3QocGFydCkpIHJldHVybiB0cnVlO1xuICAgICAgfVxuICAgIH1cbiAgfVxuICByZXR1cm4gZmFsc2U7XG59XG5cbmNvbnN0IHRvdWNoZXMgPSAoY2FsbDogQ2FsbCwgbm90ZTogc3RyaW5nKSA9PiAoY2FsbC5maWxlICE9PSB1bmRlZmluZWQgPyBzYW1lKGNhbGwuZmlsZSkgPT09IHNhbWUobm90ZSkgOiAhIWNhbGwuY29tbWFuZCAmJiBuYW1lcyhjYWxsLmNvbW1hbmQsIG5vdGUsIGNhbGwuY3dkKSk7XG5cbi8qKlxuICogVGhlIG9uZSBzZXNzaW9uIHRoYXQgY291bGQgaGF2ZSBjaGFuZ2VkIHRoZSBub3RlIGF0IHRoYXQgdGltZSwgb3IgbnVsbCBmb3Igbm9uZSBhbmQgZm9yIG1vcmUgdGhhbiBvbmUuIGBub3RlYCBpcyBpdHNcbiAqIGZ1bGwgcGF0aCwgb3IgZWFjaCBvZiB0aGVtIHdoZW4gYSBmb2xkZXIgb24gdGhlIHdheSBpcyBhIGxpbmsuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXNzaW9uQXQobm90ZTogc3RyaW5nIHwgcmVhZG9ubHkgc3RyaW5nW10sIHRpbWU6IG51bWJlciwgY2FsbHM6IHJlYWRvbmx5IENhbGxbXSk6IHN0cmluZyB8IG51bGwge1xuICBjb25zdCBwYXRocyA9IHR5cGVvZiBub3RlID09PSAnc3RyaW5nJyA/IFtub3RlXSA6IG5vdGU7XG4gIC8vIFRoZSB0cmFuc2NyaXB0IGtlZXBzIHdob2xlIG1pbGxpc2Vjb25kcy5cbiAgY29uc3QgYXQgPSBNYXRoLmZsb29yKHRpbWUpO1xuICBjb25zdCBpZHMgPSBuZXcgU2V0KGNhbGxzLmZpbHRlcigoYykgPT4gYy5mcm9tIDw9IGF0ICYmIGF0IDw9IChjLnRvID8/IEluZmluaXR5KSAmJiBwYXRocy5zb21lKChwKSA9PiB0b3VjaGVzKGMsIHApKSkubWFwKChjKSA9PiBjLnNlc3Npb24pKTtcbiAgcmV0dXJuIGlkcy5zaXplID09PSAxID8gWy4uLmlkc11bMF0hIDogbnVsbDtcbn1cbiIsICIvLyBUaGUgY2FsbHMgaW4gdGhlIGVuZCBvZiBhIENsYXVkZSBDb2RlIHRyYW5zY3JpcHQgdGhhdCBjb3VsZCBoYXZlIHdyaXR0ZW4gYSBmaWxlLiBQdXJlLlxuaW1wb3J0IHR5cGUgeyBDYWxsIH0gZnJvbSAnLi9tYXRjaCc7XG5cbmNvbnN0IHRpbWUgPSAodjogdW5rbm93bikgPT4gKHR5cGVvZiB2ID09PSAnc3RyaW5nJyA/IERhdGUucGFyc2UodikgOiBOYU4pO1xuY29uc3QgdGV4dCA9ICh2OiB1bmtub3duKSA9PiAodHlwZW9mIHYgPT09ICdzdHJpbmcnID8gdiA6IHVuZGVmaW5lZCk7XG5cbmludGVyZmFjZSBGb3VuZCB7XG4gIG5hbWU6IHN0cmluZztcbiAgaW5wdXQ6IFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICBjd2Q/OiBzdHJpbmc7XG4gIGFza2VkPzogbnVtYmVyO1xuICBzdGFydGVkPzogbnVtYmVyO1xuICB0bz86IG51bWJlcjtcbiAgZmFpbGVkPzogYm9vbGVhbjtcbn1cblxuLyoqXG4gKiBgY2FsbC1zdGFydGVkYCBpcyB3cml0dGVuIHdoZW4gYSBjYWxsIHRoYXQgY2FuIGNoYW5nZSBzb21ldGhpbmcgYmVnaW5zOiBhIGNvbW1hbmQgdGhhdCBvbmx5IHJlYWRzLCBhbmQgb25lIHRoYXQgd2FzXG4gKiBkZW5pZWQgb3Igc3RpbGwgd2FpdHMgZm9yIHlvdSwgaGFzIG5vbmUuIFNvIGEgc2hlbGwgY29tbWFuZCBjb3VudHMgb25seSB3aXRoIGl0LiBBbiBlZGl0IHRvb2wgY291bnRzIHdpdGhvdXQgaXQgdG9vLFxuICogb25jZSBpdCBoYXMgd29ya2VkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gY2FsbHNJbihlbmQ6IHN0cmluZywgc2Vzc2lvbjogc3RyaW5nKTogQ2FsbFtdIHtcbiAgY29uc3QgZm91bmQgPSBuZXcgTWFwPHN0cmluZywgRm91bmQ+KCk7XG4gIGxldCBjd2Q6IHN0cmluZyB8IHVuZGVmaW5lZDtcbiAgZm9yIChjb25zdCBsaW5lIG9mIGVuZC5zcGxpdCgnXFxuJykpIHtcbiAgICBpZiAoIS9cIig/OmNhbGwtc3RhcnRlZHx0b29sX3VzZXx0b29sX3Jlc3VsdClcIi8udGVzdChsaW5lKSkgY29udGludWU7XG4gICAgbGV0IHJvdzogYW55O1xuICAgIHRyeSB7XG4gICAgICByb3cgPSBKU09OLnBhcnNlKGxpbmUpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgY29udGludWU7IC8vIFRoZSBmaXJzdCBsaW5lIGlzIGN1dCwgYW5kIHRoZSBsYXN0IG1heSBzdGlsbCBiZSBiZWluZyB3cml0dGVuLlxuICAgIH1cbiAgICBjb25zdCBhdCA9IHRpbWUocm93Py50aW1lc3RhbXApO1xuICAgIGlmIChOdW1iZXIuaXNOYU4oYXQpKSBjb250aW51ZTtcbiAgICBjd2QgPSB0ZXh0KHJvdy5jd2QpID8/IGN3ZDtcbiAgICBpZiAocm93LnR5cGUgPT09ICdjYWxsLXN0YXJ0ZWQnICYmIHRleHQocm93LnRvb2xVc2VJZCkpIHtcbiAgICAgIGNvbnN0IGtub3duID0gZm91bmQuZ2V0KHJvdy50b29sVXNlSWQpO1xuICAgICAgZm91bmQuc2V0KHJvdy50b29sVXNlSWQsIHsgY3dkLCAuLi5rbm93biwgbmFtZTogcm93Lm5hbWUsIGlucHV0OiByb3cuaW5wdXQgPz8ge30sIHN0YXJ0ZWQ6IGF0IH0pO1xuICAgIH1cbiAgICBpZiAoIUFycmF5LmlzQXJyYXkocm93Lm1lc3NhZ2U/LmNvbnRlbnQpKSBjb250aW51ZTtcbiAgICBmb3IgKGNvbnN0IGJsb2NrIG9mIHJvdy5tZXNzYWdlLmNvbnRlbnQpIHtcbiAgICAgIGlmIChibG9jaz8udHlwZSA9PT0gJ3Rvb2xfdXNlJykgZm91bmQuc2V0KGJsb2NrLmlkLCB7IC4uLmZvdW5kLmdldChibG9jay5pZCksIG5hbWU6IGJsb2NrLm5hbWUsIGlucHV0OiBibG9jay5pbnB1dCA/PyB7fSwgY3dkLCBhc2tlZDogYXQgfSk7XG4gICAgICBjb25zdCBjYWxsID0gYmxvY2s/LnR5cGUgPT09ICd0b29sX3Jlc3VsdCcgPyBmb3VuZC5nZXQoYmxvY2sudG9vbF91c2VfaWQpIDogdW5kZWZpbmVkO1xuICAgICAgaWYgKGNhbGwpIE9iamVjdC5hc3NpZ24oY2FsbCwgeyB0bzogYXQsIGZhaWxlZDogYmxvY2suaXNfZXJyb3IgPT09IHRydWUgfSk7XG4gICAgfVxuICB9XG4gIGNvbnN0IGNhbGxzOiBDYWxsW10gPSBbXTtcbiAgZm9yIChjb25zdCB7IG5hbWUsIGlucHV0LCBjd2Q6IGZvbGRlciwgYXNrZWQsIHN0YXJ0ZWQsIHRvLCBmYWlsZWQgfSBvZiBmb3VuZC52YWx1ZXMoKSkge1xuICAgIGNvbnN0IGZpbGUgPSBuYW1lID09PSAnRWRpdCcgfHwgbmFtZSA9PT0gJ1dyaXRlJyA/IHRleHQoaW5wdXQuZmlsZV9wYXRoKSA6IHVuZGVmaW5lZDtcbiAgICBjb25zdCBjb21tYW5kID0gbmFtZSA9PT0gJ0Jhc2gnID8gdGV4dChpbnB1dC5jb21tYW5kKSA6IHVuZGVmaW5lZDtcbiAgICBpZiAoZmlsZSAmJiAhZmFpbGVkICYmIChzdGFydGVkICE9PSB1bmRlZmluZWQgfHwgdG8gIT09IHVuZGVmaW5lZCkpIGNhbGxzLnB1c2goeyBzZXNzaW9uLCBmaWxlLCBmcm9tOiBzdGFydGVkID8/IGFza2VkISwgdG8gfSk7XG4gICAgLy8gQSBjb21tYW5kIHRoYXQgZmFpbGVkIG1heSBoYXZlIHdyaXR0ZW4gYmVmb3JlIGl0IGRpZC5cbiAgICBlbHNlIGlmIChjb21tYW5kICYmIHN0YXJ0ZWQgIT09IHVuZGVmaW5lZCkgY2FsbHMucHVzaCh7IHNlc3Npb24sIGNvbW1hbmQsIGN3ZDogZm9sZGVyLCBmcm9tOiBzdGFydGVkLCB0byB9KTtcbiAgfVxuICByZXR1cm4gY2FsbHM7XG59XG4iLCAiLy8gVGhlIHNlc3Npb25zJyBub3RlcyBhbmQgdGFicyBpbiB0aGlzIHdpbmRvdy5cbmltcG9ydCB7IFRGaWxlLCB0eXBlIEFwcCwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgc2Vzc2lvbk5hbWUsIHR5cGUgU2Vzc2lvbk5vdGUgfSBmcm9tICcuL3Nlc3Npb25zJztcblxuY29uc3QgdGV4dCA9ICh2OiB1bmtub3duKSA9PiAodHlwZW9mIHYgPT09ICdzdHJpbmcnICYmIHYgJiYgdiAhPT0gJ251bGwnID8gdiA6IHVuZGVmaW5lZCk7XG5cbmludGVyZmFjZSBLbm93biBleHRlbmRzIFNlc3Npb25Ob3RlIHtcbiAgZmlsZTogVEZpbGU7XG4gIGlkczogc3RyaW5nW107XG59XG5cbmZ1bmN0aW9uIHNlc3Npb25Ob3RlcyhhcHA6IEFwcCk6IEtub3duW10ge1xuICByZXR1cm4gYXBwLnZhdWx0LmdldE1hcmtkb3duRmlsZXMoKS5mbGF0TWFwKChmaWxlKSA9PiB7XG4gICAgY29uc3QgZm0gPSBhcHAubWV0YWRhdGFDYWNoZS5nZXRGaWxlQ2FjaGUoZmlsZSk/LmZyb250bWF0dGVyIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5kZWZpbmVkO1xuICAgIGlmIChmbT8uaGVsZW5pdGUgIT09ICdzZXNzaW9uJykgcmV0dXJuIFtdO1xuICAgIGNvbnN0IGlkcyA9IFt0ZXh0KGZtLmhlbGVuaXRlX3Nlc3Npb24pLCB0ZXh0KGZtLnNlc3Npb25faWQpXS5maWx0ZXIoKGlkKTogaWQgaXMgc3RyaW5nID0+ICEhaWQpO1xuICAgIGlmICghaWRzLmxlbmd0aCkgcmV0dXJuIFtdO1xuICAgIHJldHVybiBbeyBmaWxlLCBpZHMsIGlkOiBpZHNbMF0hLCBuYW1lOiBzZXNzaW9uTmFtZSh0ZXh0KGZtLnRpdGxlKSA/PyBmaWxlLmJhc2VuYW1lLCB0ZXh0KGZtLm9yaWdpbikpLCB0cmFuc2NyaXB0OiB0ZXh0KGZtLnRyYW5zY3JpcHRfcGF0aCkgPz8gJycgfV07XG4gIH0pO1xufVxuXG5leHBvcnQgY29uc3Qgd2l0aFRyYW5zY3JpcHQgPSAoYXBwOiBBcHApOiBTZXNzaW9uTm90ZVtdID0+IHNlc3Npb25Ob3RlcyhhcHApLmZpbHRlcigobikgPT4gbi50cmFuc2NyaXB0KTtcblxuZnVuY3Rpb24gdGFicyhhcHA6IEFwcCk6IE1hcDxzdHJpbmcsIFdvcmtzcGFjZUxlYWY+IHtcbiAgY29uc3Qgb3V0ID0gbmV3IE1hcDxzdHJpbmcsIFdvcmtzcGFjZUxlYWY+KCk7XG4gIGFwcC53b3Jrc3BhY2UuaXRlcmF0ZUFsbExlYXZlcygobGVhZikgPT4ge1xuICAgIGNvbnN0IGlkID0gdGV4dCgobGVhZi52aWV3Py5nZXRTdGF0ZT8uKCkgYXMgeyBzZXNzaW9uSWQ/OiB1bmtub3duIH0gfCB1bmRlZmluZWQpPy5zZXNzaW9uSWQpO1xuICAgIGlmIChpZCAmJiAhb3V0LmhhcyhpZCkpIG91dC5zZXQoaWQsIGxlYWYpO1xuICB9KTtcbiAgcmV0dXJuIG91dDtcbn1cblxuLyoqIFRoZSBpZHMgb2YgdGhlIHNlc3Npb25zIHRoYXQgaGF2ZSBhIHRhYiBvciBhIG5vdGUgdG8gb3Blbi4gKi9cbmV4cG9ydCBjb25zdCBvcGVuYWJsZSA9IChhcHA6IEFwcCk6IFNldDxzdHJpbmc+ID0+IG5ldyBTZXQoWy4uLnRhYnMoYXBwKS5rZXlzKCksIC4uLnNlc3Npb25Ob3RlcyhhcHApLmZsYXRNYXAoKG4pID0+IG4uaWRzKV0pO1xuXG4vKiogU2hvd3MgdGhlIHNlc3Npb24ncyB0YWI7IHdpdGggbm9uZSwgaXRzIG5vdGUgaW4gYSBuZXcgdGFiLiBGYWxzZSB3aGVuIG5laXRoZXIgaXMgdGhlcmUuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gb3BlblNlc3Npb24oYXBwOiBBcHAsIGlkOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgY29uc3Qgbm90ZSA9IHNlc3Npb25Ob3RlcyhhcHApLmZpbmQoKG4pID0+IG4uaWRzLmluY2x1ZGVzKGlkKSk7XG4gIGNvbnN0IG9wZW4gPSB0YWJzKGFwcCk7XG4gIGNvbnN0IHRhYiA9IFtpZCwgLi4uKG5vdGU/LmlkcyA/PyBbXSldLm1hcCgoaSkgPT4gb3Blbi5nZXQoaSkpLmZpbmQoKGwpID0+IGwpO1xuICBpZiAodGFiKSB7XG4gICAgYXdhaXQgYXBwLndvcmtzcGFjZS5yZXZlYWxMZWFmKHRhYik7XG4gICAgYXBwLndvcmtzcGFjZS5zZXRBY3RpdmVMZWFmKHRhYiwgeyBmb2N1czogdHJ1ZSB9KTtcbiAgfSBlbHNlIGlmIChub3RlKSBhd2FpdCBhcHAud29ya3NwYWNlLmdldExlYWYoJ3RhYicpLm9wZW5GaWxlKG5vdGUuZmlsZSk7XG4gIHJldHVybiAhISh0YWIgfHwgbm90ZSk7XG59XG5cbi8qKiBUaGUgZm9sZGVycyBvZiBIZWxlbml0ZSdzIG90aGVyIENsYXVkZSBhY2NvdW50cy4gTm90IGEgZG9jdW1lbnRlZCBBUEksIHNvIGVhY2ggc3RlcCBjaGVja3MgdGhhdCBpdCBpcyB0aGVyZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBhY2NvdW50RGlycyhhcHA6IEFwcCk6IHN0cmluZ1tdIHtcbiAgY29uc3QgYWNjb3VudHM6IHVua25vd24gPSAoYXBwIGFzIGFueSkucGx1Z2lucz8uZ2V0UGx1Z2luPy4oJ2NvcmUtdGVybWluYWwnKT8ubGF1bmNoZXI/LmFjY291bnRzO1xuICByZXR1cm4gQXJyYXkuaXNBcnJheShhY2NvdW50cykgPyBhY2NvdW50cy5tYXAoKGEpID0+IGE/LmRpcikuZmlsdGVyKChkKTogZCBpcyBzdHJpbmcgPT4gdHlwZW9mIGQgPT09ICdzdHJpbmcnICYmIGQuc3RhcnRzV2l0aCgnLycpKSA6IFtdO1xufVxuIiwgIi8vIFRoZSBrZXB0IHRleHRzLCBpbiBhIGZvbGRlciBvdXRzaWRlIHRoZSB2YXVsdC4gRWFjaCBub3RlIGhhcyBhIGZvbGRlciBvZiBpdHMgb3duOiBub3RlLmpzb24sIGFuZCBlYWNoIHRleHQgaXQgbmFtZXMsXG4vLyBjb21wcmVzc2VkLiBBIHRleHQgaXMgb24gZGlzayBiZWZvcmUgbm90ZS5qc29uIG5hbWVzIGl0LCBhbmQgaXMgcmVtb3ZlZCBvbmx5IG9uY2Ugbm90ZS5qc29uIG5vIGxvbmdlciBkb2VzLlxuLy8gTm90aGluZyBpcyByZW1lbWJlcmVkIGJldHdlZW4gY2FsbHMuIENhbGxzIG11c3Qgbm90IG92ZXJsYXA6IGhpc3RvcnkudHMgcnVucyB0aGVtIG9uZSBhdCBhIHRpbWUuXG5pbXBvcnQgeyBjcmVhdGVIYXNoLCByYW5kb21VVUlEIH0gZnJvbSAnbm9kZTpjcnlwdG8nO1xuaW1wb3J0IHsgbWtkaXIsIHJlYWRGaWxlLCByZWFkZGlyLCByZW5hbWUsIHJtLCBzdGF0LCB3cml0ZUZpbGUgfSBmcm9tICdub2RlOmZzL3Byb21pc2VzJztcbmltcG9ydCB7IGpvaW4gfSBmcm9tICdub2RlOnBhdGgnO1xuaW1wb3J0IHsgcHJvbWlzaWZ5IH0gZnJvbSAnbm9kZTp1dGlsJztcbmltcG9ydCB7IGd1bnppcCwgZ3ppcCB9IGZyb20gJ25vZGU6emxpYic7XG5pbXBvcnQgeyBjb21wYXJlLCBjb3VudHMsIHNhbWVUZXh0IH0gZnJvbSAnLi9saW5lcyc7XG5pbXBvcnQgeyBLRVBULCBQQVVTRSwgdHlwZSBCeSB9IGZyb20gJy4vcnVsZXMnO1xuXG5jb25zdCBwYWNrID0gcHJvbWlzaWZ5KGd6aXApO1xuY29uc3QgdW5wYWNrID0gcHJvbWlzaWZ5KGd1bnppcCk7XG5cbi8qKiBUaGUgYWdlbnQgc2Vzc2lvbiBiZWhpbmQgYSBjaGFuZ2UuICovXG5leHBvcnQgaW50ZXJmYWNlIFNlc3Npb24ge1xuICBpZDogc3RyaW5nO1xuICAvKiogV2hhdCBpdCB3YXMgY2FsbGVkIHRoZW4sIHNvIGl0IGNhbiBiZSByZWFkIG9uY2UgdGhlIHNlc3Npb24ncyBub3RlIGlzIGdvbmUuICovXG4gIG5hbWU6IHN0cmluZztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBDaGFuZ2Uge1xuICBpZDogc3RyaW5nO1xuICAvKiogV2hlbiBpdCB3YXMgbWFkZTsgZm9yIHR5cGluZywgd2hlbiBpdCB3YXMgbGFzdCBhZGRlZCB0by4gKi9cbiAgYXQ6IG51bWJlcjtcbiAgYnk6IEJ5O1xuICAvKiogVGhlIHRleHRzIGJlZm9yZSBhbmQgYWZ0ZXIgaXQsIGJ5IG5hbWUuICovXG4gIGJlZm9yZTogc3RyaW5nO1xuICBhZnRlcjogc3RyaW5nO1xuICBhZGRlZDogbnVtYmVyO1xuICByZW1vdmVkOiBudW1iZXI7XG4gIC8qKiBPbmx5IHdoZW4gaXQgaXMgY2VydGFpbi4gKi9cbiAgc2Vzc2lvbj86IFNlc3Npb247XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU3RhdCB7XG4gIG10aW1lOiBudW1iZXI7XG4gIHNpemU6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBOb3RlRmlsZSB7XG4gIHZlcnNpb246IDE7XG4gIHBhdGg6IHN0cmluZztcbiAgLyoqIFRoZSBub3RlIGFzIGxhc3Qgc2Vlbi4gKi9cbiAgaGVhZDogU3RhdCAmIHsgdGV4dDogc3RyaW5nIH07XG4gIC8qKiBPbGRlc3QgZmlyc3QuICovXG4gIGNoYW5nZXM6IENoYW5nZVtdO1xufVxuXG5jb25zdCBGT0xERVIgPSAvXlswLTlhLWZdezQwfSQvO1xuY29uc3QgVEVYVCA9IC9eKFswLTlhLWZdezY0fSlcXC5neiQvO1xuY29uc3QgbmFtZU9mID0gKHRleHQ6IHN0cmluZykgPT4gY3JlYXRlSGFzaCgnc2hhMjU2JykudXBkYXRlKHRleHQsICd1dGY4JykuZGlnZXN0KCdoZXgnKTtcbmNvbnN0IGZvbGRlck9mID0gKHBhdGg6IHN0cmluZykgPT4gY3JlYXRlSGFzaCgnc2hhMScpLnVwZGF0ZShwYXRoLCAndXRmOCcpLmRpZ2VzdCgnaGV4Jyk7XG5jb25zdCBtaXNzaW5nID0gKGU6IHVua25vd24pID0+IChlIGFzIHsgY29kZT86IHN0cmluZyB9IHwgbnVsbCk/LmNvZGUgPT09ICdFTk9FTlQnO1xuXG5leHBvcnQgY2xhc3MgSGlzdG9yeVN0b3JlIHtcbiAgY29uc3RydWN0b3IocmVhZG9ubHkgZGlyOiBzdHJpbmcpIHt9XG5cbiAgcHJpdmF0ZSBhdChwYXRoOiBzdHJpbmcsIC4uLm1vcmU6IHN0cmluZ1tdKTogc3RyaW5nIHtcbiAgICByZXR1cm4gam9pbih0aGlzLmRpciwgZm9sZGVyT2YocGF0aCksIC4uLm1vcmUpO1xuICB9XG5cbiAgLyoqIFRoZSBub3RlJ3MgcmVjb3JkLCBvciBudWxsIHdoZW4gbm90aGluZyBpcyBrZXB0IG9mIGl0LiAqL1xuICBhc3luYyByZWFkKHBhdGg6IHN0cmluZyk6IFByb21pc2U8Tm90ZUZpbGUgfCBudWxsPiB7XG4gICAgbGV0IHJhdzogc3RyaW5nO1xuICAgIHRyeSB7XG4gICAgICByYXcgPSBhd2FpdCByZWFkRmlsZSh0aGlzLmF0KHBhdGgsICdub3RlLmpzb24nKSwgJ3V0ZjgnKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBpZiAobWlzc2luZyhlKSkgcmV0dXJuIG51bGw7XG4gICAgICB0aHJvdyBlO1xuICAgIH1cbiAgICB0cnkge1xuICAgICAgY29uc3Qgbm90ZSA9IEpTT04ucGFyc2UocmF3KSBhcyBOb3RlRmlsZTtcbiAgICAgIGlmIChub3RlLnZlcnNpb24gPT09IDEgJiYgbm90ZS5oZWFkICYmIEFycmF5LmlzQXJyYXkobm90ZS5jaGFuZ2VzKSkgcmV0dXJuIG5vdGU7XG4gICAgfSBjYXRjaCB7IC8qIHNldCBhc2lkZSBiZWxvdyAqLyB9XG4gICAgLy8gTmV2ZXIgd3JpdHRlbiBvdmVyOiBpdHMgdGV4dHMgbWF5IHN0aWxsIGJlIHdhbnRlZC5cbiAgICBhd2FpdCByZW5hbWUodGhpcy5hdChwYXRoKSwgYCR7dGhpcy5hdChwYXRoKX0udW5yZWFkYWJsZS0ke0RhdGUubm93KCl9YCk7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cblxuICAvKiogQSBrZXB0IHRleHQsIGNoZWNrZWQgYWdhaW5zdCBpdHMgbmFtZS4gKi9cbiAgYXN5bmMgdGV4dChwYXRoOiBzdHJpbmcsIG5hbWU6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nPiB7XG4gICAgY29uc3QgdGV4dCA9IChhd2FpdCB1bnBhY2soYXdhaXQgcmVhZEZpbGUodGhpcy5hdChwYXRoLCBgJHtuYW1lfS5nemApKSkpLnRvU3RyaW5nKCd1dGY4Jyk7XG4gICAgaWYgKG5hbWVPZih0ZXh0KSAhPT0gbmFtZSkgdGhyb3cgbmV3IEVycm9yKCdBIGtlcHQgdGV4dCBpcyBkYW1hZ2VkLicpO1xuICAgIHJldHVybiB0ZXh0O1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyB3cml0ZVdob2xlKGZpbGU6IHN0cmluZywgZGF0YTogc3RyaW5nIHwgQnVmZmVyKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgdGVtcCA9IGAke2ZpbGV9LiR7cmFuZG9tVVVJRCgpfS50bXBgO1xuICAgIGF3YWl0IHdyaXRlRmlsZSh0ZW1wLCBkYXRhLCB7IG1vZGU6IDBvNjAwIH0pO1xuICAgIGF3YWl0IHJlbmFtZSh0ZW1wLCBmaWxlKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMga2VlcFRleHQocGF0aDogc3RyaW5nLCB0ZXh0OiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz4ge1xuICAgIGNvbnN0IG5hbWUgPSBuYW1lT2YodGV4dCk7XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuYXQocGF0aCwgYCR7bmFtZX0uZ3pgKTtcbiAgICBpZiAoIShhd2FpdCBzdGF0KGZpbGUpLnRoZW4oKCkgPT4gdHJ1ZSwgKCkgPT4gZmFsc2UpKSkgYXdhaXQgdGhpcy53cml0ZVdob2xlKGZpbGUsIGF3YWl0IHBhY2soQnVmZmVyLmZyb20odGV4dCwgJ3V0ZjgnKSkpO1xuICAgIHJldHVybiBuYW1lO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyB3cml0ZShub3RlOiBOb3RlRmlsZSwgbm93OiBudW1iZXIpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBub3RlLmNoYW5nZXMgPSBub3RlLmNoYW5nZXMuZmlsdGVyKChjKSA9PiBjLmF0ID49IG5vdyAtIEtFUFQpO1xuICAgIGF3YWl0IHRoaXMud3JpdGVXaG9sZSh0aGlzLmF0KG5vdGUucGF0aCwgJ25vdGUuanNvbicpLCBKU09OLnN0cmluZ2lmeShub3RlKSk7XG4gICAgY29uc3QgbmFtZWQgPSBuZXcgU2V0KFtub3RlLmhlYWQudGV4dCwgLi4ubm90ZS5jaGFuZ2VzLmZsYXRNYXAoKGMpID0+IFtjLmJlZm9yZSwgYy5hZnRlcl0pXSk7XG4gICAgZm9yIChjb25zdCBmaWxlIG9mIGF3YWl0IHJlYWRkaXIodGhpcy5hdChub3RlLnBhdGgpKSkge1xuICAgICAgY29uc3QgbmFtZSA9IFRFWFQuZXhlYyhmaWxlKT8uWzFdO1xuICAgICAgaWYgKG5hbWUgJiYgIW5hbWVkLmhhcyhuYW1lKSkgYXdhaXQgcm0odGhpcy5hdChub3RlLnBhdGgsIGZpbGUpLCB7IGZvcmNlOiB0cnVlIH0pO1xuICAgIH1cbiAgfVxuXG4gIC8qKiBSZWNvcmRzIHRoYXQgdGhlIG5vdGUgbm93IHJlYWRzIGB0ZXh0YC4gVGhlIGZpcnN0IHRpbWUsIGl0IGlzIG9ubHkga2VwdC4gUmV0dXJucyB3aGV0aGVyIHRoZSBsaXN0IG9mIGNoYW5nZXMgaXMgYW5vdGhlci4gKi9cbiAgYXN5bmMgcmVjb3JkKHBhdGg6IHN0cmluZywgdGV4dDogc3RyaW5nLCBieTogQnksIG86IHsgbm93OiBudW1iZXI7IHN0YXQ/OiBTdGF0OyBhdD86IG51bWJlciB9KTogUHJvbWlzZTxib29sZWFuPiB7XG4gICAgY29uc3Qgbm90ZSA9IGF3YWl0IHRoaXMucmVhZChwYXRoKTtcbiAgICBjb25zdCBzZWVuID0gby5zdGF0ID8/IHsgbXRpbWU6IDAsIHNpemU6IC0xIH07XG4gICAgaWYgKCFub3RlKSB7XG4gICAgICBhd2FpdCBta2Rpcih0aGlzLmF0KHBhdGgpLCB7IHJlY3Vyc2l2ZTogdHJ1ZSwgbW9kZTogMG83MDAgfSk7XG4gICAgICBhd2FpdCB0aGlzLndyaXRlKHsgdmVyc2lvbjogMSwgcGF0aCwgaGVhZDogeyBtdGltZTogc2Vlbi5tdGltZSwgc2l6ZTogc2Vlbi5zaXplLCB0ZXh0OiBhd2FpdCB0aGlzLmtlZXBUZXh0KHBhdGgsIHRleHQpIH0sIGNoYW5nZXM6IFtdIH0sIG8ubm93KTtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgY29uc3QgZnJvbSA9IG5vdGUuaGVhZC50ZXh0O1xuICAgIGlmIChmcm9tID09PSBuYW1lT2YodGV4dCkpIHtcbiAgICAgIGlmIChvLnN0YXQgJiYgKG5vdGUuaGVhZC5tdGltZSAhPT0gc2Vlbi5tdGltZSB8fCBub3RlLmhlYWQuc2l6ZSAhPT0gc2Vlbi5zaXplKSkgYXdhaXQgdGhpcy53cml0ZSh7IC4uLm5vdGUsIGhlYWQ6IHsgbXRpbWU6IHNlZW4ubXRpbWUsIHNpemU6IHNlZW4uc2l6ZSwgdGV4dDogZnJvbSB9IH0sIG8ubm93KTtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgY29uc3QgbmFtZSA9IGF3YWl0IHRoaXMua2VlcFRleHQocGF0aCwgdGV4dCk7XG4gICAgY29uc3QgY2hhbmdlZCA9IGF3YWl0IHRoaXMuYWRkKG5vdGUsIGZyb20sIG5hbWUsIHRleHQsIGJ5LCBNYXRoLm1pbihvLmF0ID8/IG8ubm93LCBvLm5vdykpO1xuICAgIG5vdGUuaGVhZCA9IHsgbXRpbWU6IHNlZW4ubXRpbWUsIHNpemU6IHNlZW4uc2l6ZSwgdGV4dDogbmFtZSB9O1xuICAgIGF3YWl0IHRoaXMud3JpdGUobm90ZSwgby5ub3cpO1xuICAgIHJldHVybiBjaGFuZ2VkO1xuICB9XG5cbiAgLyoqIEtlZXBzIHdoaWNoIHNlc3Npb24gbWFkZSBhIGNoYW5nZS4gRmFsc2Ugd2hlbiB0aGUgY2hhbmdlIGlzIG5vIGxvbmdlciBrZXB0LiAqL1xuICBhc3luYyBuYW1lKHBhdGg6IHN0cmluZywgaWQ6IHN0cmluZywgc2Vzc2lvbjogU2Vzc2lvbiwgbm93OiBudW1iZXIpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgICBjb25zdCBub3RlID0gYXdhaXQgdGhpcy5yZWFkKHBhdGgpO1xuICAgIGNvbnN0IGNoYW5nZSA9IG5vdGU/LmNoYW5nZXMuZmluZCgoYykgPT4gYy5pZCA9PT0gaWQpO1xuICAgIGlmICghbm90ZSB8fCAhY2hhbmdlKSByZXR1cm4gZmFsc2U7XG4gICAgY2hhbmdlLnNlc3Npb24gPSBzZXNzaW9uO1xuICAgIGF3YWl0IHRoaXMud3JpdGUobm90ZSwgbm93KTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgYWRkKG5vdGU6IE5vdGVGaWxlLCBmcm9tOiBzdHJpbmcsIG5hbWU6IHN0cmluZywgdGV4dDogc3RyaW5nLCBieTogQnksIHRpbWU6IG51bWJlcik6IFByb21pc2U8Ym9vbGVhbj4ge1xuICAgIGNvbnN0IGxhc3QgPSBub3RlLmNoYW5nZXMuYXQoLTEpO1xuICAgIGNvbnN0IGF0ID0gTWF0aC5tYXgodGltZSwgbGFzdD8uYXQgPz8gMCk7XG4gICAgY29uc3Qgam9pbnMgPSBieSA9PT0gJ3lvdScgJiYgbGFzdD8uYnkgPT09ICd5b3UnICYmIGxhc3QuYWZ0ZXIgPT09IGZyb20gJiYgYXQgLSBsYXN0LmF0IDw9IFBBVVNFO1xuICAgIGNvbnN0IGJlZm9yZSA9IGpvaW5zID8gbGFzdC5iZWZvcmUgOiBmcm9tO1xuICAgIGxldCBvbGQ6IHN0cmluZztcbiAgICB0cnkge1xuICAgICAgb2xkID0gYXdhaXQgdGhpcy50ZXh0KG5vdGUucGF0aCwgYmVmb3JlKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zb2xlLmVycm9yKGBbbm90ZS1oaXN0b3J5XSB0aGUgdGV4dCBiZWZvcmUgdGhpcyBjaGFuZ2UgdG8gJHtub3RlLnBhdGh9IGNvdWxkIG5vdCBiZSByZWFkYCwgZSk7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGlmIChqb2lucykgbm90ZS5jaGFuZ2VzLnBvcCgpO1xuICAgIC8vIFR5cGVkIGFuZCB0YWtlbiBiYWNrIGFnYWluLCBvciBvbmx5IG90aGVyIGxpbmUgZW5kczogbm90aGluZyB0byBzZWUuXG4gICAgaWYgKHNhbWVUZXh0KG9sZCwgdGV4dCkpIHJldHVybiBqb2lucztcbiAgICBub3RlLmNoYW5nZXMucHVzaCh7IGlkOiBqb2lucyA/IGxhc3QuaWQgOiByYW5kb21VVUlEKCksIGF0LCBieSwgYmVmb3JlLCBhZnRlcjogbmFtZSwgLi4uY291bnRzKGNvbXBhcmUob2xkLCB0ZXh0KSkgfSk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICAvKiogVHJ1ZSB3aGVuIHRoZSBub3RlIGlzIGFzIGl0IHdhcyBsYXN0IHNlZW4sIHNvIGl0IG5lZWQgbm90IGJlIHJlYWQuIERyb3BzIHdoYXQgaXMgdG9vIG9sZC4gKi9cbiAgYXN5bmMgY3VycmVudChwYXRoOiBzdHJpbmcsIHNlZW46IFN0YXQsIG5vdzogbnVtYmVyKTogUHJvbWlzZTxib29sZWFuPiB7XG4gICAgY29uc3Qgbm90ZSA9IGF3YWl0IHRoaXMucmVhZChwYXRoKTtcbiAgICBpZiAoIW5vdGUpIHJldHVybiBmYWxzZTtcbiAgICBpZiAobm90ZS5jaGFuZ2VzLnNvbWUoKGMpID0+IGMuYXQgPCBub3cgLSBLRVBUKSkgYXdhaXQgdGhpcy53cml0ZShub3RlLCBub3cpO1xuICAgIHJldHVybiBub3RlLmhlYWQubXRpbWUgPT09IHNlZW4ubXRpbWUgJiYgbm90ZS5oZWFkLnNpemUgPT09IHNlZW4uc2l6ZTtcbiAgfVxuXG4gIC8qKiBUaGUgaGlzdG9yeSBnb2VzIHdpdGggdGhlIG5vdGUuIFdoYXQgd2FzIGtlcHQgb2YgYSBub3RlIHRoYXQgd2FzIGF0IGB0b2AgYmVmb3JlIGlzIHJlcGxhY2VkLiAqL1xuICBhc3luYyBtb3ZlKGZyb206IHN0cmluZywgdG86IHN0cmluZywgbm93OiBudW1iZXIpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBub3RlID0gYXdhaXQgdGhpcy5yZWFkKGZyb20pO1xuICAgIGlmICghbm90ZSB8fCBmcm9tID09PSB0bykgcmV0dXJuO1xuICAgIGF3YWl0IHJtKHRoaXMuYXQodG8pLCB7IHJlY3Vyc2l2ZTogdHJ1ZSwgZm9yY2U6IHRydWUgfSk7XG4gICAgYXdhaXQgcmVuYW1lKHRoaXMuYXQoZnJvbSksIHRoaXMuYXQodG8pKTtcbiAgICBhd2FpdCB0aGlzLndyaXRlKHsgLi4ubm90ZSwgcGF0aDogdG8gfSwgbm93KTtcbiAgfVxuXG4gIC8qKiBSZW1vdmVzIHdoYXQgd2FzIGtlcHQgb2Ygbm90ZXMgdGhhdCBhcmUgZ29uZSwgb25jZSBub3RoaW5nIGhhcyBiZWVuIGFkZGVkIHRvIGl0IGZvciAzMCBkYXlzLiAqL1xuICBhc3luYyBkcm9wR29uZShwYXRoczogSXRlcmFibGU8c3RyaW5nPiwgbm93OiBudW1iZXIpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBoZXJlID0gbmV3IFNldChbLi4ucGF0aHNdLm1hcChmb2xkZXJPZikpO1xuICAgIGNvbnN0IG5hbWVzID0gYXdhaXQgcmVhZGRpcih0aGlzLmRpcikuY2F0Y2goKGU6IHVua25vd24pID0+IHtcbiAgICAgIGlmIChtaXNzaW5nKGUpKSByZXR1cm4gW107XG4gICAgICB0aHJvdyBlO1xuICAgIH0pO1xuICAgIGZvciAoY29uc3QgbmFtZSBvZiBuYW1lcykge1xuICAgICAgaWYgKCFGT0xERVIudGVzdChuYW1lKSB8fCBoZXJlLmhhcyhuYW1lKSkgY29udGludWU7XG4gICAgICBjb25zdCBzID0gYXdhaXQgc3RhdChqb2luKHRoaXMuZGlyLCBuYW1lLCAnbm90ZS5qc29uJykpLmNhdGNoKCgpID0+IG51bGwpO1xuICAgICAgaWYgKHMgJiYgcy5tdGltZU1zIDwgbm93IC0gS0VQVCkgYXdhaXQgcm0oam9pbih0aGlzLmRpciwgbmFtZSksIHsgcmVjdXJzaXZlOiB0cnVlLCBmb3JjZTogdHJ1ZSB9KTtcbiAgICB9XG4gIH1cbn1cbiIsICIvLyBUaGUgTm90ZSBoaXN0b3J5IHBhbmUuIEl0IGhhcyBvbmUgc2NyZWVuLCB3aGljaCBmb2xsb3dzIHRoZSBub3RlIHlvdSBhcmUgaW4sIHNvIHRoZXJlIGlzIG5vdGhpbmcgZm9yIEJhY2sgdG8gd2Fsay5cbmltcG9ydCB7IEl0ZW1WaWV3LCBzZXRJY29uLCBzZXRUb29sdGlwLCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSwgdHlwZSBEaWZmTGluZSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIHsgTGlzdGluZyB9IGZyb20gJy4vaGlzdG9yeSc7XG5pbXBvcnQgeyBzdW1tYXJ5IH0gZnJvbSAnLi9saW5lcyc7XG5pbXBvcnQgeyBieURheSwgY2xvY2ssIHR5cGUgQnksIHR5cGUgU2tpcHBlZCB9IGZyb20gJy4vcnVsZXMnO1xuaW1wb3J0IHR5cGUgeyBDaGFuZ2UsIFNlc3Npb24gfSBmcm9tICcuL3N0b3JlJztcblxuZXhwb3J0IGNvbnN0IFZJRVdfVFlQRSA9ICdub3RlLWhpc3RvcnknO1xuXG5leHBvcnQgaW50ZXJmYWNlIEhpc3RvcnlIb3N0IHtcbiAgc3RhdGUoKTogeyBub3RlOiBib29sZWFuOyBsaXN0aW5nOiBMaXN0aW5nIHwgbnVsbDsgZXJyb3I6IHN0cmluZzsgbGltaXQ6IG51bWJlciB9O1xuICAvKiogQW4gb3BlbiByb3cncyBsaW5lcywgb3Igd2h5IHRoZXkgY291bGQgbm90IGJlIHJlYWQ7IG51bGwgd2hpbGUgdGhleSBhcmUgcmVhZDsgdW5kZWZpbmVkIGZvciBhIGNsb3NlZCByb3cuICovXG4gIGxpbmVzT2YoaWQ6IHN0cmluZyk6IERpZmZMaW5lW10gfCBzdHJpbmcgfCBudWxsIHwgdW5kZWZpbmVkO1xuICB0b2dnbGUoaWQ6IHN0cmluZywgb3BlbjogYm9vbGVhbik6IFByb21pc2U8dm9pZD47XG4gIHNob3dNb3JlKCk6IHZvaWQ7XG4gIC8qKiBUaGUgaWRzIG9mIHRoZSBzZXNzaW9ucyB0aGVyZSBpcyBzb21ldGhpbmcgdG8gb3BlbiBvZi4gKi9cbiAgb3BlbmFibGUoKTogU2V0PHN0cmluZz47XG4gIG9wZW5TZXNzaW9uKHNlc3Npb246IFNlc3Npb24pOiBQcm9taXNlPHZvaWQ+O1xuICBnb0JhY2soY2hhbmdlOiBDaGFuZ2UpOiBQcm9taXNlPHZvaWQ+O1xuICByZWZyZXNoKCk6IFByb21pc2U8dm9pZD47XG59XG5cbmNvbnN0IFNPVVJDRTogUmVjb3JkPEJ5LCB7IGljb246IHN0cmluZzsgbGFiZWw6IHN0cmluZyB9PiA9IHtcbiAgeW91OiB7IGljb246ICdwZW5jaWwnLCBsYWJlbDogJ1lvdSB3cm90ZSB0aGlzIGhlcmUnIH0sXG4gIG91dHNpZGU6IHsgaWNvbjogJ2ZpbGUtaW5wdXQnLCBsYWJlbDogJ1dyaXR0ZW4gYnkgYW4gYWdlbnQsIGFub3RoZXIgYXBwIG9yIGEgcGx1Z2luJyB9LFxuICBiYWNrOiB7IGljb246ICdoaXN0b3J5JywgbGFiZWw6ICdZb3Ugd2VudCBiYWNrIHRvIGFuIGVhcmxpZXIgdGV4dCcgfSxcbn07XG5cbmNvbnN0IEFHRU5UID0geyBpY29uOiAnYm90JywgbGFiZWw6ICdXcml0dGVuIGJ5IGFuIGFnZW50JyB9O1xuXG5jb25zdCBOT1RfS0VQVDogUmVjb3JkPFNraXBwZWQsIHN0cmluZz4gPSB7XG4gIHNlc3Npb246ICdDaGFuZ2VzIHRvIGEgc2Vzc2lvblx1MjAxOXMgbm90ZSBhcmUgbm90IGtlcHQ6IEhlbGVuaXRlIHdyaXRlcyBpdCBhbGwgZGF5LicsXG4gIGxhcmdlOiAnQ2hhbmdlcyB0byBub3RlcyBvdmVyIDEgTUIgYXJlIG5vdCBrZXB0LicsXG59O1xuXG5leHBvcnQgY2xhc3MgSGlzdG9yeVZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIGNvbnN0cnVjdG9yKGxlYWY6IFdvcmtzcGFjZUxlYWYsIHByaXZhdGUgaG9zdDogSGlzdG9yeUhvc3QpIHtcbiAgICBzdXBlcihsZWFmKTtcbiAgfVxuXG4gIGdldFZpZXdUeXBlKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuIFZJRVdfVFlQRTtcbiAgfVxuICBnZXREaXNwbGF5VGV4dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiAnTm90ZSBoaXN0b3J5JztcbiAgfVxuICBnZXRJY29uKCk6IHN0cmluZyB7XG4gICAgcmV0dXJuICdoaXN0b3J5JztcbiAgfVxuXG4gIGFzeW5jIG9uT3BlbigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmNvbnRlbnRFbC5hZGRDbGFzcygnbm90ZS1oaXN0b3J5LXZpZXcnKTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgICBhd2FpdCB0aGlzLmhvc3QucmVmcmVzaCgpO1xuICB9XG5cbiAgLyoqIERyYXdzIGV2ZXJ5dGhpbmcgYWdhaW4sIGtlZXBpbmcgdGhlIHNjcm9sbCBhbmQgd2hlcmUgdGhlIGtleWJvYXJkIHdhcy4gKi9cbiAgZHJhdygpOiB2b2lkIHtcbiAgICBjb25zdCBlbCA9IHRoaXMuY29udGVudEVsO1xuICAgIGNvbnN0IHNjcm9sbCA9IGVsLnNjcm9sbFRvcDtcbiAgICBjb25zdCBhY3RpdmUgPSBlbC5vd25lckRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIGNvbnN0IHJvdyA9IGFjdGl2ZSAmJiBlbC5jb250YWlucyhhY3RpdmUpID8gYWN0aXZlLmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1jaGFuZ2VdJyk/LmRhdGFzZXQuY2hhbmdlIDogdW5kZWZpbmVkO1xuICAgIGNvbnN0IGJ1dHRvbiA9IGFjdGl2ZT8udGFnTmFtZSA9PT0gJ0JVVFRPTicgPyBhY3RpdmUuZ2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJykgOiBudWxsO1xuICAgIGVsLmVtcHR5KCk7XG4gICAgdGhpcy5ib2R5KGVsKTtcbiAgICBlbC5zY3JvbGxUb3AgPSBzY3JvbGw7XG4gICAgaWYgKHJvdykgZWwucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oYFtkYXRhLWNoYW5nZT1cIiR7cm93fVwiXSAke2J1dHRvbiA/IGAuaGVsLWNhcmQtaGVhZCBidXR0b25bYXJpYS1sYWJlbD1cIiR7YnV0dG9ufVwiXWAgOiAnLmhlbC1jYXJkLWhlYWQnfWApPy5mb2N1cyh7IHByZXZlbnRTY3JvbGw6IHRydWUgfSk7XG4gIH1cblxuICBwcml2YXRlIGJvZHkoZWw6IEhUTUxFbGVtZW50KTogdm9pZCB7XG4gICAgY29uc3QgeyBub3RlLCBsaXN0aW5nLCBlcnJvciwgbGltaXQgfSA9IHRoaXMuaG9zdC5zdGF0ZSgpO1xuICAgIGlmICghbm90ZSkgcmV0dXJuIHZvaWQgdWkuZW1wdHlTdGF0ZShlbCwgJ09wZW4gYSBub3RlIHRvIHNlZSBpdHMgY2hhbmdlcy4nKTtcbiAgICBpZiAoZXJyb3IpIHJldHVybiB2b2lkIHVpLmVycm9yU3RhdGUoZWwsIGVycm9yLCAoKSA9PiB2b2lkIHRoaXMuaG9zdC5yZWZyZXNoKCkpO1xuICAgIGlmICghbGlzdGluZykgcmV0dXJuO1xuICAgIGNvbnN0IHsgY2hhbmdlcywgc2tpcHBlZCB9ID0gbGlzdGluZztcbiAgICBpZiAoIWNoYW5nZXMubGVuZ3RoKSByZXR1cm4gdm9pZCB1aS5lbXB0eVN0YXRlKGVsLCBza2lwcGVkID8gTk9UX0tFUFRbc2tpcHBlZF0gOiAnTm8gY2hhbmdlcyB5ZXQuIFRoZXkgYXJlIGtlcHQgZnJvbSBub3cgb24uJyk7XG4gICAgaWYgKHNraXBwZWQpIHVpLmNhbGxvdXQoZWwsIHsgdG9uZTogJ2luZm8nLCB0ZXh0OiBOT1RfS0VQVFtza2lwcGVkXSB9KTtcbiAgICBjb25zdCBzaG93biA9IGNoYW5nZXMuc2xpY2UoLWxpbWl0KTtcbiAgICBjb25zdCBvcGVuYWJsZSA9IHNob3duLnNvbWUoKGMpID0+IGMuc2Vzc2lvbikgPyB0aGlzLmhvc3Qub3BlbmFibGUoKSA6IG5ldyBTZXQ8c3RyaW5nPigpO1xuICAgIGZvciAoY29uc3QgeyBkYXksIGNoYW5nZXM6IG1hZGUgfSBvZiBieURheShzaG93biwgRGF0ZS5ub3coKSkpIHtcbiAgICAgIHVpLnNlY3Rpb25IZWFkaW5nKGVsLCB7IHRpdGxlOiBkYXksIGxldmVsOiAzIH0pO1xuICAgICAgZm9yIChjb25zdCBjaGFuZ2Ugb2YgbWFkZSkgdGhpcy5yb3coZWwsIGNoYW5nZSwgb3BlbmFibGUpO1xuICAgIH1cbiAgICBjb25zdCBvbGRlciA9IGNoYW5nZXMubGVuZ3RoIC0gbGltaXQ7XG4gICAgaWYgKG9sZGVyID4gMCkgdWkuYnV0dG9uKGVsLCB7IHRleHQ6IGAke29sZGVyfSBvbGRlcmAsIGljb246ICdjaGV2cm9uLWRvd24nLCBvbkNsaWNrOiAoKSA9PiB0aGlzLmhvc3Quc2hvd01vcmUoKSB9KTtcbiAgfVxuXG4gIHByaXZhdGUgcm93KGVsOiBIVE1MRWxlbWVudCwgY2hhbmdlOiBDaGFuZ2UsIG9wZW5hYmxlOiBTZXQ8c3RyaW5nPik6IHZvaWQge1xuICAgIGNvbnN0IGxpbmVzID0gdGhpcy5ob3N0LmxpbmVzT2YoY2hhbmdlLmlkKTtcbiAgICBjb25zdCBjYXJkID0gdWkuZGlzY2xvc3VyZShlbCwge1xuICAgICAgdGl0bGU6IGNsb2NrKGNoYW5nZS5hdCksXG4gICAgICBjb21wYWN0OiB0cnVlLFxuICAgICAgc3VtbWFyeTogc3VtbWFyeShjaGFuZ2UpLFxuICAgICAgb3BlbjogbGluZXMgIT0gbnVsbCxcbiAgICAgIG9uVG9nZ2xlOiAob3BlbikgPT4gdm9pZCB0aGlzLmhvc3QudG9nZ2xlKGNoYW5nZS5pZCwgb3BlbiksXG4gICAgfSk7XG4gICAgY2FyZC5lbC5kYXRhc2V0LmNoYW5nZSA9IGNoYW5nZS5pZDtcbiAgICBjb25zdCB7IGljb24sIGxhYmVsIH0gPSBjaGFuZ2Uuc2Vzc2lvbiA/IEFHRU5UIDogU09VUkNFW2NoYW5nZS5ieV07XG4gICAgY29uc3Qgc291cmNlID0gY2FyZC5sZWFkLmNyZWF0ZVNwYW4oeyBhdHRyOiB7IHJvbGU6ICdpbWcnLCAnYXJpYS1sYWJlbCc6IGxhYmVsIH0gfSk7XG4gICAgc2V0SWNvbihzb3VyY2UsIGljb24pO1xuICAgIHNldFRvb2x0aXAoc291cmNlLCBsYWJlbCk7XG4gICAgY29uc3QgeyBzZXNzaW9uIH0gPSBjaGFuZ2U7XG4gICAgaWYgKHNlc3Npb24pIHtcbiAgICAgIGNvbnN0IG5hbWUgPSBjYXJkLmhlYWQucXVlcnlTZWxlY3RvcignLmhlbC1kaXNjbG9zdXJlLWhlYWRpbmcnKT8uY3JlYXRlRGl2KHsgY2xzOiAnbm90ZS1oaXN0b3J5LXNlc3Npb24nLCB0ZXh0OiBzZXNzaW9uLm5hbWUgfSk7XG4gICAgICBpZiAobmFtZSkgc2V0VG9vbHRpcChuYW1lLCBzZXNzaW9uLm5hbWUpO1xuICAgICAgaWYgKG9wZW5hYmxlLmhhcyhzZXNzaW9uLmlkKSkgdWkuYnV0dG9uKGNhcmQuaGVhZCwgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICdhcnJvdy11cC1yaWdodCcsIGxhYmVsOiAnT3BlbiB0aGUgc2Vzc2lvbicsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdGhpcy5ob3N0Lm9wZW5TZXNzaW9uKHNlc3Npb24pIH0pO1xuICAgIH1cbiAgICB1aS5idXR0b24oY2FyZC5oZWFkLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ3VuZG8tMicsIGxhYmVsOiAnR28gYmFjayB0byBiZWZvcmUgdGhpcyBjaGFuZ2UnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHRoaXMuaG9zdC5nb0JhY2soY2hhbmdlKSB9KTtcbiAgICBpZiAodHlwZW9mIGxpbmVzID09PSAnc3RyaW5nJykgdWkuZXJyb3JTdGF0ZShjYXJkLmJvZHksIGxpbmVzKTtcbiAgICBlbHNlIGlmIChsaW5lcykgdWkuZGlmZihjYXJkLmJvZHksIGxpbmVzLCB7IGxhYmVsOiBgQ2hhbmdlZCBsaW5lcywgJHtjbG9jayhjaGFuZ2UuYXQpfWAgfSk7XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUNBLElBQUFBLG9CQUFxQjtBQUNyQixJQUFBQyxtQkFBa0Q7QUFDbEQsSUFBQUMsbUJBQWtDOzs7QUNDbEMsSUFBTSxZQUFZO0FBR1gsSUFBTSxRQUFRLENBQUNDLFVBQXlCQSxNQUFLLFFBQVEsVUFBVSxJQUFJO0FBQ25FLElBQU0sV0FBVyxDQUFDLEdBQVcsTUFBdUIsTUFBTSxLQUFLLE1BQU0sQ0FBQyxNQUFNLE1BQU0sQ0FBQztBQUsxRixTQUFTLE1BQU0sR0FBc0IsR0FBc0IsS0FBNEI7QUFDckYsUUFBTSxJQUFJLEVBQUU7QUFDWixRQUFNLElBQUksRUFBRTtBQUNaLFFBQU0sT0FBTyxLQUFLLElBQUksSUFBSSxHQUFHLEdBQUc7QUFDaEMsUUFBTSxLQUFLLElBQUksV0FBVyxJQUFJLE9BQU8sQ0FBQztBQUN0QyxRQUFNLE1BQU0sT0FBTztBQUNuQixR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LFlBQVksS0FBSyxLQUFLLFFBQVEsRUFBRSxFQUFHO0FBQzdDLHdCQUFHLE9BQU8sR0FBRyxRQUFRLElBQUksb0JBQW9CO0FBQzdDLFNBQUssS0FBSztBQUFBLEVBQ1o7QUFBQSxFQUVBLFdBQWlCO0FBQ2YsU0FBSyxTQUFTO0FBQ2QsU0FBSyxLQUFLO0FBQUEsRUFDWjtBQUFBLEVBRUEsTUFBTSxPQUFPLFFBQStCO0FBQzFDLFVBQU0sT0FBTyxLQUFLO0FBQ2xCLFFBQUksQ0FBQyxRQUFRLEtBQUssTUFBTztBQUN6QixTQUFLLFFBQVE7QUFDYixRQUFJO0FBQ0YsWUFBTSxPQUFPLE1BQU0sS0FBSyxRQUFRLE9BQU8sS0FBSyxNQUFNLE9BQU8sRUFBRTtBQUMzRCwwQkFBRyxPQUFPLE9BQU8sR0FBRyxLQUFLLFFBQVEsc0JBQXNCLE1BQU0sT0FBTyxFQUFFLENBQUMsS0FBSyxHQUFHLEtBQUssUUFBUSxtQ0FBbUMsTUFBTSxPQUFPLEVBQUUsQ0FBQyxFQUFFO0FBQUEsSUFDbkosU0FBUyxHQUFHO0FBQ1YsMEJBQUcsT0FBTyxzQkFBc0IsUUFBUSxDQUFDLENBQUMsSUFBSSxFQUFFLE1BQU0sUUFBUSxDQUFDO0FBQUEsSUFDakUsVUFBRTtBQUNBLFdBQUssUUFBUTtBQUFBLElBQ2Y7QUFBQSxFQUNGO0FBQUE7QUFBQSxFQUdBLE1BQWMsUUFBUSxNQUE0QjtBQUNoRCxRQUFJLEtBQUssSUFBSSxVQUFVLGNBQWMsTUFBTSxLQUFNLE9BQU0sS0FBSyxJQUFJLFVBQVUsUUFBUSxLQUFLLEVBQUUsU0FBUyxJQUFJO0FBQ3RHLFNBQUssT0FBTyxJQUFJO0FBQ2hCLFVBQU0sS0FBSyxTQUFTO0FBQUEsRUFDdEI7QUFBQSxFQUVBLE1BQU0sV0FBMEI7QUFDOUIsVUFBTSxLQUFLLElBQUksVUFBVSxlQUFlLFdBQVcsU0FBUyxFQUFFLFFBQVEsTUFBTSxRQUFRLEtBQUssQ0FBQztBQUMxRixVQUFNLEtBQUssUUFBUTtBQUFBLEVBQ3JCO0FBQ0Y7IiwKICAibmFtZXMiOiBbImltcG9ydF9ub2RlX3BhdGgiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJ0ZXh0IiwgImZvdW5kIiwgIngiLCAiayIsICJzYW1lIiwgInRleHQiLCAiaSIsICJ0aW1lIiwgInRleHQiLCAidGltZSIsICJzdGF0IiwgInRleHQiLCAiaW1wb3J0X3Byb21pc2VzIiwgImltcG9ydF9ub2RlX3BhdGgiLCAiaW1wb3J0X25vZGVfb3MiLCAiaW1wb3J0X25vZGVfcGF0aCIsICJ0ZXh0IiwgInRpbWUiLCAiZm91bmQiLCAiYWNjb3VudERpcnMiLCAid2FpdCIsICJ0ZXh0IiwgIm9wZW4iLCAiaW1wb3J0X25vZGVfY3J5cHRvIiwgImltcG9ydF9wcm9taXNlcyIsICJpbXBvcnRfbm9kZV9wYXRoIiwgInRleHQiLCAidGltZSIsICJuYW1lcyIsICJpbXBvcnRfb2JzaWRpYW4iLCAic2tpcHBlZCIsICJvcGVuYWJsZSIsICJvcGVuIiwgIm9wZW4iXQp9Cg==
