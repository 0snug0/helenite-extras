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
  default: () => CanvasPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian7 = require("obsidian");
var import_helenite4 = require("helenite");

// src/format.ts
var EMPTY = { rest: {}, nodes: [], edges: [] };
var isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var isNumber = (v) => typeof v === "number" && Number.isFinite(v);
var idOf = (v) => isObject(v) && typeof v.id === "string" && v.id ? v.id : null;
var isCard = (v) => idOf(v) !== null && isObject(v) && typeof v.type === "string" && isNumber(v.x) && isNumber(v.y) && isNumber(v.width) && isNumber(v.height);
var isLine = (v) => idOf(v) !== null && isObject(v) && typeof v.fromNode === "string" && typeof v.toNode === "string";
var cards = (doc) => doc.nodes.filter(isCard);
var lines = (doc) => doc.edges.filter(isLine);
var cardOf = (doc, id) => doc.nodes.find((n) => isCard(n) && n.id === id);
var text = (raw, key) => typeof raw[key] === "string" ? raw[key] : "";
var Unreadable = class extends Error {
};
function parse(source) {
  const body = source.replace(/^\uFEFF/, "");
  if (!body.trim()) return EMPTY;
  let data;
  try {
    data = JSON.parse(body);
  } catch (e) {
    throw new Unreadable(e instanceof Error ? e.message : String(e));
  }
  if (!isObject(data)) throw new Unreadable("It holds no canvas.");
  for (const key of ["nodes", "edges"]) if (data[key] !== void 0 && !Array.isArray(data[key])) throw new Unreadable(`Its \u201C${key}\u201D are not a list.`);
  return { rest: data, nodes: data.nodes ?? [], edges: data.edges ?? [] };
}
function serialize(doc) {
  const out = { ...doc.rest, nodes: doc.nodes, edges: doc.edges };
  const list = (items) => items.length ? `[
${items.map((i) => `		${JSON.stringify(i)}`).join(",\n")}
	]` : "[]";
  const rows = Object.entries(out).map(([key, value]) => `	${JSON.stringify(key)}:${key === "nodes" || key === "edges" ? list(value) : JSON.stringify(value)}`);
  return `{
${rows.join(",\n")}
}`;
}
function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
}
var FENCE = /^\s*(`{3,}|~{3,})helenite-app[ \t]*([^\n]*)\n([\s\S]*?)\n?[ \t]*\1[ \t]*\s*$/;
function appIn(source) {
  const m = FENCE.exec(source);
  if (!m) return null;
  return [...m[2].split(/\s+/), ...m[3].trim().split(/\s+/).slice(0, 1)].find((w) => /^[a-z][a-z0-9-]{1,40}$/.test(w)) ?? null;
}
var appBlock = (id) => `\`\`\`helenite-app
${id}
\`\`\``;
function drawable(source) {
  const m = FENCE.exec(source);
  if (!m || !m[2].trim()) return source;
  const words = m[2].trim().split(/\s+/).map((w) => w.replace("=", ": "));
  return `${m[1]}helenite-app
${[...words, m[3]].filter(Boolean).join("\n")}
${m[1]}`;
}
var TASK = /^(\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[)(.)(\]\s)/;
function setTask(source, n, done) {
  const rows = source.split("\n");
  let at = 0;
  let fence = "";
  let i = 0;
  if (rows[0]?.trim() === "---") {
    const end = rows.findIndex((r, k) => k > 0 && r.trim() === "---");
    if (end > 0) i = end + 1;
  }
  for (; i < rows.length; i++) {
    const mark = /^\s*(?:>\s*)*(`{3,}|~{3,})/.exec(rows[i])?.[1] ?? "";
    if (fence) {
      if (mark.startsWith(fence)) fence = "";
      continue;
    }
    if (mark) {
      fence = mark;
      continue;
    }
    if (!TASK.test(rows[i]) || at++ !== n) continue;
    rows[i] = rows[i].replace(TASK, `$1${done ? "x" : " "}$3`);
    return rows.join("\n");
  }
  return null;
}

// src/geometry.ts
var MIN_ZOOM = 0.08;
var MAX_ZOOM = 4;
var FIT_MAX = 1;
var MARGIN = 28;
var LEAST = { width: 80, height: 60 };
var SIDES = ["top", "right", "bottom", "left"];
var overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
var contains = (a, b) => b.x >= a.x && b.y >= a.y && b.x + b.width <= a.x + a.width && b.y + b.height <= a.y + a.height;
var grown = (r, by) => ({ x: r.x - by, y: r.y - by, width: r.width + 2 * by, height: r.height + 2 * by });
function bounds(rects) {
  if (!rects.length) return null;
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  return { x, y, width: Math.max(...rects.map((r) => r.x + r.width)) - x, height: Math.max(...rects.map((r) => r.y + r.height)) - y };
}
var toCanvas = (c, p) => ({ x: (p.x - c.x) / c.zoom, y: (p.y - c.y) / c.zoom });
var seen = (c, size) => ({ ...toCanvas(c, { x: 0, y: 0 }), width: size.width / c.zoom, height: size.height / c.zoom });
function zoomAt(c, at, by) {
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, c.zoom * by));
  const k = zoom / c.zoom;
  return { x: at.x - (at.x - c.x) * k, y: at.y - (at.y - c.y) * k, zoom };
}
function fit(rects, size, top = 0) {
  const all = bounds(rects);
  if (!all || !size.width || !size.height) return { x: size.width / 2, y: size.height / 2, zoom: 1 };
  const room = (px, units) => Math.max(1, px - 2 * MARGIN) / Math.max(1, units);
  const zoom = Math.max(MIN_ZOOM, Math.min(FIT_MAX, room(size.width, all.width), room(size.height - top, all.height)));
  return { x: size.width / 2 - (all.x + all.width / 2) * zoom, y: top + (size.height - top) / 2 - (all.y + all.height / 2) * zoom, zoom };
}
function sidePoint(r, side) {
  if (side === "top") return { x: r.x + r.width / 2, y: r.y };
  if (side === "bottom") return { x: r.x + r.width / 2, y: r.y + r.height };
  if (side === "left") return { x: r.x, y: r.y + r.height / 2 };
  return { x: r.x + r.width, y: r.y + r.height / 2 };
}
function nearestSide(r, p) {
  const far = (s) => {
    const q = sidePoint(r, s);
    return Math.hypot(q.x - p.x, q.y - p.y);
  };
  return SIDES.reduce((best, s) => far(s) < far(best) ? s : best);
}
var OUT = { top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
function curve(from, fromSide, to, toSide) {
  const pull = Math.max(30, Math.min(160, Math.hypot(to.x - from.x, to.y - from.y) / 2));
  const out = (p, s) => ({ x: p.x + OUT[s].x * pull, y: p.y + OUT[s].y * pull });
  return { from, a: out(from, fromSide), b: out(to, toSide), to };
}
var pathOf = (c) => `M${c.from.x} ${c.from.y}C${c.a.x} ${c.a.y} ${c.b.x} ${c.b.y} ${c.to.x} ${c.to.y}`;
var middle = (c) => ({ x: (c.from.x + 3 * c.a.x + 3 * c.b.x + c.to.x) / 8, y: (c.from.y + 3 * c.a.y + 3 * c.b.y + c.to.y) / 8 });
function arrow(at, side, size = 9) {
  const o = OUT[side];
  const back = { x: at.x + o.x * size, y: at.y + o.y * size };
  const w = size * 0.55;
  return `M${at.x} ${at.y}L${back.x + o.y * w} ${back.y + o.x * w}L${back.x - o.y * w} ${back.y - o.x * w}Z`;
}
function resize(r, edges, dx, dy, least = LEAST) {
  let { x, y, width, height } = r;
  if (edges.includes("e")) width = Math.max(least.width, r.width + dx);
  if (edges.includes("s")) height = Math.max(least.height, r.height + dy);
  if (edges.includes("w")) {
    width = Math.max(least.width, r.width - dx);
    x = r.x + r.width - width;
  }
  if (edges.includes("n")) {
    height = Math.max(least.height, r.height - dy);
    y = r.y + r.height - height;
  }
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}
function freePlace(at, size, taken) {
  const x = Math.round(at.x - size.width / 2);
  const y = Math.round(at.y - size.height / 2);
  const step = 40;
  for (let ring = 0; ring < 40; ring++) {
    const spots = ring === 0 ? [[0, 0]] : [[ring, 0], [0, ring], [-ring, 0], [0, -ring], [ring, ring], [-ring, ring], [ring, -ring], [-ring, -ring]];
    for (const [i, j] of spots) {
      const spot = { x: x + i * step, y: y + j * step };
      if (!taken.some((r) => overlaps(grown({ ...spot, ...size }, step / 2), r))) return spot;
    }
  }
  return { x, y };
}

// src/edit.ts
function patchCard(doc, id, fields) {
  return { ...doc, nodes: doc.nodes.map((n) => idOf(n) === id ? patched(n, fields) : n) };
}
function patched(raw, fields) {
  const out = { ...raw, ...fields };
  for (const [k, v] of Object.entries(fields)) if (v === void 0) delete out[k];
  return out;
}
function addCard(doc, card) {
  const id = newId();
  const { x, y, width, height, type, ...rest } = card;
  return { doc: { ...doc, nodes: [...doc.nodes, { id, type, ...rest, x, y, width, height }] }, id };
}
function addLine(doc, from, to) {
  const same2 = lines(doc).find((l) => l.fromNode === from.id && l.toNode === to.id && l.fromSide === from.side && l.toSide === to.side);
  if (same2) return { doc, id: same2.id };
  const line = { id: newId(), fromNode: from.id, fromSide: from.side, toNode: to.id, toSide: to.side };
  return { doc: { ...doc, edges: [...doc.edges, line] }, id: line.id };
}
function remove(doc, id) {
  return {
    ...doc,
    nodes: doc.nodes.filter((n) => idOf(n) !== id),
    edges: doc.edges.filter((e) => idOf(e) !== id && !(isLine(e) && (e.fromNode === id || e.toNode === id)))
  };
}
function movesWith(doc, id) {
  const card = cardOf(doc, id);
  if (!card || card.type !== "group") return [id];
  return [id, ...cards(doc).filter((c) => c.id !== id && contains(card, c)).map((c) => c.id)];
}
function moveTo(doc, places) {
  return { ...doc, nodes: doc.nodes.map((n) => {
    const p = places.get(idOf(n) ?? "");
    return p ? { ...n, ...p } : n;
  }) };
}
function renameFile(doc, from, to) {
  let changed = false;
  const follow = (path) => path === from ? to : path.startsWith(`${from}/`) ? to + path.slice(from.length) : path;
  const nodes = doc.nodes.map((n) => {
    if (!idOf(n)) return n;
    const raw = n;
    const key = raw.type === "file" ? "file" : raw.type === "group" ? "background" : "";
    const was = key && text(raw, key);
    if (!was || follow(was) === was) return n;
    changed = true;
    return { ...raw, [key]: follow(was) };
  });
  return changed ? { ...doc, nodes } : doc;
}

// src/view.ts
var import_fs = require("fs");
var import_obsidian6 = require("obsidian");
var import_helenite3 = require("helenite");

// src/adding.ts
var import_obsidian2 = require("obsidian");

// src/kinds.ts
var IMAGES = ["png", "jpg", "jpeg", "gif", "svg", "webp", "avif", "bmp"];
var VIDEOS = ["mp4", "webm", "mov", "mkv", "ogv"];
var SOUNDS = ["mp3", "wav", "m4a", "ogg", "flac", "3gp", "opus"];
var extensionOf = (path) => /\.([^./]+)$/.exec(path)?.[1]?.toLowerCase() ?? "";
function showsOf(card) {
  if (card.type === "text") return appIn(text(card, "text")) ? "app" : "text";
  if (card.type === "link") return "link";
  if (card.type !== "file") return "unknown";
  const ext = extensionOf(text(card, "file"));
  if (ext === "md") return "note";
  if (IMAGES.includes(ext)) return "image";
  if (VIDEOS.includes(ext)) return "video";
  return SOUNDS.includes(ext) ? "audio" : "file";
}
var ICONS = {
  text: "type",
  app: "layout-grid",
  note: "file-text",
  image: "image",
  video: "film",
  audio: "music",
  file: "file",
  link: "globe",
  unknown: "square-dashed"
};
function nameOf(card, appName2) {
  const shows = showsOf(card);
  if (shows === "app") return appName2(appIn(text(card, "text")));
  if (shows === "text") return "Text";
  if (shows === "link") return text(card, "url").replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") || "Web page";
  if (shows === "unknown") return card.type;
  const file = text(card, "file").split("/").pop() ?? "";
  const part = text(card, "subpath").replace(/^#\^?/, "").split("#").filter(Boolean).join(" \u203A ");
  const name = shows === "note" ? file.replace(/\.md$/i, "") : file;
  return part ? `${name} \u203A ${part}` : name;
}
var contentKey = (card) => JSON.stringify(["type", "text", "file", "subpath", "url"].map((k) => card[k]));
var PRESET = { "1": "red", "2": "orange", "3": "yellow", "4": "green", "5": "cyan", "6": "purple" };
function colourOf(raw) {
  const c = text(raw, "color");
  if (PRESET[c]) return `var(--color-${PRESET[c]})`;
  return /^#[0-9a-f]{3,8}$/i.test(c) ? c : "";
}

// src/pickers.ts
var import_obsidian = require("obsidian");

// src/apps.ts
var api = () => window.helenite?.apps;
var apps = () => [...api()?.list() ?? []].sort((a, b) => a.name.localeCompare(b.name));
var appName = (id) => api()?.list().find((a) => a.id === id)?.name ?? id;
var openApp = async (id) => await api()?.open(id, { newTab: true }) ?? false;
var onAppsChange = (cb) => api()?.onChange(cb) ?? (() => {
});

// src/pickers.ts
var Pick = class extends import_obsidian.FuzzySuggestModal {
  constructor(app, items, label, done, placeholder, empty) {
    super(app);
    this.items = items;
    this.label = label;
    this.done = done;
    this.setPlaceholder(placeholder);
    this.emptyStateText = empty;
  }
  items;
  label;
  done;
  getItems() {
    return this.items;
  }
  getItemText(item) {
    return this.label(item);
  }
  onChooseItem(item) {
    this.done(item);
  }
};
var latest = (files) => files.sort((a, b) => b.stat.mtime - a.stat.mtime);
function pickNote(app, done) {
  new Pick(app, latest(app.vault.getMarkdownFiles()), (f) => f.path.replace(/\.md$/, ""), done, "Which note?", "No note has that name.").open();
}
function pickPicture(app, done) {
  const pictures = app.vault.getFiles().filter((f) => IMAGES.includes(f.extension.toLowerCase()));
  new Pick(app, latest(pictures), (f) => f.path, done, "Which picture?", "This project has no picture with that name.").open();
}
function pickApp(app, done) {
  new Pick(app, apps(), (a) => a.name, (a) => done(a.id), "Which app?", "This project has no app with that name.").open();
}
async function pictureSize(app, file) {
  const img = new Image();
  img.src = app.vault.getResourcePath(file);
  await img.decode().catch(() => {
  });
  const [w, h] = [img.naturalWidth || 4, img.naturalHeight || 3];
  const k = Math.min(360 / w, 480 / h);
  return { width: Math.max(80, Math.round(w * k)), height: Math.max(60, Math.round(h * k)) };
}

// src/adding.ts
var SIZES = { text: { width: 260, height: 140 }, note: { width: 340, height: 300 }, app: { width: 400, height: 340 } };
function addItems(to, at) {
  return [
    { title: "Text", icon: "type", onClick: () => to.write(to.put({ type: "text", text: "" }, SIZES.text, at)) },
    { title: "Note", icon: "file-text", onClick: () => pickNote(to.app, (f) => void addFile(to, f, at)) },
    { title: "App", icon: "layout-grid", onClick: () => pickApp(to.app, (id) => void to.put({ type: "text", text: appBlock(id) }, SIZES.app, at)) },
    { title: "Picture", icon: "image", onClick: () => pickPicture(to.app, (f) => void addFile(to, f, at)) }
  ];
}
async function addFile(to, file, at) {
  const size = IMAGES.includes(file.extension.toLowerCase()) ? await pictureSize(to.app, file) : SIZES.note;
  to.put({ type: "file", file: file.path }, size, at);
}
function filesIn(app, data, canvasPath) {
  const path = data?.getData("application/x-helenite-path") ?? "";
  const links = [...(data?.getData("text/plain") ?? "").matchAll(/^!?\[\[([^\]|]+)(?:\|[^\]]*)?\]\]$/gm)].map((m) => m[1]);
  const found = path ? [app.vault.getAbstractFileByPath(path)] : links.map((l) => app.metadataCache.getFirstLinkpathDest(l.split("#")[0], canvasPath));
  return found.filter((f) => f instanceof import_obsidian2.TFile && f.path !== canvasPath);
}

// src/editor.ts
var import_helenite = require("helenite");
function openEditor(face, id, before, on) {
  const box = import_helenite.ui.textInput(face, { multiline: true, value: before, label: "Text of the card", placeholder: "Write in markdown", onInput: on.type });
  box.addClass("hcanvas-editor");
  face.addClass("is-editing");
  let open = true;
  const close = () => {
    if (!open) return;
    open = false;
    face.removeClass("is-editing");
    box.remove();
    on.done();
  };
  box.addEventListener("blur", close);
  box.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key !== "Escape" && !(e.key === "Enter" && (e.metaKey || e.ctrlKey))) return;
    e.preventDefault();
    close();
  });
  box.focus({ preventScroll: true });
  box.setSelectionRange(before.length, before.length);
  return {
    id,
    before,
    setText(value) {
      const at = box.selectionStart;
      box.value = value;
      box.setSelectionRange(Math.min(at, value.length), Math.min(at, value.length));
    },
    close
  };
}

// src/gestures.ts
var import_obsidian5 = require("obsidian");

// src/surface.ts
var import_obsidian4 = require("obsidian");

// src/body.ts
var import_obsidian3 = require("obsidian");
var import_helenite2 = require("helenite");
var Body = class extends import_obsidian3.Component {
  constructor(host, el, card) {
    super();
    this.host = host;
    this.el = el;
    this.card = card;
  }
  host;
  el;
  card;
  inner = null;
  turn = 0;
  onload() {
    const { vault, metadataCache } = this.host.app;
    if (this.card.type === "file") {
      const path = text(this.card, "file");
      const mine = (f) => void (f.path === path && this.draw());
      this.registerEvent(vault.on("create", mine));
      this.registerEvent(vault.on("delete", mine));
      if (showsOf(this.card) === "note") this.registerEvent(metadataCache.on("changed", mine));
      else this.registerEvent(vault.on("modify", mine));
    }
    void this.draw();
  }
  onunload() {
    this.turn++;
    this.inner = null;
    this.el.replaceChildren();
  }
  async draw() {
    const turn = ++this.turn;
    const to = document.createElement("div");
    to.className = "hcanvas-content";
    const inner = new import_obsidian3.Component();
    const scroll = this.el.scrollTop;
    const old = this.inner;
    this.inner = this.addChild(inner);
    this.el.append(to);
    try {
      await this.fill(to, inner);
    } catch (e) {
      console.error("Canvas:", e);
      to.replaceChildren();
      import_helenite2.ui.errorState(to, e instanceof Error ? e.message : String(e), void 0, { variant: "inline" });
    }
    if (old) this.removeChild(old);
    if (turn !== this.turn) {
      inner.load();
      inner.unload();
      to.remove();
      return;
    }
    for (const other of Array.from(this.el.children)) if (other !== to) other.remove();
    this.el.scrollTop = scroll;
  }
  async fill(to, inner) {
    const { card, host } = this;
    const shows = showsOf(card);
    if (shows === "text" || shows === "app") {
      const source = text(card, "text");
      if (!source.trim()) return void import_helenite2.ui.statusText(to, "Double-click to write");
      await this.markdown(to, drawable(source), host.path(), inner);
      this.tasks(to, (n, done) => {
        const next = setTask(source, n, done);
        if (next !== null) host.setText(card.id, next);
      });
      return;
    }
    if (shows === "link") {
      const url = text(card, "url");
      if (/^https?:\/\//i.test(url)) to.createEl("a", { cls: "external-link", text: url, href: url, attr: { target: "_blank", rel: "noopener" } });
      else import_helenite2.ui.statusText(to, url || "This card has no address");
      return;
    }
    if (shows === "unknown") return void import_helenite2.ui.statusText(to, `Helenite cannot draw a \u201C${card.type}\u201D card. It is kept in the file.`);
    const path = text(card, "file");
    const file = host.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof import_obsidian3.TFile)) return void import_helenite2.ui.statusText(to, `${path || "The file"} could not be found`);
    if (shows === "note") return this.note(to, file, inner);
    if (shows === "file") {
      import_helenite2.ui.button(to, { text: "Open", icon: "arrow-up-right", onClick: () => host.openCard(card.id) });
      return;
    }
    const src = host.app.vault.getResourcePath(file);
    if (shows === "image") {
      to.addClass("is-picture");
      const img = to.createEl("img", { attr: { src, alt: file.name, draggable: "false" } });
      img.addEventListener("error", () => {
        to.replaceChildren();
        import_helenite2.ui.statusText(to, `${file.name} cannot be shown`);
      });
      return;
    }
    to.addClass("is-picture");
    const media = to.createEl(shows === "video" ? "video" : "audio", { attr: { src, controls: "", preload: "metadata" } });
    inner.register(() => media.pause());
  }
  async note(to, file, inner) {
    const { app } = this.host;
    let source = await app.vault.cachedRead(file);
    const subpath = text(this.card, "subpath");
    if (subpath) {
      const cache = app.metadataCache.getFileCache(file);
      const part = cache && (0, import_obsidian3.resolveSubpath)(cache, subpath);
      if (!part) return void import_helenite2.ui.statusText(to, `${subpath.replace(/^#\^?/, "")} could not be found in ${file.basename}`);
      source = source.slice(part.start.offset, part.end?.offset ?? source.length);
    }
    if (!source.replace(/^---\n[\s\S]*?\n---/, "").trim()) return void import_helenite2.ui.statusText(to, "This note is empty");
    await this.markdown(to, source, file.path, inner);
    this.tasks(to, subpath ? null : (n, done) => void app.vault.process(file, (now) => setTask(now, n, done) ?? now));
  }
  async markdown(to, source, path, inner) {
    const el = to.createDiv({ cls: "markdown-rendered" });
    await import_obsidian3.MarkdownRenderer.render(this.host.app, source, el, path, inner);
  }
  tasks(to, tick) {
    const boxes = Array.from(to.querySelectorAll("input.task-list-item-checkbox")).filter((b) => !b.closest('.internal-embed, [class*="block-language-"]'));
    boxes.forEach((box, n) => {
      if (tick) box.addEventListener("change", () => tick(n, box.checked));
      else box.disabled = true;
    });
  }
};

// src/surface.ts
var HEAD = 26;
var NEAR = 200;
var LINGER = 1500;
var SVG = "http://www.w3.org/2000/svg";
var EDGES = ["n", "e", "s", "w", "ne", "se", "sw", "nw"];
var faceOf = (c) => c.type === "group" ? c : { x: c.x, y: c.y - HEAD, width: c.width, height: c.height + HEAD };
var Surface = class extends import_obsidian4.Component {
  constructor(parent, host) {
    super();
    this.host = host;
    this.el = parent.createDiv({ cls: "hcanvas-surface", attr: { tabindex: "0", role: "group", "aria-label": "Canvas" } });
    this.world = this.el.createDiv({ cls: "hcanvas-world" });
    this.svg = document.createElementNS(SVG, "svg");
    this.svg.classList.add("hcanvas-lines");
    this.pulled = document.createElementNS(SVG, "path");
    this.pulled.classList.add("hcanvas-pulled");
    this.svg.append(this.pulled);
    this.world.append(this.svg);
  }
  host;
  el;
  world;
  svg;
  pulled;
  drawn = /* @__PURE__ */ new Map();
  wires = /* @__PURE__ */ new Map();
  doc = null;
  camera = { x: 0, y: 0, zoom: 1 };
  onunload() {
    for (const d of this.drawn.values()) window.clearTimeout(d.gone);
    this.el.remove();
  }
  size() {
    return { width: this.el.clientWidth, height: this.el.clientHeight };
  }
  bodyOf(id) {
    return this.drawn.get(id)?.body ?? null;
  }
  look(camera) {
    this.camera = camera;
    this.el.style.setProperty("--hcanvas-zoom", String(camera.zoom));
    this.el.style.setProperty("--hcanvas-x", `${camera.x}px`);
    this.el.style.setProperty("--hcanvas-y", `${camera.y}px`);
    this.cull();
  }
  draw(doc, selected) {
    this.doc = doc;
    const all = cards(doc);
    const ids = new Set(all.map((c) => c.id));
    for (const [id, d] of this.drawn) if (!ids.has(id)) this.drop(id, d);
    all.forEach((card, i) => this.drawCard(card, card.type === "group" ? i : all.length + 1 + i, card.id === selected));
    this.svg.style.zIndex = String(all.length);
    this.drawLines(doc, new Map(all.map((c) => [c.id, c])), selected);
    this.cull();
  }
  /** Names again, for an app that was renamed. */
  drawNames() {
    for (const d of this.drawn.values()) this.drawName(d);
  }
  drop(id, d) {
    this.hide(d);
    d.el.remove();
    this.drawn.delete(id);
  }
  drawCard(card, z, selected) {
    let d = this.drawn.get(card.id);
    if (d && d.card.type === "group" !== (card.type === "group")) {
      this.drop(card.id, d);
      d = void 0;
    }
    if (!d) this.drawn.set(card.id, d = this.make(card));
    const f = faceOf(card);
    Object.assign(d.el.style, { left: `${f.x}px`, top: `${f.y}px`, width: `${f.width}px`, height: `${f.height}px`, zIndex: String(z) });
    d.el.toggleClass("is-selected", selected);
    const colour = colourOf(card);
    d.el.toggleClass("is-coloured", !!colour);
    d.el.style.setProperty("--hcanvas-colour", colour || null);
    const changed = d.card !== card;
    const key = contentKey(card);
    d.card = card;
    if (changed || !d.name.textContent) this.drawName(d);
    if (key !== d.key) {
      d.key = key;
      if (d.shown) this.show(d);
    }
  }
  make(card) {
    const group = card.type === "group";
    const el = this.world.createDiv({ cls: group ? "hcanvas-group" : "hcanvas-card", attr: { "data-card": card.id } });
    const face = group ? el : el.createDiv({ cls: "hcanvas-face" });
    const head = face.createDiv({ cls: "hcanvas-head", attr: { "data-grip": "move" } });
    const icon = head.createSpan({ cls: "hcanvas-icon" });
    const name = head.createSpan({ cls: "hcanvas-name" });
    const body = face.createDiv({ cls: "hcanvas-body" });
    for (const e of EDGES) el.createDiv({ cls: `hcanvas-edge is-${e}`, attr: { "data-grip": e } });
    for (const s of SIDES) el.createDiv({ cls: `hcanvas-dot is-${s}`, attr: { "data-grip": "line", "data-side": s } });
    return { el, head, icon, name, body, card, key: contentKey(card), shown: null, gone: 0 };
  }
  drawName(d) {
    if (d.card.type === "group") {
      const label = text(d.card, "label") || "Group";
      d.name.setText(label);
      (0, import_obsidian4.setTooltip)(d.head, label);
      const picture = this.host.app.vault.getAbstractFileByPath(text(d.card, "background"));
      const url = picture && "extension" in picture ? this.host.app.vault.getResourcePath(picture) : "";
      d.body.style.backgroundImage = url ? `url("${url.replace(/["\\\n]/g, encodeURIComponent)}")` : "";
      d.body.dataset.fit = text(d.card, "backgroundStyle") || "cover";
      return;
    }
    const shows = showsOf(d.card);
    const name = nameOf(d.card, (id) => this.host.appName(id));
    d.el.toggleClass("is-app", shows === "app");
    d.el.dataset.shows = shows;
    (0, import_obsidian4.setIcon)(d.icon, ICONS[shows]);
    d.name.setText(name);
    (0, import_obsidian4.setTooltip)(d.head, name);
  }
  show(d) {
    if (d.shown) this.removeChild(d.shown);
    d.shown = this.addChild(new Body(this.host, d.body, d.card));
  }
  hide(d) {
    window.clearTimeout(d.gone);
    d.gone = 0;
    if (d.shown) this.removeChild(d.shown);
    d.shown = null;
  }
  /** Draws the inside of the cards in sight, and stops the ones that have been out of it for a while. */
  cull() {
    const size = this.size();
    if (!size.width || !size.height) return;
    const view = grown(seen(this.camera, size), NEAR / this.camera.zoom);
    for (const d of this.drawn.values()) {
      if (d.card.type === "group") continue;
      if (this.host.isHeld(d.card.id) || overlaps(view, faceOf(d.card))) {
        window.clearTimeout(d.gone);
        d.gone = 0;
        if (!d.shown) this.show(d);
      } else if (d.shown && !d.gone) {
        d.gone = window.setTimeout(() => this.hide(d), LINGER);
      }
    }
  }
  // Lines
  drawLines(doc, at, selected) {
    const left = new Set(this.wires.keys());
    for (const line of lines(doc)) {
      const [from, to] = [at.get(line.fromNode), at.get(line.toNode)];
      if (!from || !to) continue;
      left.delete(line.id);
      let w = this.wires.get(line.id);
      if (!w) this.wires.set(line.id, w = this.makeLine(line));
      const { c, start, end } = shapeOf(line, faceOf(from), faceOf(to));
      const d = pathOf(c);
      w.path.setAttribute("d", d);
      w.hit.setAttribute("d", d);
      w.heads.setAttribute("d", [line.fromEnd === "arrow" ? arrow(c.from, start) : "", line.toEnd === "none" ? "" : arrow(c.to, end)].join(""));
      w.g.classList.toggle("is-selected", line.id === selected);
      const colour = colourOf(line);
      w.g.style.setProperty("--hcanvas-colour", colour || null);
      w.g.classList.toggle("is-coloured", !!colour);
      this.drawLabel(w, line, c, at.size);
    }
    for (const id of left) {
      this.wires.get(id).g.remove();
      this.wires.get(id).label?.remove();
      this.wires.delete(id);
    }
  }
  makeLine(line) {
    const g = document.createElementNS(SVG, "g");
    g.classList.add("hcanvas-line");
    const make = (cls) => {
      const p = document.createElementNS(SVG, "path");
      p.classList.add(cls);
      g.append(p);
      return p;
    };
    const w = { g, hit: make("hcanvas-hit"), path: make("hcanvas-path"), heads: make("hcanvas-arrow"), label: null };
    w.hit.dataset.line = line.id;
    this.svg.append(g);
    return w;
  }
  drawLabel(w, line, c, z) {
    const label = text(line, "label");
    if (!label) {
      w.label?.remove();
      w.label = null;
      return;
    }
    w.label ??= this.world.createDiv({ cls: "hcanvas-label", attr: { "data-line": line.id } });
    if (w.label.textContent !== label) w.label.setText(label);
    const m = middle(c);
    Object.assign(w.label.style, { left: `${m.x}px`, top: `${m.y}px`, zIndex: String(z) });
  }
  /** The line being pulled out of a card, to the pointer or to the side it would end at. */
  pull(from, to, target) {
    const card = from && this.drawn.get(from.id)?.card;
    this.pulled.setAttribute("d", "");
    for (const [id, d] of this.drawn) d.el.toggleClass("is-target", target?.id === id);
    if (!from || !card || !to) return;
    const start = sidePoint(faceOf(card), from.side);
    const over = target && this.drawn.get(target.id)?.card;
    const end = over ? sidePoint(faceOf(over), target.side) : to;
    const side = over ? target.side : nearestSide({ ...end, width: 0, height: 0 }, start);
    this.pulled.setAttribute("d", pathOf(over ? curve(start, from.side, end, side) : { from: start, a: start, b: end, to: end }));
  }
  /** The topmost card at a point of the canvas; a group only when nothing lies on it there. */
  cardAt(p, not) {
    const hit = cards(this.doc ?? { rest: {}, nodes: [], edges: [] }).filter((c) => c.id !== not && overlaps(faceOf(c), { ...p, width: 0.01, height: 0.01 }));
    return hit.filter((c) => c.type !== "group").pop() ?? hit.pop() ?? null;
  }
};
var isSide = (v) => SIDES.includes(v);
function shapeOf(line, from, to) {
  const centre = (r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
  const start = isSide(line.fromSide) ? line.fromSide : nearestSide(from, centre(to));
  const end = isSide(line.toSide) ? line.toSide : nearestSide(to, centre(from));
  return { c: curve(sidePoint(from, start), start, sidePoint(to, end), end), start, end };
}

// src/gestures.ts
var TRAVEL = 3;
var GESTURE = 180;
var Gestures = class extends import_obsidian5.Component {
  constructor(surface, to) {
    super();
    this.surface = surface;
    this.to = to;
  }
  surface;
  to;
  press = null;
  wheelEnd = 0;
  wheeling = null;
  onload() {
    const el = this.surface.el;
    this.registerDomEvent(el, "pointerdown", (e) => this.down(e));
    this.registerDomEvent(el, "pointermove", (e) => this.press?.move(e));
    this.registerDomEvent(el, "pointerup", () => this.finish(false));
    this.registerDomEvent(el, "pointercancel", () => this.finish(true));
    this.registerDomEvent(el, "dblclick", (e) => this.twice(e));
    this.registerDomEvent(el, "contextmenu", (e) => this.menu(e));
    this.registerDomEvent(el, "wheel", (e) => this.wheel(e), { passive: false });
    const doc = el.ownerDocument;
    this.registerDomEvent(doc, "dragstart", () => this.through("is-dropping", true), true);
    this.registerDomEvent(doc, "dragend", () => this.through("is-dropping", false), true);
    this.registerDomEvent(doc, "drop", () => this.through("is-dropping", false), true);
    this.registerDomEvent(el, "dragover", (e) => {
      if (!this.to.canEdit() || e.target.closest("textarea")) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = e.dataTransfer.effectAllowed === "move" ? "move" : "copy";
    });
    this.registerDomEvent(el, "drop", (e) => {
      if (!this.to.canEdit() || e.target.closest("textarea")) return;
      e.preventDefault();
      this.to.dropFiles(e, this.to.point(e));
    });
  }
  onunload() {
    this.finish(true);
    window.clearTimeout(this.wheelEnd);
  }
  /** Ends a drag and puts everything back. Whether there was one. */
  cancel() {
    const was = !!this.press;
    this.finish(true);
    return was;
  }
  /** While something moves, the frames of apps let the pointer through, or a drag over one would lose it. */
  through(cls, on) {
    this.surface.el.toggleClass(cls, on);
  }
  finish(cancelled) {
    const press = this.press;
    if (!press) return;
    this.press = null;
    this.through("is-busy", false);
    press.end(cancelled);
  }
  down(e) {
    if (this.press || e.button !== 0 && e.button !== 1) return;
    const at = e.target;
    const cardEl = at.closest("[data-card]");
    const id = cardEl?.dataset.card ?? null;
    const grip = at.closest("[data-grip]");
    const line = at.closest("[data-line]")?.dataset.line;
    if (e.button === 0) {
      this.to.select(id ?? line ?? null);
      if (at.closest(".hcanvas-body") && !cardEl?.hasClass("hcanvas-group")) return;
      if (line) return;
    }
    if (e.button === 1 || !id || !grip) this.press = this.panning(e);
    else if (!this.to.canEdit()) return;
    else if (grip.dataset.grip === "line") this.press = this.pulling(id, grip.dataset.side);
    else this.press = this.moving(e, id, grip.dataset.grip);
    if (!this.press) return;
    e.preventDefault();
    this.surface.el.focus({ preventScroll: true });
    this.surface.el.setPointerCapture(e.pointerId);
    this.through("is-busy", true);
  }
  panning(e) {
    let last = { x: e.clientX, y: e.clientY };
    return {
      move: (m) => {
        this.to.pan(m.clientX - last.x, m.clientY - last.y);
        last = { x: m.clientX, y: m.clientY };
      },
      end: () => {
      }
    };
  }
  /** Moves a card, or a group with what lies in it, or pulls an edge. */
  moving(e, id, grip) {
    const start = this.to.point(e);
    const press = { x: e.clientX, y: e.clientY };
    const edges = grip === "move" ? null : grip;
    let from = null;
    return {
      move: (m) => {
        if (!from) {
          if (Math.hypot(m.clientX - press.x, m.clientY - press.y) < TRAVEL) return;
          from = new Map(this.to.grab(id, edges).map((k) => [k, this.to.rect(k)]));
        }
        const p = this.to.point(m);
        const [dx, dy] = [p.x - start.x, p.y - start.y];
        this.to.move(new Map([...from].map(([k, r]) => [k, edges ? resize(r, edges, dx, dy) : { x: Math.round(r.x + dx), y: Math.round(r.y + dy) }])));
      },
      end: (cancelled) => {
        if (!from) return;
        if (cancelled) this.to.move(new Map([...from].map(([k, r]) => [k, { x: r.x, y: r.y, width: r.width, height: r.height }])));
        this.to.drop(cancelled);
      }
    };
  }
  pulling(id, side) {
    const from = { id, side };
    let target = null;
    return {
      move: (m) => {
        const p = this.to.point(m);
        const card = this.surface.cardAt(p, id);
        target = card ? { id: card.id, side: nearestSide(faceOf(card), p) } : null;
        this.surface.pull(from, p, target);
      },
      end: (cancelled) => {
        this.surface.pull(null);
        if (!cancelled && target) this.to.join(from, target);
      }
    };
  }
  twice(e) {
    const at = e.target;
    const id = at.closest("[data-card]")?.dataset.card;
    if (id && !at.closest("a, button, input, textarea, video, audio, .hcanvas-dot")) this.to.open(id, !!at.closest(".hcanvas-body"));
  }
  menu(e) {
    const at = e.target;
    if (at.closest("textarea, a")) return;
    const id = at.closest("[data-card]")?.dataset.card ?? at.closest("[data-line]")?.dataset.line ?? null;
    this.to.select(id);
    this.to.menu(e, id);
  }
  wheel(e) {
    const pinch = e.ctrlKey || e.metaKey;
    if (!this.wheeling) this.wheeling = !pinch && scrollsInside(e, this.surface.el) ? "card" : "canvas";
    window.clearTimeout(this.wheelEnd);
    this.wheelEnd = window.setTimeout(() => {
      this.wheeling = null;
      this.through("is-wheeling", false);
    }, GESTURE);
    if (this.wheeling === "card" && !pinch) return;
    e.preventDefault();
    this.through("is-wheeling", true);
    const px = e.deltaMode === 1 ? 16 : 1;
    if (pinch) {
      const box = this.surface.el.getBoundingClientRect();
      this.to.zoom({ x: e.clientX - box.left, y: e.clientY - box.top }, Math.exp(-Math.max(-60, Math.min(60, e.deltaY * px)) * 0.01));
    } else if (e.shiftKey && !e.deltaX) this.to.pan(-e.deltaY * px, 0);
    else this.to.pan(-e.deltaX * px, -e.deltaY * px);
  }
};
function scrollsInside(e, end) {
  for (let el = e.target; el && el !== end; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue;
    const style = getComputedStyle(el);
    const down = Math.abs(e.deltaY) >= Math.abs(e.deltaX);
    if (!/(auto|scroll)/.test(down ? style.overflowY : style.overflowX)) continue;
    const [at, room] = down ? [el.scrollTop, el.scrollHeight - el.clientHeight] : [el.scrollLeft, el.scrollWidth - el.clientWidth];
    if (room > 1 && ((down ? e.deltaY : e.deltaX) < 0 ? at > 0 : at < room - 1)) return true;
  }
  return false;
}

// src/merge.ts
var same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
var CONTENT = ["text", "file", "subpath", "url", "label"];
var GAP = 40;
function byId(items) {
  const out = /* @__PURE__ */ new Map();
  for (const i of items) {
    const id = idOf(i);
    if (id !== null && !out.has(id)) out.set(id, i);
  }
  return out;
}
var changedKeys = (from, to) => [.../* @__PURE__ */ new Set([...Object.keys(from), ...Object.keys(to)])].filter((k) => !same(from[k], to[k]));
function mergeItem(base, mine, theirs) {
  const out = { ...theirs };
  for (const k of changedKeys(base, mine)) {
    if (k in mine) out[k] = mine[k];
    else delete out[k];
  }
  return out;
}
function mergeList(base, mine, theirs, held, copy) {
  const [was, now, there] = [byId(base), byId(mine), byId(theirs)];
  const out = [];
  const done = /* @__PURE__ */ new Set();
  for (const item of theirs) {
    const id = idOf(item);
    if (id === null || done.has(id)) {
      out.push(item);
      continue;
    }
    done.add(id);
    const [b, m, t] = [was.get(id), now.get(id), item];
    if (!m) {
      if (!b || CONTENT.some((k) => !same(b[k], t[k]))) out.push(t);
      continue;
    }
    if (!b) {
      out.push(same(m, t) ? t : { ...t, ...m });
      continue;
    }
    if (typeof m.text === "string" && typeof t.text === "string" && m.text !== b.text && t.text !== b.text && m.text !== t.text) copy?.(m, t);
    out.push(same(b, m) ? t : mergeItem(b, m, t));
  }
  for (const [id, m] of now) {
    if (there.has(id)) continue;
    const b = was.get(id);
    if (!b || held.has(id) || CONTENT.some((k) => !same(b[k], m[k]))) out.push(m);
  }
  return out;
}
function merge(base, mine, theirs, o = {}) {
  if (mine === base || same(mine.nodes, base.nodes) && same(mine.edges, base.edges) && same(mine.rest, base.rest)) return { doc: theirs, copies: [] };
  if (same(theirs, base)) return { doc: mine, copies: [] };
  const held = o.held ?? /* @__PURE__ */ new Set();
  const beside = [];
  const nodes = mergeList(base.nodes, mine.nodes, theirs.nodes, held, (m, t) => {
    const at = isCard(m) ? { x: m.x + m.width + GAP, y: m.y } : {};
    beside.push({ ...t, ...at, id: newId() });
  });
  const kept = byId(nodes);
  const [was, now] = [byId(base.nodes), byId(mine.nodes)];
  const gone = (id) => typeof id === "string" && was.has(id) && !now.has(id) && !kept.has(id);
  const edges = mergeList(base.edges, mine.edges, theirs.edges, held).filter((e) => idOf(e) === null || !(gone(e.fromNode) || gone(e.toNode)));
  return { doc: { rest: mergeItem(base.rest, mine.rest, theirs.rest), nodes: [...nodes, ...beside], edges }, copies: beside.map((c) => c.id) };
}

// src/keeper.ts
var Keeper = class _Keeper {
  constructor(source, disk, host) {
    this.disk = disk;
    this.host = host;
    this.source = source;
    this.base = this.doc = parse(source);
  }
  disk;
  host;
  doc;
  /** The canvas as both sides last agreed on it, and the exact text it was read from or written as. */
  base;
  source;
  why = null;
  running = null;
  again = false;
  /** A write of ours is under way: the file on disk may be half of it. */
  writing = false;
  /** Throws `Unreadable` when the file is not a canvas. */
  static open(source, disk, host) {
    return new _Keeper(source, disk, host);
  }
  get broken() {
    return this.why;
  }
  /** Something here is not in the file yet. */
  get dirty() {
    return this.doc !== this.base && this.output() !== this.source;
  }
  /** The file's text: exactly what was read, until something is changed. */
  output() {
    return this.doc === this.base ? this.source : serialize(this.doc);
  }
  /** Takes in what is on disk now, with the changes made here on top. */
  take(source) {
    if (source === this.source) {
      if (this.why !== null) this.setBroken(null);
      return;
    }
    let theirs;
    try {
      theirs = parse(source);
      if (!source.trim() && this.base.nodes.length) throw new Error("The file is empty.");
    } catch (e) {
      this.setBroken(e instanceof Error ? e.message : String(e));
      return;
    }
    const held = this.host.held();
    let base = this.base;
    for (const [id, was] of held) {
      const card = cardOf(base, id);
      if (card && typeof card.text === "string" && text(card, "text") !== was) base = patchCard(base, id, { text: was });
    }
    const { doc, copies } = merge(base, this.doc, theirs, { held: new Set(held.keys()) });
    this.doc = doc;
    this.base = theirs;
    this.source = source;
    this.setBroken(null);
    this.host.onTaken(copies);
  }
  setBroken(why) {
    if (why === this.why) return;
    this.why = why;
    this.host.onBroken(why);
  }
  /** Writes what changed. Calls that come while it runs are one more round after it, so writes never cross. */
  save() {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = (async () => {
      try {
        do {
          this.again = false;
          await this.round();
        } while (this.again);
      } finally {
        this.running = null;
      }
    })();
    return this.running;
  }
  async round() {
    if (!this.dirty) return;
    this.take(await this.disk.read());
    if (this.why !== null || !this.dirty) return;
    const [doc, out] = [this.doc, this.output()];
    this.writing = true;
    try {
      await this.disk.write(out);
    } finally {
      this.writing = false;
    }
    this.base = doc;
    this.source = out;
    this.take(await this.disk.read());
    if (this.dirty) this.again = true;
  }
  /** Saves at once, for a window that is closing: nothing that waits would finish. */
  flush(disk) {
    if (!this.dirty) return;
    const source = disk.read();
    let ours = false;
    if (this.writing) {
      try {
        ours = !source.trim();
        parse(source);
      } catch {
        ours = true;
      }
    }
    if (!ours) this.take(source);
    if (this.why !== null) return;
    disk.write(this.output());
  }
};

// src/view.ts
var VIEW_TYPE_CANVAS = "helenite-canvas";
var BAR = 44;
var PATIENCE = 500;
var CanvasView = class extends import_obsidian6.TextFileView {
  constructor(leaf, cameras) {
    super(leaf);
    this.cameras = cameras;
    this.requestSave = (0, import_obsidian6.debounce)(() => void this.save(), 400, true);
  }
  cameras;
  keeper = null;
  /** The file's text while it is not a canvas that can be read. */
  raw = "";
  surface = null;
  gestures = null;
  emptyEl;
  errorEl;
  view = { x: 0, y: 0, zoom: 1 };
  /** Fitted to the tab, until the user moves: then a resize keeps it fitted. */
  fitted = true;
  selected = null;
  editor = null;
  hand = /* @__PURE__ */ new Map();
  /** The last change here, so Cmd+Z takes back that one and nothing done elsewhere since. */
  last = null;
  waiting = 0;
  getViewType() {
    return VIEW_TYPE_CANVAS;
  }
  getIcon() {
    return "layout-dashboard";
  }
  getDisplayText() {
    return this.file?.basename ?? "Canvas";
  }
  canAcceptExtension(extension) {
    return extension === "canvas";
  }
  /** Two fingers sideways move the canvas; they do not go Back. */
  blocksSwipe() {
    return this.keeper !== null;
  }
  async onOpen() {
    this.build();
    this.register(onAppsChange(() => this.surface?.drawNames()));
    this.registerDomEvent(this.contentEl, "keydown", (e) => this.key(e));
    this.registerDomEvent(window, "focus", () => void this.look());
    this.registerEvent(this.app.workspace.on("quit", () => this.quit()));
    const watch = new ResizeObserver(() => this.resized());
    watch.observe(this.contentEl);
    this.register(() => watch.disconnect());
  }
  build() {
    if (this.surface) return;
    const el = this.contentEl;
    el.addClass("hcanvas");
    this.surface = this.addChild(new Surface(el, this));
    this.gestures = this.addChild(new Gestures(this.surface, this));
    this.emptyEl = el.createDiv({ cls: "hcanvas-empty" });
    import_helenite3.ui.emptyState(this.emptyEl, "Add a card with +, or drop a note here.");
    this.emptyEl.hide();
    this.errorEl = el.createDiv({ cls: "hcanvas-error" });
    this.errorEl.hide();
    const bar = import_helenite3.ui.toolbar(el, { label: "Canvas" });
    bar.addClass("hcanvas-bar");
    import_helenite3.ui.button(bar, { variant: "icon", icon: "scan", label: "Fit to tab", onClick: () => this.fitAll() });
    const add = import_helenite3.ui.button(bar, { variant: "icon", icon: "plus", label: "Add a card", onClick: () => {
      if (!this.canEdit()) return;
      const r = add.el.getBoundingClientRect();
      import_helenite3.ui.menu(addItems(this), { x: r.left, y: r.bottom }, { doc: add.el.ownerDocument });
    } });
    add.el.setAttribute("aria-haspopup", "menu");
  }
  // The file
  getViewData() {
    return this.keeper && this.keeper.broken === null ? this.keeper.output() : this.raw;
  }
  setViewData(data, clear) {
    this.build();
    if (clear) this.clear();
    this.raw = data;
    if (this.keeper) return this.keeper.take(data);
    const file = this.file;
    if (!file) return;
    try {
      this.keeper = Keeper.open(data, {
        read: () => this.app.vault.read(file),
        write: async (out) => {
          const me = this;
          me.saving = true;
          try {
            await this.app.vault.modify(file, out);
            me.lastSavedData = out;
          } finally {
            me.saving = false;
          }
        }
      }, { held: () => this.held(), onTaken: (copies) => this.taken(copies), onBroken: (why) => this.brokenSoon(why) });
    } catch (e) {
      this.showBroken(e instanceof Error ? e.message : String(e));
      return;
    }
    this.showBroken(null);
    const kept = this.cameras.get(file.path);
    this.fitted = !kept;
    if (kept) this.view = kept;
    this.redraw();
    this.resized();
  }
  clear() {
    window.clearTimeout(this.waiting);
    this.gestures?.cancel();
    this.editor?.close();
    this.keeper = null;
    this.selected = null;
    this.last = null;
    this.hand.clear();
    this.surface?.draw({ rest: {}, nodes: [], edges: [] }, null);
  }
  async save() {
    try {
      await this.keeper?.save();
    } catch (e) {
      console.error("Canvas:", e);
      import_helenite3.ui.notice(`${this.file?.name ?? "The canvas"} could not be saved: ${e instanceof Error ? e.message : String(e)}`, { kind: "error", timeoutMs: 0, action: { text: "Try again", onClick: () => void this.save() } });
    }
  }
  quit() {
    const file = this.file;
    const adapter = this.app.vault.adapter;
    if (!file || !adapter.writeSync) return;
    this.editor?.close();
    try {
      this.keeper?.flush({ read: () => (0, import_fs.readFileSync)(adapter.getFullPath(file.path), "utf8"), write: (out) => adapter.writeSync(file.path, out) });
    } catch (e) {
      console.error("Canvas:", e);
    }
  }
  async onUnloadFile(file) {
    this.gestures?.cancel();
    this.editor?.close();
    if (this.app.vault.getAbstractFileByPath(file.path) === file) {
      await super.onUnloadFile(file);
      if (this.keeper?.dirty) await this.rescue(file, this.keeper.output());
    }
    this.clear();
  }
  /** The file cannot be read or written, and the tab goes away: what was changed here gets a file of its own. */
  async rescue(file, out) {
    const folder = file.parent && !file.parent.isRoot() ? `${file.parent.path}/` : "";
    for (let n = 1; ; n++) {
      const path = `${folder}${file.basename} (my changes${n > 1 ? ` ${n}` : ""}).canvas`;
      if (await this.app.vault.adapter.exists(path)) continue;
      await this.app.vault.create(path, out);
      import_helenite3.ui.notice(`${file.name} could not be saved. Your changes are in ${path}.`, { kind: "error", timeoutMs: 0 });
      return;
    }
  }
  async look() {
    const file = this.file;
    if (!file || !this.keeper) return;
    const now = await this.app.vault.read(file).catch(() => null);
    if (now !== null && this.file === file) this.keeper?.take(now);
  }
  held() {
    const out = new Map([...this.hand.keys()].map((id) => [id, text(this.card(id) ?? {}, "text")]));
    if (this.editor) out.set(this.editor.id, this.editor.before);
    return out;
  }
  /** What is on disk is in: draw it, and go on with what the user was doing. */
  taken(copies) {
    const e = this.editor;
    if (e) {
      const card = this.card(e.id);
      if (!card || typeof card.text !== "string") e.close();
      else if (card.text !== this.typed) {
        this.typed = e.before = card.text;
        e.setText(card.text);
      }
    }
    if (this.selected && !this.card(this.selected) && !this.doc().edges.some((l) => l.id === this.selected)) this.selected = null;
    this.redraw();
    if (this.fitted && !e && !this.hand.size) this.fitAll();
    if (this.keeper?.dirty) this.requestSave();
    if (copies.length) import_helenite3.ui.notice("A card you changed was also changed elsewhere. Both texts are kept: the other one is in a card beside yours.", { timeoutMs: 1e4 });
  }
  brokenSoon(why) {
    window.clearTimeout(this.waiting);
    if (why === null) return this.showBroken(null);
    this.waiting = window.setTimeout(() => {
      this.gestures?.cancel();
      this.editor?.close();
      this.showBroken(why);
    }, PATIENCE);
  }
  showBroken(why) {
    this.errorEl.empty();
    this.errorEl.toggle(why !== null);
    this.contentEl.toggleClass("is-broken", why !== null);
    if (why === null) return;
    import_helenite3.ui.errorState(this.errorEl, `This file cannot be read as a canvas, so it is left as it is. ${why}`, () => void this.reread());
    import_helenite3.ui.button(this.errorEl, { text: "Open in default app", icon: "arrow-up-right", onClick: () => this.app.openWithDefaultApp(this.file.path) });
  }
  async reread() {
    if (this.file) this.setViewData(await this.app.vault.read(this.file), false);
  }
  /** A note, a picture or a folder was renamed in Helenite. */
  renamed(from, to) {
    if (!this.keeper) return;
    const doc = renameFile(this.keeper.doc, from, to);
    if (doc === this.keeper.doc) return;
    this.keeper.doc = doc;
    this.redraw();
    void this.save();
  }
  // Drawing
  doc() {
    return this.keeper?.doc ?? { rest: {}, nodes: [], edges: [] };
  }
  card(id) {
    return cardOf(this.doc(), id);
  }
  redraw() {
    this.surface?.draw(this.doc(), this.selected);
    this.emptyEl.toggle(this.keeper !== null && !cards(this.doc()).length);
  }
  setCamera(c) {
    this.view = c;
    this.surface?.look(c);
    if (!this.file) return;
    if (this.fitted) this.cameras.delete(this.file.path);
    else this.cameras.set(this.file.path, c);
  }
  resized() {
    if (!this.surface || !this.keeper) return;
    if (this.fitted) this.fitAll();
    else this.surface.look(this.view);
  }
  fitAll() {
    if (!this.surface) return;
    const size = this.surface.size();
    if (!size.width || !size.height) return;
    this.fitted = true;
    this.setCamera(fit(cards(this.doc()).map(faceOf), size, BAR));
  }
  /** One finished change: drawn, saved, and what Cmd+Z takes back. `before` is this canvas without it. */
  change(doc, before = this.doc()) {
    if (!this.keeper || doc === before) return;
    this.keeper.doc = doc;
    this.last = { from: doc, to: before };
    this.fitted = false;
    this.setCamera(this.view);
    this.redraw();
    this.requestSave();
  }
  undo() {
    if (!this.last || !this.keeper) return;
    const now = this.keeper.doc;
    const { doc } = merge(this.last.from, this.last.to, now);
    this.change(doc, now);
  }
  // What the cards ask for (SurfaceHost)
  path() {
    return this.file?.path ?? "";
  }
  appName(id) {
    return appName(id);
  }
  isHeld(id) {
    return this.hand.has(id) || this.editor?.id === id;
  }
  setText(id, value) {
    this.change(patchCard(this.doc(), id, { text: value }));
  }
  openCard(id) {
    const card = this.card(id);
    if (!card) return;
    const shows = showsOf(card);
    if (card.type === "group") return void this.renameGroup(id);
    if (shows === "text") return this.edit(id);
    if (shows === "app") {
      const app = appIn(text(card, "text"));
      return void openApp(app).then((ok) => ok || import_helenite3.ui.notice(`${appName(app)} could not be opened.`, { kind: "error" }));
    }
    if (shows === "link" && /^https?:\/\//i.test(text(card, "url"))) return void window.open(text(card, "url"), "_blank");
    if (card.type !== "file") return;
    const file = this.app.vault.getAbstractFileByPath(text(card, "file"));
    if (file instanceof import_obsidian6.TFile) void this.app.workspace.openLinkText(file.path + text(card, "subpath"), this.path(), "tab");
    else import_helenite3.ui.notice(`${text(card, "file")} could not be found.`, { kind: "error" });
  }
  // What the pointer does (Target)
  camera() {
    return this.view;
  }
  canEdit() {
    return this.keeper !== null && this.keeper.broken === null;
  }
  rect(id) {
    const c = this.card(id);
    return c ? { x: c.x, y: c.y, width: c.width, height: c.height } : null;
  }
  point(e) {
    const box = this.surface.el.getBoundingClientRect();
    return toCanvas(this.view, { x: e.clientX - box.left, y: e.clientY - box.top });
  }
  pan(dx, dy) {
    this.fitted = false;
    this.setCamera({ ...this.view, x: this.view.x + dx, y: this.view.y + dy });
  }
  zoom(at, by) {
    this.fitted = false;
    this.setCamera(zoomAt(this.view, at, by));
  }
  select(id) {
    if (this.editor && this.editor.id !== id) this.editor.close();
    if (id === this.selected) return;
    this.selected = id;
    this.redraw();
  }
  grab(id, edges) {
    const ids = edges ? [id] : movesWith(this.doc(), id);
    this.hand = new Map(ids.map((k) => [k, this.rect(k)]));
    this.fitted = false;
    return ids;
  }
  move(places) {
    if (!this.keeper) return;
    this.keeper.doc = moveTo(this.keeper.doc, places);
    this.redraw();
  }
  drop(cancelled) {
    const from = this.hand;
    this.hand = /* @__PURE__ */ new Map();
    if (!cancelled) this.change(this.doc(), moveTo(this.doc(), from));
  }
  join(from, to) {
    const { doc, id } = addLine(this.doc(), from, to);
    this.selected = id;
    if (doc === this.doc()) this.redraw();
    else this.change(doc);
  }
  open(id, inside) {
    const card = this.card(id);
    if (card && (!inside || showsOf(card) === "text")) this.openCard(id);
  }
  dropFiles(e, at) {
    const files = filesIn(this.app, e.dataTransfer, this.path());
    if (!files.length) return void import_helenite3.ui.notice("Only a note or another file of this project can be dropped here.");
    void (async () => {
      for (const f of files) await addFile(this, f, at);
    })();
  }
  menu(e, id) {
    e.preventDefault();
    if (!this.canEdit()) return;
    const card = id ? this.card(id) : null;
    const items = [];
    if (!id) items.push(...addItems(this, this.point(e)));
    if (card) {
      const shows = showsOf(card);
      if (card.type === "group") items.push({ title: "Rename", icon: "pencil", onClick: () => void this.renameGroup(card.id) });
      else if (shows === "text") items.push({ title: "Edit", icon: "pencil", onClick: () => this.edit(card.id) });
      else if (shows !== "unknown") items.push({ title: "Open", icon: "arrow-up-right", onClick: () => this.openCard(card.id) });
    }
    if (id) items.push({ title: "Delete", icon: "trash-2", danger: true, onClick: () => this.delete(id) });
    import_helenite3.ui.menu(items, e);
  }
  // Changes
  delete(id) {
    const doc = remove(this.doc(), id);
    this.selected = null;
    this.change(doc);
  }
  typed = "";
  edit(id, isNew = false) {
    const card = this.card(id);
    const face = this.surface?.bodyOf(id)?.parentElement;
    if (!card || !face || !this.canEdit() || this.editor?.id === id) return;
    this.editor?.close();
    this.selected = id;
    this.typed = text(card, "text");
    this.redraw();
    const start = this.typed;
    this.editor = openEditor(face, id, start, {
      type: (value) => {
        if (!this.keeper) return;
        this.typed = value;
        this.keeper.doc = patchCard(this.keeper.doc, id, { text: value });
        this.requestSave();
      },
      done: () => {
        this.editor = null;
        const doc = this.doc();
        if (isNew && this.card(id) && !this.typed.trim()) this.change(remove(doc, id));
        else if (this.card(id) && this.typed !== start) this.change(doc, isNew ? remove(doc, id) : patchCard(doc, id, { text: start }));
        else this.redraw();
        if (this.surface && this.contentEl.contains(document.activeElement) || document.activeElement === document.body) this.surface?.el.focus({ preventScroll: true });
      }
    });
  }
  async renameGroup(id) {
    const label = await import_helenite3.ui.prompt(this.app, { title: "Rename group", action: "Rename", value: text(this.card(id) ?? {}, "label") });
    if (label !== null && this.card(id)) this.change(patchCard(this.doc(), id, { label: label.trim() || void 0 }));
  }
  write(id) {
    this.edit(id, true);
  }
  /** Puts a card at a free place near `at`, or near the middle of what is in sight. */
  put(card, size, at) {
    const tab = this.surface.size();
    const middle2 = at ?? toCanvas(this.view, { x: tab.width / 2, y: tab.height / 2 });
    const taken = cards(this.doc()).filter((c) => c.type !== "group").map(faceOf);
    const { doc, id } = addCard(this.doc(), { ...card, ...freePlace(middle2, size, taken), ...size });
    this.selected = id;
    this.change(doc);
    this.surface.el.focus({ preventScroll: true });
    return id;
  }
  key(e) {
    const at = e.target;
    if (e.defaultPrevented || at !== this.surface?.el) return;
    const id = this.selected;
    const nudge = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
    if (e.key === "Escape") {
      if (!this.gestures?.cancel()) this.select(null);
    } else if (!this.canEdit() || this.hand.size) return;
    else if (e.key.toLowerCase() === "z" && import_obsidian6.Keymap.isModifier(e, "Mod")) this.undo();
    else if (!id || e.metaKey || e.ctrlKey || e.altKey) return;
    else if (e.key === "Delete" || e.key === "Backspace") this.delete(id);
    else if (e.key === "Enter") this.openCard(id);
    else if (nudge && this.card(id)) {
      this.change(moveTo(this.doc(), new Map(movesWith(this.doc(), id).map((k) => {
        const r = this.rect(k);
        return [k, { x: r.x + nudge[0], y: r.y + nudge[1] }];
      }))));
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }
};

// src/main.ts
var CanvasPlugin = class extends import_obsidian7.Plugin {
  /** Where each canvas was left, for as long as Helenite runs. */
  cameras = /* @__PURE__ */ new Map();
  renames = [];
  onload() {
    this.registerView(VIEW_TYPE_CANVAS, (leaf) => new CanvasView(leaf, this.cameras));
    this.registerExtensions(["canvas"], VIEW_TYPE_CANVAS);
    this.addCommand({ id: "new", name: "New canvas", icon: "layout-dashboard", callback: () => void this.create() });
    this.registerEvent(this.app.workspace.on("file-menu", (menu, file) => {
      if (file instanceof import_obsidian7.TFolder) menu.addItem((i) => i.setTitle("New canvas").setIcon("layout-dashboard").onClick(() => void this.create(file)));
    }));
    const follow = (0, import_obsidian7.debounce)(() => void this.follow(), 200, true);
    this.registerEvent(this.app.vault.on("rename", (file, from) => {
      this.renames.push({ from, to: file.path });
      follow();
    }));
  }
  async create(folder = this.app.fileManager.getNewFileParent(this.app.workspace.getActiveFile()?.path ?? "")) {
    const at = folder.isRoot() ? "" : `${folder.path}/`;
    let path = `${at}Untitled.canvas`;
    for (let n = 1; this.app.vault.getAbstractFileByPath(path); n++) path = `${at}Untitled ${n}.canvas`;
    try {
      await this.app.workspace.getLeaf("tab").openFile(await this.app.vault.create(path, "{}"));
    } catch (e) {
      import_helenite4.ui.notice(`The canvas could not be made: ${e instanceof Error ? e.message : String(e)}`, { kind: "error" });
    }
  }
  /** A renamed note or picture keeps its card, on open canvases and closed ones. */
  async follow() {
    const renames = this.renames.splice(0);
    const open = new Map(this.app.workspace.getLeavesOfType(VIEW_TYPE_CANVAS).flatMap((l) => l.view instanceof CanvasView && l.view.file ? [[l.view.file, l.view]] : []));
    for (const view of open.values()) for (const r of renames) view.renamed(r.from, r.to);
    for (const file of this.app.vault.getFiles()) {
      if (file.extension !== "canvas" || open.has(file)) continue;
      await this.app.vault.process(file, (source) => {
        try {
          const doc = parse(source);
          const next = renames.reduce((d, r) => renameFile(d, r.from, r.to), doc);
          return next === doc ? source : serialize(next);
        } catch {
          return source;
        }
      }).catch((e) => console.error("Canvas:", file.path, e));
    }
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2Zvcm1hdC50cyIsICIuLi9zcmMvZ2VvbWV0cnkudHMiLCAiLi4vc3JjL2VkaXQudHMiLCAiLi4vc3JjL3ZpZXcudHMiLCAiLi4vc3JjL2FkZGluZy50cyIsICIuLi9zcmMva2luZHMudHMiLCAiLi4vc3JjL3BpY2tlcnMudHMiLCAiLi4vc3JjL2FwcHMudHMiLCAiLi4vc3JjL2VkaXRvci50cyIsICIuLi9zcmMvZ2VzdHVyZXMudHMiLCAiLi4vc3JjL3N1cmZhY2UudHMiLCAiLi4vc3JjL2JvZHkudHMiLCAiLi4vc3JjL21lcmdlLnRzIiwgIi4uL3NyYy9rZWVwZXIudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIENhbnZhczogYSAuY2FudmFzIGZpbGUgb3BlbnMgYXMgY2FyZHMgc2lkZSBieSBzaWRlLCBqb2luZWQgYnkgbGluZXMuIEEgY2FyZCBjYW4gYmUgYSBydW5uaW5nIGFwcC5cbmltcG9ydCB7IFBsdWdpbiwgVEZpbGUsIFRGb2xkZXIsIGRlYm91bmNlIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyByZW5hbWVGaWxlIH0gZnJvbSAnLi9lZGl0JztcbmltcG9ydCB7IHBhcnNlLCBzZXJpYWxpemUgfSBmcm9tICcuL2Zvcm1hdCc7XG5pbXBvcnQgdHlwZSB7IENhbWVyYSB9IGZyb20gJy4vZ2VvbWV0cnknO1xuaW1wb3J0IHsgQ2FudmFzVmlldywgVklFV19UWVBFX0NBTlZBUyB9IGZyb20gJy4vdmlldyc7XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIENhbnZhc1BsdWdpbiBleHRlbmRzIFBsdWdpbiB7XG4gIC8qKiBXaGVyZSBlYWNoIGNhbnZhcyB3YXMgbGVmdCwgZm9yIGFzIGxvbmcgYXMgSGVsZW5pdGUgcnVucy4gKi9cbiAgcHJpdmF0ZSBjYW1lcmFzID0gbmV3IE1hcDxzdHJpbmcsIENhbWVyYT4oKTtcbiAgcHJpdmF0ZSByZW5hbWVzOiB7IGZyb206IHN0cmluZzsgdG86IHN0cmluZyB9W10gPSBbXTtcblxuICBvbmxvYWQoKTogdm9pZCB7XG4gICAgdGhpcy5yZWdpc3RlclZpZXcoVklFV19UWVBFX0NBTlZBUywgKGxlYWYpID0+IG5ldyBDYW52YXNWaWV3KGxlYWYsIHRoaXMuY2FtZXJhcykpO1xuICAgIHRoaXMucmVnaXN0ZXJFeHRlbnNpb25zKFsnY2FudmFzJ10sIFZJRVdfVFlQRV9DQU5WQVMpO1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7IGlkOiAnbmV3JywgbmFtZTogJ05ldyBjYW52YXMnLCBpY29uOiAnbGF5b3V0LWRhc2hib2FyZCcsIGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMuY3JlYXRlKCkgfSk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLndvcmtzcGFjZS5vbignZmlsZS1tZW51JywgKG1lbnUsIGZpbGUpID0+IHtcbiAgICAgIGlmIChmaWxlIGluc3RhbmNlb2YgVEZvbGRlcikgbWVudS5hZGRJdGVtKChpKSA9PiBpLnNldFRpdGxlKCdOZXcgY2FudmFzJykuc2V0SWNvbignbGF5b3V0LWRhc2hib2FyZCcpLm9uQ2xpY2soKCkgPT4gdm9pZCB0aGlzLmNyZWF0ZShmaWxlKSkpO1xuICAgIH0pKTtcbiAgICBjb25zdCBmb2xsb3cgPSBkZWJvdW5jZSgoKSA9PiB2b2lkIHRoaXMuZm9sbG93KCksIDIwMCwgdHJ1ZSk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLnZhdWx0Lm9uKCdyZW5hbWUnLCAoZmlsZSwgZnJvbSkgPT4ge1xuICAgICAgdGhpcy5yZW5hbWVzLnB1c2goeyBmcm9tLCB0bzogZmlsZS5wYXRoIH0pO1xuICAgICAgZm9sbG93KCk7XG4gICAgfSkpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBjcmVhdGUoZm9sZGVyOiBURm9sZGVyID0gdGhpcy5hcHAuZmlsZU1hbmFnZXIuZ2V0TmV3RmlsZVBhcmVudCh0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0QWN0aXZlRmlsZSgpPy5wYXRoID8/ICcnKSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGF0ID0gZm9sZGVyLmlzUm9vdCgpID8gJycgOiBgJHtmb2xkZXIucGF0aH0vYDtcbiAgICBsZXQgcGF0aCA9IGAke2F0fVVudGl0bGVkLmNhbnZhc2A7XG4gICAgZm9yIChsZXQgbiA9IDE7IHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKTsgbisrKSBwYXRoID0gYCR7YXR9VW50aXRsZWQgJHtufS5jYW52YXNgO1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhZigndGFiJykub3BlbkZpbGUoYXdhaXQgdGhpcy5hcHAudmF1bHQuY3JlYXRlKHBhdGgsICd7fScpKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICB1aS5ub3RpY2UoYFRoZSBjYW52YXMgY291bGQgbm90IGJlIG1hZGU6ICR7ZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpfWAsIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgICB9XG4gIH1cblxuICAvKiogQSByZW5hbWVkIG5vdGUgb3IgcGljdHVyZSBrZWVwcyBpdHMgY2FyZCwgb24gb3BlbiBjYW52YXNlcyBhbmQgY2xvc2VkIG9uZXMuICovXG4gIHByaXZhdGUgYXN5bmMgZm9sbG93KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHJlbmFtZXMgPSB0aGlzLnJlbmFtZXMuc3BsaWNlKDApO1xuICAgIGNvbnN0IG9wZW4gPSBuZXcgTWFwKHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19UWVBFX0NBTlZBUykuZmxhdE1hcCgobCkgPT4gKGwudmlldyBpbnN0YW5jZW9mIENhbnZhc1ZpZXcgJiYgbC52aWV3LmZpbGUgPyBbW2wudmlldy5maWxlLCBsLnZpZXddIGFzIGNvbnN0XSA6IFtdKSkpO1xuICAgIGZvciAoY29uc3QgdmlldyBvZiBvcGVuLnZhbHVlcygpKSBmb3IgKGNvbnN0IHIgb2YgcmVuYW1lcykgdmlldy5yZW5hbWVkKHIuZnJvbSwgci50byk7XG4gICAgZm9yIChjb25zdCBmaWxlIG9mIHRoaXMuYXBwLnZhdWx0LmdldEZpbGVzKCkpIHtcbiAgICAgIGlmIChmaWxlLmV4dGVuc2lvbiAhPT0gJ2NhbnZhcycgfHwgb3Blbi5oYXMoZmlsZSBhcyBURmlsZSkpIGNvbnRpbnVlO1xuICAgICAgYXdhaXQgdGhpcy5hcHAudmF1bHQucHJvY2VzcyhmaWxlLCAoc291cmNlKSA9PiB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgY29uc3QgZG9jID0gcGFyc2Uoc291cmNlKTtcbiAgICAgICAgICBjb25zdCBuZXh0ID0gcmVuYW1lcy5yZWR1Y2UoKGQsIHIpID0+IHJlbmFtZUZpbGUoZCwgci5mcm9tLCByLnRvKSwgZG9jKTtcbiAgICAgICAgICByZXR1cm4gbmV4dCA9PT0gZG9jID8gc291cmNlIDogc2VyaWFsaXplKG5leHQpO1xuICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICByZXR1cm4gc291cmNlOyAvLyBOb3QgYSBjYW52YXMgdGhhdCBjYW4gYmUgcmVhZDogbGVmdCBhbG9uZS5cbiAgICAgICAgfVxuICAgICAgfSkuY2F0Y2goKGU6IHVua25vd24pID0+IGNvbnNvbGUuZXJyb3IoJ0NhbnZhczonLCBmaWxlLnBhdGgsIGUpKTtcbiAgICB9XG4gIH1cbn1cbiIsICIvLyBUaGUgSlNPTiBDYW52YXMgZmlsZSAoanNvbmNhbnZhcy5vcmcpLCByZWFkIGFuZCB3cml0dGVuLiBXaGF0IGlzIG5vdCBrbm93biBoZXJlIGlzIGtlcHQ6IGV2ZXJ5IGNhcmQgYW5kIGxpbmUgc3RheXMgdGhlXG4vLyBvYmplY3QgaXQgd2FzIHJlYWQgYXMsIHNvIGZpZWxkcyBhbmQga2luZHMgb2YgYW5vdGhlciBwcm9ncmFtIGFyZSB3cml0dGVuIGJhY2sgYXMgdGhleSB3ZXJlLlxuXG5leHBvcnQgdHlwZSBTaWRlID0gJ3RvcCcgfCAncmlnaHQnIHwgJ2JvdHRvbScgfCAnbGVmdCc7XG5leHBvcnQgdHlwZSBSYXcgPSBSZWFkb25seTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPj47XG5cbi8qKiBBIGNhcmQgb3IgYSBncm91cC4gT25seSB3aGF0IGEgcmVhZGVyIG5lZWRzIGlzIG5hbWVkOyB0aGUgcmVzdCBpcyBzdGlsbCB0aGVyZS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQ2FyZCBleHRlbmRzIFJhdyB7XG4gIHJlYWRvbmx5IGlkOiBzdHJpbmc7XG4gIHJlYWRvbmx5IHR5cGU6IHN0cmluZztcbiAgcmVhZG9ubHkgeDogbnVtYmVyO1xuICByZWFkb25seSB5OiBudW1iZXI7XG4gIHJlYWRvbmx5IHdpZHRoOiBudW1iZXI7XG4gIHJlYWRvbmx5IGhlaWdodDogbnVtYmVyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIExpbmUgZXh0ZW5kcyBSYXcge1xuICByZWFkb25seSBpZDogc3RyaW5nO1xuICByZWFkb25seSBmcm9tTm9kZTogc3RyaW5nO1xuICByZWFkb25seSB0b05vZGU6IHN0cmluZztcbn1cblxuLyoqIEEgY2FudmFzLiBOZXZlciBjaGFuZ2VkIGluIHBsYWNlOiBhbiBlZGl0IG1ha2VzIGEgbmV3IG9uZSwgd2hpY2ggaXMgd2hhdCBtYWtlcyBtZXJnaW5nIGFuZCB1bmRvIHNpbXBsZS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgRG9jIHtcbiAgLyoqIEV2ZXJ5dGhpbmcgaW4gdGhlIGZpbGUgYmVzaWRlcyBpdHMgY2FyZHMgYW5kIGxpbmVzLCBpbiBpdHMgb3JkZXIgKHdpdGggYG5vZGVzYCBhbmQgYGVkZ2VzYCBtYXJraW5nIHRoZWlyIHBsYWNlcykuICovXG4gIHJlYWRvbmx5IHJlc3Q6IFJhdztcbiAgLyoqIEV2ZXJ5IGVudHJ5IG9mIGBub2Rlc2AsIHRoZSBvbmVzIHRoYXQgY2Fubm90IGJlIGRyYXduIHRvby4gTGF0ZXIgb25lcyBsaWUgb24gdG9wLiAqL1xuICByZWFkb25seSBub2RlczogcmVhZG9ubHkgdW5rbm93bltdO1xuICByZWFkb25seSBlZGdlczogcmVhZG9ubHkgdW5rbm93bltdO1xufVxuXG5leHBvcnQgY29uc3QgRU1QVFk6IERvYyA9IHsgcmVzdDoge30sIG5vZGVzOiBbXSwgZWRnZXM6IFtdIH07XG5cbmNvbnN0IGlzT2JqZWN0ID0gKHY6IHVua25vd24pOiB2IGlzIFJlY29yZDxzdHJpbmcsIHVua25vd24+ID0+IHR5cGVvZiB2ID09PSAnb2JqZWN0JyAmJiB2ICE9PSBudWxsICYmICFBcnJheS5pc0FycmF5KHYpO1xuY29uc3QgaXNOdW1iZXIgPSAodjogdW5rbm93bik6IHYgaXMgbnVtYmVyID0+IHR5cGVvZiB2ID09PSAnbnVtYmVyJyAmJiBOdW1iZXIuaXNGaW5pdGUodik7XG5cbmV4cG9ydCBjb25zdCBpZE9mID0gKHY6IHVua25vd24pOiBzdHJpbmcgfCBudWxsID0+IChpc09iamVjdCh2KSAmJiB0eXBlb2Ygdi5pZCA9PT0gJ3N0cmluZycgJiYgdi5pZCA/IHYuaWQgOiBudWxsKTtcblxuZXhwb3J0IGNvbnN0IGlzQ2FyZCA9ICh2OiB1bmtub3duKTogdiBpcyBDYXJkID0+XG4gIGlkT2YodikgIT09IG51bGwgJiYgaXNPYmplY3QodikgJiYgdHlwZW9mIHYudHlwZSA9PT0gJ3N0cmluZycgJiYgaXNOdW1iZXIodi54KSAmJiBpc051bWJlcih2LnkpICYmIGlzTnVtYmVyKHYud2lkdGgpICYmIGlzTnVtYmVyKHYuaGVpZ2h0KTtcblxuZXhwb3J0IGNvbnN0IGlzTGluZSA9ICh2OiB1bmtub3duKTogdiBpcyBMaW5lID0+IGlkT2YodikgIT09IG51bGwgJiYgaXNPYmplY3QodikgJiYgdHlwZW9mIHYuZnJvbU5vZGUgPT09ICdzdHJpbmcnICYmIHR5cGVvZiB2LnRvTm9kZSA9PT0gJ3N0cmluZyc7XG5cbmV4cG9ydCBjb25zdCBjYXJkcyA9IChkb2M6IERvYyk6IENhcmRbXSA9PiBkb2Mubm9kZXMuZmlsdGVyKGlzQ2FyZCk7XG5leHBvcnQgY29uc3QgbGluZXMgPSAoZG9jOiBEb2MpOiBMaW5lW10gPT4gZG9jLmVkZ2VzLmZpbHRlcihpc0xpbmUpO1xuZXhwb3J0IGNvbnN0IGNhcmRPZiA9IChkb2M6IERvYywgaWQ6IHN0cmluZyk6IENhcmQgfCB1bmRlZmluZWQgPT4gZG9jLm5vZGVzLmZpbmQoKG4pOiBuIGlzIENhcmQgPT4gaXNDYXJkKG4pICYmIG4uaWQgPT09IGlkKTtcblxuZXhwb3J0IGNvbnN0IHRleHQgPSAocmF3OiBSYXcsIGtleTogc3RyaW5nKTogc3RyaW5nID0+ICh0eXBlb2YgcmF3W2tleV0gPT09ICdzdHJpbmcnID8gKHJhd1trZXldIGFzIHN0cmluZykgOiAnJyk7XG5cbi8qKiBXaHkgYSBmaWxlIGNhbm5vdCBiZSByZWFkLCBpbiB3b3JkcyBmb3IgdGhlIHJlYWRlci4gKi9cbmV4cG9ydCBjbGFzcyBVbnJlYWRhYmxlIGV4dGVuZHMgRXJyb3Ige31cblxuLyoqIFJlYWRzIGEgZmlsZS4gQW4gZW1wdHkgb25lIGlzIGFuIGVtcHR5IGNhbnZhczsgYW55dGhpbmcgdGhhdCBpcyBub3QgYSBjYW52YXMgdGhyb3dzLCBzbyBpdCBpcyBuZXZlciB3cml0dGVuIG92ZXIuICovXG5leHBvcnQgZnVuY3Rpb24gcGFyc2Uoc291cmNlOiBzdHJpbmcpOiBEb2Mge1xuICBjb25zdCBib2R5ID0gc291cmNlLnJlcGxhY2UoL15cXHVGRUZGLywgJycpO1xuICBpZiAoIWJvZHkudHJpbSgpKSByZXR1cm4gRU1QVFk7XG4gIGxldCBkYXRhOiB1bmtub3duO1xuICB0cnkge1xuICAgIGRhdGEgPSBKU09OLnBhcnNlKGJvZHkpO1xuICB9IGNhdGNoIChlKSB7XG4gICAgdGhyb3cgbmV3IFVucmVhZGFibGUoZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpKTtcbiAgfVxuICBpZiAoIWlzT2JqZWN0KGRhdGEpKSB0aHJvdyBuZXcgVW5yZWFkYWJsZSgnSXQgaG9sZHMgbm8gY2FudmFzLicpO1xuICBmb3IgKGNvbnN0IGtleSBvZiBbJ25vZGVzJywgJ2VkZ2VzJ10pIGlmIChkYXRhW2tleV0gIT09IHVuZGVmaW5lZCAmJiAhQXJyYXkuaXNBcnJheShkYXRhW2tleV0pKSB0aHJvdyBuZXcgVW5yZWFkYWJsZShgSXRzIFx1MjAxQyR7a2V5fVx1MjAxRCBhcmUgbm90IGEgbGlzdC5gKTtcbiAgcmV0dXJuIHsgcmVzdDogZGF0YSwgbm9kZXM6IChkYXRhLm5vZGVzIGFzIHVua25vd25bXSkgPz8gW10sIGVkZ2VzOiAoZGF0YS5lZGdlcyBhcyB1bmtub3duW10pID8/IFtdIH07XG59XG5cbi8qKiBXcml0ZXMgaXQgYXMgT2JzaWRpYW4gZG9lczogYSBjYXJkIG9yIGxpbmUgdG8gYSByb3csIHNvIGdpdCBzaG93cyB3aGF0IGNoYW5nZWQuICovXG5leHBvcnQgZnVuY3Rpb24gc2VyaWFsaXplKGRvYzogRG9jKTogc3RyaW5nIHtcbiAgY29uc3Qgb3V0OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiA9IHsgLi4uZG9jLnJlc3QsIG5vZGVzOiBkb2Mubm9kZXMsIGVkZ2VzOiBkb2MuZWRnZXMgfTtcbiAgY29uc3QgbGlzdCA9IChpdGVtczogcmVhZG9ubHkgdW5rbm93bltdKTogc3RyaW5nID0+IChpdGVtcy5sZW5ndGggPyBgW1xcbiR7aXRlbXMubWFwKChpKSA9PiBgXFx0XFx0JHtKU09OLnN0cmluZ2lmeShpKX1gKS5qb2luKCcsXFxuJyl9XFxuXFx0XWAgOiAnW10nKTtcbiAgY29uc3Qgcm93cyA9IE9iamVjdC5lbnRyaWVzKG91dCkubWFwKChba2V5LCB2YWx1ZV0pID0+IGBcXHQke0pTT04uc3RyaW5naWZ5KGtleSl9OiR7a2V5ID09PSAnbm9kZXMnIHx8IGtleSA9PT0gJ2VkZ2VzJyA/IGxpc3QodmFsdWUgYXMgdW5rbm93bltdKSA6IEpTT04uc3RyaW5naWZ5KHZhbHVlKX1gKTtcbiAgcmV0dXJuIGB7XFxuJHtyb3dzLmpvaW4oJyxcXG4nKX1cXG59YDtcbn1cblxuLyoqIE9ic2lkaWFuJ3Mgb3duIGtpbmQgb2YgaWQ6IDE2IGhleCBkaWdpdHMuICovXG5leHBvcnQgZnVuY3Rpb24gbmV3SWQoKTogc3RyaW5nIHtcbiAgcmV0dXJuIEFycmF5LmZyb20oY3J5cHRvLmdldFJhbmRvbVZhbHVlcyhuZXcgVWludDhBcnJheSg4KSksIChiKSA9PiBiLnRvU3RyaW5nKDE2KS5wYWRTdGFydCgyLCAnMCcpKS5qb2luKCcnKTtcbn1cblxuY29uc3QgRkVOQ0UgPSAvXlxccyooYHszLH18fnszLH0paGVsZW5pdGUtYXBwWyBcXHRdKihbXlxcbl0qKVxcbihbXFxzXFxTXSo/KVxcbj9bIFxcdF0qXFwxWyBcXHRdKlxccyokLztcblxuLyoqIFRoZSBhcHAgYSB0ZXh0IGNhcmQgc2hvd3MsIHdoZW4gdGhlIGNhcmQgaXMgb25lIGFwcCBibG9jayBhbmQgbm90aGluZyBlbHNlLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGFwcEluKHNvdXJjZTogc3RyaW5nKTogc3RyaW5nIHwgbnVsbCB7XG4gIGNvbnN0IG0gPSBGRU5DRS5leGVjKHNvdXJjZSk7XG4gIGlmICghbSkgcmV0dXJuIG51bGw7XG4gIHJldHVybiBbLi4ubVsyXSEuc3BsaXQoL1xccysvKSwgLi4ubVszXSEudHJpbSgpLnNwbGl0KC9cXHMrLykuc2xpY2UoMCwgMSldLmZpbmQoKHcpID0+IC9eW2Etel1bYS16MC05LV17MSw0MH0kLy50ZXN0KHcpKSA/PyBudWxsO1xufVxuXG4vKiogVGhlIGlkIHN0YW5kcyBpbnNpZGUgdGhlIGJsb2NrOiBvdXRzaWRlIGEgbm90ZSwgdGhlIHdvcmRzIGFmdGVyIHRoZSBmZW5jZSdzIGxhbmd1YWdlIGFyZSBub3QgcGFzc2VkIG9uLiAqL1xuZXhwb3J0IGNvbnN0IGFwcEJsb2NrID0gKGlkOiBzdHJpbmcpOiBzdHJpbmcgPT4gYFxcYFxcYFxcYGhlbGVuaXRlLWFwcFxcbiR7aWR9XFxuXFxgXFxgXFxgYDtcblxuLyoqIEEgYmxvY2sgd2l0aCBpdHMgYXBwIG5hbWVkIG9ubHkgb24gdGhlIGZlbmNlLCBhcyBvbmUgY29waWVkIGZyb20gYSBub3RlIGlzLCB3aXRoIHRoZSBuYW1lIG1vdmVkIGluc2lkZSBmb3IgZHJhd2luZy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkcmF3YWJsZShzb3VyY2U6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IG0gPSBGRU5DRS5leGVjKHNvdXJjZSk7XG4gIGlmICghbSB8fCAhbVsyXSEudHJpbSgpKSByZXR1cm4gc291cmNlO1xuICBjb25zdCB3b3JkcyA9IG1bMl0hLnRyaW0oKS5zcGxpdCgvXFxzKy8pLm1hcCgodykgPT4gdy5yZXBsYWNlKCc9JywgJzogJykpO1xuICByZXR1cm4gYCR7bVsxXX1oZWxlbml0ZS1hcHBcXG4ke1suLi53b3JkcywgbVszXV0uZmlsdGVyKEJvb2xlYW4pLmpvaW4oJ1xcbicpfVxcbiR7bVsxXX1gO1xufVxuXG5jb25zdCBUQVNLID0gL14oXFxzKig/Oj5cXHMqKSooPzpbLSorXXxcXGQrWy4pXSlcXHMrXFxbKSguKShcXF1cXHMpLztcblxuLyoqIFRpY2tzIG9yIGNsZWFycyB0aGUgbnRoIHRhc2sgb2YgYSBtYXJrZG93biB0ZXh0LCBjb3VudGVkIGFzIHRoZXkgYXJlIGRyYXduLiBOdWxsIHdoZW4gdGhlcmUgaXMgbm8gc3VjaCB0YXNrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRhc2soc291cmNlOiBzdHJpbmcsIG46IG51bWJlciwgZG9uZTogYm9vbGVhbik6IHN0cmluZyB8IG51bGwge1xuICBjb25zdCByb3dzID0gc291cmNlLnNwbGl0KCdcXG4nKTtcbiAgbGV0IGF0ID0gMDtcbiAgbGV0IGZlbmNlID0gJyc7XG4gIGxldCBpID0gMDtcbiAgaWYgKHJvd3NbMF0/LnRyaW0oKSA9PT0gJy0tLScpIHtcbiAgICBjb25zdCBlbmQgPSByb3dzLmZpbmRJbmRleCgociwgaykgPT4gayA+IDAgJiYgci50cmltKCkgPT09ICctLS0nKTtcbiAgICBpZiAoZW5kID4gMCkgaSA9IGVuZCArIDE7XG4gIH1cbiAgZm9yICg7IGkgPCByb3dzLmxlbmd0aDsgaSsrKSB7XG4gICAgY29uc3QgbWFyayA9IC9eXFxzKig/Oj5cXHMqKSooYHszLH18fnszLH0pLy5leGVjKHJvd3NbaV0hKT8uWzFdID8/ICcnO1xuICAgIGlmIChmZW5jZSkge1xuICAgICAgaWYgKG1hcmsuc3RhcnRzV2l0aChmZW5jZSkpIGZlbmNlID0gJyc7XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgaWYgKG1hcmspIHtcbiAgICAgIGZlbmNlID0gbWFyaztcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBpZiAoIVRBU0sudGVzdChyb3dzW2ldISkgfHwgYXQrKyAhPT0gbikgY29udGludWU7XG4gICAgcm93c1tpXSA9IHJvd3NbaV0hLnJlcGxhY2UoVEFTSywgYCQxJHtkb25lID8gJ3gnIDogJyAnfSQzYCk7XG4gICAgcmV0dXJuIHJvd3Muam9pbignXFxuJyk7XG4gIH1cbiAgcmV0dXJuIG51bGw7XG59XG4iLCAiLy8gV2hlcmUgdGhpbmdzIGFyZTogcmVjdGFuZ2xlcyBvbiB0aGUgY2FudmFzLCB0aGUgY2FtZXJhIG92ZXIgaXQsIGFuZCB0aGUgc2hhcGUgb2YgYSBsaW5lLiBQbGFpbiBzdW1zLCBubyBwYWdlLlxuaW1wb3J0IHR5cGUgeyBTaWRlIH0gZnJvbSAnLi9mb3JtYXQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFBvaW50IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfVxuZXhwb3J0IGludGVyZmFjZSBTaXplIHsgd2lkdGg6IG51bWJlcjsgaGVpZ2h0OiBudW1iZXIgfVxuZXhwb3J0IGludGVyZmFjZSBSZWN0IGV4dGVuZHMgUG9pbnQsIFNpemUge31cblxuZXhwb3J0IGNvbnN0IE1JTl9aT09NID0gMC4wODtcbmV4cG9ydCBjb25zdCBNQVhfWk9PTSA9IDQ7XG4vKiogRml0dGluZyBvbmUgc21hbGwgY2FyZCBkb2VzIG5vdCBibG93IGl0IHVwLiAqL1xuY29uc3QgRklUX01BWCA9IDE7XG5jb25zdCBNQVJHSU4gPSAyODtcbi8qKiBBIGNhcmQgY2Fubm90IGJlIG1hZGUgc21hbGxlciB0aGFuIGl0cyB0b3AgYW5kIGEgbGluZSBvZiB0ZXh0LiAqL1xuZXhwb3J0IGNvbnN0IExFQVNUOiBTaXplID0geyB3aWR0aDogODAsIGhlaWdodDogNjAgfTtcblxuZXhwb3J0IGNvbnN0IFNJREVTOiByZWFkb25seSBTaWRlW10gPSBbJ3RvcCcsICdyaWdodCcsICdib3R0b20nLCAnbGVmdCddO1xuXG5leHBvcnQgY29uc3Qgb3ZlcmxhcHMgPSAoYTogUmVjdCwgYjogUmVjdCk6IGJvb2xlYW4gPT4gYS54IDwgYi54ICsgYi53aWR0aCAmJiBiLnggPCBhLnggKyBhLndpZHRoICYmIGEueSA8IGIueSArIGIuaGVpZ2h0ICYmIGIueSA8IGEueSArIGEuaGVpZ2h0O1xuZXhwb3J0IGNvbnN0IGNvbnRhaW5zID0gKGE6IFJlY3QsIGI6IFJlY3QpOiBib29sZWFuID0+IGIueCA+PSBhLnggJiYgYi55ID49IGEueSAmJiBiLnggKyBiLndpZHRoIDw9IGEueCArIGEud2lkdGggJiYgYi55ICsgYi5oZWlnaHQgPD0gYS55ICsgYS5oZWlnaHQ7XG5leHBvcnQgY29uc3QgZ3Jvd24gPSAocjogUmVjdCwgYnk6IG51bWJlcik6IFJlY3QgPT4gKHsgeDogci54IC0gYnksIHk6IHIueSAtIGJ5LCB3aWR0aDogci53aWR0aCArIDIgKiBieSwgaGVpZ2h0OiByLmhlaWdodCArIDIgKiBieSB9KTtcblxuZXhwb3J0IGZ1bmN0aW9uIGJvdW5kcyhyZWN0czogcmVhZG9ubHkgUmVjdFtdKTogUmVjdCB8IG51bGwge1xuICBpZiAoIXJlY3RzLmxlbmd0aCkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IHggPSBNYXRoLm1pbiguLi5yZWN0cy5tYXAoKHIpID0+IHIueCkpO1xuICBjb25zdCB5ID0gTWF0aC5taW4oLi4ucmVjdHMubWFwKChyKSA9PiByLnkpKTtcbiAgcmV0dXJuIHsgeCwgeSwgd2lkdGg6IE1hdGgubWF4KC4uLnJlY3RzLm1hcCgocikgPT4gci54ICsgci53aWR0aCkpIC0geCwgaGVpZ2h0OiBNYXRoLm1heCguLi5yZWN0cy5tYXAoKHIpID0+IHIueSArIHIuaGVpZ2h0KSkgLSB5IH07XG59XG5cbi8qKiBQYW4gYW5kIHpvb206IGB4YCBhbmQgYHlgIGFyZSB3aGVyZSB0aGUgY2FudmFzJ3Mgb3duIHplcm8gbGllcyBpbiB0aGUgdGFiLCBpbiBwaXhlbHMuICovXG5leHBvcnQgaW50ZXJmYWNlIENhbWVyYSBleHRlbmRzIFBvaW50IHsgem9vbTogbnVtYmVyIH1cblxuZXhwb3J0IGNvbnN0IHRvQ2FudmFzID0gKGM6IENhbWVyYSwgcDogUG9pbnQpOiBQb2ludCA9PiAoeyB4OiAocC54IC0gYy54KSAvIGMuem9vbSwgeTogKHAueSAtIGMueSkgLyBjLnpvb20gfSk7XG5leHBvcnQgY29uc3Qgc2VlbiA9IChjOiBDYW1lcmEsIHNpemU6IFNpemUpOiBSZWN0ID0+ICh7IC4uLnRvQ2FudmFzKGMsIHsgeDogMCwgeTogMCB9KSwgd2lkdGg6IHNpemUud2lkdGggLyBjLnpvb20sIGhlaWdodDogc2l6ZS5oZWlnaHQgLyBjLnpvb20gfSk7XG5cbmV4cG9ydCBmdW5jdGlvbiB6b29tQXQoYzogQ2FtZXJhLCBhdDogUG9pbnQsIGJ5OiBudW1iZXIpOiBDYW1lcmEge1xuICBjb25zdCB6b29tID0gTWF0aC5tYXgoTUlOX1pPT00sIE1hdGgubWluKE1BWF9aT09NLCBjLnpvb20gKiBieSkpO1xuICBjb25zdCBrID0gem9vbSAvIGMuem9vbTtcbiAgcmV0dXJuIHsgeDogYXQueCAtIChhdC54IC0gYy54KSAqIGssIHk6IGF0LnkgLSAoYXQueSAtIGMueSkgKiBrLCB6b29tIH07XG59XG5cbi8qKiBFdmVyeXRoaW5nIGluIHRoZSB0YWIgYXQgb25jZSwgYmVsb3cgdGhlIGJhciBvZiBgdG9wYCBwaXhlbHMuICovXG5leHBvcnQgZnVuY3Rpb24gZml0KHJlY3RzOiByZWFkb25seSBSZWN0W10sIHNpemU6IFNpemUsIHRvcCA9IDApOiBDYW1lcmEge1xuICBjb25zdCBhbGwgPSBib3VuZHMocmVjdHMpO1xuICBpZiAoIWFsbCB8fCAhc2l6ZS53aWR0aCB8fCAhc2l6ZS5oZWlnaHQpIHJldHVybiB7IHg6IHNpemUud2lkdGggLyAyLCB5OiBzaXplLmhlaWdodCAvIDIsIHpvb206IDEgfTtcbiAgY29uc3Qgcm9vbSA9IChweDogbnVtYmVyLCB1bml0czogbnVtYmVyKTogbnVtYmVyID0+IE1hdGgubWF4KDEsIHB4IC0gMiAqIE1BUkdJTikgLyBNYXRoLm1heCgxLCB1bml0cyk7XG4gIGNvbnN0IHpvb20gPSBNYXRoLm1heChNSU5fWk9PTSwgTWF0aC5taW4oRklUX01BWCwgcm9vbShzaXplLndpZHRoLCBhbGwud2lkdGgpLCByb29tKHNpemUuaGVpZ2h0IC0gdG9wLCBhbGwuaGVpZ2h0KSkpO1xuICByZXR1cm4geyB4OiBzaXplLndpZHRoIC8gMiAtIChhbGwueCArIGFsbC53aWR0aCAvIDIpICogem9vbSwgeTogdG9wICsgKHNpemUuaGVpZ2h0IC0gdG9wKSAvIDIgLSAoYWxsLnkgKyBhbGwuaGVpZ2h0IC8gMikgKiB6b29tLCB6b29tIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBzaWRlUG9pbnQocjogUmVjdCwgc2lkZTogU2lkZSk6IFBvaW50IHtcbiAgaWYgKHNpZGUgPT09ICd0b3AnKSByZXR1cm4geyB4OiByLnggKyByLndpZHRoIC8gMiwgeTogci55IH07XG4gIGlmIChzaWRlID09PSAnYm90dG9tJykgcmV0dXJuIHsgeDogci54ICsgci53aWR0aCAvIDIsIHk6IHIueSArIHIuaGVpZ2h0IH07XG4gIGlmIChzaWRlID09PSAnbGVmdCcpIHJldHVybiB7IHg6IHIueCwgeTogci55ICsgci5oZWlnaHQgLyAyIH07XG4gIHJldHVybiB7IHg6IHIueCArIHIud2lkdGgsIHk6IHIueSArIHIuaGVpZ2h0IC8gMiB9O1xufVxuXG4vKiogVGhlIHNpZGUgb2YgYSBjYXJkIG5lYXJlc3QgYSBwb2ludC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBuZWFyZXN0U2lkZShyOiBSZWN0LCBwOiBQb2ludCk6IFNpZGUge1xuICBjb25zdCBmYXIgPSAoczogU2lkZSk6IG51bWJlciA9PiB7IGNvbnN0IHEgPSBzaWRlUG9pbnQociwgcyk7IHJldHVybiBNYXRoLmh5cG90KHEueCAtIHAueCwgcS55IC0gcC55KTsgfTtcbiAgcmV0dXJuIFNJREVTLnJlZHVjZSgoYmVzdCwgcykgPT4gKGZhcihzKSA8IGZhcihiZXN0KSA/IHMgOiBiZXN0KSk7XG59XG5cbmNvbnN0IE9VVDogUmVjb3JkPFNpZGUsIFBvaW50PiA9IHsgdG9wOiB7IHg6IDAsIHk6IC0xIH0sIGJvdHRvbTogeyB4OiAwLCB5OiAxIH0sIGxlZnQ6IHsgeDogLTEsIHk6IDAgfSwgcmlnaHQ6IHsgeDogMSwgeTogMCB9IH07XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ3VydmUgeyBmcm9tOiBQb2ludDsgYTogUG9pbnQ7IGI6IFBvaW50OyB0bzogUG9pbnQgfVxuXG4vKiogQSBsaW5lIGxlYXZlcyBhbmQgYXJyaXZlcyBzdHJhaWdodCBvdXQgb2YgdGhlIHNpZGUsIGFuZCBiZW5kcyBpbiBiZXR3ZWVuLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGN1cnZlKGZyb206IFBvaW50LCBmcm9tU2lkZTogU2lkZSwgdG86IFBvaW50LCB0b1NpZGU6IFNpZGUpOiBDdXJ2ZSB7XG4gIGNvbnN0IHB1bGwgPSBNYXRoLm1heCgzMCwgTWF0aC5taW4oMTYwLCBNYXRoLmh5cG90KHRvLnggLSBmcm9tLngsIHRvLnkgLSBmcm9tLnkpIC8gMikpO1xuICBjb25zdCBvdXQgPSAocDogUG9pbnQsIHM6IFNpZGUpOiBQb2ludCA9PiAoeyB4OiBwLnggKyBPVVRbc10ueCAqIHB1bGwsIHk6IHAueSArIE9VVFtzXS55ICogcHVsbCB9KTtcbiAgcmV0dXJuIHsgZnJvbSwgYTogb3V0KGZyb20sIGZyb21TaWRlKSwgYjogb3V0KHRvLCB0b1NpZGUpLCB0byB9O1xufVxuXG5leHBvcnQgY29uc3QgcGF0aE9mID0gKGM6IEN1cnZlKTogc3RyaW5nID0+IGBNJHtjLmZyb20ueH0gJHtjLmZyb20ueX1DJHtjLmEueH0gJHtjLmEueX0gJHtjLmIueH0gJHtjLmIueX0gJHtjLnRvLnh9ICR7Yy50by55fWA7XG5leHBvcnQgY29uc3QgbWlkZGxlID0gKGM6IEN1cnZlKTogUG9pbnQgPT4gKHsgeDogKGMuZnJvbS54ICsgMyAqIGMuYS54ICsgMyAqIGMuYi54ICsgYy50by54KSAvIDgsIHk6IChjLmZyb20ueSArIDMgKiBjLmEueSArIDMgKiBjLmIueSArIGMudG8ueSkgLyA4IH0pO1xuXG4vKiogVGhlIGhlYWQgb2YgYW4gYXJyb3cgdGhhdCBwb2ludHMgaW50byBhIHNpZGUuICovXG5leHBvcnQgZnVuY3Rpb24gYXJyb3coYXQ6IFBvaW50LCBzaWRlOiBTaWRlLCBzaXplID0gOSk6IHN0cmluZyB7XG4gIGNvbnN0IG8gPSBPVVRbc2lkZV07XG4gIGNvbnN0IGJhY2sgPSB7IHg6IGF0LnggKyBvLnggKiBzaXplLCB5OiBhdC55ICsgby55ICogc2l6ZSB9O1xuICBjb25zdCB3ID0gc2l6ZSAqIDAuNTU7XG4gIHJldHVybiBgTSR7YXQueH0gJHthdC55fUwke2JhY2sueCArIG8ueSAqIHd9ICR7YmFjay55ICsgby54ICogd31MJHtiYWNrLnggLSBvLnkgKiB3fSAke2JhY2sueSAtIG8ueCAqIHd9WmA7XG59XG5cbi8qKiBXaGljaCBlZGdlcyBhIHJlc2l6ZSBwdWxsczogYW55IG9mIGBuYCwgYGVgLCBgc2AsIGB3YCwgc3VjaCBhcyBgc2VgLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlc2l6ZShyOiBSZWN0LCBlZGdlczogc3RyaW5nLCBkeDogbnVtYmVyLCBkeTogbnVtYmVyLCBsZWFzdDogU2l6ZSA9IExFQVNUKTogUmVjdCB7XG4gIGxldCB7IHgsIHksIHdpZHRoLCBoZWlnaHQgfSA9IHI7XG4gIGlmIChlZGdlcy5pbmNsdWRlcygnZScpKSB3aWR0aCA9IE1hdGgubWF4KGxlYXN0LndpZHRoLCByLndpZHRoICsgZHgpO1xuICBpZiAoZWRnZXMuaW5jbHVkZXMoJ3MnKSkgaGVpZ2h0ID0gTWF0aC5tYXgobGVhc3QuaGVpZ2h0LCByLmhlaWdodCArIGR5KTtcbiAgaWYgKGVkZ2VzLmluY2x1ZGVzKCd3JykpIHsgd2lkdGggPSBNYXRoLm1heChsZWFzdC53aWR0aCwgci53aWR0aCAtIGR4KTsgeCA9IHIueCArIHIud2lkdGggLSB3aWR0aDsgfVxuICBpZiAoZWRnZXMuaW5jbHVkZXMoJ24nKSkgeyBoZWlnaHQgPSBNYXRoLm1heChsZWFzdC5oZWlnaHQsIHIuaGVpZ2h0IC0gZHkpOyB5ID0gci55ICsgci5oZWlnaHQgLSBoZWlnaHQ7IH1cbiAgcmV0dXJuIHsgeDogTWF0aC5yb3VuZCh4KSwgeTogTWF0aC5yb3VuZCh5KSwgd2lkdGg6IE1hdGgucm91bmQod2lkdGgpLCBoZWlnaHQ6IE1hdGgucm91bmQoaGVpZ2h0KSB9O1xufVxuXG4vKiogQSBmcmVlIHBsYWNlIGZvciBhIG5ldyBjYXJkOiBhcm91bmQgYGF0YCwgbW92ZWQgc3RlcCBieSBzdGVwIHVudGlsIGl0IGNvdmVycyBubyBvdGhlci4gKi9cbmV4cG9ydCBmdW5jdGlvbiBmcmVlUGxhY2UoYXQ6IFBvaW50LCBzaXplOiBTaXplLCB0YWtlbjogcmVhZG9ubHkgUmVjdFtdKTogUG9pbnQge1xuICBjb25zdCB4ID0gTWF0aC5yb3VuZChhdC54IC0gc2l6ZS53aWR0aCAvIDIpO1xuICBjb25zdCB5ID0gTWF0aC5yb3VuZChhdC55IC0gc2l6ZS5oZWlnaHQgLyAyKTtcbiAgY29uc3Qgc3RlcCA9IDQwO1xuICBmb3IgKGxldCByaW5nID0gMDsgcmluZyA8IDQwOyByaW5nKyspIHtcbiAgICBjb25zdCBzcG90cyA9IHJpbmcgPT09IDAgPyBbWzAsIDBdXSA6IFtbcmluZywgMF0sIFswLCByaW5nXSwgWy1yaW5nLCAwXSwgWzAsIC1yaW5nXSwgW3JpbmcsIHJpbmddLCBbLXJpbmcsIHJpbmddLCBbcmluZywgLXJpbmddLCBbLXJpbmcsIC1yaW5nXV07XG4gICAgZm9yIChjb25zdCBbaSwgal0gb2Ygc3BvdHMpIHtcbiAgICAgIGNvbnN0IHNwb3QgPSB7IHg6IHggKyBpISAqIHN0ZXAsIHk6IHkgKyBqISAqIHN0ZXAgfTtcbiAgICAgIGlmICghdGFrZW4uc29tZSgocikgPT4gb3ZlcmxhcHMoZ3Jvd24oeyAuLi5zcG90LCAuLi5zaXplIH0sIHN0ZXAgLyAyKSwgcikpKSByZXR1cm4gc3BvdDtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIHsgeCwgeSB9O1xufVxuIiwgIi8vIENoYW5nZXMgdG8gYSBjYW52YXMuIEVhY2ggdGFrZXMgb25lIGFuZCBnaXZlcyBhIG5ldyBvbmUgYmFjazsgdGhlIGNhcmRzIGl0IGxlYXZlcyBhbG9uZSBzdGF5IHRoZSBzYW1lIG9iamVjdHMuXG5pbXBvcnQgeyBjYXJkT2YsIGNhcmRzLCBpZE9mLCBpc0xpbmUsIGxpbmVzLCBuZXdJZCwgdGV4dCwgdHlwZSBDYXJkLCB0eXBlIERvYywgdHlwZSBMaW5lLCB0eXBlIFJhdywgdHlwZSBTaWRlIH0gZnJvbSAnLi9mb3JtYXQnO1xuaW1wb3J0IHsgY29udGFpbnMsIHR5cGUgUmVjdCB9IGZyb20gJy4vZ2VvbWV0cnknO1xuXG4vKiogU2V0cyBmaWVsZHMgb2Ygb25lIGNhcmQuIGB1bmRlZmluZWRgIHRha2VzIGEgZmllbGQgYXdheS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXRjaENhcmQoZG9jOiBEb2MsIGlkOiBzdHJpbmcsIGZpZWxkczogUmVjb3JkPHN0cmluZywgdW5rbm93bj4pOiBEb2Mge1xuICByZXR1cm4geyAuLi5kb2MsIG5vZGVzOiBkb2Mubm9kZXMubWFwKChuKSA9PiAoaWRPZihuKSA9PT0gaWQgPyBwYXRjaGVkKG4gYXMgUmF3LCBmaWVsZHMpIDogbikpIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwYXRjaExpbmUoZG9jOiBEb2MsIGlkOiBzdHJpbmcsIGZpZWxkczogUmVjb3JkPHN0cmluZywgdW5rbm93bj4pOiBEb2Mge1xuICByZXR1cm4geyAuLi5kb2MsIGVkZ2VzOiBkb2MuZWRnZXMubWFwKChlKSA9PiAoaWRPZihlKSA9PT0gaWQgPyBwYXRjaGVkKGUgYXMgUmF3LCBmaWVsZHMpIDogZSkpIH07XG59XG5cbmZ1bmN0aW9uIHBhdGNoZWQocmF3OiBSYXcsIGZpZWxkczogUmVjb3JkPHN0cmluZywgdW5rbm93bj4pOiBSYXcge1xuICBjb25zdCBvdXQ6IFJlY29yZDxzdHJpbmcsIHVua25vd24+ID0geyAuLi5yYXcsIC4uLmZpZWxkcyB9O1xuICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhmaWVsZHMpKSBpZiAodiA9PT0gdW5kZWZpbmVkKSBkZWxldGUgb3V0W2tdO1xuICByZXR1cm4gb3V0O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gYWRkQ2FyZChkb2M6IERvYywgY2FyZDogT21pdDxDYXJkLCAnaWQnPiAmIFJlY29yZDxzdHJpbmcsIHVua25vd24+KTogeyBkb2M6IERvYzsgaWQ6IHN0cmluZyB9IHtcbiAgY29uc3QgaWQgPSBuZXdJZCgpO1xuICBjb25zdCB7IHgsIHksIHdpZHRoLCBoZWlnaHQsIHR5cGUsIC4uLnJlc3QgfSA9IGNhcmQgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj47XG4gIHJldHVybiB7IGRvYzogeyAuLi5kb2MsIG5vZGVzOiBbLi4uZG9jLm5vZGVzLCB7IGlkLCB0eXBlLCAuLi5yZXN0LCB4LCB5LCB3aWR0aCwgaGVpZ2h0IH1dIH0sIGlkIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBhZGRMaW5lKGRvYzogRG9jLCBmcm9tOiB7IGlkOiBzdHJpbmc7IHNpZGU6IFNpZGUgfSwgdG86IHsgaWQ6IHN0cmluZzsgc2lkZTogU2lkZSB9KTogeyBkb2M6IERvYzsgaWQ6IHN0cmluZyB9IHtcbiAgY29uc3Qgc2FtZSA9IGxpbmVzKGRvYykuZmluZCgobCkgPT4gbC5mcm9tTm9kZSA9PT0gZnJvbS5pZCAmJiBsLnRvTm9kZSA9PT0gdG8uaWQgJiYgbC5mcm9tU2lkZSA9PT0gZnJvbS5zaWRlICYmIGwudG9TaWRlID09PSB0by5zaWRlKTtcbiAgaWYgKHNhbWUpIHJldHVybiB7IGRvYywgaWQ6IHNhbWUuaWQgfTtcbiAgY29uc3QgbGluZTogTGluZSA9IHsgaWQ6IG5ld0lkKCksIGZyb21Ob2RlOiBmcm9tLmlkLCBmcm9tU2lkZTogZnJvbS5zaWRlLCB0b05vZGU6IHRvLmlkLCB0b1NpZGU6IHRvLnNpZGUgfTtcbiAgcmV0dXJuIHsgZG9jOiB7IC4uLmRvYywgZWRnZXM6IFsuLi5kb2MuZWRnZXMsIGxpbmVdIH0sIGlkOiBsaW5lLmlkIH07XG59XG5cbi8qKiBUYWtlcyBhIGNhcmQgb3IgYSBsaW5lIGF3YXksIGFuZCB3aXRoIGEgY2FyZCB0aGUgbGluZXMgdGhhdCBlbmQgYXQgaXQuICovXG5leHBvcnQgZnVuY3Rpb24gcmVtb3ZlKGRvYzogRG9jLCBpZDogc3RyaW5nKTogRG9jIHtcbiAgcmV0dXJuIHtcbiAgICAuLi5kb2MsXG4gICAgbm9kZXM6IGRvYy5ub2Rlcy5maWx0ZXIoKG4pID0+IGlkT2YobikgIT09IGlkKSxcbiAgICBlZGdlczogZG9jLmVkZ2VzLmZpbHRlcigoZSkgPT4gaWRPZihlKSAhPT0gaWQgJiYgIShpc0xpbmUoZSkgJiYgKGUuZnJvbU5vZGUgPT09IGlkIHx8IGUudG9Ob2RlID09PSBpZCkpKSxcbiAgfTtcbn1cblxuLyoqIFdoYXQgbW92ZXMgd2l0aCBhIGNhcmQ6IGl0c2VsZiwgYW5kIGZvciBhIGdyb3VwIGV2ZXJ5dGhpbmcgdGhhdCBsaWVzIHdob2xseSBpbnNpZGUgaXQuICovXG5leHBvcnQgZnVuY3Rpb24gbW92ZXNXaXRoKGRvYzogRG9jLCBpZDogc3RyaW5nKTogc3RyaW5nW10ge1xuICBjb25zdCBjYXJkID0gY2FyZE9mKGRvYywgaWQpO1xuICBpZiAoIWNhcmQgfHwgY2FyZC50eXBlICE9PSAnZ3JvdXAnKSByZXR1cm4gW2lkXTtcbiAgcmV0dXJuIFtpZCwgLi4uY2FyZHMoZG9jKS5maWx0ZXIoKGMpID0+IGMuaWQgIT09IGlkICYmIGNvbnRhaW5zKGNhcmQsIGMpKS5tYXAoKGMpID0+IGMuaWQpXTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG1vdmVUbyhkb2M6IERvYywgcGxhY2VzOiBSZWFkb25seU1hcDxzdHJpbmcsIFBhcnRpYWw8UmVjdD4+KTogRG9jIHtcbiAgcmV0dXJuIHsgLi4uZG9jLCBub2RlczogZG9jLm5vZGVzLm1hcCgobikgPT4geyBjb25zdCBwID0gcGxhY2VzLmdldChpZE9mKG4pID8/ICcnKTsgcmV0dXJuIHAgPyB7IC4uLihuIGFzIFJhdyksIC4uLnAgfSA6IG47IH0pIH07XG59XG5cbi8qKiBGb2xsb3dzIGEgcmVuYW1lZCBvciBtb3ZlZCBmaWxlIG9yIGZvbGRlci4gVGhlIHNhbWUgY2FudmFzIGJhY2sgd2hlbiBubyBjYXJkIHNob3dzIGl0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlbmFtZUZpbGUoZG9jOiBEb2MsIGZyb206IHN0cmluZywgdG86IHN0cmluZyk6IERvYyB7XG4gIGxldCBjaGFuZ2VkID0gZmFsc2U7XG4gIGNvbnN0IGZvbGxvdyA9IChwYXRoOiBzdHJpbmcpOiBzdHJpbmcgPT4gKHBhdGggPT09IGZyb20gPyB0byA6IHBhdGguc3RhcnRzV2l0aChgJHtmcm9tfS9gKSA/IHRvICsgcGF0aC5zbGljZShmcm9tLmxlbmd0aCkgOiBwYXRoKTtcbiAgY29uc3Qgbm9kZXMgPSBkb2Mubm9kZXMubWFwKChuKSA9PiB7XG4gICAgaWYgKCFpZE9mKG4pKSByZXR1cm4gbjtcbiAgICBjb25zdCByYXcgPSBuIGFzIFJhdztcbiAgICBjb25zdCBrZXkgPSByYXcudHlwZSA9PT0gJ2ZpbGUnID8gJ2ZpbGUnIDogcmF3LnR5cGUgPT09ICdncm91cCcgPyAnYmFja2dyb3VuZCcgOiAnJztcbiAgICBjb25zdCB3YXMgPSBrZXkgJiYgdGV4dChyYXcsIGtleSk7XG4gICAgaWYgKCF3YXMgfHwgZm9sbG93KHdhcykgPT09IHdhcykgcmV0dXJuIG47XG4gICAgY2hhbmdlZCA9IHRydWU7XG4gICAgcmV0dXJuIHsgLi4ucmF3LCBba2V5XTogZm9sbG93KHdhcykgfTtcbiAgfSk7XG4gIHJldHVybiBjaGFuZ2VkID8geyAuLi5kb2MsIG5vZGVzIH0gOiBkb2M7XG59XG4iLCAiLy8gQSBjYW52YXMncyB0YWIuIFRoZSBmaWxlIGlzIG9uZSBzdGVwIG9mIHRoZSB0YWIncyBCYWNrIGFuZCBGb3J3YXJkLlxuaW1wb3J0IHsgcmVhZEZpbGVTeW5jIH0gZnJvbSAnZnMnO1xuaW1wb3J0IHsgS2V5bWFwLCBURmlsZSwgVGV4dEZpbGVWaWV3LCBkZWJvdW5jZSwgdHlwZSBXb3Jrc3BhY2VMZWFmIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWksIHR5cGUgTWVudUl0ZW1TcGVjIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgYWRkRmlsZSwgYWRkSXRlbXMsIGZpbGVzSW4sIHR5cGUgQWRkaW5nIH0gZnJvbSAnLi9hZGRpbmcnO1xuaW1wb3J0IHsgYXBwTmFtZSwgb25BcHBzQ2hhbmdlLCBvcGVuQXBwIH0gZnJvbSAnLi9hcHBzJztcbmltcG9ydCB7IG9wZW5FZGl0b3IsIHR5cGUgRWRpdG9yIH0gZnJvbSAnLi9lZGl0b3InO1xuaW1wb3J0IHsgYWRkQ2FyZCwgYWRkTGluZSwgbW92ZVRvLCBtb3Zlc1dpdGgsIHBhdGNoQ2FyZCwgcmVtb3ZlLCByZW5hbWVGaWxlIH0gZnJvbSAnLi9lZGl0JztcbmltcG9ydCB7IGFwcEluLCBjYXJkT2YsIGNhcmRzLCB0ZXh0LCB0eXBlIERvYyB9IGZyb20gJy4vZm9ybWF0JztcbmltcG9ydCB7IGZpdCwgZnJlZVBsYWNlLCB0b0NhbnZhcywgem9vbUF0LCB0eXBlIENhbWVyYSwgdHlwZSBQb2ludCwgdHlwZSBSZWN0LCB0eXBlIFNpemUgfSBmcm9tICcuL2dlb21ldHJ5JztcbmltcG9ydCB7IEdlc3R1cmVzLCB0eXBlIFRhcmdldCB9IGZyb20gJy4vZ2VzdHVyZXMnO1xuaW1wb3J0IHsgS2VlcGVyIH0gZnJvbSAnLi9rZWVwZXInO1xuaW1wb3J0IHsgc2hvd3NPZiB9IGZyb20gJy4va2luZHMnO1xuaW1wb3J0IHsgbWVyZ2UgfSBmcm9tICcuL21lcmdlJztcbmltcG9ydCB7IFN1cmZhY2UsIGZhY2VPZiwgdHlwZSBTdXJmYWNlSG9zdCB9IGZyb20gJy4vc3VyZmFjZSc7XG5cbmV4cG9ydCBjb25zdCBWSUVXX1RZUEVfQ0FOVkFTID0gJ2hlbGVuaXRlLWNhbnZhcyc7XG5cbi8qKiBUaGUgYmFyIG9mIGJ1dHRvbnMgb3ZlciB0aGUgY2FudmFzLCB3aGljaCBmaXR0aW5nIGxlYXZlcyBmcmVlLiAqL1xuY29uc3QgQkFSID0gNDQ7XG4vKiogQSBmaWxlIHRoYXQgY2Fubm90IGJlIHJlYWQgbWF5IGJlIGhhbGYgd3JpdHRlbjogaXQgc2F5cyBzbyBvbmx5IHdoZW4gaXQgc3RheXMgdGhhdCB3YXkuICovXG5jb25zdCBQQVRJRU5DRSA9IDUwMDtcblxuZXhwb3J0IGNsYXNzIENhbnZhc1ZpZXcgZXh0ZW5kcyBUZXh0RmlsZVZpZXcgaW1wbGVtZW50cyBUYXJnZXQsIFN1cmZhY2VIb3N0LCBBZGRpbmcge1xuICBwcml2YXRlIGtlZXBlcjogS2VlcGVyIHwgbnVsbCA9IG51bGw7XG4gIC8qKiBUaGUgZmlsZSdzIHRleHQgd2hpbGUgaXQgaXMgbm90IGEgY2FudmFzIHRoYXQgY2FuIGJlIHJlYWQuICovXG4gIHByaXZhdGUgcmF3ID0gJyc7XG4gIHByaXZhdGUgc3VyZmFjZTogU3VyZmFjZSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGdlc3R1cmVzOiBHZXN0dXJlcyB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGVtcHR5RWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlcnJvckVsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgdmlldzogQ2FtZXJhID0geyB4OiAwLCB5OiAwLCB6b29tOiAxIH07XG4gIC8qKiBGaXR0ZWQgdG8gdGhlIHRhYiwgdW50aWwgdGhlIHVzZXIgbW92ZXM6IHRoZW4gYSByZXNpemUga2VlcHMgaXQgZml0dGVkLiAqL1xuICBwcml2YXRlIGZpdHRlZCA9IHRydWU7XG4gIHByaXZhdGUgc2VsZWN0ZWQ6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGVkaXRvcjogRWRpdG9yIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaGFuZCA9IG5ldyBNYXA8c3RyaW5nLCBSZWN0PigpO1xuICAvKiogVGhlIGxhc3QgY2hhbmdlIGhlcmUsIHNvIENtZCtaIHRha2VzIGJhY2sgdGhhdCBvbmUgYW5kIG5vdGhpbmcgZG9uZSBlbHNld2hlcmUgc2luY2UuICovXG4gIHByaXZhdGUgbGFzdDogeyBmcm9tOiBEb2M7IHRvOiBEb2MgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHdhaXRpbmcgPSAwO1xuXG4gIGNvbnN0cnVjdG9yKGxlYWY6IFdvcmtzcGFjZUxlYWYsIHByaXZhdGUgY2FtZXJhczogTWFwPHN0cmluZywgQ2FtZXJhPikge1xuICAgIHN1cGVyKGxlYWYpO1xuICAgIHRoaXMucmVxdWVzdFNhdmUgPSBkZWJvdW5jZSgoKSA9PiB2b2lkIHRoaXMuc2F2ZSgpLCA0MDAsIHRydWUpO1xuICB9XG5cbiAgZ2V0Vmlld1R5cGUoKSB7IHJldHVybiBWSUVXX1RZUEVfQ0FOVkFTOyB9XG4gIGdldEljb24oKSB7IHJldHVybiAnbGF5b3V0LWRhc2hib2FyZCc7IH1cbiAgZ2V0RGlzcGxheVRleHQoKSB7IHJldHVybiB0aGlzLmZpbGU/LmJhc2VuYW1lID8/ICdDYW52YXMnOyB9XG4gIGNhbkFjY2VwdEV4dGVuc2lvbihleHRlbnNpb246IHN0cmluZykgeyByZXR1cm4gZXh0ZW5zaW9uID09PSAnY2FudmFzJzsgfVxuICAvKiogVHdvIGZpbmdlcnMgc2lkZXdheXMgbW92ZSB0aGUgY2FudmFzOyB0aGV5IGRvIG5vdCBnbyBCYWNrLiAqL1xuICBibG9ja3NTd2lwZSgpIHsgcmV0dXJuIHRoaXMua2VlcGVyICE9PSBudWxsOyB9XG5cbiAgYXN5bmMgb25PcGVuKCkge1xuICAgIHRoaXMuYnVpbGQoKTtcbiAgICB0aGlzLnJlZ2lzdGVyKG9uQXBwc0NoYW5nZSgoKSA9PiB0aGlzLnN1cmZhY2U/LmRyYXdOYW1lcygpKSk7XG4gICAgdGhpcy5yZWdpc3RlckRvbUV2ZW50KHRoaXMuY29udGVudEVsLCAna2V5ZG93bicsIChlKSA9PiB0aGlzLmtleShlKSk7XG4gICAgLy8gQSB3cml0ZSB0aGF0IGNhbWUgd2hpbGUgbm9ib2R5IHRvbGQgdXMgaXMgZm91bmQgd2hlbiB0aGUgdGFiIGlzIGxvb2tlZCBhdCBhZ2Fpbi5cbiAgICB0aGlzLnJlZ2lzdGVyRG9tRXZlbnQod2luZG93LCAnZm9jdXMnLCAoKSA9PiB2b2lkIHRoaXMubG9vaygpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAud29ya3NwYWNlLm9uKCdxdWl0JywgKCkgPT4gdGhpcy5xdWl0KCkpKTtcbiAgICBjb25zdCB3YXRjaCA9IG5ldyBSZXNpemVPYnNlcnZlcigoKSA9PiB0aGlzLnJlc2l6ZWQoKSk7XG4gICAgd2F0Y2gub2JzZXJ2ZSh0aGlzLmNvbnRlbnRFbCk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiB3YXRjaC5kaXNjb25uZWN0KCkpO1xuICB9XG5cbiAgcHJpdmF0ZSBidWlsZCgpIHtcbiAgICBpZiAodGhpcy5zdXJmYWNlKSByZXR1cm47XG4gICAgY29uc3QgZWwgPSB0aGlzLmNvbnRlbnRFbDtcbiAgICBlbC5hZGRDbGFzcygnaGNhbnZhcycpO1xuICAgIHRoaXMuc3VyZmFjZSA9IHRoaXMuYWRkQ2hpbGQobmV3IFN1cmZhY2UoZWwsIHRoaXMpKTtcbiAgICB0aGlzLmdlc3R1cmVzID0gdGhpcy5hZGRDaGlsZChuZXcgR2VzdHVyZXModGhpcy5zdXJmYWNlLCB0aGlzKSk7XG4gICAgdGhpcy5lbXB0eUVsID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAnaGNhbnZhcy1lbXB0eScgfSk7XG4gICAgdWkuZW1wdHlTdGF0ZSh0aGlzLmVtcHR5RWwsICdBZGQgYSBjYXJkIHdpdGggKywgb3IgZHJvcCBhIG5vdGUgaGVyZS4nKTtcbiAgICB0aGlzLmVtcHR5RWwuaGlkZSgpO1xuICAgIHRoaXMuZXJyb3JFbCA9IGVsLmNyZWF0ZURpdih7IGNsczogJ2hjYW52YXMtZXJyb3InIH0pO1xuICAgIHRoaXMuZXJyb3JFbC5oaWRlKCk7XG4gICAgY29uc3QgYmFyID0gdWkudG9vbGJhcihlbCwgeyBsYWJlbDogJ0NhbnZhcycgfSk7XG4gICAgYmFyLmFkZENsYXNzKCdoY2FudmFzLWJhcicpO1xuICAgIHVpLmJ1dHRvbihiYXIsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiAnc2NhbicsIGxhYmVsOiAnRml0IHRvIHRhYicsIG9uQ2xpY2s6ICgpID0+IHRoaXMuZml0QWxsKCkgfSk7XG4gICAgY29uc3QgYWRkID0gdWkuYnV0dG9uKGJhciwgeyB2YXJpYW50OiAnaWNvbicsIGljb246ICdwbHVzJywgbGFiZWw6ICdBZGQgYSBjYXJkJywgb25DbGljazogKCkgPT4ge1xuICAgICAgaWYgKCF0aGlzLmNhbkVkaXQoKSkgcmV0dXJuO1xuICAgICAgY29uc3QgciA9IGFkZC5lbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgIHVpLm1lbnUoYWRkSXRlbXModGhpcyksIHsgeDogci5sZWZ0LCB5OiByLmJvdHRvbSB9LCB7IGRvYzogYWRkLmVsLm93bmVyRG9jdW1lbnQgfSk7XG4gICAgfSB9KTtcbiAgICBhZGQuZWwuc2V0QXR0cmlidXRlKCdhcmlhLWhhc3BvcHVwJywgJ21lbnUnKTtcbiAgfVxuXG4gIC8vIFRoZSBmaWxlXG5cbiAgZ2V0Vmlld0RhdGEoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gdGhpcy5rZWVwZXIgJiYgdGhpcy5rZWVwZXIuYnJva2VuID09PSBudWxsID8gdGhpcy5rZWVwZXIub3V0cHV0KCkgOiB0aGlzLnJhdztcbiAgfVxuXG4gIHNldFZpZXdEYXRhKGRhdGE6IHN0cmluZywgY2xlYXI6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLmJ1aWxkKCk7XG4gICAgaWYgKGNsZWFyKSB0aGlzLmNsZWFyKCk7XG4gICAgdGhpcy5yYXcgPSBkYXRhO1xuICAgIGlmICh0aGlzLmtlZXBlcikgcmV0dXJuIHRoaXMua2VlcGVyLnRha2UoZGF0YSk7XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuZmlsZTtcbiAgICBpZiAoIWZpbGUpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgdGhpcy5rZWVwZXIgPSBLZWVwZXIub3BlbihkYXRhLCB7XG4gICAgICAgIHJlYWQ6ICgpID0+IHRoaXMuYXBwLnZhdWx0LnJlYWQoZmlsZSksXG4gICAgICAgIHdyaXRlOiBhc3luYyAob3V0KSA9PiB7XG4gICAgICAgICAgY29uc3QgbWUgPSB0aGlzIGFzIHVua25vd24gYXMgeyBzYXZpbmc6IGJvb2xlYW47IGxhc3RTYXZlZERhdGE6IHN0cmluZyB9O1xuICAgICAgICAgIG1lLnNhdmluZyA9IHRydWU7XG4gICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIGF3YWl0IHRoaXMuYXBwLnZhdWx0Lm1vZGlmeShmaWxlLCBvdXQpO1xuICAgICAgICAgICAgbWUubGFzdFNhdmVkRGF0YSA9IG91dDtcbiAgICAgICAgICB9IGZpbmFsbHkge1xuICAgICAgICAgICAgbWUuc2F2aW5nID0gZmFsc2U7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgfSwgeyBoZWxkOiAoKSA9PiB0aGlzLmhlbGQoKSwgb25UYWtlbjogKGNvcGllcykgPT4gdGhpcy50YWtlbihjb3BpZXMpLCBvbkJyb2tlbjogKHdoeSkgPT4gdGhpcy5icm9rZW5Tb29uKHdoeSkgfSk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgdGhpcy5zaG93QnJva2VuKGUgaW5zdGFuY2VvZiBFcnJvciA/IGUubWVzc2FnZSA6IFN0cmluZyhlKSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuc2hvd0Jyb2tlbihudWxsKTtcbiAgICBjb25zdCBrZXB0ID0gdGhpcy5jYW1lcmFzLmdldChmaWxlLnBhdGgpO1xuICAgIHRoaXMuZml0dGVkID0gIWtlcHQ7XG4gICAgaWYgKGtlcHQpIHRoaXMudmlldyA9IGtlcHQ7XG4gICAgdGhpcy5yZWRyYXcoKTtcbiAgICB0aGlzLnJlc2l6ZWQoKTtcbiAgfVxuXG4gIGNsZWFyKCk6IHZvaWQge1xuICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy53YWl0aW5nKTtcbiAgICB0aGlzLmdlc3R1cmVzPy5jYW5jZWwoKTtcbiAgICB0aGlzLmVkaXRvcj8uY2xvc2UoKTtcbiAgICB0aGlzLmtlZXBlciA9IG51bGw7XG4gICAgdGhpcy5zZWxlY3RlZCA9IG51bGw7XG4gICAgdGhpcy5sYXN0ID0gbnVsbDtcbiAgICB0aGlzLmhhbmQuY2xlYXIoKTtcbiAgICB0aGlzLnN1cmZhY2U/LmRyYXcoeyByZXN0OiB7fSwgbm9kZXM6IFtdLCBlZGdlczogW10gfSwgbnVsbCk7XG4gIH1cblxuICBhc3luYyBzYXZlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCB0aGlzLmtlZXBlcj8uc2F2ZSgpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ0NhbnZhczonLCBlKTtcbiAgICAgIHVpLm5vdGljZShgJHt0aGlzLmZpbGU/Lm5hbWUgPz8gJ1RoZSBjYW52YXMnfSBjb3VsZCBub3QgYmUgc2F2ZWQ6ICR7ZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpfWAsIHsga2luZDogJ2Vycm9yJywgdGltZW91dE1zOiAwLCBhY3Rpb246IHsgdGV4dDogJ1RyeSBhZ2FpbicsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdGhpcy5zYXZlKCkgfSB9KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHF1aXQoKSB7XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuZmlsZTtcbiAgICBjb25zdCBhZGFwdGVyID0gdGhpcy5hcHAudmF1bHQuYWRhcHRlciBhcyB1bmtub3duIGFzIHsgZ2V0RnVsbFBhdGgocDogc3RyaW5nKTogc3RyaW5nOyB3cml0ZVN5bmM/KHA6IHN0cmluZywgZGF0YTogc3RyaW5nKTogdm9pZCB9O1xuICAgIGlmICghZmlsZSB8fCAhYWRhcHRlci53cml0ZVN5bmMpIHJldHVybjtcbiAgICB0aGlzLmVkaXRvcj8uY2xvc2UoKTtcbiAgICB0cnkge1xuICAgICAgdGhpcy5rZWVwZXI/LmZsdXNoKHsgcmVhZDogKCkgPT4gcmVhZEZpbGVTeW5jKGFkYXB0ZXIuZ2V0RnVsbFBhdGgoZmlsZS5wYXRoKSwgJ3V0ZjgnKSwgd3JpdGU6IChvdXQpID0+IGFkYXB0ZXIud3JpdGVTeW5jIShmaWxlLnBhdGgsIG91dCkgfSk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgY29uc29sZS5lcnJvcignQ2FudmFzOicsIGUpO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIG9uVW5sb2FkRmlsZShmaWxlOiBURmlsZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuZ2VzdHVyZXM/LmNhbmNlbCgpO1xuICAgIHRoaXMuZWRpdG9yPy5jbG9zZSgpO1xuICAgIGlmICh0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgoZmlsZS5wYXRoKSA9PT0gZmlsZSkge1xuICAgICAgYXdhaXQgc3VwZXIub25VbmxvYWRGaWxlKGZpbGUpO1xuICAgICAgaWYgKHRoaXMua2VlcGVyPy5kaXJ0eSkgYXdhaXQgdGhpcy5yZXNjdWUoZmlsZSwgdGhpcy5rZWVwZXIub3V0cHV0KCkpO1xuICAgIH1cbiAgICB0aGlzLmNsZWFyKCk7XG4gIH1cblxuICAvKiogVGhlIGZpbGUgY2Fubm90IGJlIHJlYWQgb3Igd3JpdHRlbiwgYW5kIHRoZSB0YWIgZ29lcyBhd2F5OiB3aGF0IHdhcyBjaGFuZ2VkIGhlcmUgZ2V0cyBhIGZpbGUgb2YgaXRzIG93bi4gKi9cbiAgcHJpdmF0ZSBhc3luYyByZXNjdWUoZmlsZTogVEZpbGUsIG91dDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZm9sZGVyID0gZmlsZS5wYXJlbnQgJiYgIWZpbGUucGFyZW50LmlzUm9vdCgpID8gYCR7ZmlsZS5wYXJlbnQucGF0aH0vYCA6ICcnO1xuICAgIGZvciAobGV0IG4gPSAxOyA7IG4rKykge1xuICAgICAgY29uc3QgcGF0aCA9IGAke2ZvbGRlcn0ke2ZpbGUuYmFzZW5hbWV9IChteSBjaGFuZ2VzJHtuID4gMSA/IGAgJHtufWAgOiAnJ30pLmNhbnZhc2A7XG4gICAgICBpZiAoYXdhaXQgdGhpcy5hcHAudmF1bHQuYWRhcHRlci5leGlzdHMocGF0aCkpIGNvbnRpbnVlO1xuICAgICAgYXdhaXQgdGhpcy5hcHAudmF1bHQuY3JlYXRlKHBhdGgsIG91dCk7XG4gICAgICB1aS5ub3RpY2UoYCR7ZmlsZS5uYW1lfSBjb3VsZCBub3QgYmUgc2F2ZWQuIFlvdXIgY2hhbmdlcyBhcmUgaW4gJHtwYXRofS5gLCB7IGtpbmQ6ICdlcnJvcicsIHRpbWVvdXRNczogMCB9KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGxvb2soKSB7XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuZmlsZTtcbiAgICBpZiAoIWZpbGUgfHwgIXRoaXMua2VlcGVyKSByZXR1cm47XG4gICAgY29uc3Qgbm93ID0gYXdhaXQgdGhpcy5hcHAudmF1bHQucmVhZChmaWxlKS5jYXRjaCgoKSA9PiBudWxsKTtcbiAgICBpZiAobm93ICE9PSBudWxsICYmIHRoaXMuZmlsZSA9PT0gZmlsZSkgdGhpcy5rZWVwZXI/LnRha2Uobm93KTtcbiAgfVxuXG4gIHByaXZhdGUgaGVsZCgpOiBNYXA8c3RyaW5nLCBzdHJpbmc+IHtcbiAgICBjb25zdCBvdXQgPSBuZXcgTWFwKFsuLi50aGlzLmhhbmQua2V5cygpXS5tYXAoKGlkKSA9PiBbaWQsIHRleHQodGhpcy5jYXJkKGlkKSA/PyB7fSwgJ3RleHQnKV0pKTtcbiAgICBpZiAodGhpcy5lZGl0b3IpIG91dC5zZXQodGhpcy5lZGl0b3IuaWQsIHRoaXMuZWRpdG9yLmJlZm9yZSk7XG4gICAgcmV0dXJuIG91dDtcbiAgfVxuXG4gIC8qKiBXaGF0IGlzIG9uIGRpc2sgaXMgaW46IGRyYXcgaXQsIGFuZCBnbyBvbiB3aXRoIHdoYXQgdGhlIHVzZXIgd2FzIGRvaW5nLiAqL1xuICBwcml2YXRlIHRha2VuKGNvcGllczogc3RyaW5nW10pIHtcbiAgICBjb25zdCBlID0gdGhpcy5lZGl0b3I7XG4gICAgaWYgKGUpIHtcbiAgICAgIGNvbnN0IGNhcmQgPSB0aGlzLmNhcmQoZS5pZCk7XG4gICAgICBpZiAoIWNhcmQgfHwgdHlwZW9mIGNhcmQudGV4dCAhPT0gJ3N0cmluZycpIGUuY2xvc2UoKTtcbiAgICAgIGVsc2UgaWYgKGNhcmQudGV4dCAhPT0gdGhpcy50eXBlZCkge1xuICAgICAgICB0aGlzLnR5cGVkID0gZS5iZWZvcmUgPSBjYXJkLnRleHQ7XG4gICAgICAgIGUuc2V0VGV4dChjYXJkLnRleHQpO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAodGhpcy5zZWxlY3RlZCAmJiAhdGhpcy5jYXJkKHRoaXMuc2VsZWN0ZWQpICYmICF0aGlzLmRvYygpLmVkZ2VzLnNvbWUoKGwpID0+IChsIGFzIHsgaWQ/OiBzdHJpbmcgfSkuaWQgPT09IHRoaXMuc2VsZWN0ZWQpKSB0aGlzLnNlbGVjdGVkID0gbnVsbDtcbiAgICB0aGlzLnJlZHJhdygpO1xuICAgIGlmICh0aGlzLmZpdHRlZCAmJiAhZSAmJiAhdGhpcy5oYW5kLnNpemUpIHRoaXMuZml0QWxsKCk7XG4gICAgaWYgKHRoaXMua2VlcGVyPy5kaXJ0eSkgdGhpcy5yZXF1ZXN0U2F2ZSgpO1xuICAgIGlmIChjb3BpZXMubGVuZ3RoKSB1aS5ub3RpY2UoJ0EgY2FyZCB5b3UgY2hhbmdlZCB3YXMgYWxzbyBjaGFuZ2VkIGVsc2V3aGVyZS4gQm90aCB0ZXh0cyBhcmUga2VwdDogdGhlIG90aGVyIG9uZSBpcyBpbiBhIGNhcmQgYmVzaWRlIHlvdXJzLicsIHsgdGltZW91dE1zOiAxMF8wMDAgfSk7XG4gIH1cblxuICBwcml2YXRlIGJyb2tlblNvb24od2h5OiBzdHJpbmcgfCBudWxsKSB7XG4gICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLndhaXRpbmcpO1xuICAgIGlmICh3aHkgPT09IG51bGwpIHJldHVybiB0aGlzLnNob3dCcm9rZW4obnVsbCk7XG4gICAgdGhpcy53YWl0aW5nID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgdGhpcy5nZXN0dXJlcz8uY2FuY2VsKCk7XG4gICAgICB0aGlzLmVkaXRvcj8uY2xvc2UoKTtcbiAgICAgIHRoaXMuc2hvd0Jyb2tlbih3aHkpO1xuICAgIH0sIFBBVElFTkNFKTtcbiAgfVxuXG4gIHByaXZhdGUgc2hvd0Jyb2tlbih3aHk6IHN0cmluZyB8IG51bGwpIHtcbiAgICB0aGlzLmVycm9yRWwuZW1wdHkoKTtcbiAgICB0aGlzLmVycm9yRWwudG9nZ2xlKHdoeSAhPT0gbnVsbCk7XG4gICAgdGhpcy5jb250ZW50RWwudG9nZ2xlQ2xhc3MoJ2lzLWJyb2tlbicsIHdoeSAhPT0gbnVsbCk7XG4gICAgaWYgKHdoeSA9PT0gbnVsbCkgcmV0dXJuO1xuICAgIHVpLmVycm9yU3RhdGUodGhpcy5lcnJvckVsLCBgVGhpcyBmaWxlIGNhbm5vdCBiZSByZWFkIGFzIGEgY2FudmFzLCBzbyBpdCBpcyBsZWZ0IGFzIGl0IGlzLiAke3doeX1gLCAoKSA9PiB2b2lkIHRoaXMucmVyZWFkKCkpO1xuICAgIHVpLmJ1dHRvbih0aGlzLmVycm9yRWwsIHsgdGV4dDogJ09wZW4gaW4gZGVmYXVsdCBhcHAnLCBpY29uOiAnYXJyb3ctdXAtcmlnaHQnLCBvbkNsaWNrOiAoKSA9PiAodGhpcy5hcHAgYXMgdW5rbm93biBhcyB7IG9wZW5XaXRoRGVmYXVsdEFwcChwOiBzdHJpbmcpOiB2b2lkIH0pLm9wZW5XaXRoRGVmYXVsdEFwcCh0aGlzLmZpbGUhLnBhdGgpIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyByZXJlYWQoKSB7XG4gICAgaWYgKHRoaXMuZmlsZSkgdGhpcy5zZXRWaWV3RGF0YShhd2FpdCB0aGlzLmFwcC52YXVsdC5yZWFkKHRoaXMuZmlsZSksIGZhbHNlKTtcbiAgfVxuXG4gIC8qKiBBIG5vdGUsIGEgcGljdHVyZSBvciBhIGZvbGRlciB3YXMgcmVuYW1lZCBpbiBIZWxlbml0ZS4gKi9cbiAgcmVuYW1lZChmcm9tOiBzdHJpbmcsIHRvOiBzdHJpbmcpIHtcbiAgICBpZiAoIXRoaXMua2VlcGVyKSByZXR1cm47XG4gICAgY29uc3QgZG9jID0gcmVuYW1lRmlsZSh0aGlzLmtlZXBlci5kb2MsIGZyb20sIHRvKTtcbiAgICBpZiAoZG9jID09PSB0aGlzLmtlZXBlci5kb2MpIHJldHVybjtcbiAgICB0aGlzLmtlZXBlci5kb2MgPSBkb2M7XG4gICAgdGhpcy5yZWRyYXcoKTtcbiAgICB2b2lkIHRoaXMuc2F2ZSgpO1xuICB9XG5cbiAgLy8gRHJhd2luZ1xuXG4gIHByaXZhdGUgZG9jKCk6IERvYyB7XG4gICAgcmV0dXJuIHRoaXMua2VlcGVyPy5kb2MgPz8geyByZXN0OiB7fSwgbm9kZXM6IFtdLCBlZGdlczogW10gfTtcbiAgfVxuICBwcml2YXRlIGNhcmQoaWQ6IHN0cmluZykge1xuICAgIHJldHVybiBjYXJkT2YodGhpcy5kb2MoKSwgaWQpO1xuICB9XG5cbiAgcHJpdmF0ZSByZWRyYXcoKSB7XG4gICAgdGhpcy5zdXJmYWNlPy5kcmF3KHRoaXMuZG9jKCksIHRoaXMuc2VsZWN0ZWQpO1xuICAgIHRoaXMuZW1wdHlFbC50b2dnbGUodGhpcy5rZWVwZXIgIT09IG51bGwgJiYgIWNhcmRzKHRoaXMuZG9jKCkpLmxlbmd0aCk7XG4gIH1cblxuICBwcml2YXRlIHNldENhbWVyYShjOiBDYW1lcmEpIHtcbiAgICB0aGlzLnZpZXcgPSBjO1xuICAgIHRoaXMuc3VyZmFjZT8ubG9vayhjKTtcbiAgICBpZiAoIXRoaXMuZmlsZSkgcmV0dXJuO1xuICAgIGlmICh0aGlzLmZpdHRlZCkgdGhpcy5jYW1lcmFzLmRlbGV0ZSh0aGlzLmZpbGUucGF0aCk7XG4gICAgZWxzZSB0aGlzLmNhbWVyYXMuc2V0KHRoaXMuZmlsZS5wYXRoLCBjKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVzaXplZCgpIHtcbiAgICBpZiAoIXRoaXMuc3VyZmFjZSB8fCAhdGhpcy5rZWVwZXIpIHJldHVybjtcbiAgICBpZiAodGhpcy5maXR0ZWQpIHRoaXMuZml0QWxsKCk7XG4gICAgZWxzZSB0aGlzLnN1cmZhY2UubG9vayh0aGlzLnZpZXcpO1xuICB9XG5cbiAgcHJpdmF0ZSBmaXRBbGwoKSB7XG4gICAgaWYgKCF0aGlzLnN1cmZhY2UpIHJldHVybjtcbiAgICBjb25zdCBzaXplID0gdGhpcy5zdXJmYWNlLnNpemUoKTtcbiAgICBpZiAoIXNpemUud2lkdGggfHwgIXNpemUuaGVpZ2h0KSByZXR1cm47XG4gICAgdGhpcy5maXR0ZWQgPSB0cnVlO1xuICAgIHRoaXMuc2V0Q2FtZXJhKGZpdChjYXJkcyh0aGlzLmRvYygpKS5tYXAoZmFjZU9mKSwgc2l6ZSwgQkFSKSk7XG4gIH1cblxuICAvKiogT25lIGZpbmlzaGVkIGNoYW5nZTogZHJhd24sIHNhdmVkLCBhbmQgd2hhdCBDbWQrWiB0YWtlcyBiYWNrLiBgYmVmb3JlYCBpcyB0aGlzIGNhbnZhcyB3aXRob3V0IGl0LiAqL1xuICBwcml2YXRlIGNoYW5nZShkb2M6IERvYywgYmVmb3JlOiBEb2MgPSB0aGlzLmRvYygpKSB7XG4gICAgaWYgKCF0aGlzLmtlZXBlciB8fCBkb2MgPT09IGJlZm9yZSkgcmV0dXJuO1xuICAgIHRoaXMua2VlcGVyLmRvYyA9IGRvYztcbiAgICB0aGlzLmxhc3QgPSB7IGZyb206IGRvYywgdG86IGJlZm9yZSB9O1xuICAgIHRoaXMuZml0dGVkID0gZmFsc2U7XG4gICAgdGhpcy5zZXRDYW1lcmEodGhpcy52aWV3KTtcbiAgICB0aGlzLnJlZHJhdygpO1xuICAgIHRoaXMucmVxdWVzdFNhdmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgdW5kbygpIHtcbiAgICBpZiAoIXRoaXMubGFzdCB8fCAhdGhpcy5rZWVwZXIpIHJldHVybjtcbiAgICBjb25zdCBub3cgPSB0aGlzLmtlZXBlci5kb2M7XG4gICAgY29uc3QgeyBkb2MgfSA9IG1lcmdlKHRoaXMubGFzdC5mcm9tLCB0aGlzLmxhc3QudG8sIG5vdyk7XG4gICAgdGhpcy5jaGFuZ2UoZG9jLCBub3cpO1xuICB9XG5cbiAgLy8gV2hhdCB0aGUgY2FyZHMgYXNrIGZvciAoU3VyZmFjZUhvc3QpXG5cbiAgcGF0aCgpIHsgcmV0dXJuIHRoaXMuZmlsZT8ucGF0aCA/PyAnJzsgfVxuICBhcHBOYW1lKGlkOiBzdHJpbmcpIHsgcmV0dXJuIGFwcE5hbWUoaWQpOyB9XG4gIGlzSGVsZChpZDogc3RyaW5nKSB7IHJldHVybiB0aGlzLmhhbmQuaGFzKGlkKSB8fCB0aGlzLmVkaXRvcj8uaWQgPT09IGlkOyB9XG4gIHNldFRleHQoaWQ6IHN0cmluZywgdmFsdWU6IHN0cmluZykgeyB0aGlzLmNoYW5nZShwYXRjaENhcmQodGhpcy5kb2MoKSwgaWQsIHsgdGV4dDogdmFsdWUgfSkpOyB9XG5cbiAgb3BlbkNhcmQoaWQ6IHN0cmluZykge1xuICAgIGNvbnN0IGNhcmQgPSB0aGlzLmNhcmQoaWQpO1xuICAgIGlmICghY2FyZCkgcmV0dXJuO1xuICAgIGNvbnN0IHNob3dzID0gc2hvd3NPZihjYXJkKTtcbiAgICBpZiAoY2FyZC50eXBlID09PSAnZ3JvdXAnKSByZXR1cm4gdm9pZCB0aGlzLnJlbmFtZUdyb3VwKGlkKTtcbiAgICBpZiAoc2hvd3MgPT09ICd0ZXh0JykgcmV0dXJuIHRoaXMuZWRpdChpZCk7XG4gICAgaWYgKHNob3dzID09PSAnYXBwJykge1xuICAgICAgY29uc3QgYXBwID0gYXBwSW4odGV4dChjYXJkLCAndGV4dCcpKSE7XG4gICAgICByZXR1cm4gdm9pZCBvcGVuQXBwKGFwcCkudGhlbigob2spID0+IG9rIHx8IHVpLm5vdGljZShgJHthcHBOYW1lKGFwcCl9IGNvdWxkIG5vdCBiZSBvcGVuZWQuYCwgeyBraW5kOiAnZXJyb3InIH0pKTtcbiAgICB9XG4gICAgaWYgKHNob3dzID09PSAnbGluaycgJiYgL15odHRwcz86XFwvXFwvL2kudGVzdCh0ZXh0KGNhcmQsICd1cmwnKSkpIHJldHVybiB2b2lkIHdpbmRvdy5vcGVuKHRleHQoY2FyZCwgJ3VybCcpLCAnX2JsYW5rJyk7XG4gICAgaWYgKGNhcmQudHlwZSAhPT0gJ2ZpbGUnKSByZXR1cm47XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aCh0ZXh0KGNhcmQsICdmaWxlJykpO1xuICAgIGlmIChmaWxlIGluc3RhbmNlb2YgVEZpbGUpIHZvaWQgdGhpcy5hcHAud29ya3NwYWNlLm9wZW5MaW5rVGV4dChmaWxlLnBhdGggKyB0ZXh0KGNhcmQsICdzdWJwYXRoJyksIHRoaXMucGF0aCgpLCAndGFiJyk7XG4gICAgZWxzZSB1aS5ub3RpY2UoYCR7dGV4dChjYXJkLCAnZmlsZScpfSBjb3VsZCBub3QgYmUgZm91bmQuYCwgeyBraW5kOiAnZXJyb3InIH0pO1xuICB9XG5cbiAgLy8gV2hhdCB0aGUgcG9pbnRlciBkb2VzIChUYXJnZXQpXG5cbiAgY2FtZXJhKCkgeyByZXR1cm4gdGhpcy52aWV3OyB9XG4gIGNhbkVkaXQoKSB7IHJldHVybiB0aGlzLmtlZXBlciAhPT0gbnVsbCAmJiB0aGlzLmtlZXBlci5icm9rZW4gPT09IG51bGw7IH1cbiAgcmVjdChpZDogc3RyaW5nKTogUmVjdCB8IG51bGwge1xuICAgIGNvbnN0IGMgPSB0aGlzLmNhcmQoaWQpO1xuICAgIHJldHVybiBjID8geyB4OiBjLngsIHk6IGMueSwgd2lkdGg6IGMud2lkdGgsIGhlaWdodDogYy5oZWlnaHQgfSA6IG51bGw7XG4gIH1cbiAgcG9pbnQoZTogeyBjbGllbnRYOiBudW1iZXI7IGNsaWVudFk6IG51bWJlciB9KTogUG9pbnQge1xuICAgIGNvbnN0IGJveCA9IHRoaXMuc3VyZmFjZSEuZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgcmV0dXJuIHRvQ2FudmFzKHRoaXMudmlldywgeyB4OiBlLmNsaWVudFggLSBib3gubGVmdCwgeTogZS5jbGllbnRZIC0gYm94LnRvcCB9KTtcbiAgfVxuICBwYW4oZHg6IG51bWJlciwgZHk6IG51bWJlcikge1xuICAgIHRoaXMuZml0dGVkID0gZmFsc2U7XG4gICAgdGhpcy5zZXRDYW1lcmEoeyAuLi50aGlzLnZpZXcsIHg6IHRoaXMudmlldy54ICsgZHgsIHk6IHRoaXMudmlldy55ICsgZHkgfSk7XG4gIH1cbiAgem9vbShhdDogUG9pbnQsIGJ5OiBudW1iZXIpIHtcbiAgICB0aGlzLmZpdHRlZCA9IGZhbHNlO1xuICAgIHRoaXMuc2V0Q2FtZXJhKHpvb21BdCh0aGlzLnZpZXcsIGF0LCBieSkpO1xuICB9XG4gIHNlbGVjdChpZDogc3RyaW5nIHwgbnVsbCkge1xuICAgIGlmICh0aGlzLmVkaXRvciAmJiB0aGlzLmVkaXRvci5pZCAhPT0gaWQpIHRoaXMuZWRpdG9yLmNsb3NlKCk7XG4gICAgaWYgKGlkID09PSB0aGlzLnNlbGVjdGVkKSByZXR1cm47XG4gICAgdGhpcy5zZWxlY3RlZCA9IGlkO1xuICAgIHRoaXMucmVkcmF3KCk7XG4gIH1cblxuICBncmFiKGlkOiBzdHJpbmcsIGVkZ2VzOiBzdHJpbmcgfCBudWxsKTogc3RyaW5nW10ge1xuICAgIGNvbnN0IGlkcyA9IGVkZ2VzID8gW2lkXSA6IG1vdmVzV2l0aCh0aGlzLmRvYygpLCBpZCk7XG4gICAgdGhpcy5oYW5kID0gbmV3IE1hcChpZHMubWFwKChrKSA9PiBbaywgdGhpcy5yZWN0KGspIV0pKTtcbiAgICB0aGlzLmZpdHRlZCA9IGZhbHNlO1xuICAgIHJldHVybiBpZHM7XG4gIH1cbiAgbW92ZShwbGFjZXM6IE1hcDxzdHJpbmcsIFBhcnRpYWw8UmVjdD4+KSB7XG4gICAgaWYgKCF0aGlzLmtlZXBlcikgcmV0dXJuO1xuICAgIHRoaXMua2VlcGVyLmRvYyA9IG1vdmVUbyh0aGlzLmtlZXBlci5kb2MsIHBsYWNlcyk7XG4gICAgdGhpcy5yZWRyYXcoKTtcbiAgfVxuICBkcm9wKGNhbmNlbGxlZDogYm9vbGVhbikge1xuICAgIGNvbnN0IGZyb20gPSB0aGlzLmhhbmQ7XG4gICAgdGhpcy5oYW5kID0gbmV3IE1hcCgpO1xuICAgIGlmICghY2FuY2VsbGVkKSB0aGlzLmNoYW5nZSh0aGlzLmRvYygpLCBtb3ZlVG8odGhpcy5kb2MoKSwgZnJvbSkpO1xuICB9XG5cbiAgam9pbihmcm9tOiBQYXJhbWV0ZXJzPFRhcmdldFsnam9pbiddPlswXSwgdG86IFBhcmFtZXRlcnM8VGFyZ2V0Wydqb2luJ10+WzFdKSB7XG4gICAgY29uc3QgeyBkb2MsIGlkIH0gPSBhZGRMaW5lKHRoaXMuZG9jKCksIGZyb20sIHRvKTtcbiAgICB0aGlzLnNlbGVjdGVkID0gaWQ7XG4gICAgaWYgKGRvYyA9PT0gdGhpcy5kb2MoKSkgdGhpcy5yZWRyYXcoKTtcbiAgICBlbHNlIHRoaXMuY2hhbmdlKGRvYyk7XG4gIH1cblxuICBvcGVuKGlkOiBzdHJpbmcsIGluc2lkZTogYm9vbGVhbikge1xuICAgIGNvbnN0IGNhcmQgPSB0aGlzLmNhcmQoaWQpO1xuICAgIC8vIEluc2lkZSBhIG5vdGUgYSBkb3VibGUgY2xpY2sgcGlja3MgYSB3b3JkLCBhcyBpbiBhbnkgbm90ZS4gQSB0ZXh0IGNhcmQgaXMgd3JpdHRlbiBpbiBpbnN0ZWFkLlxuICAgIGlmIChjYXJkICYmICghaW5zaWRlIHx8IHNob3dzT2YoY2FyZCkgPT09ICd0ZXh0JykpIHRoaXMub3BlbkNhcmQoaWQpO1xuICB9XG5cbiAgZHJvcEZpbGVzKGU6IERyYWdFdmVudCwgYXQ6IFBvaW50KSB7XG4gICAgY29uc3QgZmlsZXMgPSBmaWxlc0luKHRoaXMuYXBwLCBlLmRhdGFUcmFuc2ZlciwgdGhpcy5wYXRoKCkpO1xuICAgIGlmICghZmlsZXMubGVuZ3RoKSByZXR1cm4gdm9pZCB1aS5ub3RpY2UoJ09ubHkgYSBub3RlIG9yIGFub3RoZXIgZmlsZSBvZiB0aGlzIHByb2plY3QgY2FuIGJlIGRyb3BwZWQgaGVyZS4nKTtcbiAgICB2b2lkIChhc3luYyAoKSA9PiB7IGZvciAoY29uc3QgZiBvZiBmaWxlcykgYXdhaXQgYWRkRmlsZSh0aGlzLCBmLCBhdCk7IH0pKCk7XG4gIH1cblxuICBtZW51KGU6IE1vdXNlRXZlbnQsIGlkOiBzdHJpbmcgfCBudWxsKSB7XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGlmICghdGhpcy5jYW5FZGl0KCkpIHJldHVybjtcbiAgICBjb25zdCBjYXJkID0gaWQgPyB0aGlzLmNhcmQoaWQpIDogbnVsbDtcbiAgICBjb25zdCBpdGVtczogTWVudUl0ZW1TcGVjW10gPSBbXTtcbiAgICBpZiAoIWlkKSBpdGVtcy5wdXNoKC4uLmFkZEl0ZW1zKHRoaXMsIHRoaXMucG9pbnQoZSkpKTtcbiAgICBpZiAoY2FyZCkge1xuICAgICAgY29uc3Qgc2hvd3MgPSBzaG93c09mKGNhcmQpO1xuICAgICAgaWYgKGNhcmQudHlwZSA9PT0gJ2dyb3VwJykgaXRlbXMucHVzaCh7IHRpdGxlOiAnUmVuYW1lJywgaWNvbjogJ3BlbmNpbCcsIG9uQ2xpY2s6ICgpID0+IHZvaWQgdGhpcy5yZW5hbWVHcm91cChjYXJkLmlkKSB9KTtcbiAgICAgIGVsc2UgaWYgKHNob3dzID09PSAndGV4dCcpIGl0ZW1zLnB1c2goeyB0aXRsZTogJ0VkaXQnLCBpY29uOiAncGVuY2lsJywgb25DbGljazogKCkgPT4gdGhpcy5lZGl0KGNhcmQuaWQpIH0pO1xuICAgICAgZWxzZSBpZiAoc2hvd3MgIT09ICd1bmtub3duJykgaXRlbXMucHVzaCh7IHRpdGxlOiAnT3BlbicsIGljb246ICdhcnJvdy11cC1yaWdodCcsIG9uQ2xpY2s6ICgpID0+IHRoaXMub3BlbkNhcmQoY2FyZC5pZCkgfSk7XG4gICAgfVxuICAgIGlmIChpZCkgaXRlbXMucHVzaCh7IHRpdGxlOiAnRGVsZXRlJywgaWNvbjogJ3RyYXNoLTInLCBkYW5nZXI6IHRydWUsIG9uQ2xpY2s6ICgpID0+IHRoaXMuZGVsZXRlKGlkKSB9KTtcbiAgICB1aS5tZW51KGl0ZW1zLCBlKTtcbiAgfVxuXG4gIC8vIENoYW5nZXNcblxuICBwcml2YXRlIGRlbGV0ZShpZDogc3RyaW5nKSB7XG4gICAgY29uc3QgZG9jID0gcmVtb3ZlKHRoaXMuZG9jKCksIGlkKTtcbiAgICB0aGlzLnNlbGVjdGVkID0gbnVsbDtcbiAgICB0aGlzLmNoYW5nZShkb2MpO1xuICB9XG5cbiAgcHJpdmF0ZSB0eXBlZCA9ICcnO1xuXG4gIHByaXZhdGUgZWRpdChpZDogc3RyaW5nLCBpc05ldyA9IGZhbHNlKSB7XG4gICAgY29uc3QgY2FyZCA9IHRoaXMuY2FyZChpZCk7XG4gICAgY29uc3QgZmFjZSA9IHRoaXMuc3VyZmFjZT8uYm9keU9mKGlkKT8ucGFyZW50RWxlbWVudDtcbiAgICBpZiAoIWNhcmQgfHwgIWZhY2UgfHwgIXRoaXMuY2FuRWRpdCgpIHx8IHRoaXMuZWRpdG9yPy5pZCA9PT0gaWQpIHJldHVybjtcbiAgICB0aGlzLmVkaXRvcj8uY2xvc2UoKTtcbiAgICB0aGlzLnNlbGVjdGVkID0gaWQ7XG4gICAgdGhpcy50eXBlZCA9IHRleHQoY2FyZCwgJ3RleHQnKTtcbiAgICB0aGlzLnJlZHJhdygpO1xuICAgIGNvbnN0IHN0YXJ0ID0gdGhpcy50eXBlZDtcbiAgICB0aGlzLmVkaXRvciA9IG9wZW5FZGl0b3IoZmFjZSwgaWQsIHN0YXJ0LCB7XG4gICAgICB0eXBlOiAodmFsdWUpID0+IHtcbiAgICAgICAgaWYgKCF0aGlzLmtlZXBlcikgcmV0dXJuO1xuICAgICAgICB0aGlzLnR5cGVkID0gdmFsdWU7XG4gICAgICAgIHRoaXMua2VlcGVyLmRvYyA9IHBhdGNoQ2FyZCh0aGlzLmtlZXBlci5kb2MsIGlkLCB7IHRleHQ6IHZhbHVlIH0pO1xuICAgICAgICB0aGlzLnJlcXVlc3RTYXZlKCk7XG4gICAgICB9LFxuICAgICAgZG9uZTogKCkgPT4ge1xuICAgICAgICB0aGlzLmVkaXRvciA9IG51bGw7XG4gICAgICAgIGNvbnN0IGRvYyA9IHRoaXMuZG9jKCk7XG4gICAgICAgIC8vIEEgbmV3IGNhcmQgbGVmdCBlbXB0eSB3YXMgbm90IHdhbnRlZC5cbiAgICAgICAgaWYgKGlzTmV3ICYmIHRoaXMuY2FyZChpZCkgJiYgIXRoaXMudHlwZWQudHJpbSgpKSB0aGlzLmNoYW5nZShyZW1vdmUoZG9jLCBpZCkpO1xuICAgICAgICBlbHNlIGlmICh0aGlzLmNhcmQoaWQpICYmIHRoaXMudHlwZWQgIT09IHN0YXJ0KSB0aGlzLmNoYW5nZShkb2MsIGlzTmV3ID8gcmVtb3ZlKGRvYywgaWQpIDogcGF0Y2hDYXJkKGRvYywgaWQsIHsgdGV4dDogc3RhcnQgfSkpO1xuICAgICAgICBlbHNlIHRoaXMucmVkcmF3KCk7XG4gICAgICAgIGlmICh0aGlzLnN1cmZhY2UgJiYgdGhpcy5jb250ZW50RWwuY29udGFpbnMoZG9jdW1lbnQuYWN0aXZlRWxlbWVudCkgfHwgZG9jdW1lbnQuYWN0aXZlRWxlbWVudCA9PT0gZG9jdW1lbnQuYm9keSkgdGhpcy5zdXJmYWNlPy5lbC5mb2N1cyh7IHByZXZlbnRTY3JvbGw6IHRydWUgfSk7XG4gICAgICB9LFxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyByZW5hbWVHcm91cChpZDogc3RyaW5nKSB7XG4gICAgY29uc3QgbGFiZWwgPSBhd2FpdCB1aS5wcm9tcHQodGhpcy5hcHAsIHsgdGl0bGU6ICdSZW5hbWUgZ3JvdXAnLCBhY3Rpb246ICdSZW5hbWUnLCB2YWx1ZTogdGV4dCh0aGlzLmNhcmQoaWQpID8/IHt9LCAnbGFiZWwnKSB9KTtcbiAgICBpZiAobGFiZWwgIT09IG51bGwgJiYgdGhpcy5jYXJkKGlkKSkgdGhpcy5jaGFuZ2UocGF0Y2hDYXJkKHRoaXMuZG9jKCksIGlkLCB7IGxhYmVsOiBsYWJlbC50cmltKCkgfHwgdW5kZWZpbmVkIH0pKTtcbiAgfVxuXG4gIHdyaXRlKGlkOiBzdHJpbmcpIHsgdGhpcy5lZGl0KGlkLCB0cnVlKTsgfVxuXG4gIC8qKiBQdXRzIGEgY2FyZCBhdCBhIGZyZWUgcGxhY2UgbmVhciBgYXRgLCBvciBuZWFyIHRoZSBtaWRkbGUgb2Ygd2hhdCBpcyBpbiBzaWdodC4gKi9cbiAgcHV0KGNhcmQ6IHsgdHlwZTogc3RyaW5nIH0gJiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiwgc2l6ZTogU2l6ZSwgYXQ/OiBQb2ludCk6IHN0cmluZyB7XG4gICAgY29uc3QgdGFiID0gdGhpcy5zdXJmYWNlIS5zaXplKCk7XG4gICAgY29uc3QgbWlkZGxlID0gYXQgPz8gdG9DYW52YXModGhpcy52aWV3LCB7IHg6IHRhYi53aWR0aCAvIDIsIHk6IHRhYi5oZWlnaHQgLyAyIH0pO1xuICAgIGNvbnN0IHRha2VuID0gY2FyZHModGhpcy5kb2MoKSkuZmlsdGVyKChjKSA9PiBjLnR5cGUgIT09ICdncm91cCcpLm1hcChmYWNlT2YpO1xuICAgIGNvbnN0IHsgZG9jLCBpZCB9ID0gYWRkQ2FyZCh0aGlzLmRvYygpLCB7IC4uLmNhcmQsIC4uLmZyZWVQbGFjZShtaWRkbGUsIHNpemUsIHRha2VuKSwgLi4uc2l6ZSB9KTtcbiAgICB0aGlzLnNlbGVjdGVkID0gaWQ7XG4gICAgdGhpcy5jaGFuZ2UoZG9jKTtcbiAgICB0aGlzLnN1cmZhY2UhLmVsLmZvY3VzKHsgcHJldmVudFNjcm9sbDogdHJ1ZSB9KTtcbiAgICByZXR1cm4gaWQ7XG4gIH1cblxuICBwcml2YXRlIGtleShlOiBLZXlib2FyZEV2ZW50KSB7XG4gICAgY29uc3QgYXQgPSBlLnRhcmdldCBhcyBIVE1MRWxlbWVudDtcbiAgICBpZiAoZS5kZWZhdWx0UHJldmVudGVkIHx8IGF0ICE9PSB0aGlzLnN1cmZhY2U/LmVsKSByZXR1cm47XG4gICAgY29uc3QgaWQgPSB0aGlzLnNlbGVjdGVkO1xuICAgIGNvbnN0IG51ZGdlID0geyBBcnJvd0xlZnQ6IFstMTAsIDBdLCBBcnJvd1JpZ2h0OiBbMTAsIDBdLCBBcnJvd1VwOiBbMCwgLTEwXSwgQXJyb3dEb3duOiBbMCwgMTBdIH1bZS5rZXldO1xuICAgIGlmIChlLmtleSA9PT0gJ0VzY2FwZScpIHtcbiAgICAgIGlmICghdGhpcy5nZXN0dXJlcz8uY2FuY2VsKCkpIHRoaXMuc2VsZWN0KG51bGwpO1xuICAgIH0gZWxzZSBpZiAoIXRoaXMuY2FuRWRpdCgpIHx8IHRoaXMuaGFuZC5zaXplKSByZXR1cm47XG4gICAgZWxzZSBpZiAoZS5rZXkudG9Mb3dlckNhc2UoKSA9PT0gJ3onICYmIEtleW1hcC5pc01vZGlmaWVyKGUsICdNb2QnKSkgdGhpcy51bmRvKCk7XG4gICAgZWxzZSBpZiAoIWlkIHx8IGUubWV0YUtleSB8fCBlLmN0cmxLZXkgfHwgZS5hbHRLZXkpIHJldHVybjtcbiAgICBlbHNlIGlmIChlLmtleSA9PT0gJ0RlbGV0ZScgfHwgZS5rZXkgPT09ICdCYWNrc3BhY2UnKSB0aGlzLmRlbGV0ZShpZCk7XG4gICAgZWxzZSBpZiAoZS5rZXkgPT09ICdFbnRlcicpIHRoaXMub3BlbkNhcmQoaWQpO1xuICAgIGVsc2UgaWYgKG51ZGdlICYmIHRoaXMuY2FyZChpZCkpIHtcbiAgICAgIHRoaXMuY2hhbmdlKG1vdmVUbyh0aGlzLmRvYygpLCBuZXcgTWFwKG1vdmVzV2l0aCh0aGlzLmRvYygpLCBpZCkubWFwKChrKSA9PiB7IGNvbnN0IHIgPSB0aGlzLnJlY3QoaykhOyByZXR1cm4gW2ssIHsgeDogci54ICsgbnVkZ2VbMF0hLCB5OiByLnkgKyBudWRnZVsxXSEgfV07IH0pKSkpO1xuICAgIH0gZWxzZSByZXR1cm47XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gIH1cbn1cbiIsICIvLyBOZXcgY2FyZHM6IHRoZSArIG1lbnUsIGFuZCBmaWxlcyBkcm9wcGVkIG9uIHRoZSBjYW52YXMuXG5pbXBvcnQgeyBURmlsZSwgdHlwZSBBcHAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSB7IE1lbnVJdGVtU3BlYyB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGFwcEJsb2NrIH0gZnJvbSAnLi9mb3JtYXQnO1xuaW1wb3J0IHR5cGUgeyBQb2ludCwgU2l6ZSB9IGZyb20gJy4vZ2VvbWV0cnknO1xuaW1wb3J0IHsgSU1BR0VTIH0gZnJvbSAnLi9raW5kcyc7XG5pbXBvcnQgeyBwaWNrQXBwLCBwaWNrTm90ZSwgcGlja1BpY3R1cmUsIHBpY3R1cmVTaXplIH0gZnJvbSAnLi9waWNrZXJzJztcblxuY29uc3QgU0laRVMgPSB7IHRleHQ6IHsgd2lkdGg6IDI2MCwgaGVpZ2h0OiAxNDAgfSwgbm90ZTogeyB3aWR0aDogMzQwLCBoZWlnaHQ6IDMwMCB9LCBhcHA6IHsgd2lkdGg6IDQwMCwgaGVpZ2h0OiAzNDAgfSB9O1xuXG5leHBvcnQgaW50ZXJmYWNlIEFkZGluZyB7XG4gIGFwcDogQXBwO1xuICAvKiogUHV0cyBhIGNhcmQgYXQgYSBmcmVlIHBsYWNlIG5lYXIgYGF0YCwgb3IgbmVhciB0aGUgbWlkZGxlIG9mIHdoYXQgaXMgaW4gc2lnaHQuIEl0cyBpZC4gKi9cbiAgcHV0KGNhcmQ6IHsgdHlwZTogc3RyaW5nIH0gJiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiwgc2l6ZTogU2l6ZSwgYXQ/OiBQb2ludCk6IHN0cmluZztcbiAgLyoqIE9wZW5zIGEgbmV3IHRleHQgY2FyZCBmb3Igd3JpdGluZy4gKi9cbiAgd3JpdGUoaWQ6IHN0cmluZyk6IHZvaWQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBhZGRJdGVtcyh0bzogQWRkaW5nLCBhdD86IFBvaW50KTogTWVudUl0ZW1TcGVjW10ge1xuICByZXR1cm4gW1xuICAgIHsgdGl0bGU6ICdUZXh0JywgaWNvbjogJ3R5cGUnLCBvbkNsaWNrOiAoKSA9PiB0by53cml0ZSh0by5wdXQoeyB0eXBlOiAndGV4dCcsIHRleHQ6ICcnIH0sIFNJWkVTLnRleHQsIGF0KSkgfSxcbiAgICB7IHRpdGxlOiAnTm90ZScsIGljb246ICdmaWxlLXRleHQnLCBvbkNsaWNrOiAoKSA9PiBwaWNrTm90ZSh0by5hcHAsIChmKSA9PiB2b2lkIGFkZEZpbGUodG8sIGYsIGF0KSkgfSxcbiAgICB7IHRpdGxlOiAnQXBwJywgaWNvbjogJ2xheW91dC1ncmlkJywgb25DbGljazogKCkgPT4gcGlja0FwcCh0by5hcHAsIChpZCkgPT4gdm9pZCB0by5wdXQoeyB0eXBlOiAndGV4dCcsIHRleHQ6IGFwcEJsb2NrKGlkKSB9LCBTSVpFUy5hcHAsIGF0KSkgfSxcbiAgICB7IHRpdGxlOiAnUGljdHVyZScsIGljb246ICdpbWFnZScsIG9uQ2xpY2s6ICgpID0+IHBpY2tQaWN0dXJlKHRvLmFwcCwgKGYpID0+IHZvaWQgYWRkRmlsZSh0bywgZiwgYXQpKSB9LFxuICBdO1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gYWRkRmlsZSh0bzogQWRkaW5nLCBmaWxlOiBURmlsZSwgYXQ/OiBQb2ludCk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzaXplID0gSU1BR0VTLmluY2x1ZGVzKGZpbGUuZXh0ZW5zaW9uLnRvTG93ZXJDYXNlKCkpID8gYXdhaXQgcGljdHVyZVNpemUodG8uYXBwLCBmaWxlKSA6IFNJWkVTLm5vdGU7XG4gIHRvLnB1dCh7IHR5cGU6ICdmaWxlJywgZmlsZTogZmlsZS5wYXRoIH0sIHNpemUsIGF0KTtcbn1cblxuLyoqIFRoZSBwcm9qZWN0J3MgZmlsZXMgaW4gYSBkcmFnOiBvbmUgZnJvbSB0aGUgZmlsZSBsaXN0LCBvciBsaW5rcyBmcm9tIGEgbm90ZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBmaWxlc0luKGFwcDogQXBwLCBkYXRhOiBEYXRhVHJhbnNmZXIgfCBudWxsLCBjYW52YXNQYXRoOiBzdHJpbmcpOiBURmlsZVtdIHtcbiAgY29uc3QgcGF0aCA9IGRhdGE/LmdldERhdGEoJ2FwcGxpY2F0aW9uL3gtaGVsZW5pdGUtcGF0aCcpID8/ICcnO1xuICBjb25zdCBsaW5rcyA9IFsuLi4oZGF0YT8uZ2V0RGF0YSgndGV4dC9wbGFpbicpID8/ICcnKS5tYXRjaEFsbCgvXiE/XFxbXFxbKFteXFxdfF0rKSg/OlxcfFteXFxdXSopP1xcXVxcXSQvZ20pXS5tYXAoKG0pID0+IG1bMV0hKTtcbiAgY29uc3QgZm91bmQgPSBwYXRoID8gW2FwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocGF0aCldIDogbGlua3MubWFwKChsKSA9PiBhcHAubWV0YWRhdGFDYWNoZS5nZXRGaXJzdExpbmtwYXRoRGVzdChsLnNwbGl0KCcjJylbMF0hLCBjYW52YXNQYXRoKSk7XG4gIHJldHVybiBmb3VuZC5maWx0ZXIoKGYpOiBmIGlzIFRGaWxlID0+IGYgaW5zdGFuY2VvZiBURmlsZSAmJiBmLnBhdGggIT09IGNhbnZhc1BhdGgpO1xufVxuIiwgIi8vIFdoYXQgYSBjYXJkIHNob3dzLCBmcm9tIGl0cyBmaWVsZHM6IGl0cyBpY29uIGFuZCBuYW1lIGZvciB0aGUgdG9wLCBhbmQgd2hldGhlciBpdCBpcyBhIHJ1bm5pbmcgYXBwLlxuaW1wb3J0IHsgYXBwSW4sIHRleHQsIHR5cGUgQ2FyZCB9IGZyb20gJy4vZm9ybWF0JztcblxuZXhwb3J0IGNvbnN0IElNQUdFUyA9IFsncG5nJywgJ2pwZycsICdqcGVnJywgJ2dpZicsICdzdmcnLCAnd2VicCcsICdhdmlmJywgJ2JtcCddO1xuY29uc3QgVklERU9TID0gWydtcDQnLCAnd2VibScsICdtb3YnLCAnbWt2JywgJ29ndiddO1xuY29uc3QgU09VTkRTID0gWydtcDMnLCAnd2F2JywgJ200YScsICdvZ2cnLCAnZmxhYycsICczZ3AnLCAnb3B1cyddO1xuXG5leHBvcnQgdHlwZSBTaG93cyA9ICd0ZXh0JyB8ICdhcHAnIHwgJ25vdGUnIHwgJ2ltYWdlJyB8ICd2aWRlbycgfCAnYXVkaW8nIHwgJ2ZpbGUnIHwgJ2xpbmsnIHwgJ3Vua25vd24nO1xuXG5leHBvcnQgY29uc3QgZXh0ZW5zaW9uT2YgPSAocGF0aDogc3RyaW5nKTogc3RyaW5nID0+IC9cXC4oW14uL10rKSQvLmV4ZWMocGF0aCk/LlsxXT8udG9Mb3dlckNhc2UoKSA/PyAnJztcblxuZXhwb3J0IGZ1bmN0aW9uIHNob3dzT2YoY2FyZDogQ2FyZCk6IFNob3dzIHtcbiAgaWYgKGNhcmQudHlwZSA9PT0gJ3RleHQnKSByZXR1cm4gYXBwSW4odGV4dChjYXJkLCAndGV4dCcpKSA/ICdhcHAnIDogJ3RleHQnO1xuICBpZiAoY2FyZC50eXBlID09PSAnbGluaycpIHJldHVybiAnbGluayc7XG4gIGlmIChjYXJkLnR5cGUgIT09ICdmaWxlJykgcmV0dXJuICd1bmtub3duJztcbiAgY29uc3QgZXh0ID0gZXh0ZW5zaW9uT2YodGV4dChjYXJkLCAnZmlsZScpKTtcbiAgaWYgKGV4dCA9PT0gJ21kJykgcmV0dXJuICdub3RlJztcbiAgaWYgKElNQUdFUy5pbmNsdWRlcyhleHQpKSByZXR1cm4gJ2ltYWdlJztcbiAgaWYgKFZJREVPUy5pbmNsdWRlcyhleHQpKSByZXR1cm4gJ3ZpZGVvJztcbiAgcmV0dXJuIFNPVU5EUy5pbmNsdWRlcyhleHQpID8gJ2F1ZGlvJyA6ICdmaWxlJztcbn1cblxuZXhwb3J0IGNvbnN0IElDT05TOiBSZWNvcmQ8U2hvd3MsIHN0cmluZz4gPSB7XG4gIHRleHQ6ICd0eXBlJywgYXBwOiAnbGF5b3V0LWdyaWQnLCBub3RlOiAnZmlsZS10ZXh0JywgaW1hZ2U6ICdpbWFnZScsIHZpZGVvOiAnZmlsbScsIGF1ZGlvOiAnbXVzaWMnLCBmaWxlOiAnZmlsZScsIGxpbms6ICdnbG9iZScsIHVua25vd246ICdzcXVhcmUtZGFzaGVkJyxcbn07XG5cbi8qKiBUaGUgbmFtZSBhdCB0aGUgdG9wIG9mIGEgY2FyZC4gYGFwcE5hbWVgIGtub3dzIHdoYXQgYW4gYXBwIGNhbGxzIGl0c2VsZi4gKi9cbmV4cG9ydCBmdW5jdGlvbiBuYW1lT2YoY2FyZDogQ2FyZCwgYXBwTmFtZTogKGlkOiBzdHJpbmcpID0+IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IHNob3dzID0gc2hvd3NPZihjYXJkKTtcbiAgaWYgKHNob3dzID09PSAnYXBwJykgcmV0dXJuIGFwcE5hbWUoYXBwSW4odGV4dChjYXJkLCAndGV4dCcpKSEpO1xuICBpZiAoc2hvd3MgPT09ICd0ZXh0JykgcmV0dXJuICdUZXh0JztcbiAgaWYgKHNob3dzID09PSAnbGluaycpIHJldHVybiB0ZXh0KGNhcmQsICd1cmwnKS5yZXBsYWNlKC9eaHR0cHM/OlxcL1xcLyh3d3dcXC4pPy8sICcnKS5yZXBsYWNlKC9cXC8kLywgJycpIHx8ICdXZWIgcGFnZSc7XG4gIGlmIChzaG93cyA9PT0gJ3Vua25vd24nKSByZXR1cm4gY2FyZC50eXBlO1xuICBjb25zdCBmaWxlID0gdGV4dChjYXJkLCAnZmlsZScpLnNwbGl0KCcvJykucG9wKCkgPz8gJyc7XG4gIGNvbnN0IHBhcnQgPSB0ZXh0KGNhcmQsICdzdWJwYXRoJykucmVwbGFjZSgvXiNcXF4/LywgJycpLnNwbGl0KCcjJykuZmlsdGVyKEJvb2xlYW4pLmpvaW4oJyBcdTIwM0EgJyk7XG4gIGNvbnN0IG5hbWUgPSBzaG93cyA9PT0gJ25vdGUnID8gZmlsZS5yZXBsYWNlKC9cXC5tZCQvaSwgJycpIDogZmlsZTtcbiAgcmV0dXJuIHBhcnQgPyBgJHtuYW1lfSBcdTIwM0EgJHtwYXJ0fWAgOiBuYW1lO1xufVxuXG4vKiogV2hhdCBhIGNhcmQncyBpbnNpZGUgaXMgZHJhd24gZnJvbTogaXQgaXMgZHJhd24gYWdhaW4gb25seSB3aGVuIHRoaXMgY2hhbmdlcywgc28gbW92aW5nIGEgY2FyZCBuZXZlciByZXN0YXJ0cyBhbiBhcHAuICovXG5leHBvcnQgY29uc3QgY29udGVudEtleSA9IChjYXJkOiBDYXJkKTogc3RyaW5nID0+IEpTT04uc3RyaW5naWZ5KFsndHlwZScsICd0ZXh0JywgJ2ZpbGUnLCAnc3VicGF0aCcsICd1cmwnXS5tYXAoKGspID0+IGNhcmRba10pKTtcblxuY29uc3QgUFJFU0VUOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0geyAnMSc6ICdyZWQnLCAnMic6ICdvcmFuZ2UnLCAnMyc6ICd5ZWxsb3cnLCAnNCc6ICdncmVlbicsICc1JzogJ2N5YW4nLCAnNic6ICdwdXJwbGUnIH07XG5cbi8qKiBBIGNvbG91ciBzZXQgaW4gT2JzaWRpYW46IG9uZSBvZiBpdHMgc2l4LCB0YWtlbiBmcm9tIHRoZSB0aGVtZSwgb3Igb25lIG9mIHRoZSB1c2VyJ3Mgb3duLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbG91ck9mKHJhdzogUmVhZG9ubHk8UmVjb3JkPHN0cmluZywgdW5rbm93bj4+KTogc3RyaW5nIHtcbiAgY29uc3QgYyA9IHRleHQocmF3LCAnY29sb3InKTtcbiAgaWYgKFBSRVNFVFtjXSkgcmV0dXJuIGB2YXIoLS1jb2xvci0ke1BSRVNFVFtjXX0pYDtcbiAgcmV0dXJuIC9eI1swLTlhLWZdezMsOH0kL2kudGVzdChjKSA/IGMgOiAnJztcbn1cbiIsICIvLyBDaG9vc2luZyB3aGF0IGEgbmV3IGNhcmQgc2hvd3MuXG5pbXBvcnQgeyBGdXp6eVN1Z2dlc3RNb2RhbCwgVEZpbGUsIHR5cGUgQXBwIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgYXBwcyB9IGZyb20gJy4vYXBwcyc7XG5pbXBvcnQgeyBJTUFHRVMgfSBmcm9tICcuL2tpbmRzJztcblxuY2xhc3MgUGljazxUPiBleHRlbmRzIEZ1enp5U3VnZ2VzdE1vZGFsPFQ+IHtcbiAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHByaXZhdGUgaXRlbXM6IFRbXSwgcHJpdmF0ZSBsYWJlbDogKGl0ZW06IFQpID0+IHN0cmluZywgcHJpdmF0ZSBkb25lOiAoaXRlbTogVCkgPT4gdm9pZCwgcGxhY2Vob2xkZXI6IHN0cmluZywgZW1wdHk6IHN0cmluZykge1xuICAgIHN1cGVyKGFwcCk7XG4gICAgdGhpcy5zZXRQbGFjZWhvbGRlcihwbGFjZWhvbGRlcik7XG4gICAgdGhpcy5lbXB0eVN0YXRlVGV4dCA9IGVtcHR5O1xuICB9XG4gIGdldEl0ZW1zKCk6IFRbXSB7IHJldHVybiB0aGlzLml0ZW1zOyB9XG4gIGdldEl0ZW1UZXh0KGl0ZW06IFQpOiBzdHJpbmcgeyByZXR1cm4gdGhpcy5sYWJlbChpdGVtKTsgfVxuICBvbkNob29zZUl0ZW0oaXRlbTogVCk6IHZvaWQgeyB0aGlzLmRvbmUoaXRlbSk7IH1cbn1cblxuY29uc3QgbGF0ZXN0ID0gKGZpbGVzOiBURmlsZVtdKTogVEZpbGVbXSA9PiBmaWxlcy5zb3J0KChhLCBiKSA9PiBiLnN0YXQubXRpbWUgLSBhLnN0YXQubXRpbWUpO1xuXG5leHBvcnQgZnVuY3Rpb24gcGlja05vdGUoYXBwOiBBcHAsIGRvbmU6IChmaWxlOiBURmlsZSkgPT4gdm9pZCk6IHZvaWQge1xuICBuZXcgUGljayhhcHAsIGxhdGVzdChhcHAudmF1bHQuZ2V0TWFya2Rvd25GaWxlcygpKSwgKGYpID0+IGYucGF0aC5yZXBsYWNlKC9cXC5tZCQvLCAnJyksIGRvbmUsICdXaGljaCBub3RlPycsICdObyBub3RlIGhhcyB0aGF0IG5hbWUuJykub3BlbigpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcGlja1BpY3R1cmUoYXBwOiBBcHAsIGRvbmU6IChmaWxlOiBURmlsZSkgPT4gdm9pZCk6IHZvaWQge1xuICBjb25zdCBwaWN0dXJlcyA9IGFwcC52YXVsdC5nZXRGaWxlcygpLmZpbHRlcigoZikgPT4gSU1BR0VTLmluY2x1ZGVzKGYuZXh0ZW5zaW9uLnRvTG93ZXJDYXNlKCkpKTtcbiAgbmV3IFBpY2soYXBwLCBsYXRlc3QocGljdHVyZXMpLCAoZikgPT4gZi5wYXRoLCBkb25lLCAnV2hpY2ggcGljdHVyZT8nLCAnVGhpcyBwcm9qZWN0IGhhcyBubyBwaWN0dXJlIHdpdGggdGhhdCBuYW1lLicpLm9wZW4oKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBpY2tBcHAoYXBwOiBBcHAsIGRvbmU6IChpZDogc3RyaW5nKSA9PiB2b2lkKTogdm9pZCB7XG4gIG5ldyBQaWNrKGFwcCwgYXBwcygpLCAoYSkgPT4gYS5uYW1lLCAoYSkgPT4gZG9uZShhLmlkKSwgJ1doaWNoIGFwcD8nLCAnVGhpcyBwcm9qZWN0IGhhcyBubyBhcHAgd2l0aCB0aGF0IG5hbWUuJykub3BlbigpO1xufVxuXG4vKiogQSBwaWN0dXJlJ3Mgb3duIHNoYXBlLCBhdCBhIHdpZHRoIHRoYXQgc3VpdHMgYSBjYXJkLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHBpY3R1cmVTaXplKGFwcDogQXBwLCBmaWxlOiBURmlsZSk6IFByb21pc2U8eyB3aWR0aDogbnVtYmVyOyBoZWlnaHQ6IG51bWJlciB9PiB7XG4gIGNvbnN0IGltZyA9IG5ldyBJbWFnZSgpO1xuICBpbWcuc3JjID0gYXBwLnZhdWx0LmdldFJlc291cmNlUGF0aChmaWxlKTtcbiAgYXdhaXQgaW1nLmRlY29kZSgpLmNhdGNoKCgpID0+IHt9KTtcbiAgY29uc3QgW3csIGhdID0gW2ltZy5uYXR1cmFsV2lkdGggfHwgNCwgaW1nLm5hdHVyYWxIZWlnaHQgfHwgM107XG4gIGNvbnN0IGsgPSBNYXRoLm1pbigzNjAgLyB3LCA0ODAgLyBoKTtcbiAgcmV0dXJuIHsgd2lkdGg6IE1hdGgubWF4KDgwLCBNYXRoLnJvdW5kKHcgKiBrKSksIGhlaWdodDogTWF0aC5tYXgoNjAsIE1hdGgucm91bmQoaCAqIGspKSB9O1xufVxuIiwgIi8vIFRoZSBwcm9qZWN0J3MgYXBwcywgYXMgSGVsZW5pdGUncyBhcHAgaG9zdCBsaXN0cyB0aGVtLiBBbGwgb2YgaXQgaXMgYWJzZW50IHdoZW4gdGhlIGhvc3QgaXMgb2ZmLlxuaW50ZXJmYWNlIEFwcFJvdyB7IGlkOiBzdHJpbmc7IG5hbWU6IHN0cmluZzsgaWNvbjogc3RyaW5nIH1cbmludGVyZmFjZSBBcHBzQXBpIHtcbiAgbGlzdCgpOiBBcHBSb3dbXTtcbiAgb3BlbihpZDogc3RyaW5nLCBvPzogeyBuZXdUYWI/OiBib29sZWFuIH0pOiBQcm9taXNlPGJvb2xlYW4+O1xuICBvbkNoYW5nZShjYjogKCkgPT4gdm9pZCk6ICgpID0+IHZvaWQ7XG59XG5cbmNvbnN0IGFwaSA9ICgpOiBBcHBzQXBpIHwgdW5kZWZpbmVkID0+ICh3aW5kb3cgYXMgdW5rbm93biBhcyB7IGhlbGVuaXRlPzogeyBhcHBzPzogQXBwc0FwaSB9IH0pLmhlbGVuaXRlPy5hcHBzO1xuXG5leHBvcnQgY29uc3QgYXBwcyA9ICgpOiBBcHBSb3dbXSA9PiBbLi4uKGFwaSgpPy5saXN0KCkgPz8gW10pXS5zb3J0KChhLCBiKSA9PiBhLm5hbWUubG9jYWxlQ29tcGFyZShiLm5hbWUpKTtcbmV4cG9ydCBjb25zdCBhcHBOYW1lID0gKGlkOiBzdHJpbmcpOiBzdHJpbmcgPT4gYXBpKCk/Lmxpc3QoKS5maW5kKChhKSA9PiBhLmlkID09PSBpZCk/Lm5hbWUgPz8gaWQ7XG5leHBvcnQgY29uc3Qgb3BlbkFwcCA9IGFzeW5jIChpZDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPiA9PiAoYXdhaXQgYXBpKCk/Lm9wZW4oaWQsIHsgbmV3VGFiOiB0cnVlIH0pKSA/PyBmYWxzZTtcbmV4cG9ydCBjb25zdCBvbkFwcHNDaGFuZ2UgPSAoY2I6ICgpID0+IHZvaWQpOiAoKCkgPT4gdm9pZCkgPT4gYXBpKCk/Lm9uQ2hhbmdlKGNiKSA/PyAoKCkgPT4ge30pO1xuIiwgIi8vIFdyaXRpbmcgaW4gYSB0ZXh0IGNhcmQ6IGl0cyBtYXJrZG93biBpbiBhIGJveCBvdmVyIHRoZSBjYXJkLiBFdmVyeSBrZXkgZ29lcyB0byB0aGUgY2FudmFzIGF0IG9uY2UsIHNvIGEgc2F2ZSBvciBhXG4vLyBjaGFuZ2UgZnJvbSBlbHNld2hlcmUgbmV2ZXIgd2FpdHMgZm9yIHRoZSBib3ggdG8gY2xvc2UuXG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcblxuZXhwb3J0IGludGVyZmFjZSBFZGl0b3Ige1xuICByZWFkb25seSBpZDogc3RyaW5nO1xuICAvKiogVGhlIHRleHQgd2hlbiB0aGUgYm94IHdhcyBvcGVuZWQsIG9yIGFzIGxhc3QgdGFrZW4gaW4gZnJvbSBlbHNld2hlcmUgYmVmb3JlIGFueXRoaW5nIHdhcyB0eXBlZC4gKi9cbiAgYmVmb3JlOiBzdHJpbmc7XG4gIHNldFRleHQodmFsdWU6IHN0cmluZyk6IHZvaWQ7XG4gIGNsb3NlKCk6IHZvaWQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBvcGVuRWRpdG9yKGZhY2U6IEhUTUxFbGVtZW50LCBpZDogc3RyaW5nLCBiZWZvcmU6IHN0cmluZywgb246IHsgdHlwZSh2YWx1ZTogc3RyaW5nKTogdm9pZDsgZG9uZSgpOiB2b2lkIH0pOiBFZGl0b3Ige1xuICBjb25zdCBib3ggPSB1aS50ZXh0SW5wdXQoZmFjZSwgeyBtdWx0aWxpbmU6IHRydWUsIHZhbHVlOiBiZWZvcmUsIGxhYmVsOiAnVGV4dCBvZiB0aGUgY2FyZCcsIHBsYWNlaG9sZGVyOiAnV3JpdGUgaW4gbWFya2Rvd24nLCBvbklucHV0OiBvbi50eXBlIH0pO1xuICBib3guYWRkQ2xhc3MoJ2hjYW52YXMtZWRpdG9yJyk7XG4gIGZhY2UuYWRkQ2xhc3MoJ2lzLWVkaXRpbmcnKTtcbiAgbGV0IG9wZW4gPSB0cnVlO1xuICBjb25zdCBjbG9zZSA9ICgpOiB2b2lkID0+IHtcbiAgICBpZiAoIW9wZW4pIHJldHVybjtcbiAgICBvcGVuID0gZmFsc2U7XG4gICAgZmFjZS5yZW1vdmVDbGFzcygnaXMtZWRpdGluZycpO1xuICAgIGJveC5yZW1vdmUoKTtcbiAgICBvbi5kb25lKCk7XG4gIH07XG4gIGJveC5hZGRFdmVudExpc3RlbmVyKCdibHVyJywgY2xvc2UpO1xuICBib3guYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICBpZiAoZS5rZXkgIT09ICdFc2NhcGUnICYmICEoZS5rZXkgPT09ICdFbnRlcicgJiYgKGUubWV0YUtleSB8fCBlLmN0cmxLZXkpKSkgcmV0dXJuO1xuICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICBjbG9zZSgpO1xuICB9KTtcbiAgYm94LmZvY3VzKHsgcHJldmVudFNjcm9sbDogdHJ1ZSB9KTtcbiAgYm94LnNldFNlbGVjdGlvblJhbmdlKGJlZm9yZS5sZW5ndGgsIGJlZm9yZS5sZW5ndGgpO1xuICByZXR1cm4ge1xuICAgIGlkLFxuICAgIGJlZm9yZSxcbiAgICBzZXRUZXh0KHZhbHVlKSB7XG4gICAgICBjb25zdCBhdCA9IGJveC5zZWxlY3Rpb25TdGFydDtcbiAgICAgIGJveC52YWx1ZSA9IHZhbHVlO1xuICAgICAgYm94LnNldFNlbGVjdGlvblJhbmdlKE1hdGgubWluKGF0LCB2YWx1ZS5sZW5ndGgpLCBNYXRoLm1pbihhdCwgdmFsdWUubGVuZ3RoKSk7XG4gICAgfSxcbiAgICBjbG9zZSxcbiAgfTtcbn1cbiIsICIvLyBXaGF0IHRoZSBwb2ludGVyLCB0aGUgdHJhY2twYWQgYW5kIGEgZHJhZyBmcm9tIGVsc2V3aGVyZSBkbyB0byB0aGUgY2FudmFzLlxuaW1wb3J0IHsgQ29tcG9uZW50IH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHR5cGUgeyBTaWRlIH0gZnJvbSAnLi9mb3JtYXQnO1xuaW1wb3J0IHsgbmVhcmVzdFNpZGUsIHJlc2l6ZSwgdHlwZSBDYW1lcmEsIHR5cGUgUG9pbnQsIHR5cGUgUmVjdCB9IGZyb20gJy4vZ2VvbWV0cnknO1xuaW1wb3J0IHsgZmFjZU9mLCB0eXBlIFN1cmZhY2UgfSBmcm9tICcuL3N1cmZhY2UnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFRhcmdldCB7XG4gIGNhbWVyYSgpOiBDYW1lcmE7XG4gIC8qKiBXaGVyZSBhIHBvaW50IG9mIHRoZSB3aW5kb3cgbGllcyBvbiB0aGUgY2FudmFzLiAqL1xuICBwb2ludChlOiB7IGNsaWVudFg6IG51bWJlcjsgY2xpZW50WTogbnVtYmVyIH0pOiBQb2ludDtcbiAgcmVjdChpZDogc3RyaW5nKTogUmVjdCB8IG51bGw7XG4gIGNhbkVkaXQoKTogYm9vbGVhbjtcbiAgcGFuKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpOiB2b2lkO1xuICB6b29tKGF0OiBQb2ludCwgYnk6IG51bWJlcik6IHZvaWQ7XG4gIHNlbGVjdChpZDogc3RyaW5nIHwgbnVsbCk6IHZvaWQ7XG4gIC8qKiBDYXJkcyB3ZXJlIHBpY2tlZCB1cDsgYG1vdmVgIGZvbGxvd3MsIHRoZW4gYGRyb3BgLCB3aGljaCBwdXRzIHRoZW0gYmFjayB3aGVuIGl0IGlzIHRvbGQgdG8uICovXG4gIGdyYWIoaWQ6IHN0cmluZywgZWRnZXM6IHN0cmluZyB8IG51bGwpOiBzdHJpbmdbXTtcbiAgbW92ZShwbGFjZXM6IE1hcDxzdHJpbmcsIFBhcnRpYWw8UmVjdD4+KTogdm9pZDtcbiAgZHJvcChjYW5jZWxsZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICBqb2luKGZyb206IHsgaWQ6IHN0cmluZzsgc2lkZTogU2lkZSB9LCB0bzogeyBpZDogc3RyaW5nOyBzaWRlOiBTaWRlIH0pOiB2b2lkO1xuICAvKiogQSBkb3VibGUgY2xpY2s6IG9uIHRoZSBjYXJkJ3MgdG9wLCBvciBpbnNpZGUgaXQuICovXG4gIG9wZW4oaWQ6IHN0cmluZywgaW5zaWRlOiBib29sZWFuKTogdm9pZDtcbiAgZHJvcEZpbGVzKGU6IERyYWdFdmVudCwgYXQ6IFBvaW50KTogdm9pZDtcbiAgbWVudShlOiBNb3VzZUV2ZW50LCBpZDogc3RyaW5nIHwgbnVsbCk6IHZvaWQ7XG59XG5cbi8qKiBQb2ludGVyIHRyYXZlbCwgaW4gcGl4ZWxzLCB0aGF0IG1ha2VzIGEgcHJlc3MgYSBkcmFnLiAqL1xuY29uc3QgVFJBVkVMID0gMztcbi8qKiBXaGVlbCBldmVudHMgY2xvc2VyIHRvZ2V0aGVyIHRoYW4gdGhpcyBhcmUgb25lIGdlc3R1cmUuICovXG5jb25zdCBHRVNUVVJFID0gMTgwO1xuXG5pbnRlcmZhY2UgUHJlc3Mge1xuICBtb3ZlKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQ7XG4gIGVuZChjYW5jZWxsZWQ6IGJvb2xlYW4pOiB2b2lkO1xufVxuXG5leHBvcnQgY2xhc3MgR2VzdHVyZXMgZXh0ZW5kcyBDb21wb25lbnQge1xuICBwcml2YXRlIHByZXNzOiBQcmVzcyB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHdoZWVsRW5kID0gMDtcbiAgcHJpdmF0ZSB3aGVlbGluZzogJ2NhbnZhcycgfCAnY2FyZCcgfCBudWxsID0gbnVsbDtcblxuICBjb25zdHJ1Y3Rvcihwcml2YXRlIHN1cmZhY2U6IFN1cmZhY2UsIHByaXZhdGUgdG86IFRhcmdldCkge1xuICAgIHN1cGVyKCk7XG4gIH1cblxuICBvbmxvYWQoKTogdm9pZCB7XG4gICAgY29uc3QgZWwgPSB0aGlzLnN1cmZhY2UuZWw7XG4gICAgdGhpcy5yZWdpc3RlckRvbUV2ZW50KGVsLCAncG9pbnRlcmRvd24nLCAoZSkgPT4gdGhpcy5kb3duKGUpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRG9tRXZlbnQoZWwsICdwb2ludGVybW92ZScsIChlKSA9PiB0aGlzLnByZXNzPy5tb3ZlKGUpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRG9tRXZlbnQoZWwsICdwb2ludGVydXAnLCAoKSA9PiB0aGlzLmZpbmlzaChmYWxzZSkpO1xuICAgIHRoaXMucmVnaXN0ZXJEb21FdmVudChlbCwgJ3BvaW50ZXJjYW5jZWwnLCAoKSA9PiB0aGlzLmZpbmlzaCh0cnVlKSk7XG4gICAgdGhpcy5yZWdpc3RlckRvbUV2ZW50KGVsLCAnZGJsY2xpY2snLCAoZSkgPT4gdGhpcy50d2ljZShlKSk7XG4gICAgdGhpcy5yZWdpc3RlckRvbUV2ZW50KGVsLCAnY29udGV4dG1lbnUnLCAoZSkgPT4gdGhpcy5tZW51KGUpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRG9tRXZlbnQoZWwsICd3aGVlbCcsIChlKSA9PiB0aGlzLndoZWVsKGUpLCB7IHBhc3NpdmU6IGZhbHNlIH0pO1xuICAgIC8vIEEgZHJhZyBmcm9tIHRoZSBmaWxlIGxpc3QgY3Jvc3NlcyBhcHAgY2FyZHMgb24gaXRzIHdheTogZnJvbSBpdHMgc3RhcnQsIHRoZWlyIGZyYW1lcyBsZXQgaXQgdGhyb3VnaC5cbiAgICBjb25zdCBkb2MgPSBlbC5vd25lckRvY3VtZW50O1xuICAgIHRoaXMucmVnaXN0ZXJEb21FdmVudChkb2MsICdkcmFnc3RhcnQnLCAoKSA9PiB0aGlzLnRocm91Z2goJ2lzLWRyb3BwaW5nJywgdHJ1ZSksIHRydWUpO1xuICAgIHRoaXMucmVnaXN0ZXJEb21FdmVudChkb2MsICdkcmFnZW5kJywgKCkgPT4gdGhpcy50aHJvdWdoKCdpcy1kcm9wcGluZycsIGZhbHNlKSwgdHJ1ZSk7XG4gICAgdGhpcy5yZWdpc3RlckRvbUV2ZW50KGRvYywgJ2Ryb3AnLCAoKSA9PiB0aGlzLnRocm91Z2goJ2lzLWRyb3BwaW5nJywgZmFsc2UpLCB0cnVlKTtcbiAgICB0aGlzLnJlZ2lzdGVyRG9tRXZlbnQoZWwsICdkcmFnb3ZlcicsIChlKSA9PiB7XG4gICAgICBpZiAoIXRoaXMudG8uY2FuRWRpdCgpIHx8IChlLnRhcmdldCBhcyBIVE1MRWxlbWVudCkuY2xvc2VzdCgndGV4dGFyZWEnKSkgcmV0dXJuO1xuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgaWYgKGUuZGF0YVRyYW5zZmVyKSBlLmRhdGFUcmFuc2Zlci5kcm9wRWZmZWN0ID0gZS5kYXRhVHJhbnNmZXIuZWZmZWN0QWxsb3dlZCA9PT0gJ21vdmUnID8gJ21vdmUnIDogJ2NvcHknO1xuICAgIH0pO1xuICAgIHRoaXMucmVnaXN0ZXJEb21FdmVudChlbCwgJ2Ryb3AnLCAoZSkgPT4ge1xuICAgICAgaWYgKCF0aGlzLnRvLmNhbkVkaXQoKSB8fCAoZS50YXJnZXQgYXMgSFRNTEVsZW1lbnQpLmNsb3Nlc3QoJ3RleHRhcmVhJykpIHJldHVybjtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHRoaXMudG8uZHJvcEZpbGVzKGUsIHRoaXMudG8ucG9pbnQoZSkpO1xuICAgIH0pO1xuICB9XG5cbiAgb251bmxvYWQoKTogdm9pZCB7XG4gICAgdGhpcy5maW5pc2godHJ1ZSk7XG4gICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLndoZWVsRW5kKTtcbiAgfVxuXG4gIC8qKiBFbmRzIGEgZHJhZyBhbmQgcHV0cyBldmVyeXRoaW5nIGJhY2suIFdoZXRoZXIgdGhlcmUgd2FzIG9uZS4gKi9cbiAgY2FuY2VsKCk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IHdhcyA9ICEhdGhpcy5wcmVzcztcbiAgICB0aGlzLmZpbmlzaCh0cnVlKTtcbiAgICByZXR1cm4gd2FzO1xuICB9XG5cbiAgLyoqIFdoaWxlIHNvbWV0aGluZyBtb3ZlcywgdGhlIGZyYW1lcyBvZiBhcHBzIGxldCB0aGUgcG9pbnRlciB0aHJvdWdoLCBvciBhIGRyYWcgb3ZlciBvbmUgd291bGQgbG9zZSBpdC4gKi9cbiAgcHJpdmF0ZSB0aHJvdWdoKGNsczogc3RyaW5nLCBvbjogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMuc3VyZmFjZS5lbC50b2dnbGVDbGFzcyhjbHMsIG9uKTtcbiAgfVxuXG4gIHByaXZhdGUgZmluaXNoKGNhbmNlbGxlZDogYm9vbGVhbik6IHZvaWQge1xuICAgIGNvbnN0IHByZXNzID0gdGhpcy5wcmVzcztcbiAgICBpZiAoIXByZXNzKSByZXR1cm47XG4gICAgdGhpcy5wcmVzcyA9IG51bGw7XG4gICAgdGhpcy50aHJvdWdoKCdpcy1idXN5JywgZmFsc2UpO1xuICAgIHByZXNzLmVuZChjYW5jZWxsZWQpO1xuICB9XG5cbiAgcHJpdmF0ZSBkb3duKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnByZXNzIHx8IChlLmJ1dHRvbiAhPT0gMCAmJiBlLmJ1dHRvbiAhPT0gMSkpIHJldHVybjtcbiAgICBjb25zdCBhdCA9IGUudGFyZ2V0IGFzIEhUTUxFbGVtZW50O1xuICAgIGNvbnN0IGNhcmRFbCA9IGF0LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1jYXJkXScpO1xuICAgIGNvbnN0IGlkID0gY2FyZEVsPy5kYXRhc2V0LmNhcmQgPz8gbnVsbDtcbiAgICBjb25zdCBncmlwID0gYXQuY2xvc2VzdDxIVE1MRWxlbWVudD4oJ1tkYXRhLWdyaXBdJyk7XG4gICAgY29uc3QgbGluZSA9IGF0LmNsb3Nlc3Q8SFRNTEVsZW1lbnQgfCBTVkdFbGVtZW50PignW2RhdGEtbGluZV0nKT8uZGF0YXNldC5saW5lO1xuICAgIGlmIChlLmJ1dHRvbiA9PT0gMCkge1xuICAgICAgdGhpcy50by5zZWxlY3QoaWQgPz8gbGluZSA/PyBudWxsKTtcbiAgICAgIC8vIFRoZSBpbnNpZGUgb2YgYSBjYXJkIGlzIGxpdmU6IHRoZSBwcmVzcyBiZWxvbmdzIHRvIHdoYXQgaXMgdGhlcmUuXG4gICAgICBpZiAoYXQuY2xvc2VzdCgnLmhjYW52YXMtYm9keScpICYmICFjYXJkRWw/Lmhhc0NsYXNzKCdoY2FudmFzLWdyb3VwJykpIHJldHVybjtcbiAgICAgIGlmIChsaW5lKSByZXR1cm47XG4gICAgfVxuICAgIGlmIChlLmJ1dHRvbiA9PT0gMSB8fCAhaWQgfHwgIWdyaXApIHRoaXMucHJlc3MgPSB0aGlzLnBhbm5pbmcoZSk7XG4gICAgZWxzZSBpZiAoIXRoaXMudG8uY2FuRWRpdCgpKSByZXR1cm47XG4gICAgZWxzZSBpZiAoZ3JpcC5kYXRhc2V0LmdyaXAgPT09ICdsaW5lJykgdGhpcy5wcmVzcyA9IHRoaXMucHVsbGluZyhpZCwgZ3JpcC5kYXRhc2V0LnNpZGUgYXMgU2lkZSk7XG4gICAgZWxzZSB0aGlzLnByZXNzID0gdGhpcy5tb3ZpbmcoZSwgaWQsIGdyaXAuZGF0YXNldC5ncmlwISk7XG4gICAgaWYgKCF0aGlzLnByZXNzKSByZXR1cm47XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIHRoaXMuc3VyZmFjZS5lbC5mb2N1cyh7IHByZXZlbnRTY3JvbGw6IHRydWUgfSk7XG4gICAgdGhpcy5zdXJmYWNlLmVsLnNldFBvaW50ZXJDYXB0dXJlKGUucG9pbnRlcklkKTtcbiAgICB0aGlzLnRocm91Z2goJ2lzLWJ1c3knLCB0cnVlKTtcbiAgfVxuXG4gIHByaXZhdGUgcGFubmluZyhlOiBQb2ludGVyRXZlbnQpOiBQcmVzcyB7XG4gICAgbGV0IGxhc3QgPSB7IHg6IGUuY2xpZW50WCwgeTogZS5jbGllbnRZIH07XG4gICAgcmV0dXJuIHtcbiAgICAgIG1vdmU6IChtKSA9PiB7XG4gICAgICAgIHRoaXMudG8ucGFuKG0uY2xpZW50WCAtIGxhc3QueCwgbS5jbGllbnRZIC0gbGFzdC55KTtcbiAgICAgICAgbGFzdCA9IHsgeDogbS5jbGllbnRYLCB5OiBtLmNsaWVudFkgfTtcbiAgICAgIH0sXG4gICAgICBlbmQ6ICgpID0+IHt9LFxuICAgIH07XG4gIH1cblxuICAvKiogTW92ZXMgYSBjYXJkLCBvciBhIGdyb3VwIHdpdGggd2hhdCBsaWVzIGluIGl0LCBvciBwdWxscyBhbiBlZGdlLiAqL1xuICBwcml2YXRlIG1vdmluZyhlOiBQb2ludGVyRXZlbnQsIGlkOiBzdHJpbmcsIGdyaXA6IHN0cmluZyk6IFByZXNzIHwgbnVsbCB7XG4gICAgY29uc3Qgc3RhcnQgPSB0aGlzLnRvLnBvaW50KGUpO1xuICAgIGNvbnN0IHByZXNzID0geyB4OiBlLmNsaWVudFgsIHk6IGUuY2xpZW50WSB9O1xuICAgIGNvbnN0IGVkZ2VzID0gZ3JpcCA9PT0gJ21vdmUnID8gbnVsbCA6IGdyaXA7XG4gICAgbGV0IGZyb206IE1hcDxzdHJpbmcsIFJlY3Q+IHwgbnVsbCA9IG51bGw7XG4gICAgcmV0dXJuIHtcbiAgICAgIG1vdmU6IChtKSA9PiB7XG4gICAgICAgIGlmICghZnJvbSkge1xuICAgICAgICAgIGlmIChNYXRoLmh5cG90KG0uY2xpZW50WCAtIHByZXNzLngsIG0uY2xpZW50WSAtIHByZXNzLnkpIDwgVFJBVkVMKSByZXR1cm47XG4gICAgICAgICAgZnJvbSA9IG5ldyBNYXAodGhpcy50by5ncmFiKGlkLCBlZGdlcykubWFwKChrKSA9PiBbaywgdGhpcy50by5yZWN0KGspIV0pKTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBwID0gdGhpcy50by5wb2ludChtKTtcbiAgICAgICAgY29uc3QgW2R4LCBkeV0gPSBbcC54IC0gc3RhcnQueCwgcC55IC0gc3RhcnQueV07XG4gICAgICAgIHRoaXMudG8ubW92ZShuZXcgTWFwKFsuLi5mcm9tXS5tYXAoKFtrLCByXSkgPT4gW2ssIGVkZ2VzID8gcmVzaXplKHIsIGVkZ2VzLCBkeCwgZHkpIDogeyB4OiBNYXRoLnJvdW5kKHIueCArIGR4KSwgeTogTWF0aC5yb3VuZChyLnkgKyBkeSkgfV0pKSk7XG4gICAgICB9LFxuICAgICAgZW5kOiAoY2FuY2VsbGVkKSA9PiB7XG4gICAgICAgIGlmICghZnJvbSkgcmV0dXJuO1xuICAgICAgICBpZiAoY2FuY2VsbGVkKSB0aGlzLnRvLm1vdmUobmV3IE1hcChbLi4uZnJvbV0ubWFwKChbaywgcl0pID0+IFtrLCB7IHg6IHIueCwgeTogci55LCB3aWR0aDogci53aWR0aCwgaGVpZ2h0OiByLmhlaWdodCB9XSkpKTtcbiAgICAgICAgdGhpcy50by5kcm9wKGNhbmNlbGxlZCk7XG4gICAgICB9LFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIHB1bGxpbmcoaWQ6IHN0cmluZywgc2lkZTogU2lkZSk6IFByZXNzIHtcbiAgICBjb25zdCBmcm9tID0geyBpZCwgc2lkZSB9O1xuICAgIGxldCB0YXJnZXQ6IHsgaWQ6IHN0cmluZzsgc2lkZTogU2lkZSB9IHwgbnVsbCA9IG51bGw7XG4gICAgcmV0dXJuIHtcbiAgICAgIG1vdmU6IChtKSA9PiB7XG4gICAgICAgIGNvbnN0IHAgPSB0aGlzLnRvLnBvaW50KG0pO1xuICAgICAgICBjb25zdCBjYXJkID0gdGhpcy5zdXJmYWNlLmNhcmRBdChwLCBpZCk7XG4gICAgICAgIHRhcmdldCA9IGNhcmQgPyB7IGlkOiBjYXJkLmlkLCBzaWRlOiBuZWFyZXN0U2lkZShmYWNlT2YoY2FyZCksIHApIH0gOiBudWxsO1xuICAgICAgICB0aGlzLnN1cmZhY2UucHVsbChmcm9tLCBwLCB0YXJnZXQpO1xuICAgICAgfSxcbiAgICAgIGVuZDogKGNhbmNlbGxlZCkgPT4ge1xuICAgICAgICB0aGlzLnN1cmZhY2UucHVsbChudWxsKTtcbiAgICAgICAgaWYgKCFjYW5jZWxsZWQgJiYgdGFyZ2V0KSB0aGlzLnRvLmpvaW4oZnJvbSwgdGFyZ2V0KTtcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgdHdpY2UoZTogTW91c2VFdmVudCk6IHZvaWQge1xuICAgIGNvbnN0IGF0ID0gZS50YXJnZXQgYXMgSFRNTEVsZW1lbnQ7XG4gICAgY29uc3QgaWQgPSBhdC5jbG9zZXN0PEhUTUxFbGVtZW50PignW2RhdGEtY2FyZF0nKT8uZGF0YXNldC5jYXJkO1xuICAgIC8vIFR3byBxdWljayBjbGlja3Mgb24gYSBjb250cm9sIG9yIGEgbGluayBpbnNpZGUgYSBjYXJkIGFyZSBmb3IgaXQuXG4gICAgaWYgKGlkICYmICFhdC5jbG9zZXN0KCdhLCBidXR0b24sIGlucHV0LCB0ZXh0YXJlYSwgdmlkZW8sIGF1ZGlvLCAuaGNhbnZhcy1kb3QnKSkgdGhpcy50by5vcGVuKGlkLCAhIWF0LmNsb3Nlc3QoJy5oY2FudmFzLWJvZHknKSk7XG4gIH1cblxuICBwcml2YXRlIG1lbnUoZTogTW91c2VFdmVudCk6IHZvaWQge1xuICAgIGNvbnN0IGF0ID0gZS50YXJnZXQgYXMgSFRNTEVsZW1lbnQ7XG4gICAgaWYgKGF0LmNsb3Nlc3QoJ3RleHRhcmVhLCBhJykpIHJldHVybjtcbiAgICBjb25zdCBpZCA9IGF0LmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KCdbZGF0YS1jYXJkXScpPy5kYXRhc2V0LmNhcmQgPz8gYXQuY2xvc2VzdDxIVE1MRWxlbWVudCB8IFNWR0VsZW1lbnQ+KCdbZGF0YS1saW5lXScpPy5kYXRhc2V0LmxpbmUgPz8gbnVsbDtcbiAgICB0aGlzLnRvLnNlbGVjdChpZCk7XG4gICAgdGhpcy50by5tZW51KGUsIGlkKTtcbiAgfVxuXG4gIHByaXZhdGUgd2hlZWwoZTogV2hlZWxFdmVudCk6IHZvaWQge1xuICAgIC8vIEEgcGluY2ggb24gdGhlIHRyYWNrcGFkIGFycml2ZXMgYXMgYSB3aGVlbCB3aXRoIEN0cmwgaGVsZC5cbiAgICBjb25zdCBwaW5jaCA9IGUuY3RybEtleSB8fCBlLm1ldGFLZXk7XG4gICAgaWYgKCF0aGlzLndoZWVsaW5nKSB0aGlzLndoZWVsaW5nID0gIXBpbmNoICYmIHNjcm9sbHNJbnNpZGUoZSwgdGhpcy5zdXJmYWNlLmVsKSA/ICdjYXJkJyA6ICdjYW52YXMnO1xuICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy53aGVlbEVuZCk7XG4gICAgdGhpcy53aGVlbEVuZCA9IHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIHRoaXMud2hlZWxpbmcgPSBudWxsO1xuICAgICAgdGhpcy50aHJvdWdoKCdpcy13aGVlbGluZycsIGZhbHNlKTtcbiAgICB9LCBHRVNUVVJFKTtcbiAgICBpZiAodGhpcy53aGVlbGluZyA9PT0gJ2NhcmQnICYmICFwaW5jaCkgcmV0dXJuO1xuICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAvLyBBbiBhcHAgdGhhdCBzbGlkZXMgdW5kZXIgdGhlIHBvaW50ZXIgZG9lcyBub3QgdGFrZSBvdmVyIHRoZSBnZXN0dXJlLlxuICAgIHRoaXMudGhyb3VnaCgnaXMtd2hlZWxpbmcnLCB0cnVlKTtcbiAgICBjb25zdCBweCA9IGUuZGVsdGFNb2RlID09PSAxID8gMTYgOiAxO1xuICAgIGlmIChwaW5jaCkge1xuICAgICAgY29uc3QgYm94ID0gdGhpcy5zdXJmYWNlLmVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgdGhpcy50by56b29tKHsgeDogZS5jbGllbnRYIC0gYm94LmxlZnQsIHk6IGUuY2xpZW50WSAtIGJveC50b3AgfSwgTWF0aC5leHAoLU1hdGgubWF4KC02MCwgTWF0aC5taW4oNjAsIGUuZGVsdGFZICogcHgpKSAqIDAuMDEpKTtcbiAgICB9IGVsc2UgaWYgKGUuc2hpZnRLZXkgJiYgIWUuZGVsdGFYKSB0aGlzLnRvLnBhbigtZS5kZWx0YVkgKiBweCwgMCk7XG4gICAgZWxzZSB0aGlzLnRvLnBhbigtZS5kZWx0YVggKiBweCwgLWUuZGVsdGFZICogcHgpO1xuICB9XG59XG5cbi8qKiBXaGV0aGVyIHNvbWV0aGluZyB1bmRlciB0aGUgcG9pbnRlciwgaW5zaWRlIGEgY2FyZCwgc3RpbGwgc2Nyb2xscyB0aGUgd2F5IHRoZSB3aGVlbCB0dXJucy4gKi9cbmZ1bmN0aW9uIHNjcm9sbHNJbnNpZGUoZTogV2hlZWxFdmVudCwgZW5kOiBIVE1MRWxlbWVudCk6IGJvb2xlYW4ge1xuICBmb3IgKGxldCBlbCA9IGUudGFyZ2V0IGFzIEhUTUxFbGVtZW50IHwgbnVsbDsgZWwgJiYgZWwgIT09IGVuZDsgZWwgPSBlbC5wYXJlbnRFbGVtZW50KSB7XG4gICAgaWYgKCEoZWwgaW5zdGFuY2VvZiBIVE1MRWxlbWVudCkpIGNvbnRpbnVlO1xuICAgIGNvbnN0IHN0eWxlID0gZ2V0Q29tcHV0ZWRTdHlsZShlbCk7XG4gICAgY29uc3QgZG93biA9IE1hdGguYWJzKGUuZGVsdGFZKSA+PSBNYXRoLmFicyhlLmRlbHRhWCk7XG4gICAgaWYgKCEvKGF1dG98c2Nyb2xsKS8udGVzdChkb3duID8gc3R5bGUub3ZlcmZsb3dZIDogc3R5bGUub3ZlcmZsb3dYKSkgY29udGludWU7XG4gICAgY29uc3QgW2F0LCByb29tXSA9IGRvd24gPyBbZWwuc2Nyb2xsVG9wLCBlbC5zY3JvbGxIZWlnaHQgLSBlbC5jbGllbnRIZWlnaHRdIDogW2VsLnNjcm9sbExlZnQsIGVsLnNjcm9sbFdpZHRoIC0gZWwuY2xpZW50V2lkdGhdO1xuICAgIGlmIChyb29tID4gMSAmJiAoKGRvd24gPyBlLmRlbHRhWSA6IGUuZGVsdGFYKSA8IDAgPyBhdCA+IDAgOiBhdCA8IHJvb20gLSAxKSkgcmV0dXJuIHRydWU7XG4gIH1cbiAgcmV0dXJuIGZhbHNlO1xufVxuIiwgIi8vIFRoZSBkcmF3biBjYW52YXM6IGNhcmRzLCBncm91cHMgYW5kIGxpbmVzIGluIHRoZSBwYWdlLiBJdCBpcyB0b2xkIHdoYXQgdG8gZHJhdyBhbmQga2VlcHMgdGhlIHBhZ2UgdGhlIHNhbWUgYXMgdGhhdCxcbi8vIGNoYW5naW5nIG9ubHkgd2hhdCBkaWZmZXJzLiBXaGF0IHRoZSBwb2ludGVyIGRvZXMgdG8gaXQgaXMgaW4gZ2VzdHVyZXMudHMuXG5pbXBvcnQgeyBDb21wb25lbnQsIHNldEljb24sIHNldFRvb2x0aXAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBCb2R5LCB0eXBlIEJvZHlIb3N0IH0gZnJvbSAnLi9ib2R5JztcbmltcG9ydCB7IGNhcmRzLCBsaW5lcywgdGV4dCwgdHlwZSBDYXJkLCB0eXBlIERvYywgdHlwZSBMaW5lLCB0eXBlIFNpZGUgfSBmcm9tICcuL2Zvcm1hdCc7XG5pbXBvcnQgeyBTSURFUywgYXJyb3csIGN1cnZlLCBncm93biwgbWlkZGxlLCBuZWFyZXN0U2lkZSwgb3ZlcmxhcHMsIHBhdGhPZiwgc2Vlbiwgc2lkZVBvaW50LCB0eXBlIENhbWVyYSwgdHlwZSBDdXJ2ZSwgdHlwZSBQb2ludCwgdHlwZSBSZWN0LCB0eXBlIFNpemUgfSBmcm9tICcuL2dlb21ldHJ5JztcbmltcG9ydCB7IElDT05TLCBjb2xvdXJPZiwgY29udGVudEtleSwgbmFtZU9mLCBzaG93c09mIH0gZnJvbSAnLi9raW5kcyc7XG5cbi8qKiBUaGUgdG9wIG9mIGEgY2FyZCwgYnkgd2hpY2ggaXQgaXMgbW92ZWQuIEl0IGxpZXMgYWJvdmUgdGhlIGNhcmQncyBvd24gYm94LCB3aGVyZSBPYnNpZGlhbiBwdXRzIGEgY2FyZCdzIG5hbWUsIHNvIHRoZSBpbnNpZGUgaXMgYXMgbGFyZ2UgYXMgaXQgaXMgdGhlcmUuICovXG5leHBvcnQgY29uc3QgSEVBRCA9IDI2O1xuLyoqIENhcmRzIHRoaXMgbmVhciB0aGUgZWRnZSBvZiB0aGUgdGFiIGFyZSBkcmF3biBhbHJlYWR5LiAqL1xuY29uc3QgTkVBUiA9IDIwMDtcbi8qKiBBIGNhcmQgb3V0IG9mIHNpZ2h0IHRoaXMgbG9uZyBpcyBzdG9wcGVkOiBwYXNzaW5nIGJ5IGRvZXMgbm90IHJlc3RhcnQgYW4gYXBwLiAqL1xuY29uc3QgTElOR0VSID0gMTUwMDtcblxuY29uc3QgU1ZHID0gJ2h0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnJztcbmNvbnN0IEVER0VTID0gWyduJywgJ2UnLCAncycsICd3JywgJ25lJywgJ3NlJywgJ3N3JywgJ253J107XG5cbi8qKiBBIGNhcmQgd2l0aCBpdHMgdG9wOyBhIGdyb3VwIGhhcyBub25lLiAqL1xuZXhwb3J0IGNvbnN0IGZhY2VPZiA9IChjOiBDYXJkKTogUmVjdCA9PiAoYy50eXBlID09PSAnZ3JvdXAnID8gYyA6IHsgeDogYy54LCB5OiBjLnkgLSBIRUFELCB3aWR0aDogYy53aWR0aCwgaGVpZ2h0OiBjLmhlaWdodCArIEhFQUQgfSk7XG5cbmludGVyZmFjZSBEcmF3biB7XG4gIGVsOiBIVE1MRWxlbWVudDtcbiAgaGVhZDogSFRNTEVsZW1lbnQ7XG4gIGljb246IEhUTUxFbGVtZW50O1xuICBuYW1lOiBIVE1MRWxlbWVudDtcbiAgYm9keTogSFRNTEVsZW1lbnQ7XG4gIGNhcmQ6IENhcmQ7XG4gIGtleTogc3RyaW5nO1xuICBzaG93bjogQm9keSB8IG51bGw7XG4gIGdvbmU6IG51bWJlcjtcbn1cbmludGVyZmFjZSBEcmF3bkxpbmUgeyBnOiBTVkdHRWxlbWVudDsgaGl0OiBTVkdQYXRoRWxlbWVudDsgcGF0aDogU1ZHUGF0aEVsZW1lbnQ7IGhlYWRzOiBTVkdQYXRoRWxlbWVudDsgbGFiZWw6IEhUTUxFbGVtZW50IHwgbnVsbCB9XG5cbmV4cG9ydCBpbnRlcmZhY2UgU3VyZmFjZUhvc3QgZXh0ZW5kcyBCb2R5SG9zdCB7XG4gIGFwcE5hbWUoaWQ6IHN0cmluZyk6IHN0cmluZztcbiAgLyoqIENhcmRzIHRoYXQgc3RheSBkcmF3biB3aGVyZXZlciB0aGV5IGFyZTogaW4gdGhlIGhhbmQsIG9yIGJlaW5nIHdyaXR0ZW4gaW4uICovXG4gIGlzSGVsZChpZDogc3RyaW5nKTogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGNsYXNzIFN1cmZhY2UgZXh0ZW5kcyBDb21wb25lbnQge1xuICByZWFkb25seSBlbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgd29ybGQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHN2ZzogU1ZHU1ZHRWxlbWVudDtcbiAgcHJpdmF0ZSBwdWxsZWQ6IFNWR1BhdGhFbGVtZW50O1xuICBwcml2YXRlIGRyYXduID0gbmV3IE1hcDxzdHJpbmcsIERyYXduPigpO1xuICBwcml2YXRlIHdpcmVzID0gbmV3IE1hcDxzdHJpbmcsIERyYXduTGluZT4oKTtcbiAgcHJpdmF0ZSBkb2M6IERvYyB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGNhbWVyYTogQ2FtZXJhID0geyB4OiAwLCB5OiAwLCB6b29tOiAxIH07XG5cbiAgY29uc3RydWN0b3IocGFyZW50OiBIVE1MRWxlbWVudCwgcHJpdmF0ZSBob3N0OiBTdXJmYWNlSG9zdCkge1xuICAgIHN1cGVyKCk7XG4gICAgdGhpcy5lbCA9IHBhcmVudC5jcmVhdGVEaXYoeyBjbHM6ICdoY2FudmFzLXN1cmZhY2UnLCBhdHRyOiB7IHRhYmluZGV4OiAnMCcsIHJvbGU6ICdncm91cCcsICdhcmlhLWxhYmVsJzogJ0NhbnZhcycgfSB9KTtcbiAgICB0aGlzLndvcmxkID0gdGhpcy5lbC5jcmVhdGVEaXYoeyBjbHM6ICdoY2FudmFzLXdvcmxkJyB9KTtcbiAgICB0aGlzLnN2ZyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnROUyhTVkcsICdzdmcnKTtcbiAgICB0aGlzLnN2Zy5jbGFzc0xpc3QuYWRkKCdoY2FudmFzLWxpbmVzJyk7XG4gICAgdGhpcy5wdWxsZWQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50TlMoU1ZHLCAncGF0aCcpO1xuICAgIHRoaXMucHVsbGVkLmNsYXNzTGlzdC5hZGQoJ2hjYW52YXMtcHVsbGVkJyk7XG4gICAgdGhpcy5zdmcuYXBwZW5kKHRoaXMucHVsbGVkKTtcbiAgICB0aGlzLndvcmxkLmFwcGVuZCh0aGlzLnN2Zyk7XG4gIH1cblxuICBvbnVubG9hZCgpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IGQgb2YgdGhpcy5kcmF3bi52YWx1ZXMoKSkgd2luZG93LmNsZWFyVGltZW91dChkLmdvbmUpO1xuICAgIHRoaXMuZWwucmVtb3ZlKCk7XG4gIH1cblxuICBzaXplKCk6IFNpemUge1xuICAgIHJldHVybiB7IHdpZHRoOiB0aGlzLmVsLmNsaWVudFdpZHRoLCBoZWlnaHQ6IHRoaXMuZWwuY2xpZW50SGVpZ2h0IH07XG4gIH1cblxuICBib2R5T2YoaWQ6IHN0cmluZyk6IEhUTUxFbGVtZW50IHwgbnVsbCB7XG4gICAgcmV0dXJuIHRoaXMuZHJhd24uZ2V0KGlkKT8uYm9keSA/PyBudWxsO1xuICB9XG5cbiAgbG9vayhjYW1lcmE6IENhbWVyYSk6IHZvaWQge1xuICAgIHRoaXMuY2FtZXJhID0gY2FtZXJhO1xuICAgIHRoaXMuZWwuc3R5bGUuc2V0UHJvcGVydHkoJy0taGNhbnZhcy16b29tJywgU3RyaW5nKGNhbWVyYS56b29tKSk7XG4gICAgdGhpcy5lbC5zdHlsZS5zZXRQcm9wZXJ0eSgnLS1oY2FudmFzLXgnLCBgJHtjYW1lcmEueH1weGApO1xuICAgIHRoaXMuZWwuc3R5bGUuc2V0UHJvcGVydHkoJy0taGNhbnZhcy15JywgYCR7Y2FtZXJhLnl9cHhgKTtcbiAgICB0aGlzLmN1bGwoKTtcbiAgfVxuXG4gIGRyYXcoZG9jOiBEb2MsIHNlbGVjdGVkOiBzdHJpbmcgfCBudWxsKTogdm9pZCB7XG4gICAgdGhpcy5kb2MgPSBkb2M7XG4gICAgY29uc3QgYWxsID0gY2FyZHMoZG9jKTtcbiAgICBjb25zdCBpZHMgPSBuZXcgU2V0KGFsbC5tYXAoKGMpID0+IGMuaWQpKTtcbiAgICBmb3IgKGNvbnN0IFtpZCwgZF0gb2YgdGhpcy5kcmF3bikgaWYgKCFpZHMuaGFzKGlkKSkgdGhpcy5kcm9wKGlkLCBkKTtcbiAgICBhbGwuZm9yRWFjaCgoY2FyZCwgaSkgPT4gdGhpcy5kcmF3Q2FyZChjYXJkLCBjYXJkLnR5cGUgPT09ICdncm91cCcgPyBpIDogYWxsLmxlbmd0aCArIDEgKyBpLCBjYXJkLmlkID09PSBzZWxlY3RlZCkpO1xuICAgIHRoaXMuc3ZnLnN0eWxlLnpJbmRleCA9IFN0cmluZyhhbGwubGVuZ3RoKTtcbiAgICB0aGlzLmRyYXdMaW5lcyhkb2MsIG5ldyBNYXAoYWxsLm1hcCgoYykgPT4gW2MuaWQsIGNdKSksIHNlbGVjdGVkKTtcbiAgICB0aGlzLmN1bGwoKTtcbiAgfVxuXG4gIC8qKiBOYW1lcyBhZ2FpbiwgZm9yIGFuIGFwcCB0aGF0IHdhcyByZW5hbWVkLiAqL1xuICBkcmF3TmFtZXMoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBkIG9mIHRoaXMuZHJhd24udmFsdWVzKCkpIHRoaXMuZHJhd05hbWUoZCk7XG4gIH1cblxuICBwcml2YXRlIGRyb3AoaWQ6IHN0cmluZywgZDogRHJhd24pOiB2b2lkIHtcbiAgICB0aGlzLmhpZGUoZCk7XG4gICAgZC5lbC5yZW1vdmUoKTtcbiAgICB0aGlzLmRyYXduLmRlbGV0ZShpZCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdDYXJkKGNhcmQ6IENhcmQsIHo6IG51bWJlciwgc2VsZWN0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBsZXQgZCA9IHRoaXMuZHJhd24uZ2V0KGNhcmQuaWQpO1xuICAgIGlmIChkICYmIChkLmNhcmQudHlwZSA9PT0gJ2dyb3VwJykgIT09IChjYXJkLnR5cGUgPT09ICdncm91cCcpKSB7XG4gICAgICB0aGlzLmRyb3AoY2FyZC5pZCwgZCk7XG4gICAgICBkID0gdW5kZWZpbmVkO1xuICAgIH1cbiAgICBpZiAoIWQpIHRoaXMuZHJhd24uc2V0KGNhcmQuaWQsIChkID0gdGhpcy5tYWtlKGNhcmQpKSk7XG4gICAgY29uc3QgZiA9IGZhY2VPZihjYXJkKTtcbiAgICBPYmplY3QuYXNzaWduKGQuZWwuc3R5bGUsIHsgbGVmdDogYCR7Zi54fXB4YCwgdG9wOiBgJHtmLnl9cHhgLCB3aWR0aDogYCR7Zi53aWR0aH1weGAsIGhlaWdodDogYCR7Zi5oZWlnaHR9cHhgLCB6SW5kZXg6IFN0cmluZyh6KSB9KTtcbiAgICBkLmVsLnRvZ2dsZUNsYXNzKCdpcy1zZWxlY3RlZCcsIHNlbGVjdGVkKTtcbiAgICBjb25zdCBjb2xvdXIgPSBjb2xvdXJPZihjYXJkKTtcbiAgICBkLmVsLnRvZ2dsZUNsYXNzKCdpcy1jb2xvdXJlZCcsICEhY29sb3VyKTtcbiAgICBkLmVsLnN0eWxlLnNldFByb3BlcnR5KCctLWhjYW52YXMtY29sb3VyJywgY29sb3VyIHx8IG51bGwpO1xuICAgIGNvbnN0IGNoYW5nZWQgPSBkLmNhcmQgIT09IGNhcmQ7XG4gICAgY29uc3Qga2V5ID0gY29udGVudEtleShjYXJkKTtcbiAgICBkLmNhcmQgPSBjYXJkO1xuICAgIGlmIChjaGFuZ2VkIHx8ICFkLm5hbWUudGV4dENvbnRlbnQpIHRoaXMuZHJhd05hbWUoZCk7XG4gICAgaWYgKGtleSAhPT0gZC5rZXkpIHtcbiAgICAgIGQua2V5ID0ga2V5O1xuICAgICAgaWYgKGQuc2hvd24pIHRoaXMuc2hvdyhkKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIG1ha2UoY2FyZDogQ2FyZCk6IERyYXduIHtcbiAgICBjb25zdCBncm91cCA9IGNhcmQudHlwZSA9PT0gJ2dyb3VwJztcbiAgICBjb25zdCBlbCA9IHRoaXMud29ybGQuY3JlYXRlRGl2KHsgY2xzOiBncm91cCA/ICdoY2FudmFzLWdyb3VwJyA6ICdoY2FudmFzLWNhcmQnLCBhdHRyOiB7ICdkYXRhLWNhcmQnOiBjYXJkLmlkIH0gfSk7XG4gICAgY29uc3QgZmFjZSA9IGdyb3VwID8gZWwgOiBlbC5jcmVhdGVEaXYoeyBjbHM6ICdoY2FudmFzLWZhY2UnIH0pO1xuICAgIGNvbnN0IGhlYWQgPSBmYWNlLmNyZWF0ZURpdih7IGNsczogJ2hjYW52YXMtaGVhZCcsIGF0dHI6IHsgJ2RhdGEtZ3JpcCc6ICdtb3ZlJyB9IH0pO1xuICAgIGNvbnN0IGljb24gPSBoZWFkLmNyZWF0ZVNwYW4oeyBjbHM6ICdoY2FudmFzLWljb24nIH0pO1xuICAgIGNvbnN0IG5hbWUgPSBoZWFkLmNyZWF0ZVNwYW4oeyBjbHM6ICdoY2FudmFzLW5hbWUnIH0pO1xuICAgIGNvbnN0IGJvZHkgPSBmYWNlLmNyZWF0ZURpdih7IGNsczogJ2hjYW52YXMtYm9keScgfSk7XG4gICAgZm9yIChjb25zdCBlIG9mIEVER0VTKSBlbC5jcmVhdGVEaXYoeyBjbHM6IGBoY2FudmFzLWVkZ2UgaXMtJHtlfWAsIGF0dHI6IHsgJ2RhdGEtZ3JpcCc6IGUgfSB9KTtcbiAgICBmb3IgKGNvbnN0IHMgb2YgU0lERVMpIGVsLmNyZWF0ZURpdih7IGNsczogYGhjYW52YXMtZG90IGlzLSR7c31gLCBhdHRyOiB7ICdkYXRhLWdyaXAnOiAnbGluZScsICdkYXRhLXNpZGUnOiBzIH0gfSk7XG4gICAgcmV0dXJuIHsgZWwsIGhlYWQsIGljb24sIG5hbWUsIGJvZHksIGNhcmQsIGtleTogY29udGVudEtleShjYXJkKSwgc2hvd246IG51bGwsIGdvbmU6IDAgfTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd05hbWUoZDogRHJhd24pOiB2b2lkIHtcbiAgICBpZiAoZC5jYXJkLnR5cGUgPT09ICdncm91cCcpIHtcbiAgICAgIGNvbnN0IGxhYmVsID0gdGV4dChkLmNhcmQsICdsYWJlbCcpIHx8ICdHcm91cCc7XG4gICAgICBkLm5hbWUuc2V0VGV4dChsYWJlbCk7XG4gICAgICBzZXRUb29sdGlwKGQuaGVhZCwgbGFiZWwpO1xuICAgICAgY29uc3QgcGljdHVyZSA9IHRoaXMuaG9zdC5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKHRleHQoZC5jYXJkLCAnYmFja2dyb3VuZCcpKTtcbiAgICAgIGNvbnN0IHVybCA9IHBpY3R1cmUgJiYgJ2V4dGVuc2lvbicgaW4gcGljdHVyZSA/IHRoaXMuaG9zdC5hcHAudmF1bHQuZ2V0UmVzb3VyY2VQYXRoKHBpY3R1cmUgYXMgbmV2ZXIpIDogJyc7XG4gICAgICBkLmJvZHkuc3R5bGUuYmFja2dyb3VuZEltYWdlID0gdXJsID8gYHVybChcIiR7dXJsLnJlcGxhY2UoL1tcIlxcXFxcXG5dL2csIGVuY29kZVVSSUNvbXBvbmVudCl9XCIpYCA6ICcnO1xuICAgICAgZC5ib2R5LmRhdGFzZXQuZml0ID0gdGV4dChkLmNhcmQsICdiYWNrZ3JvdW5kU3R5bGUnKSB8fCAnY292ZXInO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzaG93cyA9IHNob3dzT2YoZC5jYXJkKTtcbiAgICBjb25zdCBuYW1lID0gbmFtZU9mKGQuY2FyZCwgKGlkKSA9PiB0aGlzLmhvc3QuYXBwTmFtZShpZCkpO1xuICAgIGQuZWwudG9nZ2xlQ2xhc3MoJ2lzLWFwcCcsIHNob3dzID09PSAnYXBwJyk7XG4gICAgZC5lbC5kYXRhc2V0LnNob3dzID0gc2hvd3M7XG4gICAgc2V0SWNvbihkLmljb24sIElDT05TW3Nob3dzXSk7XG4gICAgZC5uYW1lLnNldFRleHQobmFtZSk7XG4gICAgc2V0VG9vbHRpcChkLmhlYWQsIG5hbWUpO1xuICB9XG5cbiAgcHJpdmF0ZSBzaG93KGQ6IERyYXduKTogdm9pZCB7XG4gICAgaWYgKGQuc2hvd24pIHRoaXMucmVtb3ZlQ2hpbGQoZC5zaG93bik7XG4gICAgZC5zaG93biA9IHRoaXMuYWRkQ2hpbGQobmV3IEJvZHkodGhpcy5ob3N0LCBkLmJvZHksIGQuY2FyZCkpO1xuICB9XG5cbiAgcHJpdmF0ZSBoaWRlKGQ6IERyYXduKTogdm9pZCB7XG4gICAgd2luZG93LmNsZWFyVGltZW91dChkLmdvbmUpO1xuICAgIGQuZ29uZSA9IDA7XG4gICAgaWYgKGQuc2hvd24pIHRoaXMucmVtb3ZlQ2hpbGQoZC5zaG93bik7XG4gICAgZC5zaG93biA9IG51bGw7XG4gIH1cblxuICAvKiogRHJhd3MgdGhlIGluc2lkZSBvZiB0aGUgY2FyZHMgaW4gc2lnaHQsIGFuZCBzdG9wcyB0aGUgb25lcyB0aGF0IGhhdmUgYmVlbiBvdXQgb2YgaXQgZm9yIGEgd2hpbGUuICovXG4gIHByaXZhdGUgY3VsbCgpOiB2b2lkIHtcbiAgICBjb25zdCBzaXplID0gdGhpcy5zaXplKCk7XG4gICAgLy8gQSB0YWIgaW4gdGhlIGJhY2tncm91bmQgaGFzIG5vIHNpemUuIFdoYXQgaXQgc2hvd3MgZ29lcyBvbiBydW5uaW5nLCBhcyBpbiBhbnkgb3RoZXIgdGFiLlxuICAgIGlmICghc2l6ZS53aWR0aCB8fCAhc2l6ZS5oZWlnaHQpIHJldHVybjtcbiAgICBjb25zdCB2aWV3ID0gZ3Jvd24oc2Vlbih0aGlzLmNhbWVyYSwgc2l6ZSksIE5FQVIgLyB0aGlzLmNhbWVyYS56b29tKTtcbiAgICBmb3IgKGNvbnN0IGQgb2YgdGhpcy5kcmF3bi52YWx1ZXMoKSkge1xuICAgICAgaWYgKGQuY2FyZC50eXBlID09PSAnZ3JvdXAnKSBjb250aW51ZTtcbiAgICAgIGlmICh0aGlzLmhvc3QuaXNIZWxkKGQuY2FyZC5pZCkgfHwgb3ZlcmxhcHModmlldywgZmFjZU9mKGQuY2FyZCkpKSB7XG4gICAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQoZC5nb25lKTtcbiAgICAgICAgZC5nb25lID0gMDtcbiAgICAgICAgaWYgKCFkLnNob3duKSB0aGlzLnNob3coZCk7XG4gICAgICB9IGVsc2UgaWYgKGQuc2hvd24gJiYgIWQuZ29uZSkge1xuICAgICAgICBkLmdvbmUgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB0aGlzLmhpZGUoZCksIExJTkdFUik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgLy8gTGluZXNcblxuICBwcml2YXRlIGRyYXdMaW5lcyhkb2M6IERvYywgYXQ6IFJlYWRvbmx5TWFwPHN0cmluZywgQ2FyZD4sIHNlbGVjdGVkOiBzdHJpbmcgfCBudWxsKTogdm9pZCB7XG4gICAgY29uc3QgbGVmdCA9IG5ldyBTZXQodGhpcy53aXJlcy5rZXlzKCkpO1xuICAgIGZvciAoY29uc3QgbGluZSBvZiBsaW5lcyhkb2MpKSB7XG4gICAgICBjb25zdCBbZnJvbSwgdG9dID0gW2F0LmdldChsaW5lLmZyb21Ob2RlKSwgYXQuZ2V0KGxpbmUudG9Ob2RlKV07XG4gICAgICBpZiAoIWZyb20gfHwgIXRvKSBjb250aW51ZTtcbiAgICAgIGxlZnQuZGVsZXRlKGxpbmUuaWQpO1xuICAgICAgbGV0IHcgPSB0aGlzLndpcmVzLmdldChsaW5lLmlkKTtcbiAgICAgIGlmICghdykgdGhpcy53aXJlcy5zZXQobGluZS5pZCwgKHcgPSB0aGlzLm1ha2VMaW5lKGxpbmUpKSk7XG4gICAgICBjb25zdCB7IGMsIHN0YXJ0LCBlbmQgfSA9IHNoYXBlT2YobGluZSwgZmFjZU9mKGZyb20pLCBmYWNlT2YodG8pKTtcbiAgICAgIGNvbnN0IGQgPSBwYXRoT2YoYyk7XG4gICAgICB3LnBhdGguc2V0QXR0cmlidXRlKCdkJywgZCk7XG4gICAgICB3LmhpdC5zZXRBdHRyaWJ1dGUoJ2QnLCBkKTtcbiAgICAgIHcuaGVhZHMuc2V0QXR0cmlidXRlKCdkJywgW2xpbmUuZnJvbUVuZCA9PT0gJ2Fycm93JyA/IGFycm93KGMuZnJvbSwgc3RhcnQpIDogJycsIGxpbmUudG9FbmQgPT09ICdub25lJyA/ICcnIDogYXJyb3coYy50bywgZW5kKV0uam9pbignJykpO1xuICAgICAgdy5nLmNsYXNzTGlzdC50b2dnbGUoJ2lzLXNlbGVjdGVkJywgbGluZS5pZCA9PT0gc2VsZWN0ZWQpO1xuICAgICAgY29uc3QgY29sb3VyID0gY29sb3VyT2YobGluZSk7XG4gICAgICB3Lmcuc3R5bGUuc2V0UHJvcGVydHkoJy0taGNhbnZhcy1jb2xvdXInLCBjb2xvdXIgfHwgbnVsbCk7XG4gICAgICB3LmcuY2xhc3NMaXN0LnRvZ2dsZSgnaXMtY29sb3VyZWQnLCAhIWNvbG91cik7XG4gICAgICB0aGlzLmRyYXdMYWJlbCh3LCBsaW5lLCBjLCBhdC5zaXplKTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBpZCBvZiBsZWZ0KSB7XG4gICAgICB0aGlzLndpcmVzLmdldChpZCkhLmcucmVtb3ZlKCk7XG4gICAgICB0aGlzLndpcmVzLmdldChpZCkhLmxhYmVsPy5yZW1vdmUoKTtcbiAgICAgIHRoaXMud2lyZXMuZGVsZXRlKGlkKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIG1ha2VMaW5lKGxpbmU6IExpbmUpOiBEcmF3bkxpbmUge1xuICAgIGNvbnN0IGcgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50TlMoU1ZHLCAnZycpO1xuICAgIGcuY2xhc3NMaXN0LmFkZCgnaGNhbnZhcy1saW5lJyk7XG4gICAgY29uc3QgbWFrZSA9IChjbHM6IHN0cmluZyk6IFNWR1BhdGhFbGVtZW50ID0+IHtcbiAgICAgIGNvbnN0IHAgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50TlMoU1ZHLCAncGF0aCcpO1xuICAgICAgcC5jbGFzc0xpc3QuYWRkKGNscyk7XG4gICAgICBnLmFwcGVuZChwKTtcbiAgICAgIHJldHVybiBwO1xuICAgIH07XG4gICAgY29uc3QgdyA9IHsgZywgaGl0OiBtYWtlKCdoY2FudmFzLWhpdCcpLCBwYXRoOiBtYWtlKCdoY2FudmFzLXBhdGgnKSwgaGVhZHM6IG1ha2UoJ2hjYW52YXMtYXJyb3cnKSwgbGFiZWw6IG51bGwgfTtcbiAgICB3LmhpdC5kYXRhc2V0LmxpbmUgPSBsaW5lLmlkO1xuICAgIHRoaXMuc3ZnLmFwcGVuZChnKTtcbiAgICByZXR1cm4gdztcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0xhYmVsKHc6IERyYXduTGluZSwgbGluZTogTGluZSwgYzogQ3VydmUsIHo6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGxhYmVsID0gdGV4dChsaW5lLCAnbGFiZWwnKTtcbiAgICBpZiAoIWxhYmVsKSB7XG4gICAgICB3LmxhYmVsPy5yZW1vdmUoKTtcbiAgICAgIHcubGFiZWwgPSBudWxsO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB3LmxhYmVsID8/PSB0aGlzLndvcmxkLmNyZWF0ZURpdih7IGNsczogJ2hjYW52YXMtbGFiZWwnLCBhdHRyOiB7ICdkYXRhLWxpbmUnOiBsaW5lLmlkIH0gfSk7XG4gICAgaWYgKHcubGFiZWwudGV4dENvbnRlbnQgIT09IGxhYmVsKSB3LmxhYmVsLnNldFRleHQobGFiZWwpO1xuICAgIGNvbnN0IG0gPSBtaWRkbGUoYyk7XG4gICAgT2JqZWN0LmFzc2lnbih3LmxhYmVsLnN0eWxlLCB7IGxlZnQ6IGAke20ueH1weGAsIHRvcDogYCR7bS55fXB4YCwgekluZGV4OiBTdHJpbmcoeikgfSk7XG4gIH1cblxuICAvKiogVGhlIGxpbmUgYmVpbmcgcHVsbGVkIG91dCBvZiBhIGNhcmQsIHRvIHRoZSBwb2ludGVyIG9yIHRvIHRoZSBzaWRlIGl0IHdvdWxkIGVuZCBhdC4gKi9cbiAgcHVsbChmcm9tOiB7IGlkOiBzdHJpbmc7IHNpZGU6IFNpZGUgfSB8IG51bGwsIHRvPzogUG9pbnQsIHRhcmdldD86IHsgaWQ6IHN0cmluZzsgc2lkZTogU2lkZSB9IHwgbnVsbCk6IHZvaWQge1xuICAgIGNvbnN0IGNhcmQgPSBmcm9tICYmIHRoaXMuZHJhd24uZ2V0KGZyb20uaWQpPy5jYXJkO1xuICAgIHRoaXMucHVsbGVkLnNldEF0dHJpYnV0ZSgnZCcsICcnKTtcbiAgICBmb3IgKGNvbnN0IFtpZCwgZF0gb2YgdGhpcy5kcmF3bikgZC5lbC50b2dnbGVDbGFzcygnaXMtdGFyZ2V0JywgdGFyZ2V0Py5pZCA9PT0gaWQpO1xuICAgIGlmICghZnJvbSB8fCAhY2FyZCB8fCAhdG8pIHJldHVybjtcbiAgICBjb25zdCBzdGFydCA9IHNpZGVQb2ludChmYWNlT2YoY2FyZCksIGZyb20uc2lkZSk7XG4gICAgY29uc3Qgb3ZlciA9IHRhcmdldCAmJiB0aGlzLmRyYXduLmdldCh0YXJnZXQuaWQpPy5jYXJkO1xuICAgIGNvbnN0IGVuZCA9IG92ZXIgPyBzaWRlUG9pbnQoZmFjZU9mKG92ZXIpLCB0YXJnZXQuc2lkZSkgOiB0bztcbiAgICBjb25zdCBzaWRlID0gb3ZlciA/IHRhcmdldC5zaWRlIDogbmVhcmVzdFNpZGUoeyAuLi5lbmQsIHdpZHRoOiAwLCBoZWlnaHQ6IDAgfSwgc3RhcnQpO1xuICAgIHRoaXMucHVsbGVkLnNldEF0dHJpYnV0ZSgnZCcsIHBhdGhPZihvdmVyID8gY3VydmUoc3RhcnQsIGZyb20uc2lkZSwgZW5kLCBzaWRlKSA6IHsgZnJvbTogc3RhcnQsIGE6IHN0YXJ0LCBiOiBlbmQsIHRvOiBlbmQgfSkpO1xuICB9XG5cbiAgLyoqIFRoZSB0b3Btb3N0IGNhcmQgYXQgYSBwb2ludCBvZiB0aGUgY2FudmFzOyBhIGdyb3VwIG9ubHkgd2hlbiBub3RoaW5nIGxpZXMgb24gaXQgdGhlcmUuICovXG4gIGNhcmRBdChwOiBQb2ludCwgbm90Pzogc3RyaW5nKTogQ2FyZCB8IG51bGwge1xuICAgIGNvbnN0IGhpdCA9IGNhcmRzKHRoaXMuZG9jID8/IHsgcmVzdDoge30sIG5vZGVzOiBbXSwgZWRnZXM6IFtdIH0pLmZpbHRlcigoYykgPT4gYy5pZCAhPT0gbm90ICYmIG92ZXJsYXBzKGZhY2VPZihjKSwgeyAuLi5wLCB3aWR0aDogMC4wMSwgaGVpZ2h0OiAwLjAxIH0pKTtcbiAgICByZXR1cm4gaGl0LmZpbHRlcigoYykgPT4gYy50eXBlICE9PSAnZ3JvdXAnKS5wb3AoKSA/PyBoaXQucG9wKCkgPz8gbnVsbDtcbiAgfVxufVxuXG5jb25zdCBpc1NpZGUgPSAodjogdW5rbm93bik6IHYgaXMgU2lkZSA9PiBTSURFUy5pbmNsdWRlcyh2IGFzIFNpZGUpO1xuXG4vKiogQSBsaW5lIHdob3NlIGZpbGUgZG9lcyBub3Qgc2F5IHdoaWNoIHNpZGVzIGl0IGpvaW5zIHRha2VzIHRoZSBvbmVzIHRoYXQgZmFjZSBlYWNoIG90aGVyLiAqL1xuZnVuY3Rpb24gc2hhcGVPZihsaW5lOiBMaW5lLCBmcm9tOiBSZWN0LCB0bzogUmVjdCk6IHsgYzogQ3VydmU7IHN0YXJ0OiBTaWRlOyBlbmQ6IFNpZGUgfSB7XG4gIGNvbnN0IGNlbnRyZSA9IChyOiBSZWN0KTogUG9pbnQgPT4gKHsgeDogci54ICsgci53aWR0aCAvIDIsIHk6IHIueSArIHIuaGVpZ2h0IC8gMiB9KTtcbiAgY29uc3Qgc3RhcnQgPSBpc1NpZGUobGluZS5mcm9tU2lkZSkgPyBsaW5lLmZyb21TaWRlIDogbmVhcmVzdFNpZGUoZnJvbSwgY2VudHJlKHRvKSk7XG4gIGNvbnN0IGVuZCA9IGlzU2lkZShsaW5lLnRvU2lkZSkgPyBsaW5lLnRvU2lkZSA6IG5lYXJlc3RTaWRlKHRvLCBjZW50cmUoZnJvbSkpO1xuICByZXR1cm4geyBjOiBjdXJ2ZShzaWRlUG9pbnQoZnJvbSwgc3RhcnQpLCBzdGFydCwgc2lkZVBvaW50KHRvLCBlbmQpLCBlbmQpLCBzdGFydCwgZW5kIH07XG59XG4iLCAiLy8gVGhlIGluc2lkZSBvZiBvbmUgY2FyZCwgZHJhd24gd2hpbGUgdGhlIGNhcmQgaXMgaW4gc2lnaHQuIFVubG9hZGluZyBpdCBzdG9wcyB3aGF0IHJ1bnMgaW4gaXQ6IGFuIGFwcCdzIGZyYW1lIHRvby5cbmltcG9ydCB7IENvbXBvbmVudCwgTWFya2Rvd25SZW5kZXJlciwgVEZpbGUsIHJlc29sdmVTdWJwYXRoLCB0eXBlIEFwcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgZHJhd2FibGUsIHNldFRhc2ssIHRleHQsIHR5cGUgQ2FyZCB9IGZyb20gJy4vZm9ybWF0JztcbmltcG9ydCB7IHNob3dzT2YgfSBmcm9tICcuL2tpbmRzJztcblxuZXhwb3J0IGludGVyZmFjZSBCb2R5SG9zdCB7XG4gIGFwcDogQXBwO1xuICAvKiogVGhlIGNhbnZhcydzIG93biBwYXRoOiBsaW5rcyBpbiBhIHRleHQgY2FyZCBzdGFydCBmcm9tIGl0LiAqL1xuICBwYXRoKCk6IHN0cmluZztcbiAgLyoqIEEgdGFzayB3YXMgdGlja2VkIGluIGEgdGV4dCBjYXJkLiAqL1xuICBzZXRUZXh0KGlkOiBzdHJpbmcsIHZhbHVlOiBzdHJpbmcpOiB2b2lkO1xuICBvcGVuQ2FyZChpZDogc3RyaW5nKTogdm9pZDtcbn1cblxuZXhwb3J0IGNsYXNzIEJvZHkgZXh0ZW5kcyBDb21wb25lbnQge1xuICBwcml2YXRlIGlubmVyOiBDb21wb25lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSB0dXJuID0gMDtcblxuICBjb25zdHJ1Y3Rvcihwcml2YXRlIGhvc3Q6IEJvZHlIb3N0LCBwcml2YXRlIGVsOiBIVE1MRWxlbWVudCwgcmVhZG9ubHkgY2FyZDogQ2FyZCkge1xuICAgIHN1cGVyKCk7XG4gIH1cblxuICBvbmxvYWQoKTogdm9pZCB7XG4gICAgY29uc3QgeyB2YXVsdCwgbWV0YWRhdGFDYWNoZSB9ID0gdGhpcy5ob3N0LmFwcDtcbiAgICBpZiAodGhpcy5jYXJkLnR5cGUgPT09ICdmaWxlJykge1xuICAgICAgY29uc3QgcGF0aCA9IHRleHQodGhpcy5jYXJkLCAnZmlsZScpO1xuICAgICAgY29uc3QgbWluZSA9IChmOiB7IHBhdGg6IHN0cmluZyB9KTogdm9pZCA9PiB2b2lkIChmLnBhdGggPT09IHBhdGggJiYgdGhpcy5kcmF3KCkpO1xuICAgICAgdGhpcy5yZWdpc3RlckV2ZW50KHZhdWx0Lm9uKCdjcmVhdGUnLCBtaW5lKSk7XG4gICAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodmF1bHQub24oJ2RlbGV0ZScsIG1pbmUpKTtcbiAgICAgIGlmIChzaG93c09mKHRoaXMuY2FyZCkgPT09ICdub3RlJykgdGhpcy5yZWdpc3RlckV2ZW50KG1ldGFkYXRhQ2FjaGUub24oJ2NoYW5nZWQnLCBtaW5lKSk7XG4gICAgICBlbHNlIHRoaXMucmVnaXN0ZXJFdmVudCh2YXVsdC5vbignbW9kaWZ5JywgbWluZSkpO1xuICAgIH1cbiAgICB2b2lkIHRoaXMuZHJhdygpO1xuICB9XG5cbiAgb251bmxvYWQoKTogdm9pZCB7XG4gICAgdGhpcy50dXJuKys7XG4gICAgdGhpcy5pbm5lciA9IG51bGw7XG4gICAgdGhpcy5lbC5yZXBsYWNlQ2hpbGRyZW4oKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgZHJhdygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCB0dXJuID0gKyt0aGlzLnR1cm47XG4gICAgY29uc3QgdG8gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICB0by5jbGFzc05hbWUgPSAnaGNhbnZhcy1jb250ZW50JztcbiAgICBjb25zdCBpbm5lciA9IG5ldyBDb21wb25lbnQoKTtcbiAgICBjb25zdCBzY3JvbGwgPSB0aGlzLmVsLnNjcm9sbFRvcDtcbiAgICBjb25zdCBvbGQgPSB0aGlzLmlubmVyO1xuICAgIHRoaXMuaW5uZXIgPSB0aGlzLmFkZENoaWxkKGlubmVyKTtcbiAgICAvLyBJbiB0aGUgcGFnZSBiZWZvcmUgaXQgaXMgZmlsbGVkOiBhbiBhcHAncyBmcmFtZSB0aGF0IGlzIG1vdmVkIGFmdGVyd2FyZHMgd291bGQgc3RhcnQgYWdhaW4uXG4gICAgdGhpcy5lbC5hcHBlbmQodG8pO1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCB0aGlzLmZpbGwodG8sIGlubmVyKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdDYW52YXM6JywgZSk7XG4gICAgICB0by5yZXBsYWNlQ2hpbGRyZW4oKTtcbiAgICAgIHVpLmVycm9yU3RhdGUodG8sIGUgaW5zdGFuY2VvZiBFcnJvciA/IGUubWVzc2FnZSA6IFN0cmluZyhlKSwgdW5kZWZpbmVkLCB7IHZhcmlhbnQ6ICdpbmxpbmUnIH0pO1xuICAgIH1cbiAgICBpZiAob2xkKSB0aGlzLnJlbW92ZUNoaWxkKG9sZCk7XG4gICAgaWYgKHR1cm4gIT09IHRoaXMudHVybikge1xuICAgICAgLy8gV2hhdCB3YXMgc3RhcnRlZCBhZnRlciB0aGUgY2FyZCB3YXMgc3RvcHBlZCBoYXMgbm8gb25lIHRvIHN0b3AgaXQ6IGFuIGFwcCdzIGZyYW1lLCBhYm92ZSBhbGwuXG4gICAgICBpbm5lci5sb2FkKCk7XG4gICAgICBpbm5lci51bmxvYWQoKTtcbiAgICAgIHRvLnJlbW92ZSgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBmb3IgKGNvbnN0IG90aGVyIG9mIEFycmF5LmZyb20odGhpcy5lbC5jaGlsZHJlbikpIGlmIChvdGhlciAhPT0gdG8pIG90aGVyLnJlbW92ZSgpO1xuICAgIHRoaXMuZWwuc2Nyb2xsVG9wID0gc2Nyb2xsO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBmaWxsKHRvOiBIVE1MRWxlbWVudCwgaW5uZXI6IENvbXBvbmVudCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHsgY2FyZCwgaG9zdCB9ID0gdGhpcztcbiAgICBjb25zdCBzaG93cyA9IHNob3dzT2YoY2FyZCk7XG4gICAgaWYgKHNob3dzID09PSAndGV4dCcgfHwgc2hvd3MgPT09ICdhcHAnKSB7XG4gICAgICBjb25zdCBzb3VyY2UgPSB0ZXh0KGNhcmQsICd0ZXh0Jyk7XG4gICAgICBpZiAoIXNvdXJjZS50cmltKCkpIHJldHVybiB2b2lkIHVpLnN0YXR1c1RleHQodG8sICdEb3VibGUtY2xpY2sgdG8gd3JpdGUnKTtcbiAgICAgIGF3YWl0IHRoaXMubWFya2Rvd24odG8sIGRyYXdhYmxlKHNvdXJjZSksIGhvc3QucGF0aCgpLCBpbm5lcik7XG4gICAgICB0aGlzLnRhc2tzKHRvLCAobiwgZG9uZSkgPT4ge1xuICAgICAgICBjb25zdCBuZXh0ID0gc2V0VGFzayhzb3VyY2UsIG4sIGRvbmUpO1xuICAgICAgICBpZiAobmV4dCAhPT0gbnVsbCkgaG9zdC5zZXRUZXh0KGNhcmQuaWQsIG5leHQpO1xuICAgICAgfSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChzaG93cyA9PT0gJ2xpbmsnKSB7XG4gICAgICBjb25zdCB1cmwgPSB0ZXh0KGNhcmQsICd1cmwnKTtcbiAgICAgIGlmICgvXmh0dHBzPzpcXC9cXC8vaS50ZXN0KHVybCkpIHRvLmNyZWF0ZUVsKCdhJywgeyBjbHM6ICdleHRlcm5hbC1saW5rJywgdGV4dDogdXJsLCBocmVmOiB1cmwsIGF0dHI6IHsgdGFyZ2V0OiAnX2JsYW5rJywgcmVsOiAnbm9vcGVuZXInIH0gfSk7XG4gICAgICBlbHNlIHVpLnN0YXR1c1RleHQodG8sIHVybCB8fCAnVGhpcyBjYXJkIGhhcyBubyBhZGRyZXNzJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChzaG93cyA9PT0gJ3Vua25vd24nKSByZXR1cm4gdm9pZCB1aS5zdGF0dXNUZXh0KHRvLCBgSGVsZW5pdGUgY2Fubm90IGRyYXcgYSBcdTIwMUMke2NhcmQudHlwZX1cdTIwMUQgY2FyZC4gSXQgaXMga2VwdCBpbiB0aGUgZmlsZS5gKTtcblxuICAgIGNvbnN0IHBhdGggPSB0ZXh0KGNhcmQsICdmaWxlJyk7XG4gICAgY29uc3QgZmlsZSA9IGhvc3QuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKTtcbiAgICBpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpKSByZXR1cm4gdm9pZCB1aS5zdGF0dXNUZXh0KHRvLCBgJHtwYXRoIHx8ICdUaGUgZmlsZSd9IGNvdWxkIG5vdCBiZSBmb3VuZGApO1xuICAgIGlmIChzaG93cyA9PT0gJ25vdGUnKSByZXR1cm4gdGhpcy5ub3RlKHRvLCBmaWxlLCBpbm5lcik7XG4gICAgaWYgKHNob3dzID09PSAnZmlsZScpIHtcbiAgICAgIHVpLmJ1dHRvbih0bywgeyB0ZXh0OiAnT3BlbicsIGljb246ICdhcnJvdy11cC1yaWdodCcsIG9uQ2xpY2s6ICgpID0+IGhvc3Qub3BlbkNhcmQoY2FyZC5pZCkgfSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNyYyA9IGhvc3QuYXBwLnZhdWx0LmdldFJlc291cmNlUGF0aChmaWxlKTtcbiAgICBpZiAoc2hvd3MgPT09ICdpbWFnZScpIHtcbiAgICAgIHRvLmFkZENsYXNzKCdpcy1waWN0dXJlJyk7XG4gICAgICBjb25zdCBpbWcgPSB0by5jcmVhdGVFbCgnaW1nJywgeyBhdHRyOiB7IHNyYywgYWx0OiBmaWxlLm5hbWUsIGRyYWdnYWJsZTogJ2ZhbHNlJyB9IH0pO1xuICAgICAgaW1nLmFkZEV2ZW50TGlzdGVuZXIoJ2Vycm9yJywgKCkgPT4geyB0by5yZXBsYWNlQ2hpbGRyZW4oKTsgdWkuc3RhdHVzVGV4dCh0bywgYCR7ZmlsZS5uYW1lfSBjYW5ub3QgYmUgc2hvd25gKTsgfSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRvLmFkZENsYXNzKCdpcy1waWN0dXJlJyk7XG4gICAgY29uc3QgbWVkaWEgPSB0by5jcmVhdGVFbChzaG93cyA9PT0gJ3ZpZGVvJyA/ICd2aWRlbycgOiAnYXVkaW8nLCB7IGF0dHI6IHsgc3JjLCBjb250cm9sczogJycsIHByZWxvYWQ6ICdtZXRhZGF0YScgfSB9KTtcbiAgICBpbm5lci5yZWdpc3RlcigoKSA9PiBtZWRpYS5wYXVzZSgpKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgbm90ZSh0bzogSFRNTEVsZW1lbnQsIGZpbGU6IFRGaWxlLCBpbm5lcjogQ29tcG9uZW50KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgeyBhcHAgfSA9IHRoaXMuaG9zdDtcbiAgICBsZXQgc291cmNlID0gYXdhaXQgYXBwLnZhdWx0LmNhY2hlZFJlYWQoZmlsZSk7XG4gICAgY29uc3Qgc3VicGF0aCA9IHRleHQodGhpcy5jYXJkLCAnc3VicGF0aCcpO1xuICAgIGlmIChzdWJwYXRoKSB7XG4gICAgICBjb25zdCBjYWNoZSA9IGFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlKTtcbiAgICAgIGNvbnN0IHBhcnQgPSBjYWNoZSAmJiByZXNvbHZlU3VicGF0aChjYWNoZSwgc3VicGF0aCk7XG4gICAgICBpZiAoIXBhcnQpIHJldHVybiB2b2lkIHVpLnN0YXR1c1RleHQodG8sIGAke3N1YnBhdGgucmVwbGFjZSgvXiNcXF4/LywgJycpfSBjb3VsZCBub3QgYmUgZm91bmQgaW4gJHtmaWxlLmJhc2VuYW1lfWApO1xuICAgICAgc291cmNlID0gc291cmNlLnNsaWNlKHBhcnQuc3RhcnQub2Zmc2V0LCBwYXJ0LmVuZD8ub2Zmc2V0ID8/IHNvdXJjZS5sZW5ndGgpO1xuICAgIH1cbiAgICBpZiAoIXNvdXJjZS5yZXBsYWNlKC9eLS0tXFxuW1xcc1xcU10qP1xcbi0tLS8sICcnKS50cmltKCkpIHJldHVybiB2b2lkIHVpLnN0YXR1c1RleHQodG8sICdUaGlzIG5vdGUgaXMgZW1wdHknKTtcbiAgICBhd2FpdCB0aGlzLm1hcmtkb3duKHRvLCBzb3VyY2UsIGZpbGUucGF0aCwgaW5uZXIpO1xuICAgIC8vIEluIGEgcGFydCBvZiBhIG5vdGUgdGhlIHRhc2tzIGNhbm5vdCBiZSBjb3VudGVkIGZyb20gdGhlIHRvcCBvZiB0aGUgZmlsZS5cbiAgICB0aGlzLnRhc2tzKHRvLCBzdWJwYXRoID8gbnVsbCA6IChuLCBkb25lKSA9PiB2b2lkIGFwcC52YXVsdC5wcm9jZXNzKGZpbGUsIChub3cpID0+IHNldFRhc2sobm93LCBuLCBkb25lKSA/PyBub3cpKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgbWFya2Rvd24odG86IEhUTUxFbGVtZW50LCBzb3VyY2U6IHN0cmluZywgcGF0aDogc3RyaW5nLCBpbm5lcjogQ29tcG9uZW50KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgZWwgPSB0by5jcmVhdGVEaXYoeyBjbHM6ICdtYXJrZG93bi1yZW5kZXJlZCcgfSk7XG4gICAgYXdhaXQgTWFya2Rvd25SZW5kZXJlci5yZW5kZXIodGhpcy5ob3N0LmFwcCwgc291cmNlLCBlbCwgcGF0aCwgaW5uZXIpO1xuICB9XG5cbiAgcHJpdmF0ZSB0YXNrcyh0bzogSFRNTEVsZW1lbnQsIHRpY2s6ICgobjogbnVtYmVyLCBkb25lOiBib29sZWFuKSA9PiB2b2lkKSB8IG51bGwpOiB2b2lkIHtcbiAgICBjb25zdCBib3hlcyA9IEFycmF5LmZyb20odG8ucXVlcnlTZWxlY3RvckFsbDxIVE1MSW5wdXRFbGVtZW50PignaW5wdXQudGFzay1saXN0LWl0ZW0tY2hlY2tib3gnKSkuZmlsdGVyKChiKSA9PiAhYi5jbG9zZXN0KCcuaW50ZXJuYWwtZW1iZWQsIFtjbGFzcyo9XCJibG9jay1sYW5ndWFnZS1cIl0nKSk7XG4gICAgYm94ZXMuZm9yRWFjaCgoYm94LCBuKSA9PiB7XG4gICAgICBpZiAodGljaykgYm94LmFkZEV2ZW50TGlzdGVuZXIoJ2NoYW5nZScsICgpID0+IHRpY2sobiwgYm94LmNoZWNrZWQpKTtcbiAgICAgIGVsc2UgYm94LmRpc2FibGVkID0gdHJ1ZTtcbiAgICB9KTtcbiAgfVxufVxuIiwgIi8vIFR3byBjaGFuZ2VzIHRvIG9uZSBjYW52YXMsIG1hZGUgYXQgdGhlIHNhbWUgdGltZSBpbiB0d28gcGxhY2VzLCBwdXQgdG9nZXRoZXIuIFdoYXQgd2FzIGNoYW5nZWQgaGVyZSBzaW5jZSBgYmFzZWAgaXNcbi8vIGRvbmUgYWdhaW4gb24gYHRoZWlyc2AsIGNhcmQgYnkgY2FyZCBhbmQgZmllbGQgYnkgZmllbGQsIHNvIG5laXRoZXIgc2lkZSB3cml0ZXMgb3ZlciB3aGF0IHRoZSBvdGhlciBkaWQuXG5pbXBvcnQgeyBpZE9mLCBpc0NhcmQsIG5ld0lkLCB0eXBlIERvYywgdHlwZSBSYXcgfSBmcm9tICcuL2Zvcm1hdCc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWVyZ2VkIHtcbiAgZG9jOiBEb2M7XG4gIC8qKiBDYXJkcyB3aG9zZSB0ZXh0IHdhcyBjaGFuZ2VkIGluIGJvdGggcGxhY2VzOiBvdXJzIHN0YXllZCwgYW5kIHRoZWlycyBpcyBhIG5ldyBjYXJkIGJlc2lkZSBpdC4gKi9cbiAgY29waWVzOiBzdHJpbmdbXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBNZXJnZU9wdGlvbnMge1xuICAvKiogQ2FyZHMgaW4gc29tZW9uZSdzIGhhbmQgaGVyZSAoYmVpbmcgdHlwZWQgaW4gb3IgZHJhZ2dlZCk6IHRoZXkgc3RheSwgYWxzbyB3aGVuIHRoZSBvdGhlciBzaWRlIGRlbGV0ZWQgdGhlbS4gKi9cbiAgaGVsZD86IFJlYWRvbmx5U2V0PHN0cmluZz47XG59XG5cbmNvbnN0IHNhbWUgPSAoYTogdW5rbm93biwgYjogdW5rbm93bik6IGJvb2xlYW4gPT4gYSA9PT0gYiB8fCBKU09OLnN0cmluZ2lmeShhKSA9PT0gSlNPTi5zdHJpbmdpZnkoYik7XG4vKiogV2hhdCBhIGNhcmQgaG9sZHMsIGFzIG9wcG9zZWQgdG8gd2hlcmUgaXQgbGllczogdGhpcyBpcyBuZXZlciBsb3N0IHRvIGEgZGVsZXRpb24gb24gdGhlIG90aGVyIHNpZGUuICovXG5jb25zdCBDT05URU5UID0gWyd0ZXh0JywgJ2ZpbGUnLCAnc3VicGF0aCcsICd1cmwnLCAnbGFiZWwnXTtcbi8qKiBSb29tIGJldHdlZW4gYSBjYXJkIGFuZCB0aGUgY29weSBwdXQgYmVzaWRlIGl0LiAqL1xuY29uc3QgR0FQID0gNDA7XG5cbmZ1bmN0aW9uIGJ5SWQoaXRlbXM6IHJlYWRvbmx5IHVua25vd25bXSk6IE1hcDxzdHJpbmcsIFJhdz4ge1xuICBjb25zdCBvdXQgPSBuZXcgTWFwPHN0cmluZywgUmF3PigpO1xuICBmb3IgKGNvbnN0IGkgb2YgaXRlbXMpIHtcbiAgICBjb25zdCBpZCA9IGlkT2YoaSk7XG4gICAgaWYgKGlkICE9PSBudWxsICYmICFvdXQuaGFzKGlkKSkgb3V0LnNldChpZCwgaSBhcyBSYXcpO1xuICB9XG4gIHJldHVybiBvdXQ7XG59XG5cbmNvbnN0IGNoYW5nZWRLZXlzID0gKGZyb206IFJhdywgdG86IFJhdyk6IHN0cmluZ1tdID0+IFsuLi5uZXcgU2V0KFsuLi5PYmplY3Qua2V5cyhmcm9tKSwgLi4uT2JqZWN0LmtleXModG8pXSldLmZpbHRlcigoaykgPT4gIXNhbWUoZnJvbVtrXSwgdG9ba10pKTtcblxuZnVuY3Rpb24gbWVyZ2VJdGVtKGJhc2U6IFJhdywgbWluZTogUmF3LCB0aGVpcnM6IFJhdyk6IFJhdyB7XG4gIGNvbnN0IG91dDogUmVjb3JkPHN0cmluZywgdW5rbm93bj4gPSB7IC4uLnRoZWlycyB9O1xuICBmb3IgKGNvbnN0IGsgb2YgY2hhbmdlZEtleXMoYmFzZSwgbWluZSkpIHtcbiAgICBpZiAoayBpbiBtaW5lKSBvdXRba10gPSBtaW5lW2tdO1xuICAgIGVsc2UgZGVsZXRlIG91dFtrXTtcbiAgfVxuICByZXR1cm4gb3V0O1xufVxuXG5mdW5jdGlvbiBtZXJnZUxpc3QoYmFzZTogcmVhZG9ubHkgdW5rbm93bltdLCBtaW5lOiByZWFkb25seSB1bmtub3duW10sIHRoZWlyczogcmVhZG9ubHkgdW5rbm93bltdLCBoZWxkOiBSZWFkb25seVNldDxzdHJpbmc+LCBjb3B5PzogKG1pbmU6IFJhdywgdGhlaXJzOiBSYXcpID0+IHZvaWQpOiB1bmtub3duW10ge1xuICBjb25zdCBbd2FzLCBub3csIHRoZXJlXSA9IFtieUlkKGJhc2UpLCBieUlkKG1pbmUpLCBieUlkKHRoZWlycyldO1xuICBjb25zdCBvdXQ6IHVua25vd25bXSA9IFtdO1xuICBjb25zdCBkb25lID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGZvciAoY29uc3QgaXRlbSBvZiB0aGVpcnMpIHtcbiAgICBjb25zdCBpZCA9IGlkT2YoaXRlbSk7XG4gICAgLy8gQW4gZW50cnkgd2l0aCBubyBpZCBjYW5ub3QgYmUgdG9sZCBhcGFydCBmcm9tIGFub3RoZXIsIGFuZCBhIHNlY29uZCBvbmUgd2l0aCB0aGUgc2FtZSBpZCBpcyBub3Qgb3VycyB0byBqdWRnZS5cbiAgICBpZiAoaWQgPT09IG51bGwgfHwgZG9uZS5oYXMoaWQpKSB7XG4gICAgICBvdXQucHVzaChpdGVtKTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBkb25lLmFkZChpZCk7XG4gICAgY29uc3QgW2IsIG0sIHRdID0gW3dhcy5nZXQoaWQpLCBub3cuZ2V0KGlkKSwgaXRlbSBhcyBSYXddO1xuICAgIGlmICghbSkge1xuICAgICAgLy8gRGVsZXRlZCBoZXJlLiBJdCBzdGF5cyB3aGVuIHRoZSBvdGhlciBzaWRlIGhhcyB3cml0dGVuIHNvbWV0aGluZyBuZXcgaW4gaXQgc2luY2UuXG4gICAgICBpZiAoIWIgfHwgQ09OVEVOVC5zb21lKChrKSA9PiAhc2FtZShiW2tdLCB0W2tdKSkpIG91dC5wdXNoKHQpO1xuICAgICAgY29udGludWU7XG4gICAgfVxuICAgIGlmICghYikge1xuICAgICAgb3V0LnB1c2goc2FtZShtLCB0KSA/IHQgOiB7IC4uLnQsIC4uLm0gfSk7XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgaWYgKHR5cGVvZiBtLnRleHQgPT09ICdzdHJpbmcnICYmIHR5cGVvZiB0LnRleHQgPT09ICdzdHJpbmcnICYmIG0udGV4dCAhPT0gYi50ZXh0ICYmIHQudGV4dCAhPT0gYi50ZXh0ICYmIG0udGV4dCAhPT0gdC50ZXh0KSBjb3B5Py4obSwgdCk7XG4gICAgb3V0LnB1c2goc2FtZShiLCBtKSA/IHQgOiBtZXJnZUl0ZW0oYiwgbSwgdCkpO1xuICB9XG4gIGZvciAoY29uc3QgW2lkLCBtXSBvZiBub3cpIHtcbiAgICBpZiAodGhlcmUuaGFzKGlkKSkgY29udGludWU7XG4gICAgY29uc3QgYiA9IHdhcy5nZXQoaWQpO1xuICAgIC8vIE5ldyBoZXJlLCBvciBkZWxldGVkIHRoZXJlIHdoaWxlIHNvbWV0aGluZyB3YXMgd3JpdHRlbiBpbiBpdCBoZXJlLlxuICAgIGlmICghYiB8fCBoZWxkLmhhcyhpZCkgfHwgQ09OVEVOVC5zb21lKChrKSA9PiAhc2FtZShiW2tdLCBtW2tdKSkpIG91dC5wdXNoKG0pO1xuICB9XG4gIHJldHVybiBvdXQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBtZXJnZShiYXNlOiBEb2MsIG1pbmU6IERvYywgdGhlaXJzOiBEb2MsIG86IE1lcmdlT3B0aW9ucyA9IHt9KTogTWVyZ2VkIHtcbiAgaWYgKG1pbmUgPT09IGJhc2UgfHwgKHNhbWUobWluZS5ub2RlcywgYmFzZS5ub2RlcykgJiYgc2FtZShtaW5lLmVkZ2VzLCBiYXNlLmVkZ2VzKSAmJiBzYW1lKG1pbmUucmVzdCwgYmFzZS5yZXN0KSkpIHJldHVybiB7IGRvYzogdGhlaXJzLCBjb3BpZXM6IFtdIH07XG4gIGlmIChzYW1lKHRoZWlycywgYmFzZSkpIHJldHVybiB7IGRvYzogbWluZSwgY29waWVzOiBbXSB9O1xuICBjb25zdCBoZWxkID0gby5oZWxkID8/IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBiZXNpZGU6IFJhd1tdID0gW107XG4gIGNvbnN0IG5vZGVzID0gbWVyZ2VMaXN0KGJhc2Uubm9kZXMsIG1pbmUubm9kZXMsIHRoZWlycy5ub2RlcywgaGVsZCwgKG0sIHQpID0+IHtcbiAgICBjb25zdCBhdCA9IGlzQ2FyZChtKSA/IHsgeDogbS54ICsgbS53aWR0aCArIEdBUCwgeTogbS55IH0gOiB7fTtcbiAgICBiZXNpZGUucHVzaCh7IC4uLnQsIC4uLmF0LCBpZDogbmV3SWQoKSB9KTtcbiAgfSk7XG4gIGNvbnN0IGtlcHQgPSBieUlkKG5vZGVzKTtcbiAgY29uc3QgW3dhcywgbm93XSA9IFtieUlkKGJhc2Uubm9kZXMpLCBieUlkKG1pbmUubm9kZXMpXTtcbiAgLy8gQSBsaW5lIHdob3NlIGNhcmQgd2FzIHRha2VuIGF3YXkgaGVyZSBnb2VzIHdpdGggaXQsIGFsc28gb25lIGRyYXduIHRoZXJlIGluIHRoZSBtZWFudGltZS5cbiAgY29uc3QgZ29uZSA9IChpZDogdW5rbm93bik6IGJvb2xlYW4gPT4gdHlwZW9mIGlkID09PSAnc3RyaW5nJyAmJiB3YXMuaGFzKGlkKSAmJiAhbm93LmhhcyhpZCkgJiYgIWtlcHQuaGFzKGlkKTtcbiAgY29uc3QgZWRnZXMgPSBtZXJnZUxpc3QoYmFzZS5lZGdlcywgbWluZS5lZGdlcywgdGhlaXJzLmVkZ2VzLCBoZWxkKS5maWx0ZXIoKGUpID0+IGlkT2YoZSkgPT09IG51bGwgfHwgIShnb25lKChlIGFzIFJhdykuZnJvbU5vZGUpIHx8IGdvbmUoKGUgYXMgUmF3KS50b05vZGUpKSk7XG4gIHJldHVybiB7IGRvYzogeyByZXN0OiBtZXJnZUl0ZW0oYmFzZS5yZXN0LCBtaW5lLnJlc3QsIHRoZWlycy5yZXN0KSwgbm9kZXM6IFsuLi5ub2RlcywgLi4uYmVzaWRlXSwgZWRnZXMgfSwgY29waWVzOiBiZXNpZGUubWFwKChjKSA9PiBjLmlkIGFzIHN0cmluZykgfTtcbn1cbiIsICIvLyBLZWVwcyBhbiBvcGVuIGNhbnZhcyBhbmQgaXRzIGZpbGUgaW4gc3RlcC4gVGhlIGZpbGUgbWF5IGJlIGNoYW5nZWQgYXQgYW55IG1vbWVudCBieSBhbiBhZ2VudCBvciBieSBPYnNpZGlhbiwgc28gd2hhdFxuLy8gaXMgb24gZGlzayBpcyByZWFkIGJlZm9yZSBldmVyeSB3cml0ZSwgYW5kIHRoZSB0d28gYXJlIG1lcmdlZDogbm90aGluZyBpcyB3cml0dGVuIG92ZXIgdW5zZWVuLlxuaW1wb3J0IHsgY2FyZE9mLCBwYXJzZSwgc2VyaWFsaXplLCB0ZXh0LCB0eXBlIERvYyB9IGZyb20gJy4vZm9ybWF0JztcbmltcG9ydCB7IHBhdGNoQ2FyZCB9IGZyb20gJy4vZWRpdCc7XG5pbXBvcnQgeyBtZXJnZSB9IGZyb20gJy4vbWVyZ2UnO1xuXG4vKiogVGhlIGZpbGUgYXMgdGhlIGtlZXBlciByZWFjaGVzIGl0LiAqL1xuZXhwb3J0IGludGVyZmFjZSBEaXNrIHtcbiAgcmVhZCgpOiBQcm9taXNlPHN0cmluZz47XG4gIHdyaXRlKHNvdXJjZTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbn1cblxuLyoqIENhcmRzIGluIHRoZSB1c2VyJ3MgaGFuZDogdGhlIHRleHQgZWFjaCBoYWQgd2hlbiBpdCB3YXMgcGlja2VkIHVwLiAqL1xuZXhwb3J0IHR5cGUgSGVsZCA9IFJlYWRvbmx5TWFwPHN0cmluZywgc3RyaW5nPjtcblxuZXhwb3J0IGludGVyZmFjZSBIb3N0IHtcbiAgaGVsZCgpOiBIZWxkO1xuICAvKiogV2hhdCBpcyBvbiBkaXNrIHdhcyB0YWtlbiBpbjogZHJhdyBhZ2Fpbi4gYGNvcGllc2AgYXJlIGNhcmRzIHdob3NlIHRleHQgd2FzIHdyaXR0ZW4gaW4gYm90aCBwbGFjZXMuICovXG4gIG9uVGFrZW4oY29waWVzOiBzdHJpbmdbXSk6IHZvaWQ7XG4gIC8qKiBUaGUgZmlsZSBjYW5ub3QgYmUgcmVhZCAob3IgY2FuIGFnYWluLCB3aXRoIG51bGwpLiBOb3RoaW5nIGlzIHdyaXR0ZW4gbWVhbndoaWxlLiAqL1xuICBvbkJyb2tlbih3aHk6IHN0cmluZyB8IG51bGwpOiB2b2lkO1xufVxuXG5leHBvcnQgY2xhc3MgS2VlcGVyIHtcbiAgZG9jOiBEb2M7XG4gIC8qKiBUaGUgY2FudmFzIGFzIGJvdGggc2lkZXMgbGFzdCBhZ3JlZWQgb24gaXQsIGFuZCB0aGUgZXhhY3QgdGV4dCBpdCB3YXMgcmVhZCBmcm9tIG9yIHdyaXR0ZW4gYXMuICovXG4gIHByaXZhdGUgYmFzZTogRG9jO1xuICBwcml2YXRlIHNvdXJjZTogc3RyaW5nO1xuICBwcml2YXRlIHdoeTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcnVubmluZzogUHJvbWlzZTx2b2lkPiB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGFnYWluID0gZmFsc2U7XG4gIC8qKiBBIHdyaXRlIG9mIG91cnMgaXMgdW5kZXIgd2F5OiB0aGUgZmlsZSBvbiBkaXNrIG1heSBiZSBoYWxmIG9mIGl0LiAqL1xuICBwcml2YXRlIHdyaXRpbmcgPSBmYWxzZTtcblxuICBwcml2YXRlIGNvbnN0cnVjdG9yKHNvdXJjZTogc3RyaW5nLCBwcml2YXRlIGRpc2s6IERpc2ssIHByaXZhdGUgaG9zdDogSG9zdCkge1xuICAgIHRoaXMuc291cmNlID0gc291cmNlO1xuICAgIHRoaXMuYmFzZSA9IHRoaXMuZG9jID0gcGFyc2Uoc291cmNlKTtcbiAgfVxuXG4gIC8qKiBUaHJvd3MgYFVucmVhZGFibGVgIHdoZW4gdGhlIGZpbGUgaXMgbm90IGEgY2FudmFzLiAqL1xuICBzdGF0aWMgb3Blbihzb3VyY2U6IHN0cmluZywgZGlzazogRGlzaywgaG9zdDogSG9zdCk6IEtlZXBlciB7XG4gICAgcmV0dXJuIG5ldyBLZWVwZXIoc291cmNlLCBkaXNrLCBob3N0KTtcbiAgfVxuXG4gIGdldCBicm9rZW4oKTogc3RyaW5nIHwgbnVsbCB7XG4gICAgcmV0dXJuIHRoaXMud2h5O1xuICB9XG5cbiAgLyoqIFNvbWV0aGluZyBoZXJlIGlzIG5vdCBpbiB0aGUgZmlsZSB5ZXQuICovXG4gIGdldCBkaXJ0eSgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5kb2MgIT09IHRoaXMuYmFzZSAmJiB0aGlzLm91dHB1dCgpICE9PSB0aGlzLnNvdXJjZTtcbiAgfVxuXG4gIC8qKiBUaGUgZmlsZSdzIHRleHQ6IGV4YWN0bHkgd2hhdCB3YXMgcmVhZCwgdW50aWwgc29tZXRoaW5nIGlzIGNoYW5nZWQuICovXG4gIG91dHB1dCgpOiBzdHJpbmcge1xuICAgIHJldHVybiB0aGlzLmRvYyA9PT0gdGhpcy5iYXNlID8gdGhpcy5zb3VyY2UgOiBzZXJpYWxpemUodGhpcy5kb2MpO1xuICB9XG5cbiAgLyoqIFRha2VzIGluIHdoYXQgaXMgb24gZGlzayBub3csIHdpdGggdGhlIGNoYW5nZXMgbWFkZSBoZXJlIG9uIHRvcC4gKi9cbiAgdGFrZShzb3VyY2U6IHN0cmluZyk6IHZvaWQge1xuICAgIGlmIChzb3VyY2UgPT09IHRoaXMuc291cmNlKSB7XG4gICAgICBpZiAodGhpcy53aHkgIT09IG51bGwpIHRoaXMuc2V0QnJva2VuKG51bGwpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBsZXQgdGhlaXJzOiBEb2M7XG4gICAgdHJ5IHtcbiAgICAgIHRoZWlycyA9IHBhcnNlKHNvdXJjZSk7XG4gICAgICAvLyBBIHByb2dyYW0gdGhhdCBlbXB0aWVzIHRoZSBmaWxlIGJlZm9yZSBpdCBmaWxscyBpdDogbm90IGEgZGVsZXRpb24gb2YgZXZlcnkgY2FyZC5cbiAgICAgIGlmICghc291cmNlLnRyaW0oKSAmJiB0aGlzLmJhc2Uubm9kZXMubGVuZ3RoKSB0aHJvdyBuZXcgRXJyb3IoJ1RoZSBmaWxlIGlzIGVtcHR5LicpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIHRoaXMuc2V0QnJva2VuKGUgaW5zdGFuY2VvZiBFcnJvciA/IGUubWVzc2FnZSA6IFN0cmluZyhlKSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IGhlbGQgPSB0aGlzLmhvc3QuaGVsZCgpO1xuICAgIC8vIEZvciBhIGNhcmQgaW4gaGFuZCwgXCJiZWZvcmVcIiBpcyB3aGVuIGl0IHdhcyBwaWNrZWQgdXA6IGEgd3JpdGUgbWFkZSBmcm9tIGFuIG9sZGVyIGNvcHkgb2YgdGhlIGZpbGUgdGhlbiBjaGFuZ2VzXG4gICAgLy8gbm90aGluZyBpbiBpdCwgYWxzbyB3aGVuIHNvbWUgb2Ygd2hhdCB3YXMgdHlwZWQgaXMgYWxyZWFkeSBzYXZlZC5cbiAgICBsZXQgYmFzZSA9IHRoaXMuYmFzZTtcbiAgICBmb3IgKGNvbnN0IFtpZCwgd2FzXSBvZiBoZWxkKSB7XG4gICAgICBjb25zdCBjYXJkID0gY2FyZE9mKGJhc2UsIGlkKTtcbiAgICAgIGlmIChjYXJkICYmIHR5cGVvZiBjYXJkLnRleHQgPT09ICdzdHJpbmcnICYmIHRleHQoY2FyZCwgJ3RleHQnKSAhPT0gd2FzKSBiYXNlID0gcGF0Y2hDYXJkKGJhc2UsIGlkLCB7IHRleHQ6IHdhcyB9KTtcbiAgICB9XG4gICAgY29uc3QgeyBkb2MsIGNvcGllcyB9ID0gbWVyZ2UoYmFzZSwgdGhpcy5kb2MsIHRoZWlycywgeyBoZWxkOiBuZXcgU2V0KGhlbGQua2V5cygpKSB9KTtcbiAgICB0aGlzLmRvYyA9IGRvYztcbiAgICB0aGlzLmJhc2UgPSB0aGVpcnM7XG4gICAgdGhpcy5zb3VyY2UgPSBzb3VyY2U7XG4gICAgdGhpcy5zZXRCcm9rZW4obnVsbCk7XG4gICAgdGhpcy5ob3N0Lm9uVGFrZW4oY29waWVzKTtcbiAgfVxuXG4gIHByaXZhdGUgc2V0QnJva2VuKHdoeTogc3RyaW5nIHwgbnVsbCk6IHZvaWQge1xuICAgIGlmICh3aHkgPT09IHRoaXMud2h5KSByZXR1cm47XG4gICAgdGhpcy53aHkgPSB3aHk7XG4gICAgdGhpcy5ob3N0Lm9uQnJva2VuKHdoeSk7XG4gIH1cblxuICAvKiogV3JpdGVzIHdoYXQgY2hhbmdlZC4gQ2FsbHMgdGhhdCBjb21lIHdoaWxlIGl0IHJ1bnMgYXJlIG9uZSBtb3JlIHJvdW5kIGFmdGVyIGl0LCBzbyB3cml0ZXMgbmV2ZXIgY3Jvc3MuICovXG4gIHNhdmUoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKHRoaXMucnVubmluZykge1xuICAgICAgdGhpcy5hZ2FpbiA9IHRydWU7XG4gICAgICByZXR1cm4gdGhpcy5ydW5uaW5nO1xuICAgIH1cbiAgICB0aGlzLnJ1bm5pbmcgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgZG8ge1xuICAgICAgICAgIHRoaXMuYWdhaW4gPSBmYWxzZTtcbiAgICAgICAgICBhd2FpdCB0aGlzLnJvdW5kKCk7XG4gICAgICAgIH0gd2hpbGUgKHRoaXMuYWdhaW4pO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgdGhpcy5ydW5uaW5nID0gbnVsbDtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHJldHVybiB0aGlzLnJ1bm5pbmc7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHJvdW5kKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICghdGhpcy5kaXJ0eSkgcmV0dXJuO1xuICAgIHRoaXMudGFrZShhd2FpdCB0aGlzLmRpc2sucmVhZCgpKTtcbiAgICBpZiAodGhpcy53aHkgIT09IG51bGwgfHwgIXRoaXMuZGlydHkpIHJldHVybjtcbiAgICBjb25zdCBbZG9jLCBvdXRdID0gW3RoaXMuZG9jLCB0aGlzLm91dHB1dCgpXTtcbiAgICB0aGlzLndyaXRpbmcgPSB0cnVlO1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCB0aGlzLmRpc2sud3JpdGUob3V0KTtcbiAgICB9IGZpbmFsbHkge1xuICAgICAgdGhpcy53cml0aW5nID0gZmFsc2U7XG4gICAgfVxuICAgIHRoaXMuYmFzZSA9IGRvYztcbiAgICB0aGlzLnNvdXJjZSA9IG91dDtcbiAgICAvLyBBbm90aGVyIHByb2dyYW0gbWF5IGhhdmUgd3JpdHRlbiB3aGlsZSB3ZSBkaWQsIGFuZCB0aGF0IGNoYW5nZSBpcyBub3QgYW5ub3VuY2VkIHRvIHVzLlxuICAgIHRoaXMudGFrZShhd2FpdCB0aGlzLmRpc2sucmVhZCgpKTtcbiAgICBpZiAodGhpcy5kaXJ0eSkgdGhpcy5hZ2FpbiA9IHRydWU7XG4gIH1cblxuICAvKiogU2F2ZXMgYXQgb25jZSwgZm9yIGEgd2luZG93IHRoYXQgaXMgY2xvc2luZzogbm90aGluZyB0aGF0IHdhaXRzIHdvdWxkIGZpbmlzaC4gKi9cbiAgZmx1c2goZGlzazogeyByZWFkKCk6IHN0cmluZzsgd3JpdGUoc291cmNlOiBzdHJpbmcpOiB2b2lkIH0pOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuZGlydHkpIHJldHVybjtcbiAgICBjb25zdCBzb3VyY2UgPSBkaXNrLnJlYWQoKTtcbiAgICBsZXQgb3VycyA9IGZhbHNlO1xuICAgIGlmICh0aGlzLndyaXRpbmcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIG91cnMgPSAhc291cmNlLnRyaW0oKTtcbiAgICAgICAgcGFyc2Uoc291cmNlKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICBvdXJzID0gdHJ1ZTtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKCFvdXJzKSB0aGlzLnRha2Uoc291cmNlKTtcbiAgICBpZiAodGhpcy53aHkgIT09IG51bGwpIHJldHVybjtcbiAgICBkaXNrLndyaXRlKHRoaXMub3V0cHV0KCkpO1xuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFDQSxJQUFBQSxtQkFBaUQ7QUFDakQsSUFBQUMsbUJBQW1COzs7QUM2QlosSUFBTSxRQUFhLEVBQUUsTUFBTSxDQUFDLEdBQUcsT0FBTyxDQUFDLEdBQUcsT0FBTyxDQUFDLEVBQUU7QUFFM0QsSUFBTSxXQUFXLENBQUMsTUFBNkMsT0FBTyxNQUFNLFlBQVksTUFBTSxRQUFRLENBQUMsTUFBTSxRQUFRLENBQUM7QUFDdEgsSUFBTSxXQUFXLENBQUMsTUFBNEIsT0FBTyxNQUFNLFlBQVksT0FBTyxTQUFTLENBQUM7QUFFakYsSUFBTSxPQUFPLENBQUMsTUFBK0IsU0FBUyxDQUFDLEtBQUssT0FBTyxFQUFFLE9BQU8sWUFBWSxFQUFFLEtBQUssRUFBRSxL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TSxLQUFLLE9BQU8sT0FBTyxJQUFJLEtBQUssR0FBRyxPQUFPLElBQUk7QUFDaEQsUUFBSSxPQUFPLEdBQUcsRUFBRTtBQUNoQixhQUFTLElBQUksR0FBRyxLQUFLLElBQUksTUFBTSxzQkFBc0IsSUFBSSxHQUFHLElBQUssUUFBTyxHQUFHLEVBQUUsWUFBWSxDQUFDO0FBQzFGLFFBQUk7QUFDRixZQUFNLEtBQUssSUFBSSxVQUFVLFFBQVEsS0FBSyxFQUFFLFNBQVMsTUFBTSxLQUFLLElBQUksTUFBTSxPQUFPLE1BQU0sSUFBSSxDQUFDO0FBQUEsSUFDMUYsU0FBUyxHQUFHO0FBQ1YsMEJBQUcsT0FBTyxpQ0FBaUMsYUFBYSxRQUFRLEVBQUUsVUFBVSxPQUFPLENBQUMsQ0FBQyxJQUFJLEVBQUUsTUFBTSxRQUFRLENBQUM7QUFBQSxJQUM1RztBQUFBLEVBQ0Y7QUFBQTtBQUFBLEVBR0EsTUFBYyxTQUF3QjtBQUNwQyxVQUFNLFVBQVUsS0FBSyxRQUFRLE9BQU8sQ0FBQztBQUNyQyxVQUFNLE9BQU8sSUFBSSxJQUFJLEtBQUssSUFBSSxVQUFVLGdCQUFnQixnQkFBZ0IsRUFBRSxRQUFRLENBQUMsTUFBTyxFQUFFLGdCQUFnQixjQUFjLEVBQUUsS0FBSyxPQUFPLENBQUMsQ0FBQyxFQUFFLEtBQUssTUFBTSxFQUFFLElBQUksQ0FBVSxJQUFJLENBQUMsQ0FBRSxDQUFDO0FBQy9LLGVBQVcsUUFBUSxLQUFLLE9BQU8sRUFBRyxZQUFXLEtBQUssUUFBUyxNQUFLLFFBQVEsRUFBRSxNQUFNLEVBQUUsRUFBRTtBQUNwRixlQUFXLFFBQVEsS0FBSyxJQUFJLE1BQU0sU0FBUyxHQUFHO0FBQzVDLFVBQUksS0FBSyxjQUFjLFlBQVksS0FBSyxJQUFJLElBQWEsRUFBRztBQUM1RCxZQUFNLEtBQUssSUFBSSxNQUFNLFFBQVEsTUFBTSxDQUFDLFdBQVc7QUFDN0MsWUFBSTtBQUNGLGdCQUFNLE1BQU0sTUFBTSxNQUFNO0FBQ3hCLGdCQUFNLE9BQU8sUUFBUSxPQUFPLENBQUMsR0FBRyxNQUFNLFdBQVcsR0FBRyxFQUFFLE1BQU0sRUFBRSxFQUFFLEdBQUcsR0FBRztBQUN0RSxpQkFBTyxTQUFTLE1BQU0sU0FBUyxVQUFVLElBQUk7QUFBQSxRQUMvQyxRQUFRO0FBQ04saUJBQU87QUFBQSxRQUNUO0FBQUEsTUFDRixDQUFDLEVBQUUsTUFBTSxDQUFDLE1BQWUsUUFBUSxNQUFNLFdBQVcsS0FBSyxNQUFNLENBQUMsQ0FBQztBQUFBLElBQ2pFO0FBQUEsRUFDRjtBQUNGOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIiwgInNhbWUiLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJpbXBvcnRfb2JzaWRpYW4iLCAiYXBwTmFtZSIsICJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9vYnNpZGlhbiIsICJpbXBvcnRfaGVsZW5pdGUiLCAibWlkZGxlIl0KfQo=
