# Intro video: what Helenite is (HELENITEEX-71)

A 40-second video, silent with on-screen text, that opens the site and the README and can be posted as it is. Please approve the storyboard, the sound and where it goes. Nothing has been rendered yet.

## Changed after the first two videos

The user watched two renders and asked for changes. Where this section and the rest of the document differ, this section holds.

| | First design | Now |
|---|---|---|
| Length | 40 s | 41 s: 64 beats of the music, every scene starting on a bar |
| Opening | Two windows and a terminal, before there was an app | The headline, on screen from the first frame |
| Story | Two windows, headline, app, session, ticket, end | Headline (4 beats), build the app (12), start a session from it and see the change (16), ticket (24), end (8) |
| Terminal scene | First | Gone: it asked for the same change as the session scene and showed no result |
| Ticket | The agent asks a question about dates | The agent draws three designs, you pick one, and that one is built |
| Ticket words | "Turn an idea into a ticket. The agent asks when it needs you." | "Turn an idea into a ticket. Pick a design, and it gets built." |
| Motion | Calm fades | Windows and cards pop in, the designs arrive one by one, and what the session changed lights up |
| Sound | None | A lo-fi track whose drums start with the first app scene, a real keyboard and mouse, all CC0 recordings (credits in `packages/intro-video/README.md`). The words on screen still carry the story when it is muted. |

The play button's tooltip says 41 seconds. The file has one AAC sound track and is still at most 5 MB.

## Why

You asked for "some kind of intro video something to draw in attention in what helenite is". The site now says "Work with your harness, not around it". The video shows what that means by following one small app: it gets built, then changed from a session, then improved through a ticket.

## Storyboard

Each picture is the key frame of its scene. The words above the window are all the text in the video, apart from what is inside the windows. The windows are drawn from the same design-system parts as the site's demos, with made-up books.

### 1. The problem (0 to 4 s)

```mockup
title: 1. Two windows
width: 760
<style>
.v { container-type: inline-size; position: relative; aspect-ratio: 16 / 9; display: flex; flex-direction: column; justify-content: center; gap: 3cqw; padding: 4cqw 5cqw; box-sizing: border-box; overflow: hidden; background: var(--background-secondary); color: var(--text-normal); }
.v-line { font-size: 4cqw; font-weight: var(--font-bold); line-height: var(--line-height-tight); text-align: center; text-wrap: balance; }
.v-lead { font-size: 2.6cqw; line-height: var(--line-height-normal); text-align: center; text-wrap: balance; }
.v-logo svg { display: block; height: 9cqw; margin: auto; }
.v-row { display: flex; gap: 3cqw; align-items: stretch; } .v-row > * { flex: 1 1 0; min-width: 0; }
.product-demo { border: 1px solid var(--background-modifier-border); border-radius: var(--radius-l); overflow: hidden; background: var(--background-primary); font-size: var(--font-ui-medium); text-align: start; }
.product-demo-win { display: flex; height: 250px; }
.product-demo-rail { flex: 0 0 120px; display: grid; align-content: start; gap: var(--size-2-3); padding: var(--size-4-2); background: var(--background-secondary); color: var(--text-muted); font-size: var(--font-ui-smaller); }
.product-demo-rail-title { color: var(--text-faint); font-weight: var(--font-semibold); }
.product-demo-rail-item.is-active { color: var(--text-normal); font-weight: var(--font-semibold); }
.product-demo-body { position: relative; flex: 1 1 0; display: flex; flex-direction: column; gap: var(--size-4-2); min-width: 0; padding: var(--size-4-3); overflow: hidden; }
.product-demo-body > * { flex: none; }
.product-demo-body > .hel-board { flex: 1 1 0; --hel-board-gap: var(--size-4-2); --hel-board-lane-width: calc((100% - 2 * var(--size-4-2)) / 3); }
.product-demo-head { display: flex; align-items: center; gap: var(--size-4-1); color: var(--text-muted); font-size: var(--font-ui-small); }
.product-demo-head .svg-icon { width: var(--icon-s); height: var(--icon-s); }
.product-demo-chips, .product-demo-choices { display: flex; flex-wrap: wrap; gap: var(--size-4-2); }
.v-term { font-family: var(--font-monospace); font-size: var(--font-ui-small); line-height: var(--line-height-normal); color: var(--text-muted); white-space: pre-wrap; }
.v-menu { position: absolute; top: 122px; left: 70px; width: max-content; }
.v-menu .menu-item { display: flex; align-items: center; } .v-menu .svg-icon { width: var(--icon-s); height: var(--icon-s); display: block; }
</style><div class="v theme-dark">
<div class="v-line">Your work is in one window.<br>Your agent is in another.</div><div class="v-row"><div class="product-demo "><div class="product-demo-win"><div class="product-demo-body"><div class="product-demo-head"><span class="product-demo-head-icon" data-icon="layout-grid"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg></span><span class="product-demo-head-text">Reading list</span></div><div class="hel-card is-compact"><div class="hel-card-head"><span class="hel-card-icon" data-icon="book-open"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-book-open" aria-hidden="true"><path d="M12 5v16"></path><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"></path></svg></span><div class="hel-card-title">Reading list</div></div><div class="hel-card-body"><div class="hel-list-row" title="The Quiet Orchard"><span class="hel-list-row-icon" data-icon="file-text"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">The Quiet Orchard</div><span class="hel-badge is-accent hel-list-row-status" title="Reading">Reading</span></div><div class="hel-list-row" title="A Year of Small Boats"><span class="hel-list-row-icon" data-icon="file-text"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">A Year of Small Boats</div><span class="hel-badge is-default hel-list-row-status" title="Next">Next</span></div><div class="hel-list-row" title="Field Notes on Moss"><span class="hel-list-row-icon" data-icon="file-text"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">Field Notes on Moss</div><span class="hel-badge is-success hel-list-row-status" title="Done">Done</span></div></div><div class="hel-card-footer"></div></div></div></div></div><div class="product-demo "><div class="product-demo-win"><div class="product-demo-body"><div class="product-demo-head"><span class="product-demo-head-icon" data-icon="layout-grid"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon"><path d="m7 11 2-2-2-2"/><path d="M11 13h4"/><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/></svg></span><span class="product-demo-head-text">Terminal</span></div><div class="v-term">&gt; In my reading list app, the page with the books, the second row, the one that says "Next"…</div></div></div></div></div>
</div>
```

Two separate windows. In the terminal, someone types out a description of what is on the screen beside it.

### 2. The line (4 to 7 s)

