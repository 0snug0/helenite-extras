// The `helenite` module when the plugin runs in Helenite; in Obsidian it is missing and Obsidian's own UI is used.
import { Modal, Notice, Setting, type App } from 'obsidian';

export type Helenite = typeof import('helenite');

export const hel: Helenite | undefined = (() => {
  try {
    return require('helenite') as Helenite;
  } catch {
    return undefined;
  }
})();

export interface Progress {
  setText(text: string): void;
  hide(): void;
}

export function notify(text: string, kind: 'info' | 'success' | 'error' = 'info', timeoutMs?: number): Progress {
  if (hel) return hel.ui.notice(text, { kind, ...(timeoutMs === undefined ? {} : { timeoutMs }) });
  // hel-ignore control: Obsidian has no helenite module; its Notice is the fallback
  const n = new Notice(text, timeoutMs);
  return { setText: (t) => n.setMessage(t), hide: () => n.hide() };
}

export function confirm(app: App, o: { title: string; message: string; action: string; danger?: boolean }): Promise<boolean> {
  if (hel) return hel.ui.confirm(app, o);
  return new Promise((resolve) => {
    let answer = false;
    const modal = new Modal(app);
    modal.titleEl.setText(o.title);
    modal.contentEl.createEl('p', { text: o.message });
    new Setting(modal.contentEl)
      .addButton((b) => b.setButtonText('Cancel').onClick(() => modal.close()))
      .addButton((b) => {
        b.setButtonText(o.action).onClick(() => {
          answer = true;
          modal.close();
        });
        if (o.danger) b.setWarning();
        else b.setCta();
      });
    modal.onClose = () => resolve(answer);
    modal.open();
  });
}

/** A settings section: Helenite's part, or an Obsidian heading row. */
export function section(parent: HTMLElement, heading: string, desc?: string): HTMLElement {
  if (hel) return hel.ui.settings.section(parent, heading, desc ? { desc } : undefined);
  const row = new Setting(parent).setName(heading).setHeading();
  if (desc) row.setDesc(desc);
  return parent;
}
