# Tickets from a checklist

Turn an open line of a checklist into a ticket from the note, and see its status there afterwards. **To approve it, move its ticket to Up next.**

## Why

You plan in checklists and agents work from tickets, and today you carry one to the other by hand. In the Helenite project, 45 notes hold about 1,000 open checklist lines. Right-click has **New ticket about this**, but it opens with an empty box, and the note never learns which ticket came of it. A week later the plan cannot tell you what was picked up.

Ticket links (HELENITEEX-111) already shows a ticket's status wherever its id stands in a note. What is missing is the step that puts the id there.

## What changes

- In Reading view, point at an open checklist line and a small ticket button shows in the margin before its box.
- Press it and **New ticket** opens with the line filled in, its sub-points, and which note it came from. You read it, change it, and add it as always.
- Once it is added, the ticket's id is written at the end of the line, where it shows as a link with its status.
- The box stays yours to tick.

```mockup
title: A plan with two lines already made into tickets
width: 760
height: 310
<style>.nt{padding:var(--size-4-4)}.nt h3:first-child{margin-top:0}.tl{white-space:nowrap}.tl .hel-status-dot{display:inline-block;margin-inline-end:var(--size-2-2);vertical-align:baseline}.task-list-item{position:relative}.nt .mk{position:absolute;inset-inline-start:calc(-1 * var(--size-4-6));top:calc((1lh - var(--size-4-5)) / 2);display:inline-flex;align-items:center;justify-content:center;width:var(--size-4-5);height:var(--size-4-5);min-width:0;padding:0}.mk svg{width:var(--icon-xs);height:var(--icon-xs)}.task-list-item .mk:not(.show){opacity:0}.task-list-item:hover .mk,.mk:focus-visible{opacity:1!important}.at .tooltip{position:absolute;inset-inline-start:calc(-1 * var(--size-4-6));top:calc(1lh + var(--size-2-2));width:max-content;animation:none;transform:none;z-index:1}</style><div class="nt markdown-rendered"><h3>Garden site, before spring</h3><p>What is left from the talk on Sunday. The seed list comes first, the rest can wait until the beds are dug.</p><ul class="contains-task-list"><li class="task-list-item is-checked" data-task="x"><input class="task-list-item-checkbox" type="checkbox" checked>Pick a name for the site</li><li class="task-list-item" data-task=" "><input class="task-list-item-checkbox" type="checkbox">A list of seeds with sowing dates <a class="tl" href="#" title="A list of seeds with sowing dates · Done"><span class="hel-status-dot is-success" role="img" aria-hidden="true"></span>GARDEN-24</a></li><li class="task-list-item" data-task=" "><input class="task-list-item-checkbox" type="checkbox">Show rain on the planting calendar <a class="tl" href="#" title="Show rain on the planting calendar · Running"><span class="hel-status-dot is-accent is-pulse" role="img" aria-hidden="true"></span>GARDEN-28</a></li><li class="task-list-item" data-task=" "><input class="task-list-item-checkbox" type="checkbox">Share the calendar with the neighbours<span class="at"><button type="button" class="hel-button clickable-icon mk show" aria-label="Make a ticket" title="Make a ticket"><svg class="svg-icon lucide-ticket-plus" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M9 12h6"/><path d="M12 9v6"/></svg></button><span class="tooltip hel-tooltip">Make a ticket</span></span></li><li class="task-list-item" data-task=" "><input class="task-list-item-checkbox" type="checkbox">Print the week as one page for the shed door, large enough to read with gloves on and without glasses<button type="button" class="hel-button clickable-icon mk" aria-label="Make a ticket" title="Make a ticket"><svg class="svg-icon lucide-ticket-plus" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M9 12h6"/><path d="M12 9v6"/></svg></button></li></ul></div>
```

Look at the fourth line: it is drawn as if you point at it, with its tooltip open. The first three have no button: one is ticked, two have a ticket. Point at the last line to see its button come and go: nothing moves and no text is covered.

