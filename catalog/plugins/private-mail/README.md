# Private Mail

A private email address in Helenite, such as `you@helenite.app`: an inbox for the mail sent to it, and commands by email from your own address. Your mail is kept in a small database inside one project, on your computer.

- **Inbox:** bundles (Purchases, Newsletters, Updates), day groups, pin, snooze, done and search. Back and Forward walk the screens.
- **Your agent:** up to three next steps under a message, one newsletter digest, and filters you approve. It looks up, drafts and files only when you click, and never sends, buys or books. **The agent reads mail** turns it off.
- **Commands:** mail from an address you list runs as a command, and the answer is emailed to you. `ticket:` in the subject files a ticket.
- **Small widget:** the unread count and the newest unread message, in the side panel or a note.

## Get started

1. Install it: the **Community plugins** icon, **Plugins** tab, **Private Mail**, **Install**, then **Turn on** for **All projects**.
2. Sign in to Helenite under **Settings → Publishing**.
3. Open Private Mail and its **Filters and addresses** button. Turn on your address under **Addresses**. The project you do this in keeps your mail.
4. Send a message to the address from another mailbox.

| To | Do |
|---|---|
| Forward mail to your Gmail | Turn on **Gmail forwarding**, open the link Cloudflare sends you, then tell the agent under **Filters** what to forward and approve the rule |
| Send commands | Add your address under **Commands**, then email your Helenite address from it |
| Write to other people with Resend | Verify a domain at Resend, add the key under **Settings → Accounts**, then choose **Resend** under **Sending** and fill in **From address** |
| Write to other people with Gmail | Connect your Google account under **Settings → Accounts**, then choose **Your Gmail** under **Sending**. Helenite makes a draft and you press Send in Gmail |

Helenite's relay holds a message only until this computer has fetched it, 30 days at most. Filtering and forwarding happen at the relay, so they work while your computer is off. Commands run when Helenite is open, and their answers go only to the Google address you sign in with.

## For developers

Design: [Private Mail](../../../Designs/Private%20Mail.md). Spec: [HELENITEEX-223](../../../docs/design/HELENITEEX-223.md).

- **View** `private-mail`, state `{ screen, id? }` (`src/route.ts`). Move with `go(route)`, never by redrawing from a handler.
- **Screens** are drawn by `src/ui/{inbox,message,compose,settings}`.
- **Parts** each have a `setup(plugin)` that `main.ts` calls: fill your own folder.
- **Slots** (`src/slots.ts`): `plugin.slots.message.add({ id, order: MESSAGE_ORDER.thread, draw })` for the message screen, `plugin.slots.row` under each message in the list, `plugin.slots.newsletters` under the Newsletters bundle.
- **Redraws**: a screen that returns a `ScreenHandle` is told of every change and draws itself again in place. One that returns nothing is drawn again only when it calls `ctx.redraw()`.
- **Bundles** (`src/bundles.ts`): `bundleOf(message, rules)`, `bundleRules(store)` and `isUnread` are worked out each time, so a new rule also sorts old mail. `message.bundle` overrides them.

## Mail HTML

Only `src/ui/message/frame.ts` shows it, in a sandboxed frame whose policy loads nothing. Never put it, or anything else from a message, in the page as HTML. The sample "A hostile message" tries scripts, handlers, redirects and remote loads at `127.0.0.1:47123`: listen there with any small server. It must see nothing until you click the pictures button, and then only `.png` files. Its one working link opens `/opens-outside` in your browser.

## Mail on this Mac

`plugin.mailbox` (`src/store/mailbox.ts`) is set before any other part's `setup` runs.

