# An app's data online, and what you see without a connection

An app you put online reads and saves its data as it does on your Mac, and says so when it cannot. The strip and its words come from the design you approved on 30 December (`helenite-915.md` in the Helenite project). **What needs your approval is what that design left open:** the strip over a real app, the words when something is refused, and the choices under Decisions.

## Why

An app with a database works in Helenite today. Online the same app finds no database, so it cannot open. The relay can already answer for it; the app's side is missing.

## What changes for you

### No connection

```mockup
title: No connection, and someone tried to add an item
width: 760
height: 300
<style>
body { padding: 0; } .page { display: flex; flex-direction: column; height: 290px; } .strip { margin: 0; flex: none; } .scroll { flex: 1; min-height: 0; overflow: auto; padding: 0 var(--size-4-4); }
.app { padding: var(--size-4-3); display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--size-4-2); } .app h1 { margin: 0; } .app p { margin: 0; } .app ul { margin: 0; padding: 0; list-style: none; } .line { display: flex; align-items: center; gap: var(--size-4-2); justify-content: space-between; } .line input { flex: 1; min-width: 0; } li.line { padding: var(--size-4-2) 0; border-bottom: 1px solid var(--background-modifier-border); } .muted { color: var(--text-muted); }
</style>
<div class="page"><div class="hel-callout callout is-warning strip" data-callout="warning" aria-live="polite"><div class="hel-callout-text">No connection. You can look, but nothing you change is saved.</div><button class="hel-button hel-callout-action">Try again</button></div>
<div class="scroll"><div class="app"><div class="line"><h1>Board games</h1><button class="hel-button mod-cta is-icon" aria-label="Add"><svg class="svg-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg></button></div>
<div class="line"><input class="hel-input" type="text" value="Azul" aria-label="Title"><button class="hel-button is-icon" aria-label="Save"><svg class="svg-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></button></div>
<p>Could not save it: No connection. Nothing was saved.</p>
<ul><li class="line"><span>Cascadia</span><span class="muted">Today</span></li><li class="line"><span>Wingspan</span><span class="muted">Yesterday</span></li></ul></div></div></div>
```

The strip is Helenite's. Everything below it is the app's own screen, here the starter that `create-helenite` makes. What was typed stays in the box.

```mockup
title: The same on a phone, over an app with its own header, scrolled down
width: 380
height: 340
<style>
body { padding: 0; } .page { display: flex; flex-direction: column; height: 330px; } .strip { margin: 0; flex: none; } .scroll { flex: 1; min-height: 0; overflow: auto; }
.head { position: sticky; top: 0; display: flex; align-items: center; justify-content: space-between; padding: var(--size-4-2) var(--size-4-4); background: var(--background-secondary); border-bottom: 1px solid var(--background-modifier-border); font-weight: var(--font-semibold); } ul { margin: 0; padding: 0 var(--size-4-4); list-style: none; } li { display: flex; justify-content: space-between; padding: var(--size-4-2) 0; border-bottom: 1px solid var(--background-modifier-border); } .muted { color: var(--text-muted); }
</style>
<div class="page"><div class="hel-callout callout is-warning strip" data-callout="warning" aria-live="polite"><div class="hel-callout-text">No connection. You can look, but nothing you change is saved.</div><button class="hel-button hel-callout-action">Try again</button></div>
<div class="scroll" id="s"><div class="head"><span>Window Moisture</span><button class="hel-button is-icon clickable-icon" aria-label="Add"><svg class="svg-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg></button></div>
<ul><li><span>Kitchen window</span><span class="muted">14.2 %</span></li><li><span>Bathroom window</span><span class="muted">17.8 %</span></li><li><span>Bedroom, left</span><span class="muted">12.1 %</span></li><li><span>Bedroom, right</span><span class="muted">12.6 %</span></li><li><span>Study</span><span class="muted">11.4 %</span></li><li><span>Hall</span><span class="muted">10.9 %</span></li><li><span>Attic</span><span class="muted">15.3 %</span></li><li><span>Cellar</span><span class="muted">19.0 %</span></li></ul></div></div>
<script>s.scrollTop = 60;</script>
```

The strip takes its own room at the top and the app scrolls under its own header, so neither covers the other. The place you had scrolled to is kept when the strip comes and goes.

### When the app cannot be used any more

