// The Deploy view: what is online, the providers, and the form that puts something online.
import { ItemView, type App, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import type { Deploys, Secret } from '../deploys';
import type { Look, Problem } from '../domains';
import { parseState, VIEW_DEPLOY, type DeployState } from '../nav';
import type { Online } from '../providers/types';
import type { Databases } from '../db/databases';
import { drawAgents } from './agents';
import { drawCheck } from './check';
import { drawDatabases } from './databases';
import { DomainScreen } from './domain';
import { FormScreen } from './form';
import { drawMoveCheck } from './move-check';
import { MoveForm } from './move-form';
import { drawMoving } from './moving';
import { drawOnline } from './online';
import { drawPeople, letIn } from './people';
import { drawProviders } from './providers';
import { drawSecrets } from './secrets';
import { drawSignIn } from './sign-in';
import { drawUsage } from './usage';

/** The pages with a tab. In a compact pane there is no room for four, so they are one dropdown. */
const PAGES = [{ id: 'online', text: 'Online' }, { id: 'databases', text: 'Databases' }, { id: 'providers', text: 'Providers' }, { id: 'sign-in', text: 'Sign-in' }] as const;

export interface ViewHost {
  readonly deploys: Deploys | null;
  readonly databases: Databases | null;
  /** Why the list of what is online cannot be read. */
  readonly broken: string;
  /** Why notes could not be brought back, by id. */
  readonly trouble: Map<string, string>;
  openUrl(url: string): void;
  copy(text: string): void;
  /** The page of Settings where plugins are turned on. */
  openSettings(): void;
  /** The form that adds an account of this type, or changes the only one. True when it was saved. */
  connect(type: string, name: string): Promise<boolean>;
  update(o: Online): Promise<void>;
  bringBack(o: Online): Promise<void>;
  choosePeople(o: Online): Promise<void>;
  remove(o: Online): Promise<void>;
  /** Each asks, saves for all projects, then gives it to this project's apps. True when it was saved. */
  addPerson(): Promise<boolean>;
  dropPerson(person: string): Promise<boolean>;
  changeClient(): Promise<boolean>;
  /** Gives the apps that are behind what changed in Sign-in. */
  applySignIn(): Promise<void>;
  /** Opens it as a stranger again. */
  checkDoor(o: Online): Promise<void>;
  /** Asks for the new value, or whether to clear it. True when it was done. */
  changeSecret(o: Online, secret: Secret): Promise<boolean>;
  clearSecret(o: Online, secret: Secret): Promise<boolean>;
  /** Asks once more before what is at an address is replaced. */
  confirmReplace(o: Online, look: Look): Promise<boolean>;
  /** Asks, then takes the address off. Gives why it could not, when a page in Cloudflare helps. */
  removeDomain(o: Online): Promise<Problem | null>;
  refresh(): Promise<void>;
}

/** What each screen is drawn with. */
export interface Screen {
  host: ViewHost;
  deploys: Deploys;
  databases: Databases;
  app: App;
  compact: boolean;
  go(state: DeployState): void;
  redraw(): void;
  /** Runs once per visit to a screen, and redraws when it is there. */
  load<T>(key: string, get: () => Promise<T>): Loaded<T>;
  /** Whether this visit to the screen is still going on. */
  here(): boolean;
  /** Forgets what `load` got, to ask again. */
  forget(key?: string): void;
}
export type Loaded<T> = { state: 'loading' } | { state: 'ready'; value: T } | { state: 'failed'; error: string };

export class DeployView extends ItemView {
  private state: DeployState = { screen: 'online' };
  private loaded = new Map<string, Loaded<unknown>>();
  /** What was there before a reload, shown until the new one is. */
  private stale = new Map<string, Loaded<unknown>>();
  private form = new FormScreen();
  private moveForm = new MoveForm();
  private domain = new DomainScreen();
  private visit = 0;
  private watch: ReturnType<typeof ui.watchPane> | null = null;
  private body: HTMLElement | null = null;
  private scrolls = new Map<string, number>();

  constructor(leaf: WorkspaceLeaf, private host: ViewHost) {
    super(leaf);
  }

  getViewType(): string { return VIEW_DEPLOY; }
  getDisplayText(): string { return 'Deploy'; }
  getIcon(): string { return 'cloud-upload'; }
  getState(): Record<string, unknown> {
    // What is picked in the form now, so Back finds that and not what it was opened with.
    return this.state.screen === 'new' && this.form.draft.folder ? { screen: 'new', folder: this.form.draft.folder } : { ...this.state };
  }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    this.keepScroll();
    this.state = parseState(state);
    if (this.state.screen === 'check') this.form.draft = { ...this.state.draft };
    const { folder } = this.state.screen === 'new' ? this.state : {};
    if (folder && this.host.deploys?.sources().some((x) => x.folder === folder)) this.form.choose(folder);
    if (this.state.screen === 'move' && this.state.move) this.moveForm.draft = { ...this.state.move };
    this.visit++;
    this.domain.stop();
    this.loaded.clear();
    this.stale.clear();
    result.history = true;
    await super.setState(state, result);
    this.draw();
    if (this.state.screen === 'online' || this.state.screen === 'usage') void this.host.deploys?.usage.refresh();
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('deploy-view');
    this.watch = ui.watchPane(this.contentEl, () => this.draw());
    this.draw();
  }
  onResize(): void { this.watch?.refresh(); }
  async onClose(): Promise<void> {
    this.visit++;
    this.domain.stop();
    this.watch?.stop();
    this.watch = null;
  }

  /** Something changed in the plugin. A form being filled in is left alone. */
  changed(): void {
    if (['online', 'sign-in', 'usage'].includes(this.state.screen) || (this.state.screen === 'domain' && !this.domain.typing)) this.draw();
  }
  /** The same for a database. `moving`: only how far a move is. */
  databaseChanged(moving: boolean): void {
    if (!['databases', 'moving', 'db-people'].includes(this.state.screen)) return;
    if (!moving) {
      this.stale = new Map(this.loaded);
      this.loaded.clear();
    }
    this.draw();
  }

  /** What stands where the tabs do on every other screen. */
  private title(): string {
    const { deploys, databases } = this.host;
    const { state } = this;
    const app = 'app' in state ? (databases?.apps().find((a) => a.id === state.app)?.name ?? state.app) : '';
    switch (state.screen) {
      case 'secrets': return `${deploys?.state.get(state.id)?.source.name ?? 'App'}: secrets`;
      case 'domain': return `${deploys?.state.get(state.id)?.source.name ?? 'App'}: your own domain`;
      case 'usage': return `${deploys?.usage.account(state.account)?.provider ?? 'Provider'}: use today`;
      case 'agents': return deploys?.providers.find((p) => p.id === state.provider)?.agents?.title ?? 'Agents';
      case 'new': return 'Put online';
      case 'move': return 'Move database';
      case 'moving': {
        const to = databases?.moves.get(state.app)?.draft.to ?? databases?.unfinished(state.app)?.to;
        return `${databases?.moves.get(state.app)?.move.state === 'done' ? 'Moved' : 'Moving'} ${app}${to ? ` to ${to === 'here' ? 'this Mac' : databases!.host(to).name}` : ''}`;
      }
      case 'db-people': return `${app}: who can use it`;
      default: return 'Check';
    }
  }

  private keepScroll(): void {
    if (this.body) this.scrolls.set(this.state.screen, this.body.scrollTop);
  }

  private once<T>(key: string, get: () => Promise<T>): Loaded<T> {
    const have = this.loaded.get(key);
    const old = this.stale.get(key) as Loaded<T> | undefined;
    if (have) return have.state === 'loading' && old ? old : (have as Loaded<T>);
    const waiting: Loaded<T> = { state: 'loading' };
    this.loaded.set(key, waiting);
    const done = (l: Loaded<T>) => {
      if (this.loaded.get(key) !== waiting) return; // Asked again since, or another screen.
      this.loaded.set(key, l);
      this.stale.delete(key);
      this.draw();
    };
    get().then((value) => done({ state: 'ready', value }), (e) => done({ state: 'failed', error: (e as Error).message }));
    return old ?? waiting;
  }

  private draw(): void {
    if (!this.watch) return;
    this.keepScroll();
    const el = this.contentEl;
    const focused = (el.ownerDocument.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-deploy-focus]')?.dataset.deployFocus;
    el.empty();
    const { deploys, databases } = this.host;
    const state = this.state;
    const { screen } = state;
    const go = (next: DeployState) => void this.leaf.setViewState({ type: VIEW_DEPLOY, active: true, state: { ...next } });
    const forget = (key?: string) => (key ? this.loaded.delete(key) : this.loaded.clear());
    const compact = this.watch.pane.compact;
    const bar = ui.toolbar(el, { label: 'Deploy', sticky: true });
    bar.addClass('deploy-toolbar');
    const page = PAGES.find((p) => p.id === screen)?.id;
    if (page) {
      if (compact) ui.dropdown(bar, { label: 'Page', options: PAGES.map((p) => ({ value: p.id, text: p.text })), value: page, onChange: (id) => go({ screen: id }) }).el.dataset.deployFocus = 'page';
      else ui.tabs(bar, { tabs: [...PAGES], value: page, onSelect: (id) => go({ screen: id }) });
      bar.createSpan({ cls: 'deploy-gap' });
      const again = ui.button(bar, { variant: 'icon', icon: 'refresh-cw', label: 'Refresh', disabled: !deploys, onClick: () => (forget(), screen === 'online' || screen === 'sign-in' ? void this.host.refresh() : this.draw()) });
      again.el.dataset.deployFocus = 'refresh';
      if (screen === 'sign-in') {
        const plus = ui.button(bar, { variant: 'icon', icon: 'plus', label: 'Add a person', disabled: !deploys, onClick: () => void this.host.addPerson() });
        plus.el.dataset.deployFocus = 'person';
      } else if (screen !== 'databases') {
        const put = ui.button(bar, { variant: 'icon', icon: 'plus', label: 'Put online', disabled: !deploys, onClick: () => go({ screen: 'new' }) });
        put.el.dataset.deployFocus = 'new';
      }
    } else bar.createEl('b', { cls: 'deploy-title', text: this.title() });
    if (state.screen === 'usage') {
      bar.createSpan({ cls: 'deploy-gap' });
      const again = ui.button(bar, { variant: 'icon', icon: 'refresh-cw', label: 'Refresh', disabled: !deploys?.usage.account(state.account), onClick: () => void deploys?.usage.refresh({ force: true, account: state.account }) });
      again.el.dataset.deployFocus = 'refresh';
    }
    if (state.screen === 'db-people' && databases?.record(state.app)) {
      bar.createSpan({ cls: 'deploy-gap' });
      const plus = ui.button(bar, { variant: 'icon', icon: 'plus', label: 'Let someone in', onClick: () => void letIn(this.app, this.host, databases, state.app) });
      plus.el.dataset.deployFocus = 'let-in';
    }

    const body = (this.body = el.createDiv({ cls: 'deploy-body' }));
    if (!deploys || !databases) return void ui.errorState(body, this.host.broken, () => void this.host.refresh(), { variant: 'pane' });
    const { visit } = this;
    const s: Screen = { here: () => this.visit === visit, host: this.host, deploys, databases, app: this.app, compact, go, forget, redraw: () => this.draw(), load: (k, g) => this.once(k, g) };
    if (state.screen === 'online') drawOnline(body, s);
    else if (state.screen === 'databases') drawDatabases(body, s);
    else if (state.screen === 'move') this.moveForm.draw(body, s);
    else if (state.screen === 'move-check') drawMoveCheck(body, s, state.move);
    else if (state.screen === 'moving') drawMoving(body, s, state.app);
    else if (state.screen === 'db-people') drawPeople(body, s, state.app);
    else if (state.screen === 'providers') drawProviders(body, s);
    else if (state.screen === 'sign-in') drawSignIn(body, s);
    else if (state.screen === 'agents') drawAgents(body, s, state.provider);
    else if (state.screen === 'secrets') drawSecrets(body, s, deploys.state.get(state.id));
    else if (state.screen === 'usage') drawUsage(body, s, state.account);
    else if (state.screen === 'domain') this.domain.draw(body, s, deploys.state.get(state.id), state.host);
    else if (state.screen === 'check') drawCheck(body, s, state.draft, () => (this.form = new FormScreen()));
    else this.form.draw(body, s);
    body.scrollTop = this.scrolls.get(screen) ?? 0;
    if (focused) el.querySelector<HTMLElement>(`[data-deploy-focus="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  }
}
