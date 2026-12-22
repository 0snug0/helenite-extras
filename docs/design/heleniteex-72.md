# A clickable Helenite demo on the website (HELENITEEX-72)

A **Demo** page on the site where a visitor plays through building a reading list app. Everything is scripted: no agent, no network, nothing saved. I need your approval of the screens and the decisions below.

## Decisions to lock

| Decision | Choice | Instead of |
|---|---|---|
| Placement | Its own page and tab, **Demo**, after Home (one word, so the bar never wraps it). Home's "Read the docs" button becomes **Try the demo** (Docs stays in the bar). | A section of Home: too small to work in, and Home already plays demos |
| Page width | The simulator may be 1080px wide; other pages stay 760px | Squeezing a vault, queue and chat into 760px |
| Ways to interact | (1) open files, (2) a new ticket already filled in, (3) pick one of three designs, (4) ready-made requests to the agent, (5) change a book's status in the built app | A free text box: it would look like a real agent that ignores you |
| Guidance | One line above the window with a step chip, the next control outlined, an icon to start over. One line; it wraps only when narrow. | A pop-up tour |
| Icons or text | Window controls, Start and Start over are icons with tooltips. Design picks and agent requests are text: no icon says what they ask | |
| Narrow | The side column goes; Files, Work queue, Session and the app are an icon row on top. Files then lists the notes in the main area | |
| When empty | Session before a ticket: "Start a ticket in the work queue." Queue before filing: its lanes, empty, and the New (plus) button, top right. The app is not listed until it is built | |
| The video | Not found in the ticket or repo. I used the site's own demos, which the recorder saves as videos: "Add a reading list app", with `Books/` notes and three made-up titles | Asking you for it. Say "Change it" if you meant another video |

## Walkthrough

| Step | Visitor does | Sees |
|---|---|---|
| 1 | Reads `Ideas.md`, opens the Work queue | The problem, the vault |
| 2 | Presses New, then Start on the filled-in ticket | Ticket moves to Doing, the session opens |
| 3 | Picks List, Shelf or Board | The agent "reads" `Books/`, then offers three drawn designs |
| 4 | Watches (a few seconds; skipped with reduced motion) | Build lines, ticket Done |
| 5 | Uses the app; asks "Add a rating" or "Show only unread" | The chosen design, then the change; **Get Helenite** |

The tab's Back and Forward (the browser's on the web) walk the steps.

## Screens

### Home button
```mockup
title: Home: the second button
width: 1080
height: 220
<style>
.win{display:flex;border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;height:420px;background:var(--background-primary)}
.rib{display:flex;flex-direction:column;gap:var(--size-4-1);padding:var(--size-4-2) var(--size-4-1);border-right:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.files{width:170px;flex:none;padding:var(--size-4-2);background:var(--background-secondary);border-right:1px solid var(--background-modifier-border)}
.main{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.guide{display:flex;align-items:center;gap:var(--size-4-2);margin-bottom:var(--size-4-2)}
.guide b{flex:1;min-width:0;font-weight:var(--font-medium)}
.next{outline:2px solid var(--interactive-accent);outline-offset:2px}
.picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-4-2)}
.mini{height:96px;display:grid;gap:var(--size-2-2);align-content:start}
.bar{height:10px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.hel-board{--hel-board-lane-width:calc((100% - 2 * var(--size-4-2)) / 3);--hel-board-gap:var(--size-4-2)}
.narrow .hel-board{display:none}
.groups{display:none}
.narrow .groups{display:block}
textarea{min-height:110px}
.cols{font-size:var(--font-ui-smaller)}
.covers,.cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-2-2)}
.cover{height:52px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.narrow .win{flex-direction:column;height:520px}
.narrow .rib{flex-direction:row;justify-content:space-around;border-right:0;border-bottom:1px solid var(--background-modifier-border)}
.narrow .files{display:none}
.narrow .picks{grid-template-columns:minmax(0,1fr)}
.narrow .mini{height:auto}
</style>
<div class="wide"><section class="hel-hero"><h1 class="hel-hero-title">Work with your harness, not around it</h1><p class="hel-hero-lead">Helenite brings Claude Code, Codex and other coding agents into the place where you plan, write and build.</p><div class="hel-hero-actions"><button class="hel-button mod-cta is-primary ">Get Helenite</button><button class="hel-button  next">Try the demo</button></div></section></div>
```

