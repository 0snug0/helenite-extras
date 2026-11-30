# Work Home

A vault template with one app, **Work Home** (`Apps/Home`, id `home`): the home page of a work vault, made from its notes. It replaces a home note full of DataviewJS with five pages:

| Page | Shows | Actions |
| --- | --- | --- |
| **Today** | The schedule for a day or its week (from the schedule note, with today's JSON for event ids), each meeting linked to its meeting note; a **Needs you** card with counts that open the other pages; this week's meetings, customers and whether last week's review is written | Prep (per meeting), hide or unhide a meeting or its whole series |
| **Follow-ups** | Possible duplicate meetings (cached), email and chat drafts waiting to be sent, meetings recorded in two parts in the last 21 days | Find duplicates, Merge, Keep separate, Draft follow-ups, Copy a chat message, Combine |
| **Inbox** | Email notes to triage, by status, highest priority first | Triage now |
| **Customers** | Accounts met last week and this week, or in the last month, with the account note and each meeting | |
| **Review** | The latest weekly review's Summary, its links opening notes, and the earlier weeks | Summarize again |

Each page and the Today day and week views are in the app's route, so the tab's Back and Forward buttons walk them, and a note can open one:

````md
```helenite-app home page=customers range=month
```
````

Route keys: `page` (`today`, `followups`, `inbox`, `customers`, `review`), `view` (`day`, `week`) and `date` (`YYYY-MM-DD`) on Today, `status` on Inbox, `range` (`week`, `month`) on Customers, `week` (`2026-W48`) on Review. A link only opens a page: it never runs an action.

## The sample vault

The notes here are made up (Acme Corp, Globex, Initech, Umbrella) and dated around Monday, November 30, 2026, so every page has something to show with the default settings. On another day, Today opens on that day: use its arrows, or `date=2026-11-30`, to see the sample week.

```
Home.md                          the home note: a helenite-app home block
Meetings/2026/11/*.md            Type: Meeting, Date, Event-id, Alias, Account, Part-Of
Accounts/Active/<name>/<name>.md an account's note is named after the account
Inbox/Email/Open, Inbox/Email/Closed/YYYY/MM   Type: Email; Kind: compose for a draft to send
Inbox/Slack/Open                 Type: Slack chat drafts
Reviews/2026-W47.md, 2026-W48.md weekly reviews with a ## Summary section
System/Schedule.md               the schedule note a calendar sync writes
System/State/.schedule-today.json today's events with their calendar ids
System/Requests/                 requests to Work Bridge (below)
```

The schedule note has one `## Monday, Nov 30` section per day (the year comes from its `Synced` field), each a table `| Time | Meeting | Owner | Link |` with times like `1:30 PM – 2:00 PM` or `All day`, and `_Nothing scheduled._` for an empty day. The JSON is `{ "date": "2026-11-30", "events": [{ "id", "series", "summary", "start", "end", "organizer", "account" }] }` with ISO times; for its day it replaces the note's table, because its ids match a meeting note's `Event-id`. A meeting is matched by `Event-id` (or the id of its series), else by a note of the same day whose title is at least 80% similar.

## Settings

Every folder, note type and field is a setting, declared with its default in `Apps/Home/app.md`. The app cannot change its own settings: put yours in the vault's `.helenite/apps/home/settings.json`, a flat object, then close the Home tab and open it again:

```json
{ "accountField": "Company", "customerColumns": "Owner:AE, Stage:Stage", "chatLabel": "Teams" }
```

`customerColumns` adds columns to the Customers table, as `field:label` pairs read from the newest meeting that has them. If you move a folder, edit the `vault.read` globs in `app.md` to match and approve the new permissions: the app can read only `Meetings`, `Accounts`, `Inbox`, `Reviews`, the two schedule files and `System/Requests`, and write only `System/Requests/**`.

Hidden meetings and the duplicate list are kept in the app's store (`.helenite/apps/home/store.json`, keys `hidden` and `duplicates`), not in the vault.

## Requests

Prep, triage, drafting follow-ups and merging meetings need a shell, which a sandboxed app does not have. The app writes a request file and a vault plugin, **Work Bridge**, serves it: runs the allow-listed action and writes the result beside it. Any plugin can serve the contract; this template ships only the app side (`setup/home-app/src/lib/requests.js`).

```
app writes     System/Requests/<id>.json         { "id", "action", "args": { ... }, "createdAt": "<ISO>" }
bridge writes  System/Requests/<id>.result.json  { "id", "status": "ok" | "error" | "running", "output": <any>, "finishedAt": "<ISO>" }
```

`id` is the time in milliseconds, a dash and six random letters or digits (`1796069262726-g9rdnh`). The app reads the result every second for up to 180 seconds and shows the button as busy meanwhile. A bridge must write `"status": "running"` within 5 seconds of the request (or the final result): otherwise the app says **Work Bridge isn't running** and how to turn it on (the `bridgeHelp` setting). On `"error"`, `output` is the message (a string, or `{ "message" }`). The app cannot delete files, so the bridge removes both files when it likes.

| Action | Args | Expected output | Where |
| --- | --- | --- | --- |
| `prep` | `eventId` (empty when the schedule note had no id), `title`, `date` (`YYYY-MM-DD`), `start` (`HH:MM`, empty for all day) | The prep note's path (a string or `{ "path" }`), which the app opens | Today, Prep |
| `triage` | none | A one-line summary | Inbox, Triage now |
| `followups` | none | A one-line summary | Follow-ups, Draft follow-ups |
| `find-duplicates` | none | `[{ "a", "b", "reason", "score" }]`: two meeting note paths, why they look alike, a score from 0 to 1 | Follow-ups, Find duplicates (kept until the next check) |
| `merge-meetings` | `a`, `b`: meeting note paths (`a` is kept) | anything | Follow-ups, Merge |
| `keep-separate` | `a`, `b`: meeting note paths | anything | Follow-ups, Keep separate: for a duplicate pair, remember not to offer it again; for a meeting in two parts (`b` has `Part-Of`), set `Part-Kept: true` on `b` |
| `combine-parts` | `path`: the second part's note | anything | Follow-ups, Combine |
| `summarize` | `path`: the weekly review note to (re)write | anything | Review |

Arguments are data, never a command line: a bridge must look the action up in its own allow-list and pass the args to it as values.

## Building the app

The source is in `setup/home-app`, a Vite and Preact project made with `create-helenite --template app-vite`. It builds into `Apps/Home` (`helenite.json`), so the vault holds only `app.md`, `view.js` and `view.css`:

```
cd templates/work-home/setup/home-app
npm install
npm run build      # or npm run watch
pnpm test          # the unit tests of the pure helpers (node --test, no install needed)
```

`src/lib/` holds the logic with no DOM (schedule parsing, dates, meeting matching, the lists, markdown, the request client) and its tests are in `test/`; the pages in `src/pages/` draw UI-kit parts (`src/ui-kit.js`, bundled by create-helenite) through `<Kit>` in `src/ui.jsx`, and style only layout with theme variables (`src/style.css`).

To use the app in another vault, copy `Apps/Home` into that vault's `Apps/` folder, set its folders and fields in `.helenite/apps/home/settings.json`, and add a home note with the `helenite-app home` block. The quick-access entry is in `setup/helenite/plugins/core-apps/data.json`.
