# Linked from

A side pane that shows which tickets, notes and agent sessions point at the note you have open. **To approve it, move its ticket to Up next.**

## Why

You open a design or a plan and want to know what became of it. The note cannot tell you: this one says "move its ticket to Up next", and has no way to the ticket. Tickets do know their documents (385 tickets in your queue link at least one), but only in that direction.

Notes have the same gap. "There is no backlinks pane" is a limit on five pages of the docs, among them `docs/site/write/links.mdx`. Link suggestions (HELENITEEX-96) just made links easy to write, so following them back is the missing half.

## What changes

- A **Linked from** pane in the right side bar. It follows the note you are in.
- **Tickets** whose documents include this note, each with its lane. A click opens the ticket, where you can approve it.
- **Notes** that link here, each with the line the link is in. A click opens the note at that line.
- **Sessions** that link here come last, apart from your own notes.

```mockup
title: Beside a design note
width: 820
height: 370
<style>
.two{display:flex;height:100%}
.note{flex:1;min-width:0;padding:var(--size-4-6);font-size:var(--font-text-size);line-height:var(--line-height-normal)}
.note h2{margin-top:0}
.pane{padding:var(--size-4-3);min-width:0}
.two .pane{flex:0 0 330px;border-left:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.pane .hel-heading{margin-top:var(--size-4-3)}
.pane .hel-heading:first-child{margin-top:0}
</style><div class="two"><div class="note"><h2>Packing list</h2><p>One list per trip, made from what you packed last time.</p><h4>What changes</h4><p>Each trip gets a Packing tab. Tick things off as they go in the car, and what you never used is left out next time.</p></div><div class="pane"><div class="hel-heading is-level-3 has-icon"><span class="hel-heading-icon" aria-hidden="true"><svg class="svg-icon lucide-ticket" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/></svg></span><h3 class="hel-heading-title">Tickets</h3><span class="hel-heading-extra">2</span><div class="hel-heading-actions"></div></div><div class="hel-list-row has-sub" title="Build the packing list"><div class="hel-list-row-title">Build the packing list</div><span class="hel-badge is-default hel-list-row-status" title="Backlog">Backlog</span><div class="hel-list-row-sub">TRIPS-12</div></div><div class="hel-list-row has-sub" title="Share a trip with the family"><div class="hel-list-row-title">Share a trip with the family</div><span class="hel-badge is-success hel-list-row-status" title="Done">Done</span><div class="hel-list-row-sub">TRIPS-9</div></div><div class="hel-heading is-level-3 has-icon"><span class="hel-heading-icon" aria-hidden="true"><svg class="svg-icon lucide-file-text" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg></span><h3 class="hel-heading-title">Notes</h3><span class="hel-heading-extra">2</span><div class="hel-heading-actions"></div></div><div class="hel-list-row has-sub" title="Summer plans"><div class="hel-list-row-title">Summer plans</div><div class="hel-list-row-sub">We follow the Packing list for the lake week</div></div><div class="hel-list-row has-sub" title="Things to buy before the lake"><div class="hel-list-row-title">Things to buy before the lake</div><div class="hel-list-row-sub">Tent pegs, see Packing list</div></div><div class="hel-heading is-level-3 has-icon"><span class="hel-heading-icon" aria-hidden="true"><svg class="svg-icon lucide-messages-square" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/><path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1"/></svg></span><h3 class="hel-heading-title">Sessions</h3><span class="hel-heading-extra">1</span><div class="hel-heading-actions"></div></div><div class="hel-list-row has-sub" title="Plan the trip app"><div class="hel-list-row-title">Plan the trip app</div><div class="hel-list-row-meta">14 Dec</div><div class="hel-list-row-sub">Wrote the design in Packing list</div></div></div></div>
```

Look at the first group: the ticket's lane answers "was this built?" without opening anything.

