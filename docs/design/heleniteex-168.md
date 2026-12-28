# New in the docs

Helenite Docs shows what you can do now that you could not do when you last looked. **To approve it, move its ticket to Up next.**

## Why

Helenite changes faster than anyone can follow. In the last 7 days the docs gained a page and 67 new headings on older pages, such as "Comment on a line", "Fold a section" and "See what each ticket cost" (counted from git on `main`). Nothing in the app points at them. The changelog is written by hand, and its last entry is 22 December (`docs/site/start/changelog.mdx`).

A new heading in these docs is nearly always a new thing you can do, so the list writes itself.

## What changes

- A **New in the docs** button at the end of the top bar, with a count.
- It opens a list of new pages and new headings, by tab, each with its first sentence. Click one to go to it.
- A dot marks those pages in the contents.
- Opening a page counts its new parts as read. **Mark all as read** clears the rest.

```mockup
title: New in the docs, opened from the button at the top right
width: 900
height: 400
<style>
.lay { display: flex; gap: var(--size-4-4); align-items: flex-start; }
.nav { flex: 0 0 200px; } .pg { flex: 1 1 auto; min-width: 0; }
.search { margin-inline-start: auto; flex: 0 0 130px; min-width: 0; } .search.grow { flex: 1 1 auto; }
.hel-toolbar { flex-wrap: nowrap; } .hel-toolbar .hel-tabs { margin-bottom: 0; overflow: hidden; flex: 0 0 auto; }
.count { color: var(--text-muted); font-size: var(--font-ui-small); margin: 0 0 var(--size-4-2); }
mark { background: var(--text-highlight-bg); color: inherit; }
.head { display: flex; align-items: center; justify-content: space-between; gap: var(--size-4-2); }
.hel-toc-item .hel-status-dot { display: inline-block; vertical-align: middle; margin-inline-start: var(--size-4-1); }
</style>
<div class="hel-toolbar is-sticky" role="toolbar"><strong>Helenite Docs</strong><div class="hel-tabs" role="tablist"><button class="hel-tab">Start</button><button class="hel-tab">Write</button><button class="hel-tab">Agents</button><button class="hel-tab is-active">Ship</button><button class="hel-tab">Build</button></div><div class="search"><div class="search-input-container"><input type="search" class="hel-input hel-search" value="" placeholder="Search docs" aria-label="Search docs"></div></div><button class="hel-button is-icon clickable-icon hel-has-overlay-badge is-active" aria-label="New in the docs" title="New in the docs" aria-pressed="true"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3z"/></svg></span><span class="hel-count-badge is-accent is-overlay"><span>4</span></span></button></div><div class="hel-page lay"><div class="nav"><nav class="hel-toc is-panel"><div class="hel-toc-panel"><div class="hel-toc-head"><span class="hel-toc-title">Plan and ship</span></div><ol class="hel-toc-list"><li><button class="hel-toc-item"><span class="hel-toc-text">Work Queue </span></button></li><li><button class="hel-toc-item"><span class="hel-toc-text">Write and order tickets </span></button></li><li><button class="hel-toc-item"><span class="hel-toc-text">Git manager <span class="hel-status-dot is-accent" role="img" aria-label="New" title="New"></span></span></button></li><li><button class="hel-toc-item"><span class="hel-toc-text">Accounts </span></button></li><li><button class="hel-toc-item"><span class="hel-toc-text">Usage and logs <span class="hel-status-dot is-accent" role="img" aria-label="New" title="New"></span></span></button></li></ol></div></nav></div><section class="pg"><div class="head"><p class="count">4 new since 24 December</p><button class="hel-button is-icon clickable-icon " aria-label="Mark all as read" title="Mark all as read" ><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 7 17l-5-5"/><path d="m22 10-7.5 7.5L13 16"/></svg></span></button></div><div class="hel-list-group"><div class="hel-list-group-header" role="button" tabindex="0"><span class="hel-list-group-title">Plan and ship</span><span class="hel-list-group-count">2</span></div><div class="hel-list-group-body"><div class="hel-list-row has-sub has-sub-lines" style="--hel-list-row-sub-lines: 2" role="button" tabindex="0"><div class="hel-list-row-title">Comment on a line</div><div class="hel-list-row-meta">Git manager</div><div class="hel-list-row-sub">Click a line in Changes, write what is wrong and send it to the session that wrote it.</div></div><div class="hel-list-row has-sub has-sub-lines" style="--hel-list-row-sub-lines: 2" role="button" tabindex="0"><div class="hel-list-row-title">See what each ticket cost</div><div class="hel-list-row-meta">Usage and logs</div><div class="hel-list-row-sub">Ticket costs matches the cost of model calls to your work queue tickets.</div></div></div></div><div class="hel-list-group"><div class="hel-list-group-header" role="button" tabindex="0"><span class="hel-list-group-title">Write</span><span class="hel-list-group-count">2</span></div><div class="hel-list-group-body"><div class="hel-list-row has-sub has-sub-lines" style="--hel-list-row-sub-lines: 2" role="button" tabindex="0"><div class="hel-list-row-title">Note history</div><div class="hel-list-row-meta">New page</div><div class="hel-list-row-sub">See earlier versions of a note and bring one back.</div></div><div class="hel-list-row has-sub has-sub-lines" style="--hel-list-row-sub-lines: 2" role="button" tabindex="0"><div class="hel-list-row-title">Fold a section</div><div class="hel-list-row-meta">Editing modes</div><div class="hel-list-row-sub">Click the arrow beside a heading to hide what is under it.</div></div></div></div></section></div>
```

