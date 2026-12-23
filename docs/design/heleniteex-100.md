# A drawer for the design system

A side drawer, `ui.drawer`, that shows one thing beside the page it was opened from. **Approve how it looks and behaves, or say what to change.**

## Why

You approved a drawer for clicked names in Lorebook. Helenite has no such part, and apps may not draw their own. Lorebook's half waits until this one is released.

## What changes

**In a wide pane** the page makes room and stays usable. Clicking the page does not close the drawer.

```mockup
title: Wide pane: click other names, then close it
width: 1000
height: 380
<style>
/* NEW: the part */
.hel-drawer{position:fixed;inset:0 0 0 auto;z-index:var(--layer-sidedock);box-sizing:border-box;width:var(--hel-drawer-width,400px);display:flex;flex-direction:column;background:var(--background-primary);color:var(--text-normal);border-left:1px solid var(--background-modifier-border);outline:none}
.hel-drawer.go{animation:hel-drawer-in .2s ease-out}
.hel-drawer[data-layout="cover"]{width:100%;border-left:0}
.hel-drawer-head{flex:none;display:flex;align-items:flex-start;gap:var(--size-4-1);padding:var(--size-4-3) var(--size-4-3) var(--size-4-2) var(--size-4-4)}
.hel-drawer-head>:first-child{flex:1;min-width:0;margin:0;font-size:var(--font-ui-large);font-weight:var(--font-semibold);line-height:var(--line-height-tight);overflow-wrap:anywhere}
.hel-drawer-body{flex:1;min-height:0;overflow:auto;padding:var(--size-4-1) var(--size-4-4) var(--size-4-4)}
@keyframes hel-drawer-in{from{transform:translateX(100%)}}
@media (prefers-reduced-motion:reduce){.hel-drawer.go{animation:none}}
/* The sample page */
.sub{color:var(--text-muted);font-size:var(--font-ui-small);margin-bottom:var(--size-4-3)}
.hel-drawer p{margin:0 0 var(--size-4-2)}
tr.on td{background:var(--background-modifier-hover)}
table{width:100%}
</style>
<div id="pg"><div class="hel-segmented" role="group" aria-label="Show" style="margin-bottom:var(--size-4-3)"><button class="hel-segment" aria-pressed="true">People</button><button class="hel-segment" aria-pressed="false">Places</button></div><table class="hel-table"><thead><tr><th>Name</th><th>Chapters</th></tr></thead><tbody><tr class="hel-table-row" data-id="mara"><td><button type="button" class="hel-button is-link" data-id="mara">Mara Voss</button></td><td>1, 2, 4</td></tr><tr class="hel-table-row" data-id="tob"><td><button type="button" class="hel-button is-link" data-id="tob">Tobias Lind</button></td><td>2, 3</td></tr><tr class="hel-table-row" data-id="har"><td><button type="button" class="hel-button is-link" data-id="har">Harbourmaster</button></td><td>1, 3, 5</td></tr><tr class="hel-table-row" data-id="nob"><td><button type="button" class="hel-button is-link" data-id="nob">The stranger</button></td><td>5</td></tr></tbody></table></div>
<aside class="hel-drawer" id="dr" role="dialog" tabindex="-1" data-layout="beside"><div class="hel-drawer-head"><div id="nm"></div><button type="button" id="full" class="hel-button clickable-icon is-icon" aria-label="Open the full page" title="Open the full page"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10M7 17 17 7"/></svg></button><button type="button" id="shut" class="hel-button clickable-icon is-icon" aria-label="Close" title="Close"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div><div class="hel-drawer-body" id="bd"></div></aside>
<script>
const names={"mara": "Mara Voss", "tob": "Tobias Lind", "har": "Harbourmaster Ottoline Featherstonehaugh-Brandt of the Outer Moorings", "nob": "The stranger"};
const facts=["Keeps the tide book for the north quay.","Has crossed the strait in fog eleven times.","Does not trust the new charts.","Lost a boat, the Petrel, in the spring storm.","Pays her crew before herself.","Knows which lamps on the point are dark, and why.","Was offered the harbour office and turned it down.","Carries a brass whistle from her first ship.","Owes the chandler for two coils of rope.","Reads the weather from the gulls on the breakwater."];
const wide=true;
function show(id){const on=!!id;if(!on)dr.classList.add("go");dr.hidden=!on;document.documentElement.style.paddingRight=on&&wide?"400px":"";pg.inert=on&&!wide;
for(const r of document.querySelectorAll("tr[data-id]"))r.classList.toggle("on",r.dataset.id===id);if(!on)return;
nm.textContent=names[id];dr.setAttribute("aria-label",names[id]);
bd.innerHTML=id==="nob"?'<div class="hel-empty">Nothing is known about this yet</div>':'<div class="sub">Seen in 3 chapters</div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Known so far</div></div><div class="hel-card-body">'+facts.map((f,i)=>"<p>"+f+"</p>").join("")+"</div></div>";bd.scrollTop=0;dr.focus({preventScroll:true})}
for(const b of document.querySelectorAll("button[data-id]"))b.addEventListener("click",()=>show(b.dataset.id));
shut.addEventListener("click",()=>show(null));dr.addEventListener("keydown",e=>{if(e.key==="Escape")show(null)});
show("mara");
</script>
```

