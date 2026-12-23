# Answer in the page, not in a dialog over it

When an agent wants your review of a page, the page opens and you answer in it. **I need your yes on the page below.**

## Why

"It opened the page, with a modal covering it first, and then I answered the question. So maybe if the page is just opened and I answer the questions directly in the page, rather than in a modal it makes more sense."

That is what happened with `agents-page.md`. The agent opened it, because its instructions say to open every note it writes. Moments later it asked for your review, and Helenite showed that in a dialog on top. The dialog held its own copy of the page, so once you had answered, the page underneath was left with nothing to say why it was there.

## What changes for you

1. The agent asks for your review. The page comes to the front, with no dialog.
2. A line at the top says it wants your review, and which session asks.
3. Each part under review has its answer right below it. The rest of the page reads as usual.
4. You press the button at the bottom. The line, the answers and the button go away.

```mockup
title: A page under review (normal width)
width: 860
height: 704
<style>
  body { margin: 0; }
  .pane { height: 680px; }
  .view-header { display: flex; align-items: center; }
  .bar { flex: 1 1 auto; min-width: 0; }
  .ask-page-strip.hel-callout { margin: 0; border-radius: 0; border-width: 0 0 1px; flex: none; padding: var(--size-4-2) var(--size-4-4); }
  .ask-page-strip strong { font-weight: var(--font-semibold); }
  .page { padding: 0 var(--size-4-12) var(--size-4-4); }
  .page .hel-card { margin: var(--size-4-3) 0 var(--size-4-6); }
  .page .hel-card-body { padding-top: var(--size-4-3); display: flex; flex-direction: column; gap: var(--size-4-2); }
  .page textarea { width: 100%; box-sizing: border-box; }
  .ask-page-foot { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: var(--size-4-2); padding: var(--size-4-2) var(--size-4-4); border-top: 1px solid var(--background-modifier-border); }
  .ask-page-foot .end { margin-left: auto; display: flex; gap: var(--size-4-2); }
</style>
<div class="workspace-leaf-content pane">
  <div class="view-header">
    <div class="view-header-left"><div class="view-header-nav-buttons">
      <button class="clickable-icon" aria-label="Navigate back" aria-disabled="true"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="m12 19-7-7 7-7M19 12H5"/></svg></button>
      <button class="clickable-icon" aria-label="Navigate forward" aria-disabled="true"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button>
      <button class="clickable-icon view-header-reload" aria-label="Reload"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5"/></svg></button>
    </div></div>
    <div class="hel-omnibox bar"><div class="view-header-title-container mod-at-start"><div class="view-header-title-parent">docs / design</div><span class="view-header-breadcrumb-separator">/</span><div class="view-header-title">agents-page</div></div></div>
    <div class="view-actions">
      <button class="clickable-icon view-action" aria-label="Bookmark"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2L5.8 21 7 14.2 2 9.3l6.9-1z"/></svg></button>
      <button class="clickable-icon view-action" aria-label="More options"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg></button>
    </div>
  </div>
  <div class="hel-callout callout is-accent ask-page-strip" data-callout="note" id="strip">
    <div class="hel-callout-text"><strong>Claude wants your review of this page.</strong> Asked by <button type="button" class="hel-button is-link" title="Show this session"><span class="hel-button-text">Redesign the Agents page</span></button></div>
  </div>
  <div class="view-content"><div class="markdown-rendered page">
    <h1>Agents page: one readable list</h1>
    <h2>The page</h2>
    <p>One centred column: what needs you, the agents, and what runs next.</p>
    <div class="hel-card is-compact" data-answer><div class="hel-card-body">
      <div class="hel-choice-list" role="listbox" aria-label="The page"><div class="hel-choice is-selected" role="option" tabindex="0" aria-selected="true"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Looks good</span></div></div><kbd class="hel-choice-key">1</kbd></div></div>
      <textarea class="hel-input" rows="1" placeholder="Or say what to change…" aria-label="What to change in The page"></textarea>
    </div></div>
    <h2>Not doing</h2>
    <p>The editor and the side-bar widget stay as they are.</p>
    <div class="hel-card is-compact" data-answer><div class="hel-card-body">
      <div class="hel-choice-list" role="listbox" aria-label="Not doing"><div class="hel-choice is-selected" role="option" tabindex="0" aria-selected="true"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Approve, build here</span><span class="hel-badge is-accent hel-choice-tag">recommended</span></div><div class="hel-choice-detail">Built now, in this session.</div></div><kbd class="hel-choice-key">1</kbd></div><div class="hel-choice" role="option" tabindex="0" aria-selected="false"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Approve, file a ticket</span></div><div class="hel-choice-detail">Built later, from the work queue.</div></div><kbd class="hel-choice-key">2</kbd></div></div>
      <textarea class="hel-input" rows="1" placeholder="Or say what to change…" aria-label="What to change in Not doing"></textarea>
    </div></div>
  </div></div>
  <div class="ask-page-foot" id="foot">
    <span class="hel-status-text">2 parts to review</span>
    <div class="end"><button type="button" class="hel-button">Decline</button><button type="button" class="hel-button is-primary mod-cta" id="send">Approve</button></div>
  </div>
</div>
<script>
  const sent = { approve: 'Approve', change: 'Send answers' };
  const sync = () => {
    let changed = false;
    document.querySelectorAll('[data-answer]').forEach((a) => {
      const typed = a.querySelector('textarea').value.trim();
      const first = a.querySelector('.hel-choice');
      a.querySelectorAll('.hel-choice').forEach((c) => c.classList.toggle('is-selected', !typed && c === (a.picked || first)));
      if (typed || (a.picked && a.picked !== first)) changed = true;
    });
    document.getElementById('send').textContent = changed ? sent.change : sent.approve;
  };
  document.querySelectorAll('[data-answer]').forEach((a) => {
    a.querySelectorAll('.hel-choice').forEach((c) => c.addEventListener('click', () => { a.picked = c; a.querySelector('textarea').value = ''; sync(); }));
    a.querySelector('textarea').addEventListener('input', sync);
  });
  document.getElementById('send').addEventListener('click', () => {
    document.querySelectorAll('[data-answer], #strip, #foot').forEach((e) => { e.hidden = true; });
  });
</script>
```

