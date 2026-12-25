# Open note links while editing

A click on a note link works while you edit, as a click on a web link already does. **To approve it, move its ticket to Up next.**

## Why

"Wikilinks do not open with a click in Live Preview or Source mode" (`docs/site/write/links.mdx`, Limits). A click only puts the cursor in the link. To follow it you switch to Reading view, click, and switch back on return.

Web links do open while you edit: a click in Live Preview, `Cmd`-click in Source mode (same page). So two links in one sentence behave differently, and `Cmd`-click, which opens a tab everywhere else in Helenite, does nothing on one of them.

## What changes

No screen changes. This is what a click on a link to a note does while editing:

| You do | Live Preview | Source mode |
| --- | --- | --- |
| Click | Opens the note in this tab | Puts the cursor there, as today |
| `Cmd`-click, or the middle button | Opens it in a tab behind this one | The same |
| `Cmd`+`Shift`-click | Opens it in a new tab, in front | The same |
| `Cmd`+`Option`-click | Opens it to the right | The same |
| Click a link the cursor is already in | Moves the cursor, as today | Moves the cursor |

- It covers `[[Note]]`, `[[Note|shown text]]`, `[[Note#Heading]]`, `[[#Heading]]` and `[text](Note.md)`.
- Back returns to the note you were writing.
- To change a link in Live Preview, click beside it or move the cursor in with the arrow keys. Its markdown shows, and clicks edit it.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Plain click in Live Preview | Opens the note, as web links do there and as in Obsidian | `Cmd`-click only, which keeps the two kinds of link different |
| Placement | Part of the Link suggestions plugin: one plugin for links while you write | A plugin of its own for one gesture |
| Icon or text | Neither. The pointer turns into a hand over a link that a click would open | A button beside each link |
| A note that does not exist | A plain click only moves the cursor. `Cmd`-click makes the note, as a click in Reading view does | Making a file from a click meant for editing |
| Embeds, `![[Note]]` | Left as they are | Opening what is already shown |
| A setting | None: turn the plugin off to stop it | A switch for each gesture |

## Where it is built

In this repository, `catalog/plugins/link-suggestions`. Checked in the code of the helenite repository:

- **The model to follow** is `packages/editor/src/links.ts`, which opens web links. It takes the press, so the cursor does not jump into the link, and acts on the click. Its handler is loaded after the plugins' on purpose: "one that handles a click on a link wins" (`packages/editor/src/editor.ts`).
- **Finding the link:** the editor marks note links with `hmd-internal-link`, and an alias with `link-alias` (`packages/editor/src/hypermd-inline.ts`).
- **Opening it:** `workspace.openLinkText`, with `active: false` for a tab behind (`packages/obsidian-api/src/workspace/workspace.ts`). `Keymap.isModEvent` says which kind of tab the keys ask for.
- **Does it exist:** `metadataCache.getFirstLinkpathDest`.

The main risk is taking a click that was meant for editing. The rule is the web links' own: only a drawn link, pressed and released on its text, with nothing being selected.

## Not in the first version

Showing the note when you point at a link, a "Follow link" key for the link at the cursor, tags, and links in message boxes and tickets.
