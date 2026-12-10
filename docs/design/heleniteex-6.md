# From a one-line idea to an app with widgets

You type an idea; your agent recommends what to make, asks a few questions, draws it, and builds only what you approve. Its drawings include **widgets**: small views for a side panel or a note. Please approve the flow and the changes to Plugin Studio's Create page.

## 1. Engineering review

### Approach

All of it is skills, docs and Plugin Studio. Nothing new is needed in the Helenite app, and no example app gets built.

1. **Widgets are a pattern over what exists today**, written once in a guide the creator skills link to. Waiting for a widget feature in the app would block this.
2. **A new skill, `helenite-idea`, is the front door** for any new idea. It picks the kind, guides the options, draws mockups, then hands over to the existing plugin or app skill. Stretching the plugin skill to cover apps and themes would leave two different flows.

### What you see in chat

In a new vault, open a chat and type, for example, "I want to track sports scores inside Helenite". No kind to pick, no app to install.

```mermaid
flowchart TD
  A[One-line idea] --> B[Agent looks at your vault<br>and recommends a kind, with why]
  B --> C[One short wizard<br>every question has a recommendation]
  C --> D[Design note with drawings:<br>full view, narrow view, widgets]
  D --> E{You approve?}
  E -->|Change it| D
  E -->|Approve| F[Build and check]
```

The wizard asks at most four things, and only what your idea does not already answer:

| Step | Asks | For the score example, it recommends |
| --- | --- | --- |
| What to make | App, plugin or theme | An app: it has screens and data of its own |
| What it does | Features, pick several | Follow teams, today's scores, game details |
| Where it shows | Full view, side panel, note, widgets | All of them, with Compact and Details widgets |
| Where the information comes from | Your notes, a web service, typed by hand | A web service, and says if it needs a key |

### Widgets: what works today

| You want | Vault app | Plugin |
| --- | --- | --- |
| A widget in the side panel | A second view in `app.md` | A second view type in the right sidebar |
| A sized widget in a note | The `helenite-app` block with `view: widget` | A code block |
| A dashboard, for now | A note with several of these | The same |
| A click opens the full view | `api.workspace.openApp` | Open the main-area tab |

**Needs new support in the Helenite app.** The skills will say these do not exist:

1. A dashboard you arrange yourself, with widgets placed in a grid.
2. A way for an app or plugin to declare its widgets, sizes and options.
3. An "Add widget" list.
4. A form drawn by Helenite for a widget's options.
5. Separate options for each side-panel copy of an app widget.

| Size | Room | Shows |
| --- | --- | --- |
| Compact | About 300 × 160 px | One thing at a glance: the score |
| Details | About 300 × 280 px | Compact plus one breakdown: score by quarter |
| Full | The whole side panel | A condensed header, the breakdown, and tabs |

### Risks

| Risk | Answer |
| --- | --- |
| The agent skips the new skill and starts building | The app's standing instructions (`prompts/addendum.md`) and the descriptions of the two creator skills all point to it first |
| It asks too much for a clear request | Anything the request already says is not asked; with nothing unclear it goes straight to the drawings |
| It promises a widget feature that does not exist | The guide lists the five gaps; recipes name only real calls |
| The result is only provable by trying it | Both tasks end with a manual run; you test with an idea of your own |
| Both tasks edit the same wizard files | They run one after the other |

### Split

Two tasks, the ones already filed: widgets first, then the idea flow, which recommends them.

## 2. Design

All screens are Plugin Studio's **Create** page.

### Step 1: What to make (idea flow)

A new first choice, **Not sure yet**, selected by default.

