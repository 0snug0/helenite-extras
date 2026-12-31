// Deploy: puts an app or a site of this project online with the user's own cloud provider.
import { FileSystemAdapter, getIcon, Plugin, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { cloudflareDb } from './db/cloudflare';
import { Databases } from './db/databases';
import { appDatabase } from './db/helenite';
import { supabaseDb } from './db/supabase';
import { Deploys, type Secret } from './deploys';
import type { Look, Problem } from './domains';
import { askReplace, askRemoveDomain } from './view/domain-dialogs';
import { openDeploy, parseEmails, VIEW_DEPLOY } from './nav';
import { providers } from './providers';
import { supabase } from './providers/supabase';
import { holds, notOurs, waitsForTakeOver } from './providers/cloudflare-made';
import type { Online } from './providers/types';
import { runFix, type RunFix } from './run-fix';
import { appServices, type Services } from './services';
import type { Brought } from './sync';
import { DeployView, type ViewHost } from './view/view';

/** Lucide's shapes for icon names, as a page's kit takes them: [tag, attributes] pairs. */
function shapes(names: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const name of names) {
    const svg = getIcon(name);
    if (svg?.childElementCount) out[name] = Array.from(svg.children, (c) => [c.tagName.toLowerCase(), Object.fromEntries(Array.from(c.attributes, (a) => [a.name, a.value]))]);
  }
  return out;
}

export default class DeployPlugin extends Plugin implements ViewHost {
  deploys: Deploys | null = null;
  databases: Databases | null = null;
  broken = '';
  readonly trouble = new Map<string, string>();
  private services: Services = appServices(this.app);

  async onload(): Promise<void> {
    this.start();
    this.registerView(VIEW_DEPLOY, (leaf: WorkspaceLeaf) => new DeployView(leaf, this));
    this.addCommand({ id: 'open', name: 'Show', icon: 'cloud-upload', callback: () => void openDeploy(this.app, { screen: 'online' }) });
    this.addCommand({ id: 'open-right', name: 'Show in right sidebar', icon: 'cloud-upload', callback: () => void openDeploy(this.app, { screen: 'online' }, true) });
    this.addCommand({ id: 'put-online', name: 'Put online', icon: 'plus', callback: () => void openDeploy(this.app, { screen: 'new' }) });
    this.addCommand({ id: 'databases', name: 'Show databases', icon: 'database', callback: () => void openDeploy(this.app, { screen: 'databases' }) });
    this.app.workspace.onLayoutReady(() => void this.bringAllBack());
  }

  private start(): void {
    const { adapter, configDir } = this.app.vault as typeof this.app.vault & { configDir: string };
    const root = adapter instanceof FileSystemAdapter ? adapter.getBasePath() : ((adapter as any).basePath ?? '');
    try {
      this.deploys = new Deploys({ root, configDir, providers: providers(this.services), icons: shapes, flush: () => this.flush(), changed: () => this.changed() });
      this.databases = new Databases({
        root, hosts: [cloudflareDb, supabaseDb(supabase(this.services), this.services)], state: this.deploys.state, database: appDatabase, sleep: this.services.sleep,
        changed: (now) => this.eachView((v) => v.databaseChanged(now === 'moving')),
      });
      this.broken = '';
    } catch (e) {
      this.deploys = this.databases = null;
      this.broken = (e as Error).message;
    }
  }

  /** What is typed in an open note is saved a moment later: save it now, so it is seen and not written over. */
  private async flush(): Promise<void> {
    for (const leaf of this.app.workspace.getLeavesOfType('markdown')) await (leaf.view as { save?(): Promise<void> }).save?.();
  }