Click Mara, Tobias, then the harbourmaster: the drawer changes without sliding again, and its header stays while the text scrolls. Close it with × or Escape and the page takes its room back; open a name again to see it slide in.

**In a pane under 760 px** it covers the page, which cannot be reached until it closes.

```mockup
title: Narrow pane, long name: close it, then open another
width: 380
height: 560
<style>
/* NEW: the part */
.hel-drawer{position:fixed;inset:0 0 0 auto;z-index:var(--layer-sidedock);box-sizing:border-box;width:var(--hel-drawer-width,400px);display:flex;flex-direction:column;background:var(--background-primary);color:var(--text-normal);border-left:1px solid var(--background-modifier-border);outline:none}
.hel-drawer.go{animation:hel-drawer-in .2s ease-out}
.hel-drawer[data-layout="cover"]{width:100%;border-left:0}
.hel-drawer-head{flex:none;display:flex;align-items:flex-start;gap:var(--size-4-1);padding:var(--size-4-3) var(--size-4-3) var(--size-4-2) var(--size-4-4)}
.hel-drawer-head>:first-child{flex:1;min-width:0;margin:0;font-size:var(--font-ui-large);font-weight:var(--font-semibold);line-height:var(--line-height-tight);overflow-wrap:anywhere}
.hel-drawer-body{flex:1;min-height:0;overflow:auto;padding:var(--size-4-1) var(--size-4-4) var(--size-4-4)}
@keyframes hel-drawer-in{from{transform:translateX(100%)}}
@media (prefers-reduced-motion:reduce){.hel-drawer.go{animation:none}}
/* The sample page */
.sub{color:var(--text-muted);font-size:var(--font-ui-small);margin-bottom:var(--size-4-3)}
.hel-drawer p{margin:0 0 var(--size-4-2)}
tr.on td{background:var(--background-modifier-hover)}
table{width:100%}
</style>
<div id="pg"><div class="hel-segmented" role="group" aria-label="Show" style="margin-bottom:var(--size-4-3)"><button class="hel-segment" aria-pressed="true">People</button><button class="hel-segment" aria-pressed="false">Places</button></div><table class="hel-table"><thead><tr><th>Name</th><th>Chapters</th></tr></thead><tbody><tr class="hel-table-row" data-id="mara"><td><button type="button" class="hel-button is-link" data-id="mara">Mara Voss</button></td><td>1, 2, 4</td></tr><tr class="hel-table-row" data-id="tob"><td><button type="button" class="hel-button is-link" data-id="tob">Tobias Lind</button></td><td>2, 3</td></tr><tr class="hel-table-row" data-id="har"><td><button type="button" class="hel-button is-link" data-id="har">Harbourmaster</button></td><td>1, 3, 5</td></tr><tr class="hel-table-row" data-id="nob"><td><button type="button" class="hel-button is-link" data-id="nob">The stranger</button></td><td>5</td></tr></tbody></table></div>
<aside class="hel-drawer" id="dr" role="dialog" tabindex="-1" data-layout="cover"><div class="hel-drawer-head"><div id="nm"></div><button type="button" id="full" class="hel-button clickable-icon is-icon" aria-label="Open the full page" title="Open the full page"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10M7 17 17 7"/></svg></button><button type="button" id="shut" class="hel-button clickable-icon is-icon" aria-label="Close" title="Close"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div><div class="hel-drawer-body" id="bd"></div></aside>
<script>
const names={"mara": "Mara Voss", "tob": "Tobias Lind", "har": "Harbourmaster Ottoline Featherstonehaugh-Brandt of the Outer Moorings", "nob": "The stranger"};
const facts=["Keeps the tide book for the north quay.","Has crossed the strait in fog eleven times.","Does not trust the new charts.","Lost a boat, the Petrel, in the spring storm.","Pays her crew before herself.","Knows which lamps on the point are dark, and why.","Was offered the harbour office and turned it down.","Carries a brass whistle from her first ship.","Owes the chandler for two coils of rope.","Reads the weather from the gulls on the breakwater."];
const wide=false;
function show(id){const on=!!id;if(!on)dr.classList.add("go");dr.hidden=!on;document.documentElement.style.paddingRight=on&&wide?"400px":"";pg.inert=on&&!wide;
for(const r of document.querySelectorAll("tr[data-id]"))r.classList.toggle("on",r.dataset.id===id);if(!on)return;
nm.textContent=names[id];dr.setAttribute("aria-label",names[id]);
bd.innerHTML=id==="nob"?'<div class="hel-empty">Nothing is known about this yet</div>':'<div class="sub">Seen in 3 chapters</div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Known so far</div></div><div class="hel-card-body">'+facts.map((f,i)=>"<p>"+f+"</p>").join("")+"</div></div>";bd.scrollTop=0;dr.focus({preventScroll:true})}
for(const b of document.querySelectorAll("button[data-id]"))b.addEventListener("click",()=>show(b.dataset.id));
shut.addEventListener("click",()=>show(null));dr.addEventListener("keydown",e=>{if(e.key==="Escape")show(null)});
show("har");
</script>
```