```mockup
title: Step 1, normal
width: 720
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body">
  <div class="hel-choice-list" role="listbox">
    <div class="hel-choice is-selected" role="option" aria-selected="true"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Not sure yet</span></div><div class="hel-choice-detail">Describe your idea. Your agent recommends what to make and draws it for you to approve.</div></div></div>
    <div class="hel-choice" role="option"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Plugin</span></div><div class="hel-choice-detail">Runs inside Helenite: views, commands, code blocks, settings.</div></div></div>
    <div class="hel-choice" role="option"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Vault app</span></div><div class="hel-choice-detail">A sandboxed app in this vault, made from your notes.</div></div></div>
    <div class="hel-choice" role="option"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Theme</span></div><div class="hel-choice-detail">A stylesheet for light and dark.</div></div></div>
  </div>
</div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Next</button></div></div></div></div>
```

```mockup
title: Step 1, narrow
width: 320
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body">
  <div class="hel-choice-list" role="listbox">
    <div class="hel-choice is-selected" role="option" aria-selected="true"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Not sure yet</span></div><div class="hel-choice-detail">Describe your idea. Your agent recommends what to make and draws it for you to approve.</div></div></div>
    <div class="hel-choice" role="option"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Plugin</span></div><div class="hel-choice-detail">Runs inside Helenite: views, commands, code blocks, settings.</div></div></div>
    <div class="hel-choice" role="option"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Vault app</span></div><div class="hel-choice-detail">A sandboxed app in this vault, made from your notes.</div></div></div>
    <div class="hel-choice" role="option"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Theme</span></div><div class="hel-choice-detail">A stylesheet for light and dark.</div></div></div>
  </div>
</div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Next</button></div></div></div></div>
```

### Step 2: Your idea

With "Not sure yet" there are three steps: Kind, Idea, Make. No name or id is asked. If the box is empty, Review says "Describe your idea."

```mockup
title: Your idea, normal
width: 720
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body">
  <div class="hel-field is-fill"><label class="hel-field-label">Your idea</label><div class="hel-field-control"><textarea class="hel-input" rows="4" placeholder="I want to track sports scores inside Helenite"></textarea></div><div class="hel-field-hint">One line is enough. Your agent asks about the rest.</div></div>
  <div class="hel-field is-fill"><label class="hel-field-label">helenite-extras is</label><div class="hel-field-control"><select class="hel-select dropdown"><option>This vault</option></select></div><div class="hel-field-hint">The folder you opened as a vault, or extras/ inside the Helenite app's repository.</div></div>
</div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div></div>
```

```mockup
title: Your idea, narrow, left empty
width: 320
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body">
  <div class="hel-field is-fill is-invalid"><label class="hel-field-label">Your idea</label><div class="hel-field-control"><textarea class="hel-input" rows="4" placeholder="I want to track sports scores inside Helenite"></textarea></div><div class="hel-field-error">Describe your idea.</div></div>
  <div class="hel-field is-fill"><label class="hel-field-label">helenite-extras is</label><div class="hel-field-control"><select class="hel-select dropdown"><option>This vault</option></select></div></div>
</div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div></div>
```

### Step 3: Make, from an idea

Same button as today. The terminal and "Load it" cards are left out, since there is nothing to scaffold yet.

```mockup
title: Make from an idea, normal
width: 720
<div class="hel-page is-readable">
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">What will be made</div></div><div class="hel-card-body"><dl class="hel-kv">
    <div class="hel-kv-row"><dt class="hel-kv-key">Kind</dt><dd class="hel-kv-value">Your agent recommends it</dd></div>
    <div class="hel-kv-row"><dt class="hel-kv-key">Idea</dt><dd class="hel-kv-value">I want to track sports scores inside Helenite</dd></div>
  </dl></div></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">With the work queue</div></div><div class="hel-card-body"><p>Your agent files this idea in the work queue. The queue asks you about it, shows you drawings to approve, then builds it.</p><div class="hel-toolbar"><button class="hel-button mod-cta">Add to the work queue</button></div></div></div>
</div>
```

