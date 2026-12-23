# Picture and video viewer

Open a picture, video or sound file from your vault in a tab and see or play it. **To approve it, move its ticket to Up next.**

## Why

"Opening an image, a PDF, an audio file or a video from the file explorer shows an empty tab" (`docs/site/write/attachments.mdx`). Agents hit it too: when one opens a file for you, Helenite answers that it worked and you get an empty tab. That was reported on 29 November for a photo, and again on 22 December for a video, with no ticket for either. This repository holds 11 videos and 64 pictures, and several recent tickets ended with "watch the video".

## What changes

- A click in the file explorer, a link in a note, or an agent opening the file shows it in a tab.
- Pictures fit the tab. A click, or the header icon, switches to actual size, where you drag to move around.
- Videos and sounds get the usual play bar. Nothing plays by itself.
- Previous and next step through the folder's other pictures, videos and sounds, with the arrow keys too. Back returns to the one before.

```mockup
title: A picture in a tab
width: 760
height: 460
<style>
.vw{display:flex;flex-direction:column;height:100%}
.vw .view-header{position:relative;flex:none}
.stage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:var(--size-4-4);background:var(--background-secondary)}
.stage img,.stage video{max-width:100%;max-height:100%;border-radius:var(--radius-s)}
.info{flex:none;display:flex;justify-content:center;gap:var(--size-4-3);padding:var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-small);border-top:1px solid var(--background-modifier-border)}
</style><div class="vw"><div class="view-header"><div class="view-header-left"><div class="view-header-nav-buttons"><button class="clickable-icon mod-active" aria-label="Navigate back"><svg class="svg-icon lucide-arrow-left" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg></button><button class="clickable-icon" aria-label="Navigate forward"><svg class="svg-icon lucide-arrow-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></button></div></div><div class="view-header-title-container mod-at-start"><div class="view-header-title">Cabin by the lake</div></div><div class="view-actions"><button class="clickable-icon view-action" aria-label="Previous in folder" title="Previous in folder"><svg class="svg-icon lucide-chevron-left" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></button><button class="clickable-icon view-action" aria-label="Next in folder" title="Next in folder"><svg class="svg-icon lucide-chevron-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></button><button class="clickable-icon view-action" aria-label="Actual size" title="Actual size"><svg class="svg-icon lucide-scan" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/></svg></button><button class="clickable-icon view-action" aria-label="More options" title="More options"><svg class="svg-icon lucide-ellipsis-vertical" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></svg></button></div></div><div class="stage"><img alt="Cabin by the lake" src="data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20viewBox%3D'0%200%20800%20450'%20width%3D'800'%20height%3D'450'%3E%3Crect%20width%3D'800'%20height%3D'450'%20fill%3D'%23bcd9ea'%2F%3E%3Ccircle%20cx%3D'640'%20cy%3D'100'%20r%3D'44'%20fill%3D'%23f7d774'%2F%3E%3Cpath%20d%3D'M0%20300%20180%20150%20330%20290%20480%20170%20800%20330V450H0z'%20fill%3D'%237fa08a'%2F%3E%3Cpath%20d%3D'M0%20360C200%20310%20420%20400%20800%20340V450H0z'%20fill%3D'%234f7a5c'%2F%3E%3Crect%20x%3D'300'%20y%3D'300'%20width%3D'110'%20height%3D'70'%20fill%3D'%23c9765a'%2F%3E%3Cpath%20d%3D'M285%20304%20355%20252%20425%20304z'%20fill%3D'%238c4a3a'%2F%3E%3C%2Fsvg%3E"></div><div class="info"><span>PNG</span><span>1600 × 900</span><span>240 KB</span><span>3 of 12</span></div></div>
```

Look at the header: the actions sit where every tab has them, and the file's facts are one quiet line at the bottom.

```mockup
title: A video in a narrow pane
width: 380
height: 310
<style>
.vw{display:flex;flex-direction:column;height:100%}
.vw .view-header{position:relative;flex:none}
.stage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:var(--size-4-4);background:var(--background-secondary)}
.stage img,.stage video{max-width:100%;max-height:100%;border-radius:var(--radius-s)}
.info{flex:none;display:flex;justify-content:center;gap:var(--size-4-3);padding:var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-small);border-top:1px solid var(--background-modifier-border)}
</style><div class="vw"><div class="view-header"><div class="view-header-left"><div class="view-header-nav-buttons"><button class="clickable-icon mod-active" aria-label="Navigate back"><svg class="svg-icon lucide-arrow-left" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg></button><button class="clickable-icon" aria-label="Navigate forward"><svg class="svg-icon lucide-arrow-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></button></div></div><div class="view-header-title-container mod-at-start"><div class="view-header-title">Garden tour</div></div><div class="view-actions"><button class="clickable-icon view-action" aria-label="Next in folder" title="Next in folder"><svg class="svg-icon lucide-chevron-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></button><button class="clickable-icon view-action" aria-label="More options" title="More options"><svg class="svg-icon lucide-ellipsis-vertical" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></svg></button></div></div><div class="stage"><video controls poster="data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20viewBox%3D'0%200%20800%20450'%20width%3D'800'%20height%3D'450'%3E%3Crect%20width%3D'800'%20height%3D'450'%20fill%3D'%23bcd9ea'%2F%3E%3Ccircle%20cx%3D'640'%20cy%3D'100'%20r%3D'44'%20fill%3D'%23f7d774'%2F%3E%3Cpath%20d%3D'M0%20300%20180%20150%20330%20290%20480%20170%20800%20330V450H0z'%20fill%3D'%237fa08a'%2F%3E%3Cpath%20d%3D'M0%20360C200%20310%20420%20400%20800%20340V450H0z'%20fill%3D'%234f7a5c'%2F%3E%3Crect%20x%3D'300'%20y%3D'300'%20width%3D'110'%20height%3D'70'%20fill%3D'%23c9765a'%2F%3E%3Cpath%20d%3D'M285%20304%20355%20252%20425%20304z'%20fill%3D'%238c4a3a'%2F%3E%3C%2Fsvg%3E"></video></div><div class="info"><span>MP4</span><span>1920 × 1080</span><span>8.1 MB</span><span>4 of 12</span></div></div>
```

Below 420 px a tab header keeps one action. The others are in More options.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | An ordinary tab, one per file | A window over the app: it has no Back, and you cannot keep it beside a note |
| Actions | Three icons in the tab's header. **Open in default app** is in More options | A toolbar over the picture |
| Background | The theme's secondary background | Black |
| A file that cannot be shown | "Helenite cannot show this file", with a button to open it in the default app | An empty tab |
| Kinds | png, jpg, gif, webp, svg, bmp, avif; mp4, webm, mov, m4v; mp3, wav, m4a, ogg, flac | Everything, PDF included |

## Where it is built

A plugin in this repository, `catalog/plugins/media-viewer`. Checked in the code of the helenite repository:

- `registerView` with `registerExtensions` is how the Data files plugin opens its own kinds (`plugins/core-data-files/src/main.ts`). A kind nobody registered opens as an empty tab, which is the bug (`packages/obsidian-api/src/workspace/leaf.ts`).
- `FileView` keeps the file in the tab's state, so Back and Forward work (`workspace/views.ts`).
- `vault.getResourcePath` gives the file's address, and the window's rules allow pictures, video and sound from files (`apps/desktop/src/renderer/index.html`).

The main risk is video: nothing in Helenite plays one from the vault today, so the build first checks that a long video plays and jumps to a point.

## Not in the first version

PDF, which that same page's rules block when loaded from a file; videos inside notes, which the app's editor draws; editing, and a gallery.
