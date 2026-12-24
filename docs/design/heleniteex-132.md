# Long messages in editor boxes, and dictation in the docs

Two small follow-ups to dictating in chat (HELENITE-709). Approve the box behaviour and the wording below.

## The text box grows

A message box that uses the markdown editor stays at its resting height however much you type. You see this in New ticket and in comment boxes. It will grow with the text, up to its usual maximum (320 px), then scroll. The New session and chat boxes already do this.

```mockup
title: A long description in New ticket, Advanced
width: 760
height: 480
<style>
/* stands in for the app's editor, which starts from no height */
.hel-composer-host { display: flex; flex-direction: column; }
.hel-composer-host .cm-editor { display: flex; flex-direction: column; flex: 1 1 0px; min-height: 0; overflow: hidden; }
.hel-composer-host .cm-scroller { overflow: auto; min-height: 0; }
.hel-composer-host .cm-content { white-space: pre-wrap; }
/* the fix */
.hel-composer.fixed > .hel-composer-host .cm-editor { flex: 1 0 auto; }
</style>
<p>Now: stays at four lines and scrolls</p><div class="hel-composer is-card " style="--hel-composer-rows:4"><div class="hel-composer-host" style="--hel-composer-rows:4"><div class="cm-editor"><div class="cm-scroller"><div class="cm-content"><div class="cm-line">The planting calendar should show rain for each day.</div><div class="cm-line"><br></div><div class="cm-line">- Show the chance of rain under the date.</div><div class="cm-line">- Leave days without a forecast empty.</div><div class="cm-line">- Mark frost days with a snowflake icon.</div><div class="cm-line">- On a phone, keep the column narrow.</div><div class="cm-line">- Keep the old colours in dark theme.</div><div class="cm-line"><br></div><div class="cm-line">Done means all of this works for next week.</div></div></div></div></div><div class="hel-composer-footer"><button class="hel-button is-icon clickable-icon hel-composer-send" aria-label="Add ticket" title="Add ticket"><span class="hel-button-icon"><svg class="svg-icon lucide-arrow-up" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg></span></button></div></div>
<p>With the fix: grows with the text</p><div class="hel-composer is-card fixed" style="--hel-composer-rows:4"><div class="hel-composer-host" style="--hel-composer-rows:4"><div class="cm-editor"><div class="cm-scroller"><div class="cm-content"><div class="cm-line">The planting calendar should show rain for each day.</div><div class="cm-line"><br></div><div class="cm-line">- Show the chance of rain under the date.</div><div class="cm-line">- Leave days without a forecast empty.</div><div class="cm-line">- Mark frost days with a snowflake icon.</div><div class="cm-line">- On a phone, keep the column narrow.</div><div class="cm-line">- Keep the old colours in dark theme.</div><div class="cm-line"><br></div><div class="cm-line">Done means all of this works for next week.</div></div></div></div></div><div class="hel-composer-footer"><button class="hel-button is-icon clickable-icon hel-composer-send" aria-label="Add ticket" title="Add ticket"><span class="hel-button-icon"><svg class="svg-icon lucide-arrow-up" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg></span></button></div></div>
```

Look at how much of the text each box shows.

