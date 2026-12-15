# Docs screenshots

`node scripts/docs-screenshots.mjs` takes the pictures in `docs/site/images` again. It needs a Mac with Helenite installed (or `HELENITE_APP=/path/to/Helenite.app`) and, for the apps it shows, a `pnpm build` first.

```
node scripts/docs-screenshots.mjs --list      # what there is
node scripts/docs-screenshots.mjs write/      # one tab
node scripts/docs-screenshots.mjs trust       # any shot whose name contains the word
```

## How it works

- A second Helenite starts with its own `HOME`, user data and a made-up vault (`demo.mjs`), so no picture can show your notes, tickets or tabs. Your running app is not touched.
- It is driven over the DevTools protocol (`--remote-debugging-port`), so dialogs, menus, the address bar and the Settings window can all be opened and captured, on or off screen.
- On exit it stops the app, unloads the `launchd` jobs that run made and deletes the folder. `--keep` keeps the folder.
- Each picture is cropped to one view or dialog, scaled down until it is under 120 KB.

## Add a shot

Add `{ name: '<tab>/<picture>', run(s, name) }` to a file in `shots/`, ending in `s.shot(name, { of: ['.selector'] })`. `studio.mjs` has the helpers. Then add the `<Frame>` to its page.

- A shot starts from one empty tab; `sides: { left: true }` opens a sidebar.
- `fresh: true` runs it in an instance that has never been set up.
- Clicks inside an app go through `appFrame` and `appClick`: apps are sandboxed frames.

## Not covered

The Domain dialog (`build/publish-access`) opens only for a claimed `helenite.app` username with a paid plan.
