# Widgets in the plugin and app creators

Teach both creators to offer **widgets**: small views designed size by size that open the full view on a click. Please approve the clearer questions in Plugin Studio and their animated previews.

## Why

Today one design stretches or shrinks to fit a pane. A widget is more deliberate: you choose what each size shows. No example plugin or app gets built.

## What works today, and what does not

A widget is built from things Helenite already has. Nothing new is needed in the app for these:

| You want | Vault app | Plugin |
| --- | --- | --- |
| A widget in the side panel | A second view in `app.md` (`id: widget`, `placement: [sidebar, embed]`); the full view stays first and offers "Add to side panel" | A second view type opened in the right sidebar, with a command to add it |
| A sized widget in a note | The `helenite-app <id>` fence with `view: widget`, `size:`, `height:` | A code block, with the size and options in its body |
| A "dashboard" for now | A note with several of these, stacked | The same |
| Click through | `api.workspace.openApp(<own id>, { params })` | Find or make the main-area leaf and set its state |
| Options (which team) | Fence params in a note; `api.store` for the side panel | Block body in a note; view state in the side panel |

**Needs new support in the Helenite app** (the skills will say these do not exist and must not be used):

1. A dashboard the user creates, where sized widgets are placed in a grid.
2. A way for an app or plugin to declare its widgets, sizes and options.
3. An "Add widget" list, so a user can add one without the app's own button or command.
4. A host-drawn form for a widget's options.
5. Per-widget options kept for a side-panel app view (its params are dropped after load, and `api.store` is shared by every copy).

## The widget guide the skills get

| Size | Room | Shows (your score example) |
| --- | --- | --- |
| Small | About 300 × 160 px | One thing at a glance: competition, date, status, logos, records, score, round |
| Medium | About 300 × 280 px | Small plus one breakdown: score by quarter |
| Large | The whole side panel | A condensed header, the breakdown, and tabs: each team, Stats |

Rules the guide sets:

- Each size is designed on its own. It is not the full view squeezed.
- In a side panel the widget draws the largest offered size that fits the pane's height. In a note, `size:` picks it.
- Nothing changes by interaction except tabs. A tab switch adds no Back step.
- A click anywhere else opens the full view on the same item. It works from the keyboard too.
- It has an empty state (nothing picked, with how to pick) and an error state. Long names truncate.

## See it before you pick it

Each choice gets a play button. Hover it, focus it or click it, and a small Helenite window animates exactly what that choice means. It is one shared part, so any app can reuse it.

```mockup
title: The six previews, playing
width: 720
height: 780
<style>
.pv { position: relative; display: flex; gap: 3%; aspect-ratio: 16 / 10; padding: 3%; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-m); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv i { display: block; height: 4px; border-radius: 4px; background: var(--background-modifier-border); flex: none; }
.pv-left { width: 17%; display: flex; flex-direction: column; gap: 9%; padding: 3% 2%; background: var(--background-secondary); border-radius: var(--radius-s); }
.pv-main { position: relative; flex: 1; display: flex; flex-direction: column; gap: 5%; min-width: 0; }
.pv-tabs { display: flex; gap: 3%; height: 9%; }
.pv-tabs b { width: 24%; border-radius: var(--radius-s); background: var(--background-secondary); }
.pv-lines { flex: 1; display: flex; flex-direction: column; gap: 7%; }
.pv-right { width: 0; margin-left: -3%; overflow: hidden; background: var(--background-secondary); border-radius: var(--radius-s); position: relative; }
.pv-card { position: absolute; left: 7%; right: 7%; top: 3%; display: flex; flex-direction: column; justify-content: space-evenly; gap: 3px; padding: 6%; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv-score { display: flex; justify-content: space-between; align-items: center; }
.pv-score b { width: 22%; aspect-ratio: 1; border-radius: 50%; background: var(--interactive-accent); }
.pv .pv-score i { width: 34%; height: 7px; background: var(--text-muted); }
.pv-tabrow { display: flex; gap: 6%; }
.pv .pv-tabrow i { flex: 1; }
.pv .pv-tabrow i:first-child { background: var(--interactive-accent); }
.pv-full { position: absolute; inset: 14% 0 0 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); display: flex; flex-direction: column; gap: 9%; padding: 6%; box-sizing: border-box; }
.pv .pv-full i:first-child { height: 9px; background: var(--interactive-accent); }
.pv-embed { height: 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-secondary); flex: none; }
.pv-newtab { opacity: 0; }
.pv .pv-newtab { background: var(--interactive-accent); }
.pv-cursor { position: absolute; width: 11px; height: 15px; background: var(--text-normal); clip-path: polygon(0 0, 100% 65%, 55% 68%, 35% 100%); opacity: 0; left: 62%; top: 60%; }
.pv-extra { display: flex; flex-direction: column; gap: 5px; }
.pv-extra[hidden] { display: none; }
.pv.tab .pv-full { animation: pvUp 4s ease-in-out infinite; }
.pv.tab .pv-newtab { animation: pvFade 4s ease-in-out infinite; }
.pv.sidebar .pv-right { animation: pvSlide 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.sidebar .pv-card { height: 94%; }
.pv.embed .pv-embed { animation: pvEmbed 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-right, .pv.medium .pv-right, .pv.large .pv-right { width: 30%; margin-left: 0; }
.pv.small .pv-card { --h: 24%; }
.pv.medium .pv-card { --h: 52%; }
.pv.large .pv-card { --h: 94%; }
.pv.small .pv-card, .pv.medium .pv-card, .pv.large .pv-card { animation: pvGrow 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-extra, .pv.small .pv-tabrow, .pv.medium .pv-tabrow { display: none; }
.pv.small .pv-cursor, .pv.medium .pv-cursor, .pv.large .pv-cursor { animation: pvClick 4s ease-in-out infinite; }
.pv.small .pv-full, .pv.medium .pv-full, .pv.large .pv-full { animation: pvOpen 4s ease-in-out infinite; }
@keyframes pvUp { 0%,10% { opacity: 0; transform: translateY(12%); } 30%,88% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@keyframes pvFade { 0%,10% { opacity: 0; } 25%,88% { opacity: 1; } 100% { opacity: 0; } }
@keyframes pvSlide { 0%,10% { width: 0; margin-left: -3%; } 35%,85% { width: 30%; margin-left: 0; } 100% { width: 0; margin-left: -3%; } }
@keyframes pvEmbed { 0%,10% { height: 0; opacity: 0; } 35%,85% { height: 34%; opacity: 1; } 100% { height: 0; opacity: 0; } }
@keyframes pvGrow { 0%,5% { height: 0; opacity: 0; } 25%,92% { height: var(--h); opacity: 1; } 100% { height: var(--h); opacity: 0; } }
@keyframes pvClick { 0%,28% { opacity: 0; left: 55%; top: 70%; } 36% { opacity: 1; left: 55%; top: 70%; } 50% { opacity: 1; left: 82%; top: 16%; transform: none; } 54% { transform: scale(.65); } 58%,66% { opacity: 1; left: 82%; top: 16%; transform: none; } 76%,100% { opacity: 0; left: 82%; top: 16%; } }
@keyframes pvOpen { 0%,56% { opacity: 0; transform: scale(.9); } 70%,92% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .pv * { animation: none !important; } .pv.tab .pv-full, .pv.tab .pv-newtab { opacity: 1; } .pv.sidebar .pv-right { width: 30%; margin-left: 0; } .pv.embed .pv-embed { height: 34%; opacity: 1; } .pv .pv-card { height: var(--h, 94%); } }
.row { display: flex; align-items: center; gap: var(--size-4-2); }
.row > label { flex: 1; }
</style>
<div id="g" style="display:grid;grid-template-columns:1fr 1fr;gap:var(--size-4-4)"></div>
<script>
const L = (...w) => w.map((x) => `<i style="width:${x}%"></i>`).join('');
const scene = (s) => `<div class="pv ${s}" aria-hidden="true"><div class="pv-left">${L(90,70,80,55,75)}</div><div class="pv-main"><div class="pv-tabs"><b></b><b class="pv-newtab"></b></div><div class="pv-lines">${L(60,90,80)}<div class="pv-embed"></div>${L(85,50,70)}</div><div class="pv-full">${L(45,90,80,90,60)}</div></div><div class="pv-right"><div class="pv-card"><div class="pv-score"><b></b><i></i><b></b></div><div class="pv-extra">${L(100,100,100)}</div><div class="pv-tabrow"><i></i><i></i><i></i></div><div class="pv-extra" ${s === 'large' ? '' : 'hidden'}>${L(100,80,100,70,90)}</div></div></div><span class="pv-cursor"></span></div>`;
const TEXT = { tab: ['Full tab', 'Opens as a tab, using the whole middle of the window.'], sidebar: ['Side panel', 'Slides in on the right and stays while you work.'], embed: ['Inside a note', 'Sits in a note, between your own writing.'], small: ['Small widget', 'One thing at a glance. A click opens the full view.'], medium: ['Medium widget', 'Adds one table or chart. A click opens the full view.'], large: ['Large widget', 'Fills the side panel, with tabs. A click opens the full view.'] };
g.innerHTML = Object.keys(TEXT).map((s) => `<div>${scene(s)}<strong>${TEXT[s][0]}</strong><div class="hel-field-hint">${TEXT[s][1]}</div></div>`).join('');
</script>
```