- **`mailbox.store`**: the database, or null when this project never kept mail (`mailbox.error` says why it cannot be opened). `list()`, `get(id)`, `thread(id)`, `raw(id)`, `setPinned`, `snooze`, `setDone`, `setOpened`, `status()`. HTML and attachments are not columns: parse `raw(id)` with `postal-mime`.
- **Your own table** (`src/store/schema.ts` has them all): use `store.db`, then call `store.changed()`. Do not use `store.transaction` inside another one. Until the first release, edit the schema in place; after it, add a migration.
- **`mailbox.onChange(cb)`**: mail, a mark or the last check changed. It also fires after each check, every 5 minutes, so a redraw must keep what the user typed.
- **`mailbox.onArrive(cb)`**: this message was just saved here, once for each. Ask for it in a `setup` that `main.ts` calls before `sync`, or the first ones are missed.
- **`mailbox.relay`**: Helenite's `mail`. Call this one, never `mail` itself, so tests and the sample mail can replace it.
- **`mailbox.home()`**: `none`, `here` or `other` (with its name). `plugin.keepMailHere()` makes this project the one that fetches: call it for **Keep mail here** and when an address is turned on.
- **`plugin.mailSettings`** and `saveMailSettings()`: the settings (`src/store/settings.ts`).
- **Threads**: a reply gets the thread of the message or answer it names. Anyone can name one, so a thread proves nothing about who wrote.

`src/sync/` fetches. It calls `kept` only for messages that are on the disk, because helenite.app then deletes the only other copy.

`import … from 'node:sqlite'` fails in Helenite, whose loader drops `node:`. Use `process.getBuiltinModule`, as `src/store/db.ts` does.

## Writing to other people

`plugin.outbox` (`src/send/outbox.ts`) sends what the compose screen wrote, by `plugin.mailSettings.send.via`: `none` (not set up), `resend` or `gmail`. Helenite's own `mail.send` is never used here.

- **Draft ids**, for `go({ screen: 'compose', id })` (`src/send/drafts.ts`): none is the new message being written, `replyId(messageId)` and `forwardId(messageId)` the one reply and forward of a message, `out:…` one that went out.
- **A reply with a text**, for a suggestion: `startReply(store, messageId, text)`, then open the id it gives.
- **Gmail** makes a draft and opens it. It is never called sent.
- **Resend**: `src/accounts.ts` is an account type (`RESEND_TYPE`), so the key stays in Helenite's main process. Helenite loads account types only from plugins that are installed and on for **all projects**.
- **A mail is never put in a request as it is.** Helenite fills `{{secret:KEY}}` in a request's body too, so `bodyOf` breaks up every `{{`. Otherwise a mail that quotes it would carry the key out.
- **No answer from Resend** means it may have been sent. The same message goes with the same idempotency key, so a second try within a day does not send it twice.

The tests use the stand-ins for `helenite` and `obsidian` in `test/stubs`.

## Asking the agent

`plugin.runAi({ instructions, untrusted, schema?, tools?, deny?, cwd?, model? })` (`src/ai/run.ts`) runs `claude -p` once. Nothing else may run a model.

- **It never throws.** The answer is `{ ok: true, value }` or `{ ok: false, code, message }`. Show `message`: it is a sentence, never what the program printed.
- **`value` is `unknown`**: JSON with a `schema`, else text. Check it before you use it, since a mail may have steered it.
- **Mail text goes in `untrusted`**, never in `instructions`.
- **No tools** unless you name them. File tools then stay inside `cwd`. For a run in the project folder pass `deny: ['Read(.helenite/**)']`, which keeps the other mail out of reach of Read, Grep and Glob.
- **Codes**: `off`, `no-harness`, `signed-out`, `limit`, `timeout` (120 s), `bad-answer`, `stopped` (the plugin was switched off), `failed`.
- One job runs at a time and the rest wait. With AI off every job is refused, also one that was waiting.

## Commands by email

`src/commands/` runs what the user emails from an address on `mailSettings.senders`. `ticket:` in front of the subject files a ticket; anything else, and every reply to an answer, goes to the agent.

- **`check.ts` decides**, and every doubt is a no: AI on, one From address that is on the list, DMARC or a DKIM signature of its own domain, not automatic, sent to the address it arrived at, dated within 48 hours, a Message-ID that never ran. The console says why a mail from a listed address did not run.
- **No header that matters may be there twice.** A signature covers only the last one, so a signed mail that is sent again could carry a new Date, Message-ID or Subject on top.
- **Once.** The `command` row is written before anything runs, and the `answer` row before it is sent. What was at work at a restart is marked as stopped (`recover`), never started again. Nothing is sent a second time.
- **Who wrote what** (`text.ts`): only the user's own words are instructions. Quoted and forwarded text is data, and so is the thread, of which only commands and answers are given.
- **Answers** go out with `mailbox.relay.send`, which has no recipient: helenite.app sends them to the Google address the user signs in with.

