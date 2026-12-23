# Ticket links

A ticket id in a note becomes a link with the ticket's status beside it. **To approve it, move its ticket to Up next.**

## Why

Plans and session notes are full of ticket ids. In the Helenite project, 1,020 of 1,266 session notes and 68 of 130 docs name at least one. Each is plain text: to see whether GARDEN-28 is done you open the board and look for it. A plan you wrote on Monday cannot tell you on Wednesday what is finished.

## What changes

- In Reading view, an id of a real ticket is a link with a status dot: the same dots as on the board.
- Hover shows the ticket's title and status. A click opens the ticket.
- The dot changes by itself while the note is open.
- The note's text is never changed.

```mockup
title: A plan that shows where its tickets are
width: 760
height: 300
<style>
.nt{padding:var(--size-4-4)}.nt h3:first-child{margin-top:0}
.tl{white-space:nowrap}.tl .hel-status-dot{margin-inline-end:var(--size-2-2);vertical-align:baseline}
.at{position:relative}.at .tooltip{position:absolute;left:0;top:calc(100% + var(--size-2-2));width:max-content;max-width:240px;animation:none;transform:none}
</style><div class="nt markdown-rendered"><h3>Garden site, this week</h3><p>The planting calendar is nearly there. <a class="tl" href="#" title="Show rain on the planting calendar · Running"><span class="hel-status-dot is-accent is-pulse" role="img" aria-label="Running"></span>GARDEN-28</a> adds the rain, and <a class="tl" href="#" title="Short videos for the garden site · Needs you"><span class="hel-status-dot is-warning is-pulse" role="img" aria-label="Needs you"></span>GARDEN-31</a> is waiting for a choice.</p><ul><li>First the seed list, <a class="tl" href="#" title="A list of seeds with sowing dates · Done"><span class="hel-status-dot is-success" role="img" aria-label="Done"></span>GARDEN-24</a></li><li>Then sharing it with the neighbours, <span class="at"><a class="tl" href="#" title="Share the planting calendar with a link · Backlog"><span class="hel-status-dot is-default" role="img" aria-label="Backlog"></span>GARDEN-33</a><span class="tooltip hel-tooltip">Share the planting calendar with a link · Backlog</span></span></li></ul><p style="margin-top:var(--size-4-12)">An id in code, such as <code>GARDEN-12</code>, stays as it is.</p></div>
```

Look at the dots in the text: enough to see what moved, without turning the sentence into a row of badges. The tooltip is drawn open on GARDEN-33.

```mockup
title: The same plan in a side panel
width: 380
height: 350
<style>
.nt{padding:var(--size-4-4)}.nt h3:first-child{margin-top:0}
.tl{white-space:nowrap}.tl .hel-status-dot{margin-inline-end:var(--size-2-2);vertical-align:baseline}
.nt li{position:relative}.at .tooltip{position:absolute;left:0;top:calc(100% + var(--size-2-2));width:max-content;max-width:240px;animation:none;transform:none}
</style><div class="nt markdown-rendered"><h3>Garden site, this week</h3><p>The planting calendar is nearly there. <a class="tl" href="#" title="Show rain on the planting calendar · Running"><span class="hel-status-dot is-accent is-pulse" role="img" aria-label="Running"></span>GARDEN-28</a> adds the rain, and <a class="tl" href="#" title="Short videos for the garden site · Needs you"><span class="hel-status-dot is-warning is-pulse" role="img" aria-label="Needs you"></span>GARDEN-31</a> is waiting for a choice.</p><ul><li>First the seed list, <a class="tl" href="#" title="A list of seeds with sowing dates · Done"><span class="hel-status-dot is-success" role="img" aria-label="Done"></span>GARDEN-24</a></li><li>Then sharing it with the neighbours, <span class="at"><a class="tl" href="#" title="Share the planting calendar with a link · Backlog"><span class="hel-status-dot is-default" role="img" aria-label="Backlog"></span>GARDEN-33</a><span class="tooltip hel-tooltip">Share the planting calendar with a link · Backlog</span></span></li></ul><p style="margin-top:var(--size-4-12)">An id in code, such as <code>GARDEN-12</code>, stays as it is.</p></div>
```

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Look | The id as a link, with a dot before it | The title or the status in words, which makes a sentence hard to read |
| Hover | Title, then status, so the colour is never the only sign | A card with the whole ticket |
| Click | Opens the ticket over the note | Opening the board |
| Which ids | Only tickets that exist, in any of your projects | Everything that looks like an id |
| Left alone | Code, headings' own links and text that is already a link | Changing those too |
| Empty | An unknown id, or the work queue turned off: plain text, no message | A "not found" mark |
| Settings | None. Turn the plugin off to stop it | A switch for each kind of note |

## Where it is built

A plugin in this repository, `catalog/plugins/ticket-links`. Checked in the code of the helenite repository:

- `registerMarkdownPostProcessor` hands over each rendered part of a note (`packages/obsidian-api/src/core/plugin.ts`). Pictures in notes already uses it.
- The queue plugin holds every project's tickets in `snapshot.all`, triggers `work-queue:changed` when something shown changed, and has `openTicket(id)` (`plugins/core-work-queue/src/main.ts`). These are internal, not a documented API, so each use is guarded. Feedback inbox already calls `openTicket` this way.
- The dots are `ui.statusDot`, with the tones and labels of `STATUS_DOT` in `plugins/core-work-queue/src/card.ts`.

## Not in the first version

Links while you edit (Live Preview), ids inside a ticket's own text and docs, where Helenite runs no plugin code of this kind, a list of the notes that name a ticket, and suggesting ids as you type.
