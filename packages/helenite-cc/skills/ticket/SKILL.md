---
name: ticket
description: Create a ticket (drafts and files it; with no text, opens New ticket). Options - update <id> to change a ticket, ask <id> (or status <id>) to ask about one. Use when the user types /ticket or asks to create, change or ask about a work queue ticket.
argument-hint: "[update|ask] [id] [text]"
---

# /ticket

The user typed `/ticket $ARGUMENTS`. Read the first word of the arguments to pick the mode.

| First word | Mode |
|---|---|
| `update` | Update a ticket |
| `ask` or `status` | Ask about a ticket |
| anything else, or nothing | Create a ticket |

The queue tools are the Helenite MCP tools `mcp__helenite__queue_*`. Never write ticket files yourself.

## Create a ticket

Call `mcp__helenite__queue_new_ticket` with `prompt` set to the whole of the arguments (leave it out when there are none). Helenite drafts and files the ticket from that text straight away, as the New ticket dialog's Add does, without opening the dialog. With no arguments it opens the New ticket dialog for the user to fill in.

- It returns `{ "id", "title", "status" }`, always a new ticket: say "Created <id>: <title>." and stop.
- With `similar` as well: also say "It may be the same work as <similar.id>: <similar.title>. That one was not changed." Do not merge them, or move text from one to the other: the user does that with Merge into <similar.id> in the app.
- It returns `"cancelled"`: say the dialog was closed and nothing was added.
- The tool is missing (a session an agent started does not get it): say tickets are created this way only from the user's own sessions, or from the work queue's New ticket button. Do not file the ticket another way.

## Update a ticket

`/ticket update <id> <what to change>`

1. Find the ticket (see Picking a ticket).
2. Read it with `mcp__helenite__queue_get`.
3. Make the change with one `mcp__helenite__queue_update` call, with a `note` saying in one line what changed and why.
   - New detail for the description goes below the existing body, as a new paragraph or list item. Rewrite the body only when the user asks for a rewrite.
   - Title, priority (0 to 5), model, blockers, docs, kind and parent are set as asked.
   - When the queue refuses a change (a status only the user or the queue may set), say what it said; do not work around it.
4. Say what changed, in a line or two.

## Ask about a ticket

`/ticket ask <id> <question>` or `/ticket status <id>`

Read only. In this mode call `mcp__helenite__queue_get` and `mcp__helenite__queue_list` and nothing else that changes the queue: no `queue_update`, `queue_add`, `queue_close` or any other write.

1. Find the ticket (see Picking a ticket) and read it with `mcp__helenite__queue_get`.
2. Answer from its status, description and log. With no question, give its status: where it is, what happened last (the latest log lines) and what it waits on (blockers, a question to the user).
3. Keep it short; quote ids and names in `code`.

## Picking a ticket

- An id such as `HELENITE-12` after the mode word: use it. When `queue_get` says `No ticket X.`, show that and stop.
- Words instead of an id, or nothing: call `mcp__helenite__queue_list` and match the words against the titles.
  - One clear match: use it.
  - Several: ask with `mcp__helenite__ask`, giving up to 4 of the best matches as options (`<id>: <title>`); the user can type another id.
  - None: say no ticket matches, and ask for an id with `mcp__helenite__ask`.