```mockup
title: 2. The line
width: 760
<style>
.v { container-type: inline-size; position: relative; aspect-ratio: 16 / 9; display: flex; flex-direction: column; justify-content: center; gap: 3cqw; padding: 4cqw 5cqw; box-sizing: border-box; overflow: hidden; background: var(--background-secondary); color: var(--text-normal); }
.v-line { font-size: 4cqw; font-weight: var(--font-bold); line-height: var(--line-height-tight); text-align: center; text-wrap: balance; }
.v-lead { font-size: 2.6cqw; line-height: var(--line-height-normal); text-align: center; text-wrap: balance; }
.v-logo svg { display: block; height: 9cqw; margin: auto; }
.v-row { display: flex; gap: 3cqw; align-items: stretch; } .v-row > * { flex: 1 1 0; min-width: 0; }
.product-demo { border: 1px solid var(--background-modifier-border); border-radius: var(--radius-l); overflow: hidden; background: var(--background-primary); font-size: var(--font-ui-medium); text-align: start; }
.product-demo-win { display: flex; height: 250px; }
.product-demo-rail { flex: 0 0 120px; display: grid; align-content: start; gap: var(--size-2-3); padding: var(--size-4-2); background: var(--background-secondary); color: var(--text-muted); font-size: var(--font-ui-smaller); }
.product-demo-rail-title { color: var(--text-faint); font-weight: var(--font-semibold); }
.product-demo-rail-item.is-active { color: var(--text-normal); font-weight: var(--font-semibold); }
.product-demo-body { position: relative; flex: 1 1 0; display: flex; flex-direction: column; gap: var(--size-4-2); min-width: 0; padding: var(--size-4-3); overflow: hidden; }
.product-demo-body > * { flex: none; }
.product-demo-body > .hel-board { flex: 1 1 0; --hel-board-gap: var(--size-4-2); --hel-board-lane-width: calc((100% - 2 * var(--size-4-2)) / 3); }
.product-demo-head { display: flex; align-items: center; gap: var(--size-4-1); color: var(--text-muted); font-size: var(--font-ui-small); }
.product-demo-head .svg-icon { width: var(--icon-s); height: var(--icon-s); }
.product-demo-chips, .product-demo-choices { display: flex; flex-wrap: wrap; gap: var(--size-4-2); }
.v-term { font-family: var(--font-monospace); font-size: var(--font-ui-small); line-height: var(--line-height-normal); color: var(--text-muted); white-space: pre-wrap; }
.v-menu { position: absolute; top: 122px; left: 70px; width: max-content; }
.v-menu .menu-item { display: flex; align-items: center; } .v-menu .svg-icon { width: var(--icon-s); height: var(--icon-s); display: block; }
</style><div class="v theme-dark">
<div class="v-line" style="font-size: 7cqw">Work with your harness, not around it</div>
</div>
```

The two windows slide together into one, and the headline you approved for the site takes the screen.

### 3. Build a small app (7 to 15 s)

```mockup
title: 3. Build a small app
width: 760
<style>
.v { container-type: inline-size; position: relative; aspect-ratio: 16 / 9; display: flex; flex-direction: column; justify-content: center; gap: 3cqw; padding: 4cqw 5cqw; box-sizing: border-box; overflow: hidden; background: var(--background-secondary); color: var(--text-normal); }
.v-line { font-size: 4cqw; font-weight: var(--font-bold); line-height: var(--line-height-tight); text-align: center; text-wrap: balance; }
.v-lead { font-size: 2.6cqw; line-height: var(--line-height-normal); text-align: center; text-wrap: balance; }
.v-logo svg { display: block; height: 9cqw; margin: auto; }
.v-row { display: flex; gap: 3cqw; align-items: stretch; } .v-row > * { flex: 1 1 0; min-width: 0; }
.product-demo { border: 1px solid var(--background-modifier-border); border-radius: var(--radius-l); overflow: hidden; background: var(--background-primary); font-size: var(--font-ui-medium); text-align: start; }
.product-demo-win { display: flex; height: 250px; }
.product-demo-rail { flex: 0 0 120px; display: grid; align-content: start; gap: var(--size-2-3); padding: var(--size-4-2); background: var(--background-secondary); color: var(--text-muted); font-size: var(--font-ui-smaller); }
.product-demo-rail-title { color: var(--text-faint); font-weight: var(--font-semibold); }
.product-demo-rail-item.is-active { color: var(--text-normal); font-weight: var(--font-semibold); }
.product-demo-body { position: relative; flex: 1 1 0; display: flex; flex-direction: column; gap: var(--size-4-2); min-width: 0; padding: var(--size-4-3); overflow: hidden; }
.product-demo-body > * { flex: none; }
.product-demo-body > .hel-board { flex: 1 1 0; --hel-board-gap: var(--size-4-2); --hel-board-lane-width: calc((100% - 2 * var(--size-4-2)) / 3); }
.product-demo-head { display: flex; align-items: center; gap: var(--size-4-1); color: var(--text-muted); font-size: var(--font-ui-small); }
.product-demo-head .svg-icon { width: var(--icon-s); height: var(--icon-s); }
.product-demo-chips, .product-demo-choices { display: flex; flex-wrap: wrap; gap: var(--size-4-2); }
.v-term { font-family: var(--font-monospace); font-size: var(--font-ui-small); line-height: var(--line-height-normal); color: var(--text-muted); white-space: pre-wrap; }
.v-menu { position: absolute; top: 122px; left: 70px; width: max-content; }
.v-menu .menu-item { display: flex; align-items: center; } .v-menu .svg-icon { width: var(--icon-s); height: var(--icon-s); display: block; }
</style><div class="v theme-dark">
<div class="v-line">Describe a small app. Open it in a tab.</div><div class="product-demo "><div class="product-demo-win"><div class="product-demo-rail"><div class="product-demo-rail-title">Apps</div><div class="product-demo-rail-item">Habits</div><div class="product-demo-rail-item is-active">Reading list</div></div><div class="product-demo-body"><div class="product-demo-head"><span class="product-demo-head-icon" data-icon="layout-grid"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg></span><span class="product-demo-head-text">New app</span></div><div class="hel-chat"><div class="hel-chat-message is-end"><div class="hel-chat-column"><div class="hel-chat-head"></div><div class="hel-chat-bubble"><span class="product-demo-said">Make a reading list app</span></div><div class="hel-chat-foot"></div></div><div class="hel-chat-actions"></div></div><div class="hel-chat-system"><span class="hel-chat-system-icon" aria-hidden="true" data-icon="circle-check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-circle-check" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="m16 9-5.5 5.5L8 12"></path></svg></span><span class="hel-chat-system-text">Built Reading list</span></div></div><div class="hel-card is-compact"><div class="hel-card-head"><span class="hel-card-icon" data-icon="book-open"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-book-open" aria-hidden="true"><path d="M12 5v16"></path><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"></path></svg></span><div class="hel-card-title">Reading list</div></div><div class="hel-card-body"><div class="hel-list-row" title="The Quiet Orchard"><span class="hel-list-row-icon" data-icon="file-text"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">The Quiet Orchard</div><span class="hel-badge is-accent hel-list-row-status" title="Reading">Reading</span></div><div class="hel-list-row" title="A Year of Small Boats"><span class="hel-list-row-icon" data-icon="file-text"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">A Year of Small Boats</div><span class="hel-badge is-default hel-list-row-status" title="Next">Next</span></div><div class="hel-list-row" title="Field Notes on Moss"><span class="hel-list-row-icon" data-icon="file-text"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">Field Notes on Moss</div><span class="hel-badge is-success hel-list-row-status" title="Done">Done</span></div></div><div class="hel-card-footer"></div></div></div></div></div>
</div>
```

