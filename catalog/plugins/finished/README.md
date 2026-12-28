# Finished

A calendar of the tickets your agents finished. Open it with the command **Finished: Show**, in a tab or a side panel.

- Each day shows how many tickets were done. Dropped tickets do not count. A day is your local day.
- Click a number for that day's list, grouped by project, the last one to finish something first. A click on a ticket opens it.
- All projects show at first. The project filter switches to the one you are in.
- The calendar button adds the day's list, under **Finished**, to that day's daily note in the project you are in, and makes the note when there is none. Click it again to add only the tickets the note does not name yet. The button is hidden while Daily notes are off.

It needs Helenite's **Work queue** plugin, and says so when it is off. It only reads tickets.

## Development

`src/days.ts` groups the tickets by day and `src/note.ts` writes the list into a note's text; both are pure and tested. `src/queue.ts` reads the Work queue plugin, `src/daily.ts` the Daily notes one, and `src/view.ts` draws.
