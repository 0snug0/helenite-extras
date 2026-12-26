# Tables while editing

Tables are drawn as tables while you edit a note, not as rows of pipes. **To approve it, move its ticket to Up next.**

## Why

Plans and designs keep their decisions in tables, and those are the parts you change. "Tables are drawn in Reading view only. In Live Preview a table stays as its markdown" (`docs/site/write/editor.mdx`, Limits; the same line is in `formatting.mdx` and `markdown.mdx`). Rows with long text wrap over each other, so you switch to reading, find the row, switch back and find it again.

Live Preview already draws callouts, math and code blocks such as `mockup`. Tables are the common block it leaves out.

## What changes

- In Live Preview a table looks as it does in Reading view, with its links and bold text.
- Click a cell and the table turns into its markdown, with the cursor in that cell. Move the cursor out and it is drawn again.
- A click on a link in a cell opens the link.
- Source mode stays as it is. The plugin never changes the file.

```mockup
title: A plan while you edit it (click a cell, then the text around it)
width: 760
height: 330
<style>
.ed{max-width:700px;margin:0 auto;padding:var(--size-4-4) var(--size-4-8)}
.ed .cm-line:not(.HyperMD-table-row){min-height:var(--size-4-6)}
.ed td,.ed th{cursor:text}
.ed .HyperMD-table-row{font-family:var(--font-monospace);font-size:var(--font-smaller)}
.ed .cell.here{border-inline-end:2px solid var(--text-accent)}
</style><div class="ed" id="ed">
<div class="cm-line HyperMD-header HyperMD-header-2"><span class="cm-header cm-header-2">Decisions</span></div>
<div class="cm-line">What we settled on for the garden site.</div>
<div class="cm-line"></div>
<div class="cm-embed-block cm-table-widget markdown-rendered" id="drawn"><table><thead><tr><th>Decision</th><th>Choice</th><th>Cost</th></tr></thead><tbody><tr><td>Host</td><td>The club's own server</td><td>None</td></tr><tr><td>Pictures</td><td>Copied once, by hand</td><td>Ten minutes</td></tr><tr><td>Old address</td><td>Forwards for a <strong>year</strong></td><td>4 a month</td></tr></tbody></table></div>
<div id="source" hidden><div class="cm-line HyperMD-table-row">| <span class="cell">Decision</span> | <span class="cell">Choice</span> | <span class="cell">Cost</span> |</div><div class="cm-line HyperMD-table-row">| --- | --- | --- |</div><div class="cm-line HyperMD-table-row">| <span class="cell">Host</span> | <span class="cell">The club&#x27;s own server</span> | <span class="cell">None</span> |</div><div class="cm-line HyperMD-table-row">| <span class="cell">Pictures</span> | <span class="cell">Copied once, by hand</span> | <span class="cell">Ten minutes</span> |</div><div class="cm-line HyperMD-table-row">| <span class="cell">Old address</span> | <span class="cell">Forwards for a **year**</span> | <span class="cell">4 a month</span> |</div></div>
<div class="cm-line"></div>
<div class="cm-line">Next: ask the club who answers the contact form.</div>
</div>
<script>
const cells=[...source.querySelectorAll('.cell')];
const show=(i)=>{drawn.hidden=i>=0;source.hidden=i<0;cells.forEach((c,k)=>c.classList.toggle('here',k===i));};
[...drawn.querySelectorAll('th,td')].forEach((c,i)=>c.addEventListener('click',(e)=>{e.stopPropagation();show(i);}));
source.addEventListener('click',(e)=>{e.stopPropagation();const i=cells.indexOf(e.target.closest('.cell'));if(i>=0)show(i);});
document.addEventListener('click',()=>show(-1));
show(-1);
</script>
```

Click any cell to see its markdown, and any other line to go back.

