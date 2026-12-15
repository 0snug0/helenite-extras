# Comment on designs and from the text menu (HELENITEEX-58)

One initiative, two tasks, one pull request: text inside design blocks can be commented on (57), and **Comment** joins the text menu and works with no selection (59). Please approve the split and the decisions.

## Engineering review

**Goal.** In a ticket's doc, a reviewer can leave a comment on any text, including text inside a wireframe, concept or mockup, and on an element with nothing highlighted, from the right-click menu.

**Approach (chosen): one comment path, fed by the host and by a frame bridge.** The host already turns a passage selection into a comment (**Comment on this**, `plugins/core-work-queue/src/docs/comment.ts` in the Helenite app). Both tasks add inputs to that path and no new path.
- 57: concept and mockup blocks draw in an iframe with `sandbox="allow-scripts"` and no same-origin access (`plugins/core-docs/src/concept.ts`), so the host never sees a selection or right-click in them. The frame's reporter script posts the selected text and rectangle to the host with `postMessage`; the host opens its own box.
- 59: add **Comment** to the right-click menu and the chat-plus menu (next to Copy, New ticket about this, Start a session about this), calling the same action. With nothing selected, right-click on a section, object or div offers **Comment** with the element's visible text as the quote.

*Why not the alternatives:* a same-origin frame or block HTML drawn in the page gives a note's scripts the app's DOM and storage; a second comment path for blocks or for the menu would drift from the passage path.

**Risks.**
- The renderer and comment code live in the Helenite app repo, not here. Build sessions need that source (installed copy: `~/Library/Application Support/Helenite/dev-upgrade/helenite`). This repo gets the doc pages.
- Both tasks edit `comment.ts`, so they cannot run in parallel without conflicts: 59 waits for 57.
- Wireframes draw in the page, so the host may already see their text. 57 reproduces that first and adds a bridge only if needed.
- Frame input is untrusted: text only, capped at 2,000 characters, shown as text, never HTML. Nothing is sent until the reader presses **Comment**.

## Design

Right-click offers **Comment** whether text is selected or not. Normal width:

```mockup
title: Right-click on selected text, normal width
width: 720
height: 300
<style>
.sel { background: var(--text-selection); border-radius: 3px; }
.menu { position: absolute; top: 120px; left: 220px; min-width: 230px; }
.menu button { display: flex; width: 100%; justify-content: flex-start; gap: var(--size-4-2); }
.doc p { margin: 0 0 var(--size-4-2); }
</style>
<div class="doc" style="position: relative">
  <h3>Export</h3>
  <p>The dialog asks for one thing: the <span class="sel">format of the file</span>.</p>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Mockup: Export dialog</div></div>
  <div class="hel-card-body"><div class="hel-segmented"><button class="hel-segment" aria-pressed="true">PDF</button><button class="hel-segment" aria-pressed="false"><span class="sel">Markdown</span></button></div></div></div>
  <div class="hel-popover menu"><div class="hel-popover-body">
    <button class="hel-button">Copy</button>
    <button class="hel-button mod-cta">Comment</button>
    <button class="hel-button">New ticket about this</button>
    <button class="hel-button">Start a session about this</button>
  </div></div>
</div>
```

Narrow width: the menu keeps its size and stays inside the pane.

```mockup
title: Same menu, narrow width
width: 340
height: 320
<style>
.sel { background: var(--text-selection); border-radius: 3px; }
.menu { position: absolute; top: 110px; left: 20px; min-width: 230px; }
.menu button { display: flex; width: 100%; justify-content: flex-start; }
.doc p { margin: 0 0 var(--size-4-2); }
</style>
<div class="doc" style="position: relative">
  <h3>Export</h3>
  <p>The dialog asks for one thing: the <span class="sel">format of the file</span>.</p>
  <div class="hel-card"><div class="hel-card-head"><div class="hel-card-title">Mockup: Export dialog</div></div>
  <div class="hel-card-body"><div class="hel-segmented"><button class="hel-segment" aria-pressed="true">PDF</button><button class="hel-segment" aria-pressed="false"><span class="sel">Markdown</span></button></div></div></div>
  <div class="hel-popover menu"><div class="hel-popover-body">
    <button class="hel-button">Copy</button>
    <button class="hel-button mod-cta">Comment</button>
    <button class="hel-button">New ticket about this</button>
    <button class="hel-button">Start a session about this</button>
  </div></div>
</div>
```

