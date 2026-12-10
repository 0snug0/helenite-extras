# Widgets in the plugin and app creators

Teach both creators to offer **widgets**: small views designed size by size that open the full view on a click. Please approve the pattern and the two new fields in Plugin Studio's Create wizard.

## Why

Today one design stretches or shrinks to fit a pane. A widget is more deliberate: you choose what each size shows. No example plugin or app gets built.

## What works today, and what does not

A widget is built from things Helenite already has. Nothing new is needed in the app for these:

| You want | Vault app | Plugin |
| --- | --- | --- |
| A widget in the side panel | A second view in `app.md` (`id: widget`, `placement: [sidebar, embed]`); the full view stays first and offers "Add to side panel" | A second view type opened in the right sidebar, with a command to add it |
| A sized widget in a note | The `helenite-app <id>` fence with `view: widget`, `size:`, `height:` | A code block, with the size and options in its body |
| A "dashboard" for now | A note with several of these, stacked | The same |
| Click through | `api.workspace.openApp(<own id>, { params })` | Find or make the main-area leaf and set its state |
| Options (which team) | Fence params in a note; `api.store` for the side panel | Block body in a note; view state in the side panel |

**Needs new support in the Helenite app** (the skills will say these do not exist and must not be used):

1. A dashboard the user creates, where sized widgets are placed in a grid.
2. A way for an app or plugin to declare its widgets, sizes and options.
3. An "Add widget" list, so a user can add one without the app's own button or command.
4. A host-drawn form for a widget's options.
5. Per-widget options kept for a side-panel app view (its params are dropped after load, and `api.store` is shared by every copy).

## The widget guide the skills get

| Size | Room | Shows (your score example) |
| --- | --- | --- |
| Compact | About 300 × 160 px | One thing at a glance: competition, date, status, logos, records, score, round |
| Details | About 300 × 280 px | Compact plus one breakdown: score by quarter |
| Full | The whole side panel | A condensed header, the breakdown, and tabs: each team, Stats |

Rules the guide sets:

- Each size is designed on its own. It is not the full view squeezed.
- In a side panel the widget draws the largest offered size that fits the pane's height. In a note, `size:` picks it.
- Nothing changes by interaction except tabs. A tab switch adds no Back step.
- A click anywhere else opens the full view on the same item. It works from the keyboard too.
- It has an empty state (nothing picked, with how to pick) and an error state. Long names truncate.

## Plugin Studio: Details step

One new block on the **Details** step, for a plugin and for a vault app: tick the sizes, then optionally say what they show. The second field appears only once a size is ticked. Nothing ticked means no widget.

Plugin, normal width (tick and untick to see the second field):

```mockup
title: Details step, plugin
width: 720
<div class="hel-page is-readable">
  <div class="hel-card"><div class="hel-card-body">
    <div class="hel-field"><label class="hel-field-label">What it adds</label><div class="hel-field-control"><div class="hel-check-list">
      <label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Dialog</span><span class="hel-check-detail">A modal it opens.</span></span></label>
    </div></div><div class="hel-field-hint">Leave all off and the agent decides from the description. The first one picked sets the starting template.</div></div>
    <div class="hel-field"><label class="hel-field-label">Widget sizes</label><div class="hel-field-control"><div class="hel-check-list">
      <label class="hel-check"><input class="s" type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Compact</span><span class="hel-check-detail">The one thing to see at a glance.</span></span></label>
      <label class="hel-check"><input class="s" type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Details</span><span class="hel-check-detail">Compact, plus one breakdown.</span></span></label>
      <label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Full</span><span class="hel-check-detail">The whole side panel, with tabs.</span></span></label>
    </div></div><div class="hel-field-hint">A small view for a side panel or a note. A click opens the full one. Pick none for no widget.</div></div>
    <div class="hel-field is-fill" id="shows"><label class="hel-field-label">What the widget shows</label><div class="hel-field-control"><textarea class="hel-input" rows="3" placeholder="Compact: the score&#10;Details: score by quarter&#10;Option: which team"></textarea></div><div class="hel-field-hint">Each size, and any options. Left empty, the agent proposes it.</div></div>
    <div class="hel-field is-fill"><label class="hel-field-label">Settings</label><div class="hel-field-control"><textarea class="hel-input" rows="3" placeholder="Date format&#10;Show the result count"></textarea></div><div class="hel-field-hint">One per line, if you know them. Left empty, the agent proposes them from what the plugin does.</div></div>
  </div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div>
</div>
<script>
const boxes = [...document.querySelectorAll('.s')];
boxes.forEach((b) => b.addEventListener('change', () => { shows.hidden = !boxes.some((x) => x.checked); }));
</script>
```

