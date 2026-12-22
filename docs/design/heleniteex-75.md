# Five demo videos (HELENITEEX-75)

Ten video files (five demos, light and dark) in `docs/brand/demos/`, and one rule so a ticket like HELENITEEX-74 does not stop at a list. I need your approval of the decisions and the screens.

## Engineering review

### Approach

- **Four videos** (`theme`, `widget`, `plugin`, `webapp`) are new demos in `packages/demos`, filmed by its recorder. It needs an `accent` step, new item kinds (side panel, widget, browser frame) and a step that writes MP4 to `docs/brand/demos/`.
- **`reactive`** is filmed from the real Helenite, by script: the docs screenshot harness (`scripts/docs-screenshots`) already starts a second, throwaway Helenite with a made-up vault and drives it over DevTools. Frames go to FFmpeg. Nobody has to record anything by hand.

### Decisions to lock

| Decision | Choice | Instead of |
|---|---|---|
| File format | MP4 (H.264), 1280 by 720, at most 5 MB: QuickTime and GitHub handle it | The recorder's `.webm`, which QuickTime does not play |
| Who records `reactive` | A script, on a hidden throwaway app | You capturing your screen |
| Tab drag in `reactive` | A real drag; if it cannot be scripted, the app's own move with a drawn pointer. The layout change is real either way | Faking the layout in the demo player |
| Theme colours | Violet, teal, rose (`theme`); orange (`widget`); teal (`webapp`) | An accent picker, which Helenite does not have |
| Where they appear | Files in the repository only; the site and README are unchanged | Publishing them on the site (not asked) |
| Dead ends | A rule in `rules/build-rules.md` here; the queue's own enforcement is HELENITE-669 in the Helenite project | Only one of the two |

### Risks

- `reactive` needs `/Applications/Helenite.app` and FFmpeg on this Mac. If the app cannot be filmed, that task asks you instead of closing.
- The recorder's video may be soft after conversion. Then it captures frames instead.
- The demos share `src/demos/index.js`, the tests and two READMEs, so parallel tasks may conflict there. The conflicts are small.

### Checking the result

Each video task watches frames of both files, checks size, and runs `pnpm test`, `pnpm check:size` and the design check. Its closing note links the files.

## Design

Each drawing is the key moment of a video. Captions are the words under the window.

### `theme`

```mockup
title: theme: at video size
width: 640
height: 344
<style>
.d{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary);color:var(--text-normal);font-size:var(--font-ui-medium)}
.w{display:flex;height:300px}
.rail{flex:0 0 120px;display:grid;align-content:start;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.rail b{color:var(--text-normal)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.side{flex:0 0 180px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);border-left:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.svg-icon{width:var(--icon-s);height:var(--icon-s);flex:none;vertical-align:middle}
.row{display:flex;align-items:center;gap:var(--size-4-1);min-width:0}
.grow{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.muted{color:var(--text-muted);font-size:var(--font-ui-small)}
.head{font-weight:var(--font-semibold)}
.say{align-self:flex-end;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-1) var(--size-4-2)}
pre{margin:0;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-2);font-family:var(--font-monospace);font-size:var(--font-ui-smaller);white-space:pre-wrap}
.link{color:var(--text-accent);text-decoration:underline}
.box{width:14px;height:14px;border-radius:var(--radius-s);background:var(--interactive-accent)}
.frame{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.url{background:var(--background-secondary);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
/* The accent step: new. These are the colours the demo itself picks. */
.violet{--a:262,60%,55%}.teal{--a:175,70%,32%}.orange{--a:28,85%,45%}
.violet,.teal,.orange{--interactive-accent:hsl(var(--a));--text-accent:hsl(var(--a));--color-accent:hsl(var(--a));--checkbox-color:hsl(var(--a))}
.violet .mod-cta,.teal .mod-cta,.orange .mod-cta{background:hsl(var(--a))}
.box.off{background:transparent;border:1px solid var(--checkbox-border-color);box-sizing:border-box}
.wrapline .grow{white-space:normal}
.ring{border-left:3px solid var(--interactive-accent)}
</style>
<div class="d violet"><div class="w"><div class="rail"><b>Vault</b><div>Weekend plan</div><div>Route</div></div><div class="body"><div class="head">Weekend plan</div><div class="row"><span class="box"></span><span>Pack lunch</span></div><div>See <span class="link">Route</span> for the way.</div><div><button class="hel-button mod-cta">Add task</button></div><pre>.theme-light { --accent-h: 262; --accent-s: 60%; --accent-l: 55%; }
.theme-dark  { --accent-h: 262; --accent-s: 70%; --accent-l: 70%; }</pre><div class="row muted"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg><span class="grow">Snippet on in Settings, This project, Appearance</span></div></div></div><div class="foot"><span>Three numbers, any colour</span><span><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/></svg></span></div></div>
```

