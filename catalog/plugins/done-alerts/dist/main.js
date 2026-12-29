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
  default: () => DoneAlertsPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian3 = require("obsidian");
var import_helenite2 = require("helenite");

// src/host.ts
var host = (win) => win?.helenite;
function agentOf(win) {
  const agent = host(win)?.agent;
  return typeof agent?.onStatus === "function" ? agent : null;
}
function notifyOf(win) {
  const notify = host(win)?.app?.notify;
  return typeof notify === "function" ? notify : null;
}
async function helpersOf(agent) {
  const list = await agent.subagents?.();
  return Array.isArray(list) ? list : [];
}
function whenThere(hook, every) {
  if (hook()) return () => {
  };
  let tries = 0;
  const stop = every(() => {
    if (hook() || ++tries >= 30) stop();
  }, 2e3);
  return stop;
}

// src/rules.ts
var DEFAULTS = { enabled: true, minMinutes: 1, agents: false };
var DURATIONS = { "0": "Any time", "1": "1 minute", "5": "5 minutes", "15": "15 minutes" };
function readSettings(saved) {
  const s = saved ?? {};
  return {
    enabled: typeof s.enabled === "boolean" ? s.enabled : DEFAULTS.enabled,
    minMinutes: typeof s.minMinutes === "number" && String(s.minMinutes) in DURATIONS ? s.minMinutes : DEFAULTS.minMinutes,
    agents: typeof s.agents === "boolean" ? s.agents : DEFAULTS.agents
  };
}
function startedBy(origin) {
  if (!origin) return "user";
  if (origin.startsWith("agent:") || origin.startsWith("session:")) return "agent";
  return /^[A-Za-z][A-Za-z0-9]*-\d+$/.test(origin) ? "ticket" : "user";
}
function wanted(settings, note, worked) {
  const who = startedBy(note?.origin);
  return settings.enabled && worked >= settings.minMinutes * 6e4 && (who === "user" || who === "agent" && settings.agents);
}
function duration(ms) {
  const count = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  if (ms < 6e4) return count(Math.max(1, Math.round(ms / 1e3)), "second");
  const minutes = Math.floor(ms / 6e4);
  if (minutes < 60) return count(minutes, "minute");
  const rest = minutes % 60;
  return `${count(Math.floor(minutes / 60), "hour")}${rest ? ` ${count(rest, "minute")}` : ""}`;
}
function message(note, worked, vault) {
  return { title: note?.title || "Session", body: `Done after ${duration(worked)}, in ${vault}` };
}

// src/sessions.ts
var import_obsidian = require("obsidian");
var text = (v) => typeof v === "string" && v && v !== "null" ? v : void 0;
function frontmatter(app, file) {
  return app.metadataCache.getFileCache(file)?.frontmatter;
}
function noteFile(app, sessionId) {
  const byName = app.vault.getAbstractFileByPath(`Chats/${sessionId}.md`);
  if (byName instanceof import_obsidian.TFile) return byName;
  return app.vault.getMarkdownFiles().find((f) => {
    const fm = frontmatter(app, f);
    return fm?.helenite === "session" && (fm.helenite_session === sessionId || fm.session_id === sessionId);
  }) ?? null;
}
async function readNote(app, sessionId) {
  const file = noteFile(app, sessionId);
  if (!file) return null;
  const fm = frontmatter(app, file);
  return { path: file.path, title: text(fm?.title), origin: text(fm?.origin) };
}
function documents(app, ...own) {
  const docs = new Set(own);
  app.workspace.iterateAllLeaves((leaf) => {
    const doc = leaf.view?.containerEl?.ownerDocument;
    if (doc) docs.add(doc);
  });
  return docs;
}
var isInFront = (docs) => [...docs].some((d) => !d.hidden && d.hasFocus());
async function openSession(app, sessionId, tabId, notePath) {
  let tab = null;
  app.workspace.iterateAllLeaves((leaf) => {
    const state = leaf.view?.getState?.();
    if (!tab && state && (state.sessionId === sessionId || !!tabId && state.tabId === tabId)) tab = leaf;
  });
  if (tab) {
    await app.workspace.revealLeaf(tab);
    app.workspace.setActiveLeaf(tab, { focus: true });
    return;
  }
  const file = notePath ? app.vault.getAbstractFileByPath(notePath) : null;
  if (file instanceof import_obsidian.TFile) await app.workspace.getLeaf("tab").openFile(file);
}

// src/settings.ts
var import_obsidian2 = require("obsidian");
var import_helenite = require("helenite");
var DoneAlertsSettingTab = class extends import_obsidian2.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  plugin;
  display() {
    const { plugin } = this;
    const el = this.containerEl;
    el.empty();
    const main = new import_helenite.ui.settings.row(el).setName("Tell me when a session finishes").setDesc("A notification on your Mac, while Helenite is not in front. Click it to open the session.");
    const more = [];
    const show = (on) => more.forEach((row) => row.toggle(on));
    main.addToggle((t) => {
      t.toggleEl.setAttribute("aria-label", "Tell me when a session finishes");
      t.setValue(plugin.settings.enabled).onChange((on) => {
        show(on);
        void plugin.change({ enabled: on });
      });
    });
    const after = new import_helenite.ui.settings.row(el).setName("Only after it worked for").setDesc("Short answers do not notify you.").addDropdown((d) => {
      d.selectEl.setAttribute("aria-label", "Only after it worked for");
      d.addOptions(DURATIONS).setValue(String(plugin.settings.minMinutes)).onChange((v) => void plugin.change({ minMinutes: Number(v) }));
    });
    const agents = new import_helenite.ui.settings.row(el).setName("Sessions agents start, too").setDesc("Scheduled runs and other sessions you did not start. Work queue tickets are never included.").addToggle((t) => {
      t.toggleEl.setAttribute("aria-label", "Sessions agents start, too");
      t.setValue(plugin.settings.agents).onChange((on) => void plugin.change({ agents: on }));
    });
    more.push(after.settingEl, agents.settingEl);
    show(plugin.settings.enabled);
  }
};

// src/tracker.ts
var FINISHED = /* @__PURE__ */ new Set(["Stop", "chat view"]);
var MID_TURN = "SessionStart(compact)";
var total = (w, now) => w.worked + (w.since === null ? 0 : now - w.since);
function step(sessions, e, now) {
  const work = sessions.get(e.sessionId);
  const next = new Map(sessions);
  if (e.status === "busy") {
    if (!work || work.since === null) next.set(e.sessionId, { worked: work?.worked ?? 0, since: now });
  } else if (e.status === "waiting") {
    if (work) next.set(e.sessionId, { worked: total(work, now), since: null });
  } else if (e.why !== MID_TURN) {
    if (FINISHED.has(e.why)) return { sessions, ...work ? { finished: total(work, now) } : {} };
    next.delete(e.sessionId);
  }
  return { sessions: next };
}
function settle(sessions, sessionId) {
  const next = new Map(sessions);
  next.delete(sessionId);
  return next;
}

