# Reports already handled

The Feedback inbox sees which reports a ticket already covers, and takes them out of New. **To approve it, move its ticket to Up next.**

## Why

The Feedback inbox (HELENITEEX-94) moves a report on only when you press its button. Most tickets start another way: you ask in a session, or an agent files one, and the ticket names the report. Nobody then marks the report.

On 25 December `~/.helenite/feedback` held 47 reports, all marked `new`. 17 of them are named in a ticket, and every one of those tickets is finished. For 12 of the 17 the ticket's own description names the report, for example HELENITE-631 ("Filed as feedback twice") and HELENITE-704. Making tickets from them again would be wasted sessions.

## What changes

- A report named in a ticket's **description** moves to **Ticketed** by itself, with the ticket's id and its lane. The count on the rail drops too.
- A report named only in a ticket's **log** stays in New, and its second line says so. A log often mentions a report in passing.
- An open report has an arrow to its ticket. If the ticket did not cover it, **Move back to New** returns it, and it stays there.

```mockup
title: Ticketed, in a tab
width: 900
height: 310
<style>
.fb{display:flex;height:100%;min-height:0}
.list{flex:1;min-width:0;overflow:hidden}
.split .list{flex:0 0 310px;border-right:1px solid var(--background-modifier-border)}
.bar{display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) var(--size-4-3);border-bottom:1px solid var(--background-modifier-border)}
.bar .sp{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.det{flex:1;min-width:0}
.body{padding:var(--size-4-4)}
.body h3{margin-top:0}
.meta{color:var(--text-muted);font-size:var(--font-ui-small)}
.rows{padding:var(--size-4-2)}
</style><div class="fb split"><div class="list"><div class="bar"><div class="hel-segmented" role="group" aria-label="Show"><button class="hel-segment" aria-pressed="false">New 3</button><button class="hel-segment" aria-pressed="true">Ticketed</button><button class="hel-segment" aria-pressed="false">Dismissed</button></div></div><div class="rows">
<div class="hel-list-row has-sub" title="Tabs are gone after an update"><span class="hel-list-row-icon "><svg class="svg-icon lucide-bug" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-9"/><path d="M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z"/><path d="M14.12 3.88 16 2"/><path d="M21 21a4 4 0 0 0-3.81-4"/><path d="M21 5a4 4 0 0 1-3.55 3.97"/><path d="M22 13h-4"/><path d="M3 21a4 4 0 0 1 3.81-4"/><path d="M3 5a4 4 0 0 0 3.55 3.97"/><path d="M6 13H2"/><path d="m8 2 1.88 1.88"/><path d="M9 7.13V6a3 3 0 1 1 6 0v1.13"/></svg></span><div class="hel-list-row-title">Tabs are gone after an update</div><span class="hel-badge is-default hel-list-row-status" title="Dropped">Dropped</span><div class="hel-list-row-meta">1d</div><div class="hel-list-row-sub">Bug · low · recipes · GARDEN-44</div></div>
<div class="hel-list-row has-sub is-active" title="Take a picture of Settings"><span class="hel-list-row-icon is-accent"><svg class="svg-icon lucide-lightbulb" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg></span><div class="hel-list-row-title">Take a picture of Settings</div><span class="hel-badge is-accent hel-list-row-status" title="Working">Working</span><div class="hel-list-row-meta">1w</div><div class="hel-list-row-sub">Request · films · GARDEN-40</div></div>
<div class="hel-list-row has-sub" title="A second note replaced the text again"><span class="hel-list-row-icon is-warning"><svg class="svg-icon lucide-bug" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-9"/><path d="M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z"/><path d="M14.12 3.88 16 2"/><path d="M21 21a4 4 0 0 0-3.81-4"/><path d="M21 5a4 4 0 0 1-3.55 3.97"/><path d="M22 13h-4"/><path d="M3 21a4 4 0 0 1 3.81-4"/><path d="M3 5a4 4 0 0 0 3.55 3.97"/><path d="M6 13H2"/><path d="m8 2 1.88 1.88"/><path d="M9 7.13V6a3 3 0 1 1 6 0v1.13"/></svg></span><div class="hel-list-row-title">A second note replaced the text again</div><span class="hel-badge is-success hel-list-row-status" title="Done">Done</span><div class="hel-list-row-meta">2w</div><div class="hel-list-row-sub">Bug · medium · recipes · GARDEN-31</div></div>
<div class="hel-list-row has-sub" title="A note sent to a ticket replaces its text"><span class="hel-list-row-icon is-warning"><svg class="svg-icon lucide-bug" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-9"/><path d="M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z"/><path d="M14.12 3.88 16 2"/><path d="M21 21a4 4 0 0 0-3.81-4"/><path d="M21 5a4 4 0 0 1-3.55 3.97"/><path d="M22 13h-4"/><path d="M3 21a4 4 0 0 1 3.81-4"/><path d="M3 5a4 4 0 0 0 3.55 3.97"/><path d="M6 13H2"/><path d="m8 2 1.88 1.88"/><path d="M9 7.13V6a3 3 0 1 1 6 0v1.13"/></svg></span><div class="hel-list-row-title">A note sent to a ticket replaces its text</div><span class="hel-badge is-success hel-list-row-status" title="Done">Done</span><div class="hel-list-row-meta">2w</div><div class="hel-list-row-sub">Bug · medium · garden-site · GARDEN-31</div></div>
<div class="hel-list-row has-sub" title="Opening a photo shows an empty tab"><span class="hel-list-row-icon is-danger"><svg class="svg-icon lucide-bug" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-9"/><path d="M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z"/><path d="M14.12 3.88 16 2"/><path d="M21 21a4 4 0 0 0-3.81-4"/><path d="M21 5a4 4 0 0 1-3.55 3.97"/><path d="M22 13h-4"/><path d="M3 21a4 4 0 0 1 3.81-4"/><path d="M3 5a4 4 0 0 0 3.55 3.97"/><path d="M6 13H2"/><path d="m8 2 1.88 1.88"/><path d="M9 7.13V6a3 3 0 1 1 6 0v1.13"/></svg></span><div class="hel-list-row-title">Opening a photo shows an empty tab</div><span class="hel-badge is-success hel-list-row-status" title="Done">Done</span><div class="hel-list-row-meta">3w</div><div class="hel-list-row-sub">Bug · high · recipes · GARDEN-28</div></div></div></div>
<div class="det"><div class="bar"><span class="sp meta">Request · films · GARDEN-40</span><button class="hel-button clickable-icon is-icon" aria-label="Open the session that reported it" title="Open the session that reported it"><svg class="svg-icon lucide-message-square" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/></svg></button><button class="hel-button clickable-icon is-icon" aria-label="Move back to New" title="Move back to New"><svg class="svg-icon lucide-undo-2" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"/></svg></button><button class="hel-button clickable-icon is-icon" aria-label="Open GARDEN-40" title="Open GARDEN-40"><svg class="svg-icon lucide-arrow-up-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg></button></div>
<div class="body"><h3>Take a picture of Settings</h3><p>An agent can take a picture of any tab, but not of the Settings window.</p><h5>Why</h5><p>It changed a settings page and could not check how it looks.</p></div></div></div>
```

