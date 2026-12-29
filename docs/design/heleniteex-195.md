# Earlier messages

Press `↑` in an empty message box to get back something you sent before. **To approve it, move its ticket to Up next.**

## Why

You often tell an agent the same thing twice: "run the checks again", or a long request with one word changed. In Claude Code's own terminal `↑` brings back earlier prompts. In Helenite's chat, which is how sessions open, `↑` in an empty box does nothing: no code in the chat handles it (`plugins/core-terminal/src/chat`). So you scroll up, select the text, copy it and paste it.

## What changes

- `↑` in an empty box opens a list of what you sent, the newest at the bottom. `↑` goes to older ones, `↓` to newer ones.
- Enter, Tab or a click puts the message in the box, to change or send. It is never sent by the pick itself.
- `Esc` closes the list, and so does typing.
- In a session's box the list holds that session's messages. In the New session box it holds the first message of your last 20 sessions in the project.

```mockup
title: After pressing ↑
width: 760
height: 360
<style>
.ch{display:flex;flex-direction:column;justify-content:flex-end;height:310px;box-sizing:border-box;padding:var(--size-4-4);max-width:720px;margin:0 auto}
.rp{color:var(--text-normal);margin-bottom:auto}.rp p{margin:0 0 var(--size-4-2)}
.bx{position:relative}.tx{min-height:1.5em;padding:var(--size-2-2) 0;font-size:var(--font-ui-small);line-height:1.5}
.caret{display:inline-block;width:1px;height:1.1em;background:var(--text-normal);vertical-align:text-bottom}
.bx .hel-composer-menu{position:absolute;left:0;right:0;top:auto;bottom:calc(100% + var(--size-4-1))}
.hel-composer-menu-name{font-family:var(--font-interface);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1 1 auto!important;min-width:0}
.hel-composer-menu-desc{flex:none!important}
</style><div class="ch"><div class="rp"><p>The links all work now. Two pages had moved, so I changed them in the note.</p></div><div class="bx"><div class="hel-composer-menu" role="listbox" aria-label="Earlier messages"><div class="hel-composer-menu-item" role="option" aria-selected="false" title="Read Trips/Weekend at the lake.md and tell me what is missing"><span class="hel-composer-menu-name">Read Trips/Weekend at the lake.md and tell me what is missing</span><span class="hel-composer-menu-desc">Yesterday</span></div><div class="hel-composer-menu-item" role="option" aria-selected="false" title="Compare the three cabins on price, distance and whether dogs are allowed, and put it in a table"><span class="hel-composer-menu-name">Compare the three cabins on price, distance and whether dogs are allowed, and put it in a table</span><span class="hel-composer-menu-desc">10:02</span></div><div class="hel-composer-menu-item" role="option" aria-selected="false" title="Check the opening times again and fix any that changed"><span class="hel-composer-menu-name">Check the opening times again and fix any that changed</span><span class="hel-composer-menu-desc">10:31</span></div><div class="hel-composer-menu-item is-selected" role="option" aria-selected="true" title="Run the link check and fix what it finds"><span class="hel-composer-menu-name">Run the link check and fix what it finds</span><span class="hel-composer-menu-desc">11:15</span></div></div><div class="hel-composer is-card"><div class="tx"><span class="caret"></span></div><div class="hel-composer-footer"><button class="hel-button clickable-icon is-icon hel-composer-send" aria-label="Send" title="Send"><svg class="svg-icon lucide-arrow-up" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg></button></div></div></div></div>
```

Look at the bottom row: the last message is picked first, so `↑` then Enter brings it back.

