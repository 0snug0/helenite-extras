# Agents stop opening pages you do not need

A change to the agents' instructions only: no new screen, and nothing on your pages. **I need your yes, or drop it: your question is answered below.**

## Why that page opened

You asked: "I wanted to know why that specific page had opened up."

An agent opened `docs/design/agents-page.md`. It was redesigning the Agents page, wrote that doc and opened it at once, because its instructions say to open every note it writes to check that it draws. Moments later it asked for your approval in a card that already held the whole doc, so the page was not needed.

## What changes

Agents stop opening pages just to check them.

> Open a page in the user's window only when they asked to see it, or must read or act on it now and no question or ticket already shows it. Check your own work out of sight. Otherwise, name the page in your answer.

| An agent… | Today | After |
| --- | --- | --- |
| Writes a design and asks you to approve it | Page and question | Question only: the doc is in it or beside it |
| Changes a note as part of its work | Page opens | Nothing opens; its answer names the note |
| Writes something you asked to see | Page opens | The same |
| Checks that a note or plugin draws | Page opens | Checked in the hidden test copy |

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Saying why a page opened | Not shown | The strip in the first version of this design, which you did not want |
| When an agent opens a page | Only when you asked, or need it now | Every note it writes (today) |
| The Helenite app | No change | A new part in the app |

## For the build

All in helenite-extras. There is no app half and no screen change, so no drawing.

- `packages/helenite-cc/prompts/addendum.md`: the rule, replacing "workspace_open it" in line 8. Checks become `note_render_check`, then `view_screenshot` with `doc` for drawings, or `scratch_open` with `files` for a plain note's layout.
- The same rule in one line in these skills under `packages/helenite-cc/skills/`: `helenite-content` (line 8), `helenite-docs` ("After writing"), `helenite-idea` (line 104), `helenite-plugin-creator` (step 4), `helenite-plugins` (step 4), `helenite-notes` ("Design review").
- Live checks of an app after its change is merged stay as they are.
- `packages/helenite-cc/test/plugin.test.mjs`: the addendum holds the rule, and no skill tells an agent to open a note to check it.

**How to check:** `pnpm test`, `pnpm typecheck` and `pnpm check:size`. Then, in a session with the new instructions, ask for a small change to a note: nothing opens. Ask for a short design doc: only the question opens.
