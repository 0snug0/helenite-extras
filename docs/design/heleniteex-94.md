# Feedback inbox

A view of the bug reports and requests your agents file, where one click turns a report into a ticket. **To approve it, move its ticket to Up next.**

## Why

Agents write a report to `~/.helenite/feedback` whenever a Helenite tool fails or you ask for a feature. Nothing shows those files, so they pile up: on 22 December the folder held 34 reports, all still marked `new`, the oldest from 19 November. Some are probably fixed by now, and nobody can tell which.

## What changes

- A **Feedback** view, opened from the rail or the command palette, in a tab or a side panel. The rail icon counts new reports.
- **Make a ticket** files the report as a ticket through the work queue. The ticket asks the worker to first check that the problem still happens, and to close it as dropped if not.
- The report is then marked `ticketed` with the ticket's id, and its row opens that ticket.
- **Dismiss** marks it `dismissed`. Nothing is deleted.

```mockup
title: Feedback in a tab
width: 900
height: 420
<style>
.fb{display:flex;height:100%;min-height:0}
.list{flex:1;min-width:0;overflow:hidden}
.split .list{flex:0 0 340px;border-right:1px solid var(--background-modifier-border)}
.bar{display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) var(--size-4-3);border-bottom:1px solid var(--background-modifier-border)}
.bar .sp{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.det{flex:1;min-width:0}
.body{padding:var(--size-4-4)}
.body h3{margin-top:0}
.meta{color:var(--text-muted);font-size:var(--font-ui-small)}
.rows{padding:var(--size-4-2)}
.hel-list-row-actions{opacity:1}
</style><div class="fb split"><div class="list"><div class="bar"><div class="hel-segmented" role="group" aria-label="Show"><button class="hel-segment" aria-pressed="true">New 5</button><button class="hel-segment" aria-pressed="false">Ticketed</button><button class="hel-segment" aria-pressed="false">Dismissed</button></div></div><div class="rows">
<div class="hel-list-row has-sub is-active" title="Opening a photo shows an empty tab"><span class="hel-list-row-icon is-danger"><svg class="svg-icon lucide-bug" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-9"/><path d="M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z"/><path d="M14.12 3.88 16 2"/><path d="M21 21a4 4 0 0 0-3.81-4"/><path d="M21 5a4 4 0 0 1-3.55 3.97"/><path d="M22 13h-4"/><path d="M3 21a4 4 0 0 1 3.81-4"/><path d="M3 5a4 4 0 0 0 3.55 3.97"/><path d="M6 13H2"/><path d="m8 2 1.88 1.88"/><path d="M9 7.13V6a3 3 0 1 1 6 0v1.13"/></svg></span><div class="hel-list-row-title">Opening a photo shows an empty tab</div><div class="hel-list-row-meta">2d</div><div class="hel-list-row-sub">Bug · high · recipes</div><div class="hel-list-row-actions"><button class="hel-button clickable-icon is-icon hel-list-row-action" aria-label="Make a ticket" title="Make a ticket"><svg class="svg-icon lucide-ticket-plus" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M9 12h6"/><path d="M12 9v6"/></svg></button><button class="hel-button clickable-icon is-icon hel-list-row-action" aria-label="Dismiss" title="Dismiss"><svg class="svg-icon lucide-x" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></div></div>
<div class="hel-list-row has-sub " title="Let a saved action take one rating field"><span class="hel-list-row-icon is-accent"><svg class="svg-icon lucide-lightbulb" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg></span><div class="hel-list-row-title">Let a saved action take one rating field</div><div class="hel-list-row-meta">4d</div><div class="hel-list-row-sub">Request · films</div></div>
<div class="hel-list-row has-sub " title="Settings screenshot is refused for agents"><span class="hel-list-row-icon is-warning"><svg class="svg-icon lucide-bug" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-9"/><path d="M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z"/><path d="M14.12 3.88 16 2"/><path d="M21 21a4 4 0 0 0-3.81-4"/><path d="M21 5a4 4 0 0 1-3.55 3.97"/><path d="M22 13h-4"/><path d="M3 21a4 4 0 0 1 3.81-4"/><path d="M3 5a4 4 0 0 0 3.55 3.97"/><path d="M6 13H2"/><path d="m8 2 1.88 1.88"/><path d="M9 7.13V6a3 3 0 1 1 6 0v1.13"/></svg></span><div class="hel-list-row-title">Settings screenshot is refused for agents</div><div class="hel-list-row-meta">6d</div><div class="hel-list-row-sub">Bug · medium · garden-site</div></div>
<div class="hel-list-row has-sub " title="Design tasks in the order they depend on each other"><span class="hel-list-row-icon is-accent"><svg class="svg-icon lucide-lightbulb" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg></span><div class="hel-list-row-title">Design tasks in the order they depend on each other</div><div class="hel-list-row-meta">1w</div><div class="hel-list-row-sub">Request · garden-site</div></div>
<div class="hel-list-row has-sub " title="Reloading a plugin leaves the old copy running"><span class="hel-list-row-icon is-warning"><svg class="svg-icon lucide-bug" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-9"/><path d="M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z"/><path d="M14.12 3.88 16 2"/><path d="M21 21a4 4 0 0 0-3.81-4"/><path d="M21 5a4 4 0 0 1-3.55 3.97"/><path d="M22 13h-4"/><path d="M3 21a4 4 0 0 1 3.81-4"/><path d="M3 5a4 4 0 0 0 3.55 3.97"/><path d="M6 13H2"/><path d="m8 2 1.88 1.88"/><path d="M9 7.13V6a3 3 0 1 1 6 0v1.13"/></svg></span><div class="hel-list-row-title">Reloading a plugin leaves the old copy running</div><div class="hel-list-row-meta">1w</div><div class="hel-list-row-sub">Bug · medium · recipes</div></div></div></div>
<div class="det"><div class="bar"><span class="sp meta">Bug · high · recipes</span><button class="hel-button clickable-icon is-icon " aria-label="Open the session that reported it" title="Open the session that reported it"><svg class="svg-icon lucide-message-square" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/></svg></button><button class="hel-button clickable-icon is-icon " aria-label="Dismiss" title="Dismiss"><svg class="svg-icon lucide-x" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button><button class="hel-button clickable-icon is-icon " aria-label="Make a ticket" title="Make a ticket"><svg class="svg-icon lucide-ticket-plus" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M9 12h6"/><path d="M12 9v6"/></svg></button></div>
<div class="body"><h3>Opening a photo shows an empty tab</h3><p>Opening a .jpg from an agent session says it worked, but the tab is empty.</p><h5>Steps to reproduce</h5><ol><li>Ask an agent to open <code>Photos/soup.jpg</code>.</li><li>Look at the new tab.</li></ol><h5>Expected</h5><p>The photo, or a message that it cannot be shown.</p></div></div></div>
```

