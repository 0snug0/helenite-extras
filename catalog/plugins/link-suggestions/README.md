# Link suggestions

Type `[[` in a note and pick from your notes. Type `#` after a name to pick one of its headings.

- A note is found by its name or an alias. Choosing an alias writes `[[Note|alias]]`.
- Names that start with what you typed come first, then aliases, then other matches, then up to three agent sessions.
- `↵` or `Tab` writes the link and closes the brackets. With a note chosen, `#` goes on to its headings and `|` to the text to show.
- With no match the list closes and what you typed stays.

It stays closed in code and after `![[`. Block links (`#^`) and embeds are not offered.

## Open links while editing

A link to a note (`[[Note]]`, `[[Note|text]]`, `[[Note#Heading]]`, `[[#Heading]]`, `[text](Note.md)`) opens without leaving the editor.

| You do | Live Preview | Source mode |
| --- | --- | --- |
| Click | Opens the note in this tab | Puts the cursor there |
| `Cmd`-click, or the middle button | Opens it in a tab behind this one | The same |
| `Cmd`+`Shift`-click | Opens it in a new tab, in front | The same |
| `Cmd`+`Option`-click | Opens it to the right | The same |
| Click a link the cursor is already in | Moves the cursor | Moves the cursor |

- `Ctrl` stands in for `Cmd` outside macOS.
- The pointer is a hand over a link that a click would open.
- A plain click on a link to a note that does not exist only moves the cursor. `Cmd`-click makes the note.
- `Shift`-click and dragging still select. Embeds, links in code and web links are left as they were.
- There is no setting: turn the plugin off to stop it.