```mockup
title: theme: narrow
width: 360
height: 344
<style>
.d{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary);color:var(--text-normal);font-size:var(--font-ui-medium)}
.w{display:flex;height:300px}
.rail{flex:0 0 120px;display:grid;align-content:start;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.rail b{color:var(--text-normal)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.side{flex:0 0 180px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);border-left:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.svg-icon{width:var(--icon-s);height:var(--icon-s);flex:none;vertical-align:middle}
.row{display:flex;align-items:center;gap:var(--size-4-1);min-width:0}
.grow{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.muted{color:var(--text-muted);font-size:var(--font-ui-small)}
.head{font-weight:var(--font-semibold)}
.say{align-self:flex-end;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-1) var(--size-4-2)}
pre{margin:0;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-2);font-family:var(--font-monospace);font-size:var(--font-ui-smaller);white-space:pre-wrap}
.link{color:var(--text-accent);text-decoration:underline}
.box{width:14px;height:14px;border-radius:var(--radius-s);background:var(--interactive-accent)}
.frame{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.url{background:var(--background-secondary);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
/* The accent step: new. These are the colours the demo itself picks. */
.violet{--a:262,60%,55%}.teal{--a:175,70%,32%}.orange{--a:28,85%,45%}
.violet,.teal,.orange{--interactive-accent:hsl(var(--a));--text-accent:hsl(var(--a));--color-accent:hsl(var(--a));--checkbox-color:hsl(var(--a))}
.violet .mod-cta,.teal .mod-cta,.orange .mod-cta{background:hsl(var(--a))}
.box.off{background:transparent;border:1px solid var(--checkbox-border-color);box-sizing:border-box}
.wrapline .grow{white-space:normal}
.ring{border-left:3px solid var(--interactive-accent)}
</style>
<div class="d violet"><div class="w"><div class="body"><div class="head">Weekend plan</div><div class="row"><span class="box"></span><span>Pack lunch</span></div><div>See <span class="link">Route</span> for the way.</div><div><button class="hel-button mod-cta">Add task</button></div><pre>.theme-light { --accent-h: 262; --accent-s: 60%; --accent-l: 55%; }
.theme-dark  { --accent-h: 262; --accent-s: 70%; --accent-l: 70%; }</pre><div class="row muted"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg><span class="grow">Snippet on in Settings, This project, Appearance</span></div></div></div><div class="foot"><span>Three numbers, any colour</span><span><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/></svg></span></div></div>
```

Last third: the same window turns violet, then teal, then rose.

### `widget`

