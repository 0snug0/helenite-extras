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
  default: () => MediaViewerPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian2 = require("obsidian");

// src/kinds.ts
var EXTENSIONS = {
  image: ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif"],
  video: ["mp4", "webm", "mov", "m4v"],
  audio: ["mp3", "wav", "m4a", "ogg", "flac"]
};
var ALL_EXTENSIONS = Object.values(EXTENSIONS).flat();
function kindOf(extension) {
  const e = extension.toLowerCase();
  return Object.keys(EXTENSIONS).find((k) => EXTENSIONS[k].includes(e)) ?? null;
}
var collator = new Intl.Collator(void 0, { numeric: true, sensitivity: "base" });
function viewable(entries) {
  return entries.filter((f) => !!f.extension && kindOf(f.extension) !== null).sort((a, b) => collator.compare(a.name, b.name));
}
function step(index, by, length) {
  return ((index + by) % length + length) % length;
}
function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let n = bytes / 1024;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n < 10 ? Math.round(n * 10) / 10 : Math.round(n)} ${units[i]}`;
}
function facts(o) {
  const out = [o.extension.toUpperCase()];
  if (o.width && o.height) out.push(`${o.width} \xD7 ${o.height}`);
  out.push(formatSize(o.bytes));
  if (o.index >= 0 && o.count > 1) out.push(`${o.index + 1} of ${o.count}`);
  return out;
}

// src/view.ts
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");

// src/stage.ts
var DRAG = 4;
function drawStage(el, kind, src, name, on) {
  if (kind === "image") return picture(el, src, name, on);
  const media = document.createElement(kind);
  media.controls = true;
  media.preload = "metadata";
  media.setAttribute("aria-label", name);
  media.addEventListener("loadedmetadata", () => {
    const v = media;
    on.onReady(v.videoWidth, v.videoHeight);
  });
  media.addEventListener("error", () => on.onError());
  media.src = src;
  el.appendChild(media);
  return {
    toggle: () => {
    },
    stop: () => {
      media.pause();
      media.removeAttribute("src");
      media.load();
      media.remove();
    }
  };
}
function picture(el, src, name, on) {
  const img = document.createElement("img");
  img.alt = name;
  img.draggable = false;
  let actual = false;
  let press = null;
  const set = (next) => {
    actual = next;
    el.classList.toggle("is-actual", actual);
    if (actual) {
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
      el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
    }
    on.onZoom(actual);
  };
  img.addEventListener("load", () => {
    img.classList.toggle("is-sizeless", !img.naturalWidth);
    on.onReady(img.naturalWidth, img.naturalHeight);
  });
  img.addEventListener("error", () => on.onError());
  img.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    press = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, moved: false };
    img.setPointerCapture(e.pointerId);
  });
  img.addEventListener("pointermove", (e) => {
    if (!press) return;
    const dx = e.clientX - press.x;
    const dy = e.clientY - press.y;
    if (Math.abs(dx) > DRAG || Math.abs(dy) > DRAG) press.moved = true;
    if (actual && press.moved) {
      el.scrollLeft = press.left - dx;
      el.scrollTop = press.top - dy;
    }
  });
  img.addEventListener("pointerup", () => {
    const click = press && !press.moved;
    press = null;
    if (click) set(!actual);
  });
  img.addEventListener("pointercancel", () => press = null);
  img.src = src;
  el.appendChild(img);
  return {
    toggle: () => set(!actual),
    stop: () => {
      el.classList.remove("is-actual");
      img.remove();
    }
  };
}

// src/view.ts
var VIEW_TYPE_MEDIA = "media-viewer";
var ICONS = { image: "image", video: "film", audio: "music" };
var MediaView = class extends import_obsidian.FileView {
  stage = null;
  actions = [];
  infoEl;
  stageEl;
  dims = {};
  constructor(leaf) {
    super(leaf);
    this.allowNoFile = false;
  }
  getViewType() {
    return VIEW_TYPE_MEDIA;
  }
  getIcon() {
    return ICONS[kindOf(this.file?.extension ?? "") ?? "image"];
  }
  getDisplayText() {
    return this.file?.basename ?? "Media";
  }
  canAcceptExtension(extension) {
    return kindOf(extension) !== null;
  }
  async onOpen() {
    this.build();
    this.registerDomEvent(document, "keydown", (e) => this.onKey(e));
    this.registerEvent(this.app.vault.on("modify", (f) => f === this.file && this.draw()));
    this.registerEvent(this.app.vault.on("create", () => this.drawInfo()));
    this.registerEvent(this.app.vault.on("delete", () => this.drawInfo()));
  }
  async onClose() {
    this.stage?.stop();
    this.stage = null;
  }
  async onLoadFile(_file) {
    this.build();
    this.draw();
  }
  async onUnloadFile(_file) {
    this.stage?.stop();
    this.stage = null;
  }
  async onRename(file) {
    await super.onRename(file);
    this.draw();
  }
  onPaneMenu(menu, source) {
    if (this.file) {
      menu.addItem((item) => item.setSection("open").setTitle("Open in default app").setIcon("arrow-up-right").onClick(() => this.openOutside()));
    }
    super.onPaneMenu(menu, source);
  }
  build() {
    if (this.stageEl) return;
    this.contentEl.addClass("media-viewer");
    this.stageEl = this.contentEl.createDiv({ cls: "media-viewer-stage" });
    this.infoEl = this.contentEl.createDiv({ cls: "media-viewer-info" });
  }
  openOutside() {
    if (this.file) this.app.openWithDefaultApp(this.file.path);
  }
  siblings() {
    return viewable(this.file?.parent?.children ?? []);
  }
  go(by) {
    const list = this.siblings();
    const at = this.file ? list.indexOf(this.file) : -1;
    if (at < 0 || list.length < 2) return;
    void this.leaf.openFile(list[step(at, by, list.length)]);
  }
  onKey(e) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    if (this.app.workspace.activeLeaf !== this.leaf) return;
    const t = e.target;
    if (t && t !== document.body && !this.containerEl.contains(t)) return;
    if (t?.closest('video, audio, input, textarea, [contenteditable="true"]')) return;
    e.preventDefault();
    this.go(e.key === "ArrowLeft" ? -1 : 1);
  }
  draw() {
    this.stage?.stop();
    this.stage = null;
    this.dims = {};
    this.stageEl.empty();
    this.stageEl.removeClass("is-actual", "is-broken");
    const file = this.file;
    const kind = kindOf(file?.extension ?? "");
    this.drawActions(kind === "image");
    this.drawInfo();
    if (!file) return;
    if (!kind) return this.broken();
    const path = file.path;
    const current = () => this.file === file && file.path === path;
    this.stage = drawStage(this.stageEl, kind, this.app.vault.getResourcePath(file), file.name, {
      onReady: (width, height) => {
        if (!current()) return;
        this.dims = { width, height };
        this.drawInfo();
      },
      onError: () => current() && this.broken(),
      onZoom: (actual) => this.drawZoom(actual)
    });
  }
  broken() {
    this.stage?.stop();
    this.stage = null;
    this.stageEl.empty();
    this.stageEl.addClass("is-broken");
    this.drawActions(false);
    const box = this.stageEl.createDiv({ cls: "media-viewer-broken" });
    import_helenite.ui.emptyState(box, "Helenite cannot show this file");
    import_helenite.ui.button(box, { text: "Open in default app", icon: "arrow-up-right", onClick: () => this.openOutside() });
  }
  /** The header's actions, added last first: each one goes in front of the one before it. */
  drawActions(zoom) {
    for (const el of this.actions) el.remove();
    this.actions = [];
    if (zoom) this.actions.push(this.addAction("scan", "Actual size", () => this.stage?.toggle()));
    if (this.siblings().length > 1) {
      this.actions.push(this.addAction("chevron-right", "Next in folder", () => this.go(1)));
      this.actions.push(this.addAction("chevron-left", "Previous in folder", () => this.go(-1)));
    }
  }
  drawZoom(actual) {
    const el = this.actions.find((a) => a.dataset.icon === "scan" || a.dataset.icon === "minimize");
    if (!el) return;
    el.dataset.icon = actual ? "minimize" : "scan";
    (0, import_obsidian.setIcon)(el, el.dataset.icon);
    el.setAttribute("aria-label", actual ? "Fit to tab" : "Actual size");
  }
  drawInfo() {
    if (!this.infoEl) return;
    this.infoEl.empty();
    const file = this.file;
    if (!file) return;
    const list = this.siblings();
    for (const text of facts({ extension: file.extension, ...this.dims, bytes: file.stat.size, index: list.indexOf(file), count: list.length })) {
      this.infoEl.createSpan({ text });
    }
  }
};

// src/main.ts
var MediaViewerPlugin = class extends import_obsidian2.Plugin {
  onload() {
    this.registerView(VIEW_TYPE_MEDIA, (leaf) => new MediaView(leaf));
    this.registerExtensions(ALL_EXTENSIONS, VIEW_TYPE_MEDIA);
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2tpbmRzLnRzIiwgIi4uL3NyYy92aWV3LnRzIiwgIi4uL3NyYy9zdGFnZS50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLy8gUGljdHVyZSBhbmQgdmlkZW8gdmlld2VyOiBwaWN0dXJlcywgdmlkZW8gYW5kIHNvdW5kIGZpbGVzIG9wZW4gaW4gYSB0YWIuXG5pbXBvcnQgeyBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBBTExfRVhURU5TSU9OUyB9IGZyb20gJy4va2luZHMnO1xuaW1wb3J0IHsgTWVkaWFWaWV3LCBWSUVXX1RZUEVfTUVESUEgfSBmcm9tICcuL3ZpZXcnO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBNZWRpYVZpZXdlclBsdWdpbiBleHRlbmRzIFBsdWdpbiB7XG4gIG9ubG9hZCgpOiB2b2lkIHtcbiAgICB0aGlzLnJlZ2lzdGVyVmlldyhWSUVXX1RZUEVfTUVESUEsIChsZWFmKSA9PiBuZXcgTWVkaWFWaWV3KGxlYWYpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXh0ZW5zaW9ucyhBTExfRVhURU5TSU9OUywgVklFV19UWVBFX01FRElBKTtcbiAgfVxufVxuIiwgIi8vIFRoZSBraW5kcyB0aGUgdmlld2VyIG9wZW5zLCB0aGUgb3JkZXIgb2YgYSBmb2xkZXIncyBmaWxlcyBhbmQgdGhlIGZhY3RzIGxpbmUuIE5vIGFwcCBydW50aW1lLlxuZXhwb3J0IHR5cGUgS2luZCA9ICdpbWFnZScgfCAndmlkZW8nIHwgJ2F1ZGlvJztcblxuY29uc3QgRVhURU5TSU9OUzogUmVjb3JkPEtpbmQsIHN0cmluZ1tdPiA9IHtcbiAgaW1hZ2U6IFsncG5nJywgJ2pwZycsICdqcGVnJywgJ2dpZicsICd3ZWJwJywgJ3N2ZycsICdibXAnLCAnYXZpZiddLFxuICB2aWRlbzogWydtcDQnLCAnd2VibScsICdtb3YnLCAnbTR2J10sXG4gIGF1ZGlvOiBbJ21wMycsICd3YXYnLCAnbTRhJywgJ29nZycsICdmbGFjJ10sXG59O1xuXG5leHBvcnQgY29uc3QgQUxMX0VYVEVOU0lPTlM6IHN0cmluZ1tdID0gT2JqZWN0LnZhbHVlcyhFWFRFTlNJT05TKS5mbGF0KCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBraW5kT2YoZXh0ZW5zaW9uOiBzdHJpbmcpOiBLaW5kIHwgbnVsbCB7XG4gIGNvbnN0IGUgPSBleHRlbnNpb24udG9Mb3dlckNhc2UoKTtcbiAgcmV0dXJuIChPYmplY3Qua2V5cyhFWFRFTlNJT05TKSBhcyBLaW5kW10pLmZpbmQoKGspID0+IEVYVEVOU0lPTlNba10uaW5jbHVkZXMoZSkpID8/IG51bGw7XG59XG5cbmNvbnN0IGNvbGxhdG9yID0gbmV3IEludGwuQ29sbGF0b3IodW5kZWZpbmVkLCB7IG51bWVyaWM6IHRydWUsIHNlbnNpdGl2aXR5OiAnYmFzZScgfSk7XG5cbi8qKiBUaGUgZW50cmllcyB0aGUgdmlld2VyIGNhbiBzaG93LCBpbiBuYW1lIG9yZGVyLiBGb2xkZXJzIGhhdmUgbm8gZXh0ZW5zaW9uIGFuZCBhcmUgZHJvcHBlZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiB2aWV3YWJsZTxUIGV4dGVuZHMgeyBuYW1lOiBzdHJpbmc7IGV4dGVuc2lvbj86IHN0cmluZyB9PihlbnRyaWVzOiByZWFkb25seSBUW10pOiBUW10ge1xuICByZXR1cm4gZW50cmllcy5maWx0ZXIoKGYpID0+ICEhZi5leHRlbnNpb24gJiYga2luZE9mKGYuZXh0ZW5zaW9uKSAhPT0gbnVsbCkuc29ydCgoYSwgYikgPT4gY29sbGF0b3IuY29tcGFyZShhLm5hbWUsIGIubmFtZSkpO1xufVxuXG4vKiogVGhlIGluZGV4IGBieWAgc3RlcHMgZnJvbSBgaW5kZXhgIGluIGEgbGlzdCBvZiBgbGVuZ3RoYCwgZ29pbmcgcm91bmQgYXQgYm90aCBlbmRzLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHN0ZXAoaW5kZXg6IG51bWJlciwgYnk6IG51bWJlciwgbGVuZ3RoOiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gKCgoaW5kZXggKyBieSkgJSBsZW5ndGgpICsgbGVuZ3RoKSAlIGxlbmd0aDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdFNpemUoYnl0ZXM6IG51bWJlcik6IHN0cmluZyB7XG4gIGlmIChieXRlcyA8IDEwMjQpIHJldHVybiBgJHtieXRlc30gQmA7XG4gIGNvbnN0IHVuaXRzID0gWydLQicsICdNQicsICdHQiddO1xuICBsZXQgbiA9IGJ5dGVzIC8gMTAyNDtcbiAgbGV0IGkgPSAwO1xuICB3aGlsZSAobiA+PSAxMDI0ICYmIGkgPCB1bml0cy5sZW5ndGggLSAxKSB7XG4gICAgbiAvPSAxMDI0O1xuICAgIGkrKztcbiAgfVxuICByZXR1cm4gYCR7biA8IDEwID8gTWF0aC5yb3VuZChuICogMTApIC8gMTAgOiBNYXRoLnJvdW5kKG4pfSAke3VuaXRzW2ldfWA7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmYWN0cyhvOiB7IGV4dGVuc2lvbjogc3RyaW5nOyB3aWR0aD86IG51bWJlcjsgaGVpZ2h0PzogbnVtYmVyOyBieXRlczogbnVtYmVyOyBpbmRleDogbnVtYmVyOyBjb3VudDogbnVtYmVyIH0pOiBzdHJpbmdbXSB7XG4gIGNvbnN0IG91dCA9IFtvLmV4dGVuc2lvbi50b1VwcGVyQ2FzZSgpXTtcbiAgaWYgKG8ud2lkdGggJiYgby5oZWlnaHQpIG91dC5wdXNoKGAke28ud2lkdGh9IFx1MDBENyAke28uaGVpZ2h0fWApO1xuICBvdXQucHVzaChmb3JtYXRTaXplKG8uYnl0ZXMpKTtcbiAgaWYgKG8uaW5kZXggPj0gMCAmJiBvLmNvdW50ID4gMSkgb3V0LnB1c2goYCR7by5pbmRleCArIDF9IG9mICR7by5jb3VudH1gKTtcbiAgcmV0dXJuIG91dDtcbn1cbiIsICIvLyBUaGUgdmlld2VyJ3MgdGFiLiBPbmUgZmlsZSBwZXIgdGFiIHN0YXRlLCBzbyBlYWNoIGZpbGUgaXMgYSBzdGVwIG9mIHRoZSB0YWIncyBCYWNrIGFuZCBGb3J3YXJkLlxuaW1wb3J0IHsgRmlsZVZpZXcsIFRGaWxlLCBzZXRJY29uLCB0eXBlIE1lbnUsIHR5cGUgV29ya3NwYWNlTGVhZiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgZmFjdHMsIGtpbmRPZiwgc3RlcCwgdmlld2FibGUgfSBmcm9tICcuL2tpbmRzJztcbmltcG9ydCB7IGRyYXdTdGFnZSwgdHlwZSBTdGFnZSB9IGZyb20gJy4vc3RhZ2UnO1xuXG5leHBvcnQgY29uc3QgVklFV19UWVBFX01FRElBID0gJ21lZGlhLXZpZXdlcic7XG5cbmNvbnN0IElDT05TID0geyBpbWFnZTogJ2ltYWdlJywgdmlkZW86ICdmaWxtJywgYXVkaW86ICdtdXNpYycgfSBhcyBjb25zdDtcblxuZXhwb3J0IGNsYXNzIE1lZGlhVmlldyBleHRlbmRzIEZpbGVWaWV3IHtcbiAgcHJpdmF0ZSBzdGFnZTogU3RhZ2UgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBhY3Rpb25zOiBIVE1MRWxlbWVudFtdID0gW107XG4gIHByaXZhdGUgaW5mb0VsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3RhZ2VFbCE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGRpbXM6IHsgd2lkdGg/OiBudW1iZXI7IGhlaWdodD86IG51bWJlciB9ID0ge307XG5cbiAgY29uc3RydWN0b3IobGVhZjogV29ya3NwYWNlTGVhZikge1xuICAgIHN1cGVyKGxlYWYpO1xuICAgIHRoaXMuYWxsb3dOb0ZpbGUgPSBmYWxzZTtcbiAgfVxuXG4gIGdldFZpZXdUeXBlKCkgeyByZXR1cm4gVklFV19UWVBFX01FRElBOyB9XG4gIGdldEljb24oKSB7IHJldHVybiBJQ09OU1traW5kT2YodGhpcy5maWxlPy5leHRlbnNpb24gPz8gJycpID8/ICdpbWFnZSddOyB9XG4gIGdldERpc3BsYXlUZXh0KCkgeyByZXR1cm4gdGhpcy5maWxlPy5iYXNlbmFtZSA/PyAnTWVkaWEnOyB9XG4gIGNhbkFjY2VwdEV4dGVuc2lvbihleHRlbnNpb246IHN0cmluZykgeyByZXR1cm4ga2luZE9mKGV4dGVuc2lvbikgIT09IG51bGw7IH1cblxuICBhc3luYyBvbk9wZW4oKSB7XG4gICAgdGhpcy5idWlsZCgpO1xuICAgIC8vIEFycm93IGtleXMgc3RlcCB0aHJvdWdoIHRoZSBmb2xkZXIgd2hpbGUgdGhpcyB0YWIgaXMgdGhlIGFjdGl2ZSBvbmUgYW5kIG5vdGhpbmcgZWxzZSB3YW50cyB0aGVtLlxuICAgIHRoaXMucmVnaXN0ZXJEb21FdmVudChkb2N1bWVudCwgJ2tleWRvd24nLCAoZSkgPT4gdGhpcy5vbktleShlKSk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLnZhdWx0Lm9uKCdtb2RpZnknLCAoZikgPT4gZiA9PT0gdGhpcy5maWxlICYmIHRoaXMuZHJhdygpKSk7XG4gICAgdGhpcy5yZWdpc3RlckV2ZW50KHRoaXMuYXBwLnZhdWx0Lm9uKCdjcmVhdGUnLCAoKSA9PiB0aGlzLmRyYXdJbmZvKCkpKTtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQodGhpcy5hcHAudmF1bHQub24oJ2RlbGV0ZScsICgpID0+IHRoaXMuZHJhd0luZm8oKSkpO1xuICB9XG5cbiAgYXN5bmMgb25DbG9zZSgpIHtcbiAgICB0aGlzLnN0YWdlPy5zdG9wKCk7XG4gICAgdGhpcy5zdGFnZSA9IG51bGw7XG4gIH1cblxuICBhc3luYyBvbkxvYWRGaWxlKF9maWxlOiBURmlsZSkge1xuICAgIHRoaXMuYnVpbGQoKTtcbiAgICB0aGlzLmRyYXcoKTtcbiAgfVxuXG4gIGFzeW5jIG9uVW5sb2FkRmlsZShfZmlsZTogVEZpbGUpIHtcbiAgICB0aGlzLnN0YWdlPy5zdG9wKCk7XG4gICAgdGhpcy5zdGFnZSA9IG51bGw7XG4gIH1cblxuICBhc3luYyBvblJlbmFtZShmaWxlOiBURmlsZSkge1xuICAgIGF3YWl0IHN1cGVyLm9uUmVuYW1lKGZpbGUpO1xuICAgIHRoaXMuZHJhdygpO1xuICB9XG5cbiAgb25QYW5lTWVudShtZW51OiBNZW51LCBzb3VyY2U6IHN0cmluZyk6IHZvaWQge1xuICAgIGlmICh0aGlzLmZpbGUpIHtcbiAgICAgIG1lbnUuYWRkSXRlbSgoaXRlbSkgPT4gaXRlbS5zZXRTZWN0aW9uKCdvcGVuJykuc2V0VGl0bGUoJ09wZW4gaW4gZGVmYXVsdCBhcHAnKS5zZXRJY29uKCdhcnJvdy11cC1yaWdodCcpLm9uQ2xpY2soKCkgPT4gdGhpcy5vcGVuT3V0c2lkZSgpKSk7XG4gICAgfVxuICAgIHN1cGVyLm9uUGFuZU1lbnUobWVudSwgc291cmNlKTtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGQoKSB7XG4gICAgaWYgKHRoaXMuc3RhZ2VFbCkgcmV0dXJuO1xuICAgIHRoaXMuY29udGVudEVsLmFkZENsYXNzKCdtZWRpYS12aWV3ZXInKTtcbiAgICB0aGlzLnN0YWdlRWwgPSB0aGlzLmNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6ICdtZWRpYS12aWV3ZXItc3RhZ2UnIH0pO1xuICAgIHRoaXMuaW5mb0VsID0gdGhpcy5jb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiAnbWVkaWEtdmlld2VyLWluZm8nIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBvcGVuT3V0c2lkZSgpIHtcbiAgICAvLyBPYnNpZGlhbiBrZWVwcyB0aGlzIG9uZSBvdXQgb2YgaXRzIHR5cGluZ3MuXG4gICAgaWYgKHRoaXMuZmlsZSkgKHRoaXMuYXBwIGFzIHVua25vd24gYXMgeyBvcGVuV2l0aERlZmF1bHRBcHAocGF0aDogc3RyaW5nKTogdm9pZCB9KS5vcGVuV2l0aERlZmF1bHRBcHAodGhpcy5maWxlLnBhdGgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzaWJsaW5ncygpOiBURmlsZVtdIHtcbiAgICByZXR1cm4gdmlld2FibGUoKHRoaXMuZmlsZT8ucGFyZW50Py5jaGlsZHJlbiA/PyBbXSkgYXMgVEZpbGVbXSk7XG4gIH1cblxuICBwcml2YXRlIGdvKGJ5OiBudW1iZXIpIHtcbiAgICBjb25zdCBsaXN0ID0gdGhpcy5zaWJsaW5ncygpO1xuICAgIGNvbnN0IGF0ID0gdGhpcy5maWxlID8gbGlzdC5pbmRleE9mKHRoaXMuZmlsZSkgOiAtMTtcbiAgICBpZiAoYXQgPCAwIHx8IGxpc3QubGVuZ3RoIDwgMikgcmV0dXJuO1xuICAgIHZvaWQgdGhpcy5sZWFmLm9wZW5GaWxlKGxpc3Rbc3RlcChhdCwgYnksIGxpc3QubGVuZ3RoKV0hKTtcbiAgfVxuXG4gIHByaXZhdGUgb25LZXkoZTogS2V5Ym9hcmRFdmVudCkge1xuICAgIGlmIChlLmtleSAhPT0gJ0Fycm93TGVmdCcgJiYgZS5rZXkgIT09ICdBcnJvd1JpZ2h0JykgcmV0dXJuO1xuICAgIGlmIChlLmRlZmF1bHRQcmV2ZW50ZWQgfHwgZS5tZXRhS2V5IHx8IGUuY3RybEtleSB8fCBlLmFsdEtleSB8fCBlLnNoaWZ0S2V5KSByZXR1cm47XG4gICAgaWYgKHRoaXMuYXBwLndvcmtzcGFjZS5hY3RpdmVMZWFmICE9PSB0aGlzLmxlYWYpIHJldHVybjtcbiAgICBjb25zdCB0ID0gZS50YXJnZXQgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIC8vIE5vdCBmcm9tIGFub3RoZXIgcGFuZSwgYSBkaWFsb2csIGEgdGV4dCBib3ggb3IgdGhlIHBsYXkgYmFyLlxuICAgIGlmICh0ICYmIHQgIT09IGRvY3VtZW50LmJvZHkgJiYgIXRoaXMuY29udGFpbmVyRWwuY29udGFpbnModCkpIHJldHVybjtcbiAgICBpZiAodD8uY2xvc2VzdCgndmlkZW8sIGF1ZGlvLCBpbnB1dCwgdGV4dGFyZWEsIFtjb250ZW50ZWRpdGFibGU9XCJ0cnVlXCJdJykpIHJldHVybjtcbiAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgdGhpcy5nbyhlLmtleSA9PT0gJ0Fycm93TGVmdCcgPyAtMSA6IDEpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3KCkge1xuICAgIHRoaXMuc3RhZ2U/LnN0b3AoKTtcbiAgICB0aGlzLnN0YWdlID0gbnVsbDtcbiAgICB0aGlzLmRpbXMgPSB7fTtcbiAgICB0aGlzLnN0YWdlRWwuZW1wdHkoKTtcbiAgICB0aGlzLnN0YWdlRWwucmVtb3ZlQ2xhc3MoJ2lzLWFjdHVhbCcsICdpcy1icm9rZW4nKTtcbiAgICBjb25zdCBmaWxlID0gdGhpcy5maWxlO1xuICAgIGNvbnN0IGtpbmQgPSBraW5kT2YoZmlsZT8uZXh0ZW5zaW9uID8/ICcnKTtcbiAgICB0aGlzLmRyYXdBY3Rpb25zKGtpbmQgPT09ICdpbWFnZScpO1xuICAgIHRoaXMuZHJhd0luZm8oKTtcbiAgICBpZiAoIWZpbGUpIHJldHVybjtcbiAgICBpZiAoIWtpbmQpIHJldHVybiB0aGlzLmJyb2tlbigpO1xuICAgIGNvbnN0IHBhdGggPSBmaWxlLnBhdGg7XG4gICAgY29uc3QgY3VycmVudCA9ICgpID0+IHRoaXMuZmlsZSA9PT0gZmlsZSAmJiBmaWxlLnBhdGggPT09IHBhdGg7XG4gICAgdGhpcy5zdGFnZSA9IGRyYXdTdGFnZSh0aGlzLnN0YWdlRWwsIGtpbmQsIHRoaXMuYXBwLnZhdWx0LmdldFJlc291cmNlUGF0aChmaWxlKSwgZmlsZS5uYW1lLCB7XG4gICAgICBvblJlYWR5OiAod2lkdGgsIGhlaWdodCkgPT4ge1xuICAgICAgICBpZiAoIWN1cnJlbnQoKSkgcmV0dXJuO1xuICAgICAgICB0aGlzLmRpbXMgPSB7IHdpZHRoLCBoZWlnaHQgfTtcbiAgICAgICAgdGhpcy5kcmF3SW5mbygpO1xuICAgICAgfSxcbiAgICAgIG9uRXJyb3I6ICgpID0+IGN1cnJlbnQoKSAmJiB0aGlzLmJyb2tlbigpLFxuICAgICAgb25ab29tOiAoYWN0dWFsKSA9PiB0aGlzLmRyYXdab29tKGFjdHVhbCksXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGJyb2tlbigpIHtcbiAgICB0aGlzLnN0YWdlPy5zdG9wKCk7XG4gICAgdGhpcy5zdGFnZSA9IG51bGw7XG4gICAgdGhpcy5zdGFnZUVsLmVtcHR5KCk7XG4gICAgdGhpcy5zdGFnZUVsLmFkZENsYXNzKCdpcy1icm9rZW4nKTtcbiAgICB0aGlzLmRyYXdBY3Rpb25zKGZhbHNlKTtcbiAgICBjb25zdCBib3ggPSB0aGlzLnN0YWdlRWwuY3JlYXRlRGl2KHsgY2xzOiAnbWVkaWEtdmlld2VyLWJyb2tlbicgfSk7XG4gICAgdWkuZW1wdHlTdGF0ZShib3gsICdIZWxlbml0ZSBjYW5ub3Qgc2hvdyB0aGlzIGZpbGUnKTtcbiAgICB1aS5idXR0b24oYm94LCB7IHRleHQ6ICdPcGVuIGluIGRlZmF1bHQgYXBwJywgaWNvbjogJ2Fycm93LXVwLXJpZ2h0Jywgb25DbGljazogKCkgPT4gdGhpcy5vcGVuT3V0c2lkZSgpIH0pO1xuICB9XG5cbiAgLyoqIFRoZSBoZWFkZXIncyBhY3Rpb25zLCBhZGRlZCBsYXN0IGZpcnN0OiBlYWNoIG9uZSBnb2VzIGluIGZyb250IG9mIHRoZSBvbmUgYmVmb3JlIGl0LiAqL1xuICBwcml2YXRlIGRyYXdBY3Rpb25zKHpvb206IGJvb2xlYW4pIHtcbiAgICBmb3IgKGNvbnN0IGVsIG9mIHRoaXMuYWN0aW9ucykgZWwucmVtb3ZlKCk7XG4gICAgdGhpcy5hY3Rpb25zID0gW107XG4gICAgaWYgKHpvb20pIHRoaXMuYWN0aW9ucy5wdXNoKHRoaXMuYWRkQWN0aW9uKCdzY2FuJywgJ0FjdHVhbCBzaXplJywgKCkgPT4gdGhpcy5zdGFnZT8udG9nZ2xlKCkpKTtcbiAgICBpZiAodGhpcy5zaWJsaW5ncygpLmxlbmd0aCA+IDEpIHtcbiAgICAgIHRoaXMuYWN0aW9ucy5wdXNoKHRoaXMuYWRkQWN0aW9uKCdjaGV2cm9uLXJpZ2h0JywgJ05leHQgaW4gZm9sZGVyJywgKCkgPT4gdGhpcy5nbygxKSkpO1xuICAgICAgdGhpcy5hY3Rpb25zLnB1c2godGhpcy5hZGRBY3Rpb24oJ2NoZXZyb24tbGVmdCcsICdQcmV2aW91cyBpbiBmb2xkZXInLCAoKSA9PiB0aGlzLmdvKC0xKSkpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd1pvb20oYWN0dWFsOiBib29sZWFuKSB7XG4gICAgY29uc3QgZWwgPSB0aGlzLmFjdGlvbnMuZmluZCgoYSkgPT4gYS5kYXRhc2V0Lmljb24gPT09ICdzY2FuJyB8fCBhLmRhdGFzZXQuaWNvbiA9PT0gJ21pbmltaXplJyk7XG4gICAgaWYgKCFlbCkgcmV0dXJuO1xuICAgIGVsLmRhdGFzZXQuaWNvbiA9IGFjdHVhbCA/ICdtaW5pbWl6ZScgOiAnc2Nhbic7XG4gICAgc2V0SWNvbihlbCwgZWwuZGF0YXNldC5pY29uKTtcbiAgICBlbC5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCBhY3R1YWwgPyAnRml0IHRvIHRhYicgOiAnQWN0dWFsIHNpemUnKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0luZm8oKSB7XG4gICAgaWYgKCF0aGlzLmluZm9FbCkgcmV0dXJuO1xuICAgIHRoaXMuaW5mb0VsLmVtcHR5KCk7XG4gICAgY29uc3QgZmlsZSA9IHRoaXMuZmlsZTtcbiAgICBpZiAoIWZpbGUpIHJldHVybjtcbiAgICBjb25zdCBsaXN0ID0gdGhpcy5zaWJsaW5ncygpO1xuICAgIGZvciAoY29uc3QgdGV4dCBvZiBmYWN0cyh7IGV4dGVuc2lvbjogZmlsZS5leHRlbnNpb24sIC4uLnRoaXMuZGltcywgYnl0ZXM6IGZpbGUuc3RhdC5zaXplLCBpbmRleDogbGlzdC5pbmRleE9mKGZpbGUpLCBjb3VudDogbGlzdC5sZW5ndGggfSkpIHtcbiAgICAgIHRoaXMuaW5mb0VsLmNyZWF0ZVNwYW4oeyB0ZXh0IH0pO1xuICAgIH1cbiAgfVxufVxuIiwgIi8vIFdoYXQgZmlsbHMgdGhlIHRhYjogYSBwaWN0dXJlIChmaXQsIG9yIGFjdHVhbCBzaXplIHlvdSBkcmFnKSwgb3IgdGhlIGJyb3dzZXIncyBvd24gdmlkZW8gYW5kIHNvdW5kIHBsYXllci5cbmltcG9ydCB0eXBlIHsgS2luZCB9IGZyb20gJy4va2luZHMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFN0YWdlSGFuZGxlcnMge1xuICAvKiogVGhlIGZpbGUgaXMgcmVhZDogaXRzIHNpemUgaW4gcGl4ZWxzLCB3aGVuIGl0IGhhcyBvbmUuICovXG4gIG9uUmVhZHkod2lkdGg/OiBudW1iZXIsIGhlaWdodD86IG51bWJlcik6IHZvaWQ7XG4gIG9uRXJyb3IoKTogdm9pZDtcbiAgLyoqIFRoZSBwaWN0dXJlIHN3aXRjaGVkIGJldHdlZW4gZml0IGFuZCBhY3R1YWwgc2l6ZS4gKi9cbiAgb25ab29tKGFjdHVhbDogYm9vbGVhbik6IHZvaWQ7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU3RhZ2Uge1xuICAvKiogU3dpdGNoZXMgYSBwaWN0dXJlIGJldHdlZW4gZml0IGFuZCBhY3R1YWwgc2l6ZS4gKi9cbiAgdG9nZ2xlKCk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBwbGF5aW5nIGFuZCBsZXRzIGdvIG9mIHRoZSBmaWxlLiAqL1xuICBzdG9wKCk6IHZvaWQ7XG59XG5cbi8qKiBQb2ludGVyIHRyYXZlbCB0aGF0IG1ha2VzIGEgcHJlc3MgYSBkcmFnIHJhdGhlciB0aGFuIGEgY2xpY2suICovXG5jb25zdCBEUkFHID0gNDtcblxuZXhwb3J0IGZ1bmN0aW9uIGRyYXdTdGFnZShlbDogSFRNTEVsZW1lbnQsIGtpbmQ6IEtpbmQsIHNyYzogc3RyaW5nLCBuYW1lOiBzdHJpbmcsIG9uOiBTdGFnZUhhbmRsZXJzKTogU3RhZ2Uge1xuICBpZiAoa2luZCA9PT0gJ2ltYWdlJykgcmV0dXJuIHBpY3R1cmUoZWwsIHNyYywgbmFtZSwgb24pO1xuICBjb25zdCBtZWRpYSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoa2luZCk7XG4gIG1lZGlhLmNvbnRyb2xzID0gdHJ1ZTtcbiAgbWVkaWEucHJlbG9hZCA9ICdtZXRhZGF0YSc7XG4gIG1lZGlhLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsIG5hbWUpO1xuICBtZWRpYS5hZGRFdmVudExpc3RlbmVyKCdsb2FkZWRtZXRhZGF0YScsICgpID0+IHtcbiAgICBjb25zdCB2ID0gbWVkaWEgYXMgSFRNTFZpZGVvRWxlbWVudDtcbiAgICBvbi5vblJlYWR5KHYudmlkZW9XaWR0aCwgdi52aWRlb0hlaWdodCk7XG4gIH0pO1xuICBtZWRpYS5hZGRFdmVudExpc3RlbmVyKCdlcnJvcicsICgpID0+IG9uLm9uRXJyb3IoKSk7XG4gIG1lZGlhLnNyYyA9IHNyYztcbiAgZWwuYXBwZW5kQ2hpbGQobWVkaWEpO1xuICByZXR1cm4ge1xuICAgIHRvZ2dsZTogKCkgPT4ge30sXG4gICAgc3RvcDogKCkgPT4ge1xuICAgICAgbWVkaWEucGF1c2UoKTtcbiAgICAgIG1lZGlhLnJlbW92ZUF0dHJpYnV0ZSgnc3JjJyk7XG4gICAgICBtZWRpYS5sb2FkKCk7XG4gICAgICBtZWRpYS5yZW1vdmUoKTtcbiAgICB9LFxuICB9O1xufVxuXG5mdW5jdGlvbiBwaWN0dXJlKGVsOiBIVE1MRWxlbWVudCwgc3JjOiBzdHJpbmcsIG5hbWU6IHN0cmluZywgb246IFN0YWdlSGFuZGxlcnMpOiBTdGFnZSB7XG4gIGNvbnN0IGltZyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2ltZycpO1xuICBpbWcuYWx0ID0gbmFtZTtcbiAgaW1nLmRyYWdnYWJsZSA9IGZhbHNlO1xuICBsZXQgYWN0dWFsID0gZmFsc2U7XG4gIGxldCBwcmVzczogeyB4OiBudW1iZXI7IHk6IG51bWJlcjsgbGVmdDogbnVtYmVyOyB0b3A6IG51bWJlcjsgbW92ZWQ6IGJvb2xlYW4gfSB8IG51bGwgPSBudWxsO1xuICBjb25zdCBzZXQgPSAobmV4dDogYm9vbGVhbikgPT4ge1xuICAgIGFjdHVhbCA9IG5leHQ7XG4gICAgZWwuY2xhc3NMaXN0LnRvZ2dsZSgnaXMtYWN0dWFsJywgYWN0dWFsKTtcbiAgICBpZiAoYWN0dWFsKSB7XG4gICAgICBlbC5zY3JvbGxMZWZ0ID0gKGVsLnNjcm9sbFdpZHRoIC0gZWwuY2xpZW50V2lkdGgpIC8gMjtcbiAgICAgIGVsLnNjcm9sbFRvcCA9IChlbC5zY3JvbGxIZWlnaHQgLSBlbC5jbGllbnRIZWlnaHQpIC8gMjtcbiAgICB9XG4gICAgb24ub25ab29tKGFjdHVhbCk7XG4gIH07XG4gIGltZy5hZGRFdmVudExpc3RlbmVyKCdsb2FkJywgKCkgPT4ge1xuICAgIC8vIEFuIFNWRyB3aXRoIG5vIHNpemUgb2YgaXRzIG93biB3b3VsZCBkcmF3IGFzIG5vdGhpbmcuXG4gICAgaW1nLmNsYXNzTGlzdC50b2dnbGUoJ2lzLXNpemVsZXNzJywgIWltZy5uYXR1cmFsV2lkdGgpO1xuICAgIG9uLm9uUmVhZHkoaW1nLm5hdHVyYWxXaWR0aCwgaW1nLm5hdHVyYWxIZWlnaHQpO1xuICB9KTtcbiAgaW1nLmFkZEV2ZW50TGlzdGVuZXIoJ2Vycm9yJywgKCkgPT4gb24ub25FcnJvcigpKTtcbiAgaW1nLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICBpZiAoZS5idXR0b24gIT09IDApIHJldHVybjtcbiAgICBwcmVzcyA9IHsgeDogZS5jbGllbnRYLCB5OiBlLmNsaWVudFksIGxlZnQ6IGVsLnNjcm9sbExlZnQsIHRvcDogZWwuc2Nyb2xsVG9wLCBtb3ZlZDogZmFsc2UgfTtcbiAgICBpbWcuc2V0UG9pbnRlckNhcHR1cmUoZS5wb2ludGVySWQpO1xuICB9KTtcbiAgaW1nLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgKGUpID0+IHtcbiAgICBpZiAoIXByZXNzKSByZXR1cm47XG4gICAgY29uc3QgZHggPSBlLmNsaWVudFggLSBwcmVzcy54O1xuICAgIGNvbnN0IGR5ID0gZS5jbGllbnRZIC0gcHJlc3MueTtcbiAgICBpZiAoTWF0aC5hYnMoZHgpID4gRFJBRyB8fCBNYXRoLmFicyhkeSkgPiBEUkFHKSBwcmVzcy5tb3ZlZCA9IHRydWU7XG4gICAgaWYgKGFjdHVhbCAmJiBwcmVzcy5tb3ZlZCkge1xuICAgICAgZWwuc2Nyb2xsTGVmdCA9IHByZXNzLmxlZnQgLSBkeDtcbiAgICAgIGVsLnNjcm9sbFRvcCA9IHByZXNzLnRvcCAtIGR5O1xuICAgIH1cbiAgfSk7XG4gIGltZy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCAoKSA9PiB7XG4gICAgY29uc3QgY2xpY2sgPSBwcmVzcyAmJiAhcHJlc3MubW92ZWQ7XG4gICAgcHJlc3MgPSBudWxsO1xuICAgIGlmIChjbGljaykgc2V0KCFhY3R1YWwpO1xuICB9KTtcbiAgaW1nLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCAoKSA9PiAocHJlc3MgPSBudWxsKSk7XG4gIGltZy5zcmMgPSBzcmM7XG4gIGVsLmFwcGVuZENoaWxkKGltZyk7XG4gIHJldHVybiB7XG4gICAgdG9nZ2xlOiAoKSA9PiBzZXQoIWFjdHVhbCksXG4gICAgc3RvcDogKCkgPT4ge1xuICAgICAgZWwuY2xhc3NMaXN0LnJlbW92ZSgnaXMtYWN0dWFsJyk7XG4gICAgICBpbWcucmVtb3ZlKCk7XG4gICAgfSxcbiAgfTtcbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUNBLElBQUFBLG1CQUF1Qjs7O0FDRXZCLElBQU0sYUFBcUM7QUFBQSxFQUN6QyxPQUFPLENBQUMsT0FBTyxPQUFPLFFBQVEsT0FBTyxRQUFRLE9BQU8sT0FBTyxNQUFNO0FBQUEsRUFDakUsT0FBTyxDQUFDLE9BQU8sUUFBUSxPQUFPLEtBQUs7QUFBQSxFQUNuQyxPQUFPLENBQUMsT0FBTyxPQUFPLE9BQU8sT0FBTyxNQUFNO0FBQzVDO0FBRU8sSUFBTSxpQkFBMkIsT0FBTyxPQUFPLFVBQVUsRUFBRSxLQUFLO0FBRWhFLFNBQVMsT0FBTyxXQUFnQztBQUNyRCxRQUFNLElBQUksVUFBVSxZQUFZO0FBQ2hDLFNBQVEsT0FBTyxLQUFLLFVBQVUsRUFBYSxLQUFLLENBQUMsTUFBTSxXQUFXLENBQUMsRUFBRSxTQUFTLENBQUMsQ0FBQyxLQUFLO0FBQ3ZGO0FBRUEsSUFBTSxXQUFXLElBQUksS0FBSyxTQUFTLFFBQVcsRUFBRSxTQUFTLE1BQU0sYUFBYSxPQUFPLENBQUM7QUFHN0UsU0FBUyxTQUF5RCxTQUE0QjtBQUNuRyxTQUFPLFFBQVEsT0FBTyxDQUFDLE1BQU0sQ0FBQyxDQUFDLEVBQUUsYUFBYSxPQUFPLEVBQUUsU0FBUyxNQUFNLElBQUksRUFBRSxLQUFLLENBQUMsR0FBRyxNQUFNLFNBQVMsUUFBUSxFQUFFLE1BQU0sRUFBRSxJQUFJLENBQUM7QUFDN0g7QUFHTyxTQUFTLEtBQUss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LFlBQVksS0FBSztBQUN0QixVQUFNLE1BQU0sS0FBSyxRQUFRLFVBQVUsRUFBRSxLQUFLLHNCQUFzQixDQUFDO0FBQ2pFLHVCQUFHLFdBQVcsS0FBSyxnQ0FBZ0M7QUFDbkQsdUJBQUcsT0FBTyxLQUFLLEVBQUUsTUFBTSx1QkFBdUIsTUFBTSxrQkFBa0IsU0FBUyxNQUFNLEtBQUssWUFBWSxFQUFFLENBQUM7QUFBQSxFQUMzRztBQUFBO0FBQUEsRUFHUSxZQUFZLE1BQWU7QUFDakMsZUFBVyxNQUFNLEtBQUssUUFBUyxJQUFHLE9BQU87QUFDekMsU0FBSyxVQUFVLENBQUM7QUFDaEIsUUFBSSxLQUFNLE1BQUssUUFBUSxLQUFLLEtBQUssVUFBVSxRQUFRLGVBQWUsTUFBTSxLQUFLLE9BQU8sT0FBTyxDQUFDLENBQUM7QUFDN0YsUUFBSSxLQUFLLFNBQVMsRUFBRSxTQUFTLEdBQUc7QUFDOUIsV0FBSyxRQUFRLEtBQUssS0FBSyxVQUFVLGlCQUFpQixrQkFBa0IsTUFBTSxLQUFLLEdBQUcsQ0FBQyxDQUFDLENBQUM7QUFDckYsV0FBSyxRQUFRLEtBQUssS0FBSyxVQUFVLGdCQUFnQixzQkFBc0IsTUFBTSxLQUFLLEdBQUcsRUFBRSxDQUFDLENBQUM7QUFBQSxJQUMzRjtBQUFBLEVBQ0Y7QUFBQSxFQUVRLFNBQVMsUUFBaUI7QUFDaEMsVUFBTSxLQUFLLEtBQUssUUFBUSxLQUFLLENBQUMsTUFBTSxFQUFFLFFBQVEsU0FBUyxVQUFVLEVBQUUsUUFBUSxTQUFTLFVBQVU7QUFDOUYsUUFBSSxDQUFDLEdBQUk7QUFDVCxPQUFHLFFBQVEsT0FBTyxTQUFTLGFBQWE7QUFDeEMsaUNBQVEsSUFBSSxHQUFHLFFBQVEsSUFBSTtBQUMzQixPQUFHLGFBQWEsY0FBYyxTQUFTLGVBQWUsYUFBYTtBQUFBLEVBQ3JFO0FBQUEsRUFFUSxXQUFXO0FBQ2pCLFFBQUksQ0FBQyxLQUFLLE9BQVE7QUFDbEIsU0FBSyxPQUFPLE1BQU07QUFDbEIsVUFBTSxPQUFPLEtBQUs7QUFDbEIsUUFBSSxDQUFDLEtBQU07QUFDWCxVQUFNLE9BQU8sS0FBSyxTQUFTO0FBQzNCLGVBQVcsUUFBUSxNQUFNLEVBQUUsV0FBVyxLQUFLLFdBQVcsR0FBRyxLQUFLLE1BQU0sT0FBTyxLQUFLLEtBQUssTUFBTSxPQUFPLEtBQUssUUFBUSxJQUFJLEdBQUcsT0FBTyxLQUFLLE9BQU8sQ0FBQyxHQUFHO0FBQzNJLFdBQUssT0FBTyxXQUFXLEVBQUUsS0FBSyxDQUFDO0FBQUEsSUFDakM7QUFBQSxFQUNGO0FBQ0Y7OztBRjlKQSxJQUFxQixvQkFBckIsY0FBK0Msd0JBQU87QUFBQSxFQUNwRCxTQUFlO0FBQ2IsU0FBSyxhQUFhLGlCQUFpQixDQUFDLFNBQVMsSUFBSSxVQUFVLElBQUksQ0FBQztBQUNoRSxTQUFLLG1CQUFtQixnQkFBZ0IsZUFBZTtBQUFBLEVBQ3pEO0FBQ0Y7IiwKICAibmFtZXMiOiBbImltcG9ydF9vYnNpZGlhbiJdCn0K