Try it: pick another answer or type a change, and the button turns from **Approve** to **Send answers**. Press it to see the page afterwards.

```mockup
title: The same page in a narrow pane
width: 380
height: 704
<style>
  body { margin: 0; }
  .pane { height: 680px; }
  .view-header { display: flex; align-items: center; }
  .bar { flex: 1 1 auto; min-width: 0; }
  .ask-page-strip.hel-callout { margin: 0; border-radius: 0; border-width: 0 0 1px; flex: none; padding: var(--size-4-2) var(--size-4-4); }
  .ask-page-strip strong { font-weight: var(--font-semibold); }
  .page { padding: 0 var(--size-4-4) var(--size-4-4); }
  .page .hel-card { margin: var(--size-4-3) 0 var(--size-4-6); }
  .page .hel-card-body { padding-top: var(--size-4-3); display: flex; flex-direction: column; gap: var(--size-4-2); }
  .page textarea { width: 100%; box-sizing: border-box; }
  .ask-page-foot { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: var(--size-4-2); padding: var(--size-4-2) var(--size-4-4); border-top: 1px solid var(--background-modifier-border); }
  .ask-page-foot .end { margin-left: auto; display: flex; gap: var(--size-4-2); }
</style>
<div class="workspace-leaf-content pane">
  <div class="view-header is-narrow">
    <div class="view-header-left"><div class="view-header-nav-buttons">
      <button class="clickable-icon" aria-label="Navigate back" aria-disabled="true"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="m12 19-7-7 7-7M19 12H5"/></svg></button>
      <button class="clickable-icon" aria-label="Navigate forward" aria-disabled="true"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button>
      <button class="clickable-icon view-header-reload" aria-label="Reload"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5"/></svg></button>
    </div></div>
    <div class="hel-omnibox bar"><div class="view-header-title-container mod-at-start"><div class="view-header-title">agents-page</div></div></div>
    <div class="view-actions">
      <button class="clickable-icon view-action" aria-label="More options"><svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg></button>
    </div>
  </div>
  <div class="hel-callout callout is-accent ask-page-strip" data-callout="note" id="strip">
    <div class="hel-callout-text"><strong>Claude wants your review of this page.</strong> Asked by <button type="button" class="hel-button is-link" title="Show this session"><span class="hel-button-text">Redesign the Agents page</span></button></div>
  </div>
  <div class="view-content"><div class="markdown-rendered page">
    <h1>Agents page: one readable list</h1>
    <h2>The page</h2>
    <p>One centred column: what needs you, the agents, and what runs next.</p>
    <div class="hel-card is-compact" data-answer><div class="hel-card-body">
      <div class="hel-choice-list" role="listbox" aria-label="The page"><div class="hel-choice is-selected" role="option" tabindex="0" aria-selected="true"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Looks good</span></div></div><kbd class="hel-choice-key">1</kbd></div></div>
      <textarea class="hel-input" rows="1" placeholder="Or say what to change…" aria-label="What to change in The page"></textarea>
    </div></div>
    <h2>Not doing</h2>
    <p>The editor and the side-bar widget stay as they are.</p>
    <div class="hel-card is-compact" data-answer><div class="hel-card-body">
      <div class="hel-choice-list" role="listbox" aria-label="Not doing"><div class="hel-choice is-selected" role="option" tabindex="0" aria-selected="true"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Approve, build here</span><span class="hel-badge is-accent hel-choice-tag">recommended</span></div><div class="hel-choice-detail">Built now, in this session.</div></div><kbd class="hel-choice-key">1</kbd></div><div class="hel-choice" role="option" tabindex="0" aria-selected="false"><span class="hel-choice-indicator is-radio"></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Approve, file a ticket</span></div><div class="hel-choice-detail">Built later, from the work queue.</div></div><kbd class="hel-choice-key">2</kbd></div></div>
      <textarea class="hel-input" rows="1" placeholder="Or say what to change…" aria-label="What to change in Not doing"></textarea>
    </div></div>
  </div></div>
  <div class="ask-page-foot" id="foot">
    <span class="hel-status-text">2 parts to review</span>
    <div class="end"><button type="button" class="hel-button">Decline</button><button type="button" class="hel-button is-primary mod-cta" id="send">Approve</button></div>
  </div>
</div>
<script>
  const sent = { approve: 'Approve', change: 'Send answers' };
  const sync = () => {
    let changed = false;
    document.querySelectorAll('[data-answer]').forEach((a) => {
      const typed = a.querySelector('textarea').value.trim();
      const first = a.querySelector('.hel-choice');
      a.querySelectorAll('.hel-choice').forEach((c) => c.classList.toggle('is-selected', !typed && c === (a.picked || first)));
      if (typed || (a.picked && a.picked !== first)) changed = true;
    });
    document.getElementById('send').textContent = changed ? sent.change : sent.approve;
  };
  document.querySelectorAll('[data-answer]').forEach((a) => {
    a.querySelectorAll('.hel-choice').forEach((c) => c.addEventListener('click', () => { a.picked = c; a.querySelector('textarea').value = ''; sync(); }));
    a.querySelector('textarea').addEventListener('input', sync);
  });
  document.getElementById('send').addEventListener('click', () => {
    document.querySelectorAll('[data-answer], #strip, #foot').forEach((e) => { e.hidden = true; });
  });
</script>
```