The request is typed, the agent builds, and the app opens in a tab.

### 4. A session with context (15 to 25 s)

```mockup
title: 4. A session with context
width: 760
<style>
.v { container-type: inline-size; position: relative; aspect-ratio: 16 / 9; display: flex; flex-direction: column; justify-content: center; gap: 3cqw; padding: 4cqw 5cqw; box-sizing: border-box; overflow: hidden; background: var(--background-secondary); color: var(--text-normal); }
.v-line { font-size: 4cqw; font-weight: var(--font-bold); line-height: var(--line-height-tight); text-align: center; text-wrap: balance; }
.v-lead { font-size: 2.6cqw; line-height: var(--line-height-normal); text-align: center; text-wrap: balance; }
.v-logo svg { display: block; height: 9cqw; margin: auto; }
.v-row { display: flex; gap: 3cqw; align-items: stretch; } .v-row > * { flex: 1 1 0; min-width: 0; }
.product-demo { border: 1px solid var(--background-modifier-border); border-radius: var(--radius-l); overflow: hidden; background: var(--background-primary); font-size: var(--font-ui-medium); text-align: start; }
.product-demo-win { display: flex; height: 250px; }
.product-demo-rail { flex: 0 0 120px; display: grid; align-content: start; gap: var(--size-2-3); padding: var(--size-4-2); background: var(--background-secondary); color: var(--text-muted); font-size: var(--font-ui-smaller); }
.product-demo-rail-title { color: var(--text-faint); font-weight: var(--font-semibold); }
.product-demo-rail-item.is-active { color: var(--text-normal); font-weight: var(--font-semibold); }
.product-demo-body { position: relative; flex: 1 1 0; display: flex; flex-direction: column; gap: var(--size-4-2); min-width: 0; padding: var(--size-4-3); overflow: hidden; }
.product-demo-body > * { flex: none; }
.product-demo-body > .hel-board { flex: 1 1 0; --hel-board-gap: var(--size-4-2); --hel-board-lane-width: calc((100% - 2 * var(--size-4-2)) / 3); }
.product-demo-head { display: flex; align-items: center; gap: var(--size-4-1); color: var(--text-muted); font-size: var(--font-ui-small); }
.product-demo-head .svg-icon { width: var(--icon-s); height: var(--icon-s); }
.product-demo-chips, .product-demo-choices { display: flex; flex-wrap: wrap; gap: var(--size-4-2); }
.v-term { font-family: var(--font-monospace); font-size: var(--font-ui-small); line-height: var(--line-height-normal); color: var(--text-muted); white-space: pre-wrap; }
.v-menu { position: absolute; top: 122px; left: 70px; width: max-content; }
.v-menu .menu-item { display: flex; align-items: center; } .v-menu .svg-icon { width: var(--icon-s); height: var(--icon-s); display: block; }
</style><div class="v theme-dark">
<div class="v-line">Start a session from what you are looking at</div><div class="v-row"><div class="product-demo "><div class="product-demo-win"><div class="product-demo-body"><div class="product-demo-head"><span class="product-demo-head-icon" data-icon="layout-grid"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg></span><span class="product-demo-head-text">Reading list</span></div><div class="hel-card is-compact"><div class="hel-card-head"><span class="hel-card-icon" data-icon="book-open"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-book-open" aria-hidden="true"><path d="M12 5v16"></path><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"></path></svg></span><div class="hel-card-title">Reading list</div></div><div class="hel-card-body"><div class="hel-list-row" title="The Quiet Orchard"><span class="hel-list-row-icon" data-icon="file-text"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">The Quiet Orchard</div><span class="hel-badge is-accent hel-list-row-status" title="Reading">Reading</span></div><div class="hel-list-row" title="A Year of Small Boats"><span class="hel-list-row-icon" data-icon="file-text"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">A Year of Small Boats</div><span class="hel-badge is-default hel-list-row-status" title="Next">Next</span></div><div class="hel-list-row" title="Field Notes on Moss"><span class="hel-list-row-icon" data-icon="file-text"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">Field Notes on Moss</div><span class="hel-badge is-success hel-list-row-status" title="Done">Done</span></div></div><div class="hel-card-footer"></div></div><div class="menu v-menu"><div class="menu-item"><div class="menu-item-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M9 12h6"/><path d="M12 9v6"/></svg></div><div class="menu-item-title">New ticket about this</div></div><div class="menu-item selected"><div class="menu-item-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon"><path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M12 8v6"/><path d="M9 11h6"/></svg></div><div class="menu-item-title">Start a session about this</div></div></div></div></div></div><div class="product-demo "><div class="product-demo-win"><div class="product-demo-body"><div class="product-demo-head"><span class="product-demo-head-icon" data-icon="layout-grid"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg></span><span class="product-demo-head-text">Agent session</span></div><div class="hel-card is-compact"><div class="hel-card-head"><span class="hel-card-icon" data-icon="layout-grid"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg></span><div class="hel-card-title">Reading list</div></div><div class="hel-card-body">A Year of Small Boats</div><div class="hel-card-footer"></div></div><div class="hel-chat"><div class="hel-chat-message is-end"><div class="hel-chat-column"><div class="hel-chat-head"></div><div class="hel-chat-bubble"><span class="product-demo-said">Show the author here</span></div><div class="hel-chat-foot"></div></div><div class="hel-chat-actions"></div></div><div class="hel-chat-message is-start"><span class="hel-avatar is-small hel-chat-avatar" aria-hidden="true" data-icon="bot"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-bot" aria-hidden="true"><path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="2"></rect><path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path></svg></span><div class="hel-chat-column"><div class="hel-chat-head"><span class="hel-chat-author">Agent</span></div><div class="hel-chat-bubble"><span class="product-demo-said">Added the author under each title.</span></div><div class="hel-chat-foot"></div></div><div class="hel-chat-actions"></div></div></div></div></div></div></div>
</div>
```

