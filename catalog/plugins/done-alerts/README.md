# Tell me when done

A notification on your Mac when a session you started finishes, so you can work elsewhere meanwhile. A click brings Helenite to the front with that session open, or its note when its tab is closed.

It notifies only when all of this is true:

- The session finished its turn. Stopping it yourself, closing it, or a question it asks says nothing (Helenite already notifies you of questions).
- It worked for at least a minute. Time it waited for your answer does not count.
- Ten seconds later it is still finished, with no helper (sub-agent) running.
- No window of this vault is in front.
- You started it. Sessions agents start are a switch, off at first. Work queue tickets never notify.

Change these in **Settings → Tell me when done**. It works in Helenite only, and does nothing where Helenite's agent or notification calls are missing: neither is a documented plugin API.

## Development

`src/tracker.ts` times the sessions, `src/watcher.ts` waits and decides and `src/rules.ts` holds the rules; all are pure and tested. `src/host.ts` reads Helenite's calls, `src/sessions.ts` finds a session's note and tab.