The long name wraps and pushes nothing off the edge; the buttons stay on its first line.

**With almost nothing in it** it is still full height, so its edge does not jump from one name to the next.

```mockup
title: Almost empty
width: 1000
height: 300
<style>
/* NEW: the part */
.hel-drawer{position:fixed;inset:0 0 0 auto;z-index:var(--layer-sidedock);box-sizing:border-box;width:var(--hel-drawer-width,400px);display:flex;flex-direction:column;background:var(--background-primary);color:var(--text-normal);border-left:1px solid var(--background-modifier-border);outline:none}
.hel-drawer.go{animation:hel-drawer-in .2s ease-out}
.hel-drawer[data-layout="cover"]{width:100%;border-left:0}
.hel-drawer-head{flex:none;display:flex;align-items:flex-start;gap:var(--size-4-1);padding:var(--size-4-3) var(--size-4-3) var(--size-4-2) var(--size-4-4)}
.hel-drawer-head>:first-child{flex:1;min-width:0;margin:0;font-size:var(--font-ui-large);font-weight:var(--font-semibold);line-height:var(--line-height-tight);overflow-wrap:anywhere}
.hel-drawer-body{flex:1;min-height:0;overflow:auto;padding:var(--size-4-1) var(--size-4-4) var(--size-4-4)}
@keyframes hel-drawer-in{from{transform:translateX(100%)}}
@media (prefers-reduced-motion:reduce){.hel-drawer.go{animation:none}}
/* The sample page */
.sub{color:var(--text-muted);font-size:var(--font-ui-small);margin-bottom:var(--size-4-3)}
.hel-drawer p{margin:0 0 var(--size-4-2)}
tr.on td{background:var(--background-modifier-hover)}
table{width:100%}
</style>
<div id="pg"><div class="hel-segmented" role="group" aria-label="Show" style="margin-bottom:var(--size-4-3)"><button class="hel-segment" aria-pressed="true">People</button><button class="hel-segment" aria-pressed="false">Places</button></div><table class="hel-table"><thead><tr><th>Name</th><th>Chapters</th></tr></thead><tbody><tr class="hel-table-row" data-id="mara"><td><button type="button" class="hel-button is-link" data-id="mara">Mara Voss</button></td><td>1, 2, 4</td></tr><tr class="hel-table-row" data-id="tob"><td><button type="button" class="hel-button is-link" data-id="tob">Tobias Lind</button></td><td>2, 3</td></tr><tr class="hel-table-row" data-id="har"><td><button type="button" class="hel-button is-link" data-id="har">Harbourmaster</button></td><td>1, 3, 5</td></tr><tr class="hel-table-row" data-id="nob"><td><button type="button" class="hel-button is-link" data-id="nob">The stranger</button></td><td>5</td></tr></tbody></table></div>
<aside class="hel-drawer" id="dr" role="dialog" tabindex="-1" data-layout="beside"><div class="hel-drawer-head"><div id="nm"></div><button type="button" id="full" class="hel-button clickable-icon is-icon" aria-label="Open the full page" title="Open the full page"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10M7 17 17 7"/></svg></button><button type="button" id="shut" class="hel-button clickable-icon is-icon" aria-label="Close" title="Close"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div><div class="hel-drawer-body" id="bd"></div></aside>
<script>
const names={"mara": "Mara Voss", "tob": "Tobias Lind", "har": "Harbourmaster Ottoline Featherstonehaugh-Brandt of the Outer Moorings", "nob": "The stranger"};
const facts=["Keeps the tide book for the north quay.","Has crossed the strait in fog eleven times.","Does not trust the new charts.","Lost a boat, the Petrel, in the spring storm.","Pays her crew before herself.","Knows which lamps on the point are dark, and why.","Was offered the harbour office and turned it down.","Carries a brass whistle from her first ship.","Owes the chandler for two coils of rope.","Reads the weather from the gulls on the breakwater."];
const wide=true;
function show(id){const on=!!id;if(!on)dr.classList.add("go");dr.hidden=!on;document.documentElement.style.paddingRight=on&&wide?"400px":"";pg.inert=on&&!wide;
for(const r of document.querySelectorAll("tr[data-id]"))r.classList.toggle("on",r.dataset.id===id);if(!on)return;
nm.textContent=names[id];dr.setAttribute("aria-label",names[id]);
bd.innerHTML=id==="nob"?'<div class="hel-empty">Nothing is known about this yet</div>':'<div class="sub">Seen in 3 chapters</div><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Known so far</div></div><div class="hel-card-body">'+facts.map((f,i)=>"<p>"+f+"</p>").join("")+"</div></div>";bd.scrollTop=0;dr.focus({preventScroll:true})}
for(const b of document.querySelectorAll("button[data-id]"))b.addEventListener("click",()=>show(b.dataset.id));
shut.addEventListener("click",()=>show(null));dr.addEventListener("keydown",e=>{if(e.key==="Escape")show(null)});
show("nob");
</script>
```