```mockup
title: Home: the second button, narrow
width: 380
height: 330
<style>
.win{display:flex;border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;height:420px;background:var(--background-primary)}
.rib{display:flex;flex-direction:column;gap:var(--size-4-1);padding:var(--size-4-2) var(--size-4-1);border-right:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.files{width:170px;flex:none;padding:var(--size-4-2);background:var(--background-secondary);border-right:1px solid var(--background-modifier-border)}
.main{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.guide{display:flex;align-items:center;gap:var(--size-4-2);margin-bottom:var(--size-4-2)}
.guide b{flex:1;min-width:0;font-weight:var(--font-medium)}
.next{outline:2px solid var(--interactive-accent);outline-offset:2px}
.picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-4-2)}
.mini{height:96px;display:grid;gap:var(--size-2-2);align-content:start}
.bar{height:10px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.hel-board{--hel-board-lane-width:calc((100% - 2 * var(--size-4-2)) / 3);--hel-board-gap:var(--size-4-2)}
.narrow .hel-board{display:none}
.groups{display:none}
.narrow .groups{display:block}
textarea{min-height:110px}
.cols{font-size:var(--font-ui-smaller)}
.covers,.cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-2-2)}
.cover{height:52px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.narrow .win{flex-direction:column;height:520px}
.narrow .rib{flex-direction:row;justify-content:space-around;border-right:0;border-bottom:1px solid var(--background-modifier-border)}
.narrow .files{display:none}
.narrow .picks{grid-template-columns:minmax(0,1fr)}
.narrow .mini{height:auto}
</style>
<div class="narrow"><section class="hel-hero"><h1 class="hel-hero-title">Work with your harness, not around it</h1><p class="hel-hero-lead">Helenite brings Claude Code, Codex and other coding agents into the place where you plan, write and build.</p><div class="hel-hero-actions"><button class="hel-button mod-cta is-primary ">Get Helenite</button><button class="hel-button  next">Try the demo</button></div></section></div>
```

### Start
The bar is shown once; the outline marks what to click next.

```mockup
title: Demo page: start
width: 1080
height: 560
<style>
.win{display:flex;border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;height:420px;background:var(--background-primary)}
.rib{display:flex;flex-direction:column;gap:var(--size-4-1);padding:var(--size-4-2) var(--size-4-1);border-right:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.files{width:170px;flex:none;padding:var(--size-4-2);background:var(--background-secondary);border-right:1px solid var(--background-modifier-border)}
.main{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.guide{display:flex;align-items:center;gap:var(--size-4-2);margin-bottom:var(--size-4-2)}
.guide b{flex:1;min-width:0;font-weight:var(--font-medium)}
.next{outline:2px solid var(--interactive-accent);outline-offset:2px}
.picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-4-2)}
.mini{height:96px;display:grid;gap:var(--size-2-2);align-content:start}
.bar{height:10px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.hel-board{--hel-board-lane-width:calc((100% - 2 * var(--size-4-2)) / 3);--hel-board-gap:var(--size-4-2)}
.narrow .hel-board{display:none}
.groups{display:none}
.narrow .groups{display:block}
textarea{min-height:110px}
.cols{font-size:var(--font-ui-smaller)}
.covers,.cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-2-2)}
.cover{height:52px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.narrow .win{flex-direction:column;height:520px}
.narrow .rib{flex-direction:row;justify-content:space-around;border-right:0;border-bottom:1px solid var(--background-modifier-border)}
.narrow .files{display:none}
.narrow .picks{grid-template-columns:minmax(0,1fr)}
.narrow .mini{height:auto}
</style>
<div class="wide"><div class="hel-toolbar"><b style="margin-inline-end:auto">helenite</b><div class="hel-tabs"><button class="hel-tab">Home</button><button class="hel-tab is-active">Demo</button><button class="hel-tab">Features</button><button class="hel-tab">Library</button><button class="hel-tab">Changelog</button><button class="hel-tab">Docs</button></div><button class="hel-button is-icon clickable-icon " aria-label="Compare layout"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18"/></svg></span></button><button class="hel-button mod-cta is-primary ">Get Helenite</button></div><div class="guide"><span class="hel-chip ">1 of 5</span><b>Open the work queue</b><button class="hel-button is-icon clickable-icon " aria-label="Start over"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg></span></button></div><div class="win"><div class="rib"><button class="hel-button is-icon clickable-icon is-active" aria-label="Files"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></span></button><button class="hel-button is-icon clickable-icon  next" aria-label="Work queue"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8M13 12h8M13 18h8"/></svg></span></button><button class="hel-button is-icon clickable-icon " aria-label="Session"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span></button></div><div class="files"><div class="hel-list-row is-active"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Ideas.md</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/The Quiet Orchard</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Small Boats</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Moss</div></div></div><div class="main"><div class="hel-tabs"><button class="hel-tab is-active">Ideas.md</button></div><h3>Ideas</h3><p>I keep losing track of what to read next. My book notes are all in <a>Books/</a>.</p></div></div></div>
```