```mockup
title: Make from an idea, narrow, long text
width: 320
<div class="hel-page is-readable">
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">What will be made</div></div><div class="hel-card-body"><dl class="hel-kv">
    <div class="hel-kv-row"><dt class="hel-kv-key">Kind</dt><dd class="hel-kv-value">Your agent recommends it</dd></div>
    <div class="hel-kv-row"><dt class="hel-kv-key">Idea</dt><dd class="hel-kv-value">I want to track sports scores inside Helenite, follow a few teams, and see the score in the side panel while I write</dd></div>
  </dl></div></div>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">With the work queue</div></div><div class="hel-card-body"><p>Your agent files this idea in the work queue. The queue asks you about it, shows you drawings to approve, then builds it.</p><div class="hel-toolbar"><button class="hel-button mod-cta">Add to the work queue</button></div></div></div>
</div>
```

### Details step: widgets, for a plugin

When you pick Plugin or Vault app yourself, Details gains **Widget sizes**. A text box appears once a size is ticked.

```mockup
title: Details, plugin, normal (tick and untick)
width: 720
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body">
  <div class="hel-field"><label class="hel-field-label">What it adds</label><div class="hel-field-control"><div class="hel-check-list">
    <label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Dialog</span><span class="hel-check-detail">A modal it opens.</span></span></label>
  </div></div></div>
  <div class="hel-field"><label class="hel-field-label">Widget sizes</label><div class="hel-field-control"><div class="hel-check-list">
    <label class="hel-check"><input class="s" type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Compact</span><span class="hel-check-detail">The one thing to see at a glance.</span></span></label>
    <label class="hel-check"><input class="s" type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Details</span><span class="hel-check-detail">Compact, plus one breakdown.</span></span></label>
    <label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Full</span><span class="hel-check-detail">The whole side panel, with tabs.</span></span></label>
  </div></div><div class="hel-field-hint">A small view for a side panel or a note. A click opens the full one. Pick none for no widget.</div></div>
  <div class="hel-field is-fill" id="shows"><label class="hel-field-label">What the widget shows</label><div class="hel-field-control"><textarea class="hel-input" rows="3" placeholder="Compact: the score&#10;Details: score by quarter&#10;Option: which team"></textarea></div><div class="hel-field-hint">Each size, and any options. Left empty, the agent proposes it.</div></div>
  <div class="hel-field is-fill"><label class="hel-field-label">Settings</label><div class="hel-field-control"><textarea class="hel-input" rows="3" placeholder="Date format&#10;Show the result count"></textarea></div></div>
</div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div></div>
<script>
const boxes = [...document.querySelectorAll('.s')];
boxes.forEach((b) => b.addEventListener('change', () => { shows.hidden = !boxes.some((x) => x.checked); }));
</script>
```

```mockup
title: Details, plugin, narrow
width: 320
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body">
  <div class="hel-field"><label class="hel-field-label">Widget sizes</label><div class="hel-field-control"><div class="hel-check-list">
    <label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Compact</span><span class="hel-check-detail">The one thing to see at a glance.</span></span></label>
    <label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Details</span><span class="hel-check-detail">Compact, plus one breakdown.</span></span></label>
    <label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Full</span><span class="hel-check-detail">The whole side panel, with tabs.</span></span></label>
  </div></div><div class="hel-field-hint">A small view for a side panel or a note. A click opens the full one. Pick none for no widget.</div></div>
  <div class="hel-field is-fill"><label class="hel-field-label">What the widget shows</label><div class="hel-field-control"><textarea class="hel-input" rows="3" placeholder="Compact: the score&#10;Option: which team"></textarea></div></div>
</div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div></div>
```

### Details step: widgets, for a vault app

Shown with nothing ticked: no text box.