## Decisions

Those marked "ticket" follow what you approved for Lorebook. The rest are my picks.

| Decision | Pick | Instead of |
|---|---|---|
| Placement | Right edge, full height, one line at its left. No shadow: it sits beside the page, not over it | A floating card |
| Width | 400 px, set by the app, not resizable (ticket) | Dragging its edge |
| Narrow | Under 760 px of pane it covers everything (ticket) | A thin strip of page left in view |
| Crossing 760 px | Switches live and keeps the text, scroll and focus (ticket). When widening it switches back at 776, so a scrollbar cannot make it flicker | Exactly 760 both ways |
| Header | The title on as many lines as it needs, then icon-only buttons with tooltips, × last | One line, cut off |
| Header line | None between header and content | A divider |
| Empty | The app says what is missing. A header with nothing in it is not drawn | A built-in message |
| Closing | × and Escape. The app closes it; there is no Back button (ticket) | Clicking the page |
| Opening | Slides in once. The page makes room at once, so it is laid out only once. No slide with reduced motion | Page and drawer moving together |
| Two at once | Opening a second one replaces the first | A stack |
| In a note | The note's frame grows to show all of it, as it does for any app | A drawer cut to the height of a short page |
| In a plugin | It covers or sits beside that plugin's view only. The plugin says which view | Covering all of Helenite |

**Not doing:** a left or bottom drawer, resizing, pinning, moving Lorebook to it.

---

## For the build

### The part

`packages/ui/src/drawer.ts`, re-exported by `@helenite/ui-kit`. One function serves both, as for `masterDetail`; a kit-only part like `frameDialog` could not become `ui.drawer`.

`drawer({ label, onClose, width = 400, besideFrom = 760, page? })` returns `{ el, head, body, beside, destroy() }`. `beside` is a getter.

**`page` is new, and only for plugins.** A plugin's `document.body` is all of Helenite, so without it the drawer would push and block the whole window. A plugin passes `this.contentEl`; the drawer then mounts in its parent and lies over that view's area, below the view header. Vault apps leave it out. Left out where a `.workspace` exists, it throws an error that says so.