With reduced motion turned on, each shows its final picture without moving.

## Plugin Studio: Details step

"Where it shows" becomes **Where can you open it?**, and the widget question becomes **Add a widget?** with sizes named Small, Medium and Large. Hover the play buttons.

```mockup
title: Details, vault app, normal (preview open)
width: 720
height: 900
<style>
.pv { position: relative; display: flex; gap: 3%; aspect-ratio: 16 / 10; padding: 3%; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-m); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv i { display: block; height: 4px; border-radius: 4px; background: var(--background-modifier-border); flex: none; }
.pv-left { width: 17%; display: flex; flex-direction: column; gap: 9%; padding: 3% 2%; background: var(--background-secondary); border-radius: var(--radius-s); }
.pv-main { position: relative; flex: 1; display: flex; flex-direction: column; gap: 5%; min-width: 0; }
.pv-tabs { display: flex; gap: 3%; height: 9%; }
.pv-tabs b { width: 24%; border-radius: var(--radius-s); background: var(--background-secondary); }
.pv-lines { flex: 1; display: flex; flex-direction: column; gap: 7%; }
.pv-right { width: 0; margin-left: -3%; overflow: hidden; background: var(--background-secondary); border-radius: var(--radius-s); position: relative; }
.pv-card { position: absolute; left: 7%; right: 7%; top: 3%; display: flex; flex-direction: column; justify-content: space-evenly; gap: 3px; padding: 6%; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv-score { display: flex; justify-content: space-between; align-items: center; }
.pv-score b { width: 22%; aspect-ratio: 1; border-radius: 50%; background: var(--interactive-accent); }
.pv .pv-score i { width: 34%; height: 7px; background: var(--text-muted); }
.pv-tabrow { display: flex; gap: 6%; }
.pv .pv-tabrow i { flex: 1; }
.pv .pv-tabrow i:first-child { background: var(--interactive-accent); }
.pv-full { position: absolute; inset: 14% 0 0 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); display: flex; flex-direction: column; gap: 9%; padding: 6%; box-sizing: border-box; }
.pv .pv-full i:first-child { height: 9px; background: var(--interactive-accent); }
.pv-embed { height: 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-secondary); flex: none; }
.pv-newtab { opacity: 0; }
.pv .pv-newtab { background: var(--interactive-accent); }
.pv-cursor { position: absolute; width: 11px; height: 15px; background: var(--text-normal); clip-path: polygon(0 0, 100% 65%, 55% 68%, 35% 100%); opacity: 0; left: 62%; top: 60%; }
.pv-extra { display: flex; flex-direction: column; gap: 5px; }
.pv-extra[hidden] { display: none; }
.pv.tab .pv-full { animation: pvUp 4s ease-in-out infinite; }
.pv.tab .pv-newtab { animation: pvFade 4s ease-in-out infinite; }
.pv.sidebar .pv-right { animation: pvSlide 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.sidebar .pv-card { height: 94%; }
.pv.embed .pv-embed { animation: pvEmbed 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-right, .pv.medium .pv-right, .pv.large .pv-right { width: 30%; margin-left: 0; }
.pv.small .pv-card { --h: 24%; }
.pv.medium .pv-card { --h: 52%; }
.pv.large .pv-card { --h: 94%; }
.pv.small .pv-card, .pv.medium .pv-card, .pv.large .pv-card { animation: pvGrow 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-extra, .pv.small .pv-tabrow, .pv.medium .pv-tabrow { display: none; }
.pv.small .pv-cursor, .pv.medium .pv-cursor, .pv.large .pv-cursor { animation: pvClick 4s ease-in-out infinite; }
.pv.small .pv-full, .pv.medium .pv-full, .pv.large .pv-full { animation: pvOpen 4s ease-in-out infinite; }
@keyframes pvUp { 0%,10% { opacity: 0; transform: translateY(12%); } 30%,88% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@keyframes pvFade { 0%,10% { opacity: 0; } 25%,88% { opacity: 1; } 100% { opacity: 0; } }
@keyframes pvSlide { 0%,10% { width: 0; margin-left: -3%; } 35%,85% { width: 30%; margin-left: 0; } 100% { width: 0; margin-left: -3%; } }
@keyframes pvEmbed { 0%,10% { height: 0; opacity: 0; } 35%,85% { height: 34%; opacity: 1; } 100% { height: 0; opacity: 0; } }
@keyframes pvGrow { 0%,5% { height: 0; opacity: 0; } 25%,92% { height: var(--h); opacity: 1; } 100% { height: var(--h); opacity: 0; } }
@keyframes pvClick { 0%,28% { opacity: 0; left: 55%; top: 70%; } 36% { opacity: 1; left: 55%; top: 70%; } 50% { opacity: 1; left: 82%; top: 16%; transform: none; } 54% { transform: scale(.65); } 58%,66% { opacity: 1; left: 82%; top: 16%; transform: none; } 76%,100% { opacity: 0; left: 82%; top: 16%; } }
@keyframes pvOpen { 0%,56% { opacity: 0; transform: scale(.9); } 70%,92% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .pv * { animation: none !important; } .pv.tab .pv-full, .pv.tab .pv-newtab { opacity: 1; } .pv.sidebar .pv-right { width: 30%; margin-left: 0; } .pv.embed .pv-embed { height: 34%; opacity: 1; } .pv .pv-card { height: var(--h, 94%); } }
.row { display: flex; align-items: center; gap: var(--size-4-2); }
.row > label { flex: 1; }
</style>
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body"><div class="hel-field"><label class="hel-field-label">Where can you open it?</label><div class="hel-field-control"><div class="hel-check-list"><div class="row"><label class="hel-check"><input class="" type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Full tab</span><span class="hel-check-detail">In the middle of the window, full width.</span></span></label><button class="hel-button is-icon peek" data-s="tab" aria-label="Show what Full tab looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="" type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Side panel</span><span class="hel-check-detail">A narrow column beside what you are doing.</span></span></label><button class="hel-button is-icon peek" data-s="sidebar" aria-label="Show what Side panel looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="" type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Inside a note</span><span class="hel-check-detail">A box on a page you write.</span></span></label><button class="hel-button is-icon peek" data-s="embed" aria-label="Show what Inside a note looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div></div></div></div><div class="hel-field"><label class="hel-field-label">Add a widget?</label><div class="hel-field-control"><div class="hel-check-list"><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Small</span><span class="hel-check-detail">Just the headline, like a final score.</span></span></label><button class="hel-button is-icon peek" data-s="small" aria-label="Show what Small looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Medium</span><span class="hel-check-detail">The headline and one table or chart.</span></span></label><button class="hel-button is-icon peek" data-s="medium" aria-label="Show what Medium looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Large</span><span class="hel-check-detail">Fills the side panel, with tabs.</span></span></label><button class="hel-button is-icon peek" data-s="large" aria-label="Show what Large looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div></div></div><div class="hel-field-hint">A widget is a small card that shows one thing at a glance. Click it to open the full view. Tick none to skip.</div></div><div class="hel-field is-fill"><label class="hel-field-label">Notes it reads</label><div class="hel-field-control"><input class="hel-input" placeholder="Books/**"></div></div></div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div></div>
<div class="hel-popover" id="pop" hidden style="position:absolute;width:260px"><div class="hel-popover-body"><div id="stage"></div><strong id="t"></strong><div class="hel-field-hint" id="c"></div></div></div>
<script>
const L = (...w) => w.map((x) => `<i style="width:${x}%"></i>`).join('');
const scene = (s) => `<div class="pv ${s}" aria-hidden="true"><div class="pv-left">${L(90,70,80,55,75)}</div><div class="pv-main"><div class="pv-tabs"><b></b><b class="pv-newtab"></b></div><div class="pv-lines">${L(60,90,80)}<div class="pv-embed"></div>${L(85,50,70)}</div><div class="pv-full">${L(45,90,80,90,60)}</div></div><div class="pv-right"><div class="pv-card"><div class="pv-score"><b></b><i></i><b></b></div><div class="pv-extra">${L(100,100,100)}</div><div class="pv-tabrow"><i></i><i></i><i></i></div><div class="pv-extra" ${s === 'large' ? '' : 'hidden'}>${L(100,80,100,70,90)}</div></div></div><span class="pv-cursor"></span></div>`;
const TEXT = { tab: ['Full tab', 'Opens as a tab, using the whole middle of the window.'], sidebar: ['Side panel', 'Slides in on the right and stays while you work.'], embed: ['Inside a note', 'Sits in a note, between your own writing.'], small: ['Small widget', 'One thing at a glance. A click opens the full view.'], medium: ['Medium widget', 'Adds one table or chart. A click opens the full view.'], large: ['Large widget', 'Fills the side panel, with tabs. A click opens the full view.'] };
const show = (b) => { const s = b.dataset.s; stage.innerHTML = scene(s); t.textContent = TEXT[s][0]; c.textContent = TEXT[s][1]; pop.hidden = false; const r = b.getBoundingClientRect(); const W = document.documentElement.clientWidth; pop.style.left = Math.max(8, Math.min(r.right - 260, W - 268)) + 'px'; pop.style.top = r.bottom + 6 + scrollY + 'px'; };
document.querySelectorAll('.peek').forEach((b) => { ['mouseenter', 'focus', 'click'].forEach((e) => b.addEventListener(e, () => show(b))); ['mouseleave', 'blur'].forEach((e) => b.addEventListener(e, () => { pop.hidden = true; })); });
const boxes = [...document.querySelectorAll('.s')];
boxes.forEach((b) => b.addEventListener('change', () => { const el = document.getElementById('shows'); if (el) el.hidden = !boxes.some((x) => x.checked); }));
show(document.querySelector('.peek[data-s="sidebar"]'));
</script>
```

