# @helenite/intro-video

Helenite's 54-second intro video: with music and typing sounds, 1920 by 1080, dark. It is a [HyperFrames](https://hyperframes.heygen.com) composition drawn from design-system parts and the product demos of `packages/demos`, with made-up books. Near the end the built app goes from dark to light, takes a theme that is asked for, rolls through ten themes, and the video closes on the logo. The themes are made up for the video. It is not a screen recording, so nothing private can be in it.

| File | What it holds |
| --- | --- |
| `src/scenes.js` | The words, the windows' steps and every time, as data. Most changes are here. |
| `src/themes.js` | The themes of the theme run: their names and colours. |
| `src/draw.js` | Draws every scene and step once, at load. |
| `src/timeline.js` | One paused GSAP timeline that shows and moves them. |
| `src/style.css` | The stage and the windows' places. |
| `src/videos/` | The three "agents in your apps" videos, one data file each ([below](#agents-in-your-apps)). |
| `src/play.js` | The timeline of a video that is all data. |
| `src/kinds.js` | The parts only those videos draw: an app's card, the answer card, a waiting question, a proposed agent. |

## Change it

```
pnpm --filter @helenite/intro-video build    out/video/index.html, the composition as one file
pnpm --filter @helenite/intro-video render   the video and its poster, into docs/brand/intro/
```

Both take the name of another video (`button`, `sorter` or `desk`) after `--`; with none they make the site's, as before.

`render` needs FFmpeg and Node 22.19 or newer, and downloads HyperFrames and a headless Chrome the first time. It runs on this computer only: no account, no upload, usage reporting off. It fails when the file is not 1920 by 1080, 30 frames a second, 54 seconds (41 for the others), H.264 with AAC sound and at most 5 MB (200 KB for the poster).

To look at moments without rendering: `npx hyperframes@0.10.60 snapshot out/video --at 5,17.9,24`.

`hyperframes lint` reports the design system's CSS transitions, and `Date.now` and a selector in the bundled libraries. `src/style.css` turns every transition and animation on the stage off, and nothing on it reads the clock, so frames come out the same each time.

## Agents in your apps

Three more videos in the same look, 41 seconds each: one run of the music, 16 bars. Each shows one way an agent works inside something the user made. `render` writes them to `docs/brand/demos/agents-<name>.mp4` with a poster, `agents-<name>-poster.png`. The rendered files are not kept in the repository: the first cut was turned down (HELENITEEX-174), so render one to look at it, and commit it only once it is accepted. None is on the site.

| Name | Shows | What backs it in Helenite |
| --- | --- | --- |
| `button` | A party app whose buttons write the invitation, make a picture and start a session. The session's question shows in the app and is answered in Helenite's dialog. | `api.agent.complete`, `api.agent.picture`, `api.agent.ask`, `api.inbox.list` and `api.inbox.open`. Pictures need an Antigravity plan: `api.agent.picture` uses the user's own. |
| `sorter` | A session proposes a saved agent, it is approved to start by itself, and bills dropped in a folder wake it. Its question waits in the Inbox. | A proposal ("Add Bill sorter?"), the file trigger with **Starts by itself**, and the Inbox with its answer dialog. |
| `desk` | A plugin's panel with a column for each agent, where their questions are answered beside a note. | `inbox.mount` with a filter and `answer: "inline"`. |

```
pnpm --filter @helenite/intro-video build -- button     out/video-button/index.html
pnpm --filter @helenite/intro-video render -- button    the video and its poster, into docs/brand/demos/
npx hyperframes@0.10.60 snapshot out/video-button --at 9,16,22,31
```

A video is one data file, `src/videos/<name>.js`, with five lists. Times are beats of the music (`beat`), and a scene starts on a bar.

| List | Holds |
| --- | --- |
| `SCENES` | The words: `[id, the bar it starts on, lines]`. The first is the title and the last the logo. |
| `WINDOWS` | Each window as a demo whose steps have `at`, with its `size`. `dialog: true` puts it over the others, which dim. |
| `STAGE` | When each window comes (`in`), where (`to`: `left`, `right`, `middle` or `over`), its `moves` and when it goes (`out`). |
| `POINTER` | What is pressed and when: `to` is an item's id and a selector inside it. |
| `POSTER_AT` | The moment the poster shows. |

To add a video, write its file, add it to `src/videos/index.js` and its words to `test/videos.test.js`. Check the story against Helenite's code first: `sorter` drops its bills in together because a file trigger is dropped while a session of that agent runs, and every answer card has **Submit** because Helenite's does.

## Rules

- Show only what Helenite does today, with the app's own words for its actions.
- Made-up content only.
- Everything that moves is on the timeline: no CSS animation, no timer.

## Sound

`src/sound.js` puts three recordings together, at the times in `src/scenes.js`: keys while something is typed, a click for each press of the pointer and each change of scheme or theme, and the music under it all. The scenes are timed in beats of the music (95 a minute), so each one starts on a bar. The track is 41 seconds long, so its last part repeats 8 bars to reach the end. `render` mixes it with FFmpeg at -16 LUFS and fades the end. The music file starts one bar before the drums come in, so they start with the scene that builds the app. All the words are on screen, so the video also works muted.

The recordings in `sound/` are all [CC0](https://creativecommons.org/publicdomain/zero/1.0/): free to use and share, no credit needed. Thanks all the same to:

| File | Recording | By |
|---|---|---|
| `music.mp3` | [Waiting Around (LoFi, Calm)](https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/waiting-around-lofi-calm/) | HoliznaCC0 |
| `keys.mp3` | [Mechanical keyboard typing (slow, individual keys)](https://freesound.org/people/mccreery/sounds/509171/) | mccreery |
| `clicks.mp3` | [Mouse Clicks](https://freesound.org/people/Ezcah/sounds/208204/) | Ezcah |
