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
  default: () => NoteEmbedsPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian2 = require("obsidian");

// src/reading.ts
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");

// src/cut.ts
var DEPTH = 3;
var draws = (chain, path) => chain.length <= DEPTH && !chain.includes(path);
function parts(src) {
  const link = src.split("|")[0].trim();
  const hash = link.indexOf("#");
  return hash < 0 ? { path: link, subpath: "" } : { path: link.slice(0, hash).trim(), subpath: link.slice(hash) };
}
function withoutIds(text) {
  let fence = "";
  return text.split("\n").flatMap((line) => {
    const mark = /^\s*(?:>\s*)*(`{3,}|~{3,})/.exec(line)?.[1] ?? "";
    if (fence) {
      if (mark.startsWith(fence)) fence = "";
      return [line];
    }
    if (mark) fence = mark;
    if (/^\s*\^[\w-]+\s*$/.test(line)) return [];
    return [line.replace(/\s+\^[\w-]+[ \t\r]*$/, "")];
  }).join("\n");
}
function dedent(text) {
  const indent = /^[ \t]*/.exec(text)[0];
  return indent ? text.split("\n").map((l) => l.startsWith(indent) ? l.slice(indent.length) : l).join("\n") : text;
}
function cut(data, meta, found) {
  let text;
  if (found) {
    const from = found.start.offset - (found.type === "block" ? found.start.col : 0);
    text = data.slice(from, found.end?.offset ?? data.length);
    if (found.type === "block") text = dedent(text);
  } else {
    text = data.slice(meta?.frontmatterPosition?.end.offset ?? 0);
  }
  text = withoutIds(text).replace(/^(?:[ \t\r]*\n)+/, "").trimEnd();
  return text.startsWith("---") ? `
${text}` : text;
}

// src/reading.ts
var chains = /* @__PURE__ */ new WeakMap();
function chainAt(el, sourcePath) {
  for (let at = el; at; at = at.parentElement) {
    const chain = chains.get(at);
    if (chain) return chain;
  }
  return [sourcePath];
}
var inEditor = (el) => !!el.closest(".cm-editor, .cm-embed-block, .inline-embed");
async function fillEmbeds(app, root, ctx) {
  if (inEditor(root)) return;
  const drawing = [];
  for (const el of Array.from(root.querySelectorAll("span.internal-embed:not(.image-embed)"))) {
    const src = el.getAttribute("src");
    if (!src || el.classList.contains("note-embeds")) continue;
    const { path } = parts(src);
    const file = path ? app.metadataCache.getFirstLinkpathDest(path, ctx.sourcePath) : app.vault.getAbstractFileByPath(ctx.sourcePath);
    if (file instanceof import_obsidian.TFile ? file.extension !== "md" : /\.(?!md$)[a-z0-9]{1,5}$/i.test(path)) continue;
    el.classList.add("note-embeds", "markdown-embed", "is-loaded");
    const embed = new Embed(app, el, src, ctx.sourcePath, chainAt(root, ctx.sourcePath));
    ctx.addChild(embed);
    drawing.push(embed.draw());
  }
  await Promise.all(drawing);
}
var Embed = class extends import_obsidian.MarkdownRenderChild {
  constructor(app, el, src, sourcePath, chain) {
    super(el);
    this.app = app;
    this.src = src;
    this.sourcePath = sourcePath;
    this.chain = chain;
  }
  app;
  src;
  sourcePath;
  chain;
  file = null;
  body = null;
  turn = 0;
  onload() {
    const { metadataCache, vault } = this.app;
    this.registerEvent(
      metadataCache.on("changed", (file, data, cache) => {
        if (file === this.file || !this.file && this.find() === file) void this.draw(data, cache);
      })
    );
    this.registerEvent(metadataCache.on("deleted", (file) => file === this.file && void this.draw()));
    this.registerEvent(vault.on("rename", (file) => file === this.file && void this.draw()));
  }
  find() {
    const { path } = parts(this.src);
    const file = path ? this.app.metadataCache.getFirstLinkpathDest(path, this.sourcePath) : this.app.vault.getAbstractFileByPath(this.sourcePath);
    return file instanceof import_obsidian.TFile ? file : null;
  }
  async draw(data, cache) {
    const turn = ++this.turn;
    const { path, subpath } = parts(this.src);
    const file = this.find();
    this.file = file;
    if (!file) return this.say(`${path} could not be found`);
    const name = file.basename;
    const part = subpath.startsWith("#^") ? "" : subpath.split("#").filter(Boolean).join(" \u203A ");
    const title = part ? `${name} \u203A ${part}` : name;
    if (!draws(this.chain, file.path)) return this.link(file.path + subpath, title);
    const text = data ?? await this.app.vault.cachedRead(file);
    const meta = cache ?? this.app.metadataCache.getFileCache(file);
    if (turn !== this.turn) return;
    const found = subpath && meta ? (0, import_obsidian.resolveSubpath)(meta, subpath) : null;
    if (subpath && !found) return this.say(`${subpath.replace(/^#/, "").split("#").join(" \u203A ")} could not be found in ${name}`);
    const el = this.clear();
    const head = el.createDiv({ cls: "note-embeds-head" });
    const label = import_helenite.ui.statusText(head, title);
    (0, import_obsidian.setTooltip)(label, title);
    import_helenite.ui.button(head, {
      variant: "icon",
      icon: "arrow-up-right",
      label: `Open ${name}`,
      onClick: () => void this.app.workspace.openLinkText(file.path + subpath, this.sourcePath)
    });
    const shown = cut(text, meta, found);
    if (!shown) {
      import_helenite.ui.statusText(el.createDiv(), "This note is empty");
      return;
    }
    const content = el.createDiv({ cls: "markdown-embed-content" });
    const target = content.createDiv({ cls: "markdown-rendered" });
    for (const type of ["click", "mouseover"]) content.addEventListener(type, stopAtLinks);
    chains.set(target, [...this.chain, file.path]);
    this.body = this.addChild(new import_obsidian.Component());
    await import_obsidian.MarkdownRenderer.render(this.app, shown, target, file.path, this.body);
    for (const box of Array.from(target.querySelectorAll("input.task-list-item-checkbox"))) box.disabled = true;
  }
  clear() {
    if (this.body) this.removeChild(this.body);
    this.body = null;
    this.containerEl.replaceChildren();
    return this.containerEl;
  }
  say(words) {
    import_helenite.ui.statusText(this.clear(), words);
  }
  link(href, words) {
    const a = this.clear().createEl("a", { cls: "internal-link", text: words, href });
    a.setAttribute("data-href", href);
  }
};
function stopAtLinks(evt) {
  if (evt.target.closest?.("a.internal-link, a.tag")) evt.stopPropagation();
}

// src/main.ts
var NoteEmbedsPlugin = class extends import_obsidian2.Plugin {
  onload() {
    this.registerMarkdownPostProcessor((el, ctx) => fillEmbeds(this.app, el, ctx));
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL3JlYWRpbmcudHMiLCAiLi4vc3JjL2N1dC50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gTm90ZXMgaW4gbm90ZXM6IGEgbm90ZSBlbWJlZGRlZCB3aXRoICFbW1x1MjAyNl1dIGlzIGRyYXduIGluIFJlYWRpbmcgdmlldywgd2hvbGUgb3Igb25lIGhlYWRpbmcgb3IgYmxvY2sgb2YgaXQuXG5pbXBvcnQgeyBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBmaWxsRW1iZWRzIH0gZnJvbSAnLi9yZWFkaW5nJztcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgTm90ZUVtYmVkc1BsdWdpbiBleHRlbmRzIFBsdWdpbiB7XG4gIG9ubG9hZCgpOiB2b2lkIHtcbiAgICB0aGlzLnJlZ2lzdGVyTWFya2Rvd25Qb3N0UHJvY2Vzc29yKChlbCwgY3R4KSA9PiBmaWxsRW1iZWRzKHRoaXMuYXBwLCBlbCwgY3R4KSk7XG4gIH1cbn1cbiIsICIvLyBSZWFkaW5nIHZpZXcgbGVhdmVzIGEgbWFya2VkLCBlbXB0eSBwbGFjZSBmb3IgZWFjaCBub3RlIGVtYmVkZGVkIGluIGEgcGFnZTogdGhpcyBkcmF3cyB0aGUgbm90ZSB0aGVyZS5cbmltcG9ydCB7XG4gIE1hcmtkb3duUmVuZGVyQ2hpbGQsXG4gIE1hcmtkb3duUmVuZGVyZXIsXG4gIHJlc29sdmVTdWJwYXRoLFxuICBzZXRUb29sdGlwLFxuICBDb21wb25lbnQsXG4gIFRGaWxlLFxuICB0eXBlIEFwcCxcbiAgdHlwZSBDYWNoZWRNZXRhZGF0YSxcbiAgdHlwZSBNYXJrZG93blBvc3RQcm9jZXNzb3JDb250ZXh0LFxufSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGN1dCwgZHJhd3MsIHBhcnRzLCB0eXBlIEZvdW5kIH0gZnJvbSAnLi9jdXQnO1xuXG4vKiogVGhlIG5vdGVzIGFyb3VuZCBlYWNoIHBsYWNlIGEgbm90ZSB3YXMgZHJhd24gaW50bywgdGhlIHBhZ2UgZmlyc3QuICovXG5jb25zdCBjaGFpbnMgPSBuZXcgV2Vha01hcDxIVE1MRWxlbWVudCwgc3RyaW5nW10+KCk7XG5cbmZ1bmN0aW9uIGNoYWluQXQoZWw6IEhUTUxFbGVtZW50LCBzb3VyY2VQYXRoOiBzdHJpbmcpOiBzdHJpbmdbXSB7XG4gIGZvciAobGV0IGF0OiBIVE1MRWxlbWVudCB8IG51bGwgPSBlbDsgYXQ7IGF0ID0gYXQucGFyZW50RWxlbWVudCkge1xuICAgIGNvbnN0IGNoYWluID0gY2hhaW5zLmdldChhdCk7XG4gICAgaWYgKGNoYWluKSByZXR1cm4gY2hhaW47XG4gIH1cbiAgcmV0dXJuIFtzb3VyY2VQYXRoXTtcbn1cblxuLyoqIFRoZSBlZGl0b3IgZHJhd3MgaXRzIG93biBlbWJlZHMsIGFuZCBydW5zIHRoZSBzYW1lIHBvc3QgcHJvY2Vzc29ycyBpbnNpZGUgdGhlbS4gKi9cbmNvbnN0IGluRWRpdG9yID0gKGVsOiBIVE1MRWxlbWVudCk6IGJvb2xlYW4gPT4gISFlbC5jbG9zZXN0KCcuY20tZWRpdG9yLCAuY20tZW1iZWQtYmxvY2ssIC5pbmxpbmUtZW1iZWQnKTtcblxuLyoqIFRoZSBwYWdlIHdhaXRzIGZvciB0aGlzIGJlZm9yZSBpdCBpcyBzY3JvbGxlZCB0byBhIGhlYWRpbmcgb3IgYSBsaW5lLCBzbyB3aGF0IGlzIGRyYXduIGxhdGUgY2Fubm90IHB1c2ggdGhhdCBhd2F5LiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGZpbGxFbWJlZHMoYXBwOiBBcHAsIHJvb3Q6IEhUTUxFbGVtZW50LCBjdHg6IE1hcmtkb3duUG9zdFByb2Nlc3NvckNvbnRleHQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGluRWRpdG9yKHJvb3QpKSByZXR1cm47XG4gIGNvbnN0IGRyYXdpbmc6IFByb21pc2U8dm9pZD5bXSA9IFtdO1xuICBmb3IgKGNvbnN0IGVsIG9mIEFycmF5LmZyb20ocm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50Pignc3Bhbi5pbnRlcm5hbC1lbWJlZDpub3QoLmltYWdlLWVtYmVkKScpKSkge1xuICAgIGNvbnN0IHNyYyA9IGVsLmdldEF0dHJpYnV0ZSgnc3JjJyk7XG4gICAgaWYgKCFzcmMgfHwgZWwuY2xhc3NMaXN0LmNvbnRhaW5zKCdub3RlLWVtYmVkcycpKSBjb250aW51ZTtcbiAgICBjb25zdCB7IHBhdGggfSA9IHBhcnRzKHNyYyk7XG4gICAgY29uc3QgZmlsZSA9IHBhdGggPyBhcHAubWV0YWRhdGFDYWNoZS5nZXRGaXJzdExpbmtwYXRoRGVzdChwYXRoLCBjdHguc291cmNlUGF0aCkgOiBhcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKGN0eC5zb3VyY2VQYXRoKTtcbiAgICAvLyBBIFBERiwgYSBzb3VuZCBvciBhIHZpZGVvIGlzIG5vdCBhIG5vdGUsIGZvdW5kIG9yIG5vdC5cbiAgICBpZiAoZmlsZSBpbnN0YW5jZW9mIFRGaWxlID8gZmlsZS5leHRlbnNpb24gIT09ICdtZCcgOiAvXFwuKD8hbWQkKVthLXowLTldezEsNX0kL2kudGVzdChwYXRoKSkgY29udGludWU7XG4gICAgZWwuY2xhc3NMaXN0LmFkZCgnbm90ZS1lbWJlZHMnLCAnbWFya2Rvd24tZW1iZWQnLCAnaXMtbG9hZGVkJyk7XG4gICAgY29uc3QgZW1iZWQgPSBuZXcgRW1iZWQoYXBwLCBlbCwgc3JjLCBjdHguc291cmNlUGF0aCwgY2hhaW5BdChyb290LCBjdHguc291cmNlUGF0aCkpO1xuICAgIGN0eC5hZGRDaGlsZChlbWJlZCk7XG4gICAgZHJhd2luZy5wdXNoKGVtYmVkLmRyYXcoKSk7XG4gIH1cbiAgYXdhaXQgUHJvbWlzZS5hbGwoZHJhd2luZyk7XG59XG5cbi8qKiBPbmUgZW1iZWQ6IGRyYXduIGFnYWluIHdoZW4gaXRzIG5vdGUgY2hhbmdlcywgdW50aWwgdGhlIHBhZ2UgbGV0cyBnbyBvZiBpdC4gKi9cbmNsYXNzIEVtYmVkIGV4dGVuZHMgTWFya2Rvd25SZW5kZXJDaGlsZCB7XG4gIHByaXZhdGUgZmlsZTogVEZpbGUgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBib2R5OiBDb21wb25lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSB0dXJuID0gMDtcblxuICBjb25zdHJ1Y3RvcihcbiAgICBwcml2YXRlIGFwcDogQXBwLFxuICAgIGVsOiBIVE1MRWxlbWVudCxcbiAgICBwcml2YXRlIHNyYzogc3RyaW5nLFxuICAgIHByaXZhdGUgc291cmNlUGF0aDogc3RyaW5nLFxuICAgIHByaXZhdGUgY2hhaW46IHN0cmluZ1tdLFxuICApIHtcbiAgICBzdXBlcihlbCk7XG4gIH1cblxuICBvbmxvYWQoKTogdm9pZCB7XG4gICAgY29uc3QgeyBtZXRhZGF0YUNhY2hlLCB2YXVsdCB9ID0gdGhpcy5hcHA7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KFxuICAgICAgbWV0YWRhdGFDYWNoZS5vbignY2hhbmdlZCcsIChmaWxlLCBkYXRhLCBjYWNoZSkgPT4ge1xuICAgICAgICAvLyBBIG5vdGUgdGhhdCB3YXMgbm90IHRoZXJlIG1heSBoYXZlIGp1c3QgYmVlbiB3cml0dGVuLlxuICAgICAgICBpZiAoZmlsZSA9PT0gdGhpcy5maWxlIHx8ICghdGhpcy5maWxlICYmIHRoaXMuZmluZCgpID09PSBmaWxlKSkgdm9pZCB0aGlzLmRyYXcoZGF0YSwgY2FjaGUpO1xuICAgICAgfSksXG4gICAgKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQobWV0YWRhdGFDYWNoZS5vbignZGVsZXRlZCcsIChmaWxlKSA9PiBmaWxlID09PSB0aGlzLmZpbGUgJiYgdm9pZCB0aGlzLmRyYXcoKSkpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh2YXVsdC5vbigncmVuYW1lJywgKGZpbGUpID0+IGZpbGUgPT09IHRoaXMuZmlsZSAmJiB2b2lkIHRoaXMuZHJhdygpKSk7XG4gIH1cblxuICBwcml2YXRlIGZpbmQoKTogVEZpbGUgfCBudWxsIHtcbiAgICBjb25zdCB7IHBhdGggfSA9IHBhcnRzKHRoaXMuc3JjKTtcbiAgICBjb25zdCBmaWxlID0gcGF0aCA/IHRoaXMuYXBwLm1ldGFkYXRhQ2FjaGUuZ2V0Rmlyc3RMaW5rcGF0aERlc3QocGF0aCwgdGhpcy5zb3VyY2VQYXRoKSA6IHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aCh0aGlzLnNvdXJjZVBhdGgpO1xuICAgIHJldHVybiBmaWxlIGluc3RhbmNlb2YgVEZpbGUgPyBmaWxlIDogbnVsbDtcbiAgfVxuXG4gIGFzeW5jIGRyYXcoZGF0YT86IHN0cmluZywgY2FjaGU/OiBDYWNoZWRNZXRhZGF0YSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IHR1cm4gPSArK3RoaXMudHVybjtcbiAgICBjb25zdCB7IHBhdGgsIHN1YnBhdGggfSA9IHBhcnRzKHRoaXMuc3JjKTtcbiAgICBjb25zdCBmaWxlID0gdGhpcy5maW5kKCk7XG4gICAgdGhpcy5maWxlID0gZmlsZTtcbiAgICBpZiAoIWZpbGUpIHJldHVybiB0aGlzLnNheShgJHtwYXRofSBjb3VsZCBub3QgYmUgZm91bmRgKTtcbiAgICBjb25zdCBuYW1lID0gZmlsZS5iYXNlbmFtZTtcbiAgICBjb25zdCBwYXJ0ID0gc3VicGF0aC5zdGFydHNXaXRoKCcjXicpID8gJycgOiBzdWJwYXRoLnNwbGl0KCcjJykuZmlsdGVyKEJvb2xlYW4pLmpvaW4oJyBcdTIwM0EgJyk7XG4gICAgY29uc3QgdGl0bGUgPSBwYXJ0ID8gYCR7bmFtZX0gXHUyMDNBICR7cGFydH1gIDogbmFtZTtcbiAgICBpZiAoIWRyYXdzKHRoaXMuY2hhaW4sIGZpbGUucGF0aCkpIHJldHVybiB0aGlzLmxpbmsoZmlsZS5wYXRoICsgc3VicGF0aCwgdGl0bGUpO1xuXG4gICAgY29uc3QgdGV4dCA9IGRhdGEgPz8gKGF3YWl0IHRoaXMuYXBwLnZhdWx0LmNhY2hlZFJlYWQoZmlsZSkpO1xuICAgIGNvbnN0IG1ldGEgPSBjYWNoZSA/PyB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlKTtcbiAgICBpZiAodHVybiAhPT0gdGhpcy50dXJuKSByZXR1cm47XG4gICAgY29uc3QgZm91bmQgPSBzdWJwYXRoICYmIG1ldGEgPyAocmVzb2x2ZVN1YnBhdGgobWV0YSwgc3VicGF0aCkgYXMgdW5rbm93biBhcyBGb3VuZCB8IG51bGwpIDogbnVsbDtcbiAgICBpZiAoc3VicGF0aCAmJiAhZm91bmQpIHJldHVybiB0aGlzLnNheShgJHtzdWJwYXRoLnJlcGxhY2UoL14jLywgJycpLnNwbGl0KCcjJykuam9pbignIFx1MjAzQSAnKX0gY291bGQgbm90IGJlIGZvdW5kIGluICR7bmFtZX1gKTtcblxuICAgIGNvbnN0IGVsID0gdGhpcy5jbGVhcigpO1xuICAgIGNvbnN0IGhlYWQgPSBlbC5jcmVhdGVEaXYoeyBjbHM6ICdub3RlLWVtYmVkcy1oZWFkJyB9KTtcbiAgICBjb25zdCBsYWJlbCA9IHVpLnN0YXR1c1RleHQoaGVhZCwgdGl0bGUpO1xuICAgIHNldFRvb2x0aXAobGFiZWwsIHRpdGxlKTtcbiAgICB1aS5idXR0b24oaGVhZCwge1xuICAgICAgdmFyaWFudDogJ2ljb24nLFxuICAgICAgaWNvbjogJ2Fycm93LXVwLXJpZ2h0JyxcbiAgICAgIGxhYmVsOiBgT3BlbiAke25hbWV9YCxcbiAgICAgIG9uQ2xpY2s6ICgpID0+IHZvaWQgdGhpcy5hcHAud29ya3NwYWNlLm9wZW5MaW5rVGV4dChmaWxlLnBhdGggKyBzdWJwYXRoLCB0aGlzLnNvdXJjZVBhdGgpLFxuICAgIH0pO1xuXG4gICAgY29uc3Qgc2hvd24gPSBjdXQodGV4dCwgbWV0YSwgZm91bmQpO1xuICAgIGlmICghc2hvd24pIHtcbiAgICAgIHVpLnN0YXR1c1RleHQoZWwuY3JlYXRlRGl2KCksICdUaGlzIG5vdGUgaXMgZW1wdHknKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgY29udGVudCA9IGVsLmNyZWF0ZURpdih7IGNsczogJ21hcmtkb3duLWVtYmVkLWNvbnRlbnQnIH0pO1xuICAgIGNvbnN0IHRhcmdldCA9IGNvbnRlbnQuY3JlYXRlRGl2KHsgY2xzOiAnbWFya2Rvd24tcmVuZGVyZWQnIH0pO1xuICAgIC8vIEEgbGluayBpbiBoZXJlIGlzIHRoaXMgbm90ZSdzOiB0aGUgcGFnZSBhcm91bmQgaXQgbXVzdCBub3Qgb3BlbiBpdCBhIHNlY29uZCB0aW1lLCBmcm9tIHRoZSB3cm9uZyBub3RlLlxuICAgIGZvciAoY29uc3QgdHlwZSBvZiBbJ2NsaWNrJywgJ21vdXNlb3ZlciddKSBjb250ZW50LmFkZEV2ZW50TGlzdGVuZXIodHlwZSwgc3RvcEF0TGlua3MpO1xuICAgIGNoYWlucy5zZXQodGFyZ2V0LCBbLi4udGhpcy5jaGFpbiwgZmlsZS5wYXRoXSk7XG4gICAgdGhpcy5ib2R5ID0gdGhpcy5hZGRDaGlsZChuZXcgQ29tcG9uZW50KCkpO1xuICAgIGF3YWl0IE1hcmtkb3duUmVuZGVyZXIucmVuZGVyKHRoaXMuYXBwLCBzaG93biwgdGFyZ2V0LCBmaWxlLnBhdGgsIHRoaXMuYm9keSk7XG4gICAgLy8gQSB0aWNrIHdvdWxkIGJlIHdyaXR0ZW4gdG8gdGhlIG5vdGUgYmVpbmcgcmVhZCwgbm90IHRvIHRoaXMgb25lLlxuICAgIGZvciAoY29uc3QgYm94IG9mIEFycmF5LmZyb20odGFyZ2V0LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTElucHV0RWxlbWVudD4oJ2lucHV0LnRhc2stbGlzdC1pdGVtLWNoZWNrYm94JykpKSBib3guZGlzYWJsZWQgPSB0cnVlO1xuICB9XG5cbiAgcHJpdmF0ZSBjbGVhcigpOiBIVE1MRWxlbWVudCB7XG4gICAgaWYgKHRoaXMuYm9keSkgdGhpcy5yZW1vdmVDaGlsZCh0aGlzLmJvZHkpO1xuICAgIHRoaXMuYm9keSA9IG51bGw7XG4gICAgdGhpcy5jb250YWluZXJFbC5yZXBsYWNlQ2hpbGRyZW4oKTtcbiAgICByZXR1cm4gdGhpcy5jb250YWluZXJFbDtcbiAgfVxuXG4gIHByaXZhdGUgc2F5KHdvcmRzOiBzdHJpbmcpOiB2b2lkIHtcbiAgICB1aS5zdGF0dXNUZXh0KHRoaXMuY2xlYXIoKSwgd29yZHMpO1xuICB9XG5cbiAgcHJpdmF0ZSBsaW5rKGhyZWY6IHN0cmluZywgd29yZHM6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IGEgPSB0aGlzLmNsZWFyKCkuY3JlYXRlRWwoJ2EnLCB7IGNsczogJ2ludGVybmFsLWxpbmsnLCB0ZXh0OiB3b3JkcywgaHJlZiB9KTtcbiAgICBhLnNldEF0dHJpYnV0ZSgnZGF0YS1ocmVmJywgaHJlZik7XG4gIH1cbn1cblxuZnVuY3Rpb24gc3RvcEF0TGlua3MoZXZ0OiBFdmVudCk6IHZvaWQge1xuICBpZiAoKGV2dC50YXJnZXQgYXMgSFRNTEVsZW1lbnQpLmNsb3Nlc3Q/LignYS5pbnRlcm5hbC1saW5rLCBhLnRhZycpKSBldnQuc3RvcFByb3BhZ2F0aW9uKCk7XG59XG4iLCAiLy8gV2hhdCBvZiBhbiBlbWJlZGRlZCBub3RlIGlzIHNob3duLiBQbGFpbiBmdW5jdGlvbnM6IHRoZSBhcHAncyBgcmVzb2x2ZVN1YnBhdGhgIGlzIGFza2VkIGJ5IHRoZSBjYWxsZXIuXG5cbi8qKiBUaGUgcGFydHMgb2YgYHJlc29sdmVTdWJwYXRoYCdzIGFuc3dlciB0aGF0IGFyZSByZWFkLiAqL1xuZXhwb3J0IGludGVyZmFjZSBGb3VuZCB7XG4gIHR5cGU6IHN0cmluZztcbiAgc3RhcnQ6IHsgb2Zmc2V0OiBudW1iZXI7IGNvbDogbnVtYmVyIH07XG4gIGVuZDogeyBvZmZzZXQ6IG51bWJlciB9IHwgbnVsbDtcbiAgbGlzdD86IHVua25vd247XG59XG5leHBvcnQgaW50ZXJmYWNlIE1ldGEge1xuICBmcm9udG1hdHRlclBvc2l0aW9uPzogeyBlbmQ6IHsgb2Zmc2V0OiBudW1iZXIgfSB9O1xufVxuXG4vKiogSG93IG1hbnkgbm90ZXMgbWF5IGJlIGluc2lkZSBvbmUgYW5vdGhlciBiZWZvcmUgdGhlIG5leHQgaXMgb25seSBhIGxpbmsuICovXG5leHBvcnQgY29uc3QgREVQVEggPSAzO1xuXG4vKiogV2hldGhlciBgcGF0aGAgaXMgZHJhd24gaW5zaWRlIGBjaGFpbmAgKHRoZSBwYWdlIGZpcnN0LCB0aGVuIGVhY2ggbm90ZSBhcm91bmQgdGhpcyBwbGFjZSkgb3IgbGVmdCBhcyBhIGxpbmsuICovXG5leHBvcnQgY29uc3QgZHJhd3MgPSAoY2hhaW46IHN0cmluZ1tdLCBwYXRoOiBzdHJpbmcpOiBib29sZWFuID0+IGNoYWluLmxlbmd0aCA8PSBERVBUSCAmJiAhY2hhaW4uaW5jbHVkZXMocGF0aCk7XG5cbi8qKiBgIVtbTm90ZSNQYXJ0fHNob3duXV1gIGFzIHRoZSBub3RlJ3MgcGF0aCBhbmQgaXRzIGAjYCBwYXJ0LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnRzKHNyYzogc3RyaW5nKTogeyBwYXRoOiBzdHJpbmc7IHN1YnBhdGg6IHN0cmluZyB9IHtcbiAgY29uc3QgbGluayA9IHNyYy5zcGxpdCgnfCcpWzBdIS50cmltKCk7XG4gIGNvbnN0IGhhc2ggPSBsaW5rLmluZGV4T2YoJyMnKTtcbiAgcmV0dXJuIGhhc2ggPCAwID8geyBwYXRoOiBsaW5rLCBzdWJwYXRoOiAnJyB9IDogeyBwYXRoOiBsaW5rLnNsaWNlKDAsIGhhc2gpLnRyaW0oKSwgc3VicGF0aDogbGluay5zbGljZShoYXNoKSB9O1xufVxuXG4vKiogQmxvY2sgaWRzIGFyZSBhZGRyZXNzZXMsIG5vdCB3b3Jkcy4gRmVuY2VkIGNvZGUga2VlcHMgd2hhdCBpdCBzYXlzLiAqL1xuZnVuY3Rpb24gd2l0aG91dElkcyh0ZXh0OiBzdHJpbmcpOiBzdHJpbmcge1xuICBsZXQgZmVuY2UgPSAnJztcbiAgcmV0dXJuIHRleHRcbiAgICAuc3BsaXQoJ1xcbicpXG4gICAgLmZsYXRNYXAoKGxpbmUpID0+IHtcbiAgICAgIGNvbnN0IG1hcmsgPSAvXlxccyooPzo+XFxzKikqKGB7Myx9fH57Myx9KS8uZXhlYyhsaW5lKT8uWzFdID8/ICcnO1xuICAgICAgaWYgKGZlbmNlKSB7XG4gICAgICAgIGlmIChtYXJrLnN0YXJ0c1dpdGgoZmVuY2UpKSBmZW5jZSA9ICcnO1xuICAgICAgICByZXR1cm4gW2xpbmVdO1xuICAgICAgfVxuICAgICAgaWYgKG1hcmspIGZlbmNlID0gbWFyaztcbiAgICAgIGlmICgvXlxccypcXF5bXFx3LV0rXFxzKiQvLnRlc3QobGluZSkpIHJldHVybiBbXTtcbiAgICAgIHJldHVybiBbbGluZS5yZXBsYWNlKC9cXHMrXFxeW1xcdy1dK1sgXFx0XFxyXSokLywgJycpXTtcbiAgICB9KVxuICAgIC5qb2luKCdcXG4nKTtcbn1cblxuLyoqIEEgbGlzdCBpdGVtIGN1dCBvdXQgb2YgYSBkZWVwZXIgbGlzdCB3b3VsZCByZWFkIGFzIGNvZGU6IHRha2UgaXRzIGluZGVudCBvZmYgZXZlcnkgbGluZS4gKi9cbmZ1bmN0aW9uIGRlZGVudCh0ZXh0OiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBpbmRlbnQgPSAvXlsgXFx0XSovLmV4ZWModGV4dCkhWzBdO1xuICByZXR1cm4gaW5kZW50ID8gdGV4dC5zcGxpdCgnXFxuJykubWFwKChsKSA9PiAobC5zdGFydHNXaXRoKGluZGVudCkgPyBsLnNsaWNlKGluZGVudC5sZW5ndGgpIDogbCkpLmpvaW4oJ1xcbicpIDogdGV4dDtcbn1cblxuLyoqIFRoZSB0ZXh0IHRvIGRyYXc6IHRoZSBub3RlIHdpdGhvdXQgaXRzIHByb3BlcnRpZXMsIG9yIHRoZSBmb3VuZCBoZWFkaW5nIHdpdGggd2hhdCBpcyB1bmRlciBpdCwgb3IgdGhlIGZvdW5kIGJsb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGN1dChkYXRhOiBzdHJpbmcsIG1ldGE6IE1ldGEgfCBudWxsLCBmb3VuZDogRm91bmQgfCBudWxsKTogc3RyaW5nIHtcbiAgbGV0IHRleHQ6IHN0cmluZztcbiAgaWYgKGZvdW5kKSB7XG4gICAgY29uc3QgZnJvbSA9IGZvdW5kLnN0YXJ0Lm9mZnNldCAtIChmb3VuZC50eXBlID09PSAnYmxvY2snID8gZm91bmQuc3RhcnQuY29sIDogMCk7XG4gICAgdGV4dCA9IGRhdGEuc2xpY2UoZnJvbSwgZm91bmQuZW5kPy5vZmZzZXQgPz8gZGF0YS5sZW5ndGgpO1xuICAgIGlmIChmb3VuZC50eXBlID09PSAnYmxvY2snKSB0ZXh0ID0gZGVkZW50KHRleHQpO1xuICB9IGVsc2Uge1xuICAgIHRleHQgPSBkYXRhLnNsaWNlKG1ldGE/LmZyb250bWF0dGVyUG9zaXRpb24/LmVuZC5vZmZzZXQgPz8gMCk7XG4gIH1cbiAgdGV4dCA9IHdpdGhvdXRJZHModGV4dCkucmVwbGFjZSgvXig/OlsgXFx0XFxyXSpcXG4pKy8sICcnKS50cmltRW5kKCk7XG4gIC8vIEEgbGVhZGluZyBydWxlIHdvdWxkIGJlIHJlYWQgYXMgdGhlIHN0YXJ0IG9mIHByb3BlcnRpZXMuXG4gIHJldHVybiB0ZXh0LnN0YXJ0c1dpdGgoJy0tLScpID8gYFxcbiR7dGV4dH1gIDogdGV4dDtcbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUNBLElBQUFBLG1CQUF1Qjs7O0FDQXZCLHNCQVVPO0FBQ1Asc0JBQW1COzs7QUNFWixJQUFNLFFBQVE7QUFHZCxJQUFNLFFBQVEsQ0FBQyxPQUFpQixTQUEwQixNQUFNLFVBQVUsU0FBUyxDQUFDLE1BQU0sU0FBUyxJQUFJO0FBR3ZHLFNBQVMsTUFBTSxLQUFnRDtBQUNwRSxRQUFNLE9BQU8sSUFBSSxNQUFNLEdBQUcsRUFBRSxDQUFDLEVBQUcsS0FBSztBQUNyQyxRQUFNLE9BQU8sS0FBSyxRQUFRLEdBQUc7QUFDN0IsU0FBTyxPQUFPLElBQUksRUFBRSxNQUFNLE1BQU0sU0FBUyxHQUFHLElBQUksRUFBRSxNQUFNLEtBQUssTUFBTSxHQUFHLElBQUksRUFBRSxLQUFLLEdBQUcsU0FBUyxLQUFLLE1BQU0sSUFBSSxFQUFFO0FBQ2hIO0FBR0EsU0FBUyxXQUFXLE1BQXNCO0FBQ3hDLE1BQUksUUFBUTtBQUNaLFNBQU8sS0FDSixNQUFNLElBQUksRUFDVixRQUFRLENBQUMsU0FBUztBQUNqQixVQUFNLE9BQU8sNkJBQTZCLEtBQUssSUFBSSxJQUFJLENBQUMsS0FBSztBQUM3RCxRQUFJLE9BQU87QUFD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
