---
name: helenite-docs
description: How to write a document the user will read in Helenite, such as a design spec, design doc, proposal, plan or explainer, including the wireframe, concept and mockup blocks that show a screen, an interaction or the look of a screen instead of describing it. Use before writing or revising any doc meant for the user to read and approve.
---

# Docs the user reads

The user reads these to decide something. Write so they can decide quickly: say what and why first, show what is easier seen than read, and keep the rest short.

**Icons over words.** Draw wireframes and mockups the same way as the app: a common action is an icon-only Lucide button with a tooltip (`plus` new, `pencil` edit, `play` run, `arrow-up-right` open), New is always the last button at the top right, and headline numbers sit in one row or one per line: `rules/build-rules.md` in helenite-extras.

## Shape

1. **Title and one line** saying what this is and what you need from the reader.
2. **Why**: the problem, in the user's words where you have them.
3. **What changes for them**: the behaviour they will see. This is where a visual usually belongs.
4. **Decisions**: one short section each. What you picked, what else was on the table, what it costs. Mark which were the user's and which are your call.
5. **Not doing**, and anything still open.

Keep sections to a few short paragraphs. Put comparisons in a table, not in prose. Leave implementation detail (file lists, function names) to the plan, unless the doc is the plan.

## When to show instead of tell

Add a visual only where seeing it is faster than reading it. At most one per section, and none in a section that is only a decision between words. A doc about a UI change with no wireframe is missing something; a doc about a rename with three diagrams is noise.

| The reader needs to picture | Use |
|---|---|
| Where things go: a layout, or a few screens in sequence | `wireframe` |
| How a Helenite screen will **look**: spacing, controls, density, styling, a popover or menu | `mockup` |
| A flow, a sequence, states, or how parts connect | Mermaid (see helenite-content) |
| A behaviour you have to try to judge (filtering, drag, a transition, a calculation) | `concept` |
| Options against criteria | a table |
| One thing they must not miss | a callout |

A wireframe only answers "what goes where". When the user approves how a Helenite screen looks, and the build must match it, draw each option as a `mockup`: a grey box approved as a layout gets built to look like anything.

Call `mcp__helenite__vault_capabilities` first. If `wireframe`, `concept` and `mockup` are not listed under `blocks` for `core-docs`, the plugin is off (or older: then use `wireframe` for screens): use Mermaid, tables and prose instead.

## wireframe

A grey-box sketch written as an outline. Indentation nests, the first word is the element, the rest is its text. A line that is not understood is drawn as plain text, so it cannot break.

````
```wireframe
device mobile
screen Inbox
  header Mail | [Compose -> New message]
  tabs
    tab *All
      list
        Alice: Lunch tomorrow? -> New message
        Bob: Q3 report
    tab Unread
      text Nothing new
  note Swipe left archives
screen New message
  header New message | [Cancel -> Inbox]
  input To
  textarea Message
  [*Send -> Inbox]
```
````

- Top: optional `device mobile`, `device tablet` or `device desktop` (default), then `screen <name>` for each screen. With no `screen` line the whole block is one screen.
- Containers: `row` (side by side), `col`, `card <title>`, `sidebar`, `main`, `header`, `footer`, `modal <title>`, `tabs` with `tab <name>` children, `list` (each child line is an item), `table` (each child line is a row, cells split with ` | `, first row is the head).
- Elements: `title`, `text`, `button`, `link`, `input`, `textarea`, `select`, `checkbox`, `radio`, `toggle`, `image`, `avatar`, `badge`, `divider`, `nav A | B | C`, and `note` for a comment to the reader that is not part of the UI.
- `[Label]` is a button inside a plain line, a list item, a table cell, a `title`, a `note`, or a `header`, `footer` or `row` (`Total: $40 [Pay]`). In `header`, `footer` and `row`, ` | ` separates the left and right sides.
- `*` before a label means primary, active or checked: `[*Save]`, `tab *All`, `checkbox *Remember me`, `nav Home | *Mail`.
- `-> Screen name` at the end of a button, link, tab, nav item, list item, element or `card` makes it click through to that screen. Use it to show a flow across two to four screens. A name that matches no screen is listed as a warning under the wireframe.

Sketch structure, not polish: real labels, real example content, no lorem ipsum. Show only the screens the decision is about. Put one sentence under the block saying what to look at.

## concept

A small working demo in HTML, CSS and JS, for behaviour a still picture cannot show. It runs in a locked-down frame.

````
```concept
title: Filter as you type
height: 220
<input id="q" placeholder="Filter…">
<ul id="list"><li>Alpha</li><li>Beta</li><li>Gamma</li></ul>
<script>
  q.oninput = () => {
    for (const li of list.children) li.hidden = !li.textContent.toLowerCase().includes(q.value.toLowerCase());
  };
</script>
```
````

