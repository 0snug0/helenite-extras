# App and plugin build workflow

Apps, plugins and themes built with Helenite start from one default workflow and one UI checklist. The checklist is how the workflow is built in by default. It is not enforced by tests. Anyone who wants to build a different way can do so.

The skill `helenite-build-workflow` makes agents follow this doc by default.

## Why

Common problems in Helenite apps, from real work on two dashboard apps:

- Finished changes were lost when worktrees were not merged to `main`. Later sessions overwrote them.
- A page scrolled back to the top on each background refresh (about every 30 seconds).
- Small UI details had to be asked for one at a time: alignment, icons instead of words, tooltip delay, clipped buttons, wrapped columns.

## Workflow

1. **Start.** Load the skill for what you are building (`helenite-apps`, `helenite-app-frameworks` or `helenite-plugins`). Read the ticket and any earlier notes first.
2. **Put each part where it belongs.** A project app is `Apps/<Name>/` (`src/` is committed; `build/` and `node_modules/` are git-ignored; Helenite builds it on Reload and after a merge) and a project plugin is `<configDir>/plugins/<id>/`. A queue ticket session runs in a git worktree: it creates and edits all of them in its worktree, commits and merges, and never writes into the project's own checkout. A chat session with no ticket writes into the project itself (the root in the `[Helenite]` context line or `helenite_context`). A plugin project's source stays outside the project. Code in a git repository (Helenite, a published plugin) is built on a ticket branch.
3. **Apply the checklist as you build.** It is cheaper to build it in than to fix it after.
4. **Make it live.** Reload the app or plugin. Helenite loads from the project, not from a branch, so a ticket session builds and tests in its worktree, then merges first (`queue_merge`). When the answer says the ticket stays in Doing, Helenite has merged and built: check it live.
5. **Check the result.** Take a screenshot of each screen you touched (`view_screenshot`, or `scratch_shot` in a hidden test copy of Helenite, which also shows work that is not merged yet), walk them with Back and Forward, and read `plugin_logs` for the app or plugin. Say which checklist rows you verified and what the logs showed. Never answer an app's permission prompt for the user. If something is wrong, fix it and merge again.
6. **Close the ticket** with a note that lists the checklist rows verified and ends with what the user needs to do next, or "Nothing for you to do" ([Closing a queue ticket](../../rules/build-rules.md#closing-a-queue-ticket)).

## UI checklist

Every screen, every time:

| Area | Rule |
|---|---|
| Scroll | Background refresh keeps scroll position. Switching tabs keeps each tab's own scroll. Tabs stay anchored at the top of the view and never scroll away with the content (example: a Runs / Logs tab bar stays put while a long run list scrolls). |
| Page chrome | No page title that repeats the tab name. No helper wording like "Email to triage". |
| Actions | Prefer an icon to a word: a common action is an icon-only Lucide button with a tooltip that shows after about 0.5 s (new or add `plus`, edit `pencil`, run or start `play`, pause `pause`, stop `square`, open the full view `arrow-up-right`). Words only where no icon is clear, in mockups too. No emoji. New (or add) is always the last button at the top right; other header buttons sit to its left. |
| Figures | A row of headline numbers stays on one line. If it cannot, one per line, label then value, never an uneven grid. |
| Tooltips | Fully readable at any pane width: they wrap to the viewport and stay 4 px inside every edge, going above when there is no room below. Never cut at the app's border. Only when they add something: a label whose words are all on screen shows nothing, and cut text shows in full (the table under [Hovers](../../rules/build-rules.md#hovers)). Use `title` or `aria-label` (an app frame shows `ui.tooltip`), `showTooltip` for a label at a place, `setTooltip` in a plugin; never draw your own. |
| Header | The title never hides action buttons. At most 2 visible actions, then a `...` menu. The primary link (for example Open in Gmail) sits at the far right and never moves. The `...` menu closes on click-away and looks like a button. |
| Projects | Two words only: "All projects" and the project's name. No control unless the screen holds more than one project. Then `ui.projectFilter` is first in the header (first in the second row when narrow) and the whole page follows it. A setting one project may change has the folder icon Helenite draws, never a switch; which projects may use something is `ui.settings.vaultScope` (`design-check` flags one built by hand). |
| Lists | List pane wide enough to read. Clicking a row selects it. Overdue rows are red, with no tag. Inline actions are icons, such as dismiss. Nothing is clipped. |
| Alignment | Text columns are left-aligned in every row. |
| Status | Severity as colored dots, not words. Sources as logos (for example Gmail and Slack). Status uses Lucide icons, never emoji (example: `circle-check` for done, `circle-x` for failed). |
| Scroll panes | The table and each side bar scroll independently (example: scrolling the run table does not move the filter side bar). Table headers and filters stay sticky at the top of the table area (example: column headers and the status filter stay visible while rows scroll). |
| Metadata | The main metadata list holds only what identifies the item. Secondary metadata goes behind a modal or tooltip (example: file, questions and status inline; total cost, tokens and per-step cost in a tooltip or "Details" modal). |
| Nested runs | Nested runs are collapsible trees. Errors also show at the top level (example: a collapsed parent row shows `circle-x` and "1 failed"). |
| Tables | Consistent row height. Long names truncated. Columns user-resizable and saved between reloads. |
| Content | Rendered, not raw markdown. Long bodies scroll independently of the list. Collapsible sections collapse from their header, the same way for every section. |
| Sections | No empty sections. Panels that offer an action appear only when there is something to act on. |
| Links | Slack links open the Slack desktop app. Email signature URLs are ignored. |
| Navigation | Back and Forward work. Each screen reports to the tab history. Never draw a Back button: report each screen with `api.view.page` and let the tab's Back and Forward walk it (`design-check` fails an app with "Back", "Back to …" or a lone left-arrow button). |
| Size | Every hand-written source file under 500 lines (`npm run check:size`, see `docs/dev/code-rules.md`). |

## Opting out

If a build needs something different, build it that way and say so in the ticket or the PR. The checklist is a default, not a gate. No test or CI check enforces it.
