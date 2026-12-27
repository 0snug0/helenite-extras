---
name: helenite-build-workflow
description: Use whenever building or changing a Helenite app, plugin or theme. Sets the default workflow and UI checklist (scroll kept on refresh, sticky table headers, Lucide status icons, secondary metadata behind tooltips, collapsible run trees, icon buttons with tooltips, header overflow menu, aligned and unclipped lists, Back/Forward, merge to main) so those details are right by default. Use it unless the user asks for a different approach.
---

# Helenite app and plugin build workflow

The full workflow and checklist is in `docs/dev/app-build-workflow.md` in helenite-extras. Read it before you build. The steps and checklist below are the default. Build that way unless the user asks for something else, and then do what they ask.

1. A new idea with no approved design starts with `helenite-idea`, which picks the kind and gets drawings approved. Then load the skill for what you are building: `helenite-app-frameworks` for a new app (`helenite-apps` for the manifest and api), `helenite-plugin-creator` for a new plugin (`helenite-plugins` for the API).
2. Put each part where it belongs. A project app is `Apps/<Name>/`, source and all (its build writes the git-ignored `build/`), and a project plugin is `<configDir>/plugins/<id>/`. Which copy of the project you write depends on the session:
   - **A ticket session** (it runs in a git worktree) creates and edits everything in its own worktree, new `Apps/<Name>` folders and `.helenite/plugins/<id>` folders included, commits it and merges. Never write into the project's own checkout. Scaffold an app into `<your worktree>/Apps/<Name>` with create-helenite; write a plugin's `manifest.json` and `main.js` into your worktree yourself (`plugin_scaffold` writes into the project, so do not use it here).
   - **A chat session with no ticket** writes into the project itself: `<vault>` is the root in the `[Helenite]` context line or `helenite_context` (scaffold the app into `<vault>/Apps/<Name>`, let `plugin_scaffold` write the plugin, `app_reload` builds the app).

   A plugin project (`--template plugin`) stays outside the project. Code in a git repository (Helenite itself, a published plugin) is built on a ticket branch, not the main checkout.
3. Apply the UI checklist as you build, not after.
4. Make it live. Reload the app or plugin (`app_reload` / `plugin_reload`). A ticket session merges first, because Helenite loads from the project, not from your branch: build and test in the worktree, commit, call `queue_merge`. When it answers `status: "doing"` with a build result, Helenite has merged and built your change; check it live now (step 5), then call `queue_close` with outcome done. If something is wrong, fix it in the worktree, commit and call `queue_merge` again. Other code in a git repository is merged to `main` first too: a change that is not on `main` is not done.
   **Before the merge**, look at your change in a hidden test copy of Helenite, which the user never sees: `scratch_open` with the folders you built in `plugins` (a core plugin, a project plugin or an app; `build` for a change to Helenite's own app), `scratch_do` to open a note, view, app or Settings page and to click, right-click, hover, select text and press keys, and `scratch_shot` for pictures (`width` 380 for a narrow pane, `theme` for light and dark). It has made-up notes and tickets, no sign-ins, and starts no sessions. Agent sessions cannot open the user's own Settings, so look at Settings pages there too. Never ask the user to click, hover or resize for you.
5. Before saying it is done, take a `view_screenshot` of each screen you touched (target `helenite-app` for an app, the view type for a plugin view), walk the screens with the tab's Back and Forward buttons, read `plugin_logs` with the app or plugin id, and report what the logs showed (an empty list is "no errors") and which checklist rows you checked. An app that asks for permissions shows a prompt on first open: never answer it. Say in your closing summary that the user is asked when they first open it.
   A check you cannot run (it needs the user's account, another computer, a real build) is not a question: list it in the closing summary under "**Not checked**" with its reason, and leave that heading out when everything was checked.
6. Closing a ticket: it never dead-ends. A thing asked for is done only when it exists, not when it is planned or scripted. Work left over from a proposal, list, plan or design gets one task per item in an initiative, or a `queue_close` question on which to build. End the closing note with what the user needs to do next, or "Nothing for you to do".
7. Keep to the code rules: no hand-written source file over 500 lines, checked with `npm run check:size` or the checker `helenite-apps` and `helenite-plugins` name.

Checklist, every screen:

- **Scroll:** background refresh keeps scroll position. Switching tabs keeps each tab's own scroll. Tabs stay anchored at the top of the view and never scroll away with the content (example: a Runs / Logs tab bar that stays put while a long run list scrolls).
- **Chrome:** no page title that repeats the tab name, and no helper wording.
- **Actions:** prefer an icon to a word: a common action is an icon-only Lucide button with a tooltip that shows after about 0.5 s (new or add `plus`, edit `pencil`, run or start `play`, pause `pause`, stop `square`, open the full view `arrow-up-right`). Words only where no icon is clear. No emoji. New (or add) is always the last button at the top right.
- **Figures:** a row of headline numbers stays on one line; if it cannot, one per line, label then value.
- **Tooltips:** fully readable at any pane width. They wrap to the viewport (`max-width: min(28em, calc(100vw - 8px))`) and stay 4 px inside every edge, going above when there is no room below. Never cut at the app's border. Use `title` or `aria-label` (every app frame shows them as `ui.tooltip`), `showTooltip` from `@helenite/ui-kit` for a label at a place, `setTooltip` in a plugin; never draw your own.
- **Header:** the title never hides action buttons. Show at most 2 actions, then a `...` menu. The primary link sits at the far right and never moves. The `...` menu closes on click-away and looks like a button.
- **Projects:** two words only, "All projects" and the project's name, and no control unless the screen holds more than one project. Then `ui.projectFilter` is first in the header and the whole page follows it. A setting one project may change is declared in the manifest (`helenite.settings`); access is `ui.settings.vaultScope`. Never build your own switch.
- **Lists:** the list pane is wide enough to read. Clicking a row selects it. Overdue rows are red, with no tag. Inline actions are icons. Nothing is clipped.
- **Alignment:** text columns are left-aligned in every row.
- **Status:** severity is colored dots, not words. Sources are shown as logos. Status is shown with Lucide icons, never emoji (example: `circle-check` for done, `circle-x` for failed, not a check or cross emoji).
- **Scroll panes:** the table and each side bar scroll independently (example: scrolling the run table does not move the filter side bar). Table headers and filters stay sticky at the top of the table area (example: the column headers and status filter stay visible while rows scroll).
- **Metadata:** keep the main metadata list to what identifies the item. Secondary metadata goes behind a modal or tooltip, not in the list (example: show file, questions and status inline; show total cost, tokens in/out and per-step cost in a tooltip or a "Details" modal, not as extra inline items).
- **Nested runs:** show nested runs as collapsible trees. Errors also show at the top level, so a failed child run is visible without expanding the tree (example: the parent row shows a `circle-x` icon and "1 failed" while collapsed).
- **Tables:** consistent row height, long names truncated, user-resizable columns saved between reloads.
- **Content:** rendered, not raw markdown. Long bodies scroll independently of the list. Collapsible sections collapse from their header, the same way for every section.
- **Sections:** no empty sections. Panels that offer an action show only when there is something to act on.
- **Links:** Slack links open the Slack desktop app. Ignore signature URLs in email.
- **Navigation:** Back and Forward work, so each screen reports to the tab history. Never draw a Back button; report each screen with `api.view.page` and let the tab's Back and Forward walk it.
