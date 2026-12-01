# Designing for panes

A view can be opened in, or dragged to, any pane: the main area, a popout window, the left or right side panel, or the bottom dock. A design that works at 1200px is usually wrong at 300px. So ask which pane the view is in, and draw the design that fits it.

| `region` | Where | Room | Draw |
| --- | --- | --- | --- |
| `main` | A tab, a split, a popout window | Wide, unless split narrow | The full design |
| `sidebar` (`side`: `left` or `right`) | A side panel | About 300px wide, tall | The compact design |
| `bottom` | The bottom dock | Wide, short | The full design, scrolling |
| `embed` | A vault app inside a note | The note's width, the app's own height | Something small and self-contained |

## Responsive layouts

**Every view must still work when its panel is resized.** The user drags a divider and the view's width changes while the window's does not, so lay out from the view's own width, never the window's (`@media`, `100vw`, `window.innerWidth`). Check it by dragging the panel from wide to about 300px and back.

Use the lightest of these that gives the layout you need:

| To | Use |
| --- | --- |
| Re-wrap cards or tiles | `ui.columnGrid`, `ui.mediaGrid`, `ui.statTiles`: CSS only |
| Restyle (stack a row, hide a detail, tighten spacing) | A container query: `@container hel-responsive (max-width: 30rem) { ... }` inside `ui.responsive`, or your own element with `container-type: inline-size` |
| Draw different parts (a list when narrow, a table or a board when wide) | `ui.responsive` |
| Choose by the pane, not only the width (side panel, bottom dock) | `ui.watchPane`, below |

```ts
import { ItemView } from 'obsidian';
import { ui, type ResponsiveHandle } from 'helenite';

class FilmsView extends ItemView {
  private layout: ResponsiveHandle | null = null;

  async onOpen() {
    this.layout = ui.responsive(this.contentEl, {
      render: (el, format) => {
        if (format === 'narrow') for (const f of this.films) ui.listRow(el, { title: f.title, meta: f.year });
        else ui.table(el, { columns: this.columns, rows: this.films });
      },
    });
    this.register(() => this.layout?.stop());
  }

  onResize() { this.layout?.refresh(); }
}
```

