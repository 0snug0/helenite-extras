# Tables while editing

**Retired.** Helenite now draws tables itself while you edit, so this is no longer in the catalog. Only an older Helenite needs it.

Draws tables as tables while you edit a note in Live Preview, with their links and bold text. The file is never changed by drawing.

- Click a cell and the table turns into its markdown, with the cursor at the end of that cell. An empty cell works too. Move the cursor out and the table is drawn again.
- The arrow keys go into a drawn table as they go into any other line.
- A click on a link in a cell opens it, and the cursor stays where it was.
- A table your selection touches shows its markdown, so you see what a delete takes. Going to a match with Find in note opens the table it is in.
- Cells wrap first. A table that is still too wide scrolls sideways.
- Source mode, message boxes, and tables inside quotes and callouts stay as they are. So does a table without its `---` row, or with a different number of columns there.

There is no typing in the drawn table, and no buttons for rows and columns. [Advanced Tables](https://github.com/tgrosinger/advanced-tables-obsidian) adds commands for those, which work in the markdown.

## How it works

- `src/table.ts` is pure and tested: which lines are a table, where each cell is in its row, and the text given to the renderer. Empty cells are filled for the renderer, which leaves them out otherwise.
- `src/editor.ts` holds the drawn tables in the editor's state. It finds them by the class the editor gives a table's lines.
- `src/widget.ts` draws one, places the cursor for a click, and asks the editor to measure again when its height changes. A table whose text did not change is not drawn again.
