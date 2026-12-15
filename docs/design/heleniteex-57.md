# Comment on text inside design blocks (HELENITEEX-57)

This is the design for making text inside wireframe, concept and mockup boxes selectable, right-clickable and commentable, as passage text already is. Please approve it, or say what to change.

## Why

In a ticket's design review, the text around a design box can be highlighted and commented on, but the text inside the box cannot. A reviewer who wants to say "this label is wrong" has to quote it by hand.

## What changes for you

- Select text inside a design box. A **Comment on this** button appears just after the selection, as it does for passage text.
- Right-click with text selected inside a box. The comment box opens at the pointer, in place of the browser menu. Right-click with nothing selected works as before.
- The comment goes to the ticket with the selected text quoted, and the block it came from named. An open session is told, as for passage comments.
- Nothing else changes. Restart reloads a concept or mockup, its demo scripts run as before, and the block keeps its no-network, no-vault frame.

Normal width (pane 720px). Select **Markdown**: the button sits after it, and the comment box opens under the control.

```mockup
title: Ticket doc at 720px: text selected in a mockup, Comment on this after it, comment box open
width: 720
height: 470
<style>
.sel { background: var(--text-selection); border-radius: 3px; }
.line { display: flex; align-items: center; flex-wrap: wrap; gap: var(--size-4-2); margin-block: var(--size-4-2); }
.hint { color: var(--text-muted); font-size: var(--font-ui-small); margin: 0; }
.doc h3 { margin: var(--size-4-4) 0 var(--size-4-2); }
.doc p { margin: 0; }
</style>
<div class="doc">
  <h3>Export</h3>
  <p>The dialog asks for one thing: the format of the file.</p>
  <div class="hel-card" style="margin-block: var(--size-4-3)">
    <div class="hel-card-head"><div class="hel-card-title">Mockup: Export dialog</div></div>
    <div class="hel-card-body">
      <div class="line">
        <div class="hel-segmented">
          <button class="hel-segment" aria-pressed="true">PDF</button>
          <button class="hel-segment" aria-pressed="false"><span class="sel">Markdown</span></button>
        </div>
        <button class="hel-button is-icon" aria-label="Comment on this" title="Comment on this"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M12 8v6"/><path d="M9 11h6"/></svg></button>
      </div>
      <div class="hel-popover" style="position: static; width: 100%; max-width: 360px; margin-block-start: var(--size-4-2)">
        <div class="hel-popover-body">
          <p class="hint">Mockup: Export dialog · Markdown</p>
          <div class="hel-composer is-card">
            <textarea class="hel-composer-input" rows="2" placeholder="Comment on this passage"></textarea>
            <div class="hel-composer-footer">
              <span class="hint">Cmd+Enter sends. An open session is told.</span>
              <button class="hel-button mod-cta">Comment</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
```

The button and the box are the passage path's own parts. Check that the quote names the block, and that the box is the same as the one under passage text.

Narrow width (pane 340px). The same screen stacks: the control wraps, the button stays after it, and the box takes the full width.

```mockup
title: Ticket doc at 340px: the same comment path, stacked
width: 340
height: 560
<style>
.sel { background: var(--text-selection); border-radius: 3px; }
.line { display: flex; align-items: center; flex-wrap: wrap; gap: var(--size-4-2); margin-block: var(--size-4-2); }
.hint { color: var(--text-muted); font-size: var(--font-ui-small); margin: 0; }
.doc h3 { margin: var(--size-4-4) 0 var(--size-4-2); }
.doc p { margin: 0; }
</style>
<div class="doc">
  <h3>Export</h3>
  <p>The dialog asks for one thing: the format of the file.</p>
  <div class="hel-card" style="margin-block: var(--size-4-3)">
    <div class="hel-card-head"><div class="hel-card-title">Mockup: Export dialog</div></div>
    <div class="hel-card-body">
      <div class="line">
        <div class="hel-segmented">
          <button class="hel-segment" aria-pressed="true">PDF</button>
          <button class="hel-segment" aria-pressed="false"><span class="sel">Markdown</span></button>
        </div>
        <button class="hel-button is-icon" aria-label="Comment on this" title="Comment on this"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M12 8v6"/><path d="M9 11h6"/></svg></button>
      </div>
      <div class="hel-popover" style="position: static; width: 100%; margin-block-start: var(--size-4-2)">
        <div class="hel-popover-body">
          <p class="hint">Mockup: Export dialog · Markdown</p>
          <div class="hel-composer is-card">
            <textarea class="hel-composer-input" rows="2" placeholder="Comment on this passage"></textarea>
            <div class="hel-composer-footer">
              <span class="hint">Cmd+Enter sends.</span>
              <button class="hel-button mod-cta">Comment</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
```

What to look at: the button sits right after the selected word at both widths, and the box never runs past the pane. Empty state: with nothing selected there is no button, and an empty block still reads "Empty mockup".

## Why the text cannot be reached today

