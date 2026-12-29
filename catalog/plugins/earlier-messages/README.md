# Earlier messages

Press `↑` in an empty message box to pick something you sent before, and change it or send it again.

- It works in a running session's box and in the New session box. The list opens over the box, or under it where there is no room, with the newest message at the bottom.
- `↑` goes to older messages, `↓` to newer ones. `↵`, `Tab` or a click puts the message in the box, with the cursor at its end. It is never sent by the pick: press `↵` again to send it.
- `Esc` closes the list and does not stop the agent. Typing closes it too.
- In a session's box the list has that session's messages. In the New session box it has the first message of the last 20 sessions you started in the project, without those of tickets and saved agents.
- 20 messages are shown at most. One you sent twice is there once, at its last time. A message is cut to one line; point at it to read more, up to ten lines.

With text in the box, `↑` moves the cursor as before. With nothing sent yet, it does nothing.

Left out: `/` commands, what Helenite types for the work queue and for agents, and the pictures of a message. The messages come from Claude Code's own files, so for a session of another agent the list has only what you sent since Helenite started.

A message box that was open before the plugin was turned on gets the list when it is drawn again: close its tab and open it again.

## What it reads

The session note names the file Claude Code keeps of the session, in its `transcript_path` property. Only a `.jsonl` file inside Claude Code's own `projects` folders is read, as in the Search plugin. A message sent a moment ago may not be in that file yet, so the plugin also remembers what the boxes sent, in memory. Nothing is written to disk and nothing leaves your computer.

## Development

- `src/messages.ts` says which messages the list has and what a row says, and `src/sessions.ts` which sessions they come from. Both are pure and tested.
- `src/recall.ts` ties the list to the box. It takes the keys before the box does, as the box sends on `↵`; `test/box.test.ts` checks that with the design system's own composer, and with Point at a file on too.
- Shared, not copied: `search/src` reads the conversations, and `file-mentions/src/list.ts` draws the list.