```mockup
title: Demo page: start, narrow
width: 380
height: 660
<style>
.win{display:flex;border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;height:420px;background:var(--background-primary)}
.rib{display:flex;flex-direction:column;gap:var(--size-4-1);padding:var(--size-4-2) var(--size-4-1);border-right:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.files{width:170px;flex:none;padding:var(--size-4-2);background:var(--background-secondary);border-right:1px solid var(--background-modifier-border)}
.main{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.guide{display:flex;align-items:center;gap:var(--size-4-2);margin-bottom:var(--size-4-2)}
.guide b{flex:1;min-width:0;font-weight:var(--font-medium)}
.next{outline:2px solid var(--interactive-accent);outline-offset:2px}
.picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-4-2)}
.mini{height:96px;display:grid;gap:var(--size-2-2);align-content:start}
.bar{height:10px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.hel-board{--hel-board-lane-width:calc((100% - 2 * var(--size-4-2)) / 3);--hel-board-gap:var(--size-4-2)}
.narrow .hel-board{display:none}
.groups{display:none}
.narrow .groups{display:block}
textarea{min-height:110px}
.cols{font-size:var(--font-ui-smaller)}
.covers,.cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-2-2)}
.cover{height:52px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.narrow .win{flex-direction:column;height:520px}
.narrow .rib{flex-direction:row;justify-content:space-around;border-right:0;border-bottom:1px solid var(--background-modifier-border)}
.narrow .files{display:none}
.narrow .picks{grid-template-columns:minmax(0,1fr)}
.narrow .mini{height:auto}
</style>
<div class="narrow"><div class="hel-toolbar"><b style="margin-inline-end:auto">helenite</b><button class="hel-button is-icon clickable-icon " aria-label="Compare layout"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18"/></svg></span></button><button class="hel-button is-icon clickable-icon " aria-label="Pages"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg></span></button></div><div class="guide"><span class="hel-chip ">1 of 5</span><b>Open the work queue</b><button class="hel-button is-icon clickable-icon " aria-label="Start over"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg></span></button></div><div class="win"><div class="rib"><button class="hel-button is-icon clickable-icon is-active" aria-label="Files"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></span></button><button class="hel-button is-icon clickable-icon  next" aria-label="Work queue"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8M13 12h8M13 18h8"/></svg></span></button><button class="hel-button is-icon clickable-icon " aria-label="Session"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span></button></div><div class="files"><div class="hel-list-row is-active"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Ideas.md</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/The Quiet Orchard</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Small Boats</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Moss</div></div></div><div class="main"><div class="hel-tabs"><button class="hel-tab is-active">Ideas.md</button></div><h3>Ideas</h3><p>I keep losing track of what to read next. My book notes are all in <a>Books/</a>.</p></div></div></div>
```

### Work queue, before filing
```mockup
title: Work queue, empty
width: 1080
height: 500
<style>
.win{display:flex;border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;height:420px;background:var(--background-primary)}
.rib{display:flex;flex-direction:column;gap:var(--size-4-1);padding:var(--size-4-2) var(--size-4-1);border-right:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.files{width:170px;flex:none;padding:var(--size-4-2);background:var(--background-secondary);border-right:1px solid var(--background-modifier-border)}
.main{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.guide{display:flex;align-items:center;gap:var(--size-4-2);margin-bottom:var(--size-4-2)}
.guide b{flex:1;min-width:0;font-weight:var(--font-medium)}
.next{outline:2px solid var(--interactive-accent);outline-offset:2px}
.picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-4-2)}
.mini{height:96px;display:grid;gap:var(--size-2-2);align-content:start}
.bar{height:10px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.hel-board{--hel-board-lane-width:calc((100% - 2 * var(--size-4-2)) / 3);--hel-board-gap:var(--size-4-2)}
.narrow .hel-board{display:none}
.groups{display:none}
.narrow .groups{display:block}
textarea{min-height:110px}
.cols{font-size:var(--font-ui-smaller)}
.covers,.cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-2-2)}
.cover{height:52px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.narrow .win{flex-direction:column;height:520px}
.narrow .rib{flex-direction:row;justify-content:space-around;border-right:0;border-bottom:1px solid var(--background-modifier-border)}
.narrow .files{display:none}
.narrow .picks{grid-template-columns:minmax(0,1fr)}
.narrow .mini{height:auto}
</style>
<div class="wide"><div class="guide"><span class="hel-chip ">2 of 5</span><b>Press New to file a ticket</b><button class="hel-button is-icon clickable-icon " aria-label="Start over"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg></span></button></div><div class="win"><div class="rib"><button class="hel-button is-icon clickable-icon " aria-label="Files"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></span></button><button class="hel-button is-icon clickable-icon is-active" aria-label="Work queue"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8M13 12h8M13 18h8"/></svg></span></button><button class="hel-button is-icon clickable-icon " aria-label="Session"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span></button></div><div class="files"><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Ideas.md</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/The Quiet Orchard</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Small Boats</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Moss</div></div></div><div class="main"><div class="hel-tabs"><button class="hel-tab is-active">Work queue</button></div><div style="display:flex;justify-content:flex-end"><button class="hel-button is-icon clickable-icon next" aria-label="New ticket"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M12 5v14"/></svg></span></button></div><div class="hel-board" style="flex:1"><div class="hel-board-lane"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Up next</span></div><div class="hel-board-list"></div></div><div class="hel-board-lane"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Doing</span></div><div class="hel-board-list"></div></div><div class="hel-board-lane"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Done</span></div><div class="hel-board-list"></div></div></div><div class="groups"><div class="hel-list-group"><div class="hel-list-group-header"><span class="hel-list-group-title">Up next</span><span class="hel-list-group-count">0</span></div></div><div class="hel-list-group"><div class="hel-list-group-header"><span class="hel-list-group-title">Doing</span><span class="hel-list-group-count">0</span></div></div><div class="hel-list-group"><div class="hel-list-group-header"><span class="hel-list-group-title">Done</span><span class="hel-list-group-count">0</span></div></div></div></div></div></div>
```