```mockup
title: Details, vault app, narrow, nothing ticked
width: 320
height: 1000
<style>
.pv { position: relative; display: flex; gap: 3%; aspect-ratio: 16 / 10; padding: 3%; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-m); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv i { display: block; height: 4px; border-radius: 4px; background: var(--background-modifier-border); flex: none; }
.pv-left { width: 17%; display: flex; flex-direction: column; gap: 9%; padding: 3% 2%; background: var(--background-secondary); border-radius: var(--radius-s); }
.pv-main { position: relative; flex: 1; display: flex; flex-direction: column; gap: 5%; min-width: 0; }
.pv-tabs { display: flex; gap: 3%; height: 9%; }
.pv-tabs b { width: 24%; border-radius: var(--radius-s); background: var(--background-secondary); }
.pv-lines { flex: 1; display: flex; flex-direction: column; gap: 7%; }
.pv-right { width: 0; margin-left: -3%; overflow: hidden; background: var(--background-secondary); border-radius: var(--radius-s); position: relative; }
.pv-card { position: absolute; left: 7%; right: 7%; top: 3%; display: flex; flex-direction: column; justify-content: space-evenly; gap: 3px; padding: 6%; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv-score { display: flex; justify-content: space-between; align-items: center; }
.pv-score b { width: 22%; aspect-ratio: 1; border-radius: 50%; background: var(--interactive-accent); }
.pv .pv-score i { width: 34%; height: 7px; background: var(--text-muted); }
.pv-tabrow { display: flex; gap: 6%; }
.pv .pv-tabrow i { flex: 1; }
.pv .pv-tabrow i:first-child { background: var(--interactive-accent); }
.pv-full { position: absolute; inset: 14% 0 0 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); display: flex; flex-direction: column; gap: 9%; padding: 6%; box-sizing: border-box; }
.pv .pv-full i:first-child { height: 9px; background: var(--interactive-accent); }
.pv-embed { height: 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-secondary); flex: none; }
.pv-newtab { opacity: 0; }
.pv .pv-newtab { background: var(--interactive-accent); }
.pv-cursor { position: absolute; width: 11px; height: 15px; background: var(--text-normal); clip-path: polygon(0 0, 100% 65%, 55% 68%, 35% 100%); opacity: 0; left: 62%; top: 60%; }
.pv-extra { display: flex; flex-direction: column; gap: 5px; }
.pv-extra[hidden] { display: none; }
.pv.tab .pv-full { animation: pvUp 4s ease-in-out infinite; }
.pv.tab .pv-newtab { animation: pvFade 4s ease-in-out infinite; }
.pv.sidebar .pv-right { animation: pvSlide 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.sidebar .pv-card { height: 94%; }
.pv.embed .pv-embed { animation: pvEmbed 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-right, .pv.medium .pv-right, .pv.large .pv-right { width: 30%; margin-left: 0; }
.pv.small .pv-card { --h: 24%; }
.pv.medium .pv-card { --h: 52%; }
.pv.large .pv-card { --h: 94%; }
.pv.small .pv-card, .pv.medium .pv-card, .pv.large .pv-card { animation: pvGrow 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-extra, .pv.small .pv-tabrow, .pv.medium .pv-tabrow { display: none; }
.pv.small .pv-cursor, .pv.medium .pv-cursor, .pv.large .pv-cursor { animation: pvClick 4s ease-in-out infinite; }
.pv.small .pv-full, .pv.medium .pv-full, .pv.large .pv-full { animation: pvOpen 4s ease-in-out infinite; }
@keyframes pvUp { 0%,10% { opacity: 0; transform: translateY(12%); } 30%,88% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@keyframes pvFade { 0%,10% { opacity: 0; } 25%,88% { opacity: 1; } 100% { opacity: 0; } }
@keyframes pvSlide { 0%,10% { width: 0; margin-left: -3%; } 35%,85% { width: 30%; margin-left: 0; } 100% { width: 0; margin-left: -3%; } }
@keyframes pvEmbed { 0%,10% { height: 0; opacity: 0; } 35%,85% { height: 34%; opacity: 1; } 100% { height: 0; opacity: 0; } }
@keyframes pvGrow { 0%,5% { height: 0; opacity: 0; } 25%,92% { height: var(--h); opacity: 1; } 100% { height: var(--h); opacity: 0; } }
@keyframes pvClick { 0%,28% { opacity: 0; left: 55%; top: 70%; } 36% { opacity: 1; left: 55%; top: 70%; } 50% { opacity: 1; left: 82%; top: 16%; transform: none; } 54% { transform: scale(.65); } 58%,66% { opacity: 1; left: 82%; top: 16%; transform: none; } 76%,100% { opacity: 0; left: 82%; top: 16%; } }
@keyframes pvOpen { 0%,56% { opacity: 0; transform: scale(.9); } 70%,92% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .pv * { animation: none !important; } .pv.tab .pv-full, .pv.tab .pv-newtab { opacity: 1; } .pv.sidebar .pv-right { width: 30%; margin-left: 0; } .pv.embed .pv-embed { height: 34%; opacity: 1; } .pv .pv-card { height: var(--h, 94%); } }
.row { display: flex; align-items: center; gap: var(--size-4-2); }
.row > label { flex: 1; }
</style>
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body"><div class="hel-field"><label class="hel-field-label">Where can you open it?</label><div class="hel-field-control"><div class="hel-check-list"><div class="row"><label class="hel-check"><input class="" type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Full tab</span><span class="hel-check-detail">In the middle of the window, full width.</span></span></label><button class="hel-button is-icon peek" data-s="tab" aria-label="Show what Full tab looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="" type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Side panel</span><span class="hel-check-detail">A narrow column beside what you are doing.</span></span></label><button class="hel-button is-icon peek" data-s="sidebar" aria-label="Show what Side panel looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="" type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Inside a note</span><span class="hel-check-detail">A box on a page you write.</span></span></label><button class="hel-button is-icon peek" data-s="embed" aria-label="Show what Inside a note looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div></div></div></div><div class="hel-field"><label class="hel-field-label">Add a widget?</label><div class="hel-field-control"><div class="hel-check-list"><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Small</span><span class="hel-check-detail">Just the headline, like a final score.</span></span></label><button class="hel-button is-icon peek" data-s="small" aria-label="Show what Small looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Medium</span><span class="hel-check-detail">The headline and one table or chart.</span></span></label><button class="hel-button is-icon peek" data-s="medium" aria-label="Show what Medium looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Large</span><span class="hel-check-detail">Fills the side panel, with tabs.</span></span></label><button class="hel-button is-icon peek" data-s="large" aria-label="Show what Large looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div></div></div><div class="hel-field-hint">A widget is a small card that shows one thing at a glance. Click it to open the full view. Tick none to skip.</div></div><div class="hel-field is-fill"><label class="hel-field-label">Notes it reads</label><div class="hel-field-control"><input class="hel-input" placeholder="Books/**"></div></div></div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div></div>
<div class="hel-popover" id="pop" hidden style="position:absolute;width:260px"><div class="hel-popover-body"><div id="stage"></div><strong id="t"></strong><div class="hel-field-hint" id="c"></div></div></div>
<script>
const L = (...w) => w.map((x) => `<i style="width:${x}%"></i>`).join('');
const scene = (s) => `<div class="pv ${s}" aria-hidden="true"><div class="pv-left">${L(90,70,80,55,75)}</div><div class="pv-main"><div class="pv-tabs"><b></b><b class="pv-newtab"></b></div><div class="pv-lines">${L(60,90,80)}<div class="pv-embed"></div>${L(85,50,70)}</div><div class="pv-full">${L(45,90,80,90,60)}</div></div><div class="pv-right"><div class="pv-card"><div class="pv-score"><b></b><i></i><b></b></div><div class="pv-extra">${L(100,100,100)}</div><div class="pv-tabrow"><i></i><i></i><i></i></div><div class="pv-extra" ${s === 'large' ? '' : 'hidden'}>${L(100,80,100,70,90)}</div></div></div><span class="pv-cursor"></span></div>`;
const TEXT = { tab: ['Full tab', 'Opens as a tab, using the whole middle of the window.'], sidebar: ['Side panel', 'Slides in on the right and stays while you work.'], embed: ['Inside a note', 'Sits in a note, between your own writing.'], small: ['Small widget', 'One thing at a glance. A click opens the full view.'], medium: ['Medium widget', 'Adds one table or chart. A click opens the full view.'], large: ['Large widget', 'Fills the side panel, with tabs. A click opens the full view.'] };
const show = (b) => { const s = b.dataset.s; stage.innerHTML = scene(s); t.textContent = TEXT[s][0]; c.textContent = TEXT[s][1]; pop.hidden = false; const r = b.getBoundingClientRect(); const W = document.documentElement.clientWidth; pop.style.left = Math.max(8, Math.min(r.right - 260, W - 268)) + 'px'; pop.style.top = r.bottom + 6 + scrollY + 'px'; };
document.querySelectorAll('.peek').forEach((b) => { ['mouseenter', 'focus', 'click'].forEach((e) => b.addEventListener(e, () => show(b))); ['mouseleave', 'blur'].forEach((e) => b.addEventListener(e, () => { pop.hidden = true; })); });
const boxes = [...document.querySelectorAll('.s')];
boxes.forEach((b) => b.addEventListener('change', () => { const el = document.getElementById('shows'); if (el) el.hidden = !boxes.some((x) => x.checked); }));
show(document.querySelector('.peek[data-s="small"]'));
</script>
```

