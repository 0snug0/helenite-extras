# @helenite/demos

Helenite's product demos: short, scripted animations of the app, drawn from design-system parts and theme variables. The docs and the site show the same ones. They are not screen recordings: there are no images or video files in the package, so a demo follows light and dark and fits the width it is given.

```jsx
import { Demo } from "@helenite/demos";

<Demo name="agent" />
```

| Name | Shows |
| --- | --- |
| `write` | Writing a note: text, a task list, a link, tags |
| `agent` | An agent session: a request, a question to answer, the work done |
| `queue` | The work queue: a ticket filed, picked up, checked and merged |
| `build` | Building an app from notes, then opening it as a tab |
| `recipes` | Dinner asked for, the recipe the agent writes, ingredients ticked and the meal counted, then the accent turns orange |
| `activities` | The kids' week asked for on a Monday to Friday board, a widget with today in the note and side panel, then a narrow window |
| `groceries` | The week's dinners, a grocery list button asked for, one question, then the side panel list getting ticked |
| `chores` | A chores and bills tracker asked for, the water bill going from Late to Paid, then the same page on the web |
| `mobile` | A concept: a chores app asked for, in a browser and on a phone, then a ticket filed from the phone |

The package is source only (Preact and `@helenite/ui-kit`): the app that uses it bundles it, styles included. The page must have the design system's stylesheet, as every vault app frame and web export does.

## What a demo does

- Plays its steps in a loop.
- Stops while it is off screen or its tab is hidden, and goes on when it is seen again.
- Has an icon-only play/pause button, with a tooltip.
- Under `prefers-reduced-motion` shows its last frame, paused. Play still works.
- Below 480px of its own width (a container query) the side column goes; a demo's side panel stays. The queue is a board where there is room and a grouped list where there is not.

| Prop | Default | |
| --- | --- | --- |
| `name` | | `write`, `agent`, `queue`, `build`, `recipes`, `activities`, `groceries`, `chores` or `mobile` |
| `loop` | `true` | Start again after the last step |
| `autoplay` | `true` | Start playing when shown |
| `controls` | `true` | The play/pause button |
| `onEnd` | | Called when a demo that does not loop has shown its last step |

The window's height is `--product-demo-height` (300px; `recipes`, `activities`, `groceries`, `chores` and `mobile` are 344px).

## How a demo is written

A demo is data, in `src/demos/<name>.js`: a list of timed steps. Each step changes the frame the one before it left.

```js
{ ms: 1600, caption: "An agent picks it up", set: { reading: { lane: "doing" } } }
```

| Key | |
| --- | --- |
| `ms` | How long the step shows |
| `caption` | The line in the foot; stays until a later step changes it |
| `accent` | Recolours the window from this step on: `violet`, `teal`, `rose`, `orange`, or `none` for the theme's own. A demo with `accentOn: "<item id>"` recolours only that item |
| `narrow` | `true` shrinks the window to a narrow pane's width (300px) from this step on; `false` widens it again |
| `head`, `rail` | The line above the content, and the side column (`{ items, active }`) |
| `add` | Items to add: `{ id, kind, … }` |
| `set` | Changes to items, by id |
| `remove` | Ids to take away |

`src/frame.js` works out the frame at a step, `src/scene.js` draws each item kind with a design-system part (`chat`, `card`, `button`, `board`, `listRow`, `codeBlock`, `checkList`, `chip`), `src/scene-panels.js` the side panel and widget kinds (styles in `src/demos-panels.css`), `src/scene-web.js` the site, browser and phone kinds (styles in `src/demos-web.css`), and `src/player.js` is the timer. `typeIn(item)` makes the steps that write a line a few words at a time.

Sample content is made up. Use no real names and nothing from a real vault.

## Videos

```sh
pnpm --filter @helenite/demos record
```

writes `out/<name>-light.webm` and `out/<name>-dark.webm` for each demo (two files each, 1280 by 720), then opens each one to see that it plays. It is run by hand, never in CI, and `out/` is not committed.

- `-- --only agent,queue` records some of them.
- `-- --publish` also converts each one to `docs/brand/demos/<name>-<light|dark>.mp4` with FFmpeg (`scripts/encode.mjs`: H.264, at most 5 MB; needs `ffprobe` too for a video with sound). None of those are committed at present.
- A demo with `title` and `subtitle` is filmed as a video of its own (`scripts/cards.jsx`): a 2 s title card, the demo in a bordered window with its caption in a box underneath, and a 2.5 s end card where the logo builds itself. Keep its captions to 45 characters. Its MP4 has sound (`scripts/sound.mjs`: music, key ticks, pops and an end chime, all generated; no sound files), lined up by a marker the page shows before the title card (`scripts/sync.mjs`). The `.webm` in `out/` stays silent and uncut. The demos in a page are silent.
- `-- --page` only writes `out/index.html`: every demo, wide and narrow, to look at in a browser while changing one.

- `-- --only team` films the one video that is only a video, "You have an idea. Agents build it." (`scripts/team`): a whole Helenite window at 1280 by 720 (an agent session, its wizard and review card, the work queue, the built app) with a drawn pointer, a camera and named sounds. Its caption is large and over the window, with clear backdrop all round. Its MP4s, with sound, go to `out/team-<light|dark>.mp4` only: it is not among the demos above, so `<Demo name="team">` shows nothing, and `--publish` does not move it. A cut that has been watched and approved is copied by hand to `docs/brand/demos/`. Its steps use three more keys: `stage` (what the window shows around the items: `view`, `tabs`, `side`, `pointer`, `zoom`, the counts), `click` (the pointer presses) and `sound` (`click`, `pop` or `done`). `out/index.html?demo=team&step=30` shows one step, still.

It needs a browser: Playwright's Chromium (`pnpm --filter @helenite/demos exec playwright install chromium`), or failing that the Chrome installed on the machine.

## Checks

```sh
pnpm --filter @helenite/demos test
node scripts/design-check.mjs packages/demos
```
