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
  default: () => FormattingKeysPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");

// src/edit.ts
function lineAt(doc, pos) {
  const from = doc.lastIndexOf("\n", pos - 1) + 1;
  const end = doc.indexOf("\n", pos);
  const to = end === -1 ? doc.length : end;
  return { from: pos === 0 ? 0 : from, to, text: doc.slice(pos === 0 ? 0 : from, to) };
}
function linesOf(doc, sel) {
  const from = Math.min(sel.anchor, sel.head);
  let to = Math.max(sel.anchor, sel.head);
  if (to > from && doc[to - 1] === "\n") to--;
  const lines = [lineAt(doc, from)];
  while (lines[lines.length - 1].to < to) lines.push(lineAt(doc, lines[lines.length - 1].to + 1));
  return lines;
}
function prefixLength(line) {
  return /^[ \t]*(?:>[ \t]*)*(?:(?:[-*+]|\d+[.)])(?:[ \t]+|$)(?:\[.\](?:[ \t]+|$))?)?(?:#{1,6}(?:[ \t]+|$))?/.exec(line)[0].length;
}
function tidy(changes) {
  const seen = /* @__PURE__ */ new Set();
  return [...changes].sort((a, b) => a.from - b.from || a.to - b.to).filter((c) => {
    const key = `${c.from}:${c.to}:${c.insert}`;
    return !seen.has(key) && !!seen.add(key);
  });
}
function mapPos(changes, pos, assoc) {
  let delta = 0;
  for (const c of changes) {
    if (c.to < pos || c.to === pos && (c.from < c.to || assoc > 0)) delta += c.insert.length - (c.to - c.from);
    else if (c.from < pos) return c.from + delta + (assoc > 0 ? c.insert.length : 0);
  }
  return pos + delta;
}

// src/checklist.ts
var ITEM = /^([ \t]*(?:>[ \t]*)*)((?:[-*+]|\d+[.)])(?:[ \t]+|$))?(?:\[(.)\](?=[ \t]|$))?/;
function toggleChecklist(doc, selections) {
  const lines = /* @__PURE__ */ new Map();
  for (const sel of selections) {
    const own = linesOf(doc, sel);
    for (const l of own) if (own.length === 1 || l.text.trim()) lines.set(l.from, l);
  }
  const items = [...lines.values()].map((line) => ({ line, m: ITEM.exec(line.text) }));
  const boxed = (m) => !!m[2] && m[3] !== void 0;
  const unboxed = items.filter((i) => !boxed(i.m));
  const tick = items.some((i) => i.m[3] === " ") ? "x" : " ";
  const changes = [];
  for (const { line, m } of unboxed.length ? unboxed : items) {
    const list = line.from + m[1].length;
    if (boxed(m)) {
      const at = list + m[2].length + 1;
      changes.push({ from: at, to: at + 1, insert: tick });
      continue;
    }
    if (!m[2]) changes.push({ from: list, to: list, insert: "- [ ] " });
    else {
      const at = list + m[2].length;
      const gap = /[ \t]$/.test(m[2]) ? "" : " ";
      changes.push({ from: at, to: at, insert: `${gap}[ ] ` });
    }
  }
  const all = tidy(changes);
  const move = (p) => mapPos(all, p, 1);
  return { changes: all, selections: selections.map((s) => ({ anchor: move(s.anchor), head: move(s.head) })) };
}