A plugin gets the same widget question after "What it adds". The text box appears once a size is ticked.

```mockup
title: Details, plugin, normal
width: 720
height: 700
<style>
.pv { position: relative; display: flex; gap: 3%; aspect-ratio: 16 / 10; padding: 3%; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-m); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv i { display: block; height: 4px; border-radius: 4px; background: var(--background-modifier-border); flex: none; }
.pv-left { width: 17%; display: flex; flex-direction: column; gap: 9%; padding: 3% 2%; background: var(--background-secondary); border-radius: var(--radius-s); }
.pv-main { position: relative; flex: 1; display: flex; flex-direction: column; gap: 5%; min-width: 0; }
.pv-tabs { display: flex; gap: 3%; height: 9%; }
.pv-tabs b { width: 24%; border-radius: var(--radius-s); background: var(--background-secondary); }
.pv-lines { flex: 1; display: flex; flex-direction: column; gap: 7%; }
.pv-right { width: 0; margin-left: -3%; overflow: hidden; background: var(--background-secondary); border-radius: var(--radius-s); position: relative; }
.pv-card { position: absolute; left: 7%; right: 7%; top: 3%; display: flex; flex-direction: column; justify-content: space-evenly; gap: 3px; padding: 6%; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv-score { display: flex; justify-content: space-between; align-items: center; }
.pv-score b { width: 22%; aspect-ratio: 1; border-radius: 50%; background: var(--interactive-accent); }
.pv .pv-score i { width: 34%; height: 7px; background: var(--text-muted); }
.pv-tabrow { display: flex; gap: 6%; }
.pv .pv-tabrow i { flex: 1; }
.pv .pv-tabrow i:first-child { background: var(--interactive-accent); }
.pv-full { position: absolute; inset: 14% 0 0 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); display: flex; flex-direction: column; gap: 9%; padding: 6%; box-sizing: border-box; }
.pv .pv-full i:first-child { height: 9px; background: var(--interactive-accent); }
.pv-embed { height: 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-secondary); flex: none; }
.pv-newtab { opacity: 0; }
.pv .pv-newtab { background: var(--interactive-accent); }
.pv-cursor { position: absolute; width: 11px; height: 15px; background: var(--text-normal); clip-path: polygon(0 0, 100% 65%, 55% 68%, 35% 100%); opacity: 0; left: 62%; top: 60%; }
.pv-extra { display: flex; flex-direction: column; gap: 5px; }
.pv-extra[hidden] { display: none; }
.pv.tab .pv-full { animation: pvUp 4s ease-in-out infinite; }
.pv.tab .pv-newtab { animation: pvFade 4s ease-in-out infinite; }
.pv.sidebar .pv-right { animation: pvSlide 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.sidebar .pv-card { height: 94%; }
.pv.embed .pv-embed { animation: pvEmbed 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-right, .pv.medium .pv-right, .pv.large .pv-right { width: 30%; margin-left: 0; }
.pv.small .pv-card { --h: 24%; }
.pv.medium .pv-card { --h: 52%; }
.pv.large .pv-card { --h: 94%; }
.pv.small .pv-card, .pv.medium .pv-card, .pv.large .pv-card { animation: pvGrow 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-extra, .pv.small .pv-tabrow, .pv.medium .pv-tabrow { display: none; }
.pv.small .pv-cursor, .pv.medium .pv-cursor, .pv.large .pv-cursor { animation: pvClick 4s ease-in-out infinite; }
.pv.small .pv-full, .pv.medium .pv-full, .pv.large .pv-full { animation: pvOpen 4s ease-in-out infinite; }
@keyframes pvUp { 0%,10% { opacity: 0; transform: translateY(12%); } 30%,88% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@keyframes pvFade { 0%,10% { opacity: 0; } 25%,88% { opacity: 1; } 100% { opacity: 0; } }
@keyframes pvSlide { 0%,10% { width: 0; margin-left: -3%; } 35%,85% { width: 30%; margin-left: 0; } 100% { width: 0; margin-left: -3%; } }
@keyframes pvEmbed { 0%,10% { height: 0; opacity: 0; } 35%,85% { height: 34%; opacity: 1; } 100% { height: 0; opacity: 0; } }
@keyframes pvGrow { 0%,5% { height: 0; opacity: 0; } 25%,92% { height: var(--h); opacity: 1; } 100% { height: var(--h); opacity: 0; } }
@keyframes pvClick { 0%,28% { opacity: 0; left: 55%; top: 70%; } 36% { opacity: 1; left: 55%; top: 70%; } 50% { opacity: 1; left: 82%; top: 16%; transform: none; } 54% { transform: scale(.65); } 58%,66% { opacity: 1; left: 82%; top: 16%; transform: none; } 76%,100% { opacity: 0; left: 82%; top: 16%; } }
@keyframes pvOpen { 0%,56% { opacity: 0; transform: scale(.9); } 70%,92% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .pv * { animation: none !important; } .pv.tab .pv-full, .pv.tab .pv-newtab { opacity: 1; } .pv.sidebar .pv-right { width: 30%; margin-left: 0; } .pv.embed .pv-embed { height: 34%; opacity: 1; } .pv .pv-card { height: var(--h, 94%); } }
.row { display: flex; align-items: center; gap: var(--size-4-2); }
.row > label { flex: 1; }
</style>
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body"><div class="hel-field"><label class="hel-field-label">What it adds</label><div class="hel-field-control"><div class="hel-check-list"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Dialog</span><span class="hel-check-detail">A modal it opens.</span></span></label></div></div></div><div class="hel-field"><label class="hel-field-label">Add a widget?</label><div class="hel-field-control"><div class="hel-check-list"><div class="row"><label class="hel-check"><input class="s" type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Small</span><span class="hel-check-detail">Just the headline, like a final score.</span></span></label><button class="hel-button is-icon peek" data-s="small" aria-label="Show what Small looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="s" type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Medium</span><span class="hel-check-detail">The headline and one table or chart.</span></span></label><button class="hel-button is-icon peek" data-s="medium" aria-label="Show what Medium looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Large</span><span class="hel-check-detail">Fills the side panel, with tabs.</span></span></label><button class="hel-button is-icon peek" data-s="large" aria-label="Show what Large looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div></div></div><div class="hel-field-hint">A widget is a small card that shows one thing at a glance. Click it to open the full view. Tick none to skip.</div></div><div class="hel-field is-fill" id="shows"><label class="hel-field-label">What should the widget show?</label><div class="hel-field-control"><textarea class="hel-input" rows="3" placeholder="Small: the score&#10;Medium: score by quarter&#10;Option: which team"></textarea></div><div class="hel-field-hint">Left empty, your agent suggests it.</div></div></div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div></div>
<div class="hel-popover" id="pop" hidden style="position:absolute;width:260px"><div class="hel-popover-body"><div id="stage"></div><strong id="t"></strong><div class="hel-field-hint" id="c"></div></div></div>
<script>
const L = (...w) => w.map((x) => `<i style="width:${x}%"></i>`).join('');
const scene = (s) => `<div class="pv ${s}" aria-hidden="true"><div class="pv-left">${L(90,70,80,55,75)}</div><div class="pv-main"><div class="pv-tabs"><b></b><b class="pv-newtab"></b></div><div class="pv-lines">${L(60,90,80)}<div class="pv-embed"></div>${L(85,50,70)}</div><div class="pv-full">${L(45,90,80,90,60)}</div></div><div class="pv-right"><div class="pv-card"><div class="pv-score"><b></b><i></i><b></b></div><div class="pv-extra">${L(100,100,100)}</div><div class="pv-tabrow"><i></i><i></i><i></i></div><div class="pv-extra" ${s === 'large' ? '' : 'hidden'}>${L(100,80,100,70,90)}</div></div></div><span class="pv-cursor"></span></div>`;
const TEXT = { tab: ['Full tab', 'Opens as a tab, using the whole middle of the window.'], sidebar: ['Side panel', 'Slides in on the right and stays while you work.'], embed: ['Inside a note', 'Sits in a note, between your own writing.'], small: ['Small widget', 'One thing at a glance. A click opens the full view.'], medium: ['Medium widget', 'Adds one table or chart. A click opens the full view.'], large: ['Large widget', 'Fills the side panel, with tabs. A click opens the full view.'] };
const show = (b) => { const s = b.dataset.s; stage.innerHTML = scene(s); t.textContent = TEXT[s][0]; c.textContent = TEXT[s][1]; pop.hidden = false; const r = b.getBoundingClientRect(); const W = document.documentElement.clientWidth; pop.style.left = Math.max(8, Math.min(r.right - 260, W - 268)) + 'px'; pop.style.top = r.bottom + 6 + scrollY + 'px'; };
document.querySelectorAll('.peek').forEach((b) => { ['mouseenter', 'focus', 'click'].forEach((e) => b.addEventListener(e, () => show(b))); ['mouseleave', 'blur'].forEach((e) => b.addEventListener(e, () => { pop.hidden = true; })); });
const boxes = [...document.querySelectorAll('.s')];
boxes.forEach((b) => b.addEventListener('change', () => { const el = document.getElementById('shows'); if (el) el.hidden = !boxes.some((x) => x.checked); }));
</script>
```

