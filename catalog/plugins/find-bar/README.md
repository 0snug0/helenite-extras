# Find in note

`Cmd+F` finds words in the note you are reading or writing.

- The bar opens at the top right, filled with the words you have selected. In a narrow pane it takes the whole width and the note starts below it.
- Every match is marked, with a ring around the one you are on. `Enter` goes to the next, `Shift+Enter` to the one before, and both go around at the end. `Esc` closes the bar.
- Capital letters are ignored.
- Editing finds text in the markdown, such as a link's address. Reading view finds only what you see, so text in a folded callout is left out.
- Switching between reading and editing keeps the bar and its words.

It registers the command `editor:open-search`, which already has the key `Cmd+F`.