The picture shows two moments at once. The menu opens on a book and **Start a session about this** is picked. The session opens beside the app with a card saying where it came from. The request is only "Show the author here", and the authors appear in the app. You did not want right-clicking to be the pitch, so the video shows the menu but never says "right-click".

### 5. An idea becomes a ticket (25 to 36 s)

```mockup
title: 5. An idea becomes a ticket
width: 760
<style>
.v { container-type: inline-size; position: relative; aspect-ratio: 16 / 9; display: flex; flex-direction: column; justify-content: center; gap: 3cqw; padding: 4cqw 5cqw; box-sizing: border-box; overflow: hidden; background: var(--background-secondary); color: var(--text-normal); }
.v-line { font-size: 4cqw; font-weight: var(--font-bold); line-height: var(--line-height-tight); text-align: center; text-wrap: balance; }
.v-lead { font-size: 2.6cqw; line-height: var(--line-height-normal); text-align: center; text-wrap: balance; }
.v-logo svg { display: block; height: 9cqw; margin: auto; }
.v-row { display: flex; gap: 3cqw; align-items: stretch; } .v-row > * { flex: 1 1 0; min-width: 0; }
.product-demo { border: 1px solid var(--background-modifier-border); border-radius: var(--radius-l); overflow: hidden; background: var(--background-primary); font-size: var(--font-ui-medium); text-align: start; }
.product-demo-win { display: flex; height: 250px; }
.product-demo-rail { flex: 0 0 120px; display: grid; align-content: start; gap: var(--size-2-3); padding: var(--size-4-2); background: var(--background-secondary); color: var(--text-muted); font-size: var(--font-ui-smaller); }
.product-demo-rail-title { color: var(--text-faint); font-weight: var(--font-semibold); }
.product-demo-rail-item.is-active { color: var(--text-normal); font-weight: var(--font-semibold); }
.product-demo-body { position: relative; flex: 1 1 0; display: flex; flex-direction: column; gap: var(--size-4-2); min-width: 0; padding: var(--size-4-3); overflow: hidden; }
.product-demo-body > * { flex: none; }
.product-demo-body > .hel-board { flex: 1 1 0; --hel-board-gap: var(--size-4-2); --hel-board-lane-width: calc((100% - 2 * var(--size-4-2)) / 3); }
.product-demo-head { display: flex; align-items: center; gap: var(--size-4-1); color: var(--text-muted); font-size: var(--font-ui-small); }
.product-demo-head .svg-icon { width: var(--icon-s); height: var(--icon-s); }
.product-demo-chips, .product-demo-choices { display: flex; flex-wrap: wrap; gap: var(--size-4-2); }
.v-term { font-family: var(--font-monospace); font-size: var(--font-ui-small); line-height: var(--line-height-normal); color: var(--text-muted); white-space: pre-wrap; }
.v-menu { position: absolute; top: 122px; left: 70px; width: max-content; }
.v-menu .menu-item { display: flex; align-items: center; } .v-menu .svg-icon { width: var(--icon-s); height: var(--icon-s); display: block; }
</style><div class="v theme-dark">
<div class="v-line">Turn an idea into a ticket.<br>The agent asks when it needs you.</div><div class="product-demo "><div class="product-demo-win"><div class="product-demo-rail"><div class="product-demo-rail-title">Queue</div><div class="product-demo-rail-item is-active">Board</div><div class="product-demo-rail-item">Needs you</div><div class="product-demo-rail-item">Done</div></div><div class="product-demo-body"><div class="product-demo-head"><span class="product-demo-head-icon" data-icon="layout-grid"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg></span><span class="product-demo-head-text">Work queue</span></div><div class="hel-board" role="group" aria-label="Work queue" style="--product-demo-lanes: 3;"><div class="hel-board-lane" role="group" aria-label="Up next"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Up next</span></div><div class="hel-board-list"><div class="hel-card is-compact hel-board-card"><div class="hel-card-head"></div><div class="hel-card-body"><div class="hel-board-card-row"><div class="hel-board-card-content markdown-rendered">Tidy the tag list</div><div class="hel-board-card-actions"></div></div><div class="hel-board-card-meta"></div></div><div class="hel-card-footer"></div></div></div><div class="hel-board-lane-footer"></div></div><div class="hel-board-lane" role="group" aria-label="Doing"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Doing</span></div><div class="hel-board-list"><div class="hel-card is-compact is-warning hel-board-card"><div class="hel-card-head"></div><div class="hel-card-body"><div class="hel-board-card-row"><div class="hel-board-card-content markdown-rendered">Add a finished date to each book</div><div class="hel-board-card-actions"></div></div><div class="hel-board-card-meta"><span class="hel-chip is-warning"><span class="hel-chip-icon" aria-hidden="true" data-icon="circle-help"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-circle-help" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5"></path><path d="M12 17h.01"></path></svg></span>Needs you</span></div></div><div class="hel-card-footer"></div></div></div><div class="hel-board-lane-footer"></div></div><div class="hel-board-lane" role="group" aria-label="Done"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Done</span></div><div class="hel-board-list"><div class="hel-card is-compact hel-board-card"><div class="hel-card-head"></div><div class="hel-card-body"><div class="hel-board-card-row"><div class="hel-board-card-content markdown-rendered">Fix the import</div><div class="hel-board-card-actions"></div></div><div class="hel-board-card-meta"><span class="hel-chip is-success"><span class="hel-chip-icon" aria-hidden="true" data-icon="git-merge"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-git-merge" aria-hidden="true"><circle cx="18" cy="18" r="3"></circle><circle cx="6" cy="6" r="3"></circle><path d="M6 21V9a9 9 0 0 0 9 9"></path></svg></span>Merged</span></div></div><div class="hel-card-footer"></div></div></div><div class="hel-board-lane-footer"></div></div></div></div></div></div>
</div>
```

An idea is typed into **Add a ticket**, and its card moves from **Up next** to **Doing**. The agent asks "Which date format?", gets an answer, and the card lands in **Done** as merged. The last second shows the app with its new dates.

### 6. End card (36 to 40 s)

