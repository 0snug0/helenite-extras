# Ticket costs

A view of what each work queue ticket cost, and which model it ran on. **To approve it, move its ticket to Up next.**

## Why

You pick a model for every ticket without seeing what the last ones cost. Usage shows cost by day and by model, but never by ticket (`docs/site/ship/usage.mdx`), and a ticket never shows its cost. The numbers are already on this computer. Matching the two for November and December gave a cost for 944 of 1,021 tickets, and a tenth of those tickets made a third of the cost.

## What changes

- A **Ticket costs** view, opened from the command palette, in a tab or a side panel.
- **Tickets** lists the most expensive first. A click opens the ticket.
- **Models** shows what a typical ticket costs on each model, so you can choose the next one.

```mockup
title: Ticket costs in a tab (try Models)
width: 720
height: 560
<style>
.tc{padding:var(--size-4-3)}
.tc .hel-stats{--hel-stat-min:88px;margin:var(--size-4-3) 0}
.tc table{width:100%}
.tc .hel-meter{margin:var(--size-2-2) 0}
.foot{margin-top:var(--size-4-3)}
</style><div class="tc"><div class="hel-toolbar"><div class="hel-segmented" role="group" aria-label="Group by"><button class="hel-segment" id="bt" aria-pressed="true">Tickets</button><button class="hel-segment" id="bm" aria-pressed="false">Models</button></div><select class="hel-select dropdown is-compact" aria-label="Period"><option>Last 7 days</option><option>Last 30 days</option><option>All</option></select></div><div class="hel-stats"><div class="hel-stat"><span class="hel-stat-value">$41.30</span><span class="hel-stat-label">Total</span></div><div class="hel-stat"><span class="hel-stat-value">5</span><span class="hel-stat-label">Tickets</span></div><div class="hel-stat"><span class="hel-stat-value">$6.20</span><span class="hel-stat-label">Typical ticket</span></div></div><table class="hel-table" id="tickets"><thead><tr><th>Ticket</th><th class="is-fit is-end">Cost</th></tr></thead><tbody><tr class="hel-table-row is-clickable" title="Open TRIPS-12"><td><div>Work out the packing list from last year</div><div class="hel-meter is-accent is-bar"><div class="hel-meter-bar" role="progressbar" aria-label="Work out the packing list from last year" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><div class="hel-meter-fill" style="width:100%"></div></div></div><span class="hel-status-text">TRIPS-12 · Opus</span></td><td class="is-fit is-end">$18.40</td></tr><tr class="hel-table-row is-clickable" title="Open TRIPS-9"><td><div>Show the route on a map that works offline</div><div class="hel-meter is-accent is-bar"><div class="hel-meter-bar" role="progressbar" aria-label="Show the route on a map that works offline" aria-valuemin="0" aria-valuemax="100" aria-valuenow="64"><div class="hel-meter-fill" style="width:64%"></div></div></div><span class="hel-status-text">TRIPS-9 · Opus</span></td><td class="is-fit is-end">$11.75</td></tr><tr class="hel-table-row is-clickable" title="Open TRIPS-14"><td><div>Share a trip with the family</div><div class="hel-meter is-accent is-bar"><div class="hel-meter-bar" role="progressbar" aria-label="Share a trip with the family" aria-valuemin="0" aria-valuemax="100" aria-valuenow="34"><div class="hel-meter-fill" style="width:34%"></div></div></div><span class="hel-status-text">TRIPS-14 · Sonnet</span></td><td class="is-fit is-end">$6.20</td></tr><tr class="hel-table-row is-clickable" title="Open TRIPS-7"><td><div>Add a budget page</div><div class="hel-meter is-accent is-bar"><div class="hel-meter-bar" role="progressbar" aria-label="Add a budget page" aria-valuemin="0" aria-valuemax="100" aria-valuenow="22"><div class="hel-meter-fill" style="width:22%"></div></div></div><span class="hel-status-text">TRIPS-7 · Sonnet</span></td><td class="is-fit is-end">$4.10</td></tr><tr class="hel-table-row is-clickable" title="Open TRIPS-15"><td><div>Fix the date picker on Sundays</div><div class="hel-meter is-accent is-bar"><div class="hel-meter-bar" role="progressbar" aria-label="Fix the date picker on Sundays" aria-valuemin="0" aria-valuemax="100" aria-valuenow="5"><div class="hel-meter-fill" style="width:5%"></div></div></div><span class="hel-status-text">TRIPS-15 · Haiku</span></td><td class="is-fit is-end">$0.85</td></tr></tbody></table><table class="hel-table" id="models" hidden><thead><tr><th>Model</th><th class="is-fit is-end">Tickets</th><th class="is-fit is-end">Typical</th><th class="is-fit is-end">Total</th></tr></thead><tbody><tr class="hel-table-row"><td>Opus</td><td class="is-fit is-end">2</td><td class="is-fit is-end">$15.08</td><td class="is-fit is-end">$30.15</td></tr><tr class="hel-table-row"><td>Sonnet</td><td class="is-fit is-end">2</td><td class="is-fit is-end">$5.15</td><td class="is-fit is-end">$10.30</td></tr><tr class="hel-table-row"><td>Haiku</td><td class="is-fit is-end">1</td><td class="is-fit is-end">$0.85</td><td class="is-fit is-end">$0.85</td></tr></tbody></table><p class="foot hel-status-text">At API list prices, not what your plan charges.</p></div>
<script>
const show = (m) => { tickets.hidden = m; models.hidden = !m; bt.setAttribute('aria-pressed', String(!m)); bm.setAttribute('aria-pressed', String(m)); };
bt.addEventListener('click', () => show(false)); bm.addEventListener('click', () => show(true));
</script>
```

