// The small widget (HELENITEEX-232): a view for the side panel, and a code block of the same name for a note.
import { ItemView, MarkdownRenderChild, type WorkspaceLeaf } from 'obsidian';
import type PrivateMailPlugin from '../main';
import { drawWidget } from './draw';

export const WIDGET_TYPE = 'private-mail-widget';

const openInbox = (plugin: PrivateMailPlugin) => () => plugin.openView({ screen: 'inbox' });

class WidgetView extends ItemView {
  private stop: (() => void) | null = null;

  constructor(leaf: WorkspaceLeaf, private plugin: PrivateMailPlugin) {
    super(leaf);
  }

  getViewType(): string {
    return WIDGET_TYPE;
  }
  getDisplayText(): string {
    return 'Private Mail';
  }
  getIcon(): string {
    return 'mail';
  }

  async onOpen(): Promise<void> {
    this.stop?.();
    this.contentEl.empty();
    this.contentEl.addClass('private-mail-widget-view');
    this.stop = drawWidget(this.contentEl, this.plugin.mailbox, openInbox(this.plugin));
  }

  async onClose(): Promise<void> {
    this.stop?.();
    this.stop = null;
  }
}

class WidgetBlock extends MarkdownRenderChild {
  constructor(el: HTMLElement, private plugin: PrivateMailPlugin) {
    super(el);
  }

  onload(): void {
    this.register(drawWidget(this.containerEl, this.plugin.mailbox, openInbox(this.plugin)));
  }
}

async function addToSidePanel(plugin: PrivateMailPlugin): Promise<void> {
  const { workspace } = plugin.app;
  let leaf: WorkspaceLeaf | null = workspace.getLeavesOfType(WIDGET_TYPE)[0] ?? null;
  if (!leaf) {
    leaf = workspace.getRightLeaf(false);
    await leaf?.setViewState({ type: WIDGET_TYPE, active: true });
  }
  if (leaf) await workspace.revealLeaf(leaf);
}

export function setup(plugin: PrivateMailPlugin): void {
  plugin.registerView(WIDGET_TYPE, (leaf) => new WidgetView(leaf, plugin));
  plugin.registerMarkdownCodeBlockProcessor('private-mail-widget', (_source, el, ctx) => ctx.addChild(new WidgetBlock(el, plugin)));
  plugin.addCommand({ id: 'add-widget', name: 'Add the Private Mail widget to the side panel', callback: () => void addToSidePanel(plugin) });
}
