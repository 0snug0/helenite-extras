# Lorebook: check the wider detail drawer once it is live

This ticket builds nothing new. It tries the draggable drawer in Lorebook with a real mouse and fixes what is off. Please approve that plan.

## Why

"I want to be able to drag and resize this drawer to make it wider." You asked for this before, and it was merged into MEDIA-149 (titled for the cover cards), where you approved the drawing. It is built, but it goes live only when MEDIA-158 does. MEDIA-149 tried the arrow keys in Lorebook, not a mouse drag or a double-click.

## What it must do

```mockup
title: Story page, normal width (try it: drag the drawer's left edge)
width: 640
height: 420
<style>
.pane{position:relative;height:560px;overflow:hidden;border:1px solid var(--background-modifier-border)}
.hel-drawer { position: fixed; inset: 0 0 0 auto; z-index: var(--layer-sidedock, 10); box-sizing: border-box; width: var(--hel-drawer-width, 400px); display: flex; flex-direction: column; background: var(--background-primary); color: var(--text-normal); border-left: 1px solid var(--background-modifier-border); outline: none; }
.hel-drawer[data-layout="cover"] { width: 100%; border-left: 0; }
.hel-drawer.is-in-view { position: absolute; bottom: auto; }
.hel-drawer-head { flex: none; display: flex; align-items: flex-start; gap: var(--size-4-1); padding: var(--size-4-3) var(--size-4-3) var(--size-4-2) var(--size-4-4); }
.hel-drawer-head:not(:has(> :not([hidden]))) { display: none; }
.hel-drawer-head > :first-child { flex: 1; min-width: 0; margin: 0; font-size: var(--font-ui-large); font-weight: var(--font-semibold); line-height: var(--line-height-tight); overflow-wrap: anywhere; }
.hel-drawer-body { flex: 1; min-height: 0; overflow: auto; padding: var(--size-4-1) var(--size-4-4) var(--size-4-4); }
.hel-drawer-body:focus-visible { outline: 2px solid var(--interactive-accent); outline-offset: -2px; }
.hel-drawer-resize { position: absolute; inset: 0 auto 0 0; z-index: 1; width: var(--size-4-2); cursor: col-resize; touch-action: none; outline: none; }
.hel-drawer-resize:is(:hover, :focus-visible, .is-dragging) { box-shadow: inset 2px 0 0 var(--interactive-accent); }
.hel-drawer.is-in-view{bottom:0}
.pic{height:120px;display:grid;place-items:center;align-content:center;border-radius:var(--radius-m);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-small)}
.acts{display:flex;gap:var(--size-4-1);margin:var(--size-4-2) 0}
.facts{display:grid;gap:var(--size-4-2)} .facts p{margin:0} .at{color:var(--text-muted)}
.about{font-size:var(--font-ui-small);margin-bottom:var(--size-4-3)} .about span{color:var(--text-muted);margin-right:var(--size-4-3)}
.pane{width:860px;zoom:.7}
.page{height:100%;margin-right:400px;box-sizing:border-box;padding:var(--size-4-4);overflow:hidden;display:flex;flex-direction:column;gap:var(--size-4-3)}
.cast{overflow:auto;border:1px solid var(--background-modifier-border);border-radius:var(--radius-m)}
.cast table{border-collapse:collapse} .cast :is(th,td){padding:0;height:30px;min-width:28px;text-align:center;border-bottom:1px solid var(--background-modifier-border);font-size:var(--font-ui-small)}
.cast :is(th,td):first-child{position:sticky;left:0;min-width:130px;text-align:left;padding-left:var(--size-4-2);background:var(--background-primary)}
.in{display:block;height:12px;margin:0 1px;border-radius:2px;background:var(--interactive-accent)}
</style>
<div class="pane" id="pane"><div class="page" id="page">
<div class="hel-tabs"><button class="hel-tab is-active">Characters</button><button class="hel-tab">Species</button><button class="hel-tab">Places</button><button class="hel-tab">Objects</button></div>
<div class="cast" id="cast"><table id="t"></table></div></div>
<aside class="hel-drawer is-in-view" id="d" data-layout="beside" role="dialog" aria-label="Beatrice"><div class="hel-drawer-resize" id="edge" role="separator" aria-orientation="vertical" tabindex="0" title="Drag to resize"></div>
<div class="hel-drawer-head"><div>Beatrice</div><button class="hel-button clickable-icon" aria-label="Open the full page" title="Open the full page"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 7h10v10M7 17 17 7"/></svg></button><button class="hel-button clickable-icon" aria-label="Close" title="Close"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>
<div class="hel-drawer-body">
<div class="pic">May spoil later chapters<button class="hel-button clickable-icon" aria-label="Show the picture" title="Show the picture"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></div>
<div class="acts"><button class="hel-button clickable-icon" aria-label="Generate a picture" title="Generate a picture"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m12 3 2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/></svg></button><button class="hel-button clickable-icon" aria-label="Find a picture online" title="Find a picture online"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20"/></svg></button><button class="hel-button clickable-icon" aria-label="Attach your own" title="Attach your own"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 15V3m-5 5 5-5 5 5M3 15v6h18v-6"/></svg></button><button class="hel-button clickable-icon" aria-label="Copy a Midjourney prompt" title="Copy a Midjourney prompt"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2"/></svg></button></div>
<div class="about"><span>Type</span>Character</div>
<div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Known as of chapter 34</div></div><div class="hel-card-body facts">
<p><span class="at">ch 1</span> Carl's ex-girlfriend, called Bea. They lived together in Seattle until a few days ago.</p>
<p><span class="at">ch 1</span> Went to the Bahamas without telling Carl that her ex was coming too.</p>
<p><span class="at">ch 1</span> Her family breeds and shows Persian cats.</p></div></div>
</div></aside></div>
<script>
const who={'Carl':()=>true,'Princess Donut':()=>true,'Krakaren Clone':n=>n>32,'Lucia Mar':n=>[14,20,31].includes(n),'Brandon':n=>[22,26,27,31].includes(n)};
const nums=Array.from({length:34},(_,i)=>i+1);
t.innerHTML='<tr><th>Chapter</th>'+nums.map(n=>'<th>'+n+'</th>').join('')+'</tr>'+Object.entries(who).map(([k,f])=>'<tr><td>'+k+'</td>'+nums.map(n=>'<td>'+(f(n)?'<span class="in"></span>':'')+'</td>').join('')+'</tr>').join('');
let w=400,from=null;
const set=x=>{const was=cast.clientWidth,left=cast.scrollLeft;w=Math.max(400,Math.min(pane.clientWidth-360,x));d.style.setProperty('--hel-drawer-width',w+'px');page.style.marginRight=w+'px';cast.scrollLeft=left+was-cast.clientWidth};
set(400);cast.scrollLeft=9999;
edge.addEventListener('pointerdown',e=>{from={x:e.clientX,w};edge.setPointerCapture(e.pointerId);edge.classList.add('is-dragging')});
edge.addEventListener('pointermove',e=>{if(from)set(from.w+(from.x-e.clientX)/.7)});
edge.addEventListener('pointerup',()=>{from=null;edge.classList.remove('is-dragging')});
edge.addEventListener('dblclick',()=>set(400));
edge.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')set(w+16);if(e.key==='ArrowRight')set(w-16)});
</script>
```