// src/watcher.ts
var WAIT_MS = 1e4;
var Watcher = class {
  constructor(deps) {
    this.deps = deps;
  }
  deps;
  sessions = /* @__PURE__ */ new Map();
  /** Finishes waiting out their ten seconds, by session: any later event of the session cancels its own. */
  pending = /* @__PURE__ */ new Map();
  status(change) {
    const { sessions, finished } = step(this.sessions, change, this.deps.now());
    this.sessions = sessions;
    this.drop(change.sessionId);
    if (finished === void 0) return;
    const held = { cancel: () => {
    } };
    this.pending.set(change.sessionId, held);
    held.cancel = this.deps.later(() => void this.confirm(change, finished, held), WAIT_MS);
  }
  stop() {
    for (const id of [...this.pending.keys()]) this.drop(id);
  }
  drop(sessionId) {
    this.pending.get(sessionId)?.cancel();
    this.pending.delete(sessionId);
  }
  async confirm(change, worked, held) {
    const id = change.sessionId;
    const current = () => this.pending.get(id) === held;
    const helpers = await this.deps.helpers().catch(() => []);
    if (!current()) return;
    if (helpers.some((h) => h.sessionId === id && h.status === "running")) return void this.pending.delete(id);
    const settings = this.deps.settings();
    const note = await this.deps.note(id).catch(() => null);
    if (!current()) return;
    this.pending.delete(id);
    this.sessions = settle(this.sessions, id);
    if (wanted(settings, note, worked) && !this.deps.inFront()) this.deps.notify(change, note, worked);
  }
};

