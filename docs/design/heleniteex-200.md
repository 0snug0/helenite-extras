# Tags

Click a tag to see every note that has it, and pick from your tags as you type `#`. **To approve it, move its ticket to Up next.**

## Why

Tags are drawn as pills, but they do nothing. `docs/site/write/tags.mdx` lists it under Limits:

- "There is no tags pane and no tag search."
- "Clicking a tag does nothing."
- "There is no tag autocompletion as you type."

To find the notes with a tag, that page sends you to another plugin, to an agent, or outside Helenite. `docs/site/help/obsidian.mdx` lists the missing pane too. Helenite already indexes every tag, so only the screen is missing.

Your own projects have few tags today, so this helps most where notes come from Obsidian, or where agents tag what they write.

## What changes

- A **Tags** pane in the right sidebar lists the project's tags with how many notes have each. Click one to open its notes under it.
- Click a tag in a note, and the pane opens at that tag.
- Click a note to open it at the line with the tag. A tag set in the note's properties says "In properties".
- Type `#` and a letter in a note to pick a tag you already use, so `#to-read` does not also become `#toread`.

```mockup
title: A tag clicked in a note
width: 900
height: 460
<style>.tg{display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);box-sizing:border-box;min-width:0}.tg .hd{display:flex;align-items:center;gap:var(--size-4-1)}.tg .hd .search-input-container{flex:1;min-width:0;margin:0}.k1{padding-inline-start:var(--size-4-6)!important}.k2{padding-inline-start:var(--size-4-12)!important}.win{display:grid;grid-template-columns:minmax(0,1fr) 300px;height:430px;box-sizing:border-box;border:1px solid var(--background-modifier-border)}.nt{padding:var(--size-4-6);min-width:0}.nt h2{margin-top:0}.win .tg{border-inline-start:1px solid var(--background-modifier-border);background:var(--background-secondary);overflow-y:auto}</style><div class="win"><div class="nt markdown-rendered"><h2>Hotel in Kyoto</h2><p>Two rooms, 4 to 9 April. Breakfast is included.</p><p>Ask about the late arrival <a class="tag" href="#trip/japan">#trip/japan</a></p><p>Pay the rest by 1 March <a class="tag" href="#money">#money</a></p></div><div class="tg"><div class="hd"><div class="search-input-container"><input type="search" class="hel-input hel-search" placeholder="Filter tags" aria-label="Filter tags"></div><button class="hel-button clickable-icon is-icon" aria-label="Sort: most used first" title="Sort: most used first"><span class="hel-button-icon"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="M11 4h10"/><path d="M11 8h7"/><path d="M11 12h4"/></svg></span></button></div><div><div class="hel-list-row " role="button" tabindex="0" aria-expanded="false" title="#trip"><span class="hel-list-row-icon" aria-hidden="true"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span><div class="hel-list-row-title">#trip</div><span class="hel-list-row-meta">7</span></div><div class="hel-list-row k1 is-active" role="button" tabindex="0" aria-expanded="true" title="#trip/japan"><span class="hel-list-row-icon" aria-hidden="true"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span><div class="hel-list-row-title">#trip/japan</div><span class="hel-list-row-meta">3</span></div><div class="hel-list-row has-sub k2" role="button" tabindex="0" title="Hotel in Kyoto&#10;Ask about the late arrival #trip/japan"><div class="hel-list-row-title">Hotel in Kyoto</div><div class="hel-list-row-sub">Ask about the late arrival #trip/japan</div></div><div class="hel-list-row has-sub k2" role="button" tabindex="0" title="Day plans&#10;In properties"><div class="hel-list-row-title">Day plans</div><div class="hel-list-row-sub">In properties</div></div><div class="hel-list-row has-sub k2" role="button" tabindex="0" title="Rail pass or single tickets&#10;Compare both before March #trip/japan #money"><div class="hel-list-row-title">Rail pass or single tickets</div><div class="hel-list-row-sub">Compare both before March #trip/japan #money</div></div><div class="hel-list-row " role="button" tabindex="0" aria-expanded="false" title="#money"><span class="hel-list-row-icon" aria-hidden="true"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span><div class="hel-list-row-title">#money</div><span class="hel-list-row-meta">3</span></div><div class="hel-list-row " role="button" tabindex="0" aria-expanded="false" title="#to-read"><span class="hel-list-row-icon" aria-hidden="true"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span><div class="hel-list-row-title">#to-read</div><span class="hel-list-row-meta">2</span></div><div class="hel-list-row " role="button" tabindex="0" aria-expanded="false" title="#recipe"><span class="hel-list-row-icon" aria-hidden="true"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span><div class="hel-list-row-title">#recipe</div><span class="hel-list-row-meta">2</span></div></div></div></div>
```

Look at `#trip/japan`: it sits under `#trip`, and its notes open in place.