```mockup
title: 6. End card
width: 760
<style>
.v { container-type: inline-size; position: relative; aspect-ratio: 16 / 9; display: flex; flex-direction: column; justify-content: center; gap: 3cqw; padding: 4cqw 5cqw; box-sizing: border-box; overflow: hidden; background: var(--background-secondary); color: var(--text-normal); }
.v-line { font-size: 4cqw; font-weight: var(--font-bold); line-height: var(--line-height-tight); text-align: center; text-wrap: balance; }
.v-lead { font-size: 2.6cqw; line-height: var(--line-height-normal); text-align: center; text-wrap: balance; }
.v-logo svg { display: block; height: 9cqw; margin: auto; }
.v-row { display: flex; gap: 3cqw; align-items: stretch; } .v-row > * { flex: 1 1 0; min-width: 0; }
.product-demo { border: 1px solid var(--background-modifier-border); border-radius: var(--radius-l); overflow: hidden; background: var(--background-primary); font-size: var(--font-ui-medium); text-align: start; }
.product-demo-win { display: flex; height: 250px; }
.product-demo-rail { flex: 0 0 120px; display: grid; align-content: start; gap: var(--size-2-3); padding: var(--size-4-2); background: var(--background-secondary); color: var(--text-muted); font-size: var(--font-ui-smaller); }
.product-demo-rail-title { color: var(--text-faint); font-weight: var(--font-semibold); }
.product-demo-rail-item.is-active { color: var(--text-normal); font-weight: var(--font-semibold); }
.product-demo-body { position: relative; flex: 1 1 0; display: flex; flex-direction: column; gap: var(--size-4-2); min-width: 0; padding: var(--size-4-3); overflow: hidden; }
.product-demo-body > * { flex: none; }
.product-demo-body > .hel-board { flex: 1 1 0; --hel-board-gap: var(--size-4-2); --hel-board-lane-width: calc((100% - 2 * var(--size-4-2)) / 3); }
.product-demo-head { display: flex; align-items: center; gap: var(--size-4-1); color: var(--text-muted); font-size: var(--font-ui-small); }
.product-demo-head .svg-icon { width: var(--icon-s); height: var(--icon-s); }
.product-demo-chips, .product-demo-choices { display: flex; flex-wrap: wrap; gap: var(--size-4-2); }
.v-term { font-family: var(--font-monospace); font-size: var(--font-ui-small); line-height: var(--line-height-normal); color: var(--text-muted); white-space: pre-wrap; }
.v-menu { position: absolute; top: 122px; left: 70px; width: max-content; }
.v-menu .menu-item { display: flex; align-items: center; } .v-menu .svg-icon { width: var(--icon-s); height: var(--icon-s); display: block; }
</style><div class="v theme-dark">
<div class="v-logo"><svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -29.25 206.04 31.65"><g transform="translate(-0.81 -44.70) scale(0.8125)"><path d="M1 50 L20 27 L28 50 Z" fill="#1f8a66" stroke="#1f8a66" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L32 32 L28 50 Z" fill="#5fd3a6" stroke="#5fd3a6" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L40 50 L28 50 Z" fill="#34b585" stroke="#34b585" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L44 28 L40 50 Z" fill="#c4f5df" stroke="#c4f5df" stroke-width=".35" stroke-linejoin="round"/><path d="M44 28 L63 50 L40 50 Z" fill="#2a9c74" stroke="#2a9c74" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L23 31 L10 42 L6 43 Z" fill="#fff" fill-opacity="0.35"/><path d="M44 28 L46 31.5 L42 33 Z" fill="#fff" fill-opacity="0.5"/></g><path transform="translate(62.38 0)" d="M6.47-11.64C6.47-14.75 8.40-16.52 11.04-16.52C13.61-16.52 15.19-14.84 15.19-12.01L15.19 0L19.07 0L19.07-12.48C19.07-17.33 16.38-19.90 12.38-19.90C9.69-19.90 7.66-18.72 6.43-16.12L6.43-26.19L2.60-26.19L2.60 0L6.47 0ZM33.09 0.40C37.29 0.40 40.30-1.65 41.23-4.71L37.59-5.57C36.90-3.74 35.29-2.79 33.13-2.79C29.91-2.79 27.73-4.85 27.59-8.65L41.53-8.65L41.53-10.02C41.53-17.10 37.24-19.90 32.76-19.90C27.25-19.90 23.70-15.73 23.70-9.69C23.70-3.59 27.29 0.40 33.09 0.40ZM27.61-11.53C27.82-14.36 29.68-16.70 32.77-16.70C35.74-16.70 37.41-14.63 37.70-11.53ZM49.99-26.19L46.12-26.19L46.12 0L49.99 0ZM64.03 0.40C68.23 0.40 71.23-1.65 72.17-4.71L68.53-5.57C67.84-3.74 66.22-2.79 64.06-2.79C60.85-2.79 58.67-4.85 58.53-8.65L72.46-8.65L72.46-10.02C72.46-17.10 68.18-19.90 63.69-19.90C58.19-19.90 54.64-15.73 54.64-9.69C54.64-3.59 58.23 0.40 64.03 0.40ZM58.54-11.53C58.75-14.36 60.62-16.70 63.71-16.70C66.68-16.70 68.35-14.63 68.63-11.53ZM80.93-11.64C80.93-14.75 82.86-16.52 85.50-16.52C88.06-16.52 89.65-14.84 89.65-12.01L89.65 0L93.51 0L93.51-12.48C93.51-17.33 90.84-19.90 86.83-19.90C84.06-19.90 82.00-18.65 80.77-15.87L80.75-19.65L77.06-19.65L77.06 0L80.93 0ZM99.08 0L102.94 0L102.94-19.65L99.08-19.65ZM101.03-22.66C102.36-22.66 103.47-23.68 103.47-24.94C103.47-26.23 102.36-27.25 101.03-27.25C99.69-27.25 98.59-26.23 98.59-24.94C98.59-23.68 99.69-22.66 101.03-22.66ZM116.91-19.65L112.99-19.65L112.99-24.33L109.12-24.33L109.12-19.65L106.26-19.65L106.26-16.51L109.12-16.51L109.12-4.99C109.12-1.65 111.18 0.26 114.75 0.26C115.64 0.26 116.63 0.14 117.45-0.14L116.77-3.23C116.29-3.13 115.54-3.02 115.13-3.02C113.61-3.02 112.99-3.73 112.99-5.31L112.99-16.51L116.91-16.51ZM129.59 0.40C133.79 0.40 136.80-1.65 137.73-4.71L134.09-5.57C133.41-3.74 131.79-2.79 129.63-2.79C126.41-2.79 124.23-4.85 124.09-8.65L138.03-8.65L138.03-10.02C138.03-17.10 133.74-19.90 129.26-19.90C123.76-19.90 120.21-15.73 120.21-9.69C120.21-3.59 123.79 0.40 129.59 0.40ZM124.11-11.53C124.32-14.36 126.18-16.70 129.28-16.70C132.25-16.70 133.92-14.63 134.20-11.53Z" fill="#dff7ec"/></svg></div><div class="v-lead">Claude Code, Codex and other coding agents,<br>in the place where you plan, write and build.</div>
</div>
```