```mockup
title: widget: at video size
width: 640
height: 344
<style>
.d{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary);color:var(--text-normal);font-size:var(--font-ui-medium)}
.w{display:flex;height:300px}
.rail{flex:0 0 120px;display:grid;align-content:start;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.rail b{color:var(--text-normal)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.side{flex:0 0 180px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);border-left:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.svg-icon{width:var(--icon-s);height:var(--icon-s);flex:none;vertical-align:middle}
.row{display:flex;align-items:center;gap:var(--size-4-1);min-width:0}
.grow{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.muted{color:var(--text-muted);font-size:var(--font-ui-small)}
.head{font-weight:var(--font-semibold)}
.say{align-self:flex-end;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-1) var(--size-4-2)}
pre{margin:0;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-2);font-family:var(--font-monospace);font-size:var(--font-ui-smaller);white-space:pre-wrap}
.link{color:var(--text-accent);text-decoration:underline}
.box{width:14px;height:14px;border-radius:var(--radius-s);background:var(--interactive-accent)}
.frame{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.url{background:var(--background-secondary);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
/* The accent step: new. These are the colours the demo itself picks. */
.violet{--a:262,60%,55%}.teal{--a:175,70%,32%}.orange{--a:28,85%,45%}
.violet,.teal,.orange{--interactive-accent:hsl(var(--a));--text-accent:hsl(var(--a));--color-accent:hsl(var(--a));--checkbox-color:hsl(var(--a))}
.violet .mod-cta,.teal .mod-cta,.orange .mod-cta{background:hsl(var(--a))}
.box.off{background:transparent;border:1px solid var(--checkbox-border-color);box-sizing:border-box}
.wrapline .grow{white-space:normal}
.ring{border-left:3px solid var(--interactive-accent)}
</style>
<div class="d orange"><div class="w"><div class="rail"><b>Vault</b><div>Daily note</div><div>Habits</div></div><div class="body"><div class="head">Daily note</div><div class="hel-card is-compact "><div class="hel-card-head"><div class="hel-card-title">Today</div></div><div class="hel-card-body"><div class="row"><span class="box"></span><span class="grow">Stretch</span></div><div class="row"><span class="box"></span><span class="grow">Read</span></div><div class="row"><span class="box off"></span><span class="grow">Walk</span></div></div></div><div class="row muted"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg><span class="grow">Clicking the widget opens the tracker</span></div></div><div class="side"><div class="hel-card is-compact ring"><div class="hel-card-head"><div class="hel-card-title">Today</div></div><div class="hel-card-body">2 of 3 done</div></div><div class="muted">Side panel, Small</div></div></div><div class="foot"><span>A widget, made by asking</span><span><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/></svg></span></div></div>
```

```mockup
title: widget: narrow
width: 360
height: 344
<style>
.d{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary);color:var(--text-normal);font-size:var(--font-ui-medium)}
.w{display:flex;height:300px}
.rail{flex:0 0 120px;display:grid;align-content:start;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.rail b{color:var(--text-normal)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.side{flex:0 0 180px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);border-left:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.svg-icon{width:var(--icon-s);height:var(--icon-s);flex:none;vertical-align:middle}
.row{display:flex;align-items:center;gap:var(--size-4-1);min-width:0}
.grow{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.muted{color:var(--text-muted);font-size:var(--font-ui-small)}
.head{font-weight:var(--font-semibold)}
.say{align-self:flex-end;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-1) var(--size-4-2)}
pre{margin:0;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-2);font-family:var(--font-monospace);font-size:var(--font-ui-smaller);white-space:pre-wrap}
.link{color:var(--text-accent);text-decoration:underline}
.box{width:14px;height:14px;border-radius:var(--radius-s);background:var(--interactive-accent)}
.frame{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.url{background:var(--background-secondary);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
/* The accent step: new. These are the colours the demo itself picks. */
.violet{--a:262,60%,55%}.teal{--a:175,70%,32%}.orange{--a:28,85%,45%}
.violet,.teal,.orange{--interactive-accent:hsl(var(--a));--text-accent:hsl(var(--a));--color-accent:hsl(var(--a));--checkbox-color:hsl(var(--a))}
.violet .mod-cta,.teal .mod-cta,.orange .mod-cta{background:hsl(var(--a))}
.box.off{background:transparent;border:1px solid var(--checkbox-border-color);box-sizing:border-box}
.wrapline .grow{white-space:normal}
.ring{border-left:3px solid var(--interactive-accent)}
</style>
<div class="d orange wrapline"><div class="w"><div class="body"><div class="head">Daily note</div><div class="row muted"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg><span class="grow">Added a widget view to app.md</span></div></div><div class="side"><div class="hel-card is-compact ring"><div class="hel-card-head"><div class="hel-card-title">Today</div></div><div class="hel-card-body">2 of 3 done</div></div></div></div><div class="foot"><span>A widget, made by asking</span><span><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/></svg></span></div></div>
```

The side panel stays when narrow; the accent has turned orange in the tab, panel and note.

### `plugin`

