# Ticket links

In Reading view, the id of a work queue ticket (`GARDEN-28`) is a link with the ticket's status dot before it, the same dot as on the board.

- Hover shows the title, then the status. A click, or Enter on the focused link, opens the ticket.
- The dot changes by itself while the note is open.
- Only ids of tickets that exist count, from any of your projects. Code, links and ids inside a longer word, path or address stay as they are.
- Notes are never changed. There are no settings: turn the plugin off to stop it.

It needs Helenite's **Work queue** plugin; with it off, ids are plain text. Ids are not linked while you edit (Live Preview), or inside a ticket's own text and docs.

`src/find.ts` finds ids in text (pure, tested), `src/mark.ts` draws and updates the links in rendered notes (tested), `src/queue.ts` reads the Work queue plugin.