The logo and the site's own sentence. There is no web address or download button, because the Download page has no public build yet.

## Where it goes on the site

On Home, the video takes the place of the work queue demo under the headline. That same demo plays again just below, in **Plan the work**, so nothing is lost.

```mockup
title: Home, normal width
width: 760
height: 600
<style>
.v { container-type: inline-size; position: relative; aspect-ratio: 16 / 9; display: flex; flex-direction: column; justify-content: center; gap: 3cqw; padding: 4cqw 5cqw; box-sizing: border-box; overflow: hidden; background: var(--background-secondary); color: var(--text-normal); }
.v-line { font-size: 4cqw; font-weight: var(--font-bold); line-height: var(--line-height-tight); text-align: center; text-wrap: balance; }
.v-lead { font-size: 2.6cqw; line-height: var(--line-height-normal); text-align: center; text-wrap: balance; }
.v-logo svg { display: block; height: 9cqw; margin: auto; }
.v-row { display: flex; gap: 3cqw; align-items: stretch; } .v-row > * { flex: 1 1 0; min-width: 0; }
.product-demo { border: 1px solid var(--background-modifier-border); border-radius: var(--radius-l); overflow: hidden; background: var(--background-primary); font-size: var(--font-ui-medium); text-align: start; }
.product-demo-win { display: flex; height: 250px; }
.product-demo-rail { flex: 0 0 120px; display: grid; align-content: start; gap: var(--size-2-3); padding: var(--size-4-2); background: var(--background-secondary); color: var(--text-muted); font-size: var(--font-ui-smaller); }
.product-demo-rail-title { color: var(--text-faint); font-weight: var(--font-semibold); }
.product-demo-rail-item.is-active { color: var(--text-normal); font-weight: var(--font-semibold); }
.product-demo-body { position: relative; flex: 1 1 0; display: flex; flex-direction: column; gap: var(--size-4-2); min-width: 0; padding: var(--size-4-3); overflow: hidden; }
.product-demo-body > * { flex: none; }
.product-demo-body > .hel-board { flex: 1 1 0; --hel-board-gap: var(--size-4-2); --hel-board-lane-width: calc((100% - 2 * var(--size-4-2)) / 3); }
.product-demo-head { display: flex; align-items: center; gap: var(--size-4-1); color: var(--text-muted); font-size: var(--font-ui-small); }
.product-demo-head .svg-icon { width: var(--icon-s); height: var(--icon-s); }
.product-demo-chips, .product-demo-choices { display: flex; flex-wrap: wrap; gap: var(--size-4-2); }
.v-term { font-family: var(--font-monospace); font-size: var(--font-ui-small); line-height: var(--line-height-normal); color: var(--text-muted); white-space: pre-wrap; }
.v-menu { position: absolute; top: 122px; left: 70px; width: max-content; }
.v-menu .menu-item { display: flex; align-items: center; } .v-menu .svg-icon { width: var(--icon-s); height: var(--icon-s); display: block; }
</style><style>
.s { display: grid; gap: var(--size-4-4); } .s-video { position: relative; border-radius: var(--radius-l); overflow: hidden; border: 1px solid var(--background-modifier-border); }
.s-scale { width: 760px; transform-origin: 0 0; }
.s-play { position: absolute; inset: 0; margin: auto; padding: 0; display: grid; place-items: center; width: var(--size-4-12); height: var(--size-4-12); border-radius: 50%; }
</style>
<div class="s">
<section class="hel-hero"><h1 class="hel-hero-title">Work with your harness, not around it</h1><p class="hel-hero-lead">Helenite brings Claude Code, Codex and other coding agents into the place where you plan, write and build.</p><div class="hel-hero-actions"><button class="hel-button mod-cta">Get Helenite</button><button class="hel-button">Read the docs</button></div></section>
<div class="s-video theme-dark" id="video"><div class="s-scale" id="poster"><div class="v theme-dark">
<div class="v-line">Start a session from what you are looking at</div><div class="v-row"><div class="product-demo "><div class="product-demo-win"><div class="product-demo-body"><div class="product-demo-head"><span class="product-demo-head-icon" data-icon="layout-grid"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg></span><span class="product-demo-head-text">Reading list</span></div><div class="hel-card is-compact"><div class="hel-card-head"><span class="hel-card-icon" data-icon="book-open"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-book-open" aria-hidden="true"><path d="M12 5v16"></path><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"></path></svg></span><div class="hel-card-title">Reading list</div></div><div class="hel-card-body"><div class="hel-list-row" title="The Quiet Orchard"><span class="hel-list-row-icon" data-icon="file-text"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">The Quiet Orchard</div><span class="hel-badge is-accent hel-list-row-status" title="Reading">Reading</span></div><div class="hel-list-row" title="A Year of Small Boats"><span class="hel-list-row-icon" data-icon="file-text"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">A Year of Small Boats</div><span class="hel-badge is-default hel-list-row-status" title="Next">Next</span></div><div class="hel-list-row" title="Field Notes on Moss"><span class="hel-list-row-icon" data-icon="file-text"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">Field Notes on Moss</div><span class="hel-badge is-success hel-list-row-status" title="Done">Done</span></div></div><div class="hel-card-footer"></div></div><div class="menu v-menu"><div class="menu-item"><div class="menu-item-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M9 12h6"/><path d="M12 9v6"/></svg></div><div class="menu-item-title">New ticket about this</div></div><div class="menu-item selected"><div class="menu-item-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon"><path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M12 8v6"/><path d="M9 11h6"/></svg></div><div class="menu-item-title">Start a session about this</div></div></div></div></div></div><div class="product-demo "><div class="product-demo-win"><div class="product-demo-body"><div class="product-demo-head"><span class="product-demo-head-icon" data-icon="layout-grid"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg></span><span class="product-demo-head-text">Agent session</span></div><div class="hel-card is-compact"><div class="hel-card-head"><span class="hel-card-icon" data-icon="layout-grid"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg></span><div class="hel-card-title">Reading list</div></div><div class="hel-card-body">A Year of Small Boats</div><div class="hel-card-footer"></div></div><div class="hel-chat"><div class="hel-chat-message is-end"><div class="hel-chat-column"><div class="hel-chat-head"></div><div class="hel-chat-bubble"><span class="product-demo-said">Show the author here</span></div><div class="hel-chat-foot"></div></div><div class="hel-chat-actions"></div></div><div class="hel-chat-message is-start"><span class="hel-avatar is-small hel-chat-avatar" aria-hidden="true" data-icon="bot"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-bot" aria-hidden="true"><path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="2"></rect><path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path></svg></span><div class="hel-chat-column"><div class="hel-chat-head"><span class="hel-chat-author">Agent</span></div><div class="hel-chat-bubble"><span class="product-demo-said">Added the author under each title.</span></div><div class="hel-chat-foot"></div></div><div class="hel-chat-actions"></div></div></div></div></div></div></div>
</div></div><button class="hel-button mod-cta s-play" aria-label="Play the intro (40 seconds)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon"><path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/></svg></button></div>
</div>
<script>const fit = () => { const k = video.clientWidth / 760; poster.style.transform = "scale(" + k + ")"; video.style.height = 427.5 * k + "px"; }; fit(); new ResizeObserver(fit).observe(video);</script>
```