Look at the header of the open report: its three actions are icons, with Make a ticket last.

```mockup
title: Feedback in a side panel
width: 380
height: 420
<style>
.fb{display:flex;height:100%;min-height:0}
.list{flex:1;min-width:0;overflow:hidden}
.split .list{flex:0 0 340px;border-right:1px solid var(--background-modifier-border)}
.bar{display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) var(--size-4-3);border-bottom:1px solid var(--background-modifier-border)}
.bar .sp{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.det{flex:1;min-width:0}
.body{padding:var(--size-4-4)}
.body h3{margin-top:0}
.meta{color:var(--text-muted);font-size:var(--font-ui-small)}
.rows{padding:var(--size-4-2)}
.hel-list-row-actions{opacity:1}
</style><div class="fb"><div class="list"><div class="bar"><div class="hel-segmented" role="group" aria-label="Show"><button class="hel-segment" aria-pressed="true">New 5</button><button class="hel-segment" aria-pressed="false">Ticketed</button><button class="hel-segment" aria-pressed="false">Dismissed</button></div></div><div class="rows">
<div class="hel-list-row has-sub " title="Opening a photo shows an empty tab"><span class="hel-list-row-icon is-danger"><svg class="svg-icon lucide-bug" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-9"/><path d="M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z"/><path d="M14.12 3.88 16 2"/><path d="M21 21a4 4 0 0 0-3.81-4"/><path d="M21 5a4 4 0 0 1-3.55 3.97"/><path d="M22 13h-4"/><path d="M3 21a4 4 0 0 1 3.81-4"/><path d="M3 5a4 4 0 0 0 3.55 3.97"/><path d="M6 13H2"/><path d="m8 2 1.88 1.88"/><path d="M9 7.13V6a3 3 0 1 1 6 0v1.13"/></svg></span><div class="hel-list-row-title">Opening a photo shows an empty tab</div><div class="hel-list-row-meta">2d</div><div class="hel-list-row-sub">Bug · high · recipes</div><div class="hel-list-row-actions"><button class="hel-button clickable-icon is-icon hel-list-row-action" aria-label="Make a ticket" title="Make a ticket"><svg class="svg-icon lucide-ticket-plus" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M9 12h6"/><path d="M12 9v6"/></svg></button><button class="hel-button clickable-icon is-icon hel-list-row-action" aria-label="Dismiss" title="Dismiss"><svg class="svg-icon lucide-x" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></div></div>
<div class="hel-list-row has-sub " title="Let a saved action take one rating field"><span class="hel-list-row-icon is-accent"><svg class="svg-icon lucide-lightbulb" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg></span><div class="hel-list-row-title">Let a saved action take one rating field</div><div class="hel-list-row-meta">4d</div><div class="hel-list-row-sub">Request · films</div></div>
<div class="hel-list-row has-sub " title="Settings screenshot is refused for agents"><span class="hel-list-row-icon is-warning"><svg class="svg-icon lucide-bug" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-9"/><path d="M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z"/><path d="M14.12 3.88 16 2"/><path d="M21 21a4 4 0 0 0-3.81-4"/><path d="M21 5a4 4 0 0 1-3.55 3.97"/><path d="M22 13h-4"/><path d="M3 21a4 4 0 0 1 3.81-4"/><path d="M3 5a4 4 0 0 0 3.55 3.97"/><path d="M6 13H2"/><path d="m8 2 1.88 1.88"/><path d="M9 7.13V6a3 3 0 1 1 6 0v1.13"/></svg></span><div class="hel-list-row-title">Settings screenshot is refused for agents</div><div class="hel-list-row-meta">6d</div><div class="hel-list-row-sub">Bug · medium · garden-site</div></div>
<div class="hel-list-row has-sub " title="Design tasks in the order they depend on each other"><span class="hel-list-row-icon is-accent"><svg class="svg-icon lucide-lightbulb" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg></span><div class="hel-list-row-title">Design tasks in the order they depend on each other</div><div class="hel-list-row-meta">1w</div><div class="hel-list-row-sub">Request · garden-site</div></div>
<div class="hel-list-row has-sub " title="Reloading a plugin leaves the old copy running"><span class="hel-list-row-icon is-warning"><svg class="svg-icon lucide-bug" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-9"/><path d="M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z"/><path d="M14.12 3.88 16 2"/><path d="M21 21a4 4 0 0 0-3.81-4"/><path d="M21 5a4 4 0 0 1-3.55 3.97"/><path d="M22 13h-4"/><path d="M3 21a4 4 0 0 1 3.81-4"/><path d="M3 5a4 4 0 0 0 3.55 3.97"/><path d="M6 13H2"/><path d="m8 2 1.88 1.88"/><path d="M9 7.13V6a3 3 0 1 1 6 0v1.13"/></svg></span><div class="hel-list-row-title">Reloading a plugin leaves the old copy running</div><div class="hel-list-row-meta">1w</div><div class="hel-list-row-sub">Bug · medium · recipes</div></div></div></div></div>
```

