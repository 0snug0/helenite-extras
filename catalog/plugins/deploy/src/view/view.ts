// The Deploy view: what is online, the providers, and the form that puts something online.
import { ItemView, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import type { Deploys, Secret } from '../deploys';
import { parseState, VIEW_DEPLOY, type DeployState } from '../nav';
import type { Online } from '../providers/types';
import { drawAgents } from './agents';
import { drawCheck } from './check';
import { FormScreen } from './form';
import { drawOnline } from './online';
import { drawProviders } from './providers';
import { drawSecrets } from './secrets';

export interface ViewHost {
  readonly deploys: Deploys | null;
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
  /** Asks for the new value, or whether to clear it. True when it was done. */
  changeSecret(o: Online, secret: Secret): Promise<boolean>;
  clearSecret(o: Online, secret: Secret): Promise<boolean>;
  refresh(): Promise<void>;
}

/** What each screen is drawn with. */
export interface Screen {
  host: ViewHost;
  deploys: Deploys;
  compact: boolean;
  go(state: DeployState): void;
  redraw(): void;
  /** Runs once per visit to a screen, and redraws when it is there. */
  load<T>(key: string, get: () => Promise<T>): Loaded<T>;
  /** Forgets what `load` got, to ask again. */
  forget(key?: string): void;
}
export type Loaded<T> = { state: 'loading' } | { state: 'ready'; value: T } | { state: 'failed'; error: string };

export class DeployView extends ItemView {
  private state: DeployState = { screen: 'online' };
  private loaded = new Map<string, Loaded<unknown>>();
  private form = new FormScreen();
  private watch: ReturnType<typeof ui.watchPane> | null = null;
  private body: HTMLElement | null = null;
  private scrolls = new Map<string, number>();

  constructor(leaf: WorkspaceLeaf, private host: ViewHost) {
    super(leaf);
  }

  getViewType(): string { return VIEW_DEPLOY; }
  getDisplayText(): string { return 'Deploy'; }
  getIcon(): string { return 'cloud-upload'; }
  getState(): Record<string, unknown> { return { ...this.state }; }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    this.keepScroll();
    this.state = parseState(state);
    if (this.state.screen === 'check') this.form.draft = { ...this.state.draft };
    this.loaded.clear();
    result.history = true;
    await super.setState(state, result);
    this.draw();
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('deploy-view');
    this.watch = ui.watchPane(this.contentEl, () => this.draw());
    this.draw();
  }
  onResize(): void { this.watch?.refresh(); }
  async onClose(): Promise<void> {
    this.watch?.stop();
    this.watch = null;
  }

  /** Something changed in the plugin. A form being filled in is left alone. */
  changed(): void {
    if (this.state.screen === 'online') this.draw();
  }

  private keepScroll(): void {
    if (this.body) this.scrolls.set(this.state.screen, this.body.scrollTop);
  }

  private once<T>(key: string, get: () => Promise<T>): Loaded<T> {
    const have = this.loaded.get(key);
    if (have) return have as Loaded<T>;
    const waiting: Loaded<T> = { state: 'loading' };
    this.loaded.set(key, waiting);
    const done = (l: Loaded<T>) => {
      if (this.loaded.get(key) !== waiting) return; // Asked again since, or another screen.
      this.loaded.set(key, l);
      this.draw();
    };
    get().then((value) => done({ state: 'ready', value }), (e) => done({ state: 'failed', error: (e as Error).message }));
    return waiting;
  }

  private draw(): void {
    if (!this.watch) return;
    this.keepScroll();
    const el = this.contentEl;
    const focused = (el.ownerDocument.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-deploy-focus]')?.dataset.deployFocus;
    el.empty();
    const { deploys } = this.host;
    const state = this.state;
    const { screen } = state;
    const go = (next: DeployState) => void this.leaf.setViewState({ type: VIEW_DEPLOY, active: true, state: { ...next } });
    const forget = (key?: string) => (key ? this.loaded.delete(key) : this.loaded.clear());
    const compact = this.watch.pane.compact;
    const bar = ui.toolbar(el, { label: 'Deploy', sticky: true });
    bar.addClass('deploy-toolbar');
    if (screen === 'online' || screen === 'providers') {
      ui.tabs(bar, { tabs: [{ id: 'online', text: 'Online' }, { id: 'providers', text: 'Providers' }], value: screen, onSelect: (id) => go({ screen: id }) });
      bar.createSpan({ cls: 'deploy-gap' });
      const again = ui.button(bar, { variant: 'icon', icon: 'refresh-cw', label: 'Refresh', disabled: !deploys, onClick: () => (forget(), screen === 'online' ? void this.host.refresh() : this.draw()) });
      again.el.dataset.deployFocus = 'refresh';
      const put = ui.button(bar, { variant: 'icon', icon: 'plus', label: 'Put online', disabled: !deploys, onClick: () => go({ screen: 'new' }) });
      put.el.dataset.deployFocus = 'new';
    } else bar.createEl('b', { cls: 'deploy-title', text: state.screen === 'secrets' ? `${deploys?.state.get(state.id)?.source.name ?? 'App'}: secrets` : state.screen === 'agents' ? (deploys?.providers.find((p) => p.id === state.provider)?.agents?.title ?? 'Agents') : screen === 'new' ? 'Put online' : 'Check' });

    const body = (this.body = el.createDiv({ cls: 'deploy-body' }));
    if (!deploys) return void ui.errorState(body, this.host.broken, () => void this.host.refresh(), { variant: 'pane' });
    const s: Screen = { host: this.host, deploys, compact, go, forget, redraw: () => this.draw(), load: (k, g) => this.once(k, g) };
    if (state.screen === 'online') drawOnline(body, s);
    else if (state.screen === 'providers') drawProviders(body, s);
    else if (state.screen === 'agents') drawAgents(body, s, state.provider);
    else if (state.screen === 'secrets') drawSecrets(body, s, deploys.state.get(state.id));
    else if (state.screen === 'check') drawCheck(body, s, state.draft, () => (this.form = new FormScreen()));
    else this.form.draw(body, s);
    body.scrollTop = this.scrolls.get(screen) ?? 0;
    if (focused) el.querySelector<HTMLElement>(`[data-deploy-focus="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  }
}
