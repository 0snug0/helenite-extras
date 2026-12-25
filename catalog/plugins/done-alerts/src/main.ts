// Tell me when done: a system notification when a session you started finishes and Helenite is not in front.
import { Plugin } from 'obsidian';
import { ui } from 'helenite';
import { agentOf, helpersOf, notifyOf, whenThere, type Agent } from './host';
import { message, readSettings, type Settings } from './rules';
import { documents, isInFront, openSession, readNote } from './sessions';
import { DoneAlertsSettingTab } from './settings';
import { Watcher } from './watcher';

export default class DoneAlertsPlugin extends Plugin {
  settings: Settings = readSettings(null);

  async onload(): Promise<void> {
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
      },
    );
    this.register(() => { unloaded = true; stop(); });
  }

  private watch(agent: Agent): void {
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
      },
    });
    const off = agent.onStatus((e) => watcher.status(e));
    this.register(() => { off(); watcher.stop(); });
  }

  async onExternalSettingsChange(): Promise<void> {
    this.settings = readSettings(await this.loadData());
  }

  async change(patch: Partial<Settings>): Promise<void> {
    this.settings = { ...this.settings, ...patch };
    try {
      await this.saveData(this.settings);
    } catch (e) {
      ui.notice(`Could not save the setting: ${e instanceof Error ? e.message : String(e)}`, { kind: 'error' });
    }
  }
}
