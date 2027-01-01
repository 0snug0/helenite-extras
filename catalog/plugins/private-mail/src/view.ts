// The "Private Mail" view: the screen router. Screens are drawn by their own folders under `ui/`.
import { ItemView, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { toRoute, type Route } from './route';
import type { ScreenContext, Slots } from './screen';
import { drawCompose } from './ui/compose';
import { drawInbox } from './ui/inbox';
import { drawMessage } from './ui/message';
import { drawCommands, drawSettings, drawSpam } from './ui/settings';

export const VIEW_TYPE = 'private-mail';

const DRAW: Record<Route['screen'], (el: HTMLElement, ctx: ScreenContext) => void> = {
  inbox: drawInbox,
  message: drawMessage,
  compose: drawCompose,
  settings: drawSettings,
  spam: drawSpam,
  commands: drawCommands,
};

const key = (r: Route) => `${r.screen}:${r.id ?? ''}`;

export class PrivateMailView extends ItemView {
  private route: Route = { screen: 'inbox' };
  /** Where each screen was scrolled, so Back returns to your place. */
  private scrolls = new Map<string, number>();

  constructor(leaf: WorkspaceLeaf, private slots: Slots) {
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
    this.scrolls.set(key(this.route), this.contentEl.scrollTop);
    this.route = toRoute(state);
    this.draw(this.scrolls.get(key(this.route)) ?? 0);
    result.history = true;
    await super.setState(state, result);
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('private-mail-view', 'hel-page');
    this.draw(0);
  }

  go(route: Route): void {
    void this.leaf.setViewState({ type: VIEW_TYPE, state: { ...route } });
  }

  redraw(): void {
    this.draw(this.contentEl.scrollTop);
  }

  private draw(top: number): void {
    this.contentEl.empty();
    this.contentEl.dataset.screen = this.route.screen;
    DRAW[this.route.screen](this.contentEl, { route: this.route, slots: this.slots, go: (r) => this.go(r), redraw: () => this.redraw() });
    this.contentEl.scrollTop = top;
  }
}
