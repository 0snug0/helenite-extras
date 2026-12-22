# Redo the demo videos (HELENITEEX-87)

Five short videos (four everyday family jobs, and one app on web and iPhone), each with a title card, a framed window, one big caption and sound. They replace the old ones. Approved; the web and iPhone video is filmed as a concept.

## Why

The first videos did not land: no border or title, weak captions, no sound, and examples like "Seed swap" that nobody recognised.

## Engineering review

**Approach.** Keep the scripted demo engine (`packages/demos`) and draw all five stories with it. Add the title card, frame, caption bar and sound to the recorder only, so the demos on the site and docs stay silent and unchanged.

Not chosen: filming the real app, as the old `reactive` video did. It needs a working app, widget, plugin and web export for each story, and a Mac to re-film.

| Part | Change | Files (`packages/demos`) |
|---|---|---|
| Title and frame | Each demo gets `title` and `subtitle`; the recording page shows them for 2 s, then the window, then the animated logo for 2.5 s | `scripts/page.jsx`, `scripts/page.css` |
| Narrow moment | A step key `narrow` shrinks the window to 300px; its own width rules apply | `src/frame.js`, `src/Demo.jsx`, `src/demos.css` |
| Sound | New `scripts/sound.mjs` makes the music and effects from numbers; no sound files | `scripts/encode.mjs` (AAC track) |
| Sync | The page flashes a marker colour and logs when each step is drawn; the recorder cuts the video at the marker, so sounds land on their frames | `scripts/record.mjs` |
| Cleanup (HELENITEEX-92) | Delete demos `theme`, `widget`, `plugin`, `webapp`, the `reactive` script and test, and the 10 old files. The site and docs use none of them | `src/demos/`, `scripts/demo-reactive*`, `docs/brand/` |

**Risks**

- Sync could drift: checked by a test on the cue times and by looking at still frames at each cue.
- I cannot judge how the music sounds. You will need to listen; changing it means editing one file and recording again.
- Five columns in the week view are tight at video size; titles stay two words.
- The intro video uses free recorded sounds. You asked for generated ones, so only its mixing method is reused.

**How it is checked.** `pnpm test`, `pnpm check:size`, the design check, and the recorder, which fails unless each file is 1280x720 H.264 with AAC sound and at most 5 MB.

## Decisions to lock

| Decision | Choice |
|---|---|
| Length | About 25 to 35 seconds each |
| End card | 2.5 s: the logo builds itself (your request), with the line "Your notes, your apps" |
| Title card | 2 s: Helenite logo, a short title, one line under it, centred |
| Frame | Bordered window, caption bar in its own box below it |
| Caption | One line, large, centred, at most 45 characters. No play button in videos |
| Icons or text | Window controls stay as the app draws them; no new buttons with words beyond the story's own ("Copy list") |
| Narrow | The window shrinks to 300px: the side column goes, the caption bar stays full width |
| When empty | A video never shows an empty window: the first frame after the title already has content |
| Sound | Calm generated music, quiet key ticks while typing, a soft pop when something appears, a short chime at the end. Fades in and out |
| Where each old feature goes | Accent colour: recipes. Widget and narrow width: kids' week. Plugin: groceries. Web export: chores and bills |
| Names | Made up: Mia and Leo |
| Files | `recipes`, `activities`, `groceries`, `chores`, `mobile`, each `-light.mp4` and `-dark.mp4` in `docs/brand/demos/` |

## Design

Frames are drawn at half video size; the recording doubles them.

### Title card (all five)