```mockup
title: Work queue, empty, narrow
width: 380
height: 600
<style>
.win{display:flex;border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;height:420px;background:var(--background-primary)}
.rib{display:flex;flex-direction:column;gap:var(--size-4-1);padding:var(--size-4-2) var(--size-4-1);border-right:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.files{width:170px;flex:none;padding:var(--size-4-2);background:var(--background-secondary);border-right:1px solid var(--background-modifier-border)}
.main{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.guide{display:flex;align-items:center;gap:var(--size-4-2);margin-bottom:var(--size-4-2)}
.guide b{flex:1;min-width:0;font-weight:var(--font-medium)}
.next{outline:2px solid var(--interactive-accent);outline-offset:2px}
.picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-4-2)}
.mini{height:96px;display:grid;gap:var(--size-2-2);align-content:start}
.bar{height:10px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.hel-board{--hel-board-lane-width:calc((100% - 2 * var(--size-4-2)) / 3);--hel-board-gap:var(--size-4-2)}
.narrow .hel-board{display:none}
.groups{display:none}
.narrow .groups{display:block}
textarea{min-height:110px}
.cols{font-size:var(--font-ui-smaller)}
.covers,.cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-2-2)}
.cover{height:52px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.narrow .win{flex-direction:column;height:520px}
.narrow .rib{flex-direction:row;justify-content:space-around;border-right:0;border-bottom:1px solid var(--background-modifier-border)}
.narrow .files{display:none}
.narrow .picks{grid-template-columns:minmax(0,1fr)}
.narrow .mini{height:auto}
</style>
<div class="narrow"><div class="guide"><span class="hel-chip ">2 of 5</span><b>Press New to file a ticket</b><button class="hel-button is-icon clickable-icon " aria-label="Start over"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg></span></button></div><div class="win"><div class="rib"><button class="hel-button is-icon clickable-icon " aria-label="Files"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></span></button><button class="hel-button is-icon clickable-icon is-active" aria-label="Work queue"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8M13 12h8M13 18h8"/></svg></span></button><button class="hel-button is-icon clickable-icon " aria-label="Session"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span></button></div><div class="files"><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Ideas.md</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/The Quiet Orchard</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Small Boats</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Moss</div></div></div><div class="main"><div class="hel-tabs"><button class="hel-tab is-active">Work queue</button></div><div style="display:flex;justify-content:flex-end"><button class="hel-button is-icon clickable-icon next" aria-label="New ticket"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M12 5v14"/></svg></span></button></div><div class="hel-board" style="flex:1"><div class="hel-board-lane"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Up next</span></div><div class="hel-board-list"></div></div><div class="hel-board-lane"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Doing</span></div><div class="hel-board-list"></div></div><div class="hel-board-lane"><div class="hel-board-lane-head"><span class="hel-board-lane-title">Done</span></div><div class="hel-board-list"></div></div></div><div class="groups"><div class="hel-list-group"><div class="hel-list-group-header"><span class="hel-list-group-title">Up next</span><span class="hel-list-group-count">0</span></div></div><div class="hel-list-group"><div class="hel-list-group-header"><span class="hel-list-group-title">Doing</span><span class="hel-list-group-count">0</span></div></div><div class="hel-list-group"><div class="hel-list-group-header"><span class="hel-list-group-title">Done</span><span class="hel-list-group-count">0</span></div></div></div></div></div></div>
```

In a narrow pane the board becomes grouped lists, as in the app.

### Prefilled ticket
```mockup
title: New ticket, filled in
width: 1080
height: 500
<style>
.win{display:flex;border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;height:420px;background:var(--background-primary)}
.rib{display:flex;flex-direction:column;gap:var(--size-4-1);padding:var(--size-4-2) var(--size-4-1);border-right:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.files{width:170px;flex:none;padding:var(--size-4-2);background:var(--background-secondary);border-right:1px solid var(--background-modifier-border)}
.main{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.guide{display:flex;align-items:center;gap:var(--size-4-2);margin-bottom:var(--size-4-2)}
.guide b{flex:1;min-width:0;font-weight:var(--font-medium)}
.next{outline:2px solid var(--interactive-accent);outline-offset:2px}
.picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-4-2)}
.mini{height:96px;display:grid;gap:var(--size-2-2);align-content:start}
.bar{height:10px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.hel-board{--hel-board-lane-width:calc((100% - 2 * var(--size-4-2)) / 3);--hel-board-gap:var(--size-4-2)}
.narrow .hel-board{display:none}
.groups{display:none}
.narrow .groups{display:block}
textarea{min-height:110px}
.cols{font-size:var(--font-ui-smaller)}
.covers,.cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-2-2)}
.cover{height:52px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.narrow .win{flex-direction:column;height:520px}
.narrow .rib{flex-direction:row;justify-content:space-around;border-right:0;border-bottom:1px solid var(--background-modifier-border)}
.narrow .files{display:none}
.narrow .picks{grid-template-columns:minmax(0,1fr)}
.narrow .mini{height:auto}
</style>
<div class="wide"><div class="guide"><span class="hel-chip ">2 of 5</span><b>The ticket is filled in for you. Start it.</b><button class="hel-button is-icon clickable-icon " aria-label="Start over"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg></span></button></div><div class="win"><div class="rib"><button class="hel-button is-icon clickable-icon " aria-label="Files"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></span></button><button class="hel-button is-icon clickable-icon is-active" aria-label="Work queue"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8M13 12h8M13 18h8"/></svg></span></button><button class="hel-button is-icon clickable-icon " aria-label="Session"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span></button></div><div class="files"><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Ideas.md</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/The Quiet Orchard</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Small Boats</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Moss</div></div></div><div class="main"><div class="hel-tabs"><button class="hel-tab">Work queue</button><button class="hel-tab is-active">New ticket</button></div><div class="hel-field"><div class="hel-field-label">Title</div><div class="hel-field-control"><input type="text" readonly value="Add a reading list app"></div></div><div class="hel-field"><div class="hel-field-label">What you want</div><div class="hel-field-control"><textarea readonly rows="4" style="width:100%">Show the books in Books/ with their status (next, reading, done). Draw me a few designs first.</textarea></div></div><div style="display:flex;justify-content:flex-end"><button class="hel-button mod-cta is-primary next" aria-label="Start"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 3 14 9-14 9z"/></svg></span></button></div></div></div></div>
```