```mockup
title: The same plan in a side panel
width: 380
height: 430
<style>.nt{padding:var(--size-4-4)}.nt h3:first-child{margin-top:0}.tl{white-space:nowrap}.tl .hel-status-dot{display:inline-block;margin-inline-end:var(--size-2-2);vertical-align:baseline}.task-list-item{position:relative}.nt .mk{position:absolute;inset-inline-start:calc(-1 * var(--size-4-6));top:calc((1lh - var(--size-4-5)) / 2);display:inline-flex;align-items:center;justify-content:center;width:var(--size-4-5);height:var(--size-4-5);min-width:0;padding:0}.mk svg{width:var(--icon-xs);height:var(--icon-xs)}.task-list-item .mk:not(.show){opacity:0}.task-list-item:hover .mk,.mk:focus-visible{opacity:1!important}.at .tooltip{position:absolute;inset-inline-start:calc(-1 * var(--size-4-6));top:calc(1lh + var(--size-2-2));width:max-content;animation:none;transform:none;z-index:1}</style><div class="nt markdown-rendered"><h3>Garden site, before spring</h3><p>What is left from the talk on Sunday. The seed list comes first, the rest can wait until the beds are dug.</p><ul class="contains-task-list"><li class="task-list-item is-checked" data-task="x"><input class="task-list-item-checkbox" type="checkbox" checked>Pick a name for the site</li><li class="task-list-item" data-task=" "><input class="task-list-item-checkbox" type="checkbox">A list of seeds with sowing dates <a class="tl" href="#" title="A list of seeds with sowing dates · Done"><span class="hel-status-dot is-success" role="img" aria-hidden="true"></span>GARDEN-24</a></li><li class="task-list-item" data-task=" "><input class="task-list-item-checkbox" type="checkbox">Show rain on the planting calendar <a class="tl" href="#" title="Show rain on the planting calendar · Running"><span class="hel-status-dot is-accent is-pulse" role="img" aria-hidden="true"></span>GARDEN-28</a></li><li class="task-list-item" data-task=" "><input class="task-list-item-checkbox" type="checkbox">Share the calendar with the neighbours<span class="at"><button type="button" class="hel-button clickable-icon mk show" aria-label="Make a ticket" title="Make a ticket"><svg class="svg-icon lucide-ticket-plus" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M9 12h6"/><path d="M12 9v6"/></svg></button><span class="tooltip hel-tooltip">Make a ticket</span></span></li><li class="task-list-item" data-task=" "><input class="task-list-item-checkbox" type="checkbox">Print the week as one page for the shed door, large enough to read with gloves on and without glasses<button type="button" class="hel-button clickable-icon mk" aria-label="Make a ticket" title="Make a ticket"><svg class="svg-icon lucide-ticket-plus" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M9 12h6"/><path d="M12 9v6"/></svg></button></li></ul></div>
```

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | In the margin before the box, only while you point at the line or reach it with Tab | At the end of the line, where it covers text or takes a row of its own |
| Icon or text | Icon only, `ticket-plus`, tooltip "Make a ticket" | A right-click item: there is already one, and it is easy to miss |
| Filing | Opens **New ticket** first | Filing at once: a new ticket is Ready, so one wrong click would start an agent |
| In the note | The id at the end of the line, ` GARDEN-41` | A link or a hidden comment, which reads badly in other apps |
| Line changed meanwhile | Nothing is written. A notice says the ticket was added and gives its id | Guessing which line it was |
| Split into several tickets | All their ids, with commas | Only the first |
| No button | On ticked lines, lines that name a ticket, and with the work queue off | A greyed-out button |
| Empty | A note with no checklist looks as it does now | A hint |

## Where it is built

In this repository, as part of the Ticket links plugin (`catalog/plugins/ticket-links`), which already finds and draws the ids. Checked in the code of the helenite repository:

- `newTicket(parent, prompt)` on the work queue plugin opens the dialog with the text filled in and returns the ids. While a draft is being written they come through `later` (`plugins/core-work-queue/src/main.ts`, `new-ticket.ts`). This is internal, so each use is guarded. Feedback inbox already calls it (`catalog/plugins/feedback-inbox/src/ticket.ts`).
- Each drawn checklist line carries its line number as `data-line`, counted from its section, and `getSectionInfo` gives the section's start (`packages/markdown-render/src/render.ts`). Ticking a box in Reading view finds its line the same way.
- `vault.process` writes the line (`packages/obsidian-api/src/workspace/render-glue.ts`).

## Not in the first version

Ticking the box when the ticket is done, several lines at once, a whole list as an initiative, and a button while you edit.