A concept or mockup is drawn in an iframe with `sandbox="allow-scripts"` and no same-origin access (`plugins/core-docs/src/concept.ts`). The host page cannot see a selection, a mouse-up or a right-click inside that frame, so the passage path never receives them. This is read from the code; it is not yet seen in a running app.

A wireframe is drawn into the page itself, so the host should already see its text. The ticket says it does not. The build starts by reproducing that on a wireframe before changing it.

## Decisions

| # | Decision | Chosen | Other options | Whose |
|---|---|---|---|---|
| 1 | How the host learns of the selection | The frame's own reporter script posts the selected text and its position to the host with `postMessage`. The host shows the passage path's button and box. | Same-origin frame: gives the note's code the app's storage and DOM. Drawing block HTML in the page: the note's scripts and styles run in the app. Both break the lock-down. | Mine |
| 2 | Right-click | With text selected inside a box, right-click opens the comment box at the pointer and the browser menu does not open. With nothing selected, the menu is as before. | A "Comment" item in a custom menu: a second path to keep in step, and the ticket asks for the same path. | Mine |
| 3 | The quote | The selected text, with the block's kind and title before it: `Mockup "Export dialog": Markdown`. | Bare text: loses which design it was in. | Mine |
| 4 | Section of the anchor | The nearest heading before the block, as for passage text. | None needed. | Mine |
| 5 | Empty state | No selection, no button, no change. An empty block stays "Empty mockup" and has no text to select. | Show a hint: adds UI for nothing. | Mine |
| 6 | Wireframes | No bridge unless the reproduction shows the host cannot see their text. If it does, the fix goes in the wireframe renderer. | Bridge them too: adds a path that may not be needed. | Mine |
| 7 | Where the code goes | The Helenite app repo: `plugins/core-docs` and `plugins/core-work-queue/src/docs`. This repo gets the doc pages only. | None: the renderer and comment code are not in this repo. | Mine |
| 8 | What crosses the frame | Only text, capped at 2,000 characters and shown as text, never HTML, and rectangles. Nothing is sent until the reader presses **Comment** in the host's box. | Let the frame open the box by itself: a demo could then open a comment box with text the reader did not pick. | Mine |
| 9 | Restart | Closes any open button or box, and the reporter attaches again on each load. | Keep the box open: it would point at a frame that is gone. | Mine |

The comment uses the same `[doc]` anchor line in the ticket log as passage comments, so a session reads it the same way. No change to the log format.

## Not doing

- Any change to the frame's sandbox, its content policy, or its network and vault access.
- Clicks or actions on a block's controls. Only text is commented on.
- Replies to a block comment, or a mark on the design itself.

## Files

Helenite app repo (the source is the installed app's copy under `~/Library/Application Support/Helenite/dev-upgrade/helenite`):

- `plugins/core-docs/src/concept.ts`: the reporter, and the host's handler for its messages in `mountConcept`.
- `plugins/core-docs/src/mockup.ts`: passes the block's kind and title to the handler (no change to the frame).
- `plugins/core-work-queue/src/docs/comment.ts`: takes a block selection as well as a passage one, and opens the box at the pointer on right-click.
- `plugins/core-work-queue/src/docs/pane.ts` and `view.ts`: no change expected; they already pass the comment handler to the body.
- `plugins/core-docs/test/` and the work queue's docs tests: new cases.

This repo:

- `docs/site/ship/docs.mdx`: a line on commenting inside a design, and the limit that only text crosses the frame.
- `docs/site/ship/doc-blocks.mdx`: a note under Concept and Mockup.
- `docs/site/ship/queue-review.mdx` (around line 51): **Comment on this** works inside a design too.

## Steps

1. Reproduce on a wireframe, a concept and a mockup in a ticket doc, at normal width. Record what the host sees.
2. In the reporter: on selection end and on right-click, post the text and its rectangle, or the text and the pointer position. Post nothing when the text is empty.
3. In `mountConcept`: accept those messages from the frame's own window only (the check that exists), turn the rectangle into the body's coordinates, and pass the anchor to the comment handler.
4. In `comment.ts`: show the button after the block's rectangle, and open the box at the pointer on right-click. Clear both on Restart.
5. Update the three doc pages in this repo.
6. Tests: the quote and its block label, the message check (text cap, own window only), and the empty case.

## How to check

- Select text in each block kind: the button appears after it, and Comment adds a ticket line with the quote and the block name. An open session is told.
- Right-click with text selected: the box opens at the pointer and no browser menu shows. Right-click with nothing selected: the menu is unchanged.
- Restart a concept and a mockup: the box and button close, the demo's buttons and inputs still work.
- Lock-down: the frame keeps `sandbox="allow-scripts"`. Its network log shows no new request, and it reads no vault file.
- Normal and narrow width, light and dark theme: `view_screenshot` of each changed screen, then the design check. Fix what is off.
- UI checklist: the new button is an icon with a tooltip and an `aria-label`; no emoji; Back and Forward unchanged.

## Spec

Decisions to lock: the bridge over the frame (1), right-click opens the same box (2), the quote form (3), no bridge for wireframes until reproduced (6), code in the app repo with doc pages here (7), text-only messages with a send on the reader's press (8).
