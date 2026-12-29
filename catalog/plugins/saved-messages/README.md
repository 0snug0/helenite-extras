# Saved messages

Type `;` in an empty message box to pick a message you saved under a short name.

- It works in the New session box and in a running session, with every agent. Keep typing to narrow the list by name: names that start with it come first.
- `↵`, `Tab` or a click puts the whole text in the box, with the cursor at its end. It is never sent by the pick: press `↵` again to send it.
- `Esc` closes the list. With no match it closes by itself, and what you typed stays.
- **New saved message…** ends the list. The command **Save this message** saves what is in the box.
- The settings page lists your messages, to add, order, edit and delete them. They are the same in all projects.

Only a `;` you type as the first character of an empty box opens the list, not one you paste.

A message box that was open before the plugin was turned on gets the list when it is drawn again: close its tab and open it again.

## What it keeps

The messages are in the plugin's `data.json`. If that file is damaged, the plugin keeps every message it can still read, and copies the file to `data.damaged.json` before it writes a new one.

## Development

- `src/messages.ts` holds the list and `src/match.ts` what `;` asks for. Both are pure and tested.
- `src/box.ts` ties the list to the box. It takes the keys before the box does, as the box sends on `↵`; `test/box.test.ts` checks that with the design system's own composer, with Point at a file and Earlier messages on too.
- Shared, not copied: `file-mentions/src/list.ts` draws the list.
