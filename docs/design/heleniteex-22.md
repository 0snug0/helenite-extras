# HELENITEEX-22: rebuild the GitHub plugin as one reactive view plus widgets

Approve this design: one `github` view that works at any width, a side-panel widget and a note code block, and a global plugin with per-vault settings.

## 1. Engineering review

**Today** (`catalog/plugins/github`, 789 lines): two view types. `github-sidebar` lists PRs and commits (`sidebar-view.ts`). `github-detail` shows one item in two columns (`detail-view.ts`, `detail-body.ts`). `gh.ts` shells out to `gh` and `git`; `parse.ts` is pure and tested. Settings are one global `data.json`. The sidebar is a second view type, which `docs/dev/panes.md` says to avoid: dragging the tab leaves the wrong layout.

**Approach (chosen): one view type `github` whose state is the screen.** State is `{ screen: 'pulls' | 'commits' | 'pull' | 'commit', number?, sha? }`. Every move calls `leaf.setViewState`, so Back and Forward walk lists and details. The view draws from a shared data store and picks its layout with `ui.watchPane` (compact in a side panel or under 400px) and a container query for the detail columns.

| Option | Verdict |
| --- | --- |
| Keep two views, add `ui.watchPane` to each | Rejected: two view types is the pattern `panes.md` warns against; the sidebar stays a cut-down view |
| **One `github` view, screen in state, plus separate widgets** | **Chosen**: matches the core Work queue plugin (full view at any width, widget apart) |
| Merge widgets into the one view with a `size` mode | Rejected: widgets are designed size by size and add no Back steps |

**Widgets** are a second view type `github-widget` (right sidebar) and a code block `github-widget`. The side panel picks `small`, `medium` or `large` from its height with a `ResizeObserver`. The note block reads `size:` and options from its body. A click anywhere (Enter or Space too) calls one helper, `openGithub(app, state)`, which finds or makes a `github` leaf outside the side panels and sets its state.