```mockup
title: Title card (video frame)
width: 640
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style>
<style>.on-dark{display:none}.theme-dark .on-dark{display:inline}.theme-dark .on-light{display:none}</style><div class="stage title"><svg height="28" class=" on-light" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -29.25 206.04 31.65"><g transform="translate(-0.81 -44.70) scale(0.8125)"><path d="M1 50 L20 27 L28 50 Z" fill="#0f5a43" stroke="#0f5a43" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L32 32 L28 50 Z" fill="#2fa57d" stroke="#2fa57d" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L40 50 L28 50 Z" fill="#1d7c5d" stroke="#1d7c5d" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L44 28 L40 50 Z" fill="#6fdcb0" stroke="#6fdcb0" stroke-width=".35" stroke-linejoin="round"/><path d="M44 28 L63 50 L40 50 Z" fill="#145f47" stroke="#145f47" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L23 31 L10 42 L6 43 Z" fill="#fff" fill-opacity="0.35"/><path d="M44 28 L46 31.5 L42 33 Z" fill="#fff" fill-opacity="0.5"/></g><path transform="translate(62.38 0)" d="M6.47-11.64C6.47-14.75 8.40-16.52 11.04-16.52C13.61-16.52 15.19-14.84 15.19-12.01L15.19 0L19.07 0L19.07-12.48C19.07-17.33 16.38-19.90 12.38-19.90C9.69-19.90 7.66-18.72 6.43-16.12L6.43-26.19L2.60-26.19L2.60 0L6.47 0ZM33.09 0.40C37.29 0.40 40.30-1.65 41.23-4.71L37.59-5.57C36.90-3.74 35.29-2.79 33.13-2.79C29.91-2.79 27.73-4.85 27.59-8.65L41.53-8.65L41.53-10.02C41.53-17.10 37.24-19.90 32.76-19.90C27.25-19.90 23.70-15.73 23.70-9.69C23.70-3.59 27.29 0.40 33.09 0.40ZM27.61-11.53C27.82-14.36 29.68-16.70 32.77-16.70C35.74-16.70 37.41-14.63 37.70-11.53ZM49.99-26.19L46.12-26.19L46.12 0L49.99 0ZM64.03 0.40C68.23 0.40 71.23-1.65 72.17-4.71L68.53-5.57C67.84-3.74 66.22-2.79 64.06-2.79C60.85-2.79 58.67-4.85 58.53-8.65L72.46-8.65L72.46-10.02C72.46-17.10 68.18-19.90 63.69-19.90C58.19-19.90 54.64-15.73 54.64-9.69C54.64-3.59 58.23 0.40 64.03 0.40ZM58.54-11.53C58.75-14.36 60.62-16.70 63.71-16.70C66.68-16.70 68.35-14.63 68.63-11.53ZM80.93-11.64C80.93-14.75 82.86-16.52 85.50-16.52C88.06-16.52 89.65-14.84 89.65-12.01L89.65 0L93.51 0L93.51-12.48C93.51-17.33 90.84-19.90 86.83-19.90C84.06-19.90 82.00-18.65 80.77-15.87L80.75-19.65L77.06-19.65L77.06 0L80.93 0ZM99.08 0L102.94 0L102.94-19.65L99.08-19.65ZM101.03-22.66C102.36-22.66 103.47-23.68 103.47-24.94C103.47-26.23 102.36-27.25 101.03-27.25C99.69-27.25 98.59-26.23 98.59-24.94C98.59-23.68 99.69-22.66 101.03-22.66ZM116.91-19.65L112.99-19.65L112.99-24.33L109.12-24.33L109.12-19.65L106.26-19.65L106.26-16.51L109.12-16.51L109.12-4.99C109.12-1.65 111.18 0.26 114.75 0.26C115.64 0.26 116.63 0.14 117.45-0.14L116.77-3.23C116.29-3.13 115.54-3.02 115.13-3.02C113.61-3.02 112.99-3.73 112.99-5.31L112.99-16.51L116.91-16.51ZM129.59 0.40C133.79 0.40 136.80-1.65 137.73-4.71L134.09-5.57C133.41-3.74 131.79-2.79 129.63-2.79C126.41-2.79 124.23-4.85 124.09-8.65L138.03-8.65L138.03-10.02C138.03-17.10 133.74-19.90 129.26-19.90C123.76-19.90 120.21-15.73 120.21-9.69C120.21-3.59 123.79 0.40 129.59 0.40ZM124.11-11.53C124.32-14.36 126.18-16.70 129.28-16.70C132.25-16.70 133.92-14.63 134.20-11.53Z" fill="#103a2c"/></svg><svg height="28" class=" on-dark" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -29.25 206.04 31.65"><g transform="translate(-0.81 -44.70) scale(0.8125)"><path d="M1 50 L20 27 L28 50 Z" fill="#1f8a66" stroke="#1f8a66" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L32 32 L28 50 Z" fill="#5fd3a6" stroke="#5fd3a6" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L40 50 L28 50 Z" fill="#34b585" stroke="#34b585" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L44 28 L40 50 Z" fill="#c4f5df" stroke="#c4f5df" stroke-width=".35" stroke-linejoin="round"/><path d="M44 28 L63 50 L40 50 Z" fill="#2a9c74" stroke="#2a9c74" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L23 31 L10 42 L6 43 Z" fill="#fff" fill-opacity="0.35"/><path d="M44 28 L46 31.5 L42 33 Z" fill="#fff" fill-opacity="0.5"/></g><path transform="translate(62.38 0)" d="M6.47-11.64C6.47-14.75 8.40-16.52 11.04-16.52C13.61-16.52 15.19-14.84 15.19-12.01L15.19 0L19.07 0L19.07-12.48C19.07-17.33 16.38-19.90 12.38-19.90C9.69-19.90 7.66-18.72 6.43-16.12L6.43-26.19L2.60-26.19L2.60 0L6.47 0ZM33.09 0.40C37.29 0.40 40.30-1.65 41.23-4.71L37.59-5.57C36.90-3.74 35.29-2.79 33.13-2.79C29.91-2.79 27.73-4.85 27.59-8.65L41.53-8.65L41.53-10.02C41.53-17.10 37.24-19.90 32.76-19.90C27.25-19.90 23.70-15.73 23.70-9.69C23.70-3.59 27.29 0.40 33.09 0.40ZM27.61-11.53C27.82-14.36 29.68-16.70 32.77-16.70C35.74-16.70 37.41-14.63 37.70-11.53ZM49.99-26.19L46.12-26.19L46.12 0L49.99 0ZM64.03 0.40C68.23 0.40 71.23-1.65 72.17-4.71L68.53-5.57C67.84-3.74 66.22-2.79 64.06-2.79C60.85-2.79 58.67-4.85 58.53-8.65L72.46-8.65L72.46-10.02C72.46-17.10 68.18-19.90 63.69-19.90C58.19-19.90 54.64-15.73 54.64-9.69C54.64-3.59 58.23 0.40 64.03 0.40ZM58.54-11.53C58.75-14.36 60.62-16.70 63.71-16.70C66.68-16.70 68.35-14.63 68.63-11.53ZM80.93-11.64C80.93-14.75 82.86-16.52 85.50-16.52C88.06-16.52 89.65-14.84 89.65-12.01L89.65 0L93.51 0L93.51-12.48C93.51-17.33 90.84-19.90 86.83-19.90C84.06-19.90 82.00-18.65 80.77-15.87L80.75-19.65L77.06-19.65L77.06 0L80.93 0ZM99.08 0L102.94 0L102.94-19.65L99.08-19.65ZM101.03-22.66C102.36-22.66 103.47-23.68 103.47-24.94C103.47-26.23 102.36-27.25 101.03-27.25C99.69-27.25 98.59-26.23 98.59-24.94C98.59-23.68 99.69-22.66 101.03-22.66ZM116.91-19.65L112.99-19.65L112.99-24.33L109.12-24.33L109.12-19.65L106.26-19.65L106.26-16.51L109.12-16.51L109.12-4.99C109.12-1.65 111.18 0.26 114.75 0.26C115.64 0.26 116.63 0.14 117.45-0.14L116.77-3.23C116.29-3.13 115.54-3.02 115.13-3.02C113.61-3.02 112.99-3.73 112.99-5.31L112.99-16.51L116.91-16.51ZM129.59 0.40C133.79 0.40 136.80-1.65 137.73-4.71L134.09-5.57C133.41-3.74 131.79-2.79 129.63-2.79C126.41-2.79 124.23-4.85 124.09-8.65L138.03-8.65L138.03-10.02C138.03-17.10 133.74-19.90 129.26-19.90C123.76-19.90 120.21-15.73 120.21-9.69C120.21-3.59 123.79 0.40 129.59 0.40ZM124.11-11.53C124.32-14.36 126.18-16.70 129.28-16.70C132.25-16.70 133.92-14.63 134.20-11.53Z" fill="#dff7ec"/></svg><h1>Dinner, sorted</h1><p>Make a recipe and keep track of it</p></div>
```

