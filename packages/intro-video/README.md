# @helenite/intro-video

Helenite's 48-second intro video: with music and typing sounds, 1920 by 1080, dark. It is a [HyperFrames](https://hyperframes.heygen.com) composition drawn from design-system parts and the product demos of `packages/demos`, with made-up books. It is not a screen recording, so nothing private can be in it.

| File | What it holds |
| --- | --- |
| `src/scenes.js` | The words, the windows' steps and every time, as data. Most changes are here. |
| `src/draw.js` | Draws every scene and step once, at load. |
| `src/timeline.js` | One paused GSAP timeline that shows and moves them. |
| `src/style.css` | The stage and the windows' places. |

## Change it

```
pnpm --filter @helenite/intro-video build    out/video/index.html, the composition as one file
pnpm --filter @helenite/intro-video render   the video and its poster, into docs/brand/intro/
```

`render` needs FFmpeg and Node 22.19 or newer, and downloads HyperFrames and a headless Chrome the first time. It runs on this computer only: no account, no upload, usage reporting off. It fails when the file is not 1920 by 1080, 30 frames a second, 40 seconds, H.264 without sound and at most 5 MB (200 KB for the poster).

To look at moments without rendering: `npx hyperframes@0.10.60 snapshot out/video --at 5,17.9,24`.

`hyperframes lint` reports the design system's CSS transitions, and `Date.now` and a selector in the bundled libraries. `src/style.css` turns every transition and animation on the stage off, and nothing on it reads the clock, so frames come out the same each time.

## Rules

- Show only what Helenite does today, with the app's own words for its actions.
- Made-up content only.
- Everything that moves is on the timeline: no CSS animation, no timer.

## Sound

`src/sound.js` makes the music, key presses, clicks and chimes from arithmetic: no samples and no downloads, so there is no licence to clear. Key presses and clicks take their times from `src/scenes.js`, so they follow the picture. `render` mixes the sound in with FFmpeg at -16 LUFS. All the words are on screen, so the video also works muted.