```mockup
title: The same note in a narrow pane, with the cursor in a cell
width: 380
height: 400
<style>
.ed{max-width:700px;margin:0 auto;padding:var(--size-4-4) var(--size-4-8)}
.ed .cm-line:not(.HyperMD-table-row){min-height:var(--size-4-6)}
.ed td,.ed th{cursor:text}
.ed .HyperMD-table-row{font-family:var(--font-monospace);font-size:var(--font-smaller)}
.ed .cell.here{border-inline-end:2px solid var(--text-accent)}
</style><div class="ed" id="ed">
<div class="cm-line HyperMD-header HyperMD-header-2"><span class="cm-header cm-header-2">Decisions</span></div>
<div class="cm-line">What we settled on for the garden site.</div>
<div class="cm-line"></div>
<div class="cm-embed-block cm-table-widget markdown-rendered" id="drawn" hidden><table><thead><tr><th>Decision</th><th>Choice</th><th>Cost</th></tr></thead><tbody><tr><td>Host</td><td>The club's own server</td><td>None</td></tr><tr><td>Pictures</td><td>Copied once, by hand</td><td>Ten minutes</td></tr><tr><td>Old address</td><td>Forwards for a <strong>year</strong></td><td>4 a month</td></tr></tbody></table></div>
<div id="source"><div class="cm-line HyperMD-table-row">| <span class="cell">Decision</span> | <span class="cell">Choice</span> | <span class="cell">Cost</span> |</div><div class="cm-line HyperMD-table-row">| --- | --- | --- |</div><div class="cm-line HyperMD-table-row">| <span class="cell">Host</span> | <span class="cell">The club&#x27;s own server</span> | <span class="cell">None</span> |</div><div class="cm-line HyperMD-table-row">| <span class="cell">Pictures</span> | <span class="cell">Copied once, by hand</span> | <span class="cell">Ten minutes</span> |</div><div class="cm-line HyperMD-table-row">| <span class="cell">Old address</span> | <span class="cell">Forwards for a **year**</span> | <span class="cell">4 a month</span> |</div></div>
<div class="cm-line"></div>
<div class="cm-line">Next: ask the club who answers the contact form.</div>
</div>
<script>
const cells=[...source.querySelectorAll('.cell')];
const show=(i)=>{drawn.hidden=i>=0;source.hidden=i<0;cells.forEach((c,k)=>c.classList.toggle('here',k===i));};
[...drawn.querySelectorAll('th,td')].forEach((c,i)=>c.addEventListener('click',(e)=>{e.stopPropagation();show(i);}));
source.addEventListener('click',(e)=>{e.stopPropagation();const i=cells.indexOf(e.target.closest('.cell'));if(i>=0)show(i);});
document.addEventListener('click',()=>show(-1));
show(7);
</script>
```

Here the cursor is in "Copied once, by hand". Click outside the table to see it drawn at this width.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | In the text, where the table is | A separate table view |
| How you edit | The table's own markdown, with the cursor in the cell you clicked | Typing in the drawn cells. It is nicer, but far larger, and can damage a table |
| Icon or text | No button: a click anywhere in the table edits it | The `</>` button callouts have, which lands at the start of the block |
| Too wide for the pane | Cells wrap first, then the table scrolls sideways. The note never does | Cutting it off |
| Selecting past a table | Any table the selection touches shows its markdown, as callouts do | Hiding what a delete would take |
| Empty cells | Drawn empty, and a click puts the cursor there | Leaving them out |
| Unfinished table | Stays markdown until its `---` row is there | Guessing |

## Where it is built

A new plugin in this repository, `catalog/plugins/tables`. Checked in the code of the helenite repository:

- **Drawing in the editor:** plugins add to it with `registerEditorExtension` (`packages/obsidian-api/src/core/plugin.ts`). Callouts are drawn by a state field that replaces their lines unless the selection touches them (`blockLivePreview` in `packages/editor/src/livepreview.ts`). Tables work the same way.
- **Which lines are a table:** the editor marks them already, with the line class `HyperMD-table-row` (`packages/editor/src/hypermd-mode.ts`).
- **The look:** `MarkdownRenderer.render`, and the class `cm-table-widget`, which the base theme already scrolls sideways.
- **Notes only:** message boxes load the same extensions, so it draws only where `editorInfoField` has a file, and only while `editorLivePreviewField` is on.

The main risk is height. A table is drawn a moment after its place is made, so the editor must measure again or clicks below it land on the wrong line.

## Not in the first version

Typing in the drawn table, adding or moving rows and columns with buttons, sorting, and lining up the pipes. The Advanced Tables plugin does the last three in the markdown, and keeps working. Tables inside quotes and callouts stay as they are today.