```mockup
title: Title card: narrow pane
width: 360
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style><style>.cap{white-space:normal}</style>
<style>.on-dark{display:none}.theme-dark .on-dark{display:inline}.theme-dark .on-light{display:none}</style><div class="stage title"><svg height="28" class=" on-light" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -29.25 206.04 31.65"><g transform="translate(-0.81 -44.70) scale(0.8125)"><path d="M1 50 L20 27 L28 50 Z" fill="#0f5a43" stroke="#0f5a43" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L32 32 L28 50 Z" fill="#2fa57d" stroke="#2fa57d" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L40 50 L28 50 Z" fill="#1d7c5d" stroke="#1d7c5d" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L44 28 L40 50 Z" fill="#6fdcb0" stroke="#6fdcb0" stroke-width=".35" stroke-linejoin="round"/><path d="M44 28 L63 50 L40 50 Z" fill="#145f47" stroke="#145f47" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L23 31 L10 42 L6 43 Z" fill="#fff" fill-opacity="0.35"/><path d="M44 28 L46 31.5 L42 33 Z" fill="#fff" fill-opacity="0.5"/></g><path transform="translate(62.38 0)" d="M6.47-11.64C6.47-14.75 8.40-16.52 11.04-16.52C13.61-16.52 15.19-14.84 15.19-12.01L15.19 0L19.07 0L19.07-12.48C19.07-17.33 16.38-19.90 12.38-19.90C9.69-19.90 7.66-18.72 6.43-16.12L6.43-26.19L2.60-26.19L2.60 0L6.47 0ZM33.09 0.40C37.29 0.40 40.30-1.65 41.23-4.71L37.59-5.57C36.90-3.74 35.29-2.79 33.13-2.79C29.91-2.79 27.73-4.85 27.59-8.65L41.53-8.65L41.53-10.02C41.53-17.10 37.24-19.90 32.76-19.90C27.25-19.90 23.70-15.73 23.70-9.69C23.70-3.59 27.29 0.40 33.09 0.40ZM27.61-11.53C27.82-14.36 29.68-16.70 32.77-16.70C35.74-16.70 37.41-14.63 37.70-11.53ZM49.99-26.19L46.12-26.19L46.12 0L49.99 0ZM64.03 0.40C68.23 0.40 71.23-1.65 72.17-4.71L68.53-5.57C67.84-3.74 66.22-2.79 64.06-2.79C60.85-2.79 58.67-4.85 58.53-8.65L72.46-8.65L72.46-10.02C72.46-17.10 68.18-19.90 63.69-19.90C58.19-19.90 54.64-15.73 54.64-9.69C54.64-3.59 58.23 0.40 64.03 0.40ZM58.54-11.53C58.75-14.36 60.62-16.70 63.71-16.70C66.68-16.70 68.35-14.63 68.63-11.53ZM80.93-11.64C80.93-14.75 82.86-16.52 85.50-16.52C88.06-16.52 89.65-14.84 89.65-12.01L89.65 0L93.51 0L93.51-12.48C93.51-17.33 90.84-19.90 86.83-19.90C84.06-19.90 82.00-18.65 80.77-15.87L80.75-19.65L77.06-19.65L77.06 0L80.93 0ZM99.08 0L102.94 0L102.94-19.65L99.08-19.65ZM101.03-22.66C102.36-22.66 103.47-23.68 103.47-24.94C103.47-26.23 102.36-27.25 101.03-27.25C99.69-27.25 98.59-26.23 98.59-24.94C98.59-23.68 99.69-22.66 101.03-22.66ZM116.91-19.65L112.99-19.65L112.99-24.33L109.12-24.33L109.12-19.65L106.26-19.65L106.26-16.51L109.12-16.51L109.12-4.99C109.12-1.65 111.18 0.26 114.75 0.26C115.64 0.26 116.63 0.14 117.45-0.14L116.77-3.23C116.29-3.13 115.54-3.02 115.13-3.02C113.61-3.02 112.99-3.73 112.99-5.31L112.99-16.51L116.91-16.51ZM129.59 0.40C133.79 0.40 136.80-1.65 137.73-4.71L134.09-5.57C133.41-3.74 131.79-2.79 129.63-2.79C126.41-2.79 124.23-4.85 124.09-8.65L138.03-8.65L138.03-10.02C138.03-17.10 133.74-19.90 129.26-19.90C123.76-19.90 120.21-15.73 120.21-9.69C120.21-3.59 123.79 0.40 129.59 0.40ZM124.11-11.53C124.32-14.36 126.18-16.70 129.28-16.70C132.25-16.70 133.92-14.63 134.20-11.53Z" fill="#103a2c"/></svg><svg height="28" class=" on-dark" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -29.25 206.04 31.65"><g transform="translate(-0.81 -44.70) scale(0.8125)"><path d="M1 50 L20 27 L28 50 Z" fill="#1f8a66" stroke="#1f8a66" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L32 32 L28 50 Z" fill="#5fd3a6" stroke="#5fd3a6" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L40 50 L28 50 Z" fill="#34b585" stroke="#34b585" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L44 28 L40 50 Z" fill="#c4f5df" stroke="#c4f5df" stroke-width=".35" stroke-linejoin="round"/><path d="M44 28 L63 50 L40 50 Z" fill="#2a9c74" stroke="#2a9c74" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L23 31 L10 42 L6 43 Z" fill="#fff" fill-opacity="0.35"/><path d="M44 28 L46 31.5 L42 33 Z" fill="#fff" fill-opacity="0.5"/></g><path transform="translate(62.38 0)" d="M6.47-11.64C6.47-14.75 8.40-16.52 11.04-16.52C13.61-16.52 15.19-14.84 15.19-12.01L15.19 0L19.07 0L19.07-12.48C19.07-17.33 16.38-19.90 12.38-19.90C9.69-19.90 7.66-18.72 6.43-16.12L6.43-26.19L2.60-26.19L2.60 0L6.47 0ZM33.09 0.40C37.29 0.40 40.30-1.65 41.23-4.71L37.59-5.57C36.90-3.74 35.29-2.79 33.13-2.79C29.91-2.79 27.73-4.85 27.59-8.65L41.53-8.65L41.53-10.02C41.53-17.10 37.24-19.90 32.76-19.90C27.25-19.90 23.70-15.73 23.70-9.69C23.70-3.59 27.29 0.40 33.09 0.40ZM27.61-11.53C27.82-14.36 29.68-16.70 32.77-16.70C35.74-16.70 37.41-14.63 37.70-11.53ZM49.99-26.19L46.12-26.19L46.12 0L49.99 0ZM64.03 0.40C68.23 0.40 71.23-1.65 72.17-4.71L68.53-5.57C67.84-3.74 66.22-2.79 64.06-2.79C60.85-2.79 58.67-4.85 58.53-8.65L72.46-8.65L72.46-10.02C72.46-17.10 68.18-19.90 63.69-19.90C58.19-19.90 54.64-15.73 54.64-9.69C54.64-3.59 58.23 0.40 64.03 0.40ZM58.54-11.53C58.75-14.36 60.62-16.70 63.71-16.70C66.68-16.70 68.35-14.63 68.63-11.53ZM80.93-11.64C80.93-14.75 82.86-16.52 85.50-16.52C88.06-16.52 89.65-14.84 89.65-12.01L89.65 0L93.51 0L93.51-12.48C93.51-17.33 90.84-19.90 86.83-19.90C84.06-19.90 82.00-18.65 80.77-15.87L80.75-19.65L77.06-19.65L77.06 0L80.93 0ZM99.08 0L102.94 0L102.94-19.65L99.08-19.65ZM101.03-22.66C102.36-22.66 103.47-23.68 103.47-24.94C103.47-26.23 102.36-27.25 101.03-27.25C99.69-27.25 98.59-26.23 98.59-24.94C98.59-23.68 99.69-22.66 101.03-22.66ZM116.91-19.65L112.99-19.65L112.99-24.33L109.12-24.33L109.12-19.65L106.26-19.65L106.26-16.51L109.12-16.51L109.12-4.99C109.12-1.65 111.18 0.26 114.75 0.26C115.64 0.26 116.63 0.14 117.45-0.14L116.77-3.23C116.29-3.13 115.54-3.02 115.13-3.02C113.61-3.02 112.99-3.73 112.99-5.31L112.99-16.51L116.91-16.51ZM129.59 0.40C133.79 0.40 136.80-1.65 137.73-4.71L134.09-5.57C133.41-3.74 131.79-2.79 129.63-2.79C126.41-2.79 124.23-4.85 124.09-8.65L138.03-8.65L138.03-10.02C138.03-17.10 133.74-19.90 129.26-19.90C123.76-19.90 120.21-15.73 120.21-9.69C120.21-3.59 123.79 0.40 129.59 0.40ZM124.11-11.53C124.32-14.36 126.18-16.70 129.28-16.70C132.25-16.70 133.92-14.63 134.20-11.53Z" fill="#dff7ec"/></svg><h1>Dinner, sorted</h1><p>Make a recipe and keep track of it</p></div>
```

### End card (all five)

After the last step, 2.5 s: the green facets of the mountain drop into place one after another, a glint crosses it, the word "helenite" fades in, then one line under it. The end chime lands with the glint. Press Restart to replay it.

