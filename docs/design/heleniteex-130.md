# Notes in notes

A note embedded in another one shows when you read it, and `#Heading` shows only that part. **To approve it, move its ticket to Up next.**

## Why

`![[Meeting notes]]` puts one note inside another, but only while you edit. The docs say so: "Reading view does not draw note embeds" and "An embed with `#Heading` or `#^block` draws the whole note" (`docs/site/write/embeds.mdx`, Limits).

It matters more since every page opens in reading view (HELENITE-686): the place of an embedded note is now blank, with nothing to say that something is missing. A plan that embeds the decisions from a meeting reads as if there were none. Pictures had the same gap, and Pictures in notes closed it (HELENITEEX-106).

## What changes

| You write | Reading view shows |
| --- | --- |
| `![[Meeting notes]]` | The whole note, without its properties |
| `![[Meeting notes#Decisions]]` | That heading and what is under it |
| `![[Meeting notes#^actions]]` | That one paragraph or list |
| The name of a note that is not there | "Meeting notes could not be found" |

```mockup
title: A note with two others in it
width: 760
height: 510
<style>
.stage{padding:var(--size-4-2)}.stage>.markdown-preview-view{padding:0}
.note-embeds-head{display:flex;align-items:center;justify-content:space-between;gap:var(--size-4-2)}
.note-embeds-head>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.markdown-embed{margin-block:var(--size-4-4)}
.markdown-embed .markdown-rendered>:first-child{margin-top:0}.markdown-embed .markdown-rendered>:last-child{margin-bottom:0}
</style>
<div class="stage"><div class="markdown-preview-view markdown-rendered">
<h1>Spring planting</h1>
<p>We start in the second week of March. What we agreed:</p>
<div class="internal-embed markdown-embed is-loaded"><div class="note-embeds-head"><span class="hel-status-text is-default">Garden meeting 4 December › Decisions</span><button class="hel-button is-icon clickable-icon " aria-label="Open Garden meeting 4 December" title="Open Garden meeting 4 December" ><span class="hel-button-icon"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></span></button></div><div class="markdown-embed-content"><div class="markdown-rendered"><h2>Decisions</h2><ul><li>Two raised beds for tomatoes, one for herbs</li><li>Water from the <a class="internal-link" href="#">rain barrel</a> first</li></ul></div></div></div>
<p>What is still open:</p>
<div class="internal-embed markdown-embed is-loaded"><div class="note-embeds-head"><span class="hel-status-text is-default">Shopping list</span><button class="hel-button is-icon clickable-icon " aria-label="Open Shopping list" title="Open Shopping list" ><span class="hel-button-icon"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></span></button></div><div class="markdown-embed-content"><div class="markdown-rendered"><ul class="contains-task-list"><li class="task-list-item is-checked" data-task="x"><input class="task-list-item-checkbox" type="checkbox" disabled checked>Seed trays</li><li class="task-list-item" data-task=" "><input class="task-list-item-checkbox" type="checkbox" disabled>Twelve bags of compost</li><li class="task-list-item" data-task=" "><input class="task-list-item-checkbox" type="checkbox" disabled>Labels</li></ul></div></div></div>
<p><span class="hel-status-text is-default">Frost dates could not be found</span></p>
</div></div>
```

Look at the line above each embed: it names the note, and the arrow opens it at that part.

```mockup
title: The same note, narrow
width: 380
height: 590
<style>
.stage{padding:var(--size-4-2)}.stage>.markdown-preview-view{padding:0}
.note-embeds-head{display:flex;align-items:center;justify-content:space-between;gap:var(--size-4-2)}
.note-embeds-head>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.markdown-embed{margin-block:var(--size-4-4)}
.markdown-embed .markdown-rendered>:first-child{margin-top:0}.markdown-embed .markdown-rendered>:last-child{margin-bottom:0}
</style>
<div class="stage"><div class="markdown-preview-view markdown-rendered">
<h1>Spring planting</h1>
<p>We start in the second week of March. What we agreed:</p>
<div class="internal-embed markdown-embed is-loaded"><div class="note-embeds-head"><span class="hel-status-text is-default">Garden meeting 4 December › Decisions</span><button class="hel-button is-icon clickable-icon " aria-label="Open Garden meeting 4 December" title="Open Garden meeting 4 December" ><span class="hel-button-icon"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></span></button></div><div class="markdown-embed-content"><div class="markdown-rendered"><h2>Decisions</h2><ul><li>Two raised beds for tomatoes, one for herbs</li><li>Water from the <a class="internal-link" href="#">rain barrel</a> first</li></ul></div></div></div>
<p>What is still open:</p>
<div class="internal-embed markdown-embed is-loaded"><div class="note-embeds-head"><span class="hel-status-text is-default">Shopping list</span><button class="hel-button is-icon clickable-icon " aria-label="Open Shopping list" title="Open Shopping list" ><span class="hel-button-icon"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></span></button></div><div class="markdown-embed-content"><div class="markdown-rendered"><ul class="contains-task-list"><li class="task-list-item is-checked" data-task="x"><input class="task-list-item-checkbox" type="checkbox" disabled checked>Seed trays</li><li class="task-list-item" data-task=" "><input class="task-list-item-checkbox" type="checkbox" disabled>Twelve bags of compost</li><li class="task-list-item" data-task=" "><input class="task-list-item-checkbox" type="checkbox" disabled>Labels</li></ul></div></div></div>
<p><span class="hel-status-text is-default">Frost dates could not be found</span></p>
</div></div>
```

A long name is cut with an ellipsis; the arrow stays.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Look | The theme's own line at the left, as while editing | A card with a border |
| Name of the note | A quiet line above it, with an arrow | No name, so that you cannot tell whose text it is |
| Icon or text | The arrow is an icon with a tooltip, "Open Meeting notes" | A word |
| Checkboxes in it | Shown, but you cannot tick them there | Ticking, which today would change the wrong note |
| When the other note changes | It is drawn again | Only when you open the page again |
| A note inside a note inside a note | Three deep, then a link. A note that embeds itself shows a link | No limit |
| Heading not found | "Decisions could not be found in Meeting notes" | The whole note |
| An empty note | Its name, and "This note is empty" | Nothing |
| Its own plugin | Yes, "Notes in notes" | A part of Pictures in notes, which is about files you paste |

## Where it is built

In this repository, as `catalog/plugins/note-embeds`. Every part was found in the code:

- Reading view leaves an empty `span.internal-embed` for each embed (`packages/markdown-render/src/render-inline.ts` in the app). `registerMarkdownPostProcessor` fills it, as `catalog/plugins/note-pictures/src/reading.ts` does for pictures.
- `resolveSubpath` finds a heading or a block, and `MarkdownRenderer.render` draws the text (`packages/obsidian-api`).

## Not in the first version

The same heading rule while you edit, which the app's editor draws; notes embedded in a ticket's docs, where Helenite runs no plugin code of this kind; PDF, sound and video in a note; and editing in place.
