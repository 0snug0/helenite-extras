# Changelog by area

The site's changelog catches up, can be narrowed to one area, and links to the docs again. **To approve it, move its ticket to Up next.**

## Why

- The newest entry is from 22 December, and it is about wording. Since then this repository alone has gained Search, Note history, Outline, Changes, Worktrees and more. None is listed, so the site looks idle.
- The page is one long list. Someone who only writes notes reads past `create-helenite` and design-system parts to find what concerns them.
- The docs' changelog links each change to its page. The site cuts those links out (`asUpdates` in `vite.changelog.mjs`).

## What changes

- The missing days are written, in the words of someone who uses Helenite.
- Four areas and **All** sit above the list. A day with nothing in the chosen area is hidden.
- Links to the docs work on the site.
- Home gets one line under its buttons with the newest change. It opens the changelog.
- A line in this repository's rules says a change people can see adds its own entry, so the list stays current.

```mockup
title: Changelog (click an area)
width: 900
height: 720
<style>.s-bar{flex-wrap:nowrap;gap:var(--size-4-3)}.s-name{margin-inline-end:auto}.s-bar>*{flex:none}.s-bar .hel-tabs{overflow:hidden}.s-body a{color:var(--link-color)}.s-body{display:grid;gap:var(--size-4-4);max-width:760px;margin:auto;padding:var(--size-4-3)}.s-body>*{min-width:0}.s-text{color:var(--text-muted);line-height:var(--line-height-normal)}.s-text p,.s-body ul{margin:0}.s-body h2{margin:0;font-size:var(--font-ui-large)}.s-stack{display:grid;gap:var(--size-4-2)}.s-end{margin-inline-start:auto}.hel-card-head{display:flex;align-items:center;gap:var(--size-4-2)}</style><div class="hel-toolbar s-bar"><b class="s-name">helenite</b><div class="hel-tabs" role="tablist"><button class="hel-tab" role="tab">Home</button><button class="hel-tab" role="tab">Demo</button><button class="hel-tab" role="tab">Features</button><button class="hel-tab" role="tab">Library</button><button class="hel-tab is-active" role="tab">Changelog</button><button class="hel-tab" role="tab">Docs</button></div><button class="hel-button is-primary mod-cta">Get Helenite</button></div><div class="s-body"><section class="hel-hero"><h1 class="hel-hero-title">Changelog</h1><p class="hel-hero-lead">What changed, newest first.</p><div class="hel-hero-actions"></div></section><div><div class="hel-segmented" role="group" aria-label="Area"><button type="button" class="hel-segment" aria-pressed="true">All</button><button type="button" class="hel-segment" aria-pressed="false">Plan</button><button type="button" class="hel-segment" aria-pressed="false">Agents</button><button type="button" class="hel-segment" aria-pressed="false">Build</button><button type="button" class="hel-segment" aria-pressed="false">Write</button></div></div><div class="s-stack" id="log"><div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">27 December 2026</div></div><div class="hel-card-body"><ul><li data-area="plan">Comment on a line in Changes, and send all your comments to the ticket at once. See <a href="#">Git</a>.</li></ul></div></div><div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">25 December 2026</div></div><div class="hel-card-body"><ul><li data-area="agents">Type @ in a session's message box to point at a file. See <a href="#">Chat</a>.</li><li data-area="write">Fold a section of a note at its heading. See <a href="#">Editor</a>.</li><li data-area="plan">Move several tickets to Up next with one yes. See <a href="#">Work queue</a>.</li></ul></div></div><div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">23 December 2026</div></div><div class="hel-card-body"><ul><li data-area="write">Note history keeps the changes to your notes for 30 days. See <a href="#">Note history</a>.</li><li data-area="build">An app can offer a side drawer you can resize. See <a href="#">Design system</a>.</li></ul></div></div></div></div><script>const s=[...document.querySelectorAll('.hel-segment')];for(const b of s)b.addEventListener('click',()=>{for(const x of s)x.setAttribute('aria-pressed',x===b);const k=b.textContent.toLowerCase();for(const c of document.querySelectorAll('#log .hel-card')){let n=0;for(const l of c.querySelectorAll('li')){l.hidden=k!=='all'&&l.dataset.area!==k;if(!l.hidden)n++}c.hidden=!n}})</script>
```

Try **Write**: 27 December goes, and the other days show only their notes changes.