```mockup
title: Details, plugin, narrow
width: 320
height: 800
<style>
.pv { position: relative; display: flex; gap: 3%; aspect-ratio: 16 / 10; padding: 3%; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-m); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv i { display: block; height: 4px; border-radius: 4px; background: var(--background-modifier-border); flex: none; }
.pv-left { width: 17%; display: flex; flex-direction: column; gap: 9%; padding: 3% 2%; background: var(--background-secondary); border-radius: var(--radius-s); }
.pv-main { position: relative; flex: 1; display: flex; flex-direction: column; gap: 5%; min-width: 0; }
.pv-tabs { display: flex; gap: 3%; height: 9%; }
.pv-tabs b { width: 24%; border-radius: var(--radius-s); background: var(--background-secondary); }
.pv-lines { flex: 1; display: flex; flex-direction: column; gap: 7%; }
.pv-right { width: 0; margin-left: -3%; overflow: hidden; background: var(--background-secondary); border-radius: var(--radius-s); position: relative; }
.pv-card { position: absolute; left: 7%; right: 7%; top: 3%; display: flex; flex-direction: column; justify-content: space-evenly; gap: 3px; padding: 6%; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); overflow: hidden; box-sizing: border-box; }
.pv-score { display: flex; justify-content: space-between; align-items: center; }
.pv-score b { width: 22%; aspect-ratio: 1; border-radius: 50%; background: var(--interactive-accent); }
.pv .pv-score i { width: 34%; height: 7px; background: var(--text-muted); }
.pv-tabrow { display: flex; gap: 6%; }
.pv .pv-tabrow i { flex: 1; }
.pv .pv-tabrow i:first-child { background: var(--interactive-accent); }
.pv-full { position: absolute; inset: 14% 0 0 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-primary); display: flex; flex-direction: column; gap: 9%; padding: 6%; box-sizing: border-box; }
.pv .pv-full i:first-child { height: 9px; background: var(--interactive-accent); }
.pv-embed { height: 0; opacity: 0; border: 1px solid var(--interactive-accent); border-radius: var(--radius-s); background: var(--background-secondary); flex: none; }
.pv-newtab { opacity: 0; }
.pv .pv-newtab { background: var(--interactive-accent); }
.pv-cursor { position: absolute; width: 11px; height: 15px; background: var(--text-normal); clip-path: polygon(0 0, 100% 65%, 55% 68%, 35% 100%); opacity: 0; left: 62%; top: 60%; }
.pv-extra { display: flex; flex-direction: column; gap: 5px; }
.pv-extra[hidden] { display: none; }
.pv.tab .pv-full { animation: pvUp 4s ease-in-out infinite; }
.pv.tab .pv-newtab { animation: pvFade 4s ease-in-out infinite; }
.pv.sidebar .pv-right { animation: pvSlide 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.sidebar .pv-card { height: 94%; }
.pv.embed .pv-embed { animation: pvEmbed 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-right, .pv.medium .pv-right, .pv.large .pv-right { width: 30%; margin-left: 0; }
.pv.small .pv-card { --h: 24%; }
.pv.medium .pv-card { --h: 52%; }
.pv.large .pv-card { --h: 94%; }
.pv.small .pv-card, .pv.medium .pv-card, .pv.large .pv-card { animation: pvGrow 4s cubic-bezier(.3,.7,.2,1) infinite; }
.pv.small .pv-extra, .pv.small .pv-tabrow, .pv.medium .pv-tabrow { display: none; }
.pv.small .pv-cursor, .pv.medium .pv-cursor, .pv.large .pv-cursor { animation: pvClick 4s ease-in-out infinite; }
.pv.small .pv-full, .pv.medium .pv-full, .pv.large .pv-full { animation: pvOpen 4s ease-in-out infinite; }
@keyframes pvUp { 0%,10% { opacity: 0; transform: translateY(12%); } 30%,88% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@keyframes pvFade { 0%,10% { opacity: 0; } 25%,88% { opacity: 1; } 100% { opacity: 0; } }
@keyframes pvSlide { 0%,10% { width: 0; margin-left: -3%; } 35%,85% { width: 30%; margin-left: 0; } 100% { width: 0; margin-left: -3%; } }
@keyframes pvEmbed { 0%,10% { height: 0; opacity: 0; } 35%,85% { height: 34%; opacity: 1; } 100% { height: 0; opacity: 0; } }
@keyframes pvGrow { 0%,5% { height: 0; opacity: 0; } 25%,92% { height: var(--h); opacity: 1; } 100% { height: var(--h); opacity: 0; } }
@keyframes pvClick { 0%,28% { opacity: 0; left: 55%; top: 70%; } 36% { opacity: 1; left: 55%; top: 70%; } 50% { opacity: 1; left: 82%; top: 16%; transform: none; } 54% { transform: scale(.65); } 58%,66% { opacity: 1; left: 82%; top: 16%; transform: none; } 76%,100% { opacity: 0; left: 82%; top: 16%; } }
@keyframes pvOpen { 0%,56% { opacity: 0; transform: scale(.9); } 70%,92% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .pv * { animation: none !important; } .pv.tab .pv-full, .pv.tab .pv-newtab { opacity: 1; } .pv.sidebar .pv-right { width: 30%; margin-left: 0; } .pv.embed .pv-embed { height: 34%; opacity: 1; } .pv .pv-card { height: var(--h, 94%); } }
.row { display: flex; align-items: center; gap: var(--size-4-2); }
.row > label { flex: 1; }
</style>
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-body"><div class="hel-field"><label class="hel-field-label">What it adds</label><div class="hel-field-control"><div class="hel-check-list"><label class="hel-check"><input type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Dialog</span><span class="hel-check-detail">A modal it opens.</span></span></label></div></div></div><div class="hel-field"><label class="hel-field-label">Add a widget?</label><div class="hel-field-control"><div class="hel-check-list"><div class="row"><label class="hel-check"><input class="s" type="checkbox" checked><span class="hel-check-body"><span class="hel-check-text">Small</span><span class="hel-check-detail">Just the headline, like a final score.</span></span></label><button class="hel-button is-icon peek" data-s="small" aria-label="Show what Small looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Medium</span><span class="hel-check-detail">The headline and one table or chart.</span></span></label><button class="hel-button is-icon peek" data-s="medium" aria-label="Show what Medium looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div><div class="row"><label class="hel-check"><input class="s" type="checkbox"><span class="hel-check-body"><span class="hel-check-text">Large</span><span class="hel-check-detail">Fills the side panel, with tabs.</span></span></label><button class="hel-button is-icon peek" data-s="large" aria-label="Show what Large looks like"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg></button></div></div></div><div class="hel-field-hint">A widget is a small card that shows one thing at a glance. Click it to open the full view. Tick none to skip.</div></div><div class="hel-field is-fill" id="shows"><label class="hel-field-label">What should the widget show?</label><div class="hel-field-control"><textarea class="hel-input" rows="3" placeholder="Small: the score&#10;Medium: score by quarter&#10;Option: which team"></textarea></div><div class="hel-field-hint">Left empty, your agent suggests it.</div></div></div><div class="hel-card-footer"><div class="hel-toolbar"><button class="hel-button mod-cta hel-toolbar-end">Review</button></div></div></div></div>
<div class="hel-popover" id="pop" hidden style="position:absolute;width:260px"><div class="hel-popover-body"><div id="stage"></div><strong id="t"></strong><div class="hel-field-hint" id="c"></div></div></div>
<script>
const L = (...w) => w.map((x) => `<i style="width:${x}%"></i>`).join('');
const scene = (s) => `<div class="pv ${s}" aria-hidden="true"><div class="pv-left">${L(90,70,80,55,75)}</div><div class="pv-main"><div class="pv-tabs"><b></b><b class="pv-newtab"></b></div><div class="pv-lines">${L(60,90,80)}<div class="pv-embed"></div>${L(85,50,70)}</div><div class="pv-full">${L(45,90,80,90,60)}</div></div><div class="pv-right"><div class="pv-card"><div class="pv-score"><b></b><i></i><b></b></div><div class="pv-extra">${L(100,100,100)}</div><div class="pv-tabrow"><i></i><i></i><i></i></div><div class="pv-extra" ${s === 'large' ? '' : 'hidden'}>${L(100,80,100,70,90)}</div></div></div><span class="pv-cursor"></span></div>`;
const TEXT = { tab: ['Full tab', 'Opens as a tab, using the whole middle of the window.'], sidebar: ['Side panel', 'Slides in on the right and stays while you work.'], embed: ['Inside a note', 'Sits in a note, between your own writing.'], small: ['Small widget', 'One thing at a glance. A click opens the full view.'], medium: ['Medium widget', 'Adds one table or chart. A click opens the full view.'], large: ['Large widget', 'Fills the side panel, with tabs. A click opens the full view.'] };
const show = (b) => { const s = b.dataset.s; stage.innerHTML = scene(s); t.textContent = TEXT[s][0]; c.textContent = TEXT[s][1]; pop.hidden = false; const r = b.getBoundingClientRect(); const W = document.documentElement.clientWidth; pop.style.left = Math.max(8, Math.min(r.right - 260, W - 268)) + 'px'; pop.style.top = r.bottom + 6 + scrollY + 'px'; };
document.querySelectorAll('.peek').forEach((b) => { ['mouseenter', 'focus', 'click'].forEach((e) => b.addEventListener(e, () => show(b))); ['mouseleave', 'blur'].forEach((e) => b.addEventListener(e, () => { pop.hidden = true; })); });
const boxes = [...document.querySelectorAll('.s')];
boxes.forEach((b) => b.addEventListener('change', () => { const el = document.getElementById('shows'); if (el) el.hidden = !boxes.some((x) => x.checked); }));
</script>
```

