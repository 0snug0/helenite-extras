# Helenite usage tracker (browser extension)

Records which sites you use and, on Reddit, the posts you open and vote on, into a folder in your project. The Helenite plugin **Website usage** (`catalog/plugins/website-usage`) reads that folder. Nothing is sent anywhere: the extension has no network code and no host permission beyond `reddit.com` (other sites only when you press Learn this site, one site at a time).

## Install (Chrome)

1. `pnpm --filter @helenite/usage-tracker-extension build`
2. Open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick `browser-extensions/usage-tracker/dist`.
3. Open the extension's options and choose your project's `Website Usage` folder (or the project folder itself; the folder is made inside it).
4. Turn on the **Website usage** plugin in Helenite and allow its `fs:vault` permission.

## What it saves

Files `Website Usage/events-YYYY-MM-DD.jsonl`, one JSON object per line (format: `packages/usage-schema`).

- **Every site** (unless on the never-record list): domain, day, active seconds. Active means the tab is focused and you are not idle.
- **Detail sites** (Reddit by default): the path without query or hash and, per post, id, title, subreddit, author, flair, post type, link domain, NSFW flag, score and comment count when seen, and your action: open, upvote, downvote, unvote, save, unsave, comment made, share, hide.
- **Never:** post bodies, comment text, cookies, form fields, incognito windows.

The plugin owns the settings (pause, detail sites, never-record sites) and writes them to `_config.json` in the same folder. The extension re-reads it on every flush (every 30 seconds). If Chrome loses access to the folder, events wait in the extension and are written once you choose the folder again.

## Learn this site (sites without an adapter)

In the popup on any site (not Reddit), press **Learn this site** (graduation-cap icon). Chrome asks for that one site's permission (`optional_host_permissions`, with `scripting`); nothing broader is ever requested.

1. For 100 samples the extension keeps **structure only**: a URL pattern (ids turned into `:id`, query keys without values), the page title, `h1`/`h2`, byline, `og:type` and JSON-LD names, and the label (40 characters at most) of a clicked button or link. Never field values, passwords, cookies, request or response bodies, typed text, or anything inside a form, input or editable element. A sample holding anything that looks like a secret (email, token, card number, long hex or base64) is dropped whole.
2. Samples stay in the extension. At 100 (or when you stop early in Helenite, with at least 20) the extension writes one transient `Website Usage/learning/<domain>.samples.json`; progress is `learning/<domain>.progress.json`.
3. The plugin's scorer keeps useful fields, drops constants, noise, secrets and long text, writes `profiles/<domain>.json` (`status: review`) and deletes the samples. You switch fields off and press **Start recording** in Helenite.
4. An `active` profile makes the extension write `{"t":"item"}` lines with the enabled fields' values into the day file, and nothing else.

`_config.json` carries `learnSites` and `learnStop` for this. Delete a profile or press Relearn in Helenite to start over.

## Reddit

All knowledge of Reddit's markup is in `src/sites/reddit.ts`, with fixtures in `test/fixtures.ts`. It handles new Reddit (`<shreddit-post>`) and old Reddit (`div.thing`). Reddit changes its markup now and then; when a vote stops being recorded, update the selectors there and add a fixture.

## Not yet

Firefox, other site adapters.
