// The "Private Mail" view: the screen router. Screens are drawn by their own folders under `ui/`.
import { ItemView, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import type PrivateMailPlugin from './main';
import { toRoute, type Route } from './route';
import type { InboxMemory, ScreenContext, ScreenHandle } from './screen';
import { drawCompose } from './ui/compose';
import { drawInbox } from './ui/inbox';
import { drawMessage } from './ui/message';
import { drawCommands, drawSettings, drawSpam } from './ui/settings';

export const VIEW_TYPE = 'private-mail';

const DRAW: Record<Route['screen'], (el: HTMLElement, ctx: ScreenContext) => ScreenHandle | void> = {
  inbox: drawInbox,
  message: drawMessage,
  compose: drawCompose,
  settings: drawSettings,
  spam: drawSpam,
  commands: drawCommands,
};

const key = (r: Route) => `${r.screen}:${r.id ?? ''}`;

/** Fetching a hundred messages is a hundred changes: the screen follows them at most this often. */
const REFRESH_EVERY = 250;

export class PrivateMailView extends ItemView {
  private route: Route = { screen: 'inbox' };
  /** Where each screen was scrolled, so Back returns to your place. */
  private scrolls = new Map<string, number>();
  private inbox: InboxMemory = { open: new Set(), query: '' };
  private screen: ScreenHandle | null = null;
  private timer: number | null = null;
  private refreshedAt = 0;

  constructor(leaf: WorkspaceLeaf, private plugin: PrivateMailPlugin) {
    super(leaf);
    this.navigation = true;
  }

  getViewType(): string {
    return VIEW_TYPE;
  }
  getDisplayText(): string {
    return 'Private Mail';
  }
  getIcon(): string {
    return 'mail';
  }

  getState(): Record<string, unknown> {
    return { ...this.route };
  }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    const next = toRoute(state);
    // The same screen again, such as a click on the ribbon icon, is not a reason to load a message anew.
    if (key(next) !== key(this.route) || !this.contentEl.hasChildNodes()) {
      this.scrolls.set(key(this.route), this.contentEl.scrollTop);
      this.route = next;
      this.draw(this.scrolls.get(key(next)) ?? 0);
    }
    result.history = true;
    await super.setState(state, result);
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('private-mail-view', 'hel-page');
    this.register(this.plugin.mailbox.onChange(() => this.changed()));
    this.draw(0);
  }

  async onClose(): Promise<void> {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    this.stopScreen();
  }

  go(route: Route): void {
    void this.leaf.setViewState({ type: VIEW_TYPE, state: { ...route } });
  }

  redraw(): void {
    const top = this.contentEl.scrollTop;
    if (!this.screen) return this.draw(top);
    this.refreshedAt = Date.now();
    const step = (this.contentEl.ownerDocument.activeElement as HTMLElement | null)?.dataset.step;
    this.screen.refresh();
    if (step) this.contentEl.querySelector<HTMLElement>(`[data-step="${step}"]`)?.focus({ preventScroll: true });
    this.contentEl.scrollTop = top;
  }

  /** Never at once: what changed the mail may still be at work, and opening a message is itself a change. */
  private changed(): void {
    if (this.timer !== null) return;
    const wait = Math.max(0, this.refreshedAt + REFRESH_EVERY - Date.now());
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (this.screen) this.redraw();
    }, wait);
  }

  private stopScreen(): void {
    this.screen?.stop?.();
    this.screen = null;
  }

  private draw(top: number): void {
    this.stopScreen();
    this.contentEl.empty();
    this.contentEl.dataset.screen = this.route.screen;
    const { plugin, route, inbox } = this;
    const ctx: ScreenContext = { plugin, route, inbox, slots: plugin.slots, go: (r) => this.go(r), redraw: () => this.redraw() };
    this.screen = DRAW[route.screen](this.contentEl, ctx) ?? null;
    this.contentEl.scrollTop = top;
  }
}
