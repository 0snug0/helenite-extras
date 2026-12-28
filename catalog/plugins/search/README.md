# Search

A pane that finds words inside your notes.

- **Open it** with Cmd+Shift+F, or type in the address bar and pick **Search notes for “…”**. It opens in the left panel; drag it to a tab if you like. On the work queue board Cmd+Shift+F keeps searching tickets.
- **Words** match in any order, anywhere in the note. Put a phrase in "quotes". The first icon matches case.
- **Agent sessions** are left out until you turn on their icon. The choice is remembered. Then the session notes (`Chats/`) are searched, and with them what you and the agent said.
- **A line from a conversation** has a person (you) or a robot (the agent) before it. Click it, or press Enter, to read the whole message in its place; do it again to fold it. Its icons open the session note and resume the session. Nothing else starts a session.
- **Results** are grouped by note, the last changed first. Click a line of a note to open it there, or Cmd+click for a new tab. In editing view the note opens at that line. A search stops at 200 notes and says so.

## Conversations

The words come from the file Claude Code keeps of each session, which the session note names in its `transcript_path` property. Only a `.jsonl` file inside Claude Code's own `projects` folder is read. Tool calls, their output, subagents and what Helenite or Claude Code add to a prompt are left out, and so are the prompts the work queue writes.

- The conversations of the newest 500 sessions are read. With more, the line over the results says so.
- The first search after a start reads the files, a few at once: under a second for 160 sessions, about two for 500. The words are then kept in memory, and only a file that changed is read again. Nothing is written to disk.
- A session without its file, or a device where plugins cannot read files, has its note searched alone.
- **Resume session** is missing for a note that only records something, for cloud and phone sessions (use the Sessions list), and without Helenite's Terminal plugin.
- Not searched: sessions of agents other than Claude Code.

## How it works

It reads the notes as you type (`vault.cachedRead`) and keeps no index. Press Enter to search again after notes change. If you use Omnisearch, keep one of the two on: both answer the same key.

## Development

`src/query.ts` is the matcher, `src/search.ts` the cancellable run, `src/transcript.ts` what a conversation file holds and `src/message.ts` the text of an opened message; all are pure and tested. `src/conversations.ts` finds, reads and keeps the files. `src/view.ts` draws the pane and `src/said.ts` its conversation lines. An opened message is not drawn as a note, so nothing in it (a query, an embed, a web image) runs or loads.