```mockup
title: Details, vault app, normal
width: 720
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body">
  <div class="hel-field"><label class="hel-field-label">Where it shows</label><div class="hel-field-control"><div class="hel-check-list">
    <label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">A tab</span></span></label>
    <label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">A side panel</span></span></label>
    <label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Embedded in a note</span></span></label>
  </div></div></div>
  <div class="hel-field"><label class="hel-field-label">Widget sizes</label><div class="hel-field-control"><div class="hel-check-list">
    <label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Compact</span><span class="hel-check-detail">The one thing to see at a glance.</span></span></label>
    <label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Details</span><span class="hel-check-detail">Compact, plus one breakdown.</span></span></label>
    <label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Full</span><span class="hel-check-detail">The whole side panel, with tabs.</span></span></label>
  </div></div><div class="hel-field-hint">A small view for a side panel or a note. A click opens the full one. Pick none for no widget.</div></div>
  <div class="hel-field is-fill"><label class="hel-field-label">Notes it reads</label><div class="hel-field-control"><input class="hel-input" placeholder="Books/**"></div></div>
</div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div></div>
```

```mockup
title: Details, vault app, narrow
width: 320
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body">
  <div class="hel-field"><label class="hel-field-label">Widget sizes</label><div class="hel-field-control"><div class="hel-check-list">
    <label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Compact</span><span class="hel-check-detail">The one thing to see at a glance.</span></span></label>
    <label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Details</span><span class="hel-check-detail">Compact, plus one breakdown.</span></span></label>
    <label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Full</span><span class="hel-check-detail">The whole side panel, with tabs.</span></span></label>
  </div></div><div class="hel-field-hint">A small view for a side panel or a note. A click opens the full one. Pick none for no widget.</div></div>
  <div class="hel-field is-fill"><label class="hel-field-label">Notes it reads</label><div class="hel-field-control"><input class="hel-input" placeholder="Books/**"></div></div>
</div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div></div>
```

### Make step, with widgets

Two new rows, only when a size is ticked.

```mockup
title: Make with widgets, normal
width: 720
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">What will be made</div></div><div class="hel-card-body"><dl class="hel-kv">
  <div class="hel-kv-row"><dt class="hel-kv-key">Kind</dt><dd class="hel-kv-value">Vault app</dd></div>
  <div class="hel-kv-row"><dt class="hel-kv-key">Name</dt><dd class="hel-kv-value">Scores</dd></div>
  <div class="hel-kv-row"><dt class="hel-kv-key">Shows in</dt><dd class="hel-kv-value"><ul><li>A tab</li><li>A side panel</li></ul></dd></div>
  <div class="hel-kv-row"><dt class="hel-kv-key">Widget</dt><dd class="hel-kv-value"><ul><li>Compact</li><li>Details</li></ul></dd></div>
  <div class="hel-kv-row"><dt class="hel-kv-key">Widget shows</dt><dd class="hel-kv-value">Compact: the score. Details: score by quarter. Option: which team.</dd></div>
</dl></div></div></div>
```

```mockup
title: Make with widgets, narrow, long text
width: 320
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">What will be made</div></div><div class="hel-card-body"><dl class="hel-kv">
  <div class="hel-kv-row"><dt class="hel-kv-key">Widget</dt><dd class="hel-kv-value"><ul><li>Compact</li><li>Details</li><li>Full</li></ul></dd></div>
  <div class="hel-kv-row"><dt class="hel-kv-key">Widget shows</dt><dd class="hel-kv-value">Compact: competition, date, status, logos, records and score. Details: score by quarter. Full: tabs for each team and team stats. Option: which team.</dd></div>
</dl></div></div></div>
```

### Decisions to lock

All are my calls.

| Decision | Choice | Instead of |
| --- | --- | --- |
| How widgets are built | A guide over views and note blocks that exist today | Waiting for a widget feature in the app |
| Where the idea flow starts | Typing the idea in a chat; Plugin Studio offers the same | Only a Plugin Studio form, which a new vault does not have |
| Idea flow's home | A new skill, `helenite-idea` | Stretching the plugin skill |
| Before building | Always drawings you approve: full view, narrow view, each widget | Building straight from the answers |
| Where the drawings go | A note, `Designs/<Name>.md`, in your vault | Only in chat |
| Wizard default | "Not sure yet", first in the list | Plugin preselected |
| Widget control | A checklist of three sizes (text, no icons) and one 3-row text box | An on/off switch, or a box per size |
| Widget placement | Details step, after "What it adds" or "Where it shows" | A step of its own |
| Empty | No size ticked: no text box, no rows on Make | Showing empty fields |

