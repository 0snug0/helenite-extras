# Cmd+click opens a background tab (HELENITEEX-68)

Cmd/Ctrl+click on a link will open the target in a new tab behind the current one, as Chrome does. Please approve the approach and the three decisions below.

## Why

"In Chrome a Cmd+click opens a tab but you stay on the same page. In Helenite it opens the tab and you leave the tab you clicked from."

The cause is in the app repo (`~/Personal/helenite`), not in this repo. This repo only passes a flag:

- `Workspace.getLeaf('tab')` calls `createLeafInTabGroup`, which always runs `group.selectTab(leaf)`.
- `WorkspaceLeaf.openFile` then sets `active: inRoot`, and `setViewState` calls `setActiveLeaf(..., {focus: true})`.
- `Keymap.isModEvent` returns `'tab'` for Cmd/Ctrl and ignores Shift.

## What changes for them

| Click | Today | After |
| --- | --- | --- |
| Plain click | Opens in the current tab | Unchanged |
| Cmd/Ctrl+click | New tab, switches to it | New tab behind, you stay |
| Cmd/Ctrl+Shift+click | Same as Cmd+click (Shift ignored) | New tab, switches to it (Chrome's foreground tab) |
| Cmd/Ctrl+Alt+click | Opens to the right | Unchanged |
| Cmd/Ctrl+Alt+Shift+click | New window | Unchanged |
| Middle-click | New tab, switches to it | New tab behind, as Chrome |

Applies to links in notes (reading view and the editor), property links, vault app links and Dataview-style views. "Open in new tab" in the link context menu and every other call to `getLeaf('tab')` keep focusing the new tab.

## Decisions

1. **Where the change lives (my call).** Chosen: an opt-in background flag on `openLinkText`, set by the modifier-click callers. Rejected: making `getLeaf('tab')` open in the background for everyone. Obsidian plugins call `getLeaf('tab')` and expect focus, and the change would also break the context menu and the chat and docs links that open tabs on purpose.
   - `openLinkText(linktext, sourcePath, 'tab', { active: false })` already has the field (`OpenViewState.active`). The build makes `openLinkText` honour it for a new tab: create the leaf without `selectTab`, open the file with `active: false`, leave `activeLeaf` unchanged.
2. **Cmd+Shift+click opens and focuses (my call, matches Chrome).** One helper in the app, next to `Keymap.isModEvent`, returns the pane type and whether to stay: `{ pane: 'tab', background: true }` for Mod, `{ pane: 'tab', background: false }` for Mod+Shift. Callers that today pass `isModEvent(evt)` to `openLinkText` (reading-view links in `render-glue.ts`, `core-properties/render.ts`, the editor's internal-link click) use it. The file explorer, switcher and ribbon keep their behaviour: they are not links.
3. **Vault app API (my call).** `api.workspace.openNote(path, { newTab })` keeps meaning "new tab, focused", because agents and existing apps rely on it. Add `background?: boolean` (only with `newTab`). The movie-tv templates pass `background: !e.shiftKey` on a modifier-click and `openLinkText(path, src, 'tab', { active: false })` for the Dataview views. `core-app-host` forwards `background` to `openLinkText`.

## Files

- App repo: `packages/obsidian-api/src/workspace/{leaves,workspace}.ts` (background open), `core/keymap.ts` (helper), `render-glue.ts`, `plugins/core-properties/src/render.ts`, the editor's internal-link click handler (find it: `packages/editor/src/links.ts` only handles web links), `plugins/core-app-host/src/{main,api}.ts`, `packages/apps-runtime/src/host/types.ts`.
- This repo: `templates/movie-tv/99_Internal/Views/{movie-calendar,movie-recs,movie-row,tv-home}/view.js`, `templates/movie-tv/Apps/Media/pages/home/index.js` (and the other pages that pass `newTab`), `packages/ui-kit/src/bridge.ts` (the `openNote` option type), `docs/site/build/app-api.mdx` and `docs/dev/vault-apps.md` (describe `newTab` and `background`), `packages/helenite-cc/skills/helenite-apps/SKILL.md` if it names the option.
- Regenerate `packages/types/helenite.d.ts` with `pnpm --filter @helenite/types build`; never edit it by hand.

## Steps

1. App repo: background open in `getLeaf`/`openLinkText` and the Mod helper, with a test in `packages/obsidian-api/test` (Cmd+click: new leaf exists, `activeLeaf` and selected tab unchanged; Cmd+Shift+click: new leaf active; plain click: current tab reused).
2. App repo: wire render-glue, properties, the editor's internal links and `core-app-host` (`background`), with a `core-app-host` test beside `view-page.test.ts`.
3. This repo: update the templates, `bridge.ts` type, docs; regenerate the types.
4. Check: `pnpm test`, `pnpm typecheck`, `pnpm check:size` in both repos; in the running app, Cmd+click a note link, a property link and a movie-tv link and confirm the tab stays; Cmd+Shift+click switches; plain click is unchanged.

## Not doing

Changing the file explorer, switcher, ribbon or context-menu "Open in new tab". Changing web-link Cmd+click (it already opens the browser in the background through `window.open`).

## Open

None. Both Shift behaviours above are my call; say so if you want Cmd+Shift to do something else.
