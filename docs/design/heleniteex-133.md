# Code files

Code and plain text files open in a tab, at the line an agent named, instead of a blank tab. **To approve it, move its ticket to Up next.**

## Why

An agent writes "the bug is in `src/trips/save-trip.ts:11`". Helenite makes that a link, and the link opens an empty tab. So does the same file in the Files pane, and under **Files touched** in a session's details.

"Other files are listed, but opening one shows an empty tab" (`docs/site/write/files.mdx`). That is most files in a project with code:

| Repository | Files outside dot folders | Text files that open to a blank tab |
| --- | --- | --- |
| helenite | 4,090 | 3,159 |
| helenite-extras | 1,522 | 1,102, among them the 95 `.mdx` pages of these docs |

## What changes

- A code or text file opens in a tab with line numbers and the theme's code colours.
- A link with a line opens there, with that line marked.
- When an agent changes the file while you read, the tab shows the new text and keeps your place.
- `Cmd+F` finds in the file. The text can be selected and copied, not changed.

```mockup
title: A link to line 11, opened
width: 820
height: 420
<style>
.cf{display:flex;flex-direction:column;height:100%}
.hd{display:flex;align-items:center;gap:var(--size-4-1);padding:var(--size-4-1) var(--size-4-3);border-bottom:1px solid var(--background-modifier-border)}
.hd .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text-muted);font-size:var(--font-ui-small)}
.cd{flex:1;min-height:0;overflow:auto;padding:var(--size-4-2) 0;font-family:var(--font-monospace);font-size:var(--font-ui-small);line-height:var(--line-height-normal)}
.ln{display:flex}.ln.at{background:var(--background-modifier-hover)}
.no{flex:none;box-sizing:border-box;width:4em;padding-inline-end:var(--size-4-3);text-align:end;color:var(--text-faint);user-select:none}.at .no{color:var(--text-normal)}
.tx{flex:1;min-width:0;white-space:pre-wrap;overflow-wrap:anywhere;padding-inline-end:var(--size-4-3)}
.k{color:var(--code-keyword)}.s{color:var(--code-string)}.n{color:var(--code-value)}.f{color:var(--code-function)}.c{color:var(--code-comment)}.p{color:var(--code-punctuation)}
</style><div class="cf"><div class="hd"><span class="nm" title="src/trips/save-trip.ts">src/trips/save-trip.ts</span><button class="hel-button clickable-icon is-icon" aria-label="Open in default app" title="Open in default app" ><svg class="svg-icon lucide-external-link" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg></button></div><div class="cd"><div class="ln"><span class="no">1</span><span class="tx"><span class="k">import</span> { mapTiles } <span class="k">from</span> <span class="s">'./tiles'</span><span class="p">;</span></span></div><div class="ln"><span class="no">2</span><span class="tx"></span></div><div class="ln"><span class="no">3</span><span class="tx"><span class="c">/** How many days ahead a trip is saved for use without a signal. */</span></span></div><div class="ln"><span class="no">4</span><span class="tx"><span class="k">const</span> DAYS_AHEAD = <span class="n">3</span><span class="p">;</span></span></div><div class="ln"><span class="no">5</span><span class="tx"></span></div><div class="ln"><span class="no">6</span><span class="tx"><span class="k">export async function</span> <span class="f">saveTrip</span>(trip: Trip): Promise&lt;number> {</span></div><div class="ln"><span class="no">7</span><span class="tx">  <span class="k">const</span> stops = trip.stops.<span class="f">filter</span>((s) => s.day &lt;= DAYS_AHEAD);</span></div><div class="ln"><span class="no">8</span><span class="tx">  <span class="k">let</span> saved = <span class="n">0</span><span class="p">;</span></span></div><div class="ln"><span class="no">9</span><span class="tx">  <span class="k">for</span> (<span class="k">const</span> stop <span class="k">of</span> stops) {</span></div><div class="ln"><span class="no">10</span><span class="tx">    <span class="k">const</span> tiles = <span class="k">await</span> <span class="f">mapTiles</span>(stop.place, { zoom: <span class="n">14</span>, radius: <span class="s">'5km'</span> });</span></div><div class="ln at"><span class="no">11</span><span class="tx">    <span class="k">if</span> (!tiles.length) <span class="k">continue</span><span class="p">;</span></span></div><div class="ln"><span class="no">12</span><span class="tx">    saved += <span class="k">await</span> store.<span class="f">put</span>(stop.id, tiles);</span></div><div class="ln"><span class="no">13</span><span class="tx">  }</span></div><div class="ln"><span class="no">14</span><span class="tx">  <span class="k">return</span> saved;</span></div><div class="ln"><span class="no">15</span><span class="tx">}</span></div></div></div>
```

Look at line 11: it is the line the link named.