The default formats are `narrow` (below 480px), `medium` and `wide` (from 760px), and `formats` names your own. `render` runs only when the format changes (and on `redraw()`, for new data), not on every pixel. A redraw replaces what it drew, so keep what the user typed, selected or opened in your own state and draw from it. Options: [the part reference](../design-system/README.md#uiresponsive-uiwatchformat-uicolumngrid).

A vault app uses the same parts from `ui-kit.js`: `responsive(root, { render })`. An `app-vite` app has `useFormat()` (Preact) or `watchFormat` from `./helenite/`.

## Ask which pane the view is in

`ui.paneContext(el)` answers once; `ui.watchPane(el, onChange)` also says when it changes. Both return a `Pane`: `{ region, side, compact, width }`. `compact` is true in a side panel, and anywhere the element is narrower than 400px (`compactBelow` changes that; `0` leaves only the side panels compact).

```ts
import { ItemView } from 'obsidian';
import { ui, type PaneWatch } from 'helenite';

class TasksView extends ItemView {
  private watch: PaneWatch | null = null;

  async onOpen() {
    this.watch = ui.watchPane(this.contentEl, () => this.render());
    this.register(() => this.watch?.stop());
    this.render();
  }

  // Helenite calls this after a tab is moved, so the design follows at once.
  onResize() { this.watch?.refresh(); }

  render() {
    this.contentEl.empty();
    if (this.watch?.pane.compact) this.renderList(this.contentEl);
    else this.renderBoard(this.contentEl);
  }
}
```

The callback runs only when `region`, `side` or `compact` changes, not on every pixel of a resize, so redrawing in it is cheap. A hidden view (a closed panel, a background tab) keeps its last design, and a view that became compact by narrowing stays so until it is 16px past the line, so a scrollbar in one design cannot flip it back and forth.

## Patterns

**One view, two designs.** Register one view type and switch inside it. A second "sidebar" view type leaves the wrong design in place when someone drags the tab.

**Keep the data outside the design.** Both designs draw from the same state in your plugin. Switching is then one redraw, and nothing is lost. Keep what the user did to the view (groups closed, "show more") on the view, or in `app.saveLocalStorage`.

**Compact keeps the essentials; the rest is one step away.** Every feature stays reachable, but not all of it is on screen:

| In the full design | In the compact design |
| --- | --- |
| A toolbar of buttons and toggles | The one primary action (`ui.button`, "New ticket"), and `ui.moreButton` for the rest |
| A board, or a grid of cards | `ui.listRow` in a `ui.listGroup` per column, with the count in the group's head |
| A table with several columns | One line per row: the name, one `meta`, a badge only when it matters |
| Buttons on each card | A click that opens the editor (`ui.dialog`), and the row's `menu`, with a `more-horizontal` row action that opens it too (a right-click alone is easy to miss, and a keyboard cannot do it) |
| A long column | The first ten rows, then "Show more" |
| Statistics, filters, history | Leave them out, and offer "Open full view" in the ⋯ menu |

Keep what the user must not miss: an error, or why something is not running, belongs in both designs (`ui.callout`).

A view's `contentEl` has no padding of its own, so put `hel-page` on the compact design's container (`el.toggleClass('hel-page', compact)`) to keep it off the panel's edges.

**Offer the side panel.** Dragging the tab works, but a command and a pane-menu item say that it can be done:

```ts
this.addCommand({
  id: 'open-right',
  name: 'Open in right sidebar',
  callback: async () => {
    const ws = this.app.workspace;
    const leaf = ws.getLeavesOfType(VIEW_TYPE).find((l) => l.getRoot() === ws.rightSplit) ?? ws.getRightLeaf(false);
    if (!leaf) return;
    await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await ws.revealLeaf(leaf);
  },
});
```

For a menu item, override `onPaneMenu(menu, source)` on the view, add the item, and call `super.onPaneMenu(menu, source)`.

**"Open" means the full view.** When both can be open, the ribbon icon and the plain "Open" command should find or make a leaf outside the side panels, and leave a side panel's view where it is. `getLeavesOfType` also returns the side panel's leaf, so filter it out by `getRoot()`.

The core Work queue plugin does all of this: a board in the main area, and in a side panel a "New ticket" button over a list of tickets grouped by status (`plugins/core-work-queue` in the app: `view.ts`, `compact.ts`, `panes.ts`).

## Vault apps

An app's frame is told its placement, not the side: `paneContext` and `watchPane` from `ui-kit.js` give the same `Pane`, with `side: null`. List the panes your app is designed for in the manifest (`placement: [tab, sidebar]`, see [vault-apps.md](./vault-apps.md)).

```js
import { paneContext, watchPane } from "./ui-kit.js";

export default function mount(root, api) {
  let watch;
  const render = () => {
    root.replaceChildren();
    if ((watch?.pane ?? paneContext(root)).compact) drawList(root);
    else drawGrid(root);
  };
  watch = watchPane(root, render);
  render();
  return () => watch.stop();
}
```

- `api.view.placement` is `tab`, `sidebar`, `dock`, `embed` or `job`. When the tab is moved it changes, and `api.view.onPlacement(cb)` calls you (it returns an unsubscribe). `watchPane` already listens.
- For styling alone, no script is needed: `<html>` carries `data-placement`, so `html[data-placement="sidebar"] .grid { grid-template-columns: 1fr; }`.
- An app that must run on an older Helenite checks first: `api.view.onPlacement?.(render)`.

## Running in Obsidian too

`ui` exists only in Helenite. In Obsidian, ask the workspace yourself, in `onOpen` and `onResize`:

```ts
const root = this.leaf.getRoot();
const compact = root === this.app.workspace.leftSplit || root === this.app.workspace.rightSplit;
```
