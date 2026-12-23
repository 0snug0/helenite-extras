# Formatting keys

Cmd+B, Cmd+I and Cmd+K make text bold, italic or a link while you write. **To approve it, move its ticket to Up next.**

## Why

"There are no built-in commands for bold, italic or inserting a link, so `Cmd+B`, `Cmd+I` and `Cmd+K` do nothing" (`docs/site/write/hotkeys.mdx`). The editor's page says the same: "Type the markdown." These keys work in nearly every other editor, Obsidian included. Helenite already reserves them for commands that do not exist yet.

## What changes

No screen changes: there is no new view, button or menu. These commands work in a note you are editing, and they are in the command palette and on the Hotkeys page.

| Command | Key | On a selection | With nothing selected |
| --- | --- | --- | --- |
| Bold | Cmd+B | `**text**` | The word at the cursor, or `****` with the cursor in the middle |
| Italic | Cmd+I | `*text*` | The same way |
| Insert link | Cmd+K | `[text](…)` with the cursor in the address | `[](…)` with the cursor in the text |
| Strikethrough, Highlight, Code | None | `~~text~~`, `==text==`, `` `text` `` | The same way as bold |
| Checkbox | None | Each line becomes `- [ ]`, then `- [x]`, then `- [ ]` again | The line at the cursor |

- The same key again takes the marks away.
- **Insert link** uses the web address you copied, if there is one: select words, press Cmd+K, done.
- One Cmd+Z undoes one press.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | Keys and the command palette only | A toolbar over the selected text, or lines in the right-click menu |
| Keys | The three Helenite reserves. You can give the others a key in Settings → Hotkeys | Choosing more keys that could clash |
| Spaces at the ends of a selection | Stay outside the marks, because `** text **` is not bold | Wrapping exactly what is selected |
| Several lines selected | Each line gets its own marks, after any list or heading sign | One pair of marks around all, which markdown does not draw |
| Reading view | The keys do nothing there | Switching to editing by itself |
| Italic mark | `*` | `_`, which does not work inside a word |

## Where it is built

A plugin in this repository, `catalog/plugins/formatting-keys`. Checked in the code of the helenite repository:

- `editor:toggle-bold`, `editor:toggle-italics` and `editor:insert-link` have their keys in `packages/obsidian-api/src/default-hotkeys.ts`, and no command with those ids is registered.
- `app.commands.addCommand` takes a command with an exact id (`packages/obsidian-api/src/core/commands.ts`). The Search plugin fills its reserved key the same way.
- `Editor` has `listSelections`, `wordAt`, `transaction` and `setSelections` (`packages/obsidian-api/src/workspace/editor.ts`).
- Helenite reads hotkeys before the editor does (`packages/obsidian-api/src/core/keymap.ts`). That matters for Cmd+I, which the editor itself uses to select more text.

## Not in the first version

A toolbar, heading and list commands, tables, and these keys in a ticket's text box or the session chat.

## As built

- A selection or cursor inside marked words takes the marks off the whole marked stretch.
- A selected web address becomes the link's address, with the cursor in the words. Cmd+K inside a link takes the link off.
- A link or code span half inside a selection is taken whole, so marks never cross.
- A key pressed in another text box does not change the note.
- Helenite's Settings window does not load community plugins, so these commands are not listed on the Hotkeys page yet. Filed against the app.
