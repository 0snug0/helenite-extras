# Note history

A pane in the right side bar with every change to the note you are in, newest first, and a button to go back to before any of them. Open it with the command **Note history: Show**, or from a note's menu.

- A pencil marks what you wrote in Helenite. Typing is one change until you stop for five minutes.
- A file with an arrow marks what an agent, another app or a plugin wrote. Each write is its own change.
- A click on a row opens its lines: added, removed, and two lines around them.
- **Go back to before this change** puts the old text back at once. The text it replaces is kept as a change of its own, so you can go back from that too. Typing that is not saved yet is saved first.

Changes are kept for 30 days in `~/.helenite/note-history/`, one folder for each vault. Nothing is written in the vault. Session notes and notes over 1 MB are left out.

## Development

`src/history.ts` holds the rules, `src/store.ts` the files, `src/lines.ts` the comparing and `src/rules.ts` what counts and for how long; none of them needs the app, and all are tested. `src/notes.ts` reads and writes notes and their open views, `src/main.ts` listens to the vault, `src/view.ts` draws.