```mockup
title: End card (animated)
width: 640
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style><style>
.title .logo{height:64px;overflow:visible}
.logo g path{animation:rise .5s cubic-bezier(.2,1.4,.4,1) both;transform-box:fill-box}
.logo g path:nth-child(1){animation-delay:.1s}.logo g path:nth-child(2){animation-delay:.22s}.logo g path:nth-child(3){animation-delay:.34s}.logo g path:nth-child(4){animation-delay:.46s}.logo g path:nth-child(5){animation-delay:.58s}
.logo g path:nth-child(n+6){animation:glint .7s .9s both}
.logo>path{animation:word .4s both;animation-delay:.8s}
.title p{animation:word .5s 1.4s both}
@keyframes rise{from{opacity:0;translate:0 -18px;scale:.6}}
@keyframes glint{from{opacity:0}50%{opacity:1;filter:brightness(2)}}
@keyframes word{from{opacity:0}}
</style>
<style>.on-dark{display:none}.theme-dark .on-dark{display:inline}.theme-dark .on-light{display:none}</style><div class="stage title"><svg height="64" class="logo on-light" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -29.25 206.04 31.65"><g transform="translate(-0.81 -44.70) scale(0.8125)"><path d="M1 50 L20 27 L28 50 Z" fill="#0f5a43" stroke="#0f5a43" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L32 32 L28 50 Z" fill="#2fa57d" stroke="#2fa57d" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L40 50 L28 50 Z" fill="#1d7c5d" stroke="#1d7c5d" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L44 28 L40 50 Z" fill="#6fdcb0" stroke="#6fdcb0" stroke-width=".35" stroke-linejoin="round"/><path d="M44 28 L63 50 L40 50 Z" fill="#145f47" stroke="#145f47" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L23 31 L10 42 L6 43 Z" fill="#fff" fill-opacity="0.35"/><path d="M44 28 L46 31.5 L42 33 Z" fill="#fff" fill-opacity="0.5"/></g><path transform="translate(62.38 0)" d="M6.47-11.64C6.47-14.75 8.40-16.52 11.04-16.52C13.61-16.52 15.19-14.84 15.19-12.01L15.19 0L19.07 0L19.07-12.48C19.07-17.33 16.38-19.90 12.38-19.90C9.69-19.90 7.66-18.72 6.43-16.12L6.43-26.19L2.60-26.19L2.60 0L6.47 0ZM33.09 0.40C37.29 0.40 40.30-1.65 41.23-4.71L37.59-5.57C36.90-3.74 35.29-2.79 33.13-2.79C29.91-2.79 27.73-4.85 27.59-8.65L41.53-8.65L41.53-10.02C41.53-17.10 37.24-19.90 32.76-19.90C27.25-19.90 23.70-15.73 23.70-9.69C23.70-3.59 27.29 0.40 33.09 0.40ZM27.61-11.53C27.82-14.36 29.68-16.70 32.77-16.70C35.74-16.70 37.41-14.63 37.70-11.53ZM49.99-26.19L46.12-26.19L46.12 0L49.99 0ZM64.03 0.40C68.23 0.40 71.23-1.65 72.17-4.71L68.53-5.57C67.84-3.74 66.22-2.79 64.06-2.79C60.85-2.79 58.67-4.85 58.53-8.65L72.46-8.65L72.46-10.02C72.46-17.10 68.18-19.90 63.69-19.90C58.19-19.90 54.64-15.73 54.64-9.69C54.64-3.59 58.23 0.40 64.03 0.40ZM58.54-11.53C58.75-14.36 60.62-16.70 63.71-16.70C66.68-16.70 68.35-14.63 68.63-11.53ZM80.93-11.64C80.93-14.75 82.86-16.52 85.50-16.52C88.06-16.52 89.65-14.84 89.65-12.01L89.65 0L93.51 0L93.51-12.48C93.51-17.33 90.84-19.90 86.83-19.90C84.06-19.90 82.00-18.65 80.77-15.87L80.75-19.65L77.06-19.65L77.06 0L80.93 0ZM99.08 0L102.94 0L102.94-19.65L99.08-19.65ZM101.03-22.66C102.36-22.66 103.47-23.68 103.47-24.94C103.47-26.23 102.36-27.25 101.03-27.25C99.69-27.25 98.59-26.23 98.59-24.94C98.59-23.68 99.69-22.66 101.03-22.66ZM116.91-19.65L112.99-19.65L112.99-24.33L109.12-24.33L109.12-19.65L106.26-19.65L106.26-16.51L109.12-16.51L109.12-4.99C109.12-1.65 111.18 0.26 114.75 0.26C115.64 0.26 116.63 0.14 117.45-0.14L116.77-3.23C116.29-3.13 115.54-3.02 115.13-3.02C113.61-3.02 112.99-3.73 112.99-5.31L112.99-16.51L116.91-16.51ZM129.59 0.40C133.79 0.40 136.80-1.65 137.73-4.71L134.09-5.57C133.41-3.74 131.79-2.79 129.63-2.79C126.41-2.79 124.23-4.85 124.09-8.65L138.03-8.65L138.03-10.02C138.03-17.10 133.74-19.90 129.26-19.90C123.76-19.90 120.21-15.73 120.21-9.69C120.21-3.59 123.79 0.40 129.59 0.40ZM124.11-11.53C124.32-14.36 126.18-16.70 129.28-16.70C132.25-16.70 133.92-14.63 134.20-11.53Z" fill="#103a2c"/></svg><svg height="64" class="logo on-dark" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -29.25 206.04 31.65"><g transform="translate(-0.81 -44.70) scale(0.8125)"><path d="M1 50 L20 27 L28 50 Z" fill="#1f8a66" stroke="#1f8a66" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L32 32 L28 50 Z" fill="#5fd3a6" stroke="#5fd3a6" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L40 50 L28 50 Z" fill="#34b585" stroke="#34b585" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L44 28 L40 50 Z" fill="#c4f5df" stroke="#c4f5df" stroke-width=".35" stroke-linejoin="round"/><path d="M44 28 L63 50 L40 50 Z" fill="#2a9c74" stroke="#2a9c74" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L23 31 L10 42 L6 43 Z" fill="#fff" fill-opacity="0.35"/><path d="M44 28 L46 31.5 L42 33 Z" fill="#fff" fill-opacity="0.5"/></g><path transform="translate(62.38 0)" d="M6.47-11.64C6.47-14.75 8.40-16.52 11.04-16.52C13.61-16.52 15.19-14.84 15.19-12.01L15.19 0L19.07 0L19.07-12.48C19.07-17.33 16.38-19.90 12.38-19.90C9.69-19.90 7.66-18.72 6.43-16.12L6.43-26.19L2.60-26.19L2.60 0L6.47 0ZM33.09 0.40C37.29 0.40 40.30-1.65 41.23-4.71L37.59-5.57C36.90-3.74 35.29-2.79 33.13-2.79C29.91-2.79 27.73-4.85 27.59-8.65L41.53-8.65L41.53-10.02C41.53-17.10 37.24-19.90 32.76-19.90C27.25-19.90 23.70-15.73 23.70-9.69C23.70-3.59 27.29 0.40 33.09 0.40ZM27.61-11.53C27.82-14.36 29.68-16.70 32.77-16.70C35.74-16.70 37.41-14.63 37.70-11.53ZM49.99-26.19L46.12-26.19L46.12 0L49.99 0ZM64.03 0.40C68.23 0.40 71.23-1.65 72.17-4.71L68.53-5.57C67.84-3.74 66.22-2.79 64.06-2.79C60.85-2.79 58.67-4.85 58.53-8.65L72.46-8.65L72.46-10.02C72.46-17.10 68.18-19.90 63.69-19.90C58.19-19.90 54.64-15.73 54.64-9.69C54.64-3.59 58.23 0.40 64.03 0.40ZM58.54-11.53C58.75-14.36 60.62-16.70 63.71-16.70C66.68-16.70 68.35-14.63 68.63-11.53ZM80.93-11.64C80.93-14.75 82.86-16.52 85.50-16.52C88.06-16.52 89.65-14.84 89.65-12.01L89.65 0L93.51 0L93.51-12.48C93.51-17.33 90.84-19.90 86.83-19.90C84.06-19.90 82.00-18.65 80.77-15.87L80.75-19.65L77.06-19.65L77.06 0L80.93 0ZM99.08 0L102.94 0L102.94-19.65L99.08-19.65ZM101.03-22.66C102.36-22.66 103.47-23.68 103.47-24.94C103.47-26.23 102.36-27.25 101.03-27.25C99.69-27.25 98.59-26.23 98.59-24.94C98.59-23.68 99.69-22.66 101.03-22.66ZM116.91-19.65L112.99-19.65L112.99-24.33L109.12-24.33L109.12-19.65L106.26-19.65L106.26-16.51L109.12-16.51L109.12-4.99C109.12-1.65 111.18 0.26 114.75 0.26C115.64 0.26 116.63 0.14 117.45-0.14L116.77-3.23C116.29-3.13 115.54-3.02 115.13-3.02C113.61-3.02 112.99-3.73 112.99-5.31L112.99-16.51L116.91-16.51ZM129.59 0.40C133.79 0.40 136.80-1.65 137.73-4.71L134.09-5.57C133.41-3.74 131.79-2.79 129.63-2.79C126.41-2.79 124.23-4.85 124.09-8.65L138.03-8.65L138.03-10.02C138.03-17.10 133.74-19.90 129.26-19.90C123.76-19.90 120.21-15.73 120.21-9.69C120.21-3.59 123.79 0.40 129.59 0.40ZM124.11-11.53C124.32-14.36 126.18-16.70 129.28-16.70C132.25-16.70 133.92-14.63 134.20-11.53Z" fill="#dff7ec"/></svg><p>Your notes, your apps</p></div>
```

