# Private Mail: engineering spec (HELENITEEX-223)

What to build is in the approved design, [Private Mail](<../../Designs/Private Mail.md>). Its drawings are the look to match. This doc settles how, so the tasks run without questions.

## Engineering review

### Approach

A TypeScript plugin in `catalog/plugins/private-mail` (built by `scripts/build-plugin.mjs`, laid out like `website-usage`). Everything it needs from Helenite is on `main` already: `mail` of the `helenite` module (HELENITE-1006, 1007, 1008) and `app.accounts.gmail` (HEL-11). **No change in the `helenite` repo or the relay.**

For AI it runs the Claude Code command line itself (`claude -p`), once per job, with a fixed tool list. Not `core-agents` sessions: one session per mail is too heavy, and a session's tools cannot be cut to none. Not the local model: it cannot write drafts or answers.

### Risks

| Risk | What stops it |
| --- | --- |
| Mail HTML runs code in the app, which has Node | Body only in an `iframe` with `sandbox="allow-popups allow-popups-to-escape-sandbox"` (no scripts, no same origin) and a CSP of `default-src 'none'; style-src 'unsafe-inline'; img-src data:`. Mail text is never set as HTML in the app's own page |
| Tracking pictures | Remote images are blocked; an icon button loads them for that message |
| Mail text steers the agent | No tools for suggestions, digest and drafts; the answer is a JSON shape the plugin checks; labels are built by the plugin |
| A forged or replayed command | The checks under "Commands" |
| Mail lost | `kept` only after the row is committed (`synchronous = FULL`) |
| Two projects split one inbox | One home project, see below |
| Mail committed to git | The data folder holds its own `.gitignore` with `*` |

### Shared contracts

HELENITEEX-224 creates the layout, HELENITEEX-225 the whole schema. Later tasks fill their own folder.

| Folder in `src/` | Holds | Task |
| --- | --- | --- |
| `main.ts`, `view.ts` | Registration, the screen router | 224 |
| `store/`, `sync/` | Database, fetching, parsing, home project, types, settings shape | 225 |
| `ai/run.ts` | The agent runner | HEX-5 |
| `ui/inbox/`, `ui/message/`, `bundles.ts` | List and message | 226 |
| `ui/compose/`, `send/` | Writing and sending | 227 |
| `ui/settings/` | Addresses, filters, forwarding, senders, AI, Spam and Commands lists | 228 |
| `commands/` | Commands and answers | 229 |
| `ai/steps/`, `ai/digest/` | Suggestions, digest | 230, 231 |
| `widget/` | Widget | 232 |

- **View** `private-mail`, state `{ screen: 'inbox' | 'message' | 'compose' | 'settings' | 'spam' | 'commands', id? }`. Every change of screen goes through `leaf.setViewState`. An open bundle or a search is not a screen.
- **Slots:** the message screen takes registered sections (thread, answers, suggestions, reply buttons) and the Newsletters bundle takes one (digest), so parallel tasks do not edit the same file.
- **Database** `<project>/.helenite/private-mail/mail.db` with `node:sqlite`: `message` (relay id, relay `to`, envelope `from`, `at`, `auth`, Message-ID, In-Reply-To, References, every Auto-Submitted header with "none" kept apart from "empty", parsed From, To, Cc, Date, subject, text, raw bytes, `list`, `spam`, `unforwarded`, `bundle`, `thread_id`, `pinned`, `snoozed_until`, `done_at`, `opened_at`), `answer` (thread, from, subject, text, `message_id`, state, reason, at), `command` (message id, Message-ID, kind, state, ticket id), `draft`, `suggestion`, `digest`, `bundle_rule`, `meta` (last check, last state).
- **Settings:** `aiOn` (true), `senders` (empty), `send` `{ via: 'none' | 'resend' | 'gmail', resendFrom, account }` (`none`), `town` (empty).
- **Home project:** `~/.helenite/private-mail.json` names the one project that fetches. It is claimed when the user turns on an address there, or presses **Keep mail here**. Any other project shows "Mail is kept in <project>" with that button, and fetches nothing.
- **Parsing:** `postal-mime`, bundled. A message it cannot read is still saved raw, titled "(unreadable message)", then `kept`.
- **Fetching:** on load, on `onArrive` and every 5 minutes, one run at a time.
- **Manifest:** `isDesktopOnly`, `permissions: ["fs:vault", "shell", "net:api.resend.com"]`.

### Agent runner

`runAi({ instructions, untrusted, schema?, tools?, cwd?, model? })`, one job at a time, 120 s limit.

- Refuses with a code when AI is off (`off`) or `getPlugin('core-terminal').harnesses.get('claude')` is missing (`no-harness`: not installed, or not allowed in this project).
- `--tools ""` unless the caller names tools, `--strict-mcp-config`, `--disable-slash-commands`, `--no-session-persistence`, `--safe-mode`, `--output-format json`, `--json-schema` when given. The prompt goes on stdin. Check the flags against `claude --help`.
- PATH needs the usual tool folders added (see `catalog/plugins/deploy/src/run.ts`).
- Untrusted text is marked as data in the prompt.
- **AI off** means no mail text reaches a model: no suggestions, digest or filter proposals, and no command runs.

