# Search notes

A Search pane that finds words inside your notes, and in past agent sessions when you ask it to. **To approve it, move its ticket to Up next.**

## Why

Helenite finds notes by name only. The address bar already offers **Search notes for “…”** on every query, but the docs say what happens next: "without such a plugin the row does nothing" (`docs/site/write/quick-switcher.mdx`). Decisions made with an agent are also hard to find again: this vault alone has about 300 session notes.

## What changes

- **Search notes for “…”** in the address bar works: it opens the pane with your words filled in.
- **Cmd+Shift+F** opens the pane. In the work queue board that key keeps searching tickets.
- Results are grouped by note, with the matching lines. A click opens the note.
- Agent sessions (`Chats/`) are left out until you turn them on, because they would bury your notes.

```mockup
title: Search in a tab
width: 900
height: 380
<style>
.sr{padding:var(--size-4-3);max-width:760px;margin:0 auto}
.top{display:flex;align-items:center;gap:var(--size-4-1);margin-bottom:var(--size-4-2)}
.top .hel-search{flex:1;min-width:0}
.sum{color:var(--text-muted);font-size:var(--font-ui-small);margin-bottom:var(--size-4-2)}
.hit{padding:var(--size-2-2) var(--size-4-2) var(--size-2-2) var(--size-4-6);font-size:var(--font-ui-small);color:var(--text-muted);line-height:var(--line-height-tight);border-radius:var(--radius-s);overflow-wrap:anywhere}
.hit:hover{background:var(--background-modifier-hover)}
.hit mark{background:var(--text-highlight-bg);color:var(--text-normal);border-radius:var(--radius-s)}
.is-on{color:var(--interactive-accent)}
</style><div class="sr"><div class="top"><input type="search" class="hel-input hel-search" value="offline" placeholder="Search notes" aria-label="Search notes"><button class="hel-button clickable-icon is-icon " aria-label="Match case" title="Match case"><svg class="svg-icon lucide-case-sensitive" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 16 4.039-9.69a.5.5 0 0 1 .923 0L11 16"/><path d="M22 9v7"/><path d="M3.304 13h6.392"/><circle cx="18.5" cy="12.5" r="3.5"/></svg></button><button class="hel-button clickable-icon is-icon " aria-label="Include agent sessions" title="Include agent sessions"><svg class="svg-icon lucide-messages-square" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/><path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1"/></svg></button><button class="hel-button clickable-icon is-icon " aria-label="Collapse all" title="Collapse all"><svg class="svg-icon lucide-chevrons-down-up" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 20 5-5 5 5"/><path d="m7 4 5 5 5-5"/></svg></button></div><div class="sum">7 matches in 3 notes</div>
<div class="hel-list-group "><div class="hel-list-group-header" role="button" tabindex="0"><span class="hel-list-group-chevron collapse-icon"><svg class="svg-icon lucide-chevron-down" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span><span class="hel-list-group-title">Trip planner</span><span class="hel-list-group-count">3</span></div><div class="hel-list-group-body"><div class="hit">The planner has to work <mark>offline</mark>: there is no signal in the valley.</div><div class="hit">Save the map tiles before you leave, so <mark>offline</mark> routes still draw.</div><div class="hit">- [ ] Test <mark>offline</mark> mode on the phone</div></div></div>
<div class="hel-list-group "><div class="hel-list-group-header" role="button" tabindex="0"><span class="hel-list-group-chevron collapse-icon"><svg class="svg-icon lucide-chevron-down" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span><span class="hel-list-group-title">Decisions</span><span class="hel-list-group-count">2</span></div><div class="hel-list-group-body"><div class="hit">We keep a copy on the phone, so <mark>offline</mark> edits are not lost.</div><div class="hit">Not chosen: a web page, because it needs the network and fails <mark>offline</mark>.</div></div></div>
<div class="hel-list-group is-collapsed"><div class="hel-list-group-header" role="button" tabindex="0"><span class="hel-list-group-chevron collapse-icon"><svg class="svg-icon lucide-chevron-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span><span class="hel-list-group-title">Release checklist</span><span class="hel-list-group-count">2</span></div></div></div>
```

Look at the three icons beside the box: match case, include agent sessions, collapse all.