```mockup
title: The same box, narrow
width: 380
height: 560
<style>
/* stands in for the app's editor, which starts from no height */
.hel-composer-host { display: flex; flex-direction: column; }
.hel-composer-host .cm-editor { display: flex; flex-direction: column; flex: 1 1 0px; min-height: 0; overflow: hidden; }
.hel-composer-host .cm-scroller { overflow: auto; min-height: 0; }
.hel-composer-host .cm-content { white-space: pre-wrap; }
/* the fix */
.hel-composer.fixed > .hel-composer-host .cm-editor { flex: 1 0 auto; }
</style>
<p>Now: stays at four lines and scrolls</p><div class="hel-composer is-card " style="--hel-composer-rows:4"><div class="hel-composer-host" style="--hel-composer-rows:4"><div class="cm-editor"><div class="cm-scroller"><div class="cm-content"><div class="cm-line">The planting calendar should show rain for each day.</div><div class="cm-line"><br></div><div class="cm-line">- Show the chance of rain under the date.</div><div class="cm-line">- Leave days without a forecast empty.</div><div class="cm-line">- Mark frost days with a snowflake icon.</div><div class="cm-line">- On a phone, keep the column narrow.</div><div class="cm-line">- Keep the old colours in dark theme.</div><div class="cm-line"><br></div><div class="cm-line">Done means all of this works for next week.</div></div></div></div></div><div class="hel-composer-footer"><button class="hel-button is-icon clickable-icon hel-composer-send" aria-label="Add ticket" title="Add ticket"><span class="hel-button-icon"><svg class="svg-icon lucide-arrow-up" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg></span></button></div></div>
<p>With the fix: grows with the text</p><div class="hel-composer is-card fixed" style="--hel-composer-rows:4"><div class="hel-composer-host" style="--hel-composer-rows:4"><div class="cm-editor"><div class="cm-scroller"><div class="cm-content"><div class="cm-line">The planting calendar should show rain for each day.</div><div class="cm-line"><br></div><div class="cm-line">- Show the chance of rain under the date.</div><div class="cm-line">- Leave days without a forecast empty.</div><div class="cm-line">- Mark frost days with a snowflake icon.</div><div class="cm-line">- On a phone, keep the column narrow.</div><div class="cm-line">- Keep the old colours in dark theme.</div><div class="cm-line"><br></div><div class="cm-line">Done means all of this works for next week.</div></div></div></div></div><div class="hel-composer-footer"><button class="hel-button is-icon clickable-icon hel-composer-send" aria-label="Add ticket" title="Add ticket"><span class="hel-button-icon"><svg class="svg-icon lucide-arrow-up" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg></span></button></div></div>
```

Narrow panes wrap more, so the difference is larger.

## What the docs will say

| Page | New wording |
| --- | --- |
| Local models, "Speech:" bullet | **Dictate** is in the New session box (`Cmd+Shift+N`) and in a session's message box. **Read aloud** is in the New session box only. |
| Local models, "Dictate a prompt" | Renamed "Dictate a prompt or a message": open the New session box or a session's chat, then the same steps. |
| Local models, Limits | Read aloud is in the New session box only. |
| Models overview | dictation in the New session box and in chat, and read aloud in the New session box. |
| Chat over Claude Code | A new part under "Send messages and stop a turn", below. |

The new part of the chat page:

> The message box has a **Dictate** button left of **Send**. Click it and speak: the words go in at the cursor, and the words still being heard show under the box. Click it again to stop. **Send** or `Enter` while it listens waits for the last words, then sends once. `Esc` stops listening without stopping the turn. It also stops when you switch tab or project, or open the terminal. The button is grey on an ended session, and where dictation is unavailable (its tooltip says why). Dictation needs macOS 26 or later.

## Decisions to lock

| Decision | Choice |
| --- | --- |
| Height | Grows with the text to the usual maximum, then scrolls (my call, from the ticket) |
| Placement and icon | No change: the send button stays in the bottom right corner |
| One line or several | Several; the empty box keeps its resting height |
| When empty | No change: the hint shows at the resting height |
| Which boxes | Every box built on the editor, fixed once in the design system (from the ticket) |

## Design-system parts

Reuses `ui.composer` (card layout) and the `ui.markdownField` editor. Nothing is missing and nothing is new.

## For the build

- `packages/base-theme/css/06b-design-system-forms.css`, after the `.cm-editor` host rule: `.hel-composer > .hel-composer-host .cm-editor { flex: 1 0 auto; }`
- `packages/ui/test/composer-style.test.ts`: assert that rule.
- Regenerate `packages/helenite-site-app/src/web/helenite.css`. It is already behind the base theme, so a few unrelated rules come along; that is expected.

  ```bash
  node --input-type=module -e "import {writeFileSync} from 'node:fs'; import {webStyles} from './packages/create-helenite/assets.mjs'; writeFileSync('packages/helenite-site-app/src/web/helenite.css', webStyles())"
  ```

- Docs: `docs/site/agents/local.mdx`, `index.mdx`, `chat.mdx` with the wording above.
- Check: `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm check:size`. Then in a test copy of Helenite (`scratch_open` with a rebuilt base theme), type a long description in New ticket, Advanced, and screenshot at normal and 380 px, light and dark, empty and long.
- Also type many lines in a `ui.markdownField` outside a composer (design system gallery). If it also stays at its resting height, add `.markdown-source-view.hel-markdown-field .cm-editor` to the same rule.
- Nothing goes to the Helenite app project. Its override in `plugins/core-terminal/src/terminal.css` stays and does no harm.

## Not doing

Changing the chat box itself, read aloud in chat, and new screenshots for the docs site.
