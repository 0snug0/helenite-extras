# Fold headings

Hides a section of a note under its heading, while reading and while editing. The file is never changed.

- Point at a heading and an arrow shows in the margin. A click folds everything up to the next heading of the same or a higher level. A folded heading keeps its arrow and ends in "…".
- The arrow is a button: `Tab` reaches it, `Enter` or `Space` folds and unfolds.
- **Fold all headings** and **Unfold all headings** are in the command palette and in the note's ⋮ menu. A single title at the top stays open.
- Folds belong to the tab. They stay when you switch between reading and editing, go to another note and back, or an agent changes the note. They are gone when the tab closes.
- A link, Outline, Search or Find in note that goes to hidden text unfolds it.
- A heading with nothing under it, and headings inside embedded notes and drawn blocks, have no arrow. A heading that an agent renames opens. Footnotes at the bottom stay visible in reading view.

## How it works

The folds are held by the tab's editor (CodeMirror's own fold state), also while you read: reading view is drawn from it.

- `src/sections.ts` is pure and tested: which headings a note has and what each one hides.
- `src/state.ts`, tested, folds and unfolds in the editor's state, keeps folds right as the text changes and opens one that a jump lands in.
- `src/editor.ts` draws the arrows in the editor, `src/reading.ts` in reading view, `src/note.ts` ties both to a tab.

A plugin that goes to a place in reading view itself can ask for it to be unfolded: dispatch a bubbling `helenite-reveal` event from the element first, as [Find in note](../find-bar) does.