```mockup
title: New ticket, filled in, narrow
width: 380
height: 600
<style>
.win{display:flex;border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;height:420px;background:var(--background-primary)}
.rib{display:flex;flex-direction:column;gap:var(--size-4-1);padding:var(--size-4-2) var(--size-4-1);border-right:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.files{width:170px;flex:none;padding:var(--size-4-2);background:var(--background-secondary);border-right:1px solid var(--background-modifier-border)}
.main{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.guide{display:flex;align-items:center;gap:var(--size-4-2);margin-bottom:var(--size-4-2)}
.guide b{flex:1;min-width:0;font-weight:var(--font-medium)}
.next{outline:2px solid var(--interactive-accent);outline-offset:2px}
.picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-4-2)}
.mini{height:96px;display:grid;gap:var(--size-2-2);align-content:start}
.bar{height:10px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.hel-board{--hel-board-lane-width:calc((100% - 2 * var(--size-4-2)) / 3);--hel-board-gap:var(--size-4-2)}
.narrow .hel-board{display:none}
.groups{display:none}
.narrow .groups{display:block}
textarea{min-height:110px}
.cols{font-size:var(--font-ui-smaller)}
.covers,.cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-2-2)}
.cover{height:52px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.narrow .win{flex-direction:column;height:520px}
.narrow .rib{flex-direction:row;justify-content:space-around;border-right:0;border-bottom:1px solid var(--background-modifier-border)}
.narrow .files{display:none}
.narrow .picks{grid-template-columns:minmax(0,1fr)}
.narrow .mini{height:auto}
</style>
<div class="narrow"><div class="guide"><span class="hel-chip ">2 of 5</span><b>The ticket is filled in for you. Start it.</b><button class="hel-button is-icon clickable-icon " aria-label="Start over"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg></span></button></div><div class="win"><div class="rib"><button class="hel-button is-icon clickable-icon " aria-label="Files"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></span></button><button class="hel-button is-icon clickable-icon is-active" aria-label="Work queue"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8M13 12h8M13 18h8"/></svg></span></button><button class="hel-button is-icon clickable-icon " aria-label="Session"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span></button></div><div class="files"><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Ideas.md</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/The Quiet Orchard</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Small Boats</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Moss</div></div></div><div class="main"><div class="hel-tabs"><button class="hel-tab">Work queue</button><button class="hel-tab is-active">New ticket</button></div><div class="hel-field"><div class="hel-field-label">Title</div><div class="hel-field-control"><input type="text" readonly value="Add a reading list app"></div></div><div class="hel-field"><div class="hel-field-label">What you want</div><div class="hel-field-control"><textarea readonly rows="4" style="width:100%">Show the books in Books/ with their status (next, reading, done). Draw me a few designs first.</textarea></div></div><div style="display:flex;justify-content:flex-end"><button class="hel-button mod-cta is-primary next" aria-label="Start"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 3 14 9-14 9z"/></svg></span></button></div></div></div></div>
```