```mockup
title: Taken off the app's list while it was open
width: 380
height: 210
<style>
body { padding: 0; } .page { display: flex; flex-direction: column; height: 200px; } .strip { margin: 0; flex: none; } .app { padding: var(--size-4-3) var(--size-4-4); } .app h1 { margin: 0 0 var(--size-4-2); } .line { display: flex; justify-content: space-between; padding: var(--size-4-2) 0; border-bottom: 1px solid var(--background-modifier-border); } .muted { color: var(--text-muted); }
</style>
<div class="page"><div class="hel-callout callout is-warning strip" data-callout="warning" aria-live="polite"><div class="hel-callout-text">You cannot open this app any more. Ask its owner to let you in again.</div></div>
<div class="app"><h1>Board games</h1><div class="line"><span>Cascadia</span><span class="muted">Today</span></div><div class="line"><span>Wingspan</span><span class="muted">Yesterday</span></div></div></div>
```

The same strip, because nothing works until something changes. The other refusals concern one change only, so they get no strip: the app shows the sentence where you pressed Save.

| What happened | Where | Words | Button |
|---|---|---|---|
| No connection | Strip | No connection. You can look, but nothing you change is saved. | Try again |
| Signed out | Strip | You are signed out. Sign in to go on. | Sign in |
| You were removed | Strip | You cannot open this app any more. Ask its owner to let you in again. | none |
| The data was moved away | Strip | This app's data was moved. Reload to open it where it is now. | Reload |
| Being moved | At the change | This app's data is being moved. You can look now, and change it in a few minutes. | |
| The database is full | At the change | The relay's sentence: The space for data at Helenite is full: 50 MB for all apps of this account together. Reading, deleting and exporting still work. | |
| Too many changes | At the change | The relay's sentence, with this month's number | |
| The connection broke during a save | At the change | The connection was lost. This may have been saved or not: look before you try again. | |

## Decisions

Already yours, from the approved design: the strip is at the top, the no-connection sentence and **Try again**, nothing is saved for later.

My calls:

1. **Placement:** above the app, full width, in its own room. It covers nothing except in an app that pins something to the window with `position: fixed`, which then lies over the strip. The docs tell app makers to use a sticky header.
2. **Text, no icon.** One line when wide, and it wraps on a phone. The button is a word, because no icon says "try again" clearly enough here.
3. **What shows when empty:** without a problem, no strip and no space for one. If nothing was read yet, the strip is the same and the app shows its own error below it.
4. **Signed out, removed and moved use the same strip.** Otherwise an old list would look live.
5. **Others' changes show within about 15 seconds,** while the page is in front, and at once when you come back to it. The same as on the Mac.
6. **A save after a pause first checks the connection,** for 3 seconds at most. A phone that just woke up then says "Nothing was saved" for certain, instead of "maybe". While the strip is up, a save is refused at once.
7. **`api.visitor()` always answers `{ email, owner }`,** so an app never has to check for nothing:

| Where | `email` | `owner` |
|---|---|---|
| Online, signed in | the visitor's; `null` if the relay has none | whether the app is theirs |
| Online, nobody signed in, or a site with no Helenite page around it | `null` | `false` |
| In the Mac app | your Helenite account's; `null` without one | `true`; `false` for a database someone else gave you a code for |

**An app you already have** needs no change and no new code: put it online again. Only an app that wants to show who added what calls `api.visitor()`.

## Not doing

Saving offline, a copy of the data kept in the browser, and the database of an app that is served from your Mac (HELENITE-925).

## For the build

Start from `main`, at 357dcf91 or later. It has the shim that talks to the page around the frame (`framed`).

**One file out, several in.** `web.js` has 350 lines and must stay one file: Helenite's bundler (`packages/publish/src/hosted/bundle.ts`), Deploy, the Hub and every site take exactly that file. With this work it would pass 500 lines. So its source moves to `packages/create-helenite/web-shim/` (`index`, `notes`, `frame`, `links`, `menu`, `db`, `strip`), and `scripts/web-shim.mjs` joins the parts into `templates/web/src/web/web.js`, with a first line that says it is generated. Join them, do not bundle: Helenite looks for the text `export function framed(`. A test fails when the output is stale. Rejected: a second file beside `web.js`, which every consumer would have to learn to copy.

**`db.js`** makes `api.db` from the page's calls `db.state` and `db.batch`:

