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
  default: () => LetterboxdVaultPlugin,
  diaryMarkdown: () => diaryMarkdown
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");
function diaryMarkdown(entries) {
  const lines = entries.map((e) => {
    const year = e.year ? ` (${e.year})` : "";
    const rating = e.rating != null ? ` \u2605 ${e.rating}` : "";
    const when = e.watchedDate ? ` \xB7 ${e.watchedDate}` : "";
    return `- [${e.title}${year}](${e.link})${rating}${when}${e.rewatch ? " \xB7 rewatch" : ""}`;
  });
  return lines.length ? `${lines.join("\n")}
` : "";
}
var LetterboxdVaultPlugin = class extends import_obsidian.Plugin {
  settings = { accountLabel: "" };
  async onload() {
    this.settings = { accountLabel: "", ...await this.loadData() ?? {} };
    this.addCommand({
      id: "insert-latest-diary",
      name: "Insert latest Letterboxd diary entries",
      editorCallback: (editor) => void this.insertDiary(editor)
    });
    this.addSettingTab(new LetterboxdSettingTab(this.app, this));
  }
  async insertDiary(editor) {
    const account = this.settings.accountLabel.trim();
    if (!account) {
      import_helenite.ui.notice("Set the Letterboxd account label in this plugin\u2019s settings first.");
      return;
    }
    try {
      const entries = await this.app.accounts.call({ account, method: "diary", args: { limit: 5 } });
      editor.replaceSelection(diaryMarkdown(entries));
    } catch (e) {
      import_helenite.ui.notice(`Letterboxd: ${e instanceof Error ? e.message : String(e)}`, { kind: "error" });
    }
  }
};
var LetterboxdSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  plugin;
  display() {
    this.containerEl.empty();
    new import_helenite.ui.settings.row(this.containerEl).setName("Account label").setDesc('The Letterboxd account to read, exactly as listed in Settings, Accounts. The project must be granted "Read diary" on it.').addText((t) => t.setPlaceholder("Letterboxd (me)").setValue(this.plugin.settings.accountLabel).onChange(async (v) => {
      this.plugin.settings.accountLabel = v;
      await this.plugin.saveData(this.plugin.settings);
    }));
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  diaryMarkdown
});
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFRoZSB2YXVsdC1mZWF0dXJlIGVudHJ5IG9mIHRoZSBzYW1wbGUgcGx1Z2luIChgbWFpbi5qc2ApLiBJdCBsb2FkcyBpbiBhIHZhdWx0IHVuZGVyIHRoZSBub3JtYWwgZW5hYmxlIHJ1bGVzIGFuZCB1c2VzIHRoZVxuLy8gYWNjb3VudCBvbmx5IHRocm91Z2ggYGFwcC5hY2NvdW50cy5jYWxsYDsgdGhlIGFjY291bnQgdHlwZSBpdHNlbGYgbGl2ZXMgaW4gYWNjb3VudHMudHMuXG5pbXBvcnQgeyBQbHVnaW4sIFBsdWdpblNldHRpbmdUYWIsIHR5cGUgQXBwLCB0eXBlIEVkaXRvciB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHR5cGUgeyBEaWFyeUVudHJ5IH0gZnJvbSAnLi9hY2NvdW50cyc7XG5cbmludGVyZmFjZSBTZXR0aW5ncyB7XG4gIC8qKiBMYWJlbCBvZiB0aGUgTGV0dGVyYm94ZCBhY2NvdW50IHRvIHJlYWQsIGFzIHNob3duIGluIFNldHRpbmdzLCBBY2NvdW50cy4gKi9cbiAgYWNjb3VudExhYmVsOiBzdHJpbmc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBkaWFyeU1hcmtkb3duKGVudHJpZXM6IERpYXJ5RW50cnlbXSk6IHN0cmluZyB7XG4gIGNvbnN0IGxpbmVzID0gZW50cmllcy5tYXAoKGUpID0+IHtcbiAgICBjb25zdCB5ZWFyID0gZS55ZWFyID8gYCAoJHtlLnllYXJ9KWAgOiAnJztcbiAgICBjb25zdCByYXRpbmcgPSBlLnJhdGluZyAhPSBudWxsID8gYCBcdTI2MDUgJHtlLnJhdGluZ31gIDogJyc7XG4gICAgY29uc3Qgd2hlbiA9IGUud2F0Y2hlZERhdGUgPyBgIFx1MDBCNyAke2Uud2F0Y2hlZERhdGV9YCA6ICcnO1xuICAgIHJldHVybiBgLSBbJHtlLnRpdGxlfSR7eWVhcn1dKCR7ZS5saW5rfSkke3JhdGluZ30ke3doZW59JHtlLnJld2F0Y2ggPyAnIFx1MDBCNyByZXdhdGNoJyA6ICcnfWA7XG4gIH0pO1xuICByZXR1cm4gbGluZXMubGVuZ3RoID8gYCR7bGluZXMuam9pbignXFxuJyl9XFxuYCA6ICcnO1xufVxuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBMZXR0ZXJib3hkVmF1bHRQbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuICBzZXR0aW5nczogU2V0dGluZ3MgPSB7IGFjY291bnRMYWJlbDogJycgfTtcblxuICBhc3luYyBvbmxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5zZXR0aW5ncyA9IHsgYWNjb3VudExhYmVsOiAnJywgLi4uKChhd2FpdCB0aGlzLmxvYWREYXRhKCkpID8/IHt9KSB9O1xuICAgIHRoaXMuYWRkQ29tbWFuZCh7XG4gICAgICBpZDogJ2luc2VydC1sYXRlc3QtZGlhcnknLFxuICAgICAgbmFtZTogJ0luc2VydCBsYXRlc3QgTGV0dGVyYm94ZCBkaWFyeSBlbnRyaWVzJyxcbiAgICAgIGVkaXRvckNhbGxiYWNrOiAoZWRpdG9yOiBFZGl0b3IpID0+IHZvaWQgdGhpcy5pbnNlcnREaWFyeShlZGl0b3IpLFxuICAgIH0pO1xuICAgIHRoaXMuYWRkU2V0dGluZ1RhYihuZXcgTGV0dGVyYm94ZFNldHRpbmdUYWIodGhpcy5hcHAsIHRoaXMpKTtcbiAgfVxuXG4gIGFzeW5jIGluc2VydERpYXJ5KGVkaXRvcjogRWRpdG9yKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgYWNjb3VudCA9IHRoaXMuc2V0dGluZ3MuYWNjb3VudExhYmVsLnRyaW0oKTtcbiAgICBpZiAoIWFjY291bnQpIHtcbiAgICAgIHVpLm5vdGljZSgnU2V0IHRoZSBMZXR0ZXJib3hkIGFjY291bnQgbGFiZWwgaW4gdGhpcyBwbHVnaW5cdTIwMTlzIHNldHRpbmdzIGZpcnN0LicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0cnkge1xuICAgICAgY29uc3QgZW50cmllcyA9IChhd2FpdCB0aGlzLmFwcC5hY2NvdW50cy5jYWxsKHsgYWNjb3VudCwgbWV0aG9kOiAnZGlhcnknLCBhcmdzOiB7IGxpbWl0OiA1IH0gfSkpIGFzIERpYXJ5RW50cnlbXTtcbiAgICAgIGVkaXRvci5yZXBsYWNlU2VsZWN0aW9uKGRpYXJ5TWFya2Rvd24oZW50cmllcykpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIHVpLm5vdGljZShgTGV0dGVyYm94ZDogJHtlIGluc3RhbmNlb2YgRXJyb3IgPyBlLm1lc3NhZ2UgOiBTdHJpbmcoZSl9YCwgeyBraW5kOiAnZXJyb3InIH0pO1xuICAgIH1cbiAgfVxufVxuXG5jbGFzcyBMZXR0ZXJib3hkU2V0dGluZ1RhYiBleHRlbmRzIFBsdWdpblNldHRpbmdUYWIge1xuICBjb25zdHJ1Y3RvcihhcHA6IEFwcCwgcHJpdmF0ZSBwbHVnaW46IExldHRlcmJveGRWYXVsdFBsdWdpbikge1xuICAgIHN1cGVyKGFwcCwgcGx1Z2luKTtcbiAgfVxuXG4gIGRpc3BsYXkoKTogdm9pZCB7XG4gICAgdGhpcy5jb250YWluZXJFbC5lbXB0eSgpO1xuICAgIG5ldyB1aS5zZXR0aW5ncy5yb3codGhpcy5jb250YWluZXJFbClcbiAgICAgIC5zZXROYW1lKCdBY2NvdW50IGxhYmVsJylcbiAgICAgIC5zZXREZXNjKCdUaGUgTGV0dGVyYm94ZCBhY2NvdW50IHRvIHJlYWQsIGV4YWN0bHkgYXMgbGlzdGVkIGluIFNldHRpbmdzLCBBY2NvdW50cy4gVGhlIHByb2plY3QgbXVzdCBiZSBncmFudGVkIFwiUmVhZCBkaWFyeVwiIG9uIGl0LicpXG4gICAgICAuYWRkVGV4dCgodCkgPT4gdC5zZXRQbGFjZWhvbGRlcignTGV0dGVyYm94ZCAobWUpJykuc2V0VmFsdWUodGhpcy5wbHVnaW4uc2V0dGluZ3MuYWNjb3VudExhYmVsKS5vbkNoYW5nZShhc3luYyAodikgPT4ge1xuICAgICAgICB0aGlzLnBsdWdpbi5zZXR0aW5ncy5hY2NvdW50TGFiZWwgPSB2O1xuICAgICAgICBhd2FpdCB0aGlzLnBsdWdpbi5zYXZlRGF0YSh0aGlzLnBsdWdpbi5zZXR0aW5ncyk7XG4gICAgICB9KSk7XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFFQSxzQkFBZ0U7QUFDaEUsc0JBQW1CO0FBUVosU0FBUyxjQUFjLFNBQStCO0FBQzNELFFBQU0sUUFBUSxRQUFRLElBQUksQ0FBQyxNQUFNO0FBQy9CLFVBQU0sT0FBTyxFQUFFLE9BQU8sS0FBSyxFQUFFLElBQUksTUFBTTtBQUN2QyxVQUFNLFNBQVMsRUFBRSxVQUFVLE9BQU8sV0FBTSxFQUFFLE1BQU0sS0FBSztBQUNyRCxVQUFNLE9BQU8sRUFBRSxjQUFjLFNBQU0sRUFBRSxXQUFXLEtBQUs7QUFDckQsV0FBTyxNQUFNLEVBQUUsS0FBSyxHQUFHLElBQUksS0FBSyxFQUFFLElBQUksSUFBSSxNQUFNLEdBQUcsSUFBSSxHQUFHLEVBQUUsVUFBVSxrQkFBZSxFQUFFO0FBQUEsRUFDekYsQ0FBQztBQUNELFNBQU8sTUFBTSxTQUFTLEdBQUcsTUFBTSxLQUFLLElBQUksQ0FBQztBQUFBLElBQU87QUFDbEQ7QUFFQSxJQUFxQix3QkFBckIsY0FBbUQsdUJBQU87QUFBQSxFQUN4RCxXQUFxQixFQUFFLGNBQWMsR0FBRztBQUFBLEVBRXhDLE1BQU0sU0FBd0I7QUFDNUIsU0FBSyxXQUFXLEVBQUUsY0FBYyxJQUFJLEdBQUssTUFBTSxLQUFLLFNBQVMsS0FBTSxDQUFDLEVBQUc7QUFDdkUsU0FBSyxXQUFXO0FBQUEsTUFDZCxJQUFJO0FBQUEsTUFDSixNQUFNO0FBQUEsTUFDTixnQkFBZ0IsQ0FBQyxXQUFtQixLQUFLLEtBQUssWUFBWSxNQUFNO0FBQUEsSUFDbEUsQ0FBQztBQUNELFNBQUssY0FBYyxJQUFJLHFCQUFxQixLQUFLLEtBQUssSUFBSSxDQUFDO0FBQUEsRUFDN0Q7QUFBQSxFQUVBLE1BQU0sWUFBWSxRQUErQjtBQUMvQyxVQUFNLFVBQVUsS0FBSyxTQUFTLGFBQWEsS0FBSztBQUNoRCxRQUFJLENBQUMsU0FBUztBQUNaLHlCQUFHLE9BQU8sd0VBQW1FO0FBQzdFO0FBQUEsSUFDRjtBQUNBLFFBQUk7QUFDRixZQUFNLFVBQVcsTUFBTSxLQUFLLElBQUksU0FBUyxLQUFLLEVBQUUsU0FBUyxRQUFRLFNBQVMsTUFBTSxFQUFFLE9BQU8sRUFBRSxFQUFFLENBQUM7QUFDOUYsYUFBTyxpQkFBaUIsY0FBYyxPQUFPLENBQUM7QUFBQSxJQUNoRCxTQUFTLEdBQUc7QUFDVix5QkFBRyxPQUFPLGVBQWUsYUFBYSxRQUFRLEVBQUUsVUFBVSxPQUFPLENBQUMsQ0FBQyxJQUFJLEVBQUUsTUFBTSxRQUFRLENBQUM7QUFBQSxJQUMxRjtBQUFBLEVBQ0Y7QUFDRjtBQUVBLElBQU0sdUJBQU4sY0FBbUMsaUNBQWlCO0FBQUEsRUFDbEQsWUFBWSxLQUFrQixRQUErQjtBQUMzRCxVQUFNLEtBQUssTUFBTTtBQURXO0FBQUEsRUFFOUI7QUFBQSxFQUY4QjtBQUFBLEVBSTlCLFVBQWdCO0FBQ2QsU0FBSyxZQUFZLE1BQU07QUFDdkIsUUFBSSxtQkFBRyxTQUFTLElBQUksS0FBSyxXQUFXLEVBQ2pDLFFBQVEsZUFBZSxFQUN2QixRQUFRLDBIQUEwSCxFQUNsSSxRQUFRLENBQUMsTUFBTSxFQUFFLGVBQWUsaUJBQWlCLEVBQUUsU0FBUyxLQUFLLE9BQU8sU0FBUyxZQUFZLEVBQUUsU0FBUyxPQUFPLE1BQU07QUFDcEgsV0FBSyxPQUFPLFNBQVMsZUFBZTtBQUNwQyxZQUFNLEtBQUssT0FBTyxTQUFTLEtBQUssT0FBTyxRQUFRO0FBQUEsSUFDakQsQ0FBQyxDQUFDO0FBQUEsRUFDTjtBQUNGOyIsCiAgIm5hbWVzIjogW10KfQo=