```mockup
title: Search in the left panel
width: 380
height: 440
<style>
.sr{padding:var(--size-4-3);max-width:760px;margin:0 auto}
.top{display:flex;align-items:center;gap:var(--size-4-1);margin-bottom:var(--size-4-2)}
.top .hel-search{flex:1;min-width:0}
.sum{color:var(--text-muted);font-size:var(--font-ui-small);margin-bottom:var(--size-4-2)}
.hit{padding:var(--size-2-2) var(--size-4-2) var(--size-2-2) var(--size-4-6);font-size:var(--font-ui-small);color:var(--text-muted);line-height:var(--line-height-tight);border-radius:var(--radius-s);overflow-wrap:anywhere}
.hit:hover{background:var(--background-modifier-hover)}
.hit mark{background:var(--text-highlight-bg);color:var(--text-normal);border-radius:var(--radius-s)}
.is-on{color:var(--interactive-accent)}
</style><div class="sr"><div class="top"><input type="search" class="hel-input hel-search" value="offline" placeholder="Search notes" aria-label="Search notes"><button class="hel-button clickable-icon is-icon " aria-label="Match case" title="Match case"><svg class="svg-icon lucide-case-sensitive" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 16 4.039-9.69a.5.5 0 0 1 .923 0L11 16"/><path d="M22 9v7"/><path d="M3.304 13h6.392"/><circle cx="18.5" cy="12.5" r="3.5"/></svg></button><button class="hel-button clickable-icon is-icon " aria-label="Include agent sessions" title="Include agent sessions"><svg class="svg-icon lucide-messages-square" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/><path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1"/></svg></button><button class="hel-button clickable-icon is-icon " aria-label="Collapse all" title="Collapse all"><svg class="svg-icon lucide-chevrons-down-up" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 20 5-5 5 5"/><path d="m7 4 5 5 5-5"/></svg></button></div><div class="sum">7 matches in 3 notes</div>
<div class="hel-list-group "><div class="hel-list-group-header" role="button" tabindex="0"><span class="hel-list-group-chevron collapse-icon"><svg class="svg-icon lucide-chevron-down" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span><span class="hel-list-group-title">Trip planner</span><span class="hel-list-group-count">3</span></div><div class="hel-list-group-body"><div class="hit">The planner has to work <mark>offline</mark>: there is no signal in the valley.</div><div class="hit">Save the map tiles before you leave, so <mark>offline</mark> routes still draw.</div><div class="hit">- [ ] Test <mark>offline</mark> mode on the phone</div></div></div>
<div class="hel-list-group "><div class="hel-list-group-header" role="button" tabindex="0"><span class="hel-list-group-chevron collapse-icon"><svg class="svg-icon lucide-chevron-down" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span><span class="hel-list-group-title">Decisions</span><span class="hel-list-group-count">2</span></div><div class="hel-list-group-body"><div class="hit">We keep a copy on the phone, so <mark>offline</mark> edits are not lost.</div><div class="hit">Not chosen: a web page, because it needs the network and fails <mark>offline</mark>.</div></div></div>
<div class="hel-list-group is-collapsed"><div class="hel-list-group-header" role="button" tabindex="0"><span class="hel-list-group-chevron collapse-icon"><svg class="svg-icon lucide-chevron-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span><span class="hel-list-group-title">Release checklist</span><span class="hel-list-group-count">2</span></div></div></div>
```

The same view, with the lines wrapped. Nothing is taken away.

```mockup
title: Nothing found
width: 380
height: 160
<style>
.sr{padding:var(--size-4-3);max-width:760px;margin:0 auto}
.top{display:flex;align-items:center;gap:var(--size-4-1);margin-bottom:var(--size-4-2)}
.top .hel-search{flex:1;min-width:0}
.sum{color:var(--text-muted);font-size:var(--font-ui-small);margin-bottom:var(--size-4-2)}
.hit{padding:var(--size-2-2) var(--size-4-2) var(--size-2-2) var(--size-4-6);font-size:var(--font-ui-small);color:var(--text-muted);line-height:var(--line-height-tight);border-radius:var(--radius-s);overflow-wrap:anywhere}
.hit:hover{background:var(--background-modifier-hover)}
.hit mark{background:var(--text-highlight-bg);color:var(--text-normal);border-radius:var(--radius-s)}
.is-on{color:var(--interactive-accent)}
</style><div class="sr"><div class="top"><input type="search" class="hel-input hel-search" value="ofline" placeholder="Search notes" aria-label="Search notes"><button class="hel-button clickable-icon is-icon " aria-label="Match case" title="Match case"><svg class="svg-icon lucide-case-sensitive" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 16 4.039-9.69a.5.5 0 0 1 .923 0L11 16"/><path d="M22 9v7"/><path d="M3.304 13h6.392"/><circle cx="18.5" cy="12.5" r="3.5"/></svg></button><button class="hel-button clickable-icon is-icon " aria-label="Include agent sessions" title="Include agent sessions"><svg class="svg-icon lucide-messages-square" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/><path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1"/></svg></button><button class="hel-button clickable-icon is-icon " aria-label="Collapse all" title="Collapse all"><svg class="svg-icon lucide-chevrons-down-up" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 20 5-5 5 5"/><path d="m7 4 5 5 5-5"/></svg></button></div><div class="hel-empty-state">No note contains “ofline”. Agent sessions were not searched.</div></div>
```

The empty state says when sessions were left out, so you know where else to look.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | Left panel, where Obsidian has it. It can be dragged to a tab | A pop-up: you lose the results when you open one |
| Agent sessions | Off at first, one icon turns them on, and it is remembered | Always on: 300 sessions would come first |
| Matching | All the words, in any order; "quotes" for a phrase | Obsidian's operators such as `path:` and `tag:`, later if you miss them |
| How it searches | Reads the notes as you type | A saved index: faster in a huge vault, but more to keep right |
| When empty | The box alone, with the cursor in it | Recent searches |

## Where it is built

A plugin in this repository, `catalog/plugins/search`. Checked in the code:

- Helenite's built-in search stub opens a view of type `search` in the left panel and calls its `setQuery` (`packages/obsidian-api/src/compat/core-nav.ts` in the helenite repository). The plugin registers that view, so the address bar needs no change.
- Cmd+Shift+F is already set for the command `global-search:open` (`default-hotkeys.ts`). The build adds that command, and checks that the queue board keeps its own use of the key.
- Text comes from `vault.cachedRead`. The build measures it on this vault with sessions on, and stops at 200 notes with a line saying so.

If you use the Omnisearch plugin, keep one of the two on: both answer the same key.

## Not in the first version

Replace, search across projects, tickets and docs, and handing the results to an agent.