```mockup
title: plugin: at video size
width: 640
height: 344
<style>
.d{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary);color:var(--text-normal);font-size:var(--font-ui-medium)}
.w{display:flex;height:300px}
.rail{flex:0 0 120px;display:grid;align-content:start;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.rail b{color:var(--text-normal)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.side{flex:0 0 180px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);border-left:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.svg-icon{width:var(--icon-s);height:var(--icon-s);flex:none;vertical-align:middle}
.row{display:flex;align-items:center;gap:var(--size-4-1);min-width:0}
.grow{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.muted{color:var(--text-muted);font-size:var(--font-ui-small)}
.head{font-weight:var(--font-semibold)}
.say{align-self:flex-end;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-1) var(--size-4-2)}
pre{margin:0;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-2);font-family:var(--font-monospace);font-size:var(--font-ui-smaller);white-space:pre-wrap}
.link{color:var(--text-accent);text-decoration:underline}
.box{width:14px;height:14px;border-radius:var(--radius-s);background:var(--interactive-accent)}
.frame{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.url{background:var(--background-secondary);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
/* The accent step: new. These are the colours the demo itself picks. */
.violet{--a:262,60%,55%}.teal{--a:175,70%,32%}.orange{--a:28,85%,45%}
.violet,.teal,.orange{--interactive-accent:hsl(var(--a));--text-accent:hsl(var(--a));--color-accent:hsl(var(--a));--checkbox-color:hsl(var(--a))}
.violet .mod-cta,.teal .mod-cta,.orange .mod-cta{background:hsl(var(--a))}
.box.off{background:transparent;border:1px solid var(--checkbox-border-color);box-sizing:border-box}
.wrapline .grow{white-space:normal}
.ring{border-left:3px solid var(--interactive-accent)}
</style>
<div class="d "><div class="w"><div class="rail"><b>Vault</b><div>Trip</div><div>Recipes</div><div>Garden</div></div><div class="body"><div class="say">Add a button that counts the words in this folder</div><div class="row muted"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M9 13v2M15 13v2"/></svg><span class="grow">Side panel picked</span></div><pre>this.registerView("word-count", (leaf) =&gt;
  new CountView(leaf));</pre><div class="row muted"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg><span class="grow">Plugin reloaded</span></div></div><div class="side"><div class="head">Word count</div><div class="row"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M9 13h6M9 17h6"/></svg><span class="grow">Trip</span><span class="hel-badge">120</span></div><div class="row"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M9 13h6M9 17h6"/></svg><span class="grow">Recipes</span><span class="hel-badge">340</span></div><div class="row"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M9 13h6M9 17h6"/></svg><span class="grow">Garden</span><span class="hel-badge">85</span></div><button class="hel-button mod-cta">Count again</button></div></div><div class="foot"><span>Your workspace, your tools</span><span><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/></svg></span></div></div>
```

```mockup
title: plugin: narrow
width: 360
height: 344
<style>
.d{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary);color:var(--text-normal);font-size:var(--font-ui-medium)}
.w{display:flex;height:300px}
.rail{flex:0 0 120px;display:grid;align-content:start;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.rail b{color:var(--text-normal)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.side{flex:0 0 180px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);border-left:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.svg-icon{width:var(--icon-s);height:var(--icon-s);flex:none;vertical-align:middle}
.row{display:flex;align-items:center;gap:var(--size-4-1);min-width:0}
.grow{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.muted{color:var(--text-muted);font-size:var(--font-ui-small)}
.head{font-weight:var(--font-semibold)}
.say{align-self:flex-end;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-1) var(--size-4-2)}
pre{margin:0;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-2);font-family:var(--font-monospace);font-size:var(--font-ui-smaller);white-space:pre-wrap}
.link{color:var(--text-accent);text-decoration:underline}
.box{width:14px;height:14px;border-radius:var(--radius-s);background:var(--interactive-accent)}
.frame{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.url{background:var(--background-secondary);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
/* The accent step: new. These are the colours the demo itself picks. */
.violet{--a:262,60%,55%}.teal{--a:175,70%,32%}.orange{--a:28,85%,45%}
.violet,.teal,.orange{--interactive-accent:hsl(var(--a));--text-accent:hsl(var(--a));--color-accent:hsl(var(--a));--checkbox-color:hsl(var(--a))}
.violet .mod-cta,.teal .mod-cta,.orange .mod-cta{background:hsl(var(--a))}
.box.off{background:transparent;border:1px solid var(--checkbox-border-color);box-sizing:border-box}
.wrapline .grow{white-space:normal}
.ring{border-left:3px solid var(--interactive-accent)}
</style>
<div class="d wrapline"><div class="w"><div class="body"><div class="row muted"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg><span class="grow">Plugin reloaded</span></div></div><div class="side"><div class="head">Word count</div><div class="row"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M9 13h6M9 17h6"/></svg><span class="grow">Trip</span><span class="hel-badge">120</span></div><div class="row"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M9 13h6M9 17h6"/></svg><span class="grow">Recipes</span><span class="hel-badge">340</span></div><div class="row"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M9 13h6M9 17h6"/></svg><span class="grow">Garden</span><span class="hel-badge">85</span></div><button class="hel-button mod-cta">Count again</button></div></div><div class="foot"><span>Your workspace, your tools</span><span><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/></svg></span></div></div>
```