**Scope.** The plugin stays in `catalog/plugins/github` and installs globally (Home's plugins folder). Global `data.json` holds defaults. A per-vault override file at `<configDir>/github.json` (repo folder, PR state, limits) wins when present. `gh` CLI auth is unchanged: no token is stored. Packaging as a core plugin inside the Helenite app is outside this repo and is not done here.

**Risks**
- Back must not grow when a tab, a refresh or a widget redraw happens. Only a screen change sets view state with history.
- Scroll position must survive refresh and Back. The list keeps `scrollTop` in the view and restores it after a redraw.
- `gh pr list` and `git log` are slow. One store caches by repo, de-duplicates in-flight calls and lets the view, the widgets and the status bar share results.
- Several widgets in one note must not each run `gh`. The store covers this.
- The 500-line limit: split into `view/`, `screens/`, `widget/`, `store.ts`, `nav.ts`, `settings*.ts`.

## 2. Design

Parts reused (all exist): `ui.toolbar` (sticky), `ui.tabs`, `ui.button` (icon, tooltip), `ui.moreButton`, `ui.listGroup`, `ui.listRow`, `ui.statusText`, `ui.keyValue`, `ui.card`, `ui.thread`, `ui.sectionHeading`, `ui.disclosure`, `ui.emptyState`, `ui.errorState`, `ui.loadingState`, `ui.callout`, `ui.chip`. **No missing parts.** One new rule of our own: the widget frame (`.github-widget`, a clickable card with a `role="button"`), made from tokens only.

### Lists (PRs and commits), normal width

```mockup
title: github view, list, main tab
width: 760
height: 420
<div style="display:flex;flex-direction:column;height:100%">
  <div class="hel-toolbar" style="position:sticky;top:0">
    <div class="hel-tabs">
      <button class="hel-tab is-active">Pull requests <span class="hel-tab-badge">12</span></button>
      <button class="hel-tab">Commits <span class="hel-tab-badge">30</span></button>
    </div>
    <span style="flex:1"></span>
    <button class="hel-button clickable-icon" aria-label="Refresh" title="Refresh">&#8635;</button>
    <button class="hel-button clickable-icon" aria-label="Open on GitHub" title="Open on GitHub">&#8599;</button>
  </div>
  <div class="hel-list-group">
    <div class="hel-list-group-header"><span class="hel-list-group-title">Open</span><span class="hel-list-group-count">12</span></div>
    <div class="hel-list-group-body">
      <div class="hel-list-row"><div class="hel-list-row-title">#98 Rebuild GitHub plugin</div><span class="hel-status-text is-success">open</span><div class="hel-list-row-meta">5 min ago</div><div class="hel-list-row-sub">0snug0 · github-rebuild</div></div>
      <div class="hel-list-row"><div class="hel-list-row-title">#97 Fix tooltip overflow</div><span class="hel-status-text is-default">draft</span><div class="hel-list-row-meta">2 h ago</div><div class="hel-list-row-sub">0snug0 · tooltip-fix</div></div>
    </div>
  </div>
</div>
```

### Lists, narrow (side panel, about 300px)

```mockup
title: github view, list, side panel
width: 300
height: 420
<div style="display:flex;flex-direction:column;height:100%">
  <div class="hel-toolbar" style="position:sticky;top:0">
    <div class="hel-tabs">
      <button class="hel-tab is-active">PRs <span class="hel-tab-badge">12</span></button>
      <button class="hel-tab">Commits</button>
    </div>
    <span style="flex:1"></span>
    <button class="hel-button clickable-icon" aria-label="Refresh" title="Refresh">&#8635;</button>
    <button class="hel-button clickable-icon" aria-label="More" title="More">&#8943;</button>
  </div>
  <div class="hel-list-group-body">
    <div class="hel-list-row"><div class="hel-list-row-title">#98 Rebuild GitHub plugin</div><span class="hel-status-text is-success">open</span><div class="hel-list-row-meta">5 min ago</div></div>
    <div class="hel-list-row"><div class="hel-list-row-title">#97 Fix tooltip overflow</div><span class="hel-status-text is-default">draft</span><div class="hel-list-row-meta">2 h ago</div></div>
  </div>
</div>
```

At normal width the toolbar shows Refresh and Open on GitHub as icons. Narrow keeps Refresh and moves the rest behind `ui.moreButton`; the tab label shortens ("PRs"). Nothing is removed.

### Detail (a pull request or a commit), normal width

```mockup
title: github view, pull request detail, main tab
width: 760
height: 420
<div style="display:flex;flex-direction:column;height:100%">
  <div class="hel-toolbar" style="position:sticky;top:0">
    <span class="hel-status-text is-success">open</span><b>#98 Rebuild GitHub plugin</b>
    <span style="flex:1"></span>
    <button class="hel-button clickable-icon" aria-label="Refresh" title="Refresh">&#8635;</button>
    <button class="hel-button clickable-icon" aria-label="Open on GitHub" title="Open on GitHub">&#8599;</button>
  </div>
  <div style="display:flex;flex:1;min-height:0;gap:var(--size-4-4)">
    <div style="flex:0 0 240px;overflow:auto"><div class="hel-list-group-title">Facts</div>Review: approved<br>Changes: +420 −310<br>Files: 14
      <div class="hel-list-group-title">Checks</div><div class="hel-list-row"><div class="hel-list-row-title">build</div><span class="hel-status-text is-success">success</span></div></div>
    <div style="flex:1;overflow:auto"><div class="hel-list-group-title">Description</div><p>One reactive view and widgets.</p><div class="hel-list-group-title">Comments</div><div class="hel-empty">No comments yet.</div></div>
  </div>
</div>
```

### Detail, narrow

```mockup
title: github view, pull request detail, side panel
width: 300
height: 420
<div style="display:flex;flex-direction:column;height:100%">
  <div class="hel-toolbar" style="position:sticky;top:0">
    <span class="hel-status-text is-success">open</span><b>#98</b>
    <span style="flex:1"></span>
    <button class="hel-button clickable-icon" aria-label="Refresh" title="Refresh">&#8635;</button>
    <button class="hel-button clickable-icon" aria-label="More" title="More">&#8943;</button>
  </div>
  <div style="overflow:auto;flex:1">
    <div class="hel-list-group-title">Rebuild GitHub plugin</div>
    <div class="hel-list-group"><div class="hel-list-group-header"><span class="hel-list-group-title">Facts and checks</span><span class="hel-list-group-count">1</span></div></div>
    <div class="hel-list-group-title">Description</div><p>One reactive view and widgets.</p>
    <div class="hel-list-group-title">Comments</div><div class="hel-empty">No comments yet.</div>
  </div>
</div>
```

Wide: two columns that scroll on their own (as today). Narrow: one column; Facts and Checks fold into a collapsed `ui.disclosure` above the description. Back returns to the list with its scroll kept.

### Widgets: small, medium, large (side panel, about 300px wide)

```mockup
title: github-widget in the side panel, three sizes
width: 300
height: 640
<div style="display:flex;flex-direction:column;gap:var(--size-4-3)">
  <div class="hel-card" role="button" tabindex="0" style="height:160px"><div class="hel-card-head"><span class="hel-card-title">github-rebuild</span></div><div class="hel-card-body"><span class="hel-status-text is-success">PR #98 open</span><br>3 checks passing · 12 open PRs</div></div>
  <div class="hel-card" role="button" tabindex="0" style="height:280px"><div class="hel-card-head"><span class="hel-card-title">github-rebuild</span></div><div class="hel-card-body"><span class="hel-status-text is-success">PR #98 open</span> · 12 open PRs
    <div class="hel-list-row"><div class="hel-list-row-title">#97 Fix tooltip overflow</div><div class="hel-list-row-meta">2 h</div></div>
    <div class="hel-list-row"><div class="hel-list-row-title">#95 Docs sweep</div><div class="hel-list-row-meta">1 d</div></div></div></div>
  <div class="hel-card" role="button" tabindex="0"><div class="hel-card-head"><span class="hel-card-title">GitHub</span></div><div class="hel-card-body">
    <div class="hel-tabs"><button class="hel-tab is-active">PRs</button><button class="hel-tab">Commits</button></div>
    <div class="hel-list-row"><div class="hel-list-row-title">#98 Rebuild GitHub plugin</div><div class="hel-list-row-meta">5 min</div></div>
    <div class="hel-list-row"><div class="hel-list-row-title">#97 Fix tooltip overflow</div><div class="hel-list-row-meta">2 h</div></div></div></div>
</div>
```

Small: branch, its PR status, two counts (one line each). Medium: small plus the two latest PRs. Large: tabs (PRs, Commits), a list that fills the panel. A tab switch adds no Back step. A row click opens that item in the full view; any other click opens the list. In a note, the same cards use `size:` from the block body. A small widget is also drawn at narrow width: a 300px card is its normal width.

### Empty, error, long text

| State | Shows |
| --- | --- |
| No PRs / no commits | `ui.emptyState` "No pull requests." / "No commits." with the filter named |
| `gh` missing or signed out | `ui.errorState` with the existing `explain()` text and a retry icon |
| Not a git repository | `ui.errorState` naming the folder and pointing to Settings |
| Widget, nothing to show | Small card: "No pull request for this branch." plus the open-list click |
| Long titles | One line, ellipsis, full text in the tooltip |

## Decisions to lock

| Decision | Choice | Whose |
| --- | --- | --- |
| Views | One `github` view, screen in state; `github-sidebar` and `github-detail` removed | my call |
| Placement | Main tab or side panel, same view; command "Open in right sidebar" and a pane-menu item | my call |
| Header buttons | Icons with tooltips, sticky toolbar; Refresh, Open on GitHub; rest behind `moreButton` when narrow. No New button (nothing to create) | my call |
| One line or several | List rows: title + status + age on one line, author and branch as the sub line (wide); narrow drops the sub line | my call |
| Empty | Named empty state per list; widget says what to do | my call |
| Widget sizes | `small`, `medium`, `large` as above; `size:` and `repo:` / `state:` in the note block body | my call |
| Scope | Global plugin, per-vault override in `<configDir>/github.json`; `gh` auth unchanged; in-app core packaging is not part of this | my call |
| Status bar | Kept (branch and PR) and reads from the shared store | my call |

## Not doing

- Core-plugin packaging inside the Helenite app (needs the app repo).
- A user-arranged dashboard, an "Add widget" list or a host-drawn options form (not supported yet, see `widgets.md`).
- Creating or merging PRs, review actions.

## 3. Tasks

| Task | Title (reworked) | Needs first |
| --- | --- | --- |
| HELENITEEX-23 | GitHub plugin foundation: navigation state, shared store, `openGithub`, per-vault settings | none |
| HELENITEEX-24 | Single reactive `github` view with Back/Forward (lists, details, compact layout) | 23 |
| HELENITEEX-25 | GitHub widgets: `github-widget` side-panel view and code block | 23 |
| HELENITEEX-26 | Settings page, docs, checks and live verification | 24, 25 |

24 and 25 run in parallel once 23 lands. 23 holds the contracts they share: the `GithubState` type, `openGithub(app, state)`, the store (`getPulls`, `getCommits`, `getPull`, `getCommit`, `subscribe`) and the settings loader.

## Checks

`pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm check:size`, `node scripts/design-check.mjs catalog/plugins/github`; in Helenite: drag the tab from 1200 to 300px and back, Back and Forward through list, PR and commit, `view_screenshot` each screen at both widths in light and dark, three widget sizes, empty and error states, `plugin_logs` clean.