Drawn at 70% size, in a pane 860px wide. Drag the left edge of the drawer, or focus it and use the arrow keys; double-click goes back. The chapter page has the same drawer.

```mockup
title: Narrow pane: the drawer covers it, with no edge to drag
width: 380
height: 580
<style>
.pane{position:relative;height:560px;overflow:hidden;border:1px solid var(--background-modifier-border)}
.hel-drawer { position: fixed; inset: 0 0 0 auto; z-index: var(--layer-sidedock, 10); box-sizing: border-box; width: var(--hel-drawer-width, 400px); display: flex; flex-direction: column; background: var(--background-primary); color: var(--text-normal); border-left: 1px solid var(--background-modifier-border); outline: none; }
.hel-drawer[data-layout="cover"] { width: 100%; border-left: 0; }
.hel-drawer.is-in-view { position: absolute; bottom: auto; }
.hel-drawer-head { flex: none; display: flex; align-items: flex-start; gap: var(--size-4-1); padding: var(--size-4-3) var(--size-4-3) var(--size-4-2) var(--size-4-4); }
.hel-drawer-head:not(:has(> :not([hidden]))) { display: none; }
.hel-drawer-head > :first-child { flex: 1; min-width: 0; margin: 0; font-size: var(--font-ui-large); font-weight: var(--font-semibold); line-height: var(--line-height-tight); overflow-wrap: anywhere; }
.hel-drawer-body { flex: 1; min-height: 0; overflow: auto; padding: var(--size-4-1) var(--size-4-4) var(--size-4-4); }
.hel-drawer-body:focus-visible { outline: 2px solid var(--interactive-accent); outline-offset: -2px; }
.hel-drawer-resize { position: absolute; inset: 0 auto 0 0; z-index: 1; width: var(--size-4-2); cursor: col-resize; touch-action: none; outline: none; }
.hel-drawer-resize:is(:hover, :focus-visible, .is-dragging) { box-shadow: inset 2px 0 0 var(--interactive-accent); }
.hel-drawer.is-in-view{bottom:0}
.pic{height:120px;display:grid;place-items:center;align-content:center;border-radius:var(--radius-m);background:var(--background-secondary);color:var(--text-muted);font-size:var(--font-ui-small)}
.acts{display:flex;gap:var(--size-4-1);margin:var(--size-4-2) 0}
.facts{display:grid;gap:var(--size-4-2)} .facts p{margin:0} .at{color:var(--text-muted)}
.about{font-size:var(--font-ui-small);margin-bottom:var(--size-4-3)} .about span{color:var(--text-muted);margin-right:var(--size-4-3)}
</style>
<div class="pane"><aside class="hel-drawer is-in-view" id="d" data-layout="cover" role="dialog" aria-label="Beatrice">
<div class="hel-drawer-head"><div>Beatrice</div><button class="hel-button clickable-icon" aria-label="Open the full page" title="Open the full page"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 7h10v10M7 17 17 7"/></svg></button><button class="hel-button clickable-icon" aria-label="Close" title="Close"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>
<div class="hel-drawer-body">
<div class="pic">May spoil later chapters<button class="hel-button clickable-icon" aria-label="Show the picture" title="Show the picture"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></div>
<div class="acts"><button class="hel-button clickable-icon" aria-label="Generate a picture" title="Generate a picture"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m12 3 2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/></svg></button><button class="hel-button clickable-icon" aria-label="Find a picture online" title="Find a picture online"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20"/></svg></button><button class="hel-button clickable-icon" aria-label="Attach your own" title="Attach your own"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 15V3m-5 5 5-5 5 5M3 15v6h18v-6"/></svg></button><button class="hel-button clickable-icon" aria-label="Copy a Midjourney prompt" title="Copy a Midjourney prompt"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2"/></svg></button></div>
<div class="about"><span>Type</span>Character</div>
<div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Known as of chapter 34</div></div><div class="hel-card-body facts">
<p><span class="at">ch 1</span> Carl's ex-girlfriend, called Bea. They lived together in Seattle until a few days ago.</p>
<p><span class="at">ch 1</span> Went to the Bahamas without telling Carl that her ex was coming too.</p>
<p><span class="at">ch 1</span> Her family breeds and shows Persian cats.</p></div></div>
</div></aside></div>
```

