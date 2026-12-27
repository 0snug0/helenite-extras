# Widgets

A widget is a small view designed size by size, for a side panel or a note, that opens the full view on a click. It is the **only** cut-down view: a plugin or app itself is reactive (the whole thing at any width, side bar included).

Add one when the user asks, or propose one when the idea is a value worth a glance: a score, a count, the next event, a status.

## Sizes

| Size | `size:` | Room | Shows (for a sports score) |
| --- | --- | --- | --- |
| Small | `small` | About 300 × 160 px | One thing at a glance: competition, date, status, logos, records, score, round |
| Medium | `medium` | About 300 × 280 px | Small plus one breakdown: score by quarter |
| Large | `large` | The whole side panel | A condensed header, the breakdown, and tabs: each team, Stats |

Build only the sizes asked for.

## Rules

- Each size is designed on its own. It is not the full view squeezed.
- In a side panel the widget draws the largest offered size that fits the pane's height. In a note, `size:` picks it.
- Nothing changes by interaction except tabs. A tab switch adds no Back step.
- A click anywhere else opens the full view on the same item. It works from the keyboard too.
- It has an empty state (nothing picked, with how to pick) and an error state. Long names truncate.
- Draw with the design-system parts and the theme's variables, as everywhere else.

## What works today

| You want | Project app | Plugin |
| --- | --- | --- |
| A widget in the side panel | A second view in `app.md`; the full view stays first and offers "Add to side panel" | A second view type in the right sidebar, with a command to add it |
| A sized widget in a note | The `helenite-app <id>` fence with `view: widget`, `size:`, `height:` | A code block, with the size and options in its body |
| A "dashboard" for now | A note with several of these, stacked | The same |
| Click through | `api.workspace.openApp(<own id>, { params })` | Find or make the main-area leaf and set its state |
| Options (which team) | Fence params in a note; `api.store` for the side panel | Block body in a note; view state in the side panel |

## Not possible yet

These need new support in the Helenite app. They do not exist, so do not use or promise them:

1. A dashboard the user creates, where sized widgets are placed in a grid.
2. A way for an app or plugin to declare its widgets, sizes and options.
3. An "Add widget" list, so a user can add one without the app's own button or command.
4. A host-drawn form for a widget's options.
5. Per-widget options kept for a side-panel app view: its params are dropped after load, and `api.store` is shared by every copy.

## Recipe: project app

Add a view to `views` in `app.md`, **after** the full view (the first view is the one that opens by default), with the same `entry` (and `style`):

```yaml
views:
  - { id: main, title: Scores, icon: trophy, entry: view.js, style: view.css, placement: [tab, sidebar, embed] }
  - { id: widget, title: Scores widget, icon: trophy, entry: view.js, style: view.css, placement: [sidebar, embed] }
```

One module draws both; branch on the view:

```js
export default function mount(root, api) {
  return api.view.id === "widget" ? mountWidget(root, api) : mountApp(root, api);
}
```

- **Add button** in the full view: `api.workspace.openApp(api.app.id, { viewId: "widget" })`.
- **Click through** from the widget: `api.workspace.openApp(api.app.id, { params: { page: "game", id } })`, with no `viewId`, so it opens or reveals the first view. Param values allow only `[\w.:/-]`.
- **In a note:**

  ````md
  ```helenite-app scores
  view: widget
  size: small
  height: 160
  team: spurs
  ```
  ````

  `view` and `height` are the embed's own; `size` and `team` arrive in `api.view.params`.
- **In a side panel** there is no `size` param: pick the size from the root's height with a `ResizeObserver` (the largest offered size that fits), and keep the options in `api.store`.

## Recipe: plugin

- **Side panel:** register a second view type, `<id>-widget`, and a command that adds it:

  ```ts
  const leaf = this.app.workspace.getRightLeaf(false);
  await leaf?.setViewState({ type: `${this.manifest.id}-widget`, active: true });
  if (leaf) await this.app.workspace.revealLeaf(leaf);
  ```

  Pick the size from the content's height (`ResizeObserver` on `contentEl`), and keep the options in the view's `getState` / `setState`.
- **In a note:** `registerMarkdownCodeBlockProcessor("<id>-widget", …)`, with `size:` and the options as lines in the block body.
- **Click through:** find or make the full view's leaf outside the side panels and set its state to the item ("\"Open\" means the full view" in `docs/dev/panes.md`).
