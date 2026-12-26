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
var import_obsidian3 = require("obsidian");
var import_helenite2 = require("helenite");

// src/lines.ts
var MAX_EDITS = 2e3;
var plain = (text) => text.replace(/\r\n?/g, "\n");
var sameText = (a, b) => a === b || plain(a) === plain(b);
function edits(a, b, max) {
  const n = a.length;
  const m = b.length;
  const most = Math.min(n + m, max);
  const at = new Int32Array(2 * most + 3);
  const mid = most + 1;
  const trace = [];
  let found = -1;
  for (let d = 0; d <= most && found < 0; d++) {
    trace.push(at.slice(mid - d - 1, mid + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x2 = k === -d || k !== d && at[mid + k - 1] < at[mid + k + 1] ? at[mid + k + 1] : at[mid + k - 1] + 1;
      while (x2 < n && x2 - k < m && a[x2] === b[x2 - k]) x2++;
      at[mid + k] = x2;
      if (x2 >= n && x2 - k >= m) {
        found = d;
        break;
      }
    }
  }
  if (found < 0) return null;
  const out = [];
  let x = n;
  let y = m;
  for (let d = found; d >= 0; d--) {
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
  const split = (text) => text === "" ? [] : text.split("\n");
  let [old, now] = [plain(before), plain(after)];
  const ended = [old, now].map((text) => text.replace(/\n$/, ""));
  if (ended[0] !== ended[1]) [old, now] = ended;
  const a = split(old);
  const b = split(now);
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const same = (texts) => texts.map((text) => ({ kind: "same", text }));
  const went = a.slice(head, a.length - tail);
  const came = b.slice(head, b.length - tail);
  const middle = edits(went, came, MAX_EDITS) ?? [...went.map((text) => ({ kind: "removed", text })), ...came.map((text) => ({ kind: "added", text }))];
  return [...same(a.slice(0, head)), ...grouped(middle), ...same(a.slice(a.length - tail))];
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
function isSession(text) {
  const props = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text)?.[1];
  return !!props && /^helenite:[ \t]*(["']?)session\1[ \t]*\r?$/m.test(props);
}
function skipped(text) {
  if (Buffer.byteLength(text, "utf8") > MAX_SIZE) return "large";
  return isSession(text) ? "session" : null;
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
var dayStart = (time) => new Date(time).setHours(0, 0, 0, 0);
function dayName(time, now) {
  const day = dayStart(time);
  if (day === dayStart(now)) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (day === dayStart(yesterday.getTime())) return "Yesterday";
  const year = new Date(time).getFullYear() === new Date(now).getFullYear() ? void 0 : "numeric";
  return new Date(time).toLocaleDateString(void 0, { weekday: "long", day: "numeric", month: "long", year });
}
var clock = (time) => new Date(time).toLocaleTimeString(void 0, { timeStyle: "short" });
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
  constructor(store, notes, changed, now = Date.now, settle = 400) {
    this.store = store;
    this.notes = notes;
    this.changed = changed;
    this.now = now;
    this.settle = settle;
  }
  store;
  notes;
  changed;
  now;
  settle;
  tail = Promise.resolve();
  /** The text a note is being taken back to, so its change is told from one from outside. */
  goingTo = /* @__PURE__ */ new Map();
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
      let text = await o.text;
      const head = await this.headText(o.path);
      if (!text && head && !o.saving) {
        await wait(this.settle);
        text = await this.notes.read(o.path);
      }
      let any = false;
      for (const typed of o.typed) if (typed !== text && !skipped(typed)) any = await this.store.record(o.path, typed, "you", { now: this.now() }) || any;
      if (!skipped(text)) any = await this.store.record(o.path, text, this.source(o, head, text), { now: this.now(), stat: o.stat }) || any;
      if (any) this.changed(o.path);
    }).catch(this.failed(o.path));
  }
  source(o, head, text) {
    if (this.goingTo.get(o.path) === text) return "back";
    return o.saving || o.ticked && head !== null && isTick(head, text) ? "you" : "outside";
  }
  async headText(path) {
    const note = await this.store.read(path);
    return note && this.store.text(path, note.head.text).catch(() => null);
  }
  /** Keeps the note as it is now, unless it is as last seen. What changed while Helenite was closed is one change. */
  check(path, stat2) {
    if (stat2.size > MAX_SIZE) return Promise.resolve();
    return this.next(async () => {
      if (await this.store.current(path, stat2, this.now())) return;
      const text = await this.notes.read(path);
      if (!skipped(text) && await this.store.record(path, text, "outside", { now: this.now(), stat: stat2, at: stat2.mtime })) this.changed(path);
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
  async replace(path, expected, text) {
    const file = this.file(path);
    if (!Buffer.from(await this.app.vault.readBinary(file)).equals(Buffer.from(expected, "utf8"))) {
      if (await this.app.vault.read(file) !== expected) return false;
      throw new Error("The note is not saved as UTF-8, so its text could be damaged.");
    }
    let done = false;
    await this.app.vault.process(file, (now) => {
      if (now !== expected || typedIn(viewsOf(this.app, file)).length || viewsOf(this.app, file).some((v) => v.saving)) return now;
      done = true;
      return text;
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

// src/store.ts
var import_node_crypto2 = require("crypto");
var import_promises2 = require("fs/promises");
var import_node_path2 = require("path");
var import_node_util = require("util");
var import_node_zlib = require("zlib");
var pack = (0, import_node_util.promisify)(import_node_zlib.gzip);
var unpack = (0, import_node_util.promisify)(import_node_zlib.gunzip);
var FOLDER = /^[0-9a-f]{40}$/;
var TEXT = /^([0-9a-f]{64})\.gz$/;
var nameOf = (text) => (0, import_node_crypto2.createHash)("sha256").update(text, "utf8").digest("hex");
var folderOf = (path) => (0, import_node_crypto2.createHash)("sha1").update(path, "utf8").digest("hex");
var missing = (e) => e?.code === "ENOENT";
var HistoryStore = class {
  constructor(dir) {
    this.dir = dir;
  }
  dir;
  at(path, ...more) {
    return (0, import_node_path2.join)(this.dir, folderOf(path), ...more);
  }
  /** The note's record, or null when nothing is kept of it. */
  async read(path) {
    let raw;
    try {
      raw = await (0, import_promises2.readFile)(this.at(path, "note.json"), "utf8");
    } catch (e) {
      if (missing(e)) return null;
      throw e;
    }
    try {
      const note = JSON.parse(raw);
      if (note.version === 1 && note.head && Array.isArray(note.changes)) return note;
    } catch {
    }
    await (0, import_promises2.rename)(this.at(path), `${this.at(path)}.unreadable-${Date.now()}`);
    return null;
  }
  /** A kept text, checked against its name. */
  async text(path, name) {
    const text = (await unpack(await (0, import_promises2.readFile)(this.at(path, `${name}.gz`)))).toString("utf8");
    if (nameOf(text) !== name) throw new Error("A kept text is damaged.");
    return text;
  }
  async writeWhole(file, data) {
    const temp = `${file}.${(0, import_node_crypto2.randomUUID)()}.tmp`;
    await (0, import_promises2.writeFile)(temp, data, { mode: 384 });
    await (0, import_promises2.rename)(temp, file);
  }
  async keepText(path, text) {
    const name = nameOf(text);
    const file = this.at(path, `${name}.gz`);
    if (!await (0, import_promises2.stat)(file).then(() => true, () => false)) await this.writeWhole(file, await pack(Buffer.from(text, "utf8")));
    return name;
  }
  async write(note, now) {
    note.changes = note.changes.filter((c) => c.at >= now - KEPT);
    await this.writeWhole(this.at(note.path, "note.json"), JSON.stringify(note));
    const named = /* @__PURE__ */ new Set([note.head.text, ...note.changes.flatMap((c) => [c.before, c.after])]);
    for (const file of await (0, import_promises2.readdir)(this.at(note.path))) {
      const name = TEXT.exec(file)?.[1];
      if (name && !named.has(name)) await (0, import_promises2.rm)(this.at(note.path, file), { force: true });
    }
  }
  /** Records that the note now reads `text`. The first time, it is only kept. Returns whether the list of changes is another. */
  async record(path, text, by, o) {
    const note = await this.read(path);
    const seen = o.stat ?? { mtime: 0, size: -1 };
    if (!note) {
      await (0, import_promises2.mkdir)(this.at(path), { recursive: true, mode: 448 });
      await this.write({ version: 1, path, head: { mtime: seen.mtime, size: seen.size, text: await this.keepText(path, text) }, changes: [] }, o.now);
      return false;
    }
    const from = note.head.text;
    if (from === nameOf(text)) {
      if (o.stat && (note.head.mtime !== seen.mtime || note.head.size !== seen.size)) await this.write({ ...note, head: { mtime: seen.mtime, size: seen.size, text: from } }, o.now);
      return false;
    }
    const name = await this.keepText(path, text);
    const changed = await this.add(note, from, name, text, by, Math.min(o.at ?? o.now, o.now));
    note.head = { mtime: seen.mtime, size: seen.size, text: name };
    await this.write(note, o.now);
    return changed;
  }
  async add(note, from, name, text, by, time) {
    const last = note.changes.at(-1);
    const at = Math.max(time, last?.at ?? 0);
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
    if (sameText(old, text)) return joins;
    note.changes.push({ id: joins ? last.id : (0, import_node_crypto2.randomUUID)(), at, by, before, after: name, ...counts(compare(old, text)) });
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
    await (0, import_promises2.rm)(this.at(to), { recursive: true, force: true });
    await (0, import_promises2.rename)(this.at(from), this.at(to));
    await this.write({ ...note, path: to }, now);
  }
  /** Removes what was kept of notes that are gone, once nothing has been added to it for 30 days. */
  async dropGone(paths, now) {
    const here = new Set([...paths].map(folderOf));
    const names = await (0, import_promises2.readdir)(this.dir).catch((e) => {
      if (missing(e)) return [];
      throw e;
    });
    for (const name of names) {
      if (!FOLDER.test(name) || here.has(name)) continue;
      const s = await (0, import_promises2.stat)((0, import_node_path2.join)(this.dir, name, "note.json")).catch(() => null);
      if (s && s.mtimeMs < now - KEPT) await (0, import_promises2.rm)((0, import_node_path2.join)(this.dir, name), { recursive: true, force: true });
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
    const onButton = active?.tagName === "BUTTON";
    el.empty();
    this.body(el);
    el.scrollTop = scroll;
    if (row) el.querySelector(`[data-change="${row}"] ${onButton ? ".hel-card-head button" : ".hel-card-head"}`)?.focus({ preventScroll: true });
  }
  body(el) {
    const { note, listing, error, limit } = this.host.state();
    if (!note) return void import_helenite.ui.emptyState(el, "Open a note to see its changes.");
    if (error) return void import_helenite.ui.errorState(el, error, () => void this.host.refresh());
    if (!listing) return;
    const { changes, skipped: skipped2 } = listing;
    if (!changes.length) return void import_helenite.ui.emptyState(el, skipped2 ? NOT_KEPT[skipped2] : "No changes yet. They are kept from now on.");
    if (skipped2) import_helenite.ui.callout(el, { tone: "info", text: NOT_KEPT[skipped2] });
    for (const { day, changes: made } of byDay(changes.slice(-limit), Date.now())) {
      import_helenite.ui.sectionHeading(el, { title: day, level: 3 });
      for (const change of made) this.row(el, change);
    }
    const older = changes.length - limit;
    if (older > 0) import_helenite.ui.button(el, { text: `${older} older`, icon: "chevron-down", onClick: () => this.host.showMore() });
  }
  row(el, change) {
    const lines = this.host.linesOf(change.id);
    const card = import_helenite.ui.disclosure(el, {
      title: clock(change.at),
      compact: true,
      summary: summary(change),
      open: lines != null,
      onToggle: (open) => void this.host.toggle(change.id, open)
    });
    card.el.dataset.change = change.id;
    const { icon, label } = SOURCE[change.by];
    const source = card.lead.createSpan({ attr: { role: "img", "aria-label": label } });
    (0, import_obsidian2.setIcon)(source, icon);
    (0, import_obsidian2.setTooltip)(source, label);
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
    this.history = new History(store, new VaultNotes(this.app), (path) => {
      if (path === this.file?.path) void this.refresh();
    });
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
  async toggle(id, open) {
    if (!open) {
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2xpbmVzLnRzIiwgIi4uL3NyYy9ydWxlcy50cyIsICIuLi9zcmMvaGlzdG9yeS50cyIsICIuLi9zcmMvbm90ZXMudHMiLCAiLi4vc3JjL3N0b3JlLnRzIiwgIi4uL3NyYy92aWV3LnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBOb3RlIGhpc3Rvcnk6IGV2ZXJ5IGNoYW5nZSB0byBhIG5vdGUsIHlvdXJzIG9yIGZyb20gb3V0c2lkZSB0aGUgZWRpdG9yLCBhbmQgYSB3YXkgYmFjayB0byBiZWZvcmUgaXQuXG5pbXBvcnQgeyBQbHVnaW4sIFRGaWxlLCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSwgdHlwZSBEaWZmTGluZSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IEhpc3RvcnksIHR5cGUgTGlzdGluZyB9IGZyb20gJy4vaGlzdG9yeSc7XG5pbXBvcnQgeyBWYXVsdE5vdGVzLCBoaXN0b3J5Rm9sZGVyLCB0eXBlZEluLCB2aWV3c09mIH0gZnJvbSAnLi9ub3Rlcyc7XG5pbXBvcnQgeyBNQVhfU0laRSwgY2xvY2sgfSBmcm9tICcuL3J1bGVzJztcbmltcG9ydCB7IEhpc3RvcnlTdG9yZSwgdHlwZSBDaGFuZ2UgfSBmcm9tICcuL3N0b3JlJztcbmltcG9ydCB7IEhpc3RvcnlWaWV3LCBWSUVXX1RZUEUsIHR5cGUgSGlzdG9yeUhvc3QgfSBmcm9tICcuL3ZpZXcnO1xuXG5jb25zdCBQQUdFID0gNTA7XG4vKiogSG93IGxvbmcgYWZ0ZXIgYSBjbGljayBvbiBhIGJveCB0aGUgdmF1bHQncyB3cml0ZSBvZiBpdCBpcyB0YWtlbiBmb3IgeW91cnMuICovXG5jb25zdCBUSUNLID0gMjAwMDtcbmNvbnN0IERBWSA9IDI0ICogNjAgKiA2MF8wMDA7XG5jb25zdCBtZXNzYWdlID0gKGU6IHVua25vd24pID0+IChlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSkpO1xuY29uc3QgaXNOb3RlID0gKGZpbGU6IHVua25vd24pOiBmaWxlIGlzIFRGaWxlID0+IGZpbGUgaW5zdGFuY2VvZiBURmlsZSAmJiBmaWxlLmV4dGVuc2lvbiA9PT0gJ21kJztcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgTm90ZUhpc3RvcnlQbHVnaW4gZXh0ZW5kcyBQbHVnaW4gaW1wbGVtZW50cyBIaXN0b3J5SG9zdCB7XG4gIHByaXZhdGUgaGlzdG9yeSE6IEhpc3Rvcnk7XG4gIHByaXZhdGUgZmlsZTogVEZpbGUgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBsaXN0aW5nOiBMaXN0aW5nIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZXJyb3IgPSAnJztcbiAgcHJpdmF0ZSBsaW1pdCA9IFBBR0U7XG4gIC8qKiBUaGUgcm93cyB0aGF0IGFyZSBvcGVuLCB3aXRoIHRoZWlyIGxpbmVzIG9uY2UgcmVhZC4gKi9cbiAgcHJpdmF0ZSBvcGVuID0gbmV3IE1hcDxzdHJpbmcsIERpZmZMaW5lW10gfCBzdHJpbmcgfCBudWxsPigpO1xuICBwcml2YXRlIHJlYWRpbmdzID0gMDtcbiAgcHJpdmF0ZSBnb2luZyA9IGZhbHNlO1xuICBwcml2YXRlIHRpY2tlZEF0ID0gMDtcbiAgcHJpdmF0ZSBzdG9wcGVkID0gZmFsc2U7XG5cbiAgYXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHN0b3JlID0gbmV3IEhpc3RvcnlTdG9yZShhd2FpdCBoaXN0b3J5Rm9sZGVyKHRoaXMuYXBwKSk7XG4gICAgdGhpcy5oaXN0b3J5ID0gbmV3IEhpc3Rvcnkoc3RvcmUsIG5ldyBWYXVsdE5vdGVzKHRoaXMuYXBwKSwgKHBhdGgpID0+IHtcbiAgICAgIGlmIChwYXRoID09PSB0aGlzLmZpbGU/LnBhdGgpIHZvaWQgdGhpcy5yZWZyZXNoKCk7XG4gICAgfSk7XG4gICAgdGhpcy5yZWdpc3RlclZpZXcoVklFV19UWVBFLCAobGVhZjogV29ya3NwYWNlTGVhZikgPT4gbmV3IEhpc3RvcnlWaWV3KGxlYWYsIHRoaXMpKTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4nLCBuYW1lOiAnU2hvdycsIGljb246ICdoaXN0b3J5JywgY2FsbGJhY2s6ICgpID0+IHZvaWQgdGhpcy5vcGVuVmlldygpIH0pO1xuICAgIHRoaXMucmVnaXN0ZXIoKCkgPT4gKHRoaXMuc3RvcHBlZCA9IHRydWUpKTtcbiAgICBjb25zdCB7IHdvcmtzcGFjZSwgdmF1bHQgfSA9IHRoaXMuYXBwO1xuICAgIHRoaXMud2F0Y2hUaWNrcyhkb2N1bWVudCk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHdvcmtzcGFjZS5vbignd2luZG93LW9wZW4nLCAod2luKSA9PiB0aGlzLndhdGNoVGlja3Mod2luLmRvYykpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQod29ya3NwYWNlLm9uKCdmaWxlLW9wZW4nLCAoZmlsZSkgPT4gdGhpcy5mb2xsb3coZmlsZSkpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQod29ya3NwYWNlLm9uKCdhY3RpdmUtbGVhZi1jaGFuZ2UnLCAobGVhZikgPT4gdGhpcy5mb2xsb3coKGxlYWY/LnZpZXcgYXMgeyBmaWxlPzogdW5rbm93biB9IHwgdW5kZWZpbmVkKT8uZmlsZSkpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQoXG4gICAgICB3b3Jrc3BhY2Uub24oJ2ZpbGUtbWVudScsIChtZW51LCBmaWxlKSA9PiB7XG4gICAgICAgIGlmIChpc05vdGUoZmlsZSkpIG1lbnUuYWRkSXRlbSgoaXRlbSkgPT4gaXRlbS5zZXRUaXRsZSgnTm90ZSBoaXN0b3J5Jykuc2V0SWNvbignaGlzdG9yeScpLnNldFNlY3Rpb24oJ25vdGUtaGlzdG9yeScpLm9uQ2xpY2soKCkgPT4gdm9pZCB0aGlzLm9wZW5Gb3IoZmlsZSkpKTtcbiAgICAgIH0pLFxuICAgICk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHZhdWx0Lm9uKCdtb2RpZnknLCAoZmlsZSkgPT4gdGhpcy5zYXcoZmlsZSkpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQoXG4gICAgICB2YXVsdC5vbigncmVuYW1lJywgKGZpbGUsIGZyb20pID0+IHtcbiAgICAgICAgaWYgKCFpc05vdGUoZmlsZSkpIHJldHVybjtcbiAgICAgICAgdm9pZCB0aGlzLmhpc3RvcnkubW92ZWQoZnJvbSwgZmlsZS5wYXRoKTtcbiAgICAgICAgLy8gSXQgbWF5IG5vdCBoYXZlIGJlZW4gYSBub3RlIGJlZm9yZSwgb3Igbm90IG9uZSB0aGF0IHdhcyBrZXB0IHlldC5cbiAgICAgICAgdm9pZCB0aGlzLmhpc3RvcnkuY2hlY2soZmlsZS5wYXRoLCB7IG10aW1lOiBmaWxlLnN0YXQubXRpbWUsIHNpemU6IGZpbGUuc3RhdC5zaXplIH0pO1xuICAgICAgfSksXG4gICAgKTtcbiAgICB3b3Jrc3BhY2Uub25MYXlvdXRSZWFkeSgoKSA9PiB7XG4gICAgICAvLyBBIHZhdWx0IHRlbGxzIG9mIGV2ZXJ5IGZpbGUgaXQgZmluZHMgd2hpbGUgaXQgb3BlbnM7IG9ubHkgd2hhdCBpcyBtYWRlIGxhdGVyIGlzIG5ldy5cbiAgICAgIHRoaXMucmVnaXN0ZXJFdmVudCh2YXVsdC5vbignY3JlYXRlJywgKGZpbGUpID0+IHRoaXMuc2F3KGZpbGUpKSk7XG4gICAgICB0aGlzLmZvbGxvdyh3b3Jrc3BhY2UuZ2V0QWN0aXZlRmlsZSgpKTtcbiAgICAgIHZvaWQgdGhpcy5sb29rQXRBbGwoKTtcbiAgICB9KTtcbiAgICB0aGlzLnJlZ2lzdGVySW50ZXJ2YWwod2luZG93LnNldEludGVydmFsKCgpID0+IHZvaWQgdGhpcy5sb29rQXRBbGwoKSwgREFZKSk7XG4gIH1cblxuICAvKiogTXVzdCByZWFkIHRoZSB2aWV3cyBhdCBvbmNlOiBgc2F2aW5nYCBpcyBzZXQgb25seSB3aGlsZSB0aGUgZXZlbnQgaXMgYmVpbmcgdG9sZC4gKi9cbiAgcHJpdmF0ZSBzYXcoZmlsZTogdW5rbm93bik6IHZvaWQge1xuICAgIGlmICghaXNOb3RlKGZpbGUpIHx8IGZpbGUuc3RhdC5zaXplID4gTUFYX1NJWkUpIHJldHVybjtcbiAgICBjb25zdCB2aWV3cyA9IHZpZXdzT2YodGhpcy5hcHAsIGZpbGUpO1xuICAgIHZvaWQgdGhpcy5oaXN0b3J5LnNhdyh7XG4gICAgICBwYXRoOiBmaWxlLnBhdGgsXG4gICAgICBzdGF0OiB7IG10aW1lOiBmaWxlLnN0YXQubXRpbWUsIHNpemU6IGZpbGUuc3RhdC5zaXplIH0sXG4gICAgICB0ZXh0OiB0aGlzLmFwcC52YXVsdC5jYWNoZWRSZWFkKGZpbGUpLFxuICAgICAgc2F2aW5nOiB2aWV3cy5zb21lKCh2KSA9PiB2LnNhdmluZyksXG4gICAgICB0aWNrZWQ6IERhdGUubm93KCkgLSB0aGlzLnRpY2tlZEF0IDwgVElDSyxcbiAgICAgIHR5cGVkOiB0eXBlZEluKHZpZXdzKSxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgd2F0Y2hUaWNrcyhkb2M6IERvY3VtZW50KTogdm9pZCB7XG4gICAgdGhpcy5yZWdpc3RlckRvbUV2ZW50KGRvYywgJ2NsaWNrJywgKGUpID0+IHtcbiAgICAgIGlmICgoZS50YXJnZXQgYXMgRWxlbWVudCB8IG51bGwpPy5jbG9zZXN0Py4oJy50YXNrLWxpc3QtaXRlbS1jaGVja2JveCcpKSB0aGlzLnRpY2tlZEF0ID0gRGF0ZS5ub3coKTtcbiAgICB9LCB7IGNhcHR1cmU6IHRydWUgfSk7XG4gIH1cblxuICAvKiogT25lIGNvcHkgb2YgZXZlcnkgbm90ZSwgdGhvc2Ugb24gc2NyZWVuIGZpcnN0LCBhIGZldyBhdCBhIHRpbWUgc28gbm90aGluZyB3YWl0cyBmb3IgaXQuICovXG4gIHByaXZhdGUgYXN5bmMgbG9va0F0QWxsKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHNob3duID0gbmV3IFNldDxURmlsZT4oKTtcbiAgICB0aGlzLmFwcC53b3Jrc3BhY2UuaXRlcmF0ZUFsbExlYXZlcygobGVhZikgPT4ge1xuICAgICAgY29uc3QgZmlsZSA9IChsZWFmLnZpZXcgYXMgeyBmaWxlPzogdW5rbm93biB9KS5maWxlO1xuICAgICAgaWYgKGlzTm90ZShmaWxlKSkgc2hvd24uYWRkKGZpbGUpO1xuICAgIH0pO1xuICAgIGNvbnN0IGZpbGVzID0gWy4uLnNob3duLCAuLi50aGlzLmFwcC52YXVsdC5nZXRNYXJrZG93bkZpbGVzKCkuZmlsdGVyKChmKSA9PiAhc2hvd24uaGFzKGYpKV07XG4gICAgZm9yIChjb25zdCBbaSwgZmlsZV0gb2YgZmlsZXMuZW50cmllcygpKSB7XG4gICAgICBpZiAodGhpcy5zdG9wcGVkKSByZXR1cm47XG4gICAgICBpZiAodGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKGZpbGUucGF0aCkgIT09IGZpbGUpIGNvbnRpbnVlO1xuICAgICAgYXdhaXQgdGhpcy5oaXN0b3J5LmNoZWNrKGZpbGUucGF0aCwgeyBtdGltZTogZmlsZS5zdGF0Lm10aW1lLCBzaXplOiBmaWxlLnN0YXQuc2l6ZSB9KTtcbiAgICAgIGlmIChpICUgMTAgPT09IDkpIGF3YWl0IG5ldyBQcm9taXNlKChkb25lKSA9PiB3aW5kb3cuc2V0VGltZW91dChkb25lLCAxMCkpO1xuICAgIH1cbiAgICBhd2FpdCB0aGlzLmhpc3RvcnkuZHJvcEdvbmUodGhpcy5hcHAudmF1bHQuZ2V0TWFya2Rvd25GaWxlcygpLm1hcCgoZikgPT4gZi5wYXRoKSk7XG4gIH1cblxuICAvKiogQSB0YWIgd2l0aG91dCBhIG5vdGUgbGVhdmVzIHRoZSBsYXN0IG9uZSBpbiBwbGFjZS4gKi9cbiAgcHJpdmF0ZSBmb2xsb3coZmlsZTogdW5rbm93bik6IHZvaWQge1xuICAgIGlmICghaXNOb3RlKGZpbGUpIHx8IGZpbGUgPT09IHRoaXMuZmlsZSkgcmV0dXJuO1xuICAgIHRoaXMuZmlsZSA9IGZpbGU7XG4gICAgdGhpcy5saXN0aW5nID0gbnVsbDtcbiAgICB0aGlzLmVycm9yID0gJyc7XG4gICAgdGhpcy5saW1pdCA9IFBBR0U7XG4gICAgdGhpcy5vcGVuLmNsZWFyKCk7XG4gICAgdm9pZCB0aGlzLnJlZnJlc2goKTtcbiAgfVxuXG4gIHByaXZhdGUgdmlld3MoKTogSGlzdG9yeVZpZXdbXSB7XG4gICAgcmV0dXJuIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19UWVBFKS5mbGF0TWFwKChsKSA9PiAobC52aWV3IGluc3RhbmNlb2YgSGlzdG9yeVZpZXcgPyBbbC52aWV3XSA6IFtdKSk7XG4gIH1cblxuICBwcml2YXRlIGRyYXcoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCB2aWV3IG9mIHRoaXMudmlld3MoKSkgdmlldy5kcmF3KCk7XG4gIH1cblxuICAvKiogUmVhZHMgdGhlIG5vdGUncyBsaXN0IGFuZCBpdHMgb3BlbiByb3dzIGFnYWluLiBOb3RoaW5nIGlzIHJlYWQgd2hpbGUgbm8gcGFuZSBpcyBvcGVuLiAqL1xuICBhc3luYyByZWZyZXNoKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICghdGhpcy52aWV3cygpLmxlbmd0aCkgcmV0dXJuO1xuICAgIGNvbnN0IGZpbGUgPSB0aGlzLmZpbGU7XG4gICAgY29uc3QgcmVhZGluZyA9ICsrdGhpcy5yZWFkaW5ncztcbiAgICBpZiAoIWZpbGUpIHJldHVybiB0aGlzLmRyYXcoKTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgbGlzdGluZyA9IGF3YWl0IHRoaXMuaGlzdG9yeS5saXN0KGZpbGUucGF0aCk7XG4gICAgICBjb25zdCBsaW5lcyA9IG5ldyBNYXA8c3RyaW5nLCBEaWZmTGluZVtdIHwgc3RyaW5nPigpO1xuICAgICAgZm9yIChjb25zdCBjIG9mIGxpc3RpbmcuY2hhbmdlcykgaWYgKHRoaXMub3Blbi5oYXMoYy5pZCkpIGxpbmVzLnNldChjLmlkLCBhd2FpdCB0aGlzLnJlYWRMaW5lcyhmaWxlLnBhdGgsIGMuaWQpKTtcbiAgICAgIGlmIChyZWFkaW5nICE9PSB0aGlzLnJlYWRpbmdzIHx8IGZpbGUgIT09IHRoaXMuZmlsZSkgcmV0dXJuO1xuICAgICAgdGhpcy5saXN0aW5nID0gbGlzdGluZztcbiAgICAgIHRoaXMuZXJyb3IgPSAnJztcbiAgICAgIGZvciAoY29uc3QgaWQgb2YgWy4uLnRoaXMub3Blbi5rZXlzKCldKSB7XG4gICAgICAgIGlmIChsaW5lcy5oYXMoaWQpKSB0aGlzLm9wZW4uc2V0KGlkLCBsaW5lcy5nZXQoaWQpISk7XG4gICAgICAgIGVsc2UgaWYgKCFsaXN0aW5nLmNoYW5nZXMuc29tZSgoYykgPT4gYy5pZCA9PT0gaWQpKSB0aGlzLm9wZW4uZGVsZXRlKGlkKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBpZiAocmVhZGluZyAhPT0gdGhpcy5yZWFkaW5ncykgcmV0dXJuO1xuICAgICAgdGhpcy5lcnJvciA9IGBUaGUgaGlzdG9yeSBjb3VsZCBub3QgYmUgcmVhZDogJHttZXNzYWdlKGUpfWA7XG4gICAgfVxuICAgIHRoaXMuZHJhdygpO1xuICB9XG5cbiAgcHJpdmF0ZSByZWFkTGluZXMocGF0aDogc3RyaW5nLCBpZDogc3RyaW5nKTogUHJvbWlzZTxEaWZmTGluZVtdIHwgc3RyaW5nPiB7XG4gICAgcmV0dXJuIHRoaXMuaGlzdG9yeS5saW5lcyhwYXRoLCBpZCkuY2F0Y2goKGU6IHVua25vd24pID0+IGBUaGVzZSBsaW5lcyBjb3VsZCBub3QgYmUgcmVhZDogJHttZXNzYWdlKGUpfWApO1xuICB9XG5cbiAgc3RhdGUoKTogUmV0dXJuVHlwZTxIaXN0b3J5SG9zdFsnc3RhdGUnXT4ge1xuICAgIHJldHVybiB7IG5vdGU6ICEhdGhpcy5maWxlLCBsaXN0aW5nOiB0aGlzLmxpc3RpbmcsIGVycm9yOiB0aGlzLmVycm9yLCBsaW1pdDogdGhpcy5saW1pdCB9O1xuICB9XG5cbiAgbGluZXNPZihpZDogc3RyaW5nKTogRGlmZkxpbmVbXSB8IHN0cmluZyB8IG51bGwgfCB1bmRlZmluZWQge1xuICAgIHJldHVybiB0aGlzLm9wZW4uZ2V0KGlkKTtcbiAgfVxuXG4gIGFzeW5jIHRvZ2dsZShpZDogc3RyaW5nLCBvcGVuOiBib29sZWFuKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCFvcGVuKSB7XG4gICAgICB0aGlzLm9wZW4uZGVsZXRlKGlkKTtcbiAgICAgIHJldHVybiB0aGlzLmRyYXcoKTtcbiAgICB9XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuZmlsZTtcbiAgICBpZiAoIWZpbGUpIHJldHVybjtcbiAgICB0aGlzLm9wZW4uc2V0KGlkLCBudWxsKTtcbiAgICBjb25zdCBsaW5lcyA9IGF3YWl0IHRoaXMucmVhZExpbmVzKGZpbGUucGF0aCwgaWQpO1xuICAgIGlmIChmaWxlICE9PSB0aGlzLmZpbGUgfHwgIXRoaXMub3Blbi5oYXMoaWQpKSByZXR1cm47XG4gICAgdGhpcy5vcGVuLnNldChpZCwgbGluZXMpO1xuICAgIHRoaXMuZHJhdygpO1xuICB9XG5cbiAgc2hvd01vcmUoKTogdm9pZCB7XG4gICAgdGhpcy5saW1pdCArPSBQQUdFO1xuICAgIHRoaXMuZHJhdygpO1xuICB9XG5cbiAgYXN5bmMgZ29CYWNrKGNoYW5nZTogQ2hhbmdlKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuZmlsZTtcbiAgICBpZiAoIWZpbGUgfHwgdGhpcy5nb2luZykgcmV0dXJuO1xuICAgIHRoaXMuZ29pbmcgPSB0cnVlO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB3ZW50ID0gYXdhaXQgdGhpcy5oaXN0b3J5LmdvQmFjayhmaWxlLnBhdGgsIGNoYW5nZS5pZCk7XG4gICAgICB1aS5ub3RpY2Uod2VudCA/IGAke2ZpbGUuYmFzZW5hbWV9IGlzIGJhY2sgdG8gYmVmb3JlICR7Y2xvY2soY2hhbmdlLmF0KX1gIDogYCR7ZmlsZS5iYXNlbmFtZX0gYWxyZWFkeSByZWFkcyBhcyBpdCBkaWQgYmVmb3JlICR7Y2xvY2soY2hhbmdlLmF0KX1gKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICB1aS5ub3RpY2UoYENvdWxkIG5vdCBnbyBiYWNrOiAke21lc3NhZ2UoZSl9YCwgeyBraW5kOiAnZXJyb3InIH0pO1xuICAgIH0gZmluYWxseSB7XG4gICAgICB0aGlzLmdvaW5nID0gZmFsc2U7XG4gICAgfVxuICB9XG5cbiAgLyoqIFRoZSBwYW5lIHNob3dzIHRoZSBub3RlIHlvdSBhcmUgaW4sIHNvIGEgbm90ZSBwaWNrZWQgaW4gdGhlIGZpbGUgbGlzdCBpcyBvcGVuZWQgZmlyc3QuICovXG4gIHByaXZhdGUgYXN5bmMgb3BlbkZvcihmaWxlOiBURmlsZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0QWN0aXZlRmlsZSgpICE9PSBmaWxlKSBhd2FpdCB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhZihmYWxzZSkub3BlbkZpbGUoZmlsZSk7XG4gICAgdGhpcy5mb2xsb3coZmlsZSk7XG4gICAgYXdhaXQgdGhpcy5vcGVuVmlldygpO1xuICB9XG5cbiAgYXN5bmMgb3BlblZpZXcoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgYXdhaXQgdGhpcy5hcHAud29ya3NwYWNlLmVuc3VyZVNpZGVMZWFmKFZJRVdfVFlQRSwgJ3JpZ2h0JywgeyBhY3RpdmU6IHRydWUsIHJldmVhbDogdHJ1ZSB9KTtcbiAgICBhd2FpdCB0aGlzLnJlZnJlc2goKTtcbiAgfVxufVxuIiwgIi8vIFdoYXQgY2hhbmdlZCBiZXR3ZWVuIHR3byB0ZXh0cywgbGluZSBieSBsaW5lLiBQdXJlLlxuaW1wb3J0IHR5cGUgeyBEaWZmTGluZSB9IGZyb20gJ2hlbGVuaXRlJztcblxuLyoqIFBhc3QgdGhpcyBtYW55IGVkaXRzIHRoZSBjaGFuZ2VkIG1pZGRsZSBpcyBzaG93biBhcyBvbmUgYmxvY2sgdGhhdCB3ZW50IGFuZCBvbmUgdGhhdCBjYW1lLCB0byBrZWVwIGl0IHF1aWNrLiAqL1xuY29uc3QgTUFYX0VESVRTID0gMjAwMDtcblxuLyoqIExpbmUgZW5kcyBhcmUgbm90IHBhcnQgb2YgYSBsaW5lOiBhIG5vdGUgd3JpdHRlbiB3aXRoIG90aGVyIGxpbmUgZW5kcyBoYXMgbm90IGNoYW5nZWQgdG8gdGhlIHJlYWRlci4gKi9cbmV4cG9ydCBjb25zdCBwbGFpbiA9ICh0ZXh0OiBzdHJpbmcpOiBzdHJpbmcgPT4gdGV4dC5yZXBsYWNlKC9cXHJcXG4/L2csICdcXG4nKTtcbmV4cG9ydCBjb25zdCBzYW1lVGV4dCA9IChhOiBzdHJpbmcsIGI6IHN0cmluZyk6IGJvb2xlYW4gPT4gYSA9PT0gYiB8fCBwbGFpbihhKSA9PT0gcGxhaW4oYik7XG5cbnR5cGUgTGluZSA9IEV4Y2x1ZGU8RGlmZkxpbmUsIHsga2luZDogJ2dhcCcgfT47XG5cbi8qKiBUaGUgc2hvcnRlc3QgZWRpdCBmcm9tIGBhYCB0byBgYmAgKE15ZXJzKSwgb3IgbnVsbCB3aGVuIGl0IHRha2VzIG1vcmUgdGhhbiBgbWF4YCBlZGl0cy4gKi9cbmZ1bmN0aW9uIGVkaXRzKGE6IHJlYWRvbmx5IHN0cmluZ1tdLCBiOiByZWFkb25seSBzdHJpbmdbXSwgbWF4OiBudW1iZXIpOiBMaW5lW10gfCBudWxsIHtcbiAgY29uc3QgbiA9IGEubGVuZ3RoO1xuICBjb25zdCBtID0gYi5sZW5ndGg7XG4gIGNvbnN0IG1vc3QgPSBNYXRoLm1pbihuICsgbSwgbWF4KTtcbiAgY29uc3QgYXQgPSBuZXcgSW50MzJBcnJheSgyICogbW9zdCArIDMpO1xuICBjb25zdCBtaWQgPSBtb3N0ICsgMTtcbiAgY29uc3QgdHJhY2U6IEludDMyQXJyYXlbXSA9IFtdO1xuICBsZXQgZm91bmQgPSAtMTtcbiAgZm9yIChsZXQgZCA9IDA7IGQgPD0gbW9zdCAmJiBmb3VuZCA8IDA7IGQrKykge1xuICAgIHRyYWNlLnB1c2goYXQuc2xpY2UobWlkIC0gZCAtIDEsIG1pZCArIGQgKyAyKSk7XG4gICAgZm9yIChsZXQgayA9IC1kOyBrIDw9IGQ7IGsgKz0gMikge1xuICAgICAgbGV0IHggPSBrID09PSAtZCB8fCAoayAhPT0gZCAmJiBhdFttaWQgKyBrIC0gMV0hIDwgYXRbbWlkICsgayArIDFdISkgPyBhdFttaWQgKyBrICsgMV0hIDogYXRbbWlkICsgayAtIDFdISArIDE7XG4gICAgICB3aGlsZSAoeCA8IG4gJiYgeCAtIGsgPCBtICYmIGFbeF0gPT09IGJbeCAtIGtdKSB4Kys7XG4gICAgICBhdFttaWQgKyBrXSA9IHg7XG4gICAgICBpZiAoeCA+PSBuICYmIHggLSBrID49IG0pIHtcbiAgICAgICAgZm91bmQgPSBkO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICB9XG4gIH1cbiAgaWYgKGZvdW5kIDwgMCkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IG91dDogTGluZVtdID0gW107XG4gIGxldCB4ID0gbjtcbiAgbGV0IHkgPSBtO1xuICBmb3IgKGxldCBkID0gZm91bmQ7IGQgPj0gMDsgZC0tKSB7XG4gICAgY29uc3Qgcm93ID0gdHJhY2VbZF0hO1xuICAgIGNvbnN0IHYgPSAoazogbnVtYmVyKSA9PiByb3dbayArIGQgKyAxXSE7XG4gICAgY29uc3QgayA9IHggLSB5O1xuICAgIGNvbnN0IGRvd24gPSBrID09PSAtZCB8fCAoayAhPT0gZCAmJiB2KGsgLSAxKSA8IHYoayArIDEpKTtcbiAgICBjb25zdCBmcm9tSyA9IGRvd24gPyBrICsgMSA6IGsgLSAxO1xuICAgIGNvbnN0IGZyb21YID0gZCA9PT0gMCA/IDAgOiB2KGZyb21LKTtcbiAgICBjb25zdCBmcm9tWSA9IGQgPT09IDAgPyAwIDogZnJvbVggLSBmcm9tSztcbiAgICB3aGlsZSAoeCA+IGZyb21YICYmIHkgPiBmcm9tWSkge1xuICAgICAgb3V0LnB1c2goeyBraW5kOiAnc2FtZScsIHRleHQ6IGFbLS14XSEgfSk7XG4gICAgICB5LS07XG4gICAgfVxuICAgIGlmIChkID4gMCkgb3V0LnB1c2goZG93biA/IHsga2luZDogJ2FkZGVkJywgdGV4dDogYlstLXldISB9IDogeyBraW5kOiAncmVtb3ZlZCcsIHRleHQ6IGFbLS14XSEgfSk7XG4gIH1cbiAgcmV0dXJuIG91dC5yZXZlcnNlKCk7XG59XG5cbi8qKiBJbiBhIHJ1biBvZiBjaGFuZ2VzLCB3aGF0IHdlbnQgY29tZXMgYmVmb3JlIHdoYXQgY2FtZS4gKi9cbmZ1bmN0aW9uIGdyb3VwZWQobGluZXM6IExpbmVbXSk6IExpbmVbXSB7XG4gIGNvbnN0IG91dDogTGluZVtdID0gW107XG4gIGxldCBjYW1lOiBMaW5lW10gPSBbXTtcbiAgZm9yIChjb25zdCBsaW5lIG9mIGxpbmVzKSB7XG4gICAgaWYgKGxpbmUua2luZCA9PT0gJ2FkZGVkJykgY2FtZS5wdXNoKGxpbmUpO1xuICAgIGVsc2Uge1xuICAgICAgaWYgKGxpbmUua2luZCA9PT0gJ3NhbWUnKSB7XG4gICAgICAgIG91dC5wdXNoKC4uLmNhbWUpO1xuICAgICAgICBjYW1lID0gW107XG4gICAgICB9XG4gICAgICBvdXQucHVzaChsaW5lKTtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIFsuLi5vdXQsIC4uLmNhbWVdO1xufVxuXG4vKiogRXZlcnkgbGluZSBvZiBib3RoIHRleHRzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbXBhcmUoYmVmb3JlOiBzdHJpbmcsIGFmdGVyOiBzdHJpbmcpOiBMaW5lW10ge1xuICAvLyBBbiBlbXB0eSBub3RlIGhhcyBubyBsaW5lcywgcmF0aGVyIHRoYW4gb25lIGVtcHR5IG9uZSwgYW5kIHRoZSBsYXN0IGxpbmUncyBlbmQgaXMgbm90IG9uZSBtb3JlIGxpbmUsIHVubGVzcyBpdCBpc1xuICAvLyBhbGwgdGhhdCBjaGFuZ2VkLlxuICBjb25zdCBzcGxpdCA9ICh0ZXh0OiBzdHJpbmcpID0+ICh0ZXh0ID09PSAnJyA/IFtdIDogdGV4dC5zcGxpdCgnXFxuJykpO1xuICBsZXQgW29sZCwgbm93XSA9IFtwbGFpbihiZWZvcmUpLCBwbGFpbihhZnRlcildO1xuICBjb25zdCBlbmRlZCA9IFtvbGQsIG5vd10ubWFwKCh0ZXh0KSA9PiB0ZXh0LnJlcGxhY2UoL1xcbiQvLCAnJykpIGFzIFtzdHJpbmcsIHN0cmluZ107XG4gIGlmIChlbmRlZFswXSAhPT0gZW5kZWRbMV0pIFtvbGQsIG5vd10gPSBlbmRlZDtcbiAgY29uc3QgYSA9IHNwbGl0KG9sZCk7XG4gIGNvbnN0IGIgPSBzcGxpdChub3cpO1xuICBsZXQgaGVhZCA9IDA7XG4gIHdoaWxlIChoZWFkIDwgYS5sZW5ndGggJiYgaGVhZCA8IGIubGVuZ3RoICYmIGFbaGVhZF0gPT09IGJbaGVhZF0pIGhlYWQrKztcbiAgbGV0IHRhaWwgPSAwO1xuICB3aGlsZSAodGFpbCA8IGEubGVuZ3RoIC0gaGVhZCAmJiB0YWlsIDwgYi5sZW5ndGggLSBoZWFkICYmIGFbYS5sZW5ndGggLSAxIC0gdGFpbF0gPT09IGJbYi5sZW5ndGggLSAxIC0gdGFpbF0pIHRhaWwrKztcbiAgY29uc3Qgc2FtZSA9ICh0ZXh0czogc3RyaW5nW10pOiBMaW5lW10gPT4gdGV4dHMubWFwKCh0ZXh0KSA9PiAoeyBraW5kOiAnc2FtZScsIHRleHQgfSkpO1xuICBjb25zdCB3ZW50ID0gYS5zbGljZShoZWFkLCBhLmxlbmd0aCAtIHRhaWwpO1xuICBjb25zdCBjYW1lID0gYi5zbGljZShoZWFkLCBiLmxlbmd0aCAtIHRhaWwpO1xuICBjb25zdCBtaWRkbGUgPSBlZGl0cyh3ZW50LCBjYW1lLCBNQVhfRURJVFMpID8/IFsuLi53ZW50Lm1hcCgodGV4dCk6IExpbmUgPT4gKHsga2luZDogJ3JlbW92ZWQnLCB0ZXh0IH0pKSwgLi4uY2FtZS5tYXAoKHRleHQpOiBMaW5lID0+ICh7IGtpbmQ6ICdhZGRlZCcsIHRleHQgfSkpXTtcbiAgcmV0dXJuIFsuLi5zYW1lKGEuc2xpY2UoMCwgaGVhZCkpLCAuLi5ncm91cGVkKG1pZGRsZSksIC4uLnNhbWUoYS5zbGljZShhLmxlbmd0aCAtIHRhaWwpKV07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjb3VudHMobGluZXM6IHJlYWRvbmx5IERpZmZMaW5lW10pOiB7IGFkZGVkOiBudW1iZXI7IHJlbW92ZWQ6IG51bWJlciB9IHtcbiAgbGV0IGFkZGVkID0gMDtcbiAgbGV0IHJlbW92ZWQgPSAwO1xuICBmb3IgKGNvbnN0IGwgb2YgbGluZXMpIHtcbiAgICBpZiAobC5raW5kID09PSAnYWRkZWQnKSBhZGRlZCsrO1xuICAgIGVsc2UgaWYgKGwua2luZCA9PT0gJ3JlbW92ZWQnKSByZW1vdmVkKys7XG4gIH1cbiAgcmV0dXJuIHsgYWRkZWQsIHJlbW92ZWQgfTtcbn1cblxuLyoqIE9ubHkgdGhlIGNoYW5nZXMgYW5kIGBhcm91bmRgIGxpbmVzIGJlc2lkZSBlYWNoOyB0aGUgcmVzdCBpcyB0b2xkIGFzIGEgbnVtYmVyIG9mIGxpbmVzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG5lYXJDaGFuZ2VzKGxpbmVzOiByZWFkb25seSBMaW5lW10sIGFyb3VuZCA9IDIpOiBEaWZmTGluZVtdIHtcbiAgY29uc3Qga2VlcCA9IG5ldyBVaW50OEFycmF5KGxpbmVzLmxlbmd0aCk7XG4gIGxpbmVzLmZvckVhY2goKGwsIGkpID0+IHtcbiAgICBpZiAobC5raW5kICE9PSAnc2FtZScpIGtlZXAuZmlsbCgxLCBNYXRoLm1heCgwLCBpIC0gYXJvdW5kKSwgaSArIGFyb3VuZCArIDEpO1xuICB9KTtcbiAgY29uc3Qgb3V0OiBEaWZmTGluZVtdID0gW107XG4gIGxldCBsZWZ0ID0gMDtcbiAgY29uc3QgZ2FwID0gKCkgPT4ge1xuICAgIGlmIChsZWZ0KSBvdXQucHVzaCh7IGtpbmQ6ICdnYXAnLCBjb3VudDogbGVmdCB9KTtcbiAgICBsZWZ0ID0gMDtcbiAgfTtcbiAgbGluZXMuZm9yRWFjaCgobCwgaSkgPT4ge1xuICAgIGlmICgha2VlcFtpXSkgcmV0dXJuIHZvaWQgbGVmdCsrO1xuICAgIGdhcCgpO1xuICAgIG91dC5wdXNoKGwpO1xuICB9KTtcbiAgZ2FwKCk7XG4gIHJldHVybiBvdXQ7XG59XG5cbi8qKiBcIjEgYWRkZWQsIDIgcmVtb3ZlZFwiLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHN1bW1hcnkoYzogeyBhZGRlZDogbnVtYmVyOyByZW1vdmVkOiBudW1iZXIgfSk6IHN0cmluZyB7XG4gIHJldHVybiBbYy5hZGRlZCAmJiBgJHtjLmFkZGVkfSBhZGRlZGAsIGMucmVtb3ZlZCAmJiBgJHtjLnJlbW92ZWR9IHJlbW92ZWRgXS5maWx0ZXIoQm9vbGVhbikuam9pbignLCAnKTtcbn1cbiIsICIvLyBXaGF0IGlzIGtlcHQsIHdoYXQgY291bnRzIGFzIHlvdXJzLCBhbmQgaG93IHRoZSByb3dzIGFyZSBncm91cGVkLiBQdXJlLlxuaW1wb3J0IHsgcGxhaW4gfSBmcm9tICcuL2xpbmVzJztcblxuY29uc3QgTUlOVVRFID0gNjBfMDAwO1xuLyoqIFlvdXIgdHlwaW5nIGlzIG9uZSBjaGFuZ2UgdW50aWwgeW91IHN0b3AgZm9yIHRoaXMgbG9uZy4gKi9cbmV4cG9ydCBjb25zdCBQQVVTRSA9IDUgKiBNSU5VVEU7XG5leHBvcnQgY29uc3QgS0VQVCA9IDMwICogMjQgKiA2MCAqIE1JTlVURTtcbmV4cG9ydCBjb25zdCBNQVhfU0laRSA9IDEwMjQgKiAxMDI0O1xuXG5leHBvcnQgdHlwZSBCeSA9ICd5b3UnIHwgJ291dHNpZGUnIHwgJ2JhY2snO1xuZXhwb3J0IHR5cGUgU2tpcHBlZCA9ICdzZXNzaW9uJyB8ICdsYXJnZSc7XG5cbi8qKiBIZWxlbml0ZSB3cml0ZXMgYSBzZXNzaW9uJ3Mgbm90ZSBhbGwgZGF5LCBzbyBpdHMgY2hhbmdlcyBhcmUgbm90IGtlcHQuIFJlYWQgZnJvbSB0aGUgdGV4dDogdGhlIGNhY2hlIG1heSBiZSBiZWhpbmQgaXQuICovXG5leHBvcnQgZnVuY3Rpb24gaXNTZXNzaW9uKHRleHQ6IHN0cmluZyk6IGJvb2xlYW4ge1xuICBjb25zdCBwcm9wcyA9IC9eXFx1RkVGRj8tLS1bIFxcdF0qXFxyP1xcbihbXFxzXFxTXSo/KVxccj9cXG4tLS1bIFxcdF0qKD86XFxyP1xcbnwkKS8uZXhlYyh0ZXh0KT8uWzFdO1xuICByZXR1cm4gISFwcm9wcyAmJiAvXmhlbGVuaXRlOlsgXFx0XSooW1wiJ10/KXNlc3Npb25cXDFbIFxcdF0qXFxyPyQvbS50ZXN0KHByb3BzKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHNraXBwZWQodGV4dDogc3RyaW5nKTogU2tpcHBlZCB8IG51bGwge1xuICBpZiAoQnVmZmVyLmJ5dGVMZW5ndGgodGV4dCwgJ3V0ZjgnKSA+IE1BWF9TSVpFKSByZXR1cm4gJ2xhcmdlJztcbiAgcmV0dXJuIGlzU2Vzc2lvbih0ZXh0KSA/ICdzZXNzaW9uJyA6IG51bGw7XG59XG5cbmNvbnN0IEJPWCA9IC9eKFxccyooPzpbLSorXXxcXGQrWy4pXSlcXHMrXFxbKSguKShcXF0pLztcblxuLyoqIFRydWUgd2hlbiBhbGwgdGhhdCBkaWZmZXJzIGlzIG9uZSBib3gsIHRpY2tlZCBvciBjbGVhcmVkLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzVGljayhiZWZvcmU6IHN0cmluZywgYWZ0ZXI6IHN0cmluZyk6IGJvb2xlYW4ge1xuICBjb25zdCBhID0gcGxhaW4oYmVmb3JlKS5zcGxpdCgnXFxuJyk7XG4gIGNvbnN0IGIgPSBwbGFpbihhZnRlcikuc3BsaXQoJ1xcbicpO1xuICBpZiAoYS5sZW5ndGggIT09IGIubGVuZ3RoKSByZXR1cm4gZmFsc2U7XG4gIGNvbnN0IGNoYW5nZWQgPSBhLmZsYXRNYXAoKGxpbmUsIGkpID0+IChsaW5lID09PSBiW2ldID8gW10gOiBbaV0pKTtcbiAgaWYgKGNoYW5nZWQubGVuZ3RoICE9PSAxKSByZXR1cm4gZmFsc2U7XG4gIGNvbnN0IGkgPSBjaGFuZ2VkWzBdITtcbiAgcmV0dXJuIEJPWC50ZXN0KGFbaV0hKSAmJiBCT1gudGVzdChiW2ldISkgJiYgYVtpXSEucmVwbGFjZShCT1gsICckMSQzJykgPT09IGJbaV0hLnJlcGxhY2UoQk9YLCAnJDEkMycpO1xufVxuXG5jb25zdCBkYXlTdGFydCA9ICh0aW1lOiBudW1iZXIpOiBudW1iZXIgPT4gbmV3IERhdGUodGltZSkuc2V0SG91cnMoMCwgMCwgMCwgMCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBkYXlOYW1lKHRpbWU6IG51bWJlciwgbm93OiBudW1iZXIpOiBzdHJpbmcge1xuICBjb25zdCBkYXkgPSBkYXlTdGFydCh0aW1lKTtcbiAgaWYgKGRheSA9PT0gZGF5U3RhcnQobm93KSkgcmV0dXJuICdUb2RheSc7XG4gIGNvbnN0IHllc3RlcmRheSA9IG5ldyBEYXRlKG5vdyk7XG4gIHllc3RlcmRheS5zZXREYXRlKHllc3RlcmRheS5nZXREYXRlKCkgLSAxKTtcbiAgaWYgKGRheSA9PT0gZGF5U3RhcnQoeWVzdGVyZGF5LmdldFRpbWUoKSkpIHJldHVybiAnWWVzdGVyZGF5JztcbiAgY29uc3QgeWVhciA9IG5ldyBEYXRlKHRpbWUpLmdldEZ1bGxZZWFyKCkgPT09IG5ldyBEYXRlKG5vdykuZ2V0RnVsbFllYXIoKSA/IHVuZGVmaW5lZCA6ICdudW1lcmljJztcbiAgcmV0dXJuIG5ldyBEYXRlKHRpbWUpLnRvTG9jYWxlRGF0ZVN0cmluZyh1bmRlZmluZWQsIHsgd2Vla2RheTogJ2xvbmcnLCBkYXk6ICdudW1lcmljJywgbW9udGg6ICdsb25nJywgeWVhciB9KTtcbn1cblxuZXhwb3J0IGNvbnN0IGNsb2NrID0gKHRpbWU6IG51bWJlcik6IHN0cmluZyA9PiBuZXcgRGF0ZSh0aW1lKS50b0xvY2FsZVRpbWVTdHJpbmcodW5kZWZpbmVkLCB7IHRpbWVTdHlsZTogJ3Nob3J0JyB9KTtcblxuLyoqIE5ld2VzdCBmaXJzdCwgdW5kZXIgdGhlIGRheSBlYWNoIHdhcyBtYWRlLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGJ5RGF5PFQgZXh0ZW5kcyB7IGF0OiBudW1iZXIgfT4oY2hhbmdlczogcmVhZG9ubHkgVFtdLCBub3c6IG51bWJlcik6IHsgZGF5OiBzdHJpbmc7IGNoYW5nZXM6IFRbXSB9W10ge1xuICBjb25zdCBvdXQ6IHsgc3RhcnQ6IG51bWJlcjsgZGF5OiBzdHJpbmc7IGNoYW5nZXM6IFRbXSB9W10gPSBbXTtcbiAgZm9yIChjb25zdCBjIG9mIFsuLi5jaGFuZ2VzXS5yZXZlcnNlKCkpIHtcbiAgICBjb25zdCBzdGFydCA9IGRheVN0YXJ0KGMuYXQpO1xuICAgIGNvbnN0IGxhc3QgPSBvdXQuYXQoLTEpO1xuICAgIGlmIChsYXN0Py5zdGFydCA9PT0gc3RhcnQpIGxhc3QuY2hhbmdlcy5wdXNoKGMpO1xuICAgIGVsc2Ugb3V0LnB1c2goeyBzdGFydCwgZGF5OiBkYXlOYW1lKGMuYXQsIG5vdyksIGNoYW5nZXM6IFtjXSB9KTtcbiAgfVxuICByZXR1cm4gb3V0O1xufVxuIiwgIi8vIFJlY29yZHMgY2hhbmdlcyBpbiB0aGUgb3JkZXIgdGhleSBoYXBwZW5lZCwgb25lIGF0IGEgdGltZSwgYW5kIHRha2VzIGEgbm90ZSBiYWNrIHRvIGFuIGVhcmxpZXIgdGV4dC5cbmltcG9ydCB0eXBlIHsgRGlmZkxpbmUgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBjb21wYXJlLCBuZWFyQ2hhbmdlcyB9IGZyb20gJy4vbGluZXMnO1xuaW1wb3J0IHsgTUFYX1NJWkUsIGlzVGljaywgc2tpcHBlZCwgdHlwZSBCeSwgdHlwZSBTa2lwcGVkIH0gZnJvbSAnLi9ydWxlcyc7XG5pbXBvcnQgdHlwZSB7IENoYW5nZSwgSGlzdG9yeVN0b3JlLCBTdGF0IH0gZnJvbSAnLi9zdG9yZSc7XG5cbi8qKiBUaGUgbm90ZXMgdGhlbXNlbHZlcy4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgTm90ZXMge1xuICByZWFkKHBhdGg6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nPjtcbiAgLyoqIFNhdmVzIHdoYXQgaXMgdHlwZWQgaW4gdGhlIG5vdGUncyBlZGl0b3JzIGFuZCBub3Qgc2F2ZWQgeWV0LiBUaHJvd3Mgd2hlbiBpdCBjb3VsZCBub3QuICovXG4gIHNhdmVUeXBpbmcocGF0aDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFdyaXRlcyBgdGV4dGAgb25seSBpZiB0aGUgbm90ZSBzdGlsbCByZWFkcyBgZXhwZWN0ZWRgIGFuZCBub3RoaW5nIHVuc2F2ZWQgaXMgdHlwZWQgaW4gaXQuIFJldHVybnMgd2hldGhlciBpdCBkaWQuICovXG4gIHJlcGxhY2UocGF0aDogc3RyaW5nLCBleHBlY3RlZDogc3RyaW5nLCB0ZXh0OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFNlZW4ge1xuICBwYXRoOiBzdHJpbmc7XG4gIHN0YXQ/OiBTdGF0O1xuICB0ZXh0OiBQcm9taXNlPHN0cmluZz47XG4gIC8qKiBBIHZpZXcgb2YgdGhlIG5vdGUgd2FzIHNhdmluZyBpdC4gKi9cbiAgc2F2aW5nOiBib29sZWFuO1xuICAvKiogQSBib3ggd2FzIHRpY2tlZCBpbiByZWFkaW5nIHZpZXcgYSBtb21lbnQgYWdvOiB0aGF0IGlzIHdyaXR0ZW4gYnkgdGhlIHZhdWx0LCBub3QgYnkgYSB2aWV3LiAqL1xuICB0aWNrZWQ6IGJvb2xlYW47XG4gIC8qKiBUZXh0cyB0eXBlZCBpbiB0aGUgbm90ZSdzIG90aGVyIGVkaXRvcnMgYW5kIG5vdCBzYXZlZCwgd2hpY2ggdGhpcyBjaGFuZ2UgaXMgYWJvdXQgdG8gcmVwbGFjZSBvbiBzY3JlZW4uICovXG4gIHR5cGVkOiBzdHJpbmdbXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBMaXN0aW5nIHtcbiAgY2hhbmdlczogQ2hhbmdlW107XG4gIHNraXBwZWQ6IFNraXBwZWQgfCBudWxsO1xufVxuXG5jb25zdCBUUklFUyA9IDU7XG5jb25zdCB3YWl0ID0gKG1zOiBudW1iZXIpID0+IG5ldyBQcm9taXNlPHZvaWQ+KChkb25lKSA9PiBzZXRUaW1lb3V0KGRvbmUsIG1zKSk7XG5cbmV4cG9ydCBjbGFzcyBIaXN0b3J5IHtcbiAgcHJpdmF0ZSB0YWlsOiBQcm9taXNlPHVua25vd24+ID0gUHJvbWlzZS5yZXNvbHZlKCk7XG4gIC8qKiBUaGUgdGV4dCBhIG5vdGUgaXMgYmVpbmcgdGFrZW4gYmFjayB0bywgc28gaXRzIGNoYW5nZSBpcyB0b2xkIGZyb20gb25lIGZyb20gb3V0c2lkZS4gKi9cbiAgcHJpdmF0ZSBnb2luZ1RvID0gbmV3IE1hcDxzdHJpbmcsIHN0cmluZz4oKTtcblxuICBjb25zdHJ1Y3Rvcihwcml2YXRlIHN0b3JlOiBIaXN0b3J5U3RvcmUsIHByaXZhdGUgbm90ZXM6IE5vdGVzLCBwcml2YXRlIGNoYW5nZWQ6IChwYXRoOiBzdHJpbmcpID0+IHZvaWQsIHByaXZhdGUgbm93OiAoKSA9PiBudW1iZXIgPSBEYXRlLm5vdywgcHJpdmF0ZSBzZXR0bGUgPSA0MDApIHt9XG5cbiAgLyoqIFJ1bnMgYWZ0ZXIgZXZlcnl0aGluZyBhc2tlZCBmb3IgYmVmb3JlIGl0LiAqL1xuICBwcml2YXRlIG5leHQ8VD4oam9iOiAoKSA9PiBQcm9taXNlPFQ+KTogUHJvbWlzZTxUPiB7XG4gICAgY29uc3QgcnVuID0gdGhpcy50YWlsLnRoZW4oam9iKTtcbiAgICB0aGlzLnRhaWwgPSBydW4uY2F0Y2goKCkgPT4gdW5kZWZpbmVkKTtcbiAgICByZXR1cm4gcnVuO1xuICB9XG5cbiAgcHJpdmF0ZSBmYWlsZWQgPSAocGF0aDogc3RyaW5nKSA9PiAoZTogdW5rbm93bikgPT4gY29uc29sZS5lcnJvcihgW25vdGUtaGlzdG9yeV0gYSBjaGFuZ2UgdG8gJHtwYXRofSBjb3VsZCBub3QgYmUga2VwdGAsIGUpO1xuXG4gIC8qKiBUaGUgbm90ZSB3YXMgY2hhbmdlZC4gKi9cbiAgc2F3KG86IFNlZW4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBvLnRleHQuY2F0Y2goKCkgPT4gdW5kZWZpbmVkKTtcbiAgICByZXR1cm4gdGhpcy5uZXh0KGFzeW5jICgpID0+IHtcbiAgICAgIGxldCB0ZXh0ID0gYXdhaXQgby50ZXh0O1xuICAgICAgY29uc3QgaGVhZCA9IGF3YWl0IHRoaXMuaGVhZFRleHQoby5wYXRoKTtcbiAgICAgIC8vIEFub3RoZXIgcHJvZ3JhbSBlbXB0aWVzIGEgZmlsZSBiZWZvcmUgaXQgZmlsbHMgaXQ6IGxvb2sgYWdhaW4gYmVmb3JlIHNheWluZyBldmVyeXRoaW5nIHdlbnQuXG4gICAgICBpZiAoIXRleHQgJiYgaGVhZCAmJiAhby5zYXZpbmcpIHtcbiAgICAgICAgYXdhaXQgd2FpdCh0aGlzLnNldHRsZSk7XG4gICAgICAgIHRleHQgPSBhd2FpdCB0aGlzLm5vdGVzLnJlYWQoby5wYXRoKTtcbiAgICAgIH1cbiAgICAgIGxldCBhbnkgPSBmYWxzZTtcbiAgICAgIGZvciAoY29uc3QgdHlwZWQgb2Ygby50eXBlZCkgaWYgKHR5cGVkICE9PSB0ZXh0ICYmICFza2lwcGVkKHR5cGVkKSkgYW55ID0gKGF3YWl0IHRoaXMuc3RvcmUucmVjb3JkKG8ucGF0aCwgdHlwZWQsICd5b3UnLCB7IG5vdzogdGhpcy5ub3coKSB9KSkgfHwgYW55O1xuICAgICAgaWYgKCFza2lwcGVkKHRleHQpKSBhbnkgPSAoYXdhaXQgdGhpcy5zdG9yZS5yZWNvcmQoby5wYXRoLCB0ZXh0LCB0aGlzLnNvdXJjZShvLCBoZWFkLCB0ZXh0KSwgeyBub3c6IHRoaXMubm93KCksIHN0YXQ6IG8uc3RhdCB9KSkgfHwgYW55O1xuICAgICAgaWYgKGFueSkgdGhpcy5jaGFuZ2VkKG8ucGF0aCk7XG4gICAgfSkuY2F0Y2godGhpcy5mYWlsZWQoby5wYXRoKSk7XG4gIH1cblxuICBwcml2YXRlIHNvdXJjZShvOiBTZWVuLCBoZWFkOiBzdHJpbmcgfCBudWxsLCB0ZXh0OiBzdHJpbmcpOiBCeSB7XG4gICAgaWYgKHRoaXMuZ29pbmdUby5nZXQoby5wYXRoKSA9PT0gdGV4dCkgcmV0dXJuICdiYWNrJztcbiAgICByZXR1cm4gby5zYXZpbmcgfHwgKG8udGlja2VkICYmIGhlYWQgIT09IG51bGwgJiYgaXNUaWNrKGhlYWQsIHRleHQpKSA/ICd5b3UnIDogJ291dHNpZGUnO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBoZWFkVGV4dChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZyB8IG51bGw+IHtcbiAgICBjb25zdCBub3RlID0gYXdhaXQgdGhpcy5zdG9yZS5yZWFkKHBhdGgpO1xuICAgIHJldHVybiBub3RlICYmIHRoaXMuc3RvcmUudGV4dChwYXRoLCBub3RlLmhlYWQudGV4dCkuY2F0Y2goKCkgPT4gbnVsbCk7XG4gIH1cblxuICAvKiogS2VlcHMgdGhlIG5vdGUgYXMgaXQgaXMgbm93LCB1bmxlc3MgaXQgaXMgYXMgbGFzdCBzZWVuLiBXaGF0IGNoYW5nZWQgd2hpbGUgSGVsZW5pdGUgd2FzIGNsb3NlZCBpcyBvbmUgY2hhbmdlLiAqL1xuICBjaGVjayhwYXRoOiBzdHJpbmcsIHN0YXQ6IFN0YXQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoc3RhdC5zaXplID4gTUFYX1NJWkUpIHJldHVybiBQcm9taXNlLnJlc29sdmUoKTtcbiAgICByZXR1cm4gdGhpcy5uZXh0KGFzeW5jICgpID0+IHtcbiAgICAgIGlmIChhd2FpdCB0aGlzLnN0b3JlLmN1cnJlbnQocGF0aCwgc3RhdCwgdGhpcy5ub3coKSkpIHJldHVybjtcbiAgICAgIGNvbnN0IHRleHQgPSBhd2FpdCB0aGlzLm5vdGVzLnJlYWQocGF0aCk7XG4gICAgICBpZiAoIXNraXBwZWQodGV4dCkgJiYgKGF3YWl0IHRoaXMuc3RvcmUucmVjb3JkKHBhdGgsIHRleHQsICdvdXRzaWRlJywgeyBub3c6IHRoaXMubm93KCksIHN0YXQsIGF0OiBzdGF0Lm10aW1lIH0pKSkgdGhpcy5jaGFuZ2VkKHBhdGgpO1xuICAgIH0pLmNhdGNoKHRoaXMuZmFpbGVkKHBhdGgpKTtcbiAgfVxuXG4gIG1vdmVkKGZyb206IHN0cmluZywgdG86IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgIHJldHVybiB0aGlzLm5leHQoKCkgPT4gdGhpcy5zdG9yZS5tb3ZlKGZyb20sIHRvLCB0aGlzLm5vdygpKSkudGhlbigoKSA9PiB0aGlzLmNoYW5nZWQodG8pLCB0aGlzLmZhaWxlZCh0bykpO1xuICB9XG5cbiAgZHJvcEdvbmUocGF0aHM6IHN0cmluZ1tdKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgcmV0dXJuIHRoaXMubmV4dCgoKSA9PiB0aGlzLnN0b3JlLmRyb3BHb25lKHBhdGhzLCB0aGlzLm5vdygpKSkuY2F0Y2goKGU6IHVua25vd24pID0+IGNvbnNvbGUuZXJyb3IoJ1tub3RlLWhpc3RvcnldIG9sZCBoaXN0b3J5IGNvdWxkIG5vdCBiZSByZW1vdmVkJywgZSkpO1xuICB9XG5cbiAgbGlzdChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPExpc3Rpbmc+IHtcbiAgICByZXR1cm4gdGhpcy5uZXh0KGFzeW5jICgpID0+IHtcbiAgICAgIGNvbnN0IG5vdGUgPSBhd2FpdCB0aGlzLnN0b3JlLnJlYWQocGF0aCk7XG4gICAgICBjb25zdCB3aHkgPSBza2lwcGVkKGF3YWl0IHRoaXMubm90ZXMucmVhZChwYXRoKS5jYXRjaCgoKSA9PiAnJykpO1xuICAgICAgcmV0dXJuIHsgY2hhbmdlczogbm90ZT8uY2hhbmdlcyA/PyBbXSwgc2tpcHBlZDogd2h5IH07XG4gICAgfSk7XG4gIH1cblxuICAvKiogVGhlIGxpbmVzIGEgY2hhbmdlIGFkZGVkIGFuZCByZW1vdmVkLiAqL1xuICBsaW5lcyhwYXRoOiBzdHJpbmcsIGlkOiBzdHJpbmcpOiBQcm9taXNlPERpZmZMaW5lW10+IHtcbiAgICByZXR1cm4gdGhpcy5uZXh0KGFzeW5jICgpID0+IHtcbiAgICAgIGNvbnN0IGNoYW5nZSA9IChhd2FpdCB0aGlzLnN0b3JlLnJlYWQocGF0aCkpPy5jaGFuZ2VzLmZpbmQoKGMpID0+IGMuaWQgPT09IGlkKTtcbiAgICAgIGlmICghY2hhbmdlKSB0aHJvdyBuZXcgRXJyb3IoJ1RoaXMgY2hhbmdlIGlzIG5vIGxvbmdlciBrZXB0LicpO1xuICAgICAgcmV0dXJuIG5lYXJDaGFuZ2VzKGNvbXBhcmUoYXdhaXQgdGhpcy5zdG9yZS50ZXh0KHBhdGgsIGNoYW5nZS5iZWZvcmUpLCBhd2FpdCB0aGlzLnN0b3JlLnRleHQocGF0aCwgY2hhbmdlLmFmdGVyKSkpO1xuICAgIH0pO1xuICB9XG5cbiAgLyoqXG4gICAqIFB1dHMgdGhlIG5vdGUgYmFjayB0byBob3cgaXQgd2FzIGJlZm9yZSBhIGNoYW5nZS4gVW5zYXZlZCB0eXBpbmcgaXMgc2F2ZWQgYW5kIHRoZSB0ZXh0IHRoZXJlIG5vdyBpcyBrZXB0IGZpcnN0LFxuICAgKiB3aGF0ZXZlciBpdHMgc2l6ZSBvciBraW5kOyBub3RoaW5nIGlzIHdyaXR0ZW4gdW50aWwgYm90aCBhcmUgb24gZGlzay4gRmFsc2Ugd2hlbiB0aGUgbm90ZSBhbHJlYWR5IHJlYWRzIHNvLlxuICAgKi9cbiAgYXN5bmMgZ29CYWNrKHBhdGg6IHN0cmluZywgaWQ6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgVFJJRVM7IGkrKykge1xuICAgICAgYXdhaXQgdGhpcy5ub3Rlcy5zYXZlVHlwaW5nKHBhdGgpO1xuICAgICAgY29uc3QgdGV4dHMgPSBhd2FpdCB0aGlzLm5leHQoYXN5bmMgKCkgPT4ge1xuICAgICAgICBjb25zdCBjdXJyZW50ID0gYXdhaXQgdGhpcy5ub3Rlcy5yZWFkKHBhdGgpO1xuICAgICAgICBpZiAoYXdhaXQgdGhpcy5zdG9yZS5yZWNvcmQocGF0aCwgY3VycmVudCwgJ291dHNpZGUnLCB7IG5vdzogdGhpcy5ub3coKSB9KSkgdGhpcy5jaGFuZ2VkKHBhdGgpO1xuICAgICAgICBjb25zdCBub3RlID0gYXdhaXQgdGhpcy5zdG9yZS5yZWFkKHBhdGgpO1xuICAgICAgICBjb25zdCBjaGFuZ2UgPSBub3RlPy5jaGFuZ2VzLmZpbmQoKGMpID0+IGMuaWQgPT09IGlkKTtcbiAgICAgICAgaWYgKCFub3RlIHx8ICFjaGFuZ2UpIHRocm93IG5ldyBFcnJvcignVGhpcyBjaGFuZ2UgaXMgbm8gbG9uZ2VyIGtlcHQuJyk7XG4gICAgICAgIGlmICgoYXdhaXQgdGhpcy5zdG9yZS50ZXh0KHBhdGgsIG5vdGUuaGVhZC50ZXh0KSkgIT09IGN1cnJlbnQpIHRocm93IG5ldyBFcnJvcignVGhlIHRleHQgdGhlcmUgbm93IGNvdWxkIG5vdCBiZSBrZXB0LicpO1xuICAgICAgICByZXR1cm4geyBjdXJyZW50LCB0YXJnZXQ6IGF3YWl0IHRoaXMuc3RvcmUudGV4dChwYXRoLCBjaGFuZ2UuYmVmb3JlKSB9O1xuICAgICAgfSk7XG4gICAgICBpZiAodGV4dHMuY3VycmVudCA9PT0gdGV4dHMudGFyZ2V0KSByZXR1cm4gZmFsc2U7XG4gICAgICB0aGlzLmdvaW5nVG8uc2V0KHBhdGgsIHRleHRzLnRhcmdldCk7XG4gICAgICB0cnkge1xuICAgICAgICBpZiAoIShhd2FpdCB0aGlzLm5vdGVzLnJlcGxhY2UocGF0aCwgdGV4dHMuY3VycmVudCwgdGV4dHMudGFyZ2V0KSkpIGNvbnRpbnVlO1xuICAgICAgICAvLyBUaGUgdmF1bHQgaGFzIHRvbGQgb2YgdGhlIHdyaXRlIGJ5IG5vdzsgdGhpcyBpcyBmb3Igd2hlbiBpdCBkaWQgbm90LlxuICAgICAgICBhd2FpdCB0aGlzLm5leHQoKCkgPT4gdGhpcy5zdG9yZS5yZWNvcmQocGF0aCwgdGV4dHMudGFyZ2V0LCAnYmFjaycsIHsgbm93OiB0aGlzLm5vdygpIH0pKTtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHRoaXMuZ29pbmdUby5kZWxldGUocGF0aCk7XG4gICAgICB9XG4gICAgICB0aGlzLmNoYW5nZWQocGF0aCk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgdGhyb3cgbmV3IEVycm9yKCdUaGUgbm90ZSBrZWVwcyBjaGFuZ2luZy4gVHJ5IGFnYWluIGluIGEgbW9tZW50LicpO1xuICB9XG59XG4iLCAiLy8gVGhlIHZhdWx0J3Mgbm90ZXMgYW5kIHRoZSB2aWV3cyB0aGV5IGFyZSBvcGVuIGluLiBXaGF0IGlzIGludGVybmFsIHRvIGEgdmlldyAoYHNhdmluZ2AsIGBsYXN0U2F2ZWREYXRhYCkgaXMgcmVhZCBoZXJlIG9ubHkuXG5pbXBvcnQgeyBjcmVhdGVIYXNoIH0gZnJvbSAnbm9kZTpjcnlwdG8nO1xuaW1wb3J0IHsgcmVhZEZpbGUgfSBmcm9tICdub2RlOmZzL3Byb21pc2VzJztcbmltcG9ydCB7IGhvbWVkaXIgfSBmcm9tICdub2RlOm9zJztcbmltcG9ydCB7IGpvaW4sIHJlc29sdmUgfSBmcm9tICdub2RlOnBhdGgnO1xuaW1wb3J0IHsgVEZpbGUsIHR5cGUgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgeyBOb3RlcyB9IGZyb20gJy4vaGlzdG9yeSc7XG5pbXBvcnQgeyBzYW1lVGV4dCB9IGZyb20gJy4vbGluZXMnO1xuXG4vKiogT2JzaWRpYW4ncyBUZXh0RmlsZVZpZXcsIHdpdGggd2hhdCBIZWxlbml0ZSBhbmQgT2JzaWRpYW4ga2VlcCBvbiBpdC4gKi9cbmludGVyZmFjZSBOb3RlVmlldyB7XG4gIGZpbGU/OiBURmlsZSB8IG51bGw7XG4gIHNhdmluZz86IGJvb2xlYW47XG4gIGxhc3RTYXZlZERhdGE/OiBzdHJpbmcgfCBudWxsO1xuICBnZXRWaWV3RGF0YSgpOiBzdHJpbmc7XG4gIHNhdmUoKTogUHJvbWlzZTx2b2lkPjtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHZpZXdzT2YoYXBwOiBBcHAsIGZpbGU6IFRGaWxlKTogTm90ZVZpZXdbXSB7XG4gIGNvbnN0IG91dDogTm90ZVZpZXdbXSA9IFtdO1xuICBhcHAud29ya3NwYWNlLml0ZXJhdGVBbGxMZWF2ZXMoKGxlYWYpID0+IHtcbiAgICBjb25zdCB2aWV3ID0gbGVhZi52aWV3IGFzIHVua25vd24gYXMgTm90ZVZpZXc7XG4gICAgaWYgKHZpZXc/LmZpbGUgPT09IGZpbGUgJiYgdHlwZW9mIHZpZXcuZ2V0Vmlld0RhdGEgPT09ICdmdW5jdGlvbicgJiYgdHlwZW9mIHZpZXcuc2F2ZSA9PT0gJ2Z1bmN0aW9uJykgb3V0LnB1c2godmlldyk7XG4gIH0pO1xuICByZXR1cm4gb3V0O1xufVxuXG4vKiogQW4gZWRpdG9yIGhhcyBpdHMgb3duIGxpbmUgZW5kcywgc28gdGhvc2UgYWxvbmUgYXJlIG5vdCB0eXBpbmcuICovXG5jb25zdCBpc1R5cGVkID0gKHZpZXc6IE5vdGVWaWV3KSA9PiB0eXBlb2Ygdmlldy5sYXN0U2F2ZWREYXRhID09PSAnc3RyaW5nJyAmJiAhc2FtZVRleHQodmlldy5nZXRWaWV3RGF0YSgpLCB2aWV3Lmxhc3RTYXZlZERhdGEpO1xuXG4vKiogV2hhdCBpcyB0eXBlZCBpbiB0aGUgbm90ZSdzIHZpZXdzIGFuZCBub3Qgc2F2ZWQsIGFwYXJ0IGZyb20gYSB2aWV3IHRoYXQgaXMgc2F2aW5nIGl0IG5vdy4gKi9cbmV4cG9ydCBjb25zdCB0eXBlZEluID0gKHZpZXdzOiBOb3RlVmlld1tdKTogc3RyaW5nW10gPT4gdmlld3MuZmlsdGVyKCh2KSA9PiAhdi5zYXZpbmcgJiYgaXNUeXBlZCh2KSkubWFwKCh2KSA9PiB2LmdldFZpZXdEYXRhKCkpO1xuXG5leHBvcnQgY2xhc3MgVmF1bHROb3RlcyBpbXBsZW1lbnRzIE5vdGVzIHtcbiAgY29uc3RydWN0b3IocHJpdmF0ZSBhcHA6IEFwcCkge31cblxuICBwcml2YXRlIGZpbGUocGF0aDogc3RyaW5nKTogVEZpbGUge1xuICAgIGNvbnN0IGZpbGUgPSB0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocGF0aCk7XG4gICAgaWYgKCEoZmlsZSBpbnN0YW5jZW9mIFRGaWxlKSkgdGhyb3cgbmV3IEVycm9yKCdUaGUgbm90ZSBpcyBubyBsb25nZXIgdGhlcmUuJyk7XG4gICAgcmV0dXJuIGZpbGU7XG4gIH1cblxuICBhc3luYyByZWFkKHBhdGg6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nPiB7XG4gICAgcmV0dXJuIHRoaXMuYXBwLnZhdWx0LnJlYWQodGhpcy5maWxlKHBhdGgpKTtcbiAgfVxuXG4gIGFzeW5jIHNhdmVUeXBpbmcocGF0aDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgZm9yIChjb25zdCB2aWV3IG9mIHZpZXdzT2YodGhpcy5hcHAsIHRoaXMuZmlsZShwYXRoKSkpIGlmIChpc1R5cGVkKHZpZXcpKSBhd2FpdCB2aWV3LnNhdmUoKTtcbiAgfVxuXG4gIGFzeW5jIHJlcGxhY2UocGF0aDogc3RyaW5nLCBleHBlY3RlZDogc3RyaW5nLCB0ZXh0OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgICBjb25zdCBmaWxlID0gdGhpcy5maWxlKHBhdGgpO1xuICAgIC8vIEEgbm90ZSBpbiBhbm90aGVyIGVuY29kaW5nIHdhcyByZWFkIHdpdGggY2hhcmFjdGVycyBsb3N0LCBhbmQgd291bGQgYmUgd3JpdHRlbiBzby5cbiAgICBpZiAoIUJ1ZmZlci5mcm9tKGF3YWl0IHRoaXMuYXBwLnZhdWx0LnJlYWRCaW5hcnkoZmlsZSkpLmVxdWFscyhCdWZmZXIuZnJvbShleHBlY3RlZCwgJ3V0ZjgnKSkpIHtcbiAgICAgIGlmICgoYXdhaXQgdGhpcy5hcHAudmF1bHQucmVhZChmaWxlKSkgIT09IGV4cGVjdGVkKSByZXR1cm4gZmFsc2U7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoJ1RoZSBub3RlIGlzIG5vdCBzYXZlZCBhcyBVVEYtOCwgc28gaXRzIHRleHQgY291bGQgYmUgZGFtYWdlZC4nKTtcbiAgICB9XG4gICAgbGV0IGRvbmUgPSBmYWxzZTtcbiAgICBhd2FpdCB0aGlzLmFwcC52YXVsdC5wcm9jZXNzKGZpbGUsIChub3cpID0+IHtcbiAgICAgIGlmIChub3cgIT09IGV4cGVjdGVkIHx8IHR5cGVkSW4odmlld3NPZih0aGlzLmFwcCwgZmlsZSkpLmxlbmd0aCB8fCB2aWV3c09mKHRoaXMuYXBwLCBmaWxlKS5zb21lKCh2KSA9PiB2LnNhdmluZykpIHJldHVybiBub3c7XG4gICAgICBkb25lID0gdHJ1ZTtcbiAgICAgIHJldHVybiB0ZXh0O1xuICAgIH0pO1xuICAgIHJldHVybiBkb25lO1xuICB9XG59XG5cbi8qKiBUaGlzIHZhdWx0J3MgZm9sZGVyIGZvciB0aGUgaGlzdG9yeSwgaW4geW91ciBIZWxlbml0ZSBmb2xkZXIuIFRoZSB2YXVsdCdzIGlkIGdvZXMgYWxvbmcgd2hlbiB0aGUgdmF1bHQgaXMgbW92ZWQuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gaGlzdG9yeUZvbGRlcihhcHA6IEFwcCk6IFByb21pc2U8c3RyaW5nPiB7XG4gIGNvbnN0IHZhdWx0ID0gYXBwLnZhdWx0IGFzIHVua25vd24gYXMgeyB1c2VyUm9vdD86IHN0cmluZzsgY29uZmlnRGlyOiBzdHJpbmc7IGFkYXB0ZXI6IHsgZ2V0QmFzZVBhdGgoKTogc3RyaW5nIH0gfTtcbiAgY29uc3QgYmFzZSA9IHJlc29sdmUodmF1bHQuYWRhcHRlci5nZXRCYXNlUGF0aCgpKTtcbiAgY29uc3QgaWQgPSBhd2FpdCByZWFkRmlsZShqb2luKGJhc2UsIHZhdWx0LmNvbmZpZ0RpciwgJ3ZhdWx0LWlkJyksICd1dGY4JykudGhlbigocykgPT4gcy50cmltKCksICgpID0+ICcnKTtcbiAgY29uc3QgbmFtZSA9IC9eW1xcdy1dezgsNjR9JC8udGVzdChpZCkgPyBpZCA6IGNyZWF0ZUhhc2goJ3NoYTEnKS51cGRhdGUoYmFzZSkuZGlnZXN0KCdoZXgnKTtcbiAgcmV0dXJuIGpvaW4odmF1bHQudXNlclJvb3QgfHwgam9pbihob21lZGlyKCksICcuaGVsZW5pdGUnKSwgJ25vdGUtaGlzdG9yeScsIG5hbWUpO1xufVxuIiwgIi8vIFRoZSBrZXB0IHRleHRzLCBpbiBhIGZvbGRlciBvdXRzaWRlIHRoZSB2YXVsdC4gRWFjaCBub3RlIGhhcyBhIGZvbGRlciBvZiBpdHMgb3duOiBub3RlLmpzb24sIGFuZCBlYWNoIHRleHQgaXQgbmFtZXMsXG4vLyBjb21wcmVzc2VkLiBBIHRleHQgaXMgb24gZGlzayBiZWZvcmUgbm90ZS5qc29uIG5hbWVzIGl0LCBhbmQgaXMgcmVtb3ZlZCBvbmx5IG9uY2Ugbm90ZS5qc29uIG5vIGxvbmdlciBkb2VzLlxuLy8gTm90aGluZyBpcyByZW1lbWJlcmVkIGJldHdlZW4gY2FsbHMuIENhbGxzIG11c3Qgbm90IG92ZXJsYXA6IGhpc3RvcnkudHMgcnVucyB0aGVtIG9uZSBhdCBhIHRpbWUuXG5pbXBvcnQgeyBjcmVhdGVIYXNoLCByYW5kb21VVUlEIH0gZnJvbSAnbm9kZTpjcnlwdG8nO1xuaW1wb3J0IHsgbWtkaXIsIHJlYWRGaWxlLCByZWFkZGlyLCByZW5hbWUsIHJtLCBzdGF0LCB3cml0ZUZpbGUgfSBmcm9tICdub2RlOmZzL3Byb21pc2VzJztcbmltcG9ydCB7IGpvaW4gfSBmcm9tICdub2RlOnBhdGgnO1xuaW1wb3J0IHsgcHJvbWlzaWZ5IH0gZnJvbSAnbm9kZTp1dGlsJztcbmltcG9ydCB7IGd1bnppcCwgZ3ppcCB9IGZyb20gJ25vZGU6emxpYic7XG5pbXBvcnQgeyBjb21wYXJlLCBjb3VudHMsIHNhbWVUZXh0IH0gZnJvbSAnLi9saW5lcyc7XG5pbXBvcnQgeyBLRVBULCBQQVVTRSwgdHlwZSBCeSB9IGZyb20gJy4vcnVsZXMnO1xuXG5jb25zdCBwYWNrID0gcHJvbWlzaWZ5KGd6aXApO1xuY29uc3QgdW5wYWNrID0gcHJvbWlzaWZ5KGd1bnppcCk7XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ2hhbmdlIHtcbiAgaWQ6IHN0cmluZztcbiAgLyoqIFdoZW4gaXQgd2FzIG1hZGU7IGZvciB0eXBpbmcsIHdoZW4gaXQgd2FzIGxhc3QgYWRkZWQgdG8uICovXG4gIGF0OiBudW1iZXI7XG4gIGJ5OiBCeTtcbiAgLyoqIFRoZSB0ZXh0cyBiZWZvcmUgYW5kIGFmdGVyIGl0LCBieSBuYW1lLiAqL1xuICBiZWZvcmU6IHN0cmluZztcbiAgYWZ0ZXI6IHN0cmluZztcbiAgYWRkZWQ6IG51bWJlcjtcbiAgcmVtb3ZlZDogbnVtYmVyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFN0YXQge1xuICBtdGltZTogbnVtYmVyO1xuICBzaXplOiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTm90ZUZpbGUge1xuICB2ZXJzaW9uOiAxO1xuICBwYXRoOiBzdHJpbmc7XG4gIC8qKiBUaGUgbm90ZSBhcyBsYXN0IHNlZW4uICovXG4gIGhlYWQ6IFN0YXQgJiB7IHRleHQ6IHN0cmluZyB9O1xuICAvKiogT2xkZXN0IGZpcnN0LiAqL1xuICBjaGFuZ2VzOiBDaGFuZ2VbXTtcbn1cblxuY29uc3QgRk9MREVSID0gL15bMC05YS1mXXs0MH0kLztcbmNvbnN0IFRFWFQgPSAvXihbMC05YS1mXXs2NH0pXFwuZ3okLztcbmNvbnN0IG5hbWVPZiA9ICh0ZXh0OiBzdHJpbmcpID0+IGNyZWF0ZUhhc2goJ3NoYTI1NicpLnVwZGF0ZSh0ZXh0LCAndXRmOCcpLmRpZ2VzdCgnaGV4Jyk7XG5jb25zdCBmb2xkZXJPZiA9IChwYXRoOiBzdHJpbmcpID0+IGNyZWF0ZUhhc2goJ3NoYTEnKS51cGRhdGUocGF0aCwgJ3V0ZjgnKS5kaWdlc3QoJ2hleCcpO1xuY29uc3QgbWlzc2luZyA9IChlOiB1bmtub3duKSA9PiAoZSBhcyB7IGNvZGU/OiBzdHJpbmcgfSB8IG51bGwpPy5jb2RlID09PSAnRU5PRU5UJztcblxuZXhwb3J0IGNsYXNzIEhpc3RvcnlTdG9yZSB7XG4gIGNvbnN0cnVjdG9yKHJlYWRvbmx5IGRpcjogc3RyaW5nKSB7fVxuXG4gIHByaXZhdGUgYXQocGF0aDogc3RyaW5nLCAuLi5tb3JlOiBzdHJpbmdbXSk6IHN0cmluZyB7XG4gICAgcmV0dXJuIGpvaW4odGhpcy5kaXIsIGZvbGRlck9mKHBhdGgpLCAuLi5tb3JlKTtcbiAgfVxuXG4gIC8qKiBUaGUgbm90ZSdzIHJlY29yZCwgb3IgbnVsbCB3aGVuIG5vdGhpbmcgaXMga2VwdCBvZiBpdC4gKi9cbiAgYXN5bmMgcmVhZChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPE5vdGVGaWxlIHwgbnVsbD4ge1xuICAgIGxldCByYXc6IHN0cmluZztcbiAgICB0cnkge1xuICAgICAgcmF3ID0gYXdhaXQgcmVhZEZpbGUodGhpcy5hdChwYXRoLCAnbm90ZS5qc29uJyksICd1dGY4Jyk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgaWYgKG1pc3NpbmcoZSkpIHJldHVybiBudWxsO1xuICAgICAgdGhyb3cgZTtcbiAgICB9XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IG5vdGUgPSBKU09OLnBhcnNlKHJhdykgYXMgTm90ZUZpbGU7XG4gICAgICBpZiAobm90ZS52ZXJzaW9uID09PSAxICYmIG5vdGUuaGVhZCAmJiBBcnJheS5pc0FycmF5KG5vdGUuY2hhbmdlcykpIHJldHVybiBub3RlO1xuICAgIH0gY2F0Y2ggeyAvKiBzZXQgYXNpZGUgYmVsb3cgKi8gfVxuICAgIC8vIE5ldmVyIHdyaXR0ZW4gb3ZlcjogaXRzIHRleHRzIG1heSBzdGlsbCBiZSB3YW50ZWQuXG4gICAgYXdhaXQgcmVuYW1lKHRoaXMuYXQocGF0aCksIGAke3RoaXMuYXQocGF0aCl9LnVucmVhZGFibGUtJHtEYXRlLm5vdygpfWApO1xuICAgIHJldHVybiBudWxsO1xuICB9XG5cbiAgLyoqIEEga2VwdCB0ZXh0LCBjaGVja2VkIGFnYWluc3QgaXRzIG5hbWUuICovXG4gIGFzeW5jIHRleHQocGF0aDogc3RyaW5nLCBuYW1lOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz4ge1xuICAgIGNvbnN0IHRleHQgPSAoYXdhaXQgdW5wYWNrKGF3YWl0IHJlYWRGaWxlKHRoaXMuYXQocGF0aCwgYCR7bmFtZX0uZ3pgKSkpKS50b1N0cmluZygndXRmOCcpO1xuICAgIGlmIChuYW1lT2YodGV4dCkgIT09IG5hbWUpIHRocm93IG5ldyBFcnJvcignQSBrZXB0IHRleHQgaXMgZGFtYWdlZC4nKTtcbiAgICByZXR1cm4gdGV4dDtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgd3JpdGVXaG9sZShmaWxlOiBzdHJpbmcsIGRhdGE6IHN0cmluZyB8IEJ1ZmZlcik6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHRlbXAgPSBgJHtmaWxlfS4ke3JhbmRvbVVVSUQoKX0udG1wYDtcbiAgICBhd2FpdCB3cml0ZUZpbGUodGVtcCwgZGF0YSwgeyBtb2RlOiAwbzYwMCB9KTtcbiAgICBhd2FpdCByZW5hbWUodGVtcCwgZmlsZSk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGtlZXBUZXh0KHBhdGg6IHN0cmluZywgdGV4dDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgICBjb25zdCBuYW1lID0gbmFtZU9mKHRleHQpO1xuICAgIGNvbnN0IGZpbGUgPSB0aGlzLmF0KHBhdGgsIGAke25hbWV9Lmd6YCk7XG4gICAgaWYgKCEoYXdhaXQgc3RhdChmaWxlKS50aGVuKCgpID0+IHRydWUsICgpID0+IGZhbHNlKSkpIGF3YWl0IHRoaXMud3JpdGVXaG9sZShmaWxlLCBhd2FpdCBwYWNrKEJ1ZmZlci5mcm9tKHRleHQsICd1dGY4JykpKTtcbiAgICByZXR1cm4gbmFtZTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgd3JpdGUobm90ZTogTm90ZUZpbGUsIG5vdzogbnVtYmVyKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgbm90ZS5jaGFuZ2VzID0gbm90ZS5jaGFuZ2VzLmZpbHRlcigoYykgPT4gYy5hdCA+PSBub3cgLSBLRVBUKTtcbiAgICBhd2FpdCB0aGlzLndyaXRlV2hvbGUodGhpcy5hdChub3RlLnBhdGgsICdub3RlLmpzb24nKSwgSlNPTi5zdHJpbmdpZnkobm90ZSkpO1xuICAgIGNvbnN0IG5hbWVkID0gbmV3IFNldChbbm90ZS5oZWFkLnRleHQsIC4uLm5vdGUuY2hhbmdlcy5mbGF0TWFwKChjKSA9PiBbYy5iZWZvcmUsIGMuYWZ0ZXJdKV0pO1xuICAgIGZvciAoY29uc3QgZmlsZSBvZiBhd2FpdCByZWFkZGlyKHRoaXMuYXQobm90ZS5wYXRoKSkpIHtcbiAgICAgIGNvbnN0IG5hbWUgPSBURVhULmV4ZWMoZmlsZSk/LlsxXTtcbiAgICAgIGlmIChuYW1lICYmICFuYW1lZC5oYXMobmFtZSkpIGF3YWl0IHJtKHRoaXMuYXQobm90ZS5wYXRoLCBmaWxlKSwgeyBmb3JjZTogdHJ1ZSB9KTtcbiAgICB9XG4gIH1cblxuICAvKiogUmVjb3JkcyB0aGF0IHRoZSBub3RlIG5vdyByZWFkcyBgdGV4dGAuIFRoZSBmaXJzdCB0aW1lLCBpdCBpcyBvbmx5IGtlcHQuIFJldHVybnMgd2hldGhlciB0aGUgbGlzdCBvZiBjaGFuZ2VzIGlzIGFub3RoZXIuICovXG4gIGFzeW5jIHJlY29yZChwYXRoOiBzdHJpbmcsIHRleHQ6IHN0cmluZywgYnk6IEJ5LCBvOiB7IG5vdzogbnVtYmVyOyBzdGF0PzogU3RhdDsgYXQ/OiBudW1iZXIgfSk6IFByb21pc2U8Ym9vbGVhbj4ge1xuICAgIGNvbnN0IG5vdGUgPSBhd2FpdCB0aGlzLnJlYWQocGF0aCk7XG4gICAgY29uc3Qgc2VlbiA9IG8uc3RhdCA/PyB7IG10aW1lOiAwLCBzaXplOiAtMSB9O1xuICAgIGlmICghbm90ZSkge1xuICAgICAgYXdhaXQgbWtkaXIodGhpcy5hdChwYXRoKSwgeyByZWN1cnNpdmU6IHRydWUsIG1vZGU6IDBvNzAwIH0pO1xuICAgICAgYXdhaXQgdGhpcy53cml0ZSh7IHZlcnNpb246IDEsIHBhdGgsIGhlYWQ6IHsgbXRpbWU6IHNlZW4ubXRpbWUsIHNpemU6IHNlZW4uc2l6ZSwgdGV4dDogYXdhaXQgdGhpcy5rZWVwVGV4dChwYXRoLCB0ZXh0KSB9LCBjaGFuZ2VzOiBbXSB9LCBvLm5vdyk7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGNvbnN0IGZyb20gPSBub3RlLmhlYWQudGV4dDtcbiAgICBpZiAoZnJvbSA9PT0gbmFtZU9mKHRleHQpKSB7XG4gICAgICBpZiAoby5zdGF0ICYmIChub3RlLmhlYWQubXRpbWUgIT09IHNlZW4ubXRpbWUgfHwgbm90ZS5oZWFkLnNpemUgIT09IHNlZW4uc2l6ZSkpIGF3YWl0IHRoaXMud3JpdGUoeyAuLi5ub3RlLCBoZWFkOiB7IG10aW1lOiBzZWVuLm10aW1lLCBzaXplOiBzZWVuLnNpemUsIHRleHQ6IGZyb20gfSB9LCBvLm5vdyk7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGNvbnN0IG5hbWUgPSBhd2FpdCB0aGlzLmtlZXBUZXh0KHBhdGgsIHRleHQpO1xuICAgIGNvbnN0IGNoYW5nZWQgPSBhd2FpdCB0aGlzLmFkZChub3RlLCBmcm9tLCBuYW1lLCB0ZXh0LCBieSwgTWF0aC5taW4oby5hdCA/PyBvLm5vdywgby5ub3cpKTtcbiAgICBub3RlLmhlYWQgPSB7IG10aW1lOiBzZWVuLm10aW1lLCBzaXplOiBzZWVuLnNpemUsIHRleHQ6IG5hbWUgfTtcbiAgICBhd2FpdCB0aGlzLndyaXRlKG5vdGUsIG8ubm93KTtcbiAgICByZXR1cm4gY2hhbmdlZDtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgYWRkKG5vdGU6IE5vdGVGaWxlLCBmcm9tOiBzdHJpbmcsIG5hbWU6IHN0cmluZywgdGV4dDogc3RyaW5nLCBieTogQnksIHRpbWU6IG51bWJlcik6IFByb21pc2U8Ym9vbGVhbj4ge1xuICAgIGNvbnN0IGxhc3QgPSBub3RlLmNoYW5nZXMuYXQoLTEpO1xuICAgIGNvbnN0IGF0ID0gTWF0aC5tYXgodGltZSwgbGFzdD8uYXQgPz8gMCk7XG4gICAgY29uc3Qgam9pbnMgPSBieSA9PT0gJ3lvdScgJiYgbGFzdD8uYnkgPT09ICd5b3UnICYmIGxhc3QuYWZ0ZXIgPT09IGZyb20gJiYgYXQgLSBsYXN0LmF0IDw9IFBBVVNFO1xuICAgIGNvbnN0IGJlZm9yZSA9IGpvaW5zID8gbGFzdC5iZWZvcmUgOiBmcm9tO1xuICAgIGxldCBvbGQ6IHN0cmluZztcbiAgICB0cnkge1xuICAgICAgb2xkID0gYXdhaXQgdGhpcy50ZXh0KG5vdGUucGF0aCwgYmVmb3JlKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zb2xlLmVycm9yKGBbbm90ZS1oaXN0b3J5XSB0aGUgdGV4dCBiZWZvcmUgdGhpcyBjaGFuZ2UgdG8gJHtub3RlLnBhdGh9IGNvdWxkIG5vdCBiZSByZWFkYCwgZSk7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGlmIChqb2lucykgbm90ZS5jaGFuZ2VzLnBvcCgpO1xuICAgIC8vIFR5cGVkIGFuZCB0YWtlbiBiYWNrIGFnYWluLCBvciBvbmx5IG90aGVyIGxpbmUgZW5kczogbm90aGluZyB0byBzZWUuXG4gICAgaWYgKHNhbWVUZXh0KG9sZCwgdGV4dCkpIHJldHVybiBqb2lucztcbiAgICBub3RlLmNoYW5nZXMucHVzaCh7IGlkOiBqb2lucyA/IGxhc3QuaWQgOiByYW5kb21VVUlEKCksIGF0LCBieSwgYmVmb3JlLCBhZnRlcjogbmFtZSwgLi4uY291bnRzKGNvbXBhcmUob2xkLCB0ZXh0KSkgfSk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICAvKiogVHJ1ZSB3aGVuIHRoZSBub3RlIGlzIGFzIGl0IHdhcyBsYXN0IHNlZW4sIHNvIGl0IG5lZWQgbm90IGJlIHJlYWQuIERyb3BzIHdoYXQgaXMgdG9vIG9sZC4gKi9cbiAgYXN5bmMgY3VycmVudChwYXRoOiBzdHJpbmcsIHNlZW46IFN0YXQsIG5vdzogbnVtYmVyKTogUHJvbWlzZTxib29sZWFuPiB7XG4gICAgY29uc3Qgbm90ZSA9IGF3YWl0IHRoaXMucmVhZChwYXRoKTtcbiAgICBpZiAoIW5vdGUpIHJldHVybiBmYWxzZTtcbiAgICBpZiAobm90ZS5jaGFuZ2VzLnNvbWUoKGMpID0+IGMuYXQgPCBub3cgLSBLRVBUKSkgYXdhaXQgdGhpcy53cml0ZShub3RlLCBub3cpO1xuICAgIHJldHVybiBub3RlLmhlYWQubXRpbWUgPT09IHNlZW4ubXRpbWUgJiYgbm90ZS5oZWFkLnNpemUgPT09IHNlZW4uc2l6ZTtcbiAgfVxuXG4gIC8qKiBUaGUgaGlzdG9yeSBnb2VzIHdpdGggdGhlIG5vdGUuIFdoYXQgd2FzIGtlcHQgb2YgYSBub3RlIHRoYXQgd2FzIGF0IGB0b2AgYmVmb3JlIGlzIHJlcGxhY2VkLiAqL1xuICBhc3luYyBtb3ZlKGZyb206IHN0cmluZywgdG86IHN0cmluZywgbm93OiBudW1iZXIpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBub3RlID0gYXdhaXQgdGhpcy5yZWFkKGZyb20pO1xuICAgIGlmICghbm90ZSB8fCBmcm9tID09PSB0bykgcmV0dXJuO1xuICAgIGF3YWl0IHJtKHRoaXMuYXQodG8pLCB7IHJlY3Vyc2l2ZTogdHJ1ZSwgZm9yY2U6IHRydWUgfSk7XG4gICAgYXdhaXQgcmVuYW1lKHRoaXMuYXQoZnJvbSksIHRoaXMuYXQodG8pKTtcbiAgICBhd2FpdCB0aGlzLndyaXRlKHsgLi4ubm90ZSwgcGF0aDogdG8gfSwgbm93KTtcbiAgfVxuXG4gIC8qKiBSZW1vdmVzIHdoYXQgd2FzIGtlcHQgb2Ygbm90ZXMgdGhhdCBhcmUgZ29uZSwgb25jZSBub3RoaW5nIGhhcyBiZWVuIGFkZGVkIHRvIGl0IGZvciAzMCBkYXlzLiAqL1xuICBhc3luYyBkcm9wR29uZShwYXRoczogSXRlcmFibGU8c3RyaW5nPiwgbm93OiBudW1iZXIpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBoZXJlID0gbmV3IFNldChbLi4ucGF0aHNdLm1hcChmb2xkZXJPZikpO1xuICAgIGNvbnN0IG5hbWVzID0gYXdhaXQgcmVhZGRpcih0aGlzLmRpcikuY2F0Y2goKGU6IHVua25vd24pID0+IHtcbiAgICAgIGlmIChtaXNzaW5nKGUpKSByZXR1cm4gW107XG4gICAgICB0aHJvdyBlO1xuICAgIH0pO1xuICAgIGZvciAoY29uc3QgbmFtZSBvZiBuYW1lcykge1xuICAgICAgaWYgKCFGT0xERVIudGVzdChuYW1lKSB8fCBoZXJlLmhhcyhuYW1lKSkgY29udGludWU7XG4gICAgICBjb25zdCBzID0gYXdhaXQgc3RhdChqb2luKHRoaXMuZGlyLCBuYW1lLCAnbm90ZS5qc29uJykpLmNhdGNoKCgpID0+IG51bGwpO1xuICAgICAgaWYgKHMgJiYgcy5tdGltZU1zIDwgbm93IC0gS0VQVCkgYXdhaXQgcm0oam9pbih0aGlzLmRpciwgbmFtZSksIHsgcmVjdXJzaXZlOiB0cnVlLCBmb3JjZTogdHJ1ZSB9KTtcbiAgICB9XG4gIH1cbn1cbiIsICIvLyBUaGUgTm90ZSBoaXN0b3J5IHBhbmUuIEl0IGhhcyBvbmUgc2NyZWVuLCB3aGljaCBmb2xsb3dzIHRoZSBub3RlIHlvdSBhcmUgaW4sIHNvIHRoZXJlIGlzIG5vdGhpbmcgZm9yIEJhY2sgdG8gd2Fsay5cbmltcG9ydCB7IEl0ZW1WaWV3LCBzZXRJY29uLCBzZXRUb29sdGlwLCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSwgdHlwZSBEaWZmTGluZSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB0eXBlIHsgTGlzdGluZyB9IGZyb20gJy4vaGlzdG9yeSc7XG5pbXBvcnQgeyBzdW1tYXJ5IH0gZnJvbSAnLi9saW5lcyc7XG5pbXBvcnQgeyBieURheSwgY2xvY2ssIHR5cGUgQnksIHR5cGUgU2tpcHBlZCB9IGZyb20gJy4vcnVsZXMnO1xuaW1wb3J0IHR5cGUgeyBDaGFuZ2UgfSBmcm9tICcuL3N0b3JlJztcblxuZXhwb3J0IGNvbnN0IFZJRVdfVFlQRSA9ICdub3RlLWhpc3RvcnknO1xuXG5leHBvcnQgaW50ZXJmYWNlIEhpc3RvcnlIb3N0IHtcbiAgc3RhdGUoKTogeyBub3RlOiBib29sZWFuOyBsaXN0aW5nOiBMaXN0aW5nIHwgbnVsbDsgZXJyb3I6IHN0cmluZzsgbGltaXQ6IG51bWJlciB9O1xuICAvKiogQW4gb3BlbiByb3cncyBsaW5lcywgb3Igd2h5IHRoZXkgY291bGQgbm90IGJlIHJlYWQ7IG51bGwgd2hpbGUgdGhleSBhcmUgcmVhZDsgdW5kZWZpbmVkIGZvciBhIGNsb3NlZCByb3cuICovXG4gIGxpbmVzT2YoaWQ6IHN0cmluZyk6IERpZmZMaW5lW10gfCBzdHJpbmcgfCBudWxsIHwgdW5kZWZpbmVkO1xuICB0b2dnbGUoaWQ6IHN0cmluZywgb3BlbjogYm9vbGVhbik6IFByb21pc2U8dm9pZD47XG4gIHNob3dNb3JlKCk6IHZvaWQ7XG4gIGdvQmFjayhjaGFuZ2U6IENoYW5nZSk6IFByb21pc2U8dm9pZD47XG4gIHJlZnJlc2goKTogUHJvbWlzZTx2b2lkPjtcbn1cblxuY29uc3QgU09VUkNFOiBSZWNvcmQ8QnksIHsgaWNvbjogc3RyaW5nOyBsYWJlbDogc3RyaW5nIH0+ID0ge1xuICB5b3U6IHsgaWNvbjogJ3BlbmNpbCcsIGxhYmVsOiAnWW91IHdyb3RlIHRoaXMgaGVyZScgfSxcbiAgb3V0c2lkZTogeyBpY29uOiAnZmlsZS1pbnB1dCcsIGxhYmVsOiAnV3JpdHRlbiBieSBhbiBhZ2VudCwgYW5vdGhlciBhcHAgb3IgYSBwbHVnaW4nIH0sXG4gIGJhY2s6IHsgaWNvbjogJ2hpc3RvcnknLCBsYWJlbDogJ1lvdSB3ZW50IGJhY2sgdG8gYW4gZWFybGllciB0ZXh0JyB9LFxufTtcblxuY29uc3QgTk9UX0tFUFQ6IFJlY29yZDxTa2lwcGVkLCBzdHJpbmc+ID0ge1xuICBzZXNzaW9uOiAnQ2hhbmdlcyB0byBhIHNlc3Npb25cdTIwMTlzIG5vdGUgYXJlIG5vdCBrZXB0OiBIZWxlbml0ZSB3cml0ZXMgaXQgYWxsIGRheS4nLFxuICBsYXJnZTogJ0NoYW5nZXMgdG8gbm90ZXMgb3ZlciAxIE1CIGFyZSBub3Qga2VwdC4nLFxufTtcblxuZXhwb3J0IGNsYXNzIEhpc3RvcnlWaWV3IGV4dGVuZHMgSXRlbVZpZXcge1xuICBjb25zdHJ1Y3RvcihsZWFmOiBXb3Jrc3BhY2VMZWFmLCBwcml2YXRlIGhvc3Q6IEhpc3RvcnlIb3N0KSB7XG4gICAgc3VwZXIobGVhZik7XG4gIH1cblxuICBnZXRWaWV3VHlwZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiBWSUVXX1RZUEU7XG4gIH1cbiAgZ2V0RGlzcGxheVRleHQoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gJ05vdGUgaGlzdG9yeSc7XG4gIH1cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAnaGlzdG9yeSc7XG4gIH1cblxuICBhc3luYyBvbk9wZW4oKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5jb250ZW50RWwuYWRkQ2xhc3MoJ25vdGUtaGlzdG9yeS12aWV3Jyk7XG4gICAgdGhpcy5kcmF3KCk7XG4gICAgYXdhaXQgdGhpcy5ob3N0LnJlZnJlc2goKTtcbiAgfVxuXG4gIC8qKiBEcmF3cyBldmVyeXRoaW5nIGFnYWluLCBrZWVwaW5nIHRoZSBzY3JvbGwgYW5kIHdoZXJlIHRoZSBrZXlib2FyZCB3YXMuICovXG4gIGRyYXcoKTogdm9pZCB7XG4gICAgY29uc3QgZWwgPSB0aGlzLmNvbnRlbnRFbDtcbiAgICBjb25zdCBzY3JvbGwgPSBlbC5zY3JvbGxUb3A7XG4gICAgY29uc3QgYWN0aXZlID0gZWwub3duZXJEb2N1bWVudC5hY3RpdmVFbGVtZW50IGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICBjb25zdCByb3cgPSBhY3RpdmUgJiYgZWwuY29udGFpbnMoYWN0aXZlKSA/IGFjdGl2ZS5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtY2hhbmdlXScpPy5kYXRhc2V0LmNoYW5nZSA6IHVuZGVmaW5lZDtcbiAgICBjb25zdCBvbkJ1dHRvbiA9IGFjdGl2ZT8udGFnTmFtZSA9PT0gJ0JVVFRPTic7XG4gICAgZWwuZW1wdHkoKTtcbiAgICB0aGlzLmJvZHkoZWwpO1xuICAgIGVsLnNjcm9sbFRvcCA9IHNjcm9sbDtcbiAgICBpZiAocm93KSBlbC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PihgW2RhdGEtY2hhbmdlPVwiJHtyb3d9XCJdICR7b25CdXR0b24gPyAnLmhlbC1jYXJkLWhlYWQgYnV0dG9uJyA6ICcuaGVsLWNhcmQtaGVhZCd9YCk/LmZvY3VzKHsgcHJldmVudFNjcm9sbDogdHJ1ZSB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYm9keShlbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb25zdCB7IG5vdGUsIGxpc3RpbmcsIGVycm9yLCBsaW1pdCB9ID0gdGhpcy5ob3N0LnN0YXRlKCk7XG4gICAgaWYgKCFub3RlKSByZXR1cm4gdm9pZCB1aS5lbXB0eVN0YXRlKGVsLCAnT3BlbiBhIG5vdGUgdG8gc2VlIGl0cyBjaGFuZ2VzLicpO1xuICAgIGlmIChlcnJvcikgcmV0dXJuIHZvaWQgdWkuZXJyb3JTdGF0ZShlbCwgZXJyb3IsICgpID0+IHZvaWQgdGhpcy5ob3N0LnJlZnJlc2goKSk7XG4gICAgaWYgKCFsaXN0aW5nKSByZXR1cm47XG4gICAgY29uc3QgeyBjaGFuZ2VzLCBza2lwcGVkIH0gPSBsaXN0aW5nO1xuICAgIGlmICghY2hhbmdlcy5sZW5ndGgpIHJldHVybiB2b2lkIHVpLmVtcHR5U3RhdGUoZWwsIHNraXBwZWQgPyBOT1RfS0VQVFtza2lwcGVkXSA6ICdObyBjaGFuZ2VzIHlldC4gVGhleSBhcmUga2VwdCBmcm9tIG5vdyBvbi4nKTtcbiAgICBpZiAoc2tpcHBlZCkgdWkuY2FsbG91dChlbCwgeyB0b25lOiAnaW5mbycsIHRleHQ6IE5PVF9LRVBUW3NraXBwZWRdIH0pO1xuICAgIGZvciAoY29uc3QgeyBkYXksIGNoYW5nZXM6IG1hZGUgfSBvZiBieURheShjaGFuZ2VzLnNsaWNlKC1saW1pdCksIERhdGUubm93KCkpKSB7XG4gICAgICB1aS5zZWN0aW9uSGVhZGluZyhlbCwgeyB0aXRsZTogZGF5LCBsZXZlbDogMyB9KTtcbiAgICAgIGZvciAoY29uc3QgY2hhbmdlIG9mIG1hZGUpIHRoaXMucm93KGVsLCBjaGFuZ2UpO1xuICAgIH1cbiAgICBjb25zdCBvbGRlciA9IGNoYW5nZXMubGVuZ3RoIC0gbGltaXQ7XG4gICAgaWYgKG9sZGVyID4gMCkgdWkuYnV0dG9uKGVsLCB7IHRleHQ6IGAke29sZGVyfSBvbGRlcmAsIGljb246ICdjaGV2cm9uLWRvd24nLCBvbkNsaWNrOiAoKSA9PiB0aGlzLmhvc3Quc2hvd01vcmUoKSB9KTtcbiAgfVxuXG4gIHByaXZhdGUgcm93KGVsOiBIVE1MRWxlbWVudCwgY2hhbmdlOiBDaGFuZ2UpOiB2b2lkIHtcbiAgICBjb25zdCBsaW5lcyA9IHRoaXMuaG9zdC5saW5lc09mKGNoYW5nZS5pZCk7XG4gICAgY29uc3QgY2FyZCA9IHVpLmRpc2Nsb3N1cmUoZWwsIHtcbiAgICAgIHRpdGxlOiBjbG9jayhjaGFuZ2UuYXQpLFxuICAgICAgY29tcGFjdDogdHJ1ZSxcbiAgICAgIHN1bW1hcnk6IHN1bW1hcnkoY2hhbmdlKSxcbiAgICAgIG9wZW46IGxpbmVzICE9IG51bGwsXG4gICAgICBvblRvZ2dsZTogKG9wZW4pID0+IHZvaWQgdGhpcy5ob3N0LnRvZ2dsZShjaGFuZ2UuaWQsIG9wZW4pLFxuICAgIH0pO1xuICAgIGNhcmQuZWwuZGF0YXNldC5jaGFuZ2UgPSBjaGFuZ2UuaWQ7XG4gICAgY29uc3QgeyBpY29uLCBsYWJlbCB9ID0gU09VUkNFW2NoYW5nZS5ieV07XG4gICAgY29uc3Qgc291cmNlID0gY2FyZC5sZWFkLmNyZWF0ZVNwYW4oeyBhdHRyOiB7IHJvbGU6ICdpbWcnLCAnYXJpYS1sYWJlbCc6IGxhYmVsIH0gfSk7XG4gICAgc2V0SWNvbihzb3VyY2UsIGljb24pO1xuICAgIHNldFRvb2x0aXAoc291cmNlLCBsYWJlbCk7XG4gICAgdWkuYnV0dG9uKGNhcmQuaGVhZCwgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICd1bmRvLTInLCBsYWJlbDogJ0dvIGJhY2sgdG8gYmVmb3JlIHRoaXMgY2hhbmdlJywgb25DbGljazogKCkgPT4gdm9pZCB0aGlzLmhvc3QuZ29CYWNrKGNoYW5nZSkgfSk7XG4gICAgaWYgKHR5cGVvZiBsaW5lcyA9PT0gJ3N0cmluZycpIHVpLmVycm9yU3RhdGUoY2FyZC5ib2R5LCBsaW5lcyk7XG4gICAgZWxzZSBpZiAobGluZXMpIHVpLmRpZmYoY2FyZC5ib2R5LCBsaW5lcywgeyBsYWJlbDogYENoYW5nZWQgbGluZXMsICR7Y2xvY2soY2hhbmdlLmF0KX1gIH0pO1xuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFDQSxJQUFBQSxtQkFBa0Q7QUFDbEQsSUFBQUMsbUJBQWtDOzs7QUNFbEMsSUFBTSxZQUFZO0FBR1gsSUFBTSxRQUFRLENBQUMsU0FBeUIsS0FBSyxRQUFRLFVBQVUsSUFBSTtBQUNuRSxJQUFNLFdBQVcsQ0FBQyxHQUFXLE1BQXVCLE1BQU0sS0FBSyxNQUFNLENBQUMsTUFBTSxNQUFNLENBQUM7QUFLMUYsU0FBUyxNQUFNLEdBQXNCLEdBQXNCLEtBQTRCO0FBQ3JGLFFBQU0sSUFBSSxFQUFFO0FBQ1osUUFBTSxJQUFJLEVBQUU7QUFDWixRQUFNLE9BQU8sS0FBSyxJQUFJLElBQUksR0FBRyxHQUFHO0FBQ2hDLFFBQU0sS0FBSyxJQUFJLFdBQVcsSUFBSSxPQUFPLENBQUM7QUFDdEMsUUFBTSxNQUFNLE9BQU87QUFDbkIsUUFBTSxRQUFzQixDQUFDO0FBQzdCLE1BQUksUUFBUTtBQUNaLFdBQVMsSUFBSSxHQUFHLEtBQUssUUFBUSxRQUFRLEdBQUcsS0FBSztBQUMzQyxVQUFNLEtBQUssR0FBRyxNQUFNLE1BQU0sSUFBSSxHQUFHLE1BQU0sSUFBSSxDQUFDLENBQUM7QUFDN0MsYUFBUyxJQUFJLENBQUMsR0FBRyxLQUFLLEdBQUcsS0FBSyxHQUFHO0FBQy9CLFVBQUlDLEtBQUksTUFBTSxDQUFDLEtBQU0sTUFBTSxLQUFLLEdBQUcsTUFBTSxJQUFJLENBQUMsSUFBSyxHQUFHLE1BQU0sSUFBSSxDQUFDLElBQU0sR0FBRyxNQUFNLElBQUksQ0FBQyxJQUFLLEdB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QUksQ0FBQyxLQUFNO0FBQ1gsU0FBSyxLQUFLLElBQUksSUFBSSxJQUFJO0FBQ3RCLFVBQU0sUUFBUSxNQUFNLEtBQUssVUFBVSxLQUFLLE1BQU0sRUFBRTtBQUNoRCxRQUFJLFNBQVMsS0FBSyxRQUFRLENBQUMsS0FBSyxLQUFLLElBQUksRUFBRSxFQUFHO0FBQzlDLFNBQUssS0FBSyxJQUFJLElBQUksS0FBSztBQUN2QixTQUFLLEtBQUs7QUFBQSxFQUNaO0FBQUEsRUFFQSxXQUFpQjtBQUNmLFNBQUssU0FBUztBQUNkLFNBQUssS0FBSztBQUFBLEVBQ1o7QUFBQSxFQUVBLE1BQU0sT0FBTyxRQUErQjtBQUMxQyxVQUFNLE9BQU8sS0FBSztBQUNsQixRQUFJLENBQUMsUUFBUSxLQUFLLE1BQU87QUFDekIsU0FBSyxRQUFRO0FBQ2IsUUFBSTtBQUNGLFlBQU0sT0FBTyxNQUFNLEtBQUssUUFBUSxPQUFPLEtBQUssTUFBTSxPQUFPLEVBQUU7QUFDM0QsMEJBQUcsT0FBTyxPQUFPLEdBQUcsS0FBSyxRQUFRLHNCQUFzQixNQUFNLE9BQU8sRUFBRSxDQUFDLEtBQUssR0FBRyxLQUFLLFFBQVEsbUNBQW1DLE1BQU0sT0FBTyxFQUFFLENBQUMsRUFBRTtBQUFBLElBQ25KLFNBQVMsR0FBRztBQUNWLDBCQUFHLE9BQU8sc0JBQXNCLFFBQVEsQ0FBQyxDQUFDLElBQUksRUFBRSxNQUFNLFFBQVEsQ0FBQztBQUFBLElBQ2pFLFVBQUU7QUFDQSxXQUFLLFFBQVE7QUFBQSxJQUNmO0FBQUEsRUFDRjtBQUFBO0FBQUEsRUFHQSxNQUFjLFFBQVEsTUFBNEI7QUFDaEQsUUFBSSxLQUFLLElBQUksVUFBVSxjQUFjLE1BQU0sS0FBTSxPQUFNLEtBQUssSUFBSSxVQUFVLFFBQVEsS0FBSyxFQUFFLFNBQVMsSUFBSTtBQUN0RyxTQUFLLE9BQU8sSUFBSTtBQUNoQixVQUFNLEtBQUssU0FBUztBQUFBLEVBQ3RCO0FBQUEsRUFFQSxNQUFNLFdBQTBCO0FBQzlCLFVBQU0sS0FBSyxJQUFJLFVBQVUsZUFBZSxXQUFXLFNBQVMsRUFBRSxRQUFRLE1BQU0sUUFBUSxLQUFLLENBQUM7QUFDMUYsVUFBTSxLQUFLLFFBQVE7QUFBQSxFQUNyQjtBQUNGOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIiwgIngiLCAiayIsICJpIiwgInN0YXQiLCAiaW1wb3J0X25vZGVfY3J5cHRvIiwgImltcG9ydF9wcm9taXNlcyIsICJpbXBvcnRfbm9kZV9wYXRoIiwgImltcG9ydF9vYnNpZGlhbiIsICJza2lwcGVkIl0KfQo=