  private changed(): void {
    this.eachView((v) => v.changed());
  }
  private eachView(run: (v: DeployView) => void): void {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_DEPLOY)) if (leaf.view instanceof DeployView) run(leaf.view);
  }

  openUrl(url: string): void {
    window.open(url);
  }
  copy(text: string): void {
    void navigator.clipboard.writeText(text).then(() => ui.notice('Copied'));
  }

  openSettings(): void {
    const { setting } = this.app as unknown as { setting?: { open(): void; openTabById(id: string): void } };
    setting?.open();
    setting?.openTabById('plugins');
  }

  async connect(type: string, name: string): Promise<boolean> {
    const accounts = (this.app as unknown as { accounts: { connect(type: string, el: HTMLElement, o: object): { cleanup?(): void } } }).accounts;
    const have = (await this.services.accounts.list(type)) ?? [];
    const saved = await ui.dialog<true>(this.app, {
      title: have.length ? `Change the ${name} token` : `Add a ${name} token`,
      cancel: false,
      render: (body, ctx) => {
        try {
          const { cleanup } = accounts.connect(type, body, { ...(have.length === 1 ? { accountId: have[0]!.id } : {}), onSaved: () => ctx.close(true) });
          return () => cleanup?.();
        } catch (e) {
          ui.notice((e as Error).message, { kind: 'error' });
          queueMicrotask(() => ctx.close(null));
        }
      },
    });
    return saved === true;
  }

  async refresh(): Promise<void> {
    if (!this.deploys) this.start();
    this.changed();
    await this.bringAllBack();
  }

  private async bringAllBack(): Promise<void> {
    for (const o of this.deploys?.state.all() ?? []) if (((o.source.kind === 'app' && o.access) || (o.source.kind === 'server' && o.todo)) && !this.deploys!.busy.has(o.id)) await this.bringBack(o, true);
  }

  async bringBack(o: Online, quiet = false): Promise<void> {
    try {
      const got = await this.deploys!.bringBack(o);
      if (got.failed[0]) this.trouble.set(o.id, `${got.failed[0].path}: ${got.failed[0].why}`);
      else this.trouble.delete(o.id);
      this.tell(o, got, quiet);
    } catch (e) {
      // A server has no notes: a failed look says nothing about them.
      if (o.source.kind === 'app') this.trouble.set(o.id, (e as Error).message);
    }
    this.changed();
  }

  /** Says which notes changed here. */
  private tell(o: Online, got: Brought, quiet = false): void {
    const n = got.written.length;
    const parts = [
      ...(n ? [`${n === 1 ? `${got.written[0]} was` : `${n} notes were`} brought back.`] : []),
      ...got.beside.map((b) => `${b.path} changed here too: the online version is saved as ${b.saved}.`),
    ];
    if (parts.length) ui.notice(`${o.source.name}: ${parts.join(' ')}`);
    else if (!quiet) ui.notice(`${o.source.name}: nothing changed online.`);
  }

  async update(o: Online): Promise<void> {
    // The row and the line above the list say why.
    await this.send(o).catch(() => {});
  }

  private async send(o: Online, heard?: (text: string) => void): Promise<void> {
    try {
      const got = await this.deploys!.update(o, heard);
      this.trouble.delete(o.id);
      this.tell(o, got, true);
    } finally {
      this.changed();
    }
  }

  /** Helenite's work queue asks this when a command on a ticket failed (docs/dev/plugins.md). */
  async runFix(output: string): Promise<RunFix | null> {
    return this.deploys && runFix(output, { deploys: this.deploys, update: (o, heard) => this.send(o, heard), open: (state) => openDeploy(this.app, state) });
  }

  async choosePeople(o: Online): Promise<void> {
    const me = o.account.toLowerCase();
    const others = (o.people ?? []).filter((p) => p !== me);
    await ui.form(this.app, {
      title: `Who can open ${o.source.name}`,
      message: `${this.deploys!.provider(o.provider).form.signIn}. ${o.account} can always open it. Leave this empty for only you.`,
      fields: [{ id: 'emails', kind: 'text', label: 'Their emails, separated by commas', value: others.join(', ') }],
      action: 'Save',
      onSubmit: (v) => this.deploys!.setPeople(o, [me, ...parseEmails(String(v.emails ?? '')).filter((e) => e !== me)]),
    });
  }

  async changeSecret(o: Online, secret: Secret): Promise<boolean> {
    let value = '';
    const saved = await ui.dialog<true>(this.app, {
      title: `${secret.set ? 'Change' : 'Set'} ${secret.name}`,
      render: (body, ctx) => {
        const f = ui.field(body, { label: secret.set ? 'New value' : 'Value', hint: secret.description, fill: true });
        ui.textInput(f.control, { secret: true, onInput: (v) => ((value = v), ctx.setError(null)), onEnter: () => ctx.button('save')?.el.click() });
      },
      actions: [{ id: 'save', text: 'Save', variant: 'primary', onClick: async (ctx) => {
        await this.deploys!.setSecret(o, secret.name, value.trim());
        ctx.close(true);
      } }],
    });
    return saved === true;
  }

  clearSecret(o: Online, secret: Secret): Promise<boolean> {
    return ui.confirm(this.app, {
      title: `Clear ${secret.name}?`,
      message: `${o.source.name} stops having it at once.`,
      action: 'Clear',
      danger: true,
      onConfirm: () => this.deploys!.setSecret(o, secret.name, null),
    });
  }

  confirmReplace(o: Online, look: Look): Promise<boolean> {
    return askReplace(this.app, o, look);
  }
  removeDomain(o: Online): Promise<Problem | null> {
    return askRemoveDomain(this.app, this.deploys!.domains, o);
  }

  /** An app with its own Worker: its data always stays, and a Worker this plugin never replaced does too. */
  private async removeWorker(o: Online): Promise<void> {
    const provider = this.deploys!.provider(o.provider, o.source.kind);
    const left = notOurs(o) ? holds(o).filter((h) => h.made).map((h) => `the ${h.what} ${h.name}`) : provider.leaves(o);
    const stay = left.length ? ` In ${provider.name}, ${new Intl.ListFormat('en').format(left)} stay${left.length === 1 ? 's' : ''}, with everything in ${left.length === 1 ? 'it' : 'them'}.` : '';
    await ui.confirm(this.app, {
      title: notOurs(o) ? `Take ${o.source.name} off this list?` : `Take ${o.source.name} offline?`,
      message: waitsForTakeOver(o)
        ? `Putting ${o.id} online was never completed. It stays online as it is.${stay}`
        : notOurs(o)
          ? `Deploy has not put it online.${stay}`
          : `The Worker ${o.id} and its secrets are deleted. ${o.url ? `${o.domain ? `${o.url} and https://${o.domain.host} stop` : `${o.url} stops`} working for good, and so does everything that uses ${o.domain ? 'them' : 'it'}.` : 'Everything that uses it stops working.'} The app in this project stays.${stay}`,
      action: 'Remove',
      danger: !notOurs(o),
      onConfirm: async () => {
        await this.deploys!.remove(o);
        this.trouble.delete(o.id);
      },
    });
  }

  async remove(o: Online): Promise<void> {
    if (o.source.kind === 'worker') return this.removeWorker(o);
    const provider = this.deploys!.provider(o.provider);
    const stays = provider.leaves(o);
    const isApp = o.source.kind === 'app';
    await ui.confirm(this.app, {
      title: `Take ${o.source.name} offline?`,
      message: `${isApp ? 'Notes changed online are brought back first. Then the' : 'The'} ${o.source.kind === 'server' ? 'service, its images and its source files' : isApp ? 'pages, the online notes and the saved data' : 'pages'} are deleted${o.url ? `, and ${o.url} stops working for good` : ''}. The ${o.source.kind === 'server' ? 'folder' : 'app'} in this project stays.${stays.length ? ` In ${provider.leavesIn ?? provider.name}, ${new Intl.ListFormat('en').format(stays)} stay${stays.length === 1 ? 's' : ''}.` : ''}`,
      action: 'Remove',
      danger: true,
      onConfirm: async () => {
        const got = await this.deploys!.remove(o);
        this.trouble.delete(o.id);
        this.tell(o, got, true);
        if (got.data) ui.notice(`${o.source.name}: data saved online is kept in ${got.data}.`);
      },
    });
  }
}