In a narrow pane the drawer covers the page, as today.

## Decisions to lock

All are from the drawing you approved (`docs/design/media-149-drawer.md` in the media project), except the last, which you chose on this ticket.

| Decision | Picked |
| --- | --- |
| Placement | The drawer's own left edge, on the story and chapter pages |
| Look | No icon or text: an accent line on hover, focus and drag, with the tooltip "Drag to resize" |
| Header | Unchanged: the name first, wrapping when long, then open and close icons |
| Width | From 400px up to the pane less 360px |
| Remembered | One width for both pages |
| Cast table | The latest chapters stay in view while dragging; closing puts the table back |
| Nothing known | The same drawer and edge around "Nothing is known about this yet" |
| This ticket | Checks the result and fixes what is off |

**Parts:** `ui.drawer` with `resizable`, `ui.button`, `ui.card`, `ui.keyValue`, `ui.table`, `ui.tabs` and `ui.emptyState`. The design system lacks none: the drag edge came with HELENITEEX-107, in version 0.2.491.

## Steps

1. See whether MEDIA-158 is in the media project's `main`. If not, check the `initiative/MEDIA-158` build in a hidden test copy, and leave the live check for when it lands.
2. With a real mouse, on the story page and a chapter page: drag to both limits, double-click, close and reopen, change page, reload. Scroll the cast table while the drawer is open, then close it. Resize the pane down to narrow and back.
3. Take screenshots at normal and narrow width, light and dark, with a long name and the empty drawer. Run the design check on `Apps/Lorebook` and read its logs.
4. Fix what is off where it belongs. The drawer part is in helenite-extras (`packages/ui/src/drawer-resize.ts`) and is released first. Lorebook's use of it is in media (`src/screens/detail-drawer.jsx`, `src/ui/drawer-width.js`, `src/ui/use-table-scroll.js`), as a ticket there.

Done when each item in step 2 was seen working in the live Lorebook, or its fix is live.

## Not doing

No limit wider than the pane less 360px: the full page button covers that.