Vault app, narrow, nothing ticked (the empty state):

```mockup
title: Details step, vault app, narrow
width: 320
<div class="hel-page is-readable">
  <div class="hel-card"><div class="hel-card-body">
    <div class="hel-field"><label class="hel-field-label">Where it shows</label><div class="hel-field-control"><div class="hel-check-list">
      <label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">A tab</span></span></label>
      <label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">A side panel</span></span></label>
      <label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Embedded in a note</span></span></label>
    </div></div><div class="hel-field-hint">Every view must work in each place picked, from a wide tab down to a narrow side panel.</div></div>
    <div class="hel-field"><label class="hel-field-label">Widget sizes</label><div class="hel-field-control"><div class="hel-check-list">
      <label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Compact</span><span class="hel-check-detail">The one thing to see at a glance.</span></span></label>
      <label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Details</span><span class="hel-check-detail">Compact, plus one breakdown.</span></span></label>
      <label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Full</span><span class="hel-check-detail">The whole side panel, with tabs.</span></span></label>
    </div></div><div class="hel-field-hint">A small view for a side panel or a note. A click opens the full one. Pick none for no widget.</div></div>
    <div class="hel-field is-fill"><label class="hel-field-label">Notes it reads</label><div class="hel-field-control"><input class="hel-input" placeholder="Books/**"></div><div class="hel-field-hint">A folder or glob, such as Books/**. Left empty, the app asks for no notes.</div></div>
  </div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div>
</div>
```

## Plugin Studio: Make step

The "What will be made" card gains a **Widget** row (and **Widget shows** if you wrote something). With no size ticked, neither row appears. The brief the agent gets carries the same.

```mockup
title: Make step, normal
width: 720
<div class="hel-page is-readable">
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">What will be made</div></div><div class="hel-card-body">
    <dl class="hel-kv">
      <div class="hel-kv-row"><dt class="hel-kv-key">Kind</dt><dd class="hel-kv-value">Vault app</dd></div>
      <div class="hel-kv-row"><dt class="hel-kv-key">Name</dt><dd class="hel-kv-value">Scores</dd></div>
      <div class="hel-kv-row"><dt class="hel-kv-key">Shows in</dt><dd class="hel-kv-value"><ul><li>A tab</li><li>A side panel</li></ul></dd></div>
      <div class="hel-kv-row"><dt class="hel-kv-key">Widget</dt><dd class="hel-kv-value"><ul><li>Compact</li><li>Details</li></ul></dd></div>
      <div class="hel-kv-row"><dt class="hel-kv-key">Widget shows</dt><dd class="hel-kv-value">Compact: the score. Details: score by quarter. Option: which team.</dd></div>
    </dl>
  </div></div>
</div>
```

```mockup
title: Make step, narrow, long text
width: 320
<div class="hel-page is-readable">
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">What will be made</div></div><div class="hel-card-body">
    <dl class="hel-kv">
      <div class="hel-kv-row"><dt class="hel-kv-key">Widget</dt><dd class="hel-kv-value"><ul><li>Compact</li><li>Details</li><li>Full</li></ul></dd></div>
      <div class="hel-kv-row"><dt class="hel-kv-key">Widget shows</dt><dd class="hel-kv-value">Compact: competition, date, status, logos, records and score. Details: score by quarter. Full: tabs for each team and team stats. Option: which team.</dd></div>
    </dl>
  </div></div>
</div>
```

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| How widgets are built | A guide over views and embeds that exist today | Waiting for a widget API in the app, which would block this |
| Where the guide lives | One file, `widgets.md`, that all three skills link to | Repeating it in each skill |
| Placement in the wizard | Details step, right after "What it adds" (plugin) or "Where it shows" (app) | A step of its own |
| Control | A checklist of the three sizes with a text line each, no icons | An on/off switch |
| One line or several | One text box, three rows, for contents and options together | A box per size |
| Empty | No size ticked: text box hidden, no rows on Make, app brief says nothing, plugin brief row reads "none, unless the description asks for one" | Showing empty fields |
| Themes | No widget fields | |

