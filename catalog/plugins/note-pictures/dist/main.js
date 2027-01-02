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
      d.addOptions({ folder: "A folder in the project", beside: "Beside the note", root: "The project folder" });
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL3BpY2sudHMiLCAiLi4vc3JjL3JlYWRpbmcudHMiLCAiLi4vc3JjL3NhdmUudHMiLCAiLi4vc3JjL2ZvbGRlci50cyIsICIuLi9zcmMvaW5zZXJ0LnRzIiwgIi4uL3NyYy9zZXR0aW5ncy50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gUGljdHVyZXMgaW4gbm90ZXM6IHBhc3RlIG9yIGRyb3AgYSBwaWN0dXJlIGludG8gYSBub3RlIGFuZCBpdCBpcyBzYXZlZCBpbiB0aGUgdmF1bHQgYW5kIHNob3duLCBpbiBSZWFkaW5nIHZpZXcgdG9vLlxuaW1wb3J0IHsgUGx1Z2luLCB0eXBlIEVkaXRvciwgdHlwZSBNYXJrZG93bkZpbGVJbmZvIH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgcGljdHVyZXNPZiB9IGZyb20gJy4vcGljayc7XG5pbXBvcnQgeyBmaWxsUGljdHVyZXMgfSBmcm9tICcuL3JlYWRpbmcnO1xuaW1wb3J0IHsgc2F2ZVBpY3R1cmVzIH0gZnJvbSAnLi9zYXZlJztcbmltcG9ydCB7IFBpY3R1cmVzU2V0dGluZ1RhYiB9IGZyb20gJy4vc2V0dGluZ3MnO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBOb3RlUGljdHVyZXNQbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuICAvKiogT25lIHNhdmUgYXQgYSB0aW1lLCBzbyB0d28gcXVpY2sgcGFzdGVzIGRvIG5vdCBwaWNrIHRoZSBzYW1lIG5hbWUuICovXG4gIHByaXZhdGUgcXVldWU6IFByb21pc2U8dm9pZD4gPSBQcm9taXNlLnJlc29sdmUoKTtcblxuICBvbmxvYWQoKTogdm9pZCB7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLndvcmtzcGFjZS5vbignZWRpdG9yLXBhc3RlJywgKGV2dCwgZWRpdG9yLCBpbmZvKSA9PiB0aGlzLnRha2UoZXZ0LCBldnQuY2xpcGJvYXJkRGF0YSwgJ3Bhc3RlJywgZWRpdG9yLCBpbmZvKSkpO1xuICAgIHRoaXMucmVnaXN0ZXJFdmVudCh0aGlzLmFwcC53b3Jrc3BhY2Uub24oJ2VkaXRvci1kcm9wJywgKGV2dCwgZWRpdG9yLCBpbmZvKSA9PiB0aGlzLnRha2UoZXZ0LCBldnQuZGF0YVRyYW5zZmVyLCAnZHJvcCcsIGVkaXRvciwgaW5mbykpKTtcbiAgICB0aGlzLnJlZ2lzdGVyTWFya2Rvd25Qb3N0UHJvY2Vzc29yKChlbCwgY3R4KSA9PiBmaWxsUGljdHVyZXModGhpcy5hcHAsIGVsLCBjdHgpKTtcbiAgICB0aGlzLmFkZFNldHRpbmdUYWIobmV3IFBpY3R1cmVzU2V0dGluZ1RhYih0aGlzLmFwcCwgdGhpcykpO1xuICAgIC8vIFRoZSBlZGl0b3IgbWVhc3VyZXMgYSBwaWN0dXJlJ3MgbGluZSBiZWZvcmUgdGhlIHBpY3R1cmUgaGFzIGxvYWRlZCwgYW5kIGRyYXdzIHRoZSBjdXJzb3Igb3ZlciBpdCB1bnRpbCB0b2xkLlxuICAgIHRoaXMucmVnaXN0ZXJEb21FdmVudChkb2N1bWVudCwgJ2xvYWQnIGFzIGtleW9mIERvY3VtZW50RXZlbnRNYXAsIChldnQpID0+IHRoaXMucmVtZWFzdXJlKGV2dC50YXJnZXQpLCB7IGNhcHR1cmU6IHRydWUgfSk7XG4gIH1cblxuICBwcml2YXRlIHJlbWVhc3VyZSh0YXJnZXQ6IEV2ZW50VGFyZ2V0IHwgbnVsbCk6IHZvaWQge1xuICAgIGlmICghKHRhcmdldCBpbnN0YW5jZW9mIEhUTUxJbWFnZUVsZW1lbnQpIHx8ICF0YXJnZXQuY2xvc2VzdCgnLmNtLWNvbnRlbnQnKSkgcmV0dXJuO1xuICAgIGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKCdtYXJrZG93bicpKSB7XG4gICAgICBjb25zdCB7IGVkaXRvciB9ID0gbGVhZi52aWV3IGFzIHsgZWRpdG9yPzogeyBjbT86IHsgZG9tOiBIVE1MRWxlbWVudDsgcmVxdWVzdE1lYXN1cmUoKTogdm9pZCB9IH0gfTtcbiAgICAgIGlmIChlZGl0b3I/LmNtPy5kb20uY29udGFpbnModGFyZ2V0KSkgZWRpdG9yLmNtLnJlcXVlc3RNZWFzdXJlKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB0YWtlKGV2dDogQ2xpcGJvYXJkRXZlbnQgfCBEcmFnRXZlbnQsIGRhdGE6IERhdGFUcmFuc2ZlciB8IG51bGwsIGhvdzogJ3Bhc3RlJyB8ICdkcm9wJywgZWRpdG9yOiBFZGl0b3IsIGluZm86IE1hcmtkb3duRmlsZUluZm8pOiB2b2lkIHtcbiAgICBpZiAoZXZ0LmRlZmF1bHRQcmV2ZW50ZWQpIHJldHVybjtcbiAgICBjb25zdCBub3RlID0gaW5mby5maWxlO1xuICAgIGNvbnN0IGZpbGVzID0gcGljdHVyZXNPZjxGaWxlPihkYXRhKTtcbiAgICBpZiAoIW5vdGUgfHwgIWZpbGVzLmxlbmd0aCkgcmV0dXJuO1xuICAgIGV2dC5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGxldCBmcm9tID0gZWRpdG9yLnBvc1RvT2Zmc2V0KGVkaXRvci5nZXRDdXJzb3IoJ2Zyb20nKSk7XG4gICAgbGV0IHRvID0gZWRpdG9yLnBvc1RvT2Zmc2V0KGVkaXRvci5nZXRDdXJzb3IoJ3RvJykpO1xuICAgIGlmIChob3cgPT09ICdkcm9wJykge1xuICAgICAgLy8gVW5kZXIgdGhlIHBvaW50ZXIsIG5vdCBhdCB0aGUgY3Vyc29yLiBDb2RlTWlycm9yJ3MgdmlldyBpcyB0aGUgb25seSB3YXkgdG8gYXNrLlxuICAgICAgY29uc3QgeyBjbGllbnRYOiB4LCBjbGllbnRZOiB5IH0gPSBldnQgYXMgRHJhZ0V2ZW50O1xuICAgICAgY29uc3QgY20gPSAoZWRpdG9yIGFzIHVua25vd24gYXMgeyBjbT86IHsgcG9zQXRDb29yZHMoYXQ6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSwgcHJlY2lzZTogZmFsc2UpOiBudW1iZXIgfSB9KS5jbTtcbiAgICAgIGlmIChjbSkgZnJvbSA9IHRvID0gY20ucG9zQXRDb29yZHMoeyB4LCB5IH0sIGZhbHNlKTtcbiAgICB9XG4gICAgY29uc3QgYmVmb3JlID0gZWRpdG9yLmdldFZhbHVlKCk7XG4gICAgdGhpcy5xdWV1ZSA9IHRoaXMucXVldWUudGhlbigoKSA9PiBzYXZlUGljdHVyZXModGhpcy5hcHAsIHsgZmlsZXMsIGhvdywgZWRpdG9yLCBpbmZvLCBub3RlLCBmcm9tLCB0bywgYmVmb3JlIH0pKTtcbiAgfVxufVxuIiwgIi8vIFdoYXQgdG8gdGFrZSBmcm9tIGEgcGFzdGUgb3IgYSBkcm9wLCBhbmQgd2hhdCB0byBjYWxsIGl0LiBObyBhcHAsIHNvIGl0IGlzIHRlc3RlZCBhbG9uZS5cblxuZXhwb3J0IGNvbnN0IFBJQ1RVUkVfRVhURU5TSU9OUyA9IFsncG5nJywgJ2pwZycsICdqcGVnJywgJ2dpZicsICdzdmcnLCAnd2VicCcsICdibXAnLCAnYXZpZiddO1xuXG5jb25zdCBUWVBFX0VYVEVOU0lPTjogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgJ2ltYWdlL3BuZyc6ICdwbmcnLFxuICAnaW1hZ2UvanBlZyc6ICdqcGcnLFxuICAnaW1hZ2UvZ2lmJzogJ2dpZicsXG4gICdpbWFnZS9zdmcreG1sJzogJ3N2ZycsXG4gICdpbWFnZS93ZWJwJzogJ3dlYnAnLFxuICAnaW1hZ2UvYm1wJzogJ2JtcCcsXG4gICdpbWFnZS9hdmlmJzogJ2F2aWYnLFxufTtcblxuLyoqIExvbmdlc3QgbmFtZSBiZWZvcmUgaXRzIGV4dGVuc2lvbjogd2VsbCBpbnNpZGUgdGhlIGZpbGUgc3lzdGVtJ3MgMjU1IGJ5dGVzLCB3aXRoIHJvb20gZm9yIGEgbnVtYmVyLiAqL1xuY29uc3QgTUFYX05BTUVfQllURVMgPSAxODA7XG5cbmV4cG9ydCBpbnRlcmZhY2UgVHJhbnNmZXI8Rj4ge1xuICBmaWxlcz86IEFycmF5TGlrZTxGPiB8IG51bGw7XG4gIGdldERhdGE/KHR5cGU6IHN0cmluZyk6IHN0cmluZztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBQaWNrZWRGaWxlIHtcbiAgbmFtZTogc3RyaW5nO1xuICB0eXBlOiBzdHJpbmc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwaWN0dXJlRXh0ZW5zaW9uKGZpbGU6IFBpY2tlZEZpbGUpOiBzdHJpbmcgfCBudWxsIHtcbiAgY29uc3QgYnlUeXBlID0gVFlQRV9FWFRFTlNJT05bZmlsZS50eXBlXTtcbiAgY29uc3QgZG90ID0gZmlsZS5uYW1lLmxhc3RJbmRleE9mKCcuJyk7XG4gIGNvbnN0IGJ5TmFtZSA9IGRvdCA+PSAwID8gZmlsZS5uYW1lLnNsaWNlKGRvdCArIDEpLnRvTG93ZXJDYXNlKCkgOiAnJztcbiAgaWYgKGJ5VHlwZSkgcmV0dXJuIGJ5TmFtZSAmJiBUWVBFX0VYVEVOU0lPTltmaWxlLnR5cGVdID09PSAoYnlOYW1lID09PSAnanBlZycgPyAnanBnJyA6IGJ5TmFtZSkgPyBieU5hbWUgOiBieVR5cGU7XG4gIHJldHVybiAhZmlsZS50eXBlICYmIFBJQ1RVUkVfRVhURU5TSU9OUy5pbmNsdWRlcyhieU5hbWUpID8gYnlOYW1lIDogbnVsbDtcbn1cblxuLyoqIFRoZSBwaWN0dXJlIGZpbGVzIG9mIGEgcGFzdGUgb3IgYSBkcm9wLCBpbiBvcmRlci4gTm9uZSB3aGVuIGl0IGFsc28gaG9sZHMgdGV4dDogdGhlIHRleHQgaXMgd2hhdCB3YXMgbWVhbnQuICovXG5leHBvcnQgZnVuY3Rpb24gcGljdHVyZXNPZjxGIGV4dGVuZHMgUGlja2VkRmlsZT4oZGF0YTogVHJhbnNmZXI8Rj4gfCBudWxsIHwgdW5kZWZpbmVkKTogRltdIHtcbiAgaWYgKCFkYXRhIHx8IGRhdGEuZ2V0RGF0YT8uKCd0ZXh0L3BsYWluJykpIHJldHVybiBbXTtcbiAgcmV0dXJuIEFycmF5LmZyb20oZGF0YS5maWxlcyA/PyBbXSkuZmlsdGVyKChmKSA9PiBwaWN0dXJlRXh0ZW5zaW9uKGYpICE9PSBudWxsKTtcbn1cblxuY29uc3QgdHdvID0gKG46IG51bWJlcik6IHN0cmluZyA9PiBTdHJpbmcobikucGFkU3RhcnQoMiwgJzAnKTtcblxuZXhwb3J0IGZ1bmN0aW9uIHN0YW1wKGQ6IERhdGUpOiBzdHJpbmcge1xuICByZXR1cm4gYCR7ZC5nZXRGdWxsWWVhcigpfSR7dHdvKGQuZ2V0TW9udGgoKSArIDEpfSR7dHdvKGQuZ2V0RGF0ZSgpKX0ke3R3byhkLmdldEhvdXJzKCkpfSR7dHdvKGQuZ2V0TWludXRlcygpKX0ke3R3byhkLmdldFNlY29uZHMoKSl9YDtcbn1cblxuZnVuY3Rpb24gc2hvcnRlbihuYW1lOiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBlbmNvZGVyID0gbmV3IFRleHRFbmNvZGVyKCk7XG4gIGxldCBvdXQgPSAnJztcbiAgbGV0IGJ5dGVzID0gMDtcbiAgZm9yIChjb25zdCBjaCBvZiBuYW1lKSB7XG4gICAgYnl0ZXMgKz0gZW5jb2Rlci5lbmNvZGUoY2gpLmxlbmd0aDtcbiAgICBpZiAoYnl0ZXMgPiBNQVhfTkFNRV9CWVRFUykgYnJlYWs7XG4gICAgb3V0ICs9IGNoO1xuICB9XG4gIHJldHVybiBvdXQudHJpbSgpO1xufVxuXG4vKiogQSBwYXN0ZWQgcGljdHVyZSBpcyBuYW1lZCBmb3IgdGhlIG1vbWVudCwgYXMgT2JzaWRpYW4gZG9lcy4gQSBkcm9wcGVkIG9uZSBrZWVwcyBpdHMgbmFtZSwgbGVzcyB3aGF0IGEgbGluayBjYW5ub3QgaG9sZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBmaWxlTmFtZShmaWxlOiBQaWNrZWRGaWxlLCBob3c6ICdwYXN0ZScgfCAnZHJvcCcsIG5vdzogRGF0ZSk6IHN0cmluZyB7XG4gIGNvbnN0IGV4dGVuc2lvbiA9IHBpY3R1cmVFeHRlbnNpb24oZmlsZSkgPz8gJ3BuZyc7XG4gIGxldCBiYXNlID0gJyc7XG4gIGlmIChob3cgPT09ICdkcm9wJykge1xuICAgIGNvbnN0IGRvdCA9IGZpbGUubmFtZS5sYXN0SW5kZXhPZignLicpO1xuICAgIGNvbnN0IHN0ZW0gPSBkb3QgPiAwID8gZmlsZS5uYW1lLnNsaWNlKDAsIGRvdCkgOiBmaWxlLm5hbWU7XG4gICAgLy8gZXNsaW50LWRpc2FibGUtbmV4dC1saW5lIG5vLWNvbnRyb2wtcmVnZXhcbiAgICBiYXNlID0gc2hvcnRlbihzdGVtLnJlcGxhY2UoL1tcXHUwMDAwLVxcdTAwMWZbXFxdI158XFxcXC86Kj9cIjw+XSsvZywgJyAnKS5yZXBsYWNlKC9cXHMrL2csICcgJykucmVwbGFjZSgvXlsuIF0rLywgJycpLnRyaW0oKSk7XG4gIH1cbiAgcmV0dXJuIGAke2Jhc2UgfHwgYFBhc3RlZCBpbWFnZSAke3N0YW1wKG5vdyl9YH0uJHtleHRlbnNpb259YDtcbn1cbiIsICIvLyBSZWFkaW5nIHZpZXcgbGVhdmVzIGEgbWFya2VkLCBlbXB0eSBwbGFjZSBmb3IgZWFjaCBwaWN0dXJlIG9mIHRoZSB2YXVsdDogdGhpcyBmaWxscyBpdC5cbmltcG9ydCB0eXBlIHsgQXBwLCBNYXJrZG93blBvc3RQcm9jZXNzb3JDb250ZXh0IH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgUElDVFVSRV9FWFRFTlNJT05TIH0gZnJvbSAnLi9waWNrJztcblxuY29uc3QgZGVjb2RlID0gKHM6IHN0cmluZyk6IHN0cmluZyA9PiB7XG4gIHRyeSB7XG4gICAgcmV0dXJuIGRlY29kZVVSSUNvbXBvbmVudChzKTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIHM7XG4gIH1cbn07XG5cbmZ1bmN0aW9uIHBpY3R1cmUoYXBwOiBBcHAsIGVsOiBIVE1MRWxlbWVudCwgdGFyZ2V0OiBzdHJpbmcsIGFsdDogc3RyaW5nLCBzb3VyY2VQYXRoOiBzdHJpbmcpOiBIVE1MRWxlbWVudCB8IG51bGwge1xuICBjb25zdCBwYXRoID0gdGFyZ2V0LnNwbGl0KC9bI158XS8pWzBdITtcbiAgY29uc3QgZmlsZSA9IGFwcC5tZXRhZGF0YUNhY2hlLmdldEZpcnN0TGlua3BhdGhEZXN0KHBhdGgsIHNvdXJjZVBhdGgpO1xuICBpZiAoIWZpbGUpIHJldHVybiBudWxsO1xuICBjb25zdCBpbWcgPSBlbC5vd25lckRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2ltZycpO1xuICBpbWcuY2xhc3NOYW1lID0gJ25vdGUtcGljdHVyZXMtaW1nJztcbiAgaW1nLnNyYyA9IGFwcC52YXVsdC5nZXRSZXNvdXJjZVBhdGgoZmlsZSk7XG4gIGltZy5hbHQgPSAhYWx0IHx8IC9eXFxkKyh4XFxkKyk/JC8udGVzdChhbHQpID8gZmlsZS5uYW1lIDogYWx0O1xuICByZXR1cm4gaW1nO1xufVxuXG5mdW5jdGlvbiBtaXNzaW5nKGVsOiBIVE1MRWxlbWVudCwgdGFyZ2V0OiBzdHJpbmcpOiB2b2lkIHtcbiAgZWwuY2xhc3NMaXN0LmFkZCgnbm90ZS1waWN0dXJlcy1taXNzaW5nJyk7XG4gIGVsLnRleHRDb250ZW50ID0gYCR7dGFyZ2V0LnNwbGl0KC9bI158XS8pWzBdfSBjb3VsZCBub3QgYmUgZm91bmRgO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZmlsbFBpY3R1cmVzKGFwcDogQXBwLCByb290OiBIVE1MRWxlbWVudCwgY3R4OiBNYXJrZG93blBvc3RQcm9jZXNzb3JDb250ZXh0KTogdm9pZCB7XG4gIGZvciAoY29uc3QgZWwgb2YgQXJyYXkuZnJvbShyb290LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KCdzcGFuLmludGVybmFsLWVtYmVkLmltYWdlLWVtYmVkJykpKSB7XG4gICAgY29uc3QgdGFyZ2V0ID0gZWwuZ2V0QXR0cmlidXRlKCdzcmMnKTtcbiAgICBpZiAoIXRhcmdldCB8fCBlbC5xdWVyeVNlbGVjdG9yKCdpbWcnKSB8fCBlbC5jbGFzc0xpc3QuY29udGFpbnMoJ25vdGUtcGljdHVyZXMtbWlzc2luZycpKSBjb250aW51ZTtcbiAgICBjb25zdCBpbWcgPSBwaWN0dXJlKGFwcCwgZWwsIHRhcmdldCwgZWwuZ2V0QXR0cmlidXRlKCdhbHQnKSA/PyAnJywgY3R4LnNvdXJjZVBhdGgpO1xuICAgIGVsLmNsYXNzTGlzdC5hZGQoJ2lzLWxvYWRlZCcpO1xuICAgIGlmIChpbWcpIGVsLmFwcGVuZENoaWxkKGltZyk7XG4gICAgZWxzZSBtaXNzaW5nKGVsLCB0YXJnZXQpO1xuICB9XG4gIC8vIGAhW10oZm9sZGVyL2EucG5nKWAsIHdoaWNoIGEgdmF1bHQgc2V0IHRvIG1hcmtkb3duIGxpbmtzIHdyaXRlczogdGhlIHBhdGggaXMgdGhlIHZhdWx0J3MsIG5vdCB0aGUgcGFnZSdzLlxuICBmb3IgKGNvbnN0IGVsIG9mIEFycmF5LmZyb20ocm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxJbWFnZUVsZW1lbnQ+KCdpbWcnKSkpIHtcbiAgICBjb25zdCBzcmMgPSBlbC5nZXRBdHRyaWJ1dGUoJ3NyYycpID8/ICcnO1xuICAgIGlmICghc3JjIHx8IC9eKFthLXpdW2EtejAtOSsuLV0qOnxcXC9cXC8pL2kudGVzdChzcmMpKSBjb250aW51ZTtcbiAgICBjb25zdCB0YXJnZXQgPSBkZWNvZGUoc3JjKTtcbiAgICBpZiAoIVBJQ1RVUkVfRVhURU5TSU9OUy5pbmNsdWRlcyh0YXJnZXQuc3BsaXQoL1s/I10vKVswXSEuc3BsaXQoJy4nKS5wb3AoKSEudG9Mb3dlckNhc2UoKSkpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGltZyA9IHBpY3R1cmUoYXBwLCBlbCwgdGFyZ2V0LCBlbC5nZXRBdHRyaWJ1dGUoJ2FsdCcpID8/ICcnLCBjdHguc291cmNlUGF0aCk7XG4gICAgaWYgKGltZykgZWwucmVwbGFjZVdpdGgoaW1nKTtcbiAgICBlbHNlIHtcbiAgICAgIGNvbnN0IHNwYW4gPSBlbC5vd25lckRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICAgIG1pc3Npbmcoc3BhbiwgdGFyZ2V0KTtcbiAgICAgIGVsLnJlcGxhY2VXaXRoKHNwYW4pO1xuICAgIH1cbiAgfVxufVxuIiwgIi8vIFNhdmVzIHRoZSBwaWN0dXJlcyBvZiBvbmUgcGFzdGUgb3IgZHJvcCBhbmQgd3JpdGVzIHRoZWlyIGxpbmtzLCBhcyBvbmUgY2hhbmdlIHRvIHRoZSBub3RlLlxuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyB0eXBlIEFwcCwgdHlwZSBFZGl0b3IsIHR5cGUgTWFya2Rvd25GaWxlSW5mbywgdHlwZSBURmlsZSB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IEZBTExCQUNLLCBmcmVlUGF0aCwgaXNTZXQsIHR5cGUgRm9sZGVyQ29uZmlnIH0gZnJvbSAnLi9mb2xkZXInO1xuaW1wb3J0IHsgYmxvY2ssIGluc2VydEludG8gfSBmcm9tICcuL2luc2VydCc7XG5pbXBvcnQgeyBmaWxlTmFtZSB9IGZyb20gJy4vcGljayc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgVGFrZW4ge1xuICBmaWxlczogRmlsZVtdO1xuICBob3c6ICdwYXN0ZScgfCAnZHJvcCc7XG4gIGVkaXRvcjogRWRpdG9yO1xuICBpbmZvOiBNYXJrZG93bkZpbGVJbmZvO1xuICBub3RlOiBURmlsZTtcbiAgLyoqIFdoZXJlIHRoZSBwaWN0dXJlcyBnbzogdGhlIHNlbGVjdGlvbiwgb3IgdGhlIGRyb3AgcG9pbnQuIE9mZnNldHMgaW50byBgYmVmb3JlYC4gKi9cbiAgZnJvbTogbnVtYmVyO1xuICB0bzogbnVtYmVyO1xuICBiZWZvcmU6IHN0cmluZztcbn1cblxuYXN5bmMgZnVuY3Rpb24gcGF0aEZvcihhcHA6IEFwcCwgbmFtZTogc3RyaW5nLCBub3RlOiBURmlsZSk6IFByb21pc2U8c3RyaW5nPiB7XG4gIGlmIChpc1NldChhcHAudmF1bHQgYXMgdW5rbm93biBhcyBGb2xkZXJDb25maWcpKSByZXR1cm4gYXBwLmZpbGVNYW5hZ2VyLmdldEF2YWlsYWJsZVBhdGhGb3JBdHRhY2htZW50KG5hbWUsIG5vdGUucGF0aCk7XG4gIGlmICghYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChGQUxMQkFDSykpIHtcbiAgICAvLyBTb21lb25lIGVsc2UgbWF5IG1ha2UgaXQgZmlyc3Q7IHNhdmluZyBzYXlzIGlmIGl0IGlzIG5vdCB0aGVyZS5cbiAgICBhd2FpdCBhcHAudmF1bHQuY3JlYXRlRm9sZGVyKEZBTExCQUNLKS5jYXRjaCgoKSA9PiB1bmRlZmluZWQpO1xuICB9XG4gIHJldHVybiBmcmVlUGF0aChGQUxMQkFDSywgbmFtZSwgKHBhdGgpID0+IGFwcC52YXVsdC5hZGFwdGVyLmV4aXN0cyhwYXRoKSk7XG59XG5cbmZ1bmN0aW9uIHdyaXRlKGFwcDogQXBwLCB0YWtlbjogVGFrZW4sIGxpbmtzOiBzdHJpbmdbXSk6IHZvaWQgfCBQcm9taXNlPHVua25vd24+IHtcbiAgY29uc3QgeyBlZGl0b3IsIGluZm8sIG5vdGUsIGJlZm9yZSB9ID0gdGFrZW47XG4gIGlmIChpbmZvLmZpbGUgIT09IG5vdGUpIHJldHVybiBhcHAudmF1bHQucHJvY2Vzcyhub3RlLCAoZGF0YSkgPT4gaW5zZXJ0SW50byhkYXRhLCBiZWZvcmUsIHRha2VuLmZyb20sIHRha2VuLnRvLCBsaW5rcykpO1xuICAvLyBUeXBlZCBvbiB3aGlsZSBpdCBzYXZlZDogZ28gd2hlcmUgdGhlIGN1cnNvciBpcyBub3cuXG4gIGNvbnN0IHNhbWUgPSBlZGl0b3IuZ2V0VmFsdWUoKSA9PT0gYmVmb3JlO1xuICBjb25zdCBmcm9tID0gc2FtZSA/IGVkaXRvci5vZmZzZXRUb1Bvcyh0YWtlbi5mcm9tKSA6IGVkaXRvci5nZXRDdXJzb3IoJ2Zyb20nKTtcbiAgY29uc3QgdG8gPSBzYW1lID8gZWRpdG9yLm9mZnNldFRvUG9zKHRha2VuLnRvKSA6IGVkaXRvci5nZXRDdXJzb3IoJ3RvJyk7XG4gIGNvbnN0IHRleHQgPSBibG9jayhsaW5rcywgZWRpdG9yLmdldExpbmUoZnJvbS5saW5lKS5zbGljZSgwLCBmcm9tLmNoKSk7XG4gIGNvbnN0IGF0ID0gZWRpdG9yLnBvc1RvT2Zmc2V0KGZyb20pO1xuICBlZGl0b3IucmVwbGFjZVJhbmdlKHRleHQsIGZyb20sIHRvLCAnaW5wdXQucGFzdGUnKTtcbiAgZWRpdG9yLnNldEN1cnNvcihlZGl0b3Iub2Zmc2V0VG9Qb3MoYXQgKyB0ZXh0Lmxlbmd0aCkpO1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVBpY3R1cmVzKGFwcDogQXBwLCB0YWtlbjogVGFrZW4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3QgeyBmaWxlcywgaG93LCBub3RlIH0gPSB0YWtlbjtcbiAgY29uc3Qgc2F2ZWQ6IFRGaWxlW10gPSBbXTtcbiAgdHJ5IHtcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xuICAgIGZvciAoY29uc3QgZmlsZSBvZiBmaWxlcykge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGZpbGUuYXJyYXlCdWZmZXIoKTtcbiAgICAgIHNhdmVkLnB1c2goYXdhaXQgYXBwLnZhdWx0LmNyZWF0ZUJpbmFyeShhd2FpdCBwYXRoRm9yKGFwcCwgZmlsZU5hbWUoZmlsZSwgaG93LCBub3cpLCBub3RlKSwgZGF0YSkpO1xuICAgIH1cbiAgICBjb25zdCBsaW5rcyA9IHNhdmVkLm1hcCgoZmlsZSkgPT4ge1xuICAgICAgY29uc3QgbGluayA9IGFwcC5maWxlTWFuYWdlci5nZW5lcmF0ZU1hcmtkb3duTGluayhmaWxlLCBub3RlLnBhdGgpO1xuICAgICAgcmV0dXJuIGxpbmsuc3RhcnRzV2l0aCgnIScpID8gbGluayA6IGAhJHtsaW5rfWA7XG4gICAgfSk7XG4gICAgYXdhaXQgd3JpdGUoYXBwLCB0YWtlbiwgbGlua3MpO1xuICB9IGNhdGNoIChlKSB7XG4gICAgY29uc29sZS5lcnJvcignW25vdGUtcGljdHVyZXNdJywgZSk7XG4gICAgLy8gVGhlIG5vdGUgaGFzIG5vIGxpbmsgdG8gdGhlbSwgc28gdGhleSB3b3VsZCBvbmx5IGJlIGxlZnQgYmVoaW5kLlxuICAgIGZvciAoY29uc3QgZmlsZSBvZiBzYXZlZCkgYXdhaXQgYXBwLnZhdWx0LmRlbGV0ZShmaWxlKS5jYXRjaCgoKSA9PiB1bmRlZmluZWQpO1xuICAgIHVpLm5vdGljZShgQ291bGQgbm90IHNhdmUgdGhlIHBpY3R1cmU6ICR7ZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpfWAsIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgfVxufVxuIiwgIi8vIFdoZXJlIHBpY3R1cmVzIGdvOiB0aGUgdmF1bHQncyBgYXR0YWNobWVudEZvbGRlclBhdGhgLCBvciBgQXR0YWNobWVudHNgIHdoaWxlIG5vdGhpbmcgc2V0cyBvbmUuIE5vIGFwcC5cblxuZXhwb3J0IGNvbnN0IEtFWSA9ICdhdHRhY2htZW50Rm9sZGVyUGF0aCc7XG5leHBvcnQgY29uc3QgRkFMTEJBQ0sgPSAnQXR0YWNobWVudHMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEZvbGRlckNvbmZpZyB7XG4gIGdldENvbmZpZyhrZXk6IHN0cmluZyk6IHVua25vd247XG4gIGlzQ29uZmlnRXhwbGljaXQoa2V5OiBzdHJpbmcpOiBib29sZWFuO1xufVxuXG5leHBvcnQgdHlwZSBXaGVyZSA9ICdmb2xkZXInIHwgJ2Jlc2lkZScgfCAncm9vdCc7XG5cbi8qKlxuICogV2hldGhlciBhbnl0aGluZyBzYXlzIHdoZXJlIGF0dGFjaG1lbnRzIGdvOiB0aGUgdmF1bHQncyBvd24gdmFsdWUsIG9yIHlvdXIgdmFsdWUgZm9yIGV2ZXJ5IHZhdWx0LiBIZWxlbml0ZSdzIGJ1aWx0LWluXG4gKiBgL2AgZG9lcyBub3QgY291bnQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpc1NldCh2YXVsdDogRm9sZGVyQ29uZmlnKTogYm9vbGVhbiB7XG4gIGlmICh2YXVsdC5pc0NvbmZpZ0V4cGxpY2l0KEtFWSkpIHJldHVybiB0cnVlO1xuICBjb25zdCB2YWx1ZSA9IHZhdWx0LmdldENvbmZpZyhLRVkpO1xuICByZXR1cm4gdHlwZW9mIHZhbHVlID09PSAnc3RyaW5nJyAmJiB2YWx1ZSAhPT0gJycgJiYgdmFsdWUgIT09ICcvJztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGN1cnJlbnRWYWx1ZSh2YXVsdDogRm9sZGVyQ29uZmlnKTogc3RyaW5nIHtcbiAgcmV0dXJuIGlzU2V0KHZhdWx0KSA/IFN0cmluZyh2YXVsdC5nZXRDb25maWcoS0VZKSA/PyAnLycpIDogRkFMTEJBQ0s7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiB3aGVyZU9mKHZhbHVlOiBzdHJpbmcpOiBXaGVyZSB7XG4gIGlmICh2YWx1ZSA9PT0gJy8nIHx8IHZhbHVlID09PSAnJykgcmV0dXJuICdyb290JztcbiAgcmV0dXJuIHZhbHVlID09PSAnLicgfHwgdmFsdWUuc3RhcnRzV2l0aCgnLi8nKSA/ICdiZXNpZGUnIDogJ2ZvbGRlcic7XG59XG5cbi8qKiBXaGF0IGEgdHlwZWQgZm9sZGVyIG5hbWUgaXMgc2F2ZWQgYXMuIGBudWxsYDogbm90IGEgZm9sZGVyIG9mIHRoZSB2YXVsdCwgb3Igbm90aGluZyB0eXBlZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjbGVhbkZvbGRlcih0eXBlZDogc3RyaW5nKTogc3RyaW5nIHwgbnVsbCB7XG4gIGNvbnN0IHBhcnRzID0gdHlwZWQucmVwbGFjZSgvXFxcXC9nLCAnLycpLnNwbGl0KCcvJykubWFwKChwKSA9PiBwLnRyaW0oKSkuZmlsdGVyKChwKSA9PiBwICYmIHAgIT09ICcuJyk7XG4gIHJldHVybiBwYXJ0cy5sZW5ndGggJiYgIXBhcnRzLmluY2x1ZGVzKCcuLicpID8gcGFydHMuam9pbignLycpIDogbnVsbDtcbn1cblxuLyoqIGBuYW1lYCwgdGhlbiBgbmFtZSAxYCwgYG5hbWUgMmBcdTIwMjYgaW4gYGZvbGRlcmAsIHVudGlsIGB0YWtlbmAgc2F5cyBvbmUgaXMgZnJlZS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBmcmVlUGF0aChmb2xkZXI6IHN0cmluZywgbmFtZTogc3RyaW5nLCB0YWtlbjogKHBhdGg6IHN0cmluZykgPT4gUHJvbWlzZTxib29sZWFuPik6IFByb21pc2U8c3RyaW5nPiB7XG4gIGNvbnN0IGRvdCA9IG5hbWUubGFzdEluZGV4T2YoJy4nKTtcbiAgY29uc3QgW2Jhc2UsIGV4dGVuc2lvbl0gPSBbbmFtZS5zbGljZSgwLCBkb3QpLCBuYW1lLnNsaWNlKGRvdCldO1xuICBsZXQgcGF0aCA9IGAke2ZvbGRlcn0vJHtuYW1lfWA7XG4gIGZvciAobGV0IGkgPSAxOyBhd2FpdCB0YWtlbihwYXRoKTsgaSsrKSBwYXRoID0gYCR7Zm9sZGVyfS8ke2Jhc2V9ICR7aX0ke2V4dGVuc2lvbn1gO1xuICByZXR1cm4gcGF0aDtcbn1cbiIsICIvLyBUaGUgdGV4dCB0aGF0IGdvZXMgaW50byB0aGUgbm90ZSwgYW5kIHdoZXJlLiBObyBhcHAuXG5cbi8qKiBUaGUgbGlua3MsIGVhY2ggb24gYSBsaW5lIG9mIGl0cyBvd24sIHdpdGggdGhlIGN1cnNvciBsZWZ0IG9uIHRoZSBsaW5lIGFmdGVyLiBgbGluZUJlZm9yZWA6IHdoYXQgaXMgbGVmdCBvZiB0aGUgY3Vyc29yLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGJsb2NrKGxpbmtzOiBzdHJpbmdbXSwgbGluZUJlZm9yZTogc3RyaW5nKTogc3RyaW5nIHtcbiAgcmV0dXJuIGAke2xpbmVCZWZvcmUudHJpbSgpID8gJ1xcbicgOiAnJ30ke2xpbmtzLmpvaW4oJ1xcbicpfVxcbmA7XG59XG5cbi8qKlxuICogVGhlIG5vdGUncyBuZXcgdGV4dCB3aGVuIGl0IGlzIG5vIGxvbmdlciBvcGVuIHdoZXJlIHRoZSBwaWN0dXJlIHdhcyBwYXN0ZWQ6IGF0IHRoZSBzYW1lIHBsYWNlIGlmIHRoZSBub3RlIGhhcyBub3QgY2hhbmdlZFxuICogc2luY2UsIGVsc2UgYXQgaXRzIGVuZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGluc2VydEludG8oZGF0YTogc3RyaW5nLCBiZWZvcmU6IHN0cmluZywgZnJvbTogbnVtYmVyLCB0bzogbnVtYmVyLCBsaW5rczogc3RyaW5nW10pOiBzdHJpbmcge1xuICBjb25zdCB1bmNoYW5nZWQgPSBkYXRhID09PSBiZWZvcmU7XG4gIGNvbnN0IHN0YXJ0ID0gdW5jaGFuZ2VkID8gZnJvbSA6IGRhdGEubGVuZ3RoO1xuICBjb25zdCBlbmQgPSB1bmNoYW5nZWQgPyB0byA6IGRhdGEubGVuZ3RoO1xuICBjb25zdCBsaW5lQmVmb3JlID0gZGF0YS5zbGljZShkYXRhLmxhc3RJbmRleE9mKCdcXG4nLCBzdGFydCAtIDEpICsgMSwgc3RhcnQpO1xuICByZXR1cm4gZGF0YS5zbGljZSgwLCBzdGFydCkgKyBibG9jayhsaW5rcywgc3RhcnQgPyBsaW5lQmVmb3JlIDogJycpICsgZGF0YS5zbGljZShlbmQpO1xufVxuIiwgIi8vIFR3byByb3dzIG92ZXIgdGhlIHZhdWx0J3Mgb3duIGF0dGFjaG1lbnQgZm9sZGVyLCB3aGljaCBoYXMgbm8gY29udHJvbCBvZiBpdHMgb3duLlxuaW1wb3J0IHsgUGx1Z2luU2V0dGluZ1RhYiwgdHlwZSBEcm9wZG93bkNvbXBvbmVudCwgdHlwZSBUZXh0Q29tcG9uZW50IH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBGQUxMQkFDSywgS0VZLCBjbGVhbkZvbGRlciwgY3VycmVudFZhbHVlLCB3aGVyZU9mLCB0eXBlIEZvbGRlckNvbmZpZywgdHlwZSBXaGVyZSB9IGZyb20gJy4vZm9sZGVyJztcblxudHlwZSBDb25maWcgPSBGb2xkZXJDb25maWcgJiB7IHNldENvbmZpZyhrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIH07XG5cbmV4cG9ydCBjbGFzcyBQaWN0dXJlc1NldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcbiAgZGlzcGxheSgpOiB2b2lkIHtcbiAgICBjb25zdCB7IGNvbnRhaW5lckVsIH0gPSB0aGlzO1xuICAgIGNvbnRhaW5lckVsLmVtcHR5KCk7XG4gICAgY29uc3QgdmF1bHQgPSB0aGlzLmFwcC52YXVsdCBhcyB1bmtub3duIGFzIENvbmZpZztcbiAgICBjb25zdCB2YWx1ZSA9IGN1cnJlbnRWYWx1ZSh2YXVsdCk7XG4gICAgY29uc3Qgc2VjdGlvbiA9IHVpLnNldHRpbmdzLnNlY3Rpb24oY29udGFpbmVyRWwsICdQaWN0dXJlcycpO1xuXG4gICAgY29uc3Qgd2hlcmUgPSBuZXcgdWkuc2V0dGluZ3Mucm93KHNlY3Rpb24pLnNldE5hbWUoJ1doZXJlIHBpY3R1cmVzIGdvJyk7XG4gICAgY29uc3QgZGVzY3JpYmUgPSAodjogc3RyaW5nKSA9PlxuICAgICAgd2hlcmUuc2V0RGVzYyh3aGVyZU9mKHYpID09PSAnYmVzaWRlJyAmJiB2Lmxlbmd0aCA+IDIgPyBgSW4gXHUyMDFDJHt2LnNsaWNlKDIpfVx1MjAxRCBiZXNpZGUgdGhlIG5vdGUuIEFsc28gdXNlZCBieSBvdGhlciBwbHVnaW5zIHRoYXQgc2F2ZSBmaWxlcy5gIDogJ0Fsc28gdXNlZCBieSBvdGhlciBwbHVnaW5zIHRoYXQgc2F2ZSBmaWxlcy4nKTtcbiAgICBkZXNjcmliZSh2YWx1ZSk7XG5cbiAgICBjb25zdCBmb2xkZXIgPSBuZXcgdWkuc2V0dGluZ3Mucm93KHNlY3Rpb24pLnNldE5hbWUoJ0ZvbGRlcicpLnNldERlc2MoJ01hZGUgd2hlbiB0aGUgZmlyc3QgcGljdHVyZSBpcyBzYXZlZC4nKTtcbiAgICBsZXQgdGV4dCE6IFRleHRDb21wb25lbnQ7XG4gICAgZm9sZGVyLmFkZFRleHQoKHQpID0+IHtcbiAgICAgIHRleHQgPSB0O1xuICAgICAgdC5zZXRQbGFjZWhvbGRlcihGQUxMQkFDSykuc2V0VmFsdWUod2hlcmVPZih2YWx1ZSkgPT09ICdmb2xkZXInID8gdmFsdWUgOiBGQUxMQkFDSyk7XG4gICAgICB0LmlucHV0RWwuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ0ZvbGRlcicpO1xuICAgICAgdC5vbkNoYW5nZSgodHlwZWQpID0+IHtcbiAgICAgICAgY29uc3QgY2xlYW4gPSBjbGVhbkZvbGRlcih0eXBlZCk7XG4gICAgICAgIGlmIChjbGVhbikgdmF1bHQuc2V0Q29uZmlnKEtFWSwgY2xlYW4pO1xuICAgICAgfSk7XG4gICAgICAvLyBXaGF0IGlzIG5vdCBhIGZvbGRlciBvZiB0aGUgdmF1bHQgd2FzIG5vdCBzYXZlZDogc2hvdyB3aGF0IHdhcy5cbiAgICAgIHQuaW5wdXRFbC5hZGRFdmVudExpc3RlbmVyKCdibHVyJywgKCkgPT4ge1xuICAgICAgICBjb25zdCBzYXZlZCA9IGN1cnJlbnRWYWx1ZSh2YXVsdCk7XG4gICAgICAgIGlmICh3aGVyZU9mKHNhdmVkKSA9PT0gJ2ZvbGRlcicpIHQuc2V0VmFsdWUoc2F2ZWQpO1xuICAgICAgfSk7XG4gICAgfSk7XG4gICAgZm9sZGVyLnNldHRpbmdFbC50b2dnbGUod2hlcmVPZih2YWx1ZSkgPT09ICdmb2xkZXInKTtcblxuICAgIHdoZXJlLmFkZERyb3Bkb3duKChkOiBEcm9wZG93bkNvbXBvbmVudCkgPT4ge1xuICAgICAgZC5hZGRPcHRpb25zKHsgZm9sZGVyOiAnQSBmb2xkZXIgaW4gdGhlIHByb2plY3QnLCBiZXNpZGU6ICdCZXNpZGUgdGhlIG5vdGUnLCByb290OiAnVGhlIHByb2plY3QgZm9sZGVyJyB9KTtcbiAgICAgIGQuc2V0VmFsdWUod2hlcmVPZih2YWx1ZSkpLm9uQ2hhbmdlKChjaG9pY2UpID0+IHtcbiAgICAgICAgY29uc3QgbmV4dCA9IGNob2ljZSA9PT0gKCdiZXNpZGUnIHNhdGlzZmllcyBXaGVyZSkgPyAnLi8nIDogY2hvaWNlID09PSAoJ3Jvb3QnIHNhdGlzZmllcyBXaGVyZSkgPyAnLycgOiAoY2xlYW5Gb2xkZXIodGV4dC5nZXRWYWx1ZSgpKSA/PyBGQUxMQkFDSyk7XG4gICAgICAgIHZhdWx0LnNldENvbmZpZyhLRVksIG5leHQpO1xuICAgICAgICBkZXNjcmliZShuZXh0KTtcbiAgICAgICAgZm9sZGVyLnNldHRpbmdFbC50b2dnbGUoY2hvaWNlID09PSAnZm9sZGVyJyk7XG4gICAgICB9KTtcbiAgICB9KTtcbiAgfVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQ0EsSUFBQUEsbUJBQTJEOzs7QUNDcEQsSUFBTSxxQkFBcUIsQ0FBQyxPQUFPLE9BQU8sUUFBUSxPQUFPLE9BQU8sUUFBUSxPQUFPLE1BQU07QUFFNUYsSUFBTSxpQkFBeUM7QUFBQSxFQUM3QyxhQUFhO0FBQUEsRUFDYixjQUFjO0FBQUEsRUFDZCxhQUFhO0FBQUEsRUFDYixpQkFBaUI7QUFBQSxFQUNqQixjQUFjO0FBQUEsRUFDZCxhQUFhO0FBQUEsRUFDYixjQUFjO0FBQ2hCO0FBR0EsSUFBTSxpQkFBaUI7QUFZaEIsU0FBUyxpQkFBaUIsTUFBaUM7QUFDaEUsUUFBTSxTQUFTLGVBQWUsS0FBSyxJQUFJO0FBQ3ZDLFFBQU0sTUFBTSxLQUFLLEtBQUssWUFBWSxHQUFHO0FBQ3JDLFFBQU0sU0FBUyxPQUFPLElBQUksS0FBSyxLQUFLLE1BQU0sTUFBTSxDQUFDLEVBQUUsWUFBWSxJQUFJO0FBQ25FLE1BQUksT0FBUSxRQUFPLFVBQVUsZUFBZSxLQUFLLElBQUksT0FBTyxXQUFXLFNBQVMsUUFBUSxVQUFVLFNBQVM7QUFDM0csU0FBTyxDQUFDLEtBQUssUUFBUSxtQkFBbUIsU0FBUyxNQUFNLElBQUksU0FBUztBQUN0RTtBQUdPLFNBQVMsV0FBaUMsTUFBMkM7QUFDMUYsTUFBSSxDQUFDLFFBQVEsS0FBSyxVQUFVLFlBQVksRUFBRyxRQUFPLENBQUM7QUFDbkQsU0FBTyxNQUFNLEtBQUssS0FBSyxTQUFTLENBQUMsQ0FBQyxFQUFFLE9BQU8sQ0FBQyxNQUFNLGlCQUFpQixDQUFDLE1BQU0sSUFBSTtBQUNoRjtBQUVBLElBQU0sTUFBTSxDQUFDLE1BQXNCLE9BQU8sQ0FBQyxFQUFFLFNBQVMsR0FBRyxHQUFHO0FBRXJELFNBQVMsTUFBTSxHQUFpQjtBQUNyQyxTQUFPLEdBQUcsRUFBRSxZQUFZLENBQUMsR0FBRyxJQUFJLEVBQUUsU0FBUyxJQUFJLENBQUMsQ0FBQyxHQUFHLElBQUksRUFBRSxRQUFRLENBQUMsQ0FBQyxHQUFHLElBQUksRUFBRSxTQUFTLENBQUMsQ0FBQyxHQUFHLElBQUksRUFBRSxXQUFXLENBQUMsQ0FBQyxHQUFHLElBQUksRUFBRSxXQUFXLENBQUMsQ0FBQztBQUN0STtBQUVBLFNBQVMsUUFBUSxNQUFzQjtBQUNyQyxRQUFNLFVBQVUsSUFBSSxZQUFZO0FBQ2hDLE1BQUksTUFBTTtBQUNWLE1BQUksUUFBUTtBQUNaLGFBQVcsTUFBTSxNQUFNO0FBQ3JCLGFBQVMsUUFBUSxPQUFPLEVBQUUsRUFBRTtBQUM1QixRQUFJLFFBQVEsZUFBZ0I7QUFDNUIsV0FBTztBQUFBLEVBQ1Q7QUFDQSxTQUFPLElBQUksS0FBSztBQUNsQjtBQUdPLFNBQVMsU0FBUyxNQUFrQixLQUF1QixLQUFtQjtBQUNuRixRQUFNLFlBQVksaUJBQWlCLElBQUksS0FBSztBQUM1QyxNQUFJLE9BQU87QUFDWCxNQUFJLFFBQVEsUUFBUTtBQUNsQixVQUFNLE1BQU0sS0FBSyxLQUFLLFlBQVksR0FBRztBQUNyQyxVQUFNLE9BQU8sTUFBTSxJQUFJLEtBQUssS0FBSyxNQUFNLEdBQUcsR0FBRyxJQUFJLEtBQUs7QUFFdEQsV0FBTyxRQUFRLEtBQUssUUFBUSxvQ0FBb0MsR0FBRyxFQUFFLFFBQVEsUUFBUSxHQUFHLEVBQUUsUUFBUSxVQUFVLEVBQUUsRUFBRSxLQUFLLENBQUM7QUFBQSxFQUN4SDtBQUNBLFNBQU8sR0FBRyxRQUFRLGdCQUFnQixNQUFNLEdBQUcsQ0FBQyxFQUFFLElBQUksU0FBUztBQUM3RDs7O0FDbEVBLElBQU0sU0FBUyxDQUFDLE1BQXNCO0FBQ3BDLE1BQUk7QUFDRixXQUFPLG1CQUFtQixDQUFDO0FBQUEsRUFDN0IsUUFBUTtBQUNOLFdBQU87QUFBQSxFQUNUO0FBQ0Y7QUFFQSxTQUFTLFFBQVEsS0FBVSxJQUFpQixRQUFnQixLQUFhLFlBQXdDO0FBQy9HLFFBQU0sT0FBTyxPQUFPLE1BQU0sT0FBTyxFQUFFLENBQUM7QUFDcEMsUUFBTSxPQUFPLElBQUksY0FBYyxxQkFBcUIsTUFBTSxVQUFVO0FBQ3BFLE1BQUksQ0FBQyxLQUFNLFFBQU87QUFDbEIsUUFBTSxNQUFNLEdBQUcsY0FBYyxjQUFjLEtBQUs7QUFDaEQsTUFBSSxZQUFZO0FBQ2hCLE1BQUksTUFBTSxJQUFJLE1BQU0sZ0JBQWdCLElBQUk7QUFDeEMsTUFBSSxNQUFNLENBQUMsT0FBTyxlQUFlLEtBQUssR0FBRyxJQUFJLEtBQUssT0FBTztBQUN6RCxTQUFPO0FBQ1Q7QUFFQSxTQUFTLFFBQVEsSUFBaUIsUUFBc0I7QUFDdEQsS0FBRyxVQUFVLElBQUksdUJBQXVCO0FBQ3hDLEtBQUcsY0FBYyxHQUFHLE9BQU8sTUFBTSxPQUFPLEVBQUUsQ0FBQyxDQUFDO0FBQzlDO0FBRU8sU0FBUyxhQUFhLEtBQVUsTUFBbUIsS0FBeUM7QUFDakcsYUFBVyxNQUFNLE1BQU0sS0FBSyxLQUFLLGlCQUE4QixpQ0FBaUMsQ0FBQyxHQUFHO0FBQ2xHLFVBQU0sU0FBUyxHQUFHLGFBQWEsS0FBSztBQUNwQyxRQUFJLENBQUMsVUFBVSxHQUFHLGNBQWMsS0FBSyxLQUFLLEdBQUcsVUFBVSxTQUFTLHVCQUF1QixFQUFHO0FBQzFGLFVBQU0sTUFBTSxRQUFRLEtBQUssSUFBSSxRQUFRLEdBQUcsYUFBYSxLQUFLLEtBQUssSUFBSSxJQUFJLFVBQVU7QUFDakYsT0FBRyxVQUFVLElBQUksV0FBVztBQUM1QixRQUFJLElBQUssSUFBRyxZQUFZLEdBQUc7QUFBQSxRQUN0QixTQUFRLElBQUksTUFBTTtBQUFBLEVBQ3pCO0FBRUEsYUFBVyxNQUFNLE1BQU0sS0FBSyxLQUFLLGlCQUFtQyxLQUFLLENBQUMsR0FBRztBQUMzRSxVQUFNLE1BQU0sR0FBRyxhQUFhLEtBQUssS0FBSztBQUN0QyxRQUFJLENBQUMsT0FBTyw4QkFBOEIsS0FBSyxHQUFHLEVBQUc7QUFDckQsVUFBTSxTQUFTLE9BQU8sR0FBRztBQUN6QixRQUFJLENBQUMsbUJBQW1CLFNBQVMsT0FBTyxNQUFNLE1BQU0sRUFBRSxDQUFDLEVBQUcsTUFBTSxHQUFHLEVBQUUsSUFBSSxFQUFHLFlBQVksQ0FBQyxFQUFHO0FBQzVGLFVBQU0sTUFBTSxRQUFRLEtBQUssSUFBSSxRQUFRLEdBQUcsYUFBYSxLQUFLLEtBQUssSUFBSSxJQUFJLFVBQVU7QUFDakYsUUFBSSxJQUFLLElBQUcsWUFBWSxHQUFHO0FBQUEsU0FDdEI7QUFDSCxZQUFNLE9BQU8sR0FBRyxjQUFjLGNBQWMsTUFBTTtBQUNsRCxjQUFRLE1BQU0sTUFBTTtBQUNwQixTQUFHLFlBQVksSUFBSTtBQUFBLElBQ3JCO0FBQUEsRUFDRjtBQUNGOzs7QUNsREEsc0JBQW1COzs7QUNDWixJQUFNLE1BQU07QUFDWixJQUFNLFdBQVc7QUFhakIsU0FBUyxNQUFNLE9BQThCO0FBQ2xELE1BQUksTUFBTSxpQkFBaUIsR0FBRyxFQUFHLFFBQU87QUFDeEMsUUFBTSxRQUFRLE1BQU0sVUFBVSxHQUFHO0FBQ2pDLFNBQU8sT0FBTyxVQUFVLFlBQVksVUFBVSxNQUFNLFVBQVU7QUFDaEU7QUFFTyxTQUFTLGFBQWEsT0FBNkI7QUFDeEQsU0FBTyxNQUFNLEtBQUssSUFBSSxPQUFPLE1BQU0sVUFBVSxHQUFHLEtBQUssR0FBRyxJQUFJO0FBQzlEO0FBRU8sU0FBUyxRQUFRLE9BQXNCO0FBQzVDLE1BQUksVUFBVSxPQUFPLFVBQVUsR0FBSSxRQUFPO0FBQzFDLFNBQU8sVUFBVSxPQUFPLE1BQU0sV0FBVyxJQUFJLElBQUksV0FBVztBQUM5RDtBQUdPLFNBQVMsWUFBWSxPQUE4QjtBQUN4RCxRQUFNLFFBQVEsTUFBTSxRQUFRLE9BQU8sR0FBRyxFQUFFLE1BQU0sR0FBRyxFQUFFLElBQUksQ0FBQyxNQUFNLEVBQUUsS0FBSyxDQUFDLEVBQUUsT0FBTyxDQUFDLE1BQU0sS0FBSyxNQUFNLEdBQUc7QUFDcEcsU0FBTyxNQUFNLFVBQVUsQ0FBQyxNQUFNLFNBQVMsSUFBSSxJQUFJLE1BQU0sS0FBSyxHQUFHLElBQUk7QUFDbkU7QUFHQSxlQUFzQixTQUFTLFFBQWdCLE1BQWMsT0FBNEQ7QUFDdkgsUUFBTSxNQUFNLEtBQUssWUFBWSxHQUFHO0FBQ2hDLFFBQU0sQ0FBQyxNQUFNLFNBQVMsSUFBSSxDQUFDLEtBQUssTUFBTSxHQUFHLEdBQUcsR0FBRyxLQUFLLE1BQU0sR0FBRyxDQUFDO0FBQzlELE1BQUksT0FBTyxHQUFHLE1BQU0sSUFBSSxJQUFJO0FBQzVCLFdBQVMsSUFBSSxHQUFHLE1BQU0sTUFBTSxJQUFJLEdBQUcsSUFBSyxRQUFPLEdBQUcsTUFBTSxJQUFJLElBQUksSUFBSSxDQUFDLEdBQUcsU0FBUztBQUNqRixTQUFPO0FBQ1Q7OztBQ3pDTyxTQUFTLE1BQU0sT0FBaUIsWUFBNEI7QUFDakUsU0FBTyxHQUFHLFdBQVcsS0FBSyxJQUFJLE9BQU8sRUFBRSxHQUFHLE1BQU0sS0FBSyxJQUFJLENBQUM7QUFBQTtBQUM1RDtBQU1PLFNBQVMsV0FBVyxNQUFjLFFBQWdCLE1BQWMsSUFBWSxPQUF5QjtBQUMxRyxRQUFNLFlBQVksU0FBUztBQUMzQixRQUFNLFFBQVEsWUFBWSxPQUFPLEtBQUs7QUFDdEMsUUFBTSxNQUFNLFlBQVksS0FBSyxLQUFLO0FBQ2xDLFFBQU0sYUFBYSxLQUFLLE1BQU0sS0FBSyxZQUFZLE1BQU0sUUFBUSxDQUFDLElBQUksR0FBRyxLQUFLO0FBQzFFLFNBQU8sS0FBSyxNQUFNLEdBQUcsS0FBSyxJQUFJLE1BQU0sT0FBTyxRQUFRLGFBQWEsRUFBRSxJQUFJLEtBQUssTUFBTSxHQUFHO0FBQ3RGOzs7QUZFQSxlQUFlLFFBQVEsS0FBVSxNQUFjLE1BQThCO0FBQzNFLE1BQUksTUFBTSxJQUFJLEtBQWdDLEVBQUcsUUFBTyxJQUFJLFlBQVksOEJBQThCLE1BQU0sS0FBSyxJQUFJO0FBQ3JILE1BQUksQ0FBQyxJQUFJLE1BQU0sc0JBQXNCLFFBQVEsR0FBRztBQUU5QyxVQUFNLElBQUksTUFBTSxhQUFhLFFBQVEsRUFBRSxNQUFNLE1BQU0sTUFBUztBQUFBLEVBQzlEO0FBQ0EsU0FBTyxTQUFTLFVBQVUsTUFBTSxDQUFDLFNBQVMsSUFBSSxNQUFNLFFBQVEsT0FBTyxJQUFJLENBQUM7QUFDMUU7QUFFQSxTQUFTLE1BQU0sS0FBVSxPQUFjLE9BQTBDO0FBQy9FLFFBQU0sRUFBRSxRQUFRLE1BQU0sTUFBTSxPQUFPLElBQUk7QUFDdkMsTUFBSSxLQUFLLFNBQVMsS0FBTSxRQUFPLElBQUksTUFBTSxRQUFRLE1BQU0sQ0FBQyxTQUFTLFdBQVcsTUFBTSxRQUFRLE1BQU0sTUFBTSxNQUFNLElBQUksS0FBSyxDQUFDO0FBRXRILFFBQU0sT0FBTyxPQUFPLFNBQVMsTUFBTTtBQUNuQyxRQUFNLE9BQU8sT0FBTyxPQUFPLFlBQVksTUFBTSxJQUFJLElBQUksT0FBTyxVQUFVLE1BQU07QUFDNUUsUUFBTSxLQUFLLE9BQU8sT0FBTyxZQUFZLE1BQU0sRUFBRSxJQUFJLE9BQU8sVUFBVSxJQUFJO0FBQ3RFLFFBQU0sT0FBTyxNQUFNLE9BQU8sT0FBTyxRQUFRLEtBQUssSUFBSSxFQUFFLE1BQU0sR0FBRyxLQUFLLEVBQUUsQ0FBQztBQUNyRSxRQUFNLEtBQUssT0FBTyxZQUFZLElBQUk7QUFDbEMsU0FBTyxhQUFhLE1BQU0sTUFBTSxJQUFJLGFBQWE7QUFDakQsU0FBTyxVQUFVLE9BQU8sWUFBWSxLQUFLLEtBQUssTUFBTSxDQUFDO0FBQ3ZEO0FBRUEsZUFBc0IsYUFBYSxLQUFVLE9BQTZCO0FBQ3hFLFFBQU0sRUFBRSxPQUFPLEtBQUssS0FBSyxJQUFJO0FBQzdCLFFBQU0sUUFBaUIsQ0FBQztBQUN4QixNQUFJO0FBQ0YsVUFBTSxNQUFNLG9CQUFJLEtBQUs7QUFDckIsZUFBVyxRQUFRLE9BQU87QUFDeEIsWUFBTSxPQUFPLE1BQU0sS0FBSyxZQUFZO0FBQ3BDLFlBQU0sS0FBSyxNQUFNLElBQUksTUFBTSxhQUFhLE1BQU0sUUFBUSxLQUFLLFNBQVMsTUFBTSxLQUFLLEdBQUcsR0FBRyxJQUFJLEdBQUcsSUFBSSxDQUFDO0FBQUEsSUFDbkc7QUFDQSxVQUFNLFFBQVEsTUFBTSxJQUFJLENBQUMsU0FBUztBQUNoQyxZQUFNLE9BQU8sSUFBSSxZQUFZLHFCQUFxQixNQUFNLEtBQUssSUFBSTtBQUNqRSxhQUFPLEtBQUssV0FBVyxHQUFHLElBQUksT0FBTyxJQUFJLElBQUk7QUFBQSxJQUMvQyxDQUFDO0FBQ0QsVUFBTSxNQUFNLEtBQUssT0FBTyxLQUFLO0FBQUEsRUFDL0IsU0FBUyxHQUFHO0FBQ1YsWUFBUSxNQUFNLG1CQUFtQixDQUFDO0FBRWxDLGVBQVcsUUFBUSxNQUFPLE9BQU0sSUFBSSxNQUFNLE9BQU8sSUFBSSxFQUFFLE1BQU0sTUFBTSxNQUFTO0FBQzVFLHVCQUFHLE9BQU8sK0JBQStCLGFBQWEsUUFBUSxFQUFFLFVBQVUsT0FBTyxDQUFDLENBQUMsSUFBSSxFQUFFLE1BQU0sUUFBUSxDQUFDO0FBQUEsRUFDMUc7QUFDRjs7O0FHNURBLHNCQUE2RTtBQUM3RSxJQUFBQyxtQkFBbUI7QUFLWixJQUFNLHFCQUFOLGNBQWlDLGlDQUFpQjtBQUFBLEVBQ3ZELFVBQWdCO0FBQ2QsVUFBTSxFQUFFLFlBQVksSUFBSTtBQUN4QixnQkFBWSxNQUFNO0FBQ2xCLFVBQU0sUUFBUSxLQUFLLElBQUk7QUFDdkIsVUFBTSxRQUFRLGFBQWEsS0FBSztBQUNoQyxVQUFNLFVBQVUsb0JBQUcsU0FBUyxRQUFRLGFBQWEsVUFBVTtBQUUzRCxVQUFNLFFBQVEsSUFBSSxvQkFBRyxTQUFTLElBQUksT0FBTyxFQUFFLFFBQVEsbUJBQW1CO0FBQ3RFLFVBQU0sV0FBVyxDQUFDLE1BQ2hCLE1BQU0sUUFBUSxRQUFRLENBQUMsTUFBTSxZQUFZLEVBQUUsU0FBUyxJQUFJLFlBQU8sRUFBRSxNQUFNLENBQUMsQ0FBQyx3RUFBbUUsNkNBQTZDO0FBQzNMLGFBQVMsS0FBSztBQUVkLFVBQU0sU0FBUyxJQUFJLG9CQUFHLFNBQVMsSUFBSSxPQUFPLEVBQUUsUUFBUSxRQUFRLEVBQUUsUUFBUSx1Q0FBdUM7QUFDN0csUUFBSTtBQUNKLFdBQU8sUUFBUSxDQUFDLE1BQU07QUFDcEIsYUFBTztBQUNQLFFBQUUsZUFBZSxRQUFRLEVBQUUsU0FBUyxRQUFRLEtBQUssTUFBTSxXQUFXLFFBQVEsUUFBUTtBQUNsRixRQUFFLFFBQVEsYUFBYSxjQUFjLFFBQVE7QUFDN0MsUUFBRSxTQUFTLENBQUMsVUFBVTtBQUNwQixjQUFNLFFBQVEsWUFBWSxLQUFLO0FBQy9CLFlBQUksTUFBTyxPQUFNLFVBQVUsS0FBSyxLQUFLO0FBQUEsTUFDdkMsQ0FBQztBQUVELFFBQUUsUUFBUSxpQkFBaUIsUUFBUSxNQUFNO0FBQ3ZDLGNBQU0sUUFBUSxhQUFhLEtBQUs7QUFDaEMsWUFBSSxRQUFRLEtBQUssTUFBTSxTQUFVLEdBQUUsU0FBUyxLQUFLO0FBQUEsTUFDbkQsQ0FBQztBQUFBLElBQ0gsQ0FBQztBQUNELFdBQU8sVUFBVSxPQUFPLFFBQVEsS0FBSyxNQUFNLFFBQVE7QUFFbkQsVUFBTSxZQUFZLENBQUMsTUFBeUI7QUFDMUMsUUFBRSxXQUFXLEVBQUUsUUFBUSwyQkFBMkIsUUFBUSxtQkFBbUIsTUFBTSxxQkFBcUIsQ0FBQztBQUN6RyxRQUFFLFNBQVMsUUFBUSxLQUFLLENBQUMsRUFBRSxTQUFTLENBQUMsV0FBVztBQUM5QyxjQUFNLE9BQU8sV0FBWSxXQUE0QixPQUFPLFdBQVksU0FBMEIsTUFBTyxZQUFZLEtBQUssU0FBUyxDQUFDLEtBQUs7QUFDekksY0FBTSxVQUFVLEtBQUssSUFBSTtBQUN6QixpQkFBUyxJQUFJO0FBQ2IsZUFBTyxVQUFVLE9BQU8sV0FBVyxRQUFRO0FBQUEsTUFDN0MsQ0FBQztBQUFBLElBQ0gsQ0FBQztBQUFBLEVBQ0g7QUFDRjs7O0FOekNBLElBQXFCLHFCQUFyQixjQUFnRCx3QkFBTztBQUFBO0FBQUEsRUFFN0MsUUFBdUIsUUFBUSxRQUFRO0FBQUEsRUFFL0MsU0FBZTtBQUNiLFNBQUssY0FBYyxLQUFLLElBQUksVUFBVSxHQUFHLGdCQUFnQixDQUFDLEtBQUssUUFBUSxTQUFTLEtBQUssS0FBSyxLQUFLLElBQUksZUFBZSxTQUFTLFFBQVEsSUFBSSxDQUFDLENBQUM7QUFDekksU0FBSyxjQUFjLEtBQUssSUFBSSxVQUFVLEdBQUcsZUFBZSxDQUFDLEtBQUssUUFBUSxTQUFTLEtBQUssS0FBSyxLQUFLLElBQUksY0FBYyxRQUFRLFFBQVEsSUFBSSxDQUFDLENBQUM7QUFDdEksU0FBSyw4QkFBOEIsQ0FBQyxJQUFJLFFBQVEsYUFBYSxLQUFLLEtBQUssSUFBSSxHQUFHLENBQUM7QUFDL0UsU0FBSyxjQUFjLElBQUksbUJBQW1CLEtBQUssS0FBSyxJQUFJLENBQUM7QUFFekQsU0FBSyxpQkFBaUIsVUFBVSxRQUFrQyxDQUFDLFFBQVEsS0FBSyxVQUFVLElBQUksTUFBTSxHQUFHLEVBQUUsU0FBUyxLQUFLLENBQUM7QUFBQSxFQUMxSDtBQUFBLEVBRVEsVUFBVSxRQUFrQztBQUNsRCxRQUFJLEVBQUUsa0JBQWtCLHFCQUFxQixDQUFDLE9BQU8sUUFBUSxhQUFhLEVBQUc7QUFDN0UsZUFBVyxRQUFRLEtBQUssSUFBSSxVQUFVLGdCQUFnQixVQUFVLEdBQUc7QUFDakUsWUFBTSxFQUFFLE9BQU8sSUFBSSxLQUFLO0FBQ3hCLFVBQUksUUFBUSxJQUFJLElBQUksU0FBUyxNQUFNLEVBQUcsUUFBTyxHQUFHLGVBQWU7QUFBQSxJQUNqRTtBQUFBLEVBQ0Y7QUFBQSxFQUVRLEtBQUssS0FBaUMsTUFBMkIsS0FBdUIsUUFBZ0IsTUFBOEI7QUFDNUksUUFBSSxJQUFJLGlCQUFrQjtBQUMxQixVQUFNLE9BQU8sS0FBSztBQUNsQixVQUFNLFFBQVEsV0FBaUIsSUFBSTtBQUNuQyxRQUFJLENBQUMsUUFBUSxDQUFDLE1BQU0sT0FBUTtBQUM1QixRQUFJLGVBQWU7QUFDbkIsUUFBSSxPQUFPLE9BQU8sWUFBWSxPQUFPLFVBQVUsTUFBTSxDQUFDO0FBQ3RELFFBQUksS0FBSyxPQUFPLFlBQVksT0FBTyxVQUFVLElBQUksQ0FBQztBQUNsRCxRQUFJLFFBQVEsUUFBUTtBQUVsQixZQUFNLEVBQUUsU0FBUyxHQUFHLFNBQVMsRUFBRSxJQUFJO0FBQ25DLFlBQU0sS0FBTSxPQUFxRztBQUNqSCxVQUFJLEdBQUksUUFBTyxLQUFLLEdBQUcsWUFBWSxFQUFFLEdBQUcsRUFBRSxHQUFHLEtBQUs7QUFBQSxJQUNwRDtBQUNBLFVBQU0sU0FBUyxPQUFPLFNBQVM7QUFDL0IsU0FBSyxRQUFRLEtBQUssTUFBTSxLQUFLLE1BQU0sYUFBYSxLQUFLLEtBQUssRUFBRSxPQUFPLEtBQUssUUFBUSxNQUFNLE1BQU0sTUFBTSxJQUFJLE9BQU8sQ0FBQyxDQUFDO0FBQUEsRUFDakg7QUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X29ic2lkaWFuIiwgImltcG9ydF9oZWxlbml0ZSJdCn0K
