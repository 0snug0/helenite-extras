# Why did this page open?

What opens pages today, a rule for when agents may, and a strip on the page that says why. **I need your yes on the rule and the strip.**

## Why

"When is it decided these pages open up, sometimes I'm just not sure why this page opens up."

**The page you asked about:** an agent opened it. A session wrote `docs/design/agents-page.md` and opened it one second later, because its instructions say to open every note it writes and check that it draws. It then asked for your approval in a card that already holds the whole doc. So the page was not needed, and nothing said why it was there.

## Everything that opens a page by itself today

| What you see | When | What decides it | With this design |
| --- | --- | --- | --- |
| **A note, doc or view** | An agent wrote or changed it, or is checking a plugin | The agents' instructions | **Only when you need it, with the reason** |
| **An app** | An agent built or changed it | The agents' instructions | **The same** |
| A question tab or dialog, or the ticket it belongs to | An agent asks you something | Helenite | Stays: it says what it asks |
| A doc beside a question | The question names that doc | Helenite | Stays: it closes with the question |
| A changed file, side by side | An agent asks to make an edit | Helenite | Stays: it waits for your answer |
| A browser tab | An agent browses in a tab, or a site asks for a human check | The agent; Helenite for the check | Stays: a notice explains the check |
| A session tab | A ticket or an agent starts | Helenite | Stays: behind the tab you are in, if a session is open |
| Setup | First start, until it is finished | Helenite | Stays |

The work queue opens no docs by itself. It shows them as links on the ticket.

## The rule

> Open a page in the user's window only when they asked to see it, or must read or act on it now and no question or ticket already shows it. Always give the reason. Check your own work out of sight. Otherwise, name the page in your answer.

| An agent… | Today | With the rule |
| --- | --- | --- |
| Writes a design and asks you to approve it | Page and question | Question only: the doc is in it or beside it |
| Changes a note as part of its work | Page opens | Nothing opens; its answer names the note |
| Writes something you asked to see | Page opens | Page opens and says why |
| Checks that a note or plugin draws | Page opens | Checked in the hidden test copy |
| Checks an app after its change is live | App opens | App opens and says why, if the hidden copy cannot show it |

## What you see when one does open

```mockup
title: A page an agent opened (normal width)
width: 860
height: 350
<style>
  body { margin: 0; }
  .pane { height: 330px; }
  .view-header { display: flex; align-items: center; }
  .bar { flex: 1 1 auto; min-width: 0; }
  .hel-opened-by.hel-callout { margin: 0; border-radius: 0; border-width: 0 0 1px; flex: none; flex-wrap: nowrap; align-items: flex-start; padding: var(--size-4-2) var(--size-4-4); }
  .hel-opened-by .hel-callout-text { overflow-wrap: anywhere; align-self: center; }
  .why { font-weight: var(--font-semibold); }
  .by { color: var(--text-muted); }
  .page { padding: var(--size-4-4) var(--size-4-8); }
</style>
<div class="workspace-leaf-content pane">
  <div class="view-header">
    <div class="view-header-left"><div class="view-header-nav-buttons">
      <button class="clickable-icon" aria-label="Navigate back" aria-disabled="true"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="m12 19-7-7 7-7M19 12H5"/></svg></button>
      <button class="clickable-icon" aria-label="Navigate forward" aria-disabled="true"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button>
      <button class="clickable-icon view-header-reload" aria-label="Reload"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5"/></svg></button>
    </div></div>
    <div class="hel-omnibox bar"><div class="view-header-title-container mod-at-start"><div class="view-header-title-parent">Notes</div><span class="view-header-breadcrumb-separator">/</span><div class="view-header-title">Lisbon trip</div></div></div>
    <div class="view-actions">
      <button class="clickable-icon view-action" aria-label="Bookmark"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2L5.8 21 7 14.2 2 9.3l6.9-1z"/></svg></button>
      <button class="clickable-icon view-action" aria-label="More options"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg></button>
    </div>
  </div>
  <div class="hel-callout callout is-accent hel-opened-by" data-callout="note" id="strip">
    <div class="hel-callout-text"><span class="why">You asked to see the finished plan.</span> <span class="by">Opened by</span> <button type="button" class="hel-button is-link" title="Show this session"><span class="hel-button-text">Plan the Lisbon trip</span></button></div>
    <button type="button" class="hel-button is-icon clickable-icon hel-callout-action" id="close" aria-label="Hide this" title="Hide this"><span class="hel-button-icon"><svg class="svg-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg></span></button>
  </div>
  <div class="view-content"><div class="markdown-rendered page"><h1>Lisbon trip</h1><p>Four days in May, two of them by the sea.</p><h2>Day 1</h2><p>Arrive at noon, then a walk through Alfama.</p></div></div>
</div>
<script>document.getElementById('close').addEventListener('click', () => { document.getElementById('strip').hidden = true; });</script>
```

The reason comes first, then the session that opened it. The session's name takes you to that session; × hides the strip.