## Plugin Studio: Make step

New rows **Widget** and **Widget shows**, only when a size is ticked. "Shows in" becomes **Opens in**.

```mockup
title: Make step, normal
width: 720
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">What will be made</div></div><div class="hel-card-body"><dl class="hel-kv"><div class="hel-kv-row"><dt class="hel-kv-key">Kind</dt><dd class="hel-kv-value">Vault app</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Name</dt><dd class="hel-kv-value">Scores</dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Opens in</dt><dd class="hel-kv-value"><ul><li>Full tab</li><li>Side panel</li></ul></dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Widget</dt><dd class="hel-kv-value"><ul><li>Small</li><li>Medium</li></ul></dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Widget shows</dt><dd class="hel-kv-value">Small: the score. Medium: score by quarter. Option: which team.</dd></div></dl></div></div></div>
```

```mockup
title: Make step, narrow, long text
width: 320
<div class="hel-page is-readable"><div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">What will be made</div></div><div class="hel-card-body"><dl class="hel-kv"><div class="hel-kv-row"><dt class="hel-kv-key">Opens in</dt><dd class="hel-kv-value"><ul><li>Full tab</li><li>Side panel</li><li>Inside a note</li></ul></dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Widget</dt><dd class="hel-kv-value"><ul><li>Small</li><li>Medium</li><li>Large</li></ul></dd></div><div class="hel-kv-row"><dt class="hel-kv-key">Widget shows</dt><dd class="hel-kv-value">Small: competition, date, status, logos, records and score. Medium: score by quarter. Large: tabs for each team and team stats. Option: which team.</dd></div></dl></div></div></div>
```

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| How widgets are built | A guide over views and note blocks that exist today | Waiting for a widget feature in the app |
| Wording | "Where can you open it?" (Full tab, Side panel, Inside a note) and "Add a widget?" (Small, Medium, Large), each with a plain sentence | "Where it shows"; Compact, Details, Full |
| The preview (your idea) | An animated mini Helenite window in a popover | A still picture |
| What opens it | A play icon button at the end of each row: hover, focus or click | Hovering the whole row, which gets in the way of ticking |
| Where the shared part lives | The apps' UI kit (`@helenite/ui-kit`), so it ships from this repo | The core design system, which also needs a Helenite app change |
| Placement | Details step, widget question right after the "where" or "What it adds" question | A step of its own |
| One line or several | Each choice: a name and one sentence. One three-row box for what the widget shows | A box per size |
| Empty | No size ticked: no text box, no widget rows on Make. Themes get no widget question | Showing empty fields |