The whole view, one pane at a time. A report opens in place of the list, and the tab's Back returns to it. The first row shows what hovering does.

```mockup
title: Nothing new
width: 380
height: 160
<style>
.fb{display:flex;height:100%;min-height:0}
.list{flex:1;min-width:0;overflow:hidden}
.split .list{flex:0 0 340px;border-right:1px solid var(--background-modifier-border)}
.bar{display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) var(--size-4-3);border-bottom:1px solid var(--background-modifier-border)}
.bar .sp{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.det{flex:1;min-width:0}
.body{padding:var(--size-4-4)}
.body h3{margin-top:0}
.meta{color:var(--text-muted);font-size:var(--font-ui-small)}
.rows{padding:var(--size-4-2)}
.hel-list-row-actions{opacity:1}
</style><div class="fb"><div class="list"><div class="bar"><div class="hel-segmented" role="group" aria-label="Show"><button class="hel-segment" aria-pressed="true">New</button><button class="hel-segment" aria-pressed="false">Ticketed</button><button class="hel-segment" aria-pressed="false">Dismissed</button></div></div><div class="rows"><div class="hel-empty-state">No new reports. Agents file them here when a Helenite tool fails.</div></div></div></div>
```


## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | Its own view | Rows in the Inbox: that is for things an agent is waiting on, and these can wait |
| Actions | Icons with tooltips, on hover in the list | Text buttons, which crowd a narrow panel |
| Severity | The bug icon's colour, and the word on the second line | A badge on every row |
| Grouping | Three states at the top, newest first | By project: most reports are about Helenite, not the project |
| Many at once | One at a time | Ticketing all 34 would flood the queue |

## Where it is built

A plugin in this repository, `catalog/plugins/feedback-inbox`. Checked in the code:

- The files and their `status: new` field: `packages/agent-bridge/src/feedback.ts` in the helenite repository.
- Filing a ticket: the work queue plugin's `newTicket(parent, prompt, context, direct)`, which the `/ticket` command already calls from another plugin (`core-terminal/src/ticket-command.ts`). It is an internal method, not a documented one, so the build guards the call and shows an error if it changes.
- `ui.masterDetail`, `ui.segmented` and `ui.listRow` cover the screen. No new part is needed.

The folder is outside the vault, so the plugin reads it with Node's file access. No listed permission covers that, so it asks for full access when you turn it on.

## Not in the first version

Finding duplicates, sending reports to GitHub, and filing a report by hand.