Parts reused: `choiceList`, `checkList`, `field`, `textInput`, `dropdown`, `card`, `keyValue`, `toolbar`, `button`. None missing, no new CSS.

**Not doing:** no sports or other example app; no widget API, dashboard or `ui.widget` part; no "New app" button on an empty vault (that is in the Helenite app); no tickets for the five gaps.

## 3. Tasks

| Task | What | Needs first |
| --- | --- | --- |
| HELENITEEX-5 | Widgets in the creator skills, docs and wizard | Nothing |
| HELENITEEX-7 | The idea flow: new skill, and "Not sure yet" in the wizard | HELENITEEX-5 |

### HELENITEEX-5: widgets

Paths are from the repository root; `skills/` is `packages/helenite-cc/skills/`, `studio/` is `packages/plugin-studio/src/`.

1. New `skills/helenite-plugin-creator/widgets.md`: the two widget tables and five gaps above, these rules, and the two recipes.
   - Rules: each size is designed on its own, not the full view squeezed. In a side panel draw the largest offered size that fits the pane's height; in a note `size:` picks it. Only tabs change by interaction, and a tab switch adds no Back step. A click elsewhere (or Enter) opens the full view on the same item. It has an empty state (says how to pick) and an error state. Long names truncate.
   - App recipe: add to `views` after the full view `{ id: widget, title: <Name> widget, icon: <lucide>, placement: [sidebar, embed] }`, same `entry`, branch on `api.view.id === "widget"`. Add button: `api.workspace.openApp(api.app.id, { viewId: "widget" })`. Click-through: `api.workspace.openApp(api.app.id, { params: { page, id } })` with no `viewId`. Note block body: `view: widget`, `size: compact`, `height: 160`, `team: spurs` (param values allow only `[\w.:/-]`). In a side panel pick the size from the root's height with a `ResizeObserver`; save options in `api.store`.
   - Plugin recipe: a second view type `<id>-widget` added with `getRightLeaf(false)` and `setViewState`; `registerMarkdownCodeBlockProcessor` for notes; options in `getState`/`setState` and the block body; click-through as in "Open means the full view" in `docs/dev/panes.md`.
2. `skills/helenite-plugin-creator/SKILL.md`: a **Widgets** row in the brief table (propose one when the idea is a glanceable value: score, count, next event, status); a wizard step when unclear; step 3 plans and draws each size with its empty state and click target.
3. `skills/helenite-apps/SKILL.md`, `skills/helenite-app-frameworks/SKILL.md`: a short "Widgets" paragraph each, linking the guide.
4. `docs/dev/panes.md`: a "Widgets" section; one linking sentence in `docs/dev/vault-apps.md` under "A design per pane". Run `node scripts/plugin-studio-docs.mjs`.
5. `studio/create/model.js`: `WIDGET_SIZES` (`compact`, `details`, `full`, texts as drawn); `emptyForm` adds `widgets: []`, `widgetShows: ""`; `project` returns both, `widgetShows` empty when no size is ticked or for a theme.
6. `studio/create/brief.js`: plugin row `Widgets` (sizes and `Shows: <text on one line, or "propose it">`, else "none, unless the description asks for one"); the app brief adds a widget sentence only when sizes are picked; with sizes, both say to follow `widgets.md`. With widgets and no surfaces, the plugin template is `sidebar-view`.
7. `studio/pages/create/fields.js`: one `drawWidgets(el, form, set)` for both Details; show and hide the text field in `onChange` without a redraw, so focus stays. `studio/pages/create/make.js`: the two rows.
8. Tests in `test/plugin-studio-create.test.mjs`: brief with and without widgets for plugin and app; unknown sizes dropped; text ignored with no size.

