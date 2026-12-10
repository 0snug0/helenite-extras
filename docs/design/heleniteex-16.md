# GUI session: settings you can change, and prompts that never get stuck

HELENITEEX-16. Approve this and two tasks get built: HELENITEEX-15, then HELENITEEX-17.

**Goal.** In a GUI session you can see and change model, effort and mode. A prompt you type while Claude is waiting on you is never lost or stuck: you can see it, send it now or cancel it.

## 1. Engineering review

The code is in the Helenite app (`~/Personal/helenite`), not in `helenite-extras`. Both tasks are built there and land together.

### Why the prompt got stuck

A GUI prompt goes from the message box straight to the Claude process (`plugins/core-terminal/src/chat/view.ts`, `send()`). The background service never sees it. While a question is waiting, `send()` does one of two things (`chat/asks.ts`, `replyToAsk`):

- A simple question: your text becomes its answer. "Change to auto mode" answers the question but changes no mode, so Claude asks again.
- Any other question, such as a plan approval: your text is refused and stays in the box.

### Approach

| Part | What we do | Why |
|---|---|---|
| Waiting prompts | A small queue in the chat, new file `chat/queue.ts` | The chat is the only thing that sends GUI prompts |
| Changing settings | Tell the running Claude process (`set_model`, `set_permission_mode`, `apply_flag_settings` for effort) | Applies live, no restart |
| Keeping GUI and Terminal the same | The background service saves the three values on the session | Switching views restarts Claude with the saved values |

Rejected: a queue in the background service. Every GUI prompt would have to be re-routed through it for no gain.

### Change to the approved HELENITEEX-15 design

Its behaviour and screens stay. Two points of its approach change:

1. The prompt queue lives in the chat, not the background service. The service only saves model, effort and mode.
2. No `--resume` restart is needed to change a setting. Its step 3 question is answered: the three requests above exist in the installed Claude Code SDK. The build still has to try them against the real program.

### Risks

- **Control requests are untested here.** If effort cannot change live, the Effort row says "Applies when the session restarts".
- **Bypass permissions** can only be switched on if the session started with it allowed. Otherwise that choice is greyed out with a tooltip.
- **Terminal changes read back.** Mode comes with every hook the terminal fires, and model from the transcript. Effort changed with `/effort` in the terminal may not be read back; the build checks.
- `chat/view.ts` is 494 lines, just under the 500 limit, so the queue and the settings rows each get their own file.
- Both tasks edit the same footer and queue. They run one after the other, not in parallel.

## 2. Design

One screen changes: the bottom of the GUI session. The Model, Effort and Mode rows come from HELENITEEX-15. The queued list with its two buttons is HELENITEEX-15's "Queued" line plus the controls from HELENITEEX-17. The Terminal view looks the same as today.

```mockup
title: GUI session, a question is waiting (normal width)
width: 560
<style>
.q{display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-1) var(--size-4-2);border:1px dashed var(--background-modifier-border);border-radius:var(--radius-s);margin-bottom:var(--size-4-1)}
.q span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.m{color:var(--text-muted);font-size:var(--font-ui-smaller)}
.set{display:grid;grid-template-columns:auto 1fr;gap:var(--size-4-1) var(--size-4-3);align-items:center;margin-top:var(--size-4-2)}
.card{margin-bottom:var(--size-4-3)}
.row{display:flex;gap:var(--size-4-2)}
.foot{padding:var(--size-4-2) var(--size-4-3)}
</style>
<div class="foot">
  <div class="hel-card card"><div class="hel-card-head"><div class="hel-card-title">Which database should I use?</div></div>
    <div class="hel-card-body row"><button class="hel-button">SQLite</button><button class="hel-button">Postgres</button></div></div>
  <div class="m">Queued: sent after your answer</div>
  <div class="q"><span>Also add a test for the empty case</span>
    <button class="clickable-icon" aria-label="Send now" title="Send now: skips the question"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg></button>
    <button class="clickable-icon" aria-label="Cancel" title="Cancel: removes it unsent"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></div>
  <div class="hel-composer is-card"><textarea class="hel-composer-input" rows="2" placeholder="Message Claude Code…  (/ for commands)"></textarea></div>
  <div class="set">
    <span class="m">Model</span><select class="hel-select dropdown is-compact"><option>Opus</option></select>
    <span class="m">Effort</span><select class="hel-select dropdown is-compact"><option>Medium</option></select>
    <span class="m">Mode</span><select class="hel-select dropdown is-compact"><option>Auto</option><option>Ask permissions</option><option>Accept edits</option><option>Plan mode</option></select>
  </div>
  <div class="m">Changes apply from the next message.</div>
</div>
```

