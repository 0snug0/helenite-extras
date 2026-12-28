# Ticket links

In Reading view, the id of a work queue ticket (`GARDEN-28`) is a link with the ticket's status dot before it, the same dot as on the board.

- Hover shows the title, then the status. A click, or Enter on the focused link, opens the ticket.
- The dot changes by itself while the note is open.
- Only ids of tickets that exist count, from any of your projects. Code, links and ids inside a longer word, path or address stay as they are.
- Linking never changes the note. There are no settings: turn the plugin off to stop it.

## Tickets from a checklist

In Reading view, point at an open checklist line, or reach it with Tab, and a button shows in the margin before its box. It opens **New ticket** with the line, its sub-points and the note they are from.

- Once the ticket is added, its id is written at the end of the line, before a block id (`^abc`). A ticket that was split writes all its ids, with commas. Closing the dialog writes nothing.
- While the ticket is being drafted the button turns. If the line has changed by then, nothing is written and a notice gives the id. The same goes for a draft that finishes after Helenite was closed, without the notice.
- Ticked lines and lines that name a ticket have no button. The box stays yours to tick.

It needs Helenite's **Work queue** plugin; with it off, ids are plain text and there are no buttons. Neither shows while you edit (Live Preview), or inside a ticket's own text and docs.

## Development

`src/find.ts` finds ids in text (pure, tested), `src/mark.ts` draws and updates the links in rendered notes (tested), `src/queue.ts` reads the Work queue plugin. `src/tasks.ts` reads checklist lines and writes the ids (pure, tested), `src/checklist.ts` draws the buttons and handles a press (tested), `src/ticket.ts` opens New ticket.