- Optional `title:` and `height:` (pixels, 80 to 1200) lines first, then the markup. Without `height` the box fits its content.
- It must be self-contained. There is no network, so no CDN scripts, web fonts, remote images or `fetch`; inline everything, and use `data:` URLs or inline SVG for images. It cannot read the project or call Helenite, and it cannot navigate.
- Put all code in `<script>` blocks in the markup. Inline handlers (`onclick="…"`), `eval`, `new Function` and scripts created at run time do not run; wire events with `el.onclick = () => …` or `addEventListener` inside a `<script>`. Building markup with `innerHTML` is fine. At most 30 scripts.
- The theme's CSS variables are available (`--background-primary`, `--background-secondary`, `--background-modifier-border`, `--text-normal`, `--text-muted`, `--interactive-accent`, `--text-on-accent`), and `button`, `input` and body text are already styled. Use them so the demo matches light and dark themes.
- Keep it under about 60 lines and about one idea. Fake the data. It is an illustration, not the feature; say so if it differs from what will be built.
- Use it sparingly. If a `wireframe` with two screens shows the same thing, use the wireframe.

## mockup

HTML of a Helenite screen as it will be built, drawn with the app's own stylesheets: the theme and its tokens, the design-system parts (`hel-*`) and every loaded plugin's CSS. Write it with the classes the build will use and it looks like the build, in light and dark. It runs in the same locked-down frame as `concept`, with the same rules for scripts and no network, project or navigation.

````
```mockup
title: Options behind a pill (click it)
width: 560
height: 300
<style>#pop { position: absolute; top: 44px; left: 0; }</style>
<div style="position: relative">
  <div class="hel-toolbar">
    <select class="hel-select dropdown is-compact"><option>Opus 5.5</option></select>
    <button id="more" class="hel-button">Medium · Auto</button>
    <button class="hel-button mod-cta">Start</button>
  </div>
  <div id="pop" class="hel-popover" hidden>
    <div class="hel-popover-body">
      <label class="hel-toggle is-pill is-checked"><input type="checkbox" checked><span class="hel-toggle-label">Worktree</span></label>
    </div>
  </div>
</div>
<script>more.addEventListener('click', () => { pop.hidden = !pop.hidden; });</script>
```
````

- Optional `title:`, `height:` (80 to 1200) and `width:` (240 to 1600: the pane width the screen is drawn at, centred, its edge dashed; a narrow pane is a good second mockup) lines, then the markup. Without `height` the box fits its content; give one when a popover or menu opens past the content.
- Use the real markup. For a part of the `helenite` module, write the DOM it draws (`ui.button` is `<button class="hel-button">`, primary adds `mod-cta`; `ui.dropdown` a `<select class="hel-select dropdown">`; `ui.toggle` with `pill` a `label.hel-toggle.is-pill` holding the input, a `span.hel-toggle-check` and a `span.hel-toggle-label`; `ui.segmented` a `div.hel-segmented` of `button.hel-segment[aria-pressed]`; `ui.card` `.hel-card` with `.hel-card-head`/`.hel-card-title`/`.hel-card-body`; `ui.composer` with layout card `.hel-composer.is-card` with `textarea.hel-composer-input` and a `.hel-composer-footer`; `ui.popover` `.hel-popover` with `.hel-popover-body`). The design-system reference (`extras/docs/design-system/README.md`) and the part's source in `extras/packages/ui/src` say what each draws. When changing a screen that exists, copy its DOM from the plugin's view and keep its own classes, so its plugin CSS applies.
- No hand-picked colours, sizes or fonts: anything you add is layout (`display`, `gap`, `position`) or a `var(--…)` token. A new look the design system lacks goes in a small `<style>` with tokens, and the doc says it is new.
- What JS does for a part, do in a `<script>`: an `is-checked` class on a pill when its box changes, a popover shown and hidden. Show and hide parts with the `hidden` attribute (it always wins in a mockup). A `.hel-popover` is `position: fixed` and placed by code in the app; in a mockup place it with your own style. A `@container` rule keyed on a view's container does not apply unless the markup includes that container.
- One mockup per option, each the whole of what the reader judges. Under it, one sentence on what to look at or try. The build is checked against it: if the plan changes the look, change the mockup.

## After writing

Do not open the doc before asking for its `review`: the review shows it. Check it out of sight: run `note_render_check`, and take a `view_screenshot` with `doc` of each wireframe, concept or mockup, to confirm they drew. `note_render_check` looks inside each drawing's frame and says which is empty, has a failing script or is cut off; `view_screenshot {"doc": "docs/design/x.md", "block": 1, "width": 420, "theme": "dark"}` gives a picture of one block. Both also take a doc that is only in your worktree or on your ticket's branch. From a ticket's design session, Helenite draws every block before it asks the user: an empty or failing one sends the question back to you. The usual cause of an empty mockup is an outer element with no height (`container-type: size`, `height: 100%`): give it or the block a `height`. Then ask for approval with `mcp__helenite__ask` and `review` (see helenite-notes), never in prose. A section's `concept` field in a review takes markdown, so a short `wireframe` block works there too. A doc that needs no approval you may open for the user to read: use a new tab, and say in your message which page you opened and what to look at.