// src/main.ts
var DoneAlertsPlugin = class extends import_obsidian3.Plugin {
  settings = readSettings(null);
  async onload() {
    this.settings = readSettings(await this.loadData());
    this.addSettingTab(new DoneAlertsSettingTab(this.app, this));
    let unloaded = false;
    const stop = whenThere(
      () => {
        const agent = unloaded ? null : agentOf(window);
        if (agent) this.watch(agent);
        return !!agent;
      },
      (run, ms) => {
        const id = window.setInterval(run, ms);
        return () => window.clearInterval(id);
      }
    );
    this.register(() => {
      unloaded = true;
      stop();
    });
  }
  watch(agent) {
    const watcher = new Watcher({
      now: () => Date.now(),
      later: (run, ms) => {
        const id = window.setTimeout(run, ms);
        return () => window.clearTimeout(id);
      },
      helpers: () => helpersOf(agent),
      inFront: () => isInFront(documents(this.app, document, activeDocument)),
      settings: () => this.settings,
      note: (id) => readNote(this.app, id),
      notify: (change, note, worked) => {
        const { title, body } = message(note, worked, this.app.vault.getName());
        notifyOf(window)?.(title, body, () => void openSession(this.app, change.sessionId, change.tabId, note?.path));
      }
    });
    const off = agent.onStatus((e) => watcher.status(e));
    this.register(() => {
      off();
      watcher.stop();
    });
  }
  async onExternalSettingsChange() {
    this.settings = readSettings(await this.loadData());
  }
  async change(patch) {
    this.settings = { ...this.settings, ...patch };
    try {
      await this.saveData(this.settings);
    } catch (e) {
      import_helenite2.ui.notice(`Could not save the setting: ${e instanceof Error ? e.message : String(e)}`, { kind: "error" });
    }
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL2hvc3QudHMiLCAiLi4vc3JjL3J1bGVzLnRzIiwgIi4uL3NyYy9zZXNzaW9ucy50cyIsICIuLi9zcmMvc2V0dGluZ3MudHMiLCAiLi4vc3JjL3RyYWNrZXIudHMiLCAiLi4vc3JjL3dhdGNoZXIudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFRlbGwgbWUgd2hlbiBkb25lOiBhIHN5c3RlbSBub3RpZmljYXRpb24gd2hlbiBhIHNlc3Npb24geW91IHN0YXJ0ZWQgZmluaXNoZXMgYW5kIEhlbGVuaXRlIGlzIG5vdCBpbiBmcm9udC5cbmltcG9ydCB7IFBsdWdpbiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgYWdlbnRPZiwgaGVscGVyc09mLCBub3RpZnlPZiwgd2hlblRoZXJlLCB0eXBlIEFnZW50IH0gZnJvbSAnLi9ob3N0JztcbmltcG9ydCB7IG1lc3NhZ2UsIHJlYWRTZXR0aW5ncywgdHlwZSBTZXR0aW5ncyB9IGZyb20gJy4vcnVsZXMnO1xuaW1wb3J0IHsgZG9jdW1lbnRzLCBpc0luRnJvbnQsIG9wZW5TZXNzaW9uLCByZWFkTm90ZSB9IGZyb20gJy4vc2Vzc2lvbnMnO1xuaW1wb3J0IHsgRG9uZUFsZXJ0c1NldHRpbmdUYWIgfSBmcm9tICcuL3NldHRpbmdzJztcbmltcG9ydCB7IFdhdGNoZXIgfSBmcm9tICcuL3dhdGNoZXInO1xuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBEb25lQWxlcnRzUGx1Z2luIGV4dGVuZHMgUGx1Z2luIHtcbiAgc2V0dGluZ3M6IFNldHRpbmdzID0gcmVhZFNldHRpbmdzKG51bGwpO1xuXG4gIGFzeW5jIG9ubG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnNldHRpbmdzID0gcmVhZFNldHRpbmdzKGF3YWl0IHRoaXMubG9hZERhdGEoKSk7XG4gICAgdGhpcy5hZGRTZXR0aW5nVGFiKG5ldyBEb25lQWxlcnRzU2V0dGluZ1RhYih0aGlzLmFwcCwgdGhpcykpO1xuICAgIGxldCB1bmxvYWRlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHN0b3AgPSB3aGVuVGhlcmUoXG4gICAgICAoKSA9PiB7XG4gICAgICAgIGNvbnN0IGFnZW50ID0gdW5sb2FkZWQgPyBudWxsIDogYWdlbnRPZih3aW5kb3cpO1xuICAgICAgICBpZiAoYWdlbnQpIHRoaXMud2F0Y2goYWdlbnQpO1xuICAgICAgICByZXR1cm4gISFhZ2VudDtcbiAgICAgIH0sXG4gICAgICAocnVuLCBtcykgPT4ge1xuICAgICAgICBjb25zdCBpZCA9IHdpbmRvdy5zZXRJbnRlcnZhbChydW4sIG1zKTtcbiAgICAgICAgcmV0dXJuICgpID0+IHdpbmRvdy5jbGVhckludGVydmFsKGlkKTtcbiAgICAgIH0sXG4gICAgKTtcbiAgICB0aGlzLnJlZ2lzdGVyKCgpID0+IHsgdW5sb2FkZWQgPSB0cnVlOyBzdG9wKCk7IH0pO1xuICB9XG5cbiAgcHJpdmF0ZSB3YXRjaChhZ2VudDogQWdlbnQpOiB2b2lkIHtcbiAgICBjb25zdCB3YXRjaGVyID0gbmV3IFdhdGNoZXIoe1xuICAgICAgbm93OiAoKSA9PiBEYXRlLm5vdygpLFxuICAgICAgbGF0ZXI6IChydW4sIG1zKSA9PiB7XG4gICAgICAgIGNvbnN0IGlkID0gd2luZG93LnNldFRpbWVvdXQocnVuLCBtcyk7XG4gICAgICAgIHJldHVybiAoKSA9PiB3aW5kb3cuY2xlYXJUaW1lb3V0KGlkKTtcbiAgICAgIH0sXG4gICAgICBoZWxwZXJzOiAoKSA9PiBoZWxwZXJzT2YoYWdlbnQpLFxuICAgICAgaW5Gcm9udDogKCkgPT4gaXNJbkZyb250KGRvY3VtZW50cyh0aGlzLmFwcCwgZG9jdW1lbnQsIGFjdGl2ZURvY3VtZW50KSksXG4gICAgICBzZXR0aW5nczogKCkgPT4gdGhpcy5zZXR0aW5ncyxcbiAgICAgIG5vdGU6IChpZCkgPT4gcmVhZE5vdGUodGhpcy5hcHAsIGlkKSxcbiAgICAgIG5vdGlmeTogKGNoYW5nZSwgbm90ZSwgd29ya2VkKSA9PiB7XG4gICAgICAgIGNvbnN0IHsgdGl0bGUsIGJvZHkgfSA9IG1lc3NhZ2Uobm90ZSwgd29ya2VkLCB0aGlzLmFwcC52YXVsdC5nZXROYW1lKCkpO1xuICAgICAgICBub3RpZnlPZih3aW5kb3cpPy4odGl0bGUsIGJvZHksICgpID0+IHZvaWQgb3BlblNlc3Npb24odGhpcy5hcHAsIGNoYW5nZS5zZXNzaW9uSWQsIGNoYW5nZS50YWJJZCwgbm90ZT8ucGF0aCkpO1xuICAgICAgfSxcbiAgICB9KTtcbiAgICBjb25zdCBvZmYgPSBhZ2VudC5vblN0YXR1cygoZSkgPT4gd2F0Y2hlci5zdGF0dXMoZSkpO1xuICAgIHRoaXMucmVnaXN0ZXIoKCkgPT4geyBvZmYoKTsgd2F0Y2hlci5zdG9wKCk7IH0pO1xuICB9XG5cbiAgYXN5bmMgb25FeHRlcm5hbFNldHRpbmdzQ2hhbmdlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuc2V0dGluZ3MgPSByZWFkU2V0dGluZ3MoYXdhaXQgdGhpcy5sb2FkRGF0YSgpKTtcbiAgfVxuXG4gIGFzeW5jIGNoYW5nZShwYXRjaDogUGFydGlhbDxTZXR0aW5ncz4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnNldHRpbmdzID0geyAuLi50aGlzLnNldHRpbmdzLCAuLi5wYXRjaCB9O1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCB0aGlzLnNhdmVEYXRhKHRoaXMuc2V0dGluZ3MpO1xuICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgIHVpLm5vdGljZShgQ291bGQgbm90IHNhdmUgdGhlIHNldHRpbmc6ICR7ZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpfWAsIHsga2luZDogJ2Vycm9yJyB9KTtcbiAgICB9XG4gIH1cbn1cbiIsICIvLyBIZWxlbml0ZSdzIG93biB3aW5kb3cgY2FsbHMuIE5laXRoZXIgaXMgYSBkb2N1bWVudGVkIEFQSSwgc28gZWFjaCBpcyBjaGVja2VkIGFuZCBhIG1pc3Npbmcgb25lIGRvZXMgbm90aGluZy5cbmltcG9ydCB0eXBlIHsgU3RhdHVzQ2hhbmdlIH0gZnJvbSAnLi90cmFja2VyJztcbmltcG9ydCB0eXBlIHsgSGVscGVyIH0gZnJvbSAnLi93YXRjaGVyJztcblxuZXhwb3J0IGludGVyZmFjZSBBZ2VudCB7XG4gIG9uU3RhdHVzKGNiOiAoZTogU3RhdHVzQ2hhbmdlKSA9PiB2b2lkKTogKCkgPT4gdm9pZDtcbiAgc3ViYWdlbnRzPygpOiBQcm9taXNlPEhlbHBlcltdPjtcbn1cblxuaW50ZXJmYWNlIEhvc3Qge1xuICBhZ2VudD86IFBhcnRpYWw8QWdlbnQ+O1xuICBhcHA/OiB7IG5vdGlmeT86ICh0aXRsZTogc3RyaW5nLCBib2R5OiBzdHJpbmcsIG9uQ2xpY2s/OiAoKSA9PiB2b2lkKSA9PiB2b2lkIH07XG59XG5cbmNvbnN0IGhvc3QgPSAod2luOiB1bmtub3duKSA9PiAod2luIGFzIHsgaGVsZW5pdGU/OiBIb3N0IH0gfCB1bmRlZmluZWQpPy5oZWxlbml0ZTtcblxuLyoqIE51bGwgdW50aWwgdGhlIGFnZW50IGxpbmsgaXMgdGhlcmUuICovXG5leHBvcnQgZnVuY3Rpb24gYWdlbnRPZih3aW46IHVua25vd24pOiBBZ2VudCB8IG51bGwge1xuICBjb25zdCBhZ2VudCA9IGhvc3Qod2luKT8uYWdlbnQ7XG4gIHJldHVybiB0eXBlb2YgYWdlbnQ/Lm9uU3RhdHVzID09PSAnZnVuY3Rpb24nID8gKGFnZW50IGFzIEFnZW50KSA6IG51bGw7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBub3RpZnlPZih3aW46IHVua25vd24pOiBOb25OdWxsYWJsZTxOb25OdWxsYWJsZTxIb3N0WydhcHAnXT5bJ25vdGlmeSddPiB8IG51bGwge1xuICBjb25zdCBub3RpZnkgPSBob3N0KHdpbik/LmFwcD8ubm90aWZ5O1xuICByZXR1cm4gdHlwZW9mIG5vdGlmeSA9PT0gJ2Z1bmN0aW9uJyA/IG5vdGlmeSA6IG51bGw7XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBoZWxwZXJzT2YoYWdlbnQ6IEFnZW50KTogUHJvbWlzZTxyZWFkb25seSBIZWxwZXJbXT4ge1xuICBjb25zdCBsaXN0ID0gYXdhaXQgYWdlbnQuc3ViYWdlbnRzPy4oKTtcbiAgcmV0dXJuIEFycmF5LmlzQXJyYXkobGlzdCkgPyBsaXN0IDogW107XG59XG5cbi8qKiBUcmllcyBgaG9va2Agbm93IGFuZCBldmVyeSAyIHMgZm9yIGEgbWludXRlOiB0aGUgYWdlbnQgbGluayBjYW4gYmUgaW5zdGFsbGVkIGFmdGVyIHBsdWdpbnMgbG9hZC4gKi9cbmV4cG9ydCBmdW5jdGlvbiB3aGVuVGhlcmUoaG9vazogKCkgPT4gYm9vbGVhbiwgZXZlcnk6IChydW46ICgpID0+IHZvaWQsIG1zOiBudW1iZXIpID0+ICgpID0+IHZvaWQpOiAoKSA9PiB2b2lkIHtcbiAgaWYgKGhvb2soKSkgcmV0dXJuICgpID0+IHt9O1xuICBsZXQgdHJpZXMgPSAwO1xuICBjb25zdCBzdG9wID0gZXZlcnkoKCkgPT4ge1xuICAgIGlmIChob29rKCkgfHwgKyt0cmllcyA+PSAzMCkgc3RvcCgpO1xuICB9LCAyMDAwKTtcbiAgcmV0dXJuIHN0b3A7XG59XG4iLCAiLy8gVGhlIHNldHRpbmdzLCB3aG8gc3RhcnRlZCBhIHNlc3Npb24sIGFuZCB3aGF0IHRoZSBub3RpZmljYXRpb24gc2F5cy4gUHVyZS5cblxuZXhwb3J0IGludGVyZmFjZSBTZXR0aW5ncyB7XG4gIGVuYWJsZWQ6IGJvb2xlYW47XG4gIC8qKiAwOiBhbnkgdGltZS4gKi9cbiAgbWluTWludXRlczogbnVtYmVyO1xuICAvKiogU2Vzc2lvbnMgYWdlbnRzIGFuZCBvdGhlciBzZXNzaW9ucyBzdGFydCwgdG9vLiAqL1xuICBhZ2VudHM6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUUzogU2V0dGluZ3MgPSB7IGVuYWJsZWQ6IHRydWUsIG1pbk1pbnV0ZXM6IDEsIGFnZW50czogZmFsc2UgfTtcblxuZXhwb3J0IGNvbnN0IERVUkFUSU9OUzogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHsgJzAnOiAnQW55IHRpbWUnLCAnMSc6ICcxIG1pbnV0ZScsICc1JzogJzUgbWludXRlcycsICcxNSc6ICcxNSBtaW51dGVzJyB9O1xuXG5leHBvcnQgZnVuY3Rpb24gcmVhZFNldHRpbmdzKHNhdmVkOiB1bmtub3duKTogU2V0dGluZ3Mge1xuICBjb25zdCBzID0gKHNhdmVkID8/IHt9KSBhcyBQYXJ0aWFsPFJlY29yZDxrZXlvZiBTZXR0aW5ncywgdW5rbm93bj4+O1xuICByZXR1cm4ge1xuICAgIGVuYWJsZWQ6IHR5cGVvZiBzLmVuYWJsZWQgPT09ICdib29sZWFuJyA/IHMuZW5hYmxlZCA6IERFRkFVTFRTLmVuYWJsZWQsXG4gICAgbWluTWludXRlczogdHlwZW9mIHMubWluTWludXRlcyA9PT0gJ251bWJlcicgJiYgU3RyaW5nKHMubWluTWludXRlcykgaW4gRFVSQVRJT05TID8gcy5taW5NaW51dGVzIDogREVGQVVMVFMubWluTWludXRlcyxcbiAgICBhZ2VudHM6IHR5cGVvZiBzLmFnZW50cyA9PT0gJ2Jvb2xlYW4nID8gcy5hZ2VudHMgOiBERUZBVUxUUy5hZ2VudHMsXG4gIH07XG59XG5cbi8qKiBXaGF0IGEgc2Vzc2lvbidzIG5vdGUgc2F5cyBhYm91dCBpdC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgTm90ZSB7IHBhdGg6IHN0cmluZzsgdGl0bGU/OiBzdHJpbmc7IG9yaWdpbj86IHN0cmluZyB9XG5cbmV4cG9ydCB0eXBlIFN0YXJ0ZWRCeSA9ICd1c2VyJyB8ICdhZ2VudCcgfCAndGlja2V0JztcblxuZXhwb3J0IGZ1bmN0aW9uIHN0YXJ0ZWRCeShvcmlnaW46IHN0cmluZyB8IHVuZGVmaW5lZCk6IFN0YXJ0ZWRCeSB7XG4gIGlmICghb3JpZ2luKSByZXR1cm4gJ3VzZXInO1xuICBpZiAob3JpZ2luLnN0YXJ0c1dpdGgoJ2FnZW50OicpIHx8IG9yaWdpbi5zdGFydHNXaXRoKCdzZXNzaW9uOicpKSByZXR1cm4gJ2FnZW50JztcbiAgLy8gQW55dGhpbmcgZWxzZSAoYHBob25lYCwgYGNsb3VkYCkgaXMgc3RpbGwgdGhlIHVzZXIuXG4gIHJldHVybiAvXltBLVphLXpdW0EtWmEtejAtOV0qLVxcZCskLy50ZXN0KG9yaWdpbikgPyAndGlja2V0JyA6ICd1c2VyJztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHdhbnRlZChzZXR0aW5nczogU2V0dGluZ3MsIG5vdGU6IE5vdGUgfCBudWxsLCB3b3JrZWQ6IG51bWJlcik6IGJvb2xlYW4ge1xuICBjb25zdCB3aG8gPSBzdGFydGVkQnkobm90ZT8ub3JpZ2luKTtcbiAgcmV0dXJuIHNldHRpbmdzLmVuYWJsZWQgJiYgd29ya2VkID49IHNldHRpbmdzLm1pbk1pbnV0ZXMgKiA2MF8wMDAgJiYgKHdobyA9PT0gJ3VzZXInIHx8ICh3aG8gPT09ICdhZ2VudCcgJiYgc2V0dGluZ3MuYWdlbnRzKSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBkdXJhdGlvbihtczogbnVtYmVyKTogc3RyaW5nIHtcbiAgY29uc3QgY291bnQgPSAobjogbnVtYmVyLCB1bml0OiBzdHJpbmcpID0+IGAke259ICR7dW5pdH0ke24gPT09IDEgPyAnJyA6ICdzJ31gO1xuICBpZiAobXMgPCA2MF8wMDApIHJldHVybiBjb3VudChNYXRoLm1heCgxLCBNYXRoLnJvdW5kKG1zIC8gMTAwMCkpLCAnc2Vjb25kJyk7XG4gIGNvbnN0IG1pbnV0ZXMgPSBNYXRoLmZsb29yKG1zIC8gNjBfMDAwKTtcbiAgaWYgKG1pbnV0ZXMgPCA2MCkgcmV0dXJuIGNvdW50KG1pbnV0ZXMsICdtaW51dGUnKTtcbiAgY29uc3QgcmVzdCA9IG1pbnV0ZXMgJSA2MDtcbiAgcmV0dXJuIGAke2NvdW50KE1hdGguZmxvb3IobWludXRlcyAvIDYwKSwgJ2hvdXInKX0ke3Jlc3QgPyBgICR7Y291bnQocmVzdCwgJ21pbnV0ZScpfWAgOiAnJ31gO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbWVzc2FnZShub3RlOiBOb3RlIHwgbnVsbCwgd29ya2VkOiBudW1iZXIsIHZhdWx0OiBzdHJpbmcpOiB7IHRpdGxlOiBzdHJpbmc7IGJvZHk6IHN0cmluZyB9IHtcbiAgcmV0dXJuIHsgdGl0bGU6IG5vdGU/LnRpdGxlIHx8ICdTZXNzaW9uJywgYm9keTogYERvbmUgYWZ0ZXIgJHtkdXJhdGlvbih3b3JrZWQpfSwgaW4gJHt2YXVsdH1gIH07XG59XG4iLCAiLy8gQSBzZXNzaW9uJ3Mgbm90ZSBhbmQgdGFiIGluIHRoaXMgd2luZG93LlxuaW1wb3J0IHsgVEZpbGUsIHR5cGUgQXBwLCB0eXBlIFdvcmtzcGFjZUxlYWYgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgdHlwZSB7IE5vdGUgfSBmcm9tICcuL3J1bGVzJztcblxuY29uc3QgdGV4dCA9ICh2OiB1bmtub3duKSA9PiAodHlwZW9mIHYgPT09ICdzdHJpbmcnICYmIHYgJiYgdiAhPT0gJ251bGwnID8gdiA6IHVuZGVmaW5lZCk7XG5cbmZ1bmN0aW9uIGZyb250bWF0dGVyKGFwcDogQXBwLCBmaWxlOiBURmlsZSk6IFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIGFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlKT8uZnJvbnRtYXR0ZXIgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmRlZmluZWQ7XG59XG5cbi8qKiBgQ2hhdHMvPGlkPi5tZGAsIGVsc2UgdGhlIHNlc3Npb24gbm90ZSB0aGF0IG5hbWVzIHRoZSBpZCAoaXQgd2FzIHJlbmFtZWQpLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG5vdGVGaWxlKGFwcDogQXBwLCBzZXNzaW9uSWQ6IHN0cmluZyk6IFRGaWxlIHwgbnVsbCB7XG4gIGNvbnN0IGJ5TmFtZSA9IGFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgoYENoYXRzLyR7c2Vzc2lvbklkfS5tZGApO1xuICBpZiAoYnlOYW1lIGluc3RhbmNlb2YgVEZpbGUpIHJldHVybiBieU5hbWU7XG4gIHJldHVybiBhcHAudmF1bHQuZ2V0TWFya2Rvd25GaWxlcygpLmZpbmQoKGYpID0+IHtcbiAgICBjb25zdCBmbSA9IGZyb250bWF0dGVyKGFwcCwgZik7XG4gICAgcmV0dXJuIGZtPy5oZWxlbml0ZSA9PT0gJ3Nlc3Npb24nICYmIChmbS5oZWxlbml0ZV9zZXNzaW9uID09PSBzZXNzaW9uSWQgfHwgZm0uc2Vzc2lvbl9pZCA9PT0gc2Vzc2lvbklkKTtcbiAgfSkgPz8gbnVsbDtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlYWROb3RlKGFwcDogQXBwLCBzZXNzaW9uSWQ6IHN0cmluZyk6IFByb21pc2U8Tm90ZSB8IG51bGw+IHtcbiAgY29uc3QgZmlsZSA9IG5vdGVGaWxlKGFwcCwgc2Vzc2lvbklkKTtcbiAgaWYgKCFmaWxlKSByZXR1cm4gbnVsbDtcbiAgY29uc3QgZm0gPSBmcm9udG1hdHRlcihhcHAsIGZpbGUpO1xuICByZXR1cm4geyBwYXRoOiBmaWxlLnBhdGgsIHRpdGxlOiB0ZXh0KGZtPy50aXRsZSksIG9yaWdpbjogdGV4dChmbT8ub3JpZ2luKSB9O1xufVxuXG4vKiogRXZlcnkgZG9jdW1lbnQgdGhpcyB3aW5kb3cgZHJhd3MgaW46IGl0cyBvd24gYW5kIGl0cyBwb3BvdXRzJy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkb2N1bWVudHMoYXBwOiBBcHAsIC4uLm93bjogRG9jdW1lbnRbXSk6IFNldDxEb2N1bWVudD4ge1xuICBjb25zdCBkb2NzID0gbmV3IFNldDxEb2N1bWVudD4ob3duKTtcbiAgYXBwLndvcmtzcGFjZS5pdGVyYXRlQWxsTGVhdmVzKChsZWFmKSA9PiB7XG4gICAgY29uc3QgZG9jID0gbGVhZi52aWV3Py5jb250YWluZXJFbD8ub3duZXJEb2N1bWVudDtcbiAgICBpZiAoZG9jKSBkb2NzLmFkZChkb2MpO1xuICB9KTtcbiAgcmV0dXJuIGRvY3M7XG59XG5cbmV4cG9ydCBjb25zdCBpc0luRnJvbnQgPSAoZG9jczogSXRlcmFibGU8RG9jdW1lbnQ+KTogYm9vbGVhbiA9PiBbLi4uZG9jc10uc29tZSgoZCkgPT4gIWQuaGlkZGVuICYmIGQuaGFzRm9jdXMoKSk7XG5cbi8qKiBUaGUgc2Vzc2lvbidzIHRhYjsgd2l0aCBub25lLCBpdHMgbm90ZSBpbiBhIG5ldyB0YWIuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gb3BlblNlc3Npb24oYXBwOiBBcHAsIHNlc3Npb25JZDogc3RyaW5nLCB0YWJJZDogc3RyaW5nIHwgdW5kZWZpbmVkLCBub3RlUGF0aDogc3RyaW5nIHwgdW5kZWZpbmVkKTogUHJvbWlzZTx2b2lkPiB7XG4gIGxldCB0YWI6IFdvcmtzcGFjZUxlYWYgfCBudWxsID0gbnVsbDtcbiAgYXBwLndvcmtzcGFjZS5pdGVyYXRlQWxsTGVhdmVzKChsZWFmKSA9PiB7XG4gICAgY29uc3Qgc3RhdGUgPSBsZWFmLnZpZXc/LmdldFN0YXRlPy4oKSBhcyB7IHNlc3Npb25JZD86IHVua25vd247IHRhYklkPzogdW5rbm93biB9IHwgdW5kZWZpbmVkO1xuICAgIGlmICghdGFiICYmIHN0YXRlICYmIChzdGF0ZS5zZXNzaW9uSWQgPT09IHNlc3Npb25JZCB8fCAoISF0YWJJZCAmJiBzdGF0ZS50YWJJZCA9PT0gdGFiSWQpKSkgdGFiID0gbGVhZjtcbiAgfSk7XG4gIGlmICh0YWIpIHtcbiAgICBhd2FpdCBhcHAud29ya3NwYWNlLnJldmVhbExlYWYodGFiKTtcbiAgICBhcHAud29ya3NwYWNlLnNldEFjdGl2ZUxlYWYodGFiLCB7IGZvY3VzOiB0cnVlIH0pO1xuICAgIHJldHVybjtcbiAgfVxuICBjb25zdCBmaWxlID0gbm90ZVBhdGggPyBhcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKG5vdGVQYXRoKSA6IG51bGw7XG4gIGlmIChmaWxlIGluc3RhbmNlb2YgVEZpbGUpIGF3YWl0IGFwcC53b3Jrc3BhY2UuZ2V0TGVhZigndGFiJykub3BlbkZpbGUoZmlsZSk7XG59XG4iLCAiLy8gVGhlIHNldHRpbmdzIHRhYjogb25lIHN3aXRjaCwgYW5kIHR3byByb3dzIHRoYXQgb25seSBtYXR0ZXIgd2hpbGUgaXQgaXMgb24uXG5pbXBvcnQgeyBQbHVnaW5TZXR0aW5nVGFiLCB0eXBlIEFwcCB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgRFVSQVRJT05TIH0gZnJvbSAnLi9ydWxlcyc7XG5pbXBvcnQgdHlwZSBEb25lQWxlcnRzUGx1Z2luIGZyb20gJy4vbWFpbic7XG5cbmV4cG9ydCBjbGFzcyBEb25lQWxlcnRzU2V0dGluZ1RhYiBleHRlbmRzIFBsdWdpblNldHRpbmdUYWIge1xuICBjb25zdHJ1Y3RvcihhcHA6IEFwcCwgcHJpdmF0ZSBwbHVnaW46IERvbmVBbGVydHNQbHVnaW4pIHtcbiAgICBzdXBlcihhcHAsIHBsdWdpbik7XG4gIH1cblxuICBkaXNwbGF5KCk6IHZvaWQge1xuICAgIGNvbnN0IHsgcGx1Z2luIH0gPSB0aGlzO1xuICAgIGNvbnN0IGVsID0gdGhpcy5jb250YWluZXJFbDtcbiAgICBlbC5lbXB0eSgpO1xuICAgIGNvbnN0IG1haW4gPSBuZXcgdWkuc2V0dGluZ3Mucm93KGVsKVxuICAgICAgLnNldE5hbWUoJ1RlbGwgbWUgd2hlbiBhIHNlc3Npb24gZmluaXNoZXMnKVxuICAgICAgLnNldERlc2MoJ0Egbm90aWZpY2F0aW9uIG9uIHlvdXIgTWFjLCB3aGlsZSBIZWxlbml0ZSBpcyBub3QgaW4gZnJvbnQuIENsaWNrIGl0IHRvIG9wZW4gdGhlIHNlc3Npb24uJyk7XG4gICAgLy8gU2libGluZ3Mgb2YgdGhlIHN3aXRjaCwgbm90IHdyYXBwZWQsIHNvIHRoZSByb3dzIGtlZXAgdGhlaXIgZGl2aWRlcnMuXG4gICAgY29uc3QgbW9yZTogSFRNTEVsZW1lbnRbXSA9IFtdO1xuICAgIGNvbnN0IHNob3cgPSAob246IGJvb2xlYW4pID0+IG1vcmUuZm9yRWFjaCgocm93KSA9PiByb3cudG9nZ2xlKG9uKSk7XG4gICAgbWFpbi5hZGRUb2dnbGUoKHQpID0+IHtcbiAgICAgIHQudG9nZ2xlRWwuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ1RlbGwgbWUgd2hlbiBhIHNlc3Npb24gZmluaXNoZXMnKTtcbiAgICAgIHQuc2V0VmFsdWUocGx1Z2luLnNldHRpbmdzLmVuYWJsZWQpLm9uQ2hhbmdlKChvbikgPT4ge1xuICAgICAgICBzaG93KG9uKTtcbiAgICAgICAgdm9pZCBwbHVnaW4uY2hhbmdlKHsgZW5hYmxlZDogb24gfSk7XG4gICAgICB9KTtcbiAgICB9KTtcbiAgICBjb25zdCBhZnRlciA9IG5ldyB1aS5zZXR0aW5ncy5yb3coZWwpXG4gICAgICAuc2V0TmFtZSgnT25seSBhZnRlciBpdCB3b3JrZWQgZm9yJylcbiAgICAgIC5zZXREZXNjKCdTaG9ydCBhbnN3ZXJzIGRvIG5vdCBub3RpZnkgeW91LicpXG4gICAgICAuYWRkRHJvcGRvd24oKGQpID0+IHtcbiAgICAgICAgZC5zZWxlY3RFbC5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAnT25seSBhZnRlciBpdCB3b3JrZWQgZm9yJyk7XG4gICAgICAgIGQuYWRkT3B0aW9ucyhEVVJBVElPTlMpLnNldFZhbHVlKFN0cmluZyhwbHVnaW4uc2V0dGluZ3MubWluTWludXRlcykpLm9uQ2hhbmdlKCh2KSA9PiB2b2lkIHBsdWdpbi5jaGFuZ2UoeyBtaW5NaW51dGVzOiBOdW1iZXIodikgfSkpO1xuICAgICAgfSk7XG4gICAgY29uc3QgYWdlbnRzID0gbmV3IHVpLnNldHRpbmdzLnJvdyhlbClcbiAgICAgIC5zZXROYW1lKCdTZXNzaW9ucyBhZ2VudHMgc3RhcnQsIHRvbycpXG4gICAgICAuc2V0RGVzYygnU2NoZWR1bGVkIHJ1bnMgYW5kIG90aGVyIHNlc3Npb25zIHlvdSBkaWQgbm90IHN0YXJ0LiBXb3JrIHF1ZXVlIHRpY2tldHMgYXJlIG5ldmVyIGluY2x1ZGVkLicpXG4gICAgICAuYWRkVG9nZ2xlKCh0KSA9PiB7XG4gICAgICAgIHQudG9nZ2xlRWwuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgJ1Nlc3Npb25zIGFnZW50cyBzdGFydCwgdG9vJyk7XG4gICAgICAgIHQuc2V0VmFsdWUocGx1Z2luLnNldHRpbmdzLmFnZW50cykub25DaGFuZ2UoKG9uKSA9PiB2b2lkIHBsdWdpbi5jaGFuZ2UoeyBhZ2VudHM6IG9uIH0pKTtcbiAgICAgIH0pO1xuICAgIG1vcmUucHVzaChhZnRlci5zZXR0aW5nRWwsIGFnZW50cy5zZXR0aW5nRWwpO1xuICAgIHNob3cocGx1Z2luLnNldHRpbmdzLmVuYWJsZWQpO1xuICB9XG59XG4iLCAiLy8gV2hlbiBhIHNlc3Npb24gZmluaXNoZXMsIGFuZCBob3cgbG9uZyBpdCB3b3JrZWQuIFB1cmU6IHN0YXR1cyBldmVudHMgYW5kIHRoZSB0aW1lIGluLCB0aGUgbmV4dCBzdGF0ZSBvdXQuXG5cbmV4cG9ydCBpbnRlcmZhY2UgU3RhdHVzQ2hhbmdlIHtcbiAgc2Vzc2lvbklkOiBzdHJpbmc7XG4gIHRhYklkPzogc3RyaW5nO1xuICBzdGF0dXM6ICdpZGxlJyB8ICdidXN5JyB8ICd3YWl0aW5nJztcbiAgd2h5OiBzdHJpbmc7XG59XG5cbi8qKiBgd29ya2VkYDogbXMgYmFua2VkIGJlZm9yZSB0aGUgcnVubmluZyBzdHJldGNoLiBgc2luY2VgOiB3aGVuIHRoYXQgc3RyZXRjaCBiZWdhbiwgbnVsbCB3aGlsZSBpdCB3YWl0cyBmb3IgdGhlIHVzZXIuICovXG5leHBvcnQgaW50ZXJmYWNlIFdvcmsgeyB3b3JrZWQ6IG51bWJlcjsgc2luY2U6IG51bWJlciB8IG51bGwgfVxuXG5leHBvcnQgdHlwZSBTZXNzaW9ucyA9IFJlYWRvbmx5TWFwPHN0cmluZywgV29yaz47XG5cbmV4cG9ydCBpbnRlcmZhY2UgU3RlcCB7XG4gIHNlc3Npb25zOiBTZXNzaW9ucztcbiAgLyoqIFNldCB3aGVuIHRoZSBldmVudCBlbmRlZCBhIHR1cm46IGhvdyBsb25nIHRoZSBzZXNzaW9uIGhhcyB3b3JrZWQuIFRoZSB3b3JrIGlzIGtlcHQgdW50aWwgYHNldHRsZWAuICovXG4gIGZpbmlzaGVkPzogbnVtYmVyO1xufVxuXG4vKiogQSBmaW5pc2hlZCB0dXJuLCBhcyBDbGF1ZGUgQ29kZSAoYFN0b3BgKSBhbmQgdGhlIG90aGVyIGFnZW50cycgY2hhdCB2aWV3cyBzYXkgaXQuICovXG5jb25zdCBGSU5JU0hFRCA9IG5ldyBTZXQoWydTdG9wJywgJ2NoYXQgdmlldyddKTtcblxuLyoqIENvbXBhY3RpbmcgaGFwcGVucyBpbiB0aGUgbWlkZGxlIG9mIGEgdHVybiBhbmQgcmVhZHMgYXMgaWRsZTogaXQgZW5kcyBub3RoaW5nLiAqL1xuY29uc3QgTUlEX1RVUk4gPSAnU2Vzc2lvblN0YXJ0KGNvbXBhY3QpJztcblxuY29uc3QgdG90YWwgPSAodzogV29yaywgbm93OiBudW1iZXIpID0+IHcud29ya2VkICsgKHcuc2luY2UgPT09IG51bGwgPyAwIDogbm93IC0gdy5zaW5jZSk7XG5cbmV4cG9ydCBmdW5jdGlvbiBzdGVwKHNlc3Npb25zOiBTZXNzaW9ucywgZTogU3RhdHVzQ2hhbmdlLCBub3c6IG51bWJlcik6IFN0ZXAge1xuICBjb25zdCB3b3JrID0gc2Vzc2lvbnMuZ2V0KGUuc2Vzc2lvbklkKTtcbiAgY29uc3QgbmV4dCA9IG5ldyBNYXAoc2Vzc2lvbnMpO1xuICBpZiAoZS5zdGF0dXMgPT09ICdidXN5Jykge1xuICAgIC8vIEEgc3RyZXRjaCBhbHJlYWR5IHJ1bm5pbmcga2VlcHMgaXRzIHN0YXJ0OiB0aGUgZmlyc3QgYnVzeSBhZnRlciBpZGxlIGlzIHdoYXQgY291bnRzLlxuICAgIGlmICghd29yayB8fCB3b3JrLnNpbmNlID09PSBudWxsKSBuZXh0LnNldChlLnNlc3Npb25JZCwgeyB3b3JrZWQ6IHdvcms/LndvcmtlZCA/PyAwLCBzaW5jZTogbm93IH0pO1xuICB9IGVsc2UgaWYgKGUuc3RhdHVzID09PSAnd2FpdGluZycpIHtcbiAgICBpZiAod29yaykgbmV4dC5zZXQoZS5zZXNzaW9uSWQsIHsgd29ya2VkOiB0b3RhbCh3b3JrLCBub3cpLCBzaW5jZTogbnVsbCB9KTtcbiAgfSBlbHNlIGlmIChlLndoeSAhPT0gTUlEX1RVUk4pIHtcbiAgICAvLyBUaGUgY2xvY2sgcnVucyBvbiB1bnRpbCB0aGUgZmluaXNoIGlzIGNvbmZpcm1lZDogaGVscGVycyBzdGlsbCBhdCB3b3JrIGFyZSB0aGUgc2Vzc2lvbiBzdGlsbCB3b3JraW5nLlxuICAgIGlmIChGSU5JU0hFRC5oYXMoZS53aHkpKSByZXR1cm4geyBzZXNzaW9ucywgLi4uKHdvcmsgPyB7IGZpbmlzaGVkOiB0b3RhbCh3b3JrLCBub3cpIH0gOiB7fSkgfTtcbiAgICBuZXh0LmRlbGV0ZShlLnNlc3Npb25JZCk7XG4gIH1cbiAgcmV0dXJuIHsgc2Vzc2lvbnM6IG5leHQgfTtcbn1cblxuLyoqIFRoZSBmaW5pc2ggd2FzIHJlYWw6IHRoZSBuZXh0IHR1cm4gc3RhcnRzIGZyb20gbm90aGluZy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXR0bGUoc2Vzc2lvbnM6IFNlc3Npb25zLCBzZXNzaW9uSWQ6IHN0cmluZyk6IFNlc3Npb25zIHtcbiAgY29uc3QgbmV4dCA9IG5ldyBNYXAoc2Vzc2lvbnMpO1xuICBuZXh0LmRlbGV0ZShzZXNzaW9uSWQpO1xuICByZXR1cm4gbmV4dDtcbn1cbiIsICIvLyBIb2xkcyBhIGZpbmlzaCBmb3IgdGVuIHNlY29uZHMsIHRoZW4gZGVjaWRlcyB3aGV0aGVyIHRvIHNheSBzby5cbmltcG9ydCB7IHdhbnRlZCwgdHlwZSBOb3RlLCB0eXBlIFNldHRpbmdzIH0gZnJvbSAnLi9ydWxlcyc7XG5pbXBvcnQgeyBzZXR0bGUsIHN0ZXAsIHR5cGUgU2Vzc2lvbnMsIHR5cGUgU3RhdHVzQ2hhbmdlIH0gZnJvbSAnLi90cmFja2VyJztcblxuZXhwb3J0IGNvbnN0IFdBSVRfTVMgPSAxMF8wMDA7XG5cbmV4cG9ydCBpbnRlcmZhY2UgSGVscGVyIHsgc2Vzc2lvbklkOiBzdHJpbmc7IHN0YXR1czogc3RyaW5nIH1cblxuZXhwb3J0IGludGVyZmFjZSBXYXRjaGVyRGVwcyB7XG4gIG5vdygpOiBudW1iZXI7XG4gIC8qKiBSdW5zIGBydW5gIGFmdGVyIGBtc2A7IHRoZSByZXN1bHQgY2FuY2VscyBpdC4gKi9cbiAgbGF0ZXIocnVuOiAoKSA9PiB2b2lkLCBtczogbnVtYmVyKTogKCkgPT4gdm9pZDtcbiAgaGVscGVycygpOiBQcm9taXNlPHJlYWRvbmx5IEhlbHBlcltdPjtcbiAgaW5Gcm9udCgpOiBib29sZWFuO1xuICBzZXR0aW5ncygpOiBTZXR0aW5ncztcbiAgLyoqIFRoZSBzZXNzaW9uJ3Mgbm90ZSwgcmVhZCB3aGVuIGFza2VkOiBpdCBjYW4gYmUgd3JpdHRlbiBhIG1vbWVudCBhZnRlciB0aGUgc2Vzc2lvbiBzdGFydHMuICovXG4gIG5vdGUoc2Vzc2lvbklkOiBzdHJpbmcpOiBQcm9taXNlPE5vdGUgfCBudWxsPjtcbiAgbm90aWZ5KGNoYW5nZTogU3RhdHVzQ2hhbmdlLCBub3RlOiBOb3RlIHwgbnVsbCwgd29ya2VkOiBudW1iZXIpOiB2b2lkO1xufVxuXG5leHBvcnQgY2xhc3MgV2F0Y2hlciB7XG4gIHByaXZhdGUgc2Vzc2lvbnM6IFNlc3Npb25zID0gbmV3IE1hcCgpO1xuICAvKiogRmluaXNoZXMgd2FpdGluZyBvdXQgdGhlaXIgdGVuIHNlY29uZHMsIGJ5IHNlc3Npb246IGFueSBsYXRlciBldmVudCBvZiB0aGUgc2Vzc2lvbiBjYW5jZWxzIGl0cyBvd24uICovXG4gIHByaXZhdGUgcGVuZGluZyA9IG5ldyBNYXA8c3RyaW5nLCB7IGNhbmNlbDogKCkgPT4gdm9pZCB9PigpO1xuXG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgZGVwczogV2F0Y2hlckRlcHMpIHt9XG5cbiAgc3RhdHVzKGNoYW5nZTogU3RhdHVzQ2hhbmdlKTogdm9pZCB7XG4gICAgY29uc3QgeyBzZXNzaW9ucywgZmluaXNoZWQgfSA9IHN0ZXAodGhpcy5zZXNzaW9ucywgY2hhbmdlLCB0aGlzLmRlcHMubm93KCkpO1xuICAgIHRoaXMuc2Vzc2lvbnMgPSBzZXNzaW9ucztcbiAgICB0aGlzLmRyb3AoY2hhbmdlLnNlc3Npb25JZCk7XG4gICAgaWYgKGZpbmlzaGVkID09PSB1bmRlZmluZWQpIHJldHVybjtcbiAgICBjb25zdCBoZWxkID0geyBjYW5jZWw6ICgpID0+IHt9IH07XG4gICAgdGhpcy5wZW5kaW5nLnNldChjaGFuZ2Uuc2Vzc2lvbklkLCBoZWxkKTtcbiAgICBoZWxkLmNhbmNlbCA9IHRoaXMuZGVwcy5sYXRlcigoKSA9PiB2b2lkIHRoaXMuY29uZmlybShjaGFuZ2UsIGZpbmlzaGVkLCBoZWxkKSwgV0FJVF9NUyk7XG4gIH1cblxuICBzdG9wKCk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgaWQgb2YgWy4uLnRoaXMucGVuZGluZy5rZXlzKCldKSB0aGlzLmRyb3AoaWQpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcm9wKHNlc3Npb25JZDogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5wZW5kaW5nLmdldChzZXNzaW9uSWQpPy5jYW5jZWwoKTtcbiAgICB0aGlzLnBlbmRpbmcuZGVsZXRlKHNlc3Npb25JZCk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGNvbmZpcm0oY2hhbmdlOiBTdGF0dXNDaGFuZ2UsIHdvcmtlZDogbnVtYmVyLCBoZWxkOiBvYmplY3QpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBpZCA9IGNoYW5nZS5zZXNzaW9uSWQ7XG4gICAgY29uc3QgY3VycmVudCA9ICgpID0+IHRoaXMucGVuZGluZy5nZXQoaWQpID09PSBoZWxkO1xuICAgIGNvbnN0IGhlbHBlcnMgPSBhd2FpdCB0aGlzLmRlcHMuaGVscGVycygpLmNhdGNoKCgpID0+IFtdKTtcbiAgICBpZiAoIWN1cnJlbnQoKSkgcmV0dXJuO1xuICAgIC8vIE5vdCBvdmVyOiB0aGUgc2Vzc2lvbiBnb2VzIG9uIHdoZW4gaXRzIGhlbHBlcnMgcmVwb3J0IGJhY2ssIGFuZCBzYXlzIHNvIHdpdGggYW5vdGhlciBmaW5pc2guXG4gICAgaWYgKGhlbHBlcnMuc29tZSgoaCkgPT4gaC5zZXNzaW9uSWQgPT09IGlkICYmIGguc3RhdHVzID09PSAncnVubmluZycpKSByZXR1cm4gdm9pZCB0aGlzLnBlbmRpbmcuZGVsZXRlKGlkKTtcbiAgICBjb25zdCBzZXR0aW5ncyA9IHRoaXMuZGVwcy5zZXR0aW5ncygpO1xuICAgIGNvbnN0IG5vdGUgPSBhd2FpdCB0aGlzLmRlcHMubm90ZShpZCkuY2F0Y2goKCkgPT4gbnVsbCk7XG4gICAgaWYgKCFjdXJyZW50KCkpIHJldHVybjtcbiAgICB0aGlzLnBlbmRpbmcuZGVsZXRlKGlkKTtcbiAgICB0aGlzLnNlc3Npb25zID0gc2V0dGxlKHRoaXMuc2Vzc2lvbnMsIGlkKTtcbiAgICBpZiAod2FudGVkKHNldHRpbmdzLCBub3RlLCB3b3JrZWQpICYmICF0aGlzLmRlcHMuaW5Gcm9udCgpKSB0aGlzLmRlcHMubm90aWZ5KGNoYW5nZSwgbm90ZSwgd29ya2VkKTtcbiAgfVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQ0EsSUFBQUEsbUJBQXVCO0FBQ3ZCLElBQUFDLG1CQUFtQjs7O0FDWW5CLElBQU0sT0FBTyxDQUFDLFFBQWtCLEtBQXlDO0FBR2xFLFNBQVMsUUFBUSxLQUE0QjtBQUNsRCxRQUFNLFFBQVEsS0FBSyxHQUFHLEdBQUc7QUFDekIsU0FBTyxPQUFPLE9BQU8sYUFBYSxhQUFjLFFBQWtCO0FBQ3BFO0FBRU8sU0FBUyxTQUFTLEtBQXNFO0FBQzdGLFFBQU0sU0FBUyxLQUFLLEdBQUcsR0FBRyxLQUFLO0FBQy9CLFNBQU8sT0FBTyxXQUFXLGFBQWEsU0FBUztBQUNqRDtBQUVBLGVBQXNCLFVBQVUsT0FBMEM7QUFDeEUsUUFBTSxPQUFPLE1BQU0sTUFBTSxZQUFZO0FBQ3JDLFNBQU8sTUFBTSxRQUFRLElBQUksSUFBSSxPQUFPLENBQUM7QUFDdkM7QUFHTyxTQUFTLFVBQVUsTUFBcUIsT0FBZ0U7QUFDN0csTUFBSSxLQUFLLEVBQUcsUUFBTyxNQUFNO0FBQUEsRUFBQztBQUMxQixNQUFJLFFBQVE7QUFDWixRQUFNLE9BQU8sTUFBTSxNQUFNO0FBQ3ZCLFFBQUksS0FBSyxLQUFLLEVBQUUsU0FBUyxHQUFJLE1BQUs7QUFBQSxFQUNwQyxHQUFHLEdBQUk7QUFDUCxTQUFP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
