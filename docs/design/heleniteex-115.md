# Outline

A side pane with the headings of the note you are in: see where you are, click to go there. **To approve it, move its ticket to Up next.**

## Why

Agents write long notes: designs, plans, reviews. In this vault 181 of 394 notes have eight headings or more, and the only way to the part you want is to scroll. "Outline" is on the list of what Obsidian has and Helenite does not (`docs/site/help/obsidian.mdx`), and plugins that open that pane "get the data but no pane".

Search and Find in note take you to words you already know. An outline shows what is there.

## What changes

- An **Outline** pane in the right side bar. It follows the note you are in, while you read and while you write.
- The section at the top of the note is marked, and the mark moves as you scroll.
- A click takes the note to that heading.
- New and changed headings show up as you type them.

```mockup
title: Beside a long note
width: 820
height: 430
<style>
.two{display:flex;height:100%}.note{flex:1;min-width:0;padding:var(--size-4-6);overflow:hidden}.note>:first-child{margin-top:0}
.pane{padding:var(--size-4-3);min-width:0}.two .pane{flex:0 0 300px;box-sizing:border-box;border-inline-start:1px solid var(--background-modifier-border);background:var(--background-secondary)}
</style><div class="two"><div class="note markdown-rendered"><h3>Paying the deposit</h3><p>A member pays 20 when they book and gets it back when the boat is home and dry. Nobody has to hand over cash at the pier.</p><h2>Reminders</h2><p>One message the evening before, and one more only when something changed.</p><h3>The evening before</h3><p>It says which boat, when, and who else is coming.</p></div><div class="pane"><nav class="hel-toc is-panel" aria-label="Outline"><div class="hel-toc-panel"><div class="hel-toc-head"><button type="button" class="hel-toc-toggle" aria-expanded="true"><span class="hel-toc-chevron"><svg class="svg-icon lucide-chevron-down" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span><span class="hel-toc-title">Outline</span></button></div><ol class="hel-toc-list"><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:0" title="Boat club booking"><span class="hel-toc-text">Boat club booking</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:1" title="Why"><span class="hel-toc-text">Why</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:1" title="What members see"><span class="hel-toc-text">What members see</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:2" title="Picking a boat"><span class="hel-toc-text">Picking a boat</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:2" title="A boat that is out for repair"><span class="hel-toc-text">A boat that is out for repair</span></button></li><li><button type="button" class="hel-toc-item is-active" style="--hel-toc-depth:2" title="Paying the deposit" aria-current=location><span class="hel-toc-text">Paying the deposit</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:1" title="Reminders"><span class="hel-toc-text">Reminders</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:2" title="The evening before"><span class="hel-toc-text">The evening before</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:2" title="When the wind is too strong to go out on the lake"><span class="hel-toc-text">When the wind is too strong to go out on the lake</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:1" title="Decisions to lock"><span class="hel-toc-text">Decisions to lock</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:1" title="Not in the first version"><span class="hel-toc-text">Not in the first version</span></button></li></ol></div></nav></div></div>
```

Look at the marked line: it is the section at the top of the note on the left.

```mockup
title: The pane on its own, narrow
width: 380
height: 400
<style>
.two{display:flex;height:100%}.note{flex:1;min-width:0;padding:var(--size-4-6);overflow:hidden}.note>:first-child{margin-top:0}
.pane{padding:var(--size-4-3);min-width:0}.two .pane{flex:0 0 300px;box-sizing:border-box;border-inline-start:1px solid var(--background-modifier-border);background:var(--background-secondary)}
</style><div class="pane"><nav class="hel-toc is-panel" aria-label="Outline"><div class="hel-toc-panel"><div class="hel-toc-head"><button type="button" class="hel-toc-toggle" aria-expanded="true"><span class="hel-toc-chevron"><svg class="svg-icon lucide-chevron-down" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span><span class="hel-toc-title">Outline</span></button></div><ol class="hel-toc-list"><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:0" title="Boat club booking"><span class="hel-toc-text">Boat club booking</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:1" title="Why"><span class="hel-toc-text">Why</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:1" title="What members see"><span class="hel-toc-text">What members see</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:2" title="Picking a boat"><span class="hel-toc-text">Picking a boat</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:2" title="A boat that is out for repair"><span class="hel-toc-text">A boat that is out for repair</span></button></li><li><button type="button" class="hel-toc-item is-active" style="--hel-toc-depth:2" title="Paying the deposit" aria-current=location><span class="hel-toc-text">Paying the deposit</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:1" title="Reminders"><span class="hel-toc-text">Reminders</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:2" title="The evening before"><span class="hel-toc-text">The evening before</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:2" title="When the wind is too strong to go out on the lake"><span class="hel-toc-text">When the wind is too strong to go out on the lake</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:1" title="Decisions to lock"><span class="hel-toc-text">Decisions to lock</span></button></li><li><button type="button" class="hel-toc-item" style="--hel-toc-depth:1" title="Not in the first version"><span class="hel-toc-text">Not in the first version</span></button></li></ol></div></nav></div>
```

Look at the long heading: it stays on one line, and hovering shows all of it.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | A pane in the right side bar, opened by the command "Outline: Show" | A list inside every note, which takes width from the text |
| Look | The contents list of the design system, the same one the docs pages use | A new tree |
| Icon or text | Text only. The tab's icon is `list-tree` | An icon for each level |
| Long headings | One line, the rest on hover | Wrapping, which hides the shape of the note |
| Empty | "No headings in this note." With no note open: "Open a note to see its headings." | A blank pane |
| Tab without a note | The last note's outline stays | Clearing the pane each time you look at the board |

## Where it is built

A plugin in this repository, `catalog/plugins/outline`. Checked in the code of the helenite repository:

- `metadataCache.getFileCache(file).headings` has each heading with its level and line, and `openOutline` already opens a view of type `outline` once one is registered (`packages/obsidian-api/src/compat/core-panes.ts`).
- `setEphemeralState({ line })` on a note's view scrolls to a line in both modes (`packages/obsidian-api/src/workspace/markdown-view.ts`). It puts the line in the middle of the pane.
- `ui.toc` draws the list, marks an entry and says which was clicked (`packages/ui/src/toc.ts`).
- Following the scroll reads the note's own scroll area, which Find in note already does (`catalog/plugins/find-bar/src/finder.ts`).

## Not in the first version

Folding, a filter box, dragging a heading to move its section, and the docs you open from a ticket, which are not ordinary notes.

## As built

- A clicked heading stays marked until you move the note by hand. `setEphemeralState` puts it mid-pane, so "the section at the top" would otherwise be the one before it.
- The full heading shows in Helenite's tooltip (`setTooltip`), not a bare `title` attribute.
- Typed headings show once the note is saved, a moment after you stop.