The page scrolls between the top line and the button, so both stay in view.

**When an agent opens a page with nothing to ask**, for you to check its work, it still opens. Its message then says which page it opened and what to look at.

## Decisions to lock

All of these are my call, from what you wrote.

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | Each answer below its part of the page | All answers together at the end, or in a side pane |
| Which tab | The tab that already shows the page, else a new one | A second tab for the question |
| Top line | One line that stays: it wants your review, and who asks. It wraps when narrow | No line, which leaves you guessing |
| Answers | All in view, with the recommended one picked, as today | Folded parts that open one by one |
| Buttons | Two, in words: **Decline**, and **Approve** or **Send answers**. No icon is clear for these | Four, with "Approve all" and "Snooze" |
| Not now | Leave or close the tab. The review waits in the Inbox, which opens the page again | A Snooze button |
| After you answer | A page that was already open stays, as a normal page. One the review opened closes, and you are back where you were | Leaving it open with no reason |
| Your typing | The page comes to the front, but the cursor stays where you were typing | Taking the cursor |
| A part the page does not have | Its heading, the agent's summary and the answer, at the end of the page | Hiding it |
| Nothing to review | No line, no answers, no space kept for them | |

## Not doing

- Questions that are not a review of a page keep their dialog.
- A review that belongs to a ticket is still answered on the ticket.
- Sessions you follow from the Claude app still ask there, as the app cannot show a page.
- Pages that open as raw markdown are HELENITE-686.