```mockup
title: End card: narrow pane
width: 360
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style><style>
.title .logo{height:64px;overflow:visible}
.logo g path{animation:rise .5s cubic-bezier(.2,1.4,.4,1) both;transform-box:fill-box}
.logo g path:nth-child(1){animation-delay:.1s}.logo g path:nth-child(2){animation-delay:.22s}.logo g path:nth-child(3){animation-delay:.34s}.logo g path:nth-child(4){animation-delay:.46s}.logo g path:nth-child(5){animation-delay:.58s}
.logo g path:nth-child(n+6){animation:glint .7s .9s both}
.logo>path{animation:word .4s both;animation-delay:.8s}
.title p{animation:word .5s 1.4s both}
@keyframes rise{from{opacity:0;translate:0 -18px;scale:.6}}
@keyframes glint{from{opacity:0}50%{opacity:1;filter:brightness(2)}}
@keyframes word{from{opacity:0}}
</style><style>.title .logo{height:44px}</style>
<style>.on-dark{display:none}.theme-dark .on-dark{display:inline}.theme-dark .on-light{display:none}</style><div class="stage title"><svg height="64" class="logo on-light" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -29.25 206.04 31.65"><g transform="translate(-0.81 -44.70) scale(0.8125)"><path d="M1 50 L20 27 L28 50 Z" fill="#0f5a43" stroke="#0f5a43" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L32 32 L28 50 Z" fill="#2fa57d" stroke="#2fa57d" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L40 50 L28 50 Z" fill="#1d7c5d" stroke="#1d7c5d" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L44 28 L40 50 Z" fill="#6fdcb0" stroke="#6fdcb0" stroke-width=".35" stroke-linejoin="round"/><path d="M44 28 L63 50 L40 50 Z" fill="#145f47" stroke="#145f47" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L23 31 L10 42 L6 43 Z" fill="#fff" fill-opacity="0.35"/><path d="M44 28 L46 31.5 L42 33 Z" fill="#fff" fill-opacity="0.5"/></g><path transform="translate(62.38 0)" d="M6.47-11.64C6.47-14.75 8.40-16.52 11.04-16.52C13.61-16.52 15.19-14.84 15.19-12.01L15.19 0L19.07 0L19.07-12.48C19.07-17.33 16.38-19.90 12.38-19.90C9.69-19.90 7.66-18.72 6.43-16.12L6.43-26.19L2.60-26.19L2.60 0L6.47 0ZM33.09 0.40C37.29 0.40 40.30-1.65 41.23-4.71L37.59-5.57C36.90-3.74 35.29-2.79 33.13-2.79C29.91-2.79 27.73-4.85 27.59-8.65L41.53-8.65L41.53-10.02C41.53-17.10 37.24-19.90 32.76-19.90C27.25-19.90 23.70-15.73 23.70-9.69C23.70-3.59 27.29 0.40 33.09 0.40ZM27.61-11.53C27.82-14.36 29.68-16.70 32.77-16.70C35.74-16.70 37.41-14.63 37.70-11.53ZM49.99-26.19L46.12-26.19L46.12 0L49.99 0ZM64.03 0.40C68.23 0.40 71.23-1.65 72.17-4.71L68.53-5.57C67.84-3.74 66.22-2.79 64.06-2.79C60.85-2.79 58.67-4.85 58.53-8.65L72.46-8.65L72.46-10.02C72.46-17.10 68.18-19.90 63.69-19.90C58.19-19.90 54.64-15.73 54.64-9.69C54.64-3.59 58.23 0.40 64.03 0.40ZM58.54-11.53C58.75-14.36 60.62-16.70 63.71-16.70C66.68-16.70 68.35-14.63 68.63-11.53ZM80.93-11.64C80.93-14.75 82.86-16.52 85.50-16.52C88.06-16.52 89.65-14.84 89.65-12.01L89.65 0L93.51 0L93.51-12.48C93.51-17.33 90.84-19.90 86.83-19.90C84.06-19.90 82.00-18.65 80.77-15.87L80.75-19.65L77.06-19.65L77.06 0L80.93 0ZM99.08 0L102.94 0L102.94-19.65L99.08-19.65ZM101.03-22.66C102.36-22.66 103.47-23.68 103.47-24.94C103.47-26.23 102.36-27.25 101.03-27.25C99.69-27.25 98.59-26.23 98.59-24.94C98.59-23.68 99.69-22.66 101.03-22.66ZM116.91-19.65L112.99-19.65L112.99-24.33L109.12-24.33L109.12-19.65L106.26-19.65L106.26-16.51L109.12-16.51L109.12-4.99C109.12-1.65 111.18 0.26 114.75 0.26C115.64 0.26 116.63 0.14 117.45-0.14L116.77-3.23C116.29-3.13 115.54-3.02 115.13-3.02C113.61-3.02 112.99-3.73 112.99-5.31L112.99-16.51L116.91-16.51ZM129.59 0.40C133.79 0.40 136.80-1.65 137.73-4.71L134.09-5.57C133.41-3.74 131.79-2.79 129.63-2.79C126.41-2.79 124.23-4.85 124.09-8.65L138.03-8.65L138.03-10.02C138.03-17.10 133.74-19.90 129.26-19.90C123.76-19.90 120.21-15.73 120.21-9.69C120.21-3.59 123.79 0.40 129.59 0.40ZM124.11-11.53C124.32-14.36 126.18-16.70 129.28-16.70C132.25-16.70 133.92-14.63 134.20-11.53Z" fill="#103a2c"/></svg><svg height="64" class="logo on-dark" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -29.25 206.04 31.65"><g transform="translate(-0.81 -44.70) scale(0.8125)"><path d="M1 50 L20 27 L28 50 Z" fill="#1f8a66" stroke="#1f8a66" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L32 32 L28 50 Z" fill="#5fd3a6" stroke="#5fd3a6" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L40 50 L28 50 Z" fill="#34b585" stroke="#34b585" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L44 28 L40 50 Z" fill="#c4f5df" stroke="#c4f5df" stroke-width=".35" stroke-linejoin="round"/><path d="M44 28 L63 50 L40 50 Z" fill="#2a9c74" stroke="#2a9c74" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L23 31 L10 42 L6 43 Z" fill="#fff" fill-opacity="0.35"/><path d="M44 28 L46 31.5 L42 33 Z" fill="#fff" fill-opacity="0.5"/></g><path transform="translate(62.38 0)" d="M6.47-11.64C6.47-14.75 8.40-16.52 11.04-16.52C13.61-16.52 15.19-14.84 15.19-12.01L15.19 0L19.07 0L19.07-12.48C19.07-17.33 16.38-19.90 12.38-19.90C9.69-19.90 7.66-18.72 6.43-16.12L6.43-26.19L2.60-26.19L2.60 0L6.47 0ZM33.09 0.40C37.29 0.40 40.30-1.65 41.23-4.71L37.59-5.57C36.90-3.74 35.29-2.79 33.13-2.79C29.91-2.79 27.73-4.85 27.59-8.65L41.53-8.65L41.53-10.02C41.53-17.10 37.24-19.90 32.76-19.90C27.25-19.90 23.70-15.73 23.70-9.69C23.70-3.59 27.29 0.40 33.09 0.40ZM27.61-11.53C27.82-14.36 29.68-16.70 32.77-16.70C35.74-16.70 37.41-14.63 37.70-11.53ZM49.99-26.19L46.12-26.19L46.12 0L49.99 0ZM64.03 0.40C68.23 0.40 71.23-1.65 72.17-4.71L68.53-5.57C67.84-3.74 66.22-2.79 64.06-2.79C60.85-2.79 58.67-4.85 58.53-8.65L72.46-8.65L72.46-10.02C72.46-17.10 68.18-19.90 63.69-19.90C58.19-19.90 54.64-15.73 54.64-9.69C54.64-3.59 58.23 0.40 64.03 0.40ZM58.54-11.53C58.75-14.36 60.62-16.70 63.71-16.70C66.68-16.70 68.35-14.63 68.63-11.53ZM80.93-11.64C80.93-14.75 82.86-16.52 85.50-16.52C88.06-16.52 89.65-14.84 89.65-12.01L89.65 0L93.51 0L93.51-12.48C93.51-17.33 90.84-19.90 86.83-19.90C84.06-19.90 82.00-18.65 80.77-15.87L80.75-19.65L77.06-19.65L77.06 0L80.93 0ZM99.08 0L102.94 0L102.94-19.65L99.08-19.65ZM101.03-22.66C102.36-22.66 103.47-23.68 103.47-24.94C103.47-26.23 102.36-27.25 101.03-27.25C99.69-27.25 98.59-26.23 98.59-24.94C98.59-23.68 99.69-22.66 101.03-22.66ZM116.91-19.65L112.99-19.65L112.99-24.33L109.12-24.33L109.12-19.65L106.26-19.65L106.26-16.51L109.12-16.51L109.12-4.99C109.12-1.65 111.18 0.26 114.75 0.26C115.64 0.26 116.63 0.14 117.45-0.14L116.77-3.23C116.29-3.13 115.54-3.02 115.13-3.02C113.61-3.02 112.99-3.73 112.99-5.31L112.99-16.51L116.91-16.51ZM129.59 0.40C133.79 0.40 136.80-1.65 137.73-4.71L134.09-5.57C133.41-3.74 131.79-2.79 129.63-2.79C126.41-2.79 124.23-4.85 124.09-8.65L138.03-8.65L138.03-10.02C138.03-17.10 133.74-19.90 129.26-19.90C123.76-19.90 120.21-15.73 120.21-9.69C120.21-3.59 123.79 0.40 129.59 0.40ZM124.11-11.53C124.32-14.36 126.18-16.70 129.28-16.70C132.25-16.70 133.92-14.63 134.20-11.53Z" fill="#dff7ec"/></svg><p>Your notes, your apps</p></div>
```