- `query`, `run` and `batch` all send `db.batch`. `query` refuses anything but a `select`, and `run` refuses a `select`, with the Mac's words and `bad-request`: the relay would run either.
- Values are checked before they are sent. `NaN`, `undefined` and a `Date` would otherwise arrive as `null` or text, with no error.
- `tables` has the changed table and every table that refers to it, at any depth, from one `db.state({ schema: true })`. Too many is harmless; one too few hides a cascade from others.
- `onChange` starts the look at `db.state` with the first listener: every 15 seconds while visible, on `visibilitychange`, and on `online`. Counts that moved give `{ tables }`. After an outage it gives `{ tables: null }`. The app's own change fires at once and is not reported twice, so changes and looks take turns, as in Helenite's `main/db/hosted.ts`.
- Without a listener it looks only while the strip is up, so that the strip goes away by itself.
- `offline` from the page, or the window's `offline` event, puts the strip up. After `lost`, `db.state` is asked once more, for 5 seconds. If it answers, a read was too slow (`timeout`) and a change is "may have been saved or not". If not, the strip goes up too.
- `id()` and `now()` as on the Mac. Without a page around it, every call is refused with `unavailable`.

| From the page or relay | `err.code` for the app |
|---|---|
| `offline`, `lost`, `no-session`, `not-invited`, `no-database`, `moved` | `unavailable` |
| `held`, `loading`, `busy` | `busy` |
| `constraint`, `bad-request`, `not-portable`, `too-large`, `over-limit`, `timeout` | the same |
| anything else | `failed` |

The Mac's fuller SQL rules, such as an update that must set `updated_at`, are not repeated online: the app has met them on the Mac.

**`strip.js`** draws `ui.callout`'s markup (`hel-callout`, `is-warning`, `aria-live`, `hel-callout-action`), already in `helenite.css`. No part is missing. The shim cannot import `ui`, so a test compares its markup with `callout()`. While the strip shows, `body` is a column of the window's height and `#app` scrolls; the scroll position is carried over both ways. That rule goes in `WEB_BASE` in `assets.mjs`. **Sign in** and **Reload** send the page `load` with the current path, which reloads it.

**Files**

- `packages/create-helenite/web-shim/*`, `scripts/web-shim.mjs`, the generated `templates/web/src/web/web.js` and its copy in `packages/helenite-site-app`, `assets.mjs`
- Types: a new `packages/types/app-api.d.ts` with `Visitor` and `visitor()` (that package has only the plugin api today; add the file to its `files`), and the same in the starter beside `db-api.d.ts`
- Docs: `docs/dev/vault-apps.md` (the api table, and "Visitors of a published app cannot use its database", which is no longer true for an app at Helenite), `app-database-hosts.md`, `app-platforms.md`, `docs/site/build/app-api.mdx`, `mobile.mdx`, `changelog.mdx`, `packages/create-helenite/README.md`
- Skills: `helenite-apps/SKILL.md` and `storage.md`, which says an app can't be opened from other devices
- Tests: `test/web-shim.test.mjs`, `test/app-data.test.mjs`

**In the Helenite project:** `api.visitor()` in the Mac app (`packages/apps-runtime`: `sandbox/api.js`, `api.d.ts`, the broker), with the answers in the table above. The build session files it as a task of HELENITE-919. Neither half waits for the other; this one is needed first, because HELENITE-925 waits for it. Until the Mac's half is out, the docs say to check `typeof api.visitor === "function"`.

**Steps**

1. Split the shim and generate the file, with no change in behaviour: today's tests pass as they are.
2. `db.js` with its tests, then `api.visitor()`.
3. The strip, then types, docs, skills and changelog.
4. File the Helenite task.

## How to check

- **The starter's own tests** (`test/app-data.test.mjs`) run a second time with `webApi` in a fake frame. The page around it answers through `serveCaller` and the gateway's SQLite test store.
- **Errors:** each row of the two tables, `NaN` as a value, `query` with a `delete`, a cascade that reaches the other browser, and an own change reported once.
- **Timing:** with the strip up, a save is refused without a message to the page. After a pause with a page that never answers, within 3 seconds.
- **Against a local relay** (`pnpm --filter @helenite/relay local`, from `initiative/HELENITE-919`): two browsers, one app. A row added in one shows in the other within 15 seconds. Stop the relay: the strip shows and a save is refused. Start it: the strip goes by itself and the list is read again. Take one person off the list: their strip says so.
- **Pictures** of the strip wide and at 380 px, light and dark, over the starter and over an app with a sticky header, scrolled. The scroll position is the same before and after.
- `pnpm build`, `typecheck`, `test` and `check:size`.
