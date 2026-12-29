# Spaces

A sidebar pane with several lists side by side, one for each thing you are busy with. Swipe sideways, click an icon at the bottom or use a command to change.

- A space shows a **folder** as a tree, the notes a **base** finds, or the project's open **tickets**, the ones that need you first.
- **More → New space** adds one. Right-click its icon to edit, move or delete it. Deleting a space never deletes notes.
- **+** makes a note in the folder, or one the base shows.
- Commands: **Show spaces**, **Next space**, **Previous space** and one **Go to** for each space, for which you can set keys.
- Each project has its own spaces, also listed on the plugin's settings page.

Tickets need Helenite's **Work queue** plugin. Spaces only reads tickets, and never writes a `.base` file.

## Development

- `src/spaces.ts` is the saved list. A space of a kind it does not know stays in the file as it is.
- `src/tree.ts`, `src/base.ts` and `src/tickets.ts` each turn a source into a page of items (`src/page.ts`). They draw nothing and are tested. `base.ts` uses the Bases plugin's own reader, `queue.ts` reads the Work queue plugin.
- `src/list.ts` draws a page, and `src/view.ts` the pane: a strip that scrolls and snaps. The picked space is view state, so Back and Forward walk the spaces.
- `src/dialog.ts` and `src/icons.ts` are the New space dialog, `src/settings.ts` the settings page.