Look at: **Comment** sits next to the existing items. With nothing selected the menu is just **Comment** (plus the browser's own items where the host keeps them). The comment box and button are the passage path's own, so no new screen is drawn. The chat-plus menu gets the same item.

## Decisions (all mine; none yet answered by you)

| # | Decision | Chosen | Other |
|---|---|---|---|
| 1 | Frame access | `postMessage` bridge; sandbox, network and vault access unchanged | Same-origin frame: breaks the lock-down |
| 2 | Quote for a block | Selected text prefixed with kind and title: `Mockup "Export dialog": Markdown` | Bare text loses the block |
| 3 | Quote with no selection (59's open question) | The element's visible text, capped at 300 characters, prefixed the same way inside a block | No quote: the comment loses its place |
| 4 | No selection inside a block | Works; the reporter sends the right-clicked element's text and rectangle | Not inside blocks: inconsistent |
| 5 | Order | 59 waits for 57 (same file, and decision 4 needs the bridge) | Parallel: merge conflicts |
| 6 | Wireframes | No bridge unless 57's reproduction shows the host cannot see their text | Bridge them anyway |
| 7 | Docs | Each task updates its pages here: `docs/site/ship/docs.mdx`, `doc-blocks.mdx`, `queue-review.mdx` | Separate docs task: too small |

## Not doing

Any change to the block frame's sandbox, policy, network or vault access; actions on a block's controls; replies on block comments; a new comment screen.

## Tasks

1. **HELENITEEX-57** Bridge for text selection and right-click in concept and mockup blocks (`plugins/core-docs/src/concept.ts`, `mockup.ts`; `plugins/core-work-queue/src/docs/comment.ts`; tests; the three doc pages). Needs nothing first.
2. **HELENITEEX-59** **Comment** in the right-click and chat-plus menus; no-selection comment on an element, including inside blocks (`comment.ts` and the menu code; tests; `docs.mdx`). Needs 57 first.

## Check

Select and comment in each block kind; right-click with and without a selection, in and out of blocks; Restart and the scripted demos still work; the frame's network log shows nothing new; normal and narrow width, light and dark, with `view_screenshot`; `pnpm test`, `pnpm check:size` here.

## Re-review (57's approved design against 59)

No code has landed yet (no `initiative/HELENITEEX-58` branch exists), so this checks the two approved designs and tasks only.

| # | Conflict | Fix |
|---|---|---|
| 1 | 57 locked: right-click on selected text in a block opens the comment box directly; with nothing selected the browser menu stays. 59 makes right-click show a menu with **Comment**, and offers **Comment** with no selection. Both claim the same right-click in a block. | 57 keeps its direct box as the first step. 59 replaces it: in a block, right-click shows the text menu at the pointer, and **Comment** in it opens the same box. 59's task says so and lists 57's right-click handler as code it changes. |
| 2 | 57's check row "right-click with no selection: browser menu unchanged" stops holding once 59 lands. | 59's check replaces that row: no selection in a block now shows the menu with **Comment**. 57 keeps the row as written. |
| 3 | 57's empty-state decision ("no selection, no button, no change") is true for the button only. | Unchanged: the **Comment on this** button still appears only on a selection. Only right-click changes. |
| 4 | 59's menu shows New ticket about this and Start a session about this on block text. 57's bridge sends text only on a comment, never on right-click alone. | 59's reporter sends the right-clicked text and rectangle on right-click (already in its spec); nothing is sent until the reader picks an item. 59's check adds: those two items work on block text. |
| 5 | Both edit `docs/site/ship/docs.mdx`. | No conflict: 59 is blocked by 57, so edits land in order. |

Tasks stay two, in the same order. 57 is unchanged. 59 gets the fixes above in its body.

**Decided (you):** inside a block with nothing selected, right-click shows the same Helenite menu as outside. The target is what is under the pointer: the word if it is on a word, otherwise the element (a div, section or object). The quote is that word, or that element's visible text capped at 300 characters, prefixed with the block kind and title inside a block. In and out of blocks the behaviour is the same.

Approved. 59's body gets: the conflict fixes above, and this word-or-element target rule (the frame reporter sends the word or element text and rectangle under the pointer on right-click). Decision 3 and 4 above read "element" as "word, else element".