### Design choice
```mockup
title: Pick a design
width: 1080
height: 500
<style>
.win{display:flex;border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;height:420px;background:var(--background-primary)}
.rib{display:flex;flex-direction:column;gap:var(--size-4-1);padding:var(--size-4-2) var(--size-4-1);border-right:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.files{width:170px;flex:none;padding:var(--size-4-2);background:var(--background-secondary);border-right:1px solid var(--background-modifier-border)}
.main{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.guide{display:flex;align-items:center;gap:var(--size-4-2);margin-bottom:var(--size-4-2)}
.guide b{flex:1;min-width:0;font-weight:var(--font-medium)}
.next{outline:2px solid var(--interactive-accent);outline-offset:2px}
.picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-4-2)}
.mini{height:96px;display:grid;gap:var(--size-2-2);align-content:start}
.bar{height:10px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.hel-board{--hel-board-lane-width:calc((100% - 2 * var(--size-4-2)) / 3);--hel-board-gap:var(--size-4-2)}
.narrow .hel-board{display:none}
.groups{display:none}
.narrow .groups{display:block}
textarea{min-height:110px}
.cols{font-size:var(--font-ui-smaller)}
.covers,.cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-2-2)}
.cover{height:52px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.narrow .win{flex-direction:column;height:520px}
.narrow .rib{flex-direction:row;justify-content:space-around;border-right:0;border-bottom:1px solid var(--background-modifier-border)}
.narrow .files{display:none}
.narrow .picks{grid-template-columns:minmax(0,1fr)}
.narrow .mini{height:auto}
</style>
<div class="wide"><div class="guide"><span class="hel-chip ">3 of 5</span><b>Pick a design</b><button class="hel-button is-icon clickable-icon " aria-label="Start over"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg></span></button></div><div class="win"><div class="rib"><button class="hel-button is-icon clickable-icon " aria-label="Files"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></span></button><button class="hel-button is-icon clickable-icon " aria-label="Work queue"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8M13 12h8M13 18h8"/></svg></span></button><button class="hel-button is-icon clickable-icon is-active" aria-label="Session"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span></button></div><div class="files"><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Ideas.md</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/The Quiet Orchard</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Small Boats</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Moss</div></div></div><div class="main"><div class="hel-tabs"><button class="hel-tab is-active">Session</button></div><div class="hel-chat"><div class="hel-chat-system"><span class="hel-chat-system-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><span class="hel-chat-system-text">Read 3 notes in Books/</span></div><div class="hel-chat-message is-start"><div class="hel-chat-column"><div class="hel-chat-head"><span class="hel-chat-author">Agent</span></div><div class="hel-chat-bubble">Here are three designs. Which one should I build?</div></div></div></div><div class="picks"><div class="hel-card is-compact "><div class="hel-card-head"><div class="hel-card-title">List</div></div><div class="hel-card-body"><div class="mini"><div class="bar"></div><div class="bar"></div><div class="bar"></div><div class="bar"></div><div class="bar"></div></div></div><div class="hel-card-footer"><button class="hel-button mod-cta is-primary next">Pick</button></div></div><div class="hel-card is-compact "><div class="hel-card-head"><div class="hel-card-title">Shelf</div></div><div class="hel-card-body"><div class="mini covers"><div class="cover"></div><div class="cover"></div><div class="cover"></div></div></div><div class="hel-card-footer"><button class="hel-button  ">Pick</button></div></div><div class="hel-card is-compact "><div class="hel-card-head"><div class="hel-card-title">Board</div></div><div class="hel-card-body"><div class="mini cols"><div class="mini"><div class="bar"></div><div class="bar"></div><div class="bar"></div></div><div class="mini"><div class="bar"></div></div><div class="mini"><div class="bar"></div><div class="bar"></div></div></div></div><div class="hel-card-footer"><button class="hel-button  ">Pick</button></div></div></div></div></div></div>
```

```mockup
title: Pick a design, narrow
width: 380
height: 820
<style>
.win{display:flex;border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;height:420px;background:var(--background-primary)}
.rib{display:flex;flex-direction:column;gap:var(--size-4-1);padding:var(--size-4-2) var(--size-4-1);border-right:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.files{width:170px;flex:none;padding:var(--size-4-2);background:var(--background-secondary);border-right:1px solid var(--background-modifier-border)}
.main{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.guide{display:flex;align-items:center;gap:var(--size-4-2);margin-bottom:var(--size-4-2)}
.guide b{flex:1;min-width:0;font-weight:var(--font-medium)}
.next{outline:2px solid var(--interactive-accent);outline-offset:2px}
.picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-4-2)}
.mini{height:96px;display:grid;gap:var(--size-2-2);align-content:start}
.bar{height:10px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.hel-board{--hel-board-lane-width:calc((100% - 2 * var(--size-4-2)) / 3);--hel-board-gap:var(--size-4-2)}
.narrow .hel-board{display:none}
.groups{display:none}
.narrow .groups{display:block}
textarea{min-height:110px}
.cols{font-size:var(--font-ui-smaller)}
.covers,.cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-2-2)}
.cover{height:52px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.narrow .win{flex-direction:column;height:520px}
.narrow .rib{flex-direction:row;justify-content:space-around;border-right:0;border-bottom:1px solid var(--background-modifier-border)}
.narrow .files{display:none}
.narrow .picks{grid-template-columns:minmax(0,1fr)}
.narrow .mini{height:auto}
</style>
<div class="narrow"><div class="guide"><span class="hel-chip ">3 of 5</span><b>Pick a design</b><button class="hel-button is-icon clickable-icon " aria-label="Start over"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg></span></button></div><div class="win"><div class="rib"><button class="hel-button is-icon clickable-icon " aria-label="Files"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></span></button><button class="hel-button is-icon clickable-icon " aria-label="Work queue"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8M13 12h8M13 18h8"/></svg></span></button><button class="hel-button is-icon clickable-icon is-active" aria-label="Session"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span></button></div><div class="files"><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Ideas.md</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/The Quiet Orchard</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Small Boats</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Moss</div></div></div><div class="main"><div class="hel-tabs"><button class="hel-tab is-active">Session</button></div><div class="hel-chat"><div class="hel-chat-system"><span class="hel-chat-system-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><span class="hel-chat-system-text">Read 3 notes in Books/</span></div><div class="hel-chat-message is-start"><div class="hel-chat-column"><div class="hel-chat-head"><span class="hel-chat-author">Agent</span></div><div class="hel-chat-bubble">Here are three designs. Which one should I build?</div></div></div></div><div class="picks"><div class="hel-card is-compact "><div class="hel-card-head"><div class="hel-card-title">List</div></div><div class="hel-card-body"><div class="mini"><div class="bar"></div><div class="bar"></div><div class="bar"></div><div class="bar"></div><div class="bar"></div></div></div><div class="hel-card-footer"><button class="hel-button mod-cta is-primary next">Pick</button></div></div><div class="hel-card is-compact "><div class="hel-card-head"><div class="hel-card-title">Shelf</div></div><div class="hel-card-body"><div class="mini covers"><div class="cover"></div><div class="cover"></div><div class="cover"></div></div></div><div class="hel-card-footer"><button class="hel-button  ">Pick</button></div></div><div class="hel-card is-compact "><div class="hel-card-head"><div class="hel-card-title">Board</div></div><div class="hel-card-body"><div class="mini cols"><div class="mini"><div class="bar"></div><div class="bar"></div><div class="bar"></div></div><div class="mini"><div class="bar"></div></div><div class="mini"><div class="bar"></div><div class="bar"></div></div></div></div><div class="hel-card-footer"><button class="hel-button  ">Pick</button></div></div></div></div></div></div>
```