```mockup
title: The same file in a narrow pane
width: 380
height: 620
<style>
.cf{display:flex;flex-direction:column;height:100%}
.hd{display:flex;align-items:center;gap:var(--size-4-1);padding:var(--size-4-1) var(--size-4-3);border-bottom:1px solid var(--background-modifier-border)}
.hd .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text-muted);font-size:var(--font-ui-small)}
.cd{flex:1;min-height:0;overflow:auto;padding:var(--size-4-2) 0;font-family:var(--font-monospace);font-size:var(--font-ui-small);line-height:var(--line-height-normal)}
.ln{display:flex}.ln.at{background:var(--background-modifier-hover)}
.no{flex:none;box-sizing:border-box;width:4em;padding-inline-end:var(--size-4-3);text-align:end;color:var(--text-faint);user-select:none}.at .no{color:var(--text-normal)}
.tx{flex:1;min-width:0;white-space:pre-wrap;overflow-wrap:anywhere;padding-inline-end:var(--size-4-3)}
.k{color:var(--code-keyword)}.s{color:var(--code-string)}.n{color:var(--code-value)}.f{color:var(--code-function)}.c{color:var(--code-comment)}.p{color:var(--code-punctuation)}
</style><div class="cf"><div class="hd"><span class="nm" title="src/trips/save-trip.ts">src/trips/save-trip.ts</span><button class="hel-button clickable-icon is-icon" aria-label="Open in default app" title="Open in default app" ><svg class="svg-icon lucide-external-link" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg></button></div><div class="cd"><div class="ln"><span class="no">1</span><span class="tx"><span class="k">import</span> { mapTiles } <span class="k">from</span> <span class="s">'./tiles'</span><span class="p">;</span></span></div><div class="ln"><span class="no">2</span><span class="tx"></span></div><div class="ln"><span class="no">3</span><span class="tx"><span class="c">/** How many days ahead a trip is saved for use without a signal. */</span></span></div><div class="ln"><span class="no">4</span><span class="tx"><span class="k">const</span> DAYS_AHEAD = <span class="n">3</span><span class="p">;</span></span></div><div class="ln"><span class="no">5</span><span class="tx"></span></div><div class="ln"><span class="no">6</span><span class="tx"><span class="k">export async function</span> <span class="f">saveTrip</span>(trip: Trip): Promise&lt;number> {</span></div><div class="ln"><span class="no">7</span><span class="tx">  <span class="k">const</span> stops = trip.stops.<span class="f">filter</span>((s) => s.day &lt;= DAYS_AHEAD);</span></div><div class="ln"><span class="no">8</span><span class="tx">  <span class="k">let</span> saved = <span class="n">0</span><span class="p">;</span></span></div><div class="ln"><span class="no">9</span><span class="tx">  <span class="k">for</span> (<span class="k">const</span> stop <span class="k">of</span> stops) {</span></div><div class="ln"><span class="no">10</span><span class="tx">    <span class="k">const</span> tiles = <span class="k">await</span> <span class="f">mapTiles</span>(stop.place, { zoom: <span class="n">14</span>, radius: <span class="s">'5km'</span> });</span></div><div class="ln at"><span class="no">11</span><span class="tx">    <span class="k">if</span> (!tiles.length) <span class="k">continue</span><span class="p">;</span></span></div><div class="ln"><span class="no">12</span><span class="tx">    saved += <span class="k">await</span> store.<span class="f">put</span>(stop.id, tiles);</span></div><div class="ln"><span class="no">13</span><span class="tx">  }</span></div><div class="ln"><span class="no">14</span><span class="tx">  <span class="k">return</span> saved;</span></div><div class="ln"><span class="no">15</span><span class="tx">}</span></div></div></div>
```

Long lines wrap, and the number stays at the first row of its line.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Editing | Read only | An editor: agents write these files at the same time, and two writers lose work |
| Placement | A tab, like any file | A window over the chat |
| Long lines | Wrap | Scrolling sideways, which hides the end in a narrow pane |
| Icon or text | One icon, `external-link`, tooltip "Open in default app" | Words. That app is where you edit |
| Header | The path from the project's folder, cut with an ellipsis, whole on hover | The name alone: many files are called `index.ts` |
| Which files | Code, styles, scripts, logs, `.txt`, `.csv`, `.html`, `.mdx`, and names with no ending such as `Makefile` | JSON, YAML and the like, which Data files opens already |
| Empty file | "This file is empty." | A blank tab, which looks broken |
| Not text, or over 2 MB | A line saying which, and the same icon | Drawing it anyway |

## Where it is built

A plugin in this repository, `catalog/plugins/code-files`. Checked in the code of the helenite repository:

- `registerExtensions` gives a file ending a view, and a file with none is looked up as `''` (`packages/obsidian-api/src/workspace/registry.ts`, `leaf.ts`). `catalog/plugins/media-viewer` does this for pictures.
- A chat's link already passes its line, as `eState.line` (`openChatLink` in `plugins/core-terminal/src/chat/view-helpers.ts`).
- Data files shows source with the editor package plugins share, with line numbers and find (`plugins/core-data-files/src/source.ts`). The new view does the same, read only.
- `app.openWithDefaultApp` is in `packages/obsidian-api/src/app.ts`.

The main risk is a very large or odd file slowing the window, so the size limit comes before the text is drawn.

## Not in the first version

Editing, PDFs, tables for `.csv`, files outside the project or in an agent's own worktree, and jumping to where a name is defined.
