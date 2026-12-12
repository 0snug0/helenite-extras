// The sticky toolbar of the `github` view: tabs or the item's title on the left, icon buttons on the right.
import { ui } from 'helenite';
import type { MenuItemSpec } from 'helenite';
import type { GithubState } from '../nav';

type Tab = 'pulls' | 'commits';

export interface ToolbarInput {
  compact: boolean;
  /** Tabs of the list screens: counts once loaded. */
  tabs?: { active: Tab; pulls?: number; commits?: number };
  /** The item screens: a status word and a title. */
  item?: { status?: { text: string; tone: 'success' | 'danger' | 'accent' | 'default' }; title: string };
  /** The page on GitHub for this screen, when it is known. */
  url?: string;
  go(state: GithubState): void;
  refresh(): void;
}

export function drawToolbar(el: HTMLElement, i: ToolbarInput): void {
  const bar = ui.toolbar(el, { label: 'GitHub', sticky: true });
  if (i.tabs) {
    const t = i.tabs;
    ui.tabs<Tab>(bar, {
      tabs: [
        { id: 'pulls', text: i.compact ? 'PRs' : 'Pull requests', badge: t.pulls },
        { id: 'commits', text: 'Commits', badge: t.commits },
      ],
      value: t.active,
      onSelect: (id) => i.go({ screen: id }),
    });
  } else if (i.item) {
    const head = bar.createDiv({ cls: 'github-toolbar-item' });
    if (i.item.status) ui.statusText(head, i.item.status.text, i.item.status.tone);
    const title = head.createEl('b', { cls: 'github-toolbar-title', text: i.item.title });
    title.setAttr('title', i.item.title);
  }
  bar.createSpan({ cls: 'github-toolbar-gap' });
  ui.button(bar, { icon: 'refresh-cw', label: 'Refresh', variant: 'icon', onClick: () => i.refresh() });
  const url = i.url;
  if (!url) return;
  const open = () => void window.open(url);
  if (i.compact) {
    const items: MenuItemSpec[] = [{ title: 'Open on GitHub', icon: 'arrow-up-right', onClick: open }];
    ui.moreButton(bar, () => items);
  } else {
    ui.button(bar, { icon: 'arrow-up-right', label: 'Open on GitHub', variant: 'icon', onClick: open });
  }
}
