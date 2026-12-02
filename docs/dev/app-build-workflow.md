# App and plugin build workflow

Apps, plugins and themes built with Helenite start from one default workflow and one UI checklist. The checklist is how the workflow is built in by default. It is not enforced by tests. Anyone who wants to build a different way can do so.

The skill `helenite-build-workflow` makes agents follow this doc by default.

## Why

Common problems in Helenite apps, from real work on the Home and Inbox apps:

- Finished changes were lost when worktrees were not merged to `main`. Later sessions overwrote them.
- A page scrolled back to the top on each background refresh (about every 30 seconds).
- Small UI details had to be asked for one at a time: alignment, icons instead of words, tooltip delay, clipped buttons, wrapped columns.

## Workflow

1. **Start.** Load the skill for what you are building (`helenite-apps`, `helenite-app-frameworks` or `helenite-plugins`). Read the ticket and any earlier notes first.
2. **Build on a ticket branch.** Keep source in the app's own folder or plugin repo, and commit built files with it.
3. **Apply the checklist as you build.** It is cheaper to build it in than to fix it after.
4. **Check the result.** Take a screenshot of each screen you touched. Say which checklist rows you verified.
5. **Merge to `main`** and reload the app or plugin. The change is done when it is live.
6. **Close the ticket** with a note that lists the checklist rows verified.

## UI checklist

Every screen, every time:

| Area | Rule |
|---|---|
| Scroll | Background refresh keeps scroll position. Switching tabs keeps each tab's own scroll. Tabs stay anchored at the top. |
| Page chrome | No page title that repeats the tab name. No helper wording like "Email to triage". |
| Actions | Icon-only buttons with a Lucide icon and a tooltip that shows after about 0.5 s. No emoji. |
| Header | The title never hides action buttons. At most 2 visible actions, then a `...` menu. The primary link (for example Open in Gmail) sits at the far right and never moves. The `...` menu closes on click-away and looks like a button. |
| Lists | List pane wide enough to read. Clicking a row selects it. Overdue rows are red, with no tag. Inline actions are icons, such as dismiss. Nothing is clipped. |
| Alignment | Text columns are left-aligned in every row. |
| Status | Severity as colored dots, not words. Sources as logos (for example Gmail and Slack). |
| Tables | Consistent row height. Long names truncated. Columns user-resizable and saved between reloads. |
| Content | Rendered, not raw markdown. Long bodies scroll independently of the list. Collapsible sections collapse from their header, the same way for every section. |
| Sections | No empty sections. Panels that offer an action appear only when there is something to act on. |
| Links | Slack links open the Slack desktop app. Email signature URLs are ignored. |
| Navigation | Back and Forward work. Each screen reports to the tab history. |
| Size | Every hand-written source file under 500 lines (`npm run check:size`, see `docs/dev/code-rules.md`). |

## Opting out

If a build needs something different, build it that way and say so in the ticket or the PR. The checklist is a default, not a gate. No test or CI check enforces it.