Parts reused: `choiceList` (multi, check marks, its `trailing` slot for the play button), `popover`, `button`, `field`, `textInput`, `card`, `keyValue`, `toolbar`. **Missing, to be added:** `layoutPreview` and `previewButton`, with new CSS using theme variables only.

## Not doing

- No sports app or other example.
- No widget API, dashboard or `ui.widget` part; no create-helenite widget template.
- No previews on the plugin's "What it adds" list, and no `ui.*` version of the preview for plugins yet.
- No tickets filed for the five app-side gaps: they are listed here and in the guide.

## Build plan

1. **New** `packages/helenite-cc/skills/helenite-plugin-creator/widgets.md`: the two tables and rules above, the five gaps, and these two recipes.
   - App: add to `views` in `app.md`, after the full view: `{ id: widget, title: <Name> widget, icon: <lucide>, placement: [sidebar, embed] }`. Same `entry`; branch on `api.view.id === "widget"`. Add button: `api.workspace.openApp(api.app.id, { viewId: "widget" })`. Click-through: `api.workspace.openApp(api.app.id, { params: { page, id } })` with no `viewId` (opens or reveals the first view). Fence body: `view: widget`, `size: small`, `height: 160`, `team: spurs`. Param values allow only `[\w.:/-]`. In a side panel, pick the size from the root's height with a `ResizeObserver`; save options in `api.store`.
   - Plugin: a second view type (`<id>-widget`) added with `getRightLeaf(false)` + `setViewState`; `registerMarkdownCodeBlockProcessor` for notes; options in `getState`/`setState` and the block body; click-through per "Open means the full view" in `docs/dev/panes.md`.