All are my calls. Parts reused: `field`, `checkList`, `textInput`, `card`, `keyValue`, `toolbar`, `button`. None are missing and no CSS is added.

## Not doing

- No sports app or other example.
- No widget API, dashboard or `ui.widget` part; no create-helenite widget template.
- No tickets filed for the five app-side gaps: they are listed here and in the guide.

## Build plan

1. **New** `packages/helenite-cc/skills/helenite-plugin-creator/widgets.md`: the two tables and rules above, the five gaps, and these two recipes.
   - App: add to `views` in `app.md`, after the full view: `{ id: widget, title: <Name> widget, icon: <lucide>, placement: [sidebar, embed] }`. Same `entry`; branch on `api.view.id === "widget"`. Add button: `api.workspace.openApp(api.app.id, { viewId: "widget" })`. Click-through: `api.workspace.openApp(api.app.id, { params: { page, id } })` with no `viewId` (opens or reveals the first view). Fence body: `view: widget`, `size: compact`, `height: 160`, `team: spurs`. Param values allow only `[\w.:/-]`. In a side panel, pick the size from the root's height with a `ResizeObserver`; save options in `api.store`.
   - Plugin: a second view type (`<id>-widget`) added with `getRightLeaf(false)` + `setViewState`; `registerMarkdownCodeBlockProcessor` for notes; options in `getState`/`setState` and the block body; click-through per "Open means the full view" in `docs/dev/panes.md`.
2. `helenite-plugin-creator/SKILL.md`: a **Widgets** row in the brief table (none, or sizes + what each shows + options + click target; propose one when the idea is a glanceable value: score, count, next event, status); a wizard step when unclear (multi choice of sizes, an info proposal of what each shows, a text field for changes); step 3 plans each size with its empty state and click target and draws it as a mockup.
3. `helenite-apps/SKILL.md` and `helenite-app-frameworks/SKILL.md`: a short "Widgets" paragraph each, linking `../helenite-plugin-creator/widgets.md`; app-frameworks also says to propose sizes when it proposes an app's sections.
4. `docs/dev/panes.md`: a "Widgets" section (what a widget is, the table of what works today, the gaps). One linking sentence in `docs/dev/vault-apps.md` under "A design per pane". Run `node scripts/plugin-studio-docs.mjs`.
5. `packages/plugin-studio/src/create/model.js`: `WIDGET_SIZES` (`compact`, `details`, `full`, with the texts above); `emptyForm` adds `widgets: []`, `widgetShows: ""`; `project` returns `widgets: someOf(...)` and `widgetShows: clean(...)`, the latter `""` when no size or for a theme.
6. `create/brief.js`: plugin row `["Widgets", "Compact, Details. Shows: <text on one line, or 'propose it'>"]` or the "none" text; app brief adds "It offers a widget in these sizes: …" ; both, when sizes are picked, add "Follow the helenite-plugin-creator skill's widgets.md". With widgets and no surfaces, the plugin template is `sidebar-view`.
7. `pages/create/fields.js`: one `drawWidgets(el, form, set)` used by both detail functions; toggle the text field's `el.hidden` in the checklist's `onChange` (no redraw, so focus stays). `pages/create/make.js`: the two summary rows.
8. Tests in `test/plugin-studio-create.test.mjs`: brief with and without widgets for plugin and app; unknown sizes dropped; text ignored with no size.

## How to check

- `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm check:size`.
- `node scripts/design-check.mjs packages/plugin-studio`.
- Open Plugin Studio's Create page: Details for a plugin and an app, nothing ticked and ticked, then Make; normal and narrow, light and dark; Back and Forward still walk the steps.
- Read the skills once: every call they name is in the recipes above.