The little pictures stand for real small previews of each design. In a narrow pane the three stack and the session scrolls.

### Result
```mockup
title: The built app (List picked)
width: 1080
height: 500
<style>
.win{display:flex;border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;height:420px;background:var(--background-primary)}
.rib{display:flex;flex-direction:column;gap:var(--size-4-1);padding:var(--size-4-2) var(--size-4-1);border-right:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.files{width:170px;flex:none;padding:var(--size-4-2);background:var(--background-secondary);border-right:1px solid var(--background-modifier-border)}
.main{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.guide{display:flex;align-items:center;gap:var(--size-4-2);margin-bottom:var(--size-4-2)}
.guide b{flex:1;min-width:0;font-weight:var(--font-medium)}
.next{outline:2px solid var(--interactive-accent);outline-offset:2px}
.picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-4-2)}
.mini{height:96px;display:grid;gap:var(--size-2-2);align-content:start}
.bar{height:10px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.hel-board{--hel-board-lane-width:calc((100% - 2 * var(--size-4-2)) / 3);--hel-board-gap:var(--size-4-2)}
.narrow .hel-board{display:none}
.groups{display:none}
.narrow .groups{display:block}
textarea{min-height:110px}
.cols{font-size:var(--font-ui-smaller)}
.covers,.cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-2-2)}
.cover{height:52px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.narrow .win{flex-direction:column;height:520px}
.narrow .rib{flex-direction:row;justify-content:space-around;border-right:0;border-bottom:1px solid var(--background-modifier-border)}
.narrow .files{display:none}
.narrow .picks{grid-template-columns:minmax(0,1fr)}
.narrow .mini{height:auto}
</style>
<div class="wide"><div class="guide"><span class="hel-chip ">5 of 5</span><b>Built. Change a status, or ask for more.</b><button class="hel-button is-icon clickable-icon " aria-label="Start over"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg></span></button></div><div class="win"><div class="rib"><button class="hel-button is-icon clickable-icon " aria-label="Files"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></span></button><button class="hel-button is-icon clickable-icon " aria-label="Work queue"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8M13 12h8M13 18h8"/></svg></span></button><button class="hel-button is-icon clickable-icon " aria-label="Session"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span></button><button class="hel-button is-icon clickable-icon is-active" aria-label="Reading list"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/></svg></span></button></div><div class="files"><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Ideas.md</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/The Quiet Orchard</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Small Boats</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Moss</div></div></div><div class="main"><div class="hel-tabs"><button class="hel-tab">Session</button><button class="hel-tab is-active">Reading list</button></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/></svg></span></span><div class="hel-list-row-title">The Quiet Orchard</div><span class="hel-chip ">Reading</span></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/></svg></span></span><div class="hel-list-row-title">A Year of Small Boats</div><span class="hel-chip ">Next</span></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/></svg></span></span><div class="hel-list-row-title">Field Notes on Moss</div><span class="hel-chip ">Done</span></div><div style="margin-top:auto;display:flex;flex-wrap:wrap;gap:var(--size-4-2)"><button class="hel-button  next">Add a rating</button><button class="hel-button  ">Show only unread</button><a class="hel-button" style="margin-inline-start:auto">Get Helenite</a></div></div></div></div>
```