```mockup
title: Narrow pane, two long prompts queued
width: 300
<style>
.q{display:flex;align-items:center;gap:var(--size-4-1);padding:var(--size-4-1) var(--size-4-2);border:1px dashed var(--background-modifier-border);border-radius:var(--radius-s);margin-bottom:var(--size-4-1)}
.q span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.m{color:var(--text-muted);font-size:var(--font-ui-smaller)}
.set{display:flex;flex-direction:column;gap:var(--size-4-1);margin-top:var(--size-4-2)}
.foot{padding:var(--size-4-2)}
</style>
<div class="foot">
  <div class="m">Queued: sent when this turn ends</div>
  <div class="q"><span title="Also add a test for the empty case and for a very long name">Also add a test for the empty case and for a very long name</span><button class="clickable-icon" aria-label="Send now" title="Send now">↑</button><button class="clickable-icon" aria-label="Cancel" title="Cancel">×</button></div>
  <div class="q"><span title="Then update the changelog">Then update the changelog</span><button class="clickable-icon" aria-label="Send now" title="Send now">↑</button><button class="clickable-icon" aria-label="Cancel" title="Cancel">×</button></div>
  <div class="hel-composer is-card"><textarea class="hel-composer-input" rows="2" placeholder="Message Claude Code…"></textarea></div>
  <div class="set">
    <span class="m">Model</span><select class="hel-select dropdown is-compact"><option>Opus</option></select>
    <span class="m">Effort</span><select class="hel-select dropdown is-compact"><option>Medium</option></select>
    <span class="m">Mode</span><select class="hel-select dropdown is-compact"><option>Auto</option></select>
  </div>
  <div class="m">Changes apply from the next message.</div>
</div>
```

The arrows and crosses are Lucide `arrow-up` and `x` in the build. With nothing queued, the queued list takes no space.

### Decisions to lock

| # | Decision | Choice |
|---|---|---|
| 1 | Where the settings sit | Three rows under the message box, above the usage bar |
| 2 | Typing an answer | Text that names a choice answers it ("allow", "deny", a button's label). "Change to auto mode" also changes the mode. Anything else is queued (from HELENITEEX-15) |
| 3 | A prompt typed while Claude is working | It is queued too, and sent when the turn ends. Today it goes in at once; **Send now** still does that |
| 4 | Send now while a question or permission is waiting | Dismisses the question (or denies the permission), then sends your prompt |
| 5 | Cancel | Removes the prompt unsent |
| 6 | Switching to Terminal with prompts queued | They go back into the unsent draft, so nothing is lost |
| 7 | Buttons | Two icons with tooltips, one line per queued prompt, long text cut with the full text on hover |

## 3. Tasks

### HELENITEEX-15: settings rows, and no more stuck prompts (first)

Built from its approved design, with the two approach changes above.

- `plugins/core-terminal/src/chat/queue.ts` (new): holds prompts while a question or permission waits, sends them in order after.
- `chat/asks.ts`, `chat/view.ts`: typed text answers a matching choice or goes to the queue.
- `chat/settings-rows.ts` (new): Model, Effort, Mode, using the choices in `packages/harnesses/src/launch.ts`.
- `chat/stream.ts`: the three control requests; read the current values from the process.
- `packages/agent-bridge` (`vault-runtime.ts`, `bridge.ts`, `client.ts`, `note-options.ts`, `hooks.ts`) and `apps/desktop/src/renderer/agent-link.ts`: save the values on the session.

**Check:** type "Change to auto mode" at a confirmation: the mode changes and no second ask appears. Type something else: it shows as queued and is sent after the answer. Change the model, switch to Terminal and back: it holds.

### HELENITEEX-17: Send now and Cancel (needs HELENITEEX-15)

- `chat/queue.ts`: remove one, send one now; also hold prompts while a turn runs (decision 3).
- `chat/queued-list.ts` (new) and `terminal.css`: the list above the message box.
- `chat/view.ts` `onClose`: queued text goes into the draft (decision 6).

**Check:** with a prompt held behind a question, Send now dismisses the question and the prompt is sent; Cancel removes it and nothing is sent. Same behind a permission and during a running turn. Switch to Terminal with one queued: it is in the draft.

### For both

Tests in `plugins/core-terminal` for the queue and typed answers. Run build, typecheck, test and `check:size`. Screenshot the GUI session at normal and narrow width, light and dark, with nothing queued and with long text.

## Not doing

Settings rows for other harnesses (Codex, OpenCode, Antigravity), editing a queued prompt, and reordering the queue.