```mockup
title: Changelog in a narrow pane
width: 380
height: 960
<style>.s-bar{flex-wrap:nowrap;gap:var(--size-4-3)}.s-name{margin-inline-end:auto}.s-bar>*{flex:none}.s-bar .hel-tabs{overflow:hidden}.s-body a{color:var(--link-color)}.s-body{display:grid;gap:var(--size-4-4);max-width:760px;margin:auto;padding:var(--size-4-3)}.s-body>*{min-width:0}.s-text{color:var(--text-muted);line-height:var(--line-height-normal)}.s-text p,.s-body ul{margin:0}.s-body h2{margin:0;font-size:var(--font-ui-large)}.s-stack{display:grid;gap:var(--size-4-2)}.s-end{margin-inline-start:auto}.hel-card-head{display:flex;align-items:center;gap:var(--size-4-2)}</style><div class="hel-toolbar s-bar"><b class="s-name">helenite</b><button class="hel-button is-icon clickable-icon" aria-label="Pages" title="Pages"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/></svg></span></button></div><div class="s-body"><section class="hel-hero"><h1 class="hel-hero-title">Changelog</h1><p class="hel-hero-lead">What changed, newest first.</p><div class="hel-hero-actions"></div></section><div><div class="hel-segmented" role="group" aria-label="Area"><button type="button" class="hel-segment" aria-pressed="true">All</button><button type="button" class="hel-segment" aria-pressed="false">Plan</button><button type="button" class="hel-segment" aria-pressed="false">Agents</button><button type="button" class="hel-segment" aria-pressed="false">Build</button><button type="button" class="hel-segment" aria-pressed="false">Write</button></div></div><div class="s-stack" id="log"><div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">27 December 2026</div></div><div class="hel-card-body"><ul><li data-area="plan">Comment on a line in Changes, and send all your comments to the ticket at once. See <a href="#">Git</a>.</li></ul></div></div><div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">25 December 2026</div></div><div class="hel-card-body"><ul><li data-area="agents">Type @ in a session's message box to point at a file. See <a href="#">Chat</a>.</li><li data-area="write">Fold a section of a note at its heading. See <a href="#">Editor</a>.</li><li data-area="plan">Move several tickets to Up next with one yes. See <a href="#">Work queue</a>.</li></ul></div></div><div class="hel-card is-prose"><div class="hel-card-head"><div class="hel-card-title">23 December 2026</div></div><div class="hel-card-body"><ul><li data-area="write">Note history keeps the changes to your notes for 30 days. See <a href="#">Note history</a>.</li><li data-area="build">An app can offer a side drawer you can resize. See <a href="#">Design system</a>.</li></ul></div></div></div></div><script>const s=[...document.querySelectorAll('.hel-segment')];for(const b of s)b.addEventListener('click',()=>{for(const x of s)x.setAttribute('aria-pressed',x===b);const k=b.textContent.toLowerCase();for(const c of document.querySelectorAll('#log .hel-card')){let n=0;for(const l of c.querySelectorAll('li')){l.hidden=k!=='all'&&l.dataset.area!==k;if(!l.hidden)n++}c.hidden=!n}})</script>
```

```mockup
title: The newest change on Home
width: 900
height: 330
<style>.s-bar{flex-wrap:nowrap;gap:var(--size-4-3)}.s-name{margin-inline-end:auto}.s-bar>*{flex:none}.s-bar .hel-tabs{overflow:hidden}.s-body a{color:var(--link-color)}.s-body{display:grid;gap:var(--size-4-4);max-width:760px;margin:auto;padding:var(--size-4-3)}.s-body>*{min-width:0}.s-text{color:var(--text-muted);line-height:var(--line-height-normal)}.s-text p,.s-body ul{margin:0}.s-body h2{margin:0;font-size:var(--font-ui-large)}.s-stack{display:grid;gap:var(--size-4-2)}.s-end{margin-inline-start:auto}.hel-card-head{display:flex;align-items:center;gap:var(--size-4-2)}</style><div class="hel-toolbar s-bar"><b class="s-name">helenite</b><div class="hel-tabs" role="tablist"><button class="hel-tab is-active" role="tab">Home</button><button class="hel-tab" role="tab">Demo</button><button class="hel-tab" role="tab">Features</button><button class="hel-tab" role="tab">Library</button><button class="hel-tab" role="tab">Changelog</button><button class="hel-tab" role="tab">Docs</button></div><button class="hel-button is-primary mod-cta">Get Helenite</button></div><div class="s-body"><section class="hel-hero"><h1 class="hel-hero-title">Work with your harness, not around it</h1><p class="hel-hero-lead">Helenite brings Claude Code, Codex and other coding agents into the place where you plan, write and build.</p><div class="hel-hero-actions"><button class="hel-button is-primary mod-cta">Get Helenite</button><button class="hel-button">Try the demo</button></div></section><div style="text-align:center"><button class="hel-button" title="Open the changelog">New: comment on a line in Changes <span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></span></button></div></div>
```

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Areas | Plan, Agents, Build, Write: the docs' own tabs | Tags such as "new" and "fixed", which do not say what it is about |
| Placement | One row above the list | A menu in the bar |
| Icon or text | Words: four areas have no clear icons | |
| In the file | Each line starts with its area in bold, which also reads well in the docs | A second file only for the site |
| When empty | "Nothing here yet." for an area with no entry. A line with no area shows under All | Hiding the area |
| Back and Forward | The area is part of the page's address | Losing it on Back |

## Where it is built

In this repository.

| Need | Where it is |
| --- | --- |
| The entries | `docs/site/start/changelog.mdx`, which the docs show too |
| Reading them | `asUpdates` and `entriesIn` in `packages/helenite-site-app/vite.changelog.mjs` |
| The list | `Changelog` and `Update` in `src/extra/sections.jsx` |
| The areas | `segmented` from `@helenite/ui-kit` |
| The address | The route in `src/App.jsx`. It passes on only `page`, `look` and the demo's keys, so `area` is added |
| Links to a docs page | `api.workspace.openApp(id, { params })`, with Helenite Docs in `uses.opens` of `app.md` |

The idea "Site links" makes the same docs links work. Whichever is built second reuses the first.

## Not in the first version

- Search in the changelog, and a feed to subscribe to.
- Writing entries from finished tickets by itself.
- Version numbers: entries stay dated.
