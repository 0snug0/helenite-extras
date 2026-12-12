# HELENITEEX-29: the gitignore note must not move the UI

Approve this design: the note becomes a transient toast over the content, and one list drives both the `.gitignore` and the message.

## Why

When Helenite writes the managed `.gitignore` block, it inserts an info callout (`.helenite-gitignore-note`) as a block inside `.workspace-split`. Everything below it jumps down. The text also reads "Added 6 paths… `.agents/` isn't in .gitignore", so the paths written and the paths the note worries about disagree.

Cause of the disagreement: `rules/vault-gitignore.json` (the one catalog, read by `ensureGitignore`) has no `.agents/` entry, so `unknownDotFolders` reports it as "not ignored" right after the block was written.

## What changes for them

Now: a callout pushes the layout. After: a `ui.notice` toast floats at the bottom of the window, over the content, and fades after a few seconds. Nothing else moves.

```mockup
title: Now — inline callout pushes the workspace down
width: 720
height: 260
<style>
.m-ws{display:flex;flex-direction:column;border:1px solid var(--background-modifier-border);height:240px}
.m-hd{padding:6px 10px;border-bottom:1px solid var(--background-modifier-border);color:var(--text-muted)}
.m-body{display:flex;flex:1}
.m-side{width:140px;padding:8px;border-right:1px solid var(--background-modifier-border);color:var(--text-muted)}
.m-main{flex:1;padding:8px}
</style>
<div class="m-ws">
  <div class="m-hd">Tabs</div>
  <div class="helenite-gitignore-note" style="padding:6px">
    <div class="hel-callout" data-callout="info"><div class="hel-callout-text">Added 6 paths to .gitignore to keep Helenite and agent files out of git. .agents/ isn't in .gitignore.</div></div>
  </div>
  <div class="m-body"><div class="m-side">Files</div><div class="m-main">Note content (pushed down)</div></div>
</div>
```

The callout takes its own row, so the sidebar and note shift down.

```mockup
title: After — toast over the content, layout untouched (normal width)
width: 720
height: 260
<style>
.m-ws{position:relative;display:flex;flex-direction:column;border:1px solid var(--background-modifier-border);height:240px}
.m-hd{padding:6px 10px;border-bottom:1px solid var(--background-modifier-border);color:var(--text-muted)}
.m-body{display:flex;flex:1}
.m-side{width:140px;padding:8px;border-right:1px solid var(--background-modifier-border);color:var(--text-muted)}
.m-main{flex:1;padding:8px}
.m-toast{position:absolute;left:50%;transform:translateX(-50%);bottom:12px;max-width:min(520px,calc(100% - 8px));display:flex;gap:8px;align-items:flex-start;padding:8px 12px;background:var(--background-secondary);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);color:var(--text-normal)}
</style>
<div class="m-ws">
  <div class="m-hd">Tabs</div>
  <div class="m-body"><div class="m-side">Files</div><div class="m-main">Note content (stays put)</div></div>
  <div class="m-toast"><span>Added 6 paths to .gitignore to keep Helenite and agent files out of git.</span><button class="hel-button" aria-label="Show paths" title=".helenite/, .obsidian/, .trash/, /Chats/, .agents/, .scratch/">list</button></div>
</div>
```

```mockup
title: After — narrow pane with long text
width: 320
height: 260
<style>
.m-ws{position:relative;display:flex;flex-direction:column;border:1px solid var(--background-modifier-border);height:240px}
.m-hd{padding:6px 10px;border-bottom:1px solid var(--background-modifier-border);color:var(--text-muted)}
.m-main{flex:1;padding:8px}
.m-toast{position:absolute;left:50%;transform:translateX(-50%);bottom:12px;width:calc(100% - 8px);box-sizing:border-box;display:flex;gap:8px;align-items:flex-start;padding:8px 12px;background:var(--background-secondary);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);color:var(--text-normal);overflow-wrap:anywhere}
</style>
<div class="m-ws">
  <div class="m-hd">Tabs</div>
  <div class="m-main">Note content (stays put)</div>
  <div class="m-toast"><span>Added 14 paths to .gitignore to keep Helenite and agent files out of git: .helenite/, .obsidian/, .trash/, /Chats/, .omc/, .claude/worktrees/ and 8 more.</span></div>
</div>
```

Look at: the content area is identical before and after the toast; at narrow width the toast keeps 4 px inside each edge and wraps.

## Decisions (my call; none was asked of the user)

| Decision | Choice | Alternative and cost |
|---|---|---|
| Placement | Overlay toast at the bottom, centred, over content | Fixed-height strip: still reserves space, so the UI shifts once at start |
| Mechanism | The design system's `ui.notice` (no hand-rolled toast); no new part | A callout in a reserved slot |
| Icon or text | Text only; there is nothing icon-clear for "paths added". Optional `list` action only if it fits (see open point) | Icon-only: ambiguous |
| One line or several | Wraps to as many lines as needed, max width 520 px, `overflow-wrap: anywhere`; the path list is summarised ("and N more") | One line with ellipsis: hides the point |
| Empty | Nothing is shown when no path was added (`added` is empty); the "isn't in .gitignore" sentence is never shown for a path that was just written | — |
| Duration | Default `ui.notice` timeout (auto-hide, click to dismiss) | `timeoutMs: 0`: stays until clicked, noisier |
| Hover text | The full path list as `title`, drawn by the host tooltip, which wraps to the pane | A hand-drawn tooltip is flagged by `design-check` |

`ui.*` parts reused: `ui.notice` (toast). Parts missing: none.

## Same list for the note and the file

- Add `.agents/` to `rules/vault-gitignore.json` (under `shared`, next to `.scratch/`; `agents` keys are harness ids, and `.agents/` is a shared folder).
- The message is built from the `added` array that `ensureGitignore` already returns: count is `added.length`, the list is `added`. The second sentence ("X isn't in .gitignore") comes only from `unknownDotFolders`, which already excludes catalog paths, so once `.agents/` is in the catalog it cannot appear for it.
- The `IGNORED` list in `packages/create-helenite/adopt.mjs` is a different thing (the app folder's own `.gitignore`: `node_modules/`, `build/`). Leave it; the ticket's pointer there is a false lead.

## Where the work lands

| Part | Where | In this repo? |
|---|---|---|
| `.agents/` in the catalog, regenerated template `.gitignore` files (`node scripts/vault-gitignore.mjs --write`), test | `rules/vault-gitignore.json`, `test/vault-gitignore.test.mjs` | Yes |
| Replace the inline `.helenite-gitignore-note` with `ui.notice`, built from `added` | Helenite app (not in this repo) | No: file a follow-up there |

## Steps

1. Add `.agents/` to the catalog; regenerate templates; extend the test: every catalog path is in `ensureGitignore(...).added` on an empty file, and `unknownDotFolders(['.agents'], text, catalog)` is empty.
2. In the app: replace the inline block with `ui.notice`, using a helper that formats count and list from `added`; show nothing when `added` is empty.
3. Check at normal and narrow width, light and dark, with a long path list; hover the toast. `view_screenshot` each; run `pnpm test`, `pnpm check:size`, the design check; report `plugin_logs`.

## Not doing

Changing which agents are in the catalog beyond `.agents/`; a settings toggle for the toast.

## Open

The app side is outside this repo. If the build session cannot reach it, it ships step 1 here and files step 2 for the app.
