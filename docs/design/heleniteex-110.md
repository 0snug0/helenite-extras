# Diagrams

Draw `mermaid` blocks as diagrams, in notes and in the design docs you approve. **To approve it, move its ticket to Up next.**

## Why

Agents are told to draw flows and sequences in Mermaid (the skill `helenite-docs`), but Helenite shows the block as code: "Mermaid is not built in" (`docs/site/write/blocks.mdx`). So the picture meant to help you decide arrives as source text. Nine design docs in the Helenite repository have one, and so do the docs saved for 13 work queue tickets.

## What changes

- A `mermaid` block is drawn as a diagram in Reading view, in Live Preview and in a ticket's design doc.
- It takes its colours from your theme and is drawn again when you change the theme.
- A diagram wider than the pane keeps its text size and scrolls sideways.
- A block with a mistake says which line, when Mermaid can tell, and shows its source.

```mockup
title: A note with a diagram, and one with a mistake
width: 760
height: 500
<style>
.nt{padding:var(--size-4-4)}.nt h3:first-child{margin-top:0}
.dw{overflow-x:auto;margin-block:var(--size-4-3)}
.dg{display:block;margin-inline:auto;max-width:none;font-family:var(--font-interface);font-size:var(--font-ui-small)}
.dg text{fill:var(--text-normal);text-anchor:middle}.dg .l{fill:var(--text-muted)}
.dg .n{fill:var(--background-secondary);stroke:var(--text-faint)}
.dg .e{fill:none;stroke:var(--text-muted);marker-end:url(#ar)}.dg .a{fill:var(--text-muted)}
</style><div class="nt markdown-rendered"><h3>Booking a table</h3><p>A date is held for one day while the guest pays.</p><div class="dw"><svg class="dg" viewBox="0 0 610 190" width="610" height="190" role="img" aria-label="Flowchart: how a booking is confirmed"><defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 10 5 0 10z" class="a"/></marker></defs><rect x="4" y="30" width="110" height="40" rx="4" class="n"/><text x="59" y="55">Pick a date</text><path d="M205 5 260 50 205 95 150 50z" class="n"/><text x="205" y="55">Free?</text><rect x="318" y="30" width="120" height="40" rx="4" class="n"/><text x="378" y="55">Hold for a day</text><rect x="506" y="30" width="100" height="40" rx="4" class="n"/><text x="556" y="55">Booked</text><rect x="130" y="146" width="150" height="40" rx="4" class="n"/><text x="205" y="171">Offer another date</text><path d="M114 50H148" class="e"/><path d="M260 50H316" class="e"/><path d="M438 50H504" class="e"/><path d="M205 95V144" class="e"/><path d="M130 166H59V72" class="e"/><text x="287" y="42" class="l">yes</text><text x="470" y="42" class="l">paid</text><text x="221" y="124" class="l">no</text></svg></div><h3>Reminders</h3><div class="hel-error is-inline" role="alert"><span class="hel-error-text">This diagram has a mistake on line 2.</span></div><pre><code>sequenceDiagram
  Guest-&gt;Kitchen Any allergies?</code></pre></div>
```

Look at the diagram's weight next to the text, and at how a mistake is shown. The flow is drawn by hand here; Mermaid places the boxes itself.

```mockup
title: The same note in a side panel
width: 380
height: 540
<style>
.nt{padding:var(--size-4-4)}.nt h3:first-child{margin-top:0}
.dw{overflow-x:auto;margin-block:var(--size-4-3)}
.dg{display:block;margin-inline:auto;max-width:none;font-family:var(--font-interface);font-size:var(--font-ui-small)}
.dg text{fill:var(--text-normal);text-anchor:middle}.dg .l{fill:var(--text-muted)}
.dg .n{fill:var(--background-secondary);stroke:var(--text-faint)}
.dg .e{fill:none;stroke:var(--text-muted);marker-end:url(#ar)}.dg .a{fill:var(--text-muted)}
</style><div class="nt markdown-rendered"><h3>Booking a table</h3><p>A date is held for one day while the guest pays.</p><div class="dw"><svg class="dg" viewBox="0 0 610 190" width="610" height="190" role="img" aria-label="Flowchart: how a booking is confirmed"><defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 10 5 0 10z" class="a"/></marker></defs><rect x="4" y="30" width="110" height="40" rx="4" class="n"/><text x="59" y="55">Pick a date</text><path d="M205 5 260 50 205 95 150 50z" class="n"/><text x="205" y="55">Free?</text><rect x="318" y="30" width="120" height="40" rx="4" class="n"/><text x="378" y="55">Hold for a day</text><rect x="506" y="30" width="100" height="40" rx="4" class="n"/><text x="556" y="55">Booked</text><rect x="130" y="146" width="150" height="40" rx="4" class="n"/><text x="205" y="171">Offer another date</text><path d="M114 50H148" class="e"/><path d="M260 50H316" class="e"/><path d="M438 50H504" class="e"/><path d="M205 95V144" class="e"/><path d="M130 166H59V72" class="e"/><text x="287" y="42" class="l">yes</text><text x="470" y="42" class="l">paid</text><text x="221" y="124" class="l">no</text></svg></div><h3>Reminders</h3><div class="hel-error is-inline" role="alert"><span class="hel-error-text">This diagram has a mistake on line 2.</span></div><pre><code>sequenceDiagram
  Guest-&gt;Kitchen Any allergies?</code></pre></div>
```

Look at the diagram: it runs past the edge and scrolls, so its text stays readable.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | In the text, where the block is, centred | A frame with a title bar |
| Buttons | None. In Live Preview, put the cursor in the block to edit it | Copy and zoom icons on every diagram |
| Too wide | Scrolls sideways | Shrinking it, which makes the text too small in a side panel |
| A mistake | One line with the line number, then the source | Mermaid's own error picture |
| Empty block | "Empty diagram" in muted text | A blank gap |
| Links and pictures from the web in a diagram | Left out, because a ticket's doc can come from work nobody has reviewed | Drawing whatever the block asks for |

## Where it is built

A plugin in this repository, `catalog/plugins/diagrams`. Checked in the code of the helenite repository:

- `registerMarkdownCodeBlockProcessor` draws a block in Reading view and Live Preview (`packages/obsidian-api/src/core/plugin.ts`, `packages/editor/src/livepreview.ts`).
- A ticket's docs already allow `mermaid`, as soon as a plugin draws it (`DRAWN_BLOCKS` in `plugins/core-work-queue/src/docs/markdown.ts`).
- The workspace event `css-change` says when the theme changed (`packages/obsidian-api/src/custom-css.ts`).

Mermaid is MIT licensed and goes inside the plugin, so nothing is loaded from the web. I built version 13 to check its size: 2.6 MB minified, but 21 MB the way this repository builds plugins today, which is close to the 25 MB limit for a download. This plugin needs a minified build.

## Not in the first version

Zoom, a full-size view, saving a diagram as a picture, an editor for diagrams, and diagrams in the session chat if it does not draw them by itself.