New here are the lane after each title and the `undo-2` button. Two reports share GARDEN-31: one ticket covered both.

```mockup
title: New, in a side panel
width: 380
height: 230
<style>
.fb{display:flex;height:100%;min-height:0}
.list{flex:1;min-width:0;overflow:hidden}
.split .list{flex:0 0 310px;border-right:1px solid var(--background-modifier-border)}
.bar{display:flex;align-items:center;gap:var(--size-4-2);padding:var(--size-4-2) var(--size-4-3);border-bottom:1px solid var(--background-modifier-border)}
.bar .sp{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.det{flex:1;min-width:0}
.body{padding:var(--size-4-4)}
.body h3{margin-top:0}
.meta{color:var(--text-muted);font-size:var(--font-ui-small)}
.rows{padding:var(--size-4-2)}
</style><div class="fb"><div class="list"><div class="bar"><div class="hel-segmented" role="group" aria-label="Show"><button class="hel-segment" aria-pressed="true">New 3</button><button class="hel-segment" aria-pressed="false">Ticketed</button><button class="hel-segment" aria-pressed="false">Dismissed</button></div></div><div class="rows">
<div class="hel-list-row has-sub" title="A click beside a heading lands a line too low"><span class="hel-list-row-icon is-warning"><svg class="svg-icon lucide-bug" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-9"/><path d="M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z"/><path d="M14.12 3.88 16 2"/><path d="M21 21a4 4 0 0 0-3.81-4"/><path d="M21 5a4 4 0 0 1-3.55 3.97"/><path d="M22 13h-4"/><path d="M3 21a4 4 0 0 1 3.81-4"/><path d="M3 5a4 4 0 0 0 3.55 3.97"/><path d="M6 13H2"/><path d="m8 2 1.88 1.88"/><path d="M9 7.13V6a3 3 0 1 1 6 0v1.13"/></svg></span><div class="hel-list-row-title">A click beside a heading lands a line too low</div><div class="hel-list-row-meta">today</div><div class="hel-list-row-sub">Bug · medium · garden-site</div></div>
<div class="hel-list-row has-sub" title="New notes are missing until a restart"><span class="hel-list-row-icon is-warning"><svg class="svg-icon lucide-bug" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-9"/><path d="M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z"/><path d="M14.12 3.88 16 2"/><path d="M21 21a4 4 0 0 0-3.81-4"/><path d="M21 5a4 4 0 0 1-3.55 3.97"/><path d="M22 13h-4"/><path d="M3 21a4 4 0 0 1 3.81-4"/><path d="M3 5a4 4 0 0 0 3.55 3.97"/><path d="M6 13H2"/><path d="m8 2 1.88 1.88"/><path d="M9 7.13V6a3 3 0 1 1 6 0v1.13"/></svg></span><div class="hel-list-row-title">New notes are missing until a restart</div><div class="hel-list-row-meta">today</div><div class="hel-list-row-sub">Bug · medium · films · in the log of GARDEN-52</div></div>
<div class="hel-list-row has-sub" title="Let a saved action take one rating field"><span class="hel-list-row-icon is-accent"><svg class="svg-icon lucide-lightbulb" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg></span><div class="hel-list-row-title">Let a saved action take one rating field</div><div class="hel-list-row-meta">3w</div><div class="hel-list-row-sub">Request · films · in the log of GARDEN-19</div></div></div></div></div>
```