### Recipes: "Dinner, sorted"

Ask for a dinner from chicken, rice and broccoli, the agent writes the recipe, tick ingredients, it lands in "Cooked lately", then the colour turns orange.

```mockup
title: Recipes (video frame, after the accent turns orange)
width: 640
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style><style>.stage{--interactive-accent:var(--color-orange);--text-accent:var(--color-orange);--checkbox-color:var(--color-orange)}</style>
<div class="stage"><div class="win"><div class="rail"><b>Vault</b><span class="on">Recipes</span><span class="">Cooked</span></div><div class="body"><div class="h">Chicken rice bowl</div><div class="chips"><span class="hel-chip is-accent">25 min</span><span class="hel-chip is-default">4 people</span></div><div class="hel-check-list"><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Chicken thighs</span></span></label><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Rice</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Broccoli</span></span></label></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Cooked lately</div></div><div class="hel-card-body"><div class="hel-list-row"><div class="hel-list-row-title">Chicken rice bowl</div><span class="hel-chip is-success hel-list-row-status">2 times</span></div><div class="hel-list-row"><div class="hel-list-row-title">Tomato soup</div><span class="hel-chip is-default hel-list-row-status">1 time</span></div></div></div></div></div><div class="cap">Cook it, tick it off, and it is tracked</div></div>
```

```mockup
title: Recipes: narrow pane
width: 360
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style><style>.stage{--interactive-accent:var(--color-orange);--text-accent:var(--color-orange);--checkbox-color:var(--color-orange)}</style><style>.cap{white-space:normal}</style>
<div class="stage"><div class="win"><div class="body"><div class="h">Chicken rice bowl</div><div class="chips"><span class="hel-chip is-accent">25 min</span><span class="hel-chip is-default">4 people</span></div><div class="hel-check-list"><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Chicken thighs</span></span></label><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Rice</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Broccoli</span></span></label></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Cooked lately</div></div><div class="hel-card-body"><div class="hel-list-row"><div class="hel-list-row-title">Chicken rice bowl</div><span class="hel-chip is-success hel-list-row-status">2 times</span></div><div class="hel-list-row"><div class="hel-list-row-title">Tomato soup</div><span class="hel-chip is-default hel-list-row-status">1 time</span></div></div></div></div></div><div class="cap">Cook it, tick it off, and it is tracked</div></div>
```

### Kids' week: "Who is where"

Ask for the week's sports and activities, a Monday to Friday board appears, ask for a widget, today shows in the side panel, then the window narrows.

```mockup
title: Kids' week (video frame)
width: 640
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style>
<div class="stage"><div class="win"><div class="rail"><b>Vault</b><span class="">Daily note</span><span class="on">Kids week</span></div><div class="body"><div class="h">Kids this week</div><div class="hel-board week"><div class="hel-board-lane"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Mon</span></div><div class="hel-board-list"><div class="hel-board-card"><div class="hel-board-card-row"><div class="hel-board-card-content">Soccer 4:00</div></div><div class="hel-board-card-meta"><span class="hel-chip is-accent">Mia</span></div></div></div></div><div class="hel-board-lane"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Tue</span></div><div class="hel-board-list"><div class="hel-board-card"><div class="hel-board-card-row"><div class="hel-board-card-content">Piano 5:00</div></div><div class="hel-board-card-meta"><span class="hel-chip is-success">Leo</span></div></div></div></div><div class="hel-board-lane"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Wed</span></div><div class="hel-board-list"><div class="hel-board-card"><div class="hel-board-card-row"><div class="hel-board-card-content">Swim 4:30</div></div><div class="hel-board-card-meta"><span class="hel-chip is-accent">Mia</span></div></div></div></div><div class="hel-board-lane"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Thu</span></div><div class="hel-board-list"><div class="hel-board-card"><div class="hel-board-card-row"><div class="hel-board-card-content">Art 3:30</div></div><div class="hel-board-card-meta"><span class="hel-chip is-success">Leo</span></div></div></div></div><div class="hel-board-lane"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Fri</span></div><div class="hel-board-list"><div class="hel-board-card"><div class="hel-board-card-row"><div class="hel-board-card-content">Soccer game</div></div><div class="hel-board-card-meta"><span class="hel-chip is-accent">Mia</span></div></div></div></div></div></div></div><div class="cap">Everyone's week on one page</div></div>
```

