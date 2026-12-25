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
  default: () => NotePicturesPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian2 = require("obsidian");

// src/pick.ts
var PICTURE_EXTENSIONS = ["png", "jpg", "jpeg", "gif", "svg", "webp", "bmp", "avif"];
var TYPE_EXTENSION = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "image/webp": "webp",
  "image/bmp": "bmp",
  "image/avif": "avif"
};
var MAX_NAME_BYTES = 180;
function pictureExtension(file) {
  const byType = TYPE_EXTENSION[file.type];
  const dot = file.name.lastIndexOf(".");
  const byName = dot >= 0 ? file.name.slice(dot + 1).toLowerCase() : "";
  if (byType) return byName && TYPE_EXTENSION[file.type] === (byName === "jpeg" ? "jpg" : byName) ? byName : byType;
  return !file.type && PICTURE_EXTENSIONS.includes(byName) ? byName : null;
}
function picturesOf(data) {
  if (!data || data.getData?.("text/plain")) return [];
  return Array.from(data.files ?? []).filter((f) => pictureExtension(f) !== null);
}
var two = (n) => String(n).padStart(2, "0");
function stamp(d) {
  return `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
}
function shorten(name) {
  const encoder = new TextEncoder();
  let out = "";
  let bytes = 0;
  for (const ch of name) {
    bytes += encoder.encode(ch).length;
    if (bytes > MAX_NAME_BYTES) break;
    out += ch;
  }
  return out.trim();
}
function fileName(file, how, now) {
  const extension = pictureExtension(file) ?? "png";
  let base = "";
  if (how === "drop") {
    const dot = file.name.lastIndexOf(".");
    const stem = dot > 0 ? file.name.slice(0, dot) : file.name;
    base = shorten(stem.replace(/[\u0000-\u001f[\]#^|\\/:*?"<>]+/g, " ").replace(/\s+/g, " ").replace(/^[. ]+/, "").trim());
  }
  return `${base || `Pasted image ${stamp(now)}`}.${extension}`;
}

// src/reading.ts
var decode = (s) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};
function picture(app, el, target, alt, sourcePath) {
  const path = target.split(/[#^|]/)[0];
  const file = app.metadataCache.getFirstLinkpathDest(path, sourcePath);
  if (!file) return null;
  const img = el.ownerDocument.createElement("img");
  img.className = "note-pictures-img";
  img.src = app.vault.getResourcePath(file);
  img.alt = !alt || /^\d+(x\d+)?$/.test(alt) ? file.name : alt;
  return img;
}
function missing(el, target) {
  el.classList.add("note-pictures-missing");
  el.textContent = `${target.split(/[#^|]/)[0]} could not be found`;
}
function fillPictures(app, root, ctx) {
  for (const el of Array.from(root.querySelectorAll("span.internal-embed.image-embed"))) {
    const target = el.getAttribute("src");
    if (!target || el.querySelector("img") || el.classList.contains("note-pictures-missing")) continue;
    const img = picture(app, el, target, el.getAttribute("alt") ?? "", ctx.sourcePath);
    el.classList.add("is-loaded");
    if (img) el.appendChild(img);
    else missing(el, target);
  }
  for (const el of Array.from(root.querySelectorAll("img"))) {
    const src = el.getAttribute("src") ?? "";
    if (!src || /^([a-z][a-z0-9+.-]*:|\/\/)/i.test(src)) continue;
    const target = decode(src);
    if (!PICTURE_EXTENSIONS.includes(target.split(/[?#]/)[0].split(".").pop().toLowerCase())) continue;
    const img = picture(app, el, target, el.getAttribute("alt") ?? "", ctx.sourcePath);
    if (img) el.replaceWith(img);
    else {
      const span = el.ownerDocument.createElement("span");
      missing(span, target);
      el.replaceWith(span);
    }
  }
}

// src/save.ts
var import_helenite = require("helenite");

// src/folder.ts
var KEY = "attachmentFolderPath";
var FALLBACK = "Attachments";
function isSet(vault) {
  if (vault.isConfigExplicit(KEY)) return true;
  const value = vault.getConfig(KEY);
  return typeof value === "string" && value !== "" && value !== "/";
}
function currentValue(vault) {
  return isSet(vault) ? String(vault.getConfig(KEY) ?? "/") : FALLBACK;
}
function whereOf(value) {
  if (value === "/" || value === "") return "root";
  return value === "." || value.startsWith("./") ? "beside" : "folder";
}
function cleanFolder(typed) {
  const parts = typed.replace(/\\/g, "/").split("/").map((p) => p.trim()).filter((p) => p && p !== ".");
  return parts.length && !parts.includes("..") ? parts.join("/") : null;
}
async function freePath(folder, name, taken) {
  const dot = name.lastIndexOf(".");
  const [base, extension] = [name.slice(0, dot), name.slice(dot)];
  let path = `${folder}/${name}`;
  for (let i = 1; await taken(path); i++) path = `${folder}/${base} ${i}${extension}`;
  return path;
}

// src/insert.ts
function block(links, lineBefore) {
  return `${lineBefore.trim() ? "\n" : ""}${links.join("\n")}
`;
}
function insertInto(data, before, from, to, links) {
  const unchanged = data === before;
  const start = unchanged ? from : data.length;
  const end = unchanged ? to : data.length;
  const lineBefore = data.slice(data.lastIndexOf("\n", start - 1) + 1, start);
  return data.slice(0, start) + block(links, start ? lineBefore : "") + data.slice(end);
}

// src/save.ts
async function pathFor(app, name, note) {
  if (isSet(app.vault)) return app.fileManager.getAvailablePathForAttachment(name, note.path);
  if (!app.vault.getAbstractFileByPath(FALLBACK)) {
    await app.vault.createFolder(FALLBACK).catch(() => void 0);
  }
  return freePath(FALLBACK, name, (path) => app.vault.adapter.exists(path));
}
function write(app, taken, links) {
  const { editor, info, note, before } = taken;
  if (info.file !== note) return app.vault.process(note, (data) => insertInto(data, before, taken.from, taken.to, links));
  const same = editor.getValue() === before;
  const from = same ? editor.offsetToPos(taken.from) : editor.getCursor("from");
  const to = same ? editor.offsetToPos(taken.to) : editor.getCursor("to");
  const text = block(links, editor.getLine(from.line).slice(0, from.ch));
  const at = editor.posToOffset(from);
  editor.replaceRange(text, from, to, "input.paste");
  editor.setCursor(editor.offsetToPos(at + text.length));
}
async function savePictures(app, taken) {
  const { files, how, note } = taken;
  const saved = [];
  try {
    const now = /* @__PURE__ */ new Date();
    for (const file of files) {
      const data = await file.arrayBuffer();
      saved.push(await app.vault.createBinary(await pathFor(app, fileName(file, how, now), note), data));
    }
    const links = saved.map((file) => {
      const link = app.fileManager.generateMarkdownLink(file, note.path);
      return link.startsWith("!") ? link : `!${link}`;
    });
    await write(app, taken, links);
  } catch (e) {
    console.error("[note-pictures]", e);
    for (const file of saved) await app.vault.delete(file).catch(() => void 0);
    import_helenite.ui.notice(`Could not save the picture: ${e instanceof Error ? e.message : String(e)}`, { kind: "error" });
  }
}

// src/settings.ts
var import_obsidian = require("obsidian");
var import_helenite2 = require("helenite");
var PicturesSettingTab = class extends import_obsidian.PluginSettingTab {
  display() {
    const { containerEl } = this;
    containerEl.empty();
    const vault = this.app.vault;
    const value = currentValue(vault);
    const section = import_helenite2.ui.settings.section(containerEl, "Pictures");
    const where = new import_helenite2.ui.settings.row(section).setName("Where pictures go");
    const describe = (v) => where.setDesc(whereOf(v) === "beside" && v.length > 2 ? `In \u201C${v.slice(2)}\u201D beside the note. Also used by other plugins that save files.` : "Also used by other plugins that save files.");
    describe(value);
    const folder = new import_helenite2.ui.settings.row(section).setName("Folder").setDesc("Made when the first picture is saved.");
    let text;
    folder.addText((t) => {
      text = t;
      t.setPlaceholder(FALLBACK).setValue(whereOf(value) === "folder" ? value : FALLBACK);
      t.inputEl.setAttribute("aria-label", "Folder");
      t.onChange((typed) => {
        const clean = cleanFolder(typed);
        if (clean) vault.setConfig(KEY, clean);
      });
      t.inputEl.addEventListener("blur", () => {
        const saved = currentValue(vault);
        if (whereOf(saved) === "folder") t.setValue(saved);
      });
    });
    folder.settingEl.toggle(whereOf(value) === "folder");
    where.addDropdown((d) => {
      d.addOptions({ folder: "A folder in the vault", beside: "Beside the note", root: "The vault folder" });
      d.setValue(whereOf(value)).onChange((choice) => {
        const next = choice === "beside" ? "./" : choice === "root" ? "/" : cleanFolder(text.getValue()) ?? FALLBACK;
        vault.setConfig(KEY, next);
        describe(next);
        folder.settingEl.toggle(choice === "folder");
      });
    });
  }
};

// src/main.ts
var NotePicturesPlugin = class extends import_obsidian2.Plugin {
  /** One save at a time, so two quick pastes do not pick the same name. */
  queue = Promise.resolve();
  onload() {
    this.registerEvent(this.app.workspace.on("editor-paste", (evt, editor, info) => this.take(evt, evt.clipboardData, "paste", editor, info)));
    this.registerEvent(this.app.workspace.on("editor-drop", (evt, editor, info) => this.take(evt, evt.dataTransfer, "drop", editor, info)));
    this.registerMarkdownPostProcessor((el, ctx) => fillPictures(this.app, el, ctx));
    this.addSettingTab(new PicturesSettingTab(this.app, this));
    this.registerDomEvent(document, "load", (evt) => this.remeasure(evt.target), { capture: true });
  }
  remeasure(target) {
    if (!(target instanceof HTMLImageElement) || !target.closest(".cm-content")) return;
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const { editor } = leaf.view;
      if (editor?.cm?.dom.contains(target)) editor.cm.requestMeasure();
    }
  }
  take(evt, data, how, editor, info) {
    if (evt.defaultPrevented) return;
    const note = info.file;
    const files = picturesOf(data);
    if (!note || !files.length) return;
    evt.preventDefault();
    let from = editor.posToOffset(editor.getCursor("from"));
    let to = editor.posToOffset(editor.getCursor("to"));
    if (how === "drop") {
      const { clientX: x, clientY: y } = evt;
      const cm = editor.cm;
      if (cm) from = to = cm.posAtCoords({ x, y }, false);
    }
    const before = editor.getValue();
    this.queue = this.queue.then(() => savePictures(this.app, { files, how, editor, info, note, from, to, before }));
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL3BpY2sudHMiLCAiLi4vc3JjL3JlYWRpbmcudHMiLCAiLi4vc3JjL3NhdmUudHMiLCAiLi4vc3JjL2ZvbGRlci50cyIsICIuLi9zcmMvaW5zZXJ0LnRzIiwgIi4uL3NyYy9zZXR0aW5ncy50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gUGljdHVyZXMgaW4gbm90ZXM6IHBhc3RlIG9yIGRyb3AgYSBwaWN0dXJlIGludG8gYSBub3RlIGFuZCBpdCBpcyBzYXZlZCBpbiB0aGUgdmF1bHQgYW5kIHNob3duLCBpbiBSZWFkaW5nIHZpZXcgdG9vLlxuaW1wb3J0IHsgUGx1Z2luLCB0eXBlIEVkaXRvciwgdHlwZSBNYXJrZG93bkZpbGVJbmZvIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgcGljdHVyZXNPZiB9IGZyb20gJy4vcGljayc7XG5pbXBvcnQgeyBmaWxsUGljdHVyZXMgfSBmcm9tICcuL3JlYWRpbmcnO1xuaW1wb3J0IHsgc2F2ZVBpY3R1cmVzIH0gZnJvbSAnLi9zYXZlJztcbmltcG9ydCB7IFBpY3R1cmVzU2V0dGluZ1RhYiB9IGZyb20gJy4vc2V0dGluZ3MnO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBOb3RlUGljdHVyZXNQbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuICAvKiogT25lIHNhdmUgYXQgYSB0aW1lLCBzbyB0d28gcXVpY2sgcGFzdGVzIGRvIG5vdCBwaWNrIHRoZSBzYW1lIG5hbWUuICovXG4gIHByaXZhdGUgcXVldWU6IFByb21pc2U8dm9pZD4gPSBQcm9taXNlLnJlc29sdmUoKTtcblxuICBvbmxvYWQoKTogdm9pZCB7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLndvcmtzcGFjZS5vbignZWRpdG9yLXBhc3RlJywgKGV2dCwgZWRpdG9yLCBpbmZvKSA9PiB0aGlzLnRha2UoZXZ0LCBldnQuY2xpcGJvYXJkRGF0YSwgJ3Bhc3RlJywgZWRpdG9yLCBpbmZvKSkpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh0aGlzLmFwcC53b3Jrc3BhY2Uub24oJ2VkaXRvci1kcm9wJywgKGV2dCwgZWRpdG9yLCBpbmZvKSA9PiB0aGlzLnRha2UoZXZ0LCBldnQuZGF0YVRyYW5zZmVyLCAnZHJvcCcsIGVkaXRvciwgaW5mbykpKTtcbiAgICB0aGlzLnJlZ2lzdGVyTWFya2Rvd25Qb3N0UHJvY2Vzc29yKChlbCwgY3R4KSA9PiBmaWxsUGljdHVyZXModGhpcy5hcHAsIGVsLCBjdHgpKTtcbiAgICB0aGlzLmFkZFNldHRpbmdUYWIobmV3IFBpY3R1cmVzU2V0dGluZ1RhYih0aGlzLmFwcCwgdGhpcykpO1xuICAgIC8vIFRoZSBlZGl0b3IgbWVhc3VyZXMgYSBwaWN0dXJlJ3MgbGluZSBiZWZvcmUgdGhlIHBpY3R1cmUgaGFzIGxvYWRlZCwgYW5kIGRyYXdzIHRoZSBjdXJzb3Igb3ZlciBpdCB1bnRpbCB0b2xkLlxuICAgIHRoaXMucmVnaXN0ZXJEb21FdmVudChkb2N1bWVudCwgJ2xvYWQnIGFzIGtleW9mIERvY3VtZW50RXZlbnRNYXAsIChldnQpID0+IHRoaXMucmVtZWFzdXJlKGV2dC50YXJnZXQpLCB7IGNhcHR1cmU6IHRydWUgfSk7XG4gIH1cblxuICBwcml2YXRlIHJlbWVhc3VyZSh0YXJnZXQ6IEV2ZW50VGFyZ2V0IHwgbnVsbCk6IHZvaWQge1xuICAgIGlmICghKHRhcmdldCBpbnN0YW5jZW9mIEhUTUxJbWFnZUVsZW1lbnQpIHx8ICF0YXJnZXQuY2xvc2VzdCgnLmNtLWNvbnRlbnQnKSkgcmV0dXJuO1xuICAgIGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKCdtYXJrZG93bicpKSB7XG4gICAgICBjb25zdCB7IGVkaXRvciB9ID0gbGVhZi52aWV3IGFzIHsgZWRpdG9yPzogeyBjbT86IHsgZG9tOiBIVE1MRWxlbWVudDsgcmVxdWVzdE1lYXN1cmUoKTogdm9pZCB9IH0gfTtcbiAgICAgIGlmIChlZGl0b3I/LmNtPy5kb20uY29udGFpbnModGFyZ2V0KSkgZWRpdG9yLmNtLnJlcXVlc3RNZWFzdXJlKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB0YWtlKGV2dDogQ2xpcGJvYXJkRXZlbnQgfCBEcmFnRXZlbnQsIGRhdGE6IERhdGFUcmFuc2ZlciB8IG51bGwsIGhvdzogJ3Bhc3RlJyB8ICdkcm9wJywgZWRpdG9yOiBFZGl0b3IsIGluZm86IE1hcmtkb3duRmlsZUluZm8pOiB2b2lkIHtcbiAgICBpZiAoZXZ0LmRlZmF1bHRQcmV2ZW50ZWQpIHJldHVybjtcbiAgICBjb25zdCBub3RlID0gaW5mby5maWxlO1xuICAgIGNvbnN0IGZpbGVzID0gcGljdHVyZXNPZjxGaWxlPihkYXRhKTtcbiAgICBpZiAoIW5vdGUgfHwgIWZpbGVzLmxlbmd0aCkgcmV0dXJuO1xuICAgIGV2dC5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGxldCBmcm9tID0gZWRpdG9yLnBvc1RvT2Zmc2V0KGVkaXRvci5nZXRDdXJzb3IoJ2Zyb20nKSk7XG4gICAgbGV0IHRvID0gZWRpdG9yLnBvc1RvT2Zmc2V0KGVkaXRvci5nZXRDdXJzb3IoJ3RvJykpO1xuICAgIGlmIChob3cgPT09ICdkcm9wJykge1xuICAgICAgLy8gVW5kZXIgdGhlIHBvaW50ZXIsIG5vdCBhdCB0aGUgY3Vyc29yLiBDb2RlTWlycm9yJ3MgdmlldyBpcyB0aGUgb25seSB3YXkgdG8gYXNrLlxuICAgICAgY29uc3QgeyBjbGllbnRYOiB4LCBjbGllbnRZOiB5IH0gPSBldnQgYXMgRHJhZ0V2ZW50O1xuICAgICAgY29uc3QgY20gPSAoZWRpdG9yIGFzIHVua25vd24gYXMgeyBjbT86IHsgcG9zQXRDb29yZHMoYXQ6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSwgcHJlY2lzZTogZmFsc2UpOiBudW1iZXIgfSB9KS5jbTtcbiAgICAgIGlmIChjbSkgZnJvbSA9IHRvID0gY20ucG9zQXRDb29yZHMoeyB4LCB5IH0sIGZhbHNlKTtcbiAgICB9XG4gICAgY29uc3QgYmVmb3JlID0gZWRpdG9yLmdldFZhbHVlKCk7XG4gICAgdGhpcy5xdWV1ZSA9IHRoaXMucXVldWUudGhlbigoKSA9PiBzYXZlUGljdHVyZXModGhpcy5hcHAsIHsgZmlsZXMsIGhvdywgZWRpdG9yLCBpbmZvLCBub3RlLCBmcm9tLCB0bywgYmVmb3JlIH0pKTtcbiAgfVxufVxuIiwgIi8vIFdoYXQgdG8gdGFrZSBmcm9tIGEgcGFzdGUgb3IgYSBkcm9wLCBhbmQgd2hhdCB0byBjYWxsIGl0LiBObyBhcHAsIHNvIGl0IGlzIHRlc3RlZCBhbG9uZS5cblxuZXhwb3J0IGNvbnN0IFBJQ1RVUkVfRVhURU5TSU9OUyA9IFsncG5nJywgJ2pwZycsICdqcGVnJywgJ2dpZicsICdzdmcnLCAnd2VicCcsICdibXAnLCAnYXZpZiddO1xuXG5jb25zdCBUWVBFX0VYVEVOU0lPTjogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgJ2ltYWdlL3BuZyc6ICdwbmcnLFxuICAnaW1hZ2UvanBlZyc6ICdqcGcnLFxuICAnaW1hZ2UvZ2lmJzogJ2dpZicsXG4gICdpbWFnZS9zdmcreG1sJzogJ3N2ZycsXG4gICdpbWFnZS93ZWJwJzogJ3dlYnAnLFxuICAnaW1hZ2UvYm1wJzogJ2JtcCcsXG4gICdpbWFnZS9hdmlmJzogJ2F2aWYnLFxufTtcblxuLyoqIExvbmdlc3QgbmFtZSBiZWZvcmUgaXRzIGV4dGVuc2lvbjogd2VsbCBpbnNpZGUgdGhlIGZpbGUgc3lzdGVtJ3MgMjU1IGJ5dGVzLCB3aXRoIHJvb20gZm9yIGEgbnVtYmVyLiAqL1xuY29uc3QgTUFYX05BTUVfQllURVMgPSAxODA7XG5cbmV4cG9ydCBpbnRlcmZhY2UgVHJhbnNmZXI8Rj4ge1xuICBmaWxlcz86IEFycmF5TGlrZTxGPiB8IG51bGw7XG4gIGdldERhdGE/KHR5cGU6IHN0cmluZyk6IHN0cmluZztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBQaWNrZWRGaWxlIHtcbiAgbmFtZTogc3RyaW5nO1xuICB0eXBlOiBzdHJpbmc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwaWN0dXJlRXh0ZW5zaW9uKGZpbGU6IFBpY2tlZEZpbGUpOiBzdHJpbmcgfCBudWxsIHtcbiAgY29uc3QgYnlUeXBlID0gVFlQRV9FWFRFTlNJT05bZmlsZS50eXBlXTtcbiAgY29uc3QgZG90ID0gZmlsZS5uYW1lLmxhc3RJbmRleE9mKCcuJyk7XG4gIGNvbnN0IGJ5TmFtZSA9IGRvdCA+PSAwID8gZmlsZS5uYW1lLnNsaWNlKGRvdCArIDEpLnRvTG93ZXJDYXNlKCkgOiAnJztcbiAgaWYgKGJ5VHlwZSkgcmV0dXJuIGJ5TmFtZSAmJiBUWVBFX0VYVEVOU0lPTltmaWxlLnR5cGVdID09PSAoYnlOYW1lID09PSAnanBlZycgPyAnanBnJyA6IGJ5TmFtZSkgPyBieU5hbWUgOiBieVR5cGU7XG4gIHJldHVybiAhZmlsZS50eXBlICYmIFBJQ1RVUkVfRVhURU5TSU9OUy5pbmNsdWRlcyhieU5hbWUpID8gYnlOYW1lIDogbnVsbDtcbn1cblxuLyoqIFRoZSBwaWN0dXJlIGZpbGVzIG9mIGEgcGFzdGUgb3IgYSBkcm9wLCBpbiBvcmRlci4gTm9uZSB3aGVuIGl0IGFsc28gaG9sZHMgdGV4dDogdGhlIHRleHQgaXMgd2hhdCB3YXMgbWVhbnQuICovXG5leHBvcnQgZnVuY3Rpb24gcGljdHVyZXNPZjxGIGV4dGVuZHMgUGlja2VkRmlsZT4oZGF0YTogVHJhbnNmZXI8Rj4gfCBudWxsIHwgdW5kZWZpbmVkKTogRltdIHtcbiAgaWYgKCFkYXRhIHx8IGRhdGEuZ2V0RGF0YT8uKCd0ZXh0L3BsYWluJykpIHJldHVybiBbXTtcbiAgcmV0dXJuIEFycmF5LmZyb20oZGF0YS5maWxlcyA/PyBbXSkuZmlsdGVyKChmKSA9PiBwaWN0dXJlRXh0ZW5zaW9uKGYpICE9PSBudWxsKTtcbn1cblxuY29uc3QgdHdvID0gKG46IG51bWJlcik6IHN0cmluZyA9PiBTdHJpbmcobikucGFkU3RhcnQoMiwgJzAnKTtcblxuZXhwb3J0IGZ1bmN0aW9uIHN0YW1wKGQ6IERhdGUpOiBzdHJpbmcge1xuICByZXR1cm4gYCR7ZC5nZXRGdWxsWWVhcigpfSR7dHdvKGQuZ2V0TW9udGgoKSArIDEpfSR7dHdvKGQuZ2V0RGF0ZSgpKX0ke3R3byhkLmdldEhvdXJzKCkpfSR7dHdvKGQuZ2V0TWludXRlcygpKX0ke3R3byhkLmdldFNlY29uZHMoKSl9YDtcbn1cblxuZnVuY3Rpb24gc2hvcnRlbihuYW1lOiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBlbmNvZGVyID0gbmV3IFRleHRFbmNvZGVyKCk7XG4gIGxldCBvdXQgPSAnJztcbiAgbGV0IGJ5dGVzID0gMDtcbiAgZm9yIChjb25zdCBjaCBvZiBuYW1lKSB7XG4gICAgYnl0ZXMgKz0gZW5jb2Rlci5lbmNvZGUoY2gpLmxlbmd0aDtcbiAgICBpZiAoYnl0ZXMgPiBNQVhfTkFNRV9CWVRFUykgYnJlYWs7XG4gICAgb3V0ICs9IGNoO1xuICB9XG4gIHJldHVybiBvdXQudHJpbSgpO1xufVxuXG4vKiogQSBwYXN0ZWQgcGljdHVyZSBpcyBuYW1lZCBmb3IgdGhlIG1vbWVudCwgYXMgT2JzaWRpYW4gZG9lcy4gQSBkcm9wcGVkIG9uZSBrZWVwcyBpdHMgbmFtZSwgbGVzcyB3aGF0IGEgbGluayBjYW5ub3QgaG9sZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBmaWxlTmFtZShmaWxlOiBQaWNrZWRGaWxlLCBob3c6ICdwYXN0ZScgfCAnZHJvcCcsIG5vdzogRGF0ZSk6IHN0cmluZyB7XG4gIGNvbnN0IGV4dGVuc2lvbiA9IHBpY3R1cmVFeHRlbnNpb24oZmlsZSkgPz8gJ3BuZyc7XG4gIGxldCBiYXNlID0gJyc7XG4gIGlmIChob3cgPT09ICdkcm9wJykge1xuICAgIGNvbnN0IGRvdCA9IGZpbGUubmFtZS5sYXN0SW5kZXhPZignLicpO1xuICAgIGNvbnN0IHN0ZW0gPSBkb3QgPiAwID8gZmlsZS5uYW1lLnNsaWNlKDAsIGRvdCkgOiBmaWxlLm5hbWU7XG4gICAgLy8gZXNsaW50LWRpc2FibGUtbmV4dC1saW5lIG5vLWNvbnRyb2wtcmVnZXhcbiAgICBiYXNlID0gc2hvcnRlbihzdGVtLnJlcGxhY2UoL1tcXHUwMDAwLVxcdTAwMWZbXFxdI158XFxcXC86Kj9cIjw+XSsvZywgJyAnKS5yZXBsYWNlKC9cXHMrL2csICcgJykucmVwbGFjZSgvXlsuIF0rLywgJycpLnRyaW0oKSk7XG4gIH1cbiAgcmV0dXJuIGAke2Jhc2UgfHwgYFBhc3RlZCBpbWFnZSAke3N0YW1wKG5vdyl9YH0uJHtleHRlbnNpb259YDtcbn1cbiIsICIvLyBSZWFkaW5nIHZpZXcgbGVhdmVzIGEgbWFya2VkLCBlbXB0eSBwbGFjZSBmb3IgZWFjaCBwaWN0dXJlIG9mIHRoZSB2YXVsdDogdGhpcyBmaWxscyBpdC5cbmltcG9ydCB0eXBlIHsgQXBwLCBNYXJrZG93blBvc3RQcm9jZXNzb3JDb250ZXh0IH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgUElDVFVSRV9FWFRFTlNJT05TIH0gZnJvbSAnLi9waWNrJztcblxuY29uc3QgZGVjb2RlID0gKHM6IHN0cmluZyk6IHN0cmluZyA9PiB7XG4gIHRyeSB7XG4gICAgcmV0dXJuIGRlY29kZVVSSUNvbXBvbmVudChzKTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIHM7XG4gIH1cbn07XG5cbmZ1bmN0aW9uIHBpY3R1cmUoYXBwOiBBcHAsIGVsOiBIVE1MRWxlbWVudCwgdGFyZ2V0OiBzdHJpbmcsIGFsdDogc3RyaW5nLCBzb3VyY2VQYXRoOiBzdHJpbmcpOiBIVE1MRWxlbWVudCB8IG51bGwge1xuICBjb25zdCBwYXRoID0gdGFyZ2V0LnNwbGl0KC9bI158XS8pWzBdITtcbiAgY29uc3QgZmlsZSA9IGFwcC5tZXRhZGF0YUNhY2hlLmdldEZpcnN0TGlua3BhdGhEZXN0KHBhdGgsIHNvdXJjZVBhdGgpO1xuICBpZiAoIWZpbGUpIHJldHVybiBudWxsO1xuICBjb25zdCBpbWcgPSBlbC5vd25lckRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2ltZycpO1xuICBpbWcuY2xhc3NOYW1lID0gJ25vdGUtcGljdHVyZXMtaW1nJztcbiAgaW1nLnNyYyA9IGFwcC52YXVsdC5nZXRSZXNvdXJjZVBhdGgoZmlsZSk7XG4gIGltZy5hbHQgPSAhYWx0IHx8IC9eXFxkKyh4XFxkKyk/JC8udGVzdChhbHQpID8gZmlsZS5uYW1lIDogYWx0O1xuICByZXR1cm4gaW1nO1xufVxuXG5mdW5jdGlvbiBtaXNzaW5nKGVsOiBIVE1MRWxlbWVudCwgdGFyZ2V0OiBzdHJpbmcpOiB2b2lkIHtcbiAgZWwuY2xhc3NMaXN0LmFkZCgnbm90ZS1waWN0dXJlcy1taXNzaW5nJyk7XG4gIGVsLnRleHRDb250ZW50ID0gYCR7dGFyZ2V0LnNwbGl0KC9bI158XS8pWzBdfSBjb3VsZCBub3QgYmUgZm91bmRgO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZmlsbFBpY3R1cmVzKGFwcDogQXBwLCByb290OiBIVE1MRWxlbWVudCwgY3R4OiBNYXJrZG93blBvc3RQcm9jZXNzb3JDb250ZXh0KTogdm9pZCB7XG4gIGZvciAoY29uc3QgZWwgb2YgQXJyYXkuZnJvbShyb290LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCdzcGFuLmludGVybmFsLWVtYmVkLmltYWdlLWVtYmVkJykpKSB7XG4gICAgY29uc3QgdGFyZ2V0ID0gZWwuZ2V0QXR0cmlidXRlKCdzcmMnKTtcbiAgICBpZiAoIXRhcmdldCB8fCBlbC5xdWVyeVNlbGVjdG9yKCdpbWcnKSB8fCBlbC5jbGFzc0xpc3QuY29udGFpbnMoJ25vdGUtcGljdHVyZXMtbWlzc2luZycpKSBjb250aW51ZTtcbiAgICBjb25zdCBpbWcgPSBwaWN0dXJlKGFwcCwgZWwsIHRhcmdldCwgZWwuZ2V0QXR0cmlidXRlKCdhbHQnKSA/PyAnJywgY3R4LnNvdXJjZVBhdGgpO1xuICAgIGVsLmNsYXNzTGlzdC5hZGQoJ2lzLWxvYWRlZCcpO1xuICAgIGlmIChpbWcpIGVsLmFwcGVuZENoaWxkKGltZyk7XG4gICAgZWxzZSBtaXNzaW5nKGVsLCB0YXJnZXQpO1xuICB9XG4gIC8vIGAhW10oZm9sZGVyL2EucG5nKWAsIHdoaWNoIGEgdmF1bHQgc2V0IHRvIG1hcmtkb3duIGxpbmtzIHdyaXRlczogdGhlIHBhdGggaXMgdGhlIHZhdWx0J3MsIG5vdCB0aGUgcGFnZSdzLlxuICBmb3IgKGNvbnN0IGVsIG9mIEFycmF5LmZyb20ocm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxJbWFnZUVsZW1lbnQ+KCdpbWcnKSkpIHtcbiAgICBjb25zdCBzcmMgPSBlbC5nZXRBdHRyaWJ1dGUoJ3NyYycpID8/ICcnO1xuICAgIGlmICghc3JjIHx8IC9eKFthLXpdW2EtejAtOSsuLV0qOnxcXC9cXC8pL2kudGVzdChzcmMpKSBjb250aW51ZTtcbiAgICBjb25zdCB0YXJnZXQgPSBkZWNvZGUoc3JjKTtcbiAgICBpZiAoIVBJQ1RVUkVfRVhURU5TSU9OUy5pbmNsdWRlcyh0YXJnZXQuc3BsaXQoL1s/I10vKVswXSEuc3BsaXQoJy4nKS5wb3AoKSEudG9Mb3dlckNhc2UoKSkpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGltZyA9IHBpY3R1cmUoYXBwLCBlbCwgdGFyZ2V0LCBlbC5nZXRBdHRyaWJ1dGUoJ2FsdCcpID8/ICcnLCBjdHguc291cmNlUGF0aCk7XG4gICAgaWYgKGltZykgZWwucmVwbGFjZVdpdGgoaW1nKTtcbiAgICBlbHNlIHtcbiAgICAgIGNvbnN0IHNwYW4gPSBlbC5vd25lckRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICAgIG1pc3Npbmcoc3BhbiwgdGFyZ2V0KTtcbiAgICAgIGVsLnJlcGxhY2VXaXRoKHNwYW4pO1xuICAgIH1cbiAgfVxufVxuIiwgIi8vIFNhdmVzIHRoZSBwaWN0dXJlcyBvZiBvbmUgcGFzdGUgb3IgZHJvcCBhbmQgd3JpdGVzIHRoZWlyIGxpbmtzLCBhcyBvbmUgY2hhbmdlIHRvIHRoZSBub3RlLlxuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyB0eXBlIEFwcCwgdHlwZSBFZGl0b3IsIHR5cGUgTWFya2Rvd25GaWxlSW5mbywgdHlwZSBURmlsZSB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IEZBTExCQUNLLCBmcmVlUGF0aCwgaXNTZXQsIHR5cGUgRm9sZGVyQ29uZmlnIH0gZnJvbSAnLi9mb2xkZXInO1xuaW1wb3J0IHsgYmxvY2ssIGluc2VydEludG8gfSBmcm9tICcuL2luc2VydCc7XG5pbXBvcnQgeyBmaWxlTmFtZSB9IGZyb20gJy4vcGljayc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgVGFrZW4ge1xuICBmaWxlczogRmlsZVtdO1xuICBob3c6ICdwYXN0ZScgfCAnZHJvcCc7XG4gIGVkaXRvcjogRWRpdG9yO1xuICBpbmZvOiBNYXJrZG93bkZpbGVJbmZvO1xuICBub3RlOiBURmlsZTtcbiAgLyoqIFdoZXJlIHRoZSBwaWN0dXJlcyBnbzogdGhlIHNlbGVjdGlvbiwgb3IgdGhlIGRyb3AgcG9pbnQuIE9mZnNldHMgaW50byBgYmVmb3JlYC4gKi9cbiAgZnJvbTogbnVtYmVyO1xuICB0bzogbnVtYmVyO1xuICBiZWZvcmU6IHN0cmluZztcbn1cblxuYXN5bmMgZnVuY3Rpb24gcGF0aEZvcihhcHA6IEFwcCwgbmFtZTogc3RyaW5nLCBub3RlOiBURmlsZSk6IFByb21pc2U8c3RyaW5nPiB7XG4gIGlmIChpc1NldChhcHAudmF1bHQgYXMgdW5rbm93biBhcyBGb2xkZXJDb25maWcpKSByZXR1cm4gYXBwLmZpbGVNYW5hZ2VyLmdldEF2YWlsYWJsZVBhdGhGb3JBdHRhY2htZW50KG5hbWUsIG5vdGUucGF0aCk7XG4gIGlmICghYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChGQUxMQkFDSykpIHtcbiAgICAvLyBTb21lb25lIGVsc2UgbWF5IG1ha2UgaXQgZmlyc3Q7IHNhdmluZyBzYXlzIGlmIGl0IGlzIG5vdCB0aGVyZS5cbiAgICBhd2FpdCBhcHAudmF1bHQuY3JlYXRlRm9sZGVyKEZBTExCQUNLKS5jYXRjaCgoKSA9PiB1bmRlZmluZWQpO1xuICB9XG4gIHJldHVybiBmcmVlUGF0aChGQUxMQkFDSywgbmFtZSwgKHBhdGgpID0+IGFwcC52YXVsdC5hZGFwdGVyLmV4aXN0cyhwYXRoKSk7XG59XG5cbmZ1bmN0aW9uIHdyaXRlKGFwcDogQXBwLCB0YWtlbjogVGFrZW4sIGxpbmtzOiBzdHJpbmdbXSk6IHZvaWQgfCBQcm9taXNlPHVua25vd24+IHtcbiAgY29uc3QgeyBlZGl0b3IsIGluZm8sIG5vdGUsIGJlZm9yZSB9ID0gdGFrZW47XG4gIGlmIChpbmZvLmZpbGUgIT09IG5vdGUpIHJldHVybiBhcHAudmF1bHQucHJvY2Vzcyhub3RlLCAoZGF0YSkgPT4gaW5zZXJ0SW50byhkYXRhLCBiZWZvcmUsIHRha2VuLmZyb20sIHRha2VuLnRvLCBsaW5rcykpO1xuICAvLyBUeXBlZCBvbiB3aGlsZSBpdCBzYXZlZDogZ28gd2hlcmUgdGhlIGN1cnNvciBpcyBub3cuXG4gIGNvbnN0IHNhbWUgPSBlZGl0b3IuZ2V0VmFsdWUoKSA9PT0gYmVmb3JlO1xuICBjb25zdCBmcm9tID0gc2FtZSA/IGVkaXRvci5vZmZzZXRUb1Bvcyh0YWtlbi5mcm9tKSA6IGVkaXRvci5nZXRDdXJzb3IoJ2Zyb20nKTtcbiAgY29uc3QgdG8gPSBzYW1lID8gZWRpdG9yLm9mZnNldFRvUG9zKHRha2VuLnRvKSA6IGVkaXRvci5nZXRDdXJzb3IoJ3RvJyk7XG4gIGNvbnN0IHRleHQgPSBibG9jayhsaW5rcywgZWRpdG9yLmdldExpbmUoZnJvbS5saW5lKS5zbGljZSgwLCBmcm9tLmNoKSk7XG4gIGNvbnN0IGF0ID0gZWRpdG9yLnBvc1RvT2Zmc2V0KGZyb20pO1xuICBlZGl0b3IucmVwbGFjZVJhbmdlKHRleHQsIGZyb20sIHRvLCAnaW5wdXQucGFzdGUnKTtcbiAgZWRpdG9yLnNldEN1cnNvcihlZGl0b3Iub2Zmc2V0VG9Qb3MoYXQgKyB0ZXh0Lmxlbmd0aCkpO1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVBpY3R1cmVzKGFwcDogQXBwLCB0YWtlbjogVGFrZW4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3QgeyBmaWxlcywgaG93LCBub3RlIH0gPSB0YWtlbjtcbiAgY29uc3Qgc2F2ZWQ6IFRGaWxlW10gPSBbXTtcbiAgdHJ5IHtcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xuICAgIGZvciAoY29uc3QgZmlsZSBvZiBmaWxlcykge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGZpbGUuYXJyYXlCdWZmZXIoKTtcbiAgICAgIHNhdmVkLnB1c2goYXdhaXQgYXBwLnZhdWx0LmNyZWF0ZUJpbmFyeShhd2FpdCBwYXRoRm9yKGFwcCwgZmlsZU5hbWUoZmlsZSwgaG93LCBub3cpLCBub3RlKSwgZGF0YSkpO1xuICAgIH1cbiAgICBjb25zdCBsaW5rcyA9IHNhdmVkLm1hcCgoZmlsZSkgPT4ge1xuICAgICAgY29uc3QgbGluayA9IGFwcC5maWxlTWFuYWdlci5nZW5lcmF0ZU1hcmtkb3duTGluayhmaWxlLCBub3RlLnBhdGgpO1xuICAgICAgcmV0dXJuIGxpbmsuc3RhcnRzV2l0aCgnIScpID8gbGluayA6IGAhJHtsaW5rfWA7XG4gICAgfSk7XG4gICAgYXdhaXQgd3JpdGUoYXBwLCB0YWtlbiwgbGlua3MpO1xuICB9IGNhdGNoIChlKSB7XG4gICAgY29uc29sZS5lcnJvcignW25vdGUtcGljdHVyZXNdJywgZSk7XG4gICAgLy8gVGhlIG5vdGUgaGFzIG5vIGxpbmsgdG8gdGhlbSwgc28gdGhleSB3b3VsZCBvbmx5IGJlIGxlZnQgYmVoaW5kLlxuICAgIGZvciAoY29uc3QgZmlsZSBvZiBzYXZlZCkgYXdhaXQgYXBwLnZhdWx0LmRlbGV0ZShmaWxlKS5jYXRjaCgoKSA9PiB1bmRlZmluZWQpO1xuICAgIHVpLm5vdGljZShgQ291bGQgbm90IHNhdmUgdGhlIHBpY3R1cmU6ICR7ZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpfWAsIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgfVxufVxuIiwgIi8vIFdoZXJlIHBpY3R1cmVzIGdvOiB0aGUgdmF1bHQncyBgYXR0YWNobWVudEZvbGRlclBhdGhgLCBvciBgQXR0YWNobWVudHNgIHdoaWxlIG5vdGhpbmcgc2V0cyBvbmUuIE5vIGFwcC5cblxuZXhwb3J0IGNvbnN0IEtFWSA9ICdhdHRhY2htZW50Rm9sZGVyUGF0aCc7XG5leHBvcnQgY29uc3QgRkFMTEJBQ0sgPSAnQXR0YWNobWVudHMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEZvbGRlckNvbmZpZyB7XG4gIGdldENvbmZpZyhrZXk6IHN0cmluZyk6IHVua25vd247XG4gIGlzQ29uZmlnRXhwbGljaXQoa2V5OiBzdHJpbmcpOiBib29sZWFuO1xufVxuXG5leHBvcnQgdHlwZSBXaGVyZSA9ICdmb2xkZXInIHwgJ2Jlc2lkZScgfCAncm9vdCc7XG5cbi8qKlxuICogV2hldGhlciBhbnl0aGluZyBzYXlzIHdoZXJlIGF0dGFjaG1lbnRzIGdvOiB0aGUgdmF1bHQncyBvd24gdmFsdWUsIG9yIHlvdXIgdmFsdWUgZm9yIGV2ZXJ5IHZhdWx0LiBIZWxlbml0ZSdzIGJ1aWx0LWluXG4gKiBgL2AgZG9lcyBub3QgY291bnQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpc1NldCh2YXVsdDogRm9sZGVyQ29uZmlnKTogYm9vbGVhbiB7XG4gIGlmICh2YXVsdC5pc0NvbmZpZ0V4cGxpY2l0KEtFWSkpIHJldHVybiB0cnVlO1xuICBjb25zdCB2YWx1ZSA9IHZhdWx0LmdldENvbmZpZyhLRVkpO1xuICByZXR1cm4gdHlwZW9mIHZhbHVlID09PSAnc3RyaW5nJyAmJiB2YWx1ZSAhPT0gJycgJiYgdmFsdWUgIT09ICcvJztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGN1cnJlbnRWYWx1ZSh2YXVsdDogRm9sZGVyQ29uZmlnKTogc3RyaW5nIHtcbiAgcmV0dXJuIGlzU2V0KHZhdWx0KSA/IFN0cmluZyh2YXVsdC5nZXRDb25maWcoS0VZKSA/PyAnLycpIDogRkFMTEJBQ0s7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiB3aGVyZU9mKHZhbHVlOiBzdHJpbmcpOiBXaGVyZSB7XG4gIGlmICh2YWx1ZSA9PT0gJy8nIHx8IHZhbHVlID09PSAnJykgcmV0dXJuICdyb290JztcbiAgcmV0dXJuIHZhbHVlID09PSAnLicgfHwgdmFsdWUuc3RhcnRzV2l0aCgnLi8nKSA/ICdiZXNpZGUnIDogJ2ZvbGRlcic7XG59XG5cbi8qKiBXaGF0IGEgdHlwZWQgZm9sZGVyIG5hbWUgaXMgc2F2ZWQgYXMuIGBudWxsYDogbm90IGEgZm9sZGVyIG9mIHRoZSB2YXVsdCwgb3Igbm90aGluZyB0eXBlZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjbGVhbkZvbGRlcih0eXBlZDogc3RyaW5nKTogc3RyaW5nIHwgbnVsbCB7XG4gIGNvbnN0IHBhcnRzID0gdHlwZWQucmVwbGFjZSgvXFxcXC9nLCAnLycpLnNwbGl0KCcvJykubWFwKChwKSA9PiBwLnRyaW0oKSkuZmlsdGVyKChwKSA9PiBwICYmIHAgIT09ICcuJyk7XG4gIHJldHVybiBwYXJ0cy5sZW5ndGggJiYgIXBhcnRzLmluY2x1ZGVzKCcuLicpID8gcGFydHMuam9pbignLycpIDogbnVsbDtcbn1cblxuLyoqIGBuYW1lYCwgdGhlbiBgbmFtZSAxYCwgYG5hbWUgMmBcdTIwMjYgaW4gYGZvbGRlcmAsIHVudGlsIGB0YWtlbmAgc2F5cyBvbmUgaXMgZnJlZS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBmcmVlUGF0aChmb2xkZXI6IHN0cmluZywgbmFtZTogc3RyaW5nLCB0YWtlbjogKHBhdGg6IHN0cmluZykgPT4gUHJvbWlzZTxib29sZWFuPik6IFByb21pc2U8c3RyaW5nPiB7XG4gIGNvbnN0IGRvdCA9IG5hbWUubGFzdEluZGV4T2YoJy4nKTtcbiAgY29uc3QgW2Jhc2UsIGV4dGVuc2lvbl0gPSBbbmFtZS5zbGljZSgwLCBkb3QpLCBuYW1lLnNsaWNlKGRvdCldO1xuICBsZXQgcGF0aCA9IGAke2ZvbGRlcn0vJHtuYW1lfWA7XG4gIGZvciAobGV0IGkgPSAxOyBhd2FpdCB0YWtlbihwYXRoKTsgaSsrKSBwYXRoID0gYCR7Zm9sZGVyfS8ke2Jhc2V9ICR7aX0ke2V4dGVuc2lvbn1gO1xuICByZXR1cm4gcGF0aDtcbn1cbiIsICIvLyBUaGUgdGV4dCB0aGF0IGdvZXMgaW50byB0aGUgbm90ZSwgYW5kIHdoZXJlLiBObyBhcHAuXG5cbi8qKiBUaGUgbGlua3MsIGVhY2ggb24gYSBsaW5lIG9mIGl0cyBvd24sIHdpdGggdGhlIGN1cnNvciBsZWZ0IG9uIHRoZSBsaW5lIGFmdGVyLiBgbGluZUJlZm9yZWA6IHdoYXQgaXMgbGVmdCBvZiB0aGUgY3Vyc29yLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGJsb2NrKGxpbmtzOiBzdHJpbmdbXSwgbGluZUJlZm9yZTogc3RyaW5nKTogc3RyaW5nIHtcbiAgcmV0dXJuIGAke2xpbmVCZWZvcmUudHJpbSgpID8gJ1xcbicgOiAnJ30ke2xpbmtzLmpvaW4oJ1xcbicpfVxcbmA7XG59XG5cbi8qKlxuICogVGhlIG5vdGUncyBuZXcgdGV4dCB3aGVuIGl0IGlzIG5vIGxvbmdlciBvcGVuIHdoZXJlIHRoZSBwaWN0dXJlIHdhcyBwYXN0ZWQ6IGF0IHRoZSBzYW1lIHBsYWNlIGlmIHRoZSBub3RlIGhhcyBub3QgY2hhbmdlZFxuICogc2luY2UsIGVsc2UgYXQgaXRzIGVuZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGluc2VydEludG8oZGF0YTogc3RyaW5nLCBiZWZvcmU6IHN0cmluZywgZnJvbTogbnVtYmVyLCB0bzogbnVtYmVyLCBsaW5rczogc3RyaW5nW10pOiBzdHJpbmcge1xuICBjb25zdCB1bmNoYW5nZWQgPSBkYXRhID09PSBiZWZvcmU7XG4gIGNvbnN0IHN0YXJ0ID0gdW5jaGFuZ2VkID8gZnJvbSA6IGRhdGEubGVuZ3RoO1xuICBjb25zdCBlbmQgPSB1bmNoYW5nZWQgPyB0byA6IGRhdGEubGVuZ3RoO1xuICBjb25zdCBsaW5lQmVmb3JlID0gZGF0YS5zbGljZShkYXRhLmxhc3RJbmRleE9mKCdcXG4nLCBzdGFydCAtIDEpICsgMSwgc3RhcnQpO1xuICByZXR1cm4gZGF0YS5zbGljZSgwLCBzdGFydCkgKyBibG9jayhsaW5rcywgc3RhcnQgPyBsaW5lQmVmb3JlIDogJycpICsgZGF0YS5zbGljZShlbmQpO1xufVxuIiwgIi8vIFR3byByb3dzIG92ZXIgdGhlIHZhdWx0J3Mgb3duIGF0dGFjaG1lbnQgZm9sZGVyLCB3aGljaCBoYXMgbm8gY29udHJvbCBvZiBpdHMgb3duLlxuaW1wb3J0IHsgUGx1Z2luU2V0dGluZ1RhYiwgdHlwZSBEcm9wZG93bkNvbXBvbmVudCwgdHlwZSBUZXh0Q29tcG9uZW50IH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBGQUxMQkFDSywgS0VZLCBjbGVhbkZvbGRlciwgY3VycmVudFZhbHVlLCB3aGVyZU9mLCB0eXBlIEZvbGRlckNvbmZpZywgdHlwZSBXaGVyZSB9IGZyb20gJy4vZm9sZGVyJztcblxudHlwZSBDb25maWcgPSBGb2xkZXJDb25maWcgJiB7IHNldENvbmZpZyhrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIH07XG5cbmV4cG9ydCBjbGFzcyBQaWN0dXJlc1NldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcbiAgZGlzcGxheSgpOiB2b2lkIHtcbiAgICBjb25zdCB7IGNvbnRhaW5lckVsIH0gPSB0aGlzO1xuICAgIGNvbnRhaW5lckVsLmVtcHR5KCk7XG4gICAgY29uc3QgdmF1bHQgPSB0aGlzLmFwcC52YXVsdCBhcyB1bmtub3duIGFzIENvbmZpZztcbiAgICBjb25zdCB2YWx1ZSA9IGN1cnJlbnRWYWx1ZSh2YXVsdCk7XG4gICAgY29uc3Qgc2VjdGlvbiA9IHVpLnNldHRpbmdzLnNlY3Rpb24oY29udGFpbmVyRWwsICdQaWN0dXJlcycpO1xuXG4gICAgY29uc3Qgd2hlcmUgPSBuZXcgdWkuc2V0dGluZ3Mucm93KHNlY3Rpb24pLnNldE5hbWUoJ1doZXJlIHBpY3R1cmVzIGdvJyk7XG4gICAgY29uc3QgZGVzY3JpYmUgPSAodjogc3RyaW5nKSA9PlxuICAgICAgd2hlcmUuc2V0RGVzYyh3aGVyZU9mKHYpID09PSAnYmVzaWRlJyAmJiB2Lmxlbmd0aCA+IDIgPyBgSW4gXHUyMDFDJHt2LnNsaWNlKDIpfVx1MjAxRCBiZXNpZGUgdGhlIG5vdGUuIEFsc28gdXNlZCBieSBvdGhlciBwbHVnaW5zIHRoYXQgc2F2ZSBmaWxlcy5gIDogJ0Fsc28gdXNlZCBieSBvdGhlciBwbHVnaW5zIHRoYXQgc2F2ZSBmaWxlcy4nKTtcbiAgICBkZXNjcmliZSh2YWx1ZSk7XG5cbiAgICBjb25zdCBmb2xkZXIgPSBuZXcgdWkuc2V0dGluZ3Mucm93KHNlY3Rpb24pLnNldE5hbWUoJ0ZvbGRlcicpLnNldERlc2MoJ01hZGUgd2hlbiB0aGUgZmlyc3QgcGljdHVyZSBpcyBzYXZlZC4nKTtcbiAgICBsZXQgdGV4dCE6IFRleHRDb21wb25lbnQ7XG4gICAgZm9sZGVyLmFkZFRleHQoKHQpID0+IHtcbiAgICAgIHRleHQgPSB0O1xuICAgICAgdC5zZXRQbGFjZWhvbGRlcihGQUxMQkFDSykuc2V0VmFsdWUod2hlcmVPZih2YWx1ZSkgPT09ICdmb2xkZXInID8gdmFsdWUgOiBGQUxMQkFDSyk7XG4gICAgICB0LmlucHV0RWwuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ0ZvbGRlcicpO1xuICAgICAgdC5vbkNoYW5nZSgodHlwZWQpID0+IHtcbiAgICAgICAgY29uc3QgY2xlYW4gPSBjbGVhbkZvbGRlcih0eXBlZCk7XG4gICAgICAgIGlmIChjbGVhbikgdmF1bHQuc2V0Q29uZmlnKEtFWSwgY2xlYW4pO1xuICAgICAgfSk7XG4gICAgICAvLyBXaGF0IGlzIG5vdCBhIGZvbGRlciBvZiB0aGUgdmF1bHQgd2FzIG5vdCBzYXZlZDogc2hvdyB3aGF0IHdhcy5cbiAgICAgIHQuaW5wdXRFbC5hZGRFdmVudExpc3RlbmVyKCdibHVyJywgKCkgPT4ge1xuICAgICAgICBjb25zdCBzYXZlZCA9IGN1cnJlbnRWYWx1ZSh2YXVsdCk7XG4gICAgICAgIGlmICh3aGVyZU9mKHNhdmVkKSA9PT0gJ2ZvbGRlcicpIHQuc2V0VmFsdWUoc2F2ZWQpO1xuICAgICAgfSk7XG4gICAgfSk7XG4gICAgZm9sZGVyLnNldHRpbmdFbC50b2dnbGUod2hlcmVPZih2YWx1ZSkgPT09ICdmb2xkZXInKTtcblxuICAgIHdoZXJlLmFkZERyb3Bkb3duKChkOiBEcm9wZG93bkNvbXBvbmVudCkgPT4ge1xuICAgICAgZC5hZGRPcHRpb25zKHsgZm9sZGVyOiAnQSBmb2xkZXIgaW4gdGhlIHZhdWx0JywgYmVzaWRlOiAnQmVzaWRlIHRoZSBub3RlJywgcm9vdDogJ1RoZSB2YXVsdCBmb2xkZXInIH0pO1xuICAgICAgZC5zZXRWYWx1ZSh3aGVyZU9mKHZhbHVlKSkub25DaGFuZ2UoKGNob2ljZSkgPT4ge1xuICAgICAgICBjb25zdCBuZXh0ID0gY2hvaWNlID09PSAoJ2Jlc2lkZScgc2F0aXNmaWVzIFdoZXJlKSA/ICcuLycgOiBjaG9pY2UgPT09ICgncm9vdCcgc2F0aXNmaWVzIFdoZXJlKSA/ICcvJyA6IChjbGVhbkZvbGRlcih0ZXh0LmdldFZhbHVlKCkpID8/IEZBTExCQUNLKTtcbiAgICAgICAgdmF1bHQuc2V0Q29uZmlnKEtFWSwgbmV4dCk7XG4gICAgICAgIGRlc2NyaWJlKG5leHQpO1xuICAgICAgICBmb2xkZXIuc2V0dGluZ0VsLnRvZ2dsZShjaG9pY2UgPT09ICdmb2xkZXInKTtcbiAgICAgIH0pO1xuICAgIH0pO1xuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFDQSxJQUFBQSxtQkFBMkQ7OztBQ0NwRCxJQUFNLHFCQUFxQixDQUFDLE9BQU8sT0FBTyxRQUFRLE9BQU8sT0FBTyxRQUFRLE9BQU8sTUFBTTtBQUU1RixJQUFNLGlCQUF5QztBQUFBLEVBQzdDLGFBQWE7QUFBQSxFQUNiLGNBQWM7QUFBQSxFQUNkLGFBQWE7QUFBQSxFQUNiLGlCQUFpQjtBQUFBLEVBQ2pCLGNBQWM7QUFBQSxFQUNkLGFBQWE7QUFBQSxFQUNiLGNBQWM7QUFDaEI7QUFHQSxJQUFNLGlCQUFpQjtBQVloQixTQUFTLGlCQUFpQixNQUFpQztBQUNoRSxRQUFNLFNBQVMsZUFBZSxLQUFLLElBQUk7QUFDdkMsUUFBTSxNQUFNLEtBQUssS0FBSyxZQUFZLEdBQUc7QUFDckMsUUFBTSxTQUFTLE9BQU8sSUFBSSxLQUFLLEtBQUssTUFBTSxNQUFNLENBQUMsRUFBRSxZQUFZLElBQUk7QUFDbkUsTUFBSSxPQUFRLFFBQU8sVUFBVSxlQUFlLEtBQUssSUFBSSxPQUFPLFdBQVcsU0FBUyxRQUFRLFVBQVUsU0FBUztBQUMzRyxTQUFPLENBQUMsS0FBSyxRQUFRLG1CQUFtQixTQUFTLE1BQU0sSUFBSSxTQUFTO0FBQ3RFO0FBR08sU0FBUyxXQUFpQyxNQUEyQztBQUMxRixNQUFJLENBQUMsUUFBUSxLQUFLLFVBQVUsWUFBWSxFQUFHLFFBQU8sQ0FBQztBQUNuRCxTQUFPLE1BQU0sS0FBSyxLQUFLLFNBQVMsQ0FBQyxDQUFDLEVBQUUsT0FBTyxDQUFDLE1BQU0saUJBQWlCLENBQUMsTUFBTSxJQUFJO0FBQ2hGO0FBRUEsSUFBTSxNQUFNLENBQUMsTUFBc0IsT0FBTyxDQUFDLEVBQUUsU0FBUyxHQUFHLEdBQUc7QUFFckQsU0FBUyxNQUFNLEdBQWlCO0FBQ3JDLFNBQU8sR0FBRyxFQUFFLFlBQVksQ0FBQyxHQUFHLElBQUksRUFBRSxTQUFTLElBQUksQ0FBQyxDQUFDLEdBQUcsSUFBSSxFQUFFLFFBQVEsQ0FBQyxDQUFDLEdBQUcsSUFBSSxFQUFFLFNBQVMsQ0FBQyxDQUFDLEdBQUcsSUFBSSxFQUFFLFdBQVcsQ0FBQyxDQUFDLEdBQUcsSUFBSSxFQUFFLFdBQVcsQ0FBQyxDQUFDO0FBQ3RJO0FBRUEsU0FBUyxRQUFRLE1BQXNCO0FBQ3JDLFFBQU0sVUFBVSxJQUFJLFlBQVk7QUFDaEMsTUFBSSxNQUFNO0FBQ1YsTUFBSSxRQUFRO0FBQ1osYUFBVyxNQUFNLE1BQU07QUFDckIsYUFBUyxRQUFRLE9BQU8sRUFBRSxFQUFFO0FBQzVCLFFBQUksUUFBUSxlQUFnQjtBQUM1QixXQUFPO0FBQUEsRUFDVDtBQUNBLFNBQU8sSUFBSSxLQUFLO0FBQ2xCO0FBR08sU0FBUyxTQUFTLE1BQWtCLEtBQXVCLEtBQW1CO0FBQ25GLFFBQU0sWUFBWSxpQkFBaUIsSUFBSSxLQUFLO0FBQzVDLE1BQUksT0FBTztBQUNYLE1BQUksUUFBUSxRQUFRO0FBQ2xCLFVBQU0sTUFBTSxLQUFLLEtBQUssWUFBWSxHQUFHO0FBQ3JDLFVBQU0sT0FBTyxNQUFNLElBQUksS0FBSyxLQUFLLE1BQU0sR0FBRyxHQUFHLElBQUksS0FBSztBQUV0RCxXQUFPLFFBQVEsS0FBSyxRQUFRLG9DQUFvQyxHQUFHLEVBQUUsUUFBUSxRQUFRLEdBQUcsRUFBRSxRQUFRLFVBQVUsRUFBRSxFQUFFLEtBQUssQ0FBQztBQUFBLEVBQ3hIO0FBQ0EsU0FBTyxHQUFHLFFBQVEsZ0JBQWdCLE1BQU0sR0FBRyxDQUFDLEVBQUUsSUFBSSxTQUFTO0FBQzdEOzs7QUNsRUEsSUFBTSxTQUFTLENBQUMsTUFBc0I7QUFDcEMsTUFBSTtBQUNGLFdBQU8sbUJBQW1CLENBQUM7QUFBQSxFQUM3QixRQUFRO0FBQ04sV0FBTztBQUFBLEVBQ1Q7QUFDRjtBQUVBLFNBQVMsUUFBUSxLQUFVLElBQWlCLFFBQWdCLEtBQWEsWUFBd0M7QUFDL0csUUFBTSxPQUFPLE9BQU8sTUFBTSxPQUFPLEVBQUUsQ0FBQztBQUNwQyxRQUFNLE9BQU8sSUFBSSxjQUFjLHFCQUFxQixNQUFNLFVBQVU7QUFDcEUsTUFBSSxDQUFDLEtBQU0sUUFBTztBQUNsQixRQUFNLE1BQU0sR0FBRyxjQUFjLGNBQWMsS0FBSztBQUNoRCxNQUFJLFlBQVk7QUFDaEIsTUFBSSxNQUFNLElBQUksTUFBTSxnQkFBZ0IsSUFBSTtBQUN4QyxNQUFJLE1BQU0sQ0FBQyxPQUFPLGVBQWUsS0FBSyxHQUFHLElBQUksS0FBSyxPQUFPO0FBQ3pELFNBQU87QUFDVDtBQUVBLFNBQVMsUUFBUSxJQUFpQixRQUFzQjtBQUN0RCxLQUFHLFVBQVUsSUFBSSx1QkFBdUI7QUFDeEMsS0FBRyxjQUFjLEdBQUcsT0FBTyxNQUFNLE9BQU8sRUFBRSxDQUFDLENBQUM7QUFDOUM7QUFFTyxTQUFTLGFBQWEsS0FBVSxNQUFtQixLQUF5QztBQUNqRyxhQUFXLE1BQU0sTUFBTSxLQUFLLEtBQUssaUJBQThCLGlDQUFpQyxDQUFDLEdBQUc7QUFDbEcsVUFBTSxTQUFTLEdBQUcsYUFBYSxLQUFLO0FBQ3BDLFFBQUksQ0FBQyxVQUFVLEdBQUcsY0FBYyxLQUFLLEtBQUssR0FBRyxVQUFVLFNBQVMsdUJBQXVCLEVBQUc7QUFDMUYsVUFBTSxNQUFNLFFBQVEsS0FBSyxJQUFJLFFBQVEsR0FBRyxhQUFhLEtBQUssS0FBSyxJQUFJLElBQUksVUFBVTtBQUNqRixPQUFHLFVBQVUsSUFBSSxXQUFXO0FBQzVCLFFBQUksSUFBSyxJQUFHLFlBQVksR0FBRztBQUFBLFFBQ3RCLFNBQVEsSUFBSSxNQUFNO0FBQUEsRUFDekI7QUFFQSxhQUFXLE1BQU0sTUFBTSxLQUFLLEtBQUssaUJBQW1DLEtBQUssQ0FBQyxHQUFHO0FBQzNFLFVBQU0sTUFBTSxHQUFHLGFBQWEsS0FBSyxLQUFLO0FBQ3RDLFFBQUksQ0FBQyxPQUFPLDhCQUE4QixLQUFLLEdBQUcsRUFBRztBQUNyRCxVQUFNLFNBQVMsT0FBTyxHQUFHO0FBQ3pCLFFBQUksQ0FBQyxtQkFBbUIsU0FBUyxPQUFPLE1BQU0sTUFBTSxFQUFFLENBQUMsRUFBRyxNQUFNLEdBQUcsRUFBRSxJQUFJLEVBQUcsWUFBWSxDQUFDLEVBQUc7QUFDNUYsVUFBTSxNQUFNLFFBQVEsS0FBSyxJQUFJLFFBQVEsR0FBRyxhQUFhLEtBQUssS0FBSyxJQUFJLElBQUksVUFBVTtBQUNqRixRQUFJLElBQUssSUFBRyxZQUFZLEdBQUc7QUFBQSxTQUN0QjtBQUNILFlBQU0sT0FBTyxHQUFHLGNBQWMsY0FBYyxNQUFNO0FBQ2xELGNBQVEsTUFBTSxNQUFNO0FBQ3BCLFNBQUcsWUFBWSxJQUFJO0FBQUEsSUFDckI7QUFBQSxFQUNGO0FBQ0Y7OztBQ2xEQSxzQkFBbUI7OztBQ0NaLElBQU0sTUFBTTtBQUNaLElBQU0sV0FBVztBQWFqQixTQUFTLE1BQU0sT0FBOEI7QUFDbEQsTUFBSSxNQUFNLGlCQUFpQixHQUFHLEVBQUcsUUFBTztBQUN4QyxRQUFNLFFBQVEsTUFBTSxVQUFVLEdBQUc7QUFDakMsU0FBTyxPQUFPLFVBQVUsWUFBWSxVQUFVLE1BQU0sVUFBVTtBQUNoRTtBQUVPLFNBQVMsYUFBYSxPQUE2QjtBQUN4RCxTQUFPLE1BQU0sS0FBSyxJQUFJLE9BQU8sTUFBTSxVQUFVLEdBQUcsS0FBSyxHQUFHLElBQUk7QUFDOUQ7QUFFTyxTQUFTLFFBQVEsT0FBc0I7QUFDNUMsTUFBSSxVQUFVLE9BQU8sVUFBVSxHQUFJLFFBQU87QUFDMUMsU0FBTyxVQUFVLE9BQU8sTUFBTSxXQUFXLElBQUksSUFBSSxXQUFXO0FBQzlEO0FBR08sU0FBUyxZQUFZLE9BQThCO0FBQ3hELFFBQU0sUUFBUSxNQUFNLFFBQVEsT0FBTyxHQUFHLEVBQUUsTUFBTSxHQUFHLEVBQUUsSUFBSSxDQUFDLE1BQU0sRUFBRSxLQUFLLENBQUMsRUFBRSxPQUFPLENBQUMsTUFBTSxLQUFLLE1BQU0sR0FBRztBQUNwRyxTQUFPLE1BQU0sVUFBVSxDQUFDLE1BQU0sU0FBUyxJQUFJLElBQUksTUFBTSxLQUFLLEdBQUcsSUFBSTtBQUNuRTtBQUdBLGVBQXNCLFNBQVMsUUFBZ0IsTUFBYyxPQUE0RDtBQUN2SCxRQUFNLE1BQU0sS0FBSyxZQUFZLEdBQUc7QUFDaEMsUUFBTSxDQUFDLE1BQU0sU0FBUyxJQUFJLENBQUMsS0FBSyxNQUFNLEdBQUcsR0FBRyxHQUFHLEtBQUssTUFBTSxHQUFHLENBQUM7QUFDOUQsTUFBSSxPQUFPLEdBQUcsTUFBTSxJQUFJLElBQUk7QUFDNUIsV0FBUyxJQUFJLEdBQUcsTUFBTSxNQUFNLElBQUksR0FBRyxJQUFLLFFBQU8sR0FBRyxNQUFNLElBQUksSUFBSSxJQUFJLENBQUMsR0FBRyxTQUFTO0FBQ2pGLFNBQU87QUFDVDs7O0FDekNPLFNBQVMsTUFBTSxPQUFpQixZQUE0QjtBQUNqRSxTQUFPLEdBQUcsV0FBVyxLQUFLLElBQUksT0FBTyxFQUFFLEdBQUcsTUFBTSxLQUFLLElBQUksQ0FBQztBQUFBO0FBQzVEO0FBTU8sU0FBUyxXQUFXLE1BQWMsUUFBZ0IsTUFBYyxJQUFZLE9BQXlCO0FBQzFHLFFBQU0sWUFBWSxTQUFTO0FBQzNCLFFBQU0sUUFBUSxZQUFZLE9BQU8sS0FBSztBQUN0QyxRQUFNLE1BQU0sWUFBWSxLQUFLLEtBQUs7QUFDbEMsUUFBTSxhQUFhLEtBQUssTUFBTSxLQUFLLFlBQVksTUFBTSxRQUFRLENBQUMsSUFBSSxHQUFHLEtBQUs7QUFDMUUsU0FBTyxLQUFLLE1BQU0sR0FBRyxLQUFLLElBQUksTUFBTSxPQUFPLFFBQVEsYUFBYSxFQUFFLElBQUksS0FBSyxNQUFNLEdBQUc7QUFDdEY7OztBRkVBLGVBQWUsUUFBUSxLQUFVLE1BQWMsTUFBOEI7QUFDM0UsTUFBSSxNQUFNLElBQUksS0FBZ0MsRUFBRyxRQUFPLElBQUksWUFBWSw4QkFBOEIsTUFBTSxLQUFLLElBQUk7QUFDckgsTUFBSSxDQUFDLElBQUksTUFBTSxzQkFBc0IsUUFBUSxHQUFHO0FBRTlDLFVBQU0sSUFBSSxNQUFNLGFBQWEsUUFBUSxFQUFFLE1BQU0sTUFBTSxNQUFTO0FBQUEsRUFDOUQ7QUFDQSxTQUFPLFNBQVMsVUFBVSxNQUFNLENBQUMsU0FBUyxJQUFJLE1BQU0sUUFBUSxPQUFPLElBQUksQ0FBQztBQUMxRTtBQUVBLFNBQVMsTUFBTSxLQUFVLE9BQWMsT0FBMEM7QUFDL0UsUUFBTSxFQUFFLFFBQVEsTUFBTSxNQUFNLE9BQU8sSUFBSTtBQUN2QyxNQUFJLEtBQUssU0FBUyxLQUFNLFFBQU8sSUFBSSxNQUFNLFFBQVEsTUFBTSxDQUFDLFNBQVMsV0FBVyxNQUFNLFFBQVEsTUFBTSxNQUFNLE1BQU0sSUFBSSxLQUFLLENBQUM7QUFFdEgsUUFBTSxPQUFPLE9BQU8sU0FBUyxNQUFNO0FBQ25DLFFBQU0sT0FBTyxPQUFPLE9BQU8sWUFBWSxNQUFNLElBQUksSUFBSSxPQUFPLFVBQVUsTUFBTTtBQUM1RSxRQUFNLEtBQUssT0FBTyxPQUFPLFlBQVksTUFBTSxFQUFFLElBQUksT0FBTyxVQUFVLElBQUk7QUFDdEUsUUFBTSxPQUFPLE1BQU0sT0FBTyxPQUFPLFFBQVEsS0FBSyxJQUFJLEVBQUUsTUFBTSxHQUFHLEtBQUssRUFBRSxDQUFDO0FBQ3JFLFFBQU0sS0FBSyxPQUFPLFlBQVksSUFBSTtBQUNsQyxTQUFPLGFBQWEsTUFBTSxNQUFNLElBQUksYUFBYTtBQUNqRCxTQUFPLFVBQVUsT0FBTyxZQUFZLEtBQUssS0FBSyxNQUFNLENBQUM7QUFDdkQ7QUFFQSxlQUFzQixhQUFhLEtBQVUsT0FBNkI7QUFDeEUsUUFBTSxFQUFFLE9BQU8sS0FBSyxLQUFLLElBQUk7QUFDN0IsUUFBTSxRQUFpQixDQUFDO0FBQ3hCLE1BQUk7QUFDRixVQUFNLE1BQU0sb0JBQUksS0FBSztBQUNyQixlQUFXLFFBQVEsT0FBTztBQUN4QixZQUFNLE9BQU8sTUFBTSxLQUFLLFlBQVk7QUFDcEMsWUFBTSxLQUFLLE1BQU0sSUFBSSxNQUFNLGFBQWEsTUFBTSxRQUFRLEtBQUssU0FBUyxNQUFNLEtBQUssR0FBRyxHQUFHLElBQUksR0FBRyxJQUFJLENBQUM7QUFBQSxJQUNuRztBQUNBLFVBQU0sUUFBUSxNQUFNLElBQUksQ0FBQyxTQUFTO0FBQ2hDLFlBQU0sT0FBTyxJQUFJLFlBQVkscUJBQXFCLE1BQU0sS0FBSyxJQUFJO0FBQ2pFLGFBQU8sS0FBSyxXQUFXLEdBQUcsSUFBSSxPQUFPLElBQUksSUFBSTtBQUFBLElBQy9DLENBQUM7QUFDRCxVQUFNLE1BQU0sS0FBSyxPQUFPLEtBQUs7QUFBQSxFQUMvQixTQUFTLEdBQUc7QUFDVixZQUFRLE1BQU0sbUJBQW1CLENBQUM7QUFFbEMsZUFBVyxRQUFRLE1BQU8sT0FBTSxJQUFJLE1BQU0sT0FBTyxJQUFJLEVBQUUsTUFBTSxNQUFNLE1BQVM7QUFDNUUsdUJBQUcsT0FBTywrQkFBK0IsYUFBYSxRQUFRLEVBQUUsVUFBVSxPQUFPLENBQUMsQ0FBQyxJQUFJLEVBQUUsTUFBTSxRQUFRLENBQUM7QUFBQSxFQUMxRztBQUNGOzs7QUc1REEsc0JBQTZFO0FBQzdFLElBQUFDLG1CQUFtQjtBQUtaLElBQU0scUJBQU4sY0FBaUMsaUNBQWlCO0FBQUEsRUFDdkQsVUFBZ0I7QUFDZCxVQUFNLEVBQUUsWUFBWSxJQUFJO0FBQ3hCLGdCQUFZLE1BQU07QUFDbEIsVUFBTSxRQUFRLEtBQUssSUFBSTtBQUN2QixVQUFNLFFBQVEsYUFBYSxLQUFLO0FBQ2hDLFVBQU0sVUFBVSxvQkFBRyxTQUFTLFFBQVEsYUFBYSxVQUFVO0FBRTNELFVBQU0sUUFBUSxJQUFJLG9CQUFHLFNBQVMsSUFBSSxPQUFPLEVBQUUsUUFBUSxtQkFBbUI7QUFDdEUsVUFBTSxXQUFXLENBQUMsTUFDaEIsTUFBTSxRQUFRLFFBQVEsQ0FBQyxNQUFNLFlBQVksRUFBRSxTQUFTLElBQUksWUFBTyxFQUFFLE1BQU0sQ0FBQyxDQUFDLHdFQUFtRSw2Q0FBNkM7QUFDM0wsYUFBUyxLQUFLO0FBRWQsVUFBTSxTQUFTLElBQUksb0JBQUcsU0FBUyxJQUFJLE9BQU8sRUFBRSxRQUFRLFFBQVEsRUFBRSxRQUFRLHVDQUF1QztBQUM3RyxRQUFJO0FBQ0osV0FBTyxRQUFRLENBQUMsTUFBTTtBQUNwQixhQUFPO0FBQ1AsUUFBRSxlQUFlLFFBQVEsRUFBRSxTQUFTLFFBQVEsS0FBSyxNQUFNLFdBQVcsUUFBUSxRQUFRO0FBQ2xGLFFBQUUsUUFBUSxhQUFhLGNBQWMsUUFBUTtBQUM3QyxRQUFFLFNBQVMsQ0FBQyxVQUFVO0FBQ3BCLGNBQU0sUUFBUSxZQUFZLEtBQUs7QUFDL0IsWUFBSSxNQUFPLE9BQU0sVUFBVSxLQUFLLEtBQUs7QUFBQSxNQUN2QyxDQUFDO0FBRUQsUUFBRSxRQUFRLGlCQUFpQixRQUFRLE1BQU07QUFDdkMsY0FBTSxRQUFRLGFBQWEsS0FBSztBQUNoQyxZQUFJLFFBQVEsS0FBSyxNQUFNLFNBQVUsR0FBRSxTQUFTLEtBQUs7QUFBQSxNQUNuRCxDQUFDO0FBQUEsSUFDSCxDQUFDO0FBQ0QsV0FBTyxVQUFVLE9BQU8sUUFBUSxLQUFLLE1BQU0sUUFBUTtBQUVuRCxVQUFNLFlBQVksQ0FBQyxNQUF5QjtBQUMxQyxRQUFFLFdBQVcsRUFBRSxRQUFRLHlCQUF5QixRQUFRLG1CQUFtQixNQUFNLG1CQUFtQixDQUFDO0FBQ3JHLFFBQUUsU0FBUyxRQUFRLEtBQUssQ0FBQyxFQUFFLFNBQVMsQ0FBQyxXQUFXO0FBQzlDLGNBQU0sT0FBTyxXQUFZLFdBQTRCLE9BQU8sV0FBWSxTQUEwQixNQUFPLFlBQVksS0FBSyxTQUFTLENBQUMsS0FBSztBQUN6SSxjQUFNLFVBQVUsS0FBSyxJQUFJO0FBQ3pCLGlCQUFTLElBQUk7QUFDYixlQUFPLFVBQVUsT0FBTyxXQUFXLFFBQVE7QUFBQSxNQUM3QyxDQUFDO0FBQUEsSUFDSCxDQUFDO0FBQUEsRUFDSDtBQUNGOzs7QU56Q0EsSUFBcUIscUJBQXJCLGNBQWdELHdCQUFPO0FBQUE7QUFBQSxFQUU3QyxRQUF1QixRQUFRLFFBQVE7QUFBQSxFQUUvQyxTQUFlO0FBQ2IsU0FBSyxjQUFjLEtBQUssSUFBSSxVQUFVLEdBQUcsZ0JBQWdCLENBQUMsS0FBSyxRQUFRLFNBQVMsS0FBSyxLQUFLLEtBQUssSUFBSSxlQUFlLFNBQVMsUUFBUSxJQUFJLENBQUMsQ0FBQztBQUN6SSxTQUFLLGNBQWMsS0FBSyxJQUFJLFVBQVUsR0FBRyxlQUFlLENBQUMsS0FBSyxRQUFRLFNBQVMsS0FBSyxLQUFLLEtBQUssSUFBSSxjQUFjLFFBQVEsUUFBUSxJQUFJLENBQUMsQ0FBQztBQUN0SSxTQUFLLDhCQUE4QixDQUFDLElBQUksUUFBUSxhQUFhLEtBQUssS0FBSyxJQUFJLEdBQUcsQ0FBQztBQUMvRSxTQUFLLGNBQWMsSUFBSSxtQkFBbUIsS0FBSyxLQUFLLElBQUksQ0FBQztBQUV6RCxTQUFLLGlCQUFpQixVQUFVLFFBQWtDLENBQUMsUUFBUSxLQUFLLFVBQVUsSUFBSSxNQUFNLEdBQUcsRUFBRSxTQUFTLEtBQUssQ0FBQztBQUFBLEVBQzFIO0FBQUEsRUFFUSxVQUFVLFFBQWtDO0FBQ2xELFFBQUksRUFBRSxrQkFBa0IscUJBQXFCLENBQUMsT0FBTyxRQUFRLGFBQWEsRUFBRztBQUM3RSxlQUFXLFFBQVEsS0FBSyxJQUFJLFVBQVUsZ0JBQWdCLFVBQVUsR0FBRztBQUNqRSxZQUFNLEVBQUUsT0FBTyxJQUFJLEtBQUs7QUFDeEIsVUFBSSxRQUFRLElBQUksSUFBSSxTQUFTLE1BQU0sRUFBRyxRQUFPLEdBQUcsZUFBZTtBQUFBLElBQ2pFO0FBQUEsRUFDRjtBQUFBLEVBRVEsS0FBSyxLQUFpQyxNQUEyQixLQUF1QixRQUFnQixNQUE4QjtBQUM1SSxRQUFJLElBQUksaUJBQWtCO0FBQzFCLFVBQU0sT0FBTyxLQUFLO0FBQ2xCLFVBQU0sUUFBUSxXQUFpQixJQUFJO0FBQ25DLFFBQUksQ0FBQyxRQUFRLENBQUMsTUFBTSxPQUFRO0FBQzVCLFFBQUksZUFBZTtBQUNuQixRQUFJLE9BQU8sT0FBTyxZQUFZLE9BQU8sVUFBVSxNQUFNLENBQUM7QUFDdEQsUUFBSSxLQUFLLE9BQU8sWUFBWSxPQUFPLFVBQVUsSUFBSSxDQUFDO0FBQ2xELFFBQUksUUFBUSxRQUFRO0FBRWxCLFlBQU0sRUFBRSxTQUFTLEdBQUcsU0FBUyxFQUFFLElBQUk7QUFDbkMsWUFBTSxLQUFNLE9BQXFHO0FBQ2pILFVBQUksR0FBSSxRQUFPLEtBQUssR0FBRyxZQUFZLEVBQUUsR0FBRyxFQUFFLEdBQUcsS0FBSztBQUFBLElBQ3BEO0FBQ0EsVUFBTSxTQUFTLE9BQU8sU0FBUztBQUMvQixTQUFLLFFBQVEsS0FBSyxNQUFNLEtBQUssTUFBTSxhQUFhLEtBQUssS0FBSyxFQUFFLE9BQU8sS0FBSyxRQUFRLE1BQU0sTUFBTSxNQUFNLElBQUksT0FBTyxDQUFDLENBQUM7QUFBQSxFQUNqSDtBQUNGOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfb2JzaWRpYW4iLCAiaW1wb3J0X2hlbGVuaXRlIl0KfQo=