```mockup
title: The pane on its own, narrow
width: 380
height: 370
<style>
.two{display:flex;height:100%}
.note{flex:1;min-width:0;padding:var(--size-4-6);font-size:var(--font-text-size);line-height:var(--line-height-normal)}
.note h2{margin-top:0}
.pane{padding:var(--size-4-3);min-width:0}
.two .pane{flex:0 0 330px;border-left:1px solid var(--background-modifier-border);background:var(--background-secondary)}
.pane .hel-heading{margin-top:var(--size-4-3)}
.pane .hel-heading:first-child{margin-top:0}
</style><div class="pane"><div class="hel-heading is-level-3 has-icon"><span class="hel-heading-icon" aria-hidden="true"><svg class="svg-icon lucide-ticket" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/></svg></span><h3 class="hel-heading-title">Tickets</h3><span class="hel-heading-extra">2</span><div class="hel-heading-actions"></div></div><div class="hel-list-row has-sub" title="Build the packing list"><div class="hel-list-row-title">Build the packing list</div><span class="hel-badge is-default hel-list-row-status" title="Backlog">Backlog</span><div class="hel-list-row-sub">TRIPS-12</div></div><div class="hel-list-row has-sub" title="Share a trip with the family"><div class="hel-list-row-title">Share a trip with the family</div><span class="hel-badge is-success hel-list-row-status" title="Done">Done</span><div class="hel-list-row-sub">TRIPS-9</div></div><div class="hel-heading is-level-3 has-icon"><span class="hel-heading-icon" aria-hidden="true"><svg class="svg-icon lucide-file-text" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg></span><h3 class="hel-heading-title">Notes</h3><span class="hel-heading-extra">2</span><div class="hel-heading-actions"></div></div><div class="hel-list-row has-sub" title="Summer plans"><div class="hel-list-row-title">Summer plans</div><div class="hel-list-row-sub">We follow the Packing list for the lake week</div></div><div class="hel-list-row has-sub" title="Things to buy before the lake"><div class="hel-list-row-title">Things to buy before the lake</div><div class="hel-list-row-sub">Tent pegs, see Packing list</div></div><div class="hel-heading is-level-3 has-icon"><span class="hel-heading-icon" aria-hidden="true"><svg class="svg-icon lucide-messages-square" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/><path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1"/></svg></span><h3 class="hel-heading-title">Sessions</h3><span class="hel-heading-extra">1</span><div class="hel-heading-actions"></div></div><div class="hel-list-row has-sub" title="Plan the trip app"><div class="hel-list-row-title">Plan the trip app</div><div class="hel-list-row-meta">14 Dec</div><div class="hel-list-row-sub">Wrote the design in Packing list</div></div></div>
```

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | A pane in the right side bar, opened by a command | A list at the end of every note |
| Order | Tickets, notes, sessions | One list by date |
| Lane | A word in a badge, as on the ticket itself | An icon: lanes have no clear ones |
| Empty | A group with nothing is hidden. With none at all: "Nothing links to this note yet." | Three empty headings |
| Work queue off | The Tickets group is left out | An error |

## Where it is built

A plugin in this repository, `catalog/plugins/linked-from`. Checked in the code of the helenite repository:

- `metadataCache.getBacklinksForFile` lists the notes that link to a file, with each link's place (`packages/obsidian-api/src/vault/metadata-cache.ts`).
- Helenite's own `openBacklinks` opens a view of type `backlink` once a plugin registers one, so the pane uses that name (`packages/obsidian-api/src/compat/core-panes.ts`).
- A ticket keeps its documents in `docs` as paths. The queue plugin has `snapshot.tickets` and `openTicket(id)` (`plugins/core-work-queue/src/ticket.ts`, `main.ts`). These two are internal, so the call is guarded, as Feedback inbox does.

The main risk is matching a ticket's path to the right note: another project's ticket can name the same path, so the project must match too.

## Not in the first version

Mentions of the note's name that are not links, links going out, an outline, and a graph.
