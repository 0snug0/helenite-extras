"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target2, all) => {
  for (var name in all)
    __defProp(target2, name, { get: all[name], enumerable: true });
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
  default: () => FileMenuPlugin
});
module.exports = __toCommonJS(main_exports);
var import_helenite = require("helenite");
var import_obsidian = require("obsidian");

// src/lines.ts
var LINES = {
  duplicate: { title: "Duplicate", icon: "files" },
  link: { title: "Copy link", icon: "link" },
  path: { title: "Copy path", icon: "copy" },
  "full-path": { title: "Copy full path", icon: "copy" },
  open: { title: "Open in default app", icon: "app-window" },
  finder: { title: "Show in Finder", icon: "folder-open" }
};
var isNote = (t) => !t.folder && t.extension.toLowerCase() === "md";
function linesFor(t) {
  if (t.folder) return ["path", "full-path", "finder"];
  if (isNote(t)) return ["duplicate", "link", "path", "full-path", "finder"];
  return ["duplicate", "path", "full-path", "open", "finder"];
}
function menuLines(t, shown) {
  const own = shown.includes(LINES.finder.title);
  return linesFor(t).filter((line) => !own || line !== "finder" && line !== "full-path").map((line) => ({ line, title: own && line === "path" ? "Copy path from project" : LINES[line].title }));
}
var projectPath = (path) => path === "/" || path === "" ? "." : path;
function splitExtension(path, extension) {
  return extension ? [path.slice(0, -extension.length - 1), extension] : [path, ""];
}