```mockup
title: Kids' week: the widget beat
width: 640
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style>
<div class="stage"><div class="win"><div class="rail"><b>Vault</b><span class="on">Daily note</span><span class="">Kids week</span></div><div class="body"><div class="h">Daily note</div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Today</div></div><div class="hel-card-body"><div class="hel-check-list"><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Snack bag</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Shin guards</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Pick up 5:15</span></span></label></div></div></div></div><div class="side"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Today</div></div><div class="hel-card-body">Soccer 4:00, Mia<br>Pack shin guards</div></div></div></div><div class="cap">A widget keeps today in view</div></div>
```

```mockup
title: Kids' week: the narrow beat (video frame)
width: 640
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style>
<div class="stage"><div class="win slim"><div class="body"><div class="h">Daily note</div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Today</div></div><div class="hel-card-body"><div class="hel-check-list"><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Snack bag</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Shin guards</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Pick up 5:15</span></span></label></div></div></div></div></div><div class="cap">On a narrow screen, just today</div></div>
```

```mockup
title: Kids' week: narrow pane
width: 360
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style><style>.cap{white-space:normal}</style>
<div class="stage"><div class="win slim"><div class="body"><div class="h">Daily note</div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Today</div></div><div class="hel-card-body"><div class="hel-check-list"><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Snack bag</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Shin guards</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Pick up 5:15</span></span></label></div></div></div></div></div><div class="cap">On a narrow screen, just today</div></div>
```

### Groceries: "Shopping, already done"

The week's dinners, ask for a button that builds the grocery list, one question ("Side panel or note?"), the list appears, items get ticked.

```mockup
title: Groceries (video frame)
width: 640
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style>
<div class="stage"><div class="win"><div class="rail"><b>Vault</b><span class="on">Meals</span><span class="">Recipes</span></div><div class="body"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Dinners this week</div></div><div class="hel-card-body"><div class="hel-list-row"><div class="hel-list-row-title">Monday: tacos</div></div><div class="hel-list-row"><div class="hel-list-row-title">Tuesday: tomato soup</div></div><div class="hel-list-row"><div class="hel-list-row-title">Wednesday: chicken rice bowl</div></div><div class="hel-list-row"><div class="hel-list-row-title">Thursday: pasta</div></div></div></div></div><div class="side"><div class="h">Groceries</div><div class="hel-check-list"><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Tortillas</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Tomatoes</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Chicken</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Rice</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Pasta</span></span></label></div><div><button class="hel-button mod-cta">Copy list</button></div></div></div><div class="cap">A plugin turns meals into a list</div></div>
```

```mockup
title: Groceries: narrow
width: 360
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style><style>.cap{white-space:normal}</style>
<div class="stage"><div class="win slim"><div class="body"><div class="h">Groceries</div><div class="hel-check-list"><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Tortillas</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Tomatoes</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Chicken</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Rice</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Pasta</span></span></label></div><div><button class="hel-button mod-cta">Copy list</button></div></div></div><div class="cap">A plugin turns meals into a list</div></div>
```

### Chores and bills: "The house, on one page"

Ask for a chore and bill tracker, tick a chore, pay the water bill (Late turns to Paid), then build it as a web page for the family.

```mockup
title: Chores and bills (video frame)
width: 640
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style>
<div class="stage"><div class="win"><div class="rail"><b>Vault</b><span class="on">Chores</span><span class="">Bills</span></div><div class="body"><div class="h">Home this week</div><div class="two"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Chores</div></div><div class="hel-card-body"><div class="hel-check-list"><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Bins out, Leo</span></span></label><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Feed the cat, Mia</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Laundry, Dad</span></span></label></div></div></div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Bills</div></div><div class="hel-card-body"><div class="hel-list-row"><div class="hel-list-row-title">Electricity</div><span class="hel-chip is-warning hel-list-row-status">Due Fri</span></div><div class="hel-list-row"><div class="hel-list-row-title">Internet</div><span class="hel-chip is-success hel-list-row-status">Paid</span></div><div class="hel-list-row"><div class="hel-list-row-title">Water</div><span class="hel-chip is-danger hel-list-row-status">Late</span></div></div></div></div></div></div><div class="cap">Chores and bills, side by side</div></div>
```

```mockup
title: Chores and bills: the web export, narrow
width: 360
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style><style>.cap{white-space:normal}</style>
<div class="stage"><div class="win slim"><div class="body"><div class="web"><div class="url">ourhome.example</div><div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Chores</div></div><div class="hel-card-body"><div class="hel-check-list"><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Bins out, Leo</span></span></label><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Feed the cat, Mia</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Laundry, Dad</span></span></label></div></div></div></div></div></div></div><div class="cap">Share it as a web page for the family</div></div>
```

### Web and iPhone: "One app, two screens" (HELENITEEX-93)

**Helenite cannot do what was described yet.** It cannot run or show an iOS simulator, or file a ticket from inside one. I searched the app's code and found no such feature. What works today: a published app opens in a browser and in Helenite's iPhone app, and tickets are filed in the work queue on the computer.

**Decided by you: film it as a concept.** Ask for the chores app, publish it, show it in the browser and the iPhone app, then file a ticket from the phone. The title card and the captions of that moment say "Concept".

```mockup
title: Web and iPhone (video frame)
width: 640
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style><style>.pair{display:flex;gap:var(--size-4-3);align-items:flex-start}.pair>.web{flex:1;min-width:0}.phone{flex:0 0 170px;height:236px;box-sizing:border-box;border:3px solid var(--text-faint);border-radius:28px;padding:var(--size-4-3) var(--size-4-2);background:var(--background-primary);overflow:hidden}.cap{white-space:normal}</style>
<div class="stage"><div class="win"><div class="body"><div class="pair"><div class="web"><div class="url">ourhome.example</div><div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Chores</div></div><div class="hel-card-body"><div class="hel-check-list"><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Bins out, Leo</span></span></label><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Feed the cat, Mia</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Laundry, Dad</span></span></label></div></div></div></div></div><div class="phone"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Chores</div></div><div class="hel-card-body"><div class="hel-check-list"><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Bins out, Leo</span></span></label><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Feed the cat, Mia</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Laundry, Dad</span></span></label></div></div></div></div></div></div></div><div class="cap">One app: in the browser and on the iPhone</div></div>
```

```mockup
title: Web and iPhone: narrow pane
width: 360
height: 628
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style><style>.pair{display:flex;gap:var(--size-4-3);align-items:flex-start}.pair>.web{flex:1;min-width:0}.phone{flex:0 0 170px;height:236px;box-sizing:border-box;border:3px solid var(--text-faint);border-radius:28px;padding:var(--size-4-3) var(--size-4-2);background:var(--background-primary);overflow:hidden}.cap{white-space:normal}</style><style>.pair{flex-direction:column}.phone{align-self:center;width:170px;height:auto;flex:none}.stage{height:600px}.pair>.web{flex:none;align-self:stretch}</style>
<div class="stage"><div class="win"><div class="body"><div class="pair"><div class="web"><div class="url">ourhome.example</div><div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Chores</div></div><div class="hel-card-body"><div class="hel-check-list"><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Bins out, Leo</span></span></label><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Feed the cat, Mia</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Laundry, Dad</span></span></label></div></div></div></div></div><div class="phone"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Chores</div></div><div class="hel-card-body"><div class="hel-check-list"><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Bins out, Leo</span></span></label><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Feed the cat, Mia</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Laundry, Dad</span></span></label></div></div></div></div></div></div></div><div class="cap">One app: in the browser and on the iPhone</div></div>
```