// src/spans.ts
var WORD = /[\p{L}\p{N}]/u;
var LINK = /!?\[((?:\\.|[^\[\]\\]|\[[^\[\]]*\])*)\]\((?:<[^>]*>|(?:[^()\s]|\([^()\s]*\))*)(?:\s+"[^"]*")?\)/y;
function spansOf(line) {
  const spans = [];
  const stack = [];
  let i = 0;
  while (i < line.length) {
    const char = line[i];
    if (char === "\\") {
      i += 2;
      continue;
    }
    if (char === "`") {
      const n2 = runLength(line, i);
      const end = closingTicks(line, i + n2, n2);
      if (end !== -1) {
        spans.push({ kind: "code", from: i, start: i + n2, end, to: end + n2 });
        i = end + n2;
      } else i += n2;
      continue;
    }
    if (char === "[") {
      LINK.lastIndex = i;
      const m = LINK.exec(line);
      if (m) {
        const start = i + 1;
        const end = start + m[1].length;
        spans.push({ kind: "link", from: i, start, end, to: i + m[0].length });
        for (const s of spansOf(m[1])) spans.push({ kind: s.kind, from: s.from + start, start: s.start + start, end: s.end + start, to: s.to + start });
        i += m[0].length;
        continue;
      }
    }
    if (char !== "*" && char !== "_" && char !== "~" && char !== "=") {
      i++;
      continue;
    }
    const n = runLength(line, i);
    const before = line[i - 1] ?? " ";
    const after = line[i + n] ?? " ";
    const opens = !/\s/.test(after) && !(char === "_" && WORD.test(before));
    const closes = !/\s/.test(before) && !(char === "_" && WORD.test(after));
    const pair = char === "~" || char === "=";
    let left = pair && n !== 2 ? 0 : n;
    let at = i;
    while (closes && left > 0) {
      let k = stack.length - 1;
      while (k >= 0 && stack[k].char !== char) k--;
      if (k < 0) break;
      const open = stack[k];
      const use = open.left >= 2 && left >= 2 ? 2 : 1;
      const kind = char === "~" ? "strike" : char === "=" ? "highlight" : use === 2 ? "bold" : "italic";
      const start = open.from + open.left;
      spans.push({ kind, from: start - use, start, end: at, to: at + use });
      open.left -= use;
      left -= use;
      at += use;
      stack.length = open.left ? k + 1 : k;
    }
    if (opens && left > 0) stack.push({ char, from: at, left });
    i += n;
  }
  return spans;
}
function runLength(line, i) {
  let n = 1;
  while (line[i + n] === line[i]) n++;
  return n;
}
function closingTicks(line, from, n) {
  for (let i = line.indexOf("`", from); i !== -1; i = line.indexOf("`", i + runLength(line, i))) if (runLength(line, i) === n) return i;
  return -1;
}

// src/inline.ts
var SIGN = { bold: "**", italic: "*", strike: "~~", highlight: "==", code: "`" };
function toggleMark(doc, selections, mark) {
  const targets = selections.map((sel) => targetOf(doc, sel));
  const parts = targets.flatMap((t) => t.parts);
  const off = parts.length > 0 && parts.every((p) => isOn(p, mark));
  const changes = [];
  if (off) for (const p of parts) remove(p, mark, changes);
  else for (const p of merged(parts.filter((p2) => !isOn(p2, mark)), mark)) add(p, mark, changes);
  for (const t of targets) if (t.spot !== void 0) empty(doc, t, mark, changes);
  const all = tidy(changes);
  const next = targets.map((t) => {
    const { anchor, head } = t.sel;
    if (t.spot !== void 0) {
      const at = emptyPair(doc, t.spot, mark) ? mapPos(all, t.spot, -1) : mapPos(all, t.spot, -1) + SIGN[mark].length;
      return { anchor: at, head: at };
    }
    if (!t.parts.length) return { anchor: mapPos(all, anchor, 1), head: mapPos(all, head, 1) };
    const first = t.parts[0];
    const last = t.parts[t.parts.length - 1];
    if (anchor === head) {
      const at = mapPos(all, anchor, anchor === first.line.from + first.from ? 1 : -1);
      return { anchor: at, head: at };
    }
    const from = mapPos(all, first.line.from + first.from, 1);
    const to = Math.max(from, mapPos(all, last.line.from + last.to, -1));
    return anchor < head ? { anchor: from, head: to } : { anchor: to, head: from };
  });
  return { changes: all, selections: next };
}
function targetOf(doc, sel) {
  if (sel.anchor !== sel.head) {
    const lo = Math.min(sel.anchor, sel.head);
    const hi = Math.max(sel.anchor, sel.head);
    const parts = [];
    for (const line2 of linesOf(doc, sel)) {
      let from = Math.max(lo - line2.from, prefixLength(line2.text));
      let to = Math.min(hi - line2.from, line2.text.length);
      while (from < to && /\s/.test(line2.text[from])) from++;
      while (to > from && /\s/.test(line2.text[to - 1])) to--;
      if (from < to) parts.push({ line: line2, spans: spansOf(line2.text), from, to });
    }
    return { sel, parts };
  }
  const line = lineAt(doc, sel.head);
  const prefix = prefixLength(line.text);
  const at = Math.max(sel.head - line.from, prefix);
  const word = wordAround(line.text, at, prefix);
  if (word) return { sel, parts: [{ line, spans: spansOf(line.text), ...word }] };
  return { sel, parts: [], spot: line.from + at };
}
function wordAround(text, at, min) {
  for (const m of text.matchAll(/[\p{L}\p{M}\p{N}_]+(?:['’][\p{L}\p{M}\p{N}_]+)*/gu)) {
    let from = m.index;
    let to = from + m[0].length;
    while (text[from] === "_") from++;
    while (to > from && text[to - 1] === "_") to--;
    if (from >= min && from < to && from <= at && at <= to) return { from, to };
  }
  return null;
}
var holder = (p, mark) => p.spans.find((s) => s.kind === mark && s.from <= p.from && p.to <= s.to);
var inside = (p, mark) => p.spans.filter((s) => s.kind === mark && s.from >= p.from && s.to <= p.to);
function isOn(p, mark) {
  if (holder(p, mark)) return true;
  const spans = inside(p, mark);
  if (!spans.length) return false;
  for (let i = p.from; i < p.to; i++) {
    if (/[\p{L}\p{N}]/u.test(p.line.text[i]) && !spans.some((s) => i >= s.from && i < s.to)) return false;
  }
  return true;
}
function unmark(p, span, changes) {
  changes.push({ from: p.line.from + span.from, to: p.line.from + span.start, insert: "" });
  changes.push({ from: p.line.from + span.end, to: p.line.from + span.to, insert: "" });
}
function remove(p, mark, changes) {
  const held = holder(p, mark);
  for (const span of held ? [held] : inside(p, mark)) unmark(p, span, changes);
}
function widen(p, mark) {
  let { from, to } = p;
  for (let again = true; again; ) {
    again = false;
    for (const s of p.spans) {
      const touches = s.kind === mark && (s.to === from || s.from === to);
      const overlaps = s.from < to && s.to > from;
      const within = from >= s.start && to <= s.end && !(s.kind === "code" && mark !== "code");
      const around = from <= s.from && to >= s.to;
      if (around || !touches && (!overlaps || within)) continue;
      from = Math.min(from, s.from);
      to = Math.max(to, s.to);
      again = true;
    }
  }
  return { ...p, from, to };
}
function merged(parts, mark) {
  const out = [];
  for (const p of parts.map((x) => widen(x, mark)).sort((a, b) => a.line.from + a.from - (b.line.from + b.from))) {
    const last = out[out.length - 1];
    if (last && last.line.from === p.line.from && p.from <= last.to) last.to = Math.max(last.to, p.to);
    else out.push(p);
  }
  return out;
}
function add(p, mark, changes) {
  let open = SIGN[mark];
  let close = open;
  if (mark === "code") {
    const text = p.line.text.slice(p.from, p.to);
    const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((r) => r.length));
    const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
    open = "`".repeat(longest + 1) + pad;
    close = pad + "`".repeat(longest + 1);
  }
  changes.push({ from: p.line.from + p.from, to: p.line.from + p.from, insert: open });
  if (mark !== "code") for (const span of inside(p, mark)) unmark(p, span, changes);
  changes.push({ from: p.line.from + p.to, to: p.line.from + p.to, insert: close });
}
function emptyPair(doc, at, mark) {
  const char = SIGN[mark][0];
  let n = 0;
  while (doc[at - n - 1] === char && doc[at + n] === char) n++;
  if (mark === "italic") return n % 2 === 1;
  return n >= SIGN[mark].length;
}
function empty(doc, t, mark, changes) {
  const at = t.spot;
  const n = SIGN[mark].length;
  if (emptyPair(doc, at, mark)) changes.push({ from: at - n, to: at, insert: "" }, { from: at, to: at + n, insert: "" });
  else changes.push({ from: at, to: at, insert: SIGN[mark] + SIGN[mark] });
}

// src/link.ts
function webAddress(text) {
  const t = (text ?? "").trim();
  return /^https?:\/\/[^\s<>]+$/i.test(t) ? t : null;
}
function safe(url) {
  let depth = 0;
  for (const c of url) {
    if (c === "(") depth++;
    else if (c === ")" && --depth < 0) break;
  }
  return depth === 0 ? url : url.replace(/\(/g, "%28").replace(/\)/g, "%29");
}
var spot = (at, assoc, plus = 0) => ({ at, assoc, plus });
function insertLink(doc, selections, clipboard) {
  const url = webAddress(clipboard);
  const address = url ? safe(url) : "";
  const changes = [];
  const spots = [];
  const cursor = (s) => void spots.push([s, s]);
  const linkAt = (from, to) => {
    const line = lineAt(doc, from);
    const link = spansOf(line.text).find((s) => s.kind === "link" && line.text[s.from] === "[" && s.from <= from - line.from && to - line.from <= s.to);
    if (!link) return false;
    changes.push({ from: line.from + link.from, to: line.from + link.start, insert: "" });
    changes.push({ from: line.from + link.end, to: line.from + link.to, insert: "" });
    spots.push([spot(line.from + link.start, 1), spot(line.from + link.end, -1)]);
    return true;
  };
  for (const sel of selections) {
    const lo = Math.min(sel.anchor, sel.head);
    const hi = Math.max(sel.anchor, sel.head);
    if (lo === hi) {
      if (linkAt(lo, lo) && spots.length) {
        const [start] = spots.pop();
        cursor(lo < start.at ? start : spot(lo, -1));
        continue;
      }
      const line = lineAt(doc, lo);
      const at = Math.max(lo, line.from + prefixLength(line.text));
      changes.push({ from: at, to: at, insert: `[](${address})` });
      cursor(spot(at, -1, 1));
      continue;
    }
    for (const line of linesOf(doc, sel)) {
      let from = Math.max(lo - line.from, prefixLength(line.text));
      let to = Math.min(hi - line.from, line.text.length);
      while (from < to && /\s/.test(line.text[from])) from++;
      while (to > from && /\s/.test(line.text[to - 1])) to--;
      if (from >= to) continue;
      const a = line.from + from;
      const b = line.from + to;
      if (linkAt(a, b)) continue;
      const own = webAddress(line.text.slice(from, to));
      if (own) {
        changes.push({ from: a, to: b, insert: `[](${safe(own)})` });
        cursor(spot(a, -1, 1));
        continue;
      }
      changes.push({ from: a, to: a, insert: "[" }, { from: b, to: b, insert: `](${address})` });
      cursor(url ? spot(b, 1) : spot(b, -1, 2));
    }
  }
  const all = tidy(changes);
  const place = (s) => mapPos(all, s.at, s.assoc) + s.plus;
  return { changes: all, selections: spots.map(([a, b]) => ({ anchor: place(a), head: place(b) })) };
}

// src/main.ts
var FormattingKeysPlugin = class extends import_obsidian.Plugin {
  onload() {
    const mark = (kind) => (editor) => apply(editor, (doc, sels) => toggleMark(doc, sels, kind));
    this.command("editor:toggle-bold", "Toggle bold", "bold", mark("bold"));
    this.command("editor:toggle-italics", "Toggle italics", "italic", mark("italic"));
    this.command("editor:insert-link", "Insert link", "link", async (editor) => {
      const copied = await navigator.clipboard.readText().catch(() => "");
      apply(editor, (doc, sels) => insertLink(doc, sels, copied));
    });
    this.command("editor:toggle-strikethrough", "Toggle strikethrough", "strikethrough", mark("strike"));
    this.command("editor:toggle-highlight", "Toggle highlight", "highlighter", mark("highlight"));
    this.command("editor:toggle-code", "Toggle code", "code", mark("code"));
    this.command("editor:toggle-checklist-status", "Toggle checkbox status", "list-checks", (editor) => apply(editor, toggleChecklist));
  }
  /** Plugin.addCommand would put this plugin's id in front, and the hotkeys look for these exact ids. */
  command(id, name, icon, run) {
    const { commands } = this.app;
    if (commands.findCommand(id)) return;
    commands.addCommand({
      id,
      name,
      icon,
      editorCheckCallback: (checking, editor, view) => {
        if (view?.getMode?.() === "preview" || this.keyIsForAnotherBox(editor)) return false;
        if (!checking) void run(editor);
        return true;
      }
    });
    this.register(() => commands.removeCommand(id));
  }
  /** The key was pressed in some other text box (the chat, a property), so the note is not what it is about. */
  keyIsForAnotherBox(editor) {
    const key = this.app.lastEvent;
    if (key?.type !== "keydown" || !(key.metaKey || key.ctrlKey)) return false;
    const target = key.target;
    if (!target || target === editor.cm?.contentDOM) return false;
    return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
  }
};
function apply(editor, make) {
  const at = (p) => editor.offsetToPos(p);
  const selections = editor.listSelections().map((s) => ({ anchor: editor.posToOffset(s.anchor), head: editor.posToOffset(s.head ?? s.anchor) }));
  const edit = make(editor.getValue(), selections);
  if (!edit.changes.length) return;
  const changes = edit.changes.map((c) => ({ from: at(c.from), to: at(c.to), text: c.insert }));
  editor.transaction({ changes }, "input.format");
  if (edit.selections.length) editor.setSelections(edit.selections.map((s) => ({ anchor: at(s.anchor), head: at(s.head) })));
  editor.focus();
}
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2VkaXQudHMiLCAiLi4vc3JjL2NoZWNrbGlzdC50cyIsICIuLi9zcmMvc3BhbnMudHMiLCAiLi4vc3JjL2lubGluZS50cyIsICIuLi9zcmMvbGluay50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gRm9ybWF0dGluZyBrZXlzOiBib2xkLCBpdGFsaWMsIGxpbmtzIGFuZCB0aGUgcmVzdCB3aGlsZSB5b3Ugd3JpdGUuIEl0IHJlZ2lzdGVycyBjb21tYW5kcyB3aXRoIHRoZSBpZHMgSGVsZW5pdGUgaGFzXG4vLyBhbHJlYWR5IGdpdmVuIENtZCtCLCBDbWQrSSBhbmQgQ21kK0suXG5pbXBvcnQgeyBQbHVnaW4sIHR5cGUgRWRpdG9yIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdG9nZ2xlQ2hlY2tsaXN0IH0gZnJvbSAnLi9jaGVja2xpc3QnO1xuaW1wb3J0IHR5cGUgeyBFZGl0LCBTZWxlY3Rpb24gfSBmcm9tICcuL2VkaXQnO1xuaW1wb3J0IHsgdG9nZ2xlTWFyaywgdHlwZSBNYXJrIH0gZnJvbSAnLi9pbmxpbmUnO1xuaW1wb3J0IHsgaW5zZXJ0TGluayB9IGZyb20gJy4vbGluayc7XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIEZvcm1hdHRpbmdLZXlzUGx1Z2luIGV4dGVuZHMgUGx1Z2luIHtcbiAgb25sb2FkKCk6IHZvaWQge1xuICAgIGNvbnN0IG1hcmsgPSAoa2luZDogTWFyaykgPT4gKGVkaXRvcjogRWRpdG9yKSA9PiBhcHBseShlZGl0b3IsIChkb2MsIHNlbHMpID0+IHRvZ2dsZU1hcmsoZG9jLCBzZWxzLCBraW5kKSk7XG4gICAgdGhpcy5jb21tYW5kKCdlZGl0b3I6dG9nZ2xlLWJvbGQnLCAnVG9nZ2xlIGJvbGQnLCAnYm9sZCcsIG1hcmsoJ2JvbGQnKSk7XG4gICAgdGhpcy5jb21tYW5kKCdlZGl0b3I6dG9nZ2xlLWl0YWxpY3MnLCAnVG9nZ2xlIGl0YWxpY3MnLCAnaXRhbGljJywgbWFyaygnaXRhbGljJykpO1xuICAgIHRoaXMuY29tbWFuZCgnZWRpdG9yOmluc2VydC1saW5rJywgJ0luc2VydCBsaW5rJywgJ2xpbmsnLCBhc3luYyAoZWRpdG9yKSA9PiB7XG4gICAgICAvLyBSZWFkIG9ubHkgbm93LCBhbmQgZG8gd2l0aG91dCBpdCBpZiBpdCBjYW5ub3QgYmUgcmVhZC5cbiAgICAgIGNvbnN0IGNvcGllZCA9IGF3YWl0IG5hdmlnYXRvci5jbGlwYm9hcmQucmVhZFRleHQoKS5jYXRjaCgoKSA9PiAnJyk7XG4gICAgICBhcHBseShlZGl0b3IsIChkb2MsIHNlbHMpID0+IGluc2VydExpbmsoZG9jLCBzZWxzLCBjb3BpZWQpKTtcbiAgICB9KTtcbiAgICB0aGlzLmNvbW1hbmQoJ2VkaXRvcjp0b2dnbGUtc3RyaWtldGhyb3VnaCcsICdUb2dnbGUgc3RyaWtldGhyb3VnaCcsICdzdHJpa2V0aHJvdWdoJywgbWFyaygnc3RyaWtlJykpO1xuICAgIHRoaXMuY29tbWFuZCgnZWRpdG9yOnRvZ2dsZS1oaWdobGlnaHQnLCAnVG9nZ2xlIGhpZ2hsaWdodCcsICdoaWdobGlnaHRlcicsIG1hcmsoJ2hpZ2hsaWdodCcpKTtcbiAgICB0aGlzLmNvbW1hbmQoJ2VkaXRvcjp0b2dnbGUtY29kZScsICdUb2dnbGUgY29kZScsICdjb2RlJywgbWFyaygnY29kZScpKTtcbiAgICB0aGlzLmNvbW1hbmQoJ2VkaXRvcjp0b2dnbGUtY2hlY2tsaXN0LXN0YXR1cycsICdUb2dnbGUgY2hlY2tib3ggc3RhdHVzJywgJ2xpc3QtY2hlY2tzJywgKGVkaXRvcikgPT4gYXBwbHkoZWRpdG9yLCB0b2dnbGVDaGVja2xpc3QpKTtcbiAgfVxuXG4gIC8qKiBQbHVnaW4uYWRkQ29tbWFuZCB3b3VsZCBwdXQgdGhpcyBwbHVnaW4ncyBpZCBpbiBmcm9udCwgYW5kIHRoZSBob3RrZXlzIGxvb2sgZm9yIHRoZXNlIGV4YWN0IGlkcy4gKi9cbiAgcHJpdmF0ZSBjb21tYW5kKGlkOiBzdHJpbmcsIG5hbWU6IHN0cmluZywgaWNvbjogc3RyaW5nLCBydW46IChlZGl0b3I6IEVkaXRvcikgPT4gdW5rbm93bik6IHZvaWQge1xuICAgIGNvbnN0IHsgY29tbWFuZHMgfSA9IHRoaXMuYXBwIGFzIGFueTtcbiAgICBpZiAoY29tbWFuZHMuZmluZENvbW1hbmQoaWQpKSByZXR1cm47XG4gICAgY29tbWFuZHMuYWRkQ29tbWFuZCh7XG4gICAgICBpZCxcbiAgICAgIG5hbWUsXG4gICAgICBpY29uLFxuICAgICAgZWRpdG9yQ2hlY2tDYWxsYmFjazogKGNoZWNraW5nOiBib29sZWFuLCBlZGl0b3I6IEVkaXRvciwgdmlldzogYW55KSA9PiB7XG4gICAgICAgIGlmICh2aWV3Py5nZXRNb2RlPy4oKSA9PT0gJ3ByZXZpZXcnIHx8IHRoaXMua2V5SXNGb3JBbm90aGVyQm94KGVkaXRvcikpIHJldHVybiBmYWxzZTtcbiAgICAgICAgaWYgKCFjaGVja2luZykgdm9pZCBydW4oZWRpdG9yKTtcbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICB9LFxuICAgIH0pO1xuICAgIHRoaXMucmVnaXN0ZXIoKCkgPT4gY29tbWFuZHMucmVtb3ZlQ29tbWFuZChpZCkpO1xuICB9XG5cbiAgLyoqIFRoZSBrZXkgd2FzIHByZXNzZWQgaW4gc29tZSBvdGhlciB0ZXh0IGJveCAodGhlIGNoYXQsIGEgcHJvcGVydHkpLCBzbyB0aGUgbm90ZSBpcyBub3Qgd2hhdCBpdCBpcyBhYm91dC4gKi9cbiAgcHJpdmF0ZSBrZXlJc0ZvckFub3RoZXJCb3goZWRpdG9yOiBFZGl0b3IpOiBib29sZWFuIHtcbiAgICBjb25zdCBrZXkgPSAodGhpcy5hcHAgYXMgYW55KS5sYXN0RXZlbnQ7XG4gICAgaWYgKGtleT8udHlwZSAhPT0gJ2tleWRvd24nIHx8ICEoa2V5Lm1ldGFLZXkgfHwga2V5LmN0cmxLZXkpKSByZXR1cm4gZmFsc2U7XG4gICAgY29uc3QgdGFyZ2V0ID0ga2V5LnRhcmdldCBhcyBIVE1MRWxlbWVudCB8IG51bGw7XG4gICAgaWYgKCF0YXJnZXQgfHwgdGFyZ2V0ID09PSAoZWRpdG9yIGFzIGFueSkuY20/LmNvbnRlbnRET00pIHJldHVybiBmYWxzZTtcbiAgICByZXR1cm4gdGFyZ2V0LmlzQ29udGVudEVkaXRhYmxlIHx8IC9eKElOUFVUfFRFWFRBUkVBfFNFTEVDVCkkLy50ZXN0KHRhcmdldC50YWdOYW1lKTtcbiAgfVxufVxuXG4vKiogT25lIHByZXNzLCBvbmUgdHJhbnNhY3Rpb24sIG9uZSB1bmRvLiAqL1xuZnVuY3Rpb24gYXBwbHkoZWRpdG9yOiBFZGl0b3IsIG1ha2U6IChkb2M6IHN0cmluZywgc2VsZWN0aW9uczogU2VsZWN0aW9uW10pID0+IEVkaXQpOiB2b2lkIHtcbiAgY29uc3QgYXQgPSAocDogbnVtYmVyKSA9PiBlZGl0b3Iub2Zmc2V0VG9Qb3MocCk7XG4gIGNvbnN0IHNlbGVjdGlvbnMgPSBlZGl0b3IubGlzdFNlbGVjdGlvbnMoKS5tYXAoKHMpID0+ICh7IGFuY2hvcjogZWRpdG9yLnBvc1RvT2Zmc2V0KHMuYW5jaG9yKSwgaGVhZDogZWRpdG9yLnBvc1RvT2Zmc2V0KHMuaGVhZCA/PyBzLmFuY2hvcikgfSkpO1xuICBjb25zdCBlZGl0ID0gbWFrZShlZGl0b3IuZ2V0VmFsdWUoKSwgc2VsZWN0aW9ucyk7XG4gIGlmICghZWRpdC5jaGFuZ2VzLmxlbmd0aCkgcmV0dXJuO1xuICBjb25zdCBjaGFuZ2VzID0gZWRpdC5jaGFuZ2VzLm1hcCgoYykgPT4gKHsgZnJvbTogYXQoYy5mcm9tKSwgdG86IGF0KGMudG8pLCB0ZXh0OiBjLmluc2VydCB9KSk7XG4gIC8vIFRoZSBuZXcgcGxhY2VzIGFyZSBpbiB0aGUgbmV3IHRleHQsIHdoaWNoIHRoZSBlZGl0b3IgZG9lcyBub3QgaG9sZCB5ZXQ6IHNldCB0aGVtIGFmdGVyLlxuICBlZGl0b3IudHJhbnNhY3Rpb24oeyBjaGFuZ2VzIH0sICdpbnB1dC5mb3JtYXQnKTtcbiAgaWYgKGVkaXQuc2VsZWN0aW9ucy5sZW5ndGgpIGVkaXRvci5zZXRTZWxlY3Rpb25zKGVkaXQuc2VsZWN0aW9ucy5tYXAoKHMpID0+ICh7IGFuY2hvcjogYXQocy5hbmNob3IpLCBoZWFkOiBhdChzLmhlYWQpIH0pKSk7XG4gIGVkaXRvci5mb2N1cygpO1xufVxuIiwgIi8vIFRleHQgYW5kIHNlbGVjdGlvbnMgYXMgb2Zmc2V0czogd2hhdCBldmVyeSBjb21tYW5kIHRha2VzIGluIGFuZCBnaXZlcyBiYWNrLiBObyBlZGl0b3IgaGVyZS5cblxuZXhwb3J0IGludGVyZmFjZSBTZWxlY3Rpb24geyBhbmNob3I6IG51bWJlcjsgaGVhZDogbnVtYmVyIH1cbmV4cG9ydCBpbnRlcmZhY2UgQ2hhbmdlIHsgZnJvbTogbnVtYmVyOyB0bzogbnVtYmVyOyBpbnNlcnQ6IHN0cmluZyB9XG5leHBvcnQgaW50ZXJmYWNlIEVkaXQgeyBjaGFuZ2VzOiBDaGFuZ2VbXTsgc2VsZWN0aW9uczogU2VsZWN0aW9uW10gfVxuXG5leHBvcnQgaW50ZXJmYWNlIExpbmUgeyBmcm9tOiBudW1iZXI7IHRvOiBudW1iZXI7IHRleHQ6IHN0cmluZyB9XG5cbmV4cG9ydCBmdW5jdGlvbiBsaW5lQXQoZG9jOiBzdHJpbmcsIHBvczogbnVtYmVyKTogTGluZSB7XG4gIGNvbnN0IGZyb20gPSBkb2MubGFzdEluZGV4T2YoJ1xcbicsIHBvcyAtIDEpICsgMTtcbiAgY29uc3QgZW5kID0gZG9jLmluZGV4T2YoJ1xcbicsIHBvcyk7XG4gIGNvbnN0IHRvID0gZW5kID09PSAtMSA/IGRvYy5sZW5ndGggOiBlbmQ7XG4gIHJldHVybiB7IGZyb206IHBvcyA9PT0gMCA/IDAgOiBmcm9tLCB0bywgdGV4dDogZG9jLnNsaWNlKHBvcyA9PT0gMCA/IDAgOiBmcm9tLCB0bykgfTtcbn1cblxuLyoqIFRoZSBsaW5lcyBhIHNlbGVjdGlvbiB0b3VjaGVzLiBBIHNlbGVjdGlvbiB0aGF0IGVuZHMgYXQgYSBsaW5lJ3Mgc3RhcnQgZG9lcyBub3QgdGFrZSB0aGF0IGxpbmUuICovXG5leHBvcnQgZnVuY3Rpb24gbGluZXNPZihkb2M6IHN0cmluZywgc2VsOiBTZWxlY3Rpb24pOiBMaW5lW10ge1xuICBjb25zdCBmcm9tID0gTWF0aC5taW4oc2VsLmFuY2hvciwgc2VsLmhlYWQpO1xuICBsZXQgdG8gPSBNYXRoLm1heChzZWwuYW5jaG9yLCBzZWwuaGVhZCk7XG4gIGlmICh0byA+IGZyb20gJiYgZG9jW3RvIC0gMV0gPT09ICdcXG4nKSB0by0tO1xuICBjb25zdCBsaW5lcyA9IFtsaW5lQXQoZG9jLCBmcm9tKV07XG4gIHdoaWxlIChsaW5lc1tsaW5lcy5sZW5ndGggLSAxXS50byA8IHRvKSBsaW5lcy5wdXNoKGxpbmVBdChkb2MsIGxpbmVzW2xpbmVzLmxlbmd0aCAtIDFdLnRvICsgMSkpO1xuICByZXR1cm4gbGluZXM7XG59XG5cbi8qKiBIb3cgbXVjaCBvZiBhIGxpbmUgaXMgcXVvdGUsIGxpc3QsIGNoZWNrYm94IG9yIGhlYWRpbmcgc2lnbnMgKGFuZCBpbmRlbnRhdGlvbik6IG1hcmtzIGdvIGFmdGVyIGl0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHByZWZpeExlbmd0aChsaW5lOiBzdHJpbmcpOiBudW1iZXIge1xuICByZXR1cm4gL15bIFxcdF0qKD86PlsgXFx0XSopKig/Oig/OlstKitdfFxcZCtbLildKSg/OlsgXFx0XSt8JCkoPzpcXFsuXFxdKD86WyBcXHRdK3wkKSk/KT8oPzojezEsNn0oPzpbIFxcdF0rfCQpKT8vLmV4ZWMobGluZSkhWzBdLmxlbmd0aDtcbn1cblxuLyoqIFNvcnRlZCBieSBwbGFjZSwgYW4gaW5zZXJ0aW9uIGJlZm9yZSBhIHJlbW92YWwgdGhhdCBzdGFydHMgdGhlcmUsIGFuZCBlYWNoIG9uZSBvbmNlLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHRpZHkoY2hhbmdlczogQ2hhbmdlW10pOiBDaGFuZ2VbXSB7XG4gIGNvbnN0IHNlZW4gPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgcmV0dXJuIFsuLi5jaGFuZ2VzXVxuICAgIC5zb3J0KChhLCBiKSA9PiBhLmZyb20gLSBiLmZyb20gfHwgYS50byAtIGIudG8pXG4gICAgLmZpbHRlcigoYykgPT4ge1xuICAgICAgY29uc3Qga2V5ID0gYCR7Yy5mcm9tfToke2MudG99OiR7Yy5pbnNlcnR9YDtcbiAgICAgIHJldHVybiAhc2Vlbi5oYXMoa2V5KSAmJiAhIXNlZW4uYWRkKGtleSk7XG4gICAgfSk7XG59XG5cbi8qKiBXaGVyZSBgcG9zYCBlbmRzIHVwLiBgYXNzb2NgIDEgc3RheXMgYWZ0ZXIgdGV4dCBpbnNlcnRlZCB0aGVyZSwgLTEgYmVmb3JlIGl0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG1hcFBvcyhjaGFuZ2VzOiBDaGFuZ2VbXSwgcG9zOiBudW1iZXIsIGFzc29jOiAxIHwgLTEpOiBudW1iZXIge1xuICBsZXQgZGVsdGEgPSAwO1xuICBmb3IgKGNvbnN0IGMgb2YgY2hhbmdlcykge1xuICAgIGlmIChjLnRvIDwgcG9zIHx8IChjLnRvID09PSBwb3MgJiYgKGMuZnJvbSA8IGMudG8gfHwgYXNzb2MgPiAwKSkpIGRlbHRhICs9IGMuaW5zZXJ0Lmxlbmd0aCAtIChjLnRvIC0gYy5mcm9tKTtcbiAgICBlbHNlIGlmIChjLmZyb20gPCBwb3MpIHJldHVybiBjLmZyb20gKyBkZWx0YSArIChhc3NvYyA+IDAgPyBjLmluc2VydC5sZW5ndGggOiAwKTtcbiAgfVxuICByZXR1cm4gcG9zICsgZGVsdGE7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBhcHBseUNoYW5nZXMoZG9jOiBzdHJpbmcsIGNoYW5nZXM6IENoYW5nZVtdKTogc3RyaW5nIHtcbiAgbGV0IG91dCA9ICcnO1xuICBsZXQgYXQgPSAwO1xuICBmb3IgKGNvbnN0IGMgb2YgY2hhbmdlcykge1xuICAgIG91dCArPSBkb2Muc2xpY2UoYXQsIGMuZnJvbSkgKyBjLmluc2VydDtcbiAgICBhdCA9IGMudG87XG4gIH1cbiAgcmV0dXJuIG91dCArIGRvYy5zbGljZShhdCk7XG59XG4iLCAiLy8gVGhlIGNoZWNrYm94IGNvbW1hbmQ6IGEgbGluZSBnZXRzIGEgYm94LCB0aGVuIGEgdGljaywgdGhlbiBsb3NlcyB0aGUgdGljay5cbmltcG9ydCB7IENoYW5nZSwgRWRpdCwgTGluZSwgU2VsZWN0aW9uLCBsaW5lc09mLCBtYXBQb3MsIHRpZHkgfSBmcm9tICcuL2VkaXQnO1xuXG4vKiogMSBpbmRlbnRhdGlvbiBhbmQgcXVvdGUgc2lnbnMsIDIgbGlzdCBzaWduIGFuZCBpdHMgc3BhY2UsIDMgd2hhdCBpcyBpbiB0aGUgYm94LiAqL1xuY29uc3QgSVRFTSA9IC9eKFsgXFx0XSooPzo+WyBcXHRdKikqKSgoPzpbLSorXXxcXGQrWy4pXSkoPzpbIFxcdF0rfCQpKT8oPzpcXFsoLilcXF0oPz1bIFxcdF18JCkpPy87XG5cbmV4cG9ydCBmdW5jdGlvbiB0b2dnbGVDaGVja2xpc3QoZG9jOiBzdHJpbmcsIHNlbGVjdGlvbnM6IFNlbGVjdGlvbltdKTogRWRpdCB7XG4gIGNvbnN0IGxpbmVzID0gbmV3IE1hcDxudW1iZXIsIExpbmU+KCk7XG4gIGZvciAoY29uc3Qgc2VsIG9mIHNlbGVjdGlvbnMpIHtcbiAgICBjb25zdCBvd24gPSBsaW5lc09mKGRvYywgc2VsKTtcbiAgICBmb3IgKGNvbnN0IGwgb2Ygb3duKSBpZiAob3duLmxlbmd0aCA9PT0gMSB8fCBsLnRleHQudHJpbSgpKSBsaW5lcy5zZXQobC5mcm9tLCBsKTtcbiAgfVxuICBjb25zdCBpdGVtcyA9IFsuLi5saW5lcy52YWx1ZXMoKV0ubWFwKChsaW5lKSA9PiAoeyBsaW5lLCBtOiBJVEVNLmV4ZWMobGluZS50ZXh0KSEgfSkpO1xuICBjb25zdCBib3hlZCA9IChtOiBSZWdFeHBFeGVjQXJyYXkpOiBib29sZWFuID0+ICEhbVsyXSAmJiBtWzNdICE9PSB1bmRlZmluZWQ7XG4gIGNvbnN0IHVuYm94ZWQgPSBpdGVtcy5maWx0ZXIoKGkpID0+ICFib3hlZChpLm0pKTtcbiAgY29uc3QgdGljayA9IGl0ZW1zLnNvbWUoKGkpID0+IGkubVszXSA9PT0gJyAnKSA/ICd4JyA6ICcgJztcbiAgY29uc3QgY2hhbmdlczogQ2hhbmdlW10gPSBbXTtcbiAgZm9yIChjb25zdCB7IGxpbmUsIG0gfSBvZiB1bmJveGVkLmxlbmd0aCA/IHVuYm94ZWQgOiBpdGVtcykge1xuICAgIGNvbnN0IGxpc3QgPSBsaW5lLmZyb20gKyBtWzFdLmxlbmd0aDtcbiAgICBpZiAoYm94ZWQobSkpIHtcbiAgICAgIGNvbnN0IGF0ID0gbGlzdCArIG1bMl0ubGVuZ3RoICsgMTtcbiAgICAgIGNoYW5nZXMucHVzaCh7IGZyb206IGF0LCB0bzogYXQgKyAxLCBpbnNlcnQ6IHRpY2sgfSk7XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgaWYgKCFtWzJdKSBjaGFuZ2VzLnB1c2goeyBmcm9tOiBsaXN0LCB0bzogbGlzdCwgaW5zZXJ0OiAnLSBbIF0gJyB9KTtcbiAgICBlbHNlIHtcbiAgICAgIGNvbnN0IGF0ID0gbGlzdCArIG1bMl0ubGVuZ3RoO1xuICAgICAgY29uc3QgZ2FwID0gL1sgXFx0XSQvLnRlc3QobVsyXSkgPyAnJyA6ICcgJztcbiAgICAgIGNoYW5nZXMucHVzaCh7IGZyb206IGF0LCB0bzogYXQsIGluc2VydDogYCR7Z2FwfVsgXSBgIH0pO1xuICAgIH1cbiAgfVxuICBjb25zdCBhbGwgPSB0aWR5KGNoYW5nZXMpO1xuICBjb25zdCBtb3ZlID0gKHA6IG51bWJlcik6IG51bWJlciA9PiBtYXBQb3MoYWxsLCBwLCAxKTtcbiAgcmV0dXJuIHsgY2hhbmdlczogYWxsLCBzZWxlY3Rpb25zOiBzZWxlY3Rpb25zLm1hcCgocykgPT4gKHsgYW5jaG9yOiBtb3ZlKHMuYW5jaG9yKSwgaGVhZDogbW92ZShzLmhlYWQpIH0pKSB9O1xufVxuIiwgIi8vIFRoZSBtYXJrZWQgc3RyZXRjaGVzIG9mIG9uZSBsaW5lIG9mIG1hcmtkb3duOiBlbm91Z2ggb2YgaXQgdG8ga25vdyB3aGF0IGlzIGJvbGQsIGl0YWxpYywgY29kZSBvciBhIGxpbmsuXG5cbmV4cG9ydCB0eXBlIEtpbmQgPSAnYm9sZCcgfCAnaXRhbGljJyB8ICdzdHJpa2UnIHwgJ2hpZ2hsaWdodCcgfCAnY29kZScgfCAnbGluayc7XG4vKiogT2Zmc2V0cyB3aXRoaW4gdGhlIGxpbmU6IHRoZSBvcGVuaW5nIG1hcmsgaXMgW2Zyb20sIHN0YXJ0KSwgdGhlIGNvbnRlbnQgW3N0YXJ0LCBlbmQpLCB0aGUgY2xvc2luZyBtYXJrIFtlbmQsIHRvKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU3BhbiB7IGtpbmQ6IEtpbmQ7IGZyb206IG51bWJlcjsgc3RhcnQ6IG51bWJlcjsgZW5kOiBudW1iZXI7IHRvOiBudW1iZXIgfVxuXG5jb25zdCBXT1JEID0gL1tcXHB7TH1cXHB7Tn1dL3U7XG5jb25zdCBMSU5LID0gLyE/XFxbKCg/OlxcXFwufFteXFxbXFxdXFxcXF18XFxbW15cXFtcXF1dKlxcXSkqKVxcXVxcKCg/OjxbXj5dKj58KD86W14oKVxcc118XFwoW14oKVxcc10qXFwpKSopKD86XFxzK1wiW15cIl0qXCIpP1xcKS95O1xuXG5pbnRlcmZhY2UgT3BlbiB7IGNoYXI6IHN0cmluZzsgZnJvbTogbnVtYmVyOyBsZWZ0OiBudW1iZXIgfVxuXG5leHBvcnQgZnVuY3Rpb24gc3BhbnNPZihsaW5lOiBzdHJpbmcpOiBTcGFuW10ge1xuICBjb25zdCBzcGFuczogU3BhbltdID0gW107XG4gIGNvbnN0IHN0YWNrOiBPcGVuW10gPSBbXTtcbiAgbGV0IGkgPSAwO1xuICB3aGlsZSAoaSA8IGxpbmUubGVuZ3RoKSB7XG4gICAgY29uc3QgY2hhciA9IGxpbmVbaV07XG4gICAgaWYgKGNoYXIgPT09ICdcXFxcJykgeyBpICs9IDI7IGNvbnRpbnVlOyB9XG4gICAgaWYgKGNoYXIgPT09ICdgJykge1xuICAgICAgY29uc3QgbiA9IHJ1bkxlbmd0aChsaW5lLCBpKTtcbiAgICAgIGNvbnN0IGVuZCA9IGNsb3NpbmdUaWNrcyhsaW5lLCBpICsgbiwgbik7XG4gICAgICBpZiAoZW5kICE9PSAtMSkge1xuICAgICAgICBzcGFucy5wdXNoKHsga2luZDogJ2NvZGUnLCBmcm9tOiBpLCBzdGFydDogaSArIG4sIGVuZCwgdG86IGVuZCArIG4gfSk7XG4gICAgICAgIGkgPSBlbmQgKyBuO1xuICAgICAgfSBlbHNlIGkgKz0gbjtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBpZiAoY2hhciA9PT0gJ1snKSB7XG4gICAgICBMSU5LLmxhc3RJbmRleCA9IGk7XG4gICAgICBjb25zdCBtID0gTElOSy5leGVjKGxpbmUpO1xuICAgICAgaWYgKG0pIHtcbiAgICAgICAgY29uc3Qgc3RhcnQgPSBpICsgMTtcbiAgICAgICAgY29uc3QgZW5kID0gc3RhcnQgKyBtWzFdLmxlbmd0aDtcbiAgICAgICAgc3BhbnMucHVzaCh7IGtpbmQ6ICdsaW5rJywgZnJvbTogaSwgc3RhcnQsIGVuZCwgdG86IGkgKyBtWzBdLmxlbmd0aCB9KTtcbiAgICAgICAgZm9yIChjb25zdCBzIG9mIHNwYW5zT2YobVsxXSkpIHNwYW5zLnB1c2goeyBraW5kOiBzLmtpbmQsIGZyb206IHMuZnJvbSArIHN0YXJ0LCBzdGFydDogcy5zdGFydCArIHN0YXJ0LCBlbmQ6IHMuZW5kICsgc3RhcnQsIHRvOiBzLnRvICsgc3RhcnQgfSk7XG4gICAgICAgIGkgKz0gbVswXS5sZW5ndGg7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoY2hhciAhPT0gJyonICYmIGNoYXIgIT09ICdfJyAmJiBjaGFyICE9PSAnficgJiYgY2hhciAhPT0gJz0nKSB7IGkrKzsgY29udGludWU7IH1cbiAgICBjb25zdCBuID0gcnVuTGVuZ3RoKGxpbmUsIGkpO1xuICAgIGNvbnN0IGJlZm9yZSA9IGxpbmVbaSAtIDFdID8/ICcgJztcbiAgICBjb25zdCBhZnRlciA9IGxpbmVbaSArIG5dID8/ICcgJztcbiAgICBjb25zdCBvcGVucyA9ICEvXFxzLy50ZXN0KGFmdGVyKSAmJiAhKGNoYXIgPT09ICdfJyAmJiBXT1JELnRlc3QoYmVmb3JlKSk7XG4gICAgY29uc3QgY2xvc2VzID0gIS9cXHMvLnRlc3QoYmVmb3JlKSAmJiAhKGNoYXIgPT09ICdfJyAmJiBXT1JELnRlc3QoYWZ0ZXIpKTtcbiAgICBjb25zdCBwYWlyID0gY2hhciA9PT0gJ34nIHx8IGNoYXIgPT09ICc9JztcbiAgICBsZXQgbGVmdCA9IHBhaXIgJiYgbiAhPT0gMiA/IDAgOiBuO1xuICAgIGxldCBhdCA9IGk7XG4gICAgd2hpbGUgKGNsb3NlcyAmJiBsZWZ0ID4gMCkge1xuICAgICAgbGV0IGsgPSBzdGFjay5sZW5ndGggLSAxO1xuICAgICAgd2hpbGUgKGsgPj0gMCAmJiBzdGFja1trXS5jaGFyICE9PSBjaGFyKSBrLS07XG4gICAgICBpZiAoayA8IDApIGJyZWFrO1xuICAgICAgY29uc3Qgb3BlbiA9IHN0YWNrW2tdO1xuICAgICAgY29uc3QgdXNlID0gb3Blbi5sZWZ0ID49IDIgJiYgbGVmdCA+PSAyID8gMiA6IDE7XG4gICAgICBjb25zdCBraW5kOiBLaW5kID0gY2hhciA9PT0gJ34nID8gJ3N0cmlrZScgOiBjaGFyID09PSAnPScgPyAnaGlnaGxpZ2h0JyA6IHVzZSA9PT0gMiA/ICdib2xkJyA6ICdpdGFsaWMnO1xuICAgICAgY29uc3Qgc3RhcnQgPSBvcGVuLmZyb20gKyBvcGVuLmxlZnQ7XG4gICAgICBzcGFucy5wdXNoKHsga2luZCwgZnJvbTogc3RhcnQgLSB1c2UsIHN0YXJ0LCBlbmQ6IGF0LCB0bzogYXQgKyB1c2UgfSk7XG4gICAgICBvcGVuLmxlZnQgLT0gdXNlO1xuICAgICAgbGVmdCAtPSB1c2U7XG4gICAgICBhdCArPSB1c2U7XG4gICAgICBzdGFjay5sZW5ndGggPSBvcGVuLmxlZnQgPyBrICsgMSA6IGs7XG4gICAgfVxuICAgIGlmIChvcGVucyAmJiBsZWZ0ID4gMCkgc3RhY2sucHVzaCh7IGNoYXIsIGZyb206IGF0LCBsZWZ0IH0pO1xuICAgIGkgKz0gbjtcbiAgfVxuICByZXR1cm4gc3BhbnM7XG59XG5cbmZ1bmN0aW9uIHJ1bkxlbmd0aChsaW5lOiBzdHJpbmcsIGk6IG51bWJlcik6IG51bWJlciB7XG4gIGxldCBuID0gMTtcbiAgd2hpbGUgKGxpbmVbaSArIG5dID09PSBsaW5lW2ldKSBuKys7XG4gIHJldHVybiBuO1xufVxuXG5mdW5jdGlvbiBjbG9zaW5nVGlja3MobGluZTogc3RyaW5nLCBmcm9tOiBudW1iZXIsIG46IG51bWJlcik6IG51bWJlciB7XG4gIGZvciAobGV0IGkgPSBsaW5lLmluZGV4T2YoJ2AnLCBmcm9tKTsgaSAhPT0gLTE7IGkgPSBsaW5lLmluZGV4T2YoJ2AnLCBpICsgcnVuTGVuZ3RoKGxpbmUsIGkpKSkgaWYgKHJ1bkxlbmd0aChsaW5lLCBpKSA9PT0gbikgcmV0dXJuIGk7XG4gIHJldHVybiAtMTtcbn1cbiIsICIvLyBCb2xkLCBpdGFsaWMsIHN0cmlrZXRocm91Z2gsIGhpZ2hsaWdodCBhbmQgY29kZTogcHV0IHRoZSBtYXJrcyBvbiwgb3IgdGFrZSB0aGVtIGF3YXkuXG5pbXBvcnQgeyBDaGFuZ2UsIEVkaXQsIExpbmUsIFNlbGVjdGlvbiwgbGluZUF0LCBsaW5lc09mLCBtYXBQb3MsIHByZWZpeExlbmd0aCwgdGlkeSB9IGZyb20gJy4vZWRpdCc7XG5pbXBvcnQgeyBTcGFuLCBzcGFuc09mIH0gZnJvbSAnLi9zcGFucyc7XG5cbmV4cG9ydCB0eXBlIE1hcmsgPSAnYm9sZCcgfCAnaXRhbGljJyB8ICdzdHJpa2UnIHwgJ2hpZ2hsaWdodCcgfCAnY29kZSc7XG5jb25zdCBTSUdOOiBSZWNvcmQ8TWFyaywgc3RyaW5nPiA9IHsgYm9sZDogJyoqJywgaXRhbGljOiAnKicsIHN0cmlrZTogJ35+JywgaGlnaGxpZ2h0OiAnPT0nLCBjb2RlOiAnYCcgfTtcblxuLyoqIEEgc3RyZXRjaCBvZiBvbmUgbGluZSB0aGF0IHRoZSBwcmVzcyBpcyBhYm91dCwgaW4gbGluZSBvZmZzZXRzLiAqL1xuaW50ZXJmYWNlIFBhcnQgeyBsaW5lOiBMaW5lOyBzcGFuczogU3BhbltdOyBmcm9tOiBudW1iZXI7IHRvOiBudW1iZXIgfVxuLyoqIFdoYXQgb25lIHNlbGVjdGlvbiBhc2tlZCBmb3I6IGl0cyBwYXJ0cywgb3IgdGhlIGVtcHR5IHNwb3Qgd2hlcmUgdGhlcmUgaXMgbm8gd29yZC4gKi9cbmludGVyZmFjZSBUYXJnZXQgeyBzZWw6IFNlbGVjdGlvbjsgcGFydHM6IFBhcnRbXTsgc3BvdD86IG51bWJlciB9XG5cbmV4cG9ydCBmdW5jdGlvbiB0b2dnbGVNYXJrKGRvYzogc3RyaW5nLCBzZWxlY3Rpb25zOiBTZWxlY3Rpb25bXSwgbWFyazogTWFyayk6IEVkaXQge1xuICBjb25zdCB0YXJnZXRzID0gc2VsZWN0aW9ucy5tYXAoKHNlbCkgPT4gdGFyZ2V0T2YoZG9jLCBzZWwpKTtcbiAgY29uc3QgcGFydHMgPSB0YXJnZXRzLmZsYXRNYXAoKHQpID0+IHQucGFydHMpO1xuICBjb25zdCBvZmYgPSBwYXJ0cy5sZW5ndGggPiAwICYmIHBhcnRzLmV2ZXJ5KChwKSA9PiBpc09uKHAsIG1hcmspKTtcbiAgY29uc3QgY2hhbmdlczogQ2hhbmdlW10gPSBbXTtcbiAgaWYgKG9mZikgZm9yIChjb25zdCBwIG9mIHBhcnRzKSByZW1vdmUocCwgbWFyaywgY2hhbmdlcyk7XG4gIGVsc2UgZm9yIChjb25zdCBwIG9mIG1lcmdlZChwYXJ0cy5maWx0ZXIoKHApID0+ICFpc09uKHAsIG1hcmspKSwgbWFyaykpIGFkZChwLCBtYXJrLCBjaGFuZ2VzKTtcbiAgZm9yIChjb25zdCB0IG9mIHRhcmdldHMpIGlmICh0LnNwb3QgIT09IHVuZGVmaW5lZCkgZW1wdHkoZG9jLCB0LCBtYXJrLCBjaGFuZ2VzKTtcbiAgY29uc3QgYWxsID0gdGlkeShjaGFuZ2VzKTtcblxuICBjb25zdCBuZXh0ID0gdGFyZ2V0cy5tYXAoKHQpOiBTZWxlY3Rpb24gPT4ge1xuICAgIGNvbnN0IHsgYW5jaG9yLCBoZWFkIH0gPSB0LnNlbDtcbiAgICBpZiAodC5zcG90ICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGNvbnN0IGF0ID0gZW1wdHlQYWlyKGRvYywgdC5zcG90LCBtYXJrKSA/IG1hcFBvcyhhbGwsIHQuc3BvdCwgLTEpIDogbWFwUG9zKGFsbCwgdC5zcG90LCAtMSkgKyBTSUdOW21hcmtdLmxlbmd0aDtcbiAgICAgIHJldHVybiB7IGFuY2hvcjogYXQsIGhlYWQ6IGF0IH07XG4gICAgfVxuICAgIGlmICghdC5wYXJ0cy5sZW5ndGgpIHJldHVybiB7IGFuY2hvcjogbWFwUG9zKGFsbCwgYW5jaG9yLCAxKSwgaGVhZDogbWFwUG9zKGFsbCwgaGVhZCwgMSkgfTtcbiAgICBjb25zdCBmaXJzdCA9IHQucGFydHNbMF07XG4gICAgY29uc3QgbGFzdCA9IHQucGFydHNbdC5wYXJ0cy5sZW5ndGggLSAxXTtcbiAgICBpZiAoYW5jaG9yID09PSBoZWFkKSB7XG4gICAgICAvLyBUaGUgY3Vyc29yIGtlZXBzIGl0cyBwbGFjZSBpbiB0aGUgd29yZCwgaW5zaWRlIHRoZSBtYXJrcy5cbiAgICAgIGNvbnN0IGF0ID0gbWFwUG9zKGFsbCwgYW5jaG9yLCBhbmNob3IgPT09IGZpcnN0LmxpbmUuZnJvbSArIGZpcnN0LmZyb20gPyAxIDogLTEpO1xuICAgICAgcmV0dXJuIHsgYW5jaG9yOiBhdCwgaGVhZDogYXQgfTtcbiAgICB9XG4gICAgY29uc3QgZnJvbSA9IG1hcFBvcyhhbGwsIGZpcnN0LmxpbmUuZnJvbSArIGZpcnN0LmZyb20sIDEpO1xuICAgIGNvbnN0IHRvID0gTWF0aC5tYXgoZnJvbSwgbWFwUG9zKGFsbCwgbGFzdC5saW5lLmZyb20gKyBsYXN0LnRvLCAtMSkpO1xuICAgIHJldHVybiBhbmNob3IgPCBoZWFkID8geyBhbmNob3I6IGZyb20sIGhlYWQ6IHRvIH0gOiB7IGFuY2hvcjogdG8sIGhlYWQ6IGZyb20gfTtcbiAgfSk7XG4gIHJldHVybiB7IGNoYW5nZXM6IGFsbCwgc2VsZWN0aW9uczogbmV4dCB9O1xufVxuXG5mdW5jdGlvbiB0YXJnZXRPZihkb2M6IHN0cmluZywgc2VsOiBTZWxlY3Rpb24pOiBUYXJnZXQge1xuICBpZiAoc2VsLmFuY2hvciAhPT0gc2VsLmhlYWQpIHtcbiAgICBjb25zdCBsbyA9IE1hdGgubWluKHNlbC5hbmNob3IsIHNlbC5oZWFkKTtcbiAgICBjb25zdCBoaSA9IE1hdGgubWF4KHNlbC5hbmNob3IsIHNlbC5oZWFkKTtcbiAgICBjb25zdCBwYXJ0czogUGFydFtdID0gW107XG4gICAgZm9yIChjb25zdCBsaW5lIG9mIGxpbmVzT2YoZG9jLCBzZWwpKSB7XG4gICAgICBsZXQgZnJvbSA9IE1hdGgubWF4KGxvIC0gbGluZS5mcm9tLCBwcmVmaXhMZW5ndGgobGluZS50ZXh0KSk7XG4gICAgICBsZXQgdG8gPSBNYXRoLm1pbihoaSAtIGxpbmUuZnJvbSwgbGluZS50ZXh0Lmxlbmd0aCk7XG4gICAgICB3aGlsZSAoZnJvbSA8IHRvICYmIC9cXHMvLnRlc3QobGluZS50ZXh0W2Zyb21dKSkgZnJvbSsrO1xuICAgICAgd2hpbGUgKHRvID4gZnJvbSAmJiAvXFxzLy50ZXN0KGxpbmUudGV4dFt0byAtIDFdKSkgdG8tLTtcbiAgICAgIGlmIChmcm9tIDwgdG8pIHBhcnRzLnB1c2goeyBsaW5lLCBzcGFuczogc3BhbnNPZihsaW5lLnRleHQpLCBmcm9tLCB0byB9KTtcbiAgICB9XG4gICAgcmV0dXJuIHsgc2VsLCBwYXJ0cyB9O1xuICB9XG4gIGNvbnN0IGxpbmUgPSBsaW5lQXQoZG9jLCBzZWwuaGVhZCk7XG4gIGNvbnN0IHByZWZpeCA9IHByZWZpeExlbmd0aChsaW5lLnRleHQpO1xuICBjb25zdCBhdCA9IE1hdGgubWF4KHNlbC5oZWFkIC0gbGluZS5mcm9tLCBwcmVmaXgpO1xuICBjb25zdCB3b3JkID0gd29yZEFyb3VuZChsaW5lLnRleHQsIGF0LCBwcmVmaXgpO1xuICBpZiAod29yZCkgcmV0dXJuIHsgc2VsLCBwYXJ0czogW3sgbGluZSwgc3BhbnM6IHNwYW5zT2YobGluZS50ZXh0KSwgLi4ud29yZCB9XSB9O1xuICByZXR1cm4geyBzZWwsIHBhcnRzOiBbXSwgc3BvdDogbGluZS5mcm9tICsgYXQgfTtcbn1cblxuZnVuY3Rpb24gd29yZEFyb3VuZCh0ZXh0OiBzdHJpbmcsIGF0OiBudW1iZXIsIG1pbjogbnVtYmVyKTogeyBmcm9tOiBudW1iZXI7IHRvOiBudW1iZXIgfSB8IG51bGwge1xuICBmb3IgKGNvbnN0IG0gb2YgdGV4dC5tYXRjaEFsbCgvW1xccHtMfVxccHtNfVxccHtOfV9dKyg/OlsnXHUyMDE5XVtcXHB7TH1cXHB7TX1cXHB7Tn1fXSspKi9ndSkpIHtcbiAgICBsZXQgZnJvbSA9IG0uaW5kZXghO1xuICAgIGxldCB0byA9IGZyb20gKyBtWzBdLmxlbmd0aDtcbiAgICB3aGlsZSAodGV4dFtmcm9tXSA9PT0gJ18nKSBmcm9tKys7XG4gICAgd2hpbGUgKHRvID4gZnJvbSAmJiB0ZXh0W3RvIC0gMV0gPT09ICdfJykgdG8tLTtcbiAgICBpZiAoZnJvbSA+PSBtaW4gJiYgZnJvbSA8IHRvICYmIGZyb20gPD0gYXQgJiYgYXQgPD0gdG8pIHJldHVybiB7IGZyb20sIHRvIH07XG4gIH1cbiAgcmV0dXJuIG51bGw7XG59XG5cbi8qKiBUaGUgc3BhbiBvZiB0aGlzIGtpbmQgdGhhdCBob2xkcyB0aGUgd2hvbGUgcGFydCwgbWFya3MgaW5jbHVkZWQuICovXG5jb25zdCBob2xkZXIgPSAocDogUGFydCwgbWFyazogTWFyayk6IFNwYW4gfCB1bmRlZmluZWQgPT4gcC5zcGFucy5maW5kKChzKSA9PiBzLmtpbmQgPT09IG1hcmsgJiYgcy5mcm9tIDw9IHAuZnJvbSAmJiBwLnRvIDw9IHMudG8pO1xuXG4vKiogVGhlIHNwYW5zIG9mIHRoaXMga2luZCBpbnNpZGUgdGhlIHBhcnQuICovXG5jb25zdCBpbnNpZGUgPSAocDogUGFydCwgbWFyazogTWFyayk6IFNwYW5bXSA9PiBwLnNwYW5zLmZpbHRlcigocykgPT4gcy5raW5kID09PSBtYXJrICYmIHMuZnJvbSA+PSBwLmZyb20gJiYgcy50byA8PSBwLnRvKTtcblxuLyoqIEhlbGQgYnkgb25lIG1hcmtlZCBzdHJldGNoLCBvciBtYWRlIG9ubHkgb2YgbWFya2VkIHN0cmV0Y2hlcyBhbmQgdGhlIHNwYWNlIGJldHdlZW4gdGhlbS4gKi9cbmZ1bmN0aW9uIGlzT24ocDogUGFydCwgbWFyazogTWFyayk6IGJvb2xlYW4ge1xuICBpZiAoaG9sZGVyKHAsIG1hcmspKSByZXR1cm4gdHJ1ZTtcbiAgY29uc3Qgc3BhbnMgPSBpbnNpZGUocCwgbWFyayk7XG4gIGlmICghc3BhbnMubGVuZ3RoKSByZXR1cm4gZmFsc2U7XG4gIGZvciAobGV0IGkgPSBwLmZyb207IGkgPCBwLnRvOyBpKyspIHtcbiAgICBpZiAoL1tcXHB7TH1cXHB7Tn1dL3UudGVzdChwLmxpbmUudGV4dFtpXSkgJiYgIXNwYW5zLnNvbWUoKHMpID0+IGkgPj0gcy5mcm9tICYmIGkgPCBzLnRvKSkgcmV0dXJuIGZhbHNlO1xuICB9XG4gIHJldHVybiB0cnVlO1xufVxuXG5mdW5jdGlvbiB1bm1hcmsocDogUGFydCwgc3BhbjogU3BhbiwgY2hhbmdlczogQ2hhbmdlW10pOiB2b2lkIHtcbiAgY2hhbmdlcy5wdXNoKHsgZnJvbTogcC5saW5lLmZyb20gKyBzcGFuLmZyb20sIHRvOiBwLmxpbmUuZnJvbSArIHNwYW4uc3RhcnQsIGluc2VydDogJycgfSk7XG4gIGNoYW5nZXMucHVzaCh7IGZyb206IHAubGluZS5mcm9tICsgc3Bhbi5lbmQsIHRvOiBwLmxpbmUuZnJvbSArIHNwYW4udG8sIGluc2VydDogJycgfSk7XG59XG5cbmZ1bmN0aW9uIHJlbW92ZShwOiBQYXJ0LCBtYXJrOiBNYXJrLCBjaGFuZ2VzOiBDaGFuZ2VbXSk6IHZvaWQge1xuICBjb25zdCBoZWxkID0gaG9sZGVyKHAsIG1hcmspO1xuICBmb3IgKGNvbnN0IHNwYW4gb2YgaGVsZCA/IFtoZWxkXSA6IGluc2lkZShwLCBtYXJrKSkgdW5tYXJrKHAsIHNwYW4sIGNoYW5nZXMpO1xufVxuXG4vKipcbiAqIFdpZGVucyB0aGUgcGFydCBzbyB0aGUgbmV3IG1hcmtzIGNyb3NzIG5vIG90aGVyOiBhIG1hcmssIGxpbmsgb3IgY29kZSBoYWxmIGluc2lkZSBpcyB0YWtlbiB3aG9sZSwgYW5kIGEgc3RyZXRjaCBvZlxuICogdGhlIHNhbWUga2luZCByaWdodCBuZXh0IHRvIGl0IGlzIGpvaW5lZC5cbiAqL1xuZnVuY3Rpb24gd2lkZW4ocDogUGFydCwgbWFyazogTWFyayk6IFBhcnQge1xuICBsZXQgeyBmcm9tLCB0byB9ID0gcDtcbiAgZm9yIChsZXQgYWdhaW4gPSB0cnVlOyBhZ2FpbjspIHtcbiAgICBhZ2FpbiA9IGZhbHNlO1xuICAgIGZvciAoY29uc3QgcyBvZiBwLnNwYW5zKSB7XG4gICAgICBjb25zdCB0b3VjaGVzID0gcy5raW5kID09PSBtYXJrICYmIChzLnRvID09PSBmcm9tIHx8IHMuZnJvbSA9PT0gdG8pO1xuICAgICAgY29uc3Qgb3ZlcmxhcHMgPSBzLmZyb20gPCB0byAmJiBzLnRvID4gZnJvbTtcbiAgICAgIGNvbnN0IHdpdGhpbiA9IGZyb20gPj0gcy5zdGFydCAmJiB0byA8PSBzLmVuZCAmJiAhKHMua2luZCA9PT0gJ2NvZGUnICYmIG1hcmsgIT09ICdjb2RlJyk7XG4gICAgICBjb25zdCBhcm91bmQgPSBmcm9tIDw9IHMuZnJvbSAmJiB0byA+PSBzLnRvO1xuICAgICAgaWYgKGFyb3VuZCB8fCAoIXRvdWNoZXMgJiYgKCFvdmVybGFwcyB8fCB3aXRoaW4pKSkgY29udGludWU7XG4gICAgICBmcm9tID0gTWF0aC5taW4oZnJvbSwgcy5mcm9tKTtcbiAgICAgIHRvID0gTWF0aC5tYXgodG8sIHMudG8pO1xuICAgICAgYWdhaW4gPSB0cnVlO1xuICAgIH1cbiAgfVxuICByZXR1cm4geyAuLi5wLCBmcm9tLCB0byB9O1xufVxuXG5mdW5jdGlvbiBtZXJnZWQocGFydHM6IFBhcnRbXSwgbWFyazogTWFyayk6IFBhcnRbXSB7XG4gIGNvbnN0IG91dDogUGFydFtdID0gW107XG4gIGZvciAoY29uc3QgcCBvZiBwYXJ0cy5tYXAoKHgpID0+IHdpZGVuKHgsIG1hcmspKS5zb3J0KChhLCBiKSA9PiBhLmxpbmUuZnJvbSArIGEuZnJvbSAtIChiLmxpbmUuZnJvbSArIGIuZnJvbSkpKSB7XG4gICAgY29uc3QgbGFzdCA9IG91dFtvdXQubGVuZ3RoIC0gMV07XG4gICAgaWYgKGxhc3QgJiYgbGFzdC5saW5lLmZyb20gPT09IHAubGluZS5mcm9tICYmIHAuZnJvbSA8PSBsYXN0LnRvKSBsYXN0LnRvID0gTWF0aC5tYXgobGFzdC50bywgcC50byk7XG4gICAgZWxzZSBvdXQucHVzaChwKTtcbiAgfVxuICByZXR1cm4gb3V0O1xufVxuXG5mdW5jdGlvbiBhZGQocDogUGFydCwgbWFyazogTWFyaywgY2hhbmdlczogQ2hhbmdlW10pOiB2b2lkIHtcbiAgbGV0IG9wZW4gPSBTSUdOW21hcmtdO1xuICBsZXQgY2xvc2UgPSBvcGVuO1xuICBpZiAobWFyayA9PT0gJ2NvZGUnKSB7XG4gICAgLy8gQSBiYWNrdGljayBpbnNpZGUgbmVlZHMgYSBsb25nZXIgZmVuY2UuXG4gICAgY29uc3QgdGV4dCA9IHAubGluZS50ZXh0LnNsaWNlKHAuZnJvbSwgcC50byk7XG4gICAgY29uc3QgbG9uZ2VzdCA9IE1hdGgubWF4KDAsIC4uLih0ZXh0Lm1hdGNoKC9gKy9nKSA/PyBbXSkubWFwKChyKSA9PiByLmxlbmd0aCkpO1xuICAgIGNvbnN0IHBhZCA9IHRleHQuc3RhcnRzV2l0aCgnYCcpIHx8IHRleHQuZW5kc1dpdGgoJ2AnKSA/ICcgJyA6ICcnO1xuICAgIG9wZW4gPSAnYCcucmVwZWF0KGxvbmdlc3QgKyAxKSArIHBhZDtcbiAgICBjbG9zZSA9IHBhZCArICdgJy5yZXBlYXQobG9uZ2VzdCArIDEpO1xuICB9XG4gIGNoYW5nZXMucHVzaCh7IGZyb206IHAubGluZS5mcm9tICsgcC5mcm9tLCB0bzogcC5saW5lLmZyb20gKyBwLmZyb20sIGluc2VydDogb3BlbiB9KTtcbiAgaWYgKG1hcmsgIT09ICdjb2RlJykgZm9yIChjb25zdCBzcGFuIG9mIGluc2lkZShwLCBtYXJrKSkgdW5tYXJrKHAsIHNwYW4sIGNoYW5nZXMpO1xuICBjaGFuZ2VzLnB1c2goeyBmcm9tOiBwLmxpbmUuZnJvbSArIHAudG8sIHRvOiBwLmxpbmUuZnJvbSArIHAudG8sIGluc2VydDogY2xvc2UgfSk7XG59XG5cbi8qKiBUaGUgY3Vyc29yIGFscmVhZHkgc2l0cyBiZXR3ZWVuIGFuIGVtcHR5IHBhaXIgb2YgdGhlc2UgbWFya3MuICovXG5mdW5jdGlvbiBlbXB0eVBhaXIoZG9jOiBzdHJpbmcsIGF0OiBudW1iZXIsIG1hcms6IE1hcmspOiBib29sZWFuIHtcbiAgY29uc3QgY2hhciA9IFNJR05bbWFya11bMF07XG4gIGxldCBuID0gMDtcbiAgd2hpbGUgKGRvY1thdCAtIG4gLSAxXSA9PT0gY2hhciAmJiBkb2NbYXQgKyBuXSA9PT0gY2hhcikgbisrO1xuICBpZiAobWFyayA9PT0gJ2l0YWxpYycpIHJldHVybiBuICUgMiA9PT0gMTtcbiAgcmV0dXJuIG4gPj0gU0lHTlttYXJrXS5sZW5ndGg7XG59XG5cbi8qKiBObyB3b3JkIGF0IHRoZSBjdXJzb3I6IGFuIGVtcHR5IHBhaXIgdG8gdHlwZSBpbiwgb3IgdGhlIHBhaXIgdGhhdCBpcyB0aGVyZSBnb2VzLiAqL1xuZnVuY3Rpb24gZW1wdHkoZG9jOiBzdHJpbmcsIHQ6IFRhcmdldCwgbWFyazogTWFyaywgY2hhbmdlczogQ2hhbmdlW10pOiB2b2lkIHtcbiAgY29uc3QgYXQgPSB0LnNwb3QhO1xuICBjb25zdCBuID0gU0lHTlttYXJrXS5sZW5ndGg7XG4gIGlmIChlbXB0eVBhaXIoZG9jLCBhdCwgbWFyaykpIGNoYW5nZXMucHVzaCh7IGZyb206IGF0IC0gbiwgdG86IGF0LCBpbnNlcnQ6ICcnIH0sIHsgZnJvbTogYXQsIHRvOiBhdCArIG4sIGluc2VydDogJycgfSk7XG4gIGVsc2UgY2hhbmdlcy5wdXNoKHsgZnJvbTogYXQsIHRvOiBhdCwgaW5zZXJ0OiBTSUdOW21hcmtdICsgU0lHTlttYXJrXSB9KTtcbn1cbiIsICIvLyBJbnNlcnQgbGluazogYFt0ZXh0XShhZGRyZXNzKWAgYXJvdW5kIHRoZSB3b3Jkcywgb3IgdGFrZSB0aGUgbGluayBvZmYgYWdhaW4uXG5pbXBvcnQgeyBDaGFuZ2UsIEVkaXQsIFNlbGVjdGlvbiwgbGluZUF0LCBsaW5lc09mLCBtYXBQb3MsIHByZWZpeExlbmd0aCwgdGlkeSB9IGZyb20gJy4vZWRpdCc7XG5pbXBvcnQgeyBzcGFuc09mIH0gZnJvbSAnLi9zcGFucyc7XG5cbi8qKiBUaGUgY2xpcGJvYXJkJ3MgdGV4dCBpZiBpdCBpcyBvbmUgd2ViIGFkZHJlc3MgYW5kIG5vdGhpbmcgZWxzZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiB3ZWJBZGRyZXNzKHRleHQ6IHN0cmluZyB8IG51bGwgfCB1bmRlZmluZWQpOiBzdHJpbmcgfCBudWxsIHtcbiAgY29uc3QgdCA9ICh0ZXh0ID8/ICcnKS50cmltKCk7XG4gIHJldHVybiAvXmh0dHBzPzpcXC9cXC9bXlxcczw+XSskL2kudGVzdCh0KSA/IHQgOiBudWxsO1xufVxuXG4vKiogQW4gYWRkcmVzcyBhIG1hcmtkb3duIGxpbmsgY2FuIGhvbGQ6IGJyYWNrZXRzIHRoYXQgZG8gbm90IHBhaXIgdXAgd291bGQgZW5kIGl0IGVhcmx5LiAqL1xuZnVuY3Rpb24gc2FmZSh1cmw6IHN0cmluZyk6IHN0cmluZyB7XG4gIGxldCBkZXB0aCA9IDA7XG4gIGZvciAoY29uc3QgYyBvZiB1cmwpIHtcbiAgICBpZiAoYyA9PT0gJygnKSBkZXB0aCsrO1xuICAgIGVsc2UgaWYgKGMgPT09ICcpJyAmJiAtLWRlcHRoIDwgMCkgYnJlYWs7XG4gIH1cbiAgcmV0dXJuIGRlcHRoID09PSAwID8gdXJsIDogdXJsLnJlcGxhY2UoL1xcKC9nLCAnJTI4JykucmVwbGFjZSgvXFwpL2csICclMjknKTtcbn1cblxuLyoqIFdoZXJlIGEgc2VsZWN0aW9uIGdvZXMgYWZ0ZXIgdGhlIGNoYW5nZXM6IGEgcGxhY2UgaW4gdGhlIG9sZCB0ZXh0LCBhbmQgaG93IGZhciBpbnRvIHdoYXQgd2FzIGluc2VydGVkIHRoZXJlLiAqL1xuaW50ZXJmYWNlIFNwb3QgeyBhdDogbnVtYmVyOyBhc3NvYzogMSB8IC0xOyBwbHVzOiBudW1iZXIgfVxuY29uc3Qgc3BvdCA9IChhdDogbnVtYmVyLCBhc3NvYzogMSB8IC0xLCBwbHVzID0gMCk6IFNwb3QgPT4gKHsgYXQsIGFzc29jLCBwbHVzIH0pO1xuXG5leHBvcnQgZnVuY3Rpb24gaW5zZXJ0TGluayhkb2M6IHN0cmluZywgc2VsZWN0aW9uczogU2VsZWN0aW9uW10sIGNsaXBib2FyZD86IHN0cmluZyB8IG51bGwpOiBFZGl0IHtcbiAgY29uc3QgdXJsID0gd2ViQWRkcmVzcyhjbGlwYm9hcmQpO1xuICBjb25zdCBhZGRyZXNzID0gdXJsID8gc2FmZSh1cmwpIDogJyc7XG4gIGNvbnN0IGNoYW5nZXM6IENoYW5nZVtdID0gW107XG4gIGNvbnN0IHNwb3RzOiBbU3BvdCwgU3BvdF1bXSA9IFtdO1xuICBjb25zdCBjdXJzb3IgPSAoczogU3BvdCk6IHZvaWQgPT4gdm9pZCBzcG90cy5wdXNoKFtzLCBzXSk7XG5cbiAgLyoqIFRoZSBsaW5rIGFyb3VuZCBbZnJvbSwgdG8pIG9mIHRoZSBsaW5lLCBpZiB0aGVyZSBpcyBvbmUuICovXG4gIGNvbnN0IGxpbmtBdCA9IChmcm9tOiBudW1iZXIsIHRvOiBudW1iZXIpOiBib29sZWFuID0+IHtcbiAgICBjb25zdCBsaW5lID0gbGluZUF0KGRvYywgZnJvbSk7XG4gICAgY29uc3QgbGluayA9IHNwYW5zT2YobGluZS50ZXh0KS5maW5kKChzKSA9PiBzLmtpbmQgPT09ICdsaW5rJyAmJiBsaW5lLnRleHRbcy5mcm9tXSA9PT0gJ1snICYmIHMuZnJvbSA8PSBmcm9tIC0gbGluZS5mcm9tICYmIHRvIC0gbGluZS5mcm9tIDw9IHMudG8pO1xuICAgIGlmICghbGluaykgcmV0dXJuIGZhbHNlO1xuICAgIGNoYW5nZXMucHVzaCh7IGZyb206IGxpbmUuZnJvbSArIGxpbmsuZnJvbSwgdG86IGxpbmUuZnJvbSArIGxpbmsuc3RhcnQsIGluc2VydDogJycgfSk7XG4gICAgY2hhbmdlcy5wdXNoKHsgZnJvbTogbGluZS5mcm9tICsgbGluay5lbmQsIHRvOiBsaW5lLmZyb20gKyBsaW5rLnRvLCBpbnNlcnQ6ICcnIH0pO1xuICAgIHNwb3RzLnB1c2goW3Nwb3QobGluZS5mcm9tICsgbGluay5zdGFydCwgMSksIHNwb3QobGluZS5mcm9tICsgbGluay5lbmQsIC0xKV0pO1xuICAgIHJldHVybiB0cnVlO1xuICB9O1xuXG4gIGZvciAoY29uc3Qgc2VsIG9mIHNlbGVjdGlvbnMpIHtcbiAgICBjb25zdCBsbyA9IE1hdGgubWluKHNlbC5hbmNob3IsIHNlbC5oZWFkKTtcbiAgICBjb25zdCBoaSA9IE1hdGgubWF4KHNlbC5hbmNob3IsIHNlbC5oZWFkKTtcbiAgICBpZiAobG8gPT09IGhpKSB7XG4gICAgICBpZiAobGlua0F0KGxvLCBsbykgJiYgc3BvdHMubGVuZ3RoKSB7XG4gICAgICAgIGNvbnN0IFtzdGFydF0gPSBzcG90cy5wb3AoKSE7XG4gICAgICAgIGN1cnNvcihsbyA8IHN0YXJ0LmF0ID8gc3RhcnQgOiBzcG90KGxvLCAtMSkpO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIGNvbnN0IGxpbmUgPSBsaW5lQXQoZG9jLCBsbyk7XG4gICAgICBjb25zdCBhdCA9IE1hdGgubWF4KGxvLCBsaW5lLmZyb20gKyBwcmVmaXhMZW5ndGgobGluZS50ZXh0KSk7XG4gICAgICBjaGFuZ2VzLnB1c2goeyBmcm9tOiBhdCwgdG86IGF0LCBpbnNlcnQ6IGBbXSgke2FkZHJlc3N9KWAgfSk7XG4gICAgICBjdXJzb3Ioc3BvdChhdCwgLTEsIDEpKTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICBmb3IgKGNvbnN0IGxpbmUgb2YgbGluZXNPZihkb2MsIHNlbCkpIHtcbiAgICAgIGxldCBmcm9tID0gTWF0aC5tYXgobG8gLSBsaW5lLmZyb20sIHByZWZpeExlbmd0aChsaW5lLnRleHQpKTtcbiAgICAgIGxldCB0byA9IE1hdGgubWluKGhpIC0gbGluZS5mcm9tLCBsaW5lLnRleHQubGVuZ3RoKTtcbiAgICAgIHdoaWxlIChmcm9tIDwgdG8gJiYgL1xccy8udGVzdChsaW5lLnRleHRbZnJvbV0pKSBmcm9tKys7XG4gICAgICB3aGlsZSAodG8gPiBmcm9tICYmIC9cXHMvLnRlc3QobGluZS50ZXh0W3RvIC0gMV0pKSB0by0tO1xuICAgICAgaWYgKGZyb20gPj0gdG8pIGNvbnRpbnVlO1xuICAgICAgY29uc3QgYSA9IGxpbmUuZnJvbSArIGZyb207XG4gICAgICBjb25zdCBiID0gbGluZS5mcm9tICsgdG87XG4gICAgICBpZiAobGlua0F0KGEsIGIpKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IG93biA9IHdlYkFkZHJlc3MobGluZS50ZXh0LnNsaWNlKGZyb20sIHRvKSk7XG4gICAgICBpZiAob3duKSB7XG4gICAgICAgIC8vIEEgc2VsZWN0ZWQgYWRkcmVzcyBiZWNvbWVzIHRoZSBsaW5rJ3MgYWRkcmVzcywgcmVhZHkgZm9yIGl0cyB3b3Jkcy5cbiAgICAgICAgY2hhbmdlcy5wdXNoKHsgZnJvbTogYSwgdG86IGIsIGluc2VydDogYFtdKCR7c2FmZShvd24pfSlgIH0pO1xuICAgICAgICBjdXJzb3Ioc3BvdChhLCAtMSwgMSkpO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIGNoYW5nZXMucHVzaCh7IGZyb206IGEsIHRvOiBhLCBpbnNlcnQ6ICdbJyB9LCB7IGZyb206IGIsIHRvOiBiLCBpbnNlcnQ6IGBdKCR7YWRkcmVzc30pYCB9KTtcbiAgICAgIGN1cnNvcih1cmwgPyBzcG90KGIsIDEpIDogc3BvdChiLCAtMSwgMikpO1xuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFsbCA9IHRpZHkoY2hhbmdlcyk7XG4gIGNvbnN0IHBsYWNlID0gKHM6IFNwb3QpOiBudW1iZXIgPT4gbWFwUG9zKGFsbCwgcy5hdCwgcy5hc3NvYykgKyBzLnBsdXM7XG4gIHJldHVybiB7IGNoYW5nZXM6IGFsbCwgc2VsZWN0aW9uczogc3BvdHMubWFwKChbYSwgYl0pID0+ICh7IGFuY2hvcjogcGxhY2UoYSksIGhlYWQ6IHBsYWNlKGIpIH0pKSB9O1xufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBRUEsc0JBQW9DOzs7QUNNN0IsU0FBUyxPQUFPLEtBQWEsS0FBbUI7QUFDckQsUUFBTSxPQUFPLElBQUksWUFBWSxNQUFNLE1BQU0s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