## Suggested next steps

`src/ai/steps/` offers up to three steps under a message, in the list and on its screen. A step runs only when the user clicks it, and none sends, buys or books.

- **The agent only picks.** `readSteps` (`kinds.ts`) checks its answer: one of the six kinds, at most one of each, no web address in any field, a day that exists and is near, a tracking number that is in the mail. What does not fit is left out. A new kind needs a case in `toStep`, `lookOf` and `Clicks.run`.
- **The plugin writes every label and tooltip** (`look.ts`) and every page address (`pageOf`), from the checked step.
- **Made once, when a message arrives** (`maker.ts`), not for newsletters, spam or mail from an address that may send commands. It asks for the next job only when the last is over, so a command never waits behind a week of mail. Mail still waiting when Helenite closes gets no steps.
- **Clicks** (`clicks.ts`): only `lookup` has a tool, `WebSearch`, and its query is data too. `draft_reply` has none. `track`, `check_day` and `calendar_add` open a page and run no agent.
- **A receipt's note** (`note.ts`) holds the mail in a code block, so nothing in it is a link, a picture or a query in the user's notes.
- **AI off** hides the steps and makes none.

## The newsletter digest

`src/ai/digest/` writes the lines under the Newsletters bundle: what it picked, why, and how many it skipped.

- **It is picked from this inbox alone** (`history.ts`): per sender, how many newsletters came and how many the user opened, pinned and marked done. With none of those it says "Nothing to go on yet" and asks no agent.
- **Made** (`maker.ts`) when the newest day has newsletters that no digest covers, after 10 quiet seconds, at most once an hour, also when the last try failed. It covers the newsletters of that day.
- **The agent picks by number** (`job.ts`) and writes only what stands after a newsletter's name and after "Because". The names and the count come from the plugin.
- **One shows** (`section.ts`), under the newest bundle that holds a message it covers. A pick that is done or pinned since is left out.
- **AI off** hides it and makes none.

## Settings and filters

`plugin.settingsModel` (`src/ui/settings/model.ts`) holds what helenite.app says about the addresses, filters and forwarding, and makes every change there, one call at a time. The cards only draw it.

- **Proposed filters** wait in `proposals`. Nothing is saved before `approve(id)`: a mail filter then goes to `mail.setRules`, a bundle rule to the `bundle_rule` table.
- **A filter's line is written by `readsAs`** (`rules.ts`) from the rule itself, never by the agent, so what the user approves is what applies.
- **`region(parent)(key, draw)`** (`parts.ts`) draws a part of a card again only when its key changes, and keeps the keyboard where it was. Text boxes stay outside it.

## The small widget

`src/widget/` shows the unread count and the newest unread message, in the side panel (view `private-mail-widget`, added by the command **Add the Private Mail widget to the side panel**) or in a note (a `private-mail-widget` code block). It reads the store and fetches nothing; a click opens the inbox.

## Check it in a test copy

A test copy does not turn a new plugin on. Copy `dist/` to `.helenite/plugins/private-mail` in your worktree (remove it afterwards), pass that folder to `scratch_open`, then in Settings → Plugins switch on Private Mail and press Allow.

A test copy has no sign-in, so its mail is empty. `test/seed-plugin` puts the design's sample mail in it, through the real fetching. Build it with `node scripts/build-plugin.mjs private-mail/test/seed-plugin`, copy its `dist/` to `.helenite/plugins/private-mail-seed`, pass both folders, and switch on both. The console then says `private-mail-seed: 17 messages, check ok`. It also answers a request for filters with three samples, a look-up and a draft after three seconds, refuses the alias `abuse`, and confirms forwarding at the second try. Switch it off and Private Mail off and on to see the signed-out state. Never use it in a real project.