### Behaviour the design left open (my calls)

**Inbox**
- Groups: Pinned, Today, Yesterday, This week, then by month.
- Bundle, first match wins: the user's rules; Purchases (subject or sender says receipt, order, invoice, shipped, delivery, tracking); Newsletters (`List-Id` or `List-Unsubscribe`); Updates (automatic, or a no-reply sender); otherwise its own row. Commands always have their own row.
- Snooze menu: Later today (18:00, or in 3 hours if later), Tomorrow 8:00, Saturday 9:00, Monday 8:00.
- Done on a bundle marks all in it. Search covers done mail too. No delete.
- Unread: not opened, not done, not spam, not a command.

**Screens that are not drawn**, all from design-system parts:
- *Message:* subject, sender and address, time, the address it came to; icon buttons Pin, Snooze, Done, and Reply and Forward (227). Body, then attachments, each saved to `Mail/Attachments/` by an icon button. Then the registered sections.
- *Inbox states:* no address on (button to settings), not signed in (says Settings → Publishing), another project keeps the mail, and a callout above the list for offline (with the last check) or blocked.
- *Filters button:* opens `settings`. At its top two list rows, **Spam** and **Commands**, each with a count, open those lists.
- *Settings additions to the drawing:* under Addresses, add an alias, a switch and a remove button per row. A **Gmail forwarding** card: a switch; "Open the link Cloudflare sent you" with a check-again button until verified. An **AI** card: the switch "The agent reads mail", one line saying its text goes to your model provider, and "Your town" (used only in look-ups). Under Commands, add and remove senders. Under Sending, a From address field for Resend and an account picker when Gmail has several.
- *Proposed filters:* listed under the composer with approve and discard icon buttons. A `drop` rule says "Cannot be undone". New rules go first. Each saved rule has a remove button.

**Commands** run only when all hold: the checks in HELENITEEX-229 (DMARC or aligned DKIM, whole From address listed, not automatic); the Helenite address it arrived at is in To or Cc; its Date is within 48 hours of arrival; its Message-ID was never run. The last three stop someone resending a signed mail of yours. The state is written before it runs, so a restart never runs it twice; one cut short says "Stopped before it finished".

- `ticket:`: `getPlugin('core-work-queue').newTicket(undefined, text, undefined, true)`, which drafts and files with no dialog. The answer names the ticket id.
- Anything else: `runAi` in the project folder with tools `Read, Grep, Glob, WebSearch` and `Read(.helenite/**)` denied, so other mail is out of reach. No writing, commands, web fetch or MCP.

**Suggestions:** made when a message arrives (not for newsletters, spam or commands), model `haiku`, at most three, saved. Only these kinds:

| Kind | On click |
| --- | --- |
| `lookup` | `runAi` with `WebSearch` only; the result shows under the message. The tooltip shows the query |
| `draft_reply` | `runAi` with no tools; opens the composer with the text |
| `calendar_add` | Opens Google Calendar's new-event page, filled in. The user saves there |
| `check_day` | Opens Google Calendar on that day |
| `track` | Opens a web search for the tracking number. No link from the mail |
| `save_note` | Writes `Mail/Receipts/<date> <sender>.md` and opens it |

**Digest:** remade when new newsletters arrive, at most once an hour, model `haiku`. It gets subjects and the first 2,000 characters of each, and per sender how often the user opened, pinned and marked done. With no history it says "Nothing to go on yet".

### How it is checked

- Vitest with a fake `mail`, fake `claude` and fake queue in every task. `pnpm --filter @helenite/private-mail build typecheck test`, `pnpm check:size`, `node scripts/design-check.mjs catalog/plugins/private-mail`.
- A scratch copy has no sign-in, so HELENITEEX-225 adds `test/seed-plugin/`: a test-only plugin that fills the database with the design's sample mail. Screen tasks load both in `scratch_open` and screenshot at normal and 380 wide, light and dark.
- A real account is needed for receive, forward, command and send. The last task lists these for the user.

## Tasks

| Ticket | Builds | After |
| --- | --- | --- |
| HELENITEEX-224 | Scaffold, layout, router, slots | |
| HELENITEEX-225 | Database, fetching, home project, seed plugin | 224 |
| HEX-5: agent runner | `ai/run.ts` | 224 |
| HELENITEEX-226 | Inbox and message | 225 |
| HELENITEEX-227 | Write, reply, forward | 226 |
| HELENITEEX-228 | Settings, Spam and Commands lists | 226, HEX-5 |
| HELENITEEX-229 | Commands | 226, HEX-5 |
| HELENITEEX-230 | Suggestions | 226, HEX-5 |
| HELENITEEX-231 | Digest | 226, HEX-5 |
| HELENITEEX-232 | Widget | 226 |
| HELENITEEX-233 | Final check, registry entry, README, changelog | 227 to 232 |
