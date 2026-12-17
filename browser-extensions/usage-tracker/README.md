# Helenite usage tracker (browser extension)

Records which sites you use and, on Reddit, the posts you open and vote on, into a folder in your vault. The Helenite plugin **Website usage** (`catalog/plugins/website-usage`) reads that folder. Nothing is sent anywhere: the extension has no network code and no host permission beyond `reddit.com`.

## Install (Chrome)

1. `pnpm --filter @helenite/usage-tracker-extension build`
2. Open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick `browser-extensions/usage-tracker/dist`.
3. Open the extension's options and choose your vault's `Website Usage` folder (or the vault itself; the folder is made inside it).
4. Turn on the **Website usage** plugin in Helenite and allow its `fs:vault` permission.

## What it saves

Files `Website Usage/events-YYYY-MM-DD.jsonl`, one JSON object per line (format: `packages/usage-schema`).

- **Every site** (unless on the never-record list): domain, day, active seconds. Active means the tab is focused and you are not idle.
- **Detail sites** (Reddit by default): the path without query or hash and, per post, id, title, subreddit, author, flair, post type, link domain, NSFW flag, score and comment count when seen, and your action: open, upvote, downvote, unvote, save, unsave, comment made, share, hide.
- **Never:** post bodies, comment text, cookies, form fields, incognito windows.

The plugin owns the settings (pause, detail sites, never-record sites) and writes them to `_config.json` in the same folder. The extension re-reads it on every flush (every 30 seconds). If Chrome loses access to the folder, events wait in the extension and are written once you choose the folder again.

## Reddit

All knowledge of Reddit's markup is in `src/sites/reddit.ts`, with fixtures in `test/fixtures.ts`. It handles new Reddit (`<shreddit-post>`) and old Reddit (`div.thing`). Reddit changes its markup now and then; when a vote stops being recorded, update the selectors there and add a fixture.

## Not yet

Firefox, learning mode for sites without an adapter, other site adapters.
