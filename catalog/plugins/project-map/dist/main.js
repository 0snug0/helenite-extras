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
  default: () => ProjectMapPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian3 = require("obsidian");
var import_helenite2 = require("helenite");

// src/graph.ts
var KINDS = ["ticket", "session", "note"];
var time = (iso) => Date.parse(iso ?? "");
function buildGraph({ tickets, here, all, notes, resolved }) {
  const dots = [];
  const add2 = (d) => dots.push({ big: false, ...d, links: 0 }) - 1;
  const byId = /* @__PURE__ */ new Map();
  for (const t of tickets) {
    if (!all && here !== null && t.vault !== here || byId.has(t.id)) continue;
    const at2 = [time(t.created), time(t.moves?.[0]?.at), time(t.closed)].find(Number.isFinite) ?? 0;
    byId.set(t.id, add2({ key: `ticket:${t.id}`, kind: "ticket", title: `${t.id} ${t.title}`, at: at2, big: t.kind === "initiative", ticket: t }));
  }
  const byPath = /* @__PURE__ */ new Map();
  const bySession = /* @__PURE__ */ new Map();
  for (const n of notes) {
    const kind = n.session ? "session" : "note";
    const i = add2({ key: `${kind}:${n.path}`, kind, title: n.title, at: n.at, path: n.path, ids: n.session });
    byPath.set(n.path, i);
    for (const id of n.session ?? []) if (id && !bySession.has(id)) bySession.set(id, i);
  }
  const seen = /* @__PURE__ */ new Set();
  const links = [];
  const join = (a2, b) => {
    if (a2 === void 0 || b === void 0 || a2 === b) return;
    const pair = a2 < b ? `${a2} ${b}` : `${b} ${a2}`;
    if (seen.has(pair)) return;
    seen.add(pair);
    links.push([a2, b]);
  };
  for (const [id, i] of byId) {
    const t = dots[i].ticket;
    join(byId.get(t.parent ?? ""), i);
    for (const b of t.blockers ?? []) join(byId.get(b), i);
    join(bySession.get(t.by ?? ""), byId.get(id));
    join(i, bySession.get(t.session ?? ""));
    if (t.vault !== here) continue;
    for (const path of t.docs ?? []) {
      const doc = byPath.get(path);
      join(i, doc);
      const closed = time(t.closed);
      if (doc !== void 0 && closed < dots[doc].at) dots[doc].at = closed;
    }
  }
  for (const [from, to] of Object.entries(resolved)) {
    const a2 = byPath.get(from);
    if (a2 !== void 0) for (const path of Object.keys(to)) join(a2, byPath.get(path));
  }
  for (const [a2, b] of links) {
    dots[a2].links++;
    dots[b].links++;
  }
  const at = /* @__PURE__ */ new Map();
  const kept = dots.filter((d, i) => d.links > 0 && at.set(i, at.size));
  return { dots: kept, links: links.map(([a2, b]) => [at.get(a2), at.get(b)]) };
}
function neighbours(g) {
  const near = g.dots.map(() => []);
  for (const [a2, b] of g.links) {
    near[a2].push(b);
    near[b].push(a2);
  }
  return near;
}

// src/notes.ts
var text = (v) => typeof v === "string" || typeof v === "number" ? String(v) : "";
function readNotes(app) {
  return app.vault.getMarkdownFiles().map((file) => {
    const fm = app.metadataCache.getFileCache(file)?.frontmatter;
    const made = [file.stat.ctime, file.stat.mtime, Date.parse(text(fm?.created) || text(fm?.started))].filter((t) => t > 0);
    const at = made.length ? Math.min(...made) : Date.now();
    if (fm?.helenite !== "session") return { path: file.path, title: file.basename, at };
    const session = [text(fm.helenite_session), text(fm.session_id)].filter(Boolean);
    return { path: file.path, title: text(fm.title) || file.basename, at, session };
  });
}

// src/queue.ts
function find(getPlugin) {
  const q = getPlugin("core-work-queue");
  return q && Array.isArray(q.snapshot?.tickets) ? q : null;
}
function readQueue(getPlugin) {
  const q = find(getPlugin);
  if (!q) return { tickets: [], here: null };
  let here = null;
  try {
    here = q.vaultId?.();
  } catch {
  }
  const known = typeof here === "string" && here ? here : null;
  const tickets = known && Array.isArray(q.snapshot.all) ? q.snapshot.all : q.snapshot.tickets;
  return { tickets, here: known };
}
async function openTicket(getPlugin, id) {
  const queue = find(getPlugin);
  if (typeof queue?.openTicket !== "function") return false;
  try {
    return !!await queue.openTicket(id);
  } catch {
    return false;
  }
}

// src/running.ts
var SETTLE_MS = 500;
var EVERY_MS = 6e4;
var Running = class {
  constructor(source, changed) {
    this.source = source;
    this.changed = changed;
  }
  source;
  changed;
  live = /* @__PURE__ */ new Map();
  heard = /* @__PURE__ */ new Set();
  soon = 0;
  /** Follows the bridge. Returns how to stop. */
  follow() {
    if (typeof this.source?.onStatus !== "function") return () => {
    };
    const off = this.source.onStatus((e) => {
      this.heard.add(e.sessionId);
      window.clearTimeout(this.soon);
      this.soon = window.setTimeout(() => void this.read(), SETTLE_MS);
      if (this.live.get(e.sessionId) === e.status) return;
      this.live.set(e.sessionId, e.status);
      this.changed();
    });
    void this.read();
    void this.source.whenConnected?.().then(() => this.read()).catch(() => {
    });
    const timer2 = window.setInterval(() => void this.read(), EVERY_MS);
    return () => {
      off?.();
      window.clearTimeout(this.soon);
      window.clearInterval(timer2);
    };
  }
  /** The first of a session's ids that the bridge knows says how it stands. */
  status(ids) {
    for (const id of ids ?? []) if (this.live.has(id)) return this.live.get(id);
    return void 0;
  }
  async read() {
    this.heard.clear();
    const list = await Promise.resolve(this.source?.sessions?.({ all: true })).catch(() => null);
    if (!Array.isArray(list)) return;
    const next = /* @__PURE__ */ new Map();
    for (const x2 of list) if (x2.observed) next.set(x2.sessionId, x2.status);
    for (const id of this.heard) next.set(id, this.live.get(id));
    const same = next.size === this.live.size && [...next].every(([id, s]) => this.live.get(id) === s);
    this.live = next;
    if (!same) this.changed();
  }
};

// src/view.ts
var import_obsidian2 = require("obsidian");
var import_helenite = require("helenite");

// ../../../node_modules/.pnpm/d3-quadtree@3.0.2/node_modules/d3-quadtree/dist/d3-quadtree.mjs
function tree_add(d) {
  const x2 = +this._x.call(null, d), y2 = +this._y.call(null, d);
  return add(this.cover(x2, y2), x2, y2, d);
}
function add(tree, x2, y2, d) {
  if (isNaN(x2) || isNaN(y2)) return tree;
  var parent, node = tree._root, leaf = { data: d }, x0 = tree._x0, y0 = tree._y0, x1 = tree._x1, y1 = tree._y1, xm, ym, xp, yp, right, bottom, i, j;
  if (!node) return tree._root = leaf, tree;
  while (node.length) {
    if (right = x2 >= (xm = (x0 + x1) / 2)) x0 = xm;
    else x1 = xm;
    if (bottom = y2 >= (ym = (y0 + y1) / 2)) y0 = ym;
    else y1 = ym;
    if (parent = node, !(node = node[i = bottom << 1 | right])) return parent[i] = leaf, tree;
  }
  xp = +tree._x.call(null, node.data);
  yp = +tree._y.call(null, node.data);
  if (x2 === xp && y2 === yp) return leaf.next = node, parent ? parent[i] = leaf : tree._root = leaf, tree;
  do {
    parent = parent ? parent[i] = new Array(4) : tree._root = new Array(4);
    if (right = x2 >= (xm = (x0 + x1) / 2)) x0 = xm;
    else x1 = xm;
    if (bottom = y2 >= (ym = (y0 + y1) / 2)) y0 = ym;
    else y1 = ym;
  } while ((i = bottom << 1 | right) === (j = (yp >= ym) << 1 | xp >= xm));
  return parent[j] = node, parent[i] = leaf, tree;
}
function addAll(data) {
  if (!Array.isArray(data)) data = Array.from(data);
  const n = data.length;
  const xz = new Float64Array(n);
  const yz = new Float64Array(n);
  let x0 = Infinity, y0 = x0, x1 = -x0, y1 = x1;
  for (let i = 0, d, x2, y2; i < n; ++i) {
    if (isNaN(x2 = +this._x.call(null, d = data[i])) || isNaN(y2 = +this._y.call(null, d))) {
      xz[i] = NaN;
      continue;
    }
    xz[i] = x2;
    yz[i] = y2;
    if (x2 < x0) x0 = x2;
    if (x2 > x1) x1 = x2;
    if (y2 < y0) y0 = y2;
    if (y2 > y1) y1 = y2;
  }
  if (x0 > x1 || y0 > y1) return this;
  this.cover(x0, y0).cover(x1, y1);
  for (let i = 0; i < n; ++i) {
    add(this, xz[i], yz[i], data[i]);
  }
  return this;
}
function tree_cover(x2, y2) {
  if (isNaN(x2 = +x2) || isNaN(y2 = +y2)) return this;
  var x0 = this._x0, y0 = this._y0, x1 = this._x1, y1 = this._y1;
  if (isNaN(x0)) {
    x1 = (x0 = Math.floor(x2)) + 1;
    y1 = (y0 = Math.floor(y2)) + 1;
  } else {
    var z = x1 - x0 || 1, node = this._root, parent, i;
    while (x0 > x2 || x2 >= x1 || y0 > y2 || y2 >= y1) {
      i = (y2 < y0) << 1 | x2 < x0;
      parent = new Array(4), parent[i] = node, node = parent, z *= 2;
      switch (i) {
        case 0:
          x1 = x0 + z, y1 = y0 + z;
          break;
        case 1:
          x0 = x1 - z, y1 = y0 + z;
          break;
        case 2:
          x1 = x0 + z, y0 = y1 - z;
          break;
        case 3:
          x0 = x1 - z, y0 = y1 - z;
          break;
      }
    }
    if (this._root && this._root.length) this._root = node;
  }
  this._x0 = x0;
  this._y0 = y0;
  this._x1 = x1;
  this._y1 = y1;
  return this;
}
function tree_data() {
  var data = [];
  this.visit(function(node) {
    if (!node.length) do
      data.push(node.data);
    while (node = node.next);
  });
  return data;
}
function tree_extent(_) {
  return arguments.length ? this.cover(+_[0][0], +_[0][1]).cover(+_[1][0], +_[1][1]) : isNaN(this._x0) ? void 0 : [[this._x0, this._y0], [this._x1, this._y1]];
}
function Quad(node, x0, y0, x1, y1) {
  this.node = node;
  this.x0 = x0;
  this.y0 = y0;
  this.x1 = x1;
  this.y1 = y1;
}
function tree_find(x2, y2, radius2) {
  var data, x0 = this._x0, y0 = this._y0, x1, y1, x22, y22, x3 = this._x1, y3 = this._y1, quads = [], node = this._root, q, i;
  if (node) quads.push(new Quad(node, x0, y0, x3, y3));
  if (radius2 == null) radius2 = Infinity;
  else {
    x0 = x2 - radius2, y0 = y2 - radius2;
    x3 = x2 + radius2, y3 = y2 + radius2;
    radius2 *= radius2;
  }
  while (q = quads.pop()) {
    if (!(node = q.node) || (x1 = q.x0) > x3 || (y1 = q.y0) > y3 || (x22 = q.x1) < x0 || (y22 = q.y1) < y0) continue;
    if (node.length) {
      var xm = (x1 + x22) / 2, ym = (y1 + y22) / 2;
      quads.push(
        new Quad(node[3], xm, ym, x22, y22),
        new Quad(node[2], x1, ym, xm, y22),
        new Quad(node[1], xm, y1, x22, ym),
        new Quad(node[0], x1, y1, xm, ym)
      );
      if (i = (y2 >= ym) << 1 | x2 >= xm) {
        q = quads[quads.length - 1];
        quads[quads.length - 1] = quads[quads.length - 1 - i];
        quads[quads.length - 1 - i] = q;
      }
    } else {
      var dx = x2 - +this._x.call(null, node.data), dy = y2 - +this._y.call(null, node.data), d2 = dx * dx + dy * dy;
      if (d2 < radius2) {
        var d = Math.sqrt(radius2 = d2);
        x0 = x2 - d, y0 = y2 - d;
        x3 = x2 + d, y3 = y2 + d;
        data = node.data;
      }
    }
  }
  return data;
}
function tree_remove(d) {
  if (isNaN(x2 = +this._x.call(null, d)) || isNaN(y2 = +this._y.call(null, d))) return this;
  var parent, node = this._root, retainer, previous, next, x0 = this._x0, y0 = this._y0, x1 = this._x1, y1 = this._y1, x2, y2, xm, ym, right, bottom, i, j;
  if (!node) return this;
  if (node.length) while (true) {
    if (right = x2 >= (xm = (x0 + x1) / 2)) x0 = xm;
    else x1 = xm;
    if (bottom = y2 >= (ym = (y0 + y1) / 2)) y0 = ym;
    else y1 = ym;
    if (!(parent = node, node = node[i = bottom << 1 | right])) return this;
    if (!node.length) break;
    if (parent[i + 1 & 3] || parent[i + 2 & 3] || parent[i + 3 & 3]) retainer = parent, j = i;
  }
  while (node.data !== d) if (!(previous = node, node = node.next)) return this;
  if (next = node.next) delete node.next;
  if (previous) return next ? previous.next = next : delete previous.next, this;
  if (!parent) return this._root = next, this;
  next ? parent[i] = next : delete parent[i];
  if ((node = parent[0] || parent[1] || parent[2] || parent[3]) && node === (parent[3] || parent[2] || parent[1] || parent[0]) && !node.length) {
    if (retainer) retainer[j] = node;
    else this._root = node;
  }
  return this;
}
function removeAll(data) {
  for (var i = 0, n = data.length; i < n; ++i) this.remove(data[i]);
  return this;
}
function tree_root() {
  return this._root;
}
function tree_size() {
  var size = 0;
  this.visit(function(node) {
    if (!node.length) do
      ++size;
    while (node = node.next);
  });
  return size;
}
function tree_visit(callback) {
  var quads = [], q, node = this._root, child, x0, y0, x1, y1;
  if (node) quads.push(new Quad(node, this._x0, this._y0, this._x1, this._y1));
  while (q = quads.pop()) {
    if (!callback(node = q.node, x0 = q.x0, y0 = q.y0, x1 = q.x1, y1 = q.y1) && node.length) {
      var xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
      if (child = node[3]) quads.push(new Quad(child, xm, ym, x1, y1));
      if (child = node[2]) quads.push(new Quad(child, x0, ym, xm, y1));
      if (child = node[1]) quads.push(new Quad(child, xm, y0, x1, ym));
      if (child = node[0]) quads.push(new Quad(child, x0, y0, xm, ym));
    }
  }
  return this;
}
function tree_visitAfter(callback) {
  var quads = [], next = [], q;
  if (this._root) quads.push(new Quad(this._root, this._x0, this._y0, this._x1, this._y1));
  while (q = quads.pop()) {
    var node = q.node;
    if (node.length) {
      var child, x0 = q.x0, y0 = q.y0, x1 = q.x1, y1 = q.y1, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
      if (child = node[0]) quads.push(new Quad(child, x0, y0, xm, ym));
      if (child = node[1]) quads.push(new Quad(child, xm, y0, x1, ym));
      if (child = node[2]) quads.push(new Quad(child, x0, ym, xm, y1));
      if (child = node[3]) quads.push(new Quad(child, xm, ym, x1, y1));
    }
    next.push(q);
  }
  while (q = next.pop()) {
    callback(q.node, q.x0, q.y0, q.x1, q.y1);
  }
  return this;
}
function defaultX(d) {
  return d[0];
}
function tree_x(_) {
  return arguments.length ? (this._x = _, this) : this._x;
}
function defaultY(d) {
  return d[1];
}
function tree_y(_) {
  return arguments.length ? (this._y = _, this) : this._y;
}
function quadtree(nodes, x2, y2) {
  var tree = new Quadtree(x2 == null ? defaultX : x2, y2 == null ? defaultY : y2, NaN, NaN, NaN, NaN);
  return nodes == null ? tree : tree.addAll(nodes);
}
function Quadtree(x2, y2, x0, y0, x1, y1) {
  this._x = x2;
  this._y = y2;
  this._x0 = x0;
  this._y0 = y0;
  this._x1 = x1;
  this._y1 = y1;
  this._root = void 0;
}
function leaf_copy(leaf) {
  var copy = { data: leaf.data }, next = copy;
  while (leaf = leaf.next) next = next.next = { data: leaf.data };
  return copy;
}
var treeProto = quadtree.prototype = Quadtree.prototype;
treeProto.copy = function() {
  var copy = new Quadtree(this._x, this._y, this._x0, this._y0, this._x1, this._y1), node = this._root, nodes, child;
  if (!node) return copy;
  if (!node.length) return copy._root = leaf_copy(node), copy;
  nodes = [{ source: node, target: copy._root = new Array(4) }];
  while (node = nodes.pop()) {
    for (var i = 0; i < 4; ++i) {
      if (child = node.source[i]) {
        if (child.length) nodes.push({ source: child, target: node.target[i] = new Array(4) });
        else node.target[i] = leaf_copy(child);
      }
    }
  }
  return copy;
};
treeProto.add = tree_add;
treeProto.addAll = addAll;
treeProto.cover = tree_cover;
treeProto.data = tree_data;
treeProto.extent = tree_extent;
treeProto.find = tree_find;
treeProto.remove = tree_remove;
treeProto.removeAll = removeAll;
treeProto.root = tree_root;
treeProto.size = tree_size;
treeProto.visit = tree_visit;
treeProto.visitAfter = tree_visitAfter;
treeProto.x = tree_x;
treeProto.y = tree_y;

// ../../../node_modules/.pnpm/d3-dispatch@3.0.2/node_modules/d3-dispatch/dist/d3-dispatch.mjs
var noop = { value: () => {
} };
function dispatch() {
  for (var i = 0, n = arguments.length, _ = {}, t; i < n; ++i) {
    if (!(t = arguments[i] + "") || t in _ || /[\s.]/.test(t)) throw new Error("illegal type: " + t);
    _[t] = [];
  }
  return new Dispatch(_);
}
function Dispatch(_) {
  this._ = _;
}
function parseTypenames(typenames, types) {
  return typenames.trim().split(/^|\s+/).map(function(t) {
    var name = "", i = t.indexOf(".");
    if (i >= 0) name = t.slice(i + 1), t = t.slice(0, i);
    if (t && !types.hasOwnProperty(t)) throw new Error("unknown type: " + t);
    return { type: t, name };
  });
}
Dispatch.prototype = dispatch.prototype = {
  constructor: Dispatch,
  on: function(typename, callback) {
    var _ = this._, T = parseTypenames(typename + "", _), t, i = -1, n = T.length;
    if (arguments.length < 2) {
      while (++i < n) if ((t = (typename = T[i]).type) && (t = get(_[t], typename.name))) return t;
      return;
    }
    if (callback != null && typeof callback !== "function") throw new Error("invalid callback: " + callback);
    while (++i < n) {
      if (t = (typename = T[i]).type) _[t] = set(_[t], typename.name, callback);
      else if (callback == null) for (t in _) _[t] = set(_[t], typename.name, null);
    }
    return this;
  },
  copy: function() {
    var copy = {}, _ = this._;
    for (var t in _) copy[t] = _[t].slice();
    return new Dispatch(copy);
  },
  call: function(type, that) {
    if ((n = arguments.length - 2) > 0) for (var args = new Array(n), i = 0, n, t; i < n; ++i) args[i] = arguments[i + 2];
    if (!this._.hasOwnProperty(type)) throw new Error("unknown type: " + type);
    for (t = this._[type], i = 0, n = t.length; i < n; ++i) t[i].value.apply(that, args);
  },
  apply: function(type, that, args) {
    if (!this._.hasOwnProperty(type)) throw new Error("unknown type: " + type);
    for (var t = this._[type], i = 0, n = t.length; i < n; ++i) t[i].value.apply(that, args);
  }
};
function get(type, name) {
  for (var i = 0, n = type.length, c2; i < n; ++i) {
    if ((c2 = type[i]).name === name) {
      return c2.value;
    }
  }
}
function set(type, name, callback) {
  for (var i = 0, n = type.length; i < n; ++i) {
    if (type[i].name === name) {
      type[i] = noop, type = type.slice(0, i).concat(type.slice(i + 1));
      break;
    }
  }
  if (callback != null) type.push({ name, value: callback });
  return type;
}

// ../../../node_modules/.pnpm/d3-timer@3.0.2/node_modules/d3-timer/dist/d3-timer.mjs
var frame = 0;
var timeout$1 = 0;
var interval$1 = 0;
var pokeDelay = 1e3;
var taskHead;
var taskTail;
var clockLast = 0;
var clockNow = 0;
var clockSkew = 0;
var clock = typeof performance === "object" && performance.now ? performance : Date;
var setFrame = typeof window === "object" && window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : function(f) {
  setTimeout(f, 17);
};
function now() {
  return clockNow || (setFrame(clearNow), clockNow = clock.now() + clockSkew);
}
function clearNow() {
  clockNow = 0;
}
function Timer() {
  this._call = this._time = this._next = null;
}
Timer.prototype = timer.prototype = {
  constructor: Timer,
  restart: function(callback, delay, time2) {
    if (typeof callback !== "function") throw new TypeError("callback is not a function");
    time2 = (time2 == null ? now() : +time2) + (delay == null ? 0 : +delay);
    if (!this._next && taskTail !== this) {
      if (taskTail) taskTail._next = this;
      else taskHead = this;
      taskTail = this;
    }
    this._call = callback;
    this._time = time2;
    sleep();
  },
  stop: function() {
    if (this._call) {
      this._call = null;
      this._time = Infinity;
      sleep();
    }
  }
};
function timer(callback, delay, time2) {
  var t = new Timer();
  t.restart(callback, delay, time2);
  return t;
}
function timerFlush() {
  now();
  ++frame;
  var t = taskHead, e;
  while (t) {
    if ((e = clockNow - t._time) >= 0) t._call.call(void 0, e);
    t = t._next;
  }
  --frame;
}
function wake() {
  clockNow = (clockLast = clock.now()) + clockSkew;
  frame = timeout$1 = 0;
  try {
    timerFlush();
  } finally {
    frame = 0;
    nap();
    clockNow = 0;
  }
}
function poke() {
  var now2 = clock.now(), delay = now2 - clockLast;
  if (delay > pokeDelay) clockSkew -= delay, clockLast = now2;
}
function nap() {
  var t0, t1 = taskHead, t2, time2 = Infinity;
  while (t1) {
    if (t1._call) {
      if (time2 > t1._time) time2 = t1._time;
      t0 = t1, t1 = t1._next;
    } else {
      t2 = t1._next, t1._next = null;
      t1 = t0 ? t0._next = t2 : taskHead = t2;
    }
  }
  taskTail = t0;
  sleep(time2);
}
function sleep(time2) {
  if (frame) return;
  if (timeout$1) timeout$1 = clearTimeout(timeout$1);
  var delay = time2 - clockNow;
  if (delay > 24) {
    if (time2 < Infinity) timeout$1 = setTimeout(wake, Math.ceil(time2 - clock.now() - clockSkew) + 1);
    if (interval$1) interval$1 = clearInterval(interval$1);
  } else {
    if (!interval$1) clockLast = clock.now(), interval$1 = setInterval(poke, pokeDelay);
    frame = 1, setFrame(wake);
  }
}

// ../../../node_modules/.pnpm/d3-force@3.0.1/node_modules/d3-force/dist/d3-force.mjs
function constant(x2) {
  return function() {
    return x2;
  };
}
function jiggle(random) {
  return (random() - 0.5) * 1e-6;
}
function x$2(d) {
  return d.x + d.vx;
}
function y$2(d) {
  return d.y + d.vy;
}
function collide(radius2) {
  var nodes, radii, random, strength = 1, iterations = 1;
  if (typeof radius2 !== "function") radius2 = constant(radius2 == null ? 1 : +radius2);
  function force() {
    var i, n = nodes.length, tree, node, xi, yi, ri, ri2;
    for (var k = 0; k < iterations; ++k) {
      tree = quadtree(nodes, x$2, y$2).visitAfter(prepare);
      for (i = 0; i < n; ++i) {
        node = nodes[i];
        ri = radii[node.index], ri2 = ri * ri;
        xi = node.x + node.vx;
        yi = node.y + node.vy;
        tree.visit(apply);
      }
    }
    function apply(quad, x0, y0, x1, y1) {
      var data = quad.data, rj = quad.r, r = ri + rj;
      if (data) {
        if (data.index > node.index) {
          var x2 = xi - data.x - data.vx, y2 = yi - data.y - data.vy, l = x2 * x2 + y2 * y2;
          if (l < r * r) {
            if (x2 === 0) x2 = jiggle(random), l += x2 * x2;
            if (y2 === 0) y2 = jiggle(random), l += y2 * y2;
            l = (r - (l = Math.sqrt(l))) / l * strength;
            node.vx += (x2 *= l) * (r = (rj *= rj) / (ri2 + rj));
            node.vy += (y2 *= l) * r;
            data.vx -= x2 * (r = 1 - r);
            data.vy -= y2 * r;
          }
        }
        return;
      }
      return x0 > xi + r || x1 < xi - r || y0 > yi + r || y1 < yi - r;
    }
  }
  function prepare(quad) {
    if (quad.data) return quad.r = radii[quad.data.index];
    for (var i = quad.r = 0; i < 4; ++i) {
      if (quad[i] && quad[i].r > quad.r) {
        quad.r = quad[i].r;
      }
    }
  }
  function initialize() {
    if (!nodes) return;
    var i, n = nodes.length, node;
    radii = new Array(n);
    for (i = 0; i < n; ++i) node = nodes[i], radii[node.index] = +radius2(node, i, nodes);
  }
  force.initialize = function(_nodes, _random) {
    nodes = _nodes;
    random = _random;
    initialize();
  };
  force.iterations = function(_) {
    return arguments.length ? (iterations = +_, force) : iterations;
  };
  force.strength = function(_) {
    return arguments.length ? (strength = +_, force) : strength;
  };
  force.radius = function(_) {
    return arguments.length ? (radius2 = typeof _ === "function" ? _ : constant(+_), initialize(), force) : radius2;
  };
  return force;
}
function index(d) {
  return d.index;
}
function find2(nodeById, nodeId) {
  var node = nodeById.get(nodeId);
  if (!node) throw new Error("node not found: " + nodeId);
  return node;
}
function link(links) {
  var id = index, strength = defaultStrength, strengths, distance = constant(30), distances, nodes, count, bias, random, iterations = 1;
  if (links == null) links = [];
  function defaultStrength(link2) {
    return 1 / Math.min(count[link2.source.index], count[link2.target.index]);
  }
  function force(alpha) {
    for (var k = 0, n = links.length; k < iterations; ++k) {
      for (var i = 0, link2, source, target, x2, y2, l, b; i < n; ++i) {
        link2 = links[i], source = link2.source, target = link2.target;
        x2 = target.x + target.vx - source.x - source.vx || jiggle(random);
        y2 = target.y + target.vy - source.y - source.vy || jiggle(random);
        l = Math.sqrt(x2 * x2 + y2 * y2);
        l = (l - distances[i]) / l * alpha * strengths[i];
        x2 *= l, y2 *= l;
        target.vx -= x2 * (b = bias[i]);
        target.vy -= y2 * b;
        source.vx += x2 * (b = 1 - b);
        source.vy += y2 * b;
      }
    }
  }
  function initialize() {
    if (!nodes) return;
    var i, n = nodes.length, m2 = links.length, nodeById = new Map(nodes.map((d, i2) => [id(d, i2, nodes), d])), link2;
    for (i = 0, count = new Array(n); i < m2; ++i) {
      link2 = links[i], link2.index = i;
      if (typeof link2.source !== "object") link2.source = find2(nodeById, link2.source);
      if (typeof link2.target !== "object") link2.target = find2(nodeById, link2.target);
      count[link2.source.index] = (count[link2.source.index] || 0) + 1;
      count[link2.target.index] = (count[link2.target.index] || 0) + 1;
    }
    for (i = 0, bias = new Array(m2); i < m2; ++i) {
      link2 = links[i], bias[i] = count[link2.source.index] / (count[link2.source.index] + count[link2.target.index]);
    }
    strengths = new Array(m2), initializeStrength();
    distances = new Array(m2), initializeDistance();
  }
  function initializeStrength() {
    if (!nodes) return;
    for (var i = 0, n = links.length; i < n; ++i) {
      strengths[i] = +strength(links[i], i, links);
    }
  }
  function initializeDistance() {
    if (!nodes) return;
    for (var i = 0, n = links.length; i < n; ++i) {
      distances[i] = +distance(links[i], i, links);
    }
  }
  force.initialize = function(_nodes, _random) {
    nodes = _nodes;
    random = _random;
    initialize();
  };
  force.links = function(_) {
    return arguments.length ? (links = _, initialize(), force) : links;
  };
  force.id = function(_) {
    return arguments.length ? (id = _, force) : id;
  };
  force.iterations = function(_) {
    return arguments.length ? (iterations = +_, force) : iterations;
  };
  force.strength = function(_) {
    return arguments.length ? (strength = typeof _ === "function" ? _ : constant(+_), initializeStrength(), force) : strength;
  };
  force.distance = function(_) {
    return arguments.length ? (distance = typeof _ === "function" ? _ : constant(+_), initializeDistance(), force) : distance;
  };
  return force;
}
var a = 1664525;
var c = 1013904223;
var m = 4294967296;
function lcg() {
  let s = 1;
  return () => (s = (a * s + c) % m) / m;
}
function x$1(d) {
  return d.x;
}
function y$1(d) {
  return d.y;
}
var initialRadius = 10;
var initialAngle = Math.PI * (3 - Math.sqrt(5));
function simulation(nodes) {
  var simulation2, alpha = 1, alphaMin = 1e-3, alphaDecay = 1 - Math.pow(alphaMin, 1 / 300), alphaTarget = 0, velocityDecay = 0.6, forces = /* @__PURE__ */ new Map(), stepper = timer(step), event = dispatch("tick", "end"), random = lcg();
  if (nodes == null) nodes = [];
  function step() {
    tick();
    event.call("tick", simulation2);
    if (alpha < alphaMin) {
      stepper.stop();
      event.call("end", simulation2);
    }
  }
  function tick(iterations) {
    var i, n = nodes.length, node;
    if (iterations === void 0) iterations = 1;
    for (var k = 0; k < iterations; ++k) {
      alpha += (alphaTarget - alpha) * alphaDecay;
      forces.forEach(function(force) {
        force(alpha);
      });
      for (i = 0; i < n; ++i) {
        node = nodes[i];
        if (node.fx == null) node.x += node.vx *= velocityDecay;
        else node.x = node.fx, node.vx = 0;
        if (node.fy == null) node.y += node.vy *= velocityDecay;
        else node.y = node.fy, node.vy = 0;
      }
    }
    return simulation2;
  }
  function initializeNodes() {
    for (var i = 0, n = nodes.length, node; i < n; ++i) {
      node = nodes[i], node.index = i;
      if (node.fx != null) node.x = node.fx;
      if (node.fy != null) node.y = node.fy;
      if (isNaN(node.x) || isNaN(node.y)) {
        var radius2 = initialRadius * Math.sqrt(0.5 + i), angle = i * initialAngle;
        node.x = radius2 * Math.cos(angle);
        node.y = radius2 * Math.sin(angle);
      }
      if (isNaN(node.vx) || isNaN(node.vy)) {
        node.vx = node.vy = 0;
      }
    }
  }
  function initializeForce(force) {
    if (force.initialize) force.initialize(nodes, random);
    return force;
  }
  initializeNodes();
  return simulation2 = {
    tick,
    restart: function() {
      return stepper.restart(step), simulation2;
    },
    stop: function() {
      return stepper.stop(), simulation2;
    },
    nodes: function(_) {
      return arguments.length ? (nodes = _, initializeNodes(), forces.forEach(initializeForce), simulation2) : nodes;
    },
    alpha: function(_) {
      return arguments.length ? (alpha = +_, simulation2) : alpha;
    },
    alphaMin: function(_) {
      return arguments.length ? (alphaMin = +_, simulation2) : alphaMin;
    },
    alphaDecay: function(_) {
      return arguments.length ? (alphaDecay = +_, simulation2) : +alphaDecay;
    },
    alphaTarget: function(_) {
      return arguments.length ? (alphaTarget = +_, simulation2) : alphaTarget;
    },
    velocityDecay: function(_) {
      return arguments.length ? (velocityDecay = 1 - _, simulation2) : 1 - velocityDecay;
    },
    randomSource: function(_) {
      return arguments.length ? (random = _, forces.forEach(initializeForce), simulation2) : random;
    },
    force: function(name, _) {
      return arguments.length > 1 ? (_ == null ? forces.delete(name) : forces.set(name, initializeForce(_)), simulation2) : forces.get(name);
    },
    find: function(x2, y2, radius2) {
      var i = 0, n = nodes.length, dx, dy, d2, node, closest;
      if (radius2 == null) radius2 = Infinity;
      else radius2 *= radius2;
      for (i = 0; i < n; ++i) {
        node = nodes[i];
        dx = x2 - node.x;
        dy = y2 - node.y;
        d2 = dx * dx + dy * dy;
        if (d2 < radius2) closest = node, radius2 = d2;
      }
      return closest;
    },
    on: function(name, _) {
      return arguments.length > 1 ? (event.on(name, _), simulation2) : event.on(name);
    }
  };
}
function manyBody() {
  var nodes, node, random, alpha, strength = constant(-30), strengths, distanceMin2 = 1, distanceMax2 = Infinity, theta2 = 0.81;
  function force(_) {
    var i, n = nodes.length, tree = quadtree(nodes, x$1, y$1).visitAfter(accumulate);
    for (alpha = _, i = 0; i < n; ++i) node = nodes[i], tree.visit(apply);
  }
  function initialize() {
    if (!nodes) return;
    var i, n = nodes.length, node2;
    strengths = new Array(n);
    for (i = 0; i < n; ++i) node2 = nodes[i], strengths[node2.index] = +strength(node2, i, nodes);
  }
  function accumulate(quad) {
    var strength2 = 0, q, c2, weight = 0, x2, y2, i;
    if (quad.length) {
      for (x2 = y2 = i = 0; i < 4; ++i) {
        if ((q = quad[i]) && (c2 = Math.abs(q.value))) {
          strength2 += q.value, weight += c2, x2 += c2 * q.x, y2 += c2 * q.y;
        }
      }
      quad.x = x2 / weight;
      quad.y = y2 / weight;
    } else {
      q = quad;
      q.x = q.data.x;
      q.y = q.data.y;
      do
        strength2 += strengths[q.data.index];
      while (q = q.next);
    }
    quad.value = strength2;
  }
  function apply(quad, x1, _, x2) {
    if (!quad.value) return true;
    var x3 = quad.x - node.x, y2 = quad.y - node.y, w = x2 - x1, l = x3 * x3 + y2 * y2;
    if (w * w / theta2 < l) {
      if (l < distanceMax2) {
        if (x3 === 0) x3 = jiggle(random), l += x3 * x3;
        if (y2 === 0) y2 = jiggle(random), l += y2 * y2;
        if (l < distanceMin2) l = Math.sqrt(distanceMin2 * l);
        node.vx += x3 * quad.value * alpha / l;
        node.vy += y2 * quad.value * alpha / l;
      }
      return true;
    } else if (quad.length || l >= distanceMax2) return;
    if (quad.data !== node || quad.next) {
      if (x3 === 0) x3 = jiggle(random), l += x3 * x3;
      if (y2 === 0) y2 = jiggle(random), l += y2 * y2;
      if (l < distanceMin2) l = Math.sqrt(distanceMin2 * l);
    }
    do
      if (quad.data !== node) {
        w = strengths[quad.data.index] * alpha / l;
        node.vx += x3 * w;
        node.vy += y2 * w;
      }
    while (quad = quad.next);
  }
  force.initialize = function(_nodes, _random) {
    nodes = _nodes;
    random = _random;
    initialize();
  };
  force.strength = function(_) {
    return arguments.length ? (strength = typeof _ === "function" ? _ : constant(+_), initialize(), force) : strength;
  };
  force.distanceMin = function(_) {
    return arguments.length ? (distanceMin2 = _ * _, force) : Math.sqrt(distanceMin2);
  };
  force.distanceMax = function(_) {
    return arguments.length ? (distanceMax2 = _ * _, force) : Math.sqrt(distanceMax2);
  };
  force.theta = function(_) {
    return arguments.length ? (theta2 = _ * _, force) : Math.sqrt(theta2);
  };
  return force;
}
function x(x2) {
  var strength = constant(0.1), nodes, strengths, xz;
  if (typeof x2 !== "function") x2 = constant(x2 == null ? 0 : +x2);
  function force(alpha) {
    for (var i = 0, n = nodes.length, node; i < n; ++i) {
      node = nodes[i], node.vx += (xz[i] - node.x) * strengths[i] * alpha;
    }
  }
  function initialize() {
    if (!nodes) return;
    var i, n = nodes.length;
    strengths = new Array(n);
    xz = new Array(n);
    for (i = 0; i < n; ++i) {
      strengths[i] = isNaN(xz[i] = +x2(nodes[i], i, nodes)) ? 0 : +strength(nodes[i], i, nodes);
    }
  }
  force.initialize = function(_) {
    nodes = _;
    initialize();
  };
  force.strength = function(_) {
    return arguments.length ? (strength = typeof _ === "function" ? _ : constant(+_), initialize(), force) : strength;
  };
  force.x = function(_) {
    return arguments.length ? (x2 = typeof _ === "function" ? _ : constant(+_), initialize(), force) : x2;
  };
  return force;
}
function y(y2) {
  var strength = constant(0.1), nodes, strengths, yz;
  if (typeof y2 !== "function") y2 = constant(y2 == null ? 0 : +y2);
  function force(alpha) {
    for (var i = 0, n = nodes.length, node; i < n; ++i) {
      node = nodes[i], node.vy += (yz[i] - node.y) * strengths[i] * alpha;
    }
  }
  function initialize() {
    if (!nodes) return;
    var i, n = nodes.length;
    strengths = new Array(n);
    yz = new Array(n);
    for (i = 0; i < n; ++i) {
      strengths[i] = isNaN(yz[i] = +y2(nodes[i], i, nodes)) ? 0 : +strength(nodes[i], i, nodes);
    }
  }
  force.initialize = function(_) {
    nodes = _;
    initialize();
  };
  force.strength = function(_) {
    return arguments.length ? (strength = typeof _ === "function" ? _ : constant(+_), initialize(), force) : strength;
  };
  force.y = function(_) {
    return arguments.length ? (y2 = typeof _ === "function" ? _ : constant(+_), initialize(), force) : y2;
  };
  return force;
}

// src/layout.ts
var SLICE_MS = 8;
var TICKS = 300;
var MOSTLY_NEW = 0.4;
var NEAR = 90;
var radius = (d) => d.big ? 12 : d.kind === "ticket" ? 7 : 5;
var breathe = () => new Promise((r) => setTimeout(r, 0));
function walk(near) {
  const order = [];
  const seen = /* @__PURE__ */ new Set();
  const starts = near.map((_, i) => i).sort((a2, b) => near[b].length - near[a2].length || a2 - b);
  for (const s of starts) {
    if (seen.has(s)) continue;
    seen.add(s);
    const from = order.push(s) - 1;
    for (let i = from; i < order.length; i++) for (const n of near[order[i]]) if (!seen.has(n)) seen.add(n) && order.push(n);
  }
  return order;
}
async function settle(g, before, stopped = () => false, pause = breathe) {
  const out = /* @__PURE__ */ new Map();
  const fresh = g.dots.flatMap((d, i) => before.has(d.key) ? [] : [i]);
  if (!fresh.length) {
    for (const d of g.dots) out.set(d.key, before.get(d.key));
    return out;
  }
  const near = neighbours(g);
  const whole = fresh.length > g.dots.length * MOSTLY_NEW;
  const nodes = g.dots.map((d) => ({ r: radius(d) }));
  if (whole) {
    walk(near).forEach((i, n) => {
      const angle = n * Math.PI * (3 - Math.sqrt(5));
      const far = 14 * Math.sqrt(0.5 + n);
      Object.assign(nodes[i], { x: far * Math.cos(angle), y: far * Math.sin(angle) });
    });
  } else placeNew(g, before, fresh, near, nodes);
  const sim = simulation(nodes).stop().force("charge", manyBody().strength((n) => -14 * n.r).distanceMax(600)).force("link", link(g.links.map(([source, target]) => ({ source, target }))).distance((l) => 26 + l.source.r + l.target.r)).force("collide", collide((n) => n.r + 3)).force("x", x().strength(0.05)).force("y", y().strength(0.05));
  if (!whole) sim.alpha(0.3);
  const ticks = whole ? TICKS : 80;
  let until = performance.now() + SLICE_MS;
  for (let i = 0; i < ticks; i++) {
    sim.tick();
    if (performance.now() < until) continue;
    await pause();
    if (stopped()) return null;
    until = performance.now() + SLICE_MS;
  }
  g.dots.forEach((d, i) => out.set(d.key, [Math.round(nodes[i].x), Math.round(nodes[i].y)]));
  return out;
}
function placeNew(g, before, fresh, near, nodes) {
  const isNew = new Set(fresh);
  g.dots.forEach((d, i) => {
    const p = before.get(d.key);
    if (p) Object.assign(nodes[i], { x: p[0], y: p[1], fx: p[0], fy: p[1] });
  });
  for (let left = fresh; left.length; ) {
    const waiting = [];
    for (const i of left) {
      const placed = near[i].filter((n) => nodes[n].x !== void 0);
      if (!placed.length) {
        waiting.push(i);
        continue;
      }
      const mean = (k) => placed.reduce((s, n) => s + nodes[n][k], 0) / placed.length;
      Object.assign(nodes[i], { x: mean("x") + 20 * Math.cos(i), y: mean("y") + 20 * Math.sin(i) });
    }
    if (waiting.length === left.length) {
      const edge = nodes.reduce((m2, n) => Math.max(m2, Math.hypot(n.x ?? 0, n.y ?? 0)), 0) + 50;
      const i = waiting.shift();
      Object.assign(nodes[i], { x: edge * Math.cos(i), y: edge * Math.sin(i) });
    }
    left = waiting;
  }
  nodes.forEach((n, i) => {
    if (isNew.has(i)) return;
    if (fresh.some((f) => Math.hypot(nodes[f].x - n.x, nodes[f].y - n.y) < NEAR)) n.fx = n.fy = void 0;
  });
}

// src/replay.ts
var CLOSED = ["done", "dropped"];
function daysOf(dots, now2) {
  const first = dots.reduce((min, d) => d.at > 0 ? Math.min(min, d.at) : min, now2);
  const day = new Date(first);
  const out = [];
  for (let n = 1; ; n++) {
    const end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + n).getTime();
    out.push(end);
    if (end > now2) return out;
  }
}
function statusAt(t, at) {
  if (CLOSED.includes(t.status) && Date.parse(t.closed ?? "") < at) return t.status;
  let status = "backlog";
  for (const m2 of t.moves ?? []) {
    if (Date.parse(m2.at) >= at) break;
    status = m2.to;
  }
  return status;
}
var stepMs = (days) => Math.max(30, Math.min(220, 15e3 / Math.max(1, days)));

// src/stage.ts
var import_obsidian = require("obsidian");

// src/camera.ts
var MIN = 0.05;
var MAX = 5;
var FIT_MAX = 1.4;
var MARGIN = 36;
var Camera = class {
  x = 0;
  y = 0;
  zoom = 1;
  toScreen([x2, y2]) {
    return [x2 * this.zoom + this.x, y2 * this.zoom + this.y];
  }
  /** Dots grow slower than the map does, and stay big enough to see and click. */
  dot(radius2) {
    return Math.max(radius2 > 6 ? 2.5 : 2, radius2 * Math.min(1.8, Math.sqrt(this.zoom), this.zoom * 1.6));
  }
  pan(dx, dy) {
    this.x += dx;
    this.y += dy;
  }
  zoomAt(at, by) {
    const zoom = Math.max(MIN, Math.min(MAX, this.zoom * by));
    const k = zoom / this.zoom;
    this.x = at[0] - (at[0] - this.x) * k;
    this.y = at[1] - (at[1] - this.y) * k;
    this.zoom = zoom;
  }
  fit(points, size) {
    if (!points.length) return;
    const span = (k) => points.reduce(([lo, hi], p) => [Math.min(lo, p[k]), Math.max(hi, p[k])], [Infinity, -Infinity]);
    const [left, right] = span(0);
    const [top, bottom] = span(1);
    const room = (px, units) => Math.max(1, px - 2 * MARGIN) / Math.max(1, units);
    this.zoom = Math.max(MIN, Math.min(FIT_MAX, room(size.w, right - left), room(size.h, bottom - top)));
    this.x = size.w / 2 - (left + right) / 2 * this.zoom;
    this.y = size.h / 2 - (top + bottom) / 2 * this.zoom;
  }
};

// src/paint.ts
var COLOURS = {
  done: "--color-green",
  working: "--color-blue",
  needs: "--color-orange",
  backlog: "--text-faint",
  muted: "--text-muted",
  text: "--text-normal",
  line: "--text-faint"
};
function readPalette(canvas) {
  const view = canvas.ownerDocument.defaultView;
  const probe = canvas.parentElement.createDiv();
  const colour = (name) => {
    probe.style.color = `var(${name})`;
    return view.getComputedStyle(probe).color;
  };
  const colours = Object.fromEntries(Object.entries(COLOURS).map(([k, name]) => [k, colour(name)]));
  probe.remove();
  const style = view.getComputedStyle(canvas);
  return {
    ...colours,
    // The map lies on whatever is behind it: a tab and a side panel differ.
    back: behind(canvas, view),
    fontPx: parseFloat(style.fontSize) || 12,
    font: `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  };
}
function behind(from, view) {
  for (let el = from; el; el = el.parentElement) {
    const c2 = view.getComputedStyle(el).backgroundColor;
    if (c2 && c2 !== "transparent" && !/,\s*0\)$|\/\s*0\)$/.test(c2)) return c2;
  }
  return "Canvas";
}
function toneOf(status) {
  if (status === "done") return "done";
  if (status === "review") return "needs";
  return ["preparing", "doing", "testing"].includes(status) ? "working" : "backlog";
}
var DIM = 0.12;
var LINE = 0.5;
var LABEL_MAX = 32;
var NAMES_MAX = 14;
function paint(ctx, size, cam, p, s) {
  ctx.clearRect(0, 0, size.w, size.h);
  const at = s.places.map((q) => cam.toScreen(q));
  const { dots, links } = s.graph;
  const inView = ([x2, y2], r) => x2 > -r && y2 > -r && x2 < size.w + r && y2 < size.h + r;
  ctx.lineWidth = Math.max(0.5, Math.min(1.2, cam.zoom * 1.6));
  for (const bright of s.lit ? [false, true] : [true]) {
    ctx.globalAlpha = !bright ? DIM * LINE : s.lit ? 1 : LINE;
    ctx.strokeStyle = s.lit && bright ? p.muted : p.line;
    ctx.beginPath();
    for (const [a2, b] of links) {
      if (!s.shown[a2] || !s.shown[b] || s.lit && (a2 === s.pick || b === s.pick) !== bright) continue;
      ctx.moveTo(...at[a2]);
      ctx.lineTo(...at[b]);
    }
    ctx.stroke();
  }
  dots.forEach((d, i) => {
    const r = cam.dot(radius(d));
    if (!s.shown[i] || !inView(at[i], r + 2)) return;
    const [x2, y2] = at[i];
    ctx.globalAlpha = s.lit && !s.lit.has(i) ? DIM : 1;
    ctx.beginPath();
    if (d.kind === "note") {
      ctx.roundRect(x2 - r, y2 - r, 2 * r, 2 * r, r * 0.4);
      ctx.fillStyle = p.muted;
      ctx.fill();
      return;
    }
    ctx.arc(x2, y2, r, 0, 2 * Math.PI);
    if (d.kind === "ticket") {
      ctx.fillStyle = p[toneOf(s.status(d))];
      ctx.fill();
      return;
    }
    const live = s.live(d);
    ctx.fillStyle = p.back;
    ctx.fill();
    ctx.lineWidth = Math.max(1, Math.min(2, r * 0.4));
    ctx.strokeStyle = live === "busy" ? p.working : live === "waiting" ? p.needs : p.muted;
    ctx.stroke();
  });
  labels(ctx, size, cam, p, s, at, inView);
  ctx.globalAlpha = 1;
}
function labels(ctx, size, cam, p, s, at, inView) {
  const named = s.graph.dots.flatMap((d, i) => d.big && s.shown[i] && inView(at[i], 0) ? [i] : []);
  named.sort((a2, b) => Number(b === s.pick) - Number(a2 === s.pick) || s.graph.dots[b].links - s.graph.dots[a2].links);
  const taken = [];
  ctx.font = p.font;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  ctx.strokeStyle = p.back;
  ctx.fillStyle = p.text;
  for (const i of named) {
    const d = s.graph.dots[i];
    const full = s.narrow || named.length > NAMES_MAX ? d.ticket.id : d.title;
    const text2 = full.length > LABEL_MAX ? `${full.slice(0, LABEL_MAX - 1).trimEnd()}\u2026` : full;
    const half = ctx.measureText(text2).width / 2;
    const r = cam.dot(radius(d));
    const x2 = Math.max(half + 4, Math.min(size.w - half - 4, at[i][0]));
    const under = at[i][1] + r + 4;
    const y2 = under + p.fontPx > size.h - 4 ? at[i][1] - r - 4 - p.fontPx : under;
    if (taken.some(([tx, ty, th]) => Math.abs(tx - x2) < th + half + 6 && Math.abs(ty - y2) < p.fontPx + 4)) continue;
    taken.push([x2, y2, half]);
    ctx.globalAlpha = s.lit && !s.lit.has(i) ? DIM : 1;
    ctx.strokeText(text2, x2, y2);
    ctx.fillText(text2, x2, y2);
  }
}
var PULSE_MS = 1800;
function paintPulse(ctx, cam, p, s, now2) {
  const t = now2 === null ? 0.35 : now2 % PULSE_MS / PULSE_MS;
  ctx.strokeStyle = p.working;
  ctx.lineWidth = 2;
  for (const i of working(s)) {
    const [x2, y2] = cam.toScreen(s.places[i]);
    ctx.globalAlpha = 0.9 * (1 - t) * (s.lit && !s.lit.has(i) ? DIM : 1);
    ctx.beginPath();
    ctx.arc(x2, y2, cam.dot(8) * (1 + 1.4 * (1 - (1 - t) ** 2)), 0, 2 * Math.PI);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
var working = (s) => s.graph.dots.flatMap((d, i) => s.shown[i] && d.kind === "session" && s.live(d) === "busy" ? [i] : []);
function hit(cam, s, [x2, y2]) {
  let best = -1;
  let least = Infinity;
  s.graph.dots.forEach((d, i) => {
    if (!s.shown[i]) return;
    const [dx, dy] = cam.toScreen(s.places[i]);
    const far = Math.hypot(dx - x2, dy - y2) - cam.dot(radius(d));
    if (far < 5 && far < least) [best, least] = [i, far];
  });
  return best;
}

// src/stage.ts
var PULSE_EVERY_MS = 45;
var CLICK_PX = 4;
var Stage = class {
  constructor(parent, onPick) {
    this.onPick = onPick;
    this.canvas = parent.createEl("canvas", { cls: "project-map-canvas", attr: { tabindex: "0", role: "img" } });
    this.still = parent.ownerDocument.createElement("canvas");
    this.anchor = parent.createDiv({ cls: "project-map-anchor" });
    const seen = new ResizeObserver(() => this.measure());
    seen.observe(this.canvas);
    const doc = parent.ownerDocument;
    const back = () => this.draw();
    doc.addEventListener("visibilitychange", back);
    this.stops.push(() => seen.disconnect(), () => doc.removeEventListener("visibilitychange", back));
    this.listen();
  }
  onPick;
  canvas;
  cam = new Camera();
  size = { w: 0, h: 0 };
  scene = null;
  palette = null;
  /** The map without its pulses, so a pulse redraws only itself. */
  still;
  /** Until you pan or zoom, the map keeps itself fitted to the tab. */
  fitted = true;
  frame = 0;
  timer = 0;
  hovered = -1;
  anchor;
  stops = [];
  destroy() {
    for (const stop of this.stops) stop();
    this.hover(-1);
    this.win.cancelAnimationFrame(this.frame);
    this.win.clearTimeout(this.timer);
    this.scene = null;
  }
  show(scene) {
    const first = !this.scene;
    this.scene = scene;
    this.hover(-1);
    if (first || this.fitted) this.fitNow();
    this.draw();
  }
  /** Reads the theme's colours again. */
  restyle() {
    this.palette = null;
    this.draw();
  }
  fit() {
    this.fitted = true;
    this.fitNow();
    this.draw();
  }
  /** The canvas's own window, which is another one in a popout. */
  get win() {
    return this.canvas.ownerDocument.defaultView ?? window;
  }
  get visible() {
    return this.size.w > 0 && this.canvas.isConnected && this.canvas.offsetParent !== null && this.canvas.ownerDocument.visibilityState !== "hidden";
  }
  measure() {
    this.size = { w: this.canvas.clientWidth, h: this.canvas.clientHeight };
    if (!this.size.w || !this.size.h) return;
    this.palette = null;
    if (this.fitted) this.fitNow();
    this.draw();
  }
  fitNow() {
    if (this.scene && this.size.w) this.cam.fit(this.scene.places, this.size);
  }
  /** Draws in the next frame, once however often it is asked. */
  draw() {
    if (this.frame) return;
    this.frame = this.win.requestAnimationFrame(() => {
      this.frame = 0;
      this.drawNow();
    });
  }
  drawNow() {
    this.win.clearTimeout(this.timer);
    if (!this.visible) return;
    const ratio = this.win.devicePixelRatio || 1;
    for (const c2 of [this.canvas, this.still]) {
      const [w, h] = [Math.round(this.size.w * ratio), Math.round(this.size.h * ratio)];
      if (c2.width !== w) c2.width = w;
      if (c2.height !== h) c2.height = h;
    }
    const ctx = this.still.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.palette ??= readPalette(this.canvas);
    if (this.scene) paint(ctx, this.size, this.cam, this.palette, this.scene);
    else ctx.clearRect(0, 0, this.size.w, this.size.h);
    this.pulse(ratio);
  }
  pulse(ratio) {
    const ctx = this.canvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.still, 0, 0);
    const { scene, palette } = this;
    if (!scene || !palette || !working(scene).length) return;
    const calm = this.win.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    paintPulse(ctx, this.cam, palette, scene, calm ? null : performance.now());
    if (calm) return;
    this.timer = this.win.setTimeout(() => {
      if (this.visible) this.pulse(ratio);
    }, PULSE_EVERY_MS);
  }
  at(e) {
    const r = this.canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  moved(change) {
    this.fitted = false;
    this.hover(-1);
    change();
    this.draw();
  }
  listen() {
    const { canvas, cam } = this;
    let from = null;
    let dragging = false;
    canvas.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      from = [e.clientX, e.clientY];
      dragging = false;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!from) return this.hover(this.scene ? hit(cam, this.scene, this.at(e)) : -1);
      const [dx, dy] = [e.clientX - from[0], e.clientY - from[1]];
      if (!dragging && Math.hypot(dx, dy) < CLICK_PX) return;
      dragging = true;
      from = [e.clientX, e.clientY];
      this.moved(() => cam.pan(dx, dy));
      canvas.toggleClass("is-dragging", true);
    });
    const end = (e) => {
      if (from && !dragging && e.type === "pointerup" && this.scene) this.onPick(hit(cam, this.scene, this.at(e)));
      from = null;
      canvas.toggleClass("is-dragging", false);
    };
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
    canvas.addEventListener("pointerleave", () => this.hover(-1));
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const lines = e.deltaMode === 1 ? 16 : 1;
        const step = Math.max(-120, Math.min(120, e.deltaY * lines)) * (e.ctrlKey ? 0.01 : 2e-3);
        if (step) this.moved(() => cam.zoomAt(this.at(e), Math.exp(-step)));
      },
      { passive: false }
    );
    canvas.addEventListener("keydown", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const middle = [this.size.w / 2, this.size.h / 2];
      const keys = {
        ArrowLeft: () => this.moved(() => cam.pan(40, 0)),
        ArrowRight: () => this.moved(() => cam.pan(-40, 0)),
        ArrowUp: () => this.moved(() => cam.pan(0, 40)),
        ArrowDown: () => this.moved(() => cam.pan(0, -40)),
        "+": () => this.moved(() => cam.zoomAt(middle, 1.25)),
        "=": () => this.moved(() => cam.zoomAt(middle, 1.25)),
        "-": () => this.moved(() => cam.zoomAt(middle, 0.8)),
        "0": () => this.fit(),
        Escape: () => this.onPick(-1)
      };
      const run = keys[e.key];
      if (!run) return;
      e.preventDefault();
      run();
    });
  }
  hover(i) {
    if (i === this.hovered) return;
    this.hovered = i;
    this.canvas.toggleClass("is-over", i >= 0);
    this.anchor.dispatchEvent(new MouseEvent("mouseleave"));
    const s = this.scene;
    if (i < 0 || !s) return;
    const [x2, y2] = this.cam.toScreen(s.places[i]);
    this.anchor.style.left = `${x2}px`;
    this.anchor.style.top = `${y2}px`;
    (0, import_obsidian.displayTooltip)(this.anchor, s.graph.dots[i].title, { gap: 14 });
  }
};

// src/status-bar.ts
function clearStatusBar(row) {
  let watched = null;
  const measure = () => {
    const bar = row.ownerDocument.querySelector(".status-bar");
    if (bar !== watched) {
      if (bar) seen.observe(bar);
      watched = bar;
    }
    const at = bar?.getBoundingClientRect();
    const box = row.getBoundingClientRect();
    const over = !!at && at.width > 0 && at.height > 0 && at.top < box.bottom && at.left < box.right && at.right > box.left;
    const end = over ? `calc(var(--size-4-3) + ${Math.ceil(box.right - at.left)}px)` : "";
    if (row.style.paddingInlineEnd !== end) row.style.paddingInlineEnd = end;
  };
  const seen = new ResizeObserver(measure);
  seen.observe(row);
  return { measure, stop: () => seen.disconnect() };
}

// src/view.ts
var VIEW_TYPE = "project-map";
var EMPTY = "Nothing is joined yet. Tickets, sessions and linked notes show up here.";
var KIND_BUTTONS = {
  ticket: { icon: "ticket", label: "Tickets" },
  session: { icon: "bot", label: "Sessions" },
  note: { icon: "file-text", label: "Notes" }
};
var STATUS = {
  backlog: "Backlog",
  ready: "Ready",
  preparing: "Preparing",
  "eng-ready": "Engineering Ready",
  doing: "Doing",
  testing: "Testing",
  review: "Needs you",
  done: "Done",
  dropped: "Dropped"
};
var readState = (s) => {
  const hide = KINDS.filter((k) => Array.isArray(s?.hide) && s.hide.includes(k));
  return {
    ...s?.scope === "all" ? { scope: "all" } : {},
    ...typeof s?.pick === "string" && s.pick ? { pick: s.pick } : {},
    ...hide.length ? { hide } : {}
  };
};
var ProjectMapView = class extends import_obsidian2.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
  }
  host;
  state = {};
  parts = null;
  graph = { dots: [], links: [] };
  near = [];
  places = [];
  drawnScope = null;
  /** Counts the layouts, so one that a newer one overtook stops. */
  run = 0;
  days = [];
  /** The day of the replay, an index into `days`. Null is live. */
  day = null;
  playing = 0;
  narrow = false;
  clear = null;
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "Project map";
  }
  getIcon() {
    return "waypoints";
  }
  getState() {
    return { ...this.state };
  }
  async setState(state, result) {
    this.state = readState(state);
    void this.refresh();
    result.history = true;
    await super.setState(state, result);
  }
  async onOpen() {
    const root = this.contentEl;
    root.empty();
    root.addClass("project-map-view");
    const top = import_helenite.ui.toolbar(root.createDiv({ cls: "project-map-top" }), { label: "Map" });
    const filter = top.createDiv({ cls: "project-map-filter" });
    const tools = top.createDiv({ cls: "project-map-tools" });
    const kinds = new Map(KINDS.map((k) => [k, import_helenite.ui.button(tools, { variant: "icon", ...KIND_BUTTONS[k], pressed: true, onClick: () => this.toggle(k) })]));
    import_helenite.ui.button(tools, { variant: "icon", icon: "scan", label: "Fit to tab", onClick: () => this.parts?.stage.fit() });
    const field = root.createDiv({ cls: "project-map-stage" });
    const stage = new Stage(field, (i) => this.pick(i));
    const over = field.createDiv({ cls: "project-map-over" });
    const card = field.createDiv({ cls: "project-map-card" });
    const bar = root.createDiv({ cls: "project-map-bar" });
    const play = bar.createDiv();
    const slider = import_helenite.ui.slider(bar, { min: 0, max: 1, value: 1, label: "Day", onChange: (v) => this.toDay(v, true) });
    const date = bar.createSpan({ cls: "project-map-date" });
    this.parts = { filter, tools, kinds, stage, over, card, bar, play, slider, date };
    this.drawPlay();
    const watch = import_helenite.ui.watchPane(root, () => this.look());
    this.narrow = watch.pane.compact;
    this.register(() => watch.stop());
    this.clear = clearStatusBar(bar);
    this.register(() => this.clear?.stop());
    this.registerEvent(this.app.workspace.on("css-change", () => this.parts?.stage.restyle()));
    void this.refresh();
  }
  async onClose() {
    this.run++;
    this.stop();
    this.parts?.stage.destroy();
    this.parts = null;
  }
  onResize() {
    this.clear?.measure();
    this.look();
  }
  look() {
    const narrow = import_helenite.ui.paneContext(this.contentEl).compact;
    if (narrow === this.narrow) return;
    this.narrow = narrow;
    this.draw();
  }
  go(change) {
    void this.leaf.setViewState({ type: VIEW_TYPE, state: readState({ ...this.state, ...change }) });
  }
  toggle(kind) {
    const hide = this.state.hide ?? [];
    this.go({ hide: hide.includes(kind) ? hide.filter((k) => k !== kind) : [...hide, kind] });
  }
  pick(i) {
    const key = this.graph.dots[i]?.key;
    const next = key === this.state.pick ? void 0 : key;
    if (next !== this.state.pick) this.go({ pick: next });
  }
  /** Reads everything again, finds a place for what is new, and draws. */
  async refresh() {
    if (!this.parts) return;
    const run = ++this.run;
    const all = this.state.scope === "all";
    const graph = this.host.graph(all);
    const before = this.host.places(all);
    const switched = this.drawnScope !== all;
    let places = graph.dots.every((d) => before.has(d.key)) ? before : null;
    if (!places) {
      if (switched) {
        this.parts.stage.show(null);
        this.parts.card.empty();
        this.parts.over.empty();
        import_helenite.ui.loadingState(this.parts.over, "Drawing the map");
      } else this.draw();
      places = await settle(graph, before, () => run !== this.run || !this.parts);
      if (!places || run !== this.run || !this.parts) return;
      this.host.keep(all, places);
    }
    this.graph = graph;
    this.near = neighbours(graph);
    this.places = graph.dots.map((d) => places.get(d.key));
    this.drawnScope = all;
    const live = this.day === null;
    this.days = daysOf(graph.dots, Date.now());
    if (!live) this.day = Math.min(this.day, this.days.length - 1);
    this.draw();
    if (switched) this.parts.stage.fit();
  }
  /** Draws what is known, with no reading: for a new day, a session's status or another width. */
  draw() {
    const parts = this.parts;
    if (!parts || this.drawnScope === null) return;
    const { dots } = this.graph;
    const empty = !dots.length;
    const hide = this.state.hide ?? [];
    const until = this.day === null ? Infinity : this.days[this.day];
    const shown = dots.map((d) => !hide.includes(d.kind) && d.at < until);
    const found = this.state.pick ? dots.findIndex((d) => d.key === this.state.pick) : -1;
    const pick = found >= 0 && shown[found] ? found : -1;
    const scene = {
      graph: this.graph,
      places: this.places,
      shown,
      status: (d) => this.status(d),
      live: (d) => this.day === null ? this.host.live(d) : void 0,
      lit: pick >= 0 ? /* @__PURE__ */ new Set([pick, ...this.near[pick]]) : null,
      pick,
      narrow: this.narrow
    };
    parts.stage.show(empty ? null : scene);
    parts.stage.canvas.setAttribute("aria-label", this.summary(shown));
    parts.over.empty();
    if (empty) import_helenite.ui.emptyState(parts.over, EMPTY);
    parts.tools.toggle(!empty);
    parts.bar.toggle(!empty);
    for (const [k, b] of parts.kinds) b.setPressed(!hide.includes(k));
    this.drawFilter(parts.filter);
    this.drawCard(parts.card, pick, shown);
    this.drawDay(parts);
  }
  status(d) {
    return this.day === null ? d.ticket.status : statusAt(d.ticket, this.days[this.day]);
  }
  summary(shown) {
    const count = (k) => this.graph.dots.filter((d, i) => shown[i] && d.kind === k).length;
    return `Map of ${count("ticket")} tickets, ${count("session")} sessions and ${count("note")} notes`;
  }
  drawFilter(el) {
    const all = this.state.scope === "all";
    const show = all || this.host.hasOthers();
    const now2 = show ? `${all} ${this.host.projectName()}` : "";
    if (el.dataset.now === now2) return;
    el.dataset.now = now2;
    el.empty();
    el.toggle(show);
    if (show) import_helenite.ui.projectFilter(el, { project: this.host.projectName(), value: all ? "all" : "this", onChange: (v) => this.go({ scope: v === "all" ? "all" : void 0 }) });
  }
  drawCard(el, pick, shown) {
    const d = this.graph.dots[pick];
    const words = d ? [this.words(d), this.links(pick, shown)].join(" \xB7 ") : "";
    const now2 = d ? `${d.key}|${d.title}|${words}` : "";
    if (el.dataset.now === now2) return;
    el.dataset.now = now2;
    el.empty();
    el.toggle(!!d);
    if (!d) return;
    const text2 = el.createDiv({ cls: "project-map-card-text" });
    (0, import_obsidian2.setTooltip)(text2.createEl("b", { text: d.title }), d.title);
    text2.createEl("small", { text: words });
    import_helenite.ui.button(el, { variant: "icon", icon: "arrow-up-right", label: "Open", onClick: () => void this.host.open(d) });
  }
  links(i, shown) {
    const n = this.near[i].filter((x2) => shown[x2]).length;
    return `${n} ${n === 1 ? "link" : "links"}`;
  }
  words(d) {
    if (d.kind === "ticket") return STATUS[this.status(d)] ?? this.status(d);
    if (d.kind === "note") return "Note";
    const live = this.day === null ? this.host.live(d) : void 0;
    return live === "busy" ? "Working now" : live === "waiting" ? "Waiting for you" : "Session";
  }
  drawDay({ slider, date }) {
    const last = this.days.length - 1;
    const at = this.day ?? last;
    slider.max = String(Math.max(1, last));
    slider.disabled = last < 1;
    slider.value = String(last < 1 ? 1 : at);
    this.quiet = true;
    slider.dispatchEvent(new Event("input"));
    this.quiet = false;
    const end = new Date((this.days[at] ?? Date.now()) - 1);
    const year = end.getFullYear() === (/* @__PURE__ */ new Date()).getFullYear() ? {} : { year: "numeric" };
    const text2 = this.day === null ? "Today" : end.toLocaleDateString(void 0, { day: "numeric", month: "short", ...year });
    date.setText(text2);
    slider.setAttribute("aria-valuetext", text2);
  }
  quiet = false;
  drawPlay() {
    const el = this.parts.play;
    const focus = el.contains(el.ownerDocument.activeElement);
    el.empty();
    const b = this.playing ? import_helenite.ui.button(el, { variant: "icon", icon: "pause", label: "Pause", onClick: () => this.stop() }) : import_helenite.ui.button(el, { variant: "icon", icon: "play", label: "Replay", onClick: () => this.play() });
    if (focus) b.el.focus();
  }
  /** The last day is now, where the map is live. */
  toDay(n, byHand = false) {
    if (this.quiet) return;
    if (byHand) this.stop();
    this.day = n >= this.days.length - 1 ? null : Math.max(0, n);
    this.draw();
  }
  play() {
    if (this.days.length < 2) return;
    if (this.state.pick) this.go({ pick: void 0 });
    if (this.day === null) this.toDay(0);
    this.playing = window.setInterval(() => {
      this.toDay((this.day ?? this.days.length) + 1);
      if (this.day === null) this.stop();
    }, stepMs(this.days.length));
    this.drawPlay();
  }
  stop() {
    if (!this.playing) return;
    window.clearInterval(this.playing);
    this.playing = 0;
    if (this.parts) this.drawPlay();
  }
};

// src/main.ts
var STORE = "project-map-places";
var ProjectMapPlugin = class extends import_obsidian3.Plugin {
  stored = /* @__PURE__ */ new Map();
  running;
  drawn = "";
  async onload() {
    this.registerView(VIEW_TYPE, (leaf) => new ProjectMapView(leaf, this));
    this.addCommand({ id: "open", name: "Show", icon: "waypoints", callback: () => void this.openView() });
    this.addCommand({ id: "open-right", name: "Show in right sidebar", icon: "waypoints", callback: () => void this.openView(true) });
    this.running = new Running(window.helenite?.agent, () => this.views().forEach((v) => v.draw()));
    this.register(this.running.follow());
    const { workspace, metadataCache, vault } = this.app;
    const later = (0, import_obsidian3.debounce)(() => this.refresh(), 500, false);
    this.register(() => later.cancel());
    this.registerEvent(workspace.on("work-queue:changed", later));
    this.registerEvent(metadataCache.on("changed", later));
    this.registerEvent(metadataCache.on("resolved", later));
    this.registerEvent(vault.on("rename", later));
    this.registerEvent(vault.on("delete", later));
    this.registerInterval(window.setInterval(() => this.refresh(), 1e4));
    workspace.onLayoutReady(() => this.refresh());
  }
  views() {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE).flatMap((l) => l.view instanceof ProjectMapView ? [l.view] : []);
  }
  getPlugin = (id) => this.app.plugins?.getPlugin?.(id);
  /** Draws the open maps again when what they show has changed. */
  refresh() {
    const views = this.views();
    if (!views.length) return;
    const all = views.some((v) => v.getState().scope === "all");
    const { dots, links } = this.graph(all);
    const now2 = JSON.stringify([all, this.hasOthers(), (/* @__PURE__ */ new Date()).toDateString(), dots.map((d) => [d.key, d.title, d.at, d.big, d.ticket?.status]), links]);
    if (now2 === this.drawn) return;
    this.drawn = now2;
    for (const v of views) void v.refresh();
  }
  graph(all) {
    return buildGraph({ ...readQueue(this.getPlugin), all, notes: readNotes(this.app), resolved: this.app.metadataCache.resolvedLinks });
  }
  hasOthers() {
    const { tickets, here } = readQueue(this.getPlugin);
    return here !== null && tickets.some((t) => t.vault !== here);
  }
  projectName() {
    return this.app.vault.getName();
  }
  live(d) {
    return this.running.status(d.ids);
  }
  places(all) {
    let places = this.stored.get(all);
    if (!places) {
      const kept = this.app.loadLocalStorage(STORE)?.[all ? "all" : "this"];
      places = new Map(Object.entries(kept ?? {}).filter(([, p]) => Array.isArray(p) && p.every(Number.isFinite)));
      this.stored.set(all, places);
    }
    return places;
  }
  keep(all, places) {
    const before = this.places(all);
    const merged = before.size > 2 * places.size + 500 ? places : new Map([...before, ...places]);
    this.stored.set(all, merged);
    const out = { this: Object.fromEntries(this.places(false)), all: Object.fromEntries(this.places(true)) };
    try {
      this.app.saveLocalStorage(STORE, out);
    } catch {
    }
  }
  async open(d) {
    if (d.ticket) {
      if (!await openTicket(this.getPlugin, d.ticket.id)) import_helenite2.ui.notice(`Could not open ${d.ticket.id} in the work queue.`, { kind: "error" });
      return;
    }
    const file = this.app.vault.getAbstractFileByPath(d.path ?? "");
    if (file instanceof import_obsidian3.TFile) await this.app.workspace.getLeaf("tab").openFile(file);
    else import_helenite2.ui.notice(`${d.title} is gone.`, { kind: "error" });
  }
  async openView(right = false) {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(VIEW_TYPE).find((l) => !right || l.getRoot() === workspace.rightSplit);
    const leaf = existing ?? (right ? workspace.getRightLeaf(false) : workspace.getLeaf("tab"));
    if (!leaf) return;
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await workspace.revealLeaf(leaf);
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2dyYXBoLnRzIiwgIi4uL3NyYy9ub3Rlcy50cyIsICIuLi9zcmMvcXVldWUudHMiLCAiLi4vc3JjL3J1bm5pbmcudHMiLCAiLi4vc3JjL3ZpZXcudHMiLCAiLi4vLi4vLi4vLi4vbm9kZV9tb2R1bGVzLy5wbnBtL2QzLXF1YWR0cmVlQDMuMC4yL25vZGVfbW9kdWxlcy9kMy1xdWFkdHJlZS9kaXN0L2QzLXF1YWR0cmVlLm1qcyIsICIuLi8uLi8uLi8uLi9ub2RlX21vZHVsZXMvLnBucG0vZDMtZGlzcGF0Y2hAMy4wLjIvbm9kZV9tb2R1bGVzL2QzLWRpc3BhdGNoL2Rpc3QvZDMtZGlzcGF0Y2gubWpzIiwgIi4uLy4uLy4uLy4uL25vZGVfbW9kdWxlcy8ucG5wbS9kMy10aW1lckAzLjAuMi9ub2RlX21vZHVsZXMvZDMtdGltZXIvZGlzdC9kMy10aW1lci5tanMiLCAiLi4vLi4vLi4vLi4vbm9kZV9tb2R1bGVzLy5wbnBtL2QzLWZvcmNlQDMuMC4xL25vZGVfbW9kdWxlcy9kMy1mb3JjZS9kaXN0L2QzLWZvcmNlLm1qcyIsICIuLi9zcmMvbGF5b3V0LnRzIiwgIi4uL3NyYy9yZXBsYXkudHMiLCAiLi4vc3JjL3N0YWdlLnRzIiwgIi4uL3NyYy9jYW1lcmEudHMiLCAiLi4vc3JjL3BhaW50LnRzIiwgIi4uL3NyYy9zdGF0dXMtYmFyLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBQcm9qZWN0IG1hcDogYSBwcm9qZWN0J3MgdGlja2V0cywgYWdlbnQgc2Vzc2lvbnMgYW5kIG5vdGVzIGFzIGRvdHMsIGpvaW5lZCBieSB3aGF0IG1hZGUgd2hhdC5cbmltcG9ydCB7IFBsdWdpbiwgVEZpbGUsIGRlYm91bmNlLCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGJ1aWxkR3JhcGgsIHR5cGUgRG90LCB0eXBlIEdyYXBoIH0gZnJvbSAnLi9ncmFwaCc7XG5pbXBvcnQgdHlwZSB7IFBsYWNlcywgUG9pbnQgfSBmcm9tICcuL2xheW91dCc7XG5pbXBvcnQgeyByZWFkTm90ZXMgfSBmcm9tICcuL25vdGVzJztcbmltcG9ydCB7IG9wZW5UaWNrZXQsIHJlYWRRdWV1ZSB9IGZyb20gJy4vcXVldWUnO1xuaW1wb3J0IHsgUnVubmluZywgdHlwZSBBZ2VudFNvdXJjZSwgdHlwZSBBZ2VudFN0YXR1cyB9IGZyb20gJy4vcnVubmluZyc7XG5pbXBvcnQgeyBQcm9qZWN0TWFwVmlldywgVklFV19UWVBFLCB0eXBlIE1hcEhvc3QgfSBmcm9tICcuL3ZpZXcnO1xuXG4vKiogV2hlcmUgdGhlIHBsYWNlcyBhcmUga2VwdCBvbiB0aGlzIGNvbXB1dGVyLCBzbyB0aGUgbWFwIGxvb2tzIHRoZSBzYW1lIHRvbW9ycm93LiAqL1xuY29uc3QgU1RPUkUgPSAncHJvamVjdC1tYXAtcGxhY2VzJztcbnR5cGUgU3RvcmVkID0gUGFydGlhbDxSZWNvcmQ8J3RoaXMnIHwgJ2FsbCcsIFJlY29yZDxzdHJpbmcsIFBvaW50Pj4+O1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBQcm9qZWN0TWFwUGx1Z2luIGV4dGVuZHMgUGx1Z2luIGltcGxlbWVudHMgTWFwSG9zdCB7XG4gIHByaXZhdGUgc3RvcmVkID0gbmV3IE1hcDxib29sZWFuLCBQbGFjZXM+KCk7XG4gIHByaXZhdGUgcnVubmluZyE6IFJ1bm5pbmc7XG4gIHByaXZhdGUgZHJhd24gPSAnJztcblxuICBhc3luYyBvbmxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5yZWdpc3RlclZpZXcoVklFV19UWVBFLCAobGVhZjogV29ya3NwYWNlTGVhZikgPT4gbmV3IFByb2plY3RNYXBWaWV3KGxlYWYsIHRoaXMpKTtcbiAgICB0aGlzLmFkZENvbW1hbmQoeyBpZDogJ29wZW4nLCBuYW1lOiAnU2hvdycsIGljb246ICd3YXlwb2ludHMnLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLm9wZW5WaWV3KCkgfSk7XG4gICAgdGhpcy5hZGRDb21tYW5kKHsgaWQ6ICdvcGVuLXJpZ2h0JywgbmFtZTogJ1Nob3cgaW4gcmlnaHQgc2lkZWJhcicsIGljb246ICd3YXlwb2ludHMnLCBjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLm9wZW5WaWV3KHRydWUpIH0pO1xuICAgIHRoaXMucnVubmluZyA9IG5ldyBSdW5uaW5nKCh3aW5kb3cgYXMgdW5rbm93biBhcyB7IGhlbGVuaXRlPzogeyBhZ2VudD86IEFnZW50U291cmNlIH0gfSkuaGVsZW5pdGU/LmFnZW50LCAoKSA9PiB0aGlzLnZpZXdzKCkuZm9yRWFjaCgodikgPT4gdi5kcmF3KCkpKTtcbiAgICB0aGlzLnJlZ2lzdGVyKHRoaXMucnVubmluZy5mb2xsb3coKSk7XG5cbiAgICBjb25zdCB7IHdvcmtzcGFjZSwgbWV0YWRhdGFDYWNoZSwgdmF1bHQgfSA9IHRoaXMuYXBwO1xuICAgIGNvbnN0IGxhdGVyID0gZGVib3VuY2UoKCkgPT4gdGhpcy5yZWZyZXNoKCksIDUwMCwgZmFsc2UpO1xuICAgIHRoaXMucmVnaXN0ZXIoKCkgPT4gbGF0ZXIuY2FuY2VsKCkpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCgod29ya3NwYWNlIGFzIGFueSkub24oJ3dvcmstcXVldWU6Y2hhbmdlZCcsIGxhdGVyKSk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KG1ldGFkYXRhQ2FjaGUub24oJ2NoYW5nZWQnLCBsYXRlcikpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudChtZXRhZGF0YUNhY2hlLm9uKCdyZXNvbHZlZCcsIGxhdGVyKSk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHZhdWx0Lm9uKCdyZW5hbWUnLCBsYXRlcikpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh2YXVsdC5vbignZGVsZXRlJywgbGF0ZXIpKTtcbiAgICAvLyBUaGUgcXVldWUgdHVybmVkIG9uIG9yIG9mZiBzYXlzIG5vdGhpbmcsIGFuZCBtaWRuaWdodCBtb3ZlcyB0b2RheS5cbiAgICB0aGlzLnJlZ2lzdGVySW50ZXJ2YWwod2luZG93LnNldEludGVydmFsKCgpID0+IHRoaXMucmVmcmVzaCgpLCAxMF8wMDApKTtcbiAgICB3b3Jrc3BhY2Uub25MYXlvdXRSZWFkeSgoKSA9PiB0aGlzLnJlZnJlc2goKSk7XG4gIH1cblxuICBwcml2YXRlIHZpZXdzKCk6IFByb2plY3RNYXBWaWV3W10ge1xuICAgIHJldHVybiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFZJRVdfVFlQRSkuZmxhdE1hcCgobCkgPT4gKGwudmlldyBpbnN0YW5jZW9mIFByb2plY3RNYXBWaWV3ID8gW2wudmlld10gOiBbXSkpO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRQbHVnaW4gPSAoaWQ6IHN0cmluZyk6IHVua25vd24gPT4gKHRoaXMuYXBwIGFzIGFueSkucGx1Z2lucz8uZ2V0UGx1Z2luPy4oaWQpO1xuXG4gIC8qKiBEcmF3cyB0aGUgb3BlbiBtYXBzIGFnYWluIHdoZW4gd2hhdCB0aGV5IHNob3cgaGFzIGNoYW5nZWQuICovXG4gIHByaXZhdGUgcmVmcmVzaCgpOiB2b2lkIHtcbiAgICBjb25zdCB2aWV3cyA9IHRoaXMudmlld3MoKTtcbiAgICBpZiAoIXZpZXdzLmxlbmd0aCkgcmV0dXJuO1xuICAgIGNvbnN0IGFsbCA9IHZpZXdzLnNvbWUoKHYpID0+IHYuZ2V0U3RhdGUoKS5zY29wZSA9PT0gJ2FsbCcpO1xuICAgIGNvbnN0IHsgZG90cywgbGlua3MgfSA9IHRoaXMuZ3JhcGgoYWxsKTtcbiAgICBjb25zdCBub3cgPSBKU09OLnN0cmluZ2lmeShbYWxsLCB0aGlzLmhhc090aGVycygpLCBuZXcgRGF0ZSgpLnRvRGF0ZVN0cmluZygpLCBkb3RzLm1hcCgoZCkgPT4gW2Qua2V5LCBkLnRpdGxlLCBkLmF0LCBkLmJpZywgZC50aWNrZXQ/LnN0YXR1c10pLCBsaW5rc10pO1xuICAgIGlmIChub3cgPT09IHRoaXMuZHJhd24pIHJldHVybjtcbiAgICB0aGlzLmRyYXduID0gbm93O1xuICAgIGZvciAoY29uc3QgdiBvZiB2aWV3cykgdm9pZCB2LnJlZnJlc2goKTtcbiAgfVxuXG4gIGdyYXBoKGFsbDogYm9vbGVhbik6IEdyYXBoIHtcbiAgICByZXR1cm4gYnVpbGRHcmFwaCh7IC4uLnJlYWRRdWV1ZSh0aGlzLmdldFBsdWdpbiksIGFsbCwgbm90ZXM6IHJlYWROb3Rlcyh0aGlzLmFwcCksIHJlc29sdmVkOiB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLnJlc29sdmVkTGlua3MgfSk7XG4gIH1cblxuICBoYXNPdGhlcnMoKTogYm9vbGVhbiB7XG4gICAgY29uc3QgeyB0aWNrZXRzLCBoZXJlIH0gPSByZWFkUXVldWUodGhpcy5nZXRQbHVnaW4pO1xuICAgIHJldHVybiBoZXJlICE9PSBudWxsICYmIHRpY2tldHMuc29tZSgodCkgPT4gdC52YXVsdCAhPT0gaGVyZSk7XG4gIH1cblxuICBwcm9qZWN0TmFtZSgpOiBzdHJpbmcge1xuICAgIHJldHVybiB0aGlzLmFwcC52YXVsdC5nZXROYW1lKCk7XG4gIH1cblxuICBsaXZlKGQ6IERvdCk6IEFnZW50U3RhdHVzIHwgdW5kZWZpbmVkIHtcbiAgICByZXR1cm4gdGhpcy5ydW5uaW5nLnN0YXR1cyhkLmlkcyk7XG4gIH1cblxuICBwbGFjZXMoYWxsOiBib29sZWFuKTogUGxhY2VzIHtcbiAgICBsZXQgcGxhY2VzID0gdGhpcy5zdG9yZWQuZ2V0KGFsbCk7XG4gICAgaWYgKCFwbGFjZXMpIHtcbiAgICAgIGNvbnN0IGtlcHQgPSAodGhpcy5hcHAubG9hZExvY2FsU3RvcmFnZShTVE9SRSkgYXMgU3RvcmVkIHwgbnVsbCk/LlthbGwgPyAnYWxsJyA6ICd0aGlzJ107XG4gICAgICBwbGFjZXMgPSBuZXcgTWFwKE9iamVjdC5lbnRyaWVzKGtlcHQgPz8ge30pLmZpbHRlcigoWywgcF0pID0+IEFycmF5LmlzQXJyYXkocCkgJiYgcC5ldmVyeShOdW1iZXIuaXNGaW5pdGUpKSk7XG4gICAgICB0aGlzLnN0b3JlZC5zZXQoYWxsLCBwbGFjZXMpO1xuICAgIH1cbiAgICByZXR1cm4gcGxhY2VzO1xuICB9XG5cbiAga2VlcChhbGw6IGJvb2xlYW4sIHBsYWNlczogUGxhY2VzKTogdm9pZCB7XG4gICAgY29uc3QgYmVmb3JlID0gdGhpcy5wbGFjZXMoYWxsKTtcbiAgICAvLyBBIGRvdCB0aGF0IGlzIGdvbmUgbWF5IGJlIGJhY2s6IHRoZSBxdWV1ZSB0dXJuZWQgb2ZmLCBvciBub3RlcyBub3QgcmVhZCB5ZXQuIEl0cyBwbGFjZSBpcyBrZXB0LCB1cCB0byBhIHBvaW50LlxuICAgIGNvbnN0IG1lcmdlZDogUGxhY2VzID0gYmVmb3JlLnNpemUgPiAyICogcGxhY2VzLnNpemUgKyA1MDAgPyBwbGFjZXMgOiBuZXcgTWFwKFsuLi5iZWZvcmUsIC4uLnBsYWNlc10pO1xuICAgIHRoaXMuc3RvcmVkLnNldChhbGwsIG1lcmdlZCk7XG4gICAgY29uc3Qgb3V0OiBTdG9yZWQgPSB7IHRoaXM6IE9iamVjdC5mcm9tRW50cmllcyh0aGlzLnBsYWNlcyhmYWxzZSkpLCBhbGw6IE9iamVjdC5mcm9tRW50cmllcyh0aGlzLnBsYWNlcyh0cnVlKSkgfTtcbiAgICB0cnkge1xuICAgICAgdGhpcy5hcHAuc2F2ZUxvY2FsU3RvcmFnZShTVE9SRSwgb3V0KTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8qIGZ1bGw6IHRoZSBtYXAgaXMgbGFpZCBvdXQgYWdhaW4gbmV4dCB0aW1lICovXG4gICAgfVxuICB9XG5cbiAgYXN5bmMgb3BlbihkOiBEb3QpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZC50aWNrZXQpIHtcbiAgICAgIGlmICghKGF3YWl0IG9wZW5UaWNrZXQodGhpcy5nZXRQbHVnaW4sIGQudGlja2V0LmlkKSkpIHVpLm5vdGljZShgQ291bGQgbm90IG9wZW4gJHtkLnRpY2tldC5pZH0gaW4gdGhlIHdvcmsgcXVldWUuYCwgeyBraW5kOiAnZXJyb3InIH0pO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKGQucGF0aCA/PyAnJyk7XG4gICAgaWYgKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkgYXdhaXQgdGhpcy5hcHAud29ya3NwYWNlLmdldExlYWYoJ3RhYicpLm9wZW5GaWxlKGZpbGUpO1xuICAgIGVsc2UgdWkubm90aWNlKGAke2QudGl0bGV9IGlzIGdvbmUuYCwgeyBraW5kOiAnZXJyb3InIH0pO1xuICB9XG5cbiAgYXN5bmMgb3BlblZpZXcocmlnaHQgPSBmYWxzZSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHsgd29ya3NwYWNlIH0gPSB0aGlzLmFwcDtcbiAgICBjb25zdCBleGlzdGluZyA9IHdvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoVklFV19UWVBFKS5maW5kKChsKSA9PiAhcmlnaHQgfHwgbC5nZXRSb290KCkgPT09IHdvcmtzcGFjZS5yaWdodFNwbGl0KTtcbiAgICBjb25zdCBsZWFmID0gZXhpc3RpbmcgPz8gKHJpZ2h0ID8gd29ya3NwYWNlLmdldFJpZ2h0TGVhZihmYWxzZSkgOiB3b3Jrc3BhY2UuZ2V0TGVhZigndGFiJykpO1xuICAgIGlmICghbGVhZikgcmV0dXJuO1xuICAgIGlmICghZXhpc3RpbmcpIGF3YWl0IGxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogVklFV19UWVBFLCBhY3RpdmU6IHRydWUgfSk7XG4gICAgYXdhaXQgd29ya3NwYWNlLnJldmVhbExlYWYobGVhZik7XG4gIH1cbn1cbiIsICIvLyBUaGUgZG90cyBhbmQgbGluZXMgb2YgdGhlIG1hcCwgZnJvbSBwbGFpbiBkYXRhOiB0aWNrZXRzLCBzZXNzaW9uIG5vdGVzIGFuZCB0aGUgbGlua3MgYmV0d2VlbiBub3Rlcy5cbmV4cG9ydCB0eXBlIEtpbmQgPSAndGlja2V0JyB8ICdzZXNzaW9uJyB8ICdub3RlJztcbmV4cG9ydCBjb25zdCBLSU5EUzogcmVhZG9ubHkgS2luZFtdID0gWyd0aWNrZXQnLCAnc2Vzc2lvbicsICdub3RlJ107XG5cbi8qKiBXaGF0IHRoZSBtYXAgcmVhZHMgb2YgYSBxdWV1ZSB0aWNrZXQuICovXG5leHBvcnQgaW50ZXJmYWNlIFF1ZXVlVGlja2V0IHtcbiAgaWQ6IHN0cmluZztcbiAgdGl0bGU6IHN0cmluZztcbiAgc3RhdHVzOiBzdHJpbmc7XG4gIC8qKiBUaGUgaWQgb2YgdGhlIHByb2plY3QgdGhhdCBvd25zIGl0LiAqL1xuICB2YXVsdDogc3RyaW5nO1xuICBjcmVhdGVkPzogc3RyaW5nO1xuICBjbG9zZWQ/OiBzdHJpbmc7XG4gIC8qKiBXaG8gZmlsZWQgaXQ6IGEgc2Vzc2lvbidzIGlkLCBvciBhIHdvcmQgc3VjaCBhcyBcInVzZXJcIi4gKi9cbiAgYnk/OiBzdHJpbmc7XG4gIC8qKiBUaGUgc2Vzc2lvbiB0aGF0IHdvcmtzIG9yIHdvcmtlZCBpdC4gKi9cbiAgc2Vzc2lvbj86IHN0cmluZztcbiAgcGFyZW50Pzogc3RyaW5nO1xuICBibG9ja2Vycz86IHJlYWRvbmx5IHN0cmluZ1tdO1xuICBraW5kPzogc3RyaW5nO1xuICAvKiogTWFya2Rvd24gZmlsZXMsIGFzIHBhdGhzIGluIHRoZSBwcm9qZWN0IHRoYXQgb3ducyBpdC4gKi9cbiAgZG9jcz86IHJlYWRvbmx5IHN0cmluZ1tdO1xuICBtb3Zlcz86IHJlYWRvbmx5IHsgdG86IHN0cmluZzsgYXQ6IHN0cmluZyB9W107XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWFwTm90ZSB7XG4gIHBhdGg6IHN0cmluZztcbiAgdGl0bGU6IHN0cmluZztcbiAgLyoqIFdoZW4gaXQgd2FzIG1hZGUsIGluIG1zLiAqL1xuICBhdDogbnVtYmVyO1xuICAvKiogU2V0IG9uIGFuIGFnZW50IHNlc3Npb24ncyBub3RlOiB0aGUgaWRzIGl0IGdvZXMgYnkuICovXG4gIHNlc3Npb24/OiByZWFkb25seSBzdHJpbmdbXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBEb3Qge1xuICBrZXk6IHN0cmluZztcbiAga2luZDogS2luZDtcbiAgdGl0bGU6IHN0cmluZztcbiAgLyoqIFRoZSBmaXJzdCBkYXkgaXQgaXMgb24gdGhlIG1hcCwgaW4gbXMuICovXG4gIGF0OiBudW1iZXI7XG4gIC8qKiBBbiBpbml0aWF0aXZlOiBkcmF3biBiaWcsIHdpdGggaXRzIG5hbWUuICovXG4gIGJpZzogYm9vbGVhbjtcbiAgLyoqIEhvdyBtYW55IGRvdHMgaXQgaXMgam9pbmVkIHRvLiAqL1xuICBsaW5rczogbnVtYmVyO1xuICB0aWNrZXQ/OiBRdWV1ZVRpY2tldDtcbiAgcGF0aD86IHN0cmluZztcbiAgLyoqIEEgc2Vzc2lvbidzIGlkcywgdG8gbG9vayB1cCB3aGV0aGVyIGl0IGlzIHdvcmtpbmcuICovXG4gIGlkcz86IHJlYWRvbmx5IHN0cmluZ1tdO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEdyYXBoIHtcbiAgZG90czogRG90W107XG4gIC8qKiBQYWlycyBvZiBpbmRleGVzIGludG8gYGRvdHNgLCBlYWNoIHBhaXIgb25jZS4gKi9cbiAgbGlua3M6IFtudW1iZXIsIG51bWJlcl1bXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBHcmFwaElucHV0IHtcbiAgdGlja2V0czogcmVhZG9ubHkgUXVldWVUaWNrZXRbXTtcbiAgLyoqIFRoZSBvcGVuIHByb2plY3QncyBpZC4gTnVsbCB3aGVuIGl0IGlzIG5vdCBrbm93bjogdGhlbiBubyB0aWNrZXQncyBkb2N1bWVudHMgYXJlIGxvb2tlZCB1cC4gKi9cbiAgaGVyZTogc3RyaW5nIHwgbnVsbDtcbiAgLyoqIEV2ZXJ5IHByb2plY3QncyB0aWNrZXRzLCBub3Qgb25seSB0aGUgb3BlbiBvbmUncy4gKi9cbiAgYWxsOiBib29sZWFuO1xuICAvKiogTm90ZXMgb2YgdGhlIG9wZW4gcHJvamVjdCwgc2Vzc2lvbiBub3RlcyBhbW9uZyB0aGVtLiAqL1xuICBub3RlczogcmVhZG9ubHkgTWFwTm90ZVtdO1xuICAvKiogYG1ldGFkYXRhQ2FjaGUucmVzb2x2ZWRMaW5rc2A6IGZvciBlYWNoIG5vdGUsIHRoZSBmaWxlcyBpdCBsaW5rcyB0by4gKi9cbiAgcmVzb2x2ZWQ6IFJlYWRvbmx5PFJlY29yZDxzdHJpbmcsIFJlYWRvbmx5PFJlY29yZDxzdHJpbmcsIG51bWJlcj4+Pj47XG59XG5cbmNvbnN0IHRpbWUgPSAoaXNvOiBzdHJpbmcgfCB1bmRlZmluZWQpOiBudW1iZXIgPT4gRGF0ZS5wYXJzZShpc28gPz8gJycpO1xuXG5leHBvcnQgZnVuY3Rpb24gYnVpbGRHcmFwaCh7IHRpY2tldHMsIGhlcmUsIGFsbCwgbm90ZXMsIHJlc29sdmVkIH06IEdyYXBoSW5wdXQpOiBHcmFwaCB7XG4gIGNvbnN0IGRvdHM6IERvdFtdID0gW107XG4gIGNvbnN0IGFkZCA9IChkOiBPbWl0PERvdCwgJ2xpbmtzJyB8ICdiaWcnPiAmIHsgYmlnPzogYm9vbGVhbiB9KTogbnVtYmVyID0+IGRvdHMucHVzaCh7IGJpZzogZmFsc2UsIC4uLmQsIGxpbmtzOiAwIH0pIC0gMTtcblxuICBjb25zdCBieUlkID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcbiAgZm9yIChjb25zdCB0IG9mIHRpY2tldHMpIHtcbiAgICBpZiAoKCFhbGwgJiYgaGVyZSAhPT0gbnVsbCAmJiB0LnZhdWx0ICE9PSBoZXJlKSB8fCBieUlkLmhhcyh0LmlkKSkgY29udGludWU7XG4gICAgY29uc3QgYXQgPSBbdGltZSh0LmNyZWF0ZWQpLCB0aW1lKHQubW92ZXM/LlswXT8uYXQpLCB0aW1lKHQuY2xvc2VkKV0uZmluZChOdW1iZXIuaXNGaW5pdGUpID8/IDA7XG4gICAgYnlJZC5zZXQodC5pZCwgYWRkKHsga2V5OiBgdGlja2V0OiR7dC5pZH1gLCBraW5kOiAndGlja2V0JywgdGl0bGU6IGAke3QuaWR9ICR7dC50aXRsZX1gLCBhdCwgYmlnOiB0LmtpbmQgPT09ICdpbml0aWF0aXZlJywgdGlja2V0OiB0IH0pKTtcbiAgfVxuICBjb25zdCBieVBhdGggPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuICBjb25zdCBieVNlc3Npb24gPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuICBmb3IgKGNvbnN0IG4gb2Ygbm90ZXMpIHtcbiAgICBjb25zdCBraW5kID0gbi5zZXNzaW9uID8gJ3Nlc3Npb24nIDogJ25vdGUnO1xuICAgIGNvbnN0IGkgPSBhZGQoeyBrZXk6IGAke2tpbmR9OiR7bi5wYXRofWAsIGtpbmQsIHRpdGxlOiBuLnRpdGxlLCBhdDogbi5hdCwgcGF0aDogbi5wYXRoLCBpZHM6IG4uc2Vzc2lvbiB9KTtcbiAgICBieVBhdGguc2V0KG4ucGF0aCwgaSk7XG4gICAgZm9yIChjb25zdCBpZCBvZiBuLnNlc3Npb24gPz8gW10pIGlmIChpZCAmJiAhYnlTZXNzaW9uLmhhcyhpZCkpIGJ5U2Vzc2lvbi5zZXQoaWQsIGkpO1xuICB9XG5cbiAgY29uc3Qgc2VlbiA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBsaW5rczogW251bWJlciwgbnVtYmVyXVtdID0gW107XG4gIGNvbnN0IGpvaW4gPSAoYTogbnVtYmVyIHwgdW5kZWZpbmVkLCBiOiBudW1iZXIgfCB1bmRlZmluZWQpOiB2b2lkID0+IHtcbiAgICBpZiAoYSA9PT0gdW5kZWZpbmVkIHx8IGIgPT09IHVuZGVmaW5lZCB8fCBhID09PSBiKSByZXR1cm47XG4gICAgY29uc3QgcGFpciA9IGEgPCBiID8gYCR7YX0gJHtifWAgOiBgJHtifSAke2F9YDtcbiAgICBpZiAoc2Vlbi5oYXMocGFpcikpIHJldHVybjtcbiAgICBzZWVuLmFkZChwYWlyKTtcbiAgICBsaW5rcy5wdXNoKFthLCBiXSk7XG4gIH07XG4gIGZvciAoY29uc3QgW2lkLCBpXSBvZiBieUlkKSB7XG4gICAgY29uc3QgdCA9IGRvdHNbaV0hLnRpY2tldCE7XG4gICAgam9pbihieUlkLmdldCh0LnBhcmVudCA/PyAnJyksIGkpO1xuICAgIGZvciAoY29uc3QgYiBvZiB0LmJsb2NrZXJzID8/IFtdKSBqb2luKGJ5SWQuZ2V0KGIpLCBpKTtcbiAgICBqb2luKGJ5U2Vzc2lvbi5nZXQodC5ieSA/PyAnJyksIGJ5SWQuZ2V0KGlkKSk7XG4gICAgam9pbihpLCBieVNlc3Npb24uZ2V0KHQuc2Vzc2lvbiA/PyAnJykpO1xuICAgIC8vIFRoZSBwYXRocyBhcmUgaW4gdGhlIHByb2plY3QgdGhhdCBvd25zIHRoZSB0aWNrZXQsIGFuZCBvbmx5IHRoZSBvcGVuIG9uZSdzIG5vdGVzIGFyZSBoZXJlLlxuICAgIGlmICh0LnZhdWx0ICE9PSBoZXJlKSBjb250aW51ZTtcbiAgICBmb3IgKGNvbnN0IHBhdGggb2YgdC5kb2NzID8/IFtdKSB7XG4gICAgICBjb25zdCBkb2MgPSBieVBhdGguZ2V0KHBhdGgpO1xuICAgICAgam9pbihpLCBkb2MpO1xuICAgICAgLy8gR2l0IHdyaXRlcyBhIGZpbGUgYW5ldywgd2hpY2ggbWFrZXMgaXQgbG9vayBuZXcuIEJ5IHRoZSB0aW1lIGl0cyB0aWNrZXQgY2xvc2VkLCB0aGUgZG9jdW1lbnQgd2FzIHRoZXJlLlxuICAgICAgY29uc3QgY2xvc2VkID0gdGltZSh0LmNsb3NlZCk7XG4gICAgICBpZiAoZG9jICE9PSB1bmRlZmluZWQgJiYgY2xvc2VkIDwgZG90c1tkb2NdIS5hdCkgZG90c1tkb2NdIS5hdCA9IGNsb3NlZDtcbiAgICB9XG4gIH1cbiAgZm9yIChjb25zdCBbZnJvbSwgdG9dIG9mIE9iamVjdC5lbnRyaWVzKHJlc29sdmVkKSkge1xuICAgIGNvbnN0IGEgPSBieVBhdGguZ2V0KGZyb20pO1xuICAgIGlmIChhICE9PSB1bmRlZmluZWQpIGZvciAoY29uc3QgcGF0aCBvZiBPYmplY3Qua2V5cyh0bykpIGpvaW4oYSwgYnlQYXRoLmdldChwYXRoKSk7XG4gIH1cblxuICAvLyBEb3RzIHdpdGggbm8gbGlua3MgYXJlIGxlZnQgb3V0LlxuICBmb3IgKGNvbnN0IFthLCBiXSBvZiBsaW5rcykge1xuICAgIGRvdHNbYV0hLmxpbmtzKys7XG4gICAgZG90c1tiXSEubGlua3MrKztcbiAgfVxuICBjb25zdCBhdCA9IG5ldyBNYXA8bnVtYmVyLCBudW1iZXI+KCk7XG4gIGNvbnN0IGtlcHQgPSBkb3RzLmZpbHRlcigoZCwgaSkgPT4gZC5saW5rcyA+IDAgJiYgYXQuc2V0KGksIGF0LnNpemUpKTtcbiAgcmV0dXJuIHsgZG90czoga2VwdCwgbGlua3M6IGxpbmtzLm1hcCgoW2EsIGJdKSA9PiBbYXQuZ2V0KGEpISwgYXQuZ2V0KGIpIV0pIH07XG59XG5cbi8qKiBGb3IgZWFjaCBkb3QsIHRoZSBkb3RzIGl0IGlzIGpvaW5lZCB0by4gKi9cbmV4cG9ydCBmdW5jdGlvbiBuZWlnaGJvdXJzKGc6IEdyYXBoKTogbnVtYmVyW11bXSB7XG4gIGNvbnN0IG5lYXI6IG51bWJlcltdW10gPSBnLmRvdHMubWFwKCgpID0+IFtdKTtcbiAgZm9yIChjb25zdCBbYSwgYl0gb2YgZy5saW5rcykge1xuICAgIG5lYXJbYV0hLnB1c2goYik7XG4gICAgbmVhcltiXSEucHVzaChhKTtcbiAgfVxuICByZXR1cm4gbmVhcjtcbn1cbiIsICIvLyBUaGUgb3BlbiBwcm9qZWN0J3Mgbm90ZXMsIGFnZW50IHNlc3Npb25zIGFtb25nIHRoZW0uXG5pbXBvcnQgdHlwZSB7IEFwcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB0eXBlIHsgTWFwTm90ZSB9IGZyb20gJy4vZ3JhcGgnO1xuXG5jb25zdCB0ZXh0ID0gKHY6IHVua25vd24pOiBzdHJpbmcgPT4gKHR5cGVvZiB2ID09PSAnc3RyaW5nJyB8fCB0eXBlb2YgdiA9PT0gJ251bWJlcicgPyBTdHJpbmcodikgOiAnJyk7XG5cbmV4cG9ydCBmdW5jdGlvbiByZWFkTm90ZXMoYXBwOiBBcHApOiBNYXBOb3RlW10ge1xuICByZXR1cm4gYXBwLnZhdWx0LmdldE1hcmtkb3duRmlsZXMoKS5tYXAoKGZpbGUpID0+IHtcbiAgICBjb25zdCBmbSA9IGFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlKT8uZnJvbnRtYXR0ZXI7XG4gICAgY29uc3QgbWFkZSA9IFtmaWxlLnN0YXQuY3RpbWUsIGZpbGUuc3RhdC5tdGltZSwgRGF0ZS5wYXJzZSh0ZXh0KGZtPy5jcmVhdGVkKSB8fCB0ZXh0KGZtPy5zdGFydGVkKSldLmZpbHRlcigodCkgPT4gdCA+IDApO1xuICAgIGNvbnN0IGF0ID0gbWFkZS5sZW5ndGggPyBNYXRoLm1pbiguLi5tYWRlKSA6IERhdGUubm93KCk7XG4gICAgaWYgKGZtPy5oZWxlbml0ZSAhPT0gJ3Nlc3Npb24nKSByZXR1cm4geyBwYXRoOiBmaWxlLnBhdGgsIHRpdGxlOiBmaWxlLmJhc2VuYW1lLCBhdCB9O1xuICAgIC8vIEFmdGVyIGEgL2NsZWFyIGEgc2Vzc2lvbiBoYXMgdHdvIGlkczogdGhlIG9uZSBIZWxlbml0ZSBzdGFydGVkIGl0IHVuZGVyIGFuZCBDbGF1ZGUgQ29kZSdzIG93bi5cbiAgICBjb25zdCBzZXNzaW9uID0gW3RleHQoZm0uaGVsZW5pdGVfc2Vzc2lvbiksIHRleHQoZm0uc2Vzc2lvbl9pZCldLmZpbHRlcihCb29sZWFuKTtcbiAgICByZXR1cm4geyBwYXRoOiBmaWxlLnBhdGgsIHRpdGxlOiB0ZXh0KGZtLnRpdGxlKSB8fCBmaWxlLmJhc2VuYW1lLCBhdCwgc2Vzc2lvbiB9O1xuICB9KTtcbn1cbiIsICIvLyBSZWFkcyB0aGUgV29yayBxdWV1ZSBwbHVnaW4uIEl0IGlzIEhlbGVuaXRlJ3Mgb3duIGFuZCB0aGlzIGlzIG5vdCBhIGRvY3VtZW50ZWQgQVBJLCBzbyBldmVyeSBzdGVwIGlzIGd1YXJkZWQuXG5pbXBvcnQgdHlwZSB7IFF1ZXVlVGlja2V0IH0gZnJvbSAnLi9ncmFwaCc7XG5cbmludGVyZmFjZSBRdWV1ZSB7XG4gIHNuYXBzaG90OiB7IHRpY2tldHM/OiByZWFkb25seSBRdWV1ZVRpY2tldFtdOyBhbGw/OiByZWFkb25seSBRdWV1ZVRpY2tldFtdIH07XG4gIHZhdWx0SWQ/KCk6IHN0cmluZztcbiAgb3BlblRpY2tldD8oaWQ6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj47XG59XG5cbmV4cG9ydCB0eXBlIEdldFBsdWdpbiA9IChpZDogc3RyaW5nKSA9PiB1bmtub3duO1xuXG5mdW5jdGlvbiBmaW5kKGdldFBsdWdpbjogR2V0UGx1Z2luKTogUXVldWUgfCBudWxsIHtcbiAgY29uc3QgcSA9IGdldFBsdWdpbignY29yZS13b3JrLXF1ZXVlJykgYXMgUGFydGlhbDxRdWV1ZT4gfCBudWxsIHwgdW5kZWZpbmVkO1xuICByZXR1cm4gcSAmJiBBcnJheS5pc0FycmF5KHEuc25hcHNob3Q/LnRpY2tldHMpID8gKHEgYXMgUXVldWUpIDogbnVsbDtcbn1cblxuLyoqIEV2ZXJ5IHByb2plY3QncyB0aWNrZXRzIGFuZCB0aGUgb3BlbiBwcm9qZWN0J3MgaWQuIE5vIHRpY2tldHMgd2hlbiB0aGUgcXVldWUgaXMgb2ZmLCBvciBzaGFwZWQgZGlmZmVyZW50bHkuICovXG5leHBvcnQgZnVuY3Rpb24gcmVhZFF1ZXVlKGdldFBsdWdpbjogR2V0UGx1Z2luKTogeyB0aWNrZXRzOiByZWFkb25seSBRdWV1ZVRpY2tldFtdOyBoZXJlOiBzdHJpbmcgfCBudWxsIH0ge1xuICBjb25zdCBxID0gZmluZChnZXRQbHVnaW4pO1xuICBpZiAoIXEpIHJldHVybiB7IHRpY2tldHM6IFtdLCBoZXJlOiBudWxsIH07XG4gIGxldCBoZXJlOiB1bmtub3duID0gbnVsbDtcbiAgdHJ5IHtcbiAgICBoZXJlID0gcS52YXVsdElkPy4oKTtcbiAgfSBjYXRjaCB7XG4gICAgLyogbm8gcHJvamVjdCBmaWx0ZXIgdGhlbiAqL1xuICB9XG4gIGNvbnN0IGtub3duID0gdHlwZW9mIGhlcmUgPT09ICdzdHJpbmcnICYmIGhlcmUgPyBoZXJlIDogbnVsbDtcbiAgLy8gV2l0aG91dCB0aGUgcHJvamVjdCdzIGlkLCBpdHMgb3duIGxpc3QgaXMgYWxsIHRoYXQgY2FuIGJlIHRvbGQgYXBhcnQuXG4gIGNvbnN0IHRpY2tldHMgPSBrbm93biAmJiBBcnJheS5pc0FycmF5KHEuc25hcHNob3QuYWxsKSA/IHEuc25hcHNob3QuYWxsIDogcS5zbmFwc2hvdC50aWNrZXRzITtcbiAgcmV0dXJuIHsgdGlja2V0cywgaGVyZToga25vd24gfTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIG9wZW5UaWNrZXQoZ2V0UGx1Z2luOiBHZXRQbHVnaW4sIGlkOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgY29uc3QgcXVldWUgPSBmaW5kKGdldFBsdWdpbik7XG4gIGlmICh0eXBlb2YgcXVldWU/Lm9wZW5UaWNrZXQgIT09ICdmdW5jdGlvbicpIHJldHVybiBmYWxzZTtcbiAgdHJ5IHtcbiAgICByZXR1cm4gISEoYXdhaXQgcXVldWUub3BlblRpY2tldChpZCkpO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZmFsc2U7XG4gIH1cbn1cbiIsICIvLyBXaGljaCBzZXNzaW9ucyBhcmUgd29ya2luZyBub3csIGFzIEhlbGVuaXRlJ3MgYWdlbnQgYnJpZGdlIHNheXMuIEl0IGlzIGludGVybmFsLCBzbyBldmVyeSBzdGVwIGlzIGd1YXJkZWQ6IHdpdGhvdXQgaXRcbi8vIG5vIHNlc3Npb24gaXMgd29ya2luZy5cbmV4cG9ydCB0eXBlIEFnZW50U3RhdHVzID0gJ2lkbGUnIHwgJ2J1c3knIHwgJ3dhaXRpbmcnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEFnZW50U291cmNlIHtcbiAgb25TdGF0dXM/KGNiOiAoZTogeyBzZXNzaW9uSWQ6IHN0cmluZzsgc3RhdHVzOiBBZ2VudFN0YXR1cyB9KSA9PiB2b2lkKTogKCkgPT4gdm9pZDtcbiAgc2Vzc2lvbnM/KG8/OiB7IGFsbD86IGJvb2xlYW4gfSk6IFByb21pc2U8eyBzZXNzaW9uSWQ6IHN0cmluZzsgc3RhdHVzOiBBZ2VudFN0YXR1czsgb2JzZXJ2ZWQ/OiBib29sZWFuIH1bXT47XG4gIHdoZW5Db25uZWN0ZWQ/KCk6IFByb21pc2U8dm9pZD47XG59XG5cbi8qKiBIb3cgbG9uZyBhZnRlciBhIHN0YXR1cyB0aGUgbGlzdCBpcyByZWFkIGFnYWluOiBhbiBlbmRlZCBzZXNzaW9uIGxlYXZlcyBpdCBqdXN0IGFmdGVyIGl0cyBsYXN0IHN0YXR1cy4gKi9cbmNvbnN0IFNFVFRMRV9NUyA9IDUwMDtcbi8qKiBTZXNzaW9ucyBjb21lIGFuZCBnbyB3aXRob3V0IGEgc3RhdHVzIHRvby4gKi9cbmNvbnN0IEVWRVJZX01TID0gNjBfMDAwO1xuXG5leHBvcnQgY2xhc3MgUnVubmluZyB7XG4gIHByaXZhdGUgbGl2ZSA9IG5ldyBNYXA8c3RyaW5nLCBBZ2VudFN0YXR1cz4oKTtcbiAgcHJpdmF0ZSBoZWFyZCA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBwcml2YXRlIHNvb24gPSAwO1xuXG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgc291cmNlOiBBZ2VudFNvdXJjZSB8IHVuZGVmaW5lZCwgcHJpdmF0ZSBjaGFuZ2VkOiAoKSA9PiB2b2lkKSB7fVxuXG4gIC8qKiBGb2xsb3dzIHRoZSBicmlkZ2UuIFJldHVybnMgaG93IHRvIHN0b3AuICovXG4gIGZvbGxvdygpOiAoKSA9PiB2b2lkIHtcbiAgICBpZiAodHlwZW9mIHRoaXMuc291cmNlPy5vblN0YXR1cyAhPT0gJ2Z1bmN0aW9uJykgcmV0dXJuICgpID0+IHt9O1xuICAgIGNvbnN0IG9mZiA9IHRoaXMuc291cmNlLm9uU3RhdHVzKChlKSA9PiB7XG4gICAgICB0aGlzLmhlYXJkLmFkZChlLnNlc3Npb25JZCk7XG4gICAgICB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuc29vbik7XG4gICAgICB0aGlzLnNvb24gPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB2b2lkIHRoaXMucmVhZCgpLCBTRVRUTEVfTVMpO1xuICAgICAgaWYgKHRoaXMubGl2ZS5nZXQoZS5zZXNzaW9uSWQpID09PSBlLnN0YXR1cykgcmV0dXJuO1xuICAgICAgdGhpcy5saXZlLnNldChlLnNlc3Npb25JZCwgZS5zdGF0dXMpO1xuICAgICAgdGhpcy5jaGFuZ2VkKCk7XG4gICAgfSk7XG4gICAgdm9pZCB0aGlzLnJlYWQoKTtcbiAgICB2b2lkIHRoaXMuc291cmNlLndoZW5Db25uZWN0ZWQ/LigpLnRoZW4oKCkgPT4gdGhpcy5yZWFkKCkpLmNhdGNoKCgpID0+IHt9KTtcbiAgICBjb25zdCB0aW1lciA9IHdpbmRvdy5zZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHRoaXMucmVhZCgpLCBFVkVSWV9NUyk7XG4gICAgcmV0dXJuICgpID0+IHtcbiAgICAgIG9mZj8uKCk7XG4gICAgICB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuc29vbik7XG4gICAgICB3aW5kb3cuY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gICAgfTtcbiAgfVxuXG4gIC8qKiBUaGUgZmlyc3Qgb2YgYSBzZXNzaW9uJ3MgaWRzIHRoYXQgdGhlIGJyaWRnZSBrbm93cyBzYXlzIGhvdyBpdCBzdGFuZHMuICovXG4gIHN0YXR1cyhpZHM6IHJlYWRvbmx5IHN0cmluZ1tdIHwgdW5kZWZpbmVkKTogQWdlbnRTdGF0dXMgfCB1bmRlZmluZWQge1xuICAgIGZvciAoY29uc3QgaWQgb2YgaWRzID8/IFtdKSBpZiAodGhpcy5saXZlLmhhcyhpZCkpIHJldHVybiB0aGlzLmxpdmUuZ2V0KGlkKTtcbiAgICByZXR1cm4gdW5kZWZpbmVkO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyByZWFkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuaGVhcmQuY2xlYXIoKTtcbiAgICBjb25zdCBsaXN0ID0gYXdhaXQgUHJvbWlzZS5yZXNvbHZlKHRoaXMuc291cmNlPy5zZXNzaW9ucz8uKHsgYWxsOiB0cnVlIH0pKS5jYXRjaCgoKSA9PiBudWxsKTtcbiAgICBpZiAoIUFycmF5LmlzQXJyYXkobGlzdCkpIHJldHVybjtcbiAgICBjb25zdCBuZXh0ID0gbmV3IE1hcDxzdHJpbmcsIEFnZW50U3RhdHVzPigpO1xuICAgIC8vIEEgc3RhdHVzIHRoZSBwcm9jZXNzIGhhcyBub3Qgc2FpZCBpdHNlbGYgKGl0IHdhcyBvbmx5IGp1c3QgYWRvcHRlZCkgc2F5cyBub3RoaW5nLlxuICAgIGZvciAoY29uc3QgeCBvZiBsaXN0KSBpZiAoeC5vYnNlcnZlZCkgbmV4dC5zZXQoeC5zZXNzaW9uSWQsIHguc3RhdHVzKTtcbiAgICAvLyBPbmUgdGhhdCBjYW1lIHdoaWxlIHRoZSBsaXN0IHdhcyByZWFkIGlzIG5ld2VyIHRoYW4gdGhlIGxpc3Qncy5cbiAgICBmb3IgKGNvbnN0IGlkIG9mIHRoaXMuaGVhcmQpIG5leHQuc2V0KGlkLCB0aGlzLmxpdmUuZ2V0KGlkKSEpO1xuICAgIGNvbnN0IHNhbWUgPSBuZXh0LnNpemUgPT09IHRoaXMubGl2ZS5zaXplICYmIFsuLi5uZXh0XS5ldmVyeSgoW2lkLCBzXSkgPT4gdGhpcy5saXZlLmdldChpZCkgPT09IHMpO1xuICAgIHRoaXMubGl2ZSA9IG5leHQ7XG4gICAgaWYgKCFzYW1lKSB0aGlzLmNoYW5nZWQoKTtcbiAgfVxufVxuIiwgIi8vIFRoZSBcIlByb2plY3QgbWFwXCIgdmlldy4gVGhlIHByb2plY3QgZmlsdGVyLCB0aGUgcGlja2VkIGRvdCBhbmQgdGhlIGhpZGRlbiBraW5kcyBhcmUgdmlldyBzdGF0ZSwgc28gQmFjayBhbmQgRm9yd2FyZFxuLy8gd2FsayB0aGVtLiBUaGUgZGF5IG9mIGEgcmVwbGF5IGlzIG5vdDogaXQgYWx3YXlzIGVuZHMgYXQgbm93LlxuaW1wb3J0IHsgSXRlbVZpZXcsIHNldFRvb2x0aXAsIHR5cGUgVmlld1N0YXRlUmVzdWx0LCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IEtJTkRTLCBuZWlnaGJvdXJzLCB0eXBlIERvdCwgdHlwZSBHcmFwaCwgdHlwZSBLaW5kIH0gZnJvbSAnLi9ncmFwaCc7XG5pbXBvcnQgeyBzZXR0bGUsIHR5cGUgUGxhY2VzLCB0eXBlIFBvaW50IH0gZnJvbSAnLi9sYXlvdXQnO1xuaW1wb3J0IHsgZGF5c09mLCBzdGF0dXNBdCwgc3RlcE1zIH0gZnJvbSAnLi9yZXBsYXknO1xuaW1wb3J0IHR5cGUgeyBBZ2VudFN0YXR1cyB9IGZyb20gJy4vcnVubmluZyc7XG5pbXBvcnQgeyBTdGFnZSB9IGZyb20gJy4vc3RhZ2UnO1xuaW1wb3J0IHsgY2xlYXJTdGF0dXNCYXIgfSBmcm9tICcuL3N0YXR1cy1iYXInO1xuaW1wb3J0IHR5cGUgeyBTY2VuZSB9IGZyb20gJy4vcGFpbnQnO1xuXG5leHBvcnQgY29uc3QgVklFV19UWVBFID0gJ3Byb2plY3QtbWFwJztcbi8qKiBUaGUgZW1wdHkgbWFwJ3Mgb25lIGxpbmUuICovXG5jb25zdCBFTVBUWSA9ICdOb3RoaW5nIGlzIGpvaW5lZCB5ZXQuIFRpY2tldHMsIHNlc3Npb25zIGFuZCBsaW5rZWQgbm90ZXMgc2hvdyB1cCBoZXJlLic7XG5cbmV4cG9ydCBpbnRlcmZhY2UgU3RhdGUge1xuICAvKiogRGVmYXVsdDogdGhlIG9wZW4gcHJvamVjdC4gKi9cbiAgc2NvcGU/OiAnYWxsJztcbiAgLyoqIFRoZSBwaWNrZWQgZG90J3Mga2V5LiAqL1xuICBwaWNrPzogc3RyaW5nO1xuICBoaWRlPzogS2luZFtdO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIE1hcEhvc3Qge1xuICBncmFwaChhbGw6IGJvb2xlYW4pOiBHcmFwaDtcbiAgLyoqIFdoZXRoZXIgb3RoZXIgcHJvamVjdHMgaGF2ZSB0aWNrZXRzIHRvIHNob3cuICovXG4gIGhhc090aGVycygpOiBib29sZWFuO1xuICBwcm9qZWN0TmFtZSgpOiBzdHJpbmc7XG4gIGxpdmUoZDogRG90KTogQWdlbnRTdGF0dXMgfCB1bmRlZmluZWQ7XG4gIHBsYWNlcyhhbGw6IGJvb2xlYW4pOiBQbGFjZXM7XG4gIGtlZXAoYWxsOiBib29sZWFuLCBwbGFjZXM6IFBsYWNlcyk6IHZvaWQ7XG4gIG9wZW4oZDogRG90KTogUHJvbWlzZTx2b2lkPjtcbn1cblxuY29uc3QgS0lORF9CVVRUT05TOiBSZWNvcmQ8S2luZCwgeyBpY29uOiBzdHJpbmc7IGxhYmVsOiBzdHJpbmcgfT4gPSB7XG4gIHRpY2tldDogeyBpY29uOiAndGlja2V0JywgbGFiZWw6ICdUaWNrZXRzJyB9LFxuICBzZXNzaW9uOiB7IGljb246ICdib3QnLCBsYWJlbDogJ1Nlc3Npb25zJyB9LFxuICBub3RlOiB7IGljb246ICdmaWxlLXRleHQnLCBsYWJlbDogJ05vdGVzJyB9LFxufTtcblxuLyoqIFRoZSBuYW1lcyB0aGUgYm9hcmQgZ2l2ZXMgdGhlbS4gKi9cbmNvbnN0IFNUQVRVUzogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgYmFja2xvZzogJ0JhY2tsb2cnLCByZWFkeTogJ1JlYWR5JywgcHJlcGFyaW5nOiAnUHJlcGFyaW5nJywgJ2VuZy1yZWFkeSc6ICdFbmdpbmVlcmluZyBSZWFkeScsIGRvaW5nOiAnRG9pbmcnLFxuICB0ZXN0aW5nOiAnVGVzdGluZycsIHJldmlldzogJ05lZWRzIHlvdScsIGRvbmU6ICdEb25lJywgZHJvcHBlZDogJ0Ryb3BwZWQnLFxufTtcblxuY29uc3QgcmVhZFN0YXRlID0gKHM6IGFueSk6IFN0YXRlID0+IHtcbiAgY29uc3QgaGlkZSA9IEtJTkRTLmZpbHRlcigoaykgPT4gQXJyYXkuaXNBcnJheShzPy5oaWRlKSAmJiBzLmhpZGUuaW5jbHVkZXMoaykpO1xuICByZXR1cm4ge1xuICAgIC4uLihzPy5zY29wZSA9PT0gJ2FsbCcgPyB7IHNjb3BlOiAnYWxsJyBhcyBjb25zdCB9IDoge30pLFxuICAgIC4uLih0eXBlb2Ygcz8ucGljayA9PT0gJ3N0cmluZycgJiYgcy5waWNrID8geyBwaWNrOiBzLnBpY2sgfSA6IHt9KSxcbiAgICAuLi4oaGlkZS5sZW5ndGggPyB7IGhpZGUgfSA6IHt9KSxcbiAgfTtcbn07XG5cbmludGVyZmFjZSBQYXJ0cyB7XG4gIGZpbHRlcjogSFRNTEVsZW1lbnQ7XG4gIHRvb2xzOiBIVE1MRWxlbWVudDtcbiAga2luZHM6IE1hcDxLaW5kLCBSZXR1cm5UeXBlPHR5cGVvZiB1aS5idXR0b24+PjtcbiAgc3RhZ2U6IFN0YWdlO1xuICBvdmVyOiBIVE1MRWxlbWVudDtcbiAgY2FyZDogSFRNTEVsZW1lbnQ7XG4gIGJhcjogSFRNTEVsZW1lbnQ7XG4gIHBsYXk6IEhUTUxFbGVtZW50O1xuICBzbGlkZXI6IEhUTUxJbnB1dEVsZW1lbnQ7XG4gIGRhdGU6IEhUTUxFbGVtZW50O1xufVxuXG5leHBvcnQgY2xhc3MgUHJvamVjdE1hcFZpZXcgZXh0ZW5kcyBJdGVtVmlldyB7XG4gIHByaXZhdGUgc3RhdGU6IFN0YXRlID0ge307XG4gIHByaXZhdGUgcGFydHM6IFBhcnRzIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZ3JhcGg6IEdyYXBoID0geyBkb3RzOiBbXSwgbGlua3M6IFtdIH07XG4gIHByaXZhdGUgbmVhcjogbnVtYmVyW11bXSA9IFtdO1xuICBwcml2YXRlIHBsYWNlczogUG9pbnRbXSA9IFtdO1xuICBwcml2YXRlIGRyYXduU2NvcGU6IGJvb2xlYW4gfCBudWxsID0gbnVsbDtcbiAgLyoqIENvdW50cyB0aGUgbGF5b3V0cywgc28gb25lIHRoYXQgYSBuZXdlciBvbmUgb3ZlcnRvb2sgc3RvcHMuICovXG4gIHByaXZhdGUgcnVuID0gMDtcbiAgcHJpdmF0ZSBkYXlzOiBudW1iZXJbXSA9IFtdO1xuICAvKiogVGhlIGRheSBvZiB0aGUgcmVwbGF5LCBhbiBpbmRleCBpbnRvIGBkYXlzYC4gTnVsbCBpcyBsaXZlLiAqL1xuICBwcml2YXRlIGRheTogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcGxheWluZyA9IDA7XG4gIHByaXZhdGUgbmFycm93ID0gZmFsc2U7XG4gIHByaXZhdGUgY2xlYXI6IFJldHVyblR5cGU8dHlwZW9mIGNsZWFyU3RhdHVzQmFyPiB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKGxlYWY6IFdvcmtzcGFjZUxlYWYsIHByaXZhdGUgaG9zdDogTWFwSG9zdCkge1xuICAgIHN1cGVyKGxlYWYpO1xuICB9XG5cbiAgZ2V0Vmlld1R5cGUoKTogc3RyaW5nIHtcbiAgICByZXR1cm4gVklFV19UWVBFO1xuICB9XG4gIGdldERpc3BsYXlUZXh0KCk6IHN0cmluZyB7XG4gICAgcmV0dXJuICdQcm9qZWN0IG1hcCc7XG4gIH1cbiAgZ2V0SWNvbigpOiBzdHJpbmcge1xuICAgIHJldHVybiAnd2F5cG9pbnRzJztcbiAgfVxuXG4gIGdldFN0YXRlKCk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgICByZXR1cm4geyAuLi50aGlzLnN0YXRlIH07XG4gIH1cblxuICBhc3luYyBzZXRTdGF0ZShzdGF0ZTogYW55LCByZXN1bHQ6IFZpZXdTdGF0ZVJlc3VsdCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuc3RhdGUgPSByZWFkU3RhdGUoc3RhdGUpO1xuICAgIHZvaWQgdGhpcy5yZWZyZXNoKCk7XG4gICAgcmVzdWx0Lmhpc3RvcnkgPSB0cnVlO1xuICAgIGF3YWl0IHN1cGVyLnNldFN0YXRlKHN0YXRlLCByZXN1bHQpO1xuICB9XG5cbiAgYXN5bmMgb25PcGVuKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHJvb3QgPSB0aGlzLmNvbnRlbnRFbDtcbiAgICByb290LmVtcHR5KCk7XG4gICAgcm9vdC5hZGRDbGFzcygncHJvamVjdC1tYXAtdmlldycpO1xuICAgIGNvbnN0IHRvcCA9IHVpLnRvb2xiYXIocm9vdC5jcmVhdGVEaXYoeyBjbHM6ICdwcm9qZWN0LW1hcC10b3AnIH0pLCB7IGxhYmVsOiAnTWFwJyB9KTtcbiAgICBjb25zdCBmaWx0ZXIgPSB0b3AuY3JlYXRlRGl2KHsgY2xzOiAncHJvamVjdC1tYXAtZmlsdGVyJyB9KTtcbiAgICBjb25zdCB0b29scyA9IHRvcC5jcmVhdGVEaXYoeyBjbHM6ICdwcm9qZWN0LW1hcC10b29scycgfSk7XG4gICAgY29uc3Qga2luZHMgPSBuZXcgTWFwKEtJTkRTLm1hcCgoaykgPT4gW2ssIHVpLmJ1dHRvbih0b29scywgeyB2YXJpYW50OiAnaWNvbicsIC4uLktJTkRfQlVUVE9OU1trXSwgcHJlc3NlZDogdHJ1ZSwgb25DbGljazogKCkgPT4gdGhpcy50b2dnbGUoaykgfSldKSk7XG4gICAgdWkuYnV0dG9uKHRvb2xzLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ3NjYW4nLCBsYWJlbDogJ0ZpdCB0byB0YWInLCBvbkNsaWNrOiAoKSA9PiB0aGlzLnBhcnRzPy5zdGFnZS5maXQoKSB9KTtcbiAgICBjb25zdCBmaWVsZCA9IHJvb3QuY3JlYXRlRGl2KHsgY2xzOiAncHJvamVjdC1tYXAtc3RhZ2UnIH0pO1xuICAgIGNvbnN0IHN0YWdlID0gbmV3IFN0YWdlKGZpZWxkLCAoaSkgPT4gdGhpcy5waWNrKGkpKTtcbiAgICBjb25zdCBvdmVyID0gZmllbGQuY3JlYXRlRGl2KHsgY2xzOiAncHJvamVjdC1tYXAtb3ZlcicgfSk7XG4gICAgY29uc3QgY2FyZCA9IGZpZWxkLmNyZWF0ZURpdih7IGNsczogJ3Byb2plY3QtbWFwLWNhcmQnIH0pO1xuICAgIGNvbnN0IGJhciA9IHJvb3QuY3JlYXRlRGl2KHsgY2xzOiAncHJvamVjdC1tYXAtYmFyJyB9KTtcbiAgICBjb25zdCBwbGF5ID0gYmFyLmNyZWF0ZURpdigpO1xuICAgIGNvbnN0IHNsaWRlciA9IHVpLnNsaWRlcihiYXIsIHsgbWluOiAwLCBtYXg6IDEsIHZhbHVlOiAxLCBsYWJlbDogJ0RheScsIG9uQ2hhbmdlOiAodikgPT4gdGhpcy50b0RheSh2LCB0cnVlKSB9KTtcbiAgICBjb25zdCBkYXRlID0gYmFyLmNyZWF0ZVNwYW4oeyBjbHM6ICdwcm9qZWN0LW1hcC1kYXRlJyB9KTtcbiAgICB0aGlzLnBhcnRzID0geyBmaWx0ZXIsIHRvb2xzLCBraW5kcywgc3RhZ2UsIG92ZXIsIGNhcmQsIGJhciwgcGxheSwgc2xpZGVyLCBkYXRlIH07XG4gICAgdGhpcy5kcmF3UGxheSgpO1xuICAgIGNvbnN0IHdhdGNoID0gdWkud2F0Y2hQYW5lKHJvb3QsICgpID0+IHRoaXMubG9vaygpKTtcbiAgICB0aGlzLm5hcnJvdyA9IHdhdGNoLnBhbmUuY29tcGFjdDtcbiAgICB0aGlzLnJlZ2lzdGVyKCgpID0+IHdhdGNoLnN0b3AoKSk7XG4gICAgdGhpcy5jbGVhciA9IGNsZWFyU3RhdHVzQmFyKGJhcik7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiB0aGlzLmNsZWFyPy5zdG9wKCkpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh0aGlzLmFwcC53b3Jrc3BhY2Uub24oJ2Nzcy1jaGFuZ2UnLCAoKSA9PiB0aGlzLnBhcnRzPy5zdGFnZS5yZXN0eWxlKCkpKTtcbiAgICB2b2lkIHRoaXMucmVmcmVzaCgpO1xuICB9XG5cbiAgYXN5bmMgb25DbG9zZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnJ1bisrO1xuICAgIHRoaXMuc3RvcCgpO1xuICAgIHRoaXMucGFydHM/LnN0YWdlLmRlc3Ryb3koKTtcbiAgICB0aGlzLnBhcnRzID0gbnVsbDtcbiAgfVxuXG4gIG9uUmVzaXplKCk6IHZvaWQge1xuICAgIHRoaXMuY2xlYXI/Lm1lYXN1cmUoKTtcbiAgICB0aGlzLmxvb2soKTtcbiAgfVxuXG4gIHByaXZhdGUgbG9vaygpOiB2b2lkIHtcbiAgICBjb25zdCBuYXJyb3cgPSB1aS5wYW5lQ29udGV4dCh0aGlzLmNvbnRlbnRFbCkuY29tcGFjdDtcbiAgICBpZiAobmFycm93ID09PSB0aGlzLm5hcnJvdykgcmV0dXJuO1xuICAgIHRoaXMubmFycm93ID0gbmFycm93O1xuICAgIHRoaXMuZHJhdygpO1xuICB9XG5cbiAgcHJpdmF0ZSBnbyhjaGFuZ2U6IFBhcnRpYWw8U3RhdGU+KTogdm9pZCB7XG4gICAgdm9pZCB0aGlzLmxlYWYuc2V0Vmlld1N0YXRlKHsgdHlwZTogVklFV19UWVBFLCBzdGF0ZTogcmVhZFN0YXRlKHsgLi4udGhpcy5zdGF0ZSwgLi4uY2hhbmdlIH0pIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+IH0pO1xuICB9XG5cbiAgcHJpdmF0ZSB0b2dnbGUoa2luZDogS2luZCk6IHZvaWQge1xuICAgIGNvbnN0IGhpZGUgPSB0aGlzLnN0YXRlLmhpZGUgPz8gW107XG4gICAgdGhpcy5nbyh7IGhpZGU6IGhpZGUuaW5jbHVkZXMoa2luZCkgPyBoaWRlLmZpbHRlcigoaykgPT4gayAhPT0ga2luZCkgOiBbLi4uaGlkZSwga2luZF0gfSk7XG4gIH1cblxuICBwcml2YXRlIHBpY2soaTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qga2V5ID0gdGhpcy5ncmFwaC5kb3RzW2ldPy5rZXk7XG4gICAgY29uc3QgbmV4dCA9IGtleSA9PT0gdGhpcy5zdGF0ZS5waWNrID8gdW5kZWZpbmVkIDoga2V5O1xuICAgIGlmIChuZXh0ICE9PSB0aGlzLnN0YXRlLnBpY2spIHRoaXMuZ28oeyBwaWNrOiBuZXh0IH0pO1xuICB9XG5cbiAgLyoqIFJlYWRzIGV2ZXJ5dGhpbmcgYWdhaW4sIGZpbmRzIGEgcGxhY2UgZm9yIHdoYXQgaXMgbmV3LCBhbmQgZHJhd3MuICovXG4gIGFzeW5jIHJlZnJlc2goKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCF0aGlzLnBhcnRzKSByZXR1cm47XG4gICAgY29uc3QgcnVuID0gKyt0aGlzLnJ1bjtcbiAgICBjb25zdCBhbGwgPSB0aGlzLnN0YXRlLnNjb3BlID09PSAnYWxsJztcbiAgICBjb25zdCBncmFwaCA9IHRoaXMuaG9zdC5ncmFwaChhbGwpO1xuICAgIGNvbnN0IGJlZm9yZSA9IHRoaXMuaG9zdC5wbGFjZXMoYWxsKTtcbiAgICBjb25zdCBzd2l0Y2hlZCA9IHRoaXMuZHJhd25TY29wZSAhPT0gYWxsO1xuICAgIGxldCBwbGFjZXMgPSBncmFwaC5kb3RzLmV2ZXJ5KChkKSA9PiBiZWZvcmUuaGFzKGQua2V5KSkgPyBiZWZvcmUgOiBudWxsO1xuICAgIGlmICghcGxhY2VzKSB7XG4gICAgICAvLyBUaGUgbWFwIHNvIGZhciBzdGF5cyB3aGlsZSBuZXcgZG90cyBmaW5kIHRoZWlyIHBsYWNlOyB3aXRoIG5vdGhpbmcgdG8gc2hvdyB5ZXQsIHNheSBpdCBpcyBvbiBpdHMgd2F5LlxuICAgICAgaWYgKHN3aXRjaGVkKSB7XG4gICAgICAgIHRoaXMucGFydHMuc3RhZ2Uuc2hvdyhudWxsKTtcbiAgICAgICAgdGhpcy5wYXJ0cy5jYXJkLmVtcHR5KCk7XG4gICAgICAgIHRoaXMucGFydHMub3Zlci5lbXB0eSgpO1xuICAgICAgICB1aS5sb2FkaW5nU3RhdGUodGhpcy5wYXJ0cy5vdmVyLCAnRHJhd2luZyB0aGUgbWFwJyk7XG4gICAgICB9IGVsc2UgdGhpcy5kcmF3KCk7XG4gICAgICBwbGFjZXMgPSBhd2FpdCBzZXR0bGUoZ3JhcGgsIGJlZm9yZSwgKCkgPT4gcnVuICE9PSB0aGlzLnJ1biB8fCAhdGhpcy5wYXJ0cyk7XG4gICAgICBpZiAoIXBsYWNlcyB8fCBydW4gIT09IHRoaXMucnVuIHx8ICF0aGlzLnBhcnRzKSByZXR1cm47XG4gICAgICB0aGlzLmhvc3Qua2VlcChhbGwsIHBsYWNlcyk7XG4gICAgfVxuICAgIHRoaXMuZ3JhcGggPSBncmFwaDtcbiAgICB0aGlzLm5lYXIgPSBuZWlnaGJvdXJzKGdyYXBoKTtcbiAgICB0aGlzLnBsYWNlcyA9IGdyYXBoLmRvdHMubWFwKChkKSA9PiBwbGFjZXMuZ2V0KGQua2V5KSEpO1xuICAgIHRoaXMuZHJhd25TY29wZSA9IGFsbDtcbiAgICBjb25zdCBsaXZlID0gdGhpcy5kYXkgPT09IG51bGw7XG4gICAgdGhpcy5kYXlzID0gZGF5c09mKGdyYXBoLmRvdHMsIERhdGUubm93KCkpO1xuICAgIGlmICghbGl2ZSkgdGhpcy5kYXkgPSBNYXRoLm1pbih0aGlzLmRheSEsIHRoaXMuZGF5cy5sZW5ndGggLSAxKTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgICBpZiAoc3dpdGNoZWQpIHRoaXMucGFydHMuc3RhZ2UuZml0KCk7XG4gIH1cblxuICAvKiogRHJhd3Mgd2hhdCBpcyBrbm93biwgd2l0aCBubyByZWFkaW5nOiBmb3IgYSBuZXcgZGF5LCBhIHNlc3Npb24ncyBzdGF0dXMgb3IgYW5vdGhlciB3aWR0aC4gKi9cbiAgZHJhdygpOiB2b2lkIHtcbiAgICBjb25zdCBwYXJ0cyA9IHRoaXMucGFydHM7XG4gICAgaWYgKCFwYXJ0cyB8fCB0aGlzLmRyYXduU2NvcGUgPT09IG51bGwpIHJldHVybjtcbiAgICBjb25zdCB7IGRvdHMgfSA9IHRoaXMuZ3JhcGg7XG4gICAgY29uc3QgZW1wdHkgPSAhZG90cy5sZW5ndGg7XG4gICAgY29uc3QgaGlkZSA9IHRoaXMuc3RhdGUuaGlkZSA/PyBbXTtcbiAgICBjb25zdCB1bnRpbCA9IHRoaXMuZGF5ID09PSBudWxsID8gSW5maW5pdHkgOiB0aGlzLmRheXNbdGhpcy5kYXldITtcbiAgICBjb25zdCBzaG93biA9IGRvdHMubWFwKChkKSA9PiAhaGlkZS5pbmNsdWRlcyhkLmtpbmQpICYmIGQuYXQgPCB1bnRpbCk7XG4gICAgY29uc3QgZm91bmQgPSB0aGlzLnN0YXRlLnBpY2sgPyBkb3RzLmZpbmRJbmRleCgoZCkgPT4gZC5rZXkgPT09IHRoaXMuc3RhdGUucGljaykgOiAtMTtcbiAgICBjb25zdCBwaWNrID0gZm91bmQgPj0gMCAmJiBzaG93bltmb3VuZF0gPyBmb3VuZCA6IC0xO1xuICAgIGNvbnN0IHNjZW5lOiBTY2VuZSA9IHtcbiAgICAgIGdyYXBoOiB0aGlzLmdyYXBoLFxuICAgICAgcGxhY2VzOiB0aGlzLnBsYWNlcyxcbiAgICAgIHNob3duLFxuICAgICAgc3RhdHVzOiAoZCkgPT4gdGhpcy5zdGF0dXMoZCksXG4gICAgICBsaXZlOiAoZCkgPT4gKHRoaXMuZGF5ID09PSBudWxsID8gdGhpcy5ob3N0LmxpdmUoZCkgOiB1bmRlZmluZWQpLFxuICAgICAgbGl0OiBwaWNrID49IDAgPyBuZXcgU2V0KFtwaWNrLCAuLi50aGlzLm5lYXJbcGlja10hXSkgOiBudWxsLFxuICAgICAgcGljayxcbiAgICAgIG5hcnJvdzogdGhpcy5uYXJyb3csXG4gICAgfTtcbiAgICBwYXJ0cy5zdGFnZS5zaG93KGVtcHR5ID8gbnVsbCA6IHNjZW5lKTtcbiAgICBwYXJ0cy5zdGFnZS5jYW52YXMuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgdGhpcy5zdW1tYXJ5KHNob3duKSk7XG4gICAgcGFydHMub3Zlci5lbXB0eSgpO1xuICAgIGlmIChlbXB0eSkgdWkuZW1wdHlTdGF0ZShwYXJ0cy5vdmVyLCBFTVBUWSk7XG4gICAgcGFydHMudG9vbHMudG9nZ2xlKCFlbXB0eSk7XG4gICAgcGFydHMuYmFyLnRvZ2dsZSghZW1wdHkpO1xuICAgIGZvciAoY29uc3QgW2ssIGJdIG9mIHBhcnRzLmtpbmRzKSBiLnNldFByZXNzZWQoIWhpZGUuaW5jbHVkZXMoaykpO1xuICAgIHRoaXMuZHJhd0ZpbHRlcihwYXJ0cy5maWx0ZXIpO1xuICAgIHRoaXMuZHJhd0NhcmQocGFydHMuY2FyZCwgcGljaywgc2hvd24pO1xuICAgIHRoaXMuZHJhd0RheShwYXJ0cyk7XG4gIH1cblxuICBwcml2YXRlIHN0YXR1cyhkOiBEb3QpOiBzdHJpbmcge1xuICAgIHJldHVybiB0aGlzLmRheSA9PT0gbnVsbCA/IGQudGlja2V0IS5zdGF0dXMgOiBzdGF0dXNBdChkLnRpY2tldCEsIHRoaXMuZGF5c1t0aGlzLmRheV0hKTtcbiAgfVxuXG4gIHByaXZhdGUgc3VtbWFyeShzaG93bjogcmVhZG9ubHkgYm9vbGVhbltdKTogc3RyaW5nIHtcbiAgICBjb25zdCBjb3VudCA9IChrOiBLaW5kKTogbnVtYmVyID0+IHRoaXMuZ3JhcGguZG90cy5maWx0ZXIoKGQsIGkpID0+IHNob3duW2ldICYmIGQua2luZCA9PT0gaykubGVuZ3RoO1xuICAgIHJldHVybiBgTWFwIG9mICR7Y291bnQoJ3RpY2tldCcpfSB0aWNrZXRzLCAke2NvdW50KCdzZXNzaW9uJyl9IHNlc3Npb25zIGFuZCAke2NvdW50KCdub3RlJyl9IG5vdGVzYDtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0ZpbHRlcihlbDogSFRNTEVsZW1lbnQpOiB2b2lkIHtcbiAgICBjb25zdCBhbGwgPSB0aGlzLnN0YXRlLnNjb3BlID09PSAnYWxsJztcbiAgICBjb25zdCBzaG93ID0gYWxsIHx8IHRoaXMuaG9zdC5oYXNPdGhlcnMoKTtcbiAgICBjb25zdCBub3cgPSBzaG93ID8gYCR7YWxsfSAke3RoaXMuaG9zdC5wcm9qZWN0TmFtZSgpfWAgOiAnJztcbiAgICAvLyBPbmx5IHdoZW4gaXQgY2hhbmdlczogZHJhd24gYWdhaW4gaXQgd291bGQgbG9zZSB0aGUga2V5Ym9hcmQncyBmb2N1cy5cbiAgICBpZiAoZWwuZGF0YXNldC5ub3cgPT09IG5vdykgcmV0dXJuO1xuICAgIGVsLmRhdGFzZXQubm93ID0gbm93O1xuICAgIGVsLmVtcHR5KCk7XG4gICAgZWwudG9nZ2xlKHNob3cpO1xuICAgIGlmIChzaG93KSB1aS5wcm9qZWN0RmlsdGVyKGVsLCB7IHByb2plY3Q6IHRoaXMuaG9zdC5wcm9qZWN0TmFtZSgpLCB2YWx1ZTogYWxsID8gJ2FsbCcgOiAndGhpcycsIG9uQ2hhbmdlOiAodikgPT4gdGhpcy5nbyh7IHNjb3BlOiB2ID09PSAnYWxsJyA/ICdhbGwnIDogdW5kZWZpbmVkIH0pIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Q2FyZChlbDogSFRNTEVsZW1lbnQsIHBpY2s6IG51bWJlciwgc2hvd246IHJlYWRvbmx5IGJvb2xlYW5bXSk6IHZvaWQge1xuICAgIGNvbnN0IGQgPSB0aGlzLmdyYXBoLmRvdHNbcGlja107XG4gICAgY29uc3Qgd29yZHMgPSBkID8gW3RoaXMud29yZHMoZCksIHRoaXMubGlua3MocGljaywgc2hvd24pXS5qb2luKCcgXHUwMEI3ICcpIDogJyc7XG4gICAgY29uc3Qgbm93ID0gZCA/IGAke2Qua2V5fXwke2QudGl0bGV9fCR7d29yZHN9YCA6ICcnO1xuICAgIGlmIChlbC5kYXRhc2V0Lm5vdyA9PT0gbm93KSByZXR1cm47XG4gICAgZWwuZGF0YXNldC5ub3cgPSBub3c7XG4gICAgZWwuZW1wdHkoKTtcbiAgICBlbC50b2dnbGUoISFkKTtcbiAgICBpZiAoIWQpIHJldHVybjtcbiAgICBjb25zdCB0ZXh0ID0gZWwuY3JlYXRlRGl2KHsgY2xzOiAncHJvamVjdC1tYXAtY2FyZC10ZXh0JyB9KTtcbiAgICBzZXRUb29sdGlwKHRleHQuY3JlYXRlRWwoJ2InLCB7IHRleHQ6IGQudGl0bGUgfSksIGQudGl0bGUpO1xuICAgIHRleHQuY3JlYXRlRWwoJ3NtYWxsJywgeyB0ZXh0OiB3b3JkcyB9KTtcbiAgICB1aS5idXR0b24oZWwsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiAnYXJyb3ctdXAtcmlnaHQnLCBsYWJlbDogJ09wZW4nLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHRoaXMuaG9zdC5vcGVuKGQpIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBsaW5rcyhpOiBudW1iZXIsIHNob3duOiByZWFkb25seSBib29sZWFuW10pOiBzdHJpbmcge1xuICAgIGNvbnN0IG4gPSB0aGlzLm5lYXJbaV0hLmZpbHRlcigoeCkgPT4gc2hvd25beF0pLmxlbmd0aDtcbiAgICByZXR1cm4gYCR7bn0gJHtuID09PSAxID8gJ2xpbmsnIDogJ2xpbmtzJ31gO1xuICB9XG5cbiAgcHJpdmF0ZSB3b3JkcyhkOiBEb3QpOiBzdHJpbmcge1xuICAgIGlmIChkLmtpbmQgPT09ICd0aWNrZXQnKSByZXR1cm4gU1RBVFVTW3RoaXMuc3RhdHVzKGQpXSA/PyB0aGlzLnN0YXR1cyhkKTtcbiAgICBpZiAoZC5raW5kID09PSAnbm90ZScpIHJldHVybiAnTm90ZSc7XG4gICAgY29uc3QgbGl2ZSA9IHRoaXMuZGF5ID09PSBudWxsID8gdGhpcy5ob3N0LmxpdmUoZCkgOiB1bmRlZmluZWQ7XG4gICAgcmV0dXJuIGxpdmUgPT09ICdidXN5JyA/ICdXb3JraW5nIG5vdycgOiBsaXZlID09PSAnd2FpdGluZycgPyAnV2FpdGluZyBmb3IgeW91JyA6ICdTZXNzaW9uJztcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0RheSh7IHNsaWRlciwgZGF0ZSB9OiBQYXJ0cyk6IHZvaWQge1xuICAgIGNvbnN0IGxhc3QgPSB0aGlzLmRheXMubGVuZ3RoIC0gMTtcbiAgICBjb25zdCBhdCA9IHRoaXMuZGF5ID8/IGxhc3Q7XG4gICAgc2xpZGVyLm1heCA9IFN0cmluZyhNYXRoLm1heCgxLCBsYXN0KSk7XG4gICAgc2xpZGVyLmRpc2FibGVkID0gbGFzdCA8IDE7XG4gICAgc2xpZGVyLnZhbHVlID0gU3RyaW5nKGxhc3QgPCAxID8gMSA6IGF0KTtcbiAgICAvLyBUaGUgcGFydCBkcmF3cyB0aGUgdHJhY2sncyBmaWxsZWQgc2lkZSB3aGVuIGl0IGhlYXJzIGFuIGlucHV0LlxuICAgIHRoaXMucXVpZXQgPSB0cnVlO1xuICAgIHNsaWRlci5kaXNwYXRjaEV2ZW50KG5ldyBFdmVudCgnaW5wdXQnKSk7XG4gICAgdGhpcy5xdWlldCA9IGZhbHNlO1xuICAgIGNvbnN0IGVuZCA9IG5ldyBEYXRlKCh0aGlzLmRheXNbYXRdID8/IERhdGUubm93KCkpIC0gMSk7XG4gICAgY29uc3QgeWVhciA9IGVuZC5nZXRGdWxsWWVhcigpID09PSBuZXcgRGF0ZSgpLmdldEZ1bGxZZWFyKCkgPyB7fSA6IHsgeWVhcjogJ251bWVyaWMnIGFzIGNvbnN0IH07XG4gICAgY29uc3QgdGV4dCA9IHRoaXMuZGF5ID09PSBudWxsID8gJ1RvZGF5JyA6IGVuZC50b0xvY2FsZURhdGVTdHJpbmcodW5kZWZpbmVkLCB7IGRheTogJ251bWVyaWMnLCBtb250aDogJ3Nob3J0JywgLi4ueWVhciB9KTtcbiAgICBkYXRlLnNldFRleHQodGV4dCk7XG4gICAgc2xpZGVyLnNldEF0dHJpYnV0ZSgnYXJpYS12YWx1ZXRleHQnLCB0ZXh0KTtcbiAgfVxuICBwcml2YXRlIHF1aWV0ID0gZmFsc2U7XG5cbiAgcHJpdmF0ZSBkcmF3UGxheSgpOiB2b2lkIHtcbiAgICBjb25zdCBlbCA9IHRoaXMucGFydHMhLnBsYXk7XG4gICAgY29uc3QgZm9jdXMgPSBlbC5jb250YWlucyhlbC5vd25lckRvY3VtZW50LmFjdGl2ZUVsZW1lbnQpO1xuICAgIGVsLmVtcHR5KCk7XG4gICAgY29uc3QgYiA9IHRoaXMucGxheWluZ1xuICAgICAgPyB1aS5idXR0b24oZWwsIHsgdmFyaWFudDogJ2ljb24nLCBpY29uOiAncGF1c2UnLCBsYWJlbDogJ1BhdXNlJywgb25DbGljazogKCkgPT4gdGhpcy5zdG9wKCkgfSlcbiAgICAgIDogdWkuYnV0dG9uKGVsLCB7IHZhcmlhbnQ6ICdpY29uJywgaWNvbjogJ3BsYXknLCBsYWJlbDogJ1JlcGxheScsIG9uQ2xpY2s6ICgpID0+IHRoaXMucGxheSgpIH0pO1xuICAgIGlmIChmb2N1cykgYi5lbC5mb2N1cygpO1xuICB9XG5cbiAgLyoqIFRoZSBsYXN0IGRheSBpcyBub3csIHdoZXJlIHRoZSBtYXAgaXMgbGl2ZS4gKi9cbiAgcHJpdmF0ZSB0b0RheShuOiBudW1iZXIsIGJ5SGFuZCA9IGZhbHNlKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucXVpZXQpIHJldHVybjtcbiAgICBpZiAoYnlIYW5kKSB0aGlzLnN0b3AoKTtcbiAgICB0aGlzLmRheSA9IG4gPj0gdGhpcy5kYXlzLmxlbmd0aCAtIDEgPyBudWxsIDogTWF0aC5tYXgoMCwgbik7XG4gICAgdGhpcy5kcmF3KCk7XG4gIH1cblxuICBwcml2YXRlIHBsYXkoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZGF5cy5sZW5ndGggPCAyKSByZXR1cm47XG4gICAgLy8gQSBwaWNrZWQgZG90IHdvdWxkIGtlZXAgdGhlIHJlc3QgZGltLlxuICAgIGlmICh0aGlzLnN0YXRlLnBpY2spIHRoaXMuZ28oeyBwaWNrOiB1bmRlZmluZWQgfSk7XG4gICAgaWYgKHRoaXMuZGF5ID09PSBudWxsKSB0aGlzLnRvRGF5KDApO1xuICAgIHRoaXMucGxheWluZyA9IHdpbmRvdy5zZXRJbnRlcnZhbCgoKSA9PiB7XG4gICAgICB0aGlzLnRvRGF5KCh0aGlzLmRheSA/PyB0aGlzLmRheXMubGVuZ3RoKSArIDEpO1xuICAgICAgaWYgKHRoaXMuZGF5ID09PSBudWxsKSB0aGlzLnN0b3AoKTtcbiAgICB9LCBzdGVwTXModGhpcy5kYXlzLmxlbmd0aCkpO1xuICAgIHRoaXMuZHJhd1BsYXkoKTtcbiAgfVxuXG4gIHByaXZhdGUgc3RvcCgpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMucGxheWluZykgcmV0dXJuO1xuICAgIHdpbmRvdy5jbGVhckludGVydmFsKHRoaXMucGxheWluZyk7XG4gICAgdGhpcy5wbGF5aW5nID0gMDtcbiAgICBpZiAodGhpcy5wYXJ0cykgdGhpcy5kcmF3UGxheSgpO1xuICB9XG59XG4iLCAiLy8gaHR0cHM6Ly9kM2pzLm9yZy9kMy1xdWFkdHJlZS8gdjMuMC4yIENvcHlyaWdodCAyMDEwLTIwMjYgTWlrZSBCb3N0b2NrXG5mdW5jdGlvbiB0cmVlX2FkZChkKSB7XG4gIGNvbnN0IHggPSArdGhpcy5feC5jYWxsKG51bGwsIGQpLFxuICAgICAgeSA9ICt0aGlzLl95LmNhbGwobnVsbCwgZCk7XG4gIHJldHVybiBhZGQodGhpcy5jb3Zlcih4LCB5KSwgeCwgeSwgZCk7XG59XG5cbmZ1bmN0aW9uIGFkZCh0cmVlLCB4LCB5LCBkKSB7XG4gIGlmIChpc05hTih4KSB8fCBpc05hTih5KSkgcmV0dXJuIHRyZWU7IC8vIGlnbm9yZSBpbnZhbGlkIHBvaW50c1xuXG4gIHZhciBwYXJlbnQsXG4gICAgICBub2RlID0gdHJlZS5fcm9vdCxcbiAgICAgIGxlYWYgPSB7ZGF0YTogZH0sXG4gICAgICB4MCA9IHRyZWUuX3gwLFxuICAgICAgeTAgPSB0cmVlLl95MCxcbiAgICAgIHgxID0gdHJlZS5feDEsXG4gICAgICB5MSA9IHRyZWUuX3kxLFxuICAgICAgeG0sXG4gICAgICB5bSxcbiAgICAgIHhwLFxuICAgICAgeXAsXG4gICAgICByaWdodCxcbiAgICAgIGJvdHRvbSxcbiAgICAgIGksXG4gICAgICBqO1xuXG4gIC8vIElmIHRoZSB0cmVlIGlzIGVtcHR5LCBpbml0aWFsaXplIHRoZSByb290IGFzIGEgbGVhZi5cbiAgaWYgKCFub2RlKSByZXR1cm4gdHJlZS5fcm9vdCA9IGxlYWYsIHRyZWU7XG5cbiAgLy8gRmluZCB0aGUgZXhpc3RpbmcgbGVhZiBmb3IgdGhlIG5ldyBwb2ludCwgb3IgYWRkIGl0LlxuICB3aGlsZSAobm9kZS5sZW5ndGgpIHtcbiAgICBpZiAocmlnaHQgPSB4ID49ICh4bSA9ICh4MCArIHgxKSAvIDIpKSB4MCA9IHhtOyBlbHNlIHgxID0geG07XG4gICAgaWYgKGJvdHRvbSA9IHkgPj0gKHltID0gKHkwICsgeTEpIC8gMikpIHkwID0geW07IGVsc2UgeTEgPSB5bTtcbiAgICBpZiAocGFyZW50ID0gbm9kZSwgIShub2RlID0gbm9kZVtpID0gYm90dG9tIDw8IDEgfCByaWdodF0pKSByZXR1cm4gcGFyZW50W2ldID0gbGVhZiwgdHJlZTtcbiAgfVxuXG4gIC8vIElzIHRoZSBuZXcgcG9pbnQgaXMgZXhhY3RseSBjb2luY2lkZW50IHdpdGggdGhlIGV4aXN0aW5nIHBvaW50P1xuICB4cCA9ICt0cmVlLl94LmNhbGwobnVsbCwgbm9kZS5kYXRhKTtcbiAgeXAgPSArdHJlZS5feS5jYWxsKG51bGwsIG5vZGUuZGF0YSk7XG4gIGlmICh4ID09PSB4cCAmJiB5ID09PSB5cCkgcmV0dXJuIGxlYWYubmV4dCA9IG5vZGUsIHBhcmVudCA/IHBhcmVudFtpXSA9IGxlYWYgOiB0cmVlLl9yb290ID0gbGVhZiwgdHJlZTtcblxuICAvLyBPdGhlcndpc2UsIHNwbGl0IHRoZSBsZWFmIG5vZGUgdW50aWwgdGhlIG9sZCBhbmQgbmV3IHBvaW50IGFyZSBzZXBhcmF0ZWQuXG4gIGRvIHtcbiAgICBwYXJlbnQgPSBwYXJlbnQgPyBwYXJlbnRbaV0gPSBuZXcgQXJyYXkoNCkgOiB0cmVlLl9yb290ID0gbmV3IEFycmF5KDQpO1xuICAgIGlmIChyaWdodCA9IHggPj0gKHhtID0gKHgwICsgeDEpIC8gMikpIHgwID0geG07IGVsc2UgeDEgPSB4bTtcbiAgICBpZiAoYm90dG9tID0geSA+PSAoeW0gPSAoeTAgKyB5MSkgLyAyKSkgeTAgPSB5bTsgZWxzZSB5MSA9IHltO1xuICB9IHdoaWxlICgoaSA9IGJvdHRvbSA8PCAxIHwgcmlnaHQpID09PSAoaiA9ICh5cCA+PSB5bSkgPDwgMSB8ICh4cCA+PSB4bSkpKTtcbiAgcmV0dXJuIHBhcmVudFtqXSA9IG5vZGUsIHBhcmVudFtpXSA9IGxlYWYsIHRyZWU7XG59XG5cbmZ1bmN0aW9uIGFkZEFsbChkYXRhKSB7XG4gIGlmICghQXJyYXkuaXNBcnJheShkYXRhKSkgZGF0YSA9IEFycmF5LmZyb20oZGF0YSk7XG4gIGNvbnN0IG4gPSBkYXRhLmxlbmd0aDtcbiAgY29uc3QgeHogPSBuZXcgRmxvYXQ2NEFycmF5KG4pO1xuICBjb25zdCB5eiA9IG5ldyBGbG9hdDY0QXJyYXkobik7XG4gIGxldCB4MCA9IEluZmluaXR5LCB5MCA9IHgwLCB4MSA9IC14MCwgeTEgPSB4MTtcblxuICAvLyBDb21wdXRlIHRoZSBwb2ludHMgYW5kIHRoZWlyIGV4dGVudC5cbiAgZm9yIChsZXQgaSA9IDAsIGQsIHgsIHk7IGkgPCBuOyArK2kpIHtcbiAgICBpZiAoaXNOYU4oeCA9ICt0aGlzLl94LmNhbGwobnVsbCwgZCA9IGRhdGFbaV0pKSB8fCBpc05hTih5ID0gK3RoaXMuX3kuY2FsbChudWxsLCBkKSkpIHtcbiAgICAgIHh6W2ldID0gTmFOO1xuICAgICAgY29udGludWU7XG4gICAgfVxuICAgIHh6W2ldID0geDtcbiAgICB5eltpXSA9IHk7XG4gICAgaWYgKHggPCB4MCkgeDAgPSB4O1xuICAgIGlmICh4ID4geDEpIHgxID0geDtcbiAgICBpZiAoeSA8IHkwKSB5MCA9IHk7XG4gICAgaWYgKHkgPiB5MSkgeTEgPSB5O1xuICB9XG5cbiAgLy8gSWYgdGhlcmUgd2VyZSBubyAodmFsaWQpIHBvaW50cywgYWJvcnQuXG4gIGlmICh4MCA+IHgxIHx8IHkwID4geTEpIHJldHVybiB0aGlzO1xuXG4gIC8vIEV4cGFuZCB0aGUgdHJlZSB0byBjb3ZlciB0aGUgbmV3IHBvaW50cy5cbiAgdGhpcy5jb3Zlcih4MCwgeTApLmNvdmVyKHgxLCB5MSk7XG5cbiAgLy8gQWRkIHRoZSBuZXcgcG9pbnRzLlxuICBmb3IgKGxldCBpID0gMDsgaSA8IG47ICsraSkge1xuICAgIGFkZCh0aGlzLCB4eltpXSwgeXpbaV0sIGRhdGFbaV0pO1xuICB9XG5cbiAgcmV0dXJuIHRoaXM7XG59XG5cbmZ1bmN0aW9uIHRyZWVfY292ZXIoeCwgeSkge1xuICBpZiAoaXNOYU4oeCA9ICt4KSB8fCBpc05hTih5ID0gK3kpKSByZXR1cm4gdGhpczsgLy8gaWdub3JlIGludmFsaWQgcG9pbnRzXG5cbiAgdmFyIHgwID0gdGhpcy5feDAsXG4gICAgICB5MCA9IHRoaXMuX3kwLFxuICAgICAgeDEgPSB0aGlzLl94MSxcbiAgICAgIHkxID0gdGhpcy5feTE7XG5cbiAgLy8gSWYgdGhlIHF1YWR0cmVlIGhhcyBubyBleHRlbnQsIGluaXRpYWxpemUgdGhlbS5cbiAgLy8gSW50ZWdlciBleHRlbnQgYXJlIG5lY2Vzc2FyeSBzbyB0aGF0IGlmIHdlIGxhdGVyIGRvdWJsZSB0aGUgZXh0ZW50LFxuICAvLyB0aGUgZXhpc3RpbmcgcXVhZHJhbnQgYm91bmRhcmllcyBkb25cdTIwMTl0IGNoYW5nZSBkdWUgdG8gZmxvYXRpbmcgcG9pbnQgZXJyb3IhXG4gIGlmIChpc05hTih4MCkpIHtcbiAgICB4MSA9ICh4MCA9IE1hdGguZmxvb3IoeCkpICsgMTtcbiAgICB5MSA9ICh5MCA9IE1hdGguZmxvb3IoeSkpICsgMTtcbiAgfVxuXG4gIC8vIE90aGVyd2lzZSwgZG91YmxlIHJlcGVhdGVkbHkgdG8gY292ZXIuXG4gIGVsc2Uge1xuICAgIHZhciB6ID0geDEgLSB4MCB8fCAxLFxuICAgICAgICBub2RlID0gdGhpcy5fcm9vdCxcbiAgICAgICAgcGFyZW50LFxuICAgICAgICBpO1xuXG4gICAgd2hpbGUgKHgwID4geCB8fCB4ID49IHgxIHx8IHkwID4geSB8fCB5ID49IHkxKSB7XG4gICAgICBpID0gKHkgPCB5MCkgPDwgMSB8ICh4IDwgeDApO1xuICAgICAgcGFyZW50ID0gbmV3IEFycmF5KDQpLCBwYXJlbnRbaV0gPSBub2RlLCBub2RlID0gcGFyZW50LCB6ICo9IDI7XG4gICAgICBzd2l0Y2ggKGkpIHtcbiAgICAgICAgY2FzZSAwOiB4MSA9IHgwICsgeiwgeTEgPSB5MCArIHo7IGJyZWFrO1xuICAgICAgICBjYXNlIDE6IHgwID0geDEgLSB6LCB5MSA9IHkwICsgejsgYnJlYWs7XG4gICAgICAgIGNhc2UgMjogeDEgPSB4MCArIHosIHkwID0geTEgLSB6OyBicmVhaztcbiAgICAgICAgY2FzZSAzOiB4MCA9IHgxIC0geiwgeTAgPSB5MSAtIHo7IGJyZWFrO1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmICh0aGlzLl9yb290ICYmIHRoaXMuX3Jvb3QubGVuZ3RoKSB0aGlzLl9yb290ID0gbm9kZTtcbiAgfVxuXG4gIHRoaXMuX3gwID0geDA7XG4gIHRoaXMuX3kwID0geTA7XG4gIHRoaXMuX3gxID0geDE7XG4gIHRoaXMuX3kxID0geTE7XG4gIHJldHVybiB0aGlzO1xufVxuXG5mdW5jdGlvbiB0cmVlX2RhdGEoKSB7XG4gIHZhciBkYXRhID0gW107XG4gIHRoaXMudmlzaXQoZnVuY3Rpb24obm9kZSkge1xuICAgIGlmICghbm9kZS5sZW5ndGgpIGRvIGRhdGEucHVzaChub2RlLmRhdGEpOyB3aGlsZSAobm9kZSA9IG5vZGUubmV4dClcbiAgfSk7XG4gIHJldHVybiBkYXRhO1xufVxuXG5mdW5jdGlvbiB0cmVlX2V4dGVudChfKSB7XG4gIHJldHVybiBhcmd1bWVudHMubGVuZ3RoXG4gICAgICA/IHRoaXMuY292ZXIoK19bMF1bMF0sICtfWzBdWzFdKS5jb3ZlcigrX1sxXVswXSwgK19bMV1bMV0pXG4gICAgICA6IGlzTmFOKHRoaXMuX3gwKSA/IHVuZGVmaW5lZCA6IFtbdGhpcy5feDAsIHRoaXMuX3kwXSwgW3RoaXMuX3gxLCB0aGlzLl95MV1dO1xufVxuXG5mdW5jdGlvbiBRdWFkKG5vZGUsIHgwLCB5MCwgeDEsIHkxKSB7XG4gIHRoaXMubm9kZSA9IG5vZGU7XG4gIHRoaXMueDAgPSB4MDtcbiAgdGhpcy55MCA9IHkwO1xuICB0aGlzLngxID0geDE7XG4gIHRoaXMueTEgPSB5MTtcbn1cblxuZnVuY3Rpb24gdHJlZV9maW5kKHgsIHksIHJhZGl1cykge1xuICB2YXIgZGF0YSxcbiAgICAgIHgwID0gdGhpcy5feDAsXG4gICAgICB5MCA9IHRoaXMuX3kwLFxuICAgICAgeDEsXG4gICAgICB5MSxcbiAgICAgIHgyLFxuICAgICAgeTIsXG4gICAgICB4MyA9IHRoaXMuX3gxLFxuICAgICAgeTMgPSB0aGlzLl95MSxcbiAgICAgIHF1YWRzID0gW10sXG4gICAgICBub2RlID0gdGhpcy5fcm9vdCxcbiAgICAgIHEsXG4gICAgICBpO1xuXG4gIGlmIChub2RlKSBxdWFkcy5wdXNoKG5ldyBRdWFkKG5vZGUsIHgwLCB5MCwgeDMsIHkzKSk7XG4gIGlmIChyYWRpdXMgPT0gbnVsbCkgcmFkaXVzID0gSW5maW5pdHk7XG4gIGVsc2Uge1xuICAgIHgwID0geCAtIHJhZGl1cywgeTAgPSB5IC0gcmFkaXVzO1xuICAgIHgzID0geCArIHJhZGl1cywgeTMgPSB5ICsgcmFkaXVzO1xuICAgIHJhZGl1cyAqPSByYWRpdXM7XG4gIH1cblxuICB3aGlsZSAocSA9IHF1YWRzLnBvcCgpKSB7XG5cbiAgICAvLyBTdG9wIHNlYXJjaGluZyBpZiB0aGlzIHF1YWRyYW50IGNhblx1MjAxOXQgY29udGFpbiBhIGNsb3NlciBub2RlLlxuICAgIGlmICghKG5vZGUgPSBxLm5vZGUpXG4gICAgICAgIHx8ICh4MSA9IHEueDApID4geDNcbiAgICAgICAgfHwgKHkxID0gcS55MCkgPiB5M1xuICAgICAgICB8fCAoeDIgPSBxLngxKSA8IHgwXG4gICAgICAgIHx8ICh5MiA9IHEueTEpIDwgeTApIGNvbnRpbnVlO1xuXG4gICAgLy8gQmlzZWN0IHRoZSBjdXJyZW50IHF1YWRyYW50LlxuICAgIGlmIChub2RlLmxlbmd0aCkge1xuICAgICAgdmFyIHhtID0gKHgxICsgeDIpIC8gMixcbiAgICAgICAgICB5bSA9ICh5MSArIHkyKSAvIDI7XG5cbiAgICAgIHF1YWRzLnB1c2goXG4gICAgICAgIG5ldyBRdWFkKG5vZGVbM10sIHhtLCB5bSwgeDIsIHkyKSxcbiAgICAgICAgbmV3IFF1YWQobm9kZVsyXSwgeDEsIHltLCB4bSwgeTIpLFxuICAgICAgICBuZXcgUXVhZChub2RlWzFdLCB4bSwgeTEsIHgyLCB5bSksXG4gICAgICAgIG5ldyBRdWFkKG5vZGVbMF0sIHgxLCB5MSwgeG0sIHltKVxuICAgICAgKTtcblxuICAgICAgLy8gVmlzaXQgdGhlIGNsb3Nlc3QgcXVhZHJhbnQgZmlyc3QuXG4gICAgICBpZiAoaSA9ICh5ID49IHltKSA8PCAxIHwgKHggPj0geG0pKSB7XG4gICAgICAgIHEgPSBxdWFkc1txdWFkcy5sZW5ndGggLSAxXTtcbiAgICAgICAgcXVhZHNbcXVhZHMubGVuZ3RoIC0gMV0gPSBxdWFkc1txdWFkcy5sZW5ndGggLSAxIC0gaV07XG4gICAgICAgIHF1YWRzW3F1YWRzLmxlbmd0aCAtIDEgLSBpXSA9IHE7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gVmlzaXQgdGhpcyBwb2ludC4gKFZpc2l0aW5nIGNvaW5jaWRlbnQgcG9pbnRzIGlzblx1MjAxOXQgbmVjZXNzYXJ5ISlcbiAgICBlbHNlIHtcbiAgICAgIHZhciBkeCA9IHggLSArdGhpcy5feC5jYWxsKG51bGwsIG5vZGUuZGF0YSksXG4gICAgICAgICAgZHkgPSB5IC0gK3RoaXMuX3kuY2FsbChudWxsLCBub2RlLmRhdGEpLFxuICAgICAgICAgIGQyID0gZHggKiBkeCArIGR5ICogZHk7XG4gICAgICBpZiAoZDIgPCByYWRpdXMpIHtcbiAgICAgICAgdmFyIGQgPSBNYXRoLnNxcnQocmFkaXVzID0gZDIpO1xuICAgICAgICB4MCA9IHggLSBkLCB5MCA9IHkgLSBkO1xuICAgICAgICB4MyA9IHggKyBkLCB5MyA9IHkgKyBkO1xuICAgICAgICBkYXRhID0gbm9kZS5kYXRhO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHJldHVybiBkYXRhO1xufVxuXG5mdW5jdGlvbiB0cmVlX3JlbW92ZShkKSB7XG4gIGlmIChpc05hTih4ID0gK3RoaXMuX3guY2FsbChudWxsLCBkKSkgfHwgaXNOYU4oeSA9ICt0aGlzLl95LmNhbGwobnVsbCwgZCkpKSByZXR1cm4gdGhpczsgLy8gaWdub3JlIGludmFsaWQgcG9pbnRzXG5cbiAgdmFyIHBhcmVudCxcbiAgICAgIG5vZGUgPSB0aGlzLl9yb290LFxuICAgICAgcmV0YWluZXIsXG4gICAgICBwcmV2aW91cyxcbiAgICAgIG5leHQsXG4gICAgICB4MCA9IHRoaXMuX3gwLFxuICAgICAgeTAgPSB0aGlzLl95MCxcbiAgICAgIHgxID0gdGhpcy5feDEsXG4gICAgICB5MSA9IHRoaXMuX3kxLFxuICAgICAgeCxcbiAgICAgIHksXG4gICAgICB4bSxcbiAgICAgIHltLFxuICAgICAgcmlnaHQsXG4gICAgICBib3R0b20sXG4gICAgICBpLFxuICAgICAgajtcblxuICAvLyBJZiB0aGUgdHJlZSBpcyBlbXB0eSwgaW5pdGlhbGl6ZSB0aGUgcm9vdCBhcyBhIGxlYWYuXG4gIGlmICghbm9kZSkgcmV0dXJuIHRoaXM7XG5cbiAgLy8gRmluZCB0aGUgbGVhZiBub2RlIGZvciB0aGUgcG9pbnQuXG4gIC8vIFdoaWxlIGRlc2NlbmRpbmcsIGFsc28gcmV0YWluIHRoZSBkZWVwZXN0IHBhcmVudCB3aXRoIGEgbm9uLXJlbW92ZWQgc2libGluZy5cbiAgaWYgKG5vZGUubGVuZ3RoKSB3aGlsZSAodHJ1ZSkge1xuICAgIGlmIChyaWdodCA9IHggPj0gKHhtID0gKHgwICsgeDEpIC8gMikpIHgwID0geG07IGVsc2UgeDEgPSB4bTtcbiAgICBpZiAoYm90dG9tID0geSA+PSAoeW0gPSAoeTAgKyB5MSkgLyAyKSkgeTAgPSB5bTsgZWxzZSB5MSA9IHltO1xuICAgIGlmICghKHBhcmVudCA9IG5vZGUsIG5vZGUgPSBub2RlW2kgPSBib3R0b20gPDwgMSB8IHJpZ2h0XSkpIHJldHVybiB0aGlzO1xuICAgIGlmICghbm9kZS5sZW5ndGgpIGJyZWFrO1xuICAgIGlmIChwYXJlbnRbKGkgKyAxKSAmIDNdIHx8IHBhcmVudFsoaSArIDIpICYgM10gfHwgcGFyZW50WyhpICsgMykgJiAzXSkgcmV0YWluZXIgPSBwYXJlbnQsIGogPSBpO1xuICB9XG5cbiAgLy8gRmluZCB0aGUgcG9pbnQgdG8gcmVtb3ZlLlxuICB3aGlsZSAobm9kZS5kYXRhICE9PSBkKSBpZiAoIShwcmV2aW91cyA9IG5vZGUsIG5vZGUgPSBub2RlLm5leHQpKSByZXR1cm4gdGhpcztcbiAgaWYgKG5leHQgPSBub2RlLm5leHQpIGRlbGV0ZSBub2RlLm5leHQ7XG5cbiAgLy8gSWYgdGhlcmUgYXJlIG11bHRpcGxlIGNvaW5jaWRlbnQgcG9pbnRzLCByZW1vdmUganVzdCB0aGUgcG9pbnQuXG4gIGlmIChwcmV2aW91cykgcmV0dXJuIChuZXh0ID8gcHJldmlvdXMubmV4dCA9IG5leHQgOiBkZWxldGUgcHJldmlvdXMubmV4dCksIHRoaXM7XG5cbiAgLy8gSWYgdGhpcyBpcyB0aGUgcm9vdCBwb2ludCwgcmVtb3ZlIGl0LlxuICBpZiAoIXBhcmVudCkgcmV0dXJuIHRoaXMuX3Jvb3QgPSBuZXh0LCB0aGlzO1xuXG4gIC8vIFJlbW92ZSB0aGlzIGxlYWYuXG4gIG5leHQgPyBwYXJlbnRbaV0gPSBuZXh0IDogZGVsZXRlIHBhcmVudFtpXTtcblxuICAvLyBJZiB0aGUgcGFyZW50IG5vdyBjb250YWlucyBleGFjdGx5IG9uZSBsZWFmLCBjb2xsYXBzZSBzdXBlcmZsdW91cyBwYXJlbnRzLlxuICBpZiAoKG5vZGUgPSBwYXJlbnRbMF0gfHwgcGFyZW50WzFdIHx8IHBhcmVudFsyXSB8fCBwYXJlbnRbM10pXG4gICAgICAmJiBub2RlID09PSAocGFyZW50WzNdIHx8IHBhcmVudFsyXSB8fCBwYXJlbnRbMV0gfHwgcGFyZW50WzBdKVxuICAgICAgJiYgIW5vZGUubGVuZ3RoKSB7XG4gICAgaWYgKHJldGFpbmVyKSByZXRhaW5lcltqXSA9IG5vZGU7XG4gICAgZWxzZSB0aGlzLl9yb290ID0gbm9kZTtcbiAgfVxuXG4gIHJldHVybiB0aGlzO1xufVxuXG5mdW5jdGlvbiByZW1vdmVBbGwoZGF0YSkge1xuICBmb3IgKHZhciBpID0gMCwgbiA9IGRhdGEubGVuZ3RoOyBpIDwgbjsgKytpKSB0aGlzLnJlbW92ZShkYXRhW2ldKTtcbiAgcmV0dXJuIHRoaXM7XG59XG5cbmZ1bmN0aW9uIHRyZWVfcm9vdCgpIHtcbiAgcmV0dXJuIHRoaXMuX3Jvb3Q7XG59XG5cbmZ1bmN0aW9uIHRyZWVfc2l6ZSgpIHtcbiAgdmFyIHNpemUgPSAwO1xuICB0aGlzLnZpc2l0KGZ1bmN0aW9uKG5vZGUpIHtcbiAgICBpZiAoIW5vZGUubGVuZ3RoKSBkbyArK3NpemU7IHdoaWxlIChub2RlID0gbm9kZS5uZXh0KVxuICB9KTtcbiAgcmV0dXJuIHNpemU7XG59XG5cbmZ1bmN0aW9uIHRyZWVfdmlzaXQoY2FsbGJhY2spIHtcbiAgdmFyIHF1YWRzID0gW10sIHEsIG5vZGUgPSB0aGlzLl9yb290LCBjaGlsZCwgeDAsIHkwLCB4MSwgeTE7XG4gIGlmIChub2RlKSBxdWFkcy5wdXNoKG5ldyBRdWFkKG5vZGUsIHRoaXMuX3gwLCB0aGlzLl95MCwgdGhpcy5feDEsIHRoaXMuX3kxKSk7XG4gIHdoaWxlIChxID0gcXVhZHMucG9wKCkpIHtcbiAgICBpZiAoIWNhbGxiYWNrKG5vZGUgPSBxLm5vZGUsIHgwID0gcS54MCwgeTAgPSBxLnkwLCB4MSA9IHEueDEsIHkxID0gcS55MSkgJiYgbm9kZS5sZW5ndGgpIHtcbiAgICAgIHZhciB4bSA9ICh4MCArIHgxKSAvIDIsIHltID0gKHkwICsgeTEpIC8gMjtcbiAgICAgIGlmIChjaGlsZCA9IG5vZGVbM10pIHF1YWRzLnB1c2gobmV3IFF1YWQoY2hpbGQsIHhtLCB5bSwgeDEsIHkxKSk7XG4gICAgICBpZiAoY2hpbGQgPSBub2RlWzJdKSBxdWFkcy5wdXNoKG5ldyBRdWFkKGNoaWxkLCB4MCwgeW0sIHhtLCB5MSkpO1xuICAgICAgaWYgKGNoaWxkID0gbm9kZVsxXSkgcXVhZHMucHVzaChuZXcgUXVhZChjaGlsZCwgeG0sIHkwLCB4MSwgeW0pKTtcbiAgICAgIGlmIChjaGlsZCA9IG5vZGVbMF0pIHF1YWRzLnB1c2gobmV3IFF1YWQoY2hpbGQsIHgwLCB5MCwgeG0sIHltKSk7XG4gICAgfVxuICB9XG4gIHJldHVybiB0aGlzO1xufVxuXG5mdW5jdGlvbiB0cmVlX3Zpc2l0QWZ0ZXIoY2FsbGJhY2spIHtcbiAgdmFyIHF1YWRzID0gW10sIG5leHQgPSBbXSwgcTtcbiAgaWYgKHRoaXMuX3Jvb3QpIHF1YWRzLnB1c2gobmV3IFF1YWQodGhpcy5fcm9vdCwgdGhpcy5feDAsIHRoaXMuX3kwLCB0aGlzLl94MSwgdGhpcy5feTEpKTtcbiAgd2hpbGUgKHEgPSBxdWFkcy5wb3AoKSkge1xuICAgIHZhciBub2RlID0gcS5ub2RlO1xuICAgIGlmIChub2RlLmxlbmd0aCkge1xuICAgICAgdmFyIGNoaWxkLCB4MCA9IHEueDAsIHkwID0gcS55MCwgeDEgPSBxLngxLCB5MSA9IHEueTEsIHhtID0gKHgwICsgeDEpIC8gMiwgeW0gPSAoeTAgKyB5MSkgLyAyO1xuICAgICAgaWYgKGNoaWxkID0gbm9kZVswXSkgcXVhZHMucHVzaChuZXcgUXVhZChjaGlsZCwgeDAsIHkwLCB4bSwgeW0pKTtcbiAgICAgIGlmIChjaGlsZCA9IG5vZGVbMV0pIHF1YWRzLnB1c2gobmV3IFF1YWQoY2hpbGQsIHhtLCB5MCwgeDEsIHltKSk7XG4gICAgICBpZiAoY2hpbGQgPSBub2RlWzJdKSBxdWFkcy5wdXNoKG5ldyBRdWFkKGNoaWxkLCB4MCwgeW0sIHhtLCB5MSkpO1xuICAgICAgaWYgKGNoaWxkID0gbm9kZVszXSkgcXVhZHMucHVzaChuZXcgUXVhZChjaGlsZCwgeG0sIHltLCB4MSwgeTEpKTtcbiAgICB9XG4gICAgbmV4dC5wdXNoKHEpO1xuICB9XG4gIHdoaWxlIChxID0gbmV4dC5wb3AoKSkge1xuICAgIGNhbGxiYWNrKHEubm9kZSwgcS54MCwgcS55MCwgcS54MSwgcS55MSk7XG4gIH1cbiAgcmV0dXJuIHRoaXM7XG59XG5cbmZ1bmN0aW9uIGRlZmF1bHRYKGQpIHtcbiAgcmV0dXJuIGRbMF07XG59XG5cbmZ1bmN0aW9uIHRyZWVfeChfKSB7XG4gIHJldHVybiBhcmd1bWVudHMubGVuZ3RoID8gKHRoaXMuX3ggPSBfLCB0aGlzKSA6IHRoaXMuX3g7XG59XG5cbmZ1bmN0aW9uIGRlZmF1bHRZKGQpIHtcbiAgcmV0dXJuIGRbMV07XG59XG5cbmZ1bmN0aW9uIHRyZWVfeShfKSB7XG4gIHJldHVybiBhcmd1bWVudHMubGVuZ3RoID8gKHRoaXMuX3kgPSBfLCB0aGlzKSA6IHRoaXMuX3k7XG59XG5cbmZ1bmN0aW9uIHF1YWR0cmVlKG5vZGVzLCB4LCB5KSB7XG4gIHZhciB0cmVlID0gbmV3IFF1YWR0cmVlKHggPT0gbnVsbCA/IGRlZmF1bHRYIDogeCwgeSA9PSBudWxsID8gZGVmYXVsdFkgOiB5LCBOYU4sIE5hTiwgTmFOLCBOYU4pO1xuICByZXR1cm4gbm9kZXMgPT0gbnVsbCA/IHRyZWUgOiB0cmVlLmFkZEFsbChub2Rlcyk7XG59XG5cbmZ1bmN0aW9uIFF1YWR0cmVlKHgsIHksIHgwLCB5MCwgeDEsIHkxKSB7XG4gIHRoaXMuX3ggPSB4O1xuICB0aGlzLl95ID0geTtcbiAgdGhpcy5feDAgPSB4MDtcbiAgdGhpcy5feTAgPSB5MDtcbiAgdGhpcy5feDEgPSB4MTtcbiAgdGhpcy5feTEgPSB5MTtcbiAgdGhpcy5fcm9vdCA9IHVuZGVmaW5lZDtcbn1cblxuZnVuY3Rpb24gbGVhZl9jb3B5KGxlYWYpIHtcbiAgdmFyIGNvcHkgPSB7ZGF0YTogbGVhZi5kYXRhfSwgbmV4dCA9IGNvcHk7XG4gIHdoaWxlIChsZWFmID0gbGVhZi5uZXh0KSBuZXh0ID0gbmV4dC5uZXh0ID0ge2RhdGE6IGxlYWYuZGF0YX07XG4gIHJldHVybiBjb3B5O1xufVxuXG52YXIgdHJlZVByb3RvID0gcXVhZHRyZWUucHJvdG90eXBlID0gUXVhZHRyZWUucHJvdG90eXBlO1xuXG50cmVlUHJvdG8uY29weSA9IGZ1bmN0aW9uKCkge1xuICB2YXIgY29weSA9IG5ldyBRdWFkdHJlZSh0aGlzLl94LCB0aGlzLl95LCB0aGlzLl94MCwgdGhpcy5feTAsIHRoaXMuX3gxLCB0aGlzLl95MSksXG4gICAgICBub2RlID0gdGhpcy5fcm9vdCxcbiAgICAgIG5vZGVzLFxuICAgICAgY2hpbGQ7XG5cbiAgaWYgKCFub2RlKSByZXR1cm4gY29weTtcblxuICBpZiAoIW5vZGUubGVuZ3RoKSByZXR1cm4gY29weS5fcm9vdCA9IGxlYWZfY29weShub2RlKSwgY29weTtcblxuICBub2RlcyA9IFt7c291cmNlOiBub2RlLCB0YXJnZXQ6IGNvcHkuX3Jvb3QgPSBuZXcgQXJyYXkoNCl9XTtcbiAgd2hpbGUgKG5vZGUgPSBub2Rlcy5wb3AoKSkge1xuICAgIGZvciAodmFyIGkgPSAwOyBpIDwgNDsgKytpKSB7XG4gICAgICBpZiAoY2hpbGQgPSBub2RlLnNvdXJjZVtpXSkge1xuICAgICAgICBpZiAoY2hpbGQubGVuZ3RoKSBub2Rlcy5wdXNoKHtzb3VyY2U6IGNoaWxkLCB0YXJnZXQ6IG5vZGUudGFyZ2V0W2ldID0gbmV3IEFycmF5KDQpfSk7XG4gICAgICAgIGVsc2Ugbm9kZS50YXJnZXRbaV0gPSBsZWFmX2NvcHkoY2hpbGQpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHJldHVybiBjb3B5O1xufTtcblxudHJlZVByb3RvLmFkZCA9IHRyZWVfYWRkO1xudHJlZVByb3RvLmFkZEFsbCA9IGFkZEFsbDtcbnRyZWVQcm90by5jb3ZlciA9IHRyZWVfY292ZXI7XG50cmVlUHJvdG8uZGF0YSA9IHRyZWVfZGF0YTtcbnRyZWVQcm90by5leHRlbnQgPSB0cmVlX2V4dGVudDtcbnRyZWVQcm90by5maW5kID0gdHJlZV9maW5kO1xudHJlZVByb3RvLnJlbW92ZSA9IHRyZWVfcmVtb3ZlO1xudHJlZVByb3RvLnJlbW92ZUFsbCA9IHJlbW92ZUFsbDtcbnRyZWVQcm90by5yb290ID0gdHJlZV9yb290O1xudHJlZVByb3RvLnNpemUgPSB0cmVlX3NpemU7XG50cmVlUHJvdG8udmlzaXQgPSB0cmVlX3Zpc2l0O1xudHJlZVByb3RvLnZpc2l0QWZ0ZXIgPSB0cmVlX3Zpc2l0QWZ0ZXI7XG50cmVlUHJvdG8ueCA9IHRyZWVfeDtcbnRyZWVQcm90by55ID0gdHJlZV95O1xuXG5leHBvcnQgeyBxdWFkdHJlZSB9O1xuIiwgIi8vIGh0dHBzOi8vZDNqcy5vcmcvZDMtZGlzcGF0Y2gvIHYzLjAuMiBDb3B5cmlnaHQgMjAxMC0yMDI2IE1pa2UgQm9zdG9ja1xudmFyIG5vb3AgPSB7dmFsdWU6ICgpID0+IHt9fTtcblxuZnVuY3Rpb24gZGlzcGF0Y2goKSB7XG4gIGZvciAodmFyIGkgPSAwLCBuID0gYXJndW1lbnRzLmxlbmd0aCwgXyA9IHt9LCB0OyBpIDwgbjsgKytpKSB7XG4gICAgaWYgKCEodCA9IGFyZ3VtZW50c1tpXSArIFwiXCIpIHx8ICh0IGluIF8pIHx8IC9bXFxzLl0vLnRlc3QodCkpIHRocm93IG5ldyBFcnJvcihcImlsbGVnYWwgdHlwZTogXCIgKyB0KTtcbiAgICBfW3RdID0gW107XG4gIH1cbiAgcmV0dXJuIG5ldyBEaXNwYXRjaChfKTtcbn1cblxuZnVuY3Rpb24gRGlzcGF0Y2goXykge1xuICB0aGlzLl8gPSBfO1xufVxuXG5mdW5jdGlvbiBwYXJzZVR5cGVuYW1lcyh0eXBlbmFtZXMsIHR5cGVzKSB7XG4gIHJldHVybiB0eXBlbmFtZXMudHJpbSgpLnNwbGl0KC9efFxccysvKS5tYXAoZnVuY3Rpb24odCkge1xuICAgIHZhciBuYW1lID0gXCJcIiwgaSA9IHQuaW5kZXhPZihcIi5cIik7XG4gICAgaWYgKGkgPj0gMCkgbmFtZSA9IHQuc2xpY2UoaSArIDEpLCB0ID0gdC5zbGljZSgwLCBpKTtcbiAgICBpZiAodCAmJiAhdHlwZXMuaGFzT3duUHJvcGVydHkodCkpIHRocm93IG5ldyBFcnJvcihcInVua25vd24gdHlwZTogXCIgKyB0KTtcbiAgICByZXR1cm4ge3R5cGU6IHQsIG5hbWU6IG5hbWV9O1xuICB9KTtcbn1cblxuRGlzcGF0Y2gucHJvdG90eXBlID0gZGlzcGF0Y2gucHJvdG90eXBlID0ge1xuICBjb25zdHJ1Y3RvcjogRGlzcGF0Y2gsXG4gIG9uOiBmdW5jdGlvbih0eXBlbmFtZSwgY2FsbGJhY2spIHtcbiAgICB2YXIgXyA9IHRoaXMuXyxcbiAgICAgICAgVCA9IHBhcnNlVHlwZW5hbWVzKHR5cGVuYW1lICsgXCJcIiwgXyksXG4gICAgICAgIHQsXG4gICAgICAgIGkgPSAtMSxcbiAgICAgICAgbiA9IFQubGVuZ3RoO1xuXG4gICAgLy8gSWYgbm8gY2FsbGJhY2sgd2FzIHNwZWNpZmllZCwgcmV0dXJuIHRoZSBjYWxsYmFjayBvZiB0aGUgZ2l2ZW4gdHlwZSBhbmQgbmFtZS5cbiAgICBpZiAoYXJndW1lbnRzLmxlbmd0aCA8IDIpIHtcbiAgICAgIHdoaWxlICgrK2kgPCBuKSBpZiAoKHQgPSAodHlwZW5hbWUgPSBUW2ldKS50eXBlKSAmJiAodCA9IGdldChfW3RdLCB0eXBlbmFtZS5uYW1lKSkpIHJldHVybiB0O1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIElmIGEgdHlwZSB3YXMgc3BlY2lmaWVkLCBzZXQgdGhlIGNhbGxiYWNrIGZvciB0aGUgZ2l2ZW4gdHlwZSBhbmQgbmFtZS5cbiAgICAvLyBPdGhlcndpc2UsIGlmIGEgbnVsbCBjYWxsYmFjayB3YXMgc3BlY2lmaWVkLCByZW1vdmUgY2FsbGJhY2tzIG9mIHRoZSBnaXZlbiBuYW1lLlxuICAgIGlmIChjYWxsYmFjayAhPSBudWxsICYmIHR5cGVvZiBjYWxsYmFjayAhPT0gXCJmdW5jdGlvblwiKSB0aHJvdyBuZXcgRXJyb3IoXCJpbnZhbGlkIGNhbGxiYWNrOiBcIiArIGNhbGxiYWNrKTtcbiAgICB3aGlsZSAoKytpIDwgbikge1xuICAgICAgaWYgKHQgPSAodHlwZW5hbWUgPSBUW2ldKS50eXBlKSBfW3RdID0gc2V0KF9bdF0sIHR5cGVuYW1lLm5hbWUsIGNhbGxiYWNrKTtcbiAgICAgIGVsc2UgaWYgKGNhbGxiYWNrID09IG51bGwpIGZvciAodCBpbiBfKSBfW3RdID0gc2V0KF9bdF0sIHR5cGVuYW1lLm5hbWUsIG51bGwpO1xuICAgIH1cblxuICAgIHJldHVybiB0aGlzO1xuICB9LFxuICBjb3B5OiBmdW5jdGlvbigpIHtcbiAgICB2YXIgY29weSA9IHt9LCBfID0gdGhpcy5fO1xuICAgIGZvciAodmFyIHQgaW4gXykgY29weVt0XSA9IF9bdF0uc2xpY2UoKTtcbiAgICByZXR1cm4gbmV3IERpc3BhdGNoKGNvcHkpO1xuICB9LFxuICBjYWxsOiBmdW5jdGlvbih0eXBlLCB0aGF0KSB7XG4gICAgaWYgKChuID0gYXJndW1lbnRzLmxlbmd0aCAtIDIpID4gMCkgZm9yICh2YXIgYXJncyA9IG5ldyBBcnJheShuKSwgaSA9IDAsIG4sIHQ7IGkgPCBuOyArK2kpIGFyZ3NbaV0gPSBhcmd1bWVudHNbaSArIDJdO1xuICAgIGlmICghdGhpcy5fLmhhc093blByb3BlcnR5KHR5cGUpKSB0aHJvdyBuZXcgRXJyb3IoXCJ1bmtub3duIHR5cGU6IFwiICsgdHlwZSk7XG4gICAgZm9yICh0ID0gdGhpcy5fW3R5cGVdLCBpID0gMCwgbiA9IHQubGVuZ3RoOyBpIDwgbjsgKytpKSB0W2ldLnZhbHVlLmFwcGx5KHRoYXQsIGFyZ3MpO1xuICB9LFxuICBhcHBseTogZnVuY3Rpb24odHlwZSwgdGhhdCwgYXJncykge1xuICAgIGlmICghdGhpcy5fLmhhc093blByb3BlcnR5KHR5cGUpKSB0aHJvdyBuZXcgRXJyb3IoXCJ1bmtub3duIHR5cGU6IFwiICsgdHlwZSk7XG4gICAgZm9yICh2YXIgdCA9IHRoaXMuX1t0eXBlXSwgaSA9IDAsIG4gPSB0Lmxlbmd0aDsgaSA8IG47ICsraSkgdFtpXS52YWx1ZS5hcHBseSh0aGF0LCBhcmdzKTtcbiAgfVxufTtcblxuZnVuY3Rpb24gZ2V0KHR5cGUsIG5hbWUpIHtcbiAgZm9yICh2YXIgaSA9IDAsIG4gPSB0eXBlLmxlbmd0aCwgYzsgaSA8IG47ICsraSkge1xuICAgIGlmICgoYyA9IHR5cGVbaV0pLm5hbWUgPT09IG5hbWUpIHtcbiAgICAgIHJldHVybiBjLnZhbHVlO1xuICAgIH1cbiAgfVxufVxuXG5mdW5jdGlvbiBzZXQodHlwZSwgbmFtZSwgY2FsbGJhY2spIHtcbiAgZm9yICh2YXIgaSA9IDAsIG4gPSB0eXBlLmxlbmd0aDsgaSA8IG47ICsraSkge1xuICAgIGlmICh0eXBlW2ldLm5hbWUgPT09IG5hbWUpIHtcbiAgICAgIHR5cGVbaV0gPSBub29wLCB0eXBlID0gdHlwZS5zbGljZSgwLCBpKS5jb25jYXQodHlwZS5zbGljZShpICsgMSkpO1xuICAgICAgYnJlYWs7XG4gICAgfVxuICB9XG4gIGlmIChjYWxsYmFjayAhPSBudWxsKSB0eXBlLnB1c2goe25hbWU6IG5hbWUsIHZhbHVlOiBjYWxsYmFja30pO1xuICByZXR1cm4gdHlwZTtcbn1cblxuZXhwb3J0IHsgZGlzcGF0Y2ggfTtcbiIsICIvLyBodHRwczovL2QzanMub3JnL2QzLXRpbWVyLyB2My4wLjIgQ29weXJpZ2h0IDIwMTAtMjAyNiBNaWtlIEJvc3RvY2tcbnZhciBmcmFtZSA9IDAsIC8vIGlzIGFuIGFuaW1hdGlvbiBmcmFtZSBwZW5kaW5nP1xuICAgIHRpbWVvdXQkMSA9IDAsIC8vIGlzIGEgdGltZW91dCBwZW5kaW5nP1xuICAgIGludGVydmFsJDEgPSAwLCAvLyBhcmUgYW55IHRpbWVycyBhY3RpdmU/XG4gICAgcG9rZURlbGF5ID0gMTAwMCwgLy8gaG93IGZyZXF1ZW50bHkgd2UgY2hlY2sgZm9yIGNsb2NrIHNrZXdcbiAgICB0YXNrSGVhZCxcbiAgICB0YXNrVGFpbCxcbiAgICBjbG9ja0xhc3QgPSAwLFxuICAgIGNsb2NrTm93ID0gMCxcbiAgICBjbG9ja1NrZXcgPSAwLFxuICAgIGNsb2NrID0gdHlwZW9mIHBlcmZvcm1hbmNlID09PSBcIm9iamVjdFwiICYmIHBlcmZvcm1hbmNlLm5vdyA/IHBlcmZvcm1hbmNlIDogRGF0ZSxcbiAgICBzZXRGcmFtZSA9IHR5cGVvZiB3aW5kb3cgPT09IFwib2JqZWN0XCIgJiYgd2luZG93LnJlcXVlc3RBbmltYXRpb25GcmFtZSA/IHdpbmRvdy5yZXF1ZXN0QW5pbWF0aW9uRnJhbWUuYmluZCh3aW5kb3cpIDogZnVuY3Rpb24oZikgeyBzZXRUaW1lb3V0KGYsIDE3KTsgfTtcblxuZnVuY3Rpb24gbm93KCkge1xuICByZXR1cm4gY2xvY2tOb3cgfHwgKHNldEZyYW1lKGNsZWFyTm93KSwgY2xvY2tOb3cgPSBjbG9jay5ub3coKSArIGNsb2NrU2tldyk7XG59XG5cbmZ1bmN0aW9uIGNsZWFyTm93KCkge1xuICBjbG9ja05vdyA9IDA7XG59XG5cbmZ1bmN0aW9uIFRpbWVyKCkge1xuICB0aGlzLl9jYWxsID1cbiAgdGhpcy5fdGltZSA9XG4gIHRoaXMuX25leHQgPSBudWxsO1xufVxuXG5UaW1lci5wcm90b3R5cGUgPSB0aW1lci5wcm90b3R5cGUgPSB7XG4gIGNvbnN0cnVjdG9yOiBUaW1lcixcbiAgcmVzdGFydDogZnVuY3Rpb24oY2FsbGJhY2ssIGRlbGF5LCB0aW1lKSB7XG4gICAgaWYgKHR5cGVvZiBjYWxsYmFjayAhPT0gXCJmdW5jdGlvblwiKSB0aHJvdyBuZXcgVHlwZUVycm9yKFwiY2FsbGJhY2sgaXMgbm90IGEgZnVuY3Rpb25cIik7XG4gICAgdGltZSA9ICh0aW1lID09IG51bGwgPyBub3coKSA6ICt0aW1lKSArIChkZWxheSA9PSBudWxsID8gMCA6ICtkZWxheSk7XG4gICAgaWYgKCF0aGlzLl9uZXh0ICYmIHRhc2tUYWlsICE9PSB0aGlzKSB7XG4gICAgICBpZiAodGFza1RhaWwpIHRhc2tUYWlsLl9uZXh0ID0gdGhpcztcbiAgICAgIGVsc2UgdGFza0hlYWQgPSB0aGlzO1xuICAgICAgdGFza1RhaWwgPSB0aGlzO1xuICAgIH1cbiAgICB0aGlzLl9jYWxsID0gY2FsbGJhY2s7XG4gICAgdGhpcy5fdGltZSA9IHRpbWU7XG4gICAgc2xlZXAoKTtcbiAgfSxcbiAgc3RvcDogZnVuY3Rpb24oKSB7XG4gICAgaWYgKHRoaXMuX2NhbGwpIHtcbiAgICAgIHRoaXMuX2NhbGwgPSBudWxsO1xuICAgICAgdGhpcy5fdGltZSA9IEluZmluaXR5O1xuICAgICAgc2xlZXAoKTtcbiAgICB9XG4gIH1cbn07XG5cbmZ1bmN0aW9uIHRpbWVyKGNhbGxiYWNrLCBkZWxheSwgdGltZSkge1xuICB2YXIgdCA9IG5ldyBUaW1lcjtcbiAgdC5yZXN0YXJ0KGNhbGxiYWNrLCBkZWxheSwgdGltZSk7XG4gIHJldHVybiB0O1xufVxuXG5mdW5jdGlvbiB0aW1lckZsdXNoKCkge1xuICBub3coKTsgLy8gR2V0IHRoZSBjdXJyZW50IHRpbWUsIGlmIG5vdCBhbHJlYWR5IHNldC5cbiAgKytmcmFtZTsgLy8gUHJldGVuZCB3ZVx1MjAxOXZlIHNldCBhbiBhbGFybSwgaWYgd2UgaGF2ZW5cdTIwMTl0IGFscmVhZHkuXG4gIHZhciB0ID0gdGFza0hlYWQsIGU7XG4gIHdoaWxlICh0KSB7XG4gICAgaWYgKChlID0gY2xvY2tOb3cgLSB0Ll90aW1lKSA+PSAwKSB0Ll9jYWxsLmNhbGwodW5kZWZpbmVkLCBlKTtcbiAgICB0ID0gdC5fbmV4dDtcbiAgfVxuICAtLWZyYW1lO1xufVxuXG5mdW5jdGlvbiB3YWtlKCkge1xuICBjbG9ja05vdyA9IChjbG9ja0xhc3QgPSBjbG9jay5ub3coKSkgKyBjbG9ja1NrZXc7XG4gIGZyYW1lID0gdGltZW91dCQxID0gMDtcbiAgdHJ5IHtcbiAgICB0aW1lckZsdXNoKCk7XG4gIH0gZmluYWxseSB7XG4gICAgZnJhbWUgPSAwO1xuICAgIG5hcCgpO1xuICAgIGNsb2NrTm93ID0gMDtcbiAgfVxufVxuXG5mdW5jdGlvbiBwb2tlKCkge1xuICB2YXIgbm93ID0gY2xvY2subm93KCksIGRlbGF5ID0gbm93IC0gY2xvY2tMYXN0O1xuICBpZiAoZGVsYXkgPiBwb2tlRGVsYXkpIGNsb2NrU2tldyAtPSBkZWxheSwgY2xvY2tMYXN0ID0gbm93O1xufVxuXG5mdW5jdGlvbiBuYXAoKSB7XG4gIHZhciB0MCwgdDEgPSB0YXNrSGVhZCwgdDIsIHRpbWUgPSBJbmZpbml0eTtcbiAgd2hpbGUgKHQxKSB7XG4gICAgaWYgKHQxLl9jYWxsKSB7XG4gICAgICBpZiAodGltZSA+IHQxLl90aW1lKSB0aW1lID0gdDEuX3RpbWU7XG4gICAgICB0MCA9IHQxLCB0MSA9IHQxLl9uZXh0O1xuICAgIH0gZWxzZSB7XG4gICAgICB0MiA9IHQxLl9uZXh0LCB0MS5fbmV4dCA9IG51bGw7XG4gICAgICB0MSA9IHQwID8gdDAuX25leHQgPSB0MiA6IHRhc2tIZWFkID0gdDI7XG4gICAgfVxuICB9XG4gIHRhc2tUYWlsID0gdDA7XG4gIHNsZWVwKHRpbWUpO1xufVxuXG5mdW5jdGlvbiBzbGVlcCh0aW1lKSB7XG4gIGlmIChmcmFtZSkgcmV0dXJuOyAvLyBTb29uZXN0IGFsYXJtIGFscmVhZHkgc2V0LCBvciB3aWxsIGJlLlxuICBpZiAodGltZW91dCQxKSB0aW1lb3V0JDEgPSBjbGVhclRpbWVvdXQodGltZW91dCQxKTtcbiAgdmFyIGRlbGF5ID0gdGltZSAtIGNsb2NrTm93OyAvLyBTdHJpY3RseSBsZXNzIHRoYW4gaWYgd2UgcmVjb21wdXRlZCBjbG9ja05vdy5cbiAgaWYgKGRlbGF5ID4gMjQpIHtcbiAgICBpZiAodGltZSA8IEluZmluaXR5KSB0aW1lb3V0JDEgPSBzZXRUaW1lb3V0KHdha2UsIE1hdGguY2VpbCh0aW1lIC0gY2xvY2subm93KCkgLSBjbG9ja1NrZXcpICsgMSk7XG4gICAgaWYgKGludGVydmFsJDEpIGludGVydmFsJDEgPSBjbGVhckludGVydmFsKGludGVydmFsJDEpO1xuICB9IGVsc2Uge1xuICAgIGlmICghaW50ZXJ2YWwkMSkgY2xvY2tMYXN0ID0gY2xvY2subm93KCksIGludGVydmFsJDEgPSBzZXRJbnRlcnZhbChwb2tlLCBwb2tlRGVsYXkpO1xuICAgIGZyYW1lID0gMSwgc2V0RnJhbWUod2FrZSk7XG4gIH1cbn1cblxuZnVuY3Rpb24gdGltZW91dChjYWxsYmFjaywgZGVsYXksIHRpbWUpIHtcbiAgdmFyIHQgPSBuZXcgVGltZXI7XG4gIGRlbGF5ID0gZGVsYXkgPT0gbnVsbCA/IDAgOiArZGVsYXk7XG4gIHQucmVzdGFydChlbGFwc2VkID0+IHtcbiAgICB0LnN0b3AoKTtcbiAgICBjYWxsYmFjayhlbGFwc2VkICsgZGVsYXkpO1xuICB9LCBkZWxheSwgdGltZSk7XG4gIHJldHVybiB0O1xufVxuXG5mdW5jdGlvbiBpbnRlcnZhbChjYWxsYmFjaywgZGVsYXksIHRpbWUpIHtcbiAgdmFyIHQgPSBuZXcgVGltZXIsIHRvdGFsID0gZGVsYXk7XG4gIGlmIChkZWxheSA9PSBudWxsKSByZXR1cm4gdC5yZXN0YXJ0KGNhbGxiYWNrLCBkZWxheSwgdGltZSksIHQ7XG4gIHQuX3Jlc3RhcnQgPSB0LnJlc3RhcnQ7XG4gIHQucmVzdGFydCA9IGZ1bmN0aW9uKGNhbGxiYWNrLCBkZWxheSwgdGltZSkge1xuICAgIGRlbGF5ID0gK2RlbGF5LCB0aW1lID0gdGltZSA9PSBudWxsID8gbm93KCkgOiArdGltZTtcbiAgICB0Ll9yZXN0YXJ0KGZ1bmN0aW9uIHRpY2soZWxhcHNlZCkge1xuICAgICAgZWxhcHNlZCArPSB0b3RhbDtcbiAgICAgIHQuX3Jlc3RhcnQodGljaywgdG90YWwgKz0gZGVsYXksIHRpbWUpO1xuICAgICAgY2FsbGJhY2soZWxhcHNlZCk7XG4gICAgfSwgZGVsYXksIHRpbWUpO1xuICB9O1xuICB0LnJlc3RhcnQoY2FsbGJhY2ssIGRlbGF5LCB0aW1lKTtcbiAgcmV0dXJuIHQ7XG59XG5cbmV4cG9ydCB7IGludGVydmFsLCBub3csIHRpbWVvdXQsIHRpbWVyLCB0aW1lckZsdXNoIH07XG4iLCAiLy8gaHR0cHM6Ly9kM2pzLm9yZy9kMy1mb3JjZS8gdjMuMC4xIENvcHlyaWdodCAyMDEwLTIwMjYgTWlrZSBCb3N0b2NrXG5pbXBvcnQgeyBxdWFkdHJlZSB9IGZyb20gJ2QzLXF1YWR0cmVlJztcbmltcG9ydCB7IGRpc3BhdGNoIH0gZnJvbSAnZDMtZGlzcGF0Y2gnO1xuaW1wb3J0IHsgdGltZXIgfSBmcm9tICdkMy10aW1lcic7XG5cbmZ1bmN0aW9uIGNlbnRlcih4LCB5KSB7XG4gIHZhciBub2Rlcywgc3RyZW5ndGggPSAxO1xuXG4gIGlmICh4ID09IG51bGwpIHggPSAwO1xuICBpZiAoeSA9PSBudWxsKSB5ID0gMDtcblxuICBmdW5jdGlvbiBmb3JjZSgpIHtcbiAgICB2YXIgaSxcbiAgICAgICAgbiA9IG5vZGVzLmxlbmd0aCxcbiAgICAgICAgbm9kZSxcbiAgICAgICAgc3ggPSAwLFxuICAgICAgICBzeSA9IDA7XG5cbiAgICBmb3IgKGkgPSAwOyBpIDwgbjsgKytpKSB7XG4gICAgICBub2RlID0gbm9kZXNbaV0sIHN4ICs9IG5vZGUueCwgc3kgKz0gbm9kZS55O1xuICAgIH1cblxuICAgIGZvciAoc3ggPSAoc3ggLyBuIC0geCkgKiBzdHJlbmd0aCwgc3kgPSAoc3kgLyBuIC0geSkgKiBzdHJlbmd0aCwgaSA9IDA7IGkgPCBuOyArK2kpIHtcbiAgICAgIG5vZGUgPSBub2Rlc1tpXSwgbm9kZS54IC09IHN4LCBub2RlLnkgLT0gc3k7XG4gICAgfVxuICB9XG5cbiAgZm9yY2UuaW5pdGlhbGl6ZSA9IGZ1bmN0aW9uKF8pIHtcbiAgICBub2RlcyA9IF87XG4gIH07XG5cbiAgZm9yY2UueCA9IGZ1bmN0aW9uKF8pIHtcbiAgICByZXR1cm4gYXJndW1lbnRzLmxlbmd0aCA/ICh4ID0gK18sIGZvcmNlKSA6IHg7XG4gIH07XG5cbiAgZm9yY2UueSA9IGZ1bmN0aW9uKF8pIHtcbiAgICByZXR1cm4gYXJndW1lbnRzLmxlbmd0aCA/ICh5ID0gK18sIGZvcmNlKSA6IHk7XG4gIH07XG5cbiAgZm9yY2Uuc3RyZW5ndGggPSBmdW5jdGlvbihfKSB7XG4gICAgcmV0dXJuIGFyZ3VtZW50cy5sZW5ndGggPyAoc3RyZW5ndGggPSArXywgZm9yY2UpIDogc3RyZW5ndGg7XG4gIH07XG5cbiAgcmV0dXJuIGZvcmNlO1xufVxuXG5mdW5jdGlvbiBjb25zdGFudCh4KSB7XG4gIHJldHVybiBmdW5jdGlvbigpIHtcbiAgICByZXR1cm4geDtcbiAgfTtcbn1cblxuZnVuY3Rpb24gamlnZ2xlKHJhbmRvbSkge1xuICByZXR1cm4gKHJhbmRvbSgpIC0gMC41KSAqIDFlLTY7XG59XG5cbmZ1bmN0aW9uIHgkMihkKSB7XG4gIHJldHVybiBkLnggKyBkLnZ4O1xufVxuXG5mdW5jdGlvbiB5JDIoZCkge1xuICByZXR1cm4gZC55ICsgZC52eTtcbn1cblxuZnVuY3Rpb24gY29sbGlkZShyYWRpdXMpIHtcbiAgdmFyIG5vZGVzLFxuICAgICAgcmFkaWksXG4gICAgICByYW5kb20sXG4gICAgICBzdHJlbmd0aCA9IDEsXG4gICAgICBpdGVyYXRpb25zID0gMTtcblxuICBpZiAodHlwZW9mIHJhZGl1cyAhPT0gXCJmdW5jdGlvblwiKSByYWRpdXMgPSBjb25zdGFudChyYWRpdXMgPT0gbnVsbCA/IDEgOiArcmFkaXVzKTtcblxuICBmdW5jdGlvbiBmb3JjZSgpIHtcbiAgICB2YXIgaSwgbiA9IG5vZGVzLmxlbmd0aCxcbiAgICAgICAgdHJlZSxcbiAgICAgICAgbm9kZSxcbiAgICAgICAgeGksXG4gICAgICAgIHlpLFxuICAgICAgICByaSxcbiAgICAgICAgcmkyO1xuXG4gICAgZm9yICh2YXIgayA9IDA7IGsgPCBpdGVyYXRpb25zOyArK2spIHtcbiAgICAgIHRyZWUgPSBxdWFkdHJlZShub2RlcywgeCQyLCB5JDIpLnZpc2l0QWZ0ZXIocHJlcGFyZSk7XG4gICAgICBmb3IgKGkgPSAwOyBpIDwgbjsgKytpKSB7XG4gICAgICAgIG5vZGUgPSBub2Rlc1tpXTtcbiAgICAgICAgcmkgPSByYWRpaVtub2RlLmluZGV4XSwgcmkyID0gcmkgKiByaTtcbiAgICAgICAgeGkgPSBub2RlLnggKyBub2RlLnZ4O1xuICAgICAgICB5aSA9IG5vZGUueSArIG5vZGUudnk7XG4gICAgICAgIHRyZWUudmlzaXQoYXBwbHkpO1xuICAgICAgfVxuICAgIH1cblxuICAgIGZ1bmN0aW9uIGFwcGx5KHF1YWQsIHgwLCB5MCwgeDEsIHkxKSB7XG4gICAgICB2YXIgZGF0YSA9IHF1YWQuZGF0YSwgcmogPSBxdWFkLnIsIHIgPSByaSArIHJqO1xuICAgICAgaWYgKGRhdGEpIHtcbiAgICAgICAgaWYgKGRhdGEuaW5kZXggPiBub2RlLmluZGV4KSB7XG4gICAgICAgICAgdmFyIHggPSB4aSAtIGRhdGEueCAtIGRhdGEudngsXG4gICAgICAgICAgICAgIHkgPSB5aSAtIGRhdGEueSAtIGRhdGEudnksXG4gICAgICAgICAgICAgIGwgPSB4ICogeCArIHkgKiB5O1xuICAgICAgICAgIGlmIChsIDwgciAqIHIpIHtcbiAgICAgICAgICAgIGlmICh4ID09PSAwKSB4ID0gamlnZ2xlKHJhbmRvbSksIGwgKz0geCAqIHg7XG4gICAgICAgICAgICBpZiAoeSA9PT0gMCkgeSA9IGppZ2dsZShyYW5kb20pLCBsICs9IHkgKiB5O1xuICAgICAgICAgICAgbCA9IChyIC0gKGwgPSBNYXRoLnNxcnQobCkpKSAvIGwgKiBzdHJlbmd0aDtcbiAgICAgICAgICAgIG5vZGUudnggKz0gKHggKj0gbCkgKiAociA9IChyaiAqPSByaikgLyAocmkyICsgcmopKTtcbiAgICAgICAgICAgIG5vZGUudnkgKz0gKHkgKj0gbCkgKiByO1xuICAgICAgICAgICAgZGF0YS52eCAtPSB4ICogKHIgPSAxIC0gcik7XG4gICAgICAgICAgICBkYXRhLnZ5IC09IHkgKiByO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICByZXR1cm4geDAgPiB4aSArIHIgfHwgeDEgPCB4aSAtIHIgfHwgeTAgPiB5aSArIHIgfHwgeTEgPCB5aSAtIHI7XG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gcHJlcGFyZShxdWFkKSB7XG4gICAgaWYgKHF1YWQuZGF0YSkgcmV0dXJuIHF1YWQuciA9IHJhZGlpW3F1YWQuZGF0YS5pbmRleF07XG4gICAgZm9yICh2YXIgaSA9IHF1YWQuciA9IDA7IGkgPCA0OyArK2kpIHtcbiAgICAgIGlmIChxdWFkW2ldICYmIHF1YWRbaV0uciA+IHF1YWQucikge1xuICAgICAgICBxdWFkLnIgPSBxdWFkW2ldLnI7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gaW5pdGlhbGl6ZSgpIHtcbiAgICBpZiAoIW5vZGVzKSByZXR1cm47XG4gICAgdmFyIGksIG4gPSBub2Rlcy5sZW5ndGgsIG5vZGU7XG4gICAgcmFkaWkgPSBuZXcgQXJyYXkobik7XG4gICAgZm9yIChpID0gMDsgaSA8IG47ICsraSkgbm9kZSA9IG5vZGVzW2ldLCByYWRpaVtub2RlLmluZGV4XSA9ICtyYWRpdXMobm9kZSwgaSwgbm9kZXMpO1xuICB9XG5cbiAgZm9yY2UuaW5pdGlhbGl6ZSA9IGZ1bmN0aW9uKF9ub2RlcywgX3JhbmRvbSkge1xuICAgIG5vZGVzID0gX25vZGVzO1xuICAgIHJhbmRvbSA9IF9yYW5kb207XG4gICAgaW5pdGlhbGl6ZSgpO1xuICB9O1xuXG4gIGZvcmNlLml0ZXJhdGlvbnMgPSBmdW5jdGlvbihfKSB7XG4gICAgcmV0dXJuIGFyZ3VtZW50cy5sZW5ndGggPyAoaXRlcmF0aW9ucyA9ICtfLCBmb3JjZSkgOiBpdGVyYXRpb25zO1xuICB9O1xuXG4gIGZvcmNlLnN0cmVuZ3RoID0gZnVuY3Rpb24oXykge1xuICAgIHJldHVybiBhcmd1bWVudHMubGVuZ3RoID8gKHN0cmVuZ3RoID0gK18sIGZvcmNlKSA6IHN0cmVuZ3RoO1xuICB9O1xuXG4gIGZvcmNlLnJhZGl1cyA9IGZ1bmN0aW9uKF8pIHtcbiAgICByZXR1cm4gYXJndW1lbnRzLmxlbmd0aCA/IChyYWRpdXMgPSB0eXBlb2YgXyA9PT0gXCJmdW5jdGlvblwiID8gXyA6IGNvbnN0YW50KCtfKSwgaW5pdGlhbGl6ZSgpLCBmb3JjZSkgOiByYWRpdXM7XG4gIH07XG5cbiAgcmV0dXJuIGZvcmNlO1xufVxuXG5mdW5jdGlvbiBpbmRleChkKSB7XG4gIHJldHVybiBkLmluZGV4O1xufVxuXG5mdW5jdGlvbiBmaW5kKG5vZGVCeUlkLCBub2RlSWQpIHtcbiAgdmFyIG5vZGUgPSBub2RlQnlJZC5nZXQobm9kZUlkKTtcbiAgaWYgKCFub2RlKSB0aHJvdyBuZXcgRXJyb3IoXCJub2RlIG5vdCBmb3VuZDogXCIgKyBub2RlSWQpO1xuICByZXR1cm4gbm9kZTtcbn1cblxuZnVuY3Rpb24gbGluayhsaW5rcykge1xuICB2YXIgaWQgPSBpbmRleCxcbiAgICAgIHN0cmVuZ3RoID0gZGVmYXVsdFN0cmVuZ3RoLFxuICAgICAgc3RyZW5ndGhzLFxuICAgICAgZGlzdGFuY2UgPSBjb25zdGFudCgzMCksXG4gICAgICBkaXN0YW5jZXMsXG4gICAgICBub2RlcyxcbiAgICAgIGNvdW50LFxuICAgICAgYmlhcyxcbiAgICAgIHJhbmRvbSxcbiAgICAgIGl0ZXJhdGlvbnMgPSAxO1xuXG4gIGlmIChsaW5rcyA9PSBudWxsKSBsaW5rcyA9IFtdO1xuXG4gIGZ1bmN0aW9uIGRlZmF1bHRTdHJlbmd0aChsaW5rKSB7XG4gICAgcmV0dXJuIDEgLyBNYXRoLm1pbihjb3VudFtsaW5rLnNvdXJjZS5pbmRleF0sIGNvdW50W2xpbmsudGFyZ2V0LmluZGV4XSk7XG4gIH1cblxuICBmdW5jdGlvbiBmb3JjZShhbHBoYSkge1xuICAgIGZvciAodmFyIGsgPSAwLCBuID0gbGlua3MubGVuZ3RoOyBrIDwgaXRlcmF0aW9uczsgKytrKSB7XG4gICAgICBmb3IgKHZhciBpID0gMCwgbGluaywgc291cmNlLCB0YXJnZXQsIHgsIHksIGwsIGI7IGkgPCBuOyArK2kpIHtcbiAgICAgICAgbGluayA9IGxpbmtzW2ldLCBzb3VyY2UgPSBsaW5rLnNvdXJjZSwgdGFyZ2V0ID0gbGluay50YXJnZXQ7XG4gICAgICAgIHggPSB0YXJnZXQueCArIHRhcmdldC52eCAtIHNvdXJjZS54IC0gc291cmNlLnZ4IHx8IGppZ2dsZShyYW5kb20pO1xuICAgICAgICB5ID0gdGFyZ2V0LnkgKyB0YXJnZXQudnkgLSBzb3VyY2UueSAtIHNvdXJjZS52eSB8fCBqaWdnbGUocmFuZG9tKTtcbiAgICAgICAgbCA9IE1hdGguc3FydCh4ICogeCArIHkgKiB5KTtcbiAgICAgICAgbCA9IChsIC0gZGlzdGFuY2VzW2ldKSAvIGwgKiBhbHBoYSAqIHN0cmVuZ3Roc1tpXTtcbiAgICAgICAgeCAqPSBsLCB5ICo9IGw7XG4gICAgICAgIHRhcmdldC52eCAtPSB4ICogKGIgPSBiaWFzW2ldKTtcbiAgICAgICAgdGFyZ2V0LnZ5IC09IHkgKiBiO1xuICAgICAgICBzb3VyY2UudnggKz0geCAqIChiID0gMSAtIGIpO1xuICAgICAgICBzb3VyY2UudnkgKz0geSAqIGI7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gaW5pdGlhbGl6ZSgpIHtcbiAgICBpZiAoIW5vZGVzKSByZXR1cm47XG5cbiAgICB2YXIgaSxcbiAgICAgICAgbiA9IG5vZGVzLmxlbmd0aCxcbiAgICAgICAgbSA9IGxpbmtzLmxlbmd0aCxcbiAgICAgICAgbm9kZUJ5SWQgPSBuZXcgTWFwKG5vZGVzLm1hcCgoZCwgaSkgPT4gW2lkKGQsIGksIG5vZGVzKSwgZF0pKSxcbiAgICAgICAgbGluaztcblxuICAgIGZvciAoaSA9IDAsIGNvdW50ID0gbmV3IEFycmF5KG4pOyBpIDwgbTsgKytpKSB7XG4gICAgICBsaW5rID0gbGlua3NbaV0sIGxpbmsuaW5kZXggPSBpO1xuICAgICAgaWYgKHR5cGVvZiBsaW5rLnNvdXJjZSAhPT0gXCJvYmplY3RcIikgbGluay5zb3VyY2UgPSBmaW5kKG5vZGVCeUlkLCBsaW5rLnNvdXJjZSk7XG4gICAgICBpZiAodHlwZW9mIGxpbmsudGFyZ2V0ICE9PSBcIm9iamVjdFwiKSBsaW5rLnRhcmdldCA9IGZpbmQobm9kZUJ5SWQsIGxpbmsudGFyZ2V0KTtcbiAgICAgIGNvdW50W2xpbmsuc291cmNlLmluZGV4XSA9IChjb3VudFtsaW5rLnNvdXJjZS5pbmRleF0gfHwgMCkgKyAxO1xuICAgICAgY291bnRbbGluay50YXJnZXQuaW5kZXhdID0gKGNvdW50W2xpbmsudGFyZ2V0LmluZGV4XSB8fCAwKSArIDE7XG4gICAgfVxuXG4gICAgZm9yIChpID0gMCwgYmlhcyA9IG5ldyBBcnJheShtKTsgaSA8IG07ICsraSkge1xuICAgICAgbGluayA9IGxpbmtzW2ldLCBiaWFzW2ldID0gY291bnRbbGluay5zb3VyY2UuaW5kZXhdIC8gKGNvdW50W2xpbmsuc291cmNlLmluZGV4XSArIGNvdW50W2xpbmsudGFyZ2V0LmluZGV4XSk7XG4gICAgfVxuXG4gICAgc3RyZW5ndGhzID0gbmV3IEFycmF5KG0pLCBpbml0aWFsaXplU3RyZW5ndGgoKTtcbiAgICBkaXN0YW5jZXMgPSBuZXcgQXJyYXkobSksIGluaXRpYWxpemVEaXN0YW5jZSgpO1xuICB9XG5cbiAgZnVuY3Rpb24gaW5pdGlhbGl6ZVN0cmVuZ3RoKCkge1xuICAgIGlmICghbm9kZXMpIHJldHVybjtcblxuICAgIGZvciAodmFyIGkgPSAwLCBuID0gbGlua3MubGVuZ3RoOyBpIDwgbjsgKytpKSB7XG4gICAgICBzdHJlbmd0aHNbaV0gPSArc3RyZW5ndGgobGlua3NbaV0sIGksIGxpbmtzKTtcbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBpbml0aWFsaXplRGlzdGFuY2UoKSB7XG4gICAgaWYgKCFub2RlcykgcmV0dXJuO1xuXG4gICAgZm9yICh2YXIgaSA9IDAsIG4gPSBsaW5rcy5sZW5ndGg7IGkgPCBuOyArK2kpIHtcbiAgICAgIGRpc3RhbmNlc1tpXSA9ICtkaXN0YW5jZShsaW5rc1tpXSwgaSwgbGlua3MpO1xuICAgIH1cbiAgfVxuXG4gIGZvcmNlLmluaXRpYWxpemUgPSBmdW5jdGlvbihfbm9kZXMsIF9yYW5kb20pIHtcbiAgICBub2RlcyA9IF9ub2RlcztcbiAgICByYW5kb20gPSBfcmFuZG9tO1xuICAgIGluaXRpYWxpemUoKTtcbiAgfTtcblxuICBmb3JjZS5saW5rcyA9IGZ1bmN0aW9uKF8pIHtcbiAgICByZXR1cm4gYXJndW1lbnRzLmxlbmd0aCA/IChsaW5rcyA9IF8sIGluaXRpYWxpemUoKSwgZm9yY2UpIDogbGlua3M7XG4gIH07XG5cbiAgZm9yY2UuaWQgPSBmdW5jdGlvbihfKSB7XG4gICAgcmV0dXJuIGFyZ3VtZW50cy5sZW5ndGggPyAoaWQgPSBfLCBmb3JjZSkgOiBpZDtcbiAgfTtcblxuICBmb3JjZS5pdGVyYXRpb25zID0gZnVuY3Rpb24oXykge1xuICAgIHJldHVybiBhcmd1bWVudHMubGVuZ3RoID8gKGl0ZXJhdGlvbnMgPSArXywgZm9yY2UpIDogaXRlcmF0aW9ucztcbiAgfTtcblxuICBmb3JjZS5zdHJlbmd0aCA9IGZ1bmN0aW9uKF8pIHtcbiAgICByZXR1cm4gYXJndW1lbnRzLmxlbmd0aCA/IChzdHJlbmd0aCA9IHR5cGVvZiBfID09PSBcImZ1bmN0aW9uXCIgPyBfIDogY29uc3RhbnQoK18pLCBpbml0aWFsaXplU3RyZW5ndGgoKSwgZm9yY2UpIDogc3RyZW5ndGg7XG4gIH07XG5cbiAgZm9yY2UuZGlzdGFuY2UgPSBmdW5jdGlvbihfKSB7XG4gICAgcmV0dXJuIGFyZ3VtZW50cy5sZW5ndGggPyAoZGlzdGFuY2UgPSB0eXBlb2YgXyA9PT0gXCJmdW5jdGlvblwiID8gXyA6IGNvbnN0YW50KCtfKSwgaW5pdGlhbGl6ZURpc3RhbmNlKCksIGZvcmNlKSA6IGRpc3RhbmNlO1xuICB9O1xuXG4gIHJldHVybiBmb3JjZTtcbn1cblxuLy8gaHR0cHM6Ly9lbi53aWtpcGVkaWEub3JnL3dpa2kvTGluZWFyX2NvbmdydWVudGlhbF9nZW5lcmF0b3IjUGFyYW1ldGVyc19pbl9jb21tb25fdXNlXG5jb25zdCBhID0gMTY2NDUyNTtcbmNvbnN0IGMgPSAxMDEzOTA0MjIzO1xuY29uc3QgbSA9IDQyOTQ5NjcyOTY7IC8vIDJeMzJcblxuZnVuY3Rpb24gbGNnKCkge1xuICBsZXQgcyA9IDE7XG4gIHJldHVybiAoKSA9PiAocyA9IChhICogcyArIGMpICUgbSkgLyBtO1xufVxuXG5mdW5jdGlvbiB4JDEoZCkge1xuICByZXR1cm4gZC54O1xufVxuXG5mdW5jdGlvbiB5JDEoZCkge1xuICByZXR1cm4gZC55O1xufVxuXG52YXIgaW5pdGlhbFJhZGl1cyA9IDEwLFxuICAgIGluaXRpYWxBbmdsZSA9IE1hdGguUEkgKiAoMyAtIE1hdGguc3FydCg1KSk7XG5cbmZ1bmN0aW9uIHNpbXVsYXRpb24obm9kZXMpIHtcbiAgdmFyIHNpbXVsYXRpb24sXG4gICAgICBhbHBoYSA9IDEsXG4gICAgICBhbHBoYU1pbiA9IDAuMDAxLFxuICAgICAgYWxwaGFEZWNheSA9IDEgLSBNYXRoLnBvdyhhbHBoYU1pbiwgMSAvIDMwMCksXG4gICAgICBhbHBoYVRhcmdldCA9IDAsXG4gICAgICB2ZWxvY2l0eURlY2F5ID0gMC42LFxuICAgICAgZm9yY2VzID0gbmV3IE1hcCgpLFxuICAgICAgc3RlcHBlciA9IHRpbWVyKHN0ZXApLFxuICAgICAgZXZlbnQgPSBkaXNwYXRjaChcInRpY2tcIiwgXCJlbmRcIiksXG4gICAgICByYW5kb20gPSBsY2coKTtcblxuICBpZiAobm9kZXMgPT0gbnVsbCkgbm9kZXMgPSBbXTtcblxuICBmdW5jdGlvbiBzdGVwKCkge1xuICAgIHRpY2soKTtcbiAgICBldmVudC5jYWxsKFwidGlja1wiLCBzaW11bGF0aW9uKTtcbiAgICBpZiAoYWxwaGEgPCBhbHBoYU1pbikge1xuICAgICAgc3RlcHBlci5zdG9wKCk7XG4gICAgICBldmVudC5jYWxsKFwiZW5kXCIsIHNpbXVsYXRpb24pO1xuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIHRpY2soaXRlcmF0aW9ucykge1xuICAgIHZhciBpLCBuID0gbm9kZXMubGVuZ3RoLCBub2RlO1xuXG4gICAgaWYgKGl0ZXJhdGlvbnMgPT09IHVuZGVmaW5lZCkgaXRlcmF0aW9ucyA9IDE7XG5cbiAgICBmb3IgKHZhciBrID0gMDsgayA8IGl0ZXJhdGlvbnM7ICsraykge1xuICAgICAgYWxwaGEgKz0gKGFscGhhVGFyZ2V0IC0gYWxwaGEpICogYWxwaGFEZWNheTtcblxuICAgICAgZm9yY2VzLmZvckVhY2goZnVuY3Rpb24oZm9yY2UpIHtcbiAgICAgICAgZm9yY2UoYWxwaGEpO1xuICAgICAgfSk7XG5cbiAgICAgIGZvciAoaSA9IDA7IGkgPCBuOyArK2kpIHtcbiAgICAgICAgbm9kZSA9IG5vZGVzW2ldO1xuICAgICAgICBpZiAobm9kZS5meCA9PSBudWxsKSBub2RlLnggKz0gbm9kZS52eCAqPSB2ZWxvY2l0eURlY2F5O1xuICAgICAgICBlbHNlIG5vZGUueCA9IG5vZGUuZngsIG5vZGUudnggPSAwO1xuICAgICAgICBpZiAobm9kZS5meSA9PSBudWxsKSBub2RlLnkgKz0gbm9kZS52eSAqPSB2ZWxvY2l0eURlY2F5O1xuICAgICAgICBlbHNlIG5vZGUueSA9IG5vZGUuZnksIG5vZGUudnkgPSAwO1xuICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiBzaW11bGF0aW9uO1xuICB9XG5cbiAgZnVuY3Rpb24gaW5pdGlhbGl6ZU5vZGVzKCkge1xuICAgIGZvciAodmFyIGkgPSAwLCBuID0gbm9kZXMubGVuZ3RoLCBub2RlOyBpIDwgbjsgKytpKSB7XG4gICAgICBub2RlID0gbm9kZXNbaV0sIG5vZGUuaW5kZXggPSBpO1xuICAgICAgaWYgKG5vZGUuZnggIT0gbnVsbCkgbm9kZS54ID0gbm9kZS5meDtcbiAgICAgIGlmIChub2RlLmZ5ICE9IG51bGwpIG5vZGUueSA9IG5vZGUuZnk7XG4gICAgICBpZiAoaXNOYU4obm9kZS54KSB8fCBpc05hTihub2RlLnkpKSB7XG4gICAgICAgIHZhciByYWRpdXMgPSBpbml0aWFsUmFkaXVzICogTWF0aC5zcXJ0KDAuNSArIGkpLCBhbmdsZSA9IGkgKiBpbml0aWFsQW5nbGU7XG4gICAgICAgIG5vZGUueCA9IHJhZGl1cyAqIE1hdGguY29zKGFuZ2xlKTtcbiAgICAgICAgbm9kZS55ID0gcmFkaXVzICogTWF0aC5zaW4oYW5nbGUpO1xuICAgICAgfVxuICAgICAgaWYgKGlzTmFOKG5vZGUudngpIHx8IGlzTmFOKG5vZGUudnkpKSB7XG4gICAgICAgIG5vZGUudnggPSBub2RlLnZ5ID0gMDtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBpbml0aWFsaXplRm9yY2UoZm9yY2UpIHtcbiAgICBpZiAoZm9yY2UuaW5pdGlhbGl6ZSkgZm9yY2UuaW5pdGlhbGl6ZShub2RlcywgcmFuZG9tKTtcbiAgICByZXR1cm4gZm9yY2U7XG4gIH1cblxuICBpbml0aWFsaXplTm9kZXMoKTtcblxuICByZXR1cm4gc2ltdWxhdGlvbiA9IHtcbiAgICB0aWNrOiB0aWNrLFxuXG4gICAgcmVzdGFydDogZnVuY3Rpb24oKSB7XG4gICAgICByZXR1cm4gc3RlcHBlci5yZXN0YXJ0KHN0ZXApLCBzaW11bGF0aW9uO1xuICAgIH0sXG5cbiAgICBzdG9wOiBmdW5jdGlvbigpIHtcbiAgICAgIHJldHVybiBzdGVwcGVyLnN0b3AoKSwgc2ltdWxhdGlvbjtcbiAgICB9LFxuXG4gICAgbm9kZXM6IGZ1bmN0aW9uKF8pIHtcbiAgICAgIHJldHVybiBhcmd1bWVudHMubGVuZ3RoID8gKG5vZGVzID0gXywgaW5pdGlhbGl6ZU5vZGVzKCksIGZvcmNlcy5mb3JFYWNoKGluaXRpYWxpemVGb3JjZSksIHNpbXVsYXRpb24pIDogbm9kZXM7XG4gICAgfSxcblxuICAgIGFscGhhOiBmdW5jdGlvbihfKSB7XG4gICAgICByZXR1cm4gYXJndW1lbnRzLmxlbmd0aCA/IChhbHBoYSA9ICtfLCBzaW11bGF0aW9uKSA6IGFscGhhO1xuICAgIH0sXG5cbiAgICBhbHBoYU1pbjogZnVuY3Rpb24oXykge1xuICAgICAgcmV0dXJuIGFyZ3VtZW50cy5sZW5ndGggPyAoYWxwaGFNaW4gPSArXywgc2ltdWxhdGlvbikgOiBhbHBoYU1pbjtcbiAgICB9LFxuXG4gICAgYWxwaGFEZWNheTogZnVuY3Rpb24oXykge1xuICAgICAgcmV0dXJuIGFyZ3VtZW50cy5sZW5ndGggPyAoYWxwaGFEZWNheSA9ICtfLCBzaW11bGF0aW9uKSA6ICthbHBoYURlY2F5O1xuICAgIH0sXG5cbiAgICBhbHBoYVRhcmdldDogZnVuY3Rpb24oXykge1xuICAgICAgcmV0dXJuIGFyZ3VtZW50cy5sZW5ndGggPyAoYWxwaGFUYXJnZXQgPSArXywgc2ltdWxhdGlvbikgOiBhbHBoYVRhcmdldDtcbiAgICB9LFxuXG4gICAgdmVsb2NpdHlEZWNheTogZnVuY3Rpb24oXykge1xuICAgICAgcmV0dXJuIGFyZ3VtZW50cy5sZW5ndGggPyAodmVsb2NpdHlEZWNheSA9IDEgLSBfLCBzaW11bGF0aW9uKSA6IDEgLSB2ZWxvY2l0eURlY2F5O1xuICAgIH0sXG5cbiAgICByYW5kb21Tb3VyY2U6IGZ1bmN0aW9uKF8pIHtcbiAgICAgIHJldHVybiBhcmd1bWVudHMubGVuZ3RoID8gKHJhbmRvbSA9IF8sIGZvcmNlcy5mb3JFYWNoKGluaXRpYWxpemVGb3JjZSksIHNpbXVsYXRpb24pIDogcmFuZG9tO1xuICAgIH0sXG5cbiAgICBmb3JjZTogZnVuY3Rpb24obmFtZSwgXykge1xuICAgICAgcmV0dXJuIGFyZ3VtZW50cy5sZW5ndGggPiAxID8gKChfID09IG51bGwgPyBmb3JjZXMuZGVsZXRlKG5hbWUpIDogZm9yY2VzLnNldChuYW1lLCBpbml0aWFsaXplRm9yY2UoXykpKSwgc2ltdWxhdGlvbikgOiBmb3JjZXMuZ2V0KG5hbWUpO1xuICAgIH0sXG5cbiAgICBmaW5kOiBmdW5jdGlvbih4LCB5LCByYWRpdXMpIHtcbiAgICAgIHZhciBpID0gMCxcbiAgICAgICAgICBuID0gbm9kZXMubGVuZ3RoLFxuICAgICAgICAgIGR4LFxuICAgICAgICAgIGR5LFxuICAgICAgICAgIGQyLFxuICAgICAgICAgIG5vZGUsXG4gICAgICAgICAgY2xvc2VzdDtcblxuICAgICAgaWYgKHJhZGl1cyA9PSBudWxsKSByYWRpdXMgPSBJbmZpbml0eTtcbiAgICAgIGVsc2UgcmFkaXVzICo9IHJhZGl1cztcblxuICAgICAgZm9yIChpID0gMDsgaSA8IG47ICsraSkge1xuICAgICAgICBub2RlID0gbm9kZXNbaV07XG4gICAgICAgIGR4ID0geCAtIG5vZGUueDtcbiAgICAgICAgZHkgPSB5IC0gbm9kZS55O1xuICAgICAgICBkMiA9IGR4ICogZHggKyBkeSAqIGR5O1xuICAgICAgICBpZiAoZDIgPCByYWRpdXMpIGNsb3Nlc3QgPSBub2RlLCByYWRpdXMgPSBkMjtcbiAgICAgIH1cblxuICAgICAgcmV0dXJuIGNsb3Nlc3Q7XG4gICAgfSxcblxuICAgIG9uOiBmdW5jdGlvbihuYW1lLCBfKSB7XG4gICAgICByZXR1cm4gYXJndW1lbnRzLmxlbmd0aCA+IDEgPyAoZXZlbnQub24obmFtZSwgXyksIHNpbXVsYXRpb24pIDogZXZlbnQub24obmFtZSk7XG4gICAgfVxuICB9O1xufVxuXG5mdW5jdGlvbiBtYW55Qm9keSgpIHtcbiAgdmFyIG5vZGVzLFxuICAgICAgbm9kZSxcbiAgICAgIHJhbmRvbSxcbiAgICAgIGFscGhhLFxuICAgICAgc3RyZW5ndGggPSBjb25zdGFudCgtMzApLFxuICAgICAgc3RyZW5ndGhzLFxuICAgICAgZGlzdGFuY2VNaW4yID0gMSxcbiAgICAgIGRpc3RhbmNlTWF4MiA9IEluZmluaXR5LFxuICAgICAgdGhldGEyID0gMC44MTtcblxuICBmdW5jdGlvbiBmb3JjZShfKSB7XG4gICAgdmFyIGksIG4gPSBub2Rlcy5sZW5ndGgsIHRyZWUgPSBxdWFkdHJlZShub2RlcywgeCQxLCB5JDEpLnZpc2l0QWZ0ZXIoYWNjdW11bGF0ZSk7XG4gICAgZm9yIChhbHBoYSA9IF8sIGkgPSAwOyBpIDwgbjsgKytpKSBub2RlID0gbm9kZXNbaV0sIHRyZWUudmlzaXQoYXBwbHkpO1xuICB9XG5cbiAgZnVuY3Rpb24gaW5pdGlhbGl6ZSgpIHtcbiAgICBpZiAoIW5vZGVzKSByZXR1cm47XG4gICAgdmFyIGksIG4gPSBub2Rlcy5sZW5ndGgsIG5vZGU7XG4gICAgc3RyZW5ndGhzID0gbmV3IEFycmF5KG4pO1xuICAgIGZvciAoaSA9IDA7IGkgPCBuOyArK2kpIG5vZGUgPSBub2Rlc1tpXSwgc3RyZW5ndGhzW25vZGUuaW5kZXhdID0gK3N0cmVuZ3RoKG5vZGUsIGksIG5vZGVzKTtcbiAgfVxuXG4gIGZ1bmN0aW9uIGFjY3VtdWxhdGUocXVhZCkge1xuICAgIHZhciBzdHJlbmd0aCA9IDAsIHEsIGMsIHdlaWdodCA9IDAsIHgsIHksIGk7XG5cbiAgICAvLyBGb3IgaW50ZXJuYWwgbm9kZXMsIGFjY3VtdWxhdGUgZm9yY2VzIGZyb20gY2hpbGQgcXVhZHJhbnRzLlxuICAgIGlmIChxdWFkLmxlbmd0aCkge1xuICAgICAgZm9yICh4ID0geSA9IGkgPSAwOyBpIDwgNDsgKytpKSB7XG4gICAgICAgIGlmICgocSA9IHF1YWRbaV0pICYmIChjID0gTWF0aC5hYnMocS52YWx1ZSkpKSB7XG4gICAgICAgICAgc3RyZW5ndGggKz0gcS52YWx1ZSwgd2VpZ2h0ICs9IGMsIHggKz0gYyAqIHEueCwgeSArPSBjICogcS55O1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBxdWFkLnggPSB4IC8gd2VpZ2h0O1xuICAgICAgcXVhZC55ID0geSAvIHdlaWdodDtcbiAgICB9XG5cbiAgICAvLyBGb3IgbGVhZiBub2RlcywgYWNjdW11bGF0ZSBmb3JjZXMgZnJvbSBjb2luY2lkZW50IHF1YWRyYW50cy5cbiAgICBlbHNlIHtcbiAgICAgIHEgPSBxdWFkO1xuICAgICAgcS54ID0gcS5kYXRhLng7XG4gICAgICBxLnkgPSBxLmRhdGEueTtcbiAgICAgIGRvIHN0cmVuZ3RoICs9IHN0cmVuZ3Roc1txLmRhdGEuaW5kZXhdO1xuICAgICAgd2hpbGUgKHEgPSBxLm5leHQpO1xuICAgIH1cblxuICAgIHF1YWQudmFsdWUgPSBzdHJlbmd0aDtcbiAgfVxuXG4gIGZ1bmN0aW9uIGFwcGx5KHF1YWQsIHgxLCBfLCB4Mikge1xuICAgIGlmICghcXVhZC52YWx1ZSkgcmV0dXJuIHRydWU7XG5cbiAgICB2YXIgeCA9IHF1YWQueCAtIG5vZGUueCxcbiAgICAgICAgeSA9IHF1YWQueSAtIG5vZGUueSxcbiAgICAgICAgdyA9IHgyIC0geDEsXG4gICAgICAgIGwgPSB4ICogeCArIHkgKiB5O1xuXG4gICAgLy8gQXBwbHkgdGhlIEJhcm5lcy1IdXQgYXBwcm94aW1hdGlvbiBpZiBwb3NzaWJsZS5cbiAgICAvLyBMaW1pdCBmb3JjZXMgZm9yIHZlcnkgY2xvc2Ugbm9kZXM7IHJhbmRvbWl6ZSBkaXJlY3Rpb24gaWYgY29pbmNpZGVudC5cbiAgICBpZiAodyAqIHcgLyB0aGV0YTIgPCBsKSB7XG4gICAgICBpZiAobCA8IGRpc3RhbmNlTWF4Mikge1xuICAgICAgICBpZiAoeCA9PT0gMCkgeCA9IGppZ2dsZShyYW5kb20pLCBsICs9IHggKiB4O1xuICAgICAgICBpZiAoeSA9PT0gMCkgeSA9IGppZ2dsZShyYW5kb20pLCBsICs9IHkgKiB5O1xuICAgICAgICBpZiAobCA8IGRpc3RhbmNlTWluMikgbCA9IE1hdGguc3FydChkaXN0YW5jZU1pbjIgKiBsKTtcbiAgICAgICAgbm9kZS52eCArPSB4ICogcXVhZC52YWx1ZSAqIGFscGhhIC8gbDtcbiAgICAgICAgbm9kZS52eSArPSB5ICogcXVhZC52YWx1ZSAqIGFscGhhIC8gbDtcbiAgICAgIH1cbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cblxuICAgIC8vIE90aGVyd2lzZSwgcHJvY2VzcyBwb2ludHMgZGlyZWN0bHkuXG4gICAgZWxzZSBpZiAocXVhZC5sZW5ndGggfHwgbCA+PSBkaXN0YW5jZU1heDIpIHJldHVybjtcblxuICAgIC8vIExpbWl0IGZvcmNlcyBmb3IgdmVyeSBjbG9zZSBub2RlczsgcmFuZG9taXplIGRpcmVjdGlvbiBpZiBjb2luY2lkZW50LlxuICAgIGlmIChxdWFkLmRhdGEgIT09IG5vZGUgfHwgcXVhZC5uZXh0KSB7XG4gICAgICBpZiAoeCA9PT0gMCkgeCA9IGppZ2dsZShyYW5kb20pLCBsICs9IHggKiB4O1xuICAgICAgaWYgKHkgPT09IDApIHkgPSBqaWdnbGUocmFuZG9tKSwgbCArPSB5ICogeTtcbiAgICAgIGlmIChsIDwgZGlzdGFuY2VNaW4yKSBsID0gTWF0aC5zcXJ0KGRpc3RhbmNlTWluMiAqIGwpO1xuICAgIH1cblxuICAgIGRvIGlmIChxdWFkLmRhdGEgIT09IG5vZGUpIHtcbiAgICAgIHcgPSBzdHJlbmd0aHNbcXVhZC5kYXRhLmluZGV4XSAqIGFscGhhIC8gbDtcbiAgICAgIG5vZGUudnggKz0geCAqIHc7XG4gICAgICBub2RlLnZ5ICs9IHkgKiB3O1xuICAgIH0gd2hpbGUgKHF1YWQgPSBxdWFkLm5leHQpO1xuICB9XG5cbiAgZm9yY2UuaW5pdGlhbGl6ZSA9IGZ1bmN0aW9uKF9ub2RlcywgX3JhbmRvbSkge1xuICAgIG5vZGVzID0gX25vZGVzO1xuICAgIHJhbmRvbSA9IF9yYW5kb207XG4gICAgaW5pdGlhbGl6ZSgpO1xuICB9O1xuXG4gIGZvcmNlLnN0cmVuZ3RoID0gZnVuY3Rpb24oXykge1xuICAgIHJldHVybiBhcmd1bWVudHMubGVuZ3RoID8gKHN0cmVuZ3RoID0gdHlwZW9mIF8gPT09IFwiZnVuY3Rpb25cIiA/IF8gOiBjb25zdGFudCgrXyksIGluaXRpYWxpemUoKSwgZm9yY2UpIDogc3RyZW5ndGg7XG4gIH07XG5cbiAgZm9yY2UuZGlzdGFuY2VNaW4gPSBmdW5jdGlvbihfKSB7XG4gICAgcmV0dXJuIGFyZ3VtZW50cy5sZW5ndGggPyAoZGlzdGFuY2VNaW4yID0gXyAqIF8sIGZvcmNlKSA6IE1hdGguc3FydChkaXN0YW5jZU1pbjIpO1xuICB9O1xuXG4gIGZvcmNlLmRpc3RhbmNlTWF4ID0gZnVuY3Rpb24oXykge1xuICAgIHJldHVybiBhcmd1bWVudHMubGVuZ3RoID8gKGRpc3RhbmNlTWF4MiA9IF8gKiBfLCBmb3JjZSkgOiBNYXRoLnNxcnQoZGlzdGFuY2VNYXgyKTtcbiAgfTtcblxuICBmb3JjZS50aGV0YSA9IGZ1bmN0aW9uKF8pIHtcbiAgICByZXR1cm4gYXJndW1lbnRzLmxlbmd0aCA/ICh0aGV0YTIgPSBfICogXywgZm9yY2UpIDogTWF0aC5zcXJ0KHRoZXRhMik7XG4gIH07XG5cbiAgcmV0dXJuIGZvcmNlO1xufVxuXG5mdW5jdGlvbiByYWRpYWwocmFkaXVzLCB4LCB5KSB7XG4gIHZhciBub2RlcyxcbiAgICAgIHN0cmVuZ3RoID0gY29uc3RhbnQoMC4xKSxcbiAgICAgIHN0cmVuZ3RocyxcbiAgICAgIHJhZGl1c2VzO1xuXG4gIGlmICh0eXBlb2YgcmFkaXVzICE9PSBcImZ1bmN0aW9uXCIpIHJhZGl1cyA9IGNvbnN0YW50KCtyYWRpdXMpO1xuICBpZiAoeCA9PSBudWxsKSB4ID0gMDtcbiAgaWYgKHkgPT0gbnVsbCkgeSA9IDA7XG5cbiAgZnVuY3Rpb24gZm9yY2UoYWxwaGEpIHtcbiAgICBmb3IgKHZhciBpID0gMCwgbiA9IG5vZGVzLmxlbmd0aDsgaSA8IG47ICsraSkge1xuICAgICAgdmFyIG5vZGUgPSBub2Rlc1tpXSxcbiAgICAgICAgICBkeCA9IG5vZGUueCAtIHggfHwgMWUtNixcbiAgICAgICAgICBkeSA9IG5vZGUueSAtIHkgfHwgMWUtNixcbiAgICAgICAgICByID0gTWF0aC5zcXJ0KGR4ICogZHggKyBkeSAqIGR5KSxcbiAgICAgICAgICBrID0gKHJhZGl1c2VzW2ldIC0gcikgKiBzdHJlbmd0aHNbaV0gKiBhbHBoYSAvIHI7XG4gICAgICBub2RlLnZ4ICs9IGR4ICogaztcbiAgICAgIG5vZGUudnkgKz0gZHkgKiBrO1xuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIGluaXRpYWxpemUoKSB7XG4gICAgaWYgKCFub2RlcykgcmV0dXJuO1xuICAgIHZhciBpLCBuID0gbm9kZXMubGVuZ3RoO1xuICAgIHN0cmVuZ3RocyA9IG5ldyBBcnJheShuKTtcbiAgICByYWRpdXNlcyA9IG5ldyBBcnJheShuKTtcbiAgICBmb3IgKGkgPSAwOyBpIDwgbjsgKytpKSB7XG4gICAgICByYWRpdXNlc1tpXSA9ICtyYWRpdXMobm9kZXNbaV0sIGksIG5vZGVzKTtcbiAgICAgIHN0cmVuZ3Roc1tpXSA9IGlzTmFOKHJhZGl1c2VzW2ldKSA/IDAgOiArc3RyZW5ndGgobm9kZXNbaV0sIGksIG5vZGVzKTtcbiAgICB9XG4gIH1cblxuICBmb3JjZS5pbml0aWFsaXplID0gZnVuY3Rpb24oXykge1xuICAgIG5vZGVzID0gXywgaW5pdGlhbGl6ZSgpO1xuICB9O1xuXG4gIGZvcmNlLnN0cmVuZ3RoID0gZnVuY3Rpb24oXykge1xuICAgIHJldHVybiBhcmd1bWVudHMubGVuZ3RoID8gKHN0cmVuZ3RoID0gdHlwZW9mIF8gPT09IFwiZnVuY3Rpb25cIiA/IF8gOiBjb25zdGFudCgrXyksIGluaXRpYWxpemUoKSwgZm9yY2UpIDogc3RyZW5ndGg7XG4gIH07XG5cbiAgZm9yY2UucmFkaXVzID0gZnVuY3Rpb24oXykge1xuICAgIHJldHVybiBhcmd1bWVudHMubGVuZ3RoID8gKHJhZGl1cyA9IHR5cGVvZiBfID09PSBcImZ1bmN0aW9uXCIgPyBfIDogY29uc3RhbnQoK18pLCBpbml0aWFsaXplKCksIGZvcmNlKSA6IHJhZGl1cztcbiAgfTtcblxuICBmb3JjZS54ID0gZnVuY3Rpb24oXykge1xuICAgIHJldHVybiBhcmd1bWVudHMubGVuZ3RoID8gKHggPSArXywgZm9yY2UpIDogeDtcbiAgfTtcblxuICBmb3JjZS55ID0gZnVuY3Rpb24oXykge1xuICAgIHJldHVybiBhcmd1bWVudHMubGVuZ3RoID8gKHkgPSArXywgZm9yY2UpIDogeTtcbiAgfTtcblxuICByZXR1cm4gZm9yY2U7XG59XG5cbmZ1bmN0aW9uIHgoeCkge1xuICB2YXIgc3RyZW5ndGggPSBjb25zdGFudCgwLjEpLFxuICAgICAgbm9kZXMsXG4gICAgICBzdHJlbmd0aHMsXG4gICAgICB4ejtcblxuICBpZiAodHlwZW9mIHggIT09IFwiZnVuY3Rpb25cIikgeCA9IGNvbnN0YW50KHggPT0gbnVsbCA/IDAgOiAreCk7XG5cbiAgZnVuY3Rpb24gZm9yY2UoYWxwaGEpIHtcbiAgICBmb3IgKHZhciBpID0gMCwgbiA9IG5vZGVzLmxlbmd0aCwgbm9kZTsgaSA8IG47ICsraSkge1xuICAgICAgbm9kZSA9IG5vZGVzW2ldLCBub2RlLnZ4ICs9ICh4eltpXSAtIG5vZGUueCkgKiBzdHJlbmd0aHNbaV0gKiBhbHBoYTtcbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBpbml0aWFsaXplKCkge1xuICAgIGlmICghbm9kZXMpIHJldHVybjtcbiAgICB2YXIgaSwgbiA9IG5vZGVzLmxlbmd0aDtcbiAgICBzdHJlbmd0aHMgPSBuZXcgQXJyYXkobik7XG4gICAgeHogPSBuZXcgQXJyYXkobik7XG4gICAgZm9yIChpID0gMDsgaSA8IG47ICsraSkge1xuICAgICAgc3RyZW5ndGhzW2ldID0gaXNOYU4oeHpbaV0gPSAreChub2Rlc1tpXSwgaSwgbm9kZXMpKSA/IDAgOiArc3RyZW5ndGgobm9kZXNbaV0sIGksIG5vZGVzKTtcbiAgICB9XG4gIH1cblxuICBmb3JjZS5pbml0aWFsaXplID0gZnVuY3Rpb24oXykge1xuICAgIG5vZGVzID0gXztcbiAgICBpbml0aWFsaXplKCk7XG4gIH07XG5cbiAgZm9yY2Uuc3RyZW5ndGggPSBmdW5jdGlvbihfKSB7XG4gICAgcmV0dXJuIGFyZ3VtZW50cy5sZW5ndGggPyAoc3RyZW5ndGggPSB0eXBlb2YgXyA9PT0gXCJmdW5jdGlvblwiID8gXyA6IGNvbnN0YW50KCtfKSwgaW5pdGlhbGl6ZSgpLCBmb3JjZSkgOiBzdHJlbmd0aDtcbiAgfTtcblxuICBmb3JjZS54ID0gZnVuY3Rpb24oXykge1xuICAgIHJldHVybiBhcmd1bWVudHMubGVuZ3RoID8gKHggPSB0eXBlb2YgXyA9PT0gXCJmdW5jdGlvblwiID8gXyA6IGNvbnN0YW50KCtfKSwgaW5pdGlhbGl6ZSgpLCBmb3JjZSkgOiB4O1xuICB9O1xuXG4gIHJldHVybiBmb3JjZTtcbn1cblxuZnVuY3Rpb24geSh5KSB7XG4gIHZhciBzdHJlbmd0aCA9IGNvbnN0YW50KDAuMSksXG4gICAgICBub2RlcyxcbiAgICAgIHN0cmVuZ3RocyxcbiAgICAgIHl6O1xuXG4gIGlmICh0eXBlb2YgeSAhPT0gXCJmdW5jdGlvblwiKSB5ID0gY29uc3RhbnQoeSA9PSBudWxsID8gMCA6ICt5KTtcblxuICBmdW5jdGlvbiBmb3JjZShhbHBoYSkge1xuICAgIGZvciAodmFyIGkgPSAwLCBuID0gbm9kZXMubGVuZ3RoLCBub2RlOyBpIDwgbjsgKytpKSB7XG4gICAgICBub2RlID0gbm9kZXNbaV0sIG5vZGUudnkgKz0gKHl6W2ldIC0gbm9kZS55KSAqIHN0cmVuZ3Roc1tpXSAqIGFscGhhO1xuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIGluaXRpYWxpemUoKSB7XG4gICAgaWYgKCFub2RlcykgcmV0dXJuO1xuICAgIHZhciBpLCBuID0gbm9kZXMubGVuZ3RoO1xuICAgIHN0cmVuZ3RocyA9IG5ldyBBcnJheShuKTtcbiAgICB5eiA9IG5ldyBBcnJheShuKTtcbiAgICBmb3IgKGkgPSAwOyBpIDwgbjsgKytpKSB7XG4gICAgICBzdHJlbmd0aHNbaV0gPSBpc05hTih5eltpXSA9ICt5KG5vZGVzW2ldLCBpLCBub2RlcykpID8gMCA6ICtzdHJlbmd0aChub2Rlc1tpXSwgaSwgbm9kZXMpO1xuICAgIH1cbiAgfVxuXG4gIGZvcmNlLmluaXRpYWxpemUgPSBmdW5jdGlvbihfKSB7XG4gICAgbm9kZXMgPSBfO1xuICAgIGluaXRpYWxpemUoKTtcbiAgfTtcblxuICBmb3JjZS5zdHJlbmd0aCA9IGZ1bmN0aW9uKF8pIHtcbiAgICByZXR1cm4gYXJndW1lbnRzLmxlbmd0aCA/IChzdHJlbmd0aCA9IHR5cGVvZiBfID09PSBcImZ1bmN0aW9uXCIgPyBfIDogY29uc3RhbnQoK18pLCBpbml0aWFsaXplKCksIGZvcmNlKSA6IHN0cmVuZ3RoO1xuICB9O1xuXG4gIGZvcmNlLnkgPSBmdW5jdGlvbihfKSB7XG4gICAgcmV0dXJuIGFyZ3VtZW50cy5sZW5ndGggPyAoeSA9IHR5cGVvZiBfID09PSBcImZ1bmN0aW9uXCIgPyBfIDogY29uc3RhbnQoK18pLCBpbml0aWFsaXplKCksIGZvcmNlKSA6IHk7XG4gIH07XG5cbiAgcmV0dXJuIGZvcmNlO1xufVxuXG5leHBvcnQgeyBjZW50ZXIgYXMgZm9yY2VDZW50ZXIsIGNvbGxpZGUgYXMgZm9yY2VDb2xsaWRlLCBsaW5rIGFzIGZvcmNlTGluaywgbWFueUJvZHkgYXMgZm9yY2VNYW55Qm9keSwgcmFkaWFsIGFzIGZvcmNlUmFkaWFsLCBzaW11bGF0aW9uIGFzIGZvcmNlU2ltdWxhdGlvbiwgeCBhcyBmb3JjZVgsIHkgYXMgZm9yY2VZIH07XG4iLCAiLy8gV2hlcmUgdGhlIGRvdHMgZ28uIEEgbGF5b3V0IHNldHRsZXMgb25jZTsgYWZ0ZXIgdGhhdCBvbmx5IG5ldyBkb3RzLCBhbmQgd2hhdCBpcyBuZWFyIHRoZW0sIG1vdmUuXG5pbXBvcnQgeyBmb3JjZUNvbGxpZGUsIGZvcmNlTGluaywgZm9yY2VNYW55Qm9keSwgZm9yY2VTaW11bGF0aW9uLCBmb3JjZVgsIGZvcmNlWSwgdHlwZSBTaW11bGF0aW9uTm9kZURhdHVtIH0gZnJvbSAnZDMtZm9yY2UnO1xuaW1wb3J0IHsgbmVpZ2hib3VycywgdHlwZSBHcmFwaCB9IGZyb20gJy4vZ3JhcGgnO1xuXG5leHBvcnQgdHlwZSBQb2ludCA9IFt4OiBudW1iZXIsIHk6IG51bWJlcl07XG5leHBvcnQgdHlwZSBQbGFjZXMgPSBNYXA8c3RyaW5nLCBQb2ludD47XG5cbmludGVyZmFjZSBOb2RlIGV4dGVuZHMgU2ltdWxhdGlvbk5vZGVEYXR1bSB7XG4gIHI6IG51bWJlcjtcbn1cblxuLyoqIEhvdyBsb25nIHRoZSB3aW5kb3cgd2FpdHMgZm9yIHRoZSBsYXlvdXQgYXQgYSB0aW1lLCBpbiBtcy4gKi9cbmNvbnN0IFNMSUNFX01TID0gODtcbmV4cG9ydCBjb25zdCBUSUNLUyA9IDMwMDtcbi8qKiBXaXRoIHRoaXMgc2hhcmUgb2YgdGhlIGRvdHMgbmV3LCB0aGVyZSBpcyBubyBzaGFwZSB0byBrZWVwLiAqL1xuY29uc3QgTU9TVExZX05FVyA9IDAuNDtcbi8qKiBBIGRvdCB0aGlzIGNsb3NlIHRvIGEgbmV3IG9uZSBtYXkgbW92ZSBhc2lkZSBmb3IgaXQuICovXG5jb25zdCBORUFSID0gOTA7XG5cbi8qKiBSYWRpdXMgb2YgYSBkb3QgaW4gdGhlIG1hcCdzIG93biB1bml0cywgd2hpY2ggYXJlIHBpeGVscyBhdCB6b29tIDEuICovXG5leHBvcnQgY29uc3QgcmFkaXVzID0gKGQ6IHsga2luZDogc3RyaW5nOyBiaWc6IGJvb2xlYW4gfSk6IG51bWJlciA9PiAoZC5iaWcgPyAxMiA6IGQua2luZCA9PT0gJ3RpY2tldCcgPyA3IDogNSk7XG5cbmNvbnN0IGJyZWF0aGUgPSAoKTogUHJvbWlzZTx2b2lkPiA9PiBuZXcgUHJvbWlzZSgocikgPT4gc2V0VGltZW91dChyLCAwKSk7XG5cbi8qKiBUaGUgZG90cyBpbiBhbiBvcmRlciB0aGF0IGtlZXBzIGpvaW5lZCBvbmVzIHRvZ2V0aGVyLCBzbyB0aGUgbGF5b3V0IHN0YXJ0cyBsZXNzIHRhbmdsZWQuICovXG5mdW5jdGlvbiB3YWxrKG5lYXI6IG51bWJlcltdW10pOiBudW1iZXJbXSB7XG4gIGNvbnN0IG9yZGVyOiBudW1iZXJbXSA9IFtdO1xuICBjb25zdCBzZWVuID0gbmV3IFNldDxudW1iZXI+KCk7XG4gIGNvbnN0IHN0YXJ0cyA9IG5lYXIubWFwKChfLCBpKSA9PiBpKS5zb3J0KChhLCBiKSA9PiBuZWFyW2JdIS5sZW5ndGggLSBuZWFyW2FdIS5sZW5ndGggfHwgYSAtIGIpO1xuICBmb3IgKGNvbnN0IHMgb2Ygc3RhcnRzKSB7XG4gICAgaWYgKHNlZW4uaGFzKHMpKSBjb250aW51ZTtcbiAgICBzZWVuLmFkZChzKTtcbiAgICBjb25zdCBmcm9tID0gb3JkZXIucHVzaChzKSAtIDE7XG4gICAgZm9yIChsZXQgaSA9IGZyb207IGkgPCBvcmRlci5sZW5ndGg7IGkrKykgZm9yIChjb25zdCBuIG9mIG5lYXJbb3JkZXJbaV0hXSEpIGlmICghc2Vlbi5oYXMobikpIHNlZW4uYWRkKG4pICYmIG9yZGVyLnB1c2gobik7XG4gIH1cbiAgcmV0dXJuIG9yZGVyO1xufVxuXG4vKipcbiAqIEEgcGxhY2UgZm9yIGV2ZXJ5IGRvdCBvZiBgZ2AuIGBiZWZvcmVgIGhvbGRzIHRoZSBwbGFjZXMgZnJvbSBsYXN0IHRpbWU6IHRob3NlIHN0YXksIGJ1dCBmb3IgZG90cyByaWdodCBiZXNpZGUgYSBuZXdcbiAqIG9uZS4gSXQgd29ya3MgaW4gc2hvcnQgc2xpY2VzLCBzbyB0aGUgd2luZG93IG5ldmVyIGZyZWV6ZXMuIE51bGwgd2hlbiBgc3RvcHBlZGAgc2FpZCBzbyBoYWxmIHdheS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNldHRsZShnOiBHcmFwaCwgYmVmb3JlOiBQbGFjZXMsIHN0b3BwZWQ6ICgpID0+IGJvb2xlYW4gPSAoKSA9PiBmYWxzZSwgcGF1c2UgPSBicmVhdGhlKTogUHJvbWlzZTxQbGFjZXMgfCBudWxsPiB7XG4gIGNvbnN0IG91dDogUGxhY2VzID0gbmV3IE1hcCgpO1xuICBjb25zdCBmcmVzaCA9IGcuZG90cy5mbGF0TWFwKChkLCBpKSA9PiAoYmVmb3JlLmhhcyhkLmtleSkgPyBbXSA6IFtpXSkpO1xuICBpZiAoIWZyZXNoLmxlbmd0aCkge1xuICAgIGZvciAoY29uc3QgZCBvZiBnLmRvdHMpIG91dC5zZXQoZC5rZXksIGJlZm9yZS5nZXQoZC5rZXkpISk7XG4gICAgcmV0dXJuIG91dDtcbiAgfVxuICBjb25zdCBuZWFyID0gbmVpZ2hib3VycyhnKTtcbiAgY29uc3Qgd2hvbGUgPSBmcmVzaC5sZW5ndGggPiBnLmRvdHMubGVuZ3RoICogTU9TVExZX05FVztcbiAgY29uc3Qgbm9kZXM6IE5vZGVbXSA9IGcuZG90cy5tYXAoKGQpID0+ICh7IHI6IHJhZGl1cyhkKSB9KSk7XG4gIGlmICh3aG9sZSkge1xuICAgIHdhbGsobmVhcikuZm9yRWFjaCgoaSwgbikgPT4ge1xuICAgICAgY29uc3QgYW5nbGUgPSBuICogTWF0aC5QSSAqICgzIC0gTWF0aC5zcXJ0KDUpKTtcbiAgICAgIGNvbnN0IGZhciA9IDE0ICogTWF0aC5zcXJ0KDAuNSArIG4pO1xuICAgICAgT2JqZWN0LmFzc2lnbihub2Rlc1tpXSEsIHsgeDogZmFyICogTWF0aC5jb3MoYW5nbGUpLCB5OiBmYXIgKiBNYXRoLnNpbihhbmdsZSkgfSk7XG4gICAgfSk7XG4gIH0gZWxzZSBwbGFjZU5ldyhnLCBiZWZvcmUsIGZyZXNoLCBuZWFyLCBub2Rlcyk7XG5cbiAgY29uc3Qgc2ltID0gZm9yY2VTaW11bGF0aW9uKG5vZGVzKVxuICAgIC5zdG9wKClcbiAgICAuZm9yY2UoJ2NoYXJnZScsIGZvcmNlTWFueUJvZHk8Tm9kZT4oKS5zdHJlbmd0aCgobikgPT4gLTE0ICogbi5yKS5kaXN0YW5jZU1heCg2MDApKVxuICAgIC5mb3JjZSgnbGluaycsIGZvcmNlTGluazxOb2RlLCB7IHNvdXJjZTogbnVtYmVyOyB0YXJnZXQ6IG51bWJlciB9PihnLmxpbmtzLm1hcCgoW3NvdXJjZSwgdGFyZ2V0XSkgPT4gKHsgc291cmNlLCB0YXJnZXQgfSkpKS5kaXN0YW5jZSgobCkgPT4gMjYgKyAobC5zb3VyY2UgYXMgdW5rbm93biBhcyBOb2RlKS5yICsgKGwudGFyZ2V0IGFzIHVua25vd24gYXMgTm9kZSkucikpXG4gICAgLmZvcmNlKCdjb2xsaWRlJywgZm9yY2VDb2xsaWRlPE5vZGU+KChuKSA9PiBuLnIgKyAzKSlcbiAgICAuZm9yY2UoJ3gnLCBmb3JjZVg8Tm9kZT4oKS5zdHJlbmd0aCgwLjA1KSlcbiAgICAuZm9yY2UoJ3knLCBmb3JjZVk8Tm9kZT4oKS5zdHJlbmd0aCgwLjA1KSk7XG4gIGlmICghd2hvbGUpIHNpbS5hbHBoYSgwLjMpO1xuICBjb25zdCB0aWNrcyA9IHdob2xlID8gVElDS1MgOiA4MDtcbiAgbGV0IHVudGlsID0gcGVyZm9ybWFuY2Uubm93KCkgKyBTTElDRV9NUztcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCB0aWNrczsgaSsrKSB7XG4gICAgc2ltLnRpY2soKTtcbiAgICBpZiAocGVyZm9ybWFuY2Uubm93KCkgPCB1bnRpbCkgY29udGludWU7XG4gICAgYXdhaXQgcGF1c2UoKTtcbiAgICBpZiAoc3RvcHBlZCgpKSByZXR1cm4gbnVsbDtcbiAgICB1bnRpbCA9IHBlcmZvcm1hbmNlLm5vdygpICsgU0xJQ0VfTVM7XG4gIH1cbiAgZy5kb3RzLmZvckVhY2goKGQsIGkpID0+IG91dC5zZXQoZC5rZXksIFtNYXRoLnJvdW5kKG5vZGVzW2ldIS54ISksIE1hdGgucm91bmQobm9kZXNbaV0hLnkhKV0pKTtcbiAgcmV0dXJuIG91dDtcbn1cblxuLyoqIE5ldyBkb3RzIHN0YXJ0IGJlc2lkZSB3aGF0IHRoZXkgYXJlIGpvaW5lZCB0bywgYW5kIGV2ZXJ5dGhpbmcgdGhhdCBpcyBub3QgbmVhciBvbmUgaXMgcGlubmVkLiAqL1xuZnVuY3Rpb24gcGxhY2VOZXcoZzogR3JhcGgsIGJlZm9yZTogUGxhY2VzLCBmcmVzaDogbnVtYmVyW10sIG5lYXI6IG51bWJlcltdW10sIG5vZGVzOiBOb2RlW10pOiB2b2lkIHtcbiAgY29uc3QgaXNOZXcgPSBuZXcgU2V0KGZyZXNoKTtcbiAgZy5kb3RzLmZvckVhY2goKGQsIGkpID0+IHtcbiAgICBjb25zdCBwID0gYmVmb3JlLmdldChkLmtleSk7XG4gICAgaWYgKHApIE9iamVjdC5hc3NpZ24obm9kZXNbaV0hLCB7IHg6IHBbMF0sIHk6IHBbMV0sIGZ4OiBwWzBdLCBmeTogcFsxXSB9KTtcbiAgfSk7XG4gIC8vIEFnYWluIGFuZCBhZ2FpbiwgYXMgYSBuZXcgZG90IG1heSBoYW5nIG9uIGFub3RoZXIgbmV3IG9uZS5cbiAgZm9yIChsZXQgbGVmdCA9IGZyZXNoOyBsZWZ0Lmxlbmd0aDsgKSB7XG4gICAgY29uc3Qgd2FpdGluZzogbnVtYmVyW10gPSBbXTtcbiAgICBmb3IgKGNvbnN0IGkgb2YgbGVmdCkge1xuICAgICAgY29uc3QgcGxhY2VkID0gbmVhcltpXSEuZmlsdGVyKChuKSA9PiBub2Rlc1tuXSEueCAhPT0gdW5kZWZpbmVkKTtcbiAgICAgIGlmICghcGxhY2VkLmxlbmd0aCkge1xuICAgICAgICB3YWl0aW5nLnB1c2goaSk7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgY29uc3QgbWVhbiA9IChrOiAneCcgfCAneScpOiBudW1iZXIgPT4gcGxhY2VkLnJlZHVjZSgocywgbikgPT4gcyArIG5vZGVzW25dIVtrXSEsIDApIC8gcGxhY2VkLmxlbmd0aDtcbiAgICAgIE9iamVjdC5hc3NpZ24obm9kZXNbaV0hLCB7IHg6IG1lYW4oJ3gnKSArIDIwICogTWF0aC5jb3MoaSksIHk6IG1lYW4oJ3knKSArIDIwICogTWF0aC5zaW4oaSkgfSk7XG4gICAgfVxuICAgIGlmICh3YWl0aW5nLmxlbmd0aCA9PT0gbGVmdC5sZW5ndGgpIHtcbiAgICAgIC8vIEpvaW5lZCB0byBub3RoaW5nIHRoYXQgaGFzIGEgcGxhY2U6IGl0IGdvZXMgdG8gdGhlIGVkZ2UuXG4gICAgICBjb25zdCBlZGdlID0gbm9kZXMucmVkdWNlKChtLCBuKSA9PiBNYXRoLm1heChtLCBNYXRoLmh5cG90KG4ueCA/PyAwLCBuLnkgPz8gMCkpLCAwKSArIDUwO1xuICAgICAgY29uc3QgaSA9IHdhaXRpbmcuc2hpZnQoKSE7XG4gICAgICBPYmplY3QuYXNzaWduKG5vZGVzW2ldISwgeyB4OiBlZGdlICogTWF0aC5jb3MoaSksIHk6IGVkZ2UgKiBNYXRoLnNpbihpKSB9KTtcbiAgICB9XG4gICAgbGVmdCA9IHdhaXRpbmc7XG4gIH1cbiAgbm9kZXMuZm9yRWFjaCgobiwgaSkgPT4ge1xuICAgIGlmIChpc05ldy5oYXMoaSkpIHJldHVybjtcbiAgICBpZiAoZnJlc2guc29tZSgoZikgPT4gTWF0aC5oeXBvdChub2Rlc1tmXSEueCEgLSBuLnghLCBub2Rlc1tmXSEueSEgLSBuLnkhKSA8IE5FQVIpKSBuLmZ4ID0gbi5meSA9IHVuZGVmaW5lZDtcbiAgfSk7XG59XG4iLCAiLy8gUmVwbGF5OiB3aGF0IHRoZSBtYXAgbG9va2VkIGxpa2UgYXQgdGhlIGVuZCBvZiBhIGRheS5cbmltcG9ydCB0eXBlIHsgRG90LCBRdWV1ZVRpY2tldCB9IGZyb20gJy4vZ3JhcGgnO1xuXG5jb25zdCBDTE9TRUQgPSBbJ2RvbmUnLCAnZHJvcHBlZCddO1xuXG4vKiogVGhlIGVuZCBvZiBlYWNoIGxvY2FsIGRheSBmcm9tIHRoZSBmaXJzdCBkb3QncyB0byB0b2RheSdzLCBpbiBtcy4gVGhlIGxhc3Qgb25lIHN0YW5kcyBmb3Igbm93LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRheXNPZihkb3RzOiByZWFkb25seSBEb3RbXSwgbm93OiBudW1iZXIpOiBudW1iZXJbXSB7XG4gIGNvbnN0IGZpcnN0ID0gZG90cy5yZWR1Y2UoKG1pbiwgZCkgPT4gKGQuYXQgPiAwID8gTWF0aC5taW4obWluLCBkLmF0KSA6IG1pbiksIG5vdyk7XG4gIGNvbnN0IGRheSA9IG5ldyBEYXRlKGZpcnN0KTtcbiAgY29uc3Qgb3V0OiBudW1iZXJbXSA9IFtdO1xuICAvLyBCeSB0aGUgY2FsZW5kYXIsIG5vdCBieSBhZGRpbmcgMjQgaG91cnM6IGEgZGF5IG9mIGEgY2xvY2sgY2hhbmdlIGlzIGxvbmdlciBvciBzaG9ydGVyLlxuICBmb3IgKGxldCBuID0gMTsgOyBuKyspIHtcbiAgICBjb25zdCBlbmQgPSBuZXcgRGF0ZShkYXkuZ2V0RnVsbFllYXIoKSwgZGF5LmdldE1vbnRoKCksIGRheS5nZXREYXRlKCkgKyBuKS5nZXRUaW1lKCk7XG4gICAgb3V0LnB1c2goZW5kKTtcbiAgICBpZiAoZW5kID4gbm93KSByZXR1cm4gb3V0O1xuICB9XG59XG5cbi8qKiBBIHRpY2tldCdzIHN0YXR1cyBhdCBhIHRpbWUuIEEgdGlja2V0IGZyb20gYmVmb3JlIG1vdmVzIHdlcmUga2VwdCBpcyBvcGVuIHVudGlsIHRoZSBkYXkgaXQgY2xvc2VkLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHN0YXR1c0F0KHQ6IFF1ZXVlVGlja2V0LCBhdDogbnVtYmVyKTogc3RyaW5nIHtcbiAgaWYgKENMT1NFRC5pbmNsdWRlcyh0LnN0YXR1cykgJiYgRGF0ZS5wYXJzZSh0LmNsb3NlZCA/PyAnJykgPCBhdCkgcmV0dXJuIHQuc3RhdHVzO1xuICBsZXQgc3RhdHVzID0gJ2JhY2tsb2cnO1xuICBmb3IgKGNvbnN0IG0gb2YgdC5tb3ZlcyA/PyBbXSkge1xuICAgIGlmIChEYXRlLnBhcnNlKG0uYXQpID49IGF0KSBicmVhaztcbiAgICBzdGF0dXMgPSBtLnRvO1xuICB9XG4gIHJldHVybiBzdGF0dXM7XG59XG5cbi8qKiBIb3cgbG9uZyBhIGRheSBvZiB0aGUgcmVwbGF5IHN0YXlzLCBpbiBtczogYSBsb25nIHByb2plY3QgcGxheXMgZmFzdGVyLCB0byBlbmQgaW4gYWJvdXQgMTUgc2Vjb25kcy4gKi9cbmV4cG9ydCBjb25zdCBzdGVwTXMgPSAoZGF5czogbnVtYmVyKTogbnVtYmVyID0+IE1hdGgubWF4KDMwLCBNYXRoLm1pbigyMjAsIDE1MDAwIC8gTWF0aC5tYXgoMSwgZGF5cykpKTtcbiIsICIvLyBUaGUgY2FudmFzOiBpdHMgc2l6ZSwgcG9pbnRlciwgd2hlZWwgYW5kIGtleXMsIGFuZCB3aGVuIGl0IGRyYXdzLiBJdCBkcmF3cyBvbmNlIGZvciBlYWNoIGNoYW5nZSwgYW5kIGFnYWluIGFuZCBhZ2FpblxuLy8gb25seSB3aGlsZSBhIHNlc3Npb24gcHVsc2VzIGFuZCB0aGUgbWFwIGNhbiBiZSBzZWVuLlxuaW1wb3J0IHsgZGlzcGxheVRvb2x0aXAgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBDYW1lcmEsIHR5cGUgU2l6ZSB9IGZyb20gJy4vY2FtZXJhJztcbmltcG9ydCB7IGhpdCwgcGFpbnQsIHBhaW50UHVsc2UsIHJlYWRQYWxldHRlLCB3b3JraW5nLCB0eXBlIFBhbGV0dGUsIHR5cGUgU2NlbmUgfSBmcm9tICcuL3BhaW50JztcbmltcG9ydCB0eXBlIHsgUG9pbnQgfSBmcm9tICcuL2xheW91dCc7XG5cbi8qKiBBIHB1bHNlIGlzIHNsb3csIHNvIGl0IGRvZXMgbm90IG5lZWQgZXZlcnkgZnJhbWUuICovXG5jb25zdCBQVUxTRV9FVkVSWV9NUyA9IDQ1O1xuLyoqIEEgcG9pbnRlciB0aGF0IG1vdmVkIGxlc3MgdGhhbiB0aGlzIHdhcyBhIGNsaWNrLiAqL1xuY29uc3QgQ0xJQ0tfUFggPSA0O1xuXG5leHBvcnQgY2xhc3MgU3RhZ2Uge1xuICByZWFkb25seSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIGNhbSA9IG5ldyBDYW1lcmEoKTtcbiAgcHJpdmF0ZSBzaXplOiBTaXplID0geyB3OiAwLCBoOiAwIH07XG4gIHByaXZhdGUgc2NlbmU6IFNjZW5lIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcGFsZXR0ZTogUGFsZXR0ZSB8IG51bGwgPSBudWxsO1xuICAvKiogVGhlIG1hcCB3aXRob3V0IGl0cyBwdWxzZXMsIHNvIGEgcHVsc2UgcmVkcmF3cyBvbmx5IGl0c2VsZi4gKi9cbiAgcHJpdmF0ZSBzdGlsbDogSFRNTENhbnZhc0VsZW1lbnQ7XG4gIC8qKiBVbnRpbCB5b3UgcGFuIG9yIHpvb20sIHRoZSBtYXAga2VlcHMgaXRzZWxmIGZpdHRlZCB0byB0aGUgdGFiLiAqL1xuICBwcml2YXRlIGZpdHRlZCA9IHRydWU7XG4gIHByaXZhdGUgZnJhbWUgPSAwO1xuICBwcml2YXRlIHRpbWVyID0gMDtcbiAgcHJpdmF0ZSBob3ZlcmVkID0gLTE7XG4gIHByaXZhdGUgYW5jaG9yOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzdG9wczogKCgpID0+IHZvaWQpW10gPSBbXTtcblxuICBjb25zdHJ1Y3RvcihwYXJlbnQ6IEhUTUxFbGVtZW50LCBwcml2YXRlIG9uUGljazogKGk6IG51bWJlcikgPT4gdm9pZCkge1xuICAgIHRoaXMuY2FudmFzID0gcGFyZW50LmNyZWF0ZUVsKCdjYW52YXMnLCB7IGNsczogJ3Byb2plY3QtbWFwLWNhbnZhcycsIGF0dHI6IHsgdGFiaW5kZXg6ICcwJywgcm9sZTogJ2ltZycgfSB9KTtcbiAgICB0aGlzLnN0aWxsID0gcGFyZW50Lm93bmVyRG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnY2FudmFzJyk7XG4gICAgLy8gV2hhdCBhIGRvdCdzIHRvb2x0aXAgaGFuZ3Mgb24sIGFzIGEgZG90IGlzIG5vIGVsZW1lbnQuXG4gICAgdGhpcy5hbmNob3IgPSBwYXJlbnQuY3JlYXRlRGl2KHsgY2xzOiAncHJvamVjdC1tYXAtYW5jaG9yJyB9KTtcbiAgICBjb25zdCBzZWVuID0gbmV3IFJlc2l6ZU9ic2VydmVyKCgpID0+IHRoaXMubWVhc3VyZSgpKTtcbiAgICBzZWVuLm9ic2VydmUodGhpcy5jYW52YXMpO1xuICAgIGNvbnN0IGRvYyA9IHBhcmVudC5vd25lckRvY3VtZW50O1xuICAgIGNvbnN0IGJhY2sgPSAoKTogdm9pZCA9PiB0aGlzLmRyYXcoKTtcbiAgICBkb2MuYWRkRXZlbnRMaXN0ZW5lcigndmlzaWJpbGl0eWNoYW5nZScsIGJhY2spO1xuICAgIHRoaXMuc3RvcHMucHVzaCgoKSA9PiBzZWVuLmRpc2Nvbm5lY3QoKSwgKCkgPT4gZG9jLnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3Zpc2liaWxpdHljaGFuZ2UnLCBiYWNrKSk7XG4gICAgdGhpcy5saXN0ZW4oKTtcbiAgfVxuXG4gIGRlc3Ryb3koKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBzdG9wIG9mIHRoaXMuc3RvcHMpIHN0b3AoKTtcbiAgICB0aGlzLmhvdmVyKC0xKTtcbiAgICB0aGlzLndpbi5jYW5jZWxBbmltYXRpb25GcmFtZSh0aGlzLmZyYW1lKTtcbiAgICB0aGlzLndpbi5jbGVhclRpbWVvdXQodGhpcy50aW1lcik7XG4gICAgdGhpcy5zY2VuZSA9IG51bGw7XG4gIH1cblxuICBzaG93KHNjZW5lOiBTY2VuZSB8IG51bGwpOiB2b2lkIHtcbiAgICBjb25zdCBmaXJzdCA9ICF0aGlzLnNjZW5lO1xuICAgIHRoaXMuc2NlbmUgPSBzY2VuZTtcbiAgICB0aGlzLmhvdmVyKC0xKTtcbiAgICBpZiAoZmlyc3QgfHwgdGhpcy5maXR0ZWQpIHRoaXMuZml0Tm93KCk7XG4gICAgdGhpcy5kcmF3KCk7XG4gIH1cblxuICAvKiogUmVhZHMgdGhlIHRoZW1lJ3MgY29sb3VycyBhZ2Fpbi4gKi9cbiAgcmVzdHlsZSgpOiB2b2lkIHtcbiAgICB0aGlzLnBhbGV0dGUgPSBudWxsO1xuICAgIHRoaXMuZHJhdygpO1xuICB9XG5cbiAgZml0KCk6IHZvaWQge1xuICAgIHRoaXMuZml0dGVkID0gdHJ1ZTtcbiAgICB0aGlzLmZpdE5vdygpO1xuICAgIHRoaXMuZHJhdygpO1xuICB9XG5cbiAgLyoqIFRoZSBjYW52YXMncyBvd24gd2luZG93LCB3aGljaCBpcyBhbm90aGVyIG9uZSBpbiBhIHBvcG91dC4gKi9cbiAgcHJpdmF0ZSBnZXQgd2luKCk6IFdpbmRvdyB7XG4gICAgcmV0dXJuIHRoaXMuY2FudmFzLm93bmVyRG9jdW1lbnQuZGVmYXVsdFZpZXcgPz8gd2luZG93O1xuICB9XG5cbiAgcHJpdmF0ZSBnZXQgdmlzaWJsZSgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5zaXplLncgPiAwICYmIHRoaXMuY2FudmFzLmlzQ29ubmVjdGVkICYmIHRoaXMuY2FudmFzLm9mZnNldFBhcmVudCAhPT0gbnVsbCAmJiB0aGlzLmNhbnZhcy5vd25lckRvY3VtZW50LnZpc2liaWxpdHlTdGF0ZSAhPT0gJ2hpZGRlbic7XG4gIH1cblxuICBwcml2YXRlIG1lYXN1cmUoKTogdm9pZCB7XG4gICAgdGhpcy5zaXplID0geyB3OiB0aGlzLmNhbnZhcy5jbGllbnRXaWR0aCwgaDogdGhpcy5jYW52YXMuY2xpZW50SGVpZ2h0IH07XG4gICAgaWYgKCF0aGlzLnNpemUudyB8fCAhdGhpcy5zaXplLmgpIHJldHVybjtcbiAgICAvLyBBIG1vdmUgdG8gYSBzaWRlIHBhbmVsIG9yIGFub3RoZXIgd2luZG93IGNoYW5nZXMgd2hhdCBpcyBiZWhpbmQgdGhlIG1hcC5cbiAgICB0aGlzLnBhbGV0dGUgPSBudWxsO1xuICAgIGlmICh0aGlzLmZpdHRlZCkgdGhpcy5maXROb3coKTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgfVxuXG4gIHByaXZhdGUgZml0Tm93KCk6IHZvaWQge1xuICAgIC8vIFRvIGV2ZXJ5IGRvdCwgaGlkZGVuIG9uZXMgdG9vLCBzbyBoaWRpbmcgYSBraW5kIG9yIGEgcmVwbGF5IGRvZXMgbm90IG1vdmUgdGhlIG1hcC5cbiAgICBpZiAodGhpcy5zY2VuZSAmJiB0aGlzLnNpemUudykgdGhpcy5jYW0uZml0KHRoaXMuc2NlbmUucGxhY2VzLCB0aGlzLnNpemUpO1xuICB9XG5cbiAgLyoqIERyYXdzIGluIHRoZSBuZXh0IGZyYW1lLCBvbmNlIGhvd2V2ZXIgb2Z0ZW4gaXQgaXMgYXNrZWQuICovXG4gIGRyYXcoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZnJhbWUpIHJldHVybjtcbiAgICB0aGlzLmZyYW1lID0gdGhpcy53aW4ucmVxdWVzdEFuaW1hdGlvbkZyYW1lKCgpID0+IHtcbiAgICAgIHRoaXMuZnJhbWUgPSAwO1xuICAgICAgdGhpcy5kcmF3Tm93KCk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdOb3coKTogdm9pZCB7XG4gICAgdGhpcy53aW4uY2xlYXJUaW1lb3V0KHRoaXMudGltZXIpO1xuICAgIGlmICghdGhpcy52aXNpYmxlKSByZXR1cm47XG4gICAgY29uc3QgcmF0aW8gPSB0aGlzLndpbi5kZXZpY2VQaXhlbFJhdGlvIHx8IDE7XG4gICAgZm9yIChjb25zdCBjIG9mIFt0aGlzLmNhbnZhcywgdGhpcy5zdGlsbF0pIHtcbiAgICAgIGNvbnN0IFt3LCBoXSA9IFtNYXRoLnJvdW5kKHRoaXMuc2l6ZS53ICogcmF0aW8pLCBNYXRoLnJvdW5kKHRoaXMuc2l6ZS5oICogcmF0aW8pXTtcbiAgICAgIGlmIChjLndpZHRoICE9PSB3KSBjLndpZHRoID0gdztcbiAgICAgIGlmIChjLmhlaWdodCAhPT0gaCkgYy5oZWlnaHQgPSBoO1xuICAgIH1cbiAgICBjb25zdCBjdHggPSB0aGlzLnN0aWxsLmdldENvbnRleHQoJzJkJykhO1xuICAgIGN0eC5zZXRUcmFuc2Zvcm0ocmF0aW8sIDAsIDAsIHJhdGlvLCAwLCAwKTtcbiAgICB0aGlzLnBhbGV0dGUgPz89IHJlYWRQYWxldHRlKHRoaXMuY2FudmFzKTtcbiAgICBpZiAodGhpcy5zY2VuZSkgcGFpbnQoY3R4LCB0aGlzLnNpemUsIHRoaXMuY2FtLCB0aGlzLnBhbGV0dGUsIHRoaXMuc2NlbmUpO1xuICAgIGVsc2UgY3R4LmNsZWFyUmVjdCgwLCAwLCB0aGlzLnNpemUudywgdGhpcy5zaXplLmgpO1xuICAgIHRoaXMucHVsc2UocmF0aW8pO1xuICB9XG5cbiAgcHJpdmF0ZSBwdWxzZShyYXRpbzogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jYW52YXMuZ2V0Q29udGV4dCgnMmQnKSE7XG4gICAgY3R4LnNldFRyYW5zZm9ybSgxLCAwLCAwLCAxLCAwLCAwKTtcbiAgICBjdHguY2xlYXJSZWN0KDAsIDAsIHRoaXMuY2FudmFzLndpZHRoLCB0aGlzLmNhbnZhcy5oZWlnaHQpO1xuICAgIGN0eC5kcmF3SW1hZ2UodGhpcy5zdGlsbCwgMCwgMCk7XG4gICAgY29uc3QgeyBzY2VuZSwgcGFsZXR0ZSB9ID0gdGhpcztcbiAgICBpZiAoIXNjZW5lIHx8ICFwYWxldHRlIHx8ICF3b3JraW5nKHNjZW5lKS5sZW5ndGgpIHJldHVybjtcbiAgICBjb25zdCBjYWxtID0gdGhpcy53aW4ubWF0Y2hNZWRpYSgnKHByZWZlcnMtcmVkdWNlZC1tb3Rpb246IHJlZHVjZSknKS5tYXRjaGVzO1xuICAgIGN0eC5zZXRUcmFuc2Zvcm0ocmF0aW8sIDAsIDAsIHJhdGlvLCAwLCAwKTtcbiAgICBwYWludFB1bHNlKGN0eCwgdGhpcy5jYW0sIHBhbGV0dGUsIHNjZW5lLCBjYWxtID8gbnVsbCA6IHBlcmZvcm1hbmNlLm5vdygpKTtcbiAgICBpZiAoY2FsbSkgcmV0dXJuO1xuICAgIC8vIEEgaGlkZGVuIHRhYiBzdG9wcyBoZXJlOyBpdHMgc2l6ZSBvciB0aGUgd2luZG93J3MgdmlzaWJpbGl0eSBzdGFydHMgaXQgYWdhaW4uXG4gICAgdGhpcy50aW1lciA9IHRoaXMud2luLnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHRoaXMudmlzaWJsZSkgdGhpcy5wdWxzZShyYXRpbyk7XG4gICAgfSwgUFVMU0VfRVZFUllfTVMpO1xuICB9XG5cbiAgcHJpdmF0ZSBhdChlOiBNb3VzZUV2ZW50KTogUG9pbnQge1xuICAgIGNvbnN0IHIgPSB0aGlzLmNhbnZhcy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICByZXR1cm4gW2UuY2xpZW50WCAtIHIubGVmdCwgZS5jbGllbnRZIC0gci50b3BdO1xuICB9XG5cbiAgcHJpdmF0ZSBtb3ZlZChjaGFuZ2U6ICgpID0+IHZvaWQpOiB2b2lkIHtcbiAgICB0aGlzLmZpdHRlZCA9IGZhbHNlO1xuICAgIHRoaXMuaG92ZXIoLTEpO1xuICAgIGNoYW5nZSgpO1xuICAgIHRoaXMuZHJhdygpO1xuICB9XG5cbiAgcHJpdmF0ZSBsaXN0ZW4oKTogdm9pZCB7XG4gICAgY29uc3QgeyBjYW52YXMsIGNhbSB9ID0gdGhpcztcbiAgICBsZXQgZnJvbTogUG9pbnQgfCBudWxsID0gbnVsbDtcbiAgICBsZXQgZHJhZ2dpbmcgPSBmYWxzZTtcbiAgICBjYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKGUuYnV0dG9uICE9PSAwKSByZXR1cm47XG4gICAgICBmcm9tID0gW2UuY2xpZW50WCwgZS5jbGllbnRZXTtcbiAgICAgIGRyYWdnaW5nID0gZmFsc2U7XG4gICAgICBjYW52YXMuc2V0UG9pbnRlckNhcHR1cmUoZS5wb2ludGVySWQpO1xuICAgIH0pO1xuICAgIGNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XG4gICAgICBpZiAoIWZyb20pIHJldHVybiB0aGlzLmhvdmVyKHRoaXMuc2NlbmUgPyBoaXQoY2FtLCB0aGlzLnNjZW5lLCB0aGlzLmF0KGUpKSA6IC0xKTtcbiAgICAgIGNvbnN0IFtkeCwgZHldID0gW2UuY2xpZW50WCAtIGZyb21bMF0sIGUuY2xpZW50WSAtIGZyb21bMV1dO1xuICAgICAgaWYgKCFkcmFnZ2luZyAmJiBNYXRoLmh5cG90KGR4LCBkeSkgPCBDTElDS19QWCkgcmV0dXJuO1xuICAgICAgZHJhZ2dpbmcgPSB0cnVlO1xuICAgICAgZnJvbSA9IFtlLmNsaWVudFgsIGUuY2xpZW50WV07XG4gICAgICB0aGlzLm1vdmVkKCgpID0+IGNhbS5wYW4oZHgsIGR5KSk7XG4gICAgICBjYW52YXMudG9nZ2xlQ2xhc3MoJ2lzLWRyYWdnaW5nJywgdHJ1ZSk7XG4gICAgfSk7XG4gICAgY29uc3QgZW5kID0gKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4ge1xuICAgICAgaWYgKGZyb20gJiYgIWRyYWdnaW5nICYmIGUudHlwZSA9PT0gJ3BvaW50ZXJ1cCcgJiYgdGhpcy5zY2VuZSkgdGhpcy5vblBpY2soaGl0KGNhbSwgdGhpcy5zY2VuZSwgdGhpcy5hdChlKSkpO1xuICAgICAgZnJvbSA9IG51bGw7XG4gICAgICBjYW52YXMudG9nZ2xlQ2xhc3MoJ2lzLWRyYWdnaW5nJywgZmFsc2UpO1xuICAgIH07XG4gICAgY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIGVuZCk7XG4gICAgY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCBlbmQpO1xuICAgIGNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybGVhdmUnLCAoKSA9PiB0aGlzLmhvdmVyKC0xKSk7XG4gICAgY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgICAnd2hlZWwnLFxuICAgICAgKGUpID0+IHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICBjb25zdCBsaW5lcyA9IGUuZGVsdGFNb2RlID09PSAxID8gMTYgOiAxO1xuICAgICAgICAvLyBBIHBpbmNoIGNvbWVzIGFzIGEgd2hlZWwgd2l0aCBDdHJsLCBpbiBzbWFsbGVyIHN0ZXBzLlxuICAgICAgICBjb25zdCBzdGVwID0gTWF0aC5tYXgoLTEyMCwgTWF0aC5taW4oMTIwLCBlLmRlbHRhWSAqIGxpbmVzKSkgKiAoZS5jdHJsS2V5ID8gMC4wMSA6IDAuMDAyKTtcbiAgICAgICAgaWYgKHN0ZXApIHRoaXMubW92ZWQoKCkgPT4gY2FtLnpvb21BdCh0aGlzLmF0KGUpLCBNYXRoLmV4cCgtc3RlcCkpKTtcbiAgICAgIH0sXG4gICAgICB7IHBhc3NpdmU6IGZhbHNlIH0sXG4gICAgKTtcbiAgICBjYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAoZS5tZXRhS2V5IHx8IGUuY3RybEtleSB8fCBlLmFsdEtleSkgcmV0dXJuO1xuICAgICAgY29uc3QgbWlkZGxlOiBQb2ludCA9IFt0aGlzLnNpemUudyAvIDIsIHRoaXMuc2l6ZS5oIC8gMl07XG4gICAgICBjb25zdCBrZXlzOiBSZWNvcmQ8c3RyaW5nLCAoKSA9PiB2b2lkPiA9IHtcbiAgICAgICAgQXJyb3dMZWZ0OiAoKSA9PiB0aGlzLm1vdmVkKCgpID0+IGNhbS5wYW4oNDAsIDApKSxcbiAgICAgICAgQXJyb3dSaWdodDogKCkgPT4gdGhpcy5tb3ZlZCgoKSA9PiBjYW0ucGFuKC00MCwgMCkpLFxuICAgICAgICBBcnJvd1VwOiAoKSA9PiB0aGlzLm1vdmVkKCgpID0+IGNhbS5wYW4oMCwgNDApKSxcbiAgICAgICAgQXJyb3dEb3duOiAoKSA9PiB0aGlzLm1vdmVkKCgpID0+IGNhbS5wYW4oMCwgLTQwKSksXG4gICAgICAgICcrJzogKCkgPT4gdGhpcy5tb3ZlZCgoKSA9PiBjYW0uem9vbUF0KG1pZGRsZSwgMS4yNSkpLFxuICAgICAgICAnPSc6ICgpID0+IHRoaXMubW92ZWQoKCkgPT4gY2FtLnpvb21BdChtaWRkbGUsIDEuMjUpKSxcbiAgICAgICAgJy0nOiAoKSA9PiB0aGlzLm1vdmVkKCgpID0+IGNhbS56b29tQXQobWlkZGxlLCAwLjgpKSxcbiAgICAgICAgJzAnOiAoKSA9PiB0aGlzLmZpdCgpLFxuICAgICAgICBFc2NhcGU6ICgpID0+IHRoaXMub25QaWNrKC0xKSxcbiAgICAgIH07XG4gICAgICBjb25zdCBydW4gPSBrZXlzW2Uua2V5XTtcbiAgICAgIGlmICghcnVuKSByZXR1cm47XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICBydW4oKTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgaG92ZXIoaTogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKGkgPT09IHRoaXMuaG92ZXJlZCkgcmV0dXJuO1xuICAgIHRoaXMuaG92ZXJlZCA9IGk7XG4gICAgdGhpcy5jYW52YXMudG9nZ2xlQ2xhc3MoJ2lzLW92ZXInLCBpID49IDApO1xuICAgIHRoaXMuYW5jaG9yLmRpc3BhdGNoRXZlbnQobmV3IE1vdXNlRXZlbnQoJ21vdXNlbGVhdmUnKSk7XG4gICAgY29uc3QgcyA9IHRoaXMuc2NlbmU7XG4gICAgaWYgKGkgPCAwIHx8ICFzKSByZXR1cm47XG4gICAgY29uc3QgW3gsIHldID0gdGhpcy5jYW0udG9TY3JlZW4ocy5wbGFjZXNbaV0hKTtcbiAgICB0aGlzLmFuY2hvci5zdHlsZS5sZWZ0ID0gYCR7eH1weGA7XG4gICAgdGhpcy5hbmNob3Iuc3R5bGUudG9wID0gYCR7eX1weGA7XG4gICAgZGlzcGxheVRvb2x0aXAodGhpcy5hbmNob3IsIHMuZ3JhcGguZG90c1tpXSEudGl0bGUsIHsgZ2FwOiAxNCB9KTtcbiAgfVxufVxuIiwgIi8vIFBhbiBhbmQgem9vbTogZnJvbSB0aGUgbWFwJ3MgdW5pdHMgdG8gcGl4ZWxzIG9mIHRoZSBjYW52YXMuXG5pbXBvcnQgdHlwZSB7IFBvaW50IH0gZnJvbSAnLi9sYXlvdXQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFNpemUge1xuICB3OiBudW1iZXI7XG4gIGg6IG51bWJlcjtcbn1cblxuY29uc3QgTUlOID0gMC4wNTtcbmNvbnN0IE1BWCA9IDU7XG4vKiogRml0dGluZyBhIGZldyBkb3RzIGRvZXMgbm90IGJsb3cgdGhlbSB1cC4gKi9cbmNvbnN0IEZJVF9NQVggPSAxLjQ7XG5jb25zdCBNQVJHSU4gPSAzNjtcblxuZXhwb3J0IGNsYXNzIENhbWVyYSB7XG4gIHggPSAwO1xuICB5ID0gMDtcbiAgem9vbSA9IDE7XG5cbiAgdG9TY3JlZW4oW3gsIHldOiBQb2ludCk6IFBvaW50IHtcbiAgICByZXR1cm4gW3ggKiB0aGlzLnpvb20gKyB0aGlzLngsIHkgKiB0aGlzLnpvb20gKyB0aGlzLnldO1xuICB9XG5cbiAgLyoqIERvdHMgZ3JvdyBzbG93ZXIgdGhhbiB0aGUgbWFwIGRvZXMsIGFuZCBzdGF5IGJpZyBlbm91Z2ggdG8gc2VlIGFuZCBjbGljay4gKi9cbiAgZG90KHJhZGl1czogbnVtYmVyKTogbnVtYmVyIHtcbiAgICByZXR1cm4gTWF0aC5tYXgocmFkaXVzID4gNiA/IDIuNSA6IDIsIHJhZGl1cyAqIE1hdGgubWluKDEuOCwgTWF0aC5zcXJ0KHRoaXMuem9vbSksIHRoaXMuem9vbSAqIDEuNikpO1xuICB9XG5cbiAgcGFuKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnggKz0gZHg7XG4gICAgdGhpcy55ICs9IGR5O1xuICB9XG5cbiAgem9vbUF0KGF0OiBQb2ludCwgYnk6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHpvb20gPSBNYXRoLm1heChNSU4sIE1hdGgubWluKE1BWCwgdGhpcy56b29tICogYnkpKTtcbiAgICBjb25zdCBrID0gem9vbSAvIHRoaXMuem9vbTtcbiAgICB0aGlzLnggPSBhdFswXSAtIChhdFswXSAtIHRoaXMueCkgKiBrO1xuICAgIHRoaXMueSA9IGF0WzFdIC0gKGF0WzFdIC0gdGhpcy55KSAqIGs7XG4gICAgdGhpcy56b29tID0gem9vbTtcbiAgfVxuXG4gIGZpdChwb2ludHM6IHJlYWRvbmx5IFBvaW50W10sIHNpemU6IFNpemUpOiB2b2lkIHtcbiAgICBpZiAoIXBvaW50cy5sZW5ndGgpIHJldHVybjtcbiAgICBjb25zdCBzcGFuID0gKGs6IDAgfCAxKTogW251bWJlciwgbnVtYmVyXSA9PiBwb2ludHMucmVkdWNlPFtudW1iZXIsIG51bWJlcl0+KChbbG8sIGhpXSwgcCkgPT4gW01hdGgubWluKGxvLCBwW2tdKSwgTWF0aC5tYXgoaGksIHBba10pXSwgW0luZmluaXR5LCAtSW5maW5pdHldKTtcbiAgICBjb25zdCBbbGVmdCwgcmlnaHRdID0gc3BhbigwKTtcbiAgICBjb25zdCBbdG9wLCBib3R0b21dID0gc3BhbigxKTtcbiAgICBjb25zdCByb29tID0gKHB4OiBudW1iZXIsIHVuaXRzOiBudW1iZXIpOiBudW1iZXIgPT4gTWF0aC5tYXgoMSwgcHggLSAyICogTUFSR0lOKSAvIE1hdGgubWF4KDEsIHVuaXRzKTtcbiAgICB0aGlzLnpvb20gPSBNYXRoLm1heChNSU4sIE1hdGgubWluKEZJVF9NQVgsIHJvb20oc2l6ZS53LCByaWdodCAtIGxlZnQpLCByb29tKHNpemUuaCwgYm90dG9tIC0gdG9wKSkpO1xuICAgIHRoaXMueCA9IHNpemUudyAvIDIgLSAoKGxlZnQgKyByaWdodCkgLyAyKSAqIHRoaXMuem9vbTtcbiAgICB0aGlzLnkgPSBzaXplLmggLyAyIC0gKCh0b3AgKyBib3R0b20pIC8gMikgKiB0aGlzLnpvb207XG4gIH1cbn1cbiIsICIvLyBEcmF3cyB0aGUgbWFwIG9uIGl0cyBjYW52YXMsIGluIHRoZSB0aGVtZSdzIGNvbG91cnMuXG5pbXBvcnQgdHlwZSB7IEFnZW50U3RhdHVzIH0gZnJvbSAnLi9ydW5uaW5nJztcbmltcG9ydCB0eXBlIHsgQ2FtZXJhLCBTaXplIH0gZnJvbSAnLi9jYW1lcmEnO1xuaW1wb3J0IHR5cGUgeyBEb3QsIEdyYXBoIH0gZnJvbSAnLi9ncmFwaCc7XG5pbXBvcnQgeyByYWRpdXMsIHR5cGUgUG9pbnQgfSBmcm9tICcuL2xheW91dCc7XG5cbmNvbnN0IENPTE9VUlMgPSB7XG4gIGRvbmU6ICctLWNvbG9yLWdyZWVuJyxcbiAgd29ya2luZzogJy0tY29sb3ItYmx1ZScsXG4gIG5lZWRzOiAnLS1jb2xvci1vcmFuZ2UnLFxuICBiYWNrbG9nOiAnLS10ZXh0LWZhaW50JyxcbiAgbXV0ZWQ6ICctLXRleHQtbXV0ZWQnLFxuICB0ZXh0OiAnLS10ZXh0LW5vcm1hbCcsXG4gIGxpbmU6ICctLXRleHQtZmFpbnQnLFxufSBhcyBjb25zdDtcblxuZXhwb3J0IHR5cGUgUGFsZXR0ZSA9IFJlY29yZDxrZXlvZiB0eXBlb2YgQ09MT1VSUyB8ICdiYWNrJywgc3RyaW5nPiAmIHsgZm9udDogc3RyaW5nOyBmb250UHg6IG51bWJlciB9O1xuXG4vKiogVGhlIHRoZW1lJ3MgY29sb3VycyBhcyBwbGFpbiBvbmVzOiBhIGNhbnZhcyBjYW5ub3QgcmVhZCBhIENTUyB2YXJpYWJsZSwgb3IgdGhlIGBjYWxjKClgIGEgdGhlbWUgbWF5IGhhdmUgaW4gaXQuICovXG5leHBvcnQgZnVuY3Rpb24gcmVhZFBhbGV0dGUoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCk6IFBhbGV0dGUge1xuICBjb25zdCB2aWV3ID0gY2FudmFzLm93bmVyRG9jdW1lbnQuZGVmYXVsdFZpZXchO1xuICBjb25zdCBwcm9iZSA9IGNhbnZhcy5wYXJlbnRFbGVtZW50IS5jcmVhdGVEaXYoKTtcbiAgY29uc3QgY29sb3VyID0gKG5hbWU6IHN0cmluZyk6IHN0cmluZyA9PiB7XG4gICAgcHJvYmUuc3R5bGUuY29sb3IgPSBgdmFyKCR7bmFtZX0pYDtcbiAgICByZXR1cm4gdmlldy5nZXRDb21wdXRlZFN0eWxlKHByb2JlKS5jb2xvcjtcbiAgfTtcbiAgY29uc3QgY29sb3VycyA9IE9iamVjdC5mcm9tRW50cmllcyhPYmplY3QuZW50cmllcyhDT0xPVVJTKS5tYXAoKFtrLCBuYW1lXSkgPT4gW2ssIGNvbG91cihuYW1lKV0pKSBhcyBSZWNvcmQ8a2V5b2YgdHlwZW9mIENPTE9VUlMsIHN0cmluZz47XG4gIHByb2JlLnJlbW92ZSgpO1xuICBjb25zdCBzdHlsZSA9IHZpZXcuZ2V0Q29tcHV0ZWRTdHlsZShjYW52YXMpO1xuICByZXR1cm4ge1xuICAgIC4uLmNvbG91cnMsXG4gICAgLy8gVGhlIG1hcCBsaWVzIG9uIHdoYXRldmVyIGlzIGJlaGluZCBpdDogYSB0YWIgYW5kIGEgc2lkZSBwYW5lbCBkaWZmZXIuXG4gICAgYmFjazogYmVoaW5kKGNhbnZhcywgdmlldyksXG4gICAgZm9udFB4OiBwYXJzZUZsb2F0KHN0eWxlLmZvbnRTaXplKSB8fCAxMixcbiAgICBmb250OiBgJHtzdHlsZS5mb250V2VpZ2h0fSAke3N0eWxlLmZvbnRTaXplfSAke3N0eWxlLmZvbnRGYW1pbHl9YCxcbiAgfTtcbn1cblxuZnVuY3Rpb24gYmVoaW5kKGZyb206IEhUTUxFbGVtZW50LCB2aWV3OiBXaW5kb3cpOiBzdHJpbmcge1xuICBmb3IgKGxldCBlbDogSFRNTEVsZW1lbnQgfCBudWxsID0gZnJvbTsgZWw7IGVsID0gZWwucGFyZW50RWxlbWVudCkge1xuICAgIGNvbnN0IGMgPSB2aWV3LmdldENvbXB1dGVkU3R5bGUoZWwpLmJhY2tncm91bmRDb2xvcjtcbiAgICBpZiAoYyAmJiBjICE9PSAndHJhbnNwYXJlbnQnICYmICEvLFxccyowXFwpJHxcXC9cXHMqMFxcKSQvLnRlc3QoYykpIHJldHVybiBjO1xuICB9XG4gIHJldHVybiAnQ2FudmFzJztcbn1cblxuLyoqIEEgdGlja2V0J3MgY29sb3VyLCBieSBpdHMgc3RhdHVzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHRvbmVPZihzdGF0dXM6IHN0cmluZyk6ICdkb25lJyB8ICd3b3JraW5nJyB8ICduZWVkcycgfCAnYmFja2xvZycge1xuICBpZiAoc3RhdHVzID09PSAnZG9uZScpIHJldHVybiAnZG9uZSc7XG4gIGlmIChzdGF0dXMgPT09ICdyZXZpZXcnKSByZXR1cm4gJ25lZWRzJztcbiAgcmV0dXJuIFsncHJlcGFyaW5nJywgJ2RvaW5nJywgJ3Rlc3RpbmcnXS5pbmNsdWRlcyhzdGF0dXMpID8gJ3dvcmtpbmcnIDogJ2JhY2tsb2cnO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFNjZW5lIHtcbiAgZ3JhcGg6IEdyYXBoO1xuICBwbGFjZXM6IHJlYWRvbmx5IFBvaW50W107XG4gIC8qKiBXaGV0aGVyIGVhY2ggZG90IGlzIG9uIHRoZSBtYXAgbm93LiAqL1xuICBzaG93bjogcmVhZG9ubHkgYm9vbGVhbltdO1xuICAvKiogRWFjaCB0aWNrZXQncyBzdGF0dXMgbm93LCBvciBvbiB0aGUgZGF5IG9mIHRoZSByZXBsYXkuICovXG4gIHN0YXR1cyhkOiBEb3QpOiBzdHJpbmc7XG4gIC8qKiBIb3cgYSBzZXNzaW9uIHN0YW5kcy4gVW5kZWZpbmVkIHdoaWxlIHJlcGxheWluZy4gKi9cbiAgbGl2ZShkOiBEb3QpOiBBZ2VudFN0YXR1cyB8IHVuZGVmaW5lZDtcbiAgLyoqIFRoZSBwaWNrZWQgZG90IGFuZCB0aGUgb25lcyBpdCBpcyBqb2luZWQgdG87IHRoZSBvdGhlcnMgYXJlIGRpbW1lZC4gKi9cbiAgbGl0OiBSZWFkb25seVNldDxudW1iZXI+IHwgbnVsbDtcbiAgcGljazogbnVtYmVyO1xuICAvKiogQSBuYXJyb3cgcGFuZSBuYW1lcyBhbiBpbml0aWF0aXZlIGJ5IGl0cyBpZCBvbmx5LiAqL1xuICBuYXJyb3c6IGJvb2xlYW47XG59XG5cbmNvbnN0IERJTSA9IDAuMTI7XG5jb25zdCBMSU5FID0gMC41O1xuY29uc3QgTEFCRUxfTUFYID0gMzI7XG4vKiogV2l0aCBtb3JlIGluaXRpYXRpdmVzIHRoYW4gdGhpcyBpbiB2aWV3LCBlYWNoIGlzIG5hbWVkIGJ5IGl0cyBpZCBvbmx5LCB1bnRpbCB5b3Ugem9vbSBpbi4gKi9cbmNvbnN0IE5BTUVTX01BWCA9IDE0O1xuXG5leHBvcnQgZnVuY3Rpb24gcGFpbnQoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHNpemU6IFNpemUsIGNhbTogQ2FtZXJhLCBwOiBQYWxldHRlLCBzOiBTY2VuZSk6IHZvaWQge1xuICBjdHguY2xlYXJSZWN0KDAsIDAsIHNpemUudywgc2l6ZS5oKTtcbiAgY29uc3QgYXQgPSBzLnBsYWNlcy5tYXAoKHEpID0+IGNhbS50b1NjcmVlbihxKSk7XG4gIGNvbnN0IHsgZG90cywgbGlua3MgfSA9IHMuZ3JhcGg7XG4gIGNvbnN0IGluVmlldyA9IChbeCwgeV06IFBvaW50LCByOiBudW1iZXIpOiBib29sZWFuID0+IHggPiAtciAmJiB5ID4gLXIgJiYgeCA8IHNpemUudyArIHIgJiYgeSA8IHNpemUuaCArIHI7XG5cbiAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDAuNSwgTWF0aC5taW4oMS4yLCBjYW0uem9vbSAqIDEuNikpO1xuICBmb3IgKGNvbnN0IGJyaWdodCBvZiBzLmxpdCA/IFtmYWxzZSwgdHJ1ZV0gOiBbdHJ1ZV0pIHtcbiAgICBjdHguZ2xvYmFsQWxwaGEgPSAhYnJpZ2h0ID8gRElNICogTElORSA6IHMubGl0ID8gMSA6IExJTkU7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gcy5saXQgJiYgYnJpZ2h0ID8gcC5tdXRlZCA6IHAubGluZTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgZm9yIChjb25zdCBbYSwgYl0gb2YgbGlua3MpIHtcbiAgICAgIGlmICghcy5zaG93blthXSB8fCAhcy5zaG93bltiXSB8fCAocy5saXQgJiYgKGEgPT09IHMucGljayB8fCBiID09PSBzLnBpY2spICE9PSBicmlnaHQpKSBjb250aW51ZTtcbiAgICAgIGN0eC5tb3ZlVG8oLi4uYXRbYV0hKTtcbiAgICAgIGN0eC5saW5lVG8oLi4uYXRbYl0hKTtcbiAgICB9XG4gICAgY3R4LnN0cm9rZSgpO1xuICB9XG5cbiAgZG90cy5mb3JFYWNoKChkLCBpKSA9PiB7XG4gICAgY29uc3QgciA9IGNhbS5kb3QocmFkaXVzKGQpKTtcbiAgICBpZiAoIXMuc2hvd25baV0gfHwgIWluVmlldyhhdFtpXSEsIHIgKyAyKSkgcmV0dXJuO1xuICAgIGNvbnN0IFt4LCB5XSA9IGF0W2ldITtcbiAgICBjdHguZ2xvYmFsQWxwaGEgPSBzLmxpdCAmJiAhcy5saXQuaGFzKGkpID8gRElNIDogMTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgaWYgKGQua2luZCA9PT0gJ25vdGUnKSB7XG4gICAgICBjdHgucm91bmRSZWN0KHggLSByLCB5IC0gciwgMiAqIHIsIDIgKiByLCByICogMC40KTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBwLm11dGVkO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY3R4LmFyYyh4LCB5LCByLCAwLCAyICogTWF0aC5QSSk7XG4gICAgaWYgKGQua2luZCA9PT0gJ3RpY2tldCcpIHtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBwW3RvbmVPZihzLnN0YXR1cyhkKSldO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgbGl2ZSA9IHMubGl2ZShkKTtcbiAgICBjdHguZmlsbFN0eWxlID0gcC5iYWNrO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEsIE1hdGgubWluKDIsIHIgKiAwLjQpKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBsaXZlID09PSAnYnVzeScgPyBwLndvcmtpbmcgOiBsaXZlID09PSAnd2FpdGluZycgPyBwLm5lZWRzIDogcC5tdXRlZDtcbiAgICBjdHguc3Ryb2tlKCk7XG4gIH0pO1xuICBsYWJlbHMoY3R4LCBzaXplLCBjYW0sIHAsIHMsIGF0LCBpblZpZXcpO1xuICBjdHguZ2xvYmFsQWxwaGEgPSAxO1xufVxuXG4vKiogVGhlIGluaXRpYXRpdmVzJyBuYW1lcywgdGhlIHBpY2tlZCBvbmUgZmlyc3Q7IGEgbmFtZSB0aGF0IHdvdWxkIGNvdmVyIGFub3RoZXIgaXMgbGVmdCBvdXQgdW50aWwgeW91IHpvb20gaW4uICovXG5mdW5jdGlvbiBsYWJlbHMoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHNpemU6IFNpemUsIGNhbTogQ2FtZXJhLCBwOiBQYWxldHRlLCBzOiBTY2VuZSwgYXQ6IFBvaW50W10sIGluVmlldzogKHE6IFBvaW50LCByOiBudW1iZXIpID0+IGJvb2xlYW4pOiB2b2lkIHtcbiAgY29uc3QgbmFtZWQgPSBzLmdyYXBoLmRvdHMuZmxhdE1hcCgoZCwgaSkgPT4gKGQuYmlnICYmIHMuc2hvd25baV0gJiYgaW5WaWV3KGF0W2ldISwgMCkgPyBbaV0gOiBbXSkpO1xuICBuYW1lZC5zb3J0KChhLCBiKSA9PiBOdW1iZXIoYiA9PT0gcy5waWNrKSAtIE51bWJlcihhID09PSBzLnBpY2spIHx8IHMuZ3JhcGguZG90c1tiXSEubGlua3MgLSBzLmdyYXBoLmRvdHNbYV0hLmxpbmtzKTtcbiAgY29uc3QgdGFrZW46IFtudW1iZXIsIG51bWJlciwgbnVtYmVyXVtdID0gW107XG4gIGN0eC5mb250ID0gcC5mb250O1xuICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgY3R4LmxpbmVKb2luID0gJ3JvdW5kJztcbiAgY3R4LmxpbmVXaWR0aCA9IDQ7XG4gIGN0eC5zdHJva2VTdHlsZSA9IHAuYmFjaztcbiAgY3R4LmZpbGxTdHlsZSA9IHAudGV4dDtcbiAgZm9yIChjb25zdCBpIG9mIG5hbWVkKSB7XG4gICAgY29uc3QgZCA9IHMuZ3JhcGguZG90c1tpXSE7XG4gICAgY29uc3QgZnVsbCA9IHMubmFycm93IHx8IG5hbWVkLmxlbmd0aCA+IE5BTUVTX01BWCA/IGQudGlja2V0IS5pZCA6IGQudGl0bGU7XG4gICAgY29uc3QgdGV4dCA9IGZ1bGwubGVuZ3RoID4gTEFCRUxfTUFYID8gYCR7ZnVsbC5zbGljZSgwLCBMQUJFTF9NQVggLSAxKS50cmltRW5kKCl9XHUyMDI2YCA6IGZ1bGw7XG4gICAgY29uc3QgaGFsZiA9IGN0eC5tZWFzdXJlVGV4dCh0ZXh0KS53aWR0aCAvIDI7XG4gICAgY29uc3QgciA9IGNhbS5kb3QocmFkaXVzKGQpKTtcbiAgICBjb25zdCB4ID0gTWF0aC5tYXgoaGFsZiArIDQsIE1hdGgubWluKHNpemUudyAtIGhhbGYgLSA0LCBhdFtpXSFbMF0pKTtcbiAgICAvLyBVbmRlciB0aGUgZG90LCBvciBvdmVyIGl0IGF0IHRoZSBib3R0b20gZWRnZS5cbiAgICBjb25zdCB1bmRlciA9IGF0W2ldIVsxXSArIHIgKyA0O1xuICAgIGNvbnN0IHkgPSB1bmRlciArIHAuZm9udFB4ID4gc2l6ZS5oIC0gNCA/IGF0W2ldIVsxXSAtIHIgLSA0IC0gcC5mb250UHggOiB1bmRlcjtcbiAgICBpZiAodGFrZW4uc29tZSgoW3R4LCB0eSwgdGhdKSA9PiBNYXRoLmFicyh0eCAtIHgpIDwgdGggKyBoYWxmICsgNiAmJiBNYXRoLmFicyh0eSAtIHkpIDwgcC5mb250UHggKyA0KSkgY29udGludWU7XG4gICAgdGFrZW4ucHVzaChbeCwgeSwgaGFsZl0pO1xuICAgIGN0eC5nbG9iYWxBbHBoYSA9IHMubGl0ICYmICFzLmxpdC5oYXMoaSkgPyBESU0gOiAxO1xuICAgIGN0eC5zdHJva2VUZXh0KHRleHQsIHgsIHkpO1xuICAgIGN0eC5maWxsVGV4dCh0ZXh0LCB4LCB5KTtcbiAgfVxufVxuXG5jb25zdCBQVUxTRV9NUyA9IDE4MDA7XG5cbi8qKiBUaGUgcmluZyB0aGF0IGdyb3dzIG91dCBvZiBhIHdvcmtpbmcgc2Vzc2lvbi4gYG5vd2AgbnVsbCBkcmF3cyBpdCBzdGlsbCwgZm9yIHBlb3BsZSB3aG8gYXNrZWQgZm9yIGxlc3MgbW90aW9uLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhaW50UHVsc2UoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIGNhbTogQ2FtZXJhLCBwOiBQYWxldHRlLCBzOiBTY2VuZSwgbm93OiBudW1iZXIgfCBudWxsKTogdm9pZCB7XG4gIGNvbnN0IHQgPSBub3cgPT09IG51bGwgPyAwLjM1IDogKG5vdyAlIFBVTFNFX01TKSAvIFBVTFNFX01TO1xuICBjdHguc3Ryb2tlU3R5bGUgPSBwLndvcmtpbmc7XG4gIGN0eC5saW5lV2lkdGggPSAyO1xuICBmb3IgKGNvbnN0IGkgb2Ygd29ya2luZyhzKSkge1xuICAgIGNvbnN0IFt4LCB5XSA9IGNhbS50b1NjcmVlbihzLnBsYWNlc1tpXSEpO1xuICAgIGN0eC5nbG9iYWxBbHBoYSA9IDAuOSAqICgxIC0gdCkgKiAocy5saXQgJiYgIXMubGl0LmhhcyhpKSA/IERJTSA6IDEpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKHgsIHksIGNhbS5kb3QoOCkgKiAoMSArIDEuNCAqICgxIC0gKDEgLSB0KSAqKiAyKSksIDAsIDIgKiBNYXRoLlBJKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gIH1cbiAgY3R4Lmdsb2JhbEFscGhhID0gMTtcbn1cblxuZXhwb3J0IGNvbnN0IHdvcmtpbmcgPSAoczogU2NlbmUpOiBudW1iZXJbXSA9PiBzLmdyYXBoLmRvdHMuZmxhdE1hcCgoZCwgaSkgPT4gKHMuc2hvd25baV0gJiYgZC5raW5kID09PSAnc2Vzc2lvbicgJiYgcy5saXZlKGQpID09PSAnYnVzeScgPyBbaV0gOiBbXSkpO1xuXG4vKiogVGhlIGRvdCBhdCBhIHBvaW50IG9mIHRoZSBjYW52YXMsIHRoZSBuZWFyZXN0IGZpcnN0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGhpdChjYW06IENhbWVyYSwgczogU2NlbmUsIFt4LCB5XTogUG9pbnQpOiBudW1iZXIge1xuICBsZXQgYmVzdCA9IC0xO1xuICBsZXQgbGVhc3QgPSBJbmZpbml0eTtcbiAgcy5ncmFwaC5kb3RzLmZvckVhY2goKGQsIGkpID0+IHtcbiAgICBpZiAoIXMuc2hvd25baV0pIHJldHVybjtcbiAgICBjb25zdCBbZHgsIGR5XSA9IGNhbS50b1NjcmVlbihzLnBsYWNlc1tpXSEpO1xuICAgIGNvbnN0IGZhciA9IE1hdGguaHlwb3QoZHggLSB4LCBkeSAtIHkpIC0gY2FtLmRvdChyYWRpdXMoZCkpO1xuICAgIGlmIChmYXIgPCA1ICYmIGZhciA8IGxlYXN0KSBbYmVzdCwgbGVhc3RdID0gW2ksIGZhcl07XG4gIH0pO1xuICByZXR1cm4gYmVzdDtcbn1cbiIsICIvLyBUaGUgc3RhdHVzIGJhciBsaWVzIG92ZXIgdGhlIGJvdHRvbSByaWdodCBvZiB0aGUgd2luZG93LiBUaGUgcmVwbGF5IHJvdyBlbmRzIGJlZm9yZSBpdCwgc28gaXQgbmV2ZXIgY292ZXJzIHRoZSBkYXkuXG5cbi8qKiBLZWVwcyB0aGUgZW5kIG9mIGByb3dgIG9mZiB0aGUgc3RhdHVzIGJhciwgd2hlbmV2ZXIgZWl0aGVyIGNoYW5nZXMgc2l6ZS4gUmV0dXJucyBob3cgdG8gc3RvcC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjbGVhclN0YXR1c0Jhcihyb3c6IEhUTUxFbGVtZW50KTogeyBtZWFzdXJlKCk6IHZvaWQ7IHN0b3AoKTogdm9pZCB9IHtcbiAgbGV0IHdhdGNoZWQ6IEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgY29uc3QgbWVhc3VyZSA9ICgpOiB2b2lkID0+IHtcbiAgICBjb25zdCBiYXIgPSByb3cub3duZXJEb2N1bWVudC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PignLnN0YXR1cy1iYXInKTtcbiAgICBpZiAoYmFyICE9PSB3YXRjaGVkKSB7XG4gICAgICBpZiAoYmFyKSBzZWVuLm9ic2VydmUoYmFyKTtcbiAgICAgIHdhdGNoZWQgPSBiYXI7XG4gICAgfVxuICAgIGNvbnN0IGF0ID0gYmFyPy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCBib3ggPSByb3cuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3Qgb3ZlciA9ICEhYXQgJiYgYXQud2lkdGggPiAwICYmIGF0LmhlaWdodCA+IDAgJiYgYXQudG9wIDwgYm94LmJvdHRvbSAmJiBhdC5sZWZ0IDwgYm94LnJpZ2h0ICYmIGF0LnJpZ2h0ID4gYm94LmxlZnQ7XG4gICAgY29uc3QgZW5kID0gb3ZlciA/IGBjYWxjKHZhcigtLXNpemUtNC0zKSArICR7TWF0aC5jZWlsKGJveC5yaWdodCAtIGF0LmxlZnQpfXB4KWAgOiAnJztcbiAgICBpZiAocm93LnN0eWxlLnBhZGRpbmdJbmxpbmVFbmQgIT09IGVuZCkgcm93LnN0eWxlLnBhZGRpbmdJbmxpbmVFbmQgPSBlbmQ7XG4gIH07XG4gIGNvbnN0IHNlZW4gPSBuZXcgUmVzaXplT2JzZXJ2ZXIobWVhc3VyZSk7XG4gIHNlZW4ub2JzZXJ2ZShyb3cpO1xuICByZXR1cm4geyBtZWFzdXJlLCBzdG9wOiAoKSA9PiBzZWVuLmRpc2Nvbm5lY3QoKSB9O1xufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQ0EsSUFBQUEsbUJBQTREO0FBQzVELElBQUFDLG1CQUFtQjs7O0FDQVosSUFBTSxRQUF5QixDQUFDLFVBQVUsV0FBVyxNQUFNO0FBa0VsRSxJQUFNLE9BQU8sQ0FBQyxRQUFvQyxLQUFLLE1BQU0sT0FBTyxFQUFFO0FBRS9ELFNBQVMsV0FBVyxFQUFFLFNBQVMsTUFBTSxLQUFLLE9BQU8sU0FBUyxHQUFzQjtBQUNyRixRQUFNLE9BQWMsQ0FBQztBQUNyQixRQUFNQyxPQUFNLENBQUMsTUFBOEQsS0FBSyxLQUFLLEVBQUUsS0FBSyxPQUFPLEdBQUcsR0FBRyxPQUFPLEVBQUUsQ0FBQyxJQUFJO0FBRXZILFFBQU0sT0FBTyxvQkFBSSxJQUFvQjtBQUNyQyxhQUFXLEtBQUssU0FBUztBQUN2QixRQUFLLENBQUMsT0FBTyxTQUFTLFFBQVEsRUFBRSxVQUFVLFFBQVMsS0FBSyxJQUFJLEVBQUUsRUFBRSxFQUFHO0FBQ25FLFVBQU1DLE1BQUssQ0FBQyxLQUFLLEVBQUUsT0FBTyxHQUFHLEtBQUssRUFBRSxRQUFRLENBQUMsR0FBRyxFQUFFLEdBQUcsS0FBSyxFQUFFLE1BQU0sQ0FBQyxFQUFFLEtBQUssT0FBTyxRQUFRLEtBQUs7QUFDOUYsU0FBSyxJQUFJLEVBQUUsSUFBSUQsS0FBSSxFQUFFLEtBQUssVUFBVSxFQUFFLEVBQUUsSUFBSSxNQUFNLFVBQVUsT0FBTyxHQUFHLEVBQUUsRUFBRSxJQUFJLEVBQUUsS0FBSyxJQUFJLElBQUFDLEtBQUksS0FBSyxFQUFFLFNBQVMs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V0FBVyxVQUFVLGdCQUFnQixTQUFTLEVBQUUsS0FBSyxDQUFDLE1BQU0sQ0FBQyxTQUFTLEVBQUUsUUFBUSxNQUFNLFVBQVUsVUFBVTtBQUNoSCxVQUFNLE9BQU8sYUFBYSxRQUFRLFVBQVUsYUFBYSxLQUFLLElBQUksVUFBVSxRQUFRLEtBQUs7QUFDekYsUUFBSSxDQUFDLEtBQU07QUFDWCxRQUFJLENBQUMsU0FBVSxPQUFNLEtBQUssYUFBYSxFQUFFLE1BQU0sV0FBVyxRQUFRLEtBQUssQ0FBQztBQUN4RSxVQUFNLFVBQVUsV0FBVyxJQUFJO0FBQUEsRUFDakM7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSIsICJhZGQiLCAiYXQiLCAiYSIsICJ0aW1lciIsICJ4IiwgImltcG9ydF9vYnNpZGlhbiIsICJ4IiwgInkiLCAicmFkaXVzIiwgIngyIiwgInkyIiwgImMiLCAidGltZSIsICJub3ciLCAieCIsICJyYWRpdXMiLCAieSIsICJmaW5kIiwgImxpbmsiLCAibSIsICJpIiwgInNpbXVsYXRpb24iLCAibm9kZSIsICJzdHJlbmd0aCIsICJjIiwgIngiLCAieSIsICJhIiwgIm0iLCAibm93IiwgIm0iLCAieCIsICJ5IiwgInJhZGl1cyIsICJjIiwgIngiLCAieSIsICJhIiwgInRleHQiLCAibm93IiwgImMiLCAieCIsICJ5IiwgIm5vdyIsICJ0ZXh0IiwgIngiLCAibm93Il0KfQo=