```mockup
title: Web and iPhone: the ticket beat
width: 640
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style>
<div class="stage"><div class="win"><div class="rail"><b>Vault</b><span class="">Chores</span><span class="on">Work queue</span></div><div class="body"><div class="h">Work queue</div><div class="hel-board week" style="--hel-board-lane-width:calc((100% - 2 * var(--size-4-1))/3)"><div class="hel-board-lane"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Ready</span></div><div class="hel-board-list"><div class="hel-board-card"><div class="hel-board-card-row"><div class="hel-board-card-content">Bigger tick boxes on iPhone</div></div><div class="hel-board-card-meta"><span class="hel-chip is-accent">New</span></div></div></div></div><div class="hel-board-lane"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Doing</span></div><div class="hel-board-list"></div></div><div class="hel-board-lane"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Done</span></div><div class="hel-board-list"><div class="hel-board-card"><div class="hel-board-card-row"><div class="hel-board-card-content">Publish chores app</div></div><div class="hel-board-card-meta"><span class="hel-chip is-success">Done</span></div></div></div></div></div></div></div><div class="cap">Spot something? File a ticket right there</div></div>
```

```mockup
title: Ticket beat: narrow pane
width: 360
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style><style>.cap{white-space:normal}</style>
<div class="stage"><div class="win"><div class="body"><div class="hel-board week" style="--hel-board-lane-width:calc((100% - 2 * var(--size-4-1))/3)"><div class="hel-board-lane"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Ready</span></div><div class="hel-board-list"><div class="hel-board-card"><div class="hel-board-card-row"><div class="hel-board-card-content">Bigger tick boxes on iPhone</div></div><div class="hel-board-card-meta"><span class="hel-chip is-accent">New</span></div></div></div></div><div class="hel-board-lane"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Doing</span></div><div class="hel-board-list"></div></div><div class="hel-board-lane"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Done</span></div><div class="hel-board-list"><div class="hel-board-card"><div class="hel-board-card-row"><div class="hel-board-card-content">Publish chores app</div></div><div class="hel-board-card-meta"><span class="hel-chip is-success">Done</span></div></div></div></div></div></div></div><div class="cap">Spot something? File a ticket right there</div></div>
```

The ticket moment: the phone has a button that does not exist today, so the caption says it is a concept. The queue board above then shows the new ticket.

```mockup
title: Ticket from the phone (concept)
width: 640
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style><style>.pair{display:flex;gap:var(--size-4-3);align-items:flex-start}.pair>.web{flex:1;min-width:0}.phone{flex:0 0 170px;height:236px;box-sizing:border-box;border:3px solid var(--text-faint);border-radius:28px;padding:var(--size-4-3) var(--size-4-2);background:var(--background-primary);overflow:hidden}.cap{white-space:normal}</style>
<div class="stage"><div class="win"><div class="body"><div class="pair"><div class="web"><div class="url">Work queue</div><div><span class="hel-chip is-accent">New: Bigger tick boxes</span></div></div><div class="phone"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Chores</div></div><div class="hel-card-body"><div class="hel-check-list"><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Bins out, Leo</span></span></label><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Feed the cat, Mia</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Laundry, Dad</span></span></label></div></div></div><p><button class="hel-button mod-cta">New ticket</button></p></div></div></div></div><div class="cap">Concept: file a ticket from the phone</div></div>
```

```mockup
title: Concept: narrow pane
width: 360
height: 628
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.title{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);background:var(--background-primary)}
.title svg{height:28px}
.title h1{margin:0;font-size:var(--h1-size)}
.title p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.win{flex:1;min-height:0;display:flex;border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary)}
.win.slim{width:300px;align-self:center}
.rail{flex:0 0 112px;display:flex;flex-direction:column;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);font-size:var(--font-ui-smaller);color:var(--text-muted)}
.rail b{color:var(--text-faint)}.rail .on{color:var(--text-normal);font-weight:var(--font-semibold)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden;font-size:var(--font-ui-small)}
.body>*{flex:none}
.side{flex:0 0 170px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);background:var(--background-secondary);border-left:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cap{flex:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:var(--size-4-2) var(--size-4-3);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);background:var(--background-primary);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.h{font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.chips{display:flex;gap:var(--size-4-2);flex-wrap:wrap}
.week{--hel-board-lane-width:calc((100% - 4 * var(--size-4-1))/5);--hel-board-gap:var(--size-4-1);flex:1}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--size-4-2)}
.url{padding:var(--size-2-2) var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.web{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.web>div:last-child{padding:var(--size-4-2)}
</style><style>.pair{display:flex;gap:var(--size-4-3);align-items:flex-start}.pair>.web{flex:1;min-width:0}.phone{flex:0 0 170px;height:236px;box-sizing:border-box;border:3px solid var(--text-faint);border-radius:28px;padding:var(--size-4-3) var(--size-4-2);background:var(--background-primary);overflow:hidden}.cap{white-space:normal}</style><style>.pair{flex-direction:column}.phone{align-self:center;width:170px;height:auto;flex:none}.stage{height:600px}.pair>.web{flex:none;align-self:stretch}</style>
<div class="stage"><div class="win"><div class="body"><div class="pair"><div class="web"><div class="url">Work queue</div><div><span class="hel-chip is-accent">New: Bigger tick boxes</span></div></div><div class="phone"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Chores</div></div><div class="hel-card-body"><div class="hel-check-list"><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Bins out, Leo</span></span></label><label class="hel-check"><input type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Feed the cat, Mia</span></span></label><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Laundry, Dad</span></span></label></div></div></div><p><button class="hel-button mod-cta">New ticket</button></p></div></div></div></div><div class="cap">Concept: file a ticket from the phone</div></div>
```

## Design-system parts

Reused: `ui.card`, `ui.listRow`, `ui.chip`, `ui.checkList`, `ui.board`, `ui.chat`, `ui.button`, `ui.codeBlock`. Missing: none. The frame, caption bar, title card and the phone outline are video-only layout.

## Tasks

| Task | What | Needs first |
|---|---|---|
| HELENITEEX-88 | Title card, animated end card, frame, captions, narrow step, generated sound; prove it on the `build` demo | none |
| HELENITEEX-89 | Recipe creator and tracker: `recipes` | 88 |
| HELENITEEX-90 | Kids' week: `activities` | 88 |
| HELENITEEX-91 | Groceries from meals: `groceries` | 88 |
| HELENITEEX-92 | Chores and bills: `chores`; then delete the old demos, the `reactive` script and test, and the 10 old files | 88, 89, 90, 91 |
| HELENITEEX-93 | Web and iPhone: `mobile`, with one new phone frame in the demo engine | 88 |

## Not doing

Changes to the demos the site and docs play, the intro video, or publishing the videos anywhere.

## Re-review (HELENITEEX-88)

Nothing you approved changes: no screen, no decision, not the task split. Nothing is built yet. The design of HELENITEEX-88 matches this one; four task texts needed correcting.

| Clash | Fix | Tasks |
|---|---|---|
| `test/frame.test.js` fails a demo of 20 s or more. The approved 25 to 35 s videos, less 4.5 s of title and end cards, are 20.5 to 30.5 s of steps | A demo with a `title` may run up to 30.5 s; others stay under 20 s | 88 |
| `src/demos/index.js`, the demo name list in `test/frame.test.js` and both README tables are each edited by four tasks that can run at once | On a merge conflict keep every demo's line. A new item kind also goes in the test's `KINDS` | 89, 90, 91, 93 |
| Each new demo needs a `subtitle` for its title card; only recipes has one written here | The builder writes one line | 89, 90, 91, 93 |
| The `mobile` title card must say "Concept" | Say so in the task | 93 |
| Deleting all of `test/accent.test.js` would drop the check on the accent colour, which `recipes` uses | Delete only its snippet test (and the `theme.js` import) | 92 |
| 92 does not wait for 93 or the intro video, which draws with `frame.js`, `scene.js` and `demos.css` | 92 deletes no item kind from `scene.js`, and keeps `browser` and its styles | 92 |
| `docs/brand/README.md` still calls the videos silent | Reword when removing the old rows | 92 |