```mockup
title: Narrow, as a tab
width: 380
height: 420
<style>.tg{display:flex;flex-direction:column;gap:var(--size-4-2);padding:var(--size-4-3);box-sizing:border-box;min-width:0}.tg .hd{display:flex;align-items:center;gap:var(--size-4-1)}.tg .hd .search-input-container{flex:1;min-width:0;margin:0}.k1{padding-inline-start:var(--size-4-6)!important}.k2{padding-inline-start:var(--size-4-12)!important}.win{display:grid;grid-template-columns:minmax(0,1fr) 300px;height:430px;box-sizing:border-box;border:1px solid var(--background-modifier-border)}.nt{padding:var(--size-4-6);min-width:0}.nt h2{margin-top:0}.win .tg{border-inline-start:1px solid var(--background-modifier-border);background:var(--background-secondary);overflow-y:auto}</style><div class="tg"><div class="hd"><div class="search-input-container"><input type="search" class="hel-input hel-search" placeholder="Filter tags" aria-label="Filter tags"></div><button class="hel-button clickable-icon is-icon" aria-label="Sort: most used first" title="Sort: most used first"><span class="hel-button-icon"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="M11 4h10"/><path d="M11 8h7"/><path d="M11 12h4"/></svg></span></button></div><div><div class="hel-list-row " role="button" tabindex="0" aria-expanded="false" title="#trip"><span class="hel-list-row-icon" aria-hidden="true"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span><div class="hel-list-row-title">#trip</div><span class="hel-list-row-meta">7</span></div><div class="hel-list-row  is-active" role="button" tabindex="0" aria-expanded="true" title="#money"><span class="hel-list-row-icon" aria-hidden="true"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span><div class="hel-list-row-title">#money</div><span class="hel-list-row-meta">3</span></div><div class="hel-list-row has-sub k1" role="button" tabindex="0" title="Hotel in Kyoto&#10;Pay the rest by 1 March #money"><div class="hel-list-row-title">Hotel in Kyoto</div><div class="hel-list-row-sub">Pay the rest by 1 March #money</div></div><div class="hel-list-row has-sub k1" role="button" tabindex="0" title="Rail pass or single tickets&#10;Compare both before March #trip/japan #money"><div class="hel-list-row-title">Rail pass or single tickets</div><div class="hel-list-row-sub">Compare both before March #trip/japan #money</div></div><div class="hel-list-row has-sub k1" role="button" tabindex="0" title="What the kitchen would cost if we keep the old cupboards and only change the doors&#10;In properties"><div class="hel-list-row-title">What the kitchen would cost if we keep the old cupboards and only change the doors</div><div class="hel-list-row-sub">In properties</div></div><div class="hel-list-row " role="button" tabindex="0" aria-expanded="false" title="#to-read"><span class="hel-list-row-icon" aria-hidden="true"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span><div class="hel-list-row-title">#to-read</div><span class="hel-list-row-meta">2</span></div><div class="hel-list-row " role="button" tabindex="0" aria-expanded="false" title="#recipe"><span class="hel-list-row-icon" aria-hidden="true"><svg class="svg-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span><div class="hel-list-row-title">#recipe</div><span class="hel-list-row-meta">2</span></div></div></div>
```

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | A pane in the right sidebar, beside Outline and Linked from | A page of its own |
| A tag's notes | Open under the tag | A second screen, or a search |
| Nested tags | Under their parent, whose count includes them | A flat list |
| Sort | Most used first. The icon switches to A to Z | A menu |
| What is counted | Notes, not each time the tag is written | Every mention |
| Session notes in `Chats/` | Left out | Mixed in with your own notes |
| A click while editing | Opens the pane in Live Preview; in Source mode use `Cmd`-click | A click that only moves the cursor |
| No tags yet | "No tags yet. Type # and a word in a note." | An empty pane |
| Suggestions | Only tags in use. A new tag is typed as today | A list you maintain |

## Where it is built

This repository, as a new plugin, `catalog/plugins/tags`. Seen in the code of `origin/main`, here and in helenite:

| Needs | Where it is |
| --- | --- |
| The tags and where they are | `metadataCache.getFileCache(file).tags` and its properties. `getTagFiles` in helenite's `packages/obsidian-api/src/compat/core-panes.ts` shows how both are read |
| Opened by other plugins | `openTagPane`, in the same file, opens the view type `tag`, which nothing registers today |
| A click in Reading view | `a.tag`. Helenite's own handler (`workspace/render-glue.ts`) only stops the link, so the plugin can listen |
| A click while editing | `catalog/plugins/link-suggestions/src/open-links.ts` does this for note links. The editor marks a tag with `cm-hashtag` |
| Suggestions | `EditorSuggest`, as in `catalog/plugins/link-suggestions/src/suggest.ts` |
| The pane's rows | `ui.listRow`, as in `catalog/plugins/linked-from/src/view.ts` |

The main risk is `#`: it also starts a heading and follows a note's name in `[[Note#Heading]]`. The list must stay closed in both, and in code.

## Not in the first version

Renaming a tag in every note, tags on tickets, picking two tags at once, colours, and suggestions in the Properties box, which has its own.
