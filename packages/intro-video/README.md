# @helenite/intro-video

Helenite's 54-second intro video: with music and typing sounds, 1920 by 1080, dark. It is a [HyperFrames](https://hyperframes.heygen.com) composition drawn from design-system parts and the product demos of `packages/demos`, with made-up books. Near the end the built app goes from dark to light, takes a theme that is asked for, rolls through ten themes, and the video closes on the logo. The themes are made up for the video. It is not a screen recording, so nothing private can be in it.

| File | What it holds |
| --- | --- |
| `src/scenes.js` | The words, the windows' steps and every time, as data. Most changes are here. |
| `src/themes.js` | The themes of the theme run: their names and colours. |
| `src/draw.js` | Draws every scene and step once, at load. |
| `src/timeline.js` | One paused GSAP timeline that shows and moves them. |
| `src/style.css` | The stage and the windows' places. |

## Change it

```
pnpm --filter @helenite/intro-video build    out/video/index.html, the composition as one file
pnpm --filter @helenite/intro-video render   the video and its poster, into docs/brand/intro/
```

`render` needs FFmpeg and Node 22.19 or newer, and downloads HyperFrames and a headless Chrome the first time. It runs on this computer only: no account, no upload, usage reporting off. It fails when the file is not 1920 by 1080, 30 frames a second, 54 seconds, H.264 with AAC sound and at most 5 MB (200 KB for the poster).

To look at moments without rendering: `npx hyperframes@0.10.60 snapshot out/video --at 5,17.9,24`.

`hyperframes lint` reports the design system's CSS transitions, and `Date.now` and a selector in the bundled libraries. `src/style.css` turns every transition and animation on the stage off, and nothing on it reads the clock, so frames come out the same each time.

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