```mockup
title: The same page in a narrow pane, with a long reason
width: 380
height: 380
<style>
  body { margin: 0; }
  .pane { height: 360px; }
  .view-header { display: flex; align-items: center; }
  .bar { flex: 1 1 auto; min-width: 0; }
  .hel-opened-by.hel-callout { margin: 0; border-radius: 0; border-width: 0 0 1px; flex: none; flex-wrap: nowrap; align-items: flex-start; padding: var(--size-4-2) var(--size-4-4); }
  .hel-opened-by .hel-callout-text { overflow-wrap: anywhere; align-self: center; }
  .why { font-weight: var(--font-semibold); }
  .by { color: var(--text-muted); }
  .page { padding: var(--size-4-4); }
</style>
<div class="workspace-leaf-content pane">
  <div class="view-header is-narrow">
    <div class="view-header-left"><div class="view-header-nav-buttons">
      <button class="clickable-icon" aria-label="Navigate back" aria-disabled="true"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="m12 19-7-7 7-7M19 12H5"/></svg></button>
      <button class="clickable-icon" aria-label="Navigate forward" aria-disabled="true"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button>
      <button class="clickable-icon view-header-reload" aria-label="Reload"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5"/></svg></button>
    </div></div>
    <div class="hel-omnibox bar"><div class="view-header-title-container mod-at-start"><div class="view-header-title">Lisbon trip</div></div></div>
    <div class="view-actions">
      <button class="clickable-icon view-action" aria-label="More options"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg></button>
    </div>
  </div>
  <div class="hel-callout callout is-accent hel-opened-by" data-callout="note" id="strip">
    <div class="hel-callout-text"><span class="why">Fill in your hotel address under Day 1. I cannot plan the walk from there without it.</span> <span class="by">Opened by</span> <button type="button" class="hel-button is-link" title="Show this session"><span class="hel-button-text">Plan the Lisbon trip</span></button></div>
    <button type="button" class="hel-button is-icon clickable-icon hel-callout-action" id="close" aria-label="Hide this" title="Hide this"><span class="hel-button-icon"><svg class="svg-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg></span></button>
  </div>
  <div class="view-content"><div class="markdown-rendered page"><h1>Lisbon trip</h1><p>Four days in May, two of them by the sea.</p><h2>Day 1</h2><p>Hotel address:</p></div></div>
</div>
<script>document.getElementById('close').addEventListener('click', () => { document.getElementById('strip').hidden = true; });</script>
```

A long reason wraps, so you can always read all of it.

## Decisions to lock

All of these are my call; change any of them.

| Decision | Choice | Instead of |
| --- | --- | --- |
| When an agent opens a page | Only when you asked, or must read or act on it now and nothing else shows it | Every note it writes (today), or never |
| Placement | A strip between the page's address bar and its content | A toast, which is gone when you look; a mark on the tab, which has no room for a reason |
| Icon or text | Text for the reason, a × to hide it | An icon with the reason in its tooltip |
| Lines | One when it fits; wraps in a narrow pane. A reason is at most 120 characters | Cutting the text short |
| No strip | On pages you opened, and in the other cases in the first table. No empty space is kept for it | A strip on everything |
| No reason given | An agent cannot open the page without one | A strip that says only who |
| How long it stays | Until you hide it, open something else in that tab, close the tab or restart | Saved with the tab |
| Which tab | The tab that already shows the page, else a new one | Replacing the page in front of you, which can happen today |
| Typing | The page comes to the front, but your cursor stays where you were typing | Moving the cursor into the page |

## Not doing

- No setting to turn this off.
- No strip on browser tabs, questions, changed files or sessions.
- Pages opening as raw markdown, as in your screenshot, is its own ticket: HELENITE-686.

## For the build

**Design-system parts:** `ui.callout` (tone `accent`, the text as a fragment, the × as its `action`) and `ui.button` (`link` for the session, `icon` for the ×). None is missing. The strip's flat edges are a few lines of layout CSS, like the strip an app shows while an agent checks its width.

**1. helenite-extras (this ticket, first).** It works without the app half: agents open less, and say why in their answer.

- `packages/helenite-cc/prompts/addendum.md`: the full rule, replacing line 8's "workspace_open it". Checks become `note_render_check`, then `view_screenshot` with `doc` for drawings or `scratch_open` with `files` for a plain note's layout. Until the tool has `reason`, the agent gives it in its answer.
- The same rule in one line, with the same words, in these skills under `packages/helenite-cc/skills/`:

| Skill | What changes |
| --- | --- |
| `helenite-content` (line 8) | Check without opening |
| `helenite-docs` ("After writing") | "Open the doc" goes |
| `helenite-idea` (line 104) | `workspace_open` goes; the approval question shows the doc |
| `helenite-plugin-creator` (step 4), `helenite-plugins` (step 4) | Check in the test copy; open live only with a reason |
| `helenite-apps`, `helenite-app-frameworks` ("Before telling the user it is done"), `helenite-build-workflow` (step 5) | `app_open` with a reason when a live check is needed |
| `helenite-layout` (line 12) | Documents `reason` |
| `helenite-notes` ("Design review") | Do not open the doc as well as asking |

- `docs/site/agents/ide.mdx`: a short "Why did a page open?" section with the first table.
- `packages/helenite-cc/test/plugin.test.mjs`: the addendum holds the rule, and no skill tells an agent to open a note to check it.

**2. helenite (a ticket the build session files there).**

- `packages/agent-bridge/src/mcp-tools.ts` and `mcp-apps.ts`: `workspace_open` (not with `url`) and `app_open` take a required `reason` of at most 120 characters, and pass on the session's id and title.
- `apps/desktop/src/renderer/agent-requests.ts`: use the tab that shows the page, else a new one, and keep the keyboard focus (as `openNote` in `plugins/core-terminal/src/sessions.ts` does).
- A new `apps/desktop/src/renderer/opened-by.ts` draws the strip between `.view-header` and `.view-content`, and removes it when the tab shows something else.

**How to check**

1. `pnpm test`, `pnpm typecheck` and `pnpm check:size` in both repositories.
2. In a session, ask for a small change to a note: nothing opens, and the answer names it. Ask to see the note: it opens with the strip.
3. Ask for a short design doc: only the question opens.
4. In the test copy: the strip at normal width and 380 px, light and dark, with a long reason; × hides it; opening another note in the tab removes it; Back and Forward still work; text typed in a session stays there.
