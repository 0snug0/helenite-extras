# Helenite logo

Copies of the logo for this repository's README. The masters, with every variant and the colours, live in the Helenite repository at `docs/brand/assets/`.

# Intro video

`intro/helenite-intro.mp4` and `intro/poster.png` are rendered by hand from `packages/intro-video` (its README says how) and committed, because CI does not render them. `.github/workflows/hub.yml` publishes both at `https://0snug0.github.io/helenite-extras/intro/`, where the site and the README play the video from.

# Demo videos

`demos/<name>-<light|dark>.mp4` are short videos of one product demo each, with a title card and sound (1280 by 720, at most 5 MB), rendered by hand and committed. Nothing publishes them: the site and the README do not play them.

| Name | Shows | Made with |
| --- | --- | --- |
| `recipes` | "Dinner, sorted": a recipe asked for, ticked off and counted, then the accent turns orange (with sound) | `pnpm --filter @helenite/demos record -- --only recipes --publish` |
| `activities` | "Who is where": the kids' week on a board, a widget for today, then a narrow window (with sound) | `pnpm --filter @helenite/demos record -- --only activities --publish` |
| `groceries` | "Shopping, already done": the week's dinners, a plugin asked for, one question, then the grocery list ticked off (with sound) | `pnpm --filter @helenite/demos record -- --only groceries --publish` |
| `chores` | "The house, on one page": a chores and bills tracker asked for, the water bill paid, then the same page on the web (with sound) | `pnpm --filter @helenite/demos record -- --only chores --publish` |
| `mobile` | "One app, two screens", a concept: a chores app in a browser and on a phone, then a ticket filed from the phone, which Helenite cannot do yet (with sound) | `pnpm --filter @helenite/demos record -- --only mobile --publish` |

# Agents in your apps videos

`demos/agents-<name>.mp4` and `demos/agents-<name>-poster.png` are three 41-second videos in the look of the intro video, with its music and typing sounds (1920 by 1080, dark, at most 5 MB). Each shows one way an agent works inside something you made. They are rendered by hand from `packages/intro-video` and committed. Nothing publishes them: the site and the README do not play them. All content is made up.

| Name | Shows | Made with |
| --- | --- | --- |
| `button` | "Put an agent behind a button": a party app whose buttons write the invitation, make a picture for it and start a session, whose question the app shows and Helenite's dialog answers. Pictures need an Antigravity plan: `api.agent.picture` uses the user's own | `pnpm --filter @helenite/intro-video render -- button` |
| `sorter` | "Drop it in. It gets done.": a session proposes a saved agent, it is approved to start by itself, and bills dropped in a folder wake it. Its one question waits in the Inbox | `pnpm --filter @helenite/intro-video render -- sorter` |
| `desk` | "Make Helenite work your way": a plugin's own panel with a column for each agent, where their questions are answered beside a note | `pnpm --filter @helenite/intro-video render -- desk` |
