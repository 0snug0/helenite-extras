# Linked from

A pane in the right side bar with what points at the note you are in. Open it with the command **Linked from: Show**.

- **Tickets** whose documents include the note, each with its lane. A click opens the ticket. Only this project's tickets count. The group needs Helenite's **Work queue** plugin and is left out when it is off.
- **Notes** that link here, one row for each linking line. A click opens the note at that line (hold Cmd for a new tab).
- **Sessions** in `Chats/` that link here, newest first, 50 at a time.

The pane keeps the last note while a tab without one is in front.

## Development

`src/tickets.ts` matches tickets and `src/links.ts` makes the rows; both are pure and tested. `src/queue.ts` reads the Work queue plugin, `src/collect.ts` gathers, `src/view.ts` draws.