| Behaviour | How |
|---|---|
| Room at the right | App: `padding-right` on `<html>`. Body's own padding and margins stay, and a `height: 100%` chain keeps its height. Plugin: `margin-right` on `page` |
| Which layout | `watchFormat` on `<html>` (or `page`'s parent) with `{ cover: 0, beside: besideFrom }`. Neither one's `clientWidth` changes with the room, so it cannot loop. The 16 px slack is its own |
| Covering | `inert` on `page`, or on body's other children, except those already inert. `aria-modal="true"`. Tab and Shift+Tab wrap inside. If the focus was in the page, it moves to the drawer |
| Switching | Only `data-layout` (`beside`, `cover`), the room and `inert` change. The element is never moved or rebuilt, or it would lose its scroll and focus |
| Role | `role="dialog"` with `aria-label` in both layouts |
| Focus | `el` itself (`tabindex="-1"`, `preventScroll`), at once. An app that focuses something in it afterwards wins |
| Escape | `keydown` on `el`. Ignored when `defaultPrevented` or `isComposing`; else `preventDefault`, `stopPropagation`, `onClose()` |
| Layer | `--layer-sidedock`: above sticky toolbars, below popovers, menus and dialogs |
| In a note | With `data-placement="embed"`, `body` does not scroll, and `min-height` on `<html>` is kept at the height of `head` plus `body` (a `ResizeObserver`). The host reads `<html>`'s height |
| One at a time | A `WeakMap` by page. A second one destroys the first without calling its `onClose`; the first's own `destroy()` then does nothing |
| `destroy()` | Puts back the inline values it replaced, not empty strings. Safe to call twice |

**The styles ship twice.** An app's frame gets `design-system.css` from the installed Helenite, not from npm, so with the styles only there Lorebook's drawer would have none until Helenite takes a new release of this repository. `ui-kit.css`, which apps bundle, therefore carries the same rules, and a test fails when the two differ.

Classes: `hel-drawer`, `hel-drawer-head`, `hel-drawer-body`; variable `--hel-drawer-width`. The first child of the head is the title: it takes the free width and wraps.

**Parts it reuses:** `watchFormat`, and `make` from `states.ts`. The popover's `FOCUSABLE` list moves to a small shared file. Callers fill it with `ui.button` (`variant: "icon"`), `card`, `chip`, `emptyState`. **Missing today:** only the drawer.

### Files here

| File | Change |
|---|---|
| `packages/ui/src/drawer.ts`, `focusable.ts` (new), `popover.ts`, `index.ts` | The part, its types, the shared list |
| `packages/ui-kit/src/index.ts`, `README.md` | Re-export `drawer`, `DrawerOptions`, `DrawerHandle` |
| `packages/base-theme/css/06h-design-system-drawer.css` (new), `packages/ui-kit/src/ui-kit.css` | The styles, and their copy. The `06*` files are picked up by name |
| `docs/design-system/README.md`, `STYLING.md`, `docs/dev/design-system.md` | `### ui.drawer`, its classes, a row in "Which part for what" |
| `scripts/design-system-app/demos/drawer.js` (new), `frame.mjs`, `scripts/plugin-studio-docs.mjs` | A live demo after "List and item", and the `drawer` section and part |
| `packages/ui/test/drawer.test.ts`, `drawer-style.test.ts` (new), a line in `packages/ui-kit/test` | Tests |

Then run `scripts/plugin-studio-docs.mjs` (this fills the design check's class list) and `scripts/design-system-app.mjs`, and commit what they generate.

### The other project

`ui.drawer` in plugins also needs **`helenite`**: the export in `packages/obsidian-api/src/helenite-module.ts`, a gallery section, and `packages/types/helenite.d.ts` generated from it. **This repository's half is first**, since that one takes the part from it. File it there when this merges. It does not hold up the npm release or Lorebook. Until it lands, the docs say which Helenite version `ui.drawer` needs.

### Steps

1. The part, its styles and tests.
2. Docs, demo, generated files.
3. Look at it in a test copy.
4. Merge. CI releases every merge to `main` to npm by itself; there is no version to set.
5. Wait for `npm view @helenite/ui-kit version` to change, install that version in an empty folder and import `drawer`. Put the number in the closing summary.
6. File the `helenite` half.

### Check

- **Tests:** 759, 760 and 1200 px at opening; crossing down at 759 and up at 776, with content, scroll and focus kept; Escape used and not used; Tab and Shift+Tab at both ends; an element that was `inert` before stays so; `destroy()` puts back an existing `padding-right`; two in a row, destroyed in either order; `page`, and the error without it.
- **By eye** at 1200 and 380 px, light and dark: a two-line title, a long body, an almost empty one. The styles come from `ui-kit.css` alone in one of these. Then a side panel, a note with a short page and one with a long page, an app with `html`, `body` and root at `height: 100%`, and dragging across 760 px.
- `pnpm typecheck`, `pnpm test`, `pnpm check:size`, and `design-check` on an app that uses it.