```mockup
title: Narrow
width: 380
height: 360
<style>
.ch{display:flex;flex-direction:column;justify-content:flex-end;height:310px;box-sizing:border-box;padding:var(--size-4-4);max-width:720px;margin:0 auto}
.rp{color:var(--text-normal);margin-bottom:auto}.rp p{margin:0 0 var(--size-4-2)}
.bx{position:relative}.tx{min-height:1.5em;padding:var(--size-2-2) 0;font-size:var(--font-ui-small);line-height:1.5}
.caret{display:inline-block;width:1px;height:1.1em;background:var(--text-normal);vertical-align:text-bottom}
.bx .hel-composer-menu{position:absolute;left:0;right:0;top:auto;bottom:calc(100% + var(--size-4-1))}
.hel-composer-menu-name{font-family:var(--font-interface);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1 1 auto!important;min-width:0}
.hel-composer-menu-desc{flex:none!important}
</style><div class="ch"><div class="rp"><p>The links all work now. Two pages had moved, so I changed them in the note.</p></div><div class="bx"><div class="hel-composer-menu" role="listbox" aria-label="Earlier messages"><div class="hel-composer-menu-item" role="option" aria-selected="false" title="Read Trips/Weekend at the lake.md and tell me what is missing"><span class="hel-composer-menu-name">Read Trips/Weekend at the lake.md and tell me what is missing</span><span class="hel-composer-menu-desc">Yesterday</span></div><div class="hel-composer-menu-item" role="option" aria-selected="false" title="Compare the three cabins on price, distance and whether dogs are allowed, and put it in a table"><span class="hel-composer-menu-name">Compare the three cabins on price, distance and whether dogs are allowed, and put it in a table</span><span class="hel-composer-menu-desc">10:02</span></div><div class="hel-composer-menu-item" role="option" aria-selected="false" title="Check the opening times again and fix any that changed"><span class="hel-composer-menu-name">Check the opening times again and fix any that changed</span><span class="hel-composer-menu-desc">10:31</span></div><div class="hel-composer-menu-item is-selected" role="option" aria-selected="true" title="Run the link check and fix what it finds"><span class="hel-composer-menu-name">Run the link check and fix what it finds</span><span class="hel-composer-menu-desc">11:15</span></div></div><div class="hel-composer is-card"><div class="tx"><span class="caret"></span></div><div class="hel-composer-footer"><button class="hel-button clickable-icon is-icon hel-composer-send" aria-label="Send" title="Send"><svg class="svg-icon lucide-arrow-up" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg></button></div></div></div></div>
```

A message is cut to one line, and the whole text shows on hover. Built with a limit: ten lines or 500 letters, since a longer one covered the window.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| How it shows | A list, so you see several at once | One message at a time in the box, as the terminal does |
| When `↑` opens it | Only in an empty box | Also with text in it, where `↑` moves the cursor |
| Order | Newest at the bottom, next to the box | Newest at the top, where `↑` would mean newer |
| A button for it | None; the README and the docs name the key | A clock icon beside Send, in a corner that already holds two buttons |
| The same message sent twice | Shown once, at its last time | Every copy |
| What is left out | What Helenite types for the queue and for agents, and `/` commands | Everything in the transcript |
| Nothing sent yet | `↑` does nothing | An empty list |
| Text in the list | The normal font | The `/` list's code font, since these are sentences |
| Rows | 20 at most, scrolling | All |

## Where it is built

A new plugin in this repository, `catalog/plugins/earlier-messages`. Checked in the code:

- Both boxes load what a plugin adds with `registerEditorExtension`. Point at a file works this way: it takes the arrow keys, Enter and Esc before the box does, and draws the box's own kind of list (`catalog/plugins/file-mentions/src/mentions.ts` and `list.ts`).
- The Search plugin already picks out what you wrote from a transcript and leaves out what Helenite typed (`yourWords` in `catalog/plugins/search/src/transcript.ts`). Its list of folders it may read is in `conversations.ts`.
- The chat's tab state names its session, and the session's note names the transcript (`transcript_path`).

**The main risk is Enter:** with the list open it must put the message in the box and never send it.

## Not in the first version

Searching all your messages, saved prompts with names, pictures that were in a message, agents other than Claude Code, and the terminal, which has its own.