Look at the bars: they show at a glance which few tickets made most of the cost.

```mockup
title: Ticket costs in a side panel
width: 380
height: 640
<style>
.tc{padding:var(--size-4-3)}
.tc .hel-stats{--hel-stat-min:88px;margin:var(--size-4-3) 0}
.tc table{width:100%}
.tc .hel-meter{margin:var(--size-2-2) 0}
.foot{margin-top:var(--size-4-3)}
</style><div class="tc"><div class="hel-toolbar"><div class="hel-segmented" role="group" aria-label="Group by"><button class="hel-segment" id="bt" aria-pressed="true">Tickets</button><button class="hel-segment" id="bm" aria-pressed="false">Models</button></div><select class="hel-select dropdown is-compact" aria-label="Period"><option>Last 7 days</option><option>Last 30 days</option><option>All</option></select></div><div class="hel-stats"><div class="hel-stat"><span class="hel-stat-value">$41.30</span><span class="hel-stat-label">Total</span></div><div class="hel-stat"><span class="hel-stat-value">5</span><span class="hel-stat-label">Tickets</span></div><div class="hel-stat"><span class="hel-stat-value">$6.20</span><span class="hel-stat-label">Typical ticket</span></div></div><table class="hel-table" id="tickets"><thead><tr><th>Ticket</th><th class="is-fit is-end">Cost</th></tr></thead><tbody><tr class="hel-table-row is-clickable" title="Open TRIPS-12"><td><div>Work out the packing list from last year</div><div class="hel-meter is-accent is-bar"><div class="hel-meter-bar" role="progressbar" aria-label="Work out the packing list from last year" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><div class="hel-meter-fill" style="width:100%"></div></div></div><span class="hel-status-text">TRIPS-12 · Opus</span></td><td class="is-fit is-end">$18.40</td></tr><tr class="hel-table-row is-clickable" title="Open TRIPS-9"><td><div>Show the route on a map that works offline</div><div class="hel-meter is-accent is-bar"><div class="hel-meter-bar" role="progressbar" aria-label="Show the route on a map that works offline" aria-valuemin="0" aria-valuemax="100" aria-valuenow="64"><div class="hel-meter-fill" style="width:64%"></div></div></div><span class="hel-status-text">TRIPS-9 · Opus</span></td><td class="is-fit is-end">$11.75</td></tr><tr class="hel-table-row is-clickable" title="Open TRIPS-14"><td><div>Share a trip with the family</div><div class="hel-meter is-accent is-bar"><div class="hel-meter-bar" role="progressbar" aria-label="Share a trip with the family" aria-valuemin="0" aria-valuemax="100" aria-valuenow="34"><div class="hel-meter-fill" style="width:34%"></div></div></div><span class="hel-status-text">TRIPS-14 · Sonnet</span></td><td class="is-fit is-end">$6.20</td></tr><tr class="hel-table-row is-clickable" title="Open TRIPS-7"><td><div>Add a budget page</div><div class="hel-meter is-accent is-bar"><div class="hel-meter-bar" role="progressbar" aria-label="Add a budget page" aria-valuemin="0" aria-valuemax="100" aria-valuenow="22"><div class="hel-meter-fill" style="width:22%"></div></div></div><span class="hel-status-text">TRIPS-7 · Sonnet</span></td><td class="is-fit is-end">$4.10</td></tr><tr class="hel-table-row is-clickable" title="Open TRIPS-15"><td><div>Fix the date picker on Sundays</div><div class="hel-meter is-accent is-bar"><div class="hel-meter-bar" role="progressbar" aria-label="Fix the date picker on Sundays" aria-valuemin="0" aria-valuemax="100" aria-valuenow="5"><div class="hel-meter-fill" style="width:5%"></div></div></div><span class="hel-status-text">TRIPS-15 · Haiku</span></td><td class="is-fit is-end">$0.85</td></tr></tbody></table><table class="hel-table" id="models" hidden><thead><tr><th>Model</th><th class="is-fit is-end">Tickets</th><th class="is-fit is-end">Typical</th><th class="is-fit is-end">Total</th></tr></thead><tbody><tr class="hel-table-row"><td>Opus</td><td class="is-fit is-end">2</td><td class="is-fit is-end">$15.08</td><td class="is-fit is-end">$30.15</td></tr><tr class="hel-table-row"><td>Sonnet</td><td class="is-fit is-end">2</td><td class="is-fit is-end">$5.15</td><td class="is-fit is-end">$10.30</td></tr><tr class="hel-table-row"><td>Haiku</td><td class="is-fit is-end">1</td><td class="is-fit is-end">$0.85</td><td class="is-fit is-end">$0.85</td></tr></tbody></table><p class="foot hel-status-text">At API list prices, not what your plan charges.</p></div>
<script>
const show = (m) => { tickets.hidden = m; models.hidden = !m; bt.setAttribute('aria-pressed', String(!m)); bm.setAttribute('aria-pressed', String(m)); };
bt.addEventListener('click', () => show(false)); bm.addEventListener('click', () => show(true));
</script>
```

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | Its own view, opened by a command | A tab inside Usage, which has no place for a plugin to add one |
| What counts | Every session that worked or designed the ticket. A session that did several tickets is split by when each one started | Only the last session |
| Period | Tickets last worked on in that time, each with its whole cost | Part of a ticket's cost |
| Typical | The middle ticket (median), so one huge ticket does not skew it | The average |
| Headline numbers | Three on one line, also in a side panel | Wrapping them into a grid |
| Tabs | Words: there is no clear icon for "by ticket" and "by model" | Icons |
| No known cost | The ticket is listed last with a dash, for example one worked by Codex | Showing $0.00 |
| Empty | "No ticket has a cost in this period." | An empty table |

## Where it is built

A plugin in this repository, `catalog/plugins/ticket-costs`. Checked in the code of the helenite repository:

- The Usage plugin holds every model call in `ledger.all()`, each with its session, model and cost, and says when it grows with `ledger.onChange` (`plugins/core-usage/src/ledger.ts`, `main.ts`).
- A ticket keeps its sessions in `session`, `prepSession` and the "Started a session" lines of its log. The queue plugin has `snapshot.tickets` and `openTicket(id)` (`plugins/core-work-queue/src/ticket.ts`, `dispatcher.ts`, `main.ts`).
- Both are internal, not a documented API, so the calls are guarded, as Feedback inbox does. With either plugin off, the view says which one it needs.

**The main risk: Usage does not count subagents.** It reads only each session's own file, while subagents write theirs in a folder beside it (`plugins/core-usage/src/transcript-scan.ts`). In the Helenite sessions on this computer that leaves out about a fifth of all tokens. That is fixed first, in the Helenite app, or tickets that used subagents look too cheap.

## Not in the first version

Budgets and warnings, adding up an initiative's tasks, the cost on the ticket itself, and chats that belong to no ticket.