The panel opens beside the chat with no restart.

### `webapp`

```mockup
title: webapp: at video size
width: 640
height: 344
<style>
.d{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary);color:var(--text-normal);font-size:var(--font-ui-medium)}
.w{display:flex;height:300px}
.rail{flex:0 0 120px;display:grid;align-content:start;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.rail b{color:var(--text-normal)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.side{flex:0 0 180px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);border-left:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.svg-icon{width:var(--icon-s);height:var(--icon-s);flex:none;vertical-align:middle}
.row{display:flex;align-items:center;gap:var(--size-4-1);min-width:0}
.grow{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.muted{color:var(--text-muted);font-size:var(--font-ui-small)}
.head{font-weight:var(--font-semibold)}
.say{align-self:flex-end;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-1) var(--size-4-2)}
pre{margin:0;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-2);font-family:var(--font-monospace);font-size:var(--font-ui-smaller);white-space:pre-wrap}
.link{color:var(--text-accent);text-decoration:underline}
.box{width:14px;height:14px;border-radius:var(--radius-s);background:var(--interactive-accent)}
.frame{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.url{background:var(--background-secondary);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
/* The accent step: new. These are the colours the demo itself picks. */
.violet{--a:262,60%,55%}.teal{--a:175,70%,32%}.orange{--a:28,85%,45%}
.violet,.teal,.orange{--interactive-accent:hsl(var(--a));--text-accent:hsl(var(--a));--color-accent:hsl(var(--a));--checkbox-color:hsl(var(--a))}
.violet .mod-cta,.teal .mod-cta,.orange .mod-cta{background:hsl(var(--a))}
.box.off{background:transparent;border:1px solid var(--checkbox-border-color);box-sizing:border-box}
.wrapline .grow{white-space:normal}
.ring{border-left:3px solid var(--interactive-accent)}
</style>
<div class="d "><div class="w"><div class="rail"><b>Apps</b><div>Seed Swap</div></div><div class="body"><div class="row muted"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg><span class="grow">npm run build:web finished</span></div><div style="display:flex;gap:var(--size-4-3)"><div class="teal" style="flex:1"><div class="hel-card is-compact "><div class="hel-card-head"><div class="hel-card-title">Tab: Seed Swap</div></div><div class="hel-card-body"><div class="head">Saturday Seed Swap</div><div>Bring seeds, take seeds.</div><div><button class="hel-button mod-cta">Schedule</button></div></div></div></div><div style="flex:1"><div class="frame"><div class="url">seed-swap.example</div><div class="body" style="padding:var(--size-4-2)"><div class="head">Saturday Seed Swap</div><div>Bring seeds, take seeds.</div><div><button class="hel-button ">Schedule</button></div></div></div></div></div></div></div><div class="foot"><span>Build it here, put it on the web</span><span><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/></svg></span></div></div>
```

