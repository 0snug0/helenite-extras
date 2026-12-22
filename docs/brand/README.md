# Helenite logo

Copies of the logo for this repository's README. The masters, with every variant and the colours, live in the Helenite repository at `docs/brand/assets/`.

# Intro video

`intro/helenite-intro.mp4` and `intro/poster.png` are rendered by hand from `packages/intro-video` (its README says how) and committed, because CI does not render them. `.github/workflows/hub.yml` publishes both at `https://0snug0.github.io/helenite-extras/intro/`, where the site and the README play the video from.

# Demo videos

`demos/<name>-<light|dark>.mp4` are short videos of one product demo each, silent unless the demo has a title card (1280 by 720, at most 5 MB), rendered by hand and committed. Nothing publishes them: the site and the README do not play them.

| Name | Shows | Made with |
| --- | --- | --- |
| `theme` | Recolouring the workspace with a CSS snippet | `pnpm --filter @helenite/demos record -- --only theme --publish` |
| `widget` | Making a widget by asking for it, then turning the accent orange | `pnpm --filter @helenite/demos record -- --only widget --publish` |
| `plugin` | Making a plugin from a sentence, to a button in a side panel | `pnpm --filter @helenite/demos record -- --only plugin --publish` |
| `webapp` | A site made from a sentence, as a tab and then in a browser | `pnpm --filter @helenite/demos record -- --only webapp --publish` |
| `recipes` | "Dinner, sorted": a recipe asked for, ticked off and counted, then the accent turns orange (with sound) | `pnpm --filter @helenite/demos record -- --only recipes --publish` |
| `activities` | "Who is where": the kids' week on a board, a widget for today, then a narrow window (with sound) | `pnpm --filter @helenite/demos record -- --only activities --publish` |
| `groceries` | "Shopping, already done": the week's dinners, a plugin asked for, one question, then the grocery list ticked off (with sound) | `pnpm --filter @helenite/demos record -- --only groceries --publish` |
| `mobile` | "One app, two screens", a concept: a chores app in a browser and on a phone, then a ticket filed from the phone, which Helenite cannot do yet (with sound) | `pnpm --filter @helenite/demos record -- --only mobile --publish` |
| `reactive` | One app in a tab, a side panel and a note, filmed from the real Helenite | `node scripts/demo-reactive.mjs` |

`reactive` starts a second, hidden Helenite with a made-up vault, so your own is not touched. It needs Helenite in `/Applications` (or `HELENITE_APP`) and FFmpeg. The vault, the app and the steps are in `scripts/demo-reactive/`.