### HELENITEEX-7: the idea flow

1. New `skills/helenite-idea/SKILL.md`. Description: use first when someone describes something they want in Helenite ("I want to track…") or asks to make a new app, plugin or theme. It must stay general: no sports wording outside at most one example line. Steps:
   - **Look**: read the idea, the `[Helenite]` line and the vault's notes. Check `catalog.json` or existing apps in case it already exists. No questions yet.
   - **Recommend a kind, with one reason**: vault app for screens or data of its own; plugin to change how Helenite or notes behave (code block, command, status bar); theme for looks only; an Apps launcher entry (`apps_add_entry`) for quick access to something.
   - **One wizard** (`mcp__helenite__wizard`), up to the four steps in the table above, skipping what the request already answers; every choice has a recommendation first, with `recommended: true`; one free-text field for other ideas.
   - **Design note** `Designs/<Name>.md`, following `helenite-docs`: it opens with the recommendation in one sentence (kind, full view, other sizes, which widgets), then `mockup` blocks of the full view, the narrow view and each widget size (sizes and rules from `widgets.md`), then what needs a key or does not exist yet. A theme draws a sample screen in light and dark.
   - **Approve** with `mcp__helenite__ask` and `review`; in a queue session, through `queue_close` questions. Build nothing before approval.
   - **Hand over**: app to `helenite-app-frameworks`, plugin to `helenite-plugin-creator` (its brief and wizard already answered), theme to `docs/dev/themes.md`; then `helenite-build-workflow`.
2. `packages/helenite-cc/prompts/addendum.md`: a new idea loads `helenite-idea` first. Replace the "propose the app's sections, then build" sentence and the plugin-from-an-idea bullet accordingly.
3. `skills/helenite-app-frameworks/SKILL.md`, `skills/helenite-plugin-creator/SKILL.md` (descriptions and a first line) and `skills/helenite-build-workflow/SKILL.md` (step 1): point to `helenite-idea` for a new idea without an approved design.
4. `packages/helenite-cc/test/plugin.test.mjs`: add the skill to the list, count 12, and assert it names the wizard, `mockup`, `recommended` and the approval step, and that the addendum names it.
5. `studio/create/model.js`: `KINDS` gains `{ value: "idea", text: "Not sure yet" }` first and as `emptyForm`'s kind; `stepsOf("idea")` is `kind, about, make`; `project` requires only a description (`errors.description`), no name, id or folder; `reachable` honours it.
6. `studio/create/brief.js`: for `idea`, a short brief (the idea word for word, "Load the helenite-idea skill", no scaffold command); `initiativeTitle` is "Make: <first line of the idea, at most 60 characters>".
7. `studio/pages/Create.jsx` (default kind, step labels "Idea" and "Your idea", error check), `pages/create/fields.js` (`drawAbout` for an idea), `pages/create/make.js` (two summary rows, the paragraph as drawn, no terminal or Load cards).
8. `docs/dev/getting-started.md`: a short "Start from an idea" section at the top, outside the run `sh` blocks. `packages/plugin-studio/app.md`: mention the idea choice. Run `node scripts/plugin-studio-docs.mjs`.
9. Tests: `test/plugin-studio-create.test.mjs` (idea steps, required description, brief) and `packages/plugin-studio/test/app.test.jsx` (walk the three steps; tests that relied on Plugin being the default now say `kind=plugin`).

### How to check (both)

- `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm check:size`, `node scripts/design-check.mjs packages/plugin-studio`.
- Create page: each screen above at normal and narrow width, light and dark; Back and Forward walk the steps.
- Read each changed skill once: every call it names exists.
- For the idea flow, in an empty vault with the new skills, type an idea unrelated to sports and confirm: a recommended kind with a reason, a wizard with recommendations, a design note with drawings, and nothing built before approval. If the build session cannot load its own skills, say so and leave this run to the user.