```mockup
title: webapp: narrow
width: 360
height: 344
<style>
.d{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary);color:var(--text-normal);font-size:var(--font-ui-medium)}
.w{display:flex;height:300px}
.rail{flex:0 0 120px;display:grid;align-content:start;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.rail b{color:var(--text-normal)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.side{flex:0 0 180px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);border-left:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.svg-icon{width:var(--icon-s);height:var(--icon-s);flex:none;vertical-align:middle}
.row{display:flex;align-items:center;gap:var(--size-4-1);min-width:0}
.grow{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.muted{color:var(--text-muted);font-size:var(--font-ui-small)}
.head{font-weight:var(--font-semibold)}
.say{align-self:flex-end;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-1) var(--size-4-2)}
pre{margin:0;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-2);font-family:var(--font-monospace);font-size:var(--font-ui-smaller);white-space:pre-wrap}
.link{color:var(--text-accent);text-decoration:underline}
.box{width:14px;height:14px;border-radius:var(--radius-s);background:var(--interactive-accent)}
.frame{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.url{background:var(--background-secondary);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
/* The accent step: new. These are the colours the demo itself picks. */
.violet{--a:262,60%,55%}.teal{--a:175,70%,32%}.orange{--a:28,85%,45%}
.violet,.teal,.orange{--interactive-accent:hsl(var(--a));--text-accent:hsl(var(--a));--color-accent:hsl(var(--a));--checkbox-color:hsl(var(--a))}
.violet .mod-cta,.teal .mod-cta,.orange .mod-cta{background:hsl(var(--a))}
.box.off{background:transparent;border:1px solid var(--checkbox-border-color);box-sizing:border-box}
.wrapline .grow{white-space:normal}
.ring{border-left:3px solid var(--interactive-accent)}
</style>
<div class="d "><div class="w"><div class="body"><div class="row muted"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg><span class="grow">npm run build:web finished</span></div><div class="frame"><div class="url">seed-swap.example</div><div class="body" style="padding:var(--size-4-2)"><div class="head">Saturday Seed Swap</div><div>Bring seeds, take seeds.</div><div><button class="hel-button ">Schedule</button></div></div></div></div></div><div class="foot"><span>Build it here, put it on the web</span><span><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/></svg></span></div></div>
```

Only the tab turns teal. The exported page keeps its own look. Narrow shows the browser frame alone.

### `reactive`

```mockup
title: reactive: at video size
width: 640
height: 344
<style>
.d{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary);color:var(--text-normal);font-size:var(--font-ui-medium)}
.w{display:flex;height:300px}
.rail{flex:0 0 120px;display:grid;align-content:start;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.rail b{color:var(--text-normal)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.side{flex:0 0 180px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);border-left:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.svg-icon{width:var(--icon-s);height:var(--icon-s);flex:none;vertical-align:middle}
.row{display:flex;align-items:center;gap:var(--size-4-1);min-width:0}
.grow{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.muted{color:var(--text-muted);font-size:var(--font-ui-small)}
.head{font-weight:var(--font-semibold)}
.say{align-self:flex-end;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-1) var(--size-4-2)}
pre{margin:0;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-2);font-family:var(--font-monospace);font-size:var(--font-ui-smaller);white-space:pre-wrap}
.link{color:var(--text-accent);text-decoration:underline}
.box{width:14px;height:14px;border-radius:var(--radius-s);background:var(--interactive-accent)}
.frame{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.url{background:var(--background-secondary);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
/* The accent step: new. These are the colours the demo itself picks. */
.violet{--a:262,60%,55%}.teal{--a:175,70%,32%}.orange{--a:28,85%,45%}
.violet,.teal,.orange{--interactive-accent:hsl(var(--a));--text-accent:hsl(var(--a));--color-accent:hsl(var(--a));--checkbox-color:hsl(var(--a))}
.violet .mod-cta,.teal .mod-cta,.orange .mod-cta{background:hsl(var(--a))}
.box.off{background:transparent;border:1px solid var(--checkbox-border-color);box-sizing:border-box}
.wrapline .grow{white-space:normal}
.ring{border-left:3px solid var(--interactive-accent)}
</style>
<div class="d"><div class="w"><div class="body"><div class="head">Reading tracker</div><div class="hel-toolbar"><button class="hel-button">All</button><button class="hel-button">Reading</button><button class="hel-button">Done</button></div><table class="hel-table" style="width:100%"><tr><th>Title</th><th>Author</th><th>Status</th></tr><tr><td>The Quiet Orchard</td><td>R. Vale</td><td>Reading</td></tr><tr><td>A Year of Small Boats</td><td>I. Moor</td><td>Next</td></tr><tr><td>Field Notes on Moss</td><td>T. Fern</td><td>Done</td></tr></table></div></div></div>
```