```mockup
title: The built app (List picked), narrow
width: 380
height: 640
<style>
.win{display:flex;border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;height:420px;background:var(--background-primary)}
.rib{display:flex;flex-direction:column;gap:var(--size-4-1);padding:var(--size-4-2) var(--size-4-1);border-right:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.files{width:170px;flex:none;padding:var(--size-4-2);background:var(--background-secondary);border-right:1px solid var(--background-modifier-border)}
.main{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.guide{display:flex;align-items:center;gap:var(--size-4-2);margin-bottom:var(--size-4-2)}
.guide b{flex:1;min-width:0;font-weight:var(--font-medium)}
.next{outline:2px solid var(--interactive-accent);outline-offset:2px}
.picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-4-2)}
.mini{height:96px;display:grid;gap:var(--size-2-2);align-content:start}
.bar{height:10px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.hel-board{--hel-board-lane-width:calc((100% - 2 * var(--size-4-2)) / 3);--hel-board-gap:var(--size-4-2)}
.narrow .hel-board{display:none}
.groups{display:none}
.narrow .groups{display:block}
textarea{min-height:110px}
.cols{font-size:var(--font-ui-smaller)}
.covers,.cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-2-2)}
.cover{height:52px;border-radius:var(--radius-s);background:var(--background-modifier-border)}
.narrow .win{flex-direction:column;height:520px}
.narrow .rib{flex-direction:row;justify-content:space-around;border-right:0;border-bottom:1px solid var(--background-modifier-border)}
.narrow .files{display:none}
.narrow .picks{grid-template-columns:minmax(0,1fr)}
.narrow .mini{height:auto}
</style>
<div class="narrow"><div class="guide"><span class="hel-chip ">5 of 5</span><b>Built. Change a status, or ask for more.</b><button class="hel-button is-icon clickable-icon " aria-label="Start over"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg></span></button></div><div class="win"><div class="rib"><button class="hel-button is-icon clickable-icon " aria-label="Files"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></span></button><button class="hel-button is-icon clickable-icon " aria-label="Work queue"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8M13 12h8M13 18h8"/></svg></span></button><button class="hel-button is-icon clickable-icon " aria-label="Session"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span></button><button class="hel-button is-icon clickable-icon is-active" aria-label="Reading list"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/></svg></span></button></div><div class="files"><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Ideas.md</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/The Quiet Orchard</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Small Boats</div></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></span></span><div class="hel-list-row-title">Books/Moss</div></div></div><div class="main"><div class="hel-tabs"><button class="hel-tab">Session</button><button class="hel-tab is-active">Reading list</button></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/></svg></span></span><div class="hel-list-row-title">The Quiet Orchard</div><span class="hel-chip ">Reading</span></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/></svg></span></span><div class="hel-list-row-title">A Year of Small Boats</div><span class="hel-chip ">Next</span></div><div class="hel-list-row"><span class="hel-list-row-icon"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/></svg></span></span><div class="hel-list-row-title">Field Notes on Moss</div><span class="hel-chip ">Done</span></div><div style="margin-top:auto;display:flex;flex-wrap:wrap;gap:var(--size-4-2)"><button class="hel-button  next">Add a rating</button><button class="hel-button  ">Show only unread</button><a class="hel-button" style="margin-inline-start:auto">Get Helenite</a></div></div></div></div>
```

## Parts

Reused: `ui.toolbar`, `ui.tabs`, `ui.button`, `ui.chip`, `ui.listRow`, `ui.card`, `ui.chat`, `ui.field`, `ui.board` (queue), `ui.mediaGrid` (Shelf), `ui.rating`, `ui.emptyState`, and `createPlayer` from `@helenite/demos` for the typing. Missing from the design system, so local to the site: the simulated window's frame and the "next" outline (theme tokens only).

## How it is built

Approach: a small interactive component in the site, driven by the route. The demos' player cannot take clicks (it is a timed, inert loop), and embedding real Helenite on a static page is not possible.

Files, all in `packages/helenite-site-app`:

- `content/demo.mdx` (new, just `<Simulator />`), `content/site.json` (the page), `content/index.mdx` (the button).
- `src/sim/` (new): `Simulator.jsx`, `state.js` (route to screen, pure), `data.js` (made-up notes and script), one file per screen, `sim.css` (includes `.hsite-body:has(.hsim)` for the width).
- `src/extra/sections.jsx` and `vite.config.mjs`: register `Simulator`.
- `src/App.jsx`: a context giving the simulator `route` and `go`; keep its keys only on `demo`.
- `app.md`, `test/build.test.js` (the export now has `demo/`), `test/sim.test.jsx` (new).

Do not edit `src/site/`, `scripts/build-web.mjs` or `src/web/web.js`: a test keeps them equal to the template.

Steps:

1. `state.js` with tests. Route keys: `stage` (start, asked, built), `open` (a note path, `queue`, `ticket`, `session`, `app`), `design`, `more`. Unknown values fall back to the start.
2. Screens and data, wide and narrow (container query on `hsite`, at 640px).
3. Page, tab, Home button, registration.
4. **Web icons:** the export only ships icons asked for while the page is drawn at build. Render every icon the simulator uses once, hidden, on mount, and check the later steps in `web/`.

## How to check

- `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm check:size`, `node scripts/design-check.mjs packages/helenite-site-app`.
- `pnpm --filter @helenite/helenite-site-app build:web`, serve `web/`, play all five steps with each design, reload mid-way, use browser Back and Forward, and see that no icon is missing and nothing is fetched beyond the site's files.
- Screenshots of each step at normal and 380px width, light and dark.
- The app still declares no permission.

## Not doing

Free typing, editing notes, saving progress, more scenarios. The main `helenite` repo only needs its `extras` pointer moved and the release pinned if its packaged app should carry the page; that half follows the extras merge.