2. `helenite-plugin-creator/SKILL.md`: a **Widgets** row in the brief table (none, or sizes + what each shows + options + click target; propose one when the idea is a glanceable value: score, count, next event, status); a wizard step when unclear (multi choice of sizes, an info proposal of what each shows, a text field for changes); step 3 plans each size with its empty state and click target and draws it as a mockup.
3. `helenite-apps/SKILL.md` and `helenite-app-frameworks/SKILL.md`: a short "Widgets" paragraph each, linking `../helenite-plugin-creator/widgets.md`; app-frameworks also says to propose sizes when it proposes an app's sections.
4. `docs/dev/panes.md`: a "Widgets" section (what a widget is, the table of what works today, the gaps). One linking sentence in `docs/dev/vault-apps.md` under "A design per pane". Run `node scripts/plugin-studio-docs.mjs`.
5. New `packages/ui-kit/src/components/preview.ts`, exported from `index.ts`, styles in `ui-kit.css`. The CSS and scene markup in the mockups above are the reference; build the DOM with `createElement` (a test forbids `innerHTML`).
   - `layoutPreview(parent, { scene })`, scene `tab`, `sidebar`, `embed`, `small`, `medium`, `large`. Decorative (`aria-hidden`), 16:10, a 4 s CSS loop, final frame under `prefers-reduced-motion`.
   - `previewButton(parent, { label, scene, title, caption })`: a ghost icon button (`circle-play`, `aria-label` = label) that opens `popover(button, { width: 260, focus: false, label })` holding the scene, title and caption. Opens on hover after 150 ms, on focus and on click; closes when pointer and focus leave, or on Escape. A click never ticks the row.
   - A line each in `packages/ui-kit/README.md`, and tests in `packages/ui-kit/test`.
6. `packages/plugin-studio/src/style.css`: `@import "@helenite/ui-kit/ui-kit.css";`.
7. `create/model.js`: `PLACEMENTS` texts become Full tab, Side panel, Inside a note, with the details drawn (values unchanged). `WIDGET_SIZES` (`small`, `medium`, `large`, texts as drawn); `emptyForm` adds `widgets: []`, `widgetShows: ""`; `project` returns both, `widgetShows` empty with no size or for a theme.
8. `create/brief.js`: plugin row `Widgets` (sizes and `Shows: <text on one line, or "propose it">`, else "none, unless the description asks for one"); the app brief adds a widget sentence only when sizes are picked; with sizes, both say to follow `widgets.md`. With widgets and no surfaces, the plugin template is `sidebar-view`.
9. `pages/create/fields.js`: the "where" list and a new `drawWidgets` use `choiceList` with `multi: true`, `indicator: "check"` and `trailing: (el) => previewButton(el, ...)`; show and hide the text field in `onChange` without a redraw. `pages/create/make.js`: the new rows and "Opens in".
10. Tests in `test/plugin-studio-create.test.mjs` (brief with and without widgets, unknown sizes dropped, text ignored with no size; update the "It shows in: a tab" assertion if the brief's wording changes) and `packages/plugin-studio/test/app.test.jsx` where it picks the checkboxes.

## How to check

- `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm check:size`.
- `node scripts/design-check.mjs packages/plugin-studio`.
- Create page: Details for a plugin and an app, each preview opened by mouse and by keyboard, then Make; normal and narrow, light and dark; Back and Forward still walk the steps.
- Read the skills once: every call they name is in the recipes above.
