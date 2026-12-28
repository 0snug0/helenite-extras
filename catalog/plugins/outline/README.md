# Outline

A pane in the right side bar with the headings of the note you are in. Open it with the command **Outline: Show**.

- The section at the top of the note is marked, and the mark moves as you scroll, while reading and while writing.
- A click takes the note to that heading.
- Headings you type show up once the note is saved, a moment after you stop.
- A tab without a note leaves the last note's outline in place.

## Development

`src/headings.ts` is pure and tested. `src/place.ts` reads where the note is scrolled to, `src/view.ts` draws.
