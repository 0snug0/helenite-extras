---
name: helenite-build-workflow
description: Use whenever building or changing a Helenite app, plugin or theme. Sets the default workflow and UI checklist (scroll kept on refresh, sticky table headers, Lucide status icons, secondary metadata behind tooltips, collapsible run trees, icon buttons with tooltips, header overflow menu, aligned and unclipped lists, Back/Forward, merge to main) so those details are right by default. Use it unless the user asks for a different approach.
---

# Helenite app and plugin build workflow

The full workflow and checklist is in `docs/dev/app-build-workflow.md` in helenite-extras. Read it before you build. The steps and checklist below are the default. Build that way unless the user asks for something else, and then do what they ask.

1. Load the skill for what you are building: `helenite-apps`, `helenite-app-frameworks` or `helenite-plugins`.
2. Build on a ticket branch, not the vault's or repo's main checkout.
3. Apply the UI checklist as you build, not after.
4. Before saying it is done, take a `view_screenshot` of each screen you touched and say which checklist rows you checked.
5. Merge to `main` and reload the app or plugin. Confirm it is live. A change that is not on `main` is not done.
6. Keep every hand-written source file under 500 lines (`npm run check:size`).

Checklist, every screen:

- **Scroll:** background refresh keeps scroll position. Switching tabs keeps each tab's own scroll. Tabs stay anchored at the top of the view and never scroll away with the content (example: a Runs / Logs tab bar that stays put while a long run list scrolls).
- **Chrome:** no page title that repeats the tab name, and no helper wording.
- **Actions:** icon-only buttons with a Lucide icon and a tooltip that shows after about 0.5 s. No emoji.
- **Header:** the title never hides action buttons. Show at most 2 actions, then a `...` menu. The primary link sits at the far right and never moves. The `...` menu closes on click-away and looks like a button.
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
- **Navigation:** Back and Forward work, so each screen reports to the tab history.