// src/main.ts
var FileMenuPlugin = class extends import_obsidian.Plugin {
  onload() {
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        for (const { line, title } of menuLines(target(file), titles(menu))) {
          const run = this.action(line, file);
          if (run) menu.addItem((i) => i.setTitle(title).setIcon(LINES[line].icon).setSection("system").onClick(run));
        }
      })
    );
    this.noteCommand("copy-path", "path");
    this.noteCommand("copy-full-path", "full-path");
    this.noteCommand("copy-link", "link");
    this.noteCommand("duplicate", "duplicate");
  }
  noteCommand(id, line) {
    this.addCommand({
      id,
      name: `${LINES[line].title} of the current note`,
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || !isNote(target(file))) return false;
        const run = this.action(line, file);
        if (!run) return false;
        if (!checking) run();
        return true;
      }
    });
  }
  /** What a line does for this file, or null when the app cannot do it. */
  action(line, file) {
    const shell = this.app;
    const adapter = this.app.vault.adapter;
    switch (line) {
      case "duplicate":
        return file instanceof import_obsidian.TFile ? () => void this.duplicate(file) : null;
      case "link":
        return file instanceof import_obsidian.TFile ? () => void this.copy(this.app.fileManager.generateMarkdownLink(file, "")) : null;
      case "path":
        return () => void this.copy(projectPath(file.path));
      case "full-path":
        return adapter.getFullPath ? () => void this.copy(adapter.getFullPath(file.path)) : null;
      case "open":
        return shell.openWithDefaultApp ? () => shell.openWithDefaultApp(file.path) : null;
      case "finder":
        return shell.showInFolder ? () => shell.showInFolder(file.path) : null;
    }
  }
  async copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      import_helenite.ui.notice(`Copied ${text}`);
    } catch (e) {
      import_helenite.ui.notice(`Could not copy: ${message(e)}`, { kind: "error" });
    }
  }
  async duplicate(file) {
    try {
      for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
        const view = leaf.view;
        if (view instanceof import_obsidian.TextFileView && view.file === file) await view.save();
      }
      const vault = this.app.vault;
      const copy = await vault.copy(file, vault.getAvailablePath(...splitExtension(file.path, file.extension)));
      await this.app.workspace.getLeaf(false).openFile(copy);
    } catch (e) {
      import_helenite.ui.notice(`Could not duplicate ${file.name}: ${message(e)}`, { kind: "error" });
    }
  }
};
var titles = (menu) => menu.items?.map((i) => i.titleEl?.textContent ?? "") ?? [];
var target = (file) => ({ folder: file instanceof import_obsidian.TFolder, extension: file instanceof import_obsidian.TFile ? file.extension : "" });
var message = (e) => e instanceof Error ? e.message : String(e);
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2xpbmVzLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBGaWxlIG1lbnU6IGNvcHkgYSBmaWxlJ3MgcGF0aCBvciBsaW5rLCBkdXBsaWNhdGUgaXQsIHNob3cgaXQgaW4gRmluZGVyIG9yIG9wZW4gaXQgaW4gaXRzIG93biBhcHAuXG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IFBsdWdpbiwgVEZpbGUsIFRGb2xkZXIsIFRleHRGaWxlVmlldywgdHlwZSBNZW51LCB0eXBlIFRBYnN0cmFjdEZpbGUgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyBMSU5FUywgaXNOb3RlLCBtZW51TGluZXMsIHByb2plY3RQYXRoLCBzcGxpdEV4dGVuc2lvbiwgdHlwZSBMaW5lIH0gZnJvbSAnLi9saW5lcyc7XG5cbi8qKiBEZXNrdG9wIGNhbGxzIG9uIHRoZSBhcHAgdGhhdCB0aGUgcHVibGljIHR5cGVzIGxlYXZlIG91dC4gKi9cbmludGVyZmFjZSBTaGVsbCB7XG4gIHNob3dJbkZvbGRlcj8ocGF0aDogc3RyaW5nKTogdm9pZDtcbiAgb3BlbldpdGhEZWZhdWx0QXBwPyhwYXRoOiBzdHJpbmcpOiB2b2lkO1xufVxuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBGaWxlTWVudVBsdWdpbiBleHRlbmRzIFBsdWdpbiB7XG4gIG9ubG9hZCgpOiB2b2lkIHtcbiAgICB0aGlzLnJlZ2lzdGVyRXZlbnQoXG4gICAgICB0aGlzLmFwcC53b3Jrc3BhY2Uub24oJ2ZpbGUtbWVudScsIChtZW51LCBmaWxlKSA9PiB7XG4gICAgICAgIGZvciAoY29uc3QgeyBsaW5lLCB0aXRsZSB9IG9mIG1lbnVMaW5lcyh0YXJnZXQoZmlsZSksIHRpdGxlcyhtZW51KSkpIHtcbiAgICAgICAgICBjb25zdCBydW4gPSB0aGlzLmFjdGlvbihsaW5lLCBmaWxlKTtcbiAgICAgICAgICBpZiAocnVuKSBtZW51LmFkZEl0ZW0oKGkpID0+IGkuc2V0VGl0bGUodGl0bGUpLnNldEljb24oTElORVNbbGluZV0uaWNvbikuc2V0U2VjdGlvbignc3lzdGVtJykub25DbGljayhydW4pKTtcbiAgICAgICAgfVxuICAgICAgfSksXG4gICAgKTtcbiAgICB0aGlzLm5vdGVDb21tYW5kKCdjb3B5LXBhdGgnLCAncGF0aCcpO1xuICAgIHRoaXMubm90ZUNvbW1hbmQoJ2NvcHktZnVsbC1wYXRoJywgJ2Z1bGwtcGF0aCcpO1xuICAgIHRoaXMubm90ZUNvbW1hbmQoJ2NvcHktbGluaycsICdsaW5rJyk7XG4gICAgdGhpcy5ub3RlQ29tbWFuZCgnZHVwbGljYXRlJywgJ2R1cGxpY2F0ZScpO1xuICB9XG5cbiAgcHJpdmF0ZSBub3RlQ29tbWFuZChpZDogc3RyaW5nLCBsaW5lOiBMaW5lKTogdm9pZCB7XG4gICAgdGhpcy5hZGRDb21tYW5kKHtcbiAgICAgIGlkLFxuICAgICAgbmFtZTogYCR7TElORVNbbGluZV0udGl0bGV9IG9mIHRoZSBjdXJyZW50IG5vdGVgLFxuICAgICAgY2hlY2tDYWxsYmFjazogKGNoZWNraW5nKSA9PiB7XG4gICAgICAgIGNvbnN0IGZpbGUgPSB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0QWN0aXZlRmlsZSgpO1xuICAgICAgICBpZiAoIWZpbGUgfHwgIWlzTm90ZSh0YXJnZXQoZmlsZSkpKSByZXR1cm4gZmFsc2U7XG4gICAgICAgIGNvbnN0IHJ1biA9IHRoaXMuYWN0aW9uKGxpbmUsIGZpbGUpO1xuICAgICAgICBpZiAoIXJ1bikgcmV0dXJuIGZhbHNlO1xuICAgICAgICBpZiAoIWNoZWNraW5nKSBydW4oKTtcbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICB9LFxuICAgIH0pO1xuICB9XG5cbiAgLyoqIFdoYXQgYSBsaW5lIGRvZXMgZm9yIHRoaXMgZmlsZSwgb3IgbnVsbCB3aGVuIHRoZSBhcHAgY2Fubm90IGRvIGl0LiAqL1xuICBwcml2YXRlIGFjdGlvbihsaW5lOiBMaW5lLCBmaWxlOiBUQWJzdHJhY3RGaWxlKTogKCgpID0+IHZvaWQpIHwgbnVsbCB7XG4gICAgY29uc3Qgc2hlbGwgPSB0aGlzLmFwcCBhcyB1bmtub3duIGFzIFNoZWxsO1xuICAgIGNvbnN0IGFkYXB0ZXIgPSB0aGlzLmFwcC52YXVsdC5hZGFwdGVyIGFzIHVua25vd24gYXMgeyBnZXRGdWxsUGF0aD8ocGF0aDogc3RyaW5nKTogc3RyaW5nIH07XG4gICAgc3dpdGNoIChsaW5lKSB7XG4gICAgICBjYXNlICdkdXBsaWNhdGUnOlxuICAgICAgICByZXR1cm4gZmlsZSBpbnN0YW5jZW9mIFRGaWxlID8gKCkgPT4gdm9pZCB0aGlzLmR1cGxpY2F0ZShmaWxlKSA6IG51bGw7XG4gICAgICBjYXNlICdsaW5rJzpcbiAgICAgICAgcmV0dXJuIGZpbGUgaW5zdGFuY2VvZiBURmlsZSA/ICgpID0+IHZvaWQgdGhpcy5jb3B5KHRoaXMuYXBwLmZpbGVNYW5hZ2VyLmdlbmVyYXRlTWFya2Rvd25MaW5rKGZpbGUsICcnKSkgOiBudWxsO1xuICAgICAgY2FzZSAncGF0aCc6XG4gICAgICAgIHJldHVybiAoKSA9PiB2b2lkIHRoaXMuY29weShwcm9qZWN0UGF0aChmaWxlLnBhdGgpKTtcbiAgICAgIGNhc2UgJ2Z1bGwtcGF0aCc6XG4gICAgICAgIHJldHVybiBhZGFwdGVyLmdldEZ1bGxQYXRoID8gKCkgPT4gdm9pZCB0aGlzLmNvcHkoYWRhcHRlci5nZXRGdWxsUGF0aCEoZmlsZS5wYXRoKSkgOiBudWxsO1xuICAgICAgY2FzZSAnb3Blbic6XG4gICAgICAgIHJldHVybiBzaGVsbC5vcGVuV2l0aERlZmF1bHRBcHAgPyAoKSA9PiBzaGVsbC5vcGVuV2l0aERlZmF1bHRBcHAhKGZpbGUucGF0aCkgOiBudWxsO1xuICAgICAgY2FzZSAnZmluZGVyJzpcbiAgICAgICAgcmV0dXJuIHNoZWxsLnNob3dJbkZvbGRlciA/ICgpID0+IHNoZWxsLnNob3dJbkZvbGRlciEoZmlsZS5wYXRoKSA6IG51bGw7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBjb3B5KHRleHQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBuYXZpZ2F0b3IuY2xpcGJvYXJkLndyaXRlVGV4dCh0ZXh0KTtcbiAgICAgIHVpLm5vdGljZShgQ29waWVkICR7dGV4dH1gKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICB1aS5ub3RpY2UoYENvdWxkIG5vdCBjb3B5OiAke21lc3NhZ2UoZSl9YCwgeyBraW5kOiAnZXJyb3InIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgZHVwbGljYXRlKGZpbGU6IFRGaWxlKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIFR5cGluZyBub3QgeWV0IHdyaXR0ZW4gdG8gZGlzayBnb2VzIGludG8gdGhlIGNvcHkgdG9vLlxuICAgICAgZm9yIChjb25zdCBsZWFmIG9mIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoJ21hcmtkb3duJykpIHtcbiAgICAgICAgY29uc3QgdmlldyA9IGxlYWYudmlldztcbiAgICAgICAgaWYgKHZpZXcgaW5zdGFuY2VvZiBUZXh0RmlsZVZpZXcgJiYgdmlldy5maWxlID09PSBmaWxlKSBhd2FpdCB2aWV3LnNhdmUoKTtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHZhdWx0ID0gdGhpcy5hcHAudmF1bHQgYXMgdHlwZW9mIHRoaXMuYXBwLnZhdWx0ICYgeyBnZXRBdmFpbGFibGVQYXRoKHBhdGg6IHN0cmluZywgZXh0ZW5zaW9uOiBzdHJpbmcpOiBzdHJpbmcgfTtcbiAgICAgIGNvbnN0IGNvcHkgPSBhd2FpdCB2YXVsdC5jb3B5KGZpbGUsIHZhdWx0LmdldEF2YWlsYWJsZVBhdGgoLi4uc3BsaXRFeHRlbnNpb24oZmlsZS5wYXRoLCBmaWxlLmV4dGVuc2lvbikpKTtcbiAgICAgIGF3YWl0IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWFmKGZhbHNlKS5vcGVuRmlsZShjb3B5KTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICB1aS5ub3RpY2UoYENvdWxkIG5vdCBkdXBsaWNhdGUgJHtmaWxlLm5hbWV9OiAke21lc3NhZ2UoZSl9YCwgeyBraW5kOiAnZXJyb3InIH0pO1xuICAgIH1cbiAgfVxufVxuXG4vKiogVGhlIHRpdGxlcyBhbHJlYWR5IGluIGEgbWVudS4gYGl0ZW1zYCBpcyBub3QgaW4gdGhlIHB1YmxpYyB0eXBlczsgYSBzZXBhcmF0b3IgaGFzIG5vIHRpdGxlLiAqL1xuY29uc3QgdGl0bGVzID0gKG1lbnU6IE1lbnUpOiBzdHJpbmdbXSA9PiAobWVudSBhcyB1bmtub3duIGFzIHsgaXRlbXM/OiB7IHRpdGxlRWw/OiB7IHRleHRDb250ZW50OiBzdHJpbmcgfCBudWxsIH0gfVtdIH0pLml0ZW1zPy5tYXAoKGkpID0+IGkudGl0bGVFbD8udGV4dENvbnRlbnQgPz8gJycpID8/IFtdO1xuY29uc3QgdGFyZ2V0ID0gKGZpbGU6IFRBYnN0cmFjdEZpbGUpID0+ICh7IGZvbGRlcjogZmlsZSBpbnN0YW5jZW9mIFRGb2xkZXIsIGV4dGVuc2lvbjogZmlsZSBpbnN0YW5jZW9mIFRGaWxlID8gZmlsZS5leHRlbnNpb24gOiAnJyB9KTtcbmNvbnN0IG1lc3NhZ2UgPSAoZTogdW5rbm93bik6IHN0cmluZyA9PiAoZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpKTtcbiIsICIvLyBXaGljaCBsaW5lcyB0aGUgbWVudSBvZiBhIGZpbGUgZ2V0cywgYW5kIHRoZSB0ZXh0IHRoZXkgY29weS4gUGxhaW4gZnVuY3Rpb25zOiBubyBhcHAgcnVudGltZS5cbmV4cG9ydCB0eXBlIExpbmUgPSAnZHVwbGljYXRlJyB8ICdsaW5rJyB8ICdwYXRoJyB8ICdmdWxsLXBhdGgnIHwgJ29wZW4nIHwgJ2ZpbmRlcic7XG5cbmV4cG9ydCBpbnRlcmZhY2UgVGFyZ2V0IHtcbiAgLyoqIFRydWUgZm9yIGEgZm9sZGVyLCB0aGUgcHJvamVjdCdzIG93biBmb2xkZXIgKFwiL1wiKSBpbmNsdWRlZC4gKi9cbiAgZm9sZGVyOiBib29sZWFuO1xuICAvKiogXCJtZFwiIGZvciBhIG5vdGU7IGVtcHR5IGZvciBhIGZpbGUgd2l0aCBubyBleHRlbnNpb24uICovXG4gIGV4dGVuc2lvbjogc3RyaW5nO1xufVxuXG5leHBvcnQgY29uc3QgTElORVM6IFJlY29yZDxMaW5lLCB7IHRpdGxlOiBzdHJpbmc7IGljb246IHN0cmluZyB9PiA9IHtcbiAgZHVwbGljYXRlOiB7IHRpdGxlOiAnRHVwbGljYXRlJywgaWNvbjogJ2ZpbGVzJyB9LFxuICBsaW5rOiB7IHRpdGxlOiAnQ29weSBsaW5rJywgaWNvbjogJ2xpbmsnIH0sXG4gIHBhdGg6IHsgdGl0bGU6ICdDb3B5IHBhdGgnLCBpY29uOiAnY29weScgfSxcbiAgJ2Z1bGwtcGF0aCc6IHsgdGl0bGU6ICdDb3B5IGZ1bGwgcGF0aCcsIGljb246ICdjb3B5JyB9LFxuICBvcGVuOiB7IHRpdGxlOiAnT3BlbiBpbiBkZWZhdWx0IGFwcCcsIGljb246ICdhcHAtd2luZG93JyB9LFxuICBmaW5kZXI6IHsgdGl0bGU6ICdTaG93IGluIEZpbmRlcicsIGljb246ICdmb2xkZXItb3BlbicgfSxcbn07XG5cbmV4cG9ydCBjb25zdCBpc05vdGUgPSAodDogVGFyZ2V0KTogYm9vbGVhbiA9PiAhdC5mb2xkZXIgJiYgdC5leHRlbnNpb24udG9Mb3dlckNhc2UoKSA9PT0gJ21kJztcblxuZXhwb3J0IGZ1bmN0aW9uIGxpbmVzRm9yKHQ6IFRhcmdldCk6IExpbmVbXSB7XG4gIGlmICh0LmZvbGRlcikgcmV0dXJuIFsncGF0aCcsICdmdWxsLXBhdGgnLCAnZmluZGVyJ107XG4gIGlmIChpc05vdGUodCkpIHJldHVybiBbJ2R1cGxpY2F0ZScsICdsaW5rJywgJ3BhdGgnLCAnZnVsbC1wYXRoJywgJ2ZpbmRlciddO1xuICByZXR1cm4gWydkdXBsaWNhdGUnLCAncGF0aCcsICdmdWxsLXBhdGgnLCAnb3BlbicsICdmaW5kZXInXTtcbn1cblxuLyoqXG4gKiBUaGUgbGluZXMgdG8gYWRkIHRvIGEgbWVudSB0aGF0IGFscmVhZHkgaGFzIGBzaG93bmAgdGl0bGVzLiBBIEhlbGVuaXRlIHRoYXQgaGFzIGl0cyBvd24gXCJTaG93IGluIEZpbmRlclwiIGFsc28gaGFzIGFcbiAqIFwiQ29weSBwYXRoXCIgdGhhdCBjb3BpZXMgdGhlIGZ1bGwgcGF0aCwgc28gbmVpdGhlciBpcyBhZGRlZCBhZ2FpbiBhbmQgb3VycyBzYXlzIHdoaWNoIHBhdGggaXQgY29waWVzLlxuICovXG5leHBvcnQgZnVuY3Rpb24gbWVudUxpbmVzKHQ6IFRhcmdldCwgc2hvd246IHN0cmluZ1tdKTogeyBsaW5lOiBMaW5lOyB0aXRsZTogc3RyaW5nIH1bXSB7XG4gIGNvbnN0IG93biA9IHNob3duLmluY2x1ZGVzKExJTkVTLmZpbmRlci50aXRsZSk7XG4gIHJldHVybiBsaW5lc0Zvcih0KVxuICAgIC5maWx0ZXIoKGxpbmUpID0+ICFvd24gfHwgKGxpbmUgIT09ICdmaW5kZXInICYmIGxpbmUgIT09ICdmdWxsLXBhdGgnKSlcbiAgICAubWFwKChsaW5lKSA9PiAoeyBsaW5lLCB0aXRsZTogb3duICYmIGxpbmUgPT09ICdwYXRoJyA/ICdDb3B5IHBhdGggZnJvbSBwcm9qZWN0JyA6IExJTkVTW2xpbmVdLnRpdGxlIH0pKTtcbn1cblxuLyoqIFRoZSBwYXRoIGZyb20gdGhlIHByb2plY3QncyBmb2xkZXI7IHRoZSBwcm9qZWN0J3Mgb3duIGZvbGRlciBpcyBcIi5cIi4gKi9cbmV4cG9ydCBjb25zdCBwcm9qZWN0UGF0aCA9IChwYXRoOiBzdHJpbmcpOiBzdHJpbmcgPT4gKHBhdGggPT09ICcvJyB8fCBwYXRoID09PSAnJyA/ICcuJyA6IHBhdGgpO1xuXG4vKiogQSBmaWxlJ3MgcGF0aCB3aXRob3V0IGl0cyBleHRlbnNpb24sIGFuZCB0aGUgZXh0ZW5zaW9uOiB3aGF0IGBnZXRBdmFpbGFibGVQYXRoYCB0YWtlcy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzcGxpdEV4dGVuc2lvbihwYXRoOiBzdHJpbmcsIGV4dGVuc2lvbjogc3RyaW5nKTogW3N0cmluZywgc3RyaW5nXSB7XG4gIHJldHVybiBleHRlbnNpb24gPyBbcGF0aC5zbGljZSgwLCAtZXh0ZW5zaW9uLmxlbmd0aCAtIDEpLCBleHRlbnNpb25dIDogW3BhdGgsICcnXTtcbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUNBLHNCQUFtQjtBQUNuQixzQkFBb0Y7OztBQ1E3RSxJQUFNLFFBQXVEO0FBQUEsRUFDbEUsV0FBVyxFQUFFLE9BQU8sYUFBYSxNQUFNLFFBQVE7QUFBQSxFQUMvQyxNQUFNLEVBQUUsT0FBTyxhQUFhLE1BQU0sT0FBTztBQUFBLEVBQ3pDLE1BQU0sRUFBRSxPQUFPLGFBQWEsTUFBTSxPQUFPO0FBQUEsRUFDekMsYUFBYSxFQUFFLE9BQU8sa0JBQWtCLE1BQU0sT0FBTztBQUFBLEVBQ3JELE1BQU0sRUFBRSxPQUFPLHVCQUF1QixNQUFNLGFBQWE7QUFBQSxFQUN6RCxRQUFRLEVBQUUsT0FBTyxrQkFBa0IsTUFBTSxjQUFjO0FBQ3pEO0FBRU8sSUFBTSxTQUFTLENBQUMsTUFBdUIsQ0FBQyxFQUFFLFVBQVUsRUFBRSxVQUFVLFlBQVksTUFBTTtBQUVsRixTQUFTLFNBQVMsR0FBbUI7QUFDMUMsTUFBSSxFQUFFLE9BQVEsUUFBTyxDQUFDLFFBQVEsYUFBYSxRQUFRO0FBQ25ELE1BQUksT0FBTyxDQUFDLEVBQUcsUUFBTyxDQUFDLGFBQWEsUUFBUSxRQUFRLGFBQWEsUUFBUTtBQUN6RSxTQUFPLENBQUMsYUFBYSxRQUFRLGFBQWEsUUFBUSxRQUFRO0FBQzVEO0FBTU8sU0FBUyxVQUFVLEdBQVcsT0FBa0Q7QUFDckYsUUFBTSxNQUFNLE1BQU0sU0FBUyxNQUFNLE9BQU8sS0FBSztBQUM3QyxTQUFPLFNBQVMsQ0FBQyxFQUNkLE9BQU8sQ0FBQyxTQUFTLENBQUMsT0FBUSxTQUFTLFlBQVksU0FBUyxXQUFZLEVBQ3BFLElBQUksQ0FBQyxVQUFVLEVBQUUsTUFBTSxPQUFPLE9BQU8sU0FBUyxTQUFTLDJCQUEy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