The last two are only mentioned in a log, so they wait for you.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | The Ticketed list there is now | A fourth list, "Handled" |
| What counts | The report's file name, or the time it starts with, in the ticket's description | Similar titles, which guess wrong |
| Named only in a log | A hint in New | Moving it: logs also say "found this on the way" |
| Several tickets name it | The one still open, else the last one closed | Listing them all |
| Dropped ticket | Counts as handled, and says Dropped | Back to New, where it was already turned down |
| Icon or text | Icons with tooltips. The lane is a word, as on the Linked from pane | Coloured dots, which need learning |
| The report's file | Not changed, except by Move back to New | Writing each match into it |
| Nothing new | "No new reports", as today | A new empty screen |
| Work queue off | Works as it does today | An error |

## Where it is built

In this repository, `catalog/plugins/feedback-inbox`. Checked in the code:

- **Tickets with their text:** the Work queue plugin's `snapshot.all` holds every project's tickets, each with `body` and `log` (`plugins/core-work-queue/src/main.ts` and `ticket.ts` in the helenite repository). It is not a documented API. Next steps and Linked from read `snapshot.tickets` the same way, with guards.
- **Lane names and colours:** `lane()` in `catalog/plugins/linked-from/src/tickets.ts`.
- **When tickets change:** the queue triggers `work-queue:changed` on the workspace.
- **Marking a report:** `ReportStore.mark` in `catalog/plugins/feedback-inbox/src/store.ts` writes one property and keeps the rest.

The main risk is a ticket that names a report without fixing it. That report leaves New without you seeing it, which is why the way back is one press.

## Not in the first version

Joining reports that say the same thing in other words, dismissing several at once, telling agents about earlier reports before they file, and filing a report by hand.
