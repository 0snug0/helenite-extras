# Find in note

Helenite has find in note built in: `Cmd+F` opens a bar under the note's header. This plugin is the floating version of it. While it is on, `Cmd+F` opens its own bar instead.

- The bar opens at the top right, filled with the words you have selected. In a narrow pane it takes the whole width and the note starts below it.
- Every match is marked, with a ring around the one you are on. `Enter` goes to the next, `Shift+Enter` to the one before, and both go around at the end. `Esc` closes the bar.
- Capital letters are ignored.
- Editing finds text in the markdown, such as a link's address. Reading view finds only what you see, so text in a folded callout is left out.
- With the **Fold headings** plugin, text in a folded section is found too, and the section of the match you go to unfolds.
- Switching between reading and editing keeps the bar and its words.

It takes over the command `editor:open-search`, which has the key `Cmd+F`. Turning it off brings the built-in bar back at once. **Find in note** in the note's ⋮ menu still opens the built-in bar.
