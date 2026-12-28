# Diagrams

Draws `mermaid` code blocks as diagrams: in Reading view, in Live Preview and in a ticket's design doc.

- Colours and font come from your theme, and a change of theme draws them again.
- A diagram wider than the pane keeps its text size and scrolls sideways.
- A mistake shows one line, with its line number when Mermaid knows it, and then the source. An empty block says "Empty diagram".
- In Live Preview, put the cursor in the block to edit it.
- Links, and pictures from the web, are left out, and a block's own settings cannot bring them back: a ticket's doc can come from work nobody has reviewed. Nothing is loaded from the web.

[Mermaid](https://github.com/mermaid-js/mermaid) 13 (MIT) is inside the plugin and is set up when the first diagram is drawn.

## Development

`build.config.mjs` gives this plugin a minified build without a source map.