```mockup
title: The same screen in a narrow pane
width: 380
height: 480
<style>
.lay { display: flex; gap: var(--size-4-4); align-items: flex-start; }
.nav { flex: 0 0 200px; } .pg { flex: 1 1 auto; min-width: 0; }
.search { margin-inline-start: auto; flex: 0 0 130px; min-width: 0; } .search.grow { flex: 1 1 auto; }
.hel-toolbar { flex-wrap: nowrap; } .hel-toolbar .hel-tabs { margin-bottom: 0; overflow: hidden; flex: 0 0 auto; }
.count { color: var(--text-muted); font-size: var(--font-ui-small); margin: 0 0 var(--size-4-2); }
mark { background: var(--text-highlight-bg); color: inherit; }
.head { display: flex; align-items: center; justify-content: space-between; gap: var(--size-4-2); }
.hel-toc-item .hel-status-dot { display: inline-block; vertical-align: middle; margin-inline-start: var(--size-4-1); }
</style>
<div class="hel-toolbar is-sticky" role="toolbar"><button class="hel-button is-icon clickable-icon " aria-label="Contents" title="Contents" ><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg></span></button><div class="search grow"><div class="search-input-container"><input type="search" class="hel-input hel-search" value="" placeholder="Search docs" aria-label="Search docs"></div></div><button class="hel-button is-icon clickable-icon hel-has-overlay-badge is-active" aria-label="New in the docs" title="New in the docs" aria-pressed="true"><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3z"/></svg></span><span class="hel-count-badge is-accent is-overlay"><span>4</span></span></button></div><div class="hel-page"><div class="head"><p class="count">4 new since 24 December</p><button class="hel-button is-icon clickable-icon " aria-label="Mark all as read" title="Mark all as read" ><span class="hel-button-icon"><svg class="svg-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 7 17l-5-5"/><path d="m22 10-7.5 7.5L13 16"/></svg></span></button></div><div class="hel-list-group"><div class="hel-list-group-header" role="button" tabindex="0"><span class="hel-list-group-title">Plan and ship</span><span class="hel-list-group-count">2</span></div><div class="hel-list-group-body"><div class="hel-list-row has-sub has-sub-lines" style="--hel-list-row-sub-lines: 2" role="button" tabindex="0"><div class="hel-list-row-title">Comment on a line</div><div class="hel-list-row-meta">Git manager</div><div class="hel-list-row-sub">Click a line in Changes, write what is wrong and send it to the session that wrote it.</div></div><div class="hel-list-row has-sub has-sub-lines" style="--hel-list-row-sub-lines: 2" role="button" tabindex="0"><div class="hel-list-row-title">See what each ticket cost</div><div class="hel-list-row-meta">Usage and logs</div><div class="hel-list-row-sub">Ticket costs matches the cost of model calls to your work queue tickets.</div></div></div></div><div class="hel-list-group"><div class="hel-list-group-header" role="button" tabindex="0"><span class="hel-list-group-title">Write</span><span class="hel-list-group-count">2</span></div><div class="hel-list-group-body"><div class="hel-list-row has-sub has-sub-lines" style="--hel-list-row-sub-lines: 2" role="button" tabindex="0"><div class="hel-list-row-title">Note history</div><div class="hel-list-row-meta">New page</div><div class="hel-list-row-sub">See earlier versions of a note and bring one back.</div></div><div class="hel-list-row has-sub has-sub-lines" style="--hel-list-row-sub-lines: 2" role="button" tabindex="0"><div class="hel-list-row-title">Fold a section</div><div class="hel-list-row-meta">Editing modes</div><div class="hel-list-row-sub">Click the arrow beside a heading to hide what is under it.</div></div></div></div></div>
```

Look at the count on the button, the dots in the contents and the list.

## Decisions to lock

| Decision | Choice | Not chosen |
| --- | --- | --- |
| What counts as new | A new page, or a new heading on a page. "Open it", "Settings", "Limits" and "Related" never count | Any changed text: a change of wording touched most pages this week |
| Placement | Last icon in the bar, `sparkles`, with a tooltip | A banner on every page |
| First time you open it | Nothing is new; it starts counting from then | All 85 pages marked new |
| Nothing new | The button has no count, and the list says "Nothing new since 24 December" | Hiding the button, which moves the bar |
| The changelog | Stays as it is, for the website | Writing it from this list |

A heading that is only reworded shows as new once. That is the cost of keeping this simple.

## Where it is built

All in this repository, in the renderer at `packages/create-helenite/templates/app-docs/src/docs`, turned on by `packages/helenite-docs-app/src/App.jsx`:

- The build already gives each page its `headings` and `sections` (`vite.docs-index.mjs`), so a comparison needs no git and no network.
- What you have seen is kept with `api.store.get` and `api.store.set`, which need no permission (`docs/site/build/app-api.mdx`). The Docs app still asks for nothing.
- The list is a screen in the route, so Back and Forward walk it.
- Count: `ui.countBadge` with `overlay`. List: `ui.listGroup` and `ui.listRow`. The dot in the contents is new: `ui.toc` items get an optional dot.

## Not in the first version

- The website, notes that embed a docs page, and other docs projects.
- One count shared by all projects. An app's store is kept in each project, so each counts for itself.
- A notice outside the Docs app.
