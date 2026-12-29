// Bases: tables and boards over the notes of a project (.base) or over a Cloudflare database of the user's own (.table).
import { Plugin, TFile, TFolder, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { newBase, newTable } from './file/base-file';
import { online, type Online } from './online';
import { D1Store } from './store/d1';
import { NoteStore } from './store/notes';
import { readFilter } from './file/filter';
import { ACCOUNT_TYPE } from './token';
import { askNewBase, freePath, type NewBase } from './view/new-base';
import { BaseViewPane, VIEW_TYPE } from './view/view';

/** Columns a new base over notes starts with, besides the name. */
const FIRST_COLUMNS = 4;

export default class BasesPlugin extends Plugin {
  online!: Online;

  onload(): void {
    this.online = online(this.app);
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new BaseViewPane(leaf, this));
    this.registerExtensions(['base', 'table'], VIEW_TYPE);
    this.addCommand({ id: 'new', name: 'New base', icon: 'table-2', callback: () => this.newBase() });
    this.addCommand({
      id: 'open-right',
      name: 'Open this base in the right sidebar',
      icon: 'panel-right',
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || !['base', 'table'].includes(file.extension)) return false;
        if (!checking) void this.openRight(file);
        return true;
      },
    });
    this.registerEvent(this.app.workspace.on('file-menu', (menu, file) => {
      if (!(file instanceof TFolder)) return;
      menu.addItem((item) => item.setTitle('New base').setIcon('table-2').setSection('action-primary').onClick(() => this.newBase(file)));
    }));
  }

  private async openRight(file: TFile): Promise<void> {
    const leaf = this.app.workspace.getRightLeaf(false);
    if (!leaf) return;
    await leaf.openFile(file);
    await this.app.workspace.revealLeaf(leaf);
  }

  newBase(folder?: TFolder): void {
    const where = folder ?? this.app.workspace.getActiveFile()?.parent ?? this.app.vault.getRoot();
    // From a folder's menu a base over notes is about that folder; from the command it is about the project.
    void askNewBase(this.app, folder ?? null, (b) => this.create(b, where, folder ?? null));
  }

  private async create(b: NewBase, where: TFolder, about: TFolder | null): Promise<boolean> {
    if (b.kind === 'notes') {
      const path = about && !about.isRoot() ? about.path : '';
      const notes = new NoteStore(this.app, { filters: [readFilter(path ? `file.inFolder(${JSON.stringify(path)})` : undefined)], columns: () => [] });
      return this.open(await this.app.vault.create(freePath(this.app, where.path, b.name, 'base'), newBase(path, notes.propertyNames().slice(0, FIRST_COLUMNS))));
    }
    const account = await this.cloudflareAccount();
    if (!account) return false;
    const cloud = await this.online.cloud(account);
    if (typeof cloud === 'string') throw new Error('The Cloudflare token could not be used. Try again.');
    const made = newTable(account);
    // The table first: a file for rows that could not be made would be of no use.
    await new D1Store(cloud, { table: made.table, columns: () => made.columns }).create();
    return this.open(await this.app.vault.create(freePath(this.app, where.path, b.name, 'table'), made.source));
  }

  /** The Cloudflare account for a new online base: the one there is, the one picked, or a new one. */
  private async cloudflareAccount(): Promise<string | null> {
    let all = await this.online.accounts();
    if (!all) throw new Error('An online base needs the Bases plugin on for all projects: Settings, Community plugins.');
    if (!all.length) {
      if (!(await this.connect())) return null;
      all = (await this.online.accounts()) ?? [];
    }
    if (all.length < 2) return all[0]?.identity ?? null;
    return ui.choose(this.app, { title: 'Which Cloudflare account?', options: all.map((a) => ({ value: a.identity, text: a.label, icon: 'cloud' })) });
  }

  private async open(file: TFile): Promise<boolean> {
    await this.app.workspace.getLeaf('tab').openFile(file);
    return true;
  }

  /** Helenite's own form for the token (accounts.ts draws it): a new one for this Cloudflare account, or one more. */
  async connect(cloudflareAccount?: string): Promise<boolean> {
    const accounts = (this.app as any).accounts as { connect(type: string, el: HTMLElement, o: object): { cleanup?(): void } };
    const have = ((await this.online.accounts()) ?? []).find((a) => a.identity === cloudflareAccount);
    return (await ui.dialog<true>(this.app, {
      title: have ? 'Change the Cloudflare token' : 'Add a Cloudflare token',
      cancel: 'Cancel',
      render: (body, ctx) => {
        try {
          const { cleanup } = accounts.connect(ACCOUNT_TYPE, body, { ...(have ? { accountId: have.id } : {}), onSaved: () => ctx.close(true) });
          return () => cleanup?.();
        } catch (e) {
          ui.notice((e as Error).message, { kind: 'error' });
          queueMicrotask(() => ctx.close(null));
        }
      },
    })) === true;
  }

  openPluginSettings(): void {
    const setting = (this.app as any).setting;
    setting?.open();
    setting?.openTabById('plugins');
  }
}
