# Point at a file

Type `@` in a session's message box and pick a file or folder, instead of typing its path.

- It works in the New session box and in a running session's box. The list opens under the box, or over it where there is more room.
- With nothing typed yet, it lists the files you had open last. Then names that start with your letters come first, names that contain them next, and paths that contain them last. Recent files come first within each. 20 are shown at most.
- `↵`, `Tab` or a click writes the path, as `@src/maps/lake-map.ts`. A name with a space goes in quotes, as `@"Trips/Lake house rules.md"`.
- The path starts at the folder the session works in. For a session in a folder of the vault, a file outside that folder gets its full path.
- `Esc` closes the list and keeps it closed for that word. With no match it closes by itself, and `↵` sends as usual.

It opens only while you type an `@` at the start of a line or after a space, so an email address, a paste or a click never opens it. Files in dot folders and in `node_modules` are not listed. A session in its own worktree gets the same paths, listed from the vault's copy.

A message box that was open before the plugin was turned on gets the list when it is drawn again: close its tab and open it again.

## How it works

The message boxes are editors that load what plugins add with `registerEditorExtension`. Notes load it too, so the plugin acts only inside `.hel-composer`.

- `src/word.ts` finds the `@` word at the cursor, `src/rank.ts` orders the files, `src/path.ts` says what is written. All three are pure and tested.
- `src/session.ts` finds the folder the session behind a box works in.
- `src/list.ts` draws the list with the classes, placing and screen reader roles of the box's own `/` list.
- `src/mentions.ts` ties them to the box. It takes the keys before the box does, as the box sends on `↵`; `test/box.test.ts` checks that with the design system's own composer.
