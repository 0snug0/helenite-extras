# Project map

A living picture of a project: its tickets, agent sessions and notes as dots, joined by what made what. Open it with the command **Project map: Show**, in a tab, or **Show in right sidebar**.

- A filled dot is a ticket, a ring an agent session and a square a note. An initiative is a big dot with its name. Green is done, blue is being worked on, orange needs you.
- Lines are the links that exist: an initiative and its tasks, blockers, the session that filed or worked a ticket, a ticket's documents, and links between notes. A dot with no link is left out.
- Point at a dot for its name. Click it to light up what it is joined to, and open it from the card.
- Drag to move, scroll to zoom. The buttons at the top hide a kind of dot or fit the map to the tab.
- A session that is working has a slow ring around it. It stands still when your computer asks for less motion.
- Play replays the project from its first day, a day at a time.
- It opens on the project you are in. All projects adds the tickets of the others; notes stay those of the open project.

Tickets come from Helenite's **Work queue** plugin. Without it the map shows notes and their sessions. It only reads: nothing is written to your project.

## Development

`src/graph.ts` turns tickets and notes into dots and links and `src/replay.ts` steps through the days; both are pure and tested. `src/layout.ts` places the dots with d3-force in short slices, so the window never waits for it, and keeps the places of dots already there. `src/paint.ts` draws, `src/stage.ts` handles the pointer, and `src/view.ts` is the view.