## For the build

**Design-system parts:** `ui.callout` (accent, the top line), `ui.card` (compact, around each answer), `ui.choiceList` (radio), `ui.markdownField` (the box to type in, drawn here as a plain one), `ui.statusText` and `ui.button` (`link`, default, `primary`). None is missing. New is only layout CSS for the top line and the bottom bar.

**1. helenite-extras (this ticket, first).** It works alone: the page no longer opens under the dialog.

- `packages/helenite-cc/prompts/addendum.md`: before asking for a `review`, do not open the doc, as the review shows it. Check it with `note_render_check` and `view_screenshot` with `doc`. When you open any other page, use a new tab and say in your message which page and what to look at.
- The same words in the skills that tell agents to open a page, under `packages/helenite-cc/skills/`: `helenite-content` (line 8), `helenite-docs` ("After writing"), `helenite-idea` (line 104), `helenite-notes` ("Design review"), `helenite-plugin-creator` and `helenite-plugins` (step 4).
- `packages/helenite-cc/test/plugin.test.mjs`: the addendum holds the rule, and `helenite-docs` and `helenite-idea` no longer open the doc before a review.

**2. helenite (a ticket the build session files there).** All under `plugins/`.

- `core-ask-widgets/src/doc-view.ts`: `AskDocView` already draws a doc in its own tab, one in a session's worktree too. With a pending review it also draws the top line, an answer after each section and the bottom bar. The answers come from the same `FormState` as the card (`form.ts`). Put this in a new `review-page.ts`.
- `core-ask-widgets/src/ask-tabs.ts`: a review opens that view on the doc, also when its session has a live chat. On the answer, the tab goes back to the note or closes.
- `core-agent-inbox/src/dialog.ts` and `main.ts`: a review never opens the dialog. The Inbox, Cmd+Shift+A and notifications go to its page.
- A doc that cannot be found keeps today's card, with its warning.
- Keys as today, once the page has the cursor: 1–9 pick, Tab next, Enter send, Esc decline (it asks first).

**How to check**

1. `pnpm test`, `pnpm typecheck` and `pnpm check:size` in both repositories.
2. A review from a session with its chat open: the page comes to the front once, with no dialog, and text typed in the chat stays there.
3. Approve, change one part, and decline: the agent gets the same answers as from the card.
4. With the doc open before, and not: the tab stays, or closes.
5. Close the tab unanswered, then open the review from the Inbox: typed text is still there.
6. In the test copy: 860 and 380 px, light and dark, a long page, a missing section, Back and Forward.