```mockup
title: reactive: narrow
width: 360
height: 344
<style>
.d{border:1px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden;background:var(--background-primary);color:var(--text-normal);font-size:var(--font-ui-medium)}
.w{display:flex;height:300px}
.rail{flex:0 0 120px;display:grid;align-content:start;gap:var(--size-2-3);padding:var(--size-4-2);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.rail b{color:var(--text-normal)}
.body{flex:1;min-width:0;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);overflow:hidden}
.side{flex:0 0 180px;display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-2);border-left:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--background-modifier-border);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
.svg-icon{width:var(--icon-s);height:var(--icon-s);flex:none;vertical-align:middle}
.row{display:flex;align-items:center;gap:var(--size-4-1);min-width:0}
.grow{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.muted{color:var(--text-muted);font-size:var(--font-ui-small)}
.head{font-weight:var(--font-semibold)}
.say{align-self:flex-end;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-1) var(--size-4-2)}
pre{margin:0;background:var(--background-secondary);border-radius:var(--radius-m);padding:var(--size-4-2);font-family:var(--font-monospace);font-size:var(--font-ui-smaller);white-space:pre-wrap}
.link{color:var(--text-accent);text-decoration:underline}
.box{width:14px;height:14px;border-radius:var(--radius-s);background:var(--interactive-accent)}
.frame{border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);overflow:hidden}
.url{background:var(--background-secondary);padding:var(--size-2-2) var(--size-4-2);color:var(--text-muted);font-size:var(--font-ui-smaller)}
/* The accent step: new. These are the colours the demo itself picks. */
.violet{--a:262,60%,55%}.teal{--a:175,70%,32%}.orange{--a:28,85%,45%}
.violet,.teal,.orange{--interactive-accent:hsl(var(--a));--text-accent:hsl(var(--a));--color-accent:hsl(var(--a));--checkbox-color:hsl(var(--a))}
.violet .mod-cta,.teal .mod-cta,.orange .mod-cta{background:hsl(var(--a))}
.box.off{background:transparent;border:1px solid var(--checkbox-border-color);box-sizing:border-box}
.wrapline .grow{white-space:normal}
.ring{border-left:3px solid var(--interactive-accent)}
</style>
<div class="d" style="max-width:300px"><div class="w"><div class="body"><div class="row"><span class="grow head">Books</span><button class="clickable-icon" aria-label="Filter"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M7 12h10M10 18h4"/></svg></button></div><div class="row"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M9 13h6M9 17h6"/></svg><span class="grow">The Quiet Orchard</span><span class="hel-badge">Reading</span></div><div class="row"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M9 13h6M9 17h6"/></svg><span class="grow">A Year of Small Boats</span><span class="hel-badge">Next</span></div><div class="row"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M9 13h6M9 17h6"/></svg><span class="grow">Field Notes on Moss</span><span class="hel-badge">Done</span></div></div></div></div>
```

Wide: a tab with a table. Narrow (300px side panel): a list, filters behind one icon. The recording also shows the app embedded in a note. This is a sketch of the real app, not of the demo player.

## Tasks

| Ticket | Task | Needs first |
|---|---|---|
| HELENITEEX-76 | `theme`, plus the accent step, `--publish` to MP4, `encode.mjs` | nothing |
| HELENITEEX-77 | `widget`, with side panel and widget kinds | 76 |
| HELENITEEX-80 | `plugin`, reusing the side panel | 77 |
| HELENITEEX-81 | `webapp`, with site and browser kinds | 76 |
| HELENITEEX-78 | `reactive`, scripted recording of the real app | 76 |
| HELENITEEX-79 | Rule so a ticket never dead-ends | nothing |