```mockup
title: Home, narrow
width: 380
height: 520
<style>
.v { container-type: inline-size; position: relative; aspect-ratio: 16 / 9; display: flex; flex-direction: column; justify-content: center; gap: 3cqw; padding: 4cqw 5cqw; box-sizing: border-box; overflow: hidden; background: var(--background-secondary); color: var(--text-normal); }
.v-line { font-size: 4cqw; font-weight: var(--font-bold); line-height: var(--line-height-tight); text-align: center; text-wrap: balance; }
.v-lead { font-size: 2.6cqw; line-height: var(--line-height-normal); text-align: center; text-wrap: balance; }
.v-logo svg { display: block; height: 9cqw; margin: auto; }
.v-row { display: flex; gap: 3cqw; align-items: stretch; } .v-row > * { flex: 1 1 0; min-width: 0; }
.product-demo { border: 1px solid var(--background-modifier-border); border-radius: var(--radius-l); overflow: hidden; background: var(--background-primary); font-size: var(--font-ui-medium); text-align: start; }
.product-demo-win { display: flex; height: 250px; }
.product-demo-rail { flex: 0 0 120px; display: grid; align-content: start; gap: var(--size-2-3); padding: var(--size-4-2); background: var(--background-secondary); color: var(--text-muted); font-size: var(--font-ui-smaller); }
.product-demo-rail-title { color: var(--text-faint); font-weight: var(--font-semibold); }
.product-demo-rail-item.is-active { color: var(--text-normal); font-weight: var(--font-semibold); }
.product-demo-body { position: relative; flex: 1 1 0; display: flex; flex-direction: column; gap: var(--size-4-2); min-width: 0; padding: var(--size-4-3); overflow: hidden; }
.product-demo-body > * { flex: none; }
.product-demo-body > .hel-board { flex: 1 1 0; --hel-board-gap: var(--size-4-2); --hel-board-lane-width: calc((100% - 2 * var(--size-4-2)) / 3); }
.product-demo-head { display: flex; align-items: center; gap: var(--size-4-1); color: var(--text-muted); font-size: var(--font-ui-small); }
.product-demo-head .svg-icon { width: var(--icon-s); height: var(--icon-s); }
.product-demo-chips, .product-demo-choices { display: flex; flex-wrap: wrap; gap: var(--size-4-2); }
.v-term { font-family: var(--font-monospace); font-size: var(--font-ui-small); line-height: var(--line-height-normal); color: var(--text-muted); white-space: pre-wrap; }
.v-menu { position: absolute; top: 122px; left: 70px; width: max-content; }
.v-menu .menu-item { display: flex; align-items: center; } .v-menu .svg-icon { width: var(--icon-s); height: var(--icon-s); display: block; }
</style><style>
.s { display: grid; gap: var(--size-4-4); } .s-video { position: relative; border-radius: var(--radius-l); overflow: hidden; border: 1px solid var(--background-modifier-border); }
.s-scale { width: 760px; transform-origin: 0 0; }
.s-play { position: absolute; inset: 0; margin: auto; padding: 0; display: grid; place-items: center; width: var(--size-4-12); height: var(--size-4-12); border-radius: 50%; }
</style>
<div class="s">
<section class="hel-hero"><h1 class="hel-hero-title">Work with your harness, not around it</h1><p class="hel-hero-lead">Helenite brings Claude Code, Codex and other coding agents into the place where you plan, write and build.</p><div class="hel-hero-actions"><button class="hel-button mod-cta">Get Helenite</button><button class="hel-button">Read the docs</button></div></section>
<div class="s-video theme-dark" id="video"><div class="s-scale" id="poster"><div class="v theme-dark">
<div class="v-line">Start a session from what you are looking at</div><div class="v-row"><div class="product-demo "><div class="product-demo-win"><div class="product-demo-body"><div class="product-demo-head"><span class="product-demo-head-icon" data-icon="layout-grid"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg></span><span class="product-demo-head-text">Reading list</span></div><div class="hel-card is-compact"><div class="hel-card-head"><span class="hel-card-icon" data-icon="book-open"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-book-open" aria-hidden="true"><path d="M12 5v16"></path><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"></path></svg></span><div class="hel-card-title">Reading list</div></div><div class="hel-card-body"><div class="hel-list-row" title="The Quiet Orchard"><span class="hel-list-row-icon" data-icon="file-text"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">The Quiet Orchard</div><span class="hel-badge is-accent hel-list-row-status" title="Reading">Reading</span></div><div class="hel-list-row" title="A Year of Small Boats"><span class="hel-list-row-icon" data-icon="file-text"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">A Year of Small Boats</div><span class="hel-badge is-default hel-list-row-status" title="Next">Next</span></div><div class="hel-list-row" title="Field Notes on Moss"><span class="hel-list-row-icon" data-icon="file-text"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">Field Notes on Moss</div><span class="hel-badge is-success hel-list-row-status" title="Done">Done</span></div></div><div class="hel-card-footer"></div></div><div class="menu v-menu"><div class="menu-item"><div class="menu-item-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M9 12h6"/><path d="M12 9v6"/></svg></div><div class="menu-item-title">New ticket about this</div></div><div class="menu-item selected"><div class="menu-item-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon"><path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M12 8v6"/><path d="M9 11h6"/></svg></div><div class="menu-item-title">Start a session about this</div></div></div></div></div></div><div class="product-demo "><div class="product-demo-win"><div class="product-demo-body"><div class="product-demo-head"><span class="product-demo-head-icon" data-icon="layout-grid"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg></span><span class="product-demo-head-text">Agent session</span></div><div class="hel-card is-compact"><div class="hel-card-head"><span class="hel-card-icon" data-icon="layout-grid"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg></span><div class="hel-card-title">Reading list</div></div><div class="hel-card-body">A Year of Small Boats</div><div class="hel-card-footer"></div></div><div class="hel-chat"><div class="hel-chat-message is-end"><div class="hel-chat-column"><div class="hel-chat-head"></div><div class="hel-chat-bubble"><span class="product-demo-said">Show the author here</span></div><div class="hel-chat-foot"></div></div><div class="hel-chat-actions"></div></div><div class="hel-chat-message is-start"><span class="hel-avatar is-small hel-chat-avatar" aria-hidden="true" data-icon="bot"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-bot" aria-hidden="true"><path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="2"></rect><path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path></svg></span><div class="hel-chat-column"><div class="hel-chat-head"><span class="hel-chat-author">Agent</span></div><div class="hel-chat-bubble"><span class="product-demo-said">Added the author under each title.</span></div><div class="hel-chat-foot"></div></div><div class="hel-chat-actions"></div></div></div></div></div></div></div>
</div></div><button class="hel-button mod-cta s-play" aria-label="Play the intro (40 seconds)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon"><path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/></svg></button></div>
</div>
<script>const fit = () => { const k = video.clientWidth / 760; poster.style.transform = "scale(" + k + ")"; video.style.height = 427.5 * k + "px"; }; fit(); new ResizeObserver(fit).observe(video);</script>
```

The poster is scene 4. The play button is an icon with a tooltip, and the video starts only when it is clicked. On the web it plays in place with the browser's own controls. Inside Helenite it opens in a browser tab, because an app that asks for no network access cannot stream video. If the video cannot load, the poster stays with a link to the file.

## Decisions

All of these are my picks. The headline and the end sentence are the wording you approved in HELENITEEX-70.

| Decision | Pick | Why, and what else was possible |
| --- | --- | --- |
| Length | 40 seconds, six scenes | Long enough for one story. A minute or more would suit a tutorial, not an intro. |
| Sound | None: no voice, no music | Social feeds and sites play muted, so the text must work alone. A local voice (Kokoro) needs no account but sounds synthetic. Music needs a track you have the rights to; it can be added later without redrawing anything. |
| Picture | Drawn, not recorded | Nothing private can appear, and text stays sharp. The cost is that it is a simplified Helenite, as the site's demos are. |
| Shape and theme | 1920 by 1080, 30 frames a second, dark | One file works on the site, GitHub, X, LinkedIn and YouTube. A light or portrait version would be a second render. |
| Tool | HyperFrames 0.10.60, on this Mac | It renders frame by frame to MP4, so motion is smooth. The recorder in `packages/demos` films in real time at 720p to WebM. |
| README | The poster under the first paragraph, linked to the video | GitHub does not play a video file from the repository inside a README. |
| Social | The same MP4 | You post it. The build session posts nothing. |

## Not doing

- A voiceover, music, HeyGen voices or cloud rendering. Nothing is uploaded to HeyGen.
- Portrait and light versions, and subtitles in other languages.
- Rendering in CI. The video is rendered by hand when it changes.

## For the build session

**Files**

- `packages/intro-video/` (new, private): `src/scenes.js` (text and timings as data), `src/draw.js`, `src/timeline.js`, `scripts/build.mjs` (bundles the composition with esbuild, as `packages/demos/scripts/record.mjs` does), `scripts/render.mjs`, `README.md`, and a test.
- `packages/demos/package.json`: export `./frame` and `./scene`, so the video reuses `frameAt`, `drawBody` and `drawRail`.
- `docs/brand/intro/helenite-intro.mp4` (5 MB at most) and `poster.png` (200 KB at most). Both are committed, unlike other built files, because CI does not render them.
- `.github/workflows/hub.yml`: copy both into the Pages output. The address is `https://0snug0.github.io/helenite-extras/intro/helenite-intro.mp4`.
- `packages/helenite-site-app`: a `<Video>` section in `src/extra/`, `<Opening>` takes `video` instead of `demo`, `content/index.mdx`, `src/style.css`, `app.md`, `test/site.test.jsx`. The web export plays the same Pages address.
- `README.md`: the linked poster.

**Parts**

- Reused in the video: `ui.card`, `ui.chat`, `ui.chip`, `ui.board`, `ui.listRow`, `ui.button`, `ui.composer`.
- Reused on the site: `ui.hero` and `ui.button` (icon, primary).
- Missing: the kit has no video or poster part. The site draws its own small one with theme variables, since only this page needs it. The menu is the host's own `.menu` markup.

**Steps**

1. Prove the risky part first: scene 4 alone through HyperFrames, as a draft render. If the bundled parts do not draw in its page, render still frames with Playwright and join them with FFmpeg, keeping the same scenes and timings.
2. Build all scenes. Every state is drawn at load, and one paused GSAP timeline shows and moves them. No CSS animations, timers or network, and GSAP is bundled, not loaded from a CDN.
3. Run `npx hyperframes@0.10.60 lint`, `check` and `render`, with `HYPERFRAMES_NO_TELEMETRY=1` and `DO_NOT_TRACK=1`. Skip the usage `events` command its skill asks for. It stays out of `package.json`, so CI never installs it.
4. Send the user the finished MP4 for approval before it goes on the site or the README.
5. Add the site section, the README poster and the Pages copy, and merge. Release pinning in the `helenite` repo is a separate ticket there, filed after this one lands.

**Checks**

- `ffprobe`: 1920 by 1080, 30 fps, 40 s (half a second either way), H.264, no audio track, under 5 MB.
- One still per scene compared with this doc, all text readable at 380 px wide, and no real names or notes.
- Every action shown exists in the app: **Start a session about this**, **New ticket about this**, **Add a ticket**, a question on a ticket, the board.
- Home at 1100 and 380 px, light and dark: poster, tooltip, play, Back and Forward, `plugin_logs`, and the poster when the video cannot load.
- After the merge, the Pages address plays in a browser and the README poster opens it.
- `pnpm test`, `pnpm typecheck`, `pnpm check:size` and the design check pass.
